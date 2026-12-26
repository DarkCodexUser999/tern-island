// Tern Island: terrain, airfield, town and scenery.
// Units are metres. +x is east, +z is south, y is up. Vehicles and people face +z at yaw 0.
const World = (() => {
  const T = THREE;
  const SEA = -3, RING = 800, COAST = 965;

  // ---------- helpers ----------
  let seed = 7319;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;
  const pick = a => a[Math.floor(rnd() * a.length)];
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
  const lerp = (a, b, t) => a + (b - a) * t;

  const C = {
    cream: '#cfcabd', coral: '#8a3323', teal: '#23474d', deep: '#1b2327', asphalt: '#3b3e42', road: '#42454a',
    white: '#dcdcd7', yellow: '#cf9a16', steel: '#82888b', glass: '#5d7f84', wood: '#6d5138', pave: '#9b958a'
  };

  // Collects many coloured shapes into one mesh, so a whole district is a single draw call.
  const unitBox = new T.BoxGeometry(1, 1, 1).toNonIndexed();
  const prism = (() => {
    const a = [-.5, 0, .5], b = [.5, 0, .5], c = [0, 1, .5], d = [-.5, 0, -.5], e = [.5, 0, -.5], f = [0, 1, -.5];
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute([a, b, c, e, d, f, b, e, f, b, f, c, d, a, c, d, c, f].flat(), 3));
    g.computeVertexNormals();
    return g;
  })();
  const vaultGeo = new T.CylinderGeometry(1, 1, 1, 48, 1, true, 0, Math.PI).rotateZ(Math.PI / 2).toNonIndexed();
  const M4 = new T.Matrix4(), Q = new T.Quaternion(), E = new T.Euler(), V1 = new T.Vector3(), V2 = new T.Vector3();
  const N3 = new T.Matrix3(), col = new T.Color();

  class Mesher {
    constructor() { this.p = []; this.n = []; this.c = []; this.u = []; this.s = []; }
    add(geo, color, x, y, z, sx = 1, sy = 1, sz = 1, rx = 0, ry = 0, rz = 0) {
      const g = geo.index ? geo.toNonIndexed() : geo;
      M4.compose(V1.set(x, y, z), Q.setFromEuler(E.set(rx, ry, rz, 'YXZ')), V2.set(sx, sy, sz));
      N3.getNormalMatrix(M4);
      col.set(color);
      const P = g.attributes.position, N = g.attributes.normal, UV = g.attributes.uv, v = new T.Vector3(), id = Math.random() * 97;
      for (let i = 0; i < P.count; i++) {
        v.fromBufferAttribute(P, i).applyMatrix4(M4); this.p.push(v.x, v.y, v.z);
        v.fromBufferAttribute(N, i).applyMatrix3(N3).normalize(); this.n.push(v.x, v.y, v.z);
        this.c.push(col.r, col.g, col.b); this.u.push(UV ? UV.getX(i) : 0, UV ? UV.getY(i) : 0); this.s.push(id);
      }
      return this;
    }
    // Smooth surface from f(row, column). wrap closes it into a tube, ends caps the tube, ref is a point inside.
    skin(f, nu, nv, color, { wrap = false, ends = false, ref, axis = false } = {}) {
      const cols = wrap ? nv : nv + 1, pts = [], idx = [], o = new T.Vector3(); for (let i = 0; i <= nu; i++) for (let j = 0; j < cols; j++) pts.push(...f(i, j));
      for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) { const a = i * cols + j, b = i * cols + (j + 1) % cols, c = a + cols, d = b + cols; idx.push(a, b, d, a, d, c); }
      const row = i => { o.set(0, 0, 0); for (let j = 0; j < cols; j++) o.add(V2.fromArray(pts, (i * cols + j) * 3)); return o.multiplyScalar(1 / cols).clone(); };
      const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pts, 3)); g.setIndex(idx); g.computeVertexNormals();
      const n = g.attributes.normal, inner = ref ? new T.Vector3(...ref) : null; let sum = 0; for (let i = 0; i <= nu; i++) { const m = inner || row(i); for (let j = 0; j < cols; j++) { const k = i * cols + j; sum += V1.fromArray(pts, k * 3).sub(m).dot(V2.fromBufferAttribute(n, k)); } }
      if (sum < 0) { for (let k = 0; k < idx.length; k += 3) [idx[k + 1], idx[k + 2]] = [idx[k + 2], idx[k + 1]]; g.setIndex(idx); for (let k = 0; k < n.count; k++) n.setXYZ(k, -n.getX(k), -n.getY(k), -n.getZ(k)); }
      this.add(g, color, 0, 0, 0);
      if (ends) for (const i of [0, nu]) { const c = row(i), q = row(i ? nu - 1 : 1), t = []; for (let j = 0; j < cols; j++) { const a = new T.Vector3().fromArray(pts, (i * cols + j) * 3), b = new T.Vector3().fromArray(pts, (i * cols + (j + 1) % cols) * 3), m = b.clone().sub(a).cross(c.clone().sub(a)); t.push(...(m.dot(c.clone().sub(q)) < 0 ? [b, a, c] : [a, b, c]).flatMap(v => [v.x, v.y, v.z])); } const e = new T.BufferGeometry(); e.setAttribute('position', new T.Float32BufferAttribute(t, 3)); e.computeVertexNormals(); this.add(e, color, 0, 0, 0); }
      return this;
    }
    rbox(x, y, z, w, h, d, color) { return this.add(new T.RoundedBoxGeometry(w, h, d, 2, Math.min(w, h, d) * .32), color, x, y + h / 2, z); }
    // x and z are the centre, y is the underside
    box(x, y, z, w, h, d, color, ry = 0, rx = 0, rz = 0) { return this.add(unitBox, color, x, y + h / 2, z, w, h, d, rx, ry, rz); }
    roof(x, y, z, w, h, d, color, ry = 0) { return this.add(prism, color, x, y, z, w, h, d, 0, ry, 0); }
    cyl(x, y, z, r1, r2, h, color, seg = 12, rx = 0, rz = 0) { return this.add(new T.CylinderGeometry(r1, r2, h, seg < 9 ? seg + 4 : seg * 2), color, x, y + h / 2, z, 1, 1, 1, rx, 0, rz); }
    ball(x, y, z, sx, sy, sz, color, seg = 12) { return this.add(new T.SphereGeometry(1, seg + 4, Math.max(8, seg * .8 | 0)), color, x, y, z, sx, sy, sz); }
    // tapered slab between two chords, used for wings and tails
    slab(root, tip, thick, color, upright = false) {
      const f = ([x, y, z0, z1], t) => upright
        ? [[x - t, y, z0], [x + t, y, z0], [x + t, y, z1], [x - t, y, z1]]
        : [[x, y - t, z0], [x, y + t, z0], [x, y + t, z1], [x, y - t, z1]];
      const A = f(root, thick / 2), B = f(tip, thick / 4), tri = [];
      const quad = (a, b, c, d) => tri.push(a, b, c, a, c, d);
      for (let i = 0; i < 4; i++) { const j = (i + 1) % 4; quad(A[i], A[j], B[j], B[i]); }
      quad(B[0], B[1], B[2], B[3]); quad(A[3], A[2], A[1], A[0]);
      const cx = V1.set(0, 0, 0); tri.forEach(p => cx.add(V2.set(...p))); cx.multiplyScalar(1 / tri.length);
      const c0 = cx.clone(), out = [];
      for (let i = 0; i < tri.length; i += 3) {
        const a = new T.Vector3(...tri[i]), b = new T.Vector3(...tri[i + 1]), c = new T.Vector3(...tri[i + 2]);
        const n = b.clone().sub(a).cross(c.clone().sub(a));
        out.push(...(n.dot(a.clone().sub(c0)) < 0 ? [a, c, b] : [a, b, c]).flatMap(v => [v.x, v.y, v.z]));
      }
      const g = new T.BufferGeometry();
      g.setAttribute('position', new T.Float32BufferAttribute(out, 3)); g.computeVertexNormals();
      return this.add(g, color, 0, 0, 0);
    }
    mesh(mat, cast = true, receive = true) {
      const g = new T.BufferGeometry();
      g.setAttribute('position', new T.Float32BufferAttribute(this.p, 3));
      g.setAttribute('normal', new T.Float32BufferAttribute(this.n, 3));
      g.setAttribute('color', new T.Float32BufferAttribute(this.c, 3));
      g.setAttribute('uv', new T.Float32BufferAttribute(this.u, 2)); g.setAttribute('wuv', g.attributes.uv); g.setAttribute('seed', new T.Float32BufferAttribute(this.s, 1));
      const m = new T.Mesh(g, mat); m.castShadow = cast; m.receiveShadow = receive;
      return m;
    }
  }

  const mats = Look.mats;

  function textTexture(text, w, h, bg, fg, size = .7) {
    const c = document.createElement('canvas'); c.width = 1024; c.height = Math.round(1024 * h / w);
    const g = c.getContext('2d');
    if (bg) { g.fillStyle = bg; g.fillRect(0, 0, c.width, c.height); }
    g.fillStyle = fg; g.textAlign = 'center'; g.textBaseline = 'middle';
    let px = c.height * size; g.font = `800 ${px}px Overpass, Arial, sans-serif`;
    const wide = g.measureText(text).width; if (wide > c.width * .92) { px *= c.width * .92 / wide; g.font = `800 ${px}px Overpass, Arial, sans-serif`; }
    g.fillText(text, c.width / 2, c.height * .54);
    const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8; return t;
  }
  function sign(scene, text, x, y, z, w, h, ry, bg, fg, flat = false) {
    const m = new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshStandardMaterial({
      roughness: .55, map: textTexture(text, w, h, bg, fg), transparent: !bg, polygonOffset: flat, polygonOffsetFactor: -6, polygonOffsetUnits: -32 }));
    if (!flat) { m.material.emissive.set('#ffffff'); m.material.emissiveMap = m.material.map; m.material.emissiveIntensity = 0; Look.signs.push(m.material); }
    m.position.set(x, y, z); m.rotation.set(flat ? -Math.PI / 2 : 0, flat ? 0 : ry, flat ? ry : 0);
    scene.add(m); return m;
  }

  // ---------- terrain ----------
  const hash = (i, j) => { const s = Math.sin(i * 127.1 + j * 311.7) * 43758.5453; return s - Math.floor(s); };
  const noise = (x, z) => {
    const i = Math.floor(x), j = Math.floor(z), u = smooth(0, 1, x - i), v = smooth(0, 1, z - j);
    return lerp(lerp(hash(i, j), hash(i + 1, j), u), lerp(hash(i, j + 1), hash(i + 1, j + 1), u), v);
  };
  const peaks = [[-250, -440, 150, 118], [120, -470, 165, 158], [420, -410, 130, 88], [-520, -350, 110, 58], [300, -590, 110, 60]];
  function rawHeight(x, z) {
    const r = Math.hypot(x, z), edge = COAST + (noise(x / 130 + 40, z / 130 + 9) - .5) * 90;
    let h = lerp(0, -16, smooth(edge - 45, edge + 45, r));
    const mask = smooth(-150, -260, z) * smooth(14, 120, Math.abs(r - RING)) * smooth(RING + 5, RING - 40, r);
    if (mask > 0) {
      let m = 0;
      for (const [px, pz, w, a] of peaks) m += a * Math.exp(-((x - px) ** 2 + (z - pz) ** 2) / (w * w));
      h += mask * (m + (noise(x / 38, z / 38) - .3) * 16 + noise(x / 90, z / 90) * 12);
    }
    h += 15 * Math.exp(-((x - 640) ** 2 + (z + 610) ** 2) / 1500);   // lighthouse head
    return h;
  }
  const SIZE = 2400, SEG = 240, CELL = SIZE / SEG, HALF = SIZE / 2;
  const grid = new Float32Array((SEG + 1) ** 2);
  for (let j = 0; j <= SEG; j++) for (let i = 0; i <= SEG; i++) grid[j * (SEG + 1) + i] = rawHeight(i * CELL - HALF, j * CELL - HALF);
  // Height read from the same triangles that are drawn, so nothing sinks or floats.
  function terrain(x, z) {
    const fx = (x + HALF) / CELL, fz = (z + HALF) / CELL, i = Math.floor(fx), j = Math.floor(fz);
    if (i < 0 || j < 0 || i >= SEG || j >= SEG) return -16;
    const u = fx - i, v = fz - j, k = j * (SEG + 1) + i;
    const a = grid[k], b = grid[k + 1], c = grid[k + SEG + 1], d = grid[k + SEG + 2];
    return u + v <= 1 ? a + (b - a) * u + (c - a) * v : d + (c - d) * (1 - u) + (b - d) * (1 - v);
  }

  // ---------- colliders ----------
  const BIN = 40, bins = new Map(), key = (i, j) => i * 1000 + j;
  function solid(x, z, w, d, y0, y1) {
    const b = { x0: x - w / 2, x1: x + w / 2, z0: z - d / 2, z1: z + d / 2, y0, y1 };
    for (let i = Math.floor(b.x0 / BIN); i <= Math.floor(b.x1 / BIN); i++)
      for (let j = Math.floor(b.z0 / BIN); j <= Math.floor(b.z1 / BIN); j++) {
        const k = key(i, j); if (!bins.has(k)) bins.set(k, []); bins.get(k).push(b);
      }
    return b;
  }
  function near(x, z, r, fn) {
    for (let i = Math.floor((x - r) / BIN); i <= Math.floor((x + r) / BIN); i++)
      for (let j = Math.floor((z - r) / BIN); j <= Math.floor((z + r) / BIN); j++) {
        const list = bins.get(key(i, j)); if (list) for (const b of list) fn(b);
      }
  }
  // Highest surface you could be standing on at height y
  const ROAD = .07, lanes = new Map();
  const onRoad = (x, z) => { const l = lanes.get(key(Math.floor(x / BIN), Math.floor(z / BIN))); return !!l && l.some(r => { const t = (x - r.x) * r.ux + (z - r.z) * r.uz; return t > -.2 && t < r.len + .2 && Math.abs((x - r.x) * r.uz - (z - r.z) * r.ux) < r.half; }); };
  function floor(x, z, y = 1e9, step = .6) {
    let h = terrain(x, z) + (onRoad(x, z) ? ROAD : 0);
    near(x, z, .1, b => { if (x > b.x0 && x < b.x1 && z > b.z0 && z < b.z1 && b.y1 <= y + step && b.y1 > h) h = b.y1; });
    return h;
  }
  // Pushes a circle out of walls. Returns true if it touched one.
  function pushOut(p, r, low, high) {
    let hit = false;
    near(p.x, p.z, r, b => {
      if (b.y1 <= low + .6 || b.y0 >= high) return;
      const cx = clamp(p.x, b.x0, b.x1), cz = clamp(p.z, b.z0, b.z1);
      let dx = p.x - cx, dz = p.z - cz, d = Math.hypot(dx, dz);
      if (d >= r) return;
      hit = true;
      if (d > 1e-4) { p.x = cx + dx / d * r; p.z = cz + dz / d * r; return; }
      const e = [p.x - b.x0, b.x1 - p.x, p.z - b.z0, b.z1 - p.z], m = Math.min(...e);
      if (m === e[0]) p.x = b.x0 - r; else if (m === e[1]) p.x = b.x1 + r; else if (m === e[2]) p.z = b.z0 - r; else p.z = b.z1 + r;
    });
    return hit;
  }
  function inside(x, y, z) {
    let hit = false; near(x, z, .3, b => { if (x > b.x0 - .3 && x < b.x1 + .3 && z > b.z0 - .3 && z < b.z1 + .3 && y > b.y0 && y < b.y1 + .2) hit = true; });
    return hit;
  }

  // ---------- roads and the traffic graph ----------
  const xs = [-300, -180, -60, 60, 180, 300], zs = [340, 440, 540, 640];
  const roads = [], nodes = [], links = [];
  const nodeAt = (x, z) => {
    let i = nodes.findIndex(n => Math.hypot(n.x - x, n.z - z) < 1);
    if (i < 0) { i = nodes.length; nodes.push({ x, z }); links.push([]); }
    return i;
  };
  function street(points, w = 11, traffic = true) {
    roads.push({ points, w });
    if (traffic) for (let i = 1; i < points.length; i++) {
      const a = nodeAt(...points[i - 1]), b = nodeAt(...points[i]);
      if (a !== b) { links[a].push(b); links[b].push(a); }
    }
  }
  const sideX = Math.sqrt(RING ** 2 - 340 ** 2), southZ = Math.sqrt(RING ** 2 - 60 ** 2);
  zs.forEach(z => street(z === 340 ? [[-sideX, z], ...xs.map(x => [x, z]), [sideX, z]] : xs.map(x => [x, z])));
  xs.forEach(x => { const p = zs.map(z => [x, z]); if (Math.abs(x) === 60) p.push([x, southZ]); street(p); });
  const angles = [...Array(72)].map((_, i) => i / 72 * Math.PI * 2);
  const junctions = [Math.atan2(340, sideX), Math.atan2(340, -sideX), Math.atan2(southZ, 60), Math.atan2(southZ, -60)];
  const ringA = [...angles.filter(a => !junctions.some(j => Math.abs(a - j) < .045)), ...junctions].sort((a, b) => a - b);
  const ringPts = ringA.map(a => [Math.cos(a) * RING, Math.sin(a) * RING]); ringPts.push(ringPts[0]);
  street(ringPts, 12);
  street([[-60, 340], [-60, 262], [60, 262], [60, 340]], 11);
  street([[-180, 340], [-180, 186]], 10, false);
  street([[300, 340], [300, 186]], 10, false);
  const segs = roads.flatMap(r => r.points.slice(1).map((b, i) => [r.points[i], b, r.w]));
  for (const [[ax, az], [bx, bz], w] of segs) {
    const len = Math.hypot(bx - ax, bz - az), r = { x: ax, z: az, ux: (bx - ax) / len, uz: (bz - az) / len, len, half: w / 2 }, c = v => Math.floor(v / BIN);
    for (let i = c(Math.min(ax, bx) - w / 2); i <= c(Math.max(ax, bx) + w / 2); i++) for (let j = c(Math.min(az, bz) - w / 2); j <= c(Math.max(az, bz) + w / 2); j++) { const k = key(i, j); if (!lanes.has(k)) lanes.set(k, []); lanes.get(k).push(r); }
  }
  function roadGap(x, z) {
    let m = 1e9;
    for (const [[ax, az], [bx, bz], w] of segs) {
      const dx = bx - ax, dz = bz - az, t = clamp(((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz), 0, 1);
      m = Math.min(m, Math.hypot(x - ax - dx * t, z - az - dz * t) - w / 2);
    }
    return m;
  }

  const inTown = (x, z, m = 0) => Math.abs(x) < 312 + m && z > 330 - m && z < 652 + m;
  const inField = (x, z) => Math.abs(x) < 545 && z > -65 && z < 330;

  const spin = [];          // {o, axis, speed}: turning things (radar, turbines)
  const parking = [];       // {x, z, yaw, kind}: where cars start
  const beacons = [];
  let sock;

  const world = {};
  // ---------- build ----------
  function build(scene) {
    const S = new Mesher(), W = new Mesher(), G = new Mesher(), K = new Mesher(), PV = new Mesher(), WL = new Mesher(), BR = new Mesher(), RT = new Mesher(), CW = new Mesher(), P = new Mesher(), GL = new Mesher(), L = new Mesher(), SH = new Mesher();

    const planters = [];
    // land
    const land = new T.PlaneGeometry(SIZE, SIZE, SEG, SEG).rotateX(-Math.PI / 2), pos = land.attributes.position, cols = [];
    const tint = { sand: new T.Color('#bfa77c'), wet: new T.Color('#7c6b4c'), grass: new T.Color('#617a37'), lush: new T.Color('#4b682f'), dry: new T.Color('#86874c'), rock: new T.Color('#756c62'), pave: new T.Color('#617a37'), heath: new T.Color('#6a5a4c') };
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i), z = pos.getZ(i), y = grid[i]; pos.setY(i, y);
      const slope = Math.hypot(rawHeight(x + 5, z) - rawHeight(x - 5, z), rawHeight(x, z + 5) - rawHeight(x, z - 5)) / 10;
      const c = new T.Color().copy(tint.grass).lerp(tint.lush, noise(x / 60, z / 60)).lerp(tint.dry, smooth(.5, .9, noise(x / 95 + 7, z / 95)) * .8);
      if (y > 30) c.lerp(tint.heath, smooth(40, 110, y) * .7);
      c.lerp(tint.rock, smooth(.5, .95, slope));
      c.lerp(tint.sand, smooth(COAST - 75, COAST - 35, Math.hypot(x, z)) * (y < 3 ? 1 : 0));
      if (y < SEA + 1) c.lerp(tint.wet, .7);
      if (inTown(x, z, -4)) c.copy(tint.pave);
      c.multiplyScalar(.94 + hash(i, 3) * .1); cols.push(c.r, c.g, c.b);
    }
    land.setAttribute('seed', new T.Float32BufferAttribute(new Float32Array(pos.count), 1)); land.setAttribute('wuv', land.attributes.uv); land.setAttribute('color', new T.Float32BufferAttribute(cols, 3)); land.computeVertexNormals();
    const landMesh = new T.Mesh(land, mats.land); landMesh.receiveShadow = true; scene.add(landMesh);

    // road ribbons that follow the ground
    const ribbon = (points, w, color, M, lift, dash = 0) => {
      const p = [];
      for (let i = 1; i < points.length; i++) {
        const [ax, az] = points[i - 1], [bx, bz] = points[i], len = Math.hypot(bx - ax, bz - az), n = Math.max(1, Math.ceil(len / 5));
        const nx = -(bz - az) / len, nz = (bx - ax) / len;
        for (let k = 0; k < n; k++) {
          if (dash && k % 2) continue;
          const at = (t, s) => { const x = lerp(ax, bx, t) + nx * s, z = lerp(az, bz, t) + nz * s; return [x, terrain(x, z) + lift, z]; };
          const cuts = w > 4 ? 2 : 1;
          for (let q = 0; q < cuts; q++) {
            const s0 = -w / 2 + w * q / cuts, s1 = s0 + w / cuts;
            const a = at(k / n, s0), b = at((k + 1) / n, s0), c = at((k + 1) / n, s1), d = at(k / n, s1);
            p.push(...a, ...d, ...c, ...a, ...c, ...b);
          }
        }
      }
      const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); g.computeVertexNormals();
      // keep every face pointing up whichever way the road was drawn
      const N = g.attributes.normal; for (let i = 0; i < N.count; i++) if (N.getY(i) < 0) N.setXYZ(i, -N.getX(i), -N.getY(i), -N.getZ(i));
      M.add(g, color, 0, 0, 0);
    };
    for (const r of roads) { ribbon(r.points, r.w, C.road, G, ROAD); ribbon(r.points, .28, C.cream, P, .1, 1); }
    for (const x of xs) for (const z of zs) G.box(x, .02, z, 11, .06, 11, C.road);
    [[-60, 262], [60, 262]].forEach(([x, z]) => G.box(x, .02, z, 11, .06, 11, C.road));

    // ---- airfield surfaces ----
    const flat = (x, z, w, d, c, M = G) => { M.box(x, -.02, z, w, .08, d, c); solid(x, z, w, d, -1, .06); }, mark = (x, z, w, d, c = C.white, ry = 0) => P.box(x, .06, z, w, .04, d, c, ry);
    flat(0, 0, 940, 46, C.asphalt); flat(0, 72, 900, 20, C.asphalt); flat(-50, 149, 760, 78, '#8a8780', K);
    [-440, -150, 150, 440].forEach(x => flat(x, 40, 20, 50, C.asphalt));
    [-300, -150, 0, 150].forEach(x => flat(x, 96, 20, 32, C.asphalt));
    K.box(0, -.02, 222, 150, .1, 44, '#a5a199'); solid(0, 222, 150, 44, -1, .08); PV.box(0, -.02, 250, 150, .1, 13, C.pave); solid(0, 250, 150, 13, -1, .08); flat(140, 290, 130, 66, '#454648'); flat(0, 193, 150, 15, C.pave, PV); flat(69, 290, 12, 9, C.road);
    for (let x = -390; x <= 390; x += 40) mark(x, 0, 22, .9);
    mark(0, -21.5, 930, .7); mark(0, 21.5, 930, .7);
    for (const s of [-1, 1]) {
      for (let i = 0; i < 6; i++) for (const q of [-1, 1]) mark(s * 445, q * (3 + i * 3), 26, 1.5);
      for (const q of [-1, 1]) { mark(s * 320, q * 7, 34, 5); mark(s * 260, q * 7, 18, 1.6); mark(s * 260, q * 10, 18, 1.6); }
    }
    sign(scene, '09', -412, .16, 0, 13, 13, -Math.PI / 2, null, '#fbfaf4', true);
    sign(scene, '27', 412, .16, 0, 13, 13, Math.PI / 2, null, '#fbfaf4', true);
    mark(0, 72, 890, .5, C.yellow);
    [-440, -150, 150, 440].forEach(x => { mark(x, 38, .5, 68, C.yellow); mark(x, 28, 18, .5, C.yellow); mark(x, 29.4, 18, .5, C.yellow); });
    [-300, -150, 0, 150].forEach(x => mark(x, 102, .5, 60, C.yellow));
    mark(-50, 132, 720, .5, C.yellow);
    for (const x of [-120, -45, 45, 120]) { mark(x, 160, .5, 56, C.yellow); mark(x, 186, 8, .6, C.yellow); }
    for (let x = -460; x <= 460; x += 40) for (const s of [-1, 1]) { S.cyl(x, 0, s * 24.5, .12, .16, .45, C.yellow, 6); L.ball(x, .5, s * 24.5, .11, .1, .11, '#fff1c8', 8); }
    for (let x = -440; x <= 440; x += 40) for (const z of [61, 83]) { S.cyl(x, 0, z, .05, .07, .26, '#2a3a5a', 6); L.ball(x, .3, z, .085, .07, .085, '#1f5fd0', 8); }
    for (let i = 1; i < 6; i++) for (const s of [-1, 1]) for (const z of [-6, 0, 6]) { S.cyl(s * (472 + i * 11), 0, z, .1, .1, .9, C.steel, 5); L.ball(s * (472 + i * 11), 1, z, .25, .25, .25, '#ffffff', 6); }

    // ---- terminal: a glass hall you can walk through ----
    const wallX = (x0, x1, z) => {
      const w = x1 - x0, x = (x0 + x1) / 2;
      GL.box(x, .1, z, w, 7.6, .04, C.glass);
      for (let k = x0; k <= x1 + .1; k += 5) S.box(k, 0, z, .22, 8, .5, '#c4c6c4');
      for (let k = x0 + 1.667; k < x1; k += 1.667) S.box(k, 0, z, .05, 7.7, .16, C.steel);
      for (const y of [.05, 2.6, 5.2]) S.box(x, y, z, w, .08, .16, C.steel); solid(x, z, w, .5, 0, 8);
    };
    for (const z of [201, 243]) { let a = -74; for (const d of [-40, 0, 40]) { wallX(a, d - 4.5, z); a = d + 4.5; S.box(d, 4.6, z, 9.4, .35, 2.6, C.deep); L.box(d, 4.56, z, 8.4, .04, .3, '#fff0d8'); for (const q of [-4.4, 4.4]) S.box(d + q, 0, z, .18, 4.7, .3, C.deep); GL.box(d, 5.3, z, 9, 2.6, .2, C.glass); } wallX(a, 74, z); }
    for (const x of [-74, 74]) { S.box(x, 0, 222, .6, 8, 42, C.cream); solid(x, 222, .8, 42, 0, 8); SH.add(new T.CircleGeometry(1, 20, 0, Math.PI), C.teal, x, 8, 222, 22, 8.2, 1, 0, Math.PI / 2, 0); }
    S.box(0, 7.7, 200.6, 150, .7, 1.4, C.cream); S.box(0, 7.7, 243.4, 150, .7, 1.4, C.cream);
    for (let i = 0; i < 5; i++) { SH.add(vaultGeo, '#b9bdbd', -60 + i * 30, 8.2, 222, 30.05, 8, 22.8); for (const q of [-14.9, 14.9]) SH.add(vaultGeo, C.coral, -60 + i * 30 + q, 8.2, 222, .5, 8.25, 23.1); }
    solid(0, 222, 150, 43, 8.4, 15.6);
    sign(scene, 'Tern Island Airfield', 0, 11.6, 246.6, 46, 5, 0, '#17707c', '#f6ead2');
    sign(scene, 'Tern Island', 0, 11.6, 197.4, 34, 5, Math.PI, '#17707c', '#f6ead2');
    S.box(0, 9, 245.8, 46.6, 5.4, .8, C.deep); S.box(0, 9, 198.2, 34.6, 5.4, .8, C.deep);
    for (let i = 0; i < 6; i++) {
      const x = -62 + i * 9 + (i > 2 ? 70 : 0);
      S.box(x, .1, 216, 6, 1.1, 1.6, i % 2 ? C.teal : C.coral); S.box(x, 1.2, 216, 6.2, .12, 1.9, C.cream); W.box(x + 1.4, 1.3, 216, .9, .6, .1, '#24313a'); solid(x, 216, 6, 1.6, 0, 1.3);
    }
    for (const x of [-60, -48, -24, -14, 14, 24, 48, 60]) { S.box(x, .55, 230, 7, .16, .9, C.wood); S.box(x, .7, 230.5, 7, .8, .12, C.wood); [-3, 3].forEach(q => S.box(x + q, 0, 230, .16, .6, .8, C.steel)); solid(x, 230.1, 7, 1, 0, .75); }
    for (const [x, t, c] of [[-20, 'Departures', '#123c4a'], [20, 'Arrivals', '#123c4a']]) {
      S.box(x, 3.4, 209, 12, 3.1, .3, C.deep); S.box(x - 5.6, 0, 209, .3, 3.6, .3, C.steel); S.box(x + 5.6, 0, 209, .3, 3.6, .3, C.steel);
      const cv = document.createElement('canvas'); cv.width = 1024; cv.height = 256; const g = cv.getContext('2d');
      g.fillStyle = c; g.fillRect(0, 0, 1024, 256); g.fillStyle = '#f5c542'; g.font = '800 52px Overpass, Arial'; g.fillText(t, 30, 58);
      g.fillStyle = '#f6ead2'; g.font = '600 38px Overpass, Arial';
      [['TN 14', 'Gannet Rock', 'On time'], ['TN 22', 'Port Sorrel', 'Boarding'], ['TN 31', 'Kestrel Bay', 'On time']].forEach((r, i) => r.forEach((s, k) => g.fillText(s, 30 + k * 250 + (k > 1 ? 160 : 0), 118 + i * 52)));
      const tx = new T.CanvasTexture(cv); tx.colorSpace = T.SRGBColorSpace;
      const m = new T.Mesh(new T.PlaneGeometry(11.6, 2.9), new T.MeshBasicMaterial({ map: tx })); m.position.set(x, 4.95, 209.2); scene.add(m);
    }
    for (const x of [-68, -8, 8, 68]) for (const z of [204, 240]) { S.cyl(x, 0, z, .9, .7, .8, C.coral, 10); S.cyl(x, .78, z, .8, .8, .05, '#3a2c20', 10); planters.push([x, z]); }
    { const l = new T.PointLight('#fff0d6', 170, 80, 1.5); l.position.set(0, 12, 224); scene.add(l); }
    // steel roof trusses, ceiling lights and hanging signs inside the hall
    for (let x = -72; x <= 72; x += 9) { for (let i = 0; i < 12; i++) { const a0 = i / 12 * Math.PI, a1 = (i + 1) / 12 * Math.PI, z0 = 222 - Math.cos(a0) * 21.6, y0 = 8 + Math.sin(a0) * 7.5, z1 = 222 - Math.cos(a1) * 21.6, y1 = 8 + Math.sin(a1) * 7.5; const n = Math.hypot(z1 - z0, y1 - y0); S.box(x, (y0 + y1) / 2 - .11, (z0 + z1) / 2, .16, .22, n + .05, '#d5d6d3', 0, -Math.atan2(y1 - y0, z1 - z0)); } S.box(x, 8, 222, .1, .1, 43, C.steel); }
    for (let x = -67; x <= 68; x += 9) for (const z of [212, 222, 232]) { L.box(x, 7.9, z, 3, .06, .3, '#fff2dc'); S.box(x, 7.96, z, 3.1, .08, .36, C.deep); }
    // walkway canopies, floodlight masts and bollards
    for (const x of [-370, -215, -95, 0, 110, 215, 325]) { S.cyl(x, 0, 190, .16, .3, 19, C.steel, 8); S.box(x, 18.6, 189.6, 4.2, .25, .5, C.steel); for (let i = -2; i < 3; i++) { S.box(x + i * .85, 18.8, 189.4, .7, .55, .35, C.deep); L.box(x + i * .85, 18.86, 189.2, .56, .42, .06, '#fff3dd'); } solid(x, 190, .7, .7, 0, 19); }
    for (let x = -72; x <= 72; x += 4) S.cyl(x, 0, 256, .09, .09, .95, C.steel, 8);
    // covered stairs to the stands
    for (const x of [-45, 45]) { S.box(x, 3.4, 193, 4, .3, 14, C.teal); [-1.8, 1.8].forEach(q => [187, 193, 199].forEach(z => S.box(x + q, 0, z, .2, 3.5, .2, C.cream))); }

    // control tower
    S.cyl(125, 0, 222, 3.4, 4.6, 27, C.cream, 10); for (let i = 0; i < 6; i++) W.box(125, 4 + i * 4, 226.1 - i * .17, 1, 1.6, .5, '#4e7f8c'); S.cyl(125, 27, 222, 6.6, 4, 2.2, C.teal, 10);
    CW.cyl(125, 29.2, 222, 7, 6.2, 3.6, '#1c2b2e', 10); for (let i = 0; i < 20; i++) { const a = i / 20 * 6.283; S.box(125 + Math.cos(a) * 6.65, 29.2, 222 + Math.sin(a) * 6.65, .12, 3.65, .12, C.deep, -a, 0, 0); } S.cyl(125, 32.8, 222, 7.6, 7.6, .7, C.cream, 10); S.cyl(125, 33.5, 222, 2, 3, 1.6, C.coral, 10); S.cyl(125, 35, 222, .12, .12, 8, C.steel, 5);
    solid(125, 222, 8, 8, 0, 33.4); beacons.push(new T.Vector3(125, 43.2, 222));
    S.box(125, 0, 234, 16, 5, 9, C.cream); S.box(125, 5, 234, 17, .5, 10, C.teal); for (let i = -2; i < 3; i++) W.box(125 + i * 3, 1.6, 238.55, 2, 1.8, .1, C.glass); solid(125, 234, 16, 9, 0, 5.4);

    // hangars, open to the apron
    [-395, -330, -265].forEach((x, i) => {
      const c = [C.teal, C.coral, '#b98a2e'][i];
      for (const s of [-1, 1]) { S.box(x + s * 25, 0, 212, 1, 7, 38, C.cream); solid(x + s * 25, 212, 1, 38, 0, 7); }
      S.box(x, 0, 231, 50, 7, 1, C.cream); solid(x, 231, 50, 1, 0, 12);
      SH.add(vaultGeo, c, x, 7, 212, 39, 8, 25.6, 0, Math.PI / 2, 0); solid(x, 212, 50, 38, 9.5, 14.5);
      SH.add(new T.CircleGeometry(1, 20, 0, Math.PI), C.cream, x, 7, 231, 25, 7.8, 1);
      K.box(x, -.02, 211, 49, .08, 40, '#918e87'); S.box(x, 0, 229.6, 12, 1, 1.6, C.wood); S.cyl(x + 9, 0, 229, .6, .6, 1.4, c, 10); S.cyl(x + 11, 0, 229, .6, .6, 1.4, C.steel, 10);
      sign(scene, 'Hangar ' + 'ABC'[i], x, 9.7, 231.7, 18, 3, 0, null, '#123c4a');
    });
    // fire house
    S.box(195, 0, 214, 34, 7, 20, C.coral); S.box(195, 7, 214, 35, .7, 21, C.cream); solid(195, 214, 34, 20, 0, 7.7);
    [-11, 0, 11].forEach(q => { S.box(195 + q, 0, 203.9, 8, 5, .3, C.cream); W.box(195 + q, 3, 203.7, 6.6, 1, .1, C.glass); });
    sign(scene, 'Fire and rescue', 195, 6.1, 203.8, 14, 1.4, Math.PI, null, '#f6ead2');
    // cargo stacks
    for (let i = 0; i < 9; i++) for (let k = 0; k < 1 + (i * 7 % 3); k++) S.box(232 + (i % 3) * 14, k * 2.7, 203 + Math.floor(i / 3) * 9, 12, 2.6, 3, [C.teal, C.coral, '#b98a2e', C.cream, '#46566b'][(i + k * 2) % 5]);
    for (let i = 0; i < 9; i++) solid(232 + (i % 3) * 14, 203 + Math.floor(i / 3) * 9, 12, 3, 0, (1 + (i * 7 % 3)) * 2.7);
    // fuel tanks, radar, windsock
    for (const x of [-140, -118]) { S.cyl(x, 0, 220, 8, 8, 9, C.cream, 20); S.cyl(x, 6.2, 220, 8.06, 8.06, 1, C.coral, 20); S.cyl(x, 9, 220, .5, 8, 1.4, C.steel, 20); solid(x, 220, 14, 14, 0, 9.5); }
    S.cyl(-220, 0, 222, 1, 1.8, 11, C.cream, 8); solid(-220, 222, 3, 3, 0, 11);
    const radar = new Mesher(); radar.box(0, 0, 0, 1, 1.4, 1, C.steel).box(0, 1.2, 0, 9, 2.6, .4, C.coral, 0, -.25); const rm = radar.mesh(mats.solid); rm.position.set(-220, 11, 222); scene.add(rm); spin.push({ o: rm, axis: 'y', speed: 1.1 });
    S.cyl(60, 0, 40, .12, .18, 8, C.white, 6);
    sock = new T.Group(); const sk = new Mesher(); for (let i = 0; i < 5; i++) sk.cyl(0, -.5, .5 + i, .62 - i * .08, .7 - i * .08, 1, i % 2 ? C.white : C.coral, 10, -Math.PI / 2); sock.add(sk.mesh(mats.solid)); sock.position.set(60, 7.8, 40); scene.add(sock);
    // stairs trucks' chocks and baggage trains
    for (const [x, z] of [[-75, 178], [18, 181], [80, 176]]) for (let i = 0; i < 4; i++) { S.box(x + i * 3.4, .5, z, 2.8, .2, 1.7, C.steel); S.box(x + i * 3.4, .7, z, 2, .8, 1.2, pick([C.coral, C.teal, C.wood, '#46566b'])); [-.9, .9].forEach(q => S.cyl(x + i * 3.4 + q, 0, z, .25, .25, 1.6, '#2b2f33', 8, Math.PI / 2)); solid(x + i * 3.4, z, 3, 1.8, 0, 1.5); }

    // fence with two open gates
    const fence = (x0, z0, x1, z1) => {
      const len = Math.hypot(x1 - x0, z1 - z0), alongX = z0 === z1, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2;
      GL.box(cx, .1, cz, alongX ? len : .06, 2, alongX ? .06 : len, '#dfe8e6'); S.box(cx, 2, cz, alongX ? len : .12, .12, alongX ? .12 : len, C.steel);
      for (let k = 0; k <= len; k += 8) S.box(x0 + (alongX ? k : 0), 0, z0 + (alongX ? 0 : k), .14, 2.2, .14, C.steel);
      solid(cx, cz, alongX ? len : .5, alongX ? .5 : len, 0, 2.1);
    };
    fence(-540, 245, -187, 245); fence(-173, 245, -75, 245); fence(75, 245, 293, 245); fence(307, 245, 540, 245);
    fence(-540, -62, 540, -62); for (const s of [-540, 540]) { fence(s, -62, s, -16); fence(s, 16, s, 245); }
    for (const x of [-180, 300]) { S.box(x - 9, 0, 250, 3, 3, 3, C.cream); S.box(x - 9, 3, 250, 3.6, .4, 3.6, C.coral); solid(x - 9, 250, 3, 3, 0, 3.4); S.box(x + 6.6, 0, 247, .4, 1.3, .4, C.coral); S.box(x + 6.8, 1.2, 247, .2, 6, .2, C.white); }

    // car park
    for (let r = 0; r < 2; r++) for (let i = 0; i < 16; i++) {
      const x = 86 + i * 7, z = 270 + r * 38; mark(x - 3.5, z, .2, 6);
      if (rnd() < .5) parking.push({ x, z, yaw: r ? Math.PI : 0, kind: pick(['pip', 'pip', 'drover', 'comet', 'van']) });
    }
    parking.push({ x: -24, z: 258.6, yaw: Math.PI / 2, kind: 'van' }, { x: -10, z: 258.6, yaw: Math.PI / 2, kind: 'pip' }, { x: 22, z: 258.6, yaw: Math.PI / 2, kind: 'comet' });
    parking.push({ x: -80, z: 168, yaw: Math.PI, kind: 'tug' }, { x: 14, z: 184, yaw: -Math.PI / 2, kind: 'tug' }, { x: -112, z: 196, yaw: Math.PI, kind: 'tanker' }, { x: 184, z: 196, yaw: Math.PI, kind: 'rescue' });

    // ---- town ----
    const wall = ['#c9bda6', '#b99a80', '#b5b8b1', '#d2cbbb', '#a98a76', '#b4ae98', '#c4ae84', '#a3a9ac'], bricks = ['#7a4f41', '#6b483c', '#8a6a57', '#665349'], tile = ['#7d4a3a', '#663f35', '#505357', '#85543f'];
    const windows = (x, z, w, d, h) => {
      const fl = Math.floor(h / 3.3);
      for (let f = 0; f < fl; f++) {
        const y = f * 3.3 + 1.2;
        for (const [span, side] of [[w, 0], [d, 1]]) {
          const n = Math.max(1, Math.floor(span / 3.6));
          for (let i = 0; i < n; i++) for (const s of [-1, 1]) {
            const o = (i + .5) / n * span - span / 2; if (f === 0 && !side && i === (n >> 1)) { S.box(x + o, .1, z + s * d / 2, 1.2, 2.3, .16, pick(['#3d2a1d', '#24343a', '#4a1f18', '#2b332a'])); S.box(x + o, 2.4, z + s * (d / 2 + .45), 1.9, .12, 1, '#8b867b'); PV.box(x + o, .1, z + s * (d / 2 + .6), 1.8, .12, 1.2, C.pave); continue; }
            side ? (W.box(x + s * w / 2, y, z + o, .1, 1.6, 1.3, '#ffffff'), S.box(x + s * (w / 2 + .06), y - .1, z + o, .2, .1, 1.5, '#b8b3a7'), S.box(x + s * (w / 2 + .02), y + 1.6, z + o, .1, .18, 1.5, '#b8b3a7')) : (W.box(x + o, y, z + s * d / 2, 1.3, 1.6, .1, '#ffffff'), S.box(x + o, y - .1, z + s * (d / 2 + .06), 1.5, .1, .2, '#b8b3a7'), S.box(x + o, y + 1.6, z + s * (d / 2 + .02), 1.5, .18, .1, '#b8b3a7'));
          }
        }
      }
    };
    for (let bx = 0; bx < 5; bx++) for (let bz = 0; bz < 3; bz++) {
      const cx = (xs[bx] + xs[bx + 1]) / 2, cz = (zs[bz] + zs[bz + 1]) / 2;
      PV.box(cx, 0, cz, 108.6, .16, 88.6, '#918d86'); S.box(cx, 0, cz, 109, .15, 89, '#a5a29b'); solid(cx, cz, 109, 89, -1, .16);
      if (bx === 2 && bz === 1) { // market square
        PV.box(cx, .15, cz, 90, .05, 70, '#a39a88'); S.cyl(cx, .16, cz, 7, 7.6, .9, C.cream, 20); CW.cyl(cx, .95, cz, 6.2, 6.2, .1, '#22383a', 20); S.cyl(cx, 1, cz, .5, 1, 3.6, C.coral, 10); solid(cx, cz, 12, 12, 0, 1.1);
        // a bronze tern above the fountain
        S.ball(cx, 5.2, cz, .5, .45, 1.4, C.deep, 10); S.slab([cx + .3, 5.3, cz - .5, cz + .5], [cx + 3.4, 6.6, cz - 1, cz - .7], .16, C.deep); S.slab([cx - .3, 5.3, cz - .5, cz + .5], [cx - 3.4, 6.6, cz - 1, cz - .7], .16, C.deep);
        for (let i = 0; i < 8; i++) { const x = cx - 35 + (i % 4) * 23, z = cz + (i < 4 ? -26 : 26), c = [C.coral, C.teal, '#b98a2e', C.cream][i % 4]; S.box(x, .16, z, 6, 1, 3, C.wood); S.roof(x, 3, z, 5, 1.3, 7.4, c, Math.PI / 2); [-2.8, 2.8].forEach(q => S.box(x + q, .16, z, .16, 3, .16, C.white)); solid(x, z, 6, 3, 0, 1.2); }
        continue;
      }
      const mid = 1 - Math.abs(bx - 2) / 2.6;
      for (let i = 0; i < 3; i++) for (let j = 0; j < 2; j++) {
        if (rnd() < .07) continue;
        const x = cx - 34 + i * 34 + (rnd() - .5) * 4, z = cz - 21 + j * 42, tall = rnd() < mid * .75, w = 17 + rnd() * 9, d = 15 + rnd() * 7, h = tall ? 10 + Math.floor(rnd() * 5 * mid + 1) * 3.3 : 6.6;
        const isBrick = rnd() < .42, c = pick(isBrick ? bricks : wall), WX = isBrick ? BR : WL; WX.box(x, .1, z, w, h, d, c); S.box(x, .1, z, w + .24, .7, d + .24, '#77736c'); for (let f = 3.3; f < h - 1; f += tall ? 3.3 : 99) S.box(x, f + .02, z, w + .2, .16, d + .2, '#b8b3a7'); for (const q of [-1, 1]) for (const e of [-1, 1]) S.cyl(x + q * (w / 2 + .09), .1, z + e * (d / 2 - .5), .07, .07, h, '#5b5e5f', 6); solid(x, z, w, d, 0, h + .1); windows(x, z, w, d, h);
        if (tall) { WX.box(x, h, z, w, .9, d, c); S.box(x, h + .9, z, w + .5, .14, d + .5, '#b8b3a7'); for (let f = 1; f < h / 3.3 - 1; f++) for (let i = 0; i < 2; i++) { const bx2 = x + (i ? 1 : -1) * w * .28, bz2 = z + (j ? 1 : -1) * (d / 2 + .55), by = f * 3.3 + .72; S.box(bx2, by, bz2, 3.2, .14, 1.1, '#a7a398'); for (let k = -1.5; k <= 1.51; k += .25) S.box(bx2 + k, by + .14, bz2 + (j ? .5 : -.5), .025, .9, .025, C.deep); S.box(bx2, by + 1.02, bz2 + (j ? .5 : -.5), 3.1, .05, .05, C.deep); } for (let i = 0; i < 3; i++) { S.box(x - w * .3 + i * 2.2, h + .9, z - d * .2, 1.3, .9, 1, C.steel); S.cyl(x - w * .3 + i * 2.2, h + 1.8, z - d * .2, .4, .4, .06, C.deep, 10); } S.box(x + w * .2, h + .8, z, 4, 2.4, 4, C.steel); S.box(x, 3.4, z + (j ? 1 : -1) * (d / 2 + .9), w * .8, .25, 2, pick([C.coral, C.teal, '#b98a2e'])); }
        else { const t = pick(tile); d > w ? RT.roof(x, h - .1, z, w + 1.4, 4.4, d + 1.4, t) : RT.roof(x, h - .1, z, d + 1.4, 4.4, w + 1.4, t, Math.PI / 2); S.box(x, h - .22, z, w + 1.3, .2, d + 1.3, '#c9c5ba'); BR.box(x + w * .28, h + 1, z, 1.1, 4, .8, '#7b4a3a'); S.cyl(x + w * .28, h + 5, z, .16, .2, .6, '#8a4a36', 8); }
      }
      parking.push({ x: xs[bx] + 7.6 - 3.6, z: cz + (rnd() - .5) * 40, yaw: Math.PI, kind: pick(['pip', 'drover', 'comet', 'van', 'pip']) });
    }
    sign(scene, 'Market square', 0, 4.2, 495.4, 16, 2, Math.PI, '#123c4a', '#f6ead2'); S.box(0, 0, 495.7, .4, 4, .4, C.steel);

    // lamps along the streets
    const lamp = (x, z, dx, dz) => { S.cyl(x, 0, z, .1, .16, 6.4, C.deep, 6); S.box(x + dx, 6.3, z + dz, .3 + Math.abs(dx) * 2, .16, .3 + Math.abs(dz) * 2, C.deep); L.ball(x + dx * 2, 6.2, z + dz * 2, .34, .2, .34, '#ffe2a3', 8); };
    for (const x of xs) for (let i = 0; i < 3; i++) lamp(x + 6.6, zs[i] + 50, -1, 0);
    for (const z of zs) for (let i = 0; i < 5; i++) lamp(xs[i] + 60, z + (z === 340 ? -6.6 : 6.6), 0, z === 340 ? 1 : -1);
    for (let i = 0; i < 5; i++) lamp(-56 + i * 28, 254.8, 0, 1);

    // ---- pier and boats ----
    S.box(0, .05, 905, 9, .5, 226, C.wood); solid(0, 905, 9, 226, -1, .55); S.box(0, .05, 1016, 40, .5, 12, C.wood); solid(0, 1016, 40, 12, -1, .55);
    for (let z = 793; z < 1010; z += .42) S.box(0, .53, z, 8.96, .045, .39, ['#7b6a55', '#6c5c49', '#85745f', '#736350'][Math.floor(hash(z * 10, 4) * 4)]);
    for (let z = 900; z <= 1020; z += 14) for (const s of [-3.9, 3.9]) { S.cyl(s, -16, z, .35, .35, 17.6, '#6f4d33', 7); }
    S.box(13, .5, 1016, 9, 3.4, 7, C.coral); S.roof(13, 3.9, 1016, 8, 2.6, 10, C.cream, Math.PI / 2); solid(13, 1016, 9, 7, 0, 5);
    for (let i = 0; i < 7; i++) {
      const x = (i % 2 ? 1 : -1) * (10 + (i % 3) * 3), z = 948 + i * 8, c = [C.coral, C.teal, C.cream, '#b98a2e'][i % 4];
      const y0 = SEA - .1, hw = u => 1.5 * (1 - u ** 4) ** .6 * (.84 + .16 * Math.min(1, u * 3)), sh = u => 1.05 + .6 * u * u;
      S.skin((a, b) => { const u = a / 22, q = b / 14 * Math.PI, y = sh(u); return [x + Math.cos(q) * hw(u) * (1 - Math.sin(q) * .12), y0 + y - Math.sin(q) ** .75 * (y + .5 - .5 * u ** 3), z - 4.2 + u * 8.8]; }, 22, 14, c, { ref: [x, y0 + .7, z], ends: true });
      S.skin((a, b) => { const u = a / 22; return [x + (b - .5) * 2 * hw(u) * .96, y0 + sh(u) - .1, z - 4.2 + u * 8.7]; }, 22, 1, C.wood, { ref: [x, y0, z] });
      for (const e of [-1, 1]) S.skin((a, b) => { const u = a / 22; return [x + e * (hw(u) + .02), y0 + sh(u) - .14 + b * .16, z - 4.2 + u * 8.75]; }, 22, 1, C.white, { ref: [x, y0, z] });
      S.rbox(x, y0 + .95, z - .4, 1.8, 1.55, 2.3, C.white); S.rbox(x, y0 + 2.48, z - .3, 2.1, .1, 2.8, c); for (const e of [-1, 1]) CW.box(x + e * .9, y0 + 1.75, z - .4, .03, .5, 1.7, '#1c2b2e'); CW.box(x, y0 + 1.75, z + .76, 1.5, .5, .03, '#1c2b2e');
      S.cyl(x, y0 + 2.5, z - .9, .03, .05, 3.2, C.steel, 6); S.cyl(x, y0 + 1.2, z + 3, .05, .05, .5, C.steel, 6); for (const e of [-1, 1]) for (const f of [-2.5, 0, 2]) S.ball(x + e * 1.58, y0 + .75, z + f, .14, .26, .14, C.white, 8);
    }
    // ---- lighthouse and observatory ----
    const lx = 640, lz = -610, ly = terrain(lx, lz) - 1;
    for (let i = 0; i < 5; i++) S.cyl(lx, ly + i * 5, lz, 3.7 - i * .32, 4 - i * .32, 5, i % 2 ? C.coral : C.white, 14);
    S.cyl(lx, ly + 25, lz, 3.6, 3.2, .7, C.deep, 14); CW.cyl(lx, ly + 25.7, lz, 1.9, 1.9, 3, '#2b3a3c', 10); S.cyl(lx, ly + 28.7, lz, .2, 2.6, 1.8, C.coral, 12); solid(lx, lz, 7, 7, ly, ly + 26); beacons.push(new T.Vector3(lx, ly + 27.2, lz));
    S.box(lx - 11, ly - 1, lz + 3, 9, 5, 7, C.white); S.roof(lx - 11, ly + 4, lz + 3, 8.4, 3, 10, C.coral, Math.PI / 2); solid(lx - 11, lz + 3, 9, 7, ly - 1, ly + 5);
    const oy = terrain(120, -470); S.cyl(120, oy - 5, -470, 9, 10, 11, C.cream, 18); S.ball(120, oy + 6, -470, 9, 8, 9, C.white, 18); S.box(120, oy + 8, -462.5, 2.4, 6, 3, C.deep, 0, -.5); solid(120, -470, 17, 17, oy - 6, oy + 13);
    // wind turbines on the ridge
    for (const [x, z] of [[-250, -440], [-330, -470], [-190, -500], [420, -410], [470, -470]]) {
      const y = terrain(x, z) - 1; S.cyl(x, y, z, .7, 1.4, 42, C.white, 10); S.box(x, y + 41.2, z + .6, 2, 2, 5, C.white); solid(x, z, 2.4, 2.4, y, y + 42);
      const r = new Mesher(); r.ball(0, 0, 0, 1, 1, 1, C.coral, 8);
      for (let i = 0; i < 3; i++) { const a = i * Math.PI * 2 / 3; r.box(Math.sin(a) * 9.5, Math.cos(a) * 9.5 - 9, 0, 1.2, 18, .3, C.white, 0, 0, -a); }
      const rm2 = r.mesh(mats.solid); rm2.position.set(x, y + 42.2, z + 3.8); rm2.rotation.z = rnd() * 6; scene.add(rm2); spin.push({ o: rm2, axis: 'z', speed: .9 + rnd() * .3 });
    }

    scene.add(PV.mesh(mats.pave), K.mesh(mats.slab, false), WL.mesh(mats.wall), BR.mesh(mats.brick), RT.mesh(mats.tile), CW.mesh(mats.curtain), S.mesh(mats.solid), SH.mesh(mats.shell), W.mesh(mats.window, false), G.mesh(mats.ground, false), P.mesh(mats.paint, false), L.mesh(mats.lamp, false, false));
    const gl = GL.mesh(mats.glass, false, false); gl.renderOrder = 3; scene.add(gl); world.glass = gl;

    // ---- trees and rocks ----
    const trunk = h => new Mesher().cyl(0, -.6, 0, .05, .24, h, '#4b3a2b', 8);
    const pine = { wood: trunk(9.4), leaf: Look.treeShape('pine'), mat: Look.foliage('pine') };
    const oak = new Mesher().cyl(0, -.6, 0, .14, .3, 4.6, '#54463a', 8); for (let i = 0; i < 6; i++) oak.cyl(Math.cos(i * 1.05) * .8, 2.9, Math.sin(i * 1.05) * .8, .03, .09, 2.4, '#54463a', 5, Math.sin(i * 1.05) * .7, -Math.cos(i * 1.05) * .7);
    const bush = { wood: oak, leaf: Look.treeShape('leaf'), mat: Look.foliage('leaf') };
    for (const [x, z] of planters) { const m = new T.Mesh(bush.leaf, bush.mat); m.position.set(x, -.75, z); m.rotation.y = x; m.scale.setScalar(.52); m.castShadow = m.receiveShadow = true; scene.add(m); (world.leaves ||= []).push(m); }
    const ico = new T.IcosahedronGeometry(1, 3), ip = ico.attributes.position; for (let i = 0; i < ip.count; i++) { const x = ip.getX(i), y = ip.getY(i), z = ip.getZ(i), k = .72 + noise(x * 1.7 + 9, z * 1.7 + y * 1.3 + 4) * .5 + noise(x * 4 + y * 3, z * 4) * .14; ip.setXYZ(i, x * k * 1.4, y * k * .9, z * k * 1.15); } ico.computeVertexNormals();
    const stone = { wood: new Mesher().add(ico, '#756c62', 0, .1, 0), mat: mats.rock };
    const scatter = (mesher, want, ok, sMin, sMax, r) => {
      const list = []; let tries = 0;
      while (list.length < want && tries++ < want * 14) {
        const x = (rnd() - .5) * 1900, z = (rnd() - .5) * 1900, y = terrain(x, z);
        if (y < -.4 || inField(x, z) || inTown(x, z, 6) || !ok(x, z, y) || roadGap(x, z) < 4) continue;
        if (Math.abs(x) < 8 && z > 780) continue; if (Math.hypot(x - lx, z - lz) < 24 || Math.hypot(x - 120, z + 470) < 18) continue;
        list.push([x, y, z, sMin + rnd() * (sMax - sMin), rnd() * 6.28]);
      }
      const rock = !mesher.leaf, layers = [[mesher.wood.mesh(mats.solid).geometry, rock ? mats.rock : mats.solid]]; if (mesher.leaf) layers.push([mesher.leaf, mesher.mat]);
      layers.forEach(([g, mat], n) => { const im = new T.InstancedMesh(g, mat, list.length), tone = new T.Color();
        list.forEach(([x, y, z, s, a], i) => { const f = r ? .85 + hash(i, 5) * .35 : 1; im.setMatrixAt(i, M4.compose(V1.set(x, y, z), Q.setFromEuler(E.set((hash(i, 1) - .5) * .08, a, (hash(i, 2) - .5) * .08)), V2.set(s * f, s, s * f))); if (n) im.setColorAt(i, tone.setRGB(.95 + hash(i, 7) * .5, 1 + hash(i, 8) * .35, .9 + hash(i, 9) * .3)); if (r && !n) solid(x, z, r, r, y - 1, y + 5 * s); });
        im.castShadow = im.receiveShadow = true; im.frustumCulled = false; scene.add(im); if (n) (world.leaves ||= []).push(im); });
    };
    scatter(pine, 2100, (x, z, y) => noise(x / 80 + 3, z / 80) > .43 && y < 95, .9, 1.9, .9);
    scatter(bush, 700, (x, z, y) => y < 25 && noise(x / 70, z / 70 + 5) > .42, .8, 1.5, .8);
    scatter(stone, 300, (x, z, y) => y > 25 || Math.hypot(x, z) > 900, .6, 2.6, 0);
  }

  // Overview picture for the map
  function drawMap(n) {
    const c = document.createElement('canvas'); c.width = c.height = n; const g = c.getContext('2d'), k = n / SIZE, im = g.createImageData(n, n);
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
      const h = terrain(i / k - HALF, j / k - HALF), o = (j * n + i) * 4;
      const p = h < SEA ? [23, 112, 124] : h < -.6 ? [236, 217, 168] : h < 12 ? [150, 178, 104] : h < 60 ? [124, 152, 92] : [168, 146, 132];
      im.data.set([...p, 255], o);
    }
    g.putImageData(im, 0, 0); g.setTransform(k, 0, 0, k, n / 2, n / 2);
    const rect = (x, z, w, d, s) => { g.fillStyle = s; g.fillRect(x - w / 2, z - d / 2, w, d); };
    rect(0, 490, 612, 312, '#d8cdb6'); rect(-50, 149, 760, 78, '#8c9298'); rect(0, 0, 940, 50, '#3d434a'); rect(0, 72, 900, 20, '#5b6168'); [-440, -150, 150, 440].forEach(x => rect(x, 40, 20, 50, '#5b6168'));
    g.lineJoin = g.lineCap = 'round'; g.strokeStyle = '#fffaf0';
    for (const r of roads) { g.lineWidth = r.w + 5; g.beginPath(); r.points.forEach((p, i) => i ? g.lineTo(...p) : g.moveTo(...p)); g.stroke(); }
    const seen = new Set(); bins.forEach(l => l.forEach(b => { if (seen.has(b) || b.x1 - b.x0 < 8 || b.z1 - b.z0 < 6 || b.y1 < 3) return; seen.add(b); g.fillStyle = '#b0705c'; g.fillRect(b.x0, b.z0, b.x1 - b.x0, b.z1 - b.z0); }));
    rect(0, 910, 10, 220, '#a9744a'); g.fillStyle = '#fbfaf4'; for (let x = -390; x <= 390; x += 40) g.fillRect(x - 11, -3, 22, 6);
    return c;
  }

  // White where long grass grows
  function drawMask(n) {
    const c = document.createElement('canvas'); c.width = c.height = n; const g = c.getContext('2d'), k = n / SIZE, im = g.createImageData(n, n);
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const x = i / k - HALF, z = j / k - HALF, h = terrain(x, z), sl = Math.abs(terrain(x + 4, z) - h) + Math.abs(terrain(x, z + 4) - h), o = (j * n + i) * 4, v = h < -.5 || Math.hypot(x, z) > COAST - 50 || sl > 3 || h > 75 ? 0 : inField(x, z) ? 150 : 255; im.data[o] = im.data[o + 1] = im.data[o + 2] = v; im.data[o + 3] = 255; }
    g.putImageData(im, 0, 0); g.setTransform(k, 0, 0, k, n / 2, n / 2); g.fillStyle = g.strokeStyle = '#000'; const box = (x, z, w, d) => g.fillRect(x - w / 2 - 1.2, z - d / 2 - 1.2, w + 2.4, d + 2.4);
    [[0, 490, 616, 316], [0, 0, 940, 49], [0, 72, 900, 20], [-50, 149, 760, 78], [0, 222, 152, 74], [140, 290, 130, 66], [69, 290, 12, 9], [-330, 211, 182, 42], [195, 214, 36, 22], [247, 212, 44, 24], [-129, 220, 42, 18], [125, 227, 18, 24], ...[-440, -150, 150, 440].map(x => [x, 40, 20, 50]), ...[-300, -150, 0, 150].map(x => [x, 96, 20, 32])].forEach(b => box(...b));
    for (const r of roads) { g.lineWidth = r.w + 2.6; g.beginPath(); r.points.forEach((p, i) => i ? g.lineTo(...p) : g.moveTo(...p)); g.stroke(); } return c;
  }

  function place(x, z, y) {
    const r = Math.hypot(x, z);
    if (Math.abs(x) < 80 && z > 198 && z < 256) return 'Terminal';
    if (Math.abs(x) < 545 && z > -65 && z < 335) return 'Tern Island Airfield';
    if (inTown(x, z, 10)) return Math.abs(x) < 60 && z > 440 && z < 540 ? 'Market square' : 'Lowtide town';
    if (Math.abs(x) < 24 && z > 850 && z < 1026) return 'The long pier';
    if (Math.hypot(x - 640, z + 610) < 90) return 'Lighthouse head';
    if (z < -170 && r < RING - 30) return 'Heather ridge';
    if (r > 990) return 'Open sea';
    if (Math.abs(r - RING) < 30) return 'Coast road';
    return r > 860 ? 'The shore' : 'Island meadows';
  }

  const indoors = (x, z) => Math.abs(x) < 75 && Math.abs(z - 222) < 21.5;
  return { world, grid, SEG, indoors, drawMask, SEA, C, Mesher, mats, build, terrain, floor, pushOut, inside, nodes, links, parking, spin, beacons, drawMap, place, xs, zs, SIZE, clamp, lerp, smooth, get sock() { return sock; } };
})();
