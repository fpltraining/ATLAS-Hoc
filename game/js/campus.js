/* Đại học H · hoạt động ngoài giờ. Xu chỉ dùng trong game, không đổi thành XP. */
var G = window.G || (window.G = {});
(function () {
  var el = G.el, pane, box, hud, sound, tab, leap, serial = 0;
  function button(title, action, primary) {
    return el('button.h-action' + (primary ? '.primary' : ''), { type: 'button', onclick: action }, title);
  }
  function wallet() {
    var root = G.root();
    return root.campus || (root.campus = { coins: 0, owned: {}, shifts: 0 });
  }
  function refreshMusic() {
    sound.textContent = G.musicOn() ? '♫ Nhạc bật' : '♫ Bật nhạc';
    sound.setAttribute('aria-pressed', String(G.musicOn()));
  }
  G.campusHud = function (kind) {
    if (!hud) {
      sound = button('', function () {
        if (G.S.caiDat.amThanh === false) { G.toast('Hãy bật âm thanh trong Cài đặt trước.'); return; }
        G.setMusic(!G.musicOn()); refreshMusic();
      });
      sound.setAttribute('aria-label', 'Nhạc khi đi phố');
      hud = el('div.h-tools', button('Đời sống', function () { G.openCampus('work'); }),
        sound);
      leap = button('Nhảy', G.jump);
      leap.id = 'h-jump'; leap.title = 'Nhảy (phím cách)';
      leap.addEventListener('touchstart', function (e) { e.preventDefault(); G.jump(); }, { passive: false });
      document.getElementById('play').appendChild(leap);
      document.getElementById('play').appendChild(hud);
    }
    hud.hidden = kind !== 'city' && kind !== 'hall';
    leap.hidden = hud.hidden && kind !== 'classroom';
    refreshMusic();
  };
  function open(which) {
    tab = which; serial++;
    if (!box) {
      box = el('dialog.h-dialog', { 'aria-label': 'Đại học H' });
      document.body.appendChild(box);
      box.addEventListener('close', function () { serial++; });
    }
    box.innerHTML = '';
    var tabs = el('div.h-tabs');
    [['work','Việc làm'],['shop','Cửa hàng'],['rank','Xếp hạng']].forEach(function (row) {
      var b = button(row[1], function () { open(row[0]); }, row[0] === which);
      b.setAttribute('aria-pressed', String(which === row[0])); tabs.appendChild(b);
    });
    box.appendChild(el('div.h-banner', el('img', { src: G.assetUrl('h_badge.webp'), alt: '' }),
      el('div', el('small', 'ĐẠI HỌC H'), el('h2', G.playerName())),
      el('b.h-balance', wallet().coins + ' xu'), button('Đóng', function () { box.close(); })));
    box.appendChild(tabs); pane = el('div.h-content'); box.appendChild(pane);
    if (!box.open) box.showModal();
    if (which === 'work') jobs(); else if (which === 'rank') league(); else shop();
  }
  G.openCampus = open;
  function say(msg) { pane.appendChild(el('p.h-note', msg)); }
  var shifts = [
    ['Pha chế', 'coffee', 'Chọn đúng đồ khách gọi', 30, [
      ['Iced tea','冰茶','Trà đá'],['Hot coffee','热咖啡','Cà phê nóng'],['Milk tea','奶茶','Trà sữa'],['Orange juice','橙汁','Nước cam'],['Warm water','温水','Nước ấm']]],
    ['Thủ thư', 'books', 'Tìm đúng sách trên kệ', 35, [
      ['History','历史','Lịch sử'],['Geography','地理','Địa lý'],['Literature','文学','Văn học'],['Science','科学','Khoa học'],['Art','艺术','Nghệ thuật']]],
    ['Trợ lý cửa hàng', 'star', 'Lấy đúng món trong đơn', 40, [
      ['A navy jacket','深蓝色外套','Áo khoác xanh đậm'],['White shoes','白鞋','Giày trắng'],['A red skirt','红裙子','Váy đỏ'],['Black trousers','黑裤子','Quần đen'],['A yellow hat','黄帽子','Mũ vàng']]]
  ];
  function jobs() {
    var npc = G.nearCampusNPC();
    say(npc ? 'Đang nhận đơn từ ' + npc + '. Hoàn thành cả ba yêu cầu để nhận lương và 10 xu tiền thưởng.' :
      'Làm đúng ba yêu cầu để nhận lương. Đến gần người dân hoặc sinh viên trước khi nhận ca để có thêm 10 xu.');
    shifts.forEach(function (job) {
      pane.appendChild(el('div.h-line', G.ic3(job[1]), el('div', el('b', job[0]), el('small', job[2])),
        button('+' + job[3] + ' xu', function () { start(job, npc); }, true)));
    });
    say('Đã hoàn thành ' + wallet().shifts + ' ca · Xu chỉ dùng để mua đồ trong game.');
  }
  function start(job, npc) {
    var deck = G.shuffle(job[4].slice()), i = 0, end = false;
    function order() {
      var current = deck[i], locked = false;
      pane.innerHTML = '';
      say(job[0] + '   ·   Đơn ' + (i + 1) + ' / 3' + (npc ? '   ·   ' + npc : ''));
      pane.appendChild(el('h2.h-order', current[G.lang() === 'zh' ? 1 : 0]));
      var status = el('p.h-note', { role: 'status' }, job[2]);
      G.shuffle(job[4].slice()).forEach(function (row) {
        pane.appendChild(button(row[2], function () {
          if (locked || end) return;
          if (row !== current) { status.textContent = 'Chưa đúng món khách cần. Chọn lại nhé!'; this.disabled = true; return; }
          locked = true; i++;
          if (i < 3) { order(); return; }
          end = true;
          var w = wallet(), pay = job[3] + (npc ? 10 : 0);
          w.coins += pay; w.shifts++; G.save(); G.sfx('quest');
          open('work'); pane.insertBefore(el('div.h-paid', 'Xong ca ' + job[0] + ' · Nhận ' + pay + ' xu'), pane.firstChild);
        }));
      });
      pane.appendChild(status);
    }
    order();
  }
  // Từng món đều có biến thể cho cả hai dáng nhân vật.
  var goods = [
    ['Áo khoác mận','ao','b','hm',0x873f65,30,1,1],
    ['Áo màu rêu','ao','a','hm',0x447a66,40,2,1],
    ['Quần xanh đêm','quan','a','c',0x314366,35,2,2],
    ['Giày mật ong','giay','b','c',0xb27439,25,1,2],
    ['Mũ nồi đỏ','mu','beret','beret',0x95344d,50,0,0],
    ['Tai nghe tím','mu','phones','phones',0x7567b4,60,0,0]
  ];
  function shop() {
    var w = wallet(), n = G.S.ngoai, male = n && n.g === 'm';
    say('Mua một lần, mặc lại bất cứ lúc nào. Ảnh minh họa kiểu dáng, chấm màu là màu của món đồ.');
    var grid = el('div.h-goods'); pane.appendChild(grid);
    goods.forEach(function (item, index) {
      var key = 'h' + index, owned = w.owned[key], part = item[1], style = item[male ? 3 : 2];
      var color = 'mau' + part.charAt(0).toUpperCase() + part.slice(1);
      var wearing = owned && n && n[part] === style && n[color] === item[4];
      var b = button(wearing ? 'Đang mặc' : owned ? 'Mặc ngay' : 'Mua · ' + item[5] + ' xu', function () {
        if (!w.owned[key]) {
          if (w.coins < item[5]) { feedback.textContent = 'Cần thêm ' + (item[5] - w.coins) + ' xu. Vào Việc làm để nhận ca.'; return; }
          w.coins -= item[5]; w.owned[key] = true; G.save(); open('shop'); return;
        }
        if (!n) { feedback.textContent = 'Về sảnh, chọn Tủ đồ để tạo nhân vật 3D trước.'; return; }
        if (part === 'quan' && /^(e|f|g|hf)$/.test(n.ao)) { feedback.textContent = 'Hãy thay váy liền bằng áo rời trước khi mặc quần.'; return; }
        n[part] = style; n[color] = item[4];
        if (!n.quan && part === 'ao') n.quan = male ? 'bm' : 'd';
        G.outfitChanged = true; G.save(); box.close(); G.toast('Đã mặc ' + item[0].toLowerCase() + '.');
      }, !owned);
      b.disabled = !!wearing;
      grid.appendChild(el('div.h-item', el('img', { src: G.assetUrl('h_set_' + (male ? 'm' : 'f') + item[male ? 7 : 6] + '.webp'), alt: '' }),
        el('b', el('i', { style: { backgroundColor: '#' + item[4].toString(16) } }), item[0]), b));
    });
    var feedback = el('div.h-note', { role: 'status' }); pane.insertBefore(feedback, grid);
  }
  function league() {
    var lang = G.lang(), dv = G.S.dauVao, floor = lang === 'zh' ? G.zhFloorNow() : G.enFloorNow();
    var rank = G.rankOf(G.rankPoints()), path = lang === 'zh' ? G.ROADMAP_ZH : G.ROADMAP_EN;
    var level = dv && path[dv.lv - 1], now = path[floor - 1];
    pane.appendChild(el('div.h-line', el('img', { src: G.assetUrl(rank.img), alt: '' }),
      el('div', el('b', rank.label + ' · ' + G.rankPoints() + ' điểm hạng'),
        el('small', 'Đầu vào · ' + (dv ? level ? level.name : 'Mức ' + dv.lv : 'Chưa xếp lớp')),
        el('small', 'Đang học · ' + (now ? now.name : 'Tầng ' + floor)))));
    if (!dv) pane.appendChild(button('Xếp lớp', function () {
      box.close(); if (lang === 'zh') G.openZhPlacement(G.goLobby); else G.openPlacement(G.goLobby);
    }));
    say('Thi đua ' + (lang === 'zh' ? 'tiếng Trung' : 'tiếng Anh') + ' theo XP đã đồng bộ. Mỗi lớp đầu vào được xếp theo XP trung bình. Khi tham gia, người học khác thấy mã sinh viên, lớp và XP của bạn.');
    var result = el('div.h-board', { 'aria-live': 'polite' });
    pane.appendChild(result);
    function load(choice) {
      var request = ++serial;
      result.textContent = 'Đang tải bảng hạng…';
      G.cloudToken(function (token) {
        if (serial !== request) return;
        if (!token) { result.textContent = 'Đăng nhập và đồng bộ trong Cài đặt để xem thứ hạng trực tuyến.'; return; }
        var x = new XMLHttpRequest();
        x.open('POST', G.CLOUD_URL.replace(/\/$/, '') + '/rest/v1/rpc/h_standings');
        x.setRequestHeader('Content-Type', 'application/json');
        x.setRequestHeader('apikey', G.CLOUD_KEY); x.setRequestHeader('Authorization','Bearer ' + token);
        x.timeout = 12000;
        x.onloadend = function () {
          if (serial !== request) return;
          var data;
          try { data = JSON.parse(x.responseText); } catch (e) {}
          if (!data || !data.classes || !data.students) { result.textContent = 'Chưa kết nối được bảng hạng.'; result.appendChild(button('Thử lại', function () { load(null); })); return; }
          result.innerHTML = '';
          if (dv || data.joined) result.appendChild(button(data.joined ? 'Rời bảng hạng' : 'Tham gia', function () { load(!data.joined); }, !data.joined));
          result.appendChild(button('Cập nhật', function () { load(null); }));
          result.appendChild(el('h3','Thi đua giữa các lớp'));
          if (!data.classes.length) result.appendChild(el('p','Chưa có lớp tham gia.'));
          data.classes.forEach(function (c) {
            result.appendChild(el('div.h-line', el('b','#' + c.pos), el('div','Lớp ' + c.level, el('small',c.members + ' sinh viên')), c.points + ' XP'));
          });
          result.appendChild(el('h3','Sinh viên'));
          data.students.forEach(function (s) {
            result.appendChild(el('div.h-line' + (s.mine ? '.h-paid' : ''), el('b','#' + s.pos),
              el('div',s.mine ? 'Bạn' : 'SV ' + s.alias, el('small','Hạng ' + s.within_class + ' · Lớp ' + s.level)), s.xp + ' XP'));
          });
        };
        x.send(JSON.stringify({ subject: lang, participation: choice }));
      });
    }
    load(null);
  }

  // Nhiệm vụ đi học đi qua trường. Các mục ôn lại sau khi đã làm nhiệm vụ vẫn dùng được.
  var lesson = G.openLesson;
  G.openLesson = function (id) {
    if (G.enterChineseRoom && G.enterChineseRoom(id)) return;
    if (!G.atSchool() && !G.today().viec.bai && !(G.isKid && G.isKid())) {
      G.schoolTrip(); return;
    }
    return lesson.apply(this, arguments);
  };
})();
