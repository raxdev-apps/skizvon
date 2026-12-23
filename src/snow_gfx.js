/* =====================================================================
   VIDEZ SNEGA IN TEKME: zrno, izvožena proga, odsev neba, pršenje, vratca
   ===================================================================== */
const SNOW_TEX = {};
/** Zrno snega: rg = naklon, b = višina, a = naključje za iskrice */
function snowGrain() {
  if (SNOW_TEX.grain) return SNOW_TEX.grain; const S = 512, H = tileNoise(S, 6, 6, 0.72, 5), D = new Uint8Array(S * S * 4);
  let lo = 1, hi = 0; for (const v of H) { if (v < lo) lo = v; if (v > hi) hi = v; }
  for (let j = 0; j < S; j++) for (let i = 0; i < S; i++) { const h = (a, b) => H[((b + S) % S) * S + (a + S) % S], k = (j * S + i) * 4; D[k] = clamp(128 + (h(i - 1, j) - h(i + 1, j)) * 1500, 0, 255); D[k + 1] = clamp(128 + (h(i, j - 1) - h(i, j + 1)) * 1500, 0, 255); D[k + 2] = (H[j * S + i] - lo) / (hi - lo) * 255; D[k + 3] = hash2(i * 3 + 1, j * 7 + 2) * 255; }
  const t = new THREE.DataTexture(D, S, S, THREE.RGBAFormat); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true; return (SNOW_TEX.grain = t);
}
/** Pravo zrno: naklon in višina iz fotografiranega snega (Poly Haven), zmešana s prejšnjim, da se vzorec ne ponavlja vidno */
function snowGrainReal(m) {
  const t = snowGrain(), D = t.image.data, S = 512, k = m.S / S, n = m.n; if (t._real) return; t._real = true;
  let v0 = 0, v1 = 0, c = 0; for (let i = 0; i < S * S; i += 7) { const a = (D[i * 4] - 128), b = n[(Math.floor(i / S) * k * m.S + (i % S) * k) * 4] - 128; v0 += a * a; v1 += b * b; c++; }
  const g = Math.sqrt(v0 / (v1 || 1));
  for (let j = 0; j < S; j++) for (let i = 0; i < S; i++) { const q = (j * k * m.S + i * k) * 4, o = (j * S + i) * 4, L = 70, a = clamp((n[q] - 128) * g, -L, L), b = clamp((128 - n[q + 1]) * g, -L, L); D[o] = clamp(128 + (D[o] - 128) * 0.55 + a * 0.75, 0, 255); D[o + 1] = clamp(128 + (D[o + 1] - 128) * 0.55 + b * 0.75, 0, 255); D[o + 2] = clamp(D[o + 2] + (a - b) * 0.22, 0, 255); }
  t.needsUpdate = true;
}
/** Izvožena proga, 12 × 48 m: zareze robnikov z nasutim robom, pometeni zavoji. rg = naklon, b = senca, a = zglajenost */
function snowUsed() {
  if (SNOW_TEX.used) return SNOW_TEX.used; const W = 512, Hh = 2048, LX = 12, LZ = 48, PX = W / LX, PZ = Hh / LZ, c = makeCanvas(W, Hh), x = c.getContext("2d", { willReadFrequently: true }); x.fillStyle = "#808080"; x.fillRect(0, 0, W, Hh); x.lineJoin = "round";
  let q = 11; const rnd = () => hash2(q++, 77);
  const path = (n, col, w, al, f) => { x.strokeStyle = col; x.lineWidth = w; x.globalAlpha = al; for (const ox of [-W, 0, W]) { x.beginPath(); for (let i = 0; i <= n; i++) { const p = f(i / n); if (i) x.lineTo(p[0] * PX + ox, p[1] * PZ); else x.moveTo(p[0] * PX + ox, p[1] * PZ); } x.stroke(); } };
  for (let s = 0; s < 30; s++) {
    const cx = rnd() * LX, k = 1 + Math.floor(rnd() * 3), A = (1.6 + rnd() * 3.4) / k, ph = rnd() * TAU, k2 = k + 1, A2 = A * 0.2 * rnd(), st = 0.1 + rnd() * 0.07, al = 0.3 + rnd() * 0.6, skid = rnd() < 0.3;
    const f = (o) => (u) => { const a = u * TAU * k + ph, b = u * TAU * k2 + ph * 2, X = cx + Math.sin(a) * A + Math.sin(b) * A2, dx = (Math.cos(a) * A * k + Math.cos(b) * A2 * k2) * TAU / LZ, l = Math.hypot(1, dx); return [X + o / l, u * LZ - o * dx / l]; };
    for (const e of [-1, 1]) { path(170, "#b4b4b4", 3.4, al * 0.42, f(e * st + 0.06)); path(170, "#b4b4b4", 3.4, al * 0.42, f(e * st - 0.06)); path(170, "#8a8a8a", 4.4, al * 0.5, f(e * st)); path(170, "#262626", 1.7, al, f(e * st + 0.018)); }
    if (skid) for (let m = 0; m < k * 2; m++) { const u0 = (m * 0.5 + 0.25) / k - ph / TAU / k, g = f(0); for (let i = 0; i < 26; i++) { const u = ((u0 + (i - 13) * 0.0022) % 1 + 1) % 1, p = g(u), w = 0.32 * Math.sin((i + 0.5) / 26 * Math.PI); path(1, i & 1 ? "#6e6e6e" : "#979797", 2.6, 0.32, (v) => [p[0] + (v - 0.5) * 2.4 * w + 0.1, p[1] + (v - 0.5) * 0.5 * w]); } }
  }
  x.globalAlpha = 1; const im = x.getImageData(0, 0, W, Hh).data, D = new Uint8Array(W * Hh * 4), g = (i, j) => im[(((j + Hh) % Hh) * W + (i + W) % W) * 4];
  for (let j = 0; j < Hh; j++) for (let i = 0; i < W; i++) { const k = (j * W + i) * 4, h = im[k]; D[k] = clamp(128 + (g(i - 1, j) - g(i + 1, j)) * 0.62, 0, 255); D[k + 1] = clamp(128 + (g(i, j - 1) - g(i, j + 1)) * 0.62, 0, 255); D[k + 2] = h; D[k + 3] = clamp(Math.abs(h - 128) * 3.4, 0, 255); }
  const t = new THREE.DataTexture(D, W, Hh, THREE.RGBAFormat); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; t.anisotropy = 8; t.needsUpdate = true; return (SNOW_TEX.used = t);
}

