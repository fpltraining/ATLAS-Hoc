/* Học trong một phòng: 1 Học (thẻ từ) → 2 Luyện (4 trò, có nói qua micro) → 3 Kiểm tra (10 câu, đạt từ 8/10).
   Điểm: luyện đúng +2 XP, kiểm tra đúng +5 XP. Sao: 8/10 = 1, 9/10 = 2, 10/10 = 3. */
var G = window.G || (window.G = {});

(function () {
  var panel, body, R = null, lang = 'en', lessonStartedAt = 0, lessonPhase = 'mở';

  G.lessonInit = function () {
    panel = document.getElementById('panel');
    body = document.getElementById('panel-body');
    document.getElementById('panel-close').onclick = closePanel;
    document.getElementById('panel-py').onclick = function () { G.S.caiDat.hienPinyin = !G.S.caiDat.hienPinyin; G.save(); setPy(); };
  };
  /* ẩn / hiện pinyin (lưu trong cài đặt) */
  function setPy() {
    var on = G.S.caiDat.hienPinyin !== false;
    panel.className = panel.className.replace(/ ?nopy/g, '') + (on ? '' : ' nopy');
    document.getElementById('panel-py').textContent = on ? 'Pinyin: hiện' : 'Pinyin: ẩn';
  }

  function endLessonTrace() {
    if (!lessonStartedAt) return;
    if (G.track) G.track('buoi_dong', { phong: R && R.id || '', buoc: lessonPhase, giay: Math.max(0, Math.round((Date.now() - lessonStartedAt) / 1000)), qua: R && G.roomPassed && G.roomPassed(R.id) ? 1 : 0 });
    lessonStartedAt = 0;
  }
  function closePanel() {
    if (panel.classList.contains("kid-panel") && G.cancelKidVoice) G.cancelKidVoice();
    endLessonTrace();
    if(G.stopClassLine)G.stopClassLine();panel.className = 'panel'; G.panelGen = (G.panelGen || 0) + 1; if (G._stopStory) G._stopStory(); if (window.speechSynthesis) speechSynthesis.cancel(); if (G.onPanelClose) G.onPanelClose();
  }
  G.closeLesson = closePanel;

  function guide(n){return {file:'sfx/co-giao/'+n+'.mp3'};}
  function vi(text){return text?{text:text}:null;}
  function example(text,l){return text?{text:text,lang:l||lang}:null;}
  function narrate(parts){
    var btn=G.el('button.btn.vi-coach',{type:'button',onclick:function(){
      if(btn.dataset.live==='1'){G.stopClassLine();reset();}else play();
    }},'Nghe lại lời giảng');
    function reset(){btn.dataset.live='';btn.textContent='Nghe lại lời giảng';}
    function play(){
      G.stopClassLine();btn.dataset.live='1';btn.textContent='Dừng lời giảng';
      G.teach(parts,reset);
    }
    play();
    return btn;
  }
  G.greetRoom=function(id){
    var room=G.ROOMS[G.curSession(id)||id];
    if(!room||!room.intro){
      if(/^zh-/.test(id)&&G.zhLoadRoom){
        G.teach([guide(0)]);
        G.zhLoadRoom(id,function(){});
      }
      return;
    }
    G.teach([guide(id==='zh-py'?5:0),example(room.intro[0],room.lang),vi(room.intro[1])]);
  };
  // 子 is a neutral noun suffix here, but zǐ in the radicals lesson.
  G.isZiSuffix=function(){return !!(R&&R.id==='zh-l097'&&panel&&panel.classList.contains('open'));};
  function teacher() { return G.NPCS[R.teacher]; }
  /* chữ của ngôn ngữ đang học (tiếng Anh hoặc chữ Hán) và pinyin */
  function T(it) { return it.en || it.zh; }
  function pyEl(t) { return lang === 'zh' && t ? G.el('div.py', t) : null; }
  function label(v) {   // nhãn đáp án: chữ Hán kèm pinyin
    if (lang !== 'zh') return v;
    for (var i = 0; i < R.items.length; i++) if (R.items[i].zh === v) return G.el('span.zhopt', G.el('span', v), G.el('span.py', R.items[i].py));
    return v;
  }
  function say(t) { G.say(t, lang); }
  function speakBtn(t) { return G.sayBtns(t, lang); }
  /* tiếng Trung: lời cô giáo trộn chữ Hán và tiếng Việt ("很好！Xong bài 12.") thì chỉ đọc phần chữ Hán */
  function spoken(t) { return lang === 'zh' ? String(t || '').replace(/[A-Za-zÀ-ỹĐđ].*$/, '').trim() || null : t; }
  function grams() { return R.grams && R.grams.length ? R.grams : R.gram ? [R.gram] : []; }
  function writeChars() { return lang === 'zh' && G.zhChars ? G.zhChars((R.write || R.newChars || []).join('')).slice(0, 8) : []; }
  function nGames() { return R.items.filter(function (x) { return (x.w || x.ex || '').split(' ').length >= 3; }).length ? 4 : 3; }

  /* thanh 3 bước: ô chọn co giãn trượt sang bước mới, bảng mới hiện từ nhoè sang rõ */
  var lastStep = -1;
  function head(step, sub) {
    var steps = ['Học', 'Luyện', 'Kiểm tra'], pill = G.el('i.epill');
    var el = G.el('div.lhead',
      G.el('div.lsteps', pill, steps.map(function (s, i) { return G.el('span' + (i === step ? '.on' : i < step ? '.done' : ''), (i < step ? '✓ ' : (i + 1) + ' · ') + s); })),
      G.el('div.lsub', sub || '')
    );
    G.pillTo(pill, step, 3, lastStep);
    if (step !== lastStep) {
      lessonPhase = ['học', 'luyện', 'kiểm tra'][step] || 'khác';
      if (lessonStartedAt && G.track) G.track('buoi_buoc', { phong: R && R.id || '', buoc: lessonPhase });
      G.viewIn(body);
    }
    lastStep = step;
    return el;
  }
  function teacherLine(text, en) {
    var n = teacher();
    var pic = G.el('div.tpic');
    pic.appendChild(G.ic3('grad'));
    en = en && spoken(en);
    return G.el('div.tline', pic, G.el('div.tbubble', G.el('b', n.name), G.el('div', text), en ? speakBtn(en) : null));
  }

  G.openLesson = function (roomId) {
    endLessonTrace();
    if (G.ROOMS[roomId] && G.ROOMS[roomId].group) {
      R = G.ROOMS[roomId]; lessonStartedAt = Date.now(); lessonPhase = 'chọn buổi';
      if (G.track) G.track('buoi_mo', { phong: R.id, nhom: 1 });
      openGroup(R); return;
    }
    R = G.ROOMS[roomId];
    lessonStartedAt = Date.now(); lessonPhase = 'mở';
    if (G.track) G.track('buoi_mo', { phong: R.id, nhom: 0 });
    lang = R.lang;
    panel.className = 'panel open h-study ' + (lang === 'zh' ? 'h-zh' : 'h-en');
    document.getElementById('panel-title').textContent = R.title;
    G.markStudy();
    if (G.sfxFile) G.sfxFile('sfx_page_turn', 0.4);   // mở sách vào bài
    G.warmAudio(R.items.map(T).concat(R.items.map(function (x) { return x.ex; })), lang);
    var pb = document.getElementById('panel-py');
    pb.style.display = lang === 'zh' ? '' : 'none';
    setPy();
    showHome();
  };

  /* phòng nhiều buổi (Tầng 1 · Nền tảng): danh sách buổi, buổi đang học tô xanh, buổi chưa mở có khoá */
  function openGroup(g) {
    R = g; lang = 'en';
    panel.className = 'panel open h-study h-en';
    document.getElementById('panel-title').textContent = g.title;
    document.getElementById('panel-py').style.display = 'none';
    body.innerHTML = ''; lastStep = -1; G.viewIn(body);
    var cur = G.curSession(g.id);
    G.teach([vi(g.intro[1]),example(g.intro[0])]);
    body.appendChild(banner(g.group.length + ' buổi học', g.group.filter(G.roomPassed).length, g.group.length));
    body.appendChild(teacherLine(g.intro[1], null));
    body.appendChild(G.el('div.tline.small', G.el('div.tbubble.en', G.el('div', g.intro[0]), speakBtn(g.intro[0]))));
    body.appendChild(G.el('div.ses-list', g.group.map(function (sid, k) {
      var r = G.ROOMS[sid], p = G.S.phong[sid], done = G.roomPassed(sid), open = G.sessionOpen(g.id, k), d = G.S.dangHoc && G.S.dangHoc[sid];
      var sub = done ? stars(p.sao) + ' · ' + p.diem + '/' + (r.testN || 10) + ' · học lại'
        : !open ? 'Qua buổi ' + (r.n - 1) + ' để mở'
        : d && (d.the || d.hocXong || d.luyenXong) ? 'Đang học dở · học tiếp'
        : r.sound !== undefined ? 'Âm: ' + G.FOUND_SOUNDS[r.sound].title + ' · 20 từ mới' : 'Ngữ pháp: ' + r.gram.t + ' · ' + r.items.length + ' câu';
      return G.el('button.big' + (sid === cur && !done ? '.cur' : '') + (open ? '' : '.off'), { onclick: function () {
        if (!open) { G.sfx('wrong'); G.toast('Qua buổi ' + (r.n - 1) + ' (kiểm tra từ 8/10) để mở buổi ' + r.n + '.'); return; }
        G.openLesson(sid);
      } }, G.el('b', done ? G.ic3('check', 'ic3-s') : open ? null : G.ic3('lock', 'ic3-s'), r.title), G.el('span', sub));
    })));
    if (g.extra && g.extra.length) {   // buổi luyện thêm: không bắt buộc, mở khi qua hết các buổi chính
      var xo = G.extraOpen(g.id);
      body.appendChild(G.el('div.ses-h', 'Buổi luyện thêm (không bắt buộc)'));
      body.appendChild(G.el('div.ses-list', g.extra.map(function (sid) {
        var r = G.ROOMS[sid], p = G.S.phong[sid], done = G.roomPassed(sid), d = G.S.dangHoc && G.S.dangHoc[sid];
        var sub = done ? stars(p.sao) + ' · ' + p.diem + '/' + (r.testN || 10) + ' · học lại'
          : !xo ? 'Qua hết ' + g.group.length + ' buổi để mở'
          : d && (d.the || d.hocXong || d.luyenXong) ? 'Đang học dở · học tiếp'
          : 'Ngữ pháp: ' + r.gram.t + ' · ' + r.items.length + ' câu';
        return G.el('button.big' + (xo ? '' : '.off'), { onclick: function () {
          if (!xo) { G.sfx('wrong'); G.toast('Qua hết ' + g.group.length + ' buổi của phòng để mở buổi luyện thêm.'); return; }
          G.openLesson(sid);
        } }, G.el('b', done ? G.ic3('check', 'ic3-s') : xo ? null : G.ic3('lock', 'ic3-s'), r.title), G.el('span', sub));
      })));
    }
  }

  /* màn đầu: lời giáo viên + 3 bước */
  function banner(title, done, total) {
    var zh = lang === 'zh';
    return G.el('div.h-class-banner',
      G.el('span', zh ? 'HỌC VIỆN HÁN NGỮ   /   汉语' : 'ĐẠI HỌC H   /   ENGLISH'),
      G.el('strong', title), G.el('progress', { max: Math.max(1, total), value: done, 'aria-label': 'Tiến độ bài học' }),
      G.el('small', done + ' / ' + total + (R.group ? ' buổi đã qua' : ' bước đã xong')));
  }
  // The chart and playback share both their text and their native audio keys.
  // 4 x 4 atlases. Keep visual hints out of scored questions.
  var lessonPictures = [
    'car 汽车 轿车','cart 购物车','bar 吧台','bark 树皮',
    'ship 轮船','sheep 绵羊','book 书 书本','books',
    'dog 狗 小狗','dogs','rice 米饭','bus 公交车 公共汽车',
    'apple 苹果','banana 香蕉','water 水 白开水','coffee 咖啡',
    'see 看见','seat 座位','blue 蓝色','blood 血 血液',
    'no','note 便条','play 玩','plate 盘子',
    'mother mom mum 妈 妈妈 母亲','麻','horse 马','骂',
    'teacher 老师 教师','student 学生','university 大学','house 房子',
    'in 里面 里边','on 上面','under 下面','over above 上方',
    'between 中间','behind 后面','in_front_of 前面','next_to beside 旁边',
    'full 满','empty 空的','closed 关着','open 开着','clean 干净','dirty 脏','hot 热','cold 冷'
  ];
  var pictureMeanings = ['ô tô','xe đẩy','quầy bar','vỏ cây','tàu thủy','cừu','một cuốn sách','nhiều cuốn sách',
    'một con chó','nhiều con chó','cơm','xe buýt','táo','chuối','nước','cà phê',
    'nhìn thấy','chỗ ngồi','màu xanh dương','máu','không','mẩu ghi chú','chơi','đĩa'];
  function pictureId(word) {
    word=word.toLowerCase().replace(/ +/g,'_');
    for(var i=0;i<lessonPictures.length;i++){
      if(lessonPictures[i].split(' ').indexOf(word)!==-1)return i;
    }
    return -1;
  }
  function picture(i) {
    if(i<0)return null;
    var el=G.el('span.word-scene'+(i>=32?'.scene-three':i>=16?'.scene-two':''),{'aria-hidden':'true'});
    el.style.backgroundPosition=(i%4*100/3)+'% '+(Math.floor(i%16/4)*100/3)+'%';
    return el;
  }

  function sceneFor(word,vi,py) {
    if(!word)return null;
    var old=pictureId(word), found=old<0&&G.lessonScene&&G.lessonScene(word,vi);
    if(old<0&&!found)return null;
    return {id:old>=0?old:48+found.id,word:word,vi:vi,py:py,detail:found&&found.detail};
  }
  function illustration(scene) {
    if(scene.id<48)return picture(scene.id);
    var slot=scene.id-48;
    var tile=G.el('span.word-scene',{'aria-hidden':'true'});
    tile.style.backgroundImage='url("img/lesson204/'+G.lessonSheets[Math.floor(slot/16)]+'.webp")';
    tile.style.backgroundPosition=(slot%4*100/3)+'% '+(Math.floor(slot%16/4)*100/3)+'%';
    return tile;
  }
  function scenesInRoom() {
    var scenes=[],seen={};
    function add(w,v,py){
      var scene=sceneFor(w,v,py);
      if(scene&&!seen[scene.id]){seen[scene.id]=true;scenes.push(scene);}
    }
    R.items.forEach(function(it){add(T(it),it.vi,it.py);});
    R.items.forEach(function(it){add(it.ex,it.exVi,it.exPy);});
    grams().forEach(function(g){(g.ex||[]).forEach(function(e){add(e[0],e[1],e[2]);});});
    return scenes;
  }
  function viewScenes(list,start) {
    var index=start||0, dialog=G.el('dialog.study-view',{'aria-label':'Học qua hình'});
    var box=G.el('div.study-body',{'aria-live':'polite'}), count=G.el('span');
    var prev=G.el('button.btn',{onclick:function(){show(index-1);}},'‹ Trước');
    var next=G.el('button.btn',{onclick:function(){show(index+1);}},'Tiếp ›');
    function show(n){
      index=Math.max(0,Math.min(list.length-1,n));
      var scene=list[index];
      count.textContent='Học qua hình  ·  '+(index+1)+' / '+list.length;
      prev.disabled=!index;next.disabled=index===list.length-1;
      box.textContent='';
      box.appendChild(G.el('div.study-focus',illustration(scene),
        scene.detail?G.el('small',scene.detail):null,
        G.el('strong',scene.word),scene.py&&G.S.caiDat.hienPinyin!==false?G.el('span',scene.py):null,
        G.el('p',scene.vi||'')));
      box.scrollTop=0;
    }
    var close=G.el('button.btn',{'aria-label':'Đóng',onclick:function(){dialog.close();}},'×');
    dialog.appendChild(G.el('div.study-tools',count,close));
    dialog.appendChild(box);
    dialog.appendChild(G.el('div.study-tools',list.length>1?prev:null,
      G.el('button.btn.seal',{onclick:function(){if(G.stopClassLine)G.stopClassLine();say(list[index].word);}},'Nghe mẫu'),
      list.length>1?next:null));
    dialog.addEventListener('close',function(){dialog.remove();});
    dialog.addEventListener('keydown',function(e){
      if(e.key==='ArrowLeft'||e.key==='ArrowRight'){
        e.preventDefault();e.stopPropagation();show(index+(e.key==='ArrowLeft'?-1:1));
      }
    });
    document.body.appendChild(dialog);show(index);dialog.showModal();
  }
  function sceneButton(scene,compact) {
    if(!scene)return null;
    return G.el('button.study-picture'+(compact?'.is-small':''),{
      type:'button','aria-label':'Phóng to hình · '+scene.word,
      onclick:function(){viewScenes([scene]);}
    },illustration(scene),scene.detail?G.el('small',scene.detail):null);
  }
  function pictureShelf(){
    var list=scenesInRoom();
    if(!list.length)return;
    body.appendChild(G.el('button.study-shelf',{type:'button',onclick:function(){viewScenes(list);}},
      G.el('span.study-strip',list.slice(0,3).map(illustration)),
      G.el('b','Học qua hình'),G.el('span',list.length+' hình  ›')));
  }
  function toneChart(parts, only) {
    var grid=G.el('div.tone-chart', {role:'group','aria-label':'Bốn thanh của âm ma khi đọc riêng'});
    var samples=[];
    var curves=['M8 9 H104','M8 36 Q53 34 104 7','M8 22 Q40 58 64 41 T104 12','M8 7 L104 45'];
    var meanings=['mẹ','cây gai','con ngựa','mắng'];
    R.toneLines.forEach(function(text,i){
      if(only!==undefined&&i!==only)return;
      var it=R.items[i], label=it.py+' · '+meanings[i];
      var card=G.el('button.tone-unit',{type:'button','aria-label':label+'. '+text,
        onclick:function(){G.teach([explain,sample]);}},
        picture(pictureId(it.zh)),
        G.el('span.tone-word',G.el('b',it.zh),G.el('span',it.py)),
        G.el('span.tone-meaning',meanings[i]),
        G.el('span.tone-line',{html:'<svg aria-hidden="true" viewBox="0 0 112 54"><path d="M8 8H104 M8 27H104 M8 46H104" stroke="currentColor" opacity=".18" stroke-dasharray="3 3"/><path class="tone-track" d="'+curves[i]+'" stroke="currentColor" stroke-width="3.4" fill="none" stroke-linecap="round" pathLength="1"/></svg>'}),
        G.el('span.tone-help',text));
      var explain=vi(text),sample=example(it.zh,'zh');
      explain.cue=sample.cue=card;
      samples.push(sample);
      parts.push(explain,sample);
      grid.appendChild(card);
    });
    if(only===undefined){
      var compare=G.el('button.btn.tone-compare',{type:'button',onclick:function(){
        if(compare.dataset.playing==='1'){G.stopClassLine();return;}
        G.teach(samples,function(){
          compare.dataset.playing='';compare.textContent='Nghe liền 4 thanh';
        });
        compare.dataset.playing='1';compare.textContent='Dừng nghe';
      }},'Nghe liền 4 thanh');
      grid.appendChild(compare);
    }
    return grid;
  }
  function showHome() {
    var p = G.S.phong[R.id], d = st(), snd = R.sound !== undefined;
    body.innerHTML = ''; lastStep = -1; G.viewIn(body);
    if (R.parent) body.appendChild(G.el('button.btn.back-ses', { onclick: function () { G.openLesson(R.parent); } }, '‹ Các buổi của phòng ' + G.ROOMS[R.parent].label));
    body.appendChild(banner(R.items.length + (lang === 'zh' ? ' từ và mẫu câu' : ' mục luyện tập'), G.roomPassed(R.id) ? 3 : d.luyenXong ? 2 : d.hocXong ? 1 : 0, 3));
    var lines=[vi(R.intro[1])];
    var greeting=teacherLine(R.intro[1],null);
    lines[0].cue=greeting;
    body.appendChild(greeting);
    if(R.toneLines)body.appendChild(toneChart(lines));
    body.appendChild(G.el('div.tline.small', G.el('div.tbubble.en', G.el('div', R.intro[0]), pyEl(R.introPy), speakBtn(R.intro[0]))));
    var nativeLine=example(R.intro[0]);nativeLine.cue=body.lastChild;
    lines.push(nativeLine);
    body.appendChild(narrate(lines));
    pictureShelf();
    // chỉ tô cam bước nên làm tiếp: chưa học thì Học, học rồi thì Luyện, luyện rồi thì Kiểm tra (taste-skill: một nút chính)
    var nx = !d.hocXong ? 0 : !d.luyenXong ? 1 : 2;
    body.appendChild(G.el('div.menu3',
      G.el('button.big.bic' + (d.hocXong ? '.done' : nx === 0 ? '.seal' : ''), { onclick: function () { learn(d.the > 0 && !d.hocXong ? Math.min(d.the, R.items.length - 1) : snd ? -2 : grams().length ? -1 : 0); } },
        G.bigIc(d.hocXong ? 'check' : 'book', R.final ? '1 · Ôn tập' : '1 · Học'),
        G.el('span', d.hocXong ? 'Đã học xong ' + R.items.length + ' thẻ · xem lại' : d.the > 0 ? 'Học tiếp từ thẻ ' + (d.the + 1) + '/' + R.items.length
          : snd ? 'Âm “' + G.FOUND_SOUNDS[R.sound].title + '”, ngữ pháp “' + R.gram.t + '” và ' + R.items.length + ' từ mới'
          : lang === 'zh' ? (grams().length ? grams().length + ' điểm ngữ pháp và ' : '') + R.items.length + (R.write ? ' bộ thủ: nghĩa, âm Hán Việt, cách viết' : ' từ mới, mỗi từ một câu ví dụ')
          : R.gram ? 'Ngữ pháp “' + R.gram.t + '” và ' + R.items.length + ' câu dùng thật'
          : R.items.length + ' từ và câu' + (R.final ? ' của cả cấp ' + R.final.level : ', nghe và xem nghĩa'))),
      G.el('button.big.bic' + (d.luyenXong ? '.done' : nx === 1 ? '.seal' : ''), { onclick: practice },
        G.bigIc(d.luyenXong ? 'check' : 'mic', '2 · Luyện'),
        G.el('span', d.luyenXong ? 'Đã luyện xong · luyện lại' : d.tro > 0 ? 'Làm tiếp trò ' + (d.tro + 1) + '/' + nGames() : R.pyQuiz ? '3 trò: nghe chọn pinyin, nghe chọn nghĩa, nói theo qua micro' : nGames() + ' trò ngắn: nghe, chọn câu, nói qua micro' + (nGames() > 3 ? ', xếp câu' : ''))),
      G.el('button.big.bic' + (nx === 2 ? '.seal' : ''), { onclick: test }, G.bigIc('memo', R.final && speakList() ? '3 · Thi phần 1 · Hiểu' : '3 · Kiểm tra'), G.el('span', p ? 'Lần trước: ' + p.diem + '/' + TN() + ' ' + stars(p.sao) : TN() + ' câu, đạt từ ' + PN() + ' câu là ' + (R.final ? (speakList() ? 'qua phần 1' : 'nhận chứng chỉ') : R.parent ? 'qua buổi' : 'qua phòng')))
    ));
    // tiếng Trung: viết chữ mới của bài từng nét (bộ thủ, chữ mới của bài HSK)
    var wc = writeChars();
    if (wc.length && G.openWrite) {
      var vc = G.S.vietChu || {}, wDone = wc.filter(function (c) { return vc[c]; }).length, room = R;
      body.appendChild(G.el('button.big.bic.wr-step' + (wDone >= wc.length ? '.done' : ''), { onclick: function () { G.openWrite(wc, { back: function () { G.openLesson(room.id); } }); } },
        G.bigIc(wDone >= wc.length ? 'check' : 'pencil', '4 · Viết chữ mới'), G.el('span', wc.join(' ') + ' · ' + (wDone ? 'đã viết ' + wDone + '/' + wc.length + ' · ' : '') + 'xem nét, tô theo rồi tự viết từng nét')));
    }
    // thi chứng chỉ: đã qua phần Hiểu mà chưa có chứng chỉ thì thi tiếp phần Nói (không phải làm lại phần 1)
    if (R.final && speakList() && !certOf() && p && p.diem >= PN()) body.appendChild(G.el('button.big.bic.seal.cert-speak', { onclick: function () { speakPart(p.diem); } },
      G.bigIc('mic', 'Phần 2 · Nói'), G.el('span', '5 tình huống, tự nói bằng câu của bạn · trung bình từ 60/100 là nhận chứng chỉ' + (G.S.thiNoi && G.S.thiNoi[R.id] ? ' · lần trước ' + G.S.thiNoi[R.id] + '/100' : ''))));
  }
  /* tiến độ đang học dở của phòng (lưu ngay, mở lại học tiếp, cập nhật app không mất) */
  function st() { G.S.dangHoc = G.S.dangHoc || {}; return G.S.dangHoc[R.id] || (G.S.dangHoc[R.id] = { the: 0, hocXong: '', tro: 0, luyenXong: '' }); }
  function keep(k, v) { var d = st(); d[k] = v; d.luc = G.vnNow(); G.save(); }
  function TN() { return R.testN || 10; }   // số câu kiểm tra
  function PN() { return R.passN || 8; }    // số câu cần đúng để qua
  function stars(n) { return n === 3 ? '★★★' : n === 2 ? '★★☆' : n === 1 ? '★☆☆' : ''; }

  /* ---------- 1. Học: thẻ từ ---------- */
  function learn(i) {
    if(G.stopClassLine)G.stopClassLine();
    if (i === -2) { soundPage(); return; }
    if (i === -1) { gramPage(); return; }
    var it = R.items[i];
    if (G.srsAdd && lang === 'en') G.srsAdd({ t: 'item', en: it.en, vi: it.vi });
    else if (G.srsAdd && lang === 'zh' && it.zh) G.srsAdd({ t: 'item', en: it.zh, py: it.py, vi: it.vi, l: 'zh' });   // kho ôn của hồ sơ tiếng Trung: en = câu cần nhớ
    if (i > st().the) keep('the', i);
    if (i === R.items.length - 1 && !st().hocXong) keep('hocXong', G.vnNow());
    body.innerHTML = ''; body.scrollTop = 0;
    body.appendChild(head(0, 'Thẻ ' + (i + 1) + '/' + R.items.length + ' · bấm loa để nghe, nói to theo'));
    body.appendChild(G.el('progress.h-cards', { max: R.items.length, value: i + 1, 'aria-label': 'Tiến độ thẻ' }));
    var mainScene=sceneFor(T(it),it.vi,it.py), exScene=sceneFor(it.ex,it.exVi,it.exPy);
    var card = G.el('div.wcard',
      R.toneLines && i<4 ? null : sceneButton(mainScene),
      G.el('div.wbig', T(it), speakBtn(T(it))),
      pyEl(it.py),
      it.ipa ? G.el('div.wipa', it.ipa) : null,
      G.el('div.wvi', it.vi),
      it.hv ? G.el('div.small.wr-hvl', 'Hán Việt: ' + it.hv) : null,
      it.note ? G.el('div.small.faint.wnote', it.note) : null,
      it.ex && it.ex !== T(it) ? G.el('div.wex', exScene&&(!mainScene||mainScene.id!==exScene.id)?sceneButton(exScene,true):null, G.el('div', it.ex, speakBtn(it.ex)), pyEl(it.exPy), G.el('div.faint', it.exVi)) : null,
      G.shadowBtn ? G.shadowBtn(it.ex) : null
    );
    body.appendChild(card);
    if(R.toneLines&&i<4)card.insertBefore(toneChart([],i),card.querySelector('.wex'));
    card.appendChild(narrate([example(T(it)),vi(it.vi),vi(it.note),
      it.ex&&it.ex!==T(it)?example(it.ex):null,vi(it.exVi)]));
    body.appendChild(G.el('div.row',
      i > 0 || grams().length ? G.el('button.btn', { onclick: function () { if (i > 0) learn(i - 1); else gramPage(grams().length - 1); } }, i > 0 ? '‹ Trước' : '‹ Ngữ pháp') : G.el('span'),
      i < R.items.length - 1
        ? G.el('button.btn.seal', { onclick: function () { learn(i + 1); } }, 'Tiếp ›')
        : G.el('button.btn.seal', { onclick: practice }, 'Sang phần Luyện ›')
    ));
  }

  /* buổi Nền tảng: âm khó của hôm nay (nghe từng cặp từ rồi đọc to) */
  function soundPage() {
    var s = G.FOUND_SOUNDS[R.sound];
    function sb(w) {
      var id=pictureId(w), attrs={onclick:function(){say(w);}};
      if(id<0||!pictureMeanings[id])return G.el('button.btn',attrs,G.ic3('speaker','ic3-s'),' '+w);
      return G.el('button.btn.snd-scene',attrs,picture(id),
        G.el('span.scene-caption',G.el('b',w),G.el('small',pictureMeanings[id])));
    }
    var pairs = [];
    s.pairs.forEach(function (p) { pairs.push(sb(p[0])); pairs.push(sb(p[1])); });
    body.innerHTML = ''; body.scrollTop = 0;
    body.appendChild(head(0, 'Âm hôm nay · nghe từng cặp ba lần rồi tự đọc to'));
    body.appendChild(G.el('div.wcard',
      G.el('div.wbig', s.title),
      narrate([vi(s.why),vi(s.how),example(s.pairs[0][0]),example(s.pairs[0][1])]),
      G.el('p.gram-b', G.el('b', 'Vì sao quan trọng: '), s.why),
      G.el('p.gram-b', G.el('b', 'Cách làm: '), s.how),
      G.el('div.snd-pairs', pairs)
    ));
    body.appendChild(G.el('div.row', G.el('span'), G.el('button.btn.seal', { onclick: function () { learn(-1); } }, 'Tiếp: ngữ pháp ›')));
  }
  /* ngữ pháp của buổi: một hoặc nhiều điểm (bài HSK có 2–4 điểm), câu mẫu có nghĩa (tiếng Trung có pinyin) */
  function gramPage(gi) {
    var gs = grams(); gi = gi || 0;
    var g = gs[gi], last = gi >= gs.length - 1;
    body.innerHTML = ''; body.scrollTop = 0;
    body.appendChild(head(0, 'Ngữ pháp' + (gs.length > 1 ? ' ' + (gi + 1) + '/' + gs.length : '') + ' · đọc cách dùng, bấm loa nghe câu mẫu'));
    body.appendChild(G.el('div.wcard',
      G.el('div.wbig', g.t),
      g.b ? G.el('p.gram-b', g.b) : null,
      g.d ? G.el('p.gram-b.small.gram-d', g.d) : null,
      G.el('div.gram-ex', (g.ex || []).map(function (e) { return G.el('div', sceneButton(sceneFor(e[0],e[1],e[2]),true), G.el('div', e[0], speakBtn(e[0])), pyEl(e[2]), G.el('div.faint', e[1])); }))
    ));
    var lines=[vi(g.b),vi(g.d)];
    (g.ex||[]).forEach(function(e){lines.push(example(e[0]),vi(e[1]));});
    body.querySelector('.wcard').appendChild(narrate(lines));
    body.appendChild(G.el('div.row',
      gi > 0 ? G.el('button.btn', { onclick: function () { gramPage(gi - 1); } }, '‹ Trước')
        : R.sound !== undefined ? G.el('button.btn', { onclick: function () { learn(-2); } }, '‹ Âm hôm nay') : G.el('span'),
      last ? G.el('button.btn.seal', { onclick: function () { learn(0); } }, 'Tiếp: ' + R.items.length + (R.sound !== undefined || lang === 'zh' ? ' từ mới ›' : ' câu dùng thật ›'))
        : G.el('button.btn.seal', { onclick: function () { gramPage(gi + 1); } }, 'Tiếp: ngữ pháp ' + (gi + 2) + '/' + gs.length + ' ›')));
  }

  /* ---------- câu hỏi trắc nghiệm dùng chung ---------- */
  function mcq(q, onDone) {
    body.appendChild(q.headEl);
    var box = G.el('div.qbox');
    box.appendChild(G.el('div.qtext', q.prompt, q.audio ? speakBtn(q.audio) : null, q.sub ? pyEl(q.sub) : null));
    if (q.audio && q.autoplay !== false) say(q.audio);
    var opts = G.el('div.opts');
    var answered = false;
    q.options.forEach(function (o) {
      var b = G.el('button.opt', { onclick: function () {
        if (answered) return;
        var ok = o === q.answer;
        if (!q.exam) {
          if (ok) { answered = true; b.className = 'opt ok'; G.sfx('right'); setTimeout(function () { onDone(true); }, 650); }
          else { b.className = 'opt no'; G.sfx('wrong'); }
          return;
        }
        answered = true;
        b.className = 'opt ' + (ok ? 'ok' : 'no');
        if (!ok) { var kids = opts.children; for (var k = 0; k < kids.length; k++) if (kids[k].getAttribute('data-v') === q.answer) kids[k].className = 'opt ok'; }
        G.sfx(ok ? 'right' : 'wrong');
        setTimeout(function () { onDone(ok); }, ok ? 650 : 1300);
      }, 'data-v': o }, label(o));
      opts.appendChild(b);
    });
    G.enter(opts.children, { gap: 45, y: 8, dur: 360 });
    box.appendChild(opts);
    body.appendChild(box);
  }

  function qListen(it, headEl, exam) {
    return { headEl: headEl, exam: exam, prompt: 'Nghe và chọn nghĩa đúng', audio: T(it), answer: it.vi, options: G.shuffle([it.vi].concat(G.pick(R.items, 3, it).map(function (x) { return x.vi; }))), item: it };
  }
  function qMeaning(it, headEl, exam) {
    return { headEl: headEl, exam: exam, prompt: '“' + it.vi + '” nói thế nào?', answer: T(it), options: G.shuffle([T(it)].concat(G.pick(R.items, 3, it).map(T))), item: it };
  }
  /* tiếng Trung, phòng phát âm: nghe rồi chọn đúng pinyin (phương án nhiễu cùng âm khác thanh, G.zhPyOptions) */
  function qPinyin(it, headEl, exam) {
    var o = G.zhPyOptions ? G.zhPyOptions(it) : [it.py];
    if (o.length < 3) return qListen(it, headEl, exam);   // pinyin không dấu thanh: không có phương án nhiễu, hỏi nghĩa
    return { headEl: headEl, exam: exam, prompt: 'Nghe và chọn pinyin đúng', audio: T(it), answer: it.py, options: o, item: it };
  }
  function qWord(it, headEl, exam) {
    return { headEl: headEl, exam: exam, prompt: T(it), sub: it.py, audio: T(it), autoplay: false, answer: it.vi, options: G.shuffle([it.vi].concat(G.pick(R.items, 3, it).map(function (x) { return x.vi; }))), item: it };
  }

  /* ---------- 2. Luyện: 4 trò ---------- */
  function practice() {
    G.stopClassLine();
    var games = R.pyQuiz ? [
      { name: 'Nghe chọn pinyin', make: qPinyin },
      { name: 'Nghe chọn nghĩa', make: qListen }
    ] : [
      { name: 'Nghe chọn nghĩa', make: qListen },
      { name: 'Nhìn nghĩa chọn câu', make: qMeaning }
    ];
    var gi = st().luyenXong ? 0 : st().tro || 0;
    if (gi === 2) { speakGame(); return; }
    if (gi >= 3) { order(0); return; }
    function runGame() {
      if (gi >= games.length) { speakGame(); return; }
      var gm = games[gi];
      keep('tro', gi);
      var list = G.shuffle(R.items).slice(0, 6);
      var k = 0;
      (function next() {
        if (k >= list.length) { gi++; runGame(); return; }
        body.innerHTML = '';
        var hd = head(1, 'Trò ' + (gi + 1) + '/' + nGames() + ' · ' + gm.name + ' · câu ' + (k + 1) + '/' + list.length);
        mcq(gm.make(list[k], hd, false), function () { G.addXp(2); k++; next(); });
      })();
    }
    runGame();
  }

  /* trò 3: nói theo câu ví dụ (micro chấm 0–100, không có micro thì nghe rồi nhắc lại) */
  function speakGame() {
    keep('tro', 2);
    var list = G.shuffle(R.items).slice(0, 4), k = 0, sum = 0, n = 0;
    (function next() {
      if (k >= list.length) { order(0); return; }
      body.innerHTML = '';
      body.appendChild(head(1, 'Trò 3/' + nGames() + ' · Nói theo · câu ' + (k + 1) + '/' + list.length + (n ? ' · điểm TB ' + Math.round(sum / n) : '')));
      body.appendChild(G.speakCard({ text: list[k].ex, py: lang === 'zh' ? list[k].exPy : null, vi: list[k].exVi, lang: lang, onDone: function (sc) {
        if (sc !== null) { sum += sc; n++; G.logSpeak(sc); }
        k++; next();
      } }));
    })();
  }

  /* trò 4: sắp xếp câu ví dụ */
  function order(k) {
    keep('tro', 3);
    function toks(x) { return (x.w || x.ex).split(' '); }   // tiếng Trung: tách theo từ đã đánh dấu
    var list = R.items.filter(function (x) { return toks(x).length >= 3; });
    list = G.shuffle(list).slice(0, 4);
    (function step(n) {
      if (n >= list.length) { practiceDone(); return; }
      var it = list[n];
      var words = toks(it);
      var picked = [];
      body.innerHTML = '';
      body.appendChild(head(1, 'Trò 4/4 · Sắp xếp câu · câu ' + (n + 1) + '/' + list.length));
      var line = G.el('div.oline');
      var pool = G.el('div.opool');
      body.appendChild(G.el('div.qbox', G.el('div.qtext', '“' + it.exVi + '”', speakBtn(it.ex)), pyEl(it.exPy), line, pool));
      // mỗi từ là một chip cố định: chạm thì chip chuyển giữa hàng câu và kho từ, hai hàng tự trượt êm (AutoAnimate)
      if (window.autoAnimate && !G.calm()) { try { window.autoAnimate(line, { duration: 260 }); window.autoAnimate(pool, { duration: 260 }); } catch (e) {} }
      function place(box, list, cls) {   // chỉ dời những chip sai chỗ để hàng còn lại không bị vẽ lại
        list.forEach(function (w, i) { w.el.className = cls; if (box.children[i] !== w.el) box.insertBefore(w.el, box.children[i] || null); });
      }
      function draw() {
        place(line, picked, 'chip on');
        place(pool, shuffled.filter(function (w) { return picked.indexOf(w) < 0; }), 'chip');
      }
      var shuffled = G.shuffle(words.map(function (t, i) { return { t: t, i: i }; }));
      shuffled.forEach(function (w) {
        w.el = G.el('button.chip', { onclick: function () {
          var k = picked.indexOf(w);
          if (k >= 0) picked.splice(k, 1); else picked.push(w);
          draw(); if (k < 0) check();
        } }, w.t);
      });
      function check() {
        if (picked.length < words.length) return;
        var s = picked.map(function (w) { return w.t; }).join(' ');
        if (s === words.join(' ')) { G.sfx('right'); G.addXp(2); say(it.ex); line.className = 'oline ok'; setTimeout(function () { step(n + 1); }, 1100); }
        else { G.sfx('wrong'); line.className = 'oline no'; setTimeout(function () { picked = []; line.className = 'oline'; draw(); }, 900); }
      }
      draw();
    })(0);
  }

  function practiceDone() {
    var dd = st(); dd.luyenXong = G.vnNow(); dd.tro = 0; G.save();
    body.innerHTML = '';
    body.appendChild(head(1, 'Xong phần Luyện'));
    if (lang === (G.lang ? G.lang() : 'en')) G.markTask('bai');   // nhiệm vụ Học bài của hồ sơ đang học
    body.appendChild(teacherLine('Luyện tốt lắm! Giờ làm bài kiểm tra ' + TN() + ' câu nhé. Đạt từ ' + PN() + ' câu là ' + (R.final ? (speakList() ? 'qua phần 1, rồi thi phần nói.' : 'nhận chứng chỉ ' + R.final.level + '.') : R.parent ? 'qua buổi này.' : lang === 'zh' ? 'bài tiếp theo sẽ mở.' : 'cửa phòng tiếp theo sẽ mở.'), lang === 'zh' ? '练得很好！' : 'Well done!'));
    body.appendChild(G.el('div.row', G.el('button.btn', { onclick: function () { learn(0); } }, 'Xem lại thẻ'), G.el('button.btn.seal', { onclick: test }, 'Làm kiểm tra ›')));
    G.sfx('done');
  }

  /* ---------- 3. Kiểm tra ---------- */
  function test() {
    G.stopClassLine();
    var pool = G.shuffle(R.items).slice(0, TN());
    while (pool.length < TN()) pool = pool.concat(G.shuffle(R.items)).slice(0, TN());   // phòng ít mục (bộ thủ): mục lặp lại hỏi kiểu khác
    var makers = R.pyQuiz ? [qPinyin, qListen, qWord] : [qListen, qMeaning, qWord];
    var right = 0, k = 0, wrong = [];
    (function next() {
      if (k >= pool.length) { finish(right, wrong); return; }
      body.innerHTML = '';
      var hd = head(2, 'Câu ' + (k + 1) + '/' + pool.length + ' · đúng ' + right);
      var q = makers[k % 3](pool[k], hd, true);
      mcq(q, function (ok) {
        if (ok) { right++; G.addXp(5); } else { wrong.push(q.item); G.addHard(lang, T(q.item)); }
        k++; next();
      });
    })();
  }

  function finish(right, wrong) {
    var N = TN(), pass = right >= PN();
    if (lang === (G.lang ? G.lang() : 'en')) G.markTask('bai');   // nhiệm vụ Học bài của hồ sơ đang học
    var sao = right >= N ? 3 : right >= Math.ceil(N * 0.9) ? 2 : pass ? 1 : 0;
    var p = G.S.phong[R.id] || { sao: 0, diem: 0, lan: 0 };
    var firstPass = pass && !(p.diem >= PN());
    p.lan += 1;
    if (right >= p.diem) { p.diem = right; p.sao = Math.max(p.sao, sao); p.luc = G.vnNow(); }
    G.S.phong[R.id] = p;
    if (right >= N) G.S.tuyetDoi = G.S.tuyetDoi || G.vnNow();
    G.save();
    if (G.achSoon) G.achSoon();
    body.innerHTML = '';
    body.appendChild(head(2, 'Kết quả'));
    var rsc = G.el('div.rscore', '0/' + N);
    G.countUp(rsc, 0, right, { suf: '/' + N, dur: 900, delay: 200 });
    body.appendChild(G.el('div.result' + (pass ? '.pass' : ''),
      rsc,
      G.playerPic(112, 'rface', pass ? 'happy' : 'think'),
      G.el('div.rstars', pass ? stars(sao) : '☆☆☆'),
      G.el('div', pass ? (R.final ? (speakList() && !certOf() ? 'Đạt phần 1 · Hiểu! Tiếp theo là phần 2 · Nói.' : 'Đạt! Chứng chỉ ConnectLife · ' + R.final.level + '.') : R.extra ? 'Qua buổi luyện thêm ' + R.n + '! Kết quả đã được lưu.' : R.parent ? (firstPass ? 'Qua buổi ' + R.n + '! Buổi tiếp theo đã mở.' : 'Qua buổi ' + R.n + '! Kết quả tốt nhất đã được lưu.') : lang === 'zh' ? (firstPass ? 'Qua bài! Bài tiếp theo đã mở.' : 'Qua bài! Kết quả tốt nhất đã được lưu.') : firstPass ? 'Qua phòng! Cửa phòng tiếp theo đã mở.' : 'Qua phòng! Kết quả tốt nhất đã được lưu.') : 'Chưa đạt ' + PN() + '/' + N + '. Xem lại thẻ và luyện thêm rồi thử lại nhé.')
    ));
    if (wrong.length) {
      body.appendChild(G.el('div.wrongs', G.el('b', 'Câu cần ôn lại:'), wrong.map(function (it) { return G.el('div', G.el('span', T(it)), it.py ? G.el('span.py.inl', ' ' + it.py) : null, ' · ', G.el('span.faint', it.vi), speakBtn(T(it))); })));
    }
    var cheer = lang === 'zh' ? '没关系，多练习就好了！' : 'Don’t worry. Practice makes perfect!';
    body.appendChild(teacherLine(pass ? R.outro : cheer, pass ? R.outro : cheer));
    body.appendChild(G.el('div.row',
      G.el('button.btn', { onclick: test }, 'Làm lại'),
      G.el('button.btn.seal', { onclick: function () {
        var par = R.parent;
        if (par && pass) { afterPass(firstPass, sao, right); G.openLesson(par); return; }   // buổi Nền tảng: về danh sách buổi để học buổi sau
        closePanel(); if (pass) afterPass(firstPass, sao, right);
      } }, pass ? (R.final ? (speakList() && !certOf() ? 'Sang phần 2 · Nói ›' : 'Nhận chứng chỉ ›') : R.parent ? 'Các buổi tiếp theo ›' : 'Xong ›') : 'Đóng')
    ));
    G.sfx(pass ? 'done' : 'wrong');
    if (pass && firstPass && (R.final || /test/.test(R.id)) && !speakList()) G.confetti();   // pháo giấy chỉ cho mốc lớn: qua bài thi tầng lần đầu (thi có phần nói thì để tới lúc nhận chứng chỉ)
    G.updateHud();
  }

  /* thi chứng chỉ ConnectLife: phần 2 · Nói (data/cert_en.js) */
  function speakList() { return R && R.final && G.CERT_SPEAK && G.CERT_SPEAK[R.id]; }
  function certOf() { return R && R.final && G.S.totNghiep[R.final.lang] && G.S.totNghiep[R.final.lang][R.final.level]; }
  function speakPart(right) {
    var list = speakList(), room = R;
    G.openLesson(room.id); body.innerHTML = '';
    var pill = G.el('i.epill');   // ô cam trượt dưới bước đang làm (thiếu ô này thì chữ trắng của "2 · Nói" không đọc được)
    body.appendChild(G.el('div.lhead', G.el('div.lsteps', pill, G.el('span.done', '1 · Hiểu ' + right + '/' + TN()), G.el('span.on', '2 · Nói'), G.el('span', G.ic3('medal', 'ic3-s'), ' Chứng chỉ')), G.el('div.lsub', 'Thi chứng chỉ · phần 2')));
    G.pillTo(pill, 1, 3, 1);
    body.appendChild(teacherLine('Phần 1 đạt ' + right + '/' + TN() + '! Phần 2 · Nói: ' + list.length + ' tình huống ngoài đời. Không có câu gợi ý, bạn tự nói bằng câu của mình (bấm micro hoặc gõ). Máy chấm theo ý chính, không bắt bẻ ngữ pháp. Trung bình từ 60/100 là nhận Chứng chỉ ConnectLife · ' + room.final.level + '.', 'You can do it!'));
    body.appendChild(G.el('div.row', G.el('button.btn', { onclick: function () { G.openLesson(room.id); } }, '‹ Để sau'), G.el('button.btn.seal', { onclick: function () {
      G.openFree(G.shuffle(list), 'Thi chứng chỉ · Nói', null, function (avg) {
        G.S.thiNoi = G.S.thiNoi || {}; G.S.thiNoi[room.id] = Math.max(G.S.thiNoi[room.id] || 0, avg); G.save();
        R = room;
        if (avg >= 60) { G.closeLesson(); G.graduate(room.final.lang, room.final.level, right, TN(), room.final.levelEn, avg); return; }
        G.openLesson(room.id); body.innerHTML = '';
        body.appendChild(G.el('div.result', G.el('div.rscore', avg + '/100'), G.playerPic(112, 'rface', 'think'), G.el('div', 'Phần nói chưa đạt 60/100. Phần 1 · Hiểu vẫn được giữ, chỉ cần thi lại phần nói.')));
        body.appendChild(teacherLine('Gợi ý: nói đủ các ý của tình huống, mỗi ý một câu ngắn là được. Ôn lại câu mẫu, luyện "Nói tự do" ở các tiệm, rồi quay lại thi nhé.', 'Keep going!'));
        body.appendChild(G.el('div.row', G.el('button.btn', { onclick: G.closeLesson }, 'Để sau'), G.el('button.btn.seal', { onclick: function () { speakPart(right); } }, 'Thi lại phần nói ›')));
      });
    } }, 'Bắt đầu phần nói ›')));
  }

  /* sau khi qua phòng: báo cửa mới mở, hoặc thi chứng chỉ nếu là phòng thi của tầng */
  function afterPass(firstPass, sao, right) {
    if (G.track) G.track('bai_qua', { phong: R.id, diem: right, lanDau: firstPass ? 1 : 0 });
    if (R.final) {
      if (!certOf()) {
        if (speakList()) { speakPart(right); return; }   // chứng chỉ cần thêm phần nói
        G.graduate(R.final.lang, R.final.level, right, TN(), R.final.levelEn); return;
      }
      G.kaiSay('Bạn đã có Chứng chỉ ConnectLife · ' + R.final.level + ' rồi. Giỏi lắm!');
      return;
    }
    var rid = R.id;
    if (lang === 'zh') {   // Học viện Hán ngữ (chưa có bản đồ): báo bài tiếp theo đã mở
      var nz = G.zhNextLesson && G.zhNextLesson();
      if (firstPass && nz) { G.sfx('door'); G.toast('Đã mở ' + nz.label); }
      return;
    }
    if (R.extra) { G.kaiSay(firstPass ? 'Tuyệt! Thêm một buổi luyện thêm ' + stars(sao) + '. Nói càng nhiều càng tự nhiên!' : 'Giỏi lắm! Kết quả tốt nhất đã được lưu.'); return; }   // buổi luyện thêm: không mở cửa nào
    if (R.parent) {   // buổi trong phòng nhóm: mở buổi sau; qua hết buổi thì báo cửa phòng sau
      var gp = G.ROOMS[R.parent];
      if (!G.roomPassed(gp.id)) {
        if (firstPass) { G.sfx('door'); G.kaiSay('Tuyệt! Buổi ' + R.n + ' đạt ' + stars(sao) + '. Buổi ' + (R.n + 1) + ' đã mở, học tiếp nhé!'); G.toast('🔓 Đã mở Buổi ' + (R.n + 1)); }
        else G.kaiSay('Giỏi lắm! Kết quả tốt nhất đã được lưu.');
        return;
      }
      rid = gp.id;
    }
    var doors = G.doorsOf(rid), next = null;
    for (var i = 0; i < doors.length - 1; i++) if (doors[i].room === rid) next = doors[i + 1];
    if (firstPass && next) { G.sfx('door'); G.kaiSay('Tuyệt! ' + R.title.split(' ·')[0] + ' đạt ' + stars(sao) + '. Cửa ' + next.label + ' vừa mở, ra hành lang để vào nhé!'); G.toast('🔓 Đã mở ' + next.label); }
    else G.kaiSay('Giỏi lắm! Kết quả tốt nhất đã được lưu.');
  }
})();
