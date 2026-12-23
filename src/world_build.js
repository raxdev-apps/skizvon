/* =====================================================================
   GRADBIŠČA: vsaka gradnja je vidna na gori, dokler traja
   (stebri rastejo, helikopter nosi stebre, žerjav, bager, vrv, sedeži)
   ===================================================================== */
const YEL = 0xf2b01e, ORG = 0xf26a1b, DRK = 0x23282f, DIRT = 0x6b5442;

Object.assign(World3D.prototype, {
  _siteParts() {
    if (this._sp) return this._sp;
    const lat = (h, w) => { // rešetka žerjava
      const a = [];
      for (const x of [-w, w]) for (const z of [-w, w]) a.push(P(Box(0.16, h, 0.16), YEL, x, h / 2, z));
      for (let y = 1; y < h; y += 2) { a.push(P(Box(w * 2, 0.1, 0.1), YEL, 0, y, w), P(Box(w * 2, 0.1, 0.1), YEL, 0, y, -w), P(Box(0.1, 0.1, w * 2), YEL, w, y, 0), P(Box(0.1, 0.1, w * 2), YEL, -w, y, 0)); a.push(P(Box(0.08, 2.6, 0.08), YEL, 0, y + 0.5, w, 0, 0, 0.75)); }
      return a;
    };
    this._sp = {
      mast: mergeGeos([...lat(24, 0.7), P(Box(4, 1, 4), 0x9aa0a8, 0, 0.2, 0), P(Box(1.5, 1.7, 1.5), 0xf4f7fb, 1.2, 23, 0)]),
      jib: mergeGeos([P(Box(0.5, 0.5, 26), YEL, 0, 0, 11), P(Box(0.3, 0.3, 26), YEL, 0, 1.2, 11), ...[0, 1, 2, 3, 4, 5, 6, 7, 8].map((i) => P(Box(0.12, 1.5, 0.12), YEL, 0, 0.6, i * 2.8, 0.5, 0, 0)), P(Box(1.6, 1.8, 2.4), 0x8a9098, 0, -0.2, -6), P(Box(0.4, 0.4, 7), YEL, 0, 0, -3.5), P(Box(0.05, 11, 0.05), DRK, 0, -5.5, 19), P(Box(2.2, 0.35, 2.2), 0xb07a45, 0, -11, 19)]),
      dig: mergeGeos([P(Box(0.7, 0.8, 3.6), DRK, 1.1, 0.4, 0), P(Box(0.7, 0.8, 3.6), DRK, -1.1, 0.4, 0), P(Box(2.6, 1.1, 3), ORG, 0, 1.4, -0.3), P(Box(1.1, 1.3, 1.4), 0x9fd0ea, 0.6, 2.4, 0.4), P(Box(1.25, 0.14, 1.6), ORG, 0.6, 3.1, 0.4)]),
      boom: mergeGeos([P(Box(0.4, 0.45, 3.8), ORG, 0, 1, 1.6, -0.6, 0, 0), P(Box(0.32, 0.36, 2.8), ORG, 0, 1.2, 4.1, 0.95, 0, 0), P(Box(1.2, 0.8, 0.8), DRK, 0, 0, 4.7)]),
      truck: mergeGeos([P(Box(2.4, 0.5, 7), DRK, 0, 0.8, 0), P(Box(2.4, 1.9, 1.9), 0xffffff, 0, 1.9, 2.6), P(Box(2.2, 0.8, 0.1), 0x9fd0ea, 0, 2.2, 3.57), P(Box(2.5, 1.2, 4.4), ORG, 0, 1.7, -1.1), ...[[-1.2, 2.3], [1.2, 2.3], [-1.2, -1], [1.2, -1], [-1.2, -2.4], [1.2, -2.4]].map(([x, z]) => P(Cyl(0.55, 0.55, 0.4, 12), 0x15181c, x, 0.55, z, 0, 0, Math.PI / 2))]),
      man: mergeGeos([P(Cyl(0.16, 0.18, 0.8, 6), 0x2b3a4a, 0, 0.4, 0), P(Cyl(0.24, 0.2, 0.7, 7), ORG, 0, 1.12, 0), P(Box(0.5, 0.08, 0.36), 0xeaff5a, 0, 1.12, 0), P(Sph(0.15, 8, 6), 0xe2b795, 0, 1.62, 0), P(Sph(0.18, 8, 5), YEL, 0, 1.7, 0, 0, 0, 0, 1, 0.7, 1)]),
      heli: mergeGeos([P(Sph(1.5, 14, 10), 0xd8322a, 0, 0, 0, 0, 0, 0, 1, 0.9, 1.9), P(Cyl(0.18, 0.36, 6, 8), 0xd8322a, 0, 0.3, -4.6, Math.PI / 2, 0, 0), P(Box(0.14, 1.7, 1), 0xffffff, 0, 0.9, -7.4), P(Sph(1.1, 10, 7), 0x26343f, 0, 0.15, 1.5, 0, 0, 0, 1.05, 0.8, 1.2), P(Box(0.1, 0.1, 3.8), DRK, 1, -1.7, 0), P(Box(0.1, 0.1, 3.8), DRK, -1, -1.7, 0), P(Cyl(0.2, 0.2, 0.8, 8), DRK, 0, 1.6, 0)]),
      rotor: mergeGeos([P(Box(12, 0.06, 0.34), 0x1a1d22, 0, 0, 0), P(Box(0.34, 0.06, 12), 0x1a1d22, 0, 0, 0)]),
      load: mergeGeos([P(Cyl(0.03, 0.03, 13, 4), DRK, 0, -8, 0), P(Cyl(0.32, 0.5, 9, 8), 0xb5bdc8, 0, -19, 0)]),
      sign: mergeGeos([P(Box(0.14, 2.6, 0.14), 0x8a6a45, -1.1, 1.3, 0), P(Box(0.14, 2.6, 0.14), 0x8a6a45, 1.1, 1.3, 0), P(Box(3, 1.5, 0.12), YEL, 0, 2.3, 0), P(Box(2.7, 1.2, 0.14), DRK, 0, 2.3, 0), P(Box(2.2, 0.3, 0.16), YEL, 0, 2.3, 0, 0, 0, 0.5)])
    };
    return this._sp;
  },

  /** Odrsko ogrodje okoli objekta w × h × dp */
  _scaffold(w, h, dp) {
    const a = [], t = 0.09;
    for (const [L, axis, off] of [[w, 0, dp / 2], [w, 0, -dp / 2], [dp, 1, w / 2], [dp, 1, -w / 2]]) {
      const n = Math.max(2, Math.round(L / 2.6));
      for (let i = 0; i <= n; i++) { const u = -L / 2 + (i / n) * L; a.push(P(Box(t, h, t), 0xaab3bd, axis ? off : u, h / 2, axis ? u : off)); }
      for (let y = 2; y <= h; y += 2) a.push(axis ? P(Box(0.7, 0.07, L), 0xb98a55, off, y, 0) : P(Box(L, 0.07, 0.7), 0xb98a55, 0, y, off));
    }
    return mergeGeos(a);
  },

  _site(x, z, o = {}) {
    const S = this._siteParts(), g = new THREE.Group(), gy = this.gy, m = this.mats.vc;
    const put = (geo, dx, dz, ry = 0) => { const o2 = new THREE.Mesh(geo, m); o2.position.set(x + dx, gy(x + dx, z + dz), z + dz); o2.rotation.y = ry; o2.castShadow = true; g.add(o2); return o2; };
    const s = { group: g, x, z, men: [] };
    const r = o.r || 12, a0 = o.yaw || 0, at = (a, d) => [Math.sin(a0 + a) * d, Math.cos(a0 + a) * d];
    if (o.crane) { const [cx, cz] = at(1.5, r); put(S.mast, cx, cz); s.jib = put(S.jib, cx, cz); s.jib.position.y += 24; }
    if (o.dig !== false) { const [cx, cz] = at(2.6, r + 3); s.dig = put(S.dig, cx, cz, a0 + 1); s.boom = new THREE.Mesh(S.boom, m); s.boom.castShadow = true; s.dig.add(s.boom); s.boom.position.y = 0.6; }
    if (o.truck !== false) { const [cx, cz] = at(-1.9, r + 6); put(S.truck, cx, cz, a0 + 0.6); }
    { const [cx, cz] = at(3.1, r + 8); put(S.sign, cx, cz, a0 + 3.1); }
    for (let i = 0; i < 5; i++) { const a = i * 1.27, [cx, cz] = at(a, r * 0.75 + (i % 3)); const k = put(S.man, cx, cz, a); k.userData = { a, x: cx, z: cz, sp: 0.5 + (i % 3) * 0.3 }; s.men.push(k); }
    // steptana zemlja
    const dg = new THREE.CircleGeometry(1, 28).rotateX(-Math.PI / 2), dp = dg.attributes.position, R = r + 5;
    for (let i = 0; i < dp.count; i++) { const k = i ? 0.86 + 0.1 * Math.sin(((i - 1) % (dp.count - 2)) / (dp.count - 2) * 18.85) : 1, px = dp.getX(i) * R * k, pz = dp.getZ(i) * R * k; dp.setXYZ(i, x + px, gy(x + px, z + pz) + 0.3, z + pz); }
    s.dirt = new THREE.Mesh(dg, new THREE.MeshStandardMaterial({ color: DIRT, roughness: 1, transparent: true, opacity: 0.82, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -6 }));
    s.dirt.renderOrder = 3; g.add(s.dirt);
    this.root.add(g);
    return s;
  },

  _killSite(s) {
    if (!s) return;
    this.root.remove(s.group);
    if (s.dirt) { s.dirt.geometry.dispose(); s.dirt.material.dispose(); }
    if (s.own) for (const g of s.own) g.dispose();
  },

  /** info: { kind, id, p (0..1), from, to, lift } */
  setConstruction(info) {
    this.sites = this.sites || new Map();
    let c = this.sites.get(info.id);
    if (!c) { c = { info, sites: [] }; this.sites.set(info.id, c); }
    c.info = info; c.seen = true;
    if (info.kind === "lift") this._conLift(c);
    else if (info.kind === "piste") this._conPiste(c);
    else if (info.kind === "plaza") this._conPlaza(c);
    else this._conBuilding(c);
  },

  endConstruction(id) {
    const c = this.sites && this.sites.get(id);
    if (!c) return;
    for (const s of c.sites) this._killSite(s);
    if (c.heli) { this.root.remove(c.heli.group); }
    if (c.pads) { this.root.remove(c.pads); c.pads.geometry.dispose(); c.pads.dispose(); }
    this.sites.delete(id);
  },

  _conLift(c) {
    const { id, p, from, to, active } = c.info;
    let L = this.lifts.get(id);
    if (!L) return;
    const type = to || from;
    if (!c.sites.length && active) {
      const yaw = Math.atan2(L.dir.x, L.dir.z);
      c.sites.push(this._site(L.A.x, L.A.z, { crane: true, r: 13, yaw }), this._site(L.B.x, L.B.z, { crane: to || L.towersPos.length > 6, r: 12, yaw: yaw + Math.PI, dig: false }));
    }
    let s = p;
    if (to) {                                     // nadgradnja: stara naprava se najprej razstavi
      if (p < 0.18) { L.buildK = active ? 1 - p / 0.18 : 1; L.running = false; return; }
      if (L.type !== to) { L = this.addLift({ ...L.data, type: to }, { running: false }); }
      s = (p - 0.18) / 0.82;
    }
    L.running = false;
    void type;
    const n = L.towersPos.length, tk = clamp((s - 0.1) / 0.5, 0, 1), done = Math.floor(tk * n + 1e-6);
    if (L.cols) { L.cols.count = done; L.arms.count = done; L.cols.visible = L.arms.visible = done > 0; }
    // betonski temelji
    if (!c.pads && n && active) {
      c.pads = new THREE.InstancedMesh(new THREE.CylinderGeometry(1.7, 1.9, 1.2, 10), new THREE.MeshStandardMaterial({ color: 0xa8a49c, roughness: 1 }), n);
      L.towersPos.forEach((t, i) => { _m4.makeTranslation(t.x, t.g + 0.2, t.z); c.pads.setMatrixAt(i, _m4); });
      c.pads.computeBoundingSphere(); this.root.add(c.pads);
    }
    if (c.pads) c.pads.count = Math.max(done, Math.ceil(clamp(s / 0.14, 0, 1) * n));
    // helikopter s stebrom
    if (tk > 0 && tk < 1 && n && !c.heli) {
      const S = this._siteParts(), g = new THREE.Group(), b = new THREE.Mesh(S.heli, this.mats.vcMetal), r = new THREE.Mesh(S.rotor, this.mats.vc), l = new THREE.Mesh(S.load, this.mats.vcMetal);
      r.position.y = 2; b.castShadow = l.castShadow = true; g.add(b, r, l); this.root.add(g);
      c.heli = { group: g, rotor: r, load: l, t: 0 };
    }
    if (c.heli) { if (tk >= 1) { this.root.remove(c.heli.group); c.heli = null; } else { c.heli.tower = L.towersPos[Math.min(n - 1, done)]; c.heli.home = L.A; } }
    // postaji
    const sk = clamp((s - 0.12) / 0.45, 0, 1);
    for (const st of L.stations) { st.group.visible = sk > 0.01; st.group.scale.y = Math.max(0.03, sk); st.wheel.visible = sk > 0.95; }
    if (sk > 0 && sk < 1 && active && !c.scaf) {
      const [w, h, d] = (LIFT_TYPES[L.type].visual.stationSize || [8, 5, 6]);
      c.scaf = this._scaffold(w + 3, h + 2, d + 3);
      for (const st of [L.A, L.B]) { const m = new THREE.Mesh(c.scaf, this.mats.vc); m.position.set(st.x, st.y, st.z); m.rotation.y = Math.atan2(L.dir.x, L.dir.z); m.castShadow = true; c.sites[0].group.add(m); m.userData.scaf = true; }
      c.sites[0].own = [c.scaf];
    }
    if (c.scaf) for (const m of c.sites[0].group.children) if (m.userData.scaf) m.visible = sk < 1 || s < 0.75;
    // vrv in sedeži
    const ck = clamp((s - 0.62) / 0.18, 0, 1);
    L.cable.visible = ck > 0; L.cable.geometry.setDrawRange(0, Math.max(2, Math.floor(ck * L.cable.geometry.attributes.position.count)));
    L.buildK = clamp((s - 0.8) / 0.18, 0, 1);
    L.queue.mesh.visible = false; if (L.queue.posts) L.queue.posts.visible = s > 0.9;
  },

  _conPiste(c) {
    const { id, p, to, active } = c.info, r = this.pistes.get(id);
    if (!r) return;
    const n = r.points.length, front = clamp(Math.floor(p * (n - 1)), 0, n - 1);
    if (!to) {
      r.mesh.geometry.setDrawRange(0, Math.max(0, front) * (r.across - 1) * 6);
      if (r.poles) r.poles.count = Math.floor(r.poleN * p);
    }
    if (!active) return;
    if (!c.sites.length) {
      const S = this._siteParts(), g = new THREE.Group();
      const s = { group: g, men: [], x: 0, z: 0 };
      s.dig = new THREE.Mesh(S.dig, this.mats.vc); s.boom = new THREE.Mesh(S.boom, this.mats.vc); s.boom.position.y = 0.6; s.dig.add(s.boom); s.dig.castShadow = true;
      s.truck = new THREE.Mesh(S.truck, this.mats.vc); s.truck.castShadow = true;
      g.add(s.dig, s.truck);
      for (let i = 0; i < 4; i++) { const k = new THREE.Mesh(S.man, this.mats.vc); k.castShadow = true; g.add(k); s.men.push(k); }
      this.root.add(g); c.sites.push(s);
    }
    const s = c.sites[0], a = r.points[front], b = r.points[Math.min(n - 1, front + 1)], q = front === n - 1 ? r.points[n - 2] : a;
    const dx = b.x - q.x, dz = b.z - q.z, l = Math.hypot(dx, dz) || 1, tx = dx / l, tz = dz / l, gy = this.gy;
    const put = (o, u, v, ry) => { const x = a.x + tx * u - tz * v, z = a.z + tz * u + tx * v; o.position.set(x, gy(x, z), z); o.rotation.y = ry; };
    const yaw = Math.atan2(tx, tz), W = r.width / 2;
    put(s.dig, 6, W * 0.4, yaw + 0.4); put(s.truck, -6, -W * 0.6, yaw + Math.PI);
    s.men.forEach((m, i) => { put(m, 3 + i * 2.5, (i - 1.5) * W * 0.4, yaw + i); m.userData = {}; });
    s.x = a.x; s.z = a.z;
    if (to === 3) this.setPisteCannons(id, p);
  },

  _conBuilding(c) {
    const { id, p, to, active } = c.info, b = this.buildings.get(id);
    if (!b) return;
    const f = (b.footprint || 14) * 0.5;
    if (!c.sites.length && active) {
      c.sites.push(this._site(b.x, b.z, { crane: f > 7 || !!to, r: f + 4, yaw: b.rot }));
      if (b.typeId !== "parking") {
        const h = b.typeId === "wellness" ? 16 : 7, sg = this._scaffold(f * 2 + 1, h, f * 1.8 + 1), m = new THREE.Mesh(sg, this.mats.vc);
        m.position.set(b.x, b.y, b.z); m.rotation.y = b.rot; m.castShadow = true;
        c.sites[0].group.add(m); c.sites[0].own = [sg]; c.scafM = m;
      }
    }
    if (!to) { const k = clamp((p - 0.12) / 0.75, 0, 1); b.model.group.scale.y = Math.max(0.02, k); b.model.group.visible = k > 0; }
    if (c.scafM) c.scafM.visible = p < 0.93;
  },

  /** Snežni topovi ob progi (3. stopnja) */
  setPisteCannons(id, k = 1) {
    const p = this.pistes.get(id);
    if (!p) return;
    if (!p.cannons) {
      const g = mergeGeos([P(Cyl(0.12, 0.16, 2.6, 8), 0x3a4450, 0, 1.3, 0), P(Cyl(0.75, 0.75, 1.5, 18), YEL, 0, 3, 0.1, Math.PI / 2 - 0.35, 0, 0), P(Cyl(0.6, 0.6, 1.54, 18), DRK, 0, 3, 0.1, Math.PI / 2 - 0.35, 0, 0), P(Box(0.7, 0.9, 0.5), 0x2f62ff, 0, 1.4, -0.5)]);
      const pos = [];
      let next = 25, side = 1;
      for (let i = 0; i < p.points.length - 1; i++) {
        if (p.cum[i] < next) continue;
        next = p.cum[i] + 75;
        const a = p.points[i], b = p.points[i + 1], l = Math.hypot(b.x - a.x, b.z - a.z) || 1, tx = (b.x - a.x) / l, tz = (b.z - a.z) / l, o = p.width / 2 + 2.2;
        pos.push({ x: a.x - tz * side * o, z: a.z + tx * side * o, dx: tz * side, dz: -tx * side });
        side = -side;
      }
      const m = new THREE.InstancedMesh(g, this.mats.vc, Math.max(1, pos.length));
      pos.forEach((q, i) => { q.y = this.gy(q.x, q.z); q.acc = i * 0.3; _m4.compose(_v1.set(q.x, q.y, q.z), _q.setFromAxisAngle(_up, Math.atan2(q.dx, q.dz)), _sc.set(1.15, 1.15, 1.15)); m.setMatrixAt(i, _m4); });
      m.castShadow = true; m.computeBoundingSphere(); this.root.add(m);
      p.cannons = { m, pos };
    }
    p.cannons.m.count = Math.ceil(p.cannons.pos.length * k);
  },

  /** Startni lok in varnostna mreža (2. stopnja) */
  setPisteLevel(id, level) {
    const p = this.pistes.get(id);
    if (!p) return;
    if (level >= 2 && !p.arch) {
      const D = DIFFICULTIES[p.diff] || DIFFICULTIES.blue, col = p.diff === "black" ? 0x15181c : new THREE.Color(D.color).getHex();
      const at = Math.min(3, p.points.length - 2), a = p.points[at], b = p.points[at + 1], yaw = Math.atan2(b.x - a.x, b.z - a.z), w = Math.min(9, p.width * 0.3);
      const parts = [P(Cyl(0.55, 0.65, 6, 12), col, -w, 3, 0), P(Cyl(0.55, 0.65, 6, 12), col, w, 3, 0), P(Cyl(0.6, 0.6, w * 2 + 1.2, 12), col, 0, 6, 0, 0, 0, Math.PI / 2), P(Box(w * 1.5, 0.9, 1.3), 0xffffff, 0, 6, 0)];
      const g = mergeGeos(parts), m = new THREE.Mesh(g, this.mats.vc);
      m.position.set(a.x, this.gy(a.x, a.z), a.z); m.rotation.y = yaw; m.castShadow = true;
      // oranžne mreže na zunanjih robovih ovinkov
      const v = [], ix = [];
      for (const s of [1, -1]) for (let i = 2; i < p.points.length - 3; i++) {
        const A = p.points[i], B = p.points[i + 1];
        if (Math.floor(p.cum[i] / 60) % 2 !== (s > 0 ? 0 : 1)) continue;
        const l = Math.hypot(B.x - A.x, B.z - A.z) || 1, nx = -(B.z - A.z) / l * s * (p.width / 2 + 0.6), nz = (B.x - A.x) / l * s * (p.width / 2 + 0.6), k = v.length / 3;
        for (const Q of [A, B]) { const X = Q.x + nx, Z = Q.z + nz, y = this.gy(X, Z); v.push(X, y, Z, X, y + 1.5, Z); }
        ix.push(k, k + 1, k + 2, k + 1, k + 3, k + 2);
      }
      const ng = new THREE.BufferGeometry(); ng.setAttribute("position", new THREE.Float32BufferAttribute(v, 3)); ng.setIndex(ix); ng.computeVertexNormals();
      const net = new THREE.Mesh(ng, this._netMat || (this._netMat = new THREE.MeshStandardMaterial({ color: ORG, transparent: true, opacity: 0.5, side: THREE.DoubleSide, roughness: 1 })));
      this.root.add(m, net);
      p.arch = [m, net];
    }
  },

  /** Slavnostno odprtje: pisani trakci */
  celebrate(x, z, h = 8) {
    const n = 220, pos = new Float32Array(n * 3), col = new Float32Array(n * 3), vel = [], y = this.gy(x, z) + h;
    for (let i = 0; i < n; i++) { pos.set([x, y, z], i * 3); _c.setHSL(Math.random(), 0.9, 0.55); col.set([_c.r, _c.g, _c.b], i * 3); const a = Math.random() * 6.28, r = 3 + Math.random() * 9; vel.push(Math.cos(a) * r, 8 + Math.random() * 15, Math.sin(a) * r); }
    const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.BufferAttribute(pos, 3)); g.setAttribute("color", new THREE.BufferAttribute(col, 3));
    const m = new THREE.Points(g, new THREE.PointsMaterial({ size: 1.3, vertexColors: true, transparent: true }));
    m.frustumCulled = false; this.root.add(m);
    (this._confetti = this._confetti || []).push({ m, vel, t: 0 });
  },

  _updateConstruction(dt) {
    const T = this.time;
    if (this.sites) for (const c of this.sites.values()) {
      for (const s of c.sites) {
        if (s.jib) s.jib.rotation.y = Math.sin(T * 0.12 + s.x) * 1.6;
        if (s.boom) { s.boom.rotation.x = Math.sin(T * 0.9) * 0.16; if (s.dig) s.boom.rotation.y = Math.sin(T * 0.35) * 0.7; }
        for (const m of s.men) if (m.userData.a !== undefined) { const u = m.userData, a = T * u.sp * 0.4 + u.a, x = s.x + u.x + Math.sin(a) * 2.2, z = s.z + u.z + Math.cos(a) * 2.2; m.position.set(x, this.gy(x, z) + Math.abs(Math.sin(T * 5 * u.sp)) * 0.06, z); m.rotation.y = a + Math.PI / 2; }
      }
      const h = c.heli;
      if (h && h.tower) {   // od doline do stebra in nazaj
        h.t = (h.t + dt / 16) % 1;
        const out = h.t < 0.5, k = smoothstep(0, 1, out ? h.t * 2.6 : (h.t - 0.5) * 2), kk = out ? Math.min(1, k) : 1 - k;
        const X = lerp(h.home.x - 40, h.tower.x, kk), Z = lerp(h.home.z + 40, h.tower.z, kk), Y = lerp(h.home.y, h.tower.g, kk) + 32 + Math.sin(kk * Math.PI) * 35 + Math.sin(T * 1.3) * 0.6;
        h.group.position.set(X, Y, Z);
        h.group.rotation.set(0.07 * Math.sin(kk * Math.PI), Math.atan2(h.tower.x - h.home.x, h.tower.z - h.home.z) + (out ? 0 : Math.PI), Math.sin(T * 0.8) * 0.04);
        h.rotor.rotation.y += dt * 32; h.load.visible = out; h.load.rotation.x = Math.sin(T * 1.1) * 0.05;
      }
    }
    for (const f of this._confetti || []) {
      f.t += dt; const a = f.m.geometry.attributes.position.array;
      for (let i = 0; i < f.vel.length; i += 3) { f.vel[i + 1] -= 9 * dt; const d = 1 - dt * 0.9; f.vel[i] *= d; f.vel[i + 2] *= d; f.vel[i + 1] = Math.max(-3, f.vel[i + 1]); a[i] += f.vel[i] * dt; a[i + 1] += f.vel[i + 1] * dt; a[i + 2] += f.vel[i + 2] * dt; }
      f.m.geometry.attributes.position.needsUpdate = true; f.m.material.opacity = clamp((6 - f.t) / 1.5, 0, 1);
      if (f.t > 6) { this.root.remove(f.m); f.m.geometry.dispose(); f.m.material.dispose(); f.dead = true; }
    }
    if (this._confetti) this._confetti = this._confetti.filter((f) => !f.dead);
  }
});

