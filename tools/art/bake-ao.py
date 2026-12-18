"""Nướng bóng mềm (ambient occlusion) vào mô hình nhà Kenney bằng Blender (anh Han 18/12/2026: "dùng blender ổn hơn").
Mỗi mô hình: gộp lưới, nướng AO bằng Cycles (có mặt đất tạm để chân tường tối dần), ghi
vào màu từng đỉnh (glTF COLOR_0, nhân với màu ảnh; mượt, nhẹ, không cần trải UV). Ảnh màu vẫn trỏ ra Textures/colormap.png
của thư mục (bảng màu đã chỉnh bằng grade3d.py), nên chỉnh lại bảng màu không cần nướng lại. real3d.js nhân cả phần tự sáng
theo màu đỉnh: kẽ cửa sổ, mái hiên, chân tường tối dần.

Chạy (Python 3.11, pip install bpy):
  python3.11 tools/art/bake-ao.py <thư mục GLB gốc Kenney> <thư mục đích trong game/assets3d> [tên1 tên2 ...] [--size 256]
  Không ghi tên thì nướng mọi .glb có sẵn ở thư mục đích (lấy bản gốc cùng tên từ thư mục gốc).
"""
import sys, os, json, struct, tempfile, shutil
import bpy


def args():
    a = [x for x in sys.argv[1:]]
    size = 256
    if '--size' in a:
        i = a.index('--size'); size = int(a[i + 1]); del a[i:i + 2]
    return a[0], a[1], a[2:], size


def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    sc = bpy.context.scene
    sc.render.engine = 'CYCLES'
    sc.cycles.device = 'CPU'
    sc.cycles.samples = 48
    sc.render.bake.margin = 4
    if not sc.world: sc.world = bpy.data.worlds.new('w')
    sc.world.light_settings.distance = 0.6 if hasattr(sc.world.light_settings, 'distance') else 0


def bake(src, dst, size):
    reset()
    bpy.ops.import_scene.gltf(filepath=src)
    meshes = [o for o in bpy.context.scene.objects if o.type == 'MESH']
    bpy.ops.object.select_all(action='DESELECT')
    for o in meshes: o.select_set(True)
    bpy.context.view_layer.objects.active = meshes[0]
    if len(meshes) > 1: bpy.ops.object.join()
    ob = bpy.context.view_layer.objects.active
    bpy.ops.object.transform_apply(location=False, rotation=True, scale=True)
    me = ob.data
    pts = [ob.matrix_world @ v.co for v in me.vertices]
    zmin = min(p.z for p in pts); hgt = max(p.z for p in pts) - zmin
    span = max(max(p.x for p in pts) - min(p.x for p in pts), max(p.y for p in pts) - min(p.y for p in pts), hgt)
    # tầm AO theo cỡ nhà: kẽ cửa sổ, mái hiên tối rõ; chân tường tối dần lên khoảng 1/4 chiều cao
    bpy.context.scene.world.light_settings.distance = max(0.15, span * 0.22)
    ca = me.color_attributes.new(name='ao', type='BYTE_COLOR', domain='CORNER')
    me.color_attributes.active_color = ca
    bpy.ops.mesh.primitive_plane_add(size=200, location=(0, 0, zmin - 0.001))   # mặt đất tạm
    ground = bpy.context.active_object
    bpy.ops.object.select_all(action='DESELECT'); ob.select_set(True); bpy.context.view_layer.objects.active = ob
    bpy.context.scene.render.bake.target = 'VERTEX_COLORS'
    bpy.ops.object.bake(type='AO', target='VERTEX_COLORS', use_clear=True)
    bpy.data.objects.remove(ground, do_unlink=True)
    # làm dịu: AO 0..1 → 0.45..1 (không đen kịt), rồi nhân vào màu đỉnh (glTF COLOR_0 nhân với màu ảnh)
    for c in ca.data:
        v = c.color[0]; v = 0.45 + 0.55 * v; c.color = (v, v, v, 1.0)
    tmp = tempfile.mkdtemp()
    out = os.path.join(tmp, 'm.gltf')
    bpy.ops.export_scene.gltf(filepath=out, export_format='GLTF_SEPARATE', export_texcoords=True, export_normals=True,
                              export_materials='EXPORT', export_image_format='AUTO', use_selection=True, export_yup=True,
                              export_vertex_color='ACTIVE')
    pack(tmp, out, dst)
    shutil.rmtree(tmp)


def pack(tmp, gltf, dst):
    """gói .gltf + .bin thành .glb: ảnh màu trỏ ra Textures/colormap.png (dùng chung, không nhúng), ảnh AO nhúng vào"""
    j = json.load(open(gltf))
    binp = os.path.join(tmp, j['buffers'][0]['uri'])
    blob = bytearray(open(binp, 'rb').read())
    for im in j.get('images', []):
        u = im.get('uri', '')
        if 'colormap' in u: im['uri'] = 'Textures/colormap.png'; im.pop('mimeType', None); continue
        data = open(os.path.join(tmp, u), 'rb').read()
        while len(blob) % 4: blob.append(0)
        j['bufferViews'].append({'buffer': 0, 'byteOffset': len(blob), 'byteLength': len(data)})
        blob += data
        im.pop('uri'); im['bufferView'] = len(j['bufferViews']) - 1; im['mimeType'] = 'image/png'
    while len(blob) % 4: blob.append(0)
    j['buffers'] = [{'byteLength': len(blob)}]
    js = json.dumps(j, separators=(',', ':')).encode()
    while len(js) % 4: js += b' '
    with open(dst, 'wb') as f:
        f.write(struct.pack('<III', 0x46546C67, 2, 12 + 8 + len(js) + 8 + len(blob)))
        f.write(struct.pack('<II', len(js), 0x4E4F534A)); f.write(js)
        f.write(struct.pack('<II', len(blob), 0x004E4942)); f.write(blob)


def main():
    src, dstd, names, size = args()
    if not names: names = [f[:-4] for f in sorted(os.listdir(dstd)) if f.endswith('.glb')]
    for n in names:
        s = os.path.join(src, n + '.glb')
        if not os.path.exists(s): print('bỏ qua (không có bản gốc)', n); continue
        bake(s, os.path.join(dstd, n + '.glb'), size)
        print('đã nướng', n, os.path.getsize(os.path.join(dstd, n + '.glb')) // 1024, 'KB')


if __name__ == '__main__':
    main()
