// Đưa bản giảm lưới (LOD) làm bằng Unreal Engine 5.9 vào game (anh Han 29/12/2026: "nhớ dùng Unreal Engine").
// Unreal làm trên máy Windows của anh Han: unreal-lod/scripts/lod.py (nhập GLB bằng Interchange, StaticMeshEditorSubsystem.set_lods
// giữ 50% / 20% tam giác, xuất bằng GLTFExporter), rồi restore_materials.py chép lại vật liệu gốc. Kết quả: unreal-lod/<w|s|m|zh>/<tên>_lod1.glb, _lod2.glb.
//   npm i --no-save @gltf-transform/core@4 @gltf-transform/functions@4
//   node tools/art/lod-pack.mjs <thư mục unreal-lod>
// Ghi game/assets3d/<thư mục>/lod/<tên>_1.glb (và _2 cho nhà Trung Hoa): chỉ giữ lưới (vị trí, pháp tuyến, UV, màu đỉnh), bỏ vật liệu và ảnh
// vì game dùng lại vật liệu của bản gốc; danh sách ghi vào game/assets3d/lod.json cho real3d.js (lodWrap, R3.downtown).
// Nhà Kenney (w, s, m) chỉ lấy LOD1: LOD2 của Unreal làm méo tường, mất viền cửa sổ (xem unreal-lod/compare.png).
import fs from 'node:fs'; import path from 'node:path'; import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const { NodeIO } = require('@gltf-transform/core'); const { prune } = require('@gltf-transform/functions');
const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '../..');
const SRC = process.argv[2]; if (!SRC) { console.log('cách dùng: node tools/art/lod-pack.mjs <thư mục unreal-lod>'); process.exit(1); }
const LEVELS = { w: [1], s: [1], m: [1], zh: [1, 2] };
const io = new NodeIO(); const list = {}; let kb0 = 0, kb1 = 0;
for (const dir of Object.keys(LEVELS)) {
  const sd = path.join(SRC, dir); if (!fs.existsSync(sd)) continue;
  const od = path.join(ROOT, 'game/assets3d', dir, 'lod'); fs.mkdirSync(od, { recursive: true });
  for (const f of fs.readdirSync(sd).filter((x) => /_lod1\.glb$/.test(x)).sort()) {
    const name = f.replace(/_lod1\.glb$/, ''), base = path.join(ROOT, 'game/assets3d', dir, name + '.glb');
    if (!fs.existsSync(base)) continue;
    const nb = (await io.read(base)).getRoot().listMeshes().reduce((n, m) => n + m.listPrimitives().length, 0);
    const lv = [];
    for (const L of LEVELS[dir]) {
      const src = path.join(sd, name + '_lod' + L + '.glb'); if (!fs.existsSync(src)) continue;
      const doc = await io.read(src), root = doc.getRoot();
      const prims = root.listMeshes().reduce((a, m) => a.concat(m.listPrimitives()), []);
      if (prims.length !== nb) { console.log('bỏ', dir + '/' + name, 'LOD' + L, ': số phần lưới khác bản gốc', prims.length, nb); continue; }
      prims.forEach((p) => { p.setMaterial(null); ['TANGENT', 'TEXCOORD_1'].forEach((s) => { if (p.getAttribute(s)) p.setAttribute(s, null); }); });
      root.listMaterials().forEach((m) => m.dispose()); root.listTextures().forEach((t) => t.dispose());
      await doc.transform(prune());
      const out = path.join(od, name + '_' + L + '.glb'); await io.write(out, doc);
      kb1 += fs.statSync(out).size; lv.push(L);
    }
    if (lv.length) { list[dir + '/' + name + '.glb'] = lv; kb0 += fs.statSync(base).size; }
  }
}
fs.writeFileSync(path.join(ROOT, 'game/assets3d/lod.json'), JSON.stringify(list) + '\n');
console.log(Object.keys(list).length, 'mô hình có LOD; tệp gốc', Math.round(kb0 / 1024), 'KB, tệp LOD (chỉ lưới)', Math.round(kb1 / 1024), 'KB');
