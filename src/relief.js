/* =====================================================================
   RELIEF: podrobnosti pravega lidarja (GURS), ki jih mreža terena zgladi.
   d1.webp = smučišče na 1 m, d5.webp = okolica na 5 m; naloži se po odprtju igre.
   Slikovna kartica iz njih enkrat izračuna pravo nagnjenost tal, smučar pa dobi pravo višino.
   ===================================================================== */
const RELIEF = { on: { value: 0 }, n1: { value: null }, n5: { value: null }, box: { value: new THREE.Vector4(0, 0, 1, 1) }, half: { value: 1 }, lod: { value: 4.6 } };
const RELIEF_GLSL = `uniform float uRel, uRelH, uRelL; uniform sampler2D uRel1, uRel5; uniform vec4 uRelB; float relCav;
  vec3 reliefN(vec2 p, vec3 g){ relCav = 0.0; if (uRel < 0.01) return g;
    vec4 a = texture2D(uRel5, p / (2.0 * uRelH) + 0.5), b = texture2D(uRel1, (p - uRelB.xy) / uRelB.zw);
    float e = min(min(p.x - uRelB.x, uRelB.x + uRelB.z - p.x), min(p.y - uRelB.y, uRelB.y + uRelB.w - p.y)), k = smoothstep(0.0, 50.0, e);
    a.a *= smoothstep(0.0, 120.0, uRelH - max(abs(p.x), abs(p.y)));
    vec2 s0 = -g.xz / max(g.y, 0.2), s = mix(mix(s0, a.xy, a.a), b.xy, k); s = s0 + (s - s0) * 1.5; relCav = mix(a.z, b.z, k) * uRel;
    return normalize(vec3(-mix(s0, s, uRel), 1.0).xzy); }
  // oblike tal (useki, terase, žlebovi) glede na povprečje okolice: na belem snegu jih pokaže šele razlika v osvetlitvi
  vec3 reliefTone(vec2 p, vec3 n, vec3 sv, float amt){ if (uRel < 0.01) return vec3(1.0); vec3 S = (vec4(sv, 0.0) * viewMatrix).xyz; S = normalize(vec3(S.x, clamp(S.y, 0.12, 0.6), S.z));
    vec2 q = (p - uRelB.xy) / uRelB.zw, c = abs(q - 0.5); vec2 m = max(c.x, c.y) < 0.49 ? textureLod(uRel1, q, uRelL).xy : textureLod(uRel5, p / (2.0 * uRelH) + 0.5, 3.0).xy;
    float k = dot(n - normalize(vec3(-m.x, 1.0, -m.y)), S) * amt * uRel; return k < 0.0 ? mix(vec3(1.0), vec3(0.50, 0.62, 0.82), min(1.0, -k * 1.7)) : vec3(1.0 + min(0.10, k * 0.35)); }
`;
const reliefU = (sh) => { sh.uniforms.uRel = RELIEF.on; sh.uniforms.uRel1 = RELIEF.n1; sh.uniforms.uRel5 = RELIEF.n5; sh.uniforms.uRelB = RELIEF.box; sh.uniforms.uRelH = RELIEF.half; sh.uniforms.uRelL = RELIEF.lod; };
const REL_LUT = (M) => Float32Array.from({ length: 256 }, (_, i) => { const q = (i - 128) / 127; return Math.sign(q) * q * q * M; });

/** Dodatek k gladki višini jedra: kvadratni B-zlepek čez mrežo 1 m, da vožnja ostane mehka */
function reliefAt(C, x, z) {
  const R = C.R; if (!R) return 0; const fx = (x - C.x0) / C.s, fz = (z - C.z0) / C.s, i = Math.floor(fx), j = Math.floor(fz); if (i < 0 || j < 0 || i >= C.nx - 1 || j >= C.nz - 1) return 0;
  const u = fx - i, v = fz - j, k = j * C.nx + i, W = R.w, w = ((W[k] * (1 - u) + W[k + 1] * u) * (1 - v) + (W[k + C.nx] * (1 - u) + W[k + C.nx + 1] * u) * v) / 255; if (w < 0.004) return 0;
  const X = clamp(x - C.x0, 1, R.nx - 2.001), Z = clamp(z - C.z0, 1, R.nz - 2.001), a = Math.round(X), b = Math.round(Z), p = X - a, q = Z - b, D = R.b, L = R.lut, n = R.nx;
  const p0 = 0.5 * (0.5 - p) * (0.5 - p), p1 = 0.75 - p * p, p2 = 0.5 * (0.5 + p) * (0.5 + p); let o = (b - 1) * n + a;
  const r0 = L[D[o - 1]] * p0 + L[D[o]] * p1 + L[D[o + 1]] * p2; o += n; const r1 = L[D[o - 1]] * p0 + L[D[o]] * p1 + L[D[o + 1]] * p2; o += n; const r2 = L[D[o - 1]] * p0 + L[D[o]] * p1 + L[D[o + 1]] * p2;
  return (r0 * 0.5 * (0.5 - q) * (0.5 - q) + r1 * (0.75 - q * q) + r2 * 0.5 * (0.5 + q) * (0.5 + q)) * w;
}

