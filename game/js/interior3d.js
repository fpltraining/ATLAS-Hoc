/* Giảng đường Đại học H. Cùng hệ tọa độ với đường đi, 100 đơn vị = 1 m. */
var G = window.G || (window.G = {});
(function () {
  var T, renderer, camera, scene, key, canvas, cast = {}, last, lecture=0, batches, doors, slide, target, hall, zh, staticRoot;
  var wood = 0x945332, oak = 0xc18a57, dark = 0x422e2a, gold = 0xd3a357, white = 0xfff1d8, green = 0x154d48, steel = 0x243744;
  function group(parent) { var g = new T.Group(); (parent || staticRoot).add(g); return g; }
  function piece(type, x, y, z, w, h, d, color, a, b, c, parent) {
    var o = new T.Object3D(); o.position.set(x,y,z); o.scale.set(w,h,d); o.rotation.set(a || 0,b || 0,c || 0); o.updateMatrix();
    var bin = type + '-' + (parent ? parent.id : 0);
    if (!batches[bin]) batches[bin] = { list: [], type: type, root: parent || staticRoot };
    batches[bin].list.push([o.matrix, new T.Color(color).convertSRGBToLinear()]);
  }
  function box(x,y,z,w,h,d,color,a,b,c,parent) { piece('box',x,y,z,w,h,d,color,a,b,c,parent); }
  // Vân gỗ theo trục dài của từng tấm ván, nhiễu mịn trên đá và tường.
  function finishSurface(mat) {
    mat.onBeforeCompile=function (shader) {
      var vary='varying vec3 hLocal; varying vec3 hPos; varying float hOak;\n';
      shader.vertexShader=vary+shader.vertexShader.replace('#include <begin_vertex>',[
        '#include <begin_vertex>',
        'hLocal=position*vec3(length(instanceMatrix[0].xyz),length(instanceMatrix[1].xyz),length(instanceMatrix[2].xyz));',
        'hPos=(instanceMatrix*vec4(position,1.)).xyz;',
        'hOak=step(instanceColor.g*1.66,instanceColor.r)*step(instanceColor.b*1.48,instanceColor.g);'
      ].join('\n'));
      shader.fragmentShader=vary+[
        'float hhash(vec2 p){ vec3 q=fract(vec3(p.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }',
        'float hnoise(vec2 p){vec2 a=floor(p), f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hhash(a),hhash(a+vec2(1,0)),f.x),mix(hhash(a+vec2(0,1)),hhash(a+vec2(1)),f.x),f.y);}'
      ].join('\n')+'\n'+shader.fragmentShader.replace('#include <color_fragment>',[
        '#include <color_fragment>',
        'vec2 uvH=vec2(hLocal.x,hLocal.z+hLocal.y);',
        'float vH=uvH.y+.022*hnoise(uvH*vec2(1.2,5.0)+hPos.z);',
        'float grain=hnoise(vec2(uvH.x*3.5,vH*140.0))*.25+hnoise(vec2(uvH.x*1.2,vH*28.0))*.24;',
        'float stone=hnoise((hPos.xy+hPos.zz)*28.0)*.05+hnoise((hPos.xy+hPos.zz)*3.0)*.055;',
        'diffuseColor.rgb*=mix(.935+stone,.73+grain,hOak);'
      ].join('\n'));
    };
  }
  function finish() {
    Object.keys(batches).forEach(function (name) {
      var batch = batches[name], list = batch.list, type = batch.type;
      var geom = type === 'pot' ? new T.CylinderGeometry(.5,.36,1,20) : type === 'leaf' ? new T.SphereGeometry(.5,10,7) : new T.BoxGeometry(1,1,1);
      var mesh = new T.InstancedMesh(geom, new T.MeshStandardMaterial({roughness:.7}), list.length);
      finishSurface(mesh.material);
      list.forEach(function (p,i) { mesh.setMatrixAt(i,p[0]); mesh.setColorAt(i,p[1]); });
      mesh.castShadow = mesh.receiveShadow = true; mesh.frustumCulled = false; batch.root.add(mesh);
    });
    batches = null;
  }
  function inscription(text,x,y,z,w,h,bg,fg) {
    var cv=document.createElement('canvas'), ink=cv.getContext('2d'), board=bg==='#173f3e';
    cv.width=1536;cv.height=Math.round(cv.width*h/w);
    var tex=new T.CanvasTexture(cv);tex.encoding=T.sRGBEncoding;tex.anisotropy=8;
    var face=new T.Mesh(new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({map:tex,transparent:board,depthWrite:!board}));
    function write(){
      ink.clearRect(0,0,cv.width,cv.height);
      if(!board){ink.fillStyle=bg;ink.fillRect(0,0,cv.width,cv.height);}
      var title=String(text);if(title.normalize)title=title.normalize('NFC');
      ink.fillStyle=fg;ink.textAlign='center';ink.textBaseline='middle';
      var px=Math.floor(cv.height*.59);
      function font(){ink.font='600 '+px+'px "Be Vietnam Pro", Arial, sans-serif';}
      font();
      px=Math.floor(px*Math.min(1,cv.width*.95/ink.measureText(title).width));font();
      ink.fillText(title,cv.width/2,cv.height*.53);tex.needsUpdate=true;
    }
    write();
    if(document.fonts && document.fonts.load)document.fonts.load('600 32px "Be Vietnam Pro"','Hỏi, phủ định, nơi chốn').then(write,write);
    face.position.set(x,y,z); staticRoot.add(face);
  }
  function plant(x,z,s) {
    piece('pot',x,.23*s,z,.54*s,.46*s,.54*s,0xb26944);
    piece('pot',x,.45*s,z,.58*s,.08*s,.58*s,0xe9b788);
    for (var i=0;i<14;i++) {
      var a=i*2.4, k=(i%5)/5;
      piece('leaf',x+Math.cos(a)*.18*s,(.81+k*.36)*s,z+Math.sin(a)*.18*s,.15*s,(.88+k*.25)*s,.055*s,[0x275438,0x497846,0x80964e][i%3],0,-a,.8*k-.94);
    }
  }
  function bookcase(x,z) {
    box(x,1.38,z,1.47,2.76,.35,dark);
    for (var j=0;j<6;j++) {
      box(x,.13+j*.5,z+.1,1.55,.065,.56,oak);
      for (var i=0;i<12;i++) {
        var h=.26+.13*Math.abs(Math.sin(i*51+j));
        box(x-.63+i*.114,.17+j*.5+h/2,z+.23,.1,h,.2,[0x733a30,0x2f5a58,0x334978,0xbe8743,0x9eae99][(i+j*2)%5]);
        box(x-.63+i*.114,.23+j*.5,z+.335,.087,.014,.01,gold);
      }
    }
  }
  function chair(s, movable) {
    var x=s.x/100,z=s.y/100-.32, g=movable ? group() : null, col=s.c==='g'?green:0x773d2c;
    if (movable) slide=g;
    [-1,1].forEach(function (side) {
      box(x+side*.195,.22,z-.18,.038,.44,.038,steel,0,0,0,g);
      box(x+side*.195,.365,z+.265,.04,.735,.042,steel,-.06,0,0,g);
    });
    box(x,.415,z+.036,.49,.055,.552,oak,0,0,0,g);
    box(x,.46,z+.036,.48,.065,.527,col,0,0,0,g);
    box(x,.717,z+.265,.49,.206,.062,col,-.09,0,0,g);
    box(x,.838,z+.255,.51,.04,.075,oak,0,0,0,g);
  }
  function desk(x,z,n) {
    box(x,.74,z,2.65,.091,1.06,oak);
    box(x,.665,z,2.58,.08,1.01,wood);
    box(x,.48,z-.411,2.4,.38,.045,wood);
    [-1,1].forEach(function (a) {
      [-1,1].forEach(function (b) { box(x+1.19*a,.344,z+.397*b,.075,.69,.075,steel); });
      box(x+a*1.19,.084,z,.065,.05,.89,steel);
      var dx=x+.64*a, col=[0x244e61,0x9e4936,0x316c5b][(n+(a+1))%3];
      var page=.16;
      box(dx,.792,z+page,.63,.012,.422,col);
      [-1,1].forEach(function (side) {
        box(dx+.15*side,.817,z+page,.295,.037,.39,white,0,0,-side*.045);
        for (var i=0;i<6;i++) box(dx+.15*side,.841,z+page-.115+i*.043,.21,.004,.008,0x917f68,0,0,-side*.045);
      });
      box(dx+.39,.798,z+.04,.019,.018,.29,0xce7135,0,-.32);
    });
  }
  var glazing,fixtures,publicLights=[];
  function windows(x,z) {
    glazing=group();
    for(var i=0;i<4;i++) {
      var zz=z+1.2+i*2.45;
      box(x,1.96,zz,.1,3.92,2.46,0x9fcbd4,0,0,0,glazing);
      for(var j=0;j<4;j++) {
        box(x+.06,1.11,zz-.88+j*.58,.04,1.33+.55*Math.cos(i+j),.55,0x779d8b,0,0,0,glazing);
      }
      box(x+.11,2.02,zz-1.18,.18,4.04,.15,white);
      box(x+.11,1.84,zz,.12,2.63,.051,white);
      box(x+.11,2.55,zz,.14,.062,2.42,white);
      box(x+.15,.89,zz,.35,.12,2.45,oak);
      for(j=0;j<6;j++) box(x+.16+.045*Math.cos(j*3),2.32,zz-1.1+j*.068,.08,2.86,.077,j%2?0xe9c897:0xd9ae77);
    }
  }
  var liftLeaves=[],callLight;
  function entrance(x,z,label,hint,i,floor) {
    var open=!hint;
    var leaf=group(); leaf.position.set(x-.645,0,z); doors.push({ g:leaf, x:x, z:z, i:i, open:open });
    box(x,1.2,z-.09,1.44,2.4,.11,0x24272c);
    [-1,1].forEach(function (v) { box(x+v*.71,1.24,z,.13,2.48,.23,dark); box(x+v*.77,1.24,z,.028,2.48,.24,gold); });
    box(x,2.47,z,1.64,.16,.26,wood);
    box(.645,1.18,0,1.29,2.36,.09,zh?0x833528:wood,0,0,0,leaf);
    box(.645,1.61,.058,.98,1.08,.038,dark,0,0,0,leaf);
    box(.645,1.61,.083,.87,.975,.034,0x7498a0,0,0,0,leaf);
    box(.645,1.61,.11,.04,.99,.04,oak,0,0,0,leaf);
    box(.645,.53,.061,1.02,.75,.032,oak,0,0,0,leaf);
    box(.645,.53,.085,.91,.64,.03,wood,0,0,0,leaf);
    box(1.12,1,.1,.092,.29,.08,gold,0,0,0,leaf);
    box(1.04,1.03,.17,.24,.055,.067,gold,0,0,0,leaf);
    var msg=hint||'Được vào';
    inscription(msg,x,2.29,z+.18,1.26,.27,open?'#155e50':'#773b2c','#fff9e8');
    box(x,2.84,z,1.62,.48,.14,gold);
    inscription((floor===5?'T5':'H'+floor)+' · '+label,x,2.84,z+.075,1.53,.41,open?'#154945':'#5b3932','#fff1c5');
  }
  // Two shared, unshadowed lights per public room. Keep the light count
  // constant across dusk so no shader variant is compiled at sunset.
  function wallLights(z){
    fixtures=group();
    [3.65,11.68].forEach(function(x){
      box(x,3.94,z+.1,1.88,.2,.22,steel);
      box(x,3.92,z+.22,1.7,.115,.085,0xffedce,0,0,0,fixtures);
      var lamp=new T.PointLight(0xffd397,0,9,1.45);
      lamp.position.set(x,3.57,z+1.85);staticRoot.add(lamp);publicLights.push(lamp);
    });
  }
  var skyLight,sunLight,homeLights=[];
  function interiorTime(sc,now){
    var hour=sc.kind==='classroom'?10:G.schoolClock(now).hour,home=sc.venue==='flat'||sc.venue==='dorm';
    var night=Math.max(0,Math.min(1,hour<12?(7-hour)/2.25:(hour-17)/2.25));
    var dawn=Math.max(0,1-Math.abs(hour-6)/1.5);
    var sunset=Math.max(0,1-Math.abs(hour-17.8)/1.45);
    var darkness=home?night:night*.78;
    var panes=glazing.children[0].material;
    panes.color.setRGB(1-.95*night,1-.91*night,1-.78*night);
    panes.emissive.setRGB(.065*(1-night)+.28*sunset,.09*(1-night)+.073*sunset,.13*(1-night)+.024*night);
    if(fixtures){
      var lit=night*night*(3-2*night);
      fixtures.children[0].material.emissive.setRGB(1.3*lit,.86*lit,.46*lit);
      publicLights.forEach(function(l){l.intensity=1.46*lit;});
    }
    scene.background.setRGB(.827-.73*night+.22*dawn,.902-.76*night+.035*dawn,.93-.68*night-.09*dawn);
    skyLight.intensity=.81-.46*darkness;
    sunLight.intensity=.79-.64*darkness;
    skyLight.color.setRGB(1-.29*night,.96-.19*night,.92+.02*night);
    sunLight.color.setRGB(1,.88-.18*dawn-.24*sunset,.725-.26*dawn-.33*sunset);
    homeLights.forEach(function(l){l.intensity=.12+darkness*1.54;});
  }
  var ball;
  function gym(){
    var x=7.68,blue=zh?0x973d2c:0x1d596d,orange=0xf25b19;
    function mesh(geo,color,parent){
      var o=new T.Mesh(geo,new T.MeshStandardMaterial({color:color,roughness:.65}));
      (parent||staticRoot).add(o);return o;
    }
    function ring(y,z,r,t,col){
      var o=mesh(new T.TorusGeometry(r,t,7,48),col);o.rotation.x=Math.PI/2;o.position.set(x,y,z);
    }
    box(x,.006,3.46,4.84,.011,5.62,blue);
    ring(.021,6.26,1.78,.024,white);
    box(x,.019,6.26,4.87,.014,.055,white);
    [-1,1].forEach(function(a){
      box(x+2.42*a,.02,3.46,.05,.013,5.62,white);
      for(var k=0;k<4;k++)box(x+2.52*a,.019,2.42+k*.88,.2,.014,.058,white);
      box(x+5.82*a,.014,5.9,.056,.018,10.32,white);
      for(var j=0;j<3;j++){
        var dx=x+a*(5.91+.43*j);
        box(dx,.17+.23*j,5.17,.46,.34+.46*j,4.18,wood);
        box(dx,.36+.46*j,5.17,.46,.062,4.18,blue);
      }
      inscription(zh?'篮球社':'BASKETBALL',x+a*3.55,2.83,.72,3.35,.68,zh?'#872c26':'#135264','#fff1c2');
    });
    box(x,.016,.84,11.66,.02,.06,white);
    box(x,1.68,.92,.25,3.36,.32,steel);
    box(x,1.05,1.04,.56,2.1,.52,blue);
    box(x,3.48,1.42,1.94,1.18,.12,white);
    [-1,1].forEach(function(a){
      box(x+a*.32,3.33,1.49,.044,.53,.02,orange);
      box(x,3.33+a*.25,1.49,.68,.044,.02,orange);
    });
    box(x,3.05,1.66,.18,.045,.34,orange);
    ring(3.05,2.1,.326,.035,0xdb4418);
    for(var n=0;n<12;n++){
      var angle=n*Math.PI/6;
      box(x+.255*Math.sin(angle),2.844,2.1+.255*Math.cos(angle),.011,.42,.011,white,.31,angle,0);
    }
    ring(2.65,2.1,.19,.009,white);
    ball=group();
    mesh(new T.SphereGeometry(.134,24,16),0xe26920,ball);
    for(var i=0;i<3;i++){
      var seam=mesh(new T.TorusGeometry(.133,.004,5,28),0x39221c,ball);
      if(i===1)seam.rotation.y=Math.PI/2;
      if(i===2)seam.rotation.x=Math.PI/2;
    }
  }
  function playCourt(hero,d){
    if(!d){ball.position.set(7.98,.14,6.36);return;}
    var f=d.flight,t=Math.max(0,(f-.25)/1.05),lift=Math.min(1,f/.25,Math.max(0,1-(f-.52)*2.5));
    G.R3.freeThrow(hero,lift);
    var start=hero.g.position;
    if(!t){ball.position.set(start.x,1.19+.71*lift,start.z-.37+.1*lift);return;}
    var dx=d.error,travel=Math.min(1,t);
    var bx=start.x+(7.68+dx-start.x)*travel,bz=start.z-.27+(2.1-start.z+.27)*travel;
    var by=1.9+1.15*t+5.4*t*(1-t);
    if(t>1){
      var seconds=(t-1)*1.05;
      bx+=dx*seconds*1.55;
      bz+=seconds*(Math.abs(dx)>.18?2.45:1.35);

    }
    if(f>1.755){
      var back=Math.min(1,(f-1.755)/.595);
      bx+=(start.x-bx)*back;
      bz+=(start.z-.37-bz)*back;
      by=.134+1.056*back+1.736*back*(1-back);
    }
    ball.position.set(bx,Math.max(.134,by),bz);ball.rotation.x=-t*7;
  }
  function library(){
    var colors=[0x305a56,0x944231,0x344667,0x956831,0x607b74,0xc2a278,0x713b42];
    var panel=zh?'#742d25':'#1b4c46';
    [2.14,4.91,10.45,13.22].forEach(function(x,i){
      box(x,1.66,.73,2.69,3.32,.19,wood);
      [-1,0,1].forEach(function(k){box(x+1.32*k,1.66,1,.065,3.32,.54,oak);});
      for(var row=0;row<6;row++){
        var y=.14+row*.52;
        box(x,y,1,2.69,.061,.55,oak);
        for(var j=0;j<18;j++){
          var seed=i*19+row*13+j*11,h=.31+.017*(seed%9),dx=x+(j-8.5)*.139+(j<9?-.035:.035);
          if(seed%23===0)continue;
          box(dx,y+.031+h/2,1.02,.126,h,.36,colors[seed%7]);
          box(dx,y+h-.038,1.205,.103,.019,.012,gold);
        }
      }
      inscription((zh?['HSK 1','HSK 2','HSK 3','HSK 4 +']:['A1','A2','B1','B2 +'])[i],x,3.12,1.29,1.02,.32,panel,'#ffebc3');
    });
    box(7.68,1.64,.8,2.9,3.28,.19,green);
    inscription(zh?'图 书 馆':'LIBRARY',7.68,2.52,.92,2.73,.66,panel,'#fff0ca');
    box(7.68,.5,3.07,3.71,1,.76,wood);
    box(7.68,1.035,3.07,3.86,.09,.87,oak);
    inscription(zh?'借阅服务':'Information',7.68,.65,3.46,2.19,.39,panel,'#fff0ca');
    for(var k=0;k<5;k++)box(8.86,1.118+k*.076,3.1,.55,.073,.38,colors[k],0,.08*k);
    [4.07,9.99].forEach(function(x,i){
      desk(x,5.99,i);
      [-.64,.64].forEach(function(dx){chair({x:(x+dx)*100,y:717,c:'g'},false);});
      box(x,.824,5.67,.32,.065,.2,steel);
      box(x,1.08,5.67,.035,.51,.035,gold);
      box(x,1.32,5.67,.67,.15,.25,green);
      box(x,1.24,5.67,.56,.033,.18,0xffe9a3);
    });
    plant(1.32,3.14,1.5);plant(13.92,3.14,1.5);
  }
  var trays=[];
  function diningRoom(){
    var pine=zh?0x963d2f:0x1a594f,tile=0xece3cd;
    box(7.65,2.31,.63,11.8,3.27,.15,pine);
    inscription(zh?'食 堂   /   午 餐':'CAMPUS   /   LUNCH',7.68,3.18,.76,4.8,.5,'#173f3e','#fff2ca');
    [3.85,7.68,11.51].forEach(function(x,i){
      var title=(zh?['蔬菜饭','鸡肉饭','鱼肉饭']:['Vegetable rice','Chicken rice','Fish and rice'])[i];
      box(x,2.23,.78,3.27,.95,.13,oak);
      inscription(title,x,2.24,.86,3.13,.77,'#273938','#fff4d8');
      box(x,.53,2.89,3.79,1.03,.93,pine);
      box(x,1.095,2.89,3.82,.11,1.08,tile);
      for(var j=-1;j<=1;j++){
        var dx=x+j*.93;
        box(dx,1.18,2.85,.8,.1,.56,steel);
        box(dx,1.24,2.85,.71,.045,.48,[0x82a746,0xe7b254,0xcf6f39][j+1]);
        for(var k=0;k<5;k++)piece('leaf',dx+.23*Math.sin(k*2),1.281,2.85+.12*Math.cos(k*2),.23,.115,.18,[0xa5bf51,0xf1cb82,0xaa4f25][j+1]);
      }
      [-1,1].forEach(function(side){box(x+side*1.74,1.55,2.57,.044,.89,.044,steel);});
      box(x,1.99,2.72,3.64,.073,.62,wood);
      box(x,1.94,2.91,3.54,.023,.09,0xffdda3);
      box(x,.45,3.37,3.65,.67,.064,oak);
      for(k=0;k<8;k++)box(x-1.55+k*.44,.45,3.42,.025,.67,.02,wood);
    });
    [3.76,11.58].forEach(function(x){
      box(x,.767,6.42,4.28,.117,1.22,oak);
      [-1,1].forEach(function(q){
        box(x+1.72*q,.38,6.42,.083,.74,.96,steel);
        box(x+1.72*q,.08,6.42,.39,.075,1.06,steel);
      });
      [-1.39,0,1.39].forEach(function(k){
        chair({x:(x+k)*100,y:760,c:'g'},false);
        box(x+k,.832,6.56,.83,.011,.63,pine);
      });
      piece('pot',x,.959,6.02,.14,.27,.14,white);
      for(var j=0;j<3;j++)piece('leaf',x+(j-1)*.068,1.17,6.02,.12,.23,.055,green,0,0,j-.95);
    });
    [2.37,10.19,12.97,5.15].forEach(function(x,i){
      var g=group();trays.push(g);g.visible=false;
      box(x,.848,6.75,.75,.023,.49,0xb57440,0,0,0,g);
      piece('pot',x,.91,6.78,.345,.108,.345,white,0,0,0,g);
      piece('leaf',x,.984,6.78,.33,.095,.31,0xfff4d9,0,0,0,g);
      var food=i===3&&G.mealTray()?G.mealTray()[4]:[0x78a646,0xc26f38,0xe69570][i%3];
      for(var n=0;n<4;n++)piece('leaf',x+.081*Math.sin(n*2),1.024,6.78+.071*Math.cos(n*2),.115,.052,.093,food,0,0,0,g);
      piece('pot',x+.25,.968,6.65,.14,.206,.14,0x92c7ce,0,0,0,g);
    });
    plant(1.07,2.77,1.46);plant(14.5,2.77,1.46);
  }
  // The same timetable drives the route on either side of each doorway.
  function lunchRoute(t,i){
    if(i<1||i>3)return -1;
    var elapsed=t-38-(i-1)*1.55;
    return elapsed>=0&&elapsed<32?elapsed:-1;
  }
  function diners(s,t,dt){
    actor('cook',7.68,1.97,'down',false,false,0,0,dt,'mai');
    for(var i=1;i<=3;i++){
      var u=lunchRoute(t,i),q=Math.min(u,32-u),tray=trays[i-1];
      tray.visible=u>=11&&u<=20.3;
      tray.position.set(0,0,0);tray.quaternion.identity();
      if(q<7.6)continue;
      var x=[0,2.37,10.19,12.97][i],look=G.SEATS.classroom_en.mates[i-1].n,id='roster-'+look+'-'+i;
      if(u<16||q<11.7){
        var p;
        if(u<10.4)p=pathAt([[7.68,10.67],[7.44,8.4],[7.44,4.14]],(u-7.6)/2.8);
        else if(u<11)p=[7.44,4.14,'up'];
        else if(u<16){
          p=pathAt([[7.44,4.14],[8.32,4.7],[8.32,8.47],[x,8.47],[x,7.28]],(u-11)/5);
        }else p=pathAt([[x,7.28],[x,8.47],[7.68,8.58],[7.68,10.67]],1-(q-7.6)/4.1);
        var walker=actor(id,p[0],p[1],p[2],u<10.4||u>=11,false,0,i,dt,look);
        if(u>=11&&u<16)G.R3.carryTray(walker,tray,x);
      }else{
        var c=actor(id,x,7.28,'up',false,true,0,i,dt,look);
        G.R3.eatPose(c,u+i);
      }
    }
    var mine=trays[3];
    mine.visible=!!G.mealTray();
    if(s.lunch){mine.position.set(0,0,0);mine.quaternion.identity();}
    else if(mine.visible)G.R3.carryTray(cast.me,mine,5.15);
  }
  var award,cap;
  function auditorium(){
    var navy=zh?0x7b2934:0x113d50,back=zh?'#7b2934':'#113d50';
    box(7.68,2.19,.81,12.21,4.37,.26,navy);
    box(7.68,.009,5.86,2.46,.02,10.48,0x982f3e);
    [-1,1].forEach(function(side){
      box(7.68+1.165*side,.023,5.86,.035,.009,10.48,gold);
      box(7.68+side*3.62,2.22,1.05,.052,3.65,.065,gold);
      for(var j=0;j<12;j++)box(7.68+side*(3.94+j*.203),2.18,1.12+.075*(j%2),.225,4.35,.19,j%2?0x77273b:0x9e3b43,0,.21*side);
      for(var k=0;k<2;k++)for(var n=0;n<3;n++)chair({x:768+side*(212+112*n),y:617+144*k,c:'g'},false);
      plant(7.68+side*3.31,3.23,1.28);
      box(7.68+side*2.27,.98,1.68,.064,1.96,.064,gold);
      piece('pot',7.68+side*2.27,1.97,1.68,.56,.38,.56,0xffe4a9,Math.PI);
    });
    inscription(zh?'汉语学院   /   HSK 5':'CONNECTLIFE   /   GRADUATION',7.68,3.23,1.02,6.82,.67,back,'#ffda90');
    inscription(G.playerName(),7.68,2.51,1.02,5.96,.74,back,'#fff6da');
    box(7.68,2.03,1.03,5.24,.026,.04,gold);
    award=group();cap=group();
    box(0,0,0,.445,.321,.027,gold,0,0,0,award);
    box(0,0,.016,.418,.297,.01,0xfff0ca,0,0,0,award);
    for(var i=0;i<4;i++)box(0,.077-i*.035,.024,i===0?.18:.31,.009,.005,navy,0,0,0,award);
    piece('leaf',.128,-.093,.03,.058,.061,.014,0xb73331,0,0,0,award);
    piece('pot',0,0,0,.335,.118,.335,0x151a2c,0,0,0,cap);
    box(0,.067,0,.44,.023,.44,0x141c31,0,.785,0,cap);
    box(.14,.084,.045,.277,.012,.012,gold,0,-.25,0,cap);
    box(.268,-.016,.08,.015,.193,.016,gold,0,0,0,cap);
    piece('pot',.268,-.119,.08,.038,.093,.038,gold,0,0,0,cap);
  }
  function celebration(hero,s,dt){
    actor('dean',6.47,3.05,'down',false,false,0,0,dt,zh?'wang':'nora');
    actor('tutor',8.89,3.05,'down',false,false,0,1,dt,'tom');
    G.SEATS.classroom_en.mates.slice(0,6).forEach(function(m,i){
      actor('guestG'+i,7.68+(i<3?-1:1)*(2.12+1.12*(i%3)),5.85,'up',false,true,0,i+1,dt,m.n);
    });
    award.visible=cap.visible=!!s.posing;
    if(!s.posing)return;
    G.R3.holdAward(hero);
    award.quaternion.copy(hero.g.quaternion);
    award.position.set(0,1.11,.292).applyQuaternion(award.quaternion);
    award.position.x+=hero.g.position.x;award.position.z+=hero.g.position.z;
    if(hero.mix&&hero.legs[15]){
      hero.legs[15].getWorldPosition(cap.position);
      cap.position.y+=.287;
    }else cap.visible=false;
    cap.quaternion.copy(hero.g.quaternion);
  }
  function dormitory(){
    var linen=0xfff3df,blue=zh?0x944940:0x235773;
    box(7.68,.016,5.78,4.68,.024,5.63,blue);
    [-1,1].forEach(function(s){
      box(7.68+s*2.21,.032,5.78,.046,.012,5.39,gold);
      box(7.68,.032,5.78+s*2.68,4.43,.012,.046,gold);
      var x=7.68+s*4.53,color=s===1?0x4b7b75:blue;
      box(x,.26,4.98,3.46,.34,1.76,oak);
      box(x,.48,4.98,3.4,.22,1.7,linen);
      box(x-s*.51,.61,4.98,2.44,.13,1.74,color);
      box(x+s*.61,.69,4.98,.25,.04,1.73,linen);
      box(x+s*1.73,.62,4.98,.11,1.22,1.84,wood);
      piece('leaf',x+s*1.21,.677,4.98,.85,.26,1.33,linen,0,0,.08*s);
      for(var i=0;i<3;i++){
        box(x+(i-1)*1.12,.257,5.88,1.07,.29,.04,wood);
        box(x+(i-1)*1.12,.28,5.912,.27,.044,.043,gold);
        box(x-s*(1.37-.117*i),.68,4.98,.048,.018,1.74,linen);
      }
      desk(x,1.72,s+1);
      chair({x:(x+s*.64)*100,y:287,c:'g'},false);
      box(x,2.07,.94,3.18,.089,.57,oak);
      for(i=0;i<10;i++){
        var h=.32+.042*(i%4);
        box(x-.7+i*.14,2.11+h/2,.94,.125,h,.35,[color,oak,linen,green][i%4]);
      }
      box(x,.81,1.47,.29,.045,.24,steel);
      box(x,1.15,1.47,.032,.68,.032,gold);
      piece('pot',x,1.52,1.47,.43,.31,.43,0xffd491,Math.PI);
      var lamp=new T.PointLight(0xffbd72,.25,7,1.3);
      lamp.position.set(x,1.63,1.94);staticRoot.add(lamp);homeLights.push(lamp);
      box(7.68+s*.685,1.41,1.19,1.35,2.82,.99,oak);
      box(7.68+s*.685,1.41,1.7,1.24,2.68,.055,wood);
      box(7.68+s*.135,1.35,1.76,.052,.45,.079,gold);
      plant(7.68+s*5.94,7.13,1.23);
    });
    inscription(zh?'宿舍  ·  101':'ROOM  101',7.68,3.22,.73,2.85,.53,'#1b4949','#ffedcb');
  }
  function apartment(state){
    var ink=zh?0x943c2e:0x28585c,cloth=G.homeColor('sofa',zh?0x916047:0x537a80);
    var rug=G.homeColor('rug',zh?0x9f4433:0x3e6866),cover=G.homeColor('bed',zh?0xba6946:0x365777);
    var accent=G.homeColor('art',zh?0xd18942:0x59939a),cream=0xf6ead4;
    // Recessed kitchen and breakfast corner.
    for(var i=0;i<5;i++){
      var x=1.18+i*.78;
      box(x,.47,1.05,.77,.91,.82,ink);
      box(x,.49,1.47,.72,.78,.035,zh?0x9f5241:0x43716d);
      box(x,.77,1.5,.24,.043,.065,gold);
      if(i!==2){
        box(x,2.38,.81,.75,.88,.49,oak);
        box(x,2.39,1.08,.68,.79,.055,cream);
        box(x,2.11,1.12,.2,.04,.04,gold);
      }
    }
    box(2.74,.95,1.07,4.02,.096,.98,cream);
    box(1.85,1.01,1.1,.85,.025,.53,steel);
    box(1.85,1.027,1.1,.73,.02,.45,0x34535b);
    box(1.85,1.19,.82,.045,.36,.045,steel);box(1.85,1.36,.97,.045,.045,.32,steel);
    box(2.74,2.68,.9,.84,.2,.65,steel);
    box(2.74,2.98,.74,.48,.6,.33,steel);
    [3.65,4.14].forEach(function(x){piece('pot',x,1.025,1.12,.38,.04,.38,dark);});
    box(5.38,1.04,1.03,1.08,2.08,.9,0xc5c9c1);
    box(5.38,1.46,1.49,1.06,.024,.04,dark);
    box(5.73,1.03,1.52,.054,.51,.066,steel);
    // Desk, bookshelf and shaded reading light.
    bookcase(6.29,.91);
    box(7.91,.82,1.65,2.11,.11,.91,oak);
    [-1,1].forEach(function(k){
      box(7.91+k*.91,.41,1.65,.075,.82,.76,wood);
    });
    box(7.95,.9,1.68,.65,.035,.42,steel);
    box(7.95,1.13,1.47,.65,.46,.04,dark,-.16);
    box(7.95,1.14,1.494,.597,.385,.02,0x6dadaf,-.16);
    for(i=0;i<3;i++)box(8.57,.92+i*.067,1.74,.41,.06,.32,[ink,cream,wood][i],0,i*.11);
    function lamp(x,z,y){
      piece('pot',x,y+.03,z,.3,.054,.3,steel);
      box(x,y+.32,z,.037,.6,.037,gold);
      piece('pot',x,y+.64,z,.45,.33,.45,0xffdda1,Math.PI);
      var glow=new T.PointLight(0xffcd8a,.2,5.8,1.65);
      glow.position.set(x,y+.85,z+.26);staticRoot.add(glow);homeLights.push(glow);
    }
    lamp(7.23,1.51,.87);
    piece('pot',6.42,.045,4.47,.51,.09,.51,steel);
    box(6.42,.78,4.47,.045,1.51,.045,gold);
    lamp(6.42,4.47,1.47);
    inscription(zh?'我的家 · 书房':'HOME   /   STUDY',8.26,2.38,.67,2.01,.43,'#213e40','#fff1cf');
    // Bed and window seat separated from the lounge by a low oak screen.
    box(12.28,1.12,.91,3.22,2.22,.29,wood);
    box(12.28,1.28,1.08,2.98,1.55,.11,0xcda476);
    box(12.28,.32,2.91,3.16,.5,3.82,wood);
    box(12.28,.69,2.89,3.06,.31,3.72,cream);
    box(12.28,.88,3.43,3.11,.19,2.53,cover);
    box(12.28,.995,2.41,3.13,.075,.4,cream);
    [-1,1].forEach(function(k){
      piece('leaf',12.28+k*.71,1,1.68,1.41,.42,.95,cream,.24,0,.05*k);
      box(12.28+k*1.525,.66,3.44,.09,.54,2.54,cover);
    });
    box(14.49,.37,1.6,.91,.73,.84,oak);lamp(14.49,1.6,.75);
    for(i=0;i<9;i++)box(9.79,1.04,.8+i*.36,.085,2.08,.09,oak);
    box(9.79,2.12,2.24,.19,.09,3.1,wood);
    box(9.79,.53,2.24,.21,1.06,3.1,wood);
    // Wardrobe with brass pulls.
    for(i=0;i<3;i++){
      box(11.87+.89*i,1.31,7.02,.87,2.6,.74,oak);
      box(11.87+.89*i,1.34,7.41,.79,2.38,.05,i===1?0x859eaa:wood);
      box(12.15+.89*i,1.25,7.47,.038,.38,.057,gold);
    }
    plant(14.58,7.22,1.22);
    // Low sofa with individual seat pads, woven rug and a coffee table.
    box(3.91,.024,6.31,5.5,.04,4.9,rug);
    for(i=0;i<3;i++){
      [-1,1].forEach(function(k){
        box(3.91+k*(2.59-i*.082),.051,6.31,.033,.01,4.62,cream);
        box(3.91,.051,6.31+k*(2.31-i*.082),5.17,.01,.03,cream);
      });
    }
    box(3.91,.32,4.49,4.12,.45,1.11,cloth);
    box(3.91,.79,4.06,4.12,.99,.31,cloth,-.1);
    [-1,0,1].forEach(function(k){
      box(3.91+k*1.15,.525,4.66,1.13,.17,.84,cloth);
      box(3.91+k*1.15,.964,4.23,1.11,.66,.25,cloth,-.11);
      if(k){
        box(3.91+k*1.89,.68,4.55,.37,.47,1.1,cloth);
        box(3.91+k*1.41,.88,4.54,.55,.56,.21,k>0?cream:accent,-.26,0,k*.18);
        box(3.91+k*.82,.31,6.83,.09,.54,.71,wood);
      }
    });
    box(3.91,.59,6.83,2.12,.095,1.02,oak);
    piece('pot',4.37,.75,6.75,.23,.23,.23,cream);
    box(3.42,.67,6.78,.57,.06,.37,accent,0,.23);
    plant(1.13,4.3,1.34);
    // Large framed mountain landscape built from layered geometric shapes.
    box(12.3,2.97,.64,3.32,1.26,.083,wood);
    box(12.3,2.97,.697,3.15,1.1,.04,cream);
    piece('leaf',13.15,3.19,.73,.43,.43,.04,accent);
    for(i=0;i<4;i++)piece('leaf',11.28+i*.64,2.77,.76+.025*i,1.04,.37+.18*(i%2),.067,i%2?ink:accent,0,0,.18);
  }
  function build(state) {
    hall=state.sc.kind==='hall'; zh=state.sc.city==='zh'; doors=[]; slide=null; batches={};
    if (staticRoot) {
      scene.remove(staticRoot);
      staticRoot.traverse(function(o){ if(o.isMesh){ o.geometry.dispose(); if(o.material.map)o.material.map.dispose(); o.material.dispose(); if(o.dispose)o.dispose(); } });
    }
    homeLights=[];staticRoot=new T.Group(); scene.add(staticRoot);
    var z=hall?state.sc.walk.y0*.01-.78:.52, i,j;

    box(7.68,-.12,6,19,.2,15,dark);
    for (j=0;j<Math.ceil((13-z)/(hall?.78:.19));j++) {
      var step=hall?.78:2.23;
      for(i=-1;i<17/step;i++) {
        var co=hall?[0xe5d8bf,0xe9dec9,0xe0d3bc]:[0xae7549,0xc58e5a,0xb47e50,0xc99563,0xbd8654];
        box(i*step+(hall?0:(j%3)*.74),-.016,z+j*(hall?.78:.19),step-.007,.03,hall?.772:.186,co[(i+3+j*13)%co.length]);
      }
    }
    liftLeaves=[];
    var floor=state.floor||1;
    var trim=(zh?[0,0x833c34,0x245957,0x79512e,0x383e61,0x79435f]:[0,green,0x27517a,0x824330,0x493d73,0x285355])[floor];
    var edge=hall?13.39:16;
    box((edge-.8)/2,2.3,z-.14,edge+.8,4.6,.26,zh?0xede0c7:0xeadcc3);
    box(edge/2,.55,z,edge,1.1,.08,trim);
    for(i=0;i<edge*2-1;i++)box(.25+i*.5,.55,z+.04,.041,1.08,.05,trim);
    [.09,1.11,3.62,3.78].forEach(function(y){box(edge/2,y,z+.046,edge,.095,.16,y===3.62?gold:wood);});
    if(hall){
      box(15.35,2.3,z-.14,.92,4.6,.26,white);
      box(14.14,3.57,z-.14,1.54,2.08,.26,white);
    }
    if(state.sc.kind==='classroom'){
      // Single-sided back wall, invisible from the regular game camera.
      var rear=new T.Mesh(new T.PlaneGeometry(16,5),new T.MeshStandardMaterial({color:0xeadcc3}));
      rear.position.set(7.68,2.5,11.3);rear.rotation.y=Math.PI;staticRoot.add(rear);
    }
    windows(.06,z);
    publicLights=[];fixtures=null;
    if(state.sc.venue!=='flat'&&state.sc.venue!=='dorm')wallLights(z);
    box(15.48,2,z+5,.19,4,10,white);
    box(15.34,.61,z+5,.17,1.22,10,trim);
    for(i=0;i<6;i++) {
      box(15.28,2,z+.6+i*1.95,.22,4,.13,wood);
      box(15.25,2.28,z+1.5+i*1.95,.08,1.1,1.23,oak);
      box(15.18,2.28,z+1.5+i*1.95,.08,.98,1.1,0x477579);
    }
    trays=[];
    if(state.sc.venue==='gala')auditorium();
    else if(state.sc.venue==='dorm')dormitory();
    else if(state.sc.venue==='court')gym();
    else if(state.sc.venue==='library')library();
    else if(state.sc.venue==='canteen')diningRoom();
    else if(state.sc.venue==='flat')apartment(state);
    else if(state.sc.venue){
      var shop=state.sc.venue==='shop';
      box(7.68,2.25,z+.11,8.3,2.62,.19,shop?0x183c42:0x26394e);
      inscription(shop?'H   /   STORE':'H   /   CAREERS',7.68,2.64,z+.23,5.8,.52,'#173f3e','#ffe6bb');
      inscription(shop?'Thời trang   ·   Công nghệ':'Trung tâm việc làm',7.68,1.95,z+.23,4.65,.36,'#173f3e','#ffffed');
      box(7.68,.49,3.47,5.35,.98,.83,shop?green:wood);
      box(7.68,1.02,3.47,5.55,.11,.97,white);
      for(i=0;i<23;i++)box(5.17+i*.23,.47,3.90,.034,.91,.04,oak);
      box(8.7,1.33,3.48,.84,.46,.076,steel,-.15);
      box(8.7,1.33,3.53,.78,.391,.018,0x658899,-.15);
      box(8.7,1.14,3.47,.08,.21,.09,steel);
      plant(4.18,3.07,1.29);plant(11.21,3.07,1.29);
      box(7.68,.003,6.4,3.24,.014,4.8,shop?0xad693d:green);
      [-1,1].forEach(function(side){
        var sx=7.68+side*5.4;
        if(!shop){bookcase(sx,z+.4);bookcase(sx+side*1.6,z+.4);}
        else{
          for(var j=0;j<4;j++){
            box(sx,.27+j*.61,1.42,3.52,.09,.84,oak);
            for(var l=0;l<4;l++){
              var xx=sx-1.2+l*.8;
              if(side>0){
                box(xx,.35+j*.61,1.5,.71,.052,.45,steel);
                box(xx,.55+j*.61,1.28,.71,.42,.043,0x364152,-.11);
                box(xx,.55+j*.61,1.31,.65,.35,.02,0x8bc6ba,-.11);
              }else for(var q=0;q<3;q++)box(xx,.38+j*.61+q*.114,1.51,.63,.105,.52,[0x653846,0x426b64,0xf4d6a8,0x374261][(j+l+q)%4]);
            }
          }
        }
      });
    } else if(hall) {
      state.doors.forEach(function(d,i){
        var ds=G.doorStand(d), dx=ds.x/100, dz=ds.y/100-.65;
        if(dz>z+.3) {
          box(dx,1.88,(dz+z)/2,2.12,3.76,dz-z,white);
          box(dx,.51,(dz+z)/2,2.15,1.02,dz-z,trim);
          box(dx,3.51,dz,2.24,.14,.3,wood);
        }
        entrance(dx,Math.max(z+.12,dz+.02),d.label,state.hint(i),i,floor);
      });
      if(floor===1){
        box(2.42,.012,9.32,1.8,.025,.9,0xbd582e);
        [-1,1].forEach(function(v){box(2.42+.14*v,.038,9.3,.32,.019,.05,gold,0,v*.5);});
        box(4.86,.012,9.32,2.16,.025,.9,0x345b77);
        [-1,1].forEach(function(v){box(4.86+.14*v,.038,9.3,.32,.019,.05,gold,0,v*.5);});
        box(12.85,.012,9.32,1.89,.025,.9,0x77537e);
        [-1,1].forEach(function(v){box(12.85+.14*v,.038,9.3,.32,.019,.05,gold,0,v*.5);});
        box(10.5,.012,9.32,2.16,.025,.9,green);
        [-1,1].forEach(function(v){box(10.5+.14*v,.038,9.3,.32,.019,.05,gold,0,v*.5);});
      }
      if(floor===5){
        box(10.5,.014,9.32,2.16,.025,.9,0x982f3e);
        [-1,1].forEach(function(v){box(10.5+.14*v,.038,9.3,.32,.019,.05,gold,0,v*.5);});
      }
      var xe=14.14;
      // Recessed lift car with a flush sill, illuminated ceiling and brass handrails.
      box(xe,1.3,z-1.84,2.09,2.65,.12,steel);
      box(xe,-.042,z-.79,2.08,.084,2.19,0x5b5753);
      box(xe,2.58,z-.79,2.08,.12,2.19,steel);
      box(xe,2.508,z-.83,1.66,.034,1.27,0xfff5cd);
      box(xe,2.55,z+.14,1.76,.14,.14,steel);
      box(xe,.012,z+.22,1.61,.022,.18,0xbbbbb5);
      for(i=-2;i<=2;i++)box(xe+i*.4,1.29,z-1.76,.387,2.47,.055,i%2?0x8d999f:0xa6b1b3);
      box(xe,.86,z-1.64,1.94,.052,.052,gold);
      box(xe+.83,1.11,2.29,.39,.61,.11,0x475562);
      box(xe+.691,1.11,2.352,.143,.54,.033,steel);
      for(i=1;i<=5;i++)box(xe+.691,.85+i*.087,2.377,.075,.061,.023,0xe2d8af);
      callLight=new T.Mesh(new T.BoxGeometry(.08,.065,.03),new T.MeshBasicMaterial({color:0xffbe42}));
      callLight.visible=false;staticRoot.add(callLight);
      box(xe,1.87,z-1.69,.76,.38,.048,steel);
      inscription('H   /   '+floor,xe,1.87,z-1.65,.71,.33,'#10253a','#ffd589');
      [-1,1].forEach(function(s){
        box(xe+s*1.035,1.26,z-.81,.076,2.54,2.02,0x79898f);
        box(xe+s*.94,.86,z-.79,.052,.052,1.78,gold);
        box(xe+s*.802,1.25,z+.15,.115,2.54,.16,steel);
        box(xe+s*.815,1.25,z+.249,.043,2.51,.037,gold);
        var side=group();side.position.x=xe+s*.365;liftLeaves.push({node:side,sign:s});
        box(0,1.25,z+.19,.744,2.5,.056,0x98a6ac,0,0,0,side);
        box(-s*.351,1.25,z+.23,.025,2.5,.02,0x374447,0,0,0,side);
        box(s*.269,1.25,z+.23,.045,2.44,.017,0xbec8c9,0,0,0,side);
        box(0,.14,z+.23,.7,.15,.024,steel,0,0,0,side);
      });
      box(xe+.93,1.2,z+.14,.18,.46,.11,steel);
      box(xe+.93,1.27,z+.21,.094,.09,.02,gold);
      inscription('Thang máy · '+floor,xe,2.87,z+.17,1.62,.37,'#263336','#ffd278');
      // A flight of eleven steps with brass nosing and paired handrails.
      var start=6.65,run=.245,rise=.161;
      for(i=0;i<11;i++){
        var ht=(i+1)*rise,sz=start-i*run;
        box(1.16,ht/2,sz,1.72,ht,run,0xb6ada0);
        box(1.16,ht,sz,1.76,.045,run+.016,0xe4d9c9);
        box(1.16,ht-.021,sz+run/2,1.76,.036,.029,gold);
        if(i%2===0)[.34,1.98].forEach(function(x){box(x,ht+.36,sz,.043,.78,.043,steel);});
      }
      [.34,1.98].forEach(function(x){box(x,1.7,5.42,.084,.088,3.16,wood,Math.atan(rise/run));});
      box(1.16,1.74,3.68,1.78,.1,.82,oak);
      inscription('Cầu thang',1.18,2.93,z+.22,1.74,.4,'#233e40','#fff5d3');
      inscription(state.sc.title,7.68,3.36,z+.19,5.55,.45,'#20343d','#ffedbe');
      if(zh && floor!==5){bookcase(5.69,z+.16);plant(9.66,z+.55,.98);}
      if(floor===5){bookcase(2.88,z+.16);plant(12.37,z+.69,1.14);}
      if(floor===5){bookcase(7.68,z+.32);plant(3.98,z+.57,.92);}
      box(7.68,.005,7.6,2.95,.012,5.22,trim);
      [-1,1].forEach(function(v){box(7.68+v*1.38,.015,7.6,.04,.008,5.22,gold);});
      for(i=0;i<2;i++){
        var bx=i?12.28:3.06;
        box(bx,.47,10.38,2.65,.1,.53,oak);
        box(bx,.76,10.58,2.65,.46,.098,wood);
        [-1,1].forEach(function(v){box(bx+v*1.07,.23,10.38,.12,.46,.5,steel);});
      }
    } else {
      bookcase(1.43,z+.3); bookcase(13.91,z+.3);
      plant(2.66,z+.53,1.23); plant(12.72,z+.55,1.16);
      box(7.75,2.12,z+.09,7.73,2.47,.14,wood);
      box(7.75,2.12,z+.17,7.55,2.31,.08,0x173f3e);
      box(7.75,1.01,z+.25,7.8,.09,.3,oak);
      box(6.23,1.1,z+.31,.28,.09,.13,steel);
      var title=state.title||'University H';
      inscription(title,7.75,2.39,z+.22,6.51,.5,'#173f3e','#faf6dc');
      inscription('TẦNG '+floor+'    /    '+(zh?'汉 语 学 院':'ENGLISH')+'    ·    H'+G.studyLevel(),7.75,1.72,z+.22,4.42,.27,'#173f3e','#e4c689');
      [4.1,7.75,11.4].forEach(function(x,i){ desk(x,3.99,i); desk(x,6.64,i+1); });
      state.seats.list.forEach(function(s,i){chair(s,i===state.seats.me);});
      // Faculty desk and a chair facing the class.
      box(5.82,.785,2.23,1.35,.08,.59,oak);
      [-1,1].forEach(function(side){box(5.82+side*.57,.38,2.23,.075,.76,.51,wood);});
      box(5.82,.44,1.57,.51,.09,.46,green);
      box(5.82,.22,1.57,.08,.44,.08,steel);
      box(5.82,.035,1.57,.46,.06,.44,steel);
      box(5.82,.697,1.35,.51,.51,.065,green);
      box(5.58,.85,2.22,.35,.047,.25,0xfff1dc);
      // Listening stations, reference books, microphones and reading lamps.
      [4.1,7.75,11.4].forEach(function(cx){
        [3.52,6.14].forEach(function(cz){
          var pz=cz-.29;
          if(floor===2){
            box(cx,.97,pz,.29,.37,.2,steel);
            box(cx,1.02,pz+.105,.18,.12,.014,0x79ced0);
            [-.075,.075].forEach(function(dx){box(cx+dx,.88,pz+.11,.055,.045,.026,gold);});
          }else if(floor===3){
            for(var j=0;j<3;j++){
              box(cx,.814+j*.056,pz,.38,.054,.28,[trim,wood,green][j]);
              box(cx,.816+j*.056,pz+.013,.368,.035,.27,white);
            }
          }else if(floor===4){
            box(cx,.81,pz,.17,.044,.17,steel);
            box(cx,.97,pz,.026,.31,.026,steel);
            box(cx,1.14,pz,.087,.14,.09,0x394554);
            box(cx,1.09,pz+.05,.06,.018,.012,0x74e5b4);
          }else if(floor===5){
            box(cx,.809,pz,.24,.046,.17,steel);
            box(cx,1.046,pz,.036,.46,.036,gold);
            box(cx,1.29,pz+.052,.51,.088,.18,trim);
            box(cx,1.24,pz+.052,.46,.02,.16,0xffedb2);
          }
        });
      });
      plant(1.04,6.53,1.12); plant(14.88,6.42,.94);
    }
    var out=state.sc.exit;
    box(out.x/100,.018,out.y/100+.33,1.8,.025,.52,trim);
    [-1,1].forEach(function(v){ box(out.x/100+.14*v,.04,out.y/100+.32,.34,.014,.05,gold,0,v*.52); });
    finish();
  }
  // Ignore room loading, background tabs and isolated stalls. Recover slowly
  // so an inexpensive camera angle does not cause repeated buffer resizes.
  var detail=0, sampleAt=0, frames=0, steady=0, displayDpr=0;
  function fitInterior(w,h) {
    displayDpr=window.devicePixelRatio||1;
    var full=Math.min(2,Math.max(1.2,displayDpr),Math.sqrt(3200000/(w*h)));
    var ratio=Math.min(full,Math.max(1,full*[1,.82,.66][detail]));
    if(renderer.getPixelRatio()!==ratio)renderer.setPixelRatio(ratio);
    var shadow=sunLight.shadow, size=[1536,1024,768][detail];
    if(shadow.mapSize.x!==size){
      shadow.mapSize.set(size,size);
      if(shadow.map){shadow.map.dispose();shadow.map=null;}
    }
  }
  function tuneInterior(now,gap,reset,w,h) {
    if(reset||document.hidden||gap>500||!sampleAt){
      sampleAt=now;frames=steady=0;return;
    }
    var elapsed=now-sampleAt;
    frames++;
    if(elapsed<2500)return;
    var fps=1000*frames/elapsed, prev=detail;
    sampleAt=now;frames=0;
    steady=fps>48?steady+1:0;
    if(fps<25&&detail<2)detail++;
    else if(steady>=4&&detail>0){detail--;steady=0;}
    if(prev!==detail)fitInterior(w,h);
  }
  function init() {
    T=window.THREE;
    renderer=new T.WebGLRenderer({antialias:true,alpha:false});
    renderer.outputEncoding=T.sRGBEncoding; renderer.shadowMap.enabled=true; renderer.shadowMap.type=T.PCFSoftShadowMap;
    canvas=renderer.domElement; canvas.style.cssText='position:absolute;inset:0;width:100%;height:100%;pointer-events:none';
    var world=document.getElementById('world'); world.parentNode.insertBefore(canvas,world);
    camera=new T.PerspectiveCamera(49,1,.05,65);
    scene=new T.Scene(); scene.background=new T.Color(0xd3e6ed);
    skyLight=new T.HemisphereLight(0xfff5eb,0xc0bbca,.81);scene.add(skyLight);
    var light=sunLight=new T.DirectionalLight(0xffe0b9,.79);
    light.position.set(-2,11,9); light.target.position.set(7,0,4); scene.add(light.target); scene.add(light);
    light.castShadow=true; light.shadow.mapSize.set(1536,1536);
    var cam=light.shadow.camera; cam.left=-9;cam.right=9;cam.top=8;cam.bottom=-8;cam.near=.5;cam.far=32;cam.updateProjectionMatrix();
    light.shadow.bias=-.00022; light.shadow.normalBias=.017;
    target=new T.Vector3();
  }
  function actor(id,x,z,dir,moving,sit,hand,idx,dt,look) {
    var c=cast[id];
    if(!c) {
      c=cast[id]=G.R3.student(look||id,Math.max(0,idx)); scene.add(c.g);
    }
    if(id==='me' && c.outfit===undefined)c.outfit=JSON.stringify(G.S.ngoai);
    c.speaker=/-0$/.test(id)&&id.indexOf('roster-')===0?'teacher':id;
    c.teaching=idx===-1;
    c.attention=0;
    if(c.teaching){
      var handUp=G.SEATS.classroom_en.mates[asking];
      var listen=handUp&&G.SEATS.classroom_en.list[handUp.i];
      c.attention=listen?Math.atan2(listen.x/100-x,listen.y/100-z)*.53:.23*Math.sin(lecture*.76);
    }else if(sit&&id.indexOf('roster-')===0){
      c.attention=Math.max(-.44,Math.min(.44,Math.atan2(x-7.68,Math.max(1,z-2.4))))*(hand>.1?.9:.52);
    }
    c.g.visible=true; c.point=idx===-1?Math.pow(Math.max(0,Math.sin(lecture*.64)),2):0; c.g.position.set(x,0,z);
    G.R3.studyPose(c,dir,moving,sit,hand,dt,id==='me');
    return c;
  }
  // One clock across both sides of a classroom door. No changes to lesson progress.
  var periodLabel,lastPeriod,asking=-1,viewButton,portrait='',subjects=[];
  var greeted=false,talkButton,teachButton,seatCursor=0;
  function stopPortrait(){
    if(teachButton){if(teachButton.dataset.live==='1')G.stopClassLine();teachButton.hidden=true;}
    if(talkButton){if(talkButton.dataset.active==='1'&&G.stopClassLine)G.stopClassLine();talkButton.hidden=true;}
  }
  function closeView(){
    stopPortrait();
    portrait='';
    if(viewButton)viewButton.textContent='Cận cảnh';
  }
  function classView(s,eye,focus,wide){
    if(!viewButton){
      viewButton=document.createElement('button');viewButton.type='button';
      viewButton.className='h-class-camera';viewButton.textContent='Cận cảnh';
      viewButton.title="Đổi góc nhìn trong lớp. Di chuyển để trở về toàn cảnh.";
      viewButton.onclick=function(){
        stopPortrait();
        var next=subjects.indexOf(portrait)+1;
        if(next>=subjects.length){closeView();return;}
        if(/-0$/.test(portrait))seatCursor=(seatCursor+1)%6;
        portrait=subjects[next];
        viewButton.textContent=next===subjects.length-1?'Toàn cảnh':next===0&&subjects.length>2?'Sinh viên':'Nhân vật';
        viewButton.blur();
      };
      canvas.parentNode.appendChild(viewButton);
      talkButton=document.createElement('button');talkButton.type='button';talkButton.hidden=true;
      talkButton.className='h-class-speech';talkButton.textContent='Nghe mẫu';
      talkButton.onclick=function(){
        if(talkButton.dataset.active==='1'){G.stopClassLine();return;}
        var lang=G.lang(),source=G.LIFE[lang==='zh'?'zh-school':'en-gate'].talks[0].turns[0];
        var line=/-0$/.test(portrait)?source.npc:source.ok;
        var url=G.audioUrl(line,lang);
        if(!url){G.toast('Chưa tải được giọng đọc.');return;}
        talkButton.dataset.active='1';talkButton.textContent='Dừng';
        G.playClassLine(url,cast[portrait].speaker,1,function(){talkButton.dataset.active='';talkButton.textContent='Nghe mẫu';});
      };
      canvas.parentNode.appendChild(talkButton);
      teachButton=document.createElement('button');teachButton.type='button';teachButton.hidden=true;
      teachButton.className='h-class-speech h-vi';teachButton.textContent='Nghe cô giảng';
      teachButton.onclick=function(){
        if(teachButton.dataset.live==='1'){G.stopClassLine();return;}
        G.stopClassLine();
        teachButton.dataset.live='1';teachButton.textContent='Dừng lời giảng';
        G.playClassLine('sfx/co-giao-am-cuoi.mp3','teacher',1,function(){
          teachButton.dataset.live='';teachButton.textContent='Nghe cô giảng';
        });
      };
      canvas.parentNode.appendChild(teachButton);
    }
    viewButton.hidden=s.sc.kind!=='classroom';
    if(viewButton.hidden||s.p.moving){if(portrait)closeView();return;}
    subjects.length=0;
    var pupil='',teacher='';
    Object.keys(cast).forEach(function(id){
      var c=cast[id];
      if(!c.g.visible||!c.head||!c.o.visible||id.indexOf('roster-')!==0)return;
      if(/-0$/.test(id))teacher=id;
      else if(!pupil||id===portrait||pupil!==portrait&&id.slice(-2)==='-'+(seatCursor+1))pupil=id;
    });
    if(teacher)subjects.push(teacher);
    if(pupil)subjects.push(pupil);
    if(cast.me.head)subjects.push('me');
    if(!portrait)return;
    if(subjects.indexOf(portrait)<0){closeView();return;}
    talkButton.hidden=portrait==='me';
    teachButton.hidden=portrait!==teacher||s.room!=='en-n1';
    var subject=cast[portrait],angle=portrait===teacher?-.18:subject.yaw-.21;
    var distance=(portrait===teacher?1.12:1.05)*wide;
    var neck=subject.legs[15].getWorldPosition(new T.Vector3());
    focus.set(neck.x,neck.y-.025,neck.z);
    eye.set(neck.x+Math.sin(angle)*distance,neck.y+.13,neck.z+Math.cos(angle)*distance);
  }
  function pathAt(points,f) {
    var dist=[],total=0;
    for(var i=1;i<points.length;i++){
      var a=points[i-1],b=points[i];
      total+=Math.hypot(b[0]-a[0],b[1]-a[1]);dist.push(total);
    }
    var d=Math.min(1,Math.max(0,f))*total,j=0;
    while(j<dist.length-1 && d>dist[j])j++;
    var prev=dist[j-1]||0,k=(d-prev)/(dist[j]-prev||1);
    var p=points[j],q=points[j+1],dx=q[0]-p[0],dz=q[1]-p[1];
    return [p[0]+dx*k,p[1]+dz*k,Math.abs(dx)>Math.abs(dz)?(dx>0?'right':'left'):(dz>0?'down':'up'),dx,dz];
  }
  // Staff arrive before visitors. Use the back aisle to clear desks and benches.
  function venueShift(t,dt,id,look,index,start,end,route,duration,dir,seated){
    if(t<start||t>=end)return;
    var remaining=end-t, elapsed=t-start;
    if(elapsed<duration||remaining<duration){
      var leaving=remaining<duration;
      var p=pathAt(leaving?route.slice().reverse():route,leaving?1-remaining/duration:elapsed/duration);
      actor(id,p[0],p[1],p[2],true,false,0,index,dt,look);
    }else{
      var seat=route[route.length-1];
      actor(id,seat[0],seat[1],dir,false,seated&&remaining>duration+.55,0,index,dt,look);
    }
  }
  function schoolDay(s,now,dt,busy) {
    var clock=G.schoolClock(now),t=clock.t,cycle=clock.day;
    // An active classroom belongs to the learner, not the accelerated street clock.
    var inClass=s.sc.kind==='classroom';
    if(inClass)t=36;
    var phase=t<34?0:t<78?1:t<120?2:t<190?3:4;
    var lunch=t>=38&&t<73;
    var sec=Math.ceil((lunch?73:t>=34&&t<38?38:[34,78,120,190,240][phase])-t);
    if(lunch)phase=5;
    if(!periodLabel){
      periodLabel=document.createElement('div');periodLabel.className='school-period';
      canvas.parentNode.appendChild(periodLabel);
    }
    periodLabel.hidden=false;
    var label=['Đến lớp','Giờ học','Tan học','Nghỉ tối','Sáng · Đến trường','Nghỉ trưa'][phase]+' · '+Math.floor(sec/60)+':'+('0'+sec%60).slice(-2);
    if(inClass)label='Đang học';
    if(periodLabel.textContent!==label)periodLabel.textContent=label;
    if(!inClass&&lastPeriod!=null && phase!==lastPeriod && (phase===1||phase===2||phase===5) && G.sfxFile)G.sfxFile('sfx_school_bell',.2);
    lastPeriod=phase;
    var lift={door:0},floor=+s.floor||1, seats=G.SEATS.classroom_en;
    if(s.sc.venue==='canteen'){diners(s,t,dt);return lift;}
    if(t>=120)return lift;
    var door=hall && (doors.find(function(d){return d.open;})||doors[0]);
    var teacher=hall?(door && G.ROOM_TEACHER[s.doors[door.i].room]):s.teacher;
    teacher=teacher||(zh?'wang':'nora');
    // Only bend the visible route in the open corridor. Keep arrival times,
    // doorway alignment and the lift/stair animations on the shared clock.
    var walkers=hall?[cast.me.g.position]:null;
    function passInHall(c,p){
      var len=Math.hypot(p[3],p[4])||1,nx=-p[4]/len,nz=p[3]/len;
      var space=ease((p[1]-5.45)/.85)*ease((p[0]-1.45)/.95)*ease((13.98-p[0])/.95);
      var recent=c.hallKey===key&&now-c.hallTime<220&&Math.abs(t-c.hallTick)<.35;
      var x=recent?c.sideX:0,z=recent?c.sideZ:0,goal=0;
      for(var j=0;j<walkers.length;j++){
        var dx=p[0]-walkers[j].x,dz=p[1]-walkers[j].z;
        var side=dx*nx+dz*nz,ahead=dz*nx-dx*nz;
        if(Math.abs(side)>.78||Math.abs(ahead)>1.95)continue;
        var sign=Math.abs(side)<.13?(x*nx+z*nz<0?-1:1):(side<0?-1:1);
        var shift=sign*(.78-Math.abs(side))*ease((1.95-Math.abs(ahead))/1.34);
        if(Math.abs(shift)>Math.abs(goal))goal=shift;
      }
      var blend=recent?1-Math.exp(-12*dt):1;
      c.sideX=x+(nx*goal*space-x)*blend;
      c.sideZ=z+(nz*goal*space-z)*blend;
      c.hallTime=now;c.hallTick=t;c.hallKey=key;
      c.g.position.x+=c.sideX;c.g.position.z+=c.sideZ;
      walkers.push(c.g.position);
    }
    function walk(id,look,i,pts,f){
      var p=pathAt(pts,f);
      var c=actor(id,p[0],p[1],p[2],true,false,0,i,dt,look);
      if(hall)passInHall(c,p);
      return c;
    }
    function ease(v){v=Math.max(0,Math.min(1,v));return v*v*(3-2*v);}
    // Relative time starts at the landing. Reverse the journey for arrivals.
    function transport(id,look,i,u,byLift,out,level){
      if(u<0||u>5.2||busy)return;
      if(byLift){
        lift.door=ease(u/.85)*ease((4.9-u)/.96);
        var f=Math.min(1,Math.max(0,(u-.86)/1.53));
        var c=actor(id,14.14,4.52-2.27*f,out&&u<2.46?'up':'down',f>0&&f<1,false,0,i,dt,look);
        if(out && u>2.85 && u<3.95)G.R3.pressLift(c,{t:u-2.85,duration:1.1,level:level});
        if(out && u>3.36){lift.lit=true;lift.level=level;}
      }else{
        out=!out;
        var progress=12*(out?5.2-u:u)/5.2;
        var step=Math.max(0,Math.min(11,progress-.5));
        var body=actor(id,1.16,6.895-.245*(out?11-step:step),out?'down':'up',true,false,0,i,dt,look);
        G.R3.stairPose(body,{t:1,progress:progress,down:out});
      }
    }
    if(hall){
      doors.forEach(function(d){d.traffic=false;});
      // Ground-floor passengers travelling to other departments.
      if(floor===1){
        [true,false].forEach(function(elevator,n){
          var stamp=t-n*6;if(stamp<0||stamp>=81)return;
          var trip=Math.floor(stamp/27),u=stamp%27,staff=(trip+n)%2===0;
          var id='transfer'+(zh?'zh':'en')+n+Number(staff),look=staff?(zh?'chen':'li'):seats.mates[n].n;
          var pts=elevator?[[8.3,11.7],[8.3,6.85],[14.14,5.5],[14.14,4.52]]:[[7,11.7],[7,7.5],[1.16,7.35],[1.16,6.895]];
          if(u<7)walk(id,look,n,pts,u/7);
          else if(u<12.2)transport(id,look,n,u-7,elevator,true,2+trip%4);
          else if(u>=14.8 && u<20)transport(id,look,n,20-u,elevator,false,1);
          else if(u>=20)walk(id,look,n,pts.reverse(),(u-20)/7);
        });
      }
      if(!door)return lift;
    }
    for(var i=0;i<=seats.mates.length;i++){
      var mate=seats.mates[i-1],look=i?mate.n:teacher,id='roster-'+look+'-'+i;
      var trip=G.commuteTimes(i),enter=trip.arrive+5,exit=trip.depart-5,leave=exit-7;
      var out=t>=exit;
      var u=floor===1?lunchRoute(t,i):-1,q=Math.min(u,32-u);
      if(hall&&u>=0){
        if(q>=4&&q<7.6){
          if(q<5.1)door.traffic=true;
          var lunchPath=[[door.x,door.z-.25],[door.x,6.62],[10.5,7.33],[10.5,10.76]];
          walk(id,look,i,u<16?lunchPath:lunchPath.reverse(),u<16?(q-4)/3.6:1-(q-4)/3.6);
        }
        continue;
      }
      if(hall){
        var delta=out?t-exit:enter-t;
        if(delta<0)continue;
        var elevator=(i+cycle)%2===0,lane=6.18+.26*(i%3);
        var origin=floor===1?[7.1+.53*(i%3),11.65]:elevator?[14.14,4.52]:[1.16,6.895];
        var pts=[origin,[floor>1&&!elevator?2.25:origin[0],lane],[door.x,lane],[door.x,door.z-.28]];
        if(delta<=5){
          if(delta<1.35)door.traffic=true;
          walk(id,look,i,out?pts.reverse():pts,out?delta/5:1-delta/5);
        }else if(floor>1)transport(id,look,i,delta-5,elevator,out,1);
      }else if(t>=enter && t<exit){
        var seat=mate&&seats.list[mate.i],x=i?seat.x/100:s.sc.teacher.x/100,z=i?seat.y/100-.32:s.sc.teacher.y/100;
        var aisle=x<7.4?5.9:9.55;
        var route=[[7.68,10.94],[7.68,8.47],[aisle,8.47],[aisle,z+(i?.45:0)],[x,z+(i?.45:0)],[x,z]];
        if(!i)route.pop();
        if(u>=0){
          if(q<4)walk(id,look,i,u<16?route.reverse():route,u<16?q/4:1-q/4);
          continue;
        }
        if(t<enter+7)walk(id,look,i,route,(t-enter)/7);
        else if(!i && t>=51 && t<67){
          var faculty=[[x,z],[6.84,2.35],[6.84,1.57],[5.82,1.57]];
          if(t<53.5)walk(id,look,i,faculty,(t-51)/2.5);
          else if(t>=64.5)walk(id,look,i,faculty.reverse(),(t-64.5)/2.5);
          else actor(id,5.82,1.57,'down',false,t>54&&t<63.9,0,0,dt,look);
        }
        else if(t>=leave)walk(id,look,i,route.reverse(),(t-leave)/7);
        else{
          var raise=i && phase===1 && s.hand===i-1?Math.min(1,s.left/.42,(2.2-s.left)/.46):0;
          actor(id,x,z,i?'up':'down',false,!!i&&t<leave-.58,raise,!i&&phase===1?-1:i,dt,look);
        }
      }
    }
    return lift;
  }
  G.schoolView={
    savePhoto:function(){
      if(!award||!award.visible||!award.parent||award.parent!==staticRoot)return;
      try{
        renderer.render(scene,camera);
        var link=document.createElement('a');
        link.download=zh?'ConnectLife-HSK5.png':'ConnectLife-Graduation.png';
        link.href=canvas.toDataURL('image/png');
        document.body.appendChild(link);link.click();link.remove();
      }catch(e){G.toast('Không thể lưu ảnh. Bạn có thể chụp màn hình.');}
    },
    hide:function(){ if(greeted){G.stopClassLine();greeted=false;}closeView();if(viewButton)viewButton.hidden=true; if(periodLabel)periodLabel.hidden=true; if(canvas)canvas.style.display='none'; key=null; },
    point:function(x,y,w,h){
      var ray=new T.Raycaster(), hit=new T.Vector3();
      ray.setFromCamera({x:x*2/w-1,y:1-y*2/h},camera);
      var d=ray.ray.direction, o=ray.ray.origin;
      for(var i=0;i<doors.length;i++){
        var dr=doors[i], t=(dr.z-o.z)/d.z;
        if(t>0 && Math.abs(o.x+t*d.x-dr.x)<.85 && o.y+t*d.y>0 && o.y+t*d.y<3.2)return G.doorStand(G[G.SCENES[G.navScene()].doors][i]);
      }
      if(hall){
        var gates=G.SCENES[G.navScene()].gates;
        for(var j=0;j<gates.length;j++){
          var pt=gates[j],tt=((j?5.55:3.31)-o.z)/d.z, yy=o.y+tt*d.y;
          if(tt>0&&Math.abs(o.x+tt*d.x-pt.x/100)<.94&&yy>0&&yy<3.24)return {x:pt.x,y:pt.y};
        }
      }
      ray.ray.intersectPlane(new T.Plane(new T.Vector3(0,1,0),0),hit);
      return {x:hit.x*100,y:hit.z*100};
    },
    draw:function(s,w,h) {
      if(!renderer)init();
      canvas.style.display='block';
      var resized=canvas._w!==w||canvas._h!==h||displayDpr!==(window.devicePixelRatio||1);
      if(resized) {
        canvas._w=w;canvas._h=h;
        fitInterior(w,h);
        renderer.setSize(w,h,false); camera.aspect=w/h;camera.updateProjectionMatrix();
      }
      var now=performance.now(),gap=now-last,dt=Math.min(.075,gap/1000||.016);last=now;
      var tag=s.id+s.room+'-'+s.floor+(s.sc.venue==='canteen'?String(G.mealTray()):'')+(s.sc.venue==='flat'?JSON.stringify(G.homeDecor()):''), fresh=tag!==key;
      if (cast.me && cast.me.outfit!==JSON.stringify(G.S.ngoai)) {
        scene.remove(cast.me.g); delete cast.me;
      }
      tuneInterior(now,gap,fresh||resized,w,h);
      if(fresh){
        closeView();key=tag;lecture=0;build(s);
        if(s.sc.kind==='classroom'&&G.greetRoom)G.greetRoom(s.room);
        else if(greeted)G.stopClassLine();
        greeted=s.sc.kind==='classroom';
      }
      asking=s.left>0?s.hand:-1;
      interiorTime(s.sc,now);
      var x=s.p.x/100,z=s.p.y/100;
      Object.keys(cast).forEach(function(id){cast[id].g.visible=false;});
      if(slide)slide.position.z=s.offset/100;
      // Approach from the aisle in front of the pulled-out chair.
      var seatZ=s.sat?z-.32+s.offset/100:z, facing=s.p.dir;
      if(s.chairMove && s.seats && s.sc.kind==='classroom'){
        var move=s.chairMove,place=s.seats.list[s.seats.me];
        var entering=move.kind==='sit', u=entering?(move.t-.35)/.45:1-(move.t-.3)/.4;
        var across=Math.max(0,Math.min(1,u*1.6));
        across=across*across*(3-2*across);
        var gap=place.y/100-.32+s.pull/100-.355;
        if(!s.sat){
          var startZ=entering?move.y0/100:s.seats.stand.y/100;
          seatZ=startZ+(gap-startZ)*across;
          if(u>.66)facing='up';
        }else{
          var sitMix=Math.max(0,Math.min(1,entering?(move.t-.8)/.19:(.3-move.t)/.17));
          seatZ-=(1-sitMix)*.365;
        }
      }
      var hero=actor('me',x,seatZ,facing,s.p.moving,s.sat||s.sofa||s.bedside||s.reading||!!s.lunch,0,0,dt);
      if(s.sc.venue==='gala')celebration(hero,s,dt);
      if(s.sc.venue==='dorm'){
        var time=G.schoolClock(now).t;
        if(time>=90&&time<156)actor('roommate',12.85,2.55,'up',false,true,0,1,dt,'mai');
        if(hero.seatK){
          hero.g.position.x+=(3.69-x)*hero.seatK;
          hero.g.position.z+=(5.66-z)*hero.seatK;
          hero.g.position.y+=.19*hero.seatK;
        }
      }
      if(s.sc.venue==='court'){
        playCourt(hero,s.drill);
        var gymTime=G.schoolClock(now).t;
        venueShift(gymTime,dt,'coach','tom',1,3,126,[[7.68,11.3],[12.93,9.2],[12.93,4.56]],7,'left',false);
        venueShift(gymTime,dt,'fan','mai',2,78,117,[[7.68,11.3],[2.45,9.3],[2.45,4.93],[1.76,4.93]],7,'right',true);
      }
      if(s.sc.venue==='library'){
        var libTime=G.schoolClock(now).t;
        venueShift(libTime,dt,'librarian','mai',0,0,148,[[7.68,11.3],[7.68,4.32],[5.19,4.32],[5.19,2.25],[7.68,2.25]],9,'down',false);
        venueShift(libTime,dt,'reader1','tom',1,12,132,[[7.68,11.3],[7.68,8.12],[3.43,8.12],[3.43,6.85]],6,'up',true);
        venueShift(libTime,dt,'reader2','mai',2,74,113,[[7.68,11.3],[7.68,8.12],[10.63,8.12],[10.63,6.85]],5.5,'up',true);
        if(hero.seatK){
          hero.g.position.x+=(4.71-x)*hero.seatK;
          hero.g.position.z+=(6.85-z)*hero.seatK;
        }
      }
      if(s.sc.venue==='canteen'&&hero.seatK){
        hero.g.position.x+=(5.15-x)*hero.seatK;
        hero.g.position.z+=(7.28-z)*hero.seatK;
        G.R3.eatPose(hero,s.lunch);
      }
      if(s.sc.venue==='flat'&&hero.seatK){
        var blend=hero.seatK;
        hero.g.position.x+=(3.91-x)*blend;
        hero.g.position.z+=(4.79-z)*blend;
        hero.g.position.y+=.12*blend;
      }
      var ride=s.transit && s.transit.lift?s.transit:null,steps=s.transit && s.transit.stairs?s.transit:null;
      var traffic=(!s.sc.venue||s.sc.venue==='canteen') && schoolDay(s,now,dt,ride||steps);
      if(!traffic && periodLabel)periodLabel.hidden=true;
      if(hall){
        var cabin=ride||traffic;
        if(steps)G.R3.stairPose(cast.me,steps);
        if(ride && ride.phase==='press')G.R3.pressLift(cast.me,ride);
        callLight.visible=!!(cabin && cabin.lit && cabin.phase!=='exit' && cabin.phase!=='shut');
        if(callLight.visible)callLight.position.set(14.831,.85+.087*cabin.level,2.396);
        liftLeaves.forEach(function(o){
          o.node.position.x=14.14+o.sign*(.369+.731*(cabin?cabin.door:0));
        });
      }
      if(!hall||G.schoolClock(now).t<120)s.town.forEach(function(p,i){actor('guest'+i,p.x/100,p.y/100,p.dir,p.moving,false,0,i,dt);});
      s.people.forEach(function(p,i){actor(p.npc,p.x/100,p.y/100,p.pdir||p.dir,p.pmov,false,0,i,dt);});
      if(s.sc.venue&&s.sc.venue!=='gala'&&s.sc.venue!=='dorm'&&s.sc.venue!=='court'&&s.sc.venue!=='library'&&s.sc.venue!=='flat'&&s.sc.venue!=='canteen'){actor(s.sc.venue==='shop'?'mai':'tom',7.68,2.7,'down',false,false,0,0,dt);}
      if(!hall)lecture+=dt;
      doors.forEach(function(d){var a=d.traffic || d.open && Math.hypot(d.x-x,d.z-z)<1.14?1.19:0;d.g.rotation.y+=(a-d.g.rotation.y)*(1-Math.exp(-dt*7));});
      var k=fresh?1:1-Math.exp(-dt*7.5), wide=Math.min(1.38,Math.max(1,1.16/camera.aspect));
      var cx=Math.max(2.1,Math.min(13.3,x))*.8+7.68*.2;
      if(camera.aspect<1)cx=x;
      var cz=hall?Math.max(5.6,z):Math.max(4.48,z);
      var eye=new T.Vector3(cx,(hall?4.22:s.sat?3.15:5.12)*wide,cz+(s.sat?3.2:5.25)*wide);
      var focus=new T.Vector3(s.sat?7.24:cx,hall?1.42:s.sat?1.05:1.16,cz-(hall?2.32:s.sat?3.75:2.57));
      if(s.sc.venue==='gala'&&s.posing){
        eye.set(7.68,1.65,3.3+4.48*wide);focus.set(7.68,1.33,2.66);
      }
      if(s.sc.venue==='court'&&s.drill){
        eye.set(9.64,4.45,12.7*wide);focus.set(7.68,1.88,4.4);
      }
      if(s.sc.venue==='flat'||s.sc.venue==='dorm'){
        eye.set(cx,6.1*wide,cz+5.35*wide);
        focus.set(cx,1.05,cz-2.55);
      }
      if(ride){
        var choosing=ride.phase==='choose',shift=choosing&&camera.aspect>1?.62:0;
        eye.set(14.14+shift,1.83,3.08+4.95*wide);
        focus.set(14.14+shift,1.39,2.56);
      }else if(steps){
        var sy=Math.max(0,cast.me.g.position.y);
        eye.set(3.47,sy+2.44,z+4.18*wide);focus.set(1.26,sy+.82,z-.21);
      }
      var previous=portrait;
      classView(s,eye,focus,wide);
      if(previous!==portrait||camera.userData.portrait!==portrait)k=1;
      camera.userData.portrait=portrait;
      camera.position.lerp(eye,k);target.lerp(focus,k);
      camera.lookAt(target); renderer.render(scene,camera);
    }
  };
})();
