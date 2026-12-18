// Chụp hình người hướng dẫn (cô Luna ở Brightford, cô Tiểu Vũ ở Trường Lạc trấn) từ chính mô hình VRoid của game
// (G.R3.snap trong game/js/real3d.js, màu áo tóc theo LOOK). Không vẽ hình bằng code: chỉ chụp mô hình làm sẵn.
//   node tools/art/render-guide.mjs [thư mục ra, mặc định game/assets]
// Ra: <id>_down.png (đứng, cả người), <id>_follow.png (vẫy tay, cả người), <id>_talk.png (đang nói), <id>_face.png (đầu vai, cười).
// Rồi chạy node tools/asset-rev.mjs.
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path'; import { createRequire } from 'node:module';
const require = createRequire(import.meta.url); const { chromium } = require('playwright');
const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '../..');
const OUT = path.resolve(process.argv[2] || path.join(ROOT, 'game/assets'));
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png', '.webp': 'image/webp', '.jpg': 'image/jpeg', '.glb': 'model/gltf-binary', '.vrm': 'model/gltf-binary', '.woff2': 'font/woff2', '.mp3': 'audio/mpeg', '.svg': 'image/svg+xml' };
const server = http.createServer((req, res) => {
  let p = path.join(ROOT, decodeURIComponent(req.url.split('?')[0]));
  if (fs.existsSync(p) && fs.statSync(p).isDirectory()) p = path.join(p, 'index.html');
  if (!fs.existsSync(p) || fs.statSync(p).isDirectory()) { res.writeHead(404); res.end(); return; }
  res.writeHead(200, { 'content-type': TYPES[path.extname(p)] || 'application/octet-stream' }); fs.createReadStream(p).pipe(res);
});
await new Promise((r) => server.listen(0, '127.0.0.1', r));
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const ctx = await browser.newContext({ viewport: { width: 900, height: 700 }, serviceWorkers: 'block' });
await ctx.route('**/*supabase.co/**', (r) => r.fulfill({ status: 200, contentType: 'application/json', body: '[]' }));
await ctx.addInitScript(() => { localStorage.setItem('cl-real3d', '1'); });
const p = await ctx.newPage(); const errs = []; p.on('pageerror', (e) => errs.push(e.message));
await p.goto('http://127.0.0.1:' + server.address().port + '/game/');
await p.waitForFunction(() => window.G && G.need3d, null, { timeout: 30000 });
await p.evaluate(() => new Promise((r) => G.need3d(r)));
const SHOTS = process.env.SHOTS ? JSON.parse(process.env.SHOTS) : [
  ['down', { act: 'idle', t: 0.6, frame: 'full', joy: 0.35 }], ['follow', { act: 'wave', t: 0.6, frame: 'full', joy: 0.7 }],
  ['talk', { act: 'talk', t: 1.1, frame: 'full', joy: 0.5, yaw: -0.25 }],
  ['face', { act: 'idle', t: 0.6, frame: 'face', joy: 0.6, size: 256 }]
];
for (const id of (process.env.IDS || 'luna,yu').split(',')) {
  for (const [name, o] of SHOTS) {
    const url = await p.evaluate((a) => new Promise((r) => G.R3.snap(G.R3.LOOK[a[0]], a[1], r)), [id, o]);
    fs.writeFileSync(path.join(OUT, id + '_' + name + '.png'), Buffer.from(url.split(',')[1], 'base64'));
    console.log('·', id + '_' + name + '.png');
  }
}
if (errs.length) console.log('lỗi:', errs.join('\n'));
await browser.close(); server.close();