Object.assign(World3D.prototype, {
  /** Kje podrobnosti veljajo: r = višina pod smučmi, g = senčenje. Dirke, postaje, hiše in ceste ostanejo ravne */
  _reliefWeights(d) {
    const C = d.core, nx = C.nx, n = nx * C.nz, r = new Uint8Array(n).fill(255), g = new Uint8Array(n).fill(255), ss = (a, b, x) => { const k = clamp((x - a) / (b - a), 0, 1); return k * k * (3 - 2 * k); };
    const low = (k, a, b) => { a = a * 255 | 0; b = b * 255 | 0; if (r[k] > a) r[k] = a; if (g[k] > b) g[k] = b; };
    const disc = (x, z, r0, r1, m = 0) => { for (let j = Math.max(0, Math.ceil((z - r1 - C.z0) / C.s)); j <= Math.min(C.nz - 1, (z + r1 - C.z0) / C.s); j++) for (let i = Math.max(0, Math.ceil((x - r1 - C.x0) / C.s)); i <= Math.min(nx - 1, (x + r1 - C.x0) / C.s); i++) { const w = ss(r0, r1, Math.hypot(C.x0 + i * C.s - x, C.z0 + j * C.s - z)); low(j * nx + i, Math.max(w, m), Math.max(w, m ? 0.55 : 0)); } };
    const line = (P, r0, r1, m) => { for (let i = 0; i < P.length - 1; i++) { const a = P[i], b = P[i + 1], l = Math.hypot(b.x - a.x, b.z - a.z), q = Math.max(1, Math.ceil(l / 4)); for (let t = 0; t < q; t++) disc(a.x + (b.x - a.x) * t / q, a.z + (b.z - a.z) * t / q, r0, r1, m); } };
    const A = d.map.areaAt; for (let j = 0, k = 0; j < C.nz; j++) for (let i = 0; i < nx; i++, k++) {
      const x = C.x0 + i * C.s, z = C.z0 + j * C.s, w = (1 - ss(0, 0.5, C.race ? C.race[k] : 0)) * (d.gradeDy ? 1 - ss(0.15, 1, Math.abs(d.gradeDy(x, z))) : 1); if (w < 1) low(k, w, w); if (A && A(x, z)) low(k, 0.16, 0.6); const q = plzK(x, z); if (q < 1.6) { const v = ss(1.1, 1.6, q); low(k, v, v); }
    }
    for (const p of d.pistes) line(p.points, p.width * 0.5 - 1, p.width * 0.5 + 7, 0.16);
    for (const r of d.map.roads) if (r.w >= 3) line(r.pts, r.w * 0.5 + 1.2, r.w * 0.5 + 4.5, 0);
    for (const b of d.map.buildings) { const q = Math.max(b.w, b.l) * 0.5; disc(b.x, b.z, q + 2, q + 9); }
    for (const l of d.lifts) for (const e of [l.bottom, l.top]) disc(e.x, e.z, 16, 32); for (const p of d.plots) disc(p.x, p.z, p.r, p.r + 9); if (d.summitLake) disc(d.summitLake.x, d.summitLake.z, d.summitLake.rx + 5, d.summitLake.rx + 16);
    return { r, g };
  },

  async _loadRelief(d) {
    const C = d.core; if (!C || !d.dem10 || !this.renderer || d.dem10.H.length < 9) return; this.reliefU = RELIEF; const same = () => this.d === d && !this.disposed;
    const pic = async (n) => { const r = await fetch(`map/${n}.webp`); if (!r.ok) throw new Error(n); const b = await r.blob(); if (typeof createImageBitmap === "function") return createImageBitmap(b); const im = new Image(); im.src = URL.createObjectURL(b); await im.decode(); return im; };
    const grey = async (im) => { const w = im.width, h = im.height, S = 200, c = makeCanvas(w, S), g = c.getContext("2d", { willReadFrequently: true }), o = new Uint8Array(w * h); for (let y = 0; y < h; y += S) { const q = Math.min(S, h - y); g.drawImage(im, 0, y, w, q, 0, 0, w, q); const D = g.getImageData(0, 0, w, q).data; for (let i = 0, k = y * w; i < w * q; i++) o[k + i] = D[i * 4 + 1]; await nextFrame(); } return o; };
    try {
      const [i1, i5] = await Promise.all([pic("d1"), pic("d5")]); if (!same()) return; const b1 = await grey(i1), b5 = await grey(i5); if (!same()) return; const W = this._reliefWeights(d); await nextFrame(); if (!same()) return;
      const N = d.dem10.n, W5 = new Uint8Array(N * N).fill(255), s5 = d.sizeM / (N - 1); if (d.valley) for (const p of d.valley.path) for (let j = -6; j <= 6; j++) for (let i = -6; i <= 6; i++) { const a = Math.round((p.x + d.half) / s5) + i, b = Math.round((p.z + d.half) / s5) + j; if (a >= 0 && b >= 0 && a < N && b < N) W5[b * N + a] = Math.min(W5[b * N + a], clamp((Math.hypot(i, j) * s5 - 25) / 35, 0, 1) * 255); }
      const big = (this.q.terrainTex || 1024) >= 2048 && !(window.matchMedia && matchMedia("(pointer: coarse)").matches) ? 1 : 2;
      this._reliefTex = [this._reliefPass(C.H, C.nx, C.nz, C.s, b1, i1.width, i1.height, 1, 4, W.g, big, 1), this._reliefPass(d.dem10.H, N, N, s5, b5, i5.width, i5.height, 5, 12, W5, 1, 0)];
      RELIEF.n1.value = this._reliefTex[0].texture; RELIEF.n5.value = this._reliefTex[1].texture; RELIEF.box.value.set(C.x0, C.z0, C.x1 - C.x0, C.z1 - C.z0); RELIEF.half.value = d.half; RELIEF.lod.value = big === 1 ? 4.6 : 3.6; this._relT = performance.now(); this._relOn = true;
      d._relief = { b: b1, nx: i1.width, nz: i1.height, w: W.r, lut: REL_LUT(4) }; if (!this.skiLook) this.reliefReady();
    } catch (e) { /* brez podrobnosti ostane gladki teren */ }
  },
  /** Višine pod smučmi zamenjamo samo med vožnjami, da se tla ne premaknejo */
  reliefReady() { const d = this.d; if (d && d._relief && d.core && !d.core.R) d.core.R = d._relief; },

  /** Enkraten izračun naklona in vdolbin na slikovni kartici */
  _reliefPass(H, nx, nz, s, bytes, w, h, m, M, wt, S, smooth) {
    const R = this.renderer, tex = (A, a, b, f, t) => { const q = new THREE.DataTexture(A, a, b, f, t); q.minFilter = q.magFilter = THREE.NearestFilter; q.unpackAlignment = 1; q.needsUpdate = true; return q; }, tH = tex(H instanceof Float32Array ? H : Float32Array.from(H), nx, nz, THREE.RedFormat, THREE.FloatType), tR = tex(bytes, w, h, THREE.RedFormat, THREE.UnsignedByteType), tW = tex(wt, nx, nz, THREE.RedFormat, THREE.UnsignedByteType);
    const rw = Math.ceil(w / S), rh = Math.ceil(h / S), rt = new THREE.WebGLRenderTarget(rw, rh, { type: R.extensions.has("EXT_color_buffer_float") || R.extensions.has("EXT_color_buffer_half_float") ? THREE.HalfFloatType : THREE.UnsignedByteType, depthBuffer: false, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter }); rt.texture.anisotropy = Math.min(8, R.capabilities.getMaxAnisotropy());
    const mat = new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, uniforms: { tH: { value: tH }, tR: { value: tR }, tW: { value: tW } }, vertexShader: "void main(){ gl_Position = vec4(position.xy, 0.0, 1.0); }", fragmentShader: `precision highp float; precision highp sampler2D; uniform sampler2D tH, tR, tW;
      const ivec2 NG = ivec2(${nx}, ${nz}), NR = ivec2(${w}, ${h}); const float SG = ${s.toFixed(5)}, SR = ${m.toFixed(5)}, MX = ${M.toFixed(2)};
      float H(ivec2 p){ return texelFetch(tH, clamp(p, ivec2(0), NG - 1), 0).r; } float D(ivec2 p){ float q = (texelFetch(tR, clamp(p, ivec2(0), NR - 1), 0).r * 255.0 - 128.0) / 127.0; return sign(q) * q * q * MX; }
      vec4 bw(float u){ float u2 = u * u, u3 = u2 * u; return vec4(1.0 - 3.0 * u + 3.0 * u2 - u3, 3.0 * u3 - 6.0 * u2 + 4.0, -3.0 * u3 + 3.0 * u2 + 3.0 * u + 1.0, u3) / 6.0; }
      float B(vec2 p){ vec2 q = p / SG, i = floor(q), f = q - i; ivec2 a = ivec2(i); vec4 x = bw(f.x), y = bw(f.y); float r = 0.0; for (int j = 0; j < 4; j++) r += y[j] * (x.x * H(a + ivec2(-1, j - 1)) + x.y * H(a + ivec2(0, j - 1)) + x.z * H(a + ivec2(1, j - 1)) + x.w * H(a + ivec2(2, j - 1))); return r; }
      float W(vec2 p){ vec2 q = p / SG, i = floor(q), f = q - i; ivec2 a = ivec2(i), z = NG - 1; return mix(mix(texelFetch(tW, min(a, z), 0).r, texelFetch(tW, min(a + ivec2(1, 0), z), 0).r, f.x), mix(texelFetch(tW, min(a + ivec2(0, 1), z), 0).r, texelFetch(tW, min(a + 1, z), 0).r, f.x), f.y); }
      void main(){ ivec2 c = ivec2(gl_FragCoord.xy) * ${S}; vec2 p = vec2(c) * SR; float w = W(p), e = SR;
        vec2 g = vec2(B(p + vec2(e, 0.0)) - B(p - vec2(e, 0.0)), B(p + vec2(0.0, e)) - B(p - vec2(0.0, e))) / (2.0 * e);
        vec2 r = vec2(D(c + ivec2(1, 0)) - D(c - ivec2(1, 0)), D(c + ivec2(0, 1)) - D(c - ivec2(0, 1))) * 0.5 + 0.25 * (vec2(D(c + ivec2(1, 1)) - D(c + ivec2(-1, 1)), D(c + ivec2(1, 1)) - D(c + ivec2(1, -1))) + vec2(D(c + ivec2(1, -1)) - D(c + ivec2(-1, -1)), D(c + ivec2(-1, 1)) - D(c + ivec2(-1, -1)))); g += r / (2.0 * e) * w;
        float a = 0.0; for (int i = 0; i < 8; i++) { float t = float(i) * 0.7854; a += D(c + ivec2(round(vec2(cos(t), sin(t)) * 4.0))); } a = (a / 8.0 - D(c)) * w;
        gl_FragColor = vec4(g, clamp(a / (${smooth ? "0.34" : "2.2"}), -1.0, 1.0), ${smooth ? "1.0" : "w"}); }` });
    const sc = new THREE.Scene(), q = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), mat), cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1), old = R.getRenderTarget(), ac = R.autoClear; q.frustumCulled = false; sc.add(q); R.setRenderTarget(rt); R.autoClear = false; R.render(sc, cam); R.setRenderTarget(old); R.autoClear = ac;
    for (const t of [tH, tR, tW, mat, q.geometry]) t.dispose(); return rt;
  },
  _dropRelief() { this._relOn = false; RELIEF.on.value = 0; RELIEF.n1.value = RELIEF.n5.value = null; if (this._reliefTex) for (const t of this._reliefTex) t.dispose(); this._reliefTex = null; }
});
