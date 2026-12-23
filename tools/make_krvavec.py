"""Karta Krvavca za pogon: relief + OSM -> src/map_krvavec.js
Relief in drevesa: lidar GURS (tools/lidar_grid.py -> data/krvavec_lidar.npz)."""
import sys,math,json,base64,os
import numpy as np,cv2
import xml.etree.ElementTree as ET
SRC=sys.argv[1]; OUT=sys.argv[2]
LA0,LO0=46.2920,14.5328; HALF=3200; DN=641; Q=.25
KX=111320*math.cos(math.radians(LA0)); KY=111195
def mpd(la):  # enako kot metersPerDeg v terrain.js
    r=math.radians(la); return 111132.92-559.82*math.cos(2*r)+1.175*math.cos(4*r), 111412.84*math.cos(r)-93.5*math.cos(3*r)
KY,KX=mpd(LA0)
xy=lambda la,lo:((lo-LO0)*KX,-(la-LA0)*KY)
ll=lambda x,z:(LA0-z/KY,LO0+x/KX)
W_,E_,S_,N_=14.49,14.58,46.262,46.322
j=json.load(open(SRC+'/krvavec_podatki.json'))['heightmap'];lo,hi=j['min_m'],j['max_m']
H=cv2.imread(SRC+'/krvavec_heightmap_16bit.png',-1).astype(np.float32)/65535*(hi-lo)+lo
h,w=H.shape;n=256*2**14
Y=lambda la:(1-np.arcsinh(np.tan(np.radians(la)))/math.pi)/2*n
g=np.linspace(-HALF,HALF,DN); lon=LO0+g/KX; lat=LA0-g/KY
mx=(lon-W_)/(E_-W_)*w-.5; my=(Y(lat)-Y(N_))/(Y(S_)-Y(N_))*h-.5
print('rob',mx.min(),mx.max(),w,my.min(),my.max(),h)
A,B=np.meshgrid(mx.astype(np.float32),my.astype(np.float32))
T=cv2.remap(cv2.GaussianBlur(H,(0,0),1.1),A,B,cv2.INTER_CUBIC,borderMode=cv2.BORDER_REPLICATE)
LZ=np.load('data/krvavec_lidar.npz'); T=LZ['far'].astype(np.float32); CORE=LZ['core'].astype(np.float32); VEG=LZ['veg'].astype(np.float32)
CX0,CZ0,CS,CNX,CNZ=map(int,LZ['meta'])   # jedro 4 m; VEG: 1 m, isti izhodiscni vogal
def at(x,z):
    i=(x+HALF)/(2*HALF)*(DN-1);k=(z+HALF)/(2*HALF)*(DN-1)
    return float(cv2.remap(T,np.float32([[i]]),np.float32([[k]]),cv2.INTER_LINEAR,borderMode=cv2.BORDER_REPLICATE)[0,0])
def enc(T,q):
    Z=np.round(T/q).astype(np.int64);P=np.zeros_like(Z)
    P[1:,1:]=Z[1:,:-1]+Z[:-1,1:]-Z[:-1,:-1];P[0,1:]=Z[0,:-1];P[1:,0]=Z[:-1,0]
    D=(Z-P).ravel();o=bytearray()
    for v in D:
        if -127<=v<=127:o.append(int(v)+128)
        else:o.append(0);o+=int(v&0xffff).to_bytes(2,'big')
    return base64.b64encode(bytes(o)).decode()
r=ET.parse(SRC+'/krvavec.osm').getroot();N={};W={};R=[]
for e in r:
    t={k.get('k'):k.get('v') for k in e.findall('tag')}
    if e.tag=='node':N[e.get('id')]=(*xy(float(e.get('lat')),float(e.get('lon'))),t)
    elif e.tag=='way':W[e.get('id')]=([a.get('ref') for a in e.findall('nd')],t)
    elif e.tag=='relation':R.append(([(m.get('ref'),m.get('role')) for m in e.findall('member')],t))
P=lambda ns:np.float32([N[k][:2] for k in ns if k in N]).reshape(-1,2)
simp=lambda g,e:cv2.approxPolyDP(g.reshape(-1,1,2),e,False).reshape(-1,2) if len(g)>2 else g
inn=lambda x,z,m=30:abs(x)<HALF-m and abs(z)<HALF-m
ln=lambda g:sum(math.dist(a,b) for a,b in zip(g,g[1:]))
# --- gozd na isti mrezi
M=np.zeros((DN*2-1,DN*2-1),np.uint8);S2=HALF/(DN-1)
px=lambda g:np.int32(np.round((g+HALF)/S2))
def rings(m,role):
    seg=[list(W[a][0]) for a,b in m if a in W and (b or 'outer')==role];out=[]
    while seg:
        c=seg.pop();ch=True
        while c[0]!=c[-1] and ch:
            ch=False
            for k,s in enumerate(seg):
                if s[0]==c[-1]:c+=s[1:]
                elif s[-1]==c[-1]:c+=s[::-1][1:]
                else:continue
                seg.pop(k);ch=True;break
        out.append(P(c))
    return out
