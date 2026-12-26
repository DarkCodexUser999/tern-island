// Tern Island: how everyone moves, the player included.
// A pose says where the hands, feet, hips, back and head should be, and the joints are worked out from that.
// Walking and running follow measured human joint angles, and a foot on the ground stays where it landed.
const Crowd = (() => {
  const T = THREE, { KIT, B, BONES, ARM, LEG, mats } = People, PI = Math.PI, TAU = PI * 2;
  const clamp = (v, a, b) => v < a ? a : v > b ? b : v, lerp = (a, b, t) => a + (b - a) * t, wrap = a => Math.atan2(Math.sin(a), Math.cos(a));
  const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); }, ease = (r, dt) => 1 - Math.exp(-r * dt);

  // ---------- drawing: one mesh per garment and level of detail, bent by bones kept in a texture ----------
  const MAX = 150, data = new Float32Array(BONES * 12 * MAX), tex = new T.DataTexture(data, BONES * 3, MAX, T.RGBAFormat, T.FloatType), parts = {}, layers = []; Look.uni.bones.value = tex; tex.needsUpdate = true;
  function make(scene, tell) {
    for (const [name, [mat, build, shadow, fine]] of Object.entries(KIT)) parts[name] = [0, 1, 2].map(l => {
      if (fine && l) return null; const g = build(l), A = (n, k) => { const a = new T.InstancedBufferAttribute(new Float32Array(MAX * k), k); a.setUsage(T.DynamicDrawUsage); g.setAttribute(n, a); return a; };
      const L = { who: A('aWho', 4), tint: A('aTint', 3), morph: g.attributes.mA ? A('aMorph', 3) : null, n: 0, g }; g.instanceCount = 0;
      const m = L.mesh = new T.Mesh(g, mats[mat]); m.customDepthMaterial = Look.bentShadow; m.castShadow = !!shadow && l < 2; m.receiveShadow = true; m.frustumCulled = false; m.visible = false; scene.add(m); layers.push(L); return L;
    });
  }

  // ---------- pose: a list of numbers ----------
  // body lean, hips (place and turn), chest turn, head turn, each foot (place, pitch, turn, toes, knee out), each hand (place, elbow direction, twist, bend, grip)
  const LEANS = 0, PX = 1, PY = 2, PZ = 3, PT = 4, PA = 5, PR = 6, BT = 7, BA = 8, BR = 9, HT = 10, HA = 11, HR = 12, FL = 13, FR = 20, AL = 27, AR = 36, NV = 45, SOLE = .08, HIP = .945;
  const foot = (q, o, x, y, z, p = 0, a = 0, toe = 0, out = 0) => { q[o] = x; q[o + 1] = y; q[o + 2] = z; q[o + 3] = p; q[o + 4] = a; q[o + 5] = toe; q[o + 6] = out; };
  const reach = (q, o, x, y, z, tw = 0, grip = .35, bend = 0, px, py, pz) => { const s = o === AL ? 1 : -1; q[o] = x; q[o + 1] = y; q[o + 2] = z; q[o + 3] = px ?? s * .38; q[o + 4] = py ?? -.55; q[o + 5] = pz ?? -.75; q[o + 6] = tw; q[o + 7] = bend; q[o + 8] = grip; };

  // ---------- skeleton ----------
  const M4 = () => new T.Matrix4(), E = new T.Euler(0, 0, 0, 'YXZ'), Q = new T.Quaternion(), V = new T.Vector3(), S = new T.Vector3(), tmp = M4(), tm2 = M4(), root = M4(), P = M4(), Sp = M4(), C = M4(), N = M4(), H = M4(), F1 = M4(), F2 = M4(), F3 = M4();
  const turn = (m, x, y, z) => m.makeRotationFromEuler(E.set(x, y, z, 'YXZ')), at = (m, x, y, z) => V.set(x, y, z).applyMatrix4(m), hang = (m, from, x, y, z) => { const p = at(from, x, y, z); return m.setPosition(p.x, p.y, p.z); };
  function frame(m, xx, xy, xz, yx, yy, yz, x, y, z, twist) {
    let zx = xy * yz - xz * yy, zy = xz * yx - xx * yz, zz = xx * yy - xy * yx;
    if (twist) { const c = Math.cos(twist), s = Math.sin(twist), ax = xx * c + zx * s, ay = xy * c + zy * s, az = xz * c + zz * s; zx = zx * c - xx * s; zy = zy * c - xy * s; zz = zz * c - xz * s; xx = ax; xy = ay; xz = az; }
    return m.set(xx, yx, zx, x, xy, yy, zy, y, xz, yz, zz, z, 0, 0, 0, 1);
  }
  // resting place of every bone, undone before the pose is applied
  const REST = [...Array(BONES)].map(M4); { const T0 = (i, x, y, z) => REST[i].makeTranslation(-x, -y, -z); T0(B.pelvis, 0, .97, 0); T0(B.spine, 0, 1.08, -.01); T0(B.chest, 0, 1.25, -.015); T0(B.neck, 0, 1.51, -.025); T0(B.head, 0, 1.635, -.012);
    for (const i of [0, 1]) { const s = i ? -1 : 1, a = (b, u) => frame(REST[b + i], ARM.c, s * ARM.s, 0, -s * ARM.s, ARM.c, 0, s * (ARM.x + u * ARM.s), ARM.y - u * ARM.c, ARM.z, 0).invert(), l = (b, u) => frame(REST[b + i], LEG.c, s * LEG.s, 0, -s * LEG.s, LEG.c, 0, s * (LEG.x + u * LEG.s), LEG.y - u * LEG.c, 0, 0).invert(), ax = s * (LEG.x + (LEG.up + LEG.lo) * LEG.s), ay = LEG.y - (LEG.up + LEG.lo) * LEG.c;
      T0(B.clav + i, s * .02, 1.47, .01); a(B.upper, 0); a(B.fore, ARM.up); a(B.hand, ARM.up + ARM.lo); a(B.curl, ARM.up + ARM.lo + .095); l(B.thigh, 0); l(B.shin, LEG.up); T0(B.foot + i, ax, ay, 0); T0(B.toe + i, ax, ay - .055, .125); } }
  const soft = (d, L, at) => { const a = L * at, k = L * .9995 - a; return d < a ? d : a + k * (1 - Math.exp((a - d) / k)); };
  // bends a two-part limb so that its end meets a point; side is the hinge direction for arms (1) or legs (-1)
  function limb(ax, ay, az, tx, ty, tz, la, lb, px, py, pz, side, A, D, twist) {
    let dx = tx - ax, dy = ty - ay, dz = tz - az; const d = Math.hypot(dx, dy, dz) || 1e-6, L = Math.max(Math.abs(la - lb) + .07, soft(d, la + lb, side < 0 ? .994 : .965)); dx /= d; dy /= d; dz /= d; tx = ax + dx * L; ty = ay + dy * L; tz = az + dz * L;
    const k = px * dx + py * dy + pz * dz; let wx = px - dx * k, wy = py - dy * k, wz = pz - dz * k; const wl = Math.hypot(wx, wy, wz) || 1; wx /= wl; wy /= wl; wz /= wl;
    const pr = (la * la - lb * lb + L * L) / (2 * L), h = Math.sqrt(Math.max(0, la * la - pr * pr)), ex = ax + dx * pr + wx * h, ey = ay + dy * pr + wy * h, ez = az + dz * pr + wz * h, X = side * (dy * wz - dz * wy), Y = side * (dz * wx - dx * wz), Z = side * (dx * wy - dy * wx);
    frame(A, X, Y, Z, (ax - ex) / la, (ay - ey) / la, (az - ez) / la, ax, ay, az, 0); frame(D, X, Y, Z, (ex - tx) / lb, (ey - ty) / lb, (ez - tz) / lb, ex, ey, ez, twist);
  }
  function trunk(v) {
    turn(P, v[PT], v[PA], v[PR]).setPosition(v[PX], .97 + v[PY], v[PZ]); hang(turn(Sp, (v[PT] + v[BT]) / 2, (v[PA] + v[BA]) / 2, (v[PR] + v[BR]) / 2), P, 0, .11, -.01); hang(turn(C, v[BT], v[BA], v[BR]), Sp, 0, .17, -.005);
    hang(turn(N, lerp(v[BT], v[HT], .5), lerp(v[BA], v[HA], .5), lerp(v[BR], v[HR], .5)), C, 0, .26, -.01); hang(turn(H, v[HT], v[HA], v[HR]), N, 0, .125, .013);
  }
  // shoulder blade lifts and slides with the arm; returns where the arm hangs from
  function shoulder(out, b, s, lift, slide) { out.multiplyMatrices(C, turn(tmp, 0, -s * slide, s * lift).setPosition(s * .02, .22, .025)); return at(out, s * (b.sx - .02), -.058, -.035); }
  const HAND = ARM.lo + .075;
  function solve(b, slot) {
    const v = b.v, h = b.h, o0 = slot * BONES * 12, write = (i, m) => { tm2.multiplyMatrices(root, m).multiply(REST[i]); const e = tm2.elements, o = o0 + i * 12; for (let r = 0; r < 3; r++) for (let c = 0; c < 4; c++) data[o + r * 4 + c] = e[c * 4 + r]; };
    root.compose(b.pos, Q.setFromEuler(E.set(v[LEANS] + b.lean, b.yaw, b.bank, 'YXZ')), S.set(h, h, h)); trunk(v); write(B.pelvis, P); write(B.spine, Sp); write(B.chest, C); write(B.neck, N); write(B.head, H); b.gaze.set(0, .06, .1).applyMatrix4(H).applyMatrix4(root);
    for (const i of [0, 1]) {
      const s = i ? -1 : 1, f = i ? FR : FL, J = at(P, s * .09, -.025, 0), a = v[f + 4]; limb(J.x, J.y, J.z, v[f], v[f + 1], v[f + 2], LEG.up, LEG.lo, Math.sin(a) + s * (.06 + v[f + 6]), .2, Math.cos(a), -1, F1, F2, 0); write(B.thigh + i, F1); write(B.shin + i, F2);
      const e = F2.elements, ax = e[12] - e[4] * LEG.lo, ay = e[13] - e[5] * LEG.lo, az = e[14] - e[6] * LEG.lo; turn(F1, v[f + 3], a, 0).setPosition(ax, ay, az); write(B.foot + i, F1); hang(turn(F2, v[f + 5], a, 0), F1, 0, -.055, .125); write(B.toe + i, F2);
      const w = i ? AR : AL; tm2.copy(C).invert(); const g = at(tm2, v[w], v[w + 1], v[w + 2]), up = smooth(-.12, .42, g.y - .19), fw = smooth(.2, .6, g.z) * (1 - up * .5), K = shoulder(F3, b, s, up * .5 + (b.shrug || 0), fw * .34 - smooth(-.1, -.45, g.z) * .25); const kx = K.x, ky = K.y, kz = K.z; write(B.clav + i, F3);
      limb(kx, ky, kz, v[w], v[w + 1], v[w + 2], ARM.up, HAND, v[w + 3], v[w + 4], v[w + 5], 1, F1, F2, v[w + 6] * s * .5); write(B.upper + i, F1); write(B.fore + i, F2);
      turn(tmp, v[w + 7], v[w + 6] * s * .5, 0).setPosition(0, -ARM.lo, 0); F3.multiplyMatrices(F2, tmp); write(B.hand + i, F3); b.hand[i].set(0, -.075, .005).applyMatrix4(F3).applyMatrix4(root); b.grip[i].multiplyMatrices(root, F3); tmp.makeRotationZ(-s * v[w + 8]).setPosition(0, -.095, 0); F3.multiply(tmp); write(B.curl + i, F3);
    }
  }

  // ---------- walking and running ----------
  const SPEED = [.3, .8, 1.4, 1.9, 2.6, 3.2, 4, 5, 6.2, 7.6], tab = (...a) => v => { if (v <= SPEED[0]) return a[0]; let i = 0; while (i < 8 && SPEED[i + 1] < v) i++; return lerp(a[i], a[i + 1], clamp((v - SPEED[i]) / (SPEED[i + 1] - SPEED[i]), 0, 1)); };
  const STRIDE = tab(.58, 1.0, 1.40, 1.64, 1.95, 2.24, 2.64, 3.14, 3.68, 4.2), DUTY = tab(.69, .65, .62, .60, .39, .33, .30, .262, .228, .205), FRONT = tab(.47, .45, .425, .42, .34, .315, .31, .32, .335, .35);
  // thigh and knee angles through the swing, from toe-off to landing, for walking, jogging and sprinting
  const SW = [[[-12, -4, 6, 15, 21, 24, 25.5, 25, 23.5], [42, 56, 62, 58, 46, 30, 14, 6, 5]], [[-22, -15, -3, 12, 26, 36, 40, 36, 27], [24, 52, 80, 95, 94, 76, 48, 24, 17]], [[-29, -23, -6, 20, 44, 58, 60, 50, 35], [24, 58, 98, 122, 124, 102, 64, 32, 24]]].map(g => g.map(a => { const R = a.map((v, i) => [i / 8, v * PI / 180]); return Float32Array.from({ length: 65 }, (_, i) => Models.curve(R, i / 64)[0]); }));
  const pickOff = (g, k, u) => { const f = clamp(u, 0, 1) * 64, i = Math.min(63, f | 0), a = SW[g][k]; return a[i] + (a[i + 1] - a[i]) * (f - i); };
  const plant = p => p < 0 ? [-.06 + SOLE * Math.sin(p) + .06 * Math.cos(p), SOLE * Math.cos(p) - .06 * Math.sin(p)] : [.12 + SOLE * Math.sin(p) - .12 * Math.cos(p), SOLE * Math.cos(p) + .12 * Math.sin(p)];
  const toWorld = (b, L, x, z) => { const s = Math.sin(b.yaw), c = Math.cos(b.yaw); L.wx = b.pos.x + (x * c + z * s) * b.h; L.wz = b.pos.z + (z * c - x * s) * b.h; }, lx = (b, L) => ((L.wx - b.pos.x) * Math.cos(b.yaw) - (L.wz - b.pos.z) * Math.sin(b.yaw)) / b.h, lz = (b, L) => ((L.wx - b.pos.x) * Math.sin(b.yaw) + (L.wz - b.pos.z) * Math.cos(b.yaw)) / b.h;
  const advance = (b, dt) => b.phase = (b.phase + b.speed * dt / (STRIDE(b.speed) * b.h)) % 1;
  function gait(q, b) {
    const v = b.speed / b.h, run = smooth(1.95, 2.7, v), fast = smooth(3.6, 7.4, v), small = lerp(.42, 1, smooth(.15, 1.25, v)), ph = b.phase, D = DUTY(v), travel = STRIDE(v) * D, c0 = travel * FRONT(v), c1 = c0 - travel, push = lerp(lerp(.55, .98, small), lerp(1.12, 1.24, fast), run), strike = lerp(-.34 * small, lerp(-.12, .06, fast), run), wide = lerp(.088, lerp(.06, .045, fast), run), cos = Math.cos, w = TAU;
    const swing = (u, k) => lerp(pickOff(0, k, u) * (k ? lerp(.55, 1, small) : small), lerp(pickOff(1, k, u), pickOff(2, k, u), fast), run);
    // hips first: rising over a planted leg when walking, sinking into it when running
    const bob = Math.min(1, v / 1.3); let py = lerp(-.004 - .024 * bob + .024 * bob * cos(2 * (ph - .31) * w), -.040 - .032 * cos(2 * (ph - D / 2) * w) * lerp(1, .85, fast), run), limit = 9;
    const legs = [];
    for (const i of [0, 1]) {
      const L = b.leg[i], s = i ? -1 : 1, p = (ph + i * .5) % 1; let x = s * wide, y, z, a, toe, yaw = s * lerp(.09, .03, run);
      if (p < D) {
        const u = p / D; let c = lerp(c0, c1, u); if (!L.on) { L.on = true; b.hits++; toWorld(b, L, x, c); L.wa = b.yaw + yaw; }
        const ex = lx(b, L) - x, ez = lz(b, L) - c, e = Math.hypot(ex, ez), give = e > .15 ? .15 / e : 1; x += ex * give; c += ez * give; if (give < 1) toWorld(b, L, x, c); yaw = clamp(wrap(L.wa - b.yaw), -.8, .8);
        a = strike * (1 - smooth(0, lerp(.2, .14, run), u)) + push * smooth(lerp(.50, .40, run), 1, u) ** 1.25; { const [o, h] = plant(a); y = h; z = c + o * Math.cos(yaw); x += o * Math.sin(yaw); } toe = a < 0 ? a : 0; L.x = x; L.y = y; L.z = z; L.a = a; L.yaw = yaw; L.toe = toe;
        const reachy = y + Math.sqrt(Math.max(.2, .7415 - z * z)) - HIP; limit = Math.min(limit, reachy); legs.push([x, y, z, a, yaw, toe, 0]);
      } else {
        if (L.on) { L.on = false; L.sx = L.x; L.sy = L.y; L.sz = L.z; L.sa = L.a; L.syaw = L.yaw; }
        const u = (p - D) / (1 - D); legs.push([x, 0, 0, 0, yaw, 0, 1, u]);
        // about to land: the hips must already be low enough for this leg to reach
        if (u > .7) { const [o, yy] = plant(strike), zz = c0 + o; limit = Math.min(limit, yy + Math.sqrt(.7415 - zz * zz) - HIP + (1 - u) * .22); }
      }
    }
    const k = .03, d = Math.max(k - Math.abs(py - limit), 0) / k; py = Math.min(py, limit) - d * d * k * .25;
    legs.forEach((g, i) => { if (!g[6]) return; const L = b.leg[i], u = g[7], fk = t => { const th = swing(t, 0), kn = swing(t, 1); return [LEG.up * Math.sin(th) + LEG.lo * Math.sin(th - kn), HIP + py - LEG.up * cos(th) - LEG.lo * cos(th - kn), kn - th]; }, A = fk(0), Z = fk(1), [eo, ey] = plant(strike), ez = c0 + eo, [z, y, a] = fk(u), w1 = u * u * (3 - 2 * u), w0 = 1 - w1, q0 = (1 - u) ** 2;
      const pitch = a + (L.sa - A[2]) * q0 + (strike - Z[2]) * u * u; g[0] = lerp(L.sx, g[0], smooth(0, .8, u)); g[1] = Math.max(SOLE * cos(pitch) + .12 * Math.max(0, Math.sin(pitch)) + .012 * Math.sin(u * PI), y + (L.sy - A[1]) * w0 + (ey - Z[1]) * w1); g[2] = z + (L.sz - A[0]) * w0 + (ez - Z[0]) * w1; g[3] = pitch; g[4] = lerp(L.syaw, g[4], smooth(.1, .8, u)); g[5] = lerp(Math.min(0, pitch), pitch * .9, smooth(0, .22, u)); g[6] = 0;
      L.x = g[0]; L.y = g[1]; L.z = g[2]; L.a = pitch; L.yaw = g[4]; });
    q[LEANS] = 0; q[PX] = lerp(.021 * bob * cos((ph - .31) * w), .010 * cos((ph - D / 2) * w), run); q[PY] = py; q[PZ] = 0; q[PT] = lerp(.03, lerp(.12, .17, fast), run); q[PA] = -cos((ph - .02) * w) * lerp(.10 * small, lerp(.13, .20, fast), run); q[PR] = lerp(.05 * small * cos((ph - .19) * w), .065 * cos((ph - D / 2) * w), run);
    q[BT] = lerp(.025 + .02 * bob, lerp(.11, .21, fast), run) + .014 * cos(2 * (ph - .05) * w) * bob; q[BA] = cos((ph - .03) * w) * lerp(.10 * small, lerp(.20, .29, fast), run); q[BR] = -q[PR] * .55; q[HT] = lerp(.02, .05, run) + .008 * cos(2 * ph * w); q[HA] = -q[BA] * .08; q[HR] = -q[PR] * .1;
    legs.forEach((g, i) => foot(q, i ? FR : FL, ...g)); arms(q, b, v, run, fast, small);
  }
  // arms swing from the shoulder, each against its own leg, with the elbow opening behind and closing in front
  function arms(q, b, v, run, fast, small) {
    trunk(q); for (const i of [0, 1]) {
      const s = i ? -1 : 1, c = -s * Math.cos((b.phase - .035) * TAU), amp = lerp(.10 + .30 * smooth(.2, 1.9, v), lerp(.56, .92, fast), run), f = lerp(-.02, lerp(-.24, -.14, fast), run) + amp * c, e = lerp(.20 + .16 * small + .20 * Math.max(0, c) * small + .05 * c, lerp(1.62 + .20 * c, 1.58 + .42 * c, fast), run), ab = lerp(.10, .17 - .05 * c, run), ro = lerp(.12, .30 + .16 * c, run);
      const dx = s * Math.sin(ab), dy = -Math.cos(ab) * Math.cos(f), dz = Math.cos(ab) * Math.sin(f); let mx = -s * Math.sin(ro), my = Math.cos(ro) * Math.sin(f), mz = Math.cos(ro) * Math.cos(f); const k = mx * dx + my * dy + mz * dz; mx -= dx * k; my -= dy * k; mz -= dz * k; const l = Math.hypot(mx, my, mz); mx /= l; my /= l; mz /= l;
      const J = shoulder(F3, b, s, .04 * run, c * .10); const jx = J.x, jy = J.y, jz = J.z, ce = Math.cos(e), se = Math.sin(e), D = (x, y, z) => { const m = C.elements; return [m[0] * x + m[4] * y + m[8] * z, m[1] * x + m[5] * y + m[9] * z, m[2] * x + m[6] * y + m[10] * z]; }, U = D(dx, dy, dz), G = D(dx * ce + mx * se, dy * ce + my * se, dz * ce + mz * se);
      const ex = U[0] * ARM.up, ey = U[1] * ARM.up, ez = U[2] * ARM.up, hx = ex + G[0] * HAND, hy = ey + G[1] * HAND, hz = ez + G[2] * HAND; reach(q, i ? AR : AL, jx + hx, jy + hy, jz + hz, lerp(.10, .05, run), lerp(.72, 1.12, run), lerp(.10, 0, run), ex - hx / 2, ey - hy / 2, ez - hz / 2);
    }
  }

  // ---------- standing ----------
  const still = (q, b, t) => { q.fill(0); q[PY] = -.0015; foot(q, FL, .1, SOLE, .02, 0, .16); foot(q, FR, -.1, SOLE, 0, 0, -.16); rest(q, b, t); };
  const rest = (q, b, t) => { reach(q, AL, b.sx + .046, .835, .045 + Math.sin(t * .8 + b.seed) * .005, .12, .66, .06, .20, -.5, -.85); reach(q, AR, -b.sx - .046, .835, .04 + Math.sin(t * .7 + b.seed) * .005, .12, .66, .06, -.20, -.5, -.85); };
  function stand(q, b, t, dt) {
    const s = b.seed, sway = Math.sin(t * .33 + s) * .6 + Math.sin(t * .19 + s * 2) * .4, side = Math.tanh(sway * 3), br = Math.sin(t * 1.45 + s); q.fill(0); rest(q, b, t);
    q[PX] = side * .030; q[PY] = -.0015 - Math.abs(side) * .0058; q[PR] = -side * .060; q[PA] = side * .07; q[BR] = side * .040; q[BA] = -side * .03; q[BT] = .012 + br * .007; q[HR] = side * .02; q[HA] = (Math.sin(t * .23 + s * 3) * .6 + Math.sin(t * .41 + s) * .4) ** 3 * .75; q[HT] = Math.sin(t * .37 + s) * .05 + .02; b.shrug = br * .012;
    // feet stay put and step round one at a time when the body turns or stops over them
    for (const i of [0, 1]) {
      const L = b.leg[i], o = b.leg[1 - i], d = i ? -1 : 1, hx = d * .098, hz = d * .015 + .005, ha = d * (.17 + (s % 1) * .1);
      if (!L.on && !L.step) { L.step = .001; L.sx = L.x; L.sy = L.y; L.sz = L.z; L.sa = L.a; L.syaw = L.yaw || 0; }
      if (L.step) { L.step = Math.min(1, L.step + dt / .30); const u = L.step, e = smooth(0, 1, u); L.x = lerp(L.sx, hx, e); L.z = lerp(L.sz, hz, e); L.y = lerp(L.sy, SOLE, e) + Math.sin(PI * u) * .055; L.a = lerp(L.sa, 0, e) + Math.sin(PI * Math.min(1, u * 1.4)) * .22; L.yaw = lerp(L.syaw, ha, e); if (u >= 1) { L.step = 0; L.on = true; L.a = 0; L.y = SOLE; toWorld(b, L, hx, hz); L.wa = b.yaw + ha; } }
      else { L.x = lx(b, L); L.z = lz(b, L); L.yaw = wrap(L.wa - b.yaw); L.y = SOLE; L.a = 0; if (!o.step && (Math.hypot(L.x - hx, L.z - hz) > .085 || Math.abs(wrap(L.yaw - ha)) > .42)) { L.step = .001; L.sx = L.x; L.sy = SOLE; L.sz = L.z; L.sa = 0; L.syaw = L.yaw; } }
      const far = Math.hypot(L.x - hx, L.z - hz); if (far > .5) { L.x = hx; L.z = hz; L.on = true; L.step = 0; toWorld(b, L, hx, hz); L.wa = b.yaw + ha; } q[PY] -= Math.min(.05, far * far * .5); foot(q, i ? FR : FL, L.x, L.y, L.z, L.a, clamp(L.yaw, -1, 1), 0, i ? Math.max(0, side) * .05 : Math.max(0, -side) * .05);
    }
    // now and then: check a watch, rub the neck, tug a sleeve
    if (b.idle !== false) { const k = t / 12 + s, n = Math.floor(k), f = k - n, r = Math.abs(Math.sin(n * 91.7 + s * 13)), e = smooth(.30, .36, f) * smooth(.58, .50, f); if (r < .42 && e > 0) { const to = (o, x, y, z, tw, g, px, py, pz) => { const a = [x, y, z, px, py, pz, tw, 0, g]; for (let j = 0; j < 9; j++) q[o + j] = lerp(q[o + j], a[j], e); }; if (r < .15) { to(AL, .06, 1.16, .30, 1.2, .5, .5, -.7, -.1); q[HT] = lerp(q[HT], .5, e); q[HA] = lerp(q[HA], .1, e); } else if (r < .28) { to(AR, -.05, 1.55, -.09, -.6, .5, -.8, .1, .1); q[HR] = lerp(q[HR], .14, e); q[HT] = lerp(q[HT], .14, e); } else { to(AL, .02, .98, .26, .9, .6, .6, -.5, -.3); to(AR, -.06, 1.02, .27, .7, .7, -.6, -.5, -.3); q[HT] = lerp(q[HT], .28, e); } } }
  }
  const seated = (q, b, t) => { still(q, b, t); const h = b.seat ?? .46; q[PX] = 0; q[PY] = h + .115 - .97; q[PZ] = -.02; q[PT] = -.12; q[PR] = q[PA] = q[BR] = 0; q[BT] = .05 + Math.sin(t * 1.4 + b.seed) * .006; q[HT] = .04; q[HA] = Math.sin(t * .27 + b.seed * 2) ** 3 * .6; foot(q, FL, .12, SOLE, .43 + (b.seed % 1) * .08, 0, .12, 0, .1); foot(q, FR, -.12, SOLE, .40 - (b.seed % 1) * .06, 0, -.12, 0, .1); reach(q, AL, .13, h + .20, .31, 1.4, .3); reach(q, AR, -.13, h + .20, .29, 1.4, .3); };
  const talk = (q, t, s, k = 1) => { const a = smooth(-.1, .7, Math.sin(t * .8 + s)) * k, m = [-.19, 1.13 + Math.sin(t * 4.3 + s) * .035, .33 + Math.sin(t * 3.1) * .03]; for (let j = 0; j < 3; j++) q[AR + j] = lerp(q[AR + j], m[j], a); q[AR + 6] = lerp(q[AR + 6], .5, a); q[AR + 8] = lerp(q[AR + 8], .2, a); q[HT] += Math.sin(t * 2.3 + s) * .03 * k; q[HR] += Math.sin(t * 1.1 + s) * .05 * k; };
  const both = (q, x, y, z, tw, g, px, py, pz) => { reach(q, AL, x, y, z, tw, g, 0, px, py, pz); reach(q, AR, -x, y, z, tw, g, 0, px === undefined ? px : -px, py, pz); }, wide = (q, x = .15, z = 0) => { foot(q, FL, x, SOLE, z, 0, .18); foot(q, FR, -x, SOLE, -z, 0, -.18); }, WAND = ['wand', 'wandLight'];
  const marshal = (q, o, a) => reach(q, o, (o === AL ? 1 : -1) * lerp(.50, .27, a), lerp(1.46, 1.92, a), lerp(.26, .10, a), .2, 1.3, .35, (o === AL ? 1 : -1) * .8, -.5, .1);
  // legs: seated and so on, or left out to stand and walk as usual. arms: laid over whatever the legs are doing.
  const POSE = {
    stand: {}, talk: { arms: (q, b, t) => talk(q, t, b.seed) }, sit: { legs: seated }, sitTalk: { legs: seated, arms: (q, b, t) => talk(q, t, b.seed) },
    sitPhone: { legs: seated, arms: (q, b, t) => { reach(q, AR, -.07, (b.seat ?? .46) + .55, .32 + Math.sin(t * .6) * .006, .75, .8); q[HT] = .46; q[HA] = -.06; q[BT] = .16; }, tools: ['phone', 'screen'] },
    sitCup: { legs: seated, arms: (q, b, t) => { const a = smooth(.75, .95, Math.sin(t * .35 + b.seed)); reach(q, AR, lerp(-.14, -.045, a), lerp(.82, 1.17, a), lerp(.40, .20, a), .1, .9); q[HT] = -a * .1; }, tools: ['cup'] },
    sitWatch: { legs: seated, arms: (q, b, t) => { reach(q, AL, .14, .82 + Math.sin(t * 9) * .003, .43, 1.45, .3); reach(q, AR, -.14, .82 + Math.sin(t * 7 + 1) * .003, .43, 1.45, .3); q[BT] = .10; q[HT] = .10; q[HA] = Math.sin(t * .5 + b.seed) * .3; } },
    drive: { legs: (q, b, t) => { seated(q, b, t); foot(q, FL, .11, SOLE + .02, .52, -.3); foot(q, FR, -.11, SOLE + .02, .52, -.3); }, arms: (q, b) => { const a = (b.steer || 0) * .5, y = (b.seat ?? .46) + .50; reach(q, AL, .15 * Math.cos(a), y - .15 * Math.sin(a), .43, .3, 1.1); reach(q, AR, -.15 * Math.cos(a), y + .15 * Math.sin(a), .43, .3, 1.1); q[HA] = -(b.steer || 0) * .5; } },
    phone: { arms: (q, b, t) => { reach(q, AR, -.075, 1.24, .30 + Math.sin(t * .8 + b.seed) * .006, .8, .8); q[HT] = .42; q[HA] = -.08; }, tools: ['phone', 'screen'] },
    call: { arms: (q, b, t) => { reach(q, AR, -.115, 1.62, .04, -.3, .7, 0, -.9, -.5, .2); q[HR] = -.06; talk(q, t, b.seed, 0); q[HA] += Math.sin(t * .5 + b.seed) * .3; }, tools: ['phone'] },
    type: { arms: (q, b, t) => { const j = Math.sin(t * .6 + b.seed) > -.5 ? 1 : 0; reach(q, AL, .10, 1.095 + Math.max(0, Math.sin(t * 13)) * .010 * j, .39, 1.45, .4); reach(q, AR, -.10, 1.095 + Math.max(0, Math.sin(t * 11 + 2)) * .010 * j, .39, 1.45, .4); q[HT] = .30; q[HA] = .16 * Math.sin(t * .4 + b.seed); } },
    offer: { arms: q => { reach(q, AR, -.08, 1.16, .54, .9, .7); q[BT] = .10; q[HT] = .12; }, tools: ['ticket'] }, show: { arms: q => { reach(q, AR, -.12, 1.18, .46, .7, .7); q[HT] = .14; }, tools: ['ticket'] },
    clasp: { arms: q => { reach(q, AL, .035, .965, .20, .9, .5); reach(q, AR, -.035, .97, .215, .9, .5); } }, fold: { arms: q => { reach(q, AL, -.10, 1.20, .215, .3, .5, 0, .7, -.6, .2); reach(q, AR, .10, 1.175, .23, .3, .5, 0, -.7, -.6, .2); } },
    belt: { arms: (q, b) => { reach(q, AL, b.sx + .02, 1.03, .11, .3, 1); } }, behind: { arms: q => { reach(q, AL, .04, .96, -.18, -.6, .6, 0, .9, -.2, -.3); reach(q, AR, -.04, .965, -.185, -.6, .6, 0, -.9, -.2, -.3); } },
    radio: { arms: q => { reach(q, AR, -.10, 1.53, .16, .2, 1); q[HA] = -.12; q[HT] = .05; }, tools: ['radio'] }, spread: { arms: q => { both(q, .78, 1.40, .03, 1.5, .1); wide(q, .2, .01); } },
    search: { arms: (q, b, t) => { const a = t * 1.7; reach(q, AR, -.05 + Math.sin(a) * .30, 1.14 + Math.sin(a * .53) * .34, .54, 0, 1.1); reach(q, AL, .2, 1.07, .24, .6); q[BT] = .16 - Math.sin(a * .53) * .12; q[BA] = Math.sin(a) * .16; q[HT] = .14 - Math.sin(a * .53) * .2; }, tools: ['paddle'] },
    pull: { arms: (q, b) => { reach(q, AR, -b.sx - .07, .80, -.21, .1, 1.2); } }, hold: { arms: q => { both(q, .20, 1.02, .36, .6, .8); q[BT] = -.03; } },
    lift: { legs: q => { q.fill(0); q[PY] = -.20; q[PZ] = -.12; q[PT] = .45; q[BT] = .72; q[HT] = .30; both(q, .20, .58, .44, .6, .9); wide(q, .14, .07); } }, place: { legs: q => { q.fill(0); q[PY] = -.06; q[PT] = .14; q[BT] = .30; q[HT] = .25; both(q, .20, .92, .60, .6, .8); wide(q, .14, .07); } },
    kneel: { legs: (q, b, t) => { still(q, b, t); q[PY] = -.44; q[PZ] = -.04; q[PT] = .15; q[BT] = .45; q[HT] = .40; foot(q, FL, .12, SOLE, .24, 0, .1); foot(q, FR, -.12, .16, -.38, 1.1, 0, .1); reach(q, AL, .12, .42, .44, .8, .6); reach(q, AR, -.12, .40, .46, .8, .6); } },
    push: { arms: q => { both(q, .2, 1.04, .45, .8, .7); q[BT] = .16; } }, wave: { arms: (q, b, t) => { reach(q, AR, -.36 + Math.sin(t * 7) * .09, 1.80, .10, -.3, .1, 0, -.8, -.6, 0); q[HT] = -.04; } }, point: { arms: q => { reach(q, AR, -.42, 1.34, .50, .6, .3); } },
    guide: { arms: (q, b, t) => { const a = Math.sin(t * 2.2) * .5 + .5; reach(q, AR, lerp(-.52, -.18, a), lerp(1.25, 1.33, a), lerp(.36, .38, a), .8, .1); } }, thumb: { arms: q => { reach(q, AR, -.24, 1.48, .44, 0, 1.4); } }, salute: { arms: q => { reach(q, AR, -.125, 1.70, .12, 1.3, .05, 0, -.8, -.3, .1); } },
    hose: { arms: q => { reach(q, AL, .10, 1.0, .34, .9, 1); reach(q, AR, -.12, .94, .19, .9, 1); } }, reachUp: { arms: q => { both(q, .12, 1.99, .20, 0, .8, .7, -.4, .3); q[HT] = -.45; q[BT] = -.06; } }, namaste: { arms: q => { reach(q, AL, .012, 1.27, .24, 0, .02, -.2, .9, -.3, -.1); reach(q, AR, -.012, 1.27, .24, 0, .02, -.2, -.9, -.3, -.1); q[HT] = .24; q[BT] = .09; } },
    greet: { arms: (q, b, t) => { reach(q, AL, .04, .99, .205, .9, .5); reach(q, AR, -.04, .995, .22, .9, .5); q[HT] = Math.max(0, Math.sin(t * .9 + b.seed)) ** 6 * .22; } },
    // signals to a taxiing crew
    mHigh: { arms: q => { for (const o of [AL, AR]) marshal(q, o, 1); q[HT] = -.05; }, tools: WAND }, mCome: { arms: (q, b, t) => { const a = Math.sin(t * 3.6) * .5 + .5; for (const o of [AL, AR]) marshal(q, o, a); }, tools: WAND },
    mLeft: { arms: (q, b, t) => { reach(q, AR, -.80, 1.40, .05, .2, 1.3, .5); marshal(q, AL, Math.sin(t * 3.6) * .5 + .5); }, tools: WAND }, mRight: { arms: (q, b, t) => { reach(q, AL, .80, 1.40, .05, .2, 1.3, .5); marshal(q, AR, Math.sin(t * 3.6) * .5 + .5); }, tools: WAND },
    mSlow: { arms: (q, b, t) => { const a = Math.sin(t * 2.6) * .5 + .5; for (const [o, s] of [[AL, 1], [AR, -1]]) reach(q, o, s * .64, lerp(1.0, 1.36, a), .20, .4, 1.3, .5); }, tools: WAND }, mStop: { arms: q => { reach(q, AL, -.03, 2.0, .12, 0, 1.3, .3, .8, -.4, .1); reach(q, AR, .03, 2.0, .16, 0, 1.3, .3, -.8, -.4, .1); }, tools: WAND },
    mDown: { arms: (q, b) => { for (const [o, s] of [[AL, 1], [AR, -1]]) reach(q, o, s * (b.sx + .07), .838, .05, .1, 1.2, .3); }, tools: WAND }, mClear: { arms: q => { marshal(q, AR, 1); reach(q, AL, .25, .838, .05, .1, 1.2, .3); }, tools: WAND },
    // hanging under a parachute, jumping, swimming
    fall: { legs: (q, b, t) => { still(q, b, t); foot(q, FL, .14, .16 + Math.sin(t * 2) * .03, .16, .5); foot(q, FR, -.14, .20 - Math.sin(t * 2.3) * .03, -.12, .6); both(q, .24, 2.0, .05, 0, 1.3, .8, -.4, .1); q[HT] = .15; } },
    leap: { legs: (q, b, t) => {
      still(q, b, t); const k = clamp(.5 - b.vy / 9, 0, 1), r = b.dash || 0, up = 1 - k, tuck = Math.sin(k * PI), lead = b.lead ? 1 : 0; q[PT] = .05 + .05 * r; q[BT] = lerp(.02, .12, r) + .12 * k; q[HT] = .02 + .16 * k; q[PY] = .01 * up; q[BA] = r * (lead ? .16 : -.16) * up; q[PA] = -q[BA];
      for (const i of [0, 1]) { const s = i ? -1 : 1, front = i === lead, sz = lerp(-.05, .10, k), sy = SOLE + .05 + tuck * .10, sp = .8 * up + .1, rz = front ? lerp(.34, .24, k) : lerp(-.52, -.18, k), ry = front ? lerp(.40, .16, k * k) : lerp(.30, .26, k), rp = front ? lerp(.25, -.12, k) : lerp(1.25, .7, k); foot(q, i ? FR : FL, s * lerp(.10, .07, r), lerp(sy, ry, r), lerp(sz, rz, r), lerp(sp, rp, r), s * .06, lerp(sp, rp, r) * .9, .04);
        const o = i ? AR : AL, w = !front; const stand = [lerp(.30, .46, k), lerp(1.50, 1.24, k), lerp(.30, .10, k)], dash = w ? [lerp(.16, .36, k), lerp(1.40, 1.22, k), lerp(.44, .24, k)] : [lerp(.34, .44, k), lerp(1.10, 1.20, k), lerp(-.32, -.06, k)]; reach(q, o, s * lerp(stand[0], dash[0], r), lerp(stand[1], dash[1], r), lerp(stand[2], dash[2], r), .3, .7, 0, s * .6, -.5, -.5); } } },
    swim: { legs: (q, b, t) => { still(q, b, t); const s = t * 3.2; foot(q, FL, .1, SOLE + .02, Math.sin(s * 2) * .2, 1.2, 0, 1.2); foot(q, FR, -.1, SOLE + .02, -Math.sin(s * 2) * .2, 1.2, 0, 1.2); for (const [o, d, k] of [[AL, 1, 0], [AR, -1, PI]]) { const a = s + k; reach(q, o, d * .24, 1.50 + Math.sin(a) * .50, .10 + Math.cos(a) * .44, 0, .1); } q[HT] = -.65; q[HA] = Math.sin(s) * .25; q[BA] = Math.sin(s) * .25; } }
  };

  // ---------- people ----------
  const bodies = []; let now = 0;
  function dress(b, look) { const o = People.someone(look); b.look0 = o; b.h = o.h; b.sx = (o.fem ? .156 : .172) + (o.w || 0) * .008 + (o.wear === 'jacket' || o.wear === 'bomber' ? .006 : 0); b.face = o.face; b.parts = People.outfit(o); return b; }
  const newLeg = s => ({ on: false, step: 0, x: s * .1, y: SOLE, z: 0, a: 0, yaw: s * .16, wx: 0, wz: 0, wa: 0, sx: s * .1, sy: SOLE, sz: 0, sa: 0, syaw: 0, g: 0 });
  function add(look, x = 0, y = 0, z = 0, yaw = 0) {
    const b = { pos: new T.Vector3(x, y, z), yaw, lean: 0, bank: 0, squat: 0, wind: 0, speed: 0, phase: Math.random(), seed: Math.random() * 40, pose: 'stand', on: true, seen: false, eye: null, ground: null, hits: 0, vy: 0, v: new Float32Array(NV), off: new Float32Array(NV), q: new Float32Array(NV), mix: 1, key: '', hand: [new T.Vector3(), new T.Vector3()], grip: [M4(), M4()], gaze: new T.Vector3(), tool: null, leg: [newLeg(1), newLeg(-1)] };
    dress(b, look); bodies.push(b); return b;
  }
  const remove = b => { const i = bodies.indexOf(b); if (i >= 0) bodies.splice(i, 1); };
  function pose(b, dt) {
    const Pz = POSE[b.pose] || POSE.stand, go = b.speed > .12 && !Pz.legs, key = b.pose + (go ? 1 : 0), q = b.q, fresh = !b.key, was = b.gone;
    if (fresh) for (const i of [0, 1]) { const L = b.leg[i], s = i ? -1 : 1; Object.assign(L, newLeg(s)); L.on = true; toWorld(b, L, s * .098, s * .015 + .005); L.wa = b.yaw + s * .2; }
    if (key !== b.key && go && !was) b.phase = b.key[0] === 'l' && b.key[1] === 'e' ? b.lead ? .5 : 0 : b.leg[0].z < b.leg[1].z ? .72 : .22;       // the back foot leaves first
    if (go) { advance(b, dt); b.leg[0].step = b.leg[1].step = 0; } b.gone = go; b.shrug = 0; const t = now + b.seed; Pz.legs ? Pz.legs(q, b, t) : go ? gait(q, b) : stand(q, b, t, dt); if (Pz.arms) Pz.arms(q, b, t);
    if (Pz.legs) for (const i of [0, 1]) { const L = b.leg[i], f = i ? FR : FL; L.on = false; L.step = 0; L.x = q[f]; L.y = q[f + 1]; L.z = q[f + 2]; L.a = q[f + 3]; L.yaw = q[f + 4]; }
    // looking at something turns the head first, then a little of the back
    const look = b.eye ? wrap(Math.atan2(b.eye.x - b.pos.x, b.eye.z - b.pos.z) - b.yaw) : 0, k = b.eye && Math.abs(look) < 2 ? 1 : 0; b.turn = lerp(b.turn || 0, clamp(look, -1.2, 1.2) * k, ease(6, dt)); q[HA] = q[HA] * (1 - k * .8) + b.turn; q[BA] += b.turn * .25;
    if (k) { const d = Math.hypot(b.eye.x - b.pos.x, b.eye.z - b.pos.z); q[HT] = q[HT] * .4 + clamp(Math.atan2(b.pos.y + 1.68 * b.h - b.eye.y, Math.max(.4, d)), -.55, .55); }
    // knees and hips take the load before a jump and after a landing
    if (b.squat > .001) { const s = b.squat, w = b.wind; q[PY] -= .33 * s; q[PZ] -= .09 * s; q[PT] += .38 * s; q[BT] += .52 * s; q[HT] += .10 * s; for (const [o, d] of [[AL, 1], [AR, -1]]) { q[o] += d * .07 * s; q[o + 1] += (w < 0 ? .02 : .10) * s; q[o + 2] += (w < 0 ? -.40 : .24) * s; } for (const f of [FL, FR]) { q[f + 3] += w < 0 ? 0 : .06 * s; q[f + 6] += .22 * s; } }
    if (b.ground) { for (const i of [0, 1]) { const f = i ? FR : FL, s = Math.sin(b.yaw), c = Math.cos(b.yaw), g = b.ground(b.pos.x + (q[f] * c + q[f + 2] * s) * b.h, b.pos.z + (q[f + 2] * c - q[f] * s) * b.h) - b.pos.y; b.leg[i].g = lerp(b.leg[i].g, clamp(g, -.42, .42) / b.h, ease(18, dt)); q[f + 1] += b.leg[i].g; } q[PY] += Math.min(0, Math.min(b.leg[0].g, b.leg[1].g) * .85); }
    // a change of pose keeps its momentum and settles
    if (key !== b.key) { if (fresh) { b.off.fill(0); b.mix = 1; } else { for (let i = 0; i < NV; i++) b.off[i] = b.v[i] - q[i]; for (const i of [HA, BA, PA, FL + 4, FR + 4]) b.off[i] = wrap(b.off[i]); b.mix = 0; } b.key = key; }
    if (b.mix < 1) { b.mix = Math.min(1, b.mix + dt / (b.blend || .32)); const m = 1 - b.mix * b.mix * b.mix * (b.mix * (b.mix * 6 - 15) + 10); for (let i = 0; i < NV; i++) b.v[i] = q[i] + b.off[i] * m; } else b.v.set(q);
  }
  function emit(w, slot, l, face) {
    const L = parts[w.name][l]; if (!L || L.n >= MAX) return; const i = L.n++, a = L.who.array, c = L.tint.array; a[i * 4] = slot; a[i * 4 + 1] = w.fat; a[i * 4 + 2] = w.fine; c[i * 3] = w.c.r; c[i * 3 + 1] = w.c.g; c[i * 3 + 2] = w.c.b; if (L.morph) L.morph.array.set(face, i * 3);
  }
  const plain = Object.fromEntries(Object.keys(KIT).map(name => [name, { name, c: new T.Color('#fff'), fat: 0, fine: 0 }]));
  // poses and draws everyone in view; people far away or behind the view are left out
  function draw(cam, dt, reachOut = 150) {
    now += dt; for (const L of layers) L.n = 0; const f = cam.getWorldDirection(new T.Vector3()), tan = Math.tan(cam.fov * PI / 360), half = Math.cos(Math.atan(tan * Math.hypot(1, cam.aspect)) + .12), near = tan / .6; let slot = 0;
    for (const b of bodies) {
      b.seen = false; if (!b.on) { b.key = ''; continue; } const dx = b.pos.x - cam.position.x, dy = b.pos.y + 1 - cam.position.y, dz = b.pos.z - cam.position.z, d = Math.hypot(dx, dy, dz) || .01;
      if (d > reachOut || (d > 7 && (dx * f.x + dy * f.y + dz * f.z) / d < half) || slot >= MAX) { b.key = ''; if (b.hold) { pose(b, dt); solve(b, MAX - 1); b.key = ''; } else if (b.speed) advance(b, dt); continue; }
      pose(b, dt); solve(b, slot); b.seen = true; const l = d * near < 6 * api.detail ? 0 : d * near < 22 * api.detail ? 1 : 2; for (const w of b.parts) emit(w, slot, l, b.face);
      const tools = b.tool ? [b.tool] : (POSE[b.pose] || POSE.stand).tools; if (tools) for (const n of tools) emit(plain[n], slot, l); slot++;
    }
    tex.needsUpdate = true; for (const L of layers) { L.g.instanceCount = L.n; L.mesh.visible = L.n > 0; if (L.n) { L.who.needsUpdate = L.tint.needsUpdate = true; if (L.morph) L.morph.needsUpdate = true; } } return slot;
  }
  // where the ball of a foot is in the world, from the posed skeleton
  const toe = (b, i) => { const f = i ? FR : FL, v = b.v, p = v[f + 3], y = v[f + 1] - .055 * Math.cos(p) - .125 * Math.sin(p), r = -.055 * Math.sin(p) + .125 * Math.cos(p); root.compose(b.pos, Q.setFromEuler(E.set(v[LEANS] + b.lean, b.yaw, b.bank, 'YXZ')), S.set(b.h, b.h, b.h)); return new T.Vector3(v[f] + Math.sin(v[f + 4]) * r, y, v[f + 2] + Math.cos(v[f + 4]) * r).applyMatrix4(root); };
  const api = { detail: 1, make, add, remove, dress, draw, toe, bodies, pick: People.pick, parts, layers, STRIDE, get shown() { return bodies.filter(b => b.seen).length; } };
  return api;
})();
