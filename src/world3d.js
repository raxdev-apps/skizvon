const __world3d = (() => {
/* =====================================================================
   ALPINE TYCOON 3.0 — world3d.js
   Vizualno srce igre: renderer, teren, proge, smreke, žičnice,
   objekti, življenje v dolini, ratraki, nebo, megla in sneg.
   ---------------------------------------------------------------------
   Three.js r170 (import map v index.html). Post-processing
   (EffectComposer + RenderPass + UnrealBloomPass + OutputPass) se naloži
   dinamično; če ne uspe, igra riše z navadnim rendererjem.

   Koordinate: x = vzhod, z = jug, y = nadmorska višina (m) — enako kot
   terrain.js. Vsi modeli imajo "naprej" v lokalni smeri +z.

   UPORABA (main.js):
     const world = new World3D(container, { quality: 'auto' });
     await world.init();
     await world.setTerrain(d);              // d iz terrain.loadTerrain()
     world.addLift(lift); world.addPiste(piste, { quality: 1 });
     world.addBuilding({ id, typeId, variant, level, x, z });
     world.start((dt) => { sim.update(dt); world.setTime(sim.hours); ... });
   ===================================================================== */


const { hM, coreSmooth, decodeGrid, resamplePath, grad, raycastTerrain, planLiftLine, mulberry32, makeSimplex } = __terrain;
const { LIFT_TYPES, BUILDINGS, INFRASTRUCTURE, DIFFICULTIES, WEATHER, GAME } = __data;

/* =====================================================================
   1. KONSTANTE IN POMOČNIKI
   ===================================================================== */
const DEG = Math.PI / 180;
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const lerp = (a, b, t) => a + (b - a) * t;
const smoothstep = (e0, e1, x) => {
  const t = clamp((x - e0) / (e1 - e0), 0, 1);
  return t * t * (3 - 2 * t);
};

const _v1 = new THREE.Vector3();
const _v2 = new THREE.Vector3();
const _v3 = new THREE.Vector3();
const _q = new THREE.Quaternion();
const _q2 = new THREE.Quaternion();
const _e = new THREE.Euler();
const _m4 = new THREE.Matrix4();
const _sc = new THREE.Vector3();
const _c = new THREE.Color();
const _c2 = new THREE.Color();
const _up = new THREE.Vector3(0, 1, 0);
const _zero = new THREE.Matrix4().makeScale(0, 0, 0);

/** Povezava s 3D smučanjem: izrez za podrobno zaplato in prosojna drevesa pred kamero */
const SKI_FX = { farR: { value: 130 }, rect: { value: new THREE.Vector4(1, 1, 0, 0) }, on: { value: 0 }, cam: { value: new THREE.Vector3() }, ski: { value: new THREE.Vector3() } };
const SKI_CUT = (v) => `if (${v}.x > uCut.x && ${v}.x < uCut.z && ${v}.z > uCut.y && ${v}.z < uCut.w) discard;`;

const QUALITY = {
  low:    { pixelRatio: 1.25, shadowMap: 0,   terrainTex: 1024, trees: 2500,  treeSeg: 5, bloom: false, aa: true,  snow: 2500,  skiers: 80,  carriersMax: 140, chalets: 12, treeShadows: false },
  medium: { pixelRatio: 1.5, shadowMap: 1024, terrainTex: 2048, trees: 7000,  treeSeg: 6, bloom: true,  aa: true,  snow: 5000,  skiers: 160, carriersMax: 220, chalets: 18, treeShadows: false },
  high:   { ao: true, pixelRatio: 2,   shadowMap: 2048, terrainTex: 2048, trees: 14000, treeSeg: 7, bloom: true,  aa: true,  snow: 8000,  skiers: 260, carriersMax: 320, chalets: 26, treeShadows: true },
  ultra:  { ao: true, pixelRatio: 2,   shadowMap: 4096, terrainTex: 4096, trees: 24000, treeSeg: 8, bloom: true,  aa: true,  snow: 12000, skiers: 400, carriersMax: 420, chalets: 34, treeShadows: true }
};

function resolveQuality(q) {
  if (q && q !== "auto" && QUALITY[q]) return q;
  if (typeof window === "undefined") return "medium";
  const coarse = window.matchMedia && window.matchMedia("(pointer: coarse)").matches;
  const mem = (navigator && navigator.deviceMemory) || 4;
  if (coarse) return mem >= 6 ? "medium" : "low";
  return mem >= 8 ? "high" : "medium";
}

/* vizualni parametri žičnic: razmik vrvi, dolžina obešala, razmik nosilcev */
const LIFT_VIS = {
  chair1:  { gauge: 2.2, hang: 2.5, seatColor: 0x8a5a34, towerColor: 0x7a6a58, tr: 0.75 },
  chair8h: { gauge: 5.2, hang: 3.2, seatColor: 0x1a1c20, towerColor: 0xe4e9ee, tr: 1.5 },
  gondola6:{ gauge: 3.2, hang: 1.6, seatColor: 0xc9302c, towerColor: 0x8d958f, tr: 1.15 },
  tbar:    { gauge: 1.8, hang: 3.0, seatColor: 0x2a2f36, towerColor: 0xc9a23a },
  chair2:  { gauge: 2.4, hang: 2.7, seatColor: 0x2d5a8a, towerColor: 0x8f9aa8 },
  chair4d: { gauge: 3.2, hang: 2.9, seatColor: 0xb3202a, towerColor: 0xaab4c0, tr: 1.12 },
  chair6h: { gauge: 4.0, hang: 3.1, seatColor: 0x14161a, towerColor: 0x3a4048, tr: 1.3 },
  gondola: { gauge: 3.4, hang: 1.6, seatColor: 0xc9302c, towerColor: 0xdfe4ea, tr: 1.5 }
};

const JACKETS = [0xd6303f, 0xe2722c, 0x2a9d8f, 0x264653, 0xcf9d2f, 0x3a86ff, 0x8338ec, 0xff006e, 0x06d6a0, 0xf1f1f1, 0x1d1d1f, 0xfb5607, 0x00b4d8, 0x9b2226];
const CARS = [0xf1f2f4, 0x1c1e22, 0x8a9099, 0x3b4a5c, 0x9b1d20, 0x1f4e8c, 0xc8ccd2, 0x2f3b2c, 0x6d4c33, 0xd8d2c4];

/* palete neba glede na višino sonca (stopinje) */
const SKY_KEYS = [
  { e: -18, top: 0x050a18, hor: 0x111d38, sun: 0x000000, light: 0x8aa4dc, li: 0.42, hs: 0x2a3c66, hg: 0x101828, hi: 0.62, fog: 0x070d1a, stars: 1.0, exp: 1.4 },
  { e: -8,  top: 0x0c1838, hor: 0x2f3860, sun: 0x000000, light: 0x8298d6, li: 0.36, hs: 0x26345a, hg: 0x0b1020, hi: 0.38, fog: 0x1a2240, stars: 0.6, exp: 1.3 },
  { e: -2,  top: 0x16264e, hor: 0x8a5a6a, sun: 0xff6a3a, light: 0xff9a6a, li: 0.4,  hs: 0x4a5a86, hg: 0x2a2030, hi: 0.55, fog: 0x5a4a62, stars: 0.12, exp: 1.15 },
  { e: 3,   top: 0x2a4a86, hor: 0xf29a5c, sun: 0xff9a4a, light: 0xffb27a, li: 1.4,  hs: 0x8aa0c8, hg: 0x6a5a5a, hi: 0.8,  fog: 0xd8a487, stars: 0.0, exp: 1.05 },
  { e: 10,  top: 0x2f62b0, hor: 0xf3cfa8, sun: 0xffd9a8, light: 0xffe2c0, li: 2.4,  hs: 0xb0c8ec, hg: 0x8a8a96, hi: 0.95, fog: 0xdcd6d0, stars: 0.0, exp: 1.0 },
  { e: 25,  top: 0x2a6cd2, hor: 0xbfd9f3, sun: 0xfff3e0, light: 0xfff6ea, li: 3.2,  hs: 0xc4dcff, hg: 0x9aa6b4, hi: 1.05, fog: 0xc9dcef, stars: 0.0, exp: 1.0 }
].map((k) => ({
  ...k,
  top: new THREE.Color(k.top), hor: new THREE.Color(k.hor), sun: new THREE.Color(k.sun),
  light: new THREE.Color(k.light), hs: new THREE.Color(k.hs), hg: new THREE.Color(k.hg), fog: new THREE.Color(k.fog)
}));

function makeCanvas(w, h) {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  return c;
}
const nextFrame = () => new Promise((r) => setTimeout(r, 0));

/** Natančna višina trikotniške mreže terena (ujema se z geometrijo) */
function meshAxes(d, fine) {
  const C = d.core, seg = (list) => {   // [od, do, korak] → koordinate in hitro iskanje
    const a = [];
    for (const [p, q, s] of list) for (let k = 0, n = Math.round((q - p) / s); k < n; k++) a.push(p + k * s);
    a.push(list[list.length - 1][1]);
    const L = []; let o = 0;
    for (const [p, q, s] of list) { const n = Math.round((q - p) / s); L.push([p, q, s, o, n]); o += n; }
    const F = Float32Array.from(a);
    F.find1 = (v) => { for (let k = 0; k < L.length; k++) { const e = L[k]; if (v < e[1] || k === L.length - 1) { let i = Math.floor((v - e[0]) / e[2]); if (i < 0) i = 0; else if (i > e[4] - 1) i = e[4] - 1; return e[3] + i; } } };
    return F;
  };
  return { X: seg([[-d.half, C.x0, 25], [C.x0, C.x1, fine], [C.x1, d.half, 25]]), Z: seg([[-d.half, C.z0, 25], [C.z0, C.z1, fine], [C.z1, d.half, 25]]) };
}

function makeMeshHeight(d, ax) {
  if (ax) {
    const { X, Z } = ax, n = X.length, H = new Float32Array(n * Z.length);
    for (let j = 0; j < Z.length; j++) for (let i = 0; i < n; i++) H[j * n + i] = hM(d, X[i], Z[j]);
    ax.H = H;
    return (x, z) => {
      x = clamp(x, -d.half, d.half); z = clamp(z, -d.half, d.half);
      const i = X.find1(x), j = Z.find1(z), tx = (x - X[i]) / (X[i + 1] - X[i]), tz = (z - Z[j]) / (Z[j + 1] - Z[j]), k = j * n + i;
      const a = H[k], b = H[k + 1], c = H[k + n], e = H[k + n + 1];
      return tx + tz <= 1 ? a + (b - a) * tx + (c - a) * tz : e + (c - e) * (1 - tx) + (b - e) * (1 - tz);
    };
  }
  const N = d.N, H = d.heights, half = d.half, cell = d.cell;
  return function gy(x, z) {
    let fx = (x + half) / cell, fz = (z + half) / cell;
    if (fx < 0) fx = 0; else if (fx > N - 1) fx = N - 1;
    if (fz < 0) fz = 0; else if (fz > N - 1) fz = N - 1;
    let i = fx | 0, j = fz | 0;
    if (i > N - 2) i = N - 2;
    if (j > N - 2) j = N - 2;
    const tx = fx - i, tz = fz - j;
    const k = j * N + i;
    const a = H[k], b = H[k + 1], c = H[k + N], e = H[k + N + 1];
    if (tx + tz <= 1) return a + (b - a) * tx + (c - a) * tz;
    return e + (c - e) * (1 - tx) + (b - e) * (1 - tz);
  };
}

/* ---------- gradnja geometrije z barvami oglišč ---------- */
function colorize(geo, hex) {
  const g = geo.index ? geo.toNonIndexed() : geo.clone();
  geo.dispose();
  const n = g.attributes.position.count;
  const col = new Float32Array(n * 3);
  _c.set(hex);
  for (let i = 0; i < n; i++) { col[i * 3] = _c.r; col[i * 3 + 1] = _c.g; col[i * 3 + 2] = _c.b; }
  g.setAttribute("color", new THREE.BufferAttribute(col, 3));
  if (g.attributes.uv) g.deleteAttribute("uv");
  return g;
}

/** Del modela: geometrija + barva + transformacija */
function P(geo, hex, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, sx = 1, sy = 1, sz = 1) {
  const g = colorize(geo, hex);
  _m4.compose(_v1.set(x, y, z), _q.setFromEuler(_e.set(rx, ry, rz)), _sc.set(sx, sy, sz));
  g.applyMatrix4(_m4);
  return g;
}

function mergeGeos(list) {
  let n = 0;
  for (const g of list) n += g.attributes.position.count;
  const pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), col = new Float32Array(n * 3);
  let o = 0; const tags = [];
  for (const g of list) {
    const c = g.attributes.position.count; tags.push([c, g.userData.mt, g.attributes.aM && g.attributes.aM.array]);
    pos.set(g.attributes.position.array, o * 3);
    nor.set(g.attributes.normal.array, o * 3);
    if (g.attributes.color) col.set(g.attributes.color.array, o * 3);
    else col.fill(1, o * 3, (o + c) * 3);
    o += c;
    g.dispose();
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute("position", new THREE.BufferAttribute(pos, 3));
  out.setAttribute("normal", new THREE.BufferAttribute(nor, 3));
  out.setAttribute("color", new THREE.BufferAttribute(col, 3));
  out.setAttribute("aM", matAttr(col, n, tags));
  out.computeBoundingSphere();
  out.computeBoundingBox();
  return out;
}

const Box = (w, h, d) => new THREE.BoxGeometry(w, h, d);
const Cyl = (rt, rb, h, s = 8) => new THREE.CylinderGeometry(rt, rb, h, s);
const Cone = (r, h, s = 8) => new THREE.ConeGeometry(r, h, s);
const Sph = (r, ws = 10, hs = 8) => new THREE.SphereGeometry(r, ws, hs);

/** Dvokapna streha (slemen vzdolž x) + snežna odeja */
function gableRoof(parts, w, dp, wallTop, pitch, roofHex, snowHex = 0xf4f7fb, overhang = 0.8) {
  const half = dp / 2 + overhang;
  const L = half / Math.cos(pitch);
  const rise = (dp / 2) * Math.tan(pitch);
  for (const s of [1, -1]) {
    const cz = (s * half) / 2;
    const cy = wallTop + rise / 2 + 0.15;
    parts.push(P(Box(w + overhang * 2, 0.35, L), roofHex, 0, cy, cz, s * pitch, 0, 0));
    parts.push(P(Box(w + overhang * 2 - 0.2, 0.18, L * 0.96), snowHex, 0, cy + 0.26 / Math.cos(pitch), cz, s * pitch, 0, 0));
  }
  return rise;
}

/* =====================================================================
   2. PROCEDURALNE TEKSTURE
   ===================================================================== */
function makeValueNoise(rng, size = 256) {
  const g = new Float32Array(size * size);
  for (let i = 0; i < g.length; i++) g[i] = rng();
  const m = size - 1;
  return function (x, y) {
    const xi = Math.floor(x), yi = Math.floor(y);
    const tx = x - xi, ty = y - yi;
    const sx = tx * tx * (3 - 2 * tx), sy = ty * ty * (3 - 2 * ty);
    const x0 = xi & m, y0 = yi & m, x1 = (xi + 1) & m, y1 = (yi + 1) & m;
    const a = g[y0 * size + x0], b = g[y0 * size + x1], c = g[y1 * size + x0], d = g[y1 * size + x1];
    return a + (b - a) * sx + (c - a) * sy + (a - b - c + d) * sx * sy;
  };
}

/** Višinsko polje → normal map (ovito, tileable) */
function heightToNormalCanvas(hf, w, h, strength) {
  const c = makeCanvas(w, h);
  const ctx = c.getContext("2d");
  const img = ctx.createImageData(w, h);
  const D = img.data;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const l = hf[y * w + ((x - 1 + w) % w)], r = hf[y * w + ((x + 1) % w)];
      const u = hf[((y - 1 + h) % h) * w + x], dn = hf[((y + 1) % h) * w + x];
      let nx = (l - r) * strength, ny = (dn - u) * strength, nz = 1;
      const len = Math.hypot(nx, ny, nz);
      nx /= len; ny /= len; nz /= len;
      const p = (y * w + x) * 4;
      D[p] = (nx * 0.5 + 0.5) * 255;
      D[p + 1] = (ny * 0.5 + 0.5) * 255;
      D[p + 2] = (nz * 0.5 + 0.5) * 255;
      D[p + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  return c;
}

function canvasTexture(canvas, srgb, repeat = true) {
  const t = new THREE.CanvasTexture(canvas);
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  if (repeat) { t.wrapS = t.wrapT = THREE.RepeatWrapping; }
  t.anisotropy = 8;
  t.needsUpdate = true;
  return t;
}

/** Mikro relief snega (tileable normal map) */
function buildSnowDetailNormal(rng) {
  const S = 256;
  const vn = makeValueNoise(rng, 64);
  const hf = new Float32Array(S * S);
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    const u = (x / S) * 64, v = (y / S) * 64;
    hf[y * S + x] = vn(u * 0.25, v * 0.25) * 0.5 + vn(u, v) * 0.35 + vn(u * 3, v * 3) * 0.15;
  }
  return canvasTexture(heightToNormalCanvas(hf, S, S, 2.2), false);
}

/** Corduroy (sledi ratraka): u = prečno (2 pasova po 4,5 m), v = vzdolžno */
function buildCorduroy() {
  const W = 256, H = 512;
  const c = makeCanvas(W, H);
  const ctx = c.getContext("2d");
  const img = ctx.createImageData(W, H);
  const D = img.data;
  const hf = new Float32Array(W * H);
  const band = W / 2;
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      const inBand = x % band;
      const ridge = 0.5 + 0.5 * Math.sin((inBand / band) * Math.PI * 2 * 22);
      const seam = inBand < 3 || inBand > band - 3 ? 1 : 0;
      const grain = Math.sin(y * 0.9 + x * 0.13) * 0.04 + (Math.random() - 0.5) * 0.06;
      hf[y * W + x] = ridge * 0.8 - seam * 0.6 + grain;
      const shade = 246 + ridge * 7 - seam * 22 + grain * 30;
      const p = (y * W + x) * 4;
      D[p] = clamp(shade - 4, 0, 255);
      D[p + 1] = clamp(shade - 1, 0, 255);
      D[p + 2] = clamp(shade + 6, 0, 255);
      D[p + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  return { map: canvasTexture(c, true), normal: canvasTexture(heightToNormalCanvas(hf, W, H, 1.6), false) };
}

/** Neurejen sneg: grbine, sledi smučarjev, temnejše zaplate */
function buildMoguls(rng) {
  const S = 512;
  const vn = makeValueNoise(rng, 32);
  const c = makeCanvas(S, S);
  const ctx = c.getContext("2d");
  const img = ctx.createImageData(S, S);
  const D = img.data;
  const hf = new Float32Array(S * S);
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    const u = (x / S) * 32, v = (y / S) * 32;
    const mog = Math.pow(vn(u * 0.5, v * 0.5), 1.6);
    const tracks = Math.abs(Math.sin(u * 2.1 + Math.sin(v * 0.7) * 2.2)) < 0.08 ? 1 : 0;
    const h = mog * 0.9 + vn(u * 3, v * 3) * 0.2 - tracks * 0.25;
    hf[y * S + x] = h;
    const shade = 214 + h * 30 - tracks * 18 + (vn(u * 6, v * 6) - 0.5) * 12;
    const p = (y * S + x) * 4;
    D[p] = clamp(shade - 6, 0, 255);
    D[p + 1] = clamp(shade - 1, 0, 255);
    D[p + 2] = clamp(shade + 8, 0, 255);
    D[p + 3] = 255;
  }
  ctx.putImageData(img, 0, 0);
  return { map: canvasTexture(c, true), normal: canvasTexture(heightToNormalCanvas(hf, S, S, 3.0), false) };
}

function buildAsphalt() {
  const S = 256;
  const c = makeCanvas(S, S);
  const ctx = c.getContext("2d");
  ctx.fillStyle = "#3a3d42";
  ctx.fillRect(0, 0, S, S);
  for (let i = 0; i < 1800; i++) {
    const g = 50 + Math.random() * 30;
    ctx.fillStyle = `rgb(${g},${g},${g + 4})`;
    ctx.fillRect(Math.random() * S, Math.random() * S, 2, 2);
  }
  // snežne zaplate na robovih
  ctx.fillStyle = "rgba(235,240,246,0.55)";
  for (let i = 0; i < 40; i++) ctx.fillRect(Math.random() * S, Math.random() * S, 6 + Math.random() * 18, 3 + Math.random() * 6);
  // talne označbe: 1 tile = 2 parkirni mesti × 1 vrsta (5,2 m × 5 m)
  ctx.fillStyle = "#e8ebef";
  ctx.fillRect(0, 0, 4, S * 0.48);
  ctx.fillRect(S / 2, 0, 4, S * 0.48);
  return canvasTexture(c, true);
}

function buildHelipadTexture() {
  const S = 256;
  const c = makeCanvas(S, S);
  const ctx = c.getContext("2d");
  ctx.fillStyle = "#2b2f36";
  ctx.fillRect(0, 0, S, S);
  ctx.strokeStyle = "#f2f4f7";
  ctx.lineWidth = 10;
  ctx.beginPath();
  ctx.arc(S / 2, S / 2, S * 0.42, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = "#e8c878";
  ctx.font = "bold 150px sans-serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText("H", S / 2, S / 2 + 8);
  return canvasTexture(c, true, false);
}

function buildSoftDot() {
  const S = 64;
  const c = makeCanvas(S, S);
  const ctx = c.getContext("2d");
  const g = ctx.createRadialGradient(S / 2, S / 2, 0, S / 2, S / 2, S / 2);
  g.addColorStop(0, "rgba(255,255,255,1)");
  g.addColorStop(0.4, "rgba(255,255,255,0.55)");
  g.addColorStop(1, "rgba(255,255,255,0)");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, S, S);
  return canvasTexture(c, false, false);
}

/* =====================================================================
   3. TEKSTURA TERENA (zimsko senčenje, skale, gozd, ledenik)
   ===================================================================== */
/** Resnične vode in ceste na teksturi terena */
function paintMapFeatures(ctx, S, d) {
  const k = S / d.sizeM;
  const trace = (pts, close) => {
    ctx.beginPath();
    pts.forEach((p, i) => { const x = (p.x + d.half) * k, y = (p.z + d.half) * k; if (i) ctx.lineTo(x, y); else ctx.moveTo(x, y); });
    if (close) ctx.closePath();
  };
  ctx.save();
  ctx.lineJoin = ctx.lineCap = "round";
  for (const w of d.map.waters) {
    trace(w, true);
    ctx.fillStyle = "#dbe7ef"; ctx.fill();   // zamrznjeno in zasneženo
    ctx.lineWidth = 5 * k; ctx.strokeStyle = "#dfeaf3"; ctx.stroke();
  }
  for (const r of d.map.rivers) {
    trace(r.pts); ctx.lineWidth = (r.w + 7) * k; ctx.strokeStyle = "rgba(226,236,244,0.9)"; ctx.stroke();
    trace(r.pts); ctx.lineWidth = Math.max(0.7, r.w * 0.45 * k); ctx.strokeStyle = "rgba(120,140,152,0.55)"; ctx.stroke();
  }
  for (const r of d.map.roads) {
    trace(r.pts); ctx.lineWidth = (r.w + 5) * k; ctx.strokeStyle = "rgba(236,240,246,0.9)"; ctx.stroke();
    trace(r.pts); ctx.lineWidth = Math.max(1.2, r.w * k); ctx.strokeStyle = r.w <= 3 ? "rgba(196,204,216,0.85)" : "#8d959f"; ctx.stroke();
  }
  ctx.restore();
}

/** Barva terena za vrstice y0..y1. Samostojna funkcija: teče v ozadju (Worker) ali po kosih na glavni niti. */
function paintRows(q) {
  const { N, S, H, cell, half, size, forest, rock, piste, clear, gl, lake, vx, vz } = q, DEG = Math.PI / 180;
  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v), lerp = (a, b, k) => a + (b - a) * k, smoothstep = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
  const vn = (x, y) => { const g = q.noise, xi = Math.floor(x), yi = Math.floor(y), tx = x - xi, ty = y - yi, sx = tx * tx * (3 - 2 * tx), sy = ty * ty * (3 - 2 * ty), x0 = xi & 255, y0 = (yi & 255) << 8, x1 = (xi + 1) & 255, y1 = ((yi + 1) & 255) << 8, a = g[y0 + x0], b = g[y0 + x1], c = g[y1 + x0], e = g[y1 + x1]; return a + (b - a) * sx + (c - a) * sy + (a - b - c + e) * sx * sy; };
  // pomožna polja na mreži: naklon in ambientna okluzija (ukrivljenost)
  const slope = new Float32Array(N * N);
  const ao = new Float32Array(N * N);
  for (let j = 0; j < N; j++) {
    for (let i = 0; i < N; i++) {
      const k = j * N + i;
      const hl = H[j * N + Math.max(i - 1, 0)], hr = H[j * N + Math.min(i + 1, N - 1)];
      const hu = H[Math.max(j - 1, 0) * N + i], hd = H[Math.min(j + 1, N - 1) * N + i];
      const gx = (hr - hl) / (2 * cell), gz = (hd - hu) / (2 * cell);
      slope[k] = Math.atan(Math.hypot(gx, gz)) / DEG;
      const lap = (hl + hr + hu + hd - 4 * H[k]) / cell;
      ao[k] = clamp(1 - lap * 0.9, 0.72, 1.08);
    }
  }
  // zamegli AO
  const ao2 = new Float32Array(ao);
  for (let j = 1; j < N - 1; j++) for (let i = 1; i < N - 1; i++) {
    const k = j * N + i;
    ao2[k] = (ao[k] * 4 + ao[k - 1] + ao[k + 1] + ao[k - N] + ao[k + N]) / 8;
  }

  const sample = (arr, fx, fz, scale = 1) => {
    if (!arr) return 0;
    let i = fx | 0, j = fz | 0;
    if (i > N - 2) i = N - 2;
    if (j > N - 2) j = N - 2;
    const tx = fx - i, tz = fz - j;
    const k = j * N + i;
    const a = arr[k], b = arr[k + 1], c = arr[k + N], e = arr[k + N + 1];
    return (a + (b - a) * tx + (c - a) * tz + (a - b - c + e) * tx * tz) * scale;
  };

  const SD = new Uint8ClampedArray(S * (q.y1 - q.y0) * 4);
  for (let py = q.y0; py < q.y1; py++) {
    const fz = ((py + 0.5) / S) * (N - 1);
    const wz = -half + ((py + 0.5) / S) * size;
    for (let px = 0; px < S; px++) {
      const fx = ((px + 0.5) / S) * (N - 1);
      const wx = -half + ((px + 0.5) / S) * size;
      const h = sample(H, fx, fz);
      const sl = sample(slope, fx, fz);
      const a = sample(ao2, fx, fz);
      const f = sample(forest, fx, fz, 1 / 255);
      const rk = sample(rock, fx, fz, 1 / 255);
      const pm = sample(piste, fx, fz, 1 / 255);
      const cl = sample(clear, fx, fz);
      const n1 = vn(wx / 55, wz / 55), n2 = vn(wx / 9 + 50, wz / 9), n3 = vn(wx / 2.6, wz / 2.6 + 90);

      // sneg
      const streak = vn(wx / 60 + wz / 240, wz / 7) - 0.5;
      const alt = smoothstep(q.base, q.top + 300, h);
      let R = 233 + (n1 - 0.5) * 10 + (n2 - 0.5) * 6 + streak * 5 + alt * 4;
      let G = 239 + (n1 - 0.5) * 9 + (n2 - 0.5) * 6 + streak * 5 + alt * 4;
      let B = 248 + (n1 - 0.5) * 6 + (n2 - 0.5) * 4 + streak * 3 + alt * 3;

      // gozd (od daleč temnejši, zasnežen podrast)
      const ft = f * (0.66 + n2 * 0.24);
      R = lerp(R, 50 + n2 * 34, ft); G = lerp(G, 68 + n2 * 34, ft); B = lerp(B, 66 + n2 * 32, ft);

      // skale s plastmi in snežnimi zaplatami
      let rr = clamp(rk * 1.15 - (n2 - 0.5) * 0.7 - (sl < 40 ? 0.12 : 0), 0, 1);
      if (rr > 0) {
        const strata = Math.sin(h * 0.09 + n1 * 6) * 0.5 + 0.5;
        const rR = 128 + strata * 26 + (n3 - 0.5) * 34;
        const rG = 124 + strata * 25 + (n3 - 0.5) * 32;
        const rB = 116 + strata * 24 + (n3 - 0.5) * 30;
        const ledge = n3 > 0.62 && sl < 52 ? 0.55 : 0; // sneg na policah
        rr *= 1 - ledge;
        R = lerp(R, rR, rr); G = lerp(G, rG, rr); B = lerp(B, rB, rr);
      }

      // ledenik
      if (gl && h > gl) {
        const gw = smoothstep(gl, gl + 160, h) * (1 - rr) * 0.75;
        const crev = Math.abs(Math.sin(wx * 0.05 + vn(wx / 30, wz / 30) * 6)) < 0.05 && sl > 12 ? 0.35 : 0;
        R = lerp(R, 200 - crev * 90, gw); G = lerp(G, 222 - crev * 70, gw); B = lerp(B, 243 - crev * 30, gw);
      }

      // vas: shojen sneg
      const dv = Math.hypot(wx - vx, wz - vz);
      if (dv < 600) {
        const tw = cl * (1 - pm) * 0.45 * (1 - smoothstep(250, 600, dv));
        R = lerp(R, 210 + n3 * 14, tw); G = lerp(G, 214 + n3 * 14, tw); B = lerp(B, 222 + n3 * 12, tw);
      }

      // proge (pod trakovi — brez gozdnega odtenka)
      if (pm > 0) {
        const pw = pm * 0.9;
        R = lerp(R, 247, pw); G = lerp(G, 250, pw); B = lerp(B, 255, pw);
      }

      // zamrznjeno jezero
      if (lake) {
        const dl = Math.hypot(wx - lake.x, wz - lake.z);
        if (dl < lake.r) {
          const crack = Math.abs(Math.sin(wx * 0.08 + Math.sin(wz * 0.05) * 3)) < 0.04 ? 25 : 0;
          const edge = smoothstep(lake.r, lake.r * 0.85, dl);
          R = lerp(R, 192 - crack, edge); G = lerp(G, 214 - crack, edge); B = lerp(B, 230 - crack * 0.5, edge);
        }
      }

      // AO
      R *= a; G *= a; B *= a;

      const p = ((py - q.y0) * S + px) * 4;
      SD[p] = clamp(R, 0, 255);
      SD[p + 1] = clamp(G, 0, 255);
      SD[p + 2] = clamp(B, 0, 255);
      SD[p + 3] = 255;

    }
  }
  return SD;
}

async function paintTerrain(d, S, seed) {
  const rng = mulberry32(seed * 31 + 7), noise = new Float32Array(65536); for (let i = 0; i < noise.length; i++) noise[i] = rng();
  const M = d.masks || {}, base = { N: d.N, S, H: d.heights, cell: d.cell, half: d.half, size: d.sizeM, forest: M.forest, rock: M.rock, piste: M.piste, clear: M.clear, gl: d.glacierLine, lake: d.lake ? { x: d.lake.x, z: d.lake.z, r: d.lake.r } : null, vx: d.village ? d.village.x : 1e9, vz: d.village ? d.village.z : 1e9, base: d.ski.base, top: d.ski.top, noise };
  const sty = makeCanvas(S, S), sctx = sty.getContext("2d"), put = (y0, a) => sctx.putImageData(new ImageData(a, S), 0, y0);
  const main = async (y0, y1) => { for (let y = y0; y < y1; y += 64) { const e = Math.min(y1, y + 64); put(y, paintRows({ ...base, y0: y, y1: e })); await nextFrame(); } };
  const W = Math.max(1, Math.min(4, (navigator.hardwareConcurrency || 2) - 1)); let url = null;
  try { url = URL.createObjectURL(new Blob([`const f=${paintRows.toString()};onmessage=(e)=>{const r=f(e.data);postMessage([e.data.y0,r],[r.buffer])}`], { type: "text/javascript" })); } catch (e) { /* brez delavcev */ }
  await Promise.all(Array.from({ length: W }, (_, i) => new Promise((res) => {
    const y0 = Math.round((S * i) / W), y1 = Math.round((S * (i + 1)) / W); let w = null, done = false;
    const back = () => { if (done) return; done = true; if (w) w.terminate(); main(y0, y1).then(res); };
    try { if (!url) throw 0; w = new Worker(url); w.onmessage = (e) => { if (done) return; done = true; put(e.data[0], e.data[1]); w.terminate(); res(); }; w.onerror = (e) => { if (e.preventDefault) e.preventDefault(); back(); }; w.postMessage({ ...base, y0, y1 }); setTimeout(() => back(), 15000); } catch (e) { back(); }
  })));
  if (url) URL.revokeObjectURL(url);
  if (d.map) paintMapFeatures(sty.getContext("2d"), S, d);
  return { stylized: sty, satellite: null };
}

/* =====================================================================
   4. GEOMETRIJE MODELOV
   ===================================================================== */
/** Večplastna smreka z zasneženimi vejami (višina 1, osnova y=0) */
/** Stoječi smučar (izvor = stopala, naprej = +z). Bela = barva bunde. */
/** Smučar za daljavo; blizu ga zamenja podrobna postava */
function skierLite() { return mergeGeos([P(Box(0.42, 0.03, 1.6), 0x2a2a2e, 0, 0.03, 0.08), P(Box(0.36, 0.72, 0.3), 0x3a3d44, 0, 0.46, 0.05), P(Box(0.5, 0.56, 0.36), 0xffffff, 0, 1.08, 0.05, 0.35), P(Box(0.23, 0.27, 0.26), 0xffffff, 0, 1.52, 0.18)]); }
function skierGeometry() {
  const p = [];
  p.push(P(Box(0.16, 0.04, 1.7), 0x2a2a2e, -0.13, 0.02, 0.1));
  p.push(P(Box(0.16, 0.04, 1.7), 0x2a2a2e, 0.13, 0.02, 0.1));
  for (const s of [-1, 1]) {                                              // čevelj, golen, stegno, roka
    p.push(P(Box(0.13, 0.2, 0.3), 0x1c1f24, s * 0.13, 0.13, 0.03));
    p.push(P(Cyl(0.085, 0.075, 0.42, 7), 0x3a3d44, s * 0.13, 0.37, 0.09, 0.32, 0, 0));
    p.push(P(Cyl(0.115, 0.09, 0.42, 7), 0x3a3d44, s * 0.115, 0.68, 0.05, -0.52, 0, 0));
    p.push(P(Cyl(0.062, 0.055, 0.34, 6), 0xffffff, s * 0.25, 1.13, 0.03, 0.35, 0, s * 0.35));
    p.push(P(Cyl(0.055, 0.05, 0.3, 6), 0xffffff, s * 0.33, 0.96, 0.2, 1.25, 0, 0));
    p.push(P(Sph(0.06, 6, 5), 0x1c1f24, s * 0.34, 0.92, 0.36));
  }
  p.push(P(Cyl(0.2, 0.165, 0.5, 9), 0xffffff, 0, 1.1, 0.02, 0.38, 0, 0, 1.12, 1, 0.8));
  p.push(P(Cyl(0.09, 0.19, 0.13, 9), 0xffffff, 0, 1.38, 0.12, 0.38, 0, 0));
  p.push(P(Sph(0.105, 8, 6), 0xe2b795, 0, 1.53, 0.2));
  p.push(P(Sph(0.138, 9, 6), 0xffffff, 0, 1.585, 0.165, 0, 0, 0, 1, 0.92, 1.08));
  p.push(P(Box(0.21, 0.075, 0.07), 0x15171c, 0, 1.555, 0.285));
  p.push(P(Cyl(0.012, 0.012, 1.15, 4), 0x9aa0a8, -0.36, 0.62, 0.25, 0.35, 0, 0));
  p.push(P(Cyl(0.012, 0.012, 1.15, 4), 0x9aa0a8, 0.36, 0.62, 0.25, 0.35, 0, 0));
  return mergeGeos(p);
}

/** Sedeči smučar (izvor = sredina sedeža) */
function riderGeometry() {      // le za daljavo: blizu ga zamenja podrobna postava
  return mergeGeos([P(Box(0.42, 0.58, 0.28), 0xffffff, 0, 0.36, -0.08), P(Box(0.22, 0.26, 0.24), 0xffffff, 0, 0.78, -0.06), P(Box(0.38, 0.46, 0.4), 0x3a3d44, 0, -0.1, 0.24)]);
}

/** Avto (dolžina vzdolž z) */


/** Planinska hišica v vasi (fasada proti +z) */
function chaletGeometry(variant) {
  const p = [];
  const w = variant ? 9 : 11, dp = variant ? 8 : 9, wall = variant ? 5.5 : 6.5;
  p.push(P(Box(w + 0.4, 2.2, dp + 0.4), 0x8f9399, 0, 0, 0));
  p.push(P(Box(w, wall, dp), variant ? 0xe9e1d2 : 0x8a5a36, 0, 1.1 + wall / 2, 0));
  p.push(P(Box(w, wall * 0.45, dp + 0.05), 0x7a4b2c, 0, 1.1 + wall - (wall * 0.45) / 2, 0));
  p.push(P(Box(w * 0.8, 0.25, 1.6), 0x6b4226, 0, 1.1 + wall * 0.55, dp / 2 + 0.8));
  p.push(P(Box(w * 0.8, 0.9, 0.1), 0x5a3720, 0, 1.1 + wall * 0.55 + 0.55, dp / 2 + 1.55));
  gableRoof(p, w, dp, 1.1 + wall, 0.55, 0x3a2f2a);
  p.push(P(Box(0.9, 2.4, 0.9), 0x8f9399, w * 0.28, 1.1 + wall + 2.6, -dp * 0.15));
  return mergeGeos(p);
}

/** Hotel / večja stavba z ravno zasneženo streho (24 × 15 m) */
function hotelGeometry() {
  const p = [];
  p.push(P(Box(24.3, 2.4, 15.3), 0x8f9399, 0, 0, 0));
  p.push(P(Box(24, 10.5, 15), 0xe6ded0, 0, 6.4, 0));
  p.push(P(Box(24.1, 2.6, 15.1), 0x84583a, 0, 10.4, 0));
  p.push(P(Box(25, 0.5, 16), 0x3d342e, 0, 11.9, 0));
  p.push(P(Box(24.6, 0.6, 15.6), 0xf4f7fb, 0, 12.4, 0));
  return mergeGeos(p);
}

function hotelWindowsGeometry() {
  const p = [];
  for (let f = 0; f < 3; f++) for (let i = -4; i <= 4; i++) for (const s of [1, -1]) {
    p.push(P(Box(1.3, 1.3, 0.12), 0xffffff, i * 2.55, 3.2 + f * 3.1, s * 7.58));
  }
  return mergeGeos(p);
}

function chaletWindowsGeometry(variant) {
  const p = [];
  const w = variant ? 9 : 11, dp = variant ? 8 : 9, wall = variant ? 5.5 : 6.5;
  const y1 = 1.1 + wall * 0.32, y2 = 1.1 + wall * 0.75;
  for (const x of [-w * 0.3, 0, w * 0.3]) {
    p.push(P(Box(1.2, 1.1, 0.12), 0xffffff, x, y1, dp / 2 + 0.02));
    p.push(P(Box(1.0, 0.9, 0.12), 0xffffff, x, y2, dp / 2 + 0.02));
    p.push(P(Box(1.0, 1.0, 0.12), 0xffffff, x, y1, -dp / 2 - 0.02));
  }
  for (const s of [1, -1]) p.push(P(Box(0.12, 1.0, 1.2), 0xffffff, s * (w / 2 + 0.02), y1, 0));
  return mergeGeos(p);
}

/* =====================================================================
   5. MATERIALI
   ===================================================================== */
function createMaterials() {
  const vc = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.82, metalness: 0.0 });
  const fx = (sh) => {
    Object.assign(sh.uniforms, { uFxOn: SKI_FX.on, uFxCam: SKI_FX.cam, uFxSki: SKI_FX.ski });
    sh.vertexShader = "varying vec3 vFxPos;\n" + sh.vertexShader.replace("#include <project_vertex>", `#include <project_vertex>
      vec4 fxP = vec4(transformed, 1.0);
      #ifdef USE_INSTANCING
        fxP = instanceMatrix * fxP;
      #endif
      vFxPos = (modelMatrix * fxP).xyz;`);
    sh.fragmentShader = "uniform float uFxOn; uniform vec3 uFxCam; uniform vec3 uFxSki; varying vec3 vFxPos;\n" + sh.fragmentShader.replace("#include <clipping_planes_fragment>", `#include <clipping_planes_fragment>
      if (uFxOn > 0.5) {
        vec3 ab = uFxSki - uFxCam;
        float tt = dot(vFxPos - uFxCam, ab) / dot(ab, ab);
        if (tt < 0.93) {
          float rr = length(vFxPos - (uFxCam + ab * clamp(tt, 0.0, 1.0)));
          float dth = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))));
          if (dth > smoothstep(1.6, 4.2, rr)) discard;
        }
      }`).replace("#include <emissivemap_fragment>", "#include <emissivemap_fragment>\n      totalEmissiveRadiance += diffuseColor.rgb * hemisphereLights[0].skyColor * 0.26;");      // odboj svetlobe s snega v senčne strani
  };
  vc.onBeforeCompile = (sh) => { fx(sh); realize(sh, false); }; vc.customProgramCacheKey = () => "vc-real-4";
  const vcMetal = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.45, metalness: 0 }); vcMetal.onBeforeCompile = vc.onBeforeCompile; vcMetal.customProgramCacheKey = vc.customProgramCacheKey;
  const window = new THREE.MeshStandardMaterial({ color: 0x1b2533, roughness: 0.25, metalness: 0.2, emissive: new THREE.Color(0xffb35c), emissiveIntensity: 0 });
  const glass = new THREE.MeshStandardMaterial({ color: 0x9fd6ff, roughness: 0.08, metalness: 0.3, transparent: true, opacity: 0.38, depthWrite: false });
  // okna: brez boja globin s steno, daleč stran mirnejša svetloba (drobne svetle pike bi utripale)
  window.polygonOffset = true; window.polygonOffsetFactor = -3; window.polygonOffsetUnits = -6;
  const calm = (m, k) => { m.onBeforeCompile = (sh) => { sh.fragmentShader = sh.fragmentShader.replace("#include <emissivemap_fragment>", `#include <emissivemap_fragment>\n totalEmissiveRadiance *= mix(1.0, ${k}, smoothstep(40.0, 330.0, length(vViewPosition)));`); }; m.customProgramCacheKey = () => "calm" + k; };

  const lamp = new THREE.MeshStandardMaterial({ color: 0x333333, emissive: new THREE.Color(0xfff0c8), emissiveIntensity: 0 });
  const lampRed = new THREE.MeshStandardMaterial({ color: 0x330000, emissive: new THREE.Color(0xff2a2a), emissiveIntensity: 0 });
  const lampAmber = new THREE.MeshStandardMaterial({ color: 0x332200, emissive: new THREE.Color(0xffa020), emissiveIntensity: 0 });
  const headlight = new THREE.MeshStandardMaterial({ color: 0x222222, emissive: new THREE.Color(0xfff6e0), emissiveIntensity: 0 });
  const bubble = new THREE.MeshStandardMaterial({ color: 0xf0a640, roughness: 0.15, metalness: 0.1, transparent: true, opacity: 0.55, side: THREE.DoubleSide, depthWrite: false });
  const cable = new THREE.LineBasicMaterial({ color: 0x1a1d22 });
  const cone = new THREE.MeshBasicMaterial({ color: 0xffe2a8, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false });
  const water = new THREE.MeshStandardMaterial({ color: 0x1f6f8b, roughness: 0.1, metalness: 0.1, emissive: new THREE.Color(0x2bc4d8), emissiveIntensity: 0.15 });
  const ghostOk = new THREE.MeshBasicMaterial({ color: 0x6ee7a8, transparent: true, opacity: 0.45, depthWrite: false });
  const ghostBad = new THREE.MeshBasicMaterial({ color: 0xff6b6b, transparent: true, opacity: 0.45, depthWrite: false });
  const road = roadMaterial();
  { calm(window, "0.24"); const k0 = window.onBeforeCompile; window.onBeforeCompile = (sh) => { k0(sh); envU(sh); sh.fragmentShader = SKY_GLSL + sh.fragmentShader.replace("#include <opaque_fragment>", "{ vec3 Vn = normalize(vViewPosition), Rw = inverseTransformDirection(reflect(-Vn, normal), viewMatrix); float fr = (0.16 + 0.7 * pow(1.0 - clamp(dot(Vn, normal), 0.0, 1.0), 3.5)) * (1.0 - clamp(emissive.r, 0.0, 1.0)); outgoingLight = mix(outgoingLight, skyRef(Rw), fr); }\n#include <opaque_fragment>"); }; window.customProgramCacheKey = () => "win-ref"; }
  calm(lamp, "0.22"); calm(lampRed, "0.35");
  const tree = treeMaterial({ onBeforeCompile: fx }), house = houseMaterial(fx), machine = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.7 }), pane = paneMaterial(), guest = guestMaterial(vc); glassReal(glass, "cab"); glassReal(bubble, "bub");
  machine.onBeforeCompile = (sh) => { realize(sh, false); sh.fragmentShader = sh.fragmentShader.replace("#include <emissivemap_fragment>", "#include <emissivemap_fragment>\n totalEmissiveRadiance += diffuseColor.rgb * hemisphereLights[0].skyColor * 0.26 + diffuseColor.rgb * 0.05;"); }; machine.customProgramCacheKey = () => "machine-2";
  return { vc, tree, house, pane, guest, machine, vcMetal, window, glass, lamp, lampRed, lampAmber, headlight, bubble, cable, cone, water, ghostOk, ghostBad, road };
}

