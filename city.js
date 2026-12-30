// CSMIA Simulator, LEVEL 1: the rules that fill the world. Where streets, buildings, shops, wires, airfield equipment and the far
// skyline go. Everything keeps clear of what already stands: roads, footpaths, trees, parked cars, the runway and every moving vehicle's line.
const City = (() => {
  const T = THREE, W = World, { put, at } = Parts, { SEA, C, clamp } = W, { BAY, STOREY, SKIN } = Look, PI = Math.PI, RING = 800;
  const group = Parts.group, solids = [], ground = [];
  const rnd = Seed.stream(7001), pick = a => a[Math.floor(rnd() * a.length)], rand = (a, b) => a + rnd() * (b - a), chance = p => rnd() < p;
  const col = new T.Color(), shade = (c, k = .08) => { col.set(c); const v = 1 + (rnd() - .5) * 2 * k; return col.clone().multiplyScalar(v).offsetHSL((rnd() - .5) * .012, 0, 0); };
  const WALLS = ['#cdbb98', '#c79a78', '#b9c2b4', '#d8d0bd', '#c9a5a0', '#9fb3b8', '#d2bd86', '#b8a488', '#a8b39a', '#c4beb0', '#b98f86', '#d9c9a6'], TRIMS = ['#d8d3c6', '#8a4a3a', '#5a6f78', '#b0a890', '#e2ddd0'], CLOTHS = ['#b23a2a', '#2f6a8a', '#d8a030', '#3f7a4a', '#7a3a6a', '#c8c2b0'], SHUT = ['#5f7f8c', '#8a8f90', '#7a5a4a', '#4f6f5a', '#9a8a5a'], PAINT = ['#7d1c14', '#1c3a56', '#a9adb0', '#d6d6d1', '#23262a', '#2f5a4b', '#8a6a2a'];

  // ---------- what is already there ----------
  const GRID = 24, taken = new Map();
  const claim = (x, z, hw, hd) => { const r = { x, z, hw, hd }; for (let i = Math.floor((x - hw) / GRID); i <= Math.floor((x + hw) / GRID); i++) for (let j = Math.floor((z - hd) / GRID); j <= Math.floor((z + hd) / GRID); j++) { const k = i * 999 + j; if (!taken.has(k)) taken.set(k, []); taken.get(k).push(r); } };
  const clear = (x, z, hw, hd) => { for (let i = Math.floor((x - hw) / GRID); i <= Math.floor((x + hw) / GRID); i++) for (let j = Math.floor((z - hd) / GRID); j <= Math.floor((z + hd) / GRID); j++) for (const r of taken.get(i * 999 + j) || []) if (Math.abs(r.x - x) < r.hw + hw && Math.abs(r.z - z) < r.hd + hd) return false; return true; };
  const KEEP = [[0, 92, 1096, 326], [0, 262, 236, 170], [190, 290, 150, 82], [-180, 300, 16, 90], [300, 300, 16, 90], [0, 900, 60, 260], [0, 0, 1640, 124], [0, 490, 612, 312]];   // airfield, terminal and forecourt, car park, gate roads, pier, both ends of the runway, the town's own blocks
  const land = (x, z, hw, hd) => { for (const a of [-1, 1]) for (const b of [-1, 1]) { const h = W.terrain(x + a * hw, z + b * hd); if (Math.abs(h) > .03) return false; } return true; };
  // room for something here? gap is how far it has to stay from the edge of a road
  function free(x, z, hw, hd, gap = 3) {
    for (const [a, b, w, d] of KEEP) if (Math.abs(x - a) < w / 2 + hw && Math.abs(z - b) < d / 2 + hd) return false;
    if (!clear(x, z, hw, hd) || !land(x, z, hw, hd)) return false;
    for (const a of [-1, 0, 1]) for (const b of [-1, 0, 1]) if (W.roadGap(x + a * hw, z + b * hd) < gap) return false; return true;
  }
  const solid = (x, z, w, d, y0, y1, ry = 0) => { const b = W.solid(x, z, w, d, y0, y1, ry); b.lv = 1; solids.push(b); return b; };
  function survey() {
    for (const b of W.boxes) if (b.y1 > .3 && b.y0 < 40 && !b.moves) claim(b.x, b.z, (b.x1 - b.x0) / 2, (b.z1 - b.z0) / 2);
    for (const p of W.parking) claim(p.x, p.z, 3.2, 3.2);
  }

  // ---------- one building ----------
  // x, z centre; w along the street, d deep; ry turns its front (+z) to the street
  function building(x, z, w, d, floors, ry, { type = 'home', rich = true } = {}) {
    const h = floors * STOREY, wall = shade(pick(type === 'office' ? ['#b9bdbd', '#8f989b', '#c8c2b4', '#7d868a'] : WALLS)), trim = shade(pick(type === 'office' ? ['#b8bcbc', '#8d9497', '#5a6f78', '#d8d3c6'] : TRIMS), .04), turned = Math.abs(Math.sin(ry)) > .5, wx = turned ? d : w, wz = turned ? w : d, base = .1;
    put(type, x, base, z, w - SKIN * 2, h, d - SKIN * 2, ry, wall); claim(x, z, wx / 2, wz / 2); solid(x, z, wx, wz, 0, base + h + .9);
    const shops = type === 'shop', awn = chance(.5), grills = chance(.55), shady = chance(.7), rail = Math.floor(rnd() * 3), window = pick(['#e6e4dc', '#e6e4dc', '#4a3a2c', '#8f989b', '#5d7a6a']);
    for (let k = 0; k < 4; k++) {
      const wide = k % 2 ? d : w, off = (k % 2 ? w : d) / 2, a = ry + k * PI / 2, n = Math.max(1, Math.floor(wide / BAY + .5)), bw = wide / n, street = k === 0, X = x + Math.sin(a) * off, Z = z + Math.cos(a) * off;
      at(X, base, Z, a);
      put('parapet', 0, h, 0, wide, 1, 1, 0, wall);
      if (type === 'office') { for (let f = 0; f <= floors; f++) put('band', 0, f * STOREY - .1, -.06, wide + .1, 3.2, 1.6, 0, trim); for (let i = 0; i <= n; i++) put('fin', (i / n - .5) * wide, 0, .04, .12, h, .34, 0, trim); continue; }
      const stack = []; for (let i = 0; i < n; i++) stack.push(n > 2 && (street || k === 2) && (i + rail) % 3 === 1);
      for (let f = 0; f < floors; f++) for (let i = 0; i < n; i++) {
        const u = ((i + .5) / n - .5) * wide, y = f * STOREY, open = shops && f === 0;
        put(open ? 'front' : 'panel', u, y, 0, bw, 1, 1, 0, wall);
        if (open) { if (!street) { put('shutter', u, 0, -SKIN + .02, bw * .98, 1, 1, 0, shade(pick(SHUT))); continue; }
          if (chance(.62)) { put('stock', u, 0, -SKIN + .12, bw * .96, 1, .5); put('tube', u, 2.36, -.02); } else put('shutter', u, 0, -SKIN + .02, bw * .98, 1, 1, 0, shade(pick(SHUT)));
          put('sign', u, 2.52, .03, bw * .95 / 3, 1, 1, 0, new T.Color(Math.floor(rnd() * Parts.SHOPS.length), 0, 0)); if (awn && chance(.8)) put('awning', u, 0, .02, bw * .96, 1, 1, 0, shade(pick(CLOTHS))); if (chance(.35)) put('crate', u + rand(-.8, .8), 0, .75, 1, 1, 1, rand(-.2, .2), pick(['#d8932a', '#c8382a', '#7a9a35', '#e0c060'])); if (chance(.16)) put('blade', bw / 2 + u - .05, 3.05, 1.25, .9, 1, 1, PI / 2, new T.Color(Math.floor(rnd() * Parts.SHOPS.length), 0, 0));
          continue; }
        if (f === 0 && street && i === n >> 1) { put('door', u, .02, .02, 1, 1, 1, 0, pick(['#3d2a1d', '#24443a', '#4a1f18', '#2b3a4a'])); put('meter', u + 1.35, 0, 0); continue; }
        put('frame', u, y, -SKIN + .05, bw, 1, 1, 0, window); put('sill', u, y, 0, bw, 1, 1, 0, trim);
        if (stack[i] && f > 0) { put('balcony', u, y - .06, 0, bw * .98, 1, 1, 0, trim); if (chance(.3)) put('laundry', u, y, 0, bw * .8, 1, 1); if (chance(.35)) put('plants', u, y - .06, 0, 1, 1, 1); }
        else { if (shady) put('chajja', u, y, 0, bw, 1, 1, 0, trim); if (grills && f < 5 && chance(.75)) put('grill', u, y, 0, bw, 1, 1, 0, pick(['#e6e4dc', '#4a4f52', '#7a6a5a'])); if (chance(.26)) put('ac', u + rand(-.3, .3), y + .12, 0); if (chance(.07)) put('laundry', u, y - .1, -.35, bw * .55, 1, 1); }
      }
      for (let f = 1; f <= floors; f++) put('band', 0, f * STOREY - .08, 0, wide + .08, 1, 1, 0, trim);
      // rain and waste pipes run down between the windows, clipped to the wall at every storey
      const pipes = Math.min(n - 1, 1 + Math.floor(n / 3)), tone = pick(['#6f7476', '#8a5a48', '#b8b4a8', '#4f5a5e']); for (let i = 0; i < pipes; i++) { const u = (Math.floor((i + 1) * n / (pipes + 1)) / n - .5) * wide + (street && shops ? .12 : 0), low = shops && street ? STOREY + .1 : .05; put('pipe', u, low, .09, 1, h - low + .4, 1, 0, tone); for (let f = shops && street ? 1 : 0; f < floors; f++) put('clamp', u, f * STOREY + 1.6, .07, 1, 1, 1, 0, tone); if (chance(.5)) put('pipe', u + .17, low, .08, .7, h - low - .4, .7, 0, tone); }
    }
    roof(x, z, w, d, base + h, ry, type); at();
  }
  function roof(x, z, w, d, y, ry, type) {
    at(x, y, z, ry); const lift = d > 9 && w > 9; if (lift) put('cabin', -w * .2, 0, -d * .12, type === 'office' ? 1.6 : 1, type === 'office' ? 1.3 : 1, 1, 0, shade(pick(WALLS)));
    const tanks = clamp(Math.round(w * d / 110), 1, 4); for (let i = 0; i < tanks; i++) put('tank', w * .28 - (i % 2) * 1.6, 0, -d * .22 + (i >> 1) * 1.7, 1, 1, 1, rand(0, 6)); if (type === 'office') { for (let i = 0; i < 4; i++) put('ac', -w * .3 + i * 2.6, .2, d * .3, 2.2, 1.7, 3); return; }
    for (let i = 0; i < 3; i++) if (chance(.55)) put('dish', rand(-.42, .42) * w, 0, rand(.1, .42) * d, 1, 1, 1, rand(-.7, .7)); if (chance(.5)) put('aerial', rand(-.4, .4) * w, 0, -d * .38, 1, 1, 1, rand(0, 3)); if (chance(.22)) for (let i = 0; i < 3; i++) put('solar', -w * .1 + i * 2, 0, d * .28); if (chance(.3)) put('laundry', 0, 0, d * .15, 4, 1, 1, .1);
    if (chance(.12) && w > 11) { put('hoarding', 0, 1.3, d * .3, 1, 1, 1, 0, new T.Color(Math.floor(rnd() * 8), 0, 0)); put('hoardleg', 0, 1.3, d * .3); }
  }
  // the paved plot a building stands on; long grass does not grow through it
  const plot = (x, z, w, d, name = 'plot', y = .1) => { put(name, x, -.06, z, w, y + .06, d, 0, name === 'lane' ? '#46494c' : shade('#8f8a80', .05)); solid(x, z, w, d, -1, y); ground.push([x, z, w, d]); };

  // ---------- the town that is already there gets its missing pieces ----------
  const DOORS = ['#5a3a26', '#24544a', '#6a2a20', '#2f4a66'];
  function oldTown() {
    for (const b of W.homes) {
      const fl = Math.floor(b.h / 3.3), tall = b.h > 7; for (let k = 0; k < 4; k++) { const wide = k % 2 ? b.d : b.w, off = (k % 2 ? b.w : b.d) / 2, a = k * PI / 2, n = Math.max(1, Math.floor(wide / 3.6)); at(b.x + Math.sin(a) * off, .06, b.z + Math.cos(a) * off, a);
        for (let f = 0; f < fl; f++) for (let i = 0; i < n; i++) { const u = ((i + .5) / n - .5) * wide, y = f * 3.3 + .25, door = f === 0 && k % 2 === 0 && i === n >> 1; if (door) { put('doorway', u, .04, 0, 1, 1, 1, 0, DOORS[Math.abs(Math.round(b.x * 7 + b.z * 3 + k)) % 4]); put('meter', u + 1.5, 0, 0); continue; }
          if (chance(.3)) put('ac', u + rand(-.3, .3), y - .02, .05); if (f && chance(.22)) put('grill', u, y + .05, .06, 2.7, 1.08, 1, 0, pick(['#e6e4dc', '#4a4f52'])); else if (tall && f && chance(.35)) put('chajja', u, y + .15, .05, 2.6, 1, .9, 0, '#b8b3a7'); if (chance(.1)) put('laundry', u, y - .1, -.3, 1.6, 1, 1); }
        if (k % 2 === 0) for (const s of [-1, 1]) { const u = s * wide * .31; put('sign', u, tall ? 3.72 : 2.95, tall ? 1.95 : .12, wide * .3 / 3, 1, 1, 0, new T.Color(Math.floor(rnd() * Parts.SHOPS.length), 0, 0)); if (!tall) put('awning', u, .02, .05, wide * .3, 1, .9, 0, shade(pick(CLOTHS))); if (chance(.5)) put('crate', u + rand(-1, 1), .1, .8, 1, 1, 1, 0, pick(['#d8932a', '#c8382a', '#7a9a35'])); put('tube', u, 2.72, .1); }
        put('pipe', wide * .5 - .7, 0, .09, 1, b.h, 1, 0, '#6f7476'); for (let f = 0; f < fl; f++) put('clamp', wide * .5 - .7, f * 3.3 + 1.6, .07, 1, 1, 1, 0, '#6f7476'); }
      if (tall) { at(b.x, b.h + .9, b.z); put('tank', -b.w * .3, 0, b.d * .28); put('tank', -b.w * .3 + 1.7, 0, b.d * .28); for (let i = 0; i < 3; i++) put('dish', rand(-.4, .4) * b.w, 0, b.d * .4, 1, 1, 1, rand(-.6, .6)); put('aerial', b.w * .38, 0, -b.d * .35); }
    }
    at();
    const { xs, zs } = W; for (let bx = 0; bx < 5; bx++) for (let bz = 0; bz < 3; bz++) {
      const cx = (xs[bx] + xs[bx + 1]) / 2, cz = (zs[bz] + zs[bz + 1]) / 2;
      // painted kerb stones, black and white by turns, all the way round
      for (let i = 0; i < 54; i++) for (const s of [-1, 1]) put('kerb', cx - 53 + i * 2, 0, cz + s * 44.35, 1, 1, 1, 0, i % 2 ? '#c9c7bd' : '#1f2122'); for (let i = 0; i < 44; i++) for (const s of [-1, 1]) put('kerb', cx + s * 54.35, 0, cz - 43 + i * 2, 1, 1, 1, PI / 2, i % 2 ? '#c9c7bd' : '#1f2122');
      if (bx === 2 && bz === 1) { square(cx, cz); continue; }
      // narrow buildings squeeze into the gaps, always inside the path that people walk round the block
      for (let t = 0, got = 0; t < 260 && got < 9; t++) { const w = rand(7, 14), d = rand(8, 13), x = cx + rand(-48.4 + w / 2, 48.4 - w / 2), s = chance(.5) ? 1 : -1, z = cz + s * rand(5, 38.4 - d / 2); if (Math.abs(z - cz) + d / 2 > 38.4 || !clear(x, z, w / 2 + 1.1, d / 2 + 1.5)) continue; building(x, z, w, d, 2 + Math.floor(rnd() ** 1.4 * 5), s > 0 ? 0 : PI, { type: chance(.6) ? 'shop' : 'home' }); got++; }
      // trees and benches where there is still room
      for (let t = 0, got = 0; t < 60 && got < 5; t++) { const x = cx + rand(-47, 47), z = cz + rand(-37, 37); if (!clear(x, z, 1.6, 1.6)) continue; tree(x, z, rand(.7, 1.05), .16); if (chance(.5) && clear(x, z + 2, .9, .5)) put('bench', x, .16, z + 2); got++; }
      furniture(cx, cz, 54.5, 44.5);
    }
  }
  function tree(x, z, s, y = 0) { put('trunk', x, y, z, s, s, s, rnd() * 6); put('leaves', x, y, z, s, s * rand(.9, 1.1), s, rnd() * 6, col.setRGB(rand(.95, 1.35), rand(1, 1.3), rand(.9, 1.15)).clone()); put('guard', x, y, z, 1, 1, 1, 0, pick(['#d8d4c8', '#8a3a2a', '#3a6a5a'])); claim(x, z, .7, .7); solid(x, z, .9, .9, y, y + 4); }
  function palmTree(x, z, s, y = 0) { put('stem', x, y, z, s, s, s, x * 1.7); put('fronds', x, y, z, s, s, s, x * 1.7); claim(x, z, .5, .5); solid(x, z, .6, .6, y, y + 5 * s); }
  // stalls, carts, scooters in a row and bins, on the strip of pavement between the walkers and the kerb, or against the houses
  function furniture(cx, cz, hx, hz) {
    for (const s of [-1, 1]) for (const [len, o, turn] of [[hx, hz, 0], [hz, hx, PI / 2]]) for (let u = -len + 7; u < len - 7; u += rand(5, 9)) {
      const put2 = (name, a, q, ry, c, r = [.6, .6]) => { const x = turn ? cx + s * a : cx + q, z = turn ? cz + q : cz + s * a; if (!clear(x, z, ...r)) return false; put(name, x, .16, z, 1, 1, 1, ry, c); claim(x, z, ...r); solid(x, z, r[0] * 1.6, r[1] * 1.6, .1, 1.3); return true; };
      const out = turn ? s * PI / 2 : s > 0 ? 0 : PI, k = rnd();   // inner line o-6.6 stands against the houses, outer line o-.9 at the kerb
      if (k < .34) { const n = 3 + Math.floor(rnd() * 4); for (let i = 0; i < n; i++) put2('scooter', o - 1.05, u + i * .85, out + PI + rand(-.12, .12), shade(pick(PAINT)), [.42, .42]); u += n * .8; }
      else if (k < .46) put2('bin', o - 6.4, u, out, pick(['#2f6a45', '#2b4a7a', '#8a8f90'])); else if (k < .56) put2('stall', o - 6.7, u, out, '#ffffff', [1.3, .8]); else if (k < .66) put2('cart', o - 6.8, u, out, '#ffffff', [1, .8]); else if (k < .74) put2('bench', o - 6.5, u, out, '#ffffff', [.9, .5]); else if (k < .82) put2('bollard', o - .7, u, 0, '#d8a516', [.2, .2]);
    }
  }
  function square(cx, cz) { for (let i = 0; i < 8; i++) { const x = cx - 35 + i % 4 * 23, z = cz + (i < 4 ? -26 : 26); for (let k = 0; k < 4; k++) put('crate', x - 2.2 + k * 1.45, .16, z + (i < 4 ? 2.1 : -2.1), 1, 1, 1, 0, pick(['#d8932a', '#c8382a', '#7a9a35', '#e0c060'])); put('tube', x, 2.9, z); } for (const [dx, dz] of [[-18, -11], [18, -11], [-18, 11], [18, 11], [-40, 0], [40, 0]]) { put('planter', cx + dx, .2, cz + dz); solid(cx + dx, cz + dz, 1.3, 1.3, 0, .8); palmTree(cx + dx, cz + dz, .8, .6); put('bench', cx + dx, .2, cz + dz + 1.5); put('bench', cx + dx, .2, cz + dz - 1.5, 1, 1, 1, PI); } furniture(cx, cz, 54.5, 44.5); }

  // ---------- wires from pole to pole, sagging in between ----------
  function cable(x0, y0, z0, x1, y1, z1, sag) { const dx = x1 - x0, dy = y1 - y0, dz = z1 - z0, l = Math.hypot(dx, dz); put('wire', x0, y0, z0, Math.hypot(l, dy), sag, 1, Math.atan2(-dz, dx), '#fff', 0, Math.atan2(dy, l)); }
  function line(x0, z0, x1, z1, gap = 30, y = .1) {
    const len = Math.hypot(x1 - x0, z1 - z0), n = Math.max(1, Math.round(len / gap)), ry = Math.atan2(x1 - x0, z1 - z0), c = Math.cos(ry), s = Math.sin(ry); let was = null;
    for (let i = 0; i <= n; i++) { const x = x0 + (x1 - x0) * i / n, z = z0 + (z1 - z0) * i / n; if (!clear(x, z, .3, .3)) { continue; } put('pole', x, y, z, 1, 1, 1, ry); solid(x, z, .4, .4, 0, 8.6); claim(x, z, .3, .3);
      if (was) { for (const [o, h] of [[-.76, 7.62], [-.27, 7.62], [.27, 7.62], [.76, 7.62], [-.58, 8.42], [.58, 8.42], [0, 6.7]]) cable(was[0] + c * o, y + h, was[1] - s * o, x + c * o, y + h, z - s * o, h < 7 ? 1.1 : .75); } was = [x, z]; }
  }
  function streetWires() { const { xs, zs } = W; for (const x of xs) for (let i = 0; i < 3; i++) line(x - 6.5, zs[i] + 8, x - 6.5, zs[i + 1] - 8, 28, .16); for (const z of zs) for (let i = 0; i < 5; i++) line(xs[i] + 8, z + (z === 340 ? 6.5 : -6.5), xs[i + 1] - 8, z + (z === 340 ? 6.5 : -6.5), 26, .16);
    // the lamps that already stand in the town now light the road under them
    for (const x of xs) for (let i = 0; i < 3; i++) put('pool', x + 4.4, .17, zs[i] + 50, 13, 1, 13, 0, '#ffb668'); for (const z of zs) for (let i = 0; i < 5; i++) put('pool', xs[i] + 60, .17, z + (z === 340 ? -4.4 : 4.4), 13, 1, 13, 0, '#ffb668');
    for (const x of xs) for (let i = 0; i < 3; i++) for (const q of [24, 74]) { const X = x + 6.6, Z = zs[i] + q; if (!clear(X, Z, .25, .25)) continue; put('lamppost', X, .16, Z, 1, 1, 1, -PI / 2); put('lampglow', X, .16, Z, 1, 1, 1, -PI / 2); put('pool', x + 4.6, .17, Z, 13, 1, 13, 0, '#ffb668'); solid(X, Z, .3, .3, 0, 7); claim(X, Z, .25, .25); }
    // a few cross the street, high above the traffic, into the houses
    for (const b of W.homes) if (chance(.8)) { const s = b.z > (zs[0] + zs[1]) / 2 ? 1 : -1; const q = Math.min(...zs.map(v => Math.abs(v - b.z))), z = zs.find(v => Math.abs(v - b.z) === q), side = Math.sign(z - b.z) || s, x = b.x + rand(-3, 3); cable(x, Math.min(b.h, 7), b.z + side * b.d / 2, x + rand(-6, 6), 7.7, z + (z === 340 ? 6.5 : -6.5), .5); } }
  const lamp = (x, z, ry, y = .1) => { if (!clear(x, z, .25, .25)) return; put('lamppost', x, y, z, 1, 1, 1, ry); put('lampglow', x, y, z, 1, 1, 1, ry); put('pool', x + Math.sin(ry) * 1.6, y + .06, z + Math.cos(ry) * 1.6, 11, 1, 11, 0, '#ffb668'); solid(x, z, .3, .3, 0, 7); claim(x, z, .25, .25); };

  // ---------- new streets on both sides of the town ----------
  const LANES = [];
  function districts() {
    const lane = (x0, z0, x1, z1, w = 7) => { const alongX = z0 === z1, len = Math.abs(x1 - x0) + Math.abs(z1 - z0), x = (x0 + x1) / 2, z = (z0 + z1) / 2; LANES.push([x0, z0, x1, z1, w]); plot(x, z, alongX ? len : w, alongX ? w : len, 'lane', .05); claim(x, z, (alongX ? len : w) / 2 + 1.6, (alongX ? w : len) / 2 + 1.6); };
    // a street is moved a little to wherever the fewest trees stand in it
    const trees = W.boxes.filter(b => Math.abs(b.w - .45) < .01 || Math.abs(b.w - .4) < .01), hits = (x0, z0, x1, z1, m) => trees.filter(t => t.x > Math.min(x0, x1) - m && t.x < Math.max(x0, x1) + m && t.z > Math.min(z0, z1) - m && t.z < Math.max(z0, z1) + m);
    const best = make => { let b = null, n = 1e9; for (let o = 0; o <= 28; o += .5) for (const s of [1, -1]) { const l = make(o * s), h = hits(...l, 4.1).length * 8 + hits(...l, 6).length + o * .03; if (h < n) { n = h; b = l; } } return b; };
    const reach = v => Math.sqrt(786 * 786 - v * v);
    for (const s of [-1, 1]) { for (const z of [440, 540, 640]) lane(...best(o => [s * 306, z + o, s * (reach(z + o) - 8), z + o])); for (const x of [400, 505, 610]) lane(...best(o => [s * (x + o), 346, s * (x + o), Math.min(700, reach(x + o) - 10)])); lane(...best(o => [s * (640 + o), 90, s * (640 + o), 334])); }
    lane(...best(o => [-300, 712 + o, -67, 712 + o])); lane(...best(o => [67, 712 + o, 300, 712 + o])); lane(-53, 712, 53, 712);
    // an old tree that still stands in a street keeps its place, inside a ring of painted stones
    for (const l of LANES) for (const t of hits(...l.slice(0, 4), l[4] / 2 + .4)) for (let i = 0; i < 6; i++) { const a = i / 6 * 2 * PI; put('kerb', t.x + Math.sin(a) * .95, .03, t.z + Math.cos(a) * .95, .55, 1.1, .8, a, i % 2 ? '#c9c7bd' : '#1f2122'); }
    // buildings line both sides of every street, shoulder to shoulder, with small gaps
    const row = (x0, z0, x1, z1, half, side, opt) => { const len = Math.hypot(x1 - x0, z1 - z0), ux = (x1 - x0) / len, uz = (z1 - z0) / len, nx = -uz * side, nz = ux * side, ry = Math.atan2(-nx, -nz);
      for (let s = 6; s < len - 6;) { let done = false; for (const k of [1, .72, .5]) { const w = Math.round(rand(...opt.w) * k * 2) / 2, d = Math.round(rand(...opt.d) * (k < 1 ? .85 : 1) * 2) / 2, set = half + 3.4 + d / 2, x = x0 + ux * (s + w / 2) + nx * set, z = z0 + uz * (s + w / 2) + nz * set, across = Math.abs(ux) < .5, hw = (across ? d : w) / 2, hd = (across ? w : d) / 2; if (s + w > len - 4 || !free(x, z, hw + .7, hd + .7, 2.4)) continue;
          const r = Math.hypot(x, z), tall = opt.tall && r > 560 && chance(opt.tall), floors = tall ? 12 + Math.floor(rnd() * 9) : opt.f[0] + Math.floor(rnd() ** 1.5 * (opt.f[1] - opt.f[0] + 1)), type = tall ? pick(['home', 'home', 'office']) : chance(opt.office || .08) ? 'office' : chance(.62) ? 'shop' : 'home';
          plot(x - nx * 1.6, z - nz * 1.6, across ? d + 3.2 : w + 1.2, across ? w + 1.2 : d + 3.2); building(x, z, w, d, floors, ry, { type }); s += w + (chance(.75) ? rand(.9, 1.8) : rand(3, 6)); done = true; break; } if (!done) s += 4; } };
    const main = { w: [13, 22], d: [12, 17], f: [4, 8], tall: .1, office: .16 }, back = { w: [9, 17], d: [9, 14], f: [2, 6], tall: .09 };
    row(-716, 340, -200, 340, 5.5, 1, main); row(-716, 340, -306, 340, 5.5, -1, main); row(306, 340, 716, 340, 5.5, 1, main); row(312, 340, 716, 340, 5.5, -1, main);
    for (const [x0, z0, x1, z1, w] of LANES) for (const s of [1, -1]) row(x0, z0, x1, z1, w / 2, s, back);
    for (const [x, a, b] of [[-300, 346, 640], [300, 346, 640]]) row(x, a, x, b, 5.5, Math.sign(-x) * -1, main); row(-296, 640, -66, 640, 5.5, 1, main); row(66, 640, 296, 640, 5.5, 1, main); row(-54, 640, 54, 640, 5.5, 1, main); for (const x of [-60, 60]) for (const s of [1, -1]) row(x, 646, x, 780, 5.5, s, back);
    // lamps on one side, poles and wires on the other, then trees in whatever gaps are left
    for (const [x0, z0, x1, z1, w] of LANES) { const alongX = z0 === z1, len = Math.abs(x1 - x0) + Math.abs(z1 - z0), sx = Math.sign(x1 - x0), sz = Math.sign(z1 - z0), o = w / 2 + .8, n = Math.floor(len / 28); for (let i = 0; i <= n; i++) { const s = 6 + i * (len - 12) / Math.max(1, n); lampAt(alongX ? x0 + sx * s : x0 - o, alongX ? z0 - o : z0 + sz * s, alongX ? 0 : PI / 2); } wiresAt(alongX ? x0 + sx * 6 : x0 + o, alongX ? z0 + o : z0 + sz * 6, alongX ? x1 - sx * 6 : x1 + o, alongX ? z1 + o : z1 - sz * 6); }
    // rickshaws and scooters parked against one edge of a lane; five metres stay free beside them
    for (const [x0, z0, x1, z1, w] of LANES) { const alongX = z0 === z1, len = Math.abs(x1 - x0) + Math.abs(z1 - z0), sx = Math.sign(x1 - x0), sz = Math.sign(z1 - z0); for (let s = 14; s < len - 14; s += rand(9, 24)) { const o = w / 2 - .75, x = alongX ? x0 + sx * s : x0 + o, z = alongX ? z0 + o : z0 + sz * s; if (LANES.some(l => l[0] !== x0 && Math.abs(x - clamp(x, Math.min(l[0], l[2]), Math.max(l[0], l[2]))) < 7 && Math.abs(z - clamp(z, Math.min(l[1], l[3]), Math.max(l[1], l[3]))) < 7) || W.roadGap(x, z) < 4) continue;
      if (chance(.55)) { put('rickshaw', x, .05, z, 1, 1, 1, alongX ? PI / 2 : 0); solid(x, z, alongX ? 2.7 : 1.4, alongX ? 1.4 : 2.7, 0, 1.8); } else for (let i = 0; i < 3; i++) { const X = x + (alongX ? i * .85 : .1), Z = z + (alongX ? .1 : i * .85); put('scooter', X, .05, Z, 1, 1, 1, (alongX ? 0 : PI / 2) + rand(-.1, .1), shade(pick(PAINT))); solid(X, Z, alongX ? .6 : 1.5, alongX ? 1.5 : .6, 0, 1.2); } if (chance(.3)) put('manhole', alongX ? x : x0, .05, alongX ? z0 : z); } }
    for (let x = 330; x < 700; x += 32) for (const s of [-1, 1]) lampAt(s * x, 346.8, PI); for (let x = -690; x < 700; x += 32) if (Math.abs(x) > 130 && Math.abs(x + 180) > 12 && Math.abs(x - 300) > 12) lampAt(x, 333.2, 0);
    for (let t = 0, got = 0; t < 2600 && got < 260; t++) { const a = rnd() * 2 * PI, r = 340 + rnd() * 440, x = Math.cos(a) * r, z = Math.sin(a) * r; if (z < 90 || !free(x, z, 1.4, 1.4, 1.5)) continue; chance(.6) ? tree(x, z, rand(.75, 1.3)) : palmTree(x, z, rand(.85, 1.25)); got++; }
  }
  // lamps and poles stand on the strip that the street itself has claimed, so they only look out for other things
  const onLane = (x, z, m) => LANES.some(([x0, z0, x1, z1, w]) => Math.hypot(x - clamp(x, Math.min(x0, x1), Math.max(x0, x1)), z - clamp(z, Math.min(z0, z1), Math.max(z0, z1))) < w / 2 + m);
  const lampAt = (x, z, ry) => { if (W.roadGap(x, z) < .7 || onLane(x, z, .5)) return; put('lamppost', x, .02, z, 1, 1, 1, ry); put('lampglow', x, .02, z, 1, 1, 1, ry); put('pool', x + Math.sin(ry) * 1.6, .16, z + Math.cos(ry) * 1.6, 11, 1, 11, 0, '#ffb668'); solid(x, z, .3, .3, 0, 7); };
  const wiresAt = (x0, z0, x1, z1) => { const n = Math.max(1, Math.round(Math.hypot(x1 - x0, z1 - z0) / 28)), ry = Math.atan2(x1 - x0, z1 - z0), c = Math.cos(ry), s = Math.sin(ry); let was = null; for (let i = 0; i <= n; i++) { const x = x0 + (x1 - x0) * i / n, z = z0 + (z1 - z0) * i / n; if (W.roadGap(x, z) < .7) { was = null; continue; } if (onLane(x, z, .5)) continue; put('pole', x, 0, z, 1, 1, 1, ry); solid(x, z, .4, .4, 0, 8.6); if (was) for (const [o, h] of [[-.76, 7.52], [-.27, 7.52], [.27, 7.52], [.76, 7.52], [-.58, 8.32], [.58, 8.32], [0, 6.6]]) cable(was[0] + c * o, h, was[1] - s * o, x + c * o, h, z - s * o, h < 7 ? 1.1 : .7); was = [x, z]; } };

  // ---------- low lanes of small houses beyond the airfield fence ----------
  function lowRise() {
    const R = ['#5f7f96', '#7a6a5a', '#8d9497', '#6a4a3a', '#4a78a8', '#9a9488', '#7d5a48', '#a8a49a'], H = ['#b9a88c', '#9fb0b4', '#c8b0a0', '#a8b09a', '#c9bfa6', '#b88f80', '#9a9a94'];
    for (const s of [-1, 1]) for (let j = 0; j < 31; j++) for (let i = 0; i < 28; i++) {
      if (j % 5 === 4 || i % 9 === 8) continue; const x = s * (560 + i * 6.6) + rand(-.5, .5), z = 88 + j * 7.8 + rand(-.6, .6), w = rand(4.4, 5.9), d = rand(5, 6.8); if (Math.hypot(x, z) > 782 || !free(x, z, w / 2 + .25, d / 2 + .25, 3) || (z < 130 && rnd() < .3)) continue;
      const two = chance(.34) && z > 120, h = two ? rand(4.7, 5.4) : rand(2.5, 3), face = j % 5 < 2 ? PI : 0, c = shade(pick(H), .1); put('hut', x, 0, z, w, h, d, 0, c); solid(x, z, w, d, 0, h + .2); claim(x, z, w / 2, d / 2); ground.push([x, z, w + 1.4, d + 1.4]); put('plot', x, -.06, z, w + 1.5, .1, d + 1.5, 0, '#8a7f70');
      put('roof', x, h, z, w + .5, 1.4, d + .6, 0, chance(.2) ? '#2f64a0' : shade(pick(R), .12), rand(.03, .09) * (chance(.5) ? 1 : -1)); if (chance(.3)) put('tyre', x + rand(-1, 1), h + .16, z + rand(-1.5, 1.5)); if (chance(.12)) put('tank', x + 1, h + .1, z, .75, .75, .75); if (chance(.12)) put('dish', x - 1.2, h + .05, z + 1);
      at(x, 0, z, face); put('hutdoor', rand(-1, 0), 0, d / 2 + .02, 1, 1, 1, 0, pick(['#2f5a6a', '#6a3a2a', '#3a5a3a', '#8a7a4a', '#5a5f62'])); put('hutwin', 1.3, 1.1, d / 2 + .02, 1, 1, 1, 0, pick(['#c8c2b4', '#4a6a78', '#7a5a48'])); if (two) for (const u of [-1.2, 1.1]) put('hutwin', u, 3.4, d / 2 + .02, 1, 1, 1, 0, '#c8c2b4'); for (const q of [-1, 1]) if (chance(.6)) { put('hutwin', q * (w / 2 + .02), 1.15, rand(-1, .8), 1, 1, 1, q * PI / 2, pick(['#c8c2b4', '#4a6a78', '#7a5a48'])); if (chance(.4)) put('pipe', q * (w / 2 + .08), 0, d * .32, 1, h, 1, 0, '#6f7476'); if (two && chance(.7)) put('hutwin', q * (w / 2 + .02), 3.4, rand(-1, 1), 1, 1, 1, q * PI / 2, '#c8c2b4'); }
      if (chance(.35)) put('drum', -1.9, 0, d / 2 + .45, 1, 1, 1, 0, pick(['#2f5f9a', '#2a2c2e', '#c8b070'])); if (chance(.22)) put('laundry', 0, .2, d / 2 - .7, w * .7, 1, 1); at();
    }
  }

  // ---------- the airfield ----------
  function airfield() {
    const jets = [[242, 158, '#8a5a14', 7], [294, 158, '#5a1d4a', 8], [-398, 152, '#1d3a6a', 1]];
    for (const [x, z, c, n] of jets) {
      for (const k of ['jet', 'livery', 'jetglass', 'jettrim', 'jetchrome', 'jetlens']) put(k, x, .06, z, 1, 1, 1, PI, k === 'livery' ? c : '#ffffff');
      for (let i = 0; i < 9; i++) solid(x, z - 14 + i * 4, 4.2, 4, 0, 6.6); solid(x, z + 1.5, 34, 4.5, 3, 5.4); for (const s of [-1, 1]) solid(x + s * 6, z - 1, 2.4, 5, 1, 3.6); solid(x, z + 18, .8, 5, 5, 12.2);
      at(x, .06, z, PI); for (const [px, pz] of [[3, -2], [2.45, -2], [-3, -2], [-2.45, -2], [0, 12]]) for (const s of [-1, 1]) put('chock', px, 0, pz + s * .75, .8, 1, 1, PI / 2 * 0 + (s > 0 ? 0 : 0), '#ffffff'); for (const [px, pz] of [[18.6, -8], [-18.6, -8], [7, 4], [-7, 4], [0, 18], [1.4, -23], [-1.4, -23], [4, 14], [-4, 14]]) put('cone', px, 0, pz);
      put('steps', 4.75, 0, 12.1, 1, 1, 1, -PI / 2); put('gpu', -5.2, 0, 13.5, 1, 1, 1, .15, '#d0a016'); for (let i = 0; i < 3; i++) { put('dolly', -4.4, 0, 5.6 - i * 3.6 - 1, 1, 1, 1, PI / 2); put('uld', -4.4, .5, 5.6 - i * 3.6 - 1, 1, 1, 1, PI / 2, pick(['#ffffff', '#e8e4d8'])); } at();
      solid(x + 4.7, z - 12, 5.4, 2, 0, 2); solid(x + 5.2, z - 13.5, 2, 3, 0, 1.8); solid(x + 4.4, z - 1.5, 2, 9.5, 0, 2.2);
      put('stripe', x, .065, z - 6, .4, .02, 62, 0, C.yellow); put('stripe', x, .065, z - 12.6, 5, .02, .4, 0, C.yellow); for (const s of [-1, 1]) for (let i = 0; i < 8; i++) put('stripe', x + s * 20.5, .065, z - 24 + i * 6, .25, .02, 3, 0, C.white); put('fieldsign', x + 4.6, 1.6, z - 30.5 + 60.4, 1, 1, 1, PI, new T.Color(32 + n, 0, 0)); put('signfoot', x + 4.6, 1.24, z + 29.9);
    }
    // containers waiting in rows beside the cargo stacks, and equipment at the head of the empty stands
    const rows = [[206, 187, 12], [276, 187, 14], [-250, 187.4, 10], [92, 187.2, 5]]; for (const [x0, z, n] of rows) for (let i = 0; i < n; i++) { const x = x0 + i * 2.9; if (!clear(x, z, 1.2, 1) || Math.abs(x - 215) < 1.6 || (x > 172 && x < 205)) continue; const on = chance(.75); put('dolly', x, .06, z, 1, 1, 1, PI / 2); if (on) put('uld', x, .54, z, 1, chance(.8) ? 1 : .8, 1, PI / 2); solid(x, z, 1.8, 2.3, 0, on ? 2.1 : .5); claim(x, z, 1.2, 1.4); }
    for (const [x, z, c] of [[-222, 185, '#d0a016'], [-214.5, 186, '#dcdcd6'], [120, 186, '#d0a016'], [126, 186, '#c8c4b8'], [262, 187, '#d0a016']]) if (clear(x, z, 1, 1.6)) { put('gpu', x, .06, z, 1, 1, 1, 0, c); solid(x, z, 1.8, 3, 0, 1.8); claim(x, z, 1, 1.6); }
    // equipment waiting in marked boxes along the foot of the terminal and the piers, one kind to a box
    const bay = (x0, z0, w, d, name, step, c) => { const red = '#a8281a'; for (const s of [0, 1]) { put('stripe', x0 + w / 2, .066, z0 + s * d, w, .02, .14, 0, red); put('stripe', x0 + s * w, .066, z0 + d / 2, .14, .02, d, 0, red); } for (let i = 0; i < 6; i++) put('stripe', x0 + w * (i + .5) / 6, .066, z0 - .8, w / 12, .02, .3, .6, C.white);
      for (let x = x0 + step * .6; x < x0 + w - step * .4; x += step) for (let z = z0 + 1.7; z < z0 + d - 1; z += 3.6) { if (chance(.12) || !clear(x, z, 1.1, 1.5)) continue; const y = .06; if (name === 'uld') { put('dolly', x, y, z, 1, 1, 1, PI / 2); if (chance(.7)) put('uld', x, y + .48, z, 1, 1, 1, PI / 2); } else if (name === 'steps') put('steps', x, y, z + 1.2, 1, 1, 1, 0); else put(name, x, y, z, 1, 1, 1, chance(.5) ? 0 : PI, pick(c)); solid(x, z + (name === 'steps' ? 1.2 : 0), 1.8, name === 'steps' ? 6 : 2.7, 0, name === 'steps' ? 3 : 2); claim(x, z, 1.1, 1.5); } };
    bay(-176, 184.6, 24, 7.6, 'uld', 2.6); bay(-148, 184.6, 14, 4, 'gpu', 3.2, ['#d0a016', '#dcdcd6', '#c8c4b8']); bay(16, 189, 24, 7.8, 'uld', 2.6); bay(45, 190, 12, 4, 'gpu', 3.2, ['#d0a016', '#dcdcd6']); bay(124, 172, 21, 7.6, 'uld', 2.6);
    for (let i = 0; i < 9; i++) for (const [x, z] of [[14 + i * 5.4, 186.4], [-178 + i * 5.6, 182.6]]) if (i % 3 !== 1) put('cone', x, .06, z);
    // concrete barriers behind the cargo stacks and along the car park
    for (let i = 0; i < 26; i++) { const x = 205 + i * 2.02, z = 229; if (clear(x, z, 1, .4)) { put('barrier', x, 0, z, 1, 1, 1, 0, i % 2 ? '#c8c6bd' : '#b0281a'); solid(x, z, 2, .6, 0, .85); } }
    // signs and lights along the taxiways
    for (const [x, z, n, f] of [[-456, 33, 1, PI], [-134, 33, 3, 0], [166, 33, 12, 0], [424, 33, 4, 0], [-456, 88, 6, 0], [-316, 88, 5, 0], [-166, 88, 5, 0], [-16, 88, 5, 0], [134, 88, 2, 0], [456, 88, 0, 0]]) { put('fieldsign', x, .3, z, 1, 1, 1, f, new T.Color(32 + n, 0, 0)); put('signfoot', x, 0, z, 1, 1, 1, f); put('fieldsign', x, .3, z - .25, 1, 1, 1, f + PI, new T.Color(32 + n, 0, 0)); }
    for (const s of [-1, 1]) { for (let i = 0; i < 7; i++) for (let k = -3; k <= 3; k++) { const x = s * (560 + i * 32), z = k * 2.6; if (Math.abs(x) > 782) continue; const y = .5 + i * .12; put('approach', x, 0, z, 1, y, 1); put('approachglow', x, y + .22, z); } for (let i = 0; i < 4; i++) { put('papi', s * 262, 0, s * (29 + i * 4), 1, 1, 1, s * PI / 2 + PI); } for (let i = 0; i < 6; i++) { put('fieldsign', -375 + i * 150, .3, s * 31, 1, 1, 1, PI / 2, new T.Color(39 + i % 4, 0, 0)); put('signfoot', -375 + i * 150, 0, s * 31, 1, 1, 1, PI / 2); } }
    put('lattice', 262, 0, -46); solid(262, -46, 1.2, 1.2, 0, 14.4); put('cabin', 268, 0, -48, 1, 1, 1, 0, '#d8d4c8'); solid(268, -48, 3.6, 3.2, 0, 2.6);
    // rolls of wire on top of the fence
    const coils = (x0, z0, x1, z1) => { const n = Math.floor(Math.hypot(x1 - x0, z1 - z0) / 2), ry = Math.atan2(-(z1 - z0), x1 - x0); for (let i = 0; i < n; i++) put('coil', x0 + (x1 - x0) * (i + .5) / n, 2.08, z0 + (z1 - z0) * (i + .5) / n, 1, 1, 1, ry); };
    for (const [a, b] of [[-540, -187], [-173, -106], [106, 293], [307, 540]]) coils(a, 245, b, 245); coils(-540, -62, 540, -62); for (const s of [-540, 540]) { coils(s, -62, s, -16); coils(s, 16, s, 245); }
    // tall lights round the car park and behind the hangars
    for (const [x, z] of [[131, 258.6], [190, 258.6], [250, 258.6], [131, 321.4], [190, 321.4], [250, 321.4], [-300, 252], [-420, 252], [-240, 252], [420, 252], [500, 252]]) { if (!clear(x, z, .5, .5)) continue; put('mast', x, 0, z); put('mastglow', x, 0, z); put('pool', x, .14, z, 42, 1, 42, 0, '#ffe2b0'); solid(x, z, 1, 1, 0, 22); claim(x, z, .5, .5); }
    for (let i = 0; i < 32; i++) { const x = 136 + i % 16 * 7, z = i < 16 ? 266.4 : 311.6; put('stripe', x, .07, z, 1.8, .06, .16, 0, '#c8c6bd'); }
  }
  // ---------- the approach to the terminal, and the coast road ----------
  function landside() {
    for (const s of [-1, 1]) for (let z = 262; z < 332; z += 9) { const x = s * 116; if (!clear(x, z, .6, .6) || W.roadGap(x, z) < 1) continue; palmTree(x, z, rand(.95, 1.2)); if (z % 2) put('bollard', x, 0, z + 4, 1, 1, 1, 0, '#d8a516'); }
    for (const s of [-1, 1]) for (let i = 0; i < 5; i++) { const x = s * (122 + i * 2.6), z = 331.6; if (s > 0 || !clear(x, z, 1, 1.6)) continue; put('rickshaw', x, .02, z - 1, 1, 1, 1, 0); solid(x, z - 1, 1.4, 2.7, 0, 1.8); claim(x, z - 1, .8, 1.5); }
    for (const [x, z, ry, n] of [[-150, 322, .5, 0], [-236, 328, .35, 4], [345, 328, -.4, 7], [-330, 331, .2, 5], [430, 330, -.2, 3], [84, 668, 2.6, 1], [-84, 760, .6, 6]]) { if (!clear(x, z, 4.6, 1.6)) continue; put('hoarding', x, 5.6, z, 1, 1, 1, ry, new T.Color(n, 0, 0)); put('hoardleg', x, 5.6, z, 1, 1, 1, ry); at(x, 0, z, ry); for (const u of [-2.6, 2.6]) put('pipe', u, 0, -.6, 3.4, 5.6, 3.4, 0, '#6d7477'); at(); solid(x, z, 6.5, .9, 0, 10, ry); claim(x, z, 4.4, 1.6); }
    // one lamp and two palms by turns, all round the island, leaving the runway's line open
    for (let i = 0; i < 126; i++) { const a = i / 126 * 2 * PI, x = Math.cos(a) * 807.4, z = Math.sin(a) * 807.4, y = W.terrain(x, z); if (Math.abs(z) < 70 || (z > 0 && Math.abs(x) < 16) || W.roadGap(x, z) < .6) continue; if (i % 2) { put('lamppost', x, y, z, 1, 1, 1, Math.atan2(-x, -z)); put('lampglow', x, y, z, 1, 1, 1, Math.atan2(-x, -z)); put('pool', x * .998, y + .2, z * .998, 11, 1, 11, 0, '#ffb668'); solid(x, z, .3, .3, y, y + 7); } else for (const q of [-.008, .008]) { const px = Math.cos(a + q) * 812, pz = Math.sin(a + q) * 812; if (!clear(px, pz, .6, .6)) continue; put('stem', px, W.terrain(px, pz), pz, 1.15, 1.15, 1.15, i); put('fronds', px, W.terrain(px, pz), pz, 1.15, 1.15, 1.15, i); solid(px, pz, .6, .6, W.terrain(px, pz), W.terrain(px, pz) + 6); } }
    for (let t = 0, n = 0; t < 400 && n < 70; t++) { const a = rnd() * 2 * PI, r = rand(985, 1130), x = Math.cos(a) * r, z = Math.sin(a) * r; if (W.terrain(x, z) > -5 || Math.abs(z) < 90 || (z > 0 && Math.abs(x) < 60)) continue; put('boat', x, SEA - .35, z, 1, 1, 1, rnd() * 6.28, shade(pick(['#2f64a0', '#a83a2a', '#d8d2c2', '#2f7a5a', '#d8a030'])), rand(-.03, .03), rand(-.05, .05)); n++; }
  }

  // ---------- the far shore: plain shapes in the haze ----------
  function skyline() {
    const far = Seed.stream(7103), between = (a, b) => a + far() * (b - a), items = [], uniforms = { ...Look.U }, mist = 'float hz=1.-exp(-pow(D*.00019,2.));';
    const shader = night => new T.ShaderMaterial({ uniforms, side: T.DoubleSide, vertexShader: `varying float D,H;varying vec2 q;varying vec3 s;void main(){vec4 p=vec4(position,1.);s=vec3(1.);
        #ifdef USE_INSTANCING
        p=instanceMatrix*p;s=vec3(length(instanceMatrix[0].xyz),length(instanceMatrix[1].xyz),instanceMatrix[3].x);
        #endif
        q=uv;p=modelMatrix*p;H=p.y;D=distance(p.xyz,cameraPosition);gl_Position=projectionMatrix*viewMatrix*p;}`,
      fragmentShader: `uniform vec3 top,low,glow;uniform float night,gain;varying float D,H;varying vec2 q;varying vec3 s;float hh(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}void main(){vec3 sky=low*gain*.99,c=mix(low*.30+top*.22,vec3(.012,.016,.024),night*.8)*gain;${mist}hz=mix(hz,1.,.35*exp(-max(H,0.)*.018));c=mix(c,sky,clamp(hz,0.,1.));
        ${night ? 'if(night>.02){vec2 g=q*vec2(s.x/9.,s.y/7.),id=floor(g)+floor(s.z);c+=step(.62,hh(id))*mix(vec3(1.,.70,.38),vec3(.75,.88,1.),step(.8,hh(id+3.)))*night*.30*(1.-hz*.5);}' : ''}gl_FragColor=vec4(c,1.);}` });
    // thick where the big city would be, thin towards the hills, and open to the west where the sun goes down
    const dense = a => { const g = (c, w) => { const d = Math.atan2(Math.sin(a - c), Math.cos(a - c)); return Math.exp(-d * d / (w * w)); }; return .95 * g(1.25, .5) + .8 * g(2.15, .28) + .55 * g(.35, .35) + .4 * g(5.6, .4) + .12 * g(4.6, .6); };
    for (let i = 0; i < 5200 && items.length < 1150; i++) { const a = far() * 2 * PI, k = dense(a); if (far() > k) continue; const r = between(3900, 5600), h = 14 + 150 * k * far() ** 3.2 + (far() < .05 * k ? between(60, 190) : 0), w = between(16, 46) * (h > 120 ? .8 : 1.2); items.push([Math.cos(a) * r, Math.sin(a) * r, w, h, a]); }
    const box = new T.BoxGeometry(1, 1, 1).translate(0, .5, 0), M = new T.Matrix4(), Q = new T.Quaternion(), towers = new T.InstancedMesh(box, shader(true), items.length); items.forEach(([x, z, w, h, a], i) => towers.setMatrixAt(i, M.compose(new T.Vector3(x, SEA - 2, z), Q.setFromAxisAngle(new T.Vector3(0, 1, 0), -a + PI / 2), new T.Vector3(w, h, w * .8))));
    // two ranges of hills behind, and the flat shore under everything
    const P = [], UV = []; for (const [r, top, f, cut] of [[4300, 9, 0, 1], [5900, 150, 5, 2], [6600, 330, 3, 3]]) for (let i = 0; i < 260; i++) { const e = [i, i + 1].map(q => { const a = q / 260 * 2 * PI, west = clamp(1.25 - 1.5 * Math.exp(-(Math.atan2(Math.sin(a - 3.35), Math.cos(a - 3.35)) ** 2) / .45), 0, 1), h = cut === 1 ? top * west : top * west * (.25 + .75 * Math.abs(Math.sin(a * f + cut) * Math.sin(a * f * 2.7 + 1.3)) + .10 * Math.sin(a * 41 + cut)); return [Math.cos(a) * r, Math.max(-12, SEA + h - (1 - west) * 14), Math.sin(a) * r]; }), [a, b] = e; P.push(a[0], -14, a[2], b[0], -14, b[2], ...b, a[0], -14, a[2], ...b, ...a); for (let k = 0; k < 6; k++) UV.push(0, 0); }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(UV, 2)); const hills = new T.Mesh(g, shader(false));
    // a long bridge on two tall pylons, and ships at anchor
    const beams = []; const bar = (x0, y0, z0, x1, y1, z1, t) => { const a = new T.Vector3(x0, y0, z0), b = new T.Vector3(x1, y1, z1), d = b.clone().sub(a); beams.push(new T.Matrix4().compose(a, Q.clone().setFromUnitVectors(new T.Vector3(0, 1, 0), d.clone().normalize()), new T.Vector3(t, d.length(), t))); };
    const B = [-1500, 3300, 250, 3900], L = Math.hypot(B[2] - B[0], B[3] - B[1]), on = (s, y) => [B[0] + (B[2] - B[0]) * s, y, B[1] + (B[3] - B[1]) * s]; bar(...on(0, 26), ...on(1, 26), 7); for (let i = 0; i <= 24; i++) bar(...on(i / 24, SEA), ...on(i / 24, 26), 5); for (const s of [.4, .6]) { bar(...on(s, SEA), ...on(s, 128), 8); for (let i = 1; i <= 8; i++) for (const q of [-1, 1]) bar(...on(s, 126 - i * 6), ...on(s + q * i * .0118, 27), 1.5); }
    for (let i = 0; i < 16; i++) { const a = between(1.2, 4.1), r = between(2100, 3600), x = Math.cos(a) * r, z = Math.sin(a) * r, l = between(60, 150), q = far() * 3; bar(x, SEA + 4, z, x + Math.cos(q) * l, SEA + 4, z + Math.sin(q) * l, 13); bar(x + Math.cos(q) * l * .1, SEA + 8, z + Math.sin(q) * l * .1, x + Math.cos(q) * l * .1, SEA + 30, z + Math.sin(q) * l * .1, 11); }
    const sticks = new T.InstancedMesh(box, shader(false), beams.length); beams.forEach((m, i) => sticks.setMatrixAt(i, m)); for (const o of [towers, hills, sticks]) { o.frustumCulled = false; o.name = 'skyline'; o.renderOrder = -1; group.add(o); } City.far = [towers, hills, sticks]; City.farCount = items.length + beams.length + 1;
  }

  // ---------- put it together ----------
  function make(scene, pic, grass, maps) {
    Seed.aside(7207, Parts.shapes); survey(); oldTown(); districts(); streetWires(); lowRise(); airfield(); landside(); Parts.finish(); skyline(); scene.add(group);
    pic.hide.push(...City.far); for (const k of Object.values(Parts.kinds)) if (!k.ao) pic.hide.push(...[k.near, k.far].filter(Boolean));
    // the same grass and map pictures with the new ground drawn in
    const mask = grass.userData.mask, old = mask.value, copy = src => { const c = document.createElement('canvas'); c.width = src.width; c.height = src.height; c.getContext('2d').drawImage(src, 0, 0); return c; }, on = (c, k, fn) => { const g = c.getContext('2d'); g.setTransform(k, 0, 0, k, c.width / 2, c.height / 2); fn(g); return c; };
    const full = new T.CanvasTexture(on(copy(old.image), old.image.width / W.SIZE, g => { g.fillStyle = '#000'; for (const [x, z, w, d] of ground) g.fillRect(x - w / 2 - 1.5, z - d / 2 - 1.5, w + 3, d + 3); })); full.flipY = false; full.generateMipmaps = false; full.minFilter = T.LinearFilter;
    const plain = maps.get(), city = on(copy(plain), plain.width / W.SIZE, g => { g.fillStyle = '#d8cdb6'; for (const [x, z, w, d] of ground) g.fillRect(x - w / 2 - 1, z - d / 2 - 1, w + 2, d + 2); g.fillStyle = '#fffaf0'; for (const [x0, z0, x1, z1, w] of LANES) g.fillRect(Math.min(x0, x1) - w / 2, Math.min(z0, z1) - w / 2, Math.abs(x1 - x0) + w, Math.abs(z1 - z0) + w); g.fillStyle = '#b0705c'; for (const b of solids) if (b.y1 > 3 && b.x1 - b.x0 > 3.5 && b.z1 - b.z0 > 3.5) g.fillRect(b.x0, b.z0, b.x1 - b.x0, b.z1 - b.z0); });
    Level.watch(n => { group.visible = n >= 1; mask.value = n >= 1 ? full : old; maps.set(n >= 1 ? city : plain); });
  }
  function draw(cam, quality) { if (group.visible) { Parts.wire.uniforms.px.value = 2 * Math.tan(cam.fov * PI / 360) / innerHeight; Parts.draw(cam, [.6, .8, 1][quality]); } }
  return { make, draw, solids, LANES, far: [], farCount: 0 };
})();
