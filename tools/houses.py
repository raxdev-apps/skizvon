"""Stavbe Krvavca iz tlorisov OSM in lidarja (nDMP + DMR): pravokotni deli z obliko strehe -> data/houses.json"""
import sys,json,math,re,glob,numpy as np,cv2,tifffile
import xml.etree.ElementTree as ET
from pyproj import Transformer
OSM,LID=sys.argv[1:3]
LA0,LO0=46.2920,14.5328;q=math.radians(LA0);KY=111132.92-559.82*math.cos(2*q)+1.175*math.cos(4*q);KX=111412.84*math.cos(q)-93.5*math.cos(3*q)
T=Transformer.from_crs(4326,3794,always_xy=True)
fs=[(int(a),int(b),f) for f in glob.glob(LID+'/nDMP_*.tif') for a,b in [re.search(r'_(\d+)_(\d+)\.',f).groups()]]
e0=min(f[0] for f in fs);n1=max(f[1] for f in fs)+1;W=max(f[0] for f in fs)+1-e0;H=n1-min(f[1] for f in fs)
M=np.zeros((H*2000,W*2000),np.float32)
for e,n,f in fs:M[(n1-n-1)*2000:(n1-n)*2000,(e-e0)*2000:(e-e0+1)*2000]=tifffile.imread(f)
M[(M<-5)|(M>130)]=0
C=np.load('data/krvavec_lidar.npz')['core'].astype(np.float32)
def at(x,z):
    e,n=T.transform(LO0+x/KX,LA0-z/KY)
    return cv2.remap(M,np.float32((e-e0*1000)*2-.5),np.float32((n1*1000-n)*2-.5),cv2.INTER_LINEAR)
def ground(x,z):return cv2.remap(C,np.float32((x+1300)/4),np.float32((z+2100)/4),cv2.INTER_LINEAR)
r=ET.parse(OSM).getroot();N={};B=[]
for e in r:
    if e.tag=='node':N[e.get('id')]=((float(e.get('lon'))-LO0)*KX,-(float(e.get('lat'))-LA0)*KY)
    elif e.tag=='way':
        t={k.get('k'):k.get('v') for k in e.findall('tag')}
        if 'building' in t or t.get('man_made')=='tower':B.append((np.float64([N[n.get('ref')] for n in e.findall('nd')]),t))
def big(m):  # najvecji pravokotnik v maski
    h=np.zeros(m.shape[1],int);best=(0,)
    for i,row in enumerate(m):
        h=np.where(row,h+1,0);st=[]
        for j in range(len(h)+1):
            c=h[j] if j<len(h) else 0;s=j
            while st and st[-1][1]>=c:
                s,k=st.pop();a=k*(j-s)
                if a>best[0]:best=(a,i-k+1,s,k,j-s)
            st.append((s,c))
    return best
