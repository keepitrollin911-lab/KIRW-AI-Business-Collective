"""Optional offline Blender asset authoring. Run inside Blender, not on Render."""
import bpy
import sys
import json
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

# Export a compact, self-contained browser mesh from the same evaluated Blender geometry.
# Coordinate conversion: Blender Z-up -> Three.js Y-up, preserving winding.
templates={}
depsgraph=bpy.context.evaluated_depsgraph_get()
for obj in sorted(bpy.context.scene.objects,key=lambda o:o.name):
    if obj.type!='MESH':
        continue
    ev=obj.evaluated_get(depsgraph)
    mesh=ev.to_mesh()
    try:
        mesh.calc_loop_triangles()
        if len(mesh.materials)!=1 or mesh.materials[0].name not in ('Titanium','Copper','Jade'):
            raise RuntimeError('Unexpected material')
        mat=mesh.materials[0].name
        positions=[round(n,5) for vertex in mesh.vertices for n in (vertex.co.x,vertex.co.z,-vertex.co.y)]
        indices=[int(i) for tri in mesh.loop_triangles for i in tri.vertices]
        key=json.dumps([mat,positions,indices],separators=(',',':'))
        template=templates.setdefault(key,{'material':mat,'positions':positions,'indices':indices,'instances':[]})
        pos=ev.matrix_world.translation
        template['instances'].append([round(n,5) for n in (pos.x,pos.z,-pos.y)])
    finally:
        ev.to_mesh_clear()
if set(t['material'] for t in templates.values())!= {'Titanium','Copper','Jade'}:
    raise RuntimeError('Incomplete processor material groups')
payload={'version':2,'source':'Blender evaluated mesh','groups':list(templates.values())}
browser_path=output.with_suffix('.json')
browser_path.write_text(json.dumps(payload,separators=(',',':'),allow_nan=False),encoding='utf-8')
if browser_path.stat().st_size>120000:
    raise RuntimeError('Browser asset exceeds size limit')
print('BLENDER EXPORT PASS:',output.stat().st_size,'GLB bytes,',browser_path.stat().st_size,'JSON bytes')
