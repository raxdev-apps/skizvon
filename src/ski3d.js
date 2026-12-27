const __ski3d = (() => {
/* =====================================================================
   ALPINE TYCOON 3.0 — ski3d.js
   3D smučanje v 3. osebi po isti gori, ki jo igralec gradi
   (po vzoru Grand Mountain Adventure 2).
   ---------------------------------------------------------------------
   - 3D smučar (smuči, palice, čelada, očala, nagib v zavojih, počep)
   - fizika drsenja po terenu: naklon iz grad(), robljenje (carving),
     zdrsavanje in zaviranje, trenje glede na podlago in utrjenost proge
   - slalomska vrata, Big Air skakalnice, kovanci, start in cilj
   - triki v zraku: 360/540/720, salto naprej/nazaj, grab
   - freeride izven proge, trki z drevesi, skalami, stebri in objekti
   - upravljanje: tipkovnica (puščice/WASD, presledek), dotik
     (#joystick + #btnJump/#btnTuck/#btnBrake), igralni plošček

   UPORABA (main.js):
     const ski = new SkiMode(world, sim, { onExit: () => ui.showBuild() });
     ski.start(pisteId);                      // brez id → najdaljša proga
     // v zanki pred world.render():
     if (ski.active) ski.update(dt);
   ===================================================================== */


const { hM, coreW, coreSmooth, grad, surfaceAt, rockiness, inside, planLiftLine } = __terrain;
const { SKI_FX, PLZ, plzK, plzAt, CLINIC, reliefAt, RELIEF_GLSL, reliefU } = __world3d;
const { SKI, TRICKS, LIFT_TYPES, DIFFICULTIES, WEATHER, GAME, t, fmtMoney, fmtRaceTime, getLanguage } = __data;

/* =====================================================================
   1. POMOČNIKI
   ===================================================================== */
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const lerp = (a, b, k) => a + (b - a) * k;
const TAU = Math.PI * 2;
const G = SKI.gravity || 9.81;

const _v1 = new THREE.Vector3();
const _v2 = new THREE.Vector3();
const _v3 = new THREE.Vector3();
const _n = new THREE.Vector3();
const _f = new THREE.Vector3();
const _q = new THREE.Quaternion();
const _q2 = new THREE.Quaternion();
const _m4 = new THREE.Matrix4();
const _e = new THREE.Euler();
const _up = new THREE.Vector3(0, 1, 0);
const _zero = new THREE.Matrix4().makeScale(0, 0, 0);

const GRIP = { groomed: 7.5, ice: 4.0, offpiste: 4.5, powder: 3.4 };
const SURFACE_FRICTION = Object.assign({ groomed: 0.045, powder: 0.09, ice: 0.025, offpiste: 0.12 }, SKI.friction || {});

function makeCanvas(w, h) {
  if (typeof document === "undefined") return null;
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  return c;
}

function textTexture(text, bg, fg, w = 512, h = 128) {
  const c = makeCanvas(w, h);
  if (!c) return null;
  const ctx = c.getContext("2d");
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);
  ctx.fillStyle = fg;
  ctx.font = `bold ${Math.round(h * 0.62)}px sans-serif`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(text, w / 2, h / 2 + 4);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function colored(geo, hex) {
  const g = geo.index ? geo.toNonIndexed() : geo;
  const n = g.attributes.position.count;
  const col = new Float32Array(n * 3);
  const c = new THREE.Color(hex);
  for (let i = 0; i < n; i++) { col[i * 3] = c.r; col[i * 3 + 1] = c.g; col[i * 3 + 2] = c.b; }
  g.setAttribute("color", new THREE.BufferAttribute(col, 3));
  if (g.attributes.uv) g.deleteAttribute("uv");
  return g;
}

function placed(geo, hex, x, y, z, rx = 0, ry = 0, rz = 0) {
  const g = colored(geo, hex);
  _m4.compose(_v1.set(x, y, z), _q.setFromEuler(_e.set(rx, ry, rz)), _v2.set(1, 1, 1));
  g.applyMatrix4(_m4);
  return g;
}

function merge(list) {
  let n = 0;
  for (const g of list) n += g.attributes.position.count;
  const pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), col = new Float32Array(n * 3);
  let o = 0;
  for (const g of list) {
    pos.set(g.attributes.position.array, o * 3);
    nor.set(g.attributes.normal.array, o * 3);
    col.set(g.attributes.color.array, o * 3);
    o += g.attributes.position.count;
    g.dispose();
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute("position", new THREE.BufferAttribute(pos, 3));
  out.setAttribute("normal", new THREE.BufferAttribute(nor, 3));
  out.setAttribute("color", new THREE.BufferAttribute(col, 3));
  out.computeBoundingSphere();
  return out;
}

/* =====================================================================
   1b. SNEŽNA POVRŠINA: gladek teren, mikrorelief, podatki o progi
   ===================================================================== */
const hash2 = (i, j) => { let h = Math.imul(i, 374761393) + Math.imul(j, 668265263); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
function vnoise(x, z) {
  const i = Math.floor(x), j = Math.floor(z);
  let u = x - i, v = z - j;
  u = u * u * u * (u * (u * 6 - 15) + 10); v = v * v * v * (v * (v * 6 - 15) + 10);
  const a = hash2(i, j), b = hash2(i + 1, j), c = hash2(i, j + 1), e = hash2(i + 1, j + 1);
  return (a + (b - a) * u + (c - a) * v + (a - b - c + e) * u * v) * 2 - 1;
}
const sstep = (a, b, x) => { const k = clamp((x - a) / (b - a), 0, 1); return k * k * (3 - 2 * k); };

function raceW(C, x, z) { if (!C || !C.race) return 0; const fx = (x - C.x0) / C.s, fz = (z - C.z0) / C.s, i = Math.floor(fx), j = Math.floor(fz); if (i < 0 || j < 0 || i >= C.nx - 1 || j >= C.nz - 1) return 0; const u = fx - i, v = fz - j, k = j * C.nx + i, R = C.race; return (R[k] * (1 - u) + R[k + 1] * u) * (1 - v) + (R[k + C.nx] * (1 - u) + R[k + C.nx + 1] * u) * v; }
class SkiSurface {
  constructor(d, pistes) {
    this.d = d;
    this.cell = 24;
    this.setPistes(pistes);
  }

  /** Prostorski indeks segmentov vseh zgrajenih prog */
  setPistes(pistes) {
    this.grid = new Map();
    this.list = [...pistes.values()].filter((p) => p.diff !== "freeride" && !(p.data && p.data.wip && !p.data.up));
    const c = this.cell;
    this.seg = this.list.map((p) => { const n = p.points.length - 1, S = new Float64Array(n * 5); for (let s = 0; s < n; s++) { const a = p.points[s], b = p.points[s + 1], dx = b.x - a.x, dz = b.z - a.z; S.set([a.x, a.z, dx, dz, dx * dx + dz * dz || 1], s * 5); } return S; });
    this.list.forEach((p, pi) => {
      const pad = p.width * 0.5 + (this.d.map && this.d.map.areaAt ? 44 : 16);
      for (let s = 0; s < p.points.length - 1; s++) {
        const a = p.points[s], b = p.points[s + 1];
        const i0 = Math.floor((Math.min(a.x, b.x) - pad) / c), i1 = Math.floor((Math.max(a.x, b.x) + pad) / c);
        const j0 = Math.floor((Math.min(a.z, b.z) - pad) / c), j1 = Math.floor((Math.max(a.z, b.z) + pad) / c);
        for (let i = i0; i <= i1; i++) for (let j = j0; j <= j1; j++) {
          const key = i * 100003 + j;
          let l = this.grid.get(key);
          if (!l) this.grid.set(key, (l = []));
          l.push(pi, s);
        }
      }
    });
  }

  /** Najbližja proga: { p, off, along, k (1 = urejeno, 0 = zunaj) } ali null */
  query(x, z, out) {
    const l = this.grid.get(Math.floor(x / this.cell) * 100003 + Math.floor(z / this.cell));
    if (!l) return null;
    let best = Infinity, r = null;
    for (let q = 0; q < l.length; q += 2) {
      const p = this.list[l[q]], s = l[q + 1];
      const E = this.seg[l[q]], o = s * 5, X = x - E[o], Z = z - E[o + 1], dx = E[o + 2], dz = E[o + 3], l2 = E[o + 4];
      const tr = (X * dx + Z * dz) / l2, t = tr < 0 ? 0 : tr > 1 ? 1 : tr, ex = X - dx * t, ez = Z - dz * t, rel = Math.sqrt(ex * ex + ez * ez) - p.width * 0.5;
      if (rel < best) {
        best = rel;
        r = out || {};
        r.p = p; r.idx = s;
        r.off = (X * -dz + Z * dx) / Math.sqrt(l2);
        r.over = (s === 0 && tr < 0 ? -tr : s === p.points.length - 2 && tr > 1 ? tr - 1 : 0) * Math.sqrt(l2);
        r.along = p.cum[s] + (p.cum[s + 1] - p.cum[s]) * t;
        r.rel = rel;
      }
    }
    if (!r) return null;
    r.area = 0;
    if (this.d.core && best < 40 && plzK(x, z) < 1.12) { if (best > 14) return null; r.k = 0; return r; }   // pohojen sneg na terasi
    if (best > -3 && best < 40 && this.d.map && this.d.map.areaAt) {   // resnična urejena površina med progami
      const A = this.d.map.areaAt, f = (A(x, z) + A(x + 3, z) + A(x - 3, z) + A(x, z + 3) + A(x, z - 3)) / 5;
      if (f > 0.1) { r.area = sstep(0.1, 0.8, f) * (1 - sstep(24, 40, best)); r.k = Math.max((1 - sstep(-1.5, 2.5, best)) * (1 - sstep(0.5, 7, r.over)), r.area); return r; }
    }
    if (best > 14) return null;
    r.k = (1 - sstep(-1.5, 2.5, best)) * (1 - sstep(0.5, 7, r.over));
    return r;
  }

  /** Zvezni teren (kubični B-zlepek, C2) namesto trikotnih ploskev */
  smooth(x, z) {
    const C = this.d.core;
    if (C) {
      const w = coreW(C, x, z);
      if (w >= 1) return coreSmooth(C, x, z) + reliefAt(C, x, z);
      if (w > 0) { const f = this._far(x, z); return f + (coreSmooth(C, x, z) + reliefAt(C, x, z) - f) * w; }
    }
    return this._far(x, z);
  }

  _far(x, z) {
    const d = this.d, N = d.N, H = d.heights;
    const fx = clamp((x + d.half) / d.cell, 0, N - 1.001), fz = clamp((z + d.half) / d.cell, 0, N - 1.001);
    const i = fx | 0, j = fz | 0, u = fx - i, v = fz - j;
    const u2 = u * u, u3 = u2 * u, v2 = v * v, v3 = v2 * v;
    const U0 = (1 - 3 * u + 3 * u2 - u3) / 6, U1 = (3 * u3 - 6 * u2 + 4) / 6, U2 = (-3 * u3 + 3 * u2 + 3 * u + 1) / 6, U3 = u3 / 6;
    const V = [(1 - 3 * v + 3 * v2 - v3) / 6, (3 * v3 - 6 * v2 + 4) / 6, (-3 * v3 + 3 * v2 + 3 * v + 1) / 6, v3 / 6];
    const a = i > 0 ? i - 1 : 0, c = i + 1 < N ? i + 1 : N - 1, e = i + 2 < N ? i + 2 : N - 1;
    let s = 0;
    for (let q = 0; q < 4; q++) {
      const r = clamp(j - 1 + q, 0, N - 1) * N;
      s += V[q] * (H[r + a] * U0 + H[r + i] * U1 + H[r + c] * U2 + H[r + e] * U3);
    }
    return s;
  }

  /** Valovi, grbine in nametan sneg (m) */
  micro(x, z, info) {
    const rw = raceW(this.d.core, x, z); if (rw > 0.999) return 0; if (rw > 0) return this._micro1(x, z, info) * (1 - rw); return this._micro1(x, z, info);
  }
  _micro1(x, z, info) {
    if (this.d.core) { const k = plzK(x, z); if (k < 1.5) return k < 1.15 ? 0 : this._micro(x, z, info) * sstep(1.15, 1.5, k); }
    return this._micro(x, z, info);
  }

  _micro(x, z, info) {
    const off = (0.34 * vnoise(x / 15, z / 15) + 0.15 * vnoise(x / 6.5 + 9, z / 6.5)) * (this.d.core && this.d.core.R ? 0.35 : 1);      // s pravim lidarjem umetnih valov skoraj ne rabimo
    if (!info) return off;
    if (info.p.mounds || info.p.field) return this._micro0(info, off) + this.pile(info);
    return this._micro0(info, off);
  }

  /** Kupi iz snežnih topov: mirni (seznam) ali tisti, ki jih ravno riva ratrak (mreža) */
  pile(info) {
    const p = info.p, F = p.field, a = info.along, o = info.off; let s = 0;
    if (F && a > F.a0 && a < F.a1) { const u = (a - F.a0) / F.c - 0.5, v = (o + F.W / 2) / F.c - 0.5, i = Math.floor(u), j = Math.floor(v); if (j < -1 || j >= F.nv) return 0; const g = (x, y) => (x < 0 || y < 0 || x >= F.nu || y >= F.nv ? 0 : F.h[x * F.nv + y]), fu = u - i, fv = v - j; return (g(i, j) * (1 - fv) + g(i, j + 1) * fv) * (1 - fu) + (g(i + 1, j) * (1 - fv) + g(i + 1, j + 1) * fv) * fu; }
    if (p.mounds) for (const m of p.mounds) { const d = ((m.a - a) ** 2 + (m.o - o) ** 2) / (m.r * m.r); if (d < 1) s += m.h * (1 - d) ** 2; }
    return s;
  }

  _micro0(info, off) {
    const p = info.p, q = clamp(p.quality === undefined ? 1 : p.quality, 0, 1);
    const roll = 0.24 * vnoise(info.along / 34 + 3, info.off / 46);
    const mog = Math.max(0, 0.62 - q) * 0.5 * Math.sin(info.along * 0.95 + Math.sin(info.off * 0.9) * 1.3) * Math.sin(info.off * 0.95);
    const berm = (1 - (info.area || 0)) * 0.2 * Math.exp(-(((info.rel - 1.6) / 1.7) ** 2));
    return lerp(off, roll + mog, info.k) + berm;
  }

  height(x, z) { return this.smooth(x, z) + this.micro(x, z, this.query(x, z, SkiSurface.tmp)); }
}
SkiSurface.tmp = {};

/* =====================================================================
   1c. PODROBNA ZAPLATA SNEGA okoli smučarja (≈2 m mreža, rez v terenu)
   ===================================================================== */
class SnowPatch {
  constructor(world, surface, tracks) {
    this.w = world; this.s = surface; this.d = world.d;
    const d = this.d;
    this.sub = Math.max(3, Math.round(d.cell / 2.1));
    this.nc = Math.max(6, 2 * Math.round(190 / d.cell));
    this.n = this.nc * this.sub + 1;
    this.group = new THREE.Group();
    this.uSki = { value: new THREE.Vector3() }; this.uCond = { value: new THREE.Vector4() }; this.uCatO = { value: new THREE.Vector4() }; this.uCatT = { value: null };
    this.mat = this._material(tracks);
    this.bufs = [this._mesh(), this._mesh()];
    this.cur = -1;
    this.job = null;
    if (tracks) this._fineMesh(tracks, tracks.res >= 2048);
  }

  _mesh() {
    const n = this.n, g = new THREE.BufferGeometry();
    for (const [k, c] of [["position", 3], ["normal", 3], ["uv", 2], ["aG", 4]]) g.setAttribute(k, new THREE.BufferAttribute(new Float32Array(n * n * c), c).setUsage(THREE.DynamicDrawUsage));
    const idx = new Uint32Array((n - 1) * (n - 1) * 6);
    let o = 0; const tiles = [], T = Math.ceil((n - 1) / 8);      // 8 × 8 kosov: kar je za kamero, se ne riše
    for (let tj = 0; tj < n - 1; tj += T) for (let ti = 0; ti < n - 1; ti += T) { const s0 = o; for (let j = tj; j < Math.min(n - 1, tj + T); j++) for (let i = ti; i < Math.min(n - 1, ti + T); i++) {
      const a = j * n + i, b = a + 1, c = a + n, e = c + 1;
      idx[o++] = a; idx[o++] = c; idx[o++] = b; idx[o++] = b; idx[o++] = c; idx[o++] = e;
    } tiles.push({ s: s0, c: o - s0, k: Math.min(n - 1, tj + (T >> 1)) * n + Math.min(n - 1, ti + (T >> 1)) }); }
    g.setIndex(new THREE.BufferAttribute(idx, 1)); g.addGroup(0, o, 0);
    const m = new THREE.Mesh(g, [this.mat]); m.userData.tiles = tiles; m.userData.r = T * this.d.cell / this.sub * 0.75 + 12;
    m.receiveShadow = true; m.frustumCulled = false; m.visible = false;
    this.group.add(m);
    return m;
  }

  _material(tracks, fine) {
    const w = this.w;
    const mat = new THREE.MeshStandardMaterial({ map: w._layerTexture(), normalMap: w.tex.snowDetail, normalScale: new THREE.Vector2(0.28, 0.28), roughness: 0.88, metalness: 0 });
    const U = {
      uSki: this.uSki, uCond: this.uCond, uCatO: this.uCatO, uCatT: this.uCatT, uTrk: { value: tracks ? tracks.rt.texture : null }, uTrkL: { value: tracks ? tracks.L : 1 }, uTrkE: { value: tracks ? tracks.L / tracks.res : 1 },
      uGr: { value: snowGrain() }, uUs: { value: snowUsed() }, uSunV: w.terrainUniforms.uSunDirView, uSunC: w.terrainUniforms.uSunCol
    };
    this.uCutF = this.uCutF || { value: new THREE.Vector4(1, 1, 0, 0) };
    mat.defines = { ...(mat.defines || {}), TRK_D: "0.5" };
    if (fine) mat.defines.FINE = 1;
    mat.onBeforeCompile = (sh) => {
      Object.assign(sh.uniforms, U, fine ? this.fineU : { uCutF: this.uCutF }); reliefU(sh);
      if (fine) sh.vertexShader = `varying vec4 vG; varying vec3 vW; uniform sampler2D uFH, uFG, uTrk; uniform vec4 uFO; uniform float uFS, uTrkL;
        vec4 triS(sampler2D t, vec2 p){ vec2 q = (p - uFO.xy) / uFO.z, i = floor(q), f = q - i; ivec2 a = ivec2(clamp(i, vec2(0.0), vec2(uFO.w - 2.0)));
          vec4 A = texelFetch(t, a, 0), B = texelFetch(t, a + ivec2(1, 0), 0), C = texelFetch(t, a + ivec2(0, 1), 0), D = texelFetch(t, a + ivec2(1, 1), 0);
          return f.x + f.y < 1.0 ? A + (B - A) * f.x + (C - A) * f.y : D + (C - D) * (1.0 - f.x) + (B - D) * (1.0 - f.y); }
        ` + sh.vertexShader
        .replace("#include <uv_vertex>", `vec2 wp = position.xz + vec2(modelMatrix[3][0], modelMatrix[3][2]);
          vec4 fh = triS(uFH, wp); vG = triS(uFG, wp);
          vec2 uvF = vec2(wp.x / uFS + 0.5, 0.5 - wp.y / uFS);
          #define uv uvF
          #include <uv_vertex>
          #undef uv`)
        .replace("#include <beginnormal_vertex>", "vec3 objectNormal = normalize(fh.yzw);")
        .replace("#include <begin_vertex>", `vec2 tr = vec2(0.0); for (int q = 0; q < 9; q++) tr += texture2D(uTrk, (wp + (vec2(float(q % 3), float(q / 3)) - 1.0) * 0.085) / uTrkL).rg / 9.0;
          vec2 eg = 1.0 - smoothstep(vec2(FINE_H - 1.6), vec2(FINE_H - 0.3), abs(position.xz));
          float dig = (tr.g * (1.0 - tr.r) * 0.42 - tr.r) * TRK_D * eg.x * eg.y * smoothstep(0.025, 0.11, tr.r);
          vec3 transformed = vec3(position.x, fh.x + dig, position.z); vW = vec3(wp.x, transformed.y, wp.y);`);
      else sh.vertexShader = "attribute vec4 aG;\nvarying vec4 vG;\nvarying vec3 vW;\n" + sh.vertexShader.replace("#include <begin_vertex>", "#include <begin_vertex>\n  vG = aG; vW = (modelMatrix * vec4(position, 1.0)).xyz;");
      sh.fragmentShader = RELIEF_GLSL + `vec3 relN; float relK; float gx, catR; vec4 catM; uniform vec4 uCatO; uniform sampler2D uCatT; uniform vec3 uSki; uniform vec4 uCond; uniform sampler2D uTrk; uniform float uTrkL, uTrkE; uniform sampler2D uGr, uUs; uniform vec3 uSunV; uniform vec3 uSunC;
        varying vec4 vG; varying vec3 vW;
        #ifndef FINE
        uniform vec4 uCutF;
        #endif
        vec4 gA, gB, uS; vec3 trk; float cPh, cFw, cK, trkBump;
        float trkH(vec2 p){ vec2 t = texture2D(uTrk, p / uTrkL).rg; return t.g * (1.0 - t.r) * 0.42 - t.r; }
        float skH(vec2 p){ vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
        float skFade(vec4 c, float nl){ vec2 e = abs(c.xy / c.w - 0.5); return (1.0 - smoothstep(0.3, 0.49, max(e.x, e.y))) * smoothstep(0.06, 0.24, nl); }
        float skN(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f); return mix(mix(skH(i), skH(i+vec2(1,0)), f.x), mix(skH(i+vec2(0,1)), skH(i+vec2(1,1)), f.x), f.y); }
      ` + sh.fragmentShader
        .replace("#include <map_fragment>", `
          #ifndef FINE
          if (vW.x > uCutF.x && vW.x < uCutF.z && vW.z > uCutF.y && vW.z < uCutF.w) discard;
          #endif
          gx = vG.x; catR = 0.0; catM = vec4(0.0);
          if (uCatO.w > 0.5) { vec2 cu = (vW.xz - uCatO.xy) * uCatO.z + 0.5; if (cu.x > 0.0 && cu.y > 0.0 && cu.x < 1.0 && cu.y < 1.0) { catM = texture2D(uCatT, cu); catR = catM.b * (1.0 - catM.r); gx = mix(gx, 0.1, catR); gx = mix(gx, 1.0, catM.r); } }
          float sDist = length(vW.xz - uSki.xz);
          float sNear = 1.0 - smoothstep(55.0, 175.0, sDist);
          vec2 tD = abs(vW.xz - uSki.xz);
          float tK = 1.0 - smoothstep(0.36 * uTrkL, 0.46 * uTrkL, max(tD.x, tD.y)) ; tK *= 1.0 - catM.r;
          vec3 baseC = texture2D(map, vMapUv).rgb;
          gA = texture2D(uGr, vW.xz * 0.61); gB = texture2D(uGr, vW.xz * 0.083 + 0.37); vec4 gC = texture2D(uGr, vW.xz * 0.0091 + 0.11);
          float onP = gx * (1.0 - vG.w), fr = max(uCond.z, 0.0);
          vec3 snowC = mix(vec3(0.775, 0.83, 0.915), vec3(0.895, 0.92, 0.955), clamp(gC.b * 0.55 + gB.b * 0.35 + gA.b * 0.1, 0.0, 1.0));
          baseC *= 0.93; relN = reliefN(vW.xz, vec3(0.0, 1.0, 0.0)); relK = (1.0 - 0.75 * gx) * uRel;
          baseC = mix(baseC, snowC, sNear * 0.95 * (1.0 - vG.w));
          float nearK = 1.0 - smoothstep(30.0, 120.0, sDist);
          // sledi drugih smučarjev: na urejeni progi zareze robnikov, v novem snegu skoraj nič
          vec2 pU = vec2(vG.y * 9.0 / 12.0, vG.z * 18.0 / 48.0); uS = texture2D(uUs, pU); float usK = gx * (1.0 - uCond.w * smoothstep(0.90, 0.99, vG.x)) * (1.0 - 0.7 * fr) * smoothstep(0.30, 0.56, gB.b * 0.5 + gC.b * 0.5) * (1.0 - catM.r);
          trk = texture2D(uTrk, vW.xz / uTrkL).rgb * tK;
          // rebra ratraka na 6 cm; kar je manjše od pike, izgine namesto da migota
          float acr = vG.y * 9.0 + (gC.b - 0.5) * 0.12; cPh = acr / 0.06 * 6.28318; cFw = fwidth(acr) / 0.06; cK = gx * (1.0 - 0.8 * fr) * (1.0 - 0.45 * uCond.y) * (1.0 - trk.b) * (1.0 - 0.75 * usK * uS.a) * (0.55 + 0.75 * gB.b) * max(1.0, 1.6 * catM.r);
          float cV = 1.0 - smoothstep(0.22, 0.62, cFw), band = texture2D(uGr, vec2(acr * 0.19, vG.z * 0.02)).b - 0.5, band2 = texture2D(uGr, vec2(acr * 0.045, vG.z * 0.011) + 0.5).b - 0.5, seam = 1.0 - smoothstep(0.03, 0.11, abs(fract(acr / 4.6) - 0.5) * 4.6);
          baseC *= 1.0 + cK * (0.10 * cos(cPh) * cV + (0.20 * band + 0.13 * band2) * (1.0 - smoothstep(60.0, 170.0, sDist))) - cK * seam * 0.10 * nearK;
          baseC *= 1.0 + ((gB.b - 0.5) * 0.10 + (gA.b - 0.5) * 0.09) * nearK;
          baseC *= mix(vec3(1.0), mix(vec3(0.52, 0.65, 0.88), vec3(1.09), smoothstep(0.30, 0.62, uS.b)), usK * 0.9 * (1.0 - smoothstep(60.0, 150.0, sDist)));
          float iceK = uCond.x < 0.01 ? 0.0 : uCond.x * mix(0.42, 1.0, smoothstep(-0.45, 0.2, sin(vW.x * 0.071 + sin(vW.z * 0.053) * 1.7) * sin(vW.z * 0.083 + sin(vW.x * 0.047) * 1.3))) * (0.8 + 0.2 * skN(vW.xz * 0.7)) * (1.0 - vG.w) * (1.0 - smoothstep(160.0, 260.0, sDist));
          // lastna sled: zglajeno dno je modrikasto, nasuti rob je svež in bel
          float tDeep = 1.0 - exp(-trk.r * 7.0); trkBump = trk.g * (1.0 - tDeep);
          baseC *= mix(vec3(1.0), vec3(0.56, 0.70, 0.90), tDeep * 0.62);
          baseC *= 1.0 - trk.b * 0.055 * (1.0 - tDeep);
          baseC += trkBump * 0.2;
          baseC = mix(baseC, vec3(0.085, 0.215, 0.36) * (0.70 + 0.3 * skN(vW.xz * vec2(0.5, 2.3))) + 0.07 * smoothstep(0.88, 0.97, 1.0 - abs(skN(vW.xz * 0.8) - 0.5) * 2.0), iceK * 0.8);
          baseC *= mix(vec3(1.0), vec3(0.70, 0.725, 0.73) * (0.93 + 0.09 * skN(vW.xz * 0.35)), uCond.y);
          baseC = mix(baseC, baseC * vec3(1.05, 1.045, 1.03), uCond.z);
          if (catR > 0.01) { float lum = skN(vW.xz * 0.75) * 0.55 + skN(vW.xz * 2.3 + 4.0) * 0.45; baseC *= 1.0 - catR * (0.1 + 0.3 * smoothstep(0.35, 0.75, lum)); }
          baseC += catM.g * 0.1;
          baseC *= mix(vec3(1.0), reliefTone(vW.xz, relN, uSunV, 1.0) * mix(vec3(1.0), vec3(0.76, 0.82, 0.92), clamp(relCav, 0.0, 1.0)), relK);
          diffuseColor.rgb = baseC;`)
        .replace("#include <roughnessmap_fragment>", "#include <roughnessmap_fragment>\n          roughnessFactor = mix(roughnessFactor, 0.12, iceK * 0.92); roughnessFactor = mix(roughnessFactor, 0.55, uCond.y * 0.7); roughnessFactor = mix(roughnessFactor, 0.5, trk.b * 0.7 + usK * uS.a * 0.25);")
        .replace("#include <lights_fragment_begin>", THREE.ShaderChunk.lights_fragment_begin.replace(/\? getShadow\( directionalShadowMap\[ i \],([^;]*)\) : 1\.0;/, "? mix( 1.0, getShadow( directionalShadowMap[ i ],$1), skFade( vDirectionalShadowCoord[ i ], dot( normalize( vNormal ), directLight.direction ) ) ) : 1.0;"))
        .replace("#include <normal_fragment_begin>", "#include <normal_fragment_begin>\n if (relK > 0.01) { normal = normalize(mix(normal, (viewMatrix * vec4(relN, 0.0)).xyz, 0.7 * relK)); nonPerturbedNormal = normal;\n#ifdef USE_NORMALMAP_TANGENTSPACE\n tbn[2] = normal;\n#endif\n }")
        .replace("#include <normal_fragment_maps>", `#include <normal_fragment_maps>
          {
            float nk = 1.0 - smoothstep(7.0, 34.0, sDist), wet = 1.0 - 0.6 * uCond.y, sm = 1.0 - 0.8 * trk.b;
            vec2 gn = (gA.rg - 0.5) * (0.30 + 0.3 * trkBump + 0.25 * uCond.z) * nk * sm + (gB.rg - 0.5) * 0.34 * (1.0 - smoothstep(30.0, 150.0, sDist)) * (1.0 - 0.6 * iceK);
            normal = normalize(normal + (viewMatrix * vec4(gn.x, 0.0, gn.y, 0.0)).xyz * wet);
            if (gx > 0.01) {
              mat3 tf = getTangentFrame(-vViewPosition, nonPerturbedNormal, vec2(vG.y * 9.0, vG.z * 18.0)); float cV = 1.0 - smoothstep(0.22, 0.62, cFw);
              vec2 un = (uS.rg - 0.5) * 2.7 * usK * (1.0 - 0.6 * min(iceK, 1.0)) * (1.0 - smoothstep(35.0, 110.0, sDist)); un.x += cK * (0.62 * sin(cPh) * cV + 0.45 * (texture2D(uGr, vec2(vG.y * 1.71, vG.z * 0.02)).r - 0.5)) * (1.0 - 0.92 * min(iceK, 1.0));
              normal = normalize(normal + tf[0] * un.x + tf[1] * un.y);
            }
          }
          if (catR > 0.02) {      // razvožen, grudast sneg pred ratrakom
            vec2 pL = vW.xz; float eL = 0.09, k0 = 1.0 - smoothstep(35.0, 110.0, sDist);
            vec2 gL = vec2(skN((pL + vec2(eL, 0.)) * 1.5) - skN((pL - vec2(eL, 0.)) * 1.5), skN((pL + vec2(0., eL)) * 1.5) - skN((pL - vec2(0., eL)) * 1.5)) * 1.5 + vec2(skN((pL + vec2(eL, 0.)) * 4.1) - skN((pL - vec2(eL, 0.)) * 4.1), skN((pL + vec2(0., eL)) * 4.1) - skN((pL - vec2(0., eL)) * 4.1)) * 0.5;
            normal = normalize(normal - (viewMatrix * vec4(gL.x, 0.0, gL.y, 0.0)).xyz * catR * k0 * 1.1);
          }
          if (tK > 0.01) {
            float e = uTrkE * 1.4;
            vec2 gT = vec2(trkH(vW.xz + vec2(e, 0.)) - trkH(vW.xz - vec2(e, 0.)), trkH(vW.xz + vec2(0., e)) - trkH(vW.xz - vec2(0., e))) * TRK_D / (2.0 * e) * tK;
            normal = normalize(normal - (viewMatrix * vec4(gT.x, 0.0, gT.y, 0.0)).xyz);
          }`)
        .replace("#include <dithering_fragment>", `{
            // kristali: vsak ima svojo ploskvico, zato se med vožnjo prižigajo in ugašajo
            vec3 Vd = normalize(vViewPosition), Hd = normalize(uSunV + Vd); float vd = length(vViewPosition), gs = clamp(exp2(floor(log2(520.0 / vd))), 4.0, 64.0);
            vec2 gp = vW.xz * gs, gi = floor(gp); float h1 = skH(gi), h2 = skH(gi + 17.3), h3 = skH(gi + 41.7);
            vec3 fn = normalize(normal + (viewMatrix * vec4(h1 - 0.5, 0.0, h2 - 0.5, 0.0)).xyz * 1.5); float gl = pow(max(dot(fn, Hd), 0.0), 420.0) * step(0.72, h3) * smoothstep(0.46, 0.1, length(fract(gp) - 0.5)) * (1.0 - smoothstep(24.0, 70.0, vd)) * smoothstep(1.5, 4.0, vd);
            gl_FragColor.rgb += uSunC * mix(vec3(1.0), vec3(0.8 + 0.5 * h1, 1.0, 0.8 + 0.5 * h2), 0.6) * gl * 2.6 * (1.0 - 0.7 * uCond.y);
            gl_FragColor.rgb += uSunC * pow(max(dot(normal, Hd), 0.0), 14.0) * 0.05 * (1.0 + 2.0 * trk.b);
            if (iceK > 0.02) {      // led: nebo se zrcali, sonce se zablešči
              vec3 Vn = normalize(vViewPosition), wob = vec3(skN(vW.xz * 1.7) - 0.5, 0.0, skN(vW.xz * 1.7 + 19.0) - 0.5) * 0.10 + vec3(skN(vW.xz * 9.0) - 0.5, 0.0, skN(vW.xz * 9.0 + 3.0) - 0.5) * 0.05;
              vec3 In = normalize(normal + (viewMatrix * vec4(wob, 0.0)).xyz), Rw = inverseTransformDirection(reflect(-Vn, In), viewMatrix);
              float fr = 0.10 + 0.85 * pow(1.0 - max(dot(Vn, In), 0.0), 2.7), sg = max(dot(In, normalize(uSunV + Vn)), 0.0), sf = max(dot(In, normalize(normalize(vec3(uSunV.x * 0.3, 0.42, -0.9)) + Vn)), 0.0);
              vec3 sk = mix(vec3(0.74, 0.86, 1.0), vec3(0.24, 0.45, 0.86), smoothstep(0.03, 0.55, Rw.y));
              gl_FragColor.rgb = mix(gl_FragColor.rgb, sk * min(uSunC, vec3(1.0)), clamp(fr * iceK, 0.0, 0.82));
              gl_FragColor.rgb += uSunC * iceK * (pow(sg, 320.0) * 3.2 + pow(sg, 70.0) * 0.16 + (pow(sf, 420.0) * 2.4 + pow(sf, 60.0) * 0.34) * (0.35 + 0.9 * smoothstep(0.3, 0.75, skN(vW.xz * vec2(0.9, 0.5)))));
            }
          }
          #include <dithering_fragment>`);
    };
    if (fine) mat.defines.FINE_H = this.fineHalf.toFixed(3);
    mat.customProgramCacheKey = () => "ski-patch-v9" + (fine ? "f" : "");
    return mat;
  }

  /** Drobna mreža (≈13 cm): višina iz zaplate, vdolbine iz teksture sledi */
  _fineMesh(tracks, high) {
    const n = high ? 236 : 196, st = high ? 0.125 : 0.12, g = new THREE.BufferGeometry(), P = new Float32Array(n * n * 3), ix = new Uint32Array((n - 1) * (n - 1) * 6);
    for (let j = 0, k = 0; j < n; j++) for (let i = 0; i < n; i++, k += 3) { P[k] = (i - (n - 1) / 2) * st; P[k + 2] = (j - (n - 1) / 2) * st; }
    let o = 0;
    for (let j = 0; j < n - 1; j++) for (let i = 0; i < n - 1; i++) { const a = j * n + i; ix[o++] = a; ix[o++] = a + n; ix[o++] = a + 1; ix[o++] = a + 1; ix[o++] = a + n; ix[o++] = a + n + 1; }
    g.setAttribute("position", new THREE.BufferAttribute(P, 3)); g.setAttribute("normal", new THREE.BufferAttribute(new Float32Array(n * n * 3).fill(0).map((_, i) => (i % 3 === 1 ? 1 : 0)), 3)); g.setAttribute("uv", new THREE.BufferAttribute(new Float32Array(n * n * 2), 2));
    g.setIndex(new THREE.BufferAttribute(ix, 1));
    const tex = () => { const t = new THREE.DataTexture(new Float32Array(this.n * this.n * 4), this.n, this.n, THREE.RGBAFormat, THREE.FloatType); t.minFilter = t.magFilter = THREE.NearestFilter; t.needsUpdate = true; return t; };
    this.fH = tex(); this.fG = tex();
    this.fineHalf = (n - 1) / 2 * st; this.fineSt = st;
    this.fineU = { uFH: { value: this.fH }, uFG: { value: this.fG }, uFO: { value: new THREE.Vector4(0, 0, 1, this.n) }, uFS: { value: this.d.sizeM } };
    const m = this.fine = new THREE.Mesh(g, this._material(tracks, true));
    m.frustumCulled = false; m.receiveShadow = true; m.visible = false; m.renderOrder = 1;
    this.fineIx = [g.index, null]; this.fineN = n;
    this.group.add(m);
  }

  _fineSync() {
    const J = this.bufs[this.cur], A = J.geometry.attributes, h = this.fH.image.data, g = this.fG.image.data, P = A.position.array, N = A.normal.array, G4 = A.aG.array;
    for (let i = 0, c = this.n * this.n; i < c; i++) { h[i * 4] = P[i * 3 + 1]; h[i * 4 + 1] = N[i * 3]; h[i * 4 + 2] = N[i * 3 + 1]; h[i * 4 + 3] = N[i * 3 + 2]; }
    g.set(G4);
    this.fH.needsUpdate = this.fG.needsUpdate = true;
    this.fineU.uFO.value.set(P[0], P[2], this.d.cell / this.sub, this.n);
  }

  /** Nariši samo kose zaplate pred kamero */
  cull(cam) {
    const m = this.cur >= 0 && this.bufs[this.cur]; if (!m) return; const g = m.geometry, P = g.attributes.position.array, e = cam.matrixWorld.elements, c = cam.position, t = Math.tan(cam.fov * Math.PI / 360) * Math.max(1, cam.aspect), q = Math.hypot(1, t), r = m.userData.r; g.clearGroups(); let s = -1, n = 0;
    for (const T of m.userData.tiles) { const x = P[T.k * 3] - c.x, y = P[T.k * 3 + 1] - c.y, z = P[T.k * 3 + 2] - c.z, f = -(x * e[8] + y * e[9] + z * e[10]), h = Math.abs(x * e[0] + y * e[1] + z * e[2]); if (f > -r && h * 1 - f * t < r * q) { if (s >= 0 && s + n === T.s) n += T.c; else { if (s >= 0) g.addGroup(s, n, 0); s = T.s; n = T.c; } } }
    if (s >= 0) g.addGroup(s, n, 0);
  }

  _fineMove(x, z, ax, az) {
    this.lite = !!(this.world ? this.world._lite : SnowPatch.lite);
    if (!this.fine || this.cur < 0) return;
    const c = this.fineSt * 2, o = this.fineU.uFO.value, H = this.fineHalf, lim = (o.w - 1) * o.z;
    let fx = Math.round((x + ax * H * 0.28) / c) * c, fz = Math.round((z + az * H * 0.28) / c) * c;
    fx = clamp(fx, o.x + H + 0.1, o.x + lim - H - 0.1); fz = clamp(fz, o.y + H + 0.1, o.y + lim - H - 0.1);
    const L = this.lite ? 1 : 0; if (this.fine.geometry.index !== this.fineIx[L]) {      // lahki način: 25 cm mreža, senčenje še vedno iz teksture sledi
      if (L && !this.fineIx[1]) { const n = this.fineN, q = []; for (let j = 0; j < n - 1; j += 2) for (let i = 0; i < n - 1; i += 2) { const I = Math.min(i + 2, n - 1), J = Math.min(j + 2, n - 1), a = j * n + i, b = j * n + I, d = J * n + i, e = J * n + I; q.push(a, d, b, b, d, e); } this.fineIx[1] = new THREE.BufferAttribute(new Uint32Array(q), 1); }
      this.fine.geometry.setIndex(this.fineIx[L]);
    }
    this.fine.position.set(fx, 0, fz); this.fine.visible = true; this.fine.updateMatrixWorld();
    this.uCutF.value.set(fx - H + 0.02, fz - H + 0.02, fx + H - 0.02, fz + H - 0.02);
  }

  /** Začni gradnjo nove zaplate s središčem pri (x, z) */
  _begin(x, z) {
    const d = this.d, half = this.nc / 2;
    const ci = clamp(Math.round((x + d.half) / d.cell) - half, 0, d.N - 1 - this.nc);
    const cj = clamp(Math.round((z + d.half) / d.cell) - half, 0, d.N - 1 - this.nc);
    if (this.cur >= 0 && ci === this.ci && cj === this.cj) return;
    this.job = { ci, cj, row: 0, m: this.bufs[this.cur === 0 ? 1 : 0] };
  }

  _step(rows) {
    const J = this.job, d = this.d, n = this.n, st = d.cell / this.sub, S = this.s;
    const A = J.m.geometry.attributes, P = A.position.array, U = A.uv.array, G4 = A.aG.array;
    const x0 = -d.half + J.ci * d.cell, z0 = -d.half + J.cj * d.cell;
    const M = d.masks;
    const end = Math.min(n, J.row + rows), info = {};
    for (let j = J.row; j < end; j++) {
      const z = z0 + j * st;
      for (let i = 0; i < n; i++) {
        const x = x0 + i * st, k = j * n + i;
        const q = S.query(x, z, info);
        const edge = Math.min(i, j, n - 1 - i, n - 1 - j) / this.sub;
        let y = S.smooth(x, z) + S.micro(x, z, q);
        if (edge < 1.5) y = lerp(this.coarse(x, z), y, sstep(0, 1.5, edge));
        P[k * 3] = x; P[k * 3 + 1] = y; P[k * 3 + 2] = z;
        U[k * 2] = (x + d.half) / d.sizeM; U[k * 2 + 1] = 1 - (z + d.half) / d.sizeM;
        G4[k * 4] = q ? q.k * clamp(q.p.quality * 1.15, 0, 1) : 0;
        G4[k * 4 + 1] = q ? (q.off + q.p.width * 0.5) / 9 : 0;
        G4[k * 4 + 2] = q ? q.along / 18 : 0;
        G4[k * 4 + 3] = q && q.k > 0.5 ? 0 : M ? M.rock[Math.round((z + d.half) / d.cell) * d.N + Math.round((x + d.half) / d.cell)] / 255 : 0;
      }
    }
    J.row = end;
    if (end < n) return false;
    const Nn = A.normal.array;
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
      const k = j * n + i, l = i ? k - 1 : k, r = i < n - 1 ? k + 1 : k, u = j ? k - n : k, b = j < n - 1 ? k + n : k;
      const gx = (P[r * 3 + 1] - P[l * 3 + 1]) / ((r - l) * st), gz = (P[b * 3 + 1] - P[u * 3 + 1]) / (((b - u) / n) * st);
      const q = 1 / Math.sqrt(gx * gx + gz * gz + 1);
      Nn[k * 3] = -gx * q; Nn[k * 3 + 1] = q; Nn[k * 3 + 2] = -gz * q;
    }
    for (const a of Object.values(A)) { a.clearUpdateRanges(); a.needsUpdate = true; }
    // zamenjaj zaplati
    if (this.cur >= 0) this.bufs[this.cur].visible = false;
    this.cur = this.bufs.indexOf(J.m);
    J.m.visible = true;
    this.ci = J.ci; this.cj = J.cj;
    SKI_FX.rect.value.set(x0, z0, x0 + this.nc * d.cell, z0 + this.nc * d.cell);
    this.job = null;
    if (this.fine) this._fineSync();
    return true;
  }

  /** Popravi že zgrajeno zaplato okoli točke (ratrak je premaknil sneg) */
  poke(x, z, r) {
    if (this.cur < 0) return; const d = this.d, n = this.n, st = d.cell / this.sub, A = this.bufs[this.cur].geometry.attributes, P = A.position.array, N = A.normal.array, x0 = P[0], z0 = P[2], m = this.sub * 2, S = this.s, info = {};
    const i0 = clamp(Math.floor((x - r - x0) / st), m, n - 1 - m), i1 = clamp(Math.ceil((x + r - x0) / st), m, n - 1 - m), j0 = clamp(Math.floor((z - r - z0) / st), m, n - 1 - m), j1 = clamp(Math.ceil((z + r - z0) / st), m, n - 1 - m);
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) { const X = x0 + i * st, Z = z0 + j * st; P[(j * n + i) * 3 + 1] = S.smooth(X, Z) + S.micro(X, Z, S.query(X, Z, info)); }
    const H = this.fH && this.fH.image.data;
    for (let j = j0 - 1; j <= j1 + 1; j++) for (let i = i0 - 1; i <= i1 + 1; i++) { const k = j * n + i, gx = (P[k * 3 + 4] - P[k * 3 - 2]) / (2 * st), gz = (P[(k + n) * 3 + 1] - P[(k - n) * 3 + 1]) / (2 * st), q = 1 / Math.sqrt(gx * gx + gz * gz + 1); N[k * 3] = -gx * q; N[k * 3 + 1] = q; N[k * 3 + 2] = -gz * q; if (H) { H[k * 4] = P[k * 3 + 1]; H[k * 4 + 1] = N[k * 3]; H[k * 4 + 2] = q; H[k * 4 + 3] = N[k * 3 + 2]; } }
    for (const q of [A.position, A.normal]) { q.addUpdateRange((j0 - 1) * n * 3, (j1 - j0 + 3) * n * 3); q.needsUpdate = true; } if (H) this.fH.needsUpdate = true;
  }

  update(x, z, vx, vz, now) {
    this.uSki.value.set(x, 0, z);
    const d = this.d;
    if (now || this.cur < 0) { this.job = null; this._begin(x, z); if (this.job) this._step(1e9); return; }
    if (this.job) { const t = performance.now(); do this._step(2); while (this.job && performance.now() - t < 1.1); return; }      // po malem, da okvir nikoli ne zastane
    const cx = -d.half + (this.ci + this.nc / 2) * d.cell, cz = -d.half + (this.cj + this.nc / 2) * d.cell;
    const px = x + vx * 1.5, pz = z + vz * 1.5;
    if (Math.max(Math.abs(px - cx), Math.abs(pz - cz)) > Math.max(38, d.cell * 1.2)) this._begin(px, pz);
  }

  dispose() {
    for (const m of this.bufs) m.geometry.dispose();
    if (this.fine) { this.fine.geometry.dispose(); this.fine.material.dispose(); this.fH.dispose(); this.fG.dispose(); }
    this.mat.map = null; this.mat.normalMap = null; this.mat.dispose();
    SKI_FX.rect.value.set(1, 1, 0, 0);
  }
}

/* =====================================================================
   1d. SLEDI: globinska tekstura, ki se ovija okoli smučarja
   ===================================================================== */
class TrackField {
  constructor(renderer, high) {
    this.r = renderer;
    this.L = high ? 40 : 24;
    this.res = high ? 2048 : 1024;
    this.rt = new THREE.WebGLRenderTarget(this.res, this.res, { type: renderer.extensions.has("EXT_color_buffer_float") || renderer.extensions.has("EXT_color_buffer_half_float") ? THREE.HalfFloatType : THREE.UnsignedByteType, depthBuffer: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, generateMipmaps: false });
    this.rt.texture.wrapS = this.rt.texture.wrapT = THREE.RepeatWrapping;
    this.max = 400;
    const g = new THREE.BufferGeometry();
    this.p = new Float32Array(this.max * 4 * 2); this.q = new Float32Array(this.max * 4 * 3); this.e = new Float32Array(this.max * 4 * 2);
    g.setAttribute("position", new THREE.BufferAttribute(new Float32Array(this.max * 4 * 3), 3));
    g.setAttribute("aP", new THREE.BufferAttribute(this.p, 2).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute("aQ", new THREE.BufferAttribute(this.q, 3).setUsage(THREE.DynamicDrawUsage)); g.setAttribute("aE", new THREE.BufferAttribute(this.e, 2).setUsage(THREE.DynamicDrawUsage));
    const ix = [];
    for (let i = 0; i < this.max; i++) { const b = i * 4; ix.push(b, b + 1, b + 2, b + 2, b + 1, b + 3); }
    g.setIndex(ix);
    this.mat = new THREE.ShaderMaterial({
      vertexShader: "attribute vec2 aP; attribute vec3 aQ; attribute vec2 aE; varying vec3 vQ; varying vec2 vE; void main(){ vQ = aQ; vE = aE; gl_Position = vec4(aP * 2.0 - 1.0, 0.0, 1.0); }",
      fragmentShader: `varying vec3 vQ; varying vec2 vE; void main(){      // r = globina, g = nasuti rob (vE.x: na kateri strani), b = zglajenost
        if (vQ.z < 0.0) { gl_FragColor = vec4(0.0); return; }
        float u = abs(vQ.x), e = 1.0 - smoothstep(0.8, 1.0, abs(vQ.y)), sd = clamp(0.5 + 0.5 * sign(vQ.x) * vE.x, 0.0, 1.0);
        gl_FragColor = vec4((1.0 - smoothstep(0.08, 0.56, u)) * vQ.z * e, smoothstep(0.34, 0.62, u) * (1.0 - smoothstep(0.62, 1.0, u)) * vQ.z * e * (0.35 + 1.3 * sd), (1.0 - smoothstep(0.5, 0.62, u)) * vE.y * e, 1.0); }`,
      depthTest: false, depthWrite: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendEquation: THREE.MaxEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor
    });
    this.clearMat = this.mat.clone();
    this.clearMat.blending = THREE.NoBlending;
    this.mesh = new THREE.Mesh(g, this.mat);
    this.mesh.frustumCulled = false;
    this.scene = new THREE.Scene();
    this.scene.add(this.mesh);
    this.cam = new THREE.Camera();
    this.list = []; this.clears = [];
    this.cx = this.cz = null;
  }

  /** Odtis pravokotnika (x, z), smer (dx, dz), polovična dolžina in širina, globina 0..1 */
  stamp(x, z, dx, dz, hl, hw, depth, side = 0, smooth = 0) { if (this.list.length < this.max * 0.7) this.list.push([x, z, dx, dz, hl, hw, depth, side, smooth]); }

  _quad(n, pts, z, sd = 0, sm = 0) {
    for (let k = 0; k < 4; k++) {
      this.p[(n * 4 + k) * 2] = pts[k][0]; this.p[(n * 4 + k) * 2 + 1] = pts[k][1];
      this.q[(n * 4 + k) * 3] = k & 1 ? 1 : -1; this.q[(n * 4 + k) * 3 + 1] = k & 2 ? 1 : -1; this.q[(n * 4 + k) * 3 + 2] = z; this.e[(n * 4 + k) * 2] = sd; this.e[(n * 4 + k) * 2 + 1] = sm;
    }
  }

  _draw(n, mat) {
    if (!n) return;
    const g = this.mesh.geometry;
    g.attributes.aP.needsUpdate = true; g.attributes.aQ.needsUpdate = true; g.attributes.aE.needsUpdate = true;
    g.setDrawRange(0, n * 6);
    this.mesh.material = mat;
    this.r.render(this.scene, this.cam);
  }

  flush(x, z) {
    const r = this.r, L = this.L, H = L / 2;
    const old = r.getRenderTarget(), ac = r.autoClear;
    r.setRenderTarget(this.rt);
    r.autoClear = false;
    const nx = Math.round(x / 4) * 4, nz = Math.round(z / 4) * 4;
    if (this.cx === null || Math.abs(nx - this.cx) > H || Math.abs(nz - this.cz) > H) {
      const cc = r.getClearColor(new THREE.Color()), ca = r.getClearAlpha();
      r.setClearColor(0x000000, 0); r.clear(true, false, false); r.setClearColor(cc, ca);
      this.cx = nx; this.cz = nz;
    } else if (nx !== this.cx || nz !== this.cz) {
      let n = 0;
      const strip = (a, b, axis) => {
        let u0 = a / L, u1 = b / L; const f = Math.floor(u0); u0 -= f; u1 -= f;
        for (const [s, e] of u1 > 1 ? [[u0, 1], [0, u1 - 1]] : [[u0, u1]]) {
          this._quad(n++, axis ? [[0, s], [1, s], [0, e], [1, e]] : [[s, 0], [e, 0], [s, 1], [e, 1]], -1);
        }
      };
      if (nx > this.cx) strip(this.cx + H, nx + H, 0); else if (nx < this.cx) strip(nx - H, this.cx - H, 0);
      if (nz > this.cz) strip(this.cz + H, nz + H, 1); else if (nz < this.cz) strip(nz - H, this.cz - H, 1);
      this._draw(n, this.clearMat);
      this.cx = nx; this.cz = nz;
    }
    if (this.list.length) {
      let n = 0;
      for (const [sx, sz, dx, dz, hl, hw, dep, sd, sm] of this.list) {
        const u = sx / L - Math.floor(sx / L), v = sz / L - Math.floor(sz / L), m = 1.6 / L;
        for (const ou of u < m ? [0, 1] : u > 1 - m ? [0, -1] : [0]) for (const ov of v < m ? [0, 1] : v > 1 - m ? [0, -1] : [0]) {
          if (n >= this.max) break;
          const c = (a, b) => [u + ou + (dx * b * hl + dz * a * hw) / L, v + ov + (dz * b * hl - dx * a * hw) / L];
          this._quad(n++, [c(-1, -1), c(1, -1), c(-1, 1), c(1, 1)], dep, sd, sm);
        }
      }
      this._draw(n, this.mat);
      this.list.length = 0;
    }
    r.autoClear = ac;
    r.setRenderTarget(old);
  }

  dispose() { this.rt.dispose(); this.mesh.geometry.dispose(); this.mat.dispose(); this.clearMat.dispose(); }
}

/* =====================================================================
   1d2. TRAJNE SLEDI: ostanejo na gori, vidne tudi z žičnice
   ===================================================================== */
class TrackRibbon {
  constructor(surface, root, uSki, L = 48) {
    this.s = surface; this.N = 5200; this.n = 0; this.head = 0; this.last = null;
    const N = this.N, g = new THREE.BufferGeometry();
    this.P = new Float32Array(N * 12); this.U = new Float32Array(N * 12); this.I = new Uint32Array(N * 6);
    g.setAttribute("position", new THREE.BufferAttribute(this.P, 3).setUsage(THREE.DynamicDrawUsage)); g.setAttribute("aU", new THREE.BufferAttribute(this.U, 3).setUsage(THREE.DynamicDrawUsage));
    for (let i = 0; i < N; i++) { const k = i * 4; this.I.set([k, k + 1, k + 2, k + 1, k + 3, k + 2], i * 6); }
    g.setIndex(new THREE.BufferAttribute(this.I, 1));
    this.mat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -6, side: THREE.DoubleSide, uniforms: { uSki },
      vertexShader: "attribute vec3 aU; varying vec3 vU; varying vec3 vP; void main(){ vU = aU; vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
      fragmentShader: `uniform vec3 uSki; varying vec3 vU; varying vec3 vP; void main(){
        float x = vU.x, d = distance(vP.xz, uSki.xz), near = smoothstep(${(L * 0.36).toFixed(1)}, ${(L * 0.47).toFixed(1)}, d);
        float g = vU.y > 0.5 ? 1.0 - smoothstep(0.45, 0.8, abs(x)) : 1.0 - smoothstep(0.1, 0.26, abs(abs(x) - 0.55));
        float lit = vU.y > 0.5 ? smoothstep(0.62, 0.9, abs(x)) * (1.0 - smoothstep(0.9, 1.0, abs(x))) : 0.0;
        float a = (g * (vU.y > 0.5 ? 0.5 : 0.42) + lit * 0.5) * near * (1.0 - smoothstep(500.0, 1500.0, d));
        if (a < 0.01) discard;
        gl_FragColor = vec4(mix(vec3(0.42, 0.53, 0.74), vec3(1.0), lit), a); }` });
    this.mesh = new THREE.Mesh(g, this.mat); this.mesh.frustumCulled = false; this.mesh.renderOrder = 3; root.add(this.mesh); g.setDrawRange(0, 0);
  }
  cut() { this.last = null; }
  add(x, z, rx, rz, w, powder) {
    const L = this.last;
    if (L && Math.hypot(x - L.x, z - L.z) < 1.1) return;
    const y = (a, b) => this.s.height(a, b) + 0.07, c = { x, z, a: [x - rx * w, z - rz * w], b: [x + rx * w, z + rz * w] };
    if (L && Math.hypot(x - L.x, z - L.z) < 9) {
      const i = this.head, k = i * 12, p = powder ? 1 : 0;
      this.P.set([L.a[0], y(...L.a), L.a[1], L.b[0], y(...L.b), L.b[1], c.a[0], y(...c.a), c.a[1], c.b[0], y(...c.b), c.b[1]], k);
      this.U.set([-1, p, 0, 1, p, 0, -1, p, 0, 1, p, 0], k);
      this.head = (i + 1) % this.N; this.n = Math.min(this.N, this.n + 1);
      const A = this.mesh.geometry.attributes;
      for (const q of [A.position, A.aU]) { q.addUpdateRange(k, 12); q.needsUpdate = true; }
      this.mesh.geometry.setDrawRange(0, this.n * 6);
    }
    this.last = c;
  }
  dispose() { this.mesh.geometry.dispose(); this.mat.dispose(); }
}

