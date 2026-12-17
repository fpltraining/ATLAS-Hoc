/* Góc của Bé: tiếng Anh cho trẻ 4–7 tuổi, chưa cần biết đọc (anh Han 17/12/2026: "trẻ 5, 6 tuổi vào là học luôn được").
   Dữ liệu: data/kid_en_index.js (16 buổi × 8–10 từ, nạp cùng game) và data/kid_en.js (hình Fluent Emoji Flat, tải khi mở).
   Mỗi buổi 4 bước, chỉ cần nghe và chạm, không cần đọc chữ:
     1. Xem và nghe: hình to, máy đọc từ, chạm hình để nghe lại.
     2. Nghe và chạm: nghe từ, chạm đúng hình (3 hình ở 4 buổi đầu, sau đó 4 hình).
     3. Bé nói: nhìn hình nói theo. Có micro thì máy nghe, chấm nhẹ tay (trẻ nhỏ máy nghe chưa chuẩn): nói gần đúng hoặc
        sau 2 lần thử vẫn khen và đi tiếp, bé không bao giờ bị kẹt. Không có micro thì bố mẹ bấm "Bé nói rồi".
     4. Câu nói mẫu của buổi (It's a cat., I like apples.…): nghe rồi nói theo như bước 3.
   Tiến độ: G.S.be = { on, luc, b: { 'be-01': { sao, luc } }, tu: { cat: { ok, sai, luc } }, xong }.
   Chế độ Bé (G.isKid): nhiệm vụ hôm nay là 3 việc của bé (daily.js), Sảnh hiện Góc của Bé thay các phần của người lớn.
   Học xong 16 buổi: bé lên Tầng 1 Nền tảng khi đã đọc được chữ (bố mẹ tắt Chế độ Bé trong Cài đặt). */
var G = window.G || (window.G = {});

