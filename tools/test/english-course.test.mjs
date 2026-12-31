// Rà cấu trúc toàn bộ giáo trình tiếng Anh trong game, không chỉ một tầng.
import { loadGame, ok, eq, done } from './harness.mjs';
import { readFileSync } from 'node:fs';

const G = loadGame([
  'js/util.js', 'js/save.js', 'data/en_found.js', 'data/en_a1.js', 'data/en_a1_more.js',
  'data/en_a1_extra.js', 'data/en_a2.js', 'data/en_a2_more.js', 'data/en_b1.js', 'data/en_b1_more.js'
]);
const rooms = Object.values(G.ROOMS).filter((r) => r && r.lang === 'en' && Array.isArray(r.items) && r.items.length);
const course = JSON.parse(readFileSync(new URL('../../data/en/course.json', import.meta.url), 'utf8'));
const incomplete = [], repeatedInRoom = [], grammarMissing = [];
let total = 0, core = 0, grammarExamples = 0;
for (const r of rooms) {
  if (!r.id || !r.title || !r.teacher || !r.intro || !r.intro[0] || !r.intro[1]) incomplete.push((r.id || 'phòng không mã') + ': thiếu tiêu đề/giáo viên/mở bài');
  const seen = new Set();
  for (const it of r.items) {
    total++;
    if (/^en-n-\d\d$/.test(r.id)) core++;
    for (const k of ['en', 'vi', 'ex', 'exVi']) if (!String(it[k] || '').trim()) incomplete.push(r.id + ': thiếu ' + k + ' ở ' + (it.en || '?'));
    const key = String(it.en || '').trim().toLowerCase();
    if (key && seen.has(key) && !/-test$/.test(r.id)) repeatedInRoom.push(r.id + ': ' + key);
    if (key) seen.add(key);
    if (/\b(TODO|TBD|PLACEHOLDER|lorem ipsum)\b/i.test(JSON.stringify(it))) incomplete.push(r.id + ': còn nội dung giữ chỗ');
  }
  for (const g of (r.grams || [r.gram]).filter(Boolean)) {
    if (!g.t || !g.b || !Array.isArray(g.ex) || !g.ex.length) grammarMissing.push(r.id + ': thiếu tiêu đề/giải thích/ví dụ ngữ pháp');
    for (const ex of g.ex || []) { grammarExamples++; if (!ex[0] || !ex[1]) grammarMissing.push(r.id + ': câu ngữ pháp chưa có bản dịch'); }
  }
}
ok('146 phòng tiếng Anh có dữ liệu để học', rooms.length >= 140);
eq('600 mục từ nền tảng đủ 30 buổi × 20', core, 600);
ok('mọi mục từ đều có nghĩa và câu ví dụ song ngữ', incomplete.length === 0);
ok('mọi buổi có giải thích và ví dụ ngữ pháp đã dịch', grammarMissing.length === 0);
ok('không lặp nguyên một từ trong cùng buổi học', repeatedInRoom.length === 0);
ok('đã có ví dụ khác nhau cho hai cách dùng của when và wait for',
  G.ROOMS['en-n-06'].items.find((x) => x.en === 'when').ex !== G.ROOMS['en-n-13'].items.find((x) => x.en === 'when').ex &&
  G.ROOMS['en-n-19'].items.find((x) => x.en === 'wait for').ex !== G.ROOMS['en-n-30'].items.find((x) => x.en === 'wait for').ex);
ok('giải thích a/an dựa vào âm đọc và có trường hợp ngoại lệ', /âm đọc/.test(G.ROOMS['en-n-03'].gram.b) && /a university/.test(G.ROOMS['en-n-03'].gram.b));
ok('giải thích câu hỏi có trường hợp who làm chủ ngữ', /Who called you\?/.test(G.ROOMS['en-n-25'].gram.b));
ok('giải thích danh từ không đếm được có nói rõ từ đổi nghĩa', /three times/.test(G.ROOMS['en-n-26'].gram.b));
ok('B2 phân biệt thì hoàn thành với mốc quá khứ đã kết thúc', /đã kết thúc/.test(course.gramB2[0].b));
ok('B2 không mô tả will là dự đoán vô căn cứ', /lời hứa/.test(course.gramB2[4].b) && /dự đoán về tương lai/.test(course.gramB2[4].b));
ok('B2 giới hạn quy tắc if/will ở cách dùng điều kiện thông thường', /thông thường/.test(course.gramB2[6].b));
ok('C1 nói rõ cách dùng subjunctive tùy nghĩa của insist', /nghĩa 'khẳng định'/.test(course.gramC1[7].b));
ok('C1 giải thích register theo người nhận và mục đích', /hợp người nhận và mục đích/.test(course.gramC1[9].b));
ok('C1 phân biệt thanh điệu tiếng Việt với trọng âm câu tiếng Anh', /thanh điệu/.test(course.gramC1[8].b));
ok('bài học có trên 3.500 mục từ và trên 500 ví dụ ngữ pháp đã dịch', total > 3500 && grammarExamples > 500);
process.exitCode = done('Rà độ phủ giáo trình tiếng Anh');
