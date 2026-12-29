"""Buoc sau Unreal: giu luoi (geometry) do Unreal giam, tra lai vat lieu + anh nguyen ban tu GLB goc.

Ly do: GLTFExporter cua Unreal ma hoa lai anh JPEG thanh PNG (tep to hon goc) va bo KHR_materials_specular;
mo hinh Kenney goc dung anh ngoai Textures/colormap.png (dung chung) nhung ban xuat lai nhung 1 ban sao.
Ghep vat lieu theo ten (name) cua vat lieu. Ghi de len out/<thu muc>/<ten>_lodN.glb.
Chay: python restore_materials.py
"""
import copy, glob, json, os, struct
from glbstat import load

ROOT = os.path.dirname(os.path.abspath(__file__))
MAT_EXT_PREFIX = ("KHR_materials_", "KHR_texture_", "EXT_texture_")


def pad4(b, fill=b"\x00"):
    return b + fill * ((4 - len(b) % 4) % 4)


def write_glb(path, js, bin_):
    j = pad4(json.dumps(js, separators=(",", ":")).encode("utf-8"), b" ")
    bin_ = pad4(bin_)
    total = 12 + 8 + len(j) + 8 + len(bin_)
    with open(path, "wb") as fh:
        fh.write(struct.pack("<4sII", b"glTF", 2, total))
        fh.write(struct.pack("<II", len(j), 0x4E4F534A)); fh.write(j)
        fh.write(struct.pack("<II", len(bin_), 0x004E4942)); fh.write(bin_)


def restore(out_path, src_path):
    oj, ob = load(out_path)
    sj, sb = load(src_path)
    new_bin = b""; views = []; vmap = {}

    def add_view(data, extra):
        nonlocal new_bin
        new_bin = pad4(new_bin)
        v = dict(extra); v["buffer"] = 0; v["byteOffset"] = len(new_bin); v["byteLength"] = len(data)
        new_bin += data; views.append(v); return len(views) - 1

    # 0) bo TANGENT neu tep goc khong co (app khong can; giam dung luong), bo accessor thua
    src_has_tangent = any("TANGENT" in p["attributes"] for m in sj.get("meshes", []) for p in m["primitives"])
    used = []; amap = {}
    def use(i):
        if i not in amap: amap[i] = len(used); used.append(oj["accessors"][i])
        return amap[i]
    for mesh in oj.get("meshes", []):
        for p in mesh["primitives"]:
            if not src_has_tangent: p["attributes"].pop("TANGENT", None)
            p["attributes"] = {k: use(v) for k, v in p["attributes"].items()}
            if "indices" in p: p["indices"] = use(p["indices"])
            if "targets" in p: p["targets"] = [{k: use(v) for k, v in t.items()} for t in p["targets"]]
    oj["accessors"] = used
    # 1) luoi tu Unreal: chi giu bufferView ma accessor dung
    for a in oj.get("accessors", []):
        i = a.get("bufferView")
        if i is None: continue
        if i not in vmap:
            v = oj["bufferViews"][i]; off = v.get("byteOffset", 0)
            extra = {k: v[k] for k in ("byteStride", "target") if k in v}
            vmap[i] = add_view(ob[off: off + v["byteLength"]], extra)
        a["bufferView"] = vmap[i]
    # 2) anh goc nguyen byte
    images = []
    for im in sj.get("images", []):
        im = copy.deepcopy(im)
        if "bufferView" in im:
            v = sj["bufferViews"][im["bufferView"]]; off = v.get("byteOffset", 0)
            im["bufferView"] = add_view(sb[off: off + v["byteLength"]], {})
        images.append(im)
    # 3) ghep vat lieu theo ten
    src_by_name = {m.get("name"): i for i, m in enumerate(sj.get("materials", []))}
    out_mats = oj.get("materials", [])
    for mesh in oj.get("meshes", []):
        for p in mesh["primitives"]:
            if "material" in p:
                nm = out_mats[p["material"]].get("name") if p["material"] < len(out_mats) else None
                p["material"] = src_by_name.get(nm, p["material"] if p["material"] < len(sj.get("materials", [])) else 0)
    for k in ("materials", "textures", "samplers"):
        if k in sj: oj[k] = copy.deepcopy(sj[k])
        else: oj.pop(k, None)
    if images: oj["images"] = images
    else: oj.pop("images", None)
    oj["bufferViews"] = views
    oj["buffers"] = [{"byteLength": len(pad4(new_bin))}]
    for key in ("extensionsUsed", "extensionsRequired"):
        keep = [e for e in oj.get(key, []) if not e.startswith(MAT_EXT_PREFIX)]
        keep += [e for e in sj.get(key, []) if e.startswith(MAT_EXT_PREFIX) and e not in keep]
        if keep: oj[key] = keep
        else: oj.pop(key, None)
    write_glb(out_path, oj, new_bin)


if __name__ == "__main__":
    n = 0
    for f in sorted(glob.glob(os.path.join(ROOT, "out", "*", "*_lod[12].glb"))):
        sub = os.path.basename(os.path.dirname(f)); name = os.path.basename(f).rsplit("_lod", 1)[0]
        restore(f, os.path.join(ROOT, "src", "game", "assets3d", sub, name + ".glb")); n += 1
    print("restored", n)
