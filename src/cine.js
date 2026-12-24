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
    const D = read.depthTexture, on = this.ao && D, sh = r.shadowMap.autoUpdate; r.shadowMap.autoUpdate = false;
    if (on) { const c = this.camera, u = this.mA.uniforms, t = Math.tan(c.fov * Math.PI / 360) / (c.zoom || 1); u.tD.value = D; u.uTan.value.set(t * c.aspect, t); u.uN.value = c.near; u.uF.value = c.far; this._draw(r, this.mA, this.a); this.mB.uniforms.tA.value = this.a.texture; this._draw(r, this.mB, this.b); }
    this.mC.uniforms.tDiffuse.value = read.texture; this.mC.uniforms.tA.value = this.b.texture; this.mC.uniforms.uK.value = on ? 1 : 0; this._draw(r, this.mC, this.renderToScreen ? null : write); r.shadowMap.autoUpdate = sh;
  }
  dispose() { this.a.dispose(); this.b.dispose(); for (const m of [this.mA, this.mB, this.mC]) m.dispose(); this.mesh.geometry.dispose(); }
}
/** Ostrenje pred preslikavo tonov, po njej rahel kontrast, hladne sence, topla svetloba, vinjeta in zrno proti pasovom */
function filmic(out, aa) {
  const m = out.material; const px = { value: new THREE.Vector2(0.001, 0.001) }; m.uniforms.uPx = px; m.uniforms.uAA = { value: aa ? 1 : 0 }; out.setSize = (w, h) => px.value.set(1 / Math.max(1, w), 1 / Math.max(1, h)); m.fragmentShader = m.fragmentShader.replace("uniform sampler2D tDiffuse;", "uniform sampler2D tDiffuse; uniform vec2 uPx; uniform float uAA;").replace("gl_FragColor = texture2D( tDiffuse, vUv );", `gl_FragColor = texture2D( tDiffuse, vUv );
      if (uAA > 0.5) {      // glajenje robov brez večkratnega vzorčenja (po zamisli FXAA)
        vec2 e = uPx; vec3 c = gl_FragColor.rgb, n0 = texture2D(tDiffuse, vUv + vec2(-0.5, -0.5) * e).rgb, n1 = texture2D(tDiffuse, vUv + vec2(0.5, -0.5) * e).rgb, n2 = texture2D(tDiffuse, vUv + vec2(-0.5, 0.5) * e).rgb, n3 = texture2D(tDiffuse, vUv + vec2(0.5, 0.5) * e).rgb;
        #define LM(q) (dot(q, vec3(0.299, 0.587, 0.114)) / (0.35 + dot(q, vec3(0.299, 0.587, 0.114))))
        float a = LM(n0), b = LM(n1), d = LM(n2), f = LM(n3), m = LM(c), lo = min(m, min(min(a, b), min(d, f))), hi = max(m, max(max(a, b), max(d, f)));
        if (hi - lo > max(0.02, hi * 0.07)) { vec2 g = vec2(-((a + b) - (d + f)), (a + d) - (b + f)); float k = 1.0 / (min(abs(g.x), abs(g.y)) + max((a + b + d + f) * 0.03, 0.008)); g = clamp(g * k, -6.0, 6.0) * e;
          vec3 A = 0.5 * (texture2D(tDiffuse, vUv - g / 6.0).rgb + texture2D(tDiffuse, vUv + g / 6.0).rgb), B = A * 0.5 + 0.25 * (texture2D(tDiffuse, vUv - g * 0.5).rgb + texture2D(tDiffuse, vUv + g * 0.5).rgb); float l = LM(B); gl_FragColor.rgb = l < lo || l > hi ? A : B; } }
      else { vec2 e = uPx; vec3 c = gl_FragColor.rgb, a = texture2D(tDiffuse, vUv + vec2(e.x, 0.0)).rgb, b = texture2D(tDiffuse, vUv - vec2(e.x, 0.0)).rgb, d = texture2D(tDiffuse, vUv + vec2(0.0, e.y)).rgb, f = texture2D(tDiffuse, vUv - vec2(0.0, e.y)).rgb;
        gl_FragColor.rgb = clamp(c + (c - (a + b + d + f) * 0.25) * 0.55, min(c, min(min(a, b), min(d, f))), max(c, max(max(a, b), max(d, f)))); }`);
  const i = m.fragmentShader.lastIndexOf("}"); m.fragmentShader = m.fragmentShader.slice(0, i) + `
      { vec3 c = clamp(gl_FragColor.rgb, 0.0, 1.0); float l = dot(c, vec3(0.2126, 0.7152, 0.0722)); c = mix(vec3(l), c, 1.07); c = mix(c, c * c * (3.0 - 2.0 * c), 0.16); c += mix(vec3(-0.004, 0.002, 0.014), vec3(0.010, 0.003, -0.010), smoothstep(0.1, 0.9, l)) * (1.0 - abs(l - 0.5));
        vec2 q = vUv - 0.5; c *= 1.0 - dot(q, q) * 0.22; c += (fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))) - 0.5) / 255.0; gl_FragColor.rgb = c; }
}`; m.needsUpdate = true; return out;
}
