// Góc của Bé (js/kid.js, data/kid_en_index.js, data/kid_en.js): đủ nội dung, mỗi từ có hình, mở lần lượt, nhiệm vụ của bé.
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
eq('thống kê 1/16', G.kidStats(), { done: 1, all: 16 });
// nhiệm vụ hôm nay của bé
eq('nhiệm vụ của bé: 3 việc', G.QUESTS.map((q) => q.id), ['be', 'beOn', 'beNoi']);
eq('phút cần học mỗi ngày của bé', G.dayProgress().goal, 20);
G.setKid(false);
ok('tắt Chế độ Bé: về 5 nhiệm vụ người lớn, tiến độ bé vẫn giữ', G.QUESTS.length === 5 && G.S.be.b['be-01']);
S.forEach((s) => { G.S.be.b[s.id] = { sao: 2 }; });
ok('học hết: không còn buổi tiếp theo', G.kidNext() === null);
process.exitCode = done('Góc của Bé');
