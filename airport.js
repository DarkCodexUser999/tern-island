// Tern Island: the airport at work. One jet flies a short round trip again and again,
// and passengers, bags, vehicles and staff all move around it.
const Airport = (() => {
  const T = THREE, W = World, { clamp, lerp, smooth } = W, PI = Math.PI, hyp = Math.hypot, { LINES, PUSH } = Apron;
  const { wait, until, wrap, ease, pick, rand, line, queue, go, trail, face, toward, pose, sit, rise, ride, person, gone, steer, halt, bag, lay, take, load, glide, drop } = Flow;
  let dt = 0, now = 0, env, A, J, S, me, cam, played = 0;

  // ---------- jobs that run side by side ----------
  const jobs = new Set(), run = g => (jobs.add(g), g), over = g => !jobs.has(g);
  function* all(...g) { while (!g.every(over)) yield; }
  const V = new T.Vector3(), curve = (t, x) => Models.curve(t, x)[0];
  function unseen(x, y, z) { V.set(x, y + 1, z); const d = V.distanceTo(cam.position); if (d > 95) return true; if (d < 9) return false; V.project(cam); return V.z > 1 || Math.abs(V.x) > 1.15 || Math.abs(V.y) > 1.3; }

  // ---------- the timetable ----------
  const ROUTES = [['TN 14', 'Gannet Rock'], ['TN 22', 'Port Linnet'], ['TN 31', 'Kestrel Bay'], ['TN 40', 'Skua Point'], ['TN 57', 'Marram Head']];
  // phase: stand, push, taxi, away, final, in. gate: closed, open, last. n counts departures.
  const fl = { n: 0, phase: 'stand', gate: 'closed', no: '', to: '', back: '', from: '', hold: [], list: [], leaves: 0, lands: 0, d: 0, skip: false, loaded: false, fuelled: false, off: true, wait: 0 };
  const book = n => { const [no, to] = ROUTES[n % ROUTES.length]; fl.no = no; fl.to = to; };
  const heard = []; const tell = (what, ...a) => heard.forEach(f => f(what, ...a));

  // ---------- driving along lines ----------
  function pace(l) { if (l.pace) return l.pace; const n = Math.ceil(l.len), v = [], at = s => { const p = l.at(clamp(s, 0, l.len)); return p[6] ?? p[2]; }; for (let i = 0; i <= n; i++) v.push(Math.min(40, Math.sqrt(1.9 / Math.max(.001, Math.abs(wrap(at(i + 1) - at(i - 1))) / 2)))); for (let i = n - 1; i >= 0; i--) v[i] = Math.min(v[i], Math.sqrt(v[i + 1] ** 2 + 2.2)); return l.pace = s => v[clamp(Math.round(s), 0, n)]; }
  // whoever or whatever of the player's is in the way, if anything
  function inWay(x, z, yaw, ahead, half) {
    const s = Math.sin(yaw), c = Math.cos(yaw), hit = (p, r) => { const dx = p.x - x, dz = p.z - z, f = dx * s + dz * c; return f > -1 && f < ahead + r && Math.abs(dx * c - dz * s) < half + r; };
    if (me.mode !== 'seat') { const p = me.car ? me.car.pos : me.pos; if (p.y < 3 && hit(p, me.car ? 2 : .35)) return me.car || me; }
    for (const v of env.vehicles) if (!v.duty && !v.ai && v !== me.car && !v.air && Math.abs(v.pos.x - x) < 60 && Math.abs(v.pos.z - z) < 60 && hit(v.pos, v.spec.len * .6)) return v; return null;
  }
  function clearWay(v, x, z, yaw, ahead, half) { const o = inWay(x, z, yaw, ahead, half); if (!o) { v.held = 0; return true; } v.held = (v.held || 0) + dt; if (o !== me && o !== me.car && v.held > 3) { env.goHome(o); env.say(`The ground crew has towed the ${o.spec.name} out of the way.`, 4); } return false; }
  const place = (v, l, back) => { const loop = l === LINES.bags, s = loop ? (v.s % l.len + l.len) % l.len : v.s, [x, z, h] = l.at(s), [, , h2] = l.at(Math.min(l.len, s + 1.4)); v.pos.set(x, W.floor(x, z, 1), z); v.yaw = back ? h + PI : h; v.steer = clamp(wrap(h2 - h) * 1.8, -1, 1) * (back ? -1 : 1); env.sync(v, dt); };
  function* drive(v, to, { l = v.line, back = false, top = 4.5, acc = 1.3, dec = 1.1, put = place } = {}) {
    v.line = l; const lim = pace(l); v.sp = 0;
    for (;;) { const left = to - v.s; if (left < .015) { v.s = to; v.sp = v.v = 0; put(v, l, back); return; } const [x, z, h] = l.at(v.s % l.len), ok = clearWay(v, x, z, h, v.spec.len + 1.6 + v.sp * 1.1, v.spec.half * .8), goal = ok ? Math.max(.15, Math.min(top, lim(v.s % l.len), Math.sqrt(2 * dec * left))) : 0; v.sp += clamp(goal - v.sp, -2.6 * dt, acc * dt); v.s += Math.min(left, v.sp * dt); v.v = v.sp * (back ? -1 : 1); put(v, l, back); yield; }
  }
  // the baggage tractor and its three carts follow one closed loop
  const GAP = [2.95, 6.07, 9.19]; let STOP;
  function train(v, l) { place(v, l); A.carts.forEach((c, i) => { c.s = v.s - GAP[i]; c.v = v.v; place(c, l); c.g.updateMatrixWorld(); }); }
  function* haul(at, cart) { const t = A.tractor, l = LINES.bags, want = at + GAP[cart], left = ((want - t.s) % l.len + l.len) % l.len; if (left > .05 && left < l.len - .3) yield* drive(t, t.s + left, { l, put: train, top: 4.2 }); }
  const nearestS = (l, x, z) => { let b = 0, bd = 1e9; for (let s = 0; s < l.len; s += .05) { const p = l.at(s), d = hyp(p[0] - x, p[1] - z); if (d < bd) { bd = d; b = s; } } return b; };

  // ---------- the jet ----------
  const TOUCH = -370, air = Apron.track([[-20, 0], [1500, 0, 600], [1500, 1200, 600], [-2400, 1200, 600], [-2400, 0, 600], [TOUCH, 0]]), LEN = air.len;
  const HT = [[0, 0], [60, .7], [160, 8], [420, 46], [900, 108], [1500, 162], [2200, 188], [3000, 192], [LEN - 4200, 192], [LEN - 2700, 158], [LEN - 1430, 87], [LEN - 700, 42.4], [LEN - 260, 15.2], [LEN - 110, 5.2], [LEN - 40, 1.1], [LEN, 0]], VT = [[0, 60], [700, 72], [2000, 84], [LEN - 4500, 84], [LEN - 2200, 68], [LEN - 1400, 62], [LEN, 60]];
  const bearing = d => { const a = air.at(clamp(d - 30, 0, LEN)), b = air.at(clamp(d + 30, 0, LEN)); return Math.atan2(b[0] - a[0], b[1] - a[1]); };
  const runwayClear = () => { let ok = true; const busy = p => Math.abs(p.z) < 21 && Math.abs(p.x) < 480 && p.y < 25; if (me.mode !== 'seat' && busy(me.car ? me.car.pos : me.pos)) ok = false; for (const v of env.vehicles) if (!v.duty && v !== me.car && busy(v.pos)) { env.goHome(v); } return ok; };
  function* taxi(l, from, to, { v0 = 0, top = 12.5, acc = .85, dec = 1.1, brake = 2.2, every } = {}) {
    const lim = pace(l); J.s = from; J.sp = v0; J.air = false; J.roll = 0;
    for (;;) { const left = to - J.s; if (left < .02) { J.s = to; J.sp = J.v = 0; J.put(l.at(to)); env.sync(J, dt); return; } const p = l.at(J.s), ok = J.sp > 16 || clearWay(J, p[4], p[5], p[2], 11 + J.sp * 1.6, 3.2), goal = ok ? Math.max(.25, Math.min(top, lim(J.s), Math.sqrt(2 * dec * left))) : 0; J.sp += clamp(goal - J.sp, -brake * dt, acc * dt); J.s += Math.min(left, J.sp * dt); J.v = J.sp; J.pitch += ((J.sp > 20 ? 0 : clamp((goal - J.sp) * -.004, -.006, .006)) - J.pitch) * ease(2.5, dt); J.put(l.at(J.s)); J.throttle = .12 + (goal > J.sp + .3 ? .12 : 0); env.sync(J, dt); every && every(); yield; }
  }
  function* spool(to, secs) { const a = J.engines; for (let t = 0; t < 1; t += dt / secs) { J.engines = lerp(a, to, t); yield; } J.engines = to; }
  function* cabinDoor(open) { const a = J.door; for (let t = 0; t < 1; t = Math.min(1, t + dt / 3)) { J.doors(lerp(a, open, t), J.bay); yield; } J.doors(open, J.bay); }
  function* holdDoor(open) { const a = J.bay; for (let t = 0; t < 1; t = Math.min(1, t + dt / 3)) { J.doors(J.door, lerp(a, open, smooth(0, 1, t))); yield; } J.doors(J.door, open); }
  function* bridgeTo(e) { const B = A.bridge, a = B.e; if (e) { B.open = false; B.bar(); } for (let t = 0; t < 1; t = Math.min(1, t + dt / 9)) { B.set(lerp(a, e, smooth(0, 1, t))); if (me.mode === 'foot' && B.holds(me.pos)) me.pos.add(B.moved); yield; } B.set(e); if (!e) { B.open = true; B.bar(); } }

  function* service() {
    for (let first = true; ; first = false) {
      yield* turnaround(first); yield* leave(); yield* circuit(); yield* arrive(); fl.n++;
    }
  }
  function* turnaround(first) {
    fl.phase = 'stand'; fl.gate = 'closed'; fl.shut = false; fl.loaded = fl.fuelled = false; fl.leaves = now + (first ? 175 : 205); J.put(LINES.arrive.at(LINES.arrive.len)); let work;
    if (first) { book(0); fl.off = true; A.bridge.set(0); A.bridge.open = true; A.bridge.bar(); J.doors(1, 1); A.loader.s = LINES.loader.len; place(A.loader, LINES.loader); A.loader.lift(1); A.fuel.s = LINES.fuel.len; place(A.fuel, LINES.fuel); work = [run(baggage(true)), run(fuelling(true))]; yield* until(() => played > 50); }
    else {
      fl.off = false; A.chocks.visible = false; yield* wait(1.5); run(spool(0, 9)); run(chocking()); J.throttle = 0; yield* wait(2.5); J.beacon = false; A.cones.visible = A.cable.visible = true; work = [run(baggage(false)), run(fuelling(false))]; yield* bridgeTo(0); yield* wait(1); yield* cabinDoor(1); tell('door'); yield* deplane(); fl.off = true; yield* wait(12);
    }
    // boarding, and a little patience for anyone who has checked in but is not here yet
    fl.gate = 'open'; fl.leaves = now + 100; tell('boarding'); let t = 0;
    for (;;) { t += dt; const left = fl.list.filter(p => !p.aboard && !p.gone).length, mine = env.ticket(); if (t > 40 && !left && !mine) break; if (t > 105 && fl.gate === 'open') { fl.gate = 'last'; tell('last'); } if (t > (mine ? 190 : 130)) break; yield; }
    fl.gate = 'closed'; fl.shut = true; for (const p of fl.list) if (!p.aboard && !p.gone) p.missed = true; fl.list = fl.list.filter(p => p.missed); if (env.ticket()) tell('missed'); yield* until(() => !desk1.guest && !Flow.people.some(p => p.boarding)); yield* wait(2); yield* cabinDoor(0); yield* all(...work); J.beacon = true; tell('closed'); yield* until(() => !onBridge()); yield* bridgeTo(1);
  }
  const onBridge = () => me.mode === 'foot' && me.pos.y > 2.8 && me.pos.y < 4.6 && me.pos.z < 178 && me.pos.x < -34;
  function* leave() {
    // the tug pushes the jet back the way it came
    fl.phase = 'push'; A.cable.visible = false; const P = A.pusher; run(headset()); yield* wait(2); yield* drive(P, LINES.hook.len, { l: LINES.hook, top: 3.2 }); A.chocks.visible = A.cones.visible = false; yield* wait(3); tell('push');
    const l = LINES.arrive, end = l.len - PUSH; let s = l.len, v = 0, cold = true; while (s > end + .01) { const p = l.at(s), ok = !inWay(J.pos.x, J.pos.z, J.yaw + PI, 26, 5) && !inWay(p[4], p[5], p[6], 7, 1.6); v += clamp((ok ? Math.min(2.0, Math.sqrt(.7 * (s - end)) + .05) : 0) - v, -1.2 * dt, .35 * dt); s = Math.max(end, s - v * dt); J.v = -v; J.put(l.at(s)); env.sync(J, dt); hitch(P, l.at(s), v); if (cold && l.len - s > 34) { cold = false; run(spool(1, 14)); } yield; }
    J.v = 0; J.s = 0; yield* wait(4); fl.pushed = true; P.s = 0; yield* drive(P, LINES.off.len, { l: LINES.off, back: true, top: 2.6 }); P.s = 0; run(drive(P, LINES.home.len, { l: LINES.home, top: 5 })); yield* until(() => J.engines > .98); yield* wait(5);
    fl.phase = 'taxi'; yield* taxi(LINES.depart, 0, LINES.depart.len); yield* wait(2.5); yield* until(runwayClear);
    fl.phase = 'away'; tell('takeoff'); let sp = 0; for (let t = 0; J.pos.x < -20; t += dt) { J.throttle = Math.min(1, .15 + t * .4); sp += 4.75 * smooth(0, 2.4, t) * dt; J.v = sp; J.pos.x += sp * dt; J.pos.z *= 1 - ease(1, dt); J.yaw += wrap(PI / 2 - J.yaw) * ease(1.5, dt); J.steer *= 1 - ease(2, dt); J.pitch += ((sp > 50 ? .13 : 0) - J.pitch) * ease(1.1, dt); env.sync(J, dt); yield; } J.sp = sp;
  }
  const hitch = (P, p, v) => { P.pos.set(p[4] + Math.sin(p[6]) * 3.3, .06, p[5] + Math.cos(p[6]) * 3.3); P.yaw = p[6] + PI; P.v = v; P.steer = -p[3] * .5; env.sync(P, dt); };
  function* circuit() {
    let d = 0, v = J.sp, extra = 0, again = false; J.air = true; fl.lands = now + 118;
    for (;;) {
      if (fl.skip) { fl.skip = false; if (d < LEN - 1750) d = LEN - 1750; } v += (curve(VT, d) - v) * ease(.5, dt); d += v * dt; fl.d = d; fl.lands = now + Math.max(0, LEN - d) / 73; if (d > LEN - 1500 && fl.phase !== 'final') { fl.phase = 'final'; tell('final'); }
      if (d > LEN - 800 && d < LEN - 250 && !again && !runwayClear()) { again = true; tell('around'); } if (d >= LEN && !again) break; if (d >= LEN + TOUCH * -1 - 20) { d -= LEN - TOUCH - 20; again = false; fl.phase = 'away'; }
      extra += ((again ? 55 : 0) - extra) * ease(again ? .35 : .12, dt); const k = Math.min(d, LEN), p = d > LEN ? [TOUCH + d - LEN, 0] : air.at(d), h = curve(HT, k) + extra, slope = (curve(HT, k + 5) - curve(HT, k - 5)) / 10 + (again ? .08 : 0), yaw = d > LEN ? PI / 2 : bearing(d), bend = wrap(bearing(Math.min(LEN, d + 40)) - bearing(Math.max(0, d - 40))) / 80;
      J.pos.set(p[0], h + .06, p[1]); J.yaw = yaw; J.roll += (clamp(-bend * v * v / 9.8 * .62, -.46, .46) - J.roll) * ease(.8, dt); J.pitch += (Math.atan(slope) + lerp(.105, .035, smooth(62, 84, v)) + smooth(LEN - 160, LEN, d) * .02 - J.pitch) * ease(1.6, dt); J.v = v; J.throttle = clamp(.45 + slope * 4.5, .12, 1); J.gear(again ? smooth(LEN - 500, LEN - 250, d) : d < LEN / 2 ? smooth(260, 640, d) : 1 - smooth(LEN - 2900, LEN - 2400, d)); env.sync(J, dt); yield;
    }
    J.air = false; J.gear(0); J.sp = v; J.pos.y = .06; env.sync(J, dt); for (const s of [-2.7, 2.7]) env.burst(V.set(J.pos.x - 2, .3, J.pos.z + s), 9, '#d5d3cc', 2.4, 1.1); tell('touch');
  }
  function* arrive() {
    const l = LINES.arrive; fl.phase = 'in'; fl.d = 0; fl.from = fl.to; fl.back = fl.no.replace(/\d+$/, m => +m + 1); book(fl.n + 1); fillHold(); let called = false;
    yield* taxi(l, TOUCH + 12 + 420, l.len, { v0: J.sp, brake: 4.3, every() { if (!called && J.s > l.len - 190) { called = true; run(marshalling()); } } });
  }

  // ---------- handling bags ----------
  const slot = i => [i % 2 ? .35 : -.35, .5 + .3 * Math.floor(i / 6), -.8 + .8 * (Math.floor(i / 2) % 3)];
  // one of a pair passing bags from src to dst. next() hands over a bag that is within reach, put() sets it down.
  function* shift(p, at, src, dst, next, put, done) {
    yield* go(p, at[0], at[1]);
    for (;;) { yield* face(p, toward(p, ...src), .9); let g = null, idle = 0; while (!(g = next())) { if (done()) { p.b.pose = 'stand'; return; } halt(p); if ((idle += dt) > 1.5) p.b.pose = 'belt'; yield; }
      p.b.blend = .26; p.b.pose = g.c.y < .9 ? 'lift' : 'place'; yield* wait(.32); take(g, 'arms', p); p.b.pose = 'hold'; yield* wait(.22); yield* face(p, toward(p, ...dst), 1.1); p.b.pose = 'place'; yield* wait(.30); put(g); yield* wait(.14); p.b.pose = 'stand'; p.b.blend = .32; }
  }
  const crew = {}, ramp = [];
  function* pair(names, at, gap, src, dst, next, put, done) { const g = names.map((n, i) => { const p = crew[n], side = i ? gap : -gap; p.script = shift(p, [at[0] + (gap && at[2] ? side : 0), at[1] + (at[2] ? 0 : side)], src, dst, next, put, done); return p; }); yield* until(() => g.every(p => !p.script)); }
  function* carts(at, fn) { for (let i = 0; i < 3; i++) { yield* haul(at, i); yield* fn(A.carts[i], i); } }
  const boom = [];
  function* baggage(first) {
    const B = A.loader.boom, low = -3.75, up = 5.2, hold = fl.hold, L = [165.22]; let g;
    if (!first) {
      const a = run(drive(A.loader, LINES.loader.len, { l: LINES.loader, top: 3 })); yield* haul(STOP.hold, 0); yield* all(a); yield* lift(1); yield* holdDoor(1); A.loader.way(false);
      const n = hold.length, per = Math.ceil(n / 3); let sent = 0, gap = 0; const feed = run((function* () { while (sent < n) { if ((gap -= dt) <= 0) { gap = 1.35; g = hold[sent++]; g.on = true; load(g, B, 0, .02, up, 0); g.was = null; boom.push(g); } yield; } })());
      yield* carts(STOP.hold, function* (c, i) { const quota = i === 2 ? n - per * 2 : per; let got = 0; yield* pair(['ann', 'ben'], [-56.55, 165.22], .8, [-55.2, 165.22], [-58.2, 165.22], () => { const b = boom[0]; if (!b || b.l.c.z > low + .1 || got >= quota) return null; got++; return boom.shift(); }, b => { load(b, c.g, ...slot(c.bags.length), 0); c.bags.push(b); }, () => got >= quota); });
      hold.length = 0; run(rest('ann')); run(rest('ben'));
      yield* carts(STOP.feed, function* (c) { yield* pair(['cal', 'dev'], [-26, 212.45, 1], .72, [-26, 210.9], [-26, 213.6], () => c.bags.pop(), b => { b.s = 0; b.held = false; glide(b); onFeed.push(b); layFeed(b); }, () => !c.bags.length); });
    } else { A.tractor.s = STOP.pier + GAP[0]; train(A.tractor, LINES.bags); yield* wait(8); }
    // the outbound bags waiting on the pier
    const n = Math.min(12, pier.filter(b => b.z < 220).length), per = Math.ceil(n / 3); let left = n;
    yield* carts(STOP.pier, function* (c) { let got = 0; const quota = Math.min(per, left); yield* pair(['cal', 'dev'], [-42, 212.45, 1], .72, [-42, 213.8], [-42, 210.9], () => { const b = pier[0]; if (got >= quota || !b || b.z > 214.1) return null; got++; left--; return pier.shift(); }, b => { load(b, c.g, ...slot(c.bags.length), 0); c.bags.push(b); }, () => got >= quota); });
    if (first) yield* wait(4); A.loader.way(true);
    yield* carts(STOP.hold, function* (c) { yield* pair(['ann', 'ben'], [-56.55, 165.22], .8, [-58.2, 165.22], [-55.2, 165.22], () => boom.some(b => b.l.c.z < low + .75) ? null : c.bags.pop(), b => { load(b, B, 0, .02, low, 0); b.up = true; boom.push(b); }, () => !c.bags.length); });
    yield* until(() => !boom.length); run(rest('ann')); run(rest('ben')); yield* holdDoor(0); yield* lift(0); A.loader.line = LINES.loader; const t = run(haul(STOP.pier, 0)); yield* until(() => J.phase === 0 || trainPast()); yield* drive2(A.loader, 0); yield* all(t); fl.loaded = true;
  }
  const trainPast = () => { const l = LINES.bags, s = (A.carts[2].s % l.len + l.len) % l.len; return s < STOP.hold - 20 || l.at(s)[1] > 172 && s > STOP.hold; };
  // back out along a line, tail first
  function* drive2(v, to) { v.sp = 0; while (v.s > to + .02) { const [x, z, h] = v.line.at(v.s), ok = clearWay(v, x, z, h + PI, v.spec.len + 2.4, 1.4); v.sp += clamp((ok ? Math.min(2.4, Math.sqrt(1.8 * (v.s - to)) + .1) : 0) - v.sp, -2 * dt, .9 * dt); v.s = Math.max(to, v.s - v.sp * dt); v.v = -v.sp; place(v, v.line); yield; } v.v = v.sp = 0; place(v, v.line); }
  function* lift(k) { const L = A.loader, a = L.k; for (let t = 0; t < 1; t = Math.min(1, t + dt / 4)) { L.lift(lerp(a, k, smooth(0, 1, t))); yield; } L.lift(k); }
  function fillHold() { fl.hold.forEach(drop); fl.hold.length = 0; for (let i = 0; i < 13; i++) { const g = bag(pick([1, 1, 1, 2, 0, 3])); g.on = false; fl.hold.push(g); } }
  // belts: down to the pier, out to the carousel, and round it
  const pier = [], onFeed = [], loop = []; let FEED, RING;
  const along = s => { const f = FEED; let i = 0; while (i < f.legs.length - 1 && s > f.legs[i]) s -= f.legs[i++]; const a = f.pts[i], b = f.pts[i + 1], t = clamp(s / f.legs[i], 0, 1); return [lerp(a[1], b[1], t), lerp(a[2], b[2], t), Math.atan2(b[1] - a[1], b[2] - a[2])]; };
  const layFeed = b => { const [y, z, up] = along(b.s); lay(b, FEED.x, y + .02, z, 0, up); };
  function belts() {
    const v = Interior.SPEED * dt; pier.forEach((b, i) => { const z = 213.65 + i * .52; if (b.z > z) b.z = Math.max(z, b.z - v); lay(b, -42, .81, b.z, PI / 2); });
    onFeed.forEach((b, i) => { b.s = Math.max(b.s, Math.min(b.s + v, i ? onFeed[i - 1].s - .86 : 1e9)); layFeed(b); }); const f = onFeed[0]; if (f && f.s >= FEED.len) { if (loop.some(b => { const d = Math.abs(((b.s - FEED.join) % RING.len + RING.len * 1.5) % RING.len - RING.len / 2); return d < .8; })) f.s = FEED.len; else { onFeed.shift(); glide(f, .7); f.s = FEED.join; loop.push(f); } }
    for (const b of loop) { b.s = (b.s + v) % RING.len; const [x, z, a] = RING.at(b.s); lay(b, x, RING.y, z, a); b.age = (b.age || 0) + dt; } for (let i = loop.length - 1; i >= 0; i--) if (loop[i].age > 260 && unseen(RING.cx, .5, RING.cz)) drop(loop.splice(i, 1)[0]);
    for (let i = boom.length - 1; i >= 0; i--) { const b = boom[i]; if (b.up) { b.l.c.z += v * 1.5; if (b.l.c.z > 5) { boom.splice(i, 1); b.up = false; b.on = false; b.mode = null; fl.hold.push(b); } } else b.l.c.z = Math.max(i ? boom[i - 1].l.c.z + .82 : -3.75, b.l.c.z - v * 1.7); }
    for (const l of S.lanes) l.items.forEach((b, i) => { b.z = Math.max(l.zOut + .2, i ? l.items[i - 1].z + .66 : 0, b.z - v); lay(b, l.belt, l.y + .01, b.z, 0); });
  }
  function* convey(g, pts, speed = Interior.SPEED) { for (let i = 1; i < pts.length; i++) { const a = pts[i - 1], b = pts[i], d = hyp(b[0] - a[0], b[1] - a[1], b[2] - a[2]); for (let s = 0; s < d; s += speed * dt) { const t = s / d; lay(g, lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t), g.dir, g.tilt || 0); yield; } } }
  function* checked(g, k) { g.dir = PI / 2; yield* convey(g, [k.bag, k.mid, k.out]); g.on = false; g.was = null; yield* wait(4); if (g.far) { drop(g); return; } yield* until(() => pier.length < 14); g.on = true; g.dir = 0; yield* convey(g, [[-26, 3.3, 224.1], [-26, .85, 221.7]], 1.1); g.dir = PI / 2; yield* convey(g, [[-26, .82, 221.6], [-42, .82, 221.6]]); g.z = 221.2; pier.push(g); }

  // ---------- ground crew ----------
  const VEST = '#c6e03a', RAMP = o => ({ fem: false, old: false, beard: false, glasses: false, shorts: false, cut: 'short', wear: 'tee', top: '#27435c', legs: '#26303c', shoes: '#2b2622', sole: 'shoe', vest: VEST, muffs: true, ...o }), REST = { ann: [-46.6, 195.4], ben: [-47.9, 195.9], mac: [-39.4, 191.5], kit: [-41.2, 194.6] };
  function* rest(n) { const p = crew[n]; p.script = (function* () { yield* go(p, ...REST[n]); yield* face(p, rand(2.6, 3.6)); p.calm = p.b.pose = pick(['stand', 'belt', 'fold', 'talk']); })(); yield* until(() => !p.script); }
  function* marshalling() {
    const p = crew.mac, b = p.b; p.calm = 'stand'; let on = true; p.script = (function* () { yield* go(p, -45, 186.8); yield* face(p, PI); while (on) { halt(p, PI); yield; } })();
    b.blend = .45; yield* until(() => !p.b.speed && Math.abs(wrap(p.b.yaw - PI)) < .2, 20); b.pose = 'mHigh'; yield* until(() => J.pos.x < 20 && J.phase !== 1); for (;;) { const left = LINES.arrive.len - J.s, off = wrap(J.yaw); b.pose = left < .4 ? 'mStop' : left < 11 ? 'mSlow' : Math.abs(off) > .25 && left < 60 ? (off < 0 ? 'mLeft' : 'mRight') : 'mCome'; if (left < .1) break; yield; }
    yield* wait(3); b.pose = 'mDown'; yield* wait(2); b.pose = 'thumb'; yield* wait(1.4); b.pose = 'stand'; b.blend = .32; on = false; yield* rest('mac');
  }
  function* chocking() { const p = crew.kit; p.script = (function* () { yield* go(p, -46.1, 171.4, { fast: 1.5 }); yield* face(p, toward(p, -45, 170)); p.b.pose = 'kneel'; yield* wait(1.6); A.chocks.visible = true; yield* wait(1); p.b.pose = 'stand'; yield* wait(.5); })(); yield* until(() => !p.script); yield* rest('kit'); }
  // walks the jet out on a headset, then salutes the crew
  function* headset() {
    const p = crew.kit; fl.pushed = false; p.script = (function* () { yield* go(p, -49.6, 172.5); yield* face(p, .9); p.b.pose = 'radio'; yield* until(() => fl.phase === 'push' && J.v < -.05); while (!fl.pushed) { const s = Math.sin(J.yaw), c = Math.cos(J.yaw), x = J.pos.x + s * 14 - c * 5, z = J.pos.z + c * 14 + s * 5; if (hyp(x - p.pos.x, z - p.pos.z) > .5) steer(p, x, z, false, 1.7); else { halt(p, wrap(J.yaw + PI / 2)); p.b.pose = 'radio'; } yield; }
      yield* trail(p, [[-23, 131]], { fast: 1.5 }); yield* face(p, toward(p, J.pos.x - 12, J.pos.z)); yield* pose(p, 'thumb', 2); yield* pose(p, 'salute', 2.4); yield* pose(p, 'wave', 3); yield* trail(p, [[-28, 150], [-36, 176]]); })(); yield* until(() => !p.script); yield* rest('kit');
  }
  function* fuelling(first) {
    const F = A.fuel, p = crew.fay, out = [-54.4, 144.6]; if (!first) { yield* wait(6); yield* drive(F, LINES.fuel.len, { l: LINES.fuel, top: 5 }); yield* wait(1.5); }
    p.pos.set(out[0], .06, out[1]); p.b.on = true; p.script = (function* () { yield* trail(p, [[-52.4, 146.2], [-53.7, 149.6]]); yield* face(p, .1); p.b.pose = 'reachUp'; yield* wait(2); A.hose.visible = true; p.b.pose = 'hose'; yield* wait(first ? 40 : 46); p.b.pose = 'reachUp'; yield* wait(1.2); A.hose.visible = false; p.b.pose = 'stand'; yield* trail(p, [[-52.4, 146.2], out]); })(); yield* until(() => !p.script); p.b.on = false; yield* wait(1.5); F.line = LINES.fuel; yield* drive2(F, 0); fl.fuelled = true;
  }

  // ---------- who works here ----------
  const TEAL = '#14545f', CORAL = '#c25340', PLAIN = { old: false, beard: false, glasses: false, shorts: false, pack: null, tote: null };
  const agent = (f, o) => ({ ...PLAIN, fem: f, wear: 'jacket', top: TEAL, shirt: '#ece7dc', tie: f ? null : CORAL, kerchief: f ? CORAL : null, legs: '#1b2a33', shoes: '#17181a', sole: 'shoe', id: true, cut: f ? pick(['bun', 'tail', 'bob', 'headscarf']) : pick(['short', 'crop', 'turban']), scarf: TEAL, ...o });
  const guard = (f, o) => ({ ...PLAIN, fem: f, wear: 'shirt', top: '#2b3d52', tie: '#12161b', legs: '#1b1f25', shoes: '#131415', sole: 'shoe', id: true, cut: f ? 'bun' : pick(['short', 'crop']), ...o }), keeper = (f, o) => ({ ...PLAIN, fem: f, wear: 'shirt', shoes: '#26221e', cut: f ? pick(['long', 'tail', 'bob']) : pick(['short', 'full']), ...o });
  const gaze = q => !q || q.player ? null : q === me ? env.hero.gaze : q.b.gaze;
  const closest = (x, z, y, r) => { let best = null, bd = r; for (const q of Flow.people) { if (q.staff || q.gone || !q.b.on || Math.abs(q.pos.y - y) > 1.5) continue; const d = hyp(q.pos.x - x, q.pos.z - z); if (d < bd) { bd = d; best = q; } } if (me.mode === 'foot' && Math.abs(me.pos.y - y) < 1.5 && hyp(me.pos.x - x, me.pos.z - z) < Math.min(r, bd + .6)) best = me; return best; };
  // stand at a post, vary the pose, and look up at whoever comes near. busy() can name someone being served.
  function* onDuty(p, yaw, idle, r = 3.2, busy, served = ['type', 'talk', 'type', 'greet']) { let t = 0, was = null, n = 0; for (;;) { const q = busy ? busy() : null, near = q || closest(p.pos.x + Math.sin(yaw) * 1.2, p.pos.z + Math.cos(yaw) * 1.2, p.pos.y, r); p.b.eye = gaze(near); if (q !== was) { was = q; t = 0; n = 0; } if ((t -= dt) <= 0) { t = rand(2.2, q ? 3.6 : 8); const set = q ? served : idle; p.b.pose = q ? set[n++ % set.length] : pick(set); } halt(p, yaw); yield; } }
  function post(look, x, z, y, yaw, idle = ['stand', 'clasp', 'stand'], r, busy, served) { const p = person(look, x, z, y, yaw, { staff: true }); p.script = onDuty(p, yaw, idle, r, busy, served); return p; }
  function seatedPost(look, x, z, y, yaw, how, h = .46) { const p = person(look, x, z, y, yaw, { staff: true }); p.b.seat = h; p.b.pose = how; p.script = (function* () { for (;;) { p.b.eye = gaze(closest(x, z, y, 2.6)); yield; } })(); return p; }
  function* patrol(p, pts) { for (let i = 0; ; i = (i + 1) % pts.length) { yield* go(p, ...pts[i]); if (Math.random() < .5) { yield* pose(p, pick(['behind', 'radio', 'belt', 'stand']), rand(4, 9)); } } }
  let desk1; const live = [];
  function staff() {
    for (const k of S.desks) if (Math.abs(k.cx) === 26 && k.s === -Math.sign(k.cx) && k.i > 0 && k.i < 5) { live.push(k); k.guest = null; k.line = line([1.35, 2.25, 3.15, 4.05, 4.95, 5.85].map(d => [k.x + k.s * d, k.z]), k.s > 0 ? -PI / 2 : PI / 2); k.staff = post(agent(k.n % 3 !== 0), k.agent[0], k.agent[1], 5, k.s > 0 ? PI / 2 : -PI / 2, ['type', 'stand', 'clasp', 'type'], 3.4, () => k.guest, ['greet', 'type', 'talk', 'type']); }
    for (const k of S.kiosks) k.busy = null; post(agent(true), 0, 256.4, 5, 0, ['clasp', 'stand', 'greet'], 4.5);
    S.lanes.forEach((l, i) => { const x = [-7.4, .95, 8.3][i]; Object.assign(l, { items: [], guest: null, arching: null, line: line([...Array(9)].map((_, q) => [x, 241.4 + q * .88]), PI) }); l.guard = person(guard(i === 1), l.arch + 1.0, 234.2, 5, -PI / 2, { staff: true }); l.guard.script = frisk(l); post(guard(i !== 1), l.help[0] - .05, 239.5, 5, PI / 2, ['stand', 'behind', 'guide'], 3, () => l.guest, ['guide', 'point', 'stand']); seatedPost(guard(i === 0), l.scan[0], l.scan[1], 5, PI / 2, 'sit', .5); });
    const g = S.gates[0]; desk1 = g; g.guest = null; g.q = line(g.line, PI); g.a = post(agent(true), g.x + 1.55, 202.1, 5, .75 - PI / 2, ['clasp', 'stand', 'clasp'], 3.5, () => g.guest, ['greet']); post(agent(false), g.desk[0], g.desk[1], 5, 0, ['type', 'stand', 'type'], 3.6); post(agent(true), S.gates[1].desk[0], S.gates[1].desk[1], 5, 0, ['type', 'stand', 'phone'], 3.6);
    const KEEP = { books: ['#31486b', '#7a6a4a'], cafe: ['#2a2b2e', '#4a3222'], cloth: ['#7c2f4a', null], toys: ['#c9742c', '#2c5a78'], food: ['#3f6a4a', '#e6dcc6'], desk: ['#2b4a6a', null] }; S.shops.forEach((s, i) => { const [top, ap] = KEEP[s.type]; s.keeper = post(keeper(i % 2 === 0, { top, apron: ap }), s.till[0], s.till[1], s.low ? .1 : 5, Math.atan2(s.front[0] - s.till[0], s.front[1] - s.till[1]), ['stand', 'clasp', 'type', 'belt'], 3.4, () => s.guest, ['talk', 'greet', 'offer', 'type']); });
    for (const [x, f] of [[-10.7, true], [10.7, false]]) post(guard(f), x, 250.8, .1, x < 0 ? 2.2 : -2.2, ['behind', 'stand', 'belt'], 3.4); { const a = person(guard(false, { vest: '#d9e04a' }), 20, 216, 5, 0, { staff: true, pace: 1.1 }); a.script = patrol(a, [[-20, 224.4], [-60, 224.2], [-60, 211], [0, 214], [45, 224.4], [62, 211], [10, 224.6]]); const c = person(guard(true), -18, 266, 5, 0, { staff: true, pace: 1.1 }); c.script = patrol(c, [[-60, 266.4], [-37, 262], [0, 263], [37, 262], [60, 262], [36, 247]]); const e = person(guard(false, { vest: '#d9e04a' }), 30, 274, .1, 0, { staff: true, pace: 1.1 }); e.script = patrol(e, [[30, 274], [-30, 273], [-55, 284], [40, 284]]); }
    for (const [n, x, z, o] of [['ann', ...REST.ann, { fem: true, cut: 'bun' }], ['ben', ...REST.ben, { skin: '#6f442b', cap: '#26303c' }], ['mac', ...REST.mac, { top: '#c2581c', beard: true, cap: '#c2581c' }], ['kit', ...REST.kit, { fem: true, cut: 'tail' }], ['cal', -25.3, 212.5, { muffs: false, cap: '#27435c' }], ['dev', -42.8, 212.5, { muffs: false, cut: 'turban', scarf: '#c2581c', beard: true }], ['fay', -54.4, 144.6, { fem: true, cut: 'bun', top: '#8a2f28' }]]) { crew[n] = person(RAMP(o), x, z, 0, PI, { staff: true }); ramp.push(crew[n]); } crew.fay.b.on = false;
    for (const [v, o, x, y, z] of [[A.tractor, { beard: true }, 0, .52, -.40], [A.loader, { fem: true, cut: 'tail' }, -.72, .63, .37]]) { const p = person(RAMP(o), 0, 200, 0, 0, { staff: true }); p.b.pose = 'drive'; p.b.seat = .46; v.driver = { p, x, y, z }; }
    crew.host = person(agent(true, { cut: 'bun' }), 0, 200, 0, PI / 2, { staff: true }); crew.host.b.pose = 'greet';
  }
  // the officer beyond each arch: waves people on, and checks some with a scanner
  function* frisk(l) { const p = l.guard, home = -PI / 2; for (;;) { const q = l.frisk; if (q) { yield* face(p, toward(p, q.pos.x, q.pos.z)); p.b.pose = 'search'; for (let t = 0; t < 3.4; t += dt) { halt(p, toward(p, q.pos.x, q.pos.z)); yield; } p.b.pose = 'guide'; l.frisk = null; yield* wait(1.4); } p.b.eye = gaze(closest(l.arch, 236.4, 5, 3)); p.b.pose = l.arching ? 'guide' : 'behind'; halt(p, home - .4); yield; } }

  // ---------- passengers ----------
  const least = (a, f) => a.reduce((b, x) => f(x) < f(b) ? x : b);
  const chairs = (f, all) => { const a = S.seats.filter(s => !s.busy && (all || !s.landside) && f(s)); return a.length ? pick(a) : null; };
  const nearGate = s => s.area === '' && s.x > -47 && s.x < -5 && s.z < 213, DOORS = [[-37.6, 269], [0, 269], [37.6, 269]], KERB = [[-70, 285.5], [70, 285.5], [-60, 294], [60, 294], [-46, 287], [46, 287], [-22, 288], [22, 288]];
  function traveller(x, z, y, o = {}) { const p = person({ pack: Math.random() < .28 ? pick(['#2b2d31', '#5a2f28', '#2f4a55', '#6a5a3a']) : null, tote: Math.random() < .14 ? pick(['#b9a88a', '#7a3a2a']) : null }, x, z, y, rand(-3, 3), o); p.calm = pick(['stand', 'stand', 'clasp', 'phone']); return p; }
  const give = (p, kind) => { const g = bag(kind); p.case = g; take(g, 'pull', p); g.was = null; return g; };
  function* vanish(p, spots) { for (const s of spots) { yield* go(p, s[0] + rand(-1, 1), s[1] + rand(-.6, .6)); for (let t = 0; t < 12; t += dt) { if (unseen(p.pos.x, p.pos.y, p.pos.z)) { gone(p); return; } halt(p); yield; } } yield* until(() => unseen(p.pos.x, p.pos.y, p.pos.z), 60); gone(p); }
  function* checkIn(p) {
    if (p.heavy) {
      const k = least(live.filter(k => k.i > 1 || k.s > 0), k => k.line.q.length + (k.guest ? 1 : 0) + Math.random() * .8 + hyp(k.x - p.pos.x, k.z - p.pos.z) * .03); yield* queue(p, k.line, () => !k.guest); k.guest = p; yield* trail(p, [[k.x + k.s * .12, k.z]]); yield* face(p, toward(p, ...k.agent)); p.b.eye = k.staff.b.gaze; yield* pose(p, 'talk', 1.6); const g = p.case;
      yield* face(p, toward(p, k.bag[0], k.bag[2])); p.b.blend = .3; p.b.pose = 'lift'; yield* wait(.4); take(g, 'arms', p); p.case = null; g.far = p.away; p.b.pose = 'hold'; yield* wait(.45); p.b.pose = 'place'; yield* wait(.4); glide(g); lay(g, k.bag[0], k.bag[1], k.bag[2], PI / 2); g.mode = null; p.b.pose = 'stand'; yield* wait(.4); yield* face(p, toward(p, ...k.agent)); run((function* () { yield* wait(1.6); yield* checked(g, k); })()); yield* pose(p, 'offer', 1.8); yield* pose(p, pick(['stand', 'talk']), rand(2, 4)); yield* pose(p, 'show', 1.2); p.b.eye = null; k.guest = null;
    } else { let k; for (let i = 0; i < 4; i++) { yield* until(() => k = S.kiosks.find(k => !k.busy && Math.hypot(k.x - me.pos.x, k.z - me.pos.z) > 1.8), 30); if (!k) k = pick(S.kiosks); k.busy = p; yield* go(p, k.x, k.z, { yaw: PI }); if (k.busy === p) break; k = null; } if (!k) return; yield* pose(p, 'type', rand(5, 9)); yield* pose(p, 'show', 1.3); if (k.busy === p) k.busy = null; }
  }
  function* security(p) {
    const l = least(S.lanes, l => l.line.q.length + hyp(l.x - p.pos.x) * .02 + Math.random()), put = b => { b.mode = null; glide(b, .3); b.z = 239.7; b.owner = p; l.items.push(b); lay(b, l.belt, l.y + .01, b.z, 0); }; yield* queue(p, l.line, () => !l.guest); l.guest = p; yield* trail(p, [[l.drop[0], 239.55]]); yield* face(p, -PI / 2); const room = () => !l.items.some(b => b.z > 239.0);
    yield* until(room, 12); const tray = bag(4); p.b.pose = 'place'; lay(tray, l.belt + .4, l.y + .1, 239.7, 0); yield* wait(.4); put(tray); tray.was.c.y += .15; const c = p.case; if (c) { yield* wait(.8); p.b.pose = 'lift'; yield* wait(.35); p.case = null; take(c, 'arms', p); p.b.pose = 'hold'; yield* until(room, 12); p.b.pose = 'place'; yield* wait(.3); put(c); yield* wait(.4); } else yield* wait(.9);
    p.b.pose = 'stand'; const mine = c ? [tray, c] : [tray]; yield* until(() => !l.arching, 14); l.arching = p; yield* trail(p, [[l.arch, 238.6], [l.arch, 236.2]], { near: .2, stop: false }); l.guest = null; tell('arch', l); yield* trail(p, [[l.arch, 234.7]]);
    if (Math.random() < .34 && !l.frisk) { yield* face(p, toward(p, l.guard.pos.x, l.guard.pos.z)); p.b.pose = 'spread'; l.frisk = p; tell('beep', l); yield* until(() => !l.frisk, 7); p.b.pose = 'stand'; } yield* trail(p, [[l.arch, 233.6]], { stop: false }); l.arching = null;
    yield* trail(p, [[l.take[0], 230.9 + Math.random() * 1.1]]); yield* face(p, -PI / 2); yield* until(() => mine[mine.length - 1].z < p.pos.z + .55, 40); for (const b of mine) { p.b.pose = 'place'; yield* wait(.4); l.items.splice(l.items.indexOf(b), 1); if (b === tray) drop(b); else { take(b, 'arms', p); p.b.pose = 'hold'; yield* wait(.4); p.b.pose = 'stand'; p.case = b; take(b, 'pull', p); } } p.b.pose = 'stand'; yield* wait(.3);
  }
  function* browse(p) { const s = pick(S.shops.filter(s => !s.low && !s.guest)); if (!s) return; s.guest = p; yield* go(p, s.front[0], s.front[1] - .1, { yaw: Math.atan2(s.till[0] - s.front[0], s.till[1] - s.front[1]) }); p.b.eye = s.keeper.b.gaze; yield* pose(p, pick(['talk', 'stand', 'talk']), rand(4, 8)); yield* pose(p, 'offer', 1.6); p.b.eye = null; if (s.guest === p) s.guest = null; if (s.type === 'cafe') { const c = chairs(q => q.area === 'cafe' && Math.abs(q.x - s.x) < 9); if (c) yield* sit(p, c, rand(18, 40), 'sitCup'); } }
  // walk down the bridge and aboard, or back up it
  const tunnel = () => { const B = A.bridge, x = rand(-.45, .45), a = [-30 + x * .6, 194.6], b = [B.pos.x + .5 + x * .5, 171.6]; return [[-30 + x * .5, 201.4], [-30 + x, 197.2], a, [lerp(a[0], b[0], .5), lerp(a[1], b[1], .5)], b, [B.pos.x - 1.3, 170.15 + x * .3], [-43.0, 170.12]]; };
  function* board(p) {
    const g = desk1; p.b.pose = 'stand'; yield* queue(p, g.q, () => fl.gate !== 'closed' && !g.guest && fl.off); if (p.missed) return; g.guest = p; p.boarding = true; yield* trail(p, [[-29.6, 202.75]]); yield* face(p, toward(p, g.a.pos.x, g.a.pos.z)); p.b.eye = g.a.b.gaze; yield* pose(p, 'offer', 1.05); tell('scan'); p.b.eye = null; run((function* () { yield* wait(1.1); if (g.guest === p) g.guest = null; })());
    const path = tunnel(); yield* trail(p, path.slice(0, 2), { stop: false }); p.slope = true; yield* trail(p, path.slice(2, 6), { stop: false }); p.slope = false; p.pos.y = A.bridge.pos.y + .02; yield* trail(p, [path[6], [-44.3, 170.1], [-44.85, 168.9]], { stop: false }); p.aboard = true; p.boarding = false; fl.aboard = (fl.aboard || 0) + 1; gone(p);
  }
  function* departing(p, from = 0) {
    if (from < 1) { const d = least(DOORS, d => Math.abs(d[0] - p.pos.x)); yield* go(p, d[0] + rand(-1.5, 1.5), 267.4, { stop: false }); } if (from < 2) yield* checkIn(p); if (from < 3) yield* security(p); if (from < 4 && Math.random() < .4) yield* browse(p);
    if (p.away) { const arm = pick(Terminal.arms), s = chairs(s => s.arm === arm.k) || chairs(s => s.area === '' && s.x > 0); if (s) yield* sit(p, s, rand(40, 160)); yield* go(p, ...arm.at(arm.len - 4, 0)); yield* until(() => unseen(p.pos.x, p.pos.y, p.pos.z), 90); gone(p); return; }
    for (;;) { if (fl.gate === 'closed' || !fl.off) { const s = p.seat || chairs(nearGate) || chairs(s => s.area === ''); if (s && !p.seat) yield* sit(p, s, () => fl.gate !== 'closed' && fl.off && (p.hurry ??= rand(0, 26), (p.hurry -= dt) < 0)); else yield* until(() => fl.gate !== 'closed' && fl.off); if (p.seat) yield* rise(p); } p.missed = false; yield* board(p); if (p.gone) return; p.hurry = undefined; if (!fl.list.includes(p)) fl.list.push(p); yield; }
  }
  function book1(from, x, z, o = {}) { const p = traveller(x, z, 5, o); p.heavy = o.heavy ?? Math.random() < .56; if (from < 2 && p.heavy) give(p, pick([1, 1, 1, 2 - 1])); else if (!p.heavy && Math.random() < .72 && from < 4) give(p, 0); if (!p.away) fl.list.push(p); p.script = departing(p, from); return p; }
  function* deplane() { const n = 18, B = A.bridge, claims = fl.hold.slice(); for (let i = 0; i < n; i++) { const p = traveller(-44.8, 169, 5, { landed: true }); p.pos.y = B.pos.y + .02; p.b.yaw = .8; const g = claims.pop(); if (g) p.claim = g; else if (Math.random() < .7) give(p, 0); p.script = landed(p); yield* wait(rand(1.3, 2.3)); } yield* until(() => !Flow.people.some(p => p.landed && p.pos.z < 203 && p.lv && !p.gone), 40); }
  const RIM = s => { const [x, z, a] = RING.at(s); return [x + Math.cos(a) * 1.34, z - Math.sin(a) * 1.34, Math.atan2(-Math.cos(a), Math.sin(a))]; };
  function* landed(p) {
    const path = tunnel().reverse(); yield* trail(p, [path[0], path[1]], { stop: false }); p.slope = true; yield* trail(p, path.slice(2, 6), { stop: false }); p.slope = false; p.pos.y = 5; p.lv = 1; yield* trail(p, [[-30, 210.8]], { stop: false }); if (Math.random() < .15) yield* pose(p, 'phone', rand(3, 8));
    yield* ride(p, S.wells[0], true); yield* collect(p); yield* out(p);
  }
  // stand by the carousel until the right bag comes round
  function* collect(p) { const g = p.claim; if (!g) return; let s; do s = rand(0, RING.len); while (RIM(s)[1] < 234 && Math.abs(RIM(s)[0] - RING.cx) < 2.2 || RINGS.some(q => Math.abs(q - s) < .9)); RINGS.push(s); const [x, z, yaw] = RIM(s); yield* go(p, x, z, { yaw }); let t = 0; for (;;) { t += dt; const i = loop.indexOf(g), gap = i < 0 ? 9 : ((s - g.s) % RING.len + RING.len) % RING.len; if (gap < .45) { p.b.eye = null; p.b.blend = .25; p.b.pose = 'lift'; yield* wait(.3); loop.splice(loop.indexOf(g), 1); take(g, 'arms', p); p.b.pose = 'hold'; yield* wait(.5); p.b.pose = 'stand'; p.b.blend = .32; p.case = g; take(g, 'pull', p); break; } if (t > 200 || g.dead) break; p.b.eye = i >= 0 && gap < 5 ? g.c : null; if (p.b.pose === 'stand' && Math.random() < dt * .08) p.b.pose = 'phone'; halt(p, yaw); yield; } RINGS.splice(RINGS.indexOf(s), 1); }
  const RINGS = [];
  function* out(p) { yield* go(p, p.case ? (Math.random() < .9 ? -7 : 7) : 7 * pick([-1, 1]), 249, { stop: false }); yield* go(p, rand(-5, 5), 258, { stop: false }); const m = meeters.find(m => !m.met && m.idle); if (m && Math.random() < .5) { m.met = p; yield* go(p, m.pos.x - 1.05, m.pos.z + .1); yield* face(p, toward(p, m.pos.x, m.pos.z)); p.b.eye = m.b.gaze; yield* pose(p, pick(['wave', 'namaste', 'talk']), 2.4); yield* pose(p, 'talk', rand(4, 9)); p.b.eye = null; m.off = true; } const d = pick([-30, 0, 30]); yield* go(p, d + rand(-1, 1), 271.5, { stop: false }); yield* vanish(p, [pick([[-72, 284], [72, 284], [-24, 283], [10, 283], [-45, 300], [45, 300]]), pick([[-73, 285], [73, 285]])]); }
  // friends and drivers waiting at the barrier
  const meeters = [];
  function* waiting(p, x, z) { for (;;) { p.off = p.met = null; yield* go(p, x, z); p.idle = true; let t = 0; while (!p.off) { p.b.eye = gaze(closest(0, 253.5, .1, 5)); halt(p, toward(p, 0, 251)); if ((t -= dt) < 0) { t = rand(3, 9); p.b.pose = p.card ? 'show' : pick(['stand', 'phone', 'fold', 'clasp']); } if (p.met) { p.b.eye = p.met.b.gaze; if (hyp(p.met.pos.x - p.pos.x, p.met.pos.z - p.pos.z) < 3.4) { p.b.pose = 'wave'; t = 2; } } yield; } p.idle = false; p.b.eye = null; p.b.pose = 'stand'; yield* go(p, pick([-30, 0, 30]), 271.5, { stop: false }); yield* go(p, pick([-60, 60]), 284); yield* wait(rand(25, 60)); yield* go(p, 0, 272, { stop: false }); } }
  // everyone else: people passing the time between other flights
  function* idling(p, room) { yield* wait(rand(15, 190)); yield* rise(p); for (;;) { if (Math.random() < .6) yield* browse(p); else yield* go(p, rand(-55, 55), rand(222.6, 224.6)); if (Math.random() < .3) yield* pose(p, pick(['phone', 'call', 'stand']), rand(5, 14)); const s = chairs(room); if (s) yield* sit(p, s, rand(60, 260)); else yield* wait(1); } }
  function people() {
    for (const s of S.seats) s.landside = s.area === 'hall' || s.area === 'kerb' || (Math.abs(s.x) < 75 && s.z > 238);
    for (const s of S.seats) if (!s.area && Math.abs(s.x) > 75) s.arm = Terminal.arms.reduce((b, a) => { const [x, z] = a.at(0, a.len / 2), d = hyp(x - s.x, z - s.z); return d < b[0] ? [d, a.k] : b; }, [1e9, 0])[1];
    const put = (n, room, how) => { for (let i = 0; i < n; i++) { const s = chairs(room); if (!s) return; const p = traveller(s.x, s.z, 5); Flow.seated(p, s, how); p.script = idling(p, room); } };
    put(7, s => s.area === 'cafe'); put(9, s => s.area === '' && Math.abs(s.x) < 74 && !nearGate(s)); put(5, s => s.area === 'garden'); put(4, s => s.area === 'view'); put(14, s => s.arm !== undefined); for (let i = 0; i < 6; i++) { const s = chairs(s => s.area === 'hall', true), p = s && traveller(s.x, s.z, s.y); if (p) { Flow.seated(p, s); p.pos.y = s.y; } }
    // some of the first flight's passengers are already here
    for (let i = 0; i < 9; i++) { const s = chairs(nearGate), p = book1(4, s.x, s.z); Flow.seated(p, s); p.script = (function* () { yield* until(() => fl.gate !== 'closed' && fl.off && (p.hurry ??= rand(0, 26), (p.hurry -= dt) < 0)); yield* rise(p); yield* departing(p, 4); })(); }
    for (const [f, x, z] of [[2, -6, 250], [2, 2, 250.5], [2, 9, 251], [1, -14, 258], [1, 16, 259], [1, -12, 262], [0, -30, 274], [0, 6, 275], [3, -4, 229], [3, 5, 228]]) book1(f, x + rand(-1, 1), z);
    for (const [f, x, z] of [[1, 14, 254], [2, 5, 252], [0, 34, 275]]) book1(f, x, z, { away: true }); for (const [i, x, z] of [[0, -4.6, 259.6], [1, 3.4, 260.2], [2, 5.8, 259.4], [3, -7.2, 260.6]]) { const p = person({ ...(i === 0 ? agent(false, { top: '#23262b', kerchief: null }) : {}), pack: null }, x, z, .1, PI, { card: i === 0 }); p.script = waiting(p, x, z); meeters.push(p); }
    for (let i = 0; i < 11; i++) { const g = bag(pick([1, 1, 2, 0, 3])); g.z = 213.65 + i * .52; pier.push(g); } for (let i = 0; i < 4; i++) { const g = bag(pick([1, 2, 1, 3])); g.s = 4 + i * 6.5; g.age = -200; loop.push(g); }
  }
  // the next flight's passengers turn up while the jet is away; others come and go all the time
  let due = 0, other = 6; function* arrivals() { for (;;) { yield* until(() => fl.phase === 'taxi' || fl.phase === 'away'); const n = fl.n; for (let i = 0; i < 19; i++) { yield* turnUp({}); yield* wait(rand(6, 13)); } yield* until(() => fl.n !== n); } }
  function* strangers() { for (;;) { yield* wait(rand(10, 22)); if (Flow.people.length < 135) yield* turnUp({ away: true }); } }
  function* turnUp(o) { let k = null; yield* until(() => (k = pick(KERB)) && unseen(k[0], 5, k[1]), 20); book1(0, k[0] + rand(-1, 1), k[1] + rand(-.8, .8), o); }

  // ---------- each frame ----------
  function tick(d, playing) {
    dt = d; now += d; if (playing) played += d; Flow.tick(d, me.mode === 'foot' ? me : null); for (const g of [...jobs]) if (g.next().done) jobs.delete(g); belts(); J.flash(now); J.fans(d); J.g.visible = true;
    for (const v of [A.tractor, A.loader]) { const { p, x, y, z } = v.driver, s = Math.sin(v.yaw), c = Math.cos(v.yaw); p.pos.set(v.pos.x + c * x + s * z, v.pos.y + y, v.pos.z - s * x + c * z); p.b.yaw = v.yaw; p.b.steer = -v.steer; }
    Travel.tick(d); { const p = crew.host, s = Math.sin(J.yaw), c = Math.cos(J.yaw); p.b.on = J.door > .3; p.pos.set(J.pos.x + c * .75 + s * 12.78, J.pos.y + 3.6, J.pos.z - s * .75 + c * 12.78); p.b.yaw = J.yaw + 2.0; p.b.eye = gaze(closest(p.pos.x, p.pos.z, p.pos.y, 2.6)); }
  }
  function make(e) {
    env = { say() {}, burst() {}, goHome() {}, ticket: () => false, ...e }; ({ apron: A, me, cam } = env); J = A.jet; S = Interior.spots; FEED = S.feeds[0]; RING = S.loops[0]; for (const c of A.carts) c.bags = [];
    { const l = LINES.bags; STOP = { hold: nearestS(l, -58.2, 165.22), feed: nearestS(l, -26, 210.9), pier: nearestS(l, -42, 210.9) }; } for (const [a, b, c, d] of [[-33, 202, -27, 212.4], [-47, 201, -27, 203], [27, 202, 33, 211]]) Flow.shun(1, a, b, c, d, 9);
    book(0); staff(); people(); run(service()); run(arrivals()); run(strangers()); return api;
  }
  const api = { make, tick, fl, crew, jobs, pier, loop, boom, onFeed, live, run, on: f => heard.push(f), LEN, air, ROUTES, get now() { return now; }, get jet() { return J; } };
  return api;
})();
