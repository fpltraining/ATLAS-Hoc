// Buổi luyện thêm Tầng 3–4 (data/en_a2_more.js, en_b1_more.js): đủ nội dung, không chặn cửa phòng, mở đúng luật.
import { loadGame, eq, ok, done } from './harness.mjs';
const G = loadGame(['js/util.js', 'js/save.js', 'data/en_a2.js', 'data/en_a2_more.js', 'data/en_b1.js', 'data/en_b1_more.js', 'js/world.js']);
const R = G.ROOMS, ids = [];
for (let i = 25; i <= 40; i++) { ids.push('en-a2-' + i); ids.push('en-b1-' + i); }
ok('32 buổi luyện thêm đều có', ids.every((id) => R[id] && R[id].extra && R[id].lang === 'en'));
ok('phòng cha là phòng nhóm và có buổi trong extra', ids.every((id) => R[R[id].parent] && R[R[id].parent].group && R[R[id].parent].extra.indexOf(id) >= 0));
ok('buổi luyện thêm không nằm trong group (không chặn cửa)', ids.every((id) => R[R[id].parent].group.indexOf(id) < 0));
ok('mỗi buổi 15 câu đủ nghĩa và ví dụ', ids.every((id) => R[id].items.length === 15 && R[id].items.every((it) => it.en && it.vi && it.ex && it.exVi)));
ok('mỗi buổi có ngữ pháp với 4 câu mẫu', ids.every((id) => R[id].gram.t && R[id].gram.b && R[id].gram.ex.length === 4 && R[id].gram.ex.every((e) => e[0] && e[1])));
ok('giáo viên trùng phòng cha', ids.every((id) => R[id].teacher === R[R[R[id].parent].group[0]].teacher));
const seen = {}; let dup = [];
Object.keys(R).filter((id) => /^en-(a2|b1)-/.test(id) && !R[id].group && !/test/.test(id)).forEach((id) => R[id].items.forEach((it) => { const k = it.en.toLowerCase(); if (seen[k]) dup.push(k + ' (' + seen[k] + ', ' + id + ')'); else seen[k] = id; }));
eq('câu buổi luyện thêm không trùng câu đã có ở Tầng 3–4', dup.filter((d) => /-(2[5-9]|3[0-9]|40)\)/.test(d)), []);
// mở khoá
G.S = { phong: {}, dangHoc: {} };
ok('chưa qua phòng: buổi luyện thêm khoá', !G.extraOpen('en-a2-1'));
R['en-a2-1'].group.forEach((s) => { G.S.phong[s] = { diem: 9, sao: 2 }; });
ok('qua hết buổi chính: phòng qua, luyện thêm mở', G.roomPassed('en-a2-1') && G.extraOpen('en-a2-1'));
ok('phòng khác vẫn khoá', !G.extraOpen('en-a2-2'));
ok('qua phòng không cần buổi luyện thêm', !G.roomPassed('en-a2-25') && G.roomPassed('en-a2-1'));
G.S = { phong: {}, dangHoc: {}, dauVao: { lv: 4 } };
ok('đầu vào B1 (lv 4): luyện thêm A2 mở, B1 còn khoá', G.extraOpen('en-a2-3') && !G.extraOpen('en-b1-3'));
G.S.dauVao.lv = 5;
ok('đầu vào B2 (lv 5): luyện thêm B1 mở', G.extraOpen('en-b1-4'));
process.exitCode = done('Buổi luyện thêm Tầng 3–4');
