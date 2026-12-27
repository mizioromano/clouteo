# Sculpts the miniatures as signed distance fields, then bakes colour/normal/AO onto a low mesh.
import numpy as np, sys
from skimage import measure
import fast_simplification, bpy
from PIL import Image
V=lambda *a:np.array(a,float)
def L(p):return np.sqrt((p*p).sum(-1))
def cap(p,a,b,r1,r2):
    ab=b-a;h=np.clip(((p-a)@ab)/(ab@ab),0,1);return L(p-a-h[...,None]*ab)-(r1+(r2-r1)*h)
def ell(p,c,r,R=None):
    q=p-c
    if R is not None:q=q@R
    k0=L(q/r);k1=L(q/(r*r));return k0*(k0-1)/np.maximum(k1,1e-6)
def smin(a,b,k):
    h=np.clip(.5+.5*(b-a)/k,0,1);return b+(a-b)*h-k*h*(1-h)
def rz(a):c,s=np.cos(a),np.sin(a);return np.array([[c,-s,0],[s,c,0],[0,0,1.]])
def rx(a):c,s=np.cos(a),np.sin(a);return np.array([[1,0,0],[0,c,-s],[0,s,c]])
SKIN,HAIR,SHIRT,SHORT,SOCK,BOOT,GLOVE,EYE=range(8)
def limb(p,a,b,c,r):  # two segments
    return smin(cap(p,a,b,r[0],r[1]),cap(p,b,c,r[1],r[2]),.6)
