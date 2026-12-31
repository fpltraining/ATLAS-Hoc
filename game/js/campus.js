/* Đại học H · hoạt động ngoài giờ. Xu chỉ dùng trong game, không đổi thành XP. */
var G = window.G || (window.G = {});
(function () {
  var el = G.el, pane, box, hud, sound, tab, leap, serial = 0;
  // Hai địa điểm riêng theo từng thành phố. Chỉ bản đồ có thể dẫn vào quầy.
  [['campus_en',480,921,1075,886],['center_zh',535,850,1270,831]].forEach(function(loc){
    var outside=G.SCENES[loc[0]], lang=outside.city;
    ['work','shop'].forEach(function(type,i){
      var id='h_'+type+'_'+lang, name=i?'Cửa hàng H · Thời trang và công nghệ':'Trung tâm việc làm H';
      outside.buildings.push({id:id,venue:type,name:name,x:loc[1+i*2],y:loc[2+i*2],s:164,img:'pc_cafe.png'});
      G.SCENES[id]={city:lang,kind:'venue',venue:type,title:name,w:1536,h:1024,bg:'h_hall.webp',
        walk:{x0:156,y0:420,x1:1370,y1:924}, spawn:{x:768,y:829,dir:'up'},
        exit:{x:768,y:913,label:'Ra phố',to:{scene:loc[0],building:id}},
        desk:i?'Gặp Mai · Xem hàng':'Gặp Minh · Nhận ca'};
    });
  });
  G.campusIcon=function(index){
    var symbol={0:'coffee',1:'books',2:'briefcase',3:'store',14:'bags',15:'grad'}[index];
    if(symbol)return G.ic3(symbol,'campus-symbol');
    var icon=el('span.h-photo',{'aria-hidden':'true'});
    icon.style.backgroundPosition=(index%4*100/3)+'% '+(Math.floor(index/4)*100/3)+'%';
    return icon;
  };
  function button(title, action, primary) {
    return el('button.h-action' + (primary ? '.primary' : ''), { type: 'button', onclick: action }, title);
  }
  ['en','zh'].forEach(function(lang){
    G.SCENES['flat_'+lang]={
      city:lang,kind:'venue',venue:'flat',title:lang==='zh'?'Nhà mình · 我的家':'Nhà mình · My home',
      w:1536,h:1024,bg:'h_hall.webp',walk:{x0:80,x1:1460,y0:144,y1:952},
      spawn:{x:768,y:811,dir:'up'},desk:lang==='zh'?'Bàn học · Ôn nói tiếng Trung':'Bàn học · Đọc truyện và ôn từ',
      exit:{x:768,y:932,label:'Ra phố',to:{scene:lang==='zh'?'oldtown_zh':'home_en',building:'home'}},
      blocks:[[45,40,683,193],[666,55,929,236],[949,45,1004,398],[1030,55,1506,504],
        [70,368,662,532],[256,603,523,759],[1110,639,1520,769]]
    };
  });
  function wallet() {
    var root = G.root();
    var w=root.campus || (root.campus = {coins:0,owned:{},shifts:0});
    w.owned=w.owned||{}; w.installed=w.installed||{};
    return w;
  }
  // Local street entrances, in clockwise order around the elevated line.
  var routes={
    en:[['campus_en',675,751,'Đại học H','University'],['home_en',427,680,'Maple','Maple'],['river_en',300,505,'Bờ sông Willow','Willow River'],['city_en',768,690,'Trung tâm','Central'],['street_en',205,380,'Phố mua sắm','Shopping Street']],
    zh:[['oldtown_zh',503,375,'Phố cổ','古镇'],['center_zh',795,735,'Học viện Hán ngữ','汉语学院'],['newtown_zh',765,389,'Khu mới','新区']]
  };
  G.metroStops=function(){
    return routes[G.lang()==='zh'?'zh':'en'].map(function(v,i){
      return {kind:'metro',scene:v[0],x:v[1],y:v[2],name:'Ga '+v[3],local:v[4],index:i,label:'Vào ga '+v[3]};
    });
  };
  G.metroStop=function(id){return G.metroStops().filter(function(s){return s.scene===id;})[0];};
  G.openMetro=function(id){
    var from=G.metroStop(id),pos=G.debugState(),lang=G.lang(),zh=lang==='zh';
    if(!from||pos.scene!==id||Math.hypot(pos.x-from.x,pos.y-from.y)>86||document.querySelector('.h-dialog[open]'))return;
    if(G.R3&&G.R3.bikeOn()){G.toast('Xuống xe trước khi vào ga nhé.');return;}
    var w=wallet(),book=w.metro||(w.metro={}),pass=book[lang]||(book[lang]={}),price=pass.used?2:0;
    var dlg=el('dialog.h-dialog.hw-metro',{'aria-label':'Tàu điện'}),stage='',timer;
    var stops=G.metroStops(),line=zh?'Trường Lạc · 地铁':'Brightford · Metro';
    function button(text,act){return el('button',{onclick:act},text);}
    function show(state,title,hint){
      stage=state;dlg.textContent='';dlg.classList.toggle('travelling',state==='moving'||state==='arrived');
      dlg.appendChild(el('small',line));dlg.appendChild(el('h2',title));dlg.appendChild(el('p',hint));
    }
    function exit(){if(stage!=='moving'&&stage!=='arrived')dlg.close();}
    function platform(){
      show('platform',from.name,'Vé một lượt đã sẵn sàng. Bạn có thể giữ vé để đi sau.');
      dlg.appendChild(button('Lên tàu',choose));dlg.appendChild(button('Giữ vé và ra phố',exit));
    }
    function choose(){
      show('onboard','Bạn muốn xuống ga nào?',zh?'下一站 · Chọn ga đến':'Next stop · Chọn ga đến');
      for(var i=1;i<stops.length;i++){
        (function(to){dlg.appendChild(button(to.name+' · '+to.local,function(){travel(to);}));})(stops[(from.index+i)%stops.length]);
      }
      dlg.appendChild(button('Trở lại sân ga',platform));
    }
    function travel(to){
      if(stage!=='onboard'||!pass.valid||G.lang()!==lang)return;
      var trip=G.R3&&G.R3.startMetro&&G.R3.startMetro(from.index,to.index);
      if(!trip){G.toast('Tàu chưa sẵn sàng. Vé của bạn vẫn còn.');return;}
      show('moving',from.name+' → '+to.name,zh?'请站稳 · Vui lòng đứng vững':'Please hold on · Vui lòng vịn tay.');
      var bar=el('progress',{max:1,value:0});dlg.appendChild(bar);
      timer=setInterval(function(){
        bar.value=Math.min(1,(performance.now()-trip.start)/trip.duration);
        if(bar.value<1)return;
        clearInterval(timer);
        show('arrived',to.name+' · '+to.local,zh?'请小心站台间隙 · Chú ý khe hở sân ga.':'Mind the gap · Chú ý khe hở sân ga.');
        dlg.appendChild(button('Xuống tàu',function(){
          if(stage!=='arrived')return;
          show('moving','Đang xuống tàu',to.name);
          G.R3.exitMetro();
          setTimeout(function(){
          stage='done';G.R3.endMetro();dlg.close();
          pass.valid=false;pass.used=true;
          G.enterScene(to.scene,{x:to.x,y:to.y+15,dir:'down'});G.save();G.toast('Đã đến '+to.name);
          },1700);
        }));
      },80);
    }
    dlg.addEventListener('cancel',function(e){if(stage==='moving'||stage==='arrived')e.preventDefault();});
    dlg.addEventListener('close',function(){clearInterval(timer);dlg.remove();});
    if(pass.valid)platform();
    else{
      show('ticket',from.name+' · '+from.local,(price?'Vé một lượt · 2 xu':'Miễn phí chuyến đầu tiên')+' · Bạn có '+w.coins+' xu');
      var buy=button(price?'Mua vé · 2 xu':'Nhận vé miễn phí',function(){
        if(stage!=='ticket'||w.coins<price)return;
        w.coins-=price;pass.valid=true;G.save();platform();
      });
      if(w.coins<price){buy.disabled=true;buy.textContent='Chưa đủ xu · Làm thêm để mua vé';}
      dlg.appendChild(buy);dlg.appendChild(button('Ra phố',exit));
    }
    document.body.appendChild(dlg);dlg.showModal();
  };
  function refreshMusic() {
    sound.textContent = G.musicOn() ? (G.mixLevel('music')?'♫ Nhạc bật':'♫ Nhạc 0%') : '♫ Bật nhạc';
    sound.setAttribute('aria-pressed', String(G.musicOn()));
  }
  // Friendship reflects distinct conversations, including ones completed before the phone existed.
  function contacts(){
    var lang=G.lang(),here=G.phoneLocation(),routes={},people={},list=[];
    var sheet=el('dialog.h-dialog.hp-friends',{'aria-label':'Bạn bè'});
    function close(){sheet.close();}
    function back(){close();phone();}
    var header=el('div.hp-head',button('‹ Điện thoại',back),el('b','Bạn bè'),button('Đóng',close));
    sheet.appendChild(header);
    if(here.city)G.navPlaces().forEach(function(p){
      if(!p.life)return;
      var prev=routes[p.life];
      if(!prev||p.kind==='talk'||p.kind==='store')routes[p.life]=p;
    });
    Object.keys(G.LIFE).forEach(function(id){
      var l=G.LIFE[id],n=G.NPCS[l.npc];
      if(!n||l.lang!==lang||!l.talks.length)return;
      var f=people[l.npc];
      if(!f){
        f=people[l.npc]={name:n.name,role:n.role,done:0,total:0,places:[],nearby:false};
        list.push(f);
      }
      var save=(G.S.doiSong||{})[id],done=0,next='';
      var locked=!!(l.unlock&&!G.roomPassed(l.unlock));
      l.talks.forEach(function(t,i){
        if(save&&save.xong&&save.xong[i])done++;
        else if(!locked&&!next&&G.lifeTalkOpen(id,i))next=t.title||t.name||'Tình huống '+(i+1);
      });
      var route=routes[id],local=route&&route.scene===G.navScene();
      if(local&&!locked)f.nearby=true;
      f.done+=done;f.total+=l.talks.length;
      f.places.push({title:l.title,done:done,count:l.talks.length,route:route,next:next,
        lock:locked?(l.unlockText||'Cần hoàn thành '+((G.ROOMS[l.unlock]||{}).label||l.unlock)):''});
    });
    list.sort(function(a,b){return b.done-a.done||Number(b.nearby)-Number(a.nearby)||a.name.localeCompare(b.name);});
    var note=el('div.hp-fnote','Mỗi tình huống hoàn thành lần đầu giúp hai người thân hơn. '+(here.city?'Chọn một người để tìm đường.':'Ra phố để dùng chỉ đường.'));
    var search=el('input',{type:'search',placeholder:'Tìm tên hoặc địa điểm','aria-label':'Tìm bạn'});
    var body=el('div.hp-list');
    function fold(s){return s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/đ/g,'d');}
    function show(){
      var key=fold(search.value.trim());
      body.textContent='';
      list.forEach(function(f){
        if(key&&fold([f.name,f.role].concat(f.places.map(function(p){return p.title;})).join(' ')).indexOf(key)<0)return;
        var degree=!f.done?'Chưa quen':f.done===f.total?'Thân thiết':f.done===1?'Mới quen':'Thân quen';
        var entry=el('details.hp-contact',el('summary',
          el('span',el('b',f.name),el('small',f.role||f.places[0].title)),
          el('span',el('b',degree+' · '+f.done+'/'+f.total),el('progress',{value:String(f.done),max:String(f.total),'aria-label':'Tình huống đã xong'}))));
        f.places.forEach(function(p){
          var label=p.lock||(p.next?'Tiếp theo · '+p.next:p.done===p.count?'Đã hoàn thành':'Học tiếp để mở thêm tình huống');
          var location=p.route?G.SCENES[p.route.scene].title:'';
          var row=el('div.hp-meet',el('span',el('b',p.title),el('small',label),location?el('small',location):null));
          if(p.route&&!p.lock)row.appendChild(button('Tìm đường',function(){close();G.navTo(p.route);},true));
          entry.appendChild(row);
        });
        if(key)entry.open=true;
        body.appendChild(entry);
      });
      if(!body.childNodes.length)body.appendChild(el('p','Không tìm thấy người phù hợp.'));
    }
    search.addEventListener('input',show);
    sheet.appendChild(note);
    if(here.city){
      var options=[],day=G.schoolClock(performance.now()).day;
      list.forEach(function(f){
        var available=f.places.filter(function(p){return p.next&&!p.lock&&p.route&&p.route.kind==='talk';});
        if(available.length)options.push({person:f,place:available[0]});
      });
      if(options.length){
        var meet=el('section.hp-invite',{'aria-label':'Gợi ý gặp mặt'}),cursor=day%options.length;
        function suggest(){
          var choice=options[cursor],place=choice.place,friend=choice.person;
          meet.textContent='';
          meet.appendChild(el('small',friend.done?'GẶP LẠI · '+friend.done+' tình huống đã xong':'LÀM QUEN · H'+G.studyLevel()));
          meet.appendChild(el('b',friend.name+' · '+G.SCENES[place.route.scene].title));
          meet.appendChild(el('div',place.next));
          var actions=el('div.h-shift-options',button('Đi gặp',function(){
            close();G.navTo(place.route);
          },true));
          if(options.length>1)actions.appendChild(button('Người khác',function(){
            cursor=(cursor+1)%options.length;suggest();
          }));
          meet.appendChild(actions);
        }
        suggest();sheet.appendChild(meet);
        search.addEventListener('input',function(){meet.hidden=!!search.value.trim();});
      }else if(lang==='zh'&&G.LIFE['zh-school']&&!G.roomPassed(G.LIFE['zh-school'].unlock)){
        var first=G.LIFE['zh-school'];
        sheet.appendChild(el('section.hp-invite',el('small','CUỘC GẶP ĐẦU TIÊN'),
          el('b',G.NPCS[first.npc].name),el('div',first.unlockText),
          button('Đến lớp',function(){close();G.schoolTrip();},true)));
      }
    }
    sheet.appendChild(search);sheet.appendChild(body);
    sheet.addEventListener('close',function(){sheet.remove();});
    document.body.appendChild(sheet);show();sheet.showModal();
  }
  function mixer(){
    var dlg=el('dialog.h-dialog.h-mixer',{'aria-label':'Âm lượng'});
    function close(){dlg.close();}
    dlg.appendChild(el('div.hp-head',button('‹ Điện thoại',function(){close();phone();}),el('b','Âm lượng'),button('Đóng',close)));
    var hint=el('p'),toggle=button('',function(){
      if(G.musicOn()&&!G.mixLevel('music')){G.setMusic(false);refreshMusic();}
      else sound.click();
      refresh();
    });
    function refresh(){
      toggle.textContent=G.musicOn()?'Tắt nhạc':'Bật nhạc';
      hint.textContent=G.S.caiDat.amThanh===false?'Âm thanh đang tắt trong Cài đặt.':'Âm lượng trên máy này. Khi có giọng đọc, nhạc và tiếng nền tự giảm.';
    }
    refresh();dlg.appendChild(hint);
    [['music','Nhạc nền'],['ambience','Môi trường']].forEach(function(row){
      var value=el('b'),slider=el('input',{type:'range',min:0,max:100,step:1,'aria-label':row[1]});
      slider.value=Math.round(G.mixLevel(row[0])*100);
      value.textContent=slider.value+'%';
      slider.oninput=function(){value.textContent=slider.value+'%';G.setMixLevel(row[0],Number(slider.value));refreshMusic();};
      dlg.appendChild(el('label',el('span',row[1]),slider,value));
    });
    dlg.appendChild(toggle);
    dlg.addEventListener('close',function(){dlg.remove();});
    document.body.appendChild(dlg);dlg.showModal();
  }
  function phone(){
    var here=G.phoneLocation(),lesson=G.nextLesson(),zh=G.lang()==='zh';
    var panel=el('dialog.h-dialog.h-phone',{'aria-label':'Điện thoại sinh viên'});
    var clock=el('b.hp-clock'),period=el('strong'),left=el('small'),rows=[];
    var times=[['06:00','Đến trường'],['08:00','Vào lớp'],['11:34','Giờ học'],['12:00','Nghỉ trưa'],['13:30','Học chiều'],['14:31','Tan học'],['18:30','Nghỉ tối']];
    function close(){panel.close();}
    function link(title,action,main){
      return button(title,function(){close();action();},main);
    }
    var schedule=el('div.hp-day',el('div.hp-now',period,left));
    times.forEach(function(pair){
      var row=el('div.hp-period',el('b',pair[0]),pair[1]);
      rows.push(row);schedule.appendChild(row);
    });
    function update(){
      var c=G.schoolClock(performance.now()),t=c.t;
      var i=t<34?1:t<38?2:t<73?3:t<78?4:t<120?5:t<190?6:0;
      var seconds=Math.ceil([240,34,38,73,78,120,190][i]-t);
      clock.textContent=('0'+Math.floor(c.hour)).slice(-2)+':'+('0'+Math.floor(c.hour%1*60)).slice(-2);
      period.textContent=times[i][1];
      left.textContent='Còn '+seconds+' giây';
      rows.forEach(function(row,k){row.classList.toggle('active',i===k);});
    }
    var head=el('div.hp-head',el('div',clock,el('small','H'+G.studyLevel()+' · '+(zh?'Tiếng Trung':'Tiếng Anh'))),
      button('Đóng',close));
    var card=el('div.hp-class',el('small',zh?'课程表 · LỊCH HỌC':'TIMETABLE · LỊCH HỌC'),
      el('strong',lesson?'Tầng '+lesson.floor+' · '+lesson.label:'Đã học hết các phòng hiện có'));
    if(lesson&&lesson.teacher)card.appendChild(el('span',lesson.teacher));
    if(G.rankOf().label==='Tốt nghiệp')card.appendChild(el('span',zh?'Lễ vinh danh HSK 5 · Tầng 5':'Lễ tốt nghiệp · Tầng 5'));
    var actions=el('div.hp-actions');
    if(lesson&&(here.city||here.hall||['flat','library','canteen','court','dorm'].indexOf(here.venue)>=0)){
      actions.appendChild(link('Đến lớp',G.schoolTrip,true));
    }
    if(here.city)actions.appendChild(link('Bản đồ',function(){G.openCityMap();}));
    else if(here.hall){
      var buttons=document.querySelectorAll('#hall-nav button');
      Array.prototype.forEach.call(buttons,function(b){
        actions.appendChild(link(b.textContent,function(){b.click();}));
      });
    }
    if(here.city||(here.hall&&here.floor===1)||here.venue==='work'||here.venue==='shop'){
      actions.appendChild(link('Sau giờ học',plan));
    }
    actions.appendChild(link('Bạn bè',contacts));
    if(G.neighborSettings&&!(G.isKid&&G.isKid()))actions.appendChild(link('Gặp bạn trên phố',G.neighborSettings));
    actions.appendChild(link('Túi đồ',function(){open('bag');}));
    var audio=button(sound.textContent,function(){sound.click();audio.textContent=sound.textContent;});
    actions.appendChild(audio);actions.appendChild(link('Âm lượng',mixer));
    var side=el('div.hp-side',el('div.hp-place',el('small','VỊ TRÍ HIỆN TẠI'),el('b',here.name)),card,actions);
    panel.appendChild(head);panel.appendChild(el('div.hp-body',schedule,side));
    document.body.appendChild(panel);update();
    var timer=setInterval(update,500);
    panel.addEventListener('close',function(){clearInterval(timer);panel.remove();});
    panel.showModal();
  }
  G.campusHud = function (kind) {
    if (!hud) {
      sound = button('', function () {
        if (G.S.caiDat.amThanh === false) { G.toast('Hãy bật âm thanh trong Cài đặt trước.'); return; }
        if(G.musicOn()&&!G.mixLevel('music')){mixer();return;}
        G.setMusic(!G.musicOn()); refreshMusic();
      });
      sound.setAttribute('aria-label', 'Nhạc khi đi phố');
      hud = el('div.h-tools', button('Túi đồ', function () { open('bag'); }),
        sound,button('Điện thoại',phone));
      leap = button('Nhảy', G.jump);
      leap.id = 'h-jump'; leap.title = 'Nhảy (phím cách)';
      leap.addEventListener('touchstart', function (e) { e.preventDefault(); G.jump(); }, { passive: false });
      document.getElementById('play').appendChild(leap);
      document.getElementById('play').appendChild(hud);
    }
    hud.classList.toggle('hp-hall',kind==='hall');
    hud.hidden = kind !== 'city' && kind !== 'hall' && kind !== 'venue';
    leap.hidden = hud.hidden && kind !== 'classroom';
    refreshMusic();
  };
  function open(which) {
    if ((which==='work'||which==='shop') && !G.atCounter(which)) {
      if(box && box.open)box.close();
      G.visitVenue(which); return;
    }
    if(tab!==which)section='';
    if(tab==='work'&&pane&&pane.querySelector('.ns-sign,.ns-speech'))G.hush();
    tab = which; serial++;
    if (!box) {
      box = el('dialog.h-dialog', { 'aria-label': 'Đại học H' });
      document.body.appendChild(box);
      box.addEventListener('close', function () { serial++;if(pane&&pane.querySelector('.ns-sign,.ns-speech'))G.hush(); });
    }
    box.innerHTML = '';
    var tabs = el('div.h-tabs');
    [['bag','Túi đồ'],['work','Làm thêm'],['shop','Cửa hàng'],['rank','Bậc học']].forEach(function (row) {
      var b = button(row[1], function () { open(row[0]); }, row[0] === which);
      b.insertBefore(G.campusIcon({bag:14,work:2,shop:3,rank:15}[row[0]]),b.firstChild);
      b.setAttribute('aria-pressed', String(which === row[0])); tabs.appendChild(b);
    });
    box.appendChild(el('div.h-banner', el('img', { src: G.assetUrl('h_badge.webp'), alt: '' }),
      el('div', el('small', 'ĐẠI HỌC H'), el('h2', G.playerName())),
      el('b.h-balance', wallet().coins + ' xu'), button('Đóng', function () { box.close(); })));
    box.appendChild(tabs); pane = el('div.h-content'); box.appendChild(pane);
    if (!box.open) box.showModal();
    if (which === 'work') jobs(); else if (which === 'rank') league(); else shop(which==='bag');
  }
  G.openCampus = open;
  G.homeZhDesk=function(){
    var panel=document.getElementById('panel'),body=document.getElementById('panel-body');
    panel.className='panel open';G.setTitle('Góc học tiếng Trung · 书房');
    document.getElementById('panel-py').style.display='none';
    body.innerHTML='';body.className='panel-body';G.viewIn(body);
    var level=G.zhFloorNow(),count=G.zhFloorCount(level);
    body.appendChild(el('p','Học viện Hán ngữ · Tầng '+level+' · Đã qua '+count.k+'/'+count.all+' phòng'));
    body.appendChild(button('Đến Học viện',function(){G.schoolTrip();},true));
    if(count.k||level>1)body.appendChild(button('Luyện nói câu đã học',G.openSpeakZh));
    else body.appendChild(el('p','Học xong phòng đầu tiên ở Học viện để ôn lại các câu đã học tại nhà.'));
    body.appendChild(button('Hội thoại ở Trường Lạc trấn',G.openZhTalks));
  };
  function say(msg) { pane.appendChild(el('p.h-note', msg)); }
  var meals=[
    ['Cơm rau','Vegetable rice','蔬菜饭',0,0x699842],
    ['Cơm gà','Chicken rice','鸡肉饭',8,0xc26f38],
    ['Cơm cá','Fish and rice','鱼肉饭',10,0xe69570]
  ];
  ['en','zh'].forEach(function(lang){
    G.SCENES['gala_'+lang]={
      kind:'venue',venue:'gala',city:lang,title:lang==='zh'?'Lễ vinh danh · HSK 5':'Lễ tốt nghiệp · ConnectLife',
      w:1536,h:1024,bg:'h_hall.webp',walk:{x0:95,x1:1430,y0:185,y1:950},
      spawn:{x:768,y:788,dir:'up'},exit:{x:768,y:932,label:'Về sảnh tầng 5',to:{gala:true}},
      blocks:[[125,120,637,403],[887,120,1412,403],[212,510,604,799],[931,510,1323,799]]
    };
    G.SCENES['dorm_'+lang]={
      kind:'venue',venue:'dorm',city:lang,title:lang==='zh'?'Ký túc xá · 宿舍 101':'Ký túc xá · Room 101',
      w:1536,h:1024,bg:'h_hall.webp',walk:{x0:95,x1:1430,y0:175,y1:950},
      spawn:{x:768,y:781,dir:'up'},exit:{x:768,y:932,label:'Về sảnh tầng 1',to:{dorm:true}},
      blocks:[[92,42,568,302],[961,42,1440,302],[616,40,921,190],[117,402,502,598],[1027,402,1412,598]]
    };
    G.SCENES['court_'+lang]={
      kind:'venue',venue:'court',city:lang,title:lang==='zh'?'CLB bóng rổ · 篮球馆':'CLB bóng rổ · Basketball',
      w:1536,h:1024,bg:'h_hall.webp',walk:{x0:95,x1:1430,y0:196,y1:950},
      spawn:{x:768,y:783,dir:'up'},exit:{x:768,y:932,label:'Về sảnh tầng 1',to:{court:true}},
      blocks:[[595,20,936,227],[1290,315,1500,736],[40,315,242,736]]
    };
    G.SCENES['library_'+lang]={
      kind:'venue',venue:'library',city:lang,title:lang==='zh'?'Thư viện · 图书馆':'Thư viện · Library',
      w:1536,h:1024,bg:'h_hall.webp',walk:{x0:95,x1:1430,y0:172,y1:950},
      spawn:{x:768,y:814,dir:'up'},exit:{x:768,y:932,label:'Về sảnh tầng 1',to:{library:true}},
      blocks:[[85,0,1450,156],[560,178,970,357],[260,529,554,715],[852,529,1146,715]]
    };
    G.SCENES['canteen_'+lang]={
      kind:'venue',venue:'canteen',city:lang,title:lang==='zh'?'Căng tin · 食堂':'Căng tin · Dining hall',
      w:1536,h:1024,bg:'h_hall.webp',walk:{x0:89,x1:1430,y0:170,y1:950},
      spawn:{x:768,y:812,dir:'up'},exit:{x:768,y:932,label:'Về sảnh tầng 1',to:{cafeteria:true}},
      blocks:[[190,40,1340,358],[130,545,609,754],[923,545,1393,754]]
    };
  });
  G.mealTray=function(){
    var id=wallet().lunch;
    return typeof id==='number'?meals[id]||null:null;
  };
  G.finishLunch=function(){
    if(!G.mealTray())return;
    delete wallet().lunch;G.save();G.toast('Đã dùng xong bữa. Chúc bạn học tốt!');
  };
  G.lunchMenu=function(){
    if(!G.atCounter('canteen'))return;
    if(G.mealTray()){G.toast('Đã có khay. Đến chỗ ngồi bên trái để ăn.');return;}
    var w=wallet(),zh=G.lang()==='zh',ticket=el('dialog.h-dialog',{'aria-label':'Căng tin'});
    function close(){ticket.close();}
    ticket.addEventListener('close',function(){if(ticket.parentNode)ticket.parentNode.removeChild(ticket);});
    var msg=el('p.h-note',{role:'status'},'Chọn một phần. Mỗi lần chỉ nhận một khay.');
    ticket.appendChild(el('div.h-banner',G.campusIcon(3),el('h2',zh?'食堂 · Thực đơn':'Dining hall · Thực đơn'),el('b.h-balance',w.coins+' xu'),button('Đóng',close)));
    var body=el('div.h-content',msg);ticket.appendChild(body);
    meals.forEach(function(m,i){
      var option=button(m[3]?m[3]+' xu':'Miễn phí',function(){
        if(!ticket.open||!G.atCounter('canteen')||G.mealTray())return;
        if(w.coins<m[3]){msg.textContent='Thiếu '+(m[3]-w.coins)+' xu. Bạn có thể chọn cơm rau miễn phí.';return;}
        w.coins-=m[3];w.lunch=i;G.save();close();G.toast('Đã nhận '+m[0].toLowerCase()+'. Bấm Đi để tới bàn.');
      },true);
      var art=el('span.meal-bowl');art.style.setProperty('--meal','#'+m[4].toString(16));
      body.appendChild(el('div.h-line',art,el('div.meal-name',el('b',m[zh?2:1]),el('small',m[0])),option));
    });
    document.body.appendChild(ticket);ticket.showModal();
  };
  var shifts = [
    ['Pha chế', 'coffee', 'Chọn đúng đồ khách gọi', 30, [
      ['Iced tea','冰茶','Trà đá'],['Hot coffee','热咖啡','Cà phê nóng'],['Milk tea','奶茶','Trà sữa'],['Orange juice','橙汁','Nước cam'],['Warm water','温水','Nước ấm']]],
    ['Thủ thư', 'books', 'Tìm đúng sách trên kệ', 35, [
      ['History','历史','Lịch sử'],['Geography','地理','Địa lý'],['Literature','文学','Văn học'],['Science','科学','Khoa học'],['Art','艺术','Nghệ thuật']]],
    ['Soạn hàng', 'star', 'Lấy đúng món trong đơn', 40, [
      ['A navy jacket','深蓝色外套','Áo khoác xanh đậm'],['White shoes','白鞋','Giày trắng'],['A red skirt','红裙子','Váy đỏ'],['Black trousers','黑裤子','Quần đen'],['A yellow hat','黄帽子','Mũ vàng']]]
  ];
  // Append only. Existing unpaid shifts store their one-based position.
  var nailJob=['Tiệm nail','nails','Hỏi khách, chọn màu và tạo dáng móng',45,[]];
  shifts.push(nailJob);
  function experience(w,job){
    var key=G.lang()+'-'+job[1];
    return (w.career||{})[key]||{paid:0};
  }
  function capacity(record){
    if(record.paid>=3&&G.studyLevel()>=2)return 3;
    return record.paid?2:1;
  }
  function wage(job,size){return job[3]+(size-1)*15;}
  function wish(w){
    return w.wish&&!w.owned[w.wish]?goods[Number(w.wish.slice(1))]:null;
  }
  function plan(){
    var w=wallet(),dlg=el('dialog.h-dialog.h-plan',{'aria-label':'Sau giờ học'});
    var pick=el('select',{'aria-label':'Món đồ muốn mua'}),view=el('div.h-plan-view');
    var groups={};
    function close(){dlg.close();}
    function route(type){close();G.visitVenue(type);}
    dlg.appendChild(el('div.hp-head',button('‹ Điện thoại',function(){close();phone();}),el('b','Sau giờ học'),button('Đóng',close)));
    var clock=G.schoolClock(performance.now());
    dlg.appendChild(el('p',(clock.t>=78&&clock.t<190?'Đã tan học':'Kế hoạch ngoài giờ')+' · Ví '+w.coins+' xu · '+(w.shifts||0)+' ca đã nhận lương'));
    pick.appendChild(el('option',{value:''},'Chọn mục tiêu tiết kiệm'));
    goods.forEach(function(item,i){
      if(w.owned['h'+i])return;
      var group=category(item[1]);
      if(!groups[group]){groups[group]=el('optgroup',{label:group});pick.appendChild(groups[group]);}
      groups[group].appendChild(el('option',{value:'h'+i},item[0]+' · '+item[5]+' xu'));
    });
    function refresh(){
      view.textContent='';
      var item=wish(w);
      if(item){
        var need=Math.max(0,item[5]-w.coins);
        var card=el('div.h-line',product(item,Number(w.wish.slice(1))),el('div',el('b',item[0]),
          el('small',need?'Còn thiếu '+need+' xu':'Đủ tiền mua tại cửa hàng'),
          el('progress',{value:String(Math.min(item[5],w.coins)),max:String(item[5]),'aria-label':'Xu đã có'})));
        view.appendChild(card);
      }
      if(w.due)view.appendChild(el('p.h-paid','Bạn còn tiền công chưa nhận. Hãy gặp Minh tại quầy việc làm.'));
      shifts.forEach(function(job){
        var count=item?Math.max(0,Math.ceil((item[5]-w.coins)/job[3])):0;
        view.appendChild(el('div.hp-period',el('b',job[0]),job[3]+' xu/ca cơ bản'+(count?' · cần '+count+' ca':'')+(capacity(experience(w,job))>1?' · ca ghép tới '+wage(job,capacity(experience(w,job)))+' xu':'')));
      });
      var shopFirst=item&&w.coins>=item[5]&&!w.due;
      view.appendChild(el('div.hp-actions',
        button(w.due?'Đi nhận lương':'Đi làm',function(){route('work');},!shopFirst),
        button('Đi mua sắm',function(){route('shop');},shopFirst)));
    }
    if(wish(w))pick.value=w.wish;
    pick.onchange=function(){w.wish=pick.value;G.save();refresh();};
    dlg.appendChild(pick);dlg.appendChild(view);refresh();
    dlg.addEventListener('close',function(){dlg.remove();});
    document.body.appendChild(dlg);dlg.showModal();
  }
  function jobs() {
    if(wallet().due){payout();return;}
    var item=wish(wallet());
    if(item){
      var missing=item[5]-wallet().coins;
      if(missing>0)say(item[0]+' · Còn thiếu '+missing+' xu.');
      else pane.appendChild(button('Đến cửa hàng · '+item[0],function(){box.close();G.visitVenue('shop');},true));
    }
    say('Minh · Chọn một nghề, hoàn thành ca rồi quay lại đây nhận lương.');
    var paid=experience(wallet(),nailJob),tier=capacity(paid);
    var salon=el('section.h-career.ns-invite',el('div.ns-sign',el('b','Tiệm nail'),el('span','3 khách · '+wage(nailJob,tier)+' xu/ca')));
    salon.appendChild(button('Vào tiệm nail',function(){
      var session=++serial,lang=G.lang();
      function valid(){
        return session===serial&&box.open&&tab==='work'&&G.atCounter('work')&&G.lang()===lang&&!wallet().due;
      }
      G.nailStudio(pane,box,paid.paid,tier,valid,function(){
        if(!valid())return;
        var w=wallet();w.due=shifts.indexOf(nailJob)+1;w.orderSize=tier;w.orderLang=lang;w.firstItem=0;
        G.save();payout();
      },function(){G.hush();open('work');});
    },true));
    salon.appendChild(el('small','32 chủ đề hội thoại · '+paid.paid+' ca đã nhận lương'));
    pane.appendChild(salon);
    shifts.forEach(function(job,index){
      if(job===nailJob)return;
      var record=experience(wallet(),job),size=capacity(record);
      var info=size===1?'Xong ca đầu để mở đơn đôi':size===2?'Đơn ba cần H2 và 3 ca đã nhận lương':'Đã mở đủ ba mức';
      var card=el('section.h-career',el('div.h-line',G.campusIcon(index),
        el('div',el('b',job[0]+' · '+record.paid+' ca'),el('small',job[2]),el('small',info))));
      var actions=el('div.h-shift-options');
      [1,2,3].forEach(function(n){
        if(n<=size)actions.appendChild(button((n===1?'':n===2?'Đơn đôi · ':'Đơn ba · ')+'+'+wage(job,n)+' xu',function(){start(job,n);},n===size));
      });
      card.appendChild(actions);pane.appendChild(card);
    });
    say('Đã hoàn thành '+(wallet().shifts||0)+' ca · Xu chỉ dùng trong game.');
    box.scrollTop=0;
  }
  function payout(){
    var w=wallet(),job=shifts[w.due-1],size=w.orderSize===3?3:w.orderSize===2?2:1;
    var pay=wage(job,size),lang=w.orderLang==='en'||w.orderLang==='zh'?w.orderLang:G.lang();
    var key=lang+'-'+job[1],due=w.due;
    pane.innerHTML='';
    pane.appendChild(el('div.h-line',job===nailJob?null:G.campusIcon(due-1),el('b',(job===nailJob?'Đã phục vụ 3/3 khách · ':'Đã giao 3/3 đơn · ')+job[0]+' · '+(lang==='zh'?'Tiếng Trung':'Tiếng Anh'))));
    say('Minh · Cảm ơn bạn. Đây là tiền công của ca vừa rồi.');
    pane.appendChild(button('Nhận lương · '+pay+' xu',function(){
      if(w.due!==due||!G.atCounter('work')||!box.open||tab!=='work'||!pane.contains(this))return;
      w.career=w.career||{};
      var paid=((w.career[key]||{}).paid||0)+1;
      w.career[key]={paid:paid,last:w.firstItem};
      w.due=0;delete w.orderSize;delete w.orderLang;delete w.firstItem;
      w.coins+=pay;w.shifts=(w.shifts||0)+1;G.save();G.sfx('quest');
      open('work');pane.insertBefore(el('div.h-paid','Đã nhận '+pay+' xu · Ví còn '+w.coins+' xu'+(paid===1?(job===nailJob?' · Đã mở ca nâng cao':' · Đã mở đơn đôi cho nghề '+job[0]):'')),pane.firstChild);
    },true));
    box.scrollTop=0;
  }
  function start(job,size){
    var lang=G.lang(),zh=lang==='zh',items=job[4],record=experience(wallet(),job);
    var deck=G.shuffle(items.slice()),index=0,session=serial;
    var regular=items[record.last],names=zh?['小林','小雨','阿明']:['Sam','Ellie','Leo'];
    if(regular){deck.splice(deck.indexOf(regular),1);deck.unshift(regular);}
    function order(){
      var requested=deck.slice(index,index+size),left=requested.slice(),round=index;
      pane.innerHTML='';
      say(job[0]+' · Đơn '+(index+1)+' / 3 · '+names[index]+(!index&&regular?' · Khách quen':''));
      pane.appendChild(el('h2.h-order',requested.map(function(row){return row[zh?1:0];}).join(zh?'、':' + ')));
      var status=el('p.h-note',{role:'status'},size===1?job[2]:'Chọn đủ '+size+' món, không cần theo thứ tự.');
      var buttons=el('div.h-shift-options');
      G.shuffle(items.slice()).forEach(function(row){
        buttons.appendChild(button(row[2],function(){
          if(session!==serial||round!==index||this.disabled||!G.atCounter('work')||!box.open||tab!=='work'||wallet().due)return;
          var pos=left.indexOf(row);
          this.disabled=true;
          if(pos<0){
            this.classList.add('miss');status.textContent=row[2]+' · '+row[zh?1:0]+' không có trong đơn. Chọn lại nhé!';return;
          }
          this.classList.add('hit');left.splice(pos,1);
          if(left.length){status.textContent='Đã lấy '+(size-left.length)+' / '+size+' món';return;}
          index++;
          if(index<3){order();return;}
          var w=wallet();w.due=shifts.indexOf(job)+1;w.orderSize=size;w.orderLang=lang;w.firstItem=items.indexOf(deck[0]);
          G.save();payout();
        }));
      });
      pane.appendChild(buttons);pane.appendChild(status);box.scrollTop=0;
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
    ['Tai nghe tím','mu','phones','phones',0x7567b4,60,0,0],
    ['Máy ảnh','gear','','',0,70],['Máy tính xách tay','gear','','',0,95],
    ['Card đồ họa','part','','',0,55],['Thanh RAM','part','','',0,35],
    ['Áo sơ mi biển','ao','sh','sh',0x4a92be,35],
    ['Bomber than chì','ao','bf','bm',0x363b47,60],
    ['Áo thể thao cam','ao','sk','sk',0xd96534,45],
    ['Áo kem vani','ao','d','hm',0xedd6a4,40],
    ['Áo tím lavender','ao','b','bm',0xa885c7,35],
    ['Sơ mi xanh ngọc','ao','sh','sh',0x319482,45],
    ['Quần kaki cát','quan','sh','sh',0xbf9f76,45],
    ['Quần thể thao','quan','sk','sk',0x353748,35],
    ['Quần denim','quan','bf','bm',0x48688a,40],
    ['Quần xanh ô liu','quan','b','hm',0x697548,35],
    ['Sneaker trắng','giay','sk','sk',0xf5f1e6,35],
    ['Giày cổ cao','giay','bf','bm',0x512f29,55],
    ['Giày xanh cobalt','giay','sh','sh',0x325693,35],
    ['Giày đỏ gạch','giay','d','d',0xbc4f38,45],
    ['Mũ lưỡi trai','mu','cap','cap',0x2f608d,25],
    ['Nón lá','mu','nonla','nonla',0xf1ce8e,30],
    ['Mũ đi biển','mu','straw','straw',0xeeb869,35],
    ['Mũ chuông','mu','cloche','cloche',0xb65970,40],
    ['Mũ phớt đen','mu','tophat','tophat',0x33374a,45],
    ['Mũ dạ nâu','mu','flatcap','flatcap',0x795142,35],
    ['Tai nghe bạc','mu','phones','phones',0xc1c9d5,60],
    ['Mũ bảo hộ','mu','hardhat','hardhat',0xffb933,35],
    ['Xe đạp có giỏ','bike','basket','basket',0xe78b73,80,1.95],
    ['Xe đạp đường phố','bike','rack','rack',0x4078bd,110,2.25],
    ['Xe đạp thể thao','bike','sport','sport',0xd63545,150,2.6],
    ['Ô tô Sedan','car','sedan','sedan',0x54799b,320,2.85],
    ['Ô tô SUV','car','suv','suv',0x627356,430,3.1],
    ['Ô tô gia đình','car','van','van',0xb88350,370,2.7],
    ['Ô tô thể thao','car','hatchback-sports','hatchback-sports',0xc64538,540,3.45],
    ['Sofa xanh rêu','decor','sofa','sofa',0x42634d,75],
    ['Sofa đất nung','decor','sofa','sofa',0xb85a42,75],
    ['Thảm chàm','decor','rug','rug',0x324778,45],
    ['Thảm mật ong','decor','rug','rug',0xc3883c,45],
    ['Chăn hồng phấn','decor','bed','bed',0xd48699,35],
    ['Chăn bạc hà','decor','bed','bed',0x6bb8a3,35],
    ['Tranh hoàng hôn','decor','art','art',0xe96335,30],
    ['Tranh bình minh','decor','art','art',0xdcb247,30],
    ['Xe đạp điện Pulse','bike','pulse','pulse',0x27bfae,215,2.75],
    ['Xe đạp du lịch Trek','bike','tour','tour',0x365271,165,2.4],
    ['Xe đạp giao hàng','bike','cargo','cargo',0xe59940,125,2.15],
    ['Ô tô điện Nova','car','nova','nova',0x458cb6,480,3.3,'sedan'],
    ['Crossover Alpine','car','alpine','alpine',0x37665e,550,3.25,'suv'],
    ['GT Midnight','car','midnight','midnight',0x414970,610,3.55,'hatchback-sports']
  ];
  function vehicle(item){return item && (item[1]==='car'||item[1]==='bike');}
  G.personalVehicle=function(){
    var w=wallet(),key=w.ride,entry=key&&w.owned[key]&&goods[+key.slice(1)];
    return vehicle(entry)?entry:null;
  };
  G.homeDecor=function(){
    var w=wallet();return w.furnishing||(w.furnishing={});
  };
  G.homeColor=function(slot,fallback){
    var id=G.homeDecor()[slot],item=id&&wallet().owned[id]&&goods[+id.slice(1)];
    return item&&item[1]==='decor'&&item[2]===slot?item[4]:fallback;
  };
  G.decorate=function(){
    tab='bag';section='Nội thất';open('bag');
  };
  var section='';
  function category(part){
    return {decor:'Nội thất',ao:'Áo',quan:'Quần',giay:'Giày',mu:'Phụ kiện',bike:'Xe đạp',car:'Ô tô'}[part]||'Công nghệ';
  }
  function product(item,index){
    if(item[1]==='gear'||item[1]==='part')return G.campusIcon(index+4);
    var badge=el('div.h-swatch');
    badge.style.setProperty('--paint','#'+('000000'+item[4].toString(16)).slice(-6));
    var shape={
      decor:'M14 42V24Q14 18 22 18H78Q86 18 86 24V42H94V60H86V66H77V60H23V66H14V60H6V42ZM20 42V53H80V42Z',
      ao:'M35 10Q50 24 65 10L90 24L80 42L69 36V72H31V36L20 42L10 24Z',
      quan:'M29 9H71L78 73H57L50 32L43 73H22Z',
      giay:'M15 24L35 30L48 21L67 40L87 47Q95 58 87 62H14Z',
      mu:'M15 50Q20 14 46 14T77 48L92 57H11Z',
      car:'M6 54V40L21 36L34 21H68L82 36L94 42V55H6Z',
      bike:'M21 53L37 29H67L46 53H21M46 53L33 21H26M80 53L63 16H74'
    }[item[1]];
    if(item[1]==='decor'){
      if(item[2]==='rug')shape='M20 15H80L94 65H6ZM25 21L15 59H85L75 21Z M29 25H71L79 55H21Z';
      if(item[2]==='art')shape='M9 9H91V68H9ZM15 15V62H85V15Z M19 56L38 28L53 45L66 34L82 56Z';
      if(item[2]==='bed')shape='M9 17H18V34H25V24H48V34H77Q91 34 91 45V64H83V56H17V64H9Z';
    }
    var svg='<svg viewBox="0 0 100 80" width="90" height="68" aria-hidden="true"><ellipse cx="50" cy="72" rx="42" ry="4" fill="#13263c22"/>';
    if(item[1]==='bike')svg+='<g stroke="#24374a" stroke-width="4" fill="none"><circle cx="21" cy="53" r="16"/><circle cx="80" cy="53" r="16"/></g>';
    svg+='<path d="'+shape+'" stroke-linejoin="round" stroke-width="'+(item[1]==='bike'?4:1.3)+'" stroke="'+(item[1]==='bike'?'var(--paint)':'#16233588')+'" fill="'+(item[1]==='bike'?'none':'var(--paint)')+'"/>';
    if(item[1]==='car')svg+='<path fill="#d4ebf6" d="M29 35L37 24H49V35ZM53 24H66L75 35H53Z"/><circle cx="24" cy="55" r="10"/><circle cx="76" cy="55" r="10"/>';
    badge.innerHTML=svg+'</svg>';return badge;
  }
  function shop(bag) {
    var w = wallet(), n = G.S.ngoai, male = n && n.g === 'm';
    say(bag?'Đồ đã mua · '+Object.keys(w.owned).length+' món. Để mua thêm, ra phố và chọn cửa hàng trên bản đồ.':'Mai · Mua xong, bạn có thể mặc hoặc dùng món đồ trong túi.');
    if(bag && !Object.keys(w.owned).length) {
      pane.appendChild(el('div.h-line',G.campusIcon(14),el('b','Túi còn trống')));
      say('Chọn Làm thêm để đến trung tâm nhận ca, sau đó ghé cửa hàng.');
      return;
    }
    var filters=el('div.h-categories'),groups=[''];
    goods.forEach(function(item,i){
      var name=category(item[1]);
      if((!bag||w.owned['h'+i])&&groups.indexOf(name)<0)groups.push(name);
    });
    if(groups.indexOf(section)<0){
      if(section==='Nội thất')say('Đến Cửa hàng H trên bản đồ để mua nội thất bằng xu.');
      section='';
    }
    groups.forEach(function(name){
      var pick=button(name||'Tất cả',function(){section=name;open(bag?'bag':'shop');},section===name);
      pick.setAttribute('aria-pressed',String(section===name));filters.appendChild(pick);
    });
    pane.appendChild(filters);
    if(section==='Nội thất')say('Đặt trong Túi đồ để đổi nội thất nhà mình. Mỗi vị trí dùng một món, có thể cất và đặt lại miễn phí.');
    if(section==='Ô tô'||section==='Xe đạp')say('Chọn xe trong Túi đồ, ra phố rồi bấm Lên xe. Cất xe để dùng lại xe đạp miễn phí.');
    var grid = el('div.h-goods'); pane.appendChild(grid);
    goods.forEach(function (item, index) {
      var key = 'h' + index, owned = w.owned[key], part = item[1], style = item[male ? 3 : 2];
      if((bag && !owned)||(section && section!==category(part)))return;
      var tech=part==='gear'||part==='part';
      var color = 'mau' + part.charAt(0).toUpperCase() + part.slice(1);
      var wearing = owned && n && n[part] === style && n[color] === item[4];
      var active=tech ? part==='part'? w.installed[key] : w.device===key : wearing;
      var action=part==='part'?(active?'Tháo ra':'Lắp vào máy'):part==='gear'?(active?'Cất máy':'Mang theo'):wearing?'Đang mặc':'Mặc ngay';
      if(part==='decor')action=G.homeDecor()[style]===key?'Cất vào túi':'Đặt trong nhà';
      if(vehicle(item))action=w.ride===key?'Cất xe':'Chọn xe';
      if(part==='mu'&&wearing)action='Tháo ra';
      var b = button(bag?action:owned?'Đã mua':'Mua · '+item[5]+' xu', function () {
        if (!box.open || tab!==(bag?'bag':'shop'))return;
        if (!w.owned[key]) {
          if(bag || !G.atCounter('shop'))return;
          if (w.coins < item[5]) { feedback.textContent = 'Cần thêm ' + (item[5] - w.coins) + ' xu. Vào Làm thêm để nhận ca.'; return; }
          w.coins -= item[5]; w.owned[key]=true;if(w.wish===key)w.wish='';G.save();open('shop');
          pane.insertBefore(el('div.h-paid','Đã cất '+item[0].toLowerCase()+' vào túi.'),pane.firstChild);return;
        }
        if(!bag)return;
        if(part==='decor'){
          var decor=G.homeDecor();
          if(decor[style]===key)delete decor[style];else decor[style]=key;
          G.save();box.close();G.toast(decor[style]?'Đã đặt '+item[0]+' trong nhà.':'Đã cất '+item[0]+' vào túi.');return;
        }
        if(vehicle(item)){
          if(G.R3&&G.R3.bikeOn())G.R3.setBike(false);
          w.ride=w.ride===key?'':key;G.save();open('bag');
          pane.insertBefore(el('div.h-paid',w.ride?'Đã chọn '+item[0]+'. Ra phố để lên xe.':'Đã chọn xe đạp miễn phí.'),pane.firstChild);
          return;
        }
        if(tech){
          if(part==='part'){
            if(!w.owned.h7){feedback.textContent='Cần có máy tính xách tay trong túi để lắp linh kiện.';return;}
            w.installed[key]=!active;
          }else w.device=active?'':key;
          G.save();open('bag');return;
        }
        if (!n) { feedback.textContent = 'Về sảnh, chọn Tủ đồ để tạo nhân vật 3D trước.'; return; }
        if (part === 'quan' && /^(e|f|g|hf)$/.test(n.ao)) { feedback.textContent = 'Hãy thay váy liền bằng áo rời trước khi mặc quần.'; return; }
        if(part==='mu'&&wearing){n.mu='';n.mauMu=0;G.outfitChanged=true;G.save();open('bag');return;}
        n[part] = style; n[color] = item[4];
        if (!n.quan && part === 'ao') n.quan = male ? 'bm' : 'd';
        G.outfitChanged = true; G.save(); box.close(); G.toast('Đã mặc ' + item[0].toLowerCase() + '.');
      }, !owned);
      b.disabled=bag?!!wearing&&part!=='mu':!!owned;
      var title=item[0]+(vehicle(item)&&w.ride===key?' · Đang chọn':'');
      if(part==='decor'&&G.homeDecor()[style]===key)title+=' · Đang đặt';
      if(bag && active && tech)title+=part==='gear'?' · Đang mang':' · Đã lắp';
      var wanted=!bag&&!owned&&key===w.wish;
      var tile=el('div.h-item',product(item,index),el('b',title),b);
      if(wanted){
        tile.classList.add('h-wanted');
        tile.insertBefore(el('small','Mục tiêu của bạn'),tile.firstChild);
        grid.insertBefore(tile,grid.firstChild);
      }else grid.appendChild(tile);
    });
    var feedback = el('div.h-note', { role: 'status' }); pane.insertBefore(feedback, grid);
  }
  function league() {
    var lang=G.lang(),dv=G.S.dauVao;
    say('Bậc hiện tại · ' + G.rankOf().label);
    say('Bậc học xác định theo kết quả xếp lớp và chứng chỉ. Hoàn thành lần lượt các phòng trong bậc hiện tại.');
    if (!dv) pane.appendChild(button('Xếp lớp', function () {
      box.close(); if (lang === 'zh') G.openZhPlacement(G.goLobby); else G.openPlacement(G.goLobby);
    }));
    say('Thi đua ' + (lang==='zh'?'tiếng Trung':'tiếng Anh')+' · Khi tham gia, bạn chia sẻ mã sinh viên và bậc học đã đồng bộ.');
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
          result.appendChild(el('h3','Sinh viên theo bậc học'));
          data.classes.sort(function(a,b){return b.level-a.level;}).forEach(function(c){
            var name=c.level>=5?'Tốt nghiệp':'H'+Math.max(1,c.level);
            result.appendChild(el('div.h-line',el('b',name),el('div',c.members+' sinh viên')));
            data.students.forEach(function(s){
              if(s.level===c.level)result.appendChild(el('div.h-note'+(s.mine?'.h-paid':''),s.mine?'Bạn':'SV '+s.alias));
            });
          });
          if(!data.classes.length)result.appendChild(el('p','Chưa có lớp tham gia.'));
        };
        x.send(JSON.stringify({ subject: lang, participation: choice }));
      });
    }
    load(null);
  }

  // Nhiệm vụ đi học đi qua trường. Các mục ôn lại sau khi đã làm nhiệm vụ vẫn dùng được.
  var lesson = G.openLesson;
  G.openLesson = function (id) {
    if(!G.allowClass(id)){
      G.toast('Bạn thuộc H'+G.studyLevel()+'. Hãy hoàn thành phòng hiện tại trước.');return;
    }
    if (G.enterChineseRoom && G.enterChineseRoom(id)) return;
    if (!G.atSchool() && !G.today().viec.bai && !(G.isKid && G.isKid())) {
      G.schoolTrip(); return;
    }
    return lesson.apply(this, arguments);
  };
})();
