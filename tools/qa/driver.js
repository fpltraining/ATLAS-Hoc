/* Trình lái trong trang cho tools/qa-run.mjs: bấm nút và chọn đáp án như một người học thật.
   Biết đáp án đúng bằng dữ liệu bài (G.ROOMS, G.LIFE, G.READ_TASKS, G.FREE_TALK, G.CERT_SPEAK, G.FIX_EN, truyện).
   Chạy trong trình duyệt (Playwright addInitScript), không phải code game. */
// Trình lái trong trang: tìm đúng nút và đáp án như một người học thật (dùng dữ liệu bài để biết đáp án đúng)
window.__qa = (function () {
  function vis(e) { if (!e) return false; var r = e.getBoundingClientRect(); return r.width > 0 && r.height > 0 && getComputedStyle(e).visibility !== 'hidden'; }
  function all(sel, root) { return [].slice.call((root || document).querySelectorAll(sel)).filter(vis); }
  function byText(sel, re, root) { return all(sel, root).filter(function (e) { return re.test(e.textContent.replace(/\s+/g, ' ').trim()); })[0] || null; }
  function click(e) { if (!e) return false; e.click(); return true; }
  var said = [];
  function hookSay() { if (G.say && !G.say.__qa) { var o = G.say; G.say = function (t) { said.push(t); return o.apply(this, arguments); }; G.say.__qa = 1; } }
  function vocab(maxLv) {
    var pl = document.getElementById('placement'); if (!pl || pl.style.display === 'none') return 'gone';
    var lg = byText('#placement .pl-lang', /Tiếng Anh/); if (lg) { click(lg); return 'lang'; }   // màn Bạn muốn học tiếng gì? (lần đầu mở app)
    var who = byText('#placement .pl-who', /Đã học tiếng Anh/); if (who) { click(who); return 'who'; }   // màn Ai đang học? (lần đầu mở app)
    var go = byText('#placement button', /^Bắt đầu/); if (go) { click(go); return 'start'; }
    var grid = pl.querySelector('.pl-yn');
    if (grid && vis(grid)) {
      var tx = (pl.querySelector('.pl-top') || {}).textContent || '', m = /màn (\d)/.exec(tx), lv = m ? +m[1] : 9;
      if (lv <= maxLv) {
        var real = {}; (G.VOCAB_TEST_EN[lv] || []).forEach(function (x) { real[x[0]] = 1; });
        all('.pl-yn-w', pl).forEach(function (b) { if (real[b.textContent.trim()] && b.className.indexOf(' on') < 0) b.click(); });
      }
      click(byText('#placement .pl-yn-go button', /Xong/)); return 'grid ' + lv;
    }
    var w = pl.querySelector('.pl-tvword');
    if (w && vis(w)) {
      var word = w.firstChild.nodeValue.trim(), vi = null;
      for (var k in G.VOCAB_TEST_EN) G.VOCAB_TEST_EN[k].forEach(function (x) { if (x[0] === word) vi = x[1]; });
      var o = all('#placement .pl-opts .opt').filter(function (b) { return b.textContent === vi; })[0];
      click(o || pl.querySelector('.pl-idk')); return 'meaning ' + word;
    }
    // bài xếp lớp đầy đủ: Nghe, Đọc, Giao tiếp chọn đáp án (đúng tới cấp maxLv, cao hơn thì "Không biết"); phần Nói bỏ qua khi tắt micro
    var sk = byText('#placement button', /^Bỏ qua phần Nói|^Bỏ qua, xem kết quả/); if (sk) { click(sk); return 'skip'; }
    // phần Nói khi micro bật (máy mới chưa chọn tắt micro): câu đọc to dùng thẻ nói, bỏ qua bằng nút của thẻ
    if (G._plCur && G._plCur.read && (sk = byText('#placement .pl-card button', /^Bỏ qua ›|^Mình đã nói xong/))) { click(sk); return 'skip-read'; }
    var op = pl.querySelector('.pl-card .pl-opts');
    if (op && vis(op) && G._plCur && G._plCur.o) {
      var want = (G._plLv || 9) <= maxLv ? G._plCur.o[0] : null;
      var ob = want && all('#placement .pl-opts .opt').filter(function (b) { return b.textContent === want; })[0];
      click(ob || pl.querySelector('.pl-idk')); return 'mcq ' + (G._plLv || '?');
    }
    var nx = byText('#placement button', /Tiếp: chọn nhân vật|Vào lớp|Vào học|Xong ›|Xem kết quả/); if (nx) { click(nx); return 'result'; }
    return 'wait';
  }
  // bài học: R = phòng đang mở
  function lesson(id) {
    hookSay();
    var R = G.ROOMS[id], body = document.getElementById('panel-body');
    if (!document.getElementById('panel').classList.contains('open')) return 'closed';
    var s;
    // màn chính của buổi: Học → Luyện → Kiểm tra theo nút đang tô cam
    if ((s = byText('#panel-body button.big.seal', /1 · Học|1 · Ôn tập|2 · Luyện|3 · Kiểm tra|3 · Thi/))) { click(s); return 'home:' + s.textContent.slice(0, 10); }
    if ((s = byText('#panel-body .mk-sw', /Không dùng micro/))) { click(s); return 'mic-off'; }
    if ((s = byText('#panel-body button', /^Mình đã nói xong/))) { click(s); return 'said'; }
    // xếp câu
    var line = body.querySelector('.oline'), pool = body.querySelector('.opool');
    if (line && pool && vis(pool) && pool.children.length) {
      var q = body.querySelector('.qtext').firstChild.nodeValue.replace(/[“”]/g, ''), it = R.items.filter(function (x) { return x.exVi === q; })[0];
      if (!it) return 'order?';
      var words = (it.w || it.ex).split(' ').filter(function (x) { return x; }), have = [].map.call(line.children, function (c) { return c.textContent; });
      var nextW = words[have.length]; var c = [].filter.call(pool.children, function (x) { return x.textContent === nextW; })[0];
      click(c); return 'order ' + nextW;
    }
    // trắc nghiệm: tìm đáp án đúng theo dữ liệu
    var qt = body.querySelector('.qbox .qtext'), opts = all('#panel-body .opts .opt');
    if (qt && opts.length && !body.querySelector('.opt.ok')) {
      var t = qt.firstChild && qt.firstChild.nodeType === 3 ? qt.firstChild.nodeValue : qt.textContent, ans = null, m2;
      var T = function (x) { return x.en || x.zh; };   // mục tiếng Trung: chữ Hán ở zh
      if (/^Nghe và chọn nghĩa đúng/.test(t)) { var last = said[said.length - 1]; R.items.forEach(function (x) { if (T(x) === last) ans = x.vi; }); }
      else if (/^Nghe và chọn pinyin đúng/.test(t)) { var lp = said[said.length - 1]; R.items.forEach(function (x) { if (T(x) === lp) ans = x.py; }); }
      else if ((m2 = /^“(.*)” nói thế nào\?$/.exec(t))) { R.items.forEach(function (x) { if (x.vi === m2[1]) ans = T(x); }); }
      else { R.items.forEach(function (x) { if (T(x) === t) ans = x.vi; }); }
      var b = opts.filter(function (o) { return o.getAttribute('data-v') === ans; })[0];
      if (!b) { b = opts.filter(function (o) { return o.className.indexOf(' no') < 0; })[0]; }
      click(b); return 'mcq ' + (ans ? 'ok' : 'guess');
    }
    if ((s = byText('#panel-body button.seal', /^Tiếp|Sang phần Luyện|Làm kiểm tra/))) { click(s); return 'next:' + s.textContent.slice(0, 16); }
    if ((s = byText('#panel-body .result button.seal, #panel-body .row button.seal', /Các buổi tiếp theo|Xong ›|Nhận chứng chỉ|Sang phần 2/))) { click(s); return 'finish'; }
    return 'wait';
  }
  return { vis: vis, all: all, byText: byText, click: click, vocab: vocab, lesson: lesson, said: said, hook: hookSay };
})();
// các bước chung khi làm nhiệm vụ: lời mời tài khoản, huy hiệu, micro, nói xong, ôn câu, trắc nghiệm còn lại
window.__qa.common = function () {
  var q = window.__qa, s;
  var cg = document.querySelector('.cgate'); if (cg && q.vis(cg)) { s = q.byText('.cgate button', /Để sau/); if (s) { s.click(); return 'cgate-later'; } }
  var md = q.all('.modal').filter(function (m) { return m.querySelector('button'); })[0];
  if (md) { s = q.byText('.modal button', /Tuyệt|Đóng|Tiếp|Xong|OK|›/); if (s) { s.click(); return 'modal:' + s.textContent.trim().slice(0, 12); } }
  var cp = document.querySelector('.chest-pop'); if (cp) { cp.click(); return 'chest-close'; }
  if ((s = q.byText('#panel-body .mk-sw', /Không dùng micro/))) { s.click(); return 'mic-off'; }
  if ((s = q.byText('#panel-body button', /^Mình đã nói xong/))) { s.click(); return 'said'; }
  return null;
};
// Kiểm tra tuần / Nói tự do / Bắt lỗi câu: trả lời bằng dữ liệu
window.__qa.weekly = function () {
  var q = window.__qa, s, nm = G.playerName();
  if ((s = q.byText('#panel-body button.seal', /^Tiếp ›|Bắt đầu phần nói/))) { s.click(); return 'next'; }
  var opts = q.all('#panel-body .opts .opt');
  var hid = document.querySelector('#panel-body .wk-hidden .en');
  if (hid && opts.length && !document.querySelector('#panel-body .opt.ok, #panel-body .opt.no')) {
    var t = hid.textContent, ans = null, ask = (document.querySelector('#panel-body .wk-q') || {}).textContent || '';
    for (var k in G.LIFE) (G.LIFE[k].talks || []).forEach(function (tk) { tk.turns.forEach(function (u) { if (u.npc.replace(/\{name\}/g, nm) === t) ans = /vừa nói gì/.test(ask) ? u.vi.replace(/\{name\}/g, nm) : u.ok.replace(/\{name\}/g, nm); }); });
    var b = opts.filter(function (o) { return o.textContent === ans; })[0] || opts[0]; b.click(); return 'listen ' + (ans ? 'ok' : 'guess');
  }
  var pre = document.querySelector('#panel-body .wk-doc pre');
  if (pre && opts.length && !document.querySelector('#panel-body .opt.ok, #panel-body .opt.no')) {
    var it = G.READ_TASKS.filter(function (x) { return x.text === pre.textContent; })[0];
    var b2 = opts.filter(function (o) { return it && o.textContent === it.opts[it.ok]; })[0] || opts[0]; b2.click(); return 'read ' + (it ? 'ok' : 'guess');
  }
  var ta = document.querySelector('#panel-body textarea.fr-in');
  if (ta && !document.querySelector('#panel-body .fr-res .mk-score')) {
    var qq = (document.querySelector('#panel-body .tbubble .en') || {}).textContent, pool = G.FREE_TALK.concat(G.FREE_ZH || []); for (var cs in (G.CERT_SPEAK || {})) pool = pool.concat(G.CERT_SPEAK[cs]); var f = pool.filter(function (x) { return x.q === qq; })[0];
    ta.value = f ? f.sample[0].replace(/\{name\}/g, nm) : 'Hello, nice to meet you.';
    var kb = q.byText('#panel-body .fr-box button', /Kiểm|Chấm|Gửi/); if (kb) kb.click(); return 'type ' + (f ? 'sample' : '?');
  }
  if ((s = q.byText('#panel-body button.seal', /Xong ›/))) return 'done';
  return 'wait';
};
window.__qa.fix = function () {
  var q = window.__qa, s;
  var ch = q.all('#panel-body .fx-ch');
  if (ch.length && !document.querySelector('#panel-body .fx-res')) {
    var parts = ch.map(function (c) { return c.textContent; }).join('|');
    var it = G.FIX_EN.filter(function (x) { return x[0] === parts; })[0];
    (it ? ch[it[1]] : ch[0]).click(); return 'pick ' + (it ? 'ok' : 'guess');
  }
  if ((s = q.byText('#panel-body button.seal', /Câu tiếp|Xem kết quả/))) { s.click(); return 'next'; }
  if (document.querySelector('#panel-body .tp-res')) return 'done';
  return 'wait';
};
// viết chữ Hán (write.js): vẽ đúng nét đang chờ theo đường xương sống của nét mẫu, bằng sự kiện chạm như ngón tay thật
window.__qa.writeStroke = function (bad) {
  var w = G._wr; if (!w || !w.pad || !document.querySelector('.pad')) return 'no-pad';
  var S = w.S, d = w.data(); if (!d) return 'no-data';
  if (S.anim) return 'anim';
  if (S.expect >= d.mediansView.length) { var nb = document.querySelector('.wr-next'); if (nb && nb.style.display !== 'none') { nb.click(); return 'next'; } return 'round-wait'; }
  var m = d.mediansView[S.expect], el = w.pad.ink, r = el.getBoundingClientRect(), k = r.width / 1024, pts = [], i, t;
  if (bad) m = m.slice().reverse();   // viết ngược chiều để thử báo lỗi
  for (i = 0; i < m.length; i++) {
    if (!i) { pts.push(m[0]); continue; }
    for (t = 1; t <= 4; t++) pts.push([m[i - 1][0] + (m[i][0] - m[i - 1][0]) * t / 4, m[i - 1][1] + (m[i][1] - m[i - 1][1]) * t / 4]);
  }
  function ev(type, p) { el.dispatchEvent(new PointerEvent(type, { pointerId: 7, pointerType: 'touch', isPrimary: true, clientX: r.left + p[0] * k, clientY: r.top + p[1] * k, pressure: 0.5, bubbles: true, cancelable: true })); }
  ev('pointerdown', pts[0]); for (i = 1; i < pts.length; i++) ev('pointermove', pts[i]); ev('pointerup', pts[pts.length - 1]);
  return 'stroke';
};
// Trường Lạc trấn: bài đo trình độ, thi chứng chỉ, kiểm tra tuần (js/zh_test.js) — đáp án lấy từ G.ZH_VOCAB, G.ZH_EXAMS, G.ROOMS
window.__qa.zhTest = function () {
  var q = window.__qa, s, body = document.getElementById('panel-body');
  q.hook();
  if (document.querySelector('.modal.grad')) return 'grad';
  if (!document.getElementById('panel').classList.contains('open')) return 'closed';
  if (body.querySelector('.lv-card') && (s = q.byText('#panel-body button.seal', /Bắt đầu học/))) return 'result';
  if ((s = q.byText('#panel-body button.seal', /^(Bắt đầu|Vào thi|Sang phần nói) ›$/))) { s.click(); return 'start'; }
  if ((s = q.byText('#panel-body .mk-sw', /Không dùng micro/))) { s.click(); return 'mic-off'; }
  if ((s = q.byText('#panel-body button', /^Mình đã nói xong/))) { s.click(); return 'said'; }
  // xếp câu
  var line = body.querySelector('.oline'), pool = body.querySelector('.opool'), vi = body.querySelector('.zx-vi');
  if (line && pool && pool.children.length && vi) {
    var it0 = null;
    for (var ex in G.ZH_EXAMS) G.ZH_EXAMS[ex].sections.forEach(function (sc) { sc.items.forEach(function (it) { if (it.t === 'order' && it.vi === vi.textContent) it0 = it; }); });
    var want = it0 ? it0.answer[line.children.length] : null, c = [].filter.call(pool.children, function (x) { return x.textContent === want; })[0] || pool.children[0];
    c.click(); return 'order ' + (it0 ? 'ok' : 'guess');
  }
  var qt = body.querySelector('.qbox .qtext'), opts = q.all('#panel-body .opts .opt');
  if (qt && opts.length && !body.querySelector('.opt.ok, .opt.no')) {
    var t = qt.firstChild && qt.firstChild.nodeType === 3 ? qt.firstChild.nodeValue : qt.textContent, ans = null, k, id;
    if (/^Nghe/.test(t)) { var sp = qt.querySelector('.speak'); if (sp) sp.click(); }   // nghe lại để biết câu vừa phát
    var last = q.said[q.said.length - 1];
    for (k in (G.ZH_VOCAB || {})) G.ZH_VOCAB[k].forEach(function (w) { if (w[0] === t) ans = w[2]; });
    if (ans === null && G.ZH_EXAMS) for (id in G.ZH_EXAMS) G.ZH_EXAMS[id].sections.forEach(function (sc) { sc.items.forEach(function (it) {
      if (/^Nghe/.test(t) && it.audio && it.audio === last && it.opts) ans = it.opts[it.a];
      if (it.q && it.q === t) ans = it.opts[it.a];
    }); });
    if (ans === null) for (id in G.ROOMS) if (G.ROOMS[id].lang === 'zh') (G.ROOMS[id].items || []).forEach(function (it) {
      if (/^Nghe và chọn pinyin/.test(t)) { if (it.zh === last) ans = it.py; }
      else if (/^Nghe và chọn nghĩa/.test(t)) { if (it.ex === last) ans = it.exVi; }
      else if (it.ex === t && it.ex !== it.zh) ans = it.exVi;
      else if (it.zh === t && /^bộ /.test(it.vi)) ans = it.vi;
    });
    var b = opts.filter(function (o) { return o.getAttribute('data-v') === ans; })[0] || opts[0];
    b.click(); return 'mcq ' + (ans !== null ? 'ok' : 'guess');
  }
  // tự nói (thi chứng chỉ Tầng 2–4): gõ câu mẫu, kiểm tra, sang câu sau
  var ta = body.querySelector('textarea.fr-in');
  if (ta) {
    if (!body.querySelector('.fr-res .mk-score')) {
      var qq = (body.querySelector('.tbubble .en') || {}).textContent, f = (G.FREE_ZH || []).filter(function (x) { return x.q === qq; })[0];
      ta.value = f ? f.sample[0].replace(/\{name\}/g, G.playerName()) : '你好';
      var kb = q.byText('#panel-body .fr-box button', /Kiểm/); if (kb) kb.click(); return 'type ' + (f ? 'sample' : '?');
    }
    if ((s = q.byText('#panel-body .fr-box button.seal', /^Tiếp ›$/))) { s.click(); return 'free-next'; }
  }
  if ((s = q.byText('#panel-body button.seal', /^Xong ›$/))) return 'done';
  if ((s = q.byText('#panel-body button.seal', /^Thi lại ›$/))) return 'fail';
  return 'wait';
};
// Góc của Bé (kid.js): chạm đúng hình theo từ máy vừa đọc, bấm Tiếp / Bé nói rồi
window.__qa.kid = function () {
  var q = window.__qa, s; q.hook();
  if (!document.getElementById('panel').classList.contains('open')) return 'closed';
  if (document.querySelector('#panel-body .kd-end')) return 'done';
  var grid = document.querySelector('#panel-body .kd-opts');
  if (grid) {
    if (grid.querySelector('.kd-opt.ok')) return 'wait';
    var b = q.all('.kd-opt', grid).filter(function (o) { return o.getAttribute('aria-label') === grid.getAttribute('data-w'); })[0];
    if (b) { b.click(); return 'tap'; }
    return 'wait';
  }
  if ((s = q.byText('#panel-body button', /^Bé nói rồi/))) { s.click(); return 'said'; }
  if ((s = document.querySelector('#panel-body .kd-next'))) { s.click(); return 'next'; }
  return 'wait';
};