POSES={
 'field':dict(hip=V(0,0,21),chest=V(0,.8,31),head=V(0,1.6,41.2),yaw=.12,
   legs=[(V(-2.3,0,20.5),V(-3.3,3.2,11.5),V(-3.5,.8,2.2)),(V(2.3,0,20.5),V(3.5,1.2,11.2),V(4.1,-3.2,2.4))],toe=[.05,-.25],
   arms=[(V(-4.7,.8,34.2),V(-8.3,-.8,28.4),V(-9.6,3.0,24.6)),(V(4.7,.8,34.2),V(8.2,-1.8,29.2),V(10.0,1.6,26.2))]),
 'keeper':dict(hip=V(0,-1.6,18.5),chest=V(0,.6,28),head=V(0,2.6,37.8),yaw=0,
   legs=[(V(-2.4,-1.4,18),V(-5.6,2.6,10.6),V(-6,-.4,2.3)),(V(2.4,-1.4,18),V(5.6,2.6,10.6),V(6,-.4,2.3))],toe=[.3,-.3],
   arms=[(V(-4.7,.8,31.2),V(-9.8,1.6,28.6),V(-13.2,4.0,33.4)),(V(4.7,.8,31.2),V(9.8,1.6,28.6),V(13.2,4.0,33.4))]),
}
def sdf(p,pose):
    P=POSES[pose];D={}
    hip,ch,hd=P['hip'],P['chest'],P['head'];keeper=pose=='keeper'
    # cloth folds: small displacement
    x,y,z=p[...,0],p[...,1],p[...,2]
    fold=.17*np.sin(z*1.15+x*.9+1.3*np.sin(y*.6))*np.sin(x*.55-z*.35+y*.5)+.08*np.sin(z*2.3-x*1.7+y)
    # torso
    t=ell(p,ch+V(0,.1,1.2),V(5.2,3.5,6.2));t=smin(t,cap(p,ch+V(-3.7,0,3.1),ch+V(3.7,0,3.1),1.9,1.9),2.0)
    t=smin(t,cap(p,hip+V(0,0,1.8),ch,3.7,3.9),2.2);t=smin(t,ell(p,ch+V(0,2.2,2.2),V(3.3,1.6,2.4)),1.2)
    hem=ell(p,hip+V(0,0,1.6),V(4.6,3.75,1.9));shirt=smin(t,hem,1.2)
    neck=cap(p,ch+V(0,.1,5),hd+V(0,-.5,-2.5),1.75,1.55)
    collar=np.sqrt((np.sqrt((p[...,0])**2+(p[...,1]-ch[1]-.25)**2)-1.95)**2+(p[...,2]-ch[2]-6.0-.18*(p[...,1]-ch[1]))**2)-.5
    sk=neck;gl=np.full(x.shape,1e3);slv=np.full(x.shape,1e3)
    for (a,b,c) in P['arms']:
        s=-1 if a[0]<0 else 1
        e=b if keeper else a+(b-a)*.8
        slv=np.minimum(slv,smin(cap(p,a,e,2.05,1.95 if not keeper else 1.6),cap(p,b,b+(c-b)*(.8 if keeper else .001),1.6 if keeper else .01,1.35 if keeper else .01),.7) if keeper else cap(p,a,e,2.05,2.05))
        arm=limb(p,a,b,c,(1.45,1.25,.85))
        d=(c-b)/np.linalg.norm(c-b);w=c+d*.6
        hs=1.5 if keeper else 1.
        up=V(0,0,1) if not keeper else V(0,-.3,1)
        side=np.cross(d,V(0,1,0));side/=np.linalg.norm(side)+1e-9
        hand=ell(p,w+d*.9*hs,V(1.05,.8,1.05)*hs*1.02)
        for i,f in enumerate((-.75,-.25,.25,.75)):
            q=w+d*1.1*hs+side*f*1.1*hs;hand=smin(hand,cap(p,q,q+d*(1.7-.35*abs(f))*hs+side*f*.35*hs+V(0,.35,-.25),.36*hs,.27*hs),.25)
        th=w+d*.4*hs;hand=smin(hand,cap(p,th,th+(d*.9+V(-s*.8,.8,.1))*hs,.4*hs,.3*hs),.3)
        if keeper: gl=np.minimum(gl,smin(hand,cap(p,c-d*1.1,c,1.45,1.3),.4));sk=smin(sk,arm,.2)
        else: sk=smin(sk,smin(arm,hand,.5),.2)
    shirt=smin(shirt,slv,1.1)+fold
    # shorts, legs
    sh=ell(p,hip+V(0,0,-.3),V(4.3,3.5,3.0));so=np.full(x.shape,1e3);bo=np.full(x.shape,1e3)
    for i,(a,b,c) in enumerate(P['legs']):
        k=a+(b-a)*.72;sh=smin(sh,cap(p,a,k,2.65,2.95),1.0)
        cut=(p-k)@((b-a)/np.linalg.norm(b-a));sh=np.maximum(sh,-1e3+0*cut)
        leg=limb(p,a,b,c,(2.2,1.65,1.05));leg=smin(leg,ell(p,b+V(0,.75,.1),V(1.1,.9,1.3)),.6)
        calf=ell(p,b+(c-b)*.36+V(0,-.75,0),V(1.45,1.5,3.0));sk=smin(sk,smin(leg,calf,.8),.2)
        s0=b+(c-b)*.24;sc=smin(cap(p,s0,c,1.78,1.22),ell(p,b+(c-b)*.38+V(0,-.7,0),V(1.7,1.72,2.9)),.7)
        rib=.05*np.sin(((p-s0)@((c-b)/np.linalg.norm(c-b)))*7);so=np.minimum(so,np.maximum(sc,-((p-s0)@((c-b)/np.linalg.norm(c-b))))+rib)
        so=np.minimum(so,cap(p,s0,s0+(c-b)*.05,1.9,1.9))
        R=rz(P['toe'][i]);f=c+V(0,0,0);tip=f+R@V(0,3.5,0);tip[2]=1.0;h=f.copy();h[2]=1.35;h=h+R@V(0,-.5,0)
        b_=smin(cap(p,h,tip,1.4,1.0),cap(p,V(*c),h,1.3,1.4),.8);b_=np.maximum(b_,-p[...,2]+.0)
        sole=np.maximum(cap(p,h*V(1,1,0)+V(0,0,.35),tip*V(1,1,0)+V(0,0,.35),1.55,1.2),np.abs(p[...,2]-.3)-.35)
        lace=np.minimum.reduce([cap(p,h+(tip-h)*u+V(-.6,0,1.05-.25*u),h+(tip-h)*u+V(.6,.1,1.05-.25*u),.16,.16) for u in(.3,.42,.54)])
        bo=np.minimum(bo,np.minimum(smin(b_,sole,.2),lace+.05))
    sh=sh+fold*.9
    # head
    Rh=rz(P['yaw']);q=(p-hd)@Rh
    h=ell(q,V(0,0,.5),V(2.75,3.15,3.35));h=smin(h,ell(q,V(0,.75,-1.7),V(1.95,2.05,1.9)),1.0)
    h=smin(h,ell(q,V(0,2.35,-2.6),V(.95,.75,.65)),.6)          # chin
    h=smin(h,cap(q,V(0,2.95,.55),V(0,3.6,-.65),.3,.5),.4)       # nose
    h=smin(h,cap(q,V(-1.5,2.55,1.05),V(1.5,2.55,1.05),.42,.42),.5) # brow
    for s in(-1,1):
        h=-smin(-h,ell(q,V(s*1.1,3.15,.45),V(.62,.5,.42)),.35)
        h=smin(h,ell(q,V(s*2.75,-.1,-.1),V(.4,.75,1.0)),.25)
        h=smin(h,ell(q,V(s*1.55,2.0,-.7),V(.8,.7,.7)),.6)
    h=-smin(-h,cap(q,V(-.75,3.1,-1.62),V(.75,3.1,-1.62),.14,.14),.2)
    h=smin(h,cap(q,V(-.5,2.85,-1.95),V(.5,2.85,-1.95),.22,.22),.2)
    eye=np.minimum(ell(q,V(-1.08,2.52,.42),V(.5,.42,.36)),ell(q,V(1.08,2.52,.42),V(.5,.42,.36)))
    strand=.09*np.sin(np.arctan2(q[...,0],q[...,2]+1)*16+q[...,1]*1.5+np.sin(q[...,1]*1.3)*1.4)
    ha=smin(ell(q,V(0,-.45,1.15),V(3.1,3.35,3.35)),ell(q,V(.5,1.7,3.35),V(2.1,1.5,1.0)),.8)+strand
    ha=np.maximum(ha,-(ell(q,V(0,3.6,-1.2),V(2.75,3.1,3.6))));ha=np.maximum(ha,-(q[...,2]+1.7+.35*q[...,1]*(q[...,1]<0)))
    sk=smin(sk,h,.5);shirt=np.minimum(shirt,collar)
    sk=smin(sk,sk+0,.01)
    A=np.stack([sk,ha,shirt,sh,so,bo,gl,eye]);return A
