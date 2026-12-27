import bpy,bmesh,numpy as np,random,sys,math
from mathutils import Vector
mode=sys.argv[-1]   # floor|walls|furn|table|pano|view
random.seed(7)
bpy.ops.wm.read_factory_settings(use_empty=True);S=bpy.context.scene;S.render.engine='CYCLES'
G={k:[] for k in('floor','walls','furn','table','brass')}
def link(o):S.collection.objects.link(o);return o
def mat(name,f,rough=.5,metal=0):
    m=bpy.data.materials.get(name)
    if m:return m
    m=bpy.data.materials.new(name);m.use_nodes=True;N=m.node_tree;b=N.nodes['Principled BSDF'];b.inputs['Roughness'].default_value=rough;b.inputs['Metallic'].default_value=metal
    if callable(f):N.links.new(f(N),b.inputs['Base Color'])
    else:b.inputs['Base Color'].default_value=(*f,1)
    return m
def hx(h):
    c=[int(h[i:i+2],16)/255 for i in(1,3,5)];return tuple(((x+.055)/1.055)**2.4 if x>.04 else x/12.92 for x in c)
def wood(a,b,axis=0,s=1.,planks=None):
    def f(N):
        n=N.nodes;l=N.links;g=n.new('ShaderNodeNewGeometry');oi=n.new('ShaderNodeAttribute');oi.attribute_name='rnd'
        mp=n.new('ShaderNodeVectorMath');mp.operation='MULTIPLY';v=[22*s]*3;v[axis]=1.3*s;mp.inputs[1].default_value=v;l.new(g.outputs['Position'],mp.inputs[0])
        ad=n.new('ShaderNodeVectorMath');ad.operation='ADD';l.new(mp.outputs[0],ad.inputs[0])
        sc=n.new('ShaderNodeVectorMath');sc.operation='SCALE';sc.inputs[0].default_value=(37,91,53);l.new(oi.outputs['Fac'],sc.inputs['Scale']);l.new(sc.outputs[0],ad.inputs[1])
        n1=n.new('ShaderNodeTexNoise');n1.inputs['Scale'].default_value=1;n1.inputs['Detail'].default_value=7;n1.inputs['Distortion'].default_value=.9
        w=n.new('ShaderNodeTexNoise');w.inputs['Scale'].default_value=6;w.inputs['Detail'].default_value=4
        src=ad.outputs[0];pl=None
        if planks:
            br=n.new('ShaderNodeTexBrick');br.inputs['Scale'].default_value=1;br.inputs['Brick Width'].default_value=1.35;br.inputs['Row Height'].default_value=.135;br.inputs['Mortar Size'].default_value=.0018;br.inputs['Color1'].default_value=(0,0,0,1);br.inputs['Color2'].default_value=(1,1,1,1);br.inputs['Mortar'].default_value=(.5,.5,.5,1);br.offset=.37;l.new(g.outputs['Position'],br.inputs['Vector'])
            s2=n.new('ShaderNodeVectorMath');s2.operation='SCALE';s2.inputs[0].default_value=(17,29,11);sp=n.new('ShaderNodeSeparateColor');l.new(br.outputs['Color'],sp.inputs[0]);l.new(sp.outputs[0],s2.inputs['Scale'])
            a2=n.new('ShaderNodeVectorMath');a2.operation='ADD';l.new(src,a2.inputs[0]);l.new(s2.outputs[0],a2.inputs[1]);src=a2.outputs[0];pl=(br,sp)
        l.new(src,n1.inputs['Vector']);l.new(src,w.inputs['Vector'])
        r=n.new('ShaderNodeValToRGB');r.color_ramp.elements[0].position=.3;r.color_ramp.elements[1].position=.72;r.color_ramp.elements[0].color=(*hx(a),1);r.color_ramp.elements[1].color=(*hx(b),1);l.new(n1.outputs[0],r.inputs[0])
        mx=n.new('ShaderNodeMix');mx.data_type='RGBA';mx.blend_type='MULTIPLY';mx.inputs[0].default_value=.55;l.new(r.outputs[0],mx.inputs[6])
        r2=n.new('ShaderNodeValToRGB');r2.color_ramp.elements[0].position=.36;r2.color_ramp.elements[1].position=.52;r2.color_ramp.elements[0].color=(.3,.26,.22,1);l.new(w.outputs[0],r2.inputs[0]);l.new(r2.outputs[0],mx.inputs[7]);out=mx.outputs[2]
        if pl:
            m2=n.new('ShaderNodeMix');m2.data_type='RGBA';m2.blend_type='MULTIPLY';m2.inputs[0].default_value=1;rr=n.new('ShaderNodeMapRange');rr.inputs[3].default_value=.62;rr.inputs[4].default_value=1.12;l.new(pl[1].outputs[0],rr.inputs[0]);l.new(out,m2.inputs[6]);l.new(rr.outputs[0],m2.inputs[7])
            m3=n.new('ShaderNodeMix');m3.data_type='RGBA';l.new(pl[0].outputs['Fac'],m3.inputs[0]);l.new(m2.outputs[2],m3.inputs[6]);m3.inputs[7].default_value=(.015,.008,.004,1);out=m3.outputs[2]
        return out
    return f
