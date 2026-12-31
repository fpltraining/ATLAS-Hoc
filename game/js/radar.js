/* Bản đồ nhỏ (trước là radar) góc phải trên + nhiệt độ ngoài trời.
   Radar: bản đồ thu nhỏ quanh nhân vật (bắc ở trên), mũi tên trắng = mình và hướng đang đi, chấm đỏ = nơi cần tới
   (ở xa thì mũi tên đỏ trên vành chỉ hướng), biểu tượng nhà, tiệm, cổng; chấm vàng = người chưa nói chuyện hôm nay.
   Vành có N E S W (North, East, South, West). Bấm radar: đổi giữa xem gần và xem cả khu.
   Nhiệt độ: con số °C + từ tiếng Anh (cold, cool, mild, warm, hot…) và nghĩa; bấm để nghe câu tiếng Anh.
   Thời tiết và nhiệt độ của Brightford tính theo giờ Việt Nam, khớp với mưa nắng trong game. */
var G = window.G || (window.G = {});

(function () {
  /* ---------- nhiệt độ ---------- */
  var MONTH = [6, 8, 11, 15, 19, 23, 26, 26, 23, 18, 12, 8];   // trung bình theo tháng (°C), thị trấn ven biển ôn hoà
  G.tempNow = function () {
    var p = G.vnParts(), h = p.h + p.mi / 60;
    var day = Math.sin((p.y * 372 + p.m * 31 + p.d) * 12.9898) * 43758.5453; day = (day - Math.floor(day)) * 6 - 3;   // mỗi ngày lệch ±3°
    var w = G.weather ? G.weather() : 'clear';
    var t = MONTH[p.m - 1] + Math.cos((h - 14) / 24 * 2 * Math.PI) * 5 + day + (w === 'rain' ? -3 : w === 'cloudy' ? -1 : 0);
    return Math.round(t);
  };
  var WORDS = [[4, 'freezing', 'lạnh cóng'], [11, 'cold', 'lạnh'], [17, 'cool', 'mát'], [23, 'mild', 'dễ chịu'], [29, 'warm', 'ấm'], [34, 'hot', 'nóng'], [99, 'boiling hot', 'nóng như đổ lửa']];
  G.tempWord = function (t) { for (var i = 0; i < WORDS.length; i++) if (t <= WORDS[i][0]) return { en: WORDS[i][1], vi: WORDS[i][2] }; return { en: 'hot', vi: 'nóng' }; };
  G.tempSentence = function (t) { return 'It\'s ' + (t < 0 ? 'minus ' + (-t) : t) + ' degrees and ' + G.tempWord(t).en + '.'; };
  function skyWord() {
    var w = G.weather ? G.weather() : 'clear', night = G.dayPart && G.dayPart() === 'toi';
    if (w === 'rain') return { ic: 'rain', en: 'rainy', vi: 'có mưa' };
    if (w === 'cloudy') return { ic: 'cloud', en: 'cloudy', vi: 'nhiều mây' };
    return night ? { ic: 'moon', en: 'clear', vi: 'trời quang' } : { ic: 'sun', en: 'sunny', vi: 'nắng' };
  }
  var lastT = 0;
  function updateTemp() {
    var el = document.getElementById('temp'); if (!el) return;
    if (Date.now() - lastT < 20000 && el.innerHTML) return; lastT = Date.now();
    var t = G.tempNow(), w = G.tempWord(t), s = skyWord();
    el.innerHTML = '';
    el.appendChild(G.el('b', G.ic3(s.ic, 'ic3-s'), ' ' + t + '°C'));
    el.appendChild(G.el('span.tp-en', w.en + ' · ' + s.en));
    el.appendChild(G.el('small', w.vi + ' · ' + s.vi));
  }

  /* ---------- bản đồ nhỏ (thay radar, anh Han duyệt 24/11/2026): tờ bản đồ màu nước của khu, vành kính tối viền sáng,
     nhà / trường / bến xe… là icon 3D Fluent, người chưa nói chuyện là bong bóng chat, mình là mặt nhân vật trong khung tròn
     có mũi nhọn chỉ hướng đi, nơi cần tới là ghim đỏ (ở xa thì ghim nằm trên vành chỉ hướng). Tên khu ở nhãn bên dưới.
     Bấm bản đồ: mở bản đồ cả thành phố (G.openCityMap) để chọn nơi tự đi tới. N E S W trên vành để học hướng bằng tiếng Anh. ---------- */
  var RD = { cv: null, g: null, far: false, lx: null, ly: null, ang: -Math.PI / 2, name: '' }, GRASS = '#b7c08d';
  var ICON = { home: 'house', busstop: 'bus', shuttle: 'minibus', school: 'school', cafe: 'coffee', market: 'apple', hospital: 'hospital', airport: 'plane', teahouse: 'tea',
    clinic: 'hospital', bank: 'bank', store: 'store', metro: 'ticket', station: 'ticket', pagoda: 'star' };   // Trường Lạc trấn
  function sceneImage(sc) { if (sc.bg) { var a = G.asset(sc.bg); return a.ok ? a.img : null; } return null; }
  function ic(g, name, x, y, s) { var a = G.asset('ic3_' + name + '.webp'); if (a.ok) g.drawImage(a.img, x - s / 2, y - s / 2, s, s); }
  function face() {   // ảnh đầu nhân vật cho dấu "mình"
    var av = G.avPicImg && G.avPicImg('face'); if (av) return av;
    var who = G.S.nhanVat || 'han';
    if (who === 'custom') return null;
    var a = G.asset(who === 'kai' ? 'kai_down.png' : 'player_' + who + '_down.png'); return a.ok ? a.img : null;
  }

  /* gọi mỗi khung hình từ engine: st = { scene, id, P, goal, people, talked, dpr } */
  G.drawRadar = function (st) {
    if (!RD.cv) {
      RD.cv = document.getElementById('radar-cv'); if (!RD.cv) return;
      RD.g = RD.cv.getContext('2d');
      RD.cv.onclick = function () {
        if (G.navPlaces && G.navPlaces().length) { G.openCityMap(); return; }   // chọn nơi rồi tự đi tới
        RD.far = !RD.far; RD.name = '';
      };
      var te = document.getElementById('temp');
      if (te) te.onclick = function () { var t = G.tempNow(), w = G.tempWord(t), s = skyWord(); G.say(G.tempSentence(t), 'en'); G.kaiSay(G.tempSentence(t) + ' → Trời ' + t + ' độ, ' + w.vi + ', ' + s.vi + '.'); };
    }
    // camera 3D xoay (vuốt tay phải): bản đồ xoay theo, phía trước màn hình luôn ở trên như GTA
    var ya = G.W3D && G.W3D.active && G.W3D.yaw ? G.W3D.yaw() : 0;
    if (RD.ya !== ya) { RD.ya = ya; RD.cv.style.transform = ya ? 'rotate(' + ya.toFixed(3) + 'rad)' : ''; }
    updateTemp();
    var zone=G.WORLD3D&&G.WORLD3D[st.id],coast=zone&&G.country()&&G.country().schoolStreet;
    var nm = coast&&coast.location(zone.ox+st.P.x,zone.oy+st.P.y)||(st.out > 0 ? 'Đồng cỏ ngoài phố' : st.scene.title || '') + (RD.far ? ' · cả khu' : '');   // ra đồng cỏ ngoài các tờ bản đồ
    if (RD.name !== nm) { RD.name = nm; var ne = document.getElementById('radar-name'); if (ne) ne.textContent = nm; }
    var css = RD.cv.clientWidth; if (!css) return;
    var S = Math.round(css * st.dpr); if (RD.cv.width !== S) { RD.cv.width = S; RD.cv.height = S; }
    var g = RD.g, r = S / 2, sc = st.scene, P = st.P, ring = S * 0.075;
    var range = RD.far ? Math.max(sc.w, sc.h) * 0.6 : 520;
    var k = (r - ring) / range, cx = RD.far ? sc.w / 2 : P.x, cy = RD.far ? sc.h / 2 : P.y;
    function X(x) { return r + (x - cx) * k; }
    function Y(y) { return r + (y - cy) * k; }
    // hướng đi: theo quãng vừa di chuyển (mượt), đứng yên thì theo hướng mặt
    if (RD.lx !== null) {
      var dx = P.x - RD.lx, dy = P.y - RD.ly;
      if (dx * dx + dy * dy > 1) { var a = Math.atan2(dy, dx), d = a - RD.ang; while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI; RD.ang += d * 0.25; }
      else if (!P.moving) { var want = { up: -Math.PI / 2, down: Math.PI / 2, left: Math.PI, right: 0 }[P.dir]; if (want !== undefined) { var d2 = want - RD.ang; while (d2 > Math.PI) d2 -= 2 * Math.PI; while (d2 < -Math.PI) d2 += 2 * Math.PI; RD.ang += d2 * 0.15; } }
    }
    RD.lx = P.x; RD.ly = P.y;

    g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, S, S);
    // tờ bản đồ màu nước, sáng rõ (không phủ tối)
    g.save(); g.beginPath(); g.arc(r, r, r - ring + 1, 0, 6.283); g.clip();
    g.fillStyle = GRASS; g.fillRect(0, 0, S, S);   // đồng cỏ quanh thành phố, cùng màu nền 3D
    // ngoài phố: vẽ cả các khu liền kề (Bờ sông, Trung tâm…) theo vị trí ghép trong thành phố 3D, không hụt mép tờ bản đồ
    var W3 = G.WORLD3D, me = W3 && W3[st.id];
    var M3 = me && G.map3dFor && G.map3dFor(st.id), a3 = M3 && G.asset(M3.img);   // phố 3D hẳn: ảnh chụp từ trên cao thay tranh giấy
    if (a3 && a3.ok) g.drawImage(a3.img, X(M3.x0 - me.ox), Y(M3.y0 - me.oy), (M3.x1 - M3.x0) * k, (M3.y1 - M3.y0) * k);
    else if (me && !M3) {
      for (var id in W3) if (W3.hasOwnProperty(id) && id !== st.id && G.SCENES[id] && G.SCENES[id].bg) {
        var s2 = G.SCENES[id], a2 = G.asset(s2.bg); if (!a2.ok) continue;
        g.drawImage(a2.img, X(W3[id].ox - me.ox), Y(W3[id].oy - me.oy), s2.w * k, s2.h * k);
      }
    }
    var img = M3 ? null : sceneImage(sc);
    if (img) g.drawImage(img, 0, 0, img.width, img.height, X(0), Y(0), sc.w * k, sc.h * k);
    if(coast)drawCoast(g,coast,X(coast.edge-me.ox),Y(coast.y-me.oy),k);
    // nhà, tiệm, cổng: icon 3D
    var is = Math.max(14, S * 0.15);
    (sc.buildings || []).forEach(function (b) { ic(g, ICON[b.id] || 'office', X(b.x), Y(b.y - 70), is); });
    st.people.forEach(function (o) {
      if (o.bimg) { ic(g, 'store', X(o.x), Y(o.y - 60), is * 0.9); return; }
      if (o.guide) { ic(g, 'wave', X(o.x), Y(o.y - 30), is * 0.8); return; }   // cô Luna / cô Tiểu Vũ đứng trước nhà
      if (!st.talked(o.life)) { ic(g, 'talk', X(o.x), Y(o.y - 30), is * 0.72); return; }
      g.fillStyle = 'rgba(255,255,255,.75)'; g.beginPath(); g.arc(X(o.x), Y(o.y), Math.max(2, S * 0.022), 0, 6.283); g.fill();
    });
    (sc.gates || []).forEach(function (gt) { ic(g, gt.to && gt.to.floors ? 'elevator' : 'map', X(gt.x), Y(gt.y), is * 0.8); });
    if (sc.exit) ic(g, 'door', X(sc.exit.x), Y(sc.exit.y), is * 0.8);
    // nơi cần tới: ghim đỏ nhún nhẹ; ở xa thì nằm trên vành theo hướng
    var goalOut = null;
    if (st.goal) {
      var gx = X(st.goal.x), gy = Y(st.goal.y), ddx = gx - r, ddy = gy - r, dist = Math.sqrt(ddx * ddx + ddy * ddy), bob = Math.sin(Date.now() / 260) * S * 0.015;
      if (dist < r - ring - S * 0.06) ic(g, 'pin', gx, gy - is * 0.35 + bob, is * 1.05);
      else goalOut = Math.atan2(ddy, ddx);
    }
    // mình: mặt nhân vật trong khung tròn trắng, mũi nhọn cam chỉ hướng đi
    var px = X(P.x), py = Y(P.y), a0 = RD.ang, R0 = Math.max(9, S * 0.1);
    if (RD.far) {   // xem cả khu mà mình đang ở đồng cỏ xa: mặt mình nằm sát vành theo hướng
      var mdx = px - r, mdy = py - r, md = Math.sqrt(mdx * mdx + mdy * mdy), lim = r - ring - R0 - 2;
      if (md > lim) { px = r + mdx / md * lim; py = r + mdy / md * lim; }
    }
    g.fillStyle = '#b84b35'; g.beginPath();
    g.moveTo(px + Math.cos(a0) * R0 * 1.75, py + Math.sin(a0) * R0 * 1.75);
    g.lineTo(px + Math.cos(a0 + 0.6) * R0 * 0.95, py + Math.sin(a0 + 0.6) * R0 * 0.95);
    g.lineTo(px + Math.cos(a0 - 0.6) * R0 * 0.95, py + Math.sin(a0 - 0.6) * R0 * 0.95);
    g.closePath(); g.fill();
    g.fillStyle = '#6ff3ff'; g.beginPath(); g.arc(px, py, R0 + S * 0.018, 0, 6.283); g.fill();
    var fc = face();
    g.save(); g.beginPath(); g.arc(px, py, R0, 0, 6.283); g.clip();
    g.fillStyle = '#f6ddd5'; g.fillRect(px - R0, py - R0, R0 * 2, R0 * 2);
    if (fc) { var fw = fc.width * 0.62, fh = fw; g.drawImage(fc, fc.width * 0.19, fc.height * 0.02, fw, fh, px - R0, py - R0, R0 * 2, R0 * 2); }
    g.restore();
    g.restore();
    // vành kính tối viền sáng xanh ngọc, N trên nhãn cam, E S W chữ trắng (vành xoay theo camera như bản đồ; giao diện kính tối 18/12/2026)
    g.lineWidth = ring; g.strokeStyle = 'rgba(12,22,40,.9)'; g.beginPath(); g.arc(r, r, r - ring / 2, 0, 6.283); g.stroke();
    g.lineWidth = Math.max(1, S / 140); g.strokeStyle = 'rgba(120,235,255,.9)'; g.beginPath(); g.arc(r, r, r - ring + 0.5, 0, 6.283); g.stroke(); g.strokeStyle = 'rgba(120,235,255,.45)'; g.beginPath(); g.arc(r, r, r - 1, 0, 6.283); g.stroke();
    if (goalOut !== null) ic(g, 'pin', r + Math.cos(goalOut) * (r - ring * 1.6), r + Math.sin(goalOut) * (r - ring * 1.6), is * 0.95);
    var fs = Math.round(S * 0.095); g.font = '800 ' + fs + 'px "Be Vietnam Pro", -apple-system, system-ui, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillStyle = '#ff8a4c'; g.beginPath(); g.arc(r, ring * 0.55 + fs * 0.35, fs * 0.72, 0, 6.283); g.fill();
    g.fillStyle = '#0b1322'; g.fillText('N', r, ring * 0.55 + fs * 0.4);
    g.fillStyle = '#e6f4ff';
    g.fillText('S', r, S - ring / 2); g.fillText('E', S - ring / 2, r); g.fillText('W', ring / 2, r);
  };

  /* ---------- Bản đồ thành phố: các khu ghép theo vị trí 3D, chạm một nơi (trên bản đồ hoặc trong danh sách) rồi "Đi tới",
     nhân vật tự đi (engine.js G.navTo); kéo cần điều khiển là dừng. Hướng N E S W tiếng Anh như bản đồ nhỏ. ---------- */
  function drawCoast(g,coast,x,y,k){
    if(!coast)return;
    g.save();g.translate(x,y);g.scale(k*coast.dir,k);
    g.beginPath();g.rect(0,-180,1740,2000);g.clip();
    g.fillStyle='#76a17b';g.fillRect(0,-180,1740,2000);
    g.fillStyle='#d3bc96';g.fillRect(0,85,1630,130);g.fillRect(823,215,105,950);
    coast.homes.forEach(function(h){g.fillRect((h.x-coast.edge)*coast.dir-78,-135,156,150);});
    g.fillStyle='#384855';g.fillRect(30,250,240,204);
    g.fillStyle='#f2f3d2';g.fillRect(148,255,6,190);
    g.fillStyle='#69bcce';g.beginPath();g.ellipse(480,660,260,190,0,0,Math.PI*2);g.fill();
    g.fillStyle='#ebcd91';g.beginPath();g.ellipse(3270,1210,2270,900,0,0,Math.PI*2);g.fill();
    g.fillStyle='#50a6c2';g.beginPath();g.ellipse(3270,1210,2060,808,0,0,Math.PI*2);g.fill();
    g.fillStyle='#d3bc96';g.fillRect(120,1080,1320,95);g.fillRect(415,889,515,82);g.restore();
  }
  G.openCityMap = function (preferred) {
    var places = G.navPlaces(), here = G.navScene(), W3 = G.WORLD3D || {}, ids = [], sel = null, wrap, cv, g, fit, list, goBtn, info;
    places.forEach(function (p) { if (ids.indexOf(p.scene) < 0) ids.push(p.scene); });
    var visible=[], pins=[], people=false;
    function person(p){return p.kind==='talk'||p.kind==='guide';}
    function off(id) { return W3[id] && W3[here] ? W3[id] : { ox: 0, oy: 0 }; }
    // vẽ mọi khu của thành phố (cả khu không có nơi nào để chọn như Bờ sông) cho liền mạch; khung bao vừa các khu
    var tiles = [];
    if (W3[here]) { for (var tid in W3) if (W3.hasOwnProperty(tid) && G.SCENES[tid] && G.SCENES[tid].bg) tiles.push(tid); } else tiles.push(here);
    var X0 = 1e9, Y0 = 1e9, X1 = -1e9, Y1 = -1e9;
    tiles.forEach(function (id) { var o = off(id), sc = G.SCENES[id]; X0 = Math.min(X0, o.ox); Y0 = Math.min(Y0, o.oy); X1 = Math.max(X1, o.ox + sc.w); Y1 = Math.max(Y1, o.oy + sc.h); });
    var coast=W3[here]&&G.country()&&G.country().schoolStreet;
    if(coast){
      var tip=coast.edge+coast.dir*1740;
      X0=Math.min(X0,tip);X1=Math.max(X1,tip);Y1=Math.max(Y1,coast.y+1650);
    }
    var pos=G.debugState && G.debugState(),center=off(here);
    if(pos){
      X0=Math.min(X0,center.ox+pos.x-100);X1=Math.max(X1,center.ox+pos.x+100);
      Y0=Math.min(Y0,center.oy+pos.y-100);Y1=Math.max(Y1,center.oy+pos.y+100);
    }
    function gx(p) { return off(p.scene).ox + p.x; }
    function gy(p) { return off(p.scene).oy + p.y; }
    function close() { window.removeEventListener('resize',draw);if (wrap && wrap.parentNode) wrap.parentNode.removeChild(wrap); document.removeEventListener('keydown', esc); }
    function esc(e) { if (e.key === 'Escape') close(); }
    function pick(p) {
      sel = p; G.sfx('tap');
      if(person(p)!==people)filterPlaces(person(p));sel=p;info.textContent = 'Đến '+p.name + ' · ' + (G.SCENES[p.scene].title || '');
      goBtn.disabled = false;
      [].forEach.call(list.querySelectorAll('.cm-row'), function (r) { r.classList.toggle('on', r._p === p); if (r._p === p && r.scrollIntoView) r.scrollIntoView({ block: 'nearest' }); });
      draw();
    }
    function draw() {
      var big = W3[here] && G.map3dFor && G.map3dFor(here);   // ảnh 3D phủ rộng hơn các khu: khung cao hơn, thấy cả phố quanh
      if (cv.clientWidth) cv.style.height = Math.round(Math.max(170, Math.min(cv.clientWidth * (Y1 - Y0) / (X1 - X0) * (big ? 1.6 : 1) + 28, window.innerHeight * 0.62))) + 'px';   // khung vừa hình thành phố
      var css = cv.clientWidth, ch = cv.clientHeight; if (!css || !ch) return;
      var dpr = Math.min(2, window.devicePixelRatio || 1), Wp = Math.round(css * dpr), Hp = Math.round(ch * dpr);
      if (cv.width !== Wp || cv.height !== Hp) { cv.width = Wp; cv.height = Hp; }
      var pad = 14 * dpr, k = Math.min((Wp - pad * 2) / (X1 - X0), (Hp - pad * 2) / (Y1 - Y0));
      var ox = (Wp - (X1 - X0) * k) / 2 - X0 * k, oy = (Hp - (Y1 - Y0) * k) / 2 - Y0 * k;
      fit = { k: k, ox: ox, oy: oy, dpr: dpr };
      g.setTransform(1, 0, 0, 1, 0, 0); g.fillStyle = '#183049'; g.fillRect(0, 0, Wp, Hp);
      var M3 = W3[here] && G.map3dFor && G.map3dFor(here), a3 = M3 && G.asset(M3.img);   // phố 3D hẳn: ảnh chụp từ trên cao
      if (a3 && a3.ok) g.drawImage(a3.img, ox + M3.x0 * k, oy + M3.y0 * k, (M3.x1 - M3.x0) * k, (M3.y1 - M3.y0) * k);
      else if(!M3) tiles.forEach(function (id) { var sc = G.SCENES[id], o = off(id), im = sceneImage(sc); if (im) g.drawImage(im, ox + o.ox * k, oy + o.oy * k, sc.w * k, sc.h * k); });
      if(coast)drawCoast(g,coast,ox+coast.edge*k,oy+coast.y*k,k);
      g.fillStyle='rgba(6,20,37,.44)';g.fillRect(0,0,Wp,Hp);
      var me=G.debugState(),mx=ox+(off(here).ox+me.x)*k,my=oy+(off(here).oy+me.y)*k;
      function dot(x,y,r,bg){
        g.beginPath();g.arc(x,y,r*dpr,0,Math.PI*2);g.fillStyle=bg;g.fill();g.strokeStyle='#fff';g.lineWidth=2*dpr;g.stroke();
      }
      function line(x,y,u,v,color){
        g.beginPath();g.moveTo(x,y);g.lineTo(u,v);g.strokeStyle=color;g.lineWidth=1.5*dpr;g.stroke();
      }
      g.font='bold '+12*dpr+'px system-ui';g.textAlign='center';g.textBaseline='middle';
      var ly=my+(my>45*dpr?-31:31)*dpr,lx=Math.max(49*dpr,Math.min(Wp-49*dpr,mx));
      pins=[];
      visible.forEach(function(p,i){
        var x=ox+gx(p)*k,y=oy+gy(p)*k,u=x,v=y;
        for(var t=0;t<100;t++){
          if(u>=13*dpr&&u<=Wp-13*dpr&&v>=13*dpr&&v<=Hp-13*dpr&&Math.hypot(u-mx,v-my)>24*dpr&&
             (Math.abs(u-lx)>60*dpr||Math.abs(v-ly)>26*dpr)&&!pins.some(function(q){return Math.hypot(u-q.x,v-q.y)<26*dpr;}))break;
          u=x+Math.cos(t*2.4)*10*Math.sqrt(t+1)*dpr;v=y+Math.sin(t*2.4)*10*Math.sqrt(t+1)*dpr;
        }
        pins.push({p:p,x:u,y:v});if(x!==u)line(x,y,u,v,'#fff');
        if(sel===p){g.setLineDash([5*dpr,4*dpr]);line(mx,my,x,y,'#ffb36b');g.setLineDash([]);}
      });
      pins.forEach(function(q,i){
        dot(q.x,q.y,q.p===sel?13:11,q.p===sel?'#bb460d':'#142b45');
        g.fillStyle='#fff';g.fillText(String(i+1),q.x,q.y);
      });
      line(mx,my,lx,ly,'#70fff1');dot(mx,my,9,'#008776');
      g.fillStyle='#00695f';g.fillRect(lx-47*dpr,ly-12*dpr,94*dpr,24*dpr);
      g.fillStyle='#fff';g.fillText('Bạn ở đây',lx,ly);
    }
    function tapMap(e) {
      if (!fit) return;
      var r = cv.getBoundingClientRect(), x = (e.clientX - r.left) * fit.dpr, y = (e.clientY - r.top) * fit.dpr, best = null, bd = 34 * fit.dpr;
      bd=19*fit.dpr;
      pins.forEach(function(q){var d=Math.hypot(q.x-x,q.y-y);if(d<bd){bd=d;best=q.p;}});
      if (best) pick(best);
    }
    function go() {
      if (!sel) return;
      var p = sel; close();
      G.navTo(p,true);
    }
    cv = G.el('canvas.cm-map', { 'aria-label': 'Bản đồ thành phố, chạm một nơi để chọn' }); g = cv.getContext('2d'); cv.onclick = tapMap;
    var locations=G.el('button',{onclick:function(){filterPlaces(false);}},'Địa điểm');
    var contacts=G.el('button',{onclick:function(){filterPlaces(true);}},'Gặp nhân vật');
    list=G.el('div.cm-list');
    function filterPlaces(showPeople){
      people=showPeople;sel=null;goBtn.disabled=true;info.textContent='Chọn số trên bản đồ hoặc tên trong danh sách';
      locations.setAttribute('aria-pressed',String(!people));contacts.setAttribute('aria-pressed',String(people));
      list.textContent='';visible=[];
      [here].concat(ids.filter(function(id){return id!==here;})).forEach(function(id){
        var group=places.filter(function(p){return p.scene===id&&person(p)===people;});
        if(!group.length)return;
        list.appendChild(G.el('div.cm-dist',G.SCENES[id].title));
        group.forEach(function(p){
          visible.push(p);
          var row=G.el('button.cm-row',{onclick:function(){pick(p);}},G.el('span.cm-number',String(visible.length)),G.el('span',p.name));
          row._p=p;list.appendChild(row);
        });
      });
      list.scrollTop=0;draw();
    }
    info = G.el('div.cm-info', 'Chạm một nơi trên bản đồ hoặc trong danh sách');
    goBtn = G.el('button.btn.seal.cm-go', { onclick: go, disabled: true }, 'Đi tới ›');
    wrap = G.el('div.modal.cm-modal', { onclick: function (e) { if (e.target === wrap) close(); } }, G.el('div.choose.cm',
      G.el('div.cm-head', G.el('div',G.el('h2','Bản đồ thành phố'),G.el('div.cm-here','Bạn đang ở '+G.SCENES[here].title+' · H'+G.studyLevel())), G.el('button.cm-x', { onclick: close, 'aria-label': 'Đóng bản đồ' }, '×')),
      G.el('div.cm-body',cv,G.el('div.cm-side',G.el('div.cm-filter',locations,contacts),list)),
      G.el('div.cm-foot', info, goBtn)));
    document.body.appendChild(wrap); document.addEventListener('keydown', esc);
    filterPlaces(false);window.addEventListener('resize',draw);
    var cur = G.navNow && G.navNow(); if (cur) places.forEach(function (p) { if (p.scene === cur.scene && p.x === cur.x && p.y === cur.y) pick(p); });
    if(typeof preferred==='string')places.forEach(function(p){if(p.venue===preferred)pick(p);});
    var atlas=G.map3dFor && G.map3dFor(here);
    if(atlas && !G.asset(atlas.img).ok)G.asset(atlas.img).img.addEventListener('load',draw,{once:true});
    requestAnimationFrame(draw); setTimeout(draw, 300);   // hình khu tải xong thì vẽ lại
    var cd = G.S.caiDat || (G.S.caiDat = {});
    if (!cd.radarHint) { cd.radarHint = 1; G.save(); }
  };
})();
