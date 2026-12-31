/* Góc của Bé: tiếng Anh cho trẻ 4–9 tuổi (anh Han 17/12/2026: "trẻ 5, 6 tuổi vào là học luôn được", "làm cầu nối lên level").
   Dữ liệu: data/kid_en_index.js (mục lục, nạp cùng game) và data/kid_en.js (hình Fluent Emoji Flat, tải khi mở).
   Hai chặng, buổi mở lần lượt:
     Bé 1 (4–7 tuổi, chưa cần biết đọc), 16 buổi × 8–10 từ: Xem và nghe → Nghe và chạm hình → Bé nói (micro chấm nhẹ tay,
       sai 2 lần vẫn khen đi tiếp; không micro thì bố mẹ bấm "Bé nói rồi") → Câu nói của buổi.
     Bé 2 (6–9 tuổi, cầu nối lên Tầng 1), 16 buổi: chữ cái A–Z, âm sh ch th wh, đọc câu. Mỗi buổi: Chữ cái (chữ và từ bắt đầu
       bằng chữ đó) → Bé đọc từ (đọc chữ, chạm hình) → Hỏi đáp (nghe câu hỏi, nói câu trả lời) → Truyện ngắn 3 câu và câu hỏi.
     Xong Bé 2: nút "Lên Tầng 1" (G.kidToFloor1) tắt Chế độ Bé, vào Tầng 1 Nền tảng như người lớn. Bé đã biết màu, số, con vật
     thì bắt đầu thẳng ở Bé 2 (G.S.be.cap = 2, chọn ở màn bắt đầu).
   Ngoài phố (engine.js): Chế độ Bé thì nhà mở Góc của Bé, trường mở buổi tiếp theo, gặp ai cũng nói chuyện kiểu bé (G.openKidTalk).
   Kế hoạch: bố mẹ chọn 15 / 20 / 30 phút mỗi ngày (30 phút = 2 buổi) và ngày học trong tuần; app tính ngày bé lên Tầng 1 (G.kidEta).
   Tiến độ: G.S.be = { on, luc, cap, phut, b: { 'be-01': { sao, luc } }, tu: { cat: { ok, sai, luc } }, xong, xong2 }. */
var G = window.G || (window.G = {});

