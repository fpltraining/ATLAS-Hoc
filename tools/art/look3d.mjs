// Chụp so sánh hình phố 3D: bản thường và bản "Hình đẹp" (?dep=1). Chạy từ thư mục gốc:
//   node tools/art/look3d.mjs [khu ...]     (mặc định street_en city_en home_en) → scratch/look3d/<khu>-thuong.png, <khu>-dep.png
// Máy chụp vẽ bằng CPU (SwiftShader) nên chậm, chỉ để xem hình, không đo độ mượt.
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
const require = createRequire(import.meta.url);
const { chromium, devices } = require('playwright');
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const OUT = path.join(ROOT, 'scratch/look3d'); fs.mkdirSync(OUT, { recursive: true });
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png', '.webp': 'image/webp', '.jpg': 'image/jpeg', '.svg': 'image/svg+xml', '.glb': 'model/gltf-binary', '.vrm': 'model/gltf-binary', '.woff2': 'font/woff2' };
const server = http.createServer((req, res) => {
  const p = path.join(ROOT, decodeURIComponent(req.url.split('?')[0]));
  if (!p.startsWith(ROOT) || !fs.existsSync(p) || fs.statSync(p).isDirectory()) { res.writeHead(404); res.end(); return; }
  res.writeHead(200, { 'content-type': TYPES[path.extname(p)] || 'application/octet-stream' }); fs.createReadStream(p).pipe(res);
});
await new Promise((r) => server.listen(0, '127.0.0.1', r));
const BASE = 'http://127.0.0.1:' + server.address().port + '/game/index.html';
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const KHU = process.argv.slice(2).length ? process.argv.slice(2) : ['street_en', 'city_en', 'home_en'];
const save = { v: 1, nhanVat: 'han', ten: 'Minh', xp: 400, micro: 'off', luuLuc: 5, caiDat: { hoiTK: 3 }, hhTang: 2, rank: 3,
  dauVao: { lv: 2, tv: 2, nghe: 2, doc: 2, gt: 2, noi: null, luc: '2026-11-20T09:00:00+07:00', dung: 12, tong: 20, ban: 2 } };
for (const dep of ['0', '1']) {
  const ctx = await browser.newContext({ ...devices['iPad Pro 11 landscape'], deviceScaleFactor: 1, serviceWorkers: 'block' });
  await ctx.route('**/*supabase.co/**', (r) => r.fulfill({ status: 200, contentType: 'application/json', body: '[]' }));
  await ctx.addInitScript((s) => { localStorage.setItem('thegioi-save-v1', JSON.stringify(s)); localStorage.setItem('cl-real3d', '1'); }, save);
  const p = await ctx.newPage();
  p.on('pageerror', (e) => console.log('Lỗi JS:', e.message));
  await p.goto(BASE + '?dep=' + dep); await wait(3000);
  await p.evaluate((h) => { document.querySelectorAll('.modal, .cgate').forEach((m) => m.remove()); G.debugWeather('clear', h); G.goCity('en'); }, +(process.env.HOUR || 11));
  await wait(15000);
  for (const k of KHU) {
    await p.evaluate((x) => { document.querySelectorAll('.modal').forEach((m) => m.remove()); G.enterScene(x, { x: 778, y: 760, dir: 'up' }); }, k);
    await wait(25000);
    await p.evaluate(() => { document.querySelectorAll('.modal, #kai').forEach((m) => { if (m.classList.contains('modal')) m.remove(); }); });
    await p.screenshot({ path: path.join(OUT, k + (dep === '1' ? '-dep' : '-thuong') + '.png') });
    console.log('chụp', k, dep);
  }
  await ctx.close();
}
await browser.close(); server.close();
