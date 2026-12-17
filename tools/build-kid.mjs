// Dựng dữ liệu Góc của Bé (Bé 1, data-src/kid-en.txt) và Bé 2 · Chữ cái và đọc (data-src/kid2-en.txt).
// Hình: Fluent Emoji Flat (MIT, Microsoft) lấy từ gói @iconify-json/fluent-emoji-flat:
//   npm pack @iconify-json/fluent-emoji-flat && tar xzf iconify-json-fluent-emoji-flat-*.tgz
//   node tools/build-kid.mjs <thư mục package vừa giải nén>
// Ra game/data/kid_en_index.js (mục lục, nạp cùng game) và game/data/kid_en.js (hình SVG, tải khi mở Góc của Bé).
// Chỉ chép những hình cần dùng, không vẽ gì bằng code.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const pk = process.argv[2];
if (!pk) { console.error('Thiếu đường dẫn tới thư mục package của @iconify-json/fluent-emoji-flat'); process.exit(1); }
const set = JSON.parse(fs.readFileSync(path.join(pk, 'icons.json'), 'utf8'));
const icons = {}, bad = [];
function useIc(ic, where) { if (!set.icons[ic]) { bad.push(where + ' → ' + ic); return; } icons[ic] = set.icons[ic].body; }

function parse(file, lv) {
  const out = [];
  for (const raw of fs.readFileSync(path.join(ROOT, 'data-src', file), 'utf8').split('\n')) {
    const line = raw.trim();
    if (!line || (line.startsWith('#') && !line.startsWith('## '))) continue;
    const s = out[out.length - 1];
    if (line.startsWith('## ')) {
      const p = line.slice(3).split('|').map((x) => x.trim());
      const o = { id: p[0], n: out.length + 1, lv, name: p[1], ic: p[2], words: [] };
      if (lv === 1) { o.say = p[3]; o.sayVi = p[4]; }
      else o.letters = (p[3] || '').split(',').map((x) => x.trim()).filter(Boolean).map((t) => ({ t, k: t.split(' ')[0].toLowerCase() }));
      out.push(o);
      continue;
    }
    if (line.startsWith('?? ')) {
      const p = line.slice(3).split('|').map((x) => x.trim());
      s.sq = { q: p[0], vi: p[1], ok: p[2], no: p[3].split(',').map((x) => x.trim()) };
      [p[2]].concat(s.sq.no).forEach((ic) => useIc(ic, s.id + ' câu hỏi truyện'));
      continue;
    }
    if (line.startsWith('? ')) {
      const p = line.slice(2).split('|').map((x) => x.trim());
      s.qa = { q: p[0], qVi: p[1], a: p[2], aVi: p[3] };
      continue;
    }
    if (line.startsWith('> ')) {
      const p = line.slice(2).split('|').map((x) => x.trim());
      (s.story || (s.story = [])).push({ en: p[0], vi: p[1], ic: p[2] });
      useIc(p[2], s.id + ' truyện');
      continue;
    }
    const p = line.split('|').map((x) => x.trim());
    const w = { w: p[0], vi: p[1], ic: p[2] };
    if (lv === 2) {
      w.a = p[3] === '-' ? '' : p[3];
      const k = (p[4] || '').toLowerCase() || (s.letters.filter((l) => p[0].toLowerCase().startsWith(l.k))[0] || {}).k;
      if (s.letters.length && !k) bad.push(s.id + ': "' + p[0] + '" không thuộc chữ nào của buổi');
      if (k) w.l = k;
    }
    useIc(p[2], s.id + ' ' + p[0]);
    s.words.push(w);
  }
  return out;
}
const sessions = parse('kid-en.txt', 1), b2 = parse('kid2-en.txt', 2);
b2.forEach((s) => { if (!s.qa || !s.story || !s.sq) bad.push(s.id + ': thiếu hỏi đáp, truyện hoặc câu hỏi truyện'); if (s.qa && !s.words.some((w) => w.a)) bad.push(s.id + ': hỏi đáp cần ít nhất một từ có mạo từ'); });
if (bad.length) { console.error('Lỗi dữ liệu:\n  ' + bad.join('\n  ')); process.exit(1); }

const idx = '/* Mục lục Góc của Bé (Bé 1, 4–7 tuổi) và Bé 2 · Chữ cái và đọc (6–9 tuổi).\n' +
  '   Tạo tự động bằng tools/build-kid.mjs từ data-src/kid-en.txt, kid2-en.txt — đừng sửa tay. */\n' +
  'var G = window.G || (window.G = {});\n' +
  'G.KID_EN = ' + JSON.stringify({ size: set.width || 32, sessions, b2 }) + ';\n';
fs.writeFileSync(path.join(ROOT, 'game/data/kid_en_index.js'), idx);
const out = '/* Hình cho Góc của Bé và Bé 2: ' + Object.keys(icons).length + ' hình.\n' +
  '   Tạo tự động bằng tools/build-kid.mjs — đừng sửa tay.\n' +
  '   Hình: Fluent Emoji Flat (MIT, Microsoft), SVG khung ' + (set.width || 32) + '. */\n' +
  'var G = window.G || (window.G = {});\n' +
  'G.KID_PICS = ' + JSON.stringify(icons) + ';\n';
fs.writeFileSync(path.join(ROOT, 'game/data/kid_en.js'), out);
const nw = (a) => a.reduce((x, s) => x + s.words.length, 0);
console.log('Bé 1:', sessions.length, 'buổi,', nw(sessions), 'từ · Bé 2:', b2.length, 'buổi,', nw(b2), 'từ ·', Object.keys(icons).length, 'hình · mục lục', Math.round(idx.length / 1024), 'KB, hình', Math.round(out.length / 1024), 'KB');
