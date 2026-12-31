/* Ngôi nhà chung: màn hình chính dạng trang. Đầu trang, lưới thẻ thành phố (Đang mở / Sắp ra mắt),
   hồ sơ, sao lưu. Bấm thẻ thành phố đang mở để vào bản đồ. */
var G = window.G || (window.G = {});

(function () {
  /* chỉ làm tiếng Anh (anh Han chốt 20/11/2026): các thành phố khác ẩn hẳn, dữ liệu tiến độ cũ vẫn giữ */
  /* 24/11/2026: thêm Trường Lạc trấn (tiếng Trung), hồ sơ tiến độ riêng (save.js G.setLang); bản đồ 3D mở khi có hình */
  var CITIES = [
    { id: 'en', name: 'Brightford', lang: 'Tiếng Anh · thành phố Mỹ', card: 'card_city_en.webp', state: 'open', scene: 'city_en' },
    { id: 'zh', name: 'Trường Lạc trấn', lang: 'Tiếng Trung · 长乐镇', card: 'card_city_zh.webp', state: 'open', scene: 'city_zh' }
  ];
  /* chọn thành phố = chọn thứ tiếng đang học: đổi hồ sơ (XP, chuỗi, rank, bài học riêng) rồi vẽ lại Sảnh */
  function citySwitch() {
    var cur = G.lang ? G.lang() : 'en';
    return G.el('div.city-sw', { role: 'group', 'aria-label': 'Chọn thành phố và thứ tiếng' }, CITIES.map(function (c) {
      var on = c.id === cur;
      return G.el('button.city-chip' + (on ? '.on' : ''), { 'aria-pressed': on ? 'true' : 'false', onclick: function () {
        if (on || !G.setLang) return;
        G.setLang(c.id); G._lobbyTab = 'home';
        if (c.id === 'zh' && G.zhLoadDict) G.zhLoadDict();
        G.goLobby();
        if (!G.S.dauVao && G.openStartLang) G.openStartLang(c.id, function () { G.goLobby(); });   // thứ tiếng mới chưa đo trình độ: hỏi mới bắt đầu hay đo
      } }, G.el('b', c.name), G.el('span', c.lang));
    }));
  }

  function rooms(doors) {
    var done = 0, stars = 0;
    for (var i = 0; i < doors.length; i++) { var id = doors[i].room, p = G.S.phong[id]; if (G.roomPassed(id)) { done++; stars += p ? p.sao : 0; } }
    return { done: done, stars: stars, all: doors.length };
  }
  function lastCity() { return 'en'; }
  function enRooms() { return rooms(G.EN_HALL_DOORS); }
  function foundDone() { var n = 0; for (var i = 1; i <= 30; i++) if (G.roomPassed('en-n-' + (i < 10 ? '0' : '') + i)) n++; return n; }

  /* ---------- Ước tính thời gian: kéo phút mỗi ngày, ngày mỗi tuần → còn bao nhiêu giờ, khi nào có từng chứng chỉ ---------- */
  function floorProgress(n) { var c = floorCount(n); return c.all ? c.k / c.all : 0; }   // phần đã học của một tầng (0 … 1)
  function floorCount(n) {
    var i, k = 0, all = 0;
    if (n === 1) { for (i = 1; i <= 30; i++) { all++; if (G.roomPassed('en-n-' + (i < 10 ? '0' : '') + i)) k++; } }
    else if (n === 2) { for (i = 0; i < G.EN_HALL_DOORS.length; i++) { var r2 = G.ROOMS[G.EN_HALL_DOORS[i].room], ids = r2 && r2.group ? r2.group : [G.EN_HALL_DOORS[i].room]; for (var j = 0; j < ids.length; j++) { all++; if (G.roomPassed(ids[j]) || (r2 && r2.group && G.roomPassed(r2.id) && j === 0)) k++; } } }   // phòng A1 = 4 buổi, cộng thi A1
    else if (n === 3 || n === 4) { var pre = n === 3 ? 'en-a2-' : 'en-b1-'; for (i = 1; i <= 24; i++) { all++; if (G.roomPassed(pre + (i < 10 ? '0' : '') + i)) k++; } }
    return { k: k, all: all };
  }
  /* "Bắt đầu từ đây": một việc nên làm ngay bây giờ (đầu vào → nhiệm vụ hôm nay theo thứ tự → rương → đi dạo) */
  /* Chế độ Bé: việc tiếp theo trong 3 việc của bé, rồi rương, rồi Góc của Bé */
  function kidHere() {
    var d = G.today(), p = G.dayProgress(), Q = G.QUESTS || [];
    for (var j = 0; j < Q.length; j++) if (!d.viec[Q[j].id]) {
      var q = Q[j];
      return { ic: q.ic3, k: 'Việc ' + (p.done + 1) + '/' + p.all, t: q.name, s: G.questHint(q.id) + ' · khoảng ' + q.min + ' phút', go: function () { G.questAct(q.id); }, b: 'Học ngay' };
    }
    if (!d.ruong && G.claimChest) return { ic: 'gift', t: 'Mở rương hôm nay', s: '+30 XP vì bé xong cả ' + p.all + ' việc', go: function () { G.claimChest(); G.goLobby(); }, b: 'Mở rương' };
    return { ic: 'star', t: 'Bé xong việc hôm nay rồi!', s: 'Chơi thêm ở Góc của Bé hoặc vào Brightford chào cô Luna.', go: G.openKid, b: 'Góc của Bé' };
  }
  /* Sảnh của bé: Góc của Bé (buổi tiếp theo, 16 buổi), thống kê */
  function kidHome(el) {
    var ks = G.kidStats(), nx = G.kidNext(), L = G.kidLevel();
    el.appendChild(G.el('h2.sec', 'Góc của Bé'));
    el.appendChild(G.el('button.big.bic.pl-lobby', { onclick: G.openKid }, G.bigIc('child', 'Góc của Bé · ' + (L === 3 ? 'xong Bé 2' : G.kidLvName() + ' · ' + ks.done + '/' + ks.all + ' buổi')),
      G.el('span', nx ? 'Tiếp: ' + (nx.lv === 2 ? 'Bé 2 · ' : '') + 'Buổi ' + nx.n + ' · ' + nx.name : 'Bé xong Bé 2 · sẵn sàng lên Tầng 1 Nền tảng')));
    if (L === 3) el.appendChild(G.el('button.btn.seal', { onclick: G.kidToFloor1 }, 'Lên Tầng 1 · Nền tảng ›'));
    if (G.kidPlanCard) el.appendChild(G.kidPlanCard());
    el.appendChild(G.el('p.small.faint', 'Bé 1 (4–7 tuổi): nghe, chạm hình, nói theo. Bé 2 (6–9 tuổi): chữ cái, đọc từ, truyện ngắn, là cầu nối lên Tầng 1. Bé cũng vào được Brightford: vào trường học buổi tiếp theo, gặp ai cũng nói chuyện được.'));
    el.appendChild(G.el('h2.sec', 'Thống kê'));
    if (G.studyChart) el.appendChild(G.studyChart());
  }
  function startHere() {
    if (G.isKid && G.isKid()) return kidHere();
    var dv = G.S.dauVao, place = function () { G.openPlacement(function () { G.goLobby(); }, { canSkip: true }); };
    if (G.openPlacement && !dv) return { ic: 'school', t: 'Tới trường làm bài xếp lớp', s: 'Cô Luna dẫn đường ở Brightford · bài tự điều chỉnh 4–15 phút, xếp bạn vào lớp vừa sức', go: function () { G.goCity('en'); }, b: 'Vào Brightford' };
    // bài đầu vào bản cũ (chưa có ban): chỉ nhắc ở thẻ Trình độ trong tab Hồ sơ, không chen làm việc tiếp theo mỗi ngày (anh Han 18/12/2026)
    var d = G.today(), p = G.dayProgress(), Q = G.QUESTS || [], order = ['bai', 'tu', 'on', 'doc', 'noi'];
    // đã học xong buổi đầu bằng kết quả nhanh: mời làm bài đầy đủ một lần
    if (G.openPlacement && dv.nhanh && !dv.tuChon && d.viec.bai) return { ic: 'target', t: 'Làm bài đầu vào đầy đủ', s: 'Nghe, Đọc, Giao tiếp, Nói · 12–15 phút · xếp tầng chính xác hơn, giỏi thì lên thẳng Tầng 4', go: place, b: 'Làm bài' };
    for (var i = 0; i < order.length; i++) {
      if (d.viec[order[i]]) continue;
      for (var j = 0; j < Q.length; j++) if (Q[j].id === order[i]) {
        var q = Q[j];
        return { ic: q.ic3, k: 'Nhiệm vụ ' + (p.done + 1) + '/' + p.all, t: q.name, s: G.questHint(q.id) + ' · khoảng ' + q.min + ' phút', go: function () { G.questAct(q.id); }, b: 'Làm ngay' };
      }
    }
    if (!d.ruong && G.claimChest) return { ic: 'gift', t: 'Mở rương hôm nay', s: '+30 XP vì xong cả ' + p.all + ' nhiệm vụ', go: function () { G.claimChest(); G.goLobby(); }, b: 'Mở rương' };
    return { ic: 'rocket', t: 'Xong hết nhiệm vụ hôm nay', s: 'Vào Brightford đi dạo, nói chuyện thêm. Học thêm là vượt tiến độ.', go: function () { G.goCity('en'); }, b: 'Vào Brightford' };
  }
  function remainHours() {   // giờ còn lại tới từng bước (cộng dồn)
    var cur = G.enFloorNow(), certs = (G.S.totNghiep && G.S.totNghiep.en) || {}, sum = 0, out = [];
    G.ROADMAP_EN.forEach(function (st) {
      var h = st.hours || 0;
      if (!st.final) {
        if (certs[st.key] || st.floor < cur) h = 0; else if (st.floor === cur) h = h * (1 - floorProgress(st.floor) * 0.85);
        // từ theo chủ đề của tầng (2 phút / từ chưa học), tầng đã qua coi như đã biết
        if (G.topicHours && st.floor >= cur && !certs[st.key]) h += G.topicHours(st.floor).left;
      }
      else if (G.S.totNghiepCL) h = 0;
      sum += h; out.push({ st: st, left: h, cum: sum });
    });
    return out;
  }
  function monthOf(days) { var p = G.vnParts(Date.now() + days * 86400000); return 'tháng ' + p.m + '/' + p.y; }
  function span(days) { var m = days / 30.4; return m < 1.5 ? Math.max(1, Math.round(days / 7)) + ' tuần' : m < 24 ? Math.round(m) + ' tháng' : (Math.round(m / 12 * 10) / 10 + ' năm').replace('.', ','); }
  /* dự kiến từng bước lộ trình với số phút / ngày, ngày / tuần (dùng cả ở kết quả đầu vào, thẻ mục tiêu) */
  G.etaPlan = function (mins, dpw) {
    var perWeek = mins * dpw / 60;
    return remainHours().map(function (r) { var d = r.cum / perWeek * 7; return { name: r.st.name, left: r.left, cum: r.cum, month: monthOf(d), span: span(d) }; });
  };
  /* lộ trình nói thật: bài có sẵn trong app bao nhiêu giờ (G.CONTENT_EN, đếm từ nội dung) so với số giờ cần để vững cấp */
  function contentLine(st) {
    var c = G.CONTENT_EN && G.CONTENT_EN[st.floor]; if (!c || !st.hours) return null;
    var tp = G.topicHours ? Math.round(G.topicHours(st.floor).all) : 0, inApp = c.h + tp, more = Math.max(0, st.hours + tp - inApp);
    var parts = [c.buoi + ' buổi'];
    if (c.chuong) parts.push(c.chuong + ' chương truyện');
    if (c.hoiThoai) parts.push(c.hoiThoai + ' hội thoại');
    return G.el('div.small.road-hrs', G.el('b', 'Bài có sẵn: khoảng ' + inApp + ' giờ'), ' (' + parts.join(', ') + (tp ? ', từ chủ đề' : '') + ')',
      more ? ' · để vững cấp cần thêm khoảng ' + more + ' giờ luyện: nói ngoài phố, đọc và nghe lại truyện, ôn câu.' : '');
  }
  /* lộ trình: tầng này gồm những chủ đề từ nào, đã học bao nhiêu từ */
  function topicLine(f) {
    var ts = G.topicsOfFloor(f); if (!ts.length) return null;
    var h = G.topicHours(f);
    return G.el('button.road-tp', { onclick: G.openTopics }, G.ic3('books', 'ic3-s'), G.el('span', 'Từ theo chủ đề: ' + ts.map(function (t) { return t.name; }).join(', ') + ' · ' + (h.words - h.wordsLeft) + '/' + h.words + ' từ'));
  }
  function planCard() {
    // thẻ "Kế hoạch của bạn" (placement.js) + dòng dự kiến từng tầng trên lộ trình
    function mins() { var pt = G.planToday && G.planToday(); return pt && !pt.xong ? pt.phut : ((G.S.caiDat && G.S.caiDat.phutNgay) || 40); }
    function draw() {
      var mn = mins(), dpw = (G.S.caiDat && G.S.caiDat.ngayTuan) || 5, perWeek = mn * dpw / 60;
      remainHours().forEach(function (r) {
        var el = document.getElementById('eta-' + (r.st.final ? 'final' : r.st.floor)); if (!el) return;
        el.textContent = r.left <= 0 ? '' : 'Dự kiến ' + monthOf(r.cum / perWeek * 7) + ' · còn khoảng ' + Math.round(r.left) + ' giờ';
      });
    }
    var card = G.goalCard(draw);
    draw(); setTimeout(draw, 0);   // dòng ước tính từng tầng điền sau khi danh sách tầng đã có
    return card;
  }

  G.renderLobby = function () {
    if (G._lobbyRefresh) { clearTimeout(G._lobbyRefresh); G._lobbyRefresh = 0; }   // đang vẽ lại rồi: bỏ lượt vẽ chờ sau khi đóng bảng (zh.js)
    var root = document.getElementById('lobby');
    root.style.display = 'flex';
    root.innerHTML = '';
    var zh = G.lang && G.lang() === 'zh';
    var r = enRooms(), sh0 = G.weeklyChart ? (zh ? G.zhStartHere() : startHere()) : null;

    // đầu trang gọn một hàng (anh Han 29/12/2026: bỏ tranh cạnh logo, bỏ icon các dòng, cả Sảnh vừa một màn hình không phải cuộn):
    // chữ ConnectLife · Kết nối cuộc sống, chọn Brightford / Trường Lạc trấn, nút vào thành phố và dòng tiến độ
    // (anh Han 30/12/2026) chỉ hiện thành phố của thứ tiếng đang học; đổi thứ tiếng ở Cài đặt. Hồ sơ, Cài đặt là hai nút riêng góc phải
    var sideBtns = [];
    root.appendChild(G.el('header.lhero.lhero1', { style: { backgroundImage: 'linear-gradient(95deg,rgba(8,24,46,.95),rgba(14,34,62,.68) 46%,rgba(8,24,46,.94)),url(' +
        G.assetUrl(zh ? 'card_city_zh_v2.webp' : 'h_campus.webp') + ')' } },
      G.el('div.lb-brand', G.el('img.lobby-title', { src: G.assetUrl('h_badge.webp'), alt: 'Đại học H' }),
        G.el('div.lb-greet', G.el('b', G.playerName()), G.el('span', zh ? 'Tiếng Trung' : 'Tiếng Anh'))),
      G.el('div.lb-side',
        G.el('button.btn.sm.ghost.lb-sbtn.h-hub', { onclick: function () { G.openCampus('rank'); } }, 'Bậc học'),
        G.el('button.btn.sm.ghost.lb-sbtn', { onclick: function () { G.openCreator(G.goLobby); } }, 'Tủ đồ'),
        [['me', 'Hồ sơ'], ['set', 'Cài đặt']].map(function (t) {
        var b = G.el('button.btn.sm.ghost.lb-sbtn' + (G._lobbyTab === t[0] ? '.on' : ''), { 'aria-pressed': G._lobbyTab === t[0] ? 'true' : 'false', onclick: function () { showTab(G._lobbyTab === t[0] ? 'home' : t[0]); } }, t[1]);
        b._k = t[0]; sideBtns.push(b); return b;
      })),
      G.el('div.hero-go',
        zh ? G.el('button.clay-btn', { onclick: function () { G.goCity('zh'); } }, 'Vào Trường Lạc trấn ›')   // bản đồ 3D (data/city_zh.js): đi bộ tới Học viện, nói chuyện với người dân
          : G.el('button.clay-btn', { onclick: function () { G.goCity(lastCity()); } }, 'Vào Brightford ›'),
        G.el('p.hero-prog', zh ? (function () { var f = G.zhFloorNow(), c = G.zhFloorCount(f), st = G.ROADMAP_ZH[f - 1]; return st.name + ' · ' + c.k + '/' + c.all + ' phòng · ' + G.S.xp + ' XP'; })()
          : G.isKid && G.isKid() ? 'Góc của Bé · ' + (G.kidLevel() === 2 ? 'Bé 2 · ' : '') + G.kidStats().done + '/' + G.kidStats().all + ' buổi · ' + G.S.xp + ' XP'
          : (function () { var f = G.enFloorNow(), c = floorCount(f), st = G.ROADMAP_EN && G.ROADMAP_EN[f - 1]; return (st ? st.name : 'Tầng ' + f) + ' · ' + c.k + '/' + c.all + ' buổi · ' + G.S.xp + ' XP'; })()))
    ));

    // Sảnh chia tab (taste-skill: mỗi màn một ý chính); thanh tab dính trên cùng khi cuộn.
    // Hôm nay chỉ còn việc tiếp theo + nhiệm vụ; học thêm, ôn tập ở tab Luyện thêm; thống kê, trình độ ở Hồ sơ (anh Han 18/12/2026: Sảnh rối, nhiều nút trùng việc)
    var kidOnly = !zh && G.isKid && G.isKid();
    // thanh tab chỉ còn việc học (anh Han 30/12/2026: Hồ sơ, Cài đặt để riêng): Hôm nay · Lộ trình · Luyện thêm; Hồ sơ, Cài đặt mở từ nút góc phải đầu trang
    var TABS = [['home', 'Hôm nay'], ['road', 'Lộ trình']].concat(kidOnly ? [] : [['more', 'Luyện thêm']]);
    var PANES = TABS.map(function (t) { return t[0]; }).concat(['me', 'set']);
    if (G._lobbyTab === 'more' && kidOnly) G._lobbyTab = 'home';
    function tabIdx(k) { for (var i = 0; i < TABS.length; i++) if (TABS[i][0] === k) return i; return -1; }
    var curTab = G._lobbyTab || 'home', P = {}, tabPill = G.el('i.epill'), tabBtns = [];
    if (PANES.indexOf(curTab) < 0) curTab = G._lobbyTab = 'home';
    var tabBar = G.el('nav.etabs.lb-tabs', { 'aria-label': 'Các mục của Sảnh' }, tabPill, TABS.map(function (t) {
      var b = G.el('button' + (t[0] === curTab ? '.on' : ''), { 'aria-pressed': t[0] === curTab ? 'true' : 'false', onclick: function () { showTab(t[0]); } }, G.el('b', t[1]));
      tabBtns.push(b); return b;
    }));
    tabBar.style.setProperty('--n', TABS.length);
    root.appendChild(tabBar);
    PANES.forEach(function (k) { P[k] = G.el('section.lb-pane', { hidden: k !== curTab }); root.appendChild(P[k]); });
    if(G.welcomeTools)G.welcomeTools(P.home);
    function pill(i, from) { tabPill.style.opacity = i < 0 ? '0' : ''; if (i >= 0) G.pillTo(tabPill, i, TABS.length, from >= 0 ? from : undefined); }
    pill(tabIdx(curTab));
    function showTab(k) {
      var from = tabIdx(G._lobbyTab || 'home'), i = tabIdx(k);
      if ((G._lobbyTab || 'home') === k) return;
      G._lobbyTab = k;
      tabBtns.forEach(function (b, j) { b.className = j === i ? 'on' : ''; b.setAttribute('aria-pressed', j === i ? 'true' : 'false'); });
      sideBtns.forEach(function (b) { var on = b._k === k; b.className = 'btn sm ghost lb-sbtn' + (on ? ' on' : ''); b.setAttribute('aria-pressed', on ? 'true' : 'false'); });
      PANES.forEach(function (x) { P[x].hidden = x !== k; });
      pill(i, from);
      G.viewIn(P[k]);
      P[k].scrollTop = 0;   // Sảnh vừa một màn hình: chỉ phần tab cuộn bên trong khi dài
    }

    // lộ trình tới đầu ra giao tiếp: mỗi tầng một Chứng chỉ ConnectLife, cuối cùng là Tốt nghiệp ConnectLife
    if (zh) G.zhRoad(P.road);
    else if (G.isKid && G.isKid()) {
      var kst = G.kidStats(), knx = G.kidNext(), kL = G.kidLevel(), kb = G.el('i'), k1 = G.kidStats(1), k2 = G.kidStats(2), ke = G.kidEta();
      kb.style.transform = 'scaleX(' + (kst.all ? kst.done / kst.all : 0) + ')';
      P.road.appendChild(G.el('div.here-card',
        G.el('span.sh-k', G.ic3('pin', 'ic3-s'), 'Bé đang ở đây'),
        G.el('div.here-h', G.el('b', kL === 3 ? 'Xong Bé 2' : G.kidLvName()), G.el('span.road-cefr', kL >= 2 ? '6–9 tuổi' : '4–7 tuổi')),
        G.el('div.here-n', G.el('b', kst.done + '/' + kst.all), G.el('span', ' buổi đã học')),
        G.el('span.qs-bar', kb),
        G.el('div.small', ke.r1 + ke.r2 ? 'Theo kế hoạch hiện tại (' + G.kidPerDay() + ' buổi mỗi ngày, ' + ke.dpw + ' ngày một tuần): bé lên Tầng 1 khoảng ' + ke.d2 + '.' : 'Bé sẵn sàng lên Tầng 1 Nền tảng.'),
        knx ? G.el('button.btn.seal.sh-go', { onclick: function () { G.openKidSession(knx.id); } }, 'Học tiếp: ' + (knx.lv === 2 ? 'Bé 2 · ' : '') + 'Buổi ' + knx.n + ' · ' + knx.name + ' ›')
          : G.el('button.btn.seal.sh-go', { onclick: G.kidToFloor1 }, 'Lên Tầng 1 · Nền tảng ›')));
      P.road.appendChild(G.kidPlanCard());
      P.road.appendChild(G.el('div.road', [
        ['1', 'Bé 1 · Nghe và nói', '4–7 tuổi', 'Không cần biết đọc: 16 buổi, khoảng 130 từ quen thuộc và 16 câu ngắn như “I like apples.”.', k1.done >= k1.all ? 'Đã xong' : kL === 1 ? 'Đang học · ' + k1.done + '/' + k1.all : 'Bỏ qua (bé đã biết)', kL === 1],
        ['2', 'Bé 2 · Chữ cái và đọc', '6–9 tuổi', 'Cầu nối lên Tầng 1: chữ cái A–Z, âm sh ch th wh, đọc từ, hỏi đáp, truyện ngắn 3 câu. 16 buổi.', k2.done >= k2.all ? 'Đã xong' : kL === 2 ? 'Đang học · ' + k2.done + '/' + k2.all : 'Sau Bé 1', kL === 2],
        ['3', 'Tầng 1 · Nền tảng', 'A0 – A1', 'Học như người lớn: phát âm, từ và câu dùng nhiều nhất, theo kế hoạch từng ngày.', kL === 3 ? 'Sẵn sàng' : 'Sau Bé 2', kL === 3]
      ].map(function (r) {
        var got = /^Đã xong|^Bỏ qua/.test(r[4]);
        return G.el('div.road-step' + (got ? '.got' : r[5] ? '.here' : ''), G.el('div.road-dot', r[0]),
          G.el('div.road-body', G.el('b', r[1] + ' '), G.el('span.road-cefr', r[2]), G.el('div.small', r[3]), G.el('span.road-tag', G.ic3(got ? 'check' : r[5] ? 'pin' : 'lock', 'ic3-s'), r[4])));
      })));
    }
    else if (G.ROADMAP_EN) {
      var cur = G.enFloorNow(), certs = (G.S.totNghiep && G.S.totNghiep.en) || {};
      // Bạn đang ở đây: tầng đang học, đã qua bao nhiêu buổi, buổi tiếp theo (một nút cam)
      var stNow = G.ROADMAP_EN[cur - 1], fc = floorCount(cur), nl = G.nextLesson && G.nextLesson(), hb = G.el('i');
      hb.style.transform = 'scaleX(' + (fc.all ? fc.k / fc.all : 0) + ')';
      if (stNow) P.road.appendChild(G.el('div.here-card',
        G.el('span.sh-k', G.ic3('pin', 'ic3-s'), 'Bạn đang ở đây'),
        G.el('div.here-h', G.el('b', stNow.name), G.el('span.road-cefr', stNow.cefr)),
        G.el('div.here-n', G.el('b', fc.k + '/' + fc.all), G.el('span', ' buổi đã qua')),
        G.el('span.qs-bar', hb),
        G.el('div.small', stNow.out),
        topicLine(cur),
        nl ? G.el('button.btn.seal.sh-go', { onclick: function () { G.openLesson(nl.id); } }, 'Học tiếp: ' + nl.label + ' ›') : null));
      P.road.appendChild(G.el('p.small.faint.road-note', 'Mỗi tầng học xong thi 2 phần (hiểu và nói) để nhận Chứng chỉ ConnectLife. Chỉ khi qua bài thi đầu ra giao tiếp mới là Tốt nghiệp ConnectLife. Số giờ mỗi tầng theo chuẩn quốc tế (Cambridge: khoảng 500–600 giờ có hướng dẫn để lên B2); app ghi rõ phần nào là bài có sẵn, phần nào là giờ luyện thêm.'));
      P.road.appendChild(planCard());
      P.road.appendChild(G.el('div.road', G.ROADMAP_EN.map(function (st) {
        var got = !st.final && certs[st.key], here = !st.final && st.floor === cur && !got;
        // nhãn trạng thái: icon 3D + chữ (taste-skill: không dùng emoji làm đầu dòng)
        var tag = st.final ? (G.finalDone && G.finalDone() ? ['grad', 'Đã tốt nghiệp ConnectLife'] : G.finalUnlocked && G.finalUnlocked() ? ['target', 'Đã mở · vào thi ngay'] : ['lock', 'Mở khi có Chứng chỉ Tầng 4'])
          : got ? ['star', 'Đã có chứng chỉ' + (got.noi ? ' · nói ' + got.noi + '/100' : '')] : here ? ['pin', 'Đang học'] : st.soon ? [null, 'Đang xây'] : st.floor < cur ? ['check', 'Vượt theo trình độ đầu vào'] : ['lock', 'Chưa mở'];
        tag = [tag[0] ? G.ic3(tag[0], 'ic3-s') : null, tag[1]];
        return G.el('div.road-step' + (st.final ? '.final' : '') + (got ? '.got' : '') + (here ? '.here' : ''),
          G.el('div.road-dot', st.final ? G.ic3('grad', 'ic3-s') : String(st.floor)),
          G.el('div.road-body', G.el('b', st.name + ' '), G.el('span.road-cefr', st.cefr), G.el('div.small', st.out), st.final || !G.topicsOfFloor ? null : topicLine(st.floor), st.final ? null : contentLine(st), G.el('span.road-tag', tag), st.final && G.finalUnlocked && G.finalUnlocked() ? G.el('button.btn.seal.sm.road-go', { onclick: G.openFinalExam }, G.finalDone() ? 'Xem bài thi tốt nghiệp ›' : 'Vào thi Tốt nghiệp ConnectLife ›') : null, G.el('span.road-eta', { id: 'eta-' + (st.final ? 'final' : st.floor) })));
      })));
    }

    var who = G.S.nhanVat || 'han';
    // tiếng Trung: trình độ theo bài đo (Từ vựng, Nghe, Đọc theo cấp HSK), tầng đang học, làm lại bài đo
    if (zh && G.openZhPlacement) {
      var zd = G.S.dauVao, zfN = G.zhFloorNow(), zfc = G.zhFloorCount(zfN), zst = G.ROADMAP_ZH[zfN - 1];
      P.me.appendChild(G.el('div.lv-card',
        G.el('div.lv-top',
          G.el('div.lv-big', G.el('b', zd ? G.zhLevelName(zd.lv) : '–'), G.el('span', zd ? 'Trình độ chung' : 'Chưa đo')),
          G.el('div.lv-txt', G.el('span.sh-k', 'Trình độ tiếng Trung của bạn'),
            G.el('b', zst.name + ' · ' + zfc.k + '/' + zfc.all + ' phòng'),
            G.el('span', zd ? 'Đo ngày ' + zd.luc.slice(8, 10) + '/' + zd.luc.slice(5, 7) : 'Mới học từ đầu thì bắt đầu ở phòng Phát âm. Đã biết tiếng Trung thì đo để vào đúng bài.'))),
        zd ? G.el('div.pl-skills.lv-sk', [['tv', 'Từ vựng'], ['nghe', 'Nghe'], ['doc', 'Đọc']].map(function (k) {
          var v = zd[k[0]] || 0;
          return G.el('div.pl-skill', G.el('span.pl-sk-name', k[1]), G.el('span.pl-bar', [1, 2, 3, 4, 5].map(function (j) { return G.el('i' + (v >= j ? '.on' : '')); })), G.el('b.pl-sk-lv', G.zhLevelName(v)));
        })) : null,
        G.el('button.btn.lv-re', { onclick: function () { G.openZhPlacement(function () { G.goLobby(); }); } }, zd ? 'Làm lại bài đo trình độ' : 'Làm bài đo trình độ')));
    }
    // Trình độ của bạn: cấp chung (số là trung tâm), 5 kỹ năng, tầng đang học, làm lại bài đầu vào
    if (!zh && G.PLACE_EN) {
      var dv0 = G.S.dauVao, PL = G.PLACE_EN, fNow = G.enFloorNow(), fcNow = floorCount(fNow), stF = G.ROADMAP_EN && G.ROADMAP_EN[fNow - 1];
      var sk = [['tv', 'Từ vựng'], ['nghe', 'Nghe'], ['doc', 'Đọc'], ['gt', 'Giao tiếp'], ['noi', 'Nói']];
      P.me.appendChild(G.el('div.lv-card',
        G.el('div.lv-top',
          G.el('div.lv-big', G.el('b', dv0 ? PL.levels[dv0.lv] : '–'), G.el('span', dv0 ? PL.names[dv0.lv] : 'Chưa đo')),
          G.el('div.lv-txt', G.el('span.sh-k', 'Trình độ của bạn'),
            G.el('b', (stF ? stF.name : 'Tầng ' + fNow) + ' · ' + fcNow.k + '/' + fcNow.all + ' buổi'),
            G.el('span', dv0 ? 'Đo ngày ' + dv0.luc.slice(8, 10) + '/' + dv0.luc.slice(5, 7) + (dv0.ban ? '' : ' (bản cũ, nên làm lại)') : 'Làm bài đầu vào để app xếp đúng tầng'))),
        dv0 ? G.el('div.pl-skills.lv-sk', sk.map(function (k) {
          var v = dv0[k[0]];
          return G.el('div.pl-skill', G.el('span.pl-sk-name', k[1]), G.el('span.pl-bar', [1, 2, 3, 4, 5].map(function (j) { return G.el('i' + (v !== null && v !== undefined && v >= j ? '.on' : '')); })),
            G.el('b.pl-sk-lv', v === null || v === undefined ? 'chưa đo' : PL.levels[v]));
        })) : null,
        G.el('button.btn.lv-re' + (dv0 && !dv0.ban ? '.seal' : ''), { onclick: function () { G.openPlacement(function () { G.goLobby(); }, { canSkip: true }); } }, dv0 ? (dv0.ban ? 'Làm lại bài đầu vào' : 'Làm lại bài đầu vào (bản mới, 12–15 phút)') : 'Làm bài đầu vào')));
    }
    P.me.appendChild(G.el('div.profile',
      G.el('div.pchar', G.playerPic(96, 'pchar-img'), G.el('b', G.playerName()),
        G.el('button.btn.sm', { onclick: function () { G.openCreator(function () { G.goLobby(); }); } }, 'Đổi nhân vật')),
      G.el('div.pstats',
        stat(G.S.xp, 'XP', 'star'),
        stat(G.S.chuoi.hienTai, 'Chuỗi học', 'fire', ' ngày'),
        zh ? stat(G.zhFloorCount(G.zhFloorNow()).k + '/' + G.zhFloorCount(G.zhFloorNow()).all, 'Phòng ở Tầng ' + G.zhFloorNow())
          : stat(floorCount(G.enFloorNow()).k + '/' + floorCount(G.enFloorNow()).all, 'Buổi ở Tầng ' + G.enFloorNow()),
        stat(G.diplomas().filter(function (d) { return d.lang === (zh ? 'zh' : 'en'); }).length + '/4', 'Chứng chỉ'),
        stat(G.S.tuKho.length, 'Từ cần ôn')
      ),
      G.S.totNghiepCL ? G.el('div.dips', G.el('span.dip-chip.cl', 'Tốt nghiệp ConnectLife · ' + G.S.totNghiepCL.luc.slice(0, 10).split('-').reverse().join('/'))) : null,
      G.diplomas().length ? G.el('div.dips', G.diplomas().map(function (d) {
        return G.el('span.dip-chip', 'Chứng chỉ ' + (d.lang === 'en' ? 'tiếng Anh ' : 'tiếng Trung ') + d.level + ' · hiểu ' + d.info.diem + '/' + d.info.tong + (d.info.noi ? ' · nói ' + d.info.noi : ''));
      })) : null
    ));

    G.enter(root.querySelectorAll('.pstats .stat'), { gap: 50 });
    // huy hiệu trên đầu theo tầng (khi đã có hình)
    var fbg = !zh && G.floorBadgeGrid && G.floorBadgeGrid();
    if (fbg) { P.me.appendChild(G.el('h2.sec', 'Huy hiệu trên đầu')); P.me.appendChild(fbg); }
    if (G.checkFloorBadge && !zh) setTimeout(G.checkFloorBadge, 700);

    if (G.weeklyChart) {
      // 1. Bắt đầu từ đây: một việc, một nút cam (người học mở app là biết bấm vào đâu)
      var sh = sh0 || startHere();
      // chưa đo trình độ thứ tiếng này (anh Han 30/12/2026): chưa hiện nhiệm vụ hôm nay, chỉ một việc là bắt đầu
      if (!G.S.dauVao && G.openStartLang) P.home.appendChild(G.el('div.sh-card.start-card',
        G.el('div.sh-txt', G.el('span.sh-k', 'Bước đầu tiên'), G.el('b', zh ? 'Bạn đã biết tiếng Trung chưa?' : 'Kiểm tra trình độ tiếng Anh'),
          G.el('span', 'Trả lời một câu để app xếp bạn vào đúng bài. Xong rồi mới có nhiệm vụ hôm nay.')),
        G.el('button.btn.seal.sh-go', { onclick: function () { G.openStartLang(zh ? 'zh' : 'en', function () { G.goLobby(); }); } }, 'Bắt đầu ›')));
      else P.home.appendChild(G.el('div.sh-card',
        G.el('div.sh-txt', G.el('span.sh-k', 'Việc tiếp theo' + (sh.k ? ' · ' + sh.k : '')), G.el('b', sh.t), G.el('span', sh.s)),
        G.el('button.btn.seal.sh-go', { onclick: sh.go }, sh.b + ' ›')));
      // người học từ trước bản nhân vật 3D (anh Han 19/12/2026): mời tạo nhân vật 3D, không chen nút cam
      if (!G.S.ngoai && !(G.isKid && G.isKid()) && G.can3dAvatar && G.can3dAvatar()) P.home.appendChild(G.el('div.nv3d-card',
        G.el('div.sh-txt', G.el('span.sh-k', 'Bản mới'), G.el('b', 'Tạo nhân vật 3D của bạn'), G.el('span', 'Nam hoặc nữ, kiểu tóc, áo, quần, giày, nón và nét mặt. Nhân vật đi trong phố 3D.')),
        G.el('button.btn.sh-go', { onclick: function () { G.openCreator(function () { G.goLobby(); }); } }, 'Tạo nhân vật ›')));
      // 2. Nhiệm vụ hôm nay: 5 việc, chạm cả dòng là làm, rương +30 XP
      if (G.questList && (G.S.dauVao || !G.openStartLang)) P.home.appendChild(G.questList({ noSeal: true, more: true, tap: true, noIc: true, onChange: function () { G.goLobby(); } }));
      // 3. Học thêm, ôn, đo trình độ (Chế độ Bé: Góc của Bé thay các phần của người lớn)
      if (!zh && G.isKid && G.isKid()) kidHome(P.home);
      else {
      var M = P.more;
      M.appendChild(G.el('p.lb-lead', 'Học thêm ngoài nhiệm vụ hôm nay: kiểm tra, ôn, luyện riêng từng kỹ năng.'));
      if (zh) {
        var zf = G.zhFloorNow(), zc = G.zhFloorCount(zf), due = G.srsDue ? G.srsDue().length : 0;
        M.appendChild(G.el('div.out-row',
          G.el('button.big.bic', { onclick: G.openZhHall }, G.bigIc('school', 'Học viện Hán ngữ'), G.el('span', G.ROADMAP_ZH[zf - 1].name + ' · ' + zc.k + '/' + zc.all + ' phòng đã qua')),
          G.el('button.big.bic', { onclick: G.openReview }, G.bigIc('repeat', 'Ôn câu đã học'), G.el('span', due ? due + ' câu đến hạn ôn hôm nay' : 'Câu nào sắp quên sẽ tự quay lại'))));
        if (G.openZhTalks) { var zl = G.zhNextLife && G.zhNextLife(), ZL = zl && G.LIFE[zl]; M.appendChild(G.el('div.out-row',
          G.el('button.big.bic', { onclick: G.openZhTalks }, G.bigIc('talk', 'Nói chuyện với người dân'), G.el('span', ZL ? 'Tiếp: ' + ZL.title : 'Quán trà, chợ, taxi, ga tàu… mở dần theo bài đã học')),
          G.el('button.big.bic', { onclick: G.openZhWeekly }, G.bigIc('memo', 'Kiểm tra tuần'), G.el('span', G.weekLine ? G.weekLine() : 'Nghe, đọc hiểu, nói từ các bài đã học')))); }
        M.appendChild(G.el('button.big.bic.pl-lobby', { onclick: G.openReader }, G.bigIc('book', 'Truyện tiếng Trung'), G.el('span', 'Truyện theo cấp HSK, thành ngữ, chuyện bí ẩn · có pinyin, nghĩa và giọng đọc')));
        if (G.openWriteToday) { var ws = G.writeStats(); M.appendChild(G.el('button.big.bic.pl-lobby', { onclick: G.openWriteToday }, G.bigIc('pencil', 'Viết chữ Hán'), G.el('span', (ws.n ? 'Đã viết ' + ws.n + ' chữ, ' + ws.good + ' chữ từ 75 điểm · ' : '') + 'Xem nét, tô theo rồi tự viết, bằng Apple Pencil hoặc ngón tay'))); }
        M.appendChild(G.el('button.big.bic.pl-lobby', { onclick: G.openSpeakZh }, G.bigIc('mic', 'Luyện nói'), G.el('span', 'Nghe câu mẫu rồi nói theo, máy chấm từng chữ và thanh điệu')));
        P.me.appendChild(G.el('h2.sec', 'Thống kê'));
        if (G.studyChart) P.me.appendChild(G.studyChart());
      } else {
      M.appendChild(G.el('div.out-row',
        G.el('button.big.bic', { onclick: G.openWeekly }, G.bigIc('memo', 'Kiểm tra tuần'), G.el('span', G.weekLine())),
        G.el('button.big.bic', { onclick: G.openCanDo }, G.bigIc('speak', 'Mình nói được'), G.el('span', G.canDoStats().n + '/' + G.canDoStats().total + ' việc đã làm được'))));
      if (G.openMemMap) M.appendChild(G.el('button.big.bic.pl-lobby', { onclick: function () { G.openMemMap(); } }, G.bigIc('brain', 'Bản đồ nhớ từ'),
        G.el('span', G.srsDue && G.srsDue().length ? G.srsDue().length + ' câu đến hạn ôn hôm nay · xem buổi nào sắp quên' : 'Mỗi ô là một buổi học, màu càng xanh là càng nhớ chắc')));
      if (G.openTopics) { var tt = G.topicTotals(); M.appendChild(G.el('button.big.bic.pl-lobby', { onclick: G.openTopics }, G.bigIc('books', 'Từ theo chủ đề'),
        G.el('span', tt.got + '/' + tt.all + ' từ đã học · ' + tt.open + '/' + tt.topics + ' chủ đề đang mở · đọc tin, công sở, kinh tế…'))); }
      // bắt lỗi câu (B1–B2): mở từ Tầng 3
      if (G.openFix && G.enFloorNow() >= 3) { var fs = G.fixStats(); M.appendChild(G.el('button.big.bic.pl-lobby', { onclick: G.openFix }, G.bigIc('magnifier', 'Bắt lỗi câu'),
        G.el('span', fs.ok + '/' + fs.all + ' lỗi hay gặp đã nắm · thì, giới từ, mạo từ, -ed / -ing… mỗi lượt 10 câu'))); }
      // luyện phát âm theo lỗi của mình (bắt lỗi trước nếu chưa làm)
      if (G.openPronFromLobby) {
        var pe = G.pronErrors(), pk = G.S.phatAmKiem;
        M.appendChild(G.el('button.big.bic.pl-lobby', { onclick: function () { G.openPronFromLobby(function () { G.goLobby(); }); } },
          G.bigIc('mic', 'Luyện phát âm theo lỗi'),
          G.el('span', pe.length ? 'Lỗi cần sửa: ' + pe.slice(0, 3).map(function (e) { return G.PRON_EN.tags[e.tag]; }).join(' · ') : pk ? 'Chưa thấy lỗi nào · luyện thêm âm cuối, đuôi -s, th' : 'Đọc 12 từ, máy tìm lỗi người Việt hay mắc rồi luyện riêng')));
      }
      P.me.appendChild(G.el('h2.sec', 'Thống kê'));
      if (G.studyChart) P.me.appendChild(G.studyChart());
      P.me.appendChild(G.weeklyChart());
      }
      }
    }
    P.me.appendChild(G.el('h2.sec', 'Bậc học và huy hiệu'));
    P.me.appendChild(G.rankCard());
    P.me.appendChild(G.badgeGrid());

    if (!zh) P.me.appendChild(G.el('h2.sec', 'Đồ kỷ niệm'));
    if (!zh) P.me.appendChild(G.el('div.souvs', G.souvenirs().map(function (v) {
      // món chưa nhận: bóng mờ của món đồ và việc cần làm để nhận (taste-skill: không để chữ giữ chỗ)
      return G.el('div.souv' + (v.got ? '' : '.lock'), G.imgEl(v.item.img, 'souv-img'), G.el('b', v.got ? v.item.name : 'Quà ở ' + v.place), G.el('span.faint', v.got ? v.place : 'Xong 3 tình huống ở đây để nhận'));
    })));

    // thứ tiếng đang học = thành phố (anh Han 30/12/2026: Sảnh chỉ hiện một thành phố, đổi ở đây)
    P.set.appendChild(G.el('div.cl-card.lang-card', G.el('b', 'Thứ tiếng đang học'),
      G.el('span.small.faint', 'Mỗi thứ tiếng là một thành phố, tiến độ riêng. Đổi qua lại không mất bài.'), citySwitch()));
    // lưu trên mây (Supabase): đăng nhập một lần, tự đồng bộ
    if (G.cloudReady && G.cloudReady()) {
      var cu = G.cloudUser(), cs = G.cloudStatus();
      P.set.appendChild(cu
        ? G.el('div.cl-card', G.el('b', G.ic3('cloud', 'ic3-s'), 'Đang lưu trên mây · ' + cu.email),
            G.el('span.small.faint', cs.err ? 'Lỗi: ' + cs.err : cs.luc ? 'Đồng bộ lần cuối lúc ' + cs.luc + ' (giờ Việt Nam). App tự lưu sau mỗi bài.' : 'App tự lưu sau mỗi bài.'),
            G.el('div.row',
              G.el('button.btn.sm', { onclick: function () { G.cloudSync(function (e) { G.toast(e ? e : 'Đã đồng bộ.'); G.renderLobby(); }); } }, G.ic3('repeat', 'ic3-s'), 'Đồng bộ ngay'),
              G.el('button.btn.sm.ghost', { onclick: function () { G.confirm('Đăng xuất lưu trên mây? Tiến độ vẫn giữ trong máy này.', function () { G.cloudSignOut(); G.renderLobby(); }); } }, 'Đăng xuất')))
        : G.el('div.cl-card', G.el('b', G.ic3('cloud', 'ic3-s'), 'Lưu tiến độ trên mây'),
            G.el('span.small.faint', 'Đăng nhập một lần để app tự lưu, đổi máy hay xoá app cũng không mất bài. Không cần xuất file sao lưu nữa.'),
            G.el('button.btn.seal.sm', { onclick: function () { G.openCloudLogin(function () { G.renderLobby(); }); } }, 'Đăng nhập / Tạo tài khoản')));
    }
    var file = G.el('input', { type: 'file', accept: 'application/json,.json', style: { display: 'none' }, onchange: function (e) { if (e.target.files[0]) G.importSave(e.target.files[0], G.renderLobby); e.target.value = ''; } });
    P.set.appendChild(G.el('div.tools',
      G.el('button.btn', { onclick: G.exportSave }, '⤓ Xuất file sao lưu'),
      G.el('button.btn', { onclick: function () { file.click(); } }, '⤒ Nhập file sao lưu'),
      file
    ));
    // cài đặt dạng nút gạt (mẫu "toggles" của taste-skill)
    P.set.appendChild(G.el('div.tg-list',
      !zh && G.setKid ? G.switchRow('child', 'Chế độ Bé (4–7 tuổi)', 'Bé chưa biết đọc: học bằng hình, nghe và nói ở Góc của Bé. Tắt khi bé đọc được chữ để học Tầng 1.', G.isKid(), function (on) { G.setKid(on); G.renderLobby(); }) : null,
      G.switchRow('bell', 'Âm thanh', 'Tiếng bấm, tiếng đúng sai, tiếng ăn mừng', G.S.caiDat.amThanh !== false, function (on) { G.S.caiDat.amThanh = on; G.save(); }),
      G.setReal3d ? G.switchRow('map', 'Thành phố 3D thật (bản thử)', 'Brightford và Trường Lạc trấn dựng bằng mô hình 3D: người 3D, nhà, cây, xe chạy, đạp xe. Máy yếu thì tắt.', G.real3dOn(), function (on) { G.setReal3d(on); }) : null,
      G.switchRow('piano', 'Nhạc nền', 'Nhạc nhẹ khi đi trong thành phố', G.musicOn(), function (on) { G.setMusic(on); }),
      G.el('button.tg-row', { onclick: function () { G.openPhone('music'); } }, G.ic3('radio'), G.el('span.tg-txt', G.el('b', 'Chọn đài nhạc'), G.el('span', (G.MUSIC_STATIONS[G.musicStation()] || {}).n + ' · piano, guitar mộc, lo-fi, jazz, Á Đông')), G.el('span.tg-go', '›')),
      G.canListen ? G.switchRow('mic', 'Dùng micro khi luyện nói', 'Máy nghe bạn nói và chấm điểm phát âm', G.micOn(), function (on) { G.setMic(on); }) : null,
      G.track ? G.switchRow('chart', 'Gửi số liệu ẩn danh', 'Giúp sửa lỗi và làm bài tốt hơn. Không gửi tên, email hay câu bạn nói.', G.S.caiDat.soLieu !== false, function (on) { G.S.caiDat.soLieu = on; G.save(); }) : null));
    // tốc độ giọng đọc cho cả app: chậm / thường / nhanh (nghe nhanh dần để quen tốc độ người thật)
    var spd = G.el('div.td-seg.set-speed');
    (function drawSpd() {
      spd.innerHTML = '';
      var now = G.S.caiDat.tocDo || (G.S.caiDat.docCham ? 0.7 : 1);
      [[0.7, 'Chậm'], [1, 'Thường'], [1.2, 'Nhanh']].forEach(function (x) {
        spd.appendChild(G.el('button' + (now === x[0] ? '.on' : ''), { onclick: function () { G.S.caiDat.tocDo = x[0]; G.S.caiDat.docCham = x[0] < 1; G.save(); drawSpd(); if (zh) G.say('很高兴认识你。', 'zh'); else G.say('Nice to meet you.', 'en'); } }, x[1]));
      });
    })();
    P.set.appendChild(G.el('div.cl-card', G.el('b', G.ic3('headphone', 'ic3-s'), 'Tốc độ giọng đọc'),
      G.el('span.small.faint', 'Áp dụng cho bài học, truyện, ôn tập. Nghe quen rồi thì chuyển sang Nhanh để gần tốc độ người thật. Nút con rùa vẫn luôn đọc chậm.'), spd));
    if (G.reminderCard) P.set.appendChild(G.reminderCard());
    P.set.appendChild(G.el('p.foot', 'Tiến độ lưu trong máy này (bắt đầu ' + G.S.taoLuc + ', giờ Việt Nam).' + (G.cloudReady && G.cloudReady() && G.cloudUser() ? ' Đã bật lưu trên mây.' : ' Nhớ xuất file sao lưu thỉnh thoảng nhé.')));
  };

  // số chạy từ 0 khi mở Sảnh (con số kiểu bảng điều khiển)
  function stat(v, l, ic, suf) {
    var b = G.el('b', String(v) + (suf || ''));
    if (typeof v === 'number' && v > 0) G.countUp(b, 0, v, { suf: suf || '', dur: 900, delay: 150 });
    return G.el('div.stat' + (ic ? '.has-ic' : ''), ic ? G.ic3(ic) : null, b, G.el('span', l));
  }

})();
