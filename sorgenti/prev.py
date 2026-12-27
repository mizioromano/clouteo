import bpy,numpy as np,sys
bpy.ops.wm.read_factory_settings(use_empty=True)
S=bpy.context.scene;S.render.engine='CYCLES';S.cycles.samples=24;S.cycles.use_denoising=True
x=-3
for pose,k in(('field','aurora'),('field','maestrale'),('keeper','aurora_k'),('keeper','maestrale_k')):
    d=np.load(f'out/{pose}.npz');P=d['P'];n=len(P);m=bpy.data.meshes.new('m');m.from_pydata((P*.1).tolist(),[],np.arange(n).reshape(-1,3).tolist());u=m.uv_layers.new();u.data.foreach_set('uv',d['uv'].ravel())
    m.shade_smooth();o=bpy.data.objects.new('o',m);S.collection.objects.link(o);o.location=(x*1.35,0,0);o.rotation_euler[2]=.35*(x>0)+3.14*0;x+=2
    t=bpy.data.materials.new('a');t.use_nodes=True;N=t.node_tree;b=N.nodes['Principled BSDF'];b.inputs['Roughness'].default_value=.38
    i=N.nodes.new('ShaderNodeTexImage');i.image=bpy.data.images.load(f'/home/user/w/out/t_{pose}_{k}.jpg');N.links.new(i.outputs[0],b.inputs['Base Color'])
    j=N.nodes.new('ShaderNodeTexImage');j.image=bpy.data.images.load(f'/home/user/w/out/n_{pose}.jpg',check_existing=False);j.image.colorspace_settings.name='Non-Color'
    s=N.nodes.new('ShaderNodeSeparateColor');c=N.nodes.new('ShaderNodeCombineXYZ');N.links.new(j.outputs[0],s.inputs[0])
    def mr(o_,inp,a,z):
        r=N.nodes.new('ShaderNodeMapRange');r.inputs[3].default_value=a;r.inputs[4].default_value=z;N.links.new(o_,r.inputs[0]);N.links.new(r.outputs[0],inp)
    mr(s.outputs[0],c.inputs[0],-1,1);mr(s.outputs[2],c.inputs[1],1,-1);mr(s.outputs[1],c.inputs[2],-1,1)
    v=N.nodes.new('ShaderNodeVectorTransform');v.vector_type='NORMAL';v.convert_from='OBJECT';v.convert_to='WORLD';N.links.new(c.outputs[0],v.inputs[0]);N.links.new(v.outputs[0],b.inputs['Normal']);m.materials.append(t)
bpy.ops.mesh.primitive_plane_add(size=60);
w=bpy.data.worlds.new('w');S.world=w;w.use_nodes=True;w.node_tree.nodes['Background'].inputs[0].default_value=(.35,.4,.5,1)
l=bpy.data.lights.new('l','AREA');l.energy=900;l.size=3;lo=bpy.data.objects.new('l',l);lo.location=(-6,8,10);S.collection.objects.link(lo)
from mathutils import Vector
lo.rotation_euler=(Vector((0,0,2))-lo.location).to_track_quat('-Z','Y').to_euler()
c=bpy.data.cameras.new('c');c.lens=60;co=bpy.data.objects.new('c',c);co.location=(1,17,5);co.rotation_euler=(Vector((0,0,2.1))-co.location).to_track_quat('-Z','Y').to_euler();S.collection.objects.link(co);S.camera=co
S.render.resolution_x=1500;S.render.resolution_y=750;S.render.filepath='/home/user/w/out/prev.png';S.view_settings.view_transform='Standard';bpy.ops.render.render(write_still=True)
