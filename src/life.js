/* =====================================================================
   ŽIVLJENJE: koncert na Plaži, Pokal na Poligonu, smučarska šola s trakom
   ===================================================================== */
const CUP_PISTE = "Poligon FIS";
Object.assign(World3D.prototype, {
  /** f = { gig: bool, cup: null | { id, field:[{n,k}], ref } } */
  setFest(f) {
    if (!this.d || !this.d.core) return;
    const gig = !!(f && f.gig && this.plaza && this.plaza.level > 2), cup = f && f.cup && this.pistes.has(f.cup.id) ? f.cup : null;
    if (this._gig && (!gig || this._gig.pl !== this.plaza)) this._killLife("_gig");
    if (gig && !this._gig) this._buildGig();
    if (this._cup && (!cup || this._cup.seed !== cup.seed || this._cup.p !== this.pistes.get(cup.id))) this._killLife("_cup");
    if (cup && !this._cup) this._buildCup(cup);
    const sp = [...this.pistes.values()].find((p) => p.data.name === "Luža" && !(p.data && p.data.wip));
    if (this._school && this._school.p !== sp) this._killLife("_school");
    if (sp && !this._school) this._buildSchool(sp);
  },
  _killLife(k) { const o = this[k]; if (!o) return; this.root.remove(o.g); o.g.traverse((m) => { if (m.geometry) m.geometry.dispose(); if (m.material && m.userData.own) { if (m.material.map) m.material.map.dispose(); m.material.dispose(); } if (m.isInstancedMesh) m.dispose(); }); this[k] = null; },
  _lifePeople(n, geo, seed, kid) {
    const m = new THREE.InstancedMesh(geo, geo.userData.guest ? this.mats.guest : this.mats.vc, n), r = mulberry32(seed); m.frustumCulled = false; m.castShadow = !!(this.renderer && this.renderer.shadowMap.enabled);
    for (let i = 0; i < n; i++) m.setColorAt(i, _c.set(kid ? [0xffd23f, 0xff7a2f, 0x37c8f0, 0xff5fa2, 0x8bd450][i % 5] : (geo.userData.guest ? G_JACK : JACKETS)[Math.floor(r() * (geo.userData.guest ? G_JACK : JACKETS).length)])); return m;
  },
  _lifeSign(text, bg, fg, w, h, glow = 0.12) { const t = signTex(text, bg, fg, 512, Math.max(40, Math.round((512 * h) / w)), 90), m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial({ map: t, roughness: 0.6, emissive: 0xffffff, emissiveMap: t, emissiveIntensity: glow, side: THREE.DoubleSide })); m.userData.own = true; return m; },

  /* --- koncert --- */
  _buildGig() {
    const G = new THREE.Group(), pl = this.plaza, Y = (x, z) => coreSmooth(this.d.core, x, z), rng = mulberry32(515), yaw = PLZ.rot + Math.PI, at = (lx, lz, y = 0) => { const [x, z] = plzAt(lx, lz); return [x, Y(x, z) + y, z]; };
    const base = at(0, 33)[1];
    // zasedba: pevka, kitarist, basist, bobnar
    const guitar = (c) => [P(Box(0.42, 0.34, 0.1), c, 0.02, 1.0, 0.27, 0, 0, 0.35), P(Box(0.86, 0.07, 0.05), 0x3a2618, 0.56, 1.2, 0.27, 0, 0, 0.35), P(Box(0.16, 0.1, 0.06), 0x15171c, 1.02, 1.37, 0.27, 0, 0, 0.35)];
    const mic = [P(Cyl(0.02, 0.02, 1.5, 6), 0x9aa0a8, 0, 0.75, 0.42), P(Cyl(0.22, 0.22, 0.04, 10), 0x22252a, 0, 0.02, 0.42), P(Sph(0.06, 8, 6), 0x22252a, 0, 1.52, 0.4)];
    const drums = [P(Cyl(0.42, 0.42, 0.45, 16), 0xb3202a, 0, 0.45, 0.85, Math.PI / 2, 0, 0), P(Cyl(0.41, 0.41, 0.46, 16), 0xf4f4f4, 0, 0.45, 0.86, Math.PI / 2, 0, 0, 0.92, 1, 0.92), P(Cyl(0.24, 0.24, 0.22, 12), 0xb3202a, -0.42, 0.95, 0.6), P(Cyl(0.24, 0.24, 0.22, 12), 0xb3202a, 0.42, 0.95, 0.6), P(Cyl(0.32, 0.3, 0.02, 14), 0xe2b63a, -0.85, 1.3, 0.55, 0.2, 0, 0.1), P(Cyl(0.32, 0.3, 0.02, 14), 0xe2b63a, 0.85, 1.35, 0.55, 0.2, 0, -0.1), P(Cyl(0.02, 0.02, 1.3, 5), 0x9aa0a8, -0.85, 0.65, 0.55), P(Cyl(0.02, 0.02, 1.35, 5), 0x9aa0a8, 0.85, 0.67, 0.55)];
    const men = [[-0.3, 30.6, 0xd81f5c, mic], [-3, 31.4, 0x1c1f26, guitar(0xe07a1f)], [2.9, 31.4, 0x27476b, guitar(0x1f8fd0)], [0, 34, 0x2b2b2b, drums]].map(([lx, lz, col, gear], i) => {
      const g = new THREE.Group(), body = guestGeo(), c = body.attributes.color; _c.set(col); for (let k = 0; k < c.count; k++) if (c.getX(k) > 0.98 && c.getY(k) > 0.98) c.setXYZ(k, _c.r, _c.g, _c.b);
      for (const geo of [body, headGeo(), mergeGeos(gear)]) g.add(new THREE.Mesh(geo, this.mats.vc)); const [x, , z] = at(lx, lz); g.position.set(x, base + 1.1, z); g.rotation.y = yaw; g.scale.setScalar(1.12); G.add(g); return { g, y: base + 1.1, i };
    });
    const title = this._lifeSign("V ŽIVO · NJAMICE BAND", "#12071f", "#ffd45c", 10.6, 1.25, 0.9); { const [x, , z] = at(0, 29.75); title.position.set(x, base + 7.65, z); title.rotation.y = yaw; } G.add(title);
    // zaslon v ozadju
    const u = { uT: { value: 0 } }, scr = new THREE.Mesh(new THREE.PlaneGeometry(10.4, 4.3), new THREE.ShaderMaterial({ uniforms: u, side: THREE.DoubleSide, vertexShader: "varying vec2 v; void main(){ v = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }", fragmentShader: "varying vec2 v; uniform float uT; void main(){ vec2 p = v * vec2(26., 11.), c = fract(p) - .5; vec2 i = floor(p); float b = floor(uT * 2.133); float h = fract(sin(i.x * 12.9 + b * 3.7) * 43758.5) * 11.; float bar = step(i.y, h * (.55 + .45 * exp(-fract(uT * 2.133) * 3.))); vec3 a = .5 + .5 * cos(6.283 * (vec3(0., .33, .67) + i.x / 26. + uT * .08)); gl_FragColor = vec4(mix(vec3(.03, .01, .07), a * 1.7, bar) * smoothstep(.5, .3, length(c)), 1.); }" }));
    scr.userData.own = true; { const [x, , z] = at(0, 35.3); scr.position.set(x, base + 3.55, z); scr.rotation.y = yaw; } G.add(scr);
    // množica pod odrom in ob ograji
    const n = { 2500: 60, 7000: 130, 14000: 220, 24000: 280 }[this.q.trees] || 130, who = [];
    for (let i = 0; i < n; i++) { const wide = i > n * 0.62, lx = wide ? (rng() < 0.5 ? -1 : 1) * (12.6 + rng() * 9) : (rng() - 0.5) * 20, lz = wide ? 12 + rng() * 19 : 27.6 - Math.pow(rng(), 1.3) * 13, p = at(lx, lz); who.push({ x: p[0], y: p[1], z: p[2], a: PLZ.rot + Math.atan2(-lx, 31 - lz), ph: rng() * 6.28, h: 0.92 + rng() * 0.16, j: 0.5 + rng() * 0.5 }); }
    const a = this._lifePeople(n, guestGeo(), 91), b = this._lifePeople(n, headGeo(), 92); G.add(a, b);
    // konfeti in ognjemet
    const N = 840, pos = new Float32Array(N * 3), col = new Float32Array(N * 3), g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.BufferAttribute(pos, 3)); g.setAttribute("color", new THREE.BufferAttribute(col, 3));
    const fw = new THREE.Points(g, new THREE.PointsMaterial({ size: 2.4, map: sparkTex(), vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false })); fw.frustumCulled = false; fw.userData.own = true; fw.visible = false; G.add(fw);
    this.root.add(G); this._gig = { g: G, pl, men, who, a, b, u, title, fw, sh: Array.from({ length: 6 }, (_, i) => ({ t: -i * 0.55, x: 0, y: 0, z: 0 })), at, base };
  },

  /* --- pokal --- */
  _buildCup(c) {
    const p = this.pistes.get(c.id), G = new THREE.Group(), gy = this.gy, parts = [], L = p.length, along0 = Math.min(34, L * 0.15);
    const at = (s, off) => { let lo = 0, hi = p.cum.length - 1; s = clamp(s, 0, L); while (hi - lo > 1) { const m = (lo + hi) >> 1; if (p.cum[m] < s) lo = m; else hi = m; } const a = p.points[lo], b = p.points[hi], t = (s - p.cum[lo]) / (p.cum[hi] - p.cum[lo] || 1), i0 = p.points[Math.max(0, lo - 2)], i1 = p.points[Math.min(p.points.length - 1, hi + 2)]; let tx = i1.x - i0.x, tz = i1.z - i0.z; const l = Math.hypot(tx, tz) || 1; tx /= l; tz /= l; return { x: lerp(a.x, b.x, t) - tz * off, z: lerp(a.z, b.z, t) + tx * off, tx, tz }; };
    const gates = new THREE.Group(), gp = []; let side = 1; const wave = (s) => Math.cos(((s - along0) / 26) * Math.PI) * 4.6 * smoothstep(along0, along0 + 40, s);
    for (let s = along0 + 26; s < L - 30; s += 26) { side = Math.sign(wave(s)) || side; const q = at(s, wave(s) + side * 1.3), col = side > 0 ? 0xe02440 : 0x1d5cff, y = gy(q.x, q.z), yaw = Math.atan2(q.tx, q.tz); m4gate(gp, q.x, y, q.z, yaw, col); }
    gates.add(new THREE.Mesh(mergeGeos(gp), this.mats.vc)); G.add(gates);
    // startna hišica in ciljni lok
    const S = at(along0 - 6, 0), sy = Math.atan2(S.tx, S.tz), put = (list, q, yaw, dy = 0) => { const g = mergeGeos(list); g.applyMatrix4(new THREE.Matrix4().makeRotationY(yaw).setPosition(q.x, gy(q.x, q.z) + dy, q.z)); parts.push(g); };
    put([P(Box(0.2, 3, 0.2), 0xb5bdc8, -2.2, 1.5, 0), P(Box(0.2, 3, 0.2), 0xb5bdc8, 2.2, 1.5, 0), P(Box(4.9, 0.25, 3), 0xd3222e, 0, 3.1, -1), P(Box(4.8, 0.15, 2.9), 0xf6f8fc, 0, 3.3, -1), P(Box(0.2, 3, 0.2), 0xb5bdc8, -2.2, 1.5, -2.2), P(Box(0.2, 3, 0.2), 0xb5bdc8, 2.2, 1.5, -2.2)], S, sy);
    const F = at(L - 14, 0), fy = Math.atan2(F.tx, F.tz), hw = Math.min(11, p.width * 0.42);
    put([P(Cyl(0.55, 0.7, 6, 14), 0xd3222e, -hw, 3, 0), P(Cyl(0.55, 0.7, 6, 14), 0xd3222e, hw, 3, 0), P(Box(hw * 2 + 1.1, 1.5, 0.9), 0xd3222e, 0, 6.3, 0)], F, fy);
    for (const r of [0, Math.PI]) { const t = this._lifeSign("CILJ · POKAL KRVAVCA", "#d3222e", "#ffffff", hw * 1.8, 1.2, 0.2); t.position.set(F.x - Math.sin(fy + r) * -0.48, gy(F.x, F.z) + 6.3, F.z + Math.cos(fy + r) * 0.48); t.rotation.y = fy + r; G.add(t); }
    // semafor z vrstnim redom
    const bc = makeCanvas(512, 384), bt = canvasTexture(bc, true, false), B = at(L - 26, p.width / 2 + 7), board = new THREE.Mesh(new THREE.PlaneGeometry(6, 4.5), new THREE.MeshStandardMaterial({ map: bt, emissive: 0xffffff, emissiveMap: bt, emissiveIntensity: 0.55, roughness: 0.6 })); board.userData.own = true;
    const by = Math.atan2(-F.tx, -F.tz) + 0.45; board.position.set(B.x, gy(B.x, B.z) + 4.4, B.z); board.rotation.y = by; G.add(board); { const back = new THREE.Mesh(board.geometry.clone(), board.material); back.position.set(B.x - Math.sin(by) * 0.4, board.position.y, B.z - Math.cos(by) * 0.4); back.rotation.y = by + Math.PI; G.add(back); } put([P(Box(6.3, 4.8, 0.3), 0x15171c, 0, 4.4, -0.2), P(Box(0.25, 5, 0.25), 0x8d949b, -2.4, 0.5, -0.2), P(Box(0.25, 5, 0.25), 0x8d949b, 2.4, 0.5, -0.2)], B, by);
    // gledalci z zastavami ob spodnjem delu
    const n = { 2500: 50, 7000: 100, 14000: 160, 24000: 200 }[this.q.trees] || 100, who = [], rng = mulberry32(c.seed + 5), flags = [];
    for (let i = 0; i < n; i++) { const s = L * (0.45 + 0.55 * Math.pow(rng(), 0.6)) - 8, sd = rng() < 0.5 ? -1 : 1, q = at(s, sd * (p.width / 2 + 2 + rng() * 4.5)); if (Math.hypot(q.x - B.x, q.z - B.z) < 5) continue; who.push({ x: q.x, y: gy(q.x, q.z), z: q.z, a: Math.atan2(q.tz * sd, -q.tx * sd) - sd * 0.5, ph: rng() * 6.28, h: 0.92 + rng() * 0.16, s }); if (i % 6 === 0) flags.push(q); }
    for (const q of flags) { const y = gy(q.x, q.z); for (const [o, col] of [[0.26, 0xf5f7fa], [0, 0x1f4fb4], [-0.26, 0xd3222e]]) parts.push(P(Box(1.4, 0.26, 0.03), col, q.x + 0.7, y + 2.95 + o, q.z));
      parts.push(P(Box(0.34, 0.42, 0.045), 0xd3222e, q.x + 0.36, y + 3.08, q.z), P(Box(0.28, 0.36, 0.06), 0x1f4fb4, q.x + 0.36, y + 3.09, q.z), P(Cyl(0.001, 0.13, 0.2, 4), 0xffffff, q.x + 0.36, y + 3.04, q.z, 0, 0, 0, 1, 1, 0.3), P(Cyl(0.001, 0.07, 0.12, 4), 0xffffff, q.x + 0.27, y + 3.0, q.z, 0, 0, 0, 1, 1, 0.52), P(Cyl(0.001, 0.07, 0.12, 4), 0xffffff, q.x + 0.45, y + 3.0, q.z, 0, 0, 0, 1, 1, 0.52)); parts.push(P(Cyl(0.025, 0.025, 2.4, 5), 0xd8d0c0, q.x, y + 2, q.z)); }
    const body = new THREE.Mesh(mergeGeos(parts), this.mats.vc); body.castShadow = true; G.add(body);
    const a = this._lifePeople(who.length, guestGeo(), c.seed), b = this._lifePeople(who.length, headGeo(), c.seed + 1), run = this._lifePeople(2, skierGeometry(), c.seed + 2); run.setColorAt(0, _c.set(0xe02440)); run.setColorAt(1, _c.set(0x1d5cff)); G.add(a, b, run);
    this.root.add(G); this._cup = { g: G, p, seed: c.seed, c, at, wave, along0, gates, who, a, b, run, bc, bt, L, n: 0, t: -2, done: [], you: null }; this._cupBoard();
  },
  _cupBoard() {
    const C = this._cup; if (!C) return; const g = C.bc.getContext("2d"), f = (s) => s.toFixed(2).replace(".", ",");
    g.fillStyle = "#0c1018"; g.fillRect(0, 0, 512, 384); g.fillStyle = "#d3222e"; g.fillRect(0, 0, 512, 58); g.fillStyle = "#fff"; g.textBaseline = "middle"; g.textAlign = "left"; g.font = '700 38px "Barlow Condensed", sans-serif'; g.fillText("POKAL KRVAVCA", 18, 31);
    const rows = [...C.done]; if (C.you) rows.push({ n: C.youName || "TI", t: C.you, me: 1 }); rows.sort((x, y) => x.t - y.t);
    rows.slice(0, 6).forEach((r, i) => { const y = 92 + i * 50; g.fillStyle = r.me ? "#ffd45c" : i ? "#d6dde8" : "#ffffff"; g.textAlign = "left"; g.fillText(`${i + 1}.  ${r.n}`, 18, y); g.textAlign = "right"; g.fillText(f(r.t), 494, y); }); C.bt.needsUpdate = true;
  },

  /* --- smučarska šola --- */
  _buildSchool(p) {
    const G = new THREE.Group(), gy = this.gy, parts = [], L = this.d.lifts.find((q) => q.name === "Luža"); if (!L) return;
    let dx = L.top.x - L.bottom.x, dz = L.top.z - L.bottom.z; const l = Math.hypot(dx, dz); dx /= l; dz /= l;
    // tekoči trak: 78 m vzporedno z vlečnico, na strani, kjer ni proge
    const off = (s) => { let m = 0; for (let k = 20; k < 98; k += 6) { const x = L.bottom.x + dx * k - dz * s, z = L.bottom.z + dz * k + dx * s; for (const o of this.houseObs || []) if (Math.hypot(o.x - x, o.z - z) < o.r + 3) m += 9; for (const q of p.points) if (Math.hypot(q.x - x, q.z - z) < p.width / 2 + 2) { m += 2; break; } const R = this.d.map.trees || []; for (let q = 0; q < R.length; q += 3) if (Math.abs(R[q] - x) < 2.4 && Math.abs(R[q + 1] - z) < 2.4) m += 1.5; } return m; };
    const sd = [8, -8, 11, -11, 15, -15, 19, -19, 24, -24, 30, -30, 38, -38].map((s) => [off(s) + Math.abs(s) * 0.05, s]).sort((a, b) => a[0] - b[0])[0][1], pt = (k) => { const x = L.bottom.x + dx * k - dz * sd, z = L.bottom.z + dz * k + dx * sd; return { x, y: gy(x, z), z }; }, yaw = Math.atan2(dx, dz), belt = [];
    for (let k = 20; k < 98; k += 3) { const a = pt(k), b = pt(k + 3), pit = -Math.atan2(b.y - a.y, 3), y = (a.y + b.y) / 2; const g = mergeGeos([P(Box(0.95, 0.12, 3.12), 0x22262c, 0, 0.2, 0), P(Box(0.4, 0.26, 3.12), 0xf28a1e, 0.68, 0.16, 0), P(Box(0.4, 0.26, 3.12), 0x2f7fd6, -0.68, 0.16, 0)]); g.applyMatrix4(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(pit, yaw, 0, "YXZ")).setPosition((a.x + b.x) / 2, y, (a.z + b.z) / 2)); parts.push(g); belt.push(a); }
    const A = pt(18), sg = this._lifeSign("SMUČARSKA ŠOLA", "#f28a1e", "#ffffff", 4.4, 0.85, 0.15); sg.position.set(A.x, A.y + 3.1, A.z); sg.rotation.y = yaw + Math.PI; G.add(sg);
    for (const s of [-1, 1]) parts.push(P(Cyl(0.12, 0.12, 4.4, 10), s > 0 ? 0xf28a1e : 0x2f7fd6, A.x - dz * s * 2.1, A.y + 1.5, A.z + dx * s * 2.1));
    // stožci, tuneli in snežak na učnem poligonu
    for (let i = 0; i < 12; i++) { const q = pt(24 + i * 5.6), o = sd > 0 ? 4 : -4, x = q.x - dz * (o + (i % 2) * o * 0.35), z = q.z + dx * (o + (i % 2) * o * 0.35); parts.push(P(Cone(0.2, 0.55, 8), [0xf2552c, 0xffd23f, 0x37a8f0][i % 3], x, gy(x, z) + 0.27, z)); }
    { const q = pt(30), o = sd > 0 ? 7.5 : -7.5, x = q.x - dz * o, z = q.z + dx * o, y = gy(x, z); parts.push(P(Sph(0.95, 14, 10), 0xf6f9fd, x, y + 0.75, z), P(Sph(0.68, 14, 10), 0xf6f9fd, x, y + 2, z), P(Sph(0.46, 12, 9), 0xf6f9fd, x, y + 2.95, z), P(Cone(0.08, 0.5, 7), 0xf28a1e, x - dx * 0.6, y + 2.95, z - dz * 0.6, Math.PI / 2, yaw + Math.PI, 0), P(Cyl(0.3, 0.3, 0.5, 12), 0x1c1f24, x, y + 3.55, z), P(Cyl(0.5, 0.5, 0.06, 12), 0x1c1f24, x, y + 3.32, z), P(Cyl(0.5, 0.5, 0.2, 12), 0xd3222e, x, y + 2.55, z)); (this.houseObs || (this.houseObs = [])).push({ x, z, r: 1 }); }
    const body = new THREE.Mesh(mergeGeos(parts), this.mats.vc); body.castShadow = true; body.receiveShadow = true; G.add(body);
    const kids = this._lifePeople(20, skierGeometry(), 303, true); kids.setColorAt(0, _c.set(0xd3222e)); kids.setColorAt(10, _c.set(0xd3222e)); G.add(kids);
    this.root.add(G); this._school = { g: G, p, kids, pt, yaw };
  },

  /** Tunel na Plaži: proga gre pod cesto; pozimi je mostiček zasut in je videti kot pravi snežni predor */
  _buildTunnel() {
    const T = this.d.tunnel; if (!T) return; const G = new THREE.Group(), L = T.half, W = 6.1, H = 5.3, gy = this.gy; G.position.set(T.x, T.y, T.z); G.rotation.order = "YXZ"; G.rotation.y = Math.atan2(T.tx, T.tz); G.rotation.x = Math.atan(T.slope);
    const arc = (w, h, n = 26) => Array.from({ length: n + 1 }, (_, i) => { const a = Math.PI * (1 - i / n), c = Math.cos(a), s = Math.sin(a); return [Math.sign(c) * Math.pow(Math.abs(c), 0.72) * w, Math.pow(s, 0.62) * h]; });
    // zasneženo telo mostu z odprtino
    const sh = new THREE.Shape(); sh.moveTo(-12.5, -2.5); for (let i = 0; i <= 28; i++) { const x = -12.5 + (25 * i) / 28; sh.lineTo(x, 7.4 - 4.6 * Math.pow(Math.abs(x) / 12.5, 3.2)); } sh.lineTo(12.5, -2.5); sh.lineTo(W, -2.5); [...arc(W, H)].reverse().forEach((p) => sh.lineTo(...p)); sh.lineTo(-W, -2.5); sh.closePath();
    const eg = new THREE.ExtrudeGeometry(sh, { depth: L * 2, steps: 8, bevelEnabled: true, bevelSize: 0.5, bevelThickness: 0.8, bevelSegments: 5, bevelOffset: -0.5 }); eg.translate(0, 0, -L);
    { const p = eg.attributes.position, c = new Float32Array(p.count * 3); for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), end = Math.abs(z) > L - 0.8, w = (Math.sin(x * 1.7 + y * 2.3) + Math.sin(x * 0.7 - y * 1.1 + z)) * 0.11; void end; void w; const deep = Math.abs(x) < W + 0.05 && y < H + 0.05 ? 0.86 : 1; c.set([0.93 * deep, 0.955 * deep, 0.99], i * 3); } eg.setAttribute("color", new THREE.BufferAttribute(c, 3)); eg.computeVertexNormals(); }
    const snow = new THREE.Mesh(eg, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.92 })); snow.castShadow = snow.receiveShadow = true; G.add(snow);
    // betonski obok na obeh koncih, lesena obloga in luči pod stropom
    const parts = [], ring = (z, w, h, t, d, hex) => { const a = arc(w + t, h + t, 22), b = arc(w, h, 22), s = new THREE.Shape(); s.moveTo(-w - t, -2); a.forEach((p) => s.lineTo(...p)); s.lineTo(w + t, -2); s.lineTo(w, -2); [...b].reverse().forEach((p) => s.lineTo(...p)); s.lineTo(-w, -2); s.closePath(); const g = new THREE.ExtrudeGeometry(s, { depth: d, bevelEnabled: false }); g.translate(0, 0, z - d / 2); parts.push(P(g, hex)); };
    for (const e of [-1, 1]) { ring(e * (L + 0.6), W - 0.28, H - 0.22, 0.62, 0.7, 0x9aa0a6); ring(e * (L + 0.98), W - 0.2, H - 0.16, 0.2, 0.12, 0xe8b521); for (const x of [-1, 1]) for (let k = 0; k < 4; k++) parts.push(P(Box(0.34, 0.62, 0.42), k % 2 ? 0xffffff : 0xd3222e, x * (W - 0.2), 0.3 + k * 0.62, e * (L + 1.04))); }
    for (let z = -L + 2; z < L - 1; z += 2.6) ring(z, W - 0.14, H - 0.12, 0.2, 0.22, 0x7a5636);
    const body = new THREE.Mesh(mergeGeos(parts), this.mats.vc); body.castShadow = body.receiveShadow = true; G.add(body);
    const lamps = []; for (let z = -L + 1.6; z <= L - 1.6; z += 2.8) for (const x of [-1.9, 1.9]) lamps.push(P(Box(0.26, 0.1, 1.5), 0xffffff, x, H - 0.42, z)); const lm = new THREE.Mesh(mergeGeos(lamps), new THREE.MeshBasicMaterial({ color: 0xffe2ad })); G.add(lm);
    const sign = this._lifeSign("TUNEL PLAŽA", "#14283f", "#ffe6b0", 4.6, 0.78, 0.35); sign.position.set(0, H + 0.98, -L - 0.98); sign.rotation.y = Math.PI; G.add(sign);
    this.root.add(G);
    // cesta čez most: splužen pas, snežna robova, ograja in avto
    const R = [], N = 26, half = 2.3, at = (u, a) => { const x = T.x + T.nx * u + T.tx * a, z = T.z + T.nz * u + T.tz * a; return [x, z]; }, Y = (u) => { let y = T.y + 7.45; for (const a of [-half - 0.6, 0, half + 0.6]) y = Math.max(y, gy(...at(u, a)) + 0.12); return y; }, ys = Array.from({ length: 2 * N + 1 }, (_, i) => Y(i - N)); for (let k = 0; k < 6; k++) for (let i = 1; i < 2 * N; i++) ys[i] = Math.max(ys[i], (ys[i - 1] + ys[i + 1]) / 2 - 0.02);
    const v = [], c = [], ix = [], rows = [[-half - 1.1, -0.9, 0.97], [-half - 0.55, 0.42, 0.97], [-half, 0.02, 0.8], [-1, 0.03, 0.66], [0, 0.05, 0.78], [1, 0.03, 0.66], [half, 0.02, 0.8], [half + 0.55, 0.42, 0.97], [half + 1.1, -0.9, 0.97]]; for (let i = 0; i <= 2 * N; i++) for (const [a, h, g] of rows) { const [x, z] = at(i - N, a); v.push(x, ys[i] + h, z); c.push(g * 0.97, g * 0.985, g); } const m = rows.length; for (let i = 0; i < 2 * N; i++) for (let j = 0; j < m - 1; j++) { const q = i * m + j; ix.push(q, q + 1, q + m, q + 1, q + m + 1, q + m); }
    const rg = new THREE.BufferGeometry(); rg.setAttribute("position", new THREE.Float32BufferAttribute(v, 3)); rg.setAttribute("color", new THREE.Float32BufferAttribute(c, 3)); rg.setIndex(ix); rg.computeVertexNormals(); const rm = new THREE.Mesh(rg, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9, side: THREE.DoubleSide })); rm.receiveShadow = true; this.root.add(rm);
    const ry = Math.atan2(T.nx, T.nz), put = (g, hex, u, a, h) => { const [x, z] = at(u, a); const q = P(g, hex); q.rotateY(ry); q.translate(x, ys[Math.round(u + N)] + h, z); R.push(q); }; for (const e of [-1, 1]) { for (let u = -12; u <= 12; u += 2) put(Box(0.12, 1.15, 0.12), 0x5c4030, u, e * (half + 0.62), 0.55); for (let u = -11; u <= 11; u += 2) for (const h of [0.62, 1.05]) put(Box(0.07, 0.13, 2.04), 0x7c5636, u, e * (half + 0.62), h); }
    const rail = new THREE.Mesh(mergeGeos(R), this.mats.vc); rail.castShadow = true; this.root.add(rail);
    { const g = carGeometry(), cm = new THREE.Mesh(g, this.mats.vc), [x, z] = at(-4.5, 0.1); cm.position.set(x, ys[N - 5] + 0.05, z); cm.rotation.y = ry; cm.castShadow = true; this.root.add(cm); }
    this.tunnel = { ...T, deck: T.y + 7.45, mats: [snow.material, this.mats.vc] };
  },

  /** Ciljni prostor pred Plažo: stopničke, pokali, ograja s pasico in navijači */
  finishStage(o) {
    const old = this.stage; if (old) { this.root.remove(old.g); old.g.traverse((m) => { if (m.geometry) m.geometry.dispose(); if (m.userData.own && m.material) { if (m.material.map) m.material.map.dispose(); m.material.dispose(); } }); this.stage = null; } if (!o) return;
    const G = new THREE.Group(), gy = this.gy, c = Math.cos(o.yaw), s = Math.sin(o.yaw), at = (x, z) => [o.x + x * c + z * s, o.z - x * s + z * c]; let y0 = -1e9; for (const [a, b] of [[0, 0], [-3, 0], [3, 0], [0, 2], [0, -2], [5, 1]]) y0 = Math.max(y0, gy(...at(a, b)));
    G.position.set(o.x, y0, o.z); G.rotation.y = o.yaw; const parts = [P(Box(9.4, 1.6, 5.4), 0xeef3f9, 0, -0.77, 0.2), P(Box(7.4, 0.05, 4.6), 0xb71c2b, 0, 0.05, 0.5)], H = [0.95, 0.66, 0.44], X = [0, -2.02, 2.02], steps = [];
    X.forEach((x, i) => { parts.push(P(Box(1.96, H[i], 1.5), 0xf7f9fc, x, H[i] / 2 + 0.03, 0), P(Box(2.0, 0.07, 1.56), [0xe8b521, 0xb9c3cf, 0xb8743a][i], x, H[i] + 0.05, 0)); const nt = signTex(String(i + 1), "#14283f", "#ffffff", 256, 256, 230), ns = Math.min(0.66, H[i] * 0.86), n = new THREE.Mesh(new THREE.PlaneGeometry(ns, ns), new THREE.MeshStandardMaterial({ map: nt, roughness: 0.6, emissive: 0xffffff, emissiveMap: nt, emissiveIntensity: 0.25 })); n.userData.own = true; n.position.set(x, H[i] / 2 + 0.04, 0.785); G.add(n); const [px, pz] = at(x, 0.05); steps.push({ x: px, y: y0 + H[i] + 0.085, z: pz }); });
    for (const x of [-3.5, 3.5]) parts.push(P(Cyl(0.07, 0.07, 4.2, 10), 0xc9d2dc, x, 2.1, -1.7)); parts.push(P(Box(7.1, 2.5, 0.12), 0x14283f, 0, 2.85, -1.72));
    const t1 = this._lifeSign(o.title, "#d3222e", "#ffffff", 6.8, 1.25, 0.25), t2 = this._lifeSign(o.sub || "SkiZvon   RAXDEV   SkiZvon", "#ffffff", "#14283f", 6.8, 0.8, 0.25); t1.position.set(0, 3.35, -1.64); t2.position.set(0, 2.2, -1.64); G.add(t1, t2);
    // pokal ob vsakem mestu
    const cup = new THREE.LatheGeometry([[0, 0], [0.13, 0], [0.13, 0.05], [0.045, 0.09], [0.035, 0.2], [0.07, 0.24], [0.16, 0.36], [0.19, 0.52], [0.2, 0.62], [0.18, 0.62], [0.15, 0.42], [0, 0.32]].map((p) => new THREE.Vector2(...p)), 28), ear = new THREE.TorusGeometry(0.1, 0.016, 8, 18);
    [[0.62, 1.2, 0xffc42e, 0], [-1.42, 1.0, 0xd9e0e8, 1], [2.64, 0.9, 0xc9803f, 2]].forEach(([x, k, col, hi]) => { const m = new THREE.MeshStandardMaterial({ color: col, metalness: 0.86, roughness: 0.24, emissive: col, emissiveIntensity: 0.1 }), b = new THREE.Mesh(cup.clone(), m); b.userData.own = true; b.position.set(x, H[hi] + 0.085, 0.36); b.scale.setScalar(k); b.castShadow = true; for (const e of [-1, 1]) { const h = new THREE.Mesh(ear.clone(), m); h.position.set(e * 0.22, 0.47, 0); b.add(h); } G.add(b); }); cup.dispose(); ear.dispose();
    const body = new THREE.Mesh(mergeGeos(parts), this.mats.vc); body.castShadow = body.receiveShadow = true; G.add(body); this.root.add(G);
    // ograja s pasicami in navijači ob izteku
    const bad = [[...plzAt(...CLINIC.pad), 9], [...plzAt(...CLINIC.hut), 7], [-430, -995, 8.5], ...((this.d.map && this.d.map.buildings) || []).map((b) => [b.x, b.z, Math.hypot(b.w, b.l) / 2 + 1])], rng = mulberry32(77), who = [], fp = [], lines = this.d.lifts.filter((l) => l.type === "tbar" && l.bottom && l.top), ok = (x, z) => !bad.some((b) => Math.hypot(b[0] - x, b[1] - z) < b[2]) && !lines.some(({ bottom: a, top: b }) => { const ex = b.x - a.x, ez = b.z - a.z, u = clamp(((x - a.x) * ex + (z - a.z) * ez) / (ex * ex + ez * ez), 0, 1); return Math.hypot(x - a.x - ex * u, z - a.z - ez * u) < 3.5; });
    for (const e of [-1, 1]) for (let z = 1; z < 30; z += 3) { const [x0, z0] = at(e * 9.5, z); if (!ok(x0, z0)) continue; const h = gy(x0, z0) - y0; fp.push(P(Box(0.08, 0.95, 2.9), (z / 3 | 0) % 2 ? 0xd3222e : 0xf5f7fa, e * 9.5, h + 0.5, z)); for (let k = 0; k < 4; k++) { const lx = e * (10.3 + (k >> 1) * 1.0 + rng() * 0.4), lz = z - 1.1 + (k % 2) * 1.4 + rng() * 0.5, [x, w] = at(lx, lz); if (ok(x, w)) who.push({ x, y: gy(x, w), z: w, a: o.yaw + Math.atan2(-lx, 8 - lz), ph: rng() * 6.28, h: 0.92 + rng() * 0.16, j: 0.5 + rng() * 0.5 }); } }
    // navijači ob progi mimo Plaže
    if (o.fans) for (let i = 1; i < o.fans.length - 1; i += 1) { const q = o.fans[i], b = o.fans[i + 1], l = Math.hypot(b.x - q.x, b.z - q.z) || 1, nx = (b.z - q.z) / l, nz = -(b.x - q.x) / l; for (const e of [-1, 1]) for (let k = 0; k < 2; k++) { const r = e * (20.6 + rng() * 2.2), t = (rng() - 0.5) * 6, x = q.x + nx * r + nz * -t, z = q.z + nz * r + nx * t; if (ok(x, z) && !(this.tunnel && Math.hypot(this.tunnel.x - x, this.tunnel.z - z) < 34)) who.push({ x, y: gy(x, z), z, a: Math.atan2(-nx * e, -nz * e), ph: rng() * 6.28, h: 0.92 + rng() * 0.16, j: 0.5 + rng() * 0.5 }); } }
    if (o.fans && this.tunnel) { const T = this.tunnel; for (let k = 0; k < 9; k++) { const u = -1.5 + k * 1.35 + rng() * 0.5, x = T.x + T.nx * u - T.tx * 2.35, z = T.z + T.nz * u - T.tz * 2.35; who.push({ x, y: T.deck + 0.12, z, a: Math.atan2(-T.tx, -T.tz), ph: rng() * 6.28, h: 0.94 + rng() * 0.14, j: 0.7 }); } }      // navijači na mostu
    if (fp.length) { const f = new THREE.Mesh(mergeGeos(fp), this.mats.vc); f.castShadow = true; G.add(f); }
    this.stage = { g: G, x: o.x, y: y0, z: o.z, yaw: o.yaw, steps, who, mine: 0, pod: steps.map((q) => ({ ...q, a: o.yaw, ph: rng() * 6, h: 1, j: 0.8 })) };
  },

  _updateLife(dt) {
    { const Z = this.stage; if (Z && this.people) { const c0 = this.camera.position; { const t0 = this.time; Z.who.forEach((w, i) => Math.hypot(c0.x - w.x, c0.z - w.z) < 110 && this._crowdPut(w, i + 400, i % 3 ? PACT.wave : PACT.talk, t0 * 4 + w.ph, w.y + (i % 3 && this.skiRacing ? Math.abs(Math.sin(t0 * 6 + w.ph)) * 0.12 : 0))); if (Z.mine) Z.pod.forEach((w, i) => { if (i + 1 !== Z.mine) this._crowdPut(w, i + 480, PACT.wave, t0 * 3 + w.ph); }); } } }
    const T = this.time, cam = this.camera.position, h = this.hours || 0, S = this._school, C = this._cup, Q = this._gig;
    if (Q) {
      const beat = T * 2.133, near = Math.hypot(cam.x - PLZ.x, cam.z - PLZ.z) < 700; Q.u.uT.value = T;
      for (const m of Q.men) { const b = Math.abs(Math.sin(beat * Math.PI / (m.i === 3 ? 1 : 2) + m.i)); m.g.position.y = m.y + b * (m.i === 3 ? 0.03 : 0.1); m.g.rotation.x = b * (m.i === 3 ? 0.1 : 0.07); m.g.rotation.y = PLZ.rot + Math.PI + Math.sin(T * 0.8 + m.i * 2) * 0.35; }
      Q._t = (Q._t || 0) + dt;
      if (near && (this.people || Q._t > (this.skiFocus ? 0.03 : 0.045))) { Q._t = 0; Q.who.forEach((w, i) => { if (this._crowdPut(w, i, PACT.dance, beat * Math.PI / 2 + w.ph * 0.2)) { Q.a.setMatrixAt(i, _zero); Q.b.setMatrixAt(i, _zero); return; } const j = Math.abs(Math.sin(beat * Math.PI / 2 + (i % 4 ? 0 : 0.6))) * 0.3 * w.j; _q.setFromEuler(_e.set(0, w.a + Math.sin(T * 0.6 + w.ph) * 0.25, Math.sin(beat * Math.PI / 2 + w.ph) * 0.1, "YXZ")); _m4.compose(_v1.set(w.x, w.y + j, w.z), _q, _sc.setScalar(this.skiFocus && Math.hypot(w.x - cam.x, w.z - cam.z) < 3.5 ? 0.0001 : w.h)); Q.a.setMatrixAt(i, _m4); Q.b.setMatrixAt(i, _m4); }); Q.a.instanceMatrix.needsUpdate = Q.b.instanceMatrix.needsUpdate = true; }
      Q.a.visible = Q.b.visible = near;
      if (this.plaza && this.plaza.beams) this.plaza.beams.forEach((b, i) => { b.visible = true; b.material.opacity = 0.05 + (this.night || 0) * 0.13 + Math.pow(1 - (beat % 1), 3) * 0.05; b.rotation.z = Math.sin(T * 1.9 + i * 1.7) * 0.7; });
      const fire = h > 19.2 && (this.night || 0) > 0.5; Q.fw.visible = fire;
      if (fire) { const P0 = Q.fw.geometry.attributes.position.array, C0 = Q.fw.geometry.attributes.color.array, per = 140; Q.sh.forEach((s, k) => { s.t += dt; if (s.t > 2.6 || s.x === 0) { if (s.t > 2.6) s.t = 0; const p = Q.at((Math.random() - 0.5) * 70, 62 + Math.random() * 40); s.x = p[0]; s.y = Q.base + 48 + Math.random() * 28; s.z = p[2]; s.c = new THREE.Color().setHSL(Math.random(), 0.9, 0.6); s.R = 15 + Math.random() * 11; } const t = Math.max(0, s.t), r = s.R * (1 - Math.exp(-t * 2.4)), fade = s.t < 0 ? 0 : Math.max(0, 1 - t / 2.4); for (let i = 0; i < per; i++) { const o = (k * per + i) * 3, y = 1 - 2 * (i + 0.5) / per, q = Math.sqrt(1 - y * y), a = i * 2.39996; P0[o] = s.x + Math.cos(a) * q * r; P0[o + 1] = s.y + y * r - t * t * 2.6; P0[o + 2] = s.z + Math.sin(a) * q * r; const w = fade * fade * (1.2 + Math.sin(T * 30 + i) * 0.4); C0[o] = s.c.r * w; C0[o + 1] = s.c.g * w; C0[o + 2] = s.c.b * w; } }); Q.fw.geometry.attributes.position.needsUpdate = Q.fw.geometry.attributes.color.needsUpdate = true; }
    }
    if (C) {
      C.gates.visible = !this.skiRacing; const near = Math.hypot(cam.x - C.p.points[0].x, cam.z - C.p.points[0].z) < 1500; C.t += dt; let cheer = 0;
      for (let k = 0; k < 2; k++) {
        const f = C.c.field[C.n + k], gap = 9, t = C.t - k * gap, tot = f ? f.k * (C.c.ref || 24) : 1;
        if (!f || t < 0 || this.skiRacing) { C.run.setMatrixAt(k, _zero); continue; }
        const u = clamp(t / tot, 0, 1), s = C.along0 + (C.L - 14 - C.along0) * (u * 0.82 + 0.18 * u * u) + Math.max(0, t - tot) * 7, q = C.at(Math.min(s, C.L - 1), C.wave(s) * (1 - smoothstep(C.L - 50, C.L - 14, s))), d = (C.wave(s + 1) - C.wave(s - 1)) / 2, y = this.gy(q.x, q.z);
        _q.setFromEuler(_e.set(0.28, Math.atan2(q.tx, q.tz) - Math.atan(d) * 0.95, clamp(-C.wave(s) * 0.12, -0.62, 0.62), "YXZ")); _m4.compose(_v1.set(q.x, y + 0.05, q.z), _q, _sc.setScalar(1.08)); C.run.setMatrixAt(k, this._nearPut(1, _m4, _c.set(k ? 0x1d5cff : 0xe02440), k, T * 3) ? _zero : _m4); cheer = Math.max(cheer, smoothstep(0.35, 0.9, u));
        if (near && this.spray && Math.random() < 0.5) this.spray.emit(q.x, y + 0.2, q.z, (Math.random() - 0.5) * 3, 1.5, (Math.random() - 0.5) * 3, 0.8, 0.4, 0.9, 0.7, 3);
      }
      const f0 = C.c.field[C.n]; if (f0 && C.t > f0.k * (C.c.ref || 24) + 1.5) { C.done.push({ n: f0.n, t: f0.k * (C.c.ref || 24) }); C.n++; C.t -= 9; this._cupBoard(); }
      C.run.instanceMatrix.needsUpdate = true; C._t = (C._t || 0) + dt;
      if (near && (this.people || C._t > 0.05)) { C._t = 0; C.who.forEach((w, i) => { const j = Math.abs(Math.sin(T * 7 + w.ph)) * 0.22 * (0.15 + cheer); if (this._crowdPut(w, i, cheer > 0.3 && i % 3 ? PACT.wave : PACT.idle, T * 4 + w.ph, w.y + (cheer > 0.3 ? j : 0))) { C.a.setMatrixAt(i, _zero); C.b.setMatrixAt(i, _zero); return; } _q.setFromEuler(_e.set(0, w.a + Math.sin(T * 0.5 + w.ph) * 0.2, 0, "YXZ")); _m4.compose(_v1.set(w.x, w.y + j, w.z), _q, _sc.setScalar(w.h)); C.a.setMatrixAt(i, _m4); C.b.setMatrixAt(i, _m4); }); C.a.instanceMatrix.needsUpdate = C.b.instanceMatrix.needsUpdate = true; }
    }
    if (S) {
      const on = h > 9.2 && h < 15.6 && this.open !== false && Math.hypot(cam.x - S.p.points[0].x, cam.z - S.p.points[0].z) < 1500; S.kids.visible = on; if (!on) return;
      const p = S.p, R = p.length + 40;
      for (let i = 0; i < 14; i++) {   // dve skupini: učitelj in šest otrok v kači
        const g = i < 7 ? 0 : 1, k = i % 7, idx = g * 10 + k, s = ((T * 3 + g * R * 0.5) % R) - k * 3.1, tot = p.length - 6;
        if (s < 1 || s > tot) { S.kids.setMatrixAt(idx, _zero); continue; }
        let lo = 0, hi = p.cum.length - 1; while (hi - lo > 1) { const m = (lo + hi) >> 1; if (p.cum[m] < s) lo = m; else hi = m; }
        const a = p.points[lo], b = p.points[hi], t = (s - p.cum[lo]) / (p.cum[hi] - p.cum[lo] || 1), l = Math.hypot(b.x - a.x, b.z - a.z) || 1, tx = (b.x - a.x) / l, tz = (b.z - a.z) / l, w = Math.sin(s * 0.2) * p.width * 0.26, dw = Math.cos(s * 0.2) * 0.2 * p.width * 0.26, x = lerp(a.x, b.x, t) - tz * w, z = lerp(a.z, b.z, t) + tx * w;
        _q.setFromEuler(_e.set(0.1, Math.atan2(tx, tz) - Math.atan(dw), Math.sin(s * 0.2) * 0.12, "YXZ")); _m4.compose(_v1.set(x, this.gy(x, z) + 0.04, z), _q, _sc.setScalar(k ? 0.64 : 1)); S.kids.setMatrixAt(idx, _m4);
      }
      for (let i = 0; i < 6; i++) { const k = 20 + ((T * 0.8 + i * 13) % 77), q = S.pt(k); _q.setFromEuler(_e.set(-0.05, S.yaw, 0, "YXZ")); _m4.compose(_v1.set(q.x, q.y + 0.27, q.z), _q, _sc.setScalar(0.62)); S.kids.setMatrixAt(i < 3 ? 7 + i : 14 + i, _m4); }
      S.kids.instanceMatrix.needsUpdate = true;
    }
  }
});
function sparkTex() { const c = makeCanvas(64, 64), g = c.getContext("2d"), r = g.createRadialGradient(32, 32, 0, 32, 32, 32); r.addColorStop(0, "rgba(255,255,255,1)"); r.addColorStop(0.22, "rgba(255,255,255,.85)"); r.addColorStop(0.5, "rgba(255,255,255,.18)"); r.addColorStop(1, "rgba(255,255,255,0)"); g.fillStyle = r; g.fillRect(0, 0, 64, 64); return canvasTexture(c, true, false); }
function m4gate(out, x, y, z, yaw, col) { const g = mergeGeos([P(Cyl(0.03, 0.03, 1.9, 6), col, -0.4, 0.85, 0), P(Cyl(0.03, 0.03, 1.9, 6), col, 0.4, 0.85, 0), P(Box(0.78, 0.5, 0.03), col, 0, 1.4, 0)]); g.applyMatrix4(new THREE.Matrix4().makeRotationY(yaw).setPosition(x, y, z)); out.push(g); }
