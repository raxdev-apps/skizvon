
/* =====================================================================
   PRAVE STAVBE KRVAVCA: tloris z zemljevida, kap, sleme in smer strehe z lidarja.
   Fasade, okna in balkoni so dodani po vzoru gorskih stavb.
   ===================================================================== */
Object.assign(World3D.prototype, {
  _buildHouses(list) {
    const pos = [], nor = [], col = [], win = [], tag = [], rng = mulberry32(271), G = new THREE.Group(), gy = this.gy, d = this.d;
    this.houseObs = []; const spots = [];
    const c1 = new THREE.Color();
    let fm = -1, eT = null;                                                       // vsiljena snov, višina napušča za senco pod njim
    const rich = this.q.trees > 2500, mOf = new Map(), mat = (h) => { let m = mOf.get(h); if (m === undefined) mOf.set(h, (m = matOfHex(h))); return m; };
    const tri = (A, B, C, hex) => {
      const ux = B[0] - A[0], uy = B[1] - A[1], uz = B[2] - A[2], vx = C[0] - A[0], vy = C[1] - A[1], vz = C[2] - A[2];
      let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx; const l = Math.hypot(nx, ny, nz) || 1; nx /= l; ny /= l; nz /= l;
      c1.setHex(hex); for (const p of [A, B, C]) { pos.push(p[0], p[1], p[2]); nor.push(nx, ny, nz); col.push(c1.r, c1.g, c1.b); tag.push(fm < 0 ? mat(hex) : fm, eT === null ? 9 : Math.max(0, eT - p[1])); }
    };
    /** Mehka snežna odeja: rob se zaobli, površina rahlo valovi. pt(u, v) = točka na strehi, r0/r1 = zaobljen spodnji/zgornji rob */
    const pillow = (pt, LU, LV, r0, r1, H = 0.42) => {
      const E = Math.min(0.5, LU / 4, LV / 3), cut = (L, a, b) => { const o = []; if (a) o.push(...(rich ? [0, 0.08, 0.36, 1] : [0, 0.15, 1]).map((k) => k * E)); else o.push(0); const s = a ? E : 0, e = L - (b ? E : 0), n = Math.max(1, Math.round((e - s) / (rich ? 2.6 : 5))); for (let i = 1; i <= n; i++) o.push(s + ((e - s) * i) / n); if (b) o.push(...(rich ? [0.36, 0.08, 0] : [0.15, 0]).map((k) => L - k * E)); return o; };
      const U = cut(LU, 1, 1), V = cut(LV, r0, r1), nu = U.length, e = (d) => { const k = clamp(d / E, 0, 1); return Math.sqrt(1 - (1 - k) * (1 - k)); }, Q = [], N = [];
      for (const v of V) for (const u of U) { const p = pt(u, v), k = e(Math.min(u, LU - u)) * (r0 ? e(v) : 1) * (r1 ? e(LV - v) : 1); p[1] += k * (H + (Math.sin(p[0] * 0.9 + p[2] * 0.4) + Math.sin(p[2] * 1.1 - p[0] * 0.5 + 2)) * 0.045); Q.push(p); }
      const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], nv = V.length; let flip = 1;
      for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = sub(Q[j * nu + Math.min(nu - 1, i + 1)], Q[j * nu + Math.max(0, i - 1)]), b = sub(Q[Math.min(nv - 1, j + 1) * nu + i], Q[Math.max(0, j - 1) * nu + i]); let n = [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]; const l = Math.hypot(...n) || 1; if (i === (nu >> 1) && j === (nv >> 1)) flip = n[1] < 0 ? -1 : 1; N.push(n.map((x) => x / l)); }
      c1.setHex(0xf3f6fb); for (let j = 0; j < nv - 1; j++) for (let i = 0; i < nu - 1; i++) { const a = j * nu + i, b = a + 1, c = a + nu, d = c + 1; for (const k of flip > 0 ? [a, b, d, a, d, c] : [a, d, b, a, c, d]) { pos.push(...Q[k]); nor.push(...N[k].map((x) => x * flip)); col.push(c1.r, c1.g, c1.b); tag.push(4, 9); } }
    };

    const quad = (A, B, C, D, hex) => { tri(A, B, C, hex); tri(A, C, D, hex); };
    const DORM = [[[-13, 1, 0.12, 4], [0.3, 1, 0.12, 2.6], [5, 1, 0.12, 2.6], [-7.3, 1, 0.42, 2.6], [0.3, 1, 0.42, 2.6], [4.4, 1, 0.42, 2.6], [-0.8, 1, 0.7, 2.3], [7, 1, 0.7, 2.3], [-9, -1, 0.34, 2.6], [-4, -1, 0.34, 2.6], [-9, -1, 0.66, 2.3], [-4, -1, 0.66, 2.3]], [[-2.4, 1, 0.42, 3], [2.4, 1, 0.42, 3], [-7, -1, 0.3, 2.3], [-2.5, -1, 0.3, 2.3], [-2.5, -1, 0.62, 2.3]]];
    const PL = [0xeee7d9, 0xf3efe6, 0xe6dcc8], WD = [0x6d4a2f, 0x7c5636, 0x5c4030, 0x8a6240, 0x4f3a2c], SH = [0x2f5d46, 0x7d2b24, 0x3c4f66], SNOW = 0xf3f6fb;
    for (let b of list) {
      { const [x, z] = b.p[0]; if (x > 40 && x < 76 && z > -657 && z < -610) continue; }
      if (!b.n && b.a < 200 && d.lifts.some((L) => ["bottom", "top"].some((e) => Math.hypot(L[e].x - b.p[0][0], L[e].z - b.p[0][1]) < 17))) continue;   // to je postaja žičnice, ki ima svoj model
      const gs = Math.hypot(b.p[0][0] + 868, b.p[0][1] + 420) < 22;              // stavba zgornje postaje gondole: krem stene, moder rob
      if (gs) { const g = d.lifts.find((L) => L.name === "Gondola Krvavec"); if (g) b = { ...b, p: b.p.filter((q) => Math.hypot(q[0] - g.top.x, q[1] - g.top.z) > 12) }; if (!b.p.length) continue; }
      if (b.k === "tower" || b.k === "mast") continue;                          // oddajnik je sestavljen posebej
      const hk = b.n === "Hotel Raj";                                         // Hotel Krvavec: krila, frčade in vhod po lidarju (0,5 m) in fotografijah
      if (hk) b = { ...b, p: [[-533.5, -973.4, 17, 36, -0.49, 1596.2, 1601.7, 7.6, 2], [-547.5, -978.2, 26.3, 14.5, -0.49, 1596.6, 1602.6, 6.7, 1], [-546, -961.7, 16.3, 10.3, -0.49, 1596, 1602.2, 0, 0], [-540.8, -954.6, 16, 8, -0.49, 1595.8, 1599.2, 0, 0]] };
      if (d.gradeDy) { const dy = b.p.map((q) => d.gradeDy(q[0], q[1])).reduce((a, v) => a + v, 0) / b.p.length; if (Math.abs(dy) > 0.25) b = { ...b, p: b.p.map((q) => { const r = q.slice(); r[5] += dy; r[6] += dy; return r; }) }; }      // teren pod hišo je preoblikovan za tekmo: hiša gre z njim
      const near = Math.hypot(b.p[0][0] + 470, b.p[0][1] + 1010) < 95, big = b.k === "hotel", mast = b.k === "mast", chapel = b.k === "chapel", plaster = gs ? 0xe9e2cf : PL[Math.floor(rng() * 3)], wood = gs ? 0x2c78c0 : hk ? 0x54301f : near ? [0x9a6233, 0x8a5a34, 0xa86a35][Math.floor(rng() * 3)] : WD[Math.floor(rng() * 5)], shut = SH[Math.floor(rng() * 3)], trim = hk ? 0x6b2f22 : big ? 0xf7f5ef : 0xe9dfcc;
      // enotni zapis: x' vzdolž slemena, z' čez streho
      const parts = b.p.map(([x, z, w, l, th, g, e, s, ty]) => { const sw = ty === 2 || ty === 4, ph = -th + (sw ? Math.PI / 2 : 0); return { x, z, w: sw ? l : w, l: sw ? w : l, c: Math.cos(ph), s: Math.sin(ph), ph, g, e, r: s, t: ty === 0 ? 0 : ty < 3 ? 1 : 3 }; });
      const roofAt = (q, v) => (q.t === 0 ? q.e : q.t === 1 ? q.e + q.r * (1 - Math.min(1, Math.abs(v) / (q.l / 2))) : q.e + q.r * clamp(v / (q.l / 2), -1, 1));
      const inside = (X, Z, me, y) => parts.some((q) => { if (q === me) return false; const dx = X - q.x, dz = Z - q.z, u = dx * q.c - dz * q.s, v = dx * q.s + dz * q.c; return Math.abs(u) < q.w / 2 && Math.abs(v) < q.l / 2 && y < roofAt(q, v) - 0.3; });
      let best = null, hkSign = null;
      for (const q of parts) {
        const at = (u, y, v) => [q.x + u * q.c + v * q.s, y, q.z - u * q.s + v * q.c], W = q.w / 2, L = q.l / 2, y0 = Math.min(q.g - 1.2, ...[[-W, -L], [W, -L], [-W, L], [W, L]].map(([u, v]) => gy(q.x + u * q.c + v * q.s, q.z - u * q.s + v * q.c) - 0.4));
        const box = (u, y, v, w, h, l, hex) => { const a = u - w / 2, A = u + w / 2, m = y - h / 2, M = y + h / 2, n = v - l / 2, N = v + l / 2; quad(at(a, m, N), at(A, m, N), at(A, M, N), at(a, M, N), hex); quad(at(A, m, n), at(a, m, n), at(a, M, n), at(A, M, n), hex); quad(at(A, m, N), at(A, m, n), at(A, M, n), at(A, M, N), hex); quad(at(a, m, n), at(a, m, N), at(a, M, N), at(a, M, n), hex); quad(at(a, M, N), at(A, M, N), at(A, M, n), at(a, M, n), hex); quad(at(a, m, n), at(A, m, n), at(A, m, N), at(a, m, N), hex); };
        const gmax = Math.max(gy(...[at(-W, 0, -L), at(W, 0, L)].map((p) => p)[0].filter((_, i) => i !== 1)), gy(at(W, 0, L)[0], at(W, 0, L)[2]));
        const eL = roofAt(q, -L), eR = roofAt(q, L), stone = q.g + (big ? 1 : 0.7), low = gs ? Math.min(eL, eR) - 1.1 : hk ? Math.min(eL, eR) + 0.2 : big ? Math.min(q.g + 4.2 + (eL - q.g > 9 ? 2.9 : 0), Math.min(eL, eR)) : b.v ? q.g + 3.1 : stone, up = chapel ? 0xd3ccbd : wood, mid = plaster; void gmax;
        // stene v pasovih: kamen, omet, les
        const wall = (A0, A1, top0, top1) => { const band = [[y0, stone, 0x8d8a84], [stone, low, mid], [low, 1e9, up]]; for (const [a, z, hex] of band) { const t0 = Math.min(z, top0), t1 = Math.min(z, top1); if (Math.max(t0, t1) <= a) continue; if (hex === up && (hk || big)) fm = 7; if (hex === up && chapel) fm = 3; eT = Math.max(top0, top1) + (top0 === top1 ? 0.15 : 0.5); quad([A0[0], a, A0[2]], [A1[0], a, A1[2]], [A1[0], Math.max(a, t1), A1[2]], [A0[0], Math.max(a, t0), A0[2]], hex); fm = -1; eT = null; } };
        wall(at(-W, 0, L), at(W, 0, L), eR, eR); wall(at(W, 0, -L), at(-W, 0, -L), eL, eL);
        for (const sg of [1, -1]) {                                           // čelni steni (zatrep)
          const n = q.t === 1 ? 2 : 1; for (let i = 0; i < n; i++) { const a = -L + (2 * L * i) / n, z = -L + (2 * L * (i + 1)) / n; if (sg > 0) wall(at(W, 0, z), at(W, 0, a), roofAt(q, z), roofAt(q, a)); else wall(at(-W, 0, a), at(-W, 0, z), roofAt(q, a), roofAt(q, z)); }
        }
        // streha: ostrešje, kritina in snežna odeja
        const o = mast ? 0.1 : big ? 0.85 : 0.6, rf = gs ? 0x1d4f86 : mast ? 0x8b9097 : 0x4a3a31;
        if (q.t === 0) { box(0, q.e + 0.12, 0, q.w + o, 0.3, q.l + o, rf); { const a = q.w + o - 0.25, b = q.l + o - 0.25; pillow((u, v) => at(u - a / 2, q.e + 0.27, v - b / 2), a, b, 1, 1); } }
        else for (const [a, z] of q.t === 1 ? [[-L, 0], [0, L]] : [[-L, L]]) {
          const k = (roofAt(q, z === 0 ? 0 : z) - roofAt(q, a)) / (z - a), A = a < 0 && a === -L ? a - o : a, Z = z === L ? z + o : z, Y = (v) => roofAt(q, a) + (v - a) * k, U = W + o;
          const slab = (h0, h1, inn, hex) => { const u = U - inn, p = A === a ? A : A + inn, r = Z === z ? Z : Z - inn; quad(at(-u, Y(r) + h1, r), at(u, Y(r) + h1, r), at(u, Y(p) + h1, p), at(-u, Y(p) + h1, p), hex); quad(at(-u, Y(p) + h0, p), at(u, Y(p) + h0, p), at(u, Y(r) + h0, r), at(-u, Y(r) + h0, r), hex); for (const [v, f] of [[p, -1], [r, 1]]) f > 0 ? quad(at(-u, Y(v) + h0, v), at(u, Y(v) + h0, v), at(u, Y(v) + h1, v), at(-u, Y(v) + h1, v), hex) : quad(at(u, Y(v) + h0, v), at(-u, Y(v) + h0, v), at(-u, Y(v) + h1, v), at(u, Y(v) + h1, v), hex); quad(at(u, Y(r) + h0, r), at(u, Y(p) + h0, p), at(u, Y(p) + h1, p), at(u, Y(r) + h1, r), hex); quad(at(-u, Y(p) + h0, p), at(-u, Y(r) + h0, r), at(-u, Y(r) + h1, r), at(-u, Y(p) + h1, p), hex); };
          slab(-0.1, 0.18, 0, rf); { const wU = 2 * U - 0.16, r0 = a !== 0, r1 = z !== 0, v0 = A + (r0 ? 0.08 : 0), v1 = Z - (r1 ? 0.08 : 0); pillow((u, v) => at(u - wU / 2, Y(v0 + v) + 0.18, v0 + v), wU, v1 - v0, r0, r1); }
          if (rich && (near || big || hk)) { const low = k > 0 ? A : Z, sg = k > 0 ? 1 : -1; for (let u = -U + 0.3; u < U - 0.3; u += 0.22 + rng() * 0.5) { const L2 = 0.12 + Math.pow(rng(), 2.4) * 0.75, w2 = 0.018 + L2 * 0.03, y2 = Y(low) - 0.02, v2 = low + sg * 0.03; fm = 0; const T2 = at(u, y2 - L2, v2), c3 = [at(u - w2, y2, v2 - w2), at(u + w2, y2, v2 - w2), at(u, y2, v2 + w2)]; tri(c3[1], c3[0], T2, 0xc9def2); tri(c3[2], c3[1], T2, 0xc9def2); tri(c3[0], c3[2], T2, 0xc9def2); fm = -1; } }
        }
        if (hk && DORM[parts.indexOf(q)]) for (const [u, sd, fr, w] of DORM[parts.indexOf(q)]) {   // frčade
          const k = q.r / L, vf = sd * L * (1 - fr), y = roofAt(q, vf) + 0.45, D = 2.1 / k, vc = vf - (sd * D) / 2;
          box(u, y + 0.7, vc, w, 1.5, D, 0x5e2a1e); box(u, y + 1.56, vc + sd * 0.35, w + 0.7, 0.16, D + 0.7, 0x4a3a31); { const a = w + 0.62, b = D + 0.62; pillow((p, r) => at(u - a / 2 + p, y + 1.64, vc + sd * 0.35 - b / 2 + r), a, b, 1, 1, 0.5); }
          const n = Math.round(w / 1.15); for (let i = 0; i < n; i++) { const a = u - w / 2 + (w * (i + 0.5)) / n, z = vf + sd * 0.03, h = [at(a - 0.42 * sd, y + 0.35, z), at(a + 0.42 * sd, y + 0.35, z), at(a + 0.42 * sd, y + 1.25, z), at(a - 0.42 * sd, y + 1.25, z)]; win.push(...h); }
        }
        if (hk && parts.indexOf(q) === 0) {
          // strehi vhoda in zimskega vrta: zasnežena trikotnika na belih stebrih
          for (const [u, hw, out, yT] of [[-5.5, 4.8, 4.4, 5.2], [12, 4.4, 4, 5.4]]) {
            const yb = Math.max(q.g, gy(at(u, 0, L + 3)[0], at(u, 0, L + 3)[2])), e = yb + 2.9, F1 = at(u - hw, e, L + out), F2 = at(u + hw, e, L + out), T = at(u, e + yT - 1, L - 2.4), B1 = at(u - hw, e, L - 0.2), B2 = at(u + hw, e, L - 0.2), up2 = (p, d2) => [p[0], p[1] + d2, p[2]];
            for (const [d2, hex] of [[0, rf], [0.32, SNOW]]) { tri(up2(F1, d2), up2(F2, d2), up2(T, d2), hex); tri(up2(F2, d2), up2(B2, d2), up2(T, d2), hex); tri(up2(B1, d2), up2(F1, d2), up2(T, d2), hex); }
            quad(F1, F2, up2(F2, 0.32), up2(F1, 0.32), 0xdfe6ee); if (u < 0) hkSign = { p: at(u, e + 0.98, L + out - 0.12), ry: q.ph, post: [at(u - 2.6, 0, L + out - 0.2), at(u + 2.6, 0, L + out - 0.2)], y: e }; quad(F2, F1, B1, B2, 0x5a4030); quad(F2, B2, up2(B2, 0.32), up2(F2, 0.32), 0xdfe6ee); quad(B1, F1, up2(F1, 0.32), up2(B1, 0.32), 0xdfe6ee);
            for (const s of [-1, -0.42, 0.42, 1]) box(u + s * (hw - 0.5), yb + 1.3, L + out - 0.5, 0.34, 3.4, 0.34, 0xf3f0e8);
            if (u > 0) { box(u, yb + 0.55, L + out - 0.9, hw * 1.8, 1.1, 0.14, 0x7a2f22); for (let i = 0; i < 5; i++) { const a = u - hw * 0.72 + i * hw * 0.36; win.push(at(a - 0.62, yb + 1.15, L + out - 0.8), at(a + 0.62, yb + 1.15, L + out - 0.8), at(a + 0.62, yb + 2.6, L + out - 0.8), at(a - 0.62, yb + 2.6, L + out - 0.8)); } }
            else { box(u, yb + 1.35, L + 0.1, 3.4, 2.7, 0.2, 0x6b2f22); for (const s of [-0.8, 0.8]) win.push(at(u + s - 0.65, yb + 0.2, L + 0.24), at(u + s + 0.65, yb + 0.2, L + 0.24), at(u + s + 0.65, yb + 2.4, L + 0.24), at(u + s - 0.65, yb + 2.4, L + 0.24)); }
          }
          // leseni balkoni na južnem zatrepu
          for (const [y, wd] of [[q.g + 3.3, q.l - 1], [q.g + 6.2, q.l * 0.62]]) { box(-W - 0.7, y, 0, 1.4, 0.16, wd, 0x5a3a28); box(-W - 1.36, y + 0.55, 0, 0.08, 0.7, wd, 0x7a4e30); box(-W - 1.38, y + 0.98, 0, 0.12, 0.1, wd, 0x4a2e1f); }
          box(3, q.e + q.r + 0.6, -0.6, 0.9, 1.8, 0.9, 0x9a938a);
        }
        if (hk && parts.indexOf(q) === 3) {                                    // terasa hotela
          for (const v of [-L, L]) box(0, q.e + 0.95, v, q.w, 0.1, 0.1, 0x6b4a33); for (const u of [-W, W]) box(u, q.e + 0.95, 0, 0.1, 0.1, q.l, 0x6b4a33);
          for (const [u, v] of [[-5, -1.5], [0, 1.5], [5, -1]]) { box(u, q.e + 1.8, v, 0.08, 2.4, 0.08, 0xd8d2c4); box(u, q.e + 2.2, v, 0.42, 1.8, 0.42, 0xf1e8cf); box(u, q.e + 0.75, v, 1.6, 0.08, 1.6, 0x3a3d42); }
        }
        if (!mast) {
          // okna, naoknice, balkoni po etažah
          const F = big ? 3 : 2.6;
          for (const [sx, sz, len] of [[0, 1, q.w], [0, -1, q.w], [1, 0, q.l], [-1, 0, q.l]]) {
            const n = chapel ? 1 : Math.max(1, Math.floor((len - 0.8) / (big ? 2.9 : 2.7))), step = len / n; let free = 0; const face = [];
            const P3 = (u, y, off) => (sx ? at(sx * (W + off), y, u * -sx) : at(u * sz, y, sz * (L + off)));
            for (let i = 0; i < n; i++) {
              const u = -len / 2 + step * (i + 0.5), pt = P3(u, 0, 0.7), gr = gy(pt[0], pt[2]), v = sx ? u * -sx : sz * L, top = roofAt(q, sx ? v : sz * L);
              if (!inside(pt[0], pt[2], q, gr + 2.4)) free++;
              for (let f = 0; f < 8; f++) {
                const y = q.g + 1.75 + f * F; if (chapel && f) break; if (y + 0.95 > top || y - 0.8 < gr) continue;
                if (inside(pt[0], pt[2], q, y)) continue;
                const w = big ? 1.35 : chapel ? 0.7 : 1, h = big ? 1.4 : chapel ? 1.5 : 1.05, wb = (o2, ww, hh, hex, arr, du = 0) => { const a = P3(u + du - ww / 2, y - hh / 2, o2), e = P3(u + du + ww / 2, y - hh / 2, o2), k = P3(u + du + ww / 2, y + hh / 2, o2), m = P3(u + du - ww / 2, y + hh / 2, o2); if (arr) arr.push(a, e, k, m); else quad(a, e, k, m, hex); };
                wb(0.05, w + 0.26, h + 0.26, trim); wb(0.08, w, h, 0, win); wb(0.1, 0.07, h, trim); if (big) wb(0.1, w, 0.06, trim); if (rich && !chapel) { const y1 = y - h / 2 - 0.12, W2 = w / 2 + 0.2, D2 = 0.24, s0 = P3(u - W2, y1, 0), s1 = P3(u + W2, y1, 0), s2 = P3(u + W2, y1, D2), s3 = P3(u - W2, y1, D2), H1 = (p, d2) => [p[0], p[1] + d2, p[2]]; quad(s3, s2, H1(s2, 0.07), H1(s3, 0.07), trim); quad(s0, s1, s2, s3, trim); quad(H1(s3, 0.07), H1(s2, 0.07), H1(s2, 0.15), H1(s3, 0.15), SNOW); quad(H1(s3, 0.15), H1(s2, 0.15), H1(s1, 0.17), H1(s0, 0.17), SNOW); quad(s2, s1, H1(s1, 0.17), H1(s2, 0.13), SNOW); quad(s0, s3, H1(s3, 0.13), H1(s0, 0.17), SNOW); }
                if (!big && !chapel) for (const s of [-1, 1]) wb(0.07, 0.42, h + 0.1, shut, null, s * (w / 2 + 0.36));
                face.push([u, y, f]);
              }
            }
            const sc = free * step * (sz > 0 || sx ? 1 : 0.98);
            if (free && (!best || sc > best.sc)) best = { sc, P3, len, q, top: sx ? Math.min(eL, eR) : roofAt(q, sz * L), ry: sx ? q.ph + (sx * Math.PI) / 2 : q.ph + (sz > 0 ? 0 : Math.PI) };
            if (big && !hk && !gs && b.n !== "" && free >= n * 0.75 && len > 9 && !sx) for (const fl of new Set(face.filter((t) => t[2] > 0).map((t) => t[2]))) {
              const y = q.g + 0.62 + fl * F, bx = (u, yy, off, w, h, dp, hex) => { const v = sz * (L + off); box(u, yy, v, w, h, dp, hex); };
              if (y + 2 > roofAt(q, sz * L)) continue;
              bx(0, y, 0.75, len - 0.6, 0.16, 1.4, 0x6a4a33); bx(0, y + 0.98, 1.4, len - 0.6, 0.12, 0.1, 0x5a3d29); bx(0, y + 0.5, 1.42, len - 0.6, 0.62, 0.05, 0x7a563a);
            }
          }
          if (parts.indexOf(q) === 0 && q.t === 1 && !chapel && !hk) { const u = q.w * 0.22, yy = q.e + q.r; box(u, yy + 0.5, L * 0.18, 0.8, 2.2, 0.8, 0x9a938a); box(u, yy + 1.66, L * 0.18, 1, 0.16, 1, SNOW); const p = at(u, yy + 2, L * 0.18); spots.push({ x: b.p[0][0], y: q.g, z: b.p[0][1], scale: 1, smoke: { x: p[0], y: p[1], z: p[2], acc: rng() } }); }
          if (chapel) {                                                        // kamniti stebri pod napuščem in kovani križ na slemenu
            for (const v of [-0.78, -0.26, 0.26, 0.78]) box(W + 0.5, q.g + (roofAt(q, v * L) - q.g) / 2 - 0.2, v * L, 0.75, roofAt(q, v * L) - q.g + 0.2, 0.75, 0xc9c0b0);
            for (let i = 0; i < 26; i++) box((rng() - 0.5) * q.w, q.g + 0.4 + rng() * 3.4, (rng() < 0.5 ? -1 : 1) * (L + 0.02), 0.5 + rng() * 0.5, 0.24 + rng() * 0.16, 0.08, [0x9c9384, 0xc6bfb1, 0x8d8576][i % 3]);
            const y = q.e + q.r; box(W + 0.3, y + 1.35, 0, 0.08, 1.9, 0.08, 0x22252a); box(W + 0.3, y + 1.75, 0, 0.08, 0.08, 1, 0x22252a); box(W + 0.3, y + 1.25, 0, 0.06, 0.06, 0.6, 0x22252a);
          }
        } else {                                                              // oddajni center: antenski krožniki in ograje
          for (let i = 0; i < 5; i++) box(-W + 2 + i * 4, q.e + (q.t ? 1.4 : 1) , L - 1.2, 0.18, 2.6, 0.18, 0x7f868e);
        }
        const nC = Math.max(1, Math.round(Math.max(q.w, q.l) / Math.min(q.w, q.l))), al = q.w >= q.l;
        for (let i = 0; i < nC; i++) { const t = (-0.5 + (i + 0.5) / nC) * Math.max(q.w, q.l), p = al ? at(t, 0, 0) : at(0, 0, t); this.houseObs.push({ x: p[0], z: p[2], r: Math.min(q.w, q.l) * 0.56 }); }
      }
      // vrata in napis na najbolj odprti strani
      if (best && !chapel) {
        const { P3, q } = best, p0 = P3(0, 0, 0.4), y = Math.max(gy(p0[0], p0[2]), q.g), dr = (o2, w, h, yy, hex) => quad(P3(-w / 2, yy - h / 2, o2), P3(w / 2, yy - h / 2, o2), P3(w / 2, yy + h / 2, o2), P3(-w / 2, yy + h / 2, o2), hex);
        dr(0.12, big ? 2.6 : 1.5, 2.5, y + 1.15, 0x3a2618); dr(0.14, big ? 2.2 : 1.1, 2.2, y + 1.1, big ? 0x8fb4c8 : 0x7a4f2c);
        const nm = { "Hotel Raj": "HOTEL KRVAVEC", "Dom na Krvavcu": "DOM NA KRVAVCU", "Hotel Rozka": "HOTEL ROZKA", "Planšarija Pr' Florjan": "PR' FLORJAN", "Brunarica Sonček": "SONČEK", Kekec: "KEKEC", "Sladka terasa": "SLADKA TERASA" }[b.n];
        if (nm && this.renderer) { const w = hkSign ? 6.4 : Math.min(best.len * 0.6, big ? 9 : 5.2), h = w * 0.16, tx = signTex(nm, "#3b2616", "#ffe6b0", 512, 82, 60), m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial({ map: tx, roughness: 0.7, emissive: 0xffffff, emissiveMap: tx, emissiveIntensity: 0.12 })), p = P3(0, 0, 0.2); m.position.set(p[0], Math.min(best.top - 0.6, y + (big ? 3.5 : 3)), p[2]); m.rotation.y = best.ry; if (hkSign) { m.position.set(...hkSign.p); m.rotation.y = hkSign.ry; const f = new THREE.Mesh(mergeGeos([PM(7, P(Box(w + 0.24, h + 0.2, 0.1), 0x5a3a28, 0, 0, -0.07)), PM(8, P(Box(0.08, 1.1, 0.08), 0x4a4f56, -2.5, -0.3, -0.14)), PM(8, P(Box(0.08, 1.1, 0.08), 0x4a4f56, 2.5, -0.3, -0.14))]), this.mats.vc); f.position.copy(m.position); f.rotation.y = m.rotation.y; f.castShadow = true; G.add(f); } G.add(m); }
      }
    }
    this._rtvTower(tri, quad, G, win);
    {
      const X = -491, Z = -1027, Y = gy(X, Z) - 0.5, bx = (w, y0, y1, hex, w1 = w) => { const c = Math.cos(0.35), s = Math.sin(0.35), p = (a, b, y) => [X + a * c + b * s, y, Z - a * s + b * c], q = [[-1, 1], [1, 1], [1, -1], [-1, -1]]; for (let i = 0; i < 4; i++) { const k = (i + 1) % 4; quad(p(q[i][0] * w, q[i][1] * w, Y + y0), p(q[k][0] * w, q[k][1] * w, Y + y0), p(q[k][0] * w1, q[k][1] * w1, Y + y1), p(q[i][0] * w1, q[i][1] * w1, Y + y1), hex); } quad(p(-w1, w1, Y + y1), p(w1, w1, Y + y1), p(w1, -w1, Y + y1), p(-w1, -w1, Y + y1), hex); };
      bx(1.15, 0, 5.6, 0x9a8f80); bx(1.3, 5.6, 7.6, 0x8a5a34); bx(1.8, 7.6, 7.75, 0x4a3a31); bx(1.75, 7.75, 10.2, SNOW, 0.12); bx(0.05, 10.2, 11.3, 0x2a2a2a);
      this.houseObs.push({ x: X, z: Z, r: 1.6 });
    }
    const geo = (P0, N0, C0) => { const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(P0, 3)); g.setAttribute("normal", new THREE.Float32BufferAttribute(N0, 3)); if (C0) g.setAttribute("color", new THREE.Float32BufferAttribute(C0, 3)); g.computeBoundingSphere(); return g; };
    const bg = geo(pos, nor, col); bg.setAttribute("aM", new THREE.Float32BufferAttribute(tag, 2)); const body = new THREE.Mesh(bg, this.mats.house); body.castShadow = !!(this.renderer && this.renderer.shadowMap.enabled); body.receiveShadow = true; G.add(...cullSplit(body, 320));
    { const P0 = [], N0 = [], W0 = [], rw = mulberry32(77); for (let i = 0; i < win.length; i += 4) { const sd = rw(); W0.push(0, 0, sd, 1, 0, sd, 1, 1, sd, 0, 0, sd, 1, 1, sd, 0, 1, sd); const [A, B, C, D] = win.slice(i, i + 4), ux = B[0] - A[0], uz = B[2] - A[2], l = Math.hypot(ux, uz) || 1; for (const p of [A, B, C, A, C, D]) { P0.push(...p); N0.push(-uz / l, 0, ux / l); } } const pg = geo(P0, N0); pg.setAttribute("aW", new THREE.Float32BufferAttribute(W0, 3)); G.add(new THREE.Mesh(pg, this.mats.pane)); }
    G.name = "houses"; this.root.add(G); void d;
    return spots;
  },

  /** Oddajnik Krvavec: stavba s poševnimi stenami in antenskimi balkoni, betonsko deblo z obroči, 105 m */
  _rtvTower(tri, quad, G, win) {
    const X = 58, Z = -641.5, Y = 1739.9, WH = 0xe9e7df, W2 = 0xdad7cd, GR = 0xa9a69c, DK = 0x55565a, SNOW = 0xf3f6fb;
    const loft = (a, b, y0, y1, hex, roof = true) => { const lo = [[a[0], a[3]], [a[1], a[3]], [a[1], a[2]], [a[0], a[2]]], hi = [[b[0], b[3]], [b[1], b[3]], [b[1], b[2]], [b[0], b[2]]]; for (let i = 0; i < 4; i++) { const k = (i + 1) % 4; quad([lo[i][0], y0, lo[i][1]], [lo[k][0], y0, lo[k][1]], [hi[k][0], y1, hi[k][1]], [hi[i][0], y1, hi[i][1]], i % 2 ? W2 : hex); } if (roof) { quad([hi[0][0], y1, hi[0][1]], [hi[1][0], y1, hi[1][1]], [hi[2][0], y1, hi[2][1]], [hi[3][0], y1, hi[3][1]], SNOW); } };
    const box = (x0, x1, y0, y1, z0, z1, hex) => { loft([x0, x1, z0, z1], [x0, x1, z0, z1], y0, y1, hex, false); quad([x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0], hex); quad([x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1], hex); };
    // stavba
    loft([44, 71, -647.5, -629.5], [48.5, 68.5, -645.5, -632], Y - 5, Y + 23, WH);
    for (let i = 1; i < 9; i++) { const t = i / 9, a = -647.5 + 18 * t, b = -645.5 + 13.5 * t; quad([43.93, Y - 5, a - 0.05], [43.93, Y - 5, a + 0.05], [48.43, Y + 23, b + 0.05], [48.43, Y + 23, b - 0.05], 0xbdbab0); }
    loft([46, 72, -651.5, -645], [48, 70, -649.5, -645], Y - 5, Y + 15.5, WH); loft([52, 66, -654, -650], [52, 66, -654, -650], Y - 4, Y + 7.6, WH);
    loft([45, 68, -630, -620.8], [45, 68, -630, -620.8], Y - 5, Y + 7.4, WH); loft([44.5, 53, -621, -614], [44.5, 53, -621, -614], Y - 5, Y + 3.4, W2); box(48.5, 68.5, Y + 23, Y + 23.7, -632.2, -631.8, W2);
    for (let i = 0; i < 6; i++) { const x = 47.5 + i * 3.6; win.push([x, Y + 3.4, -620.75], [x + 1.9, Y + 3.4, -620.75], [x + 1.9, Y + 5, -620.75], [x, Y + 5, -620.75]); }
    // antenski balkoni proti jugu in vzhodu
    const rnd = mulberry32(12), dish = (x, y, z, a, r, hex) => { const c = Math.cos(a), s = Math.sin(a), n = 14; for (let k = 0; k < n; k++) { const p = (t, q, d) => [x - s * Math.cos(t) * r * q + c * d, y + Math.sin(t) * r * q, z + c * Math.cos(t) * r * q + s * d], t0 = (k / n) * 6.283, t1 = ((k + 1) / n) * 6.283; tri(p(0, 0, 0.62), p(t1, 1, 0.6), p(t0, 1, 0.6), hex); quad(p(t0, 1, 0), p(t0, 1, 0.6), p(t1, 1, 0.6), p(t1, 1, 0), 0xcfccc2); tri(p(0, 0, 0), p(t0, 1, 0), p(t1, 1, 0), 0xb9b6ac); } };
    [[10, 50, 73, -626.5], [14.2, 51, 72.5, -627.2], [18.4, 52, 72, -628], [22.8, 49, 71.5, -628.6]].forEach(([h, x0, x1, z1], f) => {
      box(x0, x1, Y + h, Y + h + 0.4, -633, z1, 0xf0eee7); box(68, x1, Y + h, Y + h + 0.4, -645, -632, 0xf0eee7);
      for (const hh of [0.95, 1.4]) { box(x0, x1, Y + h + hh, Y + h + hh + 0.06, z1 - 0.06, z1, DK); box(x1 - 0.06, x1, Y + h + hh, Y + h + hh + 0.06, -645, z1, DK); }
      for (let x = x0; x <= x1; x += 2) box(x, x + 0.07, Y + h + 0.4, Y + h + 1.45, z1 - 0.07, z1, DK);
      for (let i = 0; i < 5; i++) { const r = 0.55 + rnd() * 0.95; dish(x0 + 2 + i * ((x1 - x0 - 4) / 4), Y + h + 0.7 + r, z1 - 0.5, Math.PI / 2 + (rnd() - 0.5) * 0.8, r, i % 3 ? 0xf4f2ea : 0xe9dfb4); }
      for (let i = 0; i < 3; i++) { const r = 0.6 + rnd() * 0.8; dish(x1 - 0.5, Y + h + 0.7 + r, -643 + i * 4.6, (rnd() - 0.5) * 0.7, r, 0xf4f2ea); }
      if (f < 3) for (let i = 0; i < 4; i++) { const x = x0 + 3 + i * 3.6; win.push([x, Y + h + 1.1, -629.5 - h * 0.1 + 0.2], [x + 1.7, Y + h + 1.1, -629.5 - h * 0.1 + 0.2], [x + 1.7, Y + h + 2.6, -629.5 - h * 0.1 - 0.05], [x, Y + h + 2.6, -629.5 - h * 0.1 - 0.05]); }
    });
    for (let i = 0; i < 7; i++) { const x = 50 + i * 3, z = -633.5 - (i % 2) * 2, h = 3.5 + rnd() * 3.5, hex = i % 3 ? DK : 0xc23a2c; box(x, x + 0.16, Y + 23, Y + 23 + h, z, z + 0.16, hex); if (i % 2) box(x - 0.7, x + 0.9, Y + 23 + h * 0.7, Y + 23.1 + h * 0.7, z, z + 0.1, DK); }
    // deblo
    const cyl = (y0, y1, r0, r1, hex, n = 18, cap = 0) => { for (let k = 0; k < n; k++) { const a = (k / n) * 6.283, b = ((k + 1) / n) * 6.283, p = (t, r, y) => [X + Math.cos(t) * r, Y + y, Z + Math.sin(t) * r]; quad(p(b, r0, y0), p(a, r0, y0), p(a, r1, y1), p(b, r1, y1), hex); if (cap) { tri(p(b, r1, y1), p(a, r1, y1), [X, Y + y1, Z], cap); tri(p(a, r0, y0), p(b, r0, y0), [X, Y + y0, Z], GR); } } };
    const RED = 0xc8362a, CW = 0xf1efe8, CO = 0xd6d2c6;
    cyl(15, 45, 1.95, 1.7, CO); cyl(45, 70, 1.6, 1.4, CO); for (let y = 24; y < 70; y += 3.2) cyl(y, y + 0.14, 1.98 - (y - 20) * 0.011, 1.98 - (y - 20) * 0.011, 0x9d998e);
    cyl(70, 77, 1.2, 1.15, CW); for (let y = 77; y < 87; y += 1.25) cyl(y, y + 1.1, 1.25, 1.25, RED, 14, RED); cyl(77, 88, 1.0, 1.0, CW); cyl(88, 94, 1.0, 0.95, CW); cyl(94, 97.5, 1.0, 1.0, RED, 14, RED); cyl(97.5, 103, 0.95, 0.9, CW);
    for (const [y, r] of [[45, 3.7], [70, 3.5], [88, 2.4], [94, 2.3], [103, 2.4]]) { cyl(y, y + 0.7, r * 0.72, r, 0x8d8a82, 22, SNOW); cyl(y + 1.65, y + 1.75, r, r, DK, 22); cyl(y + 1.2, y + 1.26, r, r, DK, 22); for (let k = 0; k < 10; k++) { const a = k * 0.6283; box(X + Math.cos(a) * r - 0.04, X + Math.cos(a) * r + 0.04, Y + y + 0.7, Y + y + 1.75, Z + Math.sin(a) * r - 0.04, Z + Math.sin(a) * r + 0.04, DK); } }
    for (const sx of [-0.5, 0.5]) box(X + 2.1, X + 2.2, Y + 26, Y + 88, Z + sx - 0.05, Z + sx + 0.05, 0x8a5a4c); for (let y = 27; y < 88; y += 1.5) box(X + 2.1, X + 2.18, Y + y, Y + y + 0.07, Z - 0.5, Z + 0.5, 0x8a5a4c);
    for (let i = 0; i < 4; i++) dish(X + Math.cos(i * 1.5) * 2, Y + 47.5 + (i % 2) * 2.4, Z + Math.sin(i * 1.5) * 2, i * 1.5, 0.8, 0xf4f2ea);
    box(X - 0.06, X + 0.06, Y + 103, Y + 105.4, Z - 0.06, Z + 0.06, DK);
    const lm = this.towerLights = new THREE.MeshBasicMaterial({ color: 0xff2a1a }); for (const [h, r] of [[105.6, 0], [71.2, 3.5], [46.2, 3.7]]) for (const a of r ? [0.4, 2.5, 4.6] : [0]) { const m = new THREE.Mesh(new THREE.SphereGeometry(r ? 0.3 : 0.45, 8, 6), lm); m.position.set(X + Math.cos(a) * r, Y + h, Z + Math.sin(a) * r); G.add(m); }
    this.houseObs.push({ x: 52, z: -638, r: 10 }, { x: 63, z: -638, r: 10 }, { x: 57, z: -626, r: 9 });
  }
});
