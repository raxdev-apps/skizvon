/* =====================================================================
   SNEŽNI TOPOVI: topovi na mestih, ki jih izbere igralec, megla vodnih
   kapljic ponoči in kupi snega, ki čakajo na ratrak.
   ===================================================================== */
/** Kup iz prostornine (m³): polmer in višina */
const moundOf = (v) => { const h = Math.cbrt(Math.max(0, v) / 11.4); return { h, r: h * 3.3 }; };
Object.assign(World3D.prototype, {
  _gunGeo() {
    if (this._gg) return this._gg;
    const N = 0x20262e, B = 0x1f62e0, W = 0xf2f5f8, t = Math.PI / 2 - 0.5, a = [];
    a.push(P(Box(1.7, 0.16, 1.7), 0x8d96a0, 0, 0.1, 0), P(Cyl(0.13, 0.2, 2.5, 10), 0x8d96a0, 0, 1.3, 0), P(Box(0.55, 0.8, 0.42), B, 0, 1.15, -0.42), P(Box(0.35, 0.3, 0.03), 0x9fd0ea, 0, 1.3, -0.645));
    for (const s of [-1, 1]) a.push(P(Box(0.1, 0.95, 0.2), N, s * 0.72, 2.75, 0)); a.push(P(Box(1.5, 0.14, 0.2), N, 0, 2.36, 0));
    a.push(P(Cyl(0.6, 0.66, 1.5, 22), YEL, 0, 3.0, 0.05, t, 0, 0), P(Cyl(0.69, 0.62, 0.26, 22), W, 0, 3.4, 0.72, t, 0, 0), P(Cyl(0.55, 0.55, 0.05, 22), N, 0, 3.47, 0.84, t, 0, 0), P(Cyl(0.7, 0.62, 0.2, 22), N, 0, 2.63, -0.62, t, 0, 0), P(Cyl(0.18, 0.18, 0.5, 12), 0x8d96a0, 0, 3.42, 0.76, t, 0, 0));
    a.push(P(Cyl(0.07, 0.07, 1.3, 8), 0xc8161d, 0.3, 0.14, -1.1, Math.PI / 2, 0, 0));
    return (this._gg = mergeGeos(a));
  },
  _moundGeo() {
    if (this._mg) return this._mg;
    const R = 12, S = 28, v = [], n = [], ix = [];
    for (let i = 0; i <= R; i++) for (let j = 0; j < S; j++) { const r = i / R, a = (j / S) * Math.PI * 2, y = (1 - r * r) ** 2, d = 4 * r * (1 - r * r) * 0.3; v.push(Math.cos(a) * r, y, Math.sin(a) * r); const l = Math.hypot(d, 1); n.push(Math.cos(a) * d / l, 1 / l, Math.sin(a) * d / l); }
    for (let i = 0; i < R; i++) for (let j = 0; j < S; j++) { const a = i * S + j, b = i * S + ((j + 1) % S), c = a + S, d = b + S; ix.push(a, b, c, b, d, c); }
    const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(v, 3)); g.setAttribute("normal", new THREE.Float32BufferAttribute(n, 3)); g.setIndex(ix);
    this._mm = new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xa9bdd6, emissiveIntensity: 0.1, roughness: 0.95, metalness: 0 }); return (this._mg = g);
  },
  _alongAt(p, s) {
    const c = p.cum; let i = 0; while (i < c.length - 2 && c[i + 1] < s) i++; const a = p.points[i], b = p.points[i + 1], k = clamp((s - c[i]) / (c[i + 1] - c[i] || 1), 0, 1), l = Math.hypot(b.x - a.x, b.z - a.z) || 1, tx = (b.x - a.x) / l, tz = (b.z - a.z) / l;
    return { x: lerp(a.x, b.x, k), z: lerp(a.z, b.z, k), nx: -tz, nz: tx };
  },
  /** guns: [{ a: metri od vrha, s: ±1, v: m³ v kupu }] */
  setPisteGuns(id, guns, run) {
    const p = this.pistes.get(id); if (!p) return; let G = p.guns; const sig = guns.map((g) => `${Math.round(g.a)}${g.s > 0 ? "d" : "l"}`).join();
    if (!G || G.sig !== sig) {
      this.dropGuns(p); if (!guns.length) return;
      const n = guns.length, m = new THREE.InstancedMesh(this._gunGeo(), this.mats.vc, n), d = new THREE.InstancedMesh(this._moundGeo(), this._mm, n), pos = [];
      guns.forEach((g, i) => { const q = this._alongAt(p, g.a), o = g.s * (p.width / 2 + 2), w = g.s * Math.min(p.width / 2 - 5, 6), x = q.x + q.nx * o, z = q.z + q.nz * o, X = q.x + q.nx * w, Z = q.z + q.nz * w; pos.push({ x, z, y: this.gy(x, z), dx: -q.nx * g.s, dz: -q.nz * g.s, X, Z, o: w, a: g.a, acc: Math.random(), f: Math.abs(o - w) }); _m4.compose(_v1.set(x, pos[i].y, z), _q.setFromAxisAngle(_up, Math.atan2(-q.nx * g.s, -q.nz * g.s)), _sc.set(1, 1, 1)); m.setMatrixAt(i, _m4); });
      m.castShadow = true; m.computeBoundingSphere(); d.receiveShadow = true; d.frustumCulled = false; this.root.add(m, d); G = p.guns = { sig, m, d, pos, v: [] };
      this.gunList = [...this.pistes.values()].filter((q) => q.guns);
    }
    G.run = run; if (guns.every((g, i) => Math.abs((G.v[i] || 0) - g.v) < 1.5) && G.v.length) return;
    G.v = guns.map((g) => g.v); p.mounds = guns.map((g, i) => ({ a: g.a, o: G.pos[i].o, ...moundOf(g.v) })).filter((m) => m.h > 0.25); this._moundMat(p);
  },
  _moundMat(p) {
    const G = p.guns, R = SKI_FX.on.value > 0.5 ? SKI_FX.rect.value : null;
    G.pos.forEach((q, i) => { const { h, r } = moundOf(G.v[i]); if (h < 0.25 || (R && q.X > R.x + 4 && q.X < R.z - 4 && q.Z > R.y + 4 && q.Z < R.w - 4)) { G.d.setMatrixAt(i, _zero); return; } const y = this.gy(q.X, q.Z), gx = (this.gy(q.X + 5, q.Z) - this.gy(q.X - 5, q.Z)) / 10, gz = (this.gy(q.X, q.Z + 5) - this.gy(q.X, q.Z - 5)) / 10; _q.setFromUnitVectors(_up, _v2.set(-gx, 1, -gz).normalize()); _m4.compose(_v1.set(q.X, y - 0.05 - (R ? this._ownPile(p, q) : 0), q.Z), _q, _sc.set(r, h, r)); G.d.setMatrixAt(i, _m4); });
    G.d.instanceMatrix.needsUpdate = true;
  },
  _ownPile(p, q) { let s = 0; for (const m of p.mounds || []) { const d = ((m.a - q.a) ** 2 + (m.o - q.o) ** 2) / (m.r * m.r); if (d < 1) s += m.h * (1 - d) ** 2; } return s; },
  dropGuns(p) { const G = p.guns; if (G) { this.root.remove(G.m, G.d); G.m.dispose(); G.d.dispose(); } p.guns = null; p.mounds = null; this.gunList = [...this.pistes.values()].filter((q) => q.guns); },
  _updateGuns(dt) {
    const L = this.gunList; if (!L || !L.length) return;
    if (!this.gunFog) { this.gunFog = new ParticlePool(1100, this.tex.dot, { color: 0xeaf2ff }); this.gunFog.material.uniforms.uScale = this.spray.material.uniforms.uScale; this.scene.add(this.gunFog.points); }
    this._gT = (this._gT || 0) + dt; const re = this._gT > 0.5 && (SKI_FX.on.value > 0.5 || this._gSki); if (re) { this._gT = 0; this._gSki = SKI_FX.on.value > 0.5; }
    const cam = this.camera.position, wx = this.windX * 0.25, wz = this.windZ * 0.25; let any = false;
    for (const p of L) {
      if (!p.guns) continue; if (re) this._moundMat(p); if (!p.guns.run) continue;
      for (const q of p.guns.pos) {
        const D = Math.hypot(cam.x - q.x, cam.z - q.z); if (D > 1500) continue; any = true; q.acc += dt * (D < 260 ? 26 : D < 700 ? 13 : 7);
        while (q.acc > 1) { q.acc -= 1; const v = q.f * 0.42 + Math.random() * 3.4, s = (Math.random() - 0.5) * 2.6; this.gunFog.emit(q.x + q.dx * 0.9, q.y + 3.6, q.z + q.dz * 0.9, q.dx * v - q.dz * s, 6.2 + Math.random() * 1.8, q.dz * v + q.dx * s, 2.6 + Math.random() * 0.5, 0.5, 6.5 + Math.random() * 3, D < 260 ? 0.13 : 0.2, 6.4); }
      }
    }
    if (any || this._gAny) this.gunFog.update(dt, wx, wz); this._gAny = any ? 4 : Math.max(0, (this._gAny || 0) - dt);
  }
});
