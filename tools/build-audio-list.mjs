/* Danh sách câu cần tạo âm thanh giọng AI (Kokoro), kèm giọng đọc cho từng câu.

     node tools/build-audio-list.mjs      → data-src/audio-list.json

   Giọng: nam là chính (Michael cho tiếng Anh, giọng nam số 10 cho tiếng Trung).
   Câu hội thoại và câu mẫu đọc xen kẽ nam – nữ (Heart, giọng nữ số 1) cho đỡ đơn điệu;
   hội thoại có tên người nói thì Han là giọng nam, người còn lại giọng nữ.
   Sau đó chạy tools/tts/make_audio.py để tạo tệp trong audio/. */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { audioKey, norm } from '../js/audiokey.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const J = (f) => JSON.parse(fs.readFileSync(path.join(ROOT, f), 'utf8'));
const VOICE = { en: { m: 'am_michael', f: 'af_heart' }, zh: { m: 'zm_010', f: 'zf_001' } };

const items = new Map();
function add(lang, text, sex = 'm') {
  if (!text || !String(text).trim()) return;
  const t = norm(lang, text);
  if (lang === 'zh' && !/[一-鿿]/.test(t)) return;
  if (lang === 'en' && !/[a-z]/i.test(t)) return;
  const key = audioKey(lang, text);
  const prev = items.get(key);
  if (prev && norm(lang, prev.text) !== t) throw new Error(`Trùng khoá ${key}: "${prev.text}" và "${t}"`);
  if (!prev) items.set(key, { key, lang, text: String(text).replace(/\s+/g, ' ').trim(), voice: VOICE[lang][sex] });
}
const alt = (i) => (i % 2 ? 'f' : 'm');

