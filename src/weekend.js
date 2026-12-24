/* =====================================================================
   VIKEND NA PLAŽI: DJ na strehi šanka, plesalci in cel gozd smuči pred
   vhodom. Če je zraven še sonce, je polna tudi gora.
   ===================================================================== */
Object.assign(World3D.prototype, {
  /** k: 0 = nič, 1 = vikend, 2 = sončen vikend */
  setSun(k) {
    if (!this.plaza || !this.d.core || this._gig) k = 0; this.sunK = k;
    if (this._sun && (!k || this._sun.k !== k || this._sun.pl !== this.plaza)) this._killLife("_sun"); if (k && !this._sun) this._buildSun(k);
  },
  _buildSun(k) {
    const G = new THREE.Group(), pl = this.plaza, Y = (x, z) => coreSmooth(this.d.core, x, z), rng = mulberry32(808), parts = [], R = Y(...plzAt(0, -18)) + 3.62, m = new THREE.Matrix4();
    const put = (list, lx, lz, y, ry = 0) => { const [x, z] = plzAt(lx, lz), g = mergeGeos(list); m.makeRotationY(PLZ.rot + ry).setPosition(x, y === undefined ? Y(x, z) : y, z); g.applyMatrix4(m); parts.push(g); };
    // oder na strehi: miza, zvočniki, DJ
    put([P(Box(8.2, 0.14, 6.2), 0x2a2320, 0, 0.05, 0), P(Box(3, 1, 0.8), 0x15171c, 0, 0.6, 1.4), P(Box(0.7, 0.06, 0.6), 0xd0d6dd, -0.8, 1.13, 1.4), P(Box(0.7, 0.06, 0.6), 0xd0d6dd, 0.8, 1.13, 1.4), P(Box(0.6, 0.08, 0.6), 0x1f62e0, 0, 1.14, 1.4), ...[-3.3, 3.3].flatMap((x) => [P(Box(1.2, 2.2, 1), 0x15171c, x, 1.2, 1.7), P(Cyl(0.42, 0.42, 0.06, 18), 0x4a5058, x, 0.75, 2.22, Math.PI / 2), P(Cyl(0.42, 0.42, 0.06, 18), 0x4a5058, x, 1.65, 2.22, Math.PI / 2)])], 0, -18, R);
    const T = this._lifeSign(k > 1 ? "SONČNA PLAŽA" : "VIKEND NA PLAŽI", "#d3222e", "#ffffff", 6.2, 1.05, 0.5); { const [x, z] = plzAt(0, -15.7); T.position.set(x, R + 3.1, z); T.rotation.y = PLZ.rot; } G.add(T); put([P(Cyl(0.05, 0.05, 3.4, 6), 0x9aa0a8, -3, 1.7, 0), P(Cyl(0.05, 0.05, 3.4, 6), 0x9aa0a8, 3, 1.7, 0)], 0, -15.8, R);
    const dj = new THREE.Group(); for (const q of [guestGeo(), headGeo()]) dj.add(new THREE.Mesh(q, this.mats.vc)); { const [x, z] = plzAt(0, -17.6); dj.position.set(x, R + 0.1, z); dj.rotation.y = PLZ.rot; dj.scale.setScalar(1.1); } G.add(dj);
    // napihljive palme: plaža pač
    for (const [x, z] of [[-13, -29], [13, -29], [-15, -7], [15, -7]]) put([P(Cyl(0.16, 0.26, 3.6, 8), 0xc98a3a, 0, 1.8, 0, 0.06), ...[0, 1, 2, 3, 4, 5].map((i) => P(Box(0.42, 0.08, 1.8), i % 2 ? 0x2f9e4a : 0x39b75a, Math.sin(i * 1.047) * 0.85, 3.65, 0.2 + Math.cos(i * 1.047) * 0.85, 0.35, i * 1.047, 0)), P(Sph(0.16, 8, 6), 0x7a4b2c, 0.15, 3.5, 0.3), P(Sph(0.16, 8, 6), 0x7a4b2c, -0.12, 3.48, 0.1)], x, z);
    const body = new THREE.Mesh(mergeGeos(parts), this.mats.vc); body.castShadow = true; G.add(body);
    // plesalci okoli šanka in po terasi
    const n = Math.round(({ 2500: 70, 7000: 130, 14000: 210, 24000: 280 }[this.q.trees] || 130) * (k > 1 ? 1 : 0.55)), who = [];
    for (let i = 0, g = 0; i < n && g < n * 6; g++) { const a = rng() * 6.283, r = 6.6 + Math.pow(rng(), 0.8) * 9, lx = Math.cos(a) * r * 1.05, lz = -18 + Math.sin(a) * r * 0.85 + (rng() < 0.35 ? rng() * 22 : 0), [x, z] = plzAt(lx, lz); if (plzK(x, z) > 0.93 || pl.obs.some((o) => Math.hypot(o.x - x, o.z - z) < o.r + 0.4)) continue; who.push({ x, y: Y(x, z), z, a: PLZ.rot + Math.atan2(-lx, -18 - lz) + (rng() - 0.5) * 1.1, ph: rng() * 6.28, h: 0.92 + rng() * 0.16, j: 0.35 + rng() * 0.65 }); i++; }
    const a = this._lifePeople(who.length, guestGeo(), 71), b = this._lifePeople(who.length, headGeo(), 72); G.add(a, b);
    // smuči zapičene v sneg zunaj ograje
    const sn = k > 1 ? 150 : 70, sg = mergeGeos([P(Box(0.09, 1.72, 0.025), 0xffffff, -0.06, 0.8, 0, -0.1, 0, 0.03), P(Box(0.09, 1.72, 0.025), 0xffffff, 0.06, 0.8, 0.02, -0.1, 0, -0.03), P(Cyl(0.012, 0.012, 1.2, 5), 0x2c3038, 0.2, 0.55, 0.05, -0.06, 0, 0.05), P(Cyl(0.012, 0.012, 1.2, 5), 0x2c3038, 0.26, 0.55, 0.05, -0.06, 0, -0.04)]), sk = new THREE.InstancedMesh(sg, this.mats.vc, sn);
    for (let i = 0; i < sn; i++) { const t = (Math.floor(i / 10) * 0.42 + (i % 10) * 0.021 + 0.2) % 6.283, f = 1.09 + (Math.floor(i / 75) % 2) * 0.05, e = 0.62, c = Math.cos(t), s = Math.sin(t), [x, z] = plzAt(Math.sign(c) * Math.pow(Math.abs(c), e) * PLZ.W * f, Math.sign(s) * Math.pow(Math.abs(s), e) * PLZ.L * f); _m4.compose(_v1.set(x, Y(x, z) - 0.06, z), _q.setFromEuler(_e.set((rng() - 0.5) * 0.12, PLZ.rot + rng() * 0.5, (rng() - 0.5) * 0.14)), _sc.setScalar(0.95 + rng() * 0.15)); sk.setMatrixAt(i, _m4); sk.setColorAt(i, _c.set([0xf2c14e, 0xd3222e, 0x1f62e0, 0x20262e, 0xf4f7fb, 0x37a86b, 0xf07a24][Math.floor(rng() * 7)])); }
    sk.castShadow = true; sk.computeBoundingSphere(); G.add(sk);
    this.root.add(G); this._sun = { g: G, k, pl, who, a, b, dj, t: 1 };
  },
  _updateSun(dt) {
    const Q = this._sun; if (!Q) return; const cam = this.camera.position, D = Math.hypot(cam.x - PLZ.x, cam.z - PLZ.z); Q.a.visible = Q.b.visible = D < 1100; Q.t += dt; if (D > 700 || (Q.t < 0.04 && !(this.people && D < 160))) return; Q.t = 0;
    const T = this.time, beat = T * 2.133;
    Q.who.forEach((w, i) => { if (this._crowdPut(w, i, PACT.dance, beat * Math.PI / 2 + w.ph * 0.2)) { Q.a.setMatrixAt(i, _zero); Q.b.setMatrixAt(i, _zero); return; } const j = Math.abs(Math.sin(beat * Math.PI / 2 + (i % 4 ? 0 : 0.6))) * 0.26 * w.j; _q.setFromEuler(_e.set(0, w.a + Math.sin(T * 0.6 + w.ph) * 0.3, Math.sin(beat * Math.PI / 2 + w.ph) * 0.12, "YXZ")); _m4.compose(_v1.set(w.x, w.y + j, w.z), _q, _sc.setScalar(this.skiFocus && Math.hypot(w.x - cam.x, w.z - cam.z) < 3.5 ? 0.0001 : w.h)); Q.a.setMatrixAt(i, _m4); Q.b.setMatrixAt(i, _m4); });
    Q.a.instanceMatrix.needsUpdate = Q.b.instanceMatrix.needsUpdate = true; Q.dj.rotation.z = Math.sin(beat * Math.PI) * 0.08; Q.dj.rotation.x = Math.abs(Math.sin(beat * Math.PI)) * 0.1;
  }
});