/* =====================================================================
   6. DELČKI: dim, pršec (CPU) in sneženje (GPU)
   ===================================================================== */
class ParticlePool {
  constructor(max, texture, { color = 0xffffff, additive = false, sizeScale = 1 } = {}) {
    this.max = max;
    this.pos = new Float32Array(max * 3);
    this.vel = new Float32Array(max * 3);
    this.age = new Float32Array(max).fill(1e9);
    this.life = new Float32Array(max).fill(1);
    this.size0 = new Float32Array(max);
    this.grow = new Float32Array(max);
    this.alpha0 = new Float32Array(max);
    this.gravity = new Float32Array(max);
    this.aSize = new Float32Array(max);
    this.aAlpha = new Float32Array(max);
    this.cursor = 0;
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(this.pos, 3).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute("aSize", new THREE.BufferAttribute(this.aSize, 1).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute("aAlpha", new THREE.BufferAttribute(this.aAlpha, 1).setUsage(THREE.DynamicDrawUsage));
    this.material = new THREE.ShaderMaterial({
      uniforms: { map: { value: texture }, uColor: { value: new THREE.Color(color) }, uScale: { value: 600 }, uBright: { value: 1 } },
      vertexShader: `
        attribute float aSize; attribute float aAlpha; varying float vAlpha;
        uniform float uScale;
        void main(){
          vec4 mv = modelViewMatrix * vec4(position, 1.0);
          gl_PointSize = clamp(aSize * uScale / max(1.0, -mv.z), 0.0, 256.0);
          vAlpha = aAlpha;
          gl_Position = projectionMatrix * mv;
        }`,
      fragmentShader: `
        uniform sampler2D map; uniform vec3 uColor; uniform float uBright; varying float vAlpha;
        void main(){
          vec4 t = texture2D(map, gl_PointCoord);
          gl_FragColor = vec4(uColor * uBright, t.a * smoothstep(0.0, 0.75, t.a) * vAlpha);
          if (gl_FragColor.a < 0.01) discard;
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`,
      transparent: true,
      depthWrite: false,
      blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending
    });
    this.sizeScale = sizeScale;
    this.points = new THREE.Points(g, this.material);
    this.points.frustumCulled = false;
    this.geometry = g;
  }
  emit(x, y, z, vx, vy, vz, life, size, grow, alpha, gravity = 0) {
    const i = this.cursor;
    this.cursor = (this.cursor + 1) % this.max;
    this.pos[i * 3] = x; this.pos[i * 3 + 1] = y; this.pos[i * 3 + 2] = z;
    this.vel[i * 3] = vx; this.vel[i * 3 + 1] = vy; this.vel[i * 3 + 2] = vz;
    this.age[i] = 0;
    this.life[i] = life;
    this.size0[i] = size * this.sizeScale;
    this.grow[i] = grow * this.sizeScale;
    this.alpha0[i] = alpha;
    this.gravity[i] = gravity;
  }
  update(dt, windX = 0, windZ = 0) {
    for (let i = 0; i < this.max; i++) {
      if (this.age[i] > this.life[i]) { this.aAlpha[i] = 0; continue; }
      this.age[i] += dt;
      const k = i * 3;
      this.vel[k + 1] -= this.gravity[i] * dt;
      this.pos[k] += (this.vel[k] + windX) * dt;
      this.pos[k + 1] += this.vel[k + 1] * dt;
      this.pos[k + 2] += (this.vel[k + 2] + windZ) * dt;
      const t = this.age[i] / this.life[i];
      this.aSize[i] = this.size0[i] + this.grow[i] * t;
      this.aAlpha[i] = this.alpha0[i] * Math.sin(Math.min(1, t) * Math.PI) * (t < 1 ? 1 : 0);
    }
    this.geometry.attributes.position.needsUpdate = true;
    this.geometry.attributes.aSize.needsUpdate = true;
    this.geometry.attributes.aAlpha.needsUpdate = true;
  }
  dispose() { this.geometry.dispose(); this.material.dispose(); }
}

function createSnowfall(count, texture) {
  const g = new THREE.BufferGeometry();
  const seeds = new Float32Array(count * 3);
  for (let i = 0; i < seeds.length; i++) seeds[i] = Math.random();
  g.setAttribute("position", new THREE.BufferAttribute(new Float32Array(count * 3), 3));
  g.setAttribute("aSeed", new THREE.BufferAttribute(seeds, 3));
  const mat = new THREE.ShaderMaterial({
    uniforms: {
      map: { value: texture },
      uTime: { value: 0 },
      uCam: { value: new THREE.Vector3() },
      uBox: { value: new THREE.Vector3(220, 140, 220) },
      uWind: { value: new THREE.Vector2(1.5, 0.6) },
      uFall: { value: 1.6 },
      uSize: { value: 0.22 },
      uScale: { value: 600 },
      uOpacity: { value: 0 },
      uColor: { value: new THREE.Color(0xffffff) }
    },
    vertexShader: `
      attribute vec3 aSeed;
      uniform float uTime; uniform vec3 uCam; uniform vec3 uBox; uniform vec2 uWind; uniform float uFall;
      uniform float uSize; uniform float uScale; uniform float uOpacity;
      varying float vAlpha;
      void main(){
        vec3 off = vec3(uWind.x * uTime, -uFall * uTime * (0.7 + aSeed.z * 0.6), uWind.y * uTime);
        vec3 p = mod(aSeed * uBox + off - uCam, uBox) - uBox * 0.5 + uCam;
        p.x += sin(uTime * 1.3 + aSeed.y * 40.0) * 0.7;
        p.z += cos(uTime * 1.1 + aSeed.x * 30.0) * 0.7;
        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        gl_PointSize = clamp(uSize * uScale / max(1.0, -mv.z), 1.0, 24.0);
        vAlpha = uOpacity * (1.0 - smoothstep(uBox.x * 0.25, uBox.x * 0.5, length(p.xz - uCam.xz)));
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: `
      uniform sampler2D map; uniform vec3 uColor; varying float vAlpha;
      void main(){
        float a = texture2D(map, gl_PointCoord).a * vAlpha;
        if (a < 0.01) discard;
        gl_FragColor = vec4(uColor, a);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
    transparent: true,
    depthWrite: false
  });
  const pts = new THREE.Points(g, mat);
  pts.frustumCulled = false;
  pts.renderOrder = 10;
  return pts;
}

/* =====================================================================
   7. NEBO (gradient, sonce, sončni zahod, zvezde, luna)
   ===================================================================== */
/** Ponovljiv šum za ciruse: r in g sta neodvisna */
function cirrusTex() {
  const S = 256, D = new Uint8Array(S * S * 4), R = mulberry32(909), G = [4, 8, 16, 32, 64].map((n) => [n, Float32Array.from({ length: n * n * 2 }, R)]), at = (n, g, o, u, v) => { u *= n; v *= n; const i = Math.floor(u), j = Math.floor(v), f = u - i, e = v - j, a = f * f * (3 - 2 * f), b = e * e * (3 - 2 * e), q = (x, y) => g[((y % n) * n + (x % n)) * 2 + o]; return lerp(lerp(q(i, j), q(i + 1, j), a), lerp(q(i, j + 1), q(i + 1, j + 1), a), b); };
  for (let j = 0; j < S; j++) for (let i = 0; i < S; i++) for (let o = 0; o < 2; o++) { let h = 0, k = 0.5; for (const [n, g] of G) { h += at(n, g, o, i / S, j / S) * k; k *= 0.55; } D[(j * S + i) * 4 + o] = clamp((h / 1.055 - 0.2) / 0.6, 0, 1) * 255; }
  const t = new THREE.DataTexture(D, S, S, THREE.RGBAFormat); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; t.needsUpdate = true; return t;
}

function createSky() {
  const mat = new THREE.ShaderMaterial({
    uniforms: {
      uTop: { value: new THREE.Color() },
      uHorizon: { value: new THREE.Color() },
      uGround: { value: new THREE.Color(0x8d96a3) },
      uSunDir: { value: new THREE.Vector3(0, 1, 0) },
      uSunColor: { value: new THREE.Color() },
      uSunVis: { value: 1 },
      uMoonDir: { value: new THREE.Vector3(0, 1, 0) },
      uStars: { value: 0 },
      uCloud: { value: 0 },
      uTime: { value: 0 }, uCir: { value: cirrusTex() }, uDay: { value: 1 }, uClr: { value: 0 }, uDusk: { value: 0 }
    },
    vertexShader: `
      varying vec3 vDir;
      void main(){
        vDir = normalize(position);
        vec4 p = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        gl_Position = p.xyww;
      }`,
    fragmentShader: `
      uniform vec3 uTop; uniform vec3 uHorizon; uniform vec3 uGround;
      uniform vec3 uSunDir; uniform vec3 uSunColor; uniform float uSunVis;
      uniform vec3 uMoonDir; uniform float uStars; uniform float uCloud; uniform float uTime; uniform sampler2D uCir; uniform float uDay; uniform float uClr; uniform float uDusk;
      float rn(float x){ float i = floor(x), f = fract(x); f = f*f*(3.-2.*f); return mix(fract(sin(i * 12.9898) * 43758.5453), fract(sin((i + 1.) * 12.9898) * 43758.5453), f); }
      float ridge(float a, float s){ return rn(a * 5. + s) * .55 + rn(a * 13. + s * 2.) * .28 + rn(a * 31. + s) * .12 + rn(a * 74. + s) * .05; }
      varying vec3 vDir;
      float hash13(vec3 p3){ p3 = fract(p3 * .1031); p3 += dot(p3, p3.zyx + 31.32); return fract((p3.x + p3.y) * p3.z); }
      void main(){
        vec3 dir = normalize(vDir);
        float h = dir.y;
        vec3 col = mix(uHorizon, uTop, pow(clamp(h, 0.0, 1.0), 0.48));
        col = mix(col, uGround, smoothstep(0.0, -0.18, h));
        float sd = max(dot(dir, uSunDir), 0.0);
        // halo in pas sončnega zahoda
        col += uSunColor * pow(sd, 6.0 + uClr * 10.0) * 0.32 * (1.0 - uClr * 0.45) * (1.0 - uCloud * 0.7);
        col += uSunColor * pow(sd, 64.0) * 0.6 * (1.0 - uCloud);
        float band = exp(-abs(h) * 9.0) * pow(sd, 2.0);
        col += uSunColor * band * 0.25 * (1.0 - uClr * 0.6);
        // sončni zahod po Janezovih fotografijah: oranžen pas tik nad morjem megle, rumen prehod, sivo modro nebo
        if (uDusk > 0.0) {
          float k = pow(clamp(dot(normalize(dir.xz + 1e-5), normalize(uSunDir.xz)) * 0.5 + 0.5, 0.0, 1.0), 1.7), e = max(h, 0.0);
          vec3 far = mix(vec3(0.48, 0.34, 0.44), vec3(0.17, 0.24, 0.42), smoothstep(0.0, 0.20, e));
          vec3 sunS = mix(vec3(1.30, 0.36, 0.02), vec3(1.05, 0.52, 0.11), smoothstep(0.0, 0.07, e)); sunS = mix(sunS, vec3(0.42, 0.38, 0.34), smoothstep(0.045, 0.17, e)); sunS = mix(sunS, vec3(0.16, 0.22, 0.36), smoothstep(0.12, 0.38, e));
          vec3 dk = mix(far, sunS, k); dk = mix(dk, vec3(0.05, 0.09, 0.21), smoothstep(0.26, 0.9, e)); dk += vec3(1.0, 0.45, 0.12) * (pow(sd, 90.0) * 0.55 + pow(sd, 14.0) * 0.07);
          col = mix(col, mix(dk, uGround, smoothstep(0.0, -0.18, h)), uDusk);
        }
        // modri hribi za morjem megle (Polhograjsko, Notranjska)
        if (uClr > 0.01 && h < 0.09) { float az = atan(dir.z, dir.x) + 4.0, fw = fwidth(h) + 0.0006;
          float r1 = -0.012 + ridge(az, 3.0) * 0.040, r2 = -0.034 + ridge(az * 1.3, 11.0) * 0.040; vec3 hz = mix(uHorizon, uSunColor, 0.12 * pow(sd, 3.0)); hz = mix(hz, vec3(0.20, 0.17, 0.27), uDusk);
          col = mix(col, mix(vec3(0.150, 0.270, 0.470) * (1.0 - uDusk * 0.72), hz, 0.42), smoothstep(r1 + fw, r1 - fw, h) * uClr); col = mix(col, mix(vec3(0.075, 0.150, 0.300) * (1.0 - uDusk * 0.75), hz, 0.20), smoothstep(r2 + fw, r2 - fw, h) * uClr); }
        // visoki tanki oblaki (cirusi), raztegnjeni v smer vetra
        if (h > 0.015 && uDay > 0.01) {
          vec2 q = dir.xz / (h + 0.16); q = mat2(0.86, 0.5, -0.5, 0.86) * q + uTime * 0.0006; float w = texture2D(uCir, q * vec2(0.05, 0.05) + 0.3).g;
          q += (w - 0.5) * 0.9; float a1 = texture2D(uCir, q * vec2(0.10, 0.34)).r, a2 = texture2D(uCir, q * vec2(0.31, 1.15) + 0.4).g, a3 = texture2D(uCir, q * vec2(0.9, 2.6)).r;
          float ci = smoothstep(0.44, 0.92, a1 * 0.62 + a2 * 0.26 + a3 * 0.14) * smoothstep(0.26, 0.60, w) * smoothstep(0.015, 0.16, h) * (1.0 - 0.8 * smoothstep(0.24, 0.5, h));
          col = mix(col, mix(mix(vec3(0.93, 0.95, 1.0), uSunColor, 0.25), vec3(0.92, 0.50, 0.36), uDusk * 0.85) * (0.95 + 0.5 * pow(sd, 5.0)), ci * 0.72 * uDay * (1.0 - uCloud));
        }
        // sončni disk (HDR → bloom)
        col += uSunColor * smoothstep(0.99955, 0.99985, sd) * 9.0 * uSunVis * (1.0 - uCloud * 0.9);
        // zvezde
        if (uStars > 0.001 && h > -0.02) {
          vec3 p = dir * 380.0;
          vec3 cell = floor(p);
          float r = hash13(cell);
          if (r > 0.9965) {
            vec3 f = fract(p) - 0.5;
            float d = length(f);
            float tw = 0.55 + 0.45 * sin(uTime * (2.0 + r * 3.0) + r * 120.0);
            col += vec3(0.9, 0.95, 1.0) * smoothstep(0.16, 0.0, d) * tw * uStars * (1.0 - uCloud) * 2.6;
          }
          // Rimska cesta
          float mw = exp(-pow(dot(dir, normalize(vec3(0.4, 0.55, -0.73))), 2.0) * 28.0);
          col += vec3(0.5, 0.55, 0.7) * mw * 0.06 * uStars * (0.9 + hash13(floor(dir * 900.0)) * 0.2) * (1.0 - uCloud);
        }
        // luna
        float md = dot(dir, uMoonDir);
        col += vec3(0.85, 0.9, 1.0) * smoothstep(0.99925, 0.9996, md) * 2.4 * uStars * (1.0 - uCloud * 0.8);
        col += vec3(0.5, 0.6, 0.8) * pow(max(md, 0.0), 40.0) * 0.12 * uStars;
        gl_FragColor = vec4(col, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
    side: THREE.BackSide,
    depthWrite: false,
    depthTest: true,
    fog: false
  });
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(1, 48, 24), mat);
  mesh.frustumCulled = false;
  mesh.renderOrder = -1000;
  return mesh;
}

/* =====================================================================
   8. GLAVNI RAZRED
   ===================================================================== */
class World3D {
  constructor(container, opts = {}) {
    this.container = container;
    this.opts = { quality: "auto", shadows: true, bloom: true, snowfall: true, ...opts };
    this.qualityName = resolveQuality(this.opts.quality);
    this.q = QUALITY[this.qualityName];

    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(50, 1, 1, 60000);
    this.camera.position.set(0, 3000, 4000);
    this.renderer = null;
    this.composer = null;
    this.bloomPass = null;
    this.controls = null;
    this.post = null;
    this.mats = createMaterials();
    this.tex = {};

    this.root = new THREE.Group();
    this.scene.add(this.root);

    this.d = null;
    this.gy = null;
    this.lifts = new Map();
    this.pistes = new Map();
    this.buildings = new Map();
    this.parkingLots = [];
    this.heliPads = [];
    this.helicopter = null;
    this.groomers = [];
    this.pickables = [];
    this.plotMarkers = null;
    this.ghost = null;
    this.blueprints = null;

    this.hours = 9;
    this.night = 0;
    this.weatherId = "sunny";
    this.weatherIntensity = 1;
    this.windX = 1.5;
    this.windZ = 0.6;
    this.guests = 0;
    this.open = true;
    this.nightSkiing = false;
    this.grooming = { count: 0, active: true };
    this.layer = "satellite";
    this.cameraOverride = false;
    this.cameraMode = "orbit";
    this.time = 0;
    this.fps = 60;
    this._fpsAcc = 0;
    this._fpsFrames = 0;
    this._lowFpsTime = 0;
    this._tween = null;
    this._running = false;
    this.onPisteGroomed = null;
    this.onFrame = null;
  }

  /* ---------------------------------------------------------------
     INICIALIZACIJA
     --------------------------------------------------------------- */
  async init() {
    let renderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: this.q.aa && !(this.q.bloom && this.opts.bloom),
        powerPreference: "high-performance",
        stencil: false,
        alpha: false
      });
    } catch (e) {
      throw new Error("WEBGL_UNAVAILABLE");
    }
    this.renderer = renderer;
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.0;
    renderer.shadowMap.enabled = this.q.shadowMap > 0 && this.opts.shadows;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, this.q.pixelRatio));
    renderer.domElement.style.touchAction = "none";
    this.container.appendChild(renderer.domElement);

    await this._loadAddons();
    this._setupTextures();
    this._setupLights();
    this.sky = createSky();
    this.scene.add(this.sky);
    this.scene.fog = new THREE.FogExp2(0xc9dcef, 0.00004);
    this.snow = createSnowfall(this.q.snow, this.tex.dot);
    this.scene.add(this.snow);
    this.smoke = new ParticlePool(1400, this.tex.dot, { color: 0xd8dde4, sizeScale: 1 });
    this.scene.add(this.smoke.points);
    this.spray = new ParticlePool(900, this.tex.dot, { color: 0xffffff, sizeScale: 1 });
    this.scene.add(this.spray.points);
    this._setupComposer();
    this._setupControls();

    this._resize = this._resize.bind(this);
    if (typeof ResizeObserver !== "undefined") {
      this._ro = new ResizeObserver(() => this._resize());
      this._ro.observe(this.container);
    }
    window.addEventListener("resize", this._resize);
    this._resize();
    return this;
  }

  async _loadAddons() {
    try {
      const m = await import("three/addons/controls/OrbitControls.js");
      this.OrbitControls = m.OrbitControls;
    } catch (e) {
      console.warn("[world3d] OrbitControls ni na voljo – uporabljam rezervne kontrole.");
    }
    try {
      const [ec, sp0, rp, ub, op] = await Promise.all([
        import("three/addons/postprocessing/EffectComposer.js"),
        import("three/addons/postprocessing/ShaderPass.js"),
        import("three/addons/postprocessing/RenderPass.js"),
        import("three/addons/postprocessing/UnrealBloomPass.js"),
        import("three/addons/postprocessing/OutputPass.js")
      ]);
      this.post = { ShaderPass: sp0.ShaderPass, EffectComposer: ec.EffectComposer, RenderPass: rp.RenderPass, UnrealBloomPass: ub.UnrealBloomPass, OutputPass: op.OutputPass };
    } catch (e) {
      console.warn("[world3d] Post-processing ni na voljo – navaden renderer.", e);
      this.post = null;
    }
  }

  _setupTextures() {
    const rng = mulberry32(4242);
    this.tex.dot = buildSoftDot();
    this.tex.snowDetail = buildSnowDetailNormal(rng);
    this.tex.corduroy = buildCorduroy();
    this.tex.moguls = buildMoguls(rng);
    this.tex.asphalt = buildAsphalt();
    this.tex.helipad = buildHelipadTexture();
  }

  _setupLights() {
    const sun = new THREE.DirectionalLight(0xffffff, 3);
    sun.castShadow = this.renderer ? this.renderer.shadowMap.enabled : false;
    const ms = this.q.shadowMap || 1024;
    sun.shadow.mapSize.set(ms, ms);
    sun.shadow.bias = -0.0004;
    sun.shadow.normalBias = 1.2;
    const sc = sun.shadow.camera;
    sc.near = 50;
    sc.far = 12000;
    sc.left = -600; sc.right = 600; sc.top = 600; sc.bottom = -600;
    this.sun = sun;
    this._shadowExtent = 600;
    this.scene.add(sun, sun.target);
    this.hemi = new THREE.HemisphereLight(0xc4dcff, 0x9aa6b4, 1.0);
    this.scene.add(this.hemi);
    // fiksno število reflektorjev ratrakov (brez prevajanja senčilnikov med igro)
    this.groomerSpots = [];
    for (let i = 0; i < 3; i++) {
      const s = new THREE.SpotLight(0xfff2d8, 0, 170, 0.6, 0.55, 1.6);
      s.castShadow = false;
      this.scene.add(s, s.target);
      this.groomerSpots.push(s);
    }
    // stalno število luči: če bi se terasna luč dodala šele med igro, bi se znova prevedli vsi senčilniki
    this.plzLamps = []; if (this.q.trees > 2500) for (let i = 0; i < 2; i++) { const l = new THREE.PointLight(0xffc27a, 0, 60, 1.4); this.scene.add(l); this.plzLamps.push(l); }
  }

  _setupComposer() {
    if (this.aoPass) this.aoPass.dispose(); if (this.taa) this.taa.dispose(); this.taa = null; if (this.composer) { this.composer.renderTarget1.dispose(); this.composer.renderTarget2.dispose(); }
    this.composer = null; this.aoPass = null;
    this.bloomPass = null;
    if (!this.renderer || !this.post || !this.opts.bloom || !this.q.bloom) return;
    try {
      const { EffectComposer, RenderPass, UnrealBloomPass, OutputPass } = this.post;
      const size = this.renderer.getSize(new THREE.Vector2());
      const pr = this.renderer.getPixelRatio();
      const rt = new THREE.WebGLRenderTarget(Math.max(1, size.x * pr), Math.max(1, size.y * pr), {
        type: THREE.HalfFloatType,
        samples: 0
      });
      { rt.depthTexture = new THREE.DepthTexture(rt.width, rt.height, THREE.UnsignedIntType); }
      const composer = new EffectComposer(this.renderer, rt);
      composer.renderTarget2.depthTexture = new THREE.DepthTexture(rt.width, rt.height, THREE.UnsignedIntType);      // klon bi si delil isto teksturo in jo sproti brisal
      composer.addPass(new RenderPass(this.scene, this.camera));
      this.aoPass = new ContactPass(this.camera); this.aoPass.ao = !!this.q.ao && !this._noAO; composer.addPass(this.aoPass); this.taa = new TemporalPass(this.camera, this.aoPass); composer.addPass(this.taa);
      const bloom = new UnrealBloomPass(new THREE.Vector2(Math.max(1, size.x / 2), Math.max(1, size.y / 2)), 0.35, 0.55, 0.86);
      composer.addPass(bloom);
      this.film = filmic(new OutputPass(), false); composer.addPass(this.film);
      this.composer = composer;
      this.bloomPass = bloom;
    } catch (e) {
      console.warn("[world3d] EffectComposer ni uspel – navaden renderer.", e);
      this.composer = null;
    }
  }

  /** Pravi materiali se naložijo v ozadju; dotlej so gladke barve */
  loadMaterials(done) { if (this.renderer) loadSky(); if (this.renderer) loadMats(this.q.trees, () => { this.realSnow = MATS.snow; if (done) done(MATS.snow); }); if (this.renderer) loadProps(() => this._propsReady()); }

  /** Naprava si zapomni, kaj zmore gladko: naslednja tekma tako začne brez zatikanja. Po treh dneh poskusi znova v polni ločljivosti. */
  _saveGfx() {
    try { localStorage.setItem("skiresort1.gfx", JSON.stringify({ q: this.qualityName, pr: this.renderer.getPixelRatio(), aa: !this._noAA, ao: !this._noAO, bl: !this.bloomPass || this.bloomPass.enabled, li: !!this._lite, lo: this._prMin || 0, v: 4, t: Date.now() })); } catch (e) { /* brez shrambe */ }
  }
  /** Lahki način: enaka slika od blizu, redkejše gore in gozd v daljavi ter manjša karta senc */
  setLite(on) {
    if (!!this._lite === !!on) return; this._lite = !!on; if (typeof SnowPatch !== "undefined") SnowPatch.lite = !!on; this._panorama();
    const s = this.sun && this.sun.shadow, z = on ? Math.min(1024, this.q.shadowMap || 1024) : this.q.shadowMap || 1024; if (s && s.mapSize.x !== z) { s.mapSize.set(z, z); if (s.map) { s.map.dispose(); s.map = null; } }
    this._trN = 0;
  }
  /** En korak k hitrejši sliki; false = ni več česa odvzeti */
  _gfxStep() {
    const R = this.renderer, pr = R.getPixelRatio(), lo = this._prMin || 0.72;
    if (this.aoPass && this.aoPass.ao) { this.aoPass.ao = false; this._noAO = true; }
    else if (!this._lite) this.setLite(true);
    else if (pr > 1.3) R.setPixelRatio(Math.max(1.2, pr - 0.35));
    else if (pr > 1 && lo < pr) R.setPixelRatio(Math.max(1, lo));
    else if (this.bloomPass && this.bloomPass.enabled) this.bloomPass.enabled = false;
    else if (pr > lo + 0.01) R.setPixelRatio(Math.max(lo, pr - 0.14));
    else return false;
    this._resize(); return true;
  }
  /** Med odštevanjem enkrat izmeri napravo in izbere stopnjo, da se slika med vožnjo ne spreminja */
  calibrate() {
    if (this._cal || !this.renderer || !this.composer || (typeof document !== "undefined" && document.hidden)) return; this._cal = true;
    const R = this.renderer, gl = R.getContext(), px = new Uint8Array(4), sync = () => { R.setRenderTarget(null); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); }, T0 = performance.now();
    const ms = (n) => { const a = []; this.render(); sync(); for (let i = 0; i < n; i++) { const t = performance.now(); this.render(); sync(); a.push(performance.now() - t); } return a.sort((x, y) => x - y)[n >> 1]; };
    try {
      let t = ms(3); for (let k = 0; k < 9 && t > 21 && performance.now() - T0 < 1700; k++) {
        const pr = R.getPixelRatio(), bl = this.bloomPass && this.bloomPass.enabled; if (!this._gfxStep()) break; const q = R.getPixelRatio(), u = ms(3);
        if (q < pr && u > t * 0.94) { R.setPixelRatio(pr); this._resize(); this._prMin = pr; if (!bl) break; continue; }      // nižja ločljivost nič ne pomaga: naj ostane ostra
        t = u;
      }
      this.calMs = Math.round(t); this._saveGfx(); this._slow = this._fpsAcc = this._fpsFrames = 0;
    } catch (e) { console.warn("[world3d] umerjanje", e); }
  }
  restoreGfx() {
    let g = null; try { g = JSON.parse(localStorage.getItem("skiresort1.gfx") || "null"); } catch (e) { /* */ }
    if (!this.renderer || !g || g.v !== 4 || g.q !== this.qualityName || !(g.pr > 0) || !(Date.now() - g.t < 2592e5)) return;
    this.renderer.setPixelRatio(clamp(g.pr, 0.72, this.renderer.getPixelRatio())); this._prMin = g.lo || 0; this._cal = true;
    if (g.li) this.setLite(true);
    if (g.ao === false || (g.ao === undefined && g.pr < 1)) { this._noAO = true; if (this.aoPass) this.aoPass.ao = false; }
    if (!g.bl && this.bloomPass) this.bloomPass.enabled = false;
    this._resize();
  }

  _setupControls() {
    const dom = this.renderer.domElement;
    if (this.OrbitControls) {
      const c = new this.OrbitControls(this.camera, dom);
      c.enableDamping = true;
      c.dampingFactor = 0.08;
      c.screenSpacePanning = false;
      c.maxPolarAngle = 1.45;
      c.minDistance = 25;
      c.maxDistance = 12000;
      c.rotateSpeed = 0.55;
      c.panSpeed = 0.9;
      c.zoomSpeed = 1.1;
      if ("zoomToCursor" in c) c.zoomToCursor = true;
      c.touches = { ONE: THREE.TOUCH.ROTATE, TWO: THREE.TOUCH.DOLLY_PAN };
      this.controls = c;
    } else {
      this.controls = new FallbackControls(this.camera, dom);
    }
  }

  _resize() {
    if (!this.renderer) return;
    const w = Math.max(1, this.container.clientWidth || window.innerWidth);
    const h = Math.max(1, this.container.clientHeight || window.innerHeight);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h, false);
    this.renderer.domElement.style.width = "100%";
    this.renderer.domElement.style.height = "100%";
    if (this.composer) {
      this.composer.setPixelRatio(this.renderer.getPixelRatio());
      this.composer.setSize(w, h);
    }
    const scale = (h * this.renderer.getPixelRatio()) / (2 * Math.tan((this.camera.fov * DEG) / 2));
    if (this.snow) this.snow.material.uniforms.uScale.value = scale;
    if (this.smoke) this.smoke.material.uniforms.uScale.value = scale;
    if (this.spray) this.spray.material.uniforms.uScale.value = scale;
  }

  /* ---------------------------------------------------------------
     TEREN
     --------------------------------------------------------------- */
  async setTerrain(d, onProgress) {
    this._clearWorld();
    this.d = d;
    const fine = d.N < 500 ? 10 : { 2500: 10, 7000: 6.25, 14000: 5, 24000: 4 }[this.q.trees] || 6.25;
    this.axes = d.core ? meshAxes(d, fine) : null;
    this.gy = makeMeshHeight(d, this.axes);
    const report = (p, key) => { if (onProgress) onProgress(p, key); };

    report(0.05, "loader.world"); const paint = paintTerrain(d, this.q.terrainTex, (d.resort.procedural && d.resort.procedural.seed) || 1);
    await nextFrame(); await this._buildTerrainMesh(paint);
    report(0.45, "loader.trees");
    await this._buildTrees();
    report(0.75, "loader.world");
    this._buildVillage();
    this._buildPanorama(); this._summitLake(); this._buildTunnel(); this._rockSpots(); this._rockM = null; if (PROPS.geo) this._propsReady();
    this._buildRoad();
    this._buildLake();
    this._buildNightMap(); this._buildGlow();
    this.camera.far = Math.max(30000, d.sizeM * 4);
    this.camera.updateProjectionMatrix();
    if (this.controls) this.controls.maxDistance = d.sizeM * 1.15;
    this.resetCamera();
    report(1, "loader.ready"); setTimeout(() => this._loadRelief(d), 400);
  }

  _clearWorld() {
    this._dropRelief();
    for (const id of [...((this.sites && this.sites.keys()) || [])]) this.endConstruction(id);
    this._sp = null; this._netMat = null; this._confetti = [];
    for (const id of [...this.lifts.keys()]) this.removeLift(id);
    for (const id of [...this.pistes.keys()]) this.removePiste(id);
    for (const id of [...this.buildings.keys()]) this.removeBuilding(id);
    this.clearGhost();
    this.showPlots(null);
    this.showBlueprints(null);
    for (const g of this.groomers) { this.root.remove(g.group); }
    this.groomers = [];
    if (this.helicopter) { this.root.remove(this.helicopter.group); this.helicopter = null; }
    this.gliders = null; this.cloudSea = null; this._gig = this._cup = this._school = null;
    this.root.traverse((o) => {
      if (o.geometry) o.geometry.dispose();
    });
    this.scene.remove(this.root);
    this.root = new THREE.Group();
    this.scene.add(this.root);
    this.pickables = [];
    this._hideL = [];
    this.parkingLots = [];
    this.heliPads = [];
    this.terrainMesh = null;
    this.trees = [];
    this.skierCrowd = null;
  }

  async _buildTerrainMesh(paint) {
    const d = this.d;
    const N = d.N;
    const ax = this.axes, nx = ax ? ax.X.length : N, nz = ax ? ax.Z.length : N;
    const pos = new Float32Array(nx * nz * 3);
    const uv = new Float32Array(nx * nz * 2);
    for (let j = 0; j < nz; j++) {
      for (let i = 0; i < nx; i++) {
        const k = j * nx + i, x = ax ? ax.X[i] : -d.half + i * d.cell, z = ax ? ax.Z[j] : -d.half + j * d.cell;
        pos[k * 3] = x;
        pos[k * 3 + 1] = ax ? ax.H[k] : d.heights[k];
        pos[k * 3 + 2] = z;
        uv[k * 2] = (x + d.half) / d.sizeM;
        uv[k * 2 + 1] = 1 - (z + d.half) / d.sizeM;
      }
    }
    const idx = new Uint32Array((nx - 1) * (nz - 1) * 6);
    let o = 0;
    for (let j = 0; j < nz - 1; j++) {
      for (let i = 0; i < nx - 1; i++) {
        const a = j * nx + i, b = a + 1, c = a + nx, e = c + 1;
        idx[o++] = a; idx[o++] = c; idx[o++] = b;
        idx[o++] = b; idx[o++] = c; idx[o++] = e;
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    g.setAttribute("uv", new THREE.BufferAttribute(uv, 2));
    g.setIndex(new THREE.BufferAttribute(idx, 1));
    g.computeVertexNormals();
    g.computeBoundingSphere();
    g.computeBoundingBox();

    // teksture
    const painted = await paint;
    if (this.tex.terrainStylized) this.tex.terrainStylized.dispose();
    if (this.tex.terrainSatellite) this.tex.terrainSatellite.dispose();
    this.tex.terrainStylized = canvasTexture(painted.stylized, true, false);
    this.tex.terrainSatellite = painted.satellite ? canvasTexture(painted.satellite, true, false) : null;
    for (const t of [this.tex.terrainStylized, this.tex.terrainSatellite]) {
      if (!t) continue;
      t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping;
      t.generateMipmaps = true;
      t.minFilter = THREE.LinearMipmapLinearFilter;
    }
    const detail = this.tex.snowDetail;
    detail.repeat.set(d.sizeM / 40, d.sizeM / 40);

    this.nightCanvas = makeCanvas(1024, 1024);
    this.tex.night = canvasTexture(this.nightCanvas, true, false);

    const mat = new THREE.MeshStandardMaterial({
      map: this._layerTexture(),
      normalMap: detail,
      normalScale: new THREE.Vector2(0.35, 0.35),
      roughness: 0.86,
      metalness: 0,
      emissive: new THREE.Color(0xffc88a),
      emissiveMap: this.tex.night,
      emissiveIntensity: 0
    });
    this.terrainUniforms = {
      uSunDirView: { value: new THREE.Vector3(0, 1, 0) },
      uSunCol: { value: new THREE.Color(1, 1, 1) },
      uGlitter: { value: 1 }
    };
    const U = this.terrainUniforms;
    mat.onBeforeCompile = (shader) => {
      Object.assign(shader.uniforms, U, { uCut: SKI_FX.rect }); matU(shader); reliefU(shader);
      shader.vertexShader = "varying vec3 vGlitterPos; varying vec3 vGn;\n" + shader.vertexShader.replace("#include <begin_vertex>", "#include <begin_vertex>\n vGn = normal;").replace(
        "#include <worldpos_vertex>",
        "#include <worldpos_vertex>\n  vGlitterPos = (modelMatrix * vec4(transformed, 1.0)).xyz;"
      );
      shader.fragmentShader = MAT_GLSL + RELIEF_GLSL + `
        uniform vec3 uSunDirView; uniform vec3 uSunCol; uniform float uGlitter; uniform vec4 uCut; vec3 relN;
        varying vec3 vGlitterPos; varying vec3 vGn;
        float glitterHash(vec2 p){ vec3 p3 = fract(vec3(p.xyx) * .1031); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.x + p3.y) * p3.z); }
        float gn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f); return mix(mix(glitterHash(i), glitterHash(i+vec2(1,0)), f.x), mix(glitterHash(i+vec2(0,1)), glitterHash(i+vec2(1,1)), f.x), f.y); }
      ` + shader.fragmentShader.replace("#include <map_fragment>", `#include <map_fragment>
        {
          relN = reliefN(vGlitterPos.xz, normalize(vGn)); float dist = length(vViewPosition), st = 1.0 - relN.y;
          float painted = smoothstep(0.0, 0.035, diffuseColor.r - diffuseColor.b);          // skala je naslikana toplo, sneg in gozd hladno
          vec2 q = vGlitterPos.xz; float y = vGlitterPos.y;
          float a1 = gn(q / 14.0), a2 = gn(q / 4.3 + 7.0), a3 = gn(q / 1.3 + 3.0);
          float m = max(painted, smoothstep(0.27, 0.4, st)) * smoothstep(0.1, 0.24, st + (a1 - 0.5) * 0.16);
          float bed = gn(vec2(y / 3.1 + a1 * 2.4, (q.x + q.y) / 60.0)), crack = gn(vec2((q.x - q.y) / 2.6, y / 9.0));
          float ledge = smoothstep(0.52, 0.66, bed * 0.55 + a2 * 0.3 + a3 * 0.2 + (0.34 - st) * 1.1);
          vec3 rockC = mix(vec3(0.17, 0.175, 0.18), vec3(0.42, 0.41, 0.385), bed * 0.5 + a2 * 0.35 + a3 * 0.2) * (0.72 + 0.4 * crack);
          if (m > 0.01) { vec3 an = abs(relN); vec2 rq = vec2(an.x > an.z ? q.y : q.x, -y); vec3 r1 = texture(uMc, vec3(rq / 11.0, 8.0)).rgb, r2 = texture(uMc, vec3(rq / 2.9 + 0.3, 8.0)).rgb; float rk = pow(dot(r1, vec3(0.333)), 2.2) * 2.5, rs = pow(dot(r2, vec3(0.333)), 2.2) * 2.5; rockC *= mix(1.0, rk, 0.85) * mix(1.0, rs, 1.0 - smoothstep(60.0, 420.0, dist)); }
          vec3 snowC = vec3(0.8, 0.86, 0.95);
          diffuseColor.rgb = mix(diffuseColor.rgb, mix(rockC, snowC, ledge), clamp(m * 1.15, 0.0, 1.0));
          diffuseColor.rgb *= 1.0 + (a2 * 0.6 + a3 * 0.4 - 0.5) * 0.05 * (1.0 - smoothstep(60.0, 500.0, dist));
          diffuseColor.rgb *= reliefTone(vGlitterPos.xz, relN, uSunDirView, 1.0);
          diffuseColor.rgb *= mix(vec3(1.0), vec3(0.74, 0.80, 0.90), clamp(relCav, 0.0, 1.0)) * (1.0 + 0.06 * clamp(-relCav, 0.0, 1.0));
        }`).replace("#include <normal_fragment_begin>", "#include <normal_fragment_begin>\n if (uRel > 0.01) { normal = normalize((viewMatrix * vec4(relN, 0.0)).xyz); nonPerturbedNormal = normal;\n#ifdef USE_NORMALMAP_TANGENTSPACE\n tbn[2] = normal;\n#endif\n }").replace("#include <clipping_planes_fragment>", "#include <clipping_planes_fragment>\n" + SKI_CUT("vGlitterPos")).replace(
        "#include <dithering_fragment>",
        `
        {
          vec3 Vd = normalize(vViewPosition);
          vec3 Hd = normalize(uSunDirView + Vd);
          float spec = pow(max(dot(normal, Hd), 0.0), 48.0);
          float gs = clamp(exp2(floor(log2(420.0 / length(vViewPosition)))), 0.5, 32.0);   // iskrice ostanejo drobne na vsaki razdalji
          vec2 gp = vGlitterPos.xz * gs; float sparkle = step(0.988, glitterHash(floor(gp))) * smoothstep(0.42, 0.18, length(fract(gp) - 0.5));
          float distF = 1.0 - smoothstep(250.0, 1600.0, length(vViewPosition));
          gl_FragColor.rgb += uSunCol * sparkle * spec * 7.0 * uGlitter * distF;
        }
        #include <dithering_fragment>`
      );
    };
    mat.customProgramCacheKey = () => "terrain-glitter-v4";

    const mesh = new THREE.Mesh(g, mat);
    mesh.name = "terrain"; mesh.visible = false;      // riše se po ploščicah: kar je za kamero, ne stane nič
    {
      const T = 9, tiles = []; for (let tj = 0; tj < T; tj++) for (let ti = 0; ti < T; ti++) {
        const i0 = Math.floor(ti * (nx - 1) / T), i1 = Math.floor((ti + 1) * (nx - 1) / T), j0 = Math.floor(tj * (nz - 1) / T), j1 = Math.floor((tj + 1) * (nz - 1) / T), ix = new Uint32Array((i1 - i0) * (j1 - j0) * 6), bb = new THREE.Box3(); let q = 0;
        for (let j = j0; j < j1; j++) { const a = (j * (nx - 1) + i0) * 6, n = (i1 - i0) * 6; ix.set(idx.subarray(a, a + n), q); q += n; }
        for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) bb.expandByPoint(_v1.fromArray(pos, (j * nx + i) * 3));
        // redkejša mreža za daljavo; ob robu ostanejo vse točke, da med ploščicami ni razpok
        const thin = (S) => { const lo = []; for (let j = j0; j < j1; j += S) for (let i = i0; i < i1; i += S) { const I = Math.min(i + S, i1), J = Math.min(j + S, j1), v = (x, z) => z * nx + x, L = []; L.push(v(i, j)); if (i === i0) for (let z = j + 1; z < J; z++) L.push(v(i, z)); L.push(v(i, J)); if (J === j1) for (let x = i + 1; x < I; x++) L.push(v(x, J)); L.push(v(I, J)); if (I === i1) for (let z = J - 1; z > j; z--) L.push(v(I, z)); L.push(v(I, j)); if (j === j0) for (let x = I - 1; x > i; x--) L.push(v(x, j)); if (L.length === 4) lo.push(L[0], L[1], L[3], L[3], L[1], L[2]); else if (I === i + S && J === j + S) { const c = v(i + (S >> 1), j + (S >> 1)); for (let k = 0; k < L.length; k++) lo.push(c, L[k], L[(k + 1) % L.length]); } else for (let z = j; z < J; z++) for (let x = i; x < I; x++) { const a = v(x, z), b = a + 1, c = a + nx, e = c + 1; lo.push(a, c, b, b, c, e); } } return lo; }; const lo = thin(2), lo4 = thin(4);
        const tg = new THREE.BufferGeometry(); tg.attributes = g.attributes; tg.setIndex(new THREE.BufferAttribute(ix, 1)); tg.boundingBox = bb; tg.boundingSphere = bb.getBoundingSphere(new THREE.Sphere()); tg.boundingSphere.radius += 40; const m = new THREE.Mesh(tg, mat); m.receiveShadow = true; m.name = "terrain-tile"; m.matrixAutoUpdate = false; tiles.push(m); this.root.add(m); m.userData.ix = [tg.index, new THREE.BufferAttribute(new Uint32Array(lo), 1), new THREE.BufferAttribute(new Uint32Array(lo4), 1)];
      }
      this.terrainTiles = tiles;
      let cast = false; Object.defineProperty(mesh, "castShadow", { get: () => cast, set: (v) => { cast = v; for (const m of tiles) m.castShadow = v; } });
    }
    mesh.castShadow = this.q.shadowMap >= 2048;
    this.root.add(mesh);
    this.terrainMesh = mesh;
    this.terrainMat = mat;

    // "krilo" pod robom terena, da ni vidne praznine
    const skirt = this._buildSkirt();
    this.root.add(skirt);
  }

  _buildSkirt() {
    const d = this.d, N = d.N;
    const verts = [];
    const push = (x, y, z) => verts.push(x, y, z);
    const low = d.minH - 400;
    const edge = (fn) => {
      for (let s = 0; s < N - 1; s++) {
        const [x1, z1, h1] = fn(s), [x2, z2, h2] = fn(s + 1);
        push(x1, h1, z1); push(x1, low, z1); push(x2, h2, z2);
        push(x2, h2, z2); push(x1, low, z1); push(x2, low, z2);
      }
    };
    const H = d.heights, gy = this.gy, hf = d.half;
    if (this.axes) for (const f of [(u) => [u, -hf], (u) => [hf, u], (u) => [-u, hf], (u) => [-hf, -u]]) edge((s) => { const [x, z] = f(-hf + (s / (N - 1)) * d.sizeM); return [x, z, gy(x, z)]; });
    else {
    edge((s) => [-d.half + s * d.cell, -d.half, H[s]]);
    edge((s) => [d.half, -d.half + s * d.cell, H[s * N + N - 1]]);
    edge((s) => [d.half - s * d.cell, d.half, H[(N - 1) * N + (N - 1 - s)]]);
    edge((s) => [-d.half, d.half - s * d.cell, H[(N - 1 - s) * N]]);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(verts, 3));
    g.computeVertexNormals();
    const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ color: d.map ? 0x4d5a62 : 0x6f7480, roughness: 1, side: THREE.DoubleSide }));
    return m;
  }

  _layerTexture() {
    if (this.layer === "satellite" && this.tex.terrainSatellite) return this.tex.terrainSatellite;
    return this.tex.terrainStylized;
  }

  /** 'satellite' | 'stylized' */
  setLayer(layer) {
    this.layer = layer;
    if (this.terrainMat) {
      this.terrainMat.map = this._layerTexture();
      this.terrainMat.needsUpdate = true;
    }
    return this.tex.terrainSatellite ? layer : "stylized";
  }

  toggleLayer() {
    return this.setLayer(this.layer === "satellite" ? "stylized" : "satellite");
  }

  /** Po spremembi višin (npr. flattenAt) osveži mrežo terena */
  refreshTerrainHeights() {
    if (!this.terrainMesh || this.axes) return;
    const pos = this.terrainMesh.geometry.attributes.position;
    for (let k = 0; k < this.d.heights.length; k++) pos.array[k * 3 + 1] = this.d.heights[k];
    pos.needsUpdate = true;
    this.terrainMesh.geometry.computeVertexNormals();
  }

  /* ---------------------------------------------------------------
     SMREKE (InstancedMesh)
     --------------------------------------------------------------- */
  async _buildTrees() {
    const d = this.d, gy = this.gy;
    const seed = ((d.resort.procedural && d.resort.procedural.seed) || 1) * 13 + 5;
    const rng = mulberry32(seed);
    const variants = [
      { name: "tall", w: 0.4 },
      { name: "wide", w: 0.3 },
      { name: "snowy", w: 0.3 }
    ];
    const geos = this.treeHi = variants.map((v) => {   // podrobne smreke: ob Plaži in blizu smučarja, drugje njihove slike
      const g = spruceBranches(v.name, mulberry32(seed + v.name.length), this.q.trees > 2500);
      return g;
    });
    const lists = variants.map(() => []);
    const target = this.d.core ? 0 : Math.round(this.q.trees * (this.d.map ? 0.36 : 1));
    const M = d.masks;
    let placed = 0, tries = 0;
    const maxTries = target * 8, C = d.core, R = d.map && d.map.trees, inC = (x, z) => C && x > C.x0 && x < C.x1 && z > C.z0 && z < C.z1, rest = [];
    if (R) {   // v jedru stoji vsako drevo tam, kjer je v resnici
      for (let q = 0; q < R.length; q += 3) {
        const x = R[q], z = R[q + 1], h = R[q + 2] * 1.04, k = clamp(Math.round((z + d.half) / d.cell), 0, d.N - 1) * d.N + clamp(Math.round((x + d.half) / d.cell), 0, d.N - 1);
        if ((M && (M.piste[k] > 90 || M.site[k])) || plzK(x, z) < 1.12) continue;
        if (this.q.trees > 2500 && Math.hypot(x + 485, z + 1000) < 110) { const r = rng(); lists[r < 0.4 ? 0 : r < 0.7 ? 1 : 2].push({ x, y: gy(x, z) - 0.35, z, h, rot: rng() * 6.28, lean: (rng() - 0.5) * 0.05 }); placed++; } else rest.push(x, z, h);
      }
      await nextFrame();
    }
    while (placed < target && tries < maxTries) {
      tries++;
      let x = (rng() * 2 - 1) * d.half * 0.995;
      let z = (rng() * 2 - 1) * d.half * 0.995;
      if (d.map && rng() < 0.72) { // gostejši gozd okoli prog
        const f = d.map.focus;
        x = lerp(f.x0, f.x1, rng());
        z = lerp(f.z0, f.z1, rng());
      }
      if (inC(x, z)) continue;
      const i = clamp(Math.round((x + d.half) / d.cell), 0, d.N - 1);
      const j = clamp(Math.round((z + d.half) / d.cell), 0, d.N - 1);
      const k = j * d.N + i;
      const dens = M ? M.forest[k] / 255 : 0;
      if (dens <= 0.02 || rng() > Math.pow(dens, 0.8)) continue;
      if (M && M.piste[k] > 10) continue;
      const y = gy(x, z);
      const r = rng();
      let vi = 0, acc = 0;
      for (let v = 0; v < variants.length; v++) { acc += variants[v].w; if (r <= acc) { vi = v; break; } }
      const highFactor = 1 - smoothstep(d.forestLine - 300, d.forestLine + 50, y) * 0.45;
      const hgt = (11 + rng() * 14) * highFactor;
      lists[vi].push({ x, y: y - 0.4, z, h: hgt, rot: rng() * Math.PI * 2, lean: (rng() - 0.5) * 0.05 });
      placed++;
      if ((tries & 8191) === 0) await nextFrame();
    }
    this.trees = [];
    variants.forEach((v, vi) => {
      const list = lists[vi];
      if (!list.length) return;
      const cells = new Map(); for (const t of list) { const k = Math.floor((t.x + d.half) / d.sizeM * 14) + "," + Math.floor((t.z + d.half) / d.sizeM * 14); if (!cells.has(k)) cells.set(k, []); cells.get(k).push(t); }
      for (const list of cells.values()) {
      const im = new THREE.InstancedMesh(geos[vi], this.mats.tree, list.length);
      list.forEach((t, n) => {
        _m4.compose(_v1.set(t.x, t.y, t.z), _q.setFromEuler(_e.set(t.lean, t.rot, t.lean * 0.6)), _sc.set(t.h * 0.95, t.h, t.h * 0.95));
        im.setMatrixAt(n, _m4);
      });
      im.instanceMatrix.needsUpdate = true;
      im.castShadow = this.q.treeShadows && this.renderer && this.renderer.shadowMap.enabled;
      im.receiveShadow = false;
      im.computeBoundingSphere();
      im.name = `trees-${v.name}`;
      this.root.add(im);
      this.trees.push(im);
      }
    });
    // gozdna masa: preproste smreke po vsem gozdu, razdeljene na polja (izločanje zunaj pogleda)
    if (!M) return;
    const sp = { 2500: 30, 7000: 21, 14000: 17, 24000: 14 }[this.q.trees] || 22, K = 10, far = Array.from({ length: K * K }, () => []);
    for (let z = -d.half + 8; z < d.half - 8; z += sp) for (let x = -d.half + 8; x < d.half - 8; x += sp) {
      const X = x + (rng() - 0.5) * sp, Z = z + (rng() - 0.5) * sp; if (inC(X, Z)) continue; const k = clamp(Math.round((Z + d.half) / d.cell), 0, d.N - 1) * d.N + clamp(Math.round((X + d.half) / d.cell), 0, d.N - 1);
      if (M.forest[k] < 60 || M.piste[k] > 10 || M.clear[k] || rng() > M.forest[k] / 230) continue;
      const y = gy(X, Z), hf = 1 - smoothstep(d.forestLine - 300, d.forestLine + 50, y) * 0.45;
      far[clamp(Math.floor((Z + d.half) / d.sizeM * K), 0, K - 1) * K + clamp(Math.floor((X + d.half) / d.sizeM * K), 0, K - 1)].push([X, y - 0.5, Z, (13 + rng() * 12) * hf * (sp > 18 ? 1.12 : 1), rng() * 6.28]);
    }
    if (rest.length) {
      const cap = { 2500: 34000, 7000: 70000, 14000: 160000, 24000: 160000 }[this.q.trees] || 70000, keep = Math.min(1, cap / (rest.length / 3)), wide = Math.min(1.35, Math.pow(1 / keep, 0.28));
      for (let q = 0; q < rest.length; q += 3) {
        if (rng() > keep) continue;
        const X = rest[q], Z = rest[q + 1];
        far[clamp(Math.floor((Z + d.half) / d.sizeM * K), 0, K - 1) * K + clamp(Math.floor((X + d.half) / d.sizeM * K), 0, K - 1)].push([X, gy(X, Z) - 0.4, Z, rest[q + 2], rng() * 6.28, wide]);
      }
    }
    this.farTrees = [];
    const { geo: fg, mat: farMat, dep } = this._treeCards(seed);
    for (const l of far) {
      if (!l.length) continue;
      for (let i = l.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)), t = l[i]; l[i] = l[j]; l[j] = t; }      // premešano: v daljavi se lahko nariše le del
      const im = new THREE.InstancedMesh(fg, farMat, l.length); _q.identity();
      l.forEach((t, n) => { _m4.compose(_v1.set(t[0], t[1], t[2]), _q, _sc.setScalar(t[3] * (t[5] ? 0.5 + t[5] * 0.5 : 1))); im.setMatrixAt(n, _m4); im.setColorAt(n, _c.setScalar(0.7 + ((n * 7919) % 100) / 300)); });
      im.computeBoundingSphere(); im.name = "far-trees"; im.userData.n = l.length; im.customDepthMaterial = dep; im.castShadow = this.q.shadowMap > 0; this.root.add(im); this.farTrees.push(im);
    }
  }

  /** Slike podrobnih smrek (3 vrste × 3 zorni koti) za ves gozd v daljavi */
  _treeCards(seed) {
    if (this._cards) return this._cards;
    const S = 3, PX = this.q.trees > 2500 ? 256 : 128, P0 = [4, 34, 66], rt = new THREE.WebGLRenderTarget(S * PX, S * PX, { generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, samples: 4 });
    rt.texture.anisotropy = 4;
    const bake = new THREE.ShaderMaterial({ side: THREE.DoubleSide, vertexColors: true, uniforms: { map: { value: branchAtlas() } },
      vertexShader: "varying vec3 vC; varying vec2 vU; void main(){ vC = color; vU = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
      fragmentShader: "uniform sampler2D map; varying vec3 vC; varying vec2 vU; void main(){ vec4 t = texture2D(map, vU); if (t.a < 0.35) discard; gl_FragColor = vec4(sqrt(t.rgb * vC), 1.0); }" });
    const R = this.renderer;
    if (R) {
      const sc = new THREE.Scene(), cam = new THREE.OrthographicCamera(-0.55, 0.55, 0.55, -0.55, 0.1, 10), oldT = R.getRenderTarget(), oldA = R.getClearAlpha(), oldC = R.getClearColor(new THREE.Color()).clone(), oldAuto = R.autoClear;
      R.setRenderTarget(rt); R.setClearColor(0x3a4d44, 0); R.autoClear = false; rt.scissorTest = false; rt.viewport.set(0, 0, S * PX, S * PX); R.clear();
      ["tall", "wide", "snowy"].forEach((name, i) => {
        const me = new THREE.Mesh(spruceBranches(name, mulberry32(seed + 31 * i), true), bake); sc.add(me);
        P0.forEach((p, j) => { const e = p * DEG; cam.position.set(0, 0.5 + Math.sin(e) * 4, Math.cos(e) * 4); cam.lookAt(0, 0.5, 0); cam.updateMatrixWorld(); rt.viewport.set(i * PX, j * PX, PX, PX); R.setRenderTarget(rt); R.render(sc, cam); });
        sc.remove(me); me.geometry.dispose();
      });
      rt.viewport.set(0, 0, S * PX, S * PX); R.setRenderTarget(oldT); R.setClearColor(oldC, oldA); R.autoClear = oldAuto; bake.dispose();
    }
    const geo = new THREE.PlaneGeometry(1, 1); geo.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 0.5, 0), 0.85); geo.computeBoundingSphere = () => {};
    const mat = new THREE.MeshStandardMaterial({ map: rt.texture, alphaTest: 0.5, roughness: 0.95, metalness: 0 });
    const head = "uniform vec3 uFs; uniform float uFo, uFr; varying vec2 vCard;\n";
    const basis = `
        vec3 iP = instanceMatrix[3].xyz; float iS = length(instanceMatrix[1].xyz), iH = fract(sin(dot(iP.xz, vec2(12.9898, 78.233))) * 43758.5453);
        vec3 cV = normalize(cameraPosition - iP - vec3(0.0, iS * 0.5, 0.0)); vec3 cR = normalize(cross(vec3(0.0, 1.0, 0.0), cV)); vec3 cU = cross(cV, cR);`;
    const place = `
        vec3 transformed = (cR * position.x + cU * position.y) * 1.1 + vec3(0.0, 0.5, 0.0);
        float pj = cV.y < 0.32 ? 0.0 : cV.y < 0.76 ? 1.0 : 2.0, vi = floor(iH * 2.999), fl = fract(iH * 17.0) < 0.5 ? -1.0 : 1.0;
        vCard = (vec2(vi, pj) + vec2(0.5 + position.x * fl * 0.99, 0.5 + position.y * 0.99)) / 3.0;
        if (uFo > 0.5 && distance(iP.xz, uFs.xz) < uFr) transformed *= 0.0;`;
    const frag = `vec4 tc = texture2D(map, vCard); vec2 dU = fwidth(vCard) * ${(S * PX).toFixed(1)}; float lod = max(0.0, 0.5 * log2(max(dot(dU, dU), 1e-6)));`;
    mat.onBeforeCompile = (sh) => {   // blizu smučarja jih nadomestijo podrobne smreke
      sh.uniforms.uFs = SKI_FX.ski; sh.uniforms.uFo = SKI_FX.on; sh.uniforms.uFr = SKI_FX.farR;
      sh.vertexShader = head + sh.vertexShader.replace("#include <beginnormal_vertex>", basis + `
        vec3 objectNormal = normalize(cR * position.x * 2.6 + cU * position.y * 0.3 + cV * 0.55 + vec3(0.0, 0.75, 0.0));`).replace("#include <begin_vertex>", place);
      sh.fragmentShader = "varying vec2 vCard;\n" + sh.fragmentShader.replace("#include <map_fragment>", frag + " tc.rgb /= max(tc.a, 0.04); diffuseColor.rgb *= tc.rgb * tc.rgb; diffuseColor.a = tc.a * (1.0 + lod * 0.32);").replace("#include <lights_physical_fragment>", "#include <lights_physical_fragment>\n material.specularColor = vec3(0.0); material.specularF90 = 0.0;").replace("#include <emissivemap_fragment>", "#include <emissivemap_fragment>\n totalEmissiveRadiance += diffuseColor.rgb * hemisphereLights[0].skyColor * 0.16;");
    };
    // senca: ista slika, obrnjena proti soncu
    const dep = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, map: rt.texture, alphaTest: 0.5 });
    dep.onBeforeCompile = (sh) => {
      sh.uniforms.uFs = SKI_FX.ski; sh.uniforms.uFo = SKI_FX.on; sh.uniforms.uFr = SKI_FX.farR;
      sh.vertexShader = head + sh.vertexShader.replace("#include <begin_vertex>", basis + place);
      sh.fragmentShader = "varying vec2 vCard;\n" + sh.fragmentShader.replace("#include <map_fragment>", frag + " diffuseColor.a = tc.a * (1.0 + lod * 0.32);");
    };
    dep.customProgramCacheKey = () => "tree-card-depth-1";
    mat.customProgramCacheKey = () => "tree-card-3";
    return (this._cards = { geo, mat, dep });
  }

  /* ---------------------------------------------------------------
     VAS, CESTA, JEZERO
     --------------------------------------------------------------- */
  _farFromStuff(x, z, minPlot = 14, minPiste = 30, minLift = 18) {
    const d = this.d;
    for (const p of d.plots) if (Math.hypot(x - p.x, z - p.z) < p.r + minPlot) return false;
    for (const p of d.pistes) {
      for (let i = 0; i < p.points.length; i += 2) {
        if (Math.hypot(x - p.points[i].x, z - p.points[i].z) < p.width * 0.5 + minPiste) return false;
      }
    }
    for (const L of d.lifts) {
      const dx = L.top.x - L.bottom.x, dz = L.top.z - L.bottom.z;
      const l2 = dx * dx + dz * dz || 1;
      const t = clamp(((x - L.bottom.x) * dx + (z - L.bottom.z) * dz) / l2, 0, 1);
      if (Math.hypot(x - (L.bottom.x + dx * t), z - (L.bottom.z + dz * t)) < minLift) return false;
    }
    if (d.lake && Math.hypot(x - d.lake.x, z - d.lake.z) < d.lake.r + 20) return false;
    return true;
  }

  /** Morje megle nad Ljubljansko kotlino: jutranja inverzija, ki se do popoldneva razkadi */
  _buildCloudSea(R) {
    const g = new THREE.PlaneGeometry(R * 3.4, R * 3.4, 120, 120); g.rotateX(-Math.PI / 2);
    const u = this.cloudU = { uT: { value: 0 }, uO: { value: 0 }, uLight: { value: new THREE.Color(1, 1, 1) }, uShade: { value: new THREE.Color(0.6, 0.7, 0.85) }, uFog: { value: new THREE.Color() }, uSun: { value: new THREE.Vector3(0, 1, 0) } };
    const mat = new THREE.ShaderMaterial({ uniforms: u, transparent: true, depthWrite: false, fog: false,
      vertexShader: `uniform float uT; varying vec3 vW; varying float vH;
        float h2(vec2 p){ vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
        float n2(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f); return mix(mix(h2(i), h2(i+vec2(1,0)), f.x), mix(h2(i+vec2(0,1)), h2(i+vec2(1,1)), f.x), f.y); }
        #include <common>
        #include <logdepthbuf_pars_vertex>
        void main(){ vec4 w = modelMatrix * vec4(position, 1.0); vH = n2(w.xz / 2300.0 + uT * .004) * .65 + n2(w.xz / 900.0 - uT * .006) * .35; w.y += (vH - .5) * 190.0; vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w;
        #include <logdepthbuf_vertex>
        }`,
      fragmentShader: `uniform float uT, uO; uniform vec3 uLight, uShade, uFog, uSun; varying vec3 vW; varying float vH;
        float h2(vec2 p){ vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
        float n2(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f); return mix(mix(h2(i), h2(i+vec2(1,0)), f.x), mix(h2(i+vec2(0,1)), h2(i+vec2(1,1)), f.x), f.y); }
        float fb(vec2 p){ return n2(p) * .5 + n2(p * 2.07 + 3.1) * .26 + n2(p * 4.3 + 7.7) * .15 + n2(p * 9.1) * .09; }
        #include <common>
        #include <logdepthbuf_pars_fragment>
        void main(){
          #include <logdepthbuf_fragment>
          vec2 p = vW.xz / 1150.0 + uT * vec2(.006, .003); vec2 sd = normalize(uSun.xz + .001) * .16;
          float a = fb(p + fb(p * .6) * .9), b = fb(p + sd + fb((p + sd) * .6) * .9);
          float li = clamp(.62 + (a - b) * 2.6 + (vH - .5) * .5, 0.0, 1.0);
          vec3 c = mix(uShade, uLight, li);
          float d = length(vW - cameraPosition), edge = 1.0 - smoothstep(17000.0, 24000.0, length(vW.xz));
          float al = smoothstep(1.02 - uO, 1.32 - uO, a * .55 + vH * .35 + uO * .32) * edge;
          c = mix(c, uFog, 1.0 - exp(-d * d * 1.9e-9));
          gl_FragColor = vec4(c, clamp(al, 0.0, .97));
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }` });
    const m = this.cloudSea = new THREE.Mesh(g, mat); m.position.set(0, 760, 9000); m.renderOrder = 2; m.name = "cloud-sea"; m.visible = false; this.root.add(m);
  }

  _panorama() { for (const m of this.panHi || []) m.visible = !this._lite; for (const m of this.panLo || []) m.visible = !!this._lite; }

  /** Resnične gore v okolici kot relief */
  _buildPanorama() {
    const d = this.d, map = d.map && d.map.raw;
    if (!map || !map.pan) return;
    const n = map.panN, H = decodeGrid(map.pan, n, map.panQ), R = map.panHalf, cell = (2 * R) / (n - 1);
    const pos = new Float32Array(n * n * 3), col = new Float32Array(n * n * 3), idx = [];
    const noise = makeValueNoise(mulberry32(77), 256);
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
      const k = j * n + i, x = -R + i * cell, z = -R + j * cell, h = H[k];
      const inner = Math.abs(x) < d.half - 1 && Math.abs(z) < d.half - 1;
      pos[k * 3] = x; pos[k * 3 + 1] = inner ? h - 60 : h; pos[k * 3 + 2] = z;
      const gx = (H[j * n + Math.min(i + 1, n - 1)] - H[j * n + Math.max(i - 1, 0)]) / (2 * cell);
      const gz = (H[Math.min(j + 1, n - 1) * n + i] - H[Math.max(j - 1, 0) * n + i]) / (2 * cell);
      const sl = Math.hypot(gx, gz), v = noise(i * 0.9, j * 0.9);
      const forest = (1 - smoothstep(1450 + v * 200, 1750 + v * 200, h)) * smoothstep(0.08, 0.2, sl) * 0.85;
      const rock = smoothstep(0.75, 1.25, sl + (v - 0.5) * 0.3) * smoothstep(1500, 1900, h) * 0.8;
      _c.setRGB(0.93, 0.95, 0.985, THREE.SRGBColorSpace);
      const c2 = new THREE.Color().setRGB(0.36, 0.43, 0.43, THREE.SRGBColorSpace);
      const c3 = new THREE.Color().setRGB(0.52, 0.52, 0.54, THREE.SRGBColorSpace);
      _c.lerp(c2, forest).lerp(c3, rock);
      col[k * 3] = _c.r; col[k * 3 + 1] = _c.g; col[k * 3 + 2] = _c.b;
    }
    for (let j = 0; j < n - 1; j++) for (let i = 0; i < n - 1; i++) {
      const cx = -R + (i + 0.5) * cell, cz = -R + (j + 0.5) * cell;
      if (Math.abs(cx) < d.half - cell && Math.abs(cz) < d.half - cell) continue; // tu je podroben relief
      const a = j * n + i, b = a + 1, c = a + n, e = c + 1;
      idx.push(a, c, b, b, c, e);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    g.setAttribute("color", new THREE.BufferAttribute(col, 3));
    g.setIndex(idx);
    g.computeVertexNormals();
    const pm = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95, metalness: 0 });
    // gozd, skala in sneg na oddaljenih gorah: po višini, strmini in šumu
    const pN = this.panNight = { value: 0 }, city = (la, lo, r) => { const c = d.resort.center; return new THREE.Vector3((lo - c.lon) * 77080, -(la - c.lat) * 111160, r); };
    const cities = [city(46.239, 14.356, 2300), city(46.226, 14.611, 1900), city(46.165, 14.31, 1700), city(46.139, 14.594, 1900), city(46.168, 14.53, 1500), city(46.244, 14.489, 900), city(46.30, 14.42, 700), city(46.213, 14.55, 900)];   // Kranj, Kamnik, Škofja Loka, Domžale, Ljubljana sever, Cerklje, Preddvor, Komenda
    pm.onBeforeCompile = (sh) => {
      sh.uniforms.uPN = pN; sh.uniforms.uCity = { value: cities };
      sh.vertexShader = "varying vec3 vPw; varying vec3 vPn;\n" + sh.vertexShader.replace("#include <begin_vertex>", "#include <begin_vertex>\n vPw = position; vPn = normal;");
      sh.fragmentShader = `float pH; varying vec3 vPw; varying vec3 vPn; uniform float uPN; uniform vec3 uCity[8];
        float ph(vec2 p){ vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
        float pn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f); return mix(mix(ph(i), ph(i+vec2(1,0)), f.x), mix(ph(i+vec2(0,1)), ph(i+vec2(1,1)), f.x), f.y); }
        float pf(vec2 p){ return pn(p) * .5 + pn(p * 2.1 + 7.) * .27 + pn(p * 4.3 + 3.) * .15 + pn(p * 9.1) * .08; }
      ` + sh.fragmentShader.replace("#include <color_fragment>", `
        float n1 = pf(vPw.xz / 420.0), n2 = pf(vPw.xz / 70.0 + 11.0), st = 1.0 - normalize(vPn).y;
        float n3 = pf(vPw.xz / 19.0 + 5.0), pd = length(vViewPosition), n4 = mix(0.5, pn(vPw.xz / 6.5) * .6 + pn(vPw.xz / 3.1 + 4.) * .4, 1.0 - smoothstep(2500.0, 7000.0, pd));
        float fo = (1.0 - smoothstep(1380.0, 1640.0, vPw.y + (n1 - .5) * 420.0)) * smoothstep(.3, .62, n1 * .5 + n2 * .35 + n3 * .2 + st * .5) * (.55 + n3 * .75) * smoothstep(360.0, 520.0, vPw.y + n2 * 90.0);
        float ro = smoothstep(.13, .3, st + (n2 - .5) * .3 + (n3 - .5) * .14) * smoothstep(1350.0, 1750.0, vPw.y);
        float gul = ro > 0.004 ? smoothstep(.42, .62, pf(vec2(vPw.x + vPw.z, vPw.y * .7) / vec2(150.0, 420.0))) : 0.0;
        vec3 pc = mix(vec3(.80, .86, .95), vec3(.90, .93, .97), n1);
        vec3 fC = mix(vec3(.022, .045, .042), vec3(.085, .12, .125), n2 * .55 + n4 * .5); fC = mix(fC, vec3(.62, .69, .78), smoothstep(.56, .80, n4 * .62 + n3 * .28 + (vPw.y - 900.0) * .00026) * .62);      // zasnežene krošnje
        pc = mix(pc, fC, fo * .95);
        pc = mix(pc, vec3(.25, .255, .265) * (.5 + n2 * .5 + n3 * .6), ro * (.62 + .38 * gul));
        // kotlina: krpe polj, gozdički in vasi
        float lo = (1.0 - smoothstep(470.0, 620.0, vPw.y)) * (1.0 - smoothstep(.02, .07, st));
        vec2 fq = mat2(.82, .57, -.57, .82) * vPw.xz / vec2(210.0, 95.0); float fc = ph(floor(fq) + floor(n1 * 5.0));
        if (lo > 0.004) {
        vec3 fd = mix(vec3(.80, .84, .90), mix(vec3(.42, .40, .32), vec3(.34, .40, .28), ph(floor(fq) + 9.0)), step(.52, fc) * .55);
        fd = mix(fd, vec3(.045, .07, .055), smoothstep(.55, .62, n1 * .72 + n2 * .28 + n3 * .06));
        float vil = smoothstep(.68, .8, pf(vPw.xz / 900.0 + 31.0)), hs = step(.62, ph(floor(vPw.xz / 26.0)));
        fd = mix(fd, mix(vec3(.62, .64, .68), vec3(.36, .22, .17), ph(floor(vPw.xz / 26.0) + 3.0)), vil * hs * .85);
        pc = mix(pc, fd, lo); }
        diffuseColor.rgb = pc; pH = n1 * 60.0 * (1.0 - lo) + n2 * 26.0 * (1.0 - lo) + n3 * 5.0 * (fo + ro) + n4 * 2.2 * fo;`).replace("#include <normal_fragment_maps>", `#include <normal_fragment_maps>
        { vec3 sX = dFdx(-vViewPosition), sY = dFdy(-vViewPosition), r1 = cross(sY, normal), r2 = cross(normal, sX); float dt = dot(sX, r1); vec3 gr = sign(dt) * (dFdx(pH) * r1 + dFdy(pH) * r2); normal = normalize(abs(dt) * normal - gr * 0.8); }`).replace("#include <emissivemap_fragment>", `
        if (uPN > 0.01) {
          float den = smoothstep(.70, .82, pf(vPw.xz / 900.0 + 31.0)) * .5;
          for (int i = 0; i < 8; i++) { float q = length(vPw.xz - uCity[i].xy) / uCity[i].z; den += exp(-q * q * 2.2); }
          den *= (1.0 - smoothstep(560.0, 760.0, vPw.y));
          vec3 lit = vec3(0.0);
          for (int k = 0; k < 2; k++) { float s = k == 0 ? 95.0 : 210.0; vec2 c = vPw.xz / s, id = floor(c); float h = ph(id + float(k) * 17.0); vec2 o = vec2(ph(id + 3.0), ph(id + 8.0)) * .5 + .25; float px = fwidth(c.x) + fwidth(c.y);
            lit += mix(vec3(1.0, .62, .28), vec3(1.0, .88, .7), ph(id + 5.0)) * step(1.0 - clamp(den, 0.0, .9), h) * smoothstep(.13 + px * .5, 0.0, length(fract(c) - o)) * (k == 0 ? 5.0 : 7.0) / (1.0 + px * 1.5); }
          totalEmissiveRadiance += (lit + vec3(1.0, .6, .3) * min(den, 1.2) * .1) * uPN;
        }`);
    };
    const m = new THREE.Mesh(g, pm);
    m.name = "panorama"; this.panHi = cullSplit(m, (2 * R) / 8);
    // redkejša mreža za šibkejše naprave: 2 × 2 polji v eno, ob luknji za podrobni relief ostane gosta
    const skip = (i, j) => { const cx = -R + (i + 0.5) * cell, cz = -R + (j + 0.5) * cell; return i >= n - 1 || j >= n - 1 || (Math.abs(cx) < d.half - cell && Math.abs(cz) < d.half - cell); }, near = (i, j) => Math.abs(-R + (i + 1) * cell) < d.half + 5 * cell && Math.abs(-R + (j + 1) * cell) < d.half + 5 * cell, lo = [];
    for (let j = 0; j < n - 1; j += 2) for (let i = 0; i < n - 1; i += 2) {
      if (near(i, j) || skip(i + 1, j + 1)) { for (const [p, q] of [[i, j], [i + 1, j], [i, j + 1], [i + 1, j + 1]]) if (!skip(p, q)) { const a = q * n + p; lo.push(a, a + n, a + 1, a + 1, a + n, a + n + 1); } continue; }
      const a = j * n + i, b = a + 2, c = a + 2 * n, e = c + 2; if (near(i - 2, j) || near(i + 2, j) || near(i, j - 2) || near(i, j + 2)) { const o = a + n + 1, r = [a, a + n, c, c + 1, e, a + n + 2, b, a + 1]; for (let k = 0; k < 8; k++) lo.push(o, r[k], r[(k + 1) % 8]); } else lo.push(a, c, b, b, c, e);
    }
    const g2 = new THREE.BufferGeometry(); g2.attributes = g.attributes; g2.setIndex(lo); const m2 = new THREE.Mesh(g2, pm); m2.name = "panorama"; this.panLo = cullSplit(m2, (2 * R) / 8);
    this.root.add(...this.panHi, ...this.panLo); this._panorama();
    this._buildCloudSea(R);
  }

  /** Resnične stavbe: lega, tloris in smer z zemljevida */
  _buildRealTown() {
    const d = this.d, gy = this.gy, v = d.village;
    const rng = mulberry32(5150);
    const limit = { 12: 260, 18: 500, 26: 1000, 34: 1000 }[this.q.chalets] || 500;
    const HS = d.map.raw.houses, C = d.core, spot0 = HS ? this._buildHouses(d.valley ? HS.concat(d.valley.houses) : HS) : [];
    const list = d.map.buildings
      .filter((b) => !(HS && b.x > C.x0 + 20 && b.x < C.x1 - 20 && b.z > C.z0 + 20 && b.z < C.z1 - 20))
      .filter((b) => (d.core ? !d.plots.some((p) => Math.hypot(b.x - p.x, b.z - p.z) < p.r) && !(plzK(b.x, b.z) < 0.9) : this._farFromStuff(b.x, b.z, 2, 2 + Math.min(b.w, b.l) * 0.5, 5 + Math.min(b.w, b.l) * 0.5)) &&
        !d.lifts.some((L) => Math.hypot(L.bottom.x - b.x, L.bottom.z - b.z) < (d.core ? 13 : 24) || Math.hypot(L.top.x - b.x, L.top.z - b.z) < (d.core ? 13 : 24)))
      .sort((a, b) => Math.hypot(a.x - v.x, a.z - v.z) - Math.hypot(b.x - v.x, b.z - v.z))
      .slice(0, limit);
    const base = [[11, 9], [9, 8], [24, 15]];
    const spots = [[], [], []], all = spot0;
    for (const b of list) {
      const big = b.w * b.l > 330;
      const variant = big ? 2 : rng() < 0.6 ? 1 : 0;
      // najnižji vogal, da stavba ne lebdi
      const ca = Math.cos(b.rot), sa = Math.sin(b.rot);
      let y = Infinity;
      for (const [u, w] of [[-1, -1], [1, -1], [-1, 1], [1, 1], [0, 0]]) {
        const ux = u * b.w * 0.45, uz = w * b.l * 0.45;
        y = Math.min(y, gy(b.x + ux * ca + uz * sa, b.z - ux * sa + uz * ca));
      }
      const sx = b.w / base[variant][0], sz = b.l / base[variant][1];
      const sy = b.h > 2.5 ? clamp((b.h + 0.6) / (big ? 12.8 : variant ? 9.6 : 11), 0.45, 1.7) : big ? clamp(0.75 + (b.w * b.l) / 2600, 0.8, 1.35) : clamp(Math.sqrt(sx * sz), 0.75, 1.15) * (0.92 + rng() * 0.16);
      const flip = rng() < 0.5 ? Math.PI : 0;
      const s = { x: b.x, z: b.z, y, rot: b.rot + flip, sx, sy, sz, scale: Math.max(b.w, b.l) / 14, smoke: null };
      if (!big && all.length % 9 === 0) s.smoke = { x: b.x, y: y + 12 * sy, z: b.z, acc: rng() };
      all.push(s);
      spots[variant].push(s);
    }
    this.chalets = [];
    for (let variant = 0; variant < 3; variant++) {
      const L = spots[variant];
      if (!L.length) continue;
      const body = new THREE.InstancedMesh(variant === 2 ? hotelGeometry() : chaletGeometry(variant), this.mats.vc, L.length);
      const win = new THREE.InstancedMesh(variant === 2 ? hotelWindowsGeometry() : chaletWindowsGeometry(variant), this.mats.window, L.length);
      L.forEach((s, n) => {
        _m4.compose(_v1.set(s.x, s.y - 0.3, s.z), _q.setFromAxisAngle(_up, s.rot), _sc.set(s.sx, s.sy, s.sz));
        body.setMatrixAt(n, _m4);
        win.setMatrixAt(n, _m4);
      });
      body.castShadow = this.renderer && this.renderer.shadowMap.enabled;
      body.receiveShadow = true;
      body.computeBoundingSphere();
      win.computeBoundingSphere();
      this.root.add(body, win);
      this.chalets.push(body, win);
    }
    this.villageSpots = all;
  }

  _buildVillage() {
    const d = this.d, gy = this.gy, v = d.village;
    if (!v) return;
    if (d.map) { this._buildRealTown(); return; }
    const rng = mulberry32(((d.resort.procedural && d.resort.procedural.seed) || 1) * 7 + 3);
    const spots = [[], []];
    const target = this.q.chalets;
    let tries = 0;
    const all = [];
    while (all.length < target && tries < target * 40) {
      tries++;
      const ang = rng() * Math.PI * 2;
      const r = 70 + Math.pow(rng(), 0.7) * 480;
      const x = v.x + Math.cos(ang) * r, z = v.z + Math.sin(ang) * r;
      if (Math.abs(x) > d.half - 40 || Math.abs(z) > d.half - 40) continue;
      if (!this._farFromStuff(x, z)) continue;
      if (all.some((s) => Math.hypot(s.x - x, s.z - z) < 22)) continue;
      // naklon
      const h0 = gy(x, z);
      let mx = 0;
      for (let a = 0; a < 6; a++) {
        const aa = (a / 6) * Math.PI * 2;
        mx = Math.max(mx, Math.abs(gy(x + Math.cos(aa) * 7, z + Math.sin(aa) * 7) - h0));
      }
      if (mx > 3.2) continue;
      const g = grad(d, x, z, {});
      const face = Math.atan2(v.x - x, v.z - z) * 0.4 + Math.atan2(g.downX || 0, g.downZ || 1) * 0.6;
      const s = { x, z, y: h0, rot: face, variant: rng() < 0.45 ? 1 : 0, scale: 0.85 + rng() * 0.35 };
      all.push(s);
      spots[s.variant].push(s);
    }
    this.chalets = [];
    for (let variant = 0; variant < 2; variant++) {
      const list = spots[variant];
      if (!list.length) continue;
      const body = new THREE.InstancedMesh(chaletGeometry(variant), this.mats.vc, list.length);
      const win = new THREE.InstancedMesh(chaletWindowsGeometry(variant), this.mats.window, list.length);
      list.forEach((s, n) => {
        _m4.compose(_v1.set(s.x, s.y - 0.6, s.z), _q.setFromAxisAngle(_up, s.rot), _sc.set(s.scale, s.scale, s.scale));
        body.setMatrixAt(n, _m4);
        win.setMatrixAt(n, _m4);
        // dim iz dimnika
        const cw = (variant ? 9 : 11) * 0.28 * s.scale;
        _v1.set(cw, (variant ? 5.5 : 6.5) + 5, -(variant ? 8 : 9) * 0.15).applyAxisAngle(_up, s.rot);
        s.smoke = { x: s.x + _v1.x, y: s.y + _v1.y * s.scale, z: s.z + _v1.z, acc: rng() };
      });
      body.castShadow = this.renderer && this.renderer.shadowMap.enabled;
      body.receiveShadow = true;
      body.computeBoundingSphere();
      win.computeBoundingSphere();
      this.root.add(body, win);
      this.chalets.push(body, win);
    }
    this.villageSpots = all;

    // cerkev z zvonikom (središče vasi)
    let cx = v.x, cz = v.z;
    for (let k = 0; k < 40; k++) {
      if (this._farFromStuff(cx, cz, 18, 35, 22)) break;
      const a = k * 2.4, r = 30 + k * 8;
      cx = v.x + Math.cos(a) * r;
      cz = v.z + Math.sin(a) * r;
    }
    const p = [];
    p.push(P(Box(9, 9, 16), 0xf1ece2, 0, 3.5, 0));
    gableRoof(p, 9.2, 16, 8, 0.65, 0x3d2f28);
    p.push(P(Box(4.2, 18, 4.2), 0xf1ece2, 0, 8, -9));
    p.push(P(Cone(3.4, 8, 8), 0x2f4a3f, 0, 21, -9, 0, Math.PI / 8, 0));
    p.push(P(Sph(0.5, 6, 4), 0xe8c878, 0, 25.4, -9));
    const church = new THREE.Mesh(mergeGeos(p), this.mats.vc);
    church.position.set(cx, gy(cx, cz) - 0.8, cz);
    church.rotation.y = rng() * Math.PI;
    church.castShadow = true;
    church.receiveShadow = true;
    const cw = [];
    for (const z of [-4, 0, 4]) for (const s of [1, -1]) cw.push(P(Box(0.15, 2.4, 1.2), 0xffffff, s * 4.55, 4.5, z));
    cw.push(P(Box(1.4, 1.4, 0.15), 0xffffff, 0, 14, -6.85));
    const cwin = new THREE.Mesh(mergeGeos(cw), this.mats.window);
    church.add(cwin);
    this.root.add(church);
    this.church = church;
  }

  _buildRoad() {
    const d = this.d, gy = this.gy, v = d.village;
    if (!v) return;
    // pot iz vasi proti robu območja v smeri doline, po nižjem terenu
    let pts = [];
    let x = v.x, z = v.z;
    let dx = d.valleyDir.x, dz = d.valleyDir.z;
    if (Math.abs(dx) + Math.abs(dz) < 0.1) { dx = 0; dz = 1; }
    if (d.map) pts = resamplePath(d.map.roads[0].pts, 20); // glavna cesta Rateče – Kranjska Gora
    for (let s = 0; s < (d.map ? 0 : 800); s++) {
      pts.push({ x, z });
      if (Math.abs(x) > d.half - 5 || Math.abs(z) > d.half - 5) break;
      let best = null, bh = Infinity;
      for (let a = -3; a <= 3; a++) {
        const ang = a * 12 * DEG;
        const ca = Math.cos(ang), sa = Math.sin(ang);
        const nx = dx * ca - dz * sa, nz = dx * sa + dz * ca;
        const h = gy(x + nx * 25, z + nz * 25) + Math.abs(a) * 1.2;
        if (h < bh) { bh = h; best = { nx, nz }; }
      }
      dx = dx * 0.6 + best.nx * 0.4;
      dz = dz * 0.6 + best.nz * 0.4;
      const l = Math.hypot(dx, dz) || 1;
      dx /= l; dz /= l;
      x += dx * 20;
      z += dz * 20;
    }
    if (pts.length < 3) return;
    // glajenje
    let path = pts;
    for (let it = 0; it < 2; it++) {
      const out = [path[0]];
      for (let i = 0; i < path.length - 1; i++) {
        const a = path[i], b = path[i + 1];
        out.push({ x: a.x * 0.75 + b.x * 0.25, z: a.z * 0.75 + b.z * 0.25 });
        out.push({ x: a.x * 0.25 + b.x * 0.75, z: a.z * 0.25 + b.z * 0.75 });
      }
      out.push(path[path.length - 1]);
      path = out;
    }
    const W = 7;
    const verts = [], norms = [], idx = [];
    const heights = path.map((p) => gy(p.x, p.z));
    for (let i = 1; i < heights.length - 1; i++) heights[i] = (heights[i - 1] + heights[i] * 2 + heights[i + 1]) / 4;
    path.forEach((p, i) => {
      const a = path[Math.max(0, i - 1)], b = path[Math.min(path.length - 1, i + 1)];
      let tx = b.x - a.x, tz = b.z - a.z;
      const tl = Math.hypot(tx, tz) || 1;
      tx /= tl; tz /= tl;
      const nx = -tz, nz = tx;
      for (const s of [-1, 1]) {
        const vx = p.x + nx * s * W * 0.5, vz = p.z + nz * s * W * 0.5;
        verts.push(vx, Math.max(heights[i], gy(vx, vz)) + 0.25, vz);
        norms.push(0, 1, 0);
      }
      if (i > 0) {
        const b0 = (i - 1) * 2;
        idx.push(b0, b0 + 1, b0 + 2, b0 + 1, b0 + 3, b0 + 2);
      }
    });
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(verts, 3));
    g.setAttribute("normal", new THREE.Float32BufferAttribute(norms, 3));
    g.setIndex(idx);
    g.computeVertexNormals();
    const road = new THREE.Mesh(g, this.mats.road);
    road.receiveShadow = true;
    road.material.polygonOffset = true;
    road.material.polygonOffsetFactor = -2;
    road.material.polygonOffsetUnits = -4;
    if (d.core) { this._winterRoads([...d.map.roads.filter((r) => r.w > 3).map((r) => ({ pts: r.pts, h: r.w > 4 ? 3.2 : 2.4 })), ...(d.valley ? [{ pts: d.valley.path, h: 3.1 }] : [])]); this._valleyExtras(); road.geometry.dispose(); } else { g.setAttribute("aR", new THREE.Float32BufferAttribute(path.flatMap((p, i) => [-3.5, i * 10, 3.5, 3.5, i * 10, 3.5]), 3)); this.root.add(road); }
    // pot za promet (desni pas v vsaki smeri)
    this.roadPath = path.map((p, i) => ({ x: p.x, z: p.z, y: verts[i * 6 + 1] }));
    if (d.valley) { const V = d.valley.path.slice(6), Y = V.map((p) => gy(p.x, p.z)); for (let k = 0; k < 10; k++) for (let i = 1; i < V.length - 1; i++) Y[i] = (Y[i - 1] + Y[i] * 2 + Y[i + 1]) / 4; this.roadPath = V.map((p, i) => ({ x: p.x, z: p.z, y: Math.max(Y[i], gy(p.x, p.z)) + 0.2 })); }
    this.roadCum = [0];
    for (let i = 1; i < this.roadPath.length; i++) {
      const a = this.roadPath[i - 1], b = this.roadPath[i];
      this.roadCum.push(this.roadCum[i - 1] + Math.hypot(b.x - a.x, b.z - a.z));
    }
    // promet
    const nCars = 10;
    this.traffic = new THREE.InstancedMesh(carLite(), this.mats.vc, nCars);
    this.traffic.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.trafficCars = [];
    const rng = mulberry32(99);
    for (let i = 0; i < nCars; i++) {
      this.traffic.setColorAt(i, _c.set(CARS[i % CARS.length]));
      this.trafficCars.push({ s: rng() * this.roadCum[this.roadCum.length - 1], dir: i % 2 ? 1 : -1, speed: 11 + rng() * 6 });
    }
    this.traffic.instanceColor.needsUpdate = true;
    this.traffic.castShadow = true;
    { const b = new THREE.Box3(); for (const p of this.roadPath || []) b.expandByPoint(p); if (b.isEmpty()) this.traffic.frustumCulled = false; else { this.traffic.boundingSphere = b.getBoundingSphere(new THREE.Sphere()); this.traffic.boundingSphere.radius += 15; } }
    this.root.add(this.traffic);
  }

  _buildLake() {
    const L = this.d.lake;
    if (!L) return;
    const g = new THREE.CircleGeometry(L.r * 1.02, 64);
    g.rotateX(-Math.PI / 2);
    const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ color: 0xc9dceb, roughness: 0.22, metalness: 0.05 }));
    m.position.set(L.x, L.y + 0.3, L.z);
    m.receiveShadow = true;
    this.root.add(m);
  }

  /* ---------------------------------------------------------------
     NOČNA SVETLOBNA KARTA (reflektorji, vas) → emissiveMap terena
     --------------------------------------------------------------- */
  _buildNightMap() {
    this._nightDirty = true;
  }

  _paintNightMap() {
    if (!this.nightCanvas || !this.d) return;
    const ctx = this.nightCanvas.getContext("2d");
    const S = this.nightCanvas.width;
    const d = this.d;
    const toPx = (x, z) => [((x + d.half) / d.sizeM) * S, ((z + d.half) / d.sizeM) * S];
    const mPx = S / d.sizeM;
    ctx.globalCompositeOperation = "source-over";
    ctx.fillStyle = "#000";
    ctx.fillRect(0, 0, S, S);
    ctx.globalCompositeOperation = "lighter";
    const glow = (x, z, rM, a) => {
      const [px, py] = toPx(x, z);
      const r = Math.max(1.5, rM * mPx);
      const g = ctx.createRadialGradient(px, py, 0, px, py, r);
      g.addColorStop(0, `rgba(255,214,160,${a})`);
      g.addColorStop(1, "rgba(255,214,160,0)");
      ctx.fillStyle = g;
      ctx.fillRect(px - r, py - r, r * 2, r * 2);
    };
    // vas
    if (d.village) glow(d.village.x, d.village.z, 420, 0.22);
    for (const s of this.villageSpots || []) glow(s.x, s.z, 40, 0.5);
    // objekti
    for (const b of this.buildings.values()) glow(b.x, b.z, 55 + (b.footprint || 14), 0.55);
    // osvetljene proge
    for (const p of this.pistes.values()) {
      if (!p.lit) continue;
      const pts = p.points;
      for (let i = 0; i < pts.length; i += 3) glow(pts[i].x, pts[i].z, p.width * 1.1, 0.75);
    }
    for (const lot of this.parkingLots) glow(lot.x, lot.z, 60, 0.45);
    this.tex.night.needsUpdate = true;
    this._nightDirty = false;
  }

  /* ---------------------------------------------------------------
     PROGE (trak s corduroy/grbinami, količki, reflektorji)
     --------------------------------------------------------------- */
  _pisteMaterial() {
    const mat = new THREE.MeshStandardMaterial({
      map: this.tex.corduroy.map,
      normalMap: this.tex.corduroy.normal,
      normalScale: new THREE.Vector2(0.9, 0.9),
      roughness: 0.78,
      metalness: 0,
      transparent: true,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -3,
      polygonOffsetUnits: -6,
      emissive: new THREE.Color(0xffd9a0),
      emissiveIntensity: 0
    });
    const U = {
      mogulMap: { value: this.tex.moguls.map },
      mogulNormal: { value: this.tex.moguls.normal },
      uMogulScale: { value: 0.45 }
    };
    mat.onBeforeCompile = (shader) => {
      Object.assign(shader.uniforms, U, { uCut: SKI_FX.rect });
      shader.vertexShader = "attribute float aGroom;\nattribute float aSide;\nvarying float vGroom;\nvarying float vSide;\nvarying vec3 vCutPos;\n" +
        shader.vertexShader.replace("#include <begin_vertex>", "#include <begin_vertex>\n  vGroom = aGroom;\n  vSide = aSide;\n  vCutPos = (modelMatrix * vec4(position, 1.0)).xyz;");
      const nfm = THREE.ShaderChunk.normal_fragment_maps.split("texture2D( normalMap, vNormalMapUv )").join(
        "mix( texture2D( mogulNormal, vNormalMapUv * uMogulScale ), texture2D( normalMap, vNormalMapUv ), vGroom )"
      );
      shader.fragmentShader = "uniform vec4 uCut;\nvarying vec3 vCutPos;\nuniform sampler2D mogulMap;\nuniform sampler2D mogulNormal;\nuniform float uMogulScale;\nvarying float vGroom;\nvarying float vSide;\n" +
        shader.fragmentShader
          .replace("#include <clipping_planes_fragment>", "#include <clipping_planes_fragment>\n" + SKI_CUT("vCutPos"))
          .replace(
            "#include <map_fragment>",
            `#ifdef USE_MAP
              vec4 cordC = texture2D( map, vMapUv );
              vec4 mogC = texture2D( mogulMap, vMapUv * uMogulScale );
              diffuseColor *= mix( mogC, cordC, vGroom );
            #endif
            diffuseColor.a *= smoothstep( 0.0, 0.08, vSide ) * smoothstep( 1.0, 0.92, vSide );`
          )
          .replace("#include <normal_fragment_maps>", nfm);
    };
    mat.customProgramCacheKey = () => "piste-groom-v2";
    return mat;
  }

  /**
   * Doda progo v 3D. opts: { quality: 0..1 (utrjenost), lit: bool }
   */
  addPiste(piste, opts = {}) {
    if (!this.d) return null;
    if (this.pistes.has(piste.id)) this.removePiste(piste.id);
    const gy = this.gy;
    const pts = piste.points.map((p) => ({ x: p.x, z: p.z, y: gy(p.x, p.z) }));
    if (pts.length < 2) return null;
    const W = piste.width || 35;
    const across = 7;
    const n = pts.length;
    const pos = new Float32Array(n * across * 3);
    const uv = new Float32Array(n * across * 2);
    const side = new Float32Array(n * across);
    const groom = new Float32Array(n * across);
    const noise = new Float32Array(n * across);
    const idx = [];
    const cum = new Float32Array(n);
    const rng = mulberry32(String(piste.id).split("").reduce((a, c) => a + c.charCodeAt(0), 7));
    const nz = makeSimplex(rng);
    for (let i = 0; i < n; i++) {
      if (i > 0) cum[i] = cum[i - 1] + Math.hypot(pts[i].x - pts[i - 1].x, pts[i].z - pts[i - 1].z);
      const a = pts[Math.max(0, i - 1)], b = pts[Math.min(n - 1, i + 1)];
      let tx = b.x - a.x, tz = b.z - a.z;
      const tl = Math.hypot(tx, tz) || 1;
      tx /= tl; tz /= tl;
      const nx = -tz, nzv = tx;
      for (let k = 0; k < across; k++) {
        const s = k / (across - 1);
        const off = (s - 0.5) * W;
        const x = pts[i].x + nx * off, z = pts[i].z + nzv * off;
        const o = i * across + k;
        pos[o * 3] = x;
        pos[o * 3 + 1] = gy(x, z) + 0.35;
        pos[o * 3 + 2] = z;
        uv[o * 2] = (off + W * 0.5) / 9;
        uv[o * 2 + 1] = cum[i] / 18;
        side[o] = s;
        noise[o] = nz(x * 0.012, z * 0.012) * 0.5 + 0.5;
      }
      if (i > 0) {
        for (let k = 0; k < across - 1; k++) {
          const a0 = (i - 1) * across + k, a1 = a0 + 1, b0 = i * across + k, b1 = b0 + 1;
          idx.push(a0, b0, a1, a1, b0, b1);
        }
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    g.setAttribute("uv", new THREE.BufferAttribute(uv, 2));
    g.setAttribute("aSide", new THREE.BufferAttribute(side, 1));
    const groomAttr = new THREE.BufferAttribute(groom, 1).setUsage(THREE.DynamicDrawUsage);
    g.setAttribute("aGroom", groomAttr);
    g.setIndex(idx);
    g.computeVertexNormals();
    g.computeBoundingSphere();
    const mat = this._pisteMaterial();
    const mesh = new THREE.Mesh(g, mat);
    mesh.receiveShadow = true;
    mesh.renderOrder = 2;
    mesh.userData.pick = { type: "piste", id: piste.id };
    this.root.add(mesh);

    // robni količki
    const diff = DIFFICULTIES[piste.diff] || DIFFICULTIES.blue;
    const poleCol = piste.diff === "black" ? 0x111111 : diff.color;
    const spacing = 30;
    const polePos = [];
    let next = 0;
    for (let i = 0; i < n; i++) {
      if (cum[i] < next) continue;
      next = cum[i] + spacing;
      const a = pts[Math.max(0, i - 1)], b = pts[Math.min(n - 1, i + 1)];
      let tx = b.x - a.x, tz = b.z - a.z;
      const tl = Math.hypot(tx, tz) || 1;
      tx /= tl; tz /= tl;
      for (const s of [1, -1]) {
        const x = pts[i].x - tz * s * (W * 0.5 + 1.5), z = pts[i].z + tx * s * (W * 0.5 + 1.5);
        if ((this.d.tails || []).some((q) => Math.hypot(q.x - x, q.z - z) < 17)) continue;      // palice drugih prog ne stojijo sredi tekmovalne proge
        polePos.push({ x, z, y: gy(x, z) });
      }
    }
    let poles = null;
    if (polePos.length) {
      const pg = mergeGeos([
        P(Cyl(0.05, 0.05, 1.6, 6), 0xffffff, 0, 0.8, 0),
        P(Cyl(0.06, 0.06, 0.45, 6), 0xff7a1a, 0, 1.75, 0)
      ]);
      poles = new THREE.InstancedMesh(pg, this.mats.vc, polePos.length);
      polePos.forEach((p, i) => {
        _m4.compose(_v1.set(p.x, p.y, p.z), _q.identity(), _sc.set(1, 1, 1));
        poles.setMatrixAt(i, _m4);
        poles.setColorAt(i, _c.set(poleCol));
      });
      poles.instanceColor.needsUpdate = true;
      poles.computeBoundingSphere();
      this.root.add(poles);
    }

    const rec = {
      id: piste.id,
      data: piste,
      diff: piste.diff,
      points: pts,
      cum,
      length: cum[n - 1],
      width: W,
      across,
      mesh,
      mat,
      groomAttr,
      noise,
      poles,
      poleN: polePos.length,
      lights: null,
      lit: false,
      quality: 1,
      grooming: false
    };
    rec.gear = this.d.core ? this._pisteGear(piste, pts, cum, W) : null;
    this.pistes.set(piste.id, rec);
    this.setPisteCondition(piste.id, opts.quality === undefined ? 1 : opts.quality);
    if (opts.lit) this.setPisteLights(piste.id, true);
    this._rebuildCrowd();
    this._nightDirty = true;
    return rec;
  }

  removePiste(id) {
    const p = this.pistes.get(id);
    if (!p) return;
    this.root.remove(p.mesh);
    p.mesh.geometry.dispose();
    p.mat.dispose();
    if (p.poles) { this.root.remove(p.poles); p.poles.geometry.dispose(); }
    if (p.gear) { this.root.remove(p.gear.group); p.gear.group.traverse((o) => { if (o.geometry) o.geometry.dispose(); if (o.material && o.material.map && o.material.map !== NET_TEX) o.material.map.dispose(); }); }
    if (p.arch) for (const m of p.arch) { this.root.remove(m); m.geometry.dispose(); }
    this.dropGuns(p); if (p.cannons) { this.root.remove(p.cannons.m); p.cannons.m.geometry.dispose(); }
    this._removePisteLights(p);
    this.pistes.delete(id);
    for (const g of this.groomers) if (g.piste === p) g.piste = null;
    this._rebuildCrowd();
    this._nightDirty = true;
  }

  /** Stanje snega na progi: 1 = sveže utrjeno (corduroy), 0 = grbine */
  setPisteCondition(id, quality) {
    const p = this.pistes.get(id);
    if (!p) return;
    p.quality = clamp(quality, 0, 1);
    if (p.grooming) return;
    const arr = p.groomAttr.array;
    for (let o = 0; o < arr.length; o++) {
      arr[o] = clamp(p.quality * 1.5 - p.noise[o] * 0.7 + 0.2, 0, 1);
    }
    p.groomAttr.needsUpdate = true;
  }

  _setGroomUpTo(p, fromIdx, toIdx) {
    const arr = p.groomAttr.array;
    const a = Math.max(0, Math.min(fromIdx, toIdx)), b = Math.min(p.points.length - 1, Math.max(fromIdx, toIdx));
    for (let i = a; i <= b; i++) for (let k = 0; k < p.across; k++) arr[i * p.across + k] = 1;
    p.groomAttr.needsUpdate = true;
  }

  /** Reflektorji ob progi (nočna smuka) */
  setPisteLights(id, on) {
    const p = this.pistes.get(id);
    if (!p) return;
    if (on && !p.lights) {
      const gy = this.gy;
      const spots = [];
      let next = 20, side = 1;
      for (let i = 0; i < p.points.length; i++) {
        if (p.cum[i] < next) continue;
        next = p.cum[i] + 60;
        const a = p.points[Math.max(0, i - 1)], b = p.points[Math.min(p.points.length - 1, i + 1)];
        let tx = b.x - a.x, tz = b.z - a.z;
        const tl = Math.hypot(tx, tz) || 1;
        tx /= tl; tz /= tl;
        const off = p.width * 0.5 + 3;
        const x = p.points[i].x - tz * side * off, z = p.points[i].z + tx * side * off;
        // smer od droga proti sredini proge
        spots.push({ x, z, y: gy(x, z), cx: tz * side, cz: -tx * side });
        side = -side;
      }
      const n = spots.length;
      if (!n) return;
      const poleG = mergeGeos([P(Cyl(0.16, 0.24, 14, 6), 0x6f7782, 0, 7, 0), P(Box(1.6, 0.25, 0.25), 0x6f7782, 0, 13.6, 0.4)]);
      const headG = mergeGeos([P(Box(1.3, 0.55, 0.45), 0xffffff, 0, 13.3, 0.85, -0.5, 0, 0)]);
      const coneG = new THREE.ConeGeometry(9, 15, 16, 1, true);
      coneG.translate(0, -7.5, 0);
      const poles = new THREE.InstancedMesh(poleG, this.mats.vc, n);
      const heads = new THREE.InstancedMesh(headG, this.mats.lamp, n);
      const cones = new THREE.InstancedMesh(coneG, this.mats.cone, n);
      spots.forEach((s, i) => {
        // lokalni +z (glava reflektorja) kaže proti sredini proge
        const yawToCenter = Math.atan2(s.cx, s.cz);
        _q.setFromAxisAngle(_up, yawToCenter);
        _m4.compose(_v1.set(s.x, s.y, s.z), _q, _sc.set(1, 1, 1));
        poles.setMatrixAt(i, _m4);
        heads.setMatrixAt(i, _m4);
        _v2.set(0, 13, 1.2).applyQuaternion(_q);
        _q2.setFromEuler(_e.set(0.45, yawToCenter, 0, "YXZ"));
        _m4.compose(_v1.set(s.x + _v2.x, s.y + _v2.y, s.z + _v2.z), _q2, _sc.set(1, 1, 1));
        cones.setMatrixAt(i, _m4);
      });
      for (const m of [poles, heads, cones]) { m.computeBoundingSphere(); this.root.add(m); }
      poles.castShadow = true;
      p.lights = { poles, heads, cones, count: n };
    }
    if (!on && p.lights) this._removePisteLights(p);
    p.lit = !!on;
    this._nightDirty = true;
  }

  _removePisteLights(p) {
    if (!p.lights) return;
    for (const m of [p.lights.poles, p.lights.heads, p.lights.cones]) {
      this.root.remove(m);
      m.geometry.dispose();
    }
    p.lights = null;
    p.lit = false;
  }

  setNightSkiing(on) {
    this.nightSkiing = !!on;
  }

  /* ---------------------------------------------------------------
     ŽIČNICE
     --------------------------------------------------------------- */
  addLift(lift, opts = {}) {
    if (!this.d) return null;
    if (this.lifts.has(lift.id)) this.removeLift(lift.id);
    const d = this.d, gy = this.gy;
    const T = LIFT_TYPES[lift.type], skin = d.core ? skinOf(lift.name, lift.type) : null;
    const V = { ...LIFT_VIS[lift.type], ...(SKIN_VIS[skin] || {}) };
    const vis = T.visual;
    const group = new THREE.Group();
    group.userData.pick = { type: "lift", id: lift.id };

    const plan = planLiftLine(d, lift.bottom, lift.top, lift.type, { ignoreLimits: true });
    const A = { x: plan.bottom.x, y: gy(plan.bottom.x, plan.bottom.z), z: plan.bottom.z };
    const B = { x: plan.top.x, y: gy(plan.top.x, plan.top.z), z: plan.top.z };
    let dx = B.x - A.x, dz = B.z - A.z;
    const len = Math.hypot(dx, dz) || 1;
    dx /= len; dz /= len;
    const rx = -dz, rz = dx; // desno (gledano navzgor)
    const yaw = Math.atan2(dx, dz);
    const gauge = V.gauge;
    const stationH = (vis.stationSize ? vis.stationSize[1] : 5) * 0.8;

    // nosilci vrvi: postaje + stebri (višine iz načrta, tla iz mreže)
    const sup = [{ x: A.x, z: A.z, top: A.y + stationH }];
    for (const tw of plan.towers) sup.push({ x: tw.x, z: tw.z, top: gy(tw.x, tw.z) + tw.h, ground: gy(tw.x, tw.z), h: tw.h });
    sup.push({ x: B.x, z: B.z, top: B.y + stationH });

    // --- postaji ---
    const st1 = this._buildStation(lift.type, false, skin, V);
    st1.group.position.set(A.x, A.y, A.z);
    st1.group.rotation.y = yaw;
    const st2 = this._buildStation(lift.type, true, skin, V);
    st2.group.position.set(B.x, B.y, B.z);
    st2.group.rotation.y = yaw;
    st1.wheel.position.y = stationH;
    st2.wheel.position.y = stationH;
    group.add(st1.group, st2.group);
    if (skin === "zvoh") { const m = new THREE.Mesh(zvohSummit(this, B, dx, dz), this.mats.vc); m.castShadow = true; group.add(m); }

    // --- stebri ---
    const towers = plan.towers;
    let bCols = null, bArms = null, armsHi = null;
    if (towers.length) {
      const colG = mergeGeos([PM(8, P(Cyl(0.32 * (V.tr || 1), 0.55 * (V.tr || 1), 1, 20), V.towerColor, 0, 0.5, 0))]), footG = mergeGeos([PM(12, P(Box(2.1 * (V.tr || 1), 1.6, 2.1 * (V.tr || 1)), 0xc4c1b8, 0, -0.55, 0)), PM(8, P(Cyl(0.78 * (V.tr || 1), 0.78 * (V.tr || 1), 0.08, 12), V.towerColor, 0, 0.3, 0))]);
      const armG = mergeGeos([
        P(Box(gauge + 1.6, 0.45, 0.5), V.towerColor, 0, 0, 0),
        P(Box(0.5, 0.35, 2.2), 0x3a3f47, gauge / 2, -0.4, 0),
        P(Box(0.5, 0.35, 2.2), 0x3a3f47, -gauge / 2, -0.4, 0),
        P(Box(0.25, 1.2, 0.25), V.towerColor, 0, 0.5, 0),
        P(Box(gauge * 0.7, 0.12, 0.12), 0x3a3f47, 0, 1.1, 0)
      ]);
      const cols = new THREE.InstancedMesh(colG, this.mats.vcMetal, towers.length);
      const arms = new THREE.InstancedMesh(armG, this.mats.vcMetal, towers.length);
      _q.setFromAxisAngle(_up, yaw);
      towers.forEach((tw, i) => {
        const g0 = gy(tw.x, tw.z);
        _m4.compose(_v1.set(tw.x, g0 - 1.5, tw.z), _q, _sc.set(1, tw.h + 1.5, 1));
        cols.setMatrixAt(i, _m4);
        _m4.compose(_v1.set(tw.x, g0 + tw.h, tw.z), _q, _sc.set(1, 1, 1));
        arms.setMatrixAt(i, _m4);
      });
      const feet = new THREE.InstancedMesh(footG, this.mats.vc, towers.length); towers.forEach((tw, i) => { _m4.compose(_v1.set(tw.x, gy(tw.x, tw.z), tw.z), _q, _sc.set(1, 1, 1)); feet.setMatrixAt(i, _m4); }); feet.computeBoundingSphere(); feet.receiveShadow = true; group.add(feet);
      cols.castShadow = arms.castShadow = true;
      cols.computeBoundingSphere();
      arms.computeBoundingSphere();
      group.add(cols, arms);
      bCols = cols; bArms = arms;
      armsHi = new THREE.InstancedMesh(towerHead(gauge, V.towerColor), this.mats.vc, Math.min(6, towers.length)); armsHi.count = 0; armsHi.visible = false; armsHi.frustumCulled = false; armsHi.castShadow = true; group.add(armsHi);
      if (V.padColor) {                                                       // blazine ob vznožju stebrov
        const pads = new THREE.InstancedMesh(mergeGeos([PM(13, P(Cyl(0.85, 0.9, 2.4, 16), V.padColor, 0, 0.9, 0))]), this.mats.vc, towers.length);
        towers.forEach((tw, i) => { _m4.compose(_v1.set(tw.x, gy(tw.x, tw.z), tw.z), _q, _sc.set(1, 1, 1)); pads.setMatrixAt(i, _m4); });
        pads.computeBoundingSphere(); group.add(pads);
      }
    }

    // --- zanka vrvi: navzgor (desno) → okoli zgornjega kolesa → navzdol (levo) → okoli spodnjega ---
    const loop = [];
    const pushSpan = (p, q, side) => {
      const segs = Math.max(2, Math.ceil(Math.hypot(q.x - p.x, q.z - p.z) / 6));
      const spanLen = Math.hypot(q.x - p.x, q.z - p.z);
      for (let s = 0; s < segs; s++) {
        const t = s / segs;
        const sag = Math.sin(t * Math.PI) * spanLen * 0.018;
        loop.push({
          x: lerp(p.x, q.x, t) + rx * side * gauge * 0.5,
          y: lerp(p.top, q.top, t) - sag,
          z: lerp(p.z, q.z, t) + rz * side * gauge * 0.5
        });
      }
    };
    for (let k = 0; k < sup.length - 1; k++) pushSpan(sup[k], sup[k + 1], 1);
    const arc = (c, yTop, start) => {
      const steps = 10;
      for (let s = 0; s <= steps; s++) {
        const th = (s / steps) * Math.PI;
        const cx = Math.cos(th), sx = Math.sin(th);
        // start=+1: od desne strani skozi +dir na levo; start=-1: od leve skozi −dir na desno
        const ox = start > 0 ? rx * cx + dx * sx : -rx * cx - dx * sx;
        const oz = start > 0 ? rz * cx + dz * sx : -rz * cx - dz * sx;
        loop.push({ x: c.x + ox * gauge * 0.5, y: yTop, z: c.z + oz * gauge * 0.5 });
      }
    };
    arc(B, B.y + stationH, 1);
    for (let k = sup.length - 1; k > 0; k--) pushSpan(sup[k], sup[k - 1], -1);
    arc(A, A.y + stationH, -1);
    // enakomerno prevzorči na 1 m
    const cumL = [0];
    for (let i = 1; i < loop.length; i++) cumL.push(cumL[i - 1] + Math.hypot(loop[i].x - loop[i - 1].x, loop[i].y - loop[i - 1].y, loop[i].z - loop[i - 1].z));
    const closeLen = Math.hypot(loop[0].x - loop[loop.length - 1].x, loop[0].y - loop[loop.length - 1].y, loop[0].z - loop[loop.length - 1].z);
    const total = cumL[cumL.length - 1] + closeLen;
    const nS = Math.max(8, Math.ceil(total));
    const LP = new Float32Array(nS * 3);
    const LT = new Float32Array(nS * 2);
    let seg = 0;
    for (let s = 0; s < nS; s++) {
      const dist = (s / nS) * total;
      while (seg < loop.length - 1 && cumL[seg + 1] < dist) seg++;
      const a = loop[seg], b = seg < loop.length - 1 ? loop[seg + 1] : loop[0];
      const segLen = (seg < loop.length - 1 ? cumL[seg + 1] : total) - cumL[seg] || 1;
      const t = clamp((dist - cumL[seg]) / segLen, 0, 1);
      LP[s * 3] = lerp(a.x, b.x, t);
      LP[s * 3 + 1] = lerp(a.y, b.y, t);
      LP[s * 3 + 2] = lerp(a.z, b.z, t);
      const hx = b.x - a.x, hz = b.z - a.z, hl = Math.hypot(hx, hz) || 1;
      LT[s * 2] = hx / hl;
      LT[s * 2 + 1] = hz / hl;
    }
    // dolžina navzgornjega dela (za potnike)
    let upLen = 0;
    for (let k = 0; k < sup.length - 1; k++) upLen += Math.hypot(sup[k + 1].x - sup[k].x, sup[k + 1].top - sup[k].top, sup[k + 1].z - sup[k].z);

    // jeklenica
    const cablePts = [];
    for (let s = 0; s < nS; s += 3) cablePts.push(new THREE.Vector3(LP[s * 3], LP[s * 3 + 1] + 0.05, LP[s * 3 + 2]));
    const cableGeo = new THREE.BufferGeometry().setFromPoints(cablePts);
    const cable = new THREE.LineLoop(cableGeo, this.mats.cable);
    cable.frustumCulled = false;
    group.add(cable);

    // --- vozila ---
    const interval = (T.seats * 3600) / T.capacityPerHour;
    let spacing = T.speed * interval;
    let count = Math.max(2, Math.floor(total / spacing));
    if (count > this.q.carriersMax) { count = this.q.carriersMax; spacing = total / count; }
    else spacing = total / count;
    const carrier = this._carrierMeshes(lift.type, count, V);
    const span = new THREE.Box3().setFromPoints(cablePts).getBoundingSphere(new THREE.Sphere()); span.radius += 25;      // vsa vozila so ob jeklenici: žičnica zunaj pogleda ali sence se ne riše
    for (const m of carrier.meshes) { group.add(m); m.boundingSphere = span; m.frustumCulled = true; }
    cable.geometry.boundingSphere = span; cable.frustumCulled = true;
    // potniki
    const seatsPer = vis.carrier === "gondola" ? 0 : T.seats;
    let riders = null;
    const riderSeat = [];
    if (seatsPer > 0) {
      riders = new THREE.InstancedMesh(vis.carrier === "tbar" ? (this.q.trees > 2500 ? skierLite() : skierGeometry()) : riderGeometry(), this.mats.vc, count * seatsPer);
      riders.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      const rr = mulberry32(count * 31 + seatsPer);
      for (let i = 0; i < count * seatsPer; i++) {
        riders.setColorAt(i, _c.set(JACKETS[Math.floor(rr() * JACKETS.length)]));
        riderSeat.push(rr());
      }
      riders.instanceColor.needsUpdate = true;
      riders.boundingSphere = span;
      group.add(riders);
    }

    // vozila zunaj pogleda se ne rišejo (krogla okoli cele trase)
    { const b = new THREE.Box3().setFromPoints(cablePts), sp = b.getBoundingSphere(new THREE.Sphere()); sp.radius += 12; for (const m of [...carrier.meshes, riders]) if (m) { m.boundingSphere = sp; m.computeBoundingSphere = () => {}; m.frustumCulled = true; } }

    // --- vrsta pred spodnjo postajo ---
    const queue = this._buildQueue(A, dx, dz, rx, rz, vis);
    if (this.q.trees > 2500) this._stationYard(lift, A, dx, dz, rx, rz, vis, group);
    group.add(queue.mesh);
    if (queue.posts) group.add(queue.posts);

    this.root.add(group);
    this.pickables.push(group);

    const rec = {
      id: lift.id,
      data: lift,
      type: lift.type,
      group,
      A, B, dir: { x: dx, z: dz }, right: { x: rx, z: rz },
      wheels: [st1.wheel, st2.wheel],
      wheelR: gauge * 0.5,
      LP, LT, total, nS, upLen,
      count, spacing, offset: 0,
      carrier, riders, riderSeat, seatsPer,
      speed: T.speed,
      running: opts.running !== false,
      load: opts.load === undefined ? 0.5 : opts.load,
      queue,
      queueCount: 0,
      hang: V.hang,
      gaugeHalf: gauge / 2,
      isTbar: vis.carrier === "tbar",
      stations: [st1, st2],
      cols: bCols, arms: bArms, armsHi, yaw, cable, towersPos: towers.map((q) => ({ x: q.x, z: q.z, g: gy(q.x, q.z), h: q.h }))
    };
    this.lifts.set(lift.id, rec);
    this._updateLift(rec, 0);
    return rec;
  }

  removeLift(id) {
    const L = this.lifts.get(id);
    if (!L) return;
    this.root.remove(L.group);
    L.group.traverse((o) => { if (o.geometry) o.geometry.dispose(); });
    this.pickables = this.pickables.filter((p) => p !== L.group);
    this.lifts.delete(id);
  }

  /** Stanje žičnice iz simulacije: { running, load (0..1), queue (število) } */
  setLiftState(id, st) {
    const L = this.lifts.get(id);
    if (!L) return;
    if (st.running !== undefined) L.running = !!st.running;
    if (st.load !== undefined) L.load = clamp(st.load, 0, 1);
    if (st.queue !== undefined) this.setQueue(id, st.queue);
  }

  setQueue(id, n) {
    const L = this.lifts.get(id);
    if (!L) return;
    L.queueCount = Math.max(0, Math.round(n));
    const q = L.queue;
    const vis = Math.min(q.slots.length, L.queueCount);
    q.visible = vis; q.mesh.count = vis; q.mesh.visible = vis > 0;
    for (let i = 0; i < q.slots.length; i++) {
      if (i < vis) {
        const s = q.slots[i];
        _m4.compose(_v1.set(s.x, s.y, s.z), _q.setFromAxisAngle(_up, s.yaw), _sc.set(1, 1, 1));
        q.mesh.setMatrixAt(i, _m4);
      } else q.mesh.setMatrixAt(i, _zero);
    }
    q.mesh.instanceMatrix.needsUpdate = true;
  }

  /** Lakirana pločevina in steklo: v njih se zrcali nebo */
  _shiny(kind) {
    const M = this._shinyM = this._shinyM || {}; if (M[kind]) return M[kind];
    const dome = kind === "dome", m = (M[kind] = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: dome ? 0.18 : 0.34, metalness: dome ? 0 : 0.25 })), sun = this.terrainUniforms ? this.terrainUniforms.uSunCol : { value: new THREE.Color(1, 1, 1) };
    m.onBeforeCompile = (sh) => { sh.uniforms.uSkyL = sun; sh.fragmentShader = "uniform vec3 uSkyL;\n" + sh.fragmentShader.replace("#include <opaque_fragment>", `{ vec3 Vn = normalize(vViewPosition), Rw = inverseTransformDirection(reflect(-Vn, normal), viewMatrix); float fr = ${dome ? "0.1 + 0.75" : "0.03 + 0.45"} * pow(1.0 - max(dot(Vn, normal), 0.0), ${dome ? "3.0" : "2.6"}); vec3 sk = mix(vec3(0.62, 0.68, 0.76), vec3(0.86, 0.9, 0.96), smoothstep(-0.25, 0.02, Rw.y)); sk = mix(sk, vec3(0.22, 0.42, 0.8), smoothstep(0.02, 0.6, Rw.y)); outgoingLight += sk * uSkyL * fr; }\n#include <opaque_fragment>`); };
    m.customProgramCacheKey = () => "shiny-" + kind; return m;
  }

  /** Topel sij nad hišami: od daleč mirna luč, neodvisna od velikosti slikovne pike */
  _buildGlow() {
    const L = [], add = (x, z, k) => { if (!L.some((q) => (q[0] - x) ** 2 + (q[1] - z) ** 2 < 170)) L.push([x, z, k]); };
    for (const s of this.houseObs || []) if (s.r > 2.4) add(s.x, s.z, clamp(s.r / 7, 0.6, 1.5)); for (const s of this.villageSpots || []) add(s.x, s.z, s.scale || 1);
    const p = new Float32Array(L.length * 3), k = new Float32Array(L.length); L.forEach(([x, z, q], i) => { p.set([x, this.gy(x, z) + 3.4, z], i * 3); k[i] = q; });
    const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.BufferAttribute(p, 3)); g.setAttribute("aK", new THREE.BufferAttribute(k, 1));
    this.glow = new THREE.Points(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { uK: { value: 0 }, uH: { value: 800 } },
      vertexShader: "attribute float aK; uniform float uH, uK; varying float vA; void main(){ vec4 m = modelViewMatrix * vec4(position, 1.0); float d = -m.z; m.z += min(14.0, d * 0.3); gl_Position = projectionMatrix * m; float s = projectionMatrix[1][1] * uH * 0.5 * 13.0 * aK / d; gl_PointSize = clamp(s, 6.0, 90.0); vA = uK * smoothstep(160.0, 520.0, d) * min(1.0, s / 6.0) * (1.0 - smoothstep(6000.0, 14000.0, d)); }",
      fragmentShader: "varying float vA; void main(){ float r = length(gl_PointCoord - 0.5) * 2.0, c = exp(-r * r * 5.0) - 0.0067; if (c <= 0.0) discard; gl_FragColor = vec4(vec3(1.0, 0.64, 0.30) * c * vA * 0.42, 1.0); }" }));
    this.glow.frustumCulled = false; this.glow.renderOrder = 5; this.glow.visible = false; this.root.add(this.glow);
  }

  /** Vnaprej prevede senčilnike, da prvi pogled ne zastane */
  async precompile() {
    const r = this.renderer; if (!r || !r.compileAsync) return;
    const rt = r.getRenderTarget(); if (this.composer) r.setRenderTarget(this.composer.renderTarget1);
    try { const j = r.compileAsync(this.scene, this.camera); r.setRenderTarget(rt); await Promise.race([j, new Promise((q) => setTimeout(q, 6000))]); } catch (e) { r.setRenderTarget(rt); }
  }

  _buildStation(type, isTop, skin, V = LIFT_VIS[type]) {
    const T = LIFT_TYPES[type];
    const vis = T.visual;
    const [w, h, dp] = vis.stationSize || [8, 5, 6];
    const group = new THREE.Group();
    const parts = [], windows = [], glass = [], lamp = [];
    const isG = vis.carrier === "gondola";
    const own = { chair1: oldStation, chair2: oldStation, chair4d: modernStation, chair6h: modernStation, chair8h: modernStation, gondola: modernStation }[type];
    if (skin) {
      const o = realStation(skin, isTop, V, vis);
      parts.push(...o.parts); windows.push(...o.win); glass.push(...o.glass);
      if (o.hull.length) for (const [k, L] of [["hull", o.hull], ["dome", o.dome]]) { const m = new THREE.Mesh(mergeGeos(L), this._shiny(k)); m.castShadow = m.receiveShadow = true; group.add(m); }
      for (const [tx, x, y, z, ry, sw, sh, bg, fg] of o.signs) { const m = new THREE.Mesh(new THREE.PlaneGeometry(sw, sh), new THREE.MeshStandardMaterial({ map: signTex(tx, bg, fg, 512, Math.max(48, Math.round((512 * sh) / sw)), 100), roughness: 0.5, transparent: !bg, depthWrite: !!bg })); m.position.set(x, y, z); m.rotation.y = ry; group.add(m); }
    } else if (own) {
      const o = own(type, isTop, V, vis);
      parts.push(...o.parts); windows.push(...o.win); glass.push(...o.glass); lamp.push(...o.lamp);
    } else if (vis.carrier === "tbar") {
      parts.push(P(Box(3.2, 2.6, 3), 0x7a4b2c, w * 0.5 + 2, 1.3, 0));
      parts.push(P(Box(3.8, 0.3, 3.6), 0x3b4250, w * 0.5 + 2, 2.75, 0));
      parts.push(P(Box(3.6, 0.15, 3.4), 0xf4f7fb, w * 0.5 + 2, 2.95, 0));
      windows.push(P(Box(1.2, 0.9, 0.1), 0xffffff, w * 0.5 + 2, 1.6, 1.52));
      parts.push(P(Box(0.4, h * 0.8 + 1, 0.4), V.towerColor, 0, (h * 0.8 + 1) / 2, -0.8));
      parts.push(P(Box(0.4, 0.4, 2.6), V.towerColor, 0, h * 0.8 + 0.6, 0.2));
      parts.push(P(Box(w, 0.6, dp), 0x9aa0a8, 0, -0.1, 0));
    } else {
      // temelj + krilo (pokrije naklon)
      parts.push(P(Box(w, 1.2, dp), 0x9aa0a8, 0, 0.6, 0));
      parts.push(P(Box(w * 0.98, 7, dp * 0.98), 0x8a9098, 0, -3.4, 0));
      // stebri in streha
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
        parts.push(P(Box(0.5, h, 0.5), isG ? 0xd5dae1 : 0x5a3a26, sx * (w / 2 - 0.4), 1.2 + h / 2, sz * (dp / 2 - 0.4)));
      }
      const roofY = 1.2 + h + 0.3;
      if (isG) {
        parts.push(P(Box(w + 1.2, 0.6, dp + 1.2), 0x2b3340, 0, roofY, 0));
        parts.push(P(Box(w + 0.9, 0.25, dp + 0.9), 0xf4f7fb, 0, roofY + 0.42, 0));
        parts.push(P(Box(w, h * 0.45, 0.3), 0xd5dae1, 0, 1.2 + h * 0.78, -dp / 2 + 0.2));
        glass.push(P(Box(w * 0.96, h * 0.42, 0.12), 0xffffff, 0, 1.2 + h * 0.35, -dp / 2 + 0.25));
        glass.push(P(Box(0.12, h * 0.55, dp * 0.9), 0xffffff, w / 2 - 0.1, 1.2 + h * 0.5, 0));
        glass.push(P(Box(0.12, h * 0.55, dp * 0.9), 0xffffff, -w / 2 + 0.1, 1.2 + h * 0.5, 0));
      } else {
        const rise = gableRoof(parts, w, dp, roofY - 0.2, 0.42, 0x3b3f47);
        void rise;
      }
      // kabina upravljavca
      const kx = w / 2 + 1.4;
      parts.push(P(Box(2.4, 2.6, 2.4), isG ? 0xd5dae1 : 0x7a4b2c, kx, 2.5, isTop ? -dp * 0.2 : dp * 0.2));
      parts.push(P(Box(2.8, 0.25, 2.8), 0x3b3f47, kx, 3.9, isTop ? -dp * 0.2 : dp * 0.2));
      parts.push(P(Box(2.6, 0.12, 2.6), 0xf4f7fb, kx, 4.06, isTop ? -dp * 0.2 : dp * 0.2));
      windows.push(P(Box(0.12, 1.1, 1.6), 0xffffff, kx - 1.22, 2.8, isTop ? -dp * 0.2 : dp * 0.2));
      windows.push(P(Box(1.6, 1.1, 0.12), 0xffffff, kx, 2.8, (isTop ? -dp * 0.2 : dp * 0.2) + 1.22));
      // vstopna/izstopna rampa
      parts.push(P(Box(w * 0.7, 0.4, 6), 0xe8edf3, 0, 0.3, isTop ? -dp / 2 - 3 : dp / 2 + 3));
    }
    const body = new THREE.Mesh(mergeGeos(parts), this.mats.vc);
    body.castShadow = true;
    body.receiveShadow = true;
    group.add(body);
    if (windows.length) group.add(new THREE.Mesh(mergeGeos(windows), this.mats.window));
    if (glass.length) group.add(new THREE.Mesh(mergeGeos(glass), this.mats.glass));
    if (lamp.length) group.add(new THREE.Mesh(mergeGeos(lamp), this.mats.lamp));
    // pogonsko kolo
    const r = V.gauge * 0.5;
    const wheelParts = [
      P(new THREE.TorusGeometry(r, 0.16, 6, 28), 0x3a3f47, 0, 0, 0, Math.PI / 2, 0, 0),
      P(Cyl(0.35, 0.35, 0.5, 10), 0xe8c878, 0, 0, 0)
    ];
    for (let s = 0; s < 6; s++) {
      const a = (s / 6) * Math.PI;
      wheelParts.push(P(Box(r * 2, 0.12, 0.12), 0x5a616b, 0, 0, 0, 0, a, 0));
    }
    const wheel = new THREE.Mesh(mergeGeos(wheelParts), this.mats.vcMetal);
    wheel.castShadow = true;
    group.add(wheel);
    group.userData.pick = { type: "station" };
    return { group, wheel };
  }

  _carrierMeshes(type, count, V = LIFT_VIS[type]) {
    const T = LIFT_TYPES[type];
    const vis = T.visual;
    const meshes = [];
    let body, extra = null, pole = null, hi = null, hiG = null;
    if (vis.carrier === "gondola") {
      const cabin = vis.cabinColor || 0xc9302c;
      const g = mergeGeos([
        P(Box(0.4, 0.3, 0.5), 0x2a2f36, 0, 0, 0),
        P(Box(0.12, 1.3, 0.12), 0x5b6573, 0, -0.7, 0),
        P(Box(1.75, 0.18, 1.55), 0x2a2f36, 0, -1.45, 0),
        P(Box(1.95, 0.85, 1.75), cabin, 0, -3.15, 0),
        P(Box(1.98, 0.12, 1.78), 0xe8c878, 0, -2.7, 0),
        P(Box(0.1, 1.15, 0.1), cabin, 0.92, -2.12, 0.82),
        P(Box(0.1, 1.15, 0.1), cabin, -0.92, -2.12, 0.82),
        P(Box(0.1, 1.15, 0.1), cabin, 0.92, -2.12, -0.82),
        P(Box(0.1, 1.15, 0.1), cabin, -0.92, -2.12, -0.82)
      ]);
      hiG = gondolaGeo(cabin);
      body = new THREE.InstancedMesh(g, this.mats.vc, count);
      const gg = gondolaGlass();
      extra = new THREE.InstancedMesh(gg, this.mats.glass, count);
    } else if (vis.carrier === "tbar") {
      const tg = mergeGeos([P(Box(1.1, 0.08, 0.08), 0x2a2f36, 0, 0, 0), P(Box(0.08, 0.3, 0.08), 0x2a2f36, 0, 0.15, 0)]);
      body = new THREE.InstancedMesh(tg, this.mats.vc, count);
      const pg = mergeGeos([P(Cyl(0.03, 0.03, 1, 4), 0x5b6573, 0, 0.5, 0), P(Box(0.25, 0.08, 0.3), 0x2a2f36, 0, 1, 0)]);
      pole = new THREE.InstancedMesh(pg, this.mats.vc, count);
    } else {
      const seats = T.seats;
      const w = seats * 0.62 + 0.2;
      const sc = liftDark(V.seatColor);
      const parts = [
        P(Box(0.1, V.hang - 0.1, 0.12), 0x5b6573, 0, -(V.hang - 0.2) / 2, -0.15),
        P(Box(w, 0.12, 0.6), sc, 0, -V.hang - 0.1, 0.1),
        P(Box(w, 0.62, 0.09), sc, 0, -V.hang + 0.2, -0.2)
      ];
      body = new THREE.InstancedMesh(mergeGeos(parts), this.mats.vc, count);
      hiG = chairGeo(seats, V, vis.heated);
      if (vis.bubble && V.bubble !== false) {
        const bg = new THREE.SphereGeometry(1, 16, 6, 0, Math.PI * 2, 0, Math.PI * 0.5);
        bg.scale(w * 0.55, 1.0, 0.85);
        bg.rotateX(-Math.PI * 0.42);
        bg.translate(0, -V.hang + 0.55, 0.05);
        extra = new THREE.InstancedMesh(bg, V.bubble ? glassReal(Object.assign(this.mats.bubble.clone(), { color: new THREE.Color(V.bubble), opacity: 0.62 }), "bub") : this.mats.bubble, count);
      }
    }
    if (hiG) { hi = new THREE.InstancedMesh(hiG, this.mats.vc, Math.min(count, { 2500: 3, 7000: 6, 14000: 10, 24000: 16 }[this.q.trees] || 6)); hi.count = 0; }
    for (const m of [body, extra, pole, hi]) {
      if (!m) continue;
      m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      m.frustumCulled = false;
      m.castShadow = m !== extra;
      meshes.push(m);
    }
    return { body, extra, pole, hi, meshes, type: vis.carrier };
  }

  _buildQueue(A, dx, dz, rx, rz, vis) {
    const gy = this.gy;
    const max = GAME.queue.maxVisibleSkiers || 60;
    const depth = (vis.stationSize ? vis.stationSize[2] : 6) * 0.5;
    const slots = [];
    const perRow = 6;
    const rows = Math.ceil(max / perRow);
    const yaw = Math.atan2(dx, dz);
    for (let r = 0; r < rows; r++) {
      for (let k = 0; k < perRow; k++) {
        if (slots.length >= max) break;
        // serpentina
        const kk = r % 2 === 0 ? k : perRow - 1 - k;
        const back = depth + 5 + r * 2.0;
        const lat = (kk - (perRow - 1) / 2) * 1.25;
        const x = A.x - dx * back + rx * lat + (Math.random() - 0.5) * 0.2;
        const z = A.z - dz * back + rz * lat + (Math.random() - 0.5) * 0.2;
        slots.push({ x, z, y: gy(x, z), yaw: yaw + (Math.random() - 0.5) * 0.4, phase: Math.random() * 6.28 });
      }
    }
    const mesh = new THREE.InstancedMesh(this.q.trees > 2500 ? skierLite() : skierGeometry(), this.mats.vc, max);
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    const rng = mulberry32(Math.floor(A.x * 7 + A.z * 3) >>> 0);
    for (let i = 0; i < max; i++) {
      mesh.setMatrixAt(i, _zero);
      mesh.setColorAt(i, _c.set(JACKETS[Math.floor(rng() * JACKETS.length)]));
    }
    mesh.instanceColor.needsUpdate = true;
    mesh.boundingSphere = new THREE.Box3().setFromPoints(slots.map((q) => new THREE.Vector3(q.x, q.y + 1, q.z))).getBoundingSphere(new THREE.Sphere()); mesh.boundingSphere.radius += 3; mesh.computeBoundingSphere = () => {}; mesh.count = 0; mesh.visible = false;
    mesh.castShadow = true;
    // stebrički z vrvicami
    const postsPos = [];
    for (let r = 0; r <= rows; r++) {
      const back = depth + 4 + r * 2.0;
      for (const s of [-1, 1]) {
        const lat = s * ((perRow - 1) / 2 * 1.25 + 1.1);
        const x = A.x - dx * back + rx * lat, z = A.z - dz * back + rz * lat;
        postsPos.push({ x, z, y: gy(x, z) });
      }
    }
    const pg = mergeGeos([P(Cyl(0.035, 0.035, 1.0, 8), 0x2a2f36, 0, 0.5, 0), P(Cyl(0.05, 0.05, 0.05, 8), 0xaab0b6, 0, 1.0, 0), P(Cyl(0.16, 0.18, 0.05, 10), 0x2a2f36, 0, 0.03, 0)]);
    const posts = new THREE.InstancedMesh(pg, this.mats.vc, postsPos.length);
    postsPos.forEach((p, i) => {
      _m4.compose(_v1.set(p.x, p.y, p.z), _q.identity(), _sc.set(1, 1, 1));
      posts.setMatrixAt(i, _m4);
    });
    posts.computeBoundingSphere();
    return { mesh, posts, slots, visible: 0 };
  }

  _updateLift(L, dt) {
    const LP = L.LP, LT = L.LT, nS = L.nS, total = L.total;
    if (L.running) L.offset = (L.offset + L.speed * dt) % total;
    const wheelSpin = L.running ? (L.speed / Math.max(0.5, L.wheelR)) * dt : 0;
    L.wheels[0].rotation.y -= wheelSpin;
    L.wheels[1].rotation.y += wheelSpin;
    const cb = L.carrier;
    const gy = this.gy;
    let riderIdx = 0, nHi = 0; const rM = this.q.trees > 7000 ? 14400 : 6400, rHi = (L._rh = Math.min(rM, (L._rh || rM) * (L._full ? 0.94 : 1.03)));
    const seats = L.seatsPer;
    const shown = L.buildK === undefined ? L.count : Math.floor(L.count * L.buildK);
    for (let i = 0; i < L.count; i++) {
      if (i >= shown) {
        cb.body.setMatrixAt(i, _zero);
        if (cb.extra) cb.extra.setMatrixAt(i, _zero);
        if (cb.pole) cb.pole.setMatrixAt(i, _zero);
        if (L.riders) for (let k = 0; k < seats; k++) L.riders.setMatrixAt(riderIdx++, _zero);
        continue;
      }
      const s = (L.offset + i * L.spacing) % total;
      const fi = (s / total) * nS;
      const i0 = Math.floor(fi) % nS, i1 = (i0 + 1) % nS, t = fi - Math.floor(fi);
      const x = lerp(LP[i0 * 3], LP[i1 * 3], t);
      const y = lerp(LP[i0 * 3 + 1], LP[i1 * 3 + 1], t);
      const z = lerp(LP[i0 * 3 + 2], LP[i1 * 3 + 2], t);
      const hx = LT[i0 * 2], hz = LT[i0 * 2 + 1];
      const yaw = Math.atan2(hx, hz);
      _q.setFromAxisAngle(_up, yaw);
      const upHill = s < L.upLen;
      if (cb.type === "tbar") {
        const ground = gy(x, z);
        const barY = upHill ? ground + 1.0 : Math.max(ground + 2.2, y - 3.2);
        const hang = Math.max(0.3, y - barY);
        _m4.compose(_v1.set(x, barY, z), _q, _sc.set(1, 1, 1));
        cb.body.setMatrixAt(i, _m4);
        _m4.compose(_v1.set(x, barY, z), _q, _sc.set(1, hang, 1));
        cb.pole.setMatrixAt(i, _m4);
      } else {
        // rahlo nihanje
        const sway = Math.sin(this.time * 1.7 + i * 0.9) * 0.025;
        _q2.setFromAxisAngle(_v2.set(hz, 0, -hx), sway);
        _q.premultiply(_q2);
        _m4.compose(_v1.set(x, y, z), _q, _sc.set(1, 1, 1));
        const c = this.camera.position, near = cb.hi && nHi < cb.hi.instanceMatrix.count && (x - c.x) ** 2 + (y - c.y) ** 2 + (z - c.z) ** 2 < rHi;
        if (near) cb.hi.setMatrixAt(nHi++, _m4);
        cb.body.setMatrixAt(i, near ? _zero : _m4);
        if (cb.extra) cb.extra.setMatrixAt(i, _m4);
      }
      // potniki
      if (L.riders) {
        for (let k = 0; k < seats; k++) {
          const ri = riderIdx++;
          const occupied = L.buildK === undefined && upHill && L.riderSeat[ri] < L.load * 0.95 && L.running !== undefined;
          if (!occupied) { L.riders.setMatrixAt(ri, _zero); continue; }
          if (cb.type === "tbar") {
            const ground = gy(x, z);
            const lat = (k - 0.5) * 0.55;
            _m4.compose(_v1.set(x + hz * lat, ground + 0.02, z - hx * lat), _q, _sc.set(1, 1, 1));
          } else {
            const lat = (k - (seats - 1) / 2) * 0.62;
            _v3.set(lat, -L.hang + 0.05, 0.1).applyQuaternion(_q);
            _m4.compose(_v1.set(x + _v3.x, y + _v3.y, z + _v3.z), _q, _sc.set(1, 1, 1));
          }
          if (this._near && this._near[0].cap) { L.riders.getColorAt(ri, _c); if (this._nearPut(cb.type === "tbar" ? 3 : 0, _m4, _c, ri)) { L.riders.setMatrixAt(ri, _zero); continue; } }
          L.riders.setMatrixAt(ri, _m4);
        }
      }
    }
    L._full = cb.hi && nHi >= cb.hi.instanceMatrix.count;
    if (cb.hi) { cb.hi.count = nHi; cb.hi.visible = nHi > 0; if (nHi) cb.hi.instanceMatrix.needsUpdate = true; }
    if (L.armsHi && (L._tn = (L._tn || 0) + 1) % 12 === 1) {      // glave najbližjih stebrov
      const c = this.camera.position; let n = 0; L.towersPos.forEach((t, i) => { const near = i < L.arms.count && n < L.armsHi.instanceMatrix.count && (t.x - c.x) ** 2 + (t.z - c.z) ** 2 + (t.g + t.h - c.y) ** 2 < rHi * 1.3; _m4.compose(_v1.set(t.x, t.g + t.h, t.z), _q.setFromAxisAngle(_up, L.yaw), _sc.set(1, 1, 1)); if (near) L.armsHi.setMatrixAt(n++, _m4); L.arms.setMatrixAt(i, near ? _zero : _m4); });
      L.armsHi.count = n; L.armsHi.visible = n > 0; if (n || L._tp) { L.armsHi.instanceMatrix.needsUpdate = L.arms.instanceMatrix.needsUpdate = true; } L._tp = n;
    }
    cb.body.instanceMatrix.needsUpdate = true;
    if (cb.extra) cb.extra.instanceMatrix.needsUpdate = true;
    if (cb.pole) cb.pole.instanceMatrix.needsUpdate = true;
    if (L.riders) L.riders.instanceMatrix.needsUpdate = true;

    // vrsta: rahlo pozibavanje + premikanje naprej
    const q = L.queue;
    if (q.visible > 0) {
      for (let i = 0; i < q.visible; i++) {
        const sl = q.slots[i];
        const bob = Math.abs(Math.sin(this.time * 2.2 + sl.phase)) * 0.04;
        const shuffle = L.running ? Math.sin(this.time * 0.9 + sl.phase) * 0.12 : 0;
        _m4.compose(_v1.set(sl.x + L.dir.x * shuffle, sl.y + bob, sl.z + L.dir.z * shuffle), _q.setFromAxisAngle(_up, sl.yaw), _sc.set(1, 1, 1));
        if (q.mesh.instanceColor) q.mesh.getColorAt(i, _c); else _c.set(0xffffff); q.mesh.setMatrixAt(i, this._nearPut(3, _m4, _c, i) ? _zero : _m4);
      }
      q.mesh.instanceMatrix.needsUpdate = true;
    }
  }

  /* ---------------------------------------------------------------
     OBJEKTI (koče, après-ski, izposoja, terasa/snowpark, hotel,
     heliport, blagajna, parkirišče)
     --------------------------------------------------------------- */
  /**
   * @param {object} b { id, typeId, variant, level, x, z, rot? }
   */
  addBuilding(b) {
    if (!this.d) return null;
    if (this.buildings.has(b.id)) this.removeBuilding(b.id);
    const gy = this.gy;
    const y = gy(b.x, b.z);
    let rot = b.rot;
    if (rot === undefined) {
      const g = grad(this.d, b.x, b.z, {});
      rot = g.slope > 0.03 ? Math.atan2(g.downX, g.downZ) : (this.d.village ? Math.atan2(this.d.village.x - b.x, this.d.village.z - b.z) : 0);
    }
    const level = b.level || 1;
    const model = this._buildModel(b.typeId, b.variant, level, b);
    if (!model) return null;
    model.group.position.set(b.x, y, b.z);
    model.group.rotation.y = rot;
    model.group.userData.pick = { type: "building", id: b.id };
    model.group.traverse((o) => {
      if (o.isMesh && o.material !== this.mats.glass && o.material !== this.mats.cone) { o.castShadow = true; o.receiveShadow = true; }
    });
    this.root.add(model.group);
    this.pickables.push(model.group);
    // dimniki → svetovne koordinate
    const emitters = (model.smoke || []).map((s) => {
      _v1.set(s.x, s.y, s.z).applyAxisAngle(_up, rot);
      return { x: b.x + _v1.x, y: y + _v1.y, z: b.z + _v1.z, rate: s.rate || 3, acc: 0, steam: !!s.steam };
    });
    const def = BUILDINGS[b.typeId] || INFRASTRUCTURE[b.typeId] || {};
    const rec = { ...b, y, rot, level, model, emitters, footprint: def.footprint || 14 };
    this.buildings.set(b.id, rec);
    if (b.typeId === "parking") this._registerParking(rec);
    if (b.typeId === "heliport") this._registerHelipad(rec);
    this._nightDirty = true;
    return rec;
  }

  removeBuilding(id) {
    const b = this.buildings.get(id);
    if (!b) return;
    this.root.remove(b.model.group);
    b.model.group.traverse((o) => { if (o.geometry) o.geometry.dispose(); });
    this.pickables = this.pickables.filter((p) => p !== b.model.group);
    this.parkingLots = this.parkingLots.filter((l) => l.id !== id);
    this.heliPads = this.heliPads.filter((p) => p.id !== id);
    this.buildings.delete(id);
    this._nightDirty = true;
  }

  upgradeBuilding(id, level) {
    const b = this.buildings.get(id);
    if (!b) return;
    const copy = { id: b.id, typeId: b.typeId, variant: b.variant, level, x: b.x, z: b.z, rot: b.rot };
    this.removeBuilding(id);
    this.addBuilding(copy);
  }

  _buildModel(typeId, variant, level, b) {
    const s = 1 + (level - 1) * 0.2;
    switch (typeId) {
      case "hut": return this._modelHut(s, level);
      case "rental": return this._modelRental(s, level);
      case "apres": return this._modelApres(s, level);
      case "terrace": return variant === "snowpark" ? this._modelSnowpark(s, level) : this._modelViewpoint(s, level);
      case "wellness": return this._modelHotel(level);
      case "heliport": return this._modelHeliport(level);
      case "tickets": return this._modelTickets();
      case "parking": return this._modelParking(b);
      default: return this._modelHut(s, level);
    }
  }

  _assemble(parts, windows, glass, lamps) {
    const group = new THREE.Group();
    group.add(new THREE.Mesh(mergeGeos(parts), this.mats.vc));
    if (windows && windows.length) group.add(new THREE.Mesh(mergeGeos(windows), this.mats.window));
    if (glass && glass.length) group.add(new THREE.Mesh(mergeGeos(glass), this.mats.glass));
    if (lamps && lamps.length) group.add(new THREE.Mesh(mergeGeos(lamps), this.mats.lamp));
    return group;
  }

  _modelHut(s, level) {
    const p = [], w = [];
    const W = 10 * s, D = 8 * s, wall = 3.6;
    p.push(P(Box(W + 0.6, 3, D + 0.6), 0x8d9096, 0, -0.3, 0));
    p.push(P(Box(W, wall, D), 0x7a4b2c, 0, 1.2 + wall / 2, 0));
    gableRoof(p, W, D, 1.2 + wall, 0.62, 0x4a3426);
    p.push(P(Box(0.9, 2.6, 0.9), 0x8d9096, W * 0.3, 1.2 + wall + 2.6, -D * 0.2));
    // terasa
    p.push(P(Box(W, 0.3, 3.4), 0x6b4226, 0, 1.0, D / 2 + 1.7));
    p.push(P(Box(W, 0.9, 0.1), 0x5a3720, 0, 1.6, D / 2 + 3.35));
    for (let i = 0; i < 3 + level; i++) {
      const x = -W / 2 + 1.5 + i * ((W - 3) / Math.max(1, 2 + level));
      p.push(P(Box(1.4, 0.1, 0.8), 0x7a4b2c, x, 1.75, D / 2 + 1.9));
      p.push(P(Cyl(0.04, 0.04, 2.2, 4), 0x333333, x, 2.6, D / 2 + 1.9));
      p.push(P(Cone(1.1, 0.5, 8), [0xc9302c, 0xe8c878, 0x2b6cb0][i % 3], x, 3.7, D / 2 + 1.9));
    }
    for (const x of [-W * 0.3, 0, W * 0.3]) w.push(P(Box(1.2, 1.1, 0.1), 0xffffff, x, 2.9, D / 2 + 0.02));
    for (const sx of [1, -1]) w.push(P(Box(0.1, 1.0, 1.4), 0xffffff, sx * (W / 2 + 0.02), 2.9, 0));
    p.push(P(Box(1.3, 2.1, 0.12), 0x3b2416, -W * 0.15, 2.2, D / 2 + 0.03));
    const group = this._assemble(p, w);
    return { group, smoke: [{ x: W * 0.3, y: 1.2 + wall + 4.1, z: -D * 0.2, rate: 2.5 }] };
  }

  _modelRental(s, level) {
    const p = [], w = [], gl = [], lamps = [];
    const W = 12 * s, D = 9 * s, H = 4.6;
    p.push(P(Box(W + 0.4, 1.6, D + 0.4), 0x8d9096, 0, 0, 0));
    p.push(P(Box(W, H, D), 0xe9e4da, 0, 0.8 + H / 2, 0));
    p.push(P(Box(W + 0.2, H * 0.35, D + 0.2), 0x3a2a20, 0, 0.8 + H - H * 0.175, 0));
    p.push(P(Box(W + 1.2, 0.35, D + 1.2), 0x2b3340, 0, 0.8 + H + 0.18, 0));
    p.push(P(Box(W + 1.0, 0.2, D + 1.0), 0xf4f7fb, 0, 0.8 + H + 0.42, 0));
    gl.push(P(Box(W * 0.8, H * 0.55, 0.12), 0xffffff, 0, 0.8 + H * 0.33, D / 2 + 0.05));
    w.push(P(Box(W * 0.8, H * 0.5, 0.06), 0xffffff, 0, 0.8 + H * 0.33, D / 2 - 0.05));
    lamps.push(P(Box(W * 0.45, 0.9, 0.15), 0xffffff, 0, 0.8 + H * 0.78, D / 2 + 0.2));
    p.push(P(Box(W * 0.47, 1.0, 0.1), 0xe8c878, 0, 0.8 + H * 0.78, D / 2 + 0.12));
    // stojala za smuči
    for (let i = 0; i < 4 + level; i++) {
      const x = -W / 2 + 1 + i * 1.6;
      p.push(P(Box(1.2, 0.08, 0.08), 0x5b6573, x, 1.6, D / 2 + 2.4));
      for (let k = 0; k < 4; k++) p.push(P(Box(0.08, 1.7, 0.04), JACKETS[(i * 4 + k) % JACKETS.length], x - 0.45 + k * 0.3, 1.65, D / 2 + 2.45, 0.12, 0, 0));
    }
    return { group: this._assemble(p, w, gl, lamps), smoke: [] };
  }

  _modelApres(s, level) {
    const p = [], w = [], lamps = [];
    const W = 14 * s, D = 10 * s, wall = 4.2;
    p.push(P(Box(W + 0.6, 3, D + 0.6), 0x8d9096, 0, -0.3, 0));
    p.push(P(Box(W, wall, D), 0x6b3e26, 0, 1.2 + wall / 2, 0));
    gableRoof(p, W, D, 1.2 + wall, 0.5, 0x3a2418);
    // velika terasa z dežniki
    const TD = 8 * s;
    p.push(P(Box(W + 4, 0.35, TD), 0x7a4b2c, 0, 1.0, D / 2 + TD / 2));
    for (let i = 0; i < 3 + level; i++) {
      const x = -W / 2 + 1 + i * ((W - 2) / Math.max(1, 2 + level));
      const z = D / 2 + TD * (0.35 + (i % 2) * 0.35);
      p.push(P(Cyl(0.05, 0.05, 2.6, 4), 0x333333, x, 2.4, z));
      p.push(P(Cone(1.9, 0.7, 10), i % 2 ? 0xc9302c : 0xf1ece2, x, 3.9, z));
      p.push(P(Cyl(0.7, 0.7, 0.1, 10), 0x7a4b2c, x, 2.0, z));
    }
    // zvočniki in DJ pult
    p.push(P(Box(0.8, 1.6, 0.7), 0x111111, -W / 2 - 1, 2.0, D / 2 + 1));
    p.push(P(Box(0.8, 1.6, 0.7), 0x111111, W / 2 + 1, 2.0, D / 2 + 1));
    if (level >= 3) p.push(P(Box(2.4, 1.1, 1.0), 0x222226, 0, 1.7, D / 2 + TD - 1));
    // svetlobne verige
    const n = 18 + level * 6;
    for (let i = 0; i < n; i++) {
      const t = i / (n - 1);
      const x = lerp(-W / 2 - 2, W / 2 + 2, t);
      const sag = Math.sin(t * Math.PI) * 0.8;
      lamps.push(P(Sph(0.11, 5, 4), 0xffffff, x, 4.4 - sag, D / 2 + TD - 0.3));
      lamps.push(P(Sph(0.11, 5, 4), 0xffffff, x, 4.6 - sag, D / 2 + 0.6));
    }
    for (let i = 0; i < 4; i++) w.push(P(Box(1.8, 1.6, 0.1), 0xffffff, -W * 0.35 + i * (W * 0.7 / 3), 3.0, D / 2 + 0.02));
    p.push(P(Box(0.9, 2.4, 0.9), 0x8d9096, -W * 0.3, 1.2 + wall + 3, -D * 0.15));
    return { group: this._assemble(p, w, null, lamps), smoke: [{ x: -W * 0.3, y: 1.2 + wall + 4.4, z: -D * 0.15, rate: 3 }] };
  }

  _modelViewpoint(s, level) {
    const p = [], gl = [], lamps = [];
    const W = 16 * s, D = 10 * s;
    p.push(P(Box(W, 0.6, D), 0xc8ccd2, 0, 2.4, D * 0.25));
    for (const sx of [-1, 1]) {
      p.push(P(Box(0.6, 5, 0.6), 0x8a9098, sx * W * 0.35, 0, -D * 0.1));
      p.push(P(Box(0.5, 6.5, 0.5), 0x8a9098, sx * W * 0.35, 0.5, D * 0.55, 0.5, 0, 0));
    }
    gl.push(P(Box(W, 1.2, 0.08), 0xffffff, 0, 3.3, D * 0.75));
    gl.push(P(Box(0.08, 1.2, D), 0xffffff, W / 2, 3.3, D * 0.25));
    gl.push(P(Box(0.08, 1.2, D), 0xffffff, -W / 2, 3.3, D * 0.25));
    p.push(P(Box(W, 0.1, 0.1), 0xe8c878, 0, 3.92, D * 0.75));
    for (let i = 0; i < 2 + level; i++) {
      const x = -W * 0.3 + i * (W * 0.6 / Math.max(1, 1 + level));
      p.push(P(Cyl(0.08, 0.1, 1.2, 6), 0x333333, x, 3.3, D * 0.62));
      p.push(P(Cyl(0.18, 0.14, 0.7, 8), 0x2b3340, x, 4.0, D * 0.62, Math.PI / 2 - 0.2, 0, 0));
    }
    for (let i = 0; i < 8; i++) lamps.push(P(Box(0.25, 0.08, 0.25), 0xffffff, -W / 2 + 1 + i * ((W - 2) / 7), 2.75, D * 0.74));
    // majhen paviljon
    p.push(P(Box(5, 3, 4), 0xe9e4da, 0, 1.5, -D * 0.25));
    p.push(P(Box(5.6, 0.3, 4.6), 0x2b3340, 0, 3.15, -D * 0.25));
    p.push(P(Box(5.4, 0.15, 4.4), 0xf4f7fb, 0, 3.35, -D * 0.25));
    return { group: this._assemble(p, [P(Box(3.6, 1.6, 0.1), 0xffffff, 0, 1.7, -D * 0.25 + 2.02)], gl, lamps), smoke: [] };
  }

  _modelSnowpark(s, level) {
    const p = [], lamps = [];
    const L = 50 * s;
    // skakalnice (klini), railsi, boxi, halfpipe; spust po +z
    const kick = (z, x, hgt) => {
      const g = new THREE.BoxGeometry(5, hgt, 7);
      const pos = g.attributes.position;
      for (let i = 0; i < pos.count; i++) if (pos.getZ(i) < 0 && pos.getY(i) > 0) pos.setY(i, -hgt / 2 + 0.05);
      g.computeVertexNormals();
      p.push(P(g, 0xf4f7fb, x, hgt / 2, z));
      p.push(P(Box(5.1, 0.05, 0.3), 0x8f5cff, x, hgt + 0.02, z + 3.4));
    };
    kick(-L * 0.3, -6, 2.2);
    kick(-L * 0.05, 6, 1.8);
    if (level >= 2) kick(L * 0.2, -4, 2.8);
    // rails
    for (const [x, z] of [[6, -L * 0.32], [-6, L * 0.02], [0, L * 0.35]]) {
      p.push(P(Box(0.12, 0.12, 9), 0xc8ccd2, x, 1.1, z));
      for (const dz of [-4, 0, 4]) p.push(P(Box(0.1, 1.0, 0.1), 0x5b6573, x, 0.5, z + dz));
    }
    // box
    p.push(P(Box(1.2, 0.8, 7), 0xc06cff, 0, 0.4, -L * 0.15));
    // halfpipe
    if (level >= 2) {
      const hp = new THREE.CylinderGeometry(5, 5, 26, 18, 1, true, Math.PI / 2, Math.PI);
      hp.rotateX(Math.PI / 2);
      p.push(P(hp, 0xeef3f9, 14, 5, L * 0.1));
    }
    // zastavice
    for (let i = 0; i < 10; i++) {
      const z = -L / 2 + (i * L) / 9;
      for (const sx of [-1, 1]) {
        p.push(P(Cyl(0.04, 0.04, 2.2, 4), 0x333333, sx * 11, 1.1, z));
        p.push(P(Box(0.04, 0.5, 0.8), i % 2 ? 0xc06cff : 0xe8c878, sx * 11, 1.9, z + 0.4));
      }
    }
    lamps.push(P(Box(0.4, 0.15, 0.4), 0xffffff, -11, 2.3, -L / 2), P(Box(0.4, 0.15, 0.4), 0xffffff, 11, 2.3, L / 2));
    const group = this._assemble(p, null, null, lamps);
    group.rotation.order = "YXZ";
    return { group, smoke: [] };
  }

  _modelHotel(level) {
    const vis = BUILDINGS.wellness.visual;
    const floors = (vis.floors || 4) + (level - 1);
    const p = [], w = [], gl = [], lamps = [];
    const W = 34, D = 16, FH = 3.3;
    p.push(P(Box(W + 1, 3, D + 1), 0x8d9096, 0, -0.5, 0));
    for (let f = 0; f < floors; f++) {
      const y = 1 + f * FH;
      const col = f >= floors - 2 ? 0x7a4e2d : 0xefe7d8;
      p.push(P(Box(W, FH, D), col, 0, y + FH / 2, 0));
      // balkoni
      p.push(P(Box(W * 0.94, 0.2, 1.6), 0x6b4226, 0, y + 0.1, D / 2 + 0.8));
      p.push(P(Box(W * 0.94, 0.9, 0.08), 0x5a3720, 0, y + 0.6, D / 2 + 1.55));
      for (let i = 0; i < 10; i++) {
        const x = -W / 2 + 1.7 + i * ((W - 3.4) / 9);
        w.push(P(Box(1.4, 1.6, 0.1), 0xffffff, x, y + 1.6, D / 2 + 0.02));
        w.push(P(Box(1.2, 1.4, 0.1), 0xffffff, x, y + 1.6, -D / 2 - 0.02));
      }
    }
    const top = 1 + floors * FH;
    gableRoof(p, W, D, top, 0.5, 0x3b2a20, 0xf4f7fb, 1.4);
    // vhod
    p.push(P(Box(8, 0.4, 4), 0x2b3340, 0, 4.2, D / 2 + 3.4));
    gl.push(P(Box(6, 3, 0.1), 0xffffff, 0, 2.6, D / 2 + 0.08));
    lamps.push(P(Box(6.5, 0.6, 0.1), 0xffffff, 0, 4.7, D / 2 + 5.45));
    p.push(P(Box(6.7, 0.75, 0.08), 0xe8c878, 0, 4.7, D / 2 + 5.4));
    // bazen
    const group = this._assemble(p, w, gl, lamps);
    const pool = new THREE.Mesh(new THREE.BoxGeometry(12, 0.4, 7), this.mats.water);
    pool.position.set(W / 2 + 8, 0.9, 2);
    group.add(pool);
    const rim = new THREE.Mesh(mergeGeos([P(Box(13.4, 0.8, 8.4), 0xd8d2c4, 0, 0, 0)]), this.mats.vc);
    rim.position.set(W / 2 + 8, 0.5, 2);
    group.add(rim);
    const smoke = [
      { x: W / 2 + 8, y: 1.5, z: 2, rate: 4, steam: true },
      { x: -W * 0.3, y: top + 6, z: -D * 0.1, rate: 2 }
    ];
    return { group, smoke };
  }

  _modelHeliport(level) {
    const group = new THREE.Group();
    const base = new THREE.Mesh(mergeGeos([
      P(Cyl(10, 10.5, 1.4, 32), 0x7c828c, 0, 0, 0),
      P(Cyl(10.6, 10.6, 0.25, 32), 0xd8dde4, 0, 0.6, 0)
    ]), this.mats.vc);
    group.add(base);
    const padTop = new THREE.Mesh(new THREE.CircleGeometry(9.6, 40), new THREE.MeshStandardMaterial({ map: this.tex.helipad, roughness: 0.8 }));
    padTop.rotation.x = -Math.PI / 2;
    padTop.position.y = 0.76;
    group.add(padTop);
    const lights = [];
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      lights.push(P(Sph(0.18, 6, 4), 0xffffff, Math.cos(a) * 10.2, 0.85, Math.sin(a) * 10.2));
    }
    const lm = new THREE.Mesh(mergeGeos(lights), this.mats.lampRed);
    group.add(lm);
    // vetrna vreča
    group.add(new THREE.Mesh(mergeGeos([
      P(Cyl(0.06, 0.06, 5, 5), 0x9aa0a8, 12.5, 2.5, 0),
      P(Cone(0.45, 2.2, 8), 0xff7a1a, 13.6, 4.8, 0, 0, 0, Math.PI / 2)
    ]), this.mats.vc));
    if (level >= 2) {
      group.add(new THREE.Mesh(mergeGeos([
        P(Box(6, 3.2, 5), 0x2b3340, -15, 1.6, 0),
        P(Box(6.6, 0.25, 5.6), 0xf4f7fb, -15, 3.35, 0)
      ]), this.mats.vc));
    }
    return { group, smoke: [] };
  }

  _modelTickets() {
    const p = [], w = [];
    p.push(P(Box(4, 3, 3), 0x7a4b2c, 0, 1.5, 0));
    p.push(P(Box(4.8, 0.3, 3.8), 0x2b3340, 0, 3.15, 0));
    p.push(P(Box(4.6, 0.15, 3.6), 0xf4f7fb, 0, 3.35, 0));
    p.push(P(Box(4.2, 0.5, 0.12), 0xe8c878, 0, 2.7, 1.56));
    w.push(P(Box(2.6, 1.1, 0.1), 0xffffff, 0, 1.6, 1.52));
    return { group: this._assemble(p, w), smoke: [] };
  }

  _modelParking(b) {
    const group = new THREE.Group();
    const plot = b && b.plot;
    const size = plot ? plot.r * 1.75 : 56;
    const pad = new THREE.Mesh(new THREE.BoxGeometry(size, 1.2, size), new THREE.MeshStandardMaterial({ map: this.tex.asphalt, roughness: 0.92 }));
    pad.material.map = this.tex.asphalt.clone();
    pad.material.map.needsUpdate = true;
    pad.material.map.repeat.set(size / 5.2, size / 10);
    pad.position.y = -0.45;
    pad.receiveShadow = true;
    group.add(pad);
    // svetilke
    const lamps = [], posts = [];
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
      posts.push(P(Cyl(0.12, 0.16, 8, 6), 0x6f7782, sx * size * 0.45, 4, sz * size * 0.45));
      lamps.push(P(Box(0.9, 0.3, 0.5), 0xffffff, sx * size * 0.45, 8, sz * size * 0.45));
    }
    group.add(new THREE.Mesh(mergeGeos(posts), this.mats.vc));
    group.add(new THREE.Mesh(mergeGeos(lamps), this.mats.lamp));
    // snežni nasipi ob robu
    const banks = [];
    for (const s of [-1, 1]) {
      banks.push(P(Box(size + 4, 1.4, 2.4), 0xf1f4f8, 0, 0.3, s * (size / 2 + 1.4)));
      banks.push(P(Box(2.4, 1.4, size), 0xf1f4f8, s * (size / 2 + 1.4), 0.3, 0));
    }
    group.add(new THREE.Mesh(mergeGeos(banks), this.mats.vc));
    // parkirna mesta
    const slots = [];
    const maxCars = INFRASTRUCTURE.parking.cars;
    const rowDepth = 5, aisle = 6, slotW = 2.6;
    let z = -size / 2 + rowDepth / 2 + 1;
    let row = 0;
    while (z < size / 2 - rowDepth / 2 && slots.length < maxCars) {
      for (let x = -size / 2 + slotW / 2 + 1; x < size / 2 - slotW / 2 && slots.length < maxCars; x += slotW) {
        slots.push({ x, z, yaw: row % 2 ? 0 : Math.PI });
      }
      z += row % 2 ? rowDepth + aisle : rowDepth;
      row++;
    }
    const cars = new THREE.InstancedMesh(carLite(), this.mats.vc, Math.max(1, slots.length));
    const rng = mulberry32(Math.floor((b ? b.x : 0) * 13 + (b ? b.z : 0)) >>> 0);
    for (let i = 0; i < slots.length; i++) {
      cars.setMatrixAt(i, _zero);
      cars.setColorAt(i, _c.set(CARS[Math.floor(rng() * CARS.length)]));
    }
    if (cars.instanceColor) cars.instanceColor.needsUpdate = true;
    cars.castShadow = true;
    cars.boundingSphere = new THREE.Sphere(new THREE.Vector3(), size * 0.75 + 4);
    group.add(cars);
    // naključni vrstni red polnjenja
    const order = slots.map((_, i) => i);
    for (let i = order.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); const t = order[i]; order[i] = order[j]; order[j] = t; }
    group.userData.parking = { cars, slots, order, size };
    return { group, smoke: [] };
  }

  _registerParking(rec) {
    const pk = rec.model.group.userData.parking;
    this.parkingLots.push({ id: rec.id, x: rec.x, z: rec.z, y: rec.y, rot: rec.rot, ...pk, shown: 0, target: 0 });
    this._applyParking(true);
  }

  _registerHelipad(rec) {
    this.heliPads.push({ id: rec.id, x: rec.x, y: rec.y + 0.8, z: rec.z, zone: rec.zone || (rec.y > this.d.ski.base + (this.d.ski.top - this.d.ski.base) * 0.5 ? "summit" : "valley") });
    if (!this.helicopter) this._createHelicopter();
  }

  /** Število gostov → polnjenje parkirišč in smučarji na progah */
  setGuests(n) {
    this.guests = Math.max(0, n);
    this._applyParking(false);
  }

  /** Smučišče odprto (dnevni čas) – vpliva na smučarje in vrste */
  setOpen(open) {
    this.open = !!open;
  }

  _applyParking(immediate) {
    let cars = Math.ceil(this.guests / (GAME.guestsPerCar || 2.6));
    for (const lot of this.parkingLots) {
      lot.target = Math.min(lot.slots.length, cars);
      cars -= lot.target;
      if (immediate) lot.shown = lot.target;
    }
  }

  /** Najbližji parkirani avtomobili so podrobni, preprosti se tam skrijejo */
  _nearParking() {
    const c = this.camera.position, near = this._near && this._near[2]; if (!near) return;
    const max = Math.floor(near.cap * 0.6), scan = (this._npN = (this._npN || 0) + 1) % 10 === 1;
    if (scan) { const all = []; for (const lot of this.parkingLots) { lot._want = []; if (!max || Math.hypot(lot.x - c.x, lot.z - c.z) > 60 + lot.size) continue; lot.cars.updateWorldMatrix(true, false); for (let i = 0; i < lot.shown; i++) { const si = lot.order[i], s = lot.slots[si], d = _v1.set(s.x, 0.15, s.z).applyMatrix4(lot.cars.matrixWorld).distanceToSquared(c); if (d < 3600) all.push([d, lot, si]); } } all.sort((p, q) => p[0] - q[0]); for (const e of all.slice(0, max)) e[1]._want.push(e[2]); }
    for (const lot of this.parkingLots) {
      const w = lot._want || []; if (scan) { const key = w.slice().sort().join(); if (key !== (lot._key || "")) { lot._key = key; lot._drawn = -1; } }
      for (const si of w) { const s = lot.slots[si]; _m4.compose(_v1.set(s.x, 0.15, s.z), _q.setFromAxisAngle(_up, s.yaw), _sc.set(1, 1, 1)).premultiply(lot.cars.matrixWorld); lot.cars.getColorAt(si, _c); this._nearPut(2, _m4, _c); }
    }
  }

  _updateParking(dt) {
    for (const lot of this.parkingLots) {
      if (lot.shown === lot.target && lot._drawn === lot.shown) continue;
      const step = Math.max(1, Math.round(dt * 6));
      if (lot.shown < lot.target) lot.shown = Math.min(lot.target, lot.shown + step);
      else if (lot.shown > lot.target) lot.shown = Math.max(lot.target, lot.shown - step);
      for (let i = 0; i < lot.slots.length; i++) {
        const si = lot.order[i];
        const s = lot.slots[si];
        if (i < lot.shown && !(lot._want && lot._want.includes(si))) {
          _m4.compose(_v1.set(s.x, 0.15, s.z), _q.setFromAxisAngle(_up, s.yaw), _sc.set(1, 1, 1));
          lot.cars.setMatrixAt(si, _m4);
        } else lot.cars.setMatrixAt(si, _zero);
      }
      lot.cars.instanceMatrix.needsUpdate = true;
      lot._drawn = lot.shown;
    }
  }

  /* ---------------------------------------------------------------
     SMUČARJI NA PROGAH (dekorativni)
     --------------------------------------------------------------- */
  _rebuildCrowd() {
    if (!this.d) return;
    const max = this.q.skiers;
    if (!this.skierCrowd) {
      const mesh = new THREE.InstancedMesh(this.q.trees > 2500 ? skierLite() : skierGeometry(), this.mats.vc, max);
      mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      mesh.frustumCulled = false;
      mesh.castShadow = true;
      const rng = mulberry32(777);
      const skiers = [];
      for (let i = 0; i < max; i++) {
        mesh.setColorAt(i, _c.set(JACKETS[Math.floor(rng() * JACKETS.length)]));
        mesh.setMatrixAt(i, _zero);
        skiers.push({ piste: null, s: 0, speed: 6 + rng() * 9, phase: rng() * 6.28, amp: 0.15 + rng() * 0.25, freq: 0.25 + rng() * 0.3, lane: rng() * 2 - 1, wait: rng() * 20 });
      }
      mesh.instanceColor.needsUpdate = true;
      this.root.add(mesh);
      this.skierCrowd = { mesh, skiers, rng };
    }
    const list = [...this.pistes.values()].filter((p) => p.length > 80 && !(p.data && p.data.wip));
    for (const sk of this.skierCrowd.skiers) {
      if (!sk.piste || !this.pistes.has(sk.piste.id)) {
        sk.piste = list.length ? list[Math.floor(this.skierCrowd.rng() * list.length)] : null;
        sk.s = sk.piste ? this.skierCrowd.rng() * sk.piste.length : 0;
      }
    }
  }

  /** Oblika smučarja za posnetke nasprotnikov (skupna, ne sprošča se) */
  ghostGeo() { return (this._ghostG = this._ghostG || skierGeometry()); }

  _updateCrowd(dt) {
    const C = this.skierCrowd;
    if (!C) return;
    const list = [...this.pistes.values()].filter((p) => p.length > 80 && !(p.data && p.data.wip));
    const nightOk = this.nightSkiing && this.night > 0.5;
    const active = this.open && (this.night < 0.5 || nightOk);
    let want = active ? Math.min(C.skiers.length, Math.round(this.guests * [0.06, 0.09, 0.16][this.sunK || 0])) : 0;
    const nF = this.sunK > 1 ? 36 : 22; if (this.skiFocus && !this.skiFocus.p.plan) want = Math.max(want, Math.min(C.skiers.length, nF));
    if (!list.length || this.liveRace || this.forceClosed) want = 0;
    C.mesh.count = want; C.mesh.visible = want > 0;
    const gy = this.gy;
    for (let i = 0; i < C.skiers.length; i++) {
      const sk = C.skiers[i];
      if (i >= want || !sk.piste) { C.mesh.setMatrixAt(i, _zero); continue; }
      if (nightOk && this.night > 0.5 && !sk.piste.lit) {
        const lit = list.filter((p) => p.lit);
        if (!lit.length) { C.mesh.setMatrixAt(i, _zero); continue; }
        sk.piste = lit[i % lit.length];
        sk.s = 0;
      }
      const p = sk.piste;
      sk.s += sk.speed * dt * (0.7 + 0.3 * Math.cos(this.time * sk.freq * 2 + sk.phase));
      // med smučanjem je del množice vedno v bližini igralca
      const F = this.skiFocus;
      if (F && !F.p.plan && i < nF && (sk.piste !== F.p || (Math.abs(sk.s - F.s) > 190 && F.p.length > 400 && F.s < F.p.length - 200))) { const ns = F.s + (C.rng() < 0.75 ? 90 + C.rng() * 90 : -60 - C.rng() * 60); sk.piste = F.p; sk.s = ns < 0 || ns > F.p.length - 6 ? C.rng() * (F.p.length - 8) : ns; sk.lane = C.rng() * 2 - 1; }
      if (sk.s >= p.length - 2) {
        const pool = nightOk && this.night > 0.5 ? list.filter((q) => q.lit) : list;
        sk.piste = pool[Math.floor(C.rng() * pool.length)] || p;
        sk.s = 0;
        sk.lane = C.rng() * 2 - 1;
      }
      // položaj na progi
      const cum = sk.piste.cum;
      let lo = 0, hi = cum.length - 1;
      while (hi - lo > 1) { const m = (lo + hi) >> 1; if (cum[m] < sk.s) lo = m; else hi = m; }
      const a = sk.piste.points[lo], b = sk.piste.points[hi];
      const segL = cum[hi] - cum[lo] || 1;
      const t = clamp((sk.s - cum[lo]) / segL, 0, 1);
      let tx = b.x - a.x, tz = b.z - a.z;
      const tl = Math.hypot(tx, tz) || 1;
      tx /= tl; tz /= tl;
      const carve = Math.sin(this.time * sk.freq * 6.28 + sk.phase);
      const lat = (sk.lane * 0.3 + carve * sk.amp) * sk.piste.width * 0.5;
      let x = lerp(a.x, b.x, t) - tz * lat, z = lerp(a.z, b.z, t) + tx * lat;
      if (F && this.controls) {
        const T = this.controls.target, dx = x - T.x, dz = z - T.z, side = dz * tx - dx * tz, al = dx * tx + dz * tz, R = 3.4 * (1 - clamp((Math.abs(al) - 2) / 14, 0, 1));
        if (Math.abs(side) < R) { const k = (side < 0 ? -R : R) - side; x -= tz * k; z += tx * k; }
      }
      const yaw = Math.atan2(tx, tz) + Math.cos(this.time * sk.freq * 6.28 + sk.phase) * 0.55;
      const lean = -Math.cos(this.time * sk.freq * 6.28 + sk.phase) * 0.35;
      _q.setFromEuler(_e.set(0.12, yaw, lean, "YXZ"));
      _m4.compose(_v1.set(x, gy(x, z) + 0.05, z), _q, _sc.set(1, 1, 1));
      C.mesh.getColorAt(i, _c); C.mesh.setMatrixAt(i, this._nearPut(1, _m4, _c, i, this.time * sk.freq * 12.56 + sk.phase * 2) ? _zero : _m4);
      // pršec pri hitrem zavijanju
      if (Math.abs(carve) > 0.97 && Math.random() < 0.08 && this.spray) {
        this.spray.emit(x, gy(x, z) + 0.3, z, (Math.random() - 0.5) * 2, 1.2, (Math.random() - 0.5) * 2, 0.7, 0.35, 0.8, 0.6, 3);
      }
    }
    C.mesh.instanceMatrix.needsUpdate = true;
  }

  /* ---------------------------------------------------------------
     RATRAKI (ponoči vozijo po progah in jih utrjujejo)
     --------------------------------------------------------------- */
  /** opts: { count, active } — active = nočno teptanje vklopljeno */
  setGrooming(opts) {
    Object.assign(this.grooming, opts);
    const want = clamp(this.grooming.count | 0, 0, 3);
    while (this.groomers.length < want) this.groomers.push(this._createGroomer(this.groomers.length));
    while (this.groomers.length > want) {
      const g = this.groomers.pop();
      this.root.remove(g.group);
      g.group.traverse((o) => { if (o.geometry) o.geometry.dispose(); });
      if (g.piste) g.piste.grooming = false;
    }
  }

  _createGroomer(index) {
    const group = new THREE.Group();
    const body = new THREE.Mesh(this._catG = this._catG || groomerGeo(), this.mats.vc);
    body.castShadow = true;
    group.add(body);
    const glass = new THREE.Mesh(groomerGlass(), this.mats.glass);
    group.add(glass);
    const lights = new THREE.Mesh(mergeGeos([
      ...[-0.95, -0.57, -0.19, 0.19, 0.57, 0.95].map((x) => P(Box(0.24, 0.15, 0.08), 0xffffff, x, 3.12, 1.42)), P(Box(0.24, 0.15, 0.08), 0xffffff, -0.85, 1.42, 2.36), P(Box(0.24, 0.15, 0.08), 0xffffff, 0.85, 1.42, 2.36)
    ]), this.mats.headlight);
    group.add(lights);
    const beacon = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 0.2, 10), this.mats.lampAmber);
    beacon.position.set(-0.7, 3.14, 0.3);
    group.add(beacon);
    this.root.add(group);
    const g = { group, beacon, index, piste: null, path: null, s: 0, phase: "parked", spot: this.groomerSpots[index] || null, dirSign: 1, lastIdx: -1 };
    this._parkGroomer(g);
    return g;
  }

  _garagePos(index) {
    const d = this.d;
    const v = d.village || { x: 0, z: 0 };
    let bx = v.x + 60, bz = v.z + 40;
    const L = [...this.lifts.values()][0];
    if (L) { bx = L.A.x - L.right.x * 30 - L.dir.x * 20; bz = L.A.z - L.right.z * 30 - L.dir.z * 20; }
    const x = bx + index * 6, z = bz;
    return { x, z, y: this.gy(x, z) };
  }

  /** Najbližji ratrak na progi: { k, pan } za zvok */
  catNear(x, z, yaw) { let b = 1e9, q = null; for (const g of this.groomers) if (g.piste) { const p = g.group.position, d = (p.x - x) ** 2 + (p.z - z) ** 2; if (d < b) { b = d; q = p; } } if (b > 40000) return null; const d = Math.sqrt(b); return { k: 1 / (1 + b / 900), pan: clamp(-((q.x - x) * Math.cos(yaw) - (q.z - z) * Math.sin(yaw)) / (d + 3), -0.85, 0.85) }; }
  _parkGroomer(g) {
    g.live = false;
    const p = this._garagePos(g.index);
    g.group.position.set(p.x, p.y, p.z);
    g.group.rotation.set(0, 0, 0);
    g.phase = "parked";
    if (g.piste) g.piste.grooming = false;
    g.piste = null;
    if (g.spot) g.spot.intensity = 0;
  }

  _pickPisteForGroomer(g) {
    const G = this.groomLive; if (G) { const T = new Set(this.groomers.filter((o) => o !== g && o.piste).map((o) => o.piste.id)); let b = null, bd = 1e12; for (const p of this.pistes.values()) { if (T.has(p.id) || p.quality > 0.98 || p.length < 150 || p.diff === "freeride") continue; const m = p.points[p.points.length >> 1], d = (m.x - G.x) ** 2 + (m.z - G.z) ** 2; if (d < bd) { bd = d; b = p; } } return b; }
    const taken = new Set(this.groomers.filter((o) => o !== g && o.piste).map((o) => o.piste.id));
    const cands = [...this.pistes.values()].filter((p) => !taken.has(p.id) && p.diff !== "freeride" && !p._groomedTonight);
    if (!cands.length) return null;
    cands.sort((a, b) => a.quality - b.quality);
    return cands[0];
  }

  _updateGroomers(dt) {
    if (this.catNight) return;
    const nightTime = this.night > 0.55 && !(this.nightSkiing && this.hours < GAME.nightCloseHour && this.hours > 12);
    const GL = this.groomLive, active = GL ? GL.on : this.grooming.active && nightTime;
    if (!active) {
      for (const p of this.pistes.values()) p._groomedTonight = false;
    }
    for (const g of this.groomers) {
      g.beacon.visible = Math.sin(this.time * 9 + g.index) > 0;
      if (!active) {
        if (g.phase !== "parked") this._parkGroomer(g);
        continue;
      }
      if (!g.piste) {
        const p = this._pickPisteForGroomer(g);
        if (!p) { if (g.phase !== "parked") this._parkGroomer(g); continue; }
        g.piste = p;
        g.s = 0;
        g.phase = "up";
        g.lastIdx = p.points.length - 1; if (GL && !g.live) { g.live = true; g.phase = "down"; g.s = p.length * (0.15 + 0.35 * g.index); p.grooming = true; let q = 0; while (q < p.cum.length - 2 && p.cum[q + 1] < g.s) q++; g.lastIdx = q; }
      }
      const p = g.piste;
      const speed = GL ? GL.v : 9; // m/s (vizualno pospešeno)
      g.s += speed * dt;
      const L = p.length;
      // gor: od zadnje točke (spodaj) do prve (zgoraj); dol: od prve do zadnje → utrjuje
      let along;
      if (g.phase === "up") {
        along = L - g.s;
        if (g.s >= L) { g.phase = "down"; g.s = 0; p.grooming = true; along = 0; g.lastIdx = 0; }
      } else {
        along = g.s;
        if (g.s >= L) {
          p.grooming = false;
          p._groomedTonight = true; if (GL) p._nowDone = true;
          this.setPisteCondition(p.id, 1);
          if (typeof this.onPisteGroomed === "function") this.onPisteGroomed(p.id);
          g.piste = null;
          continue;
        }
      }
      along = clamp(along, 0, L);
      const cum = p.cum;
      let lo = 0, hi = cum.length - 1;
      while (hi - lo > 1) { const m = (lo + hi) >> 1; if (cum[m] < along) lo = m; else hi = m; }
      const a = p.points[lo], b = p.points[hi];
      const t = clamp((along - cum[lo]) / (cum[hi] - cum[lo] || 1), 0, 1);
      // vijuganje po širini proge (pasovi)
      const pass = Math.floor(along / Math.max(60, L / 4)) % 3;
      const lat = (pass - 1) * p.width * 0.28;
      let tx = b.x - a.x, tz = b.z - a.z;
      const tl = Math.hypot(tx, tz) || 1;
      tx /= tl; tz /= tl;
      const x = lerp(a.x, b.x, t) - tz * lat;
      const z = lerp(a.z, b.z, t) + tx * lat;
      const fwdX = g.phase === "up" ? -tx : tx, fwdZ = g.phase === "up" ? -tz : tz;
      const gr = grad(this.d, x, z, {});
      _v1.set(gr.nx, gr.ny, gr.nz).normalize();
      _v2.set(fwdX, 0, fwdZ);
      _v3.crossVectors(_v1, _v2).normalize();
      _v2.crossVectors(_v3, _v1).normalize();
      _m4.makeBasis(_v3, _v1, _v2);
      g.group.quaternion.setFromRotationMatrix(_m4);
      g.group.position.set(x, this.gy(x, z), z);
      if (g.phase === "down") {
        const idx = lo;
        if (idx !== g.lastIdx) { this._setGroomUpTo(p, g.lastIdx, idx); g.lastIdx = idx; }
      }
      // reflektor
      if (g.spot) {
        g.spot.intensity = (GL ? 420 : 1600) * this.night;
        _v3.set(0, 3.2, 2.6).applyQuaternion(g.group.quaternion).add(g.group.position);
        g.spot.position.copy(_v3);
        _v3.set(0, -1.5, 22).applyQuaternion(g.group.quaternion).add(g.group.position);
        g.spot.target.position.copy(_v3);
      }
      // sneg izza freze
      if (this.spray && Math.random() < 0.5) {
        _v3.set((Math.random() - 0.5) * 4, 0.6, -3.6).applyQuaternion(g.group.quaternion).add(g.group.position);
        this.spray.emit(_v3.x, _v3.y, _v3.z, (Math.random() - 0.5), 0.8, (Math.random() - 0.5), 1.2, 0.5, 1.2, 0.5, 1.5);
      }
    }
  }

  /* ---------------------------------------------------------------
     VIP HELIKOPTER
     --------------------------------------------------------------- */
  _createHelicopter() {
    const group = new THREE.Group();
    const body = new THREE.Mesh(heliGeo(0x1d2a3c, 0xe8c878), this.mats.vc); body.position.y = 1.85;
    body.castShadow = true;
    group.add(body);

    const rotor = new THREE.Mesh(heliRotor(), this.mats.vc);
    rotor.position.y = 3.98;
    group.add(rotor);
    const tail = new THREE.Mesh(mergeGeos([0, 1, 2].map((i) => PM(10, P(Box(0.03, 0.9, 0.08), 0x3b424a, 0, 0, 0, i * 1.047)))), this.mats.vc);
    tail.position.set(0.04, 2.63, -7.15);
    group.add(tail);
    const beacon = new THREE.Mesh(new THREE.SphereGeometry(0.12, 6, 4), this.mats.lampRed);
    beacon.position.set(0, 0.1, -2.0);
    group.add(beacon);
    this.root.add(group);
    this.helicopter = { group, rotor, tail, flight: null, spin: 0 };
    const pad = this.heliPads.find((p) => p.zone === "valley") || this.heliPads[0];
    if (pad) group.position.set(pad.x, pad.y, pad.z);
  }

  /** VIP let: dolina → vrh → nazaj (vrne false, če ni helipada) */
  launchHelicopter() {
    if (!this.helicopter || !this.heliPads.length) return false;
    if (this.helicopter.flight) return true;
    const valley = this.heliPads.find((p) => p.zone === "valley") || this.heliPads[0];
    let summit = this.heliPads.find((p) => p !== valley && p.zone === "summit") || this.heliPads.find((p) => p !== valley);
    if (!summit) {
      // brez drugega helipada: pristane na najvišji zgornji postaji
      const top = [...this.lifts.values()].sort((a, b) => b.B.y - a.B.y)[0];
      if (!top) return false;
      summit = { x: top.B.x + top.right.x * 25, z: top.B.z + top.right.z * 25, y: this.gy(top.B.x + top.right.x * 25, top.B.z + top.right.z * 25) + 0.5 };
    }
    const dur = GAME.vip.flightDurationSec || 22;
    this.helicopter.flight = { from: valley, to: summit, t: 0, dur, phase: "out", wait: 0 };
    return true;
  }

  _updateHelicopter(dt) {
    const H = this.helicopter;
    if (!H) return;
    const f = H.flight;
    const targetSpin = f ? 1 : 0;
    H.spin = lerp(H.spin, targetSpin, clamp(dt * 0.8, 0, 1));
    H.rotor.rotation.y += H.spin * dt * 38;
    H.tail.rotation.x += H.spin * dt * 60;
    if (!f) return;
    if (f.phase === "wait") {
      f.wait -= dt;
      if (f.wait <= 0) { const t = f.from; f.from = f.to; f.to = t; f.t = 0; f.phase = "back"; }
      return;
    }
    f.t += dt / f.dur;
    const t = clamp(f.t, 0, 1);
    const a = f.from, b = f.to;
    const cruise = Math.max(a.y, b.y) + 140;
    const climb = smoothstep(0, 0.18, t), descend = smoothstep(0.82, 1, t);
    const hz = smoothstep(0.1, 0.9, t);
    const x = lerp(a.x, b.x, hz), z = lerp(a.z, b.z, hz);
    let y = lerp(a.y, cruise, climb);
    y = lerp(y, b.y, descend);
    y = Math.max(y, this.gy(x, z) + 8 * (1 - descend) + 0.2);
    const yaw = Math.atan2(b.x - a.x, b.z - a.z);
    H.group.position.set(x, y, z);
    H.group.rotation.set(Math.sin(t * Math.PI) * 0.12, yaw, 0, "YXZ");
    if (t >= 1) {
      if (f.phase === "out") { f.phase = "wait"; f.wait = 6; }
      else H.flight = null;
    }
  }

  /* ---------------------------------------------------------------
     ČAS, VREME, NEBO
     --------------------------------------------------------------- */
  setTime(hours) {
    this.hours = ((hours % 24) + 24) % 24;
  }

  setWeather(id, intensity = 1) {
    this.weatherId = WEATHER[id] ? id : "sunny";
    this.weatherIntensity = clamp(intensity, 0, 1);
  }

  _sunVector(h) {
    const sunrise = 7.4, sunset = 16.9, noonElev = 26 * DEG;
    let elev, dayFrac;
    if (h >= sunrise && h <= sunset) {
      dayFrac = (h - sunrise) / (sunset - sunrise);
      elev = Math.sin(Math.PI * dayFrac) * noonElev;
    } else {
      const nightLen = 24 - (sunset - sunrise);
      const nf = ((h - sunset + 24) % 24) / nightLen;
      elev = -Math.sin(Math.PI * nf) * 42 * DEG;
      dayFrac = 1 + nf * (nightLen / (sunset - sunrise));
    }
    const az = (dayFrac - 0.5) * 2 * 62 * DEG;
    const hx = -Math.sin(az), hz = Math.cos(az);
    return { dir: new THREE.Vector3(hx * Math.cos(elev), Math.sin(elev), hz * Math.cos(elev)).normalize(), elevDeg: elev / DEG, hx, hz };
  }

  _palette(elevDeg) {
    const K = SKY_KEYS;
    if (elevDeg <= K[0].e) return K[0];
    if (elevDeg >= K[K.length - 1].e) return K[K.length - 1];
    let i = 0;
    while (i < K.length - 1 && K[i + 1].e < elevDeg) i++;
    const a = K[i], b = K[i + 1];
    const t = (elevDeg - a.e) / (b.e - a.e);
    if (!this._pal) this._pal = { top: new THREE.Color(), hor: new THREE.Color(), sun: new THREE.Color(), light: new THREE.Color(), hs: new THREE.Color(), hg: new THREE.Color(), fog: new THREE.Color() };
    const o = this._pal;
    for (const k of ["top", "hor", "sun", "light", "hs", "hg", "fog"]) o[k].copy(a[k]).lerp(b[k], t);
    o.li = lerp(a.li, b.li, t);
    o.hi = lerp(a.hi, b.hi, t);
    o.stars = lerp(a.stars, b.stars, t);
    o.exp = lerp(a.exp, b.exp, t);
    return o;
  }

  /** Naglavna svetilka smučarja ponoči (uporabi tretji reflektor ratrakov, da se senčilniki ne prevajajo znova) */
  _headlamp() {
    if (this.catNight) return;
    const l = this.groomerSpots && this.groomerSpots[2]; if (!l || SKI_FX.on.value < 0.5) { if (this._lampOn && l) { l.intensity = 0; l.decay = 2; l.angle = 0.6; l.penumbra = 0.55; this._lampOn = false; } return; }
    this._lampOn = true; l.intensity = 12 * this.night; l.decay = 0.6; l.angle = 0.72; l.penumbra = 1;
    this.camera.getWorldDirection(_v3); _v3.y = 0; _v3.normalize();
    l.position.copy(SKI_FX.ski.value); l.position.y += 1.95; l.position.addScaledVector(_v3, 0.55);
    l.target.position.copy(SKI_FX.ski.value).addScaledVector(_v3, 19); l.target.position.y -= 3.4; l.target.updateMatrixWorld();
  }

  _updateEnvironment(dt) {
    const sun = this._sunVector(this.hours);
    const pal = this._palette(sun.elevDeg);
    const W = WEATHER[this.weatherId] || WEATHER.sunny;
    const wi = this.weatherIntensity;
    const cloud = clamp(W.fog * wi * 1.15, 0, 0.9);
    this.night = smoothstep(2, -8, sun.elevDeg); this._headlamp();
    const N = this.night;

    // oblačnost: barve proti sivi
    const grayDay = _c.set(0xa9b3be), grayNight = _c2.set(0x0c111a);
    const gray = grayDay.lerp(grayNight, N);
    const top = pal.top.clone().lerp(gray, cloud * 0.85);
    const hor = pal.hor.clone().lerp(gray, cloud * 0.9);
    const fogC = pal.fog.clone().lerp(gray, cloud * 0.9);

    const su = this.sky.material.uniforms;
    su.uTop.value.copy(top);
    su.uHorizon.value.copy(hor);
    su.uGround.value.copy(fogC).multiplyScalar(0.85);
    su.uSunDir.value.copy(sun.dir); MATS.rot.value = 0.6258 - Math.atan2(sun.dir.z, sun.dir.x);
    su.uSunColor.value.copy(pal.sun);
    su.uSunVis.value = smoothstep(-2, 1, sun.elevDeg);
    const moon = _v1.set(-sun.hx * Math.cos(35 * DEG), Math.sin(35 * DEG), -sun.hz * Math.cos(35 * DEG)).normalize();
    su.uMoonDir.value.copy(moon);
    su.uStars.value = pal.stars;
    su.uCloud.value = cloud;
    su.uTime.value = this.time; su.uDay.value = smoothstep(-2, 10, sun.elevDeg);

    // svetloba: sonce podnevi, luna ponoči
    const useSun = sun.elevDeg > -3;
    let lightDir = useSun ? sun.dir : moon;
    this.sun.color.copy(pal.light);
    this.sun.intensity = pal.li * (1 - cloud * 0.72) * (useSun ? 1 : 0.9);
    this.hemi.color.copy(pal.hs).lerp(gray, cloud * 0.5);
    this.hemi.groundColor.copy(pal.hg);
    this.hemi.intensity = pal.hi * (1 + cloud * 0.25);
    if (this.panNight) this.panNight.value = N;
    this._updateGliders(N < 0.3 && cloud < 0.35 && sun.elevDeg > 6);
    if (this.cloudSea) {
      const day = this.dayNo || 0, k = (Math.sin(day * 12.9898 + 4.1) * 43758.5453) % 1, foggy = Math.abs(k) < 0.7 ? 1 : 0.45, u = this.cloudU;
      const o = foggy * (1 - smoothstep(11, 14.5, this.hours) * 0.85) * (1 - cloud * 0.4); u.uO.value = this.skiLook && this.liveClear && N < 0.5 ? Math.max(o, 0.96) : o; this.cloudSea.visible = u.uO.value > 0.12;
      u.uT.value = this.time; u.uSun.value.copy(sun.dir); u.uFog.value.copy(fogC);
      u.uLight.value.copy(pal.light).multiplyScalar(0.95 * (1 - N * 0.93)).lerp(gray, cloud * 0.4); u.uShade.value.copy(pal.hs).multiplyScalar(0.62 * (1 - N * 0.85));
    }

    // med smučanjem: nizko toplo sonce s strani, vijolično nebo v sencah
    const look = this.skiLook, lk = look ? clamp(1 - cloud * 0.8, 0, 1) * smoothstep(-2, 6, sun.elevDeg) : 0;
    su.uClr.value = 0; if (lk > 0.05) {
      lightDir = look.dir;
      this.sun.color.lerp(_c.set(0xfff0dc), 0.85 * lk);
      this.sun.intensity = lerp(this.sun.intensity, 3.95, lk);
      this.hemi.color.lerp(_c.set(0x9cbdf6), 0.85 * lk);
      this.hemi.groundColor.lerp(_c.set(0xa4b8e0), 0.8 * lk);
      this.hemi.intensity = lerp(this.hemi.intensity, 0.98, lk);
      if (this.terrainUniforms) this.terrainUniforms.uSunDirView.value.copy(lightDir).transformDirection(this.camera.matrixWorldInverse);
      fogC.lerp(_c.set(0xb9cdee), 0.7 * lk);
      su.uTop.value.lerp(_c.set(0x1549b0), 0.55 * lk); su.uHorizon.value.lerp(_c.set(0xb4cff2), 0.45 * lk);
      su.uClr.value = this.liveClear ? lk : 0; if (this.liveClear) { if (this.cloudU) { const c = this.cloudU; c.uFog.value.lerp(_c.set(0xbccce2), 0.8 * lk); c.uShade.value.multiplyScalar(1 - 0.3 * lk); c.uLight.value.multiplyScalar(1 - 0.12 * lk); } su.uTop.value.lerp(_c.set(0x08307f), 0.85 * lk); su.uHorizon.value.lerp(_c.set(0x7ea8dc), 0.75 * lk); }      // jasen dan nad meglo: temno modro nebo kot na Janezovih posnetkih
    }

    // tekma ob sončnem zahodu: sonce tik nad meglo, topla svetloba s strani, modre sence
    const dusk = su.uDusk.value = look && this.liveClear && this.liveDusk ? 1 : 0; if (dusk) {
      const D = this._dkD || (this._dkD = new THREE.Vector3()); D.set(sun.hx, 0.20, sun.hz).normalize(); lightDir = D; su.uClr.value = 1; if (this.terrainUniforms) this.terrainUniforms.uSunDirView.value.copy(D).transformDirection(this.camera.matrixWorldInverse);
      su.uSunColor.value.set(0xff8a3c); this.sun.color.set(0xffa868); this.sun.intensity = 2.7; this.hemi.color.set(0x7896e4); this.hemi.groundColor.set(0x7078a8); this.hemi.intensity = 0.80; fogC.set(0x77738f); su.uGround.value.set(0x6f6470); su.uHorizon.value.set(0xc07a5a);
      if (this.cloudU) { const c = this.cloudU; c.uFog.value.set(0xb58a78); c.uLight.value.set(0xe8b08a); c.uShade.value.set(0x5d5f86); }
    }

    if (this._relOn && RELIEF.on.value < 1) RELIEF.on.value = clamp((performance.now() - this._relT) / 900, 0, 1);
    // sence sledijo pogledu
    const target = this.controls ? this.controls.target : _v2.set(0, 0, 0);
    const camDist = this.camera.position.distanceTo(target);
    this.sun.shadow.normalBias = look ? 0.05 : 1.2;
    this.sun.shadow.bias = look ? -0.000012 : -0.0004;
    const ext = this.cameraOverride ? (this.sun.shadow.mapSize.x >= 2048 ? 84 : 62) : clamp(camDist * 0.9, 220, 2600);
    if (Math.abs(ext - this._shadowExtent) / this._shadowExtent > 0.12) {
      this._shadowExtent = ext;
      const sc = this.sun.shadow.camera;
      sc.left = -ext; sc.right = ext; sc.top = ext; sc.bottom = -ext;
      sc.updateProjectionMatrix();
    }
    // zaokroži na teksel (manj migetanja)
    const texel = (this._shadowExtent * 2) / this.sun.shadow.mapSize.x;
    // korak po oseh senčne slike, ne po osi sveta: robovi senc med vožnjo ne migotajo
    const L = this._shB || (this._shB = { d: new THREE.Vector3(), r: new THREE.Vector3(), u: new THREE.Vector3(), t: new THREE.Vector3() }); L.d.set(lightDir.x, Math.max(0.05, lightDir.y), lightDir.z).normalize(); L.r.set(0, 1, 0).cross(L.d).normalize(); L.u.crossVectors(L.d, L.r); L.t.copy(target);
    if (this.cameraOverride) { const c = this.camera.position, dx = target.x - c.x, dz = target.z - c.z, l = Math.hypot(dx, dz) || 1; L.t.x += dx / l * ext * 0.45; L.t.z += dz / l * ext * 0.45; }
    const sr = Math.round(L.t.dot(L.r) / texel) * texel, su2 = Math.round(L.t.dot(L.u) / texel) * texel, sd = L.t.dot(L.d); L.t.set(0, 0, 0).addScaledVector(L.r, sr).addScaledVector(L.u, su2).addScaledVector(L.d, sd);
    this.sun.target.position.copy(L.t); this.sun.position.copy(L.t).addScaledVector(L.d, 5000);
    this.sun.target.updateMatrixWorld();

    // megla
    const baseDensity = (look ? 0.000035 + 0.000062 * lk : 0.000035) + cloud * 0.00065 + (look ? (W.mist || 0) * wi : 0);   // gosta megla samo med smučanjem
    this.scene.fog.color.copy(fogC);
    this.scene.fog.density = lerp(this.scene.fog.density, baseDensity, clamp(dt * 1.5, 0, 1));

    // izpostavljenost, bloom
    if (this.renderer) this.renderer.toneMappingExposure = pal.exp * (1 - cloud * 0.08);
    if (this.bloomPass) {
      this.bloomPass.strength = (0.22 + N * 0.6) * (W.bloom !== undefined ? 0.6 + W.bloom * 0.4 : 1);
      this.bloomPass.threshold = lerp(look ? 2.1 : 1.02, 0.62, N);
      if (look && N < 0.3) this.bloomPass.strength = 0.1;
    }

    // nočne luči
    if (this.terrainUniforms) MATS.sky.value.copy(this.terrainUniforms.uSunCol.value).multiplyScalar(1 / Math.max(1, this.terrainUniforms.uSunCol.value.r)).multiplyScalar(1 - 0.9 * smoothstep(0.1, 0.8, N));
    this.mats.pane.emissiveIntensity = this.mats.window.emissiveIntensity = smoothstep(0.15, 0.7, N) * 1.9;
    if (this.glow) { this.glow.visible = N > 0.2; this.glow.material.uniforms.uK.value = smoothstep(0.2, 0.75, N); this.glow.material.uniforms.uH.value = this.renderer ? this.renderer.domElement.height : 800; }
    const lampsOn = smoothstep(0.35, 0.75, N);
    this.mats.lamp.emissiveIntensity = lampsOn * 6;
    this.mats.lampRed.emissiveIntensity = (0.6 + 0.4 * Math.sin(this.time * 4)) * (0.3 + lampsOn * 3);
    this.mats.lampAmber.emissiveIntensity = 5;
    this.mats.headlight.emissiveIntensity = lampsOn * 8;
    this.mats.cone.opacity = lampsOn * 0.07 * (this.nightSkiing ? 1 : 0.2);
    if (this.terrainMat) this.terrainMat.emissiveIntensity = lampsOn * 0.9;
    for (const p of this.pistes.values()) p.mat.emissiveIntensity = p.lit && this.nightSkiing ? lampsOn * 0.42 : 0;
    // lučke na reflektorjih prog le ob nočni smuki
    for (const p of this.pistes.values()) if (p.lights) p.lights.heads.material = this.nightSkiing ? this.mats.lamp : this.mats.window;

    // bleščice na snegu
    if (this.terrainUniforms) {
      _v3.copy(lightDir).transformDirection(this.camera.matrixWorldInverse);
      this.terrainUniforms.uSunDirView.value.copy(_v3);
      this.terrainUniforms.uSunCol.value.copy(pal.light).multiplyScalar(useSun ? 1 : 0.25);
      this.terrainUniforms.uGlitter.value = (1 - cloud) * (useSun ? smoothstep(-1, 6, sun.elevDeg) : 0.35);
    }

    // sneženje
    const snowAmt = this.opts.snowfall ? clamp((W.snowCm > 0 ? 0.35 + W.snowCm / 30 : 0) * wi, 0, 1) : 0, clearRace = look && this.liveClear;
    const sn = this.snow.material.uniforms;
    sn.uOpacity.value = clearRace ? 0 : lerp(sn.uOpacity.value, snowAmt * 0.9, clamp(dt * 0.8, 0, 1));
    sn.uTime.value = this.time;
    sn.uCam.value.copy(this.camera.position);
    const wind = (W.wind || 3) * 0.35;
    this.windX = wind * 0.9;
    this.windZ = wind * 0.4;
    sn.uWind.value.set(this.windX, this.windZ);
    sn.uFall.value = this.weatherId === "storm" ? 2.6 : 1.5;
    sn.uColor.value.setScalar(lerp(1, 0.35, N));
    this.snow.visible = sn.uOpacity.value > 0.01;
    // večja škatla, ko je kamera daleč
    const box = clamp(camDist * 0.6, 160, 900);
    sn.uBox.value.set(box, box * 0.65, box);
    sn.uSize.value = 0.22 * (box / 220);

    this.smoke.material.uniforms.uBright.value = lerp(1, 0.25, N);
    this.spray.material.uniforms.uBright.value = lerp(1, 0.35, N);

    if (this._nightDirty) this._paintNightMap();
  }

  /* ---------------------------------------------------------------
     DIM IN PRŠEC
     --------------------------------------------------------------- */
  _updateSmoke(dt) {
    const N = this.night;
    const emitOne = (e, rate, steam) => {
      e.acc += dt * rate;
      while (e.acc >= 1) {
        e.acc -= 1;
        this.smoke.emit(
          e.x + (Math.random() - 0.5) * 0.4, e.y, e.z + (Math.random() - 0.5) * 0.4,
          (Math.random() - 0.5) * 0.4, steam ? 0.9 : 1.6 + Math.random() * 0.6, (Math.random() - 0.5) * 0.4,
          steam ? 3.5 : 6 + Math.random() * 3, steam ? 1.4 : 1.2, steam ? 3 : 6, steam ? 0.35 : 0.45, -0.02
        );
      }
    };
    for (const b of this.buildings.values()) for (const e of b.emitters) emitOne(e, e.rate * (0.7 + N * 0.6), e.steam);
    if (this.villageSpots) {
      for (let i = 0; i < this.villageSpots.length; i += 2) {
        const s = this.villageSpots[i];
        if (s.smoke) emitOne(s.smoke, 1.2 + N * 0.8, false);
      }
    }
    this.smoke.update(dt, this.windX * 0.8, this.windZ * 0.8);
    this.spray.update(dt, this.windX * 0.3, this.windZ * 0.3);
  }

  /** Pršec snega (npr. za 3D smučanje): smer v = hitrost izmeta */
  spawnSpray(x, y, z, vx, vy, vz, count = 8, size = 0.5) {
    if (!this.spray) return;
    for (let i = 0; i < count; i++) {
      this.spray.emit(x, y, z,
        vx + (Math.random() - 0.5) * 2.5, vy + Math.random() * 1.5, vz + (Math.random() - 0.5) * 2.5,
        0.6 + Math.random() * 0.6, size, size * 1.6, 0.75, 6);
    }
  }

  /* ---------------------------------------------------------------
     PROMET
     --------------------------------------------------------------- */
  _updateTraffic(dt) {
    if (!this.traffic || !this.roadPath) return;
    const total = this.roadCum[this.roadCum.length - 1];
    const daytime = this.hours > 6.5 && this.hours < 20;
    const busy = clamp(0.25 + this.guests / 2500, 0, 1);
    const path = this.roadPath, cum = this.roadCum;
    for (let i = 0; i < this.trafficCars.length; i++) {
      const c = this.trafficCars[i];
      const active = daytime && i < Math.ceil(this.trafficCars.length * busy);
      if (!active) { this.traffic.setMatrixAt(i, _zero); continue; }
      c.s += c.speed * dt * c.dir;
      if (c.s > total) c.s -= total;
      if (c.s < 0) c.s += total;
      let lo = 0, hi = cum.length - 1;
      while (hi - lo > 1) { const m = (lo + hi) >> 1; if (cum[m] < c.s) lo = m; else hi = m; }
      const a = path[lo], b = path[hi];
      const t = clamp((c.s - cum[lo]) / (cum[hi] - cum[lo] || 1), 0, 1);
      let tx = b.x - a.x, tz = b.z - a.z;
      const tl = Math.hypot(tx, tz) || 1;
      tx /= tl; tz /= tl;
      const lane = 1.7 * c.dir;
      const x = lerp(a.x, b.x, t) - tz * lane, z = lerp(a.z, b.z, t) + tx * lane;
      const y = lerp(a.y, b.y, t);
      _q.setFromAxisAngle(_up, Math.atan2(tx * c.dir, tz * c.dir));
      _m4.compose(_v1.set(x, y, z), _q, _sc.set(1, 1, 1));
      if (this.traffic.instanceColor) this.traffic.getColorAt(i, _c); this.traffic.setMatrixAt(i, this._nearPut(2, _m4, _c) ? _zero : _m4);
    }
    this.traffic.instanceMatrix.needsUpdate = true;
  }

  /* ---------------------------------------------------------------
     GRADBENI NAČIN: parcele, duhovi, načrti
     --------------------------------------------------------------- */
  /** Prikaži gradbene parcele (null = skrij). highlight = id objekta za filter. */
  showPlots(plots, highlight) {
    if (this.plotMarkers) {
      this.root.remove(this.plotMarkers);
      this.plotMarkers.geometry.dispose();
      this.plotMarkers.material.dispose();
      this.plotMarkers = null;
    }
    if (!plots || !plots.length || !this.gy) return;
    const list = plots.filter((p) => !p.occupied);
    if (!list.length) return;
    const g = new THREE.RingGeometry(0.82, 1, 40);
    g.rotateX(-Math.PI / 2);
    const mat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.85, depthWrite: false, side: THREE.DoubleSide, fog: false });
    const im = new THREE.InstancedMesh(g, mat, list.length);
    list.forEach((p, i) => {
      const ok = !highlight || (p.allowed && p.allowed.includes(highlight));
      _m4.compose(_v1.set(p.x, this.gy(p.x, p.z) + 1.2, p.z), _q.identity(), _sc.set(p.r, 1, p.r));
      im.setMatrixAt(i, _m4);
      im.setColorAt(i, _c.set(ok ? 0x6ee7a8 : 0x6b7280));
    });
    im.instanceColor.needsUpdate = true;
    im.computeBoundingSphere();
    im.userData.plots = list;
    im.renderOrder = 5;
    this.plotMarkers = im;
    this.root.add(im);
  }

  clearGhost() {
    if (!this.ghost) return;
    this.root.remove(this.ghost);
    this.ghost.traverse((o) => { if (o.geometry) o.geometry.dispose(); });
    this.ghost = null;
  }

  _setGhost(obj) {
    this.clearGhost();
    this.ghost = obj;
    this.root.add(obj);
  }

  /** Predogled žičnice med gradnjo */
  ghostLift(a, b, typeId, valid) {
    if (!this.d) return;
    const plan = planLiftLine(this.d, a, b, typeId, { ignoreLimits: true });
    const mat = valid ? this.mats.ghostOk : this.mats.ghostBad;
    const group = new THREE.Group();
    const gy = this.gy;
    const parts = [];
    const vis = LIFT_TYPES[typeId].visual;
    const [w, h, dp] = vis.stationSize || [8, 5, 6];
    const yaw = Math.atan2(plan.top.x - plan.bottom.x, plan.top.z - plan.bottom.z);
    for (const s of [plan.bottom, plan.top]) {
      const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, dp), mat);
      m.position.set(s.x, gy(s.x, s.z) + h / 2, s.z);
      m.rotation.y = yaw;
      group.add(m);
    }
    for (const tw of plan.towers) parts.push(P(Box(0.8, tw.h, 0.8), 0xffffff, tw.x, gy(tw.x, tw.z) + tw.h / 2, tw.z));
    if (parts.length) group.add(new THREE.Mesh(mergeGeos(parts), mat));
    const pts = (plan.cable || []).map((c) => new THREE.Vector3(c.x, c.y, c.z));
    if (pts.length > 1) group.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), new THREE.LineBasicMaterial({ color: valid ? 0x6ee7a8 : 0xff6b6b })));
    this._setGhost(group);
    return plan;
  }

  /** Predogled proge (točke {x,z}) */
  ghostPiste(points, diff, valid, width = 35) {
    if (!this.gy || points.length < 2) { this.clearGhost(); return; }
    const gy = this.gy;
    const verts = [], idx = [];
    points.forEach((p, i) => {
      const a = points[Math.max(0, i - 1)], b = points[Math.min(points.length - 1, i + 1)];
      let tx = b.x - a.x, tz = b.z - a.z;
      const tl = Math.hypot(tx, tz) || 1;
      tx /= tl; tz /= tl;
      for (const s of [-1, 1]) {
        const x = p.x - tz * s * width * 0.5, z = p.z + tx * s * width * 0.5;
        verts.push(x, gy(x, z) + 0.8, z);
      }
      if (i > 0) { const b0 = (i - 1) * 2; idx.push(b0, b0 + 1, b0 + 2, b0 + 1, b0 + 3, b0 + 2); }
    });
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(verts, 3));
    g.setIndex(idx);
    const col = valid ? (DIFFICULTIES[diff] ? DIFFICULTIES[diff].color : "#3d8bff") : "#ff6b6b";
    const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: 0.5, depthWrite: false, side: THREE.DoubleSide }));
    m.renderOrder = 6;
    this._setGhost(m);
  }

  /** Predogled objekta */
  ghostBuilding(x, z, typeId, valid, variant, rot) {
    if (!this.d) return;
    const model = this._buildModel(typeId, variant, 1, { x, z, plot: null });
    if (!model) return;
    const mat = valid ? this.mats.ghostOk : this.mats.ghostBad;
    model.group.traverse((o) => { if (o.isMesh) { o.material = mat; o.castShadow = false; } });
    model.group.position.set(x, this.gy(x, z), z);
    if (rot !== undefined) model.group.rotation.y = rot;
    const pin = new THREE.Mesh(new THREE.ConeGeometry(5, 12, 20).rotateX(Math.PI), new THREE.MeshBasicMaterial({ color: valid ? 0xffc52e : 0xd3222e, fog: false })); pin.position.y = 34; model.group.add(pin);
    this._setGhost(model.group);
  }

  /** Načrti (neizgrajene žičnice/proge) kot črtkane črte; null = skrij */
  showBlueprints(data) {
    if (this.blueprints) {
      this.root.remove(this.blueprints);
      this.blueprints.traverse((o) => { if (o.geometry) o.geometry.dispose(); if (o.material) o.material.dispose(); });
      this.blueprints = null;
    }
    if (!data || !this.gy) return;
    const group = new THREE.Group();
    const gy = this.gy;
    for (const L of data.lifts || []) {
      const pts = [new THREE.Vector3(L.bottom.x, gy(L.bottom.x, L.bottom.z) + 12, L.bottom.z), new THREE.Vector3(L.top.x, gy(L.top.x, L.top.z) + 12, L.top.z)];
      const line = new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), new THREE.LineDashedMaterial({ color: 0xe8c878, dashSize: 14, gapSize: 9, transparent: true, opacity: 0.9 }));
      line.computeLineDistances();
      line.userData.pick = { type: "blueprintLift", id: L.id };
      group.add(line);
    }
    for (const p of data.pistes || []) {
      const pts = p.points.filter((_, i) => i % 2 === 0).map((q) => new THREE.Vector3(q.x, gy(q.x, q.z) + 2, q.z));
      if (pts.length < 2) continue;
      const col = DIFFICULTIES[p.diff] ? DIFFICULTIES[p.diff].color : "#3d8bff";
      const line = new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), new THREE.LineDashedMaterial({ color: p.diff === "black" ? "#cfd6e2" : col, dashSize: 10, gapSize: 8, transparent: true, opacity: 0.85 }));
      line.computeLineDistances();
      line.userData.pick = { type: "blueprintPiste", id: p.id };
      group.add(line);
    }
    if (data.plan) {
      // karta smučišča: široke barvne trase
      const strip = (pts, w, lift, color, opacity) => {
        const v = [], ix = [];
        pts.forEach((p, i) => {
          const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)];
          const l = Math.hypot(b.x - a.x, b.z - a.z) || 1, nx = -(b.z - a.z) / l, nz = (b.x - a.x) / l;
          for (const s of [-1, 1]) { const x = p.x + nx * s * w, z = p.z + nz * s * w; v.push(x, gy(x, z) + lift, z); }
          if (i) { const k = i * 2; ix.push(k - 2, k - 1, k, k - 1, k + 1, k); }
        });
        const g = new THREE.BufferGeometry();
        g.setAttribute("position", new THREE.Float32BufferAttribute(v, 3));
        g.setIndex(ix);
        const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color, transparent: true, opacity, side: THREE.DoubleSide, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -8 }));
        m.renderOrder = 3;
        group.add(m);
      };
      for (const p of data.pistes || []) {
        const c = p.diff === "black" ? "#20242c" : DIFFICULTIES[p.diff].color;
        strip(p.points, Math.max(2.5, p.width * 0.1), 1.6, c, 0.4);
      }
      for (const p of data.built || []) strip(p.points, 1.8, 1.4, p.diff === "black" ? "#20242c" : DIFFICULTIES[p.diff].color, 0.55);
    }
    this.blueprints = group;
    this.root.add(group);
  }

  /* ---------------------------------------------------------------
     IZBIRA (raycast) IN PROJEKCIJA
     --------------------------------------------------------------- */
  /** Vrne { type, id?, point:{x,y,z}, plot? } ali null */
  pick(clientX, clientY) {
    if (!this.renderer || !this.d) return null;
    const rect = this.renderer.domElement.getBoundingClientRect();
    const ndc = new THREE.Vector2(((clientX - rect.left) / rect.width) * 2 - 1, -((clientY - rect.top) / rect.height) * 2 + 1);
    const ray = new THREE.Raycaster();
    ray.setFromCamera(ndc, this.camera);
    // objekti
    const hits = ray.intersectObjects(this.pickables, true);
    for (const h of hits) {
      let o = h.object;
      while (o && !(o.userData && o.userData.pick && o.userData.pick.id !== undefined)) o = o.parent;
      if (o) return { ...o.userData.pick, point: { x: h.point.x, y: h.point.y, z: h.point.z } };
    }
    // teren
    const o = ray.ray.origin, d = ray.ray.direction;
    const t = raycastTerrain(this.d, o.x, o.y, o.z, d.x, d.y, d.z, this.camera.far);
    if (!t) return null;
    let plot = null;
    if (this.plotMarkers) {
      for (const p of this.plotMarkers.userData.plots) if (Math.hypot(p.x - t.x, p.z - t.z) <= p.r) { plot = p; break; }
    }
    const piste = this._pisteNear(t.x, t.z);
    return { type: plot ? "plot" : piste ? "piste" : "terrain", id: plot ? plot.id : piste ? piste.id : undefined, plot, point: { x: t.x, y: this.gy(t.x, t.z), z: t.z } };
  }

  _pisteNear(x, z) {
    for (const p of this.pistes.values()) {
      for (let i = 0; i < p.points.length; i += 2) {
        if (Math.hypot(p.points[i].x - x, p.points[i].z - z) < p.width * 0.5) return p;
      }
    }
    return null;
  }

  /** Svet → zaslon (px glede na kontejner). Vrne null, če je za kamero. */
  worldToScreen(x, y, z) {
    _v1.set(x, y, z).project(this.camera);
    if (_v1.z > 1) return null;
    const w = this.container.clientWidth, h = this.container.clientHeight;
    return { x: (_v1.x * 0.5 + 0.5) * w, y: (-_v1.y * 0.5 + 0.5) * h };
  }

  /* ---------------------------------------------------------------
     KAMERA
     --------------------------------------------------------------- */
  resetCamera() {
    const d = this.d;
    if (!d) return;
    const v = d.village || { x: 0, z: 0, y: d.minH };
    const L = [...this.lifts.values()][0];
    let tx = v.x, tz = v.z;
    if (d.lifts.length) {
      const l = d.lifts[0];
      tx = lerp(v.x, l.top.x, 0.45);
      tz = lerp(v.z, l.top.z, 0.45);
    }
    void L;
    if (d.map) { tx = d.map.camera.x; tz = d.map.camera.z; }
    const ty = this.gy(tx, tz);
    // kamera iz smeri doline, dvignjena
    const vd = d.valleyDir;
    const dist = d.map ? d.map.camera.dist : Math.min(d.sizeM * 0.55, 2600);
    const cx = tx + vd.x * dist * 0.8 + -vd.z * dist * 0.25;
    const cz = tz + vd.z * dist * 0.8 + vd.x * dist * 0.25;
    this.camera.position.set(cx, ty + dist * 0.55, cz);
    if (this.controls) {
      this.controls.target.set(tx, ty, tz);
      this.controls.update();
    } else this.camera.lookAt(tx, ty, tz);
  }

  /** Gladko premakni pogled na točko */
  focusOn(x, z, dist = 600, duration = 0.9, elev = 0) {
    if (!this.controls) return;
    const y = this.gy(x, z);
    const ctl = this.controls;
    const offset = this.camera.position.clone().sub(ctl.target).normalize().multiplyScalar(dist);
    if (offset.y < dist * 0.3) offset.y = dist * 0.45;
    if (elev) { const k = Math.hypot(offset.x, offset.z) || 1, f = (dist * Math.sqrt(1 - elev * elev)) / k; offset.set(offset.x * f, dist * elev, offset.z * f); }
    this._tween = {
      t: 0, dur: duration,
      fromT: ctl.target.clone(), toT: new THREE.Vector3(x, y, z),
      fromP: this.camera.position.clone(), toP: new THREE.Vector3(x, y, z).add(offset)
    };
  }

  /** 'orbit' | 'top' */
  setCameraMode(mode) {
    this.cameraMode = mode;
    if (!this.controls) return;
    const ctl = this.controls;
    if (mode === "top") {
      const dist = Math.max(900, this.camera.position.distanceTo(ctl.target));
      this._tween = { t: 0, dur: 0.8, fromT: ctl.target.clone(), toT: ctl.target.clone(), fromP: this.camera.position.clone(), toP: ctl.target.clone().add(new THREE.Vector3(0.01, dist, 0.01)) };
    } else {
      const dist = this.camera.position.distanceTo(ctl.target);
      const vd = this.d ? this.d.valleyDir : { x: 0, z: 1 };
      this._tween = { t: 0, dur: 0.8, fromT: ctl.target.clone(), toT: ctl.target.clone(), fromP: this.camera.position.clone(), toP: ctl.target.clone().add(new THREE.Vector3(vd.x * dist * 0.75, dist * 0.55, vd.z * dist * 0.75)) };
    }
  }

  /** Med 3D smučanjem kamero vodi ski modul */
  setCameraOverride(on) {
    this.cameraOverride = !!on;
    if (this.controls) this.controls.enabled = !on;
  }

  setControlsEnabled(on) {
    if (this.controls && !this.cameraOverride) this.controls.enabled = !!on;
  }

  _updateCamera(dt) {
    if (this.cameraOverride) {
      this.camera.near = 0.3;
      this.camera.updateProjectionMatrix();
      return;
    }
    const ctl = this.controls;
    if (!ctl) return;
    if (this._tween) {
      const tw = this._tween;
      tw.t += dt / tw.dur;
      const k = smoothstep(0, 1, Math.min(1, tw.t));
      ctl.target.lerpVectors(tw.fromT, tw.toT, k);
      this.camera.position.lerpVectors(tw.fromP, tw.toP, k);
      if (tw.t >= 1) this._tween = null;
    }
    if (this.d) {
      const lim = this.d.half * 0.98;
      ctl.target.x = clamp(ctl.target.x, -lim, lim);
      ctl.target.z = clamp(ctl.target.z, -lim, lim);
      const gyT = this.gy(ctl.target.x, ctl.target.z);
      ctl.target.y = lerp(ctl.target.y, gyT, clamp(dt * 4, 0, 1));
      // kamera ne sme pod teren
      const ground = this.gy(this.camera.position.x, this.camera.position.z);
      if (this.camera.position.y < ground + 8) this.camera.position.y = ground + 8;
    }
    ctl.update(dt);
    const dist = this.camera.position.distanceTo(ctl.target);
    const near = clamp(dist * 0.004, 0.5, 20);
    if (Math.abs(near - this.camera.near) > 0.2) {
      this.camera.near = near;
      this.camera.updateProjectionMatrix();
    }
  }

  /* ---------------------------------------------------------------
     KAKOVOST
     --------------------------------------------------------------- */
  async setQuality(q, rebuild = true) {
    const name = resolveQuality(q);
    const changedHeavy = !this.q || QUALITY[name].trees !== this.q.trees || QUALITY[name].terrainTex !== this.q.terrainTex;
    this.opts.quality = q;
    this.qualityName = name;
    this.q = QUALITY[name];
    if (!this.renderer) return;
    this._lite = false; this._panorama();
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, this.q.pixelRatio));
    this.renderer.shadowMap.enabled = this.q.shadowMap > 0 && this.opts.shadows;
    this.sun.castShadow = this.renderer.shadowMap.enabled;
    if (this.q.shadowMap) {
      this.sun.shadow.mapSize.set(this.q.shadowMap, this.q.shadowMap);
      if (this.sun.shadow.map) { this.sun.shadow.map.dispose(); this.sun.shadow.map = null; }
    }
    this._setupComposer();
    this._resize();
    if (changedHeavy && rebuild && this.d) {
      for (const t of [...(this.trees || []), ...(this.farTrees || [])]) this.root.remove(t);
      this._cards = null;
      await this._buildTrees();
    }
  }

  /** { shadows, bloom, snowfall } */
  setOptions(o) {
    Object.assign(this.opts, o);
    if (!this.renderer) return;
    if (o.shadows !== undefined) {
      this.renderer.shadowMap.enabled = this.q.shadowMap > 0 && this.opts.shadows;
      this.sun.castShadow = this.renderer.shadowMap.enabled;
      this.scene.traverse((m) => { if (m.material) m.material.needsUpdate = true; });
    }
    if (o.bloom !== undefined) this._setupComposer();
  }

  getStats() {
    if (!this.renderer) return null;
    const i = this.renderer.info;
    return { fps: this.fps, calls: i.render.calls, triangles: i.render.triangles, geometries: i.memory.geometries, textures: i.memory.textures, quality: this.qualityName, post: !!this.composer };
  }

  /* ---------------------------------------------------------------
     ZANKA
     --------------------------------------------------------------- */
  /** dt = realni čas v s; timeScale = hitrost simulacije (×1/×2/×3) */
  update(dt, timeScale = 1) {
    if (this.d) this._updateConstruction(dt);
    dt = Math.min(dt, 0.1);
    this.time += dt;
    const sdt = dt * timeScale;
    this._updateCamera(dt);
    this._updateEnvironment(dt);
    this.sky.position.copy(this.camera.position);
    this.sky.scale.setScalar(this.camera.far * 0.9);
    this._nearBegin(); for (const L of this.lifts.values()) this._updateLift(L, sdt);
    this._updateCrowd(sdt);
    this._updatePlaza(dt); this._updateLife(dt); this._updateSun(dt);
    this._nearParking(); this._updateParking(dt);
    this._updateGroomers(sdt); this._updateGuns(dt);
    this._updateHelicopter(dt);
    this._updateTraffic(sdt); this._nearEnd();
    this._updateSmoke(dt);
    if (this.plotMarkers) this.plotMarkers.material.opacity = 0.55 + 0.35 * Math.sin(this.time * 3);
    { const c = this.camera.position, l = this._trP || (this._trP = new THREE.Vector3(1e9, 0, 0)); if (l.distanceToSquared(c) > 900) this._trN = 0; if ((this._trN || 0) % 20 === 0) l.copy(c); }      // skok kamere: takoj osveži podrobnosti
    if ((this._trN = (this._trN || 0) + 1) % 20 === 1) { const on = SKI_FX.on.value > 0.5, c = this.camera.position; for (const m of this.terrainTiles || []) { const b = m.geometry.boundingSphere, ds = b.center.distanceTo(c) - b.radius, far = !on ? (ds > 1100 ? 1 : 0) : ds > (this._lite ? 1000 : 2400) ? 2 : ds > (this._lite ? 260 : 420) ? 1 : 0; if (m.geometry.index !== m.userData.ix[far]) m.geometry.setIndex(m.userData.ix[far]); } for (const m of this.trees || []) { const b = m.boundingSphere; m.visible = !on || !b || Math.hypot(b.center.x - c.x, b.center.z - c.z) < 800 + b.radius; } }      // posamezne podrobne smreke v daljavi zakrije gozdna masa
    if (this._trN % 20 === 1) {
      this._updateProps();
      this._hideTick(SKI_FX.on.value > 0.5, this.camera.position);
      const on = SKI_FX.on.value > 0.5, c = this.camera.position, L = this._lite;
      for (const m of this.farTrees || []) { const b = m.boundingSphere, n = m.userData.n, e = Math.hypot(b.center.x - c.x, b.center.z - c.z) - b.radius; m.count = L && on ? Math.ceil(n * (e > 1500 ? 0.4 : e > 500 ? 0.6 : 1)) : n; m.castShadow = this.q.shadowMap > 0 && !(L && on); }
      if (this.plaza && this.plaza.sets) { const far = on && Math.hypot(PLZ.x - c.x, PLZ.z - c.z) > (L ? 420 : 800); for (const q of this.plaza.sets) q.b.layers.mask = q.h.layers.mask = far ? 0 : 1; }
    }
    // FPS (po pravi uri, da počasen telefon ne skrije težave)
    { const now = performance.now(); this._fpsAcc += Math.min(1, (now - (this._fpsLast || now)) / 1000); this._fpsLast = now; }
    this._fpsFrames++;
    if (this._fpsAcc >= 1) {
      this.fps = Math.round(this._fpsFrames / this._fpsAcc);
      this._fpsAcc = 0;
      this._fpsFrames = 0;
      if (this.fps < 5 || (typeof document !== "undefined" && document.hidden)) this._slow = 0;      // okno v ozadju ali zatik: to ni merilo za napravo
      else if (this.skiFocus && this.renderer) {            // smučanje mora teči gladko: najprej ločljivost, nato bleščanje in sence
        this._slow = this.fps < 42 ? (this._slow || 0) + 1 : 0;
        this._rideT = (this._rideT || 0) + 1;      // med vožnjo naj bo slika stalna: prilagajanje samo na začetku ali v sili
        if (this._slow >= (this.fps < 24 ? 1 : 2) && (this._rideT < (this._cal ? 0 : 12) || (this.fps < 24 && this._slow > 3))) {
          if (this._gfxStep()) this._saveGfx();
          this._slow = this.fps < 24 ? 0 : -1;
        }
      } else if ((this._rideT = 0) || (this.opts.quality === "auto" && this.renderer)) {
        if (this.fps < 28) this._lowFpsTime++;
        else this._lowFpsTime = Math.max(0, this._lowFpsTime - 1);
        if (this._lowFpsTime >= 3) {
          const pr = this.renderer.getPixelRatio();
          if (pr > 1) {
            this.renderer.setPixelRatio(Math.max(1, pr - 0.25));
            this._resize();
          }
          this._lowFpsTime = 0;
        }
      }
    }
  }

  render() {
    if (!this.renderer) return;
    if (this.composer) {
      try {
        if (this.film) { this.film.rush.value = SKI_FX.on.value > 0.5 ? this.rush || 0 : 0; this.film.asp.value = this.camera.aspect; } if (this.taa) this.taa.begin(SKI_FX.on.value > 0.5 ? SKI_FX.ski.value : null); this.composer.render(); if (this.taa) this.taa.end();
        return;
      } catch (e) {
        console.warn("[world3d] Composer napaka – preklapljam na navaden renderer.", e);
        this.composer = null;
      }
    }
    this.renderer.render(this.scene, this.camera);
  }

  frame(dt, timeScale = 1) {
    this.update(dt, timeScale);
    this.render();
  }

  /** Lastna RAF zanka: cb(dt) se pokliče pred upodabljanjem in vrne timeScale */
  start(cb) {
    if (this._running) return;
    this._running = true;
    let last = performance.now();
    const loop = (now) => {
      if (!this._running) return;
      const dt = Math.min(0.1, (now - last) / 1000);
      last = now;
      let ts = 1;
      if (cb) { const r = cb(dt); if (typeof r === "number") ts = r; }
      this.frame(dt, ts);
      this._raf = requestAnimationFrame(loop);
    };
    this._raf = requestAnimationFrame(loop);
  }

  stop() {
    this._running = false;
    if (this._raf) cancelAnimationFrame(this._raf);
  }

  dispose() {
    this.stop();
    this._clearWorld();
    if (this._ro) this._ro.disconnect();
    window.removeEventListener("resize", this._resize);
    for (const t of Object.values(this.tex)) {
      if (t && t.dispose) t.dispose();
      if (t && t.map) { t.map.dispose(); t.normal.dispose(); }
    }
    for (const m of Object.values(this.mats)) if (m.dispose) m.dispose();
    if (this.controls && this.controls.dispose) this.controls.dispose();
    if (this.composer) this.composer.dispose && this.composer.dispose();
    if (this.renderer) {
      this.renderer.dispose();
      if (this.renderer.domElement.parentNode) this.renderer.domElement.parentNode.removeChild(this.renderer.domElement);
    }
  }
}