(function () {
  var K = function () { return G.KID_EN || { sessions: [], b2: [] }; };
  G.isKid = function () { return !!(G.S && G.S.be && G.S.be.on) && (!G.lang || G.lang() !== 'zh'); };
  function st() { var b = G.S.be || (G.S.be = {}); b.b = b.b || {}; b.tu = b.tu || {}; return b; }
  /* bật / tắt Chế độ Bé; bật lần đầu thì ghi giờ (giờ Việt Nam) */
  G.setKid = function (on) { var b = st(); b.on = on ? 1 : 0; if (on && !b.luc) b.luc = G.vnNow(); G.save(); };
  function lv1() { return K().sessions || []; }
  function lv2() { return K().b2 || []; }
  function allDone(list) { for (var i = 0; i < list.length; i++) if (!st().b[list[i].id]) return false; return list.length > 0; }
  /* chặng bé đang học: 1 = Bé 1, 2 = Bé 2 (xong Bé 1 hoặc chọn bắt đầu ở Bé 2), 3 = xong Bé 2, sẵn sàng lên Tầng 1 */
  G.kidLevel = function () { if (allDone(lv2())) return 3; return st().cap === 2 || allDone(lv1()) ? 2 : 1; };
  G.kidLvName = function (lv) { lv = lv || Math.min(G.kidLevel(), 2); return lv === 2 ? 'Bé 2 · Chữ cái và đọc' : 'Bé 1 · Nghe và nói'; };
  G.kidReady = function () { return G.kidLevel() === 3; };
  G.kidSessions = function (lv) { return (lv || Math.min(G.kidLevel(), 2)) === 2 ? lv2() : lv1(); };
  G.kidDone = function (id) { return !!st().b[id]; };
  /* số buổi đã học của một chặng (mặc định chặng đang học) */
  G.kidStats = function (lv) { var s = G.kidSessions(lv), n = 0; for (var i = 0; i < s.length; i++) if (st().b[s[i].id]) n++; return { done: n, all: s.length, lv: lv || Math.min(G.kidLevel(), 2) }; };
  /* buổi tiếp theo: buổi đầu tiên chưa học của chặng đang học; học hết Bé 2 thì null */
  G.kidNext = function () {
    var L = G.kidLevel(); if (L === 3) return null;
    var s = L === 2 ? lv2() : lv1();
    for (var i = 0; i < s.length; i++) if (!st().b[s[i].id]) return s[i];
    return null;
  };
  function byId(id) { var s = lv1().concat(lv2()); for (var i = 0; i < s.length; i++) if (s[i].id === id) return s[i]; return null; }
  /* buổi mở lần lượt: buổi 1 Bé 1 luôn mở; buổi 1 Bé 2 mở khi đã tới Bé 2; buổi sau mở khi đã học buổi trước */
  function open(s) {
    var list = s.lv === 2 ? lv2() : lv1();
    if (s.n === 1) return s.lv !== 2 || G.kidLevel() >= 2;
    return !!st().b[list[s.n - 2].id];
  }
  /* các từ bé đã học (ở buổi đã qua, cả hai chặng) */
  G.kidLearned = function () {
    var out = [];
    lv1().concat(lv2()).forEach(function (s) { if (st().b[s.id]) s.words.forEach(function (w) { out.push(w); }); });
    return out;
  };

  /* ---------- kế hoạch của bé: phút mỗi ngày, ngày học trong tuần, ngày lên Tầng 1 ---------- */
  G.kidMin = function () { return st().phut || 20; };
  G.kidPerDay = function () { return G.kidMin() >= 30 ? 2 : 1; };   // 30 phút: 2 buổi mỗi ngày
  /* còn bao nhiêu buổi, bao nhiêu tuần tới khi xong Bé 1, xong Bé 2 (lên Tầng 1); null nếu đã xong */
  G.kidEta = function () {
    var dpw = G.studyDays ? G.studyDays().length : 5, spw = Math.max(1, dpw * G.kidPerDay());
    var left = function (list) { var n = 0; for (var i = 0; i < list.length; i++) if (!st().b[list[i].id]) n++; return n; };
    var r1 = st().cap === 2 ? 0 : left(lv1()), r2 = left(lv2());
    var wk = function (n) { return Math.ceil(n / spw); };
    var when = function (n) { var d = G.vnDay(Date.now() + wk(n) * 7 * 86400000); return 'tháng ' + (+d.slice(5, 7)) + '/' + d.slice(0, 4); };
    return { r1: r1, r2: r2, w1: wk(r1), w2: wk(r1 + r2), d1: when(r1), d2: when(r1 + r2), spw: spw, dpw: dpw };
  };
  /* thẻ Kế hoạch của bé (Góc của Bé, Sảnh): chọn phút, ngày học, xem ngày lên Tầng 1 */
  G.kidPlanCard = function () {
    var card = G.el('div.kd-plan');
    var DAYN = ['T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'CN'];
    function draw() {
      card.innerHTML = '';
      var e = G.kidEta(), m = G.kidMin(), days = G.studyDays ? G.studyDays() : [1, 2, 3, 4, 5];
      card.appendChild(G.el('b.kd-plan-h', 'Kế hoạch của bé'));
      card.appendChild(G.el('div.kd-seg', [[15, '15 phút', '1 buổi'], [20, '20 phút', '1 buổi + trò chơi'], [30, '30 phút', '2 buổi + trò chơi']].map(function (o) {
        return G.el('button.kd-segb' + (m === o[0] ? '.on' : ''), { 'aria-pressed': m === o[0] ? 'true' : 'false', onclick: function () { st().phut = o[0]; G.save(); draw(); if (G.updateHud) G.updateHud(); } },
          G.el('b', o[1]), G.el('span', o[2]));
      })));
      card.appendChild(G.el('div.pv-week.kd-week', DAYN.map(function (lb, i) {
        var d = i + 1, on = days.indexOf(d) >= 0;
        return G.el('button.pv-day' + (on ? '.on' : ''), { 'aria-pressed': on ? 'true' : 'false', 'aria-label': (on ? 'Ngày học ' : 'Ngày nghỉ ') + lb, onclick: function () {
          var cd = G.S.caiDat || (G.S.caiDat = {}), ds = G.studyDays().slice(), k = ds.indexOf(d);
          if (k >= 0) { if (ds.length <= 2) { G.toast('Học ít nhất 2 ngày mỗi tuần để bé không quên bài.'); return; } ds.splice(k, 1); } else ds.push(d);
          ds.sort(function (x, y) { return x - y; }); cd.ngayHoc = ds; cd.ngayTuan = ds.length; G.save(); draw();
        } }, lb);
      })));
      var lines = [];
      if (e.r1) lines.push(G.el('div', G.el('b', 'Xong Bé 1: '), 'còn ' + e.r1 + ' buổi, khoảng ' + e.w1 + ' tuần (' + e.d1 + ')'));
      if (e.r2) lines.push(G.el('div', G.el('b', 'Lên Tầng 1: '), 'còn ' + (e.r1 + e.r2) + ' buổi, khoảng ' + e.w2 + ' tuần (' + e.d2 + ')'));
      else lines.push(G.el('div', G.el('b', 'Bé đã xong Bé 2, sẵn sàng lên Tầng 1 Nền tảng.')));
      card.appendChild(G.el('div.kd-eta', lines));
      card.appendChild(G.el('span.small.faint', 'Mỗi ngày học ' + G.kidPerDay() + ' buổi, ' + e.dpw + ' ngày một tuần. Học bù ngày nghỉ thì tới sớm hơn.'));
    }
    draw();
    return card;
  };
  /* xong Bé 2: lên Tầng 1 Nền tảng như người lớn (tiến độ của bé vẫn giữ, bật lại Chế độ Bé ở Cài đặt được) */
  G.kidToFloor1 = function () {
    G.confirm('Bé lên Tầng 1 Nền tảng? Bé sẽ học như người lớn: bài có chữ, nghe và nói. Muốn quay lại Góc của Bé thì bật Chế độ Bé ở Sảnh → Cài đặt.', function () {
      G.setKid(false); G.S.tangEn = 1; G.save();
      if (G.track) G.track('be_len_tang1', {});
      if (G.closeLesson) G.closeLesson();
      G.goLobby();
      G.toast('Chào mừng bé tới Tầng 1 · Nền tảng!');
    });
  };

  /* ---------- hình: tải data/kid_en.js lần đầu cần ---------- */
  function pics(cb) {
    if (G.KID_PICS) { cb(); return; }
    G.loadScript('data/kid_en.js', function () { cb(); });
  }
  function pic(w, cls) {
    var sz = K().size || 32, el = G.el('span.kd-pic' + (cls ? '.' + cls : ''), { 'aria-hidden': 'true' });
    var body = G.KID_PICS && G.KID_PICS[w.ic];
    if (body) el.innerHTML = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ' + sz + ' ' + sz + '">' + body + '</svg>';
    return el;
  }

  /* ---------- giọng ---------- */
  var sampleTimer, stopStory;
  function cancelKidVoice() {
    clearTimeout(sampleTimer);
    if (stopStory) { stopStory(); stopStory = null; }
    if (G.hush) G.hush();
  }
  G.cancelKidVoice = cancelKidVoice;
  function queueSample(text, delay, gen) {
    clearTimeout(sampleTimer);
    var deadline = Date.now() + 12000;
    sampleTimer = setTimeout(function waitForVoice() {
      if (gen !== G.panelGen || (G.listening && G.listening())) return;
      if (G.voiceBusy && G.voiceBusy() && Date.now() < deadline) {
        sampleTimer = setTimeout(waitForVoice, 120);
        return;
      }
      say(text);
    }, delay);
  }
  function say(t) { clearTimeout(sampleTimer); G.say(t, 'en', G.S.caiDat && G.S.caiDat.tocDo > 1 ? 1 : 0.85); }   // trẻ nhỏ: chậm hơn một chút, không bao giờ nhanh
  /* lời dặn tiếng Việt cho bé: chỉ đọc khi máy có giọng tiếng Việt (iPhone, iPad có sẵn), không thì chỉ hiện chữ cho bố mẹ */
  function viVoice() {
    try { var vs = window.speechSynthesis ? speechSynthesis.getVoices() : []; for (var i = 0; i < vs.length; i++) if (/^vi/i.test(vs[i].lang || '')) return true; } catch (e) { /* bỏ qua */ }
    return false;
  }
  function sayVi(t) { if (viVoice()) G.say(t, 'vi'); }
  var CHEER = ['Great job!', 'Well done!', 'Super!', 'Good job!', 'Yes! You did it!'];
  function cheer() { return CHEER[Math.floor(Math.random() * CHEER.length)]; }

  function panelOpen(title) {
    cancelKidVoice();
    var panel = document.getElementById('panel'); panel.className = 'panel open kid-panel';
    G.setTitle(title);
    var pb = document.getElementById('panel-py'); if (pb) pb.style.display = 'none';
    var body = document.getElementById('panel-body'); body.innerHTML = ''; body.scrollTop = 0;
    G.viewIn(body);
    return body;
  }
  function stars(n, all) { var a = []; for (var i = 0; i < (all || 3); i++) a.push(G.el('i.kd-star' + (i < n ? '.on' : ''), G.ic3('star'))); return G.el('span.kd-stars', a); }

  /* ---------- Góc của Bé: buổi tiếp theo (một nút cam), kế hoạch, hai chặng, trò ôn ---------- */
  function grid(list, nx) {
    return G.el('div.kd-grid', list.map(function (s) {
      var r = st().b[s.id], ok = open(s);
      return G.el('button.kd-ses' + (r ? '.done' : '') + (ok ? '' : '.lock') + (nx && nx.id === s.id ? '.next' : ''),
        { onclick: function () { if (ok) G.openKidSession(s.id); else G.toast(s.n === 1 ? 'Học xong Bé 1 thì mở Bé 2 nhé.' : 'Học xong buổi ' + (s.n - 1) + ' thì mở buổi này nhé.'); } },
        s.lv === 2 && s.letters && s.letters.length ? G.el('span.kd-abc', s.letters.map(function (l) { return l.t; }).join('  ')) : pic(s.words[0], 'kd-pic-s'),
        G.el('b', s.n + '. ' + s.name), r ? stars(r.sao) : G.el('span.small.faint', ok ? 'Chưa học' : 'Chưa mở'));
    }));
  }
  G.openKid = function () {
    var gen = G.panelGen;
    pics(function () {
      if (gen !== G.panelGen) return;
      var body = panelOpen('Góc của Bé'), nx = G.kidNext(), L = G.kidLevel(), ks = G.kidStats(), learned = G.kidLearned().length;
      var s1 = G.kidStats(1), s2 = G.kidStats(2);
      body.appendChild(G.el('div.kd-hello', G.imgEl('luna_follow.png', 'kd-kai'),
        G.el('div', G.el('b', L === 3 ? 'Bé học xong cả Bé 1 và Bé 2 rồi!' : ks.done ? 'Học tiếp nào!' : L === 2 ? 'Chào bé! Mình học chữ cái nhé.' : 'Chào bé! Cô là cô Luna.'),
          G.el('span', L === 3 ? 'Bé đã đọc được từ và câu ngắn. Sẵn sàng lên Tầng 1 Nền tảng!' : L === 2 ? 'Bé 2: chữ cái, đọc từ, hỏi đáp và truyện ngắn.' : 'Nghe, chạm hình, rồi nói theo. Không cần biết đọc.'))));
      if (nx) body.appendChild(G.el('button.big.bic.seal.kd-go', { onclick: function () { G.openKidSession(nx.id); } },
        G.bigIc(nx.ic, (nx.lv === 2 ? 'Bé 2 · ' : '') + 'Buổi ' + nx.n + ': ' + nx.name),
        G.el('span', nx.lv === 2 ? (nx.letters.length ? 'Chữ ' + nx.letters.map(function (l) { return l.t; }).join(', ') + ' · ' : '') + nx.words.length + ' từ, hỏi đáp và truyện ngắn · khoảng 12 phút' : nx.words.length + ' từ mới và câu “' + nx.say + '” · khoảng 10 phút')));
      if (L === 3) body.appendChild(G.el('button.big.bic.seal.kd-go', { onclick: G.kidToFloor1 }, G.bigIc('school', 'Lên Tầng 1 · Nền tảng'), G.el('span', 'Học như người lớn: phát âm, từ và câu dùng nhiều nhất')));
      if (learned >= 4) body.appendChild(G.el('div.out-row',
        G.el('button.big.bic', { onclick: G.openKidReview }, G.bigIc('repeat', 'Trò chơi ôn hình'), G.el('span', 'Nghe và chạm đúng hình · ' + learned + ' từ đã học')),
        G.el('button.big.bic', { onclick: G.openKidSpeak }, G.bigIc('mic', 'Bé nói'), G.el('span', 'Nhìn hình nói 5 từ đã học'))));
      body.appendChild(G.kidPlanCard());
      var g1 = G.el('div', G.el('h2.sec', 'Bé 1 · Nghe và nói · ' + s1.done + '/' + s1.all + ' buổi'), grid(lv1(), nx));
      var g2 = G.el('div', G.el('h2.sec', 'Bé 2 · Chữ cái và đọc · ' + s2.done + '/' + s2.all + ' buổi'), grid(lv2(), nx));
      if (L >= 2) { body.appendChild(g2); body.appendChild(g1); } else { body.appendChild(g1); body.appendChild(g2); }
      body.appendChild(G.el('div.kd-parent', G.el('b', G.ic3('people', 'ic3-s'), ' Dành cho bố mẹ'),
        G.el('span', 'Ngồi cùng bé ' + G.kidMin() + ' phút mỗi ngày. Bé 1 (4–7 tuổi): xem và nghe từ, chạm hình, nói theo. Bé 2 (6–9 tuổi): chữ cái, đọc từ, hỏi đáp, truyện ngắn, là cầu nối lên Tầng 1. Bé nói chưa rõ vẫn được khen và đi tiếp, đừng ép đúng. Bé cũng vào được Brightford: vào trường học buổi tiếp theo, gặp ai cũng nói chuyện được.')));
      G.enter(body.querySelectorAll('.kd-ses'), { gap: 20, y: 8, dur: 300 });
    });
  };

  /* ---------- một buổi: Bé 1 có 4 bước, Bé 2 có 4 bước riêng ---------- */
  G.openKidSession = function (id) {
    var s = byId(id); if (!s) return;
    var gen = G.panelGen;
    pics(function () { if (gen === G.panelGen) run(s, s.lv === 2 ? (s.letters.length ? ['chu', 'doc', 'hoi', 'truyen'] : ['doc', 'hoi', 'truyen']) : ['xem', 'cham', 'noi', 'cau'], function (res) { finish(s, res); }); });
  };
  /* trò ôn: 8 từ đã học, ưu tiên từ hay sai và lâu chưa gặp */
  G.openKidReview = function () {
    var gen = G.panelGen;
    pics(function () {
      if (gen !== G.panelGen) return;
      var ws = pickReview(8);
      if (ws.length < 4) { G.openKid(); G.toast('Học xong buổi đầu tiên rồi chơi trò ôn nhé.'); return; }
      run({ name: 'Trò chơi ôn hình', words: ws, mix: true }, ['cham'], function (res) { endSmall('Ôn xong ' + ws.length + ' hình!', res, 'beOn'); });
    });
  };
  G.openKidSpeak = function () {
    var gen = G.panelGen;
    pics(function () {
      if (gen !== G.panelGen) return;
      var ws = pickReview(5);
      if (ws.length < 4) { G.openKid(); G.toast('Học xong buổi đầu tiên rồi luyện nói nhé.'); return; }
      run({ name: 'Bé nói', words: ws, mix: true, nAll: true }, ['noi'], function (res) { endSmall('Bé nói xong ' + ws.length + ' từ!', res, 'beNoi'); });
    });
  };
  function pickReview(n) {
    var all = G.kidLearned(), tu = st().tu;
    var sc = function (w) { var r = tu[w.w] || {}; return (r.sai || 0) * 3 - (r.ok || 0) + (r.luc ? 0 : 5) + Math.random() * 2; };
    all = all.map(function (w) { return { w: w, k: sc(w) }; }).sort(function (a, b) { return b.k - a.k; });
    var out = [], seen = {};
    for (var i = 0; i < all.length && out.length < n; i++) if (!seen[all[i].w.ic] && !seen['w|' + all[i].w.w]) { seen[all[i].w.ic] = 1; seen['w|' + all[i].w.w] = 1; out.push(all[i].w); }
    return G.shuffle(out);
  }
  function mark(w, ok) { var r = st().tu[w.w] || (st().tu[w.w] = { ok: 0, sai: 0 }); if (ok) r.ok++; else r.sai++; r.luc = G.vnNow(); }

  /* chạy lần lượt các bước; res = { sai, noi } */
  function run(s, steps, done) {
    var res = { sai: 0, noi: 0 }, si = 0;
    var body = panelOpen(s.lv === 2 && s.n ? 'Bé 2 · ' + s.name : s.name), gen = G.panelGen;
    var NAMES = { xem: 'Xem và nghe', cham: 'Nghe và chạm', noi: 'Bé nói', cau: 'Câu nói của buổi', chu: 'Chữ cái', doc: 'Bé đọc từ', hoi: 'Hỏi đáp', truyen: 'Truyện ngắn' };
    function next() {
      if (gen !== G.panelGen) return;
      cancelKidVoice();
      if (si >= steps.length) { done(res); return; }
      var k = steps[si++];
      body.innerHTML = ''; body.scrollTop = 0;
      if (steps.length > 1) body.appendChild(G.el('div.kd-steps', steps.map(function (x, i) { return G.el('span' + (i < si - 1 ? '.done' : i === si - 1 ? '.on' : ''), NAMES[x]); })));
      var box = G.el('div.kd-box'); body.appendChild(box); G.viewIn(box);
      ({ xem: stepXem, cham: stepCham, noi: stepNoi, cau: stepCau, chu: stepChu, doc: stepDoc, hoi: stepHoi, truyen: stepTruyen })[k](s, box, res, next, gen);
    }
    next();
  }

  /* 1. Xem và nghe */
  function stepXem(s, box, res, next, gen) {
    var i = 0;
    sayVi('Bé nhìn hình và nghe nhé.');
    function show() {
      if (gen !== G.panelGen) return;
      var w = s.words[i];
      box.innerHTML = '';
      var p = pic(w, 'kd-pic-big');
      box.appendChild(G.el('button.kd-card', { 'aria-label': 'Nghe lại: ' + w.w, onclick: function () { say(w.w); G.pop(p); } },
        p, G.el('b.kd-word', w.w), G.el('span.kd-vi', w.vi)));
      box.appendChild(G.el('div.kd-dots', s.words.map(function (x, k) { return G.el('i' + (k <= i ? '.on' : '')); })));
      box.appendChild(G.el('div.kd-row',
        G.el('button.btn.kd-again', { onclick: function () { say(w.w); G.pop(p); } }, G.ic3('speaker', 'ic3-s'), 'Nghe lại'),
        G.el('button.btn.seal.kd-next', { onclick: function () { i++; if (i < s.words.length) show(); else next(); } }, i < s.words.length - 1 ? 'Tiếp ›' : 'Chơi trò chạm hình ›')));
      queueSample(w.w, i ? 250 : 1600, gen);
    }
    show();
  }

  /* 2. Nghe và chạm: mỗi từ một lượt, 3–4 hình để chọn */
  function stepCham(s, box, res, next, gen) {
    var order = G.shuffle(s.words.slice()), i = 0, nOpt = s.mix || s.n > 4 ? 4 : 3;
    sayVi('Bé nghe rồi chạm vào hình đúng nhé.');
    function round() {
      if (gen !== G.panelGen) return;
      var w = order[i], wrong = 0, locked = false;
      var others = G.shuffle(s.words.filter(function (x) { return x.ic !== w.ic && x.w !== w.w; })).slice(0, nOpt - 1);   // orange (màu) và orange (quả) không cùng lượt
      var opts = G.shuffle(others.concat([w]));
      box.innerHTML = '';
      box.appendChild(G.el('button.kd-listen', { 'aria-label': 'Nghe lại', onclick: function () { say(w.w); } }, G.ic3('speaker'), G.el('span', 'Chạm vào hình đúng')));
      var grid = G.el('div.kd-opts' + (nOpt === 3 ? '.n3' : ''), { 'data-w': w.w });   // data-w: từ đang hỏi (bộ soát tools/qa dùng)
      opts.forEach(function (o) {
        var b = G.el('button.kd-opt', { 'aria-label': o.w, onclick: function () {
          if (locked) return;
          if (o.ic === w.ic) {
            locked = true; b.className += ' ok'; if (G.sfx) G.sfx('right'); G.pop(b);
            mark(w, !wrong); say(w.w);
            setTimeout(function () { if (gen !== G.panelGen) return; i++; if (i < order.length) round(); else next(); }, 1100);
          } else {
            wrong++; res.sai++; b.className += ' no'; if (G.sfx) G.sfx('wrong');
            setTimeout(function () { b.className = b.className.replace(/ no/g, ''); }, 500);
            if (wrong >= 2) { var hit = grid.children[opts.indexOf(w)]; if (hit) hit.className += ' hint'; }   // sai 2 lần: hình đúng sáng lên
            queueSample(w.w, 350, gen);
          }
        } }, pic(o));
        grid.appendChild(b);
      });
      box.appendChild(grid);
      box.appendChild(G.el('div.kd-dots', order.map(function (x, k) { return G.el('i' + (k < i ? '.on' : k === i ? '.cur' : '')); })));
      G.enter(grid.children, { gap: 50, y: 10, dur: 260 });
      queueSample(w.w, i ? 300 : 1900, gen);
    }
    round();
  }

  /* bé nói một câu: micro chấm nhẹ tay; không micro thì bố mẹ bấm "Bé nói rồi" */
  function speakOne(text, top, box, res, onDone, gen, delay) {
    var tries = 0, done = false;
    box.innerHTML = '';
    box.appendChild(top);
    var fb = G.el('div.kd-fb');
    function ok(msg) {
      if (done) return; done = true; res.noi++;
      fb.className = 'kd-fb good'; fb.textContent = msg || cheer();
      if (G.sfx) G.sfx('right');
      say(cheer());
      setTimeout(function () { if (gen === G.panelGen) onDone(); }, 1500);
    }
    if (G.micOn && G.micOn()) {
      var lbl = G.el('span', 'Bấm rồi nói'), mic = G.el('button.kd-mic', { 'aria-label': 'Bấm để nói', onclick: function () {
        if (done || G.listening()) return;
        cancelKidVoice();
        mic.className = 'kd-mic on'; lbl.textContent = 'Bé nói đi…';
        G.listen('en', function (err, alts) {
          mic.className = 'kd-mic'; lbl.textContent = 'Nói lại';
          if (done || gen !== G.panelGen) return;
          tries++;
          var sc = err ? 0 : G.scoreSpeech(text, alts || []).score;
          // trẻ nhỏ máy nghe chưa chuẩn: gần đúng là khen; thử 2 lần rồi vẫn khen và đi tiếp
          if (sc >= 45) ok();
          else if (tries >= 2) ok('Giỏi lắm! Nghe lại rồi nói to hơn ở lần sau nhé.');
          else { fb.className = 'kd-fb try'; fb.textContent = 'Gần đúng rồi! Nghe lại và nói to hơn nhé.'; say(text); }
        });
      } }, G.ic3('mic'), lbl);
      box.appendChild(G.el('div.kd-row', G.el('button.btn.kd-again', { onclick: function () { say(text); } }, G.ic3('speaker', 'ic3-s'), 'Nghe lại'), mic));
      box.appendChild(G.el('button.link.kd-skip', { onclick: function () { G.abortListen(); ok('Giỏi lắm!'); } }, 'Bé nói rồi ›'));
    } else {
      box.appendChild(G.el('div.kd-row',
        G.el('button.btn.kd-again', { onclick: function () { say(text); } }, G.ic3('speaker', 'ic3-s'), 'Nghe lại'),
        G.el('button.btn.seal.kd-next', { onclick: function () { ok(); } }, 'Bé nói rồi ›')));
      box.appendChild(G.el('p.small.faint.kd-note', 'Bé nói to theo máy, bố mẹ nghe rồi bấm “Bé nói rồi”.'));
    }
    box.appendChild(fb);
    queueSample(text, delay || 400, gen);
  }

  /* 3. Bé nói: 4 từ của buổi (trò Bé nói: tất cả từ đã chọn) */
  function stepNoi(s, box, res, next, gen) {
    var ws = s.nAll ? s.words.slice() : G.shuffle(s.words.slice()).slice(0, 4), i = 0;
    sayVi('Bé nhìn hình và nói theo nhé.');
    function one() {
      if (i >= ws.length) { next(); return; }
      var w = ws[i];
      var top = G.el('div.kd-card.still', pic(w, 'kd-pic-big'), G.el('b.kd-word', w.w), G.el('span.kd-vi', w.vi));
      speakOne(w.w, top, box, res, function () { mark(w, true); i++; one(); }, gen);
      box.appendChild(G.el('div.kd-dots', ws.map(function (x, k) { return G.el('i' + (k < i ? '.on' : k === i ? '.cur' : '')); })));
    }
    setTimeout(one, 1200);
  }

  /* 4. Câu nói mẫu của buổi */
  function stepCau(s, box, res, next, gen) {
    sayVi('Bé nói cả câu nhé.');
    var top = G.el('div.kd-card.still.kd-say', G.el('div.kd-pics', s.words.slice(0, 3).map(function (w) { return pic(w, 'kd-pic-m'); })),
      G.el('b.kd-word', s.say), G.el('span.kd-vi', s.sayVi));
    setTimeout(function () { if (gen === G.panelGen) speakOne(s.say, top, box, res, next, gen); }, 1300);
  }

  /* ---------- Bé 2 ---------- */
  function fill(t, w) { var x = t.replace(/\{a\}/g, w.a || '').replace(/\{w\}/g, w.w).replace(/\{vi\}/g, w.vi).replace(/\s+/g, ' ').replace(/ ([.?!,])/g, '$1').trim(); return x.charAt(0).toUpperCase() + x.slice(1); }
  function ofLetter(s, k) { return s.words.filter(function (w) { return w.l ? w.l === k : w.w.toLowerCase().indexOf(k) === 0; }); }
  /* 1. Chữ cái: chữ to, các từ bắt đầu bằng chữ đó */
  function stepChu(s, box, res, next, gen) {
    var i = 0;
    sayVi('Bé xem chữ cái và nghe nhé.');
    function show() {
      if (gen !== G.panelGen) return;
      var L = s.letters[i], ws = ofLetter(s, L.k);
      var line = L.k.length === 1 ? L.k.toUpperCase() + '. ' + L.k.toUpperCase() + ' is for ' + (ws[0] ? ws[0].w : '') + '. ' + ws.map(function (w) { return w.w; }).join(', ') + '.' : ws.map(function (w) { return w.w; }).join(', ') + '.';
      box.innerHTML = '';
      var big = G.el('b.kd-letter', L.t);
      box.appendChild(G.el('button.kd-card', { 'aria-label': 'Nghe lại chữ ' + L.t, onclick: function () { say(line); G.pop(big); } }, big,
        G.el('div.kd-lw', ws.map(function (w) { return G.el('span.kd-lwi', pic(w, 'kd-pic-m'), G.el('b', hl(w.w, L.k))); }))));
      box.appendChild(G.el('div.kd-dots', s.letters.map(function (x, k) { return G.el('i' + (k <= i ? '.on' : '')); })));
      box.appendChild(G.el('div.kd-row',
        G.el('button.btn.kd-again', { onclick: function () { say(line); G.pop(big); } }, G.ic3('speaker', 'ic3-s'), 'Nghe lại'),
        G.el('button.btn.seal.kd-next', { onclick: function () { i++; if (i < s.letters.length) show(); else next(); } }, i < s.letters.length - 1 ? 'Chữ tiếp ›' : 'Bé đọc từ ›')));
      queueSample(line, i ? 250 : 1500, gen);
    }
    show();
  }
  /* tô chữ cái của buổi trong từ (ball → [b]all) */
  function hl(word, k) {
    var at = word.toLowerCase().indexOf(k);
    if (at < 0) return word;
    return G.el('span', word.slice(0, at), G.el('u.kd-hl', word.slice(at, at + k.length)), word.slice(at + k.length));
  }
  /* 2. Bé đọc từ: chữ viết, không có tiếng; bé đọc rồi chạm đúng hình (3 hình), cần thì bấm "Nghe giúp" */
  function stepDoc(s, box, res, next, gen) {
    var order = G.shuffle(s.words.slice()), i = 0;
    sayVi('Bé đọc chữ rồi chạm vào hình đúng nhé.');
    function round() {
      if (gen !== G.panelGen) return;
      var w = order[i], wrong = 0, locked = false;
      var others = G.shuffle(s.words.filter(function (x) { return x.ic !== w.ic && x.w !== w.w; })).slice(0, 2);
      var opts = G.shuffle(others.concat([w]));
      box.innerHTML = '';
      box.appendChild(G.el('div.kd-read', G.el('b.kd-word', w.w)));
      var grid = G.el('div.kd-opts.n3', { 'data-w': w.w });
      opts.forEach(function (o) {
        var b = G.el('button.kd-opt', { 'aria-label': o.w, onclick: function () {
          if (locked) return;
          if (o.ic === w.ic) {
            locked = true; b.className += ' ok'; if (G.sfx) G.sfx('right'); G.pop(b);
            mark(w, !wrong); say(w.w);
            setTimeout(function () { i++; if (i < order.length) round(); else next(); }, 1200);
          } else {
            wrong++; res.sai++; b.className += ' no'; if (G.sfx) G.sfx('wrong');
            setTimeout(function () { b.className = b.className.replace(/ no/g, ''); }, 500);
            if (wrong >= 2) { var hit = grid.children[opts.indexOf(w)]; if (hit) hit.className += ' hint'; say(w.w); }
          }
        } }, pic(o));
        grid.appendChild(b);
      });
      box.appendChild(grid);
      box.appendChild(G.el('button.link.kd-skip', { onclick: function () { say(w.w); } }, G.ic3('speaker', 'ic3-s'), ' Nghe giúp'));
      box.appendChild(G.el('div.kd-dots', order.map(function (x, k) { return G.el('i' + (k < i ? '.on' : k === i ? '.cur' : '')); })));
      G.enter(grid.children, { gap: 50, y: 10, dur: 260 });
    }
    round();
  }
  /* 3. Hỏi đáp: nghe câu hỏi, nói câu trả lời mẫu (3 lượt, từ đếm được) */
  function stepHoi(s, box, res, next, gen) {
    var pool = s.words.filter(function (w) { return !!w.a; }), q = s.qa, i = 0;
    pool = G.shuffle(pool.length >= 3 ? pool : s.words.slice()).slice(0, 3);
    sayVi('Bé nghe câu hỏi rồi trả lời nhé.');
    function one() {
      if (i >= pool.length || gen !== G.panelGen) { if (gen === G.panelGen) next(); return; }
      var w = pool[i], qq = fill(q.q, w), aa = fill(q.a, w);
      var top = G.el('div.kd-card.still.kd-say', pic(w, 'kd-pic-big'),
        G.el('div.kd-q', G.el('button.kd-qbtn', { 'aria-label': 'Nghe câu hỏi', onclick: function () { say(qq); } }, G.ic3('speaker', 'ic3-s'), G.el('b', qq)), G.el('span.kd-vi', fill(q.qVi, w))),
        G.el('b.kd-word', aa), G.el('span.kd-vi', fill(q.aVi, w)));
      say(qq);
      speakOne(aa, top, box, res, function () { mark(w, true); i++; one(); }, gen, 2300);
      box.appendChild(G.el('div.kd-dots', pool.map(function (x, k) { return G.el('i' + (k < i ? '.on' : k === i ? '.cur' : '')); })));
    }
    setTimeout(function startQuestions() { if (gen !== G.panelGen) return; if (G.voiceBusy && G.voiceBusy()) setTimeout(startQuestions, 150); else one(); }, 1100);
  }
  /* 4. Truyện ngắn: 3 câu có hình, nghe cả truyện, rồi chạm hình trả lời câu hỏi */
  function stepTruyen(s, box, res, next, gen) {
    var wrong = 0, locked = false;
    box.innerHTML = '';
    var lines = s.story.map(function (l) { return G.el('div.kd-line', pic({ ic: l.ic }, 'kd-pic-m'), G.el('div', G.el('b', l.en), G.el('span.kd-vi', l.vi))); });
    box.appendChild(G.el('div.kd-story', lines));
    function play() {
      cancelKidVoice();
      stopStory = G.sayList(s.story.map(function (l) { return l.en; }), 'en', 0.85, function (k) { lines.forEach(function (el, j) { el.className = 'kd-line' + (j === k ? ' on' : ''); }); },
        function () { lines.forEach(function (el) { el.className = 'kd-line'; }); stopStory = null; });
    }
    box.appendChild(G.el('div.kd-row', G.el('button.btn.kd-again', { onclick: play }, G.ic3('speaker', 'ic3-s'), 'Nghe truyện')));
    var sq = s.sq, opts = G.shuffle([sq.ok].concat(sq.no));
    box.appendChild(G.el('div.kd-q', G.el('button.kd-qbtn', { 'aria-label': 'Nghe câu hỏi', onclick: function () { cancelKidVoice(); say(sq.q); } }, G.ic3('question', 'ic3-s'), G.el('b', sq.q)), G.el('span.kd-vi', sq.vi)));
    var grid = G.el('div.kd-opts.n3', { 'data-w': sq.ok });
    opts.forEach(function (ic) {
      var b = G.el('button.kd-opt', { 'aria-label': ic, onclick: function () {
        if (locked) return;
        cancelKidVoice();
        if (ic === sq.ok) {
          locked = true; b.className += ' ok'; if (G.sfx) G.sfx('right'); G.pop(b); say(cheer());
          setTimeout(function () { if (gen === G.panelGen) next(); }, 1400);
        } else {
          wrong++; res.sai++; b.className += ' no'; if (G.sfx) G.sfx('wrong');
          setTimeout(function () { b.className = b.className.replace(/ no/g, ''); }, 500);
          if (wrong >= 2) { var hit = grid.children[opts.indexOf(sq.ok)]; if (hit) hit.className += ' hint'; }
        }
      } }, pic({ ic: ic }));
      grid.appendChild(b);
    });
    box.appendChild(grid);
    sayVi('Bé nghe truyện rồi trả lời câu hỏi nhé.');
    sampleTimer = setTimeout(function startStory() {
      if (gen !== G.panelGen) return;
      if (G.voiceBusy && G.voiceBusy()) { sampleTimer = setTimeout(startStory, 150); return; }
      play();
    }, 1300);
  }

  /* ---------- nói chuyện ngoài phố (Chế độ Bé): gặp ai cũng nói được, 4 lượt ngắn ---------- */
  var NOT_THING = { 'be-01': 1, 'be-02': 1, 'be-03': 1, 'be-11': 1, 'be-12': 1 };   // chào hỏi, màu, số, hành động, cảm xúc: không hỏi "What's this?"
  function things() {
    var out = [], seen = {};
    lv1().concat(lv2()).forEach(function (s) {
      if (!st().b[s.id] || NOT_THING[s.id]) return;
      s.words.forEach(function (w) { if (!seen[w.ic] && (s.lv !== 2 || w.a)) { seen[w.ic] = 1; out.push(w); } });
    });
    if (out.length < 3) [lv1()[3], lv1()[5]].forEach(function (s) { if (s) s.words.forEach(function (w) { if (!seen[w.ic]) { seen[w.ic] = 1; out.push(w); } }); });   // chưa học: con vật, trái cây
    return out;
  }
  G.openKidTalk = function (npc) {
    var n = (G.NPCS && G.NPCS[npc]) || { name: 'Cô Luna', img: 'luna_follow.png' }, gen0 = G.panelGen;
    pics(function () {
      if (gen0 !== G.panelGen) return;
      var body = panelOpen('Nói chuyện với ' + n.name), gen = G.panelGen, res = { sai: 0, noi: 0 };
      var ws = G.shuffle(things()), w1 = ws[0], w2 = ws[1], step = 0;
      var nm = n.name.replace(/^(Hiệu trưởng|Chef|Dr\.|Mr\.|Mrs\.|Ms\.|Officer)\s+/, '');
      function face(line, vi) {
        return G.el('div.kd-npc', G.imgEl(n.img, 'kd-npc-img'), G.el('div.kd-bub', G.el('b', line), G.el('span.kd-vi', vi)));
      }
      function turn() {
        if (gen !== G.panelGen) return;
        body.innerHTML = ''; var box = G.el('div.kd-box'); body.appendChild(box); G.viewIn(box);
        var k = step++;
        if (k === 0) {
          var hi = 'Hello! I am ' + nm + '.';
          say(hi);
          speakOne('Hello!', G.el('div.kd-talk', face(hi, 'Xin chào! Mình là ' + nm + '.'), G.el('b.kd-word', 'Hello!'), G.el('span.kd-vi', 'Bé chào lại nhé')), box, res, turn, gen, 1900);
        } else if (k === 1) {
          var ans = w1.a ? fill("It's {a} {w}.", w1) : w1.w;
          say("What's this?");
          speakOne(ans, G.el('div.kd-talk', face("What's this?", 'Đây là cái gì?'), pic(w1, 'kd-pic-big'), G.el('b.kd-word', ans), G.el('span.kd-vi', w1.vi)), box, res, turn, gen, 1700);
        } else if (k === 2) {
          var q = 'Where is the ' + w2.w + '?', opts = G.shuffle(ws.filter(function (x) { return x.ic !== w2.ic && x.w !== w2.w; }).slice(0, 2).concat([w2])), locked = false, wrong = 0;
          box.appendChild(face(q, 'Cái ' + w2.vi + ' ở đâu?'));
          var grid = G.el('div.kd-opts.n3', { 'data-w': w2.w });
          opts.forEach(function (o) {
            var b = G.el('button.kd-opt', { 'aria-label': o.w, onclick: function () {
              if (locked) return;
              if (o.ic === w2.ic) { locked = true; b.className += ' ok'; if (G.sfx) G.sfx('right'); say('Yes! Here it is!'); setTimeout(turn, 1300); }
              else { wrong++; res.sai++; b.className += ' no'; if (G.sfx) G.sfx('wrong'); setTimeout(function () { b.className = b.className.replace(/ no/g, ''); }, 500); say(q); if (wrong >= 2) { var hit = grid.children[opts.indexOf(w2)]; if (hit) hit.className += ' hint'; } }
            } }, pic(o));
            grid.appendChild(b);
          });
          box.appendChild(grid);
          box.appendChild(G.el('button.link.kd-skip', { onclick: function () { say(q); } }, G.ic3('speaker', 'ic3-s'), ' Nghe lại'));
          say(q);
        } else if (k === 3) {
          say('Goodbye! See you!');
          speakOne('Goodbye!', G.el('div.kd-talk', face('Goodbye! See you!', 'Tạm biệt! Hẹn gặp lại!'), G.el('b.kd-word', 'Goodbye!'), G.el('span.kd-vi', 'Bé chào tạm biệt nhé')), box, res, turn, gen, 1900);
        } else {
          G.save(); G.addXp(3);
          if (G.markStudy) G.markStudy();
          if (G.markTask) G.markTask('beNoi');
          if (G.track) G.track('be_noi_pho', { npc: npc });
          body.innerHTML = '';
          body.appendChild(G.el('div.kd-end', G.imgEl(n.img, 'kd-npc-img'), G.el('h2', 'Bé nói chuyện với ' + n.name + ' rồi!'), stars(res.sai ? 2 : 3), G.el('p.small.faint', '+3 XP'),
            G.el('button.btn.seal.big1', { onclick: function () { if (G.closeLesson) G.closeLesson(); } }, 'Đi chơi tiếp ›')));
          G.viewIn(body);
          say(cheer());
        }
      }
      turn();
    });
  };

  /* xong buổi: sao (theo số lần chạm sai), XP, nhiệm vụ hôm nay (đủ số buổi mỗi ngày của kế hoạch), mở buổi sau */
  function finish(s, res) {
    var b = st(), first = !b.b[s.id], sao = res.sai <= 1 ? 3 : res.sai <= 4 ? 2 : 1, L0 = s.lv === 2 ? 2 : 1;
    b.b[s.id] = { sao: Math.max(sao, first ? 0 : b.b[s.id].sao), luc: G.vnNow() };
    var up1 = first && L0 === 1 && allDone(lv1()) && !b.xong, up2 = first && L0 === 2 && allDone(lv2()) && !b.xong2;
    if (up1) b.xong = G.vnNow();
    if (up2) b.xong2 = G.vnNow();
    var d = G.today(); d.beN = (d.beN || 0) + 1;
    G.save();
    G.addXp(first ? (L0 === 2 ? 15 : 10) : 3);
    if (G.markStudy) G.markStudy();
    if (G.markTask && d.beN >= G.kidPerDay()) G.markTask('be');
    if (G.track) G.track('be_buoi', { lv: L0, n: s.n, sao: sao });
    var body = document.getElementById('panel-body'); body.innerHTML = '';
    var nx = G.kidNext(), ks = G.kidStats(L0), more = G.kidPerDay() - d.beN;
    var title = up2 ? 'Bé học xong Bé 2!' : up1 ? 'Bé lên Bé 2!' : 'Bé học xong buổi ' + s.n + '!';
    var note = up2 ? 'Bé đọc được từ và câu ngắn rồi. Sẵn sàng lên Tầng 1 Nền tảng như người lớn!' : up1 ? 'Bé học xong 16 buổi nghe và nói. Bé 2: chữ cái, đọc từ, hỏi đáp và truyện ngắn.' : null;
    body.appendChild(G.el('div.kd-end', G.lottieIc ? G.lottieIc('trophy', 'kd-cup') : G.ic3('trophy', 'kd-cup'),
      G.el('h2', title), stars(sao),
      note ? G.el('p', G.el('b', note)) : G.el('p', s.words.length + ' từ: ' + s.words.map(function (w) { return w.w; }).join(', ') + '.'),
      G.el('p.small.faint', (first ? '+' + (L0 === 2 ? 15 : 10) + ' XP · ' : '+3 XP · '), (L0 === 2 ? 'Bé 2: ' : 'Bé 1: ') + ks.done + '/' + ks.all + ' buổi.' + (more > 0 ? ' Hôm nay còn ' + more + ' buổi nữa theo kế hoạch.' : '')),
      up2 ? G.el('button.btn.seal.big1', { onclick: G.kidToFloor1 }, 'Lên Tầng 1 · Nền tảng ›') : null,
      nx ? G.el('button.btn' + (up2 ? '' : '.seal') + '.big1', { onclick: function () { G.openKidSession(nx.id); } }, (nx.lv === 2 ? 'Bé 2 · ' : '') + 'Buổi ' + nx.n + ': ' + nx.name + ' ›') : null,
      G.el('button.btn' + (nx || up2 ? '' : '.seal'), { onclick: G.openKid }, 'Về Góc của Bé')));
    G.viewIn(body);
    say(cheer());
    if ((first && G.confetti) || up1 || up2) { if (G.confetti) G.confetti(); }
  }
  function endSmall(t, res, task) {
    G.save();
    G.addXp(3);
    if (G.markStudy) G.markStudy();
    if (G.markTask) G.markTask(task);
    var body = document.getElementById('panel-body'); body.innerHTML = '';
    body.appendChild(G.el('div.kd-end', G.ic3('star', 'kd-cup'), G.el('h2', t), stars(res.sai <= 1 ? 3 : res.sai <= 4 ? 2 : 1), G.el('p.small.faint', '+3 XP'),
      G.el('button.btn.seal.big1', { onclick: G.openKid }, 'Về Góc của Bé ›')));
    G.viewIn(body);
    say(cheer());
  }
})();