/* =====================================================================
   1e. GOST GOZD okoli smučarja (deterministične ploščice)
   ===================================================================== */
class NearForest {
  constructor(world, surface) {
    this.w = world; this.s = surface; this.T = 20;
    this.tiles = new Map();
    this.key = null;
    this.group = new THREE.Group();
    this.cap = world.q.trees >= 14000 ? 420 : 260;
    this.ims = (world.treeHi || []).map((g) => {
      const m = new THREE.InstancedMesh(g, world.mats.tree, this.cap);
      m.frustumCulled = false; m.castShadow = true; m.count = 0;
      this.group.add(m);
      return m;
    });
    this.R = world.q.trees >= 14000 ? 84 : world.q.trees > 2500 ? 64 : 54;   // naprej so slike istih smrek
    SKI_FX.farR.value = this.R - 14;
  }

  /** Resnična drevesa iz lidarja, razvrščena po poljih */
  _real() {
    const t = this.w.d.map && this.w.d.map.trees;
    if (!t) return null;
    if (this.w._treeTiles) return this.w._treeTiles;
    const m = new Map(), T = this.T;
    for (let k = 0; k < t.length; k += 3) { const q = Math.floor(t[k] / T) * 100003 + Math.floor(t[k + 1] / T); const l = m.get(q); if (l) l.push(k); else m.set(q, [k]); }
    return (this.w._treeTiles = m);
  }

