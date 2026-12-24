
/* =====================================================================
   PRAVE ŽIČNICE KRVAVCA (po fotografijah): Zvoh 2023, Vrh Krvavca 2006, gondola
   ===================================================================== */
const REAL_SKIN = { Zvoh: "zvoh", "Vrh Krvavca": "vrh", "Gondola Krvavec": "gond", "Njivice 1": "njiv", "Njivice 2": "njiv", "Kriška planina": "kris", Gospinca: "gosp", "Tiha dolina": "tiha" };
const SKIN_TYPE = { zvoh: "chair6h", vrh: "chair6h", njiv: "chair2", kris: "chair2", gosp: "chair1", tiha: "chair4d" };
const skinOf = (name, type) => { const s = REAL_SKIN[name]; return s === "gond" ? (/gondola/.test(type) ? s : null) : s && type === SKIN_TYPE[s] ? s : null; };
const SKIN_VIS = { zvoh: { towerColor: 0xb4bac0, seatColor: 0xb51f29, bubble: 0x23262b }, vrh: { towerColor: 0x5f666d, seatColor: 0x23272d, bubble: false }, gond: { towerColor: 0x7d858c },
  njiv: { towerColor: 0xa9b8cc, seatColor: 0xe2b426, padColor: 0xe8701a }, kris: { towerColor: 0x8b969d, seatColor: 0x2c343c }, gosp: { towerColor: 0x6d757c, seatColor: 0x1d2024, padColor: 0xe8701a }, tiha: { towerColor: 0xc3c9ce, seatColor: 0x2b2f35, padColor: 0x2f6fb2 } };

/** Zaobljeno ohišje postaje: prerez [x, y, barva, zamik konca], dolžina L */
function stationHull(prof, L, y0) {
  const T = [[-1, 0.5], [-0.975, 0.74], [-0.93, 0.9], [-0.84, 1], [0.84, 1], [0.93, 0.9], [0.975, 0.74], [1, 0.5]], pos = [], nor = [], col = [], c = new THREE.Color();
  const pt = (k, j, s) => { const [x, y, , cut] = prof[k], [t, w] = T[j]; return [s * x * w, y0 + y, t * (L / 2 - cut)]; };
  const face = (a, b, d, e, hex) => { for (const tr of [[a, b, d], [a, d, e]]) { const u = tr[1].map((v, i) => v - tr[0][i]), v = tr[2].map((q, i) => q - tr[0][i]); let n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]]; const l = Math.hypot(...n) || 1; n = n.map((q) => q / l); c.setHex(hex); for (const p of tr) { pos.push(...p); nor.push(...n); col.push(c.r, c.g, c.b); } } };
  for (let k = 0; k < prof.length - 1; k++) for (let j = 0; j < T.length - 1; j++) { face(pt(k, j + 1, 1), pt(k, j, 1), pt(k + 1, j, 1), pt(k + 1, j + 1, 1), prof[k][2]); face(pt(k, j, -1), pt(k, j + 1, -1), pt(k + 1, j + 1, -1), pt(k + 1, j, -1), prof[k][2]); }
  for (let k = 0; k < prof.length - 1; k++) for (const j of [0, T.length - 1]) j ? face(pt(k, j, -1), pt(k, j, 1), pt(k + 1, j, 1), pt(k + 1, j, -1), prof[k][2]) : face(pt(k, j, 1), pt(k, j, -1), pt(k + 1, j, -1), pt(k + 1, j, 1), prof[k][2]);
  const e = prof.length - 1; for (let j = 0; j < T.length - 1; j++) { face(pt(e, j, -1), pt(e, j + 1, -1), pt(e, j + 1, 1), pt(e, j, 1), prof[e][2]); face(pt(0, j, 1), pt(0, j + 1, 1), pt(0, j + 1, -1), pt(0, j, -1), prof[0][2]); }
  const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute("normal", new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute("color", new THREE.Float32BufferAttribute(col, 3));
  return g;
}