def mott(a,b,sc=3.,det=5):
    def f(N):
        g=N.nodes.new('ShaderNodeNewGeometry');t=N.nodes.new('ShaderNodeTexNoise');t.inputs['Scale'].default_value=sc;t.inputs['Detail'].default_value=det;N.links.new(g.outputs['Position'],t.inputs['Vector'])
        r=N.nodes.new('ShaderNodeValToRGB');r.color_ramp.elements[0].position=.35;r.color_ramp.elements[1].position=.68;r.color_ramp.elements[0].color=(*hx(a),1);r.color_ramp.elements[1].color=(*hx(b),1);N.links.new(t.outputs[0],r.inputs[0]);return r.outputs[0]
    return f
WAL=('walnut',wood('#4a2a17','#8a5631',0,1.6),.3);WALY=('walnutY',wood('#4a2a17','#8a5631',1,1.6),.3);WALZ=('walnutZ',wood('#43261a','#7d4d2c',2,1.),.35)
ASH=('ash',wood('#b98d5a','#dcb988',0,2.2),.35);ASHY=('ashY',wood('#b98d5a','#dcb988',1,2.2),.35)
def add(me,g,m,name='o'):
    o=link(bpy.data.objects.new(name,me));me.materials.append(mat(*m) if isinstance(m,tuple) else m);G[g].append(o);return o
def box(g,m,c,d,bev=.003,seg=2,rot=None,sub=0):
    bm=bmesh.new();bmesh.ops.create_cube(bm,size=1);bmesh.ops.scale(bm,vec=d,verts=bm.verts)
    if bev:bmesh.ops.bevel(bm,geom=bm.edges[:],offset=bev,segments=seg,affect='EDGES',profile=.5)
    me=bpy.data.meshes.new('b');bm.to_mesh(me);bm.free();o=add(me,g,m);o.location=c
    if rot:o.rotation_euler=rot
    if bev and seg>1:
        me.shade_smooth();md=o.modifiers.new('w','WEIGHTED_NORMAL')
    return o
def lathe(g,m,c,prof,n=24):
    v=[];f=[]
    for r,z in prof:
        for i in range(n):a=2*math.pi*i/n;v.append((r*math.cos(a),r*math.sin(a),z))
    for j in range(len(prof)-1):
        for i in range(n):k=(i+1)%n;f.append((j*n+i,j*n+k,(j+1)*n+k,(j+1)*n+i))
    me=bpy.data.meshes.new('l');me.from_pydata(v,[],f);me.shade_smooth();o=add(me,g,m);o.location=c;return o
def tube(g,m,a,b,r,n=10):
    a,b=Vector(a),Vector(b);L=(b-a).length;o=lathe(g,m,a,[(0,0),(r,0),(r,L),(0,L)],n);o.rotation_euler=(b-a).to_track_quat('Z','Y').to_euler();o.data.shade_smooth();o.modifiers.new('e','EDGE_SPLIT').split_angle=.8;return o
