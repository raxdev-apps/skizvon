/* =====================================================================
   MODEL SMUČARJA: kosti (skupine) poganja animacija, telo je zvezna "koža"
   čez kosti (noge, roke in trup so cevi z gubami), oprema je iz podrobnih kosov
   ===================================================================== */
const _sA = new THREE.Vector3(), _sB = new THREE.Vector3(), _sC = new THREE.Vector3(), _sX = new THREE.Vector3(), _sZ = new THREE.Vector3(), _sT = new THREE.Vector3(), _sM = new THREE.Matrix4(), _sN = new THREE.Matrix4(), _sO = new THREE.Matrix4();

/** Višinska slika → normal map (robovi se ponavljajo) */
function normalFromHeight(H, w, h, k) {
  const c = makeCanvas(w, h), x = c.getContext("2d"), im = x.createImageData(w, h), D = im.data;
  for (let j = 0; j < h; j++) { const u = ((j + h - 1) % h) * w, b = ((j + 1) % h) * w, r = j * w; for (let i = 0; i < w; i++) {
    const dx = (H[r + (i + w - 1) % w] - H[r + (i + 1) % w]) * k, dy = (H[b + i] - H[u + i]) * k, q = 1 / Math.sqrt(dx * dx + dy * dy + 1), p = (r + i) * 4;
    D[p] = (dx * q * 0.5 + 0.5) * 255; D[p + 1] = (dy * q * 0.5 + 0.5) * 255; D[p + 2] = (q * 0.5 + 0.5) * 255; D[p + 3] = 255; } }
  x.putImageData(im, 0, 0); const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 4; return t;
}
/** Ponovljiv šum: vsota oktav na mreži n × n */
function tileNoise(S, base, oct, gain, seed) {
  const H = new Float32Array(S * S); let a = 1, sum = 0;
  for (let o = 0, n = base; o < oct; o++, n *= 2, a *= gain) { sum += a; for (let j = 0; j < S; j++) { const v = j / S * n, j0 = Math.floor(v), fj = v - j0, sj = fj * fj * (3 - 2 * fj); for (let i = 0; i < S; i++) { const u = i / S * n, i0 = Math.floor(u), fi = u - i0, si = fi * fi * (3 - 2 * fi), q = (p, r) => hash2((p % n) + seed * 31 + o * 97, (r % n) + seed * 17); const t0 = q(i0, j0), t1 = q(i0 + 1, j0), b0 = q(i0, j0 + 1), b1 = q(i0 + 1, j0 + 1); H[j * S + i] += a * (t0 + (t1 - t0) * si + (b0 + (b1 - b0) * si - t0 - (t1 - t0) * si) * sj); } } }
  for (let i = 0; i < H.length; i++) H[i] /= sum; return H;
}

const SKIN_TEX = {};      // skupne normale tkanine (enkrat na stran)
function clothNormal() {
  if (SKIN_TEX.n) return SKIN_TEX.n; const S = 256, A = tileNoise(S, 3, 4, 0.55, 3), H = new Float32Array(S * S);
  for (let j = 0; j < S; j++) for (let i = 0; i < S; i++) { const f = A[j * S + i], r = 1 - Math.abs(f - 0.5) * 4; H[j * S + i] = Math.max(0, r) * 1.5 + f * 1.2 + (((i >> 1) + (j >> 1)) & 1) * 0.05; }
  return (SKIN_TEX.n = normalFromHeight(H, S, S, 1.7));
}