/* ---------- postaje: vsaka stopnja ima svojo arhitekturo ---------- */
function modernStation(type, isTop, V, vis, mats) {
  const [w, h, dp] = vis.stationSize, H = h * 0.8, parts = [], win = [], glass = [], lamp = [];
  const C = { chair4d: [0xe9edf1, 0xc8202c, 0x9aa5b4], chair6h: [0x24282e, 0xf08a24, 0x5a626c], chair8h: [0xf7f9fb, 0x2f9fe8, 0xd5dbe2], gondola: [0x20262e, 0xe8c878, 0xd5dae1] }[type];
  const L = type === "gondola" ? dp + 12 : dp + 5, R = w * 0.5;
  // temelj in nosilca
  parts.push(P(Box(w + 1, 7, L), 0x9aa0a8, 0, -3.3, 0), P(Box(w * 0.8, 0.35, 8), 0xeef2f7, 0, 0.3, isTop ? -L / 2 - 2 : L / 2 + 2));
  for (const z of [-L * 0.28, L * 0.28]) parts.push(P(Box(1.1, H + 0.6, 1.3), C[2], 0, H / 2 + 0.3, z), P(Box(w * 0.7, 0.4, 0.8), C[2], 0, H - 0.5, z));
  // zaobljeno ohišje
  const shell = new THREE.CylinderGeometry(R, R, L, 22, 1, false, 0, Math.PI); shell.rotateZ(Math.PI / 2); shell.rotateY(Math.PI / 2); 
  parts.push(P(shell, C[0], 0, H - 0.1, 0, 0, 0, 0, 1, 0.62, 1), P(Box(w * 1.0, 0.55, L), C[0], 0, H - 0.3, 0));
  parts.push(P(Box(w * 1.02, 0.28, L * 1.005), C[1], 0, H - 0.3, 0));
  for (const s of [-1, 1]) win.push(P(Box(0.1, 0.85, L * 0.72), 0xffffff, s * w * 0.475, H + 0.75, 0, 0, 0, s * 0.42));
  if (type === "chair8h") for (const s of [-1, 1]) lamp.push(P(Box(0.12, 0.14, L * 0.98), 0xffffff, s * w * 0.515, H - 0.02, 0));
  // steklena kabina strojnika
  const kx = w / 2 + 2, kz = isTop ? -dp * 0.2 : dp * 0.2;
  parts.push(P(Box(2.8, 0.9, 3.2), C[0], kx, 1, kz), P(Box(3.2, 0.25, 3.6), C[1], kx, 3.5, kz), P(Box(3.0, 0.12, 3.4), 0xf4f7fb, kx, 3.68, kz), P(Box(2.8, 1.4, 3.2), 0x8a9098, kx, -0.2, kz));
  glass.push(P(Box(2.7, 2, 3.1), 0xffffff, kx, 2.4, kz));
  if (type === "gondola") { glass.push(P(Box(0.12, H - 0.4, L * 0.85), 0xffffff, w / 2 + 0.4, H / 2, 0), P(Box(0.12, H - 0.4, L * 0.85), 0xffffff, -w / 2 - 0.4, H / 2, 0)); parts.push(P(Box(w + 5, 0.4, L + 3), 0xf4f7fb, 0, H + R * 0.62 + 0.35, 0), P(Box(w + 5.4, 0.35, L + 3.4), C[0], 0, H + R * 0.62, 0)); for (const x of [-1, 1]) for (const z of [-1, 0, 1]) parts.push(P(Cyl(0.22, 0.22, H + R * 0.62, 10), C[2], x * (w / 2 + 2), (H + R * 0.62) / 2, z * L * 0.46)); }
  // vstopna vratca
  if (!isTop) for (let i = 0; i < 4; i++) parts.push(P(Box(0.1, 1.1, 0.9), C[1], (i - 1.5) * w * 0.2, 0.95, L / 2 + 5), P(Box(0.3, 1.2, 0.3), 0x3a3f47, (i - 1.5) * w * 0.2 + 0.4, 0.8, L / 2 + 5));
  return { parts, win, glass, lamp };
}

