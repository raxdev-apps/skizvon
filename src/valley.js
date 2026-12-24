/* ================================================================
   DOLINA: cesta od spodnje postaje, vas, kozolci in prave zimske ceste
   ================================================================ */
/** Zimska cesta: asfalt v kolesnicah, zbit sneg na sredini in robovih, snežna nasipa ob straneh */
function roadMaterial() {
  const m = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.8, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 });
  m.onBeforeCompile = (sh) => {
    sh.vertexShader = "attribute vec3 aR; varying vec3 vR; varying vec3 vPw;\n" + sh.vertexShader.replace("#include <begin_vertex>", "#include <begin_vertex>\n vR = aR; vPw = position;");
    sh.fragmentShader = `varying vec3 vR; varying vec3 vPw; float rWet = 0.0;
      float rh(vec2 p){ vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); } float rn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f); return mix(mix(rh(i), rh(i+vec2(1,0)), f.x), mix(rh(i+vec2(0,1)), rh(i+vec2(1,1)), f.x), f.y); }
      ` + sh.fragmentShader.replace("#include <color_fragment>", `
      { float a = abs(vR.x), h = vR.z, fw = fwidth(vR.x), n = rn(vPw.xz * vec2(1.1)) * .6 + rn(vPw.xz * 5.3) * .4, l = rn(vec2(vR.y * .07, 3.)), lane = abs(a - h * .5), tr = min(abs(lane - .72), 9.), gr = mix(rh(floor(vPw.xz * 28.)), .5, smoothstep(.02, .2, fw));
        float bare = smoothstep(.62, .2, tr + (n - .5) * .5) * step(a, h) * smoothstep(0., .6, h - a + (n - .5) * .7), full = smoothstep(.45, .62, l) * smoothstep(.5, 1.1, h - a + (n - .5)); bare = max(bare, full * (h > 2.6 ? 1. : .35)); bare *= h > 2. ? 1. : .55;
        vec3 as = vec3(.055, .058, .064) * (.9 + .2 * gr), sn = mix(vec3(.80, .85, .92), vec3(.60, .60, .59), smoothstep(h + .5, h - .3, a) * (.35 + .5 * n)); sn = mix(sn, vec3(.47, .45, .42), smoothstep(.55, .0, abs(a - h - .15)) * .45 * n);
        float ln = h > 2.6 ? smoothstep(.09, .06, a) * step(.5, fract(vR.y / 9.)) : 0.; as = mix(as, vec3(.62), ln * .8 * smoothstep(.3, .6, n)); diffuseColor.rgb = mix(sn, as, bare); rWet = bare * smoothstep(.45, .7, rn(vPw.xz * .5)); }`)
      .replace("#include <roughnessmap_fragment>", "float roughnessFactor = mix(0.88, 0.3, rWet);")
      .replace("#include <emissivemap_fragment>", "#include <emissivemap_fragment>\n totalEmissiveRadiance += diffuseColor.rgb * hemisphereLights[0].skyColor * 0.22;");
  }; m.customProgramCacheKey = () => "road-1"; return m;
}