  tile(i, j) {
    const key = i * 100003 + j;
    let l = this.tiles.get(key);
    if (l) return l;
    l = [];
    const T = this.T, d = this.w.d, M = d.masks, C = d.core, real = this._real();
    if (real && (i + 0.5) * T > C.x0 && (i + 0.5) * T < C.x1 && (j + 0.5) * T > C.z0 && (j + 0.5) * T < C.z1) {
      const R = d.map.trees;
      for (const k of real.get(key) || []) {
        const x = R[k], z = R[k + 1], h = R[k + 2], q = this.s.query(x, z, {});
        if ((q && (q.rel < 2 || q.area > 0.5)) || plzK(x, z) < 1.12) continue;
        l.push({ x, z, y: this.s.smooth(x, z) - 0.35, h: h * 1.04, rot: hash2(k, 41) * TAU, v: (hash2(k, 19) * 3) | 0, r: clamp(h * 0.035, 0.25, 0.8), kind: "tree", id: `r${k}` });
      }
      if (this.tiles.size > 2500) this.tiles.clear();
      this.tiles.set(key, l);
      return l;
    }
    for (let c = 0; c < 4; c++) {
      const x = (i + ((c & 1) + hash2(i * 7 + c, j * 3)) / 2) * T, z = (j + ((c >> 1) + hash2(i * 5, j * 11 + c)) / 2) * T;
      if (!inside(d, x, z, 20)) continue;
      const k = Math.round((z + d.half) / d.cell) * d.N + Math.round((x + d.half) / d.cell);
      if (hash2(i + c * 31, j - c * 17) > Math.max(M.forest[k] / 255 * 0.9, 0.07) || M.piste[k] > 8 || M.clear[k]) continue;
      const q = this.s.query(x, z, {});
      if (q && q.rel < 3) continue;
      const h = 9 + hash2(i * 13 + c, j * 29) * 13;
      l.push({ x, z, y: this.s.smooth(x, z) - 0.5, h, rot: hash2(i, j * 41 + c) * TAU, v: (hash2(i * 3 + c, j * 19) * 3) | 0, r: clamp(h * 0.04, 0.45, 0.85), kind: "tree", id: `n${i},${j},${c}` });
    }
    if (this.tiles.size > 2500) this.tiles.clear();
    this.tiles.set(key, l);
    return l;
  }

  update(x, z) {
    if (!this.ims.length) return;
    const T = this.T, ci = Math.floor(x / T), cj = Math.floor(z / T), key = `${ci},${cj}`;
    if (key === this.key) return;
    this.key = key;
    const n = [0, 0, 0], r = Math.ceil(this.R / T);
    for (let a = 0; a <= r; a++) for (let i = -a; i <= a; i++) for (let j = -a; j <= a; j += Math.abs(i) === a ? 1 : Math.max(1, 2 * a)) {
      if (i * i + j * j > r * r) continue;
      for (const t of this.tile(ci + i, cj + j)) {
        const v = t.v % this.ims.length;
        if (n[v] >= this.cap) continue;
        _m4.compose(_v1.set(t.x, t.y, t.z), _q.setFromAxisAngle(_up, t.rot), _v2.set(t.h * 0.95, t.h, t.h * 0.95));
        this.ims[v].setMatrixAt(n[v]++, _m4);
      }
    }
    this.ims.forEach((m, i) => { m.count = n[i]; m.instanceMatrix.needsUpdate = true; });
  }

  dispose() { for (const m of this.ims) m.dispose(); }
}

/* =====================================================================
   1e. OBČUTEK HITROSTI: robni koli ob progah, kepe snega in nizek snežni piš
   ===================================================================== */
const REF_K = 42;
const _c1 = new THREE.Color();
class SkiRush {
  constructor(sk) {
    this.group = new THREE.Group(); this.sk = sk; this.key = ""; this.pk = "";
    const col = (g, c) => { const n = g.attributes.position.count, a = new Float32Array(n * 3), q = new THREE.Color(c); for (let i = 0; i < n; i++) a.set([q.r, q.g, q.b], i * 3); g.setAttribute("color", new THREE.BufferAttribute(a, 3)); return g; };
    const pole = merge([col(new THREE.CylinderGeometry(0.045, 0.05, 1.9, 7).translate(0, 0.9, 0), 0xffffff), col(new THREE.CylinderGeometry(0.054, 0.054, 0.5, 7).translate(0, 1.6, 0), 0xff6a10)].map((g) => (g.index ? g.toNonIndexed() : g)));
    this.poles = new THREE.InstancedMesh(pole, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.7 }), 150); this.poles.castShadow = true;
    this.lumps = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 1), new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xb9c6d8, emissiveIntensity: 0.55, roughness: 1 }), 420); this.lumps.receiveShadow = true;
    this.discs = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.27, 0.27, 0.03, 20).rotateX(Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.6 }), 150);      // tabla v barvi proge
    for (const m of [this.poles, this.lumps, this.discs]) { m.frustumCulled = false; m.count = 0; this.group.add(m); }
    this.sites = []; const seen = [];      // koli na 24 m, izmenično ob obeh robovih
    for (const p of sk.surface.list) { if (p.length < 100) continue; let s = 1; for (let a = 8; a < p.length - 6; a += 12) { s = -s; const q = SkiRush.at(p, a), h = p.width * 0.5 + 0.8, x = q.x + q.nx * h * s, z = q.z + q.nz * h * s, i = sk.surface.query(x, z, {}); if (raceW(sk.d.core, x, z) > 0.9 || (i && i.p !== p && i.rel < 1)) continue; if (seen.some((o) => (o[0] - x) ** 2 + (o[1] - z) ** 2 < 36) || (sk.d.core && plzK(x, z) < 1.3)) continue; seen.push([x, z]); this.sites.push({ x, z, r: hash2(x | 0, z | 0), ya: Math.atan2(q.nz, -q.nx), c: { green: 0x1f9d57, blue: 0x1f62e0, red: 0xd3222e, black: 0x14181f }[p.diff] || 0xe8821e }); } }
  }

  static at(p, a) { let i = 1; while (i < p.cum.length - 1 && p.cum[i] < a) i++; const u = p.points[i - 1], v = p.points[i], l = p.cum[i] - p.cum[i - 1] || 1, k = (a - p.cum[i - 1]) / l, tx = (v.x - u.x) / l, tz = (v.z - u.z) / l; return { x: u.x + (v.x - u.x) * k, z: u.z + (v.z - u.z) * k, nx: -tz, nz: tx }; }

  update(sk, dt) {
    const P = sk.pos, pk = `${Math.round(P.x / 18)},${Math.round(P.z / 18)}`;
    if (pk !== this.pk) {
      this.pk = pk; const L = this.sites.map((s) => [(s.x - P.x) ** 2 + (s.z - P.z) ** 2, s]).filter((s) => s[0] < 62500).sort((a, b) => a[0] - b[0]).slice(0, 150);
      L.forEach(([, s], i) => { _m4.compose(_v1.set(s.x, sk.gy(s.x, s.z) - 0.05, s.z), _q.setFromAxisAngle(_v2.set(s.r - 0.5, 0, 0.5 - s.r).normalize(), 0.09 * s.r), _v3.set(1, 1, 1)); this.poles.setMatrixAt(i, _m4); _m4.compose(_v1.set(s.x, sk.gy(s.x, s.z) + 1.95, s.z), _q.setFromAxisAngle(_up, s.ya), _v3.set(1, 1, 1)); this.discs.setMatrixAt(i, _m4); this.discs.setColorAt(i, _c1.set(s.c)); }); this.discs.count = L.length; this.discs.instanceMatrix.needsUpdate = true; if (this.discs.instanceColor) this.discs.instanceColor.needsUpdate = true; this.poles.count = L.length; this.poles.instanceMatrix.needsUpdate = true;
    }
    const T = 3.2, ci = Math.floor(P.x / T), cj = Math.floor(P.z / T), key = `${ci >> 1},${cj >> 1}`;
    if (key !== this.key) {
      this.key = key; let n = 0; const R = 11, sp = Math.max(1, Math.hypot(sk.vel.x, sk.vel.z)), ax = Math.round((sk.vel.x / sp) * 6), az = Math.round((sk.vel.z / sp) * 6);
      for (let i = -R; i <= R; i++) for (let j = -R; j <= R; j++) {
        const a = ci + ax + i, b = cj + az + j, h = hash2(a * 7 + 3, b * 13 + 5); if (h > 0.62 || n >= 420 || i * i + j * j > R * R) continue;
        const x = (a + hash2(a, b * 3)) * T, z = (b + hash2(b * 5, a)) * T, q = 0.016 + h * h * 0.11; if (sk.d.core && plzK(x, z) < 1.2) continue;
        _m4.compose(_v1.set(x, sk.gy(x, z) + q * 0.15, z), _q.setFromAxisAngle(_up, h * 40), _v3.set(q * 1.4, q * 0.7, q)); this.lumps.setMatrixAt(n++, _m4);
      }
      this.lumps.count = n; this.lumps.instanceMatrix.needsUpdate = true;
    }
    // nizek piš čez progo
    const v = sk.vel.length(); if (sk.state === "run" && v > 6) { this.acc = (this.acc || 0) + dt * (v - 5) * 2.4 * (0.6 + (sk.cond ? sk.cond.wind : 3) / 9); while (this.acc > 1) { this.acc--; const f = 5 + Math.random() * 15, s = (Math.random() - 0.5) * 12, ux = sk.vel.x / v, uz = sk.vel.z / v, x = P.x + ux * f - uz * s, z = P.z + uz * f + ux * s; sk.snowFx.emit(x, sk.gy(x, z) + 0.07, z, -ux * 2.5 + uz * 1.6, 0.12, -uz * 2.5 - ux * 1.6, 0.7 + Math.random() * 0.5, 0.05 + Math.random() * 0.09, 0.32, 0.4, 0.05); } }
  }

  dispose() { for (const m of [this.poles, this.lumps, this.discs]) { m.geometry.dispose(); m.material.dispose(); m.dispose(); } if (this.group.parent) this.group.parent.remove(this.group); }
}

/* @SKIER@ */
const _ikY = new THREE.Vector3(), _ikZ = new THREE.Vector3(), _ikX = new THREE.Vector3();
/** Ud od A do B (geometrija kaže v −y), koleno gleda proti "pole" */
function poseLimb(o, A, B, pole, len) {
  _ikY.subVectors(A, B);
  const l = _ikY.length() || 1;
  _ikY.divideScalar(l);
  _ikZ.copy(pole).addScaledVector(_ikY, -pole.dot(_ikY)).normalize();
  _ikX.crossVectors(_ikY, _ikZ);
  _m4.makeBasis(_ikX, _ikY, _ikZ);
  o.quaternion.setFromRotationMatrix(_m4);
  o.position.copy(A);
  o.scale.y = l / len;
}

/* =====================================================================
   3. GEOMETRIJE PROGE (vrata, skakalnica, kovanci, transparenti)
   ===================================================================== */
function kickerProfile(u, L, H) {
  // u od 0 (začetek) do L (rob); ukrivljena rampa
  const k = clamp(u / L, 0, 1);
  return H * Math.pow(k, 1.6);
}

function kickerGeometry(W, L, H) {
  const nu = 14, xs = [-3.2, -2.1, -1.1, 0, 0.25, 0.5, 0.75, 1, 2.1, 3.2, 4.2];
  const pos = [], idx = [], nv = 10;
  for (let i = 0; i <= nu; i++) for (let j = 0; j <= nv; j++) {
    const u = (i / nu) * L;
    const f = j <= 3 ? xs[j] : j < 7 ? null : (j - 7) * 1.06;
    const v = j < 3 ? -W / 2 + xs[j] : j <= 7 ? (((j - 3) / 4) - 0.5) * W : W / 2 + f;
    const out = Math.max(0, Math.abs(v) - W / 2);
    pos.push(v, kickerProfile(u, L, H) * (1 - sstep(0, 3.2, out)) + 0.03 - (out > 3 || i === 0 ? 0.25 : 0), u - L / 2);
  }
  const R = nv + 1;
  for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) { const a = i * R + j; idx.push(a, a + R, a + 1, a + 1, a + R, a + R + 1); }
  const b = pos.length / 3;
  for (let j = 0; j <= nv; j++) { const t = (nu * R + j) * 3; pos.push(pos[t], pos[t + 1], pos[t + 2], pos[t], -0.5, pos[t + 2]); if (j) { const c = b + j * 2; idx.push(c - 2, c - 1, c, c, c - 1, c + 1); } }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

/* =====================================================================
   4. VNOS: dve palici (leva in desna polovica zaslona), tipkovnica, plošček
   ---------------------------------------------------------------------
   drži levo / desno        zavoj (dlje ali bolj navzven = ostreje)
   drži obe                 zaviranje
   potegni gor / tapni obe  skok
   v zraku: vstran = obrat, gor = salto nazaj, dol = salto naprej, obe = grab
   ===================================================================== */
class SkiInput {
  constructor() {
    this.keys = new Set();
    this.pads = { l: null, r: null };
    this._bound = [];
    this.pop = 0;
    this._space = false;
    this.used = {};
  }

  now() { return this.clock !== undefined ? this.clock : performance.now(); }

  attach() {
    if (typeof window === "undefined") return;
    const on = (el, ev, fn, opt) => { if (!el) return; el.addEventListener(ev, fn, opt); this._bound.push([el, ev, fn, opt]); };
    on(window, "keydown", (e) => {
      const k = e.code || e.key;
      if (["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown", "Space"].includes(k)) e.preventDefault();
      if (!e.repeat) {
        if (k === "Escape") this.exitPressed = true;
        if (k === "KeyR" || k === "Backspace") this.rewindPressed = true;
        if (k === "KeyC") this.camPressed = true;
        if (k === "KeyE" || k === "Enter") this.liftPressed = true;
        if (k === "KeyM") this.mapPressed = true;
        if (k === "KeyF") this.tuckPressed = true;
        if (k === "KeyB") this.backPressed = true;
      }
      this.keys.add(k);
    });
    on(window, "keyup", (e) => this.keys.delete(e.code || e.key));
    on(window, "blur", () => { this.keys.clear(); this.pads.l = this.pads.r = null; if (this.stick && this._knob) this._knob(); });
    for (const [side, id] of [["l", "skiPadL"], ["r", "skiPadR"]]) {
      const el = document.getElementById(id);
      on(el, "contextmenu", (e) => e.preventDefault());
      on(el, "pointerdown", (e) => {
        e.preventDefault();
        try { el.setPointerCapture(e.pointerId); } catch (err) { /* brez zajema */ }
        this.pads[side] = { id: e.pointerId, x0: e.clientX, y0: e.clientY, x: e.clientX, y: e.clientY, t: this.now(), jumped: false };
        const o = this.pads[side === "l" ? "r" : "l"];
        if (o) this._both = this.now();
        el.classList.add("is-down");
      });
      on(el, "pointermove", (e) => {
        const p = this.pads[side];
        if (!p || p.id !== e.pointerId) return;
        p.x = e.clientX; p.y = e.clientY;
        // poteg navzgor na snegu = skok
        if (!this.air && !p.jumped && p.y0 - p.y > 46 && p.y0 - p.y > Math.abs(p.x - p.x0) * 1.6 && this.now() - p.t < 380) {
          p.jumped = true;
          this.pop = clamp((p.y0 - p.y) / 34 * 0.8, 0.7, 1);
          if (this.pads.l) this.pads.l.jumped = true;
          if (this.pads.r) this.pads.r.jumped = true;
        }
      });
      const up = (e) => {
        const p = this.pads[side];
        if (!p || p.id !== e.pointerId) return;
        // kratek dotik obeh = skok
        if (this._both && !this.air && !p.jumped && this.now() - this._both < 230 && !this._tapped) { this.pop = 0.75; this._tapped = true; }
        this.pads[side] = null;
        if (!this.pads.l && !this.pads.r) { this._both = 0; this._tapped = false; }
        el.classList.remove("is-down");
      };
      on(el, "pointerup", up);
      on(el, "pointercancel", up);
      on(el, "lostpointercapture", up);
    }
    const click = (id, key) => on(document.getElementById(id), "click", () => { this[key] = true; });
    click("skiRewind", "rewindPressed"); click("skiCam", "camPressed"); click("skiLift", "liftPressed"); click("skiSnack", "snackPressed"); click("skiMapBtn", "mapPressed"); click("skiExit", "exitPressed"); click("skiBack", "backPressed");
    // Smuk = drsnik: palec kamor koli na tirnico, gumb mu sledi; levo/desno zavija, dol zavira; ko spustiš, ostaneš v smuku, kratek dotik ga izklopi
    const tk = document.getElementById("skiTuck"), rail = document.getElementById("skiRail"), hold = (v) => { for (const e of [tk, rail]) if (e) e.classList.toggle("hold", v); };
    const knob = (v) => tk.style.setProperty("--dx", v.toFixed(1) + "px");
    const ring = document.getElementById("skiRing");
    const range = () => { if (this.live) return clamp(window.innerWidth * 0.2, 72, 130); const a = rail ? rail.getBoundingClientRect().width : 0, b = tk.offsetWidth; return clamp((a - b) / 2 - 2, 44, 104); };
    const drag = (p) => {
      const L = p.r; if (p.x - p.x0 > L) p.x0 = p.x - L; else if (p.x0 - p.x > L) p.x0 = p.x + L;      // središče sledi prstu: zasuk v drugo smer prime takoj
      const dx = p.x - p.x0, dy = p.y - p.y0; if (Math.hypot(dx, dy) > 9) p.moved = true;
      if (this.live) { if (ring) { ring.style.setProperty("--kx", (clamp(dx / L, -1, 1) * 46).toFixed(1) + "px"); ring.style.setProperty("--ky", (clamp(dy / 60, 0, 1) * 30).toFixed(1) + "px"); ring.classList.toggle("brk", dy > 52 && dy > Math.abs(dx) * 0.9); } if (!p.up && !this.air && dy < -50 && -dy > Math.abs(dx) * 1.6 && this.now() - p.t0 < 300) { p.up = true; this.pop = 0.85; } if (Math.abs(dy) < 14) p.t0 = this.now(); return; }
      knob(dx); tk.classList.toggle("brk", dy > 52 && dy > Math.abs(dx) * 0.9);
    };
    const zone = document.getElementById("skiZone"), down = (el) => (e) => {
      e.preventDefault(); if (this.stick) return; try { el.setPointerCapture(e.pointerId); } catch (err) { /* */ }
      const b = tk.getBoundingClientRect(), c = b.left + b.width / 2, on = Math.hypot(e.clientX - c, e.clientY - b.top - b.height / 2) < b.width / 2 + 6;
      this.stick = { id: e.pointerId, x0: on || el === zone ? e.clientX : c, y0: e.clientY, x: e.clientX, y: e.clientY, r: range(), t: this.now(), t0: this.now(), moved: !on }; if (this.live) { this.stick.x0 = e.clientX; this.stick.moved = true; if (this.live === "one" && ring) { ring.style.left = e.clientX + "px"; ring.style.top = e.clientY + "px"; ring.classList.add("on"); } } else this.tuckPressed = true; hold(true); drag(this.stick);
    };
    const free = () => { this.stick = null; if (ring) ring.classList.remove("on", "brk"); knob(0); hold(false); tk.classList.remove("brk"); };
    const tkUp = (e) => { const p = this.stick; if (!p || p.id !== e.pointerId) return; free(); if (!p.moved && this.now() - p.t < 420) this.tuckTap = true; };
    for (const el of [zone, rail, tk]) { on(el, "contextmenu", (e) => e.preventDefault()); on(el, "pointerdown", down(el)); on(el, "pointermove", (e) => { const p = this.stick; if (!p || p.id !== e.pointerId) return; p.x = e.clientX; p.y = e.clientY; drag(p); }); for (const n of ["pointerup", "pointercancel", "lostpointercapture"]) on(el, n, tkUp); }
    this._knob = free;
    const bk = document.getElementById("skiBrk"); if (bk) { on(bk, "contextmenu", (e) => e.preventDefault()); on(bk, "pointerdown", (e) => { e.preventDefault(); try { bk.setPointerCapture(e.pointerId); } catch (err) { /* */ } this.brk = true; bk.classList.add("on"); }); for (const n of ["pointerup", "pointercancel", "lostpointercapture"]) on(bk, n, () => { this.brk = false; bk.classList.remove("on"); }); }
    on(tk, "click", (e) => { if (!e.detail) this.tuckPressed = true; });
  }

