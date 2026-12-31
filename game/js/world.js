/* Thế giới: các cảnh (bản đồ thành phố, hành lang trường, lớp học), vị trí nhà, cửa, NPC.
   Toạ độ theo ảnh 1536×1024 (cỡ ChatGPT trả về). Nhà vẽ 300×300, điểm neo là cửa (giữa cạnh dưới). */
var G = window.G || (window.G = {});

// Daily campus simulation. A single monotonic clock survives indoor/outdoor changes.
(function(){
  var epoch;
  G.schoolClock=function(now){
    if(epoch==null)epoch=now-231000;
    var elapsed=(now-epoch)/1000,t=elapsed%240;
    var hour=t<38?8+4*t/38:t<73?12+1.5*(t-38)/35:t<90?13.5+3.5*(t-73)/17:t<150?17+(t-90)/20:t<190?20+(t-150)/4:6+(t-190)/25;
    return {t:t,day:Math.floor(elapsed/240),hour:hour%24};
  };
  // Only advance the local simulation. Lessons and daily rewards use real time.
  G.restToMorning=function(){
    var t=G.schoolClock(performance.now()).t;
    if(t<78||t>=190)return false;
    epoch-=(190-t)*1000;
    return true;
  };
  G.commuteTimes=function(i){
    return {arrive:5.2+i*2.68,depart:90+(i?i-1:6)*2.68};
  };
  G.schoolStreet=function(city){
    var zh=city==='zh',d=G.WORLD3D[zh?'center_zh':'campus_en'];
    if(!d||!G.real3dOn||!G.real3dOn())return null;
    var gate=G.SCENES[zh?'center_zh':'campus_en'].buildings.find(function(b){return b.id==='school';});
    var dir=zh?1:-1,x=d.ox+gate.x,y=d.oy+gate.y,edge=d.ox+(zh?1536:0);
    var homes=[];
    // Longer commutes belong to cyclists. Each resident keeps the same front door.
    [5,0,4,1,6,2,3].forEach(function(plot,i){
      homes.push({x:edge+dir*(155+plot*228),y:y+22,bike:plot>=4,plot:plot});
    });
    return {x:x,y:y,dir:dir,homes:homes,edge:edge,
      stops:[[330,114,'Phố Đại học H'],[482,931,'Hồ Sen'],[1250,1124,'Bãi biển · Cầu gỗ']],
      location:function(px,py){
        var a=(px-edge)*dir,b=py-y;
        if(a<0||a>1750||b< -180||b>1850)return '';
        if(a>=30&&a<=270&&b>=250&&b<=454)return 'Bãi xe Đại học H';
        return b<305?'Phố Đại học H':a>960?'Bãi biển':'Hồ Sen';
      },
      wet:function(px,py){
        var a=(px-edge)*dir,b=py-y;
        if(a<0||b<410)return false;
        if(Math.hypot((a-480)/260,(b-660)/190)<1.04)return true;
        if(b>=1090&&b<=1158&&a<=1420)return false;
        return Math.hypot((a-3270)/2060,(b-1210)/808)<1.002;
      },
      reserved:function(px,py,pad){var a=(px-edge)*dir;return a>=-pad&&a<=(py>y+320-pad?5300:1690)+pad&&py>y-245-pad&&py<y+2140+pad;}};
  };
})();

G.NPCS = {
  emma: { name: 'Ms. Emma', img: 'npc_emma.png', role: 'Giáo viên phòng A1-1' },
  tom: { name: 'Mr. Tom', img: 'npc_tom.png', role: 'Giáo viên phòng A1-2' },
  lily: { name: 'Mrs. Lily', img: 'npc_lily.png', role: 'Giáo viên phòng A1-3' },
  sam: { name: 'Chef Sam', img: 'npc_sam.png', role: 'Giáo viên phòng A1-4' },
  kai: { name: 'Hiệu trưởng Luna', img: 'luna_follow.png', role: 'Hiệu trưởng, phòng thi cuối cấp A1' },
  kaig: { name: 'Cô Luna', img: 'luna_down.png', role: 'Cô hướng dẫn đứng trước nhà, chỉ việc tiếp theo' },
  longg: { name: '小雨 Cô Tiểu Vũ', img: 'yu_down.png', role: 'Cô hướng dẫn đứng trước nhà ở Trường Lạc trấn, chỉ việc tiếp theo' },
  leo: { name: 'Leo', img: 'npc_leo.png', role: 'Pha chế ở quán cà phê' },
  rosa: { name: 'Mrs. Rosa', img: 'npc_rosa.png', role: 'Bán hoa quả ở chợ' },
  anna: { name: 'Dr. Anna', img: 'npc_anna.png', role: 'Bác sĩ ở bệnh viện' },
  wang: { name: '王老师 Cô Vương', img: 'npc_wang.png', role: 'Phòng Phát âm và HSK1-1' },
  li: { name: '李老师 Thầy Lý', img: 'npc_li.png', role: 'Phòng HSK1-2' },
  zhang: { name: '张阿姨 Dì Trương', img: 'npc_zhang.png', role: 'Phòng HSK1-3' },
  chen: { name: '陈师傅 Bác Trần', img: 'npc_chen.png', role: 'Phòng HSK1-4' },
  principal_li: { name: '李校长 Hiệu trưởng Lý', img: 'npc_principal_li.png', role: 'Phòng thi cuối cấp HSK1' }
};

/* nhân vật thêm từ các file dữ liệu khác (vd. data/life_morning.js) */
if (G.NPC_MORE) for (var nk in G.NPC_MORE) if (G.NPC_MORE.hasOwnProperty(nk)) G.NPCS[nk] = G.NPC_MORE[nk];