/** Starejše fiksne sedežnice: odprto jekleno ogrodje, veliko kolo in lesena uta */
function oldStation(type, isTop, V, vis) {
  const [w, h, dp] = vis.stationSize || [6, 5, 6], H = h * 0.8, one = type === "chair1", parts = [], win = [], col = one ? 0x6d5a48 : 0x8f9aa8;
  parts.push(P(Box(w * 0.8, 6, dp), 0x9aa0a8, 0, -2.9, 0));
  for (const s of [-1, 1]) parts.push(P(Box(0.45, H + 1.6, 0.45), col, s * w * 0.24, (H + 1.2) / 2, -0.9, 0.22, 0, s * 0.1), P(Box(0.45, H + 1.6, 0.45), col, s * w * 0.24, (H + 1.2) / 2, 0.9, -0.22, 0, s * 0.1));
  parts.push(P(Box(w * 0.75, 0.5, 0.6), col, 0, H + 0.75, 0), P(Box(0.6, 0.5, dp * 0.9), col, 0, H + 0.75, 0), P(Box(1.3, 0.9, 1.6), one ? 0x9b3b2a : 0x2d5a8a, 0, H + 1.35, -0.6));
  const kx = w / 2 + 2.6, kz = isTop ? -1 : 1;
  parts.push(P(Box(3, 2.5, 3), 0x7a4b2c, kx, 1.2, kz), P(Box(3, 1.6, 3), 0x8a9098, kx, -0.8, kz));
  gableRoof(parts.sub = [], 3.4, 3.4, 2.4, 0.5, 0x4a3b30);
  for (const g of parts.sub) { g.translate(kx, 0, kz); parts.push(g); }
  win.push(P(Box(0.1, 0.9, 1.3), 0xffffff, kx - 1.52, 1.5, kz), P(Box(1.3, 0.9, 0.1), 0xffffff, kx, 1.5, kz + 1.52));
  if (!isTop) parts.push(P(Box(w * 0.7, 0.35, 5), 0xe8edf3, 0, 0.25, dp / 2 + 2.5));
  return { parts, win, glass: [], lamp: [] };
}
