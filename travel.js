// CSMIA Simulator: the player as a passenger, the flight information boards, and what the airport sounds like.
const Travel = (() => {
  const T = THREE, W = World, { Mesher, mats, clamp, lerp, smooth } = W, PI = Math.PI, hyp = Math.hypot, { ease, pick, rand, wrap } = Flow;
  let env, me, hero, fl, J, A, S, now = 0, dt = 0, pass = null, act = null, view = 0, cabin, fellows = [], shade, card, tipT = 0;
  const ROUTES = Airport.ROUTES, SEAT = { x: -1.55, z: 6.0, no: '5F' }, EYE = new T.Vector3(-1.40, 4.74, 6.05), $ = id => document.getElementById(id), touch = () => env.touch();

  // ---------- the player's booking ----------
  const shut = () => fl.phase !== 'stand' || fl.shut, nextN = () => shut() ? fl.n + 1 : fl.n, route = n => ROUTES[n % ROUTES.length];
  const ticket = () => !!pass && pass.n === fl.n && me.mode !== 'seat';
  function issue(n = nextN()) { const [no, to] = route(n); pass = { n, no, to }; card.hidden = false; drawCard(true); }
  let shown = ''; function drawCard(force) { if (!pass) { card.hidden = true; return; } const s = me.mode === 'seat' ? 'On board' : pass.n > fl.n || shut() ? `Boarding about ${env.clock(leaveIn(pass.n) - 100)}` : fl.gate === 'open' ? 'Boarding now' : fl.gate === 'last' ? 'Final call' : `Boarding about ${env.clock(leaveIn(pass.n) - 100)}`; const k = pass.no + s; if (k === shown && !force) return; shown = k; card.innerHTML = `<small>Boarding pass</small><b>${pass.no}</b><span>${pass.to}</span><i>Gate <em>1</em></i><i>Seat <em>${SEAT.no}</em></i><strong${/now|Final/.test(s) ? ' class="now"' : ''}>${s}</strong>`; card.classList.remove('in'); void card.offsetWidth; card.classList.add('in'); }
  // seconds until flight n leaves its gate, as well as can be told
  function leaveIn(n) {
    const k = n - fl.n, t = Airport.now, turn = 205, wait = 110, push = 78, taxi = 75, air = 134, roll = 66, home = turn + roll; if (k <= 0) return Math.max(0, fl.leaves - t);
    const base = fl.phase === 'stand' ? (fl.shut ? wait / 2 : Math.max(0, fl.leaves - t) + wait) + push + taxi + air + home : fl.phase === 'push' ? push / 2 + taxi + air + home : fl.phase === 'taxi' ? taxi / 2 + air + home : fl.phase === 'in' ? roll / 2 + turn : Math.max(0, fl.lands - t) + home;
    return base + (k - 1) * (wait + push + taxi + air + home);
  }

  // ---------- things within reach ----------
  const near = (x, z, r, y = 5) => hyp(me.pos.x - x, me.pos.z - z) < r && Math.abs(me.pos.y - y) < 1.4;
  function gesture(name, secs, then) { act = { name, t: secs, then, x: me.pos.x, z: me.pos.z }; me.gesture = name; me.speed = 0; }
  function facing(x, z) { me.yaw = Math.atan2(x - me.pos.x, z - me.pos.z); }
  function offer() {
    if (act) return null; if (me.mode === 'bench') return { text: 'stand up', do: getUp }; if (me.mode === 'seat') { if (fl.phase === 'stand' && J.door > .9 && !trip.fresh) return { text: 'leave the plane', do: getOff };  if (fl.phase === 'away' && fl.d > 500 && fl.d < Airport.LEN - 2600) return { text: 'skip to the landing', do: () => fade('', () => { fl.skip = true; }) }; if (fl.phase !== 'away' && fl.phase !== 'final') return { text: trip.fast ? 'slow time down' : 'speed time up', do() { trip.fast = !trip.fast; } }; return null; }
    if (me.mode !== 'foot' || me.chute || me.swim) return null;
    let taken = false; const [no, to] = route(nextN()); if (!pass && me.pos.y > 4) {
      for (const k of Airport.live) if (!k.guest && !k.line.q.length && near(k.x + k.s * .3, k.z, 1.7)) return { text: `check in for ${no} to ${to}`, do() { k.guest = me; facing(...k.agent); gesture('offer', 2.6, () => { k.guest = null; issue(); beep(1); env.say(`You are in seat ${SEAT.no}. Security is under the big board, then gate 1.`, 7); }); act.off = () => { k.guest = null; }; } };
      for (const k of S.kiosks) if (near(k.x, k.z, 1.25) && k.busy && hyp(k.busy.pos.x - k.x, k.busy.pos.z - k.z) < 2.6) taken = true; else if (near(k.x, k.z, 1.25)) return { text: `check in for ${no} to ${to}`, do() { k.busy = me; facing(k.x, 255); gesture('type', 2.2, () => { k.busy = null; issue(); beep(1); env.say(`You are in seat ${SEAT.no}. Security is under the big board, then gate 1.`, 7); }); act.off = () => { k.busy = null; }; } };
    }
    if (taken) return { text: 'is for a free kiosk, this one is in use', wait: true, do() {} };
    if (aboard()) return pass && pass.n === fl.n ? { text: `take seat ${SEAT.no}`, do: getOn } : null;
    if (me.speed < 1.2 && me.pos.y > 4) { let best = null, bd = 1.0; for (const s of S.seats) if (!s.busy) { const d = hyp(me.pos.x - s.x, me.pos.z - s.z); if (d < bd && Math.abs(s.y - me.pos.y) < .9) { bd = d; best = s; } } if (best) return { text: pass && !shut() ? 'sit and wait for boarding' : 'sit and pass the time', do: () => sitDown(best) }; } return null;
  }
  const aboard = () => J.door > .95 && fl.phase === 'stand' && fl.gate !== 'closed' && me.pos.y > 2.9 && me.pos.x < -41.9 && Math.abs(me.pos.z - 170.1) < 1.3;
  function use() { const o = offer(); if (!o) return me.mode === 'seat' || me.mode === 'bench' || !!act; o.do(); env.labels(); return true; }

  // ---------- sitting about: time passes faster ----------
  function sitDown(s) { s.busy = { player: true }; me.bench = s; me.mode = 'bench'; me.speed = me.spin = 0; me.pos.set(s.x, s.y, s.z); me.yaw = s.yaw; hero.pos.copy(me.pos); hero.yaw = s.yaw; hero.speed = 0; hero.lean = hero.bank = hero.squat = 0; hero.blend = .6; hero.seat = .46; hero.pose = pick(['sit', 'sitPhone']); env.say('Time passes faster while you sit.', 3); }
  function getUp() { const s = me.bench; if (!s) return; s.busy = null; me.bench = null; me.mode = 'foot'; me.pos.x += Math.sin(s.yaw) * .62; me.pos.z += Math.cos(s.yaw) * .62; hero.pose = 'stand'; hero.blend = .5; env.labels(); }
  const warp = () => me.mode === 'bench' ? 5 : me.mode === 'seat' && trip.fast ? 6 : 1;

  // ---------- walking through the airport ----------
  const wasAt = new T.Vector3(); let archOk = 0;
  function guard() {
    const p = me.pos; if (act && (hyp(p.x - act.x, p.z - act.z) > .7 || (act.t -= dt) <= 0)) { const a = act; act = null; me.gesture = null; if (a.t <= 0) a.then(); else a.off && a.off(); }
    if (p.y > 4 && p.y < 7) {
      // no boarding pass, no way through the arches
      if (Math.abs(p.x) < 12.5 && wasAt.z > 236.75 && p.z <= 236.75) { if (!pass) { p.z = 236.76; me.speed = Math.min(me.speed, .4); if (tipT <= 0) { tipT = 5; beep(0); env.say('Boarding passes only past here. Check in at a kiosk or a desk behind you.', 3.5, true); } } else if (now - archOk > 4) { archOk = now; if (Seed.play() < .3) beep(2); } }
      if (Math.abs(p.x + 30) < 1.75 && p.z < 202.05 && wasAt.z >= 202.05 && p.z > 199) { const ok = pass && pass.n === fl.n && !shut() && fl.gate !== 'closed'; if (!ok) { p.z = 202.06; me.speed = Math.min(me.speed, .4); if (tipT <= 0) { tipT = 5; beep(0); env.say(!pass ? 'You need a boarding pass for gate 1.' : pass.n !== fl.n || shut() ? `Gate 1 opens for ${pass.no} at about ${env.clock(leaveIn(pass.n) - 100)}.` : `Boarding for ${pass.no} has not started yet.`, 4, true); } } else { beep(1); env.say(`Welcome aboard ${pass.no}. Straight down the bridge.`, 4); } }
    }
    // the last step into the jet belongs to the prompt
    if (p.y > 2.8 && p.y < 5 && p.x < -43.0 && p.x > -46 && Math.abs(p.z - 170.1) < 2.2 && fl.phase === 'stand') { p.x = -43.0; me.speed = Math.min(me.speed, .5); if (tipT <= 0 && !(pass && pass.n === fl.n)) { tipT = 5; env.say('The crew can only welcome passengers on this flight.', 3, true); } }
    wasAt.copy(p);
  }

  // ---------- on board ----------
  const trip = { fresh: false, called: false, fast: false };
  function getOn() { fade('', () => { me.mode = 'seat'; me.car = null; me.speed = 0; hero.on = false; view = 0; trip.fresh = true; trip.called = trip.fast = false; show(true); env.look(-1.62, .05); env.labels(); drawCard(true); env.say(`Seat ${SEAT.no}, by the window. ${touch() ? 'Drag' : 'Move the mouse'} to look round.`, 6); }); }
  function getOff() { fade('', () => { const home = !trip.fresh; me.mode = 'foot'; show(false); me.pos.set(-42.4, 3.66, 170.1); wasAt.copy(me.pos); me.vy = 0; me.yaw = PI / 2; hero.pos.copy(me.pos); hero.yaw = PI / 2; hero.on = true; env.look(PI / 2, .14, true); if (home) { pass = null; card.hidden = true; env.say(`Welcome back. That was ${fl.back} from ${fl.from}.`, 6); } env.labels(); }); }
  function show(on) { cabin.visible = on && view === 0; for (const f of fellows) f.b.on = on && view === 0; env.near(on && view === 0 ? .16 : .5); }
  function swap() { view = 1 - view; show(true); env.look(view ? J.yaw + 2.4 : -1.62, view ? .2 : .05); }
  function fly() {
    me.pos.copy(J.pos); me.yaw = J.yaw; if (fl.phase !== 'stand') trip.fresh = false; if (fl.phase === 'away' || (fl.phase === 'stand' && !trip.fresh && J.door > .9)) trip.fast = false; if (fl.phase === 'away' && !trip.called && fl.d > Airport.LEN * .52) { trip.called = true; fade(`${pass ? pass.to : 'Out to sea'}<small>A quick stop, and ${pass ? pass.no.replace(/\d+$/, m => +m + 1) : 'the jet'} turns for home</small>`, () => {}, 2.6); }
    const m = J.g.matrixWorld; J.g.updateMatrixWorld(); for (const f of fellows) { f.b.pos.set(f.x, 3.6, f.z).applyMatrix4(m); f.b.yaw = J.yaw; f.b.lean = -J.pitch; f.b.bank = J.roll; }
  }
  const Q = new T.Quaternion(), E = new T.Euler(0, 0, 0, 'YXZ'); let shake = 0;
  // from the window seat, or from outside
  function look(cam, yaw, pitch, zoom) {
    J.g.updateMatrixWorld(); if (view) { const c = Math.cos(pitch), d = 46 * zoom; cam.position.set(J.pos.x - Math.sin(yaw) * c * d, Math.max(W.terrain(J.pos.x, J.pos.z) + 1, J.pos.y + 4 + Math.sin(pitch) * d), J.pos.z - Math.cos(yaw) * c * d); cam.lookAt(J.pos.x, J.pos.y + 4, J.pos.z); fov(cam, 55); return; }
    const rough = J.air ? .0035 : Math.min(.012, J.sp * .00022); shake += dt * 11; cam.position.copy(EYE); cam.position.y += (Math.sin(shake * 1.7) + Math.sin(shake * 2.9 + 1)) * rough; const a = clamp(yaw, -2.5, 2.2), lean = smooth(.7, 1.5, Math.abs(a)); cam.position.x -= a < 0 ? lean * .23 : lean * -.10; cam.position.y -= a < 0 ? lean * .03 : 0; cam.position.applyMatrix4(J.g.matrixWorld); E.set(-pitch, a + PI, 0); cam.quaternion.copy(J.g.quaternion).multiply(Q.setFromEuler(E)); fov(cam, 62 / Math.sqrt(zoom < 1 ? 1 / zoom : 1));
  }
  const fov = (cam, f) => { if (Math.abs(cam.fov - f) > .05) { cam.fov = f; cam.updateProjectionMatrix(); } };
  let fading = null; function fade(text, mid, hold = .35) { if (fading) return; fading = { t: 0, mid, hold, done: false }; shade.innerHTML = text; shade.hidden = false; }
  function fadeTick(d) { if (!fading) return; const f = fading; f.t += d; const k = f.t < .45 ? f.t / .45 : f.t < .45 + f.hold ? 1 : 1 - (f.t - .45 - f.hold) / .55; shade.style.opacity = clamp(k, 0, 1); if (f.t >= .45 && !f.done) { f.done = true; f.mid(); } if (k <= 0) { fading = null; shade.hidden = true; } }

  // the forward cabin, seen only from inside
  function buildCabin() {
    const g = new T.Group(), S = new Mesher(), D = new Mesher(), L = new Mesher(), C = new Mesher(), CREAM = '#e6e3da', Z0 = 1.6, Z1 = 10.15, len = Z1 - Z0, mid = (Z0 + Z1) / 2;
    const wall = Look.surf({ id: 'cabin', pbr: { set: 'paint', nk: .15, rough: .08, stain: .03, chips: 0, shift: 0 }, tex: Look.tex.plaster, scale: 1.4, rough: .62, bump: .04, tint: .1, macro: 0, side: T.DoubleSide, extra: `vec2 wq=abs(vec2((fract((vP.z-2.4)/.8)-.5)*.8,vP.y-4.66));float wd=length(max(wq-vec2(.06,.12),0.))-.09;if(wd<0.&&vP.z>2.1&&vP.z<9.9)discard;float fr=(1.-smoothstep(.0,.035,wd));diffuseColor.rgb*=1.-.16*fr+.10*smoothstep(.035,.05,wd)*(1.-smoothstep(.05,.075,wd));
      float jo=smoothstep(.385,.392,abs(fract((vP.z-2.4)/.8)-.5)*.8);diffuseColor.rgb*=1.-jo*.28;glowAdd=vColor.rgb*diffuseColor.rgb*(vec3(.32,.295,.26)*(.8+uNight*.5)+uLow*.16*(1.-uNight));` });
    const lit = Look.surf({ id: 'cabinlit', pbr: { set: 'cloth', stain: .03, chips: 0, shift: .05 }, tex: Look.tex.cloth, scale: 5, rough: .72, bump: .25, tint: .3, macro: 0, extra: 'glowAdd=vColor.rgb*diffuseColor.rgb*(vec3(.40,.37,.33)*(.8+uNight*.5)+uLow*.2*(1.-uNight))*(.75+.25*vN3.y);' });
    for (const s of [-1, 1]) S.skin((i, j) => { const a = lerp(-.40, .60, i / 14); return [s * Math.cos(a) * 1.99, 4.3 + Math.sin(a) * 1.99, lerp(Z0, Z1, j / 4)]; }, 14, 4, CREAM, { ref: [s * 9, 4.3, mid] });
    D.box(0, 3.52, mid, 3.8, .06, len, '#24363f'); D.box(0, 3.581, mid, .5, .004, len, '#1a2930'); for (const s of [-1, 1]) L.box(s * .27, 3.583, mid, .02, .004, len, '#ffe9c4');
    S.box(0, 5.86, mid, 1.5, .04, len, CREAM); for (const s of [-1, 1]) { S.skin((i, j) => { const t = i / 6; return [s * lerp(.72, .98, t), 5.86 - .12 * Math.sin(t * PI / 2) ** 2, lerp(Z0, Z1, j)]; }, 6, 1, CREAM, { ref: [s * .5, 9, mid] }); L.box(s * .74, 5.80, mid, .05, .02, len, '#fff1da'); for (let z = 2.0; z < 10; z += .8) { D.rbox(s * 1.34, 5.32, z, .86, .42, .785, '#d9d6cc'); D.rbox(s * .905, 5.36, z, .02, .05, .16, '#8d9498'); D.rbox(s * 1.25, 5.29, z, .5, .04, .5, '#c9c6bc'); L.cyl(s * 1.1, 5.285, z + .1, .02, .02, .008, '#fff6e6', 8); } }
    for (const [z, f] of [[Z1, -1], [Z0, 1]]) for (const s of [-1, 1]) { D.box(s * 1.2, 3.58, z, 1.62, 2.3, .06, CREAM); D.box(s * 1.2, 3.58, z + f * .04, 1.5, .9, .02, '#1d4a55'); } D.box(0, 3.58, Z0 - .1, .9, 2.32, .04, '#1d4a55'); D.box(0, 3.58, Z1 + .5, .9, 2.32, .04, '#1d4a55'); for (const s of [-1, 1]) D.box(s * .44, 3.58, Z1 + .26, .03, 2.32, .5, CREAM); D.box(0, 5.88, Z1 + .25, .94, .03, .6, CREAM); D.box(0, 3.52, Z1 + .25, .9, .06, .6, '#24363f'); for (const s of [-1, 1]) S.skin((i, j) => [s * lerp(.96, 1.72, i), lerp(5.75, 5.30, i), lerp(Z0, Z1, j)], 1, 1, CREAM, { ref: [s * .5, 9, mid] });
    for (let r = 0; r < 9; r++) for (const s of [-1, 1]) for (const x of [.61, 1.08, 1.55]) { const X = s * x, z = 2.8 + r * .8; D.rbox(X, 3.90, z + .10, .44, .13, .46, '#1f4d59'); D.rbox(X, 3.99, z - .16, .43, .70, .11, '#1f4d59', 0, -.13); D.rbox(X, 4.55, z - .23, .30, .22, .10, '#e2dccb', 0, -.13); D.rbox(X, 4.30, z - .265, .36, .24, .025, '#2a3439', 0, -.13); D.box(X, 3.58, z + .0, .05, .34, .3, '#7d8488'); D.rbox(X + s * .235, 4.13, z + .02, .045, .05, .36, '#20282c'); if (x < .7) D.rbox(X - s * .235, 4.13, z + .02, .045, .05, .36, '#20282c'); }
    g.add(S.mesh(wall, false), D.mesh(lit, false), L.mesh(mats.strip, false)); const [c, q] = Terminal.canvas(480, 300); map = { c, q, t: Terminal.asTexture(c) }; const sm = new T.MeshBasicMaterial({ map: map.t, color: '#cfcfcf' }), sg = new T.PlaneGeometry(.30, .19); for (let r = 1; r < 9; r++) for (const s of [-1, 1]) for (const x of [.61, 1.08, 1.55]) { const m = new T.Mesh(sg, sm); m.position.set(s * x, 4.46, 2.8 + r * .8 - .29 - .012); m.rotation.set(-.13, PI, 0, 'YXZ'); m.position.z -= .003; g.add(m); }
    g.visible = false; J.g.add(g); return g;
  }
  let map, drawn = 0;
  // the moving map in the seat back
  function seatMap() {
    if (now - drawn < .5) return; drawn = now; const { c, q, t } = map, w = c.width, h = c.height, img = env.map(), span = 5200, k = w / span, cx = -400, cz = 420, at = (x, z) => [(x - cx) * k + w / 2, (z - cz) * k + h / 2 + 14]; q.fillStyle = '#123f52'; q.fillRect(0, 0, w, h); const s = W.SIZE * k, [ox, oy] = at(-W.SIZE / 2, -W.SIZE / 2); q.save(); q.beginPath(); q.arc(...at(0, 0), 1000 * k, 0, 7); q.clip(); q.drawImage(img, ox, oy, s, s); q.restore();
    q.strokeStyle = '#f5c54288'; q.lineWidth = 3; q.setLineDash([8, 7]); q.beginPath(); for (let d = 0; d <= Airport.LEN; d += 120) { const p = Airport.air.at(d); q[d ? 'lineTo' : 'moveTo'](...at(p[0], p[1])); } q.stroke(); q.setLineDash([]); const [x, y] = at(J.pos.x, J.pos.z); q.save(); q.translate(x, y); q.rotate(PI - J.yaw); q.fillStyle = '#fff'; q.beginPath(); q.moveTo(0, -16); q.lineTo(4, -4); q.lineTo(16, 5); q.lineTo(4, 4); q.lineTo(5, 13); q.lineTo(0, 11); q.lineTo(-5, 13); q.lineTo(-4, 4); q.lineTo(-16, 5); q.lineTo(-4, -4); q.fill(); q.restore();
    q.fillStyle = '#0b2a35'; q.fillRect(0, 0, w, 42); q.fillStyle = '#f6ead2'; q.font = '800 22px Overpass, Arial, sans-serif'; q.textBaseline = 'middle'; q.textAlign = 'left'; q.fillText('TERN AIR', 12, 22); q.textAlign = 'right'; q.fillText(`${Math.round(J.air ? J.pos.y : 0)} m   ${Math.round(Math.abs(J.v) * 3.6)} km/h`, w - 12, 22); t.needsUpdate = true;
  }

  // ---------- the boards ----------
  const others = []; let boardT = 0; const keyOf = {};
  const PLACES = [['TN 105', 'Port Linnet', 'B2'], ['TN 63', 'Sandling', 'A3'], ['TN 88', 'Kestrel Bay', 'C1'], ['TN 72', 'Whimbrel Rise', 'D4'], ['TN 118', 'Gannet Rock', 'A1'], ['TN 94', 'Eider Sound', '2'], ['TN 51', 'Marram Head', 'B4']];
  function refresh() {
    while (others.length < 4) { const last = others.length ? others[others.length - 1].t : 40; others.push({ f: PLACES[(others.n = (others.n || 0) + 1) % PLACES.length], t: last + 45 + Seed.play() * 50, late: Seed.play() < .2 }); } const el = now - (refresh.t ?? now); refresh.t = now; for (const o of others) o.t -= el; while (others.length && others[0].t < 45) others.shift();
    const rows = [], n = fl.n, gone = shut(), st = fl.phase === 'stand'; if (gone) { const [no, to] = route(n); rows.push([-1, st ? env.clock(0) : env.clock(-20), no, to, '1', st ? 'Gate closed' : 'Departed', '#8fa3a8']); }
    else { const s = fl.gate === 'open' ? ['Boarding', '#7fe08a'] : fl.gate === 'last' ? ['Final call', '#ff9d6b'] : ['Go to gate', '#f5c542']; rows.push([leaveIn(n), env.clock(leaveIn(n)), ...route(n), '1', ...s]); } for (let k = 1; k < 3; k++) rows.push([leaveIn(n + k), env.clock(leaveIn(n + k)), ...route(n + k), '1', k === 1 && gone ? 'Check in now' : 'On time', k === 1 && gone ? '#f5c542' : '#e9e4d4']); for (const o of others) rows.push([o.t, env.clock(o.t), ...o.f, o.late ? 'Delayed' : 'On time', o.late ? '#ff9d6b' : '#e9e4d4']); rows.sort((a, b) => a[0] - b[0]);
    table('departures', 'Departures', rows.slice(0, 5).map(r => r.slice(1)), 5, [.03, .15, .29, .63, .74]);
    const home = fl.no.replace(/\d+$/, m => +m + 1), land = fl.phase === 'away' || fl.phase === 'final' ? [env.clock(fl.lands - Airport.now), home, fl.to, '1', fl.phase === 'final' ? 'Landing' : 'On time', '#7fe08a'] : fl.phase === 'in' || (st && !fl.off) ? [env.clock(0), fl.back, fl.from, '1', 'Landed', '#7fe08a'] : st && fl.back ? [env.clock(-60), fl.back, fl.from, '1', 'Bags on belt 1', '#e9e4d4'] : [env.clock(leaveIn(n) + 210), home, fl.to, '1', 'On time', '#e9e4d4']; table('arrivals', '', [land, [env.clock(others[1].t), others[1].f[0], others[1].f[1], '2', 'On time', '#e9e4d4']], 2, [.02, .14, .28, .60, .68]);
    const [no, to] = route(n), away = gone && !st, [no2, to2] = away || gone ? route(n + 1) : [no, to]; sign('gate1', '', no2, to2, gone ? (st ? 'Gate closed' : `Opens ${env.clock(leaveIn(n + 1) - 100)}`) : fl.gate === 'open' ? 'Boarding now' : fl.gate === 'last' ? 'Final call' : fl.off ? `Boards ${env.clock(leaveIn(n) - 100)}` : 'Arriving passengers', fl.gate === 'closed' ? '#f5c542' : '#7fe08a'); const o = others.find(o => o.f[2] === '2'); sign('gate2', '', o ? o.f[0] : 'Tern Air', o ? o.f[1] : '', o ? `Opens ${env.clock(o.t - 60)}` : 'No flight at this gate', '#f5c542');
    sign('belt1', '', fl.back || 'Tern Air', fl.from || '', Airport.loop.length ? 'Bags arriving' : fl.back ? 'Last bag' : 'No bags yet', '#7fe08a'); sign('belt2', '', others[0].f[0], others[0].f[1], 'Waiting for flight', '#f5c542'); sign('desk', '', no2, to2, 'Bags and check-in', '#f5c542');
  }
  const paper = (id, key, fn) => { const l = S.screens[id]; if (!l || keyOf[id] === key) return; keyOf[id] = key; const { g, W: w, H: h, t } = l[0]; g.save(); g.setTransform(1, 0, 0, 1, 0, 0); g.scale(l[0].c.width / w, l[0].c.height / h); g.textBaseline = 'middle'; g.fillStyle = '#0a1114'; g.fillRect(0, 0, w, h); fn(g, w, h); g.restore(); t.needsUpdate = true; }, type = (g, px, k = 700) => { g.font = `${k} ${px}px Overpass, Arial, sans-serif`; };
  function table(id, head, rows, n, xs) { paper(id, JSON.stringify(rows), (g, w, h) => { const top = head ? h * .20 : 0, rh = (h - top) / n; if (head) { g.fillStyle = '#17707c'; g.fillRect(0, 0, w, top); g.fillStyle = '#fff'; type(g, top * .62, 900); g.fillText(head, w * .03, top * .55); type(g, top * .36); g.globalAlpha = .8; ['', '', '', 'Gate', 'Status'].forEach((q, i) => g.fillText(q, w * xs[i], top * .57)); g.globalAlpha = 1; } rows.forEach((r, i) => { const y = top + rh * i; if (i % 2) { g.fillStyle = '#131d22'; g.fillRect(0, y, w, rh); } type(g, rh * .56); r.slice(0, 5).forEach((q, k) => { g.fillStyle = k === 4 ? r[5] : k === 3 ? '#f5c542' : k === 1 ? '#a9d3d6' : '#f3efe2'; g.fillText(q, w * xs[k], y + rh * .54, w * ((xs[k + 1] ?? 1) - xs[k] - .01)); }); }); }); }
  function sign(id, n, no, to, note, col) { paper(id, [no, to, note].join(), (g, w, h) => { let x = w * .05; if (n) { g.fillStyle = '#f5c542'; g.fillRect(0, 0, h * .8, h); g.fillStyle = '#0a1114'; type(g, h * .82, 900); g.textAlign = 'center'; g.fillText(n, h * .4, h * .55); g.textAlign = 'left'; x = h * .8 + w * .04; } g.fillStyle = '#a9d3d6'; type(g, h * .20); g.fillText(no, x, h * .2, w - x - 10); g.fillStyle = '#fff'; type(g, h * .29, 800); g.fillText(to, x, h * .47, w - x - 10); g.fillStyle = col; type(g, h * .19); g.fillText(note, x, h * .79, w - x - 10); }); }

  // ---------- sounds ----------
  let jetG, whine, jetF, room;
  function tone(f, t0, len, vol, kind = 'sine') { const a = env.audio(); if (!a) return; const { ac, master } = a, t = ac.currentTime + t0, o = ac.createOscillator(), g = ac.createGain(); o.type = kind; o.frequency.value = f; g.gain.setValueAtTime(.0001, t); g.gain.linearRampToValueAtTime(vol, t + .012); g.gain.exponentialRampToValueAtTime(.0001, t + len); o.connect(g).connect(master); o.start(t); o.stop(t + len + .05); }
  function beep(k) { if (k === 1) { tone(1320, 0, .12, .16); tone(1760, .11, .18, .16); } else if (k === 2) tone(980, 0, .5, .14, 'square'); else { tone(330, 0, .22, .2, 'triangle'); tone(262, .2, .34, .2, 'triangle'); } }
  const inside = () => W.indoors(me.pos.x, me.pos.z, me.pos.y) || (me.pos.y > 3 && me.pos.z < 202 && me.pos.z > 165 && Math.abs(me.pos.x) < 46);
  function announce(text, speech) { if (me.mode === 'seat' || !(inside() || pass)) return; if (inside()) { [659, 523, 784].forEach((f, i) => tone(f, i * .34, 1.3, .13)); try { if (env.audio() && window.speechSynthesis) { const u = new SpeechSynthesisUtterance(speech || text); u.rate = .94; u.volume = .55; u.lang = 'en-GB'; setTimeout(() => env.audio() && speechSynthesis.speak(u), 1300); } } catch (_) {} } if (env.quiet()) env.say(text, 5); }
  function sounds() {
    const a = env.audio(); if (!a) return; const { ac, master, hiss } = a, t = ac.currentTime; if (!jetG) { const src = f => { const n = ac.createBufferSource(); n.buffer = hiss; n.loop = true; n.connect(f); n.start(0, Seed.noise()); return f; }; jetF = src(ac.createBiquadFilter()); jetF.type = 'lowpass'; jetF.frequency.value = 500; jetG = ac.createGain(); jetG.gain.value = 0; jetF.connect(jetG).connect(master); const o = ac.createOscillator(), og = ac.createGain(); o.type = 'triangle'; o.frequency.value = 1500; og.gain.value = .035; o.start(); o.connect(og).connect(jetG); whine = o; const f = src(ac.createBiquadFilter()); f.type = 'bandpass'; f.frequency.value = 480; f.Q.value = .8; room = ac.createGain(); room.gain.value = 0; f.connect(room).connect(master); }
    const seated = me.mode === 'seat', d = seated ? 0 : J.pos.distanceTo(me.pos), power = J.engines * (.16 + .84 * (J.throttle || 0)), quiet = seated ? .30 : inside() ? .22 : 1; jetG.gain.setTargetAtTime(power * quiet * 1.5 / (1 + (d / 55) ** 1.7), t, .15); jetF.frequency.setTargetAtTime((seated ? 420 : 300 + 2600 / (1 + d / 90)) * (.5 + .6 * power), t, .2); whine.frequency.setTargetAtTime(700 + J.engines * 900 + (J.throttle || 0) * 900, t, .3);
    let crowd = 0; if (inside() && !seated) for (const p of Flow.people) { const q = hyp(p.pos.x - me.pos.x, p.pos.z - me.pos.z); if (q < 26 && Math.abs(p.pos.y - me.pos.y) < 2) crowd += 1 - q / 26; } room.gain.setTargetAtTime((inside() ? .012 : 0) + Math.min(.05, crowd * .004) * (.75 + .25 * Math.sin(now * 2.1) * Math.sin(now * 3.7)), t, .25);
  }

  // ---------- each frame ----------
  function tick(d) {
    dt = d; now += d; tipT -= d; if ((boardT -= d) <= 0) { boardT = 2; refresh(); drawCard(); } if (cabin.visible) seatMap(); sounds();
    if (me.mode === 'bench') { hero.pos.copy(me.pos); if (pass && !shut() && pass.n === fl.n && fl.gate !== 'closed') { getUp(); env.say(`${pass.no} is boarding at gate 1.`, 5); } }
  }
  function make(e) {
    env = e; ({ me, hero } = e); fl = Airport.fl; J = Airport.jet; S = Interior.spots; shade = $('shade'); card = $('pass'); cabin = buildCabin(); refresh();
    for (const [x, r] of [[-.61, 4], [.61, 4], [1.55, 4], [-1.08, 5], [1.08, 5], [-1.55, 6], [-.61, 6], [.61, 6], [-.61, 3], [1.08, 3], [-1.55, 2], [.61, 7]]) { const b = Crowd.add({ pack: null, tote: null }, 0, 0, 0); b.on = false; b.seat = .44; b.pose = pick(['sit', 'sit', 'sitPhone', 'sitTalk']); b.idle = false; fellows.push({ b, x, z: 2.8 + r * .8 - .02 }); }
    Airport.on((what, l) => {
      const [no, to] = [fl.no, fl.to]; if (what === 'boarding') announce(`${no} to ${to} is now boarding at gate 1.`, `Tern Air flight ${no.replace('TN ', '')} to ${to} is now boarding at gate one.`); if (what === 'last') announce(`Final call for ${no} to ${to}, gate 1.`, `This is the final call for flight ${no.replace('TN ', '')} to ${to}. Please go to gate one.`);
      if (what === 'missed' && pass) { issue(fl.n + 1); env.say(`${no} has closed. You are booked on ${pass.no} to ${pass.to} instead.`, 6, true); } if (what === 'beep' && hyp(l.x - me.pos.x, 236 - me.pos.z) < 16) beep(2); if (what === 'scan' && hyp(-30 - me.pos.x, 202 - me.pos.z) < 14) tone(1500, 0, .09, .07);
      if (me.mode === 'seat') { if (what === 'push') env.say('Doors are closed. Pushing back.', 4); if (what === 'takeoff') env.say(`Off to ${to}.`, 4); if (what === 'final') env.say('Nearly home. The island is off the right wing.', 5); if (what === 'around') env.say('Something is on the runway. Going round again.', 4); if (what === 'touch') env.say('Welcome back.', 4); if (what === 'door') env.say('The door is open.', 3); }
    });
  }
  return { make, tick, offer, use, guard, fly, look, swap, warp, fadeTick, getUp, get pass() { return pass; }, set pass(n) { issue(n); }, ticket, get view() { return view; } };
})();