# ---- shell; Blender z-up, table centre at x=y=0
X,Y,H=2.7,2.35,2.75
floorm=('floor',wood('#5b3920','#96653b',0,1.0,True),.35)
box('floor',floorm,(0,0,-.02),(2*X,2*Y,.04),0)
PL=('plaster',mott('#8d8067','#998c72',1.6,6),.9);PANEL=('panel',mott('#243f3d','#2a4745',2,4),.5);CEIL=('ceil',mott('#b8ad98','#c2b8a4',1.3),.9)
box('walls',CEIL,(0,0,H+.05),(2*X,2*Y,.1),0)
wx0,wx1,wz0,wz1=-.8,.8,.95,2.2   # window in wall y=+Y
box('walls',PL,(-X-.05,0,H/2),(.1,2*Y+.2,H),0);box('walls',PL,(X+.05,0,H/2),(.1,2*Y+.2,H),0);box('walls',PL,(0,-Y-.05,H/2),(2*X,.1,H),0)
box('walls',PL,((-X+wx0)/2,Y+.05,H/2),(X+wx0,.1,H),0);box('walls',PL,((X+wx1)/2,Y+.05,H/2),(X-wx1,.1,H),0);box('walls',PL,(0,Y+.05,wz0/2),(wx1-wx0,.1,wz0),0);box('walls',PL,(0,Y+.05,(H+wz1)/2),(wx1-wx0,.1,H-wz1),0)
for s,ax,L in((-1,0,Y),(1,0,Y),(-1,1,X),(1,1,X)):       # wainscot
    n=int(L*2/.6);W=2*L/n
    def bb(c,d,m=PANEL,b=.004):
        t,z,o=c;p=(s*(X-o),t,z) if ax==0 else (t,s*(Y-o),z);q=(d[2],d[0],d[1]) if ax==0 else(d[0],d[2],d[1]);box('walls',m,p,q,b)
    bb((0,.44,.006),(2*L,.88,.012),b=0);bb((0,.9,.022),(2*L,.045,.044));bb((0,.07,.016),(2*L,.14,.032));bb((0,.8,.014),(2*L,.09,.028))
    for i in range(n+1):bb((min(max(-L+i*W,-L+.04),L-.04),.45,.013),(.08,.78,.026))
for x in(-1.8,-.6,.6,1.8):box('walls',('beam',wood('#3a2214','#5d3a22',1,.8),.6),(x,0,H-.07),(.13,2*Y,.14),.008)
# window joinery
for x in(wx0+.03,0,wx1-.03):box('furn',WALZ,(x,Y+.05,(wz0+wz1)/2),(.06 if x else .045,.07,wz1-wz0))
for z in(wz0+.03,1.75,wz1-.03):box('furn',WAL,(0,Y+.05,z),(wx1-wx0,.065,.055 if z!=1.75 else .035))
box('furn',WAL,(0,Y-.03,wz0-.01),(1.8,.18,.035))
cur=('curtain',mott('#7d3423','#8b3d29',5),.9)
for s in(-1,1):
    v=[];f=[];n=60
    for j in range(2):
        for i in range(n+1):
            u=i/n;v.append((s*(.78+u*.42),Y-.10+.028*math.sin(u*44)+.01*math.sin(u*17),2.36-j*2.2))
    for i in range(n):f.append((i,i+1,n+2+i,n+1+i))
    me=bpy.data.meshes.new('c');me.from_pydata(v,[],f);me.shade_smooth();o=add(me,'furn',cur);o.modifiers.new('s','SOLIDIFY').thickness=.004
