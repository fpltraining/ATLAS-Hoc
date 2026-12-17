// Góc của Bé (js/kid.js, data/kid_en_index.js, data/kid_en.js): Bé 1 và Bé 2 đủ nội dung, mỗi từ có hình, mở lần lượt,
// lên Bé 2 rồi lên Tầng 1, kế hoạch theo ngày, nhiệm vụ của bé.
import { loadGame, eq, ok, done } from './harness.mjs';
const G = loadGame(['js/util.js', 'js/save.js', 'data/kid_en_index.js', 'data/kid_en.js', 'js/kid.js', 'js/daily.js']);
const S = G.KID_EN.sessions;
eq('16 buổi', S.length, 16);
ok('mỗi buổi 8–10 từ, có tên, câu mẫu và nghĩa', S.every((s) => s.words.length >= 8 && s.words.length <= 10 && s.name && s.say && s.sayVi));
ok('mã buổi be-01 … be-16, số thứ tự đúng', S.every((s, i) => s.id === 'be-' + String(i + 1).padStart(2, '0') && s.n === i + 1));
ok('mỗi từ có nghĩa và hình trong kid_en.js', S.every((s) => s.words.every((w) => w.w && w.vi && G.KID_PICS[w.ic])));
const ics = {}; const dupIc = [];
S.forEach((s) => s.words.forEach((w) => { if (ics[w.ic]) dupIc.push(w.ic); ics[w.ic] = 1; }));
eq('không có hai từ dùng chung một hình (trò ôn trộn các buổi)', dupIc, []);
ok('trong một buổi không trùng từ', S.every((s) => new Set(s.words.map((w) => w.w)).size === s.words.length));
// tiến độ
G.S = { caiDat: {}, chuoi: { hienTai: 0 }, xp: 0, ngay: {} };
ok('chưa bật: không phải Chế độ Bé', !G.isKid());
G.setKid(true);
ok('bật Chế độ Bé', G.isKid() && G.S.be.luc);
eq('buổi tiếp theo là buổi 1', G.kidNext().id, 'be-01');
eq('chưa học: chưa có từ đã học', G.kidLearned().length, 0);
G.S.be.b['be-01'] = { sao: 3 };
eq('qua buổi 1: tiếp theo buổi 2', G.kidNext().id, 'be-02');
eq('từ đã học = từ của buổi 1', G.kidLearned().length, S[0].words.length);
eq('thống kê 1/16', G.kidStats(), { done: 1, all: 16, lv: 1 });
// nhiệm vụ hôm nay của bé
eq('nhiệm vụ của bé: 3 việc', G.QUESTS.map((q) => q.id), ['be', 'beOn', 'beNoi']);
eq('phút cần học mỗi ngày của bé', G.dayProgress().goal, 20);
G.setKid(false);
ok('tắt Chế độ Bé: về 5 nhiệm vụ người lớn, tiến độ bé vẫn giữ', G.QUESTS.length === 5 && G.S.be.b['be-01']);
// Bé 2: cầu nối lên Tầng 1
const B = G.KID_EN.b2;
eq('Bé 2: 16 buổi', B.length, 16);
ok('mã buổi b2-01 … b2-16, chặng 2', B.every((s, i) => s.id === 'b2-' + String(i + 1).padStart(2, '0') && s.n === i + 1 && s.lv === 2));
ok('Bé 2: mỗi buổi 5–6 từ có nghĩa và hình', B.every((s) => s.words.length >= 5 && s.words.length <= 6 && s.words.every((w) => w.w && w.vi && G.KID_PICS[w.ic])));
ok('Bé 2: mỗi chữ cái có từ bắt đầu bằng chữ đó', B.every((s) => s.letters.every((l) => s.words.some((w) => (w.l || w.w.toLowerCase().slice(0, l.k.length)) === l.k))));
const abc = B.flatMap((s) => s.letters.map((l) => l.k)).filter((k) => k.length === 1).join('');
eq('đủ 26 chữ cái A–Z theo thứ tự', abc, 'abcdefghijklmnopqrstuvwxyz');
ok('Bé 2: hỏi đáp có câu hỏi, câu trả lời mẫu và nghĩa', B.every((s) => s.qa && s.qa.q && s.qa.a && s.qa.qVi && s.qa.aVi && s.words.filter((w) => w.a).length >= 3));
ok('Bé 2: truyện 3 câu có hình, câu hỏi có 1 đáp án và 2 hình nhiễu', B.every((s) => s.story.length === 3 && s.story.every((l) => l.en && l.vi && G.KID_PICS[l.ic]) && G.KID_PICS[s.sq.ok] && s.sq.no.length === 2 && s.sq.no.every((x) => G.KID_PICS[x] && x !== s.sq.ok)));
ok('Bé 2: hình đáp án câu hỏi truyện có trong truyện hoặc trong từ của buổi', B.every((s) => s.story.some((l) => l.ic === s.sq.ok) || s.words.some((w) => w.ic === s.sq.ok)));
eq('Bé 1 chưa xong: vẫn ở Bé 1', G.kidLevel(), 1);
S.forEach((s) => { G.S.be.b[s.id] = { sao: 2 }; });
eq('xong Bé 1: lên Bé 2', G.kidLevel(), 2);
eq('xong Bé 1: buổi tiếp theo là Bé 2 · buổi 1', G.kidNext().id, 'b2-01');
eq('thống kê chặng đang học', G.kidStats(), { done: 0, all: 16, lv: 2 });
G.S.be.b['b2-01'] = { sao: 3 };
eq('qua b2-01: tiếp theo b2-02', G.kidNext().id, 'b2-02');
ok('từ đã học gồm cả Bé 2', G.kidLearned().length === S.reduce((n, s) => n + s.words.length, 0) + B[0].words.length);
B.forEach((s) => { G.S.be.b[s.id] = { sao: 2 }; });
eq('xong Bé 2: sẵn sàng lên Tầng 1', G.kidLevel(), 3);
ok('xong Bé 2: không còn buổi tiếp theo', G.kidNext() === null && G.kidReady());
// bé đã biết: bắt đầu thẳng ở Bé 2
G.S.be = { on: 1, cap: 2, b: {}, tu: {} };
eq('chọn bắt đầu ở Bé 2', G.kidNext().id, 'b2-01');
// kế hoạch: phút mỗi ngày, số buổi mỗi ngày, ngày lên Tầng 1
eq('mặc định 20 phút, 1 buổi mỗi ngày', [G.kidMin(), G.kidPerDay()], [20, 1]);
G.S.caiDat.ngayHoc = [1, 2, 3, 4, 5]; G.S.caiDat.ngayTuan = 5;
let e = G.kidEta();
eq('bắt đầu ở Bé 2: còn 16 buổi, 4 tuần (1 buổi × 5 ngày)', [e.r1, e.r2, e.w2], [0, 16, 4]);
G.S.be.phut = 30;
e = G.kidEta();
eq('30 phút: 2 buổi mỗi ngày, 2 tuần', [G.kidPerDay(), e.w2], [2, 2]);
G.S.be = { on: 1, phut: 15, b: {}, tu: {} };
e = G.kidEta();
eq('từ đầu, 15 phút: 32 buổi, 7 tuần', [e.r1, e.r2, e.w1, e.w2], [16, 16, 4, 7]);
G.setKid(true);
eq('phút cần học mỗi ngày theo kế hoạch của bé', G.dayProgress().goal, 15);
process.exitCode = done('Góc của Bé');