Object.assign(World3D.prototype, {
  /** Med smučanjem skrij podrobnosti, ki so od tu manjše od pike */
  _farHide(m, lim) { const b = m.boundingSphere || (m.geometry.boundingSphere || (m.geometry.computeBoundingSphere(), m.geometry.boundingSphere)); (this._hideL || (this._hideL = [])).push({ m, x: b.center.x, z: b.center.z, r: b.radius, lim }); },
  /** Med vožnjo se predmeti, manjši od nekaj pik, ne rišejo: vsak je svoj ukaz grafični kartici */
  _tinyTick(on, c) {
    if (!on) { if (this._tiny) { for (const m of this._tiny) m.layers.mask = 1; this._tiny = null; } return; }
    if (!this._tiny || (this._tinyN = (this._tinyN || 0) + 1) > 40) { const old = this._tiny; this._tinyN = 0; const L = []; const go = (o) => { if (o.name === "ski3d" || o.name === "panorama" || o.name === "terrain-tile") return; if (o.isMesh && !o.isInstancedMesh && o.frustumCulled && (o.layers.mask === 1 || (old && old.has(o)))) L.push(o); for (const q of o.children) go(q); }; go(this.root); this._tiny = new Set(L); if (old) for (const m of old) if (!this._tiny.has(m)) m.layers.mask = 1; }
    const k = this.q.trees > 7000 && !this._lite ? 0.003 : 0.0058; for (const m of this._tiny) { const g = m.geometry; if (!g.boundingSphere) g.computeBoundingSphere(); const s = g.boundingSphere, r = s.radius * m.matrixWorld.getMaxScaleOnAxis(), d = _v3.copy(s.center).applyMatrix4(m.matrixWorld).distanceTo(c); m.layers.mask = r < d * (m.layers.mask ? k : k * 1.15) ? 0 : 1; }
  },
  /** Akumulacijsko jezero na Zvohu: pozimi led z zaplatami snega, ob robu ograja */
  _summitLake() {
    const K = this.d.summitLake; if (!K) return; const N = 72, P0 = [0, 0, 0], ix = []; for (let r = 1; r <= 5; r++) for (let i = 0; i < N; i++) { const a = (i / N) * Math.PI * 2, q = r / 5; P0.push(Math.cos(a) * K.rx * q, 0, Math.sin(a) * K.rz * q); } for (let i = 0; i < N; i++) ix.push(0, 1 + ((i + 1) % N), 1 + i); for (let r = 0; r < 4; r++) for (let i = 0; i < N; i++) { const a = 1 + r * N + i, b = 1 + r * N + ((i + 1) % N); ix.push(a, b, a + N, b, b + N, a + N); }
    const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(P0, 3)); g.setIndex(ix); g.computeVertexNormals(); const m = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.16, metalness: 0 });
    m.onBeforeCompile = (sh) => { sh.vertexShader = "varying vec3 vL;\n" + sh.vertexShader.replace("#include <begin_vertex>", "#include <begin_vertex>\n vL = position;"); sh.fragmentShader = `varying vec3 vL; float lh(vec2 p){ vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); } float ln(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f); return mix(mix(lh(i), lh(i+vec2(1,0)), f.x), mix(lh(i+vec2(0,1)), lh(i+vec2(1,1)), f.x), f.y); } float lSn;\n` + sh.fragmentShader.replace("#include <color_fragment>", `
        float n1 = ln(vL.xz / 9.0) * .6 + ln(vL.xz / 3.7 + 5.) * .28 + ln(vL.xz / 1.1) * .12, e = length(vL.xz / vec2(${K.rx.toFixed(1)}, ${K.rz.toFixed(1)}));
        lSn = max(smoothstep(.56, .66, n1), smoothstep(.70, .86, e + (n1 - .5) * .3)); float cr = 1. - smoothstep(0., .02 + fwidth(vL.x) * .12, abs(ln(vL.xz / 6.0 + 20.) - .5));
        vec3 ice = mix(vec3(.030, .17, .25), vec3(.09, .33, .42), n1); ice = mix(ice, vec3(.55, .72, .80), cr * .5); diffuseColor.rgb = mix(ice, vec3(.86, .90, .95), lSn);`).replace("#include <roughnessmap_fragment>", "float roughnessFactor = mix(roughness, .9, lSn);"); }; m.customProgramCacheKey = () => "lake-1";
    const L = new THREE.Mesh(g, m); L.position.set(K.x, K.y, K.z); L.receiveShadow = true; L.name = "summit-lake"; this.root.add(L);
    const parts = [], W = 0x6b4a30; let q = null; for (let i = 0; i <= 40; i++) { const a = (i / 40) * Math.PI * 2, x = K.x + Math.cos(a) * (K.rx + 1), z = K.z + Math.sin(a) * (K.rz + 1), y = this.gy(x, z); if (y < K.y - 0.6 || (this.d.raceLine || []).some((c) => Math.hypot(c.x - x, c.z - z) < 13)) { q = null; continue; } parts.push(P(Cyl(0.06, 0.07, 1.4, 6), W, x, y + 0.55, z)); if (q) { const l = Math.hypot(x - q[0], z - q[2]); for (const h of [0.6, 1.1]) parts.push(P(Box(0.05, 0.1, l), W, (x + q[0]) / 2, (y + q[1]) / 2 + h, (z + q[2]) / 2, Math.atan2(q[1] - y, l), Math.atan2(x - q[0], z - q[2]), 0)); } q = [x, y, z]; }
    const f = new THREE.Mesh(mergeGeos(parts), this.mats.vc); f.castShadow = true; this.root.add(f); this._farHide(f, 900);
    if (this.d.map && this.d.map.places && !this.d.map.places.some((p) => p.lake)) this.d.map.places.push({ name: "Jezero na Zvohu", kind: "place", x: K.x, z: K.z, near: 2500, lake: 1 });
  },
  _hideTick(on, c) { this._tinyTick(on, c); const L = this._hideL; if (L) for (const q of L) q.m.visible = !on || Math.hypot(q.x - c.x, q.z - c.z) - q.r < q.lim * (this._lite ? 0.6 : 1); },
  /** Trakovi cest z nasipi; kjer prečkajo urejeno progo, jih prekrije sneg */
  _winterRoads(list) {
    const d = this.d, gy = this.gy, M = d.masks, pos = [], at = [], ix = [], stakes = [], at8 = (m, x, z) => m[clamp(Math.round((z + d.half) / d.cell), 0, d.N - 1) * d.N + clamp(Math.round((x + d.half) / d.cell), 0, d.N - 1)];
    for (const { pts, h } of list) {
      const P = resamplePath(pts, 5); if (P.length < 4) continue; for (let k = 0; k < 3; k++) for (let i = 1; i < P.length - 1; i++) { P[i].x = (P[i - 1].x + P[i].x * 2 + P[i + 1].x) / 4; P[i].z = (P[i - 1].z + P[i].z * 2 + P[i + 1].z) / 4; }
      const Y = P.map((p) => gy(p.x, p.z)); for (let k = 0; k < 9; k++) for (let i = 1; i < P.length - 1; i++) Y[i] = (Y[i - 1] + Y[i] * 2 + Y[i + 1]) / 4;
      const off = [-h - 2.8, -h - 1.7, -h - 0.8, -h, 0, h, h + 0.8, h + 1.7, h + 2.8], up = [-0.25, 0.62, 0.74, 0, 0.04, 0, 0.74, 0.62, -0.25], R = off.length; let prev = false, s = 0;
      for (let i = 0; i < P.length; i++) {
        const a = P[Math.max(0, i - 1)], b = P[Math.min(P.length - 1, i + 1)], tl = Math.hypot(b.x - a.x, b.z - a.z) || 1, nx = -(b.z - a.z) / tl, nz = (b.x - a.x) / tl, p = P[i]; if (i) s += Math.hypot(p.x - P[i - 1].x, p.z - P[i - 1].z);
        const cut = at8(M.piste, p.x, p.z) > 12 || plzK(p.x, p.z) < 1.15; if (cut) { prev = false; continue; }
        const end = Math.min(1, Math.min(i, P.length - 1 - i) / 3), k0 = pos.length / 3;
        for (let j = 0; j < R; j++) { const X = p.x + nx * off[j], Z = p.z + nz * off[j], w = Math.abs(off[j]) > h + 2, bump = up[j] > 0.5 ? (0.55 + 0.45 * Math.sin(s * 0.31 + j * 2.1) * Math.sin(s * 0.13 + j)) * end : 1, g = gy(X, Z); pos.push(X, (w ? g : Math.max(Y[i], g - 0.25) + 0.2) + up[j] * bump, Z); at.push(off[j], s, h); }
        if (prev) for (let j = 0; j < R - 1; j++) { const e = k0 - R + j, f = k0 + j; ix.push(e, e + 1, f, e + 1, f + 1, f); }
        if (i % 5 === 2 && h > 2) for (const q of [-1, 1]) { const X = p.x + nx * q * (h + 1.3), Z = p.z + nz * q * (h + 1.3); stakes.push([X, gy(X, Z), Z]); } prev = true;
      }
    }
    if (!ix.length) return; const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute("aR", new THREE.Float32BufferAttribute(at, 3)); g.setIndex(ix); g.computeVertexNormals();
    if (g.attributes.normal.getY(4) < 0) { for (let i = 0; i < ix.length; i += 3) { const t = ix[i]; ix[i] = ix[i + 1]; ix[i + 1] = t; } g.setIndex(ix); g.computeVertexNormals(); }
    const m = new THREE.Mesh(g, this.mats.road); m.receiveShadow = true; for (const q of cullSplit(m, 420)) { this.root.add(q); this._farHide(q, 1300); }
    if (stakes.length && this.q.trees > 2500) { const c = new Map(); for (const s of stakes) { const k = Math.floor(s[0] / 500) + "," + Math.floor(s[2] / 500); (c.get(k) || c.set(k, []).get(k)).push(s); } const sg = mergeGeos([P(Cyl(0.035, 0.045, 2, 5), 0xf07a1c, 0, 1, 0), P(Cyl(0.045, 0.045, 0.16, 5), 0xf6f7f8, 0, 1.75, 0)]); for (const l of c.values()) { const im = new THREE.InstancedMesh(sg, this.mats.vc, l.length); l.forEach((s, i) => im.setMatrixAt(i, _m4.makeTranslation(s[0], s[1], s[2]))); im.computeBoundingSphere(); this.root.add(im); this._farHide(im, 450); } }
  },
  /** Kozolci in drogovi ob cesti */
  _valleyExtras() {
    const V = this.d.valley; if (!V) return; const gy = this.gy, rng = mulberry32(77), parts = [], W1 = 0x6b4a30, put = (L, x, z, ry) => { const y = gy(x, z); for (const g of L) { g.rotateY(ry); g.translate(x, y, z); parts.push(g); } };
    const rack = () => { const L = [], n = 4; for (let i = 0; i <= n; i++) L.push(P(Box(0.26, 5.6, 0.26), W1, (i - n / 2) * 3.1, 2.2, 0)); for (let r = 0; r < 8; r++) L.push(P(Box(n * 3.1 + 0.6, 0.09, 0.09), 0x80603f, 0, 0.9 + r * 0.46, 0.16)); for (const s of [-1, 1]) L.push(P(Box(n * 3.1 + 1.4, 0.1, 1.15), 0x4a3a31, 0, 5.02, s * 0.48, s * 0.62), P(Box(n * 3.1 + 1.4, 0.2, 1.1), 0xf3f6fb, 0, 5.18, s * 0.48, s * 0.62)); return L; };
    let n = 0; for (let i = 20; i < V.path.length - 8 && n < 4; i += 23) { const p = V.path[i], q = V.path[i + 2], a = Math.atan2(q.x - p.x, q.z - p.z), s = rng() < 0.5 ? 1 : -1, x = p.x + Math.cos(a) * s * 15, z = p.z - Math.sin(a) * s * 15; if (V.spots.some((o) => Math.hypot(o.X - x, o.Z - z) < 17)) continue; n++; put(rack(), x, z, a + Math.PI / 2); }
    if (parts.length) { const m = new THREE.Mesh(mergeGeos(parts), this.mats.vc); m.castShadow = m.receiveShadow = true; this.root.add(m); this._farHide(m, 1500); }
    for (const m of this.root.children) if (m.isMesh && !m.isInstancedMesh && !m.name && m.geometry.boundingSphere && m.geometry.boundingSphere.center.x < -2300 && m.geometry.boundingSphere.center.z > 700 && !this._hideL.some((q) => q.m === m)) this._farHide(m, 1800);
  }
});