/* Các phòng trong hành lang Trường Anh ngữ (5 cửa dọc tường trên) */
G.EN_HALL_DOORS = [
  { room: 'en-a1-1', label: 'A1-1', x: 262, px: 250, sx: 330, sy: 570 },   // quầy lễ tân che trước cửa: đứng trong vòng quầy để vào
  { room: 'en-a1-2', label: 'A1-2', x: 506, px: 496, sy: 395 },
  { room: 'en-a1-3', label: 'A1-3', x: 757, px: 762, sy: 395 },
  { room: 'en-a1-4', label: 'A1-4', x: 1008, px: 1020, sy: 395 },
  { room: 'en-a1-test', label: 'Thi A1', x: 1248, px: 1268, sy: 395 }
];
G.HALL_DOOR_Y = 345;   // chỗ đứng trước cửa (chân tường dưới các cửa trong ảnh hành lang)
/* chỗ đứng để vào một cửa (cửa có vật che phía trước thì đứng ở sx, sy) */
G.doorStand = function (d) { return { x: d.sx || d.x, y: d.sy || G.HALL_DOOR_Y }; };
/* Hành lang Học viện Hán ngữ: 6 cửa cách đều */
G.ZH_HALL_DOORS = [
  { room: 'zh-py', label: 'Phát âm', x: 128 },
  { room: 'zh-1-1', label: 'HSK1-1', x: 384 },
  { room: 'zh-1-2', label: 'HSK1-2', x: 640 },
  { room: 'zh-1-3', label: 'HSK1-3', x: 896 },
  { room: 'zh-1-4', label: 'HSK1-4', x: 1152 },
  { room: 'zh-1-test', label: 'Thi HSK1', x: 1408 }
];
/* Tầng 1 · Nền tảng (A0 → A1): 4 phòng, mỗi phòng 7–8 buổi (data/en_found.js), cửa cuối là phòng thi tầng */
G.EN_F1_DOORS = [
  { room: 'en-n1', label: 'N-1', x: 262, px: 250, sx: 330, sy: 570 },
  { room: 'en-n2', label: 'N-2', x: 506, px: 496, sy: 395 },
  { room: 'en-n3', label: 'N-3', x: 757, px: 762, sy: 395 },
  { room: 'en-n4', label: 'N-4', x: 1008, px: 1020, sy: 395 },
  { room: 'en-n-test', label: 'Thi tầng 1', x: 1248, px: 1268, sy: 395 }
];
/* Tầng 3 · A2 – B1: 4 phòng nhóm buổi (data/en_a2.js), cửa cuối là phòng thi tầng. Phòng chưa có nội dung thì báo sắp có. */
G.EN_F3_DOORS = [
  { room: 'en-a2-1', label: 'A2-1', x: 262, px: 250, sx: 330, sy: 570 },
  { room: 'en-a2-2', label: 'A2-2', x: 506, px: 496, sy: 395 },
  { room: 'en-a2-3', label: 'A2-3', x: 757, px: 762, sy: 395 },
  { room: 'en-a2-4', label: 'A2-4', x: 1008, px: 1020, sy: 395 },
  { room: 'en-a2-test', label: 'Thi tầng 3', x: 1248, px: 1268, sy: 395 }
];
/* Tầng 4 · B1 – B2: 4 phòng nhóm buổi (data/en_b1.js), cửa cuối là phòng thi chứng chỉ tầng 4. */
G.EN_F4_DOORS = [
  { room: 'en-b1-1', label: 'B1-1', x: 262, px: 250, sx: 330, sy: 570 },
  { room: 'en-b1-2', label: 'B1-2', x: 506, px: 496, sy: 395 },
  { room: 'en-b1-3', label: 'B1-3', x: 757, px: 762, sy: 395 },
  { room: 'en-b1-4', label: 'B1-4', x: 1008, px: 1020, sy: 395 },
  { room: 'en-b1-test', label: 'Thi tầng 4', x: 1248, px: 1268, sy: 395 }
];
/* Các tầng của Trường Anh ngữ. Tầng có scene là đã mở cửa; tầng soon đang xây (nội dung lấy từ Chặng 1–3 của lộ trình). */
G.EN_FLOORS = [
  { n: 1, name: 'Nền tảng', cefr: 'A0 → A1', sub: 'Phát âm, 600 từ lõi, ngữ pháp cơ bản · 30 buổi', scene: 'en_hall_1', doors: 'EN_F1_DOORS', grad: 'Nền tảng' },
  { n: 2, name: 'A1', cefr: 'A1', sub: 'Giao tiếp hằng ngày như người bản xứ · 4 phòng và thi A1', scene: 'en_hall', doors: 'EN_HALL_DOORS', grad: 'A1' },
  { n: 3, name: 'A2 – B1', cefr: 'A2 → B1', sub: 'Kể chuyện, hẹn gặp, đi lại, nêu ý kiến · 4 phòng và thi tầng', scene: 'en_hall_3', doors: 'EN_F3_DOORS', grad: 'A2 – B1' },
  { n: 4, name: 'B1 – B2', cefr: 'B1 → B2', sub: 'Nói dài, khiếu nại, thương lượng, thảo luận có lý lẽ · 4 phòng và thi tầng', scene: 'en_hall_4', doors: 'EN_F4_DOORS', grad: 'B1 – B2' }
];
G.ROOM_TEACHER = { 'en-n1': 'nora', 'en-n2': 'nora', 'en-n3': 'nora', 'en-n4': 'nora', 'en-n-test': 'kai',
  'en-a1-1': 'emma', 'en-a1-2': 'tom', 'en-a1-3': 'lily', 'en-a1-4': 'sam', 'en-a1-test': 'kai',
  'en-a2-1': 'owen', 'en-a2-2': 'ivy', 'en-a2-3': 'carlos', 'en-a2-4': 'grant', 'en-a2-test': 'kai',
  'en-b1-1': 'zoe', 'en-b1-2': 'ray', 'en-b1-3': 'max', 'en-b1-4': 'anna', 'en-b1-test': 'kai',
  'zh-py': 'wang', 'zh-1-1': 'wang', 'zh-1-2': 'li', 'zh-1-3': 'zhang', 'zh-1-4': 'chen', 'zh-1-test': 'principal_li' };
/* cửa nào thuộc hành lang nào */
G.doorsOf = function (roomId) { return roomId.indexOf('zh') === 0 ? G.ZH_HALL_DOORS : roomId.indexOf('en-n') === 0 ? G.EN_F1_DOORS : roomId.indexOf('en-a2') === 0 ? G.EN_F3_DOORS : roomId.indexOf('en-b1') === 0 ? G.EN_F4_DOORS : G.EN_HALL_DOORS; };
/* tầng của một phòng (buổi của phòng nhóm cũng thuộc tầng của phòng nhóm) */
G.floorOfRoom = function (roomId) { return roomId && roomId.indexOf('en-n') === 0 ? 1 : roomId && roomId.indexOf('en-a2') === 0 ? 3 : roomId && roomId.indexOf('en-b1') === 0 ? 4 : 2; };
G.floorInfo = function (n) { return G.EN_FLOORS[n - 1]; };
/* Bậc học dựa trên bài xếp lớp và chứng chỉ. Truy cập cũ không tự cấp quyền. */
G.studyLevel=function(){
  if(G.lang()==='zh')return Math.min(4,Math.max(1,G.zhFloorNow()));
  var cert=G.S.totNghiep && G.S.totNghiep.en || {}, level=Math.max(1,Math.min(4,Number(G.S.dauVao && G.S.dauVao.lv)||1));
  while(level<4 && cert[G.EN_FLOORS[level-1].grad])level++;
  return level;
};
G.floorUnlocked=function(n){return n===G.studyLevel();};
G.enFloorNow=function(){return G.studyLevel();};
G.hallOfFloor = function (n) { return (G.EN_FLOORS[n - 1] || G.EN_FLOORS[1]).scene; };
/* buổi đang học của phòng nhóm: buổi đầu tiên chưa qua (qua hết thì buổi cuối) */
G.curSession = function (groupId) {
  var g = G.ROOMS[groupId]; if (!g || !g.group) return null;
  for (var i = 0; i < g.group.length; i++) if (!G.roomPassed(g.group[i])) return g.group[i];
  return g.group[g.group.length - 1];
};
G.sessionOpen=function(id,k){
  var g=G.ROOMS[id];
  return !!(g && g.group && g.group[k] && G.allowClass(id) && g.group.slice(0,k).every(G.roomPassed));
};
// Quyền ôn học liệu cũ không mở cửa vào một lớp khác.
G.extraOpen=function(id){
  if(!G.ROOMS[id])return false;
  var minimum=G.floorOfRoom(id)+1;
  return G.roomPassed(id) || !!(G.S.dauVao && G.S.dauVao.lv>=minimum);
};