wood=lambda t:t.get('landuse')=='forest' or t.get('natural')=='wood'
for ns,t in W.values():
    if wood(t):cv2.fillPoly(M,[px(P(ns))],255)
for m,t in R:
    if wood(t):
        L=np.zeros_like(M);o=[px(g) for g in rings(m,'outer') if len(g)>2]
        if o:cv2.fillPoly(L,o,255)
        for q in rings(m,'inner'):
            if len(q)>2:cv2.fillPoly(L,[px(q)],0)
        M|=L
for ns,t in W.values():
    if t.get('landuse') in('meadow','grass','farmland','residential') or t.get('natural') in('grassland','heath','scree','bare_rock'):
        if ns[0]==ns[-1]:cv2.fillPoly(M,[px(P(ns))],0)
F=M[::2,::2]>0
# v jedru gozd iz lidarja: delez krosenj nad 3 m v okolici
for_=cv2.blur((VEG>3).astype(np.float32),(15,15))
gi=np.arange(DN)*(2*HALF/(DN-1))-HALF
for a,zz in enumerate(gi):
    v=int(round(zz-CZ0))
    if not 0<=v<VEG.shape[0]:continue
    for b,xx in enumerate(gi):
        u=int(round(xx-CX0))
        if 0<=u<VEG.shape[1]:F[a,b]=for_[v,u]>.22
# --- proge
WID={'novice':30,'easy':34,'intermediate':36,'advanced':34,'freeride':30}
DIF={'novice':'green','easy':'blue','intermediate':'red','advanced':'black','freeride':'freeride','':'red'}
NAME={'14':'Zvoh, strma','18a':'Tekmovalna steza','8':'Snežni park','17a':'Koširjeva proga','17':'Poligon FIS','17b':'Poligon FIS, spodnji del','21':'Križišče 1','22':'Križišče 2','2':'Luža','5':'Dom – Tiha dolina','10':'Gradišče – Tiha dolina','18':'Plato – Tiha dolina','18b':'Povezava Plato','11':'Njivice – Gradišče','15':'Gradišče, sredina','15a':'Gradišče, odcep','12':'Spomladanska','9':'Kriška planina','6':'Panorama'}
PS=[];seen={}
for i,(ns,t) in W.items():
    if t.get('piste:type') not in('downhill','snow_park') or t.get('area')=='yes':continue
    g=[tuple(map(float,p)) for p in simp(P(ns),1.2)];l=ln(g);ref=t.get('ref','')
    if l<150 or not ref or (ref=='8') or (ref=='10' and l<300) or not all(inn(*p) for p in g):continue
    if at(*g[0])<at(*g[-1]):g=g[::-1]
    d=DIF[t.get('piste:difficulty','')];nm=NAME.get(ref,t.get('name','') or 'Proga '+ref)
    if ref=='5' and d=='freeride':nm,ref='Gospinca, celec','4'
    seen[nm]=seen.get(nm,0)+1
    if seen[nm]>1:nm+=' '+'I'*seen[nm]
    PS.append(dict(n=nm,ref=ref,d=d,w=WID.get(t.get('piste:difficulty',''),34),l=round(l),v=round(at(*g[0])-at(*g[-1])),p=[round(c,6) for q in g for c in ll(*q)]))
# --- resnicne povrsine smucisca (OSM) in izmerjena sirina prog
AR=np.zeros(VEG.shape,np.uint8)
for ns,t in W.values():
    if t.get('piste:type') and t.get('area')=='yes':cv2.fillPoly(AR,[np.int32(np.round(P(ns)-[CX0,CZ0]))],255)
