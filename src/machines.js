/* =====================================================================
   STROJI: teptalec, ventilatorski top, helikopter, bager, prekucnik, delavec.
   Vse je zlito v en kos na stroj, zato je izris poceni.
   ===================================================================== */
/** Zgladi normale čez robove, ki so blažji od praga: prelom ujame svetlobo kot pri pravi pločevini */
function softEdges(g, deg = 48) {
  const p = g.attributes.position, n = g.attributes.normal, K = new Map(), c = Math.cos(deg * Math.PI / 180), N = n.array, out = new Float32Array(N.length);
  for (let i = 0; i < p.count; i++) { const k = Math.round(p.getX(i) * 500) + "," + Math.round(p.getY(i) * 500) + "," + Math.round(p.getZ(i) * 500); let a = K.get(k); if (!a) K.set(k, (a = [])); a.push(i); }
  for (const a of K.values()) for (const i of a) { let x = 0, y = 0, z = 0; for (const j of a) if (N[i * 3] * N[j * 3] + N[i * 3 + 1] * N[j * 3 + 1] + N[i * 3 + 2] * N[j * 3 + 2] > c) { x += N[j * 3]; y += N[j * 3 + 1]; z += N[j * 3 + 2]; } const l = Math.hypot(x, y, z) || 1; out[i * 3] = x / l; out[i * 3 + 1] = y / l; out[i * 3 + 2] = z / l; }
  N.set(out); return g;
}
/** Stranski obris [[z, y], ...] v širini w */
function sideCut(pts, w, hex, mt = 10, x = 0, bev = 0.05) {
  const s = new THREE.Shape(); pts.forEach(([z, y], i) => (i ? s.lineTo(-z, y) : s.moveTo(-z, y))); s.closePath();
  const e = new THREE.ExtrudeGeometry(s, { depth: w - bev * 2, bevelEnabled: bev > 0, bevelThickness: bev, bevelSize: bev, bevelSegments: 3, curveSegments: 5 }); e.translate(0, 0, -(w - bev * 2) / 2); e.rotateY(Math.PI / 2); return PM(mt, bev > 0 ? softEdges(P(e, hex, x, 0, 0)) : P(e, hex, x, 0, 0));
}
/** Gosenica: dolžina med osema 2·L, polmer R, širina w, z rebri */
function trackGeo(L, R, w, x, y, ribs, hex = 0x1a1d21) {
  const s = new THREE.Shape(); s.absarc(L, 0, R, -Math.PI / 2, Math.PI / 2, false); s.absarc(-L, 0, R, Math.PI / 2, Math.PI * 1.5, false); s.closePath(); const h = new THREE.Path(); h.absarc(-L, 0, R - 0.08, Math.PI * 1.5, Math.PI / 2, true); h.absarc(L, 0, R - 0.08, Math.PI / 2, -Math.PI / 2, true); h.closePath(); s.holes.push(h);
  const e = new THREE.ExtrudeGeometry(s, { depth: w, bevelEnabled: false, curveSegments: 7 }); e.translate(0, 0, -w / 2); e.rotateY(Math.PI / 2); const o = [PM(14, P(e, hex, x, y, 0))], per = 4 * L + 2 * Math.PI * R;
  for (let i = 0; i < ribs; i++) { let q = (i / ribs) * per, z, Y, a; if (q < 2 * L) { z = L - q; Y = -R; a = 0; } else if (q < 2 * L + Math.PI * R) { const f = (q - 2 * L) / R; z = -L - Math.sin(f) * R; Y = -Math.cos(f) * R; a = f; } else if (q < 4 * L + Math.PI * R) { z = -L + (q - 2 * L - Math.PI * R); Y = R; a = 0; } else { const f = (q - 4 * L - Math.PI * R) / R; z = L + Math.sin(f) * R; Y = Math.cos(f) * R; a = f; } o.push(PM(8, P(Box(w + 0.04, 0.06, 0.07), 0xaab3bc, x, y + Y * 1.05, z, a))); }
  return o;
}
const wheelX = (r, w, x, y, z, hex, mt = 10, n = 16) => PM(mt, P(Cyl(r, r, w, n), hex, x, y, z, 0, 0, Math.PI / 2));