  detach() {
    for (const [el, ev, fn, opt] of this._bound) el.removeEventListener(ev, fn, opt);
    this._bound = [];
    this.keys.clear(); if (this._knob) this._knob();
    this.pads = { l: null, r: null };
    this.pop = 0;
  }

  /** Ob odskoku: gibi prstov za trike se štejejo od tu naprej */
  setAir(air) {
    this.air = air;
    for (const p of [this.pads.l, this.pads.r]) if (p) { p.x0 = p.x; p.y0 = p.y; if (!air) p.t = this.now(); }
  }

  read() {
    if (this.override) return Object.assign({ pop: 0, vert: 0 }, this.override);
    const k = this.keys, { l, r } = this.pads, now = this.now();
    let steer = 0, vert = 0, brake = false, tuck = false, jump = k.has("Space"), grab = false;
    if (k.has("ArrowLeft") || k.has("KeyA")) steer += 1;
    if (k.has("ArrowRight") || k.has("KeyD")) steer -= 1;
    if (k.has("ArrowUp") || k.has("KeyW")) { vert -= 1; tuck = true; }
    if (k.has("ArrowDown") || k.has("KeyS")) { vert += 1; brake = true; }
    let touch = false;
    if (l || r) {
      touch = true;
      if (this.air) {
        let dx = 0, dy = 0;
        for (const p of [l, r]) if (p) { dx += p.x - p.x0; dy += p.y - p.y0; }
        if (Math.abs(dx) > 16) steer -= clamp(dx / 55, -1, 1);
        if (Math.abs(dy) > 22) vert -= clamp(dy / 45, -1, 1);
        grab = !!(l && r) && Math.abs(dx) < 40 && Math.abs(dy) < 40;
      } else if (l && r) {
        if (now - this._both > 150 && !l.jumped && !r.jumped) {
          brake = true;
          steer += clamp((l.x0 - l.x - (r.x - r.x0)) / 60, -1, 1);
        }
      } else {
        const p = l || r, s = l ? 1 : -1;
        if (!p.jumped) {
          const out = this.live === "btn" ? 0 : (l ? p.x0 - p.x : p.x - p.x0) / 75;
          steer += s * clamp((this.live ? lerp(0.38, this.live === "btn" ? 1 : 0.8, clamp((now - p.t) / 380, 0, 1)) : lerp(0.34, 0.74, clamp((now - p.t) / 320, 0, 1))) + out, 0.12, 1);
        }
      }
    }
    if (this.brk) { brake = true; touch = true; }
    const q = this.stick;
    if (q) {
      touch = true; const dx = q.x - q.x0, dy = q.y - q.y0;
      if (!this.air) {      // čez prelom ostane smučar miren: obrati so samo na levi in desni polovici zaslona
        const u = clamp((Math.abs(dx) - 5) / (q.r * 0.86 - 5), 0, 1);
        steer -= Math.sign(dx) * (u * 0.5 + u * u * 0.5);      // blizu sredine nežno, na robu polno
        if (dy > 52 && dy > Math.abs(dx) * 0.9) brake = true;
      }
    }
    if (typeof navigator !== "undefined" && navigator.getGamepads) {
      for (const p of navigator.getGamepads()) {
        if (!p) continue;
        const ax = p.axes[0] || 0, ay = p.axes[1] || 0, b = (i) => !!(p.buttons[i] && p.buttons[i].pressed);
        if (Math.abs(ax) > 0.12) steer -= ax;
        if (Math.abs(ay) > 0.4) vert += ay;
        if (b(0)) jump = true;
        if (b(7)) tuck = true;
        if (b(6) || b(1)) brake = true;
        break;
      }
    }
    const pop = this.pop;
    this.pop = 0;
    const out = { steer: clamp(steer, -1, 1), vert: clamp(vert, -1, 1), jump: jump || grab, tuck, brake, pop, touch, jumpPressed: jump && !this._space };
    this._space = jump;
    if (steer && !this.air) this.used.turn = (this.used.turn || 0) + 1;
    if (brake) this.used.brake = (this.used.brake || 0) + 1;
    if (pop || (jump && !this.air)) this.used.jump = (this.used.jump || 0) + 1;
    return out;
  }
}

/* =====================================================================
   5. GLAVNI RAZRED
   ===================================================================== */
class SkiMode {
  static assist = true;
  static realSnow(m) { snowGrainReal(m); }
  constructor(world, sim, opts = {}) {
    this.world = world;
    this.sim = sim || null;
    this.opts = opts;
    this.active = false;
    this.input = new SkiInput();
    this.skier = null; this._ghG = null; this._bib = undefined; this._pup = null;
    this.course = null;
    this.state = "idle";
    this._hud = {};
    this._hudCache = {};
    this._obstacleGrid = null;
  }

  /* ---------------------------------------------------------------
     IZBIRA PROGE IN ZAČETEK
     --------------------------------------------------------------- */
  /** Seznam prog, ki jih je mogoče prismučati */
  listRunnable() {
    return [...this.world.pistes.values()]
      .filter((p) => p.length > 120)
      .map((p) => ({ id: p.id, name: p.data.name, diff: p.diff, length: Math.round(p.length) }));
  }

  /** Zapis proge za smučanje; nezgrajene proge so neutrjen celec */
  _runRec(id) {
    const w = this.world;
    if (w.pistes.has(id)) return w.pistes.get(id);
    const p = (w.d.pistes || []).find((q) => q.id === id);
    if (!p) return null;
    const cum = [0];
    for (let i = 1; i < p.points.length; i++) cum.push(cum[i - 1] + Math.hypot(p.points[i].x - p.points[i - 1].x, p.points[i].z - p.points[i - 1].z));
    return { id: p.id, data: p, diff: p.diff, points: p.points, cum, length: cum[cum.length - 1], width: p.width, quality: 0.72, plan: true };
  }