/** Nebo zgoraj, bleščeč sneg spodaj: daje opremi pravo svetlobo in odseve */
function snowEnv(world) {
  if (world._skiEnv) return world._skiEnv; if (!world.renderer) return null;
  const s = new THREE.Scene(), m = new THREE.Mesh(new THREE.SphereGeometry(10, 32, 24), new THREE.ShaderMaterial({ side: THREE.BackSide, vertexShader: "varying vec3 v; void main(){ v = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
    fragmentShader: `varying vec3 v; void main(){ vec3 d = normalize(v); float y = d.y; vec3 sky = mix(vec3(0.62, 0.76, 0.98), vec3(0.14, 0.32, 0.78), smoothstep(0.02, 0.8, y)), sn = mix(vec3(0.80, 0.84, 0.93), vec3(0.62, 0.68, 0.82), smoothstep(0.0, -0.9, y));
      vec3 c = mix(sn, sky, smoothstep(-0.03, 0.03, y)); c += vec3(9.0, 7.6, 5.6) * smoothstep(0.985, 0.997, dot(d, normalize(vec3(-0.75, 0.5, 0.3)))); c *= 1.0 - 0.75 * smoothstep(0.0, 0.05, y) * (1.0 - smoothstep(0.05, 0.1, y)) * step(0.35, fract(sin(floor(atan(d.x, d.z) * 9.0) * 7.1) * 3.7)); gl_FragColor = vec4(c, 1.0); }` }));
  s.add(m); const p = new THREE.PMREMGenerator(world.renderer), t = p.fromScene(s, 0.02).texture; p.dispose(); m.geometry.dispose(); m.material.dispose(); return (world._skiEnv = t);
}

