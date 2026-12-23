"""Okoliske gore: pravi vrhovi (lega, visina), grebeni in doline priblizno po karti, vmes racunana erozija.
Vhod: data/krvavec_lidar.npz (rob pravega reliefa). Izhod: data/pan.npz"""
import numpy as np,cv2,math,subprocess
LA0,LO0,HALF=46.2920,14.5328,3200
r=math.radians(LA0);KY=111132.92-559.82*math.cos(2*r)+1.175*math.cos(4*r);KX=111412.84*math.cos(r)-93.5*math.cos(3*r)
xy=lambda la,lo:((lo-LO0)*KX,-(la-LA0)*KY)
R=14400;n=361;g=np.linspace(-R,R,n);cell=g[1]-g[0];X,Z=np.float32(np.meshgrid(g,g))
far=np.load('data/krvavec_lidar.npz')['far'].astype(np.float32);far=np.where(np.isfinite(far),far,np.nanmin(far))
def line(pts,close=False):
    """razdalja do lomljenke in linearno interpolirana visina ob njej"""
    D=np.full(X.shape,1e9,np.float32);E=np.zeros_like(D);P=[(*xy(a,b),e) for a,b,e in pts]
    for (x0,z0,e0),(x1,z1,e1) in zip(P,P[1:]):
        dx,dz=x1-x0,z1-z0;t=np.clip(((X-x0)*dx+(Z-z0)*dz)/(dx*dx+dz*dz),0,1);d=np.hypot(X-x0-t*dx,Z-z0-t*dz);m=d<D;D[m]=d[m];E[m]=(e0+t*(e1-e0))[m]
    return D,E
RIDGE=[ # (lat, lon, visina)
 [(46.3637,14.5195,2540),(46.3575,14.5355,2558),(46.3622,14.5483,2473),(46.3628,14.5583,2532),(46.3695,14.5670,2453),(46.3631,14.5756,2251),(46.3603,14.5936,2252),(46.3597,14.6103,2394),(46.3603,14.6397,2350),(46.350,14.665,1800)],
 [(46.3575,14.5355,2558),(46.3492,14.5417,2047),(46.3397,14.5243,2224),(46.3330,14.5130,1950),(46.3230,14.5080,1500)],
 [(46.3397,14.5243,2224),(46.3290,14.5400,1880),(46.3175,14.5480,1974),(46.3125,14.5640,1989),(46.3208,14.5790,1853)],
 [(46.3637,14.5195,2540),(46.3740,14.5080,1950),(46.3850,14.5000,1300)],
 [(46.3695,14.5670,2453),(46.3860,14.5560,2034),(46.4000,14.5650,1650),(46.4150,14.5500,1700)],
 [(46.3503,14.4047,2132),(46.3470,14.4300,1760),(46.3250,14.4283,1820),(46.3120,14.4450,1100)],[(46.3503,14.4047,2132),(46.3560,14.3700,1700),(46.3500,14.3450,1100)],[(46.3503,14.4047,2132),(46.3800,14.4250,1500),(46.4050,14.4400,1692),(46.4180,14.4900,1654)],
 [(46.4400,14.3500,2060),(46.4336,14.4000,2133),(46.4250,14.4400,1900)],[(46.3880,14.7200,1850),(46.4080,14.7380,2062)],
 [(46.3340,14.6500,1803),(46.3150,14.6550,1650),(46.3000,14.6450,1666),(46.2850,14.6700,1300)],[(46.3600,14.6500,2000),(46.3340,14.6500,1803)],[(46.2790,14.5450,1080),(46.2650,14.5500,750)]]
VAL=[ # reke: Kokra, Kamniska Bistrica, Logarska dolina, Jezersko, Crna, Lucka Bela
 [(46.4080,14.5080,900),(46.3860,14.4850,760),(46.3600,14.4700,640),(46.3300,14.4640,560),(46.3080,14.4400,490),(46.2850,14.4000,430),(46.2300,14.3560,350)],
 [(46.3270,14.5890,600),(46.3000,14.6040,520),(46.2650,14.6050,440),(46.2250,14.6100,380),(46.1650,14.6000,310)],
 [(46.3830,14.5950,1000),(46.3950,14.6200,770),(46.4200,14.6500,640),(46.4100,14.7250,540)],[(46.2700,14.6700,650),(46.2650,14.6050,440)],[(46.3550,14.6900,900),(46.3560,14.7280,520)]]
