
/* =====================================================================
   NA PLAŽI: resnična terasa sredi Krvavca (obris in šank z lidarja)
   Raste s stopnjami, polni se z gosti, ob njej igra glasba.
   ===================================================================== */
const PLZ = { x: -475, z: -982, rot: -0.328, L: 40, W: 13.5 };
const CLINIC = { hut: [28, -46], pad: [32, -62], door: [41, -45] };
const plzAt = (lx, lz) => { const c = Math.cos(PLZ.rot), s = Math.sin(PLZ.rot); return [PLZ.x + lx * c + lz * s, PLZ.z - lx * s + lz * c]; };
const plzK = (x, z) => { const c = Math.cos(PLZ.rot), s = Math.sin(PLZ.rot), dx = x - PLZ.x, dz = z - PLZ.z; return Math.hypot((dx * c - dz * s) / PLZ.W, (dx * s + dz * c) / PLZ.L); };

function signTex(text, bg, fg, w = 512, h = 128, font = 84) {
  const c = makeCanvas(w, h), g = c.getContext("2d");
  if (bg) { g.fillStyle = bg; g.fillRect(0, 0, w, h); }
  g.fillStyle = fg; g.textAlign = "center"; g.textBaseline = "middle";
  let f = font; do { g.font = `700 ${f}px "Barlow Condensed", "Arial Narrow", sans-serif`; f -= 4; } while (g.measureText(text).width > w - 40 && f > 20);
  g.fillText(text, w / 2, h / 2 + 4);
  return canvasTexture(c, true, false);
}

