/* Ephemeral avatars. Never send a save, account name or real age. */
var G=window.G||{};
(function(){
  var el=G.el,alias='',room='',id='',wire=null,ready=false,retry=0,last=0,beat=0,ref=0,peers={},own,owner;
  function child(){return (G.isKid&&G.isKid())||(G.root&&G.root().be&&G.root().be.on);}
  var local=/^(localhost|127\.0\.0\.1)$/.test(location.hostname),status='',moving=false;
  function clean(s){return typeof s==='string'?s.slice(0,24).replace(/[^a-zA-Z0-9 À-ỹ一-鿿_-]/g,'').trim().slice(0,16):'';}
  function look(n){
    n=n||{};
    var a={g:n.g==='m'?'m':'f'};
    ['toc','ao','quan','giay','mu','mat','ageStyle'].forEach(function(k){
      var v=n[k];
      if(k==='ageStyle'||k==='mat'||k==='mu'){
        var options=k==='ageStyle'?['young','adult','mid','older']:k==='mat'?['binh','vui','cuoi','ngac','ngau','tram']:['cap','beret','cloche','straw','nonla','flatcap','tophat','grad','hardhat','phones','elf'];
        if(options.indexOf(v)>=0)a[k]=v;return;
      }
      if(typeof v==='string'&&/^(a|b|c|d|e|f|g|hf|sh|bm|hm|sk|bf)$/.test(v))a[k]=v;
    });
    ['skin','mauToc','mauAo','mauQuan','mauGiay','mauMat','mauMu'].forEach(function(k){
      if(typeof n[k]==='number')a[k]=n[k]&0xffffff;
    });
    return a;
  }
  function tag(c,name){
    var cv=document.createElement('canvas');cv.width=384;cv.height=72;
    var x=cv.getContext('2d');x.font='bold 35px system-ui';x.textAlign='center';
    var w=Math.min(380,x.measureText(name).width+70);
    x.fillStyle='rgba(7,23,40,.9)';x.beginPath();if(x.roundRect)x.roundRect((384-w)/2,3,w,65,30);else x.rect((384-w)/2,3,w,65);x.fill();
    x.fillStyle='#79efd0';x.beginPath();x.arc((384-w)/2+24,35,8,0,7);x.fill();
    x.fillStyle='white';x.fillText(name,202,47,w-55);
    var t=new THREE.Sprite(new THREE.SpriteMaterial({map:new THREE.CanvasTexture(cv),depthWrite:false}));
    t.scale.set(1.52,.285,1);t.position.y=1.53;c.g.add(t);return t;
  }
  function detach(t){if(t&&t.parent)t.parent.remove(t);}
  function untag(t){if(t){detach(t);t.material.map.dispose();t.material.dispose();}}
  function drop(key){
    var p=peers[key];if(!p)return;
    untag(p.tag);G.R3.retire(p.c);detach(p.c.g);detach(p.c.blob);delete peers[key];
  }
  function send(event,data){
    if(wire&&wire.readyState===1)wire.send(JSON.stringify({topic:event==='heartbeat'?'phoenix':room,event:event,payload:data,ref:String(++ref)}));
  }
  function emit(data){
    if(!ready)return;
    data.id=id;
    if(local)wire.postMessage(data);
    else send('broadcast',{type:'broadcast',event:'walk',payload:data});
  }
  function receive(m){
    if(!m||typeof m.id!=='string'||!/^p[0-9a-f]{24}$/.test(m.id)||m.id===id)return;
    if(m.left){drop(m.id);return;}
    if(!owner||typeof m.x!=='number'||typeof m.z!=='number'||!(Math.hypot(owner.x-m.x,owner.z-m.z)<45)||!clean(m.name))return;
    var p=peers[m.id];
    if(!p){
      if(Object.keys(peers).length>=10)return;
      var c=G.R3.neighbor(look(m.style),m.x,m.z);
      p=peers[m.id]={c:c,tag:tag(c,clean(m.name))};
    }
    p.x=m.x;p.z=m.z;p.dir=/^(up|down|left|right)$/.test(m.dir)?m.dir:'down';p.time=Date.now();
  }
  G.neighborStop=function(){
    if(ready)emit({left:true});
    var old=wire;wire=null;ready=false;room='';owner=null;untag(own);own=null;
    if(old)old.close();
    Object.keys(peers).forEach(drop);
  };
  function connect(topic){
    retry=Date.now()+8000;room=topic;last=0;beat=Date.now();status='Đang kết nối';
    id='p';crypto.getRandomValues(new Uint8Array(12)).forEach(function(b){id+=('0'+b.toString(16)).slice(-2);});
    if(local){
      var ch=wire=new BroadcastChannel(room);
      ch.onmessage=function(e){if(wire===ch)receive(e.data);};ready=true;return;
    }
    if(!G.cloudReady()||!G.cloudUser()){status='Đăng nhập để gặp bạn trên phố.';return;}
    var ws=wire=new WebSocket(G.CLOUD_URL.replace(/^https:/,'wss:').replace(/\/$/,'')+'/realtime/v1/websocket?apikey='+encodeURIComponent(G.CLOUD_KEY)+'&vsn=1.0.0');
    function fail(){if(wire===ws){status='Mất kết nối. Đang thử lại…';G.neighborStop();retry=Date.now()+8000;}}
    ws.onclose=fail;
    ws.onopen=function(){
      if(wire===ws)send('phx_join',{config:{broadcast:{ack:false,self:false},presence:{enabled:false},private:false}});
    };
    ws.onmessage=function(e){
      if(wire!==ws||typeof e.data!=='string'||e.data.length>4096)return;
      var a;try{a=JSON.parse(e.data);}catch(ignore){return;}
      if(!a||a.topic!==room||!a.payload)return;
      if(a.event==='phx_reply'){if(a.payload.status==='ok')ready=true;else fail();}
      if(a.event==='phx_error'||a.event==='phx_close')fail();
      if(ready&&a.event==='broadcast'&&a.payload.event==='walk')receive(a.payload.payload);
    };
  }
  G.neighborFrame=function(dt,c){
    if(!local&&alias&&(!G.cloudUser||!G.cloudUser()))alias='';
    if(!alias||!c||!c.g.visible||document.hidden||child()){
      if(wire)G.neighborStop();return;
    }
    var topic='realtime:connectlife-street-'+G.lang(),now=Date.now();
    if(room&&room!==topic)G.neighborStop();
    if(!wire&&now>=retry){
      try{connect(topic);}catch(ignore){status='Chưa thể kết nối';G.neighborStop();}
    }
    if(!ready){if(wire&&now-beat>15000)G.neighborStop();return;}
    if(!own||owner!==c){untag(own);owner=c;own=tag(c,alias);}
    if(now-beat>24000){beat=now;send('heartbeat',{});}
    if(now-last>(c.moving?220:1800)||moving!==c.moving){
      last=now;moving=c.moving;
      emit({x:c.x,z:c.z,dir:c.edir,name:alias,style:look(G.S.ngoai)});
    }
    Object.keys(peers).forEach(function(k){
      var p=peers[k],a=p.c,f=1-Math.exp(-dt*12);
      if(now-p.time>7500||Math.hypot(p.x-c.x,p.z-c.z)>48){drop(k);return;}
      G.R3.drawPlayer(a,a.x+(p.x-a.x)*f,a.z+(p.z-a.z)*f,Math.hypot(p.x-a.x,p.z-a.z)>.035,p.dir,dt,false);
    });
  };
  G.neighborSettings=function(){
    if(child())return;
    var dlg=el('dialog.welcome-guide',{'aria-label':'Gặp bạn trên phố'}),field=el('input',{maxlength:16,placeholder:'Ví dụ Minh An'}),note=el('p',{role:'status'});
    field.value=alias;
    function refresh(){note.textContent=ready?'Đang kết nối · '+Object.keys(peers).length+' người ở gần':alias?status:'Đang chơi riêng';}
    function leave(){G.neighborStop();alias='';dlg.close();}
    function join(){
      if(!clean(field.value)||field.value.indexOf('@')>=0){note.textContent='Hãy nhập biệt danh, tránh dùng email.';return;}
      if(!local&&(!G.cloudReady()||!G.cloudUser())){note.textContent='Hãy đăng nhập trước khi tham gia.';return;}
      G.neighborStop();alias=clean(field.value);retry=0;dlg.close();
      if(document.getElementById('play').style.display!=='block')G.goCity(G.lang());
    }
    dlg.appendChild(el('h2',local?'Gặp bạn trên phố · Cùng máy':'Gặp bạn trên phố'));
    dlg.appendChild(el('p',(local?'Bản thử giữa các tab cùng trình duyệt. ':'')+'Người trong cùng thành phố có thể thấy biệt danh, diện mạo và vị trí trong game. Tên do người chơi tự đặt. Mở Điện thoại để ngừng chia sẻ.'));
    dlg.appendChild(el('label','Biệt danh trên đầu nhân vật',field));refresh();dlg.appendChild(note);
    dlg.appendChild(el('div.welcome-actions',el('button.btn.seal',{onclick:join},alias?'Đổi tên':'Tham gia'),el('button.btn',{onclick:alias?leave:function(){dlg.close();}},alias?'Chơi riêng':'Để sau')));
    document.body.appendChild(dlg);var timer=setInterval(refresh,2000);dlg.onclose=function(){clearInterval(timer);dlg.remove();};dlg.showModal();
  };
  document.addEventListener('visibilitychange',function(){if(document.hidden)G.neighborStop();});
  window.addEventListener('pagehide',G.neighborStop);
})();
