"""Run with Blender 3.6 in background mode in a fresh ATHUMBNAIL_MESH_QA test directory."""
import bpy,os
from pathlib import Path
q=Path(os.environ['ATHUMBNAIL_MESH_QA'])/'fixtures'
q.mkdir(exist_ok=True)
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.mesh.primitive_cube_add(location=(-1.5,0,0))
a=bpy.context.object
a.name='Main';a.rotation_euler[2]=.35
bpy.ops.mesh.primitive_cube_add(location=(1,0,1.5))
b=bpy.context.object
b.name='Top';b.scale=(.55,.55,.55)
mat=bpy.data.materials.new('Ruby');mat.diffuse_color=(.84,.03,.012,1)
b.data.materials.append(mat)
img=bpy.data.images.new('Grid',width=4,height=4)
img.pixels=[v for i in range(16) for v in ((.01,.38,.97,1) if i%2 else (.02,.8,.04,1))]
img.filepath_raw=str(q/'Grid.png');img.file_format='PNG';img.save();img.pack()
t=bpy.data.materials.new('Checker');t.use_nodes=True; tex=t.node_tree.nodes.new('ShaderNodeTexImage');tex.image=img
t.node_tree.links.new(tex.outputs[0],t.node_tree.nodes.get('Principled BSDF').inputs[0]);a.data.materials.append(t)
bpy.context.view_layer.update()
for name,c in [('sample.blend',False),('packed.blend',True)]:
 bpy.ops.wm.save_as_mainfile(filepath=str(q/name),compress=c)
bpy.ops.export_scene.fbx(filepath=str(q/'sample.fbx'),path_mode='COPY',embed_textures=True,add_leaf_bones=False)
bpy.ops.wm.obj_export(filepath=str(q/'sample.obj'),path_mode='STRIP')
for f,name in [('GLB','sample.glb'),('GLTF_SEPARATE','sample.gltf')]:
 bpy.ops.export_scene.gltf(filepath=str(q/name),export_format=f)