G.SCENES = {
  home_en: {
    city: 'en',
    title: 'Khu phố Maple',
    // kiểu mô hình giấy: tờ giấy nền chỉ có đường, cỏ; nhà, cây, đồ vật là hình giấy dựng rời (s: cỡ vẽ)
    bg: 'map_home_en_p.png', w: 1536, h: 1024, kind: 'city',
    spawn: { x: 250, y: 650 },
    walk: { x0: 30, y0: 60, x1: 1506, y1: 1000 },
    buildings: [
      { id: 'home', img: 'pc_home.png', s: 330, x: 245, y: 590, name: 'Nhà của bạn', home: true },
      { id: 'busstop', img: 'pc_busstop.png', s: 250, x: 1110, y: 500, name: 'Bến xe buýt', ride: 'bus', toward: 'school' },
      { id: 'shuttle', img: 'pc_shuttle_stop.png', s: 130, x: 1040, y: 935, name: 'Xe đưa đón học sinh', shuttle: 'school', nb: true }
    ],
    // đường mòn bên phải ra Bờ sông, qua cầu sang Trung tâm: đi bộ tới trường (bản 3D đi liền một mạch, bản 2D qua cổng)
    gates: [{ x: 1490, y: 548, side: 'right', label: 'Đi bộ ra Bờ sông', sign: 'Bờ sông ›', to: { scene: 'river_en', x: 80, y: 505, dir: 'right' } }]
  },
  city_en: {
    city: 'en',
    title: 'Trung tâm Brightford',
    // kiểu mô hình giấy: quảng trường tròn ở giữa, các đường toả ra 6 bãi đất; toà nhà là hình giấy dựng rời
    bg: 'map_en.png', w: 1536, h: 1024, kind: 'city',
    spawn: { x: 768, y: 690 },
    walk: { x0: 30, y0: 60, x1: 1506, y1: 1000 },
    buildings: [
      { id: 'airport', img: 'pc_airport.png', s: 250, x: 760, y: 236, name: 'Sân bay', soon: 'Sân bay đang xây: chuyến bay đầu tiên mở cùng bài học Du lịch ở Tầng 3 (A2 – B1).' },
      { id: 'market', img: 'pc_market.png', s: 260, x: 244, y: 440, name: 'Chợ', life: 'en-market' },
      { id: 'cafe', img: 'pc_cafe.png', s: 260, x: 1292, y: 440, name: 'Quán cà phê', life: 'en-cafe' },
      { id: 'hospital', img: 'pc_hospital.png', s: 290, x: 1060, y: 975, name: 'Bệnh viện', life: 'en-hospital' },
      { id: 'busstop', img: 'pc_busstop.png', s: 180, x: 92, y: 975, name: 'Bến xe buýt', ride: 'bus', toward: 'home' }
    ],
    // cuối đường bên phải: sang Phố mua sắm (bưu điện, ngân hàng, hiệu thuốc, tiệm tóc, siêu thị); bên trái: về Khu phố Maple
    gates: [{ x: 1490, y: 508, side: 'right', label: 'Sang Phố mua sắm', sign: 'Phố mua sắm ›', to: { scene: 'street_en', x: 150, y: 380, dir: 'right' } },
      { x: 46, y: 520, side: 'left', label: 'Đi bộ ra Bờ sông', sign: '‹ 🌊 Bờ sông', to: { scene: 'river_en', x: 1440, y: 412, dir: 'left' } },
      { x: 798, y: 996, side: 'down', label: 'Đi bộ tới Trường Anh ngữ', sign: 'Trường Anh ngữ', to: { scene: 'campus_en', x: 798, y: 90, dir: 'down' } }]
  },
  en_hall: {
    city: 'en', doors: 'EN_HALL_DOORS', classroom: 'classroom_en', floor: 2,
    title: 'Đại học H · Tầng 2 A1',
    bg: 'h_hall.webp', w: 1536, h: 1024, kind: 'hall', plateY: 78,
    walk: { x0: 60, y0: 385, x1: 1500, y1: 995 },
    exit: { x: 768, y: 968, label: 'Ra phố', to: { scene: 'campus_en', building: 'school' } },
    // thang máy (lên / xuống tầng) ở phía phải hành lang
    gates: [{ x: 1330, y: 525, side: 'right', label: 'Đi thang máy', sign: 'Thang máy', tag: { x: 1425, y: 212 }, to: { floors: true } }]   // cửa thang máy có sẵn trong ảnh (tường phải)
  },
  en_hall_1: {
    city: 'en', doors: 'EN_F1_DOORS', classroom: 'classroom_en', floor: 1,
    title: 'Đại học H · Tầng 1 Nền tảng',
    bg: 'h_hall.webp', w: 1536, h: 1024, kind: 'hall', plateY: 78,
    walk: { x0: 60, y0: 385, x1: 1500, y1: 995 },
    exit: { x: 768, y: 968, label: 'Ra phố', to: { scene: 'campus_en', building: 'school' } },
    gates: [{ x: 1330, y: 525, side: 'right', label: 'Đi thang máy', sign: 'Thang máy', tag: { x: 1425, y: 212 }, to: { floors: true } }]   // cửa thang máy có sẵn trong ảnh (tường phải)
  },
  en_hall_3: {
    city: 'en', doors: 'EN_F3_DOORS', classroom: 'classroom_en', floor: 3,
    title: 'Đại học H · Tầng 3 A2 – B1',
    bg: 'h_hall.webp', w: 1536, h: 1024, kind: 'hall', plateY: 78,
    walk: { x0: 60, y0: 385, x1: 1500, y1: 995 },
    exit: { x: 768, y: 968, label: 'Ra phố', to: { scene: 'campus_en', building: 'school' } },
    gates: [{ x: 1330, y: 525, side: 'right', label: 'Đi thang máy', sign: 'Thang máy', tag: { x: 1425, y: 212 }, to: { floors: true } }]
  },
  en_hall_4: {
    city: 'en', doors: 'EN_F4_DOORS', classroom: 'classroom_en', floor: 4,
    title: 'Đại học H · Tầng 4 B1 – B2',
    bg: 'h_hall.webp', w: 1536, h: 1024, kind: 'hall', plateY: 78,
    walk: { x0: 60, y0: 385, x1: 1500, y1: 995 },
    exit: { x: 768, y: 968, label: 'Ra phố', to: { scene: 'campus_en', building: 'school' } },
    gates: [{ x: 1330, y: 525, side: 'right', label: 'Đi thang máy', sign: 'Thang máy', tag: { x: 1425, y: 212 }, to: { floors: true } }]
  },
  classroom_en: {
    city: 'en',
    title: 'Lớp học',
    // lớp học vẽ mới (classroom_en_v2): 6 bàn, cửa sổ phía trên, tường trước có cửa ra vào; ghế là hình rời (G.SEATS)
    bg: 'h_class.webp', w: 1536, h: 1024, kind: 'classroom',
    walk: { x0: 100, y0: 192, x1: 1440, y1: 772 },
    teacher: { x: 775, y: 240 },
    exit: { x: 775, y: 765, label: 'Ra hành lang', to: { scene: 'en_hall', door: true } },
    blocks: [[266, 246, 554, 452], [641, 246, 909, 452], [996, 246, 1284, 452], [241, 508, 544, 722], [634, 508, 916, 722], [1011, 508, 1304, 722],
      [20, 570, 190, 780], [0, 0, 212, 320], [0, 320, 175, 560], [0, 560, 132, 780], [1340, 0, 1536, 320], [1380, 320, 1536, 560], [1420, 560, 1536, 780]]
  }
};
/* Chỗ ngồi trong lớp (theo ảnh classroom_en_v2.webp): mỗi bàn 2 ghế ở phía trước bàn, lưng ghế quay về phía người xem.
   x giữa ghế, y chân ghế, c màu ghế (w gỗ, g xanh), k cỡ (hàng trên xa hơn nên nhỏ hơn chút).
   me: ghế người chơi (bàn dưới bên trái, gần lối đi), kai: Kai ngồi cùng bàn, stand: chỗ đứng ở lối đi trước khi kéo ghế,
   mates: bạn cùng lớp (student_<n>_sit.png, giơ tay: student_<n>_hand.png). */
