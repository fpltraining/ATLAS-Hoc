# Chuyển chim .blend (OpenGameArt CC0) sang GLB cho game: bỏ camera, đèn; nối ảnh lông vào Principled BSDF; áp modifier (soi gương).
# python3.11 tools/art/bird2glb.py <vào.blend> <ra.glb>   (cần pip install bpy trên Python 3.11)
import bpy, sys
src, out = sys.argv[1], sys.argv[2]
bpy.ops.wm.open_mainfile(filepath=src)
for o in list(bpy.data.objects):
    if o.type not in ('MESH','ARMATURE') or (o.type=='MESH' and len(o.data.polygons) < 50): bpy.data.objects.remove(o, do_unlink=True)
img = [i for i in bpy.data.images if i.packed_file is not None or (i.filepath and i.has_data)]
print('imgs', [i.name for i in img])
for o in bpy.data.objects:
    if o.type != 'MESH': continue
    print('uv', [u.name for u in o.data.uv_layers], 'mods', [m.type for m in o.modifiers])
    for slot in o.material_slots:
        m = slot.material
        m.use_nodes = True
        nt = m.node_tree; nt.nodes.clear()
        bs = nt.nodes.new('ShaderNodeBsdfPrincipled'); outn = nt.nodes.new('ShaderNodeOutputMaterial')
        nt.links.new(bs.outputs['BSDF'], outn.inputs['Surface'])
        if img:
            tx = nt.nodes.new('ShaderNodeTexImage'); tx.image = img[0]
            nt.links.new(tx.outputs['Color'], bs.inputs['Base Color'])
        bs.inputs['Roughness'].default_value = 0.9
bpy.ops.export_scene.gltf(filepath=out, export_format='GLB', export_animations=True, export_animation_mode='ACTIONS', export_image_format='JPEG', export_jpeg_quality=82, export_apply=True)