function groomerGeo() {
  const R = 0xc8161d, D = 0x2a2f36, G = 0x7a838d, W = 0xeef1f4, a = [PM(10, P(Box(1.5, 0.55, 4.7), D, 0, 0.78, 0))];
  for (const s of [-1, 1]) {
    a.push(...trackGeo(1.95, 0.47, 1.34, s * 1.42, 0.5, 30)); for (let i = 0; i < 5; i++) { const z = -1.95 + i * 0.975; a.push(wheelX(0.35, 1.2, s * 1.42, 0.48, z, 0x23272e, 14, 14), wheelX(0.19, 1.27, s * 1.42, 0.48, z, G, 8, 10)); }
    a.push(PM(18, P(Box(1.3, 0.07, 3.5), R, s * 1.42, 1.13, -0.1)), PM(10, P(Box(0.05, 0.16, 3.5), W, s * 2.06, 1.1, -0.1)), PM(18, P(Box(1.3, 0.07, 0.8), R, s * 1.42, 0.99, 1.98, 0.38)));
    a.push(pipe([[s * 1.1, 1.62, 1.3], [s * 1.62, 1.72, 1.6]], 0.025, G, 5), PM(10, P(Box(0.1, 0.42, 0.24), D, s * 1.66, 1.9, 1.6)), pipe([[s * 0.72, 0.6, 2.1], [s * 0.72, 0.66, 3.4]], 0.08, G), pipe([[s * 0.62, 0.7, -2.1], [s * 0.62, 0.5, -3.3]], 0.08, G), pipe([[s * 0.98, 1.6, -0.62], [s * 0.98, 3.0, -0.62]], 0.07, 0xa9b2bb), pipe([[s * 1.08, 1.7, -0.75], [s * 1.08, 2.12, -0.8], [s * 1.08, 2.12, -2.65], [s * 1.08, 1.6, -2.7]], 0.03, G));
    a.push(pipe([[s * 1.1, 1.64, 2.13], [s * 1.08, 2.84, 1.54]], 0.05, R, 6, 10), pipe([[s * 1.12, 1.64, 0.72], [s * 1.1, 2.86, 0.72]], 0.04, R, 6, 10));
  }
  a.push(sideCut([[2.12, 1.02], [2.3, 1.34], [2.18, 1.62], [1.62, 1.62], [-0.28, 1.62], [-0.28, 1.02]], 2.4, R, 18), sideCut([[1.52, 2.82], [1.36, 2.98], [-0.12, 2.98], [-0.26, 2.84]], 2.34, R, 18), PM(18, P(Box(2.2, 1.24, 0.09), R, 0, 2.22, -0.24)), sideCut([[-0.36, 1.02], [-0.36, 1.86], [-2.5, 1.66], [-2.62, 1.02]], 2.2, R, 18), PM(4, P(Box(2.0, 0.06, 1.3), 0xf4f7fb, 0, 3.04, 0.6)));
  for (let i = 0; i < 5; i++) a.push(PM(16, P(Box(1.5, 0.03, 0.1), D, 0, 1.87 - i * 0.032, -0.8 - i * 0.34, -0.09))); a.push(PM(10, P(Box(2.22, 0.12, 1.9), W, 0, 1.2, -1.5)));
  // voznik in sedež
  a.push(softBox(0.55, 0.8, 0.14, 0x24282e, 14).translate(-0.35, 2.0, 0.18), softBox(0.5, 0.62, 0.3, 0x1d4f8f, 13).translate(-0.35, 2.02, 0.42), PM(0, P(Sph(0.14, 10, 8), 0xe2b795, -0.35, 2.47, 0.45)), PM(13, P(Sph(0.15, 10, 8), R, -0.35, 2.52, 0.43, 0, 0, 0, 1, 0.8, 1)));
  // deska s krili in freza
  for (const [y, z, t] of [[0.25, 3.42, 0.5], [0.55, 3.36, 0.12], [0.88, 3.4, -0.3]]) { a.push(PM(8, P(Box(3.7, 0.36, 0.07), 0x6a727b, 0, y, z, t))); for (const s of [-1, 1]) a.push(PM(8, P(Box(0.95, 0.36, 0.07), 0x6a727b, s * 2.27, y, z + 0.17, t, -s * 0.36, 0))); }
  a.push(PM(10, P(Box(3.7, 0.07, 0.1), 0xf0b21d, 0, 1.06, 3.46)), PM(10, P(Box(4.9, 0.44, 0.62), 0x4a525c, 0, 0.44, -3.42)), PM(10, P(Box(4.9, 0.08, 0.7), 0xf0b21d, 0, 0.69, -3.42)), wheelX(0.2, 4.7, 0, 0.26, -3.5, 0x8d96a0, 8, 10), PM(14, P(Box(5.4, 0.05, 0.95), 0x1c1f24, 0, 0.17, -4.12, -0.13)));
  return mergeGeos(a);
}
/** Steklena kabina teptalca */
const groomerGlass = () => { const p = []; const q = (A, B, C, D) => p.push(...A, ...B, ...C, ...A, ...C, ...D); q([-1.08, 1.64, 2.13], [1.08, 1.64, 2.13], [1.06, 2.82, 1.56], [-1.06, 2.82, 1.56]); q([1.16, 1.66, 2.05], [1.16, 1.66, -0.2], [1.13, 2.82, -0.2], [1.13, 2.82, 1.5]); q([-1.16, 1.66, -0.2], [-1.16, 1.66, 2.05], [-1.13, 2.82, 1.5], [-1.13, 2.82, -0.2]); const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(p, 3)); g.computeVertexNormals(); return g; };