tube('furn',('iron',hx('#2a2724'),.4),(-1.3,Y-.1,2.38),(1.3,Y-.1,2.38),.012)
# bookcase on x=-X wall
bx=-X+.17
for y in(-1.0,-.02,.96):box('furn',WALZ,(bx,y-.02,1.05),(.306,.03,2.106))
for k in range(6):box('furn',WALY,(bx,-.04,.06+k*.405),(.30,1.98,.028))
box('furn',WALY,(-X+.03,-.04,1.05),(.012,1.96,2.1),0)
cols=['#6d2a20','#27443f','#b98b3e','#2b3550','#7c6a4f','#c9b48c','#4b2f3d','#8a4a2a','#38502f','#1f2426','#a35a35']
for k in range(5):
    for y0 in(-.97,.01):
        y=y0
        while y<y0+.90:
            w=random.uniform(.016,.045);h=random.uniform(.2,.335);d=random.uniform(.15,.21)
            if random.random()<.07:y+=random.uniform(.05,.16);continue
            c=random.choice(cols);lean=random.uniform(0,.03)
            box('furn',('book'+c,mott(c,c,8),.6),(bx+.02-(0),y+w/2,.075+k*.405+h/2),(d,w,h),.002,1,(random.choice((0,0,0,lean)),0,0))
            if random.random()<.6:box('furn',('gilt',hx('#c9a24f'),.4),(bx+.02+d/2,y+w/2,.075+k*.405+h*.78),(.0015,w*.8,.006),0)
            y+=w+.0015
# sideboard x=+X
box('furn',WALY,(X-.26,.1,.46),(.46,1.7,.6),.008);box('furn',WALY,(X-.26,.1,.775),(.5,1.76,.03),.006)
for i in range(3):
    box('furn',WALY,(X-.492,.1+(i-1)*.555,.46),(.012,.53,.55),.004);tube('furn',('brs',hx('#b8893c'),.3),(X-.5,.1+(i-1)*.555,.5),(X-.525,.1+(i-1)*.555,.5),.012)
for y in(-.65,.85):
    for x in(X-.44,X-.08):lathe('furn',WALZ,(x,y,0),[(.014,0),(.024,.17)],12)
lathe('furn',('cer',mott('#c8bda4','#d8cfba',9),.4),(X-.27,.62,.79),[(0,0),(.05,0),(.085,.06),(.09,.13),(.05,.2),(.032,.24),(.045,.27),(.04,.27),(.026,.24)],32)
lathe('furn',('cer2',mott('#1f4c50','#2d6468',9),.3),(X-.22,.4,.79),[(0,0),(.06,0),(.07,.05),(.055,.1),(.05,.1),(.06,.05)],32)
lathe('furn',('lampb',hx('#7d4a2b'),.4),(X-.27,-.5,.79),[(0,0),(.07,0),(.075,.02),(.03,.05),(.045,.13),(.015,.2),(.012,.3)],28)
shade=('shade',hx('#d9b27a'),.9);lathe('furn',shade,(X-.27,-.5,1.05),[(.15,0),(.10,.2)],36)
# framed abstract pictures (original compositions)
def pic(axis,c,w,h,pal,seed):
    r=random.Random(seed);sg=1 if c[0 if axis==0 else 1]>0 else -1
    def p(dx,dz,dep,W,HH,m,b=0):
        if axis==0:box('furn',m,(c[0]-sg*dep,c[1]+dx,c[2]+dz),(.008,W,HH),b)
        else:box('furn',m,(c[0]+dx,c[1]-sg*dep,c[2]+dz),(W,.008,HH),b)
    for q in((0,h/2,w+.05,.035),(0,-h/2,w+.05,.035)):p(q[0],q[1],.012,q[2],q[3],WALY if axis==0 else WAL,.003)
    for q in(-w/2,w/2):p(q,0,.012,.035,h,WALZ,.003)
    p(0,0,.004,w,h,('mat',hx('#d9cfba'),.9));iw,ih=w*.76,h*.78;p(0,0,.0055,iw,ih,('pg'+pal[0],mott(pal[0],pal[0]),.9))
    for i in range(5):
        a=r.uniform(.12,.4)*iw;b=r.uniform(.15,.5)*ih;p(r.uniform(-.5,.5)*(iw-a),r.uniform(-.5,.5)*(ih-b),.0065+i*.0009,a,b,('p'+pal[1+i%3],hx(pal[1+i%3]),.9))
