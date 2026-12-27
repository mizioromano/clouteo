import numpy as np,json,base64,os,sys
from PIL import Image
from scipy.ndimage import gaussian_filter as Gf,median_filter,distance_transform_edt
KK={'floor':.35,'walls':.35,'furn':.8,'table':1.}
def srgb(x):x=np.clip(x,0,1);return np.where(x<.0031308,x*12.92,1.055*x**(1/2.4)-.055)
def fill(a,m):
    i=distance_transform_edt(~m,return_distances=False,return_indices=True);return a[i[0],i[1]]
def tex(n):
    d=np.load(f'out/b_{n}.npz');al=d['al'].astype(np.float32);li=d['li'].astype(np.float32)
    m=li[...,3]>.5;L=fill(li[...,:3],m)
    lum=median_filter(L,size=(3,3,1));L=np.minimum(L,lum*1.6+.01) # fireflies
    s={'floor':2.2,'walls':2.0,'furn':1.0,'table':1.3}[n]
    # edge-aware: two guided passes in log space
    g=np.log(Gf(L,(1.2,1.2,0))+1e-3);out=np.zeros_like(L);W=np.zeros(L.shape[:2],np.float32);R=int(3*s)
    for dy in range(-R,R+1):
        for dx in range(-R,R+1):
            if dx*dx+dy*dy>R*R:continue
            w=np.exp(-(dx*dx+dy*dy)/(2*s*s)-(((np.roll(g,(dy,dx),(0,1))-g)**2).sum(-1))/.10)*np.roll(m,(dy,dx),(0,1));out+=np.roll(L,(dy,dx),(0,1))*w[...,None];W+=w
    ok=W>1e-3;out[ok]/=W[ok][:,None];out=fill(out,ok&m)
    H=np.stack([np.asarray(Image.fromarray(out[...,c]).resize((2048,2048),Image.BICUBIC)) for c in range(3)],-1)
    ma=al[...,3]>.5;A=fill(al[...,:3],ma);im=np.maximum(H,0)*A/KK[n];im=im*.8+(im@np.array([.21,.72,.07],np.float32))[...,None]*.2
    Image.fromarray((srgb(im)[::-1]*255+.5).astype(np.uint8)).save(f'game/assets/{n}.jpg',quality=92,subsampling=0);print(n,'mean',im.mean(),'p99',np.percentile(im,99))
geo={}
def pack(n,f,mm=1.):
    d=np.load(f);P=d['P']*mm;P=np.stack([P[:,0],P[:,2],-P[:,1]],-1).astype(np.float32);s=float(np.abs(P).max())/32767
    a=[np.round(P/s).astype(np.int16)]
    if 'N' in d:N=d['N'];N=np.stack([N[:,0],N[:,2],-N[:,1]],-1);a.append(np.round(N*127).astype(np.int8).astype(np.int16))
    if 'uv' in d:a.append(np.round(np.clip(d['uv'],0,1)*65535).astype(np.uint16).astype(np.int32)-32768)
    A=np.concatenate([x.astype(np.int16) for x in a],1);u,ix=np.unique(A,axis=0,return_inverse=True);ix=ix.ravel()
    b=lambda x:base64.b64encode(x.tobytes()).decode()
    g=dict(s=s,p=b(u[:,:3]));k=3
    if 'N' in d:g['n']=b(u[:,3:6].astype(np.int8));k=6
    if 'uv' in d:g['uv']=b((u[:,k:k+2].astype(np.int32)+32768).astype(np.uint16))
    g['i']=b(ix.astype(np.uint32));geo[n]=g;print(n,len(ix)//3,len(u))
for n in('floor','walls','table','furn'):
    if os.path.exists(f'out/b_{n}.npz') and os.path.exists(f'out/g_{n}.npz'):
        if '-t' not in sys.argv:tex(n)
        pack(n,f'out/g_{n}.npz')
pack('brass','out/g_brass.npz')
for p in('field','keeper'):
    pack(p,f'out/{p}.npz',.001);Image.open(f'out/n_{p}.jpg').save(f'game/assets/n_{p}.jpg',quality=88,subsampling=0)
for f in os.listdir('out'):
    if f.startswith('t_') or f in('pitch.jpg','cloth_n.jpg'):open('game/assets/'+f,'wb').write(open('out/'+f,'rb').read())
import bpy
im=bpy.data.images.load(os.path.abspath('out/pano.hdr'));w,h=im.size;a=np.empty(w*h*4,np.float32);im.pixels.foreach_get(a);a=np.roll(a.reshape(h,w,4)[::-1,:,:3],-w//4,1)
Image.fromarray((np.log2(1+np.clip(a,0,31)*8)/8*255+.5).astype(np.uint8)).save('game/assets/env.png')
H='/tmp/npm/x_hand/package/dist/profiles/generic-hand/'
hand={s:base64.b64encode(open(H+s+'.glb','rb').read()).decode() for s in('left','right')}
open('game/assets/geo.js','w').write('// Geometrie compresse (int16) e mani (MIT, @webxr-input-profiles/assets)\nexport const GEO='+json.dumps(geo)+';\nexport const HANDS='+json.dumps(hand)+';\n')