G.SEATS = {
  classroom_en: {
    me: 7, kai: 6, stand: { x: 592, y: 752 },
    list: [
      { x: 348, y: 505, c: 'w', k: 0.95 }, { x: 472, y: 505, c: 'w', k: 0.95 }, { x: 713, y: 505, c: 'g', k: 0.95 }, { x: 837, y: 505, c: 'g', k: 0.95 },
      { x: 1078, y: 505, c: 'w', k: 0.95 }, { x: 1202, y: 505, c: 'w', k: 0.95 },
      { x: 330, y: 770, c: 'g', k: 1 }, { x: 454, y: 770, c: 'g', k: 1 }, { x: 700, y: 770, c: 'w', k: 1 }, { x: 850, y: 770, c: 'w', k: 1 },
      { x: 1096, y: 770, c: 'g', k: 1 }, { x: 1220, y: 770, c: 'g', k: 1 }
    ],
    mates: [{ i: 3, n: 'lily' }, { i: 10, n: 'tom' }, { i: 1, n: 'ana' }, { i: 4, n: 'ken' }, { i: 11, n: 'mai' }, { i: 2, n: 'leo' }]
  }
};

/* Xe đưa đón học sinh: đường chạy theo đường mòn trên bản đồ (px toàn thành phố, Khu phố Maple lệch -1536).
   stop: điểm đón (xe chạy từ điểm 0 tới đây rồi đợi lên xe); end: chỗ xuống xe; enter: tự vào toà nhà khi tới. */
(function () {
  function at(id) { return function (x, y) { var o = G.WORLD3D && G.WORLD3D[id] || { ox: 0, oy: 0 }; return { x: x + o.ox, y: y + o.oy }; }; }
  var H = at('home_en'), R = at('river_en'), C = at('city_en'), K = at('campus_en');
  var mid = [H(1080, 552), H(1300, 548), H(1530, 548), R(8, 505), R(264, 505), R(520, 502), R(600, 470), R(700, 456), R(880, 456), R(960, 440),
    R(1100, 515), R(1290, 470), R(1420, 415), R(1530, 410), C(30, 528), C(440, 510), C(530, 585), C(551, 663), C(640, 760), C(780, 880), C(798, 1010),
    K(798, 40), K(798, 170), K(600, 250), K(520, 400), K(470, 500), K(340, 520)];
  var toSchool = [H(860, 1070), H(930, 965), H(972, 800), H(1004, 640)].concat(mid);
  var toHome = [K(300, 680), K(470, 520)].concat(mid.slice(0, -2).reverse(), [H(1004, 640), H(972, 800), H(930, 965)]);
  G.SHUTTLE = {
    school: { pts: toSchool, stop: 1, end: { scene: 'campus_en', x: 330, y: 520 }, enter: 'school' },
    home: { pts: toHome, stop: 1, end: { scene: 'home_en', x: 1010, y: 985 } }
  };
})();

/* cảnh thêm từ file dữ liệu khác (vd. nội thất tiệm ở data/life_after.js) */
if (G.SCENE_MORE) for (var sk in G.SCENE_MORE) if (G.SCENE_MORE.hasOwnProperty(sk)) G.SCENES[sk] = G.SCENE_MORE[sk];

/* Đồ vật rời trên bản đồ (vẽ theo chiều sâu, nhân vật đi ra sau được): img, chân x/y, cỡ s, bán kính chặn r */
G.SCENES.city_en.props = [
  { img: 'pc_fountain.png', x: 760, y: 520, s: 270, r: 110 },
  { img: 'pc_kiosk.png', x: 600, y: 190, s: 170, r: 40 },
  { img: 'pc_tree_green.png', x: 900, y: 175, s: 230, r: 22 }, { img: 'pc_tree_small.png', x: 1000, y: 110, s: 170, r: 18 },
  { img: 'pc_tree_orange.png', x: 150, y: 230, s: 260, r: 24 }, { img: 'pc_tree_pine.png', x: 50, y: 130, s: 290, r: 20 },
  { img: 'pc_tree_pine.png', x: 1300, y: 200, s: 290, r: 20 }, { img: 'pc_tree_green.png', x: 1460, y: 150, s: 240, r: 22 },
  { img: 'pc_tree_birch.png', x: 70, y: 690, s: 240, r: 22 }, { img: 'pc_tree_orange.png', x: 1460, y: 700, s: 250, r: 24 },
  { img: 'pc_tree_maple.png', x: 860, y: 1000, s: 190, r: 20 },
  { img: 'pc_bush_orange.png', x: 230, y: 640, s: 110, r: 32 }, { img: 'pc_bush_white.png', x: 1300, y: 690, s: 110, r: 32 },
  { img: 'pc_lamp.png', x: 540, y: 455, s: 160, r: 10 }, { img: 'pc_lamp.png', x: 985, y: 455, s: 160, r: 10 },
  { img: 'pc_lamp.png', x: 560, y: 770, s: 160, r: 10 }, { img: 'pc_lamp.png', x: 965, y: 770, s: 160, r: 10 },
  { img: 'pc_bench.png', x: 610, y: 640, s: 110, r: 28 }, { img: 'pc_bench.png', x: 915, y: 640, s: 110, r: 28 },
  { img: 'pc_signpost.png', x: 1150, y: 455, s: 120, r: 12 }, { img: 'pc_mailbox.png', x: 860, y: 270, s: 80, r: 12 }
];
G.SCENES.home_en.props = [
  { img: 'pc_tree_orange.png', x: 80, y: 270, s: 290, r: 24 }, { img: 'pc_tree_small.png', x: 45, y: 430, s: 200, r: 18 },
  { img: 'pc_tree_pine.png', x: 1460, y: 230, s: 320, r: 20 }, { img: 'pc_tree_green.png', x: 1230, y: 180, s: 250, r: 22 },
  { img: 'pc_tree_green.png', x: 1470, y: 1000, s: 290, r: 24 }, { img: 'pc_tree_birch.png', x: 940, y: 1000, s: 270, r: 22 },
  { img: 'pc_tree_maple.png', x: 120, y: 930, s: 240, r: 20 },
  { img: 'pc_bush_orange.png', x: 60, y: 560, s: 120, r: 34 }, { img: 'pc_bush_white.png', x: 430, y: 760, s: 120, r: 34 },
  { img: 'pc_bush_orange.png', x: 900, y: 280, s: 110, r: 32 }, { img: 'pc_bush_white.png', x: 1330, y: 780, s: 110, r: 32, r3hide: true },
  { img: 'pc_flowerbox.png', x: 120, y: 640, s: 110, r: 34 }, { img: 'pc_mailbox.png', x: 415, y: 625, s: 100, r: 14 },
  { img: 'pc_fence.png', x: 500, y: 790, s: 130, r: 46 }, { img: 'pc_fence.png', x: 200, y: 790, s: 130, r: 46 },
  { img: 'pc_signpost.png', x: 590, y: 330, s: 130, r: 12 },
  { img: 'pc_lamp.png', x: 545, y: 450, s: 160, r: 10 }, { img: 'pc_lamp.png', x: 990, y: 250, s: 160, r: 10 }, { img: 'pc_lamp.png', x: 805, y: 790, s: 160, r: 10 },
  { img: 'pc_cart.png', x: 1460, y: 505, s: 200, r: 52 }, { img: 'pc_bench.png', x: 1430, y: 800, s: 120, r: 30 },
  { img: 'pc_bin.png', x: 990, y: 515, s: 80, r: 14 },
  { img: 'pc_rock.png', x: 1050, y: 980, s: 90, r: 26 }, { img: 'pc_rock_moss.png', x: 300, y: 960, s: 110, r: 30 },
  { img: 'pc_mushroom.png', x: 30, y: 760, s: 90, r: 18 }, { img: 'pc_mushroom.png', x: 1340, y: 960, s: 80, r: 16 }
];
/* Thành phố 3D thật (bản thử, real3d.js): hai nhà hàng xóm chỉ để ngắm trên bãi cỏ bên phải và bãi đất nâu; chỉ chặn đường khi bật bản 3D thật
   (x, y: giữa mặt trước nhà, w: bề ngang px; ô chặn đường tính từ mô hình: scene.r3box) */