pic(0,(X,.1,1.55),.9,.62,['#e4d5b5','#c9432f','#0f5f66','#e0a63a'],3)
pic(1,(-1.35,-Y,1.62),.5,.68,['#203a44','#e0a63a','#d8cdb4','#a8402c'],5);pic(1,(-.65,-Y,1.62),.5,.68,['#d6c39a','#203a44','#7d4a2b','#c9432f'],9)
# door on -Y wall
box('furn',WALZ,(1.35,-Y+.02,1.03),(.88,.04,2.06),.004);
for z in(.55,1.5):box('furn',WALZ,(1.35,-Y+.045,z),(.62,.02,.7),.012,3)
for x in(.87,1.83):box('furn',WALZ,(x,-Y+.03,1.07),(.09,.06,2.14),.005)
box('furn',WAL,(1.35,-Y+.03,2.15),(1.05,.06,.09),.005);tube('furn',('brs',hx('#b8893c'),.3),(1.02,-Y+.05,1.02),(1.02,-Y+.1,1.02),.013);tube('furn',('brs',hx('#b8893c'),.3),(1.02,-Y+.1,1.02),(1.13,-Y+.1,1.02),.009)
# armchair
LE=('leather',mott('#5f3019','#7d4425',14,6),.45)
def ch(c,d,b,r=(0,0,0)):
    a=-2.45;q=Vector(c);x=q.x*math.cos(a)-q.y*math.sin(a);y=q.x*math.sin(a)+q.y*math.cos(a);box('furn',LE,(-1.95+x,1.62+y,q.z),d,b,5,(r[0],r[1],a))
ch((0,0,.24),(.74,.72,.2),.05);ch((0,.02,.4),(.52,.6,.16),.07);ch((0,-.32,.62),(.72,.18,.66),.08,(.16,0,0));ch((.36,.03,.44),(.17,.72,.36),.08);ch((-.36,.03,.44),(.17,.72,.36),.08)
# plant
lathe('furn',('pot',mott('#a5522f','#b9653f',7),.8),(2.2,1.85,0),[(0,0),(.13,0),(.18,.3),(.19,.3),(.19,.34),(.165,.34),(.16,.29),(0,.29)],32)
lf=('leaf',mott('#1f3d1c','#35602c',9),.4)
for i in range(34):
    a=i*2.4;t=random.uniform(.25,1.15);L=random.uniform(.3,.55);W=random.uniform(.06,.1);v=[];f=[];n=8
    for j in range(n+1):
        u=j/n;r=.04+u*L*math.sin(t);z=.32+.25+L*u*math.cos(t)*1.9-.28*u*u*math.sin(t);w=W*math.sin(math.pi*min(1,u*.93+.05))**.8
        for q in(-1,0,1):v.append((2.2+(r*math.cos(a)-q*w*math.sin(a))*.9,1.85+(r*math.sin(a)+q*w*math.cos(a))*.9,z+(.02 if q else 0)))
    v=[(min(x,X-.02),min(y,Y-.15),z) for x,y,z in v]
    for j in range(n):
        for q in(0,1):k=j*3+q;f.append((k,k+1,k+4,k+3))
    me=bpy.data.meshes.new('f');me.from_pydata(v,[],f);me.shade_smooth();add(me,'furn',lf);tube('furn',lf,(2.2,1.85,.28),(2.2+.036*math.cos(a),1.85+.036*math.sin(a),.57),.004,5)
