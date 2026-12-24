/* =====================================================================
   TELO SMUČARJA: pravo človeško telo (MakeHuman, CC0) v smučarski opremi, obešeno na iste kosti
   ===================================================================== */
function skierBody(ab, S, X) {
  const smoothstep = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
  const DATA = ab, D = DATA.hi, V = 0, J = DATA.joints[V], F = DATA.face[V], v3 = (a) => new THREE.Vector3(a[0], a[1], a[2]);
  const P = (i, c) => D.pos[(V * D.n + i) * 3 + c] / 16000, Q = (i, c) => D.nor[(V * D.n + i) * 3 + c] / 127, W = (i, c) => D.w[i * 8 + c] / 127;
  const sh = v3(J[0]), el = v3(J[1]), hp = v3(J[2]), kn = v3(J[3]), an = v3(J[4]), hn = v3(J[7]);
  /* okvir uda: izvor v sklepu, −y proti naslednjemu */
  const limb = (a, b, len, s) => { const A = a.clone(), B = b.clone(); A.x *= s; B.x *= s; const y = A.clone().sub(B), l = y.length(); y.normalize(); const x = new THREE.Vector3().crossVectors(y, new THREE.Vector3(0, 0, 1)).normalize(), z = new THREE.Vector3().crossVectors(x, y); return new THREE.Matrix4().makeScale(1, len / l, 1).multiply(new THREE.Matrix4().makeBasis(x, y, z).setPosition(A).invert()); };
  const tr = (y, z) => new THREE.Matrix4().makeTranslation(0, -y, -z), Lf = [1, -1], M = { pelvis: tr(hp.y + 0.03, hp.z), spine: tr(1.08, 0.012), torso: tr(sh.y - 0.405, 0.022), head: tr(F[1] + 0.005, F[2] - 0.098), thigh: Lf.map((s) => limb(hp, kn, 0.43, s)), shin: Lf.map((s) => limb(kn, an, kn.distanceTo(an), s)), arm: Lf.map((s) => limb(sh, el, 0.28, s)), fore: Lf.map((s) => limb(el, hn, 0.27, s)) };
  const bones = [], inv = [], add = (m) => { const b = new THREE.Bone(); b.matrixAutoUpdate = false; S.inner.add(b); bones.push(b); inv.push(m); return b; };
  const bP = add(M.pelvis), bS = add(M.spine), bT = add(M.torso), bH = add(M.head), bL = M.thigh.map(add), bK = M.shin.map(add), bA = M.arm.map(add), bF = M.fore.map(add), skel = new THREE.Skeleton(bones, inv), q3 = new THREE.Vector3(), ax = new THREE.Vector3();
  const vert = (i) => ({ p: new THREE.Vector3(P(i, 0), P(i, 1), P(i, 2)), n: new THREE.Vector3(Q(i, 0), Q(i, 1), Q(i, 2)).normalize(), w: [0, 1, 2, 3, 4].map((c) => Math.max(0, W(i, c))) });
  const mid = (a, b) => { const p = a.p.clone().add(b.p).multiplyScalar(0.5), n = a.n.clone().add(b.n).normalize(), pa = p.clone().addScaledVector(a.n, -q3.subVectors(p, a.p).dot(a.n)), pb = p.clone().addScaledVector(b.n, -q3.subVectors(p, b.p).dot(b.n)); return { p: p.lerp(pa.add(pb).multiplyScalar(0.5), 0.72), n, w: a.w.map((x, k) => (x + b.w[k]) / 2) }; };
  /** Del telesa: izbrani trikotniki, enkrat zglajeni, z UV in utežmi */
  function part(sel, uv, puff, mat, tint) {
    const vs = new Map(), get = (i) => { let v = vs.get(i); if (!v) vs.set(i, (v = Object.assign(vert(i), { id: i, src: i }))); return v; }, T = []; let nid = 1e6;
    for (let t = 0; t < D.i.length; t += 3) { const a = D.i[t], b = D.i[t + 1], c = D.i[t + 2]; if (sel(a) && sel(b) && sel(c) && !(mat.not && mat.not(a) && mat.not(b) && mat.not(c))) T.push([get(a), get(b), get(c)]); }
    const em = new Map(), E = (a, b) => { const k = a.id < b.id ? `${a.id}_${b.id}` : `${b.id}_${a.id}`; let m = em.get(k); if (!m) em.set(k, (m = Object.assign(mid(a, b), { id: nid++, src: a.src }))); return m; }, T2 = []; for (const [a, b, c] of T) { const x = E(a, b), y = E(b, c), z = E(c, a); T2.push([a, x, z], [x, b, y], [z, y, c], [x, y, z]); }
    const pos = [], nor = [], tex = [], si = [], sw = [], col = [], ix = [], seen = new Map();
    const out = (v, du) => { const k = `${v.id}|${du}`; if (seen.has(k)) return seen.get(k); const id = pos.length / 3; seen.set(k, id); const [a1, a2, lw, kw, nk] = v.w, y = v.p.y, s = v.p.x >= 0 ? 0 : 1, r = Math.max(0, 1 - a1) * Math.max(0, 1 - lw) * Math.max(0, 1 - nk), u1 = smoothstep(0.97, 1.09, y), u2 = smoothstep(1.09, 1.26, y);
      let B = [[0, r * (1 - u1)], [1, r * u1 * (1 - u2)], [2, r * u1 * u2], [3, nk], [4 + s, lw * (1 - kw)], [6 + s, lw * kw], [8 + s, a1 * (1 - a2)], [10 + s, a1 * a2]].sort((a, b) => b[1] - a[1]).slice(0, 4); const sum = B.reduce((q, b) => q + b[1], 0) || 1; for (const b of B) { si.push(b[0]); sw.push(b[1] / sum); }
      q3.copy(v.p).addScaledVector(v.n, puff(v)); if (mat.leg && kw > 0.5) { if (q3.y < 0.2) q3.y = 0.2 - (0.2 - q3.y) * 0.5; const k2 = smoothstep(0.34, 0.17, q3.y), t = (q3.y - an.y) / (kn.y - an.y); ax.lerpVectors(an, kn, t); ax.x *= s ? -1 : 1; const dx = q3.x - ax.x, dz = q3.z - ax.z, l = Math.hypot(dx, dz) || 1, R = Math.max(l, lerp(l, 0.093, k2)); q3.x = ax.x + dx / l * R; q3.z = ax.z + dz / l * R; }
      pos.push(q3.x, q3.y, q3.z); nor.push(v.n.x, v.n.y, v.n.z); tex.push(v.uv[0] + du, v.uv[1]); if (tint) col.push(...tint(v)); return id; };
    for (const t of T2) { for (const v of t) v.uv = v.uv || uv(v); const m = Math.max(...t.map((v) => v.uv[0])); ix.push(...t.map((v) => out(v, m - v.uv[0] > 0.5 ? 1 : 0))); }
    const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute("normal", new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute("uv", new THREE.Float32BufferAttribute(tex, 2)); g.setAttribute("skinIndex", new THREE.Uint16BufferAttribute(si, 4)); g.setAttribute("skinWeight", new THREE.Float32BufferAttribute(sw, 4)); if (tint) g.setAttribute("color", new THREE.Float32BufferAttribute(col, 3)); g.setIndex(ix);
    const o = new THREE.SkinnedMesh(g, mat.m); o.castShadow = true; o.receiveShadow = false; o.frustumCulled = false; S.inner.add(o); o.bind(skel, new THREE.Matrix4()); return o;
  }
  const ang = (x, z) => { const u = 1 - Math.atan2(z, x) / TAU; return u - Math.floor(u); }, tMap = (y) => (y < 1.192 ? ((y - 0.907) / 0.285) * 0.5 : 0.5 + ((y - 1.192) / 0.385) * 0.5);
  const along = (p, a, b, c, s) => { const x = p.x * (s ? -1 : 1), y = p.y, z = p.z, t = y > b.y ? 0.5 * (a.y - y) / (a.y - b.y) : 0.5 + 0.5 * (b.y - y) / (b.y - c.y), A = y > b.y ? a : b, B = y > b.y ? b : c, k = (A.y - y) / (A.y - B.y), cx = lerp(A.x, B.x, k), cz = lerp(A.z, B.z, k); return [ang((x - cx) * (s ? -1 : 1), z - cz), clamp(t, 0.001, 0.999)]; };
  const is = (f, m) => (i) => D.m[i * 2] === f && D.m[i * 2 + 1] === m, shirt = is(0, 1), slv = is(3, 1), pant = is(5, 2), skin = is(0, 3), side = (s) => (i) => (P(i, 0) >= 0) === (s === 0), wr = (v, a, k) => a + k * Math.sin(v.p.y * 78 + v.p.x * 21 + Math.sin(v.p.z * 40) * 1.4);
  const arm = (s) => (i) => side(s)(i) && (slv(i) || (shirt(i) && W(i, 0) > 0.42)), rep = (m) => { if (m.map) { m.map.wrapS = THREE.RepeatWrapping; m.map.needsUpdate = true; } return m; };
  rep(S.materials.torso); const R = {}; R.torso = part(shirt, (v) => [ang(v.p.x, v.p.z - 0.01), clamp(tMap(v.p.y), 0.001, 0.999)], (v) => wr(v, 0.012, 0.0022 * (1 - smoothstep(1.2, 1.35, v.p.y))), { m: X.torsoMat(), not: (i) => W(i, 0) > 0.42 });
  R.limbs = [0, 1].flatMap((s) => [part(arm(s), (v) => along(v.p, sh, el, hn, s), (v) => (shirt(v.src) ? lerp(-0.004, 0.0125, smoothstep(1.285, 1.33, v.p.y)) : wr(v, 0.0135, 0.0026 * (1 - smoothstep(1.25, 1.33, v.p.y)))), { m: rep(X.arm[s]) }), part((i) => pant(i) && side(s)(i), (v) => along(v.p, hp, kn, an, s), (v) => wr(v, 0.012, 0.0028), { m: rep(X.leg[s]), leg: 1 })]);
  // srednji pas hlač: trikotniki čez sredino telesa
  { const mixd = new Set(); for (let t = 0; t < D.i.length; t += 3) { const q = [D.i[t], D.i[t + 1], D.i[t + 2]]; if (q.every(pant) && !(q.every(side(0)) || q.every(side(1)))) q.forEach((i) => mixd.add(i)); } if (mixd.size) R.limbs.push(part((i) => mixd.has(i), () => [0.6, 0.1], () => 0.0118, { m: rep(X.leg[0]) })); }
  const skM = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.55 }), sc = new THREE.Color(), base = new THREE.Color(0xe2ab88), lip = new THREE.Color(0xb8635a), red = new THREE.Color(0xdf8b73);
  R.skin = part((i) => skin(i) && P(i, 1) > 1.37 && W(i, 0) < 0.1, () => [0, 0], () => 0.001, { m: skM }, (v) => { sc.copy(base); const f = v.p.z > 0.08 ? 1 : 0, l = Math.hypot(v.p.x / (F[5] * 1.05), (v.p.y - F[3]) / 0.0095), c = Math.hypot((Math.abs(v.p.x) - 0.04) / 0.02, (v.p.y - F[1] + 0.036) / 0.017), n = Math.hypot(v.p.x / 0.014, (v.p.y - F[1] + 0.036) / 0.012); if (f) { sc.lerp(red, 0.5 * Math.exp(-c * c) + 0.55 * Math.exp(-n * n)); if (l < 1.15) sc.lerp(lip, 1 - smoothstep(0.75, 1.15, l)); } return [sc.r, sc.g, sc.b]; });
  const pa = new THREE.Vector3(), pb = new THREE.Vector3(), qa = new THREE.Quaternion(), qb = new THREE.Quaternion(), one = new THREE.Vector3(1, 1, 1), sT = new THREE.Matrix4();
  return Object.assign(R, { mats: [skM],
    /** Kosti prevzamejo lego ogrodja */
    pose(MT, MS, ME) {
      const { pelvis, head, legs } = S; bP.matrix.copy(pelvis.matrix); bT.matrix.copy(MT); head.updateMatrix(); bH.matrix.multiplyMatrices(MT, head.matrix);
      pa.set(0, 1.08 - hp.y - 0.03, 0.012 - hp.z).applyMatrix4(pelvis.matrix); pb.set(0, 1.08 - sh.y + 0.405, -0.01).applyMatrix4(MT); pa.lerp(pb, 0.5); qa.setFromRotationMatrix(pelvis.matrix); qb.setFromRotationMatrix(MT); bS.matrix.compose(pa, qa.slerp(qb, 0.5), one);
      for (let i = 0; i < 2; i++) { legs[i].thigh.updateMatrix(); legs[i].shin.updateMatrix(); bL[i].matrix.copy(legs[i].thigh.matrix); bK[i].matrix.copy(legs[i].shin.matrix); bA[i].matrix.copy(MS[i]); bF[i].matrix.copy(ME[i]); } void sT;
      for (const b of bones) b.matrixWorldNeedsUpdate = true;
    } });
}
