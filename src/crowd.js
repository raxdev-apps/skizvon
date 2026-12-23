/* =====================================================================
   GOSTJE: gladke postave iz zveznih cevi v več držah. Vsak dobi svojo bundo,
   hlače, kapo, lase in polt; barve izbere senčilnik, zato je vse en izris.
   ===================================================================== */
const G_TAU = Math.PI * 2;
const GC = { pants: 0x2c3038, hat: 0x9b2226, helm: 0x8f2a2e, hair: 0x4a2f1c, long: 0x4b301d, skin: 0xe2b795, white: 0xffffff, glove: 0x1c1f24, boot: 0x3b4048, lens: 0x15171c, trim: 0xf1ece2, beer: 0xf2c14a };
const G_JACK = [0xc62f3c, 0xe2722c, 0x23897d, 0x24465a, 0xc99a2e, 0x2f6fd0, 0x6a3bb0, 0xc7326e, 0x3aa38f, 0xe9ebee, 0x202226, 0x8c5a3c, 0x1f93b8, 0x7d1f28, 0x5b7a45, 0x9aa4b2];
class Flesh {
  constructor(q = 1) { this.p = []; this.n = []; this.c = []; this.t = []; this.q = q; this.k = new THREE.Color(); }
  grid(P, N, R, S, hex) { this.k.setHex(hex); const { r, g, b } = this.k, mt = hex === GC.white || hex === GC.pants || hex === GC.hat ? 13 : hex === GC.glove || hex === GC.boot ? 14 : 0; for (let i = 0; i < R - 1; i++) for (let j = 0; j < S; j++) { const a = i * (S + 1) + j, d = a + S + 1; for (const v of [a, d, a + 1, a + 1, d, d + 1]) { this.p.push(...P[v]); this.n.push(...N[v]); this.c.push(r, g, b); this.t.push(mt); } } }
  /** path: [x, y, z, rx, rz] */
  tube(path, hex, segs = 8) {
    segs = Math.max(5, Math.round(segs * this.q)); const P = [], N = [], m = path.length, A = path[0], B = path[m - 1], dx = B[0] - A[0], l0 = Math.hypot(dx, B[1] - A[1], B[2] - A[2]) || 1, ref = Math.abs(dx / l0) > 0.8 ? [0, 0, 1] : [1, 0, 0];
    for (let i = 0; i < m; i++) {
      const a = path[Math.max(0, i - 1)], b = path[Math.min(m - 1, i + 1)]; let d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]]; const l = Math.hypot(...d) || 1; d = d.map((v) => v / l);
      const t = ref[0] * d[0] + ref[1] * d[1] + ref[2] * d[2]; let X = ref.map((v, k) => v - d[k] * t); const lx = Math.hypot(...X) || 1; X = X.map((v) => v / lx); const Z = [X[1] * d[2] - X[2] * d[1], X[2] * d[0] - X[0] * d[2], X[0] * d[1] - X[1] * d[0]], [x, y, z, rx, rz = rx] = path[i], tp = (a[3] - b[3]) / l;
      for (let j = 0; j <= segs; j++) { const w = (j / segs) * G_TAU, c = Math.cos(w), s = Math.sin(w); P.push([0, 1, 2].map((k) => [x, y, z][k] + X[k] * c * rx + Z[k] * s * rz)); let n = [0, 1, 2].map((k) => X[k] * c * rz + Z[k] * s * rx); const ln = Math.hypot(...n) || 1; n = n.map((v, k) => v / ln + d[k] * clamp(tp, -1.5, 1.5)); const l2 = Math.hypot(...n) || 1; N.push(n.map((v) => v / l2)); }
    }
    this.grid(P, N, m, segs, hex); return this;
  }
  ball(x, y, z, rx, ry, rz, hex, t0 = 0, t1 = 1, segs = 10) {
    segs = Math.max(6, Math.round(segs * this.q)); const R = Math.max(4, Math.round(segs * 0.7 * (t1 - t0)) + 1), P = [], N = [];
    for (let i = 0; i < R; i++) { const f = Math.PI * (1 - lerp(t0, t1, i / (R - 1))); for (let j = 0; j <= segs; j++) { const w = (j / segs) * G_TAU, s = Math.sin(f), e = [Math.cos(w) * s, Math.cos(f), Math.sin(w) * s]; P.push([x + e[0] * rx, y + e[1] * ry, z + e[2] * rz]); const n = [e[0] / rx, e[1] / ry, e[2] / rz], l = Math.hypot(...n) || 1; N.push(n.map((v) => v / l)); } }
    this.grid(P, N, R, segs, hex); return this;
  }
  geo() { const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute("normal", new THREE.Float32BufferAttribute(this.n, 3)); g.setAttribute("color", new THREE.Float32BufferAttribute(this.c, 3)); g.computeBoundingSphere(); const A = new Float32Array(this.p.length / 3 * 2); for (let i = 0; i < A.length; i += 2) { A[i] = this.t[i / 2]; A[i + 1] = 20; } g.setAttribute("aM", new THREE.BufferAttribute(A, 2)); g.userData.guest = true; return g; }
  /** nagib vsega od kosa naprej okoli točke (y, z) */
  tilt(from, y, z, a) { const c = Math.cos(a), s = Math.sin(a); for (let i = from; i < this.p.length; i += 3) { const Y = this.p[i + 1] - y, Z = this.p[i + 2] - z, ny = this.n[i + 1], nz = this.n[i + 2]; this.p[i + 1] = y + Y * c - Z * s; this.p[i + 2] = z + Y * s + Z * c; this.n[i + 1] = ny * c - nz * s; this.n[i + 2] = ny * s + nz * c; } }
}
/** drža: 0 s kozarcem · 1 klepet, roka v žepu · 2 roke v zrak · 3 sedi (izvor = tla pod klopjo) */
function guestGeo(pose = 0, q = 1) {
  const F = new Flesh(q), W = GC.white, sit = pose === 3 || pose === 1.5, ski = pose === 4, H = sit ? 0.56 : ski ? 0.74 : 0.9, dy = H - 0.9;
  for (const s of [-1, 1]) {
    const x = s * 0.095, f = pose === 1 ? (s > 0 ? 0.07 : -0.03) : pose === 2 ? s * 0.05 : s * 0.02, w = s * (pose === 2 ? 0.16 : 0.125);
    if (sit) F.tube([[x * 0.95, H, -0.05, 0.075], [x * 1.1, H + 0.012, 0.12, 0.09], [x * 1.4, H + 0.02, 0.32, 0.084], [x * 1.45, H - 0.02, 0.43, 0.078], [x * 1.45, H - 0.12, 0.465, 0.07], [x * 1.4, 0.26, 0.45, 0.066], [x * 1.4, 0.17, 0.44, 0.078]], GC.pants);
    else if (ski) F.tube([[x, H + 0.02, -0.1, 0.08, 0.09], [x * 1.1, H - 0.07, -0.04, 0.092, 0.1], [x * 1.35, 0.56, 0.12, 0.08], [x * 1.45, 0.48, 0.17, 0.074], [x * 1.45, 0.38, 0.13, 0.07], [x * 1.45, 0.24, 0.05, 0.068], [x * 1.45, 0.16, 0.02, 0.082]], GC.pants);
    else F.tube([[x * 0.9, 0.9, 0, 0.07, 0.08], [x, 0.79, 0.004, 0.084, 0.095], [lerp(x, w, 0.5), 0.6, f * 0.5 + 0.012, 0.08], [w, 0.47, f * 0.8 + 0.022, 0.069, 0.075], [w, 0.36, f, 0.068, 0.076], [w, 0.24, f, 0.067, 0.074], [w, 0.16, f, 0.08, 0.086]], GC.pants);
    const bx = sit ? x * 1.4 : ski ? x * 1.45 : w, bz = sit ? 0.44 : ski ? 0.02 : f; F.tube([[bx, 0.27, bz, 0.05], [bx, 0.26, bz, 0.07], [bx, 0.12, bz, 0.062, 0.075], [bx, 0.05, bz, 0.055, 0.08]], GC.boot, 7); F.ball(bx, 0.045, bz + 0.075, 0.056, 0.055, 0.145, GC.boot, 0.08, 1, 8); F.ball(bx, 0.012, bz + 0.07, 0.062, 0.022, 0.155, GC.trim, 0, 1, 7);
  }
  // bunda: rob, pas, prsi, ramena, ovratnik
  const t = sit ? 0.03 : 0, up = F.p.length;
  F.tube([[0, 0.79 + dy, 0.004, 0.15, 0.11], [0, 0.785 + dy, 0.004, 0.195, 0.15], [0, 0.82 + dy, 0.004, 0.2, 0.155], [0, 0.93 + dy, 0.004, 0.188, 0.142], [0, 1.02 + dy, 0.008 + t, 0.186, 0.142], [0, 1.16 + dy, 0.014 + t, 0.202, 0.152], [0, 1.28 + dy, 0.01 + t, 0.21, 0.15], [0, 1.37 + dy, t, 0.2, 0.128], [0, 1.425 + dy, -0.004 + t, 0.15, 0.1], [0, 1.455 + dy, t, 0.085, 0.08], [0, 1.52 + dy, 0.008 + t, 0.08, 0.082], [0, 1.525 + dy, 0.008 + t, 0.062, 0.064]], W, 14);
  F.tube([[-0.0, 0.83 + dy, 0.153, 0.007, 0.007], [0, 1.02 + dy, 0.148 + t, 0.007], [0, 1.2 + dy, 0.163 + t, 0.007], [0, 1.4 + dy, 0.115 + t, 0.007], [0, 1.5 + dy, 0.088 + t, 0.007]], GC.glove, 5);      // zadrga
  F.tube([[-0.21, 1.17 + dy, 0.02 + t, 0.001, 0.001], [-0.2, 1.17 + dy, 0.05 + t, 0.011, 0.011], [-0.12, 1.168 + dy, 0.142 + t, 0.011, 0.011], [0, 1.166 + dy, 0.168 + t, 0.011], [0.12, 1.168 + dy, 0.142 + t, 0.011], [0.2, 1.17 + dy, 0.05 + t, 0.011], [0.21, 1.17 + dy, 0.02 + t, 0.001]], GC.trim, 5);
  F.ball(0, 1.41 + dy, -0.095 + t, 0.115, 0.075, 0.06, W, 0, 1, 9);                                      // kapuca
  const arm = (s, E, Hn) => { const S = [s * 0.178, 1.375 + dy, t]; F.tube([[S[0] - s * 0.05, S[1] + 0.012, S[2], 0.05], [S[0], S[1], S[2], 0.078, 0.082], [lerp(S[0], E[0], 0.45), lerp(S[1], E[1], 0.45), lerp(S[2], E[2], 0.45), 0.068], [E[0], E[1], E[2], 0.06], [lerp(E[0], Hn[0], 0.55), lerp(E[1], Hn[1], 0.55), lerp(E[2], Hn[2], 0.55), 0.056], [Hn[0], Hn[1], Hn[2], 0.05], [Hn[0], Hn[1], Hn[2], 0.03]], W); const l = 0.045 / (Math.hypot(Hn[0] - E[0], Hn[1] - E[1], Hn[2] - E[2]) || 1), h = [0, 1, 2].map((k) => Hn[k] + (Hn[k] - E[k]) * l); F.ball(h[0], h[1], h[2], 0.05, 0.055, 0.052, GC.glove, 0, 1, 8); return h; };
  const cup = (h) => F.tube([[h[0], h[1] - 0.05, h[2] + 0.055, 0.001], [h[0], h[1] - 0.05, h[2] + 0.055, 0.036], [h[0], h[1] + 0.075, h[2] + 0.055, 0.042], [h[0], h[1] + 0.076, h[2] + 0.055, 0.001]], GC.beer, 8);
  if (pose === 0) { arm(-1, [-0.275, 1.12, -0.01], [-0.27, 0.87, 0.07]); cup(arm(1, [0.27, 1.12, 0.03], [0.17, 1.2, 0.27])); }
  else if (pose === 1) { arm(-1, [-0.31, 1.13, -0.06], [-0.205, 0.93, 0.07]); arm(1, [0.27, 1.12, 0.04], [0.3, 1.24, 0.27]); }
  else if (pose === 2) { arm(-1, [-0.36, 1.53, 0.06], [-0.31, 1.79, 0.1]); arm(1, [0.37, 1.5, 0.05], [0.36, 1.77, 0.07]); }
  else if (pose === 1.5) { arm(-1, [-0.28, 1.14 + dy, 0.08], [-0.15, 1.02 + dy, 0.4]); arm(1, [0.28, 1.14 + dy, 0.08], [0.15, 1.02 + dy, 0.4]); }
  else if (ski) { arm(-1, [-0.33, 1.13 + dy, 0.05], [-0.35, 1.06 + dy, 0.36]); arm(1, [0.33, 1.13 + dy, 0.05], [0.35, 1.06 + dy, 0.36]); F.tilt(up, H, -0.06, 0.42); for (let i = up; i < F.p.length; i += 3) F.p[i + 2] -= 0.08; }
  else { arm(-1, [-0.27, 1.12 + dy, 0.09], [-0.12, 1.0 + dy, 0.31]); cup(arm(1, [0.27, 1.12 + dy, 0.1], [0.14, 1.1 + dy, 0.33])); }
  return F.geo();
}
/** Glava: v isti legi kot pri guestGeo; sit: nižja */
function headGeo(sit = false, q = 1, helmet = false) {
  const F = new Flesh(q), y = 1.625 + (sit ? -0.34 : 0), z = sit ? 0.035 : 0.012;
  F.tube([[0, y - 0.15, z - 0.01, 0.052], [0, y - 0.07, z, 0.056]], GC.skin, 8);
  F.ball(0, y, z, 0.083, 0.115, 0.1, GC.skin, 0, 1, 12); F.ball(0, y - 0.055, z + 0.025, 0.062, 0.055, 0.07, GC.skin, 0, 1, 8);
  F.ball(0, y - 0.012, z + 0.1, 0.014, 0.022, 0.018, GC.skin, 0, 1, 6); for (const s of [-1, 1]) F.ball(s * 0.083, y - 0.01, z - 0.008, 0.012, 0.028, 0.02, GC.skin, 0, 1, 6);
  F.ball(0, y - 0.062, z + 0.088, 0.024, 0.006, 0.008, 0xb0665a, 0, 1, 6);
  F.ball(0, y + 0.018, z - 0.014, 0.092, 0.113, 0.103, GC.hair, 0.52, 1, 11); F.ball(0, y - 0.012, z - 0.045, 0.086, 0.095, 0.075, GC.hair, 0, 1, 9);
  if (helmet) { F.ball(0, y + 0.035, z - 0.012, 0.122, 0.14, 0.135, GC.helm, 0.4, 1, 14); F.tube([[0, y - 0.005, z - 0.012, 0.1, 0.112], [0, y - 0.005, z - 0.012, 0.121, 0.134], [0, y + 0.02, z - 0.012, 0.123, 0.136], [0, y + 0.022, z - 0.012, 0.118, 0.13]], GC.lens, 14); F.ball(0, y + 0.012, z + 0.085, 0.085, 0.045, 0.045, GC.lens, 0, 1, 10); for (const s of [-1, 1]) F.ball(s * 0.098, y - 0.03, z - 0.01, 0.028, 0.062, 0.05, GC.lens, 0, 1, 7); return F.geo(); }
  F.tube([[0, y + 0.03, z - 0.085, 0.07, 0.04], [0, y - 0.08, z - 0.1, 0.088, 0.042], [0, y - 0.2, z - 0.105, 0.075, 0.035], [0, y - 0.26, z - 0.1, 0.02, 0.012]], GC.long, 8);
  F.ball(0, y + 0.03, z - 0.012, 0.104, 0.125, 0.115, GC.hat, 0.5, 1, 12); F.tube([[0, y + 0.022, z - 0.012, 0.09, 0.1], [0, y + 0.022, z - 0.012, 0.108, 0.119], [0, y + 0.062, z - 0.012, 0.109, 0.12], [0, y + 0.064, z - 0.012, 0.1, 0.11]], GC.hat, 14); F.ball(0, y + 0.172, z - 0.012, 0.036, 0.034, 0.036, GC.trim, 0, 1, 8);
  // sončna očala
  for (const s of [-1, 1]) { F.ball(s * 0.036, y + 0.004, z + 0.089, 0.031, 0.022, 0.012, GC.lens, 0, 1, 8); F.tube([[s * 0.066, y + 0.008, z + 0.08, 0.004], [s * 0.088, y + 0.006, z, 0.004]], GC.lens, 5); }
  return F.geo();
}
function guestMaterial(vc) {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.78 }), L = (hex) => { const c = new THREE.Color(hex); return `vec3(${c.r.toFixed(5)},${c.g.toFixed(5)},${c.b.toFixed(5)})`; }, is = (h) => `(distance(color, ${L(h)}) < 0.002)`, pal = (v, list) => list.map((h, i) => (i < list.length - 1 ? `${v} < ${((i + 1) / list.length).toFixed(3)} ? ${L(h)} : ` : L(h))).join("");
  m.onBeforeCompile = (sh, r) => {
    vc.onBeforeCompile(sh, r);
    sh.vertexShader = "varying vec3 vGp;\nfloat gR(float k){ return fract(sin(float(gl_InstanceID) * 12.9898 + k) * 43758.5453); }\n" + sh.vertexShader.replace("#include <color_vertex>", `#include <color_vertex>
      vGp = position;
      #ifdef USE_INSTANCING
      { float a = gR(1.3), b = gR(4.7), c = gR(9.1), s = gR(14.2);
        if (${is(GC.pants)}) vColor.rgb = ${pal("a", [0x23272f, 0x2b3a55, 0x4a4d52, 0x1c1d20, 0x6a5f4c, 0xd8dbe0, 0x5a2630, 0x2f4a3d])};
        else if (${is(GC.hat)}) vColor.rgb = ${pal("b", [0x9b2226, 0x23324f, 0xe8e2d4, 0x1b1d21, 0xd9952b, 0x3c7a6a, 0xc65a7c, 0x77808a])};
        else if (${is(GC.helm)}) vColor.rgb = ${pal("b", [0xe8eaec, 0x1c1f24, 0x2c5fa8, 0xb8262f, 0x2b2f35, 0xd8dcdf, 0x2f7f74, 0xd98a1f])};
        else if (${is(GC.hair)} || ${is(GC.long)}) vColor.rgb = ${pal("c", [0x3a2416, 0x1d1512, 0x6b4526, 0xa97a43, 0x8d5a34])};
        else if (${is(GC.skin)}) vColor.rgb = mix(${L(0xf0c6a6)}, ${L(0xb98055)}, s * s);
        else if (min(color.r, min(color.g, color.b)) < 0.98) vColor.rgb = color; }
      #endif`).replace("#include <begin_vertex>", `#include <begin_vertex>
      #ifdef USE_INSTANCING
        if (${is(GC.long)} && gR(9.1) + gR(2.2) < 1.0) transformed = vec3(0.0, position.y > 1.3 ? 1.6 : 1.26, 0.0);
        if ((${is(GC.hat)} || (position.y > 1.42 && ${is(GC.trim)})) && gR(6.4) < 0.24) transformed = vec3(0.0, position.y > 1.45 ? 1.6 : 1.26, 0.0);
      #endif`);
    // prešita bunda: mehki vodoravni šivi, temneje pod pazduho in med nogami
    sh.fragmentShader = "varying vec3 vGp;\n" + sh.fragmentShader.replace("#include <color_fragment>", `#include <color_fragment>
      float gq = abs(fract(vGp.y * 11.0) - 0.5) * 2.0, gf = 1.0 - smoothstep(0.02, 0.09, fwidth(vGp.y)); diffuseColor.rgb *= 1.0 - 0.22 * smoothstep(0.72, 1.0, gq) * gf * step(0.8, vGp.y) * step(vGp.y, 1.42);
      diffuseColor.rgb *= mix(0.72, 1.0, smoothstep(0.0, 0.1, abs(vGp.x) + max(0.0, vGp.y - 0.85) * 2.0));`);
  };
  m.customProgramCacheKey = () => "guest-v2"; return m;
}