/** Zvezna cev čez tri točke (kolk, koleno, gleženj); prof = [[t, rx, rz, zamik z]] */
class SoftTube {
  constructor(prof, mat, parent, { rings = 22, segs = 16, w = 0.16, fold = 0.012, wr = 0.004, seed = 1, flip = false } = {}) {
    this.flip = flip; this.sgn = flip ? -1 : 1;
    this.R = rings; this.S = segs; this.w = w; this.fold = fold; const n = rings * (segs + 1); this.P = new Float32Array(n * 3); this.N = new Float32Array(n * 3); const U = new Float32Array(n * 2), ix = [];
    this.o = new Float32Array(n * 3);      // rx·cos, rz·sin + zamik, guba
    const at = (t) => { let i = 1; while (i < prof.length - 1 && prof[i][0] < t) i++; const a = prof[i - 1], b = prof[i], k = clamp((t - a[0]) / (b[0] - a[0] || 1), 0, 1), s = k * k * (3 - 2 * k); return [1, 2, 3].map((q) => lerp(a[q] || 0, b[q] || 0, s)); };
    this.t = []; for (let i = 0; i < rings; i++) { const u = i / (rings - 1); this.t.push(u < 0.5 ? 0.5 * Math.pow(u * 2, 1.15) : 1 - 0.5 * Math.pow((1 - u) * 2, 1.15)); }
    for (let i = 0; i < rings; i++) { const t = this.t[i], [rx, rz, oz] = at(t); for (let j = 0; j <= segs; j++) { const a = j / segs * TAU, k = i * (segs + 1) + j, nz = (vnoise(Math.cos(a) * 2.1 + seed * 7.3, t * 11 + Math.sin(a) * 2.1) - 0.5) * 2 * wr, sq = 1 + 0.035 * Math.cos(4 * a);
      this.o[k * 3] = Math.cos(a) * (rx * sq + nz); this.o[k * 3 + 1] = Math.sin(a) * (rz * sq + nz) + oz; this.o[k * 3 + 2] = Math.sin(t * 46 + Math.cos(a) * 1.3 + seed) * Math.exp(-Math.pow((t - 0.5) / 0.13, 2));
      U[k * 2] = 1 - j / segs; U[k * 2 + 1] = t; } }
    for (let i = 0; i < rings - 1; i++) for (let j = 0; j < segs; j++) { const a = i * (segs + 1) + j, b = a + segs + 1; if (flip) ix.push(a, b, a + 1, a + 1, b, b + 1); else ix.push(a, a + 1, b, a + 1, b + 1, b); }
    const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.BufferAttribute(this.P, 3).setUsage(THREE.DynamicDrawUsage)); g.setAttribute("normal", new THREE.BufferAttribute(this.N, 3).setUsage(THREE.DynamicDrawUsage)); g.setAttribute("uv", new THREE.BufferAttribute(U, 2)); g.setIndex(ix);
    this.mesh = new THREE.Mesh(g, mat); this.mesh.castShadow = true; this.mesh.frustumCulled = false; parent.add(this.mesh);
  }
  /** A, B, C v prostoru starša; X0, X1 smer desno na začetku in koncu */
  set(A, B, C, X0, X1) {
    const { R, S, P, N, o, w } = this, ux = B.x - A.x, uy = B.y - A.y, uz = B.z - A.z, vx = C.x - B.x, vy = C.y - B.y, vz = C.z - B.z, lu = Math.hypot(ux, uy, uz) || 1, lv = Math.hypot(vx, vy, vz) || 1, flex = Math.acos(clamp((ux * vx + uy * vy + uz * vz) / (lu * lv), -1, 1)), fo = this.fold * Math.min(1.2, flex);
    for (let i = 0; i < R; i++) {
      const t = this.t[i], s = t * 2; let px, py, pz, tx, ty, tz;      // pregib je zaobljen (Bezier okoli srednje točke)
      const lo = 1 - w * 2, hi = 1 + w * 2;
      if (s <= lo) { px = A.x + ux * s; py = A.y + uy * s; pz = A.z + uz * s; tx = ux / lu; ty = uy / lu; tz = uz / lu; } else if (s >= hi) { const q = s - 1; px = B.x + vx * q; py = B.y + vy * q; pz = B.z + vz * q; tx = vx / lv; ty = vy / lv; tz = vz / lv; }
      else { const k = (s - lo) / (hi - lo), W = w * 2, a = (1 - k) * (1 - k), c = k * k; px = B.x - ux * W * a + vx * W * c; py = B.y - uy * W * a + vy * W * c; pz = B.z - uz * W * a + vz * W * c; tx = ux * (1 - k) + vx * k; ty = uy * (1 - k) + vy * k; tz = uz * (1 - k) + vz * k; const l = Math.hypot(tx, ty, tz) || 1; tx /= l; ty /= l; tz /= l; }
      _sT.set(tx, ty, tz); _sX.copy(X0).lerp(X1, t); _sX.addScaledVector(_sT, -_sX.dot(_sT)).normalize(); _sZ.crossVectors(_sX, _sT).negate();
      if (_sZ.lengthSq() < 0.5) _sZ.set(0, 0, 1); if (this.flip) _sZ.negate();
      for (let j = 0; j <= S; j++) { const k = (i * (S + 1) + j) * 3, f = 1 + o[k + 2] * fo * 9, a = o[k] * f, b = o[k + 1] * f; P[k] = px + _sX.x * a + _sZ.x * b; P[k + 1] = py + _sX.y * a + _sZ.y * b; P[k + 2] = pz + _sX.z * a + _sZ.z * b; }
    }
    const W3 = (S + 1) * 3; for (let i = 0; i < R; i++) { const u = i ? -W3 : 0, d = i < R - 1 ? W3 : 0; for (let j = 0; j <= S; j++) { const k = i * W3 + j * 3, l = i * W3 + ((j + S - 1) % S) * 3, r = i * W3 + ((j + 1) % S) * 3, ax = P[r] - P[l], ay = P[r + 1] - P[l + 1], az = P[r + 2] - P[l + 2], bx = P[k + d] - P[k + u], by = P[k + d + 1] - P[k + u + 1], bz = P[k + d + 2] - P[k + u + 2]; let nx = ay * bz - az * by, ny = az * bx - ax * bz, nz = ax * by - ay * bx; const q = this.sgn / (Math.hypot(nx, ny, nz) || 1); N[k] = nx * q; N[k + 1] = ny * q; N[k + 2] = nz * q; } }
    const G = this.mesh.geometry.attributes; G.position.needsUpdate = G.normal.needsUpdate = true;
  }
}