/** Snežni oblački: štiri različne oblike, zavrtene, osvetljene od zgoraj */
function sprayLook(pool) {
  if (!SNOW_TEX.puff) {
    const S = 128, c = makeCanvas(S * 2, S * 2), x = c.getContext("2d"), im = x.createImageData(S * 2, S * 2), N = tileNoise(S * 2, 6, 5, 0.6, 21);
    for (let j = 0; j < S * 2; j++) for (let i = 0; i < S * 2; i++) { const u = (i % S) / S * 2 - 1, v = (j % S) / S * 2 - 1, r = Math.hypot(u, v), n = N[j * S * 2 + i], a = clamp((1 - r) * 1.7 - (0.62 - n) * 3.2 * r - 0.05, 0, 1) * sstep(1, 0.72, r), k = (j * S * 2 + i) * 4; im.data[k] = im.data[k + 1] = im.data[k + 2] = 150 + n * 150; im.data[k + 3] = a * 255; }
    x.putImageData(im, 0, 0); SNOW_TEX.puff = new THREE.CanvasTexture(c);
  }
  const m = pool.material; m.uniforms.uPuff = { value: SNOW_TEX.puff }; m.uniforms.uSh = { value: new THREE.Color(0.6, 0.7, 0.92) };
  m.vertexShader = `attribute float aSize; attribute float aAlpha; varying float vAlpha; varying vec3 vR; varying float vBig; uniform float uScale;
    void main(){ vec4 mv = modelViewMatrix * vec4(position, 1.0); gl_PointSize = clamp(aSize * uScale / max(0.6, -mv.z), 0.0, 300.0); vAlpha = aAlpha * smoothstep(1.4, 5.2, -mv.z); vBig = smoothstep(0.07, 0.2, aSize);
      float h = fract(sin(float(gl_VertexID) * 12.9898) * 43758.5453); vR = vec3(cos(h * 6.283), sin(h * 6.283), floor(h * 97.0)); gl_Position = projectionMatrix * mv; }`;
  m.fragmentShader = `uniform sampler2D map, uPuff; uniform vec3 uColor, uSh; uniform float uBright; varying float vAlpha; varying vec3 vR; varying float vBig;
    void main(){ vec2 p = gl_PointCoord - 0.5; vec2 q = mat2(vR.x, vR.y, -vR.y, vR.x) * p; if (dot(q, q) > 0.25) discard; vec4 t = texture2D(uPuff, (q + 0.5 + vec2(mod(vR.z, 2.0), mod(floor(vR.z / 2.0), 2.0))) * 0.5);
      float dot_ = 1.0 - smoothstep(0.2, 0.5, length(p)), a = mix(dot_, t.a * 0.6, vBig); vec3 c = mix(uSh, uColor, clamp(0.72 - p.y * 0.9 + (t.r - 0.75) * 0.8, 0.0, 1.0));
      gl_FragColor = vec4(c * uBright, a * vAlpha); if (gl_FragColor.a < 0.01) discard;
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`;
  m.needsUpdate = true;
}

/* ---------------------------------------------------------------------
   VRATCA: zglobne palice, napeto platno, ki plapola; oddaljena vratca so
   malo povečana, naslednja vratca utripajo; ob dotiku se palica zamaje
   --------------------------------------------------------------------- */
