/* ================================================================
   PRAVI MODELI (Poly Haven, CC0): skale ob progah, mize, sodi in ognjišče na Plaži.
   Do nalaganja in v daljavi ostanejo preprosti kosi, od blizu jih zamenjajo pravi.
   ================================================================ */
const PROPS = { on: null, geo: null, mat: null };
function loadProps(done) {
  if (PROPS.geo) return done(); if (PROPS.on) return; PROPS.on = true;
  const img = (n) => fetch(`./mat/${n}.webp`).then((r) => { if (!r.ok) throw 0; return r.blob(); }).then((b) => createImageBitmap(b, { colorSpaceConversion: "none", premultiplyAlpha: "none" }));
  Promise.all([fetch("./mat/props.bin").then((r) => { if (!r.ok) throw 0; return r.arrayBuffer(); }), img("props_c"), img("props_n")]).then(([B, a, b]) => {
    const hl = new DataView(B).getUint32(0, true), H = JSON.parse(new TextDecoder().decode(new Uint8Array(B, 4, hl))), o = 4 + hl, geo = {};
    for (const k in H) geo[k] = H[k].L.map((l) => {
      const q = new Uint16Array(B, o + l.p, l.v * 4), p = new Float32Array(l.v * 3), g = new THREE.BufferGeometry(), { mn, mx } = H[k];
      for (let i = 0; i < l.v; i++) for (let c = 0; c < 3; c++) p[i * 3 + c] = mn[c] + (q[i * 4 + c] / 65535) * (mx[c] - mn[c]);
      g.setAttribute("position", new THREE.BufferAttribute(p, 3)); if (l.n !== undefined) { g.setAttribute("normal", new THREE.BufferAttribute(new Int8Array(B, o + l.n, l.v * 4), 4, true)); g.setAttribute("uv", new THREE.BufferAttribute(new Uint16Array(B, o + l.u, l.v * 2), 2, true)); } g.setIndex(new THREE.BufferAttribute(new Uint16Array(B, o + l.x, l.i), 1)); if (!k.startsWith("rock")) g.translate(-(mn[0] + mx[0]) / 2, -mn[1], -(mn[2] + mx[2]) / 2); if (l.n === undefined) g.computeVertexNormals(); g.computeBoundingSphere(); return g;
    });
    const tex = (im, srgb) => { const t = new THREE.Texture(im); t.flipY = false; t.anisotropy = 4; t.minFilter = THREE.LinearMipmapLinearFilter; if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.needsUpdate = true; return t; }, c = tex(a, true), n = tex(b, false);
    const wood = new THREE.MeshStandardMaterial({ map: c, normalMap: n, normalScale: new THREE.Vector2(1, -1), roughness: 1, metalness: 0 }), glow = (f) => f.replace("#include <emissivemap_fragment>", "#include <emissivemap_fragment>\n totalEmissiveRadiance += diffuseColor.rgb * hemisphereLights[0].skyColor * 0.26;");
    wood.onBeforeCompile = (sh) => { sh.fragmentShader = glow(sh.fragmentShader).replace("#include <roughnessmap_fragment>", "float roughnessFactor = texture2D(normalMap, vNormalMapUv).b;")
      .replace("#include <normal_fragment_maps>", "{ vec3 mN = texture2D(normalMap, vNormalMapUv).xyz * 2.0 - 1.0; mN.z = sqrt(max(0.05, 1.0 - dot(mN.xy, mN.xy))); mN.xy *= normalScale; normal = normalize(tbn * mN); }"); }; wood.customProgramCacheKey = () => "prop-2";
    // skala: prava oblika, kamen iz iste plasti kot stene, položen z vseh treh strani; na vrhu obleži sneg
    const rock = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.9, metalness: 0 });
    rock.onBeforeCompile = (sh) => { matU(sh);
      sh.vertexShader = "varying vec3 vPw, vNw;\n" + sh.vertexShader.replace("#include <project_vertex>", "#include <project_vertex>\n vPw = (instanceMatrix * vec4(transformed, 1.0)).xyz; vNw = mat3(instanceMatrix) * objectNormal;");
      sh.fragmentShader = MAT_GLSL + `varying vec3 vPw, vNw; float pH = 0.0, pS = 0.0; float ph(vec2 p){ vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); } float pn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f); return mix(mix(ph(i), ph(i+vec2(1,0)), f.x), mix(ph(i+vec2(0,1)), ph(i+vec2(1,1)), f.x), f.y); }
        vec3 rk(vec2 q){ return mix(texture(uMc, vec3(q / 2.6, 8.0)).rgb, texture(uMc, vec3(q / 0.8 + 0.37, 8.0)).rgb, 0.4); }
      ` + glow(sh.fragmentShader).replace("#include <color_fragment>", `
        vec3 Nw = normalize(vNw), wt = pow(abs(Nw), vec3(5.0)); wt /= wt.x + wt.y + wt.z; vec3 rc = rk(vec2(vPw.z, -vPw.y)) * wt.x + rk(vec2(vPw.x, -vPw.z)) * wt.y + rk(vec2(vPw.x, -vPw.y)) * wt.z; float lu = dot(rc, vec3(0.333));
        vec3 rl = pow(mix(vec3(lu), rc, 0.6), vec3(2.2)) * 2.1 * mix(vec3(0.27, 0.275, 0.285), vec3(0.42, 0.41, 0.385), pn(vPw.xz * 0.9 + vPw.y));
        pS = smoothstep(0.5, 0.66, Nw.y + (pn(vPw.xz * 2.1) - 0.5) * 0.3 + (pn(vPw.xz * 8.0) - 0.5) * 0.1 + (0.5 - lu) * 0.35);
        diffuseColor.rgb = mix(rl, vec3(0.86, 0.9, 0.96), pS); pH = lu * 0.09 * (1.0 - pS) + pS * 0.035;`).replace("#include <normal_fragment_maps>", `
        { vec3 sX = dFdx(-vViewPosition), sY = dFdy(-vViewPosition), r1 = cross(sY, normal), r2 = cross(normal, sX); float dt = dot(sX, r1); vec3 gr = sign(dt) * (dFdx(pH) * r1 + dFdy(pH) * r2); normal = normalize(abs(dt) * normal - gr); }`); }; rock.customProgramCacheKey = () => "rock-2";
    PROPS.mat = [wood, rock];
    PROPS.geo = geo; done();
  }).catch(() => { PROPS.on = null; });
}
Object.assign(World3D.prototype, {
  /** Skale stojijo vedno na istih mestih; varno stran od prog, naprav in hiš */
  _rockSpots() {
    const d = this.d, M = d.masks, R = (this.rocks = []); if (!M || !d.core) return;
    const rng = mulberry32(4417), C = d.core, at = (m, x, z) => m[clamp(Math.round((z + d.half) / d.cell), 0, d.N - 1) * d.N + clamp(Math.round((x + d.half) / d.cell), 0, d.N - 1)], gy = this.gy;
    const free = (x, z, r) => { for (let i = 0; i < 8; i++) { const a = i * 0.785, X = x + Math.cos(a) * r, Z = z + Math.sin(a) * r; if (at(M.piste, X, Z) > 4 || at(M.clear, X, Z) || (M.site && at(M.site, X, Z))) return false; } return !at(M.site || M.clear, x, z) && plzK(x, z) > 1.5; };
    for (let n = 0, q = 0; n < 90 && q < 30000; q++) {
      const x = C.x0 + 40 + rng() * (C.x1 - C.x0 - 80), z = C.z0 + 40 + rng() * (C.z1 - C.z0 - 80), sl = Math.hypot(gy(x + 4, z) - gy(x - 4, z), gy(x, z + 4) - gy(x, z - 4)) / 8;
      if (sl > 0.75 || at(M.forest, x, z) > 150 || rng() > (at(M.rock, x, z) > 60 ? 1 : 0) + clamp((sl - 0.3) * 1.2, 0, 0.6) + 0.04 || !free(x, z, 16)) continue;
      let near = false; for (const o of [...(this.houseObs || []), ...(this.villageSpots || [])]) if (Math.hypot(o.x - x, o.z - z) < 24) { near = true; break; } if (near) continue;
      n++; const k = 2 + Math.floor(rng() * 4);
      for (let i = 0; i < k; i++) { const s = i ? 0.35 + rng() * 0.7 : 1 + rng() * 1.3, a = rng() * 6.283, l = i ? 1.6 + rng() * 5 : 0, X = x + Math.cos(a) * l, Z = z + Math.sin(a) * l; R.push({ x: X, z: Z, y: gy(X, Z), s, t: Math.floor(rng() * 3), rot: rng() * 6.283 , tilt: (rng() - 0.5) * 0.5, r: s * 0.95 }); }
    }
  },
  /** Pravi ljudje: naložijo se po teksturah, do tedaj stojijo preprosti */
  _loadPeople() { if (this.people || this._pplT || !this.renderer) return; this._pplT = true; fetch("./mat/people.bin").then((r) => { if (!r.ok) throw 0; return r.arrayBuffer(); }).then((ab) => { this.peopleAB = parsePeople(ab); if (this.q.trees > 2500) this.people = createPeople(this.scene, this.q.trees <= 7000, ab); }).catch(() => { this._pplT = false; }); },
  _propsReady() {
    this._loadPeople();
    if (!this.renderer || !this.rocks || this._rockM) return; const cast = this.renderer.shadowMap.enabled;
    this._rockM = ["rockA", "rockB", "rockC"].map((k, t) => { const L = this.rocks.filter((r) => r.t === t), G = PROPS.geo[k], S = [1.35, 0.95, 7][t];
      for (const r of L) r.M = new THREE.Matrix4().compose(new THREE.Vector3(r.x, r.y - r.s * [0.2, 0.42, 0.14][t], r.z), new THREE.Quaternion().setFromEuler(new THREE.Euler(r.tilt, r.rot, r.tilt * 0.6)), new THREE.Vector3(1, 1, 1).multiplyScalar(r.s * S));
      return { L, m: G.map((g, i) => { const m = new THREE.InstancedMesh(g, PROPS.mat[1], i ? Math.max(1, L.length) : 16); m.count = 0; m.frustumCulled = false; m.castShadow = cast && !i; m.receiveShadow = !i; m.name = "rock"; this.root.add(m); return m; }) }; });
    this._trN = 0;
  },
  /** Vsakih nekaj sličic: katere skale so podrobne, ali Plaža kaže prave mize */
  _updateProps() {
    const c = this.camera.position;
    if (this._rockM) for (const { L, m } of this._rockM) {
      let a = 0, b = 0; const E = []; for (const r of L) { const q = Math.hypot(r.x - c.x, r.y - c.y, r.z - c.z); if (q < 75) E.push([q, r]); else if (q < 750) m[1].setMatrixAt(b++, r.M); }
      E.sort((p, q) => p[0] - q[0]); for (const [, r] of E) if (a < 16) m[0].setMatrixAt(a++, r.M); else m[1].setMatrixAt(b++, r.M);
      m[0].count = a; m[1].count = b; m[0].visible = a > 0; m[1].visible = b > 0; m[0].instanceMatrix.needsUpdate = m[1].instanceMatrix.needsUpdate = true;
    }
    const p = this.plaza; if (!p || !p.fake) return;
    const near = PROPS.geo && this.q.trees > 2500 && Math.hypot(PLZ.x - c.x, PLZ.z - c.z) < (this._lite ? 75 : 130);
    if (near && !p.real) { p.real = Object.entries(p.spot).filter(([, l]) => l.length).map(([k, l]) => { const m = new THREE.InstancedMesh(PROPS.geo[k][0], PROPS.mat[0], l.length); l.forEach((M, i) => m.setMatrixAt(i, M)); m.castShadow = m.receiveShadow = this.renderer.shadowMap.enabled; p.group.add(m); return m; }); }
    if (p.real) for (const m of p.real) m.visible = near; p.fake.visible = !near;
  }
});