# rug
def rug(N):
    g=N.nodes.new('ShaderNodeNewGeometry');s=N.nodes.new('ShaderNodeSeparateXYZ');N.links.new(g.outputs['Position'],s.inputs[0])
    def M(op,a,b=None):
        m=N.nodes.new('ShaderNodeMath');m.operation=op
        for i,v in enumerate((a,b)):
            if v is None:continue
            if isinstance(v,(int,float)):m.inputs[i].default_value=v
            else:N.links.new(v,m.inputs[i])
        return m.outputs[0]
    e=M('MAXIMUM',M('SUBTRACT',M('ABSOLUTE',s.outputs[0]),1.35),M('SUBTRACT',M('ABSOLUTE',s.outputs[1]),1.0));d=M('MULTIPLY',e,-1)
    r=N.nodes.new('ShaderNodeValToRGB');r.color_ramp.interpolation='CONSTANT';el=r.color_ramp.elements;el[0].color=(*hx('#d2bd92'),1);el[1].position=.05;el[1].color=(*hx('#6a241b'),1)
    for p,c in((.14,'#d2bd92'),(.155,'#1d3b45'),(.23,'#d2bd92'),(.245,'#7a2c20')):q=el.new(p);q.color=(*hx(c),1)
    N.links.new(d,r.inputs[0]);t=N.nodes.new('ShaderNodeTexNoise');t.inputs['Scale'].default_value=160;N.links.new(g.outputs['Position'],t.inputs['Vector']);mp=N.nodes.new('ShaderNodeMapRange');mp.inputs[3].default_value=.45;mp.inputs[4].default_value=1.45;N.links.new(t.outputs[0],mp.inputs[0])
    m=N.nodes.new('ShaderNodeMix');m.data_type='RGBA';m.blend_type='MULTIPLY';m.inputs[0].default_value=1;N.links.new(r.outputs[0],m.inputs[6]);N.links.new(mp.outputs[0],m.inputs[7]);return m.outputs[2]
box('furn',('rug',rug,.95),(0,0,.006),(2.7,2.0,.012),0)
# pendant
PZ=1.78
lathe('furn',('enamel',hx('#21433f'),.3),(0,0,PZ),[(.27,0),(.262,.012),(.2,.09),(.1,.15),(.05,.19),(.035,.24),(0,.24)],48)
lathe('furn',('enamelin',hx('#e9e1cd'),.5),(0,0,PZ-.001),[(.268,0),(.258,.011),(.196,.086),(.098,.146),(0,.15)],48)
tube('furn',('iron',hx('#2a2724'),.4),(0,0,PZ+.24),(0,0,H),.004,6)
# ---- table
T=.80;PXh,PYh=.65,.42;gw,gd=.095,.08;bh,bt=.024,.03;OX,OY=PXh+.17,PYh+.085
box('table',WAL,(0,0,T-.045),(2*OX,2*OY,.07),.008,3)                        # body, below the cloth
for s in(-1,1):
    box('table',WAL,(0,s*(PYh+bt+(OY-PYh-bt)/2),T-.004),(2*OX,OY-PYh-bt,.03),.005)
    box('table',ASH,(0,s*(PYh+bt/2),T+.001),(2*PXh+2*bt,bt,2*bh-.002),.004,3)
    for q in(-1,1):
        L=PYh-gw;box('table',ASHY,(s*(PXh+bt/2),q*(gw+L/2),T+.001),(bt,L,2*bh-.002),.004,3)
        w=OX-PXh-bt;box('table',WALY,(s*(PXh+bt+w/2),q*(gw+(PYh+bt-gw)/2),T-.004),(w,PYh+bt-gw,.03),.005)
    w=OX-PXh-gd;box('table',WALY,(s*(PXh+gd+w/2),0,T-.004),(w,2*gw,.03),.005)
box('table',WAL,(0,0,T-.12),(2*OX-.16,2*OY-.14,.09),.004)
for x in(-.6,.6):
    for y in(-.36,.36):lathe('table',WALZ,(x,y,0),[(.02,0),(.026,.02),(.022,.05),(.034,.3),(.042,.5),(.034,.58),(.046,.6),(.046,.7)],24)
    box('table',WALY,(x,0,.2),(.035,.70,.05),.006)