  /** Odprta gora: začni na vrhu izbrane proge */
  start(runId) {
    const w = this.world; this._endRescue();
    if (!w.d || !w.gy) return { ok: false, reason: "noTerrain" };
    if (this.active) return this.jumpTo(runId);
    let run = runId ? this._runRec(runId) : null;
    if (!run) run = [...w.pistes.values()].sort((a, b) => b.length - a.length)[0] || null;
    if (!run) return { ok: false, reason: "noSlopes", key: "ski.noSlopes" };
    this.free = true;
    this.race = null;
    this.piste = run;
    this.active = true;
    this.d = w.d;

    this._savedCam = {
      pos: w.camera.position.clone(),
      target: w.controls && w.controls.target ? w.controls.target.clone() : null,
      fov: w.camera.fov
    };
    w.setCameraOverride(true);
    w.showPlots && w.showPlots(null);
    w.clearGhost && w.clearGhost();

    // gladka snežna površina nadomesti trikotniški teren za fiziko in postavitev
    const have = new Set([...w.pistes.values()].map((p) => p.data.name)), all = new Map(w.pistes);
    for (const p of w.d.pistes || []) if (!have.has(p.name) && p.diff !== "freeride") all.set(p.id, this._runRec(p.id));
    if (w.d.raceLine) { const P = [], c = [0]; for (const q of w.d.raceLine) { if (P.length) c.push(c[c.length - 1] + Math.hypot(q.x - P[P.length - 1].x, q.z - P[P.length - 1].z)); P.push(q); } all.set("summit-road", { id: "summit-road", data: { name: "Zvoh" }, diff: "red", points: P, cum: c, length: c[c.length - 1], width: 42, quality: 1, race: true }); }
    if (w.d.zvonTail) { const P = w.d.zvonTail, c = [0]; for (let i = 1; i < P.length; i++) c.push(c[i - 1] + Math.hypot(P[i].x - P[i - 1].x, P[i].z - P[i - 1].z)); all.set("zvon-road", { id: "zvon-road", data: { name: "Zvon Race" }, diff: "red", points: P, cum: c, length: c[c.length - 1], width: 42, quality: 1, race: true }); }
    if (w.d.krisTail) { const P = w.d.krisTail, c = [0]; for (let i = 1; i < P.length; i++) c.push(c[i - 1] + Math.hypot(P[i].x - P[i - 1].x, P[i].z - P[i - 1].z)); all.set("kris-road", { id: "kris-road", data: { name: "Kriška Race" }, diff: "red", points: P, cum: c, length: c[c.length - 1], width: 34, quality: 1, race: true }); }
    if (w.reliefReady) w.reliefReady(); this.surface = new SkiSurface(w.d, all);
    this._coarseGy = w.gy;
    this.gy = w.gy = (x, z) => this.surface.height(x, z);
    this._terrainShadow = w.terrainMesh ? w.terrainMesh.castShadow : false;
    if (w.terrainMesh) w.terrainMesh.castShadow = false;

    // nizko, toplo stransko sonce: dolge sence pokažejo relief
    const vd = w.d.valleyDir, f = Math.hypot(vd.x, vd.z) > 0.2 ? vd : { x: 0, z: 1 };
    w.skiLook = { dir: new THREE.Vector3(-f.z * 0.86 + f.x * 0.12, 0.5, f.x * 0.86 + f.z * 0.12).normalize() };

    this.root = new THREE.Group();
    this.root.name = "ski3d";
    w.scene.add(this.root);
    const high = (w.q.terrainTex || 1024) >= 2048;
    this.tracks = w.renderer ? new TrackField(w.renderer, high) : null;
    this.patch = new SnowPatch(w, this.surface, this.tracks);
    this.patch.coarse = this._coarseGy; this._conditions(true);
    this.root.add(this.patch.group);
    this.ribbon = new TrackRibbon(this.surface, this.root, this.patch.uSki, this.tracks ? this.tracks.L : 1);
    this.forest = new NearForest(w, this.surface);
    this.root.add(this.forest.group);
    this.air = new SpeedAir(high ? 420 : 240);
    this.root.add(this.air.mesh);
    this.rush = new SkiRush(this); this.root.add(this.rush.group);
    const Pool = w.spray.constructor;
    this.snowFx = new Pool(high ? 3600 : 1800, w.tex.dot, { color: 0xffffff });
    this.snowFx.material.uniforms.uScale = w.spray.material.uniforms.uScale;
    this.snowFx.material.uniforms.uBright.value = 1.16;
    this.root.add(this.snowFx.points);
    this.blob = new THREE.Mesh(new THREE.PlaneGeometry(1.7, 1.7).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: w.tex.dot, color: 0x2b2f5c, transparent: true, opacity: 0.4, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -8 }));
    this.blob.renderOrder = 4;
    this.root.add(this.blob);

    this.skier = buildSkier(typeof this.opts.colors === "function" ? this.opts.colors() : this.opts.colors);
    this.skier.root.scale.setScalar(1.12); this.envT = snowEnv(w); sprayLook(this.snowFx);
    this.root.add(this.skier.root);
    this.seat = new THREE.Mesh(merge([
      placed(new THREE.BoxGeometry(1.9, 0.08, 0.5), 0x20262e, 0, 0.5, -0.12), placed(new THREE.BoxGeometry(1.9, 0.5, 0.07), 0x20262e, 0, 0.8, -0.38),
      placed(new THREE.BoxGeometry(0.09, 2.6, 0.09), 0x8d96a0, 0, 2.1, -0.42), placed(new THREE.BoxGeometry(1.9, 0.05, 0.05), 0x8d96a0, 0, 0.95, 0.28)
    ]), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.6 }));
    this.seat.castShadow = true;
    this.root.add(this.seat);

    this.course = { kickers: [], gates: [], coins: [] };
    if (this.noPark) this.markers = []; else this._buildPark();
    this._buildObstacleGrid();
    this._resetRun();
    this.input.attach();
    this._bindHud(); this._snowText();
    this._wake();
    this._setUiMode(true);
    this._title(run);
    return { ok: true, pisteId: run.id };
  }

  /** Premik na vrh druge proge (z zemljevida) */
  jumpTo(id) {
    this._liveOff();      // po dirki: ciljna kamera in ustavljanje ne smeta ostati
    const run = this._runRec(id);
    if (!run) return { ok: false, reason: "missing" };
    this._endRace(); this._sarEnd();
    this._hideResult();
    this.lastResult = null;
    this.piste = run;
    this._resetRun();
    this._title(run);
    return { ok: true, pisteId: run.id };
  }

  /** Štart malo v stran ali rahlo zasukan, če naravnost navzdol stoji steber, tabla ali drevo */
  _clearStart(p) {
    const x0 = this.pos.x, z0 = this.pos.z, y0 = this.yaw; let best = null;
    for (const da of [0, 0.1, -0.1, 0.2, -0.2, 0.32, -0.32]) for (const o of [0, 4, -4, 8, -8, 12, -12]) {
      if (Math.abs(o) > p.width * 0.5 - 2) continue;
      const ya = y0 + da, sx = Math.sin(ya), sz = Math.cos(ya), x = x0 + Math.cos(y0) * o, z = z0 - Math.sin(y0) * o; let free = 170;
      for (let s = 2; s < 170 && free === 170; s += 4) for (const q of this._nearbyObstacles(x + sx * s, z + sz * s)) if (q.kind !== "station" && Math.hypot(x + sx * s - q.x, z + sz * s - q.z) < q.r + 2.8) { free = s; break; }
      const cost = (170 - free) * 1.2 + Math.abs(o) * 0.6 + Math.abs(da) * 60;
      if (!best || cost < best.cost) best = { cost, x, z, ya };
    }
    if (best) { this.pos.set(best.x, this._groundY(best.x, best.z), best.z); this.yaw = best.ya; }
  }

  _resetRun(from) {
    this._endRescue(); this.clinic = false; this.hang = 0; this.tuckOn = false; this.safe = null; this.offT = 0; this._offSaid = false; this.icy = 0; if (this._hud.menu) this._hud.menu.classList.remove("on"); this.eat = null; if (this.skier) { this.skier.gear.forEach((o) => (o.visible = true)); this._conditions(true); }
    const p = this.piste, a = from ? this._pointAt(from) : { ...p.points[0], tx: 0, tz: 0 };
    const b = p.points[Math.min(5, p.points.length - 1)];
    this.pos = new THREE.Vector3(a.x, this._groundY(a.x, a.z), a.z);
    this.vel = new THREE.Vector3();
    this.yaw = from ? Math.atan2(a.tx, a.tz) : Math.atan2(b.x - a.x, b.z - a.z);
    if (!from && this.at) {      // začetek na poljubni točki: obrni se po strmini navzdol
      const c = this.at, h = this._groundY(c.x, c.z); let g = -1e9; this.pos.set(c.x, h, c.z);
      for (let q = 0; q < 24; q++) { const v = (q / 24) * Math.PI * 2, e = h - this._groundY(c.x + Math.sin(v) * 22, c.z + Math.cos(v) * 22); if (e > g) { g = e; this.yaw = v; } }
    }
    if (!from) this._clearStart(p);
    this.vel.set(Math.sin(this.yaw) * 2.5, 0, Math.cos(this.yaw) * 2.5);
    this.onGround = true;
    this.state = "run";
    this.time = this.score = this.coins = 0;
    this.penalty = 0;
    this.combo = 1;
    this.comboTimer = 0;
    this.topSpeed = this.airTime = this.totalAir = this.spin = this.flip = this.grabTime = 0;
    this.stillTimer = this.progressIdx = this.lastSafeIdx = this.lateral = this.edge = this.carveAcc = 0;
    this.onPiste = p.diff !== "freeride";
    this.compress = this.lean = this.steerS = this.shake = 0;
    this.crouch = 0.25;
    this.nearMissed = new Set();
    this.trickLog = [];
    this.camPos = null;
    this.camLook = null;
    this.camAng = null;
    this.camPitch = null;
    this.camMode = SkiMode.camMode || 0;
    this.polePhase = 0;
    this.yawV = this.slip = this.skid = this.latAcc = this.spinV = this.flipV = this.charge = this.brakeSide = this.straight = 0;
    this.charging = false;
    this.load = 1;
    this.stance = 0.15;
    this.surf = this.onPiste ? "groomed" : "powder";
    this.surfInfo = null;
    this.ride = null;
    this._sprayAcc = 0;
    this.history = [];
    this.rew = null;
    this.skier.body.quaternion.identity();
    this.patch.update(this.pos.x, this.pos.z, 0, 0, true);
    this.forest.update(this.pos.x, this.pos.z);
    this.input.setAir(false);
  }

  /* ---------------------------------------------------------------
     PROGA: vrata, skakalnice, kovanci, start/cilj
     --------------------------------------------------------------- */
  _pointAt(along) {
    const p = this.piste;
    const cum = p.cum;
    let lo = 0, hi = cum.length - 1;
    while (hi - lo > 1) { const m = (lo + hi) >> 1; if (cum[m] < along) lo = m; else hi = m; }
    const A = p.points[lo], B = p.points[hi];
    const k = clamp((along - cum[lo]) / (cum[hi] - cum[lo] || 1), 0, 1);
    let tx = B.x - A.x, tz = B.z - A.z;
    const tl = Math.hypot(tx, tz) || 1;
    tx /= tl; tz /= tl;
    return { x: lerp(A.x, B.x, k), z: lerp(A.z, B.z, k), tx, tz, nx: -tz, nz: tx, idx: lo };
  }

  /* ---------------------------------------------------------------
     SVET ZA SMUČANJE: skakalnice in začetki izzivov na vseh urejenih progah
     --------------------------------------------------------------- */
  _flag(x, z, color, h = 1.5, yaw = 0) {
    const y = this.gy(x, z);
    const tri = new THREE.BufferGeometry();
    tri.setAttribute("position", new THREE.Float32BufferAttribute([0, 0, 0, 0, 0.55, 0, 0.95, 0.28, 0, 0, 0, 0, 0.95, 0.28, 0, 0, 0.55, 0], 3));
    tri.computeVertexNormals();
    return [placed(new THREE.CylinderGeometry(0.035, 0.045, h, 6), color, x, y + h / 2, z), placed(tri, color, x, y + h - 0.6, z, 0, yaw, 0)];
  }

  /** Barvna črta na snegu (kot na pravih tekmah): razpršena barva, ki jo sneg delno vpije; pts = [[x, z] …] */
  _dye(x0, z0, x1, z1, w, color, opacity) { return this._dyeLine([[x0, z0], [x1, z1]], w, color, opacity); }
  _dyeLine(pts, w, color, opacity) {
    const v = [], u = [], ix = []; let L = 0, k = 0; w *= 1.5;
    for (let q = 0; q < pts.length - 1; q++) { const [x0, z0] = pts[q], [x1, z1] = pts[q + 1], l = Math.hypot(x1 - x0, z1 - z0) || 1, n = Math.max(1, Math.ceil(l)), nx = -(z1 - z0) / l * w / 2, nz = (x1 - x0) / l * w / 2;
      for (let i = q ? 1 : 0; i <= n; i++) { const x = lerp(x0, x1, i / n), z = lerp(z0, z1, i / n); for (const s of [-1, 1]) { v.push(x + nx * s, this._groundY(x + nx * s, z + nz * s) + 0.045, z + nz * s); u.push(s, L + l * i / n); } if (k) { const a = k * 2; ix.push(a - 2, a - 1, a, a - 1, a + 1, a); } k++; } L += l; }
    const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(v, 3)); g.setAttribute("uv", new THREE.Float32BufferAttribute(u, 2)); g.setAttribute("normal", new THREE.Float32BufferAttribute(v.map((_, i) => (i % 3 === 1 ? 1 : 0)), 3)); g.setIndex(ix);
    const M = new THREE.MeshStandardMaterial({ color, roughness: 0.85, transparent: true, opacity, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -5, polygonOffsetUnits: -10, defines: { USE_UV: "" } });
    M.onBeforeCompile = (sh) => { sh.uniforms.uGr = { value: snowGrain() }; sh.fragmentShader = "uniform sampler2D uGr;\n" + sh.fragmentShader.replace("#include <map_fragment>", "{ float n = texture2D(uGr, vec2(vUv.x * 0.09, vUv.y * 0.31)).b, m = texture2D(uGr, vec2(vUv.x * 0.02, vUv.y * 0.043)).b; diffuseColor.a *= (1.0 - smoothstep(0.35, 1.0, abs(vUv.x) + (0.5 - n) * 0.5)) * (0.55 + 0.7 * m); }"); };
    M.customProgramCacheKey = () => "dye-v2"; const m = new THREE.Mesh(g, M); m.renderOrder = 4; m.receiveShadow = true; return m;
  }

  _buildPark() {
    const c = this.course, vc = this._vcMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.6, side: THREE.DoubleSide });
    const snow = new THREE.MeshStandardMaterial({ color: 0xf5f7fc, roughness: 0.85 });
    this.markers = [];
    const keep = this.piste;
    for (const p of this.world.pistes.values()) {
      this.piste = p;
      if (p.diff !== "freeride" && !(p.data && p.data.wip) && p.length > 420 && p.width >= 24) for (const f of [0.36, 0.7]) {
        const pt = this._pointAt(p.length * f), q = this._pointAt(p.length * f + 25);
        const grade = (this.gy(pt.x, pt.z) - this.gy(q.x, q.z)) / 25;
        if (grade < 0.08 || grade > 0.5) continue;
        const side = f < 0.5 ? 1 : -1, off = side * p.width * 0.27, x = pt.x + pt.nx * off, z = pt.z + pt.nz * off;
        if (c.kickers.some((k) => Math.hypot(k.x - x, k.z - z) < 40)) continue;
        const k = { x, z, tx: pt.tx, tz: pt.tz, W: Math.min(7, p.width * 0.2), L: 10, H: 1.9, yaw: Math.atan2(pt.tx, pt.tz) };
        const geo = kickerGeometry(k.W, k.L, k.H), P = geo.attributes.position;
        for (let i = 0; i < P.count; i++) {
          const lx = P.getX(i), lz = P.getZ(i);
          P.setY(i, this.gy(x + lx * Math.cos(k.yaw) + lz * Math.sin(k.yaw), z - lx * Math.sin(k.yaw) + lz * Math.cos(k.yaw)) + P.getY(i));
        }
        geo.computeVertexNormals();
        const m = new THREE.Mesh(geo, snow);
        m.position.set(x, 0, z); m.rotation.y = k.yaw; m.castShadow = m.receiveShadow = true;
        this.root.add(m);
        c.kickers.push(k);
        for (const u of [0, 2.6, 4.9]) {
          const cx = x + pt.tx * u, cz = z + pt.tz * u, h = k.W / 2 - 0.2;
          this.root.add(this._dye(cx - pt.nx * h, cz - pt.nz * h, cx + pt.nx * h, cz + pt.nz * h, u > 4 ? 0.45 : 0.16, 0x2f62ff, 0.8));
        }
      }
    }
    // izziv: majhen startni prehod ob desnem robu začetka proge
    for (const p of this.world.pistes.values()) {
      if (p.diff === "freeride" || (p.data && p.data.wip) || p.length < 170 || (p.width <= 20 && p.length > 700)) continue; // ozke vijugaste proge so za prosto smučanje
      this.piste = p;
      const along = Math.min(34, p.length * 0.15), pt = this._pointAt(along), off = -p.width * 0.26, half = Math.min(3.6, p.width * 0.2);
      const x = pt.x + pt.nx * off, z = pt.z + pt.nz * off;
      const g = new THREE.Group(), parts = [];
      for (const s of [-1, 1]) parts.push(...this._flag(x + pt.nx * s * half, z + pt.nz * s * half, 0x5b2be0, 2.3, Math.atan2(pt.nx, pt.nz) + (s > 0 ? 0 : Math.PI)));
      const fm = new THREE.Mesh(merge(parts), vc);
      fm.castShadow = true;
      g.add(fm, this._dye(x - pt.nx * half, z - pt.nz * half, x + pt.nx * half, z + pt.nz * half, 0.5, 0x5b2be0, 0.75));
      const beam = new THREE.Mesh(new THREE.CylinderGeometry(half, half, 4.2, 28, 1, true), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, vertexShader: "varying float h; void main(){ h = uv.y; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }", fragmentShader: "varying float h; void main(){ gl_FragColor = vec4(0.46, 0.3, 0.95, pow(1.0 - h, 2.4) * 0.2); }" }));
      beam.position.set(x, this.gy(x, z) + 2.0, z);
      g.add(beam);
      this.root.add(g);
      this.markers.push({ p, x, z, tx: pt.tx, tz: pt.tz, nx: pt.nx, nz: pt.nz, half, along, group: g, side: 0 });
    }
    this.piste = keep;
  }

  /** Vrsta izziva glede na težavnost */
  _raceKind(p) { return p.diff === "black" ? "downhill" : p.diff === "red" ? "gs" : "slalom"; }

  /** Je v krogu r kaj trdega (steber, postaja, drevo)? */
  _nearObstacle(x, z, r) {
    for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) for (const o of this._nearbyObstacles(x + i * 10, z + j * 10)) if (Math.hypot(o.x - x, o.z - z) < r + (o.r || 0)) return true;
    return false;
  }

  /** Čas za zlato: iz dolžine in strmine proge (izmerjeno z vožnjami po vseh progah) */
  _refTime(p, along) {
    let e = 0;
    const P = p.points, n = P.length - 1;
    for (let i = 1; i <= n; i++) {
      if (p.cum[i] < along) continue;
      const a = Math.max(0, i - 4), b = Math.min(n, i + 3);
      e += (p.cum[i] - p.cum[i - 1]) / Math.sqrt(Math.max(0.02, (P[a].y - P[b].y) / (p.cum[b] - p.cum[a] || 1)));
    }
    return Math.round((e / REF_K * (p.width <= 20 && p.length > 700 ? 1.9 : 1) + 2) * 10) / 10;
  }

  startRace(p, along) {
    if (this.sar && this.sar.acc) return;
    if (this.world.plaza && this.energy < 10) { if (!(this._noR > performance.now())) { this._noR = performance.now() + 4000; this._banner(t("en.noRace"), t("en.tiredH"), "", 4); } return; }
    this._endRace();
    this.piste = p;
    this.free = false;
    const L = p.length, kind = this._raceKind(p), cupOn = !!(this.world._cup && this.world._cup.p === p), step = cupOn ? 27 : { slalom: 44, gs: 56, downhill: 66 }[kind], half = Math.min(p.width * 0.24, { slalom: 5, gs: 5.8, downhill: 6.8 }[kind]), amp = Math.min(p.width * 0.15, { slalom: 3.6, gs: 5, downhill: 6.2 }[kind]);
    const grp = new THREE.Group(), gates = [], gl = [];
    let side = 1;
    for (let a = along + step * 1.1; a < L - (cupOn ? 32 : 45); a += step) {
      const pt = this._pointAt(a);
      // prva vrata so v liniji s startom, nato se smer počasi vrne na sredino proge
      const base = -p.width * 0.26 * (1 - sstep(along + 10, along + 190, a));
      let off = clamp(base + side * amp * sstep(along, along + 90, a), -p.width * 0.36, p.width * 0.36);
      const busy = (o) => { const X = pt.x + pt.nx * o, Z = pt.z + pt.nz * o; return this._nearObstacle(X, Z, half + 3.5) || this._nearObstacle(X + pt.tx * 9, Z + pt.tz * 9, half + 1); };
      if (busy(off)) { const c = [0.5, -0.4, -1, 1.5, -1.6].map((k) => clamp(base + side * amp * k, -p.width * 0.36, p.width * 0.36)).find((o) => !busy(o)); if (c === undefined) continue; off = c; }
      if (this.course.kickers.some((k) => Math.hypot(k.x - pt.x - pt.nx * off, k.z - pt.z - pt.nz * off) < 12)) off = -off * 0.6;
      const x = pt.x + pt.nx * off, z = pt.z + pt.nz * off, col = side > 0 ? 0xe02440 : 0x1d5cff;
      for (const s of [-1, 1]) gl.push({ x: x + pt.nx * s * half, z: z + pt.nz * s * half, col, i: gates.length, kind, yaw: Math.atan2(pt.nx, pt.nz) + (s > 0 ? 0 : Math.PI) });
      const d = this._dye(x - pt.nx * half, z - pt.nz * half, x + pt.nx * half, z + pt.nz * half, 0.34, col, 0.62);
      grp.add(d);
      gates.push({ x, z, tx: pt.tx, tz: pt.tz, nx: pt.nx, nz: pt.nz, half, along: a, done: false, side: null, dye: d });
      side = -side;
    }
    const e = this._pointAt(L - 14), hw = Math.min(9, p.width * 0.4);
    for (const o of [0, 0.9]) grp.add(this._dye(e.x - e.nx * hw + e.tx * o, e.z - e.nz * hw + e.tz * o, e.x + e.nx * hw + e.tx * o, e.z + e.nz * hw + e.tz * o, 0.55, o ? 0xe02440 : 0x222433, 0.8));
    const fp = [];
    for (const s of [-1, 1]) for (const o of [0, 1.6]) fp.push(...this._flag(e.x + e.nx * s * hw + e.tx * o, e.z + e.nz * s * hw + e.tz * o, 0xe02440, 2.6, Math.atan2(e.nx, e.nz)));
    grp.add(new THREE.Mesh(merge(fp), this._vcMat));
    const gm = buildGates(gl, (a, b) => this.gy(a, b), this.envT); grp.add(gm.mesh);
    this.root.add(grp);
    let best = null;
    try { best = (JSON.parse(localStorage.getItem("skiresort1.splits") || "{}")[`${this.d.id}/${p.data.name}`]) || null; } catch (err) { /* brez shrambe */ }
    this.course.gates = gates;
    this.race = { p, kind, along, grp, gm, t: 0, missed: 0, passed: 0, next: 0, splits: [], best: cupOn ? null : best, ref: Math.round((cupOn ? this.world._cup.c.ref || 22 : this._refTime(p, along)) * (this.cond ? this.cond.t : 1) * 10) / 10 };
    this.world.skiRacing = true;
    this.score = 0; this.penalty = 0; this.trickLog = []; this.topSpeed = 0; this.totalAir = 0;
    for (const m of this.markers) m.group.visible = false;
    this._markNext();
    this._hideResult();
    this._banner(`${t("ski.k." + kind)} · ${p.data.name}`, t("ski.goal"), t(DIFFICULTIES[p.diff].nameKey), 3.6);
    if (this.opts.onCue) this.opts.onCue("start");
  }

  _markNext() {
    if (this.race.gm) this.race.gm.next(this.race.next);
    this.course.gates.forEach((g, i) => { g.dye.material.opacity = i === this.race.next ? 0.95 : g.done ? 0.18 : 0.5; });
  }

  _dropGates(grp) {
    this.root.remove(grp);
    grp.traverse((o) => { if (o.geometry) o.geometry.dispose(); if (o.customDepthMaterial) o.customDepthMaterial.dispose(); if (o.material && o.material !== this._vcMat && o.material !== this._lumpM) o.material.dispose(); });
  }

  _endRace() {
    const r = this.race;
    if (!r) return;
    if (r.grp) this._dropGates(r.grp);
    this.course.gates = [];
    this.race = null; this.world.skiRacing = false;
    this.free = true;
    for (const m of this.markers) { m.group.visible = true; m.side = 0; }
  }

  /** Ponovi izziv od starta */
  retryRace(p) {
    const m = this.markers.find((q) => q.p === p);
    if (!m) return;
    this._endRace();
    this._hideResult();
    this.piste = p;
    this._resetRun(Math.max(2, m.along - 9));
    this.pos.x += m.nx * -p.width * 0.26; this.pos.z += m.nz * -p.width * 0.26;
    this.pos.y = this._groundY(this.pos.x, this.pos.z);
    this.startRace(p, m.along);
  }


  /* ---------------------------------------------------------------
     SLEDI SMUČI (obroč segmentov)
     --------------------------------------------------------------- */

  /** Odtis obeh smuči: ozka zareza pri rezanju, širok pas pri zdrsavanju */
  _addTrack(dt) {
    if (!this.tracks) return;
    const sp = Math.hypot(this.vel.x, this.vel.z);
    if (sp < 0.15) return;
    const fx = Math.sin(this.yaw), fz = Math.cos(this.yaw);
    const powder = this.surf === "powder" || this.surf === "offpiste";
    this._trackAcc = (this._trackAcc || 0) + sp * dt;
    const step = Math.abs(this.slip) > 0.12 ? 0 : 0.16;
    if (this._trackAcc < step) return;
    const side = Math.abs(Math.sin(this.slip)) * this._trackAcc * 1.9;   // širina pometenega pasu
    this._trackAcc = 0;
    const ld = Math.abs(this.lean), tn = Math.sign(this.lean), sk = Math.abs(this.slip), hard = 1 - this.icy * 0.8, cs = this.cond ? this.cond.sink : 0;
    for (const s of [1, -1]) {
      const outer = s * this.lean < 0 ? 1 : 0, st = this.stance, lead = outer ? 0 : 0.12 * ld, X = this.pos.x + fz * s * st + fx * lead, Z = this.pos.z - fx * s * st + fz * lead;
      if (powder) { this.tracks.stamp(X, Z, fx, fz, 0.85, Math.max(0.15, side + 0.05), clamp((this.sink || 0.06) * 2.6 + 0.1, 0.2, 0.5), 0, 0.5); continue; }
      if (sk < 0.14 || side < 0.05) {
        // drsna ploskev zgladi rebra, robnik zareže ozko zarezo in vrže sneg navzven
        const cut = clamp((0.02 + ld * (outer ? 0.2 : 0.11)) * hard + cs * 1.5, 0.008, 0.26), off = 0.03 * tn * Math.min(1, ld * 4), w = 0.052 + (1 - Math.min(1, ld * 3)) * 0.026;
        this.tracks.stamp(X, Z, fx, fz, 0.85, 0.068, 0.012 * hard + cs, 0, 0.95); this.tracks.stamp(X + fz * off, Z - fx * off, fx, fz, 0.85, w * 1.9, cut, -tn, 0.5);
      } else this.tracks.stamp(X, Z, fx, fz, 0.85, Math.max(0.12, side + 0.06), clamp((0.05 + sk * 0.07 + ld * 0.05) * hard + cs * 1.5, 0.02, 0.24), -tn, 1);
    }
    // v globokem snegu telo in čevlji potegnejo skupni jarek z nasutima robovoma
    if (powder) this.tracks.stamp(this.pos.x - fx * 0.2, this.pos.z - fz * 0.2, fx, fz, 0.8, 0.62 + side + ld * 0.22, clamp((this.sink || 0.06) * 1.25, 0.05, 0.22));
    this.ribbon.add(this.pos.x, this.pos.z, fz, -fx, powder ? 0.26 : 0.18, powder);
  }

  /* ---------------------------------------------------------------
     OVIRE: drevesa, stebri, postaje, objekti, hiše
     --------------------------------------------------------------- */
  _buildObstacleGrid() {
    const w = this.world;
    const cell = 16;
    const grid = new Map();
    const add = (x, z, r, kind) => {
      const ix = Math.floor(x / cell), iz = Math.floor(z / cell);
      const key = ix * 100003 + iz;
      let list = grid.get(key);
      if (!list) grid.set(key, (list = []));
      list.push({ x, z, r, kind, id: list.length + key * 1000 });
    };
    for (const im of w.trees || []) {
      for (let i = 0; i < im.count; i++) {
        im.getMatrixAt(i, _m4);
        _v1.setFromMatrixPosition(_m4);
        _v2.setFromMatrixScale(_m4);
        add(_v1.x, _v1.z, clamp(_v2.y * 0.04, 0.45, 0.9), "tree");
      }
    }
    for (const L of w.lifts.values()) {
      const plan = planLiftLine(this.d, L.data.bottom, L.data.top, L.type, { ignoreLimits: true });
      for (const tw of plan.towers) add(tw.x, tw.z, 0.9, "tower");
      const st = (LIFT_TYPES[L.type].visual.stationSize || [8, 5, 6])[0] * 0.55;
      add(L.A.x, L.A.z, st, "station");
      add(L.B.x, L.B.z, st, "station");
    }
    for (const b of w.buildings.values()) add(b.x, b.z, (b.footprint || 14) * 0.42, "building");
    for (const s of w.villageSpots || []) if (!(w.houseObs && this.d.core && Math.abs(s.x + 50) < 1230 && s.z > -2080 && s.z < 480)) add(s.x, s.z, 6 * (s.scale || 1), "building");
    for (const s of w.houseObs || []) add(s.x, s.z, s.r, "building");
    for (const p of w.pistes.values()) if (p.gear) for (const s of p.gear.obs) add(s.x, s.z, s.r, "net");
    for (const p of w.pistes.values()) if (p.guns) for (const s of p.guns.pos) add(s.x, s.z, 0.7, "tower");
    for (const s of w.rocks || []) if (s.s > 0.6) add(s.x, s.z, s.r, "rock");
    if (w.plaza) for (const s of w.plaza.obs) add(s.x, s.z, s.r, "building");
    if (w.church) add(w.church.position.x, w.church.position.z, 9, "building");
    this._obstacleGrid = { grid, cell };
  }

  _nearbyObstacles(x, z) {
    const og = this._obstacleGrid, out = [];
    if (og) {
      const ix = Math.floor(x / og.cell), iz = Math.floor(z / og.cell);
      for (let dx = -1; dx <= 1; dx++) for (let dz = -1; dz <= 1; dz++) {
        const list = og.grid.get((ix + dx) * 100003 + (iz + dz));
        if (list) for (const o of list) out.push(o);
      }
    }
    if (this.world.groomLive) for (const g of this.world.groomers) if (g.piste && Math.abs(g.group.position.x - x) < 30 && Math.abs(g.group.position.z - z) < 30) out.push({ x: g.group.position.x, z: g.group.position.z, r: 2.5, kind: "tower", id: "cat" + g.index });
    const RG = this.world.raceGuns; if (RG) for (const q of RG.pos) if (Math.abs(q.x - x) < 24 && Math.abs(q.z - z) < 24) out.push(q.ob || (q.ob = { x: q.x, z: q.z, r: 0.8, kind: "tower", id: "rg" + Math.round(q.x) + "_" + Math.round(q.z) }));
    if (this.forest && this.forest.ims.length) {
      const T = this.forest.T, i = Math.floor(x / T), j = Math.floor(z / T);
      for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) for (const o of this.forest.tile(i + a, j + b)) out.push(o);
    }
    return out;
  }

  /* ---------------------------------------------------------------
     TLA: teren + skakalnice
     --------------------------------------------------------------- */
  /** Višina rampe; položne strani, ext podaljša profil čez rob (za naklon na odskoku) */
  _kickerHeight(x, z, ext = 0) {
    if (!this.course) return 0;
    let best = 0;
    for (const k of this.course.kickers) {
      const dx = x - k.x, dz = z - k.z;
      const u = dx * k.tx + dz * k.tz + k.L / 2, v = Math.abs(dx * -k.tz + dz * k.tx) - k.W / 2;
      if (u < 0 || u > k.L + ext || v > 3.2) continue;
      const h = (u > k.L ? k.H * (1 + 1.6 * (u - k.L) / k.L) : kickerProfile(u, k.L, k.H)) * (v > 0 ? 1 - sstep(0, 3.2, v) : 1);
      if (h > best) best = h;
    }
    return best;
  }

  _groundY(x, z) {
    const T = this.world.tunnel; if (T && this.pos && this.pos.y > T.y + 5.6 && Math.abs(this.pos.x - T.x) < 26 && Math.abs(this.pos.z - T.z) < 26) { const dx = x - T.x, dz = z - T.z; if (Math.abs(dx * T.tx + dz * T.tz) < T.half + 0.6 && Math.abs(dx * T.nx + dz * T.nz) < 14) return Math.max(T.deck, this.gy(x, z)); }      // vožnja čez most
    return this.gy(x, z) + this._kickerHeight(x, z);
  }

  _groundNormal(x, z, out, e = 0.45) {
    const H = (a, b) => this.gy(a, b) + this._kickerHeight(a, b, 1);
    const hx = (H(x + e, z) - H(x - e, z)) / (2 * e);
    const hz = (H(x, z + e) - H(x, z - e)) / (2 * e);
    return out.set(-hx, 1, -hz).normalize();
  }

  /* ---------------------------------------------------------------
     NAPREDEK NA PROGI
     --------------------------------------------------------------- */
  _trackProgress() {
    if (this.free && this.surfInfo && this.surfInfo.k > 0.5) {
      if (this.surfInfo.p !== this.piste) {
        this.piste = this.surfInfo.p;
        const near = this._titled === this.piste.id || this.piste.data.name.startsWith("Povezava");
        if (!near) this._title(this.piste);
      }
      this.progressIdx = this.surfInfo.idx;
      this.lateral = Math.abs(this.surfInfo.off);
      this.onPiste = true;
      return;
    }
    const pts = this.piste.points;
    let best = this.progressIdx, bd = Infinity;
    for (let i = Math.max(0, best - 25), e = Math.min(pts.length - 1, best + 60); i <= e; i++) {
      const d = (pts[i].x - this.pos.x) ** 2 + (pts[i].z - this.pos.z) ** 2;
      if (d < bd) { bd = d; best = i; }
    }
    this.progressIdx = best;
    this.lateral = Math.sqrt(bd);
    this.onPiste = this.piste.diff !== "freeride" && this.lateral < this.piste.width * 0.55;
  }

  /* ---------------------------------------------------------------
     TOČKE IN KOMBO
     --------------------------------------------------------------- */
  _addScore(points, label, kind = "trick") {
    if (kind !== "carve") {
      if (this.comboTimer > 0) this.combo = Math.min(SKI.comboMax, this.combo + 1);
      this.comboTimer = SKI.comboWindowSec;
    }
    const pts = Math.round(points * this.combo);
    this.score += pts;
    if (label) {
      this._trickText(`${label} +${pts}`);
      this.trickLog.push({ label, pts });
    }
    return pts;
  }

  _breakCombo() {
    this.combo = 1;
    this.comboTimer = 0;
  }

  /* ---------------------------------------------------------------
     ZANKA
     --------------------------------------------------------------- */
  update(dt) {
    if (!this.active || this.paused) return;
    if (this.cat) { this._catUpdate(Math.min(dt, 0.12)); return; }
    if (this.live) this._liveTick(Math.min(dt, 0.25));
    dt = Math.min(dt, 0.25);   // čas teče enako hitro tudi pri nizkem številu sličic
    const I = this.input, inp = I.read();
    if (this.state === "rescue" && I.mapPressed) I.mapPressed = false;
    if (I.exitPressed) { I.exitPressed = false; if (this.opts.onPause && this.opts.onPause()) return; this.stop(); return; }
    if (I.mapPressed) { I.mapPressed = false; if (!this.race && this.opts.onMap) { this.opts.onMap(); return; } }
    if (I.rewindPressed) { I.rewindPressed = false; if (!this.sar || this.sar.phase === "go") this.rewind(); }
    if (I.camPressed) { I.camPressed = false; this.cycleCamera(); }
    if (I.liftPressed) { I.liftPressed = false; if (this.sar && this.sar.phase !== "go") { /* s sanmi ne na žičnico */ } else if (this.state === "run" && !this.race && this.world.plaza && plzK(this.pos.x, this.pos.z) < 1.75) this.goPlaza(); else this.takeLift(); }
    if (I.tuckPressed) { I.tuckPressed = false; if (this.state === "run") { I.tkWas = this.tuckOn; this.tuckOn = I.stick || I.tuckTap || I.tuckUp ? true : !this.tuckOn; I.used.tuck = (I.used.tuck || 0) + 1; if (this.opts.onCue) this.opts.onCue("tap"); } }
    if (I.tuckUp) { I.tuckUp = false; this.tuckOn = false; }
    if (I.tuckTap) { I.tuckTap = false; if (I.tkWas) this.tuckOn = false; }
    if (I.backPressed) { I.backPressed = false; this.backToPiste(); if (!this.active) return; }
    this._conditions(false, dt);
    if (I.snackPressed) { I.snackPressed = false; if (!this.sar || this.sar.phase === "go") this.goPlaza(); }

    if (this.state === "run") {
      // naravnost = samodejno jajce
      const sp = this.vel.length();
      if (inp.brake || (this.skid > 1 && sp > 6)) this.tuckOn = false;      // zavora ali oddrsavanje vzravna
      else if (this.live && !I.override) { const s = Math.abs(inp.steer); this.tuckOn = this.tuckOn ? s < 0.66 : s < 0.45 && this.skid < 0.5; }      // tekma: preža pride sama, ko smučka teče; za oster zavoj se smučar dvigne
      else if (I.stick && !I.override && this.skid < 0.5) this.tuckOn = true;      // dokler držiš gumb, se smučar vrne v smuk
      if (this.tuckOn && this.onGround) inp.tuck = true;
      if (inp.tuck) this._assist(inp);
      if (this.sar) this._sarInput(inp);
      if (this.live) this._liveInput(inp);
      const fin = this.fin && this._finish(dt, inp);
      const steps = Math.ceil(dt / (1 / 120)), h = dt / steps;
      for (let i = 0; i < steps && this.state === "run" && !fin; i++) { this._physics(h, inp); inp.jumpPressed = false; inp.pop = 0; }
      this.time += dt;
      if (this.comboTimer > 0) { this.comboTimer -= dt; if (this.comboTimer <= 0) this.combo = 1; }
      this.history.push([this.pos.x, this.pos.y, this.pos.z, this.yaw, this.lean, this.vel.x, this.vel.y, this.vel.z]);
      if (this.history.length > 420) this.history.splice(0, 60);
      if (this.state === "run" && !this.fin) { this._windPush(dt); this._checkCourse(dt); }
      if (this.state === "run" && !this.fin) this._offPiste(dt);
    } else if (this.state === "crash") {
      this._crashUpdate(dt);
      this.time += dt;
      if (this.race) this.race.t += dt;
    } else if (this.state === "lift") this._liftUpdate(dt, inp);
    else if (this.state === "rewind") this._rewindUpdate(dt);
    else if (this.state === "eat") this._eatUpdate(dt);
    else if (this.state === "rescue") this._rescueUpdate(dt);
    if (!this.active) return;
    this._sarUpdate(dt); if (!this.active) return;
    this._stamina(dt);
    this.patch.update(this.pos.x, this.pos.z, this.vel.x, this.vel.z);
    this.patch._fineMove(this.pos.x, this.pos.z, -Math.sin(this.camAng || this.yaw), -Math.cos(this.camAng || this.yaw));
    this.forest.update(this.pos.x, this.pos.z);
    this._animateSkier(dt, inp);
    if (this.tracks) this.tracks.flush(this.pos.x, this.pos.z);
    { const N = this.world.night || 0, nr = this.live ? 65 : 0; if (this._bib !== nr) { this._bib = nr; this.skier.race(nr); } if (this.envT) this.skier.env(this.envT, lerp(0.62, 0.05, N)); if (this.race && this.race.gm) { this.race.gm.tick(dt); this.race.gm.t.uE.value = lerp(1, 0.3, N); } this.snowFx.material.uniforms.uBright.value = lerp(1.16, 0.4, N); }
    this.snowFx.update(dt, 0.4, 0.2);
    if (this.state === "eat") this._eatPose(); if (this.world.peopleAB && !this.skier.hasReal) this.skier.real(this.world.peopleAB); this.skier.flesh();
    if (this.state === "eat") { this._eatCam(dt); } else if (this.state === "rescue") this._rescueCam(dt); else { this._updateCamera(dt); if (this.fin) this._finCam(dt); }
    this.air.update(this.world.camera, this.vel, this.state === "run" ? 0.85 * clamp((this.vel.length() - 4) / 11, 0, 1) : 0);
    this.rush.update(this, dt);
    this._updateHud(dt);
    this._staminaHud(); this._rescueHud(); if ((this._stT = (this._stT || 0) + dt) > 0.35) { this._stT = 0; this._snowText(); }
  }

  /**
   * Fizika smuči na robnikih: smuči tečejo skoraj brez trenja v svoji smeri,
   * bočno pa jih drži sneg z omejeno silo. Zavoj nastane iz te sile (rezan
   * zavoj ne jemlje hitrosti); če je ne zmore, smuči zdrsavajo in zavirajo.
   */
  _physics(dt, inp) {
    const pos = this.pos, vel = this.vel, d = this.d;
    this._lastInput = inp;
    this.steerS = lerp(this.steerS, inp.steer, 1 - Math.exp(-dt * (Math.sign(inp.steer) !== Math.sign(this.steerS) && inp.steer ? 9.5 : Math.abs(inp.steer) > Math.abs(this.steerS) ? (this.live ? 9 : 6.8) : 8) * (1 - 0.45 * (this.tired || 0))));
    const info = this.surface.query(pos.x, pos.z, this._qi || (this._qi = {}));
    const race = raceW(d.core, pos.x, pos.z) > 0.5, onRun = race || (!!info && info.k > 0.5);
    const surf = onRun ? "groomed" : surfaceAt(d, pos.x, pos.z) === "ice" ? "ice" : "powder";
    this.surf = surf;
    this.surfInfo = info;
    const quality = race ? 1 : onRun ? clamp(info.p.quality, 0, 1) : 0, C = this.cond || SNOW.packed;
    this.icy = C.ice && surf !== "ice" ? C.ice * icePatch(pos.x, pos.z) * (onRun ? 1 : 0.6) : surf === "ice" ? 1 : 0;

    if (this.onGround) {
      const n = this._groundNormal(pos.x, pos.z, _n);
      // hitrost sledi površini (brez izgube na blagih pregibih)
      let sp0 = vel.length();
      const vn = vel.dot(n);
      vel.addScaledVector(n, -vn);
      const sp1 = vel.length();
      if (sp1 > 0.01 && Math.abs(vn) < sp0 * 0.35) vel.multiplyScalar(sp0 / sp1);
      // gravitacija vzdolž površine
      const gs = G * dt;
      vel.x += gs * n.y * n.x; vel.y += gs * (n.y * n.y - 1); vel.z += gs * n.y * n.z;

      // ukrivljenost terena v smeri vožnje → obremenitev in odskok
      const vh = Math.hypot(vel.x, vel.z);
      let aV = 0;
      if (vh > 2) {
        const ux = vel.x / vh * 0.9, uz = vel.z / vh * 0.9;
        aV = vh * vh * (this.gy(pos.x + ux, pos.z + uz) + this.gy(pos.x - ux, pos.z - uz) - 2 * this.gy(pos.x, pos.z)) / 0.81;
      }
      this.load = lerp(this.load, clamp(1 + aV / G, 0, 3), 1 - Math.exp(-dt * 14));
      const N = Math.max(1.5, G * n.y + aV);

      // osi smuči
      let speed = vel.length();
      _f.set(Math.sin(this.yaw), 0, Math.cos(this.yaw));
      _f.addScaledVector(n, -_f.dot(n)).normalize();
      _v3.crossVectors(n, _f);                         // levo
      let vf = vel.dot(_f), vl = vel.dot(_v3);
      const sgn = vf >= -0.3 ? 1 : -1;                 // vzvratna vožnja (switch)
      this.switchRide = sgn < 0;
      const slip = speed > 0.4 ? Math.atan2(vl, Math.abs(vf)) : 0;
      this.slip = slip;

      // obračanje smuči
      const st = this.steerS;
      // ritem: hiter preklop iz zavoja v zavoj doda zagon (pri nizki in srednji hitrosti)
      if (Math.abs(st) > 0.3) {
        const sg = Math.sign(st);
        if (this.turnSign && sg !== this.turnSign && this.turnPeak > 0.45 && speed < 13 && !inp.brake) vel.addScaledVector(_f, sgn * 0.5 * (1 - speed / 16));
        if (sg !== this.turnSign) { this.turnSign = sg; this.turnPeak = 0; }
        this.turnPeak = Math.max(this.turnPeak || 0, Math.abs(st));
      }
      let want;
      if (inp.brake && speed > 1.2) {
        if (Math.abs(st) > 0.25) this.brakeSide = Math.sign(st);
        else if (!this.brakeSide) this.brakeSide = slip * sgn > 0 ? -1 : 1;
        let diff = Math.atan2(vel.x, vel.z) + (sgn < 0 ? Math.PI : 0) + this.brakeSide * 1.32 - this.yaw;
        diff = Math.atan2(Math.sin(diff), Math.cos(diff));
        want = clamp(diff * 6, -4.6, 4.6);
      } else {
        this.brakeSide = 0;
        // polmer zavoja: pri isti obremenitvi robnika raste s kvadratom hitrosti
        const rate = Math.min(2.9, (this.live ? 17.5 : 15.5) / Math.max(5, speed)) * (1 - 0.22 * (this.tired || 0)) * (inp.tuck ? (this.live ? lerp(0.5, 0.7, Math.abs(st)) : lerp(0.62, 0.84, Math.abs(st))) : 1) * (surf === "powder" ? 0.82 : 1);
        const align = slip * sgn * 4.2 * clamp(speed / 4, 0, 1) * (1 - Math.abs(st) * 0.62);
        want = st * rate + align;
      }
      this.yawV = lerp(this.yawV, want, 1 - Math.exp(-dt * (inp.brake ? 8 : surf === "powder" ? 6.5 : 9.5)));
      this.yaw += this.yawV * dt;

      // bočna sila robnikov
      const as = Math.abs(slip);
      let mu = surf === "groomed" ? 1.62 * (0.72 + 0.28 * quality) : surf === "ice" ? 0.68 : 1.15;
      mu *= C.mu * lerp(1, 0.52, this.icy) * (1 - 0.2 * (this.tired || 0));
      mu *= lerp(1, 0.7, sstep(0.18, 0.7, as)) * (inp.brake ? 0.92 : 1);
      const maxDv = mu * N * dt;
      const dvl = clamp(-vl, -maxDv, maxDv);
      vel.addScaledVector(_v3, dvl);
      this.latAcc = lerp(this.latAcc, dvl / dt, 1 - Math.exp(-dt * 12));
      this.skid = lerp(this.skid, Math.abs(vl) > maxDv ? Math.min(1.5, Math.abs(vl) / 6) : 0, 1 - Math.exp(-dt * 12));
      speed = vel.length();

      // trenje vzdolž smuči, zrak, pršič
      let mk = surf === "groomed" ? 0.03 + (1 - quality) * 0.028 : surf === "ice" ? 0.024 : lerp(0.1, 0.06, clamp(speed / 9, 0, 1)); // v pršiču smuči splavajo šele s hitrostjo
      mk = Math.max(0.014, mk + (onRun ? C.fr : C.fr * 0.6) - this.icy * 0.014);
      const rock = onRun ? 0 : rockiness(d, pos.x, pos.z);
      if (rock > 0.6) mk += rock * 0.25;
      if (this.live) {      // tekmovalni motor: čist rez po robniku skoraj nič ne stane, zdrs in pozen, sunkovit zavoj pa veliko
        const a = Math.abs(this.latAcc), sk = this._sk = sstep(0.05, 0.3, as); mk += 0.004 * Math.max(0, a - 5) + sk * 0.11 * clamp(speed / 14, 0, 1); this.clean = lerp(this.clean === undefined ? 1 : this.clean, a > 4 && sk < 0.25 ? 1 : a > 4 ? 0 : 0.5, 1 - Math.exp(-dt * 3));
        if (a > 6.5) this.pump = Math.min(1, (this.pump || 0) + dt * 1.6 * (1 - sk)); else if (this.pump > 0.3 && a < 3.5) { vel.addScaledVector(_f, sgn * 0.75 * this.pump); this.kick = this.pump; this.pump = 0; } else this.pump = Math.max(0, (this.pump || 0) - dt * 0.6);      // energija iz ukrivljene smučke ob izhodu iz zavoja
      } else mk += Math.abs(this.lean) * 0.022;
      if (this.tired > 0.66) mk += 0.34 * (this.tired - 0.66) * 3 * sstep(7, 13, speed);   // prazen smučar pelje počasi
      const flat = this.live && this.live.C.gl && surf === "groomed" ? this.live.C.gl * (1 - sstep(0.1, 0.21, -_f.y * sgn)) : 0; mk *= 1 - 0.45 * flat;      // tekmovalna drsna ploskev na položnem: smučka obdrži hitrost s strmine
      const drag = (1 - 0.45 * flat) * SKI.airDrag * (inp.tuck ? lerp(this.live ? 0.36 : SKI.tuckDragMult, 1, (this.live ? 0.3 : 0.45) * Math.abs(st)) : this.live ? 0.86 : 1) * speed * speed / SKI.mass;
      const ns = Math.max(0, speed - (mk * N + drag) * dt);
      if (speed > 0) vel.multiplyScalar(Math.min(ns, SKI.maxSpeedKmh / 3.6) / speed);
      speed = ns;
      if (inp.brake && speed < 0.7) { vel.set(0, 0, 0); speed = 0; }

      // odrivanje s palicami
      this.poling = !inp.brake && speed < 6 && this.state === "run";
      if (this.poling) vel.addScaledVector(_f, sgn * 8 * (1 - speed / 9) * Math.max(0, Math.sin(this.polePhase)) * 1.7 * dt);
      // stalen zagon do okoli 50 km/h, razen med zaviranjem in navkreber
      if (!inp.brake && speed < 12 && _f.y * sgn < 0.06 && this.state === "run") vel.addScaledVector(_f, sgn * 5.2 * (1 - speed / 12) * (1 - 0.4 * (this.tired || 0)) * dt);

      this.edge = clamp(Math.abs(this.lean) * 0.9 + this.skid * 0.5, 0, 1.4) * clamp(speed / 6, 0, 1);
      if (this.live && this.race && this.state === "run") this._anTick(dt, speed, !!inp.brake);
      this.shake = lerp(this.shake, (surf === "groomed" ? (1 - quality) * 0.4 + (C.fresh || C.wet ? 0 : 0.12) + this.icy * 0.45 : 0.25) * clamp(speed / 18, 0, 1) + this.skid * 0.3, 1 - Math.exp(-dt * 6));

      // premik
      const ox = pos.x, oz = pos.z;
      const kick0 = this._kickerHeight(ox, oz);
      pos.x += vel.x * dt; pos.z += vel.z * dt;
      const gyN = this._groundY(pos.x, pos.z), kick1 = this._kickerHeight(pos.x, pos.z);
      const calm = !!this.live || inp.tuck, absorb = inp.jump ? 1.5 : this.live ? 17 : inp.tuck ? 11 : 9.5;
      if (kick0 > 1 && kick1 === 0 && speed > 3) {
        pos.y += vel.y * dt;
        this._wasOnKicker = true;
        this._takeoff(false);
      } else if (kick1 === 0 && kick0 === 0 && aV < -(G + absorb) && speed > 7) {
        pos.y += vel.y * dt + 0.01;
        this._wasOnKicker = false;
        // prelom v smuku: smučar ga "pogoltne" s koleni in se drži blizu snega
        if (calm && !inp.jump) { const h = Math.hypot(vel.x, vel.z) || 1, L = clamp(h * 0.62, 7, 18), w = ((this.gy(pos.x + (vel.x / h) * L, pos.z + (vel.z / h) * L) - pos.y) / L) * h + 0.5 * G * (L / h); if (vel.y > w) vel.y = lerp(vel.y, w, 0.85); }
        this._takeoff(false);
      } else pos.y = gyN;

      // skok: drži za počep, spusti za odriv
      if (this.onGround) {
        if (inp.pop) { this.charging = true; this.charge = inp.pop; }
        if (inp.jumpPressed) this.charging = true;
        if (this.charging && inp.jump) this.charge = Math.min(1, this.charge + dt / 0.4);
        else if (this.charging) {
          const p = lerp(0.55, 1, this.charge) * (kick1 > 0.3 ? 1.35 : 1);
          vel.addScaledVector(n, SKI.jumpImpulse * p * 0.85 * (1 - 0.4 * (this.tired || 0)));
          pos.y += 0.04;
          this._wasOnKicker = kick1 > 0.2;
          this._takeoff(true);
        }
      }
      if (this.state === "run") this._collide(ox, oz, speed);
      if (this.onGround && this.state !== "crash") { this._addTrack(dt); this._sprayGround(dt, surf, speed); }
      // carving točke
      if (Math.abs(this.lean) > 0.55 && this.skid < 0.25 && speed > 9) {
        this.carveAcc += dt;
        if (this.carveAcc >= 1) { this.carveAcc -= 1; this._addScore(TRICKS.carve.points, null, "carve"); }
      }
      if (speed < 0.8) this.stillTimer += dt; else this.stillTimer = 0;
      this.topSpeed = Math.max(this.topSpeed, speed);
    } else {
      // ---- v zraku ----
      this.load = lerp(this.load, 0, 1 - Math.exp(-dt * 8));
      this.skid = 0; this.edge = 0; this.latAcc = lerp(this.latAcc, 0, 1 - Math.exp(-dt * 5));
      vel.y -= G * dt;
      const speed = vel.length();
      const drag = SKI.airDrag * 0.7 * speed * speed / SKI.mass;
      if (speed > 0) vel.multiplyScalar(Math.max(0, speed - drag * dt) / speed);
      pos.addScaledVector(vel, dt);
      this.airTime += dt;
      this.totalAir += dt;
      // obrati z vztrajnostjo: levo/desno = obrat, gor/dol = salto, presledek = grab
      const flipIn = inp.tuck ? 1 : inp.brake ? -1 : Math.abs(inp.vert) > 0.4 ? -Math.sign(inp.vert) : 0;
      if (!this._armSpin && Math.abs(inp.steer) < 0.3) this._armSpin = true;
      if (!this._armFlip && flipIn === 0) this._armFlip = true;
      if (this.live) this._armSpin = this._armFlip = false;      // na tekmi v zraku ni obratov
      const si = this._armSpin && Math.abs(inp.steer) >= 0.3 ? inp.steer : 0, fi = this._armFlip ? flipIn : 0;
      const tuckBoost = inp.jump ? 1.18 : 1;
      if (si) this.spinV = lerp(this.spinV, si * 7.4 * tuckBoost, 1 - Math.exp(-dt * 6));
      else { const tgt = Math.round((this.spin + this.spinV * 0.12) / Math.PI) * Math.PI; this.spinV = lerp(this.spinV, clamp((tgt - this.spin) * 7, -5.5, 5.5), 1 - Math.exp(-dt * 9)); }
      if (fi) this.flipV = lerp(this.flipV, fi * 6.2 * tuckBoost, 1 - Math.exp(-dt * 5));
      else { const tgt = Math.round((this.flip + this.flipV * 0.12) / TAU) * TAU; this.flipV = lerp(this.flipV, clamp((tgt - this.flip) * 7, -5, 5), 1 - Math.exp(-dt * 8)); }
      this.spin += this.spinV * dt;
      this.flip += this.flipV * dt;
      if (inp.jump && this.airTime > 0.2) this.grabTime += dt;
      const gyA = this._groundY(pos.x, pos.z);
      if (pos.y <= gyA) { pos.y = gyA; this._land(); }
      if (this.state === "run") this._collide(pos.x - vel.x * dt, pos.z - vel.z * dt, speed, true);
      this.topSpeed = Math.max(this.topSpeed, speed);
    }

    if (!inside(d, pos.x, pos.z, 25)) {
      pos.x = clamp(pos.x, -d.half + 25, d.half - 25);
      pos.z = clamp(pos.z, -d.half + 25, d.half - 25);
      vel.multiplyScalar(0.2);
    }
  }

  _takeoff(ollie) {
    this.ribbon.cut();
    const inp = this._lastInput || { steer: 0, vert: 0, tuck: false, brake: false };
    this._armSpin = Math.abs(inp.steer) < 0.3;
    this._armFlip = !inp.tuck && !inp.brake && Math.abs(inp.vert) < 0.4;
    this.onGround = false;
    this.input.setAir(true);
    this.charging = false;
    this.charge = 0;
    this.pop = ollie ? 1 : 0.4;
    this.airTime = 0;
    this.spin = this.flip = 0;
    this.spinV = this._armSpin ? 0 : 0;
    this.flipV = 0;
    this.grabTime = 0;
    this.takeoffKicker = !!this._wasOnKicker;
  }

  _land() {
    const vel = this.vel;
    const n = this._groundNormal(this.pos.x, this.pos.z, _n);
    const impact = -vel.dot(n);
    const air = this.airTime;
    this.onGround = true;
    // ostanek obrata/salta
    const spinAbs = Math.abs(this.spin);
    const rs = ((this.spin % TAU) + TAU) % TAU;
    const dist0 = Math.min(rs, TAU - rs);
    const distPi = Math.abs(rs - Math.PI);
    const rf = ((this.flip % TAU) + TAU) % TAU;
    const flipRes = Math.min(rf, TAU - rf);
    let switchLand = false;
    const lim = this.live ? SKI.crashImpactMs * 1.6 : SKI.crashImpactMs;
    let ok = impact < lim;
    if (ok && dist0 > 0.95) {
      if (distPi < 0.75 && spinAbs > 2) switchLand = true;
      else ok = false;
    }
    if (ok && flipRes > 0.85) ok = false;
    if (!ok) {
      this._crash(impact >= lim ? "impact" : "rotation");
      return;
    }
    // odstrani normalno komponento, izguba ob udarcu
    vel.addScaledVector(n, impact);
    vel.multiplyScalar(clamp(1 - impact * 0.025, 0.6, 1));
    this.compress = clamp(impact / 8, air > 0.25 ? 0.25 : 0, 1);
    this.yawV = 0;
    this.input.setAir(false);
    if (switchLand) this.yaw += Math.PI;
    this.skier.body.quaternion.identity();
    if (impact > 2 || air > 0.5) this._puff(this.pos.x, this.pos.y + 0.1, this.pos.z, Math.round(10 + impact * 5), 1.6 + impact * 0.3, 0.5);

    // triki
    if (air > 0.35) {
      const halfTurns = Math.round(spinAbs / Math.PI);
      const flips = Math.round(Math.abs(this.flip) / TAU);
      const parts = [];
      let pts = 0;
      if (halfTurns >= 4) { pts += TRICKS.spin720.points; parts.push(t(TRICKS.spin720.nameKey)); }
      else if (halfTurns === 3) { pts += TRICKS.spin540.points; parts.push(t(TRICKS.spin540.nameKey)); }
      else if (halfTurns === 2) { pts += TRICKS.spin360.points; parts.push(t(TRICKS.spin360.nameKey)); }
      if (flips >= 1) {
        const tr = this.flip < 0 ? TRICKS.backflip : TRICKS.frontflip;
        pts += tr.points * flips;
        parts.push((flips > 1 ? `${flips}× ` : "") + t(tr.nameKey));
      }
      if (this.grabTime > 0.35) { pts += TRICKS.grab.points + Math.round(this.grabTime * 100); parts.push(t(TRICKS.grab.nameKey)); }
      if (this.takeoffKicker && air > 0.8) pts += Math.round(air * 120); // Big Air višina
      _f.set(Math.sin(this.yaw), 0, Math.cos(this.yaw));
      const sp = vel.length();
      const align = sp > 1 ? Math.abs(_v1.copy(vel).normalize().dot(_f)) : 1;
      if (pts > 0 && impact < 4.5 && align > 0.92) { pts += TRICKS.perfectLanding.points; parts.push(t(TRICKS.perfectLanding.nameKey)); }
      if (pts > 0) {
        this._addScore(pts, parts.join(" + "));
      }
    }
    this.spin = 0;
    this.flip = 0;
    this.grabTime = 0;
    this.airTime = 0;
  }

  /** V tunelu te stena pobere nazaj na sredino, namesto da bi padel; na tekmi mreže pred vhodom delajo lijak */
  _tunnelWalls() {
    const T = this.world.tunnel, p = this.pos; this.inTunnel = 0; if (!T) return; const dx = p.x - T.x, dz = p.z - T.z, a = dx * T.tx + dz * T.tz; if (Math.abs(a) > 46 || p.y > T.y + 5 - a * T.slope) return; const u = dx * T.nx + dz * T.nz, L = T.half + 1; if (Math.abs(u) > 26) return;
    let lim = T.hw - 0.75; if (Math.abs(a) > L) { if (!this.live || a > 0) return; lim += Math.max(0, -a - L) * 0.42; if (lim > 14) return; } else this.inTunnel = 1 - Math.max(0, Math.abs(a) - T.half + 3) / 4;
    if (Math.abs(u) > lim) { const s = Math.sign(u), vn = this.vel.x * T.nx + this.vel.z * T.nz; p.x -= T.nx * (u - s * lim); p.z -= T.nz * (u - s * lim); if (vn * s > 0) { const v = Math.hypot(this.vel.x, this.vel.z), f = (this.vel.x * T.tx + this.vel.z * T.tz) < 0 ? -1 : 1, q = v * (1 - Math.min(0.05, Math.abs(vn) * 0.006)); this.vel.x = T.tx * f * q - T.nx * s * 0.5; this.vel.z = T.tz * f * q - T.nz * s * 0.5; const ya = Math.atan2(this.vel.x, this.vel.z); this.yaw += Math.atan2(Math.sin(ya - this.yaw), Math.cos(ya - this.yaw)) * 0.5; if (Math.abs(vn) > 2) { this.shake = Math.max(this.shake || 0, 0.35); this._puff(p.x + T.nx * s * 0.5, p.y + 0.5, p.z + T.nz * s * 0.5, 10, 1.6, 0.4); } } }
  }

  _collide(ox, oz, speed, inAir = false) {
    this._tunnelWalls(); const pos = this.pos;
    const obs = this._nearbyObstacles(pos.x, pos.z);
    for (const o of obs) {
      // postaje stojijo na koncu prog: na progi niso ovira
      if (o.kind === "station" && (this.onPiste || this.free)) continue;
      const dx = pos.x - o.x, dz = pos.z - o.z;
      const dist = Math.hypot(dx, dz);
      // v zraku nad drevesom/objektom ni trka (če je visoko)
      if (inAir && pos.y - this.gy(o.x, o.z) > (o.kind === "tree" ? o.r * 16 : 6)) continue;
      if (o.kind === "tree" && !inAir && dist < o.r + 1.1 && speed > 5 && !this.onPiste && this._br2 !== o.id) { this._br2 = o.id; this._hurt(2 + speed * 0.12); this.vel.multiplyScalar(0.93); this._puff(o.x, pos.y + 1.4, o.z, 14, 1.6, 0.5); }      // veje
      if (dist < o.r + 0.35) {
        const into = -(this.vel.x * dx + this.vel.z * dz) / (dist || 1);
        if (speed > 7.5 && into > 5.5) { this._crash(o.kind); return; }
        // odboj pri majhni hitrosti
        if (into > 2.2 && o.kind !== "net") this._hurt(1.5 + into);
        const nx = dx / (dist || 1), nz = dz / (dist || 1);
        pos.x = o.x + nx * (o.r + 0.4);
        pos.z = o.z + nz * (o.r + 0.4);
        const vn = this.vel.x * nx + this.vel.z * nz;
        if (vn < 0) { this.vel.x -= 1.6 * vn * nx; this.vel.z -= 1.6 * vn * nz; }
        this.vel.multiplyScalar(0.4);
      } else if (o.kind === "tree" && dist < o.r + 2.6 && speed > 12 && !this.nearMissed.has(o.id) && this.onGround) {
        this.nearMissed.add(o.id);
        this._addScore(TRICKS.nearMiss.points, t(TRICKS.nearMiss.nameKey));
      }
    }
    // skale: pri veliki hitrosti padec
    if (!inAir && !this.onPiste && speed > 15 && rockiness(this.d, pos.x, pos.z) > 0.78) this._crash("rock");
    void ox; void oz;
  }

  _crash(reason) {
    if (this.state === "crash") return;
    this.state = "crash";
    this.input.setAir(false);
    this.crashReason = reason;
    if (this.world.plaza) this._spendE(4);
    this.tuckOn = false; this._hurt(this._crashHurt(reason, this.vel.length()), true);
    this.crashTimer = 0;
    this.crashAng = 0;
    this.crashSpeed = this.vel.length();
    if (reason !== "impact" && reason !== "rotation") this.vel.multiplyScalar(reason === "rock" ? 0.6 : 0.22); // trk ustavi
    this.crashAxis = (Math.random() - 0.5) * 1.6;
    this.crashY = 0.5; this.crashVy = 2.2;
    this._breakCombo();
    this.charging = false; this.charge = 0;
    this._trickText(t("ski.crash")); { const c = Math.round(100 - this.health); if (c > 0 && this.world.plaza) this._float(`${t("ski.crash")} ♥ ${Math.round(this.health)} %`, "bad"); }
    this._puff(this.pos.x, this.pos.y + 0.3, this.pos.z, 70, 4.5, 0.7);
    if (typeof navigator !== "undefined" && navigator.vibrate) navigator.vibrate([40, 30, 60]);
    this.onGround = true;
  }

  /** Oblak snega */
  _puff(x, y, z, count, power, size) {
    for (let i = 0; i < count; i++) {
      const a = Math.random() * TAU, r = Math.random() * power;
      this.snowFx.emit(x, y, z, Math.cos(a) * r + this.vel.x * 0.35, 0.6 + Math.random() * power * 0.7, Math.sin(a) * r + this.vel.z * 0.35, 0.5 + Math.random() * 0.9, size * (0.06 + Math.random() * Math.random() * 0.5), size * (i % 3 ? 0.1 : 2), i % 3 ? 0.85 : 0.22, i % 3 ? 7 : 2);
    }
  }

  /** Kotaljenje po pobočju, nato vstane tam, kjer je obležal */
  _crashUpdate(dt) {
    this.crashTimer += dt;
    const n = this._groundNormal(this.pos.x, this.pos.z, _n), v = this.vel;
    v.addScaledVector(n, -v.dot(n));
    v.x += G * n.y * n.x * dt; v.z += G * n.y * n.z * dt; v.y += (-G + G * n.y * n.y) * dt;
    const sp = v.length();
    if (sp > 0) v.multiplyScalar(Math.max(0, sp - (5.5 + sp * 0.28) * dt) / sp);
    this.pos.x += v.x * dt; this.pos.z += v.z * dt;
    this.crashVy -= 9 * dt; this.crashY += this.crashVy * dt;
    if (this.crashY < 0.28) { this.crashY = 0.28; if (sp > 3) { this.crashVy = 1.2 + sp * 0.1; this._puff(this.pos.x, this.pos.y + 0.2, this.pos.z, 12, 2.4, 0.5); } else this.crashVy = 0; }
    this.pos.y = this._groundY(this.pos.x, this.pos.z);
    this.crashAng += clamp(sp * 1.15, 0, 11) * dt;
    if (this.tracks && sp > 1) this.tracks.stamp(this.pos.x, this.pos.z, v.x / sp, v.z / sp, 0.5, 0.6, 0.4);
    if (((sp < 1.6 && this.crashTimer > 1.3) || this.crashTimer > 3.2) && this.world.plaza && this.health <= 0) { this._startRescue(); return; }
    if ((sp < 1.6 && this.crashTimer > 1.3) || this.crashTimer > 3.2) {
      // odmik od ovire in obrat po vpadnici
      for (const o of this._nearbyObstacles(this.pos.x, this.pos.z)) {
        const dx = this.pos.x - o.x, dz = this.pos.z - o.z, l = Math.hypot(dx, dz) || 1, m = o.r + 1.5;
        if (l < m) { this.pos.x = o.x + dx / l * m; this.pos.z = o.z + dz / l * m; }
      }
      const g = grad(this.d, this.pos.x, this.pos.z, {});
      if (this.onPiste) { const a = this.piste.points[this.progressIdx], b = this.piste.points[Math.min(this.piste.points.length - 1, this.progressIdx + 4)]; if (a !== b) this.yaw = Math.atan2(b.x - a.x, b.z - a.z); }
      else if (g.downX || g.downZ) this.yaw = Math.atan2(g.downX, g.downZ);
      v.set(0, 0, 0);
      this.pos.y = this._groundY(this.pos.x, this.pos.z);
      this.state = "run";
      this.onGround = true;
      this.spin = this.flip = this.yawV = this.lean = this.latAcc = this.slip = 0;
      this.skier.body.quaternion.identity();
      this.stillTimer = 0;
    }
  }

  /** Sneg leti v smer, kamor ga odrivajo smuči; v pršiču se dviga oblak */
  _sprayGround(dt, surf, speed) {
    if (speed < 3) return;
    const powder = surf === "powder";
    const skid = this.skid * clamp(speed / 9, 0, 1.6), carve = Math.max(0, Math.abs(this.lean) - 0.3) * clamp(speed / 16, 0, 1.4);
    const cs = this.cond || SNOW.packed, rate = (powder ? 1 : cs.spr * (1 - this.icy * 0.6)) * skid * 900 + carve * (powder ? 760 : 420 * cs.spr) + (powder ? 20 + speed * 12 : speed * 5 * cs.spr * cs.spr);
    this._sprayAcc = (this._sprayAcc || 0) + rate * dt;
    const c = Math.min(44, this._sprayAcc | 0);
    if (!c) return;
    this._sprayAcc -= Math.floor(this._sprayAcc);
    const fx = Math.sin(this.yaw), fz = Math.cos(this.yaw), lx = fz, lz = -fx;
    const out = Math.abs(this.latAcc) > 0.5 ? -Math.sign(this.latAcc) : Math.random() < 0.5 ? 1 : -1; // nasproti sili = ven iz zavoja
    const thr = 1.1 + skid * speed * 0.4 + carve * speed * (powder ? 0.34 : 0.22);
    for (let i = 0; i < c; i++) {
      const u = (Math.random() - 0.5) * 1.5, s = out * (0.1 + this.stance), big = Math.random() < (powder || cs.fresh ? 0.34 : cs.wet ? 0.05 : 0.16);
      const side = powder && Math.random() < 0.4 ? -out : out, k = thr * (0.45 + Math.random() * 0.75);
      this.snowFx.emit(this.pos.x + fx * u + lx * s, this.pos.y + 0.04, this.pos.z + fz * u + lz * s,
        this.vel.x * 0.42 + lx * side * k + (Math.random() - 0.5) * 0.8, 0.5 + k * 0.42 * Math.random() + (powder ? 0.9 : 0.2), this.vel.z * 0.42 + lz * side * k + (Math.random() - 0.5) * 0.8,
        big ? (powder ? 1.1 : 0.8) + Math.random() * 0.8 : 0.4 + Math.random() * 0.5, big ? (powder ? 0.24 : 0.16) : 0.025 + Math.random() * Math.random() * 0.08, big ? (powder ? 0.95 : 0.6) : 0.03, big ? (powder ? 0.15 : 0.11) : 0.92, big ? 1.5 : 8.5);
    }
  }

  /* ---------------------------------------------------------------
     VRATA, KOVANCI, CILJ
     --------------------------------------------------------------- */
  /** Pomoč v smuku: nežno zavije proti naslednjim vratcem; umakne se, ko igralec zavija drugam */
  _assist(inp) {
    if (!SkiMode.assist || !this.race || !this.onGround || this.input.override || inp.brake || (this.live && this.live.cd > 0)) return;
    const G = this.course && this.course.gates, g = G && G[this.race.next], g2 = G && G[this.race.next + 1], v = Math.hypot(this.vel.x, this.vel.z); if (v < 4) return;
    if (!g) { const L = this.piste.points, q = L && L[Math.min(L.length - 1, this.progressIdx + 5)]; if (q) { const f = Math.atan2(q.x - this.pos.x, q.z - this.pos.z) - Math.atan2(this.vel.x, this.vel.z), e = Math.atan2(Math.sin(f), Math.cos(f)); if (Math.abs(inp.steer) < 0.3 && Math.abs(e) < 1.2) inp.steer = clamp(inp.steer + clamp((e - (this.yawV || 0) * 0.16) * 1.6, -0.5, 0.5), -1, 1); } return; }      // iztek: v cilj
    const dx = this.pos.x - g.x, dz = this.pos.z - g.z, d = Math.hypot(dx, dz); if (d < 2 || d > 150) return;
    // cilj v vratcih: čim manj popravka, a na strani, s katere je lažje do naslednjih
    const side = g2 ? clamp(((g2.x - g.x) * g.nx + (g2.z - g.z) * g.nz) / 14, -1, 1) : 0, k = clamp(dx * g.nx + dz * g.nz, -g.half * 0.55, g.half * 0.55) * 0.6 - side * g.half * 0.35;
    const err = (x, z) => { const q = Math.atan2(x - this.pos.x, z - this.pos.z) - Math.atan2(this.vel.x, this.vel.z); return Math.atan2(Math.sin(q), Math.cos(q)); }, e = err(g.x + g.nx * k, g.z + g.nz * k); if (Math.abs(e) > 1.3) return;
    // preoster zavoj za smuk: smučar se za hip dvigne, da lažje zavije in izgubi malo hitrosti
    const need = (2 * Math.abs(Math.sin(e)) * v * v) / Math.max(6, d), n2 = g2 && d < v * 0.9 ? (1.6 * Math.abs(Math.sin(err(g2.x, g2.z))) * v * v) / Math.max(8, Math.hypot(g2.x - this.pos.x, g2.z - this.pos.z)) : 0; if (Math.max(need, n2) > 8.5) inp.tuck = false;
    const a = clamp((e - (this.yawV || 0) * 0.16) * 2.1, -0.55, 0.55), u = inp.steer, w = Math.abs(u); inp.steer = clamp(u * a >= 0 ? u + a * (1 - 0.6 * w) : w > 0.85 ? u : u * lerp(0.55, 1, w) + a * clamp(1 - w * 1.6, 0, 1), -1, 1);
  }

  _checkCourse(dt) {
    const pos = this.pos;
    this._trackProgress(); if (this.live && this.live.cd > 0) return;
    this.world.skiFocus = { p: this.piste, s: this.piste.cum[this.progressIdx] };
    const r = this.race;
    if (this.world.plaza && !r) this._atPlaza();
    if (this.tour) this._tourStep(dt);
    if (!r) {
      for (const m of this.markers) {
        const dx = pos.x - m.x, dz = pos.z - m.z;
        if (Math.abs(dx) > 14 || Math.abs(dz) > 14) { m.side = 0; continue; }
        const a = dx * m.tx + dz * m.tz, l = dx * m.nx + dz * m.nz, s = a >= 0 ? 1 : -1;
        if (m.side === -1 && s === 1 && Math.abs(l) < m.half + 0.4) { this.startRace(m.p, m.along); return; }
        m.side = s;
      }
      return;
    }
    r.t += dt;
    const along = r.p.cum[this.progressIdx];
    const g = this.course.gates[r.next];
    if (g) {
      const dx = pos.x - g.x, dz = pos.z - g.z, a = dx * g.tx + dz * g.tz, l = dx * g.nx + dz * g.nz;
      if (a >= 0) {
        g.done = true;
        if (r.gm && this.pos.y - this._groundY(pos.x, pos.z) < 1.6) for (const q of [-1, 1]) if (l * q > g.half - 0.65 && l * q < g.half + 1.7) { r.gm.hit(g.x + g.nx * g.half * q, g.z + g.nz * g.half * q, this.yaw); if (this.opts.onCue) this.opts.onCue("gatehit"); }
        const i = r.next++;
        if (Math.abs(l) <= g.half + 0.3) {
          r.passed++; (r.res = r.res || [])[i] = 1;
          r.splits[i] = r.t + this.penalty;
          const b = r.best && r.best[i], dl = b ? r.splits[i] - b : 0;
          this._float(b ? `${dl <= 0 ? "−" : "+"}${Math.abs(dl).toFixed(2)}` : `${r.passed}/${this.course.gates.length}`, b && dl > 0 ? "bad" : "good");
          this._addScore(TRICKS.gate.points, null, "gate");
          if (this.opts.onCue) this.opts.onCue("gate");
        } else {
          r.missed++; (r.res = r.res || [])[i] = 0;
          this.penalty += 2;
          this._breakCombo();
          this._float(t("ski.missed", { n: r.missed }), "bad");
          if (this.opts.onCue) this.opts.onCue("miss");
          if (r.missed >= 3) { this._raceOver(false); return; }
        }
        this._markNext();
      }
    }
    if (along >= r.p.length - 16 && this.lateral < r.p.width) this._raceOver(true);
    else if (this.lateral > r.p.width * 0.5 + 70) this._raceOver(false);
  }

  /** Prihod na Plažo med smučanjem */
  _atPlaza() {
    const k = plzK(this.pos.x, this.pos.z);
    if (k < 1.1 && !this._plz) { this._plz = true; if (!this.tour && this.energy > 60) this._banner(t("plz.name"), t("plz.hint"), "", 4); }
    else if (k > 3) this._plz = false;
  }

  /** Dolgi spust: najdaljša povezana pot z vrha do doline v pravih razdaljah */
  static longest(d, from) {
    const P = d.pistes.filter((p) => p.points.length > 4), best = { len: 0, legs: [] }, link = [];
    for (const a of P) {
      const e = a.points[a.points.length - 1], l = [];
      for (const b of P) if (b !== a) {
        let bi = -1, bd = 250;
        const h0 = hM(d, e.x, e.z), ok = (q, w) => { let lo = h0; for (let s = 10; s <= w; s += 10) { const h = hM(d, e.x + (q.x - e.x) * s / w, e.z + (q.z - e.z) * s / w); if (h > lo + 3) return false; lo = Math.min(lo, h); } return true; };
        b.points.forEach((q, i) => { const w = Math.hypot(q.x - e.x, q.z - e.z); if (w < bd && i < b.points.length * 0.7 && hM(d, q.x, q.z) < h0 + 2.5 && ok(q, w)) { bd = w; bi = i; } });
        if (bi >= 0) l.push([b, bi]);
      }
      link.push([a, l]);
    }
    const L = new Map(link), cum = (p, i) => { let s = 0; for (let k = i + 1; k < p.points.length; k++) s += Math.hypot(p.points[k].x - p.points[k - 1].x, p.points[k].z - p.points[k - 1].z); return s; };
    const go = (p, i, legs, len) => {
      const n = [...legs, [p, i]], s = len + cum(p, i);
      if (s > best.len) { best.len = s; best.legs = n; }
      if (n.length < 7) for (const [b, j] of L.get(p)) if (!legs.some((q) => q[0] === b) && b !== p) go(b, j, n, s);
    };
    for (const p of P) if (!from || from.has(p.id)) go(p, 0, [], 0);
    const pts = []; for (const [p, i] of best.legs) {
      const a = pts[pts.length - 1], b = p.points[i];
      if (a) { const w = Math.hypot(b.x - a.x, b.z - a.z); best.len += w; for (let s = 10; s < w - 5; s += 10) pts.push({ x: a.x + (b.x - a.x) * s / w, z: a.z + (b.z - a.z) * s / w }); }
      pts.push(...p.points.slice(i));
    }
    return pts.length ? { id: best.legs[0][0].id, len: best.len, drop: hM(d, pts[0].x, pts[0].z) - hM(d, pts[pts.length - 1].x, pts[pts.length - 1].z), pts, names: best.legs.map((l) => l[0].name) } : null;
  }

  startTour(T) {
    const r = this.active ? this.jumpTo(T.id) : this.start(T.id);
    if (!r.ok) return r;
    this.tour = { ...T, i: 0, t: 0, run: 0 };
    this._banner(t("tour.name"), `${(T.len / 1000).toFixed(1)} km · ↓ ${Math.round(T.drop)} m`, "", 5);
    return r;
  }

  _tourStep(dt) {
    const T = this.tour, P = T.pts, x = this.pos.x, z = this.pos.z;
    if (this.state === "lift") { this.tour = null; return; }
    T.t += dt; T.run += Math.hypot(this.vel.x, this.vel.z) * dt;
    let b = T.i, bd = Infinity;
    for (let k = Math.max(0, T.i - 4); k < Math.min(P.length, T.i + 26); k++) { const q = (P[k].x - x) ** 2 + (P[k].z - z) ** 2; if (q < bd) { bd = q; b = k; } }
    T.i = b; T.next = P[Math.min(P.length - 1, b + 9)];
    if (b >= P.length - 4 && bd < 3600) { const s = Math.round(T.t); this._banner(t("tour.done"), `${(T.run / 1000).toFixed(1)} km · ${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`, "", 7); if (this.opts.onCue) this.opts.onCue("start"); if (this.opts.onTour) this.opts.onTour(T); this.tour = null; }
  }

  _raceOver(ok) {
    if (this.live) { this._liveOver(ok); return; }
    const r = this.race, p = r.p, total = r.t + this.penalty;
    const res = { ok, kind: r.kind, p, time: total, penalty: this.penalty, gates: r.passed, gatesTotal: this.course.gates.length, topSpeedKmh: Math.round(this.topSpeed * 3.6), score: this.score, medal: null, record: false, reward: 0 };
    if (ok) {
      if (this.sim && this.sim.recordSkiRun) { const q = this.sim.recordSkiRun(p.id, total, this.score, r.ref); if (q) Object.assign(res, { medal: q.medal, record: q.record, refTime: q.refTime }); }
      if (res.record && !r.missed) try {
        const all = JSON.parse(localStorage.getItem("skiresort1.splits") || "{}");
        all[`${this.d.id}/${p.data.name}`] = r.splits.map((x) => Math.round(x * 100) / 100);
        localStorage.setItem("skiresort1.splits", JSON.stringify(all));
      } catch (e) { /* kvota */ }
      if (this.sim && this.sim.cupRun) res.cup = this.sim.cupRun(p.id, total);
      const lv = this.sim && this.sim.state ? this.sim.state.level : 1;
      res.reward = Math.round(({ gold: 12000, silver: 7000, bronze: 4000 }[res.medal] || 600) * (1 + 0.1 * (lv - 1)) + this.score * 0.15);
      if (this.sim && this.sim._addMoney) this.sim._addMoney(res.reward, "ski");
    }
    this.lastResult = res;
    this._endRace();
    this._bt = 0;
    if (this._hud && this._hud.banner) this._hud.banner.classList.remove("on");
    if (this.opts.onResult) this.opts.onResult(res);
    this._showResult(res);
  }

  /* ---------------------------------------------------------------
     PREVIJANJE NAZAJ
     --------------------------------------------------------------- */
  rewind() {
    if (this.race) { this.retryRace(this.race.p); return; }
    if (this.lastResult && this._resultEl) { this.retryRace(this.lastResult.p); return; }
    if (this.state !== "run" && this.state !== "crash") return; if (this.history.length < 6) return;
    this.rew = { n: 45 };
    this.state = "rewind";
  }

  _rewindUpdate(dt) {
    this.rew.n -= dt * 60;
    let h = null;
    for (let i = 0; i < Math.max(1, Math.round(dt * 240)) && this.history.length > 1; i++) h = this.history.pop();
    if (h) {
      this.pos.set(h[0], h[1], h[2]); this.yaw = h[3]; this.lean = h[4];
      this.vel.set(h[5], h[6], h[7]);
    }
    if (this.rew.n > 0 && this.history.length > 1) return;
    this.rew = null;
    this.state = "run";
    this.onGround = true;
    this.pos.y = this._groundY(this.pos.x, this.pos.z);
    this.vel.multiplyScalar(0.6);
    this.spin = this.flip = this.spinV = this.flipV = this.yawV = this.latAcc = 0;
    this.skier.body.quaternion.identity();
    this.input.setAir(false);
  }


  /* ---------------------------------------------------------------
     ANIMACIJA SMUČARJA
     --------------------------------------------------------------- */
  _animateSkier(dt, inp) {
    const S = this.skier;
    if (!S) return;
    const speed = this.vel.length(), run = this.state === "run" || this.state === "rewind";
    const ease = (r) => 1 - Math.exp(-dt * r);
    const pw = this.onGround && this.surf === "powder" && this.state !== "lift";
    const sinkT = pw ? lerp(0.12, 0.05, clamp(speed / 10, 0, 1)) + Math.abs(this.lean) * 0.05 : this.onGround ? 0.012 * (1 - this.icy) + (this.cond ? this.cond.sink * lerp(1, 0.55, clamp(speed / 14, 0, 1)) : 0) + Math.abs(this.lean) * 0.02 : 0;
    this.sink = lerp(this.sink || 0, sinkT, ease(4));
    this.bob = (this.bob || 0) + dt * (1.6 + speed * 0.16);
    S.root.position.copy(this.pos);
    S.root.position.y -= this.sink + (pw ? Math.sin(this.bob * 2.1) * 0.035 * clamp(speed / 10, 0, 1) : 0);
    S.root.rotation.set(0, this.yaw, 0);
    this.chat = this.onGround && run && !pw ? clamp((speed - 6) / 20, 0, 1) * (this.cond && (this.cond.fresh || this.cond.wet) ? 0.15 : 0.45 + this.icy * 0.75) * (0.6 + this.skid) : 0;      // trda podlaga drobno trese smuči
    void this.chat;
    // noge delajo kot vzmeti: smuči sledijo terenu, trup pelje po zglajeni črti
    if (!this.onGround || this.smY === undefined || Math.abs(this.smY - this.pos.y) > 1.5 || this.state !== "run") { this.smY = this.pos.y; this.smV = this.vel.y; }
    else { this.smV = lerp(this.smV, this.vel.y, ease(2.6)); this.smY += this.smV * dt; this.smY = clamp(lerp(this.smY, this.pos.y, ease(2.4)), this.pos.y - 0.17, this.pos.y + 0.13); }
    this.loadS = lerp(this.loadS || 1, this.load, ease(2.8));
    const n = this._groundNormal(this.pos.x, this.pos.z, _n, 1.15);
    if (this.onGround) {
      _v1.copy(n).applyAxisAngle(_up, -this.yaw);
      if (this.state === "eat") S.tilt.quaternion.identity(); else S.tilt.quaternion.slerp(_q.setFromUnitVectors(_up, _v1), ease(9));
    } else {
      // telo se nagne po tirnici leta
      const p = clamp(-Math.atan2(this.vel.y, Math.hypot(this.vel.x, this.vel.z)) * 0.75, -0.3, 0.6);
      S.tilt.quaternion.slerp(_q.setFromEuler(_e.set(p, 0, 0)), ease(2.5));
    }

    // nagib = ravnotežje med bočno silo in težo
    const Nn = Math.max(4, G * n.y * clamp(this.load, 0.5, 2));
    const leanT = run && this.onGround ? clamp(Math.atan2(this.latAcc, Nn) + this.steerS * 0.16 * clamp(speed / 8, 0, 1), -1.02, 1.02) : 0;
    this.lean = lerp(this.lean, leanT, ease(8.5));
    this.compress = Math.max(0, this.compress - dt * 2.2);
    const lift = this.state === "lift";
    const cT = lift ? 0.75 : this.charging ? 0.45 + this.charge * 0.5 : inp.tuck && this.onGround ? 0.95 : 0.24 + clamp(speed / 45, 0, 0.22) + clamp((this.loadS - 1) * 0.22, -0.1, 0.32) + Math.abs(this.lean) * 0.18 + (inp.brake ? 0.15 : 0);
    let crouchT = clamp(cT + this.compress * 0.6, 0.06, 1);
    if (this.tired && this.onGround) crouchT = clamp(crouchT + this.tired * (0.12 + Math.sin(this.time * 5.2) * 0.07), 0.06, 1);
    if (!this.onGround) crouchT = this.airTime < 0.18 ? 0.02 : 0.45 + (Math.abs(this.flipV) > 2 ? 0.45 : 0);
    if (this.state === "eat") { crouchT = 0; this.surf = "groomed"; }
    this.crouch = lerp(this.crouch, crouchT, ease(this.onGround ? 11 : 9));
    const c = this.crouch, L = this.lean;
    const grab = !this.onGround && this.grabTime > 0;
    this.grabK = lerp(this.grabK || 0, grab ? 1 : 0, ease(9));
    const gk = this.grabK;

    // triki in padec vrtijo celo telo okoli težišča
    if (this.state === "crash" || (this.state === "rescue" && !this.hang)) {
      S.body.position.y = this.crashY;
      const tr = Math.atan2(this.vel.x, this.vel.z) - this.yaw;
      if (Math.hypot(this.vel.x, this.vel.z) > 0.5) this._crashDir = tr;
      const cd = this._crashDir || 0;
      _q.setFromAxisAngle(_v1.set(Math.cos(cd), this.crashAxis * 0.4, -Math.sin(cd)).normalize(), this.crashAng);
      S.body.quaternion.copy(_q);
    } else {
      S.body.position.y = 0.9;
      if (!this.onGround) S.body.quaternion.setFromEuler(_e.set(this.flip, this.spin, 0, "YXZ"));
      else S.body.quaternion.slerp(_q.identity(), ease(20));
    }

    // smuči: širina drže, robljenje, zamik notranje smuči
    this.stance = lerp(this.stance, inp.tuck ? 0.17 : 0.14 + Math.abs(L) * 0.07 + (this.onGround ? 0 : 0.03), ease(6));
    const legLen = this.state === "eat" ? 0.86 : lerp(0.8, 0.42, c) - gk * 0.1;
    const skiUp = this.onGround ? 0 : gk * 0.22 + 0.05;
    const cross = gk * 0.35;
    S.skis.forEach((sk, i) => {
      const s = i ? -1 : 1, inside_ = s * L > 0 ? 1 : 0;
      sk.position.set(s * this.stance, skiUp + (this.onGround ? Math.max(0, Math.abs(Math.sin(L)) * 0.03) : 0), inside_ * Math.abs(L) * 0.15);
      sk.rotation.set(this.onGround ? (Math.random() - 0.5) * 0.012 * this.chat : -0.12 - gk * 0.35, this.onGround ? (Math.random() - 0.5) * 0.016 * this.chat : s * cross * 0.6, -L * 0.92);
    });

    // medenica se premakne v zavoj, trup ostane bolj pokončen (angulacija)
    const hx = Math.sin(L) * legLen * 0.98, hy = Math.cos(L) * legLen + 0.2 + skiUp + (this.onGround && this.state === "run" ? this.smY - this.pos.y : 0);
    S.pelvis.position.set(hx, hy, this.state === "eat" ? -0.015 : -0.06 - c * 0.2);
    S.pelvis.rotation.set(0.12, 0, -L * 0.62);
    const counter = this.onGround ? clamp(-this.slip * 0.55 - this.steerS * 0.12, -0.75, 0.75) : clamp(this.spinV * 0.06, -0.5, 0.5);
    this.counter = lerp(this.counter || 0, this.state === "crash" ? 0 : counter * (this.switchRide ? -1 : 1), ease(7));
    this.polePhase += dt * (this.poling ? 6.2 : 0);
    const push = this.poling ? Math.sin(this.polePhase) : 0;
    const pitch = lift ? 0.05 : 0.34 + c * 0.72 + Math.max(0, push) * 0.35 + gk * 0.25 + (this.tired || 0) * 0.16;
    S.torso.rotation.set(pitch, this.counter, L * 0.34, "YXZ");
    S.head.rotation.set(-pitch * 0.72, this.counter * 0.35 + clamp(this.steerS * 0.3, -0.3, 0.3), L * 0.22, "YXZ");

    // noge z IK: kolk → gleženj
    S.inner.updateMatrixWorld(false);
    S.legs.forEach((g, i) => {
      const s = g.s;
      _v1.set(s * 0.095, -0.03, 0).applyEuler(S.pelvis.rotation).add(S.pelvis.position);      // kolk
      const sk = S.skis[i];
      _v2.set(0, 0.27, -0.03).applyEuler(sk.rotation).add(sk.position);                       // vrh čevlja
      const A = 0.43, B = 0.37, dist = Math.min(_v3.subVectors(_v2, _v1).length(), A + B - 0.005);
      _v3.normalize();
      const x = (A * A - B * B + dist * dist) / (2 * dist), h = Math.sqrt(Math.max(0, A * A - x * x));
      const pole = _f.set(L * 0.35 + s * 0.06, 0.15, 1).addScaledVector(_v3, -_f.dot(_v3)).normalize();
      const knee = _n.copy(_v1).addScaledVector(_v3, x).addScaledVector(pole, h);
      const kn = knee.clone();
      poseLimb(g.thigh, _v1, kn, _f.set(0, 0, 1), 0.43);
      poseLimb(g.shin, kn, _v2, _f.set(0, 0, 1), 0.38);
    });

    // roke: ravnotežje, vbod palice pred zavojem, jajce, grab
    if (this.onGround && speed > 4 && Math.sign(this.steerS) !== this._plantSide && Math.abs(this.steerS) > 0.35) { this._plantSide = Math.sign(this.steerS); this._plantT = 1; }
    this._plantT = Math.max(0, (this._plantT || 0) - dt * 2.6);
    const tk = inp.tuck && this.onGround ? 1 : 0;
    this.tuckK = lerp(this.tuckK || 0, tk, ease(8));
    const air = this.onGround ? 0 : clamp(this.airTime * 3, 0, 1);
    S.arms.forEach((A) => {
      const s = A.s, pl = this._plantSide === s ? Math.sin(this._plantT * Math.PI) : 0;
      let ax = -0.75 - c * 0.35 - pl * 0.55 - push * 0.85, az = s * (0.42 + Math.abs(L) * 0.28 + air * 0.75), ex = -0.75 + pl * 0.35 + push * 0.45;
      ax = lerp(ax, -1.35, this.tuckK); az = lerp(az, -s * 0.12, this.tuckK); ex = lerp(ex, -1.35, this.tuckK);
      if (this.fin && this.fin.up > 0.01) { const u = this.fin.up; ax = lerp(ax, -2.75 + Math.sin(this.fin.t * 7 + s) * 0.14, u); az = lerp(az, s * 0.42, u); ex = lerp(ex, -0.25, u); }
      if (gk > 0.01) { const g1 = s > 0; ax = lerp(ax, g1 ? -0.35 : -0.6, gk); az = lerp(az, g1 ? s * 0.15 : s * 1.7, gk); ex = lerp(ex, g1 ? -0.1 : -0.3, gk); }
      if (this.state === "crash") { ax += Math.sin(this.crashAng * 1.7 + s) * 0.9; az += s * 0.8; }
      A.shoulder.rotation.set(lerp(A.shoulder.rotation.x, ax, ease(14)), 0, lerp(A.shoulder.rotation.z, az, ease(14)));
      A.elbow.rotation.x = lerp(A.elbow.rotation.x, ex, ease(14));
      A.pole.rotation.x = lerp(A.pole.rotation.x, this.tuckK > 0.5 ? 2.75 : 1.75 + c * 0.45 - pl * 0.95 - push * 0.6 - ax * 0.0, ease(14));
    });

    this.seat.visible = lift && !!this.ride && this.ride.h > 0;
    if (this.seat.visible) { this.seat.position.set(this.pos.x - Math.sin(this.yaw) * 0.2, this.pos.y - 0.06, this.pos.z - Math.cos(this.yaw) * 0.2); this.seat.rotation.y = this.yaw; }

    // senca pod smučarjem (v zraku kaže mesto pristanka)
    const gyB = this.onGround ? this.pos.y : this._groundY(this.pos.x, this.pos.z);
    const hgt = Math.max(0, this.pos.y - gyB);
    this.blob.position.set(this.pos.x, gyB + 0.06, this.pos.z);
    this.blob.quaternion.setFromUnitVectors(_up, this._groundNormal(this.pos.x, this.pos.z, _n));
    this.blob.scale.setScalar(1 + hgt * 0.12);
    this.blob.material.opacity = 0.42 / (1 + hgt * 0.16);
    S.root.visible = true;
  }

  /* ---------------------------------------------------------------
     KAMERA ZA HRBTOM
     --------------------------------------------------------------- */
  /** Kamera: visoko nad smučarjem, naklon se prilagaja strmini; trije odmiki */
  cycleCamera() {
    this.camMode = (this.camMode + 1) % 3;
    SkiMode.camMode = this.camMode;
  }

  _updateCamera(dt) {
    if (this.live && this.live.show && this.live.cd > 3.4) { this._introCam(); this.camPos = this.camLook = this.camAng = this.camPitch = null; const c = this.world.camera; if (this.world.controls && this.world.controls.target) this.world.controls.target.copy(this.pos); SKI_FX.on.value = 1; c.updateMatrixWorld(); if (this.patch && this.patch.cull) this.patch.cull(c); SKI_FX.cam.value.copy(c.position); SKI_FX.ski.value.set(this.pos.x, this.pos.y + 0.9, this.pos.z); return; }
    const cam = this.world.camera, speed = this.vel.length(), vh = Math.hypot(this.vel.x, this.vel.z), P = this.pos;
    const ease = (r) => 1 - Math.exp(-dt * r);
    const S = (x, z) => this.surface.smooth(x, z);
    // smer: predvsem vpadnica in tok proge; posamezni zavoji slike ne vrtijo
    const e = 16, fx = S(P.x - e, P.z) - S(P.x + e, P.z), fz = S(P.x, P.z - e) - S(P.x, P.z + e), fl = Math.hypot(fx, fz) || 1;
    const steep = clamp(fl / (2 * e) * 4, 0, 1);
    let dx = fx / fl * steep, dz = fz / fl * steep;
    if (this.onPiste && this.piste) {
      const q = this.piste.points, a = q[this.progressIdx], b = q[Math.min(q.length - 1, this.progressIdx + 5)];
      const l = Math.hypot(b.x - a.x, b.z - a.z);
      const pull = this.race || vh < 1.5 ? 1.3 : 1.3 * clamp(((b.x - a.x) * this.vel.x + (b.z - a.z) * this.vel.z) / (l * vh || 1), 0, 1);      // prosto: proga usmerja kamero le, če pelješ po njej
      if (l > 1) { dx += (b.x - a.x) / l * pull; dz += (b.z - a.z) / l * pull; }
    }
    if (vh > 1.5) { const k = clamp(vh / 9, 0, 1) * 1.35; dx += this.vel.x / vh * k; dz += this.vel.z / vh * k; }
    if (this.state === "lift" && this.ride) { dx = this.ride.dx; dz = this.ride.dz; }
    const wa = Math.hypot(dx, dz) > 0.15 ? Math.atan2(dx, dz) : this.camAng === null ? this.yaw : this.camAng;
    if (this.camAng === null) this.camAng = wa;
    let da = wa - this.camAng;
    da = Math.atan2(Math.sin(da), Math.cos(da));
    this.camAngV = lerp(this.camAngV || 0, clamp(da * 2, -1.6, 1.6), ease(4.5));
    this.camAng += this.camAngV * dt;
    if (!this.race && vh > 2.5 && this.state === "run") { const q = Math.atan2(this.vel.x, this.vel.z) - this.camAng, o = Math.atan2(Math.sin(q), Math.cos(q)), lim = lerp(0.7, 0.45, clamp((vh - 2.5) / 7, 0, 1)); if (Math.abs(o) > lim) this.camAng += (o - Math.sign(o) * lim) * ease(5); }      // smučar je vedno viden od zadaj, tudi pri vožnji prečno
    const ax = Math.sin(this.camAng), az = Math.cos(this.camAng);

    const slope = Math.atan((S(P.x - ax * 10, P.z - az * 10) - S(P.x + ax * 16, P.z + az * 16)) / 26);
    const M = this.camMode, sk = clamp((speed - 3) / 14, 0, 1);
    // kot kamere nad smučarjem: nizko za hrbtom, da je vidna proga naprej; "daleč" je višje
    const fast = clamp((speed - 11) / 20, 0, 1.15); const pw = clamp(slope + [0.235, 0.17, 0.6][M] - sk * 0.055 - (M < 2 ? fast * 0.075 : 0), [0.2, 0.16, 0.66][M], 1.05);
    this.camPitch = this.camPitch === null ? pw : lerp(this.camPitch, pw, ease(1.6));
    this.camZoom = lerp(this.camZoom || sk, sk, ease(2));
    const port = 1 - clamp((cam.aspect - 0.45) / 0.65, 0, 1);
    const fov = 50 + port * 7 + this.camZoom * 6 + (M < 2 ? fast * 24 : clamp((speed - 17) / 18, 0, 1) * 7); this.camFov = lerp(this.camFov || fov, fov, ease(2.4));      // hitreje = širši kot, kamera pa bližje: smučar ostane enako velik, svet pa švigne mimo
    this.camAcc = lerp(this.camAcc || 0, clamp((speed - (this._spO || speed)) / Math.max(dt, 1e-3), -8, 8), ease(1.6)); this._spO = speed;
    const dist = M < 2 ? [4.9, 3.7][M] * (1 + port * 0.16) * Math.tan((28.5 + port * 3.5) * Math.PI / 180) / Math.tan(this.camFov * Math.PI / 360) * (1 + this.camAcc * 0.03) : 19 * (1 + port * 0.16) + this.camZoom * 0.35; const far = this.live && this.live.C.lane ? 1.42 : 1;
    // točka sledenja: smučar, zglajeno; v zraku kamera le delno sledi višini
    const base = _v2.set(P.x, (this.onGround ? P.y : lerp(this._groundY(P.x, P.z), P.y, 0.7)) + 0.9, P.z);
    if (!this.camLook || this.state === "lift" || this.state === "rewind") this.camLook = (this.camLook || new THREE.Vector3()).copy(base);
    if (this.onGround && this.state === "run" && this.smY !== undefined) base.y = this.smY + 0.9;
    this.camLook.x += this.vel.x * dt * 0.95; this.camLook.z += this.vel.z * dt * 0.95; this.camLook.y += (this.onGround && this.smV !== undefined ? this.smV : this.vel.y) * dt * 0.95;
    this.camLook.x = lerp(this.camLook.x, base.x, ease(6)); this.camLook.z = lerp(this.camLook.z, base.z, ease(6)); this.camLook.y = lerp(this.camLook.y, base.y, ease(4));
    const C = this.camLook, cp = Math.cos(this.camPitch), sp = Math.sin(this.camPitch);
    this.camPos = this.camPos || new THREE.Vector3();
    this.camPos.set(C.x - ax * dist * far * cp, C.y + dist * far * sp * (far > 1 ? 1.12 : 1), C.z - az * dist * far * cp);
    const g = this.gy(this.camPos.x, this.camPos.z) + 1.15;
    if (this.camPos.y < g) this.camPos.y = g;
    { const T = this.world.tunnel; if (T && this.pos.y < T.y + 5) { const dx = this.camPos.x - T.x, dz = this.camPos.z - T.z, a = dx * T.tx + dz * T.tz, u = dx * T.nx + dz * T.nz, k = 1 - sstep(T.half + 1, T.half + 8, Math.abs(a)); if (k > 0 && Math.abs(u) < 16) { const top = T.y - a * T.slope + 3.7, cu = clamp(u, -3.9, 3.9); if (this.camPos.y > top) this.camPos.y = lerp(this.camPos.y, top, k); this.camPos.x += T.nx * (cu - u) * k; this.camPos.z += T.nz * (cu - u) * k; } } }      // kamera ostane pod stropom tunela
    if (Math.abs(cam.fov - this.camFov) > 0.02) { cam.fov = this.camFov; cam.updateProjectionMatrix(); }
    cam.position.copy(this.camPos);
    if (M < 2 && this.onGround && this.state === "run" && fast > 0.35) { const q = this.time, a = (fast - 0.35) * 0.02; cam.position.x += Math.sin(q * 47) * a * 0.5 * -az; cam.position.z += Math.sin(q * 47) * a * 0.5 * ax; cam.position.y += (Math.sin(q * 61) + Math.sin(q * 38 + 1)) * a * 0.5; }
    if (this.shake > 0.25 && this.onGround && this.state === "run") {
      const s = (this.shake - 0.25) * 0.022, q = this.time * 30;
      cam.position.x += Math.sin(q * 1.13) * s; cam.position.y += Math.sin(q * 1.71 + 1) * s;
    }
    // pogled dvignjen toliko, da je smučar vedno v spodnji tretjini slike
    const down = Math.atan2(cam.position.y - C.y, Math.hypot(cam.position.x - C.x, cam.position.z - C.z)) - Math.atan(lerp(0.27, 0.25, port) * Math.tan(cam.fov * Math.PI / 360));
    cam.lookAt(cam.position.x + ax * 20 * Math.cos(down), cam.position.y - 20 * Math.sin(down), cam.position.z + az * 20 * Math.cos(down));
    if (this.live && this.live.C.lane && this.live.rv[0] && this.live.rv[0].x !== undefined) { const R = this.live.rv[0], q = Math.atan2(R.x - cam.position.x, R.z - cam.position.z) - this.camAng, o = clamp(Math.atan2(Math.sin(q), Math.cos(q)) * 0.3, -0.14, 0.14); this.duel = lerp(this.duel || 0, this.race ? o : 0, ease(2.5)); cam.rotateOnWorldAxis(_up, this.duel); }      // dvoboj: pogled malo proti nasprotniku
    this.camRoll = lerp(this.camRoll || 0, this.onGround && this.state === "run" ? clamp(-this.latAcc * 0.0095, -0.13, 0.13) : 0, ease(3.2)); cam.rotateZ(this.camRoll);
    if (this.world.controls && this.world.controls.target) this.world.controls.target.copy(P);
    this.world.rush = M < 2 && this.state === "run" ? clamp((speed - 15) / 18, 0, 1) : 0;
    SKI_FX.on.value = 1; cam.updateMatrixWorld(); if (this.patch && this.patch.cull) this.patch.cull(cam);
    SKI_FX.cam.value.copy(cam.position);
    SKI_FX.ski.value.set(P.x, P.y + 0.9, P.z);
  }

  /* ---------------------------------------------------------------
     ŽIČNICE
     --------------------------------------------------------------- */
  _nearLift(r = 42) {
    let best = null, bd = r;
    for (const l of this.world.lifts.values()) {
      const q = Math.hypot(l.A.x - this.pos.x, l.A.z - this.pos.z);
      if (q < bd) { bd = q; best = l; }
    }
    return best;
  }

  takeLift() {
    if (this.race || this.state !== "run" || !this.onGround) return;
    const l = this._nearLift();
    if (!l) return;
    const dx = l.B.x - l.A.x, dz = l.B.z - l.A.z, len = Math.hypot(dx, dz) || 1;
    this.ride = { l, u: 0, dx: dx / len, dz: dz / len, dur: clamp(len / 28, 8, 34), h: l.type === "tbar" ? 0 : 6 };
    this.state = "lift";
    this.vel.set(0, 0, 0);
    this.lean = this.latAcc = this.slip = 0;
    this.camLook = null;
    this._hideResult();
    this._banner(l.data.name || "", t("ski.liftHold"), "", 4);
  }

  _liftUpdate(dt, inp) {
    const r = this.ride, fast = inp.touch || inp.tuck || inp.jump || inp.steer;
    r.v = lerp(r.v || 1, fast ? 7 : 1, 1 - Math.exp(-dt * 4));
    r.u = Math.min(1, r.u + dt / r.dur * r.v);
    const x = lerp(r.l.A.x, r.l.B.x, r.u), z = lerp(r.l.A.z, r.l.B.z, r.u);
    const h = r.h * clamp(Math.min(r.u, 1 - r.u) * 12, 0, 1);
    this.pos.set(x, this.gy(x, z) + h, z);
    this.yaw = Math.atan2(r.dx, r.dz);
    this.onGround = true;
    if (r.u < 1) return;
    let best = null, bd = 190;
    for (const p of this.world.pistes.values()) {
      const a = p.points[0], q = Math.hypot(a.x - x, a.z - z);
      if (q < bd) { bd = q; best = p; }
    }
    if (best) { this.piste = best; this._resetRun(); this._title(best); return; }
    const g = grad(this.d, x, z, {});
    this.pos.x += (g.downX || 0) * 22; this.pos.z += (g.downZ || 0) * 22;
    this.yaw = Math.atan2(g.downX || r.dx, g.downZ || r.dz);
    this.pos.y = this.gy(this.pos.x, this.pos.z);
    this.state = "run";
    this.ride = null;
    this.camAng = null; this.camLook = null;
    this.patch.update(this.pos.x, this.pos.z, 0, 0, true);
  }

  /* ---------------------------------------------------------------
     HUD
     --------------------------------------------------------------- */
  _bindHud() {
    const $ = (id) => document.getElementById(id);
    this._hud = { hud: $("skiHud"), stats: $("skiStats"), float: $("skiFloat"), banner: $("skiBanner"), title: $("skiTitle"), lift: $("skiLift"), marker: $("skiMarker"), arrow: $("skiArrow"), coach: $("skiCoach"), speed: $("skiKmh"), tuck: $("skiTuck"), snow: $("skiSnow"), hp: $("skiHp"), back: $("skiBack"), energy: $("skiEnergy"), snack: $("skiSnack"), guide: $("skiGuide"), menu: $("skiMenu") };
    this._hudCache = {};
    this._bt = this._tt = this._ft = 0;
    for (const k of ["float", "banner", "title", "lift", "marker", "arrow", "coach", "snack", "guide", "menu", "back", "hp"]) this._hud[k].classList.remove("on");
    let seen = false;
    try { seen = localStorage.getItem("skiresort1.skiCoach") === "3"; } catch (e) { /* */ }
    this.coach = seen ? null : { i: 0, base: 0 };
    this.input.used = {};
    this._coachShow();
  }

  /** Vadba: trije koraki, vsak se zaključi, ko ga igralec res izvede */
  _coachShow() {
    const C = this.coach, el = this._hud.coach;
    if (!C) { el.classList.remove("on"); this._hud.hud.dataset.coach = ""; return; }
    const touch = matchMedia("(pointer: coarse)").matches, k = ["turn", "brake", "tuck", "jump"][C.i];
    this._hud.hud.dataset.coach = k;
    el.innerHTML = `<b>${t(`ski.c.${k}`)}</b><span>${t(`ski.c.${k}.${touch ? "t" : "k"}`)}</span><i>${[0, 1, 2, 3].map((i) => `<u class="${i < C.i ? "done" : i === C.i ? "now" : ""}"></u>`).join("")}</i>`;
    el.classList.add("on");
  }

  _coachStep(dt) {
    const C = this.coach;
    if (!C) return;
    const u = this.input.used, k = ["turn", "brake", "tuck", "jump"][C.i];
    if ((u[k] || 0) > { turn: 80, brake: 28, tuck: 0, jump: 0 }[k]) C.hold = (C.hold || 0) + dt;
    if ((C.hold || 0) < 0.45) return;
    C.hold = 0; C.i++;
    this.input.used = {};
    if (this.opts.onCue) this.opts.onCue("gate");
    if (C.i >= 4) { this.coach = null; try { localStorage.setItem("skiresort1.skiCoach", "3"); } catch (e) { /* */ } }
    this._coachShow();
  }

  _text(el, v) { if (el._v !== v) { el._v = v; el.textContent = v; } }

  /** Napis ob smučarju (trik, razlika v času) */
  _float(text, kind = "") {
    const el = this._hud.float;
    if (!el) return;
    el.textContent = text;
    el.className = `ski-float on ${kind}`;
    el.style.animation = "none"; void el.offsetWidth; el.style.animation = "";
    this._ft = 1.5;
  }

  _banner(head, main, right = "", sec = 3) {
    const el = this._hud.banner;
    el.innerHTML = `<small></small><em></em><strong></strong>`;
    el.children[0].textContent = head; el.children[1].textContent = right; el.children[2].textContent = main;
    el.classList.add("on");
    this._bt = sec;
  }

  _title(run) {
    this._titled = run.id;
    const el = this._hud.title;
    if (!el) { this._pendingTitle = run; return; }
    el.innerHTML = "<i></i><b></b><span></span>";
    el.children[0].style.background = run.diff === "black" ? "#15171f" : (DIFFICULTIES[run.diff] || DIFFICULTIES.blue).color;
    el.children[1].textContent = run.data.name;
    el.children[2].textContent = `${Math.round(run.length / 10) * 10} m${this.cond && this.cond.id !== "packed" ? `, ${t("sc." + this.cond.id).toLowerCase()}` : ""}`;
    el.classList.add("on");
    this._tt = 3.2;
  }

  _trickText(text) { this._float(text, text === t("ski.crash") ? "bad" : "trick"); }

  _updateHud(dt) {
    const H = this._hud, cam = this.world.camera;
    if (!H || !H.hud) return;
    if (this._pendingTitle) { const p = this._pendingTitle; this._pendingTitle = null; this._title(p); }
    if (!((this._wT = (this._wT || 0) + 1) % 40) || !this._W) { this._W = H.hud.clientWidth; this._H = H.hud.clientHeight; }
    const W = this._W, Hh = this._H;
    const at = (x, y, z) => { _v3.set(x, y, z).project(cam); return [(_v3.x * 0.5 + 0.5) * W, (0.5 - _v3.y * 0.5) * Hh, _v3.z < 1]; };
    for (const [k, el] of [["_bt", H.banner], ["_tt", H.title], ["_ft", H.float]]) if (this[k] > 0 && (this[k] -= dt) <= 0) el.classList.remove("on");
    const [sx, sy] = at(this.pos.x, this.pos.y + 1, this.pos.z);
    if (this._ft > 0) H.float.style.transform = `translate(${Math.round(clamp(sx + 34, 8, W - 170))}px,${Math.round(clamp(sy - 20, 60, Hh - 80))}px)`;
    if (this._resultEl && (this._resT -= dt) <= 0) this._hideResult();
    // podatki zgoraj desno: samo med izzivom
    const r = this.race, f = (s) => `${s.toFixed(1).replace(".", ",")} s`;
    H.hud.classList.toggle("racing", !!r);
    if (r) {
      if (this.opts.raceTick) this.opts.raceTick(this, H.stats, r, dt);
    }
    this._text(H.speed, String(Math.round(this.vel.length() * 3.6)));
    // žičnica
    const l = !r && this.state === "run" && !(this.world.plaza && plzK(this.pos.x, this.pos.z) < 1.75) ? this._nearLift() : null;
    H.lift.classList.toggle("on", !!l);
    if (l) this._text(H.lift, `${l.data.name || t("ski.rideLift")} ↑`);
    // najbližji izziv
    let mk = null, md = 70;
    if (!r && this.state === "run") for (const m of this.markers) { const q = Math.hypot(m.x - this.pos.x, m.z - this.pos.z), ah = (m.x - this.pos.x) * m.tx + (m.z - this.pos.z) * m.tz; if (q < md && ah > -2) { md = q; mk = m; } }
    H.marker.classList.toggle("on", !!mk);
    if (mk) {
      const [x, y] = at(mk.x, this.gy(mk.x, mk.z) + 3.6, mk.z);
      if (H.marker._m !== mk) {
        H.marker._m = mk;
        const rec = this.sim && ((this.sim.state.records.skiRuns[this.sim.state.currentResort] || {})[mk.p.data.name]);
        H.marker.innerHTML = "<b></b><span></span>";
        H.marker.children[0].textContent = t("ski.k." + this._raceKind(mk.p));
        H.marker.children[1].textContent = rec ? f(rec.time) : t("ski.enterGate");
        H.marker.dataset.medal = rec && rec.medal ? rec.medal : "";
      }
      H.marker.style.transform = `translate(${Math.round(clamp(x, 76, W - 76))}px,${Math.round(clamp(y, 112, Hh - 60))}px) translate(-50%,-100%)`;
    }
    // puščica do naslednjih vrat, kadar jih ni na sliki
    const g = r ? this.course.gates[r.next] : this.tour && this.tour.next;
    let show = false;
    if (g) {
      const [x, y, ok] = at(g.x, this.gy(g.x, g.z) + 1, g.z);
      if (!ok || x < 20 || x > W - 20 || y < 20 || y > Hh - 20) {
        show = true;
        const a = Math.atan2(ok ? y - sy : sy - y, ok ? x - sx : sx - x), R = Math.min(W, Hh) * 0.32;
        H.arrow.style.transform = `translate(${sx + Math.cos(a) * R}px,${sy + Math.sin(a) * R}px) rotate(${a}rad)`;
      }
    }
    H.arrow.classList.toggle("on", show);
    this._coachStep(dt);
  }


  /* ---------------------------------------------------------------
     REZULTAT
     --------------------------------------------------------------- */
  _showResult(r) {
    this._hideResult();
    const el = document.createElement("div");
    el.className = `ski-res ${r.ok ? r.medal || "none" : "fail"}`;
    const f = (s) => `${s.toFixed(2).replace(".", ",")} s`;
    el.innerHTML = `<i class="disc"></i><div class="txt"><small></small><b></b><span></span></div><div class="act"><button data-a="retry">${t("ski.retry")}</button><button data-a="go">${t("ski.continue")}</button></div>`;
    const x = el.querySelector(".txt");
    x.children[0].textContent = `${t("ski.k." + r.kind)} · ${r.p.data.name}`;
    x.children[1].textContent = r.ok ? f(r.time) : t("ski.failed");
    x.children[2].textContent = r.ok ? [r.cup ? t("fest.rank", { n: r.cup.rank, m: r.cup.of }) : "", r.record ? t("ski.newRecord") : "", `${r.gates}/${r.gatesTotal}`, `${r.topSpeedKmh} km/h`, `+${fmtMoney(r.reward)}`, r.mrx ? `+${r.mrx} mRX` : ""].filter(Boolean).join("  ·  ") : t("ski.failHint");
    el.addEventListener("click", (e) => {
      const a = e.target.dataset && e.target.dataset.a;
      if (a === "retry") this.retryRace(r.p);
      if (a === "go") this._hideResult();
    });
    this._hud.hud.appendChild(el);
    this._resultEl = el;
    this._resT = 9;
  }

  _hideResult() {
    if (this._resultEl && this._resultEl.parentNode) this._resultEl.parentNode.removeChild(this._resultEl);
    this._resultEl = null;
  }

  /* ---------------------------------------------------------------
     UI NAČIN IN IZHOD
     --------------------------------------------------------------- */
  _setUiMode(on) {
    if (typeof document === "undefined" || !document.body) return;
    document.body.classList.toggle("mode-ski", on);
    document.body.classList.toggle("mode-build", !on);
    const hud = document.getElementById("skiHud");
    if (hud) hud.classList.toggle("hidden", !on);
  }

  /** Izhod iz smučanja (vrnitev v gradnjo) */
  stop() {
    if (!this.active) return;
    this._teardown(true);
    if (this.opts.onExit) this.opts.onExit(this.lastResult || null);
  }

  _teardown(restoreCamera) {
    const w = this.world;
    this.active = false;
    this.state = "idle";
    this.input.detach();
    this._hideResult();
    this._liveOff(); this._catEnd(); this._sarEnd(); this.eat = null; this.tour = null; this._endRescue(); this.clinic = false;
    if (this._hud && this._hud.menu) { this._hud.menu.classList.remove("on"); this._hud.hud.classList.remove("eating"); }
    if (this._coarseGy) { w.gy = this._coarseGy; this._coarseGy = null; }
    if (w.terrainMesh) w.terrainMesh.castShadow = this._terrainShadow;
    SKI_FX.on.value = 0;
    w.skiLook = null;
    w.skiFocus = null;
    if (this.root) {
      w.scene.remove(this.root);
      // skupne geometrije in teksture sveta ostanejo
      if (this.rush) { this.rush.dispose(); this.rush = null; }
      if (this.forest) { this.root.remove(this.forest.group); this.forest.dispose(); this.forest = null; }
      if (this.patch) { this.root.remove(this.patch.group); this.patch.dispose(); this.patch = null; }
      if (this.tracks) { this.tracks.dispose(); this.tracks = null; }
      if (this.blob) this.blob.material.map = null;
      if (this.race) this._endRace();
      this.markers = [];
      if (this.snowFx) { this.root.remove(this.snowFx.points); this.snowFx.dispose(); this.snowFx = null; }
      this.root.traverse((o) => {
        if (o.geometry) o.geometry.dispose();
        if (o.material) {
          const mats = Array.isArray(o.material) ? o.material : [o.material];
          for (const m of mats) { if (m.map) m.map.dispose(); m.dispose(); }
        }
      });
    }
    this.root = null;
    this.skier = null; this._ghG = null; this._bib = undefined; this._pup = null;
    this.course = null;
    this._obstacleGrid = null;
    this._setUiMode(false);
    w.setCameraOverride(false);
    if (restoreCamera && this._savedCam) {
      w.camera.position.copy(this._savedCam.pos);
      w.camera.fov = this._savedCam.fov;
      w.camera.updateProjectionMatrix();
      if (w.controls && w.controls.target && this._savedCam.target) {
        w.controls.target.copy(this._savedCam.target);
        if (w.controls.update) w.controls.update();
      }
    }
  }

  /** Testni/avtomatski vnos (npr. demo, testi) */
  setInputOverride(state) {
    this.input.override = state || null;
  }
}

/* @STAMINA@ */
/* @SNOW@ */
return { SkiMode };
})();

