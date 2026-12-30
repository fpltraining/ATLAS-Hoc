/* Khu đời sống: hội thoại thực tế với người bán, bác sĩ… (tiếng Anh ở Brightford, tiếng Trung ở Trường Lạc trấn: data/life_zh.js,
   câu tiếng Trung có pinyin dưới chữ, theo nút Ẩn pinyin trong Cài đặt).
   Mỗi nơi 3 tình huống × 5 lượt. Người chơi chọn câu đáp; sai thì người kia hỏi lại và Kai gợi ý.
   Xong một tình huống lần đầu +20 XP (làm lại +5). Xong cả 3 tình huống thì nhận đồ kỷ niệm. */
var G = window.G || (window.G = {});

/* tình huống có `need` (hội thoại Tầng 4, data/life_b1.js): mở khi qua buổi đó, đầu vào từ B2 mở hết; không có `need` thì luôn mở */
G.lifeTalkOpen = function (placeId, ti) {
  var L = G.LIFE[placeId], t = L && L.talks[ti]; if (!t) return false;
  return !t.need || G.roomPassed(t.need) || !!(G.S.dauVao && G.S.dauVao.lv >= 5);
};
/* tình huống gốc của nơi (không có `need`): tính đồ kỷ niệm */
G.lifeBase = function (L) { var a = []; for (var i = 0; i < L.talks.length; i++) if (!L.talks[i].need) a.push(i); return a; };

