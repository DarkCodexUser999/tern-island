// Tern Island: the people themselves. Bodies, faces, hands and clothes are sculpted from smoothly blended
// shapes when the game loads, then tied to a skeleton so they bend like cloth and skin instead of hinges.
const People = (() => {
  const T = THREE, { curve } = Models, { mats } = Look, PI = Math.PI, TAU = PI * 2, abs = Math.abs, hyp = Math.hypot;
  const clamp = (v, a, b) => v < a ? a : v > b ? b : v, lerp = (a, b, t) => a + (b - a) * t;
  const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); }, bell = (d, s) => Math.exp(-(d * d) / (s * s));

  // ---------- sculpting: distance to a shape, blends between shapes, and a skin over the result ----------
  const smin = (a, b, k) => { const h = Math.max(k - abs(a - b), 0) / k; return Math.min(a, b) - h * h * k * .25; }, smax = (a, b, k) => -smin(-a, -b, k);
  const ball = (x, y, z, cx, cy, cz, rx, ry, rz) => { const a = (x - cx) / rx, b = (y - cy) / ry, c = (z - cz) / rz, k0 = Math.sqrt(a * a + b * b + c * c), p = a / rx, q = b / ry, r = c / rz, k1 = Math.sqrt(p * p + q * q + r * r); return k1 < 1e-5 ? -Math.min(rx, ry, rz) : k0 * (k0 - 1) / k1; };
  const limb = (x, y, z, ax, ay, az, bx, by, bz, ra, rb) => { const ux = bx - ax, uy = by - ay, uz = bz - az, px = x - ax, py = y - ay, pz = z - az, t = clamp((px * ux + py * uy + pz * uz) / (ux * ux + uy * uy + uz * uz), 0, 1), a = px - ux * t, b = py - uy * t, c = pz - uz * t; return Math.sqrt(a * a + b * b + c * c) - (ra + (rb - ra) * t); };
  const hash = (i, j, k) => { let h = Math.imul(i, 374761393) ^ Math.imul(j, 668265263) ^ Math.imul(k, 1274126177); h = Math.imul(h ^ h >>> 13, 1103515245); return ((h ^ h >>> 16) >>> 0) / 4294967296; };
  function n3(x, y, z) {
    const i = Math.floor(x), j = Math.floor(y), k = Math.floor(z); let u = x - i, v = y - j, w = z - k; u = u * u * (3 - 2 * u); v = v * v * (3 - 2 * v); w = w * w * (3 - 2 * w);
    const e = q => lerp(lerp(hash(i, j, q), hash(i + 1, j, q), u), lerp(hash(i, j + 1, q), hash(i + 1, j + 1, q), u), v); return lerp(e(k), e(k + 1), w);
  }
  function sculpt(d, [x0, y0, z0, x1, y1, z1], h) {
    const nx = Math.ceil((x1 - x0) / h) + 2, ny = Math.ceil((y1 - y0) / h) + 2, nz = Math.ceil((z1 - z0) / h) + 2, sy = nx, sz = nx * ny, V = new Float32Array(nx * ny * nz), B = 4;
    for (let k = 0; k < nz; k += B) for (let j = 0; j < ny; j += B) for (let i = 0; i < nx; i += B) {
      const c = d(x0 + (i + 1.5) * h, y0 + (j + 1.5) * h, z0 + (k + 1.5) * h), far = abs(c) > 4.6 * h;
      for (let kk = k; kk < Math.min(nz, k + B); kk++) for (let jj = j; jj < Math.min(ny, j + B); jj++) for (let ii = i; ii < Math.min(nx, i + B); ii++) V[ii + jj * sy + kk * sz] = far ? c : d(x0 + ii * h, y0 + jj * h, z0 + kk * h);
    }
    const P = [], I = [], cell = new Int32Array(V.length).fill(-1), E = [[0, 1], [2, 3], [4, 5], [6, 7], [0, 2], [1, 3], [4, 6], [5, 7], [0, 4], [1, 5], [2, 6], [3, 7]], v = new Float64Array(8);
    for (let k = 0; k < nz - 1; k++) for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
      const o = i + j * sy + k * sz; let m = 0; for (let q = 0; q < 8; q++) { v[q] = V[o + (q & 1) + (q >> 1 & 1) * sy + (q >> 2) * sz]; if (v[q] < 0) m |= 1 << q; }
      if (m === 0 || m === 255) continue; let ax = 0, ay = 0, az = 0, n = 0;
      for (const [a, b] of E) if ((v[a] < 0) !== (v[b] < 0)) { const t = v[a] / (v[a] - v[b]); ax += (a & 1) + ((b & 1) - (a & 1)) * t; ay += (a >> 1 & 1) + ((b >> 1 & 1) - (a >> 1 & 1)) * t; az += (a >> 2) + ((b >> 2) - (a >> 2)) * t; n++; }
      cell[o] = P.length / 3; P.push(x0 + (i + ax / n) * h, y0 + (j + ay / n) * h, z0 + (k + az / n) * h);
    }
    for (let k = 1; k < nz - 1; k++) for (let j = 1; j < ny - 1; j++) for (let i = 1; i < nx - 1; i++) {
      const o = i + j * sy + k * sz, s = V[o] < 0; for (const [st, p, q] of [[1, sy, sz], [sy, sz, 1], [sz, 1, sy]]) if (s !== V[o + st] < 0) { const a = cell[o], b = cell[o - p], c = cell[o - p - q], e = cell[o - q]; if (a < 0 || b < 0 || c < 0 || e < 0) continue; s ? I.push(a, b, c, a, c, e) : I.push(a, c, b, a, e, c); }
    }
    // settle every point exactly on the surface
    const N = new Float32Array(P.length), e = h * .3; for (let q = 0; q < P.length; q += 3) for (let r = 0; r < 3; r++) {
      const x = P[q], y = P[q + 1], z = P[q + 2]; let gx = d(x + e, y, z) - d(x - e, y, z), gy = d(x, y + e, z) - d(x, y - e, z), gz = d(x, y, z + e) - d(x, y, z - e); const l = hyp(gx, gy, gz) || 1; gx /= l; gy /= l; gz /= l;
      if (r < 2) { const s = clamp(d(x, y, z) / Math.max(.4, l / (2 * e)), -h * .6, h * .6); P[q] -= gx * s; P[q + 1] -= gy * s; P[q + 2] -= gz * s; } else { N[q] = gx; N[q + 1] = gy; N[q + 2] = gz; }
    }
    return { p: P, n: N, i: I };
  }
  // where a line from a to b first meets a shape
  const hit = (d, ax, ay, az, bx, by, bz, off = 0) => { const n = 40, at = t => d(ax + (bx - ax) * t, ay + (by - ay) * t, az + (bz - az) * t); for (let i = 1; i <= n; i++) if (at(i / n) < off) { let lo = (i - 1) / n, hi = i / n; for (let k = 0; k < 12; k++) { const m = (lo + hi) / 2; at(m) < off ? hi = m : lo = m; } return [ax + (bx - ax) * hi, ay + (by - ay) * hi, az + (bz - az) * hi]; } return [bx, by, bz]; };

  // ---------- skeleton at rest: arms held out a little, feet apart ----------
  const B = { pelvis: 0, spine: 1, chest: 2, neck: 3, head: 4, clav: 5, upper: 7, fore: 9, hand: 11, thigh: 13, shin: 15, foot: 17, toe: 19, curl: 21 }, BONES = 23;
  const ARM = { x: .168, y: 1.412, z: -.01, s: Math.sin(.663), c: Math.cos(.663), up: .305, lo: .255 }, LEG = { x: .09, y: .945, s: Math.sin(.087), c: Math.cos(.087), up: .435, lo: .43 };
  const armU = (x, y) => (x - ARM.x) * ARM.s - (y - ARM.y) * ARM.c, armV = (x, y) => (x - ARM.x) * ARM.c + (y - ARM.y) * ARM.s, legU = (x, y) => (x - LEG.x) * LEG.s - (y - LEG.y) * LEG.c, legV = (x, y) => (x - LEG.x) * LEG.c + (y - LEG.y) * LEG.s;
  const put = (m, i, w) => { if (w > .003) m[i] = (m[i] || 0) + w; };
  function trunk(m, x, y, z, k) {
    const a = smooth(1.0, 1.14, y), b = smooth(1.16, 1.34, y), c = smooth(1.485, 1.545, y), e = smooth(1.565, 1.615, y + Math.max(z, -.02) * .55), cl = smooth(.045, .13, abs(x)) * smooth(1.34, 1.43, y) * (1 - c) * .75;
    put(m, B.pelvis, k * (1 - a)); put(m, B.spine, k * a * (1 - b)); put(m, B.chest, k * b * (1 - c) * (1 - cl)); put(m, B.clav + (x < 0 ? 1 : 0), k * b * (1 - c) * cl); put(m, B.neck, k * c * (1 - e)); put(m, B.head, k * c * e);
  }
  function armW(m, x, y, z) {
    const i = x < 0 ? 1 : 0, ax = abs(x), u = armU(ax, y), v = armV(ax, y), q = hyp(v, z - ARM.z), late = .09 * smooth(0, -.06, v) * smooth(.2, .1, u), wide = .06 * smooth(.1, .2, u), w = smooth(-.045 + late, .075 + late, u) * smooth(.092 + wide, .064 + wide, q);
    const el = smooth(-.05, .05, u - ARM.up), wr = smooth(-.03, .015, u - ARM.up - ARM.lo); put(m, B.upper + i, w * (1 - el)); put(m, B.fore + i, w * el * (1 - wr)); put(m, B.hand + i, w * el * wr); return w;
  }
  function legW(m, x, y, z, k, mix = .014) {
    const u = legU(abs(x), y), hip = smooth(-.075, .085, u), kn = smooth(-.06, .06, u - LEG.up), an = smooth(-.03, .02, u - LEG.up - LEG.lo), L = smooth(-mix, mix, x);
    for (const i of [0, 1]) { const w = k * hip * (i ? 1 - L : L); put(m, B.thigh + i, w * (1 - kn)); put(m, B.shin + i, w * kn * (1 - an)); put(m, B.foot + i, w * kn * an); } return k * hip;
  }
  const W = {
    top: (x, y, z) => { const m = {}, a = armW(m, x, y, z); trunk(m, x, y, z, 1 - a); return m; }, legs: (x, y, z) => { const m = {}, a = legW(m, x, y, z, 1); put(m, B.pelvis, 1 - a); return m; },
    kurta: (x, y, z) => { const m = {}, a = armW(m, x, y, z), k = smooth(1, .84, y) * (1 - a), l = legW(m, x, y, z, k, .075); put(m, B.pelvis, k - l); trunk(m, x, y, z, 1 - a - k); return m; },
    trunk: (x, y, z) => { const m = {}; trunk(m, x, y, z, 1); return m; }, head: () => ({ [B.head]: 1 })
  };

  // ---------- building up a part ----------
  class Form {
    constructor(weigh, place) { this.p = []; this.n = []; this.c = []; this.u = []; this.i = []; this.b = []; this.w = []; this.f = []; this.at(weigh, place); }
    // which bones move what is added next, and where it goes
    at(weigh, place = null) { this.weigh = weigh; this.place = place; this.flip = place && place.determinant() < 0; this.nm = place && new T.Matrix3().getNormalMatrix(place); return this; }
    put(P, N, U, I, colour) {
      const base = this.p.length / 3, k = new T.Color(), fn = typeof colour === 'function', v = new T.Vector3(); if (!fn) k.set(colour);
      for (let i = 0; i < P.length; i += 3) {
        const x = P[i], y = P[i + 1], z = P[i + 2], c = fn ? colour(x, y, z) : null; v.set(x, y, z); if (this.place) v.applyMatrix4(this.place); this.p.push(v.x, v.y, v.z);
        if (this.weigh) { let m = Object.entries(this.weigh(x, y, z)).sort((a, b) => b[1] - a[1]).slice(0, 4), s = m.reduce((t, e) => t + e[1], 0) || 1; for (let q = 0; q < 4; q++) { this.b.push(m[q] ? +m[q][0] : 0); this.w.push(m[q] ? m[q][1] / s : 0); } this.f.push(abs(v.x) < .24 && v.y > .8 && v.y < 1.5 ? .35 + .75 * bell(v.y - 1.1, .17) : v.y > 1.5 ? .25 : .42); }
        v.set(N[i], N[i + 1], N[i + 2]); if (this.nm) v.applyMatrix3(this.nm).normalize(); this.n.push(v.x, v.y, v.z);
        if (c) this.c.push(c[0], c[1], c[2]); else this.c.push(k.r, k.g, k.b); this.u.push(U ? U[i / 3 * 2] : 0, U ? U[i / 3 * 2 + 1] : 0);
      }
      const n = I ? I.length : P.length / 3; for (let j = 0; j < n; j += 3) { const a = base + (I ? I[j] : j), b = base + (I ? I[j + 1] : j + 1), c = base + (I ? I[j + 2] : j + 2); this.flip ? this.i.push(a, c, b) : this.i.push(a, b, c); } return this;
    }
    add(g, colour = '#fff') { return this.put(g.attributes.position.array, g.attributes.normal.array, g.attributes.uv && g.attributes.uv.array, g.index && g.index.array, colour); }
    sculpt(d, box, h, colour = '#fff') { const s = sculpt(d, box, h); return this.put(s.p, s.n, null, s.i, colour); }
    // surface from f(row, column); the way it faces is worked out from its middle, or from a point given as inside
    skin(f, nu, nv, colour, { wrap: w = true, cap = false, inside } = {}) {
      const cols = w ? nv : nv + 1, pts = [], uv = [], idx = [];
      for (let s = 0; s <= nu; s++) for (let t = 0; t < cols; t++) { pts.push(...f(s, t)); uv.push(t / nv, s / nu); }
      for (let s = 0; s < nu; s++) for (let t = 0; t < nv; t++) { const a = s * cols + t, b = s * cols + (t + 1) % cols; idx.push(a, a + cols, b + cols, a, b + cols, b); }
      const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pts, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals();
      const n = g.attributes.normal, mid = s => { const m = [0, 0, 0]; for (let t = 0; t < cols; t++) for (let k = 0; k < 3; k++) m[k] += pts[(s * cols + t) * 3 + k] / cols; return m; };
      let out = 0; for (let s = 0; s <= nu; s++) { const m = inside || mid(s); for (let t = 0; t < cols; t++) { const k = s * cols + t; out += (pts[k * 3] - m[0]) * n.getX(k) + (pts[k * 3 + 1] - m[1]) * n.getY(k) + (pts[k * 3 + 2] - m[2]) * n.getZ(k); } }
      if (out < 0) { for (let k = 0; k < idx.length; k += 3) [idx[k + 1], idx[k + 2]] = [idx[k + 2], idx[k + 1]]; g.setIndex(idx); for (let k = 0; k < n.count; k++) n.setXYZ(k, -n.getX(k), -n.getY(k), -n.getZ(k)); }
      this.add(g, colour);
      if (cap) for (const s of [0, nu]) {
        const c = mid(s), q = mid(s ? nu - 1 : 1), d = new T.Vector3(c[0] - q[0], c[1] - q[1], c[2] - q[2]).normalize(), e = new T.BufferGeometry(), v = [...c], ix = [], up = [d.x, d.y, d.z];
        for (let t = 0; t < cols; t++) { v.push(pts[(s * cols + t) * 3], pts[(s * cols + t) * 3 + 1], pts[(s * cols + t) * 3 + 2]); up.push(d.x, d.y, d.z); }
        const a = new T.Vector3(v[3] - c[0], v[4] - c[1], v[5] - c[2]), b = new T.Vector3(v[6] - c[0], v[7] - c[1], v[8] - c[2]), front = a.cross(b).dot(d) > 0;
        for (let t = 0; t < cols; t++) { const i = 1 + t, j = 1 + (t + 1) % cols; front ? ix.push(0, i, j) : ix.push(0, j, i); }
        e.setAttribute('position', new T.Float32BufferAttribute(v, 3)); e.setAttribute('normal', new T.Float32BufferAttribute(up, 3)); e.setIndex(ix); this.add(e, colour);
      }
      return this;
    }
    // rows of [height, half width, half depth, z, x], lowest first, drawn as a smooth tube
    tube(rows, colour, { seg = 18, n = 8, sq = 2, cap = false } = {}) {
      const R = rows.map(r => [r[0], r[1], r[2], r[3] || 0, r[4] || 0]), y0 = R[0][0], y1 = R[R.length - 1][0];
      return this.skin((s, t) => { const y = lerp(y0, y1, s / n), [rx, rz, z, x] = curve(R, y), a = t / seg * TAU, ca = Math.cos(a), sa = Math.sin(a), k = (abs(ca) ** sq + abs(sa) ** sq) ** (-1 / sq); return [x + ca * rx * k, y, z + sa * rz * k]; }, n, seg, colour, { cap });
    }
    ball(x, y, z, a, b, c, colour, seg = 12) { return this.add(new T.SphereGeometry(1, seg, Math.max(6, seg * .75 | 0)).scale(a, b, c).translate(x, y, z), colour); }
    block(x, y, z, w, h, d, colour, r = .3) { return this.add(new T.RoundedBoxGeometry(w, h, d, 2, Math.min(w, h, d) * r).translate(x, y, z), colour); }
    rod(x, y, z, r1, r2, h, colour, seg = 10, rx = 0, rz = 0) { return this.add(new T.CylinderGeometry(r1, r2, h, seg).rotateX(rx).rotateZ(rz).translate(x, y, z), colour); }
    geometry(instanced = !!this.b.length) {
      const g = instanced ? new T.InstancedBufferGeometry() : new T.BufferGeometry(), A = (n, a, k, C = Float32Array) => g.setAttribute(n, new T.BufferAttribute(new C(a), k));
      A('position', this.p, 3); A('normal', this.n, 3); A('color', this.c, 3); A('wuv', this.u, 2); if (this.b.length) { A('aBone', this.b, 4); A('aWeight', this.w, 4); A('aFat', this.f, 1); } else A('seed', new Float32Array(this.p.length / 3), 1); g.setIndex(this.i); return g;
    }
  }

  // ---------- head ----------
  const MAN = { cheek: 1, jaw: 1, chin: 1, brow: 1, nose: 1, lip: 1, neck: .0545, soft: .6 }, WOMAN = { cheek: .985, jaw: .87, chin: .82, brow: .2, nose: .85, lip: 1.32, neck: .0465, soft: 1 }, BROAD = { ...MAN, cheek: 1.09, jaw: 1.15, nose: 1.16, lip: 1.25, soft: 1.15, neck: .058 }, LEAN = { ...MAN, cheek: .95, jaw: .94, chin: 1.12, nose: 1.26, lip: .8, neck: .052, soft: .25 };
  const upLip = (x, y, z, k) => limb(x, y, z, 0, 1.6362, .0915, .0245, 1.6312, .0812, .0041 * k, .0018), loLip = (x, y, z, k) => limb(x, y, z, 0, 1.6249, .0902, .0212, 1.6287, .0812, .0050 * k, .0022);
  const dome = (x, y, z, o = MAN) => smin(ball(x, y, z, 0, 1.722, -.018, .0765, .0905, .0975), ball(x, y, z, 0, 1.692, .020, .0655 * lerp(1, o.cheek, .6), .072, .0715), .03);
  function face(x, y, z, o = MAN) {
    x = abs(x); let d = dome(x, y, z, o); if (d > .09 && y > 1.6) return d;
    d = smin(d, ball(x, y, z, .0435 * o.cheek, 1.6725, .0405, .0225, .0185, .0295), .028); d = smin(d, ball(x, y, z, 0, 1.634, .034, .0465 * lerp(1, o.jaw, .5), .046, .052), .024);
    const j = Math.min(limb(x, y, z, .058 * o.jaw, 1.66, -.006, .0485 * o.jaw, 1.6185, .004, .0125, .0135), limb(x, y, z, .0485 * o.jaw, 1.6185, .004, .0135 * o.chin, 1.5945, .073, .0135, .0135)); d = smin(d, j, .022);
    d = smin(d, ball(x, y, z, 0, 1.5975, .0785, .0185 * o.chin, .0145, .0135), .012); d = smin(d, ball(x, y, z, .034, 1.6435, .0435, .0185 + .0055 * o.soft, .029, .0245 + .002 * o.soft), .026); d = smin(d, ball(x, y, z, 0, 1.6335, .0655, .0335, .0245, .0275), .016);
    d = smax(d, -ball(Math.max(0, abs(x - .0318) - .005), y, z, 0, 1.6975, .0965, .0150, .0125, .0255), .009); d = smin(d, limb(x, y, z, .006, 1.7095, .0828, .036, 1.7135, .0682, .0078 + .0018 * o.brow, .0072 + .0016 * o.brow), .012);
    let n = limb(x, y, z, 0, 1.7005, .0852, 0, 1.6645, .1055, .0056, .0080 * o.nose); n = smin(n, ball(x, y, z, 0, 1.6618, .1078, .0092 * o.nose, .0088, .0088), .006); n = smin(n, ball(x, y, z, .0112 * o.nose, 1.6590, .0970, .0058 * o.nose, .0060, .0076), .007); d = smin(d, n, .011);
    d = smax(d, -ball(x, y, z, 0, 1.6118, .0975, .019, .0058, .0078), .008); d = smin(d, Math.min(upLip(x, y, z, o.lip), loLip(x, y, z, o.lip)), .0055);
    let e = ball(x, y, z, .0775 + (1.683 - y) * -.06, 1.683, -.014 + (y - 1.683) * -.12, .0078, .0315, .0185); e = smax(e, -ball(x, y, z, .0885, 1.685, -.009, .0072, .0185, .0105), .005); d = smin(d, e, .007);
    let k = limb(x, y, z, 0, 1.46, -.036, 0, 1.63, -.022, o.neck * 1.1, o.neck * .97); k = smin(k, limb(x, y, z, .05, 1.65, -.022, .017, 1.492, .020, .0115, .0105), .02); k = smin(k, limb(x, y, z, 0, 1.5, -.045, .10, 1.452, -.03, .04, .03), .04); d = smin(d, k, .02); return smax(d, 1.44 - y, .004);
  }
  const EYE = { x: .0315, y: 1.6972, z: .0708, r: .0122 };
  const tone = (x, y, z) => {
    const a = abs(x), front = z > .03 ? 1 : 0, lip = z > .07 ? smooth(.0022, -.0006, Math.min(upLip(a, y, z, 1.1), loLip(a, y, z, 1.1))) : 0, part = z > .07 ? bell(y - 1.6306 + a * a * 1.6, .0017) * smooth(.024, .019, a) : 0, nostril = z > .088 ? bell(a - .0062, .0034) * bell(y - 1.6533, .0028) : 0;
    const socket = front * bell(a - .0315, .0165) * bell(y - 1.6985, .0105), blush = front * (bell(a - .044, .019) * bell(y - 1.662, .017) + bell(a, .012) * bell(y - 1.662, .01) * .8) + (a > .07 ? .6 : 0), k = (1 - part * .5) * (1 - nostril * .6) * (1 - socket * .13);
    return [k * (1 - lip * .1), k * (1 - lip * .42 - blush * .09), k * (1 - lip * .38 - blush * .08)];
  };
  function headPart(l) {
    const F = new Form(W.trunk), h = [.0046, .0092, .0205][l], paint = l ? (x, y, z) => { const c = tone(x, y, z), k = 1 - .62 * (z > .06 ? bell(abs(x) - .0315, .011) * bell(y - 1.6975, .0075) : 0); return c.map(v => v * k); } : tone; F.sculpt(face, [-.115, 1.42, -.14, .115, 1.83, .135], h, paint);
    // the same skin pulled onto other faces gives everyone their own
    const g = F.geometry(), P = F.p; for (const [name, o] of [['mA', WOMAN], ['mB', BROAD], ['mC', LEAN]]) { const out = new Float32Array(P.length), d = (x, y, z) => face(x, y, z, o), e = .0015; for (let q = 0; q < P.length; q += 3) { let x = P[q], y = P[q + 1], z = P[q + 2]; for (let r = 0; r < 3; r++) { const v = d(x, y, z), gx = d(x + e, y, z) - v, gy = d(x, y + e, z) - v, gz = d(x, y, z + e) - v, m = hyp(gx, gy, gz) || 1, s = clamp(v, -.006, .006) / m; x -= gx * s; y -= gy * s; z -= gz * s; } out[q] = x - P[q]; out[q + 1] = y - P[q + 1]; out[q + 2] = z - P[q + 2]; } g.setAttribute(name, new T.BufferAttribute(out, 3)); }
    if (l) return g;
    const L = new Form(W.head); for (const s of [-1, 1]) for (const up of [1, -1]) L.skin((i, j) => { const az = lerp(-1.42, 1.42, j / 18), c = Math.max(0, Math.cos(az * 1.08)), edge = up > 0 ? -.03 + .47 * c ** .75 : -.03 - .36 * c ** .85, q = i / 6, el = lerp(edge, up * 1.5, q), r = EYE.r + .0012 + (i === 0 ? -.0009 : 0) + Math.sin(Math.min(1, q * 2.2) * PI) * .0005; return [s * EYE.x + Math.sin(az) * Math.cos(el) * r * 1.09, EYE.y + Math.sin(el) * r, EYE.z + Math.cos(az) * Math.cos(el) * r]; }, 6, 18, (x, y) => { const k = 1 - .3 * bell(y - EYE.y - .0035, .003); return [.95 * k, .84 * k, .82 * k]; }, { wrap: false, inside: [s * EYE.x, EYE.y, EYE.z] });
    return merge(g, L);
  }
  function merge(g, F) { const f = F.geometry(), n = g.attributes.position.count; for (const k of Object.keys(g.attributes)) { const a = g.attributes[k], b = f.attributes[k], out = new Float32Array(a.array.length + f.attributes.position.count * a.itemSize); out.set(a.array); if (b) out.set(b.array, a.array.length); g.setAttribute(k, new T.BufferAttribute(out, a.itemSize)); } g.setIndex([...g.index.array, ...[...f.index.array].map(i => i + n)]); return g; }
  function eyes() {
    const F = new Form(W.head); for (const s of [-1, 1]) {
      const at = (el, az, r) => [s * EYE.x + Math.sin(az) * Math.cos(el) * r * 1.05, EYE.y + Math.sin(el) * r, EYE.z + Math.cos(az) * Math.cos(el) * r], c = { inside: [s * EYE.x, EYE.y, EYE.z] };
      F.skin((i, j) => at(lerp(-.7, .7, i / 8), lerp(-1.4, 1.4, j / 16), EYE.r), 8, 16, (x, y) => { const k = .74 * (1 - .4 * bell(y - EYE.y - .006, .003)); return [k, k * .95, k * .91]; }, { wrap: false, ...c });
      for (const [q, col, g] of [[.5, '#2a1509', 1.008], [.44, '#4a2a14', 1.012], [.2, '#060403', 1.018]]) F.skin((i, j) => { const a = j / 18 * TAU, r = i / 3 * q; return at(Math.sin(a) * r + .02, Math.cos(a) * r, EYE.r * g); }, 3, 18, col, c);
      F.skin((i, j) => { const az = lerp(-1.36, 1.36, j / 16), e = -.03 + .47 * Math.max(0, Math.cos(az * 1.08)) ** .75; return at(e - .03 + i * .10, az, EYE.r + .0021 + i * .0008); }, 1, 16, '#120c09', { wrap: false, ...c });
    }
    F.skin((i, j) => { const u = j / 14 * 2 - 1, x = u * .0238; return onFace(x, 1.6304 + x * x * 1.6 + (i - .5) * .0021 * (1 - u * u * .75), .0007); }, 1, 14, '#3d1a14', { wrap: false, inside: [0, 1.63, 0] });
    return F.geometry();
  }
  const onFace = (x, y, off) => hit(face, x, y, .16, x, y, 0, off);
  const brows = thick => { const F = new Form(W.head); for (const s of [-1, 1]) F.skin((i, j) => { const u = j / 12, x = s * lerp(.0115, .0495, u), y = 1.7125 + Math.sin(u * 2.4) * .0048 - u * u * .0045 + (i / 3 - .5) * lerp(thick, thick * .35, u) * smooth(-.12, .16, u); const p = onFace(x, y, .0004 + .0009 * (1 - abs(i / 3 - .5) * 1.7)); return p; }, 3, 12, '#fff', { wrap: false, inside: [0, 1.71, 0] }); return F.geometry(); };
  function beard() {
    const F = new Form(W.head), top = [[-.05, 1.690], [.05, 1.688], [.16, 1.667], [.3, 1.648], [.5, 1.6345], [.7, 1.6255], [.86, 1.6165], [1, 1.613]], low = [[-.05, 1.632], [.05, 1.626], [.3, 1.607], [.7, 1.589], [1, 1.572]]; F.skin((s, t) => { const a = lerp(-.02, PI + .02, t / 46), f = Math.sin(a), y1 = curve(top, f)[0], q = s / 10, y = lerp(curve(low, f)[0], y1, q); return hit(face, Math.cos(a) * .15, y - .012 * (1 - q), Math.sin(a) * .15 + .005, 0, y + .008 * (1 - q), .01, .0042 * smooth(0, .2, q) * smooth(1, .55, q) + .0005); }, 10, 46, '#fff', { wrap: false, inside: [0, 1.62, 0] });
    F.skin((s, t) => { const x = lerp(-.0265, .0265, t / 16), y = 1.6448 + (s / 4 - .5) * .0080 * (1 - abs(x) * 20) - abs(x) * .16; return onFace(x, y, .0005 + .0017 * (1 - abs(s / 4 - .5) * 1.6)); }, 4, 16, '#fff', { wrap: false, inside: [0, 1.62, 0] }); return F.geometry();
  }

  // hair grows from the scalp down to a hairline, given by angle round the head: 0 is the front, pi is the back
  const LINE = {
    short: [[0, .67], [.3, .70], [.55, .66], [.8, .44], [1.02, .14], [1.2, -.12], [1.36, -.08], [1.52, .13], [1.78, .06], [1.98, -.28], [2.3, -.66], [2.7, -.86], [PI, -.90]],
    long: [[0, .69], [.3, .70], [.55, .62], [.8, .34], [1.0, .02], [1.12, -.15], [PI, -.15]], up: [[0, .69], [.3, .72], [.55, .68], [.8, .46], [1.02, .18], [1.25, -.02], [1.52, .10], [1.8, .02], [2.0, -.3], [2.4, -.6], [PI, -.72]],
    wrap: [[0, .62], [.35, .58], [.6, .44], [.85, .12], [1.0, -.15], [PI, -.15]], cap: [[0, .42], [.8, .36], [1.6, .28], [PI, .1]]
  };
  const HC = [0, 1.705, -.014], scalp = (dx, dy, dz) => { let lo = .04, hi = .16; for (let i = 0; i < 14; i++) { const m = (lo + hi) / 2; dome(dx * m, HC[1] + dy * m, HC[2] + dz * m) < 0 ? lo = m : hi = m; } return lo; };
  function mane(line, l, { thick = .01, side = .5, clump = .3, hang = 0, part = 0, wild = 0, colour = '#fff', seg = 0, tuck = .1, quiff = 0 } = {}) {
    const nu = [22, 11, 6][l], nv = seg || [64, 28, 12][l], F = new Form(hang ? W.trunk : W.head);
    return F.skin((s, t) => {
      const a = t / nv * TAU - PI, ph = abs(a), sx = Math.sin(a), cz = Math.cos(a), edge = curve(LINE[line], ph)[0] + (l < 2 ? Math.sin(a * 23) * .012 * (1 + wild) + Math.sin(a * 41 + 1) * .010 : 0), len = hang * smooth(.98, 1.3, ph) * (1 - tuck * Math.sin(a * 9) * .3), q = s / nu, cut = len > 0 ? .55 : 1, u = Math.min(1, q / cut), el = lerp(PI / 2, edge, u ** .92);
      const ce = Math.cos(el), dx = sx * ce, dy = Math.sin(el), dz = cz * ce, wave = clump * (Math.sin(a * 11 + q * 7) * .5 + Math.sin(a * 27 - q * 5) * .35 + Math.sin(a * 5 + q * 13) * .4 * wild), top = smooth(.1, 1.1, el), th = thick * lerp(side, 1, top) * (1 + wave) * (len > 0 ? 1 : lerp(1, .22, smooth(.72, 1, q))) * (1 - part * .75 * bell(sx * ce - .30, .06) * (cz > -.2 ? 1 : 0) * top), r = scalp(dx, dy, dz) + th + quiff * bell(a + .25, .75) * smooth(.45, .95, el) * smooth(1.5, 1.05, el) * (1 + .25 * Math.sin(a * 9 + q * 6));
      let x = dx * r, y = HC[1] + dy * r, z = HC[2] + dz * r; if (len > 0 && q > cut) { const f = (q - cut) / (1 - cut), k = Math.sin(f * PI); y -= len * f; x *= 1 - k * .10 + f * .10; z = z < 0 ? z * (1 - k * .18) - f * f * .018 : lerp(z, z * .5 + .004, f); } return [x, y, z];
    }, nu, nv, colour).geometry();
  }
  const HAIR = {
    short: l => mane('short', l, { thick: .022, side: .36, clump: .22, quiff: .013 }), crop: l => mane('short', l, { thick: .0065, side: .6, clump: .08 }), full: l => mane('short', l, { thick: .032, side: .5, clump: .28, wild: .6, quiff: .010 }), curly: l => mane('short', l, { thick: .034, side: .75, clump: .16, wild: 1.6 }),
    long: l => mane('long', l, { thick: .015, side: .8, clump: .12, hang: .27, part: 1 }), bob: l => mane('long', l, { thick: .017, side: .95, clump: .12, hang: .125, part: 1 }),
    bun: l => { const g = mane('up', l, { thick: .009, side: .7, clump: .1 }); return l > 1 ? g : merge(g, new Form(W.head).ball(0, 1.752, -.118, .036, .034, .030, '#e8e8e8', 16)); },
    tail: l => { const g = mane('up', l, { thick: .01, side: .7, clump: .1 }); return merge(g, new Form(W.trunk).tube([[1.45, .006, .006, -.135], [1.5, .022, .016, -.146], [1.6, .03, .023, -.152], [1.69, .025, .023, -.140], [1.735, .013, .02, -.112]], '#f0f0f0', { seg: l ? 7 : 14, n: l ? 4 : 10 })); }
  };
  const turban = l => { const nu = [16, 9, 5][l], nv = [56, 26, 12][l], F = new Form(W.head); return F.skin((s, t) => { const a = t / nv * TAU - PI, q = s / nu, ph = abs(a), low = curve([[0, .44], [.7, .36], [1.4, .12], [2, -.12], [PI, -.34]], ph)[0], el = lerp(PI / 2, low, q ** .85), ce = Math.cos(el), dx = Math.sin(a) * ce, dy = Math.sin(el), dz = Math.cos(a) * ce, fold = abs(Math.sin(el * 13 + abs(a) * 1.5)) ** .6, r = scalp(dx, dy, dz) + .012 + .030 * Math.sin(Math.min(1, q * 1.12) * PI) ** .5 * (1 - .10 * (1 - fold)) - .004 * (1 - fold); return [dx * r, HC[1] + dy * r, HC[2] + dz * r]; }, nu, nv, '#fff').geometry(); };
  const headscarf = l => { const g = mane('wrap', l, { thick: .015, side: .95, clump: .08, hang: .20, tuck: 0 }); return merge(g, new Form(W.trunk).skin((s, t) => { const n = l ? 18 : 34, a = t / n * TAU, q = s / 9, y = lerp(1.425, 1.583, q), f = Math.sin(q * 26 + a * 2) * .004 * (1 - q * .5); return [Math.cos(a) * (lerp(.135, .066, q ** .7) + f), y - Math.max(0, Math.sin(a)) * .03 * (1 - q), -.012 + Math.sin(a) * (lerp(.10, .083, q) + f)]; }, 9, l ? 18 : 34, '#eeeeee')); };
  const cap = l => { const F = new Form(W.head), nu = [9, 6, 4][l], nv = [36, 20, 10][l]; F.skin((s, t) => { const a = t / nv * TAU - PI, q = s / nu, low = curve(LINE.cap, abs(a))[0], el = lerp(PI / 2, low, q), ce = Math.cos(el), dx = Math.sin(a) * ce, dy = Math.sin(el), dz = Math.cos(a) * ce, r = scalp(dx, dy, dz) + .0145 + .008 * Math.sin(q * PI); return [dx * r, HC[1] + dy * r, HC[2] + dz * r]; }, nu, nv, '#fff'); for (const under of [0, 1]) F.skin((s, t) => { const a = lerp(-1.12, 1.12, t / 14), o = s / 4, ce = Math.cos(.40), dx = Math.sin(a) * ce, dz = Math.cos(a) * ce, r = scalp(dx, Math.sin(.40), dz) + .014; return [dx * r * (1 + o * .03), HC[1] + Math.sin(.40) * r - under * .003 - o * o * .014 - (dx * r) ** 2 * o * 2.4, HC[2] + dz * r + o * .068 * Math.cos(a) ** .55]; }, 4, 14, under ? '#444' : '#c4c4c4', { wrap: false, inside: under ? [0, 1.9, .1] : [0, 1.6, .1] }); return F.geometry(); };
  const muffs = () => { const F = new Form(W.head); for (const s of [-1, 1]) F.rod(s * .098, 1.684, -.012, .034, .038, .032, '#c23a1a', 18, 0, s * -PI / 2).rod(s * .083, 1.684, -.012, .036, .036, .014, '#17181a', 18, 0, PI / 2); F.skin((i, j) => { const a = lerp(-.02, PI + .02, i / 20); return [Math.cos(a) * .102, 1.69 + Math.sin(a) * .150, -.012 + (j - .5) * .018]; }, 20, 1, '#17181a', { wrap: false, inside: [0, 1.7, 0] }); return F.geometry(); };
  const glasses = () => { const F = new Form(W.head); for (const s of [-1, 1]) { F.add(new T.TorusGeometry(.0188, .0013, 6, 24).scale(1.12, .9, 1).translate(s * .0322, 1.695, .0885), '#17181a'); F.add(new T.CylinderGeometry(.0012, .0012, .094, 5).rotateX(PI / 2).translate(s * .0735, 1.698, .038), '#17181a'); F.block(s * .064, 1.698, .0865, .020, .003, .003, '#17181a'); } return F.block(0, 1.7, .0935, .023, .0026, .003, '#17181a').geometry(); };

  // ---------- clothes ----------
  const lut = rows => { const A = new Float32Array(321 * 3), R = rows.map(r => [r[0], r[1], r[2], r[3] || 0]); for (let i = 0; i <= 320; i++) A.set(curve(R, lerp(.45, 1.6, i / 320)), i * 3); return A; };
  const MEN = lut([[.45, .205, .16], [.75, .190, .142], [.90, .177, .126], [.96, .170, .120], [1.03, .163, .112], [1.1, .159, .109, .001], [1.18, .165, .112, .003], [1.27, .177, .118, .006], [1.345, .184, .118, .006], [1.4, .180, .108, .001], [1.445, .152, .094, -.007], [1.485, .108, .08, -.014], [1.515, .078, .070, -.020], [1.55, .064, .064, -.024], [1.6, .062, .062, -.024]]);
  const WOMEN = lut([[.45, .215, .165], [.75, .196, .146], [.90, .183, .130, -.004], [.96, .176, .124, -.002], [1.03, .156, .109], [1.1, .138, .097, .001], [1.16, .138, .098, .004], [1.24, .149, .107, .008], [1.31, .157, .110, .010], [1.37, .158, .104, .004], [1.42, .146, .092, -.004], [1.46, .115, .08, -.011], [1.495, .083, .070, -.018], [1.53, .060, .060, -.023], [1.6, .055, .056, -.023]]);
  function torso(x, y, z, o) {
    const q = clamp((y - .45) * 278.26, 0, 319.9), i = (q | 0) * 3, f = q - (q | 0), L = o.L, g = o.g + .013 * smooth(1.06, .93, y), rx = L[i] + (L[i + 3] - L[i]) * f + g, rz = L[i + 1] + (L[i + 4] - L[i + 1]) * f + g, a = x / rx, b = abs(z - L[i + 2] - (L[i + 5] - L[i + 2]) * f) / rz; let d = (Math.pow(Math.pow(a, 2.35) + Math.pow(b, 2.35), .42553) - 1) * Math.min(rx, rz);
    if (y > 1.15) { d = o.f ? smin(d, ball(x, y, z, .068, 1.300, .072, .060 + g, .058 + g, .050 + g), .05) : smin(d, ball(x, y, z, .070, 1.345, .062, .078 + g, .058 + g, .046 + g), .06); d = smin(d, limb(x, y, z, 0, 1.512, -.034, .148, 1.424, -.016, .038 + g * .5, .031 + g * .5), .05); }
    return smax(d, y - (o.neck || 1.508) + (z + .022) * (o.dip ?? .22), .006);
  }
  function top(x, y, z, o) {
    x = abs(x); let d = torso(x, y, z, o); const g = o.g;
    if (o.arms !== false && x > .05) { const u = armU(x, y), v = armV(x, y), w = z - ARM.z, k = o.f ? .86 : 1, r = u < .305 ? lerp(.0535, .0445, clamp(u / .305, 0, 1)) : lerp(.0445, .0345, (u - .305) / .255); let a = (u < 0 ? hyp(u, v, w) : hyp(v, w)) - r * k - g * .7 - (o.puff || 0) * smooth(.36, .5, u) * smooth(.555, .52, u); a = smin(a, ball(u, v, w, .035, .002, .002, .078 * k + g * .6, .0535 * k + g * .6, .0565 * k + g * .6), .035); if (o.arm) a = smin(a, ball(u, v, w, .37, .004, -.002, .085, .045 * k, .043 * k), .03);
      a = smax(a, u - (o.cuff || .548), .006); if (o.fold && abs(a) < .03) a += (Math.sin(u * 105 + w * 34 + v * 16) * bell(u - .30, .08) * (.0014 + .0016 * smooth(-.02, .05, w)) + Math.sin(u * 125 + w * 20) * smooth(.40, .52, u) * .0013) * o.fold; d = smin(d, a, .045); }
    if (o.fold && abs(d) < .03) { const low = smooth(1.3, 1.0, y), pit = bell(x - .135, .05) * bell(y - 1.31, .07); d += ((.5 - n3(x * 6 + 9, y * 5 + z * 2, z * 6 + 5)) * .0075 + Math.sin(y * 58 + x * 34 + Math.sin(x * 13 + z * 17) * 1.6) * (bell(y - 1.05, .05) * .0017 + pit * .0016) + Math.sin(x * 46 + z * 38 + y * 5 + Math.sin(y * 9) * 1.3) * low * .0012) * o.fold; }
    return smax(d, o.hem + (o.wave || 0) * Math.sin(x * 26 + z * 19) - y, .008);
  }
  function trousers(x, y, z, o) {
    x = abs(x); const k = o.f ? 1 : 0, u = legU(x, y), v = legV(x, y), g = o.g || 0; let d = ball(x, y, z, 0, .935, -.002, .168 + k * .008 + g, .125, .116 + k * .006 + g); d = smin(d, ball(x, y, z, .068, .905, -.052, .076 + k * .003 + g, .074, .068 + k * .002 + g), .05);
    const r = u < .435 ? lerp(o.th || .086, o.kn || .060, clamp(u / .435, 0, 1) ** .85) : lerp(o.kn || .060, o.an || .055, clamp((u - .435) / .43, 0, 1)), zc = -.006 * smooth(.45, .6, u) * smooth(.8, .65, u); let a = (u < 0 ? hyp(u, v, z) : hyp(v, (z - zc) * .95)) - r - g; if (o.calf) a = smin(a, ball(x, y, z, .134, .385, -.018, .046, .1, .047), .04);
    if (abs(a) < .03 && o.fold) a += (Math.sin(u * 92 + z * 30) * bell(u - .45, .07) * .0018 + Math.sin(u * 120 + z * 22 + x * 12) * smooth(.72, .84, u) * .0026 + (.5 - n3(x * 7, y * 5, z * 7 + 4)) * .0065 + Math.sin(y * 64 + x * 40) * bell(y - .865, .04) * .0016) * o.fold;
    d = smin(d, a, .035); d = smax(d, y - 1.055, .01); return smax(d, (o.hem || .052) - y - Math.max(0, z) * .06, .006);
  }
  const H = [.0125, .022, .044], shade = (x, y, z) => { const k = .95 + .09 * n3(x * 14, y * 14, z * 14); return [k, k, k]; };
  const wear = (o, w = W.top) => l => new Form(w).sculpt((x, y, z) => top(x, y, z, o), [-.62, o.hem - .04, -.24, .62, 1.58, .24], H[l] * (o.fine || 1), shade).geometry();
  const legwear = o => l => new Form(W.legs).sculpt((x, y, z) => trousers(x, y, z, o), [-.27, (o.hem || .052) - .04, -.19, .27, 1.08, .17], H[l], shade).geometry();
  const CUT = {
    shirtM: { L: MEN, g: .005, hem: .905, fold: 1, wave: .004 }, shirtF: { L: WOMEN, f: 1, g: .004, hem: .905, fold: .9, wave: .004 }, teeM: { L: MEN, g: .006, hem: .90, fold: 1, cuff: .19, wave: .004, neck: 1.500, dip: .30 }, teeF: { L: WOMEN, f: 1, g: .004, hem: .905, fold: .9, cuff: .15, wave: .004, neck: 1.487, dip: .42 },
    jacketM: { L: MEN, g: .016, hem: .83, fold: .55, neck: 1.494, dip: .5 }, jacketF: { L: WOMEN, f: 1, g: .013, hem: .845, fold: .5, neck: 1.488, dip: .5 }, bomber: { L: MEN, g: .020, hem: .925, fold: 1.15, puff: .008, neck: 1.500, dip: .4 }, kurtaM: { L: MEN, g: .010, hem: .52, fold: .9, wave: .006 }, kurtaF: { L: WOMEN, f: 1, g: .008, hem: .50, fold: .85, wave: .006 }
  };
  const solid = c => (x, y, z) => top(x, y, z, c), J = { M: solid({ ...CUT.jacketM, fold: 0, arms: false }), F: solid({ ...CUT.jacketF, fold: 0, arms: false }), S: solid({ ...CUT.shirtM, fold: 0, arms: false }), G: solid({ ...CUT.shirtF, fold: 0, arms: false }), B: solid({ ...CUT.bomber, fold: 0, arms: false }) };
  const on = (d, x, y, off, back) => hit(d, x, y, back ? -.3 : .3, x, y, 0, off);
  // shirt front in the opening of a jacket, its lapels and buttons, with room for a tie
  const throat = (x, y, z) => limb(x, y, z, 0, 1.42, -.030, 0, 1.56, -.022, .069, .0655), upTo = d => (x, y, z) => smin(d(x, y, z), throat(x, y, z), .02);
  const bib = d0 => l => new Form(W.trunk).skin((i, j) => { const d = upTo(d0), u = i / 12, y = lerp(1.262, 1.496, u), w = lerp(.002, .060, u ** .8), x = lerp(-w, w, j / 8); return on(d, x, y, .0035); }, 12, 8, '#fff', { wrap: false, inside: [0, 1.3, -.1] }).geometry();
  const lapels = (d, zip) => l => { const F = new Form(W.trunk); for (const s of [-1, 1]) F.skin((i, j) => { const u = i / 12, y = lerp(1.252, 1.500, u), x0 = s * lerp(.002, .057, u ** .82), n = u > .66 && u < .74 ? .7 : 1, x = x0 + s * j / 4 * lerp(.012, .052, Math.sin(u * PI * .82) ** .8) * n; return on(d, x, y, .0085 - j * .0012); }, 12, 4, (x, y) => { const k = .82 - .1 * bell(y - 1.425, .006); return [k, k, k]; }, { wrap: false, inside: [0, 1.3, -.1] });
    F.skin((i, j) => { const a = lerp(PI / 2 + .75, PI / 2 + TAU - .75, j / 24), q = i / 3; return [Math.cos(a) * lerp(.094, .0815, q), lerp(1.478, 1.528, q) - Math.max(0, Math.sin(a)) * .040, -.022 + Math.sin(a) * lerp(.090, .083, q)]; }, 3, 24, '#d2d2d2', { wrap: false, inside: [0, 1.45, 0] });
    F.skin((i, j) => on(d, .006 + (j - .5) * .004, lerp(.85, 1.252, i / 12), .0016), 12, 1, '#2c2c2c', { wrap: false, inside: [0, 1.1, -.1] }); if (!zip) for (const y of [1.225, 1.115]) { const p = on(d, .018, y, 0); F.rod(p[0], p[1], p[2] + .002, .0075, .0075, .006, '#1a1a1a', 10, PI / 2); } for (const s of [-1, 1]) F.skin((i, j) => on(d, s * lerp(.075, .135, j / 4), 1.0 + (i - .5) * .02 + j * .002, .003), 1, 4, '#b5b5b5', { wrap: false, inside: [0, 1, -.1] }); return F.geometry(); };
  const collar = d => l => { const F = new Form(W.trunk); F.skin((i, j) => { const a = lerp(PI / 2 + .18, PI / 2 + TAU - .18, j / 26), q = i / 4, r = q < .5 ? lerp(.0715, .066, q * 2) : lerp(.066, .078, q * 2 - 1); const da = Math.min(a - PI / 2, PI / 2 + TAU - a), tip = q > .5 ? (q * 2 - 1) * .021 * bell(da - .34, .26) : 0; return [Math.cos(a) * r, (q < .5 ? lerp(1.500, 1.538, q * 2) : lerp(1.538, 1.503, q * 2 - 1)) - tip - Math.max(0, Math.sin(a)) * .024, -.022 + Math.sin(a) * (r + .004 + tip * .35)]; }, 4, 34, '#efefef', { wrap: false, inside: [0, 1.52, -.02] }); F.skin((i, j) => on(d, (j - .5) * .026, lerp(.93, 1.478, i / 16), .0036), 16, 1, '#dcdcdc', { wrap: false, inside: [0, 1.2, -.1] }); for (let k = 0; k < 6; k++) { const p = on(d, 0, 1.0 + k * .088, .0036); F.rod(p[0], p[1], p[2] + .001, .0048, .0048, .004, '#8f8f8f', 8, PI / 2); } return F.geometry(); };
  const crew = () => new Form(W.trunk).skin((i, j) => { const a = j / 28 * TAU, q = i / 3; return [Math.cos(a) * lerp(.079, .070, q), lerp(1.497, 1.519, q) - Math.max(0, Math.sin(a)) * .026, -.021 + Math.sin(a) * lerp(.078, .070, q)]; }, 3, 28, '#d8d8d8', { inside: [0, 1.5, -.02] }).geometry();
  const tie = (d0, y0) => () => new Form(W.trunk).skin((i, j) => { const d = upTo(d0), u = i / 16, y = lerp(y0, 1.494, u), w = u > .94 ? .0165 : lerp(y0 > 1.2 ? .030 : .037, .0125, smooth(0, .94, u)) * (u < .05 ? u / .05 : 1), x = (j / 4 - .5) * 2 * w; return on(d, x, y, (y0 > 1.2 ? .0055 : .006) + (u > .94 ? .007 : .002) * (1 - abs(j / 4 - .5) * 1.5)); }, 16, 4, (x, y) => { const k = y > 1.478 ? .8 : 1; return [k, k, k]; }, { wrap: false, inside: [0, 1.3, -.1] }).geometry();
  const kerchief = () => new Form(W.trunk).skin((i, j) => { const a = j / 30 * TAU, q = i / 6; return [Math.cos(a) * (.074 + Math.sin(q * PI) * .011 + Math.sin(a * 5 + q * 9) * .002), lerp(1.492, 1.542, q) - Math.max(0, Math.sin(a)) * .022, -.022 + Math.sin(a) * (.074 + Math.sin(q * PI) * .011)]; }, 6, 30, '#fff', { inside: [0, 1.5, -.02] }).block(.03, 1.485, .066, .034, .055, .016, '#ececec', .45).geometry();
  const wool = () => new Form(W.trunk).skin((s, t) => { const a = t / 30 * TAU, q = s / 10 * TAU; return [Math.cos(a) * (.082 + Math.cos(q) * .024 + Math.sin(a * 7 + q) * .003), 1.520 + Math.sin(q) * .033 - Math.max(0, Math.sin(a)) * .014, -.020 + Math.sin(a) * (.082 + Math.cos(q) * .024)]; }, 10, 30, '#fff', { inside: [0, 1.4, -.02] }).geometry();
  const vestCut = { L: MEN, g: .027, hem: .90, fold: .5, arms: false }, vestD = (x, y, z) => { const a = abs(x); let d = top(x, y, z, vestCut); d = smax(d, .082 - hyp(armV(a, y) + .008, z - ARM.z) - Math.max(0, .10 - a), .012); return smax(d, y - 1.475 + Math.max(0, .10 - a) * (z > 0 ? 1.6 : .5), .01); }, vestS = (x, y, z) => top(x, y, z, { ...vestCut, fold: 0 });
  const hiviz = l => new Form(W.trunk).sculpt(vestD, [-.26, .86, -.2, .26, 1.5, .24], H[l], shade).geometry();
  const bands = l => { const F = new Form(W.trunk), n = l ? 20 : 40; for (const y of [.985, 1.105]) F.skin((i, j) => { const a = j / n * TAU, yy = y + i * .05; return hit(vestS, Math.cos(a) * .4, yy, Math.sin(a) * .4, 0, yy, 0, .0035); }, 1, n, '#fff', { inside: [0, y, 0] }); if (l < 2) for (const s of [-1, 1]) for (const b of [0, 1]) F.skin((i, j) => on(vestS, s * (.085 + j * .046), lerp(1.155, 1.43, i / 8), .0035, b), 8, 1, '#fff', { wrap: false, inside: [0, 1.3, 0] }); return F.geometry(); };
  const lanyard = d => () => { const F = new Form(W.trunk); for (const s of [-1, 1]) F.skin((i, j) => { const u = i / 10, y = lerp(1.16, 1.505, u), x = s * lerp(.004, .058, u ** 1.3) + (j - .5) * .011; return on(d, x, y, .012); }, 10, 1, '#9e2c1f', { wrap: false, inside: [0, 1.3, -.1] }); const z = on(d, 0, 1.12, .016)[2]; return F.block(0, 1.12, z, .058, .088, .004, '#e9e6dc').block(0, 1.134, z + .0025, .026, .03, .002, '#5c7f8a').block(0, 1.1, z + .0025, .04, .008, .002, '#23474d').geometry(); };
  const apron = () => new Form(W.kurta).skin((i, j) => { const u = i / 16, y = lerp(.60, 1.37, u), w = y > 1.06 ? lerp(.15, .09, (y - 1.06) / .31) : .16, x = lerp(-w, w, j / 12); return on(solid({ ...CUT.shirtM, hem: .4, fold: 0, arms: false }), x, y, .012); }, 16, 12, '#fff', { wrap: false, inside: [0, 1, -.1] }).geometry();
  const strap = (F, d, s, c, w = .04) => F.skin((i, t) => { const a = lerp(-.62, PI + .75, i / 22), x = s * (.098 + .085 * smooth(.05, -.62, a)) + (t - .5) * w; return hit(d, x, 1.33 + Math.sin(a) * .42, Math.cos(a) * .42, x, 1.33, -.005, .006); }, 22, 1, c, { wrap: false, inside: [s * .1, 1.3, 0] });
  const backpack = l => { const F = new Form(W.trunk), d = (x, y, z) => { x = abs(x); const q = [x - .098, abs(y - 1.275) - .150, abs(z + .170) - .034], o = hyp(Math.max(q[0], 0), Math.max(q[1], 0), Math.max(q[2], 0)) + Math.min(0, Math.max(...q)); return smin(o - .034, ball(x, y, z, 0, 1.215, -.216, .098, .082, .034), .025) + (n3(x * 14, y * 14, z * 14) - .5) * .008; }; F.sculpt(d, [-.2, 1.0, -.35, .2, 1.54, -.09], [.013, .026, .05][l], (x, y) => { const k = abs(y - 1.325) < .006 ? .4 : 1; return [k, k, k]; }); if (l < 2) for (const s of [-1, 1]) strap(F, J.B, s, '#7a7a7a'); return F.geometry(); };
  const tote = l => { const F = new Form(W.trunk); F.block(-.255, .97, .01, .10, .25, .33, '#fff', .3); return F.skin((i, t) => { const u = i / 26, q = lerp(-.1, 1.1, u), x = lerp(-.24, .07, clamp(u < .5 ? u * 2 : 2 - u * 2, 0, 1) ** .8), y = lerp(1.08, 1.53, Math.sin(clamp(u, 0, 1) * PI) ** .75); return hit(J.S, x * 2.2 + (t - .5) * .01, y + (t - .5) * .02, u < .5 ? .3 : -.3, x * .4, y, -.01, .012); }, 26, 1, '#a9a9a9', { wrap: false, inside: [0, 1.2, 0] }).geometry(); };

  // ---------- skin below the clothes, hands and shoes ----------
  const bareArms = l => new Form(W.top).sculpt((x, y, z) => { x = abs(x); const u = armU(x, y), v = armV(x, y), w = z - ARM.z; let a = hyp(v, w) - lerp(.041, .038, clamp(u / .3, 0, 1)); if (u > .26) a = Math.min(a + 1 * Math.max(0, u - .33), hyp(v * 1.12, w) - lerp(.040, .0255, clamp((u - .30) / .25, 0, 1) ** .8)); a = smin(a, ball(u, v, w, .36, .003, -.004, .085, .040, .042), .03); a = smax(a, u - .575, .003); return smax(a, .10 - u, .003); }, [-.6, .93, -.08, .6, 1.42, .07], [.0095, .018, .036][l], '#fff').geometry();
  const calves = l => new Form(W.legs).sculpt((x, y, z) => { x = abs(x); const u = legU(x, y), v = legV(x, y); let a = hyp(v, z) - (u < .435 ? lerp(.074, .051, clamp((u - .15) / .28, 0, 1)) : lerp(.050, .034, clamp((u - .435) / .4, 0, 1) ** .8)); a = smin(a, ball(x, y, z, .132, .385, -.020, .046, .1, .046), .04); a = smin(a, ball(x, y, z, .127, .515, .032, .03, .036, .02), .02); return smax(smax(a, u - .885, .004), .22 - u, .004); }, [-.24, .04, -.1, .24, .74, .09], [.0105, .019, .038][l], '#fff').geometry();
  const FINGER = [[.0295, -.094, .0082, .040, .032], [.0105, -.100, .0086, .045, .037], [-.0085, -.097, .0081, .042, .034], [-.0262, -.089, .0072, .033, .027]].map(([z, y, r, a, b]) => { const p = [-Math.sin(.26) * a, y - Math.cos(.26) * a, z * 1.05], q = [p[0] - Math.sin(.72) * b, p[1] - Math.cos(.72) * b, z * 1.04]; return { z, y, r, p, q }; });
  function hand(x, y, z) {
    let d = limb(x, y, z * .74, 0, .05, 0, 0, -.02, 0, .0205, .0205), f = 1; for (const k of FINGER) { d = smin(d, limb(x, y, z, .001, -.012, k.z * .55, .001, k.y, k.z, .0135, k.r + .0024), .013); f = Math.min(f, limb(x, y, z, 0, k.y, k.z, ...k.p, k.r + .0004, k.r * .95), limb(x, y, z, ...k.p, ...k.q, k.r * .95, k.r * .8)); }
    d = smin(d, f, .005); return smin(d, Math.min(limb(x, y, z, -.003, -.020, .018, -.011, -.057, .044, .0145, .0112), limb(x, y, z, -.011, -.057, .044, -.016, -.088, .054, .0105, .0082)), .009);
  }
  const handW = i => (x, y, z) => { const m = {}, c = z > .036 && y > -.1 ? .12 * smooth(-.03, -.09, y) : smooth(-.084, -.108, y), f = smooth(-.012, .025, y); put(m, B.fore + i, f); put(m, B.curl + i, c * (1 - f)); put(m, B.hand + i, (1 - c) * (1 - f)); return m; };
  // hand space (palm to the side, thumb forward, y towards the elbow) placed on the resting arm
  const wrist = (i, flip) => { const s = i ? -1 : 1, L = ARM.up + ARM.lo, m = new T.Matrix4().set(ARM.c, -s * ARM.s, 0, s * (ARM.x + L * ARM.s), s * ARM.s, ARM.c, 0, ARM.y - L * ARM.c, 0, 0, 1, ARM.z, 0, 0, 0, 1); return flip ? m.multiply(new T.Matrix4().makeScale(-1, 1, 1)) : m; };
  const hands = l => { const F = new Form(); for (const i of [0, 1]) F.at(handW(i), wrist(i, i)).sculpt(hand, [-.06, -.2, -.05, .035, .05, .075], [.0036, .0068, .015][l], (x, y, z) => { const k = 1 - .16 * bell(y + .096, .012) - .1 * smooth(-.16, -.185, y); return [1, k, k]; }); return F.geometry(); };
  const ankle = i => new T.Matrix4().makeTranslation((i ? -1 : 1) * (LEG.x + (LEG.up + LEG.lo) * LEG.s), LEG.y - (LEG.up + LEG.lo) * LEG.c, 0), footW = i => (x, y, z) => { const t = smooth(.095, .15, z); return { [B.foot + i]: 1 - t, [B.toe + i]: t }; };
  const shoes = trainer => l => { const F = new Form(), Wd = [[-.074, .010], [-.066, .027], [-.03, .035], [.03, .034], [.09, .045], [.14, .0445], [.178, .033], [.2, .008]], Hi = [[-.074, .037], [-.06, .066], [-.025, .094], [.015, .098], [.05, .078], [.1, .052], [.15, .040], [.2, .02]], nz = [20, 10, 5][l], na = [18, 10, 6][l], lift = trainer ? .010 : 0;
    for (const i of [0, 1]) { F.at(footW(i), ankle(i)); F.skin((s, t) => { const z = lerp(-.074, .2, s / nz), a = t / na * TAU, w = curve(Wd, z)[0], h = curve(Hi, z)[0]; return [Math.cos(a) * w * (Math.sin(a) > 0 ? 1 - .12 * Math.sin(a) : 1), -.072 + lift + Math.max(0, Math.sin(a)) ** .75 * h, z]; }, nz, na, '#fff', { cap: true }); F.skin((s, t) => { const z = lerp(-.078, .205, s / nz), a = t / na * TAU, w = curve(Wd, clamp(z, -.074, .2))[0] + (trainer ? .006 : .004); return [Math.cos(a) * w, Math.sin(a) > 0 ? -.064 + lift : -.08, z]; }, nz, na, trainer ? '#e6e4de' : '#3a3634', { cap: true });
      if (!l) for (let k = 0; k < 4; k++) { const z = .035 + k * .02, h = curve(Hi, z)[0]; F.block(0, -.072 + lift + h + .0005, z, .034 - k * .002, .004, .006, trainer ? '#f2f0ea' : '#8a8784', .4); } } return F.geometry(); };

  // ---------- things people hold, in hand space of the right hand (left as well for wands) ----------
  const held = (fn, both) => l => { const F = new Form(); for (const i of both ? [0, 1] : [1]) fn(F.at(() => ({ [B.hand + i]: 1 }), wrist(i))); return F.geometry(); };
  const PROPS = {
    wand: held(F => F.rod(0, -.09, .012, .016, .016, .14, '#141414', 10, 2.5), true), wandLight: held(F => F.rod(0, -.29, .162, .022, .016, .36, '#ff5a10', 12, 2.5), true),
    phone: held(F => F.block(.022, -.115, .014, .009, .145, .072, '#101113')), screen: held(F => F.block(.0268, -.115, .014, .001, .128, .062, '#4d7f96', .1)), ticket: held(F => F.block(.020, -.150, .028, .0012, .17, .078, '#f4efe2', .1).block(.0208, -.2, .028, .0012, .03, .078, '#1b6d78', .1)),
    cup: held(F => F.rod(.034, -.105, .02, .036, .028, .1, '#f0ebe0', 16, PI / 2).rod(.034, -.105, .072, .038, .038, .008, '#1f1a17', 16, PI / 2)), paddle: held(F => F.block(.016, -.10, .05, .03, .035, .15, '#17181a').block(.016, -.10, .2, .032, .075, .2, '#1f2123')), radio: held(F => F.block(.022, -.1, .01, .032, .11, .055, '#17181a').rod(.022, .0, .025, .004, .004, .12, '#17181a', 6))
  };

  // name: [finish, shape at three levels of detail, casts a shadow, finest level only]
  const KIT = {
    ...Object.fromEntries(Object.entries(CUT).map(([k, o]) => [k, ['fabric', wear(o, k.startsWith('kurta') ? W.kurta : W.top), 1]])),
    legsM: ['fabric', legwear({ fold: 1 }), 1], legsF: ['fabric', legwear({ f: 1, fold: .8, th: .088, kn: .054, an: .044 }), 1], shorts: ['fabric', legwear({ fold: .8, g: .006, hem: .50, kn: .072 }), 1],
    head: ['flesh', headPart, 1], eyes: ['eye', eyes, 0, 1], browsM: ['hair', () => brows(.0068), 0, 1], browsF: ['hair', () => brows(.0042), 0, 1], beard: ['hair', beard, 0, 1], ...Object.fromEntries(Object.entries(HAIR).map(([k, f]) => ['hair_' + k, ['hair', f, 1]])),
    turban: ['fabric', turban, 1], headscarf: ['fabric', headscarf, 1], cap: ['fabric', cap, 1], muffs: ['gear', muffs, 0, 1], glasses: ['gear', glasses, 0, 1],
    bibM: ['fabric', bib(J.M), 0], bibF: ['fabric', bib(J.F), 0], bibB: ['fabric', bib(J.B), 0], lapelM: ['fabric', lapels(J.M), 0, 1], lapelF: ['fabric', lapels(J.F), 0, 1], lapelB: ['fabric', lapels(J.B, 1), 0, 1], collarM: ['fabric', collar(J.S), 0, 1], collarF: ['fabric', collar(J.G), 0, 1], crew: ['fabric', crew, 0, 1], tie: ['fabric', tie(J.S, 1.03), 0, 1], tieIn: ['fabric', tie(J.M, 1.268), 0, 1],
    kerchief: ['fabric', kerchief, 0, 1], wool: ['fabric', wool, 0, 1], vest: ['viz', hiviz, 1], bands: ['viz', bands, 0], passS: ['gear', lanyard(J.S), 0, 1], passJ: ['gear', lanyard(J.M), 0, 1], apron: ['fabric', apron, 0], pack: ['gear', backpack, 1], tote: ['gear', tote, 0],
    arms: ['flesh', bareArms, 1], calves: ['flesh', calves, 1], hands: ['flesh', hands, 1], shoe: ['gear', shoes(false), 1], trainer: ['gear', shoes(true), 1], wand: ['gear', PROPS.wand, 0], wandLight: ['glow', PROPS.wandLight, 0], phone: ['gear', PROPS.phone, 0, 1], screen: ['glow', PROPS.screen, 0, 1], ticket: ['gear', PROPS.ticket, 0, 1], cup: ['gear', PROPS.cup, 0, 1], paddle: ['gear', PROPS.paddle, 0, 1], radio: ['gear', PROPS.radio, 0, 1]
  };

  // ---------- who they are ----------
  const pick = a => a[Math.floor(Math.random() * a.length)];
  const SKIN = ['#d2a07c', '#c18a63', '#a96f4a', '#8d5a3a', '#6f442b', '#dcb08e', '#b57d57', '#523122'], HAIRC = ['#14100e', '#1b1411', '#2a1c14', '#120f0e', '#3b271a', '#1a1614', '#5a3a22'], GREY = ['#8d8a87', '#b8b3ac', '#5f5b58'];
  const TOPS = ['#6f2f26', '#27404a', '#a99a78', '#c9c6bd', '#3f5272', '#545b3f', '#26282c', '#7d6a80', '#8f5236', '#d3d0c8', '#35564c', '#5d6b78', '#8a7a2e', '#7a3550'], LEGS = ['#232f45', '#33383e', '#1f2124', '#4d4238', '#7a6d55', '#2b4058', '#1a2230', '#5b564d'], SHOES = ['#1f1b18', '#c9c6bd', '#4a3426', '#26282b', '#7d7f82'], SCARF = ['#23474d', '#6e2f3a', '#8a7a55', '#3a3f6a', '#2f2f33', '#a8987a'];
  function someone(o = {}) {
    const fem = o.fem ?? Math.random() < .5, old = o.old ?? Math.random() < .18, r = Math.random(), q = Math.random(), young = !old;
    return { fem, skin: pick(SKIN), hair: old ? pick(GREY) : pick(HAIRC), cut: fem ? (r < .1 ? 'headscarf' : pick(['long', 'long', 'bob', 'bun', 'tail', 'tail'])) : r < .09 ? 'turban' : r < .17 ? 'bald' : pick(['short', 'short', 'short', 'crop', 'full', 'curly']), beard: !fem && Math.random() < .42, glasses: Math.random() < .2, scarf: pick(SCARF),
      top: pick(TOPS), wear: q < .28 && young ? 'tee' : q < .48 ? 'jacket' : q < .72 ? 'shirt' : 'kurta', shirt: pick(['#dedbd2', '#c7cdd2', '#23262a', '#b9a88a']), legs: pick(LEGS), shorts: q < .06, shoes: pick(SHOES), sole: Math.random() < .5 ? 'trainer' : 'shoe', h: (fem ? .895 : .955) + Math.random() * .075, w: old ? .5 + Math.random() * .6 : Math.random() * .75, face: [fem ? .9 + Math.random() * .2 : Math.random() * .15, Math.random() * .85, Math.random() * .8], ...o };
  }
  // turns a description into the list of parts to draw: part, colour, fatness, finish
  function outfit(o) {
    const k = o.fem ? 'F' : 'M', out = [], put = (name, colour, fine = 0) => out.push({ name, c: new T.Color(colour), fat: lerp(-.003, .026, o.w || 0), fine });
    put('head', o.skin); put('eyes', '#fff'); if (o.cut !== 'headscarf') put('brows' + k, o.cut === 'bald' || o.cut === 'turban' ? '#1c1512' : o.hair);
    if (o.cap) put('cap', o.cap); if (o.cut === 'headscarf') put('headscarf', o.scarf); else if (o.cut === 'turban') put('turban', o.scarf); else if (o.cut !== 'bald') put('hair_' + (o.cap && ['short', 'full', 'curly'].includes(o.cut) ? 'crop' : o.cut), o.hair);
    if (o.beard || o.cut === 'turban') put('beard', o.hair); if (o.glasses) put('glasses', '#fff'); if (o.muffs) put('muffs', '#fff');
    if (o.shorts) { put('shorts', o.legs); put('calves', o.skin); } else put('legs' + k, o.legs); put(o.sole || 'shoe', o.shoes); put('hands', o.skin);
    if (o.wear === 'jacket') { put('jacket' + k, o.top); put('lapel' + k, o.top); put('bib' + k, o.shirt); put('collar' + k, o.shirt); if (o.tie) put('tieIn', o.tie); } else if (o.wear === 'bomber') { put('bomber', o.top, 1); put('lapelB', o.top, 1); put('bibB', o.shirt); } else if (o.wear === 'tee') { put('tee' + k, o.top); put('arms', o.skin); put('crew', o.top); } else { put((o.wear === 'kurta' ? 'kurta' : 'shirt') + k, o.top); put('collar' + k, o.top); if (o.tie) put('tie', o.tie); }
    if (o.kerchief) put('kerchief', o.kerchief); if (o.wool) put('wool', o.wool); if (o.vest) { put('vest', o.vest); put('bands', '#c6cbd0'); } if (o.id) put(o.wear === 'jacket' ? 'passJ' : 'passS', '#fff'); if (o.apron) put('apron', o.apron); if (o.pack) put('pack', o.pack); if (o.tote) put('tote', o.tote);
    return out;
  }
  return { KIT, B, BONES, ARM, LEG, Form, mats: mats.body, someone, outfit, pick, wrist, ankle };
})();