box('table',WAL,(0,0,.2),(1.18,.035,.05),.006)
BR=('brass',hx('#c08f3e'),.25,1)
for s in(-1,1):
    for q in(-1,1):
        box('brass',BR,(s*(OX-.022),q*(OY-.022),T+.0125),(.05,.05,.003),.001)
        lathe('brass',BR,(s*(OX-.022),q*(OY-.022),T+.014),[(.006,0),(.005,.0015),(0,.002)],16)
        tube('brass',BR,(s*PXh,q*gw,T),(s*PXh,q*gw,T+.088),.0032,12)
        tube('brass',BR,(s*(PXh+gd-.012),q*(gw-.004),T),(s*(PXh+gd-.012),q*(gw-.004),T+.05),.002,8);tube('brass',BR,(s*PXh,q*gw,T+.088),(s*(PXh+gd-.012),q*(gw-.004),T+.05),.002,8)
    tube('brass',BR,(s*PXh,-gw-.003,T+.088),(s*PXh,gw+.003,T+.088),.0032,12);tube('brass',BR,(s*(PXh+gd-.012),-gw,T+.05),(s*(PXh+gd-.012),gw,T+.05),.002,8)
# cloth stand-in (rendered live, here for bounce)
import mathutils
cl=box('x' if 0 else 'brass',('cloth',hx('#2f6a38'),.95),(0,0,T-.005),(2*PXh+2*gd,2*PYh,.01),0);G['brass'].remove(cl)
# ---- lights
def area(c,to,size,e,col,shape='SQUARE'):
    l=bpy.data.lights.new('a','AREA');l.energy=e;l.color=col;l.size=size;l.shape=shape;o=link(bpy.data.objects.new('a',l));o.location=c;o.rotation_euler=(Vector(to)-Vector(c)).to_track_quat('-Z','Y').to_euler();return o
area((0,0,PZ+.05),(0,0,0),.3,34,(1,.78,.52),'DISK')
pl=bpy.data.lights.new('p','POINT');pl.energy=9;pl.color=(1,.66,.36);pl.shadow_soft_size=.05;o=link(bpy.data.objects.new('p',pl));o.location=(X-.27,-.5,1.15)
a=area((0,Y+.35,1.65),(0,0,1.0),1.5,80,(.50,.64,1.0))
a=area((-1.6,-1.2,2.55),(-1.6,-1.2,0),1.2,30,(1,.8,.58))
def em(c,d,col,st):
    m=bpy.data.materials.new('em');m.use_nodes=True;b=m.node_tree.nodes['Principled BSDF'];b.inputs['Emission Color'].default_value=(*col,1);b.inputs['Emission Strength'].default_value=st;b.inputs['Base Color'].default_value=(0,0,0,1)
    bm=bmesh.new();bmesh.ops.create_cube(bm,size=1);bmesh.ops.scale(bm,vec=d,verts=bm.verts);me=bpy.data.meshes.new('e');bm.to_mesh(me);bm.free();me.materials.append(m);o=link(bpy.data.objects.new('e',me));o.location=c;return o
sh=bpy.data.materials.get('shade');b=sh.node_tree.nodes['Principled BSDF'];b.inputs['Emission Color'].default_value=(*hx('#ffb765'),1);b.inputs['Emission Strength'].default_value=1.6
w=bpy.data.worlds.new('w');S.world=w;w.use_nodes=True;w.node_tree.nodes['Background'].inputs[0].default_value=(.10,.15,.27,1)
C=S.cycles;S.view_settings.view_transform='Standard'
if mode in('pano','view'):
    bulb=lathe('brass',('blb',(0,0,0),.5),(0,0,PZ+.045),[(0,0),(.05,.01),(.06,.04),(.04,.08)],24);bm_=bulb.data.materials[0].node_tree.nodes['Principled BSDF'];bm_.inputs['Emission Color'].default_value=(1,.78,.5,1);bm_.inputs['Emission Strength'].default_value=30
    c=bpy.data.cameras.new('c');co=link(bpy.data.objects.new('c',c));S.camera=co
    if mode=='pano':
        c.type='PANO';c.panorama_type='EQUIRECTANGULAR';co.location=(0,0,.86);co.rotation_euler=(math.pi/2,0,0);S.render.resolution_x=1024;S.render.resolution_y=512;C.samples=128;S.render.image_settings.file_format='OPEN_EXR' if 0 else 'HDR';S.render.filepath='/home/user/w/out/pano.hdr'
    else:
        co.location=(1.5,-1.75,1.65);co.rotation_euler=(Vector((-.25,.4,.85))-co.location).to_track_quat('-Z','Y').to_euler();c.lens=20;S.render.resolution_x=1300;S.render.resolution_y=800;C.samples=32;S.render.filepath='/home/user/w/out/view.png'
    C.use_denoising=True;bpy.ops.render.render(write_still=True);sys.exit()