Object.assign(World3D.prototype, {
  /** level 1 šank · 2 hrana in pijača · 3 DJ oder · 4 velika sezona */
  setPlaza(level) {
    if (!this.d || !this.d.core || !this.d.map || (this.plaza && this.plaza.level === level)) return;
    this._killPlaza();
    const C = this.d.core, Y = (x, z) => coreSmooth(C, x, z), G = new THREE.Group(), parts = [], glow = [], rng = mulberry32(90 + level);
    const pl = this.plaza = { level, group: G, own: [], obs: [], spots: [], lights: [], y: Y(PLZ.x, PLZ.z) };
    const m2 = new THREE.Matrix4(), hot = this.renderer && this.renderer.shadowMap.enabled;
    const put = (list, lx, lz, ry = 0, dy = 0, to = parts) => { const [x, z] = plzAt(lx, lz), g = mergeGeos(list); m2.makeRotationY(PLZ.rot + ry).setPosition(x, Y(x, z) + dy, z); g.applyMatrix4(m2); to.push(g); return [x, Y(x, z) + dy, z]; };
    const sign = (text, bg, fg, w, h, lx, ly, lz, ry) => {
      const t = signTex(text, bg, fg, 512, Math.round(512 * h / w)), mat = new THREE.MeshStandardMaterial({ map: t, roughness: 0.6, emissive: 0xffffff, emissiveMap: t, emissiveIntensity: 0.12 });
      const [x, z] = plzAt(lx, lz), m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat); m.position.set(x, Y(x, z) + ly, z); m.rotation.y = PLZ.rot + ry; G.add(m); pl.own.push(t, mat, m.geometry); pl.lights.push(mat); return m;
    };
    const fakes = [], spot = (pl.spot = { barrel: [], table: [], fire: [] }), real = (k, lx, lz, ry, sx, sy, sz, dy = 0) => { const [x, z] = plzAt(lx, lz); spot[k].push(new THREE.Matrix4().makeRotationY(PLZ.rot + ry).multiply(new THREE.Matrix4().makeScale(sx, sy, sz)).setPosition(x, Y(x, z) + dy, z)); };
    const stand = (lx, lz, r = 1) => pl.spots.push([lx, lz, r]);
    const obs = (lx, lz, r) => { const [x, z] = plzAt(lx, lz); pl.obs.push({ x, z, r }); };
    const WOOD = 0x8a5a34, WOOD2 = 0xb98a55, SNOW = 0xf4f7fb, DARK = 0x2a2320;

    // osrednji šank: prava lega in velikost
    const bar = [P(Box(6.6, 1.1, 4.6), WOOD, 0, 0.55, 0), P(Box(7.4, 0.12, 5.4), WOOD2, 0, 1.16, 0), P(Box(5.4, 0.9, 3.4), DARK, 0, 1.3, 0), P(Box(1.5, 1.7, 0.6), 0x4a3426, 0, 1.9, 0), P(Box(9, 0.28, 7), 0x5b3d26, 0, 3.35, 0), P(Box(8.8, 0.32, 6.8), SNOW, 0, 3.62, 0)];
    for (const a of [-3.6, 3.6]) for (const b of [-2.6, 2.6]) bar.push(P(Box(0.24, 3.3, 0.24), WOOD, a, 1.65, b));
    for (let i = 0; i < 14; i++) bar.push(P(Cyl(0.05, 0.06, 0.32, 6), [0x2f7d4f, 0xc9803a, 0xd9e6ee, 0x8f2430][i % 4], -0.62 + (i % 7) * 0.2, 2.9 - (i > 6 ? 0.62 : 0), i > 6 ? 0.34 : -0.34));
    for (let i = 0; i < 12; i++) { const a = (i / 12) * 6.283, X = clamp(Math.cos(a) * 7, -4.4, 4.4), Z = clamp(Math.sin(a) * 6, -3.4, 3.4); bar.push(P(Cyl(0.2, 0.2, 0.08, 10), WOOD2, X, 0.78, Z), P(Cyl(0.04, 0.04, 0.78, 5), 0x50565e, X, 0.39, Z)); }
    put(bar, 0, -18); obs(0, -18, 4);
    for (const [dx, dz, ry] of [[0, 3.52, 0], [0, -3.52, Math.PI], [4.52, 0, Math.PI / 2], [-4.52, 0, -Math.PI / 2]]) sign("NA PLAŽI", "#f2b01e", "#3a2413", dx ? 5.6 : 6.4, 1.05, dx, 4.0, -18 + dz, ry);
    for (let i = 0; i < 26; i++) { const a = rng() * 6.283, r = 5.2 + rng() * 2.6; stand(Math.cos(a) * r, -18 + Math.sin(a) * r * 0.85, 1); }

    // ograja po pravem obrisu, z dvema vhodoma
    const fence = [], n = 64;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * 6.283, b = ((i + 1) / n) * 6.283, q = (t) => { const c = Math.cos(t), s = Math.sin(t), e = 0.62; return [Math.sign(c) * Math.pow(Math.abs(c), e) * PLZ.W, Math.sign(s) * Math.pow(Math.abs(s), e) * PLZ.L]; };
      const A = q(a), B = q(b); if ((i % 32 > 2 && i % 32 < 7 && i < 32) || i > n - 4 || (i > 40 && i < 44)) continue;
      const [ax, az] = plzAt(...A), [bx, bz] = plzAt(...B), l = Math.hypot(bx - ax, bz - az), ya = Y(ax, az), yb = Y(bx, bz), yaw = Math.atan2(bx - ax, bz - az), pit = -Math.atan2(yb - ya, l);
      fence.push(P(Box(0.16, 1.25, 0.16), WOOD, ax, ya + 0.6, az));
      for (const h of [0.55, 1.05]) fence.push(P(Box(0.07, 0.16, l), WOOD2, (ax + bx) / 2, (ya + yb) / 2 + h, (az + bz) / 2, pit, yaw, 0));
    }
    parts.push(mergeGeos(fence));

    // sodi, mize, ležalniki (plaža!)
    const barrel = () => [PM(15, shell([[0, 0.72, 0.72], [0.2, 0.84, 0.84], [0.52, 0.9, 0.9], [0.84, 0.84, 0.84], [1.05, 0.74, 0.74]], 0x8a5a38, 15, { n: 18, e: 1 })), ...[0.16, 0.36, 0.7, 0.9].map((y) => PM(8, P(Cyl(0.44 - Math.abs(y - 0.52) * 0.09, 0.44 - Math.abs(y - 0.52) * 0.09, 0.05, 18), 0x4a4f56, 0, y, 0)))], barrelTop = () => [P(Cyl(0.62, 0.62, 0.07, 14), WOOD2, 0, 1.08, 0), P(Cyl(0.05, 0.05, 0.16, 6), 0xf2c14a, 0.2, 1.2, 0.1), P(Cyl(0.05, 0.05, 0.16, 6), 0xb02a37, -0.2, 1.2, -0.05)];
    const picnic = () => [P(Box(2.2, 0.08, 0.8), WOOD2, 0, 0.8, 0), P(Box(2.2, 0.07, 0.32), WOOD2, 0, 0.46, 0.78), P(Box(2.2, 0.07, 0.32), WOOD2, 0, 0.46, -0.78), P(Box(0.1, 0.8, 1.7), WOOD, 0.8, 0.4, 0), P(Box(0.1, 0.8, 1.7), WOOD, -0.8, 0.4, 0)], cups = () => [P(Cyl(0.06, 0.05, 0.18, 6), 0xf2c14a, 0.4, 0.92, 0.1), P(Cyl(0.06, 0.05, 0.18, 6), 0xf2c14a, -0.5, 0.92, -0.1), P(Cyl(0.16, 0.16, 0.04, 10), 0xffffff, 0, 0.86, 0.12)];
    const lounger = (c) => {      // leseni okvir in napeto platno
      const F = new Flesh(1), L2 = [[0.72, 0.42], [0.45, 0.33], [0.1, 0.27], [-0.2, 0.3], [-0.42, 0.44], [-0.62, 0.72], [-0.84, 1.08]], P2 = [], N2 = []; for (const s of [1, -1]) L2.forEach(([z, y], i) => { const a = L2[Math.max(0, i - 1)], b = L2[Math.min(L2.length - 1, i + 1)], dz = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dz, dy); for (const x of s > 0 ? [-0.29, -0.06, 0.06, 0.29] : [0.29, 0.06, -0.06, -0.29]) { P2.push([x, y - (0.29 - Math.abs(x)) * 0.06, z]); N2.push([0, (-dz / l) * s, (dy / l) * s]); } });
      F.grid(P2.slice(0, 28), N2.slice(0, 28), 7, 3, c); F.grid(P2.slice(28), N2.slice(28), 7, 3, c); const g = [PM(13, F.geo())];
      for (const s of [-1, 1]) g.push(PM(7, P(Box(0.05, 0.06, 1.5), WOOD2, s * 0.33, 0.33, 0.02, 0.18)), PM(7, P(Box(0.05, 0.06, 1.32), WOOD2, s * 0.33, 0.62, -0.42, 1.02)), PM(7, P(Box(0.05, 0.5, 0.05), WOOD2, s * 0.33, 0.2, 0.55, -0.2)), PM(7, P(Box(0.09, 0.03, 0.7), WOOD2, s * 0.35, 0.56, 0.0))); g.push(PM(7, P(Box(0.7, 0.05, 0.05), WOOD2, 0, 0.42, 0.72)), PM(7, P(Box(0.7, 0.05, 0.05), WOOD2, 0, 1.1, -0.85))); return g; };
    const parasol = (c) => {      // osem krpic platna, napetih med rebri, z volančkom
      const canopy = (R0, y0, h, hex, mt, drop) => { const F = new Flesh(1), n = 32, rows = [0.02, 0.3, 0.6, 0.85, 1]; for (const sd of [1, -1]) { const P2 = [], N2 = []; [...rows, ...(drop ? [1.001, 1.002] : [])].forEach((q, i) => { for (let j = 0; j <= n; j++) { const a = (j / n) * 6.2832 * sd, f = Math.abs(Math.cos(a * 4)), rr = R0 * Math.min(q, 1) * (1 - 0.07 * (1 - f) * q), y = y0 + h * (1 - Math.pow(Math.min(q, 1), 1.25)) - (1 - f) * 0.06 * q - (i === rows.length ? 0.1 : i > rows.length ? 0.19 + 0.02 * Math.sin(a * 16) : 0); P2.push([Math.cos(a) * rr, y, Math.sin(a) * rr]); const v = i >= rows.length; N2.push([Math.cos(a) * (v ? 1 : 0.42) * sd, (v ? 0 : 0.9) * sd, Math.sin(a) * (v ? 1 : 0.42) * sd]); } }); F.grid(P2, N2, P2.length / (n + 1), n, hex); } return PM(mt, F.geo()); };
      const g = [PM(7, P(Cyl(0.035, 0.04, 3.1, 10), WOOD2, 0, 1.55, 0)), PM(12, P(Cyl(0.36, 0.42, 0.14, 16), 0x9a9c98, 0, 0.07, 0)), canopy(1.95, 2.4, 0.72, c, 13, true), canopy(1.35, 2.72, 0.46, SNOW, 4, false), P(Sph(0.06, 8, 6), WOOD2, 0, 3.16, 0)];
      for (let i = 0; i < 8; i++) { const a = i * 0.7854; g.push(pipe([[Math.cos(a) * 0.06, 2.35, Math.sin(a) * 0.06], [Math.cos(a) * 1.0, 2.72, Math.sin(a) * 1.0]], 0.012, WOOD2, 5, 7)); } return g; };
    for (const [x, z] of [[-7, -27], [-2, -30], [5, -28], [8.6, -21], [-8.8, -17], [9, -13], [-7.5, -9], [0, -8]].slice(0, level > 1 ? 8 : 6)) { put(barrel(), x, z, 0, 0, fakes); put(barrelTop(), x, z); real("barrel", x, z, x, 1.12, 1.2, 1.12); for (let k = 0; k < 4; k++) stand(x + Math.cos(k * 1.6 + x) * 1.05, z + Math.sin(k * 1.6 + x) * 1.05, 0.7); }
    const cols = [0xc8232f, 0xe9e4da, 0xc8232f, 0xe9e4da, 0x2f3b46];
    // lesena ploščad pod šankom in mizami
    for (let lz = -37; lz < (level > 1 ? 16 : -4); lz += 0.98) { const wd = 11.6 * Math.pow(Math.max(0, 1 - Math.pow(Math.abs(lz) / PLZ.L, 3.2)), 0.31), xs = [-wd, level > 1 && lz > -6 ? 5.4 : wd], a = plzAt(xs[0], lz), b = plzAt(xs[1], lz), N = Math.max(1, Math.round(Math.hypot(b[0] - a[0], b[1] - a[1]) / 2.9)), hx = [0x9b7a55, 0xa7855e, 0x8f6f4c][Math.abs(Math.round(lz * 7)) % 3]; for (let i = 0; i < N; i++) { const p = [lerp(a[0], b[0], i / N), lerp(a[1], b[1], i / N)], q = [lerp(a[0], b[0], (i + 1) / N), lerp(a[1], b[1], (i + 1) / N)], m = [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2], y0 = Y(...p), y1 = Y(...q), lift = Math.max(0, Y(...m) - (y0 + y1) / 2), l = Math.hypot(q[0] - p[0], q[1] - p[1]); parts.push(P(Box(l + 0.02, 0.22, 0.965), hx, m[0], (y0 + y1) / 2 + lift + 0.06, m[1], 0, PLZ.rot, Math.atan2(y1 - y0, l))); } }
    for (let i = 0; i < (level > 1 ? 18 : 10); i++) put(lounger(cols[i % 5]), 10.2 - (i % 2) * 2.4, -4 + Math.floor(i / 2) * 1.75, Math.PI / 2 + 0.1);
    if (level > 1) for (let i = 0; i < 9; i++) stand(9.6 - (i % 2) * 2.4, -4 + Math.floor(i / 2) * 3.4, -1);
    // stojala s smučmi ob vhodu
    for (const lz of [-34, 31]) {
      const r = [P(Box(6, 0.1, 0.1), WOOD, 0, 1.05, 0), P(Box(0.1, 1.1, 0.8), WOOD, -3, 0.55, 0), P(Box(0.1, 1.1, 0.8), WOOD, 3, 0.55, 0)];
      for (let i = 0; i < 22; i++) r.push(P(Box(0.08, 1.75, 0.03), cols[(i * 3) % 5], -2.8 + i * 0.26 + rng() * 0.05, 0.87, 0.12, -0.14, 0, (rng() - 0.5) * 0.08));
      put(r, lz < 0 ? 16.5 : 15.5, lz < 0 ? -26 : 24, Math.PI / 2);
    }

    // stopnja 2: hrana in pijača
    const hut = (lx, lz, ry, col, text, bg, fg) => {
      const g = [P(Box(5, 0.3, 3.2), 0x8f9399, 0, 0.05, 0), P(Box(5, 1.1, 3), col, 0, 0.7, 0), P(Box(5, 2.6, 0.15), col, 0, 1.5, -1.45), P(Box(0.15, 2.6, 3), col, -2.45, 1.5, 0), P(Box(0.15, 2.6, 3), col, 2.45, 1.5, 0), P(Box(5.3, 0.1, 0.7), WOOD2, 0, 1.28, 1.7), P(Box(4.6, 1.5, 0.1), 0x3a2a20, 0, 2, -0.9), P(Box(4.4, 0.06, 0.4), WOOD2, 0, 2.1, -0.7)];
      gableRoof(g, 5, 3, 2.75, 0.45, 0x4a3426, SNOW, 0.5);
      for (let i = 0; i < 9; i++) g.push(P(Cyl(0.09, 0.07, 0.24, 7), [0xf2c14a, 0xb02a37, 0xffffff][i % 3], -1.9 + i * 0.46, 2.26, -0.7));
      for (let i = 0; i < 4; i++) g.push(P(Cyl(0.22, 0.2, 0.3, 10), 0x50565e, -1.6 + i, 1.42, 0.7));
      put(g, lx, lz, ry); obs(lx, lz, 2.8);
      const s = Math.sin(ry), c = Math.cos(ry); sign(text, bg, fg, 4.8, 0.85, lx + s * 1.98, 3.0, lz + c * 1.98, ry);
      for (let i = 0; i < 9; i++) { const u = (i % 3 - 1) * 1.1 + rng() * 0.4, v = 2.6 + Math.floor(i / 3) * 0.95; stand(lx + c * u + s * v, lz - s * u + c * v, 1); }
      const [x, z] = plzAt(lx, lz); pl.smoke = pl.smoke || []; pl.smoke.push({ x, y: Y(x, z) + 4.4, z, acc: rng() });
    };
    if (level > 1) {
      hut(-9.8, -1, Math.PI / 2, 0x9c3b2e, "BURGERJI & KLOBASE", "#9c2f22", "#fff4dc");
      hut(-9.8, 6.4, Math.PI / 2, 0x2f5d50, "KUHANO VINO · ČAJ", "#234a3f", "#ffe9b8");
      for (const [x, z] of [[-3, 0], [1.2, 3], [-3, 6], [1.2, 9], [-3, 12]]) { { const ry = rng() * 0.3 - 0.15; put(picnic(), x, z, ry, 0, fakes); put(cups(), x, z, ry); real("table", x, z, ry + Math.PI / 2, 0.86, 1.08, 0.86); } if (level > 2 || x < 0) put(parasol(0xf3e8c8), x + 1.5, z + 1.2); for (let k = 0; k < 6; k++) stand(x - 0.8 + (k % 3) * 0.8, z + (k < 3 ? 0.8 : -0.8), k < 3 ? -2 : -1); }
    }
    // stopnja 3: DJ oder, plesišče, lučke
    if (level > 2) {
      hut(-9.8, 13.8, Math.PI / 2, 0xc98a3a, "PALAČINKE & VROČA ČOKOLADA", "#7a4a18", "#fff1d6");
      const truss = (st, a, b) => { const d = b.map((v, i) => v - a[i]), l = Math.hypot(...d), ax = Math.abs(d[1]) > l * 0.7 ? 1 : Math.abs(d[0]) > l * 0.7 ? 0 : 2, U = ax === 0 ? 1 : 0, V2 = ax === 2 ? 1 : 2, o = (p, u, v) => { const q = [...p]; q[U] += u; q[V2] += v; return q; }, n = Math.round(l / 0.45); for (const u of [-0.15, 0.15]) for (const v of [-0.15, 0.15]) st.push(pipe([o(a, u, v), o(b, u, v)], 0.026, 0xb5bdc8, 6)); for (let i = 0; i < n; i++) { const p = a.map((v, k) => v + (d[k] * i) / n), q = a.map((v, k) => v + (d[k] * (i + 1)) / n), s = i % 2 ? 1 : -1; for (const w of [-0.15, 0.15]) st.push(pipe([o(p, w, 0.15 * s), o(q, w, -0.15 * s)], 0.013, 0xb5bdc8, 4), pipe([o(p, 0.15 * s, w), o(q, -0.15 * s, w)], 0.013, 0xb5bdc8, 4)); } };
      const st = [PM(13, P(Box(11, 1, 6), 0x26262a, 0, 0.5, 0)), P(Box(11.2, 0.12, 6.2), WOOD2, 0, 1.05, 0), P(Box(3.4, 1.05, 0.9), 0x15171c, 0, 1.6, 1.2), P(Box(1, 0.12, 0.6), 0x8f98a6, -0.8, 2.18, 1.2), P(Box(1, 0.12, 0.6), 0x8f98a6, 0.8, 2.18, 1.2)];
      for (const s of [-1, 1]) { for (let i = 0; i < 3; i++) st.push(PM(14, P(Box(1.5, 1.35, 1.2), 0x1d1f24, s * 4.5, 1.78 + i * 1.4, 1.6)), PM(16, P(Box(1.36, 1.2, 0.04), 0x2b2f36, s * 4.5, 1.78 + i * 1.4, 2.21)), PM(13, P(Cyl(0.46, 0.46, 0.03, 20), 0x14161a, s * 4.5, 1.7 + i * 1.4, 2.24, Math.PI / 2, 0, 0)), PM(10, P(new THREE.TorusGeometry(0.47, 0.035, 6, 22), 0x3c4048, s * 4.5, 1.7 + i * 1.4, 2.25)), softBox(0.34, 0.34, 0.12, 0x33373e, 14, 1).translate(s * 4.5, 1.7 + i * 1.4, 2.25)); for (const z of [-2.4, 2.6]) truss(st, [s * 5.6, 0, z], [s * 5.6, 6.4, z]); truss(st, [s * 5.6, 6.3, -2.4], [s * 5.6, 6.3, 2.6]); }
      truss(st, [-5.6, 6.3, 2.6], [5.6, 6.3, 2.6]); truss(st, [-5.6, 6.3, -2.4], [5.6, 6.3, -2.4]);
      st.push(PM(11, P(Box(12.4, 0.25, 6), 0x4a4f57, 0, 6.6, 0)), P(Box(12.2, 0.22, 5.8), SNOW, 0, 6.8, 0), PM(13, P(Box(11, 4.8, 0.12), 0x241b3c, 0, 3.6, -2.5)));
      for (let i = 0; i < 6; i++) st.push(P(Cyl(0.16, 0.24, 0.42, 8), 0x15171c, -4 + i * 1.6, 5.95, 2.6, 0.5, 0, 0));
      put(st, 0, 33, Math.PI); obs(0, 33, 5.5);
      sign("APRÈS-SKI KRVAVEC", "#2b1550", "#ffd45c", 9.6, 2.2, 0, 4.3, 33 + 2.42, Math.PI);
      const dj = guestGeo(); m2.makeRotationY(PLZ.rot + Math.PI); { const [x, z] = plzAt(0, 32.8); m2.setPosition(x, Y(x, z) + 1.1, z); } dj.applyMatrix4(m2); parts.push(dj);
      for (let i = 0; i < 70; i++) stand((rng() - 0.5) * 17, 17 + rng() * 10.5, 2);
    }
    // girlande lučk; stopnja 4 še iglu bar, ognjišče in zastave
    const poles = level > 2 ? [[-11, -30], [11, -30], [-11.8, -10], [12, -10], [-12, 10], [12, 12], [-10, 27], [10, 27]] : level > 1 ? [[-11, -30], [11, -30], [-11.8, -10], [12, -10]] : [];
    const top = poles.map(([x, z]) => put([P(Cyl(0.07, 0.1, 5, 6), WOOD, 0, 2.5, 0)], x, z)).map((p) => [p[0], p[1] + 4.9, p[2]]);
    const wire = [];
    for (let i = 0; i < top.length; i++) for (let j = i + 1; j < top.length; j++) {
      const A = top[i], B = top[j], l = Math.hypot(A[0] - B[0], A[2] - B[2]); if (l > 32) continue;
      const k = Math.round(l / 1.3); let q = null;
      for (let u = 0; u <= k; u++) { const t = u / k, y = lerp(A[1], B[1], t) - Math.sin(t * Math.PI) * l * 0.05, X = lerp(A[0], B[0], t), Z = lerp(A[2], B[2], t); if (q) wire.push(...q, X, y, Z); q = [X, y, Z]; if (u && u < k) glow.push(P(Sph(0.09, 5, 4), 0xffffff, X, y - 0.1, Z)); }
    }
    if (level > 3) {
      const [x, z] = plzAt(-19.5, 20);
      parts.push(mergeGeos([P(new THREE.SphereGeometry(4.2, 18, 9, 0, 6.283, 0, 1.571), 0xeaf3fb, x, Y(x, z) - 0.2, z), P(Cyl(1.5, 1.5, 3, 12), 0xdfeaf5, x + 3.6, Y(x, z) + 0.3, z + 1.2, 0, -0.33, Math.PI / 2)]));
      obs(-19.5, 20, 4.4);
      const tx = signTex("IGLU BAR", "#1c5f9c", "#ffffff"), mt = new THREE.MeshStandardMaterial({ map: tx, emissive: 0xffffff, emissiveMap: tx, emissiveIntensity: 0.15 }), sm = new THREE.Mesh(new THREE.PlaneGeometry(3, 0.75), mt); sm.position.set(x + 5.0, Y(x, z) + 2.5, z + 1.7); sm.rotation.y = PLZ.rot + Math.PI / 2; G.add(sm); pl.own.push(tx, mt, sm.geometry); pl.lights.push(mt);
      put([P(Cyl(1.3, 1.5, 0.4, 14), 0x6d6a66, 0, 0.2, 0)], 4.5, 14, 0, 0, fakes); real("fire", 4.5, 14, 0, 1.75, 1.35, 1.75, 0.24); put([P(Cyl(0.95, 0.95, 0.05, 18), 0x1a1614, 0, 0.42, 0), P(Box(1.4, 0.2, 0.2), WOOD, 0, 0.5, 0, 0, 0.6, 0.1), P(Box(1.4, 0.2, 0.2), WOOD, 0, 0.6, 0, 0, -0.7, -0.1)], 4.5, 14);
      {   // ogenj: plameni na prekrižanih ploskvah
        const [fx, fz] = plzAt(4.5, 14), fg = [0].map((a) => new THREE.PlaneGeometry(1.9, 1.9).translate(0, 0.95, 0).rotateY(a)), P0 = [], U0 = []; for (const g of fg) { const n = g.toNonIndexed(); P0.push(...n.attributes.position.array); U0.push(...n.attributes.uv.array); g.dispose(); n.dispose(); }
        const g = new THREE.BufferGeometry().setAttribute("position", new THREE.Float32BufferAttribute(P0, 3)).setAttribute("uv", new THREE.Float32BufferAttribute(U0, 2)), mt = pl.fire = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { t: { value: 0 } },
          vertexShader: "varying vec2 v; varying float s; void main(){ v = uv; s = 0.0; vec4 p = modelViewMatrix * vec4(0.0, position.y, 0.0, 1.0); p.x += position.x; p.z += 0.35; gl_Position = projectionMatrix * p; }",
          fragmentShader: "varying vec2 v; varying float s; uniform float t; float h(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); } float n(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f); return mix(mix(h(i), h(i+vec2(1,0)), f.x), mix(h(i+vec2(0,1)), h(i+vec2(1,1)), f.x), f.y); } void main(){ vec2 p = v; p.x += (n(vec2(p.x * 3.0, p.y * 2.6 - t * 2.4)) - 0.5) * 0.5 * p.y; float x = abs(p.x - 0.5) * 2.0, m = n(vec2(p.x * 5.0, p.y * 3.2 - t * 3.0)) * 0.6 + n(vec2(p.x * 11.0, p.y * 7.0 - t * 5.0)) * 0.4, f = (1.0 - p.y) * 1.25 - x * 1.35 - (1.0 - m) * 0.62 * (0.35 + p.y); f = clamp(f * 2.2, 0.0, 1.0) * smoothstep(0.0, 0.06, p.y); vec3 c = mix(vec3(1.0, 0.16, 0.02), vec3(1.0, 0.72, 0.22), smoothstep(0.25, 0.95, f)); gl_FragColor = vec4(c * 0.95, f * 0.72); }" }), me = new THREE.Mesh(g, mt);
        me.position.set(fx, Y(fx, fz) + 0.46, fz); G.add(me); pl.own.push(g, mt);
      } obs(4.5, 14, 1.6);
      for (let k = 0; k < 10; k++) stand(4.5 + Math.cos(k * 0.63) * 2.4, 14 + Math.sin(k * 0.63) * 2.4, 0.6);
      for (let i = 0; i < 6; i++) put([P(Cyl(0.05, 0.07, 6.5, 6), 0xd7dde5, 0, 3.2, 0), PM(13, P(Box(0.04, 3, 1.1), cols[i % 5], 0, 4.8, 0.6))], i % 2 ? 14.5 : -14.5, -30 + i * 11);
    }
    // mrak na odru: gibljivi snopi
    if (level > 2) {
      pl.beams = [];
      const bg = new THREE.ConeGeometry(1.6, 17, 14, 1, true).translate(0, -8.5, 0); pl.own.push(bg);
      for (let i = 0; i < (level > 3 ? 6 : 4); i++) {
        const mt = new THREE.MeshBasicMaterial({ color: [0xff3d81, 0x38c6ff, 0xffd23f, 0x7cff6b, 0xb45cff, 0xff7a2f][i], transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }), b = new THREE.Mesh(bg, mt), [x, z] = plzAt(-4 + i * 1.6, 30.4);
        b.position.set(x, Y(x, z) + 6, z); b.rotation.order = "YXZ"; b.rotation.y = PLZ.rot; G.add(b); pl.beams.push(b); pl.own.push(mt);
      }
    }
    // bolnišnica s pristajališčem za helikopter
    {
      const [hx, hz] = CLINIC.hut, [qx, qz] = CLINIC.pad, W = 0xf3f1ea, GR = 0x1f8a57;
      const h = [P(Box(9.4, 1.6, 6.4), 0x8f9399, 0, -0.35, 0), P(Box(9, 3, 6), W, 0, 1.95, 0), P(Box(9.1, 0.4, 6.1), GR, 0, 0.75, 0), PM(10, P(Box(1.7, 2.35, 0.1), 0xdfe3e6, 0, 1.6, 3.0)), PM(17, P(Box(0.7, 2.1, 0.14), 0x1a2029, -0.38, 1.52, 3.02)), PM(17, P(Box(0.7, 2.1, 0.14), 0x1a2029, 0.38, 1.52, 3.02)), P(Box(2.4, 0.14, 1.5), GR, 0, 2.85, 3.6), P(Box(2.4, 0.3, 1.6), 0x8f9399, 0, 0.3, 3.7)];
      for (const x of [-3, 3]) h.push(PM(17, P(Box(1.8, 1.2, 0.12), 0x1a2029, x, 2.05, 3.02)), PM(10, P(Box(0.08, 1.2, 0.05), W, x, 2.05, 3.1)), PM(10, P(Box(2, 0.1, 0.12), W, x, 2.7, 3.06)), P(Box(2, 0.1, 0.2), W, x, 1.4, 3.08));
      for (const s of [-1, 1]) h.push(PM(17, P(Box(0.14, 1.3, 1.8), 0x1a2029, s * 4.5, 2.05, 0)));
      h.push(P(Box(2, 0.62, 0.1), GR, -3.2, 5.35, 3.1), P(Box(0.62, 2, 0.12), GR, -3.2, 5.35, 3.1), P(Box(2.7, 2.7, 0.08), 0xffffff, -3.2, 5.35, 3.03));
      gableRoof(h, 9, 6, 3.45, 0.42, 0x4a5561, SNOW, 0.5); put(h, hx, hz, Math.PI / 2); obs(hx, hz, 5);
      sign("BOLNIŠNICA", "#1f8a57", "#ffffff", 4.6, 0.9, hx + 3.98, 4.05, hz - 1.4, Math.PI / 2);
      const pad = put([P(Cyl(6.6, 7, 1.7, 36), 0x6f767e, 0, -0.35, 0), P(Cyl(6.3, 6.3, 0.06, 36), 0x39424b, 0, 0.52, 0), P(new THREE.RingGeometry(5.3, 5.7, 40).rotateX(-Math.PI / 2), 0xffffff, 0, 0.57, 0), P(Box(0.7, 0.04, 4.2), 0xffffff, -1.3, 0.57, 0), P(Box(0.7, 0.04, 4.2), 0xffffff, 1.3, 0.57, 0), P(Box(2.2, 0.04, 0.7), 0xffffff, 0, 0.57, 0)], qx, qz); void pad;
      for (let i = 0; i < 10; i++) { const a = (i / 10) * 6.283; put([P(Sph(0.13, 6, 4), 0x8dffb0, 0, 0.62, 0)], qx + Math.cos(a) * 6.05, qz + Math.sin(a) * 6.05, 0, Y(...plzAt(qx, qz)) - Y(...plzAt(qx + Math.cos(a) * 6.05, qz + Math.sin(a) * 6.05)), glow); }
    }
    const body = new THREE.Mesh(mergeGeos(parts), this.mats.house); body.castShadow = hot; body.receiveShadow = true;
    body.userData.pick = { type: "plaza", id: "plaza" }; G.add(body); pl.own.push(body.geometry); this.pickables.push(body); pl.body = body;
    if (fakes.length) { const f = pl.fake = new THREE.Mesh(mergeGeos(fakes), this.mats.house); f.castShadow = hot; f.receiveShadow = true; G.add(f); pl.own.push(f.geometry); }
    if (glow.length) { const g = new THREE.Mesh(mergeGeos(glow), pl.gm = new THREE.MeshBasicMaterial({ color: 0xffd890 })); G.add(g); pl.own.push(g.geometry, pl.gm); }
    if (wire.length) { const g = new THREE.BufferGeometry().setAttribute("position", new THREE.Float32BufferAttribute(wire, 3)), mt = new THREE.LineBasicMaterial({ color: 0x20242a }); G.add(new THREE.LineSegments(g, mt)); pl.own.push(g, mt); }

    for (const l of this.plzLamps || []) l.intensity = 0;
    if (level > 1 && this.plzLamps) (level > 2 ? [-14, 16] : [-8]).forEach((lz, i) => { const [x, z] = plzAt(0, lz), l = this.plzLamps[i]; if (!l) return; l.position.set(x, Y(x, z) + 7, z); (pl.lamps = pl.lamps || []).push(l); });
    // gostje
    const cap = Math.min(pl.spots.length, { 2500: 60, 7000: 110, 14000: 190, 24000: 260 }[this.q.trees] || 110), lo = this.q.trees > 2500 ? 1 : 0.7, mt = this.mats.guest;
    for (let i = pl.spots.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [pl.spots[i], pl.spots[j]] = [pl.spots[j], pl.spots[i]]; }
    // štiri drže: s kozarcem, klepet, ples, sedi; glave posebej za stoječe in sedeče
    pl.sets = [0, 1, 2, 3].map((p) => { const b = new THREE.InstancedMesh(guestGeo(p, lo), mt, cap), h = new THREE.InstancedMesh(headGeo(p === 3, lo), mt, cap); pl.own.push(b.geometry, h.geometry); for (let i = 0; i < cap; i++) { b.setColorAt(i, _c.set(G_JACK[Math.floor(rng() * G_JACK.length)])); h.setColorAt(i, _c.set(0xffffff)); } return { b, h, n: 0 }; });
    pl.who = pl.spots.slice(0, cap).map(([lx, lz, r], i) => {
      const [x, z] = plzAt(lx, lz);
      const face = r === 2 ? 0 : r < 0 ? (lx > 5 ? Math.PI / 2 : r < -1 ? Math.PI : 0) : rng() * 6.283;
      return { x, z, y: Y(x, z), a: PLZ.rot + face, dance: r === 2 ? 1 : r < 0 ? 0 : 0.35, sit: r < 0, pose: r < 0 ? 3 : r === 2 ? (i % 5 < 3 ? 2 : i % 2) : i % 7 === 0 ? 2 : i % 2, ph: rng() * 6.283, h: 0.94 + rng() * 0.14 };
    });
    for (const m of pl.sets.flatMap((q) => [q.b, q.h])) { m.boundingSphere = new THREE.Sphere(new THREE.Vector3(PLZ.x, Y(PLZ.x, PLZ.z), PLZ.z), 85); m.castShadow = hot; m.count = 0; G.add(m); }
    this.root.add(G);
  },

  _killPlaza() {
    const p = this.plaza; if (!p) return;
    this.root.remove(p.group); this.pickables = this.pickables.filter((o) => o !== p.body);
    for (const o of p.own) o.dispose(); for (const m of p.real || []) m.dispose(); for (const q of p.sets) { q.b.dispose(); q.h.dispose(); } this.plaza = null;
  },

  /** Zabava čez dan: kosilo, nato vrhunec 14.30–17.30 */
  partyK() {
    if (this._gig) return 1;
    const h = this.hours === undefined ? 12 : this.hours, S = (a, b) => smoothstep(a, b, h), L = this.plaza ? this.plaza.level : 1;
    const late = L > 2 ? 21.5 : 18, sun = this.sunK ? [0, 0.8, 1][this.sunK] * S(10, 10.7) * (1 - S(17.6, 18.2)) : 0;
    return Math.max(sun, S(8.8, 10.5) * (0.3 + 0.45 * Math.exp(-(((h - 12.7) / 1.1) ** 2)) + 0.7 * S(13.6, 15)) * (1 - S(late - 1.2, late)));
  },

  /** Glasnost glasbe na mestu poslušalca (0..1) */
  partyLevel(x, y, z, reach) {
    if (!this.plaza) return 0;
    const d = Math.hypot(x - PLZ.x, y - this.plaza.y, z - PLZ.z), k = Math.max(0, d - 22) / reach;
    return d > reach * 7 ? 0 : (1 / (1 + k * k)) * (1 - smoothstep(reach * 4.5, reach * 7, d)) * Math.min(1, this.partyK() * 1.3) * [0.6, 0.75, 1, 1][this.plaza.level - 1];
  },

  /** Množica na dogodku: bližnji so pravi ljudje, true = preprosti naj izgine */
  _crowdPut(w, i, act, ph, y = w.y) {
    if (!this.people) return false; const c = this.camera.position, d = (w.x - c.x) ** 2 + (w.y - c.y) ** 2 + (w.z - c.z) ** 2; if (d > (this._lite ? 3000 : 9000)) return false; if (this.skiFocus && d < 9) return true;
    if (!w.look) w.look = peopleLook(mulberry32(i * 631 + 77)); return this.people.put(w.x, y, w.z, w.a + Math.sin(this.time * 0.6 + w.ph) * 0.2, act, ph, 0.5 + 0.5 * (w.j || 0.6), w.look, w.h);
  },

  /** Gostje kot pravi ljudje: klepet, pijača, ples, sedenje */
  _realPlaza(p, n, K, T) {
    const beat = T * Math.PI * (128 / 60), cam = this.camera.position;
    for (let i = 0; i < n; i++) {
      const w = p.who[i]; if (!w.look) { w.look = peopleLook(mulberry32(i * 977 + 13)); w.act = w.sit ? PACT.sit : w.pose === 2 ? PACT.dance : w.pose === 1 ? (i % 9 === 0 ? PACT.text : PACT.talk) : PACT.drink; }
      if (this.skiFocus && Math.hypot(w.x - cam.x, w.z - cam.z) < 2.2) continue;
      const dn = w.act === PACT.dance || (w.dance > 0.5 && K > 0.5); this.people.put(w.x, w.y - (w.sit ? 0.0 : 0), w.z, w.a + (w.sit ? 0 : Math.sin(T * 0.12 + w.ph) * 0.35), dn ? PACT.dance : w.act, dn ? beat + (i % 3) * 0.12 : T + w.ph * 9, dn ? 0.55 + 0.45 * Math.min(1, K) : 1, w.look, w.h);
    }
  },

  _updatePlaza(dt) {
    const p = this.plaza; if (!p) return;
    const K = this.partyK(), cam0 = this.camera, cam = this.camera.position, dist = Math.hypot(cam.x - PLZ.x, cam.y - p.y, cam.z - PLZ.z), T = this.time, N = this.night || 0;
    const want = Math.round(p.who.length * clamp(K, 0, 1) * clamp((this.sunK ? 0.8 : this.skiFocus ? 0.55 : 0.12) + this.guests / 260, 0, 1));
    p.n = p.n === undefined ? want : p.n + clamp(want - p.n, -dt * 14, dt * 14);
    const n = Math.max(0, Math.round(p.n)), real = this.people && this.q.trees > 2500 && dist < (this._lite ? 150 : 260); for (const q of p.sets) q.b.visible = q.h.visible = !real && q.n > 0 && dist < 3200;
    if (real) { this._realPlaza(p, n, K, T); p._n = -1; }
    p._t = (p._t || 0) + dt;
    if (!real && n && (p._n !== n || (dist < 520 && p._t > (dist < 160 ? 0 : 0.05)))) {
      p._t = 0; p._n = n; for (const q of p.sets) q.n = 0; const beat = T * Math.PI * 2 * (128 / 60);
      for (let i = 0; i < n; i++) {
        const w = p.who[i], b = w.dance * Math.min(1, K * 1.4), jump = b > 0.6 ? Math.abs(Math.sin(beat / 2 + (i % 3 ? 0 : 0.5))) * 0.22 * b : 0;
        _q.setFromEuler(_e.set(w.sit ? -0.04 : Math.sin(beat / 2 + w.ph) * 0.05 * b, w.a + Math.sin(T * 0.5 + w.ph) * (w.sit ? 0.1 : 0.45), Math.sin(beat / 2 + w.ph) * 0.13 * b, "YXZ"));
        _m4.compose(_v1.set(w.x, w.y + jump, w.z), _q, _sc.setScalar(this.skiFocus && Math.hypot(w.x - cam.x, w.z - cam.z) < 3.5 ? 0.0001 : w.h));   // nihče ne stoji pred kamero
        const q = p.sets[w.pose]; q.b.setMatrixAt(q.n, _m4); q.h.setMatrixAt(q.n++, _m4);
      }
      for (const q of p.sets) { q.b.count = q.h.count = q.n; q.b.instanceMatrix.needsUpdate = q.h.instanceMatrix.needsUpdate = true; }
    }
    if (p.fire) p.fire.uniforms.t.value = T % 600;
    if (p.lamps) for (const l of p.lamps) l.intensity = N * 16;
    for (const m of p.lights) m.emissiveIntensity = 0.1 + N * 0.75;
    if (p.gm) p.gm.color.setRGB(1, 0.84, 0.55).multiplyScalar(0.8 + N * 0.5);
    if (p.beams) { const on = smoothstep(14.2, 16.5, this.hours || 0) * K; p.beams.forEach((b, i) => { b.visible = on > 0.02; b.material.opacity = on * (0.035 + N * 0.11); b.rotation.x = 0.75 + Math.sin(T * 0.9 + i) * 0.3; b.rotation.z = Math.sin(T * 1.3 + i * 1.7) * 0.55; }); }
    if (p.smoke && dist < 900) for (const s of p.smoke) { s.acc += dt * 1.6; if (s.acc > 1) { s.acc = 0; this.spray && this.spray.emit(s.x, s.y, s.z, 0.25, 0.9, 0.1, 1.2, 0.5, 2.2, 0.35, 0.2); } }
  },

  _conPlaza(c) {
    if (!c.sites.length && c.info.active) { const [x, z] = plzAt(...{ 2: [-10, 3], 3: [0, 33], 4: [-18, 20] }[c.info.to] || [0, 0]); c.sites.push(this._site(x, z, { crane: c.info.to > 2, r: 9, yaw: PLZ.rot })); }
  }
});
