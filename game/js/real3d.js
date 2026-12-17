/* Thành phố 3D thật (bản thử, anh Han 17/12/2026: "muốn app như đang chơi GTA"): khu Nhà mình (home_en) dựng bằng mô hình 3D
   thay cho tấm giấy: nhà, phòng gym, cây, hàng rào, đèn đường, biển, xe chạy trên con đường cong, người dân và người đi đường
   có xương, đứng thở, đi, chạy; nhân vật của mình là người 3D, camera thấp sau lưng.
   Bật / tắt ở Sảnh → Cài đặt (G.real3dOn, lưu trong máy). Tắt thì app như cũ.
   Mô hình: Kenney (CC0) City Kit Suburban, City Kit Roads, Car Kit, Animated Characters Protagonists, ở game/assets3d/.
   Nạp bằng GLTFLoader (vendor/GLTFLoader.min.js, three.js r128). world3d.js gọi các hàm G.R3.* khi dựng và mỗi khung.
   Vật chưa có mô hình (bến xe buýt, xe bánh, ghế, thùng rác, đá) vẫn là tấm giấy. */
var G = window.G || (window.G = {});

(function () {
  var R3 = G.R3 = {}, A = null, loader = null, CACHE = {}, ANIMS = {}, animQ = [];
  var BASE = 'assets3d/';
  var HOUSES = [], CHARS = [], WALK = [], CARS = [], T = 0;
  /* người 3D (bản Kenney) anh Han thấy chưa đẹp (17/12/2026): người, Kai vẫn là tấm giấy vẽ tay; bật lại khi có mô hình người đẹp hơn */
  var PEOPLE3D = false;
  R3.people = function () { return PEOPLE3D; };
  R3.on = function (d) { return !!(G.real3dOn && G.real3dOn() && window.THREE && THREE.GLTFLoader && (!d || d.id === 'home_en')); };
  function url(p) { return (G.assetBase ? G.assetBase() : '') + BASE + p + '?v=' + (G.APP_VER || '1'); }

  /* ---------- nạp mô hình ---------- */
  var MAT = {};
  function lambert(m, own, skin) {   // vật liệu Lambert (nhẹ cho iPad) giữ màu và hình của mô hình
    var key = m.uuid + (skin ? 's' : '');
    if (!own && MAT[key]) return MAT[key];
    var n = new THREE.MeshLambertMaterial({ map: m.map || null, color: m.color ? m.color.clone() : 0xffffff, skinning: !!skin, side: THREE.FrontSide });
    if (!own) MAT[key] = n;
    return n;
  }
  function prep(o, own) {
    o.traverse(function (m) {
      if (!m.isMesh) return;
      m.castShadow = true; m.receiveShadow = true;
      m.material = Array.isArray(m.material) ? m.material.map(function (x) { return lambert(x, own, m.isSkinnedMesh); }) : lambert(m.material, own, m.isSkinnedMesh);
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
  /* người: mỗi người một lần đọc tệp (xương không chép được bằng clone), tệp tải một lần */
  var BUF = {};
  function person(name, cb) {
    function go(b) { loader.parse(b, url(name).replace(/[^/]*$/, ''), function (g) { cb(g.scene); }); }
    var c = BUF[name];
    if (c && c.buf) { go(c.buf); return; }
    if (c) { c.q.push(go); return; }
    c = BUF[name] = { q: [go] };
    var fl = new THREE.FileLoader(); fl.setResponseType('arraybuffer');
    fl.load(url(name), function (b) { c.buf = b; var q = c.q; c.q = []; q.forEach(function (f) { f(b); }); });
  }
  function anims(cb) {
    if (ANIMS.Walk) { cb(); return; }
    animQ.push(cb); if (animQ.length > 1) return;
    var left = 3;
    ['idle', 'walk', 'run'].forEach(function (a) {
      loader.load(url('p/anim-' + a + '.glb'), function (g) {
        g.animations.forEach(function (cl) { if (!/Pose/.test(cl.name)) ANIMS[cl.name] = cl; });
        if (--left === 0) { var q = animQ; animQ = []; q.forEach(function (f) { f(); }); }
      });
    });
  }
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
    A = api;
    loader = new THREE.GLTFLoader();
    A.R.toneMapping = THREE.NoToneMapping;
    ((G.PEOPLE && G.PEOPLE.home_en) || []).forEach(function (o) {
      var f = OFF[o.npc]; if (!f || o.r3moved) return;
      o.x += f[0]; o.y += f[1]; o.r3moved = 1;
    });
  };
  /* nhà: "Nhà của bạn", phòng gym, hai nhà hàng xóm (chỉ để ngắm, có chặn đường: G.SCENES.home_en.deco) */
  var BLD = { home: { m: 's/building-type-k.glb', w: 3.1 } };
  R3.building = function (d, b) {
    var B = BLD[b.id]; if (!B) return false;
    house(d, b.x, b.y, B.m, B.w, { kind: 'b', id: d.id, x: b.x, y: b.y + 18 });
    A.plate(b.name, d.ox + b.x, d.oy + b.y + 26, { a: 1 });
    return true;
  };
  function house(d, x, y, m, w, pk) {
    var h = holder(d.ox + x, d.oy + y, 0), e = { h: h, x: (d.ox + x) * A.U, z: (d.oy + y) * A.U, w: w, mats: [] };
    glb(m, function (o) {
      prep(o, true); fit(o, { wx: w, front: true }); h.add(o);
      // chân nhà thật của mô hình thành ô chặn đường (engine.js blockedIn đọc scene.r3box khi bật bản 3D thật)
      h.updateMatrixWorld(true); var bb = new THREE.Box3().setFromObject(o), s = d.s;
      (s.r3box || (s.r3box = [])).push([bb.min.x / A.U - d.ox + 6, bb.min.z / A.U - d.oy + 6, bb.max.x / A.U - d.ox - 6, bb.max.z / A.U - d.oy - 4]);
      o.traverse(function (q) { if (q.isMesh) e.mats.push(q.material); });
      if (pk) pickable(o, pk);
    });
    HOUSES.push(e);
    return e;
  }
  R3.deco = function (d) {
    (d.s.deco || []).forEach(function (q) { house(d, q.x, q.y, q.m, q.w * A.U, null); });
  };
  /* cây, hàng rào, đèn, biển: có mô hình thì thay tấm giấy */
  R3.prop = function (d, p) {
    var m = null, o = {};
    if (/tree/.test(p.img)) { m = p.s >= 240 ? 's/tree-large.glb' : 's/tree-small.glb'; o.h = p.s * A.U * 0.95; }
    else if (/bush|flowerbox/.test(p.img)) { m = 's/planter.glb'; o.w = p.s * A.U * 0.75; }
    else if (/fence/.test(p.img)) { m = 's/fence-1x3.glb'; o.w = p.s * A.U; }
    else if (/lamp/.test(p.img)) { m = 'r/light-curved.glb'; o.h = p.s * A.U * 1.15; }
    else if (/signpost/.test(p.img)) { m = 'r/road-sign-street.glb'; o.h = p.s * A.U * 1.05; }
    if (!m) return false;
    var h = holder(d.ox + p.x, d.oy + p.y, /lamp/.test(p.img) ? Math.PI / 2 : 0);
    glb(m, function (q) { prep(q); fit(q, o); h.add(q); });
    return true;
  };
  /* người dân đứng ở nơi nói chuyện; quán có hình toà nhà (phòng gym) thì dựng nhà 3D */
  var SKIN = { ben: ['character-large', 'street-masculine'], mia: ['character-feminine', 'skater-feminine'], carlos: ['character-large', 'skater-masculine'],
    dan: ['character-medium', 'skater-masculine'], max: ['character-large', 'adventurer'] };
  var OFF = { dan: [-60, 0], carlos: [30, 0] };   // người đứng sát mép đường: lùi vào vỉa hè cho xe 3D đi qua (dời luôn chỗ nói chuyện, R3.init)
  R3.person = function (d, o, e) {
    if (o.bimg) {
      house(d, o.x, o.y + 14, 's/building-type-t.glb', (o.bs || 260) * A.U, { kind: 'npc', id: d.id, x: o.x, y: o.y + 40 });
      A.plate(o.stall, d.ox + o.x, d.oy + o.y + 40, { a: 1 });
      e.bx = (d.ox + o.x) * A.U; e.bz = (d.oy + o.y) * A.U; e.bh = 2.4; A.NPCW.push(e);
      return true;
    }
    var n = G.NPCS[o.npc]; if (!n || !PEOPLE3D) return false;
    var sk = SKIN[o.npc] || ['character-medium', 'adventurer'];
    var DIRY = { down: 0, up: Math.PI, left: -Math.PI / 2, right: Math.PI / 2 };
    var off = [0, 0];   // chỗ đứng đã dời trong R3.init
    var c = char(sk[0], sk[1], d.ox + o.x + off[0], d.oy + o.y + off[1], 1.18, { kind: 'npc', id: d.id, x: o.x, y: o.y + 40 });
    c.yaw = c.want = DIRY[o.dir] || 0; c.npc = true;
    A.plate(n.name, d.ox + o.x + off[0], d.oy + o.y + off[1] + 22, { a: 1 });
    e.bx = c.x; e.bz = c.z; e.bh = 1.62; A.NPCW.push(e);
    return true;
  };
  /* người 3D: mô hình + da + đứng / đi / chạy */
  function char(model, skin, gx, gy, h, pk) {
    var c = { g: holder(gx, gy, 0), x: gx * A.U, z: gy * A.U, yaw: 0, want: 0, act: null, acts: {}, sp: 0 };
    c.blob = A.blob(0.26); c.blob.position.set(c.x, 0.012, c.z);
    var tx = new THREE.TextureLoader().load(url('p/' + skin + '.png')); tx.flipY = false; tx.encoding = THREE.sRGBEncoding;
    person('p/' + model + '.glb', function (o) {
      o.traverse(function (m) { if (m.isMesh) { m.castShadow = true; m.frustumCulled = false; m.material = new THREE.MeshLambertMaterial({ map: tx, skinning: !!m.isSkinnedMesh }); } });
      fit(o, { h: h }); c.g.add(o); c.o = o;
      if (pk) pickable(o, pk);
      c.mix = new THREE.AnimationMixer(o);
      anims(function () { ['Idle', 'Walk', 'Run'].forEach(function (k) { if (ANIMS[k]) c.acts[k] = c.mix.clipAction(ANIMS[k]); }); play(c, c.moving ? 'Walk' : 'Idle'); });
    });
    CHARS.push(c);
    return c;
  }
  function play(c, k) {
    if (c.act === k || !c.acts[k]) return;
    var nx = c.acts[k], old = c.act && c.acts[c.act];
    nx.reset(); nx.play(); if (old) nx.crossFadeFrom(old, 0.2, false);
    c.act = k;
  }
  function turn(c, dt) {
    var d = c.want - c.yaw; while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI;
    c.yaw += d * Math.min(1, dt * 10); c.g.rotation.y = c.yaw;
  }

  /* ---------- nhân vật của mình ---------- */
  R3.player = function () {
    var c = char('character-medium', 'adventurer', 0, 0, 1.22, null);
    c.base = 'r3'; c.S = 120; c.dir = 'down'; c.t = 0;
    return c;
  };
  var DIRV = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] };
  R3.drawPlayer = function (c, px, pz, moving, edir, dt, hidden) {
    var dx = px - c.x, dz = pz - c.z, dd = Math.sqrt(dx * dx + dz * dz), v = dt > 0 ? dd / dt : 0;
    c.sp += (v - c.sp) * Math.min(1, dt * 8);
    if (moving && dd > 1e-4) c.want = Math.atan2(dx, dz);
    else if (!moving && edir && edir !== c.edir) { var q = DIRV[edir] || DIRV.down; c.want = Math.atan2(q[0], q[1]); }
    c.edir = edir;
    c.x = px; c.z = pz; c.moving = moving;
    c.g.position.set(px, 0, pz); c.blob.position.set(px, 0.012, pz);
    c.g.visible = c.blob.visible = !hidden;
    if (c.mix) {
      play(c, moving ? (c.sp > 3.2 ? 'Run' : 'Walk') : 'Idle');
      if (c.acts.Walk) c.acts.Walk.timeScale = Math.max(0.6, Math.min(1.6, c.sp / 1.9));
    }
  };

  /* ---------- người đi đường 3D ---------- */
  var WSK = [['character-feminine', 'skater-feminine'], ['character-medium', 'street-masculine'], ['character-small', 'adventurer']];
  R3.walkers = function (d) {
    for (var i = 0; i < 3; i++) {
      var sp = A.freeSpot(d), c = char(WSK[i][0], WSK[i][1], sp.x / A.U, sp.z / A.U, i === 2 ? 0.95 : 1.16, null);
      c.d = d; c.wait = Math.random() * 2; c.speed = 1.0 + Math.random() * 0.3; WALK.push(c);
    }
  };
  function updateWalk(dt, FX, FZ) {
    WALK.forEach(function (w) {
      var pdx = FX - w.x, pdz = FZ - w.z, near = pdx * pdx + pdz * pdz < 1.6;
      if (w.wait > 0 || near) { w.wait -= dt; w.moving = false; if (near) w.want = Math.atan2(pdx, pdz); }
      else {
        if (!w.goal) { var g = A.freeSpot(w.d), gx = g.x - w.x, gz = g.z - w.z, gl = Math.sqrt(gx * gx + gz * gz); if (gl > 5) { g.x = w.x + gx / gl * 5; g.z = w.z + gz / gl * 5; } w.goal = g; }
        var ex = w.goal.x - w.x, ez = w.goal.z - w.z, el = Math.sqrt(ex * ex + ez * ez);
        if (el < 0.08) { w.goal = null; w.wait = 1 + Math.random() * 3; w.moving = false; }
        else if (!A.tryMove(w, ex / el, ez / el, Math.min(el, w.speed * dt))) { w.goal = null; w.wait = 0.3; w.moving = false; }
        else { w.moving = true; w.want = Math.atan2(ex, ez); }
      }
      w.g.position.set(w.x, 0, w.z); w.blob.position.set(w.x, 0.012, w.z);
      play(w, w.moving ? 'Walk' : 'Idle');
    });
  }

  /* ---------- xe chạy trên con đường cong của khu Nhà mình (đường tâm đo từ tờ bản đồ, px) ---------- */
  var ROAD = [[1200, -60], [1168, 0], [1092, 48], [998, 96], [907, 144], [813, 192], [747, 240], [714, 288], [700, 336], [705, 384], [724, 432], [751, 480],
    [780, 528], [807, 576], [824, 624], [831, 672], [822, 720], [800, 768], [760, 816], [678, 864], [557, 912], [443, 960], [328, 1008], [250, 1045], [130, 1100]];
  var LANE = [], CAR_M = ['c/sedan.glb', 'c/taxi.glb', 'c/suv.glb', 'c/van.glb', 'c/hatchback-sports.glb'];
  function lanes(d) {
    [-1, 1].forEach(function (side) {   // side 1: làn bên phải theo chiều đi xuống
      var pts = [], len = [0];
      for (var i = 0; i < ROAD.length; i++) {
        var a = ROAD[Math.max(0, i - 1)], b = ROAD[Math.min(ROAD.length - 1, i + 1)], tx = b[0] - a[0], ty = b[1] - a[1], tl = Math.sqrt(tx * tx + ty * ty);
        pts.push([(d.ox + ROAD[i][0] - ty / tl * 58 * side) * A.U, (d.oy + ROAD[i][1] + tx / tl * 58 * side) * A.U]);
        if (i) len.push(len[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
      }
      if (side < 0) { pts.reverse(); len = []; for (var j = 0; j < pts.length; j++) len.push(j ? len[j - 1] + Math.hypot(pts[j][0] - pts[j - 1][0], pts[j][1] - pts[j - 1][1]) : 0); }
      LANE.push({ pts: pts, len: len, total: len[len.length - 1], next: 1 + Math.random() * 2 });
    });
  }
  function at(L, s) {
    var i = 1; while (i < L.len.length - 1 && L.len[i] < s) i++;
    var a = L.pts[i - 1], b = L.pts[i], k = (s - L.len[i - 1]) / ((L.len[i] - L.len[i - 1]) || 1);
    return { x: a[0] + (b[0] - a[0]) * k, z: a[1] + (b[1] - a[1]) * k, yaw: Math.atan2(b[0] - a[0], b[1] - a[1]) };
  }
  function spawn(L, s) {
    var c = { L: L, s: s || 0, v: 0, max: 3.4 + Math.random() * 1.2, g: holder(0, 0, 0), yaw: null };
    glb(CAR_M[Math.floor(Math.random() * CAR_M.length)], function (o) { prep(o); fit(o, { w: 1.6 }); c.g.add(o); });
    CARS.push(c);
  }
  R3.cars = function (d) {
    lanes(d);
    LANE.forEach(function (L) { spawn(L, L.total * (0.25 + Math.random() * 0.2)); spawn(L, L.total * (0.65 + Math.random() * 0.2)); });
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
      CARS.forEach(function (o) { if (o !== c && o.L === c.L) { var gap = o.s - c.s; if (gap > 0 && gap < 3.2) want = Math.min(want, gap < 2.2 ? 0 : o.v); } });
      var fx = Math.sin(p.yaw), fz = Math.cos(p.yaw);
      peds.forEach(function (q) {   // người trước mũi xe: phanh
        var rx = q.x - p.x, rz = q.z - p.z, ahead = rx * fx + rz * fz, side = Math.abs(rx * fz - rz * fx);
        if (ahead > 0 && ahead < 2.8 && side < 0.75) want = 0;
      });
      c.v += (want - c.v) * Math.min(1, dt * (want < c.v ? 5 : 1.2));
      c.s += c.v * dt;
      if (c.s >= c.L.total) { A.SC.remove(c.g); CARS.splice(i, 1); continue; }
      p = at(c.L, c.s);
      if (c.yaw === null) c.yaw = p.yaw;
      var dy = p.yaw - c.yaw; while (dy > Math.PI) dy -= 2 * Math.PI; while (dy < -Math.PI) dy += 2 * Math.PI;
      c.yaw += dy * Math.min(1, dt * 6);
      c.g.position.set(p.x, 0, p.z); c.g.rotation.y = c.yaw;
    }
  }

  /* ---------- mỗi khung ---------- */
  R3.frame = function (dt, FX, FZ, P3, YAW, more) {
    T += dt;
    var peds = WALK.concat(more || []); if (P3 && P3.g.visible) peds.push(P3);
    updateWalk(dt, FX, FZ);
    updateCars(dt, FX, FZ, peds);
    for (var i = 0; i < CHARS.length; i++) {
      var c = CHARS[i];
      if (c.npc) { var dx = FX - c.x, dz = FZ - c.z; c.want = dx * dx + dz * dz < 5 ? Math.atan2(dx, dz) : c.want0 !== undefined ? c.want0 : (c.want0 = c.want); }
      turn(c, dt);
      if (c.mix) c.mix.update(dt);
    }
    // nhà nằm giữa camera và mình thì mờ đi
    var cy = Math.cos(YAW), sy = Math.sin(YAW);
    HOUSES.forEach(function (h) {
      var rx = h.x - FX, rz = h.z - FZ, fz = rx * sy + rz * cy, fx = rx * cy - rz * sy;
      var hide = fz > 0.1 && fz < 3.6 && Math.abs(fx) < h.w * 0.6, want = hide ? 0.3 : 1;
      h.mats.forEach(function (m) {
        if (Math.abs(m.opacity - want) < 0.01) { if (want === 1 && m.transparent) { m.transparent = false; m.depthWrite = true; m.opacity = 1; } return; }
        m.transparent = true; m.depthWrite = want === 1; m.opacity += (want - m.opacity) * Math.min(1, dt * 6);
      });
    });
  };
  R3.state = function () { return { houses: HOUSES.length, chars: CHARS.length, ready: CHARS.filter(function (c) { return !!c.act; }).length, walkers: WALK.length, cars: CARS.length, models: Object.keys(CACHE).length }; };
})();
