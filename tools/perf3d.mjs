// Đo độ nặng của thành phố 3D thật từng khu: số lần vẽ (draw call), tam giác, lưới, ảnh trên GPU, thời gian mỗi khung.
//   node tools/perf3d.mjs            → Brightford (5 khu) và Trường Lạc trấn (3 khu), ghi bảng vào scratch/perf3d.json
//   CITY=en|zh  chỉ đo một thành phố;  GPU=1 dùng GPU thật (mặc định SwiftShader: số khung/giây chỉ để so trước / sau)
// Số lần vẽ và tam giác không phụ thuộc máy: đó là con số chính để so. Cần Playwright (đã cài sẵn trong máy chạy kiểm thử).
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path'; import { createRequire } from 'node:module';
const require = createRequire(import.meta.url); const { chromium } = require('playwright');
const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png', '.webp': 'image/webp', '.jpg': 'image/jpeg', '.ktx2': 'image/ktx2', '.glb': 'model/gltf-binary', '.vrm': 'model/gltf-binary', '.woff2': 'font/woff2', '.mp3': 'audio/mpeg', '.svg': 'image/svg+xml' };
let bytes = 0;
const server = http.createServer((req, res) => {
  let p = path.join(ROOT, decodeURIComponent(req.url.split('?')[0]));
  if (fs.existsSync(p) && fs.statSync(p).isDirectory()) p = path.join(p, 'index.html');
  if (!fs.existsSync(p) || fs.statSync(p).isDirectory()) { res.writeHead(404); res.end(); return; }
  if (/assets3d/.test(p)) bytes += fs.statSync(p).size;
  res.writeHead(200, { 'content-type': TYPES[path.extname(p)] || 'application/octet-stream' }); fs.createReadStream(p).pipe(res);
});
await new Promise((r) => server.listen(0, '127.0.0.1', r));
const args = process.env.GPU ? ['--ignore-gpu-blocklist'] : ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'];
const browser = await chromium.launch({ args });
const ZONES = process.env.ZONES ? { en: process.env.ZONES.split(','), zh: process.env.ZONES.split(',') } : { en: ['home_en', 'street_en', 'city_en', 'campus_en', 'river_en'], zh: ['oldtown_zh', 'center_zh', 'newtown_zh'] };
const out = {};
for (const city of (process.env.CITY ? [process.env.CITY] : ['en', 'zh'])) {
  bytes = 0;
  const ctx = await browser.newContext({ viewport: { width: 1180, height: 820 }, serviceWorkers: 'block' });
  await ctx.route('**/*supabase.co/**', (r) => r.fulfill({ status: 200, contentType: 'application/json', body: '[]' }));
  await ctx.addInitScript((dep) => {
    localStorage.setItem('cl-real3d', '1'); localStorage.setItem('cl-dep', dep);   // DEP=1: đo bản Hình đẹp
    localStorage.setItem('thegioi-save-v1', JSON.stringify({ v: 1, nhanVat: 'han', ten: 'A', xp: 0, micro: 'off', luuLuc: 5, caiDat: { hoiTK: 3, amThanh: false }, dauVao: { lv: 1, tv: 1, nghe: 1, doc: 1, gt: 1, noi: null, luc: '2026-11-20T09:00:00+07:00', dung: 12, tong: 20, ban: 2 } }));
  }, process.env.DEP === '1' ? '1' : '0');
  const p = await ctx.newPage(); const errs = []; p.on('pageerror', (e) => errs.push(e.message));
  const t0 = Date.now();
  await p.goto('http://127.0.0.1:' + server.address().port + '/game/');
  await p.waitForFunction(() => window.G && G.goCity, null, { timeout: 30000 });
  await p.waitForTimeout(1500);
  if (city === 'zh') await p.evaluate(() => G.setLang('zh'));
  await p.evaluate(() => G.goCity());
  await p.waitForFunction(() => G.W3D && G.W3D.ready && G.W3D.active, null, { timeout: 120000 });
  const tReady = Date.now() - t0;
  if (process.env.EVAL) { await p.waitForTimeout(15000); console.log(await p.evaluate(process.env.EVAL)); if (errs.length) console.log(errs.join('\n')); await ctx.close(); continue; }
  await p.waitForTimeout(20000);   // chờ mô hình, mặt đất tải xong
  out[city] = { readyMs: tReady, bytes3d: bytes, zones: {} };
  for (const z of ZONES[city]) {
    await p.evaluate((id) => G.enterScene(id), z);
    await p.waitForTimeout(6000);
    const r = await p.evaluate(() => new Promise((res) => {
      var ts = [], last = performance.now(), n = 0, worst = 0;
      function f() { var now = performance.now(), d = now - last; last = now; if (n++ > 3) { ts.push(d); worst = Math.max(worst, d); } if (ts.length < 20) requestAnimationFrame(f); else { ts.sort(function (a, b) { return a - b; }); res({ perf: G.W3D.perf(), msMed: Math.round(ts[10]), ms95: Math.round(ts[18]), worst: Math.round(worst) }); } }
      requestAnimationFrame(f);
    }));
    if (process.env.DIAG) r.diag = await p.evaluate(() => {
      var sc = G.R3 && G.R3._sc ? G.R3._sc() : null; if (!sc) return null;
      var by = {}, texs = {}, n = 0;
      sc.traverseVisible(function (o) {
        if (!o.isMesh && !o.isSprite) return; n++;
        var k = (o.isSkinnedMesh ? 'skin:' : o.isInstancedMesh ? 'inst:' : 'mesh:') + (Array.isArray(o.material) ? 'multi' : o.material.type) + (o.castShadow ? '+sh' : '');
        by[k] = (by[k] || 0) + (Array.isArray(o.material) ? o.material.length : 1);
        (Array.isArray(o.material) ? o.material : [o.material]).forEach(function (m) { ['map', 'shadeTexture', 'emissiveMap', 'normalMap', 'rimTexture', 'sphereAdd'].forEach(function (t) { if (m[t]) texs[m[t].uuid] = (m[t].image && m[t].image.width) || 1; }); });
      });
      var tk = Object.keys(texs), px = 0; tk.forEach(function (u) { px += texs[u] * texs[u]; });
      var ch = G.R3._chars || [], vis = 0, grp = [], outl = 0;
      ch.forEach(function (c) { if (c.o && c.o.visible) vis++; });
      if (ch[0] && ch[0].o) ch[0].o.traverse(function (o) { if (o.isMesh) { var a = Array.isArray(o.material) ? o.material : [o.material]; grp.push(o.name + ':' + a.length); a.forEach(function (m) { if (/outline/i.test(m.name || '') || m.isOutline) outl++; }); } });
      return { visibleMeshes: n, byKind: by, texUsed: tk.length, texMPx: Math.round(px / 1e6), chars: ch.length, charsVis: vis, char0: grp.join(' '), outl: outl };
    });
    if (process.env.SHOT) await p.screenshot({ path: path.join(ROOT, 'scratch/perf-' + (process.env.TAG || '') + '-' + z + '.png') });
    out[city].zones[z] = r;
    console.log(city, z, JSON.stringify(r));
  }
  out[city].mem = await p.evaluate(() => (performance.memory ? Math.round(performance.memory.usedJSHeapSize / 1048576) : 0));
  console.log(city, 'vào thành phố', tReady, 'ms; tải 3D', Math.round(bytes / 1048576 * 10) / 10, 'MB; JS heap', out[city].mem, 'MB');
  if (errs.length) console.log('lỗi:', errs.slice(0, 5).join('\n'));
  await ctx.close();
}
fs.mkdirSync(path.join(ROOT, 'scratch'), { recursive: true });
fs.writeFileSync(path.join(ROOT, 'scratch/perf3d' + (process.env.TAG ? '-' + process.env.TAG : '') + '.json'), JSON.stringify(out, null, 1));
await browser.close(); server.close();