/** Gladko ohišje sodobne postaje: tloris z zaobljenima koncema, prerez [zamik ob strani, zamik na koncu, višina] */
function leitnerHull(L, W, y0) {
  const E = 5.4, S = L / 2 - E, SM = (a, b, k) => a + (b - a) * k;
  // u 0..4: desna stran, sprednji lok, leva stran, zadnji lok
  const at = (u, d, e) => { const k = ((u % 4) + 4) % 4, w = Math.max(0.05, W - d), r = Math.max(0.05, E - e), f = k % 1; if (k < 1) return [w, SM(-S, S, f)]; if (k < 2) { const a = f * Math.PI; return [Math.sign(Math.cos(a)) * w * Math.pow(Math.abs(Math.cos(a)), 0.82), S + r * Math.pow(Math.sin(a), 0.82)]; } if (k < 3) return [-w, SM(S, -S, f)]; const a = f * Math.PI; return [-Math.sign(Math.cos(a)) * w * Math.pow(Math.abs(Math.cos(a)), 0.82), -S - r * Math.pow(Math.sin(a), 0.82)]; };
  const us = []; for (let i = 0; i < 8; i++) us.push(i / 8); for (let i = 0; i < 18; i++) us.push(1 + i / 18); for (let i = 0; i < 8; i++) us.push(2 + i / 8); for (let i = 0; i <= 18; i++) us.push(3 + i / 18);
  const grid = (rows, U, hex, off = 0) => {
    const n = U.length, pos = [], ix = []; for (const [d, e, y] of rows) for (const u of U) { const [x, z] = at(u, d - off, e - off); pos.push(x, y0 + y, z); }
    for (let r = 0; r < rows.length - 1; r++) for (let i = 0; i < n - 1; i++) { const a = r * n + i, b = a + n; ix.push(a, b, a + 1, a + 1, b, b + 1); }
    const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(ix); g.computeVertexNormals();
    const N = g.attributes.normal, q = Math.floor(n / 3) + n * Math.floor((rows.length - 1) / 2);
    if (N.getX(q) * pos[q * 3] + N.getZ(q) * pos[q * 3 + 2] < 0) { for (let i = 0; i < ix.length; i += 3) { const t = ix[i]; ix[i] = ix[i + 1]; ix[i + 1] = t; } g.setIndex(ix); g.computeVertexNormals(); }
    if (U.length > 20) for (let r = 0; r < rows.length; r++) { const a = r * n, b = a + n - 1, v = [0, 1, 2].map((c) => N.array[a * 3 + c] + N.array[b * 3 + c]), l = Math.hypot(...v) || 1; v.forEach((p, c) => { N.array[a * 3 + c] = N.array[b * 3 + c] = p / l; }); }      // brez šiva
    const o = g.toNonIndexed(), c = new THREE.Color(hex), col = new Float32Array(o.attributes.position.count * 3); for (let i = 0; i < col.length; i += 3) { col[i] = c.r; col[i + 1] = c.g; col[i + 2] = c.b; } o.setAttribute("color", new THREE.BufferAttribute(col, 3)); return o;
  };
  const low = [[1.45, 2.9, -0.8], [1.02, 2.05, -0.62], [0.66, 1.32, -0.28], [0.38, 0.78, 0.18], [0.18, 0.38, 0.68], [0.06, 0.13, 1.16], [0, 0, 1.55]], band = [[-0.07, -0.07, 1.53], [-0.09, -0.09, 1.72], [-0.07, -0.07, 1.9], [0.06, 0.06, 1.92]], top = [];
  for (let i = 0; i <= 9; i++) { const a = (i / 9) * Math.PI * 0.5; top.push([0.07 + (W - 0.75) * (1 - Math.cos(a)), 0.07 + (E - 0.6) * (1 - Math.cos(a)), 1.9 + 2.35 * Math.sin(a)]); }
  const hull = [grid(low, us, 0x343f45)], dome = [grid(top, us, 0x141b33)], trim = [grid(band, us, 0xd8232b), P(Box(W * 1.25, 0.16, L - 6.4), 0xe4e7e9, 0, y0 - 0.78, 0), P(Box(3.4, 0.6, L - 9), 0xcfd4d7, 0, y0 - 1.05, 0)];
  // rebra kupole in stiki pločevine
  const cuts = []; for (let i = 0; i <= 5; i++) for (const s of [0, 2]) cuts.push([s + i / 5, 0.075 / (2 * S)]); for (const s of [1, 3]) for (const f of [0.22, 0.4, 0.6, 0.78]) cuts.push([s + f, 0.011]);
  for (const [u, w] of cuts) { trim.push(grid(top, [u - w, u, u + w], 0x0c0e12, 0.05)); trim.push(grid(low, [u - w * 0.45, u, u + w * 0.45], 0x1b2124, 0.02)); }
  trim.push(P(Box(1.55, 0.3, 2 * S + 1.4), 0x101215, 0, y0 + 4.27, 0), P(Box(1.2, 0.1, 2 * S + 0.6), 0xeef3f8, 0, y0 + 4.45, 0));
  for (const s of [-1, 1]) trim.push(P(Box(1.2, 0.2, 2.6), 0x101215, 0, y0 + 3.98, s * (S + 1.7), s * 0.24, 0, 0));
  return { hull, dome, trim };
}