function gateAtlas() {
  if (SNOW_TEX.gate) return SNOW_TEX.gate;
  return (SNOW_TEX.gate = paint(512, 512, (x) => {
    x.fillStyle = "#fff"; x.fillRect(0, 0, 512, 512);
    [["#e5122e", "#a80a20"], ["#0f55f2", "#0a3bb0"]].forEach(([a, b], i) => { const y = i * 170; const g = x.createLinearGradient(0, y, 0, y + 166); g.addColorStop(0, b); g.addColorStop(0.35, a); g.addColorStop(1, a); x.fillStyle = g; x.fillRect(0, y, 512, 166); x.fillStyle = "#fff"; x.fillRect(0, y + 56, 512, 54);
      x.save(); x.translate(256, y + 86); x.scale(1, -1); x.textAlign = "center"; x.textBaseline = "middle"; x.fillStyle = "#14202c"; x.font = "700 58px 'Barlow Condensed',sans-serif"; x.fillText("SkiZvon", 0, 0); x.restore(); x.strokeStyle = "rgba(255,255,255,.5)"; x.lineWidth = 3; x.setLineDash([9, 6]); x.strokeRect(9, y + 8, 494, 150); x.setLineDash([]); });
  }));
}
/** list: [{ x, z, yaw, col, i, kind }] (yaw kaže od proge navzven); vrne { mesh, next(i), hit(x,z), tick(t) } */
function buildGates(list, gy, env) {
  const P = [], N = [], C = [], U = [], B = [], K = [], white = [0.5, 0.86], c = new THREE.Color();
  const add = (geo, hex, bx, by, bz, gate, uv, kf) => { const g = geo.index ? geo.toNonIndexed() : geo, p = g.attributes.position, n = g.attributes.normal, u = g.attributes.uv; c.set(hex); for (let i = 0; i < p.count; i++) { P.push(p.getX(i), p.getY(i), p.getZ(i)); N.push(n.getX(i), n.getY(i), n.getZ(i)); C.push(c.r, c.g, c.b); if (uv) U.push(u.getX(i), uv[0] + u.getY(i) * uv[1]); else U.push(...white); B.push(bx, by, bz); K.push(kf ? kf(u.getX(i), u.getY(i)) : 0, gate); } geo.dispose(); if (g !== geo) g.dispose(); };
  const seen = new THREE.Matrix4(), rot = new THREE.Matrix4(), put = (geo, yaw, x, y, z) => geo.applyMatrix4(rot.makeRotationY(yaw)).applyMatrix4(seen.makeTranslation(x, y, z));
  for (const G of list) {
    const y = gy(G.x, G.z), red = G.col === 0xe02440, hex = red ? 0xe5122e : 0x0f55f2, sl = G.kind === "slalom", h = sl ? 1.95 : 1.95, wd = 1.35, dx = Math.sin(G.yaw), dz = Math.cos(G.yaw), at = (o) => [G.x + dx * o, gy(G.x + dx * o, G.z + dz * o), G.z + dz * o];
    for (const o of sl ? [0] : [0, wd]) { const [X, Y, Z] = at(o);
      add(put(new THREE.CylinderGeometry(0.03, 0.03, h - 0.16, 10), 0, X, Y + 0.16 + (h - 0.16) / 2, Z), hex, X, Y, Z, G.i); add(put(new THREE.SphereGeometry(0.036, 10, 6), 0, X, Y + h, Z), hex, X, Y, Z, G.i); add(put(new THREE.CylinderGeometry(0.043, 0.043, 0.2, 10), 0, X, Y + 0.1, Z), 0x1a1e24, X, Y, Z, G.i);
      add(put(new THREE.CylinderGeometry(0.0315, 0.0315, 0.1, 10), 0, X, Y + h * 0.42, Z), 0xffffff, X, Y, Z, G.i);
      add(put(new THREE.SphereGeometry(0.3, 14, 6, 0, TAU, 0, Math.PI / 2).scale(1, 0.24, 1), o * 3 + G.i, X, Y - 0.01, Z), 0xf2f6ff, X, Y, Z, G.i); }
    const [X, Y, Z] = at(0), Yb = sl ? Y : (Y + at(wd)[1]) / 2, w = sl ? 0.62 : wd, ph = sl ? 0.42 : 0.78, cy = Yb + h - ph / 2 - 0.07;
    add(put(new THREE.PlaneGeometry(w, ph, 12, 5).rotateY(-Math.PI / 2), G.yaw, X + dx * w / 2, cy, Z + dz * w / 2), 0xffffff, X, Y, Z, G.i, [red ? 0 : 170 / 512, 166 / 512], (u, v) => (sl ? (G.flipU ? 1 - u : u) : 4 * u * (1 - u)) * (sl ? 1 : 0.8 + 0.4 * (1 - v)));
  }
  const g = new THREE.BufferGeometry(), F = (n, a, k) => g.setAttribute(n, new THREE.Float32BufferAttribute(a, k)); F("position", P, 3); F("normal", N, 3); F("color", C, 3); F("uv", U, 2); F("aB", B, 3); F("aK", K, 2);
  const un = { uGT: { value: 0 }, uNext: { value: 0 }, uE: { value: 1 }, uHit: { value: new THREE.Vector4(1e6, 0, -9, 0) } }, vs = `attribute vec3 aB; attribute vec2 aK; uniform float uGT, uNext; uniform vec4 uHit; varying float vNx, vCl;
    vec3 gateP(vec3 p){ float d = distance(cameraPosition, aB), s = 1.0 + 1.9 * smoothstep(30.0, 190.0, d); vec3 q = p - aB; float hh = max(q.y, 0.0), dt = uGT - uHit.z; if (dt < 2.5 && distance(aB.xz, uHit.xy) < 1.9) { float a = 1.05 * exp(-dt * 2.4) * cos(dt * 11.0) * smoothstep(0.0, 0.05, dt + 0.03); q.xz += vec2(sin(uHit.w), cos(uHit.w)) * hh * sin(a); q.y -= hh * (1.0 - cos(a)); }
      q.xz += 0.045 * hh * hh * vec2(sin(uGT * 1.7 + aB.x), cos(uGT * 1.3 + aB.z)) * 0.12; float w = sin(uGT * 7.0 + aB.x * 1.3 + p.x * 3.1 + p.z * 3.1 + p.y * 2.0) * 0.6 + sin(uGT * 11.3 + p.y * 5.0 + p.x * 2.0) * 0.4; q += normal * aK.x * (0.05 + 0.055 * w); return aB + q * s; }
    `;
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, map: gateAtlas(), roughness: 0.5, side: THREE.DoubleSide, envMap: env, envMapIntensity: 0.55 });
  m.onBeforeCompile = (sh) => { Object.assign(sh.uniforms, un); sh.vertexShader = vs + sh.vertexShader.replace("#include <begin_vertex>", "vec3 transformed = gateP(position); vNx = 1.0 - min(abs(aK.y - uNext), 1.0); vCl = step(0.0001, aK.x);");
    sh.fragmentShader = "uniform float uGT, uE; varying float vNx, vCl;\n" + sh.fragmentShader.replace("#include <map_fragment>", "diffuseColor *= texture2D(map, vec2(gl_FrontFacing ? vMapUv.x : 1.0 - vMapUv.x, vMapUv.y));").replace("#include <emissivemap_fragment>", "totalEmissiveRadiance += uE * diffuseColor.rgb * (0.16 + 0.2 * vCl + vNx * (0.22 + 0.2 * sin(uGT * 5.0)));"); };
  m.customProgramCacheKey = () => "gate-v2";
  const dm = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, side: THREE.DoubleSide }); dm.onBeforeCompile = (sh) => { Object.assign(sh.uniforms, un); sh.vertexShader = vs + sh.vertexShader.replace("#include <begin_vertex>", "vec3 transformed = gateP(position); vNx = vCl = 0.0;"); }; dm.customProgramCacheKey = () => "gate-d1";
  const mesh = new THREE.Mesh(g, m); mesh.customDepthMaterial = dm; mesh.castShadow = true; mesh.receiveShadow = true; mesh.frustumCulled = false;
  return { mesh, next: (i) => { un.uNext.value = i; }, hit: (x, z, yaw) => { un.uHit.value.set(x, z, un.uGT.value, yaw); }, tick: (dt) => { un.uGT.value += dt; }, t: un };
}