rng=np.random.RandomState(5)
def noise(s):
    k=int(2*R/s)+4;return cv2.resize(rng.rand(k,k).astype(np.float32),(n,n),interpolation=cv2.INTER_CUBIC)
# izhodisce in dvigovanje: visoko ob grebenih, nic v Ljubljanski kotlini
T=np.zeros_like(X)
for L in RIDGE:
    D,E=line(L);T=np.maximum(T,(E-350)*np.exp(-(D/2300)**1.15))
north=1/(1+np.exp((Z+3000+X*.1)/900));T=np.maximum(T,north*(620+500*noise(3500)));T*=.85+.3*noise(1500)
fix=np.zeros(X.shape,np.uint8);h=350+T*.55+noise(600)*25+noise(260)*12
inn=np.maximum(abs(X),abs(Z))<HALF-40
ix=((X+HALF)/(2*HALF)*640).astype(np.float32);iz=((Z+HALF)/(2*HALF)*640).astype(np.float32)
near=cv2.remap(cv2.GaussianBlur(far,(0,0),3),ix,iz,cv2.INTER_LINEAR,borderMode=cv2.BORDER_REPLICATE)
for L in VAL:
    D,E=line(L);m=(D<cell*.75)&~inn;h[m]=E[m];fix[m]=1
plain=(Z>2200)&(T<130)&~inn;h[plain]=350+noise(2500)[plain]*30+np.maximum(0,-Z[plain]+6000)*.012;fix[plain]=1
h[inn]=near[inn];fix[inn]=1
e=np.minimum(np.minimum(X+R,R-X),np.minimum(Z+R,R-Z));h=np.where((e<cell*1.5)&(fix==0),350+T*.25,h);U=np.where(fix>0,0,T/60).astype(np.float32)
def run(h,it,K):
    with open('/tmp/e.in','wb') as f:f.write(h.astype(np.float32).tobytes()+U.tobytes()+fix.tobytes())
    subprocess.check_call(['/tmp/erode',str(n),str(it),str(cell),'/tmp/e.in','/tmp/e.out',str(K)]);return np.fromfile('/tmp/e.out',np.float32).reshape(n,n)
h=run(h,400,.075)
# uskladi visine grebenov s pravimi: gladek popravek
for _ in range(4):
    W=np.full_like(X,1e-3);S=np.zeros_like(X)
    for L in RIDGE:
        for a,b,e in L:
            x,z=xy(a,b);i,j=int(round((x+R)/cell)),int(round((z+R)/cell))
            if not(4<i<n-5 and 4<j<n-5) or fix[j,i]:continue
            loc=h[j-4:j+5,i-4:i+5].max();w=np.exp(-((X-x)**2+(Z-z)**2)/(2*900**2));W+=w;S+=w*(e-loc)
    h=np.where(fix>0,h,h+S/W*np.clip(T/900,0,1)*np.minimum(1,W))
U*=.25;h=run(h,6,.02)
# rob: gladek prehod s pravega reliefa
out=np.maximum(abs(X),abs(Z))-HALF;k=np.clip(1-out/500,0,1);k=k*k*(3-2*k);h=near*k+h*(1-k);h=np.maximum(h,300)
np.savez_compressed('data/pan.npz',h=h.astype(np.float32),R=R)
print(h.min(),h.max());gx=cv2.Sobel(h,cv2.CV_32F,1,0)/8/cell;gz=cv2.Sobel(h,cv2.CV_32F,0,1)/8/cell
s=np.clip((.7-gx*.8-gz*.8)/np.sqrt(1+gx**2+gz**2)*.75,0,1);cv2.imwrite('/tmp/pan.jpg',cv2.resize(np.uint8(s*255),(1000,1000),interpolation=cv2.INTER_CUBIC))