def d_all(p,pose):
    A=sdf(p,pose);return A.min(0)
def chunks(f,p,n=400000):
    return np.concatenate([f(p[i:i+n]) for i in range(0,len(p),n)])
def hexc(h):return np.array([int(h[i:i+2],16) for i in(1,3,5)])/255.
KITS={ # original teams
 'aurora':dict(shirt='#c9432f',alt='#f1e6cf',short='#f1e6cf',sock='#c9432f',sock2='#f1e6cf',boot='#1b1715',pat='sash',skin='#c98d68',hair='#2c1a10'),
 'maestrale':dict(shirt='#0f5f66',alt='#e0a63a',short='#12333b',sock='#e0a63a',sock2='#0f5f66',boot='#e9e4d8',pat='hoop',skin='#a86d49',hair='#17100c'),
 'aurora_k':dict(shirt='#5d7a35',alt='#f1e6cf',short='#24291c',sock='#5d7a35',sock2='#f1e6cf',boot='#1b1715',pat='yoke',skin='#d29a77',hair='#6b3f1d'),
 'maestrale_k':dict(shirt='#6e4a86',alt='#e0a63a',short='#241c2c',sock='#6e4a86',sock2='#e0a63a',boot='#e9e4d8',pat='yoke',skin='#8a5535',hair='#0e0a08')}