/** Vrh Zvoha okoli postaje: vrv s količki ob robu, opozorilna tabla in lesena ograja (po spletni kameri) */
function zvohSummit(w, B, dx, dz) {
  const G = [], gy = w.gy, at = (r, f) => [B.x - dz * r + dx * f, B.z + dx * r + dz * f], yaw = Math.atan2(dx, dz), seg = (a, b, h, t, hex, hh = t) => { const [ax, az] = a, [bx, bz] = b, l = Math.hypot(bx - ax, bz - az), ya = gy(ax, az), yb = gy(bx, bz); G.push(P(Box(t, hh, l), hex, (ax + bx) / 2, (ya + yb) / 2 + h, (az + bz) / 2, -Math.atan2(yb - ya, l), Math.atan2(bx - ax, bz - az), 0)); };
  const onP = (x, z) => w.d.pistes.some((p) => p.points.some((c) => Math.hypot(c.x - x, c.z - z) < p.width * 0.5 + 6)) || (w.d.raceLine || []).some((c) => Math.hypot(c.x - x, c.z - z) < 10);
  let q = null; for (let i = 0; i <= 11; i++) { const p = at(24 - Math.pow((i - 5.5) / 5.5, 2) * 5, 20 - i * 5.5), y = gy(...p); if (onP(...p)) { q = null; continue; } G.push(P(Cyl(0.035, 0.045, 1.7, 6), i % 2 ? 0xd8232b : 0x23282e, p[0], y + 0.8, p[1])); if (q) for (const h of [0.75, 1.25]) seg(q, p, h, 0.03, 0x2a2f36); q = p; }
  q = null; for (let i = 0; i <= 6; i++) { const p = at(-15 - i * 0.7, 18 - i * 2.6), y = gy(...p); G.push(P(Cyl(0.08, 0.1, 1.5, 7), 0x6b4a30, p[0], y + 0.65, p[1], 0.05 * (i % 3 - 1), 0, 0.04)); if (q) for (const h of [0.45, 0.8, 1.15]) seg(q, p, h + (i % 2) * 0.05, 0.075, i % 2 ? 0x7a5637 : 0x6b4a30, 0.12); q = p; }
  const s = [[15, 9], [13, -9], [-9, -14], [9, 17]].map((c) => at(...c)).find((c) => !onP(...c)) || at(8, 3), y = gy(...s); for (const k of [-0.62, 0.62]) G.push(P(Cyl(0.03, 0.03, 1.5, 6), 0x9aa0a6, s[0] + Math.cos(yaw) * k, y + 0.7, s[1] - Math.sin(yaw) * k)); G.push(P(Box(1.3, 0.95, 0.05), 0xf2b51d, s[0], y + 1.05, s[1], 0, yaw, 0), P(Box(0.62, 0.42, 0.07), 0x1a1a1a, s[0], y + 1.2, s[1], 0, yaw, 0), P(Box(0.9, 0.1, 0.07), 0x1a1a1a, s[0], y + 0.82, s[1], 0, yaw, 0));
  return mergeGeos(G);
}