Object.assign(World3D.prototype, {
  /** Okolica spodnje postaje: vrvi vrste, vrata za karte, tabla, stojala s smučmi, luči, koši */
  _stationYard(lift, A, dx, dz, rx, rz, vis, G0) {
    const group = new THREE.Group(); G0.add(group); (this._hideL || (this._hideL = [])).push({ m: group, x: A.x, z: A.z, r: 20, lim: 330 });
    const gy = this.gy, rng = mulberry32((Math.abs(A.x * 31 + A.z * 17) | 0) + 5), D = (vis.stationSize ? vis.stationSize[2] : 6) * 0.5, yaw = Math.atan2(dx, dz), parts = [], lamp = [], M = this.d.masks, big = vis.carrier === "gondola" || (vis.stationSize && vis.stationSize[0] > 8), DK = 0x2b2f35, ST = 0xaab0b6;
    const at = (b, l) => [A.x - dx * b + rx * l, A.z - dz * b + rz * l], flat = (b, l) => { const [x, z] = at(b, l), y = gy(x, z); return Math.abs(y - A.y) < 4; };
    const put = (L, b, l, ry = 0, to = parts) => { const [x, z] = at(b, l), y = gy(x, z); for (const g of L) { g.rotateY(yaw + ry); g.translate(x, y, z); to.push(g); } };
    const half = 2.5 * 1.25 + 1.1, back = D + 4;
    // pletena trakova med stebrički in dva razdelilna pasova
    for (const s of [-1, 1]) for (let r = 0; r < 10; r++) { const [x0, z0] = at(back + r * 2, s * half), [x1, z1] = at(back + r * 2 + 2, s * half), y0 = gy(x0, z0), y1 = gy(x1, z1), l = Math.hypot(2, y1 - y0); for (const [h, t] of [[0.88, 0.07], [0.48, 0.05]]) { const g = P(Box(0.025, t, l), h > 0.6 ? 0xd3222e : 0xf0c23a, 0, 0, 0); g.rotateX(Math.atan2(y1 - y0, 2)); g.rotateY(yaw + Math.PI); g.translate((x0 + x1) / 2, (y0 + y1) / 2 + h, (z0 + z1) / 2); parts.push(g); } }
    // vrata za karte: stebrički s krilci in zeleno lučko
    const n = big ? 6 : vis.carrier === "tbar" ? 2 : 4; for (let i = 0; i < n; i++) { const l = (i - (n - 1) / 2) * (half * 2 - 0.6) / n; put([P(Box(0.24, 1.12, 0.95), DK, l, 0.56, 0), P(Box(0.27, 0.06, 1), ST, l, 1.14, 0), P(Box(0.42, 0.34, 0.03), 0xd3222e, l + 0.32, 0.8, 0.2), P(Box(0.02, 0.2, 0.3), 0xf4f6f8, l + 0.13, 0.95, -0.2)], back - 0.6, 0); put([P(Box(0.1, 0.05, 0.1), 0x4bd66a, l, 1.2, -0.38)], back - 0.6, 0, 0, lamp); }
    // tabla nad vhodom
    const bl = -(half + 2.2), bb = back + 4; if (flat(bb, bl)) {
      put([P(Cyl(0.08, 0.08, 3.4, 8), 0x6b4a30, -1.25, 1.5, 0), P(Cyl(0.08, 0.08, 3.4, 8), 0x6b4a30, 1.25, 1.5, 0), P(Box(2.7, 1.5, 0.1), 0x14283f, 0, 2.3, 0), P(Box(3, 0.1, 0.6), 0x4a3a31, 0, 3.26, 0), P(Box(2.9, 0.14, 0.55), 0xf3f6fb, 0, 3.37, 0)], bb, bl);
      const [x, z] = at(bb, bl), y = gy(x, z), H = Math.round(Math.hypot(lift.top.x - A.x, lift.top.z - A.z)), c = makeCanvas(512, 280), g = c.getContext("2d"); g.fillStyle = "#14283f"; g.fillRect(0, 0, 512, 280); g.fillStyle = "#d3222e"; g.fillRect(0, 0, 512, 96); g.fillStyle = "#fff"; g.textAlign = "center"; g.textBaseline = "middle"; let f = 66; do { g.font = `700 ${f}px "Barlow Condensed", "Arial Narrow", sans-serif`; f -= 4; } while (g.measureText(lift.name).width > 470 && f > 20); g.fillText(lift.name, 256, 51); g.font = '600 46px "Barlow Condensed", "Arial Narrow", sans-serif'; g.fillText(`${Math.round(A.y)} m  –  ${Math.round(this.gy(lift.top.x, lift.top.z))} m`, 256, 150); g.fillStyle = "#ffd45c"; g.fillText(`${H} m   8:30 – 16:00`, 256, 222);
      const tx = canvasTexture(c, true, false); for (const s of [1, -1]) { const m = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 1.42), new THREE.MeshStandardMaterial({ map: tx, roughness: 0.55 })); m.position.set(x - dx * 0.06 * s, y + 2.3, z - dz * 0.06 * s); m.rotation.y = yaw + (s > 0 ? Math.PI : 0); group.add(m); }
    }
    // stojala s smučmi in palicami
    const SK = [0xd3222e, 0x1f6fc0, 0xf0c23a, 0x2a9d5c, 0xf4f6f8, 0x16181c, 0xe8772e];
    for (let k = 0; k < (big ? 3 : 1); k++) { const l = half + 3, b = back + 5 + k * 4.4; if (!flat(b, l)) continue; const L = [P(Box(0.07, 1, 0.07), ST, 0, 0.5, -1.6), P(Box(0.07, 1, 0.07), ST, 0, 0.5, 1.6), P(Box(0.07, 0.07, 3.4), ST, 0, 1, 0), P(Box(0.6, 0.06, 0.08), ST, 0, 0.04, -1.6), P(Box(0.6, 0.06, 0.08), ST, 0, 0.04, 1.6)]; for (let i = 0; i < 9; i++) if (rng() < 0.75) { const c = SK[(rng() * SK.length) | 0], sd = i % 2 ? 1 : -1, z = -1.4 + i * 0.35; for (const e of [-0.05, 0.05]) L.push(P(Box(0.025, 1.7, 0.085), c, sd * 0.16, 0.86, z + e, 0, 0, sd * 0.14)); L.push(P(Cyl(0.012, 0.012, 1.25, 4), 0x3a3f46, sd * 0.3, 0.62, z + 0.13, 0, 0, sd * 0.2)); } put(L, b, l, 0); }
    // svetilki, koš, snežna lopata ob vratih
    for (const s of big ? [-1, 1] : [1]) { const l = s * (half + 1.4), b = back + 9; if (!flat(b, l)) continue; put([P(Cyl(0.06, 0.1, 5.4, 10), 0x3a4047, 0, 2.7, 0), P(Box(0.9, 0.07, 0.09), 0x3a4047, -s * 0.4, 5.36, 0), P(Box(0.55, 0.09, 0.24), 0x3a4047, -s * 0.75, 5.32, 0), P(Cyl(0.24, 0.28, 0.3, 10), 0xf3f6fb, 0, 0.08, 0)], b, l); put([P(Box(0.46, 0.03, 0.18), 0xffffff, -s * 0.75, 5.26, 0)], b, l, 0, lamp); }
    if (flat(back - 0.4, half + 1)) put([P(Cyl(0.27, 0.23, 0.85, 12), 0x2f5d46, 0, 0.45, 0), P(Cyl(0.29, 0.29, 0.06, 12), DK, 0, 0.9, 0), P(Cyl(0.26, 0.14, 0.12, 10), 0xf3f6fb, 0, 0.97, 0), P(Cyl(0.02, 0.02, 1.4, 5), 0x9a7a52, 0.55, 0.75, 0, 0, 0, 0.12), P(Box(0.4, 0.46, 0.04), 0xd3222e, 0.64, 0.24, 0, 0.2, 0, 0.12)], back - 0.4, half + 1);
    const m = new THREE.Mesh(mergeGeos(parts), this.mats.vc); m.castShadow = m.receiveShadow = true; group.add(m); if (lamp.length) group.add(new THREE.Mesh(mergeGeos(lamp), this.mats.lamp));
  }
});