const hexCss = (h) => "#" + new THREE.Color(h).getHexString();
function paint(w, h, f) { const c = makeCanvas(w, h), x = c.getContext("2d"); f(x, w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; t.flipY = false; return t; }
/** Šivi in zamazanost: drobna nepravilnost, da barva ni ploskev */
function wear(x, w, h, k = 0.05) { for (let i = 0; i < 260; i++) { x.fillStyle = `rgba(${i & 1 ? "255,255,255" : "0,0,20"},${k * Math.random()})`; const r = 6 + Math.random() * 40; x.beginPath(); x.ellipse(Math.random() * w, Math.random() * h, r, r * 0.5, Math.random() * 3, 0, 7); x.fill(); } }

/** Trup: u = 0,25 hrbet, 0,75 prsi; v = 0 boki, 1 vrat. bib = štartna številka */
function jacketTexture(C, bib) {
  return paint(1024, 512, (x, w, h) => {
    const Y = (v) => v * h, a = hexCss(C.jacket), b = hexCss(C.jacket2), line = (v) => { x.strokeStyle = "rgba(0,0,0,.35)"; x.lineWidth = 3; x.beginPath(); x.moveTo(0, Y(v)); x.lineTo(w, Y(v)); x.stroke(); x.strokeStyle = "rgba(255,255,255,.16)"; x.lineWidth = 1.5; x.beginPath(); x.moveTo(0, Y(v) + 4); x.lineTo(w, Y(v) + 4); x.stroke(); };
    x.fillStyle = a; x.fillRect(0, 0, w, h);
    x.fillStyle = b; x.fillRect(0, Y(0.74), w, h);      // ramenski del
    for (const u of [0, 0.5, 1]) { x.beginPath(); x.moveTo(w * u - 74, Y(0)); x.quadraticCurveTo(w * u - 34, Y(0.4), w * u - 70, Y(0.76)); x.lineTo(w * u + 70, Y(0.76)); x.quadraticCurveTo(w * u + 34, Y(0.4), w * u + 74, Y(0)); x.fill(); }
    x.fillStyle = "#f5f7fa"; x.fillRect(0, Y(0.735), w, 7);
    line(0.13); line(0.34); line(0.55); x.fillStyle = "rgba(0,0,0,.28)"; x.fillRect(0, 0, w, Y(0.045));
    x.fillStyle = "#11161c"; x.fillRect(w * 0.75 - 3, 0, 6, h); x.fillStyle = "#c9ced6"; for (let i = 0; i < h; i += 7) x.fillRect(w * 0.75 - 1.5, i, 3, 3);      // zadrga
    x.save(); x.scale(1, -1); x.textAlign = "center"; x.fillStyle = "#fff"; x.font = "700 46px 'Barlow Condensed',sans-serif"; x.fillText("SkiZvon", w * 0.25, -Y(0.79)); x.font = "700 24px 'Barlow Condensed',sans-serif"; x.fillText("ZVON", w * 0.82, -Y(0.62)); x.restore();
    if (bib) { x.fillStyle = hexCss(C.pants); x.fillRect(0, 0, w, Y(0.12)); }
    if (bib) for (const u of [0.25, 0.75]) {
      const cx = w * u, W = 178; x.fillStyle = "#fbfcfe"; x.beginPath(); x.roundRect(cx - W, Y(0.1), W * 2, Y(0.79), 26); x.fill(); x.fillStyle = hexCss(0xd3222e); x.fillRect(cx - W, Y(0.68), W * 2, Y(0.13)); x.fillStyle = "#17324d"; x.fillRect(cx - W, Y(0.1), W * 2, Y(0.07)); x.strokeStyle = "rgba(20,30,50,.3)"; x.lineWidth = 3; x.stroke();
      x.save(); x.scale(1, -1); x.textAlign = "center"; x.fillStyle = "#fff"; x.font = "700 50px 'Barlow Condensed',sans-serif"; x.fillText("SkiZvon", cx, -Y(0.708)); x.fillStyle = "#10202f"; x.font = "700 236px 'Barlow Condensed',sans-serif"; x.fillText(String(bib), cx, -Y(0.215)); x.restore();
    }
    wear(x, w, h);
  });
}
/** Hlačnica / rokav: v = 0 zgoraj; črta ob zunanji strani (u = 0) */
function limbTexture(base, stripe, side, leg) {
  return paint(256, 512, (x, w, h) => {
    x.fillStyle = hexCss(base); x.fillRect(0, 0, w, h); const c = side > 0 ? [0, w] : [w * 0.5];
    if (leg) { x.fillStyle = "rgba(0,0,0,.24)"; for (const v of [0.47]) { x.beginPath(); x.ellipse(w * 0.75, h * v, 44, 54, 0, 0, 7); x.fill(); } }      // ojačano koleno
    for (const u of c) { x.fillStyle = hexCss(stripe); x.fillRect(u - (leg ? 17 : 22), 0, leg ? 34 : 44, h); x.fillStyle = "#f5f7fa"; x.fillRect(u - (leg ? 23 : 28), 0, 5, h); x.fillRect(u + (leg ? 18 : 23), 0, 5, h); }
    x.strokeStyle = "rgba(0,0,0,.35)"; x.lineWidth = 2.5; for (const v of leg ? [0.36, 0.62, 0.93] : [0.42, 0.62, 0.95]) { x.beginPath(); x.moveTo(0, h * v); x.lineTo(w, h * v); x.stroke(); }
    if (!leg) { x.fillStyle = "rgba(255,255,255,.9)"; x.save(); x.translate(w * (side > 0 ? 0.04 : 0.5), h * 0.3); x.restore(); }
    wear(x, w, h);
  });
}

function buildSkier(colors = {}) {
  const C = Object.assign({ jacket: 0xe4442a, jacket2: 0x17324d, pants: 0x27384c, helmet: 0xf4f6f9, skis: 0xf2b92e, poles: 0xc8ccd2, gloves: 0x1c2127, goggles: 0xff9a2e }, colors);
  const N1 = clothNormal(), std = (o) => new THREE.MeshStandardMaterial(o), cloth = (map, r = 0.62) => std({ map, roughness: r, metalness: 0, normalMap: N1, normalScale: new THREE.Vector2(0.55, 0.55), side: THREE.DoubleSide });
  const M = { hard: std({ vertexColors: true, roughness: 0.26, metalness: 0.05 }), soft: std({ vertexColors: true, roughness: 0.72, normalMap: null }), metal: std({ vertexColors: true, roughness: 0.28, metalness: 0.75 }), lens: std({ color: C.goggles, roughness: 0.06, metalness: 0.9 }), top: null, torso: cloth(jacketTexture(C)), bib: null };
  const mesh = (geo, m, parent, x = 0, y = 0, z = 0) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.castShadow = true; parent.add(o); return o; };
  const cap = (r, l) => new THREE.CapsuleGeometry(r, l, 5, 12), box = (a, b, c, r = 0) => r ? new THREE.ExtrudeGeometry((() => { const s = new THREE.Shape(), w = a / 2 - r, h = b / 2 - r; s.absarc(w, h, r, 0, Math.PI / 2); s.absarc(-w, h, r, Math.PI / 2, Math.PI); s.absarc(-w, -h, r, Math.PI, Math.PI * 1.5); s.absarc(w, -h, r, Math.PI * 1.5, TAU); return s; })(), { depth: c - r, bevelEnabled: true, bevelSize: r * 0.45, bevelThickness: r * 0.5, bevelSegments: 2, curveSegments: 4 }).translate(0, 0, -(c - r) / 2) : new THREE.BoxGeometry(a, b, c);
  /** Kos v barvi s položajem, vrtenjem in raztegom */
  const pc = (geo, hex, x, y, z, rx = 0, ry = 0, rz = 0, sx = 1, sy = 1, sz = 1) => placed(sx !== 1 || sy !== 1 || sz !== 1 ? geo.scale(sx, sy, sz) : geo, hex, x, y, z, rx, ry, rz);

  const root = new THREE.Group(), tilt = new THREE.Group(), body = new THREE.Group(), inner = new THREE.Group();
  body.position.y = 0.9; inner.position.y = -0.9; root.add(tilt); tilt.add(body); body.add(inner);

  /* --- smuči: stranski lok, dvignjena krivina, grafika na vrhu, jeklen robnik --- */
  const prof = [[-0.92, 0.036, 0.034], [-0.9, 0.046, 0.024], [-0.85, 0.05, 0.008], [-0.7, 0.048, 0], [-0.45, 0.0415, 0], [-0.2, 0.0365, 0], [0.05, 0.0345, 0], [0.3, 0.037, 0], [0.52, 0.0435, 0], [0.7, 0.0515, 0.004], [0.8, 0.0545, 0.018], [0.88, 0.051, 0.044], [0.94, 0.041, 0.075], [0.98, 0.026, 0.1], [1.0, 0.008, 0.112]], th = (z) => 0.009 + 0.012 * Math.max(0, 1 - Math.pow(z / 0.75, 2));
  const tp = [], tu = [], ti = [], sp = [], sc = [], si = [], edge = new THREE.Color(0xb9c0c8), base = new THREE.Color(0x15181d), side = new THREE.Color(C.jacket2);
  prof.forEach(([z, w, y], i) => { const t = th(z), v = (z + 0.92) / 1.92; tp.push(-w, y + t + 0.004, z, 0, y + t + 0.007, z, w, y + t + 0.004, z); tu.push(0, v, 0.5, v, 1, v); if (i) { const b = i * 3, a = b - 3; ti.push(a, b, a + 1, a + 1, b, b + 1, a + 1, b + 1, a + 2, a + 2, b + 1, b + 2); }
    for (const [X, Y, c] of [[-w, y + t + 0.004, side], [-w * 1.015, y + 0.004, edge], [-w, y, base], [w, y, base], [w * 1.015, y + 0.004, edge], [w, y + t + 0.004, side]]) { sp.push(X, Y, z); sc.push(c.r, c.g, c.b); } if (i) { const b = i * 6, a = b - 6; for (let q = 0; q < 5; q++) si.push(a + q, a + q + 1, b + q, b + q, a + q + 1, b + q + 1); } });
  const topG = new THREE.BufferGeometry(); topG.setAttribute("position", new THREE.Float32BufferAttribute(tp, 3)); topG.setAttribute("uv", new THREE.Float32BufferAttribute(tu, 2)); topG.setIndex(ti); topG.computeVertexNormals();
  const sideG = new THREE.BufferGeometry(); sideG.setAttribute("position", new THREE.Float32BufferAttribute(sp, 3)); sideG.setAttribute("color", new THREE.Float32BufferAttribute(sc, 3)); sideG.setIndex(si); sideG.computeVertexNormals();
  M.top = std({ roughness: 0.22, metalness: 0.05, side: THREE.DoubleSide, map: paint(64, 1024, (x, w, h) => {
    const g = x.createLinearGradient(0, 0, 0, h); g.addColorStop(0, hexCss(C.skis)); g.addColorStop(0.55, hexCss(C.skis)); g.addColorStop(0.8, hexCss(C.jacket)); g.addColorStop(1, hexCss(C.jacket)); x.fillStyle = g; x.fillRect(0, 0, w, h);
    x.fillStyle = "rgba(255,255,255,.92)"; for (let i = 0; i < 5; i++) { x.beginPath(); x.moveTo(0, 650 + i * 26); x.lineTo(w, 625 + i * 26); x.lineTo(w, 633 + i * 26); x.lineTo(0, 658 + i * 26); x.fill(); } x.fillStyle = "#14202c"; x.fillRect(0, 380, w, 200); x.fillRect(0, 0, w, 26);
    x.save(); x.translate(w / 2, 800); x.rotate(Math.PI / 2); x.textAlign = "center"; x.textBaseline = "middle"; x.font = "700 56px 'Barlow Condensed',sans-serif"; x.fillStyle = "#fff"; x.fillText("ZVON", 0, 3); x.translate(-620, 0); x.font = "700 44px 'Barlow Condensed',sans-serif"; x.fillStyle = "#14202c"; x.fillText("SkiZvon 1965", 0, 3); x.restore(); }) });
  M.edge = std({ vertexColors: true, roughness: 0.3, metalness: 0.35, side: THREE.DoubleSide });

  const skis = [], legs = [], arms = [], gear = [], tubes = [];
  for (const s of [1, -1]) {           // 0 = leva (+x), 1 = desna
    const g = new THREE.Group(); inner.add(g);
    const K = 0x1d2228, W = 0xe9edf2, A = C.jacket, SV = 0xaeb6bf;
    gear.push(mesh(topG, M.top, g), mesh(sideG, M.edge, g), mesh(merge([      // plošča in vez
      pc(box(0.062, 0.016, 0.5), K, 0, 0.034, -0.02), pc(box(0.07, 0.042, 0.075, 0.012), K, 0, 0.062, 0.185), pc(box(0.056, 0.03, 0.05, 0.01), A, 0, 0.088, 0.2), pc(box(0.074, 0.012, 0.06), SV, 0, 0.082, 0.15),
      pc(box(0.066, 0.06, 0.09, 0.014), K, 0, 0.072, -0.215), pc(box(0.05, 0.034, 0.055, 0.01), A, 0, 0.115, -0.225), pc(box(0.03, 0.012, 0.09), K, 0, 0.128, -0.28, -0.35), pc(cap(0.007, 0.13), SV, -0.05, 0.05, -0.16, Math.PI / 2 - 0.5), pc(cap(0.007, 0.13), SV, 0.05, 0.05, -0.16, Math.PI / 2 - 0.5)]), M.hard, g));
    // pančar: podplat, školjka, manšeta, jezik, zaponke, trak
    mesh(merge([pc(box(0.082, 0.02, 0.31, 0.006), K, 0, 0.058, 0.0), pc(cap(0.047, 0.15), W, 0, 0.104, 0.035, Math.PI / 2, 0, 0, 1, 1, 0.98), pc(new THREE.SphereGeometry(0.052, 14, 10), W, 0, 0.1, 0.12, 0, 0, 0, 0.98, 0.88, 1.05), pc(new THREE.SphereGeometry(0.056, 14, 10), W, 0, 0.115, -0.08, 0, 0, 0, 0.92, 1.12, 1),
      pc(new THREE.CylinderGeometry(0.0665, 0.056, 0.2, 18, 3), A, 0, 0.225, -0.034, 0.17, 0, 0, 0.94, 1, 1.1), pc(new THREE.TorusGeometry(0.066, 0.009, 6, 20), K, 0, 0.32, -0.018, Math.PI / 2 + 0.17, 0, 0, 0.94, 1.1, 1), pc(box(0.056, 0.2, 0.02, 0.008), K, 0, 0.225, 0.034, 0.24), pc(box(0.03, 0.12, 0.018, 0.006), K, 0, 0.215, -0.108, 0.1)]), M.hard, g);
    mesh(merge([[0.122, 0.09, 0.5], [0.15, 0.062, 0.32], [0.215, 0.046, 0.2], [0.272, 0.056, 0.2]].flatMap(([y, z, r]) => [pc(box(0.088, 0.009, 0.017), SV, 0, y, z, r), pc(box(0.02, 0.022, 0.03), SV, s * 0.052, y, z - 0.012, r), pc(box(0.02, 0.012, 0.024), K, -s * 0.05, y, z - 0.01, r)])), M.metal, g);
    mesh(new THREE.TorusGeometry(0.0705, 0.0115, 6, 20).rotateX(Math.PI / 2 + 0.17).scale(0.94, 1, 1.1), M.top.userData.k || (M.top.userData.k = std({ color: C.jacket2, roughness: 0.7 })), g, 0, 0.298, -0.02);
    skis.push(g);
    const thigh = new THREE.Group(), shin = new THREE.Group(); inner.add(thigh, shin);
    const tube = new SoftTube([[0, 0.088, 0.094], [0.06, 0.106, 0.122], [0.2, 0.1, 0.118], [0.38, 0.081, 0.09, 0.004], [0.48, 0.074, 0.08, 0.012], [0.56, 0.071, 0.074, 0.004], [0.7, 0.076, 0.086, -0.014], [0.84, 0.072, 0.078, -0.004], [0.92, 0.081, 0.091, 0], [1, 0.084, 0.096, 0.003]], cloth(limbTexture(C.pants, C.jacket, s, true), 0.66), inner, { rings: 30, segs: 18, w: 0.17, fold: 0.011, wr: 0.005, seed: s + 3 });
    tubes.push(tube); legs.push({ thigh, shin, s, tube });
  }
  const pelvis = new THREE.Group(); inner.add(pelvis); const torso = new THREE.Group(); torso.position.y = 0.06; pelvis.add(torso);
  const seat0 = mesh(merge([pc(cap(0.107, 0.1), C.pants, 0, -0.01, -0.012, 0, 0, Math.PI / 2, 1, 1, 1.06), pc(new THREE.SphereGeometry(0.108, 14, 10), C.pants, 0.062, -0.04, -0.045), pc(new THREE.SphereGeometry(0.108, 14, 10), C.pants, -0.062, -0.04, -0.045)]), M.soft, pelvis);
  const trunk = new SoftTube([[0, 0.172, 0.136, -0.012], [0.05, 0.181, 0.146, -0.008], [0.2, 0.172, 0.136], [0.36, 0.158, 0.12], [0.55, 0.174, 0.13, 0.004], [0.72, 0.19, 0.133, 0.004], [0.83, 0.18, 0.12, -0.004], [0.91, 0.118, 0.094, -0.004], [0.96, 0.074, 0.074, 0.006], [1, 0.068, 0.068, 0.012]], M.torso, inner, { rings: 30, segs: 26, w: 0.2, fold: 0.008, wr: 0.0045, seed: 9, flip: true });

  /* --- glava: čelada z odprtinami in brisalcem, očala s trakom, obraz, tunel --- */
  const head = new THREE.Group(); head.position.set(0, 0.63, 0.03); torso.add(head); const H = C.helmet, K = 0x181c22, sph = (r, a = 22, b = 14, ...q) => new THREE.SphereGeometry(r, a, b, ...q);
  mesh(merge([pc(sph(0.134, 26, 14, 0, TAU, 0, Math.PI * 0.56), H, 0, 0.018, -0.008, -0.06, 0, 0, 0.94, 1.04, 1.1), pc(sph(0.129, 20, 12, Math.PI * 0.86, Math.PI * 1.28, Math.PI * 0.44, Math.PI * 0.34), H, 0, 0.012, -0.012, 0, 0, 0, 0.96, 1.08, 1.06), ...[1, -1].flatMap((s) => [pc(cap(0.034, 0.05), H, s * 0.104, -0.05, 0.004, 0.12, 0, s * 0.08, 0.72, 1, 1.2), pc(box(0.012, 0.03, 0.05), K, s * 0.128, -0.05, 0.004)]),
    pc(new THREE.TorusGeometry(0.128, 0.0055, 6, 30), K, 0, 0.004, -0.006, Math.PI / 2 - 0.06, 0, 0, 0.955, 1.11, 1), ...[-0.055, 0, 0.055].flatMap((x) => [pc(box(0.017, 0.008, 0.055, 0.003), K, x, 0.152 - Math.abs(x) * 0.35, 0.03, 0.26), pc(box(0.017, 0.008, 0.055, 0.003), K, x, 0.141 - Math.abs(x) * 0.35, -0.07, -0.48)]), pc(new THREE.TorusGeometry(0.1405, 0.006, 6, 30, Math.PI * 0.86), C.jacket, 0, 0.018, -0.008, 0, Math.PI / 2, 0, 1.06, 1.0, 2.2), pc(new THREE.TorusGeometry(0.139, 0.004, 6, 30, Math.PI * 0.8), C.jacket2, 0.03, 0.016, -0.01, 0, Math.PI / 2, 0, 1.05, 0.985, 1.6)]), M.hard, head);
  const face = mesh(merge([pc(sph(0.1, 16, 12), 0xdba883, 0, -0.022, 0.014, 0, 0, 0, 0.92, 1.1, 1), pc(cap(0.014, 0.022), 0xd59f79, 0, -0.045, 0.116, 0.35), pc(sph(0.076, 16, 10), C.jacket2, 0, -0.082, 0.042, 0, 0, 0, 0.98, 0.72, 0.95)]), M.soft, head);
  mesh(merge([pc(cap(0.068, 0.03), C.jacket2, 0, -0.112, 0.014, 0.2, 0, 0, 1.02, 1, 1.12),
    pc(new THREE.TorusGeometry(0.1335, 0.012, 6, 34, Math.PI * 1.35), K, 0, 0.004, -0.008, Math.PI / 2, 0, Math.PI * 0.825 + Math.PI, 0.965, 1.13, 1.5), pc(sph(0.124, 20, 8, Math.PI * 0.14, Math.PI * 0.72, Math.PI * 0.4, Math.PI * 0.25), K, 0, 0.002, 0.012, 0, 0, 0, 0.93, 1.05, 1.04)]), M.soft, head);
  mesh(sph(0.125, 24, 10, Math.PI * 0.165, Math.PI * 0.67, Math.PI * 0.425, Math.PI * 0.195), M.lens, head, 0, 0.002, 0.014).scale.set(0.94, 1.06, 1.05);
  /* --- nahrbtnik samo za prosto smuko --- */
  const pack = new THREE.Group(); torso.add(pack);
  mesh(merge([pc(box(0.235, 0.35, 0.1, 0.05), C.jacket2, 0, 0.27, -0.185, 0.03), pc(box(0.18, 0.15, 0.05, 0.035), C.jacket, 0, 0.19, -0.25), pc(box(0.2, 0.05, 0.09, 0.02), K, 0, 0.45, -0.175, 0.15), pc(cap(0.006, 0.12), 0xd8dde3, 0, 0.27, -0.274, 0, 0, Math.PI / 2), ...[1, -1].map((s) => pc(box(0.036, 0.35, 0.013, 0.005), K, s * 0.1, 0.3, 0.137, -0.07, 0, s * 0.05))]), M.soft, pack);

  for (const s of [1, -1]) {
    const shoulder = new THREE.Group(), elbow = new THREE.Group(), hand = new THREE.Group(); shoulder.position.set(s * 0.185, 0.405, 0); torso.add(shoulder); elbow.position.y = -0.28; shoulder.add(elbow); hand.position.y = -0.27; elbow.add(hand);
    const tube = new SoftTube([[0, 0.05, 0.055], [0.05, 0.075, 0.083], [0.14, 0.076, 0.085], [0.36, 0.062, 0.067], [0.5, 0.058, 0.062, -0.004], [0.62, 0.058, 0.061], [0.85, 0.049, 0.051], [0.95, 0.053, 0.055], [1, 0.05, 0.052]], cloth(limbTexture(C.jacket, C.jacket2, s, false)), inner, { rings: 26, segs: 14, w: 0.17, fold: 0.011, wr: 0.005, seed: s + 6 });
    // rokavica s prsti okoli ročaja
    const G = C.gloves; mesh(merge([pc(new THREE.CylinderGeometry(0.05, 0.041, 0.09, 16), G, 0, 0.034, 0), pc(new THREE.TorusGeometry(0.0445, 0.007, 6, 18), C.jacket, 0, 0.008, 0, Math.PI / 2), pc(sph(0.043, 14, 10), G, 0, -0.018, 0, 0, 0, 0, 1, 1.05, 0.9)]), M.soft, hand);
    const fist = new THREE.Group(); hand.add(fist); fist.position.y = -0.034; const gl = [pc(box(0.074, 0.094, 0.034, 0.014), G, 0, 0.002, -0.03), pc(box(0.05, 0.058, 0.012, 0.005), C.jacket, 0, 0.004, -0.051), pc(cap(0.0145, 0.03), G, -s * 0.012, 0.052, 0.018, 0.2, 0, s * 1.15)];
    for (let i = 0; i < 4; i++) { const y = 0.034 - i * 0.0225, r = 0.0285 - (i === 3 ? 0.003 : 0); gl.push(pc(new THREE.TorusGeometry(r, 0.0128, 7, 12, Math.PI * 1.25), G, 0, y, 0, Math.PI / 2, 0, -Math.PI * 0.12, 1, 1, 1)); }
    mesh(merge(gl), M.soft, fist);
    // palica: ukrivljena cev, ročaj, pašček, krpljica
    const pole = new THREE.Group(); pole.position.y = -0.034; hand.add(pole); const cv = new THREE.CatmullRomCurve3([[0, 0.05, 0], [0, -0.16, 0], [0, -0.42, 0.028], [0, -0.75, 0.022], [0, -1.06, 0]].map((q) => new THREE.Vector3(...q)));
    mesh(merge([pc(new THREE.TubeGeometry(cv, 18, 0.0088, 7), C.poles, 0, 0, 0), pc(new THREE.ConeGeometry(0.006, 0.05, 6), 0x9aa3ad, 0, -1.08, 0, Math.PI)]), M.metal, pole);
    mesh(merge([pc(cap(0.0155, 0.1), K, 0, -0.005, 0), pc(sph(0.02, 10, 8), K, 0, 0.062, 0), pc(new THREE.TorusGeometry(0.03, 0.0045, 4, 14), K, 0, 0.035, -0.022, 0, Math.PI / 2), pc(new THREE.CylinderGeometry(0.012, 0.034, 0.02, 12), C.jacket, 0, -0.985, 0), pc(new THREE.CylinderGeometry(0.0105, 0.0105, 0.16, 8), C.jacket, 0, -0.3, 0.017, -0.11)]), M.soft, pole);
    tubes.push(tube); arms.push({ shoulder, elbow, hand, pole, fist, s, tube }); gear.push(pole);
  }
  // kozarec in sendvič za postanek na Plaži
  const cup = new THREE.Group(), food = new THREE.Group(), HD = arms[1].hand;
  mesh(merge([pc(new THREE.CylinderGeometry(0.045, 0.036, 0.11, 16), 0xf4f6f9, 0, -0.02, 0.075), pc(new THREE.CylinderGeometry(0.041, 0.041, 0.006, 14), 0x7a3b1c, 0, 0.033, 0.075)]), M.hard, cup);
  mesh(merge([pc(sph(0.066, 16, 8, 0, TAU, 0, Math.PI / 2), 0xc98436, 0, 0, 0.09), pc(new THREE.CylinderGeometry(0.07, 0.07, 0.02, 16), 0x4e7a34, 0, -0.006, 0.09), pc(new THREE.CylinderGeometry(0.064, 0.06, 0.03, 16), 0x5a2f1b, 0, -0.03, 0.09), pc(new THREE.CylinderGeometry(0.064, 0.056, 0.026, 16), 0xc98436, 0, -0.058, 0.09)]), M.soft, food);
  HD.add(cup, food); cup.visible = food.visible = false; cup.rotation.x = food.rotation.x = 1.75;

  const X0 = new THREE.Vector3(), X1 = new THREE.Vector3(), P0 = new THREE.Vector3(), P1 = new THREE.Vector3(), P2 = new THREE.Vector3(), MT = new THREE.Matrix4(), MS = new THREE.Matrix4(), ME = new THREE.Matrix4();
  /** Koža sledi kostem: kliči po vsaki spremembi drže */
  let real = null; const MSs = [new THREE.Matrix4(), new THREE.Matrix4()], MEs = [new THREE.Matrix4(), new THREE.Matrix4()];
  const flesh = () => {
    pelvis.updateMatrix(); torso.updateMatrix(); MT.multiplyMatrices(pelvis.matrix, torso.matrix);
    if (real) { arms.forEach((A, i) => { A.fist.rotation.x = A.pole.visible ? A.pole.rotation.x : 1.35; A.shoulder.updateMatrix(); A.elbow.updateMatrix(); MSs[i].multiplyMatrices(MT, A.shoulder.matrix); MEs[i].multiplyMatrices(MSs[i], A.elbow.matrix); }); real.pose(MT, MSs, MEs); return; }
    const bend = clamp(torso.rotation.x, 0, 1.3);
    trunk.set(P0.set(0, -0.075, -0.004).applyMatrix4(pelvis.matrix), P1.set(0, 0.17 + bend * 0.02, -0.012 - bend * 0.045).applyMatrix4(MT), P2.set(0, 0.555, 0.004).applyMatrix4(MT), X0.setFromMatrixColumn(pelvis.matrix, 0), X1.setFromMatrixColumn(MT, 0));
    for (const L of legs) { const k = L.shin.position; X0.set(1, 0, 0).applyQuaternion(L.thigh.quaternion); X1.set(1, 0, 0).applyQuaternion(L.shin.quaternion); P2.set(0, -0.385 * L.shin.scale.y, 0.004).applyQuaternion(L.shin.quaternion).add(k); L.tube.set(P0.copy(L.thigh.position), P1.copy(k), P2, X0, X1); }
    for (const A of arms) { A.fist.rotation.x = A.pole.visible ? A.pole.rotation.x : 1.35; A.shoulder.updateMatrix(); A.elbow.updateMatrix(); MS.multiplyMatrices(MT, A.shoulder.matrix); ME.multiplyMatrices(MS, A.elbow.matrix); A.tube.set(P0.set(-A.s * 0.012, 0.02, 0).applyMatrix4(MS), P1.setFromMatrixPosition(ME), P2.set(0, -0.262, 0).applyMatrix4(ME), X0.setFromMatrixColumn(MS, 0), X1.setFromMatrixColumn(ME, 0)); }
  };
  const all = [M.hard, M.soft, M.metal, M.lens, M.top, M.edge, M.torso, ...tubes.map((q) => q.mesh.material)];
  const out = { gear, props: { cup, food }, root, tilt, body, inner, skis, legs, pelvis, torso, head, arms, materials: M, flesh, pack,
    /** Tekma: štartna številka namesto nahrbtnika */
    race(n) { if (n && !M.bib) { M.bib = M.torso.clone(); M.bib.map = jacketTexture(C, n); M.bib.envMap = M.torso.envMap; M.bib.map.wrapS = THREE.RepeatWrapping; all.push(M.bib); } trunk.mesh.material = n ? M.bib : M.torso; if (real) real.torso.material = trunk.mesh.material; pack.visible = !n; },
    /** Odsev neba in snega na opremi */
    env(tex, k) { for (const m of all) { if (m.envMap !== tex) { m.envMap = tex; m.needsUpdate = true; } m.envMapIntensity = k * (m === M.lens ? 1.5 : 1); } },
    /** Pravo telo zamenja cevi, ko so podatki naloženi */
    real(ab) { if (real || !ab) return; const leg = legs.map((q) => q.tube.mesh.material), arm = arms.map((q) => q.tube.mesh.material); real = skierBody(ab, out, { torsoMat: () => trunk.mesh.material, leg, arm }); all.push(...real.mats); for (const q of [...tubes, trunk]) q.mesh.visible = false; face.visible = seat0.visible = false; flesh(); }, get hasReal() { return !!real; } };
  return out;
}