CR=cv2.morphologyEx((VEG>2.5).astype(np.uint8),cv2.MORPH_OPEN,np.ones((2,2),np.uint8))
def width(p):
    g=[xy(p['p'][i],p['p'][i+1]) for i in range(0,len(p['p']),2)];ws=[]
    for a,b in zip(g,g[1:]):
        L=math.dist(a,b)
        for k in range(int(L//15)+1):
            t=min(1,k*15/max(L,1));x,z=a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t;nx,nz=-(b[1]-a[1])/L,(b[0]-a[0])/L;s=0
            u0,v0=int(x-CX0),int(z-CZ0);ins=0<=u0<AR.shape[1] and 0<=v0<AR.shape[0] and AR[v0,u0]>0
            for sg in(1,-1):
                d=0
                while d<45:
                    u,v=int(x+nx*sg*d-CX0),int(z+nz*sg*d-CZ0)
                    if not(0<=u<AR.shape[1] and 0<=v<AR.shape[0]) or (d>4 and CR[v,u]) or (ins and not AR[v,u]):break
                    d+=1
                s+=d
            ws.append(s)
    return float(np.percentile(ws,40))
for p in PS:
    w=width(p);p['w']=int(round(min(64,max(24 if p['ref']!='5' else 20,w*.92))));print('sirina',p['ref'],p['n'],round(w),p['w'])
# --- zicnice: t = vstopna stopnja, real = kar stoji v resnici 2026/27
LT={'Kabinska žičnica Krvavec':('gondola6','gondola',1999),'Gospinca':('chair1','chair1',1973),'Vrh Krvavca':('chair2','chair6',2006),'Tiha dolina':('tbar','chair4',2009),'Njivice 1':('tbar','chair2',1989),'Njivice 2':('tbar','chair2',1992),'Zvoh':('chair2','chair6h',2023),'Kriška planina':('tbar','chair2',0),'Križišče 1':('tbar','tbar',0),'Križišče 2':('tbar','tbar',0),'Luža':('tbar','tbar',2013)}
LF=[]
for i,(ns,t) in W.items():
    if t.get('aerialway') in('gondola','chair_lift','platter','t-bar','drag_lift') and t.get('name') in LT:
        g=[N[k][:2] for k in ns];
        if at(*g[0])>at(*g[-1]):g=g[::-1]
        a,b=g[0],g[-1];q=LT[t['name']]
        if not(inn(*a,60) and inn(*b,60)):print('ZUNAJ',t['name'],a,b)
        LF.append(dict(n=t['name'].replace('Kabinska žičnica Krvavec','Gondola Krvavec'),t=q[0],real=q[1],year=q[2],a=[round(c,6) for c in ll(*a)],b=[round(c,6) for c in ll(*b)],v=round(at(*b)-at(*a)),l=round(math.dist(a,b))))
BD=[];BN=[];BH=[];BP=[]
for ns,t in W.values():
    if 'building' in t:
        g=P(ns)
        if len(g)<3:continue
        (cx,cz),(bw,bl),a=cv2.minAreaRect(g)
        if bw*bl<18 or not inn(cx,cz):continue
        BD+= [round(cx),round(cz),round(max(bw,4)),round(max(bl,4)),round(a)]
        m=np.zeros(VEG.shape,np.uint8);cv2.fillPoly(m,[np.int32(np.round(g-[CX0,CZ0]))],1);q=VEG[(m>0)&(VEG>1)]
        BH.append(round(float(np.percentile(q,92)),1) if len(q)>12 else 0);BP.append(g)
        if t.get('name'):BN.append((t['name'],round(cx),round(cz),round(at(cx,cz))))
RW={'tertiary':7,'secondary':7,'unclassified':5,'residential':5,'service':4,'track':3}
RD=[]
for ns,t in W.values():
    if t.get('highway') in RW:
        g=simp(P(ns),4)
        run=[]
        for p in list(g)+[(9e9,9e9)]:
            if inn(*p,5):run.append(p)
            else:
                if len(run)>1 and ln(run)>40:RD.append([RW[t['highway']],[int(round(float(c))) for q in run for c in q]])
                run=[]
RD.sort(key=lambda r:-r[0]*1000-len(r[1]))
RV=[];WA=[]
for ns,t in W.values():
    if t.get('waterway') in('stream','river'):
        g=[p for p in simp(P(ns),5) if inn(*p,5)]
        if len(g)>1 and ln(g)>80:RV.append([3,[int(round(float(c))) for q in g for c in q]])
    if t.get('natural')=='water' or t.get('landuse')=='reservoir':
        g=[p for p in P(ns) if inn(*p)]
        if len(g)>3:WA.append([int(round(float(c))) for q in g for c in q])
# --- vsako drevo iz lidarja (jedro): krajevni vrhovi krosenj
vg=VEG.copy();mk=np.zeros(VEG.shape,np.uint8)
for g in BP:cv2.fillPoly(mk,[np.int32(np.round(g-[CX0,CZ0]))],1)
mk=cv2.dilate(mk,np.ones((7,7),np.uint8))
for l in LF:cv2.line(mk,*[tuple(int(round(c)) for c in (xy(*l[k])[0]-CX0,xy(*l[k])[1]-CZ0)) for k in('a','b')],1,15)
vg[mk>0]=0;sm=cv2.GaussianBlur(vg,(0,0),.8)
mx3=cv2.dilate(sm,np.ones((3,3),np.uint8));mx5=cv2.dilate(sm,cv2.getStructuringElement(cv2.MORPH_ELLIPSE,(5,5)))
tp=(vg>=2.2)&(sm>=mx3)&((vg<9)|(sm>=mx5))
zi,xi=np.nonzero(tp);hh=np.clip(np.round(vg[zi,xi]*4),1,255).astype(int)
TB=bytearray();last=-1
for v,u,q in zip(zi,xi,hh):
    k=int(v)*VEG.shape[1]+int(u);d=k-last;last=k
    while d>=128:TB.append(128|(d&127));d>>=7
    TB+=bytes((d,int(q)))
print('dreves',len(zi),'bajtov',len(TB),'visina',np.percentile(hh/4,[10,50,90]))
AS=AR[::5,::5]>0
PK=[dict(name=t['name'],ele=round(float(t.get('ele') or at(x,z))),lat=round(ll(x,z)[0],5),lon=round(ll(x,z)[1],5)) for x,z,t in N.values() if t.get('natural')=='peak' and 'name' in t and inn(x,z)]
PL=[(t.get('name'),t.get('place'),round(x),round(z)) for x,z,t in N.values() if t.get('place') and t.get('name') and inn(x,z)]
# --- panorama: pravi vrhovi Kamnisko-Savinjskih Alp (lega, visina), vmes greben iz suma
# vrhovi in erozija: glej tools/panorama.py
PAN=np.load('data/pan.npz')['h'];_m=PAN>2250;PAN[_m]=2250+(PAN[_m]-2250)*(2560-2250)/(PAN.max()-2250);pn=361;R0=14400
D=dict(version=2,houses=json.load(open('data/houses.json')),core=dict(x=CX0,z=CZ0,s=CS,nx=CNX,nz=CNZ,q=.1,h=enc(CORE,.1)),trees=dict(n=len(zi),w=VEG.shape[1],b=base64.b64encode(bytes(TB)).decode()),area=dict(x=CX0,z=CZ0,s=5,nx=AS.shape[1],nz=AS.shape[0],b=base64.b64encode(np.packbits(AS.ravel()).tobytes()).decode()),bh=BH,demN=DN,demQ=Q,dem=enc(T,Q),forest=base64.b64encode(np.packbits(F.ravel()).tobytes()).decode(),panN=pn,panHalf=R0,panQ=4,pan=enc(PAN,4),lifts=LF,pistes=PS,buildings=BD,roads=RD,rivers=RV,waters=WA)
c=ll(-150,-550)
D.update(village=dict(zip(('lat','lon'),(0,0))),starterLift='Luža',starterPiste='Luža',peaks=PK)
json.dump(dict(l=LF,p=[{k:v for k,v in p.items() if k!='p'} for p in PS],bn=BN,pl=PL,pk=PK),open('/tmp/k.json','w'),ensure_ascii=False,indent=0)
s=json.dumps(D,ensure_ascii=False,separators=(',',':'))
open(OUT,'w').write('// Podatki (c) OpenStreetMap contributors (ODbL); relief in drevesa: GURS, CLSS lidar (CC BY 4.0). Ustvari tools/make_krvavec.py\nconst KRVAVEC_MAP='+s+';\n')
print(len(s),'gozd',F.mean().round(3),'stavb',len(BD)//5,'cest',len(RD),'potokov',len(RV),'vod',len(WA),'H',T.min(),T.max())
for l in LF:print(l['n'],l['t'],l['real'],l['l'],l['v'],[round(c) for c in xy(*l['a'])+xy(*l['b'])])
for p in PS:print(p['ref'],p['n'],p['d'],p['l'],p['v'],[round(c) for c in xy(*p['p'][:2])+xy(*p['p'][-2:])])
print(BN);print(PL);print([(p['name'],p['ele'])for p in PK])
im=cv2.cvtColor(np.uint8(np.clip((T-400)/1700*255,0,255)),cv2.COLOR_GRAY2BGR);im[F]=im[F]//2+np.uint8([20,60,20]);im=cv2.resize(im,(1282,1282))
f=lambda g:np.int32((np.float32(g).reshape(-1,2)+HALF)/(2*HALF)*1282)
for a,b in RD:cv2.polylines(im,[f(b)],False,(90,200,230),1)
for p in PS:cv2.polylines(im,[f([xy(p['p'][i],p['p'][i+1]) for i in range(0,len(p['p']),2)])],False,(0,0,255),2)
for l in LF:cv2.polylines(im,[f([xy(*l['a']),xy(*l['b'])])],False,(255,255,0),2)
cv2.imwrite('/tmp/k.jpg',im)