/** Ventilatorski top: podstavek, vrtljiv vrat, cev z lopaticami in venec šob */
function fanGunGeo() {
  const G = 0x8d96a0, D = 0x2a2f36, B = 0x1f62e0, W = 0xeef1f4, a = [], b = [];
  for (let i = 0; i < 3; i++) { const t = i * 2.094 + 0.5; a.push(pipe([[0, 0.5, 0], [Math.sin(t) * 0.7, 0.18, Math.cos(t) * 0.7], [Math.sin(t) * 1.15, 0.06, Math.cos(t) * 1.15]], 0.06, G, 7), PM(8, P(Cyl(0.16, 0.18, 0.05, 10), G, Math.sin(t) * 1.15, 0.04, Math.cos(t) * 1.15))); }
  a.push(PM(8, P(Cyl(0.11, 0.17, 2.1, 12), G, 0, 1.2, 0)), softBox(0.62, 0.95, 0.4, B, 10, 0.2, 12, 6).translate(0, 1.15, -0.42), PM(17, P(Box(0.34, 0.26, 0.03), 0x1a2029, 0, 1.36, -0.63)), PM(0, P(Box(0.06, 0.06, 0.03), 0xd8232b, -0.18, 1.05, -0.63)), PM(0, P(Box(0.06, 0.06, 0.03), 0x35b04a, 0.0, 1.05, -0.63)));
  a.push(pipe([[-0.76, 3.0, 0], [-0.74, 2.45, 0], [-0.4, 2.22, 0], [0.4, 2.22, 0], [0.74, 2.45, 0], [0.76, 3.0, 0]], 0.06, D, 7, 10), pipe([[0.05, 1.7, -0.2], [0.25, 0.9, -0.75], [0.3, 0.1, -1.0], [0.3, 0.06, -2.2]], 0.05, 0xc8161d, 7, 14), pipe([[-0.1, 0.8, -0.5], [-0.35, 0.12, -0.9], [-0.5, 0.05, -2.2]], 0.035, 0x1c1f24, 6, 14));
  // cev vzdolž +y, nato nagnjena naprej
  const lathe = (pts, hex, mt, n = 22) => { const g = new THREE.LatheGeometry(pts.map(([r, y]) => new THREE.Vector2(r, y)), n); return PM(mt, P(g, hex)); };
  b.push(lathe([[0.74, -0.82], [0.76, -0.78], [0.66, -0.6], [0.63, -0.3], [0.62, 0.4], [0.66, 0.62], [0.68, 0.74], [0.66, 0.76], [0.6, 0.72], [0.57, 0.4], [0.57, -0.5], [0.68, -0.78], [0.74, -0.82]], YEL, 10), lathe([[0.69, 0.55], [0.735, 0.57], [0.735, 0.72], [0.69, 0.74]], W, 8), lathe([[0.0, 0.62], [0.12, 0.58], [0.2, 0.4], [0.21, -0.35], [0.14, -0.6], [0, -0.66]], D, 10, 14));
  for (let i = 0; i < 9; i++) { const t = (i / 9) * 6.283, g = PM(8, P(Box(0.36, 0.02, 0.2), 0x59626c, 0.38, -0.2, 0, 0.7, 0, 0)); g.rotateY(t); b.push(g); }
  for (let i = 0; i < 5; i++) b.push(PM(8, P(new THREE.TorusGeometry(0.12 + i * 0.14, 0.012, 3, 14), D, 0, -0.84, 0, Math.PI / 2))); for (let i = 0; i < 4; i++) b.push(PM(8, P(Box(1.42, 0.02, 0.02), D, 0, -0.84, 0, 0, i * 0.785, 0)));
  for (let i = 0; i < 18; i++) { const t = (i / 18) * 6.283; b.push(PM(8, P(Cyl(0.02, 0.03, 0.09, 4), 0xd9b45a, Math.cos(t) * 0.7, 0.78, Math.sin(t) * 0.7))); }
  const B2 = mergeGeos(b); B2.applyMatrix4(new THREE.Matrix4().makeRotationX(Math.PI / 2 - 0.5)); B2.translate(0, 3.0, 0.05); return mergeGeos([...a, B2]);
}

