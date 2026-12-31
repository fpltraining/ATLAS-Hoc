/* Bậc học H1–H4 và huy hiệu học tập. */
var G = window.G || (window.G = {});

(function () {
  G.rankOf=function(){
    var zh=G.lang()==='zh', n=G.studyLevel(), t=G.S.totNghiep || {};
    var grad=zh ? t.zh && t.zh['HSK 5'] : G.S.totNghiepCL;
    return {label:grad?'Tốt nghiệp':'H'+n, img:'h_badge.webp', next:grad?'':n===4?'Tốt nghiệp':'H'+(n+1)};
  };
  /* ---------- huy hiệu ---------- */
  function wordsLearned() {
    var n = 0, id;
    for (id in G.ROOMS) if (G.ROOMS.hasOwnProperty(id) && G.ROOMS[id].lang === 'en' && (G.S.phong[id] || (G.S.dangHoc && G.S.dangHoc[id]))) n += G.ROOMS[id].items.length;
    for (id in (G.S.truyen || {})) n += (G.S.truyen[id] || 0) * 5;   // mỗi chương truyện có khoảng 5 từ đáng nhớ
    return n;
  }
  function anyTask() { for (var d in G.S.ngay) { var v = G.S.ngay[d].viec || {}; for (var k in v) return true; } return false; }
  function fullDay() { for (var d in G.S.ngay) { var v = G.S.ngay[d].viec || {}, n = 0; for (var k in v) n++; if (n >= 4) return true; } return false; }
  function chapters() { var n = 0; for (var id in (G.S.truyen || {})) n += G.S.truyen[id] || 0; return n; }
  function bestStreak() { var c = G.S.chuoi || {}; return Math.max(c.daiNhat || 0, c.hienTai || 0); }
  function gradEn() { return !!(G.S.totNghiep && G.S.totNghiep.en && G.S.totNghiep.en.A1); }

  G.BADGES = [
    { id: 'first', img: 'badge_1.webp', name: 'Bước đầu tiên', how: 'Xong việc học đầu tiên', ok: anyTask },
    { id: 'streak3', img: 'badge_2.webp', name: 'Chuỗi 3 ngày', how: 'Học 3 ngày liên tiếp', ok: function () { return bestStreak() >= 3; } },
    { id: 'streak7', img: 'badge_3.webp', name: 'Chuỗi 7 ngày', how: 'Học 7 ngày liên tiếp', ok: function () { return bestStreak() >= 7; } },
    { id: 'streak30', img: 'badge_4.webp', name: 'Chuỗi 30 ngày', how: 'Học 30 ngày liên tiếp', ok: function () { return bestStreak() >= 30; } },
    { id: 'words100', img: 'badge_5.webp', name: '100 từ', how: 'Học được 100 từ và cụm từ', ok: function () { return wordsLearned() >= 100; } },
    { id: 'words500', img: 'badge_6.webp', name: '500 từ', how: 'Học được 500 từ và cụm từ', ok: function () { return wordsLearned() >= 500; } },
    { id: 'story1', img: 'badge_7.webp', name: 'Truyện đầu tiên', how: 'Đọc xong một chương truyện', ok: function () { return chapters() >= 1; } },
    { id: 'speak', img: 'badge_8.webp', name: 'Giọng nói chuẩn', how: 'Nói qua micro đạt từ 90 điểm 20 lần', ok: function () { return (G.S.noiTot || 0) >= 20; } },
    { id: 'reader', img: 'badge_9.webp', name: 'Mọt sách', how: 'Đọc xong 20 chương truyện', ok: function () { return chapters() >= 20; } },
    { id: 'enA1', img: 'badge_10.webp', name: 'Chứng chỉ A1', how: 'Đạt chứng chỉ ConnectLife · A1 tiếng Anh', ok: gradEn },
    { id: 'perfect', img: 'badge_11.webp', name: 'Điểm tuyệt đối', how: 'Đúng hết bài kiểm tra của một phòng học', ok: function () { return !!G.S.tuyetDoi; } },
    { id: 'fullday', img: 'badge_12.webp', name: 'Ngày trọn vẹn', how: 'Xong 4 việc trong một ngày', ok: fullDay }
  ];
  G.badgeGot = function (id) { return !!(G.S.huyHieu && G.S.huyHieu[id]); };

  /* kiểm tra rank và huy hiệu mới; gọi sau mỗi lần cộng điểm / xong việc */
  var lastLabel = null, busy = false;
  G.checkAchievements = function () {
    if (!G.S || busy) return;
    // đang học / nói chuyện / đi xe: chờ xong rồi mới ăn mừng, không chen ngang
    var pn = document.getElementById('panel'), ride = document.getElementById('ride');
    if (G._placementOpen || (pn && /open/.test(pn.className)) || (ride && ride.style.display !== 'none' && ride.parentNode && ride.innerHTML) || document.querySelector('.modal')) {
      clearTimeout(G._achWait); G._achWait = setTimeout(G.checkAchievements, 2500); return;
    }
    busy = true;
    try {
      G.S.huyHieu = G.S.huyHieu || {};
      var c = G.S.chuoi || {}; if ((c.hienTai || 0) > (c.daiNhat || 0)) c.daiNhat = c.hienTai;
      var fresh = [];
      for (var i = 0; i < G.BADGES.length; i++) {
        var b = G.BADGES[i];
        if (!G.S.huyHieu[b.id]) { var ok = false; try { ok = b.ok(); } catch (e) { ok = false; } if (ok) { G.S.huyHieu[b.id] = G.vnNow(); fresh.push(b); } }
      }
      var r = G.rankOf();
      var up = lastLabel !== null && r.label !== lastLabel && (G.S.rankDaThay || '') !== r.label;
      lastLabel = r.label;
      if (fresh.length || up) {
        if (up) G.S.rankDaThay = r.label;
        G.save();
        celebrate(up ? r : null, fresh);
      }
    } finally { busy = false; }
  };
  G.initRank = function () { lastLabel = G.rankOf().label; G.S.rankDaThay = G.S.rankDaThay || lastLabel; };

  function celebrate(r, badges) {
    var items = [];
    if (r) items.push({ img: r.img, t: 'Đạt bậc ' + r.label + '!', s: 'Tiếp tục học để lên ' + (r.next || 'cao hơn nữa') + '.', big: true });
    for (var i = 0; i < badges.length; i++) items.push({ img: badges[i].img, t: 'Huy hiệu mới: ' + badges[i].name, s: badges[i].how });
    var k = 0;
    function show() {
      if (k >= items.length) return;
      var it = items[k++];
      var wrap = G.el('div.modal.ach', G.el('div.ach-card',
        G.el('div.ach-glow', G.imgEl(it.img, 'ach-img')),
        G.el('b', it.t), G.el('div.small.faint', it.s),
        G.el('button.btn.seal', { onclick: function () { document.body.removeChild(wrap); show(); } }, 'Tuyệt! ›')));
      document.body.appendChild(wrap);
      if (it.big && G.confetti) G.confetti();   // pháo giấy chỉ khi lên rank; huy hiệu nhỏ chỉ có tiếng
      if (G.sfx) G.sfx('done');
    }
    show();
  }

  /* ---------- huy hiệu rank trên đầu nhân vật (vẽ trên canvas) ---------- */
  G.drawRankBadge=function(){};
  G.rankCard=function(){
    var rank=G.rankOf(), n=G.studyLevel(), zh=G.lang()==='zh';
    var path=zh?G.ROADMAP_ZH:G.ROADMAP_EN, title=path[n-1] && path[n-1].name;
    return G.el('div.rk-card',G.campusIcon(15),G.el('div.rk-txt',
      G.el('b.rk-name',rank.label+(rank.next && title?' · '+title:'')),
      G.el('div.small',rank.next?'Tiếp theo · '+rank.next:'Đã hoàn thành chương trình'),
      G.el('div.h-steps',['H1','H2','H3','H4','Tốt nghiệp'].map(function(v,i){
        return G.el('span'+(v===rank.label?'.active':''),v);
      }))));
  };
  G.badgeGrid = function () {
    var got = 0; for (var i = 0; i < G.BADGES.length; i++) if (G.badgeGot(G.BADGES[i].id)) got++;
    return G.el('div',
      G.el('div.small.faint', 'Đã mở ' + got + '/' + G.BADGES.length + ' huy hiệu'),
      G.el('div.bd-grid', G.BADGES.map(function (b) {
        var ok = G.badgeGot(b.id);
        return G.el('div.bd' + (ok ? '' : '.lock'), G.imgEl(b.img, 'bd-img'), G.el('b', b.name), G.el('span.small.faint', ok ? 'Mở ' + G.S.huyHieu[b.id].slice(0, 10).split('-').reverse().join('/') : b.how));
      })));
  };

  /* ---------- mang điểm và huy hiệu từ giao diện cũ sang (một lần, không tạo CSDL mới) ---------- */
  G.importOldProgress = function () {
    if (!G.S || G.S.daGopCu || !window.indexedDB) return;
    var req;
    try { req = indexedDB.open('atlas'); } catch (e) { return; }
    req.onupgradeneeded = function () { try { req.transaction.abort(); } catch (e) { /* chưa từng dùng giao diện cũ */ } };
    req.onerror = function () { G.S.daGopCu = G.vnNow(); G.save(); };
    req.onsuccess = function () {
      var db = req.result;
      if (!db.objectStoreNames.contains('kv')) { db.close(); G.S.daGopCu = G.vnNow(); G.save(); return; }
      var tx = db.transaction('kv', 'readonly'), st = tx.objectStore('kv'), xp = st.get('xp');
      tx.oncomplete = function () {
        var old = xp.result && xp.result.total ? xp.result.total : 0;
        G.S.diemCu = old; G.S.daGopCu = G.vnNow(); G.save(); db.close();
        if (old) { G.toast('Đã mang ' + old + ' điểm từ giao diện cũ vào hồ sơ.'); G.initRank(); }
      };
      tx.onerror = function () { db.close(); };
    };
  };
})();