G.SCENES.home_en.deco = [
  { m: 's/building-type-c.glb', x: 1290, y: 455, w: 200 },
  { m: 's/building-type-f.glb', x: 1180, y: 880, w: 280 }
];

/* Khu đời sống Brightford: vào trong là gặp người bán / bác sĩ */
G.SCENES.cafe_en = {
  city: 'en', title: 'Quán cà phê của Leo', bg: 'interior_en_cafe.png', w: 1536, h: 1024, kind: 'shop', life: 'en-cafe', npc: 'leo',
  walk: { x0: 90, y0: 450, x1: 1446, y1: 990 }, teacher: { x: 620, y: 470 },
  exit: { x: 768, y: 985, label: 'Ra phố', to: { scene: 'city_en', building: 'cafe' } }
};
G.SCENES.market_en = {
  city: 'en', title: 'Chợ nông sản', bg: 'interior_en_market.png', w: 1536, h: 1024, kind: 'shop', life: 'en-market', npc: 'rosa',
  walk: { x0: 90, y0: 560, x1: 1446, y1: 990 }, teacher: { x: 380, y: 580 },
  exit: { x: 768, y: 985, label: 'Ra phố', to: { scene: 'city_en', building: 'market' } }
};
G.SCENES.hospital_en = {
  city: 'en', title: 'Bệnh viện Brightford', bg: 'interior_en_hospital.png', w: 1536, h: 1024, kind: 'shop', life: 'en-hospital', npc: 'anna',
  walk: { x0: 300, y0: 470, x1: 1440, y1: 990 }, teacher: { x: 1080, y: 560 },
  exit: { x: 768, y: 985, label: 'Ra phố', to: { scene: 'city_en', building: 'hospital' } }
};

/* Trường Lạc trấn: bản đồ cùng bố cục 5 bãi đất như trung tâm Brightford */
G.SCENES.city_zh = {
  city: 'zh',
  title: 'Trường Lạc trấn 长乐镇',
  bg: 'map_zh.png', w: 1536, h: 1024, kind: 'city',
  spawn: { x: 768, y: 330 },
  walk: { x0: 30, y0: 60, x1: 1506, y1: 1000 },
  buildings: [
    { id: 'airport', img: 'building_zh_airport.png', x: 768, y: 205, name: 'Sân bay', fly: 'en' },
    { id: 'market', img: 'building_zh_market.png', x: 330, y: 440, name: 'Chợ', soon: 'Chợ mở ở giai đoạn 4.' },
    { id: 'teahouse', img: 'building_zh_teahouse.png', x: 1206, y: 440, name: 'Quán trà', soon: 'Quán trà mở ở giai đoạn 4.' },
    { id: 'school', img: 'building_zh_school.png', x: 420, y: 880, name: 'Học viện Hán ngữ', go: { scene: 'zh_hall', x: 768, y: 930 } },
    { id: 'hospital', img: 'building_zh_hospital.png', x: 1110, y: 880, name: 'Bệnh viện', soon: 'Bệnh viện mở ở giai đoạn 4.' }
  ]
};
G.SCENES.en_hall_5 = {
  city:'en',floor:5,title:'Đại học H · Tầng 5 · Tự học và khảo thí',
  kind:'hall',doors:'H_TOP',classroom:'classroom_en',bg:'h_hall.webp',w:1536,h:1024,
  walk:G.SCENES.en_hall_1.walk,exit:G.SCENES.en_hall_1.exit
};
G.SCENES.zh_hall = {
  city: 'zh', doors: 'ZH_HALL_DOORS', classroom: 'classroom_zh',
  title: 'Học viện Hán ngữ',
  bg: 'interior_zh_hall.png', w: 1536, h: 1024, kind: 'hall',
  walk: { x0: 70, y0: 330, x1: 1466, y1: 990 },
  exit: { x: 768, y: 985, label: 'Ra phố', to: { scene: 'city_zh', building: 'school' } }
};
G.SCENES.classroom_zh = {
  city: 'zh',
  title: 'Lớp học 教室',
  bg: 'classroom_zh.png', w: 1536, h: 1024, kind: 'classroom',
  walk: { x0: 90, y0: 330, x1: 1446, y1: 990 },
  teacher: { x: 900, y: 380 },
  exit: { x: 768, y: 985, label: 'Ra hành lang', to: { scene: 'zh_hall', door: true } }
};

/* Đã qua phòng chưa: đạt từ 80% số câu (phòng thường 8/10, phòng thi 16/20) */
G.roomPassed = function (id) {
  var p = G.S.phong[id], r = G.ROOMS[id];
  if (r && r.group && p && p.diem >= 8) return true;   // đã qua phòng này khi nó còn là phòng đơn (A1 trước 24/11/2026): giữ nguyên
  if (r && r.group) { for (var i = 0; i < r.group.length; i++) if (!G.roomPassed(r.group[i])) return false; return true; }   // phòng nhóm: qua hết các buổi
  if (r && r.final && G.CERT_SPEAK && G.CERT_SPEAK[id] && G.S.totNghiep) { var tn = G.S.totNghiep[r.final.lang]; return !!(tn && tn[r.final.level]); }   // phòng thi chứng chỉ: phải đạt cả phần nói
  return !!(p && p.diem >= ((r && r.passN) || 8));
};
/* Phòng đã mở chưa: phòng đầu luôn mở, phòng sau cần qua phòng trước */
G.roomOpen=function(i,doors){
  doors=doors||G.EN_HALL_DOORS;
  if(!doors[i] || !G.floorUnlocked(G.floorOfRoom(doors[i].room)))return false;
  return doors.slice(0,i).every(function(d){return G.roomPassed(d.room);});
};
G.allowClass=function(id){
  if(!id)return false;
  if(/^zh-/.test(id))return G.lang()==='zh' && G.zhClassAllowed(id);
  if(G.lang()!=='en')return false;
  var doors=G[G.floorInfo(G.studyLevel()).doors];
  return doors.some(function(d,i){
    var g=G.ROOMS[d.room];
    if(!g || !G.roomOpen(i,doors))return false;
    if(d.room===id)return true;
    var k=(g.group||[]).indexOf(id);
    return k>=0 ? G.sessionOpen(d.room,k) : (g.extra||[]).indexOf(id)>=0 && G.roomPassed(d.room);
  });
};

