/* =====================================================================
   SMREKE: vsaka veja je ploskev s pravimi iglicami in snegom (atlas 2 × 2:
   pahljača od zgoraj / veja od strani, manj / več snega)
   ===================================================================== */
let _branchTex = null;
function branchAtlas() {
  if (_branchTex) return _branchTex;
  const S = 512, c = makeCanvas(S * 2, S * 2), x = c.getContext("2d", { willReadFrequently: true }), R = mulberry32(4242), rr = (a, b) => a + (b - a) * R(); x.lineCap = "round";
  const green = (k) => `rgb(${34 + k * 46 | 0},${60 + k * 56 | 0},${46 + k * 34 | 0})`;
  /** Vejica z iglicami od (x0, y0) v smer a */
  const twig = (x0, y0, a, len, k, sag, nl) => {
    let X = x0, Y = y0, A = a; const n = Math.max(3, len / 4 | 0), st = len / n, P = [];
    for (let i = 0; i <= n; i++) { P.push([X, Y, A]); X += Math.cos(A) * st; Y += Math.sin(A) * st; A += sag / n; }
    x.strokeStyle = "#2c2118"; x.lineWidth = 1.6; x.beginPath(); P.forEach((p, i) => (i ? x.lineTo(p[0], p[1]) : x.moveTo(p[0], p[1]))); x.stroke();
    for (const [px, py, pa] of P) for (const s of [-1, 1]) for (let q = 0; q < 2; q++) { const l = nl * rr(0.7, 1.2), b = pa + s * rr(0.45, 1.05); x.strokeStyle = green(clamp(k + rr(-0.28, 0.3), 0, 1)); x.lineWidth = rr(1.3, 2.3); x.beginPath(); x.moveTo(px, py); x.lineTo(px + Math.cos(b) * l, py + Math.sin(b) * l); x.stroke(); }
    return P;
  };
  const snowOn = (P, w, al, dy = 0) => { for (let i = 1; i < P.length; i++) { const [a, b] = P[i]; if (R() < 0.12) continue; const r = w * rr(0.55, 1.25); x.fillStyle = `rgba(196,212,236,${al})`; x.beginPath(); x.ellipse(a, b + dy + r * 0.45, r * 1.15, r * 0.75, 0, 0, 7); x.fill(); x.fillStyle = `rgba(246,249,255,${al})`; x.beginPath(); x.ellipse(a, b + dy, r * 1.1, r * 0.7, 0, 0, 7); x.fill(); } };
  for (const sn of [0, 1]) {
    // pahljača: korenina spodaj na sredini
    x.save(); x.translate(sn * S, 0); x.beginPath(); x.rect(0, 0, S, S); x.clip(); const main = [], tw = [];
    for (let i = 0; i <= 26; i++) main.push([S / 2 + Math.sin(i * 0.4) * 4, S - 6 - i / 26 * (S - 34), -Math.PI / 2]);
    for (let i = 1; i < 26; i += 2) for (const s of [-1, 1]) { const f = i / 26, e = Math.pow(Math.sin(Math.min(1, f * 1.18 + 0.12) * Math.PI), 0.7), L = S * 0.47 * (0.12 + e * 0.88) * (1 - f * 0.45) * rr(0.8, 1.08), p = main[i]; tw.push(twig(p[0], p[1], -Math.PI / 2 + s * rr(0.72, 0.98), L, 0.25 + f * 0.3, s * -0.5, 13)); }
    twig(main[20][0], main[20][1], -Math.PI / 2, 70, 0.6, 0, 14);
    x.strokeStyle = "#33261b"; x.lineWidth = 5; x.beginPath(); main.forEach((p, i) => (i ? x.lineTo(p[0], p[1]) : x.moveTo(p[0], p[1]))); x.stroke();
    for (const P of tw) if (R() < (sn ? 0.97 : 0.55)) snowOn(P.slice(sn ? 1 : P.length * 0.35 | 0), sn ? 10 : 6, sn ? 0.95 : 0.85); snowOn(main, sn ? 15 : 8, 0.95); x.restore();
    // od strani: korenina levo, vejice visijo
    x.save(); x.translate(sn * S, S); x.beginPath(); x.rect(0, 0, S, S); x.clip(); const m2 = []; for (let i = 0; i <= 30; i++) m2.push([4 + i / 30 * (S - 40), S * 0.2 + Math.sin(i * 0.5) * 3, 0.05]);
    for (let i = 0; i < 30; i++) for (let q = 0; q < 1; q++) { const f = i / 30, L = S * 0.66 * (0.35 + 0.65 * Math.sin(Math.min(1, f * 0.85 + 0.2) * Math.PI)) * rr(0.3, 1.1) * (1 - f * 0.35), p = m2[i]; twig(p[0] + rr(-6, 6), p[1], Math.PI / 2 - rr(0.05, 0.6), L, 0.15 + f * 0.35, rr(0, 0.35), 10); }
    twig(m2[26][0], m2[26][1], 0.1, 60, 0.6, 0.2, 13); snowOn(m2, sn ? 21 : 10, 0.97, -6); if (sn) for (let i = 2; i < 30; i += 2) snowOn([[0, 0], [m2[i][0], m2[i][1] + rr(20, 120)], [m2[i][0] + 9, m2[i][1] + rr(30, 150)]], 9, 0.9); x.restore();
  }
  x.fillStyle = "#fff"; x.fillRect(0, S - 26, 26, 26);      // bel vogal: deblo
  const im = x.getImageData(0, 0, S * 2, S * 2).data, D = new Uint8Array(im.length); for (let j = 0; j < S * 2; j++) { const a = (S * 2 - 1 - j) * S * 8, b = j * S * 8; D.set(im.subarray(a, a + S * 8), b); }
  for (let i = 0; i < D.length; i += 4) if (D[i + 3] < 24) { D[i] = 58; D[i + 1] = 84; D[i + 2] = 72; }      // brez temnega roba
  const t = new THREE.DataTexture(D, S * 2, S * 2, THREE.RGBAFormat); t.colorSpace = THREE.SRGBColorSpace; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.anisotropy = 4; t.needsUpdate = true; return (_branchTex = t);
}