S=.5;out=[];tot=0
for p,t in B:
    c=p.mean(0)
    if not(-1280<c[0]<1180 and -2080<c[1]<480):continue
    d=np.diff(p,axis=0);L=np.hypot(*d.T);a=np.arctan2(d[:,1],d[:,0]);th=np.angle((L*np.exp(4j*a)).sum())/4
    ca,sa=math.cos(th),math.sin(th);R=np.array([[ca,sa],[-sa,ca]]);q=(p-c)@R.T;lo=q.min(0)-4;hi=q.max(0)+4
    nx,ny=np.ceil((hi-lo)/S).astype(int);u=lo[0]+(np.arange(nx)+.5)*S;v=lo[1]+(np.arange(ny)+.5)*S;Ug,Vg=np.meshgrid(u,v)
    X=c[0]+Ug*ca-Vg*sa;Z=c[1]+Ug*sa+Vg*ca;h=at(X,Z);g=ground(X,Z)
    m=np.zeros((ny,nx),np.uint8);cv2.fillPoly(m,[np.int32(np.round((q-lo)/S-.5))],1)
    hb=np.clip(h,0,14)*(h>1.8);best=(-1,0,0)               # poravnava tlorisa na lidar (do 2,5 m)
    for dy in range(-5,6):
        for dx in range(-5,6):
            w=np.roll(m,(dy,dx),(0,1));s=(np.minimum(hb,5)*w).sum()-.35*np.hypot(dx,dy)*w.sum()*.05
            if s>best[0]:best=(s,dx,dy)
    m=np.roll(m,(best[2],best[1]),(0,1))>0;hs=h[m]
    if len(hs)<20 or np.median(hs)<1.9:continue
    A=m.sum();rem=m.copy();parts=[];ab=h+g
    def fitr(i,j,k,w):
        y=ab[i:i+k,j:j+w];vv,uu=np.mgrid[0:k,0:w];vv=(vv+.5)/k*2-1;uu=(uu+.5)/w*2-1;fit=[]
        for ty,f in((0,None),(1,1-abs(vv)),(2,1-abs(uu)),(3,vv),(4,uu)):
            ok=np.ones(y.shape,bool)
            for _ in range(3):
                if f is None:co=(float(np.median(y[ok])),0.);e=y-co[0]
                else:co=tuple(np.polyfit(f[ok],y[ok],1)[::-1]);e=y-co[0]-co[1]*f
                ok=abs(e)<=max(np.quantile(abs(e[ok]),.9),.15)
            if ty in(1,2) and (co[1]<.35 or co[1]/((k if ty==1 else w)*S/2)>1.5):continue
            if ty>2 and (abs(co[1])<.35 or abs(co[1])/((k if ty==3 else w)*S/2)>1.2):continue
            fit.append((float(np.minimum(abs(e),2.5).mean())*{0:1,1:.85,2:.85}.get(ty,1.15),ty,co))
        return min(fit)
    def split(i,j,k,w,dep):
        f=fitr(i,j,k,w);best=(f[0]*k*w+22,[(i,j,k,w,f)])
        if dep and k*w*S*S>60 and f[0]>.42:
            for ax,n in((0,k),(1,w)):
                for c_ in range(10,n-9,3):
                    a=(i,j,c_,w) if ax==0 else (i,j,k,c_);b=(i+c_,j,k-c_,w) if ax==0 else (i,j+c_,k,w-c_)
                    fa,fb=fitr(*a),fitr(*b);sc=fa[0]*a[2]*a[3]+fb[0]*b[2]*b[3]+44
                    if sc<best[0]*(.86 if len(best[1])==1 else 1):best=(sc,[(*a,fa),(*b,fb)])
            if len(best[1])==2:
                q_=[split(*z[:4],dep-1) for z in best[1]];best=(sum(z[0] for z in q_),q_[0][1]+q_[1][1])
        return best
    for _ in range(6):
        b=big(rem)
        if b[0]*S*S<9 or min(b[3],b[4])*S<2.4 or (parts and b[0]<A*.045):break
        _,i,j,k,w=b;rem[i:i+k,j:j+w]=False
        for i,j,k,w,(er,ty,co) in split(i,j,k,w,3)[1]:
            if np.median(h[i:i+k,j:j+w])<1.6:continue
            g0=float(g[i:i+k,j:j+w].min());cu,cv=lo[0]+(j+w/2)*S,lo[1]+(i+k/2)*S
            if A*S*S<130 and co[0]-g0>9:co=(g0+3.,1.8);ty=1 if w>k else 2          # krosnja nad kocico
            parts.append([round(float(x),2) for x in(c[0]+cu*ca-cv*sa,c[1]+cu*sa+cv*ca,w*S,k*S,th,g0,co[0],co[1])]+[ty])
    if not parts:continue
    nm=t.get('name','');kind='tower' if t.get('man_made')=='tower' else 'chapel' if t.get('building')=='chapel' else 'mast' if 'Oddajni' in nm else 'hotel' if A*S*S>300 else 'hut'
    out.append(dict(n=nm,k=kind,a=round(float(A*S*S)),p=parts));tot+=len(parts)
    if nm or A*S*S>300:print(nm or '-',kind,round(A*S*S),[(p[2],p[3],'streha',p[8],'kap',round(p[6]-p[5],1),'sl',p[7]) for p in parts])
json.dump(out,open('data/houses.json','w'),ensure_ascii=False)
print(len(out),'stavb',tot,'delov')
# stolp oddajnika
x,z=np.meshgrid(np.arange(20,100,.5),np.arange(-680,-600,.5));h=at(x,z);i=np.unravel_index(h.argmax(),h.shape);print('stolp',x[i],z[i],h.max(),ground(np.float32([[61]]),np.float32([[-636]])))
for rr in(1,2,3,4,5,6,8,10,12,14):
    a=np.linspace(0,6.28,60);print(rr,np.round(np.percentile(at(np.float64([x[i]+rr*np.cos(a)]),np.float64([z[i]+rr*np.sin(a)])),[20,50,90]),1),end=' ')
cv2.imwrite('/tmp/st.png',cv2.resize(np.uint8(np.clip(h*2.5,0,255)),(800,800),interpolation=0))
