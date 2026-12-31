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
  var SETS = {
    f: [
      { name: 'Nhập học', ao: 'sh', quan: 'd', giay: 'd', mauAo: 0 },
      { name: 'Câu lạc bộ', ao: 'b', quan: 'b', giay: 'b', mauAo: 0 },
      { name: 'Thư viện', ao: 'a', quan: 'a', giay: 'a', mauAo: 0 },
      { name: 'Nơ đỏ', ao: 'd', quan: 'd', giay: 'b', mauAo: 0 },
      { name: 'Dạ hội', ao: 'g', quan: 'a', giay: 'g', mauAo: 0 },
      { name: 'Mây xanh', ao: 'hf', quan: 'a', giay: 'hf', mauAo: 0xa6bfe8 }
    ],
    m: [
      { name: 'Nhập học', ao: 'bm', quan: 'bm', giay: 'bm', mauAo: 0 },
      { name: 'Câu lạc bộ', ao: 'hm', quan: 'hm', giay: 'c', mauAo: 0x344b83 },
      { name: 'Dã ngoại', ao: 'c', quan: 'c', giay: 'c', mauAo: 0 },
      { name: 'Đỏ rượu', ao: 'hm', quan: 'sk', giay: 'sk', mauAo: 0x882443 },
      { name: 'Mùa thu', ao: 'c', quan: 'c', giay: 'c', mauAo: 0x92765b },
      { name: 'Tuyết trắng', ao: 'hm', quan: 'bm', giay: 'bm', mauAo: 0 }
    ]
  };
  function wear(n, set) {
    n.ao = set.ao; n.quan = set.quan; n.giay = set.giay;
    n.mauAo = set.mauAo; n.mauQuan = n.mauGiay = 0;
    return n;
  }
  function def(g) { return wear({ g: g, toc: g === 'm' ? 'hm' : 'a', mat: 'vui' }, SETS[g][0]); }
  function can3d() {
    if (!(G.real3dOn && G.real3dOn() && G.need3d)) return false;
    if (GL === null) { try { var c = document.createElement('canvas'); GL = !!(c.getContext('webgl') || c.getContext('experimental-webgl')); } catch (e) { GL = false; } }
    return GL;
  }
  var GL = null;   // dò WebGL một lần (Sảnh vẽ lại nhiều lần, mỗi lần tạo ngữ cảnh mới là phí)
  G.can3dAvatar = can3d;
  function dress(ao) { return ao === 'e' || ao === 'f' || ao === 'g'; }   // váy liền (cùng R3.avDress)
  function hex(n) { return '#' + ('000000' + n.toString(16)).slice(-6); }

  /* Chia từng bước (anh Han 30/12/2026: "đừng có đùng một cái xuất hiện nguyên đống này"): mỗi màn một câu hỏi, một nhóm lựa chọn.
     Giới tính → Tóc → Nét mặt → Trang phục (Áo / Quần / Giày) → Nón → Tên. Màu là lớp thứ hai của bước, chỉ hiện khi bấm "Màu". */
  var ages=[['young','Dưới 18','Trẻ trung'],['adult','18–34','Thanh niên'],['mid','35–54','Trung niên'],['older','55+','Lớn tuổi']];
  function ageStyle(n,age){
    var male=n.g==='m',which=age==='older'?3:age==='mid'?2:age==='adult'?1:0;
    n.ageStyle=age;n.mauToc=[0x422d24,0x33211d,0x493b34,0xa8a39e][which];
    n.toc=(male?['hm','c','bm','c']:['a','d','sh','b'])[which];
    n.mat=which>1?'binh':'vui';
    wear(n,SETS[n.g][which===0?0:which===1?1:which===2?2:male?4:5]);
    return n;
  }
  var STEPS = [
    { id:'age',t:'Chọn tuổi nhân vật',s:'Chọn nhóm tuổi gần với bạn hoặc kiểu nhân vật bạn thích. Không ảnh hưởng đến lớp học.',zoom:1 },
    { id: 'gt', t: 'Bạn là nam hay nữ?', s: 'Đổi sau vẫn được.' },
    { id: 'toc', t: 'Chọn kiểu tóc', s: 'Vuốt nhân vật để xem từ phía sau.', zoom: 1, mau: ['mauToc', 'Màu tóc'] },
    { id: 'mat', t: 'Chọn nét mặt', zoom: 1, mau: ['mauMat', 'Màu mắt'] },
    { id: 'do', t: 'Chọn trang phục' },
    { id: 'mu', t: 'Đội nón không?', zoom: 1, mau: ['mauMu', 'Màu nón'] },
    { id: 'ten', t: 'Đặt tên cho nhân vật', s: 'Người dân ở thành phố sẽ gọi bạn bằng tên này.' }
  ];
  var PARTS = [['set', 'Cả bộ'], ['ao', 'Áo', 'mauAo'], ['quan', 'Quần', 'mauQuan'], ['giay', 'Giày', 'mauGiay']];

  G.openCreator = function (cb) {
    if (!can3d()) { open2d(cb); return; }
    var root = document.getElementById('create');
    document.getElementById('lobby').style.display = 'none';
    document.getElementById('play').style.display = 'none';
    root.style.display = 'block'; root.innerHTML = '';
    var N = G.S.ngoai ? JSON.parse(JSON.stringify(G.S.ngoai)) : def('f');
    if(!N.ageStyle&&G.S.ngoai)N.ageStyle="adult";
    if(!N.ageStyle)ageStyle(N,G.isKid&&G.isKid()?'young':'adult');
    var step = 0, mode = 'kieu', part = 'set', pv = null, stage = null, cv = G.el('canvas.cr3-cv', { 'aria-label': 'Nhân vật của bạn, vuốt ngang để xoay' });
    var wait = G.el('div.cr3-wait', 'Đang dựng nhân vật 3D…');
    var nameIn = G.el('input.cr-name', { type: 'text', maxLength: 14, placeholder: 'Tên nhân vật của bạn', value: G.S.ten || '',
      onkeydown: function (e) { if (e.keyCode === 13) finish(); } });
    var head = G.el('div.cr3-head'), body = G.el('div.cr3-body'), foot = G.el('div.cr3-foot');
    var pending = true;
    function show() {
      pending = true;
      if (pv) pv.set(G.R3.avLook(N));
    }
    function swapG(g) {   // đổi giới tính: giữ tóc, nón, nét mặt, màu
      var d = ageStyle(def(g),N.ageStyle), k = ['toc', 'mauToc', 'mat', 'mauMat', 'mu', 'mauMu'];
      d.skin=N.skin||0;
      if (N.toc === ageStyle(def(N.g),N.ageStyle).toc) k.shift();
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
    function seg(list, cur, fn) {   // thanh chọn nhỏ: Kiểu / Màu, Áo / Quần / Giày
      return G.el('div.cr3-seg', { role: 'tablist' }, list.map(function (x) {
        return G.el('button.cr3-tab' + (cur === x[0] ? '.on' : ''), { role: 'tab', 'aria-selected': cur === x[0] ? 'true' : 'false',
          onclick: function () { fn(x[0]); G.sfx && G.sfx('tab'); draw(); } }, x[1]);
      }));
    }
    function go(i) {
      step = Math.max(0, Math.min(STEPS.length - 1, i)); mode = 'kieu'; part = 'set';
      var zm = !!STEPS[step].zoom;
      if (pv) pv.zoom(zm);
      stage.className = 'cr3-stage' + (zm ? ' zoom' : '');
      draw();
      if (G.viewIn) G.viewIn(body);
      if (STEPS[step].id === 'ten') setTimeout(function () { try { nameIn.focus(); } catch (e) {} }, 300);
    }
    function draw() {
      var S = STEPS[step], n = STEPS.length;
      head.innerHTML = '';
      var bars = G.el('div.cr3-prog', { 'aria-hidden': 'true' });
      for (var i = 0; i < n; i++) bars.appendChild(G.el('i' + (i < step ? '.done' : i === step ? '.on' : '')));
      head.appendChild(G.el('div.cr3-top', G.el('div.kicker', 'Bước ' + (step + 1) + ' / ' + n), bars));
      var title = G.el('div.cr3-title', G.el('h1', S.t));
      if (S.id === 'do') title.appendChild(seg([['f', 'Nữ'], ['m', 'Nam']], N.g, function (g) {
        if (g !== N.g) { N = swapG(g); part = 'set'; mode = 'kieu'; show(); }
      }));
      head.appendChild(title);
      if (S.s) head.appendChild(G.el('p.small.faint.cr3-sub', S.s));

      body.innerHTML = '';
      var grid = G.el('div.cr3-grid'), ck = null, cl = null, list = null, segs = G.el('div.cr3-segs');
      if(S.id==='age'){
        grid.className='cr3-grid age-choices';
        ages.forEach(function(a){grid.appendChild(pickBtn(a[1],N.ageStyle===a[0],function(){ageStyle(N,a[0]);},a[2]));});
        body.appendChild(grid);
      } else if (S.id === 'gt') {
        grid.className = 'cr3-grid big';
        grid.appendChild(pickBtn('Nữ', N.g === 'f', function () { if (N.g !== 'f') N = swapG('f'); }));
        grid.appendChild(pickBtn('Nam', N.g === 'm', function () { if (N.g !== 'm') N = swapG('m'); }));
        body.appendChild(grid);
        body.appendChild(G.el('b','Màu da'));body.appendChild(swatches([0,0xffede2,0xf6d1ae,0xddab89,0xb87b59,0x875643],'skin'));
      } else if (S.id === 'ten') {
        body.appendChild(G.el('label.cr-label', 'Tên của bạn', nameIn));
      } else {
        if (S.id === 'do') {
          var parts = PARTS.filter(function (p) { return !(p[0] === 'quan' && dress(N.ao)); });   // váy liền: không chọn quần
          if (part === 'quan' && dress(N.ao)) part = 'set';
          segs.appendChild(seg(parts, part, function (v) { part = v; mode = 'kieu'; }));
          for (var j = 0; j < PARTS.length; j++) if (PARTS[j][0] === part) ck = PARTS[j][2];
          cl = 'Màu';
          list = C_CLOTH;
        } else if (S.mau && (S.id !== 'mu' || N.mu)) { ck = S.mau[0]; cl = S.mau[1]; list = S.id === 'toc' ? C_HAIR : S.id === 'mat' ? C_EYE : C_CLOTH; }
        if (S.id === 'mu' && !N.mu) mode = 'kieu';
        if (ck) segs.appendChild(seg([['kieu', 'Kiểu'], ['mau', cl]], mode, function (v) { mode = v; }));
        if (segs.firstChild) body.appendChild(segs);
        if (mode === 'mau' && ck) body.appendChild(swatches(list, ck));
        else {
          if (S.id === 'toc') HAIRS.forEach(function (h, i) { grid.appendChild(pickBtn('Kiểu ' + (i + 1), N.toc === h, function () { N.toc = h; })); });
          else if (S.id === 'mat') FACES.forEach(function (f) { grid.appendChild(pickBtn(f[1], (N.mat || 'binh') === f[0], function () { N.mat = f[0]; })); });
          else if (S.id === 'mu') HATS.forEach(function (h) { grid.appendChild(pickBtn(h[1], (N.mu || '') === h[0], function () { N.mu = h[0]; })); });
          else if (part === 'set') {
            grid.className = 'cr3-grid cr3-sets';
            SETS[N.g].forEach(function (s, i) {
              var on = N.ao === s.ao && N.giay === s.giay && (dress(s.ao) || (N.quan === s.quan && !N.mauQuan)) &&
                (N.mauAo || 0) === s.mauAo && !N.mauGiay;
              var btn = pickBtn(s.name, on, function () { wear(N, s); });
              btn.setAttribute('aria-pressed', String(on));
              btn.insertBefore(G.el('img', { src: G.assetUrl('h_set_' + N.g + i + '.webp'), alt: '' }), btn.firstChild);
              grid.appendChild(btn);
            });
          }
          else OUT[N.g][part].forEach(function (id, i) {
            var isD = part === 'ao' && dress(id);
            grid.appendChild(pickBtn((isD ? 'Váy ' : 'Kiểu ') + (i + 1), N[part] === id, function () { N[part] = id; if (part === 'ao' && !isD && !N.quan) N.quan = OUT[N.g].quan[0]; }, isD ? 'váy liền' : null));
          });
          body.appendChild(grid);
        }
      }

      foot.innerHTML = '';
      var last = step === n - 1;
      foot.appendChild(G.el('div.cr3-nav',
        step > 0 ? G.el('button.btn.ghost.cr3-back', { onclick: function () { go(step - 1); } }, '‹ Quay lại') : null,
        last ? G.el('button.btn.seal.big1.cr-go', { onclick: finish }, G.S.nhanVat?'Lưu nhân vật':'Tiếp › Hướng dẫn vào lớp')
          : G.el('button.btn.seal.big1.cr3-next', { onclick: function () { go(step + 1); } }, 'Tiếp ›')));
      if (step === 0) {
        foot.appendChild(G.el('div.cr3-alt',
          G.el('button.btn.ghost.sm.cr3-rand', { onclick: random }, G.ic3('sparkles', 'ic3-s'), ' Chọn ngẫu nhiên'),
          G.cloudReady && G.cloudReady() ? G.el('button.btn.ghost.sm.cr-cloud', { onclick: function () {
            G.openCloudLogin(function () { if (G.S.nhanVat) { if (pv) pv.dispose(); close(); G.renderLobby(); } });
          } }, G.ic3('cloud', 'ic3-s'), ' Đã học trên máy khác? Đăng nhập') : null));
      }
    }
    function rnd(a) { return a[Math.floor(Math.random() * a.length)]; }
    function random() {   // ngẫu nhiên cả bộ rồi nhảy tới bước đặt tên: ai muốn sửa thì bấm Quay lại
      var g = rnd(['f', 'm']), o = OUT[g];
      N = { ageStyle:N.ageStyle, skin:N.skin, g: g, toc: rnd(HAIRS), ao: rnd(o.ao), quan: rnd(o.quan), giay: rnd(o.giay), mu: Math.random() < 0.4 ? rnd(HATS)[0] : '', mat: rnd(FACES)[0],
        mauToc: rnd(C_HAIR), mauAo: rnd(C_CLOTH), mauQuan: rnd(C_CLOTH), mauGiay: rnd([0, 0, 0x2a2e38, 0xf0ece4, 0x8a6040]), mauMu: rnd(C_CLOTH), mauMat: rnd(C_EYE) };
      show(); go(STEPS.length - 1);
    }
    function finish() {
      if (dress(N.ao)) delete N.quan;
      G.S.ngoai = N; G.outfitChanged = true;
      if (!pending && pv && pv.shot) { try { G.avPicSave(N, pv.shot('full', 320), pv.shot('face', 192)); } catch (e) {} }
      if (!G.S.nhanVat || G.S.nhanVat === 'custom') G.S.nhanVat = 'han';   // máy không có 3D: hình 2D có sẵn
      G.S.ten = (nameIn.value || '').replace(/^\s+|\s+$/g, '') || (N.g === 'm' ? 'Han' : 'Minh');
      G.save();
      if (pv) pv.dispose();
      close();
      if (cb) cb();
    }
    root.appendChild(G.el('div.cr3',
      stage = G.el('div.cr3-stage', { style: { backgroundImage: 'url(' + G.assetUrl('h_campus.webp') + ')' } }, cv, wait,
        G.el('div.cr3-school', G.el('img', { src: G.assetUrl('h_badge.webp'), alt: '' }), 'ĐẠI HỌC H'),
        G.el('div.cr3-turn', G.el('button.cr3-rb', { 'aria-label': 'Xoay trái', onclick: function () { if (pv) pv.turn(-0.8); } }, '‹'),
          G.el('button.cr3-rb', { 'aria-label': 'Xoay phải', onclick: function () { if (pv) pv.turn(0.8); } }, '›'))),
      G.el('div.cr3-side', head, body, foot)
    ));
    draw();
    window.scrollTo(0, 0);
    G.need3d(function () {
      if (!window.THREE || !G.R3 || !G.R3.preview) { wait.textContent = 'Máy này chưa dựng được hình 3D.'; return; }
      G.loadScript('data/avatar_parts.js', function () {
        if (!cv.isConnected || root.style.display === 'none') return;
        pv = G.R3.preview(cv, function () { pending = false; wait.style.display = 'none'; });
        G.R3.creator = pv;
        pv.zoom(!!STEPS[step].zoom);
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
      G.el('label.cr-label','Nhóm tuổi nhân vật',G.el('select.cr-name',{onchange:function(){G.S.avatarAge=this.value;}},ages.map(function(a){return G.el('option',{value:a[0],selected:a[0]===(G.S.avatarAge||'adult')},a[1]+' · '+a[2]);}))),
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
    if(!G.S.ngoai||G.S.avatarAge)G.S.ngoai=ageStyle(def(pick==='minh'?'m':'f'),G.S.avatarAge||'adult');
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