/* ---------- Đồng cỏ quanh thành phố 3D (anh Han 25/11/2026: "di chuyển tới đó được luôn nhưng chỉ là cảnh đẹp thôi") ----------
   Ra khỏi các tờ bản đồ là đồng cỏ có cây, bụi, đá; đi bộ được tới vòng cảnh xa (núi Đơn R) rồi dừng. Không có người, không có việc.
   Dùng chung cho bản 3D (world3d.js vẽ cây, đá, cảnh xa) và va chạm (engine.js G.blockedWorld). Toạ độ px toàn thành phố (100 px = 1 đơn vị 3D):
   walk = đi được tới cách mép thành phố bao xa, far = vòng cảnh xa đứng ngay sau đó, band = cây, đá rải tới đâu (xa hơn đã chìm trong sương). */
G.COUNTRY = { walk: 2200, far: 2360, band: 2600, cell: 200 };
/* đường xe chạy nối ra đồng cỏ tới chân trời (anh Han 18/12/2026: xe chạy vào bãi cỏ rồi biến mất, nhìn không thật):
   khu nào có đường thẳng chạm mép ngoài thành phố thì nối dài đường ra tới sau vòng cảnh xa (cây, núi chừa chỗ, xe chạy tiếp rồi khuất trong sương).
   band: dải mặt đường trong tờ bản đồ (px, y), slice: đoạn đường (px, x) cắt từ chính ảnh bản đồ để lặp nối dài.
   path: đường cong (Khu phố Maple, đường tâm G.ROAD_HOME) nối dài theo hướng hai đầu, mặt đường lấy đoạn thẳng của tex, rộng w px */
G.ROAD_OUT = { street_en: { band: [428, 676], slice: [940, 1200] }, newtown_zh: { band: [452, 604], slice: [880, 1136] },
  home_en: { path: 1, w: 190, tex: 'street_en' } };
/* đường tâm con đường cong khu Nhà mình (px tờ home_en, đo từ ảnh bản đồ); real3d.js cho xe 3D chạy theo hai làn */
G.ROAD_HOME = [[1200, -60], [1168, 0], [1092, 48], [998, 96], [907, 144], [813, 192], [747, 240], [714, 288], [700, 336], [705, 384], [724, 432], [751, 480],
  [780, 528], [807, 576], [824, 624], [831, 672], [822, 720], [800, 768], [760, 816], [678, 864], [557, 912], [443, 960], [328, 1008], [250, 1045], [130, 1100]];
/* khu dựng 3D hẳn, bỏ tờ giấy nền (anh Han 18/12/2026: "như GTA, các thành phố đèn ở Mỹ"; thử Phố mua sắm rồi "bỏ cái map tranh giấy cũ"
   cho cả 5 khu Brightford). Chỉ khi bật thành phố 3D thật.
   road / cross: Phố mua sắm lát mô hình đường Kenney (dải mặt đường px y, tâm vạch qua đường px x).
   ground: các khu khác lát chất liệu ảnh thật theo ảnh chỉ số mặt đất (tools/art/splat.py: cỏ, nhựa đường, lối đi, đất, nước, cầu gỗ).
   style: nhà quanh thành phố gần khu đó: tower nhà phố, nhà chọc trời; suburb nhà ở ngoại ô có bãi cỏ (G.country().blocks) */
