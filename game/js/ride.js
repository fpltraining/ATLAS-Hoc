/* Đi xe buýt và tàu điện tới trường / về nhà.
   Xe buýt: nói chuyện với tài xế, quẹt thẻ, nghe "Next stop: …" và bấm chuông xuống đúng trạm.
   Tàu điện: mua vé ở máy, chọn đúng sân ga theo sơ đồ tuyến, nghe "This is …" và xuống khi cửa mở. */
var G = window.G || (window.G = {});

(function () {
  var ROUTES = {
    bus: {
      name: 'Xe buýt số 7', school: ['Maple Street', 'Green Park', 'City Library', 'Brightford High School', 'Central Station'],
      home: ['Brightford High School', 'City Library', 'Green Park', 'Maple Street', 'Lakeside'],
      goal: { school: 'Brightford High School', home: 'Maple Street' }
    },
    metro: {
      name: 'Tàu điện tuyến Xanh', line: ['Hill Park', 'Maple', 'Riverside', 'Sky Garden', 'Brightford High', 'Downtown', 'Airport'],
      school: ['Maple', 'Riverside', 'Sky Garden', 'Brightford High', 'Downtown', 'Airport'],
      home: ['Brightford High', 'Sky Garden', 'Riverside', 'Maple', 'Hill Park'],
      goal: { school: 'Brightford High', home: 'Maple' }
    }
  };
  var SEG = 4.2, STOP_BUS = 1.4, STOP_METRO = 3.6, ARRIVE = 2.2;

  var R = null, root, cv, ctx, W = 0, H = 0, dpr = 1, raf = 0, last = 0;
  var ui = {};

  G.openRide = function (type, toward) {
    var rt = ROUTES[type];
    R = {
      type: type, toward: toward, rt: rt, stops: rt[toward], goal: rt.goal[toward],
      phase: 'arrive', t: 0, cur: 0, seg: 1, bell: false, scroll: 0, signName: rt[toward][0], hideText: !!G.S.caiDat.chiNghe
    };
    R.target = R.stops.indexOf(R.goal);
    G.stopEngine();
    build();
    if (type === 'bus') { setPhase('arrive'); kai('Xe buýt số 7 đang tới. Lên xe rồi nói với tài xế bạn muốn đi đâu.'); }
    else { setPhase('ticket'); }
    last = 0;
    cancelAnimationFrame(raf);
    raf = requestAnimationFrame(loop);
  };

  function build() {
    root = document.getElementById('ride');
    if (!root) { root = G.el('div.ride', { id: 'ride' }); document.body.appendChild(root); }
    root.innerHTML = '';
    root.className = 'ride open';
    cv = G.el('canvas.ride-cv');
    ctx = cv.getContext('2d');
    ui.title = G.el('b');
    ui.goal = G.el('span.ride-goal');
    ui.route = G.el('div.ride-route');
    ui.box = G.el('div.ride-box');
    ui.kai = G.el('div.ride-kai');
    root.appendChild(G.el('div.ride-top',
      G.el('div.ride-title', ui.title, ui.goal),
      G.el('button.hud-btn', { onclick: cancel, 'aria-label': 'Thoát' }, '✕')));
    root.appendChild(cv);
    root.appendChild(G.el('div.ride-ui', ui.route, ui.box, ui.kai));
    ui.title.textContent = R.rt.name;
    ui.goal.textContent = 'Cần xuống: ' + R.goal;
    drawRoute();
  }

  function kai(text) { ui.kai.innerHTML = ''; ui.kai.appendChild(G.el('span.rk-face', G.ic3(R.type==='bus'?'bus':'ticket', 'ic3-s'))); ui.kai.appendChild(G.el('span', text)); }

  function drawRoute() {
    ui.route.innerHTML = '';
    var atStop = R.phase !== 'ride';
    for (var i = 0; i < R.stops.length; i++) {
      var cls = ['rs'];
      if (i === R.cur && atStop) cls.push('here');
      if (i < R.cur || (i === R.cur && !atStop)) cls.push('past');
      if (i === R.target) cls.push('goal');
      if (!atStop && i === R.seg) cls.push('next');
      ui.route.appendChild(G.el('div.' + cls.join('.'), G.el('i'), G.el('span', R.stops[i])));
    }
  }

  function cancel() {
    G.confirm('Thoát khỏi ' + (R.type === 'bus' ? 'xe buýt' : 'tàu điện') + ' và quay lại?', function () { close(); G.resumeScene(); });
  }
  function close() {
    cancelAnimationFrame(raf);
    if (root) { root.className = 'ride'; root.innerHTML = ''; }
    if (window.speechSynthesis) speechSynthesis.cancel();
    R = null;
  }

  /* ---------- các bước ---------- */
  function setPhase(p) {
    R.phase = p; R.t = 0;
    ui.box.innerHTML = '';
    if (p === 'board') boardDialog(0);
    if (p === 'ticket') ticketMachine(0);
    if (p === 'platform') platform();
    if (p === 'ride') rideUi();
    if (p === 'stop') stopUi();
    drawRoute();
  }

  function greet() { var h = G.vnParts().h; return h < 12 ? 'Morning!' : h < 18 ? 'Hey there!' : 'Evening!'; }

  function talk(who, pic, en, vi) {
    G.say(en, 'en');
    return G.el('div.rd-talk', G.ic3(pic ? 'bus' : 'ticket', 'ride-symbol'),
      G.el('div.rd-bub', G.el('b', who), G.el('div.en', en), vi ? G.el('div.small.faint', vi) : null,
        G.el('span.spk2', G.el('button.spk', { onclick: function () { G.say(en, 'en'); }, 'aria-label': 'Nghe lại' }, G.ic3('speaker', 'ic3-s')), G.el('button.spk.slow', { onclick: function () { G.say(en, 'en', true); }, 'aria-label': 'Nghe chậm' }, G.ic3('turtle', 'ic3-s')))));
  }

  function choices(opts, right, onRight, onWrong) {
    var list = G.shuffle(opts.slice());
    return G.el('div.rd-opts', list.map(function (o) {
      return G.el('button.opt', { onclick: function (e) {
        if (o === right) { e.currentTarget.className = 'opt ok'; G.sfx('right'); G.say(o, 'en'); setTimeout(onRight, 700); }
        else { e.currentTarget.className = 'opt no'; G.sfx('wrong'); onWrong(); }
      } }, o);
    }));
  }

  /* xe buýt: nói chuyện với tài xế */
  function boardDialog(step) {
    ui.box.innerHTML = '';
    if (step === 0) {
      ui.box.appendChild(talk('Mr. Joe · tài xế', 'npc_driver.png', greet() + ' Where you headed?', 'Tài xế hỏi: Bạn đi đâu? (nói tắt của Where are you headed?)'));
      ui.box.appendChild(choices(['To ' + R.goal + ', please.', 'Pretty good, thanks.', 'Yeah, I\'m a student.'], 'To ' + R.goal + ', please.',
        function () { boardDialog(1); }, function () { kai('Tài xế hỏi bạn đi đâu. Hãy nói "To … , please." kèm tên trạm.'); }));
      if ((G.S.diLai.bus || 0) >= 3) ui.box.appendChild(G.el('button.btn.sm.rd-skip', { onclick: function () { finish(true, true); } }, 'Đi nhanh tới nơi'));
    } else if (step === 1) {
      ui.box.appendChild(talk('Mr. Joe · tài xế', 'npc_driver.png', 'Two bucks. Just tap your card right there.', 'Hai đô. Quẹt thẻ ngay chỗ đó nhé. (bucks = đô la, cách nói thường)'));
      ui.box.appendChild(choices(['Got it, thanks.', 'I\'m going to school.', 'Good night!'], 'Got it, thanks.',
        function () { boardDialog(2); }, function () { kai('Tài xế bảo bạn quẹt thẻ. Trả lời "Got it, thanks." (Hiểu rồi, cảm ơn).'); }));
    } else {
      G.sfx('door');
      ui.box.appendChild(talk('Mr. Joe · tài xế', 'npc_driver.png', 'Thanks. Have a good one!', 'Cảm ơn. Chúc một ngày vui! (cách chào rất hay dùng)'));
      kai('Ngồi xuống nào. Nghe "Next stop: ' + R.goal + '" thì bấm chuông để xuống.');
      setTimeout(function () { if (R && R.phase === 'board') setPhase('ride'); }, 1800);
    }
  }

  /* tàu điện: máy bán vé */
  function ticketMachine(step) {
    ui.box.innerHTML = '';
    if (step === 0) {
      kai('Mua vé ở máy nhé. Chọn ga ' + R.goal + '.');
      ui.box.appendChild(talk('Máy bán vé', null, 'Where are you going? Please choose a station.', 'Bạn đi đâu? Chọn ga.'));
      var others = R.rt.line.filter(function (s) { return s !== R.stops[0]; });
      ui.box.appendChild(G.el('div.rd-opts.grid', others.map(function (s) {
        return G.el('button.opt', { onclick: function (e) {
          if (s === R.goal) { e.currentTarget.className = 'opt ok'; G.sfx('right'); setTimeout(function () { ticketMachine(1); }, 600); }
          else { e.currentTarget.className = 'opt no'; G.sfx('wrong'); kai('Đó là ga ' + s + '. Ga bạn cần là ' + R.goal + '.'); }
        } }, s);
      })));
    } else if (step === 1) {
      kai('Bạn đi một mình, mua 1 vé.');
      ui.box.appendChild(talk('Máy bán vé', null, 'How many tickets?', 'Bao nhiêu vé?'));
      ui.box.appendChild(choices(['One', 'Two', 'Three'], 'One', function () { ticketMachine(2); }, function () { kai('Chỉ cần 1 vé: "One".'); }));
    } else {
      ui.box.appendChild(talk('Máy bán vé', null, 'That\'s two fifty. Tap your card to pay.', 'Hai đô năm mươi. Quẹt thẻ để trả tiền.'));
      ui.box.appendChild(G.el('button.btn.seal.big1', { onclick: function () { G.sfx('done'); setPhase('platform'); } }, G.ic3('card', 'ic3-s'), ' Quẹt thẻ'));
    }
  }

  /* tàu điện: chọn sân ga theo sơ đồ tuyến */
  function platform() {
    var line = R.rt.line, endA = line[line.length - 1], endB = line[0];
    var right = R.toward === 'school' ? endA : endB;
    kai('Xem sơ đồ: bạn đang ở ga ' + R.stops[0] + '. Ga ' + R.goal + ' nằm về phía nào?');
    ui.box.appendChild(G.el('div.rd-map', line.map(function (s) {
      return G.el('span' + (s === R.stops[0] ? '.me' : s === R.goal ? '.goal' : ''), s);
    })));
    ui.box.appendChild(G.el('div.small.faint', 'Sơ đồ tuyến Xanh. Đỏ: ga bạn đang đứng. Xanh: ga cần tới.'));
    ui.box.appendChild(choices(['Platform 1 → toward ' + endA, 'Platform 2 → toward ' + endB], 'Platform ' + (right === endA ? '1' : '2') + ' → toward ' + right,
      function () { setPhase('arrive'); kai('Tàu tới rồi! Nghe "This is ' + R.goal + '" thì bấm Xuống tàu khi cửa mở.'); },
      function () { kai('Hướng đó đi xa ga ' + R.goal + '. "toward" nghĩa là "về phía".'); }));
  }

  function rideUi() {
    var name = R.stops[R.seg];
    var en = R.type === 'bus' ? 'Next stop: ' + name + '.' : 'The next station is ' + name + '.';
    R.annEn = en;
    G.say(en, 'en');
    ui.box.appendChild(announce(en, R.type === 'bus' ? 'Trạm kế tiếp: ' + name : 'Ga kế tiếp: ' + name));
    if (R.type === 'bus') {
      ui.box.appendChild(G.el('button.btn.big1.rd-act' + (R.bell ? '.on' : ''), { onclick: ringBell }, R.bell ? 'Đã bấm chuông, xe sẽ dừng' : 'Bấm chuông xuống xe'));
    } else ui.box.appendChild(G.el('button.btn.big1.rd-act.off', { disabled: true }, G.ic3('door', 'ic3-s'), ' Cửa đang đóng'));
  }
  function stopUi() {
    var name = R.stops[R.cur];
    if (R.type === 'metro') {
      var en = 'This is ' + name + '.' + (R.cur === R.stops.length - 1 ? ' This is the last stop.' : ' Please mind the gap.');
      G.say(en, 'en');
      ui.box.appendChild(announce(en, 'Đây là ga ' + name + '. Chú ý khoảng trống giữa tàu và sân ga.'));
      ui.box.appendChild(G.el('button.btn.seal.big1.rd-act', { onclick: function () { finish(R.cur === R.target); } }, G.ic3('door', 'ic3-s'), ' Xuống tàu ở ga này'));
    } else {
      ui.box.appendChild(announce(name, 'Xe đang dừng ở trạm ' + name));
      ui.box.appendChild(G.el('button.btn.seal.big1.rd-act', { onclick: function () { finish(R.cur === R.target); } }, 'Xuống ở trạm này'));
    }
  }
  function announce(en, vi) {
    var t = G.el('div.en', en), v = G.el('div.small.faint', vi);
    if (R.hideText) { t.className = 'en hide'; v.style.display = 'none'; }
    return G.el('div.rd-ann',
      G.el('div.rd-ann-top', G.el('span.small', G.ic3('bell', 'ic3-s'), ' Thông báo'),
        G.el('span.spk2', G.el('button.spk', { onclick: function () { G.say(en, 'en'); }, 'aria-label': 'Nghe lại' }, G.ic3('speaker', 'ic3-s')), G.el('button.spk.slow', { onclick: function () { G.say(en, 'en', true); }, 'aria-label': 'Nghe chậm' }, G.ic3('turtle', 'ic3-s'))),
        G.el('button.btn.sm', { onclick: function () { R.hideText = !R.hideText; G.S.caiDat.chiNghe = R.hideText; G.save(); t.className = 'en' + (R.hideText ? ' hide' : ''); v.style.display = R.hideText ? 'none' : ''; } }, R.hideText ? 'Hiện chữ' : 'Chỉ nghe')),
      t, v);
  }
  function ringBell() {
    if (R.phase !== 'ride' || R.bell) return;
    R.bell = true; G.sfx('door');
    var b = ui.box.querySelector('.rd-act');
    if (b) { b.className = 'btn big1 rd-act on'; b.textContent = 'Đã bấm chuông, xe sẽ dừng'; }
  }

  /* ---------- kết thúc ---------- */
  function finish(ok, skipped) {
    R.phase = 'end';
    drawRoute();
    ui.box.innerHTML = '';
    var here = R.stops[R.cur];
    if (ok) {
      G.S.diLai[R.type] = (G.S.diLai[R.type] || 0) + 1;
      if (!skipped) G.markTask('noi');
      var xp = skipped ? 0 : 10;
      if (xp) G.addXp(xp); else G.save();
      G.updateHud();
      G.sfx('done');
      ui.box.appendChild(G.el('div.result.pass',
        G.el('b', R.toward === 'school' ? 'Tới trường rồi!' : 'Về tới nhà rồi!'),
        G.el('div', skipped ? 'Đi nhanh không cộng XP.' : 'Xuống đúng ' + (R.type === 'bus' ? 'trạm' : 'ga') + ' ' + here + '. +' + xp + ' XP'),
        G.el('div.rd-vocab', vocab().map(function (v) { return G.el('div', G.el('b', v[0]), ' · ', v[1]); }))
      ));
      ui.box.appendChild(G.el('button.btn.seal.big1', { onclick: function () { var t = R.toward, ty = R.type; close(); G.arriveBy(ty, t); } }, R.toward === 'school' ? 'Đi vào trường ›' : 'Về nhà ›'));
    } else {
      G.sfx('wrong');
      var over = R.cur >= R.stops.length - 1 && R.cur !== R.target;
      ui.box.appendChild(G.el('div.result',
        G.el('b', over ? 'Đi quá ' + (R.type === 'bus' ? 'trạm' : 'ga') + ' rồi!' : 'Xuống nhầm ' + (R.type === 'bus' ? 'trạm' : 'ga') + '!'),
        G.el('div', 'Đây là ' + here + '. Bạn cần xuống ở ' + R.goal + '.'),
        G.el('div.small', R.type === 'bus' ? 'Nghe "Next stop: ' + R.goal + '" rồi bấm chuông ngay.' : 'Đợi tàu đến và nghe "This is ' + R.goal + '" rồi mới xuống.')));
      ui.box.appendChild(G.el('button.btn.seal.big1', { onclick: retry }, '↻ Đi lại chuyến khác'));
    }
  }
  function vocab() {
    if (R.type === 'bus') return [['Where you headed?', 'Bạn đi đâu?'], ['Next stop', 'Trạm kế tiếp'], ['bucks', 'đô la (nói thường)'], ['Have a good one!', 'Chúc một ngày vui!']];
    return [['station', 'ga'], ['platform', 'sân ga'], ['toward', 'về phía'], ['Please mind the gap.', 'Chú ý khoảng trống (giữa tàu và sân ga).']];
  }
  function retry() {
    R.cur = 0; R.seg = 1; R.bell = false; R.signName = R.stops[0];
    setPhase('arrive');
    kai('Chuyến sau tới rồi. Lần này nghe kỹ nhé!');
  }

  /* ---------- vòng lặp ---------- */
  function loop(ts) {
    if (!R) return;
    var dt = last ? Math.min(0.05, (ts - last) / 1000) : 0;
    last = ts;
    step(dt);
    draw();
    raf = requestAnimationFrame(loop);
  }

  function step(dt) {
    R.t += dt;
    R.scroll += speedK() * (W || 360) * 0.95 * dt;
    if (R.phase === 'arrive' && R.t >= ARRIVE) {
      R.signName = R.stops[R.cur];
      if (R.type === 'bus' && R.cur === 0 && !R.boarded) { R.boarded = true; setPhase('board'); }
      else setPhase('ride');
    }
    if (R.phase === 'ride') {
      if (R.t > SEG * 0.45) R.signName = R.stops[R.seg];
      if (R.t >= SEG) {
        R.cur = R.seg;
        if (R.type === 'bus' && R.bell) { finish(R.cur === R.target); return; }
        if (R.cur >= R.stops.length - 1) { finish(R.cur === R.target); return; }
        setPhase('stop');
      }
    }
    if (R.phase === 'stop' && R.t >= (R.type === 'bus' ? STOP_BUS : STOP_METRO)) {
      R.seg = R.cur + 1; setPhase('ride');
    }
  }

  /* tốc độ xe: tăng dần lúc chạy, giảm dần lúc tới trạm */
  function speedK() {
    if (R.phase !== 'ride') return 0;
    var k = R.t / SEG;
    if (k < 0.15) return k / 0.15;
    if (k > 0.75) return Math.max(0, (1 - k) / 0.25);
    return 1;
  }

  function resize() {
    dpr = Math.min(2, window.devicePixelRatio || 1);
    W = cv.clientWidth; H = cv.clientHeight;
    cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
  }

  /* Vẽ cảnh đi xe: toàn bộ là hình đặt từ ChatGPT, thiếu hình thì hiện ô màu ghi tên file.
     ride_bg_*.png là dải phố dài lặp lại được, cuộn ngang khi xe chạy; bánh xe đặt lên mặt đường / đường ray. */
  function draw() {
    if (!W || cv.clientWidth !== W || cv.clientHeight !== H) resize();
    if (!W || !H) return;
    var g = ctx;
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    var bus=R.type==='bus', ground=H*.83;
    function rect(x,y,w,h,color){g.fillStyle=color;g.fillRect(x,y,w,h);}
    function disc(x,y,radius,color){g.beginPath();g.arc(x,y,radius,0,Math.PI*2);g.fillStyle=color;g.fill();}
    var sky=g.createLinearGradient(0,0,0,H);
    sky.addColorStop(0,'#7798af');sky.addColorStop(.69,'#ffdfbb');sky.addColorStop(1,'#c5b6a5');
    rect(0,0,W,H,sky);
    var unit=H*.29;
    for(var layer=1;layer<=2;layer++){
      var shift=R.scroll*layer*.18,first=Math.floor(shift/unit);
      for(var block=first;block<=first+W/unit+1;block++){
        var left=block*unit-shift,top=H*(.12+layer*.09+.24*Math.sin(block*17+layer*3)*.46);
        rect(left,top,unit*.97,H,layer===1?'#788b98':block%2?'#525e69':'#626e75');
        rect(left,top,unit*.12,H,'#33425255');
        for(var row=0;row<6;row++)for(var col=0;col<4;col++){
          rect(left+unit*(.16+col*.19),top+unit*(.15+row*.32),unit*.13,unit*.21,
            (col+block+row*9)%7?'#32435477':'#ffdb9c');
        }
      }
    }
    rect(0,H*.68,W,H*.32,'#313d4a');
    rect(0,H*.68,W,H*.045,'#9d9c97');
    for(var x=-(R.scroll%unit);x<W;x+=unit){
      if(bus)rect(x,H*.92,unit*.48,2,'#f1dfaf');
      else rect(x,H*.8,unit*.22,H*.12,'#181f29');
    }
    if(!bus){rect(0,ground,W,4,'#a6acb2');rect(0,H*.89,W,3,'#747d88');}
    var vx = W * 0.42;
    if (R.phase === 'arrive') { var a = Math.min(1, R.t / ARRIVE); vx = -W * 0.7 + (W * 1.12) * (1 - Math.pow(1 - a, 3)); }
    if (R.signName) {
      var sx = W * 0.82;
      if (R.phase === 'ride') { var k2 = R.t / SEG; sx = k2 < 0.45 ? W * 0.82 - W * 1.4 * (k2 / 0.45) * (k2 / 0.45) : W * 0.82 + W * 1.4 * Math.pow((1 - k2) / 0.55, 2); }
      drawSign(g, sx, R.signName);
    }
    g.save();
    var scale=Math.min(W*.68,H*2.05)/420;
    g.translate(vx,ground+(R.phase==='ride'?Math.sin(R.t*26)*scale*.6*speedK():0));g.scale(scale,scale);
    var body=g.createLinearGradient(0,-138,0,0);
    body.addColorStop(0,'#ffffff');body.addColorStop(.65,'#d2d9dc');body.addColorStop(1,'#7e909a');
    rect(-200,-4,405,8,'#0b152175');
    G.roundRect(g,-210,-138,420,121,bus?15:31);g.fillStyle=body;g.fill();
    var glass=g.createLinearGradient(0,-128,0,-59);
    glass.addColorStop(0,'#547285');glass.addColorStop(1,'#132533');
    G.roundRect(g,-205,-126,410,66,10);g.fillStyle=glass;g.fill();
    for(var win=0;win<9;win++){
      rect(-170+win*41,-126,4,66,'#10202d');
      rect(-164+win*41,-123,28,2,'#f8deb2');
      rect(-165+win*41,-76,19,14,'#182532');
    }
    rect(-209,-54,418,16,bus?'#087d73':'#1868a7');
    rect(-205,-33,410,4,'#f4b855');
    [-143,132].forEach(function(px){
      disc(px,-19,19,'#12212b');disc(px,-19,11,'#84919b');disc(px,-19,6,'#394653');
    });
    var slide=R.phase==='stop'||R.phase==='board'?Math.min(1,R.t*3):0;
    [-62,73].forEach(function(dx){
      rect(dx-26,-123,52,105,'#172029');
      [-1,1].forEach(function(sign){
        var door=dx+sign*(12+17*slide);
        rect(door-11,-122,22,103,'#adb9c0');rect(door-9,-116,18,66,'#233745');
        rect(door-9,-114,18,22,'#597486');
      });
    });
    rect(193,-45,16,9,'#fff1b7');rect(-207,-46,7,13,'#dd5444');
    rect(-184,-123,85,24,'#13212b');g.fillStyle='#ffda93';g.font='600 14px sans-serif';
    g.textAlign='center';g.textBaseline='middle';g.fillText(bus?'07   CITY':'M   METRO',-141,-111);
    g.restore();

    // trời tối theo giờ Việt Nam
    var hr = G.vnParts().h, night = hr >= 19 || hr < 5 ? 0.35 : hr >= 17 ? 0.12 : 0;
    if (night) { g.fillStyle = 'rgba(20,24,60,' + night + ')'; g.fillRect(0, 0, W, H); }
  }

  /* biển tên trạm (chữ của giao diện) */
  function drawSign(g, x, name) {
    g.font = '800 ' + Math.max(13, Math.round(H * 0.06)) + 'px -apple-system, system-ui, sans-serif';
    var tw = g.measureText(name).width + 26, sh = Math.max(28, H * 0.11), y = H * 0.08;
    g.fillStyle = R.type === 'bus' ? '#2f7a63' : '#1b2140';
    G.roundRect(g, x - tw / 2, y, tw, sh, 10); g.fill();
    g.fillStyle = '#fff'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText(name, x, y + sh / 2);
  }
})();
