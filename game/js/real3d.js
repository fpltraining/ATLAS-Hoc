/* Thành phố 3D thật (bản thử, anh Han 17/12/2026: "muốn app như đang chơi GTA"): các khu Brightford dựng bằng mô hình 3D
   thay cho tấm giấy: nhà, cửa hàng, bệnh viện, trường, cây, hàng rào, đèn đường, biển, xe chạy (đường cong khu Nhà mình,
   đường thẳng Phố mua sắm có đèn giao thông); camera thấp sau lưng.
   Người (mình, người dân, người đi đường): nhân vật anime VRoid (anh Han 18/12/2026), xem phần "người VRoid" bên dưới.
   Bật / tắt ở Sảnh → Cài đặt (G.real3dOn, lưu trong máy). Tắt thì app như cũ.
   Mô hình: Kenney (CC0) City Kit Suburban (s/), City Kit Commercial (m/), City Kit Roads (r/), Car Kit (c/),
   Animated Characters Protagonists (p/), ở game/assets3d/. Nhà phố thương mại tô màu riêng từng cửa hàng (tint).
   Nạp bằng GLTFLoader (vendor/GLTFLoader.min.js, three.js r128). world3d.js gọi các hàm G.R3.* khi dựng và mỗi khung.
   Vật chưa có mô hình (bến xe buýt, xe bánh, ghế, thùng rác, đá, chợ, sân bay, đèn giao thông) vẫn là tấm giấy. */
var G = window.G || (window.G = {});

