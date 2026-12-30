// CSMIA Simulator: the airside machinery. The scheduled jet, its boarding bridge, and the vehicles that serve it.
// airport.js decides what they all do; this file knows how they look and move.
const Apron = (() => {
  const T = THREE, W = World, { Mesher, mats, solid, shift, clamp, lerp, smooth } = W, PI = Math.PI, hyp = Math.hypot;
  const wrap = a => Math.atan2(Math.sin(a), Math.cos(a)), DARK = '#15171a', STEEL = '#8d9498', WHITE = '#e4e3de', YEL = '#e0a81c';
  const NOSE = 12, BASE = 14; // nose wheel ahead of the jet's centre, and the distance back to its main wheels

  // ---------- paths ----------
  // a line through [x, z, radius?] points with true arcs at the corners, measured in metres
  function track(pts, r = 6) {
    const raw = [pts[0].slice(0, 2)];
    for (let i = 1; i < pts.length - 1; i++) {
      const A = pts[i - 1], B = pts[i], C = pts[i + 1], ux = B[0] - A[0], uz = B[1] - A[1], lu = hyp(ux, uz), vx = C[0] - B[0], vz = C[1] - B[1], lv = hyp(vx, vz), a = Math.atan2(ux, uz), turn = wrap(Math.atan2(vx, vz) - a), half = Math.tan(Math.abs(turn) / 2);
      if (half < .005) { raw.push([B[0], B[1]]); continue; }
      const t = Math.min((B[2] ?? r) * half, lu * .49, lv * .49), R = t / half, g = Math.sign(turn), sx = B[0] - ux / lu * t, sz = B[1] - uz / lu * t, side = a + g * PI / 2, cx = sx + Math.sin(side) * R, cz = sz + Math.cos(side) * R, n = Math.ceil(Math.abs(turn) / .05);
      raw.push([sx, sz]); for (let k = 1; k <= n; k++) { const h = side + turn * k / n; raw.push([cx - Math.sin(h) * R, cz - Math.cos(h) * R]); }
    }
    raw.push(pts[pts.length - 1].slice(0, 2)); const d = [0]; for (let i = 1; i < raw.length; i++) d.push(d[i - 1] + hyp(raw[i][0] - raw[i - 1][0], raw[i][1] - raw[i - 1][1]));
    const len = d[d.length - 1], spot = s => { let a = 0, b = d.length - 1; while (b - a > 1) { const m = a + b >> 1; d[m] <= s ? a = m : b = m; } const t = (s - d[a]) / (d[b] - d[a] || 1), p = raw[a], q = raw[b]; return [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t]; };
    return { len, at(s) { const p = spot(s), a = spot(Math.max(0, s - .4)), b = spot(Math.min(len, s + .4)); return [p[0], p[1], Math.atan2(b[0] - a[0], b[1] - a[1])]; } };
  }
  // the main wheels are dragged along behind the nose wheel, so the whole jet cuts its corners the way real ones do
  function towed(line) {
    const n = Math.ceil(line.len / .5), Y = []; let [x, z, yaw] = line.at(0), mx = x - Math.sin(yaw) * BASE, mz = z - Math.cos(yaw) * BASE;
    for (let i = 0; i <= n; i++) { [x, z] = line.at(Math.min(line.len, i * .5)); yaw = Math.atan2(x - mx, z - mz); mx = x - Math.sin(yaw) * BASE; mz = z - Math.cos(yaw) * BASE; Y.push(yaw); }
    return { len: line.len, line, at(s) { const f = clamp(s / .5, 0, n - .001), i = f | 0, h = Y[i] + wrap(Y[i + 1] - Y[i]) * (f - i), [px, pz, lh] = line.at(s); return [px - Math.sin(h) * NOSE, pz - Math.cos(h) * NOSE, h, clamp(wrap(lh - h), -1, 1), px, pz, lh]; } };
  }
  const LINES = {
    arrive: towed(track([[-420, 0], [150, 0, 26], [150, 119, 26], [-45, 119, 22], [-45, 170]])),
    depart: towed(track([[-4.6, 119], [-150, 119, 24], [-150, 72, 22], [-440, 72, 24], [-440, 0, 22], [-396, 0]])),
    // baggage train: in at one roller door, along the piers, out at the next, past the hold and round again
    bags: track([[-40, 189], [-20, 189, 6], [-20, 210.9, 6], [-52, 210.9, 6], [-52, 186, 6], [-58.2, 179, 8], [-58.2, 157.5, 5.2], [-68.6, 157.5, 5.2], [-68.6, 189, 6], [-40, 189]]),
    loader: track([[-78, 165.5], [-51.35, 165.5]]), fuel: track([[-98, 146.5], [-57.6, 146.5]]), hook: track([[-20, 184], [-45, 184, 5], [-45, 173.3]]), off: track([[-7.9, 119], [-25, 119, 9], [-32, 111]]), home: track([[-32, 111], [-22, 122.4, 9], [-16, 138, 14], [-16, 184, 5], [-20.4, 184]])
  };
  const PUSH = 82;   // metres of pushback, along the way it came in

  // ---------- small parts ----------
  const parts = () => ({ body: new Mesher(), glass: new Mesher(), trim: new Mesher(), chrome: new Mesher(), lens: new Mesher(), belt: new Mesher(), glow: new Mesher(), pane: new Mesher() });
  function group(p, body = mats.car) { const g = new T.Group(); for (const [k, m] of [['body', body], ['glass', mats.tint], ['trim', mats.trim], ['chrome', mats.satin], ['lens', mats.lens], ['belt', mats.belt], ['glow', mats.strip], ['pane', mats.pane]]) if (p[k].p.length) { const o = p[k].mesh(m, k !== 'lens' && k !== 'pane' && k !== 'glow'); if (k === 'pane') o.renderOrder = 4; g.add(o); } return g; }
  const quad = (m, a, b, c, d, n, uv) => Terminal.face(m, [a, b, c, d], n, Terminal.lin('#26292b'), 0, 0, uv);

  // ---------- the vehicles ----------
  const face = (p, z, w, y) => { for (const s of [-1, 1]) { p.lens.rbox(s * w * .39, y, z, .26, .16, .06, '#fdf6e4'); p.lens.rbox(s * w * .39, y + .02, -z, .22, .13, .06, '#8c0f0c'); } };
  const seat = (p, x, y, z) => { p.trim.rbox(x, y, z, .5, .12, .48, '#26292c'); p.trim.rbox(x, y + .1, z - .26, .5, .52, .1, '#26292c', 0, -.1); };
  const HARD = {
    // belt loader: a low truck under a long conveyor
    loader: { name: 'Belt loader', top: 8, acc: 3, len: 3.6, half: 1.2, wheels: [[.86, 2.0], [.86, -2.0]], wr: .38, seat: 1.4, make: (p, c) => { p.body.rbox(0, .38, 0, 1.9, .42, 6.6, c); p.trim.box(0, .30, 0, 1.6, .2, 6.2, DARK); p.body.rbox(-.72, .78, 1.7, .62, .34, 2.6, c); seat(p, -.72, .95, .35); p.trim.cyl(-.72, 1.15, .95, .17, .17, .03, DARK, 14, -.8); p.chrome.cyl(-.72, .95, 1.0, .02, .02, .3, STEEL, 6, -.5); face(p, 3.3, 1.9, .62); for (const z of [-3.05, 3.05]) p.body.box(0, .40, z, 1.92, .16, .14, YEL); p.lens.cyl(-.9, 1.14, 2.7, .06, .07, .12, '#e07a12', 10); } },
    // open tractor for baggage carts
    tractor: { name: 'Baggage tractor', top: 8, acc: 3, len: 1.35, half: 1.1, wheels: [[.68, .95], [.68, -.95]], wr: .40, seat: 1.6, make: (p, c) => { p.body.rbox(0, .36, 0, 1.56, .5, 2.9, c); p.body.rbox(0, .84, .98, 1.34, .30, .95, c); p.trim.rbox(0, .52, 1.46, 1.1, .3, .06, DARK); seat(p, 0, .84, -.42); p.trim.rbox(0, .84, -1.1, 1.4, .24, .5, '#33383b'); for (const s of [-1, 1]) for (const z of [-1.3, .52]) p.trim.cyl(s * .70, .84, z, .03, .03, 1.34, DARK, 8); p.body.rbox(0, 2.16, -.4, 1.6, .07, 2.1, WHITE); p.trim.cyl(0, 1.18, .26, .18, .18, .03, DARK, 14, -.75); p.chrome.cyl(0, .95, .34, .02, .02, .28, STEEL, 6, -.5); face(p, 1.47, 1.5, .62); p.lens.cyl(0, 2.23, -.4, .07, .08, .12, '#e07a12', 12); p.chrome.box(0, .42, -1.58, .1, .08, .3, STEEL); } },
    // covered baggage cart
    cart: { name: 'Baggage cart', top: 8, acc: 3, len: 1.3, half: .85, wheels: [[.62, .86], [.62, -.86]], wr: .24, seat: 1, make: (p, c) => { p.trim.box(0, .34, 0, 1.46, .1, 2.5, '#3a3f42'); p.chrome.box(0, .44, 0, 1.50, .05, 2.56, STEEL); for (const z of [-1.24, 1.24]) { p.body.rbox(0, .48, z, 1.5, 1.42, .05, c); } p.body.rbox(0, 1.88, 0, 1.6, .06, 2.62, c); for (const s of [-1, 1]) for (const z of [-1.2, 1.2]) p.chrome.box(s * .72, .48, z, .05, 1.4, .05, STEEL); p.chrome.box(0, .34, 1.58, .08, .06, .66, STEEL); p.lens.rbox(-.6, .5, -1.27, .14, .06, .02, '#8c0f0c'); p.lens.rbox(.6, .5, -1.27, .14, .06, .02, '#8c0f0c'); } },
    // pushback tractor: heavy, low and slab-sided, with a cradle for the nose wheel
    pusher: { name: 'Pushback tug', top: 8, acc: 2, len: 2.9, half: 1.5, wheels: [[1.02, 1.5], [1.02, -1.7]], wr: .52, seat: 1.6, make: (p, c) => { p.body.rbox(0, .32, -.35, 2.5, .72, 4.9, c); p.trim.box(0, .24, -.35, 2.2, .2, 4.6, DARK); for (const s of [-1, 1]) p.body.rbox(s * .92, .30, 2.45, .5, .5, 1.3, c); p.trim.box(0, .16, 2.3, 1.3, .1, 1.3, '#2b2f32'); p.body.rbox(-.62, 1.0, -.2, 1.16, .34, 1.7, c); p.glass.rbox(-.62, 1.32, -.2, 1.1, .56, 1.6, '#0d1214'); p.body.rbox(-.62, 1.86, -.2, 1.2, .07, 1.7, WHITE); for (const x of [-1.16, -.08]) for (const z of [-1, .6]) p.body.box(x, 1.3, z, .06, .58, .06, c); p.trim.rbox(.62, 1.0, -.7, 1.1, .26, 3.2, '#2b2f32'); for (let i = 0; i < 6; i++) p.chrome.box(.62, 1.27, -2 + i * .5, 1, .02, .1, STEEL); face(p, 2.12, 2.4, .72); for (const z of [-2.84]) for (let i = 0; i < 7; i++) p.body.box(-1.08 + i * .36, .42, z, .18, .22, .03, i % 2 ? '#15171a' : YEL); p.lens.cyl(-.62, 1.93, -.2, .07, .09, .13, '#e07a12', 12); } }
  };
  // conveyor on the belt loader: its lower end at the back, its top at the hold sill
  function boom() {
    const p = parts(), L = 8.7; p.body.rbox(0, -.24, 0, 1.02, .2, L, '#e4e3de'); for (const s of [-1, 1]) { p.chrome.box(s * .5, -.06, 0, .07, .14, L, STEEL); p.trim.box(s * .54, .5, 0, .035, .035, L * .84, YEL); for (let i = 0; i < 6; i++) p.trim.box(s * .54, .06, -L * .4 + i * L * .16, .03, .46, .03, YEL); }
    for (const e of [-1, 1]) p.trim.cyl(0, -.12 - .5, e * L / 2, .1, .1, 1, '#1b1d1f', 14, 0, PI / 2);
    const up = new Mesher(), down = new Mesher(), h = L / 2; for (const [m, d] of [[up, 0], [down, L]]) quad(m, [-.42, .01, -h], [.42, .01, -h], [.42, .01, h], [-.42, .01, h], [0, 1, 0], [[0, d], [1, d], [1, L - d], [0, L - d]]);
    const g = group(p); g.up = up.mesh(mats.belt, false); g.down = down.mesh(mats.belt, false); g.add(g.up, g.down); g.L = L; return g;
  }

  // ---------- the jet ----------
  const doors = { value: new T.Vector2(0, 0) }, DOOR = { z: 12.1, y: 3.58, x: 1.92 }, HOLD = { z: 7.5, y: 2.62, x: -1.75 };
  const cut = `if(uDoors.x>.5&&vP.x>0.&&abs(vP.z-12.1)<.44&&vP.y>3.58&&vP.y<5.44)discard;if(uDoors.y>.5&&vP.x<0.&&abs(vP.z-7.5)<.8&&vP.y>2.5&&vP.y<3.68)discard;`;
  const skin = Look.surf({ id: 'jet', pbr: Look.hullPbr(...Look.BODY, cut), ...Look.inHull, tex: Look.tex.plaster, scale: .5, rough: .3, metal: .15, bump: .02, tint: .22, macro: .1, rv: .1, coat: true, uniforms: { uDoors: doors }, head: 'uniform vec2 uDoors;', extra: `
    if(uDoors.x>.5&&vP.x>0.&&abs(vP.z-12.1)<.44&&vP.y>3.58&&vP.y<5.44)discard;if(uDoors.y>.5&&vP.x<0.&&abs(vP.z-7.5)<.8&&vP.y>2.5&&vP.y<3.68)discard;
    vec2 pl=abs(fract(vec2(vP.z/1.25,(vP.y+abs(vP.x))/.9))-.5);float pn=max(smoothstep(.488,.497,pl.x),smoothstep(.488,.497,pl.y)*.6);diffuseColor.rgb*=1.-pn*.2*(1.-smoothstep(25.,90.,length(vViewPosition)));` });
  function decal(draw, w, h, rows) { const [c, g] = Terminal.canvas(w, h); draw(g, w, h); const t = Terminal.asTexture(c), geo = new T.BufferGeometry(), P = [], U = [], I = [], n = rows[0].length; rows.forEach((r, j) => r.forEach((p, i) => { P.push(...p); U.push(i / (n - 1), 1 - j / (rows.length - 1)); })); for (let j = 0; j < rows.length - 1; j++) for (let i = 0; i < n - 1; i++) { const a = j * n + i, b = a + n; I.push(a, b, b + 1, a, b + 1, a + 1); } geo.setAttribute('position', new T.Float32BufferAttribute(P, 3)); geo.setAttribute('uv', new T.Float32BufferAttribute(U, 2)); geo.setIndex(I); geo.computeVertexNormals(); const m = new T.Mesh(geo, new T.MeshStandardMaterial({ map: t, transparent: true, roughness: .35, side: T.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 })); m.receiveShadow = true; return m; }
  const tern = (g, x, y, s) => { g.save(); g.translate(x, y); g.scale(s, s); g.beginPath(); g.moveTo(-1, -.10); g.quadraticCurveTo(-.55, -.62, -.08, -.10); g.quadraticCurveTo(.02, -.20, .12, -.16); g.quadraticCurveTo(.55, -.78, 1, -.72); g.quadraticCurveTo(.62, -.42, .30, .02); g.quadraticCurveTo(.22, .22, -.02, .26); g.lineTo(-.40, .62); g.lineTo(-.30, .34); g.lineTo(-.72, .40); g.quadraticCurveTo(-.36, .20, -.20, .06); g.quadraticCurveTo(-.5, -.22, -1, -.10); g.fill(); g.restore(); };
  function jet(env) {
    const plain = Models.PLANES.albatross, spec = { ...plain, name: 'Tern Air jet', make: (p, c) => { p.bare = true; plain.make(p, c); } }, v = env.vehicle('albatross', -45, 158, 0, '#14545f', 1, skin, spec); v.duty = true; v.name = 'TN 14'; const F = Models.hull(Models.JET), at = (z, a, k = 1) => { const p = F(z, a, 1.004); return [p[0] * k, p[1], p[2]]; };
    for (const s of [1, -1]) { const rows = [...Array(7)].map((_, j) => [...Array(17)].map((_, i) => { const u = i / 16, z = s > 0 ? lerp(9.4, 2.0, u) : lerp(2.0, 9.4, u), a = lerp(.86, .36, j / 6); return at(z, s > 0 ? a : PI - a); })); v.g.add(decal((g, w, h) => { g.fillStyle = '#14545f'; g.font = '900 210px Overpass, Arial, sans-serif'; g.textAlign = 'left'; g.textBaseline = 'middle'; g.fillText('TERN AIR', 12, h * .56); }, 1400, 230, rows));
      const L = [[7.3, -19.2, -15.0], [10.6, -20.7, -17.5]], fin = [...Array(5)].map((_, j) => [...Array(9)].map((_, i) => { const t = j / 4, y = lerp(L[1][0], L[0][0], t), z0 = lerp(L[1][1], L[0][1], t), z1 = lerp(L[1][2], L[0][2], t), u = i / 8, q = (s > 0 ? 1 - u : u) * .72 + .16, th = .62 * lerp(.62, 1, t) * 5 * (.2969 * Math.sqrt(1 - q) - .126 * (1 - q) - .3516 * (1 - q) ** 2 + .2843 * (1 - q) ** 3 - .1015 * (1 - q) ** 4); return [s * (th * .55 + .035), y, lerp(z0 - .5, z1 + .5, q)]; }));
      v.g.add(decal((g, w, h) => { g.fillStyle = '#f3efe4'; if (s < 0) { g.translate(w, 0); g.scale(-1, 1); } g.translate(w, 0); g.scale(-1, 1); tern(g, w * .5, h * .54, w * .44); }, 512, 420, fin)); }
    // just inside the front door: a galley, bright walls and the way into the cabin
    const p = parts(), S = p.body, C = '#dfe0dc'; S.box(.3, 3.50, 12.1, 3.2, .08, 2.0, '#4a4f55'); S.box(.2, 5.62, 12.1, 3, .05, 2.0, C); S.box(.2, 3.58, 13.08, 3, 2.05, .06, C); S.box(-1.25, 3.58, 12.1, .08, 2.05, 2.0, '#c9cccd'); S.box(-.98, 3.58, 11.1, .62, 2.05, .06, C); S.box(1.1, 3.58, 11.1, 1.2, 2.05, .06, C); S.box(-.08, 5.36, 11.1, 1.2, .27, .06, C); p.trim.box(-.08, 3.58, 10.2, 1.18, 1.8, .05, '#1c2a33'); S.box(-.7, 3.56, 10.6, .05, 2, 1, '#bfc3c4'); S.box(.54, 3.56, 10.6, .05, 2, 1, '#bfc3c4');
    for (let i = 0; i < 4; i++) p.chrome.rbox(-1.1, 4.42, 11.55 + i * .38, .22, .42, .35, STEEL); p.chrome.box(-1.05, 4.34, 12.1, .42, .04, 1.9, STEEL); p.trim.box(-1.08, 3.62, 12.1, .3, .7, 1.8, '#39424a'); p.glow.box(.2, 5.59, 12.1, 1.6, .02, .16, '#fff3df'); p.trim.box(1.6, 3.581, 12.1, .9, .004, .84, '#7a7f82');
    const H0 = '#24282b'; for (const [x, y, z, w, h, d] of [[-.35, 2.44, 7.5, 2.6, .05, 1.9], [-.35, 3.72, 7.5, 3, .05, 1.9], [-.2, 2.46, 6.6, 2.9, 1.28, .05], [-.2, 2.46, 8.4, 2.9, 1.28, .05], [.55, 2.46, 7.5, .05, 1.28, 1.9]]) p.trim.box(x, y, z, w, h, d, H0); p.glow.box(-.5, 3.69, 7.5, .5, .02, .1, '#dfe8ee');
    const inside = group(p, mats.solid); v.g.add(inside);
    // the door swings out and slides forward; the hold door folds up
    const panel = (z0, z1, a0, a1, col) => { const m = new Mesher(), q = (g, c) => m.skin((i, j) => F(lerp(z0, z1, i / 4), lerp(a0, a1, j / 8), g), 4, 8, c, { ref: g > 1 ? [0, 4.2, (z0 + z1) / 2] : [Math.cos((a0 + a1) / 2) * 9, 4.2, (z0 + z1) / 2] }); q(1.004, col); q(.955, '#c9cccd'); return m; };
    const ang = y => Math.asin((y - 4.21) / 2.02), cab = new T.Group(); cab.add(panel(11.67, 12.53, ang(3.58), ang(5.44), Models.WHITE).mesh(mats.hull)); { const m = new Mesher(); m.rbox(2.02, 4.35, 12.1, .06, .1, .34, STEEL); m.rbox(1.86, 5.0, 12.1, .03, .28, .2, '#0d1214'); cab.add(m.mesh(mats.satin)); } v.g.add(cab);
    const hold = new T.Group(), hy = 3.68, ha = PI - Math.asin((hy - 4.3) / 2.15), hx = Math.cos(ha) * 2.15; { const m = panel(6.72, 8.28, PI - Math.asin((2.52 - 4.3) / 2.15), ha, '#8c9498').mesh(mats.hull); m.position.set(-hx, -hy, 0); hold.add(m); hold.position.set(hx, hy, 0); } v.g.add(hold);
    const lamp = []; for (const [y, z] of [[6.52, -1], [2.08, .5]]) { const m = new T.Mesh(new T.SphereGeometry(.09, 10, 8), new T.MeshBasicMaterial({ color: new T.Color(6, .35, .2) })); m.position.set(0, y, z); m.visible = false; v.g.add(m); lamp.push(m); }
    const taxi = new T.Mesh(new T.SphereGeometry(.13, 10, 8), new T.MeshBasicMaterial({ color: new T.Color(5, 4.8, 4.2) })); taxi.position.set(0, 1.5, 12.35); taxi.visible = false; v.g.add(taxi);
    const legs = [[0, 2.8, 12, [[[0, 0, 0], [0, -2.38, 0], .1]], q => q.position.z > 5], [2.72, 3.4, -2, [[[0, 0, 0], [0, -2.8, 0], .13], [[0, -1.8, 0], [-1.12, -.4, 0], .07]], q => q.position.z < 5 && q.position.x > 0], [-2.72, 3.4, -2, [[[0, 0, 0], [0, -2.8, 0], .13], [[0, -1.8, 0], [1.12, -.4, 0], .07]], q => q.position.z < 5 && q.position.x < 0]].map(([x, y, z, rods, mine]) => { const g = new T.Group(), p = parts(); for (const [a, b, r] of rods) Models.strut(p.chrome, a, b, r, STEEL); g.add(group(p)); g.position.set(x, y, z); for (const w of v.wheels) if (mine(w.h)) { w.h.position.sub(g.position); g.add(w.h); } v.g.add(g); return g; });
    const swirl = (() => { const [c, g] = Terminal.canvas(256, 256); g.translate(128, 128); g.fillStyle = '#14171a'; g.beginPath(); g.arc(0, 0, 127, 0, 7); g.fill(); for (let i = 0; i < 24; i++) { g.rotate(PI / 12); const q = g.createLinearGradient(0, 0, 0, 34); q.addColorStop(0, '#5f666b'); q.addColorStop(1, '#1b1f22'); g.fillStyle = q; g.beginPath(); g.moveTo(20, 0); g.quadraticCurveTo(70, 6, 126, 30); g.lineTo(126, 2); g.quadraticCurveTo(70, -8, 20, -6); g.fill(); } g.fillStyle = '#8a9196'; g.beginPath(); g.arc(0, 0, 30, 0, 7); g.fill(); g.strokeStyle = '#f2f0ea'; g.lineWidth = 6; g.beginPath(); g.arc(4, 0, 14, 0, 4.2); g.stroke(); return Terminal.asTexture(c); })(), fans = [-1, 1].map(s => { const m = new T.Mesh(new T.CircleGeometry(.89, 32), new T.MeshStandardMaterial({ map: swirl, roughness: .45, metalness: .4 })); m.position.set(s * 6, 2.28, 3.03); m.visible = false; v.g.add(m); return m; });
    Object.assign(v, { s: 0, sp: 0, door: 0, bay: 0, beacon: false, engines: 0, clear: true, inside,
      // how far each door is open, 0 to 1
      doors(cabin, bay) { v.door = cabin; v.bay = bay; const out = smooth(0, .4, cabin), run = smooth(.3, 1, cabin); cab.position.set(out * .20, 0, run * 1.02); hold.rotation.z = -bay * 2.0; doors.value.set(cabin > .02 ? 1 : 0, bay > .02 ? 1 : 0); inside.visible = cabin > .02 || bay > .02; },
      put([x, z, yaw, steer = 0], y = .06) { v.pos.set(x, y, z); v.yaw = yaw; v.steer = steer; }, gear(k) { legs.forEach((g, i) => { g.visible = k < .98; if (i) g.rotation.z = (i > 1 ? -1 : 1) * -k * 1.5; else g.rotation.x = -k * 1.6; }); }, fans(d) { fans.forEach(m => { m.visible = v.engines > .01; m.rotation.z -= v.engines * 26 * d; }); }, flash(t) { const on = v.beacon && t % 1.1 < .13; for (const m of lamp) m.visible = on; taxi.visible = v.beacon && v.engines > .3; } });
    v.doors(0, 0); return v;
  }

  // ---------- boarding bridge ----------
  // painted like everything else out here, but the weather only reaches the faces that look away from the passage
  // (from LEVEL 2 on; below that the bridges wear the same paint as before)
  const lining = () => { const { mapU, norU, ...o } = mats.solid.userData.o; return Look.surf({ ...o, id: 'bridge', pbr: { ...o.pbr, rust: .35, wear: .4, inner: 'dot(vN3,vP-(abs(vP.x)>20.?vec3(30.*sign(vP.x),6.2,195.2):vec3(0.,1.2,0.)))' } }); };
  // A fixed rotunda, a tunnel that swings and telescopes, and a cab that always faces the aircraft.
  function bridge(scene, { x, z, yaw, L, drop, mouth, live, link }) {
    const w0 = 2.5, w1 = 2.86, pitch = Math.atan2(drop, L), arm = new T.Group(), slide = new T.Group(), cab = new T.Group(), legs = new T.Group(), fixed = parts(), R = 2.15, Y = 5, shell = bridge.shell ||= lining(), painted = [], coat = g => { g.traverse(o => { if (o.material === mats.solid) painted.push(o); }); return g; };
    // one length of tunnel: floor, roof, solid lower walls and glass above
    const tube = (p, a, b, w, h) => { const c = (a + b) / 2, l = b - a; p.body.box(0, -.16, c, w, .16, l, '#d6d5cf'); p.trim.box(0, 0, c, w - .2, .012, l, '#3b4650'); p.body.box(0, h, c, w + .06, .14, l, WHITE); p.glow.box(0, h - .02, c, .16, .02, l - 1, '#fff3df'); for (const s of [-1, 1]) { const X = s * w / 2; p.body.box(X, 0, c, .07, .86, l, WHITE); p.body.box(X, h - .32, c, .07, .32, l, WHITE); p.pane.box(X, .86, c, .025, h - 1.18, l, '#dcebee'); for (let q = a; q <= b + .01; q += l / Math.round(l / 1.6)) p.chrome.box(X, .8, q, .09, h - 1.1, .07, '#b9bec0'); p.chrome.box(s * (w / 2 - .08), .96, c, .04, .04, l, STEEL); p.trim.box(X + s * .05, -.34, c, .1, .2, l, '#6d7478'); } };
    const inner = parts(); tube(inner, 1.5, 15.5, w0, 2.42); arm.add(coat(group(inner, mats.solid))); const outer = parts(); tube(outer, L - 16, L - 1.6, w1, 2.66); slide.add(coat(group(outer, mats.solid)));
    // cab: round, with a control desk, a weather hood and a service stair
    { const p = parts(), r = 1.95, wallOf = (a0, a1) => { const n = Math.max(2, Math.round((a1 - a0) / .26)); p.body.skin((i, j) => { const a = lerp(a0, a1, j / n); return [Math.sin(a) * r, -.2 + i * 1.1, Math.cos(a) * r]; }, 1, n, WHITE); p.body.skin((i, j) => { const a = lerp(a0, a1, j / n); return [Math.sin(a) * (r - .05), i * .9, Math.cos(a) * (r - .05)]; }, 1, n, WHITE, { ref: [Math.sin((a0 + a1) / 2) * 9, 0, Math.cos((a0 + a1) / 2) * 9] }); p.pane.skin((i, j) => { const a = lerp(a0, a1, j / n); return [Math.sin(a) * r, .9 + i * 1.5, Math.cos(a) * r]; }, 1, n, '#dcebee'); for (let j = 0; j <= n; j += 2) { const a = lerp(a0, a1, j / n); p.chrome.box(Math.sin(a) * r, .8, Math.cos(a) * r, .06, 1.7, .06, '#b9bec0', a); } };
      p.body.cyl(0, -.2, 0, r, r, .19, '#d6d5cf', 18); p.trim.cyl(0, -.005, 0, r - .06, r - .06, .015, '#3b4650', 18); p.body.cyl(0, 2.42, 0, r + .1, r + .1, .2, WHITE, 18); p.glow.box(0, 2.38, 0, 1, .03, .16, '#fff3df');
      wallOf(.95, 2.0); wallOf(-2.0, -.95); // cab's own +z is the mouth
      // hood reaching to the fuselage
      p.body.box(0, -.18, 2.25, 2.7, .17, 1.5, '#d6d5cf'); p.trim.box(0, -.01, 2.25, 2.5, .015, 1.5, '#2b2f32'); for (const s of [-1, 1]) for (let i = 0; i < 6; i++) p.trim.box(s * (1.36 + (i % 2) * .07), -.15, 1.62 + i * .23, .1, 2.6, .24, '#23272a'); for (let i = 0; i < 6; i++) p.trim.box(0, 2.42 + (i % 2) * .06, 1.62 + i * .23, 2.8, .12, .24, '#23272a'); p.trim.box(0, -.12, 3.0, 2.5, .1, .08, YEL);
      p.trim.rbox(-1.25, .75, .75, .5, .34, .4, '#2b2f32'); p.lens.rbox(-1.25, 1.09, .72, .4, .02, .3, '#3f9a8c');
      cab.add(coat(group(p, mats.solid))); }
    { const p = parts(); for (const s of [-1, 1]) { p.chrome.box(s * 1.75, -3.75, 0, .34, 6.2, .34, STEEL); p.trim.cyl(s * .55, -4.02 + .42 - .2, 0, .42, .42, .4, '#141516', 16, 0, PI / 2); } p.body.box(0, -3.55, 0, 3.8, .34, .5, YEL); p.body.box(0, 2.72, 0, 3.8, .22, .4, WHITE); for (let i = 0; i < 9; i++) p.body.box(-1.7 + i * .42, -3.54, .26, .2, .32, .02, i % 2 ? '#15171a' : YEL);
      const st = 11, X = 2.55; for (let i = 0; i < st; i++) p.chrome.box(X + .0, -.36 - i * .33, 1.4 - i * .31, .8, .04, .28, STEEL); for (const s of [-.42, .42]) for (const h of [0, .95]) p.chrome.box(X + s, -2.05 + h, -.15, .04, .05, 5.1, STEEL, 0, -Math.atan2(.33, .31)); p.chrome.box(2.1, -.2, 1.75, 1.7, .05, .8, STEEL); legs.add(group(p, mats.solid)); }
    slide.add(cab, legs); cab.position.z = L; legs.position.z = L - 5.2; arm.add(slide); arm.position.set(x, Y, z); arm.rotation.order = 'YXZ'; scene.add(arm);
    // rotunda and the link back to the gate
    { const p = fixed, wall = (a0, a1) => { const n = Math.max(1, Math.round((a1 - a0) / .3)); for (let j = 0; j < n; j++) { const a = lerp(a0, a1, (j + .5) / n), l = 2 * R * Math.tan((a1 - a0) / n / 2), px = x + Math.sin(a) * R, pz = z + Math.cos(a) * R; p.body.box(px, Y, pz, l, .86, .07, WHITE, a); p.pane.box(px, Y + .86, pz, l, 1.4, .025, '#dcebee', a); p.body.box(px, Y + 2.2, pz, l, .3, .07, WHITE, a); p.chrome.box(px + Math.cos(a) * l / 2, Y + .8, pz - Math.sin(a) * l / 2, .07, 1.5, .07, '#b9bec0', a); solid(px, pz, l, .16, Y - .3, Y + 2.6, a); } };
      p.body.cyl(x, Y - .2, z, R + .05, R + .05, .2, '#d6d5cf', 18); p.trim.cyl(x, Y - .01, z, R - .04, R - .04, .015, '#3b4650', 18); p.body.cyl(x, Y + 2.46, z, R + .15, R + .15, .24, WHITE, 18); p.glow.cyl(x, Y + 2.42, z, .5, .5, .03, '#fff3df', 14); p.chrome.cyl(x, 0, z, .52, .62, Y - .2, '#a9aeb0', 16); p.body.cyl(x, 0, z, 1.1, 1.2, .3, YEL, 16);
      const open = Math.asin(1.34 / R) + .02, gap = live ? .10 : .02, a = wrap(yaw); // leave the tunnel and the link open
      const span = [[open, wrapUp(a - open - gap, open)], [wrapUp(a + open + gap, open), 2 * PI - open]]; for (const [s, e] of span) if (e - s > .1) wall(s, e);
      const z1 = z + R - .15, lz = (z1 + link) / 2, ll = link - z1; p.body.box(x, Y - .2, lz, 2.8, .2, ll, '#d6d5cf'); p.trim.box(x, Y - .003, lz, 2.6, .01, ll, '#3b4650'); p.body.box(x, Y + 2.46, lz, 2.9, .2, ll, WHITE); p.glow.box(x, Y + 2.43, lz, .16, .02, ll - .6, '#fff3df'); for (const s of [-1, 1]) { const X = x + s * 1.36; p.body.box(X, Y, lz, .07, .86, ll, WHITE); p.pane.box(X, Y + .86, lz, .025, 1.4, ll, '#dcebee'); p.body.box(X, Y + 2.2, lz, .07, .3, ll, WHITE); for (const q of [z1, lz, link - .05]) p.chrome.box(X, Y + .8, q, .09, 1.5, .07, '#b9bec0'); solid(X, lz, .16, ll, Y - .3, Y + 2.6); }
      solid(x, lz, 2.8, ll + .4, Y - .5, Y); solid(x, z, 4.1, 4.1, Y - .5, Y); solid(x, z, 1.2, 1.2, 0, Y - .5); scene.add(coat(group(fixed, mats.solid))); }
    Level.watch(n => { for (const o of painted) o.material = n >= 2 ? shell : mats.solid; });
    const box = () => solid(x, z, .1, .1, -100, -99), hit = { floor: box(), left: box(), right: box(), cab: box(), back: box(), sideA: box(), sideB: box(), gate: box() }, B = { x, z, e: 1, open: false, pos: new T.Vector3(), was: new T.Vector3(), moved: new T.Vector3() };
    // e: 0 at the aircraft, 1 drawn back
    B.set = e => { B.e = e; const h = yaw + (live ? .10 * smooth(0, .55, e) * live : 0), pull = 6.2 * smooth(.15, 1, e), l = L - pull; arm.rotation.set(pitch, h, 0); slide.position.z = -pull; cab.rotation.set(-pitch * Math.cos(mouth - h), mouth - h, 0); legs.rotation.x = -pitch;
      const sx = Math.sin(h), cz = Math.cos(h), cx = x + sx * l, cy = Y - drop * l / L, zz = z + cz * l; B.was.copy(B.pos); B.pos.set(cx, cy, zz); B.moved.subVectors(B.pos, B.was);
      const mx = x + sx * l / 2, mz = z + cz * l / 2, rise = -drop * l / L, side = (w0 / 2 - .02), ux = Math.cos(h), uz = -Math.sin(h);
      shift(hit.floor, mx, mz, w0, l, Y - .5, Y, h, rise); for (const [b, s] of [[hit.left, 1], [hit.right, -1]]) { const a = 1.9, m = (a + l - 1.4) / 2, ln = l - 1.4 - a; shift(b, x + sx * m + ux * side * s, z + cz * m + uz * side * s, .14, ln, Y - .4 + rise * a / l, Y + 2.5, h, rise * ln / l); }
      const fx = Math.sin(mouth), fz = Math.cos(mouth); shift(hit.cab, cx + fx * .7, zz + fz * .7, 3.0, 5.2, cy - .4, cy, mouth); const px = Math.cos(mouth), pz = -Math.sin(mouth); for (const [b, s] of [[hit.sideA, 1], [hit.sideB, -1]]) shift(b, cx + fx * 2.1 + px * 1.36 * s, zz + fz * 2.1 + pz * 1.36 * s, .16, 2.0, cy - .3, cy + 2.6, mouth);
      const bk = wrap(h - mouth) > 0 ? 1 : -1; shift(hit.back, cx - fx * 1.75, zz - fz * 1.75, 3.4, .16, cy - .3, cy + 2.6, mouth); B.bar(); };
    B.bar = () => { const { x: cx, y: cy, z: zz } = B.pos, fx = Math.sin(mouth), fz = Math.cos(mouth); B.open ? shift(hit.gate, cx, zz, .1, .1, -100, -99) : shift(hit.gate, cx + fx * 2.9, zz + fz * 2.9, 2.8, .16, cy - .2, cy + 2.6, mouth); };
    // is a point somewhere past the rotunda?
    B.holds = p => p.y > 3 && p.y < 6 && hyp(p.x - B.pos.x, p.z - B.pos.z) < 5.5; B.within = p => { const h = arm.rotation.y, dx = p.x - x, dz = p.z - z, f = dx * Math.sin(h) + dz * Math.cos(h), s = dx * Math.cos(h) - dz * Math.sin(h); return p.y > 3 && p.y < 7.5 && f > -5 && f < L + 1 && Math.abs(s) < 4; };
    B.set(1); return B;
  }
  const wrapUp = (a, from) => { while (a < from) a += 2 * PI; while (a >= from + 2 * PI) a -= 2 * PI; return a; };

  // ---------- put it all on the apron ----------
  function make(env) {
    const { scene, vehicle } = env, duty = (kind, line, s, paint, back) => { const v = vehicle(kind, 0, 0, 0, paint, 1, null, HARD[kind]); Object.assign(v, { duty: true, s, sp: 0, line, back: !!back }); follow(v, line, s, back); return v; };
    const J = jet(env), loader = duty('loader', LINES.loader, 0, '#d9d6cd'), tractor = duty('tractor', LINES.bags, 70, '#b9412c'), carts = [0, 1, 2].map(i => duty('cart', LINES.bags, 70 - 2.95 - i * 3.12, '#1f5a63')), pusher = duty('pusher', LINES.hook, 0, '#d9a01c');
    const fuel = vehicle('tanker', 0, 0, 0, '#e3e2dc'); Object.assign(fuel, { duty: true, s: 0, sp: 0, line: LINES.fuel }); follow(fuel, LINES.fuel, 0);
    const b = boom(); loader.g.add(b); loader.boom = b; loader.lift = k => { const tail = [.92, -4.15], head = [lerp(1.35, 2.66, k), 4.33], a = Math.atan2(head[0] - tail[0], head[1] - tail[1]); b.rotation.x = -a; b.position.set(.28, (tail[0] + head[0]) / 2, (tail[1] + head[1]) / 2); loader.k = k; loader.slope = a; }; loader.lift(0); loader.way = up => { b.up.visible = up; b.down.visible = !up; }; loader.way(false);
    const dx = -42.9 + 2.95, one = bridge(scene, { x: -30, z: 195.2, yaw: Math.atan2(dx + 30, 170.1 - 195.2), L: hyp(dx + 30, 170.1 - 195.2), drop: 5 - 3.62, mouth: -PI / 2, live: 1, link: 200.3 }), two = bridge(scene, { x: 30, z: 195.2, yaw: PI, L: 24.4, drop: 1.0, mouth: PI, live: 0, link: 200.3 });
    // ground power unit, chocks and cones
    const p = parts(); p.body.rbox(-40.4, .35, 173.4, 1.5, .95, 2.4, '#e4e3de'); p.trim.box(-40.4, .3, 173.4, 1.3, .1, 2.2, DARK); for (const s of [-.7, .7]) for (const q of [-.8, .8]) p.trim.cyl(-40.4 + s, .05, 173.4 + q, .26, .26, .16, DARK, 14, 0, PI / 2); p.trim.rbox(-40.4, .6, 174.62, 1.1, .5, .04, '#33383b'); solid(-40.4, 173.4, 1.6, 2.5, 0, 1.4); scene.add(group(p));
    const cone = new Mesher().cyl(0, .02, 0, .035, .17, .62, '#d9531e', 14).cyl(0, 0, 0, .24, .24, .03, '#d9531e', 4).cyl(0, .30, 0, .088, .115, .13, '#e9e7e0', 14), cones = new T.InstancedMesh(cone.mesh(mats.rubber).geometry, mats.rubber, 8); [[-63.6, 149.5], [-26.4, 149.5], [-51.2, 164.2], [-38.8, 164.2], [-45, 134.8], [-52.2, 136.6], [-37.8, 136.6], [-48.6, 173]].forEach(([x, z], i) => cones.setMatrixAt(i, new T.Matrix4().makeTranslation(x, .07, z))); cones.castShadow = cones.receiveShadow = true; cones.frustumCulled = false; scene.add(cones);
    const wedge = new Mesher(); for (const s of [-1, 1]) { wedge.box(-45, .06, 170 + s * .52, .9, .16, .2, '#d8b13c'); for (const q of [-1, 1]) for (const e of [-1, 1]) if (s > 0 || true) wedge.box(-45 + q * 2.72, .06, 156 + e * .74, .95, .2, .22, '#d8b13c'); } const chocks = wedge.mesh(mats.rubber); scene.add(chocks);
    // fuel hose from the truck to the wing, and the ground power cable to the nose
    const line = (a, b, sag, r, col) => { const m = new Mesher(), n = 16; m.skin((i, j) => { const t = i / n, q = j / 6 * 2 * PI; return [lerp(a[0], b[0], t) + Math.cos(q) * r, Math.max(.09, lerp(a[1], b[1], t) - Math.sin(PI * t) * sag), lerp(a[2], b[2], t) + Math.sin(q) * r]; }, n, 6, col, { wrap: true }); const o = m.mesh(mats.rubber); scene.add(o); return o; };
    const hose = line([-56.4, .95, 147.7], [-53.6, 3.5, 152.6], 1.5, .035, '#22262a'), cable = line([-40.6, .9, 172.2], [-44.6, 2.3, 171.2], .9, .025, '#1b1d1f'); hose.visible = cable.visible = false; if (0) Models.strut;
    return { jet: J, loader, tractor, carts, pusher, fuel, bridge: one, spare: two, cones, chocks, hose, cable, lines: LINES, follow };
  }
  // set a vehicle on its line
  function follow(v, line, s, back) { const L = line.len, [x, z, h] = line.at(((s % L) + L) % L || (s >= L ? L : 0)); v.pos.set(x, W.floor(x, z, 1), z); v.yaw = back ? h + PI : h; }
  return { make, track, towed, LINES, PUSH, DOOR, HOLD, HARD, follow, wrap, NOSE, tern };
})();
