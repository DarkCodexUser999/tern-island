// CSMIA Simulator: Terminal 2. One white coffered roof on flared columns, four concourses spreading in an X,
// departures on the upper floor and arrivals below. Original design in the spirit of grand modern pavilions.
const Terminal = (() => {
  const T = THREE, { Mesher, C, solid, rnd } = World, { mats, uni } = Look, PI = Math.PI;
  const F = 5, H = 18.2, TOP = 20.3, XS = [-62, -38, -14, 14, 38, 62], ZS = [216, 246, 276];
  const WHITE = '#f0ede5', STEEL = '#aeb3b6', DARK = '#23282c', STONE = '#c4b08e', BRASS = '#a9834a', GRANITE = '#d6c7ad';
  const lerp = (a, b, t) => a + (b - a) * t, clamp = (v, a, b) => Math.min(b, Math.max(a, v));

  // ---------- the four concourses, each described by its axis ----------
  const Q = Math.SQRT1_2, HALF = 6;
  const arms = [[-69.75, 205.25, -Q, -Q, 46], [69.75, 205.25, Q, -Q, 46], [-74, 219.5, -Q, Q, 50], [74, 219.5, Q, Q, 50]].map(([x, z, ux, uz, len], k) => ({
    k, name: 'ABCD'[k], x, z, ux, uz, wx: -uz, wz: ux, len, side: Math.sign(x), north: k < 2, ry: Math.atan2(ux, uz),
    at(a, c) { return [this.x + this.ux * a + this.wx * c, this.z + this.uz * a + this.wz * c]; },
    local(px, pz) { const dx = px - this.x, dz = pz - this.z; return [dx * this.ux + dz * this.uz, dx * this.wx + dz * this.wz]; },
    start(c) { return this.north ? 0 : c * this.side; }      // where the line at offset c leaves the main hall
  }));
  const hub = a => a.north ? [a.ux, a.uz, a.x * a.ux + a.z * a.uz] : [a.side, 0, 74];

  // ---------- small geometry helpers ----------
  const area = p => p.reduce((s, a, i) => { const b = p[(i + 1) % p.length]; return s + a[0] * b[1] - b[0] * a[1]; }, 0) / 2;
  function clip(p, planes) {
    for (const [nx, nz, c] of planes) {
      const o = [], d = q => nx * q[0] + nz * q[1] - c;
      p.forEach((a, i) => { const b = p[(i + 1) % p.length], da = d(a), db = d(b); if (da >= 0) o.push(a); if (da >= 0 !== db >= 0) { const t = da / (da - db); o.push([lerp(a[0], b[0], t), lerp(a[1], b[1], t)]); } });
      p = o; if (p.length < 3) return null;
    }
    p = p.filter((a, i) => { const b = p[(i + 1) % p.length]; return Math.hypot(a[0] - b[0], a[1] - b[1]) > .04; }); return p.length > 2 ? p : null;
  }
  // shrink a convex outline by d on every side; null if nothing sensible is left
  function inset(p, d) {
    const s = Math.sign(area(p)), n = p.length, L = p.map((a, i) => { const b = p[(i + 1) % n], dx = b[0] - a[0], dz = b[1] - a[1], l = Math.hypot(dx, dz), nx = -dz / l * s, nz = dx / l * s; return [nx, nz, nx * a[0] + nz * a[1] + d]; });
    const o = p.map((_, i) => { const a = L[(i + n - 1) % n], b = L[i], k = a[0] * b[1] - a[1] * b[0]; return Math.abs(k) < 1e-3 ? null : [(a[2] * b[1] - b[2] * a[1]) / k, (a[0] * b[2] - b[0] * a[2]) / k]; });
    return o.some(q => !q || L.some(l => l[0] * q[0] + l[1] * q[1] - l[2] < -1e-3)) ? null : o;
  }
  const lin = c => { const k = new T.Color(c); return [k.r, k.g, k.b]; };
  const newell = p => { let x = 0, y = 0, z = 0; p.forEach((a, i) => { const b = p[(i + 1) % p.length]; x += (a[1] - b[1]) * (a[2] + b[2]); y += (a[2] - b[2]) * (a[0] + b[0]); z += (a[0] - b[0]) * (a[1] + b[1]); }); return [x, y, z]; };
  // flat or smooth-shaded polygon that always faces the way its normals point
  function face(m, pts, ns, cs, e = 0, k = 0, uv) {
    const one = !Array.isArray(ns[0]), n0 = one ? ns : ns[0], g = newell(pts), turn = g[0] * n0[0] + g[1] * n0[1] + g[2] * n0[2] < 0, each = Array.isArray(cs[0]);
    for (let i = 1; i < pts.length - 1; i++) for (const j of turn ? [0, i + 1, i] : [0, i, i + 1]) { m.p.push(...pts[j]); m.n.push(...(one ? ns : ns[j])); m.c.push(...(each ? cs[j] : cs)); uv ? m.u.push(...uv[j]) : m.u.push(e, k); m.s.push(0); }
  }
  const slabTop = (m, poly, y, color) => face(m, poly.map(([x, z]) => [x, y, z]), [0, 1, 0], lin(color));
  // upright block with any convex outline
  function prism(m, poly, y0, y1, color, { top = true, under = true } = {}) {
    const c = lin(color), s = Math.sign(area(poly));
    poly.forEach((a, i) => { const b = poly[(i + 1) % poly.length], dx = b[0] - a[0], dz = b[1] - a[1], l = Math.hypot(dx, dz); face(m, [[a[0], y0, a[1]], [b[0], y0, b[1]], [b[0], y1, b[1]], [a[0], y1, a[1]]], [dz / l * s, 0, -dx / l * s], c); });
    if (top) face(m, poly.map(([x, z]) => [x, y1, z]), [0, 1, 0], c); if (under) face(m, poly.map(([x, z]) => [x, y0, z]), [0, -1, 0], c);
  }

  // ---------- the patterned ceiling ----------
  // Diamond coffers start small on each column and grow as it opens out into the roof, like the eyes of a feather.
  const N = 28, HT = PI / N, HV = HT * 1.3, R0 = 1.02, R1 = 11.9, RISE = 8.7, RIB = .74, BX = 12, BZ = 13.8, prof = [];
  {
    const raw = []; for (let i = 0; i < 8; i++) raw.push([R0, 8 + (H - RISE - 8) * i / 8]);
    for (let i = 0; i <= 140; i++) { const t = (i / 140) ** 2.4; raw.push([R0 + (R1 - R0) * t, H - RISE * (1 - t ** .55) ** 2.6]); }
    let v = 0; raw.forEach(([r, y], i) => { const a = raw[Math.max(0, i - 1)], b = raw[Math.min(raw.length - 1, i + 1)], dr = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dr, dy); if (i) v += Math.hypot(r - raw[i - 1][0], y - raw[i - 1][1]) / ((r + raw[i - 1][0]) / 2); prof.push([v, r, y, dy / l, -dr / l]); });
  }
  const V1 = uni.v1.value = prof[prof.length - 1][0];
  function shape(v) {
    if (v >= V1) return [R1 * Math.exp(v - V1), H, 0, -1]; if (v <= 0) return prof[0].slice(1);
    let a = 0, b = prof.length - 1; while (b - a > 1) { const m = a + b >> 1; prof[m][0] <= v ? a = m : b = m; }
    const t = (v - prof[a][0]) / (prof[b][0] - prof[a][0]); return [1, 2, 3, 4].map(k => lerp(prof[a][k], prof[b][k], t));
  }
  const at = (t, v, d = 0) => { const [r, y, nr, ny] = shape(v), q = r - nr * d; return [q * Math.cos(t), y - ny * d, q * Math.sin(t)]; }, norm = (t, v) => { const [, , nr, ny] = shape(v); return [nr * Math.cos(t), ny, nr * Math.sin(t)]; };
  const PAINT = lin('#f1f0ea'), EDGE = PAINT.map(v => v * .90), DEEP = PAINT.map(v => v * .58), BACK = lin('#fff3df'), DAYLIT = lin('#eaf2fb'), LENS = ['#17a39b', '#2b5fd0', '#46ad5b', '#f2a534', '#c04a97'].map(lin);
  const disc = (m, c, u, w, n, r, col, e) => { const p = []; for (let i = 0; i < 8; i++) { const a = i / 8 * PI * 2; p.push([0, 1, 2].map(k => c[k] + (u[k] * Math.cos(a) + w[k] * Math.sin(a)) * r)); } face(m, p, n, col, e, .3); };
  // one coffer in a level ceiling, from any convex outline seen in plan
  function level(m, poly, y, rib, depth, { dot = 0, glow = .24, dusk = 2.2, back = BACK } = {}) {
    const o = inset(poly, rib) || inset(poly, rib * .55), up = q => q.map(([x, z]) => [x, y, z]), D = [0, -1, 0];
    if (!o || Math.abs(area(o)) < .06) return face(m, up(poly), D, PAINT);
    const cx = o.reduce((s, q) => s + q[0], 0) / o.length, cz = o.reduce((s, q) => s + q[1], 0) / o.length, b = o.map(([x, z]) => [cx + (x - cx) * .86, cz + (z - cz) * .86]);
    poly.forEach((_, i) => { const j = (i + 1) % poly.length; face(m, [up([poly[i]])[0], up([poly[j]])[0], up([o[j]])[0], up([o[i]])[0]], D, PAINT);
      const p = [[o[i][0], y, o[i][1]], [o[j][0], y, o[j][1]], [b[j][0], y + depth, b[j][1]], [b[i][0], y + depth, b[i][1]]], g = newell(p), l = Math.hypot(...g) || 1, s = g[0] * (cx - o[i][0]) + g[2] * (cz - o[i][1]) < 0 ? -1 / l : 1 / l; face(m, p, g.map(v => v * s), [EDGE, EDGE, DEEP, DEEP], .02, 1.5); });
    face(m, b.map(([x, z]) => [x, y + depth, z]), D, back, glow, dusk);
    if (dot) disc(m, [cx, y + depth * .55, cz], [1, 0, 0], [0, 0, 1], D, dot, LENS[rnd() * 5 | 0], .75);
  }
  function bay() {
    const m = new Mesher(), rows = Math.ceil((V1 + Math.log(18.5 / R1)) / HV) + 1, walls = [[1, 0, -BX], [-1, 0, -BX], [0, 1, -BZ], [0, -1, -BZ]];
    for (let j = 0; j <= rows; j++) for (let i = 0; i < N; i++) {
      const v = j * HV, t = (i + j % 2 * .5) * 2 * HT, box = k => [[t - HT * k, v], [t, Math.max(0, v - HV * k)], [t + HT * k, v], [t, v + HV * k]], r = shape(v)[0], w = 2 * HT * r, deep = .36 * w, seed = rnd(), lit = r > 5.5 && seed > .80;
      if (shape(v + HV)[0] > R1 - .02) { const p = clip(box(1).map(([a, q]) => { const s = shape(q)[0]; return [s * Math.cos(a), s * Math.sin(a)]; }), walls); if (p) level(m, p, H, w * .5 * (1 - RIB) * .8, deep, { dot: Math.abs(area(p)) > w * w * .5 ? w * .10 : 0, glow: lit ? 1.5 : .20, dusk: lit ? -.55 : 2.2, back: lit ? DAYLIT : BACK }); continue; }
      const P = box(1), O = box(RIB), I = box(RIB * .86), n = P.map(q => norm(...q)), c = norm(t, v);
      if (!j) { face(m, [P[0], P[2], P[3]].map(q => at(...q)), c, PAINT); continue; }
      for (let e = 0; e < 4; e++) { const f = (e + 1) % 4; face(m, [at(...P[e]), at(...P[f]), at(...O[f]), at(...O[e])], [n[e], n[f], n[f], n[e]], PAINT);
        const p = [at(...O[e]), at(...O[f]), at(...I[f], deep), at(...I[e], deep)], g = newell(p), l = Math.hypot(...g) || 1, m0 = at(t, v), s = g.reduce((q, x, k) => q + x * (m0[k] - p[0][k]), 0) < 0 ? -1 / l : 1 / l; face(m, p, g.map(x => x * s), [EDGE, EDGE, DEEP, DEEP], .02, 1.5); }
      face(m, I.map(q => at(...q, deep)), c, lit ? DAYLIT : BACK, lit ? 1.5 : .20, lit ? -.55 : 2.2);
      if (r > 2) { const a = at(t, v - .01), b = at(t, v + .01), l = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]); disc(m, at(t, v, deep * .55), [-Math.sin(t), 0, Math.cos(t)], b.map((q, k) => (q - a[k]) / l), c, w * .10, LENS[seed * 97 % 5 | 0], .75); }
    }
    return m;
  }
  function bayFar() {
    const m = new Mesher(), cn = Math.atan2(BZ, BX), ts = [...Array(56)].map((_, i) => i / 56 * 2 * PI).concat([cn, PI - cn, PI + cn, 2 * PI - cn]).sort((a, b) => a - b), white = PAINT, vs = [...Array(27)].map((_, i) => i / 26 * V1); ts.push(2 * PI);
    const grid = ts.map(t => { const edge = Math.min(BX / Math.abs(Math.cos(t) || 1e-9), BZ / Math.abs(Math.sin(t) || 1e-9)), ve = V1 + Math.log(edge / R1); return [...vs, ...[.33, .66, 1].map(k => lerp(V1, ve, k))].map(v => { const p = t / (2 * HT), q = v / (2 * HV); return { p: at(t, v), n: norm(t, v), u: [p + q, p - q] }; }); });
    for (let i = 0; i < ts.length - 1; i++) for (let j = 0; j < grid[0].length - 1; j++) { const q = [grid[i][j], grid[i + 1][j], grid[i + 1][j + 1], grid[i][j + 1]]; face(m, q.map(a => a.p), q.map(a => a.n), white, 0, 0, q.map(a => a.u)); }
    return m;
  }

  // ---------- pictures: signs, murals, screens and carpets drawn on canvas ----------
  const canvas = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d')]; };
  const asTexture = (c, tile = false) => { const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8; if (tile) t.wrapS = t.wrapT = T.RepeatWrapping; return t; };
  const [atlas, ag] = canvas(2048, 2048), shelf = { x: 2, y: 2, h: 0 }, made = {};
  // write a sign once and return where it sits in the shared sheet
  function label(text, w, h, { bg = '#15191c', fg = '#f7c843', size = .62, align = 'center', px = 90, sub = '', weight = 800 } = {}) {
    const id = [text, w, h, bg, fg, size, align, px, sub].join('|'); if (made[id]) return made[id];
    const W = Math.min(1000, Math.round(w * px)), K = Math.round(W * h / w); if (shelf.x + W > 2046) { shelf.x = 2; shelf.y += shelf.h + 4; shelf.h = 0; }
    const { x, y } = shelf; shelf.x += W + 4; shelf.h = Math.max(shelf.h, K); if (y + K > 2046) console.warn('sign sheet is full', text);
    ag.save(); ag.beginPath(); ag.rect(x, y, W, K); ag.clip(); ag.fillStyle = bg; ag.fillRect(x, y, W, K); ag.fillStyle = fg; ag.textBaseline = 'middle'; ag.textAlign = align;
    let f = K * size * (sub ? .62 : 1); const font = s => ag.font = `${weight} ${s}px Overpass, "Segoe UI", Arial, sans-serif`; font(f); const wide = ag.measureText(text).width; if (wide > W * .92) { f *= W * .92 / wide; font(f); }
    const tx = align === 'left' ? x + K * .22 : align === 'right' ? x + W - K * .22 : x + W / 2; ag.fillText(text, tx, y + K * (sub ? .38 : .54)); if (sub) { ag.fillStyle = '#f4f1e8'; ag.font = `600 ${f * .62}px Overpass, "Segoe UI", Arial, sans-serif`; ag.fillText(sub, tx, y + K * .76); }
    ag.restore(); return made[id] = [x / 2048, 1 - (y + K) / 2048, (x + W) / 2048, 1 - y / 2048];
  }
  // upright rectangle showing part of a picture; ry 0 faces +z
  function picture(m, [u0, v0, u1, v1], x, y, z, w, h, ry = 0) {
    const c = Math.cos(ry), s = Math.sin(ry), p = (a, b) => [x + a * c, y + b, z - a * s], q = [p(-w / 2, 0), p(w / 2, 0), p(w / 2, h), p(-w / 2, h)];
    face(m, q, [s, 0, c], [1, 1, 1], 0, 0, [[u0, v0], [u1, v0], [u1, v1], [u0, v1]]);
  }

  // lattice screens
  function latticeTexture() {
    const [c, g] = canvas(512, 887), a = 256; g.strokeStyle = '#fff'; g.lineWidth = 30;
    for (let j = -1; j < 5; j++) for (let i = -1; i < 4; i++) { const x = (i + (j & 1) * .5) * a, y = j * 887 / 4; g.beginPath(); g.arc(x, y, a, 0, 7); g.stroke(); }
    const t = asTexture(c, true); t.colorSpace = T.NoColorSpace; return t;
  }
  // teardrop-patterned carpet
  function carpetTexture() {
    const [c, g] = canvas(1024, 1024); g.fillStyle = '#5a2a33'; g.fillRect(0, 0, 1024, 1024);
    const drop = (s, col, w) => { g.beginPath(); g.moveTo(0, 118 * s); g.bezierCurveTo(-92 * s, 116 * s, -96 * s, -20 * s, -20 * s, -58 * s); g.bezierCurveTo(24 * s, -80 * s, 60 * s, -98 * s, 44 * s, -132 * s); g.bezierCurveTo(112 * s, -84 * s, 104 * s, 112 * s, 0, 118 * s); if (w) { g.strokeStyle = col; g.lineWidth = w; g.stroke(); } else { g.fillStyle = col; g.fill(); } };
    for (let j = 0; j < 4; j++) for (let i = 0; i < 4; i++) for (const [ox, oy] of [[0, 0], [1024, 0], [0, 1024], [1024, 1024], [-1024, 0], [0, -1024]]) {
      g.save(); g.translate(i * 256 + 128 + ox, j * 256 + (i % 2) * 128 + 64 + oy); if ((i + j) % 2) g.scale(-1, 1); g.rotate(.35);
      drop(.92, ['#2f6a69', '#85592c', '#3a5478', '#7d3a48'][(i * 2 + j) % 4]); drop(.92, '#c79a4a', 5); drop(.66, '#d8bf86', 4); drop(.40, '#c4553a'); drop(.40, '#e0c07a', 3); g.fillStyle = '#e6cf93';
      for (let k = 0; k < 11; k++) { const a = k / 11 * 6.28; g.beginPath(); g.arc(Math.cos(a) * 60 + 2, Math.sin(a) * 62 + 30, 5, 0, 7); g.fill(); } g.restore();
      g.fillStyle = '#b9853c'; for (let k = 0; k < 6; k++) { const a = k / 6 * 6.28; g.beginPath(); g.arc(i * 256 + ox + Math.cos(a) * 17, j * 256 + (i % 2) * 128 + oy - 60 + Math.sin(a) * 17, 7, 0, 7); g.fill(); } }
    return asTexture(c, true);
  }
  // Murals. Each is painted small and simple, then laid as thousands of little tiles with a few mirrors among them.
  const ART = { bay: [0, .6875, 1, 1], fans: [0, .4375, 1, .6875], dance: [0, .1875, 1, .4375], poster: i => [i * .25, 0, i * .25 + .25, .1875] };
  function artTexture() {
    const [c, g] = canvas(2048, 2048), R = (a, b) => a + rnd() * (b - a);
    const mosaic = (w, h, y0, px, paint) => {
      const [s, q] = canvas(w / px, h / px); paint(q, w / px, h / px); const d = q.getImageData(0, 0, s.width, s.height).data; g.fillStyle = '#2c2a28'; g.fillRect(0, y0, w, h);
      for (let j = 0; j < s.height; j++) for (let i = 0; i < s.width; i++) { const o = (j * s.width + i) * 4, k = R(.82, 1.14) + (rnd() < .035 ? .5 : 0); g.fillStyle = `rgb(${d[o] * k | 0},${d[o + 1] * k | 0},${d[o + 2] * k | 0})`; g.fillRect(i * px + R(.4, 1.2), y0 + j * px + R(.4, 1.2), px - 1.5, px - 1.5); }
    };
    const tern = (q, x, y, s, a, col = '#f7f3ea') => { q.save(); q.translate(x, y); q.rotate(a); q.scale(s, s); q.fillStyle = col; q.beginPath(); q.moveTo(-3, 0); q.quadraticCurveTo(-22, -20, -58, -17); q.quadraticCurveTo(-26, -9, -9, 7); q.lineTo(-20, 24); q.lineTo(-4, 13); q.lineTo(3, 26); q.lineTo(6, 9); q.quadraticCurveTo(30, -4, 56, -30); q.quadraticCurveTo(22, -26, 6, -4); q.lineTo(1, -12); q.closePath(); q.fill(); q.fillStyle = '#1c2a33'; q.beginPath(); q.arc(1, -8, 3.4, 0, 7); q.fill(); q.restore(); };
    mosaic(2048, 640, 0, 7, (q, w, h) => {
      const k = q.createLinearGradient(0, 0, 0, h); [[0, '#123f5c'], [.25, '#1f7c86'], [.45, '#e6a044'], [.6, '#e2673a'], [1, '#c9502f']].forEach(s => k.addColorStop(...s)); q.fillStyle = k; q.fillRect(0, 0, w, h);
      for (let i = 9; i > 0; i--) { q.fillStyle = ['#f6d06a', '#f0a63c', '#f9e3a0'][i % 3]; q.beginPath(); q.arc(w * .68, h * .56, i * 5.2, 0, 7); q.fill(); }
      for (let r = 0; r < 8; r++) { const y = h * .58 + r * 6; for (let i = -1; i < w / 12 + 1; i++) for (let n = 3; n > 0; n--) { q.fillStyle = [['#0e3a50', '#1d6d78', '#8fd0c4'], ['#123a63', '#2b6aa0', '#cfe6df'], ['#0c4a4f', '#2f9188', '#f3dfa8']][r % 3][3 - n]; q.beginPath(); q.arc(i * 12 + (r % 2) * 6, y + 7, n * 2.3, PI, 0); q.fill(); } }
      for (const [x, y, s, a] of [[.12, .22, .34, .1], [.2, .38, .24, -.2], [.27, .16, .28, .25], [.36, .3, .42, -.05], [.45, .14, .22, .2], [.52, .36, .26, 0], [.84, .2, .3, -.3], [.92, .34, .22, .1]]) tern(q, w * x, h * y, s, a);
      q.fillStyle = '#3a1d18'; for (const [x, l] of [[.03, 1], [.075, .8], [.965, .9]]) { q.fillRect(w * x, h * (1 - .62 * l), 2, h * .62 * l); for (let i = 0; i < 7; i++) { const a = -2.9 + i * .45; q.beginPath(); q.ellipse(w * x + 1 + Math.cos(a) * 7, h * (1 - .62 * l) + Math.sin(a) * 4 + 1, 8, 1.6, a, 0, 7); q.fill(); } } });
    mosaic(2048, 512, 640, 6, (q, w, h) => {
      q.fillStyle = '#0d2f3f'; q.fillRect(0, 0, w, h); const cell = 27;
      for (let r = Math.ceil(h / 15) + 1; r >= -1; r--) for (let i = -1; i < w / cell + 1; i++) { const x = (i + (r & 1) * .5) * cell, y = h - r * 15 + 10; for (const [s, col] of [[15, '#0f4a4c'], [13.4, '#2f8f78'], [11.4, '#c9a24a'], [9, '#1b6f86'], [6.6, '#153a7a'], [3.6, '#7fd1c0']]) { q.fillStyle = col; q.beginPath(); q.arc(x, y, s, 0, 7); q.fill(); } } });
    { const y0 = 1152; g.fillStyle = '#8f3f26'; g.fillRect(0, y0, 2048, 512); for (let i = 0; i < 5200; i++) { g.fillStyle = `rgba(${R(90, 190) | 0},${R(40, 90) | 0},30,.10)`; g.fillRect(R(0, 2048), y0 + R(0, 512), R(4, 40), R(2, 14)); }
      g.strokeStyle = g.fillStyle = '#f3ead8'; g.lineCap = 'round';
      const man = (x, y, s, a, up) => { g.save(); g.translate(x, y); g.rotate(a); g.scale(s, s); g.lineWidth = 2.6; g.beginPath(); g.moveTo(-9, -26); g.lineTo(9, -26); g.lineTo(0, -9); g.lineTo(-8, 8); g.lineTo(8, 8); g.lineTo(0, -9); g.closePath(); g.fill(); g.beginPath(); g.arc(0, -34, 5.4, 0, 7); g.fill(); g.beginPath(); g.moveTo(-9, -26); g.lineTo(-19, up ? -38 : -14); g.moveTo(9, -26); g.lineTo(19, up ? -14 : -38); g.moveTo(-6, 8); g.lineTo(-11, 26); g.lineTo(-16, 27); g.moveTo(6, 8); g.lineTo(9, 26); g.lineTo(15, 25); g.stroke(); g.restore(); };
      for (const [cx, n] of [[420, 46], [1500, 52]]) for (let i = 0; i < n; i++) { const t = i / n, a = t * 15.5, r = 40 + t * 185; man(cx + Math.cos(a) * r * 1.25, y0 + 262 + Math.sin(a) * r, .85, a + PI / 2, i % 2); }
      g.lineWidth = 3; for (let i = 0; i < 5; i++) { const x = 860 + (i % 3) * 120 + (i > 2 ? 60 : 0), y = y0 + 210 + (i > 2 ? 130 : 0); g.beginPath(); g.moveTo(x - 46, y); g.quadraticCurveTo(x, y + 34, x + 46, y); g.closePath(); g.fill(); g.beginPath(); g.moveTo(x, y); g.lineTo(x, y - 62); g.lineTo(x + 36, y - 12); g.closePath(); g.stroke(); man(x - 20, y - 10, .6, 0, 0); }
      for (let r = 0; r < 2; r++) for (let x = 0; x < 2048; x += 32) { const y = y0 + (r ? 492 : 20); g.beginPath(); g.moveTo(x, y + 12); g.lineTo(x + 16, y - 12); g.lineTo(x + 32, y + 12); g.closePath(); g.stroke(); g.beginPath(); g.arc(x + 16, y + 4, 3, 0, 7); g.fill(); }
      for (const [x, s] of [[120, 1], [1960, 1], [800, .8]]) for (let k = 0; k < 22; k++) { const y = y0 + 440 - k * 15 * s; g.beginPath(); g.moveTo(x, y); g.lineTo(x - (24 - k) * 2.2 * s, y - 16 * s); g.moveTo(x, y); g.lineTo(x + (24 - k) * 2.2 * s, y - 16 * s); g.moveTo(x, y); g.lineTo(x, y - 16 * s); g.stroke(); } }
    [['Gannet Rock', '#f0b34a', '#20506a', '#c8432e'], ['Port Linnet', '#e9d9b0', '#1f7c74', '#e0703c'], ['Kestrel Bay', '#f3c9a3', '#3b3f73', '#d9973a'], ['Skua Point', '#bfe0dd', '#16404a', '#e6b53c']].forEach(([t, sky, sea, a], i) => {
      const x = i * 512, y = 1664; g.save(); g.beginPath(); g.rect(x, y, 512, 384); g.clip(); g.fillStyle = sky; g.fillRect(x, y, 512, 384); g.fillStyle = a; g.beginPath(); g.arc(x + 360 - i * 60, y + 130, 62, 0, 7); g.fill();
      g.fillStyle = sea; g.beginPath(); g.moveTo(x, y + 230); for (let k = 0; k <= 8; k++) g.lineTo(x + k * 64, y + 230 - Math.abs(Math.sin(k * 1.7 + i * 2)) * (k > 1 && k < 7 ? 110 : 10)); g.lineTo(x + 512, y + 384); g.lineTo(x, y + 384); g.fill(); g.fillStyle = '#ffffff30'; for (let k = 0; k < 5; k++) g.fillRect(x, y + 262 + k * 16, 512, 5);
      tern(g, x + 150, y + 110, 1.1, -.1 + i * .1); g.fillStyle = '#fffaf0'; g.font = '900 54px Overpass, Arial'; g.textAlign = 'center'; g.fillText(t, x + 256, y + 350); g.restore(); });
    return asTexture(c);
  }
  const shown = (id, tex, extra, o = {}) => Look.surf({ id, tex: Look.tex.plaster, rough: .5, bump: 0, tint: 0, macro: 0, rv: 0, uniforms: { aMap: { value: tex } }, head: 'uniform sampler2D aMap;', extra, ...o });

  // ---------- build ----------
  const world = { near: null, far: null, sheets: {}, hide: [] };
  const plan = [[[-77, 199], [77, 199], [77, 293], [-77, 293]], ...arms.map(a => clip([a.at(-14, -7.2), a.at(a.len + 1.3, -7.2), a.at(a.len + 1.3, 7.2), a.at(-14, 7.2)], [hub(a)]))];

  function build(scene, shared) {
    const M = {}; for (const k of ['S', 'X', 'RF', 'HF', 'K', 'PV', 'WL', 'WD', 'G', 'P', 'GL', 'E', 'TR', 'ST', 'CP', 'J', 'SG', 'AR', 'CO', 'SL', 'BT']) M[k] = new Mesher();
    const { S, X, RF, HF, K, PV, WL, WD, G, P, GL, E, TR, ST, CP, J, SG, AR, CO, SL, BT } = M, plants = shared.plants = [];
    const write = (text, x, y, z, w, h, ry, o) => picture(SG, label(text, w, h, o), x, y, z, w, h, ry);
    const kit = { scene, shared, M, write, plants, label };

    // ---- columns and their patterned heads ----
    const spots = XS.flatMap(x => ZS.map(z => [x, z]));
    for (const [x, z] of spots) {
      RF.cyl(x, 0, z, R0, R0, 4.6, WHITE, 24); CO.skin((i, j) => [x + Math.cos(j / 48 * 2 * PI) * R0, F + i * 3.02, z + Math.sin(j / 48 * 2 * PI) * R0], 1, 48, '#f1f0ea', { wrap: true }); ST.cyl(x, F, z, 1.13, 1.13, .42, BRASS, 24); S.cyl(x, F, z, 1.3, 1.36, .12, DARK, 24); S.cyl(x, 0, z, 1.12, 1.16, 1.1, STONE, 24); solid(x, z, 1.9, 1.9, 0, 9); solid(x, z, 3.2, 3.2, 12, 15.4); solid(x, z, 6, 6, 15.4, H);
    }
    const inst = (m, mat) => { const g = m.mesh(mat).geometry, im = new T.InstancedMesh(g, mat, spots.length); im.castShadow = false; im.receiveShadow = true; im.frustumCulled = false; im.count = 0; scene.add(im); return im; };
    world.near = inst(bay(), mats.coffer); world.far = inst(bayFar(), mats.cofferFar); world.spots = spots;

    // ---- the roof ----
    for (const s of [-1, 1]) for (const z of ZS) RF.box(s * 38, 19.3, z, 72, .95, 27.6, WHITE);
    for (const [x, z, w, d] of [[0, 200.6, 154, 3.2], [0, 291.4, 154, 3.2], [-75.5, 246, 3, 87.6], [75.5, 246, 3, 87.6]]) RF.box(x, H, z, w, 2.05, d, WHITE);
    for (const z of [199, 293]) RF.cyl(0, 19.225 - 77, z, 1.025, 1.025, 154, WHITE, 12, 0, PI / 2); for (const x of [-77, 77]) RF.cyl(x, 19.225 - 47, 246, 1.025, 1.025, 94, WHITE, 12, PI / 2); for (const x of [-77, 77]) for (const z of [199, 293]) RF.ball(x, 19.225, z, 1.025, 1.025, 1.025, WHITE, 12);
    for (const s of [-1, 1]) { RF.box(s * 2.05, H, 246, .1, 2.05, 87.6, WHITE); for (const z of [229.8, 232.2, 259.8, 262.2]) RF.box(s * 38, H, z, 72, 2.05, .1, WHITE); }
    for (let z = 203.4; z < 289.8; z += 2.4) RF.box(0, H + .1, z, 4, 1.4, .1, WHITE); for (const z of [231, 261]) for (let x = 3.6; x < 74; x += 2.4) for (const s of [-1, 1]) RF.box(s * x, H + .1, z, .1, 1.4, 2.4, WHITE);
    GL.box(0, 20.0, 246, 4, .04, 87.6, '#dfeef2'); for (const z of [231, 261]) for (const s of [-1, 1]) GL.box(s * 38, 20.0, z, 72, .04, 2.4, '#dfeef2');
    for (const [x, z] of spots) for (const a of [-8, 0, 8]) for (const b of [-9, 0, 9]) { RF.box(x + a, 20.25, z + b, 1.7, .3, 1.7, WHITE); S.box(x + a, 20.55, z + b, 1.5, .04, 1.5, '#5b7480'); }
    solid(0, 246, 155, 95, H, TOP);

    // ---- walls of glass hung on cables ----
    function glazed([ax, az], [bx, bz], y0, y1, { gaps = [], step = 2.4, row = 2.2, block = true } = {}) {
      const len = Math.hypot(bx - ax, bz - az), ry = Math.atan2(-(bz - az), bx - ax), ux = (bx - ax) / len, uz = (bz - az) / len, all = [S, X, GL, ST]; all.forEach(m => m.at(ax, 0, az, ry));
      let s = 0; const pieces = []; for (const g of [...gaps, null]) { const e = g ? g.at - g.w / 2 : len; if (e - s > .05) pieces.push([s, e, y0]); if (g) { pieces.push([g.at - g.w / 2, g.at + g.w / 2, y0 + g.h, true]); s = g.at + g.w / 2; } }
      for (const [a, b, y, over] of pieces) { GL.box((a + b) / 2, y + .05, 0, b - a, y1 - y - .05, .03, '#dcebee'); if (!over) { ST.box((a + b) / 2, y, 0, b - a, .14, .16, STEEL); if (block) solid(ax + ux * (a + b) / 2, az + uz * (a + b) / 2, b - a, .3, y0, y1, ry); } else if (block) solid(ax + ux * (a + b) / 2, az + uz * (a + b) / 2, b - a, .3, y, y1, ry); }
      const cols = Math.round(len / step), rows = Math.max(1, Math.round((y1 - y0) / row));
      for (let i = 0; i <= cols; i++) { const x = len * i / cols, g = gaps.find(q => Math.abs(q.at - x) < q.w / 2 - .05), y = g ? y0 + g.h : y0; X.box(x, y, .10, .045, y1 - y, .045, STEEL); for (let j = 1; j < rows; j++) { const h = y0 + (y1 - y0) * j / rows; if (h > y) X.box(x, h - .05, .05, .15, .1, .12, '#8b9194'); } }
      for (let j = 1; j < rows; j++) { const h = y0 + (y1 - y0) * j / rows; for (const [a, b, y] of pieces) if (h > y + .2) X.box((a + b) / 2, h - .012, .02, b - a, .024, .024, STEEL); }
      ST.box(len / 2, y1 - .22, 0, len, .22, .2, STEEL); all.forEach(m => m.at());
    }
    kit.glazed = glazed;
    // timber-framed doorway in a glass wall that runs along x
    const portal = (x, z, w, h, y) => { for (const s of [-1, 1]) WD.box(x + s * (w / 2 + .14), y, z, .28, h + .3, 1.7, '#8a5a34'); WD.box(x, y + h, z, w + .56, .3, 1.7, '#8a5a34'); E.box(x, y + h - .03, z, w - .6, .03, .16, '#fff0d6'); for (const s of [-1, 1]) solid(x + s * (w / 2 + .14), z, .28, 1.7, y, y + h + .3); for (const s of [-1, 1]) GL.box(x + s * (w / 2 - .7), y + .05, z + .1, 1.3, h - .1, .05, '#dcebee'); };
    const IN = [-38, 0, 38];
    glazed([-74, 269], [74, 269], F, H, { gaps: IN.map(x => ({ at: x + 74, w: x ? 6 : 8, h: 3.4 })) }); IN.forEach(x => portal(x, 269, x ? 6 : 8, 3.4, F));
    glazed([-65.5, 201], [65.5, 201], F, H, { gaps: [-30, 0, 30].map(x => ({ at: x + 65.5, w: 3.4, h: 2.8 })) }); [-30, 0, 30].forEach(x => portal(x, 201, 3.4, 2.8, F));
    for (const s of [-1, 1]) { glazed([s * 74, 228], [s * 74, 269], F, H); glazed([s * 74, 209.5], [s * 74, 228], 10.7, H); glazed([s * 74, 209.5], [s * 65.5, 201], 10.7, H); glazed([s * 74, 209.5], [s * 74, 211], F, 10.7, { step: 1.5 }); for (const z of [228, 211, 209.6]) RF.box(s * 74, F, z, .5, 13.2, .5, WHITE); RF.box(s * 65.5, F, 201, .5, 13.2, .5, WHITE); RF.box(s * 74, 9.7, 219, .6, 1, 18.5, WHITE); RF.at(s * 69.75, 0, 205.25, -s * PI / 4).box(0, 9.7, 0, 12.1, 1, .6, WHITE).at(); }

    // ---- departures floor and the floor slab beneath it ----
    const holes = [[49, 57, 213.5, 221], [-73, -65, 248.5, 256.2], [65, 73, 248.5, 256.2]];
    const tiles = (x0, x1, z0, z1, fn) => { const xs = [x0, x1], zs = [z0, z1]; for (const [a, b, c, d] of holes) { for (const v of [a, b]) if (v > x0 && v < x1) xs.push(v); for (const v of [c, d]) if (v > z0 && v < z1) zs.push(v); } for (const l of [xs, zs]) { const u = [...new Set(l)].sort((a, b) => a - b); l.length = 0; l.push(...u); }
      for (let j = 0; j < zs.length - 1; j++) { let run = null; for (let i = 0; i < xs.length - 1; i++) { const cx = (xs[i] + xs[i + 1]) / 2, cz = (zs[j] + zs[j + 1]) / 2, open = holes.some(([a, b, c, d]) => cx > a && cx < b && cz > c && cz < d); if (open) { if (run) fn(...run, zs[j], zs[j + 1]); run = null; } else run = run ? [run[0], xs[i + 1]] : [xs[i], xs[i + 1]]; } if (run) fn(...run, zs[j], zs[j + 1]); } };
    const deckOf = (m, color) => (a, b, c, d) => { m.box((a + b) / 2, F - .1, (c + d) / 2, b - a, .1, d - c, color); K.box((a + b) / 2, 4.45, (c + d) / 2, b - a, .45, d - c, '#c9c6bf'); solid((a + b) / 2, (c + d) / 2, b - a, d - c, 4.45, F); };
    tiles(-65.5, 65.5, 201, 209.5, deckOf(HF, GRANITE)); tiles(-74, 74, 209.5, 269, deckOf(HF, GRANITE)); deckOf(PV, '#bdb2a0')(-74, 74, 269, 278.6);
    for (const s of [-1, 1]) { const p = [[s * 65.5, 201], [s * 65.5, 209.5], [s * 74, 209.5]]; slabTop(HF, p, F, GRANITE); prism(K, p, 4.45, 4.9, '#c9c6bf', { top: false }); solid(s * 69.75, 205.25, 8.5, 8.5, 4.45, F); }

    // ---- the raised road, its ramps and the kerb ----
    for (const s of [-1, 1]) deckOf(PV, '#bdb2a0')(...(s < 0 ? [-74, -66] : [66, 74]), 278.6, 292);
    G.box(0, 4.8, 285.3, 132, .1, 13.4, C.road); K.box(0, 4.3, 285.3, 132, .5, 13.4, '#b7b3aa'); solid(0, 285.3, 132, 13.4, 4.3, 4.9);
    const lane = (x0, z0, x1, z1, y0, y1, n) => { for (let i = 0; i < n; i++) { const t = (i + .5) / n, L = Math.hypot(x1 - x0, z1 - z0) / n * .5, a = Math.atan2(y1 - y0, Math.hypot(x1 - x0, z1 - z0)); P.box(lerp(x0, x1, t), lerp(y0, y1, t) - .01, lerp(z0, z1, t), Math.abs(x1 - x0) > 1 ? L : .16, .03, Math.abs(x1 - x0) > 1 ? .16 : L, C.cream, 0, -a); } };
    lane(-54, 286.5, 54, 286.5, 4.91, 4.91, 18); for (let i = 0; i < 9; i++) P.box(-52 + i * 13, 4.9, 280, .14, .02, 2.4, C.cream);
    for (const x of [-60, 60]) {
      G.box(x, 4.8, 296, 11, .1, 8.02, C.road); K.box(x, 0, 296, 11.6, 4.8, 8, '#b7b3aa'); solid(x, 296, 11.6, 8, 0, 4.9);
      G.skin((i, j) => [x + (j - .5) * 11, lerp(4.9, .075, i / 19 < 1 ? i / 19 : 1), 300 + i * 2], 19, 1, C.road, { ref: [x, -30, 319] }); solid(x, 319, 11.6, 38, -3, 4.9, 0, -4.82); lane(x, 292, x, 300, 4.91, 4.91, 2); lane(x, 300, x, 337, 4.92, .22, 9);
      for (const s of [-1, 1]) { const e = x + s * 5.65, a = Math.atan2(4.82, 38); prism(K, [[e - .15, 292], [e + .15, 292], [e + .15, 300], [e - .15, 300]], 0, 5.9, '#c6c2b8'); K.box(e, 4.9, 296, .5, .16, 8, '#d6d2c8');
        face(K, [[e + s * .15, -.5, 300], [e + s * .15, -.5, 340], [e + s * .15, .85, 338], [e + s * .15, 5.9, 300]], [s, 0, 0], lin('#c6c2b8')); face(K, [[e - s * .15, 4, 300], [e - s * .15, -.5, 338], [e - s * .15, .95, 338], [e - s * .15, 5.9, 300]], [-s, 0, 0], lin('#c6c2b8')); face(K, [[e - .15, 5.9, 300], [e + .15, 5.9, 300], [e + .15, .95, 338], [e - .15, .95, 338]], [0, 1, 0], lin('#d6d2c8')); face(K, [[e - .15, -.5, 338], [e + .15, -.5, 338], [e + .15, .95, 338], [e - .15, .95, 338]], [0, 0, 1], lin('#c6c2b8'));
        solid(e, 296, .35, 8, 0, 5.9); solid(e, 319, .35, 38, 0, 5.9, 0, -4.95); for (let z = 294; z < 338; z += 3) { const y = z < 300 ? 5.9 : lerp(5.9, .95, (z - 300) / 38); ST.box(e, y - .05, z, .05, .42, .05, STEEL); } ST.box(e, 6.28, 296, .07, .07, 8, STEEL); ST.box(e, 6.28 - 2.47, 319, .07, .07, 38.3, STEEL, 0, a); }
    }
    // outer edge of the deck, with a break where each ramp joins
    for (const [a, b] of [[-74, -65.8], [-54.2, 54.2], [65.8, 74]]) { K.box((a + b) / 2, 4.3, 292.15, b - a, 1.5, .3, '#c6c2b8'); solid((a + b) / 2, 292.15, b - a, .35, 4.3, 5.9); ST.box((a + b) / 2, 6.24, 292.15, b - a, .07, .07, STEEL); for (let x = a + 1; x < b; x += 3) ST.box(x, 5.8, 292.15, .05, .46, .05, STEEL); }
    for (const s of [-1, 1]) { K.box(s * 74.1, 4.3, 280.6, .3, 1.5, 23, '#c6c2b8'); solid(s * 74.1, 280.6, .35, 23, 4.3, 5.9); ST.box(s * 74.1, 6.24, 280.6, .07, .07, 23, STEEL); }
    K.box(0, 4.9, 278.7, 148, .12, .24, '#d6d2c8');
    for (let x = -70; x <= 70; x += 4) if (![-38, 0, 38].some(d => Math.abs(d - x) < 3)) { ST.cyl(x, F, 277.6, .08, .08, .9, STEEL, 8); solid(x, 277.6, .2, .2, F, F + .9); }
    for (let x = -66; x <= 66; x += 12) for (const z of [281.3, 291.4]) if (Math.abs(Math.abs(x) - 30) > 5 || z < 285) { K.cyl(x, 0, z, .42, .42, 4.35, '#c9c6bf', 14); solid(x, z, .8, .8, 0, 4.4); }

    // ---- concourses ----
    for (const a of arms) {
      const h = hub(a), rect = (c0, c1, a1) => clip([a.at(-14, c0), a.at(a1, c0), a.at(a1, c1), a.at(-14, c1)], [h]), mid = (a.len + a.start(0)) / 2;
      slabTop(CP, rect(-5.94, 5.94, a.len), F + .002, '#ffffff'); prism(K, rect(-HALF, HALF, a.len), 4.45, 4.95, '#c9c6bf', { top: false }); const [mx, mz] = a.at(a.len / 2 - 2, 0); solid(mx, mz, 12, a.len + 4, 4.45, F, a.ry);
      // service level under it
      prism(WL, rect(-5, 5, a.len - 1.2), -.4, 4.45, '#b3a385', { top: false, under: false }); solid(...a.at(a.len / 2 - 1, 0), 10, a.len, 0, 4.45, a.ry);
      WL.at(a.x, 0, a.z, a.ry); S.at(a.x, 0, a.z, a.ry); X.at(a.x, 0, a.z, a.ry); ST.at(a.x, 0, a.z, a.ry);
      for (const s of [-1, 1]) for (let i = 0; i < 5; i++) { const t = 12 + i * 7.4; if (i % 2) { S.box(s * 5.03, 0, t, .1, 2.3, 1.2, '#48555b'); } else { S.box(s * 5.02, 1.2, t, .1, 2, 3.6, '#3a4348'); for (let q = 0; q < 9; q++) X.box(s * 5.08, 1.28 + q * .22, t, .1, .05, 3.6, '#8f8467'); } }
      WL.at(); S.at(); X.at(); ST.at();
      const ends = c => [a.at(a.start(c), c), a.at(a.len, c)];
      for (const c of [-HALF, HALF]) { const [p, q] = ends(c); glazed(p, q, F, 9.7, { step: 2.4, row: 2.35 }); const L = Math.hypot(q[0] - p[0], q[1] - p[1]), n = Math.floor(L / 4.8);
        for (let i = 0; i < n; i++) { const f = t => [lerp(p[0], q[0], t / L), lerp(p[1], q[1], t / L)], t0 = (L - n * 4.8) / 2 + i * 4.8; { const [x, z] = f(t0); RF.at(x, 0, z, a.ry).box(0, F, 0, .34, 4.75, .34, WHITE).at(); }
          if (i % 2 === (c < 0 ? 0 : 1)) for (const off of [-.24, -.32]) { const o = Math.sign(c) * off, [x0, z0] = f(t0 + .3), [x1, z1] = f(t0 + 4.5), nx = a.wx * o, nz = a.wz * o; face(J, [[x0 + nx, 5.95, z0 + nz], [x1 + nx, 5.95, z1 + nz], [x1 + nx, 9.5, z1 + nz], [x0 + nx, 9.5, z0 + nz]], [-a.wx * Math.sign(c), 0, -a.wz * Math.sign(c)], lin(off < -.3 ? '#a8804c' : '#8f6a3c'), 0, 0, [[0, 0], [4.2 / 1.05, 0], [4.2 / 1.05, 3.55 / 1.82], [0, 3.55 / 1.82]]); } } }
      glazed(a.at(a.len, -HALF), a.at(a.len, HALF), F, 9.7, { step: 2.4, row: 2.35 });
      for (const s of [-1, 1]) { const top = rect(...(s < 0 ? [-7.2, -.9] : [.9, 7.2]), a.len + 1.3); prism(RF, top, 9.95, 10.75, WHITE); solid(...a.at(a.len / 2, s * 4), 6.4, a.len + 2.6, 9.7, 10.8, a.ry);
        const planes = [h, [-a.ux, -a.uz, -(a.x * a.ux + a.z * a.uz + a.len + 1.3)], [a.wx * s, a.wz * s, (a.x * a.wx + a.z * a.wz) * s + .9], [-a.wx * s, -a.wz * s, -(a.x * a.wx + a.z * a.wz) * s - 7.2]];
        for (let i = -9; i < a.len / 2.4 * 2 + 4; i++) for (let j = 0; j < 5; j++) { const u = i * 1.2, c = s * (.9 + (j + (i & 1) * .5) * 1.575), p = clip([a.at(u - 1.2, c), a.at(u, c - .7875), a.at(u + 1.2, c), a.at(u, c + .7875)], planes); if (p) level(CO, p, 9.7, .10, .28, { dot: Math.abs(area(p)) > 1.5 ? .10 : 0, glow: .42, dusk: 1.2 }); }
        RF.at(a.x, 0, a.z, a.ry).box(-s * .94, 9.7, a.len / 2 + 1, .08, 1.05, a.len + 2 + 2, WHITE).at(); }
      GL.at(a.x, 0, a.z, a.ry).box(0, 10.6, a.len / 2 + .6, 1.8, .04, a.len + 1.4, '#dfeef2').at(); RF.at(a.x, 0, a.z, a.ry); for (let t = a.north ? 1 : 0; t < a.len + 1; t += 1.2) RF.box(0, 9.75, t, 1.8, .75, .07, WHITE); RF.box(0, 9.7, a.len + 1.2, 1.9, 1.05, .2, WHITE); RF.at();
    }

    Object.assign(kit, { tiles, portal }); Interior.build(kit);

    // ---- into the scene ----
    const lattice = latticeTexture(), jm = shown('jali', lattice, 'diffuseColor.a=texture2D(aMap,vW).a;', { side: T.DoubleSide, rough: .55, more: { alphaTest: .5 } }); jm.alphaToCoverage = true;
    mats.jali = jm; mats.signs = shown('signs', asTexture(atlas), 'vec3 am=texture2D(aMap,vW).rgb;diffuseColor.rgb=am;glowAdd=am*(.30+uNight*.35);'); mats.art = shown('art', artTexture(), 'vec3 am=texture2D(aMap,vW).rgb;diffuseColor.rgb=am;float sp=hh(floor(vW*vec2(292.,292.)));rAdd-=.25*step(.9,sp);glowAdd=am*(.10+uNight*.10);', { rough: .45 });
    mats.carpet = shown('carpet', carpetTexture(), 'diffuseColor.rgb=texture2D(aMap,vP.xz*.40).rgb*(.95+.5*sm.a);', { tex: Look.tex.cloth, scale: 3, rough: .95, bump: .5, rv: 0 });
    const add = (m, mat, cast = true, receive = true) => { if (!m.p.length) return null; const o = m.p.length > 2e5 ? m.split(mat, 52, cast, receive) : m.mesh(mat, cast, receive); scene.add(o); return o; };
    const jali = J.mesh(mats.jali); scene.add(jali); jali.customDepthMaterial = new T.MeshDepthMaterial({ depthPacking: T.RGBADepthPacking, map: Object.assign(lattice.clone(), { colorSpace: T.NoColorSpace }), alphaTest: .5 });
    add(S, mats.solid); add(X, mats.satin, false); add(ST, mats.satin); add(RF, mats.solid); add(HF, mats.hall, false); add(K, mats.wall); add(PV, mats.pave); add(WL, mats.wall); add(WD, mats.wood); add(G, mats.ground, false); add(P, mats.paint, false); add(E, mats.strip, false, false); add(TR, mats.trim); add(CP, mats.carpet, false); add(SG, mats.signs, false); add(AR, mats.art, false); add(CO, mats.coffer, false); add(SL, mats.slab, false); add(BT, mats.belt, false);
    const gl = GL.mesh(mats.pane, false, false); scene.add(gl); gl.renderOrder = 4; shared.hide = [jali, gl, ...world.hide];
  }

  // ---------- each frame: carved coffers near the eye, painted ones further off ----------
  const mt = new T.Matrix4();
  function draw(cam, quality) {
    if (!world.near) return; let n = 0, f = 0; const reach = [0, 34, 48][quality], p = cam.position;
    for (const [x, z] of world.spots) { mt.makeTranslation(x, 0, z); if (p.y > 4 && p.y < 30 && Math.hypot(p.x - x, p.z - z, (p.y - H) * .7) < reach) world.near.setMatrixAt(n++, mt); else world.far.setMatrixAt(f++, mt); }
    world.near.count = n; world.far.count = f; world.near.instanceMatrix.needsUpdate = world.far.instanceMatrix.needsUpdate = true;
  }

  // ---------- where am I ----------
  const armAt = (x, z, m = 0) => arms.findIndex(a => { const [u, c] = a.local(x, z); return Math.abs(c) < HALF + m && u < a.len + m && (a.north ? u > 0 : x * a.side > 74); });
  function place(x, z, y = 0) {
    if (y > 4.4 && y < 9.6) { const k = armAt(x, z); if (k >= 0) return 'Concourse ' + 'ABCD'[k]; }
    if (Math.abs(x) > 77 || z < 199 || z > 293) return '';
    if (y > 17) return 'Terminal roof';
    if (y < 4.4) return z > 269 ? 'Arrivals kerb' : z > 252 ? 'Arrivals hall' : z > 226 ? 'Baggage claim' : 'Baggage hall';
    return z > 269 ? 'Departures kerb' : z > 242 ? 'Check-in hall' : z > 228 ? 'Security' : 'Departure lounge';
  }
  const indoors = (x, z, y = 1) => y < 17 && (Math.abs(x) < 74 && z > 201 && z < 269 || y > 4.4 && armAt(x, z) >= 0);
  return { build, draw, place, indoors, plan, arms, world, F, face, lin, picture, label, canvas, asTexture, shown, clip, level, ART, WHITE, STEEL, DARK, STONE, BRASS, GRANITE, lerp, clamp };
})();
