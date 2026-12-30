/* Túi đồ: điện thoại trong game (anh Han 30/12/2026: "trong túi có điện thoại, nghe nhạc, email, gọi điện về cho mẹ, như mình sống ngoài").
   Nút điện thoại ở thanh trên ngoài phố mở màn hình điện thoại (kính tối):
   - Nhạc: chọn đài (music.js), dừng / qua bài, âm lượng; mở app nghe nhạc của chính người học (nhạc Việt, bài hát US-UK có lời).
   - Hộp thư: thư tiếng Anh / tiếng Trung theo trình độ (data/phone.js), mở dần theo số buổi đã qua, đọc rồi trả lời 1 câu hỏi hiểu ý (+5 XP lần đầu).
   - Danh bạ: gọi mẹ, bạn bè; cuộc gọi là hội thoại khuôn G.LIFE (nghe, chọn câu đáp, nói thành tiếng, chấm micro, tính nhiệm vụ Nói),
     chỉ nạp vào G.LIFE lúc đang gọi để không thành một nơi trên bản đồ.
   Chế độ Bé chỉ có app Nhạc. */
var G = window.G || (window.G = {});

(function () {
  var wrap = null, scr = null, view = 'home', mailOpen = null, uiT = 0, hooked = false;

  function P() { return G.PHONE || { contacts: {}, calls: {}, mail: [] }; }
  function lang() { return G.lang ? G.lang() : 'en'; }
  function kid() { return !!(G.isKid && G.isKid()); }
  function nm(t) { return String(t).replace(/\{name\}/g, G.playerName ? G.playerName() : ''); }
  function pyOn() { return !(G.S.caiDat && G.S.caiDat.hienPinyin === false); }
  function st() { var s = G.S.thu || (G.S.thu = { doc: {}, hoi: {} }); s.doc = s.doc || {}; s.hoi = s.hoi || {}; return s; }
  /* số buổi đã qua của hồ sơ đang học: thư mở dần theo đó */
  function passedN() { var n = 0, ph = G.S.phong || {}; for (var k in ph) if (ph.hasOwnProperty(k) && (!G.roomPassed || G.roomPassed(k))) n++; return n; }
  function mails() { var n = passedN(), L = lang(); return P().mail.filter(function (m) { return m.lang === L && n >= (m.need || 0); }).reverse(); }
  function unread() { if (kid()) return 0; var s = st(), c = 0; mails().forEach(function (m) { if (!s.doc[m.id]) c++; }); return c; }
  G.phoneUnread = unread;

  function pic(m) {   // ảnh người gửi / người gọi: người dân (npc_*.png) hoặc mặt cô hướng dẫn
    if (m.pic === 'face') return G.imgEl(G.guideImg('face'), 'ph-av');
    var n = m.npc && G.NPCS[m.npc];
    return n && n.img ? G.imgEl(n.img.replace('.png', '_talk.png'), 'ph-av', n.img) : G.el('div.ph-av.ph-av-txt', (m.from || '?').slice(0, 1));
  }
  function head(title, back) {
    return G.el('div.ph-head', back ? G.el('button.ph-back', { 'aria-label': 'Quay lại', onclick: function () { show(back); } }, '‹') : G.el('span.ph-back-sp'),
      G.el('b', title), G.el('span.ph-back-sp'));
  }
  function bar() {
    var t = G.vnNow().slice(11, 16);
    return G.el('div.ph-bar', G.el('b', t), G.el('span', 'ConnectLife'), G.el('span.ph-bat', G.el('i')));
  }

  /* ---------- màn chính ---------- */
  function home() {
    var D = G.vnParts ? G.vnParts() : null, days = ['Chủ nhật', 'Thứ Hai', 'Thứ Ba', 'Thứ Tư', 'Thứ Năm', 'Thứ Sáu', 'Thứ Bảy'];
    var dow = D ? days[new Date(Date.UTC(D.y, D.m - 1, D.d)).getUTCDay()] + ', ' + D.d + '/' + D.m : '';
    var apps = [G.el('button.ph-app', { onclick: function () { show('music'); } }, G.ic3('music'), G.el('span', 'Nhạc'))];
    if (!kid()) {
      var u = unread();
      apps.push(G.el('button.ph-app', { onclick: function () { show('mail'); } }, G.ic3('mail'), u ? G.el('i.ph-badge', String(u)) : null, G.el('span', 'Hộp thư')));
      apps.push(G.el('button.ph-app', { onclick: function () { show('call'); } }, G.ic3('call'), G.el('span', 'Danh bạ')));
    }
    return [G.el('div.ph-clock', G.el('b', G.vnNow().slice(11, 16)), G.el('span', dow)),
      miniPlayer(),
      G.el('div.ph-apps', apps)];
  }
  function miniPlayer() {
    var M = G.musicNow(), S = G.MUSIC_STATIONS[M.station] || G.MUSIC_STATIONS.auto, off = M.station === 'none' || !G.musicOn();
    return G.el('button.ph-mini', { onclick: function () { show('music'); } }, G.ic3(S.ic),
      G.el('span.ph-mini-t', G.el('b', off ? 'Nhạc đang tắt' : M.title || S.n), G.el('small', off ? 'Chạm để chọn đài' : S.n + (M.artist ? ' · ' + M.artist : ''))));
  }

  /* ---------- Nhạc ---------- */
  function stateLine(M) {
    if (!G.musicOn() || M.station === 'none') return 'Đang tắt nhạc, chỉ nghe tiếng phố';
    if (M.paused) return 'Tạm dừng';
    if (M.quiet) return 'Nhạc tự tắt khi bạn học, đọc, nói chuyện';
    if (M.gap) return 'Khoảng lặng giữa hai bài · ' + M.gap + ' giây';
    return M.playing ? 'Đang phát' : 'Đang tải bài…';
  }
  function music() {
    var M = G.musicNow(), ST = G.MUSIC_STATIONS, S = ST[M.station] || ST.auto, off = M.station === 'none' || !G.musicOn();
    var vol = G.el('input.ph-vol', { type: 'range', min: '0', max: '100', value: String(Math.round(G.musicVolume() * 100)), 'aria-label': 'Âm lượng nhạc' });
    vol.addEventListener('input', function () { G.musicVolume(vol.value / 100); });
    var now = G.el('div.ph-now', G.el('div.ph-now-ic', G.ic3(S.ic)),
      G.el('div.ph-now-t', G.el('b', off ? 'Nhạc đang tắt' : M.title || S.n), G.el('span', off ? S.d : S.n + (M.artist ? ' · ' + M.artist + (M.lic ? ' (' + M.lic + ')' : '') : '')),
        G.el('small.ph-state#ph-state', stateLine(M))),
      G.el('div.ph-ctl',
        G.el('button.ph-play', { 'aria-label': M.paused || off ? 'Phát' : 'Tạm dừng', onclick: function () {
          if (off) { G.musicSetStation(M.station === 'none' ? 'auto' : M.station); if (!G.musicOn()) G.setMusic(true); } else G.musicToggle();
          show('music');
        } }, G.ic3(M.paused || off ? 'play' : 'pause')),
        G.el('button.ph-next', { 'aria-label': 'Bài tiếp', disabled: off ? 'disabled' : null, onclick: function () { G.musicNext(); show('music'); } }, '›|')),
      G.el('label.ph-vol-row', G.el('span', 'Âm lượng'), vol));
    var list = G.el('div.ph-st', Object.keys(ST).map(function (k) {
      var on = (M.station === k) && !(k !== 'none' && !G.musicOn());
      return G.el('button.ph-st-row' + (on ? '.on' : ''), { 'aria-pressed': on ? 'true' : 'false', onclick: function () { G.musicSetStation(k); show('music'); } },
        G.ic3(ST[k].ic), G.el('span', G.el('b', ST[k].n), G.el('small', ST[k].d + (ST[k].t ? ' · ' + ST[k].t.length + ' bài' : ''))), on ? G.el('i.ph-on', '✓') : null);
    }));
    var ext = P().ext || [];
    var out = G.el('div.ph-ext', G.el('b', 'Nghe bằng app nhạc của bạn'),
      G.el('small', 'Nhạc Việt, bài hát US-UK có lời: mở app nhạc trên máy (Spotify, YouTube Music, Zing MP3). Nghe bài hát tiếng Anh có lời lúc rảnh giúp quen tai, nhưng đừng mở lúc đang học bài.'),
      G.el('div.ph-ext-row', ext.map(function (e) {
        return G.el('button.ph-chip', { onclick: function () { window.open(e.url + encodeURIComponent(lang() === 'zh' ? e.qzh : e.q), '_blank'); } }, e.name);
      })));
    return [head('Nhạc', 'home'), now, G.el('div.ph-sec', 'Đài nhạc'), list, out];
  }

  /* ---------- Hộp thư ---------- */
  function mailList() {
    var ms = mails(), s = st();
    if (!ms.length) return [head('Hộp thư', 'home'), G.el('div.ph-empty', 'Chưa có thư. Học xong buổi đầu tiên là có thư mới.')];
    return [head('Hộp thư', 'home'), G.el('div.ph-mails', ms.map(function (m) {
      return G.el('button.ph-mail' + (s.doc[m.id] ? '' : '.new'), { onclick: function () { mailOpen = m; show('read'); } }, pic(m),
        G.el('span', G.el('b', m.from), G.el('span', nm(m.subj)), m.subjPy && pyOn() ? G.el('small.py', m.subjPy) : null), s.doc[m.id] ? null : G.el('i.ph-dot'));
    })), G.el('small.ph-note', 'Thư mới đến khi bạn học thêm buổi. Đọc rồi trả lời câu hỏi để luyện đọc hiểu.')];
  }
  function mailRead() {
    var m = mailOpen, s = st(); if (!m) return mailList();
    if (!s.doc[m.id]) { s.doc[m.id] = G.vnNow(); G.save(); updateDot(); }
    var showVi = false, viBox = G.el('div.ph-vi', m.vi.map(function (x) { return G.el('p', nm(x)); }));
    viBox.style.display = 'none';
    var body = G.el('div.ph-body', m.body.map(function (x, i) {
      return G.el('p', G.el('span', nm(x)), m.py && pyOn() ? G.el('small.py', nm(m.py[i] || '')) : null);
    }));
    var tg = G.el('button.ph-chip', { 'aria-pressed': 'false', onclick: function () {
      showVi = !showVi; viBox.style.display = showVi ? '' : 'none'; tg.setAttribute('aria-pressed', showVi ? 'true' : 'false'); tg.textContent = showVi ? 'Ẩn nghĩa tiếng Việt' : 'Xem nghĩa tiếng Việt';
    } }, 'Xem nghĩa tiếng Việt');
    var q = m.q, qBox = G.el('div.ph-q', G.el('b', q.q));
    var done = !!s.hoi[m.id];
    qBox.appendChild(G.el('div.ph-opts', q.o.map(function (o, i) {
      var b = G.el('button.opt' + (done && i === q.a ? '.ok' : ''), { onclick: function () {
        if (done) return;
        if (i === q.a) {
          done = true; b.className = 'opt ok'; G.sfx('right');
          if (!s.hoi[m.id]) { s.hoi[m.id] = G.vnNow(); G.addXp(5); G.toast('✓ Hiểu đúng ý thư · +5 XP'); }
          G.save();
        } else { b.className = 'opt no'; G.sfx('wrong'); }
      } }, o);
      return b;
    })));
    return [head(m.from, 'mail'), G.el('div.ph-mhead', pic(m), G.el('span', G.el('b', nm(m.subj)), m.subjPy && pyOn() ? G.el('small.py', m.subjPy) : null, G.el('small', 'Từ: ' + m.from))),
      body, tg, viBox, qBox];
  }

  /* ---------- Danh bạ, gọi điện ---------- */
  function contacts() {
    var cs = (P().contacts || {})[lang()] || [];
    return [head('Danh bạ', 'home'), G.el('div.ph-mails', cs.map(function (c) {
      var C = P().calls[c.call];
      return G.el('div.ph-con', pic({ npc: C.npc, from: c.name }), G.el('span', G.el('b', c.name), G.el('small', c.vi + ' · ' + C.talks.length + ' cuộc gọi luyện nói')),
        G.el('button.ph-callbtn', { 'aria-label': 'Gọi ' + c.name, onclick: function () { dial(c); } }, G.ic3('call')));
    })), G.el('small.ph-note', 'Gọi điện là luyện nói thật: nghe người kia, chọn câu đáp rồi nói vào micro. Xong một cuộc gọi tính nhiệm vụ Nói chuyện hôm nay.')];
  }
  /* tiếng chờ máy: đúng tín hiệu điện thoại thật ở Mỹ (hai tần số 440 + 480 Hz, đổ 2 giây) */
  function ringback(t0) {
    var a = G.audioReady && G.audioReady(); if (!a || (G.S.caiDat && G.S.caiDat.amThanh === false)) return;
    try {
      var g = a.createGain(), t = a.currentTime + (t0 || 0);
      g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.05, t + 0.04);
      g.gain.setValueAtTime(0.05, t + 1.9); g.gain.exponentialRampToValueAtTime(0.0001, t + 2);
      g.connect(a.destination);
      [440, 480].forEach(function (f) { var o = a.createOscillator(); o.frequency.value = f; o.connect(g); o.start(t); o.stop(t + 2.05); });
    } catch (e) { /* bỏ qua */ }
  }
  var dialT = null;
  function dial(c) {
    var C = P().calls[c.call];
    scr.innerHTML = '';
    var cancel = G.el('button.ph-hang', { 'aria-label': 'Huỷ cuộc gọi', onclick: function () { clearTimeout(dialT); show('call'); } }, G.ic3('call'));
    scr.appendChild(G.el('div.ph-dial', pic({ npc: C.npc, from: c.name }), G.el('b', c.name), G.el('span.ph-dial-st', 'Đang gọi…'), cancel));
    ringback(0.15);
    dialT = setTimeout(function () { startCall(c.call); }, 2600);
  }
  function hookClose() {
    if (hooked) return; hooked = true;
    var prev = G.onPanelClose;
    G.onPanelClose = function () {
      if (G._phoneCall) { delete G.LIFE[G._phoneCall]; G._phoneCall = null; }
      if (prev) return prev.apply(this, arguments);
    };
  }
  function startCall(id) {
    var C = P().calls[id]; if (!C) return;
    if (!G.NPCS.mama) G.NPCS.mama = { img: 'npc_mom.png', name: '妈妈', vi: 'Mẹ', role: 'Mẹ của bạn' };
    G.OK_VI = G.OK_VI || {}; G.ZH_OKPY = G.ZH_OKPY || {};
    C.talks.forEach(function (t) { t.turns.forEach(function (u) { if (u.okVi) G.OK_VI[u.ok] = u.okVi; if (u.okPy) G.ZH_OKPY[u.ok] = u.okPy; }); });
    hookClose();
    // nói tự do bằng AI trong cuộc gọi: báo cho AI đây là cuộc gọi điện thoại, không phải một nơi trong phố
    if (!C.aiPlace) C.aiPlace = 'a phone call (the learner is calling you from town)';   // máy chủ cắt ở 80 ký tự
    G.LIFE[id] = C; G._phoneCall = id;
    G.closePhone();
    G.openLife(id);
  }
  G.phoneCall = startCall;

  /* ---------- khung điện thoại ---------- */
  function show(v) {
    view = v || 'home';
    if (!wrap) return;
    scr.innerHTML = '';
    var parts = view === 'music' ? music() : view === 'mail' ? mailList() : view === 'read' ? mailRead() : view === 'call' ? contacts() : home();
    scr.appendChild(bar());
    parts.forEach(function (x) { if (x) scr.appendChild(x); });
    scr.scrollTop = 0;
    if (G.viewIn) G.viewIn(scr);
  }
  G.openPhone = function (v) {
    if (!wrap) {
      scr = G.el('div.ph-screen');
      wrap = G.el('div.ph-wrap', { role: 'dialog', 'aria-label': 'Điện thoại', onclick: function (e) { if (e.target === wrap) G.closePhone(); } },
        G.el('div.ph-dev', scr, G.el('button.ph-homebar', { 'aria-label': 'Cất điện thoại', onclick: function () { G.closePhone(); } }, G.el('i'), G.el('span', 'Cất điện thoại'))));
      document.body.appendChild(wrap);
    }
    wrap.style.display = 'flex';
    G.sfx('tap');
    show(v || 'home');
    clearInterval(uiT);
    uiT = setInterval(function () {   // chỉ đổi dòng trạng thái nhạc (khoảng lặng, đang tải), không vẽ lại cả màn (đang kéo âm lượng vẫn yên)
      var e = view === 'music' && scr.querySelector('.ph-state'); if (e) e.textContent = stateLine(G.musicNow());
    }, 1000);
  };
  G.closePhone = function () { if (wrap) wrap.style.display = 'none'; clearInterval(uiT); clearTimeout(dialT); updateDot(); };
  G.phoneOpen = function () { return !!(wrap && wrap.style.display !== 'none'); };
  G._musicUi = function () { if (G.phoneOpen() && view === 'music') { var y = scr.scrollTop; show('music'); scr.scrollTop = y; } };

  /* chấm đỏ trên nút điện thoại: có thư mới */
  function updateDot() {
    var d = document.getElementById('hud-phone-dot'); if (!d || !G.S) return;
    var u = 0; try { u = unread(); } catch (e) { u = 0; }
    d.style.display = u ? '' : 'none'; d.textContent = u ? String(u) : '';
  }
  G.phoneDot = updateDot;
  var btn = document.getElementById('hud-phone');
  if (btn) btn.onclick = function () { G.openPhone(); };
  setInterval(updateDot, 4000);
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && G.phoneOpen()) G.closePhone(); });
})();
