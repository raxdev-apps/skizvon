/* =====================================================================
   SNEŽNI TOPOVI: topovi na mestih, ki jih izbere igralec, megla vodnih
   kapljic ponoči in kupi snega, ki čakajo na ratrak.
   ===================================================================== */
/** Kup iz prostornine (m³): polmer in višina */
const moundOf = (v) => { const h = Math.cbrt(Math.max(0, v) / 11.4); return { h, r: h * 3.3 }; };
Object.assign(World3D.prototype, {
  _gunGeo() {
    if (this._gg) return this._gg;
    return (this._gg = fanGunGeo());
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
  /** Najbližji delujoč top: { k: bližina 0–1, pan } za zvok */
  gunNear(x, z, yaw) { const G = this.raceGuns; if (!G) return null; let b = 1e9, q = null; for (const g of G.pos) { const d = (g.x - x) ** 2 + (g.z - z) ** 2; if (d < b) { b = d; q = g; } } if (b > 14400) return null; const d = Math.sqrt(b); return { k: 1 / (1 + b / 420), pan: clamp(-((q.x - x) * Math.cos(yaw) - (q.z - z) * Math.sin(yaw)) / (d + 3), -0.85, 0.85) }; },
  dropGuns(p) { const G = p.guns; if (G) { this.root.remove(G.m, G.d); G.m.dispose(); G.d.dispose(); } p.guns = null; p.mounds = null; this.gunList = [...this.pistes.values()].filter((q) => q.guns); },
  /** Topovi ob dirkalni progi: [{ x, z, dx, dz }]; dx, dz = smer pihanja. null jih pospravi */
  setRaceGuns(L) {
    const O = this.raceGuns; if (O) { this.root.remove(O.g); O.m.dispose(); O.d.dispose(); this.raceGuns = null; } if (!L || !L.length) return;
    const n = L.length, g = new THREE.Group(), m = new THREE.InstancedMesh(this._gunGeo(), this.mats.vc, n), d = new THREE.InstancedMesh(this._moundGeo(), this._mm, n);
    const pos = L.map((q, i) => {
      const y = this.gy(q.x, q.z), X = q.x + q.dx * 11, Z = q.z + q.dz * 11, Y = this.gy(X, Z), h = 1.3 + (i % 3) * 0.3, gx = (this.gy(X + 3, Z) - this.gy(X - 3, Z)) / 6, gz = (this.gy(X, Z + 3) - this.gy(X, Z - 3)) / 6;
      m.setMatrixAt(i, _m4.compose(_v1.set(q.x, y, q.z), _q.setFromAxisAngle(_up, Math.atan2(q.dx, q.dz)), _sc.set(1, 1, 1))); d.setMatrixAt(i, _m4.compose(_v1.set(X, Y - 0.12, Z), _q.setFromUnitVectors(_up, _v2.set(-gx, 1, -gz).normalize()), _sc.set(h * 2.7, h, h * 3.6))); return { x: q.x, z: q.z, y, dx: q.dx, dz: q.dz, f: 15, acc: Math.random() };
    });
    m.castShadow = d.castShadow = true; d.receiveShadow = true; m.frustumCulled = d.frustumCulled = false; g.add(m, d); this.root.add(g); this.raceGuns = { g, m, d, run: true, pos };
  },
  _updateGuns(dt) {
    const L = this.raceGuns ? [...(this.gunList || []).filter((p) => p.guns && !p.guns.run), { guns: this.raceGuns, race: 1 }] : this.gunList; if (!L || !L.length) return;
    if (!this.gunFog) { this.gunFog = new ParticlePool(1800, this.tex.dot, { color: 0xeaf2ff }); this.gunFog.material.uniforms.uScale = this.spray.material.uniforms.uScale; this.scene.add(this.gunFog.points); }
    this._gT = (this._gT || 0) + dt; const re = this._gT > 0.5 && (SKI_FX.on.value > 0.5 || this._gSki); if (re) { this._gT = 0; this._gSki = SKI_FX.on.value > 0.5; }
    const cam = this.camera.position, wx = this.windX * 0.25, wz = this.windZ * 0.25; let any = false;
    for (const p of L) {
      if (!p.guns) continue; if (re && !p.race) this._moundMat(p); if (!p.guns.run) continue;
      for (const q of p.guns.pos) {
        const D = Math.hypot(cam.x - q.x, cam.z - q.z); if (D > 1500) continue; any = true; q.acc += dt * (D < 260 ? 26 : D < 700 ? 13 : 7);
        if (p.race) {      // močan curek, ki se razširi v oblak in ga odnaša veter
          q.acc += dt * (D < 170 ? 62 : D < 300 ? 14 : 2); while (q.acc > 1) { q.acc -= 1; const v = 7 + Math.random() * 6, s = (Math.random() - 0.5) * 2.6; this.gunFog.emit(q.x + q.dx * 0.9, q.y + 3.6, q.z + q.dz * 0.9, q.dx * v - q.dz * s, 2.4 + Math.random() * 2.4, q.dz * v + q.dx * s, 2.4 + Math.random() * 1.6, 0.35, 2.6 + Math.random() * 1.4, D < 170 ? 0.24 : 0.3, 2.7); { const F = this.gunFog, i = (F.cursor + F.max - 1) % F.max; F.age[i] = F.life[i] * 0.13; F.pos[i * 3] += q.dx * Math.random() * 0.4; F.pos[i * 3 + 2] += q.dz * Math.random() * 0.4; } } continue;
        }
        while (q.acc > 1) { q.acc -= 1; const v = q.f * 0.42 + Math.random() * 3.4, s = (Math.random() - 0.5) * 2.6; this.gunFog.emit(q.x + q.dx * 0.9, q.y + 3.6, q.z + q.dz * 0.9, q.dx * v - q.dz * s, 6.2 + Math.random() * 1.8, q.dz * v + q.dx * s, 2.6 + Math.random() * 0.5, 0.5, 6.5 + Math.random() * 3, D < 260 ? 0.13 : 0.2, 6.4); }
      }
    }
    this.gunFog.material.uniforms.uBright.value = lerp(1, 0.4, this.night || 0); this.gunFog.material.uniforms.uColor.value.set(this.sky.material.uniforms.uDusk.value ? 0xf0bfa2 : 0xeaf2ff);
    if (any || this._gAny) this.gunFog.update(dt, wx, wz); this._gAny = any ? 4 : Math.max(0, (this._gAny || 0) - dt);
  }
});
