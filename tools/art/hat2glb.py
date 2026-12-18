"""Chuyển mô hình nón / mũ làm sẵn (FBX, OBJ, .blend; CC0 / CC-BY từ OpenGameArt) sang GLB nhẹ cho màn tạo nhân vật.

    python3.11 tools/art/hat2glb.py <tệp vào> <ảnh màu hoặc -> <đích .glb> [xoay X độ] [tên vật cần giữ]

Cần Blender làm thư viện Python (pip install bpy trên Python 3.11). Gộp mọi lưới thành một, đặt chuẩn:
rộng nhất (ngang) = 1, đáy giữa vành nón ở gốc toạ độ, mặt trước nhìn +Z (glTF). Ảnh màu thu về 512 px, JPEG.
App đặt nón lên xương đầu và co theo cỡ đầu (real3d.js `hatOn`)."""
import sys, os, math
import bpy

src, tex, out = sys.argv[1], sys.argv[2], sys.argv[3]
rotx = float(sys.argv[4]) if len(sys.argv) > 4 else 0.0
keep = sys.argv[5] if len(sys.argv) > 5 else ''

bpy.ops.wm.read_factory_settings(use_empty=True)
ext = os.path.splitext(src)[1].lower()
if ext == '.fbx':
    bpy.ops.import_scene.fbx(filepath=src)
elif ext == '.obj':
    bpy.ops.wm.obj_import(filepath=src)
elif ext == '.dae':
    bpy.ops.wm.collada_import(filepath=src)
else:
    with bpy.data.libraries.load(src) as (a, b):
        b.objects = a.objects
    for o in b.objects:
        if o is not None:
            bpy.context.scene.collection.objects.link(o)

for o in list(bpy.context.scene.objects):
    if o.type != 'MESH' or (keep and keep.lower() not in o.name.lower()):
        bpy.data.objects.remove(o, do_unlink=True)
meshes = [o for o in bpy.context.scene.objects if o.type == 'MESH']
if not meshes:
    sys.exit('không có lưới')
for o in meshes:
    o.select_set(True)
bpy.context.view_layer.objects.active = meshes[0]
for o in meshes:
    o.modifiers.clear() if False else None
bpy.ops.object.convert(target='MESH')          # áp các bộ biến đổi (mirror, subdivision)
if len(meshes) > 1:
    bpy.ops.object.join()
ob = bpy.context.view_layer.objects.active
ob.parent = None
if rotx:
    ob.rotation_euler[0] += math.radians(rotx)
bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)

# khung bao (Blender: Z lên) → chuẩn rộng 1, đáy ở 0, giữa ở 0
import mathutils
vs = [ob.matrix_world @ v.co for v in ob.data.vertices]
mn = mathutils.Vector((min(v.x for v in vs), min(v.y for v in vs), min(v.z for v in vs)))
mx = mathutils.Vector((max(v.x for v in vs), max(v.y for v in vs), max(v.z for v in vs)))
w = max(mx.x - mn.x, mx.y - mn.y)
for v in ob.data.vertices:
    p = ob.matrix_world @ v.co
    v.co = mathutils.Vector(((p.x - (mn.x + mx.x) / 2) / w, (p.y - (mn.y + mx.y) / 2) / w, (p.z - mn.z) / w))
ob.matrix_world = mathutils.Matrix.Identity(4)
print('cao / rộng', round((mx.z - mn.z) / w, 3), 'đỉnh', len(ob.data.vertices))

# chất liệu: một ảnh màu (nếu có) trên Principled, thu về 512 px
if tex != '-':
    img = bpy.data.images.load(tex)
    if max(img.size) > 512:
        k = 512 / max(img.size)
        img.scale(max(1, int(img.size[0] * k)), max(1, int(img.size[1] * k)))
    m = bpy.data.materials.new('hat'); m.use_nodes = True
    nt = m.node_tree; bs = nt.nodes['Principled BSDF']; it = nt.nodes.new('ShaderNodeTexImage'); it.image = img
    nt.links.new(it.outputs['Color'], bs.inputs['Base Color'])
    bs.inputs['Roughness'].default_value = 0.85
    ob.data.materials.clear(); ob.data.materials.append(m)
else:
    for m in ob.data.materials:
        if m and m.use_nodes:
            for n in m.node_tree.nodes:
                if n.type == 'TEX_IMAGE' and n.image and max(n.image.size) > 512:
                    k = 512 / max(n.image.size); n.image.scale(max(1, int(n.image.size[0] * k)), max(1, int(n.image.size[1] * k)))
for p in ob.data.polygons:
    p.use_smooth = True
bpy.ops.export_scene.gltf(filepath=out, export_format='GLB', use_selection=False, export_image_format='JPEG',
                          export_jpeg_quality=85, export_apply=True, export_animations=False, export_normals=True)
print('ghi', out, os.path.getsize(out))
