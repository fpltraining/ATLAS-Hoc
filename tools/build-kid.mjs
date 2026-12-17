// Dựng dữ liệu Góc của Bé (game/data/kid_en.js) từ data-src/kid-en.txt.
// Hình: Fluent Emoji Flat (MIT, Microsoft) lấy từ gói @iconify-json/fluent-emoji-flat:
//   npm pack @iconify-json/fluent-emoji-flat && tar xzf iconify-json-fluent-emoji-flat-*.tgz
//   node tools/build-kid.mjs <thư mục package vừa giải nén>
// Chỉ chép những hình cần dùng (mỗi từ một hình SVG nhỏ), không vẽ gì bằng code.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const pk = process.argv[2];
if (!pk) { console.error('Thiếu đường dẫn tới thư mục package của @iconify-json/fluent-emoji-flat'); process.exit(1); }
const set = JSON.parse(fs.readFileSync(path.join(pk, 'icons.json'), 'utf8'));
const src = fs.readFileSync(path.join(ROOT, 'data-src/kid-en.txt'), 'utf8').split('\n');

const sessions = [], icons = {}, bad = [];
for (const raw of src) {
  const line = raw.trim();
  if (!line || (line.startsWith('#') && !line.startsWith('## '))) continue;
  const p = line.replace(/^## /, '').split('|').map((x) => x.trim());
  if (line.startsWith('## ')) {
    sessions.push({ id: p[0], n: sessions.length + 1, name: p[1], ic: p[2], say: p[3], sayVi: p[4], words: [] });
    continue;
  }
  const [w, vi, ic] = p;
  if (!set.icons[ic]) { bad.push(w + ' → ' + ic); continue; }
  icons[ic] = set.icons[ic].body;
  sessions[sessions.length - 1].words.push({ w, vi, ic });
}
if (bad.length) { console.error('Thiếu hình:', bad.join(', ')); process.exit(1); }

// mục lục (nạp cùng game, nhẹ): buổi, từ, nghĩa; hình để riêng ở kid_en.js, tải khi mở Góc của Bé
const idx = '/* Mục lục Góc của Bé (4–7 tuổi). Tạo tự động bằng tools/build-kid.mjs từ data-src/kid-en.txt — đừng sửa tay. */\n' +
  'var G = window.G || (window.G = {});\n' +
  'G.KID_EN = ' + JSON.stringify({ size: set.width || 32, sessions }) + ';\n';
fs.writeFileSync(path.join(ROOT, 'game/data/kid_en_index.js'), idx);
const out = '/* Hình cho Góc của Bé (4–7 tuổi): ' + sessions.length + ' buổi, mỗi từ một hình.\n' +
  '   Tạo tự động từ data-src/kid-en.txt bằng tools/build-kid.mjs — đừng sửa tay.\n' +
  '   Hình: Fluent Emoji Flat (MIT, Microsoft), SVG khung ' + (set.width || 32) + '. */\n' +
  'var G = window.G || (window.G = {});\n' +
  'G.KID_PICS = ' + JSON.stringify(icons) + ';\n';
fs.writeFileSync(path.join(ROOT, 'game/data/kid_en.js'), out);
console.log('kid_en_index.js:', Math.round(idx.length / 1024), 'KB · kid_en.js:', sessions.length, 'buổi,', sessions.reduce((a, s) => a + s.words.length, 0), 'từ,', Object.keys(icons).length, 'hình,', Math.round(out.length / 1024), 'KB');
