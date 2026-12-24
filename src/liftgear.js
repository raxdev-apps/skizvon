/* =====================================================================
   OPREMA ŽIČNIC: gondola, sedeži z blazinami, glave stebrov z valji,
   smučarji na sedežih. Zaobljene oblike, snovi določi PM(snov, kos).
   ===================================================================== */
/** Zelo temna barva dobi toliko svetlobe, da se vidi oblika */
const liftDark = (h) => { const c = new THREE.Color(h), m = Math.max(c.r, c.g, c.b); if (m < 0.075) c.lerp(_mk.setRGB(0.1, 0.11, 0.125), 0.75); return c.getHex(); };
const pipe = (pts, r, hex, segs = 7, mt = 8) => { const F = new Flesh(1); F.tube([[...pts[0], r * 0.05, r * 0.05], ...pts.map((p) => [...p, r, r]), [...pts[pts.length - 1], r * 0.05, r * 0.05]], hex, segs); return PM(mt, F.geo()); };
/** Mehko zaobljen kvader (superelipsoid) */
function softBox(w, h, d, hex, mt, e = 0.32, nu = 12, nv = 7) {
  const F = new Flesh(1), P0 = [], N0 = [], pw = (v, k) => Math.sign(v) * Math.pow(Math.abs(v), k);
  for (let i = 0; i <= nv; i++) { const a = -Math.PI / 2 + (i / nv) * Math.PI, ca = Math.cos(a), sa = Math.sin(a); for (let j = 0; j <= nu; j++) { const b = ((j + 0.5) / nu) * G_TAU, cb = Math.cos(b), sb = Math.sin(b); P0.push([w / 2 * pw(ca, e) * pw(cb, e), h / 2 * pw(sa, e), d / 2 * pw(ca, e) * pw(sb, e)]); const n = [pw(ca, 2 - e) * pw(cb, 2 - e) / w, pw(sa, 2 - e) / h, pw(ca, 2 - e) * pw(sb, 2 - e) / d], l = Math.hypot(...n) || 1; N0.push(n.map((v) => v / l)); } }
  F.grid(P0, N0, nv + 1, nu, hex); return PM(mt, F.geo());
}
/** Lupina iz zaobljenih prerezov [y, širina, globina]; a0..a1 = del oboda */
function shell(rows, hex, mt, { n = 28, e = 0.42, a0 = 0, a1 = 1, off = 0 } = {}) {
  if (rows[0][0] > rows[rows.length - 1][0]) rows = [...rows].reverse();
  const F = new Flesh(1), P0 = [], N0 = [], pw = (v, k) => Math.sign(v) * Math.pow(Math.abs(v), k), m = rows.length;
  rows.forEach(([y, w, d], i) => { const A = rows[Math.max(0, i - 1)], B = rows[Math.min(m - 1, i + 1)], dy = B[0] - A[0] || 1e-4, sl = -(B[1] - A[1]) / 2 / dy; for (let j = 0; j <= n; j++) { const t = (a0 + (a1 - a0) * (j / n)) * G_TAU, c = Math.cos(t), s = Math.sin(t); P0.push([(w / 2 + off) * pw(c, e), y, (d / 2 + off) * pw(s, e)]); const nn = [pw(c, 2 - e), clamp(sl, -4, 4), pw(s, 2 - e)], l = Math.hypot(...nn) || 1; N0.push(nn.map((v) => v / l)); } });
  F.grid(P0, N0, m, n, hex); return PM(mt, F.geo());
}
/** Gondola za osem oseb; prijemalka v y = 0 */
function gondolaGeo(cabin) {
  cabin = liftDark(cabin); const D = 0x343a42, S = 0x9aa3ad, p = [];
  p.push(softBox(0.3, 0.26, 0.62, D, 10), pipe([[0.0, 0.02, -0.34], [0, 0.02, 0.34]], 0.05, S), pipe([[0, -0.05, 0], [0.16, -0.3, 0], [0.2, -0.7, 0], [0.12, -1.08, 0], [0, -1.24, 0], [0, -1.46, 0]], 0.055, S, 9), softBox(0.5, 0.14, 0.9, D, 10));
  p[p.length - 1].translate(0, -1.44, 0);
  p.push(shell([[-1.44, 0.3, 0.3], [-1.47, 1.2, 1.1], [-1.54, 1.72, 1.6], [-1.64, 1.9, 1.78], [-1.72, 1.94, 1.82]], cabin, 18), shell([[-1.72, 1.95, 1.83], [-1.8, 1.95, 1.83]], D, 10));                 // streha in tesnilo
  p.push(shell([[-2.62, 1.99, 1.87], [-2.74, 2.0, 1.88], [-3.1, 1.99, 1.87], [-3.36, 1.93, 1.81], [-3.5, 1.78, 1.66], [-3.56, 1.5, 1.4], [-3.57, 0.05, 0.05]].reverse(), cabin, 18), shell([[-2.68, 2.0, 1.88], [-2.6, 2.0, 1.88]], D, 10, { off: 0.012 }), shell([[-3.42, 1.9, 1.78], [-3.34, 1.96, 1.84]], D, 13, { off: 0.03 }));
  for (const [x, z] of [[0.86, 0.8], [-0.86, 0.8], [0.86, -0.8], [-0.86, -0.8]]) p.push(pipe([[x, -2.66, z], [x * 0.985, -2.2, z * 0.985], [x * 0.965, -1.74, z * 0.965]], 0.045, D, 6, 10));
  for (const s of [-1, 1]) {
    for (const x of [-0.42, 0, 0.42]) p.push(pipe([[x, -3.42, s * 0.94], [x, -2.6, s * 0.95], [x, -1.74, s * 0.92]], x ? 0.026 : 0.016, D, 5, 10));                     // vrata
    p.push(softBox(1.5, 0.12, 0.42, 0x2b3038, 14, 0.4, 10, 5).translate(0, -3.02, s * 0.5), softBox(1.5, 0.5, 0.1, 0x2b3038, 14, 0.4, 10, 5).translate(0, -2.66, s * 0.7));
    // nosilec za smuči z dvema paroma
    p.push(softBox(0.1, 0.16, 0.95, S, 8, 0.4, 8, 4).translate(s * 1.04, -2.72, 0), softBox(0.12, 0.2, 0.95, S, 8, 0.4, 8, 4).translate(s * 1.04, -3.3, 0));
    for (const [z, c] of [[-0.25, 0xc8232f], [-0.12, 0xc8232f], [0.2, 0x2f6fd0], [0.33, 0x2f6fd0]]) p.push(PM(10, P(Box(0.035, 1.72, 0.085), c, s * 1.09, -2.6, z)));
  }
  return mergeGeos(p);
}
const gondolaGlass = () => { const g = shell([[-2.64, 1.95, 1.83], [-2.2, 1.93, 1.81], [-1.76, 1.9, 1.78]], 0xffffff, 0); g.deleteAttribute("color"); return g; };
/** Sedežnica: okvir iz cevi, blazine za vsakega posebej, varovalo z naslonom za smuči */
function chairGeo(seats, V, heated) {
  const H = V.hang, w = seats * 0.6 + 0.1, D = 0x23282e, S = 0x9aa3ad, sc = liftDark(V.seatColor), p = [], y = -H, lux = seats > 2;
  p.push(softBox(0.26, 0.24, 0.5, D, 10), pipe([[0, 0.02, -0.28], [0, 0.02, 0.28]], 0.045, S), pipe([[0, -0.05, 0], [0, -0.35, -0.12], [0, -H * 0.55, -0.42], [0, y + 0.62, -0.46], [0, y + 0.42, -0.42]], lux ? 0.06 : 0.042, S, 9));
  // hrbtni in sedežni nosilec
  p.push(pipe([[-w / 2, y + 0.5, -0.37], [w / 2, y + 0.5, -0.37]], 0.036, S), pipe([[-w / 2, y - 0.12, -0.22], [w / 2, y - 0.12, -0.22]], 0.036, S), pipe([[-w / 2, y - 0.1, 0.3], [w / 2, y - 0.1, 0.3]], 0.026, S));
  for (let i = 0; i <= (lux ? 2 : 1); i++) { const x = lerp(-w / 2, w / 2, i / (lux ? 2 : 1)); p.push(pipe([[x, y + 0.62, -0.4], [x, y + 0.2, -0.34], [x, y - 0.1, -0.24], [x, y - 0.12, 0.1], [x, y - 0.09, 0.34]], 0.03, S)); }
  for (let i = 0; i < seats; i++) { const x = (i - (seats - 1) / 2) * 0.6;
    p.push(softBox(0.57, 0.13, 0.54, sc, 14, 0.36, 12, 6).translate(x, y - 0.02, 0.08)); const b = softBox(0.57, lux ? 0.74 : 0.52, 0.12, sc, 14, 0.36, 12, 6); b.rotateX(-0.16); p.push(b.translate(x, y + (lux ? 0.4 : 0.32), -0.26));
    if (heated) p.push(softBox(0.4, 0.03, 0.34, 0xb5431c, 14, 0.4, 8, 4).translate(x, y + 0.05, 0.1)); }
  // varovalo
  const bx = w / 2 + 0.05; for (const s of [-1, 1]) p.push(pipe([[s * bx, y + 0.42, -0.36], [s * bx, y + 0.46, 0.1], [s * bx, y + 0.34, 0.44], [s * bx, y + 0.3, 0.48]], 0.024, S));
  p.push(pipe([[-bx, y + 0.3, 0.48], [bx, y + 0.3, 0.48]], 0.03, D, 7, 14));
  for (let i = 0; i < Math.ceil(seats / 2); i++) { const x = (i - (Math.ceil(seats / 2) - 1) / 2) * 1.2; p.push(pipe([[x, y + 0.3, 0.48], [x, y - 0.1, 0.62], [x, y - 0.52, 0.52]], 0.02, S), pipe([[x - 0.34, y - 0.52, 0.52], [x + 0.34, y - 0.52, 0.52]], 0.024, S)); }
  return mergeGeos(p);
}
/** Glava stebra: prečnik, bateriji valjev, pohodni mostiček z ograjo */
function towerHead(gauge, color) {
  const D = 0x23282e, S = 0x9aa3ad, p = [], g2 = gauge / 2;
  p.push(PM(8, P(Box(gauge + 0.9, 0.42, 0.42), color, 0, 0, 0)), PM(8, P(Box(0.7, 0.8, 0.7), color, 0, -0.1, 0)), PM(8, P(Box(gauge * 0.6, 0.14, 0.14), S, 0, 1.15, 0)));
  for (const s of [-1, 1]) {
    p.push(PM(8, P(Box(0.14, 1.2, 0.14), S, s * gauge * 0.28, 0.6, 0)), PM(8, P(Box(0.26, 0.5, 0.3), color, s * g2, -0.05, 0)), PM(10, P(Box(0.1, 0.16, 2.9), D, s * (g2 - 0.12), -0.12, 0)), PM(10, P(Box(0.1, 0.16, 2.9), D, s * (g2 + 0.12), -0.12, 0)));
    for (let i = 0; i < 6; i++) { const z = (i - 2.5) * 0.5; p.push(PM(10, P(Cyl(0.2, 0.2, 0.13, 14), 0x15181c, s * g2, -0.2, z, 0, 0, Math.PI / 2)), PM(8, P(Cyl(0.1, 0.1, 0.16, 8), S, s * g2, -0.2, z, 0, 0, Math.PI / 2))); }
    const X = s * (g2 + 0.62); p.push(PM(16, P(Box(0.52, 0.05, 3), 0x7f868e, X, -0.42, 0)));
    for (const h of [0.15, 0.6]) p.push(PM(8, P(Box(0.04, 0.04, 3), 0xe2b426, X + s * 0.25, h, 0))); for (const z of [-1.48, -0.5, 0.5, 1.48]) p.push(PM(8, P(Box(0.04, 1.05, 0.04), 0xe2b426, X + s * 0.25, 0.1, z)));
  }
  return mergeGeos(p);
}
/** Sedeči smučar s smučmi, izvor = blazina */
function riderReal() {
  const Y = -0.5, b = guestGeo(1.5, 0.8), h = headGeo(true, 0.8, true); b.translate(0, Y, -0.02); h.translate(0, Y, -0.02); b.userData.mt = h.userData.mt = undefined;
  const k = []; for (const s of [-1, 1]) { const g = mergeGeos([PM(10, P(Box(0.085, 0.018, 1.35), 0x22262c, 0, 0, 0.12)), PM(10, P(Box(0.085, 0.018, 0.2), 0x22262c, 0, 0.035, 0.87, -0.35)), PM(10, P(Box(0.07, 0.05, 0.3), 0x5b6573, 0, 0.03, 0.02))]); g.rotateX(0.14); g.translate(s * 0.13, Y + 0.0, 0.46); k.push(g); }
  const poles = [-1, 1].map((s) => pipe([[s * 0.07, Y + 0.58, 0.3], [s * 0.1, Y + 0.05, 0.62]], 0.008, 0x9aa0a8, 5)); const g = mergeGeos([b, h, ...k, ...poles]); g.userData.guest = true; return g;
}
/** Smučar na progi: počep, palice, smuči */
function skierReal() {
  const b = guestGeo(4, 0.8), h = headGeo(false, 0.8, true); h.applyMatrix4(new THREE.Matrix4().makeRotationX(0.12)); h.translate(0, -0.27, 0.16);
  const k = []; for (const s of [-1, 1]) k.push(PM(10, P(Box(0.085, 0.018, 1.5), 0x22262c, s * 0.14, 0.012, 0.08)), PM(10, P(Box(0.085, 0.018, 0.2), 0x22262c, s * 0.14, 0.045, 0.91, -0.35)), PM(10, P(Box(0.07, 0.04, 0.32), 0x5b6573, s * 0.14, 0.04, 0.02)), pipe([[s * 0.36, 0.86, 0.4], [s * 0.42, 0.18, -0.25]], 0.009, 0x9aa0a8, 5));
  const g = mergeGeos([b, h, ...k]); g.userData.guest = true; return g;
}
/** Barva avta samo na laku; luči, gume, platišča in tablice ohranijo svojo */
function carPaintMat(vc) {
  const m = vc.clone(); m.onBeforeCompile = (sh, r) => { vc.onBeforeCompile(sh, r); sh.vertexShader = sh.vertexShader.replace("#include <color_vertex>", `#include <color_vertex>
    #if defined(USE_INSTANCING_COLOR) && defined(USE_COLOR)
      if (min(color.r, min(color.g, color.b)) < 0.985) vColor = color;
    #endif`); }; m.customProgramCacheKey = () => "carpaint-1"; return m;
}
/** Bližnji ljudje: nekaj podrobnih postav, ki zamenjajo preproste v bližini kamere */
Object.assign(World3D.prototype, {
  _nearBegin() {
    if (!this.renderer) return; if (!this._near) { const cap = { 2500: 0, 7000: 16, 14000: 40, 24000: 70 }[this.q.trees] || 16; this._near = [riderReal, skierReal, carGeometry].map((f) => { const m = new THREE.InstancedMesh(f(), f === carGeometry ? carPaintMat(this.mats.vc) : this.mats.guest, Math.max(1, cap)); m.frustumCulled = false; m.count = 0; m.castShadow = this.renderer.shadowMap.enabled; m.setColorAt(0, _c.set(0xffffff)); this.scene.add(m); return { m, n: 0, cap }; }); }
    for (const q of this._near) q.n = 0;
  },
  /** true: narisan podrobno, preprosti naj izgine */
  _nearPut(kind, M, col) {
    const q = this._near && this._near[kind]; if (!q || q.n >= q.cap) return false; const e = M.elements, c = this.camera.position; if ((e[12] - c.x) ** 2 + (e[13] - c.y) ** 2 + (e[14] - c.z) ** 2 > (kind === 2 ? 14000 : this.skiFocus ? 3000 : 2200)) return false;
    q.m.setMatrixAt(q.n, M); q.m.setColorAt(q.n++, col); return true;
  },
  _nearEnd() { if (this._near) for (const q of this._near) { q.m.count = q.n; q.m.visible = q.n > 0; if (q.n) { q.m.instanceMatrix.needsUpdate = true; q.m.instanceColor.needsUpdate = true; } } }
});
