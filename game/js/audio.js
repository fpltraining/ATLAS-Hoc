/* Đọc to: ưu tiên tệp giọng AI có sẵn của ATLAS (../audio/<lang>/<khoá>.mp3), không có thì dùng giọng của máy.
   Âm thanh hiệu ứng (đúng, sai, xong) tạo bằng WebAudio, không cần tệp. */
var G = window.G || (window.G = {});

(function () {
  var index = null;          // { en: Set-like object, zh: ... }
  var loading = false;
  var player = new Audio();
  player.preload = 'auto';

  function loadIndex() {
    if (index || loading) return;
    loading = true;
    var x = new XMLHttpRequest();
    x.open('GET', '../data/audio.json');
    x.onload = function () {
      try {
        var j = JSON.parse(x.responseText);
        index = {};
        for (var lang in j) {
          var m = {};
          for (var i = 0; i < j[lang].length; i++) m[j[lang][i]] = 1;
          index[lang] = m;
        }
      } catch (e) { index = {}; }
    };
    x.onerror = function () { index = {}; loading = false; };
    x.send();
  }
  loadIndex();

  // Isolated Mandarin tones, resynthesized from the female 麻 in 这是麻。
  // Keep natural connected speech intact, including tone sandhi.
  var maTone = { '妈': 1, '麻': 2, '马': 3, '骂': 4 };
  // The published pack contains only files successfully rendered. A local
  // preview can additionally request the current lesson from its build queue.
  var english = {}, pendingEnglish = {};
  if(window.fetch)fetch('sfx/english/index.json?v=203').then(function(res){
    return res.ok ? res.json() : null;
  }).then(function(pack){
    if(!pack)return;
    english=pack.ready||{};
    if(location.hostname==='127.0.0.1')pendingEnglish=pack.pending||{};
  }).catch(function(){});
  var mandarin = {}, onDemand = {};
  if(window.fetch)fetch('sfx/mandarin/index.json?v=203').then(function(res){
    return res.ok ? res.json() : null;
  }).then(function(pack){
    if(!pack)return;
    mandarin=pack.ready||{};
    if(location.hostname==='127.0.0.1')onDemand=pack.pending||{};
  }).catch(function(){});
  G.audioUrl = function (text, lang, preload) {
    if (lang === 'zh' && Object.prototype.hasOwnProperty.call(maTone, text)) {
      return 'sfx/mandarin/ma' + maTone[text] + '.mp3';
    }
    var k = G.audioKey(lang, text);
    if(lang==='en'){
      if(english[k]||(!preload&&pendingEnglish[k]))return 'sfx/english/'+k+'.mp3?v=203';
      if(preload&&pendingEnglish[k])return null;
    }
    if(lang==='zh'){
      var id=text==='子'&&G.isZiSuffix&&G.isZiSuffix()?'zi5':k;
      if(mandarin[id]||(!preload&&onDemand[id]))return 'sfx/mandarin/'+id+'.mp3?v=203';
      if(preload&&onDemand[id])return null;
    }
    if (!index || !index[lang]) return null;
    if (!index[lang][k]) return null;
    // v=2: giọng đã chuẩn hoá âm lượng; v=3: tệp lệch âm lượng đã chỉnh lại (21/11/2026, data/audio.json mục fix)
    // G.AUDIO_BASE: đặt trong js/cloud_config.js khi chuyển kho giọng đọc (24.000 tệp) sang CDN, vd 'https://cdn.example.com/audio/'
    return (G.AUDIO_BASE || '../audio/') + lang + '/' + k + '.mp3?v=' + (index.fix && index.fix[lang + '/' + k] ? 3 : 2);
  };

  function speakTts(text, lang, slow) {
    if (!window.speechSynthesis) return;
    try {
      speechSynthesis.cancel();
      var u = new SpeechSynthesisUtterance(text);
      u.lang = lang === 'zh' ? 'zh-CN' : lang === 'vi' ? 'vi-VN' : 'en-US';
      u.rate = typeof slow === 'number' ? 0.85 * slow : slow ? 0.55 : 0.85;
      u.volume = 0.6;   // giọng máy to hơn giọng AI: hạ xuống cho đều
      var vs = speechSynthesis.getVoices();
      for (var i = 0; i < vs.length; i++) if (vs[i].lang && vs[i].lang.replace('_', '-').indexOf(u.lang) === 0) { u.voice = vs[i]; break; }
      speechSynthesis.speak(u);
    } catch (e) { /* máy không có giọng */ }
  }

  /* tắt giọng mẫu đang phát (trước khi bật micro, để micro không thu lại tiếng loa) */
  /* sau khi dùng micro, iPad chuyển âm thanh sang chế độ gọi (nhỏ hơn): tạo lại trình phát để về âm lượng thường */
  G.audioReset = function () { clearLine();try { player.pause(); } catch (e) { /* bỏ qua */ } player = new Audio(); player.preload = 'auto'; if (ctx && ctx.state === 'running' && ctx.suspend) { ctx.suspend().then(function () { ctx.resume(); }); } };
  var playbackId = 0;
  G.hush = function () {
    playbackId++;
    clearLine();
    try { player.pause(); } catch (e) { /* bỏ qua */ }
    try { if (window.speechSynthesis) speechSynthesis.cancel(); } catch (e2) { /* bỏ qua */ }
  };

  /* đọc câu; slow = true thì đọc chậm (70% tốc độ, giữ nguyên cao độ giọng) */
  /* ---------- phụ đề sáng theo chữ khi nghe (mẫu "voice" của taste-skill): câu đang đọc trên màn hình,
     chữ nào đã đọc tới thì rõ, chữ chưa đọc mờ đi, chữ đang đọc màu cam; đọc xong cả câu rõ lại như cũ.
     Thời điểm từng chữ chia theo độ dài chữ trên thời lượng tệp giọng (giọng máy: ước theo tốc độ đọc). ---------- */
  var kw = null;
  function ownText(el) {
    if (el._kw) return el._kw.map(function (k) { return k.textContent; }).join(' ');   // đã tách chữ ở lần nghe trước
    var t = ''; for (var n = el.firstChild; n; n = n.nextSibling) if (n.nodeType === 3) t += n.nodeValue; return t.replace(/\s+/g, ' ').replace(/^\s+|\s+$/g, ''); }
  function wrapWords(el) {
    if (el._kw) return el._kw;
    var spans = [], kids = [];
    for (var n = el.firstChild; n; n = n.nextSibling) if (n.nodeType === 3 && /\S/.test(n.nodeValue)) kids.push(n);
    kids.forEach(function (tn) {
      var frag = document.createDocumentFragment(), parts = tn.nodeValue.split(/(\s+)/);
      parts.forEach(function (p) {
        if (!p) return;
        if (/^\s+$/.test(p)) { frag.appendChild(document.createTextNode(p)); return; }
        var s = document.createElement('span'); s.className = 'kw'; s.textContent = p; frag.appendChild(s); spans.push(s);
      });
      el.replaceChild(frag, tn);
    });
    el._kw = spans;
    return spans;
  }
  function kwStop() {
    if (!kw) return;
    clearInterval(kw.t);
    kw.hosts.forEach(function (h) { h.classList.remove('kw-on'); var s = h._kw || []; for (var i = 0; i < s.length; i++) s[i].className = 'kw'; });
    kw = null;
  }
  function kwStart(text, slow, viaPlayer, track) {
    track=track||player;
    kwStop();
    if (!text || (G.calm && G.calm())) return;
    var hosts = [], all = document.querySelectorAll('.en, .wbig, .wex > div:first-child, .rd-line > span, [data-say]');
    for (var i = 0; i < all.length; i++) { var el = all[i]; if (el.offsetParent && ownText(el) === text) hosts.push(el); }
    if (!hosts.length) return;
    var lists = hosts.map(wrapWords), n = lists[0].length, w = [], tot = 0;
    for (i = 0; i < n; i++) { tot += lists[0][i].textContent.length + 1; w.push(tot); }
    var est = (tot * (typeof slow === 'number' ? 62 / slow : slow ? 95 : 62)) + 300, t0 = Date.now();
    hosts.forEach(function (h) { h.classList.add('kw-on'); });
    kw = { hosts: hosts, t: setInterval(function () {
      var f, d = viaPlayer && track.duration;
      if (viaPlayer && d && isFinite(d)) f = track.ended ? 1 : track.currentTime / d; else f = (Date.now() - t0) / est;
      var at = f * tot, k;
      lists.forEach(function (sp) { for (k = 0; k < sp.length; k++) sp[k].className = 'kw' + (w[k] <= at ? ' lit' : (k === 0 || w[k - 1] <= at) ? ' lit cur' : ''); });
      if (f >= 1 || (viaPlayer && track.paused && Date.now() - t0 > 400)) kwStop();
    }, 60) };
  }
  // Analyse only local classroom speech. The analyser never sees the microphone,
  // background music or sound effects. Leave the ordinary audio player untouched.
  var lessonAudio, meter, samples, bins, speaker='', lineId=0, finished;
  var teacherIndex={},finishTurn=null,teachingCue=null;
  function cue(node){
    if(teachingCue)teachingCue.classList.remove('teaching-now');
    teachingCue=node||null;
    if(node)node.classList.add('teaching-now');
  }
  if(window.fetch)fetch('sfx/co-giao/index.json?v=200',{cache:'no-cache'}).then(function(r){
    return r.ok?r.json():{};
  }).then(function(index){teacherIndex=index;}).catch(function(){});
  var speechTurn=0, utterance=null, wordAt=0, wordShape='';
  function clearLine(natural){
    if(natural!==true){
      speechTurn++;cue(null);
      var reset=finishTurn;finishTurn=null;if(reset)reset();
    }
    if(utterance){utterance=null;window.speechSynthesis.cancel();}
    if(lessonAudio)lessonAudio.pause();
    speaker='';lineId++;
    var cb=finished;finished=null;if(cb)cb(natural===true);
  }
  G.stopClassLine=clearLine;
  G.classSpeech=function(id){
    if(id==='teacher'&&utterance&&wordAt){
      var age=(performance.now()-wordAt)/1000;
      var strength=.38*Math.max(0,Math.sin(Math.min(1,age/.27)*Math.PI));
      return {a:strength*.72,i:/[eiêy]/i.test(wordShape)?strength:0,u:/[uôoư]/i.test(wordShape)?strength:0};
    }
    if(!id||id!==speaker||!meter||lessonAudio.paused||lessonAudio.ended||lessonAudio.readyState<2)return null;
    meter.getByteTimeDomainData(samples);
    var power=0,i;
    for(i=0;i<samples.length;i++){
      var v=(samples[i]-128)/128;power+=v*v;
    }
    var open=Math.min(.68,Math.max(0,Math.sqrt(power/samples.length)-.007)*4.8);
    if(!open)return null;
    meter.getByteFrequencyData(bins);
    var low=0,mid=0,high=0,unit=ctx.sampleRate/meter.fftSize;
    for(i=1;i<bins.length&&i*unit<3500;i++){
      var energy=Math.pow(bins[i]/255,4);
      if(i*unit<450)low+=energy;else if(i*unit<1100)mid+=energy;else high+=energy;
    }
    var sum=.01+low+mid+high,wide=high/sum,round=low/sum;
    return {a:open*(.38+.62*mid/sum),i:open*wide,u:open*round*(1-wide)};
  };
  G.playClassLine=function(url,id,rate,done,queued){
    if(!url)return false;
    if(!queued)G.hush();
    var token=++lineId;
    if(!lessonAudio){
      lessonAudio=new Audio();
      try{
        var context=ac();
        if(context&&context.createMediaElementSource){
          var node=context.createMediaElementSource(lessonAudio);
          node.connect(context.destination);
          meter=context.createAnalyser();meter.fftSize=1024;meter.smoothingTimeConstant=.32;
          samples=new Uint8Array(meter.fftSize);bins=new Uint8Array(meter.frequencyBinCount);node.connect(meter);
        }
      }catch(ignore){meter=null;}
    }
    if(ctx&&ctx.state==='suspended')ac();
    speaker=id;finished=done;
    function stop(){if(token===lineId)clearLine(true);}
    lessonAudio.onended=stop;lessonAudio.onerror=stop;
    lessonAudio.src=url;lessonAudio.playbackRate=rate||1;
    var run=lessonAudio.play();if(run&&run.catch)run.catch(stop);
    return true;
  };
  // A new action invalidates pending pauses as well as the current clip.
  // Resolve only reviewed curriculum keys. Never split learner text, Mandarin
  // lessons, or already native examples. Share the original highlight and turn.
  G.teacherParts=function(parts){
    if(!G.teacherEnglish || (G.lang&&G.lang()==='zh'))return parts;
    var result=[];
    parts.forEach(function(p){
      var key=p&&p.text&&!p.lang&&!p.file&&G.audioKey('vi',p.text);
      var series=key&&G.teacherEnglish[key];
      if(!series){result.push(p);return;}
      series.forEach(function(line,i){
        result.push({text:line.text,lang:line.lang,cue:p.cue,file:line.file,joined:i<series.length-1});
      });
    });
    return result;
  };
  G.teach=function(parts,done){
    parts=G.teacherParts(parts);
    G.hush();
    var turn=speechTurn,pos=0;finishTurn=done;
    function next(){
      if(turn!==speechTurn)return;
      if(pos>=parts.length){cue(null);finishTurn=null;if(done)done();return;}
      var part=parts[pos++];
      if(!part){next();return;}
      cue(part.cue);
      var key=part.text&&!part.lang?G.audioKey('vi',part.text):'';
      var url=part.file||(key&&teacherIndex[key]?'sfx/co-giao/'+key+'.mp3?v=178':part.lang&&G.audioUrl(part.text,part.lang));
      function later(){setTimeout(next,part.joined?65:210);}
      if(url){
        G.playClassLine(url,'teacher',1,function(ok){if(ok)later();},true);
        return;
      }
      var synth=window.speechSynthesis,language=part.lang||'vi';
      var voices=synth?synth.getVoices().filter(function(v){return v.lang.slice(0,2)===language;}):[];
      if(!voices.length||!part.text){next();return;}
      var u=new SpeechSynthesisUtterance(part.text);
      u.voice=voices.filter(function(v){return /HoaiMy|Hoài My|Southern|Sài Gòn/i.test(v.name);})[0]||voices[0];
      if(language==='en')u.voice=voices.find(function(v){return /Samantha|Jenny|Aria|Google US English/i.test(v.name);})||voices.find(function(v){return /^en-US/i.test(v.lang);})||voices[0];
      u.lang=u.voice.lang;u.rate=.92;utterance=u;wordAt=0;
      u.onstart=u.onboundary=function(e){if(u===utterance){wordAt=performance.now();wordShape=u.text.slice(e.charIndex,e.charIndex+4);}};
      u.onend=u.onerror=function(){if(u===utterance){utterance=null;later();}};
      synth.speak(u);
    }
    next();
  };
  G.say = function (text, lang, slow, sequence) {
    G.hush();
    var requestId = playbackId;
    lang = lang || 'en';
    if (!slow && G.S && G.S.caiDat && G.S.caiDat.tocDo && G.S.caiDat.tocDo !== 1) slow = G.S.caiDat.tocDo;   // tốc độ chung (Cài đặt)
    // danh sách giọng AI chưa tải xong: chờ một chút thay vì đọc bằng giọng máy (to nhỏ khác nhau)
    if (!index && (G._sayWait = (G._sayWait || 0) + 1) < 15) { setTimeout(function () { if (requestId === playbackId) G.say(text, lang, slow, sequence); }, 200); return; }
    G._sayWait = 0;
    player.volume = 1;
    var url = G.audioUrl(text, lang);
    if (url) {
      var rate = typeof slow === 'number' ? slow : slow ? 0.7 : 1;   // slow: true = chậm 70%, hoặc một tốc độ cụ thể (0,7 … 1,2)
      if(!sequence&&G.navScene&&/^classroom_/.test(G.navScene())&&!G.AUDIO_BASE&&ctx&&ctx.state==='running'){
        G.playClassLine(url,'teacher',rate,kwStop);
        kwStart(text,slow,true,lessonAudio);
        return;
      }
      player.src = url;
      try {
        player.preservesPitch = true; player.webkitPreservesPitch = true; player.mozPreservesPitch = true;
        player.defaultPlaybackRate = rate; player.playbackRate = rate;
      } catch (e) { /* máy cũ không đổi được tốc độ */ }
      var p = player.play();
      if (p && p.catch) p.catch(function (err) { if (requestId !== playbackId || (err && err.name === "AbortError")) return; speakTts(text, lang, slow); kwStart(text, slow, false); });
      kwStart(text, slow, true);
    } else {
      if (window.__qaMiss) window.__qaMiss(lang, String(text));   // tools/qa-run.mjs: ghi câu chưa có giọng Kokoro
      speakTts(text, lang, slow); kwStart(text, slow, false);
    }
  };
  G.saySlow = function (text, lang) { G.say(text, lang, true); };
  /* Đọc lần lượt nhiều câu (nghe cả chương): onLine(i) báo câu đang đọc, onDone khi hết. Trả về hàm dừng.
     Chờ tệp giọng đọc xong mới sang câu sau; máy không phát được tệp thì ước theo độ dài câu. */
  G.sayList = function (texts, lang, slow, onLine, onDone) {
    var i = -1, stopped = false, tm = 0, p = null;
    function next() {
      clearTimeout(tm); if (p) p.onended = null;
      if (stopped) return;
      i++;
      if (i >= texts.length) { stopped = true; if (onDone) onDone(); return; }
      if (onLine) onLine(i);
      var t = texts[i], rate = typeof slow === 'number' ? slow : slow ? 0.7 : 1;
      G.say(t, lang, slow, true);
      p = player;
      p.onended = function () { p.onended = null; clearTimeout(tm); tm = setTimeout(next, 450); };
      tm = setTimeout(next, (t.length * 75 / rate) * 1.8 + 2500);   // dự phòng khi không có sự kiện kết thúc (giọng máy)
    }
    next();
    return function () { stopped = true; clearTimeout(tm); if (p) p.onended = null; G.hush(); };
  };
  /* cặp nút nghe thường 🔊 và nghe chậm 🐢 */
  G.sayBtns = function (text, lang) {
    return G.el('span.say2',
      G.el('button.speak', { 'aria-label': 'Nghe', onclick: function (e) { e.stopPropagation(); G.say(text, lang); } }, G.ic3('speaker')),
      G.el('button.speak.slow', { 'aria-label': 'Nghe chậm', onclick: function (e) { e.stopPropagation(); G.say(text, lang, true); } }, G.ic3('turtle')));
  };

  /* Tải sẵn tệp giọng của một phòng để học được khi mất mạng (service worker giữ lại) */
  G.warmAudio = function (texts, lang) {
    if (!index) { setTimeout(function () { G.warmAudio(texts, lang); }, 800); return; }
    for (var i = 0; i < texts.length; i++) {
      var u = G.audioUrl(texts[i], lang, true);
      if (u) { var x = new XMLHttpRequest(); x.open('GET', u); x.send(); }
    }
  };

  /* tiếng mưa rơi nhỏ (nhiễu trắng lọc trầm), chỉ khi bật âm thanh */
  var rainNode = null;
  G.rainSound = function (on) {
    if (G.AMB_FILES && G.AMB_FILES.rain) on = false;   // có tệp mưa thật: G.ambience lo, tắt tiếng mưa tạo bằng máy
    var a = on ? ac() : ctx;   // chỉ tắt thì không đánh thức âm thanh (trước lần chạm đầu)
    if (!on || !a || (G.S && G.S.caiDat && G.S.caiDat.amThanh === false)) { if (rainNode) { try { rainNode.g.gain.setTargetAtTime(0, a.currentTime, 0.4); var rn = rainNode; setTimeout(function () { try { rn.s.stop(); } catch (e) { /* bỏ qua */ } }, 1500); } catch (e2) { /* bỏ qua */ } rainNode = null; } return; }
    if (rainNode) return;
    try {
      var len = a.sampleRate * 2, buf = a.createBuffer(1, len, a.sampleRate), d = buf.getChannelData(0), last = 0;
      for (var i = 0; i < len; i++) { last = (last + 0.02 * (Math.random() * 2 - 1)) / 1.02; d[i] = last * 3.5; }
      var s = a.createBufferSource(); s.buffer = buf; s.loop = true;
      var f = a.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 1400;
      var g = a.createGain(); g.gain.value = 0; s.connect(f); f.connect(g); g.connect(a.destination); s.start();
      g.gain.setTargetAtTime(0.06, a.currentTime, 1);
      rainNode = { s: s, g: g };
    } catch (e3) { rainNode = null; }
  };

  /* sấm rền xa sau tia chớp (nhiễu trầm), chỉ khi bật âm thanh */
  G.thunder = function () {
    var a = ac(); if (!a || (G.S && G.S.caiDat && G.S.caiDat.amThanh === false)) return;
    if (G.sfxFile('sfx_thunder_far_' + (Math.random() < 0.5 ? 1 : 2), 0.5 + Math.random() * 0.25, 0.9 + Math.random() * 0.15)) return;   // sấm thật
    try {
      var len = Math.floor(a.sampleRate * 3.2), buf = a.createBuffer(1, len, a.sampleRate), d = buf.getChannelData(0), last = 0;
      for (var i = 0; i < len; i++) { var k = i / len; last = (last + 0.04 * (Math.random() * 2 - 1)) / 1.04; d[i] = last * 6 * Math.pow(1 - k, 1.6) * (k < 0.04 ? k / 0.04 : 1) * (0.7 + 0.3 * Math.sin(k * 40)); }
      var s = a.createBufferSource(), f = a.createBiquadFilter(), g = a.createGain();
      s.buffer = buf; f.type = 'lowpass'; f.frequency.value = 260; g.gain.value = 0.22;
      s.connect(f); f.connect(g); g.connect(a.destination); s.start();
    } catch (e) { /* bỏ qua */ }
  };

  /* ---------- âm thanh hiệu ứng ---------- */
  var ctx = null;
  function ac() {
    if (!ctx) { var C = window.AudioContext || window.webkitAudioContext; if (!C) return null; try { ctx = new C(); } catch (e) { return null; } }
    if (ctx.state === 'suspended' && ctx.resume) ctx.resume();
    return ctx;
  }
  G.audioCtx = ac;
  /* ---------- tiếng thật từ tệp (game/sfx/, nguồn miễn phí CC0 / CC-BY, xem sfx/CREDITS.md) ----------
     Tải về một lần, giải mã thành bộ đệm WebAudio: phát ngay không trễ (bước chân), lặp liền mạch (tiếng nền).
     Tệp tiếng nền có đệm 0,5 giây hai đầu: lặp từ 0,5 s tới (dài − 0,5 s) nên chỗ nối không hở, không tách. */
  var SFXV = 2;   // đổi khi thay nội dung tệp tiếng cũ (máy tải lại); tệp mới tên mới thì không cần
  G.SFX_FILES = G.SFX_FILES || {};
  G.AMB_FILES = G.AMB_FILES || {};
  (function () {
    var s = ['door_wood', 'page_turn', 'paper_pop_1', 'paper_pop_2', 'paper_pop_3', 'chair_pull', 'chair_push', 'chair_sit', 'fish_splash',
      'thunder_far_1', 'thunder_far_2', 'duck', 'horn_soft', 'school_bell', 'shuttle_door',
      'ui_right', 'ui_wrong', 'ui_done', 'ui_quest', 'ui_chest', 'ui_tap', 'ui_tab', 'pen_write'];   // ui_*: Kenney Interface Sounds (CC0); pen_write: bút chì (CC0)
    for (var i = 1; i <= 5; i++) s.push('step_grass_' + i, 'step_stone_' + i, 'step_wood_' + i);
    for (var j = 0; j < s.length; j++) if (!G.SFX_FILES['sfx_' + s[j]]) G.SFX_FILES['sfx_' + s[j]] = 'sfx/sfx_' + s[j] + '.mp3?v=' + SFXV;
    var a = { birds: 'birds_morning', city: 'city_day', crickets: 'crickets_night', wind: 'wind_storm', rain: 'rain_light', rainHeavy: 'rain_heavy',
      river: 'river', classroom: 'classroom', shuttle: 'shuttle_drive', cafe: 'cafe', market: 'market', playground: 'playground', crowd: 'market' };   // crowd: tiếng người rì rầm ngoài phố (cùng bản ghi đám đông của chợ)   // cafe, market, playground: tools/sfx/build-amb.py
    for (var k in a) if (a.hasOwnProperty(k) && !G.AMB_FILES[k]) G.AMB_FILES[k] = 'sfx/amb_' + a[k] + '.mp3?v=' + SFXV;
  })();
  function muted() { return !!(G.S && G.S.caiDat && G.S.caiDat.amThanh === false); }
  var BUF = {}, BUSY = {}, BAD = {};
  function loadBuf(url, cb) {
    if (BUF[url]) { if (cb) cb(BUF[url]); return; }
    if (BUSY[url] || BAD[url]) return;
    var a = ctx; if (!a) return;
    BUSY[url] = 1;
    var x = new XMLHttpRequest(); x.open('GET', url); x.responseType = 'arraybuffer';
    x.onload = function () {
      if (x.status !== 200 && x.status !== 0) { BUSY[url] = 0; BAD[url] = 1; return; }
      try {
        a.decodeAudioData(x.response, function (b) { BUF[url] = b; BUSY[url] = 0; if (cb) cb(b); }, function () { BUSY[url] = 0; BAD[url] = 1; });
      } catch (e) { BUSY[url] = 0; BAD[url] = 1; }
    };
    x.onerror = function () { BUSY[url] = 0; };
    x.send();
  }
  /* phát một tiếng: trả về true nếu phát được (chưa tải xong thì tải trước, lần sau mới kêu) */
  G.sfxFile = function (n, vol, rate) {
    var u = G.SFX_FILES[n], a = G.audioReady(); if (!u || !a || muted()) return false;
    var b = BUF[u]; if (!b) { loadBuf(u); return false; }
    try {
      var s = a.createBufferSource(), g = a.createGain();
      s.buffer = b; if (rate) s.playbackRate.value = rate;
      g.gain.value = vol === undefined ? 0.6 : vol; s.connect(g); g.connect(a.destination); s.start(0);
      return true;
    } catch (e) { return false; }
  };
  /* tải sẵn các tiếng ngắn sau lần chạm đầu (bước chân, cửa, ghế...) */
  function warmSfx() { for (var n in G.SFX_FILES) if (G.SFX_FILES.hasOwnProperty(n)) loadBuf(G.SFX_FILES[n]); }
  /* bước chân theo mặt đất: grass / stone / wood, đổi ngẫu nhiên 5 tiếng, cao độ lệch nhẹ cho tự nhiên */
  var lastStep = 0;
  G.footstep = function (surf, vol) {
    var k = 1 + Math.floor(Math.random() * 5); if (k === lastStep) k = k % 5 + 1; lastStep = k;
    G.sfxFile('sfx_step_' + (surf || 'stone') + '_' + k, (vol || 0.32) * (0.85 + Math.random() * 0.3), 0.94 + Math.random() * 0.12);
  };

  /* ---------- tiếng nền lặp: G.ambSet(loại, âm lượng 0–1), gọi mỗi khung; về 0 thì tắt dần ---------- */
  var LOOPS = {};
  G.ambSet = function (kind, vol) {
    var u = G.AMB_FILES[kind], a = G.audioReady(); if (!u || !a) return !!u;
    var L = LOOPS[kind];
    if (vol > 0.003 && !L) {
      if (!BUF[u]) { loadBuf(u); return true; }
      L = LOOPS[kind] = { g: a.createGain(), s: null, vol: 0, idle: 0 };
      L.g.gain.value = 0; L.g.connect(a.destination);
      var b = BUF[u], s = a.createBufferSource(); s.buffer = b; s.loop = true;
      s.loopStart = Math.min(0.5, b.duration / 4); s.loopEnd = b.duration - s.loopStart;
      s.connect(L.g); s.start(0, s.loopStart + Math.random() * (s.loopEnd - s.loopStart) * 0.9); L.s = s;
    }
    if (!L) return true;
    if (Math.abs(vol - L.vol) > 0.002) { L.vol = vol; L.g.gain.setTargetAtTime(vol, a.currentTime, 0.6); }
    if (vol <= 0.003) { L.idle += 1; if (L.idle > 240) { try { L.s.stop(); L.s.disconnect(); L.g.disconnect(); } catch (e) { /* bỏ qua */ } delete LOOPS[kind]; } }
    else L.idle = 0;
    return true;
  };
  /* tiếng bút chì khi viết chữ Hán: bảng viết (pen.js) gọi G.penSound khi đặt bút, đưa bút, nhấc bút.
     Vòng lặp tiếng bút thật (sfx_pen_write, đệm 0,3 s hai đầu), to nhỏ theo tốc độ nét và lực nhấn như bút thật. */
  var PEN = null, PEN_PAD = 0.3;
  G.penSound = {
    init: function () { var u = G.SFX_FILES.sfx_pen_write; if (u && ctx) loadBuf(u); return !!ctx; },
    start: function () {
      var a = G.audioReady(), u = G.SFX_FILES.sfx_pen_write; if (!a || !u || muted()) return;
      var b = BUF[u]; if (!b) { loadBuf(u); return; }
      G.penSound.end(true);
      try {
        var s = a.createBufferSource(), g = a.createGain();
        s.buffer = b; s.loop = true; s.loopStart = PEN_PAD; s.loopEnd = b.duration - PEN_PAD;
        g.gain.value = 0; s.connect(g); g.connect(a.destination);
        s.start(0, PEN_PAD + Math.random() * (b.duration - 2 * PEN_PAD) * 0.9);
        PEN = { s: s, g: g };
      } catch (e) { PEN = null; }
    },
    move: function (tocDo, luc) {   // tocDo: điểm ảnh mỗi mili-giây; luc: lực nhấn 0…1 (ngón tay: 0)
      var a = ctx; if (!PEN || !a) return;
      var vol = 0.55 * Math.min(1, tocDo / 1.6) * (0.45 + 0.55 * (luc || 0.4));
      PEN.g.gain.setTargetAtTime(vol, a.currentTime, 0.03);
    },
    end: function (now) {
      var a = ctx, P = PEN; if (!P || !a) return;
      PEN = null;
      try { P.g.gain.setTargetAtTime(0, a.currentTime, now ? 0.01 : 0.04); } catch (e) { /* bỏ qua */ }
      setTimeout(function () { try { P.s.stop(); P.s.disconnect(); P.g.disconnect(); } catch (e2) { /* bỏ qua */ } }, now ? 60 : 260);
    }
  };
  G.ambState = function () { var o = {}; for (var k in LOOPS) if (LOOPS.hasOwnProperty(k)) o[k] = Math.round(LOOPS[k].vol * 100) / 100; var n = 0; for (var u in BUF) if (BUF.hasOwnProperty(u)) n++; o._buffers = n; return o; };   // để kiểm tra
  G.ambStopAll = function () { for (var k in LOOPS) if (LOOPS.hasOwnProperty(k)) G.ambSet(k, 0); };
  /* tắt hẳn mọi tiếng nền ngay (về sảnh, ẩn app) */
  G.ambKill = function () {
    var a = ctx;
    for (var k in LOOPS) if (LOOPS.hasOwnProperty(k)) { try { if (a) LOOPS[k].g.gain.setTargetAtTime(0, a.currentTime, 0.15); var s = LOOPS[k].s; setTimeout(function () { try { s.stop(); } catch (e) { /* bỏ qua */ } }, 800); } catch (e2) { /* bỏ qua */ } delete LOOPS[k]; }
  };
  G.audioReady = function () { return ctx && ctx.state === 'running' ? ctx : null; };   // chỉ lấy khi đã mở (sau lần chạm đầu), không đánh thức mỗi khung
  window.addEventListener('touchend', function () { setTimeout(warmSfx, 300); }, { once: true, passive: true });
  window.addEventListener('mouseup', function () { setTimeout(warmSfx, 300); }, { once: true });
  document.addEventListener('visibilitychange', function () { if (document.hidden) G.ambKill(); });
  /* đang có giọng đọc (để nhạc nền nhỏ lại) */
  G.voiceBusy = function () {
    try { return (!player.paused && !player.ended) || !!(lessonAudio && !lessonAudio.paused && !lessonAudio.ended) || !!(window.speechSynthesis && (speechSynthesis.speaking || speechSynthesis.pending)); } catch (e) { return false; }
  };
  window.addEventListener('touchstart', function () { ac(); }, { once: true, passive: true });
  window.addEventListener('mousedown', function () { ac(); }, { once: true });

  function tone(f, at, dur, type, vol) {
    var a = ac(); if (!a) return;
    var t = a.currentTime + at;
    var o = a.createOscillator(), g = a.createGain();
    o.type = type || 'sine';
    o.frequency.setValueAtTime(f, t);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime((vol || 0.15) * 0.45, t + 0.015);   // hiệu ứng nhỏ hơn giọng đọc
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(a.destination);
    o.start(t); o.stop(t + dur + 0.05);
  }
  /* tiếng giao diện: ghi âm thật của Kenney Interface Sounds (CC0, sfx/sfx_ui_*.mp3); chưa tải xong thì dùng tiếng tổng hợp cũ */
  var UI_SND = { right: 0.5, wrong: 0.42, done: 0.55, quest: 0.45, chest: 0.6, tap: 0.16, tab: 0.22 };
  G.sfx = function (kind) {
    if (G.S && G.S.caiDat && G.S.caiDat.amThanh === false) return;
    if(kind==='tap'||kind==='tab'){
      var a=ac();if(a&&!(G.S&&G.S.caiDat&&G.S.caiDat.amThanh===false)){
        var t=a.currentTime,o=a.createOscillator(),o2=a.createOscillator(),v=a.createGain();
        o.type='sine';o.frequency.setValueAtTime(kind==='tab'?410:340,t);o.frequency.exponentialRampToValueAtTime(kind==='tab'?560:440,t+.075);
        o2.type='sine';o2.frequency.setValueAtTime(820,t+.018);o2.frequency.exponentialRampToValueAtTime(690,t+.085);
        v.gain.setValueAtTime(.0001,t);v.gain.exponentialRampToValueAtTime(kind==='tab'?.028:.022,t+.012);v.gain.exponentialRampToValueAtTime(.0001,t+.115);
        o.connect(v);o2.connect(v);v.connect(a.destination);o.start(t);o2.start(t+.018);o.stop(t+.12);o2.stop(t+.12);return;
      }
    }
    if (UI_SND[kind] && G.sfxFile('sfx_ui_' + kind, UI_SND[kind])) return;
    if (kind === 'right') { tone(880, 0, 0.12); tone(1318.5, 0.08, 0.22); }
    else if (kind === 'wrong') { tone(233, 0, 0.16, 'triangle', 0.12); tone(185, 0.1, 0.24, 'triangle', 0.1); }
    else if (kind === 'done') { var f = [523.25, 659.25, 783.99, 1046.5]; for (var i = 0; i < f.length; i++) tone(f[i], i * 0.085, 0.3, 'triangle', 0.14); }
    else if (kind === 'door') { tone(392, 0, 0.12, 'sine', 0.1); tone(587.3, 0.1, 0.25, 'sine', 0.1); }
  };
})();
