// Buổi luyện thêm Tầng 2 · A1 (data/en_a1_extra.js): đủ nội dung, không chặn cửa phòng, không trùng câu đã có, mở đúng luật.
import { loadGame, eq, ok, done } from './harness.mjs';
const G = loadGame(['js/util.js', 'js/save.js', 'data/en_found.js', 'data/en_a1.js', 'data/en_a1_more.js', 'data/en_a1_extra.js', 'data/en_a2.js', 'data/en_a2_more.js', 'data/en_b1.js', 'data/en_b1_more.js', 'js/world.js']);
const R = G.ROOMS;
const ids = Object.keys(R).filter((id) => /^en-a1-\d\d$/.test(id) && R[id].extra).sort();
const want = []; for (let n = 17; n <= 32; n++) want.push('en-a1-' + n);
ok('có buổi luyện thêm A1 (đợt 1–2: buổi 17–32)', want.every((id) => ids.indexOf(id) >= 0));
ok('mã buổi từ 17 tới 40, số buổi khớp mã', ids.every((id) => +id.slice(-2) >= 17 && +id.slice(-2) <= 40 && R[id].n === +id.slice(-2)));
ok('phòng cha là phòng nhóm A1 và có buổi trong extra', ids.every((id) => /^en-a1-[1-4]$/.test(R[id].parent) && R[R[id].parent].extra.indexOf(id) >= 0));
ok('buổi luyện thêm không nằm trong group (không chặn cửa)', ids.every((id) => R[R[id].parent].group.indexOf(id) < 0));
eq('4 phòng A1 vẫn 4 buổi chính', ['en-a1-1', 'en-a1-2', 'en-a1-3', 'en-a1-4'].map((p) => R[p].group.length), [4, 4, 4, 4]);
ok('mỗi phòng tối đa 6 buổi luyện thêm', ['en-a1-1', 'en-a1-2', 'en-a1-3', 'en-a1-4'].every((p) => (R[p].extra || []).length <= 6));
ok('mỗi buổi 15 câu đủ nghĩa và ví dụ', ids.every((id) => R[id].items.length === 15 && R[id].items.every((it) => it.en && it.vi && it.ex && it.exVi)));
ok('mỗi buổi có ngữ pháp với 4 câu mẫu', ids.every((id) => R[id].gram.t && R[id].gram.b && R[id].gram.ex.length === 4 && R[id].gram.ex.every((e) => e[0] && e[1])));
ok('giáo viên trùng phòng cha', ids.every((id) => R[id].teacher === R[R[R[id].parent].group[0]].teacher));
const seen = {}, dup = [];
Object.keys(R).filter((id) => /^en-(n|a1|a2|b1)-/.test(id) && !R[id].group && !/test/.test(id)).sort((a, b) => (R[a].extra && /^en-a1/.test(a) ? 1 : 0) - (R[b].extra && /^en-a1/.test(b) ? 1 : 0))
  .forEach((id) => (R[id].items || []).forEach((it) => { const k = it.en.toLowerCase(); if (seen[k] && ids.indexOf(id) >= 0) dup.push(k + ' (' + seen[k] + ', ' + id + ')'); else if (!seen[k]) seen[k] = id; }));
eq('câu buổi luyện thêm A1 không trùng câu đã có ở Tầng 1–4', dup, []);
// mở khoá
G.S = { phong: {}, dangHoc: {} };
ok('chưa qua phòng: buổi luyện thêm khoá', !G.extraOpen('en-a1-2'));
R['en-a1-2'].group.forEach((s) => { G.S.phong[s] = { diem: 9, sao: 2 }; });
ok('qua hết buổi chính: phòng qua, luyện thêm mở', G.roomPassed('en-a1-2') && G.extraOpen('en-a1-2'));
ok('phòng khác vẫn khoá', !G.extraOpen('en-a1-3'));
ok('qua phòng không cần buổi luyện thêm', !G.roomPassed('en-a1-19') && G.roomPassed('en-a1-2'));
G.S = { phong: { 'en-a1-4': { diem: 9, sao: 2 } }, dangHoc: {} };
ok('đã qua phòng A1 cũ (trước khi chia buổi): luyện thêm mở', G.extraOpen('en-a1-4'));
G.S = { phong: {}, dangHoc: {}, dauVao: { lv: 3 } };
ok('đầu vào A2 (lv 3): luyện thêm A1 mở', G.extraOpen('en-a1-1'));
process.exitCode = done('Buổi luyện thêm Tầng 2 · A1');