/** Smreka višine 1; variant: tall (vitka), wide (razprta), snowy (zasnežena) */
function spruceBranches(variant, rng, rich = true) {
  const P = [], N = [], C = [], U = [], ix = [], bR = variant === "tall" ? 0.15 : variant === "wide" ? 0.225 : 0.185, ps = variant === "snowy" ? 0.85 : variant === "wide" ? 0.5 : 0.3, T = rich ? 17 : 11;
  const vert = (x, y, z, nx, ny, nz, k, tint, u, v) => { P.push(x, y, z); const l = Math.hypot(nx, ny, nz) || 1; N.push(nx / l, ny / l, nz / l); C.push(k * tint[0], k * tint[1], k * tint[2]); U.push(u, v); return P.length / 3 - 1; };
  for (let t = 0; t < T; t++) {
    const f = t / (T - 1), y = 0.1 + Math.pow(f, 0.95) * 0.82, R0 = bR * (Math.pow(1 - f, 0.8) * 0.98 + 0.07) * (0.86 + rng() * 0.28), B = Math.round(lerp(rich ? 8 : 6, 5, f)), off = t * 2.4 + rng(), dr = lerp(0.52, -0.25, Math.pow(f, 1.5));
    for (let b = 0; b < B; b++) {
      const a = off + b / B * 6.2832 + (rng() - 0.5) * 0.35, R = R0 * (0.82 + rng() * 0.36), ca = Math.cos(a), sa = Math.sin(a), sn = rng() < ps ? 0.5 : 0, tk = 0.84 + rng() * 0.26, tint = [tk, tk * (0.97 + rng() * 0.06), tk], y0 = y + (rng() - 0.5) * 0.02, w = R * 0.5 + 0.006, yy = (s) => y0 + R * 0.12 * Math.sin(s * 3.14) - dr * R * Math.pow(s, 1.5), ao = (s) => 0.46 + 0.62 * Math.pow(s, 0.8), e = 0.008;
      let q = []; for (const s of [0, 0.55, 1]) for (const d of [-1, 1]) q.push(vert(ca * R * s - sa * w * d, yy(s) - Math.abs(d) * w * 0.16, sa * R * s + ca * w * d, ca * (0.3 + s * 0.4) - sa * d * 0.3, 1.7, sa * (0.3 + s * 0.4) + ca * d * 0.3, ao(s), tint, sn + (d > 0 ? 0.5 - e : e), 0.5 + e + s * (0.5 - 2 * e)));
      ix.push(q[0], q[1], q[2], q[2], q[1], q[3], q[2], q[3], q[4], q[4], q[3], q[5]);
      const hh = (0.085 + R * 0.34) * (1 - f * 0.35); q = []; for (const s of [0, 1]) for (const d of [0, 1]) q.push(vert(ca * R * s * 0.97, yy(s) + hh * 0.2 - d * hh, sa * R * s * 0.97, ca, 1.15 - d * 0.5, sa, ao(s) * (d ? 0.74 : 1), tint, sn + e + s * (0.5 - 2 * e), d ? 0.08 : 0.5 - e));
      ix.push(q[0], q[1], q[2], q[2], q[1], q[3]);
    }
  }
  for (const a of [0.3, 1.87]) { const ca = Math.cos(a) * 0.016, sa = Math.sin(a) * 0.016, q = []; for (const [d, h] of [[-1, 0.86], [1, 0.86], [-1, 0.985], [1, 0.985]]) q.push(vert(ca * d, h, sa * d, sa, 0.6, -ca, 0.95, [1, 1, 1], d > 0 ? 0.49 : 0.01, h > 0.95 ? 0.99 : 0.51)); ix.push(q[0], q[1], q[2], q[2], q[1], q[3]); }
  const sg = 6, bark = [0.115, 0.075, 0.05]; for (let i = 0; i < sg; i++) { const q = []; for (const j of [i, i + 1]) for (const [h, r] of [[-0.03, 0.017], [0.92, 0.003]]) { const a = j / sg * 6.2832; q.push(vert(Math.cos(a) * r, h, Math.sin(a) * r, Math.cos(a), 0, Math.sin(a), 1, bark, 0.008, 0.51)); } ix.push(q[0], q[1], q[2], q[2], q[1], q[3]); }
  const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(P, 3)); g.setAttribute("normal", new THREE.Float32BufferAttribute(N, 3)); g.setAttribute("color", new THREE.Float32BufferAttribute(C, 3)); g.setAttribute("uv", new THREE.Float32BufferAttribute(U, 2)); g.setIndex(ix); return g;
}

/** Material smrek: mehka svetloba skozi krošnjo, ista prosojnost pred smučarjem kot pri drugih predmetih */
function treeMaterial(vc) {
  const m = new THREE.MeshStandardMaterial({ map: branchAtlas(), vertexColors: true, alphaTest: 0.42, side: THREE.DoubleSide, roughness: 0.9, metalness: 0 });
  m.onBeforeCompile = (sh) => {
    vc.onBeforeCompile(sh);
    sh.fragmentShader = sh.fragmentShader.replace("#include <map_fragment>", `#include <map_fragment>
      { vec2 dU = fwidth(vMapUv) * 1024.0; diffuseColor.a *= 1.0 + max(0.0, 0.5 * log2(max(dot(dU, dU), 1e-6))) * 0.3; }`)
      .replace("#include <lights_physical_fragment>", "#include <lights_physical_fragment>\n      material.specularColor = vec3(0.0); material.specularF90 = 0.0;").replace("#include <normal_fragment_begin>", THREE.ShaderChunk.normal_fragment_begin.replace("gl_FrontFacing ? 1.0 : - 1.0", "1.0"));
  };
  m.customProgramCacheKey = () => "tree-v4"; return m;
}