/** Manjše žičnice: Njivice (Girak, lesena streha), Kriška planina (Poma, steklena kabina na nosilcu), Gospinca, Tiha dolina */
function smallStation(skin, isTop, V, H, dz, { parts, win, glass, signs }) {
  const C = V.towerColor, SNOW = 0xf3f6fb, WOOD = 0x6b4a30, DARK = 0x3a322c, b = (w, h, l, x, y, z, hex, rx = 0, ry = 0, rz = 0) => parts.push(P(Box(w, h, l), hex, x, y, z, rx, ry, rz));
  const post = (r, x, z, top, hex) => parts.push(P(Cyl(r, r * 1.12, top + 6, 14), hex, x, top / 2 - 3, z));
  const sign = (tx, x, y, z, w, h, bg, fg) => { for (const s of [-1, 1]) signs.push([tx, s * x, y, z, (s * Math.PI) / 2, w, h, bg, fg]); };
  /** lesena hiška z dvokapno streho; sleme vzdolž z */
  const hut = (x, z, w, l, h, y0 = 0) => {
    b(w, 4, l, x, y0 - 1.9, z, 0x8f8a80); b(w, h, l, x, y0 + h / 2, z, WOOD);
    for (let i = 0; i < 6; i++) b(w * (1 - i / 6), 0.2, l, x, y0 + h + 0.1 + i * 0.17, z, WOOD);
    for (const s of [-1, 1]) { b(w * 0.66, 0.12, l + 0.7, x + s * w * 0.29, y0 + h + 0.52, z, DARK, 0, 0, -s * 0.52); b(w * 0.64, 0.16, l + 0.6, x + s * w * 0.29, y0 + h + 0.66, z, SNOW, 0, 0, -s * 0.52); }
    win.push(P(Box(0.08, 0.9, l * 0.5), 0xffffff, x - w / 2 - 0.03, y0 + h * 0.62, z), P(Box(w * 0.5, 0.9, 0.08), 0xffffff, x, y0 + h * 0.62, z - dz * (l / 2 + 0.03)));
  };
  if (skin === "njiv") {
    post(0.5, 0, 0, H - 0.5, C); b(0.5, 0.45, 7, 0, H + 0.75, 0, C); parts.push(P(Cyl(0.85, 0.85, 1.7, 14), V.padColor, 0, 0.85, 0));
    if (isTop) { post(0.3, 0, dz * 3.2, H + 0.6, C); hut(-3.9, dz * 2.5, 2.2, 2.4, 2.2); }
    else {
      // lopa na lesenih stebrih, streha iz skodel, zadaj deske
      const W = 7, L = 9, zc = dz * 0.6, e = H + 1.1, a = 0.5;
      for (const x of [-W / 2 + 0.3, W / 2 - 0.3]) for (const z of [-L / 2 + 0.3, 0, L / 2 - 0.3]) { b(0.34, e + 5, 0.34, x, e / 2 - 2.5, zc + z, WOOD); b(0.16, 1.7, 0.16, x * 0.86, e - 0.6, zc + z, WOOD, 0, 0, Math.sign(x) * -0.75); }
      b(W, 4.6, 0.3, 0, -0.9, zc + dz * (L / 2 - 0.2), 0x8f8a80); for (let i = 0; i < 24; i++) b(0.27, e - 1.2, 0.08, -W / 2 + 0.16 + i * 0.29, 1.2 + (e - 1.2) / 2, zc + dz * (L / 2 - 0.2), i % 3 ? WOOD : 0x5c3f28);
      for (const z of [-1, 1]) for (let i = 0; i < 9; i++) b(W * (1 - i / 9), 0.23, 0.12, 0, e + 0.1 + i * 0.215, zc + z * (L / 2 - 0.1), i % 2 ? WOOD : 0x5c3f28);
      for (const s of [-1, 1]) { for (let i = 0; i < 9; i++) b(0.62, 0.08, L + 1.2, s * (0.25 + i * 0.47), e + 2.02 - i * 0.255, zc, i % 2 ? 0x57504a : 0x48413b, 0, 0, -s * (a - 0.14)); b(4.2, 0.2, L + 0.9, s * 2.05, e + 1.2, zc, SNOW, 0, 0, -s * a); }
      signs.push(["NJIVICE", 0, e + 0.55, zc - dz * (L / 2 + 0.02), dz > 0 ? Math.PI : 0, 3.6, 0.7, "#3b2616", "#ffe6b0"]);
      for (const x of [-1.9, 1.9]) b(0.08, 1.1, 5, x * 1.5, 0.6, -dz * 6.5, 0x8b9299);
    }
  } else if (skin === "kris") {
    const G = 0x98a2a6;
    b(1.7, H + 7, 1.7, 0, (H + 1.4) / 2 - 2.8, dz * 4.4, G); b(0.9, 0.7, 9.6, 0, H + 1.15, -dz * 0.2, G); post(0.24, 0, 0, H + 0.9, G);
    for (const s of [-1, 1]) b(0.45, H + 7, 0.45, s * 2.7, (H + 1.6) / 2 - 2.8, -dz * 5, G); b(5.9, 0.45, 0.45, 0, H + 1.7, -dz * 5, G);
    if (!isTop) {
      // steklena kabina z obokano streho nad pogonskim kolesom, spodaj skodle
      const R = 1.65, L = 5, y = H + 2.7; b(R * 2, 0.25, L, 0, H + 1.6, 0, 0xd8dcde);
      glass.push(P(Box(R * 2 - 0.1, y - H - 1.7, L - 0.1), 0xffffff, 0, (y + H + 1.7) / 2, 0));
      for (let i = 0; i < 10; i++) { const t = ((i + 0.5) / 10) * Math.PI; const w = R * 0.33, X = Math.cos(t) * R, Y = y + Math.sin(t) * R * 0.8; glass.push(P(Box(w, 0.05, L - 0.1), 0xffffff, X, Y, 0, 0, 0, t + Math.PI / 2)); for (const z of [-L / 2, -L / 6, L / 6, L / 2]) b(w * 1.08, 0.13, 0.13, X, Y, z, 0xe3e6e8, 0, 0, t + Math.PI / 2); }
      for (const s of [-1, 1]) for (const z of [-L / 2, -L / 6, L / 6, L / 2]) b(0.13, y - H - 1.5, 0.13, s * R, (y + H + 1.6) / 2, z, 0xe3e6e8);
      b(1.1, 0.5, 1.6, 0, H + 2.1, dz, 0x59626a); b(0.5, 0.18, 2.2, 0, y + R * 0.8 + 0.1, 0, SNOW);
      for (const s of [-1, 1]) for (let i = 0; i < 17; i++) b(0.06, 1.5, 0.27, s * 2.05, H + 0.95, -L / 2 + 0.16 + i * 0.295, i % 3 ? 0x4b423b : 0x5d5249, 0, 0, s * 0.5);
      parts.push(P(Cyl(0.09, 0.13, 8, 8), 0x7d868b, 0.4, H + 5, dz * 4.6)); b(1.1, 0.1, 0.1, 0.9, H + 7.4, dz * 4.6, 0x7d868b); b(0.5, 0.4, 0.6, 1.5, H + 7.3, dz * 4.6, 0xdfe3e6);
      signs.push(["KRIŠKA PLANINA", 0, H + 1.72, -dz * 5.24, dz > 0 ? Math.PI : 0, 4.6, 0.5, "#4b423b", "#ffffff"]);
      hut(-4.6, dz * 3.4, 2.6, 3, 2.3);
    } else hut(4.4, dz * 3, 2.4, 2.6, 2.2);
  } else if (skin === "gosp") {
    for (const s of [-1, 1]) { b(0.24, H + 6.6, 0.24, s * 0.6, (H + 0.6) / 2 - 3, dz * 1.9, C); b(0.24, H + 6.6, 0.24, s * 0.6, (H + 0.6) / 2 - 3, -dz * 1.9, C); b(0.2, 0.3, 5, s * 0.6, H + 0.75, 0, C); }
    for (let i = 0; i < 3; i++) b(1.4, 0.12, 0.12, 0, 0.8 + i * H * 0.34, dz * 1.9, C, 0, 0, i % 2 ? 0.5 : -0.5);
    b(1.3, 1.2, 0.5, 0, 0.7, -dz * 2.1, V.padColor); hut(3.6, dz * 1.6, 2, 2.2, 2.1); sign(isTop ? "GOSPINCA" : "GOSPINCA 1492 m", 0.74, H + 0.78, 0, 3, 0.42, "#6d757c", "#ffffff");
  } else {
    post(0.62, 0, 0, H - 0.4, 0xb3b9be); b(0.7, 0.55, 8, 0, H - 1.05, 0, 0xb3b9be); post(0.32, 0, dz * 3.6, H - 1, 0xb3b9be); parts.push(P(Cyl(1.05, 1.05, 1.5, 16), V.padColor, 0, 0.75, 0));
    parts.push(stationHull([[1.2, 0.05, 0x9aa1a7, 0.8], [1.75, 0.35, 0xeceff1, 0.2], [1.75, 0.95, 0xeceff1, 0.1], [1.5, 1.4, 0xd5dadd, 0.6], [0.8, 1.6, SNOW, 1.2]], 8.4, H + 0.35)); sign("TIHA DOLINA", 1.8, H + 0.98, 0, 3.4, 0.5, "#eceff1", "#24588f");
    b(2.8, 4, 2.8, 4.7, -1.8, dz * 2.6, 0x8f8a80); b(2.6, 2.5, 2.6, 4.7, 1.4, dz * 2.6, 0xe9ecee); b(3.2, 0.25, 3.2, 4.7, 2.8, dz * 2.6, 0x2f6fb2); b(3, 0.18, 3, 4.7, 3, dz * 2.6, SNOW);
    win.push(P(Box(0.08, 1.1, 1.9), 0xffffff, 3.37, 1.75, dz * 2.6), P(Box(1.9, 1.1, 0.08), 0xffffff, 4.7, 1.75, dz * 2.6 - dz * 1.34));
    if (!isTop) for (let i = 0; i < 4; i++) { b(0.32, 1.2, 0.9, (i - 1.5) * 0.95, 0.8, 11, 0xb3b9be); }
  }
}

