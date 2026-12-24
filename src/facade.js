/* =====================================================================
   SNOVI STAVB: deske, kamen, omet, skodle, sneg in steklo z odsevom neba.
   Vzorec se izračuna iz prave lege v metrih, zato ni raztegnjenih tekstur.
   ===================================================================== */
const MAT_FORCE = { 0x9c3b2e: 1, 0x2f5d50: 1, 0xc98a3a: 1, 0x9b7a55: 6, 0xa7855e: 6, 0x8f6f4c: 6, 0x4a3a31: 5, 0x4a3426: 5, 0x3a322c: 5, 0x3a2f2a: 5, 0x4a5561: 5, 0x2f5d46: 7, 0x7d2b24: 7, 0x3c4f66: 7,
  0x8f9399: 2, 0x8d8a84: 2, 0x9a8f80: 2, 0x9a938a: 2, 0x6d6a66: 2, 0x8f8a80: 2, 0x9aa0a8: 12, 0x8a9098: 12, 0xc4c1b8: 12, 0xc9c5ba: 12, 0xd8d5cc: 12, 0x9a9c98: 12, 0x6f767e: 12, 0x39424b: 12, 0xd6d2c6: 12, 0x8d8a82: 12,
  0x2c78c0: 11, 0x1d4f86: 10, 0x2f6fb2: 10, 0xd8232b: 10, 0x24588f: 10, 0x1a2029: 17, 0x3b3f47: 10, 0x2b3340: 10, 0xffffff: 0, 0xd8a47c: 0, 0xf2b01e: 10, 0xf26a1b: 10, 0x23282f: 10 };
