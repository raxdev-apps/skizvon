"""Lidar CLSS (GURS, CC BY 4.0): DMR/nDMP listi -> data/krvavec_lidar.npz v koordinatah igre."""
import sys,glob,re,math,numpy as np,cv2,laspy,tifffile
from pyproj import Transformer
SRC=sys.argv[1]
LA0,LO0,HALF,DN=46.2920,14.5328,3200,641
CX0,CZ0,CS,CNX,CNZ=-1300,-2100,4,626,651   # jedro: x -1300..1200, z -2100..500, korak 4 m
r=math.radians(LA0);KY=111132.92-559.82*math.cos(2*r)+1.175*math.cos(4*r);KX=111412.84*math.cos(r)-93.5*math.cos(3*r)
T=Transformer.from_crs(4326,3794,always_xy=True)
def load(pat,res,rd):
    fs=[(int(a),int(b),f) for f in glob.glob(pat) for a,b in [re.search(r'_(\d+)_(\d+)\.',f).groups()]]
    e0=min(f[0] for f in fs);n1=max(f[1] for f in fs)+1;W=(max(f[0] for f in fs)+1-e0);Hh=(n1-min(f[1] for f in fs));k=1000//res
    M=np.full((Hh*k,W*k),np.nan,np.float32)
    for e,n,f in fs:M[(n1-n-1)*k:(n1-n)*k,(e-e0)*k:(e-e0+1)*k]=rd(f,e,n,k,res)
    return M,e0*1000,n1*1000
def rlaz(f,e,n,k,res):
    p=laspy.read(f);i=np.clip(((np.asarray(p.x)-e*1000)//res).astype(int),0,k-1);j=np.clip((((n+1)*1000-np.asarray(p.y))//res).astype(int),0,k-1)
    q=j*k+i;c=np.bincount(q,minlength=k*k);s=np.bincount(q,np.asarray(p.z),k*k)
    with np.errstate(all='ignore'):return (s/c).reshape(k,k).astype(np.float32)
def rtif(f,e,n,k,res):
    a=tifffile.imread(f);assert a.shape==(2000,2000);a=np.where((a>-5)&(a<60),a,0)
    return a.reshape(k,2000//k,k,2000//k).max((1,3))
def samp(M,E0,N1,res,x,z):
    X,Z=np.meshgrid(x,z);e,n=T.transform(LO0+X/KX,LA0-Z/KY)
    return cv2.remap(M,np.float32((e-E0)/res-.5),np.float32((N1-n)/res-.5),cv2.INTER_LINEAR,borderValue=float('nan'))
D,E0,N1=load(SRC+'/DMR_*.laz',2,rlaz);print(D.shape,'manjka',np.isnan(D).mean())
bad=np.isnan(D)
if bad.any():
    w=cv2.blur(np.float32(~bad),(9,9));D=np.where(bad,cv2.blur(np.where(bad,0,D),(9,9))/np.maximum(w,1e-6),D);D[bad&(w<1e-3)]=np.nan
g=np.linspace(-HALF,HALF,DN)
far=samp(cv2.GaussianBlur(D,(0,0),1.9),E0,N1,2,g,g)
cx=CX0+CS*np.arange(CNX);cz=CZ0+CS*np.arange(CNZ)
core=samp(cv2.GaussianBlur(D,(0,0),.9),E0,N1,2,cx,cz)
V,E1,N2=load(SRC+'/nDMP_*.tif',1,rtif)
vx=-1300+np.arange(2501);vz=-2100+np.arange(2601)
veg=samp(V,E1,N2,1,vx,vz)
print('jedro NaN',np.isnan(core).mean(),'daljni NaN',np.isnan(far).mean(),'veg NaN',np.isnan(veg).mean(),core.min(),core.max())
np.savez_compressed('data/krvavec_lidar.npz',far=far,core=core,veg=np.float16(np.nan_to_num(veg,nan=-1)),meta=np.array([CX0,CZ0,CS,CNX,CNZ]))
h=cv2.Sobel(core,cv2.CV_32F,1,0)-cv2.Sobel(core,cv2.CV_32F,0,1)
im=np.uint8(np.clip(140+h*6,0,255));im=cv2.cvtColor(cv2.resize(im,(1250,1300)),cv2.COLOR_GRAY2BGR);v=cv2.resize(np.nan_to_num(veg),(1250,1300),interpolation=cv2.INTER_AREA);im[v>3]=im[v>3]//2+np.uint8([10,60,10])
cv2.imwrite('/tmp/lid.jpg',im)
