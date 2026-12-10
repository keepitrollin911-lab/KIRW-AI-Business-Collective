"""Optional offline Blender asset authoring. Run inside Blender, not on Render."""
import bpy
import sys
from pathlib import Path
output=Path(sys.argv[sys.argv.index('--')+1]).resolve()
if output.suffix.lower()!='.glb':
    raise ValueError('Expected .glb output')
bpy.ops.object.select_all(action='SELECT')
bpy.ops.object.delete(use_global=False)
def material(name,color,metal,roughness):
    m=bpy.data.materials.new(name)
    m.use_nodes=True
    s=m.node_tree.nodes.get('Principled BSDF')
    s.inputs['Base Color'].default_value=(*color,1)
    s.inputs['Metallic'].default_value=metal
    s.inputs['Roughness'].default_value=roughness
    return m
def block(name,loc,dim,mat):
    bpy.ops.mesh.primitive_cube_add(size=1,location=loc)
    o=bpy.context.object
    o.name=name
    o.dimensions=dim
    bpy.ops.object.transform_apply(location=False,rotation=False,scale=True)
    m=o.modifiers.new('Machined bevel','BEVEL')
    m.width=.015
    m.segments=2
    o.data.materials.append(mat)
metal=material('Titanium',(.11,.17,.19),.85,.26)
gold=material('Copper',(.68,.36,.11),.8,.3)
core=material('Jade',(.07,.64,.38),.45,.3)
block('Processor base',(0,0,.12),(1.6,1.6,.24),metal)
block('Machined lid',(0,0,.31),(1.25,1.25,.14),metal)
block('Core',(0,0,.43),(.66,.66,.12),core)
for i in range(8):
    v=-.63+i*.18
    for side in [-1,1]:
        block('Contact',(v,side*.84,.08),(.08,.18,.06),gold)
        block('Contact',(side*.84,v,.08),(.18,.08,.06),gold)
output.parent.mkdir(parents=True,exist_ok=True)
bpy.ops.export_scene.gltf(filepath=str(output),export_format='GLB',export_apply=True)