/** 0 gladko · 1 brunarica · 2 kamen · 3 omet · 4 sneg · 5 skodle · 6 terasa · 7 navpične deske · 8 jeklo · 10 barvana pločevina · 11 valovita pločevina · 12 beton · 13 blago · 14 usnje · 15 sod · 16 rebrasta pločevina · 17 steklo · 18 avtomobilski lak */
function matOfHex(hex) {
  if (MAT_FORCE[hex] !== undefined) return MAT_FORCE[hex]; const r = hex >> 16, g = (hex >> 8) & 255, b = hex & 255, M = Math.max(r, g, b), m = Math.min(r, g, b), s = (M - m) / (M || 1);
  return m > 232 && b > r ? 4 : s < 0.3 && b >= r + 3 && M < 240 ? (M < 104 ? 10 : 8) : s < 0.17 && M > 104 && M < 166 ? 2 : m > 168 && r >= b ? 3 : r > g && g > b && s > 0.3 && M < 205 && g / r > 0.5 ? 1 : 0;
}
const _mc = new Map(), _mk = new THREE.Color();
/** Atribut aM (snov, razdalja pod napuščem) iz barve točk; geometrija z userData.mt ima snov določeno (y = 20) */
function matAttr(col, n, list) {
  const A = new Float32Array(n * 2); let o = 0;
  const one = (i) => { const r = col[i * 3], y = col[i * 3 + 1], b = col[i * 3 + 2], key = Math.round(r * 4095) * 16777216 + Math.round(y * 4095) * 4096 + Math.round(b * 4095); let m = _mc.get(key); if (m === undefined) { _mk.setRGB(r, y, b); m = matOfHex(_mk.getHex()); _mc.set(key, m); } return m; };
  for (const [c, mt, am] of list) { for (let k = 0; k < c; k++, o++) { if (am) { A[o * 2] = am[k * 2]; A[o * 2 + 1] = am[k * 2 + 1]; } else { A[o * 2] = mt === undefined ? one(o) : mt; A[o * 2 + 1] = mt === undefined ? 9 : 20; } } }
  return new THREE.BufferAttribute(A, 2);
}
/** Kos z določeno snovjo */
const PM = (mt, g) => { g.userData.mt = mt; return g; };
/* ---- pravi materiali: Poly Haven (CC0). Trak plasti: 0 brunarica, 1 stare deske, 2 terasa, 3 kamen, 4 skodle, 5 omet, 6 sneg, 7 gladke deske, 8 skala, 9 shojen sneg, 10 pločevina, 11 valovita, 12 beton, 13 blago, 14 usnje, 15 sod, 16 rebrasta ---- */
const MAT_N = 17, matTex = (S, D, srgb) => { const t = new THREE.DataArrayTexture(D, S, S, MAT_N); t.format = THREE.RGBAFormat; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = S > 1 ? THREE.LinearMipmapLinearFilter : THREE.LinearFilter; t.generateMipmaps = S > 1; t.anisotropy = S > 1 ? 8 : 1; t.needsUpdate = true; void srgb; return t; };
const MATS = { c: { value: null }, n: { value: null }, sky: { value: new THREE.Color(1, 1, 1) }, env: { value: null }, rot: { value: 0 }, load: null };
{ const t = new THREE.DataTexture(new Uint8Array([92, 100, 112, 255]), 1, 1); t.needsUpdate = true; MATS.env.value = t; }
/** Posneto zimsko nebo (Poly Haven »snowy_field«, CC0) za odseve v laku, kovini in steklu */
function loadSky() {
  if (MATS.skyOn) return; MATS.skyOn = true;
  fetch("./mat/sky.webp").then((r) => { if (!r.ok) throw 0; return r.blob(); }).then((b) => createImageBitmap(b, { colorSpaceConversion: "none", premultiplyAlpha: "none" })).then((im) => { const t = new THREE.Texture(im); t.flipY = false; t.wrapS = THREE.RepeatWrapping; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.needsUpdate = true; MATS.env.value = t; }).catch(() => { MATS.skyOn = false; });
}
const envU = (sh) => { sh.uniforms.uSkyK = MATS.sky; sh.uniforms.uEnv = MATS.env; sh.uniforms.uEnvR = MATS.rot; };
{ const a = new Uint8Array(MAT_N * 4), b = new Uint8Array(MAT_N * 4); for (let i = 0; i < MAT_N; i++) { a.set([168, 168, 168, 255], i * 4); b.set([128, 128, 215, 255], i * 4); } MATS.c.value = matTex(1, a); MATS.n.value = matTex(1, b); }
function loadMats(q, done) {
  if (MATS.load === q) return; MATS.load = q; const SC = q > 7000 ? 1024 : q > 2500 ? 512 : 256, SN = q > 2500 ? 512 : 256;
  const get = async (n, S) => {
    const F = Math.max(512, S), r = await fetch(`./mat/${n}${F}.webp`); if (!r.ok) throw new Error(n); const im = await createImageBitmap(await r.blob(), { colorSpaceConversion: "none", premultiplyAlpha: "none" }), D = new Uint8Array(S * S * 4 * MAT_N), c = makeCanvas(S, S), x = c.getContext("2d", { willReadFrequently: true });
    for (let i = 0; i < MAT_N; i++) { x.drawImage(im, (i % 5) * F, Math.floor(i / 5) * F, F, F, 0, 0, S, S); D.set(x.getImageData(0, 0, S, S).data, i * S * S * 4); await new Promise((o) => setTimeout(o, 0)); } if (im.close) im.close(); return D;
  };
  Promise.all([get("c", SC), get("n", SN)]).then(([a, b]) => { if (MATS.load !== q) return; for (const t of [MATS.c.value, MATS.n.value]) t.dispose(); MATS.c.value = matTex(SC, a); MATS.n.value = matTex(SN, b); MATS.snow = { S: SN, n: b.slice(6 * SN * SN * 4, 7 * SN * SN * 4) }; if (done) done(); }).catch(() => { MATS.load = null; });      // brez datotek ostane gladka barva
}
const MAT_GLSL = "precision highp sampler2DArray; uniform sampler2DArray uMc, uMn;\n", matU = (sh) => { sh.uniforms.uMc = MATS.c; sh.uniforms.uMn = MATS.n; envU(sh); };
const SKY_GLSL = `uniform vec3 uSkyK; uniform sampler2D uEnv; uniform float uEnvR;
      vec3 skyRefL(vec3 r, float k){ vec3 c = textureLod(uEnv, vec2((atan(r.z, r.x) + uEnvR) / 6.2831853 + 0.5, acos(clamp(r.y, -1.0, 1.0)) / 3.14159265), k * 6.5).rgb; return c * c * 6.0 * uSkyK; }
      vec3 skyRef(vec3 r){ return skyRefL(r, 0.12); }
`;
/** Vgradi prave materiale v senčilnik. world = vzorec po svetu (stavbe), sicer po predmetu (premični in ponovljeni kosi) */
function realize(sh, world) {
  matU(sh);
  sh.vertexShader = "attribute vec2 aM; varying vec2 vM; varying vec3 vOn, vOp;\n" + sh.vertexShader.replace("#include <begin_vertex>", `#include <begin_vertex>
      vM = aM; vOp = position; vOn = normal;
      #ifdef USE_INSTANCING
        vOp *= vec3(length(instanceMatrix[0].xyz), length(instanceMatrix[1].xyz), length(instanceMatrix[2].xyz));
      #endif`);
  const rt = world ? `vec2(${Math.cos(PLZ.rot).toFixed(4)}, ${Math.sin(PLZ.rot).toFixed(4)})` : "vec2(1.0, 0.0)";
  sh.fragmentShader = MAT_GLSL + SKY_GLSL + `varying vec2 vM; varying vec3 vOn, vOp; vec3 hN = vec3(0.0, 0.0, 1.0); vec2 hQ = vec2(0.0); float hR = -1.0, hG = 0.0, hF = 0.05;
      float hh(vec2 p){ vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
      float hv(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f); return mix(mix(hh(i), hh(i+vec2(1,0)), f.x), mix(hh(i+vec2(0,1)), hh(i+vec2(1,1)), f.x), f.y); }
      ` + sh.fragmentShader.replace("#include <color_fragment>", `#include <color_fragment>
      { int mt = int(vM.x + 0.5);
        #ifdef USE_INSTANCING_COLOR
          if (vM.y < 15.0 && (mt == 2 || mt == 4 || mt == 8 || mt == 10 || mt == 12)) mt = 13;
        #endif
        vec3 wn = normalize(vOn), wp = vOp; bool fl = mt == 4 || abs(wn.y) > ${world ? "0.8" : "0.72"}; vec2 rt = ${rt};
        vec2 q = fl ? vec2(wp.x * rt.x - wp.z * rt.y, -(wp.x * rt.y + wp.z * rt.x)) : ${world ? "vec2(dot(wp.xz, normalize(vec2(wn.z, -wn.x) + 1e-5)), wp.y / max(0.25, length(wn.xz)))" : "vec2(abs(wn.x) > abs(wn.z) ? -sign(wn.x) * wp.z : sign(wn.z) * wp.x, wp.y)"};
        // plast in njena prava velikost v metrih
        vec2 L = mt == 1 ? (fl ? vec2(7.0, 1.5) : vec2(0.0, 1.57)) : mt == 2 ? vec2(3.0, 1.9) : mt == 3 ? vec2(5.0, 2.0) : mt == 4 ? vec2(6.0, 2.4) : mt == 5 ? (fl || wn.y < -0.2 ? vec2(1.0, 2.0) : vec2(4.0, 3.0)) : mt == 6 ? vec2(2.0, 1.8) : mt == 7 ? vec2(1.0, 2.0)
          : mt == 8 || mt == 10 ? vec2(10.0, 2.5) : mt == 11 ? vec2(11.0, 2.0) : mt == 12 ? vec2(12.0, 2.5) : mt == 13 ? vec2(13.0, 0.34) : mt == 14 ? vec2(14.0, 0.4) : mt == 15 ? vec2(15.0, 1.29) : mt == 16 ? vec2(16.0, 0.5) : vec2(-1.0, 1.0);
        if (L.x >= 0.0) {
          hQ = q; vec2 uv = vec2(q.x, -q.y) / L.y, dx = clamp(dFdx(uv), -0.6, 0.6), dy = clamp(dFdy(uv), -0.6, 0.6);
          vec3 c = pow(textureGrad(uMc, vec3(uv, L.x), dx, dy).rgb, vec3(2.2)) * 2.5, n = textureGrad(uMn, vec3(uv, L.x), dx, dy).rgb;
          hN = vec3(n.rg * 2.0 - 1.0, 1.0); hR = n.b;
          if (mt == 4) { c = mix(vec3(1.0), c, 0.12); hN.xy *= 0.8; hR = 0.62; vec2 s = wp.xz + wp.y * 0.5; c *= mix(vec3(0.92, 0.95, 1.0), vec3(1.0), hv(s * 0.8)); }
          else if (mt == 3) c = mix(vec3(1.0), c, 0.8) * (0.88 + 0.1 * hv(q * 0.6) + 0.07 * hv(q * vec2(5.0, 0.9)));
          else if (mt == 8) { float g = dot(c, vec3(0.333)); c = vec3(mix(1.0, g, 0.42)) * (0.86 + 0.2 * hv(q * 13.0) * hv(q * 3.0 + 9.0) + 0.1 * hv(q * vec2(1.3, 0.3))); hN.xy *= 0.35; hR = 0.36 + 0.16 * hv(q * 4.0); hG = 0.9; hF = 0.34; }
          else if (mt == 10) { float g = dot(c, vec3(0.333)); c = vec3(mix(1.0, g, 0.3)) * (0.92 + 0.12 * hv(q * vec2(0.9, 0.4))); hN.xy *= 0.35; hR = 0.16 + 0.12 * hv(q * vec2(0.8, 1.7)); hG = 1.0; hF = 0.07; }
          else if (mt == 11) { c = vec3(mix(1.0, dot(c, vec3(0.333)), 0.75)); hG = 0.7; }
          else if (mt == 13 || mt == 14) { c = mix(vec3(1.0), vec3(dot(c, vec3(0.333))), 0.8) * (0.93 + 0.12 * hv(q * 7.0)); if (mt == 14) hG = 0.35; }
          else if (mt == 15 || mt == 16) { c = vec3(dot(c, vec3(0.333))) * 0.6 + c * 0.4; if (mt == 16) hG = 0.5; }
          else c *= 0.84 + 0.32 * hv(q * vec2(0.4, 0.55) + 5.0);
          diffuseColor.rgb = min(diffuseColor.rgb * c, vec3(0.97));
          if (mt == 6) { float sp = smoothstep(0.56, 0.66, hv(wp.xz * 0.45) * 0.7 + hv(wp.xz * 2.3) * 0.3 - (1.0 - c.g) * 0.05); vec3 u2 = vec3(wp.xz * 0.5, 9.0); vec3 sn = texture(uMn, u2).rgb; diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.80, 0.85, 0.93) * mix(vec3(1.0), pow(texture(uMc, u2).rgb, vec3(2.2)) * 2.5, 0.5), sp); hN = mix(hN, vec3(sn.rg * 2.0 - 1.0, 1.0), sp); hR = mix(hR, 0.75, sp); }
        }
        if (mt == 17) { hG = 1.0; hR = 0.02; hF = 0.16; }
        if (mt == 18) { hG = 1.0; hR = 0.05; hF = 0.055; diffuseColor.rgb *= 0.97 + 0.05 * hv(q * 260.0) * (1.0 - smoothstep(0.002, 0.01, length(fwidth(q)))); float dr = smoothstep(0.55, 0.05, vOp.y) * hv(q * vec2(6.0, 3.0)); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.42, 0.41, 0.40), dr * 0.35); hR += dr * 0.6; }
        if (mt != 4) diffuseColor.rgb *= mix(0.5, 1.0, smoothstep(0.0, 1.5, vM.y)); }`).replace("#include <roughnessmap_fragment>", "#include <roughnessmap_fragment>\n if (hR >= 0.0) roughnessFactor = clamp(hR, 0.3, 1.0);").replace("#include <normal_fragment_maps>", `#include <normal_fragment_maps>
      if (dot(hN.xy, hN.xy) > 1e-5) { vec3 q0 = dFdx(-vViewPosition), q1 = dFdy(-vViewPosition), a1 = cross(q1, normal), a0 = cross(normal, q0); vec2 s0 = dFdx(hQ), s1 = dFdy(hQ); vec3 T = a1 * s0.x + a0 * s1.x, B = a1 * s0.y + a0 * s1.y; float dt = max(dot(T, T), dot(B, B)); if (dt > 0.0) { float k = inversesqrt(dt) * 1.15; normal = normalize(T * hN.x * k + B * hN.y * k + normal); } }`).replace("#include <opaque_fragment>", `if (hG > 0.0) { vec3 Vn = normalize(vViewPosition), Rw = inverseTransformDirection(reflect(-Vn, normal), viewMatrix); float fr = hG * (hF + (1.0 - hF) * pow(1.0 - clamp(dot(Vn, normal), 0.0, 1.0), 5.0) * (1.0 - hR * 0.7)); vec3 rf = skyRefL(Rw, max(0.0, hR)); outgoingLight = outgoingLight * (1.0 - fr) + rf * fr * (hF > 0.3 ? mix(vec3(1.0), diffuseColor.rgb * 1.5, 0.5) : vec3(1.0)) * mix(0.45, 1.0, smoothstep(0.0, 0.6, hF > 0.3 ? 1.0 : dot(outgoingLight, vec3(0.333)) * 6.0)); }
      #include <opaque_fragment>`);
}
function houseMaterial(fx) {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.86 });
  m.onBeforeCompile = (sh) => { fx(sh); realize(sh, true); }; m.customProgramCacheKey = () => "house-v5"; return m;
}
/** Okna: zavese, temna soba, odsev neba in gora; ponoči sveti le del oken */
function paneMaterial(window) {
  const m = new THREE.MeshStandardMaterial({ color: 0x1b2533, roughness: 0.3, emissive: 0xffb35c, emissiveIntensity: 0 }); m.polygonOffset = true; m.polygonOffsetFactor = -3; m.polygonOffsetUnits = -6; void window;
  m.onBeforeCompile = (sh) => {
    envU(sh);
    sh.vertexShader = "attribute vec3 aW; varying vec3 vW; varying vec3 vPp; varying vec3 vPn;\n" + sh.vertexShader.replace("#include <begin_vertex>", "#include <begin_vertex>\n vW = aW; vPp = (modelMatrix * vec4(position, 1.0)).xyz; vPn = mat3(modelMatrix) * normal;");
    sh.fragmentShader = SKY_GLSL + `varying vec3 vW; varying vec3 vPp; varying vec3 vPn; vec3 wRef; float wCur;
            ` + sh.fragmentShader.replace("#include <color_fragment>", `#include <color_fragment>
      { vec2 u = vW.xy; float s = vW.z, wd = 0.16 + 0.16 * fract(s * 7.0), e = min(u.x, 1.0 - u.x); wCur = step(0.22, s) * (1.0 - smoothstep(wd, wd + 0.03, e + 0.05 * sin(u.y * 3.0))); wCur = max(wCur, step(0.86, s) * step(0.45, u.y));
        float fold = 0.72 + 0.28 * sin(u.x * 95.0 + sin(u.y * 4.0)); vec3 room = mix(vec3(0.028, 0.03, 0.036), vec3(0.075, 0.062, 0.05), smoothstep(0.0, 0.5, u.y) * fract(s * 13.0));
        diffuseColor.rgb = mix(room, vec3(0.50, 0.48, 0.44) * fold, wCur) * mix(1.0, 0.35, smoothstep(0.86, 1.0, u.y));
        vec3 n = normalize(vPn), v = normalize(vPp - cameraPosition), r = reflect(v, n); r = normalize(r + vec3(0.0, (fract(s * 31.0) - 0.5) * 0.05, 0.0)); wRef = skyRefL(r, 0.0); float fr = 0.16 + 0.84 * pow(1.0 - clamp(-dot(v, n), 0.0, 1.0), 4.0); wRef *= fr; diffuseColor.rgb *= 1.0 - fr * 0.7; }`)
        .replace("#include <emissivemap_fragment>", `{ float nt = clamp(max(emissive.r, max(emissive.g, emissive.b)) / 1.5, 0.0, 1.0), lit = step(0.42, fract(vW.z * 5.3)); totalEmissiveRadiance *= lit * mix(0.55 + 0.45 * vW.y, 0.75, wCur) * mix(1.0, 0.24, smoothstep(40.0, 330.0, length(vViewPosition))); totalEmissiveRadiance += wRef * 0.85 * (1.0 - nt); }`);
  };
  m.customProgramCacheKey = () => "pane-v2"; return m;
}
/** Steklo gondol, kabin in kapuc: odsev neba in gora, na robu manj prozorno */
function glassReal(m, key) {
  m.onBeforeCompile = (sh) => { envU(sh); sh.fragmentShader = SKY_GLSL + sh.fragmentShader.replace("#include <opaque_fragment>", `{ vec3 Vn = normalize(vViewPosition), N = normal * (dot(normal, Vn) < 0.0 ? -1.0 : 1.0), Rw = inverseTransformDirection(reflect(-Vn, N), viewMatrix); float fr = 0.10 + 0.80 * pow(1.0 - clamp(dot(Vn, N), 0.0, 1.0), 3.5); outgoingLight = mix(outgoingLight * 0.75, skyRef(Rw), fr / max(0.001, mix(diffuseColor.a, 1.0, fr))); diffuseColor.a = mix(diffuseColor.a, 1.0, fr); }
      #include <opaque_fragment>`); }; m.customProgramCacheKey = () => "glass-" + key; return m;
}