(function () {
  var K = function () { return G.KID_EN || { sessions: [] }; };
  G.isKid = function () { return !!(G.S && G.S.be && G.S.be.on) && (!G.lang || G.lang() !== 'zh'); };
  function st() { var b = G.S.be || (G.S.be = {}); b.b = b.b || {}; b.tu = b.tu || {}; return b; }
  /* bật / tắt Chế độ Bé; bật lần đầu thì ghi giờ (giờ Việt Nam) */
  G.setKid = function (on) { var b = st(); b.on = on ? 1 : 0; if (on && !b.luc) b.luc = G.vnNow(); G.save(); };
  G.kidSessions = function () { return K().sessions; };
  G.kidDone = function (id) { return !!st().b[id]; };
  G.kidStats = function () { var s = K().sessions, n = 0; for (var i = 0; i < s.length; i++) if (st().b[s[i].id]) n++; return { done: n, all: s.length }; };
  /* buổi tiếp theo: buổi đầu tiên chưa học; học hết rồi thì null */
  G.kidNext = function () { var s = K().sessions; for (var i = 0; i < s.length; i++) if (!st().b[s[i].id]) return s[i]; return null; };
  function byId(id) { var s = K().sessions; for (var i = 0; i < s.length; i++) if (s[i].id === id) return s[i]; return null; }
  /* buổi mở lần lượt: buổi 1 luôn mở, buổi sau mở khi đã học buổi trước */
  function open(s) { return s.n === 1 || !!st().b[K().sessions[s.n - 2].id]; }
  /* các từ bé đã học (ở buổi đã qua) */
  G.kidLearned = function () {
    var out = [];
    K().sessions.forEach(function (s) { if (st().b[s.id]) s.words.forEach(function (w) { out.push(w); }); });
    return out;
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
  function say(t) { G.say(t, 'en', G.S.caiDat && G.S.caiDat.tocDo > 1 ? 1 : 0.85); }   // trẻ nhỏ: chậm hơn một chút, không bao giờ nhanh
  /* lời dặn tiếng Việt cho bé: chỉ đọc khi máy có giọng tiếng Việt (iPhone, iPad có sẵn), không thì chỉ hiện chữ cho bố mẹ */
  function viVoice() {
    try { var vs = window.speechSynthesis ? speechSynthesis.getVoices() : []; for (var i = 0; i < vs.length; i++) if (/^vi/i.test(vs[i].lang || '')) return true; } catch (e) { /* bỏ qua */ }
    return false;
  }
  function sayVi(t) { if (viVoice()) G.say(t, 'vi'); }
  var CHEER = ['Great job!', 'Well done!', 'Super!', 'Good job!', 'Yes! You did it!'];
  function cheer() { return CHEER[Math.floor(Math.random() * CHEER.length)]; }

  function panelOpen(title) {
    var panel = document.getElementById('panel'); panel.className = 'panel open kid-panel';
    G.setTitle(title);
    var pb = document.getElementById('panel-py'); if (pb) pb.style.display = 'none';
    var body = document.getElementById('panel-body'); body.innerHTML = ''; body.scrollTop = 0;
    G.viewIn(body);
    return body;
  }
  function stars(n, all) { var a = []; for (var i = 0; i < (all || 3); i++) a.push(G.el('i.kd-star' + (i < n ? '.on' : ''), G.ic3('star'))); return G.el('span.kd-stars', a); }

  /* ---------- Góc của Bé: buổi tiếp theo (một nút cam), 16 buổi, trò ôn ---------- */
  G.openKid = function () {
    var gen = G.panelGen;
    pics(function () {
      if (gen !== G.panelGen) return;
      var body = panelOpen('Góc của Bé'), nx = G.kidNext(), ks = G.kidStats(), learned = G.kidLearned().length;
      body.appendChild(G.el('div.kd-hello', G.imgEl('kai_follow.png', 'kd-kai'),
        G.el('div', G.el('b', nx ? (ks.done ? 'Học tiếp nào!' : 'Chào bé! Mình là Kai.') : 'Bé học xong cả ' + ks.all + ' buổi rồi!'),
          G.el('span', nx ? 'Nghe, chạm hình, rồi nói theo. Không cần biết đọc.' : 'Chơi trò ôn hình và nói hằng ngày để nhớ lâu nhé.'))));
      if (nx) body.appendChild(G.el('button.big.bic.seal.kd-go', { onclick: function () { G.openKidSession(nx.id); } },
        G.bigIc(nx.ic, 'Buổi ' + nx.n + ': ' + nx.name), G.el('span', nx.words.length + ' từ mới và câu “' + nx.say + '” · khoảng 10 phút')));
      if (learned >= 4) body.appendChild(G.el('div.out-row',
        G.el('button.big.bic', { onclick: G.openKidReview }, G.bigIc('repeat', 'Trò chơi ôn hình'), G.el('span', 'Nghe và chạm đúng hình · ' + learned + ' từ đã học')),
        G.el('button.big.bic', { onclick: G.openKidSpeak }, G.bigIc('mic', 'Bé nói'), G.el('span', 'Nhìn hình nói 5 từ đã học'))));
      body.appendChild(G.el('h2.sec', 'Lộ trình của bé · ' + ks.done + '/' + ks.all + ' buổi'));
      body.appendChild(G.el('div.kd-grid', K().sessions.map(function (s) {
        var r = st().b[s.id], ok = open(s);
        return G.el('button.kd-ses' + (r ? '.done' : '') + (ok ? '' : '.lock') + (nx && nx.id === s.id ? '.next' : ''),
          { onclick: function () { if (ok) G.openKidSession(s.id); else G.toast('Học xong buổi ' + (s.n - 1) + ' thì mở buổi này nhé.'); } },
          pic(s.words[0], 'kd-pic-s'), G.el('b', s.n + '. ' + s.name), r ? stars(r.sao) : G.el('span.small.faint', ok ? 'Chưa học' : 'Chưa mở'));
      })));
      body.appendChild(G.el('div.kd-parent', G.el('b', G.ic3('people', 'ic3-s'), ' Dành cho bố mẹ'),
        G.el('span', 'Ngồi cùng bé 10–15 phút mỗi ngày. Mỗi buổi bé xem và nghe từ, nghe rồi chạm hình, nói theo, nói câu mẫu. Bé nói chưa rõ vẫn được khen và đi tiếp, đừng ép đúng. Học xong 16 buổi và bé đã đọc được chữ thì tắt Chế độ Bé (Sảnh → Cài đặt) để lên Tầng 1 Nền tảng.')));
      G.enter(body.querySelectorAll('.kd-ses'), { gap: 30, y: 8, dur: 300 });
    });
  };

  /* ---------- một buổi: 4 bước ---------- */
  G.openKidSession = function (id) {
    var s = byId(id); if (!s) return;
    var gen = G.panelGen;
    pics(function () { if (gen === G.panelGen) run(s, ['xem', 'cham', 'noi', 'cau'], function (res) { finish(s, res); }); });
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
    var body = panelOpen(s.name), gen = G.panelGen;
    var NAMES = { xem: 'Xem và nghe', cham: 'Nghe và chạm', noi: 'Bé nói', cau: 'Câu nói của buổi' };
    function next() {
      if (gen !== G.panelGen) return;
      if (si >= steps.length) { done(res); return; }
      var k = steps[si++];
      body.innerHTML = ''; body.scrollTop = 0;
      if (steps.length > 1) body.appendChild(G.el('div.kd-steps', steps.map(function (x, i) { return G.el('span' + (i < si - 1 ? '.done' : i === si - 1 ? '.on' : ''), NAMES[x]); })));
      var box = G.el('div.kd-box'); body.appendChild(box); G.viewIn(box);
      ({ xem: stepXem, cham: stepCham, noi: stepNoi, cau: stepCau })[k](s, box, res, next, gen);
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
      setTimeout(function () { if (gen === G.panelGen) say(w.w); }, i ? 250 : 1600);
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
            setTimeout(function () { i++; if (i < order.length) round(); else next(); }, 1100);
          } else {
            wrong++; res.sai++; b.className += ' no'; if (G.sfx) G.sfx('wrong');
            setTimeout(function () { b.className = b.className.replace(/ no/g, ''); }, 500);
            if (wrong >= 2) { var hit = grid.children[opts.indexOf(w)]; if (hit) hit.className += ' hint'; }   // sai 2 lần: hình đúng sáng lên
            setTimeout(function () { say(w.w); }, 350);
          }
        } }, pic(o));
        grid.appendChild(b);
      });
      box.appendChild(grid);
      box.appendChild(G.el('div.kd-dots', order.map(function (x, k) { return G.el('i' + (k < i ? '.on' : k === i ? '.cur' : '')); })));
      G.enter(grid.children, { gap: 50, y: 10, dur: 260 });
      setTimeout(function () { if (gen === G.panelGen) say(w.w); }, i ? 300 : 1900);
    }
    round();
  }

  /* bé nói một câu: micro chấm nhẹ tay; không micro thì bố mẹ bấm "Bé nói rồi" */
  function speakOne(text, top, box, res, onDone, gen) {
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
    setTimeout(function () { if (gen === G.panelGen) say(text); }, 400);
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
    setTimeout(function () { speakOne(s.say, top, box, res, next, gen); }, 1300);
  }

  /* xong buổi: sao (theo số lần chạm sai), XP, nhiệm vụ hôm nay, mở buổi sau */
  function finish(s, res) {
    var b = st(), first = !b.b[s.id], sao = res.sai <= 1 ? 3 : res.sai <= 4 ? 2 : 1;
    b.b[s.id] = { sao: Math.max(sao, first ? 0 : b.b[s.id].sao), luc: G.vnNow() };
    var ks = G.kidStats();
    if (ks.done >= ks.all && !b.xong) b.xong = G.vnNow();
    G.save();
    G.addXp(first ? 10 : 3);
    if (G.markStudy) G.markStudy();
    if (G.markTask) G.markTask('be');
    if (G.track) G.track('be_buoi', { n: s.n, sao: sao });
    var body = document.getElementById('panel-body'); body.innerHTML = '';
    var nx = G.kidNext();
    body.appendChild(G.el('div.kd-end', G.lottieIc ? G.lottieIc('trophy', 'kd-cup') : G.ic3('trophy', 'kd-cup'),
      G.el('h2', 'Bé học xong buổi ' + s.n + '!'), stars(sao),
      G.el('p', s.words.length + ' từ mới: ' + s.words.map(function (w) { return w.w; }).join(', ') + '.'),
      G.el('p.small.faint', first ? '+10 XP · ' : '+3 XP · ', 'Bé đã học ' + ks.done + '/' + ks.all + ' buổi.'),
      nx ? G.el('button.btn.seal.big1', { onclick: function () { G.openKidSession(nx.id); } }, 'Học buổi ' + nx.n + ': ' + nx.name + ' ›') : G.el('p', G.el('b', 'Bé học xong cả Góc của Bé rồi! Mỗi ngày chơi trò ôn hình và nói để nhớ lâu nhé.')),
      G.el('button.btn' + (nx ? '' : '.seal'), { onclick: G.openKid }, 'Về Góc của Bé')));
    G.viewIn(body);
    say(cheer());
    if (first && G.confetti) G.confetti();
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
