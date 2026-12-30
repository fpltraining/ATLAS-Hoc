// Điện thoại trong túi (data/phone.js, js/phone.js): cuộc gọi cùng khuôn hội thoại, không nằm sẵn trong G.LIFE; thư có câu hỏi hiểu ý.
import { loadGame, eq, ok, done } from './harness.mjs';
const G = loadGame(['js/util.js', 'js/save.js', 'js/world.js', 'data/life.js', 'data/life_morning.js', 'data/phone.js']);
const P = G.PHONE, calls = Object.keys(P.calls);
ok('có cuộc gọi tiếng Anh và tiếng Trung', calls.some((k) => P.calls[k].lang === 'en') && calls.some((k) => P.calls[k].lang === 'zh'));
ok('cuộc gọi không nằm sẵn trong G.LIFE (không thành một nơi trên bản đồ)', calls.every((k) => !G.LIFE[k]));
ok('danh bạ trỏ tới cuộc gọi có thật, đúng thứ tiếng', ['en', 'zh'].every((L) => P.contacts[L].length && P.contacts[L].every((c) => P.calls[c.call] && P.calls[c.call].lang === L)));
ok('mỗi tình huống 5 lượt, đủ câu, nghĩa, nghĩa câu đáp', calls.every((k) => P.calls[k].talks.every((t) => t.title && t.turns.length === 5 && t.turns.every((u) => u.npc && u.vi && u.ok && (u.okVi || (G.OK_VI && G.OK_VI[u.ok]))))));
ok('tiếng Trung có pinyin câu nói và câu đáp', calls.filter((k) => P.calls[k].lang === 'zh').every((k) => P.calls[k].talks.every((t) => t.turns.every((u) => u.py && u.okPy))));
eq('mã thư không trùng', P.mail.length, new Set(P.mail.map((m) => m.id)).size);
ok('thư đủ nội dung, nghĩa từng câu, câu hỏi 3 phương án có đáp án', P.mail.every((m) => m.from && m.subj && m.body.length && m.vi.length && m.q.q && m.q.o.length === 3 && m.q.a >= 0 && m.q.a < 3));
ok('thư tiếng Trung có pinyin từng câu', P.mail.filter((m) => m.lang === 'zh').every((m) => m.py && m.py.length === m.body.length));
ok('thư đầu tiên mỗi thứ tiếng mở ngay', ['en', 'zh'].every((L) => P.mail.some((m) => m.lang === L && !m.need)));
ok('đáp án đúng không phải lúc nào cũng ở một chỗ', new Set(P.mail.map((m) => m.q.a)).size > 1);
process.exitCode = done('Điện thoại trong túi');