/* =====================================================================
   9. REZERVNE KONTROLE (če OrbitControls ni na voljo)
   ===================================================================== */
class FallbackControls {
  constructor(camera, dom) {
    this.camera = camera;
    this.dom = dom;
    this.target = new THREE.Vector3();
    this.enabled = true;
    this.minDistance = 25;
    this.maxDistance = 12000;
    this.maxPolarAngle = 1.45;
    this._sph = new THREE.Spherical(3000, 1.0, 0);
    this._pointers = new Map();
    this._pinch = 0;
    this._synced = false;
    const down = (e) => {
      if (!this.enabled) return;
      dom.setPointerCapture(e.pointerId);
      this._pointers.set(e.pointerId, { x: e.clientX, y: e.clientY, button: e.button });
    };
    const move = (e) => {
      if (!this.enabled || !this._pointers.has(e.pointerId)) return;
      const p = this._pointers.get(e.pointerId);
      const dx = e.clientX - p.x, dy = e.clientY - p.y;
      p.x = e.clientX; p.y = e.clientY;
      if (this._pointers.size === 1) {
        if (p.button === 2 || e.shiftKey) this._pan(dx, dy);
        else {
          this._sph.theta -= dx * 0.005;
          this._sph.phi = clamp(this._sph.phi - dy * 0.005, 0.05, this.maxPolarAngle);
        }
      } else if (this._pointers.size === 2) {
        const pts = [...this._pointers.values()];
        const dist = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
        if (this._pinch) this._zoom(this._pinch / dist);
        this._pinch = dist;
        this._pan(dx * 0.5, dy * 0.5);
      }
    };
    const up = (e) => { this._pointers.delete(e.pointerId); if (this._pointers.size < 2) this._pinch = 0; };
    const wheel = (e) => { if (!this.enabled) return; e.preventDefault(); this._zoom(e.deltaY > 0 ? 1.1 : 0.9); };
    dom.addEventListener("pointerdown", down);
    dom.addEventListener("pointermove", move);
    dom.addEventListener("pointerup", up);
    dom.addEventListener("pointercancel", up);
    dom.addEventListener("wheel", wheel, { passive: false });
    dom.addEventListener("contextmenu", (e) => e.preventDefault());
    this._handlers = { down, move, up, wheel };
  }
  _zoom(f) { this._sph.radius = clamp(this._sph.radius * f, this.minDistance, this.maxDistance); }
  _pan(dx, dy) {
    const s = this._sph.radius * 0.0015;
    const th = this._sph.theta;
    this.target.x -= (Math.cos(th) * dx + Math.sin(th) * dy) * s;
    this.target.z -= (-Math.sin(th) * dx + Math.cos(th) * dy) * s;
  }
  update() {
    if (!this._synced) {
      this._sph.setFromVector3(_v1.copy(this.camera.position).sub(this.target));
      this._synced = true;
    }
    this._sph.radius = clamp(this._sph.radius, this.minDistance, this.maxDistance);
    _v1.setFromSpherical(this._sph);
    this.camera.position.copy(this.target).add(_v1);
    this.camera.lookAt(this.target);
    this._syncFromCamera = false;
  }
  dispose() {
    const h = this._handlers;
    this.dom.removeEventListener("pointerdown", h.down);
    this.dom.removeEventListener("pointermove", h.move);
    this.dom.removeEventListener("pointerup", h.up);
    this.dom.removeEventListener("pointercancel", h.up);
    this.dom.removeEventListener("wheel", h.wheel);
  }
}

/* @WORLD_BUILD@ */

return { RELIEF_GLSL, reliefU, reliefAt, QUALITY, resolveQuality, World3D, SKI_FX, PLZ, plzK, plzAt, CLINIC };
})();