/** Helikopter; izvor = sredina kabine, drsnika y = −1,7, nos +z. c1 trup, c2 pas */
function heliGeo(c1, c2) {
  const D = 0x2a2f36, a = [], loft = (S, hex, mt, a0 = 0, a1 = 1, off = 0, n = 20) => {      // prerezi [z, y, širina, višina]
    const F = new Flesh(1), P0 = [], N0 = [], pw = (v, k) => Math.sign(v) * Math.pow(Math.abs(v), k), m = S.length;
    S.forEach(([z, y, w, h], i) => { const A = S[Math.max(0, i - 1)], B = S[Math.min(m - 1, i + 1)], dz = B[0] - A[0] || 1e-4, sl = clamp(-((B[2] - A[2]) + (B[3] - A[3])) / 4 / dz, -3, 3); for (let j = 0; j <= n; j++) { const t = (a0 + (a1 - a0) * (j / n)) * G_TAU, c = Math.cos(t), s = Math.sin(t); P0.push([(w / 2 + off) * pw(c, 0.8), y + (h / 2 + off) * pw(s, 0.8), z]); const q = [c / w, s / h], l = Math.hypot(...q); const v = [q[0] / l, q[1] / l, sl], k = Math.hypot(...v); N0.push(v.map((e) => e / k)); } });
    F.grid(P0, N0, m, n, hex); return PM(mt, F.geo()); };
  const hull = [[-2.3, 0.35, 0.5, 0.55], [-1.7, 0.2, 1.15, 1.15], [-0.9, 0.02, 1.62, 1.75], [0, -0.05, 1.78, 1.95], [0.9, -0.08, 1.76, 1.92], [1.6, -0.18, 1.6, 1.62], [2.15, -0.36, 1.25, 1.12], [2.5, -0.52, 0.75, 0.62], [2.62, -0.58, 0.05, 0.05]].reverse(), inv = (g) => g;
  a.push(inv(loft(hull, c1, 18)), loft([[-7.0, 0.72, 0.24, 0.3], [-4.6, 0.58, 0.36, 0.44], [-2.6, 0.42, 0.56, 0.66], [-2.0, 0.36, 0.8, 0.86]].reverse(), c1, 18, 0, 1, 0, 14));
  // zasteklitev: vetrobran in stranska okna, obrobljena
  a.push(loft([[0.72, -0.06, 1.77, 1.93], [0.95, -0.08, 1.76, 1.92], [1.6, -0.18, 1.6, 1.62], [2.12, -0.35, 1.27, 1.14]].reverse(), 0x1a2029, 17, 0.02, 0.48, 0.012, 16));
  for (const s of [0, 1]) for (const [z0, z1] of [[-0.75, -0.1], [0.02, 0.6]]) a.push(loft([[z0, 0.0, 1.68, 1.84], [(z0 + z1) / 2, -0.04, 1.77, 1.94], [z1, -0.05, 1.78, 1.94]].reverse(), 0x1a2029, 17, s ? 0.36 : 0.015, s ? 0.485 : 0.14, 0.012, 6));
  a.push(loft([[-2.2, 0.32, 0.62, 0.66], [-1.7, 0.2, 1.15, 1.15], [-0.9, 0.02, 1.62, 1.75], [0, -0.05, 1.78, 1.95], [0.9, -0.08, 1.76, 1.92], [1.6, -0.18, 1.6, 1.62], [2.1, -0.34, 1.29, 1.17]].reverse(), c2, 18, 0.93, 0.985, 0.008, 4), loft([[-2.2, 0.32, 0.62, 0.66], [-1.7, 0.2, 1.15, 1.15], [-0.9, 0.02, 1.62, 1.75], [0, -0.05, 1.78, 1.95], [0.9, -0.08, 1.76, 1.92], [1.6, -0.18, 1.6, 1.62], [2.1, -0.34, 1.29, 1.17]].reverse(), c2, 18, 0.515, 0.57, 0.008, 4));
  // motor, izpuh, gred rotorja
  a.push(loft([[-2.0, 0.98, 0.4, 0.3], [-1.4, 1.08, 0.86, 0.56], [-0.3, 1.12, 1.0, 0.66], [0.5, 1.06, 0.8, 0.46], [0.8, 0.98, 0.3, 0.12]].reverse(), c1, 18), pipe([[-0.22, 1.12, -1.7], [-0.26, 1.2, -2.3]], 0.11, 0x59626c, 9), pipe([[0.22, 1.12, -1.7], [0.26, 1.2, -2.3]], 0.11, 0x59626c, 9), PM(8, P(Cyl(0.09, 0.14, 0.75, 12), 0x8d96a0, 0, 1.68, 0)));
  // rep: obročast ventilator, navpični in vodoravni stabilizator
  a.push(PM(10, P(new THREE.TorusGeometry(0.52, 0.11, 8, 22), c1, 0, 0.78, -7.15, 0, Math.PI / 2, 0)), PM(8, P(Cyl(0.13, 0.13, 0.2, 10), D, 0, 0.78, -7.15, 0, 0, Math.PI / 2)), sideCut([[-6.85, 1.2], [-7.35, 1.25], [-7.95, 2.2], [-7.6, 2.24]], 0.12, c2, 18, 0, 0.03), sideCut([[-6.9, 0.36], [-7.4, 0.32], [-7.6, -0.2], [-7.35, -0.22]], 0.1, c1, 18, 0, 0.03), PM(10, P(Box(2.1, 0.06, 0.42), c1, 0, 0.66, -5.7))); for (const s of [-1, 1]) a.push(PM(10, P(Box(0.05, 0.6, 0.5), c2, s * 1.05, 0.7, -5.75)));
  for (let i = 0; i < 8; i++) a.push(PM(10, P(Box(0.02, 0.88, 0.07), D, 0, 0.78, -7.15, i * 0.785)));
  // drsnika
  for (const s of [-1, 1]) a.push(pipe([[s * 1.02, -1.4, 2.15], [s * 1.02, -1.62, 1.85], [s * 1.02, -1.68, 1.5], [s * 1.02, -1.68, -1.7]], 0.045, D, 8, 10), pipe([[s * 0.85, -1.36, 1.6], [s * 1.12, -1.36, 1.6], [s * 1.12, -1.36, -0.2], [s * 0.85, -1.36, -0.2]], 0.02, D, 5, 10)); for (const z of [1.05, -0.95]) a.push(pipe([[-1.02, -1.66, z], [-0.92, -1.3, z], [-0.5, -0.92, z], [0.5, -0.92, z], [0.92, -1.3, z], [1.02, -1.66, z]], 0.04, D, 7, 10));
  return mergeGeos(a);
}
/** Trije kraki z rahlim povesom, pesto v središču */
function heliRotor(R = 5.6) {
  const D = 0x23282e, a = [PM(8, P(Cyl(0.2, 0.24, 0.16, 14), 0x8d96a0, 0, 0, 0)), PM(8, P(Cyl(0.1, 0.1, 0.3, 10), D, 0, 0.1, 0))];
  for (let i = 0; i < 4; i++) { const b = [PM(8, P(Box(0.7, 0.07, 0.12), 0x8d96a0, 0.45, 0.02, 0))]; for (let k = 0; k < 4; k++) { const x0 = 0.75 + ((R - 0.75) * k) / 4, l = (R - 0.75) / 4; b.push(PM(10, P(Box(l + 0.02, 0.045, 0.3), k === 3 ? 0xe9ecee : D, x0 + l / 2, -0.02 * k * k * 0.6, 0, 0.06, 0, -0.012 * (k + 0.5) * 2))); } const g = mergeGeos(b); g.rotateY(i * Math.PI / 2 + 0.3); a.push(g); }
  return mergeGeos(a);
}

