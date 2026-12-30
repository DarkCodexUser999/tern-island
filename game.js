// Tern Island: player, vehicles, flight, traffic, sky and screen.
{
  const T = THREE, W = World, { Mesher, mats, C, SEA, clamp, lerp, smooth } = W;
  const $ = id => document.getElementById(id);
  const wrap = a => Math.atan2(Math.sin(a), Math.cos(a));
  const ease = (rate, dt) => 1 - Math.exp(-rate * dt);
  const rand = (a, b) => a + Seed.play() * (b - a);

  const DARK = '#15171a', { CARS, PLANES } = Models;
  const paints = ['#7d1c14', '#1c3a46', '#a9adb0', '#d6d6d1', '#23262a', '#2f4a6b', '#5a5f52', '#8a6a2a'];

  // ---------- scene ----------
  let R;
  try { R = new T.WebGLRenderer({ canvas: $('view'), antialias: false, powerPreference: 'high-performance' }); }
  catch (e) { $('go').textContent = 'Cannot start'; $('intro').textContent = 'This game needs WebGL, and this browser has it turned off. Turn on hardware acceleration or try another browser.'; throw e; }
  let ratio = Math.min(devicePixelRatio || 1, 1.25);
  R.setPixelRatio(ratio); R.shadowMap.enabled = true; R.shadowMap.type = T.PCFSoftShadowMap; R.shadowMap.autoUpdate = false; R.toneMapping = T.ACESFilmicToneMapping; R.toneMappingExposure = .82;
  const scene = new T.Scene(), cam = new T.PerspectiveCamera(62, 1, .5, 9000);
  scene.fog = new T.FogExp2('#cfe3df', .00022);
  let pic = null;
  const size = () => { R.setSize(innerWidth, innerHeight, false); cam.aspect = innerWidth / innerHeight; cam.updateProjectionMatrix(); if (pic) pic.size(ratio); };
  addEventListener('resize', size); size();

  const sun = new T.DirectionalLight('#fff', 4);
  sun.castShadow = true; sun.shadow.mapSize.set(4096, 4096); sun.shadow.bias = -.00025; sun.shadow.normalBias = .06; sun.shadow.radius = 2; sun.shadow.camera.near = 1; sun.shadow.camera.far = 1300;
  scene.add(sun, sun.target);
  const sky = Look.sky; scene.add(sky);
  const hTex = new T.DataTexture(W.grid, W.SEG + 1, W.SEG + 1, T.RedFormat, T.FloatType); hTex.needsUpdate = true; const hu = { hMap: { value: hTex }, hInfo: { value: new T.Vector2(W.SEG, W.SIZE) } };
  const sea = Look.makeSea(SEA, hu); scene.add(sea);
  W.build(scene);
  const maskTex = new T.CanvasTexture(W.drawMask(1600)); maskTex.flipY = false; maskTex.generateMipmaps = false; maskTex.minFilter = T.LinearFilter;
  const grass = Look.makeGrass(hu, maskTex, W.terrain, W.SIZE); scene.add(grass);
  pic = Look.picture(R, scene, cam, [sky, grass, W.world.glass, sea, ...W.world.leaves, ...W.world.hide]); pic.size(ratio);

  let hour = 13.3; const PACE = 90; // real seconds to an hour of the day
 
  function light(focus) {
    const dir = Look.daylight(hour, sun, scene, R), up = cam.position.y - W.terrain(focus.x, focus.z), wide = clamp(46 + up * 1.5, 55, 460), s = sun.shadow.camera;
    if (Math.abs(s.right - wide) > wide * .12) { s.left = s.bottom = -wide; s.right = s.top = wide; s.updateProjectionMatrix(); sun.shadow.normalBias = wide / 900; }
    // follow the view in whole shadow pixels so edges do not crawl
    cam.getWorldDirection(aim); const c = V.set(focus.x + aim.x * wide * .55, focus.y, focus.z + aim.z * wide * .55), g = s.right * 2 / 4096 * 8; sun.target.position.set(Math.round(c.x / g) * g, Math.round(c.y / g) * g, Math.round(c.z / g) * g);
    sun.position.copy(sun.target.position).addScaledVector(dir, 650); grass.visible = up < 45 && quality > 0; if (grass.visible) grass.userData.follow(cam);
  }
  const aim = new T.Vector3(), V = new T.Vector3(); let quality = 2;

  // ---------- people ----------
  Crowd.make(scene);

  // ---------- vehicle objects ----------
  const vehicles = [], blur = new T.MeshStandardMaterial({ color: '#22262a', transparent: true, opacity: .2, side: T.DoubleSide, depthWrite: false, roughness: .4 });
  function vehicle(kind, x, z, yaw, paint, y = 1, skin = null, made = null) {
    const plane = PLANES[kind], spec = made || plane || CARS[kind], colour = paint || spec.paint || paints[Math.floor(Seed.play() * paints.length)], g = Models.build(spec, colour, skin);
    const v = { kind, spec, plane: !!plane, g, pos: new T.Vector3(x, W.floor(x, z, y), z), yaw, pitch: 0, roll: 0, v: 0, slip: 0, vy: 0, steer: 0, throttle: 0, air: false, wheels: [], props: [], home: { x, y, z, yaw }, r: spec.r || spec.half, idle: 0 };
    const wheel = (px, pz, r, front) => { const h = new T.Group(), o = Models.wheel(r, plane ? r * .55 : spec.len > 2.5 ? .32 : .22); h.add(o); h.position.set(px, r, pz); g.add(h); v.wheels.push({ h, o, r, front }); };
    if (plane) spec.gear.forEach(([px, pz, r]) => wheel(px, pz, r, kind === 'albatross' ? pz > 0 : px === 0)); else spec.wheels.forEach(([px, pz], i) => { wheel(px, pz, spec.wr, i === 0); wheel(-px, pz, spec.wr, i === 0); });
    if (plane) spec.props.forEach(([px, py, pz, r]) => { const q = new Mesher().cyl(0, -.2, .05, .03, .19, .45, '#8d9498', 14, Math.PI / 2); for (let i = 0; i < 3; i++) { const a = i * 2.094; q.box(Math.sin(a) * r * .55, Math.cos(a) * r * .55 - r * .45, 0, .13, r * .9, .035, DARK, 0, 0, -a); } const p = q.mesh(mats.trim), disc = new T.Mesh(new T.CircleGeometry(r, 40), blur); disc.position.z = .02; p.add(disc); p.disc = disc; p.position.set(px, py, pz); g.add(p); v.props.push(p); });
    g.rotation.order = 'YXZ'; scene.add(g); vehicles.push(v); sync(v, 0); return v;
  }
  function sync(v, dt) {
    v.g.position.copy(v.pos); v.g.rotation.set(-v.pitch, v.yaw, v.roll);
    for (const w of v.wheels) { if (!v.air) w.o.rotation.x += v.v * dt / w.r; if (w.front) w.h.rotation.y = v.steer * .45; }
    for (const p of v.props) p.disc.visible = v.throttle > .15, p.rotation.z += (v.throttle > .02 ? 14 + v.throttle * 34 : v.v * .3) * dt;
  }
  function goHome(v) { v.pos.set(v.home.x, W.floor(v.home.x, v.home.z, v.home.y), v.home.z); v.yaw = v.home.yaw; v.pitch = v.roll = v.v = v.slip = v.vy = v.throttle = v.steer = 0; v.air = false; v.lost = 0; sync(v, 0); }

  W.parking.forEach(p => vehicle(p.kind, p.x, p.z, p.yaw, 0, p.y || 1));
  vehicle('sandpiper', -330, 208, Math.PI, '#8f2417'); vehicle('sandpiper', -262, 160, Math.PI, '#1d4a5c');
  vehicle('heron', -190, 158, Math.PI, '#1f4a55'); vehicle('sandpiper', 150, 154, Math.PI, '#b98a1e');
  vehicle('albatross', -135, 158, Math.PI, '#8f2a1b'); vehicle('albatross', 45, 158, Math.PI, '#1d4650');

  const apron = Apron.make({ scene, vehicle, sync }); Flow.make(scene);

  // ---------- traffic ----------
  const traffic = [];
  function nextNode(a, b) { const o = W.links[b].filter(n => n !== a); return o.length ? o[Math.floor(Seed.play() * o.length)] : a; }
  for (let i = 0; i < 16; i++) {
    const a = Math.floor(i / 16 * W.nodes.length), b = W.links[a][0], n = W.nodes[a];
    const v = vehicle(['pip', 'drover', 'van', 'comet', 'pip'][i % 5], n.x, n.z, 0); v.ai = { a, b, s: rand(0, 10), wait: 0, bold: 0 }; traffic.push(v);
    drive(v, 0, true);
  }
  function drive(v, dt, snap) {
    const q = v.ai, A = W.nodes[q.a], B = W.nodes[q.b], dx = B.x - A.x, dz = B.z - A.z, len = Math.hypot(dx, dz) || 1, ux = dx / len, uz = dz / len;
    // the lane is on the right-hand side of travel
    const tx = A.x + ux * q.s - uz * 2.8, tz = A.z + uz * q.s + ux * 2.8;
    if (snap) { v.pos.set(tx, W.floor(tx, tz, A.up || B.up ? 5 : .3), tz); v.yaw = Math.atan2(ux, uz); return sync(v, 0); }
    let clear = true; const fx = Math.sin(v.yaw), fz = Math.cos(v.yaw);
    const blocks = (p, r, other) => { const ox = p.x - v.pos.x, oz = p.z - v.pos.z, f = ox * fx + oz * fz, s = Math.abs(ox * fz - oz * fx); if (f > 0 && f < 9 + v.v * .7 + r && s < 1.5 + r && Math.abs(p.y - v.pos.y) < 4 && !(other && other.ai && q.bold > 0)) clear = false; };
    if (me.mode === 'foot') blocks(me.pos, .5);
    for (const o of vehicles) if (o !== v && Math.abs(o.pos.x - v.pos.x) < 40 && Math.abs(o.pos.z - v.pos.z) < 40) { const aside = o !== me.car && !o.ai && o.v < .5; if (!aside) blocks(o.pos, o.r * .6, o); }
    for (const p of folk) if (p.b.on && Math.abs(p.pos.x - v.pos.x) < 16) blocks(p.pos, .2);
    q.bold -= dt; q.wait = clear ? 0 : q.wait + dt; if (q.wait > 3) { q.bold = 2.5; q.wait = 0; }
    const corner = Math.min(1, (len - q.s) / 22 + .42), goal = clear ? (Math.hypot(v.pos.x, v.pos.z) > 760 ? 19 : 11.5) * corner : 0;
    v.v += clamp(goal - v.v, -16 * dt, 5 * dt); if (v.v < .05) v.v = 0;
    q.s += v.v * dt; if (q.s >= len) { const n = nextNode(q.a, q.b); q.s -= len; q.a = q.b; q.b = n; }
    if (v.v > .1) {
      const mx = (tx - v.pos.x) * ease(3.2, dt), mz = (tz - v.pos.z) * ease(3.2, dt); v.pos.x += mx; v.pos.z += mz;
      if (Math.hypot(mx, mz) > .001) { const d = wrap(Math.atan2(mx, mz) - v.yaw); v.yaw += d * ease(6, dt); v.steer = clamp(d * 2, -1, 1); }
    }
    settle(v, dt); sync(v, dt);
  }
  // sit a car on the slope beneath it
  function settle(v, dt) {
    const L = v.spec.len + .2, sx = Math.sin(v.yaw), cz = Math.cos(v.yaw), H = (f, s) => W.floor(v.pos.x + sx * f + cz * s, v.pos.z + cz * f - sx * s, v.pos.y, .9);
    const a = H(L, 0), b = H(-L, 0), c = H(0, .8), d = H(0, -.8), ground = Math.max((a + b) / 2, (c + d) / 2);
    v.vy -= 22 * dt; v.pos.y += v.vy * dt;
    if (v.pos.y <= ground + .02) { const up = (ground - v.pos.y) / Math.max(dt, .008); v.pos.y = ground; v.vy = clamp(up * .55, 0, 7) * (Math.abs(v.v) > 9 ? 1 : 0); v.air = false; } else if (v.pos.y > ground + .35) v.air = true;
    if (!v.air) { v.pitch += (Math.atan2(a - b, 2 * L) - v.pitch) * ease(12, dt); v.roll += (Math.atan2(c - d, 1.6) - v.roll) * ease(12, dt); }
    return ground;
  }

  // ---------- townsfolk ----------
  const folk = [], any = a => a[Math.floor(Seed.play() * a.length)];
  function local(x, z, path) { const b = Crowd.add({}, x, W.floor(x, z, 2), z, rand(-3, 3)), p = { b, pos: b.pos, path, i: 0, pace: rand(1.15, 1.6), wait: 0 }; folk.push(p); return p; }
  for (let i = 0; i < 24; i++) {
    const bx = i % 5, bz = i % 3, x0 = W.xs[bx] + 9.2, x1 = W.xs[bx + 1] - 9.2, z0 = W.zs[bz] + 9.2, z1 = W.zs[bz + 1] - 9.2, loop = [[x0, z0], [x1, z0], [x1, z1], [x0, z1]];
    if (i % 2) loop.reverse(); const k = i % 4, t = Seed.play(), a = loop[k], b = loop[(k + 1) % 4]; local(lerp(a[0], b[0], t), lerp(a[1], b[1], t), loop).i = (k + 1) % 4;
  }
  function stroll(p, dt) {
    const b = p.b, near = Math.hypot(p.pos.x - cam.position.x, p.pos.z - cam.position.z) < 150; b.on = near;
    const t = p.path[p.i], dx = t[0] - p.pos.x, dz = t[1] - p.pos.z, d = Math.hypot(dx, dz); let sp = p.pace, face = Math.atan2(dx, dz), quick = 3.2;
    if (p.wait > 0) { p.wait -= dt; sp = 0; if (p.wait <= 0) b.pose = 'stand'; } else if (d < .9) { p.i = (p.i + 1) % p.path.length; if (Seed.play() < .3) { p.wait = rand(3, 9); b.pose = any(['stand', 'stand', 'phone', 'call']); } }
    // step briskly out of the way of anything rolling towards them
    if (near) for (const v of vehicles) { const ox = p.pos.x - v.pos.x, oz = p.pos.z - v.pos.z, r = v.r + 2.2 + Math.abs(v.v) * .35; if (Math.abs(v.v) > 1.5 && ox * ox + oz * oz < r * r) { const fx = Math.sin(v.yaw), fz = Math.cos(v.yaw), side = ox * fz - oz * fx >= 0 ? 1 : -1; face = Math.atan2(fz * side, -fx * side); sp = 5.6; quick = 9; p.wait = 0; b.pose = 'stand'; } }
    const by = near && me.mode === 'foot' ? p.pos.distanceTo(me.pos) : 99; b.eye = by < 3.2 ? hero.gaze : null;
    if (by < .75) { const a = Math.atan2(p.pos.x - me.pos.x, p.pos.z - me.pos.z); p.pos.x += Math.sin(a) * dt * 1.6; p.pos.z += Math.cos(a) * dt * 1.6; }
    const turn = clamp(wrap(face - b.yaw) * 6, -quick, quick) * (sp ? 1 : 0); b.yaw += turn * dt; if (sp) sp *= 1 - .6 * smooth(.7, 2, Math.abs(wrap(face - b.yaw)));
    b.speed += clamp(sp - b.speed, -4.5 * dt, (sp > 2 ? 7 : 2.6) * dt); b.bank = lerp(b.bank, clamp(-b.speed * turn * .06, -.12, .12), ease(6, dt));
    if (b.speed > .01) { p.pos.x += Math.sin(b.yaw) * b.speed * dt; p.pos.z += Math.cos(b.yaw) * b.speed * dt; W.pushOut(p.pos, .3, p.pos.y, p.pos.y + 1.7); }
    if (near) p.pos.y += (W.floor(p.pos.x, p.pos.z, p.pos.y) - p.pos.y) * ease(14, dt);
  }

  const port = { say: (...a) => say(...a), burst: (...a) => burst(...a), goHome };
  // ---------- smoke and spray ----------
  const PN = 90, parts = [...Array(PN)].map(() => ({ life: 0, p: new T.Vector3(), v: new T.Vector3(), s: 1 })), dust = new T.InstancedMesh(new T.IcosahedronGeometry(1, 1), new T.MeshStandardMaterial({ transparent: true, opacity: .42, roughness: 1, depthWrite: false }), PN); let pi = 0;
  dust.frustumCulled = false; scene.add(dust); const po = new T.Object3D(), pc = new T.Color(); for (let i = 0; i < PN; i++) dust.setColorAt(i, pc.set('#fff'));
  function burst(pos, n, colour, power = 5, s = 1) { for (let i = 0; i < n; i++) { const k = pi = (pi + 1) % PN, q = parts[k]; q.life = q.max = rand(.6, 1.5); q.p.copy(pos); q.v.set(rand(-1, 1), rand(.2, 1.3), rand(-1, 1)).multiplyScalar(power); q.s = s * rand(.6, 1.3); dust.setColorAt(k, pc.set(colour)); } dust.instanceColor.needsUpdate = true; }
  function puffs(dt) { parts.forEach((q, i) => { q.life -= dt; q.v.y -= 3 * dt; q.p.addScaledVector(q.v, dt); po.position.copy(q.p); po.scale.setScalar(q.life > 0 ? q.s * Math.sin(Math.PI * clamp(q.life / q.max, 0, 1)) : 0); po.updateMatrix(); dust.setMatrixAt(i, po.matrix); }); dust.instanceMatrix.needsUpdate = true; }

  // ---------- player ----------
  const me = { mode: 'foot', pos: new T.Vector3(0, 5, 266), vy: 0, yaw: Math.PI, speed: 0, spin: 0, car: null, ground: true, chute: false, swim: false, amble: false, wind: 0, land: 0, aloft: 0, hits: 0 };
  const hero = Crowd.add({ fem: false, cut: 'short', hair: '#14100e', skin: '#b57d57', face: [0, .15, .2], beard: true, glasses: false, wear: 'bomber', top: '#4a2f1f', shirt: '#2b2d31', legs: '#26313f', shorts: false, shoes: '#3a2a20', sole: 'shoe', wool: '#8a6a26', pack: '#3c3a30', h: 1, w: .25 }, 0, 5, 266, Math.PI);
  hero.ground = (x, z) => W.floor(x, z, me.pos.y);
  Airport.make({ ...port, apron, me, hero, cam, vehicles, sync, ticket: () => Travel.ticket() });
  const canopy = new T.Group(); { const m = new Mesher(); for (let i = 0; i < 9; i++) { const a = (i - 4) * .22; m.box(Math.sin(a) * 6.4, 1 + Math.cos(a) * 6.4, 0, 1.46, .16, 2.4, i % 2 ? '#d2cec2' : '#a33a24', 0, 0, -a); } for (const s of [-1, 1]) for (const k of [2, 4.6]) { const L = Math.hypot(k, 5.4); m.box(s * k / 2, 4.6 - L / 2, 0, .03, L, .03, DARK, 0, 0, -s * Math.atan2(k, 5.4)); } canopy.add(m.mesh(mats.solid)); } canopy.visible = false; scene.add(canopy);

  const keys = {}, stick = { x: 0, y: 0, up: false, down: false, jump: false };
  let playing = false, camYaw = Math.PI, camPitch = .16, lookIdle = 9, zoom = 1, touch = matchMedia('(pointer:coarse)').matches, muted = false, bigMap = false, sayT = 0;
  const K = (...c) => c.some(k => keys[k]) ? 1 : 0;
  function say(text, sec = 3.5, warn = false) { $('say').textContent = text; $('say').className = warn ? 'warn' : ''; $('say').hidden = false; sayT = sec; }

  function nearest() {
    let best = null, bd = 1e9;
    for (const v of vehicles) { if (v.duty) continue; const dx = me.pos.x - v.pos.x, dz = me.pos.z - v.pos.z, f = dx * Math.sin(v.yaw) + dz * Math.cos(v.yaw), s = dx * Math.cos(v.yaw) - dz * Math.sin(v.yaw), d = Math.hypot(Math.max(0, Math.abs(f) - v.spec.len), Math.max(0, Math.abs(s) - v.r * .7)); if (d < 3.4 && d < bd && Math.abs(me.pos.y - v.pos.y) < 3) { bd = d; best = v; } }
    return best;
  }
  function use() {
    if (!playing) return;
    if (Travel.use()) return; if (me.mode === 'foot') {
      if (me.chute) return; const v = nearest(); if (!v) return;
      if (v.ai) { traffic.splice(traffic.indexOf(v), 1); delete v.ai; const x = v.pos.x + Math.cos(v.yaw) * 2.6, z = v.pos.z - Math.sin(v.yaw) * 2.6; const p = local(x, z, [[x, z], [x + 8, z + 8], [x - 6, z + 5]]); p.wait = 3; say('The driver hands you the keys. Every car on Tern Island is shared.', 4); }
      me.mode = 'ride'; me.car = v; hero.on = false; camPitch = .2; lookIdle = 9; camYaw = v.yaw;
      if (v.plane) say(touch ? 'Hold Faster to build speed, then pull the stick down to climb.' : `Hold W for power. Past ${Math.round(v.spec.lift * 3.6)} km/h, hold the down arrow to climb.`, 8);
    } else leave();
    labels();
  }
  function leave(thrown) {
    const v = me.car, high = v.pos.y - W.floor(v.pos.x, v.pos.z, v.pos.y) > 6; if (!thrown && !high && Math.abs(v.v) > 7) return say('Slow down before you get out.', 2);
    const side = v.r + 1.1; me.pos.set(v.pos.x + Math.cos(v.yaw) * side, v.pos.y + .1, v.pos.z - Math.sin(v.yaw) * side); me.vy = high ? -2 : 0; me.yaw = v.yaw; me.mode = 'foot'; me.car = null; me.chute = high; me.speed = me.spin = me.wind = me.land = 0; hero.on = true;
    v.steer = 0; if (high) { v.lost = 6; say('Parachute open. Steer with the movement keys.', 5); } else { v.throttle = 0; v.v = 0; W.pushOut(me.pos, .4, me.pos.y, me.pos.y + 1.7); me.pos.y = Math.max(me.pos.y, W.floor(me.pos.x, me.pos.z, me.pos.y + 1)); }
    labels();
  }
  function wreck(text, wet) {
    const v = me.car; burst(v.pos, 34, wet ? '#e9fbff' : '#6d6a68', wet ? 9 : 11, v.plane ? 2.6 : 1.4); thump();
    if (v.plane && !wet) burst(v.pos, 18, '#f59a42', 9, 1.8);
    leave(true); goHome(v);
    if (wet) me.pos.y = SEA - .6; else if (v.plane) { me.pos.set(-80 + rand(-4, 4), .1, 190); me.yaw = Math.PI; camYaw = Math.PI; }
    me.chute = false; me.vy = 0; say(text, 5, true);
  }

  // On foot. Speeds, starts and stops are those of a fit person, and momentum has to be dealt with before turning round.
  const WALK = 1.55, JOG = 3.6, SPRINT = 7.2, LEAP = 5.6, FALL = 15;
  function walk(dt) {
    const f = clamp(K('KeyW', 'ArrowUp') - K('KeyS', 'ArrowDown') - stick.y, -1, 1), s = clamp(K('KeyD', 'ArrowRight') - K('KeyA', 'ArrowLeft') + stick.x, -1, 1), mag = Math.min(1, Math.hypot(f, s)), push = mag > .08, sprint = K('ShiftLeft', 'ShiftRight') || stick.up, was = me.speed;
    const off = push ? wrap(camYaw + Math.atan2(-s, f) - me.yaw) : 0, sharp = Math.abs(off);
    let goal = !push ? 0 : me.chute ? 9 : me.swim ? sprint ? 2.1 : 1.3 : sprint ? SPRINT : me.amble || (touch && mag < .6) ? WALK : JOG;
    if (me.ground && push) goal *= 1 - .88 * smooth(1.1, 2.5, sharp); if (me.wind > 0 && was < 2.5) goal = Math.min(goal, was); if (me.land > .5) goal *= .35;
    const top = me.chute ? 1.6 : me.swim ? 2.6 : me.ground ? lerp(10, 3.6, smooth(1.5, 7, was)) : 1.4;
    me.spin += (clamp(off * (me.chute ? 2 : lerp(12, 6, smooth(1.5, 7, was))), -top, top) - me.spin) * ease(me.ground ? 16 : 8, dt); me.yaw = wrap(me.yaw + me.spin * dt);
    const gain = me.chute || me.swim ? 4 : !me.ground ? 1.5 : goal > was ? lerp(8.5, 3.6, smooth(1, 7, was)) : push ? 9 : lerp(6.5, 11, smooth(1, 6, was)); me.speed += clamp(goal - was, -gain * dt, gain * dt);
    me.pos.x += Math.sin(me.yaw) * me.speed * dt; me.pos.z += (Math.cos(me.yaw) * me.speed + (me.ground ? Interior.carry(me.pos.x, me.pos.z, me.pos.y) : 0)) * dt;
    // a jump loads the legs first, then goes
    if (me.wind > 0) { me.wind -= dt; if (me.wind <= 0) { me.wind = 0; me.vy = LEAP; me.ground = false; me.aloft = .2; hero.lead = hero.leg[1].z > hero.leg[0].z; hero.blend = .16; } } else if ((K('Space') || stick.jump) && me.ground && me.land < .3) me.wind = me.speed > 2.5 ? .06 : .15;
    if (me.chute) me.vy += (-5.2 - me.vy) * ease(2.2, dt); else me.vy -= FALL * dt;
    me.pos.y += me.vy * dt;
    W.pushOut(me.pos, .34, me.pos.y, me.pos.y + 1.75);
    for (const v of vehicles) for (const k of [-.7, 0, .7]) { const r = v.plane ? Math.min(v.r, 2.2) : v.r; const dx = me.pos.x - v.pos.x - Math.sin(v.yaw) * v.spec.len * k, dz = me.pos.z - v.pos.z - Math.cos(v.yaw) * v.spec.len * k, d = Math.hypot(dx, dz) || .01; if (d < r + .3 && me.pos.y < v.pos.y + (v.kind === 'albatross' ? 0 : 1.4) && me.pos.y > v.pos.y - 2) { me.pos.x += dx / d * (r + .3 - d); me.pos.z += dz / d * (r + .3 - d); } }
    Travel.guard(); const g = W.floor(me.pos.x, me.pos.z, me.pos.y - Math.min(0, me.vy) * dt);
    me.swim = g < SEA - .8 && me.pos.y <= SEA - .5;
    if (me.swim) { if (me.chute || me.vy < -4) burst(me.pos, 14, '#e9fbff', 4, .5); me.pos.y = SEA - 1.05 + Math.sin(clock * 2) * .06; me.vy = 0; me.ground = false; me.chute = false; me.aloft = 0; }
    else if (me.pos.y <= g + .02 || (me.ground && me.pos.y < g + .45 && me.vy <= 0)) {
      if (me.chute) { me.chute = false; me.speed = Math.min(me.speed, 4); say('Down safely.', 2); }
      if (!me.ground && me.vy < -1.5) { me.land = clamp((-me.vy - 1) / 8, .15, 1) * (me.speed > 2.5 ? .6 : 1); hero.blend = .2; if (me.vy < -13) { me.speed = 0; me.land = 1.25; thump(.4); } footfall(.5); }
      me.pos.y = g; me.vy = 0; me.ground = true; me.aloft = 0;
    } else { me.ground = false; me.aloft += dt; }
    // the body: leaning into a start, back against a stop, and over into a turn
    me.land *= Math.exp(-dt / .17); hero.wind = -1; const load = me.wind > 0 ? me.speed > 2.5 ? .4 : .85 : me.land; if (!me.wind) hero.wind = 1; hero.squat += (load - hero.squat) * ease(me.wind > 0 ? 24 : 16, dt);
    const flat = me.ground && !me.swim; hero.speed = flat ? me.speed : 0; hero.yaw = me.yaw; hero.vy = me.vy; hero.dash = smooth(1.5, 5, me.speed);
    hero.lean += ((me.swim ? 1.32 : flat ? clamp((me.speed - was) / Math.max(dt, .004) * .016, -.10, .13) : me.chute ? .1 : 0) - hero.lean) * ease(me.swim ? 5 : 9, dt); hero.bank += ((flat ? clamp(-me.speed * me.spin * .085, -.30, .30) : me.chute ? -me.spin * .25 : 0) - hero.bank) * ease(8, dt);
    const pose = me.chute ? 'fall' : me.swim ? 'swim' : me.aloft > .12 ? 'leap' : me.speed < .4 && me.gesture || 'stand'; if (pose !== hero.pose) { hero.pose = pose; if (pose === 'swim' || pose === 'fall') hero.blend = .4; }
    hero.pos.x = me.pos.x; hero.pos.z = me.pos.z; const y = me.swim ? SEA - .32 : me.pos.y; hero.pos.y = flat || me.swim ? lerp(hero.pos.y, y, Math.abs(hero.pos.y - y) > 1.5 ? 1 : ease(18, dt)) : y;
    if (hero.hits !== me.hits) { me.hits = hero.hits; if (flat && me.speed > .4) footfall(lerp(.10, .42, smooth(1, 7, me.speed))); }
    canopy.visible = me.chute; canopy.position.copy(me.pos); canopy.rotation.set(0, me.yaw, hero.bank, 'YXZ');
  }

  function car(v, dt, gas, turn, brake) {
    const { top, acc } = v.spec, dir = Math.sign(v.v) || 1;
    if (!v.air) {
      if (gas * v.v < 0 && Math.abs(v.v) > 1) v.v += gas * 26 * dt; else v.v += gas * acc * (gas < 0 ? .7 : 1) * Math.max(0, 1 - Math.abs(v.v) / (gas < 0 ? top * .3 : top)) * 1.5 * dt;
      v.v -= dir * Math.min(Math.abs(v.v), (gas ? .4 : 2.4 + Math.abs(v.v) * .06) * dt); if (brake) v.v -= dir * Math.min(Math.abs(v.v), 13 * dt);
      v.v -= 7 * Math.sin(v.pitch) * dt;
    }
    v.steer += (turn - v.steer) * ease(8, dt);
    const grip = brake ? 1.7 : 7, rate = v.steer * clamp(v.v / 5, -1, 1) * (1.95 - Math.min(1.15, Math.abs(v.v) / 46)) * (brake ? 1.35 : 1); if (!v.air) v.yaw -= rate * dt;
    v.slip += rate * v.v * dt * .55; v.slip *= 1 - ease(grip, dt);
    if (brake && Math.abs(v.v) > 10 && !v.air && Seed.play() < .5) burst(v.pos, 1, '#e8e2d4', 1.2, .6);
    const sx = Math.sin(v.yaw), cz = Math.cos(v.yaw); v.pos.x += (sx * v.v + cz * v.slip) * dt; v.pos.z += (cz * v.v - sx * v.slip) * dt;
    bump(v); settle(v, dt); sync(v, dt);
    if (v.pos.y < SEA - .7) wreck('Splash. The car has been towed back to where it was parked.', true);
  }
  function bump(v) {
    const L = v.spec.len * .75, before = v.v; let hit = false;
    for (const k of [1, -1]) { const p = { x: v.pos.x + Math.sin(v.yaw) * L * k, z: v.pos.z + Math.cos(v.yaw) * L * k }, x = p.x, z = p.z; if (W.pushOut(p, Math.min(v.r, 2.2) * .92, v.pos.y + .15, v.pos.y + 2)) { hit = true; v.pos.x += p.x - x; v.pos.z += p.z - z; if (k * v.v > 0) { const n = Math.hypot(p.x - x, p.z - z) || 1, into = Math.abs(((p.x - x) * Math.sin(v.yaw) + (p.z - z) * Math.cos(v.yaw)) / n); v.v *= 1 - into * .85; } } }
    for (const o of vehicles) if (o !== v) { const R2 = v.r + o.r + v.spec.len + o.spec.len; if (Math.abs(o.pos.x - v.pos.x) > R2 || Math.abs(o.pos.z - v.pos.z) > R2 || Math.abs(o.pos.y - v.pos.y) > 3) continue;
      for (const a of [-.7, .7]) for (const b of [-.7, 0, .7]) { const dx = v.pos.x + Math.sin(v.yaw) * v.spec.len * a - o.pos.x - Math.sin(o.yaw) * o.spec.len * b, dz = v.pos.z + Math.cos(v.yaw) * v.spec.len * a - o.pos.z - Math.cos(o.yaw) * o.spec.len * b, d = Math.hypot(dx, dz) || .01, r = Math.min(v.r, 2.2) + Math.min(o.r, 2.2); if (d < r) { const push = r - d, heavy = o.plane ? 1 : .5; v.pos.x += dx / d * push * heavy; v.pos.z += dz / d * push * heavy; if (!o.plane && !o.duty) { o.pos.x -= dx / d * push * .5; o.pos.z -= dz / d * push * .5; o.g.position.copy(o.pos); } const into = -(dx * Math.sin(v.yaw) + dz * Math.cos(v.yaw)) / d * Math.sign(v.v); if (into > 0) v.v *= 1 - into * .5; hit = true; } } }
    const loss = Math.abs(before) - Math.abs(v.v); if (hit && loss > 6) { thump(); burst(v.pos, 6, '#e8e2d4', 4, .5); }
    return hit ? loss : 0;
  }

  function fly(v, dt, power, turn, nose, brake) {
    const S = v.spec; v.throttle = clamp(v.throttle + power * .55 * dt, 0, 1);
    const ground = W.floor(v.pos.x, v.pos.z, v.pos.y + .5, 1); v.v += (v.throttle * S.vmax - v.v) * S.rate * (v.throttle * S.vmax < v.v ? .55 : 1) * dt;
    if (!v.air) {
      if (brake) v.v -= Math.min(v.v, 15 * dt); if (v.throttle < .02) v.v -= Math.min(v.v, 1.5 * dt);
      v.steer += (turn - v.steer) * ease(5, dt); v.yaw -= v.steer * Math.min(1, v.v / 5) * (.8 - Math.min(.62, v.v / 90)) * dt;
      const want = v.v > S.lift * .8 ? Math.max(0, nose) * .2 : 0; v.pitch += (want - v.pitch) * ease(3, dt); v.roll *= 1 - ease(8, dt);
      v.pos.x += Math.sin(v.yaw) * v.v * dt; v.pos.z += Math.cos(v.yaw) * v.v * dt;
      const g = W.floor(v.pos.x, v.pos.z, v.pos.y, 1.2);
      if (v.v > S.lift && nose > 0) { v.air = true; v.vy = 1; } else if (g < v.pos.y - 1.5) { v.air = true; v.vy = 0; } else v.pos.y += (g - v.pos.y) * ease(18, dt);
      if (v.pos.y < SEA + .3) return wreck('That is the sea. A fresh plane is waiting on the apron.', true);
      const lost = bump(v); if (lost > 14) return wreck('That was a hard knock. The crew has a spare on the apron.');
    } else {
      v.v -= 7.5 * Math.sin(v.pitch) * dt; v.v = clamp(v.v, 4, S.vmax * 1.35);
      const grip = smooth(S.lift * .4, S.lift, v.v);
      v.roll += (turn * 1.05 - v.roll) * ease(S.roll * (turn ? 1 : 1.3), dt);
      v.pitch += (nose * .62 - v.pitch * (nose ? 1 : .45)) * ease(S.pitch * 1.5, dt) * grip; if (grip < 1) v.pitch += (-.55 - v.pitch) * ease(1.1, dt) * (1 - grip);
      v.yaw -= Math.sin(v.roll) * .62 * grip * (60 / (30 + v.v)) * dt; v.steer = 0;
      const climb = v.v * Math.sin(v.pitch) - (1 - grip) * 15 - Math.abs(Math.sin(v.roll)) * 1.2; v.vy += (climb - v.vy) * ease(3.5, dt);
      const h = v.v * Math.cos(v.pitch); v.pos.x += Math.sin(v.yaw) * h * dt; v.pos.z += Math.cos(v.yaw) * h * dt; v.pos.y += v.vy * dt;
      if (v.pos.y > 900) { v.pos.y = 900; v.pitch = Math.min(v.pitch, 0); }
      for (const k of [1, .3, -.5]) { const p = { x: v.pos.x + Math.sin(v.yaw) * S.len * k, z: v.pos.z + Math.cos(v.yaw) * S.len * k }; if (W.pushOut(p, S.r * .6, v.pos.y + .8, v.pos.y + S.r * 1.6)) return wreck('You clipped something. The crew has a spare on the apron.'); }
      if (v.pos.y < SEA + .2 && ground < SEA) return wreck('You ditched in the sea. A fresh plane is waiting on the apron.', true);
      if (v.pos.y <= ground) {
        const rough = Math.abs(W.terrain(v.pos.x + 4, v.pos.z) - W.terrain(v.pos.x - 4, v.pos.z)) + Math.abs(W.terrain(v.pos.x, v.pos.z + 4) - W.terrain(v.pos.x, v.pos.z - 4));
        if (v.vy < -9.5 || Math.abs(v.roll) > .6 || rough > 3) return wreck('Hard landing. The crew has a spare on the apron.');
        burst(v.pos, 8, '#e8e2d4', 3, .8); thump(.4); if (v.vy < -.8) say(v.vy > -3 ? 'Smooth landing. Hold Space to brake.' : 'Down in one piece. Hold Space to brake.', 3); v.air = false; v.pos.y = ground; v.vy = 0;
      }
      const out = Math.hypot(v.pos.x, v.pos.z); if (out > 3000) { v.yaw += clamp(wrap(Math.atan2(-v.pos.x, -v.pos.z) - v.yaw), -1, 1) * ease(.8, dt) * (out > 3300 ? 2 : .5); if (sayT <= 0) say('Nothing but sea out here. Turning back to the island.', 3); }
    }
    sync(v, dt);
  }

  // ---------- sound ----------
  let ac, eng, engG, windG, master, hiss;
  function audio() {
    if (ac) return; try {
      ac = new (window.AudioContext || webkitAudioContext)(); master = ac.createGain(); master.gain.value = .5; master.connect(ac.destination);
      const f = ac.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 520; engG = ac.createGain(); engG.gain.value = 0; eng = [1, 1.503].map(m => { const o = ac.createOscillator(); o.type = 'sawtooth'; o.start(); o.connect(f); o.m = m; return o; }); f.connect(engG).connect(master);
      const b = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate), d = b.getChannelData(0); let l = 0; for (let i = 0; i < d.length; i++) d[i] = l = l * .97 + (Seed.noise() * 2 - 1) * .06;
      hiss = ac.createBuffer(1, ac.sampleRate, ac.sampleRate); { const w = hiss.getChannelData(0); for (let i = 0; i < w.length; i++) w[i] = Seed.noise() * 2 - 1; }
      const n = ac.createBufferSource(); n.buffer = b; n.loop = true; n.start(); windG = ac.createGain(); windG.gain.value = .15; n.connect(windG).connect(master);
    } catch (e) { ac = null; }
  }
  function thump(k = 1) { if (!ac || muted) return; const o = ac.createOscillator(), g = ac.createGain(), t = ac.currentTime; o.frequency.setValueAtTime(130, t); o.frequency.exponentialRampToValueAtTime(35, t + .25); g.gain.setValueAtTime(.7 * k, t); g.gain.exponentialRampToValueAtTime(.001, t + .35); o.connect(g).connect(master); o.start(); o.stop(t + .4); }
  // a shoe on the floor: a dull knock with a little grit, softer on grass
  function footfall(k) {
    if (!ac || muted) return; const t = ac.currentTime, soft = me.pos.y > W.terrain(me.pos.x, me.pos.z) - .02 && W.floor(me.pos.x, me.pos.z, me.pos.y) <= W.terrain(me.pos.x, me.pos.z) + .01 && !W.indoors(me.pos.x, me.pos.z, me.pos.y);
    for (const [type, freq, q, gain, len] of soft ? [['lowpass', 300, .7, .8, .09], ['bandpass', 2400, .6, .14, .12]] : [['lowpass', 210, 1, 1.1, .07], ['bandpass', 1500, 1.1, .3, .045]]) { const n = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain(); n.buffer = hiss; n.playbackRate.value = .88 + Seed.noise() * .26; f.type = type; f.frequency.value = freq * (.9 + Seed.noise() * .2); f.Q.value = q; g.gain.setValueAtTime(.0001, t); g.gain.linearRampToValueAtTime(k * gain, t + .005); g.gain.exponentialRampToValueAtTime(.0001, t + len); n.connect(f).connect(g).connect(master); n.start(t, Seed.noise() * .7, len + .03); }
  }
  function hum() { if (!ac) return; const v = me.car, t = ac.currentTime; master.gain.setTargetAtTime(muted ? 0 : .5, t, .05); const rev = v ? v.plane ? 48 + v.throttle * 72 : 42 + (Math.abs(v.v) % 14) * 4 + Math.abs(v.v) * 1.1 : 40; eng.forEach(o => o.frequency.setTargetAtTime(rev * o.m, t, .08)); engG.gain.setTargetAtTime(v ? v.plane ? .06 + v.throttle * .16 : .1 : 0, t, .12); windG.gain.setTargetAtTime(.14 + (v ? Math.min(.7, Math.abs(v.v) / 90) : 0) + (me.chute ? .3 : 0), t, .2); }

  // ---------- camera ----------
  const look = new T.Vector3(), want = new T.Vector3(), trail = new T.Vector3(); let dist = 6;
  function camera(dt, snap) {
    lookIdle += dt; const v = me.car; if (me.mode === 'seat') { hero.on = false; return Travel.look(cam, camYaw, camPitch, zoom); }
    if (v) { look.copy(v.pos); look.y += v.spec.seat + (v.plane ? .8 : .3); trail.copy(me.pos); if (lookIdle > 1.6) { camYaw += wrap(v.yaw + (v.v < -2 && !v.plane ? Math.PI : 0) - camYaw) * ease(3.4, dt); camPitch += ((v.plane ? .17 - v.pitch * .5 : .2) - camPitch) * ease(2.4, dt); } }
    else {
      // trails a little behind, so starts, stops and jumps can be seen, and drifts round to follow
      if (snap || trail.distanceToSquared(me.pos) > 25) trail.copy(me.pos); else { const k = ease(12, dt); trail.x += (me.pos.x - trail.x) * k; trail.z += (me.pos.z - trail.z) * k; trail.y += (me.pos.y - trail.y) * ease(me.ground ? 9 : 5, dt); }
      look.copy(trail); look.y += me.chute ? 3 : me.mode === 'bench' ? 1.05 : 1.5;
      if (lookIdle > 1.2 && me.speed > .6) { const a = wrap(me.yaw - camYaw); camYaw = wrap(camYaw + clamp(a, -1.2, 1.2) * (1 - smooth(2, 2.9, Math.abs(a))) * ease(lerp(.6, 1.5, smooth(1, 7, me.speed)), dt)); camPitch += (.14 - camPitch) * ease(.8, dt); }
    }
    const base = (v ? v.plane ? v.spec.cam : 6.2 + v.spec.len * 1.5 : me.chute ? 17 : 3.9 + me.speed * .10) * zoom + (v ? Math.abs(v.v) * .035 : 0), c = Math.cos(camPitch);
    let free = base; const dx = -Math.sin(camYaw) * c, dy = Math.sin(camPitch), dz = -Math.cos(camYaw) * c;
    for (let d = 1; d <= base; d += .5) { const x = look.x + dx * d, y = look.y + dy * d, z = look.z + dz * d; if (W.inside(x, y, z) && !(v && v.plane && d < v.r + 2)) { free = Math.max(1, d - .7); break; } }
    dist = free < dist || snap ? free : dist + (free - dist) * ease(4, dt); want.set(look.x + dx * dist, look.y + dy * dist, look.z + dz * dist);
    want.y = Math.max(want.y, W.terrain(want.x, want.z) + .5, SEA + .6); cam.position.copy(want); cam.lookAt(look);
    hero.on = !v && dist > .75; const fov = 60 + (v ? 2 + Math.min(16, Math.abs(v.v) * .16) : 7 * smooth(4, 7.2, me.speed)) + (cam.aspect < .8 ? 10 : 0); if (Math.abs(cam.fov - fov) > .05) { cam.fov += (fov - cam.fov) * ease(4, dt); cam.updateProjectionMatrix(); }
  }

  // ---------- screen ----------
  let mapImg = W.drawMap(1000); const mini = $('map').getContext('2d'), big = $('big').getContext('2d'); let shown = '';
  function drawMini(g, n, cx, cz, span) {
    const k = n / span, at = (x, z) => [(x - cx) * k + n / 2, (z - cz) * k + n / 2]; g.fillStyle = '#17707c'; g.fillRect(0, 0, n, n);
    const s = W.SIZE * k, [ox, oy] = at(-W.SIZE / 2, -W.SIZE / 2); g.drawImage(mapImg, ox, oy, s, s);
    for (const v of vehicles) if (v !== me.car && (v.plane || !v.duty)) { const [x, y] = at(v.pos.x, v.pos.z); if (x < 0 || y < 0 || x > n || y > n) continue; g.fillStyle = v.plane ? '#f2594b' : '#123c4a'; g.beginPath(); if (v.plane) { g.moveTo(x, y - 9); g.lineTo(x + 8, y + 7); g.lineTo(x - 8, y + 7); } else g.arc(x, y, 4, 0, 7); g.fill(); }
    const p = me.car ? me.car.pos : me.pos, a = me.car ? me.car.yaw : me.yaw, [x, y] = at(p.x, p.z); g.save(); g.translate(x, y); g.rotate(Math.PI - a); g.fillStyle = '#f5c542'; g.strokeStyle = '#123c4a'; g.lineWidth = 4; g.beginPath(); g.moveTo(0, -17); g.lineTo(12, 13); g.lineTo(0, 6); g.lineTo(-12, 13); g.closePath(); g.stroke(); g.fill(); g.restore();
  }
  function labels() {
    const v = me.car, k = (a, b) => `<kbd>${a}</kbd> ${b}`; let h;
    if (me.mode === 'seat') h = [k('Mouse', 'look round'), k('C', Travel.view ? 'window seat' : 'outside view'), k('M', 'map'), k('T', 'later in the day'), k('N', 'sound')]; else if (me.mode === 'bench') h = [k('E', 'stand up'), k('M', 'map')];
    else if (!v) h = [k('Shift', 'sprint'), k('C', me.amble ? 'jog' : 'walk'), k('Space', 'jump'), k('E', 'use or get in'), k('M', 'map'), k('T', 'later in the day'), k('0–9', 'LEVEL'), k('G', 'graphics'), k('N', 'sound')];
    else if (v.plane) h = [k('W', 'more power'), k('S', 'less'), k('↓', 'nose up'), k('↑', 'nose down'), k('A', '') + k('D', 'turn'), k('Space', 'brake'), k('E', 'get out')];
    else h = [k('W', 'drive'), k('S', 'reverse'), k('A', '') + k('D', 'steer'), k('Space', 'slide'), k('E', 'get out'), k('R', 'send car home')];
    $('help').innerHTML = h.join(' &nbsp;'); $('dash').hidden = !v; $('ride').textContent = v ? v.spec.name : ''; $('alt').hidden = $('thr').hidden = !(v && v.plane);
    $('bUse').textContent = v ? 'Get out' : 'Use'; $('bJump').textContent = v ? 'Brake' : 'Jump'; $('bUp').textContent = v && v.plane ? 'Faster' : v ? 'Gas' : 'Sprint'; $('bDown').hidden = !v; $('bDown').textContent = v && !v.plane ? 'Reverse' : 'Slower'; { const seat = me.mode === 'seat', sat = seat || me.mode === 'bench'; $('bUp').hidden = sat; $('stick').hidden = seat; $('bJump').hidden = me.mode === 'bench'; if (seat) $('bJump').textContent = 'View'; }
  }
  let tick = 0;
  function hud(dt) {
    if (sayT > 0) { sayT -= dt; if (sayT <= 0) $('say').hidden = true; }
    if (++tick % 4) return; const v = me.car, p = v ? v.pos : me.pos, name = me.mode === 'seat' ? `${Airport.fl.phase === 'in' ? Airport.fl.back : Airport.fl.no}, seat 5F` : W.place(p.x, p.z, p.y); if (name !== shown) $('where').textContent = shown = name;
    $('clock').textContent = `${String(Math.floor(hour)).padStart(2, '0')}:${String(Math.floor(hour % 1 * 60)).padStart(2, '0')}`;
    if (v) { $('speed').textContent = Math.round(Math.abs(v.v) * 3.6); if (v.plane) { $('alt').textContent = `${Math.max(0, Math.round(v.pos.y))} m high`; $('thr').firstElementChild.style.width = v.throttle * 100 + '%'; } }
    else if (!me.chute && sayT <= 0) { const q = Travel.offer(), n = !q && me.mode === 'foot' && nearest(); if (q) { $('say').className = ''; $('say').innerHTML = `${touch ? 'Tap Use to' : '<kbd>E</kbd>'} ${q.text}`; $('say').hidden = false; } else if (n) { $('say').className = ''; $('say').innerHTML = `${touch ? 'Tap Use for' : '<kbd>E</kbd>'} the ${n.spec.name}`; $('say').hidden = false; } else $('say').hidden = true; }
    drawMini(mini, 368, p.x, p.z, v && v.plane ? 1100 : 480); if (bigMap) drawMini(big, 1000, 0, 0, 2300);
  }

  // ---------- input ----------
  addEventListener('keydown', e => { const n = /^(?:Digit|Numpad)(\d)$/.exec(e.code); if (!n || e.repeat || e.metaKey || e.ctrlKey || e.altKey) return; Level.set(+n[1]); say(`LEVEL ${Level.LEVEL}: ${Level.name}`, 2.5); });
  addEventListener('keydown', e => {
    if (!playing || e.metaKey || e.ctrlKey) return; if (/^(Arrow|Space)/.test(e.code)) e.preventDefault(); if (e.repeat) return; keys[e.code] = true;
    if (e.code === 'KeyE') use(); if (e.code === 'KeyC' && me.mode === 'seat') { Travel.swap(); labels(); } else if (e.code === 'KeyC' && !me.car) { me.amble = !me.amble; labels(); } if (e.code === 'KeyM') { bigMap = !bigMap; $('big').hidden = !bigMap; } if (e.code === 'KeyT') hour = (hour + 2) % 24;
    if (e.code === 'KeyG') { auto = false; set((quality + 2) % 3); say(['Graphics: fastest', 'Graphics: balanced', 'Graphics: best'][quality], 2); }
    if (e.code === 'KeyN') { muted = !muted; say(muted ? 'Sound off' : 'Sound on', 1.5); }
    if (e.code === 'KeyR' && me.car && !me.car.air) { const v = me.car; v.v = 0; leave(true); me.chute = false; goHome(v); say(`The ${v.spec.name} is back where it was parked.`, 3); }
  });
  addEventListener('keyup', e => { keys[e.code] = false; }); addEventListener('blur', () => { for (const k in keys) keys[k] = false; });
  const turnView = (dx, dy, k) => { camYaw = wrap(camYaw - dx * k); camPitch = clamp(camPitch + dy * k, -.35, 1.35); lookIdle = 0; };
  const view = $('view'); let drag = null;
  view.addEventListener('pointerdown', e => { if (!playing) return; drag = { id: e.pointerId, x: e.clientX, y: e.clientY }; if (e.pointerType === 'mouse') { try { const r = view.requestPointerLock(); r && r.catch && r.catch(() => {}); } catch (_) {} } else useTouch(); });
  addEventListener('pointermove', e => { if (!playing) return; if (document.pointerLockElement === view) turnView(e.movementX, e.movementY, .0026); else if (drag && drag.id === e.pointerId) { turnView(e.clientX - drag.x, e.clientY - drag.y, .006); drag.x = e.clientX; drag.y = e.clientY; } });
  for (const n of ['pointerup', 'pointercancel']) addEventListener(n, e => { if (drag && drag.id === e.pointerId) drag = null; });
  view.addEventListener('wheel', e => { e.preventDefault(); zoom = clamp(zoom * (1 + Math.sign(e.deltaY) * .08), .55, 2.2); }, { passive: false });
  function useTouch() { touch = true; $('touch').hidden = false; $('hud').classList.add('touch'); }
  const pad = $('stick'), knob = pad.firstElementChild, move = e => { const b = pad.getBoundingClientRect(); let x = (e.clientX - b.left) / b.width * 2 - 1, y = (e.clientY - b.top) / b.height * 2 - 1; const m = Math.max(1, Math.hypot(x, y)); stick.x = x / m; stick.y = y / m; knob.style.transform = `translate(${stick.x * 40}px,${stick.y * 40}px)`; };
  pad.addEventListener('pointerdown', e => { pad.setPointerCapture(e.pointerId); move(e); }); pad.addEventListener('pointermove', e => pad.hasPointerCapture(e.pointerId) && move(e)); for (const n of ['pointerup', 'pointercancel']) pad.addEventListener(n, () => { stick.x = stick.y = 0; knob.style.transform = ''; });
  for (const [id, k] of [['bUp', 'up'], ['bDown', 'down'], ['bJump', 'jump']]) { $(id).addEventListener('pointerdown', e => { $(id).setPointerCapture(e.pointerId); stick[k] = true; }); for (const n of ['pointerup', 'pointercancel']) $(id).addEventListener(n, () => { stick[k] = false; }); }
  $('bUse').addEventListener('click', use); $('bJump').addEventListener('click', () => { if (me.mode === 'seat') { Travel.swap(); labels(); } });

  // ---------- loop ----------
  const test = window.tern = { hold: false }; let last = 0, clock = 0, slow = 0, frames = 0;
  const flare = new T.InstancedMesh(new T.SphereGeometry(.7, 8, 6), new T.MeshBasicMaterial({ color: '#ff5a48' }), W.beacons.length); W.beacons.forEach((b, i) => flare.setMatrixAt(i, new T.Matrix4().setPosition(b))); flare.frustumCulled = false; scene.add(flare);
  // picture quality: 2 full, 1 no ambient occlusion and thinner grass, 0 lightest
  let auto = true, was = 0, tried = 2, settle0 = 0;
  function set(q) { quality = q; Crowd.detail = [.5, .8, 1][q]; pic.ao.enabled = q === 2; pic.bloom.enabled = q > 0; grass.userData.thick(q === 2 ? 1 : .5); ratio = Math.min(devicePixelRatio || 1, [.85, 1, 1.25][q]); R.setPixelRatio(ratio); size(); }
  function step(dt) {
    clock += dt; hour = (hour + dt / PACE) % 24; const v = me.car;
    if (playing) {
      if (me.mode === 'seat') Travel.fly(); else if (me.mode === 'bench') { if (K('KeyW', 'KeyA', 'KeyS', 'KeyD', 'Space') || Math.hypot(stick.x, stick.y) > .4) Travel.getUp(); } else if (!v) walk(dt);
      else {
        const turn = clamp(K('KeyD', 'ArrowRight') - K('KeyA', 'ArrowLeft') + stick.x, -1, 1), brake = K('Space') || stick.jump, gas = clamp(K('KeyW') - K('KeyS') + stick.up - stick.down, -1, 1);
        if (v.plane) fly(v, dt, gas, turn, clamp(K('ArrowDown') - K('ArrowUp') + stick.y, -1, 1), brake); else car(v, dt, clamp(gas + K('ArrowUp') - K('ArrowDown'), -1, 1), turn, brake);
        if (me.car) me.pos.copy(me.car.pos);
      }
    }
    for (const t of [...traffic]) drive(t, dt);
    for (const o of vehicles) { if (o.lost > 0) { o.lost -= dt; o.pos.x += Math.sin(o.yaw) * o.v * dt; o.pos.z += Math.cos(o.yaw) * o.v * dt; o.pos.y -= 5 * dt; o.pitch = -.12; sync(o, dt); if (o.lost <= 0 || o.pos.y < W.terrain(o.pos.x, o.pos.z)) goHome(o); } o.g.visible = o === me.car || o.pos.distanceToSquared(cam.position) < (o.plane ? 4e6 : 5e5); }
    for (const p of folk) stroll(p, dt); Airport.tick(dt, playing);
    for (const s of W.spin) s.o.rotation[s.axis] += s.speed * dt; W.sock.rotation.set(-.12 + Math.sin(clock * 1.7) * .08, 1.2 + Math.sin(clock * .4) * .3, 0, 'YXZ');
    flare.visible = clock % 1.6 < .8; puffs(dt); Look.uni.time.value = clock;
    { const c = me.car, u = Look.uni; u.beam.value = c ? 1 : 0; if (me.mode === 'seat' && !Travel.view) { const j = Airport.jet; u.beam.value = .55; u.head.value.set(j.pos.x + Math.sin(j.yaw) * 5, j.pos.y + 29, j.pos.z + Math.cos(j.yaw) * 5); u.aim.value.set(0, -1, 0); } if (c) { const f = c.spec.len + (c.plane ? 1.5 : .7); u.head.value.set(c.pos.x + Math.sin(c.yaw) * f, c.pos.y + (c.plane ? 1.6 : .75), c.pos.z + Math.cos(c.yaw) * f); u.aim.value.set(Math.sin(c.yaw), -.07 + Math.sin(c.pitch), Math.cos(c.yaw)).normalize(); } }
  }
  // move everything on by dt and put the camera in its place
  function advance(dt) {
    for (let i = playing ? Travel.warp() : 1; i > 0; i--) step(dt);
    if (playing) { Travel.fadeTick(dt); camera(dt); hud(dt); hum(); if (still) { cam.position.set(...still); cam.lookAt(still[3], still[4], still[5]); cam.fov = still[6] || 60; cam.updateProjectionMatrix(); } if (test.shot) test.shot(); }
    else { const a = 2.35 + Math.sin(clock * .05) * .35, r = cam.aspect < .9 ? 150 : 118; cam.position.set(-20 + Math.cos(a) * r * .72, 7.5, 150 - Math.sin(a) * r * .62); cam.lookAt(-18, 9, 172); }
    Crowd.draw(cam, dt); Flow.luggage(cam);
  }
  const middle = new T.Vector3(0, 0, 160);
  function draw(real) {
    Terminal.draw(cam, quality); Interior.tick(clock, cam); W.detail(cam, quality ? 1 : .6); City.draw(cam, quality); sky.position.copy(cam.position); light(still ? cam.position : me.car ? me.car.pos : playing ? me.pos : middle); R.shadowMap.needsUpdate = quality > 0 || frames % 3 === 0; pic.comp.render(real);
  }
  // One frozen moment, for tools/shot or a page opened with ?freeze=12&view=apron&level=0. The game runs to that many seconds
  // after stepping inside, always in the same small steps, and stops there. The number keys still switch LEVEL.
  const VIEWS = { kerb: [-34, 7.4, 297, -4, 9, 262], hall: [-9, 7.2, 263, 14, 7.6, 222], apron: [-92, 5.2, 143, -38, 5, 184], field: [96, 3, 96, -80, 9, 210], town: [-52, 2.6, 566, -92, 7, 470], air: [330, 96, 560, -40, 4, 330], sky: [420, 210, 820, -60, 0, 120] };
  let still = null;
  function freeze(at, view, when) {
    still = VIEWS[view] || (view || '').split(',').map(Number); if (still.length < 6 || !still.every(Number.isFinite)) still = null; if (when !== null && Number.isFinite(+when)) hour = +when;
    enter(); auto = false; while (clock < at - 1e-4) advance(1 / 30); test.hold = true; advance(0);
  }
  test.photo = level => { if (level !== undefined) Level.set(level); draw(0); return R.domElement.toDataURL('image/png'); };
  function frame(t) {
    requestAnimationFrame(frame); const real = Math.min(.25, (t - last) / 1000 || .016); last = t; advance(test.hold ? 0 : Math.min(.05, real)); draw(real);
    // ease the resolution down on slower machines
    frames++; slow += real;
    if (slow > 3 && !document.hidden) { const fps = frames / slow; if (auto && settle0++ > 0) { if (was && fps < was * 1.12) { set(tried); auto = false; } else if (fps < 34 && quality > 0) { was = fps; tried = quality; set(quality - 1); } else was = 0; } frames = slow = 0; }
  }
  Level.watch(n => { if (n >= 2) Surface.bake(R); });
  City.make(scene, pic, grass, { get: () => mapImg, set: c => { mapImg = c; } });
  Travel.make({ me, hero, map: () => mapImg, say, labels, touch: () => touch, quiet: () => sayT <= 0, look: (y, p, snap) => { camYaw = y; camPitch = p; lookIdle = 0; if (snap) camera(.016, true); }, near: n => { cam.near = n; cam.updateProjectionMatrix(); }, clock: s => { const h = ((hour + s / PACE) % 24 + 24) % 24; return `${String(Math.floor(h)).padStart(2, '0')}:${String(Math.floor(h % 1 * 60)).padStart(2, '0')}`; }, audio: () => ac && !muted ? { ac, master, hiss } : null });
  function start(saved) {
    if (saved && Array.isArray(saved.p) && saved.p.every(Number.isFinite)) { me.pos.set(...saved.p); me.pos.y = Math.max(W.floor(me.pos.x, me.pos.z, me.pos.y + 1), SEA - 1); hour = +saved.h || hour; }
    labels(); $('go').disabled = false; $('go').textContent = 'Step inside'; const q = Level.asked; if (q.has('freeze')) freeze(+q.get('freeze') || 0, q.get('view'), q.get('hour')); test.ready = true; requestAnimationFrame(frame);
  }
  function enter() { playing = true; $('title').hidden = true; $('hud').hidden = false; if (touch) useTouch(); $('go').blur(); camera(.016, true); }
  $('go').addEventListener('click', () => { enter(); audio(); say(touch ? 'Check in at a kiosk ahead for the next flight, or walk outside and borrow a car.' : 'Check in at a kiosk ahead for the next flight, or walk outside and borrow a car. Click the view to look with the mouse.', 8); });
  const hot = window.claude && window.claude.hot; if (hot && hot.snapshot) hot.snapshot(() => ({ p: me.mode === 'seat' || me.mode === 'bench' ? [0, 5, 262] : me.pos.toArray(), h: hour }));
  hot && hot.ready ? hot.ready(start) : start(hot && hot.data);
  Object.assign(test, { apron, sync, hero, camera, walk, me, vehicles, traffic, keys, step, folk, cam, R, use, pic, scene, set, sun, grass, setHour: h => hour = h, setView: (y, p) => { camYaw = y; camPitch = p; lookIdle = 0; } });
}