(function () {
  var panel, body, L = null, id = '', lastHidden = null;

  function name() { return G.playerName(); }
  function fill(t) { return t.replace(/\{name\}/g, name()); }
  function npc() { return G.NPCS[L.npc]; }
  function state() { var d = G.S.doiSong[id] || (G.S.doiSong[id] = { xong: {}, kyNiem: '' }); return d; }

  function speak(t) { return G.sayBtns(t, L.lang); }
  function zh() { return L.lang === 'zh'; }
  function pyOn() { return zh() && !(G.S.caiDat && G.S.caiDat.hienPinyin === false); }
  function pyLine(py) { return py && pyOn() ? G.el('div.py', fill(py)) : null; }
  /* lời nhắc khi chọn sai: Kai nhắc ngoài phố Brightford; Trường Lạc trấn chưa có bạn đồng hành nên hiện thông báo */
  function hint(t) { if (zh()) G.toast(t); else G.kaiSay(t); }
  function npcLine(text, vi, py) {
    var n = npc(), pic = G.el('div.tpic');
    if (n.img) pic.appendChild(G.imgEl(n.img.replace('.png', '_talk.png'), 'tpic-img', n.img));   // có ảnh riêng thì dùng ảnh
    else if (n.av) pic.appendChild(G.avatarCanvas(n.av, 56, 'down', 'tpic-img'));   // chưa có: ghép từ lớp hình
    var hide = G.S.caiDat && G.S.caiDat.chiNgheNoi && vi;   // chế độ chỉ nghe: ẩn chữ, đáp xong mới hiện
    var bub = G.el('div.tbubble' + (hide ? '.hidetext' : ''), G.el('b', n.name), hide ? G.el('div.small.listen-tag', G.ic3('headphone', 'ic3-s'), ' Nghe rồi chọn câu đáp') : null, G.el('div.en', text), pyLine(py), vi ? G.el('div.small.faint', vi) : null, speak(text));
    if (hide) lastHidden = bub;
    return G.el('div.tline', pic, bub);
  }
  /* nghĩa tiếng Việt của câu người học nói (G.OK_VI, khoá giữ {name}) */
  function okVi(text) {
    var M = G.OK_VI || {}, v = M[text] || M[text.split(name()).join('{name}')];
    return v ? fill(v) : '';
  }
  function okPy(text) {   // pinyin của câu đáp tiếng Trung (G.ZH_OKPY, data/life_zh.js)
    var M = G.ZH_OKPY || {}, v = M[text] || M[text.split(name()).join('{name}')];
    return v ? fill(v) : '';
  }
  /* hiện nghĩa dưới các lựa chọn: người mới (bài đầu vào dưới A1 hoặc chưa làm) mặc định bật, chỉnh được */
  function showOptVi() {
    var cd = G.S.caiDat || {};
    if (cd.nghiaDapAn !== undefined) return !!cd.nghiaDapAn;
    return !G.S.dauVao || G.S.dauVao.lv <= 1;
  }
  function meLine(text, sc) {
    var vi = okVi(text);
    return G.el('div.tline.me', G.el('div.tbubble.mine', G.el('b', name()), G.el('div.en', text), pyLine(okPy(text)), vi ? G.el('div.small.faint', vi) : null,
      sc !== null && sc !== undefined ? G.el('span.mk-chip.' + G.scoreLabel(sc)[1], G.ic3('mic', 'ic3-s'), ' ' + sc + '/100') : null), G.el('div.tpic', G.playerPic(56, 'tpic-img')));
  }

  /* câu sai: lấy câu đáp của các nơi khác cùng ngôn ngữ */
  function distractors(right, n) {
    var pool = [];
    for (var k in G.LIFE) {
      if (!G.LIFE.hasOwnProperty(k) || k === id || G.LIFE[k].lang !== L.lang) continue;
      var ts = G.LIFE[k].talks;
      for (var i = 0; i < ts.length; i++) for (var j = 0; j < ts[i].turns.length; j++) {
        var o = fill(ts[i].turns[j].ok);
        if (o !== right && pool.indexOf(o) < 0) pool.push(o);
      }
    }
    return G.shuffle(pool).slice(0, n);
  }

  G.openLife = function (placeId) {
    id = placeId; L = G.LIFE[id];
    panel = document.getElementById('panel'); body = document.getElementById('panel-body');
    panel.className = 'panel open';
    document.getElementById('panel-title').textContent = L.title;
    var pb = document.getElementById('panel-py'); if (pb) pb.style.display = 'none';
    G.markStudy();
    if (zh() && G.zhLoadDict) G.zhLoadDict();   // pinyin từng chữ để chấm nói tiếng Trung
    home();
  };

  function home() {
    var st = state(), n = 0;
    body.innerHTML = '';
    body.appendChild(npcLine(fill(L.talks[0].turns[0].npc), 'Chọn một tình huống để bắt đầu nói chuyện.', L.talks[0].turns[0].py));
    body.appendChild(G.el('div.menu3', L.talks.map(function (t, i) {
      var done = !!st.xong[i], open = G.lifeTalkOpen(id, i), R = t.need && G.ROOMS[t.need];
      if (done && !t.need) n++;
      var lock = R ? R.title.split(' ·')[0] + ' ở phòng ' + G.ROOMS[R.parent].label : '';
      return G.el('button.big' + (done ? '.done' : '') + (open ? '' : '.off'), { onclick: function () {
        if (!open) { G.sfx('wrong'); G.toast('Qua ' + lock + ' (Tầng 4) để mở tình huống này.'); return; }
        talk(i);
      } },
        G.el('b', done ? '✓ ' : open ? (i + 1) + ' · ' : G.ic3('lock', 'ic3-s'), (open || done ? '' : ' ') + t.title + (t.need ? ' · B1' : '')),
        G.el('span', !open ? 'Qua ' + lock + ' để mở' : t.turns.length + ' lượt nói' + (done ? ' · đã xong, làm lại +5 XP' : ' · +20 XP')));
    })));
    // nói tự do ở nơi này + chế độ chỉ nghe
    var fr = G.freeFor ? G.freeFor(id) : [];
    if (fr.length) body.appendChild(G.el('button.big.bic.fr-btn', { onclick: function () { G.openFree(fr, 'Nói tự do · ' + L.title, function () { G.openLife(id); }); } },
      G.bigIc('speak', 'Tự nói (không có câu gợi ý)'), G.el('span', fr.length + ' tình huống · tự trả lời bằng câu của bạn')));
    // nói chuyện tự do với người dân bằng AI (hàm supabase/functions/talk)
    if (aiOn()) body.appendChild(G.el('button.big.bic.ai-btn', { onclick: aiTalk },
      G.bigIc('talk', 'Nói chuyện tự do với ' + npc().name), G.el('span', 'Nói câu của bạn, người dân trả lời và sửa lỗi · tối đa ' + AI_TURNS + ' lượt')));
    var cd = G.S.caiDat || (G.S.caiDat = {});
    // hai chế độ dạng nút gạt (mẫu "toggles" của taste-skill)
    body.appendChild(G.el('div.tg-list.lf-mode',
      G.switchRow('headphone', 'Chỉ nghe, ẩn chữ', 'Nghe người kia nói rồi chọn câu đáp, nói xong mới hiện chữ', !!cd.chiNgheNoi, function (on) { cd.chiNgheNoi = on; G.save(); }),
      G.switchRow('book', 'Hiện nghĩa tiếng Việt dưới câu đáp', 'Tắt để tự hiểu câu ' + (zh() ? 'tiếng Trung' : 'tiếng Anh'), showOptVi(), function (on) { cd.nghiaDapAn = on; G.save(); })));
    if (L.souvenir) body.appendChild(G.el('div.souv-row', G.imgEl(L.souvenir.img, 'souv-img'),
      G.el('div', G.el('b', 'Đồ kỷ niệm: ' + L.souvenir.name), G.el('div.small.faint', st.kyNiem ? 'Đã nhận, bày ở Ngôi nhà chung.' : 'Xong cả ' + G.lifeBase(L).length + ' tình huống để nhận (' + n + '/' + G.lifeBase(L).length + ').'))));
  }

  function talk(ti) {
    var t = L.talks[ti], k = 0, log = G.el('div.chatlog'), box = G.el('div.chatopts'), scores = [];
    body.innerHTML = '';
    body.appendChild(G.el('div.lhead', G.el('div.lsub', t.title + ' · nghe, chọn câu đáp đúng rồi nói thành tiếng')));
    body.appendChild(log); body.appendChild(box);
    function turn() {
      if (k >= t.turns.length) { finish(ti, scores); return; }
      var tu = t.turns[k], said = fill(tu.npc), right = fill(tu.ok);
      log.appendChild(npcLine(said, tu.vi, tu.py));
      G.say(said, L.lang);
      box.innerHTML = '';
      var ov = showOptVi();
      box.appendChild(G.el('div.opts', G.shuffle([right].concat(distractors(right, 2))).map(function (o) {
        var ovi = ov ? okVi(o) : '', opy = pyOn() ? okPy(o) : '';
        return G.el('button.opt' + (ovi || opy ? '.opt-vi' : ''), { onclick: function (e) {
          if (o === right) {
            G.sfx('right'); box.innerHTML = '';
            if (lastHidden) { lastHidden.className = 'tbubble'; lastHidden = null; }
            // chọn đúng rồi thì nói câu đó thành tiếng (có micro thì chấm điểm 0–100)
            box.appendChild(G.el('div.small.faint', 'Giờ hãy nói câu này với ' + npc().name + ':'));
            box.appendChild(G.speakCard({ text: o, py: zh() ? okPy(o) : null, vi: okVi(o), lang: L.lang, onDone: function (sc) {
              if (sc !== null) { scores.push(sc); G.logSpeak(sc); }
              box.innerHTML = '';
              log.appendChild(meLine(o, sc));
              k++; setTimeout(function () { turn(); scrollEnd(); }, 700);
            } }));
          } else {
            e.currentTarget.className = 'opt no' + (ovi || opy ? ' opt-vi' : ''); G.sfx('wrong');
            hint('Chưa hợp. ' + npc().name + ' vừa nói: "' + tu.vi + '". Chọn câu trả lời đúng ý đó nhé.');
          }
          scrollEnd();
        } }, ovi || opy ? [G.el('span', o), opy ? G.el('small.py', opy) : null, ovi ? G.el('small', ovi) : null] : o);
      })));
      scrollEnd();
    }
    turn();
  }
  function scrollEnd() { body.scrollTop = body.scrollHeight; }

  function finish(ti, scores) {
    var st = state(), first = !st.xong[ti];
    st.xong[ti] = G.vnNow();
    G.markTask('noi');
    G.addXp(first ? 20 : 5); G.updateHud(); G.sfx('done');
    var all = true, base = G.lifeBase(L); for (var i = 0; i < base.length; i++) if (!st.xong[base[i]]) all = false;   // đồ kỷ niệm: chỉ các tình huống gốc
    var gift = all && !st.kyNiem && !!L.souvenir;
    var td = G.today();
    td.sang = td.sang || {}; td.sang[id] = G.vnNow().slice(11, 16);   // đã gặp hôm nay (tắt bong bóng 💬)
    // ghi vào tiến độ hôm nay: nơi, tình huống, giờ, điểm nói trung bình
    var avg0 = null; if (scores && scores.length) { var s0 = 0; for (var q = 0; q < scores.length; q++) s0 += scores[q]; avg0 = Math.round(s0 / scores.length); }
    if (G.srsAddTalk) G.srsAddTalk(id, ti);   // câu đáp vào kho ôn của hồ sơ đang học (tiếng Trung có pinyin)
    st.diem = st.diem || {}; if (avg0 !== null && (st.diem[ti] === undefined || avg0 > st.diem[ti])) st.diem[ti] = avg0;
    td.hoiThoai = td.hoiThoai || [];
    td.hoiThoai.push({ noi: id, ten: L.title, tinhHuong: L.talks[ti].title, luc: G.vnNow().slice(11, 16), diem: avg0 });
    if (gift) st.kyNiem = G.vnNow();
    G.save();
    var avg = null;
    if (scores && scores.length) { var sum = 0; for (var si = 0; si < scores.length; si++) sum += scores[si]; avg = Math.round(sum / scores.length); }
    body.appendChild(G.el('div.result.pass', G.el('b', 'Xong: ' + L.talks[ti].title), G.el('div', '+' + (first ? 20 : 5) + ' XP'),
      avg !== null ? G.el('div', 'Điểm nói trung bình: ' + avg + '/100 · ' + G.scoreLabel(avg)[0]) : null));
    if (gift) {
      G.confetti();
      body.appendChild(G.el('div.souv-gift', G.imgEl(L.souvenir.img, 'souv-big'),
        G.el('b', 'Nhận đồ kỷ niệm: ' + L.souvenir.name), G.el('div.small', 'Đã bày ở Ngôi nhà chung.')));
    }
    body.appendChild(G.el('div.row', G.el('button.btn', { onclick: home }, '‹ Các tình huống'),
      G.el('button.btn.seal', { onclick: function () { G.closeLesson(); if (!zh()) G.kaiSay(gift ? 'Bạn nhận được ' + L.souvenir.name + '!' : 'Nói chuyện giỏi lắm!'); } }, 'Xong ›')));
    scrollEnd();
  }

  /* ---------- Nói chuyện tự do với người dân bằng AI (anh Han 02/12/2026) ----------
     Người dân mở lời bằng câu đầu của tình huống 1, người học nói (micro) hoặc gõ câu của mình, máy chủ (Claude, khoá nằm trên
     Supabase) trả câu tiếp theo kèm nghĩa tiếng Việt, pinyin, câu sửa lỗi và hai câu gợi ý. Tối đa AI_TURNS lượt; hết lượt trong ngày
     hoặc máy chủ chưa cài hàm thì báo, không treo. Câu đã được sửa vào kho ôn. */
  var AI_TURNS = 8;
  function aiOn() {
    if (!G.AI_TALK_URL) return false;
    try { if (localStorage.getItem('cl-ai-off') === G.vnDay()) return false; } catch (e) { /* bỏ qua */ }
    return true;
  }
  function aiLevel() {
    var dv = G.S.dauVao;
    if (zh()) return 'HSK ' + Math.max(1, Math.min(6, (dv && dv.lv) || 1));
    var P = G.PLACE_EN, lv = dv ? dv.lv : 1;
    return (P && P.levels && P.levels[lv]) || 'A1';
  }
  /* nội dung gửi lên hàm talk (tách riêng để kiểm thử) */
  G.aiTalkBody = function (o) {
    var h = (o.history || []).slice(-24).map(function (x) { return { who: x.who === 'npc' ? 'npc' : 'me', text: String(x.text).slice(0, 300) }; });
    return { lang: o.lang === 'zh' ? 'zh' : 'en', device: G.deviceId ? G.deviceId() : '',
      town: o.lang === 'zh' ? 'Trường Lạc trấn (Changle Town), a small Chinese water town with an old canal quarter and a new district' : 'Brightford, a small near-future American town',
      place: o.place, npc: { name: o.npc.name, role: o.npc.role || '' }, level: o.level, history: h, said: String(o.said).slice(0, 300) };
  };
  function aiCall(hist, said, cb) {
    var n = npc(), payload = G.aiTalkBody({ lang: L.lang, place: L.aiPlace || L.title, npc: n, level: aiLevel(), history: hist, said: said });
    if (G.cloudToken) G.cloudToken(go); else go(null);
    function go(tok) {
      var hd = { 'Content-Type': 'application/json' }, done = false;
      if (G.CLOUD_KEY) hd.apikey = G.CLOUD_KEY;
      if (tok) hd.Authorization = 'Bearer ' + tok;
      var tm = setTimeout(function () { fin({ msg: 'Mạng chậm quá, thử lại nhé.' }); }, 30000);
      function fin(e, r) { if (done) return; done = true; clearTimeout(tm); cb(e, r); }
      fetch(G.AI_TALK_URL, { method: 'POST', headers: hd, body: JSON.stringify(payload) }).then(function (r) {
        return r.json().catch(function () { return {}; }).then(function (j) { return { s: r.status, j: j || {} }; });
      }).then(function (x) {
        if (x.j.ok && x.j.result && x.j.result.reply) { fin(null, x.j.result); return; }
        if (x.s === 404) {   // hàm talk chưa cài trên máy chủ: ẩn nút trong ngày
          try { localStorage.setItem('cl-ai-off', G.vnDay()); } catch (e) { /* bỏ qua */ }
          fin({ stop: true, msg: 'Hội thoại AI chưa bật trên máy chủ. Bạn vẫn luyện được các tình huống có gợi ý.' }); return;
        }
        fin({ stop: x.s === 429 && x.j.code === 'limit', msg: x.j.error || 'Không nói chuyện được lúc này (lỗi ' + x.s + ').' });
      }).catch(function () { fin({ msg: 'Không kết nối được tới máy chủ AI. Kiểm tra mạng rồi thử lại.' }); });
    }
  }
  function aiTalk() {
    var hist = [], turns = 0, busy = false, fixes = [], sugg = [], log = G.el('div.chatlog'), box = G.el('div.chatopts');
    body.innerHTML = '';
    body.appendChild(G.el('div.lhead', G.el('div.lsub', 'Nói tự do với ' + npc().name + ' · nói gì cũng được về nơi này, tối đa ' + AI_TURNS + ' lượt')));
    body.appendChild(log); body.appendChild(box);
    var t0 = L.talks[0].turns[0], first = fill(t0.npc);
    log.appendChild(npcLine(first, t0.vi, t0.py)); G.say(first, L.lang);
    hist.push({ who: 'npc', text: first });
    G.track && G.track('ai_talk_mo', { lang: L.lang, noi: id });
    ask('');
    function ask(prefill) {
      box.innerHTML = '';
      if (sugg.length) box.appendChild(G.el('div.ai-sugg', G.el('div.small.faint', 'Gợi ý (chạm để dùng):'), sugg.map(function (s0) {
        return G.el('button.opt.opt-vi', { onclick: function () { inp.value = s0.t; inp.focus(); } }, G.el('span', s0.t), s0.py && pyOn() ? G.el('small.py', s0.py) : null, s0.vi ? G.el('small', s0.vi) : null);
      })));
      var inp = G.el('input.ai-in', { type: 'text', maxlength: '300', autocomplete: 'off', placeholder: zh() ? '用中文说… (nói hoặc gõ tiếng Trung)' : 'Say something in English…',
        onkeydown: function (e) { if (e.key === 'Enter') send(inp.value); } });
      if (prefill) inp.value = prefill;
      var mic = G.micOn && G.micOn() ? G.el('button.btn.seal.ai-mic', { 'aria-label': 'Nói', onclick: function () {
        if (G.listening && G.listening()) { G.stopListen(); return; }
        mic.className = 'btn seal ai-mic on'; mic.lastChild.textContent = ' Đang nghe…';
        G.listen(L.lang, function (err, alts) {
          mic.className = 'btn seal ai-mic'; mic.lastChild.textContent = ' Nói';
          if (err) { if (err.code !== 'aborted') G.toast(err.msg); return; }
          inp.value = alts[0]; send(alts[0]);
        }, function (part) { inp.value = part; });
      } }, G.ic3('mic', 'ic3-s'), G.el('span', ' Nói')) : null;
      box.appendChild(G.el('div.ai-row', mic, inp, G.el('button.btn.ai-send', { onclick: function () { send(inp.value); } }, 'Gửi')));
      box.appendChild(G.el('div.row', G.el('button.btn', { onclick: function () { if (turns) aiFinish(); else home(); } }, turns ? 'Kết thúc ›' : '‹ Quay lại')));
      scrollEnd();
    }
    function send(text) {
      text = String(text || '').trim();
      if (!text || busy) return;
      busy = true; turns++;
      var me = meLine(text, null), wait = G.el('div.tline', G.el('div.tbubble.ai-wait', G.el('b', npc().name), G.el('div.small.faint', 'đang trả lời…')));
      log.appendChild(me); log.appendChild(wait); box.innerHTML = ''; scrollEnd();
      aiCall(hist, text, function (err, res) {
        busy = false; if (wait.parentNode) wait.parentNode.removeChild(wait);
        if (err) {
          turns--; if (me.parentNode) me.parentNode.removeChild(me);
          box.innerHTML = ''; box.appendChild(G.el('div.ai-err', err.msg));
          if (err.stop) box.appendChild(G.el('div.row', G.el('button.btn', { onclick: function () { if (turns) aiFinish(); else home(); } }, '‹ Các tình huống')));
          else { var keep = box.firstChild; ask(text); box.insertBefore(keep, box.firstChild); }
          scrollEnd(); return;
        }
        hist.push({ who: 'me', text: text });
        if (res.fix && res.fix.right && res.fix.right !== text) {
          fixes.push({ wrong: text, right: res.fix.right, why: res.fix.why_vi || '' });
          log.appendChild(G.el('div.ai-fix', G.el('b', 'Nói tự nhiên hơn:'), G.el('div.en', res.fix.right), res.fix.why_vi ? G.el('div.small', res.fix.why_vi) : null, speak(res.fix.right)));
        }
        log.appendChild(npcLine(res.reply, res.reply_vi, res.reply_py)); G.say(res.reply, L.lang);
        hist.push({ who: 'npc', text: res.reply });
        sugg = (res.suggest || []).slice(0, 2).map(function (t, i) { return { t: t, vi: (res.suggest_vi || [])[i] || '', py: (res.suggest_py || [])[i] || '' }; }).filter(function (s0) { return s0.t; });
        if (res.done || turns >= AI_TURNS) { aiFinish(); return; }
        ask('');
      });
    }
    function aiFinish() {
      var st = state(), td = G.today(), firstToday = !(td.aiNoi && td.aiNoi[id]), xp = firstToday ? 15 : 5;
      td.aiNoi = td.aiNoi || {}; td.aiNoi[id] = (td.aiNoi[id] || 0) + 1;
      st.ai = (st.ai || 0) + 1;
      G.markTask('noi'); G.addXp(xp); G.updateHud(); G.sfx('done');
      td.hoiThoai = td.hoiThoai || [];
      td.hoiThoai.push({ noi: id, ten: L.title, tinhHuong: 'Nói tự do (AI)', luc: G.vnNow().slice(11, 16), diem: null, luot: turns });
      if (G.srsAdd) fixes.forEach(function (f) { var c = { t: 'item', en: f.right, vi: f.why || ('Thay cho: ' + f.wrong) }; if (zh()) c.l = 'zh'; G.srsAdd(c); });   // câu đã sửa vào kho ôn
      G.save();
      G.track && G.track('ai_talk_xong', { lang: L.lang, noi: id, luot: turns, sua: fixes.length });
      box.innerHTML = '';
      box.appendChild(G.el('div.result.pass', G.el('b', 'Xong: nói tự do với ' + npc().name), G.el('div', turns + ' lượt nói · +' + xp + ' XP'),
        fixes.length ? G.el('div.small', fixes.length + ' câu được sửa đã vào kho ôn.') : G.el('div.small', 'Không có câu nào cần sửa. Giỏi lắm!')));
      box.appendChild(G.el('div.row', G.el('button.btn', { onclick: home }, '‹ Các tình huống'),
        G.el('button.btn.seal', { onclick: function () { G.closeLesson(); } }, 'Xong ›')));
      scrollEnd();
    }
  }

  /* đồ kỷ niệm đã nhận, cho Ngôi nhà chung */
  G.souvenirs = function () {
    var out = [];
    for (var k in G.LIFE) if (G.LIFE.hasOwnProperty(k) && G.LIFE[k].souvenir) out.push({ id: k, place: G.LIFE[k].title, item: G.LIFE[k].souvenir, got: !!(G.S.doiSong[k] && G.S.doiSong[k].kyNiem) });
    return out;
  };
})();