// Tiếng Trung: từ và câu của 205 bài, cặp câu thanh điệu, truyện
const idx = J('data/curriculum/index.json');
for (const meta of idx.lessons) {
  const L = J(`data/curriculum/${meta.file}`);
  for (const w of L.words) add('zh', w.w);
  (L.sentences || []).forEach((s, i) => add('zh', s.cn, alt(i)));
}
const speakSrc = fs.readFileSync(path.join(ROOT, 'js/views/speak.js'), 'utf8');
[...speakSrc.matchAll(/\['([^']*[一-鿿][^']*)', '/g)].forEach((m, i) => add('zh', m[1], alt(i)));

// Truyện: giọng nam đọc toàn bộ như sách nói
for (const s of J('data/stories/index.json')) {
  const st = J(`data/stories/${s.id}.json`);
  const lang = s.lang === 'zh' ? 'zh' : 'en';
  for (const ch of st.chapters) for (const p of ch.paras) for (const ln of p) add(lang, ln[0]);
  for (const ch of st.chapters) for (const v of ch.vocab || []) add(lang, v[0]);
}

// Tiếng Anh: kho từ (từ giọng nam, câu ví dụ xen kẽ), khoá học, tiếng Anh nghề
J('data/en/bank.json').forEach((r, i) => { add('en', r[0]); add('en', r[4], alt(i)); });
const c = J('data/en/course.json');
for (const d of c.core) for (const [w] of d) add('en', w);
for (const s of c.sounds) for (const p of s.pairs) for (const w of p) add('en', w);
for (const d of c.phr) d.forEach(([t], i) => add('en', t, alt(i)));
c.a1sent.forEach((t, i) => add('en', t, alt(i)));
for (const v of Object.values(c.sent)) v.forEach((s, i) => add('en', s.en, alt(i)));
for (const s of c.shadow) s.v.forEach((t, i) => add('en', t, alt(i)));
for (const [w] of c.vocabB2 || []) add('en', w);
for (const [w] of c.vocabC1 || []) add('en', w);
for (const th of c.colloc3 || []) th.v.forEach(([t], i) => add('en', t, alt(i)));
for (const d of c.debate3 || []) {
  add('en', d.t);
  d.for.forEach(([t]) => add('en', t, 'm'));
  d.against.forEach(([t]) => add('en', t, 'f'));
}
const work = J('data/work.json');
for (const d of work.days) d.phrases.forEach((p, i) => add('en', p.en, alt(i)));
for (const cv of work.convos) for (const l of cv.lines) add('en', l.en, /^han$/i.test(l.sp) ? 'm' : 'f');
for (const k of ['car', 'tiktok', 'patterns']) work[k].forEach((p, i) => add('en', p.en, alt(i)));
for (const g of work.aov) for (const it of g.items) add('en', it.en);

// Khoá phát âm, bảng pinyin, 20 tổ hợp thanh, bảng IPA (tools/build-pron.mjs ghi ra)
if (fs.existsSync(path.join(ROOT, 'data-src/pron-audio.json'))) {
  const pa = J('data-src/pron-audio.json');
  pa.zh.forEach((t) => add('zh', t));
  pa.en.forEach((t) => add('en', t));
}

// Giọng theo người nói: cô giáo, hiệu trưởng Luna (mã 'kai', thay robot Kai 18/12/2026), bà Rosa, bác sĩ Anna, nhân viên sân bay là giọng nữ; còn lại giọng nam.
// Giọng theo người nói: cô giáo, bà Rosa, bác sĩ Anna, nhân viên sân bay là giọng nữ; còn lại giọng nam.
{
  const vm = await import('node:vm');
  const ctx = { console }; ctx.window = ctx; ctx.G = {}; vm.createContext(ctx);
  for (const f of ['game/data/en_a1.js', 'game/data/en_a1_more.js', 'game/data/en_a1_extra.js', 'game/data/en_found.js', 'game/data/en_a2.js', 'game/data/en_a2_more.js', 'game/data/en_b1.js', 'game/data/en_b1_more.js', 'game/data/cert_en.js', 'game/data/final_en.js', 'game/data/life.js', 'game/data/life_morning.js', 'game/data/life_school.js', 'game/data/life_after.js', 'game/data/life_vi.js', 'game/data/life_b1.js', 'game/data/practice_en.js', 'game/data/placement_en.js', 'game/data/pron_en.js', 'game/data/fix_en.js', 'game/data/phone.js']) vm.runInContext(fs.readFileSync(path.join(ROOT, f), 'utf8'), ctx);
  const FEM = { kai: 1, emma: 1, lily: 1, rosa: 1, anna: 1, mom: 1, mia: 1, nora: 1, pat: 1, kim: 1, zoe: 1, lee: 1, ivy: 1, grace: 1 };
  // bắt lỗi câu (game/data/fix_en.js): câu đúng
  (ctx.G.FIX_EN || []).forEach((x, i) => add('en', ctx.G.fixSentence(x), alt(i)));
  for (const R of Object.values(ctx.G.ROOMS)) {
    if (R.lang !== 'en') continue;
    const sx = FEM[R.teacher] ? 'f' : 'm';
    if (!R.intro) continue;
    add('en', R.intro[0], sx); add('en', R.outro, sx);
    R.items.forEach((it, i) => { add('en', it.en, alt(i)); add('en', it.ex, alt(i + 1)); });
    if (R.gram) R.gram.ex.forEach(([t], i) => add('en', t, alt(i)));   // câu mẫu ngữ pháp của từng buổi (Nền tảng, Tầng 3, Tầng 4)
  }
  const PHONE_EN = Object.values((ctx.G.PHONE || {}).calls || {});   // cuộc gọi trong điện thoại (data/phone.js), cùng khuôn hội thoại
  for (const L of Object.values(ctx.G.LIFE).concat(PHONE_EN)) {
    if (L.lang !== 'en') continue;
    // câu có tên người chơi: tạo cho cả 3 nhân vật có sẵn (Han, Minh, Kai)
    for (const t of L.talks) for (const u of t.turns) for (const nm of ['Han', 'Minh', 'Kai']) {
      add('en', u.npc.replace(/\{name\}/g, nm), FEM[L.npc] ? 'f' : 'm');
      add('en', u.ok.replace(/\{name\}/g, nm), 'm');
    }
  }
  // bảng thông tin trong tiệm (data/life_after.js)
  for (const sh of Object.values(ctx.G.SHOPS || {})) for (const b of sh.boards || []) b.lines.forEach(([t]) => add('en', t, 'f'));
  // nói tự do: câu hỏi của nhân vật và câu mẫu (data/practice_en.js)
  for (const f of ctx.G.FREE_TALK || []) { add('en', f.q, FEM[f.npc] ? 'f' : 'm'); f.sample.forEach((t) => add('en', t, 'm')); }
  // bài kiểm tra đầu vào (data/placement_en.js): câu nghe, câu người ta nói ở phần giao tiếp, câu đọc to và câu hỏi phần nói
  const PL = ctx.G.PLACE_EN;
  // giọng theo người nói (who[...][2]); câu cũ đã có tệp giữ nguyên giọng cũ (khoá theo nội dung câu)
  if (PL) {
    const sexOf = (it, d) => { const w = it.who || (PL.places && PL.places[it.pl] && PL.places[it.pl].who); return (PL.who && PL.who[w] && PL.who[w][2]) || d; };
    PL.nghe.forEach((it, i) => add('en', it.a, sexOf(it, alt(i))));
    PL.gt.forEach((it, i) => add('en', it.p, sexOf(it, alt(i + 1))));
    PL.noi.forEach((it) => add('en', it.read || it.ask, it.ask ? sexOf(it, 'f') : 'f'));
  }
  // bắt lỗi phát âm, luyện theo lỗi (game/data/pron_en.js): từng từ của các cặp từ và 12 từ bẫy
  const PR = ctx.G.PRON_EN;
  if (PR) { for (const ps of Object.values(PR.pairs)) for (const p of ps) for (const w of p) add('en', w.split('|')[0], 'f'); for (const it of PR.test) add('en', it.w, 'f'); }
  // nhiệt độ ngoài trời (js/radar.js): "It's 13 degrees and cool." từ -5 tới 38 độ
  {
    const W = [[4, 'freezing'], [11, 'cold'], [17, 'cool'], [23, 'mild'], [29, 'warm'], [34, 'hot'], [99, 'boiling hot']];
    for (let t = -5; t <= 38; t++) add('en', `It's ${t < 0 ? 'minus ' + -t : t} degrees and ${W.find((w) => t <= w[0])[1]}.`, 'f');
  }
  // lời chúc khi nhận Chứng chỉ ConnectLife (grad.js)
  for (const R of Object.values(ctx.G.ROOMS)) if (R.final && R.final.lang === 'en') for (const nm of ['Han', 'Minh', 'Kai']) add('en', `Congrats, ${nm}! You've earned your ConnectLife certificate for ${R.final.levelEn || R.final.level}. So proud of you!`, 'f');
  // thi Tốt nghiệp ConnectLife (data/final_en.js): hội thoại nghe (giọng theo người nói), câu hỏi, câu mẫu, lời chúc tốt nghiệp
  const FN = ctx.G.FINAL_EN;
  if (FN) {
    add('en', FN.intro, 'm');
    for (const d of FN.listen) for (const [sx, , t] of d.lines) add('en', t, sx);
    for (const f of FN.handle) { add('en', f.q, FEM[f.npc] ? 'f' : 'm'); f.sample.forEach((t) => add('en', t, 'm')); }
    for (const t of FN.talk.turns) add('en', t.q, FEM[FN.talk.npc] ? 'f' : 'm');
    for (const nm of ['Han', 'Minh', 'Kai']) add('en', `Congratulations, ${nm}! You are now a ConnectLife graduate. You can really communicate in English!`, 'f');
  }
  // thi chứng chỉ phần nói (data/cert_en.js): câu người kia hỏi và câu mẫu
  for (const list of Object.values(ctx.G.CERT_SPEAK || {})) for (const f of list) { add('en', f.q, FEM[f.npc] ? 'f' : 'm'); f.sample.forEach((t) => add('en', t, 'm')); }
  // từ theo chủ đề (game/data/topic_en.json): từ và câu ví dụ
  {
    const TP = J('game/data/topic_en.json').t;
    let i = 0;
    for (const rows of Object.values(TP)) for (const r of rows) { add('en', r[0]); add('en', r[4], alt(i++)); }
  }
  // Góc của Bé, Bé 2 (game/data/kid_en_index.js, js/kid.js): từ, câu của buổi, chữ cái, hỏi đáp, truyện, nói chuyện ngoài phố
  {
    vm.runInContext(fs.readFileSync(path.join(ROOT, 'game/data/kid_en_index.js'), 'utf8'), ctx);
    const K = ctx.G.KID_EN;
    const fill = (t, w) => { const x = t.replace(/\{a\}/g, w.a || '').replace(/\{w\}/g, w.w).replace(/\{vi\}/g, w.vi).replace(/\s+/g, ' ').replace(/ ([.?!,])/g, '$1').trim(); return x.charAt(0).toUpperCase() + x.slice(1); };
    const all = K.sessions.concat(K.b2 || []);
    const NOT_THING = { 'be-01': 1, 'be-02': 1, 'be-03': 1, 'be-11': 1, 'be-12': 1 };   // như js/kid.js
    for (const s of all) {
      const thing = !NOT_THING[s.id];
      for (const w of s.words) { add('en', w.w, 'f'); if (thing && (s.lv !== 2 || w.a)) add('en', `Where is the ${w.w}?`, 'f'); if (w.a) add('en', fill("It's {a} {w}.", w), 'f'); }
      if (s.say) add('en', s.say, 'f');
      for (const L of s.letters || []) {
        const ws = s.words.filter((w) => (w.l ? w.l === L.k : w.w.toLowerCase().indexOf(L.k) === 0));
        add('en', L.k.length === 1 ? `${L.k.toUpperCase()}. ${L.k.toUpperCase()} is for ${ws[0] ? ws[0].w : ''}. ${ws.map((w) => w.w).join(', ')}.` : `${ws.map((w) => w.w).join(', ')}.`, 'f');
      }
      if (s.qa) for (const w of s.words) if (w.a) { add('en', fill(s.qa.q, w), 'f'); add('en', fill(s.qa.a, w), 'f'); }
      for (const l of s.story || []) add('en', l.en, 'f');
      if (s.sq) add('en', s.sq.q, 'f');
    }
    for (const t of ['Great job!', 'Well done!', 'Super!', 'Good job!', 'Yes! You did it!', "What's this?", 'Yes! Here it is!', 'Goodbye! See you!', 'Hello!', 'Goodbye!']) add('en', t, 'f');
    const wsrc = fs.readFileSync(path.join(ROOT, 'game/js/world.js'), 'utf8');
    const npcs = wsrc.slice(wsrc.indexOf('G.NPCS = {'), wsrc.indexOf('\n};', wsrc.indexOf('G.NPCS = {')));
    const names = [...npcs.matchAll(/name: '([^']+)'/g)];
    for (const v of Object.values(ctx.G.NPC_MORE || {})) names.push([0, v.name]);
    for (const m of names) { const nm = m[1].replace(/^(Hiệu trưởng|Chef|Dr\.|Mr\.|Mrs\.|Ms\.|Officer)\s+/, ''); if (/^[\x20-\x7e]+$/.test(nm)) add('en', `Hello! I am ${nm}.`, 'f'); }
  }
  // câu cố định trong js/ride.js, js/flight.js, js/grad.js (câu tiếng Anh viết hoa đầu, kết thúc bằng . ? !)
  for (const f of ['game/js/ride.js', 'game/js/flight.js']) {
    const src = fs.readFileSync(path.join(ROOT, f), 'utf8');
    for (const m of src.matchAll(/'((?:[^'\\]|\\.)*)'/g)) {
      const t = m[1].replace(/\\'/g, "'");
      if (/^[A-Z][a-z]/.test(t) && /[.?!]$/.test(t) && !/[À-ỹđĐ]/.test(t) && !/[一-鿿]/.test(t)) add('en', t, /flight/.test(f) ? 'f' : 'm');
    }
  }
  // câu ghép theo tên trạm (ride.js) và lời chào theo giờ của tài xế
  const rideSrc = fs.readFileSync(path.join(ROOT, 'game/js/ride.js'), 'utf8');
  const stops = new Set();
  for (const m of rideSrc.matchAll(/(?:school|home|line): \[([^\]]*)\]/g)) for (const q of m[1].matchAll(/'([^']+)'/g)) stops.add(q[1]);
  for (const n of stops) {
    add('en', `Next stop: ${n}.`); add('en', `The next station is ${n}.`, 'f');
    add('en', `This is ${n}. Please mind the gap.`, 'f'); add('en', `This is ${n}. This is the last stop.`, 'f');
    add('en', `To ${n}, please.`); add('en', n);
  }
  for (const g of ['Morning!', 'Hey there!', 'Evening!']) add('en', `${g} Where you headed?`);
  // câu người đi đường nói (engine.js, LINES)
  const eng = fs.readFileSync(path.join(ROOT, 'game/js/engine.js'), 'utf8');
  for (const nmL of ['var LINES = [', 'var RAIN_LINES = [']) {   // câu thường và câu khi trời mưa
    const lb = eng.slice(eng.indexOf(nmL), eng.indexOf('];', eng.indexOf(nmL)));
    [...lb.matchAll(/\['((?:[^'\\]|\\.)*)', '/g)].forEach((m, i) => add('en', m[1].replace(/\\'/g, "'"), alt(i)));
  }
  add('en', 'Nice to meet you.');   // nghe thử tốc độ đọc (lobby.js)
}

// Trường Lạc trấn (tiếng Trung trong game): buổi học HSK 1–5 (game/data/zh_*.js, dựng bằng tools/build-zh-game.mjs), hội thoại với người dân.
// Cô Vương, chị Lâm, bà Lý, Tiểu Mỹ, cô Chu giọng nữ; người học, ông Trần, chú Trương, bác sĩ Triệu giọng nam.
{
  const vm = await import('node:vm');
  const ctx = { console }; ctx.window = ctx; ctx.G = {}; vm.createContext(ctx);
  for (const f of ['game/data/zh_hsk1.js', 'game/data/zh_found.js', 'game/data/zh_c1.js', 'game/data/zh_c2.js', 'game/data/zh_c3.js', 'game/data/zh_c4.js', 'game/data/zh_c5.js', 'game/data/life_zh.js', 'game/data/zh_exam.js', 'game/data/free_zh.js', 'game/data/phone.js']) {
    if (fs.existsSync(path.join(ROOT, f))) vm.runInContext(fs.readFileSync(path.join(ROOT, f), 'utf8'), ctx, { filename: f });
  }
  const FEMZ = { wang: 1, lin: 1, nainai: 1, xiaomei: 1, zhou: 1, mama: 1 };
  for (const R of Object.values(ctx.G.ROOMS || {})) {
    if (R.lang !== 'zh') continue;
    const sx = FEMZ[R.teacher] ? 'f' : 'm';
    if (R.intro) add('zh', R.intro[0], sx);
    (R.items || []).forEach((it, i) => { add('zh', it.zh); add('zh', it.ex, alt(i)); });
    (R.grams || (R.gram ? [R.gram] : [])).forEach((g) => g.ex.forEach(([t], i) => add('zh', t, alt(i))));
  }
  for (const L of Object.values(ctx.G.LIFE || {}).concat(Object.values((ctx.G.PHONE || {}).calls || {}))) {
    if (L.lang !== 'zh') continue;
    for (const t of L.talks) for (const u of t.turns) for (const nm of ['Han', 'Minh', 'Kai']) {
      add('zh', u.npc.replace(/\{name\}/g, nm), FEMZ[L.npc] ? 'f' : 'm');
      add('zh', u.ok.replace(/\{name\}/g, nm), 'm');
    }
  }
  // thi và kiểm tra tiếng Trung (game/data/zh_exam.js): câu nghe, câu mẫu phần nói
  const ZX = ctx.G.ZH_EXAM;
  if (ZX) for (const t of ZX.texts || []) add('zh', t[0], t[1] || 'f');
  // nói tự do (game/data/free_zh.js): câu người dân hỏi, câu mẫu (với các tên hay gặp)
  for (const f of ctx.G.FREE_ZH || []) {
    add('zh', f.q, FEMZ[f.npc] ? 'f' : 'm');
    for (const s of f.sample) for (const nm of ['Han', 'Minh', 'Kai']) add('zh', s.replace(/\{name\}/g, nm), 'm');
  }
  // viết chữ Hán (js/write.js): đọc từng chữ — chữ mới của bài, chữ trong từ của bài, 20 chữ nền tảng
  {
    const chars = new Set(['一', '二', '三', '十', '人', '大', '口', '中', '日', '月', '山', '水', '火', '木', '女', '子', '小', '上', '下', '不']);
    for (const R of Object.values(ctx.G.ROOMS || {})) {
      if (R.lang !== 'zh') continue;
      for (const c of R.newChars || []) chars.add(c);
      for (const it of R.items || []) for (const c of String(it.zh || '')) if (/[一-鿿]/.test(c)) chars.add(c);
    }
    for (const c of chars) add('zh', c);
  }
  add('zh', '很高兴认识你。');   // nghe thử tốc độ đọc (lobby.js)
  // lời cô Vương trong code (js/lesson.js, js/zh.js, js/grad.js): đọc phần chữ Hán
  for (const t of ['很好！', '练得很好！', '没关系，多练习就好了！', '你好！欢迎来到汉语学院。']) add('zh', t, 'f');
  for (const nm of ['Han', 'Minh', 'Kai']) for (const lv of ['基础', 'HSK二级', 'HSK四级', 'HSK五级']) add('zh', '恭喜你，' + nm + '！你通过了' + lv + '的考试，继续加油！', 'f');   // js/grad.js
}

const list = [...items.values()];
fs.writeFileSync(path.join(ROOT, 'data-src', 'audio-list.json'), JSON.stringify(list));
const by = (l) => list.filter((x) => x.lang === l);
console.log(`Danh sách âm thanh: ${list.length} câu`);
for (const l of ['en', 'zh']) {
  const xs = by(l);
  console.log(`  ${l}: ${xs.length} câu, ${xs.reduce((a, x) => a + x.text.length, 0)} ký tự, nữ ${xs.filter((x) => x.voice.includes('f_')).length}`);
}
