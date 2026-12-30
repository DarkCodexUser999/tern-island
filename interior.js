// Tern Island: everything inside Terminal 2. Check-in, security, shops and gates upstairs; arrivals and baggage below.
// Shop, airline and place names are invented.
const Interior = (() => {
  const T = THREE, { Mesher, solid, rnd } = World, PI = Math.PI, F = 5, G0 = .08, UP = new T.Vector3(0, 1, 0);
  const CREAM = '#f1ede4', DARK = '#23282c', TIMBER = '#9b6a3f', GOLD = '#c79a4a', TEAL = '#1d6a70', CLAY = '#94402f', STEEL = '#aeb3b6', SAND = '#cbb894', YEL = '#f7c843';
  const pick = a => a[rnd() * a.length | 0], R = (a, b) => a + rnd() * (b - a), hyp = Math.hypot;
  // places people and bags use, filled in while building
  const spots = { desks: [], kiosks: [], lanes: [], gates: [], seats: [], shops: [], loops: [], wells: [], screens: {}, piers: [], feeds: [], steps: null };

  function build(kit) {
    const { scene, M, write, plants, glazed, tiles, portal } = kit, { S, X, RF, HF, K, SL, PV, WL, WD, P, GL, E, TR, ST, CP, J, SG, AR, BT } = M, { ART, face, lin, picture } = Terminal;
    const one = (m, mat) => m.mesh(mat).geometry, m4 = new T.Matrix4(), V = (x, y, z) => new T.Vector3(x, y, z), QN = new T.Quaternion();
    // draw one shape in many places: list of [x, y, z, turn, scale, stretchY]
    const geo = ([m, mat]) => [one(m, mat), mat], many = (parts, list, o = {}) => World.swarm(scene, parts.map(geo), list.map(([x, y, z, ry = 0, s = 1, sy = s]) => [new T.Matrix4().compose(V(x, y, z), QN.setFromAxisAngle(UP, ry), V(s, sy, s))]), { cell: 22, ...o, far: o.far && o.far.map(geo) });
    const tilt = (m, x, y, z, w, h, d, c, rx = 0, rz = 0) => m.add(new T.RoundedBoxGeometry(w, h, d, 1, Math.min(w, h, d) * .32), c, x, y, z, 1, 1, 1, rx, 0, rz);

    // ---- helpers for repeated furniture ----
    const BELT = lin('#26292b');
    // conveyor strip through a run of points; its ribs travel from the first point to the last
    function strip(pts, w, closed) {
      let d = 0; const n = pts.length, side = i => { const a = pts[closed ? (i + n - 1) % n : Math.max(0, i - 1)], b = pts[closed ? (i + 1) % n : Math.min(n - 1, i + 1)], dx = b[0] - a[0], dz = b[2] - a[2], l = hyp(dx, dz) || 1; return [-dz / l * w / 2, dx / l * w / 2]; };
      for (let i = 0; i < (closed ? n : n - 1); i++) { const a = pts[i], b = pts[(i + 1) % n], p = side(i), q = side((i + 1) % n), e = d + hyp(b[0] - a[0], b[1] - a[1], b[2] - a[2]); face(BT, [[a[0] - p[0], a[1], a[2] - p[1]], [a[0] + p[0], a[1], a[2] + p[1]], [b[0] + q[0], b[1], b[2] + q[1]], [b[0] - q[0], b[1], b[2] - q[1]]], [0, 1, 0], BELT, 0, 0, [[0, d], [1, d], [1, e], [0, e]]); d = e; }
      return d;
    }
    const rail = (pts, y = F, colour = '#7e2c38') => pts.forEach(([x, z], i) => { ST.cyl(x, y, z, .03, .03, .98, '#3a3f43', 8); ST.cyl(x, y, z, .16, .18, .03, '#3a3f43', 12); if (i) { const [a, b] = pts[i - 1], L = hyp(x - a, z - b), ry = Math.atan2(-(z - b), x - a); TR.at((a + x) / 2, 0, (b + z) / 2, ry).box(0, y + .89, 0, L, .055, .012, colour).at(); solid((a + x) / 2, (b + z) / 2, L + .1, .1, y, y + 1, ry); } });
    const balustrade = ([ax, az], [bx, bz], y) => { const L = hyp(bx - ax, bz - az), ry = Math.atan2(-(bz - az), bx - ax), mx = (ax + bx) / 2, mz = (az + bz) / 2; GL.at(mx, 0, mz, ry).box(0, y + .04, 0, L, 1, .03, '#dcebee').at(); ST.at(mx, 0, mz, ry).box(0, y + 1.04, 0, L, .05, .07, STEEL).box(0, y, 0, L, .08, .09, STEEL).at(); solid(mx, mz, L, .14, y, y + 1.1, ry); };
    // sign on two posts, readable from both sides
    function gantry(text, x, z, w, o = {}) {
      const base = o.base ?? F, y = o.y ?? base + 2.75, h = o.h || .6, ry = o.ry || 0, c = Math.cos(ry), n = Math.sin(ry); S.at(x, 0, z, ry).box(0, y - .03, 0, w + .06, h + .06, .15, '#15191c').at();
      write(text, x + n * .08, y, z + c * .08, w, h, ry, o); if (o.back !== '') write(o.back || text, x - n * .08, y, z - c * .08, w, h, ry + PI, o);
      if (o.posts !== false) for (const s of [-1, 1]) { const px = x + c * s * (w / 2 - .1), pz = z - n * s * (w / 2 - .1); ST.cyl(px, base, pz, .05, .05, y - base, STEEL, 10); ST.cyl(px, base, pz, .16, .18, .03, STEEL, 14); solid(px, pz, .16, .16, base, y); }
    }
    function screen(id, x, y, z, w, h, ry, W, H, frame = true) {
      const list = spots.screens[id] ||= [], twin = list[0], [c, g] = twin ? [twin.c, twin.g] : Terminal.canvas(W, H), t = twin ? twin.t : Terminal.asTexture(c), m = new T.Mesh(new T.PlaneGeometry(w, h), twin ? twin.m.material : new T.MeshBasicMaterial({ map: t, color: '#d8d8d8' }));
      m.position.set(x, y + h / 2, z); m.rotation.y = ry; scene.add(m); list.push({ c, g, t, m, W, H }); if (frame) S.at(x, 0, z, ry).box(0, y - .06, -.06, w + .12, h + .12, .1, '#101315').at(); return m;
    }
    const pot = (x, z, y, r = .8, s = .85, kind = 'palm') => { S.cyl(x, y, z, r, r * .78, .72, '#e4ddcf', 20); S.cyl(x, y + .70, z, r * .9, r * .9, .04, '#3a2c20', 20); plants.push([x, y + .55, z, s, kind]); for (let i = 0; i < 4; i++) plants.push([x + Math.cos(i * 1.57) * r * .5, y + .9, z + Math.sin(i * 1.57) * r * .5, r * .17]); solid(x, z, r * 1.6, r * 1.6, y, y + 1.2); };

    // ---- seats: leather pads on a steel beam ----
    const pad = new Mesher(), frame = new Mesher(), seats = [];
    tilt(pad, 0, .435, .03, .55, .075, .47, '#1f2224', -.07); tilt(pad, 0, .71, -.235, .55, .52, .065, '#1f2224', -.20);
    frame.box(0, .29, -.06, .64, .055, .09, '#c2c6c8'); for (const s of [-.315, .315]) { frame.box(s, .30, .16, .035, .36, .04, '#c2c6c8').box(s, .30, -.18, .035, .36, .04, '#c2c6c8'); frame.box(s, .645, -.01, .05, .035, .42, '#2a2d2f'); } frame.box(0, .30, -.12, .05, .30, .03, '#c2c6c8', 0, -.5);
    const padFar = new Mesher().box(0, .40, .03, .55, .075, .47, '#1f2224', 0, -.07).box(0, .45, -.235, .55, .52, .065, '#1f2224', 0, -.20), frameFar = new Mesher().box(0, .29, -.06, .64, .055, .09, '#c2c6c8').box(-.315, .30, 0, .035, .36, .38, '#c2c6c8');
    const bench = (x, z, n, ry, y = F, use = true) => { const c = Math.cos(ry), s = Math.sin(ry); for (let i = 0; i < n; i++) { const u = (i - (n - 1) / 2) * .64, px = x + u * c, pz = z - u * s; seats.push([px, y, pz, ry]); if (use) spots.seats.push({ x: px, z: pz, y, yaw: ry, area: '', busy: null }); }
      for (const u of [-n * .2, n * .2]) ST.at(x, 0, z, ry).box(u, y, -.06, .05, .3, .05, STEEL).box(u, y, 0, .06, .03, .5, STEEL).at(); solid(x, z, n * .64, .62, y, y + .92, ry); };
    const pair = (x, z, n, ry = 0, y = F) => { const nx = Math.sin(ry), nz = Math.cos(ry); bench(x + nx * .36, z + nz * .36, n, ry, y); bench(x - nx * .36, z - nz * .36, n, ry + PI, y); };

    // ---- check-in islands A to D ----
    const Z0 = 249.4, Z1 = 263.5, ZC = (Z0 + Z1) / 2;
    [-50, -26, 26, 50].forEach((cx, k) => {
      S.box(cx, F, ZC, 3.9, .015, 14.3, '#4a4f52'); strip([[cx, F + .46, Z1 - .3], [cx, F + .46, Z0 - .2]], .86); for (const s of [-1, 1]) ST.box(cx + s * .5, F, ZC, .1, .6, 14.1, '#c9cccd'); ST.box(cx, F, Z1 - .1, 1.1, .6, .2, '#c9cccd');
      ST.rbox(cx, F, Z0 - 1.05, 1.8, 1.55, 1.7, '#d5d7d6'); TR.box(cx, F + .44, Z0 - .19, .98, .78, .04, '#0d0e0f'); for (let i = 0; i < 7; i++) TR.box(cx - .42 + i * .14, F + .46, Z0 - .15, .125, .74, .012, '#1b1d1f', 0, .1); solid(cx, Z0 - 1.05, 1.8, 1.7, F, F + 1.55);
      for (const s of [-1, 1]) {
        for (let i = 0; i < 6; i++) {
          const z = Z0 + 1.2 + i * 2.34, x = cx + s * 2.28, y = PI / 2 * s;
          S.rbox(x, F, z - .3, .62, 1.05, 1.38, CREAM); WD.box(cx + s * 2.595, F + .1, z - .3, .03, .76, 1.22, TIMBER); S.rbox(cx + s * 2.30, F + 1.04, z - .3, .78, .055, 1.48, '#2e3235'); E.box(cx + s * 2.60, F + .93, z - .3, .03, .035, 1.24, '#ffe6bd'); S.box(cx + s * 1.78, F + .74, z - .3, .42, .04, 1.25, '#ddd7ca');
          TR.box(cx + s * 2.06, F + 1.16, z - .62, .035, .32, .5, '#17191b'); ST.box(cx + s * 2.08, F + 1.08, z - .62, .06, .1, .08, STEEL); S.box(cx + s * 2.03, F + 1.18, z - .62, .01, .28, .46, '#7fb7c6'); ST.rbox(cx + s * 2.12, F + 1.09, z + .12, .22, .1, .2, '#565b5e');
          // weighing belt beside each counter
          strip([[cx + s * 2.62, F + .34, z + .74], [cx + s * .56, F + .42, z + .74]], .74); for (const q of [-.42, .42]) ST.rbox(cx + s * 1.6, F, z + .74 + q, 2.1, .52, .08, '#cfd2d2'); ST.box(cx + s * 2.66, F, z + .74, .06, .33, .84, '#cfd2d2'); TR.rbox(cx + s * 2.5, F + .9, z + .33, .1, .14, .26, '#15181a'); E.box(cx + s * 2.556, F + .94, z + .33, .006, .06, .18, '#ff3b1f'); ST.box(cx + s * 2.5, F + .5, z + .33, .04, .42, .04, STEEL);
          spots.desks.push({ n: spots.desks.length, letter: 'ABCD'[k], i, s, cx, x: cx + s * 3.2, z: z - .28, agent: [cx + s * 1.32, z - .3], bag: [cx + s * 2.35, F + .37, z + .74], mid: [cx, F + .46, z + .74], out: [cx, F + .46, Z0 - .2], line: null, agentOn: null });
          // screen over each desk
          const live = Math.abs(cx) === 26 && s === -Math.sign(cx) && i > 0 && i < 5; if (live) screen('desk', cx + s * 1.99, F + 2.62, z - .3, 1.5, .62, y, 512, 212, false); else write(i === 0 ? 'Bag drop' : i === 5 ? 'Help desk' : 'Closed', cx + s * 1.99, F + 2.68, z - .3, 1.4, .46, y, { bg: '#101416', fg: i === 0 || i === 5 ? YEL : '#7d868b', size: .5, weight: 600 });
        }
        S.box(cx + s * 1.9, F + 2.55, ZC, .16, .78, 14.3, '#1c2124'); E.box(cx + s * 1.78, F + 2.53, ZC, .06, .03, 14, '#fff0d8'); for (const z of [Z0 + .1, ZC, Z1 - .1]) ST.box(cx + s * 1.86, F, z, .09, 2.6, .09, STEEL); solid(cx + s * 2.3, ZC, .85, 14.2, F, F + 1.1); solid(cx + s * 2.0, Z1 + .02, 1.1, .12, F, F + 1.1);
      }
      for (let i = 0; i < 7; i++) ST.box(cx, F + 3.0, Z0 + .2 + i * 2.3, 3.8, .07, .07, STEEL); GL.box(cx, F + .05, Z1 + .02, 1.6, 1, .03, '#dcebee');
      for (const z of [Z0 + .4, Z1 - .4]) { S.rbox(cx, F + 3.36, z, 1.35, 1.35, .5, YEL); for (const s of [-1, 1]) write('ABCD'[k], cx, F + 3.44, z + s * .262, 1.2, 1.2, s > 0 ? 0 : PI, { bg: YEL, fg: '#15191c', size: .95, px: 130 }); }
    });

    // self-service kiosks either side of the centre line
    for (const x of [-10.4, -8.6, -6.8, 6.8, 8.6, 10.4]) { S.rbox(x, F, 255, .56, 1.0, .36, CREAM); tilt(TR, x, F + 1.22, 254.98, .56, .62, .07, '#15181a', -.28); E.box(x, F + .92, 255.19, .4, .02, .01, '#ffd98a'); face(SG, [[x - .24, F + .99, 255.085], [x + .24, F + .99, 255.085], [x + .24, F + 1.47, 254.945], [x - .24, F + 1.47, 254.945]], [0, .28, .96], [1, 1, 1], 0, 0, (([a, b, c, d]) => [[a, b], [c, b], [c, d], [a, d]])(kit.label('Check in', .48, .48, { bg: TEAL, fg: '#fff', size: .34, px: 300, sub: 'Touch to start' }))); ST.box(x + .33, F + .9, 255.05, .1, .16, .12, '#565b5e'); solid(x, 255, .6, .4, F, F + 1.5); spots.kiosks.push({ x, z: 255.75, busy: null }); }

    // ---- the blocks either side of security: art to the south, shops to the north, a planted terrace on top ----
    const NAMES = [['Paper Tide', 'books'], ['Salt and Cardamom', 'cafe'], ['Loom House', 'cloth'], ['Long Layover', 'cafe'], ['Tidepool Toys', 'toys'], ['Harbour Kitchen', 'cafe'], ['Gold Thread', 'cloth'], ['Island Pantry', 'food']];
    const GOODS = { books: ['#8d3428', '#1d4a5c', '#d9b25a', '#e8e0cd', '#3f5b45', '#6b2f4a', '#25313d'], cloth: ['#a62f45', '#d98a2b', '#1f6f78', '#5b2a62', '#e4c46a', '#2f5a3c', '#c9563a'], toys: ['#e6503a', '#f2b632', '#3a8fd0', '#51a861', '#f0e9dc', '#8d5cc0'], food: ['#c79a4a', '#7a3f22', '#e8dcc0', '#4d6b3a', '#b3392c', '#2f4a57'], cafe: ['#f0ead9', '#6b4a30', '#b9b5aa'] };
    for (const s of [-1, 1]) {
      const cx = s * 44.4, W = 56;
      RF.box(cx, F + 3.4, 235.1, W, .34, 13.5, CREAM); solid(cx, 235.1, W, 13.5, F + 3.4, F + 3.74); S.box(cx, F, 238.8, W, 3.4, 5.9, SAND); solid(cx, 238.8, W, 6, F, F + 3.4);
      // the art wall
      WL.box(cx, F, 241.75, W, 7.6, .5, '#d9ccb2'); solid(cx, 241.75, W, .6, F, F + 7.6); WD.box(cx, F, 242.04, W, .5, .12, TIMBER); ST.box(cx, F + 7.6, 241.78, W + .2, .1, .62, Terminal.BRASS);
      const hang = s < 0 ? [[ART.bay, 22.4, 7, -60.6], [ART.fans, 26, 6.5, -34.6]] : [[ART.dance, 26, 6.5, 30.4], [ART.bay, 22.4, 7, 57.4]];
      for (const [uv, w, h, x] of hang) { const y = F + .5 + (7 - h) / 2; ST.box(x, y - .06, 242.02, w + .12, h + .12, .08, Terminal.BRASS); picture(AR, uv, x, y, 242.075, w, h, 0); for (let i = 0; i < w / 3.2; i++) { const lx = x - w / 2 + 1.6 + i * 3.2; ST.box(lx, F + 7.7, 242.3, .05, .05, .9, '#3a3f43'); ST.cyl(lx, F + 7.5, 242.72, .07, .09, .2, '#3a3f43', 10); } }
      // shops
      for (let i = 0; i < 4; i++) {
        const x = s * (23.2 + i * 13.8), w = 13.2, [name, type] = NAMES[(s < 0 ? 0 : 4) + i], pal = GOODS[type], tone = { books: '#24404a', cafe: '#5a3a26', cloth: '#6b2436', toys: '#2c6a8a', food: '#3f4a33' }[type];
        S.box(x, F + 2.62, 228.75, w, .8, .3, tone); write(name, x, F + 2.72, 228.592, 6.6, .6, PI, { bg: tone, fg: '#f8efdc', size: .74, weight: 700 }); E.box(x, F + 2.58, 228.75, w - .4, .03, .12, '#fff0d8'); for (const q of [-1, 1]) { S.box(x + q * w / 2, F, 232.2, .28, 3.4, 7.1, CREAM); solid(x + q * w / 2, 232.2, .3, 7.1, F, F + 3.4); }
        WD.box(x, F, 235.72, w, 3.4, .14, type === 'cafe' ? '#7a4d2c' : '#a87a4c'); HF.box(x, F, 232.2, w, .012, 7, type === 'cafe' ? '#7d6a55' : '#c9bda6'); for (const q of [-3.3, 0, 3.3]) E.box(x + q, F + 3.36, 232, .1, .03, 5, '#fff1dc');
        const till = { x: x - s * 4.6, z: 231.4 };
        if (type === 'cafe') {
          S.rbox(x, F, 231.6, 9.2, 1.02, .72, '#2f2a26'); WD.box(x, F + .08, 231.22, 9, .84, .04, TIMBER); S.rbox(x, F + 1.02, 231.6, 9.4, .06, .86, '#e9e2d4'); solid(x, 231.6, 9.3, .8, F, F + 1.1); GL.box(x + 1.8, F + 1.08, 231.45, 3.4, .42, .44, '#dcebee'); for (let k = 0; k < 16; k++) S.rbox(x + .3 + k * .2, F + 1.09, 231.42 + (k % 2) * .12, .13, .07, .11, pick(['#c98d4b', '#8a5226', '#e2c17d', '#b5543a']));
          ST.rbox(x - 2.6, F + 1.08, 231.7, 1.0, .5, .5, '#c9ccce'); TR.box(x - 2.6, F + 1.12, 231.44, .8, .2, .03, '#1b1d1f'); for (let k = 0; k < 8; k++) S.cyl(x - 3 + k * .11, F + 1.58, 231.7, .04, .03, .09, '#f4efe4', 8);
          for (const q of [-3, 0, 3]) write(['Tea and coffee', 'Hot from the pan', 'Sweets'][(q + 3) / 3], x + q, F + 1.75, 235.64, 2.6, 1.1, PI, { bg: '#17130f', fg: '#f3e3c2', size: .26, sub: ['chai  filter coffee  lime soda', 'dosa  toasties  fried rice', 'halwa  shortbread  mango cup'][(q + 3) / 3], px: 110 });
          for (let k = 0; k < 7; k++) { X.box(x - 4 + k * 1.33, F + 2.5, 231.4, .012, .9, .012, '#333'); E.ball(x - 4 + k * 1.33, F + 2.42, 231.4, .11, .13, .11, '#ffd9a0', 8); } till.x = x - 1.2; till.z = 232.5;
          for (const [tx, tz] of [[-4.4, 226.2], [-1.4, 226.8], [1.8, 226.2], [4.6, 226.8]]) { const ax = x + tx; ST.cyl(ax, F, tz, .04, .04, .72, STEEL, 10); ST.cyl(ax, F, tz, .26, .28, .03, STEEL, 16); WD.cyl(ax, F + .72, tz, .40, .40, .035, '#a5744a', 18); solid(ax, tz, .5, .5, F, F + 1.1); for (const a of [.6, 3.6]) { const px = ax + Math.sin(a) * .82, pz = tz + Math.cos(a) * .82; ST.cyl(px, F, pz, .03, .03, .44, STEEL, 8); ST.cyl(px, F, pz, .20, .21, .02, STEEL, 14); TR.cyl(px, F + .43, pz, .20, .19, .05, '#7a3b2a', 16); spots.seats.push({ x: px, z: pz, y: F, yaw: a + PI, area: 'cafe', busy: null }); } }
        } else {
          for (let k = 0; k < 4; k++) { const y = F + .32 + k * .62; WD.box(x, y, 235.38, w - .6, .035, .46, '#c59a6b'); for (let q = -w / 2 + .5; q < w / 2 - .5;) { const gw = type === 'books' ? R(.04, .08) : R(.12, .34), gh = type === 'books' ? R(.22, .34) : type === 'cloth' ? R(.08, .3) : R(.14, .42); if (rnd() > .07) S.box(x + q + gw / 2, y + .035, 235.36, gw * .94, gh, type === 'books' ? .2 : R(.2, .34), pick(pal)); q += gw; } } solid(x, 235.4, w, .7, F, F + 3);
          for (const [qx, qz] of [[-2.8, 232.2], [2.2, 232.8], [.2, 230.4]]) { const px = x + qx * s; WD.box(px, F + .78, qz, 1.9, .05, .95, '#b98a5a'); WD.box(px, F, qz, 1.6, .78, .7, '#8d5f38'); for (let k = 0; k < 14; k++) S.rbox(px - .8 + (k % 7) * .26, F + .83, qz + (k > 6 ? .22 : -.2), .2, R(.05, .26), .26, pick(pal)); solid(px, qz, 1.9, .95, F, F + 1.05); }
          S.rbox(till.x, F, till.z - .65, 1.7, 1.0, .55, CREAM); S.rbox(till.x, F + 1.0, till.z - .65, 1.8, .05, .65, DARK); TR.box(till.x + .3, F + 1.1, till.z - .6, .4, .28, .04, '#15181a'); solid(till.x, till.z - .65, 1.7, .6, F, F + 1.1);
        }
        spots.shops.push({ name, type, x, z: 229.6, till: [till.x, till.z], front: [till.x, type === 'cafe' ? 230.6 : till.z - 1.35] });
      }
      // planting along both edges of the terrace
      for (const [z, d] of [[229, .8], [240.8, .9]]) { S.box(cx, F + 3.74, z, W - .4, .5, d, '#e4ddcf'); S.box(cx, F + 4.2, z, W - .6, .05, d - .14, '#3a2c20'); for (let x = -W / 2 + 1; x < W / 2 - .6; x += 1.05) plants.push([cx + x, F + 4.35 + R(-.05, .1), z + R(-.1, .1), R(.17, .25)]); } for (let i = 0; i < 6; i++) plants.push([s * (20 + i * 9.6), F + 3.7, 235 + (i % 2) * 2, .62, 'palm']);
      // stone cheek walls of the security hall
      S.box(s * 15.9, F, 235.2, 1.2, 3.74, 13.4, SAND); solid(s * 15.9, 235.2, 1.2, 13.5, F, F + 3.8); WL.box(s * 15.9, F + 3.7, 241.75, 1.2, 3.9, .5, '#d9ccb2');
    }

    // ---- security ----
    S.box(0, F + 3.35, 241.8, 30.8, .8, .5, '#1c2124'); solid(0, 241.8, 31, .5, F + 3.3, F + 8); write('Security  ↑  Gates 1 to 2, Concourses A to D', 0, F + 3.44, 242.06, 13, .62, 0, { size: .64 }); write('No return to check-in', 0, F + 3.44, 241.54, 8, .62, PI, { fg: '#f4f1e8', size: .6 });
    ST.box(0, F + 4.15, 241.8, .2, .5, .2, STEEL); S.box(0, F + 4.5, 241.8, 15.4, 3.4, .4, '#101315'); screen('departures', 0, F + 4.62, 242.02, 15, 3.16, 0, 1900, 400, false); for (const s of [-1, 1]) { ST.box(s * 7.9, F + 4.15, 241.8, .16, 3.8, .16, STEEL); X.box(s * 7, F + 7.9, 241.8, .03, 5.3, .03, STEEL); }
    [-8.6, 0, 8.6].forEach((x0, k) => {
      const bx = x0 - 1.35, ax = x0 + .95, z = 236.3; // belt runs south to north beside the arch
      strip([[bx, F + .74, 240.4], [bx, F + .74, 237.7]], .62); strip([[bx, F + .74, 235.0], [bx, F + .74, 230.2]], .62); for (const [a, b] of [[240.45, 237.6], [235.0, 230.1]]) { for (const s of [-1, 1]) { ST.box(bx + s * .37, F + .62, (a + b) / 2, .1, .2, a - b, '#c9cccd'); for (let q = 0; q < 3; q++) ST.box(bx + s * .32, F, b + .2 + q * (a - b - .4) / 2, .05, .64, .05, STEEL); } ST.box(bx, F + .2, (a + b) / 2, .6, .04, a - b - .3, STEEL); }
      S.rbox(bx, F + .12, z, 1.15, 1.42, 2.75, '#d8dad6'); S.box(bx, F, z, 1.0, .14, 2.5, DARK); for (const s of [-1, 1]) { TR.box(bx, F + .72, z + s * 1.375, .74, .62, .03, '#0c0d0e'); for (let q = 0; q < 6; q++) TR.box(bx - .3 + q * .12, F + .74, z + s * 1.40, .105, .58, .012, '#1b1d1f'); } S.box(bx + .58, F + .55, z, .012, .16, 2.2, TEAL); E.ball(bx, F + 1.6, z + .9, .05, .06, .05, '#ff5a1f', 8); solid(bx, z, 1.15, 2.8, F, F + 1.6); solid(bx, 235.3, .8, 10.4, F, F + 1.0);
      // the operator's desk and pictures
      S.rbox(bx - 1.3, F, z + .1, .6, .74, 1.6, '#cfc9bb'); for (const q of [-.4, .4]) { TR.box(bx - 1.22, F + .84, z + .1 + q, .05, .42, .68, '#121517'); write('', bx - 1.255, F + .87, z + .1 + q, .6, .34, -PI / 2, { bg: q < 0 ? '#c9772e' : '#3f9a8c' }); } solid(bx - 1.3, z + .1, .7, 1.7, F, F + 1.2); TR.cyl(bx - 2.05, F + .44, z + .1, .22, .22, .07, '#2b2f33', 14); ST.cyl(bx - 2.05, F, z + .1, .03, .03, .44, STEEL, 8);
      // metal detector
      for (const s of [-1, 1]) { S.rbox(ax + s * .50, F, z, .13, 2.16, .6, '#dfe0dc'); E.box(ax + s * .43, F + .3, z + .29, .012, 1.6, .02, '#59d98a'); solid(ax + s * .5, z, .14, .6, F, F + 2.3); } S.rbox(ax, F + 2.1, z, 1.14, .26, .6, '#dfe0dc'); write(`Lane ${k + 1}`, ax, F + 2.13, z + .306, .9, .2, 0, { bg: '#1c2124', px: 160 });
      // screens closing the gaps, and trays
      const right = k === 2 ? 15.3 : x0 + 8.6 - 1.35 - 2.35; GL.box((ax + .57 + right) / 2, F + .05, z, right - ax - .57, 1.95, .04, '#dcebee'); ST.box((ax + .57 + right) / 2, F + 2, z, right - ax - .57, .05, .07, STEEL); solid((ax + .57 + right) / 2, z, right - ax - .57, .16, F, F + 2.05); if (!k) { const l = bx - 2.35; GL.box((l - 15.3) / 2, F + .05, z, l + 15.3, 1.95, .04, '#dcebee'); ST.box((l - 15.3) / 2, F + 2, z, l + 15.3, .05, .07, STEEL); solid((l - 15.3) / 2, z, l + 15.3, .16, F, F + 2.05); } GL.box(bx - 1.95, F + .05, z - .9, .8, 1.95, .04, '#dcebee'); solid(bx - 1.95, z - .9, .9, .1, F, F + 2.05);
      for (let q = 0; q < 6; q++) S.box(bx - .75, F + .3 + q * .08, 240.0, .42, .06, .6, '#8f979b'); ST.box(bx - .75, F, 240, .46, .3, .64, STEEL);
      rail([[x0 - 2.6, 242.6], [x0 - 2.6, 245.2], [x0 - 2.6, 247.8]]); if (k === 2) rail([[x0 + 2.6, 242.6], [x0 + 2.6, 245.2], [x0 + 2.6, 247.8]]);
      spots.lanes.push({ k, x: x0, belt: bx, arch: ax, zIn: 240.0, zMid: z, zOut: 230.6, y: F + .74, scan: [bx - 2.05, z + .1], wand: [ax + .1, 234.6], help: [bx - .95, 238.6], drop: [bx + .8, 239.4], take: [bx + .8, 231.6] });
    });
    for (const x of [-4.4, 4.4]) { S.rbox(x, F, 243.4, .5, 1.1, .5, CREAM); TR.box(x, F + 1.12, 243.4, .34, .03, .26, '#15181a'); solid(x, 243.4, .5, .5, F, F + 1.1); }

    // ---- departure lounge ----
    for (const s of [-1, 1]) {
      CP.box(s * 30, F, 207.4, 28.6, .012, 9.8, '#fff'); CP.box(s * 10, F, 207.4, 9.4, .012, 9.8, '#fff');
      for (const x of [23.4, 19.3, 36.6, 40.7]) for (const z of [205.6, 209.6]) pair(s * x, z, 6); for (const x of [8, 11.9]) for (const z of [205.6, 209.6]) pair(s * x, z, 5);
      for (const x of [49.5, 54]) pair(s * x, 205.4, 6);
      // round garden with a timber bench
      const gx = s * 26, gz = 217.6; S.cyl(gx, F, gz, 2.5, 2.3, .62, '#e4ddcf', 28); S.cyl(gx, F + .60, gz, 2.3, 2.3, .05, '#3a2c20', 28); WD.cyl(gx, F + .40, gz, 3.1, 3.1, .07, TIMBER, 32); S.cyl(gx, F, gz, 2.75, 2.75, .40, '#d9d1c1', 28); solid(gx, gz, 4.6, 4.6, F, F + 1.0); solid(gx, gz, 4.6, 4.6, F, F + 1.0, PI / 4); for (let i = 0; i < 3; i++) plants.push([gx + Math.cos(i * 2.1) * 1.1, F + .5, gz + Math.sin(i * 2.1) * 1.1, .95 - i * .13, 'palm']); for (let i = 0; i < 16; i++) plants.push([gx + Math.cos(i * 2.4) * (.5 + i * .11), F + .8, gz + Math.sin(i * 2.4) * (.5 + i * .11), R(.15, .24)]); for (let i = 0; i < 10; i++) { const a = i / 10 * 2 * PI; spots.seats.push({ x: gx + Math.sin(a) * 2.95, z: gz + Math.cos(a) * 2.95, y: F, yaw: a, area: 'garden', busy: null }); }
      gantry(s < 0 ? '← Gate 1    Concourse A' : 'Gate 2 →    Concourse B', s * 6.6, 226.6, 5.4, { back: 'Shops and food', size: .6 });
      // gate desk and doorway
      const g = s * 30, d = s < 0 ? 1 : 2; S.rbox(g + 4.6, F, 203.5, 2.2, 1.06, .6, CREAM); WD.box(g + 4.6, F + .1, 203.815, 2.0, .76, .03, TIMBER); S.rbox(g + 4.6, F + 1.05, 203.5, 2.35, .055, .74, '#2e3235'); TR.box(g + 4.1, F + 1.16, 203.35, .46, .3, .035, '#15181a'); solid(g + 4.6, 203.5, 2.2, .7, F, F + 1.1);
      S.box(g, F + 3.3, 202.1, 5.2, 1.5, .24, '#15191c'); write(String(d), g - 1.85, F + 3.38, 202.225, 1.3, 1.34, 0, { size: .95, px: 130 }); screen('gate' + d, g + .7, F + 3.4, 202.235, 3.6, 1.3, 0, 720, 260, false); write('Gate ' + d, g, F + 3.45, 201.975, 3, 1.2, PI, { size: .7 });
      rail([[g - 1.5, 203.6], [g - 1.5, 206.2], [g - 1.5, 208.8]]); rail([[g + 1.5, 204.4], [g + 1.5, 206.6], [g + 1.5, 208.8]]); S.rbox(g + .95, F, 202.7, .26, 1.0, .5, '#dfe0dc'); E.box(g + .95, F + 1.0, 202.7, .16, .02, .3, '#59d98a'); solid(g + .95, 202.7, .26, .5, F, F + 1.05);
      spots.gates.push({ n: d, x: g, z: 201, desk: [g + 4.6, 202.7], scan: [g + 1.45, 202.4], line: [...Array(26)].map((_, i) => i < 9 ? [g, 203.4 + i * .85] : [g - s * (i - 8) * .85, 211.6 + Math.sin(i) * .12]) });
      pot(s * 45.5, 203, F, .7, .8); pot(s * 14, 211.5, F, .6, .6); for (const x of [17.6, 61]) { ST.rbox(s * x, F, 227.2, .5, .95, .4, '#c9cccd'); TR.box(s * x, F + .7, 226.99, .3, .12, .02, '#15181a'); solid(s * x, 227.2, .5, .4, F, F + 1); }
    }
    pair(-53, 214.6, 6); pair(-53, 218.6, 6); pot(-57.5, 216.6, F, .8, .9); pot(-48.4, 216.6, F, .8, .85);

    // lotus lamps
    { const petal = new Mesher(), core = new Mesher(), bulb = new Mesher(), list = [], wires = [];
      const leaf = (a, r0, open, len, wide, col) => petal.skin((i, j) => { const t = i / 5, q = (j / 2 - .5) * 2, w = Math.sin(PI * Math.min(1, t * .92 + .05)) ** .8 * wide, up = open * (1 - t * .9), r = r0 + Math.sin(up + .15) * len * t + (1 - q * q) * .02, y = Math.cos(up) * len * t - q * q * .03; return [Math.cos(a) * r - Math.sin(a) * w * q, y - .12, Math.sin(a) * r + Math.cos(a) * w * q]; }, 5, 2, col, { ref: [0, .4, 0] });
      for (let i = 0; i < 9; i++) leaf(i / 9 * 2 * PI, .05, 1.25, .34, .105, '#ffd9a0'); for (let i = 0; i < 7; i++) leaf(i / 7 * 2 * PI + .3, .04, .75, .30, .085, '#ffe8c4'); core.ball(0, -.13, 0, .09, .07, .09, GOLD, 8).cyl(0, -.24, 0, .012, .03, .12, GOLD, 6); bulb.ball(0, .02, 0, .06, .08, .06, '#fff3da', 8);
      for (const [cx, cz, n, r, y0, y1] of [[0, 214.5, 46, 6.2, 10.4, 15.6], [-26, 217.6, 26, 3.8, 11.2, 15], [26, 217.6, 26, 3.8, 11.2, 15], [0, 257, 34, 5, 11.6, 15.8]]) for (let i = 0; i < n; i++) { const a = i * 2.39996, q = Math.sqrt((i + .5) / n) * r, x = cx + Math.cos(a) * q, z = cz + Math.sin(a) * q, y = y0 + (1 - q / r) * (y1 - y0) * .55 + rnd() * 1.1, s = R(.95, 1.5); list.push([x, y, z, a, s]); wires.push([x, y, z, 0, 1, (Math.abs(x) < 2 ? 19.9 : 18.0) - y]); }
      Look.mats.lotus = Look.surf({ id: 'lotus', local: true, tex: Look.tex.cloth, scale: 6, rough: .6, bump: .1, tint: .3, macro: 0, side: T.DoubleSide, extra: 'glowAdd=vColor.rgb*vec3(1.,.82,.58)*(.34+uNight*.75)*(.7+1.2*max(0.,.25-vP.y));' });
      many([[petal, Look.mats.lotus], [core, Look.mats.alloy], [bulb, Look.mats.glow]], list, { cast: false }); many([[new Mesher().box(0, 0, 0, .014, 1, .014, '#4a4540'), Look.mats.alloy]], wires, { cast: false }); }

    // ---- concourses ----
    for (const a of Terminal.arms) {
      const put = (t, c) => a.at(t, c), side = Math.atan2(a.wx, a.wz); // facing +c
      for (let t = a.north ? 6 : 12; t < a.len - 5; t += 6.6) for (const s of [-1, 1]) { const [x, z] = put(t, s * 3.5); pair(x, z, 6, side); }
      for (let i = 0; i < 2; i++) { const t = a.north ? 19 + i * 13.2 : 15 + i * 19.8, s = i ? 1 : -1, ry = side + (s > 0 ? PI : 0), [x, z] = put(t + 3.3, s * 5.55), n = `${a.name}${i + 1}`; WD.at(x, 0, z, ry).box(-1.1, F, 0, .2, 2.7, .5, TIMBER).box(1.1, F, 0, .2, 2.7, .5, TIMBER).box(0, F + 2.6, 0, 2.4, .2, .5, TIMBER).at(); ST.at(x, 0, z, ry).box(-.5, F, -.1, .96, 2.55, .06, '#c9cccd').box(.5, F, -.1, .96, 2.55, .06, '#c9cccd').at();
        const [sx, sz] = put(t + 3.3, s * 5.25); S.at(sx, 0, sz, ry).box(0, F + 2.9, 0, 3, .85, .16, '#15191c').at(); write('Gate ' + n, sx + Math.sin(ry) * .085, F + 2.96, sz + Math.cos(ry) * .085, 2.9, .74, ry, { size: .7 }); solid(x, z, 2.5, .5, F, F + 2.8, ry); }
      const [sx, sz] = put(a.north ? 2.2 : a.k === 2 ? 9 : 9, 0); gantry(`Concourse ${a.name}`, sx, sz, 4.4, { ry: Math.atan2(-a.ux, -a.uz), sub: `Gates ${a.name}1 and ${a.name}2`, h: .8, y: F + 3.0, back: 'Shops and exit' });
      for (const s of [-1, 1]) { const [x, z] = put(a.len - 1.6, s * 4); pot(x, z, F, .7, .56); } { const [x, z] = put(a.len - 2.2, 0); WD.at(x, 0, z, a.ry).box(0, F + .4, 0, 4, .08, .6, TIMBER).box(-1.6, F, 0, .1, .4, .5, DARK).box(1.6, F, 0, .1, .4, .5, DARK).at(); solid(x, z, 4, .6, F, F + .9, a.ry); for (const u of [-1.2, 0, 1.2]) spots.seats.push({ x: x + u * Math.cos(a.ry), z: z - u * Math.sin(a.ry), y: F, yaw: a.ry, area: 'view', busy: null }); }
      for (let i = 0; i < 2; i++) { const s = i ? -1 : 1, [x, z] = put((a.north ? 12.6 : 21.6) + i * 6.6, s * 5.3), ry = side + (s > 0 ? PI : 0); S.at(x, 0, z, ry).box(0, F + .5, 0, 1.9, 1.5, .1, DARK).at(); picture(AR, ART.poster((a.k + i) % 4), x + Math.sin(ry) * .056, F + .56, z + Math.cos(ry) * .056, 1.8, 1.35, ry); }
    }

    // ---- stairs and escalators between the floors ----
    const treads = []; spots.tread = treads;
    // a strip of constant width that follows a side-view path of [z, y] points
    const ribbon = (m, x, pts, w, lo, hi, colour) => { const c = lin(colour); for (let i = 0; i < pts.length - 1; i++) { const [a, p] = pts[i], [b, q] = pts[i + 1], L = hyp(b - a, q - p) || 1, up = [0, (b - a) / L, -(q - p) / L], l = x - w / 2, r = x + w / 2; face(m, [[l, p + hi, a], [r, p + hi, a], [r, q + hi, b], [l, q + hi, b]], up, c); face(m, [[l, p + lo, a], [r, p + lo, a], [r, q + lo, b], [l, q + lo, b]], up.map(v => -v), c); for (const s of [-1, 1]) { const e = x + s * w / 2; face(m, [[e, p + lo, a], [e, p + hi, a], [e, q + hi, b], [e, q + lo, b]], [s, 0, 0], c); } } };
    function well(x0, x1, z0, zh) {
      const run = 8.7, z1 = z0 + run, cx = (x0 + x1) / 2, w = x1 - x0, y = v => 5 - (v - z0) / run * (5 - G0), a = Math.atan2(5 - G0, run), L = hyp(run, 5 - G0), ym = (5 + G0) / 2, zm = (z0 + z1) / 2, n = 28, q = run / n;
      const bend = (za, ya, zb, yb, zc, yc) => [0, .2, .4, .6, .8, 1].map(t => [(1 - t) ** 2 * za + 2 * t * (1 - t) * zb + t * t * zc, (1 - t) ** 2 * ya + 2 * t * (1 - t) * yb + t * t * yc]), hi = .97;
      const side = [...bend(z0 - .5, 5 + hi, z0, 5 + hi, z0 + .5, y(z0 + .5) + hi), ...bend(z1 - .5, y(z1 - .5) + hi, z1, G0 + hi, z1 + .5, G0 + hi)], grip = [[z0 - .96, 5.70], [z0 - 1.05, 5.76], [z0 - 1.08, 5.85], [z0 - 1.03, 5.94], [z0 - .9, 5 + hi], ...side, [z1 + .9, G0 + hi], [z1 + 1.03, G0 + .94], [z1 + 1.08, G0 + .85], [z1 + 1.05, G0 + .76], [z1 + .96, G0 + .70]], body = [[z0 - .98, 5 + hi], ...side, [z1 + .98, G0 + hi]];
      const ramp = solid(cx, zm, w, run, -6, 5, 0, G0 - 5); ramp.q = q; spots.wells.push({ x0, x1, z0, z1, down: x0 + .95, up: x1 - .95 });
      for (const [px, dir] of [[x0 + .95, 1], [x1 - .95, -1]]) {
        for (const s of [-1, 1]) { ribbon(GL, px + s * .61, body, .02, -.70, -.03, '#dcebee'); ribbon(TR, px + s * .62, grip, .08, -.035, .025, '#141617'); ribbon(ST, px + s * .62, body, .17, -1.42, -.70, '#c9cccd'); for (const [zz, yy] of [[z0 - .5, 5], [z1 + .5, G0]]) solid(px + s * .62, zz, .14, 1.0, yy, yy + .95); solid(px + s * .62, zm, .12, run, -6, 5.95, 0, G0 - 5); }
        for (const [zz, yy, e] of [[z0 - .55, 5.004, z0 - .1], [z1 + .55, G0 + .004, z1 + .1]]) { ST.box(px, yy, zz, 1.08, .012, .9, '#8f9598'); for (let i = 0; i < 9; i++) TR.box(px, yy + .012, zz - .4 + i * .1, 1.04, .004, .02, '#5b6165'); ST.box(px, yy + .004, e, 1.04, .014, .05, '#d8b13c'); } for (let i = 0; i < 26; i++) treads.push({ x: px, z0, z1, i, dir }); TR.box(px, ym - .52, zm, 1.05, .1, L, '#0f1112', 0, a);
      }
      const sx0 = x0 + 1.72, sx1 = x1 - 1.72; for (let i = 0; i < n; i++) { const z = z0 + (i + .5) * q, yy = y(z); HF.box((sx0 + sx1) / 2, yy - .05, z, sx1 - sx0, .05, q + .03, '#d8cbb4'); S.box((sx0 + sx1) / 2, yy - .30, z - q / 2 + .01, sx1 - sx0, .26, .02, '#b5a78f'); TR.box((sx0 + sx1) / 2, yy + .001, z + q / 2 - .03, sx1 - sx0, .004, .04, '#2b2f33'); } S.box((sx0 + sx1) / 2, ym - .62, zm, sx1 - sx0, .2, L, '#cfc6b4', 0, a);
      for (const x of [x0 - .06, x1 + .06]) { balustrade([x, z0], [x, zh], F); S.box(x, 0, zm, .12, 4.45, run + 1.2, '#e0d8c8'); solid(x, zm, .2, run + 1.2, 0, 4.4); } balustrade([x0, zh + .06], [x1, zh + .06], F); S.box(cx, 0, z0 - .55, w + .3, 4.45, .12, '#e0d8c8'); solid(cx, z0 - .55, w + .3, .2, 0, 4.4);
    }
    well(49, 57, 213.5, 221); well(-73, -65, 248.5, 256.2); well(65, 73, 248.5, 256.2);
    gantry('↓ Baggage claim and exit', 53, 212.4, 5.6, { back: '', y: F + 2.9 }); for (const s of [-1, 1]) gantry('↓ Arrivals, taxis and buses', s * 69, 247.4, 5.8, { back: '', y: F + 2.9, ry: PI }); for (const s of [-1, 1]) gantry('↓ Arrivals, taxis and buses', s * 69, 247.25, 5.8, { back: '', y: F + 2.9, posts: false });
    { const g = new Mesher().box(0, -.2, 0, 1.02, .2, .335, '#7f8689').box(0, 0, 0, 1.02, .004, .03, '#d8b13c'); for (let i = 0; i < 9; i++) g.box(-.44 + i * .11, 0, 0, .012, .006, .32, '#4a4f52'); spots.steps = many([[g, Look.mats.alloy]], treads.map(() => [0, -50, 0]), { cast: false })[0]; spots.steps.frustumCulled = false; }

    // ---- check-in hall and kerb ----
    for (const [x, z] of [[-62, 246], [-38, 246], [38, 246], [62, 246]]) { S.cyl(x, F, z, 1.75, 1.75, .40, '#d9d1c1', 28); WD.cyl(x, F + .40, z, 2.05, 2.05, .07, TIMBER, 32); solid(x, z, 3.4, 3.4, F, F + 1); for (let i = 0; i < 8; i++) { const a = i / 8 * 2 * PI; spots.seats.push({ x: x + Math.sin(a) * 1.9, z: z + Math.cos(a) * 1.9, y: F, yaw: a, area: 'hall', busy: null }); } }
    for (const s of [-1, 1]) { pot(s * 20, 266.4, F, .85, 1); pot(s * 56, 266.4, F, .85, 1); pot(s * 14, 251.4, F, .7, .8); pot(s * 14, 262.6, F, .7, .8); gantry(s < 0 ? '← Check-in A    B' : 'Check-in C    D →', s * 9, 262.2, 4.6, { back: 'Exit' }); gantry(s < 0 ? 'A    B' : 'C    D', s * 38, 265.6, 3.2, { back: 'Exit to kerb', size: .7 }); }
    const cart = (x, z, ry, y) => { const m = [ST, TR]; m.forEach(q => q.at(x, y, z, ry)); ST.box(0, .16, .1, .56, .03, .86, '#9aa0a3'); for (const s of [-.27, .27]) { ST.box(s, .16, .53, .03, .05, .03, '#9aa0a3'); ST.box(s, .16, -.34, .03, .84, .03, '#9aa0a3', 0, -.10); TR.cyl(s, -.08, .42, .06, .06, .28, '#15181a', 8, 0, PI / 2); } ST.box(0, .98, -.42, .6, .035, .035, '#9aa0a3'); ST.box(0, .5, -.38, .54, .22, .02, '#c8574a'); TR.box(0, .95, -.42, .5, .06, .05, '#15181a'); TR.cyl(0, -.08, -.3, .07, .07, .28, '#15181a', 8, 0, PI / 2); m.forEach(q => q.at()); };
    for (const [x, z, y] of [[-14, 267.4, F], [14, 267.4, F], [-46, 267.4, F], [46, 267.4, F], [-22, 270.4, F], [22, 270.4, F], [-14, 271, G0], [40, 253.4, G0], [-44, 253.4, G0], [44, 271, G0]]) { for (let i = 0; i < 9; i++) cart(x - 1.2 + i * .30, z, PI / 2, y); solid(x, z, 3.6, .7, y, y + 1); }
    for (const x of [-62, -26, 26, 62]) { pot(x, 272.4, F, .9, 1.05); pot(x + 4, 272.4, F, .9, .9); } for (const x of [-50, 50]) { WD.box(x, F + .4, 272, 5, .08, .7, TIMBER); for (const q of [-2, 2]) S.box(x + q, F, 272, .3, .4, .6, '#cfc6b4'); solid(x, 272, 5, .7, F, F + .9); for (const q of [-1.6, 0, 1.6]) spots.seats.push({ x: x + q, z: 272.05, y: F, yaw: 0, area: 'kerb', busy: null }); }
    gantry('Departures   Doors 1 to 3', -19, 277.3, 6, { back: 'Drop-off', y: F + 3.1 }); gantry('Departures   Doors 1 to 3', 19, 277.3, 6, { back: 'Drop-off', y: F + 3.1 });
    S.box(0, 18.9, 294.15, 34, .1, .1, DARK); write('TERN ISLAND INTERNATIONAL    TERMINAL 2', 0, 18.45, 294.06, 32, 1.5, 0, { bg: '#ecebe6', fg: '#1d4f5c', size: .72, px: 30, weight: 900 });

    // terrace over the apron, with stairs down either side
    K.box(0, 4.4, 198.6, 13, .56, 4.4, '#c9c6bf'); PV.box(0, 4.9, 198.6, 13, .1, 4.4, '#bdb2a0'); solid(0, 198.6, 13, 4.4, 4.4, F); balustrade([-6.5, 196.4], [6.5, 196.4], F); for (const x of [-6, 6]) for (const z of [196.9, 200.2]) K.cyl(x, 0, z, .2, .2, 4.4, '#c9c6bf', 12);
    for (const s of [-1, 1]) { const x0 = 6.5, run = 8.7, n = 28, q = run / n, y1 = .06, a = Math.atan2(5 - y1, run), L = hyp(run, 5 - y1), xm = s * (x0 + run / 2), ym = (5 + y1) / 2, r = solid(xm, 197.8, 2.6, run, -6, 5, s * PI / 2, y1 - 5); r.q = q; for (let i = 0; i < n; i++) { const x = s * (x0 + (i + .5) * q), y = 5 - (i + .5) / n * (5 - y1); K.box(x, y - .10, 197.8, q + .04, .10, 2.5, '#bdb8ae'); TR.box(x + s * (q / 2 - .03), y, 197.8, .04, .005, 2.5, '#d8b13c'); }
      for (const z of [196.45, 199.15]) { K.box(xm, ym - .42, z, L, .4, .14, '#a9a59b', 0, 0, -s * a); ST.box(xm, ym + .95, z, L, .05, .05, STEEL, 0, 0, -s * a); for (let i = 0; i <= 6; i++) { const t = i / 6; ST.box(s * (x0 + run * t), 5 - t * (5 - y1), z, .04, 1.0, .04, STEEL); } solid(xm, z, .12, run, -6, 6, s * PI / 2, y1 - 5); } }

    // ---- ground floor: walls, ceiling and light ----
    HF.box(0, -.02, 247.5, 148, .1, 43, '#cabfa9'); SL.box(0, -.02, 213.5, 148, .1, 25, '#9a968d'); solid(0, 235, 148, 68, -1, G0); PV.box(0, -.02, 275.5, 148, .1, 13, '#b5ab99'); solid(0, 275.5, 148, 13, -1, G0);
    tiles(-74, 74, 226, 269, (a, b, c, d) => { const edge = [[1, 0, a], [-1, 0, -b], [0, 1, c], [0, -1, -d]]; for (let i = Math.floor(a / 2.5) - 1; i <= b / 2.5 + 1; i++) for (let j = Math.floor(c / 3) - 1; j <= d / 3 + 1; j++) if ((i + j) % 2 === 0) { const x = i * 2.5, z = j * 3, p = Terminal.clip([[x - 2.5, z], [x, z - 3], [x + 2.5, z], [x, z + 3]], edge); if (p) Terminal.level(M.CO, p, 4.12, .13, .27, { glow: .30, dusk: 0, dot: (i & 1) ? 0 : .13 }); } });
    for (let x = -72.5; x < 74; x += 5) for (let z = 207; z < 269; z += 6) { if ((x > 48 && x < 58 && z > 211 && z < 222) || (Math.abs(x) > 64 && z > 246 && z < 258)) continue; if (z > 226) { E.box(x, 4.27, z, 1.8, .03, .24, '#fff2de'); S.box(x, 4.29, z, 1.92, .09, .34, '#d5d0c4'); } else { E.box(x, 3.98, z, 1.8, .04, .12, '#eef4ff'); S.box(x, 4.02, z, 1.9, .06, .2, '#c9cccd'); X.box(x - .7, 4.08, z, .02, .4, .02, '#555'); X.box(x + .7, 4.08, z, .02, .4, .02, '#555'); } }
    // wall along x or z with doorways; list of [from, to] gaps and their heads
    const wall = (dir, at, a, b, gaps, h, colour, { m = WL, t = .3, y = 0, block = true } = {}) => { let s = a; const part = (p, q, y0, y1) => { if (q - p < .02) return; const c = (p + q) / 2; dir === 'x' ? m.box(c, y0, at, q - p, y1 - y0, t, colour) : m.box(at, y0, c, t, y1 - y0, q - p, colour); if (block) dir === 'x' ? solid(c, at, q - p, t, y0, y1) : solid(at, c, t, q - p, y0, y1); }; for (const [p, q, top] of gaps) { part(s, p, y, h); part(p, q, top, h); s = q; } part(s, b, y, h); };
    const ROLL = [-52, -20, 20, 52]; wall('x', 201, -74, 74, ROLL.map(x => [x - 3.6, x + 3.6, 3.7]), 4.45, '#c4b494', { t: .4 }); for (const x of ROLL) { ST.cyl(x, 3.72 - 3.6 + .2, 201.35, .22, .22, 7.2, '#9aa0a3', 12, 0, PI / 2); for (const s of [-1, 1]) { S.box(x + s * 3.62, 0, 201, .12, 3.7, .5, YEL); S.cyl(x + s * 3.9, 0, 200.3, .11, .11, 1.1, YEL, 10); S.cyl(x + s * 3.9, .5, 200.3, .115, .115, .2, '#1b1d1f', 10); solid(x + s * 3.9, 200.3, .22, .22, 0, 1.1); } }
    for (const s of [-1, 1]) { wall('z', s * 74, 201, 269, [], 4.45, '#c4b494', { t: .4 }); for (let i = 0; i < 6; i++) { const z = 230 + i * 6.4; WL.box(s * 74.24, .5, z, .1, 3.2, 4.4, '#b09f7c'); } }
    wall('x', 226, -74, 74, [[-28.2, -23.8, 2.2], [7.8, 12.2, 2.2], [38.8, 41.2, 2.3], [49, 57, 4.1]], 4.4, '#e9e2d3', { m: S }); wall('x', 252, -58, 58, [[-9.4, -4.6, 2.7], [4.6, 9.4, 2.7]], 4.4, '#e9e2d3', { m: S }); for (const s of [-1, 1]) { wall('z', s * 58, 226, 252, [], 4.4, '#e9e2d3', { m: S }); wall('x', 246, s < 0 ? -74 : 58, s < 0 ? -58 : 74, [], 4.4, '#e9e2d3', { m: S }); }
    for (const [x, z, w, ry] of [[-45, 226.17, 22, 0], [-8, 226.17, 24, 0], [28, 226.17, 14, 0]]) WD.box(x, .08, z + .02, w, 1.0, .05, TIMBER);
    glazed([-74, 269], [74, 269], 0, 4.42, { gaps: [-30, 0, 30].map(x => ({ at: x + 74, w: 6, h: 2.8 })), row: 2.1 }); [-30, 0, 30].forEach(x => portal(x, 269, 6, 2.8, 0));
    picture(AR, ART.dance, -34, .95, 251.83, 13, 3.1, PI); picture(AR, ART.fans, 34, .95, 251.83, 13, 3.1, PI); picture(AR, ART.fans, -35, .75, 252.17, 14, 3.4, 0); picture(AR, ART.bay, 32, .75, 252.17, 11, 3.4, 0);

    // ---- baggage claim: two carousels fed through the wall ----
    [-26, 10].forEach((cx, k) => {
      const cz = 236.6, L = 5.2, Rr = 2.1, pts = [], N = 9; for (let i = 0; i <= N; i++) { const a = -PI / 2 + i / N * PI; pts.push([cx + L + Math.cos(a) * Rr, .52, cz + Math.sin(a) * Rr]); } for (let i = 0; i <= N; i++) { const a = PI / 2 + i / N * PI; pts.push([cx - L + Math.cos(a) * Rr, .52, cz + Math.sin(a) * Rr]); }
      const loop = { k, cx, cz, L, R: Rr, y: .53, len: strip(pts, 1.05, true), at(s) { s = (s % this.len + this.len) % this.len; const h = PI * Rr, S1 = 2 * L; if (s < h) { const a = -PI / 2 + s / Rr; return [cx + L + Math.cos(a) * Rr, cz + Math.sin(a) * Rr, -a]; } s -= h; if (s < S1) return [cx + L - s, cz + Rr, -PI / 2]; s -= S1; if (s < h) { const a = PI / 2 + s / Rr; return [cx - L + Math.cos(a) * Rr, cz + Math.sin(a) * Rr, -a]; } s -= h; return [cx - L + Math.min(s, S1), cz - Rr, PI / 2]; } }; spots.loops.push(loop);
      const hoop = (r, y, h, m, c) => m.skin((i, j) => { const u = i / 40 * (4 * L + 2 * PI * r), a1 = PI * r; let x, z; if (u < a1) { const a = -PI / 2 + u / r; x = cx + L + Math.cos(a) * r; z = cz + Math.sin(a) * r; } else if (u < a1 + 2 * L) { x = cx + L - (u - a1); z = cz + r; } else if (u < 2 * a1 + 2 * L) { const a = PI / 2 + (u - a1 - 2 * L) / r; x = cx - L + Math.cos(a) * r; z = cz + Math.sin(a) * r; } else { x = cx - L + (u - 2 * a1 - 2 * L); z = cz - r; } return [x, y + j * h, z]; }, 40, 1, c, { ref: r > Rr ? [cx, y, cz] : undefined });
      hoop(Rr + .56, G0, .50, ST, '#c9cccd'); hoop(Rr + .60, .50, .06, TR, '#1b1d1f'); hoop(Rr - .54, .50, .3, ST, '#c9cccd'); S.box(cx, G0, cz, 2 * L, .74, 2 * (Rr - .56), '#8f8573'); for (const s of [-1, 1]) S.cyl(cx + s * L, G0, cz, Rr - .56, Rr - .56, .74, '#8f8573', 24); solid(cx, cz, 2 * L + 2 * Rr + .6, 2 * Rr + 1.0, G0, 1.05);
      for (let i = 0; i < 12; i++) plants.push([cx - L + i * .95, 1.0, cz + (i % 2 ? .4 : -.4), R(.16, .24)]); gantry(`Belt ${k + 1}`, cx, cz, 3, { base: G0 + .7, y: 2.9, h: .62, posts: false, size: .8 }); for (const s of [-1.2, 1.2]) ST.box(cx + s, 3.5, cz, .05, .9, .05, STEEL); screen('belt' + (k + 1), cx, 2.05, cz + .1, 2.6, .8, 0, 640, 196); screen('belt' + (k + 1), cx, 2.05, cz - .1, 2.6, .8, PI, 640, 196, false);
      // the belt that brings bags from the baggage hall, over the wall sill and down onto the loop
      const feed = [[cx, .85, 213.2], [cx, .85, 221], [cx, 1.45, 224.6], [cx, 1.45, 227.6], [cx, .60, cz - Rr - .45]]; strip(feed, .9); for (const s of [-1, 1]) for (let i = 0; i < 4; i++) { const [, y0, z0] = feed[i], [, y1, z1] = feed[i + 1]; ST.box(cx + s * .52, (y0 + y1) / 2 - .28, (z0 + z1) / 2, .1, .38, hyp(y1 - y0, z1 - z0) + .04, '#c9cccd', 0, -Math.atan2(y1 - y0, z1 - z0)); } for (const z of [213.6, 216.4, 219, 222, 224.4]) for (const s of [-1, 1]) ST.box(cx + s * .5, G0, z, .08, .7, .08, STEEL); S.box(cx, G0, 230, 1.4, .6, 6.4, '#cfc6b4'); solid(cx, 230.3, 1.3, 7.4, G0, 1.6); solid(cx, 219.6, 1.2, 12.8, G0, 1.3); TR.box(cx, 1.45, 226.17, 1.3, .74, .02, '#0d0e0f'); wall('x', 226, cx - 2.2, cx - .65, [], 2.2, '#e6ddcb'); wall('x', 226, cx + .65, cx + 2.2, [], 2.2, '#e6ddcb');
      let d = 0; const legs = feed.slice(1).map((q, i) => { const l = hyp(q[1] - feed[i][1], q[2] - feed[i][2]); d += l; return l; }); spots.feeds.push({ k, x: cx, pts: feed, legs, len: d, join: loop.len - (2 * L) / 2 });
    });
    for (const x of [-50, -40, 24, 34]) pair(x, 246.8, 5, 0, G0); gantry('Exit, taxis and buses →', 26, 230.4, 5.2, { base: G0, y: 2.7, back: 'Lost bags' }); gantry('Way out', 0, 249.4, 3, { base: G0, y: 2.9, ry: PI, back: '', h: .5 }); for (const x of [-7, 7]) write(x < 0 ? 'Nothing to declare' : 'Goods to declare', x, 2.85, 251.82, 4.2, .6, PI, { bg: x < 0 ? '#1f7a4a' : '#a3322a', fg: '#fff', size: .56 });
    for (const s of [-1, 1]) { S.rbox(s * 13, G0, 249.6, 3.4, .92, .9, '#cfc9bb'); ST.box(s * 13, G0 + .92, 249.6, 3.4, .03, .9, STEEL); solid(s * 13, 249.6, 3.4, .9, G0, 1.1); }

    // ---- arrivals hall ----
    rail([[-14, 254.6], [-14, 257.6], [-9.5, 258.6]], G0, '#1d4a5c'); rail([[14, 254.6], [14, 257.6], [9.5, 258.6]], G0, '#1d4a5c'); S.box(0, 3.1, 252.45, 9, 1.1, .2, '#101315'); screen('arrivals', 0, 3.14, 252.56, 8.8, 1.02, 0, 1500, 174, false); write('Arrivals', 0, 2.72, 252.17, 3, .4, 0, { size: .72 });
    for (const [x, t, c] of [[-46, 'Island Taxis', '#f0b52f'], [-38, 'Coast Coaches', TEAL], [40, 'Tern Car Hire', CLAY], [48, 'Island Stays', '#3f4f77']]) { S.rbox(x, G0, 263, 4.6, 1.08, .8, c); S.rbox(x, G0 + 1.08, 263, 4.8, .06, .95, CREAM); S.box(x, G0, 264.9, 5, 2.9, .12, CREAM); write(t, x, 2.2, 264.835, 4.2, .56, PI, { bg: c, fg: c === '#f0b52f' ? '#1a1a1a' : '#fff', size: .66 }); write(t, x, .3, 262.595, 3.4, .5, PI, { bg: c, fg: c === '#f0b52f' ? '#1a1a1a' : '#fff', size: .66 }); solid(x, 263, 4.7, .9, G0, 1.2); solid(x, 264.9, 5, .2, G0, 3); spots.shops.push({ name: t, type: 'desk', x, z: 261, till: [x, 264], front: [x, 262.0], low: true }); }
    for (const x of [-24, -18, 18, 24]) pair(x, 263.4, 5, PI / 2, G0); for (const x of [-60, 60]) pot(x, 266, G0, .8, .56); pot(-33.4, 266.6, G0, .7, .52); pot(33.4, 266.6, G0, .7, .52); gantry('Taxis   Buses   Car park →', 14, 267, 5.6, { base: G0, y: 3.0, back: 'Way in' }); gantry('↑ Departures', -60.5, 259.4, 3.4, { base: G0, y: 2.9 }); gantry('↑ Departures', 60.5, 259.4, 3.4, { base: G0, y: 2.9 });
    for (const x of [-52, 52]) for (const z of [272, 276.4]) { WD.box(x, .44, z, 4, .07, .6, TIMBER); for (const q of [-1.6, 1.6]) S.box(x + q, G0, z, .2, .38, .5, '#8f8573'); solid(x, z, 4, .6, G0, .95); } gantry('Taxis', -24, 281, 3, { base: G0, y: 2.8 }); gantry('Coast bus', 10, 281, 3, { base: G0, y: 2.8 });

    // ---- baggage hall ----
    strip([[46, .8, 221.6], [-50, .8, 221.6]], .95); for (const s of [-1, 1]) for (const [a, b] of [[-50, -26.8], [-25.2, 9.2], [10.8, 46]]) ST.box((a + b) / 2, .56, 221.6 + s * .54, b - a, .36, .1, '#c9cccd'); for (let x = -48; x < 46; x += 3) if (Math.abs(x + 26) > 1 && Math.abs(x - 10) > 1) for (const s of [-1, 1]) ST.box(x, G0, 221.6 + s * .45, .07, .6, .07, STEEL); solid(-2, 221.6, 96, 1.2, G0, 1.3);
    for (const x of [-26, 26]) { for (const s of [-1, 1]) ST.box(x + s * .6 + .001, 2.2, 223.6, .06, 2.4, 1.1, '#b9bec0', 0, .35); ST.box(x, 2.2, 224.15, 1.2, 2.4, .06, '#b9bec0', 0, .35); }
    for (const x of [-42, -34, -8]) { strip([[x, .78, 221], [x, .78, 213.2]], .9); for (const s of [-1, 1]) ST.box(x + s * .5, .5, 217.2, .1, .36, 7.6, '#c9cccd'); for (const z of [214, 216.6, 219.2]) for (const s of [-1, 1]) ST.box(x + s * .45, G0, z, .07, .5, .07, STEEL); solid(x, 217, 1.1, 7.6, G0, 1.2); spots.piers.push({ x, z: 213.2, y: .79, top: 221.6 }); write(`Pier ${spots.piers.length}`, x, 2.6, 213.4, 1.4, .4, PI, { size: .7 }); ST.box(x, 3.0, 213.45, .05, 1.4, .05, STEEL); }
    for (let x = -70; x < 74; x += 12) { ST.box(x, 4.15, 213.5, .3, .28, 24.6, '#8b9194'); K.box(x, 4.2, 213.5, .5, .25, 25, '#a9a59b'); } ST.cyl(0, 3.7 - 73, 205.4, .24, .24, 146, '#b9bec0', 14, 0, PI / 2); ST.cyl(0, 3.9 - 73, 206.3, .1, .1, 146, '#a33a2c', 10, 0, PI / 2);
    for (const z of [212.4, 203.2]) P.box(0, G0 - .015, z, 144, .02, .12, YEL); for (const x of ROLL) for (let i = 0; i < 6; i++) P.box(x - 3 + i * 1.2, G0 - .015, 202.4, .5, .02, 1.1, YEL, .5);
    for (const [x, z, c] of [[64, 206, '#a33a2c'], [64, 209.4, TEAL], [68.4, 207.6, '#46566b'], [-66, 206, '#46566b'], [-66, 210, '#a33a2c']]) { S.rbox(x, G0, z, 3, 1.9, 2.4, c); ST.box(x, 1.98, z, 3.06, .04, 2.46, STEEL); solid(x, z, 3, 2.4, G0, 2); } for (let i = 0; i < 5; i++) { S.box(70 - i * 1.3, G0, 224.6, 1.1, 2, .6, ['#5a6b70', '#7c3a30'][i % 2]); } solid(67.4, 224.6, 6.4, .7, G0, 2.1); write('Staff only', 40, 2.45, 226.17, 1.8, .36, 0, { bg: '#a3322a', fg: '#fff', size: .62 }); write('Baggage claim', 40, 2.45, 225.83, 2, .36, PI, { size: .6 });

    many([[pad, Look.mats.rubber], [frame, Look.mats.alloy]], seats, { far: [[padFar, Look.mats.rubber], [frameFar, Look.mats.alloy]], until: 14 });

    // ---- gardens in front ----
    for (const [x0, x1] of [[-52, -37], [-23, 23], [37, 52]]) for (let x = x0 + 3; x <= x1 - 2; x += 6.5) for (const z of [301, 314, 327]) { plants.push([x + R(-1, 1), World.terrain(x, z) - .1, z + R(-1, 1), R(.95, 1.35), 'palm']); solid(x, z, .5, .5, 0, 6); if (z > 301) for (let i = 0; i < 3; i++) plants.push([x + R(-2, 2), World.terrain(x, z) + .3, z + 1.4 + R(-1, 1), R(.2, .32)]); }
    for (const [x, w] of [[-44.7, 14], [0, 44], [44.7, 14]]) { S.box(x, 0, 334.2, w, .5, .5, '#cfc6b4'); solid(x, 334.2, w, .5, 0, .9); for (let i = -w / 2 + .6; i < w / 2; i += 1) plants.push([x + i, .62, 333.2, R(.2, .27)]); }
  }

  // moving steps, and how fast they carry whoever stands on them
  const mt = new T.Matrix4(), SPEED = .5;
  function tick(time, cam) {
    if (!spots.steps || !cam || Math.abs(cam.position.x) > 160 || cam.position.z < 90 || cam.position.z > 380) return;
    spots.tread.forEach((t, n) => { const run = t.z1 - t.z0 + .5, d = ((t.i / 26 * run + time * SPEED * t.dir) % run + run) % run, z = t.z0 - .25 + d, y = 5 - Math.min(1, Math.max(0, (z - t.z0) / (t.z1 - t.z0))) * (5 - G0); spots.steps.setMatrixAt(n, mt.makeTranslation(t.x, y + .01, z)); });
    spots.steps.instanceMatrix.needsUpdate = true;
  }
  function carry(x, z, y) { for (const w of spots.wells) if (z > w.z0 - .3 && z < w.z1 + .3 && x > w.x0 && x < w.x1 && y < 5.4) { if (Math.abs(x - w.down) < .62) return SPEED; if (Math.abs(x - w.up) < .62) return -SPEED; } return 0; }
  return { build, spots, tick, carry, SPEED };
})();
