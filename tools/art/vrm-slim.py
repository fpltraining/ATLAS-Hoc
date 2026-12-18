"""Thu nhẹ nhân vật VRoid (.vrm, VRM 0.x) cho iPhone / iPad.

    python tools/art/vrm-slim.py <vào.vrm> <ra.vrm> [cạnh ảnh lớn nhất, mặc định 1024]

- Ảnh: ảnh bìa (Thumbnail) và ảnh pháp tuyến (_nml) thay bằng ảnh 4×4; ảnh khác thu về tối đa <cạnh> (tóc, giày, mặt phụ 512),
  không có phần trong suốt thì lưu JPEG.
- Biểu cảm mặt: chỉ giữ nhắm mắt, nói A I U E O, vui (blendShapeMaster của VRM được đánh lại số).
- Phần mở rộng VRM (xương người, tóc váy đung đưa, chất liệu MToon) giữ nguyên.
"""
import io, json, struct, sys
from PIL import Image

KEEP_MORPH = ('Fcl_ALL_Joy', 'Fcl_EYE_Close', 'Fcl_EYE_Close_L', 'Fcl_EYE_Close_R', 'Fcl_MTH_A', 'Fcl_MTH_I', 'Fcl_MTH_U', 'Fcl_MTH_E', 'Fcl_MTH_O', 'Fcl_EYE_Joy')


def read(path):
    b = open(path, 'rb').read()
    l = struct.unpack('<I', b[12:16])[0]
    j = json.loads(b[20:20 + l])
    o = 20 + l
    bl = struct.unpack('<I', b[o:o + 4])[0]
    return j, b[o + 8:o + 8 + bl]


def view(j, binb, i):
    v = j['bufferViews'][i]
    s = v.get('byteOffset', 0)
    return binb[s:s + v['byteLength']]