/** Nasprotnik: isti smučar v preži, zapečen v eno geometrijo */
function bakeSkier(S) {
  S.root.updateMatrixWorld(true); const inv = S.root.matrixWorld.clone().invert(), P = [], N = [], q = new THREE.Matrix3(), m = new THREE.Matrix4(), v = new THREE.Vector3();
  S.root.traverse((o) => { if (!o.isMesh) return; for (let u = o; u && u !== S.root; u = u.parent) if (!u.visible) return; let g = o.geometry; if (o.isSkinnedMesh) { const b = new THREE.BufferGeometry(), a = new Float32Array(g.attributes.position.count * 3); o.skeleton.update(); for (let i = 0; i < a.length / 3; i++) { v.fromBufferAttribute(g.attributes.position, i); o.applyBoneTransform(i, v); v.toArray(a, i * 3); } b.setAttribute("position", new THREE.BufferAttribute(a, 3)); b.setIndex(g.index); b.computeVertexNormals(); g = b; } const p = g.attributes.position, n = g.attributes.normal, ix = g.index; m.multiplyMatrices(inv, o.matrixWorld); q.getNormalMatrix(m); for (let i = 0, c = ix ? ix.count : p.count; i < c; i++) { const k = ix ? ix.getX(i) : i; v.fromBufferAttribute(p, k).applyMatrix4(m); P.push(v.x, v.y, v.z); v.fromBufferAttribute(n, k).applyMatrix3(q).normalize(); N.push(v.x, v.y, v.z); } });
  const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(P, 3)); g.setAttribute("normal", new THREE.Float32BufferAttribute(N, 3)); return g;
}
