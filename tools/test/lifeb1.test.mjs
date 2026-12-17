// Hội thoại Tầng 4 (data/life_b1.js): 16 tình huống gắn vào nơi sẵn có, mở theo buổi B1, không tính đồ kỷ niệm.
import { loadGame, eq, ok, done } from './harness.mjs';
const G = loadGame(['js/util.js', 'js/save.js', 'data/en_b1.js', 'js/world.js', 'data/life.js', 'data/life_morning.js', 'data/life_school.js',
  'data/life_after.js', 'data/life_vi.js', 'data/life_b1.js', 'js/life.js', 'data/practice_en.js', 'js/speak.js', 'js/practice.js']);
const all = [];
for (const k in G.LIFE) if (G.LIFE[k].lang === 'en') G.LIFE[k].talks.forEach((t, i) => { if (t.need) all.push([k, i, t]); });
eq('16 tình huống Tầng 4', all.length, 16);
ok('buổi cần qua là buổi B1 có thật', all.every(([, , t]) => /^en-b1-\d\d$/.test(t.need) && G.ROOMS[t.need]));
ok('mỗi tình huống 5 lượt, đủ câu, nghĩa và nghĩa câu đáp', all.every(([, , t]) => t.turns.length === 5 && t.turns.every((u) => u.npc && u.vi && u.ok && G.OK_VI[u.ok])));
ok('tình huống Tầng 4 nằm sau các tình huống gốc', all.every(([k, i]) => G.LIFE[k].talks.slice(i).every((t) => t.need)));
const cnt = {};
for (const k in G.LIFE) if (G.LIFE[k].lang === 'en') G.LIFE[k].talks.forEach((t) => t.turns.forEach((u) => { cnt[u.ok] = (cnt[u.ok] || 0) + 1; }));
eq('câu đáp Tầng 4 không trùng câu đáp khác', all.flatMap(([, , t]) => t.turns.map((u) => u.ok)).filter((o) => cnt[o] > 1), []);
eq('đồ kỷ niệm chỉ tính tình huống gốc', G.lifeBase(G.LIFE['en-gym']).length, 5);
G.S = { phong: {}, dangHoc: {}, doiSong: {} };
const [pk, pi, pt] = all.find(([k]) => k === 'en-bank');
ok('chưa qua buổi: khoá', !G.lifeTalkOpen(pk, pi));
ok('tình huống gốc luôn mở', G.lifeTalkOpen(pk, 0));
G.S.phong[pt.need] = { diem: 9, sao: 2 };
ok('qua buổi: mở', G.lifeTalkOpen(pk, pi));
G.S = { phong: {}, dangHoc: {}, doiSong: {}, dauVao: { lv: 5 } };
ok('đầu vào B2: mở hết', all.every(([k, i]) => G.lifeTalkOpen(k, i)));
// Nói tự do Tầng 4
const fr = G.FREE_TALK.filter((f) => f.mo);
eq('16 đề nói tự do Tầng 4', fr.length, 16);
ok('đề Tầng 4 có buổi B1, nơi có thật, đủ đề và 2 câu mẫu', fr.every((f) => G.ROOMS[f.mo] && (f.place === 'work' || G.LIFE[f.place]) && f.sit && f.q && f.vi && f.need.length >= 3 && f.sample.length === 2));
eq('mã đề không trùng', G.FREE_TALK.length, new Set(G.FREE_TALK.map((f) => f.id)).size);
const low = [];
fr.forEach((f) => f.sample.forEach((x) => { const sc = G.scoreFree(x, f.need).score; if (sc < 100) low.push(f.id + ': ' + sc + ' · ' + x); }));
eq('câu mẫu đạt đủ ý', low, []);
G.S = { phong: {}, dangHoc: {}, doiSong: {} };
ok('chưa qua buổi: đề Tầng 4 không hiện', G.freeFor('en-bank').every((f) => !f.mo) && G.freeFor('work').every((f) => !f.mo));
G.S.dauVao = { lv: 5 };
ok('đầu vào B2: đề Tầng 4 hiện', G.freeFor('en-bank').some((f) => f.mo));
process.exitCode = done('Hội thoại Tầng 4');
