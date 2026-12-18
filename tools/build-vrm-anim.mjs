// Chuyển động tác của Quaternius Universal Animation Library (CC0, opengameart.org) sang xương nhân vật VRoid (VRM 0.x).
//   node tools/build-vrm-anim.mjs <UAL1 .glb> <UAL2 .glb>
//   (UAL1: "Animation Library[Standard]/Godot/AnimationLibrary_Godot_Standard.glb",
//    UAL2: "Universal Animation Library 2 [Standard]/Unreal-Godot/UAL2_Standard.glb")
// Cách chuyển: cả hai bộ xương cùng đứng chữ T (A_TPose của Quaternius, tư thế nghỉ của VRoid), lấy độ xoay thế giới của từng xương
// so với chữ T rồi đặt lại cho xương VRoid tương ứng, đổi về độ xoay cục bộ. Hông dịch theo tỉ lệ chiều cao hông.
// Ra game/assets3d/vrm/anim.json: { fps, bones: [tên xương VRM], clips: { tên: { n, q: [x,y,z,w … theo khung × xương], p: [x,y,z … hông] } } }.
// Ngón tay: một tư thế cố định mỗi động tác (khung đầu). Chạy trong Chromium (Playwright) với three.js r128 và three-vrm của game.
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const [ual1, ual2] = process.argv.slice(2);
if (!ual1 || !ual2) { console.error('Cần 2 tệp: UAL1 .glb và UAL2 .glb'); process.exit(1); }

const FILES = { '/ual1.glb': ual1, '/ual2.glb': ual2 };
const server = http.createServer((req, res) => {
  const u = req.url.split('?')[0];
  if (u === '/') { res.writeHead(200, { 'content-type': 'text/html' }); res.end('<!doctype html><body></body>'); return; }
  const p = FILES[u] || path.join(ROOT, u);
  if (!fs.existsSync(p)) { res.writeHead(404); res.end(); return; }
  res.writeHead(200); fs.createReadStream(p).pipe(res);
});
await new Promise((r) => server.listen(0, '127.0.0.1', r));
const BASE = 'http://127.0.0.1:' + server.address().port;

// tên động tác trong game ← [tệp, tên trong Quaternius]
const CLIPS = {
  idle: ['ual1', 'Idle_Loop'], walk: ['ual1', 'Walk_Loop'], jog: ['ual1', 'Jog_Fwd_Loop'], run: ['ual1', 'Sprint_Loop'],
  talk: ['ual1', 'Idle_Talking_Loop'], drive: ['ual1', 'Driving_Loop'], sit: ['ual1', 'Sitting_Idle_Loop'], sitTalk: ['ual1', 'Sitting_Talking_Loop'],
  wave: ['ual1', 'Interact'], phone: ['ual2', 'Idle_TalkingPhone_Loop'], yes: ['ual2', 'Yes'], fold: ['ual2', 'Idle_FoldArms_Loop'], walkFormal: ['ual1', 'Walk_Formal_Loop'],
};
// xương VRM ← xương Quaternius (UAL1 Rigify "DEF-…", UAL2 kiểu Unreal)
const B1 = { hips: 'DEF-hips', spine: 'DEF-spine.001', chest: 'DEF-spine.002', upperChest: 'DEF-spine.003', neck: 'DEF-neck', head: 'DEF-head' };
const B2 = { hips: 'pelvis', spine: 'spine_01', chest: 'spine_02', upperChest: 'spine_03', neck: 'neck_01', head: 'Head' };
for (const [s, a, b] of [['left', 'L', 'l'], ['right', 'R', 'r']]) {
  Object.assign(B1, { [s + 'Shoulder']: 'DEF-shoulder.' + a, [s + 'UpperArm']: 'DEF-upper_arm.' + a, [s + 'LowerArm']: 'DEF-forearm.' + a, [s + 'Hand']: 'DEF-hand.' + a,
    [s + 'UpperLeg']: 'DEF-thigh.' + a, [s + 'LowerLeg']: 'DEF-shin.' + a, [s + 'Foot']: 'DEF-foot.' + a, [s + 'Toes']: 'DEF-toe.' + a });
  Object.assign(B2, { [s + 'Shoulder']: 'clavicle_' + b, [s + 'UpperArm']: 'upperarm_' + b, [s + 'LowerArm']: 'lowerarm_' + b, [s + 'Hand']: 'hand_' + b,
    [s + 'UpperLeg']: 'thigh_' + b, [s + 'LowerLeg']: 'calf_' + b, [s + 'Foot']: 'foot_' + b, [s + 'Toes']: 'ball_' + b });
  const F1 = { Thumb: 'thumb', Index: 'f_index', Middle: 'f_middle', Ring: 'f_ring', Little: 'f_pinky' };
  const F2 = { Thumb: 'thumb', Index: 'index', Middle: 'middle', Ring: 'ring', Little: 'pinky' };
  ['Proximal', 'Intermediate', 'Distal'].forEach((seg, k) => {
    for (const f of Object.keys(F1)) {
      B1[s + f + seg] = 'DEF-' + F1[f] + '.0' + (k + 1) + '.' + a;
      B2[s + f + seg] = F2[f] + '_0' + (k + 1) + '_' + b;
    }
  });
}

