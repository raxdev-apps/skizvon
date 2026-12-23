/* =====================================================================
   SNOVI STAVB: deske, kamen, omet, skodle, sneg in steklo z odsevom neba.
   Vzorec se izračuna iz prave lege v metrih, zato ni raztegnjenih tekstur.
   ===================================================================== */
const MAT_FORCE = { 0x9c3b2e: 1, 0x2f5d50: 1, 0xc98a3a: 1, 0x2c78c0: 1, 0x9b7a55: 6, 0xa7855e: 6, 0x8f6f4c: 6, 0x4a3a31: 5, 0x4a3426: 5, 0x1d4f86: 5, 0x4a5561: 5, 0x2f5d46: 7, 0x7d2b24: 7, 0x3c4f66: 7 };
function matOfHex(hex) {
  if (MAT_FORCE[hex] !== undefined) return MAT_FORCE[hex]; const r = hex >> 16, g = (hex >> 8) & 255, b = hex & 255, M = Math.max(r, g, b), m = Math.min(r, g, b), s = (M - m) / (M || 1);
  return m > 235 && b >= r ? 4 : s < 0.17 && M > 104 && M < 166 ? 2 : m > 168 && r >= b ? 3 : r > g && g > b && s > 0.3 && M < 205 && g / r > 0.5 ? 1 : 0;
}
const _mc = new Map();
/** Doda atribut aM (snov, razdalja pod napuščem) iz barve točk */
function tagMats(g) {
  const c = g.attributes.color, n = c.count, A = new Float32Array(n * 2), k = new THREE.Color();
  for (let i = 0; i < n; i++) { const r = c.getX(i), y = c.getY(i), b = c.getZ(i), key = Math.round(r * 4095) * 16777216 + Math.round(y * 4095) * 4096 + Math.round(b * 4095); let m = _mc.get(key); if (m === undefined) { k.setRGB(r, y, b); m = matOfHex(k.getHex()); _mc.set(key, m); } A[i * 2] = m; A[i * 2 + 1] = 9; }
  g.setAttribute("aM", new THREE.BufferAttribute(A, 2)); return g;
}
/* ---- pravi materiali: Poly Haven (CC0). Trak plasti: 0 brunarica, 1 stare deske, 2 terasa, 3 kamen, 4 skodle, 5 omet, 6 sneg, 7 gladke deske, 8 skala, 9 shojen sneg ---- */
const MAT_N = 10, matTex = (S, D, srgb) => { const t = new THREE.DataArrayTexture(D, S, S, MAT_N); t.format = THREE.RGBAFormat; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = S > 1 ? THREE.LinearMipmapLinearFilter : THREE.LinearFilter; t.generateMipmaps = S > 1; t.anisotropy = S > 1 ? 8 : 1; t.needsUpdate = true; void srgb; return t; };
const MATS = { c: { value: null }, n: { value: null }, k: { value: 0 }, load: null };
{ const a = new Uint8Array(MAT_N * 4), b = new Uint8Array(MAT_N * 4); for (let i = 0; i < MAT_N; i++) { a.set([168, 168, 168, 255], i * 4); b.set([128, 128, 215, 255], i * 4); } MATS.c.value = matTex(1, a); MATS.n.value = matTex(1, b); }
function loadMats(q, done) {
  if (MATS.load === q) return; MATS.load = q; const S = q > 7000 ? 1024 : 512;
  const get = async (n) => {
    const r = await fetch(`./mat/${n}${S}.webp`); if (!r.ok) throw new Error(n); const im = await createImageBitmap(await r.blob(), { colorSpaceConversion: "none", premultiplyAlpha: "none" }), D = new Uint8Array(S * S * 4 * MAT_N), c = makeCanvas(S, S), x = c.getContext("2d", { willReadFrequently: true });
    for (let i = 0; i < MAT_N; i++) { x.drawImage(im, 0, i * S, S, S, 0, 0, S, S); D.set(x.getImageData(0, 0, S, S).data, i * S * S * 4); await new Promise((o) => setTimeout(o, 0)); } if (im.close) im.close(); return D;
  };
  Promise.all([get("c"), get("n")]).then(([a, b]) => { if (MATS.load !== q) return; for (const t of [MATS.c.value, MATS.n.value]) t.dispose(); MATS.c.value = matTex(S, a); MATS.n.value = matTex(S, b); MATS.k.value = 1; MATS.snow = { S, n: b.subarray(6 * S * S * 4, 7 * S * S * 4) }; if (done) done(); }).catch(() => { MATS.load = null; });      // brez datotek ostane gladka barva
}
const MAT_GLSL = "precision highp sampler2DArray; uniform sampler2DArray uMc, uMn;\n", matU = (sh) => { sh.uniforms.uMc = MATS.c; sh.uniforms.uMn = MATS.n; };
function houseMaterial(vc) {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.86 });
  m.onBeforeCompile = (sh, r) => {
    vc.onBeforeCompile(sh, r); matU(sh);
    sh.vertexShader = "attribute vec2 aM; varying vec2 vM; varying vec3 vWn;\n" + sh.vertexShader.replace("#include <begin_vertex>", "#include <begin_vertex>\n vM = aM; vWn = mat3(modelMatrix) * normal;");
    sh.fragmentShader = MAT_GLSL + `varying vec2 vM; varying vec3 vWn; vec3 hN = vec3(0.0, 0.0, 1.0), hT, hB; float hR = 0.86;
      float hh(vec2 p){ vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
      float hv(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f); return mix(mix(hh(i), hh(i+vec2(1,0)), f.x), mix(hh(i+vec2(0,1)), hh(i+vec2(1,1)), f.x), f.y); }
      ` + sh.fragmentShader.replace("#include <color_fragment>", `#include <color_fragment>
      { int mt = int(vM.x + 0.5); vec3 wn = normalize(vWn); bool fl = abs(wn.y) > 0.8; vec2 rt = vec2(${Math.cos(PLZ.rot).toFixed(4)}, ${Math.sin(PLZ.rot).toFixed(4)});
        if (fl) { hT = vec3(rt.x, 0.0, -rt.y); hB = vec3(-rt.y, 0.0, -rt.x); } else { hT = normalize(vec3(wn.z, 0.0, -wn.x)); hB = normalize(cross(wn, hT)); }
        vec2 q = vec2(dot(vFxPos, hT), dot(vFxPos, hB));
        // plast in njena prava velikost v metrih
        vec2 L = mt == 1 ? (fl ? vec2(7.0, 1.5) : vec2(0.0, 1.57)) : mt == 2 ? vec2(3.0, 1.9) : mt == 3 ? vec2(5.0, 2.0) : mt == 4 ? vec2(6.0, 2.4) : mt == 5 ? (fl || wn.y < -0.2 ? vec2(1.0, 2.0) : vec2(4.0, 3.0)) : mt == 6 ? vec2(2.0, 1.8) : mt == 7 ? vec2(1.0, 2.0) : vec2(-1.0, 1.0);
        if (L.x >= 0.0) {
          vec3 uv = vec3(q.x / L.y, -q.y / L.y, L.x); vec3 dx = vec3(dFdx(uv.xy), 0.0), dy = vec3(dFdy(uv.xy), 0.0);
          vec3 c = pow(textureGrad(uMc, uv, dx.xy, dy.xy).rgb, vec3(2.2)) * 2.5, n = textureGrad(uMn, uv, dx.xy, dy.xy).rgb;
          hN = vec3(n.rg * 2.0 - 1.0, 1.0); hR = n.b;
          if (mt == 4) { c = mix(vec3(1.0), c, 0.12); hN.xy *= 0.8; hR = 0.62; vec2 s = vFxPos.xz + vFxPos.y * 0.5; c *= mix(vec3(0.92, 0.95, 1.0), vec3(1.0), hv(s * 0.8)); }
          else if (mt == 3) c = mix(vec3(1.0), c, 0.8) * (0.88 + 0.1 * hv(q * 0.6) + 0.07 * hv(q * vec2(5.0, 0.9)));
          else c *= 0.84 + 0.32 * hv(q * vec2(0.4, 0.55) + 5.0);
          diffuseColor.rgb = min(diffuseColor.rgb * c, vec3(0.97));
          if (mt == 6) { float sp = smoothstep(0.56, 0.66, hv(vFxPos.xz * 0.45) * 0.7 + hv(vFxPos.xz * 2.3) * 0.3 - (1.0 - c.g) * 0.05); vec3 u2 = vec3(vFxPos.xz * vec2(0.5, 0.5), 9.0); vec3 sn = texture(uMn, u2).rgb; diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.80, 0.85, 0.93) * mix(vec3(1.0), pow(texture(uMc, u2).rgb, vec3(2.2)) * 2.5, 0.5), sp); hN = mix(hN, vec3(sn.rg * 2.0 - 1.0, 1.0), sp); hR = mix(hR, 0.75, sp); }
        }
        if (mt != 4) diffuseColor.rgb *= mix(0.5, 1.0, smoothstep(0.0, 1.5, vM.y)); }`).replace("#include <roughnessmap_fragment>", "#include <roughnessmap_fragment>\n roughnessFactor = clamp(hR, 0.3, 1.0);").replace("#include <normal_fragment_maps>", `#include <normal_fragment_maps>
      if (dot(hN.xy, hN.xy) > 1e-5) { vec3 T = normalize((viewMatrix * vec4(hT, 0.0)).xyz), B = normalize((viewMatrix * vec4(hB, 0.0)).xyz); normal = normalize(normal * hN.z + (T * hN.x + B * hN.y) * 1.15); }`);
  };
  m.customProgramCacheKey = () => "house-v2"; return m;
}
/** Okna: zavese, temna soba, odsev neba in gora; ponoči sveti le del oken */
function paneMaterial(window) {
  const m = new THREE.MeshStandardMaterial({ color: 0x1b2533, roughness: 0.3, emissive: 0xffb35c, emissiveIntensity: 0 }); m.polygonOffset = true; m.polygonOffsetFactor = -3; m.polygonOffsetUnits = -6; void window;
  m.onBeforeCompile = (sh) => {
    sh.vertexShader = "attribute vec3 aW; varying vec3 vW; varying vec3 vPp; varying vec3 vPn;\n" + sh.vertexShader.replace("#include <begin_vertex>", "#include <begin_vertex>\n vW = aW; vPp = (modelMatrix * vec4(position, 1.0)).xyz; vPn = mat3(modelMatrix) * normal;");
    sh.fragmentShader = `varying vec3 vW; varying vec3 vPp; varying vec3 vPn; vec3 wRef; float wCur;
      float w1(float x){ float i = floor(x), f = fract(x); f = f*f*(3.-2.*f); return mix(fract(sin(i * 91.7) * 4375.5), fract(sin((i + 1.) * 91.7) * 4375.5), f); }
      ` + sh.fragmentShader.replace("#include <color_fragment>", `#include <color_fragment>
      { vec2 u = vW.xy; float s = vW.z, wd = 0.16 + 0.16 * fract(s * 7.0), e = min(u.x, 1.0 - u.x); wCur = step(0.22, s) * (1.0 - smoothstep(wd, wd + 0.03, e + 0.05 * sin(u.y * 3.0))); wCur = max(wCur, step(0.86, s) * step(0.45, u.y));
        float fold = 0.72 + 0.28 * sin(u.x * 95.0 + sin(u.y * 4.0)); vec3 room = mix(vec3(0.028, 0.03, 0.036), vec3(0.075, 0.062, 0.05), smoothstep(0.0, 0.5, u.y) * fract(s * 13.0));
        diffuseColor.rgb = mix(room, vec3(0.50, 0.48, 0.44) * fold, wCur) * mix(1.0, 0.35, smoothstep(0.86, 1.0, u.y));
        vec3 n = normalize(vPn), v = normalize(vPp - cameraPosition), r = reflect(v, n); r = normalize(r + vec3(0.0, (fract(s * 31.0) - 0.5) * 0.05, 0.0)); float az = atan(r.x, r.z), mh = 0.05 + 0.13 * w1(az * 5.0 + 3.0) + 0.05 * w1(az * 17.0);
        vec3 sky = mix(vec3(0.62, 0.74, 0.92), vec3(0.16, 0.34, 0.74), smoothstep(0.05, 0.7, r.y)); wRef = r.y > mh ? sky : mix(vec3(0.24, 0.29, 0.36), vec3(0.72, 0.79, 0.9), smoothstep(mh - 0.02, mh - 0.16, r.y)); float fr = 0.16 + 0.84 * pow(1.0 - clamp(-dot(v, n), 0.0, 1.0), 4.0); wRef *= fr; diffuseColor.rgb *= 1.0 - fr * 0.7; }`)
        .replace("#include <emissivemap_fragment>", `{ float nt = clamp(max(emissive.r, max(emissive.g, emissive.b)) / 1.5, 0.0, 1.0), lit = step(0.42, fract(vW.z * 5.3)); totalEmissiveRadiance *= lit * mix(0.55 + 0.45 * vW.y, 0.75, wCur) * mix(1.0, 0.24, smoothstep(40.0, 330.0, length(vViewPosition))); totalEmissiveRadiance += wRef * 0.85 * (1.0 - nt); }`);
  };
  m.customProgramCacheKey = () => "pane-v1"; return m;
}