/** Napihljiv lok z napisom (štart, cilj) */
function buildArch(hw, H, col, text, env) {
  const r = 0.62, grp = new THREE.Group(), cv = new THREE.CurvePath(), v = (x, y) => new THREE.Vector3(x, y, 0), R = 1.5; cv.add(new THREE.LineCurve3(v(-hw, -0.4), v(-hw, H - R))); cv.add(new THREE.QuadraticBezierCurve3(v(-hw, H - R), v(-hw, H), v(-hw + R, H))); cv.add(new THREE.LineCurve3(v(-hw + R, H), v(hw - R, H))); cv.add(new THREE.QuadraticBezierCurve3(v(hw - R, H), v(hw, H), v(hw, H - R))); cv.add(new THREE.LineCurve3(v(hw, H - R), v(hw, -0.4)));
  const n = 150, seg = 16, g = new THREE.TubeGeometry(cv, n, r, seg), p = g.attributes.position, no = g.attributes.normal, C = new Float32Array(p.count * 3), a = new THREE.Color(col), w = new THREE.Color(0xf7f9fc);
  for (let i = 0; i <= n; i++) for (let j = 0; j <= seg; j++) { const k = i * (seg + 1) + j, bulge = 0.05 * Math.abs(Math.sin(i / n * Math.PI * 25)), u = i / n, q = u < 0.115 || u > 0.885 ? w : a; p.setXYZ(k, p.getX(k) + no.getX(k) * (bulge - 0.05), p.getY(k) + no.getY(k) * (bulge - 0.05), p.getZ(k) + no.getZ(k) * (bulge - 0.05)); C.set([q.r, q.g, q.b], k * 3); }
  g.setAttribute("color", new THREE.BufferAttribute(C, 3)); g.computeVertexNormals(); const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.42, envMap: env, envMapIntensity: 0.8, side: THREE.DoubleSide })); m.castShadow = true; grp.add(m);
  const L = hw * 2 - R * 2 - 0.4, tex = paint(1536, 192, (x, W, h) => { x.translate(0, h); x.scale(1, -1); x.fillStyle = "#fff"; x.fillRect(0, 0, W, h); x.fillStyle = hexCss(col); x.fillRect(0, 0, W, 14); x.fillRect(0, h - 14, W, 14); x.fillStyle = "#14202c"; x.textBaseline = "middle"; x.textAlign = "center"; x.font = "700 150px 'Barlow Condensed',sans-serif"; x.fillText(text, W / 2, h / 2 + 8); x.font = "700 84px 'Barlow Condensed',sans-serif"; x.fillStyle = hexCss(col); x.fillText("SkiZvon", 210, h / 2 + 6); x.fillText("RAXDEV", W - 210, h / 2 + 6); });
  for (const s of [1, -1]) { const b = new THREE.Mesh(new THREE.PlaneGeometry(L, 1.02), new THREE.MeshStandardMaterial({ map: tex, roughness: 0.6, envMap: env, envMapIntensity: 0.7 })); b.position.set(0, H - 0.02, s * (r + 0.05)); if (s < 0) b.rotation.y = Math.PI; grp.add(b); }
  return grp;
}
