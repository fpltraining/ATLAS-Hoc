/* Nhạc nền theo đài (anh Han 30/12/2026: "thêm nhạc vô để như một con game thực sự").
   Nguồn: 4 bản piano tự soạn của game + nhạc CC0 / CC BY trên OpenGameArt (ghi nguồn ở game/music/CREDITS.md), tệp ở game/music/.
   Nguyên tắc (tâm lý học âm nhạc, xem CLAUDE.md mục Nhạc nền):
   - Học, đọc, nói, kiểm tra, đi xe: tắt hẳn (nhạc, nhất là nhạc có lời, tranh trí nhớ làm việc với câu đang học); có giọng đọc thì nhỏ hẳn lại.
   - Đài "Tự chọn" (mặc định) đổi theo nơi, giờ, thời tiết: sáng guitar vui, trưa chiều guitar / piano, tối piano chậm / lo-fi,
     mưa piano mưa, quán cà phê jazz, Trường Lạc trấn nhạc Á Đông, đồng cỏ guitar mộc. Nhịp vừa, không lời, âm lượng thấp dưới tiếng phố.
   - Đài tự chọn có khoảng lặng 20–60 giây giữa hai bài khi đi ngoài phố (đỡ nhàm, tiếng phố được thở); người học chọn đài trong
     điện thoại thì phát liền.
   Chọn đài, qua bài, dừng, âm lượng: app Nhạc trong điện thoại (js/phone.js). Bật/tắt: Sảnh → Cài đặt (G.S.caiDat.nhac). */
var G = window.G || (window.G = {});

