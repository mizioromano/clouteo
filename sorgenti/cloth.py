import numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter as G
rng=np.random.default_rng(5)
W,H=1.46,.84;R=2150;w,h=int(W*R),int(H*R)
y,x=np.mgrid[0:h,0:w].astype(np.float32);X=(x+.5)/R-W/2;Y=(y+.5)/R-H/2
def ns(s,sx=None):
    n=G(rng.normal(size=(h//4,w//4)).astype(np.float32),(s/4,(sx or s)/4));n/=n.std();return np.asarray(Image.fromarray(n).resize((w,h),2))
base=np.array([54,96,57],np.float32)[None,None]
k=1+.035*ns(160)+.02*ns(30)+.02*ns(8)+rng.normal(0,.035,(h,w)).astype(np.float32)
nap=np.sign(np.sin(X/1.30*np.pi*10));k*=1+.045*nap          # brushed bands
k*=1-.10*np.clip((np.abs(X)-.60)/.13,0,1)
img=base*k[...,None]
aa=.5/R
def st(d,t=.0016):return np.clip((t-np.abs(d))/aa/2+.5,0,1)
def rect(cx,cy,a,b):return np.maximum(np.abs(X-cx)-a,np.abs(Y-cy)-b)
L=np.zeros((h,w),np.float32);r=np.hypot(X,Y)
inn=(np.abs(X)<.65)
L=np.maximum(L,st(rect(0,0,.638,.408)));L=np.maximum(L,st(X)*(np.abs(Y)<.408));L=np.maximum(L,st(r-.115));L=np.maximum(L,np.clip((.005-r)/aa/2+.5,0,1))
for s in(-1,1):
    L=np.maximum(L,st(rect(s*.638,0,.19,.235))*(s*X<.6395));L=np.maximum(L,st(rect(s*.638,0,.07,.13))*(s*X<.6395))
    L=np.maximum(L,np.clip((.004-np.hypot(X-s*.51,Y))/aa/2+.5,0,1));L=np.maximum(L,st(np.hypot(X-s*.51,Y)-.115)*(s*X<.448))
    for q in(-1,1):L=np.maximum(L,st(np.hypot(X-s*.638,Y-q*.408)-.025)*(s*X<.638)*(q*Y<.408))
wear=np.clip(.86+.05*ns(14)+.05*ns(3)+rng.normal(0,.06,(h,w)),0,1);L=(L*wear)[...,None]
img=img*(1-L)+np.array([226,222,205],np.float32)*L*(.94+.06*k[...,None])
Image.fromarray(img.clip(0,255).astype(np.uint8)).save('out/pitch.jpg',quality=88)
# tiling normals: cloth fibre, and fine scratches for varnish
def nrm(hh,s,fn):
    gx=(np.roll(hh,-1,1)-np.roll(hh,1,1))*s;gy=(np.roll(hh,-1,0)-np.roll(hh,1,0))*s;n=np.stack([-gx,gy,np.ones_like(gx)],-1);n/=np.linalg.norm(n,axis=-1,keepdims=True);Image.fromarray(((n*.5+.5)*255).astype(np.uint8)).save(fn,quality=90,subsampling=0)
n=512;a=G(rng.normal(size=(n,n)),(1,3.2),mode='wrap');b=G(rng.normal(size=(n,n)),(3.2,1),mode='wrap');v,u=np.mgrid[0:n,0:n]
hh=a/a.std()+b/b.std()+.8*np.sin(u*2*np.pi/8)*np.sin(v*2*np.pi/8);nrm(hh,.33,'out/cloth_n.jpg')
