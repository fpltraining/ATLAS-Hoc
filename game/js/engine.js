/* Vẽ cảnh bằng canvas, camera theo nhân vật, di chuyển bằng chạm / cần điều khiển / phím mũi tên,
   va chạm với nhà, cửa và NPC có nút hành động. */
var G = window.G || (window.G = {});

(function () {
  var cv, ctx, W = 0, H = 0, dpr = 1, zoom = 1, baseZoom = 1;
  var scene = null, sceneId = '';
  var P = { x: 768, y: 300, dir: 'down', moving: false, t: 0 };
  var K = { x: 740, y: 260 }, trail = [];   // trail: dấu chân người chơi để Kai đi theo
  /* anh Han 18/12/2026: Kai (Tiểu Long) là nhân vật riêng, không đi theo nữa: đứng trước nhà (G.PEOPLE, guide), chạm thì chỉ việc tiếp theo.
     Lời nhắc ngoài phố vẫn hiện ở khung lời Kai (G.kaiSay) như gọi điện. Bật lại kiểu đi theo: G.KAI_FOLLOW = true */
  G.KAI_FOLLOW = false;
  function guideOff(o) { return !!o.guide && (G.KAI_FOLLOW || !!(G.S && G.S.nhanVat === o.guide)); }   // chơi bằng Kai: không có Kai thứ hai đứng trước nhà
  G.guideOff = guideOff;
  var target = null, pending = null, pendingLabel = '';
  var joy = { on: false, dx: 0, dy: 0 };
  var keys = {};
  var cam = { x: 0, y: 0 };
  var last = 0, fade = 0, running = false;
  var near = null;
  var strideTime = 0;
  var SPEED = 260, bikeK = 1;   // bikeK: đang đạp xe ở thành phố 3D thật thì đi nhanh hơn (G.setBikeK, real3d.js)
  G.setBikeK = function (k) { bikeK = k || 1; };
  var seat = null;   // ghế đang ngồi trong lớp (G.SEATS)
  var mode3d = false, riding = false, tap3 = null, questWalk = false, lastDt = 0;   // mode3d: khu ngoài phố vẽ bằng bản đồ 3D (js/world3d.js)
  var STEP_RATE = 14;   // nhịp bước chung cho mọi nhân vật (cùng nhịp với Han): pha bước tăng 14 rad/giây khi đang đi

  G.engineInit = function () {
    cv = document.getElementById('world');
    ctx = cv.getContext('2d');
    window.addEventListener('resize', resize);
    resize();
    bindInput();
  };

  function resize() {
    dpr = Math.min(2, window.devicePixelRatio || 1);
    W = cv.clientWidth; H = cv.clientHeight;
    cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
    // nhìn thấy khoảng 720 đơn vị theo chiều ngắn của màn hình
    baseZoom = Math.max(0.55, Math.min(1.3, Math.min(W, H) / 640));
    zoom = baseZoom;
  }

  /* ---------- cảnh ---------- */
  /* lớp chặn theo ảnh nền (data/walkmask.js): giải mã một lần thành mảng 0/1 theo ô */
  var MASKS = {};
  function maskOf(sc) {
    if (indoor3 && (sc.venue || sc.kind === 'hall' || sc.kind === 'classroom')) return null;
    var src = G.WALKMASK && sc.bg && G.WALKMASK[sc.bg === 'h_hall.webp' ? 'interior_en_hall.png' : sc.bg === 'h_class.webp' ? 'classroom_en_v2.webp' : sc.bg];
    if (!src) return null;
    if (MASKS[sc.bg]) return MASKS[sc.bg];
    var rows = src.r, w = rows[0].length * 4, cells = [];
    for (var y = 0; y < rows.length; y++) for (var x = 0; x < w; x++) cells.push((parseInt(rows[y].charAt(x >> 2), 16) >> (3 - (x & 3))) & 1);
    return (MASKS[sc.bg] = { c: src.c, w: w, h: rows.length, a: cells });
  }
  var mask = null;
  var indoor3 = false, passage;
  function crossDoor(x,y,fn) {
    if (passage) return;
    if (!(indoor3 || mode3d)) { fn(); return; }
    target=null; pending=null; path=[];
    passage={x:P.x,y:P.y,dx:x-P.x,dy:y-P.y,t:0,done:fn};
    P.dir='up';
  }
  function prepChinese() {
    var h=G.SCENES.zh_hall, room=G.SCENES.classroom_zh, en=G.SCENES.classroom_en;
    h.exit.to={scene:'center_zh',building:'school'};
    h.walk=G.SCENES.en_hall_1.walk;
    room.walk=en.walk; room.blocks=en.blocks; room.teacher=en.teacher;
    room.exit.x=775;room.exit.y=765;
    G.SEATS.classroom_zh=G.SEATS.classroom_en;
  }
  G.enterChineseRoom=function(id) {
    if(!running || sceneId!=='zh_hall' || !/^zh-/.test(id))return false;
    if(scene.floor!==5 && scene.floor!==G.studyLevel()){G.toast('Lớp của bạn ở tầng '+G.studyLevel());return true;}
    if(!G.zhClassAllowed(id)) {G.kaiSay(G.zhRequirement(id));return true;}
    G.closeLesson();
    function enter() {
      if(sceneId!=='zh_hall'||!running)return;
      var info=G.ROOMS[id], who=info && info.teacher;
      G.ROOM_TEACHER[id]=who && G.NPCS[who]?who:'wang';
      G.currentRoom=id;
      doorSfx();G.enterScene('classroom_zh',{x:768,y:762,dir:'up'});
    }
    if (G.ZH_CERTS && G.ZH_CERTS[id]) enter();
    else G.zhLoadRoom(id,function(err){if(err){G.kaiSay('Chưa tải được bài, hãy thử lại nhé.');return;} enter();});
    return true;
  };
  var posing=false,photoButton;
  function endPose(){
    posing=false;
    if(photoButton){photoButton.remove();photoButton=null;}
  }
  function offerPhoto(){
    if(!posing||photoButton||scene.venue!=='gala')return;
    photoButton=G.el('button.h-action.primary',{type:'button',onclick:function(){
      if(posing&&scene.venue==='gala'&&galaAllowed(scene.city))G.schoolView.savePhoto();
    },style:{position:'absolute',top:'max(12px,env(safe-area-inset-top))',left:'50%',transform:'translateX(-50%)',zIndex:7,pointerEvents:'auto'}},'Lưu ảnh');
    document.getElementById('play').appendChild(photoButton);
  }
  function galaAllowed(lang){
    if(lang!==G.lang())return false;
    var cert=G.S.totNghiep;
    return lang==='zh'?!!(cert&&cert.zh&&cert.zh['HSK 5']):G.finalDone();
  }
  function galaLabel(){return scene.city==='zh'?'Lễ vinh danh HSK 5':'Lễ tốt nghiệp';}
  function galaGate(){
    if(scene.kind!=='hall'||scene.floor!==5||passage||Math.hypot(P.x-1050,P.y-901)>125)return;
    if(!galaAllowed(scene.city)){
      G.toast(scene.city==='zh'?'Cần đạt chứng chỉ HSK 5 tại phòng thi.':'Cần nhận bằng sau kỳ thi đầu ra ConnectLife.');return;
    }
    doorSfx();G.enterScene('gala_'+scene.city);
  }
  function galaGoal(){
    return {x:768,y:329,r:95,label:posing?'Kết thúc buổi lễ':'Chụp ảnh lưu niệm',act:function(){
      if(posing){endPose();return;}
      goTo(768,329,function(){
        if(scene.venue!=='gala'||!galaAllowed(scene.city)||Math.hypot(P.x-768,P.y-329)>32)return;
        P.dir='down';P.moving=false;posing=true;
        G.sfx('done');G.confetti();setTimeout(offerPhoto,1300);
      });
    }};
  }
  var bedside=false,restPanel=null;
  function dormGate(){
    if(scene.kind!=='hall'||scene.floor!==1||passage||Math.hypot(P.x-1285,P.y-901)>125)return;
    doorSfx();G.enterScene('dorm_'+scene.city);
  }
  function getUp(){
    bedside=false;
    if(restPanel){restPanel.close();restPanel.remove();restPanel=null;}
  }
  function restMenu(){
    if(restPanel||scene.venue!=='dorm')return;
    var dlg=G.el('dialog.h-dialog.dorm-rest',{'aria-label':'Nghỉ tại ký túc xá'});
    restPanel=dlg;
    function option(label,fn){
      return G.el('button.h-action',{onclick:fn},label);
    }
    var text=G.el('p','Sau giờ tan học, bạn có thể ngủ tới 06:00 trong game. Lịch học thật và nhiệm vụ ngày vẫn giữ nguyên.');
    var sleep=option('Ngủ tới sáng',function(){
      if(!G.restToMorning()){text.textContent='Chỉ có thể ngủ qua đêm từ lúc tan học đến trước 06:00.';return;}
      dlg.textContent='';dlg.appendChild(G.el('h2','06:00 · Chào ngày mới!'));
      setTimeout(function(){if(restPanel===dlg)getUp();},1450);
    });
    dlg.appendChild(G.el('h2','Phòng 101 · Giường của bạn'));
    dlg.appendChild(text);
    dlg.appendChild(G.el('div',sleep,option('Đọc truyện',function(){getUp();G.openReader();}),option('Đứng dậy',getUp)));
    dlg.addEventListener('cancel',function(e){e.preventDefault();getUp();});
    document.body.appendChild(dlg);dlg.showModal();
  }
  function restGoal(){
    return {x:369,y:652,r:95,label:'Nghỉ tại giường',act:function(){
      if(bedside)return;
      goTo(369,652,function(){
        if(scene.venue!=='dorm'||Math.hypot(P.x-369,P.y-652)>30)return;
        P.moving=false;P.dir='down';bedside=true;
        setTimeout(function(){if(bedside)restMenu();},720);
      });
    }};
  }
  var drill=null,meter=null;
  function courtGate(){
    if(scene.kind!=='hall'||scene.floor!==1||passage||Math.hypot(P.x-242,P.y-901)>125)return;
    doorSfx();G.enterScene('court_'+scene.city);
  }
  function endDrill(){
    if(meter)meter.remove();
    meter=null;drill=null;
  }
  function shoot(){
    if(scene.venue!=='court'||jumpTime)return;
    if(!drill){
      goTo(768,635,function(){
        if(scene.venue!=='court'||drill||Math.hypot(P.x-768,P.y-635)>32)return;
        P.dir='up';P.moving=false;
        drill={age:0,aim:0,flight:0,made:0,count:0,result:''};
        meter=G.el('div.h-shot',G.el('b','Ném khi vạch vào vùng xanh'),G.el('div',G.el('i')));
        document.getElementById('play').appendChild(meter);
      });
      return;
    }
    if(drill.flight||drill.age<.32)return;
    if(drill.count===5){drill.count=0;drill.made=0;drill.age=0;drill.result='';return;}
    drill.error=(drill.aim-.5)*1.8;
    drill.flight=.001;drill.count++;drill.result='';
  }
  function courtGoal(){
    return {x:768,y:635,r:96,label:!drill?'Tập ném rổ':drill.flight?'Đang ném':drill.count===5?'Chơi lại':'Ném bóng',act:shoot};
  }
  function tickCourt(dt){
    if(P.moving||jumpTime||Math.hypot(P.x-768,P.y-635)>32){endDrill();return;}
    P.dir='up';
    var d=drill;
    if(d.flight){
      d.flight+=dt;
      if(d.flight>=1.3&&!d.result){
        if(Math.abs(d.error)<=.18){d.made++;d.result='Vào rổ!';}
        else d.result=d.error<0?'Lệch trái':'Lệch phải';
      }
      if(d.flight>=2.35){d.flight=0;d.age=0;}
    }else{
      d.age+=dt;d.aim=.5-.5*Math.cos(d.age*(2.6+d.count*.18));
      meter.lastChild.firstChild.style.left=(100*d.aim)+'%';
    }
    var done=d.count===5&&!d.flight;
    meter.lastChild.hidden=done;
    var msg=done?'Kết quả '+d.made+'/5 · Di chuyển để dừng tập':(d.result||'Ném khi vạch vào vùng xanh')+' · '+d.made+'/'+d.count;
    if(meter.firstChild.textContent!==msg)meter.firstChild.textContent=msg;
  }
  var reading=false;
  function libraryGate(){
    if(scene.kind!=='hall'||scene.floor!==1||passage||Math.hypot(P.x-486,P.y-901)>125)return;
    doorSfx();G.enterScene('library_'+scene.city);
  }
  function readingGoal(){
    return {x:471,y:780,r:86,label:reading?'Mở lại kho truyện':'Ngồi đọc truyện',act:function(){
      if(reading){G.openReader();return;}
      goTo(471,780,function(){
        if(scene.venue!=='library'||Math.hypot(P.x-471,P.y-780)>32)return;
        P.dir='up';P.moving=false;reading=true;
        setTimeout(function(){if(reading&&scene.venue==='library')G.openReader();},650);
      });
    }};
  }
  var lunchTime=0;
  function canteenGate(){
    if(scene.kind!=='hall'||scene.floor!==1||passage)return;
    if(Math.hypot(P.x-1050,P.y-901)>125)return;
    doorSfx();G.enterScene('canteen_'+scene.city);
  }
  function lunchGoal(){
    if(lunchTime)return {x:515,y:790,r:95,label:'Đứng dậy',act:function(){lunchTime=0;}};
    if(!G.mealTray())return {x:768,y:423,r:115,label:'Chọn món tại quầy',act:G.lunchMenu};
    return {x:515,y:790,r:95,label:'Ngồi ăn · '+G.mealTray()[0],act:function(){
      goTo(515,790,function(){
        if(scene.venue==='canteen'&&G.mealTray()&&Math.hypot(P.x-515,P.y-790)<32){
          P.dir='up';P.moving=false;lunchTime=.01;
        }
      });
    }};
  }
  var onSofa=false;
  G.enterScene = function (id, at) {
    if(G.SCENES[id]&&G.SCENES[id].venue==='gala'&&!galaAllowed(G.SCENES[id].city)){
      id=hallId(5,G.lang()==='zh');at={x:1050,y:778,dir:'up',floor:5};
    }
    endPose();
    onSofa=false;lunchTime=0;reading=false;endDrill();getUp();
    clearTransit();passage=null;
    var dest=G.SCENES[id];
    if(dest && dest.kind==='classroom' && !G.allowClass(G.currentRoom)){
      id=dest.city==='zh'?'zh_hall':G.hallOfFloor(G.studyLevel());at={x:768,y:930,dir:'up'};
    }
    if(id==='zh_hall'||id==='classroom_zh')prepChinese();
    dest=G.SCENES[id];
    if(dest && dest.kind==='hall'){
      var level=id==='zh_hall'?(at && at.floor || G.studyLevel()):dest.floor;
      hallSetup(dest,level);originFloor=level;fifthExam=false;
    }else if(dest && dest.kind!=='classroom'){originFloor=0;fifthExam=false;}
    if (G.schoolView) G.schoolView.hide();
    handT=3.3;handWho=-1;handLeft=0;
    scene = G.SCENES[id]; sceneId = id;
    jumpTime = 0; G.jumpLift = G.jumpBend = 0; G.campusHud(scene.kind);
    indoor3 = !!(G.schoolView && G.R3 && G.R3.people() && G.W3D.can() && (scene.venue || scene.kind === 'hall' || scene.kind === 'classroom'));
    document.getElementById('play').classList.toggle('in-school',indoor3);
    if (indoor3 && !scene.venue && scene.city==='zh') scene.bg = scene.kind==='hall' ? 'h_hall.webp' : 'h_zh.webp';
    var mini=document.getElementById('radar'); if(mini)mini.style.display=indoor3?'none':'';
    mask = maskOf(scene);
    mode3d = !!(scene.kind === 'city' && G.W3D && G.WORLD3D && G.WORLD3D[id] && G.W3D.enabled() && G.W3D.init());
    if (G.W3D && G.W3D.ready) G.W3D.show(mode3d);
    riding = false; seat = null; seatAnim = null; seatedNow = false; kaiSeated = false; chairOff = 0;
    resize(); // màn bản đồ vừa hiện ra: đo lại kích thước canvas
    var sp = at || scene.spawn || { x: scene.w / 2, y: scene.walk.y1 - 40 };
    var wk = scene.walk;   // luôn đặt nhân vật trong vùng đi được
    P.x = clamp(sp.x, wk.x0 + 5, wk.x1 - 5); P.y = clamp(sp.y, wk.y0 + 5, wk.y1 - 5); P.dir = sp.dir || 'up';
    unstick();
    K.x = P.x - 50; K.y = P.y + 30; trail = [{ x: K.x, y: K.y }];
    target = null; pending = null; path = []; fade = 1; navStop();
    G.S.viTri = { canh: id, x: Math.round(P.x), y: Math.round(P.y) };
    G.save();
    var PH = people(); for (var ph = 0; ph < PH.length; ph++) if (PH[ph].hx !== undefined) { PH[ph].x = PH[ph].hx; PH[ph].pmov = false; }   // NPC đi dạo: vào cảnh thì đứng lại chỗ cũ

    camSnap = true; spawnTown(); fx = []; hudT = 0; weatherHint(); makePuddles();
    if (G.rainSound) G.rainSound(scene.kind === 'city' && G.weather() === 'rain');
    updateLocation();hallControls();
    if (!running) { running = true; last = 0; requestAnimationFrame(loop); }
  };
  G.stopEngine = function () { clearTransit();passage=null;running = false; if (G.ambKill) G.ambKill(); };
  /* quay lại cảnh đang đứng (sau khi thoát xe) */
  G.resumeScene = function () { G.enterScene(sceneId, { x: P.x, y: P.y + 30, dir: 'down' }); };
  /* xuống xe ở trạm của thành phố đích */
  G.arriveBy = function (type, toward) {
    var sc = toward === 'school' ? 'city_en' : 'home_en', bs = G.SCENES[sc].buildings;
    for (var i = 0; i < bs.length; i++) if (bs[i].ride === type) { G.enterScene(sc, { x: bs[i].x, y: bs[i].y + 80, dir: 'down' }); break; }
    G.kaiSay(toward === 'school' ? 'Tới trung tâm rồi! Đại học H ở Khuôn viên phía dưới, đi theo đường giữa xuống nhé.' : 'Về tới khu phố Maple rồi. Nghỉ ngơi thôi!');
  };

  /* Danh sách thứ có thể tương tác trong cảnh hiện tại */
  G.atCounter=function(type){
    return !!(running && scene && scene.venue===type && Math.hypot(P.x-768,P.y-(type==='canteen'?423:471))<128);
  };
  G.visitVenue=function(type){
    if(!running||!scene||passage)return;
    if(scene.venue===type){G.goQuest();return;}
    if(scene.exit&&(scene.venue==='work'||scene.venue==='shop'||(scene.kind==='hall'&&scene.floor===1))){
      var from=scene;
      goTo(from.exit.x,from.exit.y,function(){
        if(scene!==from||Math.hypot(P.x-from.exit.x,P.y-from.exit.y)>150)return;
        useExit();
        if(scene.kind==='city')G.openCityMap(type);
      },from.exit.label);
      return;
    }
    if(scene.kind!=='city'){G.toast('Ra phố để mở bản đồ.');return;}
    G.openCityMap(type);
  };
  function triggers() {
    var list = [];
    var station=mode3d&&G.metroStop&&G.metroStop(sceneId);
    if(station)list.push({x:station.x,y:station.y,r:75,label:station.label,act:function(){G.openMetro(station.scene);}});
    if(scene.kind==='hall'&&scene.floor===1&&indoor3)list.push({x:1050,y:901,r:104,label:'Vào căng tin',act:canteenGate});
    if(scene.kind==='hall'&&scene.floor===1&&indoor3)list.push({x:486,y:901,r:104,label:'Vào thư viện',act:libraryGate});
    if(scene.kind==='hall'&&scene.floor===1&&indoor3)list.push({x:242,y:901,r:96,label:'Sân bóng rổ',act:courtGate});
    if(scene.kind==='hall'&&scene.floor===1&&indoor3)list.push({x:1285,y:901,r:96,label:'Vào ký túc xá',act:dormGate});
    if(scene.kind==='hall'&&scene.floor===5&&indoor3)list.push({x:1050,y:901,r:104,label:galaLabel(),act:galaGate});
    if(scene.venue==='gala')list.push(galaGoal());
    else if(scene.venue==='dorm'){
      list.push(restGoal());
      list.push({x:768,y:256,r:115,label:'Tủ đồ · Thay trang phục',act:function(){G.openCampus('bag');}});
      list.push({x:368,y:346,r:93,label:'Đọc tại bàn',act:G.openReader});
    }else if(scene.venue==='court')list.push(courtGoal());
    else if(scene.venue==='library'){
      list.push(readingGoal());
      list.push({x:768,y:414,r:110,label:'Tra cứu tại quầy',act:G.openReader});
    }else if(scene.venue==='canteen')list.push(lunchGoal());
    else if(scene.venue==='flat'){
      list.push({x:790,y:281,r:115,label:scene.desk,act:function(){if(scene.city==='zh')G.homeZhDesk();else G.openHome();}});
      list.push({x:1275,y:806,r:120,label:'Tủ đồ · Thay trang phục',act:function(){G.openCampus('bag');}});
      list.push({x:391,y:564,r:80,label:onSofa?'Đứng dậy':'Ngồi sofa',act:function(){
        if(onSofa){onSofa=false;return;}
        goTo(391,564,function(){if(scene.venue==='flat'&&Math.hypot(P.x-391,P.y-564)<28){
          onSofa=true;P.dir='down';P.moving=false;
        }});
      }});
      list.push({x:391,y:806,r:105,label:'Trang trí nhà',act:function(){G.decorate();}});
    }else if (scene.venue) list.push({x:768,y:471,r:120,label:scene.desk,act:function(){G.openCampus(scene.venue);}});
    if (scene.buildings) {
      for (var i = 0; i < scene.buildings.length; i++) {
        var b = scene.buildings[i];
        var lb = b.ride === 'bus' ? 'Đợi xe buýt' + (b.toward === 'home' ? ' về nhà' : ' tới trường') : b.shuttle ? 'Gọi xe đưa đón ' + (b.shuttle === 'school' ? 'tới trường' : 'về nhà') : b.home ? (kidOn() ? 'Vào nhà · Góc của Bé' : mode3d?'Vào nhà mình':'Vào nhà · đọc truyện, ôn từ') : 'Vào ' + b.name;
        list.push({ x: b.x, y: b.y + 18, r: 70, label: lb, act: (function (bb) { return function () { useBuilding(bb); }; })(b) });
      }
    }
    if (scene.kind === 'hall') {
      var DR = doorsHere();
      for (var d = 0; d < DR.length; d++) {
        var door = DR[d];
        var ds = G.doorStand(door);
        list.push({ x: ds.x, y: ds.y, r: 80, door: true, label: doorLabel(d), act: (function (idx) { return function () { useDoor(idx); }; })(d) });
      }
    }
    if (scene.kind === 'shop') {
      var nid = scene.npc;
      var tp = talkPt();
      list.push({ x: tp.x, y: tp.y, r: 120, npc: nid, label: 'Nói chuyện với ' + G.NPCS[nid].name, act: function () { if (kidOn()) G.openKidTalk(nid); else G.openLife(scene.life); } });
      (scene.boards || []).forEach(function (bd) { list.push({ x: bd.x, y: Math.max(scene.walk.y0 + 20, bd.y + 120), r: 110, board: bd, label: 'Đọc bảng ' + bd.title, act: function () { G.openBoard(bd); } }); });
    }
    if (scene.kind === 'classroom' && G.currentRoom) {
      var tid = G.ROOM_TEACHER[G.currentRoom];
      // vào bài: đi tới ghế của mình, ngồi xuống rồi mới bắt đầu học (đang ngồi thì nút ở ngay chỗ ngồi)
      if (tid && seat && !seatAnim) list.push({ x: P.x, y: P.y, r: 9999, npc: tid, label: 'Nói chuyện với ' + G.NPCS[tid].name, act: function () { studyHere(); } });
      else if (tid) list.push({ x: TX(), y: TY() + 40, r: 110, npc: tid, label: 'Nói chuyện với ' + G.NPCS[tid].name, act: function () { sitDown(function () { studyHere(); }); } });
    }
    var PP = people();
    for (var pi = 0; pi < PP.length; pi++) {
      var pp = PP[pi], pn = G.NPCS[pp.npc];
      var shop = G.SHOPS && G.SHOPS[pp.life];
      if (pp.guide) { list.push({ x: pp.x, y: pp.y + 40, r: 95, npc: pp.npc, label: 'Nói chuyện với ' + pn.name, act: guideTalk }); continue; }
      if (kidOn() && pn) list.push({ x: pp.x, y: pp.y + 40, r: 95, npc: pp.npc, tall: pp.bs, label: 'Nói chuyện với ' + pn.name, act: (function (id) { return function () { G.openKidTalk(id); }; })(pp.npc) });   // Chế độ Bé: gặp ai cũng nói chuyện kiểu bé
      else if (shop) list.push({ x: pp.x, y: pp.y + 40, r: 95, npc: pp.npc, tall: pp.bs, label: 'Vào ' + shop.title, act: (function (sh, q) { return function () { enterShop(sh, q); }; })(shop, pp) });
      else list.push({ x: pp.x, y: pp.y + 40, r: 95, npc: pp.npc, label: 'Nói chuyện với ' + pn.name, act: (function (lf, nm) { return function () {
        var L = G.LIFE[lf];
        if (L && L.lang === 'zh' && G.zhPlaceOpen && !G.zhPlaceOpen(lf)) { G.sfx('wrong'); G.kaiSay(nm + ' đang bận. ' + (L.unlockText || 'Học thêm vài bài ở Học viện để mở.')); return; }   // Trường Lạc trấn: mở theo bài đã học
        G.openLife(lf);
      }; })(pp.life, pn.name) });
    }
    if (scene.exit) list.push({ x: scene.exit.x, y: scene.exit.y, r:scene.venue==='flat'?85:scene.venue?145:70, label: scene.exit.label, act: useExit });
    (scene.gates || []).forEach(function (g) { list.push({ x: g.x, y: g.y, r: 80, label: g.label, act: function () { useGate(g); } }); });
    return list;
  }

  /* lời Kai khi vào hành lang: chỉ phòng nên học tiếp */
  function hallHint() {
    var d = doorsHere(), zh = scene.city === 'zh';
    if(scene.floor===5)return 'Tầng 5 · Tự học theo bậc của bạn ở bên trái. Phòng thi ở bên phải.';
    if(scene.floor!==G.studyLevel())return 'Bạn đang tham quan tầng '+scene.floor+'. Lớp H'+G.studyLevel()+' ở tầng '+G.studyLevel()+'.';
    if(zh)return 'Vào cửa giữa để học tiếp hoặc chọn lớp ở cửa trái.';
    if (!zh && scene.floor) {   // lớp cần học ở tầng khác: chỉ ra thang máy
      var nr = nextRoom();
      if (nr && nr.floor !== scene.floor) return 'Đây là ' + scene.title + '. Lớp của bạn ở Tầng ' + nr.floor + ' · ' + G.floorInfo(nr.floor).name + ': đi thang máy bên phải nhé!';
    }
    for (var i = 0; i < d.length; i++) if (!G.roomPassed(d[i].room)) return i === 0 ? 'Đây là ' + scene.title + '. Phòng ' + d[0].label + ' ở cửa đầu tiên bên trái!' : 'Phòng nên học tiếp: ' + d[i].label + ' (cửa thứ ' + (i + 1) + ' từ trái sang).';
    return zh ? 'Bạn đã tốt nghiệp HSK1! HSK2 sẽ mở ở bản cập nhật sau.' : scene.floor === 1 ? 'Bạn đã xong Tầng 1 · Nền tảng! Đi thang máy lên Tầng 2 học A1.' : scene.floor === 4 ? (G.finalDone && G.finalDone() ? 'Bạn đã Tốt nghiệp ConnectLife! Ôn lại phòng nào cũng được.' : 'Bạn đã có chứng chỉ Tầng 4! Đi thang máy lên Tầng thượng thi Tốt nghiệp ConnectLife.') : scene.floor === 3 ? 'Bạn đã có chứng chỉ Tầng 3! Đi thang máy lên Tầng 4 học B1 – B2.' : 'Bạn đã có chứng chỉ A1! Đi thang máy lên Tầng 3 học A2 – B1.';
  }

  /* cửa gỗ thật (tệp sfx), chưa tải xong thì dùng tiếng chuông nhỏ cũ */
  function doorSfx() { if (!(G.sfxFile && G.sfxFile('sfx_door_wood', 0.45))) G.sfx('door'); }
  var bellAt = 0;   // chuông vào lớp: tối đa 5 phút một lần
  function bellSfx() { var n = Date.now(); if (n - bellAt < 300000 || !G.sfxFile) return; bellAt = n; setTimeout(function () { G.sfxFile('sfx_school_bell', 0.3); }, 700); }
  /* Chế độ Bé (kid.js): nhà mở Góc của Bé, trường mở buổi tiếp theo của bé, cửa hàng / nơi nói chuyện thì nói chuyện kiểu bé */
  function kidOn() { return !!(G.isKid && G.isKid() && scene && scene.city !== 'zh'); }
  function kidBuilding(b) {
    if (b.home) { doorSfx(); G.openKid(); return true; }
    if (b.go && /hall/.test(b.go.scene)) { doorSfx(); bellSfx(); var kn = G.kidNext(); if (kn) G.openKidSession(kn.id); else G.openKid(); return true; }
    if (b.life && G.LIFE[b.life]) { doorSfx(); G.openKidTalk(G.LIFE[b.life].npc); return true; }
    return false;
  }
  var campusEntry;
  function useBuilding(b) {
    if(b.id==='metro'&&mode3d&&G.openMetro){G.openMetro(sceneId);return;}
    if (kidOn() && kidBuilding(b)) return;
    if (b.venue) { G.visitVenue(b.venue); return; }
    if (b.shuttle) { startShuttle(b.shuttle); return; }
    if (b.ride) { G.sfx('door'); G.openRide(b.ride, b.toward); return; }
    if (b.fly) { G.sfx('door'); G.openFlight(scene.city, b.fly); return; }
    if(b.home && mode3d && G.schoolView && G.R3 && G.R3.people()){
      crossDoor(b.x,b.y+6,function(){doorSfx();G.enterScene('flat_'+scene.city);});return;
    }
    if (b.panel === 'openZhHall' && mode3d && G.R3 && G.R3.people()) {
      crossDoor(b.x,b.y+6,function(){ doorSfx(); G.enterScene('zh_hall',{x:768,y:927,dir:'up'}); });
      return;
    }
    if (b.panel && G[b.panel]) { doorSfx(); G[b.panel](); return; }   // Trường Lạc trấn: Học viện Hán ngữ mở bảng phòng học
    if (b.life) {
      var L = G.LIFE[b.life];
      if (!(L.lang === 'zh' && G.zhPlaceOpen ? G.zhPlaceOpen(b.life) : G.roomPassed(L.unlock))) { G.sfx('wrong'); G.kaiSay(b.name + ' chưa mở. ' + L.unlockText); return; }
      if (!G.SCENES[L.scene]) { doorSfx(); G.openLife(b.life); return; }   // chưa có cảnh bên trong: nói chuyện ngay ở cửa
      doorSfx(); G.enterScene(L.scene, { x: 768, y: 930, dir: 'up' });
      G.kaiSay('Đi tới gặp ' + G.NPCS[L.npc].name + ' rồi bấm "Nói chuyện". Ở đây chỉ nói tiếng Anh nhé!');
      return;
    }
    if (b.home) { doorSfx(); G.openHome(); return; }
    if (b.go && /hall/.test(b.go.scene) && needTest()) { doorSfx(); bellSfx(); G.openSchoolTest(); return; }
    if (b.go) {
      if(sceneId==='campus_en' && b.id!=='school' && !G.floorUnlocked(G.SCENES[b.go.scene].floor)){
        G.toast('Giảng đường dành cho H'+G.SCENES[b.go.scene].floor+'. Bạn đang ở H'+G.studyLevel()+'.');return;
      }
      var enter=function(){doorSfx(); G.enterScene(b.go.scene === 'en_hall' ? G.hallOfFloor(G.enFloorNow()) : b.go.scene, { x: b.go.x, y: b.go.y, dir: 'up' }); G.kaiSay(hallHint());};
      if(sceneId==='campus_en'){campusEntry=b.id;crossDoor(b.x,b.y+6,enter);}
      else enter();
    }
    else G.kaiSay(b.soon);
  }

  var lastDoor = 0;
  function doorLabel(idx){
    var d=doorsHere()[idx],hint=doorHint(idx);
    return (scene.floor===5?'T5':'H'+scene.floor)+' · '+d.label+(hint?' · '+hint:'');
  }
  function doorHint(idx) {
    var doors=doorsHere(), door=doors[idx], lv=G.studyLevel(), need=door.level || scene.floor || lv;
    if(scene.floor===5){
      if(!idx)return '';
      if(scene.city==='zh')return G.zhClassAllowed('zh-x4')?'':'Hoàn thành H4 trước';
      return G.finalUnlocked && G.finalUnlocked()?'':'Cần chứng chỉ H4';
    }
    if(need!==lv)return need<lv?'Bạn đã lên H'+lv:'Học xong H'+lv+' trước';
    if(sceneId==='zh_hall'){
      if(idx===2 && !G.zhClassAllowed('zh-x'+lv))return G.zhRequirement('zh-x'+lv);
      return '';
    }
    for(var j=0;j<idx;j++)if(!G.roomPassed(doors[j].room))return 'Học xong '+doors[j].label+' trước';
    return '';
  }
  function useDoor(idx) {
    var hint=doorHint(idx);
    if(hint){G.sfx('wrong');G.kaiSay(doorLabel(idx));return;}
    var door=doorsHere()[idx];lastDoor=idx;
    if(scene.floor===5){crossDoor(door.x,door.sy-48,function(){topRoom(idx);});return;}
    if(sceneId==='zh_hall'){
      var nl=G.zhNextLesson();
      if(idx===0||(!nl && idx===1)){G.openZhHall(scene.floor);return;}
      crossDoor(door.x,door.sy-48,function(){G.enterChineseRoom(idx===2?'zh-x'+scene.floor:nl.id);});
      return;
    }
    if(!G.floorUnlocked(scene.floor)){G.toast('Bạn thuộc H'+G.studyLevel()+'. Hãy đi thang máy tới đúng tầng.');return;}
    if (!G.roomOpen(idx, doorsHere())) {
      var pv = G.ROOMS[doorsHere()[idx - 1].room];
      G.sfx('wrong'); G.kaiSay('Cửa ' + door.label + ' còn khoá. ' + (pv && pv.group ? 'Qua hết ' + pv.group.length + ' buổi của phòng ' + pv.label + ' (mỗi buổi kiểm tra từ 8/10) để mở nhé.' : 'Qua bài kiểm tra phòng trước (từ 8/10) để mở nhé.')); return;
    }
    if (!G.ROOMS[door.room]) { G.kaiSay('Phòng ' + door.label + ' sẽ có trong bản cập nhật sau.'); return; }
    lastDoor = idx;
    var ds=G.doorStand(door);
    crossDoor(ds.x,ds.y-50,function(){
    G.currentRoom = door.room;
    doorSfx(); bellSfx();
    G.enterScene(scene.classroom, { x: 768, y: 930, dir: 'up' });
    var t = G.NPCS[G.ROOM_TEACHER[door.room]];
    G.kaiSay(indoor3?'Bấm “Đi” để vào chỗ học, kể cả khi lớp đã tan.':'Đi lên gặp ' + t.name + ' rồi bấm "Nói chuyện" để bắt đầu học.');
    });
  }

  /* bước vào tiệm (khu riêng), nhớ chỗ đứng ngoài phố để ra lại đúng chỗ */
  function enterShop(sh, pp) {
    G._outside = { scene: sceneId, x: pp.x, y: pp.y + 70 };
    var ex = G.SCENES[sh.scene] && G.SCENES[sh.scene].exit;
    doorSfx(); G.enterScene(sh.scene, ex ? { x: ex.x, y: ex.y - 70, dir: 'up' } : { x: 768, y: 760, dir: 'up' });
    G.kaiSay('Vào ' + sh.title + ' rồi! Gặp ' + G.NPCS[G.LIFE[scene.life].npc].name + ' ở quầy để nói chuyện, hoặc đọc bảng thông tin trên tường.');
  }
  /* cổng sang khu khác của thành phố (trung tâm ↔ phố mua sắm) */
  function useGate(g) {
    if(passage)return;
    if(g.to.stairs){floorPanel(true);return;}
    if (g.to.floors) { openFloors(); return; }
    if (mode3d && G.WORLD3D[g.to.scene]) {   // bản 3D: hai khu nằm liền nhau, cứ đi bộ sang
      var a = G.WORLD3D[sceneId], b = G.WORLD3D[g.to.scene], q = questWalk;
      goTo(g.to.x + b.ox - a.ox, g.to.y + b.oy - a.oy); questWalk = q;
      return;
    }
    G.sfx('door'); G.enterScene(g.to.scene, { x: g.to.x, y: g.to.y, dir: g.to.dir || 'down' });
    if (g.to.scene === 'street_en') G.kaiSay('Đây là Phố mua sắm: bưu điện, ngân hàng, hiệu thuốc, tiệm tóc và siêu thị. Vào tiệm nào cũng có người để nói chuyện!');
  }
  var originFloor=0, fifthExam=false;
  function floorName(n,zh){
    return n===5?'Tự học và khảo thí':zh?['Căn bản','HSK 1–2','HSK 3–4','HSK 5'][n-1]:G.floorInfo(n).name;
  }
  function hallId(n,zh){return zh?'zh_hall':n===5?'en_hall_5':G.hallOfFloor(n);}
  function hallSetup(h,n){
    var zh=h.city==='zh';
    h.floor=n;h.title=(zh?'Hán ngữ':'Đại học H')+' · Tầng '+n+' · '+floorName(n,zh);
    h.gates=[
      {x:1414,y:419,side:'right',label:'Đi thang máy',sign:'Thang máy',to:{floors:true}},
      {x:119,y:696,side:'left',label:'Đi cầu thang',sign:'Cầu thang',to:{stairs:true}}
    ];
    if(n===5||zh){
      h.doors=zh?'H_CHINESE':'H_TOP';
      var labels=n===5?['Tự học H'+G.studyLevel(),zh?'Thi HSK 5':'Tốt nghiệp']:['Danh sách lớp','Học tiếp','Thi H'+n];
      G[h.doors]=labels.map(function(label,i){return {label:label,x:n===5?535+470*i:380+388*i,sy:395,level:n===5?0:n};});
    }
  }
  function ease(t){return t*t*(3-2*t);}
  function lockHall(active){
    document.getElementById('play').classList.toggle('in-transit',active);
    if(active){target=null;pending=null;path=[];near=null;G.showAction(null);P.moving=false;G.jumpLift=G.jumpBend=jumpTime=0;}
  }
  function clearTransit(){
    var el=document.getElementById('lift-screen');if(el)el.remove();
    var panel=document.querySelector('.cabin-panel');if(panel)panel.remove();
    lockHall(false);
  }
  function moveFloor(n,stairs){
    var id=hallId(n,scene.city==='zh'),down=n<scene.floor;
    if(!indoor3){G.enterScene(id,{floor:n,x:1335,y:523,dir:'down'});return;}
    if(!stairs)return;
    lockHall(true);
    passage={stairs:true,down:down,t:0,x:P.x,y:P.y,progress:0,level:n,id:id};
  }
  function tickSteps(a,dt){
    a.t+=dt;
    var align=Math.min(1,a.t/.48),phase=Math.max(0,(a.t-.48)/.39);
    if(align<1){
      P.x=a.x+(116-a.x)*ease(align);P.y=a.y+(689.5-a.y)*ease(align);
      P.dir=a.down?'down':'up';P.moving=true;
      fade=a.down?ease(align):0;return;
    }
    if(a.down&&!a.swapped){
      a.swapped=true;G.enterScene(a.id,{floor:a.level,x:116,y:709,dir:'down'});
      passage=a;lockHall(true);
    }
    var stride=Math.min(12,phase),step=Math.min(11,Math.floor(stride)),u=stride-step;
    a.progress=stride;
    var travel=Math.min(11,Math.max(0,step-.5+u+.045*Math.sin(2*Math.PI*u)));
    P.x=116;P.y=689.5-24.5*(a.down?11-travel:travel);
    P.dir=a.down?'down':'up';P.moving=true;P.t+=dt;
    fade=a.down?1-ease(Math.min(1,phase)):ease(Math.max(0,Math.min(1,phase-11)));
    if(phase>=12){
      passage=null;clearTransit();P.moving=false;
      if(!a.down)G.enterScene(a.id,{floor:a.level,x:116,y:705,dir:'down'});
      G.kaiSay(hallHint());
    }
  }
  function ridePhase(a,name,duration){
    a.phase=name;a.t=0;a.duration=duration;a.x=P.x;a.y=P.y;
  }
  function startLift(){
    if(passage || scene.kind!=='hall')return;
    if(!indoor3){floorPanel(false);return;}
    lockHall(true);
    var a=passage={lift:true,from:scene.floor,door:0,level:scene.floor,zh:scene.city==='zh'};
    ridePhase(a,'approach',.56);
    var screen=G.el('div.lift-screen',{id:'lift-screen','aria-live':'polite'});
    document.getElementById('play').appendChild(screen);a.screen=screen;
    screen.textContent='Gọi thang · Tầng '+a.from;
  }
  function tickLift(a,dt){
    a.t+=dt;
    var t=Math.min(1,a.t/a.duration),s=ease(t),end=t>=1;
    P.moving=false;fade=0;
    function walk(x,y,dir){
      P.x=a.x+(x-a.x)*s;P.y=a.y+(y-a.y)*s;P.dir=dir;P.moving=true;P.t+=dt;
    }
    switch(a.phase){
    case 'approach':
      walk(1414,420,'up');
      if(end){bellSfx();ridePhase(a,'open',.95);}
      break;
    case 'open':
      a.door=s;
      if(end){a.screen.textContent='Vào thang máy';ridePhase(a,'enter',1.32);}
      break;
    case 'enter':
      walk(1414,225,'up');
      if(end){P.dir='down';P.moving=false;ridePhase(a,'choose',1);a.screen.hidden=true;floorPanel(false);}
      break;
    case 'choose': break;
    case 'press':
      if(a.t>.43&&!a.lit){a.lit=true;G.sfx('tap');}
      if(end){a.screen.textContent='Đang đóng cửa';ridePhase(a,'close',1.08);}
      break;
    case 'close':
      a.door=1-s;
      if(end){a.screen.textContent='Tầng '+a.from;ridePhase(a,'travel',.85+.55*Math.abs(a.level-a.from));}
      break;
    case 'travel':
      var dir=a.level>a.from?'↑':'↓',label=dir+'  Tầng '+Math.round(a.from+(a.level-a.from)*s)+'  ·  Đến tầng '+a.level;
      if(a.screen.textContent!==label)a.screen.textContent=label;
      if(end){
        var screen=a.screen;
        G.enterScene(hallId(a.level,a.zh),{floor:a.level,x:1414,y:473,dir:'down'});
        document.getElementById('play').appendChild(screen);passage=a;lockHall(true);
        P.x=1414;P.y=225;fade=0;
        screen.textContent='Tầng '+a.level+' · '+floorName(a.level,a.zh);
        if(!(G.sfxFile&&G.sfxFile('sfx_school_bell',.35)))G.sfx('tap');
        ridePhase(a,'reopen',1);
      }
      break;
    case 'reopen':
      a.door=s;
      if(end)ridePhase(a,'exit',1.65);
      break;
    case 'exit':
      walk(1414,492,'down');
      if(end)ridePhase(a,'shut',1);
      break;
    case 'shut':
      a.door=1-s;
      if(end){passage=null;clearTransit();G.kaiSay(hallHint());}
      break;
    }
  }
  function floorPanel(stairs){
    var cur=scene.floor,zh=scene.city==='zh',wrap;
    var ride=!stairs && passage && passage.lift?passage:null;
    function close(n){
      if(!wrap.parentNode)return;
      wrap.remove();
      if(ride && passage===ride){
        ride.screen.hidden=false;
        if(!n || n===cur){ride.screen.textContent='Ra thang máy';ridePhase(ride,'exit',1.65);}
        else{ride.level=n;ride.screen.textContent='Chọn tầng '+n;ridePhase(ride,'press',1.03);}
      }else if(n && n!==cur)moveFloor(n,stairs);
    }
    var rows=[5,4,3,2,1].filter(function(n){return !stairs||Math.abs(n-cur)===1;}).map(function(n){
      var status=n===cur?'Bạn đang ở đây':n===5?'Tự học theo trình độ hiện tại':n===G.studyLevel()?'Lớp của bạn':'Tham quan hành lang';
      return G.el('button.fl-row'+(n===cur?'.cur':''),{onclick:function(){close(n);}},
        G.el('b.fl-n',String(n)),G.el('span.fl-t',G.el('b',(stairs?(n>cur?'Lên ':'Xuống '):'')+'Tầng '+n+' · '+floorName(n,zh)),G.el('span.fl-tag',status)));
    });
    wrap=G.el(ride?'div.modal.cabin-panel':'div.modal',{onclick:function(e){if(e.target===wrap)close();}},G.el('div.choose.floors',
      G.el('h2',(stairs?'Cầu thang':'Thang máy')+' · Tầng '+cur),G.el('div.fl-list',rows),G.el('button.btn',{onclick:function(){close();}},ride?'Ra khỏi thang máy':'Đóng')));
    document.body.appendChild(wrap);
    if(ride)wrap.querySelector('.fl-row.cur').focus();
  }
  function openFloors(){if(!scene||scene.kind!=='hall'||passage)return;var g=liftGate();if(Math.hypot(P.x-g.x,P.y-g.y)>82)goTo(g.x,g.y,startLift,g.label);else startLift();}
  function hallControls(){
    var old=document.getElementById('hall-nav');if(old)old.parentNode.removeChild(old);
    if(scene.kind!=='hall')return;
    var bar=G.el('div.hall-nav',{id:'hall-nav'});
    scene.gates.slice().reverse().forEach(function(g){
      bar.appendChild(G.el('button',{onclick:function(){
        if(passage||scene.kind!=='hall')return;
        goTo(g.x,g.y,function(){useGate(g);},g.label);
      }},g.to.stairs?'Cầu thang':'Thang máy'));
    });
    if(scene.floor===1&&indoor3)bar.appendChild(G.el('button',{onclick:function(){
      if(!passage)goTo(1050,901,canteenGate,'Vào căng tin');
    }},'Căng tin'));
    if(scene.floor===1&&indoor3)bar.appendChild(G.el('button',{onclick:function(){
      if(!passage)goTo(486,901,libraryGate,'Vào thư viện');
    }},'Thư viện'));
    if(scene.floor===1&&indoor3)bar.appendChild(G.el('button',{onclick:function(){
      if(!passage)goTo(242,901,courtGate,'Sân bóng rổ');
    }},'Bóng rổ'));
    if(scene.floor===1&&indoor3)bar.appendChild(G.el('button',{onclick:function(){
      if(!passage)goTo(1285,901,dormGate,'Vào ký túc xá');
    }},'Ký túc xá'));
    if(scene.floor===5&&indoor3)bar.appendChild(G.el('button',{onclick:function(){
      if(!passage)goTo(1050,901,galaGate,galaLabel());
    }},galaLabel()));
    document.getElementById('play').appendChild(bar);
  }
  function topRoom(i){
    var zh=scene.city==='zh',next=zh?G.zhNextLesson():nextRoom();
    var room=zh?(next?next.id:'zh-x4'):(next?next.door.room:'en-b1-test');
    if(i===1)room=zh?'zh-x4':'en-b1-test';
    if(zh){G.enterChineseRoom(room);return;}
    if(!G.allowClass(room)){G.toast('Hãy hoàn thành lớp hiện tại trước.');return;}
    G.currentRoom=room;fifthExam=i===1;
    G.enterScene('classroom_en',{x:768,y:930,dir:'up'});
  }
  function studyHere(){
    if(fifthExam && originFloor===5 && scene.city==='en')G.openFinalExam();
    else G.openLesson(G.currentRoom);
  }
  G.openFloors = openFloors;
  function gateTo(id) { var gs = scene.gates || []; for (var i = 0; i < gs.length; i++) if (gs[i].to.scene === id) return gs[i]; return null; }
  function useExit() {
    var to = scene.exit.to;
    doorSfx();
    if(to.gala){G.enterScene(hallId(5,scene.city==='zh'),{x:1050,y:778,dir:'up',floor:5});return;}
    if(to.dorm){G.enterScene(hallId(1,scene.city==='zh'),{x:1285,y:778,dir:'up',floor:1});return;}
    if(to.court){G.enterScene(hallId(1,scene.city==='zh'),{x:242,y:778,dir:'up',floor:1});return;}
    if(to.library){G.enterScene(hallId(1,scene.city==='zh'),{x:486,y:778,dir:'up',floor:1});return;}
    if(to.cafeteria){G.enterScene(hallId(1,scene.city==='zh'),{x:1050,y:778,dir:'up',floor:1});return;}
    if (to.back) { var o = G._outside || { scene: 'city_en' }; G.enterScene(o.scene, o.x ? { x: o.x, y: o.y, dir: 'down' } : null); return; }
    if (to.building) {
      if (to.scene === 'campus_en' && to.building==='school' && campusEntry) to = { scene: to.scene, building: campusEntry };
      var bs = G.SCENES[to.scene].buildings;
      for (var i = 0; i < bs.length; i++) if (bs[i].id === to.building) { G.enterScene(to.scene, { x: bs[i].x, y: bs[i].y + 70, dir: 'down' }); return; }
    }
    if (to.door) {
      var zh=scene.city==='zh', num=originFloor || G.studyLevel(),hs=hallId(num,zh);
      var ds=G[G.SCENES[hs].doors]||[],dst=G.doorStand(ds[lastDoor]||{x:768,sy:445});
      G.enterScene(hs,{x:dst.x,y:dst.y+65,dir:'down',floor:num});return;
    }
    G.enterScene(to.scene);
  }

  /* ---------- va chạm ---------- */
  /* bản đồ 3D: các khu ghép liền thành một thành phố, đi bộ xuyên qua chỗ nối (toạ độ px toàn thành phố);
     mép ngoài và ngoài các tờ bản đồ là đồng cỏ đi được tới vòng cảnh xa (G.countryBlocked trong world.js) */
  G.blockedWorld = function (gx, gy) {
    var WD = G.WORLD3D, id, d, s, lx, ly;
    for (id in WD) {
      if (!WD.hasOwnProperty(id) || !(s = G.SCENES[id])) continue;
      d = WD[id]; lx = gx - d.ox; ly = gy - d.oy;
      if (lx >= 4 && lx < s.w - 4 && ly >= 50 && ly < s.h - 14) return blockedIn(s, id, lx, ly, true);
    }
    for (id in WD) {   // mép tờ: đi qua chỗ nối với khu bên cạnh (trái, phải, trên, dưới), mép ngoài thì bước ra đồng cỏ
      if (!WD.hasOwnProperty(id) || !(s = G.SCENES[id])) continue;
      d = WD[id]; lx = gx - d.ox; ly = gy - d.oy;
      if (lx < 0 || lx >= s.w || ly < 0 || ly >= s.h) continue;
      var inner = blockedIn(s, id, Math.min(Math.max(lx, 5), s.w - 5), Math.min(Math.max(ly, 50), s.h - 15), true);   // chỗ ảnh có nước, nhà sát mép thì vẫn chặn
      for (var j in WD) {
        var e = WD[j], es = G.SCENES[j]; if (j === id || !es) continue;
        if (gx >= e.ox - 40 && gx < e.ox + es.w + 40 && gy >= e.oy - 70 && gy < e.oy + es.h + 40) return inner;
      }
      return inner || (G.countryBlocked ? G.countryBlocked(gx, gy) : true);
    }
    return G.countryBlocked ? G.countryBlocked(gx, gy) : true;
  };
  function blocked(x, y) {
    if (mode3d) { var o = G.WORLD3D[sceneId]; return G.blockedWorld(x + o.ox, y + o.oy); }
    return blockedIn(scene, sceneId, x, y, false);
  }
  function blockedIn(scene, sid, x, y, edge) {
    var w = scene.walk;
    if (!edge && (x < w.x0 || x > w.x1 || y < w.y0 || y > w.y1)) return true;
    if (scene.buildings) {
      for (var i = 0; i < scene.buildings.length; i++) {
        var b = scene.buildings[i], bk = (b.s || 300) / 300;
        if (b.nb) continue;   // biển trạm nhỏ: không chặn đường
        if (x > b.x - 125 * bk && x < b.x + 125 * bk && y > b.y - 190 * bk && y < b.y - 4) return true;
      }
    }
    if (scene.r3box && G.real3dOn && G.real3dOn()) for (var dj = 0; dj < scene.r3box.length; dj++) { var dq = scene.r3box[dj]; if (x > dq[0] && x < dq[2] && y > dq[1] && y < dq[3]) return true; }   // chân nhà 3D (real3d.js, bản thử)
    if (scene.props) for (var pj = 0; pj < scene.props.length; pj++) { var pr = scene.props[pj]; if (pr.r3gone) continue;
      if (mode3d && pr.img === 'pc_fence.png' && Math.abs(x - pr.x) < pr.s / 2 + 7 && Math.abs(y - pr.y) < 16) return true;
      var ddx = x - pr.x, ddy = (y - pr.y) * 2; if (ddx * ddx + ddy * ddy < pr.r * pr.r) return true; }
    var PP = ((G.PEOPLE && G.PEOPLE[sid]) || []).filter(function (o) { return !guideOff(o); }), mask = maskOf(scene), SS = G.SEATS && G.SEATS[sid];
    if (SS) for (var si = 0; si < SS.list.length; si++) { var cs0 = SS.list[si]; if (Math.abs(x - cs0.x) < 22 && y > cs0.y - 14 && y < cs0.y + 4) return true; }   // chân ghế
    for (var pq = 0; pq < PP.length; pq++) {
      var po = PP[pq];
      if (po === skipP) continue;   // NPC đang đi: không tự chặn chính mình
      if (po.simg) { var sk0 = (po.ss || 280) / 280; if (Math.abs(x - po.x) < 128 * sk0 && y > po.y - 95 * sk0 && y < po.y + 10) return true; continue; }   // quầy hình giấy
      if (po.bimg) { var bk0 = (po.bs || 210) / 210; if (Math.abs(x - po.x) < 90 * bk0 && y > po.y - 120 * bk0 && y < po.y + 6) return true; continue; }   // tiệm có hình toà nhà
      var pd = x - po.x, pe = (y - po.y) * 2; if (pd * pd + pe * pe < 26 * 26) return true;
    }
    if (mask) {   // vật vẽ trong ảnh nền: cây, ghế, đài phun nước, cột đèn, bàn ghế, nước…
      var mx = (x / mask.c) | 0, my = (y / mask.c) | 0;
      if (mx >= 0 && my >= 0 && mx < mask.w && my < mask.h && mask.a[my * mask.w + mx]) return true;
    }
    if(indoor3 && scene.kind==='hall'){
      if(x<210 && y<670)return true;
      var portal=G.doorStand(doorsHere()[0]);
      if(y<portal.y-44 && Math.abs(x-portal.x)<115 && portal.y>500)return true;
    }
    if (scene.blocks) for (var bk = 0; bk < scene.blocks.length; bk++) { var B = scene.blocks[bk]; if (x > B[0] && x < B[2] && y > B[1] && y < B[3]) return true; }   // đồ đạc trong ảnh nội thất
    if ((scene.kind === 'classroom' || scene.kind === 'shop') && Math.abs(x - TX()) < 60 && Math.abs(y - TY() + 20) < 36) return true; // giáo viên
    return false;
  }

  /* ---------- vòng lặp ---------- */
  var dtS = 0;
  function loop(ts) {
    if (!running) return;
    if (!W || cv.clientWidth !== W || cv.clientHeight !== H) resize();
    var dt = last ? Math.min(0.066, (ts - last) / 1000) : 0;   // máy chậm (tới 15 hình/giây) vẫn đi đúng tốc độ, không chậm như quay chậm
    // đỡ lắc (anh Han 29/12/2026: iPhone, iPad lắc khi đi): khung hình trên máy cảm ứng đến không đều (16 ms rồi 40 ms rồi 16 ms),
    // người đi theo từng bước dt còn camera làm mượt nên nhân vật giật qua lại trên màn. Làm mượt dt vài khung để mỗi bước đều nhau.
    if (dt) { dtS = dtS ? dtS + (dt - dtS) * 0.3 : dt; if (Math.abs(dt - dtS) < dtS * 1.5) dt = dtS; }
    last = ts; lastDt = dt;
    update(dt);
    ambience(dt);
    draw();
    requestAnimationFrame(loop);
  }

  var jumpTime = 0;
  G.jump = function () {
    if (!running || passage || jumpTime || riding || seat || seatAnim || (mode3d && G.R3 && G.R3.bikeOn()) || document.querySelector('.panel.open,.modal')) return;
    jumpTime = 0.68;
  };
  function update(dt) {
    if (document.querySelector('.h-dialog[open]')) { P.moving = false; return; }
    if(passage){
      var a=passage;
      if(a.stairs||a.lift){
        updateTown(dt);
        if(a.stairs)tickSteps(a,dt);else tickLift(a,dt);
        return;
      }
      a.t=Math.min(1,a.t+dt/.58);P.x=a.x+a.dx*a.t;P.y=a.y+a.dy*a.t;
      P.moving=true;P.t+=dt;fade=Math.max(0,(a.t-.66)/.34);
      if(a.t>=1){passage=null;P.moving=false;fade=0;a.done();}
      return;
    }
    jumpTime = Math.max(0, jumpTime - dt);
    var phase = Math.min(1, Math.max(0, (0.6 - jumpTime) / 0.54));
    G.jumpLift = 4 * phase * (1 - phase);
    G.jumpBend = jumpTime > 0.6 ? Math.sin((0.68 - jumpTime) * 39.27) : jumpTime < 0.06 ? Math.sin(jumpTime * 52.36) : 0;
    var vx = 0, vy = 0, camRel = false;
    if (riding) { target = null; path = []; pending = null; if (riding === 'go') rideFollow(); }
    else if (mode3d&&G.R3&&G.R3.boarding&&G.R3.boarding()) { /* giữ xe đứng yên */ }
    else if (seatAnim) { /* đang kéo ghế */ }
    else if (seat && (joy.on && (joy.dx || joy.dy) || keys.l || keys.r || keys.u || keys.d)) G.standUp();   // đang ngồi học: kéo cần là đứng dậy
    else if (seat) { /* ngồi yên */ }
    else if (joy.on && (joy.dx || joy.dy)) { vx = joy.dx; vy = joy.dy; target = null; pending = null; path = []; camRel = true; navStop(); }
    else if (keys.l || keys.r || keys.u || keys.d) { vx = (keys.r ? 1 : 0) - (keys.l ? 1 : 0); vy = (keys.d ? 1 : 0) - (keys.u ? 1 : 0); target = null; pending = null; path = []; camRel = true; navStop(); }
    else if (target) {
      var tx = target.x - P.x, ty = target.y - P.y, dist = Math.sqrt(tx * tx + ty * ty);
      // The centre of a parked car is solid. Finish at boarding distance.
      if (nav && nav.vehicle && pending === navArrive && G.R3 && !G.R3.farVehicle()) {
        target = null; path = []; pending = null; navArrive();
      } else if (pending && near && near.label === pendingLabel) {
        target = null; path = []; var p0 = pending; pending = null; p0();
      } else if (dist < 8) {
        if (path.length) { target = path.shift(); tx = target.x - P.x; ty = target.y - P.y; dist = Math.sqrt(tx * tx + ty * ty) || 1; vx = tx / dist; vy = ty / dist; }
        else { target = null; if (pending) { var p = pending; pending = null; p(); } }
      } else { vx = tx / dist; vy = ty / dist; }
    }
    // bản 3D: cần điều khiển / phím đi theo hướng camera đang nhìn (đẩy lên là đi về phía trước màn hình)
    if (camRel && mode3d && G.W3D.yaw) { var ya = G.W3D.yaw(); if (ya) { var cya = Math.cos(ya), sya = Math.sin(ya), rvx = vx * cya + vy * sya; vy = -vx * sya + vy * cya; vx = rvx; } }
    var len = Math.sqrt(vx * vx + vy * vy);
    P.moving = len > 0.01;
    strideTime = P.moving && mode3d && bikeK === 1 ? Math.min(0.15, strideTime + dt) : 0;
    if (P.moving) {
      dustT -= dt; if (dustT <= 0) { dustT = 0.22; fx.push({ k: 'dust', x: P.x + (Math.random() - 0.5) * 14, y: P.y + 2, t: 0, life: 0.5 }); }
      vx /= Math.max(1, len); vy /= Math.max(1, len);
      var step = SPEED * bikeK * dt / (mode3d && G.W3D.mapK ? G.W3D.mapK() : 1);   // 3D thật: bản đồ phóng to, đi chậm lại theo px để nhịp bước như cũ
      // Khởi bước nhẹ, vẫn dừng đúng chỗ khi buông phím hay chạm vật cản.
      if (strideTime) step *= 1 - 0.68 * Math.pow(1 - strideTime / 0.15, 2);
      if (target && step > dist) step = dist;   // không vượt quá điểm đích
      var ox = P.x, oy = P.y;
      var moved = slideMove(vx, vy, step);
      var prog = Math.abs(P.x - ox) + Math.abs(P.y - oy);
      if (target) {
        // đi chậm hẳn hoặc đứng im quá lâu: tìm đường lại, vẫn kẹt thì dừng
        if (prog < step * 0.25) stuckT += dt; else stuckT = Math.max(0, stuckT - dt);
        if (stuckT > 0.35) {
          stuckT = 0;
          var fin = finalT || target, pa = pending, pl = pendingLabel;
          if (replans < 2) { replans++; var rp = replans; goTo(fin.x, fin.y, pa, pl); replans = rp; }
          else { target = null; path = []; if (pending && near) { var q = pending; pending = null; q(); } else pending = null; }
        }
      }
      if (!moved) { P.moving = false; strideTime = 0; }
      if (mode3d) checkCross();
      if (mode3d && camRel) countryPush(vx, vy);
      // hướng nhìn có độ trễ: đi chéo gần 45° thì giữ hướng cũ, không nhấp nháy giữa hai hình
      var ax = Math.abs(vx), ay = Math.abs(vy), horiz = P.dir === 'left' || P.dir === 'right';
      if (horiz ? ay > ax * 1.3 : ax > ay * 1.3) horiz = !horiz;
      if (horiz) P.dir = vx < 0 ? 'left' : 'right'; else P.dir = vy < 0 ? 'up' : 'down';
      P.t += dt;
      stepSfx();
    }
    // Kai đi theo dấu chân người chơi (cách ~70 px trên đường đi), nên không xuyên qua cây, nhà như đi thẳng
    updateSeat(dt);
    if (!G.KAI_FOLLOW) K.moving = false;
    else if (seat) { K.moving = false; K.dir = 'up'; } else kaiFollow(dt);

    countryTick(dt);
    // chỗ tương tác gần nhất → nút hành động
    if(posing&&(P.moving||jumpTime))endPose();
    if(bedside&&(P.moving||jumpTime))getUp();
    if(drill)tickCourt(dt);
    if(reading&&(P.moving||jumpTime))reading=false;
    if(lunchTime){
      if(P.moving||jumpTime)lunchTime=0;
      else if((lunchTime+=dt)>=6){lunchTime=0;G.finishLunch();}
    }
    if(onSofa&&(P.moving||jumpTime||Math.hypot(P.x-391,P.y-564)>28))onSofa=false;
    nearUpdate();
    if (mode3d) { updatePeople(dt); updateFx(dt); if (fade > 0) fade = Math.max(0, fade - dt * 3); return; }
    cameraUpdate(dt);
  }
  /* ---------- đồng cỏ ngoài phố (bản 3D): chỉ để ngắm cảnh. Lần đầu ra đồng cỏ Kai / Tiểu Long nhắc việc học ở trong phố;
     đẩy cần tới mép đi được (vòng cảnh xa) thì nhắc quay về, mỗi câu kèm một câu tiếng Anh / tiếng Trung ngắn ---------- */
  var outNow = 0, outHinted = false, edgeT = 0;
  function countryTick(dt) {
    var o = mode3d && G.WORLD3D && G.WORLD3D[sceneId];
    outNow = o && G.countryOut ? G.countryOut(P.x + o.ox, P.y + o.oy) : 0;
    if (edgeT > 0) edgeT -= dt;
    if (outNow > 260 && !outHinted && !riding) {
      outHinted = true;
      G.kaiSay(G.buddy && G.buddy() === 'long' ? '风景真美！Fēngjǐng zhēn měi! Phong cảnh đẹp quá. Ngoài này chỉ để ngắm cảnh, việc học ở trong phố nhé.'
        : '"What a view!" Cảnh đẹp quá! Ngoài này chỉ để ngắm cảnh, việc học ở trong phố nhé.');
    }
  }
  function countryPush(vx, vy) {
    var o = G.WORLD3D && G.WORLD3D[sceneId];
    if (!o || outNow <= 0 || edgeT > 0 || !G.countryEdge || G.countryEdge(P.x + o.ox + vx * 50, P.y + o.oy + vy * 50) >= 0) return;
    edgeT = 25;
    var C = G.country && G.country(), hill = !!(C && C.far.length), zh = G.buddy && G.buddy() === 'long';
    G.kaiSay(zh ? (hill ? '前面是山。Qiánmiàn shì shān. Phía trước là núi rồi, mình quay về phố học tiếp nhé!' : '前面有雾。Qiánmiàn yǒu wù. Phía trước toàn sương mù, mình quay về phố học tiếp nhé!')
      : (hill ? '"We can\'t climb the mountains." Không leo núi được đâu, mình quay về phố học tiếp nhé!' : '"It\'s too foggy." Phía trước toàn sương mù, mình quay về phố học tiếp nhé!'));
  }
  G.countryNow = function () { return outNow; };
  G.sceneNow = function () { return sceneId; };   // nhạc nền chọn bài theo nơi (music.js)

  /* ---------- bước chân: 2,2 bước/giây theo nhịp đi; mặt đất lấy theo màu bản đồ dưới chân (xanh = cỏ, còn lại = đá),
     trên cầu qua sông = gỗ, trong nhà = sàn gỗ ---------- */
  var stepN = -1, BGS = {};
  function bgSample(bg) {
    if (BGS[bg] !== undefined) return BGS[bg];
    var a = G.asset && G.asset(bg); if (!a || !a.ok) return null;
    try {
      var c = document.createElement('canvas'); c.width = 192; c.height = 128; var x = c.getContext('2d');
      x.drawImage(a.img, 0, 0, 192, 128); BGS[bg] = { w: 192, h: 128, d: x.getImageData(0, 0, 192, 128).data };
    } catch (e) { BGS[bg] = null; }
    return BGS[bg];
  }
  function riverChan(y) {
    var c = G.RIVER.ch, i = Math.max(0, Math.min(c.length - 2, Math.floor((y - c[0][0]) / (c[1][0] - c[0][0]))));
    var a = c[i], b = c[i + 1], k = Math.max(0, Math.min(1, (y - a[0]) / (b[0] - a[0])));
    return [a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k];
  }
  function surfaceAt(x, y) {
    if (scene.kind !== 'city') return 'wood';
    if (x < 0 || y < 0 || x >= scene.w || y >= scene.h) return 'grass';   // đồng cỏ ngoài tờ bản đồ
    if (G.RIVER && sceneId === G.RIVER.id) {
      for (var i = 0; i < G.RIVER.bridges.length; i++) {
        var br = G.RIVER.bridges[i];
        if (y > br[0] - 8 && y < br[1] + 8) { var ch = riverChan(y); if (x > ch[0] - 26 && x < ch[1] + 26) return 'wood'; }
      }
    }
    if(indoor3) return scene.kind === 'hall' ? 'stone' : 'wood';
    var m = bgSample(scene.bg); if (!m) return 'stone';
    var px = clamp(Math.floor(x / scene.w * m.w), 0, m.w - 1), py = clamp(Math.floor(y / scene.h * m.h), 0, m.h - 1), j = (py * m.w + px) * 4;
    var r = m.d[j], g = m.d[j + 1], b2 = m.d[j + 2];
    return g > r + 6 && g > b2 + 6 ? 'grass' : 'stone';
  }
  function stepSfx() {
    var sn = Math.floor(P.t * 7 / Math.PI);
    if (sn === stepN) return;
    stepN = sn;
    if (G.footstep && !seatAnim && !riding) G.footstep(surfaceAt(P.x, P.y), scene.kind === 'city' ? 0.3 : 0.24);
  }
  /* ---------- tiếng nền theo khu, giờ và thời tiết (5 lần mỗi giây) ----------
     ngoài phố: chim buổi sáng, phố ban ngày, dế ban đêm, gió khi mây đen kéo tới, mưa nhỏ / mưa to, sông chảy khi lại gần,
     sân trường giờ học; trong nhà: lớp học, quán cà phê, chợ, tiếng mưa vọng vào nhỏ */
  var AMBK = ['birds', 'city', 'crickets', 'wind', 'rain', 'rainHeavy', 'river', 'classroom', 'cafe', 'market', 'playground', 'crowd'], ambT = 0, ambV = {};
  function riverNear() {
    if (!G.RIVER || !G.WORLD3D || !G.WORLD3D[sceneId] || !G.WORLD3D[G.RIVER.id]) return sceneId === (G.RIVER && G.RIVER.id) ? 0.6 : 0;
    var a = G.WORLD3D[sceneId], r = G.WORLD3D[G.RIVER.id], x = a.ox + P.x - r.ox, y = a.oy + P.y - r.oy;
    var yy = clamp(y, 0, 1024), ch = riverChan(yy), dx = x < ch[0] ? ch[0] - x : x > ch[1] ? x - ch[1] : 0, dy = Math.abs(y - yy);
    var d = Math.sqrt(dx * dx + dy * dy), k = clamp(1 - d / 620, 0, 1);
    return k * k;
  }
  function waterfrontSound(){
    var base=mode3d&&G.WORLD3D[sceneId],street=base&&G.country().schoolStreet;
    if(!street)return;
    var x=(P.x+base.ox-street.edge)*street.dir,z=P.y+base.oy-street.y;
    if(x<0||z<190)return;
    var lake=clamp(1-(Math.hypot((x-480)/260,(z-660)/190)-1)*.94,0,1);
    var sea=clamp(1-(Math.hypot((x-3270)/2060,(z-1210)/808)-1)*4.7,0,1);
    var pulse=.5+.5*Math.sin(performance.now()*.00157);
    ambV.river=Math.max(ambV.river,lake*.31,sea*(.36+.22*pulse));
    ambV.wind=Math.max(ambV.wind,sea*(.18+.08*pulse));
    ambV.city*=1-Math.max(lake,sea);
    ambV.playground*=1-Math.max(lake,sea);
    ambV.birds*=1-.72*sea;
  }
  function ambience(dt) {
    if (!G.ambSet) return;
    ambT -= dt; if (ambT > 0) return; ambT = 0.2;
    var i, pn = document.getElementById('panel'), rd = document.getElementById('ride');
    for (i = 0; i < AMBK.length; i++) ambV[AMBK[i]] = 0;
    var quiet = document.hidden || (G.S.caiDat && G.S.caiDat.amThanh === false) || (pn && /\bopen\b/.test(pn.className)) ||
      (rd && rd.innerHTML && rd.style.display !== 'none' && rd.getClientRects().length) || G._placementOpen;
    if (!quiet) {
      var hr = hourFrac(), w = G.wxNow(), rain = w.rain;
      var light = rain > 0 ? Math.min(1, rain * 2.5) : 0, heavy = Math.max(0, (rain - 0.5) * 2);
      if (scene.kind === 'city') {
        var morning = hr >= 5 && hr < 10 ? 1 : hr >= 10 && hr < 17 ? 0.45 : hr >= 17 && hr < 18.6 ? 0.55 : 0;
        ambV.birds = 0.55 * morning * (1 - Math.min(1, w.gather * 1.4 + rain));
        ambV.crickets = (hr >= 19 || hr < 4.8 ? 0.5 : hr >= 18.6 ? 0.25 : 0) * (1 - rain);
        var busy = scene.busy !== undefined ? scene.busy : sceneId === 'city_en' || sceneId === 'street_en' ? 1 : sceneId === 'campus_en' ? 0.45 : 0.25;
        ambV.city = hr >= 6.5 && hr < 21.5 ? 0.42 * busy * (1 - rain * 0.5) : 0;
        ambV.wind = 0.55 * Math.min(1, w.gather * 1.2 + rain * 0.45 + (w.kind === 'cloudy' ? 0.12 : 0));
        ambV.rain = 0.5 * light * (1 - heavy * 0.6); ambV.rainHeavy = 0.55 * heavy;
        ambV.river = 0.65 * riverNear();
        // người đi đường, người dân quanh mình nói chuyện rì rầm (bản 3D đếm người trong 9 m, G.R3.crowd); mưa thì vãn người
        var crowd = G.R3 && G.R3.crowd ? G.R3.crowd() : 0;
        ambV.crowd = hr >= 7 && hr < 21 ? Math.min(0.3, crowd * 0.06) * (1 - rain * 0.6) : 0;
        ambV.playground = sceneId === 'campus_en' && hr >= 7 && hr < 17 && rain < 0.1 ? 0.22 : 0;
        if (scene.amb) for (var ak in scene.amb) if (scene.amb.hasOwnProperty(ak) && (ak !== 'playground' || (hr >= 7 && hr < 17 && rain < 0.1))) ambV[ak] = Math.max(ambV[ak] || 0, scene.amb[ak]);
        if (outNow > 0) {   // ra đồng cỏ: tiếng phố, chợ, kênh nhỏ dần theo đường đi; chim, gió đồng rõ hơn
          var away = clamp(1 - outNow / 900, 0, 1), FADEK = ['city', 'river', 'playground', 'market', 'cafe', 'crowd'];
          for (i = 0; i < FADEK.length; i++) ambV[FADEK[i]] = (ambV[FADEK[i]] || 0) * away;
          ambV.birds = Math.max(ambV.birds, 0.32 * (1 - away) * (hr >= 5 && hr < 18.6 ? 1 : 0) * (1 - Math.min(1, rain * 2)));
          ambV.wind = Math.max(ambV.wind, 0.16 * (1 - away));
        }
        waterfrontSound();
      } else {
        var clock=G.schoolClock(performance.now()),lunch=clock.t>=38&&clock.t<73;
        var occupied=clock.t<120||clock.t>=190;
        ambV.rain = 0.12 * light; ambV.rainHeavy = 0.1 * heavy;   // trong nhà nghe mưa vọng vào
        if(scene.venue==='canteen')ambV.cafe=lunch ? .38:occupied ? .12:.035;
        else if(scene.venue==='shop')ambV.market=occupied ? .19:.06;
        else if(scene.venue==='work')ambV.cafe=occupied ? .17:.05;
        else if(scene.venue==='library')ambV.classroom=occupied ? .055:0;
        else if(scene.venue==='court')ambV.playground=occupied ? .24:.04;
        else if(scene.venue==='gala')ambV.classroom=posing ? .06:.16;
        else if(scene.venue==='dorm'||scene.venue==='flat'){
          if(clock.hour>=19||clock.hour<5)ambV.crickets=.11*(1-rain);
          else if(clock.hour<10)ambV.birds=.16*(1-rain);
        }
        else if (scene.kind === 'classroom') ambV.classroom = seat ? .12:.19;
        else if (scene.kind === 'hall') ambV.classroom = lunch ? .22 : occupied ? .1 : .025;
        else if (sceneId === 'cafe_en') ambV.cafe = 0.45;
        else if (sceneId === 'market_en') ambV.market = 0.45;
      }
    }
    var volume=(G.mixLevel?G.mixLevel('ambience'):1)*(G.voiceBusy&&G.voiceBusy() ? .24:1);
    for(i=0;i<AMBK.length;i++){
      ambV[AMBK[i]]*=volume;
      G.ambSet(AMBK[i],ambV[AMBK[i]]);
    }
  }
  G.ambNow = function () { return ambV; };
  function kaiFollow(dt) {
    if (!trail.length || Math.abs(P.x - trail[trail.length - 1].x) + Math.abs(P.y - trail[trail.length - 1].y) > 8) { trail.push({ x: P.x, y: P.y }); if (trail.length > 120) trail.shift(); }
    var lenAhead = 0, ti;
    for (ti = trail.length - 1; ti > 0; ti--) lenAhead += Math.abs(trail[ti].x - trail[ti - 1].x) + Math.abs(trail[ti].y - trail[ti - 1].y);
    var kgo = null;
    while (trail.length > 1 && lenAhead > 70) {   // điểm dấu chân cũ nhất còn xa người chơi hơn 70 px: Kai đi tới đó
      var t0 = trail[0], dk = Math.sqrt((t0.x - K.x) * (t0.x - K.x) + (t0.y - K.y) * (t0.y - K.y));
      if (dk < 4) { lenAhead -= Math.abs(trail[1].x - t0.x) + Math.abs(trail[1].y - t0.y); trail.shift(); continue; }
      kgo = t0; break;
    }
    var kd = Math.sqrt((P.x - K.x) * (P.x - K.x) + (P.y - K.y) * (P.y - K.y));
    if (kd > 420 && !riding) { K.x = P.x - 50; K.y = P.y + 30; trail = [{ x: K.x, y: K.y }, { x: P.x, y: P.y }]; kgo = null; }   // bị bỏ quá xa (đổi cảnh, dịch chỗ): đứng lại cạnh người chơi
    K.moving = !!kgo;
    if (kgo) {
      var kx = kgo.x - K.x, ky = kgo.y - K.y, kl = Math.sqrt(kx * kx + ky * ky) || 1, ks = Math.min(kl, SPEED * bikeK * dt * (lenAhead > 160 ? 1.3 : 1));
      K.x += kx / kl * ks; K.y += ky / kl * ks; K.t = (K.t || 0) + dt;
      if (Math.abs(kx) > 1 || Math.abs(ky) > 1) K.dir = Math.abs(kx) > Math.abs(ky) * 0.8 ? (kx < 0 ? 'left' : 'right') : (ky < 0 ? 'up' : 'down');
    } else if (kd > 4) {   // đứng yên: quay về phía người chơi
      var fx0 = P.x - K.x, fy0 = P.y - K.y; K.dir = Math.abs(fx0) > Math.abs(fy0) * 0.8 ? (fx0 < 0 ? 'left' : 'right') : (fy0 < 0 ? 'up' : 'down');
    }
  }
  function nearUpdate() {
    var ts = triggers(), best = null, bd = 1e9;
    for (var i = 0; i < ts.length; i++) { var dx = ts[i].x - P.x, dy = ts[i].y - P.y, d = Math.sqrt(dx * dx + dy * dy); if (d < ts[i].r && d < bd) { bd = d; best = ts[i]; } }
    if (riding) best = null;   // đang ngồi xe đưa đón: không hiện nút
    if (best !== near) { near = best; G.showAction(near); }
  }
  function cameraUpdate(dt) {
    // camera: phóng đủ để ảnh nền phủ kín màn hình
    zoom = Math.max(baseZoom, W / scene.w, H / scene.h);
    var vw = W / zoom, vh = H / zoom;
    var cx = clamp(P.x - vw / 2, 0, Math.max(0, scene.w - vw)) - (vw > scene.w ? (vw - scene.w) / 2 : 0);
    // chừa chỗ cho thanh trên + thanh nhiệm vụ: mép trên bản đồ hiện ngay dưới hai thanh này
    var topUI = 128 / zoom;
    var cy = clamp(P.y - vh / 2, -topUI, Math.max(-topUI, scene.h - vh)) - (vh > scene.h + topUI ? (vh - scene.h - topUI) / 2 : 0);
    // camera đi theo mượt (trễ nhẹ), vào cảnh mới thì đặt ngay
    if (camSnap) { cam.x = cx; cam.y = cy; camSnap = false; }
    else { var kf = Math.min(1, dt * 7); cam.x += (cx - cam.x) * kf; cam.y += (cy - cam.y) * kf; }
    updateTown(dt); updatePeople(dt); updateFx(dt);
    if (fade > 0) fade = Math.max(0, fade - dt * 3);
  }

  var detour = 0, stuckFree = 0, stuckT = 0, path = [], replans = 0;
  function tryMove(dx, dy, step) {
    var nx = P.x + dx * step, ny = P.y + dy * step;
    if(mode3d&&G.W3D.trafficClear){
      var district=G.WORLD3D[sceneId];
      if(district&&!G.W3D.trafficClear(district.ox+P.x,district.oy+P.y,district.ox+nx,district.oy+ny))return false;
    }
    if(mode3d&&bikeK>1&&G.R3&&G.R3.driveClear){
      if(district&&!G.R3.driveClear(district.ox+nx,district.oy+ny,nx-P.x,ny-P.y))return false;
    }
    if (!blocked(nx, ny)) { P.x = nx; P.y = ny; return true; }
    return false;
  }
  /* đi theo hướng (dx,dy); chạm tường thì trượt dọc tường thay vì đứng khựng */
  var slideSide = 0;   // bên đang lách vòng qua vật nhỏ (1 / -1), giữ nguyên tới khi đi thẳng được để không lắc qua lắc lại
  function slideMove(dx, dy, step) {
    if (tryMove(dx, dy, step)) { slideSide = 0; return true; }
    if (Math.abs(dx) > 0.2 && tryMove(dx > 0 ? 1 : -1, 0, step * Math.abs(dx))) return true;
    if (Math.abs(dy) > 0.2 && tryMove(0, dy > 0 ? 1 : -1, step * Math.abs(dy))) return true;
    var a = [0.5, -0.5, 0.9, -0.9];
    for (var i = 0; i < a.length; i++) {
      var c = Math.cos(a[i]), sn = Math.sin(a[i]);
      if (tryMove(dx * c - dy * sn, dx * sn + dy * c, step * 0.8)) return true;
    }
    /* vật nhỏ hình bầu dục chặn ngay trước mặt (bãi xe đạp, người dân, cột đèn): mặt trước gần phẳng nên lách 51° chưa đủ, xe đạp đứng khựng
       (lỗi 18/12/2026 ở Khu mới). Dò hai bên: chỗ chếch lên trước 30 px, sang ngang 64 px còn trống thì lách hẳn sang đó; tường nhà dài thì
       hai bên đều chặn nên vẫn đứng lại như cũ */
    var sides = slideSide ? [slideSide, -slideSide] : [1, -1];
    for (var k = 0; k < 2; k++) {
      var sd = sides[k], qx = -dy * sd, qy = dx * sd;
      if (blocked(P.x + dx * 30 + qx * 64, P.y + dy * 30 + qy * 64)) continue;
      if (tryMove(qx * 0.94 + dx * 0.34, qy * 0.94 + dy * 0.34, step * 0.7) || tryMove(qx, qy, step * 0.6)) { slideSide = sd; return true; }
    }
    return false;
  }

  /* ---------- lớp học: ghế rời, kéo ghế ra rồi ngồi xuống, đẩy ghế vào; bạn cùng lớp ngồi học (hình đặt vẽ) ----------
     G.SEATS[cảnh]: list ghế { x, y: chân ghế, c: 'w' gỗ / 'g' xanh, k: cỡ }, me: ghế người chơi, kai: ghế Kai, stand: chỗ đứng ở lối đi,
     mates: bạn cùng lớp { i: ghế, n: tên hình student_<n>_sit / _hand }. Người ngồi vẽ trước, ghế vẽ sau nên lưng ghế che hông. */
  var seatHint = false, seatAnim = null, seatedNow = false, kaiSeated = false, chairOff = 0, handT = 4, handWho = -1, handLeft = 0;
  var PULL = 43, CH = 72;   // ghế kéo ra (px về phía người xem), chiều cao ghế
  function seatsHere() { return (G.SEATS && G.SEATS[sceneId]) || null; }
  function hasImg(n) { return !!(G.ASSET_REV && G.ASSET_REV[n]); }
  function easeIO(t) { t = t < 0 ? 0 : t > 1 ? 1 : t; return t * t * (3 - 2 * t); }
  function sitDown(cb) {
    var S = seatsHere();
    if (!S) { cb(); return; }
    if (seatAnim) return;
    if (seat) { cb(); return; }
    goTo(S.stand.x, S.stand.y, function () {
      seat = S.list[S.me]; target = null; path = [];
      seatAnim = { kind: 'sit', t: 0, cb: cb, x0: P.x, y0: P.y };
      if (G.sfxFile) G.sfxFile('sfx_chair_pull', 0.5);
    }, '__ghe');
  }
  G.seated = function () { return !!seat; };
  G.standUp = function () {
    if (!seat || seatAnim) return;
    seatAnim = { kind: 'stand', t: 0 };
    if (G.sfxFile) G.sfxFile('sfx_chair_pull', 0.5);
  };
  /* kéo ghế: ghế trượt ra → bước vào chỗ → ngồi → đẩy ghế vào (đứng dậy thì ngược lại) */
  function updateSeat(dt) {
    var S = seatsHere();
    handT -= dt;   // bạn cùng lớp thỉnh thoảng giơ tay phát biểu
    if (handLeft > 0) { handLeft -= dt; if (handLeft <= 0) handWho = -1; }
    if (S && S.mates && handT <= 0) { handT = 6 + Math.random() * 8; var mi = Math.floor(Math.random() * S.mates.length); if (indoor3 || hasImg('student_' + S.mates[mi].n + '_hand.png')) { handWho = mi; handLeft = 2.2; } }
    if (!seatAnim || !S) return;
    var A = seatAnim, me = S.list[S.me], sx = me.x, sy = me.y;
    A.t += dt; target = null; path = [];
    if (A.kind === 'sit') {
      if (A.t < 0.35) { chairOff = PULL * easeIO(A.t / 0.35); P.moving = false; P.dir = sx < P.x ? 'left' : 'right'; }
      else if (A.t < 0.8) {   // bước vào chỗ trước ghế
        chairOff = PULL; var k = easeIO((A.t - 0.35) / 0.45);
        P.x = A.x0 + (sx - A.x0) * k; P.y = A.y0 + (sy + PULL + 4 - A.y0) * k; P.moving = true; P.t += dt;
      } else {
        if (!seatedNow) { seatedNow = true; P.x = sx; P.y = sy + 1; P.dir = 'up'; P.moving = false; if (G.sfxFile) { G.sfxFile('sfx_chair_sit', 0.55); setTimeout(function () { G.sfxFile('sfx_chair_push', 0.4); }, 120); } }
        chairOff = PULL * (1 - easeIO((A.t - 0.8) / 0.35));
        if (A.t >= 1.15) {
          chairOff = 0; seatAnim = null;
          if (G.KAI_FOLLOW && S.kai !== undefined && G.S.nhanVat !== 'kai' && hasImg('kai_sit.png')) kaiSeated = true;   // Kai ngồi cùng bàn
          if (!seatHint) { seatHint = true; G.kaiSay('Ngồi vào chỗ rồi, bắt đầu học thôi! Muốn đứng dậy thì kéo cần điều khiển.'); }
          if (A.cb) setTimeout(A.cb, 250);
        }
      }
    } else {
      if (A.t < 0.3) { chairOff = PULL * easeIO(A.t / 0.3); kaiSeated = false; K.x = S.stand.x - 40; K.y = S.stand.y + 6; K.dir = 'up'; trail = [{ x: K.x, y: K.y }]; }
      else if (A.t < 0.7) {
        if (seatedNow) { seatedNow = false; P.x = sx; P.y = sy + PULL + 4; }
        chairOff = PULL; var k2 = easeIO((A.t - 0.3) / 0.4);
        P.x = sx + (S.stand.x - sx) * k2; P.y = sy + PULL + 4 + (S.stand.y - sy - PULL - 4) * k2; P.moving = true; P.t += dt; P.dir = S.stand.x > sx ? 'right' : 'left';
      } else {
        if (!A.pushed) { A.pushed = true; if (G.sfxFile) G.sfxFile('sfx_chair_push', 0.4); }
        P.moving = false; chairOff = PULL * (1 - easeIO((A.t - 0.7) / 0.3));
        if (A.t >= 1) { chairOff = 0; seatAnim = null; seat = null; trail = [{ x: K.x, y: K.y }, { x: P.x, y: P.y }]; }
      }
    }
  }
  /* một chỗ ngồi: người (nếu có) rồi tới ghế */
  function imgWH(n) { var a = G.asset(n); return a.ok ? { w: a.img.naturalWidth || a.img.width, h: a.img.naturalHeight || a.img.height } : null; }
  function drawSitImg(n, x, seatY, H) { var d = imgWH(n); if (!d) return; var w = H * d.w / d.h; G.drawAsset(ctx, n, x - w / 2, seatY + 6 - H, w, H); }
  var human3;
  function drawSeatItem(o) {
    var S = seatsHere(), s = o.s, k = s.k || 1, off = s === (S && S.list[S.me]) ? chairOff : 0;
    var ch = CH * k, foot = s.y + off, seatY = foot - ch * 0.4, who = o.who;
    if (human3) {
      if (who === 'me' && seatedNow) human3(ctx, 'me', s.x, seatY, 133 * k, 'up', false, true);
      else if (who === 'kai' && kaiSeated) human3(ctx, 'kai', s.x, seatY, 112 * k, 'up', false, true);
      else if (o.mate) human3(ctx, 'mate' + o.mi, s.x, seatY, 128 * k, 'up', false, true, o.mi);
    } else if (who === 'me' && seatedNow) {
      var w0 = G.S.nhanVat || 'han', base = w0 === 'kai' ? 'kai' : 'player_' + w0;
      if (w0 !== 'custom' && hasImg(base + '_sit.png')) drawSitImg(base + '_sit.png', s.x, seatY, (w0 === 'kai' ? 100 : 112) * k);
      else {   // chưa có hình ngồi riêng: hình đứng nhìn sau, lưng ghế che phần dưới
        ctx.save(); ctx.beginPath(); ctx.rect(s.x - 90, seatY - 200, 180, 200 + 4); ctx.clip();
        if (w0 === 'custom' && G.S.avatar) G.drawAvatar(ctx, G.S.avatar, s.x, seatY + 22 * k, 104 * k, 'up', 0, false);
        else G.walkSprite(ctx, base, s.x, seatY + 24 * k, (w0 === 'kai' ? 100 : 116) * k, 'up', 0, false);
        ctx.restore();
      }
    } else if (who === 'kai' && kaiSeated) drawSitImg('kai_sit.png', s.x, seatY, 100 * k);
    else if (o.mate) drawSitImg('student_' + o.mate.n + (o.mi === handWho ? '_hand' : '_sit') + '.png', s.x, seatY, (o.mi === handWho ? 128 : 104) * k);
    var cn = s.c === 'g' ? 'chair_green_back.png' : 'chair_wood_back.png', d = imgWH(cn);
    if (d) G.drawAsset(ctx, cn, s.x - ch * d.w / d.h / 2, foot - ch, ch * d.w / d.h, ch);
  }
  function seatItems(items) {
    var S = seatsHere(); if (!S) return;
    for (var i = 0; i < S.list.length; i++) {
      var o = { s: S.list[i], who: i === S.me ? 'me' : i === S.kai ? 'kai' : null, mate: null, mi: -1 };
      if (S.mates) for (var m = 0; m < S.mates.length; m++) if (S.mates[m].i === i && hasImg('student_' + S.mates[m].n + '_sit.png')) { o.mate = S.mates[m]; o.mi = m; }
      items.push({ y: S.list[i].y + (i === S.me ? chairOff : 0), draw: drawSeatItem, o: o });
    }
  }

  /* ---------- bản đồ 3D: đi qua chỗ nối sang khu bên cạnh (không chuyển màn, không tối màn hình) ---------- */
  function checkCross() {
    if (P.x >= 0 && P.x < scene.w && P.y >= 0 && P.y < scene.h) return;
    var a = G.WORLD3D[sceneId], gx = P.x + a.ox, gy = P.y + a.oy;
    for (var id in G.WORLD3D) {
      if (id === sceneId || !G.WORLD3D.hasOwnProperty(id) || !G.SCENES[id]) continue;
      var b = G.WORLD3D[id], s = G.SCENES[id];
      if (gx >= b.ox && gx < b.ox + s.w && gy >= b.oy && gy < b.oy + s.h) { crossTo(id); return; }
    }
  }
  function crossTo(id) {
    var a = G.WORLD3D[sceneId], b = G.WORLD3D[id], dx = a.ox - b.ox, dy = a.oy - b.oy, seen = [];
    function mv(o) { if (o && seen.indexOf(o) < 0) { seen.push(o); o.x += dx; o.y += dy; } }
    mv(P); mv(K); trail.forEach(mv); mv(target); path.forEach(mv); mv(finalT);
    scene = G.SCENES[id]; sceneId = id; mask = maskOf(scene); near = null;
    G.S.viTri = { canh: id, x: Math.round(P.x), y: Math.round(P.y) }; G.save();
    fx = []; makePuddles(); weatherHint(); hudT = 0; hudWeather();
    if (questWalk && target && !riding) { updateQuest(); G.goQuest(); }   // đang đi theo nhiệm vụ: sang khu mới thì chỉ tiếp tới đích
    else if (nav && !riding) navGo();   // đang tự đi tới nơi chọn trên bản đồ: sang khu mới thì tìm đường tiếp
  }
  /* ---------- xe đưa đón học sinh (G.SHUTTLE ở world.js): bản 3D chạy trên đường, bản 2D chuyển cảnh nhanh ---------- */
  function startShuttle(kind) {
    var rt = G.SHUTTLE && G.SHUTTLE[kind]; if (!rt) return;
    var toSchool = kind === 'school';
    function arrive() {
      var e = rt.end, WD = G.WORLD3D, id = e.scene;
      if (mode3d && WD[id] && WD[sceneId] && id !== sceneId) {
        var a = WD[sceneId], b = WD[id]; P.x = e.x + b.ox - a.ox; P.y = e.y + b.oy - a.oy; crossTo(id);
      }
      if (mode3d && id === sceneId) { P.x = e.x; P.y = e.y; }
      else if (!mode3d) G.enterScene(id, { x: e.x, y: e.y, dir: 'down' });
      P.dir = 'down'; K.x = P.x - 50; K.y = P.y + 30; trail = [{ x: K.x, y: K.y }]; riding = false;
      if (rt.enter) { var bb = bld(rt.enter); if (bb) { useBuilding(bb); return; } }
      G.kaiSay(toSchool ? 'Tới trường rồi!' : 'Về tới khu phố Maple rồi. Nghỉ ngơi thôi!');
    }
    if (mode3d && G.W3D.shuttle(rt.pts, rt.stop, function () { riding = 'go'; G.kaiSay(toSchool ? 'Lên xe rồi! Ngắm thành phố trên đường tới trường nhé.' : 'Lên xe về nhà thôi!'); }, arrive)) {
      riding = 'wait'; target = null; path = []; pending = null; questWalk = false;
      G.sfx('door'); G.kaiSay('Xe đưa đón học sinh đang tới, chờ một chút nhé!');
      return;
    }
    G.sfx('door'); arrive();
  }
  function rideFollow() {
    var sp = G.W3D.shuttlePos(); if (!sp) return;
    var a = G.WORLD3D[sceneId]; P.x = sp.x - a.ox; P.y = sp.y - a.oy; P.moving = false;
    checkCross(); K.x = P.x; K.y = P.y; trail = [{ x: K.x, y: K.y }];
  }

  /* ---------- tìm đường A* trên lưới ô 20 đơn vị ---------- */
  var CELL = 20;
  function freeAt(x, y) { return !blocked(x, y); }
  function nearestFree(x, y) {
    if (freeAt(x, y)) return { x: x, y: y };
    for (var r = CELL / 2; r < 400; r += CELL / 2) {
      for (var k = 0; k < 16; k++) {
        var a = k * Math.PI / 8, qx = x + Math.cos(a) * r, qy = y + Math.sin(a) * r;
        if (freeAt(qx, qy)) return { x: qx, y: qy };
      }
    }
    return null;
  }
  function lineFree(x0, y0, x1, y1) {
    var dx = x1 - x0, dy = y1 - y0, d = Math.sqrt(dx * dx + dy * dy), n = Math.ceil(d / 8);
    for (var i = 1; i <= n; i++) if (blocked(x0 + dx * i / n, y0 + dy * i / n)) return false;
    return true;
  }
  function findPath(sx, sy, gx, gy) {
    if (lineFree(sx, sy, gx, gy)) return [{ x: gx, y: gy }];
    // bản đồ 3D: đích ở khu bên cạnh thì lưới tìm đường phủ cả khu đó
    var X0 = 0, Y0 = 0, X1 = scene.w, Y1 = scene.h;
    if (mode3d && (gx < 0 || gx > scene.w || gy < 0 || gy > scene.h || sx < 0 || sx > scene.w || sy < 0 || sy > scene.h)) {
      X0 = Math.min(0, sx, gx) - 200; X1 = Math.max(scene.w, sx, gx) + 200; Y0 = Math.min(0, sy, gy) - 200; Y1 = Math.max(scene.h, sy, gy) + 200;
    }
    var cols = Math.ceil((X1 - X0) / CELL), rows = Math.ceil((Y1 - Y0) / CELL), N = cols * rows;
    var free = {}, g = {}, came = {}, closed = {};
    function ok(i) { if (free[i] === undefined) free[i] = freeAt(cx(i), cy(i)); return free[i]; }
    function cx(i) { return X0 + (i % cols) * CELL + CELL / 2; }
    function cy(i) { return Y0 + Math.floor(i / cols) * CELL + CELL / 2; }
    function idx(x, y) { return clamp(Math.floor((y - Y0) / CELL), 0, rows - 1) * cols + clamp(Math.floor((x - X0) / CELL), 0, cols - 1); }
    var st = idx(sx, sy), go = idx(gx, gy);
    if (!ok(go)) { var nf = nearestFree(gx, gy); if (nf) { gx = nf.x; gy = nf.y; go = idx(gx, gy); } }   // vẫn kẹt thì A* tự chọn chỗ gần nhất đi được
    function h(i) { var ax = Math.abs(cx(i) - gx), ay = Math.abs(cy(i) - gy); return Math.max(ax, ay) + 0.414 * Math.min(ax, ay); }
    // hàng đợi ưu tiên (đống nhị phân)
    var heap = [], fv = {};
    function push(i) { heap.push(i); var c = heap.length - 1; while (c > 0) { var pa = (c - 1) >> 1; if (fv[heap[pa]] <= fv[heap[c]]) break; var t = heap[pa]; heap[pa] = heap[c]; heap[c] = t; c = pa; } }
    function pop() { var top = heap[0], end = heap.pop(); if (heap.length) { heap[0] = end; var c = 0; for (;;) { var l = 2 * c + 1, r = l + 1, m = c; if (l < heap.length && fv[heap[l]] < fv[heap[m]]) m = l; if (r < heap.length && fv[heap[r]] < fv[heap[m]]) m = r; if (m === c) break; var t = heap[m]; heap[m] = heap[c]; heap[c] = t; c = m; } } return top; }
    g[st] = 0; fv[st] = h(st); push(st);
    var D = [[1, 0, 1], [-1, 0, 1], [0, 1, 1], [0, -1, 1], [1, 1, 1.414], [1, -1, 1.414], [-1, 1, 1.414], [-1, -1, 1.414]];
    var found = false, steps = 0, best = st, bestH = h(st);
    while (heap.length && steps < N) {
      var cur = pop(); steps++;
      if (closed[cur]) continue; closed[cur] = 1;
      if (cur === go) { found = true; break; }
      var hc = h(cur); if (hc < bestH) { bestH = hc; best = cur; }
      var c0 = cur % cols, r0 = Math.floor(cur / cols);
      for (var k = 0; k < 8; k++) {
        var c1 = c0 + D[k][0], r1 = r0 + D[k][1];
        if (c1 < 0 || r1 < 0 || c1 >= cols || r1 >= rows) continue;
        var ni = r1 * cols + c1;
        if (closed[ni] || !ok(ni)) continue;
        if (D[k][2] > 1 && (!ok(r0 * cols + c1) || !ok(r1 * cols + c0))) continue; // không cắt góc
        var ng = g[cur] + D[k][2] * CELL;
        if (g[ni] === undefined || ng < g[ni]) { g[ni] = ng; came[ni] = cur; fv[ni] = ng + h(ni); push(ni); }
      }
    }
    if (!found) {   // đích nằm sau vật cản / giữa nước: đi tới chỗ đi được gần đích nhất
      if (best === st) return null;
      go = best; gx = cx(best); gy = cy(best);
    }
    var pts = [{ x: gx, y: gy }];
    for (var q = came[go]; q !== undefined && q !== st; q = came[q]) pts.unshift({ x: cx(q), y: cy(q) });
    // làm mượt: bỏ các điểm trung gian nếu đi thẳng được
    var out = [], fx0 = sx, fy0 = sy, iA = 0;
    while (iA < pts.length) {
      var j = pts.length - 1;
      while (j > iA && !lineFree(fx0, fy0, pts[j].x, pts[j].y)) j--;
      out.push(pts[j]); fx0 = pts[j].x; fy0 = pts[j].y; iA = j + 1;
    }
    return out;
  }
  /* đặt đích đi tới: tìm đường vòng qua nhà, cây, xe… */
  function goTo(x, y, act, label) {
    pending = act || null; pendingLabel = label || '';
    var w = scene.walk;
    if (!mode3d) { x = clamp(x, w.x0 + 4, w.x1 - 4); y = clamp(y, w.y0 + 4, w.y1 - 4); }
    var pth = findPath(P.x, P.y, x, y);
    if (!pth || !pth.length) { target = null; path = []; if (pending && near) { var q = pending; pending = null; q(); } return; }
    path = pth; target = path.shift(); stuckT = 0; replans = 0; finalT = pth.length ? pth[pth.length - 1] : target;
  }
  var finalT = null;
  /* vị trí lưu cũ nằm trong vật cản (bản đồ đổi) thì đẩy ra chỗ trống gần nhất */
  function unstick() { if (blocked(P.x, P.y)) { var f = nearestFree(P.x, P.y); if (f) { P.x = f.x; P.y = f.y; } } }

  /* vị trí giáo viên trong lớp (theo ảnh lớp học) */
  function TX() { return (scene.teacher || {}).x || 768; }
  /* chỗ đứng nói chuyện với người bán (tiệm có ảnh: ngay trước quầy) */
  function talkPt() { return scene.talk || { x: TX(), y: scene.room ? TY() + 120 : TY() + 40 }; }
  function TY() { return (scene.teacher || {}).y || 520; }


  /* ---------- Việc tiếp theo: tính theo tiến độ, chỉ đường trong cảnh hiện tại ---------- */
  function bld(id) { var bs = scene.buildings || []; for (var i = 0; i < bs.length; i++) if (bs[i].id === id) return bs[i]; return null; }
  function nextRoom() {
    var now = G.enFloorNow(), order = [now], f, i;
    for (f = now + 1; f <= G.EN_FLOORS.length; f++) if (G.floorUnlocked(f)) order.push(f);   // chỉ chỉ lên tầng trên: tầng dưới đã vượt theo đầu vào thì không kéo xuống
    for (var k = 0; k < order.length; k++) {
      var d = G[G.floorInfo(order[k]).doors];
      for (i = 0; i < d.length; i++) if (G.ROOMS[d[i].room] && !G.roomPassed(d[i].room)) return { door: d[i], idx: i, floor: order[k] };
    }
    return null;
  }
  function liftGate() { var gs = scene.gates || []; for (var i = 0; i < gs.length; i++) if (gs[i].to.floors) return gs[i]; return null; }
  function nextLife() {   // nơi đời sống đã mở mà chưa xong cả 3 tình huống
    for (var k in G.LIFE) {
      if (!G.LIFE.hasOwnProperty(k) || G.LIFE[k].lang !== 'en' || !G.roomPassed(G.LIFE[k].unlock)) continue;
      var st = G.S.doiSong[k], n = 0; if (st) for (var t in st.xong) if (st.xong.hasOwnProperty(t)) n++;
      var m = 0; for (var q = 0; q < G.LIFE[k].talks.length; q++) if (!G.lifeTalkOpen || G.lifeTalkOpen(k, q)) m++;   // tình huống Tầng 4 chưa mở thì không tính
      if (n < m) return k;
    }
    return null;
  }
  /* cho Nhiệm vụ hôm nay (daily.js): buổi học tiếp theo và nơi nói chuyện tiếp theo, mở thẳng được từ Sảnh */
  G.nextLesson = function () {
    if (G.lang && G.lang() === 'zh') return G.zhNextLesson ? G.zhNextLesson() : null;   // Trường Lạc trấn: phòng tiếp theo ở Học viện Hán ngữ (zh.js)
    var nr = nextRoom(); if (!nr) return null;
    var R = G.ROOMS[nr.door.room], ses = R.group ? G.ROOMS[G.curSession(nr.door.room)] : null, t = G.NPCS[G.ROOM_TEACHER[nr.door.room]];
    return { id: ses ? ses.id : R.id, floor: nr.floor, label: ses ? 'Buổi ' + ses.n + ' · phòng ' + nr.door.label : 'Phòng ' + nr.door.label, teacher: t ? t.name : '' };
  };
  G.nextLifeId = function () {
    var lf = nextLife(); if (lf) return lf;
    var all = []; for (var k in G.LIFE) if (G.LIFE.hasOwnProperty(k) && G.LIFE[k].lang === 'en' && G.roomPassed(G.LIFE[k].unlock)) all.push(k);
    return all.length ? all[(+G.vnDay().slice(8, 10)) % all.length] : (G.LIFE['en-home'] ? 'en-home' : null);   // đã xong hết: xoay vòng mỗi ngày một nơi
  };
  /* trả về { text, x, y, h (độ cao dấu), label (nút hành động khớp) } hoặc null */
  /* Trường Lạc trấn: chưa học bài hôm nay thì tới Học viện (Trung tâm); học rồi thì tới người dân ở nơi nói chuyện tiếp theo, rồi về nhà
     đọc truyện, ôn từ. Đích ở khu khác thì chỉ ra lối sang khu đó (G.ZH_CITY xếp từ dưới lên). */
  var zhG = null, zhGs = '', zhGt = 0;
  function zhGoal() {   // tính lại mỗi giây (vẽ mỗi khung gọi tới)
    var t = Date.now();
    if (zhGs === sceneId && t - zhGt < 1000) return zhG;
    zhGs = sceneId; zhGt = t; zhG = zhGoalNow(); return zhG;
  }
  function zhGoalNow() {
    var td = G.today().viec || {}, nl = G.zhNextLesson ? G.zhNextLesson() : null, lf = G.zhNextLife ? G.zhNextLife() : null, want = null;
    var short = nl ? (G.zhShort ? G.zhShort(nl.id) : nl.id) : '';
    if (nl && !td.bai) want = { scene: 'center_zh', b: 'school', text: 'Học viện Hán ngữ: học ' + short };
    else if (lf && !talkedToday(lf)) G.ZH_CITY.forEach(function (sid) { (G.PEOPLE[sid] || []).forEach(function (p) { if (!want && p.life === lf) want = { scene: sid, life: lf, text: 'Nói chuyện ở ' + G.LIFE[lf].title }; }); });
    else if (!td.doc || !td.on) want = { scene: 'oldtown_zh', b: 'home', text: 'Về nhà ' + (!td.doc ? 'đọc 1 chương truyện' : 'ôn từ khó') + ' (việc hôm nay)' };
    else if (nl) want = { scene: 'center_zh', b: 'school', text: 'Học viện Hán ngữ: học thêm ' + short + ' (vượt tiến độ)' };   // xong việc hôm nay: như thẻ "Bắt đầu từ đây" ở Sảnh
    if (!want) return null;
    if (want.scene !== sceneId) {
      var up = G.ZH_CITY.indexOf(want.scene) > G.ZH_CITY.indexOf(sceneId), gs = scene.gates || [], g = null;
      for (var i = 0; i < gs.length; i++) if (gs[i].side === (up ? 'up' : 'down')) g = gs[i];
      return g ? { text: want.text + ' · đi ' + (up ? 'lên ' : 'xuống ') + G.SCENES[g.to.scene].title.split(' ·')[0], x: g.x, y: g.y, h: 170, label: g.label } : null;
    }
    if (want.b) { var b = bld(want.b); if (b) return { text: want.text, x: b.x, y: b.y + 18, h: 300, label: 'Vào ' + b.name }; }
    var pp = want.life && personOf(want.life);
    return pp ? { text: want.text + ' (+20 XP mỗi tình huống)', x: pp.x, y: pp.y + 40, h: pp.bs ? pp.bs * 0.75 : 150, label: 'Nói chuyện với ' + G.NPCS[pp.npc].name } : null;
  }
  /* Chế độ Bé: chưa học buổi hôm nay → tới trường; chưa nói → người gần nhất; chưa chơi trò ôn → về nhà */
  function kidGoal() {
    var td = G.today().viec, nx = G.kidNext(), id = sceneId, g = null;
    if (!td.be && nx) {
      var what = (nx.lv === 2 ? 'Bé 2 · ' : '') + 'Buổi ' + nx.n + ': ' + nx.name;
      var sc = bld('school');
      if (sc) return { text: 'Vào trường học ' + what, x: sc.x, y: sc.y + 18, h: 330, label: 'Vào ' + sc.name };
      g = id === 'city_en' ? gateTo('campus_en') : id === 'home_en' ? (gateTo('river_en') || gateTo('city_en')) : gateTo('city_en');
      if (g) return { text: 'Đi tới trường học ' + what, x: g.x, y: g.y, h: 170, label: g.label };
    }
    if (!td.beNoi) {
      var PP = people(), best = null, bd = 1e12;
      for (var i = 0; i < PP.length; i++) { var n = G.NPCS[PP[i].npc]; if (!n || PP[i].guide) continue; var dx = PP[i].x - P.x, dy = PP[i].y - P.y; if (dx * dx + dy * dy < bd) { bd = dx * dx + dy * dy; best = PP[i]; } }
      if (best) return { text: 'Chào ' + G.NPCS[best.npc].name + ' bằng tiếng Anh', x: best.x, y: best.y + 40, h: best.bs ? best.bs * 0.75 : 150, label: 'Nói chuyện với ' + G.NPCS[best.npc].name };
    }
    if (!td.beOn && G.kidLearned().length >= 4) {
      var hm = bld('home');
      if (hm) return { text: 'Về nhà chơi trò ôn hình', x: hm.x, y: hm.y + 18, h: 260, label: 'Vào nhà · Góc của Bé' };
      g = id === 'city_en' ? (gateTo('river_en') || gateTo('home_en')) : gateTo('home_en') || gateTo('city_en');
      if (g) return { text: 'Về nhà chơi trò ôn hình', x: g.x, y: g.y, h: 170, label: g.label };
    }
    return null;
  }
  /* cô Luna / cô Tiểu Vũ đứng trước nhà: chạm thì nói việc nên làm tiếp (cùng việc với ghim nhiệm vụ) */
  function guideTalk() {
    var zh = scene.city === 'zh', g0 = goal();
    if (G.sfx) G.sfx('tap');
    G.kaiSay((zh ? '你好！Nǐ hǎo! ' : 'Hi! ') + (g0 ? 'Việc tiếp theo: ' + g0.text + '. ' : 'Hôm nay bạn làm tốt lắm! ') + 'Ghim đỏ trên bản đồ chỉ đường cho bạn, cần gì cứ quay về đây hỏi cô nhé.');
  }
  /* chưa làm bài đầu vào (người mới, anh Han 18/12/2026): mọi đường dẫn tới Đại học H làm bài xếp lớp */
  function needTest() { return !G.S.dauVao && scene && scene.city !== 'zh' && !!G.openSchoolTest; }
  function testGoal() {
    var id = sceneId, T = 'Tới Đại học H làm bài xếp lớp';
    if (id === 'campus_en') { var sc = bld('school'); if (sc) return { text: 'Vào Đại học H làm bài xếp lớp', x: sc.x, y: sc.y + 18, h: 330, label: 'Vào ' + sc.name }; }
    var g = id === 'city_en' ? gateTo('campus_en') : id === 'home_en' ? (gateTo('river_en') || gateTo('city_en')) : gateTo('city_en');
    if (g) return { text: T + (id === 'home_en' ? ' (đi nhanh: gọi xe đưa đón)' : ''), x: g.x, y: g.y, h: 170, label: g.label };
    if (scene.exit) return { text: T, x: scene.exit.x, y: scene.exit.y, h: 120, label: scene.exit.label };
    return null;
  }
  function goal() {
    if(scene.venue==='gala'){
      if(posing)return null;
      var photo=galaGoal();return {x:photo.x,y:photo.y,h:115,label:photo.label,text:'Đến giữa sân khấu · Ảnh lưu niệm'};
    }
    if(scene.venue==='dorm'){
      var bed=restGoal();return {x:bed.x,y:bed.y,h:110,label:bed.label,text:'Nghỉ tại giường · Phòng 101'};
    }
    if(scene.venue==='court'){
      if(drill)return null;
      var spot=courtGoal();return {x:spot.x,y:spot.y,h:120,text:'Đến vạch ném · 5 lượt',label:spot.label};
    }
    if(scene.venue==='library'){
      var book=readingGoal();return {x:book.x,y:book.y,h:112,text:book.label,label:book.label};
    }
    if(scene.venue==='canteen'){
      var meal=lunchGoal();return {x:meal.x,y:meal.y,h:120,text:lunchTime?'Đang dùng bữa':meal.label,label:meal.label};
    }
    if(scene.venue==='flat')return {x:790,y:281,h:115,text:scene.desk,label:scene.desk};
    if(scene.venue)return {x:768,y:471,h:180,text:scene.desk,label:scene.desk};
    if(scene.kind==='hall'){
      var floor=scene.floor,idx=0, gate=liftGate();
      if(floor!==5 && floor!==G.studyLevel())return {text:'Về tầng '+G.studyLevel()+' để học',label:gate.label,x:gate.x,y:gate.y,h:150};
      if(floor===5||scene.city==='zh'){
        idx=floor===5?0:1;
        var ds=G.doorStand(doorsHere()[idx]);
        return {text:floor===5?'Vào phòng tự học H'+G.studyLevel():'Học tiếp · '+((G.zhNextLesson()||{}).label||'Ôn tập'),label:doorLabel(idx),x:ds.x,y:ds.y,h:210};
      }
    }
    if(scene.kind==='classroom' && originFloor===5){
      var mentor=G.NPCS[G.ROOM_TEACHER[G.currentRoom]];
      return {text:fifthExam?'Thi tốt nghiệp':'Vào chỗ học',label:'Nói chuyện với '+mentor.name,x:TX(),y:TY()+40,h:160};
    }
    if(sceneId==='classroom_zh' && G.currentRoom){
      var tn=G.NPCS[G.ROOM_TEACHER[G.currentRoom]||'wang'].name;
      return {text:'Vào chỗ học · '+G.zhShort(G.currentRoom),label:'Nói chuyện với '+tn,x:TX(),y:TY()+40,h:160};
    }
    if (scene.city === 'zh' && G.ZH_CITY && G.ZH_CITY.indexOf(sceneId) >= 0) return zhGoal();
    if (needTest()) return testGoal();
    if (kidOn() && scene.kind !== 'hall' && scene.kind !== 'classroom') return kidGoal();
    var nr = nextRoom(), lf = nr ? null : nextLife();
    var tName = nr ? G.NPCS[G.ROOM_TEACHER[nr.door.room]].name : '';
    var ses = nr && G.ROOMS[nr.door.room].group ? G.ROOMS[G.curSession(nr.door.room)] : null;   // phòng nhóm: buổi đang học
    var what = nr ? (ses ? 'Học Buổi ' + ses.n + ' (phòng ' + nr.door.label + ') với ' + tName : 'Học phòng ' + nr.door.label + ' với ' + tName) : lf ? 'Nói chuyện ở ' + G.LIFE[lf].title : 'Ôn lại một phòng bất kỳ để lấy thêm sao';
    var id = sceneId;
    var td = G.today().viec;
    // người mới (đầu vào dưới A1) chưa qua phòng đầu: chỉ thẳng tới trường học trước, nói chuyện ngoài phố để sau
    var fd = G[G.floorInfo(G.enFloorNow()).doors][0], fr = G.ROOMS[fd.room];
    var newbie = !!(G.S.dauVao && G.S.dauVao.lv <= 1 && !G.roomPassed(fr && fr.group ? fr.group[0] : fd.room));
    // vừa làm bài xếp lớp, chưa học buổi nào (anh Han 29/12/2026: ra phố làm nhiệm vụ hôm nay): buổi học ở trường trước, như thẻ Nhiệm vụ hôm nay
    if (!Object.keys(G.S.phong || {}).length) newbie = true;
    var mn = id === 'home_en' && !newbie ? morningNext() : null;
    if (mn === 'en-home') { var hm0 = bld('home'); return { text: 'Buổi sáng: vào nhà ăn sáng và nói chuyện với mẹ', x: hm0.x, y: hm0.y + 18, h: 260, label: 'Vào nhà · đọc truyện, ôn từ' }; }
    if (mn) { var pm = personOf(mn), nm = G.NPCS[G.LIFE[mn].npc].name; if (pm) return { text: 'Buổi sáng: ' + G.LIFE[mn].title + ' · nói chuyện với ' + nm, x: pm.x, y: pm.y + 40, h: 150, label: 'Nói chuyện với ' + nm }; }
    // sau giờ học: mỗi ngày gợi ý một nơi (siêu thị, hiệu thuốc, ngân hàng, bưu điện, cắt tóc, gym), xoay vòng theo ngày
    var AFTER = ['en-super', 'en-pharmacy', 'en-bank', 'en-post', 'en-barber'], doneAfter = talkedToday('en-gym');
    for (var ai = 0; ai < AFTER.length; ai++) if (talkedToday(AFTER[ai])) doneAfter = true;
    if ((id === 'city_en' || id === 'street_en') && td.bai && !doneAfter && G.LIFE[AFTER[0]]) {
      var pickA = AFTER[(+G.vnDay().slice(8, 10)) % AFTER.length], pa = personOf(pickA);
      if (pa) { var na = G.NPCS[G.LIFE[pickA].npc].name, shA = G.SHOPS && G.SHOPS[pickA]; return { text: 'Sau giờ học: ghé ' + G.LIFE[pickA].title + ' · nói chuyện với ' + na, x: pa.x, y: pa.y + 40, h: pa.bs ? pa.bs * 0.75 : 150, label: shA ? 'Vào ' + shA.title : 'Nói chuyện với ' + na }; }
      var gS = gateTo('street_en');   // tiệm nằm ở Phố mua sắm: chỉ ra cổng
      if (gS) return { text: 'Sau giờ học: sang Phố mua sắm, ghé ' + G.LIFE[pickA].title, x: gS.x, y: gS.y, h: 170, label: gS.label };
    }
    if (id === 'street_en') { var gB = gateTo('city_en'); return { text: 'Về trung tâm · ' + what, x: gB.x, y: gB.y, h: 170, label: gB.label }; }
    if (id === 'river_en') { var gR = gateTo('city_en'); if (gR) return { text: 'Qua cầu sang Trung tâm · ' + what, x: gR.x, y: gR.y, h: 170, label: gR.label }; }
    if ((id === 'city_en' || id === 'campus_en') && !newbie && G.LIFE['en-gate'] && !talkedToday('en-gate') && personOf('en-gate')) { var pg = personOf('en-gate'); return { text: 'Chào Ms. Nora ở cổng trường trước khi vào lớp', x: pg.x, y: pg.y + 40, h: 150, label: 'Nói chuyện với Ms. Nora' }; }
    if (id === 'home_en' && td.bai && (!td.doc || !td.on)) { var hm = bld('home'); return { text: 'Vào nhà ' + (!td.doc ? 'đọc 1 chương truyện' : 'ôn từ khó') + ' (việc hôm nay)', x: hm.x, y: hm.y + 18, h: 260, label: 'Vào nhà · đọc truyện, ôn từ' }; }
    if (id === 'home_en') {
      var gC = gateTo('river_en') || gateTo('city_en');   // đi bộ qua Bờ sông sang Trung tâm (muốn nhanh thì gọi xe đưa đón hoặc đi xe buýt)
      if (gC) return { text: 'Đi bộ qua cầu sang Trung tâm tới trường (đi nhanh: gọi xe đưa đón) · ' + what, x: gC.x, y: gC.y, h: 170, label: gC.label };
      var bs = bld('busstop'); return { text: 'Ra bến xe buýt đi tới trường · ' + what, x: bs.x, y: bs.y + 18, h: 230, label: 'Đợi xe buýt tới trường' };
    }
    if (scene.city === 'zh') { var ap = bld('airport'); return ap ? { text: 'Bay về Brightford để học tiếng Anh', x: ap.x, y: ap.y + 18, h: 260, label: 'Vào Sân bay' } : (scene.exit ? { text: 'Ra ngoài, bay về Brightford', x: scene.exit.x, y: scene.exit.y, h: 120, label: scene.exit.label } : null); }
    if (id === 'city_en') {
      if (!nr && lf) { var lb = null, bs2 = scene.buildings; for (var i = 0; i < bs2.length; i++) if (bs2[i].life === lf) lb = bs2[i]; if (lb) return { text: what + ' (+20 XP mỗi tình huống)', x: lb.x, y: lb.y + 18, h: 260, label: 'Vào ' + lb.name }; }
      var gK = gateTo('campus_en');   // trường nằm ở khuôn viên phía dưới Trung tâm
      if (gK) return { text: 'Đi xuống Khuôn viên trường · ' + what, x: gK.x, y: gK.y, h: 170, label: gK.label };
    }
    if (id === 'campus_en') { var sc = bld('school'); if (sc) return { text: 'Vào Đại học H · ' + what, x: sc.x, y: sc.y + 18, h: 330, label: 'Vào ' + sc.name }; }
    if (scene.kind === 'hall' && td.bai && G.LIFE['en-canteen'] && !talkedToday('en-canteen') && personOf('en-canteen')) {
      var pc = personOf('en-canteen'); return { text: 'Giờ ăn trưa: ra căng tin gặp Ms. Pat', x: pc.x, y: pc.y + 40, h: 150, label: 'Nói chuyện với Ms. Pat' };
    }
    if (scene.kind === 'hall') {
      var lg = liftGate();
      if (nr && scene.floor && nr.floor !== scene.floor && lg) return { text: 'Đi thang máy ' + (nr.floor > scene.floor ? 'lên' : 'xuống') + ' Tầng ' + nr.floor + ' · ' + G.floorInfo(nr.floor).name, x: lg.x, y: lg.y, h: 170, label: lg.label };
      var d0 = doorsHere()[0];
      var s0 = G.doorStand(d0);
      if (!nr) return { text: lf ? 'Ra phố · ' + what : what, x: lf ? scene.exit.x : s0.x, y: lf ? scene.exit.y : s0.y, h: lf ? 120 : 220, label: lf ? scene.exit.label : 'Vào phòng ' + d0.label };
      var sn = G.doorStand(nr.door);
      return { text: 'Vào cửa ' + nr.door.label + ' (cửa thứ ' + (nr.idx + 1) + ' từ trái) · ' + tName, x: sn.x, y: sn.y, h: sn.y > G.HALL_DOOR_Y ? 360 : 230, label: doorLabel(nr.idx) };
    }
    if (scene.kind === 'classroom') {
      var here = G.currentRoom, hn = G.NPCS[G.ROOM_TEACHER[here]];
      if (nr && here !== nr.door.room) return { text: 'Phòng này đã qua. Ra hành lang, sang phòng ' + nr.door.label, x: scene.exit.x, y: scene.exit.y, h: 120, label: scene.exit.label };
      var p = G.S.phong[here], hg = G.ROOMS[here] && G.ROOMS[here].group ? G.ROOMS[G.curSession(here)] : null;
      return { text: (indoor3?'Lớp ':'Gặp ') + hn.name + ' · ' + (hg ? 'Buổi ' + hg.n + ': Học → Luyện → Kiểm tra' : p ? 'Kiểm tra lại để đạt từ 8/10' : 'Học → Luyện → Kiểm tra'), x: TX(), y: TY() + 40, h: 220, label: 'Nói chuyện với ' + hn.name };
    }
    if (scene.kind === 'shop') return { text: 'Gặp ' + G.NPCS[scene.npc].name + ' và chọn một tình huống', x: talkPt().x, y: talkPt().y, h: scene.lay ? talkPt().y - scene.lay.front[1] - 40 : 220, label: 'Nói chuyện với ' + G.NPCS[scene.npc].name };
    return null;
  }
  var curGoal = null, lastGoalText = '';
  function updateQuest() {
    curGoal = goal();
    var q = document.getElementById('quest');
    if (!q) return;
    q.style.display = curGoal ? '' : 'none';
    if (curGoal && curGoal.text !== lastGoalText) { lastGoalText = curGoal.text; document.getElementById('quest-text').textContent = curGoal.text; }
    // "Học ngay": việc tiếp theo là buổi học và chưa ở trong lớp → chạm nút cam mở thẳng bài, chạm phần chữ thì đi bộ tới như cũ
    var now = !!(curGoal && scene && scene.kind !== 'classroom' && G.nextLesson && G.nextLesson() && /Học Buổi|Học phòng|thang máy|Tầng \d|Học viện Hán ngữ: học/.test(curGoal.text));
    if (now !== questNow) { questNow = now; var go = q.querySelector('.q-go'); if (go) go.textContent = now ? 'Đến lớp ›' : 'Đi ›'; }
  }
  var questNow = null;
  G.questNow = function () { return !!questNow; };
  /* bấm thanh nhiệm vụ: tự đi tới chỗ cần đến rồi làm luôn */
  G.goQuest = function () {
    if (!curGoal || riding || passage) return;
    questWalk = true; nav = null;
    if (scene.kind === 'classroom' && !seat && G.SEATS && G.SEATS[sceneId] && G.currentRoom && curGoal.label.indexOf('Nói chuyện với') === 0) { sitDown(function () { studyHere(); }); return; }   // vào bài: đi thẳng tới ghế
    var ts = triggers();
    for (var i = 0; i < ts.length; i++) if (ts[i].label === curGoal.label) {
      if (near === ts[i]) { ts[i].act(); return; }
      goTo(ts[i].x, ts[i].y + (scene.kind === 'city' ? 10 : 0), ts[i].act, ts[i].label); return;
    }
    goTo(curGoal.x, curGoal.y);
  };
  /* ---------- bản đồ thành phố (radar.js G.openCityMap): chọn một nơi, nhân vật tự đi tới (đi bộ hoặc đang đạp xe),
     qua khu khác thì tự tìm đường tiếp; kéo cần điều khiển, bấm phím hoặc chạm chỗ khác trên bản đồ là dừng ---------- */
  var nav = null;   // { scene, x, y, name, label }
  function navStop() { if (nav) { nav = null; navUi(); } }
  function navUi() { document.documentElement.classList.toggle('nav-on', !!nav); }
  /* các nơi đi tới được: nhà, tiệm, trường… và người dân, theo từng khu của thành phố đang ở */
  G.navPlaces = function () {
    var ids = [], out = [];
    if (mode3d && G.WORLD3D && G.WORLD3D[sceneId]) { for (var id in G.WORLD3D) if (G.WORLD3D.hasOwnProperty(id) && G.SCENES[id]) ids.push(id); }
    else if (scene && scene.kind === 'city') ids.push(sceneId);
    ids.forEach(function (id) {
      var sc = G.SCENES[id];
      var station=mode3d&&G.metroStop&&G.metroStop(id);
      if(station)out.push(station);
      (sc.buildings || []).forEach(function (b) {
        if (b.ride || b.shuttle || (mode3d&&b.id==='metro'&&station)) return;
        out.push({ life:b.life,scene: id, x: b.x, y: b.y + 18, name: b.home ? (G.lang && G.lang() === 'zh' ? 'Nhà mình 我家' : 'Nhà mình') : b.name, venue:b.venue,kind: b.home ? 'home' : b.id, label: b.home ? null : 'Vào ' + b.name });
      });
      ((G.PEOPLE && G.PEOPLE[id]) || []).forEach(function (o) {
        if (guideOff(o)) return;
        var pn = G.NPCS[o.npc]; if (!pn) return;
        var shop = G.SHOPS && G.SHOPS[o.life], L = G.LIFE && G.LIFE[o.life];
        if (shop) out.push({ life:o.guide?null:o.life,scene: id, x: o.x, y: o.y + 40, name: shop.title, kind: 'store', label: 'Vào ' + shop.title });
        else out.push({ life:o.guide?null:o.life,scene: id, x: o.x, y: o.y + 40, name: pn.name + (L && L.title && !o.guide ? ' · ' + L.title : ''), kind: o.guide ? 'guide' : 'talk', label: 'Nói chuyện với ' + pn.name });
      });
    });
    var district=mode3d&&G.country()&&G.country().schoolStreet;
    if(district){
      var base=G.lang()==='zh'?'center_zh':'campus_en',o=G.WORLD3D[base];
      if(G.R3&&G.R3.parkingPlace){
        var lot=G.R3.parkingPlace(),park=G.R3.parkedPlace();
        if(park)out.unshift(park);
        if(lot)out.push(lot);
      }
      district.stops.forEach(function(stop){
        out.push({scene:base,x:district.edge+district.dir*stop[0]-o.ox,y:district.y+stop[1]-o.oy,name:stop[2],kind:'shore'});
      });
    }
    out.sort(function(a,b){return (a.venue?0:1)-(b.venue?0:1);});
    return out;
  };
  G.atSchool = function () {
    if (!running || !scene || scene.city !== G.lang()) return false;
    if (scene.city !== 'zh' || scene.kind==='classroom' || scene.kind==='hall' || (mode3d && G.R3 && G.R3.people())) return scene.kind === 'classroom' && !!G.currentRoom;
    return (scene.buildings || []).some(function (b) {
      return b.id === 'school' && Math.hypot(P.x - b.x, P.y - b.y - 18) <= 115;
    });
  };
  G.schoolTrip = function () {
    G.closeLesson();
    if (!running) { G.schoolPending = true; G.goCity(G.lang()); return; }
    if(scene.venue==='flat'||scene.venue==='canteen'||scene.venue==='library'||scene.venue==='court'||scene.venue==='dorm'){
      goTo(scene.exit.x,scene.exit.y,function(){useExit();G.schoolTrip();},scene.exit.label);return;
    }
    if (G.atSchool() && scene.city === 'zh' && scene.kind==='city') { G.openZhHall(); return; }
    if (scene.kind === 'city' && mode3d) {
      var school = G.navPlaces().filter(function (p) { return p.kind === 'school'; })[0];
      if (school && school.scene !== sceneId && G.navTo(school)) return;
      var b = bld('school');
      if (b) { goTo(b.x, b.y + 35, function () { useBuilding(b); }, 'Vào ' + b.name); return; }
    }
    updateQuest(); G.goQuest();
  };
  G.nearCampusNPC = function () {
    if (!running) return '';
    if (near && near.npc && G.NPCS[near.npc]) return G.NPCS[near.npc].name;
    if (mode3d && G.R3 && G.R3.nearWalker && G.R3.nearWalker()) return 'Sinh viên';
    for (var i = 0; i < town.length; i++) if (Math.hypot(town[i].x - P.x, town[i].y - P.y) < 125) return 'Sinh viên';
    return '';
  };
  G.phoneLocation=function(){
    var loc=document.querySelector('#hud-title .h-location');
    return {name:loc?loc.textContent.replace(/ · [0-9]{2}:[0-9]{2}$/,''):scene.title,
      city:scene.kind==='city',hall:scene.kind==='hall',floor:scene.floor,venue:scene.venue};
  };
  G.navScene = function () { return sceneId; };
  G.navNow = function () { return nav; };
  G.navTo = function (p,fromMap) {
    if (!p || riding === 'go' || riding === 'wait' || seat) return false;
    questWalk = false; nav = { metro:p.kind==='metro',vehicle:!!p.vehicle, venue:fromMap && p.venue ? p.kind : '', scene: p.scene, x: p.x, y: p.y, name: p.name, label: p.label || '' }; navUi();
    if (!navGo()) { G.toast('Chưa tìm được đường tới ' + p.name + '.'); return false; }
    G.kaiSay('Đang đi tới ' + p.name + '. Kéo cần điều khiển là dừng lại.');
    return true;
  };
  function navLocal() {
    if (!nav) return null;
    if (nav.scene === sceneId) return { x: nav.x, y: nav.y };
    var a = G.WORLD3D && G.WORLD3D[sceneId], b = G.WORLD3D && G.WORLD3D[nav.scene];
    return mode3d && a && b ? { x: nav.x + b.ox - a.ox, y: nav.y + b.oy - a.oy } : null;
  }
  function navGo() {
    var q = navLocal(); if (!q) { navStop(); return false; }
    var lb = nav.scene === sceneId ? nav.label : '';
    goTo(q.x, q.y, navArrive, lb);
    if (!target) { if (nav) navArrive(); return true; }
    return true;
  }
  function navArrive() {
    if (!nav) return;
    var n = nav; nav = null; navUi();
    if(n.metro && sceneId===n.scene && Math.hypot(P.x-n.x,P.y-n.y)<=82){G.openMetro(n.scene);return;}
    if(n.venue && sceneId===n.scene && Math.hypot(P.x-n.x,P.y-n.y)<=82){
      var door=bld(n.venue);
      if (door && door.venue) {
        crossDoor(door.x,door.y+5,function(){
          doorSfx(); G.enterScene(door.id);G.kaiSay('Đến quầy phía trước hoặc bấm Đi để gặp nhân viên.');
        });
        return;
      }
    }
    G.sfx('quest');
    G.kaiSay('Tới ' + n.name + ' rồi!' + (n.label && near && near.label === n.label ? ' Bấm "' + n.label + '" nhé.' : ''));
  }
  /* ghim đỏ của nơi đang tự đi tới (thay ghim nhiệm vụ trên bản đồ nhỏ và trên bản đồ 3D) */
  function navGoal() { var q = navLocal(); return q ? { x: q.x, y: q.y, h: 120, text: 'Đi tới ' + nav.name, label: nav.label } : null; }
  /* dấu 📍 trên đích; nếu đích ngoài màn hình thì mũi tên ở mép chỉ hướng */
  function drawGoalMark() {
    if (!curGoal) return;
    var t = Date.now() / 300, gx = curGoal.x, gy = curGoal.y - curGoal.h + Math.sin(t) * 8;
    var sx = (gx - cam.x) * zoom, sy = (gy - cam.y) * zoom, m = 36, top = 130, bot = 150;
    ctx.save();
    if (sx > m && sx < W - m && sy > top && sy < H - bot) {
      ctx.setTransform(dpr * zoom, 0, 0, dpr * zoom, -cam.x * dpr * zoom, -cam.y * dpr * zoom);
      ctx.beginPath();ctx.moveTo(gx,gy);ctx.bezierCurveTo(gx-40,gy-54,gx+40,gy-54,gx,gy);
      ctx.fillStyle='#e75f32';ctx.fill();ctx.strokeStyle='#fff';ctx.lineWidth=2;ctx.stroke();
      ctx.beginPath();ctx.arc(gx,gy-26,5,0,Math.PI*2);ctx.fillStyle='#fff';ctx.fill();
      ctx.strokeStyle = 'rgba(200,85,61,.7)'; ctx.lineWidth = 4;
      var r = 22 + (Math.sin(t) + 1) * 6; ctx.beginPath(); ctx.ellipse(curGoal.x, curGoal.y, r, r * 0.4, 0, 0, 6.283); ctx.stroke();
    } else {
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      var cx = W / 2, cy = (top + H - bot) / 2, dx = sx - cx, dy = sy - cy;
      var k = Math.min(Math.abs((W / 2 - m) / (dx || 1e-6)), Math.abs(((H - top - bot) / 2) / (dy || 1e-6)));
      var ax = cx + dx * k, ay = cy + dy * k, ang = Math.atan2(dy, dx);
      ctx.translate(ax, ay); ctx.rotate(ang);
      ctx.fillStyle = 'rgba(200,85,61,.95)'; ctx.strokeStyle = '#fff'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(18, 0); ctx.lineTo(-12, -14); ctx.lineTo(-6, 0); ctx.lineTo(-12, 14); ctx.closePath(); ctx.fill(); ctx.stroke();
    }
    ctx.restore();
  }


  /* ================= Thế giới sống: người đi đường, hiệu ứng ================= */
  var camSnap = true, town = [], fx = [], dustT = 0, birdT = 4, leafT = 0;
  var RAIN_LINES = [['Ugh, it\'s pouring!', 'Trời ơi, mưa như trút!'], ['Did you bring an umbrella?', 'Bạn có mang ô không?'], ['I\'m soaked!', 'Mình ướt sũng rồi!'], ['It\'s raining again.', 'Lại mưa nữa rồi.']];
  var LINES = [
    ['Morning!', 'Chào buổi sáng!'], ['Nice day, huh?', 'Trời đẹp nhỉ?'], ['Hey, how\'s it going?', 'Chào, dạo này sao rồi?'],
    ['Love your outfit!', 'Đồ bạn mặc đẹp ghê!'], ['Oops, sorry!', 'Ối, xin lỗi nha!'], ['Have a good one!', 'Chúc một ngày vui!'],
    ['Running late, gotta go!', 'Trễ rồi, phải đi đây!'], ['Is the café open yet?', 'Quán cà phê mở chưa nhỉ?'],
    ['Good luck at school!', 'Học tốt nhé!'], ['What a beautiful morning!', 'Buổi sáng đẹp quá!'],
    ['Excuse me, where\'s the bus stop?', 'Xin lỗi, bến xe buýt ở đâu vậy?'], ['See you around!', 'Gặp lại sau nhé!']
  ];
  function freeSpot() {
    var w = scene.walk;
    for (var i = 0; i < 40; i++) {
      var x = w.x0 + 40 + Math.random() * (w.x1 - w.x0 - 80), y = w.y0 + 60 + Math.random() * (w.y1 - w.y0 - 100);
      if (!blocked(x, y) && !blocked(x, y - 30)) return { x: x, y: y };
    }
    return { x: (w.x0 + w.x1) / 2, y: (w.y0 + w.y1) / 2 };
  }
  /* người đi đường: dùng bộ hình vẽ sẵn 3 hướng (person_<tên>_down/up/left.png, G.TOWNIE_SETS).
     Nhân vật ghép từ lớp hình (tóc, áo rời) bị lệch nên không dùng cho người đi đường nữa; chưa có hình thì phố vắng người. */
  function spawnTown() {
    town = [];
    var sets = indoor3 ? [1,2,3,4,5,6] : (G.TOWNIE_SETS || []).filter(function (s) { return G.asset('person_' + s + '_down.png').ok; });
    if ((scene.kind !== 'city' && scene.kind !== 'hall') || !sets.length || mode3d) return;   // bản 3D có người đi đường riêng (đi xuyên các khu)
    var n = Math.min(sets.length, scene.kind === 'hall' ? 1 : sceneId === 'home_en' ? 3 : 6), pick = G.shuffle(sets.slice());
    for (var i = 0; i < n; i++) {
      var sp = freeSpot(), tg = freeSpot();
      town.push({ set: pick[i], x: sp.x, y: sp.y, tx: tg.x, ty: tg.y, dir: 'down', t: Math.random() * 6, sp: 105 + Math.random() * 30, wait: Math.random() * 2, path: [], say: null, sayT: 0, talkCd: 5 + Math.random() * 15 });
    }
  }
  G.TOWNIE_SETS = G.TOWNIE_SETS || [];
  for (var tsI = 0; tsI < G.TOWNIE_SETS.length; tsI++) G.asset('person_' + G.TOWNIE_SETS[tsI] + '_down.png');   // tải sẵn
  /* NPC có khung bước (walk_<npc>_left / _w1 / _w2, đặt ChatGPT): đi chậm qua lại quanh chỗ đứng, nghỉ ở hai đầu
     (lúc nghỉ quay mặt ra như hình đứng). Người chơi lại gần hoặc trời mưa (đang cầm ô) thì đứng yên, quay mặt ra. */
  var skipP = null;
  function updatePeople(dt) {
    var PP = people(), rain = raining();
    for (var i = 0; i < PP.length; i++) {
      var o = PP[i];
      if (o.stall || o.bimg || !G.hasWalk('walk_' + o.npc, 'left')) continue;
      if (o.hx === undefined) { o.hx = o.x; o.pt = 0; o.pw = 1 + Math.random() * 3; o.pv = Math.random() < 0.5 ? -1 : 1; o.pdir = o.pv < 0 ? 'left' : 'right'; }
      var dx = P.x - o.x, dy = P.y - o.y;
      o.pnear = dx * dx + dy * dy < 230 * 230;
      if (o.pnear || rain) { o.pmov = false; continue; }
      if (o.pw > 0) { o.pw -= dt; o.pmov = false; continue; }
      var nx = o.x + o.pv * 62 * dt;
      skipP = o; var bad = Math.abs(nx - o.hx) > 85 || blocked(nx + o.pv * 22, o.y); skipP = null;
      if (bad) { o.pv = -o.pv; o.pw = 1.5 + Math.random() * 3; o.pmov = false; continue; }
      o.x = nx; o.pmov = true; o.pt += dt; o.pdir = o.pv < 0 ? 'left' : 'right';
    }
  }
  /* người đi đường chọn đích mới và tìm đường (đi vòng vật cản, không cắt góc) */
  function townRoute(p) {
    for (var k = 0; k < 4; k++) {
      var tg=freeSpot();
      if(indoor3 && scene.kind==='hall' && k===0){
        var stop=G.doorStand(doorsHere()[Math.floor(Math.random()*doorsHere().length)]);
        tg=p.y<620?{x:270+Math.random()*1040,y:745+Math.random()*140}:{x:stop.x,y:stop.y+85};
      }
      var pth = findPath(p.x, p.y, tg.x, tg.y);
      if (pth && pth.length) { p.path = pth; p.tx = tg.x; p.ty = tg.y; return; }
    }
    p.path = [];
  }
  function updateTown(dt) {
    for (var i = 0; i < town.length; i++) {
      var p = town[i];
      if (p.sayT > 0) p.sayT -= dt;
      p.talkCd -= dt;
      // đứng gần người chơi thì thỉnh thoảng chào (chỉ hiện chữ, bấm vào mới đọc to)
      var dx = P.x - p.x, dy = P.y - p.y;
      if (p.talkCd <= 0 && dx * dx + dy * dy < 170 * 170) { var LL = raining() && Math.random() < 0.6 ? RAIN_LINES : LINES; p.say = LL[Math.floor(Math.random() * LL.length)]; p.sayT = 3; p.talkCd = 18 + Math.random() * 15; p.wait = 1.5; p.dir = Math.abs(dx) > Math.abs(dy) ? (dx < 0 ? 'left' : 'right') : (dy < 0 ? 'up' : 'down'); }
      if (p.wait > 0) { p.wait -= dt; p.moving = false; continue; }
      if (!p.path || !p.path.length) { townRoute(p); if (!p.path.length) { p.wait = 0.6; p.moving = false; continue; } }
      var wp = p.path[0], mx = wp.x - p.x, my = wp.y - p.y, d = Math.sqrt(mx * mx + my * my);
      if (d < 6) { p.path.shift(); if (!p.path.length) { p.wait = raining() ? 4 + Math.random() * 6 : 1 + Math.random() * 3; /* mưa: hay đứng lại che ô */ p.moving = false; } continue; }
      if(indoor3 && scene.kind==='hall'){
        var slow=1;
        for(var j=-1;j<town.length;j++){
          var other=j<0?P:town[j];if(other===p)continue;
          var ax=other.x-p.x,ay=other.y-p.y,dist=Math.hypot(ax,ay);
          if(dist<100 && ax*mx+ay*my>0){
            var turn=(ax*my-ay*mx>=0?1:-1)*(100-dist)*.018;
            var vx=mx-turn*my;my+=turn*mx;mx=vx;
            slow=Math.min(slow,.42+dist*.005);
          }
        }
        d=Math.hypot(mx,my)||1;
        p.sp=slow*(83+i*5);
      }
      var st = Math.min(d, p.sp * (raining() ? 0.7 : 1) * dt), nx = p.x + mx / d * st, ny = p.y + my / d * st;
      if (blocked(nx, ny)) { p.path = []; p.wait = 0.3; p.moving = false; continue; }   // có người vừa đứng chắn: tìm đường khác
      p.x = nx; p.y = ny; p.moving = true; p.t += dt;
      p.dir = Math.abs(mx) > Math.abs(my) ? (mx < 0 ? 'left' : 'right') : (my < 0 ? 'up' : 'down');
    }
  }
  function drawProp(o) {
    shadow(o.x, o.y, o.r * 0.9 + 6);
    // cây đung đưa nhẹ trong gió
    var sway = /oak|palm|tree/.test(o.img) ? Math.sin(Date.now() / 900 + o.x) * 0.025 : 0;
    ctx.save(); ctx.translate(o.x, o.y); ctx.rotate(sway); ctx.translate(-o.x, -o.y);
    G.drawAsset(ctx, o.img, o.x - o.s / 2, o.y - o.s * 0.96, o.s, o.s);
    ctx.restore();
  }
  function drawTownie(p) {
    shadow(p.x, p.y, 20);
    if (human3) { var i3 = town.indexOf(p); human3(ctx, 'walker' + i3, p.x, p.y, 137, p.dir, p.moving, false, i3); if (p.sayT > 0 && p.say) bubble(p.x, p.y - 146, p.say[0], Math.min(1, p.sayT * 2)); return; }
    var base = 'person_' + p.set, d = p.dir === 'right' ? 'left' : p.dir, nm = base + '_' + d + '.png';
    if (!G.asset(nm).ok) nm = base + '_down.png';
    var S = 112, u = null, sw = 0, up = /_up\.png$/.test(nm), rain = raining();
    if (rain) {   // cầm ô: đi nhún nhảy (khung bước có tay đánh, không cầm ô được)
      if (p.uc === undefined) p.uc = Math.floor(Math.random() * 6);
      u = holdAt(nm, p.x - S / 2, p.y + 6 - S, S, p.dir === 'right', p.moving ? -G.hopLift(S, p.t * STEP_RATE, true) : 0, /_left\.png$/.test(nm));
      sw = p.moving ? Math.sin(p.t * STEP_RATE) * 0.07 : 0;
      umbrella(u, p.uc, sw, 'pole');
    }
    G.walkSprite(ctx, base, p.x, p.y + 6, S, p.dir, p.t * STEP_RATE, p.moving, rain);
    if (u) umbrella(u, p.uc, sw, 'top', !up);
    if (p.sayT > 0 && p.say) bubble(p.x, p.y - 108, p.say[0], Math.min(1, p.sayT * 2));
  }

  function bubble(x, y, text, a) {
    ctx.save(); ctx.globalAlpha = a;
    ctx.font = '700 18px -apple-system, system-ui, sans-serif';
    var w = ctx.measureText(text).width + 24;
    ctx.fillStyle = '#fff'; ctx.strokeStyle = 'rgba(27,33,64,.35)'; ctx.lineWidth = 2;
    G.roundRect(ctx, x - w / 2, y - 36, w, 34, 14); ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(x - 7, y - 3); ctx.lineTo(x, y + 8); ctx.lineTo(x + 7, y - 3); ctx.fill();
    ctx.fillStyle = '#1b2140'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(text, x, y - 19);
    ctx.restore();
  }
  /* bấm vào người đi đường: họ nói một câu (có giọng đọc), Kai dịch nghĩa */
  function tapTownie(w) {
    for (var i = 0; i < town.length; i++) {
      var p = town[i];
      if (Math.abs(w.x - p.x) < 40 && w.y < p.y + 10 && w.y > p.y - 110) {
        p.say = LINES[Math.floor(Math.random() * LINES.length)]; p.sayT = 3.5; p.wait = 2.5; p.talkCd = 10;
        var dx = P.x - p.x, dy = P.y - p.y; p.dir = Math.abs(dx) > Math.abs(dy) ? (dx < 0 ? 'left' : 'right') : (dy < 0 ? 'up' : 'down');
        G.say(p.say[0], 'en'); G.kaiSay('"' + p.say[0] + '" nghĩa là: ' + p.say[1]);
        return true;
      }
    }
    return false;
  }
  /* hiệu ứng: bụi chân, lá rơi, chim bay */
  function updateFx(dt) {
    for (var i = fx.length - 1; i >= 0; i--) { var f = fx[i]; f.t += dt; if (f.k === 'leaf') { f.x += f.vx * dt; f.y += f.vy * dt; f.r += dt * 2; } if (f.k === 'bird') f.x += f.vx * dt; if (f.t > f.life) fx.splice(i, 1); }
    if (scene.kind !== 'city') return;
    leafT -= dt;
    if (leafT <= 0) { leafT = 0.6 + Math.random() * 0.8; var vw = W / zoom; fx.push({ k: 'leaf', x: cam.x + Math.random() * vw, y: cam.y - 10, vx: 20 + Math.random() * 30, vy: 40 + Math.random() * 30, r: Math.random() * 6, t: 0, life: 9, c: ['#e58fa5', '#f2bf3c', '#7fbf7a'][Math.floor(Math.random() * 3)] }); }
    birdT -= dt;
    if (birdT <= 0) { birdT = 12 + Math.random() * 14; var by = cam.y + 60 + Math.random() * 200; for (var b = 0; b < 4; b++) fx.push({ k: 'bird', x: cam.x - 60 - b * 26, y: by + (b % 2) * 18 + b * 6, vx: 140, t: 0, life: 14, ph: b }); }
  }
  function drawFx(kind) {
    for (var i = 0; i < fx.length; i++) {
      var f = fx[i]; if (f.k !== kind) continue;
      if (kind === 'dust') { var a = 1 - f.t / f.life; ctx.fillStyle = 'rgba(200,190,170,' + (0.45 * a) + ')'; ctx.beginPath(); ctx.ellipse(f.x, f.y, 6 + f.t * 18, (6 + f.t * 18) * 0.45, 0, 0, 6.283); ctx.fill(); }
      if (kind === 'leaf') { ctx.save(); ctx.translate(f.x + Math.sin(f.t * 2) * 12, f.y); ctx.rotate(f.r); ctx.fillStyle = f.c; ctx.globalAlpha = Math.min(1, (f.life - f.t)); ctx.beginPath(); ctx.ellipse(0, 0, 5, 2.6, 0, 0, 6.283); ctx.fill(); ctx.restore(); }
      if (kind === 'bird') { var fl = Math.sin(f.t * 10 + f.ph) * 6; ctx.strokeStyle = 'rgba(27,33,64,.65)'; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.moveTo(f.x - 9, f.y - fl); ctx.quadraticCurveTo(f.x - 4, f.y - 2, f.x, f.y); ctx.quadraticCurveTo(f.x + 4, f.y - 2, f.x + 9, f.y - fl); ctx.stroke(); }
    }
  }
  /* lá rơi, chim bay và bóng mây trôi (vẽ trên cùng, theo camera) */
  /* ---------- thời tiết và buổi trong ngày (theo giờ Việt Nam) ----------
     Mỗi khung 3 giờ có thời tiết riêng, cố định trong khung đó: nắng / nhiều mây / mưa (khoảng 1/5 số khung).
     G.debugWeather('rain' | 'cloudy' | 'clear' | null) để xem thử. */
  var WX_FORCE = null, HOUR_FORCE = null;
  G.debugWeather = function (w, h) { WX_FORCE = w; HOUR_FORCE = h === undefined ? null : h; };
  function hourNow() { return HOUR_FORCE !== null ? HOUR_FORCE : G.vnParts().h; }
  G.weather = function () {
    if (WX_FORCE) return WX_FORCE;
    var p = G.vnParts(), seed = p.y * 1000 + p.m * 37 + p.d * 101 + Math.floor(p.h / 3) * 13;
    var r = Math.abs(Math.sin(seed * 12.9898) * 43758.5453) % 1;
    return r < 0.2 ? 'rain' : r < 0.45 ? 'cloudy' : 'clear';
  };
  function hourFrac() { if (HOUR_FORCE !== null) return HOUR_FORCE;
    if(mode3d && G.real3dOn && G.real3dOn())return G.schoolClock(performance.now()).hour;
    var p = G.vnParts(); return p.h + p.mi / 60; }
  /* thời tiết mượt theo phút: mây kéo tới dần, 40 phút trước cơn mưa trời tối sầm mây đen, gió nổi; mưa tạnh thì mây tan dần.
     { kind, cloud 0..1 (độ phủ mây), gather 0..1 (mây đen sắp mưa), rain 0..1 (độ nặng hạt) } */
  function wxKindAt(t) {
    var p = G.vnParts(t), seed = p.y * 1000 + p.m * 37 + p.d * 101 + Math.floor(p.h / 3) * 13;
    var r = Math.abs(Math.sin(seed * 12.9898) * 43758.5453) % 1;
    return r < 0.2 ? 'rain' : r < 0.45 ? 'cloudy' : 'clear';
  }
  G.wxNow = function () {
    var BASE = { clear: 0.12, cloudy: 0.55, rain: 1 };
    if (WX_FORCE) {
      if (WX_FORCE === 'gather') return { kind: 'cloudy', cloud: 0.9, gather: 0.85, rain: 0.15 };
      return { kind: WX_FORCE, cloud: BASE[WX_FORCE] || 0.12, gather: 0, rain: WX_FORCE === 'rain' ? 1 : 0 };
    }
    var now = Date.now(), p = G.vnParts(now), m = (p.h % 3) * 60 + p.mi + new Date(now).getUTCSeconds() / 60;
    var cur = wxKindAt(now), nxt = wxKindAt(now + (181 - m) * 60000), prv = wxKindAt(now - (m + 1) * 60000);
    var o = { kind: cur, cloud: BASE[cur], gather: 0, rain: cur === 'rain' ? 1 : 0 };
    if (cur === 'rain' && nxt !== 'rain' && m > 165) o.rain = Math.max(0, (180 - m) / 15);                    // mưa tạnh dần
    if (cur !== 'rain' && nxt === 'rain' && m > 140) {                                                     // mây đen kéo tới
      o.gather = Math.min(1, (m - 140) / 40); o.cloud = Math.max(o.cloud, 0.3 + o.gather * 0.7);
      if (o.gather > 0.8) o.rain = (o.gather - 0.8) / 0.2 * 0.35;                                         // lất phất trước khi mưa to
    }
    if (cur !== 'rain' && prv === 'rain' && m < 25) o.cloud = Math.max(o.cloud, 1 - m / 25 * (1 - o.cloud));  // mưa xong mây tan dần
    return o;
  };
  G.dayPart = function () {
    var h = hourNow();
    return h >= 5 && h < 10 ? 'sang' : h >= 10 && h < 14 ? 'trua' : h >= 14 && h < 17 ? 'chieu' : h >= 17 && h < 19 ? 'hoanghon' : 'toi';
  };
  var PART_NAME = { sang: 'Sáng', trua: 'Trưa', chieu: 'Chiều', hoanghon: 'Hoàng hôn', toi: 'Tối' };
  function raining() { return scene && scene.kind === 'city' && G.weather() === 'rain'; }
  /* chiếc ô cầm trong tay (vẽ bằng code). Bàn tay lấy từ G.HANDS (vị trí bàn tay trên từng hình); cán đi từ bàn tay
     lên giữa tán, tán che trên đầu và nghiêng theo cán. Cán vẽ trước người (part 'pole': nằm sau bàn tay, sau thân),
     tán và nắm tay vẽ sau người (part 'top'), nên bàn tay nắm đúng cán ô. */
  var UCOL = ['#c8553d', '#2f7a63', '#4a68d8', '#e0a43a', '#b46fc0', '#1b2140'];
  /* img: tên hình đang vẽ; X, Y, S: khung hình; flip: hình lật; dy: độ nhún khi bước; side: hình nhìn ngang */
  function holdAt(img, X, Y, S, flip, dy, side) {
    var h = (G.HANDS && G.HANDS[img]) || [68, 74, '#f6c9a8', 6];
    var hx = X + (flip ? 100 - h[0] : h[0]) * S / 100, hy = Y + h[1] * S / 100 + (dy || 0), top = Y + h[3] * S / 100 + (dy || 0);
    var cx = X + S / 2;
    // nhìn trước / sau: cán dựng sát cạnh đầu, hơi ngả ra ngoài; nhìn ngang: ngả ra sau lưng như tựa lên vai
    var ux = side ? cx + (flip ? -1 : 1) * S * 0.12 : hx + (hx >= cx ? 1 : -1) * S * 0.04;
    return { hx: hx, hy: hy, ux: ux, uy: top - S * 0.025, S: S, col: h[2], back: /_up(_w\d)?\.png$/.test(img) };
  }
  /* ô của nhân vật ghép (thân body_<áo>_<hướng>.png): x, footY, h như G.drawAvatar; phase: nhịp bước (null = đứng) */
  function avatarHold(av, x, footY, h, dir, phase) {
    var d = dir === 'right' ? 'left' : dir;
    return holdAt('body_' + av.ao + '_' + d + '.png', x - h / 2, footY - h, h, dir === 'right', phase == null ? 0 : -Math.abs(Math.sin(phase)) * h * 0.028, d === 'left');
  }
  function umbrella(u, ci, sway, part, fist) {
    var S = u.S, R = S * 0.38, lw = Math.max(2, S * 0.024), un = 'umbrella_' + (ci % 6 + 1) + '.png';
    if (G.ASSET_REV && G.ASSET_REV[un]) {   // ô vẽ giấy (đặt hình): cán ô ở bàn tay, tán che trên đầu
      // điểm cầm trên cán đặt đúng lòng bàn tay. Nhìn trước / ngang: tán vẽ trước thân (nằm sau đầu), phần cán vẽ sau thân (đè lên tay);
      // nhìn sau lưng: cả ô vẽ sau thân (ở phía người xem)
      if (!G.asset(un).ok) return;
      var im = G.asset(un).img, ih = S * 0.92, iw = ih * im.width / im.height, ag = Math.atan2(u.ux - u.hx, -(u.uy - u.hy)) * 0.5 + (sway || 0);
      var gp = (G.UMB_GRIP && G.UMB_GRIP[un]) || [0.5, 0.86, 0.72], whole = u.back ? part === 'top' : part === 'pole', grip = !u.back && part === 'top';
      if (!whole && !grip) return;
      ctx.save(); ctx.translate(u.hx, u.hy); ctx.rotate(ag);
      if (whole) ctx.drawImage(im, -iw * gp[0], -ih * gp[1], iw, ih);
      else ctx.drawImage(im, 0, im.height * gp[2], im.width, im.height * (1 - gp[2]), -iw * gp[0], -ih * gp[1] + ih * gp[2], iw, ih * (1 - gp[2]));
      ctx.restore();
      return;
    }
    var vx = u.ux - u.hx, vy = u.uy - u.hy, L = Math.sqrt(vx * vx + vy * vy), ang = Math.atan2(vx, -vy) + (sway || 0);
    ctx.save(); ctx.translate(u.hx, u.hy); ctx.rotate(ang);
    ctx.strokeStyle = '#3a2418'; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    if (part === 'pole') {
      var ext = S * 0.075, hr = S * 0.035;
      ctx.lineWidth = lw; ctx.beginPath(); ctx.moveTo(0, ext); ctx.lineTo(0, -L); ctx.stroke();      // cán
      ctx.beginPath(); ctx.arc(-hr, ext, hr, 0, Math.PI); ctx.stroke();                             // móc cong ở đuôi cán
    } else {
      var cy = -L, w = R / 2, i, a;
      ctx.fillStyle = UCOL[ci % UCOL.length]; ctx.lineWidth = Math.max(2, S * 0.026);
      ctx.beginPath(); ctx.moveTo(-R, cy); ctx.quadraticCurveTo(0, cy - R * 0.98, R, cy);         // vòm tán
      for (i = 3; i >= 0; i--) { a = -R + (i + 0.5) * w; ctx.quadraticCurveTo(a, cy - R * 0.2, a - w / 2, cy); }   // mép sóng
      ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.strokeStyle = 'rgba(255,255,255,.45)'; ctx.lineWidth = Math.max(1.5, S * 0.017);         // gân tán
      ctx.beginPath(); ctx.moveTo(0, cy - R * 0.48); ctx.lineTo(-R * 0.5, cy - R * 0.06); ctx.moveTo(0, cy - R * 0.48); ctx.lineTo(R * 0.5, cy - R * 0.06); ctx.stroke();
      ctx.fillStyle = '#3a2418'; ctx.beginPath(); ctx.arc(0, cy - R * 0.5, Math.max(2, S * 0.024), 0, 6.283); ctx.fill();   // núm
      if (fist) {   // các ngón tay nắm quanh cán (vẽ đè lên cán)
        ctx.fillStyle = u.col; ctx.strokeStyle = '#3a2418'; ctx.lineWidth = Math.max(1.5, S * 0.016);
        ctx.beginPath(); ctx.ellipse(0, 0, S * 0.03, S * 0.036, 0, 0, 6.283); ctx.fill(); ctx.stroke();
      }
    }
    ctx.restore();
  }
  /* mưa: hạt mưa rơi theo màn hình + vũng nước bắn tung toé trên mặt đất */
  var drops = [], splash = [], rainLast = 0, flashT = 0, puddles = [];
  /* vũng nước trên mặt đất (toạ độ thế giới), gợn sóng khi mưa */
  function makePuddles() {
    puddles = [];
    if (!scene || scene.kind !== 'city') return;
    for (var i = 0; i < 9; i++) { var f = freeSpot(); puddles.push({ x: f.x, y: f.y, rx: 40 + Math.random() * 50, ry: 12 + Math.random() * 10, ph: Math.random() * 6 }); }
  }
  function drawPuddles() {
    if (!raining()) return;
    var t = Date.now() / 1000;
    for (var i = 0; i < puddles.length; i++) {
      var p = puddles[i];
      ctx.fillStyle = 'rgba(120,150,190,.28)'; ctx.beginPath(); ctx.ellipse(p.x, p.y, p.rx, p.ry, 0, 0, 6.283); ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,.18)'; ctx.beginPath(); ctx.ellipse(p.x - p.rx * 0.3, p.y - p.ry * 0.3, p.rx * 0.35, p.ry * 0.25, 0, 0, 6.283); ctx.fill();
      for (var k = 0; k < 2; k++) {
        var q = ((t * 0.9 + p.ph + k * 0.5) % 1), rx = q * p.rx * 0.7, ry = q * p.ry * 0.7;
        ctx.strokeStyle = 'rgba(230,240,255,' + (0.5 * (1 - q)).toFixed(2) + ')'; ctx.lineWidth = 1.5;
        ctx.beginPath(); ctx.ellipse(p.x + (k ? p.rx * 0.3 : -p.rx * 0.2), p.y, rx, ry, 0, 0, 6.283); ctx.stroke();
      }
    }
  }
  /* đèn đường sáng lên lúc hoàng hôn và buổi tối */
  var LAMPS = {};   // đèn đường lấy từ đồ vật đèn (pc_lamp) trong từng cảnh
  function drawLamps() {
    var part = G.dayPart(); if (part !== 'toi' && part !== 'hoanghon') return;
    var L0 = LAMPS[sceneId];
    if (!L0 && scene.props) { L0 = []; for (var lp = 0; lp < scene.props.length; lp++) if (/lamp/.test(scene.props[lp].img)) L0.push([scene.props[lp].x, scene.props[lp].y - scene.props[lp].s * 0.85]); }
    if (!L0 || !L0.length) return;
    var a = (part === 'toi' ? 0.55 : 0.3) * (0.92 + Math.sin(Date.now() / 900) * 0.08);
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    for (var i = 0; i < L0.length; i++) {
      var g = ctx.createRadialGradient(L0[i][0], L0[i][1], 4, L0[i][0], L0[i][1] + 40, 170);
      g.addColorStop(0, 'rgba(255,214,140,' + a + ')'); g.addColorStop(1, 'rgba(255,214,140,0)');
      ctx.fillStyle = g; ctx.beginPath(); ctx.ellipse(L0[i][0], L0[i][1] + 40, 170, 120, 0, 0, 6.283); ctx.fill();
    }
    ctx.restore();
  }
  function drawRain(level) {
    var now = Date.now(), dt = rainLast ? Math.min(0.05, (now - rainLast) / 1000) : 0; rainLast = now;
    var want = Math.round(W * H / 4200 * (level === undefined ? 1 : level));
    if (drops.length > want) drops.length = want;
    // 3 lớp mưa: xa (mảnh, chậm, mờ) → gần (dày, nhanh, rõ); gió đổi hướng nhẹ theo thời gian
    while (drops.length < want) { var z = Math.random(); drops.push({ x: Math.random() * (W + 200) - 100, y: Math.random() * H, z: z, v: 500 + z * 700, l: 8 + z * 20 }); }
    var wind = 0.12 + Math.sin(now / 4000) * 0.08;
    ctx.save();
    var lv = level === undefined ? 1 : level, k3 = mode3d ? 0.6 : 1;   // bản 3D đã tối trời bằng ánh sáng, lớp phủ nhẹ hơn
    var sk = ctx.createLinearGradient(0, 0, 0, H); sk.addColorStop(0, 'rgba(30,40,70,' + (0.30 * lv * k3).toFixed(3) + ')'); sk.addColorStop(1, 'rgba(40,52,84,' + (0.14 * lv * k3).toFixed(3) + ')');
    ctx.fillStyle = sk; ctx.fillRect(0, 0, W, H);
    for (var layer = 0; layer < 3; layer++) {
      ctx.strokeStyle = 'rgba(215,228,255,' + (0.25 + layer * 0.2) + ')'; ctx.lineWidth = 0.8 + layer * 0.7; ctx.beginPath();
      for (var i = 0; i < drops.length; i++) {
        var d = drops[i]; if (Math.floor(d.z * 3) !== layer) continue;
        d.y += d.v * dt; d.x -= d.v * dt * wind;
        if (d.y > H) { if (layer === 2 && Math.random() < 0.35) splash.push({ x: d.x, y: H * (0.3 + Math.random() * 0.7), t: 0 }); d.y = -20; d.x = Math.random() * (W + 200) - 100; }
        ctx.moveTo(d.x, d.y); ctx.lineTo(d.x + d.l * wind, d.y - d.l);
      }
      ctx.stroke();
    }
    // chớp xa thỉnh thoảng
    if (!flashT && Math.random() < dt / 35 && (level === undefined || level > 0.6)) { flashT = 0.6; if (G.thunder) setTimeout(G.thunder, 600 + Math.random() * 1800); }
    if (flashT > 0) { flashT = Math.max(0, flashT - dt); var fa = flashT > 0.45 ? 0.35 : flashT > 0.3 ? 0.05 : flashT > 0.2 ? 0.22 : 0; if (fa) { ctx.fillStyle = 'rgba(235,240,255,' + fa + ')'; ctx.fillRect(0, 0, W, H); } }
    ctx.strokeStyle = 'rgba(220,235,255,.6)'; ctx.lineWidth = 1.2;
    for (var j = splash.length - 1; j >= 0; j--) {
      var s0 = splash[j]; s0.t += dt; if (s0.t > 0.35) { splash.splice(j, 1); continue; }
      ctx.globalAlpha = 1 - s0.t / 0.35; ctx.beginPath(); ctx.ellipse(s0.x, s0.y, 3 + s0.t * 26, 1 + s0.t * 8, 0, 0, 6.283); ctx.stroke();
    }
    ctx.restore();
  }
  /* ánh sáng theo buổi: sáng hồng nhạt, trưa sáng gắt, chiều vàng, hoàng hôn cam tím */
  function drawDayTint() {
    var part = G.dayPart(), wx = G.weather(), c = null;
    if (part === 'sang') c = ['rgba(255,196,160,.16)', 'rgba(255,230,200,0)'];
    else if (part === 'trua') c = ['rgba(255,252,225,.10)', 'rgba(255,252,225,.04)'];
    else if (part === 'chieu') c = ['rgba(255,190,100,.14)', 'rgba(255,170,80,.06)'];
    else if (part === 'hoanghon') c = ['rgba(240,120,110,.26)', 'rgba(120,80,160,.18)'];
    if (c) { var g = ctx.createLinearGradient(0, 0, 0, H); g.addColorStop(0, c[0]); g.addColorStop(1, c[1]); ctx.fillStyle = g; ctx.fillRect(0, 0, W, H); }
    if (wx === 'cloudy') { ctx.fillStyle = 'rgba(90,100,120,.10)'; ctx.fillRect(0, 0, W, H); }
  }
  var wxSaid = '';
  function weatherHint() {
    if (scene.kind !== 'city') return;
    var key = G.vnDay() + G.weather() + Math.floor(G.vnParts().h / 3);
    if (wxSaid === key) return; wxSaid = key;
    var w = G.weather();
    if (w === 'rain') setTimeout(function () { G.kaiSay('🌧 Trời mưa rồi! Người ta hay nói: "It\'s raining." · "Don\'t forget your umbrella!" (Đừng quên mang ô!)'); }, 1800);
  }
  var hudT = 0;
  function hudWeather() {
    if (Date.now() - hudT < 4000) return; hudT = Date.now();
    updateLocation();
  }
  function updateLocation(){
    var title=document.getElementById('hud-title');if(!title)return;
    var loc=scene.title;
    if(scene.kind==='classroom' && G.currentRoom)loc=G.lang()==='zh'?G.zhShort(G.currentRoom):'Phòng '+((G.ROOMS[G.currentRoom]||{}).label||G.currentRoom);
    if(scene.kind==='classroom')loc='Tầng '+(originFloor||G.studyLevel())+' · '+(fifthExam?'Thi tốt nghiệp':loc);
    title.textContent='';
    title.appendChild(G.el('span.h-user',(G.S.ten||'Sinh viên')+' · H'+G.studyLevel()+' · '+(G.lang()==='zh'?'Tiếng Trung':'Tiếng Anh')));
    title.appendChild(G.el('span.h-location',loc));
  }

  function drawSky() {
    if (scene.kind !== 'city') return;
    ctx.save();
    ctx.setTransform(dpr * zoom, 0, 0, dpr * zoom, -cam.x * dpr * zoom, -cam.y * dpr * zoom);
    var t = Date.now() / 1000;
    for (var c = 0; c < 3; c++) {   // bóng mây lướt qua mặt đất
      var cx = ((t * 18 + c * 700) % (scene.w + 800)) - 400, cy = 180 + c * 320;
      var g = ctx.createRadialGradient(cx, cy, 20, cx, cy, 260);
      g.addColorStop(0, 'rgba(20,30,60,.10)'); g.addColorStop(1, 'rgba(20,30,60,0)');
      ctx.fillStyle = g; ctx.beginPath(); ctx.ellipse(cx, cy, 300, 170, 0, 0, 6.283); ctx.fill();
    }
    drawFx('leaf'); drawFx('bird');
    var dt2 = (t * 70) % (scene.w + 600) - 300, dy2 = 260 + Math.sin(t * 1.3) * 18 + (sceneId === 'home_en' ? 200 : 0);
    if (G.asset('prop_drone.png').ok) G.drawAsset(ctx, 'prop_drone.png', dt2 - 45, dy2 - 45, 90, 90);
    ctx.restore();
  }
  /* chỗ đang đứng gần (cửa, người): vòng sáng vàng nhấp nháy */
  function drawNearGlow() {
    if (!near || seat) return;
    var a = 0.35 + Math.sin(Date.now() / 220) * 0.15;
    var g = ctx.createRadialGradient(near.x, near.y, 4, near.x, near.y, 70);
    g.addColorStop(0, 'rgba(255,213,107,' + a + ')'); g.addColorStop(1, 'rgba(255,213,107,0)');
    ctx.fillStyle = g; ctx.beginPath(); ctx.ellipse(near.x, near.y, 80, 34, 0, 0, 6.283); ctx.fill();
  }

  function doorsHere() { return G[scene.doors] || []; }

  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }

  /* ---------- vẽ ---------- */
  function draw() {
    if (mode3d) { draw3d(); return; }
    if (indoor3 && W && H) {
      updateQuest(); hudWeather();
      var room = G.currentRoom || '', info = G.ROOMS[room] || {};
      G.schoolView.draw({posing:posing,bedside:bedside,drill:drill,reading:reading,lunch:lunchTime,sofa:onSofa,id:sceneId,sc:scene,p:P,room:room,floor:scene.floor||originFloor||G.studyLevel(),transit:passage,hint:doorHint,title:fifthExam?'Thi tốt nghiệp ConnectLife':info.title || info.label,teacher:G.ROOM_TEACHER[room],
        town:town,people:people(),doors:doorsHere(),seats:seatsHere(),sat:seatedNow,chairMove:seatAnim,pull:PULL,offset:chairOff,hand:handWho,left:handLeft},W,H);
      ctx.setTransform(dpr,0,0,dpr,0,0);ctx.clearRect(0,0,W,H);

      if(fade>0){ctx.fillStyle='rgba(27,33,64,'+fade+')';ctx.fillRect(0,0,W,H);}
      return;
    }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.fillStyle = '#1b2140';
    ctx.fillRect(0, 0, W, H);
    ctx.setTransform(dpr * zoom, 0, 0, dpr * zoom, -cam.x * dpr * zoom, -cam.y * dpr * zoom);

    drawBackground();
    if (scene.kind === 'city') drawPuddles();

    // các thứ có chiều sâu: vẽ theo y tăng dần
    drawNearGlow();
    drawFx('dust');
    var items = [];
    if (scene.buildings) for (var i = 0; i < scene.buildings.length; i++) items.push({ y: scene.buildings[i].y, draw: drawBuilding, o: scene.buildings[i] });
    if (scene.props) for (var pi = 0; pi < scene.props.length; pi++) items.push({ y: scene.props[pi].y, draw: drawProp, o: scene.props[pi] });
    if (scene.kind === 'classroom' && G.currentRoom) items.push({ y: TY(), draw: drawTeacher, o: G.ROOM_TEACHER[G.currentRoom] });
    if (scene.kind === 'shop') items.push({ y: TY(), draw: drawTeacher, o: scene.npc });
    if (scene.room && G.drawRoomFront) items.push({ y: TY() + 30, draw: function () { G.drawRoomFront(ctx, scene); } });
    if (scene.lay && G.drawStandee) for (var sb = 0; sb < (scene.boards || []).length; sb++) items.push({ y: scene.boards[sb].y + 70, draw: function (b) { G.drawStandee(ctx, b); }, o: scene.boards[sb] });
    for (var ti = 0; ti < town.length; ti++) items.push({ y: town[ti].y, draw: drawTownie, o: town[ti] });
    if (G.KAI_FOLLOW && G.S.nhanVat !== 'kai' && !kaiSeated) items.push({ y: K.y, draw: drawKai });
    if (scene.kind === 'classroom') seatItems(items);   // chơi bằng Kai thì không có robot đi theo
    var PP = people(); for (var pk = 0; pk < PP.length; pk++) items.push({ y: PP[pk].y, draw: drawPerson, o: PP[pk] });
    if (scene.gates) for (var gk = 0; gk < scene.gates.length; gk++) items.push({ y: scene.gates[gk].y, draw: drawGate, o: scene.gates[gk] });
    if (!seatedNow) items.push({ y: P.y, draw: function () { ctx.save(); ctx.translate(0, -64 * G.jumpLift); drawPlayer(); ctx.restore(); } });
    human3 = G.R3 && G.R3.roomFrame && G.W3D && G.W3D.can() ? G.R3.roomFrame() : null;
    items.sort(function (a, b) { return a.y - b.y; });
    for (var j = 0; j < items.length; j++) items[j].draw(items[j].o);
    if (scene.buildings) for (var bl = 0; bl < scene.buildings.length; bl++) drawBuildingLabel(scene.buildings[bl]);
    // huy hiệu trên đầu nhân vật: anh Han bỏ 29/12/2026 ("không đẹp"); huy hiệu vẫn xem ở Hồ sơ
    if (!seat && G.S.ten) nameTag(G.S.ten, P.x, P.y - (raining() ? 180 : 124));

    if (scene.kind === 'hall') drawDoorPlates();
    updateQuest();
    if (target) { ctx.strokeStyle = 'rgba(255,255,255,.8)'; ctx.lineWidth = 3; ctx.beginPath(); ctx.ellipse(target.x, target.y, 16, 8, 0, 0, 6.283); ctx.stroke(); }

    // ngày và đêm theo giờ Việt Nam
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    var hr = hourNow();
    var night = scene.kind === 'city' ? (hr >= 19 || hr < 5 ? 0.42 : hr >= 18 ? 0.22 : hr < 6 ? 0.22 : 0) : 0;
    drawSky();
    if (scene.kind === 'city') {
      ctx.save(); ctx.setTransform(dpr * zoom, 0, 0, dpr * zoom, -cam.x * dpr * zoom, -cam.y * dpr * zoom); drawLamps(); ctx.restore();
      drawDayTint(); if (raining()) drawRain();
    }
    hudWeather();
    if (night) {
      // ban đêm: trời tối, quanh nhân vật có quầng sáng như đèn đường
      var px = (P.x - cam.x) * zoom, py = (P.y - 50 - cam.y) * zoom;
      var gn = ctx.createRadialGradient(px, py, 40, px, py, Math.max(W, H) * 0.55);
      gn.addColorStop(0, 'rgba(20,24,60,0)'); gn.addColorStop(1, 'rgba(20,24,60,' + night + ')');
      ctx.fillStyle = gn; ctx.fillRect(0, 0, W, H);
    }
    // viền tối nhẹ quanh màn hình cho có chiều sâu
    var vg = ctx.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.45, W / 2, H / 2, Math.max(W, H) * 0.78);
    vg.addColorStop(0, 'rgba(10,12,30,0)'); vg.addColorStop(1, 'rgba(10,12,30,.28)');
    ctx.fillStyle = vg; ctx.fillRect(0, 0, W, H);
    drawGoalMark();
    if (G.drawRadar) G.drawRadar({ scene: scene, id: sceneId, P: P, goal: navGoal() || curGoal, people: people(), talked: talkedToday, dpr: dpr, out: outNow });
    if (fade > 0) { ctx.fillStyle = 'rgba(27,33,64,' + fade + ')'; ctx.fillRect(0, 0, W, H); }
  }

  /* bản đồ 3D vẽ thành phố; tấm canvas 2D phía trên chỉ còn vẽ chữ nói, huy hiệu, mưa, mũi tên nhiệm vụ, bản đồ nhỏ */
  function playerWho() { return G.S.nhanVat === 'custom' && G.S.avatar ? 'custom' : (G.S.nhanVat || 'han'); }
  function draw3d() {
    var wx = G.wxNow();
    if((sceneId==='campus_en'||sceneId==='center_zh') && G.real3dOn && G.real3dOn()){
      var clock=G.schoolClock(performance.now()), loc=document.querySelector('#hud-title .h-location');
      var street=G.country().schoolStreet,origin=G.WORLD3D[sceneId];
      var districtName=street&&street.location(P.x+origin.ox,P.y+origin.oy)||scene.title;
      var label=districtName+' · '+('0'+Math.floor(clock.hour)).slice(-2)+':'+('0'+Math.floor(clock.hour%1*60)).slice(-2);
      if(loc && loc.textContent!==label)loc.textContent=label;
    }
    G.W3D.frame({ id: sceneId, P: { x: P.x, y: P.y, dir: P.dir, moving: P.moving, t: P.t, hidden: riding === 'go' }, K: K, who: playerWho(), hour: hourFrac(), wx: wx, near: riding ? null : near, goal: riding ? null : navGoal() || curGoal, tap: tap3, dt: lastDt });
    tap3 = null;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.clearRect(0, 0, W, H);
    updateQuest();
    var tw = G.W3D.walkers(), i, pr;
    for (i = 0; i < tw.length; i++) {   // người đi đường nói chuyện
      var w = tw[i]; if (!(w.sayT > 0 && w.say)) continue;
      pr = G.W3D.project(null, w.x * 100, w.z * 100, 128); if (!pr || !pr.vis) continue;
      ctx.setTransform(dpr * pr.k * 1.1, 0, 0, dpr * pr.k * 1.1, dpr * pr.x, dpr * pr.y); bubble(0, 0, w.say[0], Math.min(1, w.sayT * 2));
    }
    if (G.S.ten && !riding) {   // tắt (xem trên)
      pr = G.W3D.project(sceneId, P.x, P.y, raining() ? 160 : 112,true);
      if (pr && pr.vis) { ctx.setTransform(dpr * pr.k, 0, 0, dpr * pr.k, dpr * pr.x, dpr * pr.y); nameTag(G.S.ten, 0, -16); }
    }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    if (wx.rain > 0.02) drawRain(wx.rain);
    hudWeather();
    var vg = ctx.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.45, W / 2, H / 2, Math.max(W, H) * 0.78);
    vg.addColorStop(0, 'rgba(70,45,15,0)'); vg.addColorStop(1, 'rgba(70,45,15,.22)');
    ctx.fillStyle = vg; ctx.fillRect(0, 0, W, H);
    if (curGoal && !riding) {   // đích ngoài màn hình: mũi tên ở mép chỉ hướng
      pr = G.W3D.project(sceneId, curGoal.x, curGoal.y, curGoal.h || 150);
      var m = 36, top = 110, bot = 40;
      if (pr && !(pr.vis && pr.x > m && pr.x < W - m && pr.y > top && pr.y < H - bot)) {
        var sx = pr.vis ? pr.x : W - pr.x, sy = pr.vis ? pr.y : H + 400;
        var cx = W / 2, cy = (top + H - bot) / 2, dx = sx - cx, dy = sy - cy;
        var k = Math.min(Math.abs((W / 2 - m) / (dx || 1e-6)), Math.abs(((H - top - bot) / 2) / (dy || 1e-6)));
        ctx.save(); ctx.translate(cx + dx * k, cy + dy * k); ctx.rotate(Math.atan2(dy, dx));
        ctx.fillStyle = 'rgba(200,85,61,.95)'; ctx.strokeStyle = '#fff'; ctx.lineWidth = 3;
        ctx.beginPath(); ctx.moveTo(18, 0); ctx.lineTo(-12, -14); ctx.lineTo(-6, 0); ctx.lineTo(-12, 14); ctx.closePath(); ctx.fill(); ctx.stroke();
        ctx.restore();
      }
    }
    if (G.drawRadar) G.drawRadar({ scene: scene, id: sceneId, P: P, goal: navGoal() || curGoal, people: people(), talked: talkedToday, dpr: dpr, out: outNow });
    if (fade > 0) { ctx.fillStyle = 'rgba(27,33,64,' + fade + ')'; ctx.fillRect(0, 0, W, H); }
  }
  /* người đi đường trong bản 3D: tự chào khi đi ngang, bấm vào thì nói một câu (có giọng đọc), Kai dịch nghĩa */
  function sayLine(w, tapped) {
    var LL = raining() && Math.random() < 0.6 ? RAIN_LINES : LINES;
    w.say = LL[Math.floor(Math.random() * LL.length)]; w.sayT = tapped ? 3.5 : 3; w.wait = tapped ? 2.5 : 1.5; w.talkCd = tapped ? 10 : w.talkCd;
    if (tapped) { G.say(w.say[0], 'en'); G.kaiSay('"' + w.say[0] + '" nghĩa là: ' + w.say[1]); }
  }
  if (G.W3D) G.W3D.greet = function (w) { sayLine(w, false); };
  function tap3d(cx, cy) {
    if (riding) return;
    var r = cv.getBoundingClientRect(), pk = G.W3D.pick(cx - r.left, cy - r.top); if (!pk) return;
    if (pk.kind === 'walker') { sayLine(pk.w, true); return; }
    var a = G.WORLD3D[sceneId], lx, ly;
    if (pk.kind === 'ground') { lx = pk.gx - a.ox; ly = pk.gy - a.oy; }
    else { var b = G.WORLD3D[pk.id]; lx = pk.x + b.ox - a.ox; ly = pk.y + b.oy - a.oy; }
    questWalk = false; navStop();
    var ts = triggers(), hit = null, bd = 1e9;
    for (var i = 0; i < ts.length; i++) {
      var t = ts[i], dx = lx - t.x, dy = ly - t.y, d = Math.sqrt(dx * dx + dy * dy);
      var lim = pk.kind === 'ground' ? (t.npc ? 70 : 60) : 150;
      if (d < lim && d < bd) { bd = d; hit = t; }
    }
    if (hit) { tap3 = { x: hit.x, y: hit.y }; goTo(hit.x, hit.y + 10, hit.act, hit.label); }
    else { tap3 = { x: lx, y: ly }; goTo(lx, ly); }
  }

  function drawBackground() {
    if (scene.room && G.drawRoom) { G.drawRoom(ctx, scene); return; }   // tiệm vẽ bằng code
    var a = G.asset(scene.bg);
    if (a.ok) { ctx.drawImage(a.img, 0, 0, scene.w, scene.h); return; }
    // nền tạm vẽ bằng code, kèm tên file cần đặt
    if (scene.kind === 'city') {
      ctx.fillStyle = '#cfe3c8'; ctx.fillRect(0, 0, scene.w, scene.h);
    } else {
      ctx.fillStyle = '#efe4d2'; ctx.fillRect(0, 0, scene.w, scene.h);
      ctx.fillStyle = '#d9c7a8'; ctx.fillRect(0, 0, scene.w, 400);
      ctx.fillStyle = '#c8b28c'; ctx.fillRect(0, 392, scene.w, 10);
      ctx.fillStyle = '#b89a6c'; ctx.fillRect(708, 990, 120, 34);
      if (scene.kind === 'hall') { var DD = doorsHere(); for (var d = 0; d < DD.length; d++) G.drawPlaceholder(ctx, G.roomOpen(d, DD) ? 'door_open.png' : 'door_locked.png', DD[d].x - 70, 120, 140, 190); }
      if (scene.kind === 'classroom') { ctx.fillStyle = '#2f5d50'; ctx.fillRect(468, 120, 600, 230); }
    }
    ctx.save();
    ctx.font = '600 22px -apple-system, system-ui, sans-serif';
    ctx.fillStyle = 'rgba(27,33,64,.7)';
    ctx.textAlign = 'left';
    ctx.fillText('Ảnh tạm · cần file: ' + scene.bg, 24, scene.kind === 'city' ? 40 : 440);
    ctx.restore();
  }

  function drawBuilding(b) {
    var S = b.s || 300;
    if (b.s) shadow(b.x, b.y - 4, S * 0.36);   // nhà giấy: bóng mềm dưới đế
    G.drawAsset(ctx, b.img, b.x - S / 2, b.y + 2.5 - S * 0.975, S, S);   // chân hình (97,5% khung) đặt ở b.y
  }
  /* biển tên nhà vẽ sau cùng để nhân vật không che chữ */
  function drawBuildingLabel(b) {
    var label = b.name, w = Math.max(110, label.length * 13 + 30);
    // nhân vật đứng đè lên biển tên thì biển mờ đi để thấy mặt nhân vật
    var over = Math.abs(P.x - b.x) < w / 2 + 30 && P.y > b.y + 8 && P.y - 120 < b.y + 42;
    ctx.save(); if (over) ctx.globalAlpha = 0.3;
    ctx.fillStyle = b.go ? 'rgba(200,85,61,.95)' : 'rgba(27,33,64,.82)';
    G.roundRect(ctx, b.x - w / 2, b.y + 8, w, 34, 17); ctx.fill();
    ctx.fillStyle = '#fff'; ctx.font = '700 18px -apple-system, system-ui, sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(label, b.x, b.y + 26);
    ctx.restore();
  }

  function shadow(x, y, r) { ctx.fillStyle = 'rgba(0,0,0,.18)'; ctx.beginPath(); ctx.ellipse(x, y, r, r * 0.38, 0, 0, 6.283); ctx.fill(); }

  /* người đứng trên bản đồ để nói chuyện (G.PEOPLE): mẹ, hàng xóm, xe bánh, du khách, bảo vệ, cổng trường */
  function people() { return ((G.PEOPLE && G.PEOPLE[sceneId]) || []).filter(function (o) { return !guideOff(o); }); }
  function talkedToday(life) { var d = G.today(); return !!(d.sang && d.sang[life]); }
  /* xe bánh nhỏ vẽ bằng code: phía sau (cột, mái sọc) vẽ trước người bán, quầy vẽ sau để người bán đứng sau quầy */
  function drawStallBack(o) {
    var x = o.x, y = o.y - 6;
    ctx.save();
    ctx.fillStyle = 'rgba(0,0,0,.16)'; ctx.beginPath(); ctx.ellipse(x, y + 10, 92, 18, 0, 0, 6.283); ctx.fill();
    ctx.fillStyle = '#3a2418'; ctx.fillRect(x - 78, y - 150, 6, 100); ctx.fillRect(x + 72, y - 150, 6, 100);
    ctx.strokeStyle = '#3a2418'; ctx.lineWidth = 4;
    for (var i = 0; i < 6; i++) { ctx.fillStyle = i % 2 ? '#f8f4ee' : '#c8553d'; ctx.fillRect(x - 84 + i * 28, y - 176, 28, 28); }
    ctx.strokeRect(x - 84, y - 176, 168, 28);
    ctx.restore();
  }
  function drawStallFront(o) {
    var x = o.x, y = o.y - 6;
    ctx.save();
    ctx.fillStyle = '#f8f4ee'; ctx.strokeStyle = '#3a2418'; ctx.lineWidth = 4;
    G.roundRect(ctx, x - 80, y - 58, 160, 64, 12); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#2f7a63'; G.roundRect(ctx, x - 80, y - 10, 160, 16, 6); ctx.fill();
    ctx.font = '700 15px -apple-system, system-ui, sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillStyle = '#c8553d'; ctx.fillText((o.icon || '🥐') + ' ' + o.stall, x, y - 32);
    ctx.restore();
  }
  /* biển chỉ đường ở cổng sang khu khác */
  function drawGate(g) {
    if (g.tag) { nameTag(g.sign, g.tag.x, g.tag.y); return; }   // cổng có sẵn trong ảnh (cửa thang máy): chỉ hiện tên
    var x = g.x + (g.side === 'left' ? 26 : -26), y = g.y, t = Date.now() / 1000;
    ctx.save();
    shadow(x, y, 14);
    ctx.fillStyle = '#6b4226'; ctx.strokeStyle = '#3a2418'; ctx.lineWidth = 3; ctx.fillRect(x - 5, y - 112, 10, 112); ctx.strokeRect(x - 5, y - 112, 10, 112);
    ctx.font = '800 18px -apple-system, system-ui, sans-serif'; var w = ctx.measureText(g.sign).width + 28;
    var bx = Math.max(6, Math.min(scene.w - w - 6, x - w / 2));
    ctx.fillStyle = '#f8f2eb'; ctx.lineWidth = 4; G.roundRect(ctx, bx, y - 150, w, 42, 12); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#c8553d'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(g.sign, bx + w / 2, y - 128);
    // mũi tên nhấp nháy dưới đất chỉ hướng đi tiếp
    var dx = g.side === 'left' ? -1 : 1, ax = g.x + dx * (8 + Math.sin(t * 4) * 6);
    ctx.fillStyle = 'rgba(200,85,61,' + (0.55 + Math.sin(t * 4) * 0.25).toFixed(2) + ')';
    ctx.beginPath(); ctx.moveTo(ax + dx * 22, y + 18); ctx.lineTo(ax - dx * 6, y + 4); ctx.lineTo(ax - dx * 6, y + 32); ctx.closePath(); ctx.fill();
    ctx.restore();
  }
  function talkBubble(x, y) {
    var t = Date.now() / 1000, by = y + Math.sin(t * 3 + x) * 4;
    var a = G.asset('talk_bubble_paper.png');   // bong bóng chat kiểu giấy (hình đặt, Đơn N)
    if (a && a.ok) ctx.drawImage(a.img, x - 22, by - 22, 44, 44);
  }
  function nameTag(text, x, y) {
    ctx.save(); ctx.font = '700 15px -apple-system, system-ui, sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    var w = ctx.measureText(text).width + 18; ctx.fillStyle = 'rgba(27,33,64,.8)'; G.roundRect(ctx, x - w / 2, y - 12, w, 24, 12); ctx.fill();
    ctx.fillStyle = '#fff'; ctx.fillText(text, x, y); ctx.restore();
  }
  /* tiệm nhỏ có hình toà nhà: vẽ toà nhà thay cho quầy, người bán ở bên trong */
  function drawShopHouse(o) {
    var S = o.bs || 210;
    G.drawAsset(ctx, o.bimg, o.x - S / 2, o.y + 14 - S, S, S);
    if (!talkedToday(o.life)) talkBubble(o.x + S * 0.37, o.y - S + 24);
    nameTag((o.icon || '') + ' ' + o.stall, o.x, o.y + 28);
  }
  /* NPC có ảnh riêng (ChatGPT) thì dùng ảnh, chưa có thì ghép từ lớp hình */
  function npcImg(n) { return n.img || null; }   // có ảnh riêng thì luôn dùng ảnh (đang tải thì chưa vẽ, không hiện nhân vật ghép)
  function drawPerson(o) {
    var n = G.NPCS[o.npc]; if (!n) return;
    if (o.bimg && G.asset(o.bimg).ok) { drawShopHouse(o); return; }
    var im = npcImg(n); if (!im && !n.av) return;
    if (o.stall && !o.simg) drawStallBack(o);
    var dx = P.x - o.x, dy = P.y - o.y, close = dx * dx + dy * dy < 200 * 200;
    var dir = close ? (Math.abs(dx) > Math.abs(dy) ? (dx < 0 ? 'left' : 'right') : (dy < 0 ? 'up' : 'down')) : o.dir;
    var py = o.stall ? o.y - (o.simg ? 58 : 40) : o.y;   // người bán đứng sau quầy
    var top = im ? 138 : 118;
    shadow(o.x, py, 20);
    var u = raining() && !o.stall ? (im ? holdAt(im, o.x - 62, py + 4 - 124, 124, false, 0, false) : avatarHold(n.av, o.x, py + 4, 104, dir, null)) : null;
    if (u) umbrella(u, (o.x >> 3) % 6, 0, 'pole');
    if (human3) human3(ctx, o.npc, o.x, py, 142, o.pmov ? o.pdir : dir, o.pmov, false);
    else if (o.pmov) G.walkSprite(ctx, 'walk_' + o.npc, o.x, py + 4, 124, o.pdir, o.pt * STEP_RATE, true);   // đang đi dạo: khung bước nhìn ngang
    else if (!o.stall && G.hasWalk('walk_' + o.npc, 'down')) G.walkSprite(ctx, 'walk_' + o.npc, o.x, py + 4, 124, o.pmov ? o.pdir : dir, 0, false);   // có bộ khung bước đủ 3 hướng: đứng cũng dùng hình đó (không đế giấy), quay mặt về phía người chơi
    else if (im) G.hopDraw(ctx, function (c, X, Y, S) { G.drawAsset(c, im, X, Y, S, S); }, o.x, py + 4, 124, 0, false);
    else G.drawAvatar(ctx, n.av, o.x, py + 4, 104, dir, 0, false);
    if (u) umbrella(u, (o.x >> 3) % 6, 0, 'top', im || dir !== 'up');
    if (o.stall) { if (o.simg) { var cs = o.ss || 280; G.drawAsset(ctx, o.simg, o.x - cs / 2, o.y + 12 - cs * 0.975, cs, cs); } else drawStallFront(o); py = o.y + 6; }   // quầy hình giấy vẽ trước người bán; tên nằm dưới quầy
    // bong bóng 💬 nhấp nhô khi hôm nay chưa nói chuyện
    if (!o.guide && !talkedToday(o.life)) talkBubble(o.x, o.stall ? o.y - 210 : py - top);
    nameTag(n.name, o.x, py + 22);
  }
  /* lộ trình buổi sáng: ở nhà với mẹ → chào hàng xóm → mua bánh sáng (mỗi ngày gợi ý một lần) */
  var MORNING = ['en-home', 'en-neighbor', 'en-bakery'];
  function morningNext() {
    for (var i = 0; i < MORNING.length; i++) if (G.LIFE[MORNING[i]] && !talkedToday(MORNING[i])) return MORNING[i];
    return null;
  }
  function personOf(life) { var PP = people(); for (var i = 0; i < PP.length; i++) if (PP[i].life === life) return PP[i]; return null; }

  function drawPlayer() {
    if (human3) { shadow(P.x, P.y, 24); human3(ctx, 'me', P.x, P.y, 148, P.dir, P.moving, false); return; }
    // bóng dưới chân co giãn theo nhịp bước
    var sh = P.moving ? 1 - Math.abs(Math.sin(P.t * 14)) * 0.12 : 1;
    if (G.S.nhanVat === 'custom' && G.S.avatar) {
      shadow(P.x, P.y, 24 * sh);
      var ua = raining() ? avatarHold(G.S.avatar, P.x, P.y + 4, 112, P.dir, P.moving ? P.t * 14 : null) : null, swa = P.moving ? Math.sin(P.t * 14) * 0.035 : 0;
      if (ua) umbrella(ua, 0, swa, 'pole');
      G.drawAvatar(ctx, G.S.avatar, P.x, P.y + 4, 112, P.dir, P.t * 14, P.moving);
      if (ua) umbrella(ua, 0, swa, 'top', P.dir !== 'up');
      return;
    }
    var who = G.S.nhanVat || 'han';
    if (who === 'kai' && G.hasWalk('kai', 'down')) {   // chơi bằng robot Kai: có khung bước 3 hướng thì đi bằng chân như Han
      var kd0 = P.dir === 'right' ? 'left' : P.dir, kraw = raining(), kname = 'kai_' + kd0 + '.png';
      shadow(P.x, P.y, 22 * sh);
      var kuu = kraw ? holdAt(kname, P.x - 52, P.y + 4 - 104, 104, P.dir === 'right', P.moving ? -G.hopLift(104, P.t * 14, true) : 0, kd0 === 'left') : null;
      if (kuu) umbrella(kuu, 3, 0, 'pole');
      G.walkSprite(ctx, 'kai', P.x, P.y + 4, 104, P.dir, P.t * STEP_RATE, P.moving, kraw);
      if (kuu) umbrella(kuu, 3, 0, 'top', kd0 !== 'up');
      return;
    }
    if (who === 'kai') {   // chơi bằng robot Kai: dùng hình Kai 3 hướng, to hơn khi đi theo
      var kd = P.dir, kside = kd === 'left' || kd === 'right';
      var kn = kd === 'up' && G.asset('kai_up.png').ok ? 'kai_up.png' : kside && G.asset('kai_left.png').ok ? 'kai_left.png' : 'kai_follow.png';
      var kf = kn === 'kai_left.png' ? kd === 'right' : kd === 'left';
      var kb = G.hopLift(104, P.t * 14, P.moving);
      shadow(P.x, P.y, 22 * sh);
      var ku = raining() ? holdAt(kn, P.x - 52, P.y + 4 - 104 - kb, 104, kf, 0, kn === 'kai_left.png') : null;
      if (ku) umbrella(ku, 3, 0, 'pole');
      G.hopDraw(ctx, function (c, X, Y, S) { G.drawAsset(c, kn, X, Y, S, S, kf); }, P.x, P.y + 4, 104, P.t * 14, P.moving);
      if (ku) umbrella(ku, 3, 0, 'top', kd !== 'up');
      return;
    }
    var dir = P.dir === 'right' ? 'left' : P.dir, flip = P.dir === 'right';
    var name = 'player_' + who + '_' + dir + '.png';
    shadow(P.x, P.y, 26 * sh);
    var rain = raining(), base = 'player_' + who;
    var u = rain ? holdAt(name, P.x - 60, P.y + 8 - 120, 120, flip, P.moving ? -G.hopLift(120, P.t * 14, true) : 0, dir === 'left') : null;
    var sw = P.moving ? Math.sin(P.t * 14) * 0.07 : 0;   // ô lắc cùng nhịp
    if (u) umbrella(u, 0, sw, 'pole');
    // có khung bước (đánh tay, đánh chân) thì dùng; trời mưa cầm ô hoặc chưa có khung thì đi nhún nhảy
    G.walkSprite(ctx, base, P.x, P.y + 8, 120, P.dir, P.t * STEP_RATE, P.moving, rain);
    if (u) umbrella(u, 0, sw, 'top', dir !== 'up');
  }
  function drawKai() {
    if (human3) { human3(ctx, 'kai', K.x, K.y, 108, K.dir, K.moving, false); return; }
    var dir = K.dir || 'down';
    shadow(K.x, K.y, 16);
    // có hình riêng từng hướng (kai_up / kai_left) thì dùng; chưa có thì lật hình mặt trước theo hướng đi
    var side = dir === 'left' || dir === 'right';
    var bud = G.buddy ? G.buddy() : 'kai';   // Trường Lạc trấn: rồng con Tiểu Long đi theo
    if (G.hasWalk(bud, 'down')) { G.walkSprite(ctx, bud, K.x, K.y + 3, 84, dir, (K.t || 0) * STEP_RATE, K.moving); return; }   // Kai có chân: bước như Han
    var name = dir === 'up' && G.asset('kai_up.png').ok ? 'kai_up.png' : side && G.asset('kai_left.png').ok ? 'kai_left.png' : 'kai_follow.png';
    var flip = name === 'kai_left.png' ? dir === 'right' : dir === 'left';
    G.hopDraw(ctx, function (c, X, Y, S) { G.drawAsset(c, name, X, Y, S, S, flip); }, K.x, K.y + 3, 82, (K.t || 0) * 14, K.moving);   // robot: nhún nhảy (hình đã bỏ đám cỏ: thân chạm bóng)
  }
  function drawTeacher(id) {
    var n = G.NPCS[id];
    var tx = TX(), ty = TY();
    shadow(tx, ty, 34);
    var im = npcImg(n);
    if (human3) human3(ctx, id, tx, ty, 160, 'down', false, false);
    else if (im) G.hopDraw(ctx, function (c, X, Y, S) { G.drawAsset(c, im, X, Y, S, S); }, tx, ty, 170, 0, false);
    else if (n.av) G.drawAvatar(ctx, n.av, tx, ty + 4, 150, 'down', 0, false);
    var ly = scene.lay ? ty - 186 : ty + 8;   // tiệm có ảnh: quầy che phía dưới nên tên đặt trên đầu
    ctx.fillStyle = 'rgba(27,33,64,.85)';
    G.roundRect(ctx, tx - 70, ly, 140, 30, 15); ctx.fill();
    ctx.fillStyle = '#fff'; ctx.font = '700 17px -apple-system, system-ui, sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(n.name, tx, ly + 15);
  }
  function drawDoorPlates() {
    var DR = doorsHere();
    for (var d = 0; d < DR.length; d++) {
      var door = DR[d], open = G.roomOpen(d, DR), p = G.S.phong[door.room], rg = G.ROOMS[door.room];
      var stars = p ? (p.sao === 3 ? '★★★' : p.sao === 2 ? '★★☆' : p.sao === 1 ? '★☆☆' : '') : '';
      if (rg && rg.group) { var dn = 0; for (var q = 0; q < rg.group.length; q++) if (G.roomPassed(rg.group[q])) dn++; stars = dn ? dn + '/' + rg.group.length + ' buổi' : ''; }
      // khoá xích trên cửa chưa mở (có hình door_lock.png thì vẽ, chưa có thì chỉ hiện biển 🔒)
      if (!open && G.asset('door_lock.png').ok) G.drawAsset(ctx, 'door_lock.png', door.x - 70, scene.plateY ? 175 : 120, 140, 140);
      ctx.fillStyle = open ? 'rgba(47,122,99,.95)' : 'rgba(27,33,64,.85)';
      var py = scene.plateY || 250;   // biển tên phòng: hành lang mới đặt ở tấm biển trên cửa
      var dx0 = door.px || door.x;
      G.roundRect(ctx, dx0 - 64, py, 128, 50, 12); ctx.fill();
      ctx.fillStyle = '#fff'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.font = '800 19px -apple-system, system-ui, sans-serif';
      var lbl = door.label + (open ? '' : ' · khoá');
      if (ctx.measureText(lbl).width > 118) ctx.font = '800 15px -apple-system, system-ui, sans-serif';
      ctx.fillText(lbl, dx0, py + 16);
      ctx.font = '600 15px -apple-system, system-ui, sans-serif';
      ctx.fillStyle = '#ffd56b';
      ctx.fillText(stars || (open ? 'Đang mở' : 'Khoá'), dx0, py + 37);
    }
  }

  /* ---------- điều khiển ---------- */
  function toWorld(cx, cy) { var r = cv.getBoundingClientRect(); return { x: (cx - r.left) / zoom + cam.x, y: (cy - r.top) / zoom + cam.y }; }

  function tapAt(cx, cy) {
    if (mode3d) { tap3d(cx, cy); return; }
    if(passage)return;
    var rect=cv.getBoundingClientRect();
    var w = indoor3 ? G.schoolView.point(cx-rect.left, cy-rect.top, W, H) : toWorld(cx, cy); navStop();
    if (seat) {   // đang ngồi: chạm cô giáo / thầy giáo thì học tiếp, chạm chỗ khác thì đứng dậy đi tới đó
      if (G.currentRoom && Math.abs(w.x - TX()) < 120 && w.y < TY() + 60 && w.y > TY() - 260) { studyHere(); return; }
      G.standUp();
    }
    if (tapTownie(w)) return;
    var ts = triggers(), hit = null;
    for (var i = 0; i < ts.length; i++) {
      var t = ts[i];
      // chạm vào nhà / cửa / NPC: đi tới rồi làm luôn
      var dx = w.x - t.x, dy = w.y - t.y;
      var hitR = t.npc ? 120 : t.door ? 110 : 90;
      if (t.board) { if (Math.abs(w.x - t.board.x) < 110 && Math.abs(w.y - t.board.y) < 90) { hit = t; break; } continue; }   // bấm thẳng vào bảng trên tường
      if (Math.abs(dx) < hitR && dy > -(t.tall ? t.tall + 40 : 260) && dy < 60) { hit = t; break; }
    }
    if (hit && scene.kind === 'classroom' && hit.npc && !seat && G.SEATS && G.SEATS[sceneId]) { hit.act(); return; }   // chạm thầy cô: đi thẳng tới ghế ngồi học
    if (hit) goTo(hit.x, hit.y + (scene.kind === 'city' ? 10 : 0), hit.act, hit.label);
    else goTo(w.x, w.y);
  }

  function bindInput() {
    /* Cần điều khiển nổi: chạm và kéo ở nửa trái màn hình (phần dưới) thì cần hiện ngay dưới ngón tay; chạm nhẹ (không kéo)
       vẫn là bấm đi tới chỗ đó như cũ. Kéo quá vành thì đế trượt theo ngón tay (không phải nhấc tay đặt lại).
       Vùng chết nhỏ ở giữa; kéo quá 60% vành là chạy hết tốc. Theo đúng ngón tay đã chạm (chạm thêm nút khác không bị nhảy). */
    var play = document.getElementById('play'), base = document.getElementById('joy'), knob = document.getElementById('joy-knob');
    var JR = 60, DZ = 0.16, jid = null, jx = 0, jy = 0, jsx = 0, jsy = 0, jlive = false, eatClick = 0, lastQ = { x: -999, y: -999 };
    function rel(t) { var r = play.getBoundingClientRect(); return { x: t.clientX - r.left, y: t.clientY - r.top }; }
    function inZone(q) { var w = play.clientWidth, h = play.clientHeight; return q.x < w * 0.45 && q.y > h * 0.3; }
    function place() { base.style.left = (jx - JR) + 'px'; base.style.top = (jy - JR) + 'px'; base.style.bottom = 'auto'; }
    function aim(q) {
      var dx = q.x - jx, dy = q.y - jy, m = Math.sqrt(dx * dx + dy * dy);
      if (m > JR) { var k = (m - JR) / m; jx += dx * k; jy += dy * k; place(); dx = q.x - jx; dy = q.y - jy; m = JR; }
      knob.style.transform = 'translate(' + dx + 'px,' + dy + 'px)';
      var n = m / JR;
      if (n < DZ) { joy.dx = 0; joy.dy = 0; arrows(0, 0, false); return; }
      arrows(dx, dy, true);
      var sp = 0.4 + 0.6 * Math.min(1, (n - DZ) / (0.6 - DZ));   // nhích nhẹ là đi chậm, kéo quá 60% là hết tốc
      joy.dx = dx / m * sp; joy.dy = dy / m * sp;
    }
    /* cần điều khiển kính trong suốt, 4 mũi tên kiểu game MOBA (anh Han 18/12/2026, thay đế giấy): mũi tên hướng đang đi sáng lên */
    var JC = 'joy glass', ARS = base.querySelectorAll('.joy-ar'), arOn = '';
    function arrows(dx, dy, on) {
      var k = !on ? '' : Math.abs(dx) > Math.abs(dy) * 0.6 ? (dx > 0 ? 'r' : 'l') : '';
      if (on && Math.abs(dy) > Math.abs(dx) * 0.6) k += dy > 0 ? 'd' : 'u';
      if (k === arOn) return; arOn = k;
      for (var i = 0; i < ARS.length; i++) { var c = ARS[i].className.split(' ')[1]; ARS[i].classList.toggle('on', k.indexOf(c) >= 0); }
    }
    function goLive(cx, cy) { JR = (base.offsetWidth / 2) || 60; jlive = true; joy.on = true; jx = cx; jy = cy; place(); base.className = JC + ' live'; }
    function je() {
      if (jlive) eatClick = Date.now() + 400;   // bỏ cú bấm (nếu có) ngay chỗ vừa thả cần
      jid = null; jlive = false; joy.on = false; joy.dx = 0; joy.dy = 0; arrows(0, 0, false);
      knob.style.transform = ''; base.className = JC; base.style.left = ''; base.style.top = ''; base.style.bottom = '';
    }
    function find(e) { for (var i = 0; i < e.changedTouches.length; i++) if (e.changedTouches[i].identifier === jid) return e.changedTouches[i]; return null; }
    function tmove(e) {
      if (jid === null) return;
      var t = find(e); if (!t) return;
      var q = rel(t);
      if (!jlive) { if (Math.abs(q.x - jsx) + Math.abs(q.y - jsy) < 10) return; goLive(jsx, jsy); }
      lastQ = q; aim(q); e.preventDefault();
    }
    function tend(e) { if (jid !== null && find(e)) je(); }
    cv.addEventListener('touchstart', function (e) {
      if (jid !== null) return;
      var t = e.changedTouches[0], q = rel(t);
      if (!inZone(q)) return;
      jid = t.identifier; jsx = q.x; jsy = q.y; jlive = false;
    }, { passive: true });
    base.addEventListener('touchstart', function (e) {
      if (jid !== null) return;
      var t = e.changedTouches[0], r = base.getBoundingClientRect(), pr = play.getBoundingClientRect();
      jid = t.identifier; goLive(r.left - pr.left + r.width / 2, r.top - pr.top + r.height / 2); aim(rel(t)); e.preventDefault();
    }, { passive: false });
    [cv, base].forEach(function (el) {
      el.addEventListener('touchmove', tmove, { passive: false });
      el.addEventListener('touchend', tend);
      el.addEventListener('touchcancel', tend);
    });
    /* bản đồ 3D kiểu GTA: tay trái đi (cần điều khiển), tay phải vuốt để xoay góc nhìn quanh nhân vật (ngang: xoay, dọc: nâng hạ).
       Chạm nhẹ không vuốt vẫn là bấm đi tới chỗ đó. Máy tính: kéo chuột trên bản đồ, hoặc phím Q / E. */
    var lid = null, lsx = 0, lsy = 0, lpx = 0, lpy = 0, ldrag = false, pinch = null;
    function lfind(e) { for (var i = 0; i < e.changedTouches.length; i++) if (e.changedTouches[i].identifier === lid) return e.changedTouches[i]; return null; }
    /* tay trái đang giữ cần mà tay phải vuốt thì vẫn là xoay góc nhìn (không tính số ngón trên màn, chỉ bỏ ngón của cần) */
    cv.addEventListener('touchstart', function (e) {
      if (!mode3d || lid !== null || pinch) return;
      for (var i = 0; i < e.changedTouches.length; i++) {
        var t = e.changedTouches[i]; if (t.identifier === jid) continue;
        var q = rel(t); if (inZone(q)) continue;
        lid = t.identifier; lsx = lpx = q.x; lsy = lpy = q.y; ldrag = false; return;
      }
    }, { passive: true });
    cv.addEventListener('touchmove', function (e) {
      if (lid === null) return;
      var t = lfind(e); if (!t) return;
      var q = rel(t);
      if (!ldrag && Math.abs(q.x - lsx) + Math.abs(q.y - lsy) > 10) ldrag = true;
      if (ldrag) { G.W3D.orbit(-(q.x - lpx) * 0.0072, (q.y - lpy) * 0.0045); e.preventDefault(); }
      lpx = q.x; lpy = q.y;
    }, { passive: false });
    function lend(e) { var t = lid !== null && lfind(e); if (!t) return; if (ldrag) { eatClick = Date.now() + 400; lastQ = rel(t); } lid = null; ldrag = false; }
    cv.addEventListener('touchend', lend); cv.addEventListener('touchcancel', lend);
    var md = null;
    cv.addEventListener('mousedown', function (e) { if (mode3d && e.button === 0) md = { x: e.clientX, y: e.clientY, px: e.clientX, py: e.clientY, drag: false }; });
    window.addEventListener('mousemove', function (e) {
      if (!md || !(e.buttons & 1)) { md = null; return; }
      if (!md.drag && Math.abs(e.clientX - md.x) + Math.abs(e.clientY - md.y) > 6) md.drag = true;
      if (md.drag) G.W3D.orbit(-(e.clientX - md.px) * 0.0072, (e.clientY - md.py) * 0.0045);
      md.px = e.clientX; md.py = e.clientY;
    });
    window.addEventListener('mouseup', function (e) { if (md && md.drag) { eatClick = Date.now() + 400; lastQ = rel(e); } md = null; });
    /* bản đồ 3D: chụm / mở hai ngón tay đặt gần nhau (một bàn tay) mới phóng to / thu nhỏ; ngón đang giữ cần không tính,
       hai tay xa nhau (tay trái cần, tay phải vuốt) thì không bao giờ zoom. Cuộn chuột cũng được. */
    function pinchPair(e) {
      var a = [];
      for (var i = 0; i < e.touches.length; i++) if (e.touches[i].identifier !== jid) a.push(e.touches[i]);
      return a.length === 2 ? a : null;
    }
    function pinchNear() { return Math.min(230, play.clientWidth * 0.3); }
    cv.addEventListener('touchstart', function (e) {
      if (!mode3d || pinch) return;
      var a = pinchPair(e); if (!a) return;
      var d = Math.hypot(a[0].clientX - a[1].clientX, a[0].clientY - a[1].clientY);
      if (d > pinchNear()) return;
      pinch = { a: a[0].identifier, b: a[1].identifier, d: Math.max(20, d), k: G.W3D.zoom() };
      lid = null; ldrag = false;
    }, { passive: true });
    cv.addEventListener('touchmove', function (e) {
      if (!pinch) return;
      var p0 = null, p1 = null;
      for (var i = 0; i < e.touches.length; i++) { var t = e.touches[i]; if (t.identifier === pinch.a) p0 = t; else if (t.identifier === pinch.b) p1 = t; }
      if (!p0 || !p1) return;
      var dd = Math.hypot(p0.clientX - p1.clientX, p0.clientY - p1.clientY);
      G.W3D.zoom(pinch.k * pinch.d / Math.max(20, dd)); eatClick = Date.now() + 400; e.preventDefault();
    }, { passive: false });
    function pinchEnd(e) {
      if (!pinch) return;
      for (var i = 0; i < e.changedTouches.length; i++) { var id = e.changedTouches[i].identifier; if (id === pinch.a || id === pinch.b) { pinch = null; return; } }
    }
    cv.addEventListener('touchend', pinchEnd); cv.addEventListener('touchcancel', pinchEnd);
    cv.addEventListener('wheel', function (e) { if (!mode3d) return; G.W3D.zoom(G.W3D.zoom() * (e.deltaY > 0 ? 1.08 : 0.93)); e.preventDefault(); }, { passive: false });
    cv.addEventListener('click', function (e) { var q = rel(e); if (Date.now() < eatClick && Math.abs(q.x - lastQ.x) + Math.abs(q.y - lastQ.y) < 40) return; tapAt(e.clientX, e.clientY); });
    base.addEventListener('mousedown', function (e) {
      var r = base.getBoundingClientRect(), pr = play.getBoundingClientRect();
      goLive(r.left - pr.left + r.width / 2, r.top - pr.top + r.height / 2); aim(rel(e)); e.preventDefault();
      function mv(ev) { aim(rel(ev)); }
      function up() { je(); window.removeEventListener('mousemove', mv); window.removeEventListener('mouseup', up); }
      window.addEventListener('mousemove', mv); window.addEventListener('mouseup', up);
    });
    var MAP = { ArrowLeft: 'l', ArrowRight: 'r', ArrowUp: 'u', ArrowDown: 'd', a: 'l', d: 'r', w: 'u', s: 'd' };
    window.addEventListener('keydown', function (e) {
      if(passage && passage.lift && passage.phase==='choose'){
        var panel=document.querySelector('.cabin-panel');
        if(panel && /^[1-5]$/.test(e.key)){e.preventDefault();panel.querySelectorAll('.fl-row')[5-Number(e.key)].click();}
        if(panel && e.key==='Escape'){e.preventDefault();panel.querySelector('.btn').click();}
        return;
      }
      if (document.querySelector('.h-dialog[open]') || document.getElementById('panel').className.indexOf('open') >= 0 || !running) return;
      var k = e.key && e.key.length === 1 ? e.key.toLowerCase() : e.key;   // bật Caps Lock / giữ Shift vẫn đi được
      if (e.code === 'Space' || k === ' ' || k === 'j') { e.preventDefault(); if (!e.repeat) G.jump(); return; }
      if (MAP[k]) { keys[MAP[k]] = true; e.preventDefault(); }
      if (mode3d && (k === 'q' || k === 'e')) G.W3D.orbit(k === 'q' ? 0.15 : -0.15, 0);   // xoay góc nhìn
      if (e.key === 'Enter' && near) { e.preventDefault(); near.act(); }
    });
    window.addEventListener('keyup', function (e) { var k = e.key && e.key.length === 1 ? e.key.toLowerCase() : e.key; if (MAP[k]) keys[MAP[k]] = false; });
    window.addEventListener('blur', function () { for (var q in keys) if (keys.hasOwnProperty(q)) keys[q] = false; });   // đổi cửa sổ khi đang giữ phím: thôi đi
  }

  G.doNear = function () { if (near) near.act(); };
  /* để thử tự động: vị trí nhân vật, camera, cảnh, chỗ tương tác gần nhất */
  G.debugGo = function (x, y) { goTo(x, y); return { path: path.length + (target ? 1 : 0) }; };
  G.debugShuttle = function (k) { startShuttle(k || 'school'); };
  /* kiểm thử: đặt người chơi ở (x, y) không đi qua cửa; đọc vị trí người đi đường và Kai */
  G.debugPlace = function (x, y) { P.x = x; P.y = y; target = null; path = []; pending = null; K.x = x - 50; K.y = y + 30; trail = [{ x: K.x, y: K.y }]; };
  G.debugFree = function (x, y) { return !blocked(x, y); };
  G.debugPath = function (x0, y0, x1, y1) { var p = findPath(x0, y0, x1, y1); return p ? p.length : -1; };
  G.debugKai = function () { return { x: K.x, y: K.y }; };
  G.debugTown = function () { return town.map(function (t) { return { x: Math.round(t.x), y: Math.round(t.y), set: t.set, wait: t.wait, moving: !!t.moving }; }); };
  G.debugState = function () { return { target: !!target, moving: P.moving, x: P.x, y: P.y, dir: P.dir, cx: cam.x, cy: cam.y, zoom: zoom, scene: sceneId, near: near ? near.label : null, mode3d: mode3d, riding: riding, goal: curGoal ? curGoal.text : null }; };
  G.debugTap = function (cx, cy) { tapAt(cx, cy); };
  G.debugQuest = function () { return curGoal; };
})();