(function () {
  /* bài: f tệp, n tên, a tác giả, l giấy phép ('' = nhạc của game) */
  var T = {
    sang: { f: 'piano_sang_v1.mp3', n: 'Sáng ở Maple', a: 'ConnectLife', l: '' },
    pho: { f: 'piano_pho_v1.mp3', n: 'Phố chiều', a: 'ConnectLife', l: '' },
    mua: { f: 'piano_mua_v1.mp3', n: 'Mưa nhẹ', a: 'ConnectLife', l: '' },
    dem: { f: 'piano_dem_v1.mp3', n: 'Đêm yên', a: 'ConnectLife', l: '' },
    august: { f: 'piano_august.mp3', n: 'Another August', a: 'cynicmusic', l: 'CC0' },
    cider: { f: 'guitar_cider.mp3', n: 'Apple Cider', a: 'Zane Little', l: 'CC0' },
    fire: { f: 'guitar_fire.mp3', n: 'A Small Fire Will Do', a: 'Trex0n', l: 'CC0' },
    sunset: { f: 'guitar_sunset.mp3', n: 'Sunset Plains', a: 'Yoiyami', l: 'CC0' },
    stones: { f: 'guitar_stones.mp3', n: 'Stepping Stones', a: 'Matthew Pablo', l: 'CC BY 3.0' },
    fireplace: { f: 'guitar_fireplace.mp3', n: 'A Warm Fireplace', a: 'MouthlessGames', l: 'CC BY 3.0' },
    lchill: { f: 'lofi_chill.mp3', n: 'Chill Lofi', a: 'omfgdude', l: 'CC0' },
    lagain: { f: 'lofi_again.mp3', n: 'Lofi Again', a: 'omfgdude', l: 'CC0' },
    lhiphop: { f: 'lofi_hiphop.mp3', n: 'Lofi Hip Hop', a: 'omfgdude', l: 'CC0' },
    ltea: { f: 'lofi_tea.mp3', n: 'A Cup of Tea', a: 'TAD', l: 'CC0' },
    lbar: { f: 'lofi_bartender.mp3', n: 'Bartender', a: 'TAD', l: 'CC0' },
    lcat: { f: 'lofi_catcafe.mp3', n: 'Cat Caffe', a: 'TAD', l: 'CC0' },
    l2am: { f: 'lofi_2am.mp3', n: 'Since 2 A.M.', a: 'TAD', l: 'CC0' },
    jcloudy: { f: 'jazz_cloudy.mp3', n: 'A Cloudy Morning', a: 'Matthew Pablo', l: 'CC BY 3.0' },
    jcoffee: { f: 'jazz_coffee.mp3', n: 'Coffee Black', a: 'GrimFrenzy', l: 'CC BY 3.0' },
    jvibes: { f: 'jazz_vibes.mp3', n: 'Jazzy Vibes #36', a: 'Tri-Tachyon', l: 'CC BY 4.0' },
    blue: { f: 'vui_bluebonnet.mp3', n: 'Bluebonnet', a: 'Kistol', l: 'CC0' },
    catmint: { f: 'vui_catmint.mp3', n: 'Catmint', a: 'Kistol', l: 'CC0' },
    daisy: { f: 'vui_daisy.mp3', n: 'Daisy', a: 'Kistol', l: 'CC0' },
    orient: { f: 'dong_oriental.mp3', n: 'Asian Oriental', a: 'Tozan', l: 'CC0' },
    liyan: { f: 'dong_liyan.mp3', n: 'Liyan', a: 'elerya', l: 'CC BY 3.0' },
    dynasty: { f: 'dong_dynasty.mp3', n: 'Sunrise in the Dynasty', a: 'Yottabyte1024', l: 'CC BY 3.0' },
    mixia: { f: 'dong_mixia.mp3', n: 'Cold to Lukewarm Mixia', a: 'Spring Spring', l: 'CC BY 3.0' }
  };
  /* đài: ic icon 3D, d mô tả ngắn (hiện trong app Nhạc) */
  var ST = {
    auto: { n: 'Tự chọn theo nơi', ic: 'radio', d: 'Đổi theo giờ, thời tiết và nơi bạn đứng' },
    piano: { n: 'Piano chill', ic: 'piano', d: 'Chậm, êm: hợp buổi tối, trời mưa', t: ['sang', 'pho', 'mua', 'dem', 'august'] },
    guitar: { n: 'Guitar mộc', ic: 'guitar', d: 'Acoustic ấm, như quán ven đường', t: ['cider', 'fire', 'sunset', 'stones', 'fireplace'] },
    lofi: { n: 'Lo-fi tập trung', ic: 'headphone', d: 'Nhịp đều, không lời: ôn bài, đọc truyện xong nghe thư giãn', t: ['lchill', 'ltea', 'lcat', 'lagain', 'lhiphop', 'lbar', 'l2am'] },
    jazz: { n: 'Jazz quán cà phê', ic: 'sax', d: 'Không khí quán cà phê Âu Mỹ', t: ['jcloudy', 'jcoffee', 'jvibes'] },
    vui: { n: 'Vui tươi', ic: 'notes', d: 'Sáng sủa, nhẹ nhàng: buổi sáng, đi dạo', t: ['blue', 'catmint', 'daisy'] },
    dong: { n: 'Á Đông', ic: 'tea', d: 'Đàn tranh, sáo: hợp Trường Lạc trấn', t: ['orient', 'liyan', 'dynasty', 'mixia'] },
    none: { n: 'Chỉ tiếng phố', ic: 'leaf', d: 'Tắt nhạc, nghe chim, mưa, người qua lại' }
  };
  var VOL = 0.34, DUCK = 0.12;   // nhân với âm lượng người chọn (mặc định 0,6 → 0,2 như cũ); giọng đọc: còn 12%
  var el = new Audio(), gain = null, routed = false, cur = '', curSt = '', level = 0, loading = '', blobs = {}, turn = 0, gapT = 0, userPause = false;
  el.preload = 'none';

  function cd() { return (G.S && G.S.caiDat) || {}; }
  function enabled() { var c = cd(); return c.nhac !== false && c.amThanh !== false && c.dai !== 'none' && !userPause; }
  function station() { var s = cd().dai; return ST[s] && s !== 'none' ? s : 'auto'; }
  function userVol() { var v = cd().amNhac; return typeof v === 'number' ? Math.max(0, Math.min(1, v)) : 0.6; }
  function visible(id) { var e = document.getElementById(id); return !!(e && e.getClientRects().length); }
  /* đang học / đọc / nói chuyện / kiểm tra / đi xe thì im lặng */
  function quietNow() {
    if (document.hidden) return true;
    var pn = document.getElementById('panel');
    if (pn && /\bopen\b/.test(pn.className)) return true;
    var rd = document.getElementById('ride');
    if (rd && rd.innerHTML && rd.style.display !== 'none' && rd.getClientRects().length) return true;
    if (G._placementOpen || G._phoneCall) return true;
    if (G.listening && G.listening()) return true;
    return !(visible('play') || visible('lobby') || visible('create'));
  }
  function sceneId() { return G.sceneNow ? G.sceneNow() : ''; }
  /* đài Tự chọn: danh sách theo nơi, buổi, thời tiết (giờ Việt Nam) */
  function autoList() {
    var part = G.dayPart ? G.dayPart() : 'trua', rain = G.weather && G.weather() === 'rain', sc = sceneId() || '';
    var night = part === 'toi' || part === 'hoanghon';
    if (visible('create')) return ['blue', 'catmint', 'daisy'];
    if (visible('lobby') && !visible('play')) return night ? ['dem', 'l2am', 'ltea'] : ['ltea', 'lchill', 'pho', 'lcat'];
    if (G.lang && G.lang() === 'zh') return rain ? ['mixia', 'mua', 'liyan'] : night ? ['liyan', 'dem', 'mixia'] : ['orient', 'dynasty', 'liyan', 'mixia'];
    if (sc === 'cafe_en') return ['jcloudy', 'jcoffee', 'jvibes'];
    if (G.countryNow && G.countryNow() > 0) return night ? ['dem', 'fireplace'] : ['sunset', 'fire', 'august', 'cider'];
    if (rain) return ['mua', 'dem', 'lchill', 'august'];
    if (night) return ['dem', 'l2am', 'fireplace', 'august'];
    if (part === 'sang') return ['sang', 'cider', 'blue', 'stones', 'daisy'];
    return ['pho', 'cider', 'catmint', 'stones', 'sunset', 'lcat'];
  }
  function playlist() { var s = station(); return s === 'auto' ? autoList() : ST[s].t; }
  function outdoors() { return visible('play') && !visible('lobby'); }

  /* đi qua WebAudio để chỉnh được âm lượng trên iPhone/iPad (Safari bỏ qua audio.volume) */
  function route() {
    if (routed) return;
    var a = G.audioCtx && G.audioCtx();
    if (!a || !a.createMediaElementSource) return;
    try { var src = a.createMediaElementSource(el); gain = a.createGain(); gain.gain.value = 0; src.connect(gain); gain.connect(a.destination); routed = true; } catch (e) { gain = null; }
  }
  function apply() {
    if (gain) { var a = G.audioCtx(); gain.gain.setTargetAtTime(level, a.currentTime, 0.25); }
    else { try { el.volume = Math.max(0, Math.min(1, level)); } catch (e) { /* bỏ qua */ } }
  }

  /* tải cả tệp một lần (service worker giữ lại, mất mạng vẫn nghe được), phát từ bộ nhớ */
  function load(key) {
    var tr = T[key]; if (!tr) return;
    if (blobs[key]) { el.src = blobs[key]; cur = key; return; }
    if (loading === key) return;
    loading = key;
    var x = new XMLHttpRequest();
    x.open('GET', 'music/' + tr.f); x.responseType = 'blob';
    x.onload = function () {
      loading = '';
      if (x.status !== 200 || !x.response) return;
      try { blobs[key] = URL.createObjectURL(x.response); } catch (e) { blobs[key] = 'music/' + tr.f; }
      if (loading === '' && (!cur || el.paused || cur === key)) { el.src = blobs[key]; cur = key; tick(); }
    };
    x.onerror = function () { loading = ''; };
    x.send();
  }
  function nextKey() {
    var pl = playlist(); turn++;
    var k = pl[turn % pl.length];
    if (k === cur && pl.length > 1) { turn++; k = pl[turn % pl.length]; }
    return k;
  }
  el.addEventListener('ended', function () {
    // đài Tự chọn ngoài phố: lặng một quãng rồi mới sang bài (như game thế giới mở), đài người học chọn thì phát liền
    gapT = station() === 'auto' && outdoors() ? 20 + Math.random() * 40 : 1.5;
    var k = nextKey(); cur = ''; load(k); cur = k;
    if (G._musicUi) G._musicUi();
  });

  function tick() {
    var want = enabled() && !quietNow();
    var target = want ? (G.voiceBusy && G.voiceBusy() ? DUCK : 1) * VOL * userVol() : 0;
    if (gapT > 0) { gapT -= 0.7; if (gapT > 0) target = 0; }
    if (want && gapT <= 0) {
      var pl = playlist(), st = station();
      if (st !== curSt) { curSt = st; if (cur && pl.indexOf(cur) < 0) { el.pause(); cur = ''; } }   // đổi đài: bài mới ngay
      if (!cur || (el.paused && pl.indexOf(cur) < 0)) { var k0 = pl[turn % pl.length]; cur = ''; load(k0); cur = k0; }   // buổi / thời tiết / nơi đổi lúc đang dừng
      if (cur && el.paused && el.src && blobs[cur] && el.src === blobs[cur]) { var p = el.play(); if (p && p.catch) p.catch(function () { /* chờ chạm màn hình */ }); }
    }
    level += (target - level) * (target > level ? 0.25 : 0.6);   // vào từ từ, vào học thì tắt nhanh
    if (Math.abs(target - level) < 0.004) level = target;
    apply();
    if (level === 0 && !el.paused && (!want || gapT > 0)) el.pause();
  }

  // iPhone/iPad chỉ cho phát sau khi chạm: lần chạm đầu nối WebAudio rồi phát luôn
  function unlock() { route(); tick(); }
  document.addEventListener('touchend', unlock, { passive: true });
  document.addEventListener('click', unlock);
  document.addEventListener('visibilitychange', tick);
  setInterval(tick, 700);

  function setCd(k, v) { G.S.caiDat = G.S.caiDat || {}; G.S.caiDat[k] = v; G.save(); }
  G.musicOn = function () { var c = cd(); return c.nhac !== false && c.amThanh !== false; };
  G.setMusic = function (on) { setCd('nhac', !!on); userPause = false; tick(); };
  G.MUSIC_TRACKS = T;
  G.MUSIC_STATIONS = ST;
  G.musicStation = function () { var s = cd().dai; return ST[s] ? s : 'auto'; };
  G.musicSetStation = function (s) {
    if (!ST[s]) return;
    setCd('dai', s); if (s !== 'none' && cd().nhac === false) setCd('nhac', true);
    userPause = false; gapT = 0;
    if (s !== 'none') { var pl = playlist(); turn = Math.floor(Math.random() * pl.length); el.pause(); cur = ''; curSt = ''; }
    tick(); if (G._musicUi) G._musicUi();
  };
  G.musicNext = function () { gapT = 0; userPause = false; el.pause(); var k = nextKey(); cur = ''; load(k); cur = k; tick(); if (G._musicUi) G._musicUi(); };
  G.musicToggle = function () { userPause = !userPause; if (!userPause) gapT = 0; tick(); if (G._musicUi) G._musicUi(); return !userPause; };
  G.musicVolume = function (v) { if (v === undefined) return userVol(); setCd('amNhac', Math.max(0, Math.min(1, +v))); tick(); return userVol(); };
  G.musicNow = function () {
    var tr = T[cur] || null;
    return { track: cur, station: G.musicStation(), title: tr ? tr.n : '', artist: tr ? tr.a : '', lic: tr ? tr.l : '', playing: !el.paused, paused: userPause,
      gap: gapT > 0 ? Math.round(gapT) : 0, quiet: quietNow(), level: Math.round(level * 100) / 100, routed: routed };
  };
})();
