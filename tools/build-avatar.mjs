/* Tách phần nhân vật (tóc, mặt, áo, quần / váy, giày) từ các mẫu VRoid thành tệp GLB nhỏ cho màn tạo nhân vật 3D
   (anh Han 18/12/2026: "tự chọn nam nữ, nhiều kiểu tóc, áo, quần, nón, giày, nhiều nét mặt, làm bằng 3D hết").

     npm i --no-save @gltf-transform/core@4 @gltf-transform/functions@4 sharp
     node tools/build-avatar.mjs <thư mục chứa các tệp .vrm nguồn>

   Nguồn (VRM 0.x): mẫu VRoid A, B, C của app (game/assets3d/vrm, điều khoản VRoid cho dùng, sửa) và các mẫu VRoid
   CC0 trên OpenGameArt (opengameart.org/content/vroid-studio-cc0-models): AvatarSample D–G, Base_Female, Base_Male,
   HairSample_Female, HairSample_Male, Sakurada Fumiriya, Sendagaya Shino. Tên tệp nguồn ở SRC bên dưới.
   Ghi game/assets3d/av/<mẫu>_<phần>.glb (ảnh thu về 512 px webp, lưới lượng tử hoá) và game/data/avatar_parts.js
   (G.AV_PARTS: danh sách phần, giới tính, lò xo tóc theo tên xương). App ghép phần vào thân mẫu A (nữ) / C (nam)
   theo tên xương (real3d.js `R3.avatar`). */
import fs from 'node:fs';
import path from 'node:path';
import { NodeIO } from '@gltf-transform/core';
import { prune, dedup, quantize, textureCompress } from '@gltf-transform/functions';
import sharp from 'sharp';

const DIR = process.argv[2];
if (!DIR) { console.error('cần thư mục chứa .vrm nguồn'); process.exit(1); }
const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const OUT = path.join(ROOT, 'game/assets3d/av');
fs.mkdirSync(OUT, { recursive: true });

// id: tệp, giới tính (f nữ / m nam); vi: tên hiển thị kiểu tóc / bộ đồ
const SRC = [
  { id: 'a', file: path.join(ROOT, 'game/assets3d/vrm/a.vrm'), g: 'f' },
  { id: 'b', file: path.join(ROOT, 'game/assets3d/vrm/b.vrm'), g: 'f' },
  { id: 'c', file: path.join(ROOT, 'game/assets3d/vrm/c.vrm'), g: 'm' },
  { id: 'd', file: 'AvatarSample_D.vrm', g: 'f' },
  { id: 'e', file: 'AvatarSample_E.vrm', g: 'f' },
  { id: 'f', file: 'AvatarSample_F.vrm', g: 'f' },
  { id: 'g', file: 'AvatarSample_G.vrm', g: 'f' },
  { id: 'bf', file: 'Base_Female.vrm', g: 'f' },
  { id: 'bm', file: 'Base_Male.vrm', g: 'm' },
  { id: 'hf', file: 'HairSample_Female.vrm', g: 'f' },
  { id: 'hm', file: 'HairSample_Male.vrm', g: 'm' },
  { id: 'sk', file: 'Sakurada Fumiriya.vrm', g: 'm' },
  { id: 'sh', file: 'Sendagaya Shino.vrm', g: 'f' }
];
// phần: lọc theo tên chất liệu VRoid
const PART = {
  hair: (m) => /HAIR/.test(m),
  top: (m) => /_(Tops|Onepice|Accessory)/.test(m),
  bottom: (m) => /_Bottoms/.test(m),
  shoes: (m) => /_Shoes/.test(m)
};

function findFile(f) {
  if (path.isAbsolute(f)) return f;
  const hit = [];
  (function walk(d) { for (const n of fs.readdirSync(d)) { const p = path.join(d, n); if (fs.statSync(p).isDirectory()) walk(p); else if (n === f) hit.push(p); } })(DIR);
  return hit[0];
}
function vrmJson(file) {
  const b = fs.readFileSync(file), ln = b.readUInt32LE(12);
  return JSON.parse(b.subarray(20, 20 + ln).toString('utf8'));
}

const io = new NodeIO();
const index = { parts: {}, springs: {} };
for (const s of SRC) {
  const file = findFile(s.file);
  if (!file) { console.warn('thiếu', s.file); continue; }
  const J = vrmJson(file), sa = J.extensions.VRM.secondaryAnimation;
  // lò xo tóc: nhóm có xương gốc là tóc (J_Sec_Hair…), ghi theo tên xương để app dựng lại sau khi ghép
  index.springs[s.id] = (sa.boneGroups || []).filter((gr) => gr.bones.some((b) => /Hair/i.test(J.nodes[b].name))).map((gr) => ({
    k: gr.stiffiness, gp: gr.gravityPower, gd: [gr.gravityDir.x, gr.gravityDir.y, gr.gravityDir.z], dr: gr.dragForce, r: gr.hitRadius,
    bones: gr.bones.map((b) => J.nodes[b].name)
  }));
  for (const part of Object.keys(PART)) {
    // A (nữ), C (nam) là thân mẫu: áo, quần, giày của chính nó có sẵn trong thân, chỉ cần tóc cho người chọn chéo
    if ((s.id === 'a' || s.id === 'c') && part !== 'hair') continue;
    const doc = await io.read(file);
    const root = doc.getRoot();
    let kept = 0;
    for (const mesh of root.listMeshes()) {
      for (const pr of mesh.listPrimitives()) {
        const mn = (pr.getMaterial() && pr.getMaterial().getName()) || '';
        if (PART[part](mn, mesh.getName())) { kept++; continue; }
        mesh.removePrimitive(pr); pr.dispose();
      }
      // tên hình miệng, mắt (morph) đặt ở mesh để three.js đọc được
      const p0 = mesh.listPrimitives()[0];
      if (p0 && p0.getExtras() && p0.getExtras().targetNames) mesh.setExtras({ targetNames: p0.getExtras().targetNames });
      if (!mesh.listPrimitives().length) { for (const n of root.listNodes()) if (n.getMesh() === mesh) n.setMesh(null); mesh.dispose(); }
    }
    if (!kept) continue;
    await doc.transform(prune({ keepLeaves: false }), dedup(),
      textureCompress({ encoder: sharp, targetFormat: 'webp', resize: [512, 512], quality: 82 }),
      quantize({ quantizeNormal: 10, quantizePosition: 14, quantizeTexcoord: 12 }));
    const out = path.join(OUT, s.id + '_' + part + '.glb');
    await io.write(out, doc);
    index.parts[s.id + '_' + part] = { g: s.g, kb: Math.round(fs.statSync(out).size / 1024) };
    console.log(s.id + '_' + part, index.parts[s.id + '_' + part].kb + ' KB');
  }
}
fs.writeFileSync(path.join(ROOT, 'game/data/avatar_parts.js'),
  '/* Sinh bằng node tools/build-avatar.mjs — đừng sửa tay. Phần nhân vật VRoid tách từ các mẫu (game/assets3d/av). */\n' +
  'var G = window.G || (window.G = {});\nG.AV_PARTS = ' + JSON.stringify(index) + ';\n');
console.log('xong', Object.keys(index.parts).length, 'phần');