function realStation(skin, isTop, V, vis) {
  const [, h] = vis.stationSize, H = h * 0.8, parts = [], win = [], glass = [], lamp = [], signs = [], dz = isTop ? 1 : -1, SNOW = 0xf3f6fb, hull = [], dome = [];
  if (skin === "zvoh") {
    // po spletni kameri na vrhu in fotografijah z odprtja: zaobljeno ohišje, rdeč pas, steklena kupola z rebri
    const o = leitnerHull(23.5, 3.25, H - 0.55); hull.push(...o.hull); dome.push(...o.dome); parts.push(...o.trim);
    for (const s of [-1, 1]) signs.push(["ZVOH", s * 3.33, H + 0.46, dz * 1.5, (s * Math.PI) / 2, 4.4, 1.3, null, "#ffffff"], ["1596m - 1965m", s * 3.31, H + 0.4, dz * 1.5 - s * 4.6, (s * Math.PI) / 2, 3.4, 0.6, null, "#ffffff"]);
    parts.push(P(Cyl(0.52, 0.52, H + 6, 18), 0xaab0b6, 0, H / 2 - 3.4, -dz * 6), P(Cyl(0.75, 0.75, 0.2, 18), 0x8a9096, 0, 0.12, -dz * 6), P(Box(1.7, H + 6, 1.5), 0xc9c5ba, 0, H / 2 - 3.4, dz * 4), P(Box(4.2, 0.5, 17), 0xaab0b6, 0, H - 1.2, 0));
    for (let i = 0; i < 9; i++) parts.push(P(Box(0.7, 0.05, 0.12), 0xc3c8cd, -1.8, 0.3 + i * H * 0.1, -dz * (8.2 + i * 0.12))); for (const s of [-0.35, 0.35]) parts.push(P(Box(0.05, H, 0.05), 0xc3c8cd, -1.8 + s, H / 2, -dz * 8.7, dz * 0.17));
    // kabina iz macesnovih letev s temno ravno streho
    const kx = 8.2, kz = dz * 7.5; parts.push(P(Box(4.4, 5, 3.6), 0x8f8a80, kx, -2.4, kz), P(Box(4.3, 2.75, 3.4), 0xb67a40, kx, 1.45, kz), P(Box(4.9, 0.28, 4.1), 0x23262b, kx, 2.95, kz), P(Box(4.7, 0.22, 3.9), SNOW, kx, 3.2, kz), P(Box(0.1, 2.3, 1.5), 0x23262b, kx - 2.18, 1.35, kz));
    for (let i = 0; i < 17; i++) for (const s of [-1, 1]) parts.push(P(Box(0.05, 2.7, 0.05), 0x8f5a2b, kx - 2 + i * 0.25, 1.45, kz + s * 1.72));
    win.push(P(Box(0.08, 1.7, 1.2), 0xffffff, kx - 2.24, 1.4, kz), P(Box(1.4, 1.2, 0.08), 0xffffff, kx - 1.2, 1.6, kz - dz * 1.78));
    // vstopni prostor, sneg in vrata za vozovnice
    if (!isTop) for (let i = 0; i < 6; i++) parts.push(P(Box(0.35, 1.25, 1), 0x2b2f35, (i - 2.5) * 1.05, 0.9, 16), P(Box(0.6, 0.06, 0.1), 0xd01f2b, (i - 2.5) * 1.05 + 0.4, 1.1, 16));
  } else if (skin === "vrh") {
    // belo ohišje z modrim robom, okna čez ves hrbet, en močan steber
    const L = 19, A = 0xf0f2f4, BL = 0x2f6fb2, GL = 0x1a2029;
    parts.push(stationHull([[1.9, -0.7, 0xd9dcdf, 2.2], [3.3, 0.05, A, 0.5], [3.45, 0.5, A, 0.1], [3.35, 1.05, BL, 0], [3.3, 1.25, GL, 0.2], [2.95, 2.75, BL, 0.8], [2.85, 2.95, A, 0.9], [1.7, 3.5, A, 1.6]], L, H - 0.7));
    for (const s of [-1, 1]) for (let i = -6; i <= 6; i++) parts.push(P(Box(0.05, 1.5, 0.09), A, s * 3.14, H + 1.3, i * 1.3, 0, 0, s * 0.23));
    for (const s of [-1, 1]) signs.push(["VRH KRVAVCA", s * 3.52, H + 0.02, 0, (s * Math.PI) / 2, 5, 0.62, "#f0f2f4", "#24588f"]);
    parts.push(P(Cyl(0.95, 1.05, H + 6, 20), 0x7d848b, 0, H / 2 - 3.4, 0), P(Box(4.6, 0.55, 12), 0x8d949b, 0, H - 1.25, 0), P(Box(1, H + 6, 1), 0x7d848b, 0, H / 2 - 3.4, -dz * 6.5));
    const kx = 7.2, kz = dz * 6; parts.push(P(Box(3.4, 6, 3.4), 0x9a9c98, kx, -2.2, kz), P(Box(3.2, 2.5, 3.2), 0xeef0f1, kx, 1.9, kz), P(Box(3.9, 0.3, 3.9), BL, kx, 3.3, kz), P(Box(3.6, 0.2, 3.6), SNOW, kx, 3.55, kz));
    win.push(P(Box(0.08, 1.2, 2.4), 0xffffff, kx - 1.64, 2.2, kz), P(Box(2.4, 1.2, 0.08), 0xffffff, kx, 2.2, kz - dz * 1.64));
  } else if (skin === "njiv" || skin === "kris" || skin === "gosp" || skin === "tiha") {
    smallStation(skin, isTop, V, H, dz, { parts, win, glass, signs });
  } else {
    // gondola: modra jeklena konstrukcija na betonskih stebrih
    const BL = 0x2c78c0, D = 0x1d4f86, L = 19, W = 12, y = 1.2;
    parts.push(P(Box(W + 3, 7, L), 0xc4c1b8, 0, -2.6, 0), P(Box(W + 3.4, 0.35, L + 0.4), 0xd8d5cc, 0, 1.0, 0));
    parts.push(P(Box(W, H * 0.85, L * 0.55), BL, 0, y + H * 0.45, dz * L * 0.22), P(Box(W + 1.2, 0.4, L * 0.62), D, 0, y + H * 0.92, dz * L * 0.22), P(Box(W + 0.9, 0.3, L * 0.6), SNOW, 0, y + H * 0.92 + 0.34, dz * L * 0.22));
    for (let i = 0; i < 24; i++) for (const s of [-1, 1]) parts.push(P(Box(0.08, H * 0.84, 0.12), D, s * (W / 2 + 0.03), y + H * 0.45, dz * L * 0.22 + (i - 11.5) * 0.43));
    for (const s of [-1, 1]) for (let i = 0; i < 4; i++) win.push(P(Box(0.1, 1.3, 1.6), 0xffffff, s * (W / 2 + 0.1), y + H * 0.55, dz * L * 0.22 + (i - 1.5) * 2.4));
    for (let k = 0; k <= 14; k++) { const a = (k / 14) * Math.PI, X = Math.cos(a) * W * 0.52, Zc = -dz * (1.2 + Math.sin(a) * L * 0.42), a2 = ((k + 1) / 14) * Math.PI, X2 = Math.cos(a2) * W * 0.52, Z2 = -dz * (1.2 + Math.sin(a2) * L * 0.42), l = Math.hypot(X2 - X, Z2 - Zc), ya = Math.atan2(X2 - X, Z2 - Zc); if (k < 14) for (const [yy, t] of [[H + 1.6, 0.34], [H + 0.2, 0.24]]) parts.push(P(Box(t, t, l), BL, (X + X2) / 2, yy, (Zc + Z2) / 2, 0, ya, 0)); parts.push(P(Box(0.18, 1.5, 0.18), BL, X, H + 0.9, Zc)); if (k % 2 === 0) parts.push(P(Box(0.14, 0.14, Math.hypot(X, Zc)), BL, X / 2, H + 1.75, Zc / 2, 0, Math.atan2(X, Zc), 0)); if (k % 3 === 1) parts.push(P(Cyl(0.32, 0.32, 5, 12), 0xc4c1b8, X * 1.1, -1.4, Zc * 1.06)); }
    for (const x of [-W * 0.36, W * 0.36]) parts.push(P(Box(0.6, H + 1.4, 0.6), D, x, (H + 1.4) / 2, -dz * 3.4));
    for (let i = 0; i < 12; i++) parts.push(P(Box(0.06, 1.1, 0.06), 0xb9bec4, -W / 2 - 1.2 + i * 1.3, 1.7, -dz * L * 0.5)); parts.push(P(Box(W + 3, 0.08, 0.08), 0xb9bec4, 0, 2.2, -dz * L * 0.5));
    signs.push([isTop ? "KRVAVEC 1482 m" : "GONDOLA KRVAVEC", W / 2 + 0.18, y + H * 0.2, dz * L * 0.22, Math.PI / 2, 5.6, 0.8, "#2c78c0", "#ffffff"], [isTop ? "KRVAVEC 1482 m" : "GONDOLA KRVAVEC", -W / 2 - 0.18, y + H * 0.2, dz * L * 0.22, -Math.PI / 2, 5.6, 0.8, "#2c78c0", "#ffffff"]);
  }
  return { parts, win, glass, lamp, signs, hull, dome };
}