const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const page = await browser.newPage();
page.on('pageerror', (e) => console.error('Lỗi trang:', e.message));
await page.goto(BASE + '/');
for (const s of ['game/vendor/three.min.js', 'game/vendor/GLTFLoader.min.js', 'game/vendor/three-vrm.min.js']) await page.addScriptTag({ url: BASE + '/' + s });
const out = await page.evaluate(async ({ CLIPS, B1, B2 }) => {
  const T = window.THREE, loader = new T.GLTFLoader();
  const load = (u) => new Promise((ok, no) => loader.load(u, ok, null, no));
  const [g1, g2, gv] = await Promise.all([load('/ual1.glb'), load('/ual2.glb'), load('/game/assets3d/vrm/a.vrm')]);
  const vrm = await window.THREE_VRM.VRM.from(gv);
  const tg = vrm.scene; tg.updateMatrixWorld(true);
  const H = vrm.humanoid, names = Object.keys(B1).filter((n) => H.getBoneNode(n));
  // thứ tự cha trước con
  const depth = (o) => { let d = 0; while (o.parent) { d++; o = o.parent; } return d; };
  names.sort((a, b) => depth(H.getBoneNode(a)) - depth(H.getBoneNode(b)));
  const wq = (o) => o.getWorldQuaternion(new T.Quaternion());
  const wp = (o) => o.getWorldPosition(new T.Vector3());
  // hướng mặt: so vector tay trái → tay phải hai bộ xương, quay nhân vật VRM cho trùng
  const side = (get) => wp(get('rightUpperArm')).sub(wp(get('leftUpperArm'))).setY(0).normalize();
  const restLocal = {}, nonId = [];
  names.forEach((n) => { const q = H.getBoneNode(n).quaternion; restLocal[n] = q.clone(); if (Math.abs(q.w) < 0.9999) nonId.push(n); });
  const sources = { ual1: [g1, B1], ual2: [g2, B2] };
  const setup = {};
  for (const k of Object.keys(sources)) {
    const [g, map] = sources[k], root = g.scene, mixer = new T.AnimationMixer(root);
    const byName = {}; root.traverse((o) => { byName[o.name] = o; });
    const tpose = g.animations.find((a) => a.name === 'A_TPose');
    const act = mixer.clipAction(tpose); act.play(); mixer.setTime(0); root.updateMatrixWorld(true);
    const src = (n) => map[n] && byName[T.PropertyBinding.sanitizeNodeName(map[n])];
    const sd = side(src), td = side((n) => H.getBoneNode(n));
    tg.rotation.y = Math.atan2(sd.x, sd.z) - Math.atan2(td.x, td.z); tg.updateMatrixWorld(true);
    const s0 = {}, t0 = {};
    names.forEach((n) => { if (src(n)) s0[n] = wq(src(n)); t0[n] = wq(H.getBoneNode(n)); });
    const sh = wp(src('hips')).y, th = wp(H.getBoneNode('hips')).y, sp0 = wp(src('hips'));
    act.stop();
    setup[k] = { g, root, mixer, src, s0, t0, scale: th / sh, sp0, rotY: tg.rotation.y, hipRest: H.getBoneNode('hips').position.clone() };
  }
  const FPS = 24, res = { fps: FPS, bones: names, clips: {}, nonIdentityRest: nonId };
  for (const [nm, [k, clipName]] of Object.entries(CLIPS)) {
    const S = setup[k], clip = S.g.animations.find((a) => a.name === clipName);
    if (!clip) { res.clips[nm] = null; continue; }
    tg.rotation.y = S.rotY; tg.updateMatrixWorld(true);
    const act = S.mixer.clipAction(clip); act.reset(); act.play();
    const n = Math.max(2, Math.round(clip.duration * FPS)), q = [], p = [];
    for (let f = 0; f < n; f++) {
      S.mixer.setTime((f / n) * clip.duration); S.root.updateMatrixWorld(true);
      names.forEach((b) => H.getBoneNode(b).quaternion.copy(restLocal[b]));
      tg.updateMatrixWorld(true);
      for (const b of names) {
        const node = H.getBoneNode(b), s = S.src(b);
        if (!s) { q.push(0, 0, 0, 1); continue; }
        const want = wq(s).multiply(S.s0[b].clone().invert()).multiply(S.t0[b]);
        const pw = wq(node.parent);
        node.quaternion.copy(pw.invert().multiply(want));
        node.updateMatrixWorld(true);
        q.push(...node.quaternion.toArray().map((v) => Math.round(v * 1000) / 1000));
      }
      // hông: dịch theo thế giới → hệ của cha
      const d = wp(S.src('hips')).sub(S.sp0).multiplyScalar(S.scale);
      const par = H.getBoneNode('hips').parent, inv = wq(par).invert();
      d.applyQuaternion(inv);
      p.push(...[d.x, d.y, d.z].map((v) => Math.round(v * 1000) / 1000));
    }
    act.stop();
    res.clips[nm] = { n, d: Math.round(clip.duration * 1000) / 1000, q, p };
  }
  return res;
}, { CLIPS, B1, B2 });
await browser.close(); server.close();
if (out.nonIdentityRest.length) console.log('Chú ý: xương VRM có tư thế nghỉ khác 0:', out.nonIdentityRest.join(', '));
delete out.nonIdentityRest;
const missing = Object.entries(out.clips).filter(([, v]) => !v).map(([k]) => k);
if (missing.length) console.log('Không thấy động tác:', missing.join(', '));
const dst = path.join(ROOT, 'game/assets3d/vrm/anim.json');
fs.writeFileSync(dst, JSON.stringify(out));
console.log('Ghi', dst, Math.round(fs.statSync(dst).size / 1024), 'KB ·', Object.keys(out.clips).length, 'động tác ·', out.bones.length, 'xương');