G.DOWNTOWN = {
  street_en: { road: [428, 676], cross: 770, style: 'tower' },
  city_en: { ground: 'g/city_en.png', style: 'tower' },
  campus_en: { ground: 'g/campus_en.png', style: 'tower' },
  river_en: { ground: 'g/river_en.png', style: 'suburb' },
  home_en: { ground: 'g/home_en.png', style: 'suburb' }
};
G.DOWNTOWN_ZONE = 2600;   // vùng phố quanh các khu (px): nhà chặn đường, không cây đồng cỏ, không núi
/* ảnh bản đồ 3D chụp từ trên cao (tools/art/map3d.mjs tự ghi dòng này): bản đồ nhỏ, Bản đồ thành phố dùng thay tranh giấy khi phố 3D hẳn */
G.MAP3D = {
  en:{img:'town169_en.webp',x0:-3772,y0:-700,x1:3772,y1:2748},
  zh:{img:'town169_zh.webp',x0:-580,y0:-2560,x1:2198,y1:1536}
};
G.map3dFor=function(id){
  if(G.downtownOn(id))return G.MAP3D.en;
  return G.real3dOn && G.real3dOn() && /^(oldtown|center|newtown)_zh$/.test(id)?G.MAP3D.zh:null;
};
G.downtownOn = function (id) { return !!(G.DOWNTOWN[id] && G.real3dOn && G.real3dOn()); };
G.FAR_IMG = {   // cảnh xa đã đặt (Đơn R); chỉ dùng hình đã có trong game/assets, chưa có thì vòng cảnh xa trống
  zh: ['far_zh_mountains_1.webp', 'far_zh_mountains_2.webp', 'far_zh_terraces.webp', 'far_zh_mountains_3.webp', 'far_zh_pagoda_hill.webp'],
  en: ['far_en_hills.webp', 'far_en_forest.webp', 'far_en_wind.webp', 'far_en_mountains.webp']
};
(function () {
  var CT = null;
  // [hình, cỡ px, kiểu gấp, bán kính chặn theo cỡ]: cây chặn ở gốc, bụi và đá chặn cả khối
  var KIND = {
    zh: [['pc_zh_willow.png', 250, 'tree', 0.12], ['pc_zh_bamboo.png', 210, 'tree', 0.12], ['pc_zh_plum.png', 220, 'tree', 0.12], ['pc_tree_green.png', 230, 'tree', 0.12],
      ['pc_zh_willow.png', 270, 'tree', 0.12], ['pc_zh_bamboo.png', 190, 'tree', 0.12], ['pc_tree_small.png', 160, 'tree', 0.12],
      ['pc_bush_white.png', 120, 'tree', 0.3], ['pc_rock_moss.png', 95, null, 0.32], ['pc_rock.png', 85, null, 0.32]],
    en: [['pc_tree_green.png', 230, 'tree', 0.12], ['pc_tree_birch.png', 220, 'tree', 0.12], ['pc_tree_maple.png', 220, 'tree', 0.12], ['pc_tree_orange.png', 220, 'tree', 0.12],
      ['pc_tree_pine.png', 250, 'tree', 0.12], ['pc_tree_small.png', 160, 'tree', 0.12], ['pc_tree_green.png', 260, 'tree', 0.12], ['pc_tree_pine.png', 280, 'tree', 0.12],
      ['pc_bush_orange.png', 120, 'tree', 0.3], ['pc_bush_white.png', 120, 'tree', 0.3], ['pc_rock_moss.png', 95, null, 0.32], ['pc_rock.png', 85, null, 0.32]]
  };
  function hasImg(n) { return !!(G.ASSET_REV && G.ASSET_REV[n]); }
  /* bố cục đồng cỏ của thành phố đang dựng (G.WORLD3D), tính một lần; fresh: tính lại (kiểm thử) */
  G.country = function (fresh) {
    var WD = G.WORLD3D, id; if (!WD || !G.SCENES) return null;
    if (CT && CT.wd === WD && !fresh) return CT;
    var R = [], x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9, city = 'en';
    for (id in WD) if (WD.hasOwnProperty(id) && G.SCENES[id]) {
      var d = WD[id], s = G.SCENES[id];
      R.push([d.ox, d.oy, d.ox + s.w, d.oy + s.h]);
      x0 = Math.min(x0, d.ox); y0 = Math.min(y0, d.oy); x1 = Math.max(x1, d.ox + s.w); y1 = Math.max(y1, d.oy + s.h);
      if (s.city === 'zh') city = 'zh';
    }
    if (!R.length) return null;
    var C = G.COUNTRY, K = KIND[city], items = [], grid = {}, seed = 20261124, STEP = 210;
    function rnd() { seed = (seed * 16807) % 2147483647; return seed / 2147483647; }
    function inside(x, y) { for (var i = 0; i < R.length; i++) { var r = R[i]; if (x > r[0] - 25 && x < r[2] + 25 && y > r[1] - 25 && y < r[3] + 25) return true; } return false; }
    // đường nối ra ngoài: đầu đường nào ra đồng cỏ (không chạm khu khác) thì kéo dài thẳng tới sau vòng cảnh xa.
    // mỗi đoạn: từ (ax, ay) ở mép phố tới (bx, by) ngoài xa, rộng w px; tex: tờ bản đồ, slice, band để cắt mặt đường
    var roads = [], EXT = C.far + 900;
    for (id in WD) if (WD.hasOwnProperty(id) && G.SCENES[id] && G.ROAD_OUT[id]) {
      var rd = WD[id], rs = G.SCENES[id], ro = G.ROAD_OUT[id];
      if (ro.path) {
        var P = G.ROAD_HOME, ts = G.ROAD_OUT[ro.tex];
        [[P[1], P[0]], [P[P.length - 2], P[P.length - 1]]].forEach(function (ab, k) {
          var dx = ab[1][0] - ab[0][0], dy = ab[1][1] - ab[0][1], dl = Math.sqrt(dx * dx + dy * dy); dx /= dl; dy /= dl;
          var ex = rd.ox + ab[1][0], ey = rd.oy + ab[1][1];
          if (inside(ex + dx * 80, ey + dy * 80)) return;
          roads.push({ id: id, end: k, ax: ex - dx * 40, ay: ey - dy * 40, bx: ex + dx * EXT, by: ey + dy * EXT, w: ro.w, tex: ro.tex, slice: ts.slice, band: ts.band });
        });
        continue;
      }
      var ya = rd.oy + ro.band[0], yb = rd.oy + ro.band[1], ym = (ya + yb) / 2;
      [-1, 1].forEach(function (side) {
        var ex = side < 0 ? rd.ox : rd.ox + rs.w;
        if (inside(ex + side * 60, ym)) return;   // đầu này nối sang khu khác
        roads.push({ id: id, side: side, ax: ex, ay: ym, bx: ex + side * EXT, by: ym, w: yb - ya, tex: id, slice: ro.slice, band: ro.band });
      });
    }
    function segD(x, y, r) {   // khoảng cách từ điểm tới đoạn đường (px)
      var vx = r.bx - r.ax, vy = r.by - r.ay, t = ((x - r.ax) * vx + (y - r.ay) * vy) / (vx * vx + vy * vy); t = Math.max(0, Math.min(1, t));
      var qx = r.ax + vx * t - x, qy = r.ay + vy * t - y; return Math.sqrt(qx * qx + qy * qy);
    }
    function onRoad(x, y, m) { for (var i = 0; i < roads.length; i++) if (segD(x, y, roads[i]) < roads[i].w / 2 + m) return true; return false; }
    // phố quanh các khu dựng 3D hẳn: một vùng phố chung, lô nhà theo lưới (khe giữa các lô là phố); kiểu nhà theo khu gần nhất
    var schoolStreet=G.schoolStreet(city);
    var blocks = [], zones = [], bseed = 1812, DT = [];
    function brnd() { bseed = (bseed * 16807) % 2147483647; return bseed / 2147483647; }
    for (id in WD) if (WD.hasOwnProperty(id) && G.SCENES[id] && G.downtownOn && G.downtownOn(id)) DT.push({ id: id, x0: WD[id].ox, y0: WD[id].oy, x1: WD[id].ox + G.SCENES[id].w, y1: WD[id].oy + G.SCENES[id].h, st: G.DOWNTOWN[id].style });
    if (DT.length) {
      var Z = G.DOWNTOWN_ZONE, PITCH = 560, zx0 = 1e9, zy0 = 1e9, zx1 = -1e9, zy1 = -1e9;
      DT.forEach(function (t) { zx0 = Math.min(zx0, t.x0 - Z); zy0 = Math.min(zy0, t.y0 - Z); zx1 = Math.max(zx1, t.x1 + Z); zy1 = Math.max(zy1, t.y1 + Z); });
      zones.push([zx0, zy0, zx1, zy1, DT[0].id]);
      var tileD = function (t, x, y) { return Math.max(t.x0 - x, x - t.x1, t.y0 - y, y - t.y1, 0); };
      for (var by = zy0 + PITCH / 2; by < zy1; by += PITCH) for (var bx = zx0 + PITCH / 2; bx < zx1; bx += PITCH) {
        var jx = bx + (brnd() - 0.5) * 50, jy = by + (brnd() - 0.5) * 50, pick = brnd(), w2 = brnd(), tn = brnd(), lt = brnd();
        var near = DT[0], ed = 1e9;
        DT.forEach(function (t) { var e = tileD(t, jx, jy); if (e < ed) { ed = e; near = t; } });
        for (var ri = 0; ri < R.length; ri++) ed = Math.min(ed, Math.max(R[ri][0] - jx, jx - R[ri][2], R[ri][1] - jy, jy - R[ri][3], 0));
        if (ed < 240 || onRoad(jx, jy, 240)) continue;   // chừa mép khu và đường lớn ra chân trời
        var kind, bw, sub = 0;
        if (near.st === 'suburb' && ed < C.walk) { kind = 's/building-type-' + 'abcdefghijklmnopqrsu'.charAt(Math.floor(pick * 20)); bw = 270 + w2 * 50; sub = 1; }
        else if (ed < 700) { kind = 'w/' + ['building-i', 'building-l', 'building-m', 'building-h', 'building-skyscraper-a', 'building-l', 'building-m', 'building-skyscraper-c'][Math.floor(pick * 8)]; bw = 380 + w2 * 40; }
        else if (ed < C.walk) { kind = 'w/building-skyscraper-' + 'abcde'.charAt(Math.floor(pick * 5)); bw = 360 + w2 * 60; }
        else { kind = 'w/low-detail-building-' + ['a', 'b', 'c', 'd', 'g', 'h', 'j', 'l', 'm', 'wide-a', 'wide-b'][Math.floor(pick * 11)]; bw = 380 + w2 * 60; }
        // mặt nhà: gần đường lớn ra chân trời thì quay ra đường, còn lại quay về phía khu gần nhất
        var face = -1, rb = null, rdd = 900;
        roads.forEach(function (r) { var dd = segD(jx, jy, r); if (dd < rdd) { rdd = dd; rb = r; } });
        if (rb) {
          var vx0 = rb.bx - rb.ax, vy0 = rb.by - rb.ay, tt = ((jx - rb.ax) * vx0 + (jy - rb.ay) * vy0) / (vx0 * vx0 + vy0 * vy0); tt = Math.max(0, Math.min(1, tt));
          var qx = rb.ax + vx0 * tt - jx, qy = rb.ay + vy0 * tt - jy; face = Math.abs(qx) > Math.abs(qy) ? (qx > 0 ? 1 : 3) : (qy > 0 ? 0 : 2);
        }
        if (face < 0) { var vx = (near.x0 + near.x1) / 2 - jx, vy = (near.y0 + near.y1) / 2 - jy; face = Math.abs(vx) > Math.abs(vy) ? (vx > 0 ? 1 : 3) : (vy > 0 ? 0 : 2); }
        var hw = bw / 2;
        if(schoolStreet && schoolStreet.reserved(jx,jy,hw+20))continue;
        blocks.push({ m: kind + '.glb', x: jx, y: jy, w: bw, face: face, tint: tn, lit: lt, sub: sub, r: [jx - hw, jy - hw, jx + hw, jy + hw] });
      }
    }
    function inZone(x, y) { for (var i = 0; i < zones.length; i++) { var z = zones[i]; if (x > z[0] && x < z[2] && y > z[1] && y < z[3]) return true; } return false; }
    for (var y = y0 - C.band; y < y1 + C.band; y += STEP) for (var x = x0 - C.band; x < x1 + C.band; x += STEP) {
      var px = x + (rnd() - 0.5) * STEP * 0.9, py = y + (rnd() - 0.5) * STEP * 0.9;
      if (inside(px, py) || onRoad(px, py, 110) || inZone(px, py)) continue;   // phố cao tầng: không có cây đồng cỏ
      var edge = Math.max(x0 - px, px - x1, y0 - py, py - y1, 0);   // càng xa thành phố càng thưa
      if (rnd() > (edge < 300 ? 0.5 : edge < C.walk ? 0.32 : 0.24)) continue;
      var k = K[Math.floor(rnd() * K.length)], sz = k[1] * (0.8 + rnd() * 0.45);
      if (Math.abs(edge - C.far) < 90) continue;   // chừa chỗ cho vòng cảnh xa
      var it = { img: k[0], x: px, y: py, s: sz, fold: k[2], r: sz * k[3] }, gk = Math.floor(px / C.cell) + ',' + Math.floor(py / C.cell);
      if(schoolStreet && schoolStreet.reserved(px,py,sz*.6))continue;
      items.push(it); (grid[gk] || (grid[gk] = [])).push(it);
    }
    // vòng cảnh xa: các tấm đứng nối nhau dọc đường bao cách mép thành phố C.far px, cao 5–9 đơn vị, dùng lại hình có lật, đổi cỡ
    var far = [], imgs = (G.FAR_IMG[city] || []).filter(hasImg);
    if (imgs.length) {
      var fx0 = x0 - C.far, fy0 = y0 - C.far, fw = x1 - x0 + 2 * C.far, fh = y1 - y0 + 2 * C.far, per = 2 * (fw + fh), n = Math.max(8, Math.round(per / 950)), fseed = 7;
      for (var q = 0; q < n; q++) {
        var t = (q + 0.5) / n * per, fxp, fyp;
        if (t < fw) { fxp = fx0 + t; fyp = fy0; }
        else if (t < fw + fh) { fxp = fx0 + fw; fyp = fy0 + t - fw; }
        else if (t < 2 * fw + fh) { fxp = fx0 + fw - (t - fw - fh); fyp = fy0 + fh; }
        else { fxp = fx0; fyp = fy0 + fh - (t - 2 * fw - fh); }
        fseed = (fseed * 16807) % 2147483647;
        if (onRoad(fxp, fyp, 650) || inZone(fxp, fyp)) continue;   // chừa khe núi cho đường đi qua; phố cao tầng thay cho núi
        far.push({ img: imgs[q % imgs.length], x: fxp, y: fyp, h: 520 + (fseed % 380), flip: (fseed >> 3) % 2 === 1 });
      }
    }
    blocks.forEach(function (bk) {   // nhà chặn đường (ô vuông): ghi vào mọi ô lưới mà chân nhà phủ tới
      for (var cy = Math.floor(bk.r[1] / C.cell); cy <= Math.floor(bk.r[3] / C.cell); cy++) for (var cx = Math.floor(bk.r[0] / C.cell); cx <= Math.floor(bk.r[2] / C.cell); cx++) (grid[cx + ',' + cy] || (grid[cx + ',' + cy] = [])).push(bk);
    });
    return (CT = { wd: WD, schoolStreet:schoolStreet, city: city, rects: R, x0: x0, y0: y0, x1: x1, y1: y1, items: items, grid: grid, far: far, roads: roads, blocks: blocks, zones: zones });
  };
  /* đồng cỏ: chặn khi quá mép đi được (tới vòng cảnh xa thì dừng) hoặc vướng gốc cây, bụi, đá */
  G.countryBlocked = function (gx, gy) {
    var C = G.country(); if (!C) return true;
    if(C.schoolStreet && C.schoolStreet.wet(gx,gy))return true;
    if(C.schoolStreet && C.schoolStreet.homes.some(function(h){
      return Math.abs(gx-h.x)<82 && gy<h.y && gy>h.y-205;
    }))return true;
    var lim = G.COUNTRY.walk, cs = G.COUNTRY.cell;
    if (gx < C.x0 - lim || gx > C.x1 + lim || gy < C.y0 - lim || gy > C.y1 + lim) return true;
    var cx = Math.floor(gx / cs), cy = Math.floor(gy / cs);
    for (var j = cy - 1; j <= cy + 1; j++) for (var i = cx - 1; i <= cx + 1; i++) {
      var L = C.grid[i + ',' + j]; if (!L) continue;
      for (var k = 0; k < L.length; k++) {
        var o = L[k];
        if (o.m) { if (gx > o.r[0] && gx < o.r[2] && gy > o.r[1] && gy < o.r[3] + 6) return true; continue; }   // nhà phố cao tầng
        var dx = gx - o.x, dy = (gy - o.y) * 2; if (dx * dx + dy * dy < o.r * o.r) return true;
      }
    }
    return false;
  };
  /* còn cách mép đi được bao nhiêu px (âm: đã quá mép) */
  G.countryEdge = function (gx, gy) {
    var C = G.country(), lim = G.COUNTRY.walk; if (!C) return 0;
    return Math.min(gx - (C.x0 - lim), C.x1 + lim - gx, gy - (C.y0 - lim), C.y1 + lim - gy);
  };
  /* đang ở đồng cỏ cách tờ bản đồ gần nhất bao nhiêu px; 0 = đang trong phố */
  G.countryOut = function (gx, gy) {
    var C = G.country(); if (!C) return 0;
    var best = 1e9;
    for (var i = 0; i < C.rects.length; i++) {
      var r = C.rects[i], dx = Math.max(r[0] - gx, 0, gx - r[2]), dy = Math.max(r[1] - gy, 0, gy - r[3]);
      best = Math.min(best, Math.sqrt(dx * dx + dy * dy));
    }
    return best;
  };
})();