# ---- bake one group
def join(os):
    bpy.ops.object.select_all(action='DESELECT')
    for o in os:o.select_set(True)
    bpy.context.view_layer.objects.active=os[0];bpy.ops.object.convert(target='MESH');bpy.ops.object.transform_apply(location=False,rotation=True,scale=True);bpy.ops.object.join();return bpy.context.view_layer.objects.active
def dump(o,name,uvn=True):
    me=o.data;me.calc_loop_triangles();M=o.matrix_world
    P=np.array([M@v.co for v in me.vertices],np.float32);N=np.empty(len(me.loops)*3,np.float32);me.corner_normals.foreach_get('vector',N);N=N.reshape(-1,3)
    li=np.array([t.loops[:] for t in me.loop_triangles]);vi=np.array([t.vertices[:] for t in me.loop_triangles])
    d=dict(P=P[vi].reshape(-1,3),N=N[li].reshape(-1,3))
    if uvn:uv=np.empty(len(me.loops)*2,np.float32);me.uv_layers.active.data.foreach_get('uv',uv);d['uv']=uv.reshape(-1,2)[li].reshape(-1,2)
    np.savez(f'out/g_{name}.npz',**d);print(name,len(vi))
if mode=='table':dump(join(G['brass']),'brass',False)
# randomise wood per object survives join only through colours, so bake albedo per object first
obs=G[mode]
bpy.ops.object.select_all(action='DESELECT')
for o in obs:o.select_set(True)
bpy.context.view_layer.objects.active=obs[0];bpy.ops.object.convert(target='MESH')
seen=set()
for o in obs:
    if o.data.name in seen:o.data=o.data.copy()
    seen.add(o.data.name)
    if not o.data.uv_layers:o.data.uv_layers.new(name='uv')
for o in obs:
    a=o.data.attributes.new('rnd','FLOAT','POINT');a.data.foreach_set('value',np.full(len(o.data.vertices),random.random(),np.float32))
if mode=='furn':obs=[join(obs)]
bpy.ops.object.mode_set(mode='EDIT');bpy.ops.mesh.select_all(action='SELECT')
bpy.ops.uv.smart_project(angle_limit=1.15,island_margin=.0015,area_weight=0,correct_aspect=True,scale_to_bounds=False)
bpy.ops.uv.select_all(action='SELECT');bpy.ops.uv.average_islands_scale();bpy.ops.uv.pack_islands(margin=.0015,rotate=True);bpy.ops.object.mode_set(mode='OBJECT')
RES=2048;LR=1024
def bake(res,typ,filt,spp):
    im=bpy.data.images.new(typ+str(res)+str(filt),res,res,float_buffer=True,alpha=True);im.generated_color=(0,0,0,0);im.colorspace_settings.name='Non-Color'
    for m in bpy.data.materials:
        if not m.node_tree:continue
        n=m.node_tree.nodes.new('ShaderNodeTexImage');n.image=im;m.node_tree.nodes.active=n
    C.samples=spp;C.use_denoising=False;bpy.ops.object.bake(type=typ,pass_filter=filt,margin=0,use_clear=False)
    a=np.empty(res*res*4,np.float32);im.pixels.foreach_get(a);return a.reshape(res,res,4)
import time;t=time.time()
al=bake(RES,'DIFFUSE',{'COLOR'},4);print('albedo',time.time()-t,flush=True)
C.max_bounces=5;C.diffuse_bounces=4;C.sample_clamp_indirect=3;C.caustics_reflective=False
li=bake(LR,'DIFFUSE',{'DIRECT','INDIRECT'},int({'floor':160,'walls':160,'furn':160,'table':160}[mode]));print('light',time.time()-t,flush=True)
np.savez(f'out/b_{mode}.npz',al=al.astype(np.float16),li=li.astype(np.float16))
o=join(obs);dump(o,mode)