/** Bager: podvozje z gosenicama, hiša, protiutež, kabina */
function diggerGeo() {
  const D = 0x2a2f36, a = []; for (const s of [-1, 1]) { a.push(...trackGeo(1.35, 0.4, 0.55, s * 1.1, 0.42, 22)); for (let i = 0; i < 5; i++) a.push(wheelX(i % 4 ? 0.17 : 0.3, 0.5, s * 1.1, i % 4 ? 0.22 : 0.42, -1.35 + i * 0.675, 0x59626c, 8, 12)); }
  a.push(PM(10, P(Box(1.8, 0.4, 1.8), D, 0, 0.6, 0)), PM(8, P(Cyl(0.7, 0.7, 0.2, 18), D, 0, 0.88, 0)), sideCut([[1.25, 1.0], [1.3, 1.35], [-0.4, 1.35], [-0.5, 2.0], [-1.5, 2.0], [-1.95, 1.75], [-1.95, 1.0]], 2.5, ORG, 18, 0, 0.07), sideCut([[-1.6, 1.0], [-1.6, 1.9], [-2.15, 1.75], [-2.25, 1.0]], 2.46, 0x3b424a, 10, 0, 0.08));
  a.push(sideCut([[1.2, 1.36], [1.32, 1.7], [0.95, 2.95], [-0.32, 2.95], [-0.38, 1.36]], 0.98, 0x1a2029, 17, 0.68, 0.04), PM(10, P(Box(1.08, 0.1, 1.5), ORG, 0.68, 3.0, 0.32))); for (const x of [0.17, 1.19]) a.push(pipe([[x, 1.36, 1.2], [x, 1.7, 1.33], [x, 2.96, 0.96]], 0.035, D, 6, 10), pipe([[x, 1.36, -0.36], [x, 2.96, -0.32]], 0.035, D, 6, 10), pipe([[x, 1.36, 0.45], [x, 2.96, 0.42]], 0.028, D, 6, 10));
  for (let i = 0; i < 5; i++) a.push(PM(16, P(Box(0.02, 0.05, 0.8), D, -1.27, 1.45 + i * 0.09, -1.0))); a.push(pipe([[-0.7, 2.0, -0.9], [-0.7, 2.45, -0.9]], 0.05, 0x59626c, 8)); return mergeGeos(a);
}
function diggerBoom() {
  const D = 0x3b424a, S = 0xc3c9cf, a = [];
  a.push(sideCut([[0.2, 0.55], [0.5, 0.95], [1.9, 2.35], [3.25, 2.55], [3.35, 2.3], [2.2, 1.85], [0.7, 0.4], [0.3, 0.35]], 0.36, ORG, 10, 0, 0.03), sideCut([[2.75, 2.75], [3.1, 2.8], [3.5, 2.2], [4.85, 0.35], [4.65, 0.22], [3.2, 1.95]], 0.3, ORG, 10, 0, 0.03));
  a.push(pipe([[0.24, 0.35, 0.9], [0.24, 1.1, 1.65]], 0.07, D, 8, 10), pipe([[0.24, 1.0, 1.55], [0.24, 1.75, 2.2]], 0.04, S), pipe([[-0.24, 0.35, 0.9], [-0.24, 1.1, 1.65]], 0.07, D, 8, 10), pipe([[-0.24, 1.0, 1.55], [-0.24, 1.75, 2.2]], 0.04, S), pipe([[0, 2.75, 1.5], [0, 2.95, 2.3]], 0.07, D, 8, 10), pipe([[0, 2.9, 2.2], [0, 2.8, 2.85]], 0.04, S), pipe([[0, 2.35, 3.5], [0, 1.2, 4.5]], 0.05, D, 8, 10));
  a.push(sideCut([[4.55, 0.35], [5.05, 0.3], [5.15, -0.15], [4.95, -0.55], [4.45, -0.62], [4.1, -0.4], [4.2, -0.3], [4.55, -0.42], [4.82, -0.35], [4.95, -0.08], [4.85, 0.15]], 1.1, D, 8, 0, 0.02)); for (const s of [-1, 1]) a.push(sideCut([[4.55, 0.35], [5.05, 0.3], [5.15, -0.15], [4.95, -0.55], [4.45, -0.62], [4.1, -0.4]], 0.05, D, 8, s * 0.55, 0.01)); for (let i = 0; i < 5; i++) a.push(PM(8, P(Cone(0.05, 0.24, 4), S, -0.44 + i * 0.22, -0.38, 4.02, -1.2))); return mergeGeos(a);
}
/** Triosni prekucnik */
function truckGeo() {
  const D = 0x2a2f36, W = 0xe9ecee, a = [PM(10, P(Box(0.9, 0.26, 7), D, 0, 0.92, 0)), sideCut([[3.62, 0.72], [3.66, 1.75], [3.4, 2.95], [3.1, 3.05], [1.75, 3.05], [1.68, 0.95], [1.75, 0.72]], 2.4, W, 18, 0, 0.08), PM(17, P(Box(2.1, 0.95, 0.05), 0x1a2029, 0, 2.3, 3.6, -0.215)), PM(10, P(Box(2.3, 0.34, 0.14), D, 0, 0.66, 3.62)), PM(16, P(Box(1.5, 0.42, 0.04), D, 0, 1.3, 3.72))];
  for (const s of [-1, 1]) { a.push(PM(17, P(Box(0.04, 0.75, 0.85), 0x1a2029, s * 1.21, 2.35, 2.75)), PM(0, P(Box(0.36, 0.18, 0.05), 0xfff4d8, s * 0.88, 0.95, 3.73)), pipe([[s * 1.2, 2.7, 3.2], [s * 1.45, 2.7, 3.35]], 0.02, D, 5, 10), PM(10, P(Box(0.08, 0.5, 0.22), D, s * 1.48, 2.45, 3.36)));
    for (const z of [2.5, -1.15, -2.5]) a.push(wheelX(0.55, 0.36, s * 1.02, 0.55, z, 0x1c1f23, 14, 20), wheelX(0.3, 0.38, s * 1.02, 0.55, z, 0xb4bcc4, 8, 14), wheelX(0.1, 0.42, s * 1.02, 0.55, z, D, 8, 8)); for (const z of [2.5, -1.15, -2.5]) a.push(PM(14, P(new THREE.TorusGeometry(0.62, 0.05, 5, 10, Math.PI), D, s * 1.05, 0.58, z, 0, Math.PI / 2, 0))); }
  a.push(sideCut([[1.45, 1.15], [1.45, 2.45], [-3.4, 2.3], [-3.65, 1.3], [-3.4, 1.12]], 2.46, ORG, 10, 0, 0.04), PM(6, P(Box(2.2, 0.1, 4.6), DIRT, 0, 2.38, -1.0, -0.03)), softBox(2.0, 0.7, 4.0, DIRT, 0, 0.8, 12, 6).translate(0, 2.4, -1.0)); for (const s of [-1, 1]) for (let i = 0; i < 6; i++) a.push(PM(10, P(Box(0.08, 1.15, 0.1), ORG, s * 1.26, 1.75, 1.2 - i * 0.88)));
  return mergeGeos(a);
}
/** Delavec: odsevna bunda in čelada */
function workerGeo() {
  const hue = (g, m) => { const c = g.attributes.color, k = new THREE.Color(); for (const [from, to] of m) { const f = new THREE.Color(from); k.set(to); for (let i = 0; i < c.count; i++) if (Math.abs(c.getX(i) - f.r) + Math.abs(c.getY(i) - f.g) + Math.abs(c.getZ(i) - f.b) < 0.004) c.setXYZ(i, k.r, k.g, k.b); } return g; };
  const g = mergeGeos([hue(guestGeo(1, 0.7), [[GC.white, 0xe8601a], [GC.trim, 0xe4ec5a], [GC.pants, 0x2b3a4a]]), hue(headGeo(false, 0.7, true), [[GC.helm, 0xf2c21e]])]); g.scale(1.02, 1.02, 1.02); return g;
}
/** Avto za daljavo */
/** Oddaljen avto: ista silhueta (nos, poševna stekla, streha, kolesa) z malo trikotniki */
const carLite = () => {
  const bend = (g, f) => { const p = g.attributes.position; for (let i = 0; i < p.count; i++) { const v = f(p.getX(i), p.getY(i), p.getZ(i)); p.setXYZ(i, v[0], v[1], v[2]); } g.computeVertexNormals(); return g; };
  const body = bend(P(new THREE.BoxGeometry(1.82, 0.72, 4.3, 1, 1, 4), 0xffffff, 0, 0.62, 0), (x, y, z) => { const e = Math.abs(z) > 2; return [x * (e ? 0.88 : 1), y > 0.9 ? (z > 2 ? 0.8 : z > 1 ? 0.95 : 1.0) : e ? 0.36 : 0.24, z]; });
  const cab = bend(P(Box(1.62, 0.46, 3.0), 0x1a2029, 0, 1.23, -0.5), (x, y, z) => y > 1.2 ? [x * 0.84, 1.47, z > 0 ? 0.12 : -1.66] : [x, 0.98, z > 0 ? 1.0 : -2.02]);
  const roof = bend(P(Box(1.4, 0.05, 1.8), 0xffffff, 0, 1.49, -0.77), (x, y, z) => [x, y, z]);
  const a = [PM(18, body), PM(17, cab), PM(18, roof)]; for (const z of [-1.32, 1.34]) a.push(PM(14, P(Cyl(0.33, 0.33, 1.86, 9), 0x141619, 0, 0.33, z, 0, 0, Math.PI / 2)));
  return mergeGeos(a);
};
/** Velik kos razreži na polja, da se zunaj vidnega polja ne riše (neindeksirana ali indeksirana geometrija, isti podatki) */
function cullSplit(mesh, cell) {
  const g = mesh.geometry, p = g.attributes.position, ix = g.index ? g.index.array : null, n = ix ? ix.length : p.count, B = new Map(); for (let i = 0; i < n; i += 3) { const a = ix ? ix[i] : i, k = Math.floor(p.getX(a) / cell) + "," + Math.floor(p.getZ(a) / cell); let l = B.get(k); if (!l) B.set(k, (l = [])); if (ix) l.push(ix[i], ix[i + 1], ix[i + 2]); else l.push(i, i + 1, i + 2); }
  const out = []; for (const l of B.values()) { const q = new THREE.BufferGeometry(); for (const a in g.attributes) q.setAttribute(a, g.attributes[a]); q.setIndex(l); const b = new THREE.Box3(), v = new THREE.Vector3(); for (const i of l) b.expandByPoint(v.fromBufferAttribute(p, i)); q.boundingBox = b; q.boundingSphere = b.getBoundingSphere(new THREE.Sphere()); const m = new THREE.Mesh(q, mesh.material); m.name = mesh.name; m.castShadow = mesh.castShadow; m.receiveShadow = mesh.receiveShadow; m.renderOrder = mesh.renderOrder; out.push(m); }
  return out;
}
/** Karavan: zožena streha, zaobljen nos, steklo, platišča, luči; belo pobarva barva primerka */
function carGeometry() {
  const W = 0xffffff, D = 0x16191d, a = [];
  a.push(sideCut([[2.12, 0.34], [2.2, 0.55], [2.14, 0.76], [1.9, 0.88], [1.0, 1.0], [-1.95, 1.04], [-2.12, 0.98], [-2.18, 0.6], [-2.08, 0.32], [-1.75, 0.24], [1.75, 0.22]], 1.82, W, 18, 0, 0.09));
  a.push(sideCut([[1.02, 0.98], [0.2, 1.44], [-0.1, 1.5], [-1.5, 1.48], [-1.72, 1.42], [-2.02, 1.02]], 1.66, 0x1a2029, 17, 0, 0.04), sideCut([[0.14, 1.45], [-0.1, 1.53], [-1.5, 1.51], [-1.76, 1.42], [-1.5, 1.44], [-0.1, 1.46]], 1.6, W, 18, 0, 0.02));
  for (const s of [-1, 1]) {
    for (const [z, t] of [[-0.42, 0], [-1.35, 0.1]]) a.push(PM(10, P(Box(0.05, 0.5, 0.09), z < -1 ? W : D, s * 0.81, 1.24, z, t)));
    a.push(PM(8, P(Box(0.03, 0.03, 2.5), 0x59626c, s * 0.66, 1.57, -0.8)), PM(18, P(Box(0.16, 0.12, 0.2), W, s * 1.0, 1.08, 0.72)), PM(14, P(Box(0.03, 0.14, 2.3), D, s * 0.92, 0.36, 0)));
    for (const z of [-0.18, -1.12]) a.push(PM(8, P(Box(0.03, 0.03, 0.18), 0x59626c, s * 0.92, 0.86, z)));
    a.push(PM(0, P(Box(0.42, 0.13, 0.1), 0xf6f8fa, s * 0.62, 0.72, 2.16, -0.3)), PM(0, P(Box(0.16, 0.3, 0.06), 0xb3161b, s * 0.78, 0.86, -2.2)));
    for (const z of [-1.32, 1.34]) { a.push(PM(14, P(Cyl(0.39, 0.39, 0.08, 16), 0x0c0d0f, s * 0.86, 0.36, z, 0, 0, Math.PI / 2)), wheelX(0.33, 0.22, s * 0.84, 0.33, z, 0x1a1c1f, 14, 18), wheelX(0.215, 0.235, s * 0.84, 0.33, z, 0xb9c0c7, 8, 12), wheelX(0.06, 0.25, s * 0.84, 0.33, z, 0x2a2f36, 8, 8)); }
  }
  a.push(PM(16, P(Box(1.0, 0.2, 0.05), D, 0, 0.62, 2.25)), PM(16, P(Box(1.3, 0.14, 0.05), D, 0, 0.38, 2.2)), PM(0, P(Box(0.5, 0.11, 0.02), 0xf2f4f6, 0, 0.5, 2.29)), PM(0, P(Box(0.5, 0.11, 0.02), 0xf2f4f6, 0, 0.72, -2.27)), PM(10, P(Box(1.7, 0.16, 0.08), D, 0, 0.36, -2.18)), PM(4, P(Box(1.35, 0.05, 1.3), 0xf4f7fb, 0, 1.56, -0.8)));
  const g = mergeGeos(a), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const y = p.getY(i), z = Math.abs(p.getZ(i)); p.setX(i, p.getX(i) * (1 - clamp((y - 1.0) * 0.3, 0, 0.18)) * (1 - 0.13 * Math.pow(clamp((z - 1.5) / 0.75, 0, 1), 2))); } return g;
}
Object.assign(World3D.prototype, {
  /** Doda snovi že barvani geometriji (igralčev teptalec) */
  tagGeo(g) { const c = g.attributes.color; g.setAttribute("aM", matAttr(c.array, c.count, [[c.count]])); const a = g.attributes.aM.array; for (let i = 0; i < a.length; i += 2) { if (a[i] === 0 || a[i] === 13) a[i] = 10; a[i + 1] = 20; } return g; }
});
