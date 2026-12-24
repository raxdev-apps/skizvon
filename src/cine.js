/* =====================================================================
   KONČNI IZRIS: senčenje v stikih (iz globine), ostrenje in filmske barve.
   Naprava, ki tega ne zmore gladko, senčenje samodejno izpusti.
   ===================================================================== */
const VS_FULL = "varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }";
class ContactPass {
  constructor(camera) {
    this.camera = camera; this.enabled = true; this.needsSwap = true; this.clear = false; this.renderToScreen = false; this.ao = true;
    const rt = () => new THREE.WebGLRenderTarget(2, 2, { type: THREE.HalfFloatType, format: THREE.RGFormat, depthBuffer: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter }); this.a = rt(); this.b = rt();
    const mk = (fs, u) => new THREE.ShaderMaterial({ vertexShader: VS_FULL, fragmentShader: fs, uniforms: u, depthTest: false, depthWrite: false, blending: THREE.NoBlending });
    this.mA = mk(`varying vec2 vUv; uniform highp sampler2D tD; uniform vec2 uT, uTan; uniform float uN, uF, uH;
      float vz(vec2 u){ float d = textureLod(tD, u, 0.0).x; return (uN * uF) / ((uF - uN) * d - uF); }
      vec3 vp(vec2 u){ float z = vz(u); return vec3((u * 2.0 - 1.0) * uTan * -z, z); }
      void main(){
        vec3 P = vp(vUv); float D = -P.z; if (D > 420.0) { gl_FragColor = vec4(1.0, D, 0.0, 1.0); return; }
        vec3 r = vp(vUv + vec2(uT.x, 0.0)) - P, l = P - vp(vUv - vec2(uT.x, 0.0)), t = vp(vUv + vec2(0.0, uT.y)) - P, b = P - vp(vUv - vec2(0.0, uT.y));
        vec3 n = normalize(cross(abs(r.z) < abs(l.z) ? r : l, abs(t.z) < abs(b.z) ? t : b));
        float R = clamp(D * 0.075, 0.8, 9.0), sr = min(0.16, R / (D * uTan.y * 2.0)), R2 = R * R, sum = 0.0, bias = 0.012 + D * 0.0016;
        vec2 px = gl_FragCoord.xy; float a0 = 6.2831853 * fract(52.9829189 * fract(dot(px, vec2(0.06711056, 0.00583715))));
        for (int i = 0; i < 12; i++) { float k = (float(i) + 0.6) / 12.0, a = a0 + float(i) * 2.39996; vec2 o = vec2(cos(a) * uTan.y / uTan.x, sin(a)) * sr * k; vec3 v = vp(vUv + o) - P; float vv = dot(v, v), vn = dot(v, n) - bias, f = max(R2 - vv, 0.0) / R2; sum += f * f * max(vn / (sqrt(vv) + 0.02), 0.0); }
        float ao = pow(clamp(1.0 - sum / 12.0 * 2.9, 0.0, 1.0), 3.4); gl_FragColor = vec4(mix(ao, 1.0, smoothstep(180.0, 420.0, D)), D, 0.0, 1.0); }`, { tD: { value: null }, uT: { value: new THREE.Vector2() }, uTan: { value: new THREE.Vector2() }, uN: { value: 1 }, uF: { value: 2 }, uH: { value: 1 } });
    this.mB = mk(`varying vec2 vUv; uniform sampler2D tA; uniform vec2 uT;
      void main(){ vec2 c = textureLod(tA, vUv, 0.0).rg; float s = c.r, w = 1.0; for (int y = -2; y <= 1; y++) for (int x = -2; x <= 1; x++) { vec2 q = textureLod(tA, vUv + (vec2(x, y) + 0.5) * uT, 0.0).rg; float k = max(0.0, 1.0 - abs(q.g - c.g) / (0.05 + c.g * 0.03)); s += q.r * k; w += k; } gl_FragColor = vec4(s / w, c.g, 0.0, 1.0); }`, { tA: { value: null }, uT: { value: new THREE.Vector2() } });
    // zmnoži s sliko in hkrati popravi neveljavne pike (NaN bi se prek bleščanja razlezel)
    this.mC = mk(`varying vec2 vUv; uniform sampler2D tDiffuse, tA; uniform float uK;
      bool bad(vec3 c){ return !(c.r >= 0.0 && c.r < 6.0e4 && c.g >= 0.0 && c.g < 6.0e4 && c.b >= 0.0 && c.b < 6.0e4); }
      void main(){ vec4 c = texture2D(tDiffuse, vUv);
        if (bad(c.rgb)) { vec2 e = vec2(dFdx(vUv.x), dFdy(vUv.y)) * 2.0; c = texture2D(tDiffuse, vUv + e); if (bad(c.rgb)) c = texture2D(tDiffuse, vUv - e); if (bad(c.rgb)) c = vec4(0.8, 0.83, 0.9, 1.0); }
        c.rgb = min(c.rgb, vec3(40.0)); if (uK > 0.0) { float ao = texture2D(tA, vUv).r, L = dot(c.rgb, vec3(0.3, 0.6, 0.1)); ao = mix(1.0, ao, uK * mix(1.0, 0.62, smoothstep(0.35, 1.1, L))); c.rgb *= mix(vec3(0.20, 0.27, 0.40), vec3(1.0), ao); }
        gl_FragColor = vec4(c.rgb, 1.0); }`, { tDiffuse: { value: null }, tA: { value: null }, uK: { value: 1 } });
    this.cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1); this.sc = new THREE.Scene(); this.mesh = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.mA); this.mesh.frustumCulled = false; this.sc.add(this.mesh);
  }
  setSize(w, h) { const x = Math.max(1, Math.ceil(w / 2)), y = Math.max(1, Math.ceil(h / 2)); this.a.setSize(x, y); this.b.setSize(x, y); this.mA.uniforms.uT.value.set(1 / x, 1 / y); this.mB.uniforms.uT.value.set(1 / x, 1 / y); }
  _draw(r, m, t) { this.mesh.material = m; r.setRenderTarget(t); r.render(this.sc, this.cam); }
  render(r, write, read) {
    const D = read.depthTexture, on = this.ao && D; this.depth = D; const sh = r.shadowMap.autoUpdate; r.shadowMap.autoUpdate = false;
    if (on) { const c = this.camera, u = this.mA.uniforms, t = Math.tan(c.fov * Math.PI / 360) / (c.zoom || 1); u.tD.value = D; u.uTan.value.set(t * c.aspect, t); u.uN.value = c.near; u.uF.value = c.far; this._draw(r, this.mA, this.a); this.mB.uniforms.tA.value = this.a.texture; this._draw(r, this.mB, this.b); }
    this.mC.uniforms.tDiffuse.value = read.texture; this.mC.uniforms.tA.value = this.b.texture; this.mC.uniforms.uK.value = on ? 1 : 0; this._draw(r, this.mC, this.renderToScreen ? null : write); r.shadowMap.autoUpdate = sh;
  }
  dispose() { this.a.dispose(); this.b.dispose(); for (const m of [this.mA, this.mB, this.mC]) m.dispose(); this.mesh.geometry.dispose(); }
}
/** Ostrenje pred preslikavo tonov, po njej rahel kontrast, hladne sence, topla svetloba, vinjeta in zrno proti pasovom */
function filmic(out, aa) {
  const m = out.material; const px = { value: new THREE.Vector2(0.001, 0.001) }; m.uniforms.uPx = px; m.uniforms.uRush = out.rush = { value: 0 }; m.uniforms.uAsp = out.asp = { value: 1 }; m.uniforms.uAA = { value: aa ? 1 : 0 }; out.setSize = (w, h) => px.value.set(1 / Math.max(1, w), 1 / Math.max(1, h)); m.fragmentShader = m.fragmentShader.replace("uniform sampler2D tDiffuse;", "uniform sampler2D tDiffuse; uniform float uRush, uAsp; uniform vec2 uPx; uniform float uAA;").replace("gl_FragColor = texture2D( tDiffuse, vUv );", `gl_FragColor = texture2D( tDiffuse, vUv );
      if (uAA > 0.5) {      // glajenje robov brez večkratnega vzorčenja (po zamisli FXAA)
        vec2 e = uPx; vec3 c = gl_FragColor.rgb, n0 = texture2D(tDiffuse, vUv + vec2(-0.5, -0.5) * e).rgb, n1 = texture2D(tDiffuse, vUv + vec2(0.5, -0.5) * e).rgb, n2 = texture2D(tDiffuse, vUv + vec2(-0.5, 0.5) * e).rgb, n3 = texture2D(tDiffuse, vUv + vec2(0.5, 0.5) * e).rgb;
        #define LM(q) (dot(q, vec3(0.299, 0.587, 0.114)) / (0.35 + dot(q, vec3(0.299, 0.587, 0.114))))
        float a = LM(n0), b = LM(n1), d = LM(n2), f = LM(n3), m = LM(c), lo = min(m, min(min(a, b), min(d, f))), hi = max(m, max(max(a, b), max(d, f)));
        if (hi - lo > max(0.02, hi * 0.07)) { vec2 g = vec2(-((a + b) - (d + f)), (a + d) - (b + f)); float k = 1.0 / (min(abs(g.x), abs(g.y)) + max((a + b + d + f) * 0.03, 0.008)); g = clamp(g * k, -6.0, 6.0) * e;
          vec3 A = 0.5 * (texture2D(tDiffuse, vUv - g / 6.0).rgb + texture2D(tDiffuse, vUv + g / 6.0).rgb), B = A * 0.5 + 0.25 * (texture2D(tDiffuse, vUv - g * 0.5).rgb + texture2D(tDiffuse, vUv + g * 0.5).rgb); float l = LM(B); gl_FragColor.rgb = l < lo || l > hi ? A : B; } }
      else { vec2 e = uPx; vec3 c = gl_FragColor.rgb, a = texture2D(tDiffuse, vUv + vec2(e.x, 0.0)).rgb, b = texture2D(tDiffuse, vUv - vec2(e.x, 0.0)).rgb, d = texture2D(tDiffuse, vUv + vec2(0.0, e.y)).rgb, f = texture2D(tDiffuse, vUv - vec2(0.0, e.y)).rgb;
        if (uRush < 0.01 || length((vUv - vec2(0.5, 0.52)) * vec2(min(uAsp, 1.3), 1.0)) < 0.2) gl_FragColor.rgb = clamp(c + (c - (a + b + d + f) * 0.25) * 0.55, min(c, min(min(a, b), min(d, f))), max(c, max(max(a, b), max(d, f)))); }
      if (uRush > 0.01) {      // hitrost: robovi slike stečejo stran od točke, kamor pelješ; smučar in vrata ostanejo ostri
        vec2 o = vUv - vec2(0.5, 0.52); float r = length(o * vec2(min(uAsp, 1.3), 1.0)), k = smoothstep(0.24, 0.72, r) * (1.0 - smoothstep(0.02, 0.16, 0.17 - abs(o.x)) * step(o.y, 0.05)) * uRush * 0.062;
        if (k > 0.0008) { float j = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))) * 0.14; vec3 s = gl_FragColor.rgb; for (int i = 1; i < 7; i++) s += texture2D(tDiffuse, vUv - o * k * (float(i) / 7.0 + j)).rgb; gl_FragColor.rgb = s / 7.0; } }`);
  const i = m.fragmentShader.lastIndexOf("}"); m.fragmentShader = m.fragmentShader.slice(0, i) + `
      { vec3 c = clamp(gl_FragColor.rgb, 0.0, 1.0); float l = dot(c, vec3(0.2126, 0.7152, 0.0722)); c = mix(vec3(l), c, 1.07); c = mix(c, c * c * (3.0 - 2.0 * c), 0.16); c += mix(vec3(-0.004, 0.002, 0.014), vec3(0.010, 0.003, -0.010), smoothstep(0.1, 0.9, l)) * (1.0 - abs(l - 0.5));
        vec2 q = vUv - 0.5; c *= 1.0 - dot(q, q) * 0.22; c += (fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))) - 0.5) / 255.0; gl_FragColor.rgb = c; }
}`; m.needsUpdate = true; return out;
}
/** Časovno glajenje: vsaka slika vzorči za delček pike drugače, prejšnje se po globini prestavijo na pravo mesto. Gozd, grebeni in rebra na snegu ne utripajo več. */
class TemporalPass {
  constructor(camera, contact) {
    this.camera = camera; this.contact = contact; this.enabled = true; this.needsSwap = true; this.clear = false; this.renderToScreen = false; this.i = 0; this.n = 0; this.ok = false;
    const rt = () => new THREE.WebGLRenderTarget(2, 2, { type: THREE.HalfFloatType, depthBuffer: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter }); this.h = [rt(), rt()]; this.w = this.H = 2;
    const mk = (fs, u) => new THREE.ShaderMaterial({ vertexShader: VS_FULL, fragmentShader: fs, uniforms: u, depthTest: false, depthWrite: false, blending: THREE.NoBlending });
    this.m = mk(`varying vec2 vUv; uniform sampler2D tC, tH; uniform highp sampler2D tD; uniform vec2 uP, uTan; uniform highp mat4 uM, uS; uniform vec3 uK; uniform float uN, uF, uR;
      vec3 tm(vec3 c){ return c / (1.0 + dot(c, vec3(0.25, 0.5, 0.25))); } vec3 un(vec3 c){ return c / max(1e-3, 1.0 - dot(c, vec3(0.25, 0.5, 0.25))); }
      vec3 hist(vec2 uv){ vec2 s = uv / uP, c = floor(s - 0.5) + 0.5, f = s - c, w0 = f * (-0.5 + f * (1.0 - 0.5 * f)), w1 = 1.0 + f * f * (-2.5 + 1.5 * f), w2 = f * (0.5 + f * (2.0 - 1.5 * f)), w3 = f * f * (-0.5 + 0.5 * f), g = w1 + w2, a = (c - 1.0) * uP, b = (c + w2 / g) * uP, d = (c + 2.0) * uP;
        vec4 r = vec4(texture2D(tH, vec2(b.x, a.y)).rgb, 1.0) * (g.x * w0.y) + vec4(texture2D(tH, vec2(a.x, b.y)).rgb, 1.0) * (w0.x * g.y) + vec4(texture2D(tH, b).rgb, 1.0) * (g.x * g.y) + vec4(texture2D(tH, vec2(d.x, b.y)).rgb, 1.0) * (w3.x * g.y) + vec4(texture2D(tH, vec2(b.x, d.y)).rgb, 1.0) * (g.x * w3.y); return max(r.rgb / r.a, vec3(0.0)); }
      void main(){
        vec3 c = texture2D(tC, vUv).rgb; if (uR > 0.5) { gl_FragColor = vec4(c, 1.0); return; }
        vec3 q = tm(c), m = q, v = q * q; float d = textureLod(tD, vUv, 0.0).x; vec2 du = vUv;
        for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) { if (x == 0 && y == 0) continue; vec2 u = vUv + vec2(x, y) * uP; vec3 s = tm(texture2D(tC, u).rgb); m += s; v += s * s; if (x * y != 0) { float e = textureLod(tD, u, 0.0).x; if (e < d) { d = e; } } }
        m /= 9.0; v = sqrt(max(v / 9.0 - m * m, vec3(0.0)));
        vec4 n = vec4(vUv * 2.0 - 1.0, d * 2.0 - 1.0, 1.0), p; float z = (uN * uF) / (uF - (uF - uN) * d); vec3 V = vec3(n.xy * uTan * z, -z) - uK;
        bool me = dot(V, V) < 1.7; p = me ? uS * n : uM * n; vec2 h = p.xy / p.w * 0.5 + 0.5;
        if (h.x < 0.0 || h.y < 0.0 || h.x > 1.0 || h.y > 1.0) { gl_FragColor = vec4(un(m * 0.5 + q * 0.5), 1.0); return; }
        vec3 o = tm(hist(h)), k = v * (me ? 0.7 : 1.35) + 0.002, e = o - m, a = abs(e / k); float t = max(a.x, max(a.y, a.z)); if (t > 1.0) o = m + e / t;
        gl_FragColor = vec4(un(mix(o, q, me ? 0.45 : 0.085)), 1.0); }`, { tC: { value: null }, tH: { value: null }, tD: { value: null }, uP: { value: new THREE.Vector2(1, 1) }, uTan: { value: new THREE.Vector2() }, uM: { value: new THREE.Matrix4() }, uS: { value: new THREE.Matrix4() }, uK: { value: new THREE.Vector3() }, uN: { value: 1 }, uF: { value: 2 }, uR: { value: 1 } });
    this.c = mk("varying vec2 vUv; uniform sampler2D tC; void main(){ gl_FragColor = texture2D(tC, vUv); }", { tC: { value: null } });
    this.VP = new THREE.Matrix4(); this.old = new THREE.Matrix4(); this.inv = new THREE.Matrix4(); this.T = new THREE.Matrix4(); this.ski = new THREE.Vector3(); this.at = new THREE.Vector3(1e9, 0, 0);
  }
  setSize(w, h) { w = Math.max(1, Math.floor(w)); h = Math.max(1, Math.floor(h)); this.w = w; this.H = h; for (const t of this.h) t.setSize(w, h); this.m.uniforms.uP.value.set(1 / w, 1 / h); this.ok = false; }
  /** Pred izrisom: matrike za premik prejšnje slike in delček pike zamika */
  begin(ski) {
    const c = this.camera, u = this.m.uniforms, hal = (i, b) => { let f = 1, r = 0; while (i > 0) { f /= b; r += f * (i % b); i = Math.floor(i / b); } return r; }; c.updateMatrixWorld(); if (c.view && c.view.enabled) c.clearViewOffset();
    this.old.copy(this.VP); this.VP.multiplyMatrices(c.projectionMatrix, c.matrixWorldInverse); this.inv.copy(this.VP).invert(); u.uM.value.multiplyMatrices(this.old, this.inv);
    if (ski) { this.T.makeTranslation(this.ski.x - ski.x, this.ski.y - ski.y, this.ski.z - ski.z); u.uS.value.multiplyMatrices(this.old, this.T).multiply(this.inv); u.uK.value.copy(ski).applyMatrix4(c.matrixWorldInverse); this.ski.copy(ski); } else u.uK.value.set(0, 0, 1e6);
    u.uR.value = !this.ok || this.at.distanceToSquared(c.position) > 400 ? 1 : 0; this.at.copy(c.position); this.ok = true; const t = Math.tan(c.fov * Math.PI / 360) / (c.zoom || 1); u.uTan.value.set(t * c.aspect, t); u.uN.value = c.near; u.uF.value = c.far;
    const k = (this.n++ % 8) + 1; c.setViewOffset(this.w, this.H, hal(k, 2) - 0.5, hal(k, 3) - 0.5, this.w, this.H);
  }
  end() { this.camera.clearViewOffset(); }
  render(r, write, read) {
    const u = this.m.uniforms, A = this.h[this.i], B = this.h[this.i ^= 1], sh = r.shadowMap.autoUpdate, C = this.contact; r.shadowMap.autoUpdate = false;
    u.tC.value = read.texture; u.tH.value = A.texture; u.tD.value = C.depth; C._draw(r, this.m, B); this.c.uniforms.tC.value = B.texture; C._draw(r, this.c, this.renderToScreen ? null : write); r.shadowMap.autoUpdate = sh;
  }
  dispose() { for (const t of this.h) t.dispose(); this.m.dispose(); this.c.dispose(); }
}