def make(pose,kits,tris,T=1024):
    s=.22;lo=V(-18,-9,-.6);hi=V(18,9,47.5)
    n=np.ceil((hi-lo)/s).astype(int);G=[lo[i]+s*np.arange(n[i]) for i in range(3)]
    vol=np.empty(n,np.float32)
    for i in range(0,n[0],12):
        g=np.stack(np.meshgrid(G[0][i:i+12],G[1],G[2],indexing='ij'),-1);vol[i:i+12]=d_all(g,pose)
    v,f,_,_=measure.marching_cubes(vol,0,spacing=(s,)*3);v+=lo;f=f[:,::-1]
    v2,f2=fast_simplification.simplify(v.astype(np.float32),f.astype(np.int32),target_count=tris)
    bpy.ops.wm.read_factory_settings(use_empty=True)
    m=bpy.data.meshes.new(pose);m.from_pydata(v2.tolist(),[],f2.tolist());m.update();o=bpy.data.objects.new(pose,m);bpy.context.collection.objects.link(o)
    bpy.context.view_layer.objects.active=o;o.select_set(True)
    bpy.ops.object.mode_set(mode='EDIT');bpy.ops.mesh.select_all(action='SELECT');bpy.ops.mesh.normals_make_consistent()
    bpy.ops.uv.smart_project(angle_limit=1.15,island_margin=.004);bpy.ops.object.mode_set(mode='OBJECT')
    me=o.data;me.calc_loop_triangles()
    P=np.empty(len(me.vertices)*3);me.vertices.foreach_get('co',P);P=P.reshape(-1,3)
    uv=np.empty(len(me.loops)*2);me.uv_layers.active.data.foreach_get('uv',uv);uv=uv.reshape(-1,2)
    li=np.array([t.loops[:] for t in me.loop_triangles]);vi=np.array([t.vertices[:] for t in me.loop_triangles])
    pos=np.zeros((T,T,3));mask=np.zeros((T,T),bool)
    for a,b in zip(li,vi):
        U=uv[a]*T-.5;x0,y0=np.floor(U.min(0)).astype(int)-1;x1,y1=np.ceil(U.max(0)).astype(int)+2
        x0,y0=max(x0,0),max(y0,0);x1,y1=min(x1,T),min(y1,T)
        X,Y=np.meshgrid(np.arange(x0,x1),np.arange(y0,y1))
        d=(U[1,1]-U[2,1])*(U[0,0]-U[2,0])+(U[2,0]-U[1,0])*(U[0,1]-U[2,1])
        if abs(d)<1e-9:continue
        w0=((U[1,1]-U[2,1])*(X-U[2,0])+(U[2,0]-U[1,0])*(Y-U[2,1]))/d;w1=((U[2,1]-U[0,1])*(X-U[2,0])+(U[0,0]-U[2,0])*(Y-U[2,1]))/d;w2=1-w0-w1
        e=-.02;k=(w0>=e)&(w1>=e)&(w2>=e);pos[Y[k],X[k]]=w0[k][:,None]*P[b[0]]+w1[k][:,None]*P[b[1]]+w2[k][:,None]*P[b[2]];mask[Y[k],X[k]]=1
    q=pos[mask]
    def grad(p):
        e=.09;g=np.stack([chunks(lambda r:d_all(r,pose),p+np.eye(3)[i]*e)-chunks(lambda r:d_all(r,pose),p-np.eye(3)[i]*e) for i in range(3)],-1);return g/(L(g)[:,None]+1e-9)
    N=grad(q);q=q-N*chunks(lambda r:d_all(r,pose),q)[:,None];N=grad(q)
    ao=np.zeros(len(q))
    for i,h in enumerate((.5,1.1,2.2,4.)):
        ao+=np.clip(h-chunks(lambda r:d_all(r,pose),q+N*h),0,None)/h*(.8**i)
    ao=np.clip(1-.34*ao,.12,1)
    A=np.concatenate([sdf(q[i:i+400000],pose).T for i in range(0,len(q),400000)]);lab=A.argmin(1)
    rng=np.random.default_rng(3);x,y,z=q.T;c=POSES[pose]['chest'];hp=POSES[pose]['hip'];hd=POSES[pose]['head']
    mott=.03*np.sin(x*2.1+np.sin(z*1.7)*2)*np.sin(z*1.3+y*2.2)
    for kn in kits:
        K=KITS[kn];C=lambda n:hexc(K[n]);col=np.zeros((len(q),3))
        col[lab==SKIN]=C('skin');col[lab==HAIR]=C('hair');col[lab==SHORT]=C('short');col[lab==SOCK]=C('sock');col[lab==BOOT]=C('boot');col[lab==GLOVE]=hexc('#e8e2d2');col[lab==EYE]=hexc('#f2ece0')
        sl=lab==SHIRT;col[sl]=C('shirt');zz=z-c[2]
        if K['pat']=='sash':al=sl&(np.abs(x*.75+zz-.8)<1.35)&(np.abs(x)<5.6)
        elif K['pat']=='hoop':al=sl&(np.abs(zz-1.0)<1.25)&(np.abs(x)<5.4)
        else:al=sl&(zz>3.0)&(np.abs(x)<5.2)
        col[al]=C('alt');col[sl&(L(np.stack([x,y-c[1]],-1))<2.7)&(zz>5.3)]=C('alt')
        st=(lab==SHORT)&(np.abs(x)>4.35)&(z<hp[2]+1);col[st]=C('alt') if K['pat']!='sash' else C('shirt')
        for a,b,cc in POSES[pose]['legs']:
            s0=b+(cc-b)*.24;t=(q-s0)@((cc-b)/np.linalg.norm(cc-b));near=np.abs(x-b[0])<3
            col[(lab==SOCK)&near&(t<1.0)]=C('sock2')
        col[(lab==BOOT)&(z<.62)]=hexc('#7a5b3c')
        R=rz(POSES[pose]['yaw']);h=(q-hd)@R
        sk=lab==SKIN;ck=sk&(L(h-V(0,2.2,-.7))<2.3)
        fl=np.exp(-(((np.abs(h[:,0])-1.6)/.8)**2+((h[:,2]+.8)/.8)**2))*(h[:,1]>1);col=col*(1-(.28*fl*sk)[:,None])+hexc('#b9503f')*(.28*fl*sk)[:,None]
        lip=sk&(np.abs(h[:,0])<.85)&(np.abs(h[:,2]+1.75)<.34)&(h[:,1]>2);col[lip]=col[lip]*.5+hexc('#8e3a30')*.5
        for s in(-1,1):
            ir=(lab==EYE)&(((h[:,0]-s*1.08)**2+(h[:,2]-.42)**2)<.29**2);col[ir]=hexc('#1a120d')
            br=sk&(np.abs(h[:,0]-s*1.15)<.72)&(np.abs(h[:,2]-1.2+.12*np.abs(h[:,0]-s*1.0))<.17)&(h[:,1]>1.8);col[br]=C('hair')
        shade=ao*.62+.38;edge=np.clip(1+mott,0,2)
        lin=np.clip(col*(shade*edge)[:,None]+rng.normal(0,.006,len(q))[:,None],0,1)
        im=np.zeros((T,T,3));im[mask]=lin;save(im,mask,f'out/t_{pose}_{kn}.jpg')
    im=np.zeros((T,T,3));im[mask]=np.stack([N[:,0],N[:,2],-N[:,1]],-1)*.5+.5;save(im,mask,f'out/n_{pose}.jpg',95) # to y-up
    np.savez(f'out/{pose}.npz',P=P[vi].reshape(-1,3),uv=uv[li].reshape(-1,2))
    print(pose,len(f),len(f2))
def save(im,mask,fn,q=90):
    from scipy.ndimage import distance_transform_edt
    i=distance_transform_edt(~mask,return_distances=False,return_indices=True);im=im[i[0],i[1]]
    Image.fromarray((im[::-1]*255+.5).clip(0,255).astype(np.uint8)).save(fn,quality=q,subsampling=0)
if __name__=='__main__':
    make('field',['aurora','maestrale'],3400);make('keeper',['aurora_k','maestrale_k'],3400)