(function () {
  var R3 = G.R3 = {}, A = null, loader = null, CACHE = {};
  var BASE = 'assets3d/';
  var HOUSES = [], CHARS = [], WALK = [], CARS = [], TREES = [], T = 0;
  /* người 3D: nhân vật VRoid (người Kenney anh Han chê 17/12/2026 đã bỏ). Kai, Tiểu Long vẫn là tấm giấy vẽ tay đi theo */
  var PEOPLE3D = true;
  /* Hình đẹp (bản thử, anh Han 29/12/2026: "nhìn thật hơn"): ánh sáng kiểu phim (ACES) và kính cửa sổ phản trời thật.
     Bật bằng ?dep=1 (tắt ?dep=0), nhớ theo máy (localStorage cl-dep). Không thêm lưới, không thêm đèn: chỉ thêm vài phép tính trong shader. */
  var HQ = (function () {
    try { var q = /[?&]dep=([01])/.exec(location.search); if (q) localStorage.setItem('cl-dep', q[1]); return localStorage.getItem('cl-dep') === '1'; } catch (e) { return false; }
  })();
  R3.hq = function () { return HQ; };
  R3.people = function () { return PEOPLE3D && !VR.fail; };
  // các khu dựng 3D: 5 khu Brightford và 3 khu Trường Lạc trấn (anh Han 18/12/2026: tiếng Trung cơ chế, hình ảnh như tiếng Anh)
  var KHU = { home_en: 1, river_en: 1, city_en: 1, street_en: 1, campus_en: 1, oldtown_zh: 1, center_zh: 1, newtown_zh: 1 };
  R3.on = function (d) { return !!(G.real3dOn && G.real3dOn() && window.THREE && THREE.GLTFLoader && (!d || KHU[d.id])); };
  function url(p) { return (G.assetBase ? G.assetBase() : '') + BASE + p + '?v=' + (G.APP_VER || '1'); }

  /* ---------- nạp mô hình ---------- */
  var MAT = {};
  function lambert(m, own, skin) {   // vật liệu Lambert (nhẹ cho iPad) giữ màu và hình của mô hình
    var key = m.uuid + (skin ? 's' : '');
    if (!own && MAT[key]) return MAT[key];
    // tự sáng một phần như tấm giấy (world3d.js carCard): bóng đổ nhẹ, màu không xỉn xám; bảng màu đã chỉnh sang tông giấy kem (tools/art/grade3d.py)
    // alphaTest, side giữ theo mô hình: song cửa chạm trổ của nhà Trung Hoa (assets3d/zh) là ảnh cắt, mái đua có mặt một lớp
    // lá cây, hoa xuất từ Blender dạng BLEND (trong suốt, không ngưỡng cắt): cắt theo ảnh, không thì thành ô vuông đen
    var n = new THREE.MeshLambertMaterial({ map: m.map || null, color: m.color ? m.color.clone() : 0xffffff, skinning: !!skin, side: m.side === THREE.DoubleSide ? THREE.DoubleSide : THREE.FrontSide,
      alphaTest: m.alphaTest || (m.transparent && m.map ? 0.5 : 0), emissive: skin ? 0x000000 : 0x3e3a35, emissiveMap: skin ? null : m.map || null, vertexColors: !!m.vertexColors });
    n.userData.blend = !!m.transparent;   // mô hình đánh dấu trong suốt (glTF BLEND): house() dùng cho vách kính
    aoEmissive(n);
    if (!own) MAT[key] = n;
    return n;
  }
  /* bóng mềm nướng bằng Blender (tools/art/bake-ao.py) nằm ở màu đỉnh: nhân cả phần tự sáng để kẽ cửa sổ, chân tường tối dần */
  /* + vữa tường ảnh thật (Poly Haven grey_plaster_02, CC0, assets3d/g/wall.jpg, ảnh xám quanh 0,5): chiếu ba phía theo toạ độ thế giới
     (không cần UV), nhân nhẹ vào màu nhà cho mặt tường, mái có vệt loang, sần như thật thay vì trơn nhựa */
  var WALLT = null;
  function wallTex() {
    if (!WALLT) { WALLT = new THREE.TextureLoader().load(url('g/wall.jpg')); WALLT.wrapS = WALLT.wrapT = THREE.RepeatWrapping; WALLT.anisotropy = 4; }
    return WALLT;
  }
  var SKYR = null;
  function skyTex() {   // ảnh trời trưa (Poly Haven, cắt nửa trên như trời vòm world3d.js) để kính phản chiếu
    if (!SKYR) { SKYR = new THREE.TextureLoader().load(url('sky/day.jpg')); SKYR.encoding = THREE.sRGBEncoding; }
    return SKYR;
  }
  /* kính: điểm ảnh bảng màu xanh ngọc / xanh trời (cửa sổ, cửa kính) phản chiếu trời theo góc nhìn, nhìn xiên càng bóng (Fresnel);
     độ sáng phản chiếu theo ánh trời lúc đó (vIndirectFront) nên chiều tối, ban đêm tự tối đi */
  var GLASS_FRAG = 'vec3 gC = diffuseColor.rgb;\nfloat gMx = max(gC.r, max(gC.g, gC.b)), gMn = min(gC.r, min(gC.g, gC.b));\n' +
    'float gSat = (gMx - gMn) / max(gMx, 0.001);\n' +
    'float gGl = smoothstep(0.02, 0.09, gC.b - gC.r) * smoothstep(0.12, 0.3, gSat) * step(gC.r, 0.75);\n' +
    'if (gGl > 0.0) {\n' +
    '  vec3 gV = normalize(vWP - cameraPosition), gN = normalize(vWN), gR = reflect(gV, gN);\n' +
    '  float gF = 0.3 + 0.6 * pow(1.0 - clamp(dot(-gV, gN), 0.0, 1.0), 3.0);\n' +
    '  float gTh = acos(clamp(gR.y, -1.0, 1.0));\n' +
    '  vec2 gUv = vec2(atan(gR.z, -gR.x) / 6.2832 + 0.5, clamp(1.0 - gTh / 1.759, 0.02, 0.98));\n' +
    '  float gDay = clamp(dot(vIndirectFront, vec3(0.333)) * 1.6, 0.05, 1.2);\n' +
    '  vec3 gSky = texture2D(skyTex, gUv).rgb * gDay * 0.8;\n' +
    '  vec3 gIn = vec3(0.07, 0.10, 0.12) * gDay + diffuseColor.rgb * 0.12;\n' +   // kính thật: trong nhà tối, phản trời theo góc
    '  outgoingLight = mix(outgoingLight, gIn + gSky * gF, gGl);\n' +
    '}\n';
  function aoEmissive(n) {
    if (!n.vertexColors) return;
    n.onBeforeCompile = function (sh) {
      sh.uniforms.wallTex = { value: wallTex() };
      if (HQ) {
        sh.uniforms.skyTex = { value: skyTex() };
        sh.fragmentShader = 'uniform sampler2D skyTex;\n' + sh.fragmentShader.replace('#include <envmap_fragment>', GLASS_FRAG + '#include <envmap_fragment>');
      }
      sh.vertexShader = 'varying vec3 vWP;\nvarying vec3 vWN;\n' + sh.vertexShader.replace('#include <worldpos_vertex>',
        '#include <worldpos_vertex>\nvWP = (modelMatrix * vec4(transformed, 1.0)).xyz;\nvWN = normalize(mat3(modelMatrix) * objectNormal);');
      sh.fragmentShader = 'uniform sampler2D wallTex;\nvarying vec3 vWP;\nvarying vec3 vWN;\n' + sh.fragmentShader
        .replace('#include <color_fragment>', '#include <color_fragment>\nvec3 wn = abs(vWN) + 0.001;\n' +
          'float wd = (texture2D(wallTex, vWP.zy * 0.42).r * wn.x + texture2D(wallTex, vWP.xy * 0.42).r * wn.z + texture2D(wallTex, vWP.xz * 0.42).r * wn.y) / (wn.x + wn.y + wn.z);\n' +
          'wd = mix(1.0, wd * 2.0, 0.42);\ndiffuseColor.rgb *= wd;')
        .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n#if defined( USE_COLOR ) || defined( USE_COLOR_ALPHA )\ntotalEmissiveRadiance *= vColor.rgb * wd;\n#endif');
    };
    n.customProgramCacheKey = function () { return HQ ? 'cl-ao-wall-hq' : 'cl-ao-wall'; };
  }
  function prep(o, own, tint) {
    o.traverse(function (m) {
      if (!m.isMesh) return;
      m.castShadow = true; m.receiveShadow = true;
      m.material = Array.isArray(m.material) ? m.material.map(function (x) { return lambert(x, own, m.isSkinnedMesh); }) : lambert(m.material, own, m.isSkinnedMesh);
      if (tint) (Array.isArray(m.material) ? m.material : [m.material]).forEach(function (x) { x.color.multiply(new THREE.Color(tint)); x.emissive.multiply(new THREE.Color(tint)); });
    });
    return o;
  }
  /* mô hình tĩnh: nạp một lần, mỗi chỗ dùng một bản sao */
  function glb(name, cb) {
    var c = CACHE[name];
    if (c && c.gltf) { cb(c.gltf.scene.clone(true)); return; }
    if (c) { c.q.push(cb); return; }
    c = CACHE[name] = { q: [cb] };
    loader.load(url(name), function (g) { c.gltf = g; var q = c.q; c.q = []; q.forEach(function (f) { f(g.scene.clone(true)); }); },
      null, function (e) { if (window.console) console.warn('Mô hình 3D lỗi', name, e); });
  }
  /* bản giảm lưới làm bằng Unreal Engine 5.9 (anh Han 29/12/2026; tools/art/lod-pack.mjs → assets3d/<thư mục>/lod/<tên>_1.glb, _2.glb, danh sách lod.json):
     chỉ có lưới, dùng lại vật liệu của bản gốc. Nhà ở xa camera tự đổi sang bản nhẹ (THREE.LOD; khu phố gộp: lodCells) */
  var LODL = null, LODQ = [];
  function lodList(cb) {
    if (LODL) { cb(LODL); return; }
    LODQ.push(cb); if (LODQ.length > 1) return;
    var fl = new THREE.FileLoader(); fl.setResponseType('json');
    fl.load(url('lod.json'), function (j) { LODL = j || {}; var q = LODQ; LODQ = []; q.forEach(function (f) { f(LODL); }); },
      null, function () { LODL = {}; var q = LODQ; LODQ = []; q.forEach(function (f) { f(LODL); }); });
  }
  function lodGeo(m, lv, cb) {   // các lưới của bản LOD theo đúng thứ tự phần lưới của bản gốc
    glb(m.replace(/([^\/]+)\.glb$/, 'lod/$1_' + lv + '.glb'), function (o) {
      var gs = []; o.traverse(function (q) { if (q.isMesh) gs.push(q.geometry); }); cb(gs);
    });
  }
  var LOD_D = { 1: 17, 2: 30 };   // khoảng cách camera (đơn vị 3D) bắt đầu dùng LOD1, LOD2
  function lodWrap(m, o) {
    lodList(function (L) {
      var lv = L[m]; if (!lv || !lv.length) return;
      var base = []; o.traverse(function (q) { if (q.isMesh && !q.isSkinnedMesh) base.push(q); });
      var got = {}, left = lv.length;
      lv.forEach(function (n) { lodGeo(m, n, function (gs) { got[n] = gs; if (--left === 0) wrap(); }); });
      function wrap() {
        base.forEach(function (q, i) {
          var P = q.parent; if (!P) return;
          var lod = new THREE.LOD(); lod.position.copy(q.position); lod.quaternion.copy(q.quaternion); lod.scale.copy(q.scale);
          q.position.set(0, 0, 0); q.quaternion.set(0, 0, 0, 1); q.scale.set(1, 1, 1);
          P.remove(q); lod.addLevel(q, 0);
          lv.forEach(function (n) {
            var g = got[n] && got[n][i]; if (!g) return;
            var k = new THREE.Mesh(g, q.material); k.castShadow = q.castShadow; k.receiveShadow = q.receiveShadow;
            lod.addLevel(k, LOD_D[n] || 20 * n);
          });
          P.add(lod); lod.updateMatrixWorld(true);
        });
      }
    });
  }
  R3._lod = function () { return LODL; };
  /* đặt mô hình vừa khung: cao h hoặc rộng w (đơn vị 3D), chân chạm đất, tâm ở (0, 0); front: mặt trước đặt ở z = 0 */
  function fit(o, opt) {
    var b = new THREE.Box3().setFromObject(o), sz = b.getSize(new THREE.Vector3());
    var k = opt.h ? opt.h / sz.y : opt.wx ? opt.wx / sz.x : opt.w / Math.max(sz.x, sz.z);
    o.scale.multiplyScalar(k);
    b.setFromObject(o); var c = b.getCenter(new THREE.Vector3());
    o.position.x -= c.x; o.position.z -= c.z; o.position.y -= b.min.y;
    if (opt.front) o.position.z -= (b.max.z - b.min.z) / 2;
    return o;
  }
  function holder(gx, gy, ry) {
    var h = new THREE.Group(); h.position.set(gx * A.U, 0, gy * A.U); h.rotation.y = ry || 0; A.SC.add(h); return h;
  }
  function pickable(o, pk) { o.traverse(function (m) { if (m.isMesh) { m.userData.pick = pk; A.PICK.push(m); } }); }

  /* ---------- dựng khu ---------- */
  R3.init = function (api) {
    A = api; LANE=[];metro=null; garage={}; lot=null; sight.value=new THREE.Vector4();
    loader = new THREE.GLTFLoader();
    A.R.toneMapping = HQ ? THREE.ACESFilmicToneMapping : THREE.NoToneMapping;
    if (HQ) A.R.toneMappingExposure = 1.25;
    if (PEOPLE3D) ['c', 'a', 'b'].forEach(function (m) { vrmBase(m, function () {}); });   // tải sẵn 3 mẫu người
    ((G.PEOPLE && G.PEOPLE.home_en) || []).forEach(function (o) {
      var f = OFF[o.npc]; if (!f || o.r3moved) return;
      o.x += f[0]; o.y += f[1]; o.r3moved = 1;
    });
  };
  /* nhà: "Nhà của bạn", quán cà phê, bệnh viện, trường; hai nhà hàng xóm ở khu Nhà mình (chỉ để ngắm, có chặn đường: G.SCENES.home_en.deco).
     Chợ (sạp mở), sân bay (đang xây), bến xe vẫn là tấm giấy vẽ tay. w: bề ngang mặt tiền (đơn vị 3D), k: so với cỡ tấm giấy b.s */
  var BLD = {
    home: { m: 's/building-type-k.glb', w: 3.1 },
    cafe: { m: 'm/building-e.glb', k: 1, tint: 0xf0b98a, parasol: 1 },
    hospital: { m: 'm/building-n.glb', k: 1, tint: 0xd8f0e4, park: 'c/ambulance.glb' },
    school: { m: 'm/building-j.glb', k: 0.95, tint: 0xf0d394 },
    // khu dựng 3D hẳn (dt): chợ là nhà phố có mái hiên, sân bay đang xây là khối nhà rộng
    busstop: { m: 'zh/busstop.glb', k: 0.8, glass: 0.6 },   // bến xe buýt, trạm xe đưa đón: mái che có vách lưới (cùng mô hình bến xe Khu mới)
    shuttle: { m: 'zh/busstop.glb', k: 1.05, glass: 0.6, tint: 0xf6dc8a },
    market: { m: 'w/building-c.glb', k: 1, tint: 0xf2c58a, dt: 1 },
    airport: { m: 'w/low-detail-building-wide-b.glb', k: 1.15, tint: 0xdfe6ea, dt: 1 }
  };
  /* Trường Lạc trấn: nhà hiện đại (ngân hàng, cửa hàng tiện lợi, ga tàu điện ngầm, ga tàu cao tốc) là nhà phố Kenney tô màu;
     nhà mái cong phố cổ (anh Han 29/12/2026: nguồn miễn phí trước) là mô hình CC-BY trong kho Objaverse (assets3d/zh/, ghi nguồn ở vendor/CREDITS.md);
     ry: xoay để cửa chính quay ra đường (+z). Bến xe buýt Khu mới cũng là mô hình Objaverse */
  var BLD_ZH = {
    home: { m: 'zh/home.glb', k: 0.95 },
    teahouse: { m: 'zh/teahouse.glb', k: 0.95, ry: Math.PI / 2 },
    market: { m: 'zh/market.glb', k: 1 },
    clinic: { m: 'zh/clinic.glb', k: 0.95, ry: -Math.PI / 2 },
    school: { m: 'zh/school.glb', k: 1.25 },
    pagoda: { m: 'zh/pagoda.glb', k: 0.85 },
    busstop: { m: 'zh/busstop.glb', k: 0.8, glass: 0.6 },   // vách lưới đen đục lỗ: nhìn xuyên được như kính
    bank: { m: 'm/building-g.glb', k: 0.95, tint: 0xf0d8a0 },
    store: { m: 'm/building-d.glb', k: 0.95, tint: 0xf4cf86 },
    metro: { m: 'm/building-f.glb', k: 0.95, tint: 0xf0c890 },
    station: { m: 'm/building-n.glb', k: 1.15, tint: 0xdfe8ee }
  };
  var schoolGates = [];
  function campusPortal(d,b) {
    var entry=holder(d.ox+b.x,d.oy+b.y,0), cube=new THREE.BoxGeometry(1,1,1), materials={};
    function part(root,x,y,z,w,h,depth,color) {
      var mat=materials[color] || (materials[color]=new THREE.MeshStandardMaterial({color:color,roughness:.63}));
      var o=new THREE.Mesh(cube,mat); o.position.set(x,y,z);o.scale.set(w,h,depth);
      o.castShadow=o.receiveShadow=true;root.add(o);
    }
    var stone=0xe1cba4, iron=0x183438, brass=0xdaa757;
    part(entry,0,1.17,.082,2.1,2.34,.11,0x17232b);
    part(entry,0,2.29,.29,2.96,.26,.68,stone);
    part(entry,0,2.47,.31,3.11,.1,.77,iron);
    part(entry,0,2.38,.31,3.12,.043,.78,brass);
    part(entry,0,.016,.4,3.03,.032,.87,0xa18c76);
    [-1,1].forEach(function(side) {
      var leaf=new THREE.Group();entry.add(leaf);
      leaf.position.x=side*.525;
      schoolGates.push({root:entry,leaf:leaf,side:side});
      part(entry,side*1.22,1.1,.26,.29,2.2,.45,stone);
      part(entry,side*1.22,.16,.28,.41,.32,.51,iron);
      part(entry,side*1.22,2.02,.28,.4,.17,.51,brass);
      part(leaf,0,1.08,.169,1.05,2.16,.048,iron);
      part(leaf,0,1.21,.202,.93,1.72,.03,0x476066);
      part(leaf,0,1.8,.224,1,.043,.035,iron);
      part(leaf,-side*.38,1,.262,.033,.56,.052,brass);
    });
  }
  // Shared box batches keep window bays and coach trim to one draw per material.
  function parts(root) {
    var rows=[];
    function add(x,y,z,w,h,d,color,yaw){rows.push([x,y,z,w,h,d,color,yaw]);}
    add.finish=function(){
      var T=THREE, m=new T.InstancedMesh(new T.BoxGeometry(1,1,1),new T.MeshStandardMaterial({roughness:.56,metalness:.12}),rows.length), obj=new T.Object3D();
      rows.forEach(function(v,i){
        obj.rotation.y=v[7]||0;obj.position.set(v[0],v[1],v[2]);obj.scale.set(v[3],v[4],v[5]);obj.updateMatrix();
        m.setMatrixAt(i,obj.matrix);m.setColorAt(i,new T.Color(v[6]));
      });
      m.frustumCulled=false;m.castShadow=m.receiveShadow=true;root.add(m);return m;
    };
    return add;
  }
  var coach;
  R3.coach=function(){
    if(coach)return coach;
    var T=THREE,g=new T.Group(),p=parts(g),gold=0xe99a16,black=0x17202a,glass=0x244459,rim=0xb9c2cb,tires=[];
    p(0,.58,0,1.38,.72,3.72,gold);
    p(0,1.19,-.22,1.355,.61,3.25,black);
    p(0,1.55,-.22,1.395,.15,3.34,gold);
    p(0,1.64,-.22,1.26,.05,3.16,0xffdf98);
    p(0,1.19,1.416,1.24,.53,.05,glass);p(0,1.2,1.45,.032,.59,.025,black);
    p(0,.75,1.665,1.33,.3,.51,gold);
    p(0,.57,1.92,.64,.37,.06,black);
    for(var j=0;j<5;j++)p(0,.435+j*.065,1.956,.56,.016,.015,rim);
    [-1,1].forEach(function(s){
      p(0,.31,s*1.91,1.45,.15,.11,black);
      p(s*.5,.65,1.925,.23,.13,.02,0xfff4c7);
      p(s*.49,.69,-1.87,.16,.22,.04,0xaa211d);
      p(s*.318,1.19,-1.85,.56,.45,.03,glass);
      p(s*.74,1.13,1.36,.22,.04,.045,black);p(s*.83,1.19,1.36,.065,.22,.105,black);
      p(s*.698,.78,0,.024,.064,3.7,black);p(s*.698,.38,0,.024,.035,3.7,black);
      for(var i=0;i<6;i++){
        var z=-1.56+i*.536;
        p(s*.68,1.2,z,.026,.46,.475,glass);p(s*.7,1.29,z,.018,.022,.48,rim);
        p(s*.69,1.19,z-.255,.03,.59,.037,gold);
      }
      [-1.17,1.19].forEach(function(z){
        var wheel=new T.Group();wheel.position.set(s*.664,.295,z);g.add(wheel);tires.push(wheel);
        function disc(r,h,c,x){
          var o=new T.Mesh(new T.CylinderGeometry(r,r,h,28),new T.MeshStandardMaterial({color:c,roughness:.63}));
          o.rotation.z=Math.PI/2;o.position.x=x*s;wheel.add(o);
        }
        disc(.29,.19,0x11161c,0);disc(.17,.023,rim,.098);disc(.083,.026,black,.116);
        for(var k=0;k<6;k++){
          var bolt=new T.Mesh(new T.SphereGeometry(.018,6,4),new T.MeshLambertMaterial({color:black}));
          bolt.position.set(s*.114,.125*Math.cos(k*Math.PI/3),.125*Math.sin(k*Math.PI/3));wheel.add(bolt);
        }
      });
    });
    p(.705,.598,.56,.025,.71,.56,black);p(.72,.62,.56,.016,.56,.49,glass);p(.734,.61,.56,.02,.62,.023,black);
    p(0,.335,1.977,.32,.088,.02,0xffdf9b);
    p(0,1.688,-.69,.86,.086,.89,rim);p.finish();
    coach={g:g,roll:function(ds){tires.forEach(function(w){w.rotation.x+=ds/.29;});}};
    return coach;
  };
  function academy(d,b){
    var zh=d.s.city==='zh',u=A.U,g=holder(d.ox+b.x,d.oy+b.y,0),p=parts(g);
    // Five floors, each twice the reference footprint of the previous square model.
    var ref=zh?6.375:7.65,w=ref*1.7,dep=2*ref*ref/w,step=2.48,top=step*5;
    var stone=zh?0xf1dfbf:0xe6d4b5,trim=zh?0xa33b29:0x935c43,roof=zh?0x244942:0x253e4d,metal=0xc49a61;
    p(0,top/2,-dep/2,w,top,dep,stone);
    for(var f=0;f<5;f++){
      var y=f*step;
      p(0,y+.11,-dep/2,w+.15,.22,dep+.14,trim);
      p(0,y+step-.08,-dep/2,w+.31,.15,dep+.32,roof);
      [-1,1].forEach(function(s){
        for(var j=-4;j<=4;j++){
          if(f===0&&Math.abs(j)<=1&&s===1)continue;
          var x=j*w/9,z=s===1?0:-dep;
          p(x,y+1.34,z+s*.035,w/11,1.74,.1,trim);
          p(x,y+1.34,z+s*.09,w/12.6,1.55,.045,(f+j)%3===0?0x47637a:0x274457);
          p(x,y+1.34,z+s*.121,.043,1.59,.038,metal);
          p(x,y+1.73,z+s*.127,w/12.6,.045,.044,stone);
          p(x,y+.46,z+s*.12,w/10.8,.11,.3,stone);
        }
        for(var i=0;i<6;i++){
          var side=s*w/2,mid=-dep*(i+.5)/6;
          p(side,y+1.32,mid,.13,1.7,dep/8,roof);p(side+s*.07,y+1.31,mid,.04,1.54,dep/9,0x405b67);
          p(side+s*.11,y+1.32,mid,.042,1.59,.045,metal);
        }
        p(s*(w/2-.09),y+step/2,.095,.26,step,.32,trim);
      });
    }
    [-1,1].forEach(function(s){
      p(s*1.94,top/2,.21,.38,top,.48,trim);
      p(s*1.94,top/2,.47,.1,top,.05,metal);
      p(s*1.94,top+.13,.24,.61,.42,.71,stone);
    });
    p(0,top+.16,-dep/2,w+.65,.32,dep+.62,roof);
    p(0,top+.42,-dep/2,w+.22,.22,dep+.26,trim);
    p(0,top+.74,-dep/2,w*.55,.55,dep*.6,roof);
    p(0,3.36,.24,3.52,1.49,.34,roof);
    [-1,1].forEach(function(s){p(s*.34,3.36,.45,.17,.96,.1,metal);p(s*1.19,3.36,.45,.94,.055,.09,metal);});
    p(0,3.36,.45,.62,.15,.1,metal);
    var mesh=p.finish(),x=g.position.x,z=g.position.z;
    pickable(mesh,{kind:'b',id:d.id,x:b.x,y:b.y+18});
    HOUSES.push({h:g,x:x,z:z,w:w,mats:[mesh.material],bb:[x-w/2,z-dep,x+w/2,z]});
    (d.s.r3box||(d.s.r3box=[])).push([b.x-w/(2*u),b.y-dep/u,b.x+w/(2*u),b.y-4]);
    campusPortal(d,b);A.plate(b.name,d.ox+b.x,d.oy+b.y+26,{a:1});
  }
  R3.building = function (d, b) {
    if(b.id==='school'){academy(d,b);return true;}
    if(b.venue){
      house(d,b.x,b.y,b.venue==='shop'?'h/general-store.glb':'h/house-troyes.glb',2.32,{kind:'b',id:d.id,x:b.x,y:b.y+18});
      A.plate(b.name,d.ox+b.x,d.oy+b.y+24,{a:1});return true;
    }
    var wing = b.id === 'facultyA' || b.id === 'facultyB';
    var B = (d.s.city === 'zh' ? BLD_ZH : BLD)[wing ? 'school' : b.id]; if (!B || (B.dt && !G.downtownOn(d.id))) B={m:'h/general-store.glb',k:.85};
    var w = B.w || (b.s || 260) * A.U * B.k;
    var front = HQ && wing ? (b.id === 'facultyA' ? 'h/corner-york.glb' : 'h/corner-mons.glb') : HQ && d.id === 'home_en' && b.id === 'home' ? 'h/townhouse-nyc.glb' : B.m;
    house(d, b.x, b.y, front, wing ? 6.4 : front !== B.m ? 3.8 : w, { kind: 'b', id: d.id, x: b.x, y: b.y + 18 }, front === B.m ? B.tint : null, B.ry, B.glass);
    if (wing) campusPortal(d,b);
    A.plate(b.name, d.ox + b.x, d.oy + b.y + 26, { a: 1 });
    if (B.parasol) [-0.32, 0.32].forEach(function (f) {   // bàn ô trước quán
      var h = holder(d.ox + b.x + f * w / A.U, d.oy + b.y + 70, 0);
      glb('m/detail-parasol-a.glb', function (o) { prep(o); fit(o, { h: 1.15 }); h.add(o); });
    });
    if (B.park) {   // xe cứu thương đỗ bên hông bệnh viện
      var ph = holder(d.ox + b.x + w / A.U * 0.62, d.oy + b.y + 10, Math.PI);
      glb(B.park, function (o) { prep(o); fit(o, { w: 1.7 }); ph.add(o); });
    }
    return true;
  };
  function house(d, x, y, m, w, pk, tint, ry, glass) {
    var h = holder(d.ox + x, d.oy + y, 0), e = { h: h, x: (d.ox + x) * A.U, z: (d.oy + y) * A.U, w: w, mats: [] };
    glb(m, function (o) {
      if (ry) { var g = new THREE.Group(); o.rotation.y = ry; g.add(o); o = g; }   // mô hình cửa chính quay hướng khác: xoay trước khi đo cỡ
      prep(o, true, tint); fit(o, { wx: w, front: true }); h.add(o);
      // chân nhà thật của mô hình thành ô chặn đường (engine.js blockedIn đọc scene.r3box khi bật bản 3D thật)
      h.updateMatrixWorld(true); var bb = new THREE.Box3().setFromObject(o), s = d.s;
      (s.r3box || (s.r3box = [])).push([bb.min.x / A.U - d.ox + 6, bb.min.z / A.U - d.oy + 6, bb.max.x / A.U - d.ox - 6, bb.max.z / A.U - d.oy - 4]);
      e.bb = [bb.min.x, bb.min.z, bb.max.x, bb.max.z];   // chân nhà thật (nhà sâu, mái đua): dùng khi xét nhà che giữa camera và mình
      o.traverse(function (q) {
        if (!q.isMesh) return;
        if (glass && (q.material.alphaTest || q.material.userData.blend)) { q.material.transparent = true; q.material.opacity = glass; q.material.alphaTest = 0.02; q.material.depthWrite = false; return; }   // không mờ theo camera (giữ trong suốt)
        e.mats.push(q.material);
      });
      if (pk) pickable(o, pk);
      lodWrap(m, o);
    });
    HOUSES.push(e);
    return e;
  }
  R3.deco = function (d) {
    (d.s.deco || []).forEach(function (q) {
      var side = HQ && d.id === 'home_en' ? (q.y < 500 ? 'h/house-troyes.glb' : 'h/brick-dark.glb') : q.m;
      house(d, q.x, q.y, side, q.w * A.U, null);
    });
  };
  /* cây, hàng rào: có mô hình thì thay tấm giấy. Đèn đường, biển gỗ, bụi hoa giữ tấm giấy vẽ tay (anh Han 17/12/2026: hợp màu tranh hơn) */
  /* cây Trường Lạc trấn (anh Han 29/12/2026): liễu, trúc, mai là mô hình CC BY 4.0 trong kho Objaverse (assets3d/zh/, ghi nguồn ở vendor/CREDITS.md);
     h: cao theo cỡ tấm giấy, tint: nhuộm (hoa mai hồng), sway: độ đung đưa; mỗi cây xoay một hướng cho đỡ giống nhau */
  var TREE_ZH = {
    pc_zh_willow: { m: 'zh/willow.glb', h: 1.05, sway: 0.6 },
    pc_zh_bamboo: { m: 'zh/bamboo.glb', h: 1.15, sway: 0.9 },
    pc_zh_plum: { m: 'zh/plum.glb', h: 0.95, sway: 0.5, tint: 0xf4b0c0 }
  };
  /* vật làm cảnh còn lại (anh Han 30/12/2026: "bỏ nốt các tấm giấy"): mô hình CC BY trong kho Objaverse (assets3d/p/, giảm lưới bằng Blender,
     ghi nguồn ở vendor/CREDITS.md), đồ Kenney (CC0). Cỡ là cỡ thật (đơn vị 3D, người cao 1,6 m = 1,22): h cao, w rộng nhất, wx bề ngang.
     ry xoay chỗ đặt, rq xoay mô hình trước khi đo cỡ, tint nhuộm, y nâng / hạ; bikes: số xe đạp đỗ; red: thay đèn hộp bằng đèn lồng đỏ; stools: ghế đẩu quanh bàn cờ; light: sáng khi tối */
  var PAPER3 = {
    basketball_hoop: { f: 'p/hoop.glb', h: 2.9, ry: Math.PI / 2 },
    bike_rack: { f: 'p/rack.glb', h: 0.62, bikes: 2 },
    zh_bikes: { bikes: 3 },
    school_gate: { f: 'p/gate_school.glb', wx: 4.6, tint: 0xead2a2 },
    zh_well: { f: 'p/well.glb', h: 1.75 },
    zh_boat: { f: 'pi/boat-row-small.glb', wa: 2.1, y: -0.06, tint: 0xc9a27a },
    zh_lantern_post: { f: 'p/lanternpost.glb', h: 2.3, red: 1, light: 2.0 },
    lamp: { f: 'f/lantern.glb', h: 2.4, light: 2.2 },
    zh_foodcart: { f: 'p/foodcart.glb', h: 1.6 },
    zh_gate: { f: 'p/paifang.glb', ps: 1, own: 1, rq: Math.PI / 2 },   // bề ngang mô hình nằm theo trục z: xoay trước khi đo cỡ
    zh_chess: { f: 'p/chess.glb', w: 0.72, stools: 1 },
    zh_lion: { f: 'p/lion.glb', h: 1.25 }
  };
  var BIKE_TINT = [0xf2c14e, 0xf08c4a, 0xe86a5a];
  function paper3(d, p) {
    var M = PAPER3[(/pc_([a-z_]+)\.png/.exec(p.img) || [])[1]]; if (!M) return false;
    var gx = d.ox + p.x, gy = d.oy + p.y, h = holder(gx, gy, M.ry || 0);
    if (M.f) glb(M.f, function (q) {
      var red = null;
      if (M.rq) { var gq = new THREE.Group(); q.rotation.y = M.rq; gq.add(q); q = gq; }
      if (M.red) q.traverse(function (m) { if (m.isMesh && !red && /^lantern$/i.test(m.material.name || '')) red = m; });   // đèn hộp của cột: đổi sang đèn lồng đỏ
      prep(q, M.own || M.tint, M.tint);
      fit(q, M.h ? { h: M.h } : M.wx ? { wx: M.ps ? p.s * A.U : M.wx } : M.ps ? { wx: p.s * A.U } : { w: M.wa || M.w });
      if (M.y) q.position.y += M.y;
      h.add(q);
      if (red) {
        h.updateMatrixWorld(true); var rb = new THREE.Box3().setFromObject(red); red.visible = false;
        glb('p/lantern.glb', function (l) { prep(l); fit(l, { h: (rb.max.y - rb.min.y) * 1.9 }); var lb = new THREE.Box3().setFromObject(l); l.position.set((rb.min.x + rb.max.x) / 2 - h.position.x, rb.max.y - lb.max.y + 0.05, (rb.min.z + rb.max.z) / 2 - h.position.z); h.add(l); });
      }
    });
    if (M.light) A.lamp(gx * A.U, M.light, gy * A.U, d);
    if (M.bikes) for (var i = 0; i < M.bikes; i++) (function (i) {   // xe đạp đỗ cạnh nhau, đầu xe quay ra đường (mô hình tĩnh, không xương)
      var off = (i - (M.bikes - 1) / 2) * 0.55;
      glb('p/bike.glb', function (b) { prep(b, BIKE_TINT[i % 3], BIKE_TINT[i % 3]); fit(b, { w: 1.4 }); b.position.x += off; b.position.z += M.f ? 0.25 : 0; h.add(b); });
    })(i);
    if (M.stools) [[-0.62, 0], [0.62, 0]].forEach(function (o) {   // hai ghế đẩu hai bên bàn cờ
      glb('f/stall-stool.glb', function (t) { prep(t); fit(t, { h: 0.36 }); t.position.x += o[0]; t.position.z += o[1]; h.add(t); });
    });
    return true;
  }
  // Cut a feathered sight line through foreground foliage only. Use the live
  // view matrix so the opening follows camera turns, including instanced trees.
  var sight={value:null};
  function sightMaterial(mt){
    if(mt.userData.sight)return;
    mt.userData.sight=true;
    var prev=mt.onBeforeCompile,base=mt.customProgramCacheKey();
    mt.customProgramCacheKey=function(){return base+"-foliage-view";};
    mt.onBeforeCompile=function(sh,renderer){
      prev.call(this,sh,renderer);
      sh.uniforms.hSight=sight;
      var varying='varying vec4 hRay;\n';
      sh.vertexShader='uniform vec4 hSight;\n'+varying+sh.vertexShader.replace('#include <project_vertex>',[
        '#include <project_vertex>',
        'vec3 focusEye=(viewMatrix*vec4(hSight.xyz,1.0)).xyz;',
        'float ratio=mvPosition.z/min(-0.01,focusEye.z);',
        'hRay=vec4((mvPosition.xy-focusEye.xy*ratio)*vec2(hSight.w,0.78),mvPosition.z-focusEye.z,ratio);'
      ].join('\n'));
      sh.fragmentShader=varying+sh.fragmentShader.replace('#include <clipping_planes_fragment>',[
        '#include <clipping_planes_fragment>',
        'if(hRay.z>0.05){',
        '  float r=max(0.03,hRay.w);',
        '  float d=dot(hRay.xy,hRay.xy)/(r*r);',
        '  float edge=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(0.06711,0.00584))));',
        '  if(d<1.0+1.4*edge)discard;',
        '}'
      ].join('\n'));
    };
    mt.needsUpdate=true;
  }
  function foliage(root){
    root.traverse(function(m){
      if(m.isMesh)(Array.isArray(m.material)?m.material:[m.material]).forEach(sightMaterial);
    });
  }
  R3.prop = function (d, p) {
    if (G.downtownOn(d.id)) return cityProp(d, p);
    if (paper3(d, p)) return true;
    var m = null, o = {}, Z = TREE_ZH[(/(pc_zh_[a-z]+)/.exec(p.img) || [])[1]];
    if (Z) {
      var hz = holder(d.ox + p.x, d.oy + p.y, (p.x * 7 + p.y * 3) % 6.28);   // xoay mỗi cây một hướng
      glb(Z.m, function (q) { prep(q, Z.tint, Z.tint); foliage(q); fit(q, { h: p.s * A.U * Z.h }); hz.add(q); });
      TREES.push({ h: hz, ph: (p.x * 0.013 + p.y * 0.007) % 6.28, k: Z.sway });
      return true;
    }
    if (/tree/.test(p.img)) { m = p.s >= 240 ? 's/tree-large.glb' : 's/tree-small.glb'; o.h = p.s * A.U * 0.95; }
    else if (/fence/.test(p.img)) { m = 's/fence-1x3.glb'; o.w = p.s * A.U; }
    if (!m) return false;
    var h = holder(d.ox + p.x, d.oy + p.y, 0);
    glb(m, function (q) { prep(q); if(o.h)foliage(q); fit(q, o); h.add(q); });
    if (o.h) TREES.push({ h: h, ph: (p.x * 0.013 + p.y * 0.007) % 6.28, k: p.s >= 240 ? 0.7 : 1 });   // cây đung đưa theo gió (R3.frame)
    return true;
  };
  /* cây, bụi, đá ngoài đồng cỏ (anh Han 30/12/2026: cây bản địa 3D, nhẹ cho iPad, iPhone): dựng như game engine,
     mỗi loại một lưới vẽ nhiều chỗ (InstancedMesh, ít lệnh vẽ), mô hình nhẹ (liễu giảm lưới bằng Blender, mai ngoài đồng là cây hoa nhỏ),
     gió lay trong shader (ngọn đung đưa, gốc đứng yên), không đổ bóng; cây chắn giữa camera và mình thì ẩn.
     Bố cục, va chạm vẫn là G.country (world.js). h / w: cao / rộng theo cỡ tấm giấy */
  var CTRY = {   // ngoài đồng toàn cây bản địa: liễu, mai, trúc (tấm giấy cây tròn, cây nhỏ, bụi cũng thành liễu / trúc)
    'pc_zh_willow.png': { m: 'zh/willow_lod.glb', h: 1.05, sway: 1 },
    'pc_tree_green.png': { m: 'zh/willow_lod.glb', h: 1.0, sway: 1 },
    'pc_zh_plum.png': { m: 'zh/plum_lod.glb', h: 0.95, sway: 0.6, tint: 0xf4b0c0 },
    'pc_zh_bamboo.png': { m: 'zh/bamboo.glb', h: 1.15, sway: 1.2 },
    'pc_tree_small.png': { m: 'zh/bamboo.glb', h: 1.1, sway: 1.2 },
    'pc_bush_white.png': { m: 'zh/bamboo.glb', h: 0.6, sway: 0.8 },
    'pc_rock_moss.png': { m: 'zh/rock_b.glb', w: 0.75, tint: 0xb4c49a },   // đá quét ảnh thật Poly Haven (CC0), giảm còn 900 tam giác
    'pc_rock.png': { m: 'zh/rock_a.glb', w: 0.8 }
  };
  var CG = [], CIT = 0, WIND_T = { value: 0 }, WIND_A = { value: 0 }, M4 = null;
  function windMat(mt, amp) {   // ngọn lay theo gió: lưới đã chuẩn cao 1 (position.y 0…1), lệch nhịp theo chỗ đứng
    var prev = mt.onBeforeCompile, key = mt.customProgramCacheKey;
    mt.onBeforeCompile = function (sh) {
      if (prev) prev(sh);
      sh.uniforms.uWT = WIND_T; sh.uniforms.uWA = WIND_A; sh.uniforms.uWK = { value: amp };
      sh.vertexShader = 'uniform float uWT;\nuniform float uWA;\nuniform float uWK;\n' + sh.vertexShader.replace('#include <begin_vertex>',
        '#include <begin_vertex>\nfloat wh = clamp(position.y, 0.0, 1.2); wh *= wh;\nfloat wp = 0.0;\n#ifdef USE_INSTANCING\nwp = instanceMatrix[3].x * 0.7 + instanceMatrix[3].z * 0.45;\n#endif\n' +
        'transformed.x += (sin(uWT * 1.1 + wp) + 0.35 * sin(uWT * 2.7 + wp * 2.0)) * uWA * uWK * wh;\ntransformed.z += sin(uWT * 0.8 + wp * 1.7) * uWA * uWK * 0.5 * wh;');
    };
    mt.customProgramCacheKey = function () { return 'cl-wind' + (key ? key.call(mt) : ''); };
  }
  R3.country = function (items) {
    var by = {}, n = 0;
    items.forEach(function (it) { var M = CTRY[it.img]; if (!M) return; it.r3 = 1; n++; (by[M.m + (M.tint || '')] || (by[M.m + (M.tint || '')] = [])).push(it); });
    Object.keys(by).forEach(function (key) {
      var list = by[key], M0 = CTRY[list[0].img];
      glb(M0.m, function (q) {
        prep(q, true, M0.tint); fit(q, M0.w ? { w: 1 } : { h: 1 }); q.updateMatrixWorld(true);
        var grp = { parts: [], items: [] };
        q.traverse(function (o) {
          if (!o.isMesh) return;
          var g = o.geometry.clone(); g.applyMatrix4(o.matrixWorld);   // lưới về hệ chuẩn: gốc ở 0, cao 1
          (Array.isArray(o.material) ? o.material : [o.material]).forEach(function (mt) {
            if (M0.sway) {windMat(mt, M0.sway);sightMaterial(mt);}
          });
          var im = new THREE.InstancedMesh(g, o.material, list.length);
          im.frustumCulled = false; im.castShadow = false; im.receiveShadow = false; im.count = 0;
          A.SC.add(im); grp.parts.push(im);
        });
        list.forEach(function (it) {
          var M = CTRY[it.img], s = it.s * A.U * (M.w || M.h), ry = (it.x * 7.1 + it.y * 3.3) % 6.28, c = Math.cos(ry), sn = Math.sin(ry);
          grp.items.push({ x: it.x * A.U, z: it.y * A.U, s: s, tree: !!M.sway, e: [c * s, 0, -sn * s, 0, 0, s, 0, 0, sn * s, 0, c * s, 0, it.x * A.U, 0, it.y * A.U, 1] });
        });
        CG.push(grp); CIT = 1;
      });
    });
    return n;
  };
  // Cull distant instances at a lower rate; foreground cutouts run every frame.
  function countryFrame(dt, FX, FZ, wind) {
    WIND_T.value = T; WIND_A.value = wind * 1.6;
    if ((CIT += dt) < 0.12 || !CG.length || !A.CAM) return; CIT = 0;
    if (!M4) M4 = new THREE.Matrix4();
    var far = (A.SC.fog && A.SC.fog.far ? A.SC.fog.far : 90) + 6, far2 = far * far;
    for (var g = 0; g < CG.length; g++) {
      var grp = CG[g], n = 0;
      for (var i = 0; i < grp.items.length; i++) {
        var e = grp.items[i], dx = e.x - FX, dz = e.z - FZ;
        if (dx * dx + dz * dz > far2) continue;
        M4.fromArray(e.e);
        for (var k = 0; k < grp.parts.length; k++) grp.parts[k].setMatrixAt(n, M4);
        n++;
      }
      for (var k2 = 0; k2 < grp.parts.length; k2++) { grp.parts[k2].count = n; grp.parts[k2].instanceMatrix.needsUpdate = true; }
    }
  }
  /* người dân đứng ở nơi nói chuyện; quán có hình toà nhà (phòng gym, các tiệm Phố mua sắm) thì dựng nhà 3D, mỗi tiệm một màu */
  var SHOP = {
    'pc_gym.png': { m: 's/building-type-t.glb', k: 1 },
    'pc_post.png': { m: 'm/building-b.glb', k: 0.92, tint: 0xe8957a },
    'pc_bank.png': { m: 'm/building-g.glb', k: 0.92, tint: 0xe9d49a },
    'pc_pharmacy.png': { m: 'm/building-d.glb', k: 0.92, tint: 0x9fd49a },
    'pc_barber.png': { m: 'm/building-a.glb', k: 0.92, tint: 0xf0b070 },
    'pc_super.png': { m: 'm/building-k.glb', k: 1.05, tint: 0xf6dc78 },
    'building_zh_milktea.png': { m: 'm/building-a.glb', k: 0.95, tint: 0xf4b8b0 }   // quán trà sữa Khu mới
  };
  var OFF = { luna: [50, 0], dan: [-60, 0], carlos: [30, 0] };   // người đứng sát mép đường: lùi vào vỉa hè cho xe 3D đi qua (dời luôn chỗ nói chuyện, R3.init)
  R3.person = function (d, o, e) {
    var S = o.bimg && SHOP[o.bimg];
    if (S && G.downtownOn(d.id) && SHOP_DT[o.bimg]) {   // khu dựng 3D hẳn: nhà phố màu thành phố, cửa sổ sáng đèn ban đêm
      var SD = SHOP_DT[o.bimg];
      cityBlock(d.ox + o.x, d.oy + o.y + 14, HQ && SHOP_HQ[o.bimg] || 'w/' + SD.m + '.glb', (o.bs || 260) * A.U * SD.k, 0, SD.tint, 0.9, { kind: 'npc', id: d.id, x: o.x, y: o.y + 40 }, d);
      A.plate(o.stall, d.ox + o.x, d.oy + o.y + 40, { a: 1 });
      e.bx = (d.ox + o.x) * A.U; e.bz = (d.oy + o.y) * A.U; e.bh = 2.4; A.NPCW.push(e);
      return true;
    }
    if (S) {
      house(d, o.x, o.y + 14, S.m, (o.bs || 260) * A.U * S.k, { kind: 'npc', id: d.id, x: o.x, y: o.y + 40 }, S.tint);
      A.plate(o.stall, d.ox + o.x, d.oy + o.y + 40, { a: 1 });
      e.bx = (d.ox + o.x) * A.U; e.bz = (d.oy + o.y) * A.U; e.bh = 2.4; A.NPCW.push(e);
      return true;
    }
    var n = G.NPCS[o.npc]; if (!n || !R3.people()) return false;
    if (o.stall) {
      var stall = holder(d.ox + o.x + 62, d.oy + o.y - 12, 0);
      glb('f/stall-green.glb', function (model) { prep(model); fit(model, { w: 1.48 }); stall.add(model); });
    }
    var DIRY = { down: 0, up: Math.PI, left: -Math.PI / 2, right: Math.PI / 2 };
    var c = char(look(o.guide || o.npc), d.ox + o.x, d.oy + o.y, { kind: 'npc', id: d.id, x: o.x, y: o.y + 40 });
    c.yaw = c.want = c.want0 = DIRY[o.dir] || 0; c.npc = true; c.base0 = NPC_ACT[o.npc] || 'idle';
    A.plate(o.stall || n.name, d.ox + o.x, d.oy + o.y + 22, { a: 1 });
    e.bx = c.x; e.bz = c.z; e.bh = 1.62; A.NPCW.push(e);
    return true;
  };

  /* ---------- khu dựng 3D hẳn (G.DOWNTOWN trong world.js; anh Han 18/12/2026: "như GTA, các thành phố đèn ở Mỹ") ----------
     Bỏ tờ giấy nền: vỉa hè bê tông, mặt đường lát bằng mô hình đường Kenney (City Kit Roads), đèn đường, đèn giao thông 3D;
     quanh khu là phố cao tầng (City Kit Commercial) theo G.country().blocks. Bảng màu "thành phố" (u/, w/: tools/art/grade3d.py)
     và glow.png: ban đêm cửa sổ sáng vàng ấm, mỗi nhà sáng một mức. Đồ chưa có mô hình (ghế, trụ cứu hoả, sạp báo…) thì bỏ. */
  var SHOP_DT = {
    'pc_post.png': { m: 'building-b', k: 0.92, tint: 0xd98c74 }, 'pc_bank.png': { m: 'building-g', k: 0.92, tint: 0xe6d6b4 },
    'pc_pharmacy.png': { m: 'building-d', k: 0.92, tint: 0xb9d6b0 }, 'pc_barber.png': { m: 'building-a', k: 0.92, tint: 0xe9b98c },
    'pc_super.png': { m: 'building-k', k: 1.05, tint: 0xf0dca0 }
  };
  /* Hình đẹp (HQ): nhà phố ảnh thật (gạch, kính, biển hiệu chụp thật; CC BY 4.0 qua kho Objaverse, ghi nguồn ở vendor/CREDITS.md,
     thu nhẹ: bỏ ảnh pháp tuyến / độ nhám vì vật liệu Lambert không dùng, ảnh màu JPEG 512–1024; 600–4.000 tam giác mỗi nhà).
     ry: xoay cho mặt tiền có cửa hàng quay ra đường (mặt trước mô hình Kenney là +z) */
  var REAL = {
    'h/corner-cork.glb': -Math.PI / 2, 'h/corner-york.glb': -Math.PI / 2, 'h/corner-mons.glb': -Math.PI / 2, 'h/timber-bourges.glb': -Math.PI / 2,
    'h/brick-long.glb': 0, 'h/house-troyes.glb': 0, 'h/townhouse-nyc.glb': 0, 'h/general-store.glb': 0, 'h/brick-dark.glb': 0
  };
  var REAL_FILL = ['h/townhouse-nyc.glb', 'h/corner-cork.glb', 'h/corner-york.glb', 'h/house-troyes.glb', 'h/timber-bourges.glb', 'h/brick-dark.glb', 'h/corner-mons.glb', 'h/brick-long.glb'];
  var SHOP_HQ = { 'pc_post.png': 'h/corner-york.glb', 'pc_bank.png': 'h/corner-mons.glb', 'pc_pharmacy.png': 'h/corner-cork.glb',
    'pc_barber.png': 'h/house-troyes.glb', 'pc_super.png': 'h/general-store.glb' };
  var CITY_TINT = [0xeee4d2, 0xcf9a82, 0xdcc9a8, 0xc3c8cc, 0xf2eee6, 0xb9c2ad, 0xdcae8e, 0xa9b4c0];
  var DTB = [];
  R3.dtInfo = function () { return { meshes: DTB.length, verts: DTB.reduce(function (a, m) { return a + m.geometry.attributes.position.count; }, 0) }; };
  var NIGHTM = [], CMAT = {}, GLOWT = {}, DAYE = 0x3a3a3a;
  function glowTex(dir) {
    if (!GLOWT[dir]) { GLOWT[dir] = new THREE.TextureLoader().load(url(dir + '/Textures/glow.png')); GLOWT[dir].flipY = false; GLOWT[dir].encoding = THREE.sRGBEncoding; }
    return GLOWT[dir];
  }
  /* vật liệu bảng màu thành phố: không tự sáng ban ngày; ban đêm chỗ kính sáng theo glow.png (lit: mức sáng của nhà) */
  function cityMat(m, dir, tint, lit) {
    if (dir === 'h') { var r = lambert(m); r.emissive.setHex(0x2c2a27); return r; }   // nhà ảnh thật: giữ màu ảnh, tự sáng ít hơn tấm giấy
    var key = (m.map ? dir : m.uuid) + '|' + tint + '|' + (lit ? Math.round(lit * 4) : 0) + '|' + !!m.vertexColors;   // cùng thư mục là cùng ảnh bảng màu: dùng chung vật liệu
    if (CMAT[key]) return CMAT[key];
    var gl = lit && dir === 'w' ? glowTex(dir) : null;
    // ban ngày tự sáng nhẹ theo chính màu mô hình (mặt nhà quay về camera nằm trong bóng, không thì tối sẫm); ban đêm đổi sang glow.png
    var n = new THREE.MeshLambertMaterial({ map: m.map || null, color: tint || 0xffffff, emissive: DAYE, emissiveMap: m.map || null, vertexColors: !!m.vertexColors });
    if (tint) n.emissive.multiply(new THREE.Color(tint));
    aoEmissive(n);
    if (gl) NIGHTM.push({ m: n, k: 0.35 + Math.round(lit * 4) / 4 * 0.65, day: n.emissive.clone(), map: m.map, glow: gl, on: 0 });
    return (CMAT[key] = n);
  }
  function cityPrep(o, dir, tint, lit, shadow) {
    o.traverse(function (q) {
      if (!q.isMesh) return;
      q.castShadow = shadow !== false; q.receiveShadow = true;
      q.material = Array.isArray(q.material) ? q.material.map(function (x) { return cityMat(x, dir, tint, lit); }) : cityMat(q.material, dir, tint, lit);
    });
    return o;
  }
  /* một toà nhà phố: tâm (gx, gy) px, rộng w đơn vị 3D, face 0 nam (mặt trước quay về camera mặc định), 1 đông, 2 bắc, 3 tây */
  function cityBlock(gx, gy, m, w, face, tint, lit, pk, d) {
    var h = holder(gx, gy, [0, Math.PI / 2, Math.PI, -Math.PI / 2][face || 0]), e = { h: h, x: gx * A.U, z: gy * A.U, w: w, mats: [] };
    glb(m, function (o) {
      var re = REAL[m] !== undefined; if (re) o.rotation.y = REAL[m];   // nhà ảnh thật thường sâu hơn nhà Kenney: vừa khung theo cạnh dài nhất
      cityPrep(o, m.charAt(0), tint, lit); fit(o, re ? { w: w, front: !!d } : { wx: w, front: !!d }); h.add(o);
      lodWrap(m, o);
      if (d) {   // nhà trong khu: chân nhà thành ô chặn đường như house()
        h.updateMatrixWorld(true); var bb = new THREE.Box3().setFromObject(o), s = d.s;
        (s.r3box || (s.r3box = [])).push([bb.min.x / A.U - d.ox + 6, bb.min.z / A.U - d.oy + 6, bb.max.x / A.U - d.ox - 6, bb.max.z / A.U - d.oy - 4]);
      e.bb = [bb.min.x, bb.min.z, bb.max.x, bb.max.z];   // chân nhà thật (nhà sâu, mái đua): dùng khi xét nhà che giữa camera và mình
        o.traverse(function (q) { if (q.isMesh) e.mats.push(q.material); });
      }
      if (pk) pickable(o, pk);
    });
    if (d) HOUSES.push(e);
    return e;
  }
  /* chất liệu ảnh thật (Poly Haven, CC0; game/assets3d/g/): nhựa đường, đá lát vỉa hè, cỏ, đất, ván gỗ. Lặp theo toạ độ thế giới */
  var GTEX = {};
  function gtex(n) {
    if (!GTEX[n]) { var t = GTEX[n] = new THREE.TextureLoader().load(url('g/' + n + '.jpg')); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.encoding = THREE.sRGBEncoding; t.anisotropy = 4; }
    return GTEX[n];
  }
  var TILE = { asphalt: 3.2, paving: 2.2, grass: 2.4, dirt: 2.6, planks: 1.8 };   // một ảnh phủ bao nhiêu đơn vị 3D
  var GTINT = { grass: 0xc4e09a, asphalt: 0xd0d0d0, paving: 0xe8e4dc };
  /* mặt phẳng lát (vỉa hè, nền phố, bãi cỏ): gộp nhiều ô chữ nhật px vào một lưới cho nhẹ máy; tx: tên chất liệu */
  function slabs(list, y, tx) {
    if (!list.length) return;
    var pos = [], uv = [], U = A.U, k = 1 / TILE[tx];
    list.forEach(function (r) {
      var x0 = r[0] * U, z0 = r[1] * U, x1 = r[2] * U, z1 = r[3] * U;
      pos.push(x0, y, z0, x0, y, z1, x1, y, z0, x1, y, z0, x0, y, z1, x1, y, z1);
      uv.push(x0 * k, -z0 * k, x0 * k, -z1 * k, x1 * k, -z0 * k, x1 * k, -z0 * k, x0 * k, -z1 * k, x1 * k, -z1 * k);
    });
    var g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.computeVertexNormals();
    var m = new THREE.Mesh(g, new THREE.MeshLambertMaterial({ map: gtex(tx), color: GTINT[tx] || 0xffffff })); m.receiveShadow = true; A.SC.add(m);
  }
  /* mặt đất một khu theo ảnh chỉ số (tools/art/splat.py): mỗi điểm chọn chất liệu theo loại, mép trộn mềm theo 4 điểm ảnh gần nhất */
  var GROUND_SH = [
    'uniform sampler2D tMask, tAsph, tPave, tDirt, tWood; uniform vec2 uSize, uMask; uniform float uTime;',
    'vec4 gPick(float c, vec4 g, vec4 a, vec4 p, vec4 d, vec4 w, vec4 o, vec4 s) { return c < 0.5 ? g : c < 1.5 ? a : c < 2.5 ? p : c < 3.5 ? d : c < 4.5 ? w : c < 5.5 ? o : s; }',
    'float gCls(vec2 t) { return floor(texture2D(tMask, (t + 0.5) / uMask).r * 7.97 + 0.5); }'
  ].join('\n');
  var GROUND_FR = [
    '#ifdef USE_MAP',
    'vec2 wp = vUv * uSize;',
    'vec4 cg = texture2D(map, wp / 2.4) * vec4(0.77, 0.88, 0.6, 1.0);',
    'vec4 ca = texture2D(tAsph, wp / 3.2) * 0.82;',
    'vec4 cp = texture2D(tPave, wp / 2.2) * 0.92;',
    'vec4 cd = texture2D(tDirt, wp / 2.6);',
    'vec4 co = texture2D(tWood, wp.yx / 1.8);',
    'float rp = texture2D(tAsph, wp / 5.0 + vec2(uTime * 0.03, uTime * 0.017)).r + texture2D(tAsph, wp / 3.7 - vec2(uTime * 0.021, -uTime * 0.026)).r;',
    'vec4 cw = vec4(vec3(0.16, 0.3, 0.33) + (rp - 0.7) * vec3(0.16, 0.2, 0.2), 1.0);',
    'vec4 cs = vec4(0.92, 0.9, 0.82, 1.0) * (0.85 + 0.15 * ca.r / 0.4);',
    'vec2 tp = vUv * uMask - 0.5, f = fract(tp), b = floor(tp);',
    'vec4 tc = mix(mix(gPick(gCls(b), cg, ca, cp, cd, cw, co, cs), gPick(gCls(b + vec2(1.0, 0.0)), cg, ca, cp, cd, cw, co, cs), f.x),',
    '  mix(gPick(gCls(b + vec2(0.0, 1.0)), cg, ca, cp, cd, cw, co, cs), gPick(gCls(b + vec2(1.0, 1.0)), cg, ca, cp, cd, cw, co, cs), f.x), f.y);',
    'diffuseColor *= mapTexelToLinear(tc);',
    '#endif'
  ].join('\n');
  var GROUNDS = [];
  function splatGround(d, mask) {
    var s = d.s, mt = new THREE.TextureLoader().load(url(mask));
    mt.magFilter = mt.minFilter = THREE.NearestFilter; mt.generateMipmaps = false;
    var un = { tMask: { value: mt }, tAsph: { value: gtex('asphalt') }, tPave: { value: gtex('paving') }, tDirt: { value: gtex('dirt') }, tWood: { value: gtex('planks') },
      uSize: { value: new THREE.Vector2(s.w * A.U, s.h * A.U) }, uMask: { value: new THREE.Vector2(1024, 683) }, uTime: { value: 0 } };
    var m = new THREE.MeshLambertMaterial({ map: gtex('grass') });
    m.onBeforeCompile = function (sh) {
      for (var k in un) if (un.hasOwnProperty(k)) sh.uniforms[k] = un[k];
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\n' + GROUND_SH).replace('#include <map_fragment>', GROUND_FR);
    };
    m.customProgramCacheKey = function () { return 'cl-ground'; };
    var gm = new THREE.Mesh(new THREE.PlaneGeometry(s.w * A.U, s.h * A.U), m);
    gm.rotation.x = -Math.PI / 2; gm.position.set((d.ox + s.w / 2) * A.U, 0, (d.oy + s.h / 2) * A.U); gm.receiveShadow = true; A.SC.add(gm);
    GROUNDS.push(un);
  }
  /* mặt đường: lát mô hình road-straight (vạch qua đường: road-crossing) dọc trục x, từ x0 tới x1 px, dải y0–y1 px */
  function roadRun(x0, x1, y0, y1, cross) {
    var bw = y1 - y0, ym = (y0 + y1) / 2, xs = [];
    if (cross !== undefined) { xs.push([cross, 1]); for (var a = cross - bw; a > x0 - bw / 2; a -= bw) xs.push([a, 0]); for (var b = cross + bw; b < x1 + bw / 2; b += bw) xs.push([b, 0]); }
    else for (var c = x0 + bw / 2; c < x1 + bw / 2; c += bw) xs.push([c, 0]);
    xs.forEach(function (t) {
      var lo = Math.max(x0, t[0] - bw / 2), hi = Math.min(x1, t[0] + bw / 2); if (hi - lo < 4) return;
      var h = holder((lo + hi) / 2, ym, 0);
      glb(t[1] ? 'u/road-crossing.glb' : 'u/road-straight.glb', function (o) {
        cityPrep(o, 'u', 0, 0, false); fit(o, { w: bw * A.U }); o.scale.x *= (hi - lo) / bw; h.add(o); h.updateMatrixWorld(true);
      });
    });
  }
  var ZONE_DONE = 0, DT_DONE = 0;
  var willowTime,waterNight={value:0},waterWind={value:1};
  function waterSurface(root,geo){
    var T=THREE;
    if(!willowTime)willowTime={value:0};
    root.add(new T.Mesh(geo,new T.ShaderMaterial({uniforms:{t:willowTime,night:waterNight,wind:waterWind},
      vertexShader:'varying vec2 p;void main(){p=position.xz;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader:'varying vec2 p;uniform float t,night;void main(){vec2 q=p+0.048*vec2(sin(p.y*6.+t)+cos(p.x*4.-t),sin(p.x*8.+t)+cos(p.y*7.+p.x*4.-t));float a=.8*sin(q.y*34.+t*1.9+sin(q.x*12.+t)*2.5)+.6*sin(q.y*19.-t*1.3+q.x*6.)+.65*cos(q.x*25.+q.y*11.+t*2.);vec3 c=mix(vec3(.06,.29,.32),vec3(.19,.52,.51),.5+.25*a);gl_FragColor=vec4((c+vec3(.28)*smoothstep(1.75,2.,a))*mix(vec3(1.),vec3(.16,.27,.42),night),1.);}'
    })));
  }
  function willow(d){
    var T=THREE,U=A.U,root=holder(d.ox,d.oy,0),ch=G.RIVER.ch,verts=[],indices=[],timber=[],rocks=[];
    slabs([[d.ox,d.oy,d.ox+1536,d.oy+1024]],-.003,'grass');
    function part(arr,x,y,z,w,h,b,ry){arr.push([x*U,y,z*U,w,h,b,ry]);}
    function batch(arr,geo,color){
      var mesh=new T.InstancedMesh(geo,new T.MeshLambertMaterial({color:color}),arr.length),o=new T.Object3D();
      arr.forEach(function(a,i){
        o.position.set(a[0],a[1],a[2]);o.scale.set(a[3],a[4],a[5]);o.rotation.y=a[6];o.updateMatrix();mesh.setMatrixAt(i,o.matrix);
      });
      mesh.receiveShadow=true;mesh.castShadow=true;mesh.frustumCulled=false;root.add(mesh);
    }
    for(var i=0;i<=128;i++){
      var z=i*8,j=Math.max(0,Math.min(ch.length-2,Math.floor((z-16)/32))),a=ch[j],b=ch[j+1],f=Math.max(0,Math.min(1,(z-a[0])/32));
      for(var side=1;side<=2;side++){
        var x=a[side]+(b[side]-a[side])*f;
        verts.push(x*U,.009,z*U);
        if(i%2===0 && !G.RIVER.bridges.some(function(br){return z>br[0]-12&&z<br[1]+12;}))
          part(rocks,x,.012,z,.105+.04*Math.sin(i),.08+.04*Math.cos(i),.19,i*.37);
      }
      var n=i*2;if(i)indices.push(n-2,n,n-1,n-1,n,n+1);
    }
    var geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute(verts,3));geo.setIndex(indices);
    waterSurface(root,geo);

    G.RIVER.bridges.forEach(function(br,i){
      var x=i?800:752,w=232,span=br[1]-br[0];
      slabs([[d.ox,d.oy+br[0],d.ox+x-w/2,d.oy+br[1]],[d.ox+x+w/2,d.oy+br[0],d.ox+1536,d.oy+br[1]]],.001,'dirt');
      for(var k=0;k<20;k++)part(timber,x-w/2+(k+.5)*w/20,-.018,br[0]+span/2,w*U/20-.007,.08,span*U,0);
      [br[0],br[1]].forEach(function(edge){
        for(var l=-2;l<=2;l++)part(timber,x+l*w/4,.31,edge,.105,.72,.105,0);
        part(timber,x,.62,edge,w*U,.08,.09,0);part(timber,x,.29,edge,w*U,.042,.05,0);
      });
    });
    var stone=[],shade=[];
    [0,1024].forEach(function(edge,i){
      var mid=i?780:795;
      part(shade,mid,.37,edge,2.24,.74,.12,0);
      for(var j=-3;j<=3;j++){
        part(stone,mid+j*26,.79,edge,.385,.24,.59,0);
        if(Math.abs(j)===3){
          part(stone,mid+j*26,.34,edge,.45,.68,.62,0);
          part(stone,mid+j*26,.94,edge,.49,.14,.66,0);
        }
      }
      for(var k=-5;k<=5;k++)part(stone,mid+k*12,.355,edge+(i?-5:5),.045,.71,.05,0);
    });
    batch(stone,new T.BoxGeometry(1,1,1),0x68695f);batch(shade,new T.BoxGeometry(1,1,1),0x08191e);
    batch(timber,new T.BoxGeometry(1,1,1),0x855332);batch(rocks,new T.IcosahedronGeometry(1,0),0x81847c);
  }
  function eastDistrict(d){
    var x=d.ox,y=d.oy,u=A.U,root=holder(x,y,0),p=parts(root),old=d.id==='oldtown_zh',urban=d.id==='newtown_zh';
    function paving(areas,h,tex){
      slabs(areas.map(function(r){return [x+r[0],y+r[1],x+r[2],y+r[3]];}),h,tex);
    }
    paving([[0,0,1536,1024]],0,'paving');
    if(urban){
      roadRun(x,x+1536,y+452,y+604,x+772);
      paving([[0,365,1536,439],[0,619,1536,698],[690,699,855,1024]],.003,'dirt');
    }else if(old){
      paving([[0,0,606,186],[910,0,1536,186],[0,770,424,1024],[950,725,1536,798]],.003,'grass');
      paving([[0,386,1536,459],[0,646,1536,721],[662,0,814,386]],.004,'dirt');
      var geo=new THREE.PlaneGeometry(606*u,132*u);
      geo.rotateX(-Math.PI/2);geo.translate(712*u,.014,545*u);
      waterSurface(root,geo);
      [[408,754],[870,1016]].forEach(function(range){
        (d.s.r3box||(d.s.r3box=[])).push([range[0],477,range[1],613]);
        [477,613].forEach(function(edge){p((range[0]+range[1])*u/2,.04,edge*u,(range[1]-range[0])*u,.145,.13,0x797263);});
      });
      [408,1016].forEach(function(edge){p(edge*u,.04,545*u,.15,.15,138*u,0x777064);});
      for(var j=0;j<22;j++)p(812*u,-.02,(460+j*8)*u,116*u,.1,7.7*u,0x854e34);
      [754,870].forEach(function(edge){
        for(var l=0;l<=4;l++)p(edge*u,.34,(458+l*43)*u,.094,.7,.094,0x963e26);
        p(edge*u,.61,544*u,.102,.082,178*u,0x993a20);
      });
    }else{
      paving([[0,0,635,240],[930,0,1536,175],[0,720,390,1024],[948,735,1536,1024]],.002,'grass');
      paving([[0,551,1536,679],[686,0,839,551],[686,679,839,1024]],.004,'dirt');
      paving([[1077,490,1303,550],[395,821,680,1002],[1165,784,1370,989]],.005,'planks');
    }
    // Recessed pools of light, framed by bronze lanterns.
    [178,455,1050,1390].forEach(function(cx){
      var cz=urban?668:old?680:705;
      p(cx*u,1,cz*u,.06,2,.06,0x283332);
      p(cx*u,1.93,cz*u,.24,.34,.24,0xffce83);
      p(cx*u,2.15,cz*u,.36,.094,.36,0x303933);
      p(cx*u,1.74,cz*u,.29,.07,.29,0x523727);
    });
    p.finish();
  }
  R3.ground = function (d) {
    if(d.s.city==='zh'){eastDistrict(d);return true;}
    if (!G.downtownOn(d.id)) return false;
    var s = d.s, DZ = G.DOWNTOWN[d.id], C = G.country && G.country();
    // một lần cho cả thành phố: nền phố (nhựa đường), vỉa hè quanh nhà phố, bãi cỏ quanh nhà ngoại ô
    if (C && !ZONE_DONE) {
      ZONE_DONE = 1;
      slabs(C.zones.map(function (z) { return [z[0], z[1], z[2], z[3]]; }), -0.008, 'asphalt');
      slabs(C.blocks.filter(function (b) { return !b.sub; }).map(function (b) { return [b.r[0] - 24, b.r[1] - 24, b.r[2] + 24, b.r[3] + 24]; }), -0.004, 'paving');
      slabs(C.blocks.filter(function (b) { return b.sub; }).map(function (b) { return [b.r[0] - 70, b.r[1] - 70, b.r[2] + 70, b.r[3] + 70]; }), -0.004, 'grass');
    }
    if(d.id==='river_en' && G.RIVER){willow(d);return true;}
    if(d.id==='campus_en'){
      slabs([[d.ox+207,d.oy+466,d.ox+379,d.oy+932],[d.ox+379,d.oy+549,d.ox+1480,d.oy+662]],.005,'paving');
    }
    if (DZ.ground) { splatGround(d, DZ.ground); return true; }
    slabs([[d.ox, d.oy, d.ox + s.w, d.oy + s.h]], 0.0, 'paving');   // vỉa hè, quảng trường cả khu
    roadRun(d.ox, d.ox + s.w, d.oy + DZ.road[0], d.oy + DZ.road[1], d.ox + DZ.cross);
    return true;
  };
  /* đường nối ra ngoài của khu dựng 3D hẳn: lát mô hình đường như trong khu (world3d.js buildRoadOut gọi) */
  /* dải phẳng lát chất liệu dọc đoạn (ax, ay) → (bx, by) px, rộng w px (đường cong Nhà mình nối ra xa) */
  function strip(ax, ay, bx, by, w, tx, y) {
    var U = A.U, dx = bx - ax, dy = by - ay, L = Math.sqrt(dx * dx + dy * dy), k = 1 / TILE[tx];
    var g = new THREE.PlaneGeometry(L * U, w * U), uv = g.attributes.uv;
    for (var i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * L * U * k, uv.getY(i) * w * U * k);
    var m = new THREE.Mesh(g, new THREE.MeshLambertMaterial({ map: gtex(tx), color: GTINT[tx] || 0xffffff }));
    m.rotation.set(-Math.PI / 2, 0, Math.atan2(-dy, dx)); m.position.set((ax + dx / 2) * U, y, (ay + dy / 2) * U); m.receiveShadow = true; A.SC.add(m);
  }
  /* đồng cỏ ngoài thành phố: cỏ ảnh thật thay cỏ màu nước khi thành phố dựng 3D hẳn (world3d.js gọi sau khi trải mặt đất) */
  R3.baseGround = function (base, ids) {
    var any = ids.indexOf('center_zh')>=0; ids.forEach(function (id) { if (G.downtownOn(id)) any = true; });
    if (!any) return false;
    var t=gtex('grass'),uv=base.geometry.attributes.uv;
    for(var j=0;j<uv.count;j++)uv.setXY(j,uv.getX(j)*360/TILE.grass,uv.getY(j)*320/TILE.grass);
    uv.needsUpdate=true;
    base.material = new THREE.MeshLambertMaterial({ map: t, color: GTINT.grass });
    return true;
  };
  R3.roadOut = function (r) {
    if (r.id!=='newtown_zh' && !G.downtownOn(r.id)) return false;
    if (!r.side) { strip(r.ax, r.ay, r.bx, r.by, r.w, 'asphalt', 0.004); return true; }
    var hw = r.w / 2, a = Math.min(r.ax, r.bx), b = Math.max(r.ax, r.bx);
    roadRun(a, b, r.ay - hw, r.ay + hw);
    for (var k = 1; k <= 4; k++) [-1, 1].forEach(function (sd) {   // đèn đường hai bên, so le
      var lx = r.ax + r.side * (k * 560 - (sd > 0 ? 280 : 0)), ly = r.ay + sd * (hw + 34);
      var hl = holder(lx, ly, sd < 0 ? Math.PI : 0);
      glb('u/light-curved.glb', function (q) { cityPrep(q, 'u'); fit(q, { h: 3.3 }); q.position.z += 0.25; hl.add(q); });
      A.lamp(lx * A.U, 3.2, ly * A.U - sd * 0.75);
    });
    return true;
  };
  /* phố quanh các khu (bố cục chung với va chạm: G.country().blocks). Hai trăm toà nhà gộp thành vài chục lưới theo ô phố
     (2000 px) và vật liệu: ít lệnh vẽ cho iPad, ô ngoài tầm nhìn vẫn được bỏ qua (gộp tay, three r128 chưa có sẵn hàm gộp) */
  R3.downtown = function (d) {
    var C = G.country && G.country(); if (!C || !G.downtownOn(d.id) || DT_DONE) return;
    DT_DONE = 1;
    lodList(function (LL) {
      // mỗi ô phố gộp hai bản: bản gần (mô hình gốc) và bản xa (bản giảm lưới của Unreal; nhà chưa có LOD thì dùng lại bản gốc)
      var left = C.blocks.length, BUCK = {}, CELL = 3000;
      C.blocks.forEach(function (b) {
        var far = /low-detail/.test(b.m), tint = b.sub ? 0 : CITY_TINT[Math.floor(b.tint * CITY_TINT.length)], lit = far || b.sub ? 0 : b.lit;
        var bm = HQ && !far && !b.sub && /^w\//.test(b.m) ? REAL_FILL[Math.floor(b.tint * 997) % REAL_FILL.length] : b.m;
        if (bm !== b.m) { tint = 0; lit = 0; }
        var hasL = !far && LL[bm] && LL[bm].indexOf(1) >= 0;
        glb(bm, function (o) {
          var re = REAL[bm] !== undefined; if (re) o.rotation.y = REAL[bm];
          cityPrep(o, bm.charAt(0), 0, lit); fit(o, re ? { w: b.w * A.U } : { wx: b.w * A.U });   // màu riêng của nhà nhân vào màu đỉnh lúc gộp: chung vật liệu
          var h = new THREE.Group(); h.position.set(b.x * A.U, 0, b.y * A.U); h.rotation.y = [0, Math.PI / 2, Math.PI, -Math.PI / 2][b.face || 0]; h.add(o);
          h.updateMatrixWorld(true);
          var ms = [];
          o.traverse(function (q) { if (q.isMesh && !Array.isArray(q.material)) ms.push(q); });
          var cell = Math.floor(b.x / CELL) + ',' + Math.floor(b.y / CELL);
          function put(list, which) {
            ms.forEach(function (q, i) {
              var src = list ? list[i] : q.geometry; if (!src) src = q.geometry;
              var k = cell + '|' + q.material.uuid, gg = src.clone().applyMatrix4(q.matrixWorld); gg.userData.tint = tint ? new THREE.Color(tint) : null;
              var B = BUCK[k] || (BUCK[k] = { m: q.material, g: [], f: [], cell: cell });
              B[which].push(gg);
            });
          }
          put(null, 'g');
          if (!hasL) { put(null, 'f'); done(); return; }
          lodGeo(bm, 1, function (gs) { put(gs.length === ms.length ? gs : null, 'f'); done(); });
        });
      });
      function done() {
        if (--left !== 0) return;
        for (var k in BUCK) if (BUCK.hasOwnProperty(k)) {
          var B = BUCK[k], mm = new THREE.Mesh(mergeGeo(B.g), B.m); mm.castShadow = mm.receiveShadow = true; A.SC.add(mm); DTB.push(mm);
          var fm = new THREE.Mesh(mergeGeo(B.f), B.m); fm.receiveShadow = true; fm.visible = false; A.SC.add(fm);
          mm.geometry.computeBoundingBox();
          DTC.push({ near: mm, far: fm, box: mm.geometry.boundingBox });
        }
      }
    });
  };
  /* ô phố xa camera hơn DT_FAR (tính tới mép ô) thì vẽ bản giảm lưới, không đổ bóng (bóng chỉ phủ quanh người chơi) */
  var DTC = [], DT_FAR = 24, dtT = 0;
  function lodCells(dt) {
    if (!DTC.length || !A.CAM || (dtT -= dt) > 0) return;
    dtT = 0.3;
    var p = A.CAM.position;
    DTC.forEach(function (c) {
      var b = c.box, dx = Math.max(b.min.x - p.x, 0, p.x - b.max.x), dz = Math.max(b.min.z - p.z, 0, p.z - b.max.z), far = dx * dx + dz * dz > DT_FAR * DT_FAR;
      if (c.near.visible === far) { c.near.visible = !far; c.far.visible = far; }
    });
  }
  R3.dtLod = function () { return DTC.map(function (c) { return c.far.visible ? 'far' : 'near'; }).join(','); };
  /* gộp nhiều BufferGeometry (cùng thuộc tính position, normal, uv, màu đỉnh) thành một; thiếu màu đỉnh thì để trắng */
  function mergeGeo(list) {
    var n = 0, ni = 0;
    list.forEach(function (g) { n += g.attributes.position.count; ni += g.index ? g.index.count : g.attributes.position.count; });
    var P = new Float32Array(n * 3), N = new Float32Array(n * 3), UV = new Float32Array(n * 2), CO = new Float32Array(n * 3), I = new Uint32Array(ni), o = 0, oi = 0;
    list.forEach(function (g) {
      var p = g.attributes.position, nr = g.attributes.normal, uv = g.attributes.uv, c = g.attributes.color, cnt = p.count, i, t = g.userData.tint, tr = t ? t.r : 1, tg = t ? t.g : 1, tb = t ? t.b : 1;
      if (c && c.normalized) {   // màu đỉnh glTF dạng số nguyên chuẩn hoá: three r128 getX không tự chia
        var dv = c.array instanceof Uint16Array ? 65535 : c.array instanceof Uint8Array ? 255 : 1; tr /= dv; tg /= dv; tb /= dv;
      }
      for (i = 0; i < cnt; i++) {
        P[(o + i) * 3] = p.getX(i); P[(o + i) * 3 + 1] = p.getY(i); P[(o + i) * 3 + 2] = p.getZ(i);
        if (nr) { N[(o + i) * 3] = nr.getX(i); N[(o + i) * 3 + 1] = nr.getY(i); N[(o + i) * 3 + 2] = nr.getZ(i); }
        if (uv) { UV[(o + i) * 2] = uv.getX(i); UV[(o + i) * 2 + 1] = uv.getY(i); }
        CO[(o + i) * 3] = (c ? c.getX(i) : 1) * tr; CO[(o + i) * 3 + 1] = (c ? c.getY(i) : 1) * tg; CO[(o + i) * 3 + 2] = (c ? c.getZ(i) : 1) * tb;
      }
      if (g.index) for (i = 0; i < g.index.count; i++) I[oi + i] = g.index.getX(i) + o;
      else for (i = 0; i < cnt; i++) I[oi + i] = i + o;
      oi += g.index ? g.index.count : cnt; o += cnt; g.dispose();
    });
    var m = new THREE.BufferGeometry();
    m.setAttribute('position', new THREE.BufferAttribute(P, 3)); m.setAttribute('normal', new THREE.BufferAttribute(N, 3));
    m.setAttribute('uv', new THREE.BufferAttribute(UV, 2)); m.setAttribute('color', new THREE.BufferAttribute(CO, 3));
    m.setIndex(new THREE.BufferAttribute(I, 1)); m.computeBoundingSphere();
    return m;
  }
  /* đồ đường phố trong khu dựng 3D hẳn: cây 3D, bụi (cây nhỏ thấp), đèn đường, đèn giao thông, chậu cây, hàng rào.
     Vật làm cảnh riêng của từng khu chưa có mô hình (đài phun nước, ki-ốt, thuyền, lau sậy, cổng trường, cột cờ, rổ bóng rổ, bãi xe đạp)
     giữ tấm giấy vẽ tay; đồ lặt vặt (ghế, thùng rác, đá, nấm, hòm thư, biển gỗ, xe đẩy…) thì bỏ (không chặn đường) */
  var KEEP_PAPER = /^$/;   // 30/12/2026: cổng trường, rổ bóng rổ, bãi xe đạp đã có mô hình (PAPER3)
  /* tên tấm giấy (pc_…) → mô hình: w rộng theo cỡ tấm giấy, h cao (ps: theo cỡ tấm giấy, không thì đơn vị 3D), own giữ màu gốc */
  var PROP3 = {
    fountain: { f: 'f/fountain-round-detail.glb', w: 0.85, own: 1 }, kiosk: { f: 'f/stall-red.glb', w: 0.85 }, news_stand: { f: 'f/stall-green.glb', w: 0.8 },
    rowboat: { f: 'pi/boat-row-small.glb', wa: 2.1, y: -0.12 }, flagpole: { f: 'pi/flag-high.glb', h: 4.2 }, reeds: { f: 'n/grass_large.glb', h: 0.45, ps: 1, tint: 0xa89a50 },
    lilypads: { f: 'n/lily_large.glb', w: 0.7, y: -0.05, tint: 0xb0a868 }, rock: { f: 'n/rock_smallA.glb', w: 0.8 }, rock_moss: { f: 'n/rock_smallC.glb', w: 0.8 },
    mushroom: { f: 'n/mushroom_redGroup.glb', w: 0.7 }, signpost: { f: 'n/sign.glb', h: 1.3 }
  };
  function cityProp(d, p) {
    if(d.id==='river_en' && /rowboat|reeds/.test(p.img))return true;
    var gx = d.ox + p.x, gy = d.oy + p.y, DZ = G.DOWNTOWN[d.id], north = DZ.road ? p.y < (DZ.road[0] + DZ.road[1]) / 2 : false;
    if (/tree|bush/.test(p.img)) {
      var bush = /bush/.test(p.img), h0 = holder(gx, gy, 0), ht = bush ? p.s * A.U * 0.55 : p.s * A.U * 1.15;
      // Dùng cây nhẹ đã có trong game cho hai bên phố, giữ gốc tại đúng điểm va chạm.
      var blossom = HQ && /orange|maple|white/.test(p.img);
      if (d.id === 'campus_en') ht *= 0.68;
      var tree = blossom ? 'zh/plum_lod.glb' : HQ && !bush ? 'zh/willow_lod.glb' : bush ? 's/tree-small.glb' : 's/tree-large.glb';
      h0.rotation.y = (p.x * 0.49 + p.y * 0.13) % 6.28;
      glb(tree, function (q) {
        prep(q, blossom, blossom ? 0xffced6 : null);foliage(q);
        fit(q, { h: blossom && bush ? 1.24 : ht }); h0.add(q);
      });
      TREES.push({ h: h0, ph: (p.x * 0.013 + p.y * 0.007) % 6.28, k: bush ? 0.4 : 0.8 });
      return true;
    }
    if (/lamp/.test(p.img)) {   // cần đèn vươn ra phía đường
      var hl = holder(gx, gy, north ? Math.PI : 0);
      glb('u/light-curved.glb', function (q) { cityPrep(q, 'u'); fit(q, { h: 3.3 }); q.position.z += 0.25; hl.add(q); });
      A.lamp(gx * A.U, 3.2, gy * A.U + (north ? 1 : -1) * 0.75, d);
      return true;
    }
    if (/traffic_light/.test(p.img)) {
      var hg = holder(gx, gy, north ? 0 : Math.PI);
      glb('u/traffic-light.glb', function (q) { cityPrep(q, 'u'); fit(q, { h: 2.7 }); hg.add(q); });
      A.trafficLight(gx * A.U, gy * A.U, 2.45, north ? 0.12 : -0.12);
      return true;
    }
    if (/flowerpot|flowerbox/.test(p.img)) {
      var hp = holder(gx, gy, 0);
      glb('s/planter.glb', function (q) { prep(q); fit(q, { w: 0.9 }); hp.add(q); });
      return true;
    }
    if (/fence/.test(p.img)) {
      var hf = holder(gx, gy, 0);
      glb('s/fence-1x3.glb', function (q) { prep(q); fit(q, { w: p.s * A.U }); hf.add(q); });
      return true;
    }
    // vật làm cảnh có mô hình Kenney (CC0: Fantasy Town Kit f/, Pirate Kit pi/, Nature Kit n/; anh Han 18/12/2026: bỏ hết tấm giấy)
    var M = PROP3[(/pc_([a-z_]+)/.exec(p.img) || [])[1]];
    if (M) {
      var hm = holder(gx, gy, M.ry || 0);
      glb(M.f, function (q) { prep(q, M.own || M.tint, M.tint); fit(q, M.h ? { h: M.h * (M.ps ? p.s * A.U : 1) } : { w: M.wa || M.w * p.s * A.U }); if (M.y) q.position.y += M.y; hm.add(q); });   // wa: dài tuyệt đối (thuyền ~3 m)
      return true;
    }
    if (paper3(d, p)) return true;
    if (KEEP_PAPER.test(p.img)) return false;
    p.r3gone = 1;   // không có mô hình: bỏ hẳn (engine.js blockedIn không chặn)
    return true;
  }

  /* ---------- người VRoid (VRM 0.x) ----------
     Mẫu: AvatarSample A, B, C của VRoid Project (pixiv), giấy phép trong tệp: ai cũng dùng, thương mại, sửa, phân phối lại được,
     không cần ghi tên. Thu nhẹ bằng tools/art/vrm-slim.py → assets3d/vrm/{a,b,c}.vrm. Nạp bằng three-vrm 0.6.5 (vendor/three-vrm.min.js, MIT).
     Mỗi mẫu đọc một lần; mỗi người là bản sao dùng chung hình và chất liệu (nhẹ cho iPhone), có tóc / váy đung đưa riêng (spring bone).
     Động tác: Quaternius Universal Animation Library (CC0), chuyển sang xương VRoid bằng tools/build-vrm-anim.mjs → assets3d/vrm/anim.json. */
  var VR = { anim: null, wait: [], base: {}, q: {}, clips: {}, fail: 0 }, NEAR2 = 14 * 14;
  var H_PEOPLE = 1.22 / 1.6;   // tỉ lệ: người cao 1,6 m ≈ 1,22 đơn vị (cỡ tấm giấy người cũ)
  /* màu riêng từng người: m mẫu, hair / top / bottom nhân màu (1 = giữ nguyên) */
  /* màu áo (top), quần / váy (bottom), tóc (hair) là màu giữa của vải sau khi nhuộm; tông màu nước của tranh */
  var LOOK = {
    me_m: { m: 'c' }, me_f: { m: 'a' },
    emma: { m: 'a', top: 0x8fb4dc }, lily: { m: 'a', top: 0xe8a6b4, hair: 0x8a5a3a }, rosa: { m: 'a', top: 0xe0b850, hair: 0x5a3a2a, bottom: 0x7a5a40 },
    anna: { m: 'a', top: 0xf0ece4, bottom: 0x5a6a8a }, mom: { m: 'a', top: 0xe8b890 }, mia: { m: 'b' }, nora: { m: 'b', top: 0x7ab89a, hair: 0xa8784a },
    pat: { m: 'a', top: 0xc8a0c8, hair: 0x3a2a24 }, kim: { m: 'a', top: 0x9ad0c0 }, zoe: { m: 'b', top: 0xe8a860 }, lee: { m: 'b', top: 0x80a8d0, hair: 0x6a3a28 },
    ivy: { m: 'b', top: 0xf0d890, hair: 0xc8a068 }, grace: { m: 'a', top: 0x4a6a9a, bottom: 0x3a4a6a, hair: 0x3a2a24 },
    tom: { m: 'c', top: 0x5a7aa8 }, sam: { m: 'c', top: 0xf0ece4, bottom: 0xe8e4dc }, leo: { m: 'c', top: 0xa87850, hair: 0x5a3a28 }, ben: { m: 'c', top: 0x5a86c8, hair: 0x6a4a34 },
    carlos: { m: 'c', top: 0xc06a40, hair: 0x4a3020 }, dan: { m: 'c', top: 0x3a5078, bottom: 0x2a3448 }, owen: { m: 'c', top: 0x6a9a5a, bottom: 0x5a4a3a },
    jake: { m: 'c', top: 0xd08a50, hair: 0x8a5a30 }, ray: { m: 'c', top: 0x8a8aa0, hair: 0xa8a098 }, grant: { m: 'c', top: 0x7a6a5a, hair: 0x8a8078 }, tony: { m: 'c', top: 0xb04a4a },
    max: { m: 'c', top: 0xd8a830, hair: 0x9a6a3a }, kai: { m: 'c', top: 0x6a9ad0, hair: 0x3a2a24 },
    // người hướng dẫn đứng trước nhà, thay robot Kai và rồng Tiểu Long (anh Han 18/12/2026): cô Luna ở Brightford, cô Tiểu Vũ ở Trường Lạc trấn
    luna: { m: 'a', top: 0xe08a5c, bottom: 0x4a5a78, hair: 0x7a4a2e }, yu: { m: 'a', top: 0xc8463c, bottom: 0x2e3440, hair: 0x221c1a },
    // Trường Lạc trấn: tóc đen, ông bà tóc bạc
    lin: { m: 'a', top: 0x5a9a8a, bottom: 0x3a4a48, hair: 0x2a2220 }, nainai: { m: 'a', top: 0x8a6ab0, bottom: 0x4a4048, hair: 0xb8b2aa },
    zhao: { m: 'c', top: 0xf0ece4, bottom: 0x4a5468, hair: 0x2a2220 }, xiaomei: { m: 'b', top: 0xe89aa8, hair: 0x2a2220 },
    yeye: { m: 'c', top: 0x6a7a5a, bottom: 0x4a4238, hair: 0xc0bab2 }, shifu: { m: 'c', top: 0x3a6aa0, bottom: 0x3a3a40, hair: 0x2a2220 },
    zhou: { m: 'a', top: 0x2a4a7a, bottom: 0x2a3448, hair: 0x2a2220 }
  };
  var NPC_ACT = { leo: 'fold', rosa: 'talk', carlos: 'phone', ben: 'talk', max: 'fold', dan: 'idle', yeye: 'fold', shifu: 'phone', lin: 'talk', nainai: 'talk' };
  var WALK_LOOK = [{ m: 'a', top: 0xd88a8a }, { m: 'c', top: 0x7a9a6a, bottom: 0x5a5048 }, { m: 'b', top: 0x8aa0d0 }, { m: 'c', top: 0xc89a60, hair: 0x6a4028 },
    { m: 'a', top: 0x80b8c8, hair: 0x4a3024 }, { m: 'b' }, { m: 'c', top: 0xe0dcd0, bottom: 0x4a5a7a, hair: 0x8a5a30 }, { m: 'a', top: 0xb090c0, bottom: 0x6a5a7a }];
  var WALK_LOOK_ZH = [{ m: 'a', top: 0xd86a6a, hair: 0x2a2220 }, { m: 'c', top: 0x5a7a9a, bottom: 0x3a3a40, hair: 0x2a2220 }, { m: 'b', top: 0xf0d890, hair: 0x2a2220 },
    { m: 'c', top: 0xe0dcd0, bottom: 0x4a5a7a, hair: 0x2a2220 }, { m: 'a', top: 0x7ab89a, hair: 0x3a2a24 }, { m: 'b', top: 0x9ab0d8, hair: 0x2a2220 },
    { m: 'c', top: 0xc08a50, hair: 0x2a2220 }, { m: 'a', top: 0xe8b0c0, bottom: 0x5a4a5a, hair: 0x2a2220 }];
  R3.LOOK = LOOK;
  function look(id) { return LOOK[id] || (/[aeiy]$/.test(id) ? { m: 'a', top: 0xa8b8d8 } : { m: 'c' }); }

  function vrmLib(cb) {
    if (VR.anim) { cb(); return; }
    VR.wait.push(cb); if (VR.wait.length > 1) return;
    G.loadScript('vendor/three-vrm.min.js', function () {
      var fl = new THREE.FileLoader(); fl.setResponseType('json');
      fl.load(url('vrm/anim.json'), function (j) { VR.anim = j; var q = VR.wait; VR.wait = []; q.forEach(function (f) { f(); }); },
        null, function () { VR.fail = 1; });
    });
  }
  /* mẫu gốc: đọc tệp một lần, giữ ẩn làm nguồn chép */
  function vrmBase(m, cb) {
    if (VR.base[m]) { cb(VR.base[m]); return; }
    if (VR.q[m]) { VR.q[m].push(cb); return; }
    VR.q[m] = [cb];
    vrmLib(function () {
      if (!loader) loader = new THREE.GLTFLoader();
      loader.load(url('vrm/' + m + '.vrm'), function (g) {
        // VRoid stores the shape names on each primitive. Older GLTFLoader
        // builds only read mesh extras and give those shapes numeric keys.
        var shapes;
        g.parser.json.meshes.some(function(mesh){
          var p=mesh.primitives[0],names=p.extras&&p.extras.targetNames;
          if(names&&names.some(function(n){return /EYE_Close$/.test(n);})){shapes=names;return true;}
        });
        if(shapes)g.scene.traverse(function(part){
          if(!part.morphTargetInfluences||part.morphTargetInfluences.length!==shapes.length)return;
          part.morphTargetDictionary={};
          shapes.forEach(function(n,i){part.morphTargetDictionary[n]=i;});
        });
        var V = window.THREE_VRM;
        V.VRM.from(g, { materialImporter: new V.VRMMaterialImporter({ encoding: THREE.sRGBEncoding }) }).then(function (v) {
          v.scene.traverse(function (o) { if (o.isMesh) { o.castShadow = true; o.frustumCulled = false; } });
          try { mergeSkin(v.scene); } catch (e) { if (window.console) console.warn('gộp lưới VRM lỗi', m, e); }
          VR.base[m] = v; var q = VR.q[m]; VR.q[m] = []; q.forEach(function (f) { f(v); });
        }, function (e) { VR.fail = 1; if (window.console) console.warn('VRM lỗi', m, e); });
      }, null, function (e) { VR.fail = 1; if (window.console) console.warn('VRM lỗi', m, e); });
    });
  }
  /* gộp lưới người VRoid (đo 29/12/2026: tóc VRoid tách 74 mảnh, mỗi người ~100 lưới, 9 người trong tầm nhìn = 1.700 lần vẽ mỗi khung):
     các mảnh cùng cha, cùng bộ xương, cùng chất liệu, cùng kiểu thuộc tính, không có hình miệng / chớp mắt thì gộp thành một lưới.
     Giữ nguyên số liệu thô (màu đỉnh, trọng số xương dạng số nguyên chuẩn hoá) nên hình không đổi. */
  function mergeSkin(root) {
    var buck = {}, keys = [];
    root.traverse(function (o) {
      if (!o.isSkinnedMesh || !o.geometry || !o.geometry.index || !o.parent) return;
      var g = o.geometry, ma = g.morphAttributes, k;
      for (k in ma) if (ma.hasOwnProperty(k) && ma[k].length) return;
      var ic = g.index.count, full = true;
      for (k = 0; k < g.groups.length; k++) if (g.groups[k].start !== 0 || g.groups[k].count < ic) full = false;
      if (!full) return;   // mỗi chất liệu phải phủ cả lưới (kiểu viền MToon); lưới chia đoạn thì để nguyên
      var mats = Array.isArray(o.material) ? o.material : [o.material], names = Object.keys(g.attributes).sort();
      var key = o.parent.uuid + '|' + o.skeleton.bones.map(function (b) { return b.id; }).join(',') + '|' + mats.map(function (m) { return m.type + ':' + m.name; }).join(',') + '|' + g.groups.length + '|' +
        names.map(function (n) { var a = g.attributes[n]; return n + a.itemSize + (a.normalized ? 'n' : '') + (a.isInterleavedBufferAttribute ? a.data.array : a.array).constructor.name; }).join(',') + '|' +
        o.matrix.elements.map(function (e) { return e.toFixed(4); }).join(',') + o.bindMatrix.elements.map(function (e) { return e.toFixed(4); }).join(',');
      if (!buck[key]) { buck[key] = []; keys.push(key); }
      buck[key].push(o);
    });
    var saved = 0;
    keys.forEach(function (key) {
      var L = buck[key]; if (L.length < 2) return;
      var g0 = L[0].geometry, names = Object.keys(g0.attributes), nv = 0, ni = 0;
      L.forEach(function (o) { nv += o.geometry.attributes.position.count; ni += o.geometry.index.count; });
      var m = new THREE.BufferGeometry(), I = nv > 65535 ? new Uint32Array(ni) : new Uint16Array(ni), oi = 0, ov = 0;
      names.forEach(function (n) {
        var a0 = g0.attributes[n], sz = a0.itemSize, Ctor = (a0.isInterleavedBufferAttribute ? a0.data.array : a0.array).constructor, arr = new Ctor(nv * sz), p = 0;
        L.forEach(function (o) {
          var a = o.geometry.attributes[n], c = a.count, i;
          for (i = 0; i < c; i++) {
            arr[p++] = a.getX(i); if (sz > 1) arr[p++] = a.getY(i); if (sz > 2) arr[p++] = a.getZ(i); if (sz > 3) arr[p++] = a.getW(i);
          }
        });
        m.setAttribute(n, new THREE.BufferAttribute(arr, sz, a0.normalized));
      });
      L.forEach(function (o) {
        var ix = o.geometry.index, c = ix.count, i;
        for (i = 0; i < c; i++) I[oi + i] = ix.getX(i) + ov;
        oi += c; ov += o.geometry.attributes.position.count;
      });
      m.setIndex(new THREE.BufferAttribute(I, 1));
      for (var q = 0; q < g0.groups.length; q++) m.addGroup(0, ni, g0.groups[q].materialIndex);
      m.computeBoundingSphere(); m.computeBoundingBox();
      L[0].geometry = m;
      for (var j = 1; j < L.length; j++) L[j].parent.remove(L[j]);
      saved += L.length - 1;
    });
    return saved;
  }
  R3._mergeSkin = mergeSkin;
  /* chép nhân vật: dùng chung lưới và chất liệu, xương riêng */
  function pairs(a, b, f) { f(a, b); for (var i = 0; i < a.children.length; i++) pairs(a.children[i], b.children[i], f); }
  function skClone(src) {
    var cl = src.clone(true), map = [], i;
    pairs(src, cl, function (a, b) { map.push([a, b]); });
    function to(o) { for (var k = 0; k < map.length; k++) if (map[k][0] === o) return map[k][1]; return o; }
    pairs(src, cl, function (a, b) {
      if (!b.isSkinnedMesh) return;
      var sk = a.skeleton.clone();
      sk.bones = a.skeleton.bones.map(to);
      b.bind(sk, a.bindMatrix);
    });
    return { o: cl, to: to };
  }
  /* màu riêng cho mỗi người: nhuộm lại ảnh áo, quần, tóc theo độ sáng (giữ nếp vải, bóng tóc;
     chi tiết có màu như nơ, khuy giữ nguyên). Ảnh gốc áo VRoid màu đen / kem nên nhân màu không đổi được */
  var MCACHE = {}, TCACHE = {};
  var wardrobe={
    top:{d:[0x334973,'stripe'],bf:[0x973b50,'diamond'],sh:[0x24756d,'check'],bm:[0x37516c,'stripe'],sk:[0x88462e,'diamond'],hm:[0x76849c,'band'],b:[0x564567,'band']},
    bottom:{a:[0x476d96],b:[0xd49299],d:[0x384b71,'stripe'],bf:[0x8f3348,'check'],sh:[0x246861,'diamond'],c:[0x57604b],bm:[0x394c68,'stripe'],hm:[0x996e4c,'check'],sk:[0x555368,'fine']},
    shoes:{d:[0x873a41],bf:[0x412934],sh:[0x805438],bm:[0x784632],hm:[0x272c43],sk:[0x476277]}
  };
  function recolor(tex, rgb, all, print) {
    var key = tex.uuid + '_' + rgb + (all ? 'h' : '')+(print||'');
    if (TCACHE[key]) return TCACHE[key];
    var im = tex.image, w = im && (im.width || im.videoWidth), h = im && im.height;
    if (!w || !h) return tex;
    var cv = document.createElement('canvas'); cv.width = w; cv.height = h;
    var cx = cv.getContext('2d'); cx.drawImage(im, 0, 0);
    var D; try { D = cx.getImageData(0, 0, w, h); } catch (e) { return tex; }
    var d = D.data, n = d.length, i, hist = [], lo, hi, cnt = 0, acc = 0, k;
    for (i = 0; i < 64; i++) hist.push(0);
    for (i = 0; i < n; i += 4) if (d[i + 3] > 40) { hist[((d[i] * 0.3 + d[i + 1] * 0.59 + d[i + 2] * 0.11) / 4.05) | 0]++; cnt++; }
    for (k = 0; k < 64 && acc < cnt * 0.04; k++) acc += hist[k]; lo = k * 4.05;
    for (acc = 0, k = 63; k > 0 && acc < cnt * 0.04; k--) acc += hist[k]; hi = Math.max(lo + 30, k * 4.05);
    var tr = (rgb >> 16) & 255, tg = (rgb >> 8) & 255, tb = rgb & 255;
    for (i = 0; i < n; i += 4) {
      if (d[i + 3] < 8) continue;
      var r = d[i], g = d[i + 1], b = d[i + 2], mx = Math.max(r, g, b), mn = Math.min(r, g, b);
      // Preserve colourful trim gradually, without a hard mask across dark folds.
      var keep=all?0:Math.max(0,Math.min(1,(mx-mn-.31*mx)/48))*Math.max(0,Math.min(1,(mx-42)/64));
      var l = (r * 0.3 + g * 0.59 + b * 0.11 - lo) / (hi - lo); l = l < 0 ? 0 : l > 1 ? 1 : l;
      if(print && keep<.4){
        var u=(i/4%w)/w*16,v=Math.floor(i/4/w)/h*16,dx=u%1,dy=v%1;
        var ink=print==='diamond'?((Math.floor(u+v)+Math.floor(u-v))&1?-.24:.15):
          print==='check'?(dx<.1||dy<.1?.37:dx<.45||dy<.45?-.2:0):
          print==='band'?(v%4<.36?.38:0):print==='fine'?(dx<.06?.29:0):dy<.14?.37:dy<.23?-.18:0;
        l=Math.max(0,Math.min(1,l+ink));
      }
      var f = 0.62 + 0.62 * l, wt = l > 0.74 ? (l - 0.72) * 1.6 : 0;
      d[i] = Math.min(255, r*keep+(1-keep)*(tr * f * (1 - wt) + 250 * wt));
      d[i + 1] = Math.min(255, g*keep+(1-keep)*(tg * f * (1 - wt) + 246 * wt));
      d[i + 2] = Math.min(255, b*keep+(1-keep)*(tb * f * (1 - wt) + 238 * wt));
    }
    cx.putImageData(D, 0, 0);
    var t = tex.clone(); t.image = cv; t.needsUpdate = true;
    return (TCACHE[key] = t);
  }
  function tintMats(o, m, L) {
    var key = m + (L.hair || 1) + '_' + (L.top || 1) + '_' + (L.bottom || 1) + '_' + (L.shoes || 1) + '_' + (L.eye || 1);
    var skinMaps={},age=L.ageStyle,head=age&&o.getObjectByName('J_Bip_C_Head'),mature=age==='mid'||age==='older';
    if(head&&!head.userData.ageApplied){
      head.userData.ageApplied=true;
      head.scale.x*=age==='young'?1.055:mature?1.018:1;
      head.scale.y*=age==='young'?.975:mature?1.055:1;
    }
    if (!L.av&&!age&&!L.skin&&key === m + '1_1_1_1_1') return;
    var cache = L.av ? {} : MCACHE[key] || (MCACHE[key] = {});
    o.traverse(function (x) {
      if (!x.isMesh) return;
      var arr = Array.isArray(x.material) ? x.material : [x.material];
      var out = arr.map(function (mt) {
        var nm = mt.name || '', hair = /HAIR/.test(nm), c = hair ? L.hair : /Tops|Onepice|Accessory/.test(nm) ? L.top : /Bottoms/.test(nm) ? L.bottom : /Shoes/.test(nm) ? L.shoes : /EyeIris/.test(nm) ? L.eye : null;
        // Preserve hair ornaments even when the source labels every material HAIR.
        if(hair && L.av && /^(f_03|e_03|d_02|sh_02|b_0[3456]|hf_EAR)$/.test(L.av.toc+'_'+nm.split('_').pop())) return mt;
        var slot=kindOf(nm),design=L.av&&wardrobe[slot]&&wardrobe[slot][L.av[slot==='top'?'ao':slot==='bottom'?'quan':'giay']];
        if(/Accessory/.test(nm))return mt;
        if(design&&!c)c=design[0];
        var skin=/Face_00_SKIN|Body_00_SKIN/i.test(nm)&&(L.skin||mature);
        if (!c&&!skin) return mt;
        if (cache[mt.uuid]) return cache[mt.uuid];
        var n = mt.clone();
        ['map', 'shadeTexture', 'normalMap', 'rimTexture', 'sphereAdd', 'emissiveMap', 'outlineWidthTexture', 'receiveShadowTexture', 'shadingGradeTexture', 'uvAnimMaskTexture'].forEach(function (k) { if (mt[k]) n[k] = mt[k]; });
        if(skin&&mt.map){
          if(skinMaps[mt.map.uuid])n.map=skinMaps[mt.map.uuid];
          else {
          var pic=mt.map.image,cn=document.createElement('canvas'),ctx=cn.getContext('2d');
          cn.width=Math.min(pic.width,1024);cn.height=Math.min(pic.height,1024);
          ctx.scale(cn.width,cn.height);ctx.drawImage(pic,0,0,1,1);
          if(L.skin){ctx.globalCompositeOperation='multiply';ctx.fillStyle='#'+('000000'+L.skin.toString(16)).slice(-6);ctx.fillRect(0,0,1,1);}
          if(mature&&/Face/i.test(nm)){
            ctx.globalCompositeOperation='source-over';ctx.lineCap='round';ctx.lineWidth=.0028;
            ctx.strokeStyle=age==='older'?'rgba(114,57,44,.31)':'rgba(126,64,45,.17)';
            [1,-1].forEach(function(s){
              ctx.save();ctx.translate(.5,0);ctx.scale(s,1);
              function arc(a,b,d,e,f,g){ctx.beginPath();ctx.moveTo(a,b);ctx.quadraticCurveTo(d,e,f,g);ctx.stroke();}
              arc(.21,.563,.229,.565,.244,.579);arc(.209,.575,.221,.58,.232,.595);
              arc(.048,.694,.083,.72,.083,.772);
              if(age==='older'){arc(.104,.61,.16,.639,.194,.607);arc(.005,.389,.07,.38,.123,.397);}
              ctx.restore();
            });
          }
          ctx.globalCompositeOperation='destination-in';ctx.drawImage(pic,0,0,1,1);
          n.map=mt.map.clone();if(THREE.Source)n.map.source=new THREE.Source(cn);else n.map.image=cn;n.map.needsUpdate=true;
          skinMaps[mt.map.uuid]=n.map;
          }
          if(mt.shadeTexture)n.shadeTexture=n.map;
        }else if (mt.map) n.map = recolor(mt.map, c, hair || /EyeIris/.test(nm),design&&design[1]);
        if (!skin&&mt.shadeTexture) n.shadeTexture = mt.shadeTexture === mt.map ? n.map : recolor(mt.shadeTexture, c, hair,design&&design[1]);
        n.shouldApplyUniforms = true;
        if (n.updateVRMMaterials) n.updateVRMMaterials(0);   // MToon: đẩy ảnh, màu mới vào shader
        cache[mt.uuid] = n;
        return n;
      });
      x.material = Array.isArray(x.material) ? out : out[0];
    });
  }
  /* tóc, váy đung đưa cho bản chép: dựng lại spring bone theo xương của bản chép */
  function springs(v, to) {
    var list = [];
    if (!v.springBoneManager) return list;
    v.springBoneManager.springBoneGroupList.forEach(function (gr) {
      gr.forEach(function (sb) {
        list.push(new window.THREE_VRM.VRMSpringBone(to(sb.bone), { radius: sb.radius, stiffnessForce: sb.stiffnessForce, gravityDir: sb.gravityDir.clone(),
          gravityPower: sb.gravityPower, dragForce: sb.dragForce, colliders: (sb.colliders || []).map(to) }));
      });
    });
    return list;
  }
  /* ---------- nhân vật tự tạo (anh Han 18/12/2026: "tự chọn nam nữ, nhiều kiểu tóc, áo, quần, nón, giày, nhiều nét mặt, 3D hết"):
     thân mẫu A (nữ) / C (nam), ghép tóc, áo / váy, quần, giày tách từ các mẫu VRoid (game/assets3d/av/<mẫu>_<phần>.glb,
     tools/build-avatar.mjs) theo tên xương: xương cùng tên dùng của thân, xương tóc thiếu chép sang dưới đầu. Chất liệu
     MToon chép từ thân (cùng kiểu tóc / áo / quần / giày), thay ảnh của phần. Nón (assets3d/av/hat) gắn vào xương đầu. ---------- */
  var PARTS = {};
  function partLoad(id, cb) {
    var c = PARTS[id];
    if (c && c.g) { cb(c.g); return; }
    if (c) { c.q.push(cb); return; }
    c = PARTS[id] = { q: [cb] };
    function done(g) { c.g = g; var q = c.q; c.q = []; q.forEach(function (f) { f(g); }); }
    if (!loader) loader = new THREE.GLTFLoader();
    loader.load(url('av/' + id + '.glb'), done, null, function () { done({ scene: new THREE.Group(), fail: 1 }); });
  }
  function matOf(x) { var m = Array.isArray(x.material) ? x.material[0] : x.material; return m || {}; }
  function kindOf(n) { return /HAIR/.test(n) ? 'hair' : /_(Tops|Onepice|Accessory)/.test(n) ? 'top' : /_Bottoms/.test(n) ? 'bottom' : /_Shoes/.test(n) ? 'shoes' : ''; }
  function mtoonFrom(base, pm) {
    if (!base) return pm;
    var n = base.clone();
    ['map', 'shadeTexture', 'normalMap', 'rimTexture', 'sphereAdd', 'emissiveMap', 'outlineWidthTexture', 'receiveShadowTexture', 'shadingGradeTexture', 'uvAnimMaskTexture'].forEach(function (k) { if (base[k]) n[k] = base[k]; });
    var t = pm.map || null;
    n.map = t; n.shadeTexture = t; n.normalMap = null; n.emissiveMap = null;
    if (n.color && n.color.isVector4) n.color.set(1, 1, 1, n.color.w); else if (n.color && n.color.setRGB) n.color.setRGB(1, 1, 1);
    n.shouldApplyUniforms = true; if (n.updateVRMMaterials) n.updateVRMMaterials(0);
    return n;
  }
  // AV: { g: 'f' | 'm', toc, ao, quan, giay: mã mẫu; mu: mã nón; mat: biểu cảm } → danh sách tệp cần tải
  R3.avParts = function (AV) {
    var out = [];
    if (AV.toc) out.push(AV.toc + '_hair');
    if (AV.ao) out.push(AV.ao + '_top');
    if (AV.quan && !R3.avDress(AV.ao)) out.push(AV.quan + '_bottom');
    if (AV.giay) out.push(AV.giay + '_shoes');
    return out.filter(function (id) { return !G.AV_PARTS || G.AV_PARTS.parts[id]; });
  };
  R3.avDress = function (ao) { return ao === 'e' || ao === 'f' || ao === 'g'; };   // váy liền: không mặc quần
  function assemble(o, v, to, AV, cb) {
    var ids = R3.avParts(AV), left = ids.length + (AV.mu ? 1 : 0), got = {};
    if (!left) { cb([]); return; }
    ids.forEach(function (id) { partLoad(id, function (g) { got[id] = g; if (!--left) go(); }); });
    if (AV.mu) partLoad('hat/' + AV.mu, function (g) { got.hat = g; if (!--left) go(); });
    function go() {
      var names = {}, base = {}, drop = [], kinds = {};
      o.traverse(function (x) { if (x.name && !names[x.name]) names[x.name] = x; });
      ids.forEach(function (id) { if (!got[id] || got[id].fail) return; kinds[id.split('_')[1]] = 1; });
      if (kinds.top && R3.avDress(AV.ao)) kinds.bottom = 1;
      o.traverse(function (x) {
        if (!x.isMesh) return;
        var k = kindOf(matOf(x).name || '');
        if (k && !base[k]) base[k] = matOf(x);
        if (k && (kinds[k] || (k === 'hair' && kinds.hair))) drop.push(x);
      });
      if (!base.top) base.top = base.bottom;
      drop.forEach(function (x) { x.parent.remove(x); });
      // xương J_Bip / J_Adj dùng của thân; xương phụ J_Sec (tóc, ngực, váy) trùng tên giữa các mẫu nên mỗi phần chép riêng
      var local = {}, hairBones = {};
      function need(b) {
        var n = b.name, sec = /^J_Sec/.test(n);
        if (local[n]) return local[n];
        if (!sec && names[n]) return names[n];
        if (!sec && (!b.parent || !b.parent.parent)) return o;
        var p = b.parent ? need(b.parent) : o, nb = new THREE.Bone(); nb.name = n;
        nb.position.copy(b.position); nb.quaternion.copy(b.quaternion); nb.scale.copy(b.scale);
        p.add(nb); local[n] = nb; return nb;
      }
      ids.forEach(function (id) {
        var g = got[id]; if (!g || g.fail) return;
        local = {}; if (/_hair$/.test(id)) hairBones = local;
        var list = []; g.scene.traverse(function (x) { if (x.isSkinnedMesh) list.push(x); });
        list.forEach(function (m,partIndex) {
          var k = kindOf(matOf(m).name || '') || id.split('_')[1], mt = mtoonFrom(base[k] || base.top, m.material);
          mt.name = k==='hair'||k==='top' ? matOf(m).name : (base[k] && base[k].name) || mt.name;
          // First six primitives of hf include both outer ears and inserts.
          if(id==='hf_hair'&&partIndex<6)mt.name+='_EAR';
          var nm = new THREE.SkinnedMesh(m.geometry, mt);
          nm.name = m.name; nm.frustumCulled = false; nm.castShadow = true;
          o.add(nm); o.updateMatrixWorld(true);
          nm.bind(new THREE.Skeleton(m.skeleton.bones.map(need), m.skeleton.boneInverses), m.bindMatrix);
        });
      });
      // lò xo tóc mới: theo nhóm của mẫu tóc, va chạm dùng của thân
      var sb = [], hid = AV.toc, SP = G.AV_PARTS && hid && G.AV_PARTS.springs[hid], cols = [];
      if (v.springBoneManager) v.springBoneManager.colliderGroups.forEach(function (cg) { (cg.colliders || []).forEach(function (m) { cols.push(to(m)); }); });
      o.updateMatrixWorld(true);
      if (SP) SP.forEach(function (gr) {
        gr.bones.forEach(function (bn) {
          var r = hairBones[bn]; if (!r) return;
          r.traverse(function (b) {
            if (!b.isBone) return;
            sb.push(new window.THREE_VRM.VRMSpringBone(b, { radius: gr.r, stiffnessForce: gr.k, gravityDir: new THREE.Vector3(gr.gd[0], gr.gd[1], gr.gd[2]),
              gravityPower: gr.gp, dragForce: gr.dr, colliders: cols }));
          });
        });
      });
      if(/^(bf|sh|hm)$/.test(AV.giay)){
        var tall=AV.giay==='bf',len=tall?.232:AV.g==='m'?.125:.105;
        var leather=new THREE.MeshStandardMaterial({color:AV.bootColor||wardrobe.shoes[AV.giay][0],roughness:.55});
        if(leather.color.convertSRGBToLinear&&!THREE.SRGBColorSpace)leather.color.convertSRGBToLinear();
        var trim=new THREE.MeshStandardMaterial({color:0xb59356,metalness:.35});
        ['leftFoot','rightFoot'].forEach(function(side){
          var foot=to(v.humanoid.getBoneNode(side));if(!foot)return;
          var boot=new THREE.Group(),wide=AV.g==='m'?.063:tall?.056:.042;
          boot.position.copy(foot.position);
          boot.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),foot.position.clone().normalize().negate());
          function section(y,h,r,t,m){
            var tube=new THREE.Mesh(new THREE.CylinderGeometry(r,t,h,24),m);
            tube.scale.z=1.12;tube.position.y=y;boot.add(tube);
          }
          section(len/2-.014,len+.028,wide,AV.g==='m'?.053:.036,leather);
          section(len-.006,.021,wide+.003,wide+.003,leather);
          section(len-.015,.004,wide+.004,wide+.004,trim);
          foot.parent.add(boot);
        });
      }
      if (got.hat && !got.hat.fail) hatOn(o, names, AV, got.hat);
      cb(sb, !!kinds.hair);
    }
  }
  /* nét mặt: hình mặt VRoid (Fcl_ALL_…) giữ ở mức nhẹ; chớp mắt vẫn chạy riêng */
  // Use only morphs retained in the mobile VRM export.
  R3.FACES={binh:{},vui:{ALL_Joy:.43,MTH_I:.52},cuoi:{ALL_Joy:.94},
    ngac:{MTH_O:.95,MTH_A:.18},ngau:{EYE_Close_L:.96,MTH_I:.18},
    tram:{EYE_Close_L:.68,EYE_Close_R:.68,MTH_U:.34}};
  function face(c,AV){
    var F=R3.FACES[AV.mat]||{};
    c.o.traverse(function(x){
      if(!x.isMesh||!x.morphTargetDictionary)return;
      x.morphTargetInfluences=x.morphTargetInfluences.slice();
      Object.keys(x.morphTargetDictionary).forEach(function(n){
        var key=n.split('Fcl_')[1];
        if(key)x.morphTargetInfluences[x.morphTargetDictionary[n]]=F[key]||0;
      });
    });
  }
  /* nón: chuẩn rộng 1, đáy giữa ở gốc (tools/art/hat2glb.py); s rộng so với đầu, y cao trên xương đầu, z lùi, rx nghiêng, c màu */
  // Head-local fit. The cap mesh runs along X, the other brims along Z.
  var HAT = {
    cap:{s:.35,y:.132,z:-.044,ry:-Math.PI/2},
    beret:{s:.26,y:.119,z:0,rx:-.08},
    cloche:{s:.296,y:.122,z:0},
    straw:{s:.433,y:.124,z:0,c:0xe2c48a},
    tophat:{s:.338,y:.125,z:0},
    grad:{s:.337,y:.116,z:0},
    phones:{s:.245,y:-.014,z:0},
    hardhat:{s:.322,y:.114,z:0},
    flatcap:{s:.325,y:.084,z:-.018,c:0x6a5a48},
    elf:{s:.255,y:.116,z:0},
    nonla:{s:.36,y:.052,z:0}
  };
  R3.HAT = HAT;
  var HAT_GRAY_MAPS = {};
  function neutralHatMap(map) {
    if (!map || !map.image || !THREE.CanvasTexture) return map;
    var key = map.uuid || map.image.src || '';
    if (key && HAT_GRAY_MAPS[key]) return HAT_GRAY_MAPS[key];
    try {
      var image = map.image, canvas = document.createElement('canvas');
      canvas.width = image.width || image.videoWidth || 0; canvas.height = image.height || image.videoHeight || 0;
      if (!canvas.width || !canvas.height) return map;
      var ctx = canvas.getContext('2d'); ctx.drawImage(image, 0, 0, canvas.width, canvas.height);
      var pixels = ctx.getImageData(0, 0, canvas.width, canvas.height), p = pixels.data;
      for (var i = 0; i < p.length; i += 4) {
        var y = Math.round(p[i] * 0.2126 + p[i + 1] * 0.7152 + p[i + 2] * 0.0722);
        p[i] = p[i + 1] = p[i + 2] = 156 + Math.round(y * .39);
      }
      ctx.putImageData(pixels, 0, 0);
      var gray = new THREE.CanvasTexture(canvas);
      gray.wrapS = map.wrapS; gray.wrapT = map.wrapT; gray.repeat.copy(map.repeat); gray.offset.copy(map.offset);
      gray.magFilter = map.magFilter; gray.minFilter = map.minFilter; gray.generateMipmaps = map.generateMipmaps;
      if (THREE.SRGBColorSpace) gray.colorSpace = THREE.SRGBColorSpace; else if (THREE.sRGBEncoding) gray.encoding = THREE.sRGBEncoding;
      gray.needsUpdate = true;
      if (key) HAT_GRAY_MAPS[key] = gray;
      return gray;
    } catch (e) { return map; }
  }
  // Constrain only the crown after skinning so loose ends can still swing.
  function fitCrown(root,av) {
    if(!av)return;
    var style=av.toc||(av.g==='m'?'c':'a'),covered=!!HAT[av.mu]&&av.mu!=='phones';
    var shape={
      c:'hp.x*=1.10;hp.x+=.015*smoothstep(.13,.20,hp.y);hp.y+=.019*smoothstep(.145,.20,hp.y);',
      bm:'float lift=smoothstep(.135,.20,hp.y);hp.xz*=1.08;hp.y+=lift*(.043+.007*sin(hp.x*100.));hp.x-=lift*.018;',
      hm:'hp.y+=.042*smoothstep(.11,.21,hp.y);hp.x*=1.12;',
      sk:'hp.x+=.044*smoothstep(.11,.20,hp.y);hp.y+=.034*smoothstep(.07,.20,hp.y)*(.55+.45*sin(60.*hp.x));'
    }[style];
    var head=root.getObjectByName('J_Bip_C_Head');
    if(!head)return;
    if(!covered&&style==='bf'){
      var mat=new THREE.MeshStandardMaterial({color:av.dye||0xa9a9a9,roughness:.82});
      if(mat.color.convertSRGBToLinear&&!THREE.SRGBColorSpace)mat.color.convertSRGBToLinear();
      var ball=new THREE.SphereGeometry(1,24,16);
      [-1,1].forEach(function(side){
        for(var i=-2;i<=2;i++){
          var knot=new THREE.Mesh(ball,mat),size=.055-.005*i*i;
          knot.scale.set(size,.027,size);
          knot.position.set(side*(.092+i*.006),.171+i*.017,.034);
          knot.rotation.z=-side*.34;head.add(knot);
        }
      });
    }
    if(!covered&&!shape)return;
    root.traverse(function(mesh){
      if(!mesh.isSkinnedMesh || !/HAIR/.test(matOf(mesh).name))return;
      var matrix=new THREE.Matrix4(), back=new THREE.Matrix4(), before=mesh.onBeforeRender;
      mesh.onBeforeRender=function(){
        before.apply(this,arguments);
        matrix.copy(head.matrixWorld).invert().multiply(mesh.matrixWorld);
        back.copy(matrix).invert();
      };
      function fit(m){
        var copy=m.clone(), compile=m.onBeforeCompile;
        copy.customProgramCacheKey=function(){return m.customProgramCacheKey()+'-crown-'+(covered?'hat':style);};
        copy.onBeforeCompile=function(sh,renderer){
          compile.call(copy,sh,renderer);
          sh.uniforms.intoHead={value:matrix};sh.uniforms.outOfHead={value:back};
          sh.vertexShader='uniform mat4 intoHead, outOfHead;\n'+sh.vertexShader.replace('#include <skinning_vertex>',[
            '#include <skinning_vertex>',
            'vec3 hp=(intoHead*vec4(transformed,1.)).xyz;',
            covered?'float tuck=smoothstep(.095,.138,hp.y);':shape,
            covered?'hp.xz*=mix(1.,min(1.,.093/max(.001,length(hp.xz))),tuck);':'',
            covered?'hp.y=min(hp.y,.157);':'',
            'transformed=(outOfHead*vec4(hp,1.)).xyz;'
          ].join('\n'));
        };
        return copy;
      }
      mesh.material=Array.isArray(mesh.material)?mesh.material.map(fit):fit(mesh.material);
    });
  }
  function hatOn(o, names, AV, g) {
    var head = names.J_Bip_C_Head; if (!head) return;
    var H = HAT[AV.mu] || { s: 0.25, y: 0.12, z: 0 }, h = g.scene.clone(true), w = new THREE.Group();
    h.traverse(function (x) { if (x.isMesh) {
      x.castShadow = true;
      if (Array.isArray(x.material)) x.material = x.material.map(function (m) { return m.clone(); }); else x.material = x.material.clone();
      var chosen = AV.mauMu;
      (Array.isArray(x.material) ? x.material : [x.material]).forEach(function (m) {
        if (chosen && m.color) {
          // Hat textures are already colored; neutralize their hue first so the chosen swatch wins.
          if (m.map) m.map = neutralHatMap(m.map);
          m.vertexColors = false; m.color.setHex(chosen); if (m.color.convertSRGBToLinear && !THREE.SRGBColorSpace) m.color.convertSRGBToLinear(); m.needsUpdate = true;
        } else if (H.c && m.color) { m.color.setHex(H.c); m.needsUpdate = true; }
      });
    } });
    h.scale.setScalar(H.s); if(AV.mu==='beret')h.scale.y*=1.25; h.rotation.set(H.rx || 0, H.ry || 0, 0);
    // Allow room for long fringes without moving the brim down over the eyes.
    var fringe = /^(sk|hm|f)$/.test(AV.toc) && /^(hardhat|cap|cloche|flatcap)$/.test(AV.mu);
    if (fringe) { h.scale.x *= 1.025; h.scale.z *= 1.04; }
    w.add(h); w.position.set(0, H.y + (fringe ? .003 : 0), H.z);
    w.quaternion.premultiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(0,0,0,'YXZ')));
    head.updateWorldMatrix(true,false);
    w.name='avatarHat'; head.add(w);
  }
  /* động tác (dựng một lần cho mỗi mẫu): anim.json lưu độ xoay từng xương theo khung */
  function clipsFor(v, m) {
    if (VR.clips[m]) return VR.clips[m];
    var J = VR.anim, H = v.humanoid, nb = J.bones.length, out = {};
    var nodes = J.bones.map(function (b) { return H.getBoneNode(b); });
    var hips = H.getBoneNode('hips'), h0 = hips.position.clone();
    Object.keys(J.clips).forEach(function (k) {
      var c = J.clips[k]; if (!c) return;
      var times = [], f, tracks = [];
      for (f = 0; f <= c.n; f++) times.push(f * c.d / c.n);
      nodes.forEach(function (nd, bi) {
        if (!nd) return;
        var vals = [];
        for (f = 0; f <= c.n; f++) { var o = ((f % c.n) * nb + bi) * 4; vals.push(c.q[o], c.q[o + 1], c.q[o + 2], c.q[o + 3]); }
        tracks.push(new THREE.QuaternionKeyframeTrack(nd.name + '.quaternion', times, vals));
      });
      var pv = [];
      for (f = 0; f <= c.n; f++) { var o2 = (f % c.n) * 3; pv.push(h0.x + c.p[o2], h0.y + c.p[o2 + 1], h0.z + c.p[o2 + 2]); }
      tracks.push(new THREE.VectorKeyframeTrack(hips.name + '.position', times, pv));
      out[k] = new THREE.AnimationClip(k, c.d, tracks);
    });
    VR.clips[m] = out;
    return out;
  }
  // The street and indoor renderers maintain different light and shadow arrays.
  // VRM shader uniforms must not be overwritten by the other WebGL context.
  var roomMaterials=new WeakMap();
  function roomMaterial(mt){
    if(!mt||!mt.isShaderMaterial)return mt;
    if(roomMaterials.has(mt))return roomMaterials.get(mt);
    var copy=mt.clone();
    ['map','shadeTexture','normalMap','rimTexture','sphereAdd','emissiveMap','outlineWidthTexture','receiveShadowTexture','shadingGradeTexture','uvAnimMaskTexture'].forEach(function(k){
      if(mt[k])copy[k]=mt[k];
    });
    if(typeof copy.shadeToony==='number'){
      var skin=/_SKIN/.test(mt.name),cloth=/Tops|Bottoms|Onepice/.test(mt.name);
      copy.shadeToony=skin?.08:cloth?.16:.38;
      copy.shadeShift=skin?-.12:-.04;
      if(skin)copy.shadeColor.set(.87,.64,.58,1);
      if(cloth)copy.shadeColor.set(.78,.79,.86,1);
    }
    copy.shouldApplyUniforms=true;
    if(copy.updateVRMMaterials)copy.updateVRMMaterials(0);
    roomMaterials.set(mt,copy);
    return copy;
  }
  function indoorSkin(root){
    root.traverse(function(m){
      if(m.isMesh)m.material=Array.isArray(m.material)?m.material.map(roomMaterial):roomMaterial(m.material);
    });
  }
  function char(L, gx, gy, pk, indoor) {
    var c = { g: indoor ? new THREE.Group() : holder(gx, gy, 0), x: indoor ? 0 : gx * A.U, z: indoor ? 0 : gy * A.U, yaw: 0, want: 0, act: null, acts: {}, sp: 0, blinkT: 1 + Math.random() * 3, L: L };
    c.blob = indoor ? new THREE.Group() : A.blob(0.24); c.blob.position.set(c.x, 0.012, c.z);
    vrmBase(L.m, function (v) {
      var k = skClone(v.scene), o = k.o;
      o.rotation.y = Math.PI;   // VRM 0.x nhìn về -z: quay lại cho mặt nhìn +z như người khác
      o.scale.setScalar(H_PEOPLE);
      // Tỉ lệ trưởng thành. Chỉnh trên xương bản sao để giữ nguyên lưới gốc và chuyển động tóc.
      var head=k.to(v.humanoid.getBoneNode('head'));
      if(head){
        head.scale.multiplyScalar(.89);
        head.scale.x*=.966;
      }
      c.head=head;
      c.eyes=[];
      ['leftEye','rightEye'].forEach(function(name){
        var eye=v.humanoid.getBoneNode(name);
        if(!eye)return;
        var bone=k.to(eye);
        bone.scale.y*=.94;
        c.eyes.push({node:bone,base:bone.quaternion.clone()});
      });
      c.phase=Math.random()*6.283;
      c.tempo=.95+.09*Math.random();
      c.motion=0;
      c.trunk=k.to(v.humanoid.getBoneNode('chest'));
      if(c.trunk)c.trunk.scale.x*=1.045;
      c.g.add(o); c.o = o;
      c.g.updateMatrixWorld(true);   // spring bone đo độ dài tóc theo toạ độ thế giới (đã thu nhỏ)
      if (L.av) { o.visible = false; assemble(o, v, k.to, L.av, function (sb, newHair) { try { mergeSkin(o); } catch (e) {} tintMats(o, L.m + '_av' + (c.avN = (c.avN || 0) + 1) + Math.random(), L); if(indoor)indoorSkin(o); fitCrown(o,L.av); face(c, L.av); o.visible = true; c.sb = springs(v, k.to).filter(function (b) { return !newHair || !/J_Sec_Hair/.test(b.bone.name); }).concat(sb); }); }
      else {tintMats(o, L.m, L);if(indoor)indoorSkin(o);}
      if (!c.sb) c.sb = springs(v, k.to);
      c.legs = ['leftUpperLeg', 'leftLowerLeg', 'rightUpperLeg', 'rightLowerLeg', 'leftFoot', 'rightFoot', 'spine', 'hips', 'leftUpperArm', 'leftLowerArm', 'leftHand', 'rightUpperArm', 'rightLowerArm', 'rightHand', 'chest', 'neck', 'leftMiddleProximal', 'rightMiddleProximal'].map(function (b) { return k.to(v.humanoid.getBoneNode(b)); });
      c.fingers=[];c.indexBase=[];
      if(indoor){
        ['left','right'].forEach(function(side){
          ['Index','Middle','Ring','Little'].forEach(function(digit){
            ['Proximal','Intermediate','Distal'].forEach(function(joint){
              var bone=v.humanoid.getBoneNode(side+digit+joint);
              if(bone){
                var finger=k.to(bone);
                if(digit==='Index'&&joint==='Proximal')c.indexBase[side==='left'?0:1]=finger;
                c.fingers.push({bone:finger,rest:finger.quaternion.clone(),base:finger.quaternion.clone(),right:side==='right'});
              }
            });
          });
        });
      }
      c.features=[];
      o.traverse(function(x){
        if(!x.isMesh||!x.morphTargetDictionary)return;
        var keys=x.morphTargetDictionary,part={mesh:x};
        Object.keys(keys).forEach(function(n){
          if(/EYE_Close$/.test(n))part.lid=keys[n];
          if(/MTH_O$/.test(n))part.o=keys[n];
          if(/MTH_A$/.test(n))part.lip=keys[n];
          if(/MTH_I$/.test(n))part.wide=keys[n];
          if(/MTH_U$/.test(n))part.round=keys[n];
          if(/ALL_Joy$/.test(n))part.smile=keys[n];
        });
        if(part.lid===undefined)return;
        x.morphTargetInfluences=x.morphTargetInfluences.slice();
        c.features.push(part);
      });
      if (pk) pickable(o, pk);
      c.mix = new THREE.AnimationMixer(o);
      var cl = clipsFor(v, L.m);
      for (var a in cl) c.acts[a] = c.mix.clipAction(cl[a]);
      c.mix.update(Math.random() * 2);
      play(c, c.moving ? 'walk' : c.base0 || 'idle');
    });
    if (!indoor) CHARS.push(c);
    return c;
  }
  function expression(c,dt,talking,smiling){
    if(!c.features||!c.features.length)return;
    c.blinkT-=dt;
    var lid=Math.min(1,Math.max(0,1.25-Math.abs(c.blinkT+.081)/.082));
    if(c.blinkT<-.19)c.blinkT=2.3+Math.random()*3.6;
    // Small, independent eye fixations, with a pause during each blink.
    var follow=1-Math.exp(-dt*16);
    c.fixTime=(c.fixTime||0)-dt;
    if(c.fixTime<=0&&lid<.2){
      c.fixTime=.65+Math.random()*2.4;
      c.aimX=(Math.random()-.5)*.087;
      c.aimY=(Math.random()-.5)*.04;
    }
    c.eyeX=(c.eyeX||0)*(1-follow)+((c.aimX||0)+(c.look||0)*.19)*follow;
    c.eyeY=(c.eyeY||0)*(1-follow)+((c.aimY||0)+(c.reading||0))*follow;
    for(var ei=0;ei<c.eyes.length;ei++){
      var eye=c.eyes[ei];eye.node.quaternion.copy(eye.base);
      eye.node.rotateY(c.eyeX);eye.node.rotateX(c.eyeY);
    }
    var soft=1-Math.exp(-dt*36),mouth=G.classSpeech&&G.classSpeech(c.speaker);
    c.voice=mouth?(c.voice||0)*(1-soft)+mouth.a*soft:0;
    c.warm=(c.warm||0)*(1-soft)+(smiling?.13:0)*soft;
    for(var j=0;j<c.features.length;j++){
      var f=c.features[j],weights=f.mesh.morphTargetInfluences;
      var pose=c.L.av&&R3.FACES[c.L.av.mat],rest=pose?Math.max(0,1-c.voice*4):0;
      weights[f.lid]=lid;
      if(f.o!==undefined)weights[f.o]=rest?rest*(pose.MTH_O||0):0;
      if(f.lip!==undefined)weights[f.lip]=c.voice+(rest?rest*(pose.MTH_A||0):0);
      if(f.wide!==undefined)weights[f.wide]=mouth?mouth.i:rest?rest*(pose.MTH_I||0):0;
      if(f.round!==undefined)weights[f.round]=mouth?mouth.u:rest?rest*(pose.MTH_U||0):0;
      if(f.smile!==undefined)weights[f.smile]=pose?(pose.ALL_Joy||0)*rest:c.warm;
    }
  }
  function play(c, k) {
    if (c.act === k || !c.acts[k]) return;
    var nx = c.acts[k], old = c.act && c.acts[c.act];
    var gait = /^(walk|jog|run)$/;
    var stride = old && gait.test(k) && gait.test(c.act);
    nx.reset();
    // Giữ cùng pha chân khi chuyển tốc độ, không bước lại từ đầu chu kỳ.
    if (stride) nx.time = (old.time / old.getClip().duration % 1) * nx.getClip().duration;
    nx.play();
    if (old) nx.crossFadeFrom(old, stride ? 0.16 : 0.22, false);
    c.act = k;
  }
  function turn(c, dt) {
    var d = c.want - c.yaw; while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI;
    c.yaw += d * (1 - Math.exp(-dt * (c.npc ? 10 : 14)));
    c.g.rotation.y = c.yaw;
    if (c === ME && c.o) {
      var lean = c.moving && !c.bike && !G.calm() ? Math.max(-0.085, Math.min(0.085, -d * c.sp * 0.045)) : 0;
      c.o.rotation.z += (lean - c.o.rotation.z) * (1 - Math.exp(-dt * 9));
    }
  }
  /* mỗi khung: động tác, chớp mắt; tóc váy đung đưa chỉ cho người ở gần (đỡ nặng máy) */
  var FRU = null, FRM = null, FRS = null, SHADOW2 = 9 * 9;
  function viewUpdate() {
    var cam = A && A.CAM; if (!cam) return;
    if (!FRU) { FRU = new THREE.Frustum(); FRM = new THREE.Matrix4(); FRS = new THREE.Sphere(new THREE.Vector3(), 1.4); }
    FRM.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse); FRU.setFromProjectionMatrix(FRM);
  }
  function inView(x, z) { if (!FRU) return true; FRS.center.set(x, 0.7, z); return FRU.intersectsSphere(FRS); }
  R3.inView = inView;
  var OUTLINE2 = 7 * 7, NOLINE = null;
  function isLine(m) { return m && (m.isOutline || / \(Outline\)$|outline/i.test(m.name || '')); }
  function outline(o, on) {
    if (!NOLINE) NOLINE = new THREE.MeshBasicMaterial({ visible: false });   // chất liệu ẩn: máy bỏ qua đoạn lưới đó
    o.traverse(function (x) {
      if (!x.isMesh || !Array.isArray(x.material)) return;
      var u = x.userData;
      if (!u.mFull || (x.material !== u.mFull && x.material !== u.mLite)) {   // lần đầu, hoặc chất liệu đã đổi (nhuộm màu, thay đồ)
        u.mFull = x.material; u.mLite = x.material.map(function (m) { return isLine(m) ? NOLINE : m; });
      }
      x.material = on ? u.mFull : u.mLite;
    });
  }
  /* mức bóng đổ của người (world3d.js hạ khi máy chậm): bán kính tính bằng đơn vị cảnh */
  R3.setShadowR = function (r) { SHADOW2 = r * r; };
  // Clothing from another rig has secondary bones outside the base animation.
  function followSkirt(c) {
    if(!c.L.av || !c.o.visible)return;
    if(!c.skirt){
      c.skirt=[];
      c.o.traverse(function(b){
        var m=/^J_Sec_([LR])_Skirt(Front|Back|Side)1$/.exec(b.name);
        if(m && b.isBone)c.skirt.push({bone:b,leg:m[1]==='L'?0:2,part:m[2],rest:b.quaternion.clone()});
      });
    }
    if(!c.skirt.length)return;
    var v=new THREE.Vector3();
    c.skirt.forEach(function(item){
      var b=item.bone,leg=c.legs[item.leg];
      v.copy(c.legs[item.leg+1].position).normalize().applyQuaternion(leg.quaternion);
      var angle=Math.atan2(-v.z,-v.y);
      if(item.part==='Front')angle=Math.max(0,angle-.09)*.7;
      else if(item.part==='Back')angle=Math.min(0,angle)*.8;
      else angle*=.36;
      b.quaternion.copy(item.rest);
      b.rotateX(Math.max(-.9,Math.min(1.48,angle)));
      b.rotateZ(Math.max(-.65,Math.min(.65,v.x*.72)));
      b.updateMatrixWorld(true);
    });
  }
  function animate(c, dt, FX, FZ) {
    if (!c.mix) return;
    var dx = c.x - FX, dz = c.z - FZ, d2 = dx * dx + dz * dz, near = c.me || d2 < NEAR2;
    // ngoài khung nhìn của camera thì không vẽ, không tính động tác (người VRoid tắt frustumCulled vì khung bao lưới da không đúng)
    if(c.bike&&c.bike.car&&c.bike.ready&&c.mount==null){c.o.visible=false;return;}
    c.o.visible = c.me || ((near || d2 < NEAR2 * 2.2) && inView(c.x, c.z));
    // bóng đổ chỉ cho người ở gần: mỗi người đổ bóng là vẽ thêm một lượt mọi lưới của người đó
    var sh = c.me || d2 < SHADOW2;
    if (c.o.visible && sh !== c.sh) { c.sh = sh; c.o.traverse(function (x) { if (x.isMesh) x.castShadow = sh; }); }
    // viền nét vẽ MToon chỉ cho người ở gần: viền là một lượt vẽ lại cả người (gấp đôi tam giác), đứng xa không thấy rõ
    var ol = false;
    if (c.o.visible && ol !== c.ol) { c.ol = ol; outline(c.o, ol); }
    // đỡ giật: người khuất tầm không tính động tác; người ở tầm trung tính nửa nhịp (cộng dồn thời gian)
    c.acc = (c.acc || 0) + dt;
    if (!c.o.visible) return;
    if (!near) { c.odd = !c.odd; if (c.odd) return; }
    dt = Math.min(c.acc, 0.25); c.acc = 0;
    if (c.q0) for (var j = 0; j < c.legs.length; j++) if (c.legs[j]) c.legs[j].quaternion.copy(c.q0[j]);   // bỏ độ xoay đạp xe của khung trước
    c.mix.update(dt);
    if(!c.bike && near && c.legs[15]){
      c.phase+=dt*c.tempo;
      c.legs[15].rotateY(.045*Math.sin(c.phase*1.57));
      if(c.trunk)c.trunk.rotateX(.016*Math.sin(c.phase*2.3));
    }
    if (c.me && !c.bike && (G.jumpLift || G.jumpBend)) {
      // Gập chân khi lấy đà, vung tay theo quỹ đạo và hấp thụ lực khi đáp.
      var lift = G.jumpLift || 0, knee = lift * 0.48 + (G.jumpBend || 0) * 0.65;
      c.q0 = c.legs.map(function (b) { return b && b.quaternion.clone(); });
      for (var s = 0; s < 2; s++) {
        var leg = c.legs[s * 2], shin = c.legs[s * 2 + 1], arm = c.legs[8 + 3 * s];
        if (leg) leg.rotateX(knee * (s ? 0.65 : 0.92));
        if (shin) shin.rotateX(-knee * 1.25);
        if (arm) arm.rotateZ((s ? 1 : -1) * lift * 0.55);
      }
    }
    if(c.bike&&c.mount!=null&&(c.bike.ready||c.bike.mix))mounting(c);
    else if(c.bike&&c.bike.mix&&c.bike.push)walkCycle(c,dt);
    else if (c.bike && c.bike.mix) { pedal(c, dt); seatFix(c); lean(c); feet(c); grip(c, 0); grip(c, 1); } else if (!(c.me && (G.jumpLift || G.jumpBend))) c.q0 = null;
    if (!near) return;
    c.g.updateMatrixWorld(true);
    for (var i = 0; i < c.sb.length; i++) c.sb[i].update(dt);
    followSkirt(c);
    expression(c,dt,false,!c.me&&d2<5&&!c.moving);
  }

  /* ---------- xem trước nhân vật ở màn tạo nhân vật: một canvas riêng, vuốt để xoay, đứng theo động tác chờ ---------- */
  // Một cảnh trực giao dùng chung cho người trong nhà. Vẽ theo thứ tự sâu của bàn ghế.
  var roomView;
  R3.roomFrame = function () {
    if (!window.THREE || !window.WebGLRenderingContext) return null;
    if (!roomView) {
      var rr = new THREE.WebGLRenderer({ alpha: true, antialias: true });
      rr.outputEncoding = THREE.sRGBEncoding;
      var sc = new THREE.Scene(), cam = new THREE.OrthographicCamera(0, 8, 0, -8, 0.1, 40);
      cam.position.z = 16;
      sc.add(new THREE.HemisphereLight(0xfff6ec, 0x657698, 0.98));
      var sun = new THREE.DirectionalLight(0xffead3, 0.88); sun.position.set(-2, 4, 3); sc.add(sun);
      var cast = {}, slots = [], last = 0, sheet = document.createElement('canvas'), size = 192;
      function frame() {
        var now = performance.now(), dt = Math.min(0.08, (now - last) / 1000);
        if (dt < 0.033) return;
        last = now;
        var rows = Math.max(1, Math.ceil(slots.length / 4));
        if (sheet.height !== rows * size) {
          sheet.width = size * 4; sheet.height = rows * size; rr.setSize(sheet.width, sheet.height, false);
          cam.bottom = -2 * rows; cam.updateProjectionMatrix();
        }
        slots.forEach(function (c) {
          c.g.visible = !!c.used;
          c.used = false;
          if (!c.g.visible || !c.mix) return;
          play(c, c.move ? 'walk' : 'idle');
          c.mix.update(dt);
          var delta = c.want - c.yaw;
          c.yaw += Math.atan2(Math.sin(delta), Math.cos(delta)) * (1 - Math.exp(-dt * 16));
          c.g.rotation.y = c.yaw;
          if (c.sit) {
            c.legs[0].rotation.x = c.legs[2].rotation.x = -1.42;
            c.legs[1].rotation.x = c.legs[3].rotation.x = 1.42;
          }
        });
        rr.render(sc, cam);
        var ink = sheet.getContext('2d'); ink.clearRect(0, 0, sheet.width, sheet.height); ink.drawImage(rr.domElement, 0, 0);
      }
      function put(ctx, key, x, y, height, dir, moving, sit, idx) {
        var c = cast[key], user = key === 'me', look = user ? JSON.stringify(G.S.ngoai) : '';
        if (!c || c.look !== look) {
          var n = c ? c.slot : slots.length;
          if (c) sc.remove(c.pivot);
          var L = user && G.S.ngoai ? R3.avLook(G.S.ngoai) : user ? LOOK.me_m : LOOK[key] || WALK_LOOK[(idx || 0) % WALK_LOOK.length];
          c = char(L, 0, 0, null, true); c.slot = n; c.look = look;
          c.pivot = new THREE.Group(); c.pivot.position.set(1 + n % 4 * 2, -1.73 - Math.floor(n / 4) * 2, 0);
          c.pivot.rotation.x = 0.29; c.pivot.add(c.g); sc.add(c.pivot);
          cast[key] = slots[n] = c;
        }
        c.used = true; c.move = moving; c.sit = sit;
        c.want = dir === 'up' ? Math.PI : dir === 'left' ? -1.57 : dir === 'right' ? 1.57 : 0;
        if (!c.started || sit) { c.yaw = c.want; c.started = true; }
        var w = height * 1.68, sy = Math.floor(c.slot / 4) * size;
        if (sy >= sheet.height) return;
        ctx.save();
        if (sit) { ctx.beginPath(); ctx.rect(x - w / 2, y - w, w, w + 5); ctx.clip(); }
        ctx.drawImage(sheet, c.slot % 4 * size, sy, size, size, x - w / 2, y - w * 0.865 + (sit ? height * 0.27 : 0), w, w);
        ctx.restore();
      }
      roomView = { frame: frame, put: put };
    }
    roomView.frame(); return roomView.put;
  };
  function schoolLook(id,idx) {
    var l = id === 'me' ? (G.S.ngoai ? R3.avLook(G.S.ngoai) : LOOK.me_m) : LOOK[id] || WALK_LOOK[idx%WALK_LOOK.length];
    if(id==='zhang')l=R3.avLook({g:'f',toc:'a',ao:'d',quan:'d',giay:'b',mauToc:0x352728,mauAo:0x71435b,mat:'binh'});
    if(/^(li|chen|principal_li)$/.test(id))l=R3.avLook({g:'m',toc:'c',ao:'hm',quan:'bm',giay:'c',mauToc:id==='principal_li'?0x83786b:0x272328,mauAo:id==='chen'?0x3f5754:0x3c4863});
    if(id==='nora' || id==='wang') l=R3.avLook({g:'f',toc:id==='nora'?'a':'sh',ao:'a',quan:'a',giay:'b',mauToc:id==='nora'?0x50352a:0x29242b,mauAo: id==='nora'?0x346862:0x943e32,mat:'vui'});
    if(/^(tom|leo|ken)$/.test(id))l=R3.avLook({g:'m',toc:id==='tom'?'hm':'c',ao:id==='ken'?'bm':'hm',quan:'bm',giay:'sk',mauToc:id==='tom'?0x322626:id==='ken'?0x221e1d:0x624130,mauAo:id==='tom'?0x687b86:0x4d555b,mat:'binh'});
    if(/^(lily|ana|mai)$/.test(id))l=R3.avLook({g:'f',toc:id==='ana'?'sh':id==='mai'?'a':'d',ao:id==='mai'?'d':'sh',quan:'d',giay:'b',mauToc:id==='ana'?0x372932:id==='lily'?0x815137:0x37201e,mauAo:id==='lily'?0x824751:0x415573,mat:'vui'});
    if(l.m==='b' && id!=='me') l={m:'a',top:l.top||0x508478,hair:0x523629};
    return l;
  }
  R3.student = function(id,idx) {
    var c = char(schoolLook(id,idx),0,0,null,true);
    var faculty=Object.keys(G.ROOM_TEACHER||{}).some(function(room){return G.ROOM_TEACHER[room]===id;});
    c.g.scale.setScalar(id==='me'?1.36:faculty&&idx===0?1.42:1.315+idx%3*.035);
    return c;
  };
  function directBone(c, i, end, x, y, z) {
    var b=c.legs[i], to=c.legs[end];
    if (!b || !to) return;
    var from=to.getWorldPosition(new THREE.Vector3()).sub(b.getWorldPosition(new THREE.Vector3()));
    aim(b,from,new THREE.Vector3(x,y,z).applyQuaternion(c.g.quaternion));
  }
  R3.studyPose = function(c,dir,moving,sat,raise,dt,me) {
    c.want=dir==='up'?Math.PI:dir==='right'?Math.PI/2:dir==='left'?-Math.PI/2:0;
    if (!c.begun) { c.yaw=c.want; c.begun=true; }
    if(c.point) c.want=-1.04*c.point;
    turn(c,dt);
    if(!c.mix)return;
    if(c.relaxed)c.fingers.forEach(function(f){f.bone.quaternion.copy(f.base);});
    if(c.rest) c.legs.forEach(function(b,i){if(b)b.quaternion.copy(c.rest[i]);});
    c.phase+=dt*c.tempo;
    c.motion+=((moving?1:0)-c.motion)*(1-Math.exp(-dt*10));
    play(c,moving?'walk':'idle');
    if(c.acts.walk)c.acts.walk.timeScale=(me?1.24:.96)*c.tempo;
    c.mix.update(dt);
    c.reading=sat&&raise<.1?.055*Math.max(0,Math.sin(c.phase*.88)):0;
    expression(c,dt,c.teaching||raise>.72,c.teaching||raise>.45||(!me&&!moving&&!sat&&Math.sin(c.phase*.81)>.48));
    if(!c.shadowSet && c.o.visible) {
      c.shadowSet=true;outline(c.o,false);
      c.o.traverse(function(m){if(m.isMesh)m.castShadow=true;});
    }
    if(!c.rest)c.rest=c.legs.map(function(b){return b && b.quaternion.clone();});
    c.legs.forEach(function(b,i){if(b)c.rest[i].copy(b.quaternion);});
    var breath=Math.sin(c.phase*2.18), glance=Math.sin(c.phase*.97);
    c.legs[14].rotateX(.015*breath+.048*c.motion);
    var look=c.attention||0;
    c.look=(c.look||0)+(look-(c.look||0))*(1-Math.exp(-5*dt));
    c.legs[15].rotateY((.056*glance+c.look)*(1-c.motion));
    c.legs[15].rotateZ(.023*Math.sin(c.phase*.73)*(1-c.motion));
    if(c.teaching)c.legs[15].rotateX(.035*Math.sin(c.phase*4.6)+.045*breath);
    c.legs[6].rotateZ(.013*glance);
    var v=c.seatK===undefined?(sat?1:0):c.seatK;
    c.seatK=v+=(Number(!!sat)-v)*(1-Math.exp(-dt*11));
    c.relaxed=v>.01;
    if(c.relaxed)c.fingers.forEach(function(f){
      f.base.copy(f.bone.quaternion);
      f.bone.quaternion.slerp(f.rest,v*.99);
    });
    c.g.position.y=me?(G.jumpLift*.81-G.jumpBend*.12):0;
    c.g.updateMatrixWorld(true);
    if(v>.01) {
      var hips=c.legs[7].getWorldPosition(new THREE.Vector3());
      c.g.position.y+=(.554-hips.y)*v;
      c.legs[6].rotateX((.105+.026*breath)*v);
      var k=Math.max(0,Math.min(1,raise)); k=k*k*(3-2*k);
      // Đặt chân ở sàn, tay trái tựa vở, tay phải di chuyển theo nhịp ghi bài.
      var writing=Math.min(1,Math.max(0,.5+1.6*Math.sin(c.phase*.88)));
      c.legs[15].rotateX((.02+.235*writing+.025*glance)*(1-k)*v-.075*k);
      c.legs[14].rotateY(-.075*k);
      c.g.updateMatrixWorld(true);
      for(var j=0;j<2;j++){
        var sign=j?-1:1, f=j?k:0, arm=8+j*3, L=c.legs;
        var toe=new THREE.Vector3(sign*.135,.096,(c.L.m==="c"?.515:.43)+.035*j).applyQuaternion(c.g.quaternion);
        toe.x+=c.g.position.x;toe.z+=c.g.position.z;
        var foot=L[j+4].getWorldPosition(new THREE.Vector3()).lerp(toe,v);
        ik(c,L[j*2],L[j*2+1],L[j+4],foot,.07*sign,.25,1);
        var note=writing*Math.sin(c.phase*8.9), lift=Math.sin(f*Math.PI);
        var reach=new THREE.Vector3(sign*(.185+.19*f+.08*lift)+.011*note*j,
          .866+.003*note*j+.531*f,.35-.217*f+.104*lift+.006*glance);
        reach.applyQuaternion(c.g.quaternion);
        reach.x+=c.g.position.x;reach.z+=c.g.position.z;
        var wrist=L[arm+2].getWorldPosition(new THREE.Vector3()).lerp(reach,v);
        ik(c,L[arm],L[arm+1],L[arm+2],wrist,sign*(.46+.48*f),.14,-.85);
        if(L[16+j]){
          directBone(c,arm+2,16+j,-sign*.32,-.07+1.06*f,1-.86*f);
          // Roll around the wrist axis until the index finger faces the book spine.
          if(c.indexBase[j]&&f<.95){
            var center=L[16+j].getWorldPosition(new THREE.Vector3());
            var axis=center.clone().sub(L[arm+2].getWorldPosition(new THREE.Vector3())).normalize();
            var edge=c.indexBase[j].getWorldPosition(new THREE.Vector3()).sub(center).projectOnPlane(axis).normalize();
            var inward=new THREE.Vector3(-sign,.06,0).applyQuaternion(c.g.quaternion).projectOnPlane(axis).normalize();
            var roll=Math.atan2(axis.dot(edge.clone().cross(inward)),edge.dot(inward));
            aim(L[arm+2],edge,edge.clone().applyAxisAngle(axis,roll*(1-f)*v));
          }
        }
      }
        } else if(c.point) {
      var gesture=c.point;
      directBone(c,11,12,-.2-.71*gesture,-1+1.27*gesture,.12-.93*gesture);
      directBone(c,12,13,-.1-.51*gesture,-.76+1.46*gesture,.36-1.14*gesture);
      c.legs[14].rotateY(-gesture*.25);
      c.legs[15].rotateY(gesture*.48);
    } else if(me && G.jumpLift) {
      c.legs[0].rotateX(-.53*G.jumpLift); c.legs[1].rotateX(.83*G.jumpLift);
      c.legs[3].rotateX(.5*G.jumpLift); c.legs[8].rotateX(.42*G.jumpLift); c.legs[11].rotateX(-.62*G.jumpLift);
    }
    c.g.updateMatrixWorld(true);
    if(c.sb) for(var i=0;i<c.sb.length;i++) c.sb[i].update(dt);
    followSkirt(c);
  };
  // Each swing crosses two treads, while the other foot stays planted.
  R3.holdAward=function(c){
    if(!c.mix)return;
    c.g.updateMatrixWorld(true);
    for(var j=0;j<2;j++){
      var side=j?-1:1,arm=8+j*3,L=c.legs;
      var hand=new THREE.Vector3(side*.215,1.07,.292).applyQuaternion(c.g.quaternion);
      hand.x+=c.g.position.x;hand.z+=c.g.position.z;
      ik(c,L[arm],L[arm+1],L[arm+2],hand,side*.5,-1,-.51);
    }
  };
  R3.freeThrow=function(c,lift){
    if(!c.mix)return;
    c.g.updateMatrixWorld(true);
    for(var j=0;j<2;j++){
      var sign=j?-1:1,arm=8+j*3,L=c.legs;
      var hand=new THREE.Vector3(sign*.137,1.17+.69*lift,.37-.1*lift).applyQuaternion(c.g.quaternion);
      hand.x+=c.g.position.x;hand.z+=c.g.position.z;
      ik(c,L[arm],L[arm+1],L[arm+2],hand,sign*.43,-1,-.4);
    }
  };
  R3.carryTray=function(c,tray,x){
    tray.quaternion.copy(c.g.quaternion);
    tray.position.set(-x,.12,.39-6.75).applyQuaternion(c.g.quaternion);
    tray.position.x+=c.g.position.x;tray.position.z+=c.g.position.z;
    if(!c.mix)return;
    c.g.updateMatrixWorld(true);
    for(var j=0;j<2;j++){
      var sign=j?-1:1,arm=8+j*3,L=c.legs;
      var wrist=new THREE.Vector3(sign*.28,.94,.34).applyQuaternion(c.g.quaternion);
      wrist.x+=c.g.position.x;wrist.z+=c.g.position.z;
      ik(c,L[arm],L[arm+1],L[arm+2],wrist,sign*.55,-1,-.37);
    }
  };
  R3.eatPose=function(c,t){
    if(!c.mix||!c.seatK)return;
    var L=c.legs,v=c.seatK,beat=.5-.5*Math.cos(t*2.78),k=beat*beat*(3-2*beat);
    L[15].rotateX(-.12*v*(1-k));
    c.g.updateMatrixWorld(true);
    var wrist=new THREE.Vector3(-.11+.07*k,.99+.26*k,.43-.28*k).applyQuaternion(c.g.quaternion);
    wrist.x+=c.g.position.x;wrist.z+=c.g.position.z;
    ik(c,L[11],L[12],L[13],L[13].getWorldPosition(new THREE.Vector3()).lerp(wrist,v),-.35,-1,-.48);
  };
  R3.pressLift=function(c,a){
    if(!c.mix)return;
    var L=c.legs,t=Math.min(1,a.t/a.duration),blend=Math.min(1,Math.sin(Math.PI*t)*1.22);
    blend=blend*blend*(3-2*blend);
    L[15].rotateY(.41*blend);
    L[14].rotateY(.24*blend);
    c.g.updateMatrixWorld(true);
    var arm=L[8].getWorldPosition(new THREE.Vector3()).x>14.14?8:11;
    var wrist=L[arm+2].getWorldPosition(new THREE.Vector3());
    wrist.lerp(new THREE.Vector3(14.69,.85+.087*a.level,2.36),blend);
    ik(c,L[arm],L[arm+1],L[arm+2],wrist,.35,-1,-.5);
    c.g.updateMatrixWorld(true);
  };
  R3.stairPose=function(c,a){
    if(!c.mix || a.t<.48)return;
    var u=a.progress,beat=Math.min(11,Math.floor(u)),t=u-beat,s=t*t*(3-2*t);
    var dir=a.down?-1:1,base=a.down?11:0,L=c.legs,arc=Math.sin(Math.PI*t);
    var support=base+dir*beat,reach=base+dir*Math.min(11,beat+1);
    var rear=base+dir*Math.max(0,beat-1),side=beat%2?1:-1;
    var height=support+.5*((rear-support)*(1-s)+(reach-support)*s);
    c.yaw=c.g.rotation.y=a.down?0:Math.PI;
    c.g.position.x=1.16+side*.036*Math.cos(t*Math.PI)*dir;
    c.g.position.y=.161*height-.091+.021*arc;
    L[6].rotateX(.095);L[14].rotateY(.065*side*Math.cos(t*Math.PI));
    c.g.updateMatrixWorld(true);
    var feet=[],maxDrop=0;
    for(var i=0;i<2;i++){
      var sign=i?-1:1,swing=i===beat%2;
      var forward=swing?rear+(reach-rear)*s:support;
      var up=a.down?t*t:1-(1-t)*(1-t);
      var y=swing?rear+(reach-rear)*up:support;
      var foot=new THREE.Vector3(1.16-dir*sign*.103,.096+.161*y+(swing?.119*arc:0),6.895-.245*forward);
      var hip=L[i*2].getWorldPosition(new THREE.Vector3()),knee=L[i*2+1].getWorldPosition(new THREE.Vector3());
      var ankle=L[4+i].getWorldPosition(new THREE.Vector3()),len=hip.distanceTo(knee)+knee.distanceTo(ankle)-.006;
      var dz=hip.z-foot.z,dx=hip.x-foot.x;
      maxDrop=Math.max(maxDrop,hip.y-foot.y-Math.sqrt(Math.max(.001,len*len-dz*dz-dx*dx)));
      feet.push(foot);
    }
    c.g.position.y-=maxDrop;c.g.updateMatrixWorld(true);
    for(i=0;i<2;i++){
      ik(c,L[i*2],L[i*2+1],L[4+i],feet[i],i?-.05:.05,0,1);
      var rot=L[4+i].parent.getWorldQuaternion(new THREE.Quaternion()).invert();
      L[4+i].quaternion.copy(rot.multiply(c.g.quaternion)).multiply(c.rest[4+i]);
    }
    c.g.updateMatrixWorld(true);
  };
  R3.preview = function (cv, onReady) {
    var r = new THREE.WebGLRenderer({ canvas: cv, antialias: true, alpha: true });
    r.outputEncoding = THREE.sRGBEncoding; r.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
    var sc = new THREE.Scene(), cam = new THREE.PerspectiveCamera(24, 1, 0.05, 30), holderG = new THREE.Group();
    sc.add(holderG);
    sc.add(new THREE.HemisphereLight(0xeaf4ff, 0x3a4a66, 0.85));
    var dl = new THREE.DirectionalLight(0xfff4e8, 0.9); dl.position.set(1.2, 2.4, 3); sc.add(dl);
    var rim = new THREE.DirectionalLight(0x7fe8ff, 0.55); rim.position.set(-2, 1.6, -2.5); sc.add(rim);
    var male = false, focus = 0, cur = null, mix = null, sb = [], yaw = 0.12, want = 0.12, alive = true, last = 0, gen = 0, zoom = 0, blink = { t: 2, f: null, i: 0 };
    function size() { var w = cv.clientWidth || 300, h = cv.clientHeight || 400; r.setSize(w, h, false); cam.aspect = w / h; cam.updateProjectionMatrix(); }
    function set(L) {
      var my = ++gen;
      vrmBase(L.m, function (v) {
        if (my !== gen) return;
        var k = skClone(v.scene), o = k.o;
        o.rotation.y = Math.PI; holderG.add(o); holderG.updateMatrixWorld(true);
        o.visible = false;
        function fin(newSb, newHair) {
          if (my !== gen) { holderG.remove(o); return; }
          tintMats(o, L.m + '_pv' + my, L);
          if (L.av) { fitCrown(o,L.av); face({ o: o }, L.av); }
          if (cur) holderG.remove(cur);
          male = L.m === 'c'; cur = o; o.visible = true;
          sb = springs(v, k.to).filter(function (b) { return !newHair || !/J_Sec_Hair/.test(b.bone.name); }).concat(newSb || []);
          mix = new THREE.AnimationMixer(o); var cl = clipsFor(v, L.m); if (cl.idle) mix.clipAction(cl.idle).play();
          blink.f = null; o.traverse(function (x) { if (x.isMesh && x.morphTargetDictionary) for (var nm in x.morphTargetDictionary) if (/EYE_Close$/.test(nm)) { blink.f = x; blink.i = x.morphTargetDictionary[nm]; } });
          if (onReady) onReady();
        }
        if (L.av) assemble(o, v, k.to, L.av, fin); else fin([], false);
      });
    }
    function loop(t) {
      if (!alive) return;
      requestAnimationFrame(loop);
      var dt = Math.min(0.05, last ? (t - last) / 1000 : 0.016); last = t;
      if (!cv.isConnected) { api.dispose(); return; }
      size();
      yaw += (want - yaw) * Math.min(1, dt * 8); holderG.rotation.y = yaw;
      if (mix) mix.update(dt);
      holderG.updateMatrixWorld(true);
      for (var i = 0; i < sb.length; i++) sb[i].update(dt);
      if (blink.f) { blink.t -= dt; var w = blink.t < 0 ? Math.max(0, 1 - Math.abs(blink.t + 0.07) / 0.07) : 0; if (blink.t < -0.14) blink.t = 2 + Math.random() * 3; blink.f.morphTargetInfluences[blink.i] = w; }
      focus += (zoom - focus) * Math.min(1, dt * 10);
      var center = male ? 0.91 : 0.81, target = male ? 1.47 : 1.29;
      var dist = (male ? 5.05 : 4.55) * (1 - focus) + 2.32 * focus;
      var height = center + (target - center) * focus;
      cam.position.set(0, height + 0.09, dist / Math.min(1, cam.aspect * 1.85)); cam.lookAt(0, height, 0);

      r.render(sc, cam);
    }
    // vuốt ngang để xoay người
    var px = null;
    cv.addEventListener('pointerdown', function (e) { px = e.clientX; try { cv.setPointerCapture(e.pointerId); } catch (er) {} });
    cv.addEventListener('pointermove', function (e) { if (px === null) return; want += (e.clientX - px) * 0.012; px = e.clientX; });
    cv.addEventListener('pointerup', function () { px = null; });
    cv.addEventListener('pointercancel', function () { px = null; });
    requestAnimationFrame(loop);
    var api = {
      set: set,
      turn: function (d) { want += d; },
      zoom: function (on) { zoom = on ? 1 : 0; },
      // ảnh chân dung từ chính mô hình (Sảnh, kết quả bài, bản đồ nhỏ): 'full' cả người, 'face' đầu vai; nền trong
      shot: function (kind, S) {
        S = S || 256;
        var y0 = holderG.rotation.y, a0 = cam.aspect;
        holderG.rotation.y = 0; holderG.updateMatrixWorld(true);
        r.setSize(S, S, false); cam.aspect = 1; cam.updateProjectionMatrix();
        if (kind === 'face') { cam.position.set(0, male ? 1.53 : 1.34, 1.48); cam.lookAt(0, male ? 1.51 : 1.32, 0); }   // đầu ở 1/3 trên: bản đồ nhỏ cắt vùng này
        else { cam.position.set(0, 0.92, male ? 4.65 : 4.2); cam.lookAt(0, male ? 0.91 : 0.81, 0); }
        r.render(sc, cam);
        var out = cv.toDataURL('image/webp', 0.85);
        if (out.indexOf('data:image/webp') !== 0) out = cv.toDataURL('image/png');
        holderG.rotation.y = y0; cam.aspect = a0; size();
        return out;
      },
      dispose: function () { alive = false; gen++; if (R3.creator === api) R3.creator = null; try { r.dispose(); if (r.forceContextLoss) r.forceContextLoss(); } catch (e) {} }
    };
    return api;
  };

  /* ---------- chụp chân dung từ mô hình VRoid (tools/art/render-guide.mjs, chạy lúc dựng hình, không dùng trong app):
     o.act động tác, o.t giây trong động tác, o.frame 'full' cả người / 'face' đầu vai, o.size cạnh ảnh, o.joy mức cười, o.yaw quay người ---------- */
  R3.snap = function (L, o, cb) {
    if (!loader) loader = new THREE.GLTFLoader();
    vrmBase(L.m, function (v) {
      var k = skClone(v.scene), ob = k.o, S = o.size || 512;
      tintMats(ob, L.m, L);
      ob.rotation.y = Math.PI + (o.yaw || 0);
      ob.traverse(function (x) {
        if (!x.isMesh || !x.morphTargetDictionary) return;
        x.morphTargetInfluences = x.morphTargetInfluences.slice();
        for (var nm in x.morphTargetDictionary) if (/Fcl_ALL_Joy$/.test(nm)) x.morphTargetInfluences[x.morphTargetDictionary[nm]] = o.joy || 0;
      });
      var sc = new THREE.Scene(); sc.add(ob);
      sc.add(new THREE.HemisphereLight(0xfff6ea, 0xc8b89c, 0.75));
      var dl = new THREE.DirectionalLight(0xfff4e4, 0.85); dl.position.set(1.4, 2.6, 3.2); sc.add(dl);
      var mix = new THREE.AnimationMixer(ob), cl = clipsFor(v, L.m), ac = mix.clipAction(cl[o.act || 'idle'] || cl.idle);
      ac.play(); mix.update(o.t || 0);
      ob.updateMatrixWorld(true);
      var cam = new THREE.PerspectiveCamera(o.frame === 'face' ? 14 : 20, 1, 0.05, 30), hp = new THREE.Vector3();
      k.to(v.humanoid.getBoneNode('head')).getWorldPosition(hp);
      if (o.frame === 'face') { cam.position.set(hp.x, hp.y + 0.08, hp.z + 2.4); cam.lookAt(hp.x, hp.y + 0.05, hp.z); }
      else { var top = hp.y + 0.16, d = (top / 2 + 0.08) / Math.tan(10 * Math.PI / 180); cam.position.set(0, top / 2, d); cam.lookAt(0, top / 2, 0); }
      var r = new THREE.WebGLRenderer({ alpha: true, antialias: true, preserveDrawingBuffer: true });
      r.setSize(S, S); r.setPixelRatio(1); r.outputEncoding = THREE.sRGBEncoding; r.setClearColor(0x000000, 0);
      r.render(sc, cam);
      var out = r.domElement.toDataURL('image/png');
      r.dispose(); if (r.forceContextLoss) r.forceContextLoss();
      cb(out);
    });
  };

  /* ---------- nhân vật của mình: tự tạo (G.S.ngoai, màn tạo nhân vật) hoặc nhân vật có sẵn của bản cũ ---------- */
  R3.avLook = function (N) {
    var base = N.g === 'm' ? 'c' : 'a';
    function own(id) { return id === base ? '' : id; }   // phần của chính thân mẫu: khỏi tải lại
    return { m: base, ageStyle:N.ageStyle, skin:N.skin, hair: N.mauToc || 0, top: N.mauAo || 0, bottom: N.mauQuan || 0, shoes: N.mauGiay || 0, eye: N.mauMat || 0,
      av: { bootColor:N.mauGiay, dye:N.mauToc, g: N.g, toc: own(N.toc), ao: own(N.ao), quan: own(N.quan), giay: own(N.giay), mu: N.mu || '', mauMu: N.mauMu || 0, mat: N.mat || 'binh' } };
  };
  R3.neighbor=function(n,x,z){return char(R3.avLook(n),x/A.U,z/A.U,null);};
  R3.retire = function (c) {
    var i = CHARS.indexOf(c);
    if (i >= 0) CHARS.splice(i, 1);
    if (c.mix) c.mix.stopAllAction();
    if (ME === c) {if(c.bike)R3.setBike(false);ME = null;}
  };
  R3.nearWalker = function () {
    return ME && WALK.some(function (c) { return Math.hypot(c.x - ME.x, c.z - ME.z) < 1.8; });
  };
  R3.player = function () {
    if (G.setBikeK) G.setBikeK(1);   // dựng lại nhân vật (đổi khu, đổi nhân vật): xuống xe
    var who = (G.S && G.S.nhanVat) || 'han';
    var c = char(G.S && G.S.ngoai ? R3.avLook(G.S.ngoai) : who === 'minh' ? { m: 'c', top: 0x5a8ac0 } : who === 'kai' ? LOOK.kai : LOOK.me_m, 0, 0, null);
    c.base = 'r3'; c.S = 120; c.dir = 'down'; c.t = 0; c.me = true;
    ME = c;
    return c;
  };
  var DIRV = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] };
  R3.drawPlayer = function (c, px, pz, moving, edir, dt, hidden) {
    if(metro&&metro.trip){
      var trip=metro.trip,elapsed=performance.now()-(trip.exit||trip.start);
      moving=trip.exit?elapsed<1400:elapsed>380&&elapsed<1680;
      c.sp=1.2;
    }
    if(c.board)advanceBoard(c,dt);
    var dx = px - c.x, dz = pz - c.z, dd = Math.sqrt(dx * dx + dz * dz), v = dt > 0 ? dd / dt : 0;
    c.sp += (Math.min(v, 5) - c.sp) * (1 - Math.exp(-dt * 12));
    if (moving && dd > 1e-4) c.want = Math.atan2(dx, dz);
    else if (!moving && edir && edir !== c.edir) { var q = DIRV[edir] || DIRV.down; c.want = Math.atan2(q[0], q[1]); }
    c.edir = edir;
    c.x = px; c.z = pz; c.moving = moving;
    var lift = c.me ? G.jumpLift || 0 : 0;
    c.g.position.set(px, 0.74 * lift - 0.075 * (c.me && G.jumpBend || 0), pz);
    c.blob.position.set(px, 0.012, pz);
    if (!c.shadowSize) c.shadowSize = c.blob.scale.clone();
    c.blob.scale.copy(c.shadowSize).multiplyScalar(1 - lift * 0.35);
    c.g.visible = c.blob.visible = !hidden;
    if (c.mix) {   // tốc độ đi khớp bước chân: đi bộ ~1,1 đơn vị/giây, chạy bộ ~2,3, chạy nhanh ~3,6
      var k = c.bike && !c.bike.push && (c.mount==null||c.mount>.56) ? 'drive' : !moving ? 'idle' : c.sp > (c.act === 'run' ? 2.9 : 3.2) ? 'run' : c.sp > (c.act === 'walk' ? 1.9 : 1.65) ? 'jog' : 'walk';
      play(c, k);
      if (c.bike && c.acts.drive) { c.acts.drive.timeScale = 0.4; if (c.bike.act) c.bike.act.timeScale = c.sp * BIKE.spin; }
      if (moving && c.acts[k]) c.acts[k].timeScale = Math.max(0.7, Math.min(1.4, c.sp / (k === 'run' ? 3.6 : k === 'jog' ? 2.3 : 1.1)));
    }
  };

  /* ---------- xe đạp (anh Han 18/12/2026: đạp xe dạo phố như GTA) ----------
     Xe đạp hoạt hình của Clint Bellanger (CC-BY 3.0, có xương và động tác đạp, chuyển sang .glb bằng Blender).
     Người ngồi dáng cầm lái ('drive'), hông đặt đúng trên yên (seatFix), cúi lưng (pedal), chân bám bàn đạp và tay nắm tay lái bằng IK hai đoạn (feet, grip); đi nhanh gấp BIKE.k */
  /* số đo từ mô hình (Blender, xe dài len 1,46): giữa yên z -0,29, mặt yên cao 0,81; tay nắm x ±0,34, z 0,26, cao 0,95.
     hy, hz: khớp hông người ngay trên giữa yên (seatFix); gx, gy, gz: giữa tay nắm (grip, lòng bàn tay đặt vào đây);
     fx, fy, fz: cổ chân so với trục bàn đạp (feet) */
  var ME = null, BIKE = R3.BIKE = { k: 2.1, len: 1.46, hy: 0.86, hz: -0.22, gx: 0.3, gy: 0.92, gz: 0.255, fx: 0.15, fy: 0.07, fz: -0.05, spin: 0.62, col: 0x4f9a8c };
  function easeRide(t){t=Math.max(0,Math.min(1,t));return t*t*(3-2*t);}
  function board(c,exit,push){
    var b=c.bike;
    if(!b)return;
    c.board={time:0,exit:exit,push:push,span:b.car?1.55:1.15};
    c.mount=exit?1:0;
    if(!exit)b.push=false;
    c.leanOk=0;
  }
  R3.boarding=function(){return !!(ME&&ME.board);};
  function advanceBoard(c,dt){
    var action=c.board,b=c.bike;
    if(!action||!b)return;
    if(!b.ready&&!b.mix){
      action.wait=(action.wait||0)+dt;
      if(action.wait>6){c.board=null;c.mount=null;setCycle(c,false);G.toast('Chưa tải được xe.');}
      return;
    }
    action.time+=Math.min(dt,.1);
    var p=Math.min(1,action.time/action.span);
    c.mount=action.exit?1-p:p;
    if(p<1)return;
    c.board=null;c.mount=null;
    c.o.position.set(0,0,0);b.h.position.set(0,0,0);
    b.h.rotation.z=0;
    if(b.door){b.door.rotation.y=0;b.door.visible=false;}
    if(action.exit){
      if(action.push){b.push=true;b.h.position.set(.52,0,-.13);G.setBikeK(.62);}
      else{parkVehicle(c);setCycle(c,false);}
    }else G.setBikeK(b.speed);
  }
  function customCar(root,body,style,paint){
    var size=new THREE.Box3().setFromObject(body).getSize(new THREE.Vector3()), trim=parts(root);
    body.traverse(function(m){
      if(m.isMesh&&m.name==='body'&&!Array.isArray(m.material)){
        m.material=m.material.clone();
        m.material.color.setHex(paint);m.material.emissive.setHex(0x10141a);
      }
    });
    trim(0,size.y*.48,size.z*.5,.76,.035,.038,0xc5faff);
    trim(0,size.y*.5,-size.z*.5,size.x*.78,.055,.04,0xe53436);
    if(style==='alpine'){
      [-1,1].forEach(function(s){trim(.39*s,size.y+.04,0,.055,.075,1.36,0x293440);});
      trim(0,size.y+.15,0,.84,.18,1.18,0x434e59);
    }else if(style==='midnight'){
      [-1,1].forEach(function(s){trim(.38*s,size.y*.78,-1.27,.05,.25,.1,0x222632);});
      trim(0,size.y*.9,-1.27,1.38,.045,.2,0x232637);
    }else{
      [-1,1].forEach(function(s){trim(s*size.x*.47,.28,0,.06,.05,1.6,0x59d6ee);});
    }
    trim.finish();
  }
  function carDoor(b,body){
    var bounds=new THREE.Box3().setFromObject(body),size=bounds.getSize(new THREE.Vector3());
    b.halfWidth=size.x*.5;
    var door=b.door=new THREE.Group();
    b.h.add(door);door.position.set(-b.halfWidth-.018,0,.66);
    function panel(y,z,w,h,d,color){
      var m=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),new THREE.MeshStandardMaterial({color:color,roughness:.43}));
      m.position.set(0,y,z);door.add(m);
    }
    var paint=b.paint||0x46576b;
    body.traverse(function(m){
      if(m.isMesh&&m.name==='body'&&m.material.map){
        var tex=m.material.map.image;
        try{
          var cv=document.createElement('canvas');cv.width=cv.height=1;
          var brush=cv.getContext('2d');brush.drawImage(tex,0,0,1,1);
          var d=brush.getImageData(0,0,1,1).data;
          paint=(d[0]<<16)+(d[1]<<8)+d[2];
        }catch(ignore){}
      }
    });
    panel(.49,-.42,.045,.44,.84,paint);
    panel(.855,-.42,.028,.29,.81,0x243746);
    panel(1.012,-.42,.045,.03,.84,0x425775);
    panel(.61,-.7,.085,.033,.15,0xd4dbe1);
    door.visible=false;
  }
  function mounting(c){
    var b=c.bike,t=c.mount,L=c.legs;
    var move=easeRide((t-.16)/.68),arc=Math.sin(move*Math.PI);
    if(!c.q0)c.q0=L.map(function(){return new THREE.Quaternion();});
    L.forEach(function(j,i){if(j)c.q0[i].copy(j.quaternion);});
    if(b.car){
      var swing=easeRide(t/.31)*easeRide((1-t)/.31);
      if(b.door){b.door.visible=swing>.01;b.door.rotation.y=swing*1.05;}
      b.h.position.x=1.38*(1-move);
      c.o.position.set(Math.min(-.43*arc,b.h.position.x-(b.halfWidth||.66)-.35),-.14*move,-.31*arc-.36*Math.sin(Math.PI*easeRide(t/.36)));
      L[6].rotateX(-.45*arc);L[14].rotateY(-.44*arc);
      L[0].rotateX(.56*arc);L[1].rotateX(-.82*arc);
      L[11].rotateZ(-.64*swing);L[12].rotateX(-.38*swing);
      c.o.visible=t<.65;
      return;
    }
    var roll=easeRide((move-.30)/.54);
    b.h.position.set(.52*(1-roll),0,-.13*(1-roll));
    b.h.rotation.z=.095*arc;
    c.o.position.set(0,0,0);
    L[6].rotateX(-.26*arc);L[14].rotateY(.21*arc);
    c.g.updateMatrixWorld(true);
    var hip=c.g.worldToLocal(L[7].getWorldPosition(new THREE.Vector3()));
    c.o.position.set(-hip.x*move,(BIKE.hy-hip.y)*easeRide(move*1.65)+.038*arc,(BIKE.hz-hip.z)*move+.16*arc);
    c.g.updateMatrixWorld(true);
    var right=c.g.worldToLocal(L[2].getWorldPosition(new THREE.Vector3())).x>0?1:0;
    for(var i=0;i<2;i++){
      var sign=i===right?1:-1,j=i*2;
      var toe=new THREE.Vector3(sign*(.116+.045*move)+(i===right?.23*arc:0),.074+.174*move+(i===right?.76*arc:0),.03-.12*move-(i===right?.44*arc:0));
      ik(c,L[j],L[j+1],L[4+i],c.g.localToWorld(toe),.36*sign,.35,i===right?1-.92*arc:1);
      var arm=8+i*3,hand=new THREE.Vector3(b.h.position.x+sign*BIKE.gx,BIKE.gy,BIKE.gz+b.h.position.z);
      var wrist=L[arm+2].getWorldPosition(new THREE.Vector3()).lerp(c.g.localToWorld(hand),easeRide(t/.32));
      ik(c,L[arm],L[arm+1],L[arm+2],wrist,.45*sign,-1,-.4);
    }
  }
  // Project the animated skull, including the rider's forward lean.
  R3.nameAnchor=function(v){
    if(!ME||!ME.head)return false;
    if(!ME.g.visible||!ME.o.visible)return null;
    var av=ME.L.av||{},hat=av.mu;
    var y=hat&&hat!=='phones'?(/^(grad|elf|tophat|cloche)$/.test(hat)?.31:.245):.208;
    v.set(0,y,0).applyMatrix4(ME.head.matrixWorld);
    return true;
  };
  R3.bikeOn = function () { return !!(ME && ME.bike); };
  // Keep the actual mesh in the scene between dismount and collection.
  var garage={},lot=null,selectedKey;
  function vehicleKey(){
    var v=G.personalVehicle&&G.personalVehicle();
    return G.lang()+'-'+(v?v[2]:'campus');
  }
  function destination(x,z,name){
    var scene=G.lang()==='zh'?'center_zh':'campus_en',base=G.WORLD3D[scene];
    return base&&{scene:scene,x:x/A.U-base.ox,y:z/A.U-base.oy,name:name,kind:'parking'};
  }
  R3.parkingPlace=function(){
    return lot&&destination(lot.x,lot.z,'Bãi xe Đại học H');
  };
  R3.parkedPlace=function(){
    var park=garage[vehicleKey()];
    var place=park&&destination(park.x,park.z,park.bk.car?'Ô tô của bạn':'Xe đạp của bạn');
    if(place)place.vehicle=true;
    return place;
  };
  R3.farVehicle=function(){
    var park=garage[vehicleKey()];
    return !!(park&&ME&&Math.hypot(park.x-ME.x,park.z-ME.z)>2.6);
  };
  R3.pushing=function(){return !!(ME&&ME.bike&&ME.bike.push);};
  R3.pushCycle=function(){
    if(!ME||!ME.bike||ME.bike.car)return;
    if(!ME.board)board(ME,!ME.bike.push,true);
  };
  function parkVehicle(c){
    var b=c.bike;
    if(!b||!c.me||!b.h.children.length)return;
    var yaw=c.yaw,space=b.car?1.5:.64,x=c.x,z=c.z;
    var name=b.key;
    if(lot&&Math.hypot(x-lot.x,z-lot.z)<2.2&&Math.hypot(x-lot.x-(b.car?-1.24:1.08),z-lot.z)<2.5){
      x=lot.x+(b.car?-1.24:1.08);z=lot.z;
      yaw=Math.PI;
    }else{
      for(var i=0;i<8;i++){
        var angle=yaw+Math.PI*(i%2?1:0)+Math.floor(i/2)*Math.PI/4;
        var nx=c.x+Math.cos(angle)*space,nz=c.z-Math.sin(angle)*space;
        if(neighborhood&&Math.abs(nx/A.U-neighborhood.x)<66&&nz/A.U-neighborhood.y<68)continue;
        if(!G.blockedWorld(nx/A.U,nz/A.U)){x=nx;z=nz;break;}
      }
    }
    if(x===c.x&&z===c.z){x+=Math.cos(yaw)*space;z-=Math.sin(yaw)*space;}
    b.push=false;
    c.g.remove(b.h);A.SC.add(b.h);
    b.h.position.set(x,.016,z);b.h.rotation.set(0,yaw,b.car?0:-.095);
    garage[name]={bk:b,x:x,z:z};
  }
  R3.leaveVehicle=function(){
    if(!ME||!ME.bike)return;
    var b=ME.bike;
    ME.board=null;ME.mount=null;
    if(b.door){b.door.visible=false;b.door.rotation.y=0;}
    if(b.mix||b.ready)parkVehicle(ME);
    setCycle(ME,false);
  };
  R3.setBike = function (on) {
    if(!ME||!ME.o||ME.board||!!ME.bike===!!on||G.jumpLift||G.jumpBend)return;
    if(!on){if(ME.bike.push){parkVehicle(ME);setCycle(ME,false);}else board(ME,true,false);return;}
    var key=vehicleKey(),park=garage[key];
    if(!park){setCycle(ME,true);board(ME,false,false);return;}
    if(R3.farVehicle()){
      G.navTo(R3.parkedPlace(),true);return;
    }
    delete garage[key];
    var bk=ME.bike=park.bk;
    bk.h.visible=true;bk.h.position.set(0,0,0);bk.h.rotation.set(0,0,0);
    ME.g.add(bk.h);board(ME,false,false);
  };
  function walkCycle(c,dt){
    var b=c.bike,L=c.legs;
    if(b.act)b.act.timeScale=c.moving?c.sp*BIKE.spin:0;
    b.mix.update(dt);
    c.q0=L.map(function(j){return j&&j.quaternion.clone();});
    c.g.updateMatrixWorld(true);
    var right=c.g.worldToLocal(L[8].getWorldPosition(new THREE.Vector3())).x>0?8:11;
    var hand=c.g.localToWorld(new THREE.Vector3(.52-BIKE.gx,BIKE.gy,BIKE.gz-.13));
    ik(c,L[right],L[right+1],L[right+2],hand,.44,-1,-.32);
  }
  R3.roadRadius=function(){return ME&&ME.bike?(ME.bike.car?1.44:.77):.29;};
  R3.addRoadUsers=function(users){
    for(var i=0;i<WALK.length;i++)if(WALK[i].g.visible)users.push(WALK[i]);
    for(var j=0;j<CHARS.length;j++){
      var rider=CHARS[j];
      if(rider.commuter&&rider.g.visible)users.push(rider);
    }
    var park=garage[vehicleKey()];
    if(park&&park.bk.car)users.push({x:park.x,z:park.z,roadRadius:1.44});
  };
  R3.clearBody=function(cx,cz,fx,fz,x,z,nx,nz,r){
    var dx=nx-cx,dz=nz-cz;
    if(Math.abs(dx)>1.8+r||Math.abs(dz)>1.8+r)return true;
    var next=Math.max(Math.abs(dx*fx+dz*fz)-1.45,Math.abs(dx*fz-dz*fx)-.73);
    if(next>=r)return true;
    dx=x-cx;dz=z-cz;
    return next>=Math.max(Math.abs(dx*fx+dz*fz)-1.45,Math.abs(dx*fz-dz*fx)-.73);
  };
  R3.clearLocalTraffic=function(x,z,nx,nz,r){
    for(var i=0;i<CARS.length;i++){
      var c=CARS[i];
      if(!c.g.visible||!c.g.children.length||c.yaw===null)continue;
      if(!R3.clearBody(c.g.position.x,c.g.position.z,Math.sin(c.yaw),Math.cos(c.yaw),x,z,nx,nz,r))return false;
    }
    var park=garage[selectedKey];
    if(!park||!park.bk.car)return true;
    var yaw=park.bk.h.rotation.y;
    return R3.clearBody(park.x,park.z,Math.sin(yaw),Math.cos(yaw),x,z,nx,nz,r);
  };
  // Brake before entering a pedestrian's space, but always allow backing out.
  R3.driveClear=function(gx,gy,dx,dy){
    if(!ME||!ME.bike||!ME.bike.car)return true;
    var x=gx*A.U,z=gy*A.U,dist=Math.hypot(dx,dy)||1,ux=dx/dist,uz=dy/dist;
    for(var i=0;i<CHARS.length;i++){
      var c=CHARS[i];
      if(c===ME||!c.g.visible)continue;
      var rx=c.x-x,rz=c.z-z,front=rx*ux+rz*uz;
      if(front>0&&front<1.99&&Math.abs(rx*uz-rz*ux)<.96)return false;
    }
    for(var j=-1;j<=1;j++){
      var sx=(ux*1.21-uz*j*.62)/A.U,sz=(uz*1.21+ux*j*.62)/A.U;
      if(G.blockedWorld(gx+sx,gy+sz)&&!G.blockedWorld(gx+sx-dx,gy+sz-dy))return false;
    }
    return true;
  };

  function setCycle(ME,on) {
    if (!ME || !ME.o || !!ME.bike === !!on) return;
    if (!on) {
      if (ME.bike.h) ME.g.remove(ME.bike.h);
      ME.bike = null; ME.o.visible=true; ME.leanOk = 0; ME.o.position.set(0, 0, 0); if(ME.me)G.setBikeK(1);
      return;
    }
    var bk = ME.bike = { h: new THREE.Group() };
    var model=ME.carModel||ME.me && G.personalVehicle && G.personalVehicle();
    bk.speed=model?model[6]:BIKE.k;
    if(ME.me)bk.key=vehicleKey();
    ME.g.add(bk.h);
    if(model && model[1]==='car'){
      bk.car=true;
      glb('c/'+(model[7]||model[2])+'.glb',function(body){
        if(ME.bike!==bk)return;
        prep(body);fit(body,{w:model[2]==='van'?3.5:3.12});
        if(model[7])bk.paint=model[4];
        if(model[7]) customCar(bk.h,body,model[2],model[4]);
        carDoor(bk,body);bk.h.add(body);bk.ready=true;
      });
      return;
    }
    if(ME.me)G.setBikeK(1);
    bikeModel(function (g) {
      if (ME.bike !== bk) return;
      var k = skClone(g.scene), o = k.o;
      prep(o, true);
      o.traverse(function (m) { if (m.isMesh) (Array.isArray(m.material) ? m.material : [m.material]).forEach(function (x) {
        if (/Paint/.test(x.name || '') || (x.color.r > 0.9 && x.color.g < 0.1)) { x.color.set(model?model[4]:BIKE.col); x.emissive.set(0x1e3a34); }
      }); });
      fit(o, { w: BIKE.len });
      bk.h.add(o);
      if(model){
        var extras=parts(bk.h);
        if(model[2]==='pulse'){
          extras(0,.47,.08,.095,.32,.135,0x24394b);
          extras(0,.54,.15,.07,.04,.02,0x72efbd);
          extras(0,.84,.59,.135,.075,.065,0xedfcff);
        }else if(model[2]==='tour'){
          extras(0,.69,-.58,.34,.035,.4,0x35414d);
          [-1,1].forEach(function(side){
            extras(side*.144,.535,-.61,.125,.29,.27,0x98613d);
            extras(side*.144,.65,-.61,.14,.04,.28,0xf3bf77);
          });
        }else if(model[2]==='cargo'){
          extras(0,.68,-.595,.38,.04,.35,0x263441);
          extras(0,.82,-.595,.36,.26,.33,0xdd8632);
          extras(0,.947,-.595,.38,.036,.35,0x253644);
          extras(0,.81,-.765,.29,.05,.01,0xffefdb);
        }else if(model[2]==='basket'){
          extras(0,.81,.57,.43,.035,.3,0x8c633b);
          for(var i=0;i<4;i++){
            [-1,1].forEach(function(sign){
              extras(sign*.21,.85+i*.052,.57,.022,.037,.32,0xc5925a);
              extras(0,.85+i*.052,.57+sign*.15,.43,.037,.024,0xe8ba80);
            });
          }
        }else if(model[2]==='rack'){
          extras(0,.69,-.57,.32,.04,.44,0x2c3946);
          extras(0,.81,-.57,.31,.2,.32,0x765037);
          extras(0,.89,-.57,.33,.04,.35,0xaf7746);
        }else{
          extras(0,.45,-.58,.12,.06,.13,0xe32c35);
          extras(0,.92,.48,.12,.09,.12,0xffeed2);
        }
        extras.finish();
      }
      o.traverse(function (n) { if (n.name === 'PedalLeft') bk.pl = n; else if (n.name === 'PedalRight') bk.pr = n; else if (n.name === 'Steering') bk.st = n; });
      bk.mix = new THREE.AnimationMixer(o);
      if (g.animations[0]) { bk.act = bk.mix.clipAction(g.animations[0]); bk.act.play(); }
    });
  };
  var BIKEG = null, BIKEQ = [];
  function bikeModel(cb) {
    if (BIKEG) { cb(BIKEG); return; }
    BIKEQ.push(cb); if (BIKEQ.length > 1) return;
    loader.load(url('b/bicycle.glb'), function (g) {
      BIKEG = g; var q = BIKEQ; BIKEQ = []; q.forEach(function (f) { f(g); });
    }, null, function () { BIKEQ = []; });
  }
  /* đặt hông người đúng trên giữa yên mỗi khung (dáng cầm lái lấy từ động tác lái ô tô nên hông lệch, nhún): người, xe thẳng hàng */
  var V1 = new THREE.Vector3();
  function seatFix(c) {
    var hp = c.legs[7]; if (!hp) return;
    c.g.updateMatrixWorld(true);
    hp.getWorldPosition(V1); c.g.worldToLocal(V1);
    c.o.position.x -= V1.x; c.o.position.y += BIKE.hy - V1.y; c.o.position.z += BIKE.hz - V1.z;
    c.o.updateMatrixWorld(true);
  }
  /* hai tay nắm tay lái: IK hai đoạn (vai → khuỷu → cổ tay), khuỷu chĩa ra ngoài và xuống */
  var VS = new THREE.Vector3(), VE = new THREE.Vector3(), VW = new THREE.Vector3(), VT = new THREE.Vector3(), VP = new THREE.Vector3(), VD = new THREE.Vector3(), V2 = new THREE.Vector3(),
    QA = new THREE.Quaternion(), QB = new THREE.Quaternion();
  function aim(b, from, to) {   // xoay xương b (trong thế giới) cho hướng from thành hướng to
    QA.setFromUnitVectors(from.normalize(), to.normalize());
    b.getWorldQuaternion(QB); QB.premultiply(QA);
    b.parent.getWorldQuaternion(QA); b.quaternion.copy(QA.invert().multiply(QB));
    b.updateMatrixWorld(true);
  }
  /* IK hai đoạn: xương gốc r → xương giữa m → đầu mút e tới điểm T (toạ độ thế giới); pole: hướng gập (khuỷu, đầu gối) theo toạ độ người */
  function ik(c, r, m, e, T, px, py, pz) {
    r.getWorldPosition(VS); m.getWorldPosition(VE); e.getWorldPosition(VW);
    var a = VS.distanceTo(VE), b = VE.distanceTo(VW);
    VD.subVectors(T, VS); var d = Math.max(0.05, Math.min(a + b - 0.002, VD.length())); VD.normalize();
    var ca = Math.max(-1, Math.min(1, (a * a + d * d - b * b) / (2 * a * d))), sa = Math.sqrt(1 - ca * ca);
    VP.set(px, py, pz).transformDirection(c.g.matrixWorld);
    VP.addScaledVector(VD, -VP.dot(VD)).normalize();
    V2.copy(VS).addScaledVector(VD, a * ca).addScaledVector(VP, a * sa);
    aim(r, VE.clone().sub(VS), V2.clone().sub(VS));
    m.getWorldPosition(VE); e.getWorldPosition(VW);
    aim(m, VW.clone().sub(VE), VT2.copy(T).sub(VE));
  }
  var VT2 = new THREE.Vector3();
  /* tay nắm tay lái (anh Han 18/12/2026: "tay chưa dính vào tay cầm"):
     - điểm nắm lấy theo xương Steering của xe (tay lái xoay thì tay theo), số đo từ mô hình (BIKE.gx, gy, gz)
     - lòng bàn tay (không phải cổ tay) đặt vào tay nắm: cổ tay lùi lại một đoạn palm theo hướng vai → tay nắm
     - lưng tự cúi (lean) tới khi vai cách tay nắm vừa tầm tay, khuỷu hơi chùng */
  function gripAt(c, side, out) {
    var bk = c.bike, sx = side ? -1 : 1;
    if (bk.st && !bk.go) bk.go = [0, 1].map(function (sd) { var v = new THREE.Vector3((sd ? -1 : 1) * BIKE.gx, BIKE.gy, BIKE.gz); c.g.localToWorld(v); return bk.st.worldToLocal(v); });
    if (bk.go) { out.copy(bk.go[side]); bk.st.localToWorld(out); }
    else { out.set(sx * BIKE.gx, BIKE.gy, BIKE.gz); c.g.localToWorld(out); }
    return out;
  }
  function armInfo(c) {   // dài tay (vai → khuỷu → cổ tay), nửa bàn tay: đo một lần
    if (c.arm) return c.arm;
    var L = c.legs; if (!L[8] || !L[9] || !L[10]) return null;
    L[8].getWorldPosition(VS); L[9].getWorldPosition(VE); L[10].getWorldPosition(VW);
    var palm = L[16] ? L[16].getWorldPosition(V2).distanceTo(VW) * 0.6 : 0.05;
    return (c.arm = { reach: VS.distanceTo(VE) + VE.distanceTo(VW), palm: palm });
  }
  var QL = new THREE.Quaternion();
  function setLean(c) {   // cúi lưng = góc lean chia cho cột sống, ngực; cổ ngẩng lại để mắt nhìn đường (tính từ dáng gốc q0)
    var L = c.legs, k = c.lean;
    if (L[7]) { QL.setFromAxisAngle(AX, -k * 0.35); L[7].quaternion.copy(c.q0[7]).premultiply(QL); }   // hông nghiêng tới như người đạp xe
    if (L[6]) { QL.setFromAxisAngle(AX, -k * 0.4); L[6].quaternion.copy(c.q0[6]).premultiply(QL); }
    if (L[14]) { QL.setFromAxisAngle(AX, -k * 0.25); L[14].quaternion.copy(c.q0[14]).premultiply(QL); }
    if (L[15]) { QL.setFromAxisAngle(AX, k * PED.n); L[15].quaternion.copy(c.q0[15]).premultiply(QL); }
    c.g.updateMatrixWorld(true);
  }
  function lean(c) {
    var A = armInfo(c); if (!A || !c.legs[11]) return;
    var want = A.reach * PED.bend + A.palm, n = c.leanOk ? 2 : 12;   // vừa lên xe: tìm ngay; sau đó chỉnh dần theo dáng
    if (c.lean === undefined) c.lean = 0.5;
    for (var i = 0; i < n; i++) {
      setLean(c);
      var d = 0;
      for (var sd = 0; sd < 2; sd++) { c.legs[8 + sd * 3].getWorldPosition(VS); d += VS.distanceTo(gripAt(c, sd, VT)) / 2; }
      var err = d - want;
      if (Math.abs(err) < 0.004) break;
      c.lean = Math.max(0, Math.min(1.7, c.lean + Math.max(-0.12, Math.min(0.12, err * 2.2))));
    }
    setLean(c);
    c.leanOk = 1;
  }
  function grip(c, side) {
    var L = c.legs, sx = side ? -1 : 1, ua = L[8 + side * 3], la = L[9 + side * 3], hd = L[10 + side * 3], A = armInfo(c);   // tay trái ở phía +x của người (mặt nhìn +z)
    if (!ua || !la || !hd || !A) return;
    var G0 = gripAt(c, side, new THREE.Vector3());
    ua.getWorldPosition(VS);
    VW.subVectors(G0, VS).normalize();
    VT.copy(G0).addScaledVector(VW, -A.palm);   // cổ tay
    ik(c, ua, la, hd, VT, sx * 0.7, -1, -0.4);
    var mp = L[16 + side];   // bàn tay hướng thẳng vào tay nắm
    if (mp) { hd.getWorldPosition(VE); mp.getWorldPosition(VW); aim(hd, VW.sub(VE), G0.clone().sub(VE)); }
  }
  function feet(c) {   // bàn chân theo bàn đạp thật của xe (xương PedalLeft / PedalRight)
    var bk = c.bike, L = c.legs;
    for (var side = 0; side < 2; side++) {
      var pd = side ? bk.pr : bk.pl, sx = side ? -1 : 1;
      if (!pd || !L[side * 2] || !L[side * 2 + 1] || !L[4 + side]) continue;
      pd.getWorldPosition(VT); c.g.worldToLocal(VT);
      VT.x = sx * BIKE.fx; VT.y += BIKE.fy; VT.z += BIKE.fz; c.g.localToWorld(VT);
      ik(c, L[side * 2], L[side * 2 + 1], L[4 + side], VT, sx * 0.12, 0.35, 1);
    }
  }
  /* động tác xe; giữ độ xoay gốc của các xương sắp chỉnh để khung sau trả về */
  var QX = new THREE.Quaternion(), AX = new THREE.Vector3(1, 0, 0), PED = R3.PED = { n: 0.8, bend: 0.96 };
  function pedal(c, dt) {
    var bk = c.bike; bk.mix.update(dt);
    // bộ trộn động tác chỉ ghi lại xương khi giá trị đổi: giữ độ xoay gốc để khung sau trả về trước khi cộng thêm
    if (!c.q0) c.q0 = c.legs.map(function () { return new THREE.Quaternion(); });
    for (var j = 0; j < c.legs.length; j++) if (c.legs[j]) c.q0[j].copy(c.legs[j].quaternion);
  }

  /* ---------- người đi đường 3D ---------- */
  // The waterfront uses street-local map units. Both cities share the same layout.
  function waterfront(s){
    var T=THREE,u=A.U,root=holder(s.edge,s.y,0),props=parts(root);
    root.scale.x=s.dir;
    function material(color){return new T.MeshStandardMaterial({color:color,roughness:.8});}
    function mesh(geometry,mat,x,y,z){
      var m=new T.Mesh(geometry,mat);m.position.set(x*u,y,z*u);
      m.receiveShadow=true;root.add(m);return m;
    }
    function oval(x,z,w,h,y,color,water){
      var geo=water?new T.RingGeometry(0,1,w>500?160:80,w>500?54:16):new T.CircleGeometry(1,128);
      geo.rotateX(-Math.PI/2);geo.scale(w*u,1,h*u);geo.translate(x*u,y,z*u);
      if(water){
        waterSurface(root,geo);
        var mat=root.children[root.children.length-1].material;
        mat.uniforms.center={value:new T.Vector2(x*u,z*u)};
        mat.uniforms.radii={value:new T.Vector2(w*u,h*u)};
        mat.uniforms.sea={value:w>500?1:0};
        mat.vertexShader=[
          'varying vec2 p; varying vec3 eye; varying float crest;',
          'uniform vec2 center,radii;uniform float t,sea,wind;',
          'void main(){p=position.xz;vec3 v=position;',
          'float depth=(1.-length((p-center)/radii))*radii.y;',
          'float swell=sin(2.1*p.x+.47*p.y+t*2.25)+.5*sin(3.3*p.y-1.6*p.x+t*1.78);',
          'crest=swell*.32+.5;',
          'float pier=smoothstep(.45,1.6,depth);',
          'v.y+=smoothstep(0.,.42,depth)*crest*mix(.009,.024+.065*pier,sea)*min(1.35,wind);',
          'vec4 wp=modelMatrix*vec4(v,1.);eye=cameraPosition-wp.xyz;',
          'gl_Position=projectionMatrix*viewMatrix*wp;}'
        ].join(' ');
        mat.fragmentShader=[
          'varying vec2 p; varying vec3 eye; varying float crest;',
          'uniform vec2 center,radii;uniform float t,sea,night,wind;',
          'void main(){float d=max(0.,(1.-length((p-center)/radii))*radii.y);',
          'vec3 view=normalize(eye); float gust=min(1.65,wind);',
          'float a=sin(p.x*3.6+p.y*1.7+t*1.45)+.54*sin(5.2*p.y-2.1*p.x-t);',
          'float b=sin(11.*p.y+2.2*a+t*1.77)+.48*cos(18.*p.x-13.*p.y+a-t*1.67);',
          'vec3 normal=normalize(vec3(.068*(b+a)*gust,1.,.12*(crest-.5)+.09*b*gust));',
          'float fres=pow(1.-clamp(dot(view,normal),0.,1.),3.);',
          'vec3 deep=mix(vec3(.033,.23,.21),vec3(.015,.18,.36),sea);',
          'vec3 c=mix(vec3(.23,.56,.48),deep,smoothstep(0.,2.5+sea*3.4,d));',
          'c=mix(c,vec3(.52,.72,.83),.08+fres*.74)+.019*a+.018*b;',
          'float band=d+.11*a+.05*b+.23*sin(t*1.57+p.y*.64);',
          'float foam=1.-smoothstep(.015,.13,abs(band-.34));',
          'float breakers=pow(max(0.,cos(4.4*band+t*2.1)),9.)*(1.-smoothstep(.4,2.9,d));',
          'c=mix(c,vec3(.76,.91,.91),sea*(.7*foam+.29*breakers));',
          'float glint=pow(max(0.,dot(reflect(-view,normal),normalize(vec3(.21,.76,-.61)))),90.);',
          'c*=mix(vec3(1.),vec3(.14,.26,.42),night);',
          'gl_FragColor=vec4(c+glint*mix(vec3(.65,.62,.46),vec3(.19,.29,.44),night),1.);}'
        ].join(' ');
      }else{
        var bank=material(color),uv=geo.attributes.uv,pos=geo.attributes.position;
        for(var v=0;v<uv.count;v++)uv.setXY(v,pos.getX(v)/3.1,pos.getZ(v)/3.1);
        bank.map=gtex('dirt');
        bank.onBeforeCompile=function(sh){
          sh.fragmentShader=sh.fragmentShader.replace('#include <map_fragment>',
            'vec3 grain=texture2D(map,vUv).rgb; diffuseColor.rgb*=0.31+0.66*grain;');
        };
        mesh(geo,bank,0,0,0);
      }
    }
    oval(480,660,292,222,.014,0xb4aa79);
    oval(480,660,260,190,.022,0,true);
    // Taper the outer edges of the bay behind the headlands.
    oval(3270,1210,2270,900,.012,0xe0bd7c);
    oval(3270,1210,2060,808,.021,0,true);
    function patch(x,z,w,h,tex){
      var center=s.edge+s.dir*x;
      slabs([[center-w/2,s.y+z-h/2,center+w/2,s.y+z+h/2]],.026,tex);
    }
    patch(882,697,104,970,'paving');patch(604,340,656,78,'dirt');
    patch(672,931,520,80,'paving');
    patch(480,405,83,102,'planks');patch(626,1130,1030,95,'paving');
    patch(1236,1124,276,95,'planks');
    for(var i=0;i<20;i++){
      props((1208+i*12)*u,.08,1124*u,11.5*u,.105,2.05,i%2?0xa56f48:0xc58e60);
      if(i%4===0)[-1,1].forEach(function(d){
        var post=1208+i*12,side=1124+d*43;
        props(post*u,.25,side*u,.12,.77,.12,0x66422b);
        if(i%8===0){
          props(post*u,.69,side*u,.138,.124,.138,0xffdda0);
          props(post*u,.771,side*u,.18,.04,.18,0x293340);
          A.lamp((s.edge+post*s.dir)*u,.69,(s.y+side)*u);
        }
      });
    }
    // Clustered lotus pads and two rings of petals per flower, three draw calls.
    var padMesh=new T.InstancedMesh(new T.CylinderGeometry(1,.98,.018,18,1,false,.19,5.91),material(0xffffff),36);
    var petals=new T.InstancedMesh(new T.SphereGeometry(1,8,5),material(0xffffff),12*14);
    var centers=new T.InstancedMesh(new T.SphereGeometry(1,8,5),material(0xe6a429),12);
    var obj=new T.Object3D(),petalIndex=0;
    root.add(padMesh,petals,centers);
    for(var m=0;m<36;m++){
      var angle=Math.floor(m/6)*1.047+.093*(m%6)+.22*Math.sin(Math.floor(m/6)*4.5);
      var size=.15+.076*(1+Math.sin(2.61*m));
      var radius=.68+.21*(m%2)+.04*Math.cos(m*2.8);
      var xp=(480+260*radius*Math.cos(angle))*u,zp=(660+190*radius*Math.sin(angle))*u;
      obj.position.set(xp,.043,zp);obj.rotation.set(0,m*2.3,0);obj.scale.set(size,1,size*.88);
      obj.updateMatrix();padMesh.setMatrixAt(m,obj.matrix);
      padMesh.setColorAt(m,new T.Color([0x296238,0x457c30,0x34583d][m%3]));
      if(m%3)continue;
      obj.position.y=.158;obj.scale.set(.053,.055,.053);obj.updateMatrix();centers.setMatrixAt(m/3,obj.matrix);
      for(var k=0;k<14;k++){
        var phase=k*2*Math.PI/7+(k>=7?.42:0),inner=k>=7,r=inner?.049:.083;
        obj.position.set(xp+r*Math.cos(phase),inner?.157:.112,zp+r*Math.sin(phase));
        obj.rotation.set(0,-phase,inner?1.03:.48,'YXZ');obj.scale.set(inner?.082:.103,.026,.045);
        obj.updateMatrix();petals.setMatrixAt(petalIndex,obj.matrix);
        petals.setColorAt(petalIndex++,new T.Color(inner?0xffcfcb:0xe76489));
      }
    }
    var wood=material(0x855731),leaf=material(0x418249),canopy=material(0xf7ebd0);
    [[62,595],[743,413],[201,864],[713,925],[1090,716],[1104,1460],[1237,1610],[1110,955]].forEach(function(pos,j){
      var x=pos[0],z=pos[1],h=2.5+.25*(j%4);
      var trunk=mesh(new T.CylinderGeometry(.078,.155,h,9),wood,x,h/2,z);
      trunk.castShadow=true;
      for(var n=0;n<9;n++){
        var a=6.283*n/9+j,frond=mesh(new T.SphereGeometry(1,10,6),leaf,x+Math.cos(a)*31,h+.14*Math.sin(n*4),z+Math.sin(a)*31);
        frond.scale.set(.93,.095,.23);frond.rotation.order='YXZ';frond.rotation.y=-a;frond.rotation.z=-.32+.29*Math.sin(n*4);frond.castShadow=true;
      }
    });
    [808,1010,1320,1520].forEach(function(z,j){
      var x=j%2?1155:1112;
      props(x*u,1,z*u,.055,2,.055,0x78512f);
      var stripe=material(j%2?0xd05239:0x227889);
      for(var k=0;k<12;k++){
        var shade=mesh(new T.ConeGeometry(1.07,.49,3,1,true,k*Math.PI/6,Math.PI/6),k%2?stripe:canopy,x,2,z);
        shade.material.side=T.DoubleSide;shade.castShadow=true;
      }
      [-1,1].forEach(function(d){
        props(x*u,.18,z*u+d*.46,1.63,.14,.54,0x935939);
        props(x*u,.28,z*u+d*.46,1.57,.09,.48,0xeee7cf);
        props(x*u-.54,.39,z*u+d*.46,.42,.14,.47,j%2?0xd05239:0x227889);
      });
    });
    props.finish();
  }
  var neighborhood;
  function buildLot(d){
    var x=neighborhood.edge+neighborhood.dir*150,z=neighborhood.y+352,u=A.U;
    lot={x:x*u,z:z*u};
    slabs([[x-120,z-97,x+118,z+97]],.013,'asphalt');
    var p=parts(holder(x,z,0));
    [-1,0,1].forEach(function(i){
      p(i*2.22,.021,0,.058,.01,3.85,0xfaf1d1);
    });
    p(0,.022,-1.925,4.48,.012,.055,0xfaf1d1);
    p(-1.11,.091,-1.64,1.32,.125,.19,0xe3aa52);
    for(var i=0;i<3;i++){
      var bx=.44+i*.66;
      p(bx,.42,-1.37,.054,.83,.055,0xb0bcc1);
      p(bx,.42,-.87,.054,.83,.055,0xb0bcc1);
      p(bx,.84,-1.12,.055,.055,.55,0xb0bcc1);
    }
    p(2.31,1,-1.78,.076,2,.076,0x535f67);
    p(2.31,2,-1.78,.72,.79,.084,0x134c88);
    p(2.16,2,-1.73,.08,.51,.025,0xffffff);
    p(2.32,2.22,-1.73,.36,.075,.025,0xffffff);
    p(2.32,1.98,-1.73,.36,.075,.025,0xffffff);
    p(2.48,2.10,-1.73,.075,.24,.025,0xffffff);
    p.finish();
  }
  function residence(h,x,z,streetDecor){
    var u=A.U,hinge=h.hinge=holder(x-.493/u,z+3,0);
    var panel=parts(hinge),wood=[0x87593e,0x216359,0x782f29][h.plot%3];
    panel(.493,1,0,.978,2,.063,wood);
    panel(.493,1.43,.045,.72,.79,.044,0x454e52);
    panel(.493,1.43,.082,.049,.8,.04,wood);
    panel(.493,1.43,.082,.72,.04,.04,wood);
    panel(.493,.54,.057,.72,.63,.042,wood);
    panel(.846,.91,.108,.056,.19,.095,0xeac06f);
    panel.finish();
    var px=x*u,pz=(z+3)*u;
    streetDecor(px,1,pz-.046,1.02,2.06,.03,0x1c1b1d);
    streetDecor(px,2.075,pz,1.18,.14,.2,0xf0dec1);
    streetDecor(px,.054,pz+.173,1.24,.105,.56,0x8a7766);
    [-1,1].forEach(function(side){
      streetDecor(px+side*.534,1,pz,.092,2,.138,0xdfcdb7);
    });
    var lx=px-.76;
    streetDecor(lx,1.87,pz+.055,.23,.065,.23,0x343c42);
    streetDecor(lx,1.55,pz+.055,.21,.05,.21,0x343c42);
    var lamp=h.lamp=new THREE.Mesh(new THREE.BoxGeometry(.155,.275,.16),new THREE.MeshBasicMaterial({color:0xffcc8a}));
    lamp.position.set(lx,1.71,pz+.055);A.SC.add(lamp);
    var pool=h.pool=new THREE.Mesh(new THREE.PlaneGeometry(3.2,3.3),new THREE.ShaderMaterial({
      uniforms:{power:{value:0}},transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,
      vertexShader:'varying vec2 p;void main(){p=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader:'varying vec2 p;uniform float power;void main(){float d=length((p-vec2(.5,.81))*vec2(1.8,1.18));gl_FragColor=vec4(1.,.61,.22,power*(1.-smoothstep(.05,.91,d)));}'
    }));
    pool.rotation.x=-Math.PI/2;pool.position.set(lx,.034,pz+1.5);A.SC.add(pool);
  }
  function homeActivity(h,at,dt,time,FX,FZ){
    var gap=at-h.duration;
    var close=Math.abs(h.hinge.position.x-FX)<34 && Math.abs(h.hinge.position.z-FZ)<34;
    h.hinge.visible=close;
    var light=gap> -2.3&&time>=90&&time<240;
    h.pool.visible=h.lamp.visible=close&&light;
    if(!close)return;
    var open=gap>=-1.43&&gap<=.5;
    h.hinge.rotation.y+=((open?-1.48:0)-h.hinge.rotation.y)*(1-Math.exp(-dt*7));
    h.pool.material.uniforms.power.value=light?.17+.29*(A.night?A.night():0):0;
  }
  function buildStreet(d) {
    var street=G.country().schoolStreet;
    if(!street || neighborhood===street)return;
    neighborhood=street;buildLot(d);
    waterfront(street);
    var u=A.U,y=street.y,far=street.edge+street.dir*1640;
    var left=Math.min(street.x,far),right=Math.max(street.x,far);
    slabs([[left,y+66,right,y+149]],.009,'paving');
    slabs([[left,y+149,right,y+230]],.008,'asphalt');
    slabs([[street.x-54,y+1,street.x+54,y+196]],.011,'paving');
    var decor=parts(holder(0,0,0)),district={ox:0,oy:0,s:{}};
    street.homes.forEach(function(h,i){
      var x=h.x,door=x+[45,-31,45][h.plot%3],model=['house-troyes','brick-dark','timber-bourges'][h.plot%3];
      residence(h,door,h.y,decor);
      house(district,x,h.y,'h/'+model+'.glb',166*u,null);
      slabs([[door-24,h.y-3,door+24,y+75]],.01,'planks');
      var pole=(x+street.dir*89)*u,z=(y+72)*u;
      decor(pole,1.16,z,.075,2.32,.075,0x293b40);
      decor(pole,2.32,z,.24,.35,.24,0xffdc98);
      decor(pole,2.54,z,.32,.09,.32,0x263235);
      var mailbox=(door>x?x-54:x+54)*u;
      decor(mailbox,.4,(y+52)*u,.065,.8,.065,0x35454b);
      decor(mailbox,.88,(y+52)*u,.39,.24,.25,i%2?0x8d4734:0x336663);
      var lane=y+(h.bike?180:95+i%3*19);
      var offset=(i%3-1)*14;
      var points=[[street.x+offset,y+8],[street.x+offset,lane-37],
        [street.x+street.dir*45,lane],[door-street.dir*39,lane],[door,lane-36],[door,h.y+7]];
      if(h.bike){
        var rx=street.x+street.dir*(64+i*19);
        points=[[street.x+offset,y+8],[rx,y+72],[rx,lane-35],[rx+street.dir*40,lane],
          [door-street.dir*39,lane],[door,lane-36],[door,lane-94],[door,h.y+7]];
        var px=rx*u+.55,pz=(y+72)*u;
        decor(px,.35,pz-.25,.05,.7,.05,0x54636d);
        decor(px,.35,pz+.25,.05,.7,.05,0x54636d);
        decor(px,.7,pz,.05,.05,.54,0x54636d);
        h.stand={g:new THREE.Group(),o:new THREE.Group()};
        if(h.plot===6)h.stand.carModel=['','car','sedan'];
        A.SC.add(h.stand.g);setCycle(h.stand,true);
      }
      var duration=0;
      h.path=points.map(function(p,j){
        var riding=h.bike&&j>=3&&j<=5;
        if(j)duration+=Math.hypot(p[0]-points[j-1][0],p[1]-points[j-1][1])*u/(riding?3.65:1.38);
        return {x:p[0]*u,z:p[1]*u,time:duration,ride:riding,push:h.bike&&(j===2||j===6)};
      });
      h.duration=duration;
      h.look=i?G.SEATS.classroom_en.mates[i-1].n:(d.id==='center_zh'?'wang':'nora');
    });
    decor.finish();
  }
  function commute(dt,FX,FZ,peds){
    if(!neighborhood)return;
    var time=G.schoolClock(performance.now()).t;
    neighborhood.homes.forEach(function(h,i){
      var trip=G.commuteTimes(i),out=time>=trip.depart&&time<180;
      var at=out?time-trip.depart:trip.arrive-time+(time>=180?240:0);
      homeActivity(h,at,dt,time,FX,FZ);
      var c=h.actor;
      if(c)c.g.visible=c.blob.visible=false;
      if(h.stand){
        var home=at>=h.path[6].time,park=home?h.path[6]:h.path[1];
        var idle=home||at<=h.path[1].time;
        h.stand.g.visible=idle;
        if(idle){
          if(c&&c.bike){
            h.stand.g.add(c.bike.h);c.bike.h.position.set(0,0,0);
            if(c.bike.door)c.bike.door.visible=false;
            c.bike.h.rotation.z=0;c.mount=null;
            c.bike=null;c.leanOk=0;if(c.o)c.o.position.set(0,0,0);
          }
          h.stand.g.position.set(park.x+(home?-.52:.39),.018,park.z);
          h.stand.g.rotation.set(0,home?Math.PI:0,h.stand.carModel?0:-.085);
        }
      }
      if(at<0||at>h.duration)return;
      var j=1;
      while(j<h.path.length-1&&at>h.path[j].time)j++;
      var a=h.path[j-1],b=h.path[j],k=(at-a.time)/(b.time-a.time);
      var stepOn=null;
      if(h.stand&&b.push){
        var car=!!h.stand.carModel,first=j===2,edge=car?first:!first;
        var portion=Math.min(.78,(car?1.55:1.15)/(b.time-a.time));
        var q=edge?k:1-k;
        if(q<portion)stepOn=car?q/portion:1-q/portion;
        q=Math.max(0,(q-portion)/(1-portion));
        k=edge?q:1-q;
      }
      var x=a.x+(b.x-a.x)*k,z=a.z+(b.z-a.z)*k;
      if(Math.hypot(x-FX,z-FZ)>42)return;
      // Hold one passing side until clear, then ease back into the lane.
      if(j===(h.bike?4:3) && Math.abs(x-FX)<3.6 && Math.abs(z-FZ)<1.4){
        if(!h.side)h.side=z>FZ?1:-1;
        var room=Math.min(1,Math.abs(x-a.x)/1.6,Math.abs(x-b.x)/1.6);
        var avoid=Math.min(1,(3.6-Math.abs(x-FX))/2.6,room);
        z+=h.side*avoid*avoid*(3-2*avoid)*Math.max(0,(h.bike?1.18:.91)-Math.abs(z-FZ));
      }else h.side=0;
      if(!c){
        c=h.actor=char(schoolLook(h.look,i),x/A.U,z/A.U,null);
        c.commuter=h.look;
      }
      if(c.lastTrip==null||Math.abs(at-c.lastTrip)>.5){
        c.yaw=c.want=Math.atan2(b.x-a.x,b.z-a.z)+(out?0:Math.PI);
        c.x=x;c.z=z;
      }
      c.lastTrip=at;
      if(h.stand){
        var cycle=h.stand.bike;
        if(b.ride||b.push){
          if(!c.bike){c.bike=cycle;c.g.add(cycle.h);}
        }
      }
      if(c.bike){
        c.mount=stepOn;
        c.bike.push=!!b.push&&!c.bike.car&&stepOn==null;
        if(stepOn==null){
          c.bike.h.position.set(c.bike.push?.52:0,0,c.bike.push?-.13:0);
          c.bike.h.rotation.z=0;
          if(c.bike.door)c.bike.door.visible=false;
          if(c.bike.push&&c.o)c.o.position.set(0,0,0);
        }
      }
      R3.drawPlayer(c,x,z,true,null,dt,false);
      peds.push(c);
    });
  }
  R3.walkers = function (d, n) {
    if(d.id==='campus_en'||d.id==='center_zh')buildStreet(d);
    for (var i = 0; i < (n || 3); i++) {
      var WL = d.s.city === 'zh' ? WALK_LOOK_ZH : WALK_LOOK;
      var student = d.id === 'campus_en', outfit = WL[WALK.length % WL.length];
      if (student) {
        var girl = i % 2 === 0;
        outfit = R3.avLook({ g: girl ? 'f' : 'm', toc: ['a','hm','b','c','sh','sk','d','hm'][i % 8],
          ao: girl ? (i % 4 ? 'd' : 'sh') : (i % 4 === 1 ? 'bm' : 'hm'), quan: girl ? 'd' : 'bm',
          giay: girl ? 'b' : 'sk', mat: i % 3 ? 'vui' : 'binh' });
      }
      var sp = A.freeSpot(d), c = char(outfit, sp.x / A.U, sp.z / A.U, null);
      c.student = student; c.routeIndex = i; c.d = d; c.wait = Math.random() * 2; c.speed = 0.95 + Math.random() * 0.25; WALK.push(c);
      if (Math.random() < 0.3) c.base0 = 'phone';
    }
  };
  /* người đi đường: mưa thì chạy vội tìm chỗ trú (chạy bộ, ít dừng), người chạy gần mình có tiếng bước chân;
     đếm người quanh mình (9 m) cho tiếng rì rầm nói chuyện ngoài phố (engine.js ambience, G.R3.crowd) */
  var CROWD = 0, STEPT = 0;
  R3.crowd = function () { return CROWD; };
  function updateWalk(dt, FX, FZ) {
    var n=0,best=null,bd=25,wet=G.weather&&G.weather()==='rain';
    var stops = [[320, 598], [620, 630], [790, 198], [960, 500], [1120, 692], [780, 800]];
    WALK.forEach(function (w) {
      var pdx = FX - w.x, pdz = FZ - w.z, d2 = pdx * pdx + pdz * pdz, near = d2 < 1.6, sp = w.speed * (wet ? 2.1 : 1);
      if (w.wait > 0 || near) { w.wait -= dt; w.moving = false; if (near) w.want = Math.atan2(pdx, pdz); }
      else {
        if (!w.goal) { var g = A.freeSpot(w.d);
          if (w.student && !w.detour) {
            var pt = stops[w.routeIndex++ % stops.length];
            g = { x: (w.d.ox + pt[0] + Math.random() * 72 - 36) * A.U, z: (w.d.oy + pt[1] + Math.random() * 60 - 30) * A.U };
          }
          w.detour = false;
          var gx = g.x - w.x, gz = g.z - w.z, gl = Math.sqrt(gx * gx + gz * gz); if (gl > 5) { g.x = w.x + gx / gl * 5; g.z = w.z + gz / gl * 5; } w.goal = g; }
        var ex = w.goal.x - w.x, ez = w.goal.z - w.z, el = Math.sqrt(ex * ex + ez * ez);
                  var ax = ex / (el || 1), az = ez / (el || 1);
          for (var i = 0; i < WALK.length; i++) {
            var other = WALK[i]; if (other === w || other.d !== w.d) continue;
            var rx = other.x - w.x, rz = other.z - w.z, gap = Math.hypot(rx, rz);
            if (gap < 1.05 && ax * rx + az * rz > 0) {
              var push = (1.05 - gap) * 1.45, old = ax;
              ax += az * push - rx * push; az -= old * push + rz * push;
            }
          }
          var len = Math.hypot(ax, az) || 1;
          if (el < 0.08) { w.goal = null; w.wait = 1 + Math.random() * 3; w.moving = false; }
        else if (!A.tryMove(w, ax / len, az / len, Math.min(el, sp * dt))) { w.detour = true; w.goal = null; w.wait = 0.3; w.moving = false; }
        else { w.moving = true; w.want = Math.atan2(ax, az); }
      }
      w.g.position.set(w.x, 0, w.z); w.blob.position.set(w.x, 0.012, w.z);
      play(w, w.moving ? 'walk' : w.base0 || 'idle');
      if(d2<81)n++;
      if(w.moving&&d2<bd){best=w;bd=d2;}
      if (w.acts.walk) w.acts.walk.timeScale = w.tempo * sp / 1.1;
    });
    for (var i = 0; i < CHARS.length; i++) { var c = CHARS[i]; if (c.npc) { var cx = FX - c.x, cz = FZ - c.z; if (cx * cx + cz * cz < 81) n++; } }
    CROWD = n;
    if (best && G.footstep) { STEPT -= dt; if (STEPT <= 0) { STEPT = 0.29; G.footstep('stone', 0.24 * (1 - Math.sqrt(bd) / 5)); } }
  }

  /* ---------- xe chạy trên con đường cong của khu Nhà mình (đường tâm đo từ tờ bản đồ, px) ---------- */
  var ROAD = G.ROAD_HOME;   // đường tâm (world.js), hai đầu nối dài ra đồng cỏ theo G.country().roads
  var LANE = [], CAR_M = ['c/sedan.glb', 'c/taxi.glb', 'c/suv.glb', 'c/van.glb', 'c/hatchback-sports.glb', 'c/delivery.glb'];
  /* xe 3D cho đường thẳng Phố mua sắm (world3d.js lái xe, dừng đèn đỏ): g là nhóm đã có trong cảnh, mũi xe hướng +z */
  /* chim 3D (OpenGameArt CC0: quạ "Raven"; .blend chuyển GLB bằng Blender, áp modifier soi gương, nối ảnh lông: tools/art/bird2glb.py → assets3d/bird/):
     mỗi con một bản chép xương riêng, vỗ cánh bằng động tác bay của chính mô hình. cb({ o: nhóm đã quay mặt về +x, mx: bộ phát động tác }) */
  var BIRDG = {};
  R3.bird = function (k, cb) {
    var c = BIRDG[k] || (BIRDG[k] = { q: [] });
    function make(g) {
      var o = skClone(g.scene).o; prep(o, true);
      var w = new THREE.Group(), inner = new THREE.Group(); inner.add(o); w.add(inner);
      fit(o, { w: 0.5 }); o.position.y = 0;
      inner.rotation.y = BIRD_YAW[k] || 0;
      var mx = new THREE.AnimationMixer(o), clip = THREE.AnimationClip.findByName(g.animations, 'fly') || g.animations[0];
      if (clip) { var a = mx.clipAction(clip); a.play(); a.time = Math.random() * clip.duration; a.timeScale = 0.9 + Math.random() * 0.3; }
      cb({ o: w, mx: mx });
    }
    if (c.g) { make(c.g); return; }
    c.q.push(make); if (c.q.length > 1) return;
    if (!loader) loader = new THREE.GLTFLoader();
    loader.load(url('bird/' + k + '.glb'), function (g) { c.g = g; var q = c.q; c.q = []; q.forEach(function (f) { f(g); }); },
      null, function (e) { if (window.console) console.warn('Chim 3D lỗi', k, e); });
  };
  var BIRD_YAW = { raven: -Math.PI / 2 };
  /* cá, vịt 3D ở Bờ sông thay hình giấy (anh Han 19/12/2026): cá Quaternius Animated Fish Pack (CC0), vịt "Rigged Duck" trên OpenGameArt (CC0),
     chuyển bằng tools/art/hat2glb.py → assets3d/an/. Nhóm trả về nhìn về +z (cá đã nhìn +z, vịt mỏ +x nên xoay) */
  var AN_YAW = { duck: -Math.PI / 2 };
  R3.animal = function (nm, w, cb) {
    glb('an/' + nm + '.glb', function (q) {
      prep(q, true); fit(q, { w: w });
      var g = new THREE.Group(), inner = new THREE.Group(); inner.rotation.y = AN_YAW[nm] || 0; inner.add(q); g.add(inner); cb(g);
    });
  };   // mô hình mỏ hướng −z: xoay cho mỏ hướng +x
  R3.carModel = function (g) {
    glb(CAR_M[Math.floor(Math.random() * CAR_M.length)], function (o) { prep(o); fit(o, { w: 2.85 }); g.add(o); });
  };
  function lanes(d) {
    var RD = ROAD.slice(), C = G.country && G.country();
    ((C && C.roads) || []).forEach(function (r) {   // nối dài hai đầu ra đồng cỏ (xe chạy tiếp tới sau vòng núi rồi khuất trong sương)
      if (r.id !== d.id) return;
      var far = [r.bx - d.ox, r.by - d.oy], mid = [(r.ax + r.bx) / 2 - d.ox, (r.ay + r.by) / 2 - d.oy];
      if (r.end === 0) RD.unshift(far, mid); else RD.push(mid, far);
    });
    [-1, 1].forEach(function (side) {   // side 1: làn bên phải theo chiều đi xuống
      var pts = [], len = [0];
      for (var i = 0; i < RD.length; i++) {
        var a = RD[Math.max(0, i - 1)], b = RD[Math.min(RD.length - 1, i + 1)], tx = b[0] - a[0], ty = b[1] - a[1], tl = Math.sqrt(tx * tx + ty * ty);
        pts.push([(d.ox + RD[i][0] - ty / tl * 58 * side) * A.U, (d.oy + RD[i][1] + tx / tl * 58 * side) * A.U]);
        if (i) len.push(len[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
      }
      if (side < 0) { pts.reverse(); len = []; for (var j = 0; j < pts.length; j++) len.push(j ? len[j - 1] + Math.hypot(pts[j][0] - pts[j - 1][0], pts[j][1] - pts[j - 1][1]) : 0); }
      // đoạn trong phố: từ điểm đầu tới điểm cuối của đường tâm gốc (đếm theo số điểm đã nối thêm)
      var pre = RD.indexOf(ROAD[0]), post = RD.length - 1 - RD.indexOf(ROAD[ROAD.length - 1]), i0 = side < 0 ? post : pre, i1 = pts.length - 1 - (side < 0 ? pre : post);
      LANE.push({ pts: pts, len: len, total: len[len.length - 1], next: 1 + Math.random() * 2, c0: len[i0], c1: len[i1] });
    });
  }
  function at(L, s) {
    var i = 1; while (i < L.len.length - 1 && L.len[i] < s) i++;
    var a = L.pts[i - 1], b = L.pts[i], k = (s - L.len[i - 1]) / ((L.len[i] - L.len[i - 1]) || 1);
    return { x: a[0] + (b[0] - a[0]) * k, z: a[1] + (b[1] - a[1]) * k, yaw: Math.atan2(b[0] - a[0], b[1] - a[1]) };
  }
  function spawn(L, s) {
    var c = { L: L, s: s || 0, v: 0, max: 3.4 + Math.random() * 1.2, g: holder(0, 0, 0), yaw: null };
    glb(CAR_M[Math.floor(Math.random() * CAR_M.length)], function (o) { prep(o); fit(o, { w: 2.85 }); c.g.add(o); });
    CARS.push(c);
  }
  // Elevated orbital line. All fixed segments share one instanced draw.
  var metro=null;
  R3.buildMetro=function(districts){
    var T=THREE,u=A.U,x0=Infinity,x1=-Infinity,z0=Infinity,z1=-Infinity;
    districts.forEach(function(d){
      x0=Math.min(x0,d.ox*u-5);x1=Math.max(x1,(d.ox+d.s.w)*u+5);
      z0=Math.min(z0,d.oy*u-5);z1=Math.max(z1,(d.oy+d.s.h)*u+5);
    });
    if(!isFinite(x0+x1+z0+z1))return;
    var radius=8,points=[],color=G.lang()==='zh'?0xad4034:0x147694;
    [[x1-radius,z1-radius],[x0+radius,z1-radius],[x0+radius,z0+radius],[x1-radius,z0+radius]].forEach(function(c,j){
      for(var i=0;i<=10;i++){
        var angle=(j+i/10)*Math.PI/2;
        points.push(new T.Vector3(c[0]+radius*Math.cos(angle),5.7,c[1]+radius*Math.sin(angle)));
      }
    });
    var curve=new T.CatmullRomCurve3(points,true);curve.arcLengthDivisions=1200;
    var length=curve.getLength(),count=Math.ceil(length/1.6),step=length/count;
    var rail=parts(A.SC),i;
    for(i=0;i<count;i++){
      var p=curve.getPointAt(i/count),q=curve.getPointAt((i+1)/count);
      rail((p.x+q.x)/2,5.48,(p.z+q.z)/2,1.85,.42,step+.21,0x8898a4,Math.atan2(q.x-p.x,q.z-p.z));
      if(i%7===0)rail(p.x,2.65,p.z,.48,5.3,.56,0xaab4b7);
    }
    rail.finish().castShadow=false;
    metro={curve:curve,length:length,dist:0,cars:[]};
    for(i=0;i<6;i++){
      var g=new T.Group(),box=parts(g);
      box(0,.075,0,1.55,.15,3.9,0x35485c);
      box(-.74,1.09,0,.05,1.91,3.9,0x19354d);
      box(0,2.13,0,1.55,.18,3.9,0xdbe4ed);
      box(0,2.27,0,1,.11,2.26,0x829ba3);
      [-1,1].forEach(function(s){
        box(0,1.09,s*1.93,1.5,1.91,.04,0x214158);
        box(0,.43,s*1.95,1.5,.5,.04,0xe2e7ea);
        box(.74,.43,s*1.21,.05,.61,1.45,0xdadfe2);
        box(.74,.8,s*1.21,.05,.15,1.45,color);
        box(.74,1.46,s*1.21,.05,1.17,1.45,0x183349);
        box(.75,1.46,s*1.21,.05,1.17,.065,0xc5cfd9);
        box(s*.48,.48,1.98,.27,.11,.04,0xfff2be);
        var door=new T.Group(),panel=parts(door);
        panel(0,1.1,0,.06,1.92,.5,color);
        panel(.04,1.49,0,.025,.81,.37,0x26445b);
        panel.finish().castShadow=false;door.position.set(.8,0,s*.25);g.add(door);
      });
      box.finish().castShadow=false;A.SC.add(g);metro.cars.push(g);
    }
    metro.stops=[];
    if(G.metroStops)G.metroStops().forEach(function(s){
      var d=G.WORLD3D[s.scene];if(!d)return;
      var x=d.ox+s.x,y=d.oy+s.y;
      if(s.scene!=='newtown_zh'){
      var gate=holder(x,y-38,0),b=parts(gate);
      [-1,1].forEach(function(side){b(side*1.13,1.26,0,.14,2.52,.32,0x334657);});
      b(0,2.5,0,2.6,.42,.52,color);b(0,2.26,0,2.3,.045,.47,0xffedb2);
      b(.76,.63,0,.48,1.26,.4,0x35495e);b(.76,.97,.21,.39,.39,.03,0x85eedc);
      b(.76,.6,.21,.28,.06,.04,0x151c20);b.finish();
      A.plate(s.name,x,y,{a:1});
      }
      var target=new T.Vector3(x*u,5.7,y*u);
      // Assign each district to its own stretch of perimeter.
      if(s.scene==='campus_en'||s.scene==='oldtown_zh')target.z=z1;
      else if(s.scene==='center_zh'||s.scene==='home_en')target.x=x0;
      else if(s.scene==='street_en')target.x=x1;
      else target.z=z0;
      var best=Infinity,t=0;
      for(var j=0;j<count;j++){
        var dist=curve.getPointAt(j/count).distanceToSquared(target);
        if(dist<best){best=dist;t=j/count;}
      }
      metro.stops[s.index]=t*length;
      var platform=new T.Group(),v=curve.getTangentAt(t),deck=parts(platform);
      platform.scale.x=-1;platform.position.copy(curve.getPointAt(t));platform.rotation.y=Math.atan2(v.x,v.z);
      deck(-2,0,0,2.25,.28,14,0xabb5bf);deck(-1,.15,0,.12,.025,14,0xffc253);
      [-5,5].forEach(function(z){deck(-2.9,1.27,z,.11,2.56,.11,color);deck(-2,-2.9,z,.38,5.6,.45,0x8999a5);});
      deck(-2,2.7,0,2.32,.14,13,color);deck.finish();A.SC.add(platform);
    });
    moveMetro(0);
  };
  R3.startMetro=function(from,to){
    var m=metro;if(!m||m.trip||!isFinite(m.stops[from]+m.stops[to])||from===to)return null;
    var distance=(m.stops[to]-m.stops[from]+m.length)%m.length;
    m.trip={start:performance.now(),duration:Math.min(13500,5200+distance*48),origin:m.stops[from]+4.42,distance:distance};
    moveMetro(0);return m.trip;
  };
  R3.exitMetro=function(){if(metro&&metro.trip)metro.trip.exit=performance.now();};
  R3.endMetro=function(){
    if(!metro)return;
    metro.trip=null;metro.cars[1].children[0].position.z=-.25;metro.cars[1].children[1].position.z=.25;
  };
  function metroSole(n){return n && /^(f|g|hf)$/.test(n.giay)?.044:0;}
  R3.metroCamera=function(cam){
    if(!metro||!metro.trip)return;
    var car=metro.cars[1],v=car.position,a=car.rotation.y;
    var trip=metro.trip,ms=performance.now()-trip.start,exit=trip.exit;
    var f=exit?easeRide((performance.now()-exit)/1400):1-easeRide((ms-380)/1300);
    var opening=exit?1-easeRide((performance.now()-exit-1280)/400):Math.min(easeRide(ms/320),1-easeRide((ms-1660)/350))+easeRide((ms-trip.duration+380)/380);
    car.children[0].position.z=-.25-.49*opening;car.children[1].position.z=.25+.49*opening;
    if(ME&&ME.g){
      ME.blob.visible=false;ME.g.visible=f>.01;
      ME.g.position.set(v.x+(f*1.83+.08)*Math.cos(a),v.y+.15+metroSole(G.S.ngoai),v.z-(f*1.83+.08)*Math.sin(a));
      ME.g.rotation.y=a+(exit?1:-1)*Math.PI/2;
    }
    var radius=cam.aspect<1?11:8;
    cam.position.set(v.x+radius*Math.cos(a)-3*Math.sin(a),v.y+2.25,v.z-radius*Math.sin(a)-3*Math.cos(a));
    cam.lookAt(v.x,v.y+.45,v.z);
  };
  function moveMetro(dt){
    if(!metro)return;
    var m=metro;m.dist=(m.dist+dt*5.3)%m.length;
    if(m.trip){
      var a=m.trip,t=Math.max(0,Math.min(1,(performance.now()-a.start-2050)/(a.duration-2500)));
      m.dist=(a.origin+a.distance*t*t*(3-2*t))%m.length;
    }
    m.cars.forEach(function(g,i){
      var t=(m.dist+m.length-(i%3)*4.42)/m.length+Math.floor(i/3)*.5;
      g.position.copy(m.curve.getPointAt(t%1));
      var v=m.curve.getTangentAt(t%1);g.rotation.y=Math.atan2(v.x,v.z);
    });
  }
  R3.cars = function (d) {
    if (d.id !== 'home_en') return;
    lanes(d);
    LANE.forEach(function (L) { var w = L.c1 - L.c0; spawn(L, L.c0 + w * (0.2 + Math.random() * 0.2)); spawn(L, L.c0 + w * (0.6 + Math.random() * 0.2)); });
  };
  function updateCars(dt, FX, FZ, peds) {
    LANE.forEach(function (L) {
      L.next -= dt;
      if (L.next <= 0) {
        var free = true; CARS.forEach(function (c) { if (c.L === L && c.s < 4) free = false; });
        if (free && CARS.length < 8) spawn(L, 0);
        L.next = 3 + Math.random() * 5;
      }
    });
    for (var i = CARS.length - 1; i >= 0; i--) {
      var c = CARS[i], want = c.max, p = at(c.L, c.s);
      var limit=Infinity;
      CARS.forEach(function(o){
        if(o===c||o.L!==c.L||o.s<=c.s)return;
        var space=Math.max(0,o.s-c.s-3.2);
        limit=Math.min(limit,space);want=Math.min(want,o.v+space);
      });
      var fx = Math.sin(p.yaw), fz = Math.cos(p.yaw);
      peds.forEach(function (q) {   // người trước mũi xe: phanh
        var rx = q.x - p.x, rz = q.z - p.z, ahead = rx * fx + rz * fz, side = Math.abs(rx * fz - rz * fx);
        var radius=q===ME?R3.roadRadius():q.roadRadius||.3;
        if(ahead>0&&side<.82+radius){
          var space=Math.max(0,ahead-1.65-radius);
          limit=Math.min(limit,space);want=Math.min(want,space*2.2);
        }
      });
      c.v += (want - c.v) * Math.min(1, dt * (want < c.v ? 5 : 1.2));
      if(dt>0)c.v=Math.min(c.v,limit/dt);
      c.s += c.v * dt;
      if (c.s >= c.L.total) { A.SC.remove(c.g); CARS.splice(i, 1); continue; }
      p = at(c.L, c.s);
      if (c.yaw === null) c.yaw = p.yaw;
      var dy = p.yaw - c.yaw; while (dy > Math.PI) dy -= 2 * Math.PI; while (dy < -Math.PI) dy += 2 * Math.PI;
      c.yaw += dy * Math.min(1, dt * 6);
      c.g.position.set(p.x, 0, p.z); c.g.rotation.y = c.yaw;
      c.g.visible = (p.x - FX) * (p.x - FX) + (p.z - FZ) * (p.z - FZ) < 1600;   // xa quá 40 đơn vị (chìm trong sương): thôi vẽ cho nhẹ máy
    }
  }

  /* ---------- mỗi khung ---------- */
  R3.frame = function (dt, FX, FZ, P3, YAW, more) {
    sight.value.set(FX,.93+(G.jumpLift||0)*.72,FZ,ME&&ME.bike?(ME.bike.car ? .51:.83):1.12);
    if(willowTime){
      willowTime.value+=dt;
      waterNight.value=A.night?A.night():0;
      waterWind.value=G.W3D.wind?G.W3D.wind():1;
    }
    var current=vehicleKey();
    if(current!==selectedKey){
      Object.keys(garage).forEach(function(key){garage[key].bk.h.visible=key===current;});
      selectedKey=current;
    }
    if(P3 && P3.g) schoolGates.forEach(function(gate){
      var dx=P3.g.position.x-gate.root.position.x,dz=P3.g.position.z-gate.root.position.z;
      var arriving=neighborhood&&neighborhood.homes.some(function(h){
        var c=h.actor;return c&&c.g.visible&&Math.hypot(c.x-gate.root.position.x,c.z-gate.root.position.z)<1.7;
      });
      var pos=(arriving||dx*dx+dz*dz<1.94?1.46:.525)*gate.side;
      gate.leaf.position.x+=(pos-gate.leaf.position.x)*(1-Math.exp(-dt*9));
    });
    T += dt;
    for (var gi = 0; gi < GROUNDS.length; gi++) GROUNDS[gi].uTime.value = T;   // gợn nước trên mặt sông
    var nt = A.night ? A.night() : 0;   // ban đêm: cửa sổ phố cao tầng sáng đèn
    for (var nm = 0; nm < NIGHTM.length; nm++) {
      var q = NIGHTM[nm], on = nt > 0.3 ? 1 : 0;
      if (on !== q.on) { q.on = on; q.m.emissiveMap = on ? q.glow : q.map; }
      if (on) q.m.emissive.setScalar(nt * q.k); else q.m.emissive.copy(q.day);
    }
    // gió: cây nghiêng nhẹ quanh gốc, hai nhịp chồng nhau cho đỡ đều; gió mạnh hơn khi trời sắp mưa (G.W3D.wind)
    var wind = (G.W3D && G.W3D.wind ? G.W3D.wind() : 1) * 0.022;
    for (var t = 0; t < TREES.length; t++) {
      var tr = TREES[t], dx0 = tr.h.position.x - FX, dz0 = tr.h.position.z - FZ;
      if (dx0 * dx0 + dz0 * dz0 > 900) continue;
      tr.h.rotation.z = (Math.sin(T * 1.1 + tr.ph) + 0.35 * Math.sin(T * 2.7 + tr.ph * 2)) * wind * tr.k;
      tr.h.rotation.x = Math.sin(T * 0.8 + tr.ph * 1.7) * wind * 0.5 * tr.k;
    }
    countryFrame(dt, FX, FZ, wind);
    viewUpdate(); lodCells(dt);
    var peds = WALK.concat(more || []); if (P3 && P3.g.visible) peds.push(P3);
    commute(dt,FX,FZ,peds);
    updateWalk(dt, FX, FZ);
    var parked=garage[current];
    if(parked&&parked.bk.car)peds.push({x:parked.x,z:parked.z,roadRadius:1.44});
    moveMetro(dt);updateCars(dt, FX, FZ, peds);
    for (var i = 0; i < CHARS.length; i++) {
      var c = CHARS[i];
      if(c.commuter&&!c.g.visible)continue;
      if (c.npc) {   // người dân: mình tới gần thì quay sang, vẫy tay chào một lần
        var dx = FX - c.x, dz = FZ - c.z, cl = dx * dx + dz * dz < 5;
        c.want = cl ? Math.atan2(dx, dz) : c.want0;
        if (cl && !c.hi && c.acts.wave) { c.hi = 1; play(c, 'wave'); c.waveT = 2.2; }
        if (!cl && dx * dx + dz * dz > 12) c.hi = 0;
        if (c.waveT > 0 && (c.waveT -= dt) <= 0) play(c, cl ? 'talk' : c.base0);
        if (!cl && c.act === 'talk' && c.base0 !== 'talk') play(c, c.base0);
      }
      turn(c, dt);
      animate(c, dt, FX, FZ);
    }
    // nhà nằm giữa camera và mình thì mờ đi
    var cy = Math.cos(YAW), sy = Math.sin(YAW), cam = A.CAM && A.CAM.position;
    HOUSES.forEach(function (h) {
      var rx = h.x - FX, rz = h.z - FZ, fz = rx * sy + rz * cy, fx = rx * cy - rz * sy;
      var hide = fz > 0.1 && fz < 3.6 && Math.abs(fx) < h.w * 0.6;
      if (!hide && h.bb && cam) for (var k = 1; k <= 10 && !hide; k++) {   // đoạn thẳng mình → camera đi xuyên qua chân nhà
        var px = FX + (cam.x - FX) * k / 10, pz = FZ + (cam.z - FZ) * k / 10;
        hide = px > h.bb[0] - 0.2 && px < h.bb[2] + 0.2 && pz > h.bb[1] - 0.2 && pz < h.bb[3] + 0.2;
      }
      var want = hide ? 0.15 : 1;
      h.mats.forEach(function (m) {
        if (Math.abs(m.opacity - want) < 0.01) { if (want === 1 && m.transparent) { m.transparent = false; m.depthWrite = true; m.opacity = 1; } return; }
        m.transparent = true; m.depthWrite = want === 1; m.opacity += (want - m.opacity) * Math.min(1, dt * 6);
      });
    });
  };
  R3._chars = CHARS;   // soát lỗi (tools)
  R3._sc = function () { return A && A.SC; };   // đo độ nặng (tools/perf3d.mjs)
  R3.state = function () { return { nightM: NIGHTM.length, houses: HOUSES.length, chars: CHARS.length, ready: CHARS.filter(function (c) { return !!c.act; }).length, vrmFail: VR.fail, walkers: WALK.length, cars: CARS.length, models: Object.keys(CACHE).length }; };
})();
