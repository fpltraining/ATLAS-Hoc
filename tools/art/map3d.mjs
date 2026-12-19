// Chụp thành phố 3D thật từ trên cao làm ảnh bản đồ nhỏ và Bản đồ thành phố (anh Han 19/12/2026: bỏ bản đồ giấy).
// Không vẽ hình bằng code: chỉ chụp chính các mô hình 3D của game (G.W3D.topShot trong game/js/world3d.js).
//   node tools/art/map3d.mjs            → game/assets/map3d_en.webp, khung toạ độ ghi vào G.MAP3D trong game/js/world.js
// Rồi chạy node tools/asset-rev.mjs. Dựng lại mỗi khi đổi nhà, đường của phố 3D.
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path'; import { createRequire } from 'node:module';
const require = createRequire(import.meta.url); const { chromium } = require('playwright');
const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '../..');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png', '.webp': 'image/webp', '.jpg': 'image/jpeg', '.glb': 'model/gltf-binary', '.vrm': 'model/gltf-binary', '.woff2': 'font/woff2', '.mp3': 'audio/mpeg', '.svg': 'image/svg+xml' };
const server = http.createServer((req, res) => {
  let p = path.join(ROOT, decodeURIComponent(req.url.split('?')[0]));
  if (fs.existsSync(p) && fs.statSync(p).isDirectory()) p = path.join(p, 'index.html');
  if (!fs.existsSync(p) || fs.statSync(p).isDirectory()) { res.writeHead(404); res.end(); return; }
  res.writeHead(200, { 'content-type': TYPES[path.extname(p)] || 'application/octet-stream' }); fs.createReadStream(p).pipe(res);
});
await new Promise((r) => server.listen(0, '127.0.0.1', r));
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const ctx = await browser.newContext({ viewport: { width: 1200, height: 800 }, serviceWorkers: 'block' });
await ctx.route('**/*supabase.co/**', (r) => r.fulfill({ status: 200, contentType: 'application/json', body: '[]' }));
await ctx.addInitScript(() => {
  localStorage.setItem('cl-real3d', '1');
  localStorage.setItem('thegioi-save-v1', JSON.stringify({ v: 1, nhanVat: 'han', ten: 'A', xp: 0, micro: 'off', luuLuc: 5, caiDat: { hoiTK: 3, amThanh: false }, dauVao: { lv: 1, tv: 1, nghe: 1, doc: 1, gt: 1, noi: null, luc: '2026-11-20T09:00:00+07:00', dung: 12, tong: 20, ban: 2 } }));
});
const p = await ctx.newPage(); const errs = []; p.on('pageerror', (e) => errs.push(e.message));
await p.goto('http://127.0.0.1:' + server.address().port + '/game/');
await p.waitForFunction(() => window.G && G.goCity, null, { timeout: 30000 });
await p.waitForTimeout(1500);
await p.evaluate(() => G.goCity('en'));
await p.waitForFunction(() => G.W3D && G.W3D.ready && G.W3D.active, null, { timeout: 120000 });
await p.waitForTimeout(25000);   // chờ mô hình, mặt đất ảnh thật tải xong
const MARGIN = +(process.env.MARGIN || 700), WPX = +(process.env.WPX || 2400);
const box = await p.evaluate((m) => {
  var W = G.WORLD3D, x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
  for (var id in W) if (W.hasOwnProperty(id) && G.SCENES[id] && G.SCENES[id].bg) { var s = G.SCENES[id]; x0 = Math.min(x0, W[id].ox); y0 = Math.min(y0, W[id].oy); x1 = Math.max(x1, W[id].ox + s.w); y1 = Math.max(y1, W[id].oy + s.h); }
  return { x0: x0 - m, y0: y0 - m, x1: x1 + m, y1: y1 + m };
}, MARGIN);
const url = await p.evaluate((a) => {
  var c = G.W3D.topShot(a.b.x0, a.b.y0, a.b.x1, a.b.y1, a.w), o = document.createElement('canvas'); o.width = c.width; o.height = c.height;
  var g = o.getContext('2d'); g.filter = 'brightness(1.2) saturate(1.15) contrast(1.05)'; g.drawImage(c, 0, 0);   // ảnh nhìn từ trên cao hơi tối: nâng sáng cho dễ đọc
  return o.toDataURL('image/webp', 0.82);
}, { b: box, w: WPX });
fs.writeFileSync(path.join(ROOT, 'game/assets/map3d_en.webp'), Buffer.from(url.split(',')[1], 'base64'));
const WJ = path.join(ROOT, 'game/js/world.js');
fs.writeFileSync(WJ, fs.readFileSync(WJ, 'utf8').replace(/G\.MAP3D = \{ en: \{[^}]*\} \};/, "G.MAP3D = { en: { img: 'map3d_en.webp', x0: " + box.x0 + ', y0: ' + box.y0 + ', x1: ' + box.x1 + ', y1: ' + box.y1 + ' } };'));
console.log('map3d_en.webp', box, Math.round(url.length * 0.75 / 1024) + ' KB');
if (errs.length) console.log('lỗi:', errs.join('\n'));
await browser.close(); server.close();
