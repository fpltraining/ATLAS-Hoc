/* Màn chọn nhân vật: chọn 1 trong 2 nhân vật có sẵn (Han, Minh; robot Kai chỉ còn cho người đã chọn từ trước), đặt tên nếu muốn.
   Gọn và nhanh để vào học ngay. (Nhân vật tự tạo từ bản cũ vẫn hiển thị bình thường.) */
var G = window.G || (window.G = {});

(function () {
  var done = null, nameIn, pick = 'han';
  var CHARS = [
    { id: 'han', name: 'Han', img: 'player_han_down.png', note: 'Chăm chỉ, thích thể thao điện tử' },
    { id: 'minh', name: 'Minh', img: 'player_minh_down.png', note: 'Tò mò, thích khám phá thành phố' }
  ];
  // robot Kai đã bỏ (anh Han 18/12/2026): người đã chọn Kai từ trước vẫn giữ nhân vật đó
  var KAI = { id: 'kai', name: 'Kai', img: 'kai_follow.png', note: 'Robot nhỏ, học tiếng Anh cùng bạn' };

  /* ---------- Tạo nhân vật 3D (anh Han 18/12/2026): nam / nữ, 13 kiểu tóc, áo / váy, quần, giày, 11 kiểu nón, nét mặt, màu;
     nhân vật xem trước xoay được (G.R3.preview). Phần ghép từ các mẫu VRoid (data/avatar_parts.js, assets3d/av). Máy không có
     WebGL hoặc tắt thành phố 3D thật thì dùng màn chọn nhân vật có sẵn như cũ. ---------- */
  var HAIRS = ['a', 'b', 'd', 'e', 'f', 'g', 'hf', 'sh', 'c', 'bm', 'hm', 'sk', 'bf'];
  var OUT = {
    f: { ao: ['a', 'b', 'd', 'bf', 'sh', 'hf', 'e', 'f', 'g'], quan: ['a', 'b', 'd', 'bf', 'sh'], giay: ['a', 'b', 'd', 'e', 'f', 'g', 'bf', 'hf', 'sh'] },
    m: { ao: ['c', 'bm', 'hm', 'sk'], quan: ['c', 'bm', 'hm', 'sk'], giay: ['c', 'bm', 'hm', 'sk'] }
  };
  var HATS = [['', 'Không đội'], ['cap', 'Mũ lưỡi trai'], ['beret', 'Mũ nồi'], ['cloche', 'Mũ vành'], ['straw', 'Mũ rơm'], ['nonla', 'Nón lá'], ['flatcap', 'Mũ dẹt'],
    ['tophat', 'Mũ chóp'], ['grad', 'Mũ tốt nghiệp'], ['hardhat', 'Mũ bảo hộ'], ['phones', 'Tai nghe'], ['elf', 'Mũ chú lùn']];
  var FACES = [['binh', 'Bình thường'], ['vui', 'Vui vẻ'], ['cuoi', 'Cười tươi'], ['ngac', 'Ngạc nhiên'], ['ngau', 'Ngầu'], ['tram', 'Trầm tư']];
  var C_HAIR = [0, 0x2a2220, 0x4a3020, 0x7a4a2e, 0xb07848, 0xd8b070, 0xb8b2aa, 0xa8442e, 0x3a5a9a, 0x3a8a7a, 0xe0a0b0];
  var C_CLOTH = [0, 0xf0ece4, 0x2a2e38, 0x2a3a5a, 0x6aa8d8, 0x3aa8a0, 0x5a9a6a, 0xe8c050, 0xe0884c, 0xc0443c, 0xe8a0b4, 0x8a6040];
  var C_EYE = [0, 0x5a3828, 0x2a2a30, 0x3a7ad0, 0x3a9a6a, 0x7a8090, 0xc08a30, 0xc04a3a];
  var NAMES = { hair: 'Tóc', ao: 'Áo', quan: 'Quần', giay: 'Giày', mu: 'Nón', mat: 'Nét mặt' };
  function def(g) { return g === 'm' ? { g: 'm', toc: 'c', ao: 'c', quan: 'c', giay: 'c', mat: 'vui' } : { g: 'f', toc: 'a', ao: 'a', quan: 'a', giay: 'a', mat: 'vui' }; }
  function can3d() {
    if (!(G.real3dOn && G.real3dOn() && G.need3d)) return false;
    if (GL === null) { try { var c = document.createElement('canvas'); GL = !!(c.getContext('webgl') || c.getContext('experimental-webgl')); } catch (e) { GL = false; } }
    return GL;
  }
  var GL = null;   // dò WebGL một lần (Sảnh vẽ lại nhiều lần, mỗi lần tạo ngữ cảnh mới là phí)
  G.can3dAvatar = can3d;
  function dress(ao) { return ao === 'e' || ao === 'f' || ao === 'g'; }   // váy liền (cùng R3.avDress)
  function hex(n) { return '#' + ('000000' + n.toString(16)).slice(-6); }

  G.openCreator = function (cb) {
    if (!can3d()) { open2d(cb); return; }
    var root = document.getElementById('create');
    document.getElementById('lobby').style.display = 'none';
    document.getElementById('play').style.display = 'none';
    root.style.display = 'block'; root.innerHTML = '';
    var N = G.S.ngoai ? JSON.parse(JSON.stringify(G.S.ngoai)) : def(Math.random() < 0.5 ? 'f' : 'm');
    var tab = 'gt', pv = null, stage = null, cv = G.el('canvas.cr3-cv', { 'aria-label': 'Nhân vật của bạn, vuốt ngang để xoay' });
    var wait = G.el('div.cr3-wait', 'Đang dựng nhân vật 3D…');
    var nameIn = G.el('input.cr-name', { type: 'text', maxLength: 14, placeholder: 'Tên nhân vật của bạn', value: G.S.ten || '' });
    var tabs = G.el('div.cr3-tabs', { role: 'tablist' }), body = G.el('div.cr3-body');
    var TABS = [['gt', 'Giới tính'], ['toc', 'Tóc'], ['ao', 'Áo'], ['quan', 'Quần'], ['giay', 'Giày'], ['mu', 'Nón'], ['mat', 'Nét mặt']];
    function show() { if (pv) pv.set(G.R3.avLook(N)); }
    function swapG(g) {   // đổi giới tính: giữ tóc, nón, nét mặt, màu
      var d = def(g), k = ['toc', 'mauToc', 'mat', 'mauMat', 'mu', 'mauMu'];
      for (var i = 0; i < k.length; i++) if (N[k[i]] !== undefined) d[k[i]] = N[k[i]];
      return d;
    }
    function pickBtn(label, on, fn, sub) {
      return G.el('button.cr3-opt' + (on ? '.on' : ''), { onclick: function () { fn(); G.sfx && G.sfx('tap'); draw(); show(); } }, G.el('b', label), sub ? G.el('span', sub) : null);
    }
    function swatches(list, key) {
      return G.el('div.cr3-sw', list.map(function (c) {
        return G.el('button.cr3-c' + ((N[key] || 0) === c ? '.on' : '') + (c ? '' : '.orig'), { 'aria-label': c ? 'Màu ' + hex(c) : 'Màu gốc', style: c ? 'background:' + hex(c) : '',
          onclick: function () { N[key] = c; draw(); show(); } }, c ? null : 'Gốc');
      }));
    }
    function draw() {
      tabs.innerHTML = '';
      TABS.forEach(function (t) {
        if (t[0] === 'quan' && dress(N.ao)) return;   // váy liền: không chọn quần
        tabs.appendChild(G.el('button.cr3-tab' + (tab === t[0] ? '.on' : ''), { role: 'tab', 'aria-selected': tab === t[0] ? 'true' : 'false', onclick: function () { tab = t[0]; var zm = tab === 'toc' || tab === 'mu' || tab === 'mat'; draw(); if (pv) pv.zoom(zm); stage.className = 'cr3-stage' + (zm ? ' zoom' : ''); } }, t[1]));
      });
      body.innerHTML = '';
      var grid = G.el('div.cr3-grid');
      if (tab === 'gt') {
        grid.appendChild(pickBtn('Nữ', N.g === 'f', function () { if (N.g !== 'f') N = swapG('f'); }));
        grid.appendChild(pickBtn('Nam', N.g === 'm', function () { if (N.g !== 'm') N = swapG('m'); }));
        body.appendChild(grid);
        body.appendChild(G.el('p.small.faint', 'Đổi giới tính thì áo, quần, giày đổi theo; kiểu tóc, nón, nét mặt giữ nguyên.'));
      } else if (tab === 'toc') {
        HAIRS.forEach(function (h, i) { grid.appendChild(pickBtn('Kiểu ' + (i + 1), N.toc === h, function () { N.toc = h; })); });
        body.appendChild(grid); body.appendChild(G.el('div.cr3-h', 'Màu tóc')); body.appendChild(swatches(C_HAIR, 'mauToc'));
      } else if (tab === 'ao' || tab === 'quan' || tab === 'giay') {
        OUT[N.g][tab].forEach(function (id, i) {
          var isD = tab === 'ao' && dress(id);
          grid.appendChild(pickBtn((isD ? 'Váy ' : 'Kiểu ') + (i + 1), N[tab] === id, function () { N[tab] = id; if (tab === 'ao' && !isD && !N.quan) N.quan = OUT[N.g].quan[0]; }, isD ? 'váy liền' : null));
        });
        var ck = tab === 'ao' ? 'mauAo' : tab === 'quan' ? 'mauQuan' : 'mauGiay';
        body.appendChild(grid); body.appendChild(G.el('div.cr3-h', 'Màu ' + (tab === 'ao' ? 'áo' : tab === 'quan' ? 'quần' : 'giày'))); body.appendChild(swatches(C_CLOTH, ck));
      } else if (tab === 'mu') {
        HATS.forEach(function (h) { grid.appendChild(pickBtn(h[1], (N.mu || '') === h[0], function () { N.mu = h[0]; })); });
        body.appendChild(grid);
        if (N.mu) { body.appendChild(G.el('div.cr3-h', 'Màu nón')); body.appendChild(swatches(C_CLOTH, 'mauMu')); }
      } else if (tab === 'mat') {
        FACES.forEach(function (f) { grid.appendChild(pickBtn(f[1], (N.mat || 'binh') === f[0], function () { N.mat = f[0]; })); });
        body.appendChild(grid); body.appendChild(G.el('div.cr3-h', 'Màu mắt')); body.appendChild(swatches(C_EYE, 'mauMat'));
      }
    }
    function rnd(a) { return a[Math.floor(Math.random() * a.length)]; }
    function random() {
      var g = rnd(['f', 'm']), o = OUT[g];
      N = { g: g, toc: rnd(HAIRS), ao: rnd(o.ao), quan: rnd(o.quan), giay: rnd(o.giay), mu: Math.random() < 0.4 ? rnd(HATS)[0] : '', mat: rnd(FACES)[0],
        mauToc: rnd(C_HAIR), mauAo: rnd(C_CLOTH), mauQuan: rnd(C_CLOTH), mauGiay: rnd([0, 0, 0x2a2e38, 0xf0ece4, 0x8a6040]), mauMu: rnd(C_CLOTH), mauMat: rnd(C_EYE) };
      draw(); show();
    }
    function finish() {
      if (dress(N.ao)) delete N.quan;
      G.S.ngoai = N;
      if (pv && pv.shot) { try { G.avPicSave(N, pv.shot('full', 320), pv.shot('face', 192)); } catch (e) {} }
      if (!G.S.nhanVat || G.S.nhanVat === 'custom') G.S.nhanVat = 'han';   // máy không có 3D: hình 2D có sẵn
      G.S.ten = (nameIn.value || '').replace(/^\s+|\s+$/g, '') || (N.g === 'm' ? 'Han' : 'Minh');
      G.save();
      if (pv) pv.dispose();
      close();
      if (cb) cb();
    }
    root.appendChild(G.el('div.cr3',
      stage = G.el('div.cr3-stage', cv, wait,
        G.el('div.cr3-turn', G.el('button.cr3-rb', { 'aria-label': 'Xoay trái', onclick: function () { if (pv) pv.turn(-0.8); } }, '‹'),
          G.el('button.cr3-rb', { 'aria-label': 'Xoay phải', onclick: function () { if (pv) pv.turn(0.8); } }, '›'))),
      G.el('div.cr3-side',
        G.el('div.cr3-head', G.el('div.kicker', 'Bắt đầu'), G.el('h1', 'Tạo nhân vật của bạn'),
          G.el('button.btn.sm.cr3-rand', { onclick: random }, G.ic3('sparkles', 'ic3-s'), ' Ngẫu nhiên')),
        tabs, body,
        G.el('label.cr-label', 'Tên của bạn', nameIn),
        G.el('button.btn.seal.big1.cr-go', { onclick: finish }, 'Xong, vào thành phố ›'),
        G.cloudReady && G.cloudReady() ? G.el('button.btn.ghost.cr-cloud', { onclick: function () {
          G.openCloudLogin(function () { if (G.S.nhanVat) { if (pv) pv.dispose(); close(); G.renderLobby(); } });
        } }, G.ic3('cloud', 'ic3-s'), ' Đã học trên máy khác? Đăng nhập để lấy tiến độ') : null)
    ));
    draw();
    window.scrollTo(0, 0);
    G.need3d(function () {
      if (!window.THREE || !G.R3 || !G.R3.preview) { wait.textContent = 'Máy này chưa dựng được hình 3D.'; return; }
      G.loadScript('data/avatar_parts.js', function () {
        pv = G.R3.preview(cv, function () { wait.style.display = 'none'; });
        G.R3.creator = pv;
        show();
      });
    });
  };

  function open2d(cb) {
    done = cb;
    if (G.S.nhanVat === 'kai' && CHARS.indexOf(KAI) < 0) CHARS.push(KAI);
    pick = G.S.nhanVat && G.S.nhanVat !== 'custom' ? G.S.nhanVat : 'han';
    var root = document.getElementById('create');
    document.getElementById('lobby').style.display = 'none';
    document.getElementById('play').style.display = 'none';
    root.style.display = 'block';
    root.innerHTML = '';
    nameIn = G.el('input.cr-name', { type: 'text', maxLength: 14, placeholder: 'Để trống thì dùng tên nhân vật', value: G.S.ten || '' });
    var grid = G.el('div.cr-chars');
    function draw() {
      grid.innerHTML = '';
      CHARS.forEach(function (c) {
        grid.appendChild(G.el('button.cr-pre' + (pick === c.id ? '.on' : ''), { onclick: function () { pick = c.id; draw(); } },
          G.imgEl(c.img, 'cr-pre-img'), G.el('b', c.name), G.el('span.small.faint', c.note)));
      });
    }
    draw();
    root.appendChild(G.el('div.cr-wrap',
      G.el('div.cr-top', G.el('div.kicker', 'Bắt đầu'), G.el('h1', 'Chọn nhân vật của bạn'),
        G.el('p.small.faint', 'Nhân vật sẽ sống ở Brightford, đi bộ hoặc đi xe buýt, xe đưa đón tới trường và học tiếng Anh mỗi ngày.')),
      grid,
      G.el('label.cr-label', 'Tên của bạn (không bắt buộc)', nameIn),
      G.el('button.btn.seal.big1.cr-go', { onclick: finish }, 'Vào học ngay ›'),
      // đã học ở máy khác: đăng nhập để lấy tiến độ trên mây, khỏi tạo lại từ đầu
      G.cloudReady && G.cloudReady() ? G.el('button.btn.ghost.cr-cloud', { onclick: function () {
        G.openCloudLogin(function () { if (G.S.nhanVat) { close(); G.renderLobby(); } });
      } }, G.ic3('cloud', 'ic3-s'), ' Đã học trên máy khác? Đăng nhập để lấy tiến độ') : null
    ));
    window.scrollTo(0, 0);
  }

  function close() { document.getElementById('create').style.display = 'none'; }
  function finish() {
    var c = null; for (var i = 0; i < CHARS.length; i++) if (CHARS[i].id === pick) c = CHARS[i];
    G.S.nhanVat = pick;
    G.S.ten = (nameIn.value || '').replace(/^\s+|\s+$/g, '') || c.name;
    G.save();
    close();
    if (done) done();
  }

  /* Lời mở đầu sau khi tạo nhân vật */
  G.introStory = function (cb) {
    var lines = [
      G.S.nhanVat === 'kai' ? 'Chào ' + G.playerName() + '! Bạn là một robot nhỏ vừa được gửi tới Brightford để học tiếng Anh.'
        : 'Chào ' + G.playerName() + '! Cô là cô Luna, cô hướng dẫn đứng trước nhà bạn. Cần gì cứ quay về hỏi cô nhé!',
      'Bạn vừa chuyển tới Brightford, một thị trấn nhỏ ở nước Mỹ tương lai. Ở đây ai cũng nói tiếng Anh.',
      'Hôm nay là ngày đầu đi học ở Trường Anh ngữ. Nhà bạn ở khu phố Maple, trường ở Khuôn viên phía dưới Trung tâm.',
      G.S.dauVao ? 'Mỗi ngày có 5 nhiệm vụ ở thẻ góc phải: học bài ở trường, đọc truyện, nói chuyện với người dân, ôn câu, học 10 từ. Ghim đỏ trên bản đồ nhỏ dẫn bạn tới việc tiếp theo.'
        : 'Việc đầu tiên: tới trường làm bài xếp lớp. Bài tự điều chỉnh theo bạn (Từ vựng, Nghe, Đọc, Giao tiếp, Nói), xong là cô xếp bạn vào lớp vừa sức.'
    ];
    if (!G.S.dauVao) lines.push('Đi theo ghim đỏ trên bản đồ nhỏ: qua cầu sang Trung tâm rồi xuống Khuôn viên. Muốn nhanh thì gọi xe đưa đón ở trước nhà.');
    if (G.S.dauVao && G.S.dauVao.lv <= 1) lines.push('Bạn mới bắt đầu nên mình sẽ dẫn bạn học Tầng 1 · Nền tảng trước: phát âm và những từ dùng nhiều nhất. Câu nào cũng có nghĩa tiếng Việt, bấm nút con rùa để nghe chậm.');
    else if (G.S.dauVao && G.S.dauVao.lv === 2) lines.push('Bạn học ở Tầng 2 · A1: 4 phòng, 16 buổi. Mỗi buổi khoảng 30–40 phút: Học, Luyện, rồi Kiểm tra.');
    else if (G.S.dauVao && G.S.dauVao.lv >= 3) lines.push('Trình độ của bạn từ A2: bạn học tiếp ở Tầng 3 · A2 – B1. Các tầng dưới vẫn mở nếu muốn ôn lại.');
    if (G.S.dauVao) lines.push(lines.splice(3, 1)[0]);   // nói trình độ trước, nhiệm vụ hôm nay sau cùng (ngay trước khi ra phố)
    var i = 0, txt = G.el('p.st-text'), pic = G.el('div.st-kai');
    pic.appendChild(G.imgEl('luna_follow.png', 'st-kai-img'));
    var btn = G.el('button.btn.seal.big1', { onclick: next }, 'Tiếp ›');
    var wrap = G.el('div.modal', G.el('div.choose.story', pic, txt, btn));
    function next() {
      if (i >= lines.length) { document.body.removeChild(wrap); if (cb) cb(); return; }
      txt.textContent = lines[i];
      i++;
      if (i === lines.length) btn.textContent = 'Ra khỏi nhà ›';
    }
    document.body.appendChild(wrap);
    next();
  };
})();