def main(src, dst, big=1024):
    j, binb = read(src)
    data = {i: view(j, binb, i) for i in range(len(j['bufferViews']))}

    # 1. ảnh
    for im in j['images']:
        name = im.get('name', '')
        pic = Image.open(io.BytesIO(data[im['bufferView']]))
        if name == 'Thumbnail' or name.endswith('_nml'):
            pic = Image.new('RGBA', (4, 4), (128, 128, 255, 255) if name.endswith('_nml') else (255, 255, 255, 255))
        else:
            cap = big if any(k in name for k in ('Body', 'Tops', 'Face_00', 'Bottoms')) else min(big, 512)
            w, h = pic.size
            k = min(1, cap / max(w, h))
            if k < 1:
                pic = pic.resize((max(4, round(w * k)), max(4, round(h * k))), Image.LANCZOS)
        out = io.BytesIO()
        alpha = pic.mode in ('RGBA', 'LA', 'P') and pic.convert('RGBA').getextrema()[3][0] < 255
        if alpha or name.endswith('_nml') or pic.size[0] <= 8:
            pic.save(out, 'PNG', optimize=True)
            im['mimeType'] = 'image/png'
        else:
            pic.convert('RGB').save(out, 'JPEG', quality=86, optimize=True)
            im['mimeType'] = 'image/jpeg'
        data[im['bufferView']] = out.getvalue()

    # 2. biểu cảm mặt: giữ vài cái, đánh lại số trong blendShapeMaster
    remap = {}
    for mi, m in enumerate(j['meshes']):
        names = (m.get('extras') or {}).get('targetNames') or (m['primitives'][0].get('extras') or {}).get('targetNames')
        if not names:
            continue
        keep = [i for i, n in enumerate(names) if any(n == k or n.endswith('_' + k[4:]) and k[4:] in n for k in KEEP_MORPH) and n.split('Fcl_')[-1] in [k[4:] for k in KEEP_MORPH]]
        remap[mi] = {old: new for new, old in enumerate(keep)}
        for p in m['primitives']:
            if 'targets' in p:
                p['targets'] = [p['targets'][i] for i in keep]
            if (p.get('extras') or {}).get('targetNames'):
                p['extras']['targetNames'] = [names[i] for i in keep]
        if 'weights' in m:
            m['weights'] = [m['weights'][i] for i in keep]
        if (m.get('extras') or {}).get('targetNames'):
            m['extras']['targetNames'] = [names[i] for i in keep]
    vrm = j['extensions']['VRM']
    for g in vrm.get('blendShapeMaster', {}).get('blendShapeGroups', []):
        binds = []
        for bd in g.get('binds', []):
            rm = remap.get(bd['mesh'])
            if rm is None:
                binds.append(bd)
            elif bd['index'] in rm:
                bd['index'] = rm[bd['index']]
                binds.append(bd)
        g['binds'] = binds

    # 3. dựng lại buffer, chỉ giữ phần còn dùng
    # accessor của biểu cảm đã bỏ: không còn ai trỏ tới thì bỏ
    ref = set()
    for m in j['meshes']:
        for p in m['primitives']:
            ref |= set(p['attributes'].values())
            if 'indices' in p:
                ref.add(p['indices'])
            for t in p.get('targets', []):
                ref |= set(t.values())
    for s in j.get('skins', []):
        if 'inverseBindMatrices' in s:
            ref.add(s['inverseBindMatrices'])
    for a in j.get('animations', []):
        for sm in a['samplers']:
            ref |= {sm['input'], sm['output']}
    amap, accs = {}, []
    for i, a in enumerate(j['accessors']):
        if i in ref:
            amap[i] = len(accs)
            accs.append(a)
    j['accessors'] = accs
    for m in j['meshes']:
        for p in m['primitives']:
            p['attributes'] = {k: amap[v] for k, v in p['attributes'].items()}
            if 'indices' in p:
                p['indices'] = amap[p['indices']]
            p['targets'] = [{k: amap[v] for k, v in t.items()} for t in p.get('targets', [])]
            if not p['targets']:
                del p['targets']
    for s in j.get('skins', []):
        if 'inverseBindMatrices' in s:
            s['inverseBindMatrices'] = amap[s['inverseBindMatrices']]
    for a in j.get('animations', []):
        for sm in a['samplers']:
            sm['input'], sm['output'] = amap[sm['input']], amap[sm['output']]

    used = set(a['bufferView'] for a in j['accessors'] if 'bufferView' in a) | set(im['bufferView'] for im in j['images'])
    vmap, views, blob = {}, [], bytearray()
    for i, v in enumerate(j['bufferViews']):
        if i not in used:
            continue
        while len(blob) % 4:
            blob.append(0)
        nv = dict(v)
        nv['byteOffset'] = len(blob)
        nv['byteLength'] = len(data[i])
        blob += data[i]
        vmap[i] = len(views)
        views.append(nv)
    j['bufferViews'] = views
    for a in j['accessors']:
        if 'bufferView' in a:
            a['bufferView'] = vmap[a['bufferView']]
    for im in j['images']:
        im['bufferView'] = vmap[im['bufferView']]
    while len(blob) % 4:
        blob.append(0)
    j['buffers'] = [{'byteLength': len(blob)}]

    js = json.dumps(j, separators=(',', ':'), ensure_ascii=False).encode('utf8')
    js += b' ' * ((4 - len(js) % 4) % 4)
    total = 12 + 8 + len(js) + 8 + len(blob)
    with open(dst, 'wb') as f:
        f.write(struct.pack('<4sII', b'glTF', 2, total))
        f.write(struct.pack('<I4s', len(js), b'JSON') + js)
        f.write(struct.pack('<I4s', len(blob), b'BIN\x00') + bytes(blob))
    print(f'{src} → {dst}: {total // 1024} KB')


if __name__ == '__main__':
    main(sys.argv[1], sys.argv[2], int(sys.argv[3]) if len(sys.argv) > 3 else 1024)
