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
  var FILES = { sang: 'music/piano_sang_v1.mp3', pho: 'music/piano_pho_v1.mp3', mua: 'music/piano_mua_v1.mp3', dem: 'music/piano_dem_v1.mp3' };
  var VOL = 0.74, DUCK = 0.04;
  var el = new Audio(), gain = null, routed = false, cur = '', level = 0, loading = '', blobs = {}, turn = 0;
  el.preload = 'none';

  // Per-device mix. The global sound switch and automatic voice ducking still apply.
  var mix={music:100,ambience:100};
  Object.keys(mix).forEach(function(key){
    try{
      var stored=localStorage.getItem('connectlife.mix.'+key);
      if(stored!==null&&isFinite(+stored))mix[key]=Math.max(0,Math.min(100,+stored));
    }catch(ignore){}
  });
  G.mixLevel=function(key){return mix[key]/100;};
  G.setMixLevel=function(key,n){
    if(!Object.prototype.hasOwnProperty.call(mix,key)||!isFinite(n))return;
    mix[key]=Math.round(Math.max(0,Math.min(100,n)));
    try{localStorage.setItem('connectlife.mix.'+key,String(mix[key]));}catch(ignore){}
    if(key==='music')tick();
  };
  function enabled() {
    var cd = (G.S && G.S.caiDat) || {};
    return cd.nhac !== false && cd.amThanh !== false;
  }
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
  var gapT=0;
  function playlist() { var list=autoList().filter(function(k){return FILES[k];});return list.length?list:['pho']; }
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
    var tr = FILES[key]; if (!tr) return;
    if (blobs[key]) { el.src = blobs[key]; cur = key; return; }
    if (loading === key) return;
    loading = key;
    var x = new XMLHttpRequest();
    x.open('GET', tr); x.responseType = 'blob';
    x.onload = function () {
      loading = '';
      if (x.status !== 200 || !x.response) return;
      try { blobs[key] = URL.createObjectURL(x.response); } catch (e) { blobs[key] = tr; }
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
    gapT = outdoors() ? 20 + Math.random() * 40 : 1.5;
    var k = nextKey(); cur = ''; load(k); cur = k;
    if (G._musicUi) G._musicUi();
  });

  function tick() {
    gapT=Math.max(0,gapT-.7); var want = !gapT && enabled() && mix.music>0 && !quietNow();
    var target = want ? (G.voiceBusy && G.voiceBusy() ? DUCK : VOL)*G.mixLevel('music') : 0;
    if (want) {
      var pl = playlist();
      if (!cur || (el.paused && pl.indexOf(cur) < 0)) load(pl[0]);   // đổi bản khi buổi / thời tiết đổi, lúc đang dừng
      if (cur && el.paused && el.src) { var p = el.play(); if (p && p.catch) p.catch(function () { /* chờ chạm màn hình */ }); }
    }
    level += (target - level) * (target > level ? 0.68 : 0.6);   // vào từ từ, vào học thì tắt nhanh
    if (Math.abs(target - level) < 0.004) level = target;
    apply();
    if (level === 0 && !el.paused && (!want || gapT > 0)) el.pause();
  }

  // iPhone/iPad chỉ cho phát sau khi chạm: lần chạm đầu nối WebAudio rồi phát luôn
  function unlock(e) { if (e && e.repeat) return; if (enabled()) route(); tick(); }
  document.addEventListener('keydown', unlock);
  document.addEventListener('pointerdown', unlock);
  document.addEventListener('touchend', unlock, { passive: true });
  document.addEventListener('click', unlock);
  document.addEventListener('visibilitychange', tick);
  setInterval(tick, 700);

  G.musicOn = function () { return enabled(); };
  G.setMusic = function (on) { G.S.caiDat = G.S.caiDat || {}; G.S.caiDat.nhac = !!on; G.save(); unlock(); };
  G.musicNow = function () { return { track: cur, playing: !el.paused, level: Math.round(level * 100) / 100, routed: routed }; };
})();
