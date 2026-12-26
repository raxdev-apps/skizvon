const __terrain = (() => {
/* =====================================================================
   ALPINE TYCOON 3.0 — terrain.js
   Teren, resnični podatki in proceduralni fallback
   ---------------------------------------------------------------------
   KOORDINATNI SISTEM (lokalni, v metrih):
     x  = vzhod  (+x proti vzhodu)
     z  = jug    (+z proti jugu, sever je −z  → ujema se s Three.js)
     y  = absolutna nadmorska višina v metrih
   Središče (0,0) = resort.center. Območje je kvadrat [−half, +half]².

   GLAVNI API:
     loadTerrain(resortId, opts)  → Promise<TerrainData d>
     hM(d, x, z)                  → višina v metrih (bilinearno)
     grad(d, x, z, out?)          → { gx, gz, slope, angle, nx, ny, nz, downX, downZ }
     raycastTerrain(d, o, dir)    → zadetek žarka (za gradnjo / izbiro)
     planLiftLine(d, a, b, type)  → veljavnost trase + stebri
     snapPath(d, pts) / pathStats(d, pts) / classifyDifficulty()
     surfaceAt(d, x, z) / forestDensity(d, x, z) / sectorAt(d, y)
     latLonToLocal / localToLatLon
     rebuildMasks(d)              → po gradnji nove proge

   Žičnice in proge v d.lifts / d.pistes so NAČRTI (resnični iz OSM ali
   proceduralni). Kaj je že zgrajeno, odloči state.js (polje starter).
   ===================================================================== */

const { DATA_SOURCES, OSM_MAP, DIFFICULTIES, LIFT_TYPES, BUILDINGS, INFRASTRUCTURE, SECTORS, RESORT_BY_ID, RESORTS } = __data;

const TERRAIN_VERSION = 3;

const TOPO_URL = "https://server.arcgisonline.com/ArcGIS/rest/services/World_Topo_Map/MapServer/tile/{z}/{y}/{x}";
const TILE = 256;

/* =====================================================================
   1. MATEMATIČNI POMOČNIKI
   ===================================================================== */
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const lerp = (a, b, t) => a + (b - a) * t;
const smoothstep = (e0, e1, x) => {
  const t = clamp((x - e0) / (e1 - e0), 0, 1);
  return t * t * (3 - 2 * t);
};
const DEG = 180 / Math.PI;

/** Deterministični PRNG (mulberry32) */
function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** 2D simplex noise (Gustavson), seeded → vrne funkcijo (x, y) → [−1, 1] */
function makeSimplex(rng) {
  const p = new Uint8Array(256);
  for (let i = 0; i < 256; i++) p[i] = i;
  for (let i = 255; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    const t = p[i]; p[i] = p[j]; p[j] = t;
  }
  const perm = new Uint8Array(512);
  for (let i = 0; i < 512; i++) perm[i] = p[i & 255];
  const GX = [1, -1, 1, -1, 1, -1, 0, 0];
  const GY = [1, 1, -1, -1, 0, 0, 1, -1];
  const F2 = 0.5 * (Math.sqrt(3) - 1);
  const G2 = (3 - Math.sqrt(3)) / 6;
  return function (xin, yin) {
    const s = (xin + yin) * F2;
    const i = Math.floor(xin + s);
    const j = Math.floor(yin + s);
    const t = (i + j) * G2;
    const x0 = xin - (i - t);
    const y0 = yin - (j - t);
    const i1 = x0 > y0 ? 1 : 0;
    const j1 = x0 > y0 ? 0 : 1;
    const x1 = x0 - i1 + G2;
    const y1 = y0 - j1 + G2;
    const x2 = x0 - 1 + 2 * G2;
    const y2 = y0 - 1 + 2 * G2;
    const ii = i & 255;
    const jj = j & 255;
    let n0 = 0, n1 = 0, n2 = 0;
    let t0 = 0.5 - x0 * x0 - y0 * y0;
    if (t0 > 0) { t0 *= t0; const g = perm[ii + perm[jj]] & 7; n0 = t0 * t0 * (GX[g] * x0 + GY[g] * y0); }
    let t1 = 0.5 - x1 * x1 - y1 * y1;
    if (t1 > 0) { t1 *= t1; const g = perm[ii + i1 + perm[jj + j1]] & 7; n1 = t1 * t1 * (GX[g] * x1 + GY[g] * y1); }
    let t2 = 0.5 - x2 * x2 - y2 * y2;
    if (t2 > 0) { t2 *= t2; const g = perm[ii + 1 + perm[jj + 1]] & 7; n2 = t2 * t2 * (GX[g] * x2 + GY[g] * y2); }
    return 70 * (n0 + n1 + n2);
  };
}

/** fBm → približno [−1, 1] */
function fbm(noise, x, y, oct = 5, lac = 2.0, gain = 0.5) {
  let sum = 0, amp = 1, freq = 1, norm = 0;
  for (let o = 0; o < oct; o++) {
    sum += amp * noise(x * freq, y * freq);
    norm += amp;
    amp *= gain;
    freq *= lac;
  }
  return sum / norm;
}

/** Ridged multifractal → [0, 1] (ostri alpski grebeni) */
function ridged(noise, x, y, oct = 6, lac = 2.05, gain = 0.5) {
  let sum = 0, amp = 0.5, freq = 1, weight = 1, norm = 0;
  for (let o = 0; o < oct; o++) {
    let n = 1 - Math.abs(noise(x * freq, y * freq));
    n *= n;
    n *= weight;
    weight = clamp(n * 2, 0, 1);
    sum += n * amp;
    norm += amp;
    freq *= lac;
    amp *= gain;
  }
  return sum / norm;
}

const nextFrame = () => new Promise((r) => setTimeout(r, 0));

/* ---------- geometrija ---------- */
function distPointSeg(px, pz, ax, az, bx, bz) {
  const dx = bx - ax, dz = bz - az;
  const l2 = dx * dx + dz * dz;
  let t = l2 > 0 ? ((px - ax) * dx + (pz - az) * dz) / l2 : 0;
  t = clamp(t, 0, 1);
  const cx = ax + dx * t, cz = az + dz * t;
  return Math.hypot(px - cx, pz - cz);
}

function distToPolyline(px, pz, pts) {
  let best = Infinity;
  for (let i = 0; i < pts.length - 1; i++) {
    const a = pts[i], b = pts[i + 1];
    const d = distPointSeg(px, pz, a.x, a.z, b.x, b.z);
    if (d < best) best = d;
  }
  if (pts.length === 1) best = Math.hypot(px - pts[0].x, pz - pts[0].z);
  return best;
}

function segIntersect(ax, az, bx, bz, cx, cz, dx, dz) {
  const d1x = bx - ax, d1z = bz - az, d2x = dx - cx, d2z = dz - cz;
  const den = d1x * d2z - d1z * d2x;
  if (Math.abs(den) < 1e-9) return false;
  const t = ((cx - ax) * d2z - (cz - az) * d2x) / den;
  const u = ((cx - ax) * d1z - (cz - az) * d1x) / den;
  return t > 0 && t < 1 && u > 0 && u < 1;
}

function polylineLength(pts) {
  let L = 0;
  for (let i = 1; i < pts.length; i++) L += Math.hypot(pts[i].x - pts[i - 1].x, pts[i].z - pts[i - 1].z);
  return L;
}

/** Chaikin glajenje (ohrani krajišči) */
function chaikin(pts, iterations = 2) {
  let p = pts;
  for (let it = 0; it < iterations; it++) {
    if (p.length < 3) return p;
    const out = [p[0]];
    for (let i = 0; i < p.length - 1; i++) {
      const a = p[i], b = p[i + 1];
      out.push({ x: a.x * 0.75 + b.x * 0.25, z: a.z * 0.75 + b.z * 0.25 });
      out.push({ x: a.x * 0.25 + b.x * 0.75, z: a.z * 0.25 + b.z * 0.75 });
    }
    out.push(p[p.length - 1]);
    p = out;
  }
  return p;
}

/** Enakomerno prevzorčenje poti po XZ */
function resamplePath(pts, step) {
  if (pts.length < 2) return pts.map((p) => ({ x: p.x, z: p.z }));
  const out = [{ x: pts[0].x, z: pts[0].z }];
  let carry = 0;
  for (let i = 0; i < pts.length - 1; i++) {
    const a = pts[i], b = pts[i + 1];
    const segLen = Math.hypot(b.x - a.x, b.z - a.z);
    if (segLen < 1e-6) continue;
    let pos = step - carry;
    while (pos <= segLen) {
      const t = pos / segLen;
      out.push({ x: a.x + (b.x - a.x) * t, z: a.z + (b.z - a.z) * t });
      pos += step;
    }
    carry = segLen - (pos - step);
  }
  const last = pts[pts.length - 1];
  const tail = out[out.length - 1];
  if (Math.hypot(last.x - tail.x, last.z - tail.z) > step * 0.3) out.push({ x: last.x, z: last.z });
  else { tail.x = last.x; tail.z = last.z; }
  return out;
}

/** Liang–Barsky obrez daljice na kvadrat [−lim, lim]² */
function clipSegment(ax, az, bx, bz, lim) {
  let t0 = 0, t1 = 1;
  const dx = bx - ax, dz = bz - az;
  const p = [-dx, dx, -dz, dz];
  const q = [ax + lim, lim - ax, az + lim, lim - az];
  for (let i = 0; i < 4; i++) {
    if (Math.abs(p[i]) < 1e-12) {
      if (q[i] < 0) return null;
    } else {
      const r = q[i] / p[i];
      if (p[i] < 0) { if (r > t1) return null; if (r > t0) t0 = r; }
      else { if (r < t0) return null; if (r < t1) t1 = r; }
    }
  }
  return [{ x: ax + dx * t0, z: az + dz * t0 }, { x: ax + dx * t1, z: az + dz * t1 }];
}

/** Razreže polilinijo na dele znotraj kvadrata */
function clipPolyline(pts, lim) {
  const segments = [];
  let cur = [];
  for (let i = 0; i < pts.length - 1; i++) {
    const a = pts[i], b = pts[i + 1];
    const c = clipSegment(a.x, a.z, b.x, b.z, lim);
    if (!c) {
      if (cur.length > 1) segments.push(cur);
      cur = [];
      continue;
    }
    if (cur.length === 0) cur.push(c[0]);
    else {
      const last = cur[cur.length - 1];
      if (Math.hypot(last.x - c[0].x, last.z - c[0].z) > 0.5) {
        if (cur.length > 1) segments.push(cur);
        cur = [c[0]];
      }
    }
    cur.push(c[1]);
    const bInside = Math.abs(b.x) <= lim && Math.abs(b.z) <= lim;
    if (!bInside) {
      if (cur.length > 1) segments.push(cur);
      cur = [];
    }
  }
  if (cur.length > 1) segments.push(cur);
  return segments;
}

/* =====================================================================
   2. GEOGRAFIJA IN PLOŠČICE
   ===================================================================== */
function metersPerDeg(latDeg) {
  const φ = latDeg / DEG;
  return {
    lat: 111132.92 - 559.82 * Math.cos(2 * φ) + 1.175 * Math.cos(4 * φ) - 0.0023 * Math.cos(6 * φ),
    lon: 111412.84 * Math.cos(φ) - 93.5 * Math.cos(3 * φ) + 0.118 * Math.cos(5 * φ)
  };
}

function latLonToLocal(d, lat, lon) {
  return { x: (lon - d.origin.lon) * d.mPerDegLon, z: -(lat - d.origin.lat) * d.mPerDegLat };
}

function localToLatLon(d, x, z) {
  return { lat: d.origin.lat - z / d.mPerDegLat, lon: d.origin.lon + x / d.mPerDegLon };
}

const lon2tileX = (lon, z) => ((lon + 180) / 360) * Math.pow(2, z);
const lat2tileY = (lat, z) => {
  const r = lat / DEG;
  return ((1 - Math.log(Math.tan(r) + 1 / Math.cos(r)) / Math.PI) / 2) * Math.pow(2, z);
};

function tileRange(bbox, z) {
  const x0 = Math.floor(lon2tileX(bbox.west, z));
  const x1 = Math.floor(lon2tileX(bbox.east, z));
  const y0 = Math.floor(lat2tileY(bbox.north, z));
  const y1 = Math.floor(lat2tileY(bbox.south, z));
  return { z, x0, x1, y0, y1, nx: x1 - x0 + 1, ny: y1 - y0 + 1, count: (x1 - x0 + 1) * (y1 - y0 + 1) };
}

function makeCanvas(w, h) {
  if (typeof OffscreenCanvas !== "undefined") return new OffscreenCanvas(w, h);
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  return c;
}

/* =====================================================================
   3. MREŽA: fetch s časovno omejitvijo, Cache API, slike
   ===================================================================== */
async function fetchWithTimeout(url, init, timeoutMs) {
  const ctrl = typeof AbortController !== "undefined" ? new AbortController() : null;
  const timer = ctrl ? setTimeout(() => ctrl.abort(), timeoutMs) : null;
  try {
    return await fetch(url, { ...(init || {}), signal: ctrl ? ctrl.signal : undefined });
  } finally {
    if (timer) clearTimeout(timer);
  }
}

let cachePromise = null;
function getCache() {
  if (typeof caches === "undefined") return Promise.resolve(null);
  if (!cachePromise) cachePromise = caches.open(DATA_SOURCES.cacheName).catch(() => null);
  return cachePromise;
}

async function cachedFetch(url, timeoutMs) {
  const cache = await getCache();
  if (cache) {
    try {
      const hit = await cache.match(url);
      if (hit) {
        const date = Date.parse(hit.headers.get("date") || "");
        const maxAge = DATA_SOURCES.cacheMaxAgeDays * 86400000;
        if (!date || Date.now() - date < maxAge) return hit;
      }
    } catch (e) { /* ignoriraj */ }
  }
  const res = await fetchWithTimeout(url, { mode: "cors" }, timeoutMs);
  if (cache && res.ok) {
    try { await cache.put(url, res.clone()); } catch (e) { /* kvota */ }
  }
  return res;
}

async function fetchImage(url, timeoutMs, raw) {
  const res = await cachedFetch(url, timeoutMs);
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const blob = await res.blob();
  if (typeof createImageBitmap === "function") {
    return raw
      ? createImageBitmap(blob, { colorSpaceConversion: "none", premultiplyAlpha: "none" })
      : createImageBitmap(blob);
  }
  return new Promise((resolve, reject) => {
    const img = new Image();
    const u = URL.createObjectURL(blob);
    img.onload = () => { URL.revokeObjectURL(u); resolve(img); };
    img.onerror = (e) => { URL.revokeObjectURL(u); reject(e); };
    img.src = u;
  });
}

async function mapLimit(items, limit, fn) {
  let idx = 0;
  const workers = new Array(Math.min(limit, items.length)).fill(0).map(async () => {
    while (idx < items.length) {
      const my = idx++;
      await fn(items[my], my);
    }
  });
  await Promise.all(workers);
}

/** Sestavi mozaik ploščic v canvas */
async function fetchMosaic(urlTpl, range, timeoutMs, onP, opt) {
  const { maxMissingFrac = 0, fill = null, raw = false } = opt || {};
  const canvas = makeCanvas(range.nx * TILE, range.ny * TILE);
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  if (fill) { ctx.fillStyle = fill; ctx.fillRect(0, 0, canvas.width, canvas.height); }
  const jobs = [];
  for (let ty = range.y0; ty <= range.y1; ty++) {
    for (let tx = range.x0; tx <= range.x1; tx++) jobs.push({ tx, ty });
  }
  let done = 0, failed = 0;
  await mapLimit(jobs, 6, async (job) => {
    const url = urlTpl.replace("{z}", range.z).replace("{x}", job.tx).replace("{y}", job.ty);
    try {
      const img = await fetchImage(url, timeoutMs, raw);
      ctx.drawImage(img, (job.tx - range.x0) * TILE, (job.ty - range.y0) * TILE, TILE, TILE);
      if (img.close) img.close();
    } catch (e) {
      failed++;
    }
    done++;
    if (onP) onP(done / jobs.length);
  });
  if (failed / jobs.length > maxMissingFrac) throw new Error(`Manjka ${failed}/${jobs.length} ploščic`);
  return canvas;
}

/* =====================================================================
   4. PODATKOVNI OBJEKT TERENA
   ===================================================================== */
function aspectVec(aspect) {
  // smer, v katero je obrnjeno pobočje (proti dolini)
  const s = Math.SQRT1_2;
  switch (aspect) {
    case "N": return { x: 0, z: -1 };
    case "S": return { x: 0, z: 1 };
    case "E": return { x: 1, z: 0 };
    case "W": return { x: -1, z: 0 };
    case "NE": return { x: s, z: -s };
    case "NW": return { x: -s, z: -s };
    case "SE": return { x: s, z: s };
    case "SW": return { x: -s, z: s };
    default: return { x: 0, z: 1 }; // radial → vas na jugu
  }
}

function createTerrainData(resort, resolution) {
  const N = clamp(resolution | 0, 64, 1024) + 1;
  const half = resort.radiusKm * 1000;
  const sizeM = half * 2;
  const lat0 = resort.center.lat;
  const lon0 = resort.center.lon;
  const m = metersPerDeg(lat0);
  const dLat = half / m.lat;
  const dLon = half / m.lon;
  const P = resort.procedural || {};
  const d = {
    version: TERRAIN_VERSION,
    resort,
    id: resort.id,
    N,
    half,
    sizeM,
    cell: sizeM / (N - 1),
    origin: { lat: lat0, lon: lon0 },
    mPerDegLat: m.lat,
    mPerDegLon: m.lon,
    bbox: { south: lat0 - dLat, north: lat0 + dLat, west: lon0 - dLon, east: lon0 + dLon },
    heights: new Float32Array(N * N),
    minH: 0,
    maxH: 0,
    source: "procedural",          // 'real' | 'procedural'
    layoutSource: "procedural",    // 'osm' | 'procedural' | 'mixed'
    imagery: null,                 // { canvas, type, size, zoom }
    ski: { base: resort.elevation.base, top: resort.elevation.top },
    forestLine: P.forestLine || 1700,
    glacierLine: P.glacierLine || (resort.features && resort.features.glacier ? resort.elevation.top - 350 : null),
    valleyDir: aspectVec(P.mainAspect),
    lifts: [],
    pistes: [],
    junctions: [],
    plots: [],
    village: null,
    lake: null,
    masks: null,
    hints: {},
    peaks: []
  };
  d.peaks = (resort.peaks || []).map((p) => {
    const l = latLonToLocal(d, p.lat, p.lon);
    return { name: p.name, ele: p.ele, x: l.x, z: l.z, inside: Math.abs(l.x) < half && Math.abs(l.z) < half };
  });
  return d;
}

function inside(d, x, z, margin = 0) {
  const lim = d.half - margin;
  return x >= -lim && x <= lim && z >= -lim && z <= lim;
}

function updateMinMax(d) {
  let mn = Infinity, mx = -Infinity;
  const H = d.heights;
  for (let i = 0; i < H.length; i++) {
    const v = H[i];
    if (v < mn) mn = v;
    if (v > mx) mx = v;
  }
  d.minH = mn;
  d.maxH = mx;
}

/* =====================================================================
   5. VIŠINA, GRADIENT, ŽAREK
   ===================================================================== */
/** Višina terena v metrih (bilinearna interpolacija; izven območja = rob) */
function hM(d, x, z) {
  const C = d.core;
  if (C) {
    const w = coreW(C, x, z);
    if (w >= 1) return coreH(C, x, z);
    if (w > 0) { const f = hFar(d, x, z); return f + (coreH(C, x, z) - f) * w; }
  }
  return hFar(d, x, z);
}

/** Podrobno jedro (lidar, 4 m): utež proti robu in bilinearna višina */
function coreW(C, x, z) {
  const e = Math.min(x - C.x0, C.x1 - x, z - C.z0, C.z1 - z);
  return e <= 0 ? 0 : e >= 50 ? 1 : e / 50;
}
function coreH(C, x, z) {
  const fx = (x - C.x0) / C.s, fz = (z - C.z0) / C.s, i = Math.min(fx | 0, C.nx - 2), j = Math.min(fz | 0, C.nz - 2), u = fx - i, v = fz - j, k = j * C.nx + i, H = C.H;
  const a = H[k], b = H[k + 1], c = H[k + C.nx], e = H[k + C.nx + 1];
  return a + (b - a) * u + (c - a) * v + (a - b - c + e) * u * v;
}
/** Zvezna (C2) višina jedra: kubični B-zlepek */
function coreSmooth(C, x, z) {
  const fx = (x - C.x0) / C.s, fz = (z - C.z0) / C.s, i = clamp(fx | 0, 1, C.nx - 3), j = clamp(fz | 0, 1, C.nz - 3), u = fx - i, v = fz - j, H = C.H;
  const u2 = u * u, u3 = u2 * u, v2 = v * v, v3 = v2 * v;
  const a = 1 - 3 * u + 3 * u2 - u3, b = 3 * u3 - 6 * u2 + 4, c = -3 * u3 + 3 * u2 + 3 * u + 1;
  let k = (j - 1) * C.nx + i;
  const r0 = H[k - 1] * a + H[k] * b + H[k + 1] * c + H[k + 2] * u3; k += C.nx;
  const r1 = H[k - 1] * a + H[k] * b + H[k + 1] * c + H[k + 2] * u3; k += C.nx;
  const r2 = H[k - 1] * a + H[k] * b + H[k + 1] * c + H[k + 2] * u3; k += C.nx;
  const r3 = H[k - 1] * a + H[k] * b + H[k + 1] * c + H[k + 2] * u3;
  return (r0 * (1 - 3 * v + 3 * v2 - v3) + r1 * (3 * v3 - 6 * v2 + 4) + r2 * (-3 * v3 + 3 * v2 + 3 * v + 1) + r3 * v3) / 36;
}

function hFar(d, x, z) {
  const N = d.N;
  let fx = (x + d.half) / d.cell;
  let fz = (z + d.half) / d.cell;
  if (fx < 0) fx = 0; else if (fx > N - 1) fx = N - 1;
  if (fz < 0) fz = 0; else if (fz > N - 1) fz = N - 1;
  let i = fx | 0;
  let j = fz | 0;
  if (i > N - 2) i = N - 2;
  if (j > N - 2) j = N - 2;
  const tx = fx - i;
  const tz = fz - j;
  const H = d.heights;
  const k = j * N + i;
  const h00 = H[k], h10 = H[k + 1], h01 = H[k + N], h11 = H[k + N + 1];
  return h00 + (h10 - h00) * tx + (h01 - h00) * tz + (h00 - h10 - h01 + h11) * tx * tz;
}

/**
 * Gradient naklona (centralne razlike – gladko za fiziko smučanja).
 * gx, gz   = ∂h/∂x, ∂h/∂z (m/m)
 * slope    = |∇h| (tan kota), angle = kot v radianih
 * nx,ny,nz = normala površine
 * downX,downZ = enotska smer navzdol (0,0 na ravnem)
 */
function grad(d, x, z, out) {
  const o = out || {};
  const e = d.cell * 0.75;
  const gx = (hM(d, x + e, z) - hM(d, x - e, z)) / (2 * e);
  const gz = (hM(d, x, z + e) - hM(d, x, z - e)) / (2 * e);
  const s = Math.sqrt(gx * gx + gz * gz);
  const inv = 1 / Math.sqrt(gx * gx + 1 + gz * gz);
  o.gx = gx;
  o.gz = gz;
  o.slope = s;
  o.angle = Math.atan(s);
  o.nx = -gx * inv;
  o.ny = inv;
  o.nz = -gz * inv;
  if (s > 1e-6) { o.downX = -gx / s; o.downZ = -gz / s; }
  else { o.downX = 0; o.downZ = 0; }
  return o;
}

/** Naklon v stopinjah na točki */
function slopeDeg(d, x, z) {
  return grad(d, x, z, _g).angle * DEG;
}
const _g = {};

/** Primernost parcele: (max − min) višine v krogu → kot v stopinjah */
function siteSlope(d, x, z, r) {
  let mn = Infinity, mx = -Infinity;
  const rings = [r, r * 0.5];
  for (const rr of rings) {
    for (let a = 0; a < 8; a++) {
      const ang = (a / 8) * Math.PI * 2;
      const h = hM(d, x + Math.cos(ang) * rr, z + Math.sin(ang) * rr);
      if (h < mn) mn = h;
      if (h > mx) mx = h;
    }
  }
  const hc = hM(d, x, z);
  mn = Math.min(mn, hc);
  mx = Math.max(mx, hc);
  return Math.atan((mx - mn) / (2 * r)) * DEG;
}

/** Žarek proti terenu. Vrne {x,y,z,t} ali null. */
function raycastTerrain(d, ox, oy, oz, dx, dy, dz, maxDist = 30000) {
  const len = Math.hypot(dx, dy, dz) || 1;
  dx /= len; dy /= len; dz /= len;
  let t = 0;
  let above = oy - hM(d, ox, oz);
  if (above < 0) return null;
  const minStep = d.cell * 0.4;
  while (t < maxDist) {
    const step = Math.max(minStep, above * 0.3);
    const tn = t + step;
    const x = ox + dx * tn, y = oy + dy * tn, z = oz + dz * tn;
    if (!inside(d, x, z, -d.sizeM) ) break;
    const a = y - hM(d, x, z);
    if (a <= 0) {
      let lo = t, hi = tn;
      for (let k = 0; k < 14; k++) {
        const mid = (lo + hi) * 0.5;
        const mx = ox + dx * mid, my = oy + dy * mid, mz = oz + dz * mid;
        if (my - hM(d, mx, mz) > 0) lo = mid; else hi = mid;
      }
      const hx = ox + dx * hi, hz = oz + dz * hi;
      if (!inside(d, hx, hz)) return null;
      return { x: hx, y: hM(d, hx, hz), z: hz, t: hi };
    }
    if (dy > 0 && y > d.maxH + 50) break;
    t = tn;
    above = a;
  }
  return null;
}

/** Sploščitev terena pod objektom (gradbeni plato) */
function flattenAt(d, x, z, radius, targetY, blendM = 18) {
  const N = d.N;
  const ty = targetY === undefined ? hM(d, x, z) : targetY;
  const R = radius + blendM;
  const i0 = clamp(Math.floor((x - R + d.half) / d.cell), 0, N - 1);
  const i1 = clamp(Math.ceil((x + R + d.half) / d.cell), 0, N - 1);
  const j0 = clamp(Math.floor((z - R + d.half) / d.cell), 0, N - 1);
  const j1 = clamp(Math.ceil((z + R + d.half) / d.cell), 0, N - 1);
  for (let j = j0; j <= j1; j++) {
    for (let i = i0; i <= i1; i++) {
      const wx = -d.half + i * d.cell;
      const wz = -d.half + j * d.cell;
      const dist = Math.hypot(wx - x, wz - z);
      if (dist > R) continue;
      const w = 1 - smoothstep(radius, R, dist);
      const k = j * N + i;
      d.heights[k] = lerp(d.heights[k], ty, w);
    }
  }
  return ty;
}

/* =====================================================================
   6. RESNIČNI RELIEF — AWS Terrarium DEM
   ===================================================================== */
async function loadDEM(d, resort, onP) {
  const src = DATA_SOURCES.terrarium;
  let z = Math.min(resort.demZoom || src.defaultZoom, src.maxZoom);
  let range = tileRange(d.bbox, z);
  while (range.count > 64 && z > 9) { z--; range = tileRange(d.bbox, z); }

  const mosaic = await fetchMosaic(src.url, range, src.timeoutMs, onP, { maxMissingFrac: 0, raw: true });
  const ctx = mosaic.getContext("2d", { willReadFrequently: true });
  const W = mosaic.width, Hh = mosaic.height;
  const px = ctx.getImageData(0, 0, W, Hh).data;
  const elev = new Float32Array(W * Hh);
  let invalid = 0;
  for (let i = 0, p = 0; i < elev.length; i++, p += 4) {
    let v = src.decode(px[p], px[p + 1], px[p + 2]);
    if (!(v > -500 && v < 9000)) { v = NaN; invalid++; }
    elev[i] = v;
  }
  if (invalid / elev.length > 0.05) throw new Error("DEM: preveč neveljavnih vrednosti");
  if (invalid > 0) fillNaN(elev, W, Hh);

  const sample = (gx, gy) => {
    gx = clamp(gx, 0, W - 1.001);
    gy = clamp(gy, 0, Hh - 1.001);
    const i = gx | 0, j = gy | 0;
    const tx = gx - i, ty = gy - j;
    const k = j * W + i;
    const a = elev[k], b = elev[k + 1], c = elev[k + W], e = elev[k + W + 1];
    return a + (b - a) * tx + (c - a) * ty + (a - b - c + e) * tx * ty;
  };

  const N = d.N;
  const ox = range.x0 * TILE, oy = range.y0 * TILE;
  for (let j = 0; j < N; j++) {
    const wz = -d.half + j * d.cell;
    for (let i = 0; i < N; i++) {
      const wx = -d.half + i * d.cell;
      const ll = localToLatLon(d, wx, wz);
      const gx = lon2tileX(ll.lon, z) * TILE - ox;
      const gy = lat2tileY(ll.lat, z) * TILE - oy;
      d.heights[j * N + i] = sample(gx, gy);
    }
  }
  blurHeights(d.heights, N, 1, 0.35);
  d.source = "real";
  d.demZoom = z;
}

function fillNaN(arr, W, H) {
  for (let pass = 0; pass < 8; pass++) {
    let left = 0;
    for (let j = 0; j < H; j++) {
      for (let i = 0; i < W; i++) {
        const k = j * W + i;
        if (!Number.isNaN(arr[k])) continue;
        let s = 0, n = 0;
        if (i > 0 && !Number.isNaN(arr[k - 1])) { s += arr[k - 1]; n++; }
        if (i < W - 1 && !Number.isNaN(arr[k + 1])) { s += arr[k + 1]; n++; }
        if (j > 0 && !Number.isNaN(arr[k - W])) { s += arr[k - W]; n++; }
        if (j < H - 1 && !Number.isNaN(arr[k + W])) { s += arr[k + W]; n++; }
        if (n) arr[k] = s / n; else left++;
      }
    }
    if (!left) return;
  }
  for (let k = 0; k < arr.length; k++) if (Number.isNaN(arr[k])) arr[k] = 0;
}

/** 3×3 zameglitev z utežjo (blend 0..1) */
function blurHeights(H, N, passes = 1, blend = 0.5) {
  const tmp = new Float32Array(H.length);
  for (let p = 0; p < passes; p++) {
    for (let j = 0; j < N; j++) {
      for (let i = 0; i < N; i++) {
        let s = 0, w = 0;
        for (let dj = -1; dj <= 1; dj++) {
          const jj = j + dj;
          if (jj < 0 || jj >= N) continue;
          for (let di = -1; di <= 1; di++) {
            const ii = i + di;
            if (ii < 0 || ii >= N) continue;
            const ww = di === 0 && dj === 0 ? 4 : di === 0 || dj === 0 ? 2 : 1;
            s += H[jj * N + ii] * ww;
            w += ww;
          }
        }
        tmp[j * N + i] = s / w;
      }
    }
    for (let k = 0; k < H.length; k++) H[k] = lerp(H[k], tmp[k], blend);
  }
}

/* =====================================================================
   7. SATELITSKI / TOPOGRAFSKI POSNETKI — Esri
   ===================================================================== */
async function loadImagery(d, resort, type, size, onP) {
  const src = DATA_SOURCES.imagery;
  const url = type === "topo" ? TOPO_URL : src.url;
  let z = Math.min(resort.imageryZoom || src.defaultZoom, src.maxZoom);
  let range = tileRange(d.bbox, z);
  while (range.count > 100 && z > 10) { z--; range = tileRange(d.bbox, z); }

  const mosaic = await fetchMosaic(url, range, src.timeoutMs, onP, { maxMissingFrac: 0.2, fill: "#dfe6ee" });
  const ox = range.x0 * TILE, oy = range.y0 * TILE;
  const sx = lon2tileX(d.bbox.west, z) * TILE - ox;
  const sxe = lon2tileX(d.bbox.east, z) * TILE - ox;
  const sy = lat2tileY(d.bbox.north, z) * TILE - oy;
  const sye = lat2tileY(d.bbox.south, z) * TILE - oy;

  const out = makeCanvas(size, size);
  const octx = out.getContext("2d");
  octx.imageSmoothingEnabled = true;
  octx.imageSmoothingQuality = "high";
  octx.drawImage(mosaic, sx, sy, sxe - sx, sye - sy, 0, 0, size, size);
  return { canvas: out, type, size, zoom: z, attribution: src.attribution };
}

/* =====================================================================
   8. PROGE IN ŽIČNICE — Overpass API (OpenStreetMap)
   ===================================================================== */
function classifyLift(tags) {
  const a = tags.aerialway;
  if (!a) return null;
  if (["station", "pylon", "zip_line", "goods", "canopy", "yes"].includes(a)) return null;
  if (a === "chair_lift") {
    const occ = parseInt(tags["aerialway:occupancy"], 10);
    const heated = tags["aerialway:heating"] === "yes" || tags["aerialway:bubble"] === "yes";
    if (occ >= 6 || heated) return "chair6h";
    if (occ && occ <= 2 && tags["aerialway:detachable"] !== "yes") return "chair2";
    if (occ === 3 && tags["aerialway:detachable"] !== "yes") return "chair2";
    return "chair4d";
  }
  return OSM_MAP.aerialway[a] || null;
}

async function loadOSM(d) {
  const src = DATA_SOURCES.overpass;
  const b = d.bbox;
  const bbox = `${b.south.toFixed(5)},${b.west.toFixed(5)},${b.north.toFixed(5)},${b.east.toFixed(5)}`;
  const body = "data=" + encodeURIComponent(src.query(bbox));
  let json = null, lastErr = null;
  for (const ep of src.endpoints) {
    try {
      const res = await fetchWithTimeout(ep, {
        method: "POST",
        body,
        headers: { "Content-Type": "application/x-www-form-urlencoded" }
      }, src.timeoutMs);
      if (!res.ok) throw new Error(`Overpass HTTP ${res.status}`);
      json = await res.json();
      break;
    } catch (e) {
      lastErr = e;
    }
  }
  if (!json) throw lastErr || new Error("Overpass ni dosegljiv");

  const lim = d.half * 0.985;
  const pistes = [];
  const lifts = [];
  for (const el of json.elements || []) {
    if (el.type !== "way" || !el.geometry || el.geometry.length < 2) continue;
    const tags = el.tags || {};
    const local = el.geometry.map((g) => latLonToLocal(d, g.lat, g.lon));

    if (tags["piste:type"] === "downhill") {
      if (tags.area === "yes") continue;
      const first = el.geometry[0], last = el.geometry[el.geometry.length - 1];
      const closed = first.lat === last.lat && first.lon === last.lon;
      if (closed && !tags["piste:difficulty"]) continue;
      let diff = OSM_MAP.pisteDifficulty[tags["piste:difficulty"]] || "blue";
      if (tags["piste:grooming"] === "backcountry") diff = "freeride";
      const name = tags.name || tags["piste:name"] || (tags["piste:ref"] ? `#${tags["piste:ref"]}` : tags.ref ? `#${tags.ref}` : null);
      for (const seg of clipPolyline(local, lim)) {
        if (polylineLength(seg) < 80) continue;
        let pts = resamplePath(seg, 10);
        // orientacija navzdol
        if (hM(d, pts[0].x, pts[0].z) < hM(d, pts[pts.length - 1].x, pts[pts.length - 1].z)) pts.reverse();
        pistes.push(makePiste(d, pts, diff, name, "osm", el.id));
        if (pistes.length >= 220) break;
      }
    } else if (tags.aerialway) {
      const type = classifyLift(tags);
      if (!type) continue;
      const segs = clipPolyline(local, lim);
      if (!segs.length) continue;
      const seg = segs.reduce((a, c) => (polylineLength(c) > polylineLength(a) ? c : a));
      if (polylineLength(seg) < 120) continue;
      let a = seg[0], c = seg[seg.length - 1];
      if (hM(d, a.x, a.z) > hM(d, c.x, c.z)) { const t = a; a = c; c = t; }
      const lift = makeLift(d, a, c, type, tags.name || tags.ref || null, "osm", el.id);
      lift.imported = true;
      lifts.push(lift);
      if (lifts.length >= 90) break;
    }
  }
  d.pistes = pistes;
  d.lifts = lifts;
  return pistes.length + lifts.length;
}

/* =====================================================================
   8b. VGRAJENI ZEMLJEVID (relief, proge in žičnice brez povezave)
   ===================================================================== */
function decodeBytes(b64) {
  const bin = atob(b64);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

/** Višinska mreža n × n (ravninski napovednik, korak q metrov) */
function decodeGrid(b64, n, q, rows = n) {
  const B = decodeBytes(b64);
  const Q = new Int32Array(n * rows);
  let o = 0;
  for (let j = 0; j < rows; j++) {
    for (let i = 0; i < n; i++) {
      const k = j * n + i;
      let pr = 0;
      if (i && j) pr = Q[k - 1] + Q[k - n] - Q[k - n - 1];
      else if (i) pr = Q[k - 1];
      else if (j) pr = Q[k - n];
      let v = B[o++];
      if (v === 0) { v = (B[o] << 8) | B[o + 1]; o += 2; if (v > 32767) v -= 65536; }
      else v -= 128;
      Q[k] = pr + v;
    }
  }
  const H = new Float32Array(n * rows);
  for (let k = 0; k < H.length; k++) H[k] = Q[k] * q;
  return H;
}

function loadEmbedded(d, map) {
  // relief
  const n = map.demN, src = decodeGrid(map.dem, n, map.demQ);
  const N = d.N;
  for (let j = 0; j < N; j++) {
    const fy = clamp((j / (N - 1)) * (n - 1), 0, n - 1.001), y0 = fy | 0, ty = fy - y0;
    for (let i = 0; i < N; i++) {
      const fx = clamp((i / (N - 1)) * (n - 1), 0, n - 1.001), x0 = fx | 0, tx = fx - x0;
      const k = y0 * n + x0;
      d.heights[j * N + i] = lerp(lerp(src[k], src[k + 1], tx), lerp(src[k + n], src[k + n + 1], tx), ty);
    }
  }
  d.source = "real"; if (map.core) d.dem10 = { H: src, n };
  let trees = null, areaAt = null;
  if (map.core) {
    const c = map.core;
    d.core = { x0: c.x, z0: c.z, s: c.s, nx: c.nx, nz: c.nz, x1: c.x + (c.nx - 1) * c.s, z1: c.z + (c.nz - 1) * c.s, H: decodeGrid(c.h, c.nx, c.q, c.nz) }; gradeRace(d);
    // vsako drevo (x, z, višina)
    const B = decodeBytes(map.trees.b), n3 = map.trees.n, W = map.trees.w;
    trees = new Float32Array(n3 * 3);
    let o = 0, k = -1;
    for (let i = 0; i < n3; i++) {
      let v = 0, sh = 0, b;
      do { b = B[o++]; v |= (b & 127) << sh; sh += 7; } while (b & 128);
      k += v;
      trees[i * 3] = c.x + (k % W); trees[i * 3 + 1] = c.z + ((k / W) | 0); trees[i * 3 + 2] = B[o++] / 4;
    }
    if (d.raceLine) { const keep = []; for (let i = 0; i < n3; i++) { const x = trees[i * 3], z = trees[i * 3 + 1]; let ok = true; for (let q = 0; ok && q < d.raceLine.length; q++) if (Math.hypot(d.raceLine[q].x - x, d.raceLine[q].z - z) < 24) ok = false; for (const q of d.tails || []) if (ok && Math.hypot(q.x - x, q.z - z) < 25) ok = false; if (ok) keep.push(x, z, trees[i * 3 + 2]); } trees = new Float32Array(keep); }
    const a = map.area, ab = decodeBytes(a.b);
    areaAt = (x, z) => { const i = Math.round((x - a.x) / a.s), j = Math.round((z - a.z) / a.s); if (i < 0 || j < 0 || i >= a.nx || j >= a.nz) return 0; const q = j * a.nx + i; return (ab[q >> 3] >> (7 - (q & 7))) & 1; };
  }
  // gozd, stavbe, ceste, vode
  const bits = decodeBytes(map.forest);
  const pairs = (a) => { const o = []; for (let i = 0; i < a.length; i += 2) o.push({ x: a[i], z: a[i + 1] }); return o; };
  const buildings = [];
  for (let i = 0; i < map.buildings.length; i += 5) {
    const b = map.buildings;
    buildings.push({ x: b[i], z: b[i + 1], w: b[i + 2], l: b[i + 3], h: map.bh ? map.bh[i / 5] : 0, rot: (-b[i + 4] * Math.PI) / 180 });
  }
  const v = latLonToLocal(d, map.village.lat, map.village.lon);
  const c = latLonToLocal(d, map.camera.lat, map.camera.lon);
  d.map = {
    raw: map, trees, areaAt,
    forestAt(x, z) {
      const i = clamp(Math.round(((x + d.half) / d.sizeM) * (n - 1)), 0, n - 1);
      const j = clamp(Math.round(((z + d.half) / d.sizeM) * (n - 1)), 0, n - 1);
      const k = j * n + i;
      return (bits[k >> 3] >> (7 - (k & 7))) & 1;
    },
    buildings,
    roads: map.roads.map(([w, a]) => ({ w, pts: pairs(a) })),
    rivers: map.rivers.map(([w, a]) => ({ w, pts: pairs(a) })),
    waters: map.waters.map(pairs),
    village: v,
    camera: { x: c.x, z: c.z, dist: map.camera.dist },
    focus: map.focus,
    places: map.places.map((p) => ({ ...p, ...latLonToLocal(d, p.lat, p.lon) }))
  };
  // proge: glajenje, rahlo utrjevanje podlage, resnična širina
  d.pistes = map.pistes.map((p) => {
    const raw = [];
    for (let i = 0; i < p.p.length; i += 2) raw.push(latLonToLocal(d, p.p[i], p.p[i + 1]));
    const piste = makePiste(d, snapPath(d, chaikin(raw, 2), 10), p.d, p.n, "osm");
    piste.width = Math.max(14, p.w);
    piste.signature = p.n === "Podkoren FIS";
    piste.starter = map.starterPistes ? map.starterPistes.includes(p.n) : p.n === map.starterPiste;
    piste.ref = p.ref || null;
    return piste;
  });
  if (!d.core) for (const p of d.pistes) if (p.width >= 20) gradePiste(d, p, 0.6);
  for (const p of d.pistes) {
    for (const q of p.points) q.y = hM(d, q.x, q.z);
    Object.assign(p, pathStats(d, p.points));
  }
  // žičnice
  d.lifts = map.lifts.map((l) => {
    const L = makeLift(d, latLonToLocal(d, l.a[0], l.a[1]), latLonToLocal(d, l.b[0], l.b[1]), l.t, l.n, "osm");
    L.imported = true;
    L.starter = map.starterLifts ? map.starterLifts.includes(l.n) : l.n === map.starterLift;
    L.real = l.real || null; L.realYear = l.year || null;
    return L;
  });
  // start in cilj proge nista pod streho postaje
  for (const p of d.pistes) {
    const near = (q) => d.lifts.some((L) => Math.hypot(L.top.x - q.x, L.top.z - q.z) < 30 || Math.hypot(L.bottom.x - q.x, L.bottom.z - q.z) < 24);
    let a = 0, b = p.points.length - 1;
    while (a < 5 && near(p.points[a])) a++;
    while (b > p.points.length - 6 && near(p.points[b])) b--;
    p.points = p.points.slice(a, b + 1);
    Object.assign(p, pathStats(d, p.points));
  }
}

/* =====================================================================
   9. PROCEDURALNI ALPSKI TEREN
   ===================================================================== */
/**
 * Okvir doline: fy=1 rob doline, fy=0 zadnji greben, fx bočno (0..1).
 * Uporablja se za procedural.lake / pyramid iz data.js.
 */
function frameToLocal(d, fx, fy) {
  const vd = d.valleyDir;
  const lx = -vd.z, lz = vd.x;
  const a = (fy - 0.5) * d.sizeM;
  const l = (fx - 0.5) * d.sizeM;
  return { x: vd.x * a + lx * l, z: vd.z * a + lz * l };
}

async function generateProceduralHeights(d, resort, seed, onP) {
  const P = Object.assign(
    { seed: 1, ridges: 3, roughness: 0.45, steepness: 0.55, mainAspect: "N", valleyWidth: 0.3, forestLine: 1700, gamma: 1.15 },
    resort.procedural || {}
  );
  const rng = mulberry32(seed || P.seed);
  const nWarpA = makeSimplex(rng), nWarpB = makeSimplex(rng);
  const nRidge = makeSimplex(rng), nDetail = makeSimplex(rng);
  const nLow = makeSimplex(rng), nFloor = makeSimplex(rng);
  const nSpur = makeSimplex(rng);

  const N = d.N;
  const H = new Float32Array(N * N);
  const vd = d.valleyDir;
  const lxv = -vd.z, lzv = vd.x;
  const radial = P.mainAspect === "radial" || !!P.domeSummit;

  const E = resort.elevation;
  const floorH = Math.min(E.base, resort.accessBase || E.base) - 30;
  const insidePeaks = d.peaks.filter((p) => p.inside);
  const peakH = Math.max(E.top + 0.25 * (E.top - E.base), ...insidePeaks.map((p) => p.ele), E.top + 60);
  const span = peakH - floorH;

  // ---- naključne značilnosti (deterministične) ----
  const backPos = (lat, al) => ({ u: vd.x * al + lxv * lat, v: vd.z * al + lzv * lat });
  const needles = [];
  for (let k = 0; k < (P.needles || 0); k++) {
    const p = backPos(lerp(-0.85, 0.85, rng()), lerp(-0.95, -0.35, rng()));
    needles.push({ ...p, a: 0.12 + rng() * 0.14, w: 0.05 + rng() * 0.05 });
  }
  const towers = [];
  if (P.towers) {
    for (let k = 0; k < 5; k++) {
      const p = backPos(lerp(-0.85, 0.85, rng()), lerp(-0.85, -0.1, rng()));
      towers.push({ ...p, a: 0.12 + rng() * 0.12, r: 0.08 + rng() * 0.08 });
    }
  }
  const couloirs = [];
  for (let k = 0; k < (P.couloirs || 0); k++) couloirs.push({ lat: lerp(-0.8, 0.8, rng()), w: 0.025 + rng() * 0.02 });
  const multi = [];
  for (let k = 0; k < (P.multiPeak || 0); k++) {
    const p = backPos(lerp(-0.75, 0.75, (k + 0.5) / P.multiPeak) + (rng() - 0.5) * 0.15, lerp(-0.7, -0.35, rng()));
    multi.push({ ...p, a: 0.22 + rng() * 0.1, s: 0.18 + rng() * 0.08 });
  }
  const peakBumps = insidePeaks.map((p) => ({
    u: p.x / d.half,
    v: p.z / d.half,
    a: clamp((p.ele - floorH) / span, 0, 1.3) * 0.55,
    s: 0.16
  }));
  let pyramid = null;
  if (P.pyramid) {
    const l = frameToLocal(d, P.pyramid.x, P.pyramid.y);
    pyramid = { u: l.x / d.half, v: l.z / d.half, h: (P.pyramid.h || 1) * 0.55 };
  }

  const massifExp = 0.9 + (1 - P.steepness) * 0.6 + (P.longValleyRun ? 0.35 : 0);
  const ridgeFreq = 1.2 + P.ridges * 0.35;
  const vStart = 1 - P.valleyWidth * 1.2;

  for (let j = 0; j < N; j++) {
    const v = -1 + (2 * j) / (N - 1);
    for (let i = 0; i < N; i++) {
      const u = -1 + (2 * i) / (N - 1);
      const lat = u * lxv + v * lzv;
      const wu = u + 0.22 * fbm(nWarpA, u * 1.3 + 11.7, v * 1.3 + 3.1, 4);
      const wv = v + 0.22 * fbm(nWarpB, u * 1.3 - 7.3, v * 1.3 + 19.4, 4);
      const walong = wu * vd.x + wv * vd.z;
      const wr = Math.hypot(wu, wv);

      // osnovni masiv
      let massif = radial ? 1 - smoothstep(0.02, 1.08, wr) : 1 - smoothstep(-1.05, 0.95 - P.valleyWidth * 0.6, walong);
      massif = Math.pow(massif, massifExp);

      // grebeni + detajl
      const rid = ridged(nRidge, wu * ridgeFreq, wv * ridgeFreq, 6);
      const det = fbm(nDetail, wu * 5.2, wv * 5.2, 5);
      let h = massif * (0.45 + 0.55 * rid * (0.6 + P.roughness));
      h += det * 0.035 * (0.3 + P.roughness) * massif;
      h += 0.03 * fbm(nLow, u * 0.8, v * 0.8, 3);
      // stranski rebri, ki tečejo proti dolini
      const spur = 1 - Math.abs(fbm(nSpur, lat * (1.5 + P.ridges * 0.4), walong * 0.45, 3));
      h += 0.07 * massif * spur * spur * (1 - massif * 0.5);

      // značilnosti
      for (const m of multi) {
        const dd = (u - m.u) ** 2 + (v - m.v) ** 2;
        h += m.a * Math.exp(-dd / (2 * m.s * m.s));
      }
      for (const p of peakBumps) {
        const dd = (u - p.u) ** 2 + (v - p.v) ** 2;
        h += p.a * Math.exp(-dd / (2 * p.s * p.s));
      }
      for (const n of needles) {
        const dd = Math.hypot(u - n.u, v - n.v);
        if (dd < n.w) h += n.a * Math.pow(1 - dd / n.w, 2.2);
      }
      for (const t of towers) {
        const dd = Math.hypot(u - t.u, v - t.v);
        h += t.a * Math.pow(1 - smoothstep(t.r * 0.75, t.r, dd), 1.0);
      }
      for (const c of couloirs) {
        const m = Math.exp(-(((lat - c.lat) / c.w) ** 2)) * smoothstep(-1, -0.25, walong) * (1 - smoothstep(-0.2, 0.35, walong));
        h -= 0.07 * m * massif;
      }
      if (pyramid) {
        const du = u - pyramid.u, dv = v - pyramid.v;
        const l1 = Math.abs(du * 0.7071 + dv * 0.7071) + Math.abs(-du * 0.7071 + dv * 0.7071);
        if (l1 < 0.3) h += pyramid.h * Math.pow(1 - l1 / 0.3, 1.25);
      }
      if (P.plateau) {
        const pl = 0.52;
        if (h > pl) h = pl + (h - pl) * (1 - P.plateau * 0.7);
      }

      // dolinsko dno
      const vm = radial ? smoothstep(0.82, 1.02, wr) : smoothstep(vStart - 0.15, vStart + 0.1, walong);
      const floor = 0.02 + 0.012 * fbm(nFloor, u * 2.2, v * 2.2, 3) + 0.035 * lat * lat;
      h = lerp(h, floor, vm * 0.92);

      H[j * N + i] = h;
    }
    if ((j & 31) === 0) { if (onP) onP(0.45 * (j / N)); await nextFrame(); }
  }

  // erozija
  const drops = Math.min(60000, Math.round(N * N * 0.35));
  await hydraulicErosion(H, N, drops, rng, (p) => onP && onP(0.45 + 0.45 * p));
  blurHeights(H, N, 1, 0.25);

  // kvantilna preslikava → metri
  // dolinsko dno (≈ qb površine) → floorH..base, smučarski pas → base..top,
  // najvišjih ~8 % površine → top..peakH (vrhovi nad smučiščem)
  const sorted = Float32Array.from(H).sort();
  const q = (p) => sorted[clamp(Math.floor(p * (sorted.length - 1)), 0, sorted.length - 1)];
  const qb = clamp(0.1 + P.valleyWidth * 0.45, 0.14, 0.32);
  const qt = 0.92;
  const v0 = q(0), vb = q(qb), vt = q(qt), v1 = q(1);
  const baseY = E.base, topY = E.top;
  for (let k = 0; k < H.length; k++) {
    const hv = H[k];
    let y;
    if (hv <= vb) {
      const s = (hv - v0) / Math.max(1e-9, vb - v0);
      y = floorH + Math.pow(clamp(s, 0, 1), 1.6) * (baseY - floorH);
    } else if (hv <= vt) {
      const s = (hv - vb) / Math.max(1e-9, vt - vb);
      y = baseY + Math.pow(s, P.gamma) * (topY - baseY);
    } else {
      const s = (hv - vt) / Math.max(1e-9, v1 - vt);
      y = topY + Math.pow(clamp(s, 0, 1), 1.25) * Math.max(40, peakH - topY);
    }
    d.heights[k] = y;
  }
  blurHeights(d.heights, N, 1, 0.3);

  // ledenik: gladkejša površina nad ledeniško mejo
  if (d.glacierLine) {
    const copy = new Float32Array(d.heights);
    blurHeights(copy, N, 3, 1);
    for (let k = 0; k < copy.length; k++) {
      const w = smoothstep(d.glacierLine, d.glacierLine + 220, d.heights[k]) * 0.6;
      d.heights[k] = lerp(d.heights[k], copy[k], w);
    }
  }

  // jezero (npr. Bohinj pod Voglom)
  if (P.lake) {
    const l = frameToLocal(d, P.lake.x, P.lake.y);
    const r = P.lake.r * d.sizeM;
    const lakeY = floorH + 6;
    for (let j = 0; j < N; j++) {
      for (let i = 0; i < N; i++) {
        const wx = -d.half + i * d.cell, wz = -d.half + j * d.cell;
        const dist = Math.hypot(wx - l.x, wz - l.z);
        const k = j * N + i;
        if (dist < r) {
          const depth = 4 + 18 * (1 - (dist / r) ** 2);
          d.heights[k] = Math.min(d.heights[k], lakeY - depth);
        } else if (dist < r * 1.6) {
          const w = 1 - smoothstep(r, r * 1.6, dist);
          d.heights[k] = lerp(d.heights[k], Math.min(d.heights[k], lakeY + 3), w);
        }
      }
    }
    d.lake = { x: l.x, z: l.z, r, y: lakeY };
  }

  // namig za vas
  const vf = clamp(1 - P.valleyWidth * 0.9, 0.55, 0.85);
  d.hints.village = { x: vd.x * d.half * vf, z: vd.z * d.half * vf };
  d.source = "procedural";
  if (onP) onP(1);
}

/** Hidravlična erozija s kapljicami (normalizirane višine) */
async function hydraulicErosion(H, N, iterations, rng, onP) {
  const inertia = 0.05, capacityF = 4, minCap = 0.01, depositS = 0.3, erodeS = 0.3;
  const evap = 0.015, gravity = 4, maxSteps = 32;
  const scale = 256 / N; // ohrani podoben učinek pri različnih ločljivostih
  for (let it = 0; it < iterations; it++) {
    let x = rng() * (N - 2), y = rng() * (N - 2);
    let dx = 0, dy = 0, speed = 1, water = 1, sed = 0;
    for (let s = 0; s < maxSteps; s++) {
      const ix = x | 0, iy = y | 0;
      const fx = x - ix, fy = y - iy;
      const k = iy * N + ix;
      const h00 = H[k], h10 = H[k + 1], h01 = H[k + N], h11 = H[k + N + 1];
      const gx = (h10 - h00) * (1 - fy) + (h11 - h01) * fy;
      const gy = (h01 - h00) * (1 - fx) + (h11 - h10) * fx;
      const hOld = h00 * (1 - fx) * (1 - fy) + h10 * fx * (1 - fy) + h01 * (1 - fx) * fy + h11 * fx * fy;

      dx = dx * inertia - gx * (1 - inertia);
      dy = dy * inertia - gy * (1 - inertia);
      const len = Math.hypot(dx, dy);
      if (len < 1e-9) break;
      dx /= len; dy /= len;
      x += dx; y += dy;
      if (x < 0 || y < 0 || x >= N - 1 || y >= N - 1) break;

      const nx = x | 0, ny = y | 0, nfx = x - nx, nfy = y - ny;
      const nk = ny * N + nx;
      const hNew = H[nk] * (1 - nfx) * (1 - nfy) + H[nk + 1] * nfx * (1 - nfy) + H[nk + N] * (1 - nfx) * nfy + H[nk + N + 1] * nfx * nfy;
      const dh = hNew - hOld;
      const cap = Math.max(-dh * speed * water * capacityF, minCap * 0.02);

      const w00 = (1 - fx) * (1 - fy), w10 = fx * (1 - fy), w01 = (1 - fx) * fy, w11 = fx * fy;
      if (sed > cap || dh > 0) {
        const amt = dh > 0 ? Math.min(dh, sed) : (sed - cap) * depositS;
        sed -= amt;
        H[k] += amt * w00; H[k + 1] += amt * w10; H[k + N] += amt * w01; H[k + N + 1] += amt * w11;
      } else {
        const amt = Math.min((cap - sed) * erodeS * scale, -dh);
        H[k] -= amt * w00; H[k + 1] -= amt * w10; H[k + N] -= amt * w01; H[k + N + 1] -= amt * w11;
        sed += amt;
      }
      speed = Math.sqrt(Math.max(0, speed * speed - dh * gravity));
      water *= 1 - evap;
    }
    if ((it & 4095) === 0) { if (onP) onP(it / iterations); await nextFrame(); }
  }
  if (onP) onP(1);
}

/* =====================================================================
   10. ŽIČNICE: trase, stebri, izbira tipa
   ===================================================================== */
/** Največja izboklina terena nad ravno tetivo med postajama (m) */
function lineBulge(d, a, b) {
  const len = Math.hypot(b.x - a.x, b.z - a.z);
  const steps = Math.max(4, Math.ceil(len / (d.cell * 0.5)));
  let worst = -Infinity;
  for (let s = 1; s < steps; s++) {
    const t = s / steps;
    if (t < 0.04 || t > 0.96) continue;
    const x = a.x + (b.x - a.x) * t, z = a.z + (b.z - a.z) * t;
    const chord = a.y + (b.y - a.y) * t;
    const bulge = hM(d, x, z) - chord;
    if (bulge > worst) worst = bulge;
  }
  return worst;
}

/**
 * Preveri traso žičnice in izračuna stebre.
 * a, b = {x,z}; vrne { valid, reason, length, vertical, grade, bottom, top, towers[], rideTimeSec }
 */
function planLiftLine(d, a, b, typeId, opts = {}) {
  const T = LIFT_TYPES[typeId];
  let A = { x: a.x, z: a.z, y: hM(d, a.x, a.z) };
  let B = { x: b.x, z: b.z, y: hM(d, b.x, b.z) };
  if (A.y > B.y) { const t = A; A = B; B = t; }
  const length = Math.hypot(B.x - A.x, B.z - A.z);
  const vertical = B.y - A.y;
  const slopeLen = Math.hypot(length, vertical);
  const grade = length > 0 ? vertical / length : 0;
  const res = {
    valid: true, reason: null, type: typeId, bottom: A, top: B,
    length, slopeLength: slopeLen, vertical, grade, towers: [],
    rideTimeSec: T ? slopeLen / T.speed : 0
  };
  if (!T) { res.valid = false; res.reason = "type"; return res; }
  if (!inside(d, A.x, A.z, 10) || !inside(d, B.x, B.z, 10)) { res.valid = false; res.reason = "bounds"; }
  if (!opts.ignoreLimits) {
    if (length < 80) { res.valid = false; res.reason = "short"; }
    else if (slopeLen > T.maxLength) { res.valid = false; res.reason = "tooLong"; }
    else if (vertical > T.maxVertical || grade > T.maxGradient) { res.valid = false; res.reason = "tooSteep"; }
  }
  if (d.lake) {
    for (const p of [A, B]) if (Math.hypot(p.x - d.lake.x, p.z - d.lake.z) < d.lake.r) { res.valid = false; res.reason = "water"; }
  }

  // stebri: kabel sledi terenu – vsak steber ima nazivno višino, nad
  // izboklinami pa se dvigne toliko, da ima vrv med stebri dovolj odmika.
  const vis = T.visual || {};
  const baseTower = vis.towerHeight || 10;
  const maxTower = baseTower * 2.6;
  const minClear = T.category === "surface" ? 1.2 : Math.max(3, (vis.cableHeight || 8) * 0.45);
  const n = Math.max(1, Math.round(length / T.towerSpacing));
  const stationH = (vis.stationSize ? vis.stationSize[1] : 5) * 0.8;
  const sup = [{ x: A.x, z: A.z, g: A.y, h: stationH, fixed: true }];
  for (let s = 1; s < n; s++) {
    const t = s / n;
    const x = A.x + (B.x - A.x) * t, z = A.z + (B.z - A.z) * t;
    sup.push({ x, z, g: hM(d, x, z), h: baseTower, t, fixed: false });
  }
  sup.push({ x: B.x, z: B.z, g: B.y, h: stationH, fixed: true });

  let blocked = false;
  const samples = 10;
  for (let iter = 0; iter < 40; iter++) {
    let changed = false;
    for (let k = 0; k < sup.length - 1; k++) {
      const p = sup[k], q = sup[k + 1];
      const pt = p.g + p.h, qt = q.g + q.h;
      let worst = 0;
      for (let s = 1; s < samples; s++) {
        const t = s / samples;
        const sag = Math.sin(t * Math.PI) * 0.012 * Math.hypot(q.x - p.x, q.z - p.z) * 0.25;
        const cable = lerp(pt, qt, t) - sag;
        const deficit = minClear - (cable - hM(d, lerp(p.x, q.x, t), lerp(p.z, q.z, t)));
        if (deficit > worst) worst = deficit;
      }
      if (worst > 0.05) {
        // dvigni nižji (ali oba premična) steber
        const targets = [p, q].filter((s) => !s.fixed);
        if (!targets.length) { blocked = true; continue; }
        for (const s of targets) {
          s.h += worst / targets.length + 0.25;
          if (s.h > maxTower) { s.h = maxTower; blocked = true; }
        }
        changed = true;
      }
    }
    if (!changed) break;
  }
  res.towers = sup.filter((s) => !s.fixed).map((s) => ({ x: s.x, z: s.z, y: s.g, h: s.h, t: s.t }));
  res.cable = sup.map((s) => ({ x: s.x, z: s.z, y: s.g + s.h }));
  if (blocked && !opts.ignoreLimits) { res.valid = false; res.reason = res.reason || "terrain"; }
  res.terrainBlocked = blocked;
  return res;
}

function chooseLiftType(len, vert, role) {
  if (role === "beginner") return "tbar";
  const slope = Math.hypot(len, vert);
  const fits = (id) => slope <= LIFT_TYPES[id].maxLength && vert <= LIFT_TYPES[id].maxVertical && vert / Math.max(len, 1) <= LIFT_TYPES[id].maxGradient;
  if (role === "access" && slope > 1500 && fits("gondola")) return "gondola";
  if (role !== "upper" && role !== "access" && slope < 700 && vert < 220 && fits("tbar")) return "tbar";
  if (slope < 1500 && vert < 450 && fits("chair2")) return "chair2";
  if (fits("chair4d")) return "chair4d";
  return "gondola";
}

function makeLift(d, a, b, type, name, source, osmId) {
  const plan = planLiftLine(d, a, b, type, { ignoreLimits: true });
  return {
    id: null,
    osmId: osmId || null,
    name: name || null,
    type,
    source,
    bottom: plan.bottom,
    top: plan.top,
    length: plan.length,
    slopeLength: plan.slopeLength,
    vertical: plan.vertical,
    grade: plan.grade,
    rideTimeSec: plan.rideTimeSec,
    towers: plan.towers,
    cable: plan.cable,
    imported: source === "osm",
    routeValid: planLiftLine(d, a, b, type).valid,
    starter: false
  };
}

function liftConflicts(d, a, b, lifts, ignore) {
  let penalty = 0;
  for (const L of lifts) {
    if (L === ignore) continue;
    const nearShared = Math.hypot(a.x - L.top.x, a.z - L.top.z) < 90 || Math.hypot(a.x - L.bottom.x, a.z - L.bottom.z) < 90;
    if (!nearShared && segIntersect(a.x, a.z, b.x, b.z, L.bottom.x, L.bottom.z, L.top.x, L.top.z)) return Infinity;
    const mx = (a.x + b.x) / 2, mz = (a.z + b.z) / 2;
    const dm = distPointSeg(mx, mz, L.bottom.x, L.bottom.z, L.top.x, L.top.z);
    if (dm < 90) penalty += (90 - dm) * 6;
    const dt = distPointSeg(b.x, b.z, L.bottom.x, L.bottom.z, L.top.x, L.top.z);
    if (dt < 60) penalty += (60 - dt) * 10;
  }
  return penalty;
}

/** Iskanje najboljše trase iz točke "from" */
function planLift(d, from, cfg, lifts, rng) {
  const range = d.ski.top - d.ski.base;
  const radii = 7, dirs = 48;
  const cands = [];
  for (let ai = 0; ai < dirs; ai++) {
    const ang = (ai / dirs) * Math.PI * 2 + rng() * 0.05;
    const cx = Math.cos(ang), cz = Math.sin(ang);
    for (let ri = 0; ri < radii; ri++) {
      const r = lerp(cfg.minLen, cfg.maxLen, ri / (radii - 1));
      const tx = from.x + cx * r, tz = from.z + cz * r;
      if (!inside(d, tx, tz, 120)) continue;
      if (d.lake && Math.hypot(tx - d.lake.x, tz - d.lake.z) < d.lake.r + 60) continue;
      const ty = hM(d, tx, tz);
      const t = (ty - d.ski.base) / range;
      if (t < cfg.minT || t > cfg.maxT) continue;
      const vert = ty - from.y;
      if (vert < (cfg.minVert || 60)) continue;
      const grade = vert / r;
      if (grade > (cfg.maxGrade || 0.85)) continue;
      const top = { x: tx, z: tz, y: ty };
      const bulge = lineBulge(d, from, top);
      if (bulge > (cfg.maxBulge || 22) * 2.2) continue; // grobi filter, stebre preveri planLiftLine
      if (siteSlope(d, tx, tz, 16) > (cfg.maxSiteSlope || 30)) continue;
      const conflict = liftConflicts(d, from, top, lifts);
      if (conflict === Infinity) continue;
      const score = vert * (cfg.vertWeight || 1) - Math.abs(t - cfg.idealT) * range * 1.4 - r * 0.04 - conflict - Math.max(0, bulge) * 4 + rng() * 40;
      cands.push({ top, score, r, vert });
    }
  }
  // najboljši kandidati → končno preverjanje s stebri (planLiftLine)
  cands.sort((a, b) => b.score - a.score);
  for (let c = 0; c < Math.min(cands.length, 30); c++) {
    const k = cands[c];
    const type = cfg.type || chooseLiftType(k.r, k.vert, cfg.role);
    if (planLiftLine(d, from, k.top, type).valid) return makeLift(d, from, k.top, type, null, "procedural");
    // rezerva: gondola ima višje stebre in daljši doseg
    if (!cfg.type && type !== "gondola" && cfg.role !== "beginner" && planLiftLine(d, from, k.top, "gondola").valid) {
      return makeLift(d, from, k.top, "gondola", null, "procedural");
    }
  }
  return null;
}

/* =====================================================================
   11. PROGE: sledenje navzdol, statistika, težavnost
   ===================================================================== */
function pisteWidth(diff) {
  return { green: 40, blue: 38, red: 34, black: 30, freeride: 55, park: 45, slalom: 30 }[diff] || 35;
}

/** Postavi točke na teren (y) in jih po želji prevzorči */
function snapPath(d, pts, step = 10) {
  const r = step ? resamplePath(pts, step) : pts;
  return r.map((p) => ({ x: p.x, z: p.z, y: hM(d, p.x, p.z) }));
}

/** Statistika poti: dolžina, višinska razlika, povprečni in največji naklon */
function pathStats(d, pts) {
  let length = 0;
  for (let i = 1; i < pts.length; i++) length += Math.hypot(pts[i].x - pts[i - 1].x, pts[i].z - pts[i - 1].z);
  const y0 = pts.length ? (pts[0].y !== undefined ? pts[0].y : hM(d, pts[0].x, pts[0].z)) : 0;
  const yl = pts.length ? (pts[pts.length - 1].y !== undefined ? pts[pts.length - 1].y : hM(d, pts[pts.length - 1].x, pts[pts.length - 1].z)) : 0;
  const vertical = y0 - yl;
  // naklon na ~50 m oknih; "maxGrade" = 85. percentil (merodajen odsek proge),
  // "peakGrade" = absolutni maksimum (najstrmejša točka)
  const Y = (p) => (p.y !== undefined ? p.y : hM(d, p.x, p.z));
  const grades = [];
  let j = 0, acc = 0;
  for (let i = 1; i < pts.length; i++) {
    acc += Math.hypot(pts[i].x - pts[i - 1].x, pts[i].z - pts[i - 1].z);
    while (acc > 50 && j < i) {
      grades.push((Y(pts[j]) - Y(pts[i])) / acc);
      acc -= Math.hypot(pts[j + 1].x - pts[j].x, pts[j + 1].z - pts[j].z);
      j++;
    }
  }
  const avgGrade = length > 0 ? vertical / length : 0;
  let maxGrade = avgGrade, peakGrade = avgGrade;
  if (grades.length) {
    grades.sort((a, b) => a - b);
    maxGrade = Math.max(avgGrade, grades[Math.min(grades.length - 1, Math.floor(grades.length * 0.85))]);
    peakGrade = Math.max(avgGrade, grades[grades.length - 1]);
  }
  return { length, vertical, avgGrade, maxGrade, peakGrade };
}

/**
 * Utrjevanje (planiranje) terena vzdolž proge: zgladi vzdolžni profil in
 * delno izravna prečni naklon. Tako so proge gladke tudi za fiziko smučanja.
 */
function gradePiste(d, piste, strength = 0.85) {
  const pts = piste.points;
  if (pts.length < 4) return;
  // zglajen vzdolžni profil (drseče povprečje ~80 m), brez vzponov
  const raw = pts.map((p) => hM(d, p.x, p.z));
  const prof = new Float32Array(raw.length);
  const w = 4;
  for (let i = 0; i < raw.length; i++) {
    let s = 0, n = 0;
    for (let k = -w; k <= w; k++) {
      const q = clamp(i + k, 0, raw.length - 1);
      s += raw[q];
      n++;
    }
    prof[i] = s / n;
  }
  prof[0] = raw[0];
  prof[raw.length - 1] = raw[raw.length - 1];
  for (let i = 1; i < prof.length; i++) if (prof[i] > prof[i - 1]) prof[i] = prof[i - 1] - 0.05;

  const N = d.N;
  const half = piste.width * 0.5;
  const blend = half + 22;
  const touched = new Map();
  for (let s = 0; s < pts.length - 1; s++) {
    const a = pts[s], b = pts[s + 1];
    const i0 = clamp(Math.floor((Math.min(a.x, b.x) - blend + d.half) / d.cell), 0, N - 1);
    const i1 = clamp(Math.ceil((Math.max(a.x, b.x) + blend + d.half) / d.cell), 0, N - 1);
    const j0 = clamp(Math.floor((Math.min(a.z, b.z) - blend + d.half) / d.cell), 0, N - 1);
    const j1 = clamp(Math.ceil((Math.max(a.z, b.z) + blend + d.half) / d.cell), 0, N - 1);
    const dx = b.x - a.x, dz = b.z - a.z;
    const l2 = dx * dx + dz * dz || 1;
    for (let j = j0; j <= j1; j++) {
      const wz = -d.half + j * d.cell;
      for (let i = i0; i <= i1; i++) {
        const wx = -d.half + i * d.cell;
        const t = clamp(((wx - a.x) * dx + (wz - a.z) * dz) / l2, 0, 1);
        const cx = a.x + dx * t, cz = a.z + dz * t;
        const dist = Math.hypot(wx - cx, wz - cz);
        if (dist > blend) continue;
        const k = j * N + i;
        const prev = touched.get(k);
        if (prev && prev.dist <= dist) continue;
        const centerOrig = lerp(raw[s], raw[s + 1], t);
        const centerTarget = lerp(prof[s], prof[s + 1], t);
        touched.set(k, { dist, centerOrig, centerTarget });
      }
    }
  }
  for (const [k, v] of touched) {
    const orig = d.heights[k];
    const cross = (orig - v.centerOrig) * 0.3; // ohrani 30 % prečnega naklona
    const target = v.centerTarget + cross;
    const wgt = (1 - smoothstep(half * 0.8, blend, v.dist)) * strength;
    d.heights[k] = lerp(orig, target, wgt);
  }
  // posodobi točke in statistiko
  for (const p of pts) p.y = hM(d, p.x, p.z);
  const st = pathStats(d, pts);
  Object.assign(piste, { length: st.length, vertical: st.vertical, avgGrade: st.avgGrade, maxGrade: st.maxGrade, peakGrade: st.peakGrade });
}

/** Težavnost po evropskem standardu iz največjega naklona */
function classifyDifficulty(maxGrade, avgGrade) {
  const pct = maxGrade * 100;
  const order = ["green", "blue", "red", "black"];
  for (const k of order) {
    if (pct <= DIFFICULTIES[k].maxGrade * 1.15 && (k !== "green" || avgGrade * 100 <= 12)) return k;
  }
  return "black";
}

function makePiste(d, pts, diff, name, source, osmId) {
  const snapped = pts[0] && pts[0].y !== undefined ? pts : snapPath(d, pts, 0);
  const st = pathStats(d, snapped);
  return {
    id: null,
    osmId: osmId || null,
    name: name || null,
    diff,
    source,
    points: snapped,
    length: st.length,
    vertical: st.vertical,
    avgGrade: st.avgGrade,
    maxGrade: st.maxGrade,
    peakGrade: st.peakGrade,
    width: pisteWidth(diff),
    signature: false,
    starter: false
  };
}

/** Vodeno sledenje navzdol od start do target */
function traceDescent(d, start, target, cfg, lifts, pistes, rng) {
  const step = cfg.step || 14;
  const maxSteps = cfg.maxSteps || 650;
  const arrive = cfg.arriveDist || 40;
  let x = start.x, z = start.z, y = hM(d, x, z);
  const pts = [{ x, z }];
  const initDist = Math.max(1, Math.hypot(target.x - x, target.z - z));
  const phase = rng() * Math.PI * 2;
  const g = {};
  grad(d, x, z, g);
  let hx = g.downX || (target.x - x) / initDist;
  let hz = g.downZ || (target.z - z) / initDist;
  let reached = false;

  for (let s = 0; s < maxSteps; s++) {
    const tdx = target.x - x, tdz = target.z - z;
    const distT = Math.hypot(tdx, tdz);
    if (distT < arrive) { pts.push({ x: target.x, z: target.z }); reached = true; break; }
    const tx = tdx / distT, tz = tdz / distT;
    grad(d, x, z, g);
    const wT = clamp(0.35 + (1 - distT / initDist) * 0.55, 0.35, 0.92);
    let desx = (g.downX || tx) * (1 - wT) + tx * wT;
    let desz = (g.downZ || tz) * (1 - wT) + tz * wT;
    const wig = Math.sin(s * 0.17 + phase) * (cfg.wiggle || 0.3);
    const cw = Math.cos(wig), sw = Math.sin(wig);
    const rx = desx * cw - desz * sw, rz = desx * sw + desz * cw;
    const dl = Math.hypot(rx, rz) || 1;
    desx = rx / dl; desz = rz / dl;

    let bestC = Infinity, bx = 0, bz = 0, by = 0, bhx = 0, bhz = 0;
    for (let k = -7; k <= 7; k++) {
      const a = (k * 10) / DEG;
      const ca = Math.cos(a), sa = Math.sin(a);
      const dx = desx * ca - desz * sa, dz = desx * sa + desz * ca;
      const nx = x + dx * step, nz = z + dz * step;
      if (!inside(d, nx, nz, 60)) continue;
      if (d.lake && Math.hypot(nx - d.lake.x, nz - d.lake.z) < d.lake.r + 20) continue;
      const ny = hM(d, nx, nz);
      const drop = y - ny;
      if (drop < -1.2) continue;
      const gr = drop / step;
      let cost = Math.abs(gr - cfg.targetGrade) * 6;
      if (gr > cfg.maxGrade) cost += (gr - cfg.maxGrade) * 30;
      cost += Math.abs(a) * 0.6;
      cost += (1 - (dx * tx + dz * tz)) * 1.6 * wT;
      const turn = Math.acos(clamp(dx * hx + dz * hz, -1, 1));
      cost += turn * 0.8;
      if (cfg.avoidLifts !== false) {
        for (const L of lifts) {
          const dd = distPointSeg(nx, nz, L.bottom.x, L.bottom.z, L.top.x, L.top.z);
          const nearEnd = Math.hypot(nx - L.bottom.x, nz - L.bottom.z) < 70 || Math.hypot(nx - L.top.x, nz - L.top.z) < 70;
          if (dd < 24 && !nearEnd) cost += 4;
        }
      }
      if (pistes && distT > 220) {
        for (const p of pistes) {
          const bb = p.bbox;
          if (bb && (nx < bb.minX - 30 || nx > bb.maxX + 30 || nz < bb.minZ - 30 || nz > bb.maxZ + 30)) continue;
          if (distToPolyline(nx, nz, p.pts || p.points) < 26) { cost += 0.9; break; }
        }
      }
      if (cost < bestC) { bestC = cost; bx = nx; bz = nz; by = ny; bhx = dx; bhz = dz; }
    }
    if (bestC === Infinity) break;
    x = bx; z = bz; y = by; hx = bhx; hz = bhz;
    pts.push({ x, z });
    if (y < target.y - 45 && distT > 200) break;
  }

  if (!reached) {
    const last = pts[pts.length - 1];
    const dl = Math.hypot(target.x - last.x, target.z - last.z);
    if (dl < 260 && hM(d, last.x, last.z) >= target.y - 25) {
      pts.push({ x: target.x, z: target.z });
      reached = true;
    }
  }
  return { pts, reached };
}

/* =====================================================================
   12. PROCEDURALNA POSTAVITEV (žičnice, proge, vas)
   ===================================================================== */
function findVillage(d) {
  if (d.map) return { x: d.map.village.x, z: d.map.village.z, y: hM(d, d.map.village.x, d.map.village.z) };
  const target = d.resort.accessBase || d.resort.elevation.base;
  const range = Math.max(200, d.maxH - d.minH);
  const margin = d.sizeM * 0.1;
  const step = Math.max(d.cell * 2, 40);
  let hint = d.hints.village || null;
  let hintW = 2.5;
  if (d.lifts.length) {
    const low = d.lifts.reduce((a, l) => (l.bottom.y < a.bottom.y ? l : a));
    hint = { x: low.bottom.x, z: low.bottom.z };
    hintW = 9;
  }
  let best = null, bestScore = Infinity;
  for (let z = -d.half + margin; z <= d.half - margin; z += step) {
    for (let x = -d.half + margin; x <= d.half - margin; x += step) {
      if (d.lake && Math.hypot(x - d.lake.x, z - d.lake.z) < d.lake.r + 120) continue;
      const y = hM(d, x, z);
      const s = siteSlope(d, x, z, 60);
      let score = (Math.abs(y - target) / range) * 4 + s / 6;
      if (hint) score += (Math.hypot(x - hint.x, z - hint.z) / d.sizeM) * hintW;
      if (score < bestScore) { bestScore = score; best = { x, z, y }; }
    }
  }
  return best || { x: 0, z: d.half * 0.6, y: hM(d, 0, d.half * 0.6) };
}

/** Točka "dist" metrov navzgor od p (po gradientu) */
function uphillOffset(d, p, dist) {
  const g = grad(d, p.x, p.z, {});
  const ux = -g.downX || 0, uz = -g.downZ || -1;
  const x = p.x + ux * dist, z = p.z + uz * dist;
  return { x, z, y: hM(d, x, z) };
}

/** Rezerva: žičnica po poti vzpona (zagotovo veljavna smer) */
function ascentLift(d, from, maxLen, role) {
  let x = from.x, z = from.z;
  const g = {};
  let traveled = 0;
  // smer proti najvišji točki v okolici (za ravno dolinsko dno)
  let hx = 0, hz = 0, hy = -Infinity;
  for (let a = 0; a < 24; a++) {
    const ang = (a / 24) * Math.PI * 2;
    const px = from.x + Math.cos(ang) * maxLen * 0.8, pz = from.z + Math.sin(ang) * maxLen * 0.8;
    if (!inside(d, px, pz, 150)) continue;
    const py = hM(d, px, pz);
    if (py > hy) { hy = py; hx = Math.cos(ang); hz = Math.sin(ang); }
  }
  while (traveled < maxLen) {
    grad(d, x, z, g);
    let ux = -g.downX, uz = -g.downZ;
    if (g.slope < 0.03) { ux = hx; uz = hz; }
    else { ux = ux * 0.7 + hx * 0.3; uz = uz * 0.7 + hz * 0.3; }
    const ul = Math.hypot(ux, uz) || 1;
    const nx = x + (ux / ul) * 20, nz = z + (uz / ul) * 20;
    if (!inside(d, nx, nz, 150)) break;
    x = nx; z = nz; traveled += 20;
    if (hM(d, x, z) > d.ski.top) break;
  }
  const len = Math.hypot(x - from.x, z - from.z);
  if (len < 150) return null;
  const top = { x, z, y: hM(d, x, z) };
  return makeLift(d, from, top, chooseLiftType(len, top.y - from.y, role), null, "procedural");
}

function generateLifts(d, rng) {
  const R = d.resort;
  const range = d.ski.top - d.ski.base;
  const lifts = [];
  const village = d.village;
  const deepValley = village.y < d.ski.base - 150;

  // 1) dostopna žičnica iz vasi
  const b1 = uphillOffset(d, village, 90);
  const gMax = LIFT_TYPES.gondola.maxLength * 0.92;
  let L1 = planLift(d, b1, deepValley
    ? { minLen: 700, maxLen: gMax, minT: -0.6, maxT: 0.5, idealT: 0.1, minVert: 200, maxGrade: 1.0, role: "access", type: "gondola", maxBulge: 45, vertWeight: 2 }
    : { minLen: 700, maxLen: LIFT_TYPES.gondola.maxLength * 0.85, minT: 0.3, maxT: 0.75, idealT: 0.5, role: "access" }, lifts, rng);
  if (!L1) L1 = planLift(d, b1, { minLen: 400, maxLen: gMax, minT: -1, maxT: 1.05, idealT: 0.45, minVert: 80, maxGrade: 1.0, role: "access", maxBulge: 60, vertWeight: 2 }, lifts, rng);
  if (!L1) L1 = ascentLift(d, b1, 2600, "access");
  const hubs = [];
  if (L1) { L1.role = "access"; lifts.push(L1); hubs.push(L1.top); }

  const target = clamp(Math.round(R.verticalDrop / 300) + 2, 3, 7);
  const bigRange = range > 1400;

  // 2) zgornje žičnice proti vrhu
  let guard = 0;
  while (lifts.length < target - 1 && guard++ < 40) {
    let hub;
    if (hubs.length && rng() < 0.7) hub = hubs[Math.floor(rng() * hubs.length)];
    else {
      // naključna točka v spodnjem/srednjem smučarskem pasu
      let found = null;
      for (let k = 0; k < 30 && !found; k++) {
        const hx = (rng() * 2 - 1) * d.half * 0.85, hz = (rng() * 2 - 1) * d.half * 0.85;
        const ht = (hM(d, hx, hz) - d.ski.base) / range;
        if (ht > 0.12 && ht < 0.6 && siteSlope(d, hx, hz, 20) < 22 && Math.hypot(hx - village.x, hz - village.z) < d.half * 1.2) found = { x: hx, z: hz };
      }
      if (!found) continue;
      hub = found;
    }
    const ang = rng() * Math.PI * 2;
    const sx = hub.x + Math.cos(ang) * 45, sz = hub.z + Math.sin(ang) * 45;
    if (!inside(d, sx, sz, 150)) continue;
    const from = { x: sx, z: sz, y: hM(d, sx, sz) };
    const ft = (from.y - d.ski.base) / range;
    if (ft > 0.9) continue;
    const first = lifts.length <= 1;
    const L = planLift(d, from, {
      minLen: 450,
      maxLen: bigRange ? 3600 : 2100,
      minT: ft + 0.08,
      maxT: 1.04,
      idealT: first ? Math.min(1, ft + (bigRange ? 0.4 : 0.6)) : Math.min(0.97, ft + 0.35),
      minVert: 120,
      vertWeight: 1.5,
      maxBulge: bigRange ? 30 : 22,
      role: "upper"
    }, lifts, rng);
    if (L) { L.role = "upper"; lifts.push(L); hubs.push(L.top); }
  }

  // 3) stranska žičnica s srednjega pasu
  for (let tries = 0; tries < 80 && lifts.length < target; tries++) {
    const ang = rng() * Math.PI * 2, r = 400 + rng() * d.half * 0.9;
    const sx = village.x + Math.cos(ang) * r, sz = village.z + Math.sin(ang) * r;
    if (!inside(d, sx, sz, 200)) continue;
    const sy = hM(d, sx, sz);
    const st = (sy - d.ski.base) / range;
    if (st < 0.05 || st > 0.45 || siteSlope(d, sx, sz, 20) > 20) continue;
    const L = planLift(d, { x: sx, z: sz, y: sy }, { minLen: 500, maxLen: 1900, minT: st + 0.2, maxT: 0.95, idealT: 0.75, role: "side" }, lifts, rng);
    if (L) { L.role = "side"; lifts.push(L); }
  }

  // 4) začetniška vlečnica ob vasi (ali ob prvem smučarskem pasu v globoki dolini)
  const kidsBase = deepValley && L1 ? L1.top : village;
  let kids = null;
  for (let tries = 0; tries < 40 && !kids; tries++) {
    const ang = rng() * Math.PI * 2;
    const rr = 60 + rng() * (tries < 20 ? 160 : 380);
    const sx = kidsBase.x + Math.cos(ang) * rr;
    const sz = kidsBase.z + Math.sin(ang) * rr;
    if (!inside(d, sx, sz, 150)) continue;
    const from = { x: sx, z: sz, y: hM(d, sx, sz) };
    const L = planLift(d, from, { minLen: 200, maxLen: 750, minT: -2, maxT: 2, idealT: (from.y + 80 - d.ski.base) / range, minVert: 20, maxGrade: 0.32, role: "beginner", type: "tbar" }, lifts, rng);
    if (L && L.vertical < 180) kids = L;
  }
  if (!kids) {
    const L = ascentLift(d, uphillOffset(d, kidsBase, 50), 420, "beginner");
    if (L && liftConflicts(d, L.bottom, L.top, lifts) !== Infinity) kids = L;
  }
  if (kids) { kids.role = "beginner"; kids.type = "tbar"; kids.starter = true; lifts.push(kids); }
  return lifts;
}

const DIFF_GRADE = {
  green: { targetGrade: 0.1, maxGrade: 0.15, wiggle: 0.55 },
  blue: { targetGrade: 0.18, maxGrade: 0.27, wiggle: 0.45 },
  red: { targetGrade: 0.28, maxGrade: 0.42, wiggle: 0.3 },
  black: { targetGrade: 0.42, maxGrade: 0.7, wiggle: 0.18 },
  freeride: { targetGrade: 0.55, maxGrade: 0.95, wiggle: 0.12 }
};

async function generatePistes(d, rng) {
  const pistes = [];
  const village = d.village;
  const traced = [];
  // rezervni cilji: spodnje postaje drugih žičnic in vas
  const fallbackTargets = (start, exclude) => {
    const sy = hM(d, start.x, start.z);
    const list = d.lifts
      .filter((L) => L.bottom.y < sy - 60)
      .map((L) => endNear(L));
    list.push({ x: village.x, z: village.z, y: village.y });
    return list
      .filter((t) => !exclude || Math.hypot(t.x - exclude.x, t.z - exclude.z) > 50)
      .sort((a, b) => Math.hypot(a.x - start.x, a.z - start.z) - Math.hypot(b.x - start.x, b.z - start.z))
      .slice(0, 3);
  };
  const add = (start, target, diff, opts = {}) => {
    const cfg = { ...DIFF_GRADE[diff], ...opts };
    let r = traceDescent(d, start, target, cfg, d.lifts, traced, rng);
    if (!r.reached) {
      for (const alt of fallbackTargets(start, target)) {
        r = traceDescent(d, start, alt, cfg, d.lifts, traced, rng);
        if (r.reached) break;
        // drugi poskus z bolj prilagodljivim naklonom
        r = traceDescent(d, start, alt, { ...cfg, maxGrade: cfg.maxGrade * 1.4, wiggle: cfg.wiggle * 0.5 }, d.lifts, traced, rng);
        if (r.reached) break;
      }
    }
    if (!r.reached || polylineLength(r.pts) < 150) return null;
    let pts = chaikin(r.pts, 2);
    pts = snapPath(d, pts, 10);
    const p = makePiste(d, pts, diff, null, "procedural");
    if (diff !== "freeride") {
      gradePiste(d, p, 0.85);
      p.diff = classifyDifficulty(p.maxGrade, p.avgGrade);
      p.width = pisteWidth(p.diff);
    }
    p.intended = diff;
    pistes.push(p);
    const bbox = { minX: Infinity, maxX: -Infinity, minZ: Infinity, maxZ: -Infinity };
    for (const q of pts) {
      if (q.x < bbox.minX) bbox.minX = q.x;
      if (q.x > bbox.maxX) bbox.maxX = q.x;
      if (q.z < bbox.minZ) bbox.minZ = q.z;
      if (q.z > bbox.maxZ) bbox.maxZ = q.z;
    }
    traced.push({ pts: pts.filter((_, i) => i % 3 === 0), bbox });
    return p;
  };
  const endNear = (L) => {
    // prihod tik pod spodnjo postajo
    const g = grad(d, L.bottom.x, L.bottom.z, {});
    const ox = g.downX || 0, oz = g.downZ || 0;
    return { x: L.bottom.x + ox * 20, z: L.bottom.z + oz * 20, y: L.bottom.y };
  };
  const startNear = (L) => {
    const g = grad(d, L.top.x, L.top.z, {});
    return { x: L.top.x + (g.downX || 0) * 25, z: L.top.z + (g.downZ || 0) * 25 };
  };

  const sorted = [...d.lifts].sort((a, b) => b.top.y - a.top.y);
  for (const L of sorted) {
    const start = startNear(L);
    const target = endNear(L);
    await nextFrame();
    if (L.role === "beginner" || (L.type === "tbar" && L.vertical < 170)) {
      const p = add(start, target, "green", { arriveDist: 30 });
      if (p) p.starter = !!L.starter;
      continue;
    }
    const lg = L.vertical / Math.max(L.length, 1);
    const main = lg > 0.38 ? "red" : lg > 0.22 ? "blue" : "blue";
    add(start, target, main);
    if (L.length > 850) add(start, target, main === "red" ? "black" : rng() < 0.5 ? "red" : "green");
  }

  // dolinska proga z najvišje žičnice do vasi
  if (sorted.length) {
    const top = sorted[0];
    const access = d.lifts.find((l) => l.role === "access") || sorted[sorted.length - 1];
    if (top !== access) add(startNear(top), endNear(access), rng() < 0.5 ? "red" : "blue", { maxSteps: 900 });
  }

  // freeride
  const wantsFreeride = (d.resort.pistes || []).some((p) => p.diff === "freeride");
  if (wantsFreeride && sorted.length) {
    const top = sorted[0];
    const tgt = sorted.length > 1 ? endNear(sorted[1]) : endNear(top);
    add(startNear(top), tgt, "freeride", { avoidLifts: false, maxSteps: 700 });
  }
  return pistes;
}

/** Imena prog in žičnic: resnična imena iz data.js, vrhovi za žičnice */
function assignNames(d) {
  const used = new Set(d.pistes.filter((p) => p.name).map((p) => p.name));
  const pool = (d.resort.pistes || []).filter((p) => !used.has(p.name));
  // podpisna proga = najdaljša z ujemajočo težavnostjo
  const sig = pool.find((p) => p.signature);
  const unnamed = d.pistes.filter((p) => !p.name);
  if (sig && unnamed.length) {
    const cand = unnamed.filter((p) => p.diff === sig.diff);
    const pick = (cand.length ? cand : unnamed).reduce((a, b) => (b.length > a.length ? b : a));
    pick.name = sig.name;
    pick.signature = true;
    used.add(sig.name);
  }
  for (const p of d.pistes) {
    if (p.name) continue;
    const match = pool.find((r) => !used.has(r.name) && r.diff === p.diff) || pool.find((r) => !used.has(r.name));
    if (match) { p.name = match.name; used.add(match.name); }
  }
  let n = 1;
  for (const p of d.pistes) if (!p.name) p.name = `${d.resort.name.split(/[ /]/)[0]} ${n++}`;

  const liftNames = new Map();
  for (const L of d.lifts) {
    if (L.name) continue;
    let best = null, bd = Infinity;
    for (const pk of d.peaks) {
      const dd = Math.hypot(pk.x - L.top.x, pk.z - L.top.z);
      if (dd < bd) { bd = dd; best = pk; }
    }
    const clean = (s) => s.replace(/\s*\(.*?\)\s*/g, " ").split(" / ")[0].trim();
    let base = best && bd < d.sizeM * 0.6 ? clean(best.name) : clean(d.resort.name);
    if (L.role === "beginner") base = `${base} Kids`;
    const cnt = (liftNames.get(base) || 0) + 1;
    liftNames.set(base, cnt);
    const roman = ["", " II", " III", " IV", " V", " VI", " VII", " VIII"];
    L.name = base + (cnt - 1 < roman.length ? roman[cnt - 1] : ` ${cnt}`);
  }
}

/** Starter: najkrajša/najnižja žičnica ob vasi + njena proga */
function markStarter(d) {
  if (d.lifts.some((l) => l.starter)) return;
  if (!d.lifts.length) return;
  const v = d.village;
  const cand = [...d.lifts].sort((a, b) => {
    const sa = a.vertical + Math.hypot(a.bottom.x - v.x, a.bottom.z - v.z) * 0.3;
    const sb = b.vertical + Math.hypot(b.bottom.x - v.x, b.bottom.z - v.z) * 0.3;
    return sa - sb;
  });
  const L = cand[0];
  L.starter = true;
  let best = null, bd = Infinity;
  for (const p of d.pistes) {
    if (p.diff !== "green" && p.diff !== "blue") continue;
    const a = p.points[0], b = p.points[p.points.length - 1];
    const dd = Math.hypot(a.x - L.top.x, a.z - L.top.z) + Math.hypot(b.x - L.bottom.x, b.z - L.bottom.z);
    if (dd < bd) { bd = dd; best = p; }
  }
  if (best && bd < 600) best.starter = true;
}

function findJunctions(d) {
  const out = [];
  const near = (x, z) => out.some((j) => Math.hypot(j.x - x, j.z - z) < 70);
  for (let a = 0; a < d.pistes.length; a++) {
    const A = d.pistes[a];
    for (let b = a + 1; b < d.pistes.length; b++) {
      const B = d.pistes[b];
      for (let i = 0; i < A.points.length; i += 2) {
        const p = A.points[i];
        if (distToPolyline(p.x, p.z, B.points) < 18 && !near(p.x, p.z)) {
          out.push({ x: p.x, z: p.z, y: p.y, pistes: [A.id, B.id] });
          i += 12;
        }
      }
    }
  }
  return out;
}

async function buildLayout(d, rng) {
  d.village = findVillage(d);
  const hadLifts = d.lifts.length > 0;
  const hadPistes = d.pistes.length > 0;
  if (!hadLifts) d.lifts = generateLifts(d, rng);
  d.lifts.forEach((l, i) => { l.id = `L${i + 1}`; });
  if (!hadPistes) d.pistes = await generatePistes(d, rng);
  d.pistes.forEach((p, i) => { p.id = `P${i + 1}`; });
  // utrjevanje je spremenilo teren → osveži postaje, stebre, točke prog in vas
  if (!hadPistes) {
    d.lifts = d.lifts.map((L) => {
      const fresh = makeLift(d, L.bottom, L.top, L.type, L.name, L.source, L.osmId);
      return Object.assign(fresh, { id: L.id, role: L.role, starter: L.starter, imported: L.imported });
    });
    for (const p of d.pistes) for (const q of p.points) q.y = hM(d, q.x, q.z);
    d.village.y = hM(d, d.village.x, d.village.z);
  }
  d.layoutSource = hadLifts && hadPistes ? "osm" : hadLifts || hadPistes ? "mixed" : "procedural";
  assignNames(d);
  markStarter(d);
  d.junctions = findJunctions(d);
}

/* =====================================================================
   13. SEKTORJI
   ===================================================================== */
function sectorAt(d, y) {
  const t = (y - d.ski.base) / Math.max(1, d.ski.top - d.ski.base);
  const hasGlacier = !!(d.resort.features && d.resort.features.glacier);
  for (const s of SECTORS) {
    if (s.requiresGlacier && !hasGlacier) continue;
    if (t >= s.band[0] && t < s.band[1]) return s;
  }
  if (t < 0) return SECTORS[0];
  return hasGlacier ? SECTORS[3] : SECTORS[2];
}

/* =====================================================================
   14. GRADBENE PARCELE
   ===================================================================== */
function allowedFor(zone, kind) {
  if (kind === "parking") return ["parking"];
  const list = Object.values(BUILDINGS).filter((b) => b.placement.includes(zone)).map((b) => b.id);
  for (const inf of Object.values(INFRASTRUCTURE)) {
    if (inf.id !== "parking" && inf.placement.includes(zone)) list.push(inf.id);
  }
  return list;
}

/** Teren pod parkiriščem, cesto in vasjo se zravna, preden nastaneta relief in gozd */
/* ---------- Smuk z vrha Zvoha: start tik pod izstopom s sedežnice, navožen sneg na grebenu in v ravnini nad Plažo ---------- */
const RACE_LINE = [[609,-1755],[600,-1738],[586,-1721],[565,-1702],[542,-1683],[520,-1663],[498,-1642],[478,-1620],[459,-1597],[441,-1573],[424,-1548],[408,-1522],[392,-1497],[376,-1472],[360,-1446],[343,-1422],[323,-1399],[298,-1384],[269,-1378],[240,-1382],[212,-1393],[188,-1405],[159,-1424],[135,-1441],[110,-1457],[85,-1473],[59,-1489],[32,-1501],[3,-1511],[-25,-1515],[-55,-1513],[-84,-1506],[-112,-1496],[-137,-1480],[-160,-1461],[-180,-1438],[-196,-1413],[-209,-1386],[-220,-1358],[-231,-1330],[-242,-1302],[-254,-1275],[-266,-1248],[-278,-1220],[-291,-1193],[-303,-1166],[-316,-1138],[-327,-1113],[-340,-1090],[-356,-1069],[-375,-1051],[-395,-1035]];
const SUMMIT_LAKE = { x: 648, z: -1796, rx: 35, rz: 37, y: 1956.7 };
function gradeRace(d) {
  const C = d.core; if (!C || !(700 < C.x1)) return; const H0 = C.H.slice(); d.gradeDy = (x, z) => coreH(C, x, z) - coreH({ ...C, H: H0 }, x, z); const path = resamplePath(chaikin(RACE_LINE.map(([x, z]) => ({ x, z })), 2), 8), n = path.length, h = path.map((p) => coreH(C, p.x, p.z)), cum = [0]; for (let i = 1; i < n; i++) cum.push(cum[i - 1] + Math.hypot(path[i].x - path[i - 1].x, path[i].z - path[i - 1].z));
  /* Smukaška trasa kot jo navozijo teptalci: gladek vzdolžni profil brez vzponov in grbin, 40 m široko, z rahlim nagibom v zavojih.
     T = zglajena višina z najmanjšim padcem, B = prečni nagib; rob se mehko zlije z naravnim pobočjem. */
  const L = cum[n - 1], ds = L / (n - 1), ss = (a, b, x) => { const k = clamp((x - a) / (b - a), 0, 1); return k * k * (3 - 2 * k); }, blur = (A, q) => { let X = A.slice(); for (let k = 0; k < q; k++) { const Y = X.slice(); for (let i = 1; i < X.length - 1; i++) Y[i] = (X[i - 1] + 2 * X[i] + X[i + 1]) / 4; X = Y; } return X; };
  const nor = path.map((p, i) => { const a = path[Math.max(0, i - 2)], b = path[Math.min(n - 1, i + 2)], l = Math.hypot(b.x - a.x, b.z - a.z) || 1; return [(b.z - a.z) / l, -(b.x - a.x) / l]; }), avg = path.map((p, i) => { let q = 0; for (const o of [-10, -5, 0, 5, 10]) q += coreH(C, p.x + nor[i][0] * o, p.z + nor[i][1] * o); return q / 5; });
  const drop = (s) => (s < 60 ? 0.2 : s > L - 50 ? 0.045 : s > L - 130 ? 0.08 : s > 1190 ? 0.098 : 0.16); let T = blur(avg, 14);
  for (let r = 0; r < 3; r++) { const F = T.slice(), G = T.slice(); for (let i = 1; i < n; i++) F[i] = Math.min(F[i], F[i - 1] - drop(cum[i]) * ds); for (let i = n - 2; i >= 0; i--) G[i] = Math.max(G[i], G[i + 1] + drop(cum[i]) * ds); T = blur(T.map((_, i) => (F[i] + G[i]) / 2), 6); }
  const tilt = blur(path.map((p, i) => clamp((coreH(C, p.x + nor[i][0] * 14, p.z + nor[i][1] * 14) - coreH(C, p.x - nor[i][0] * 14, p.z - nor[i][1] * 14)) / 28 * 0.5, -0.07, 0.07)), 20), best = new Map();
  for (let i = 0; i < n - 1; i++) { const p = path[i], q = path[i + 1], ex = q.x - p.x, ez = q.z - p.z, l2 = ex * ex + ez * ez || 1, R = 64; for (let b = Math.max(0, Math.ceil((Math.min(p.z, q.z) - R - C.z0) / C.s)); b <= Math.min(C.nz - 1, (Math.max(p.z, q.z) + R - C.z0) / C.s); b++) for (let a = Math.max(0, Math.ceil((Math.min(p.x, q.x) - R - C.x0) / C.s)); a <= Math.min(C.nx - 1, (Math.max(p.x, q.x) + R - C.x0) / C.s); a++) { const x = C.x0 + a * C.s, z = C.z0 + b * C.s, u0 = ((x - p.x) * ex + (z - p.z) * ez) / l2, u = clamp(u0, 0, 1), D = Math.hypot(x - p.x - ex * u, z - p.z - ez * u), k = b * C.nx + a, o = best.get(k); if (D < R && (!o || D < o[0])) best.set(k, [D, i + u, (x - p.x - ex * u) * lerp(nor[i][0], nor[i + 1][0], u) + (z - p.z - ez * u) * lerp(nor[i][1], nor[i + 1][1], u)]); } }
  const RW = (C.race = new Float32Array(C.nx * C.nz));      // 1 = steptana tekmovalna proga (brez valov in robov drugih prog)
  for (const [k, [D, f, o]] of best) { RW[k] = 1 - ss(20, 29, D); const i = Math.min(n - 2, Math.floor(f)), u = f - i, s = f * ds, t = lerp(T[i], T[i + 1], u) + lerp(tilt[i], tilt[i + 1], u) * clamp(o, -24, 24), r0 = lerp(9, 21, ss(8, 70, s)), w = 1 - ss(r0, r0 + lerp(7, 13, ss(8, 70, s)) + Math.abs(t - C.H[k]) * 2.6, D); if (w > 0) C.H[k] += (t - C.H[k]) * w; }
  d.raceT = T;
  gradeRace.M = {}; d.raceLine = path; d.raceTop = 30; d.summitLake = SUMMIT_LAKE; gradeZvon(d); gradeKris(d);
  // rob nasipa se mehko izteče v naravno pobočje (steptana proga ostane nedotaknjena)
  { const nx = C.nx, D = new Float32Array(C.H.length), Q = []; for (let k = 0; k < D.length; k++) D[k] = C.H[k] - H0[k]; const near = new Uint8Array(D.length); for (let k = 0; k < D.length; k++) if (Math.abs(D[k]) > 0.05) { const i = k % nx, j = (k / nx) | 0; for (let b = Math.max(2, j - 6); b <= Math.min(C.nz - 3, j + 6); b++) for (let a = Math.max(2, i - 6); a <= Math.min(nx - 3, i + 6); a++) near[b * nx + a] = 1; }
    for (let k = 0; k < D.length; k++) if (near[k] && C.race[k] < 0.02) Q.push(k); for (let r = 0; r < 14; r++) for (const k of r % 2 ? Q : Q.slice().reverse()) D[k] = (D[k] * 2 + D[k - 1] + D[k + 1] + D[k - nx] + D[k + nx]) / 6; for (const k of Q) C.H[k] = H0[k] + D[k]; }
}
/* ---------- Zvon Race: ista trasa do ravnine nad Plažo, nato mimo Plaže, skozi vsek pri Slani terasi in po Ropotu do zgornje postaje gondole ---------- */
const ZVON_LINE = [[-316,-1138],[-326,-1105],[-335,-1068],[-345,-1030],[-355,-990],[-367,-955],[-388,-925],[-415,-900],[-447,-874],[-485,-846],[-525,-815],[-565,-785],[-600,-752],[-631,-715],[-652,-672],[-667,-627],[-680,-582],[-697,-542],[-719,-511],[-748,-489],[-780,-472],[-818,-456],[-838,-447]];
function gradeZvon(d) {
  const C = d.core, k0 = RACE_LINE.findIndex((q) => q[0] === -316), full = resamplePath(chaikin([...RACE_LINE.slice(0, k0), ...ZVON_LINE].map(([x, z]) => ({ x, z })), 2), 8), n = full.length, cum = [0]; for (let i = 1; i < n; i++) cum.push(cum[i - 1] + Math.hypot(full[i].x - full[i - 1].x, full[i].z - full[i - 1].z));
  const ss = (a, b, x) => { const k = clamp((x - a) / (b - a), 0, 1); return k * k * (3 - 2 * k); }, blur = (A, q) => { let X = A.slice(); for (let k = 0; k < q; k++) { const Y = X.slice(); for (let i = 1; i < X.length - 1; i++) Y[i] = (X[i - 1] + 2 * X[i] + X[i + 1]) / 4; X = Y; } return X; };
  let j0 = 0, bd = 1e9; full.forEach((p, i) => { const q = Math.hypot(p.x + 303, p.z + 1166); if (q < bd) { bd = q; j0 = i; } }); const s0 = cum[j0], L = cum[n - 1], ds = L / (n - 1), y0 = coreH(C, full[j0].x, full[j0].z);
  const nor = full.map((p, i) => { const a = full[Math.max(0, i - 2)], b = full[Math.min(n - 1, i + 2)], l = Math.hypot(b.x - a.x, b.z - a.z) || 1; return [(b.z - a.z) / l, -(b.x - a.x) / l]; }), avg = full.map((p, i) => { let q = 0; for (const o of [-10, -5, 0, 5, 10]) q += coreH(C, p.x + nor[i][0] * o, p.z + nor[i][1] * o); return q / 5; });
  // ravnina mimo Plaže: enakomeren padec 7,5 %, naprej po naravnem pobočju z najmanj 9 %
  const S1 = 345, S2 = 425, line = (s) => y0 - 0.075 * (s - s0), T = avg.slice(); for (let i = j0; i < n; i++) { const s = cum[i] - s0; T[i] = lerp(line(cum[i]), avg[i], ss(S1, S2, s)); if (i > j0) T[i] = Math.min(T[i], T[i - 1] - (s < S2 ? 0.07 : cum[i] > L - 90 ? 0.05 : 0.09) * ds); }
  const B = blur(T, 16); for (let i = 0; i < n; i++) T[i] = lerp(T[i], B[i], ss(20, 90, cum[i] - s0));
  const tilt = blur(full.map((p, i) => clamp((coreH(C, p.x + nor[i][0] * 14, p.z + nor[i][1] * 14) - coreH(C, p.x - nor[i][0] * 14, p.z - nor[i][1] * 14)) / 28 * 0.5, -0.06, 0.06)), 20), best = new Map(), R = 72;
  for (let i = j0; i < n - 1; i++) { const p = full[i], q = full[i + 1], ex = q.x - p.x, ez = q.z - p.z, l2 = ex * ex + ez * ez || 1; for (let b = Math.max(0, Math.ceil((Math.min(p.z, q.z) - R - C.z0) / C.s)); b <= Math.min(C.nz - 1, (Math.max(p.z, q.z) + R - C.z0) / C.s); b++) for (let a = Math.max(0, Math.ceil((Math.min(p.x, q.x) - R - C.x0) / C.s)); a <= Math.min(C.nx - 1, (Math.max(p.x, q.x) + R - C.x0) / C.s); a++) { const x = C.x0 + a * C.s, z = C.z0 + b * C.s, u = clamp(((x - p.x) * ex + (z - p.z) * ez) / l2, 0, 1), D = Math.hypot(x - p.x - ex * u, z - p.z - ez * u), k = b * C.nx + a, o = best.get(k); if (D < R && (!o || D < o[0])) best.set(k, [D, i + u, (x - p.x - ex * u) * lerp(nor[i][0], nor[i + 1][0], u) + (z - p.z - ez * u) * lerp(nor[i][1], nor[i + 1][1], u)]); } }
  // tunel pod cesto s Plaže: na obeh straneh ozkega prehoda ostane snežni nasip do višine mostu
  let it = j0; bd = 1e9; full.forEach((p, i) => { const q = Math.hypot(p.x + 451, p.z + 871); if (i > j0 && q < bd) { bd = q; it = i; } });
  const sT = cum[it] - s0, a0 = full[it - 1], a1 = full[it + 1], la = Math.hypot(a1.x - a0.x, a1.z - a0.z); d.tunnel = { x: full[it].x, z: full[it].z, y: T[it], tx: (a1.x - a0.x) / la, tz: (a1.z - a0.z) / la, nx: nor[it][0], nz: nor[it][1], slope: (T[it - 1] - T[it + 1]) / (2 * ds), tilt: 0, hw: 5.6, half: 10, top: 7.2 };
  const wall = (s, o) => 7.6 * (1 - ss(9, 21, Math.abs(s - sT))) * ss(5.8, 11.5, Math.abs(o));
  for (let i = 0; i < n; i++) tilt[i] *= ss(14, 60, Math.abs(cum[i] - s0 - sT));
  for (const [k, [D, f, o]] of best) { const i = Math.min(n - 2, Math.floor(f)), u = f - i, s = f * ds - s0, e = ss(0, 50, s); C.race[k] = Math.max(C.race[k], (1 - ss(20, 29, D)) * e); const t = lerp(T[i], T[i + 1], u) + lerp(tilt[i], tilt[i + 1], u) * clamp(o, -24, 24) * e + wall(s, o), w = (1 - ss(20, 33 + Math.abs(t - C.H[k]) * 2.6, D)) * e; if (w > 0) C.H[k] += (t - C.H[k]) * w; }
  let e = n - 1; while (e > 0 && cum[e] > L - 42) e--; d.zvonLine = full.slice(0, e + 1); d.zvonFrom = j0; d.zvonTail = full.slice(j0);
}
/* ---------- Druga velika tekma: z Zvoha levo po grebenu, po navoženi polici pod vrhom Krvavca, mimo oddajnika po grebenu proti Domu in po modri progi na Kriško planino (po Janezovi vrisani črti) ---------- */
const KRIS_LINE = [[424,-1548],[415,-1518],[412,-1484,1853],[408,-1448,1844],[400,-1412,1837],[388,-1378,1830.5],[372,-1344,1824.5],[344,-1312,1818.5],[308,-1284,1813.5],[268,-1258,1809],[228,-1232,1804.5],[190,-1203,1800],[158,-1166,1795.5],[136,-1118,1790.5],[122,-1066,1785.5],[104,-1012,1780.5],[76,-962,1775.5],[50,-912,1770.5],[46,-862,1766],[46,-812,1759],[28,-772,1748],[10,-732,1738.5],[-8,-692,1730],[-34,-652,1721.5],[-62,-612,1712],[-86,-570,1700],[-114,-530,1686.5],[-156,-492,1672.5],[-196,-456,1660.5],[-236,-418,1649.5],[-255,-387,1641],[-259,-356,1631],[-249,-326,1620],[-227,-302,1609.5],[-198,-289,1600],[-155,-278,1587],[-96,-270,1571],[-37,-262,1556.5],[22,-252,1543.5],[76,-234,1530.5],[112,-210,1519],[146,-184,1507],[182,-157,1494]];
function gradeKris(d) {
  const C = d.core, k0 = RACE_LINE.findIndex((q) => q[0] === 424), full = resamplePath(chaikin([...RACE_LINE.slice(0, k0), ...KRIS_LINE].map(([x, z]) => ({ x, z })), 2), 8), n = full.length, cum = [0]; for (let i = 1; i < n; i++) cum.push(cum[i - 1] + Math.hypot(full[i].x - full[i - 1].x, full[i].z - full[i - 1].z));
  const ss = (a, b, x) => { const k = clamp((x - a) / (b - a), 0, 1); return k * k * (3 - 2 * k); }, blur = (A, q) => { let X = A.slice(); for (let k = 0; k < q; k++) { const Y = X.slice(); for (let i = 1; i < X.length - 1; i++) Y[i] = (X[i - 1] + 2 * X[i] + X[i + 1]) / 4; X = Y; } return X; };
  const near = (x, z) => { let b = 1e9, r = 0; full.forEach((p, i) => { const q = Math.hypot(p.x - x, p.z - z); if (q < b) { b = q; r = i; } }); return r; }, j0 = near(424, -1548), s0 = cum[j0], ds = cum[n - 1] / (n - 1), L = cum[n - 1];
  const nor = full.map((p, i) => { const a = full[Math.max(0, i - 2)], b = full[Math.min(n - 1, i + 2)], l = Math.hypot(b.x - a.x, b.z - a.z) || 1; return [(b.z - a.z) / l, -(b.x - a.x) / l]; }), T = full.map((p) => coreH(C, p.x, p.z)), K = KRIS_LINE.filter((q) => q.length > 2).map(([x, z, y]) => [near(x, z), y]); { const a = near(415, -1518); K.unshift([a, T[a]]); }
  for (let k = 1; k < K.length; k++) for (let i = K[k - 1][0]; i <= K[k][0]; i++) T[i] = lerp(K[k - 1][1], K[k][1], (i - K[k - 1][0]) / (K[k][0] - K[k - 1][0] || 1)); const B = blur(T, 14); for (let i = 0; i < n; i++) T[i] = lerp(T[i], B[i], ss(20, 90, cum[i] - s0));
  const tilt = blur(full.map((p, i) => clamp((coreH(C, p.x + nor[i][0] * 16, p.z + nor[i][1] * 16) - coreH(C, p.x - nor[i][0] * 16, p.z - nor[i][1] * 16)) / 32 * 0.5, -0.12, 0.12)), 20), best = new Map(), R = 84, R0 = 17;
  for (let i = j0; i < n - 1; i++) { const p = full[i], q = full[i + 1], ex = q.x - p.x, ez = q.z - p.z, l2 = ex * ex + ez * ez || 1; for (let b = Math.max(0, Math.ceil((Math.min(p.z, q.z) - R - C.z0) / C.s)); b <= Math.min(C.nz - 1, (Math.max(p.z, q.z) + R - C.z0) / C.s); b++) for (let a = Math.max(0, Math.ceil((Math.min(p.x, q.x) - R - C.x0) / C.s)); a <= Math.min(C.nx - 1, (Math.max(p.x, q.x) + R - C.x0) / C.s); a++) { const x = C.x0 + a * C.s, z = C.z0 + b * C.s, u = clamp(((x - p.x) * ex + (z - p.z) * ez) / l2, 0, 1), D = Math.hypot(x - p.x - ex * u, z - p.z - ez * u), k = b * C.nx + a, o = best.get(k); if (D < R && (!o || D < o[0])) best.set(k, [D, i + u, (x - p.x - ex * u) * lerp(nor[i][0], nor[i + 1][0], u) + (z - p.z - ez * u) * lerp(nor[i][1], nor[i + 1][1], u)]); } }
  for (const [k, [D, f, o]] of best) { const i = Math.min(n - 2, Math.floor(f)), u = f - i, s = f * ds - s0, e = ss(0, 50, s), old = C.race[k] * ss(40, 110, s); C.race[k] = Math.max(C.race[k], (1 - ss(R0, 25, D)) * e); const t = lerp(T[i], T[i + 1], u) + lerp(tilt[i], tilt[i + 1], u) * clamp(o, -22, 22) * e, w = (1 - ss(R0, R0 + 12 + Math.abs(t - C.H[k]) * 2.2, D)) * e * (1 - old); if (w > 0) C.H[k] += (t - C.H[k]) * w; }
  let e = n - 1; while (e > 0 && cum[e] > L - 42) e--; d.krisLine = full.slice(0, e + 1); d.krisTail = full.slice(j0); d.tails = [...d.zvonTail, ...d.krisTail];
}
gradeRace.M = {};

function gradeValley(d) {
  if (!d.map || !d.core) return; const L = d.lifts.find((l) => l.role === "access") || d.lifts[0], P0 = d.plots.filter((p) => p.kind === "parking"); if (!P0.length) return;
  const st = [...P0].sort((a, b) => Math.hypot(a.x - L.bottom.x, a.z - L.bottom.z) - Math.hypot(b.x - L.bottom.x, b.z - L.bottom.z))[0], rng = mulberry32(8123), pts = [], sstep = (a, b, x) => { const k = clamp((x - a) / (b - a), 0, 1); return k * k * (3 - 2 * k); };
  let x = st.x, z = st.z, dx = 0.1, dz = 1;
  for (let s = 0; s < 46; s++) {
    pts.push({ x, z }); if (Math.abs(x) > d.half - 60 || Math.abs(z) > d.half - 60) break;
    let b = null, bh = 1e9; for (let a = -4; a <= 4; a++) { const g = a * 0.2, nx = dx * Math.cos(g) - dz * Math.sin(g), nz = dx * Math.sin(g) + dz * Math.cos(g), h = hM(d, x + nx * 36, z + nz * 36) + Math.abs(a) * 1.4; if (h < bh) { bh = h; b = [nx, nz]; } }
    dx = dx * 0.6 + b[0] * 0.4; dz = dz * 0.6 + b[1] * 0.4; const l = Math.hypot(dx, dz) || 1; dx /= l; dz /= l; x += dx * 18; z += dz * 18;
  }
  if (pts.length < 6) return; const path = resamplePath(pts, 6), H = path.map((p) => hM(d, p.x, p.z));
  for (let k = 0; k < 60; k++) for (let i = 1; i < H.length - 1; i++) H[i] = (H[i - 1] + H[i] * 2 + H[i + 1]) / 4;
  path.forEach((p, i) => { p.y = H[i]; });
  const N = d.N, src = Float32Array.from(d.heights), W = new Float32Array(N * N), T = new Float32Array(N * N);
  const keep = (X, Z) => sstep(26, 48, Math.hypot(X - L.bottom.x, Z - L.bottom.z));      // tla pod postajo ostanejo
  const stamp = (cx, cz, h, r0, r1) => { const i0 = Math.max(0, Math.floor((cx - r1 + d.half) / d.cell)), i1 = Math.min(N - 1, Math.ceil((cx + r1 + d.half) / d.cell)), j0 = Math.max(0, Math.floor((cz - r1 + d.half) / d.cell)), j1 = Math.min(N - 1, Math.ceil((cz + r1 + d.half) / d.cell)); for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) { const X = -d.half + i * d.cell, Z = -d.half + j * d.cell, w = (1 - sstep(r0, r1, Math.hypot(X - cx, Z - cz))) * keep(X, Z), k = j * N + i; if (w > W[k]) { W[k] = w; T[k] = h; } } };
  const pad = P0.map((p) => ({ p, h: H[0] + 0 * p.x })); for (const q of pad) { let n = 0, m = 0; for (let a = 0; a < 12; a++) { m += hM(d, q.p.x + Math.cos(a) * q.p.r * 0.5, q.p.z + Math.sin(a) * q.p.r * 0.5); n++; } q.h = q.p === st ? H[0] : m / n; }
  const list = [], occ = [];
  const site = (i, side, off, w, l, k) => {
    const p = path[i], q = path[Math.min(path.length - 1, i + 2)], tx = q.x - p.x, tz = q.z - p.z, tl = Math.hypot(tx, tz) || 1, X = p.x - (tz / tl) * side * off, Z = p.z + (tx / tl) * side * off;
    if (occ.some((o) => Math.hypot(o[0] - X, o[1] - Z) < 21) || path.some((o) => Math.hypot(o.x - X, o.z - Z) < off - 5) || P0.some((o) => Math.hypot(o.x - X, o.z - Z) < o.r + 14) || Math.hypot(L.bottom.x - X, L.bottom.z - Z) < 60 || Math.abs(hM(d, X, Z) - p.y) > 13) return false;
    const h = lerp(p.y, hM(d, X, Z), 0.14); occ.push([X, Z]); list.push({ X, Z, h, w, l, k, rot: Math.atan2(tx, tz) + (k || rng() < 0.65 ? Math.PI / 2 : 0) }); return true;
  };
  for (let i = 14, church = false; i < path.length - 4; i += 5) for (const s of rng() < 0.5 ? [1, -1] : [-1, 1]) { if (!church && i > path.length * 0.35 && site(i, s, 30, 14, 8, "chapel")) { church = true; continue; } if (rng() < 0.8) site(i, s, 17 + rng() * 9, 10 + rng() * 4, 8 + rng() * 2.4, null); }
  path.forEach((p) => stamp(p.x, p.z, p.y, 13, 32)); for (const b of list) stamp(b.X, b.Z, b.h, 11, 26); for (const q of pad) stamp(q.p.x, q.p.z, q.h, q.p.r + 6, q.p.r + 40);
  for (let k = 0; k < N * N; k++) if (W[k] > 0) d.heights[k] = src[k] + (T[k] - src[k]) * W[k];
  for (const q of d.plots) if (Math.hypot(q.x - st.x, q.z - st.z) < 1100) q.y = hM(d, q.x, q.z);
  const e = (b, w, l, eave, rise, ox = 0) => [b.X + Math.cos(b.rot) * ox, b.Z - Math.sin(b.rot) * ox, w, l, b.rot, b.h, b.h + eave, rise, 1];
  d.valley = { path, houses: list.map((b) => b.k ? { k: "chapel", a: 110, p: [e(b, 14, 8, 6.4, 5), e(b, 4.4, 4.4, 14.5, 4.4, 8.6)] } : { a: 110, v: rng() < 0.65 ? 1 : 0, p: [e(b, b.w, b.l, 4.6 + rng() * 1.6, 3 + rng() * 1.2)] }), spots: list };
}

function generatePlots(d, rng) {
  const plots = [];
  const carFree = !!(d.resort.features && d.resort.features.carFree);
  const range = d.ski.top - d.ski.base;

  let avoidHouses = true;
  const canPlace = (x, z, r, maxSlope) => {
    if (!inside(d, x, z, r + 25)) return false;
    if (d.lake && Math.hypot(x - d.lake.x, z - d.lake.z) < d.lake.r * 1.15 + r) return false;
    if (siteSlope(d, x, z, r) > maxSlope) return false;
    if (d.map && avoidHouses) {
      for (const b of d.map.buildings) if (Math.hypot(x - b.x, z - b.z) < r + Math.max(b.w, b.l) * 0.5) return false;
    }
    for (const p of d.pistes) {
      if (distToPolyline(x, z, p.points) < r + p.width * 0.5 + 4) return false;
    }
    for (const L of d.lifts) {
      if (distPointSeg(x, z, L.bottom.x, L.bottom.z, L.top.x, L.top.z) < r + 10) return false;
      if (Math.hypot(x - L.bottom.x, z - L.bottom.z) < r + 16) return false;
      if (Math.hypot(x - L.top.x, z - L.top.z) < r + 16) return false;
    }
    for (const q of plots) if (Math.hypot(x - q.x, z - q.z) < r + q.r + 6) return false;
    return true;
  };
  const add = (zone, kind, x, z, r, extra = {}) => {
    const y = hM(d, x, z);
    const plot = {
      id: `B${plots.length + 1}`,
      zone,
      kind,
      x, z, y,
      r,
      slope: siteSlope(d, x, z, r),
      sector: sectorAt(d, y).id,
      allowed: allowedFor(zone, kind),
      occupied: null,
      ...extra
    };
    plots.push(plot);
    return plot;
  };
  /** Spiralno iskanje okoli točke */
  const spiral = (cx, cz, rMin, rMax, stepR, r, maxSlope, count, zone, kind, extra) => {
    let placed = 0;
    for (let rr = rMin; rr <= rMax && placed < count; rr += stepR) {
      const n = Math.max(8, Math.round((2 * Math.PI * rr) / (r * 2.4)));
      const off = rng() * Math.PI * 2;
      for (let a = 0; a < n && placed < count; a++) {
        const ang = off + (a / n) * Math.PI * 2;
        const x = cx + Math.cos(ang) * rr, z = cz + Math.sin(ang) * rr;
        if (canPlace(x, z, r, maxSlope)) { add(zone, kind, x, z, r, extra); placed++; }
      }
    }
    return placed;
  };

  const v = d.village;
  const access = (d.map && d.map.raw.accessLift && d.lifts.find((l) => l.name === d.map.raw.accessLift)) || d.lifts.find((l) => l.role === "access") ||
    [...d.lifts].sort((a, b) => Math.hypot(a.bottom.x - v.x, a.bottom.z - v.z) - Math.hypot(b.bottom.x - v.x, b.bottom.z - v.z))[0];
  const base = access ? access.bottom : v;

  // --- dolina: parkirišča ---
  const parkR = INFRASTRUCTURE.parking.footprint * 0.7;
  if (!carFree) {
    let got = spiral(base.x, base.z, 70, 700, 35, parkR, 9, 4, "valley", "parking");
    if (got === 0) spiral(base.x, base.z, 70, 900, 35, parkR * 0.75, 12, 2, "valley", "parking");
  } else {
    // prihod z vlakom / nihalko
    spiral(base.x, base.z, 50, 400, 25, 20, 12, 1, "valley", "building", { arrival: true });
  }
  // --- dolina: vas ---
  const inTown = spiral(v.x, v.z, 40, 650, 28, 18, 13, 12, "valley", "building");
  if (d.map && inTown < 12) {
    avoidHouses = false; // v gosto pozidanem kraju parcela nadomesti hišo
    spiral(v.x, v.z, 40, 500, 28, 18, 13, 12 - inTown, "valley", "building");
    avoidHouses = true;
  }
  // heliport v dolini (večja ravna parcela)
  spiral(v.x, v.z, 120, 900, 40, 16, 8, 1, "valley", "building", { helipad: true });

  // --- postaje žičnic ---
  for (const L of d.lifts) {
    const ends = [{ p: L.top, top: true }];
    const bt = (L.bottom.y - d.ski.base) / range;
    if (bt > 0.15) ends.push({ p: L.bottom, top: false });
    for (const e of ends) {
      const t = (e.p.y - d.ski.base) / range;
      let zone = "station";
      if (e.top && t >= 0.8) zone = "summit";
      let placed = 0;
      for (let rr = 32; rr <= 90 && placed < (e.top ? 2 : 1); rr += 14) {
        for (let a = 0; a < 12 && placed < (e.top ? 2 : 1); a++) {
          const ang = (a / 12) * Math.PI * 2 + rng() * 0.2;
          const x = e.p.x + Math.cos(ang) * rr, z = e.p.z + Math.sin(ang) * rr;
          const r = 15;
          if (canPlace(x, z, r, 22)) { add(zone, "building", x, z, r, { nearLift: L.id }); placed++; }
        }
      }
    }
  }

  // --- križišča prog ---
  for (const j of d.junctions) {
    let ok = false;
    for (let rr = 30; rr <= 70 && !ok; rr += 10) {
      for (let a = 0; a < 10 && !ok; a++) {
        const ang = (a / 10) * Math.PI * 2;
        const x = j.x + Math.cos(ang) * rr, z = j.z + Math.sin(ang) * rr;
        if (canPlace(x, z, 13, 20)) { add("slope", "building", x, z, 13, { junction: true, nearPiste: j.pistes[0] }); ok = true; }
      }
    }
  }

  // --- ob progah (koče, snowparki) ---
  for (const p of d.pistes) {
    if (p.length < 500) continue;
    const every = Math.max(25, Math.round(450 / 10));
    for (let i = every; i < p.points.length - every / 2; i += every) {
      const a = p.points[i], b = p.points[Math.min(i + 1, p.points.length - 1)];
      let tx = b.x - a.x, tz = b.z - a.z;
      const tl = Math.hypot(tx, tz) || 1;
      tx /= tl; tz /= tl;
      const r = 13;
      const off = p.width * 0.5 + r + 8;
      for (const side of [1, -1]) {
        const x = a.x - tz * off * side, z = a.z + tx * off * side;
        if (canPlace(x, z, r, 22)) { add("slope", "building", x, z, r, { nearPiste: p.id }); break; }
      }
    }
  }

  // --- vrhovi (razgledne terase, heliport na vrhu) ---
  const step = Math.max(50, d.cell * 2);
  const peaksFound = [];
  for (let z = -d.half + 200; z < d.half - 200; z += step) {
    for (let x = -d.half + 200; x < d.half - 200; x += step) {
      const y = hM(d, x, z);
      const t = (y - d.ski.base) / range;
      if (t < 0.75) continue;
      let isMax = true;
      for (let a = 0; a < 8 && isMax; a++) {
        const ang = (a / 8) * Math.PI * 2;
        if (hM(d, x + Math.cos(ang) * 140, z + Math.sin(ang) * 140) > y) isMax = false;
      }
      if (!isMax) continue;
      const nearTop = d.lifts.some((L) => Math.hypot(L.top.x - x, L.top.z - z) < 450);
      if (nearTop) peaksFound.push({ x, z, y });
    }
  }
  peaksFound.sort((a, b) => b.y - a.y);
  let summits = 0;
  for (const pk of peaksFound) {
    if (summits >= 4) break;
    for (let rr = 0; rr <= 60; rr += 20) {
      let ok = false;
      for (let a = 0; a < (rr ? 8 : 1); a++) {
        const ang = (a / 8) * Math.PI * 2;
        const x = pk.x + Math.cos(ang) * rr, z = pk.z + Math.sin(ang) * rr;
        if (canPlace(x, z, 16, 22)) { add("summit", "building", x, z, 16, { peak: true }); ok = true; break; }
      }
      if (ok) { summits++; break; }
    }
  }
  return plots;
}

/* =====================================================================
   15. MASKE (proge, gozd, skale) — za drevesa, teksture in fiziko
   ===================================================================== */
function cellIndex(d, x, z) {
  const i = clamp(Math.round((x + d.half) / d.cell), 0, d.N - 1);
  const j = clamp(Math.round((z + d.half) / d.cell), 0, d.N - 1);
  return j * d.N + i;
}

function rebuildMasks(d, seed) {
  const N = d.N;
  const piste = new Uint8Array(N * N);
  const pisteId = new Int16Array(N * N).fill(-1);
  const forest = new Uint8Array(N * N);
  const rock = new Uint8Array(N * N);
  const clear = new Uint8Array(N * N), site = new Uint8Array(N * N); // vas, parcele, trase žičnic

  // proge
  d.pistes.forEach((p, idx) => {
    const half = p.width * 0.5;
    const pts = p.points;
    for (let s = 0; s < pts.length - 1; s++) {
      const a = pts[s], b = pts[s + 1];
      const minX = Math.min(a.x, b.x) - half, maxX = Math.max(a.x, b.x) + half;
      const minZ = Math.min(a.z, b.z) - half, maxZ = Math.max(a.z, b.z) + half;
      const i0 = clamp(Math.floor((minX + d.half) / d.cell), 0, N - 1), i1 = clamp(Math.ceil((maxX + d.half) / d.cell), 0, N - 1);
      const j0 = clamp(Math.floor((minZ + d.half) / d.cell), 0, N - 1), j1 = clamp(Math.ceil((maxZ + d.half) / d.cell), 0, N - 1);
      for (let j = j0; j <= j1; j++) {
        const wz = -d.half + j * d.cell;
        for (let i = i0; i <= i1; i++) {
          const wx = -d.half + i * d.cell;
          const dist = distPointSeg(wx, wz, a.x, a.z, b.x, b.z);
          if (dist > half + d.cell * 0.5) continue;
          const v = Math.round(255 * (1 - smoothstep(half * 0.7, half + d.cell * 0.5, dist)));
          const k = j * N + i;
          if (v > piste[k]) { piste[k] = v; pisteId[k] = idx; }
        }
      }
    }
  });

  // čiste površine: vas, parcele, koridorji žičnic
  const clearDisc = (x, z, r) => {
    const i0 = clamp(Math.floor((x - r + d.half) / d.cell), 0, N - 1), i1 = clamp(Math.ceil((x + r + d.half) / d.cell), 0, N - 1);
    const j0 = clamp(Math.floor((z - r + d.half) / d.cell), 0, N - 1), j1 = clamp(Math.ceil((z + r + d.half) / d.cell), 0, N - 1);
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
      if (Math.hypot(-d.half + i * d.cell - x, -d.half + j * d.cell - z) <= r) clear[j * N + i] = 1;
    }
  };
  if (d.village) clearDisc(d.village.x, d.village.z, 160);
  for (const p of d.plots) clearDisc(p.x, p.z, p.r + 8);
  site.set(clear);
  if (d.core) { site.fill(0); }
  for (const L of d.lifts) {
    const len = Math.hypot(L.top.x - L.bottom.x, L.top.z - L.bottom.z);
    const n = Math.max(2, Math.ceil(len / (d.cell * 0.7)));
    for (let s = 0; s <= n; s++) {
      const t = s / n;
      clearDisc(lerp(L.bottom.x, L.top.x, t), lerp(L.bottom.z, L.top.z, t), 9);
    }
    clearDisc(L.bottom.x, L.bottom.z, 22);
    clearDisc(L.top.x, L.top.z, 22);
  }

  // vgrajeni zemljevid: ceste, vode in stavbe brez dreves
  if (d.map) {
    for (const b of d.map.buildings) clearDisc(b.x, b.z, Math.max(b.w, b.l) * 0.5 + 6);
    if (d.valley) { for (const p of d.valley.path) clearDisc(p.x, p.z, 13); for (const s of d.valley.spots) clearDisc(s.X, s.Z, 17); }
    for (const set of [d.map.roads, d.map.rivers]) for (const r of set) {
      for (const p of resamplePath(r.pts, d.cell * 0.7)) clearDisc(p.x, p.z, r.w * 0.5 + 7);
    }
    for (const w of d.map.waters) {
      const cx = w.reduce((a, p) => a + p.x, 0) / w.length, cz = w.reduce((a, p) => a + p.z, 0) / w.length;
      clearDisc(cx, cz, Math.max(...w.map((p) => Math.hypot(p.x - cx, p.z - cz))));
    }
  }

  // gozd in skale
  const noise = makeSimplex(mulberry32((seed || d.resort.procedural?.seed || 7) + 991));
  const fl = d.forestLine;
  const g = {};
  for (let j = 0; j < N; j++) {
    const wz = -d.half + j * d.cell;
    for (let i = 0; i < N; i++) {
      const wx = -d.half + i * d.cell;
      const k = j * N + i;
      const y = d.heights[k];
      grad(d, wx, wz, g);
      const deg = g.angle * DEG;
      rock[k] = Math.round(255 * smoothstep(34, 48, deg));
      if (d.lake && Math.hypot(wx - d.lake.x, wz - d.lake.z) < d.lake.r * 1.1) continue;
      const lineJitter = noise(wx * 0.004, wz * 0.004) * 70;
      let dens = 1 - smoothstep(fl - 160 + lineJitter, fl + 60 + lineJitter, y);
      dens *= 1 - smoothstep(30, 42, deg);
      const clump = 0.5 + 0.5 * noise(wx * 0.012 + 40, wz * 0.012 - 13);
      dens *= smoothstep(0.18, 0.55, clump);
      if (d.map) dens = d.map.forestAt(wx, wz) ? 0.72 + clump * 0.28 : 0; // resnični gozdni rob
      dens *= 1 - piste[k] / 255;
      if (clear[k]) dens = 0;
      forest[k] = Math.round(255 * clamp(dens, 0, 1));
    }
  }
  d.masks = { piste, pisteId, forest, rock, clear, site };
  return d.masks;
}

/** Podlaga za fiziko smučanja */
function surfaceAt(d, x, z) {
  if (!d.masks) return "offpiste";
  const k = cellIndex(d, x, z);
  if (d.masks.piste[k] > 110) {
    const p = d.pistes[d.masks.pisteId[k]];
    if (p && p.diff === "freeride") return "powder";
    return "groomed";
  }
  if (d.masks.rock[k] > 180) return "ice";
  return "offpiste";
}

/** Proga na točki (ali null) */
function pisteAt(d, x, z) {
  if (!d.masks) return null;
  const k = cellIndex(d, x, z);
  return d.masks.piste[k] > 110 ? d.pistes[d.masks.pisteId[k]] || null : null;
}

/** Gostota gozda 0..1 */
function forestDensity(d, x, z) {
  if (!d.masks) return 0;
  return d.masks.forest[cellIndex(d, x, z)] / 255;
}

/** Skalnatost 0..1 (brez snega) */
function rockiness(d, x, z) {
  if (!d.masks) return 0;
  return d.masks.rock[cellIndex(d, x, z)] / 255;
}

/* =====================================================================
   16. GLAVNI VSTOP: loadTerrain
   ===================================================================== */
/**
 * @param {string|object} resortOrId
 * @param {object} opts
 *   offline        – samo proceduralno
 *   resolution     – 128 | 256 | 512 (celic na stranico)
 *   imagery        – naloži posnetke (privzeto true)
 *   imageryType    – 'satellite' | 'topo'
 *   imagerySize    – velikost teksture (2048)
 *   osm            – naloži OSM (privzeto true)
 *   seed           – seme za proceduralno generiranje
 *   onProgress({src, state, pct, key})
 *      src:   'dem' | 'imagery' | 'osm' | 'procedural'
 *      state: 'loading' | 'ok' | 'fail' | 'active' | 'skipped' | 'standby'
 *      key:   i18n ključ sporočila
 */
async function loadTerrain(resortOrId, opts = {}) {
  const resort = typeof resortOrId === "string" ? RESORT_BY_ID[resortOrId] : resortOrId;
  if (!resort) throw new Error(`Neznano smučišče: ${resortOrId}`);
  const o = {
    offline: false,
    resolution: 256,
    imagery: true,
    imageryType: "satellite",
    imagerySize: 2048,
    osm: true,
    seed: (resort.procedural && resort.procedural.seed) || 1,
    onProgress: null,
    ...opts
  };
  const report = (src, state, pct, key) => {
    if (typeof o.onProgress === "function") {
      try { o.onProgress({ src, state, pct: clamp(pct, 0, 100), key }); } catch (e) { /* UI napaka */ }
    }
  };
  const netOk = !o.offline && !(typeof navigator !== "undefined" && navigator.onLine === false) && typeof fetch === "function";
  const rng = mulberry32(o.seed * 7919 + 13);
  const d = createTerrainData(resort, o.resolution);

  // ---- relief ----
  let realOk = false;
  const embedded = !!resort.map && o.embedded !== false;
  if (embedded) {
    report("dem", "loading", 10, "loader.terrain");
    await nextFrame();
    loadEmbedded(d, resort.map);
    realOk = true;
    report("dem", "ok", 35, "loader.terrain");
  } else if (netOk) {
    report("dem", "loading", 4, "loader.terrain");
    try {
      await loadDEM(d, resort, (p) => report("dem", "loading", 4 + p * 30, "loader.terrain"));
      realOk = true;
      report("dem", "ok", 35, "loader.terrain");
    } catch (e) {
      console.warn("[terrain] DEM ni uspel:", e);
      report("dem", "fail", 35, "err.network");
    }
  } else {
    report("dem", "skipped", 4, "loader.procedural");
  }
  if (!realOk) {
    report("procedural", "active", 36, "loader.procedural");
    await generateProceduralHeights(d, resort, o.seed, (p) => report("procedural", "active", 36 + p * 32, "loader.procedural"));
  }
  updateMinMax(d);
  if (d.ski.top > d.maxH - 10) d.ski.top = d.maxH - 10;
  if (d.ski.base < d.minH) d.ski.base = d.minH + 5;

  // ---- posnetki ----
  if (realOk && o.imagery && netOk) {
    report("imagery", "loading", 70, "loader.imagery");
    try {
      d.imagery = await loadImagery(d, resort, o.imageryType, o.imagerySize, (p) => report("imagery", "loading", 70 + p * 10, "loader.imagery"));
      report("imagery", "ok", 80, "loader.imagery");
    } catch (e) {
      console.warn("[terrain] posnetki niso uspeli:", e);
      report("imagery", "fail", 80, "err.network");
    }
  } else {
    report("imagery", "skipped", 70, "loader.imagery");
  }

  // ---- OSM ----
  let osmOk = false;
  if (embedded) {
    osmOk = true;
    report("osm", "ok", 89, "loader.osm");
  } else if (realOk && o.osm) {
    report("osm", "loading", 81, "loader.osm");
    try {
      const n = await loadOSM(d);
      osmOk = n > 0;
      report("osm", osmOk ? "ok" : "fail", 89, "loader.osm");
    } catch (e) {
      console.warn("[terrain] Overpass ni uspel:", e);
      d.lifts = [];
      d.pistes = [];
      report("osm", "fail", 89, "err.network");
    }
  } else {
    report("osm", "skipped", 81, "loader.osm");
  }

  // ---- postavitev ----
  if (!osmOk || !d.lifts.length || !d.pistes.length) report("procedural", "active", 90, "loader.world");
  await nextFrame();
  await buildLayout(d, rng);
  report(realOk ? "dem" : "procedural", realOk ? "ok" : "active", 94, "loader.world");
  await nextFrame();
  d.plots = generatePlots(d, rng); gradeValley(d);
  report(realOk ? "dem" : "procedural", realOk ? "ok" : "active", 97, "loader.trees");
  await nextFrame();
  rebuildMasks(d, o.seed);

  d.stats = {
    source: d.source,
    layoutSource: d.layoutSource,
    lifts: d.lifts.length,
    pistes: d.pistes.length,
    pisteKm: d.pistes.reduce((s, p) => s + p.length, 0) / 1000,
    plots: d.plots.length,
    minH: d.minH,
    maxH: d.maxH
  };
  report(realOk ? "dem" : "procedural", realOk ? "ok" : "active", 100, "loader.ready");
  return d;
}

/** Seznam smučišč za zemljevid Alp (geografske koordinate središč) */
function listResorts() {
  return RESORTS.map((r) => ({ id: r.id, name: r.name, country: r.country, lat: r.center.lat, lon: r.center.lon }));
}

return { TERRAIN_VERSION, mulberry32, makeSimplex, polylineLength, chaikin, resamplePath, metersPerDeg, latLonToLocal, localToLatLon, inside, hM, coreW, coreSmooth, grad, slopeDeg, siteSlope, raycastTerrain, flattenAt, planLiftLine, pisteWidth, snapPath, pathStats, gradePiste, classifyDifficulty, sectorAt, rebuildMasks, surfaceAt, pisteAt, forestDensity, rockiness, loadTerrain, listResorts, decodeGrid };
})();

