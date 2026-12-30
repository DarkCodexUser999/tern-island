// CSMIA Simulator: how people and luggage get about. A map of where one can walk, routes across it,
// steering round one another, queues, escalators, and bags that are pulled, carried and conveyed.
const Flow = (() => {
  const T = THREE, W = World, { Mesher, mats, clamp, lerp, smooth } = W, PI = Math.PI, hyp = Math.hypot;
  const wrap = a => Math.atan2(Math.sin(a), Math.cos(a)), ease = (r, dt) => 1 - Math.exp(-r * dt), pick = a => a[Math.floor(Seed.play() * a.length)], rand = (a, b) => a + Seed.play() * (b - a);
  let dt = 0, now = 0, me = null;

  // ---------- the walkable map ----------
  // two sheets of half-metre squares, the ground and the departures floor, painted from everything solid
  const U = .5, X0 = -116, Z0 = 140, NX = 464, NZ = 396, N = NX * NZ, FLOOR = [0, 5], clear = [new Uint8Array(N), new Uint8Array(N)], tax = [new Uint8Array(N), new Uint8Array(N)];
  const cell = (x, z) => { const i = Math.floor((x - X0) / U), j = Math.floor((z - Z0) / U); return i < 0 || j < 0 || i >= NX || j >= NZ ? -1 : j * NX + i; }, cx = k => X0 + (k % NX + .5) * U, cz = k => Z0 + ((k / NX | 0) + .5) * U;
  function paint() {
    const R = .30, each = (b, r, fn) => { const i0 = Math.max(0, Math.floor((b.x0 - r - X0) / U)), i1 = Math.min(NX - 1, Math.floor((b.x1 + r - X0) / U)), j0 = Math.max(0, Math.floor((b.z0 - r - Z0) / U)), j1 = Math.min(NZ - 1, Math.floor((b.z1 + r - Z0) / U)); for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) { const dx = X0 + (i + .5) * U - b.x, dz = Z0 + (j + .5) * U - b.z, u = dx * b.c - dz * b.n, v = dx * b.n + dz * b.c, eu = Math.abs(u) - b.w, ev = Math.abs(v) - b.d; if (hyp(Math.max(0, eu), Math.max(0, ev)) <= r) fn(j * NX + i, b.k * (clamp(v, -b.d, b.d) + b.d)); } };
    for (const lv of [0, 1]) {
      const y = FLOOR[lv], g = clear[lv]; if (!lv) for (let k = 0; k < N; k++) { const h = W.terrain(cx(k), cz(k)); g[k] = h > -.4 && h < .5 ? 9 : 0; }
      for (const b of W.boxes) if (!b.moves && !b.k && lv && b.y1 > y - .3 && b.y1 < y + .4) each(b, 0, k => { g[k] = 9; });
      for (const b of W.boxes) if (!b.moves) each(b, R, (k, up) => { if (b.y1 + up > y + .55 && b.y0 + up < y + 1.7) g[k] = 0; });
      // how much room there is round each square, up to four squares
      for (let r = 1; r < 4; r++) for (let k = 0; k < N; k++) { if (g[k] !== 9) continue; const i = k % NX, j = k / NX | 0; if (!i || !j || i === NX - 1 || j === NZ - 1 || [k - 1, k + 1, k - NX, k + NX, k - NX - 1, k - NX + 1, k + NX - 1, k + NX + 1].some(q => g[q] === r - 1)) g[k] = r; } for (let k = 0; k < N; k++) if (g[k] === 9) g[k] = 4;
    }
  }
  // make somewhere less inviting to walk through
  function shun(lv, x0, z0, x1, z1, cost = 6) { for (let z = z0; z <= z1; z += U) for (let x = x0; x <= x1; x += U) { const k = cell(x, z); if (k >= 0) tax[lv][k] = cost; } }
  const PEN = [99, 2.4, .8, .15, 0], cost = new Float64Array(N), done = new Int32Array(N), from = new Int32Array(N), mark = new Int32Array(N); let stampN = 0;
  const heapK = new Int32Array(N), heapF = new Float32Array(N); let heapN = 0;
  function push(k, f) { let i = heapN++; while (i) { const p = i - 1 >> 1; if (heapF[p] <= f) break; heapK[i] = heapK[p]; heapF[i] = heapF[p]; i = p; } heapK[i] = k; heapF[i] = f; }
  function pop() { const top = heapK[0], k = heapK[--heapN], f = heapF[heapN]; let i = 0; for (;;) { let c = i * 2 + 1; if (c >= heapN) break; if (c + 1 < heapN && heapF[c + 1] < heapF[c]) c++; if (heapF[c] >= f) break; heapK[i] = heapK[c]; heapF[i] = heapF[c]; i = c; } heapK[i] = k; heapF[i] = f; return top; }
  // the closest open square to a point
  function open(lv, x, z) { const g = clear[lv], k = cell(x, z); if (k >= 0 && g[k]) return k; for (let r = 1; r < 8; r++) { let best = -1, bd = 1e9; for (let j = -r; j <= r; j++) for (let i = -r; i <= r; i++) { if (Math.max(Math.abs(i), Math.abs(j)) !== r) continue; const q = cell(x + i * U, z + j * U); if (q >= 0 && g[q]) { const d = hyp(cx(q) - x, cz(q) - z); if (d < bd) { bd = d; best = q; } } } if (best >= 0) return best; } return -1; }
  function sees(lv, ax, az, bx, bz, room) { const g = clear[lv], t = tax[lv], d = hyp(bx - ax, bz - az), n = Math.ceil(d / .25); for (let i = 0; i <= n; i++) { const k = cell(ax + (bx - ax) * i / n, az + (bz - az) * i / n); if (k < 0 || g[k] < room || t[k]) return false; } return true; }
  function route(lv, ax, az, bx, bz) {
    if (sees(lv, ax, az, bx, bz, 2)) return [[bx, bz]]; const s = open(lv, ax, az), e = open(lv, bx, bz); if (s < 0 || e < 0) return null;
    const g = clear[lv], tx = tax[lv], id = ++stampN, ei = e % NX, ej = e / NX | 0, far = k => { const i = Math.abs(k % NX - ei), j = Math.abs((k / NX | 0) - ej); return (Math.max(i, j) + .414 * Math.min(i, j)) * 1.08; };
    heapN = 0; cost[s] = 0; from[s] = -1; mark[s] = id; push(s, far(s)); let found = false, n = 0;
    while (heapN) { const k = pop(); if (done[k] === id) continue; done[k] = id; if (k === e) { found = true; break; } if (++n > 150000) break; const base = cost[k], i = k % NX;
      for (let q = 0; q < 8; q++) { const di = [1, -1, 0, 0, 1, 1, -1, -1][q], dj = [0, 0, 1, -1, 1, -1, 1, -1][q]; if (i + di < 0 || i + di >= NX) continue; const m = k + di + dj * NX; if (m < 0 || m >= N || !g[m] || (q > 3 && (!g[k + di] || !g[k + dj * NX]))) continue; const c = base + (q > 3 ? 1.414 : 1) * (1 + PEN[g[m]] + tx[m]); if (mark[m] === id && cost[m] <= c) continue; mark[m] = id; cost[m] = c; from[m] = k; push(m, c + far(m)); } }
    if (!found) return null; const pts = []; for (let k = e; k >= 0; k = from[k]) pts.push([cx(k), cz(k), g[k]]); pts.reverse(); pts.push([bx, bz, 1]);
    // pull the line tight wherever there is room to
    const out = []; let i = 0; while (i < pts.length - 1) { let j = Math.min(pts.length - 1, i + 60); for (; j > i + 1; j--) { let tight = 4; for (let q = i; q <= j; q++) tight = Math.min(tight, pts[q][2]); if (sees(lv, pts[i][0], pts[i][1], pts[j][0], pts[j][1], Math.min(2, Math.max(1, tight)))) break; } i = j; const p = pts[i], loose = i < pts.length - 1 && p[2] > 3 ? .35 : 0; out.push([p[0] + rand(-loose, loose), p[1] + rand(-loose, loose)]); }
    return out;
  }

  // ---------- people with somewhere to be ----------
  const people = [];
  function person(look, x, z, y = 5, yaw = 0, o = {}) { const lv = y > 3 ? 1 : 0, b = Crowd.add(look, x, W.floor(x, z, y + .3), z, yaw); const p = { b, pos: b.pos, lv, pace: rand(1.12, 1.5), calm: 'stand', stuck: 0, blind: 0, case: null, slope: false, script: null, ...o }; people.push(p); return p; }
  function gone(p) { p.gone = true; Crowd.remove(p.b); if (p.case) drop(p.case); if (p.hand) drop(p.hand); if (p.seat) { p.seat.busy = null; p.seat = null; } }
  const moving = p => { p.b.pose = p.case ? 'pull' : p.stride || 'stand'; };
  // one step towards a point. Returns the distance left.
  function steer(p, tx, tz, last, fast = 1) {
    const b = p.b, P = p.pos, dx = tx - P.x, dz = tz - P.z, d = hyp(dx, dz); let face = Math.atan2(dx, dz), goal = p.pace * fast, nudged = false; if (last) goal = Math.min(goal, Math.sqrt(1.5 * d) * .95 + .06);
    if (d > .5 && (p.blind -= dt) < 0) { const fx = Math.sin(b.yaw), fz = Math.cos(b.yaw);
      for (const q of near) { if (q === p || q.gone || Math.abs(q.pos.y - P.y) > 1.1) continue; const ox = q.pos.x - P.x, oz = q.pos.z - P.z; if (ox > 2 || ox < -2 || oz > 2 || oz < -2) continue; const dd = hyp(ox, oz) || .01, f = ox * fx + oz * fz, s = ox * fz - oz * fx;
        if (f > .05 && f < 1.9 && Math.abs(s) < .62) { const k = (1 - f / 1.9) * (1 - Math.abs(s) / .8); face += (s >= 0 ? -1 : 1) * k * 1.25; if (f < .85 && Math.abs(s) < .42) goal *= smooth(.32, .85, f); }
        if (dd < .48) { const k = (.48 - dd) * ease(q === me ? 14 : 7, dt); P.x -= ox / dd * k; P.z -= oz / dd * k; nudged = true; } }
      if (goal < .25 && d > .6) { p.stuck += dt; if (p.stuck > 1.3) { p.stuck = 0; p.blind = 1.6; } } else p.stuck = Math.max(0, p.stuck - dt); }
    const off = wrap(face - b.yaw), quick = b.speed < .4 ? 4.2 : 3; if (d > .12) { const turn = clamp(off * 6, -quick, quick); b.yaw = wrap(b.yaw + turn * dt); b.bank = lerp(b.bank, clamp(-b.speed * turn * .05, -.1, .1), ease(6, dt)); }
    goal *= 1 - .92 * smooth(.6, 1.7, Math.abs(off)); b.speed += clamp(goal - b.speed, -5 * dt, (fast > 1.6 ? 5 : 2.4) * dt);
    if (last && d < .22) { const k = ease(5, dt); P.x += dx * k; P.z += dz * k; b.speed = Math.max(0, b.speed - 3 * dt); } else { const v = b.speed * dt; P.x += Math.sin(b.yaw) * v; P.z += Math.cos(b.yaw) * v; }
    if (nudged && !p.slope) W.pushOut(P, .24, P.y, P.y + 1.7); if (p.slope) P.y += (W.floor(P.x, P.z, P.y + .1) - P.y) * ease(16, dt);
    if (b.speed > .12) moving(p); return d;
  }
  function halt(p, yaw) { const b = p.b; b.speed = Math.max(0, b.speed - 5 * dt); b.bank *= 1 - ease(8, dt); if (b.speed < .12 && (b.pose === 'pull' || b.pose === p.stride)) b.pose = p.calm; if (yaw !== undefined && yaw !== null) { const off = wrap(yaw - b.yaw); b.yaw = wrap(b.yaw + clamp(off * 5, -3, 3) * dt); return Math.abs(off); } return 0; }
  // the next few are little scripts: each frame carries them on by one step
  function* wait(s) { while (s > 0) { yield; s -= dt; } }
  function* until(f, limit = 1e9) { while (!f() && limit > 0) { yield; limit -= dt; } }
  function* face(p, yaw, limit = 1.4) { while (halt(p, yaw) > .06 && limit > 0) { yield; limit -= dt; } }
  const toward = (p, x, z) => Math.atan2(x - p.pos.x, z - p.pos.z);
  function* pose(p, name, s) { p.b.pose = name; yield* wait(s); p.b.pose = p.calm; }
  function* trail(p, pts, { fast = 1, near: r = .45, stop = true } = {}) { for (let i = 0; i < pts.length; i++) { const last = i === pts.length - 1; let t = 0, best = 1e9; for (;;) { const d = steer(p, pts[i][0], pts[i][1], last && stop, fast); if (d < (last ? stop ? .07 : .3 : r)) break; if (d < best - .03) { best = d; t = 0; } else if ((t += dt) > (last ? 1.6 : 4)) { if (d > 1) p.pos.set(pts[i][0], p.pos.y, pts[i][1]); break; } yield; } } }
  let planned = 0;
  function* go(p, x, z, o = {}) { while (planned >= 2) yield; planned++; const pts = route(p.lv, p.pos.x, p.pos.z, x, z); if (!pts) { p.lost = [p.pos.x, p.pos.z, x, z, p.lv]; Flow.lost++; misses.push(p.lost); if (misses.length > 40) misses.shift(); p.pos.x = x; p.pos.z = z; return; } yield* trail(p, pts, o); if (o.yaw !== undefined) yield* face(p, o.yaw); }
  function* sit(p, s, secs, how) { const fx = Math.sin(s.yaw), fz = Math.cos(s.yaw); s.busy = p; p.seat = s; yield* go(p, s.x + fx * .62, s.z + fz * .62); yield* face(p, s.yaw); const b = p.b, y0 = p.pos.y, y1 = s.y ?? y0; b.speed = 0; b.blend = .7; b.pose = how || pick(['sit', 'sitPhone', 'sitPhone', 'sitTalk', 'sit']); b.seat = s.h ?? .46; const x0 = p.pos.x, z0 = p.pos.z; for (let t = 0; t < 1; t = Math.min(1, t + dt / .7)) { p.pos.set(lerp(x0, s.x, t), lerp(y0, y1, t), lerp(z0, s.z, t)); yield; } b.yaw = s.yaw; b.blend = .32; yield* typeof secs === 'function' ? until(secs) : wait(secs); yield* rise(p); }
  function* rise(p) { const s = p.seat, b = p.b; if (!s) return; b.blend = .7; b.pose = 'stand'; const x0 = p.pos.x, z0 = p.pos.z; for (let t = 0; t < 1; t = Math.min(1, t + dt / .7)) { p.pos.x = lerp(x0, s.x + Math.sin(s.yaw) * .62, t); p.pos.z = lerp(z0, s.z + Math.cos(s.yaw) * .62, t); yield; } b.blend = .32; s.busy = null; p.seat = null; }
  // put someone straight into a seat
  function seated(p, s, how) { s.busy = p; p.seat = s; p.pos.set(s.x, s.y ?? p.pos.y, s.z); p.b.yaw = s.yaw; p.b.seat = s.h ?? .46; p.b.pose = how || pick(['sit', 'sitPhone', 'sitPhone', 'sitTalk']); }
  // escalators run along z: top landing at z0, bottom at z1
  function* ride(p, w, down) { const x = down ? w.down : w.up, a = down ? w.z0 - .9 : w.z1 + .9, end = down ? w.z1 + .5 : w.z0 - .5, sgn = down ? 1 : -1; yield* go(p, x + rand(-.1, .1), a); yield* face(p, down ? 0 : PI); p.slope = true; yield* until(() => !near.some(q => q !== p && !q.gone && Math.abs(q.pos.x - x) < .5 && (q.pos.z - p.pos.z) * sgn > 0 && (q.pos.z - p.pos.z) * sgn < 1.3), 6); const b = p.b, stop = down ? w.z0 + .1 : w.z1 - .1;
    while ((stop - p.pos.z) * sgn > 0) { steer(p, x, p.pos.z + sgn * 2, false, .8); yield; } while ((end - p.pos.z) * sgn > 0) { halt(p, down ? 0 : PI); const v = Math.max(Interior.SPEED, b.speed); p.pos.z += sgn * v * dt; p.pos.x += (x - p.pos.x) * ease(3, dt); p.pos.y += (W.floor(p.pos.x, p.pos.z, p.pos.y + .25) - p.pos.y) * ease(14, dt); b.pose = p.calm; yield; }
    p.lv = down ? 0 : 1; p.slope = false; for (let t = 0; t < 1.1; t += dt) { steer(p, x, end + sgn * 3, false); p.pos.y += (W.floor(p.pos.x, p.pos.z, p.pos.y + .25) - p.pos.y) * ease(14, dt); yield; } }

  // ---------- queues ----------
  // points runs from the front to the back; more places are made up behind the last one
  function line(pts, yaw) { const n = pts.length, a = pts[n - 1], b = pts[Math.max(0, n - 2)], ux = a[0] - b[0], uz = a[1] - b[1]; return { q: [], yaw, at: i => i < n ? pts[i] : [a[0] + ux * (i - n + 1), a[1] + uz * (i - n + 1)], get tail() { return this.at(this.q.length); } }; }
  // join the back, shuffle forward, and come out at the front when ready() says so
  function* queue(p, l, ready) {
    for (;;) { const t = l.tail; yield* go(p, t[0], t[1], { stop: false }); const u = l.tail; if (hyp(p.pos.x - u[0], p.pos.z - u[1]) < 1.6) break; }
    l.q.push(p); let slot = l.q.length - 1, idle = rand(1, 5);
    for (;;) {
      const i = l.q.indexOf(p); if (i < 0) return; const t = l.at(slot), d = hyp(t[0] - p.pos.x, t[1] - p.pos.z);
      if (d > (p.b.speed > .1 ? .09 : .3)) steer(p, t[0], t[1], slot === i, .8); else { const h = l.at(Math.max(0, slot - 1)), yaw = slot ? Math.atan2(h[0] - t[0], h[1] - t[1]) : l.yaw; halt(p, yaw); if (slot > i) slot--; else if (i === 0 && ready()) break; if ((idle -= dt) < 0) { idle = rand(4, 11); p.b.pose = p.b.speed < .1 ? pick(['stand', 'stand', 'phone', 'clasp']) : p.b.pose; } }
      yield;
    }
    p.b.pose = p.calm; l.q.shift();
  }

  // ---------- luggage ----------
  const KINDS = [{ w: .37, h: .56, d: .23 }, { w: .47, h: .74, d: .30 }, { w: .30, h: .60, d: .28 }, { w: .34, h: .48, d: .32 }, { w: .42, h: .58, d: .13 }], COLS = [['#1f2f45', '#7b2320', '#2b2d30', '#b99a5a', '#2f5a52', '#8f9498', '#5b3a5e', '#c8683a'], ['#22262b', '#1d3a55', '#8c2a2a', '#3d5b4a', '#70757a', '#a5823f', '#4b3a6a', '#1f6a72'], ['#3a3f33', '#23262b', '#6b3320', '#28425c', '#7d6a45'], ['#a9835a', '#b08d63', '#9b7850'], ['#8f969b']];
  const bags = [], sets = []; let gripSet;
  function shapes(scene) {
    const make = (kind, body, trim, mat) => { const a = body.mesh(mat), b = trim.mesh(mats.rubber), n = 90, S = new T.InstancedMesh(a.geometry, mat, n), G = new T.InstancedMesh(b.geometry, mats.rubber, n); S.setColorAt(0, new T.Color('#fff')); for (const o of [S, G]) { o.count = 0; o.castShadow = o.receiveShadow = true; o.frustumCulled = false; o.instanceMatrix.setUsage(T.DynamicDrawUsage); scene.add(o); } sets[kind] = { S, G, n: 0 }; };
    for (const k of [0, 1]) { const { w, h, d } = KINDS[k], b = new Mesher(), t = new Mesher(), y = .045, H = h - y; b.rbox(0, y, 0, w, H - .01, d, '#ffffff'); for (let i = -3; i <= 3; i++) for (const s of [-1, 1]) b.rbox(i * w * .115, y + .05, s * d * .497, w * .045, H - .11, .014, '#f0f0f0'); t.rbox(0, y - .004, 0, w + .008, H, .022, '#17181a'); t.rbox(0, h - .012, .0, w * .42, .024, .05, '#1c1d1f'); t.rbox(w / 2 + .004, y + H * .42, 0, .018, H * .2, .035, '#1c1d1f'); for (const x of [-1, 1]) for (const z of [-1, 1]) { t.cyl(x * (w / 2 - .035), -.0, z * (d / 2 - .03), .026, .026, .05, '#101112', 10, 0, PI / 2); t.rbox(x * (w / 2 - .035), .03, z * (d / 2 - .03), .05, .035, .05, '#1c1d1f'); } t.rbox(w * .30, h * .55, d / 2 + .008, .05, .10, .008, '#d9d4c6'); make(k, b, t, mats.car); }
    { const { w, h, d } = KINDS[2], b = new Mesher(), t = new Mesher(); b.skin((i, j) => { const u = i / 12, a = j / 20 * 2 * PI, e = Math.pow(Math.max(0, 1 - Math.abs(u * 2 - 1) ** 5), .5) * .98 + .02, q = Math.sign(Math.cos(a)) * Math.abs(Math.cos(a)) ** .75, r = Math.sign(Math.sin(a)) * Math.abs(Math.sin(a)) ** .75; return [q * w / 2 * e, u * h, r * d / 2 * e]; }, 12, 20, '#ffffff', { wrap: true, ref: [0, h / 2, 0] }); for (const y of [.17, .43]) { t.box(0, y - .02, d / 2 - .002, w * .5, .04, .012, '#1a1b1d'); for (const s of [-1, 1]) t.box(s * (w / 2 - .002), y - .02, 0, .012, .04, d * .6, '#1a1b1d'); } t.cyl(0, .3 - .09, d / 2 + .06, .012, .012, .18, '#1a1b1d', 8); for (const y of [.2, .4]) t.box(0, y - .012, d / 2 + .03, .02, .024, .07, '#1a1b1d'); t.box(0, .06, d / 2 - .006, .012, h - .12, .012, '#8d8f92'); make(2, b, t, mats.cloth || mats.rubber); }
    { const { w, h, d } = KINDS[3], b = new Mesher(), t = new Mesher(); b.box(0, 0, 0, w, h, d, '#ffffff'); for (const s of [-1, 1]) t.box(0, .002, s * d / 2, .055, h - .004, .003, '#cbb88f'); t.box(0, h - .001, 0, .055, .003, d, '#cbb88f'); t.box(-w * .2, h * .6, d / 2, .12, .09, .003, '#e8e4d8'); make(3, b, t, mats.rubber); }
    { const { w, h, d } = KINDS[4], b = new Mesher(), t = new Mesher(); b.box(0, 0, -d / 2 + .008, w, h, .016, '#ffffff'); for (const s of [-1, 1]) { b.box(s * (w / 2 - .01), 0, 0, .02, h, d, '#ffffff'); b.box(0, s > 0 ? h - .02 : 0, 0, w, .02, d, '#ffffff'); } t.rbox(.04, .12, -.01, .26, .3, .07, '#2a3340'); t.rbox(-.09, .43, -.02, .1, .07, .05, '#6b3a22'); t.box(.12, .47, -.03, .07, .014, .15, '#111'); make(4, b, t, mats.rubber); }
    // a drawn-out handle, one metre tall before scaling
    const g = new Mesher(); for (const s of [-1, 1]) g.box(s * .085, -.46, 0, .014, .46, .016, '#9a9ea2'); g.rbox(0, -.012, 0, .20, .03, .032, '#17181a'); gripSet = new T.InstancedMesh(g.mesh(mats.satin).geometry, mats.satin, 90); gripSet.frustumCulled = false; gripSet.castShadow = true; scene.add(gripSet);
  }
  function bag(kind = 0, colour) { const g = { kind, ...KINDS[kind], col: new T.Color(colour || pick(COLS[kind])), c: new T.Vector3(0, -50, 0), u: new T.Vector3(0, 1, 0), f: new T.Vector3(0, 0, 1), grip: 0, k: 0, mode: null, on: true }; bags.push(g); return g; }
  const drop = g => { const i = bags.indexOf(g); if (i >= 0) bags.splice(i, 1); g.mode = null; g.dead = true; };
  // upright on its wheels, or lying on its back with its length along yaw
  const stand = (g, x, y, z, yaw) => { g.u.set(0, 1, 0); g.f.set(Math.sin(yaw), 0, Math.cos(yaw)); g.c.set(x, y + g.h / 2, z); g.grip = 0; return g; };
  const lay = (g, x, y, z, yaw, slope = 0) => { const c = Math.cos(slope); g.u.set(Math.sin(yaw) * c, Math.sin(slope), Math.cos(yaw) * c); g.f.set(-Math.sin(yaw) * Math.sin(slope), c, -Math.cos(yaw) * Math.sin(slope)); g.c.set(x, y + g.d / 2 + .008, z); g.grip = 0; return g; };
  const V = new T.Vector3(), V2 = new T.Vector3(), M = new T.Matrix4(), M2 = new T.Matrix4(), UP = new T.Vector3(0, 1, 0), REACH = .46;
  const HOLD = {
    // trailing behind on its wheels, tipped towards the hand that pulls it
    pull(g, p) { const b = p.b, L = g.h + REACH - .03, H = V.copy(b.hand[1]); if (!b.seen) { H.set(p.pos.x - Math.sin(b.yaw) * .21 - Math.cos(b.yaw) * .24, p.pos.y + .8 * b.h, p.pos.z - Math.cos(b.yaw) * .21 + Math.sin(b.yaw) * .24); } const y = p.pos.y, hy = clamp(H.y - y, .3, L - .1), off = Math.sqrt(L * L - hy * hy); if (!g.at) g.at = new T.Vector2(H.x - Math.sin(b.yaw) * off, H.z - Math.cos(b.yaw) * off);
      const go = b.pose === 'pull' ? 1 : 0; g.k += (go - g.k) * ease(go ? 7 : 5, dt); let dx = g.at.x - H.x, dz = g.at.y - H.z, d = hyp(dx, dz) || .01; if (d > 3) { dx = -Math.sin(b.yaw); dz = -Math.cos(b.yaw); d = 1; g.at.set(H.x + dx * off, H.z + dz * off); } else if (g.k > .3 && d > off) { g.at.set(H.x + dx / d * off, H.z + dz / d * off); } else if (d < .36) g.at.set(H.x + dx / d * .36, H.z + dz / d * .36);
      const G = V2.set(g.at.x, y + .0, g.at.y), up = H.sub(G).normalize(); g.u.copy(UP).lerp(up, g.k).normalize(); if (g.k > .02 || !g.turned) { g.f.set(-(dx / d), 0, -(dz / d)); g.turned = true; } g.c.copy(G).addScaledVector(g.u, g.h / 2); g.grip = 1; },
    // held across the body in both arms
    arms(g, p) { const b = p.b, s = Math.sin(b.yaw), c = Math.cos(b.yaw); g.c.copy(b.hand[0]).add(b.hand[1]).multiplyScalar(.5); if (!b.seen) g.c.set(p.pos.x + s * .4, p.pos.y + 1, p.pos.z + c * .4); g.c.x += s * .05; g.c.z += c * .05; g.c.y += g.d * .30; g.u.set(c, 0, -s); g.f.set(s * .2, .98, c * .2); g.grip = 0; },
    // hanging from one hand
    hand(g, p) { const b = p.b, s = Math.sin(b.yaw), c = Math.cos(b.yaw), h = b.hand[1]; g.c.set(h.x, h.y - g.d / 2 - .07, h.z); if (!b.seen) g.c.set(p.pos.x - c * .26, p.pos.y + .6, p.pos.z + s * .26); g.u.set(s, 0, c); g.f.set(0, 1, 0); g.grip = 0; },
    // fixed to something that moves
    on(g, o) { g.c.copy(g.l.c).applyMatrix4(o.matrixWorld); g.u.copy(g.l.u).transformDirection(o.matrixWorld); g.f.copy(g.l.f).transformDirection(o.matrixWorld); }
  };
  // let a bag travel to its new place instead of jumping there
  const glide = (g, secs = .28) => { g.t = 0; g.over = secs; g.was = { c: g.c.clone(), u: g.u.clone(), f: g.f.clone() }; };
  const take = (g, how, p) => { glide(g); g.mode = HOLD[how]; g.by = p; g.at = null; g.turned = false; g.k = 0; return g; };
  // fasten a bag to a moving object at a place given in that object's own terms
  const load = (g, o, x, y, z, yaw) => { glide(g); lay(g, x, y, z, yaw); g.l = { c: g.c.clone(), u: g.u.clone(), f: g.f.clone() }; g.mode = HOLD.on; g.by = o; return g; };
  function luggage(cam) {
    for (const s of sets) s.n = 0; let n = 0; const X = V2, off = 130 * 130;
    for (const g of bags) { if (g.mode) g.mode(g, g.by); if (!g.on || g.c.y < -20 || g.c.distanceToSquared(cam.position) > off) continue; const s = sets[g.kind]; if (s.n >= 90) continue; let c = g.c, u = g.u, f = g.f;
      if (g.was) { g.t += dt / g.over; if (g.t >= 1 || g.was.c.distanceToSquared(c) > 9) g.was = null; else { const k = smooth(0, 1, g.t); c = g.was.c.clone().lerp(c, k); u = g.was.u.clone().lerp(u, k).normalize(); f = g.was.f.clone().lerp(f, k); } }
      X.crossVectors(u, f).normalize(); V.crossVectors(X, u); M.makeBasis(X, u, V).setPosition(c.x - u.x * g.h / 2, c.y - u.y * g.h / 2, c.z - u.z * g.h / 2); s.S.setMatrixAt(s.n, M); s.G.setMatrixAt(s.n, M); s.S.setColorAt(s.n++, g.col); if (g.grip && g.kind < 2 && n < 90) { M2.makeTranslation(0, g.h + REACH - .02, 0); gripSet.setMatrixAt(n++, M.multiply(M2)); } }
    for (const s of sets) { s.S.count = s.G.count = s.n; s.S.visible = s.G.visible = s.n > 0; s.S.instanceMatrix.needsUpdate = s.G.instanceMatrix.needsUpdate = s.S.instanceColor.needsUpdate = true; } gripSet.count = n; gripSet.visible = n > 0; gripSet.instanceMatrix.needsUpdate = true;
  }

  // ---------- each frame ----------
  let near = [];
  function tick(d, player) { dt = d; now += d; planned = 0; me = player; near = player ? [...people, player] : people; for (const p of [...people]) { if (p.script && !p.gone && p.script.next().done) p.script = null; else if (!p.script && !p.gone && p.b.speed) halt(p); } for (let i = people.length - 1; i >= 0; i--) if (people[i].gone) people.splice(i, 1); }
  function make(scene) { shapes(scene); paint(); }
  const misses = []; // the last few walks that found no way through, for testing
  const api = { misses, make, tick, luggage, people, bags, person, gone, route, clear, tax, shun, cell, NX, NZ, X0, Z0, U, open, steer, halt, wait, until, face, toward, pose, trail, go, sit, rise, seated, ride, line, queue, bag, drop, stand, lay, take, load, glide, KINDS, wrap, ease, pick, rand, lost: 0, get dt() { return dt; }, get now() { return now; } };
  return api;
})();
