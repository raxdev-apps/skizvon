/* =====================================================================
   ZEMLJEVID SMUČIŠČA: panorama, upodobljena iz lidarske gore, z izbiro proge,
   in mini zemljevid med smučanjem. Sliki naredi tools/panorama_map (kamera v PAN, TOP).
   ===================================================================== */
/* @PAN@ */
const MAP_COL = { green: "#1f9d57", blue: "#1f62e0", red: "#d3222e", black: "#14181f", freeride: "#e8821e", park: "#8b46d6", slalom: "#c93b7b" };
const MT = {
  sl: { ski: "Smučaj", buildM: "Gradi", from: "Začni", here: "Začni tukaj", near: "Najbližja proga", hereD: "Izbrana točka na snegu", nPiste: ["1 proga od tu", "{n} progi od tu", "{n} proge od tu", "{n} prog od tu"], toBottom: "{n} km do dna, {t} min", longGo: "Najdaljši spust · {n}", start: "Smučaj od tu", now: "Zdaj ({n})", plans: "Načrti", pistes: "Proge", first: "Najprej: {n}", unl: "Odkleni {n} · {c}", needLv: "Potrebuješ raven {n}", needM: "Manjka {c}", resrch: "Odpri raziskave", nextB: "Naprej: {n} · {c}", lockT: "Zaklenjeno", lvT: "Raven {n}", tapHint: "Izberi začetek ali tapni sneg, kjer želiš začeti.", unlock: "Odkleni ga", title: "Zemljevid", map: "Karta", list: "Seznam", all: "Vse", lifts: "Žičnice", len: "Dolžina", drop: "Višina", avg: "Naklon", max: "Najbolj strmo", time: "Spust", go: "Smučaj", goRaw: "Smučaj neurejeno", top: "Začni na vrhu", raw: "Še ni urejena", ready: "Urejena", closed: "Zaprta", snow: "Sneg {n} %", lit: "Razsvetljena", skiers: "Smučarji: {n}", best: "Tvoj čas", gold: "Zlato do", none: "še ne", build: "Zgradi · {c}", takes: "gradnja {t}", more: "Nadgradi", energy: "Moč {n} %", eat: "Najprej na Plažo", tour: "Dolgi spust", tourD: "Od vrha do doline po več progah", fit: "Pokaži vse", close: "Zapri", prev: "Prejšnja", next: "Naslednja", wip: "Se gradi, še {t}", ride: "Vožnja", cap: "Na uro", queue: "Vrsta", state: "Stanje", minA: "min", plan: "V načrtu", easy: ["Zelo lahka", "Lahka", "Srednja", "Zahtevna", "Zelo zahtevna"], built: "Odprte proge", planned: "V načrtu" },
  en: { ski: "Ski", buildM: "Build", from: "Start", here: "Start here", near: "Nearest piste", hereD: "Chosen spot on the snow", nPiste: ["1 piste from here", "{n} pistes from here", "{n} pistes from here", "{n} pistes from here"], toBottom: "{n} km to the bottom, {t} min", longGo: "Longest descent · {n}", start: "Ski from here", now: "Now ({n})", plans: "Plans", pistes: "Pistes", first: "First: {n}", unl: "Unlock {n} · {c}", needLv: "You need level {n}", needM: "{c} short", resrch: "Open research", nextB: "Next: {n} · {c}", lockT: "Locked", lvT: "Level {n}", tapHint: "Pick a start, or tap the snow where you want to begin.", unlock: "Unlock it", title: "Ski map", map: "Map", list: "List", all: "All", lifts: "Lifts", len: "Length", drop: "Drop", avg: "Slope", max: "Steepest", time: "Run time", go: "Ski", goRaw: "Ski ungroomed", top: "Start at the top", raw: "Not groomed yet", ready: "Groomed", closed: "Closed", snow: "Snow {n} %", lit: "Floodlit", skiers: "Skiers: {n}", best: "Your time", gold: "Gold under", none: "none yet", build: "Build · {c}", takes: "takes {t}", more: "Upgrade", energy: "Energy {n} %", eat: "Eat at Na Plaži first", tour: "Long descent", tourD: "Top to bottom over several pistes", fit: "Show all", close: "Close", prev: "Previous", next: "Next", wip: "Building, {t} left", ride: "Ride", cap: "Per hour", queue: "Queue", state: "Status", minA: "min", plan: "Planned", easy: ["Very easy", "Easy", "Medium", "Hard", "Very hard"], built: "Open pistes", planned: "Planned" },
  de: { ski: "Fahren", buildM: "Bauen", from: "Start", here: "Hier starten", near: "Nächste Piste", hereD: "Gewählter Punkt im Schnee", nPiste: ["1 Piste von hier", "{n} Pisten von hier", "{n} Pisten von hier", "{n} Pisten von hier"], toBottom: "{n} km bis unten, {t} Min.", longGo: "Längste Abfahrt · {n}", start: "Von hier fahren", now: "Jetzt ({n})", plans: "Pläne", pistes: "Pisten", first: "Zuerst: {n}", unl: "{n} freischalten · {c}", needLv: "Du brauchst Stufe {n}", needM: "Es fehlen {c}", resrch: "Forschung öffnen", nextB: "Weiter: {n} · {c}", lockT: "Gesperrt", lvT: "Stufe {n}", tapHint: "Wähle einen Start oder tippe auf den Schnee.", unlock: "Freischalten", title: "Pistenplan", map: "Karte", list: "Liste", all: "Alle", lifts: "Lifte", len: "Länge", drop: "Höhe", avg: "Neigung", max: "Steilste", time: "Abfahrt", go: "Fahren", goRaw: "Unpräpariert fahren", top: "Oben starten", raw: "Noch nicht präpariert", ready: "Präpariert", closed: "Geschlossen", snow: "Schnee {n} %", lit: "Beleuchtet", skiers: "Skifahrer: {n}", best: "Deine Zeit", gold: "Gold unter", none: "noch keine", build: "Bauen · {c}", takes: "Bauzeit {t}", more: "Ausbauen", energy: "Kraft {n} %", eat: "Erst zu Na Plaži", tour: "Lange Abfahrt", tourD: "Von oben bis unten über mehrere Pisten", fit: "Alles zeigen", close: "Schließen", prev: "Vorherige", next: "Nächste", wip: "Im Bau, noch {t}", ride: "Fahrt", cap: "Pro Stunde", queue: "Schlange", state: "Status", minA: "Min.", plan: "Geplant", easy: ["Sehr leicht", "Leicht", "Mittel", "Schwer", "Sehr schwer"], built: "Offene Pisten", planned: "Geplant" }
};
Object.assign(MT.sl, { catGo: "Vozi ratrak", catN: "Ratrak: še {n}", catOk: "Ratrak: urejeno" }); Object.assign(MT.en, { catGo: "Drive the snowcat", catN: "Snowcat: {n} left", catOk: "Snowcat: done" }); Object.assign(MT.de, { catGo: "Pistenraupe fahren", catN: "Raupe: noch {n}", catOk: "Raupe: fertig" });
Object.assign(MT.sl, { cond: "Razmere", cNow: "Zdaj", c_sun: "Sonce", c_fresh: "Nov sneg", c_ice: "Veter in led", c_spring: "Pomlad", c_fog: "Megla", c_storm: "Vihar" });
Object.assign(MT.en, { cond: "Conditions", cNow: "Now", c_sun: "Sunny", c_fresh: "Fresh snow", c_ice: "Wind and ice", c_spring: "Spring", c_fog: "Fog", c_storm: "Blizzard" });
Object.assign(MT.de, { cond: "Bedingungen", cNow: "Jetzt", c_sun: "Sonnig", c_fresh: "Neuschnee", c_ice: "Wind und Eis", c_spring: "Frühling", c_fog: "Nebel", c_storm: "Schneesturm" });
/** Izbira vremena in snega za to vožnjo */
const condRow = () => { const c = SkiMode.condOf(sim), T = Math.round(c.T); return `<div class="tags wxr" role="radiogroup" aria-label="${esc(mt("cond"))}">${["", ...Object.keys(SkiMode.SETS)].map((k) => { const s = SkiMode.SETS[k]; return `<button data-wx="${k}" role="radio" aria-checked="${(S.snowSet || "") === k}"><strong>${esc(mt(s ? "c_" + k : "cNow"))}</strong><small>${esc(t("sc." + (s ? s.c : c.id)).toLowerCase())}, ${String(s ? s.T : T).replace("-", "−")} °C</small></button>`; }).join("")}</div>`; };
const mt = (k, v) => { let s = (MT[getLanguage()] || MT.en)[k]; if (v) for (const q in v) s = s.replace(`{${q}}`, v[q]); return s; };
const mapImg = {};
function mapImage(name) {
  if (mapImg[name]) return mapImg[name];
  const im = new Image(); im.decoding = "async"; im.src = `map/${name}.webp`; im.ok = new Promise((r) => { im.onload = () => r(true); im.onerror = () => r(false); });
  return (mapImg[name] = im);
}
/** Točka sveta → slikovna točka na panorami */
function mapXY(V, p) { const m = V.m, w = m[3] * p.x + m[7] * p.y + m[11] * p.z + m[15]; return [((m[0] * p.x + m[4] * p.y + m[8] * p.z + m[12]) / w * 0.5 + 0.5) * V.w, (0.5 - (m[1] * p.x + m[5] * p.y + m[9] * p.z + m[13]) / w * 0.5) * V.h]; }

/** Naklon, čas in profil proge iz točk terena */
function pisteFacts(r) {
  if (r.facts) return r.facts;
  const P = r.pts, c = [0]; for (let i = 1; i < P.length; i++) c.push(c[i - 1] + Math.hypot(P[i].x - P[i - 1].x, P[i].z - P[i - 1].z));
  const L = c[c.length - 1], N = 36, at = (s) => { let i = 1; while (i < c.length - 1 && c[i] < s) i++; const k = clamp((s - c[i - 1]) / (c[i] - c[i - 1] || 1), 0, 1); return lerp(P[i - 1].y, P[i].y, k); };
  const h = Array.from({ length: N + 1 }, (_, i) => at((L * i) / N)), g = h.slice(1).map((y, i) => (h[i] - y) / (L / N));
  let e = 0; for (const q of g) e += (L / N) / Math.sqrt(Math.max(0.02, q));
  const avg = (P[0].y - P[P.length - 1].y) / L, max = Math.max(...g), hard = Math.round(clamp((avg * 0.6 + max * 0.4 - 0.09) / 0.085, 0, 4));
  return (r.facts = { L, h, g, avg, max, hard, time: e / 26.5 });
}

function mapRuns() {
  const runs = skiRunList(), order = { green: 0, blue: 1, red: 2, black: 3 }, named = runs.filter((r) => !r.name.startsWith("Povezava")).sort((a, b) => (order[a.diff] === undefined ? 4 : order[a.diff]) - (order[b.diff] === undefined ? 4 : order[b.diff]) || a.name.localeCompare(b.name, "sl"));
  named.forEach((r, i) => { r.no = i + 1; }); return runs;
}

/** Izhodišča za smučanje: vrhovi žičnic in razpotja, kjer se začnejo proge */
const SKI_STARTS = [["Zvoh", 592, -1764], ["Vrh Krvavca", 262, -975], ["Poligon", 7, -802], ["Igrišče", -28, -1503], ["Dom na Krvavcu", -235, -580], ["Križišče", 816, 204], ["Na Plaži", -432, -927], ["Kuža", -714, -732]];
function skiStarts(runs) {
  const L = SKI_STARTS.map(([n, x, z], i) => ({ kind: "start", i, name: n === "Na Plaži" ? t("plz.name") : n, pts: [{ x, z, y: world.gy(x, z) }], runs: [] }));
  for (const r of runs) { if (!r.no) continue; const p = r.pts[0]; let b = null, bd = 190; for (const s of L) { const w = Math.hypot(s.pts[0].x - p.x, s.pts[0].z - p.z); if (w < bd) { bd = w; b = s; } } if (b) b.runs.push(r); }
  return L.filter((s) => s.runs.length).sort((a, b) => b.pts[0].y - a.pts[0].y);
}
/** Slikovna točka panorame → točka na terenu (žarek kamere navzdol do snega) */
function mapPick(V, px, py) {
  const m = V.m, nx = (px / V.w - 0.5) * 2, ny = (0.5 - py / V.h) * 2, a = m[0] - nx * m[3], b = m[8] - nx * m[11], c = m[1] - ny * m[3], e = m[9] - ny * m[11], D = a * e - b * c, half = S.d.half - 60;
  for (let y = 2150; y > 1300; y -= 4) { const p = -(m[4] - nx * m[7]) * y - (m[12] - nx * m[15]), q = -(m[5] - ny * m[7]) * y - (m[13] - ny * m[15]), x = (p * e - b * q) / D, z = (a * q - c * p) / D; if (Math.abs(x) > half || Math.abs(z) > half) continue; if (world.gy(x, z) >= y) return { x, z, y: world.gy(x, z) }; }
  return null;
}
const SECTOR_ORDER = { valley: 0, mid: 1, summit: 2, glacier: 3 }, sectorOfY = (y) => __terrain.sectorAt(S.d, y);
/** Kaj manjka do gradnje in kateri korak to reši */
function buildStep(o) {
  const lift = o.kind === "lift", bp = lift ? o.l : S.d.pistes.find((p) => p.id === o.id); if (!bp) return null;
  const Q = lift ? sim.quoteLift(bp.type, bp.bottom, bp.top, { imported: bp.imported }) : sim.quotePiste(bp.points, bp.diff), cost = Q.cost || 0, st = { Q, cost };
  if (Q.ok) return { ...st, ok: true };
  if (Q.reason === "sectorLocked") { const ys = lift ? [bp.bottom.y, bp.top.y] : [bp.points[0].y], id = ys.map((y) => sectorOfY(y)).filter((x) => !sim.resortState.sectors[x.id]).sort((a, b) => SECTOR_ORDER[a.id] - SECTOR_ORDER[b.id])[0]; let s = SECTORS.find((x) => x.id === id.id); const pv = SECTORS.find((x) => SECTOR_ORDER[x.id] === SECTOR_ORDER[s.id] - 1); if (pv && !sim.resortState.sectors[pv.id]) s = pv; return { ...st, act: "unlock", sector: s, can: sim.state.level >= s.minLevel && sim.state.money >= s.unlockCost, lv: sim.state.level < s.minLevel ? s.minLevel : 0 }; }
  if (Q.reason === "noLiftAccess") { const p = bp.points[0], B = new Set(sim.resortState.lifts.map((l) => l.blueprint)), l = S.d.lifts.filter((x) => !B.has(x.id) && Math.hypot(x.top.x - p.x, x.top.z - p.z) < 170)[0], BP = new Set(sim.resortState.pistes.map((x) => x.blueprint)), pi = l ? null : S.d.pistes.find((x) => x !== bp && !BP.has(x.id) && x.points.some((q) => Math.hypot(q.x - p.x, q.z - p.z) < 60)); return { ...st, act: "first", lift: l, piste: pi }; }
  if (Q.reason === "research") return { ...st, act: "research" };
  if (Q.reason === "level") return { ...st, act: "level", lv: Q.vars && Q.vars.level };
  return { ...st, act: Q.reason === "money" ? "money" : "no" };
}

function closeSkiMap() {
  if (!skiMapEl) return;
  skiMapEl._ro.disconnect(); clearInterval(skiMapEl._iv); document.removeEventListener("keydown", skiMapEl._key);
  skiMapEl.remove(); skiMapEl = null; ski.paused = false; document.body.classList.remove("map-open");
}

let mapLast = null, mapStart = null;
/** Zemljevid. pick = { piste | lift: id } takoj izbere objekt */
function openSkiChooser(pick) {
  if (skiMapEl) return; const nowM = !!(pick && pick.free);
  const d = S.d, V = PAN; let runs = mapRuns();
  if (!runs.length) { toast(t("ski.noSlopes"), "warn"); audio.play("error"); return; }
  closePanel(); hideContext(); ski.paused = true; document.body.classList.add("map-open");
  const tour = d.core ? (d._tour = d._tour || SkiMode.longest(d)) : null;
  const lifts = () => { const B = new Map(sim.resortState.lifts.map((l) => [l.blueprint, l.id])); return d.lifts.map((l) => ({ kind: "lift", bp: l.id, id: B.get(l.id) || null, built: B.has(l.id), name: l.name, l, pts: l.path && l.path.length ? l.path : [l.bottom, l.top] })); };
  let LF = lifts(), filter = "all", view = "map", sel = null, mode = pick && (pick.mode === "build" || pick.lift || (pick.piste && !world.pistes.has(pick.piste))) ? "build" : "ski", ST = skiStarts(runs), PL = new Map();
  const plans = () => { PL = new Map(); for (const o of [...LF, ...runs]) if (!o.built && (o.kind || o.no)) PL.set(o, buildStep(o)); }; plans();
  const longOf = (s) => (s.tour === undefined ? (s.tour = s.runs.length ? SkiMode.longest(d, new Set(s.runs.map((r) => (d.pistes.find((p) => p.name === r.name) || {}).id))) : null) : s.tour);
  const el = (skiMapEl = document.createElement("div")); el.className = "ski-map" + (nowM ? " nw lvh" : "");
  el.innerHTML = `<header><button class="icon-btn ghost x" aria-label="${esc(mt("close"))}"><svg><use href="#i-close"/></svg></button><h2>${esc(mt("title"))}</h2>${nowM ? `<div class="mmode lv3" role="tablist">${["races", "free", "cup", "week"].map((k) => `<button role="tab" data-nt="${k}" aria-selected="${k === "free"}">${esc(k === "free" ? nw("tab") : lv(k))}</button>`).join("")}</div>` : ""}<div class="mmode mm0" role="tablist"><button data-mode="ski" role="tab"><svg><use href="#i-ski"/></svg>${esc(mt("ski"))}</button><button data-mode="build" role="tab"><svg><use href="#i-build"/></svg>${esc(mt("buildM"))}</button><button data-live="1" role="tab">LiveSki</button></div><button class="icon-btn ghost ml" data-v="list" aria-label="${esc(mt("list"))}" title="${esc(mt("list"))}"><svg viewBox="0 0 24 24"><path d="M9 6h11M9 12h11M9 18h11M4 6h.01M4 12h.01M4 18h.01" fill="none" stroke="currentColor" stroke-width="2.400" stroke-linecap="round"/></svg></button></header>
    <div class="mbody"><div class="mv"><canvas></canvas><div class="mf"></div><button class="icon-btn mfit" title="${esc(mt("fit"))}" aria-label="${esc(mt("fit"))}"><svg viewBox="0 0 24 24"><path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg></button></div><div class="mlist"></div></div><section class="msheet" aria-live="polite"></section>`;
  document.body.appendChild(el);
  const q = (s) => el.querySelector(s), cv = q("canvas"), ctx = cv.getContext("2d"), box = q(".mv"), img = mapImage("pan");
  const proj = (o) => o.xy || (o.xy = o.pts.map((p) => mapXY(V, p)));
  const kinds = [...new Set(runs.map((r) => r.diff))].sort((a, b) => Object.keys(MAP_COL).indexOf(a) - Object.keys(MAP_COL).indexOf(b));
  const strip = () => {
    const f = q(".mf"); f.html_ = mode === "ski" && view === "map" ? ST.map((x) => `<button data-start="${x.i}" class="st"><b>${esc(x.name)}</b><small>${fmtNumber(Math.round(x.pts[0].y))} m</small></button>`).join("") :
      mode === "ski" ? [`<button data-f="all">${esc(mt("all"))}</button>`, ...kinds.map((k) => `<button data-f="${k}" aria-label="${esc(t(DIFFICULTIES[k].nameKey))}"><i style="background:${MAP_COL[k]}"></i>${runs.filter((r) => r.diff === k).length}</button>`)].join("") :
      `<button data-f="now">${esc(mt("now", { n: [...PL.values()].filter((p) => p && p.ok).length }))}</button><button data-f="all">${esc(mt("all"))}</button><button data-f="lifts"><svg><use href="#i-lift"/></svg>${esc(mt("lifts"))}</button><button data-f="pistes">${esc(mt("pistes"))}</button>`;
  };

  /* ---------- pogled: premik, približevanje ---------- */
  let W = 0, H = 0, Z = 1, ox = 0, oy = 0, zFit = 1, anim = null, dirty = 0;
  const X = (p) => ox + p[0] * Z, Y = (p) => oy + p[1] * Z;
  const redraw = () => { if (!dirty) dirty = requestAnimationFrame(() => { dirty = 0; if (skiMapEl === el) draw(); }); };
  const zMin = () => Math.max(W / V.w, H / V.h);
  const bound = () => { Z = clamp(Z, zMin(), 3.2); ox = clamp(ox, W - V.w * Z, 0); oy = clamp(oy, H - V.h * Z, 0); };
  const target = (pts, padX, padT, padB, zMax) => { let a = 1e9, b = -1e9, c = 1e9, e = -1e9; for (const p of pts) { a = Math.min(a, p[0]); b = Math.max(b, p[0]); c = Math.min(c, p[1]); e = Math.max(e, p[1]); } const z = clamp(Math.min((W - padX * 2) / (b - a || 1), (H - padT - padB) / (e - c || 1)), zMin(), zMax); return [z, W / 2 - ((a + b) / 2) * z, (padT + H - padB) / 2 - ((c + e) / 2) * z]; };
  const fly = (T, ms = 380) => { const z = clamp(T[0], zMin(), 3.2), to = [z, clamp(T[1], W - V.w * z, 0), clamp(T[2], H - V.h * z, 0)], a = [Z, ox, oy], s = performance.now(); if (matchMedia("(prefers-reduced-motion: reduce)").matches || !ms) { [Z, ox, oy] = to; redraw(); return; } cancelAnimationFrame(anim); const step = (n) => { const k = clamp((n - s) / ms, 0, 1), e = 1 - Math.pow(1 - k, 3); Z = lerp(a[0], to[0], e); ox = lerp(a[1], to[1], e); oy = lerp(a[2], to[2], e); redraw(); if (k < 1 && skiMapEl === el) anim = requestAnimationFrame(step); }; anim = requestAnimationFrame(step); };
  const fitAll = (ms) => fly(target(runs.filter((r) => !r.name.startsWith("Križišče")).flatMap(proj), 26, mode === "ski" ? 104 : 64, 22, 1.4), ms);
  const zoomAt = (x, y, k) => { const z = clamp(Z * k, zMin(), 3.2); ox = x - ((x - ox) * z) / Z; oy = y - ((y - oy) * z) / Z; Z = z; bound(); redraw(); };

  const shown = (o) => (mode === "ski" ? true : filter === "all" || (filter === "lifts" ? !!o.kind : filter === "pistes" ? !o.kind : (PL.get(o) || {}).ok));

  /* ---------- risanje ---------- */
  const line = (P) => { ctx.beginPath(); for (let i = 0; i < P.length; i++) ctx[i ? "lineTo" : "moveTo"](X(P[i]), Y(P[i])); };
  const disc = (x, y, r, col, txt) => { ctx.beginPath(); ctx.arc(x, y, r + 2, 0, 7); ctx.fillStyle = "#fff"; ctx.fill(); ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fillStyle = col; ctx.fill(); if (txt) { ctx.fillStyle = "#fff"; ctx.font = `600 ${Math.round(r * 1.35)}px "Barlow Condensed", sans-serif`; ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.fillText(txt, x, y + 0.5); } };
  const plate = (x, y, s, o = {}) => { ctx.font = `600 ${o.f || 14}px "Barlow Condensed", sans-serif`; const w = ctx.measureText(s).width + 12, h = (o.f || 14) + 7, bx = clamp(x - w / 2, 4, W - w - 4), by = y - h; ctx.fillStyle = o.bg || "rgba(255,255,255,.95)"; ctx.beginPath(); ctx.roundRect ? ctx.roundRect(bx, by, w, h, 4) : ctx.rect(bx, by, w, h); ctx.fill(); ctx.fillStyle = o.c || "#14283f"; ctx.textAlign = "left"; ctx.textBaseline = "middle"; ctx.fillText(s, bx + 6, by + h / 2 + 0.5); return [bx, by, w, h]; };
  function draw() {
    const dpr = Math.min(2, window.devicePixelRatio || 1); if (!W || !H) return;
    if (cv.width !== Math.round(W * dpr) || cv.height !== Math.round(H * dpr)) { cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr); }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.fillStyle = "#c9d8e6"; ctx.fillRect(0, 0, W, H); ctx.imageSmoothingQuality = "high";
    if (img.complete && img.naturalWidth) ctx.drawImage(img, ox, oy, V.w * Z, V.h * Z); if (nowM && nowState().dark) { ctx.fillStyle = "rgba(6,16,40,.56)"; ctx.fillRect(0, 0, W, H); }
    ctx.lineCap = ctx.lineJoin = "round"; const big = clamp(Z / zFit, 1, 1.9), used = [[0, 0, W, 58], [W - 64, H - 64, 64, 64]];
    const free = (x, y, w, h) => { if (used.some((u) => x < u[0] + u[2] && x + w > u[0] && y < u[1] + u[3] && y + h > u[1])) return false; used.push([x, y, w, h]); return true; };
    // žičnice: jeklenica s postajama
    for (const l of LF) {
      const P = proj(l), s = l === sel; ctx.globalAlpha = s || (mode === "build" ? shown(l) && !l.built : l.built) ? 1 : 0.4;
      line(P); ctx.strokeStyle = "rgba(255,255,255,.9)"; ctx.lineWidth = s ? 7 : 3.6; ctx.stroke(); line(P); ctx.strokeStyle = s ? "#d3222e" : "#14283f"; ctx.lineWidth = s ? 3.4 : 1.5; ctx.setLineDash(l.built ? [] : [5, 5]); ctx.stroke(); ctx.setLineDash([]);
      for (const p of [P[0], P[P.length - 1]]) { ctx.fillStyle = "#fff"; ctx.strokeStyle = "#14283f"; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.rect(X(p) - 3.5, Y(p) - 3.5, 7, 7); ctx.fill(); ctx.stroke(); }
    }
    const on = (r) => (mode === "build" ? shown(r) && !r.built : !sel || sel.kind !== "start" || sel.at || sel.runs.includes(r) || (sel.tour && sel.tour.names.includes(r.name)));
    for (const r of [...runs].sort((a, b) => (a === sel) - (b === sel) || a.built - b.built)) {
      const P = proj(r), s = r === sel; ctx.globalAlpha = s || on(r) ? 1 : mode === "build" && r.built ? 0.55 : 0.3;
      line(P); ctx.strokeStyle = "#fff"; ctx.lineWidth = s ? 13 : (r.built ? 6.4 : 4.4) * big; ctx.stroke();
      line(P); ctx.strokeStyle = MAP_COL[r.diff] || MAP_COL.blue; ctx.lineWidth = s ? 8 : (r.built ? 3.8 : 2.3) * big; if (!r.built) ctx.setLineDash(s ? [12, 11] : [6 * big, 6 * big]); ctx.stroke(); ctx.setLineDash([]);
    }
    ctx.globalAlpha = 1;
    if (sel && sel.kind === "start" && sel.tour) { const P = sel.tour.xy || (sel.tour.xy = sel.tour.pts.map((p) => mapXY(V, { x: p.x, z: p.z, y: world.gy(p.x, p.z) }))); line(P); ctx.strokeStyle = "#14283f"; ctx.lineWidth = 9; ctx.stroke(); line(P); ctx.strokeStyle = "#ffc52e"; ctx.lineWidth = 5.500; ctx.stroke(); const e = P[P.length - 1]; disc(X(e), Y(e), 6, "#14283f"); }
    if (sel && !sel.kind) {      // smer vožnje, start in cilj
      const P = proj(sel); let acc = 0; ctx.strokeStyle = "#fff"; ctx.lineWidth = 2;
      for (let i = 1; i < P.length; i++) { const dx = (P[i][0] - P[i - 1][0]) * Z, dy = (P[i][1] - P[i - 1][1]) * Z, L = Math.hypot(dx, dy); acc += L; if (acc > 34 && sel.built) { acc = 0; const a = Math.atan2(dy, dx), x = X(P[i]), y = Y(P[i]); ctx.beginPath(); ctx.moveTo(x - 3.5 * Math.cos(a - 0.9), y - 3.5 * Math.sin(a - 0.9)); ctx.lineTo(x + 2 * Math.cos(a), y + 2 * Math.sin(a)); ctx.lineTo(x - 3.5 * Math.cos(a + 0.9), y - 3.5 * Math.sin(a + 0.9)); ctx.stroke(); } }
      const a = P[0], b = P[P.length - 1]; disc(X(b), Y(b), 6, "#14283f"); disc(X(a), Y(a), 9, MAP_COL[sel.diff]); ctx.fillStyle = "#fff"; ctx.beginPath(); ctx.moveTo(X(a) - 3.6, Y(a) - 2.6); ctx.lineTo(X(a) + 3.6, Y(a) - 2.6); ctx.lineTo(X(a), Y(a) + 4); ctx.fill();
      used.push([X(a) - 14, Y(a) - 14, 28, 28]); used.push(plate(X(a), Y(a) - 15, sel.name, { f: 18, bg: MAP_COL[sel.diff], c: "#fff" }));
    } else if (sel && sel.kind === "lift") { const P = proj(sel), m = P[P.length - 1]; used.push(plate(X(m), Y(m) - 9, sel.name, { f: 18, bg: "#14283f", c: "#fff" })); }
    if (mode === "ski") {      // izhodišča: velike zastavice z imeni
      for (const x of sel && sel.at ? [...ST, sel] : ST) { const p = proj(x)[0], s = x === sel, px = X(p), py = Y(p); if (px < -20 || py < -20 || px > W + 20 || py > H + 20) continue; ctx.fillStyle = s ? "#ffc52e" : "#14283f"; ctx.strokeStyle = s ? "#14283f" : "#fff"; ctx.lineWidth = 2.200; ctx.beginPath(); ctx.arc(px, py - 15, s ? 12 : 9.500, Math.PI * 0.82, Math.PI * 2.18); ctx.lineTo(px, py); ctx.closePath(); ctx.fill(); ctx.stroke(); ctx.fillStyle = s ? "#14283f" : "#fff"; ctx.beginPath(); ctx.moveTo(px - 4, py - 18); ctx.lineTo(px + 4, py - 18); ctx.lineTo(px, py - 11); ctx.fill(); used.push([px - 13, py - 30, 26, 32]); }
      for (const x of sel && sel.kind === "start" ? [sel, ...ST.filter((y) => y !== sel)] : ST) { if (x.at) continue; const p = proj(x)[0], s = x === sel, f = s ? 18 : 15; ctx.font = `600 ${f}px "Barlow Condensed", sans-serif`; const w = ctx.measureText(x.name).width + 12, px = clamp(X(p), w / 2 + 4, W - w / 2 - 4), py = Y(p); if (px < 0 || py < 40 || X(p) > W || py > H) continue; for (const yy of [py - 30, py + 27]) if (free(px - w / 2, yy - f - 7, w, f + 7)) { plate(px, yy, x.name, { f, bg: s ? "#ffc52e" : "#14283f", c: s ? "#14283f" : "#fff" }); break; } }
    } else for (const pass of [1, 0]) for (const [o, p] of PL) {      // cenovne oznake načrtov
      if (!p || !!p.ok !== !!pass || !shown(o) || o === sel) continue; const P = proj(o), s = p.ok ? fmtMoney(p.cost, true) : p.act === "money" ? fmtMoney(p.cost, true) : p.lv ? mt("lvT", { n: p.lv }) : mt("lockT"), f = p.ok ? 16 : 13; ctx.font = `600 ${f}px "Barlow Condensed", sans-serif`; const lk = !p.ok && p.act !== "money", w = lk ? 22 : ctx.measureText(s).width + 12;
      for (const k of [0.5, 0.35, 0.65, 0.2, 0.8]) { const a = P[Math.floor((P.length - 1) * k)], z1 = P[Math.min(P.length - 1, Math.floor((P.length - 1) * k) + 1)], u = P.length === 2 ? k : 0, x = X([a[0] + (z1[0] - a[0]) * u, 0]), y = Y([0, a[1] + (z1[1] - a[1]) * u]); if (x < w / 2 || y < 30 || x > W - w / 2 || y > H || !free(x - w / 2, y - f / 2 - 4, w, f + 7)) continue; if (lk) { ctx.fillStyle = "#14283f"; ctx.strokeStyle = "#fff"; ctx.lineWidth = 1.500; ctx.beginPath(); ctx.arc(x, y, 9, 0, 7); ctx.fill(); ctx.stroke(); ctx.fillStyle = "#fff"; ctx.fillRect(x - 4, y - 1, 8, 5.500); ctx.beginPath(); ctx.arc(x, y - 1, 2.600, Math.PI, 0); ctx.stroke(); break; } plate(x, y + f / 2 + 3, s, { f, bg: p.ok ? "#1c8a55" : p.act === "money" ? "#f7dfa6" : "rgba(20,40,63,.82)", c: p.act === "money" ? "#4a3200" : "#fff" }); break; }
    }
    // številke prog kot na pravih tablah
    const R = 9.5 + big; for (const r of runs) { if (mode === "build" || !r.no || !on(r) || (r === sel)) continue; const P = proj(r); for (const k of [0.5, 0.36, 0.64, 0.24, 0.78]) { const p = P[Math.floor((P.length - 1) * k)], x = X(p), y = Y(p); if (x < 0 || y < 0 || x > W || y > H) continue; if (free(x - R - 3, y - R - 3, R * 2 + 6, R * 2 + 6)) { ctx.globalAlpha = r.built ? 1 : 0.86; disc(x, y, R, MAP_COL[r.diff], String(r.no)); ctx.globalAlpha = 1; if (r.rec && r.rec.medal) { ctx.fillStyle = { gold: "#f5c542", silver: "#dfe6ee", bronze: "#cf8a55" }[r.rec.medal]; ctx.strokeStyle = "#fff"; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(x + R * 0.8, y - R * 0.8, 4.5, 0, 7); ctx.fill(); ctx.stroke(); } break; } } }
    // kraji
    for (const p of MAP_PLACES()) { if (mode === "ski" && p.st) continue; const m = mapXY(V, p), x = X(m), y = Y(m); ctx.font = `600 ${p.f || 14}px "Barlow Condensed", sans-serif`; const w = ctx.measureText(p.n).width + 12; if (x < 0 || y < 0 || x > W || y > H || (p.z1 && Z < zFit * p.z1) || !free(x - w / 2, y - 30, w, 24)) continue; plate(x, y - 7, p.n, { bg: p.bg, c: p.c, f: p.f }); }
    if (Z > zFit * 1.45) for (const l of LF) { const P = proj(l), a = P[0], b = P[P.length - 1], x = X([(a[0] * 0.45 + b[0] * 0.55), 0]), y = Y([0, a[1] * 0.45 + b[1] * 0.55]); ctx.font = '600 14px "Barlow Condensed", sans-serif'; const w = ctx.measureText(l.name).width + 12; if (l !== sel && free(x - w / 2, y - 26, w, 22)) plate(x, y - 5, l.name, { bg: "rgba(20,40,63,.88)", c: "#fff" }); }
    if (nowM) for (const g of world.groomers) if (g.piste) { const m = mapXY(V, g.group.position), x = X(m), y = Y(m), r = 9; ctx.fillStyle = "rgba(255,200,60,.28)"; ctx.beginPath(); ctx.arc(x, y, 20, 0, 7); ctx.fill(); disc(x, y, r, "#e07a10"); ctx.fillStyle = "#fff"; ctx.fillRect(x - 5, y + 1, 10, 3.4); ctx.fillRect(x - 1.5, y - 4.5, 5, 5); }
    if (ski.active) { const m = mapXY(V, ski.pos), x = X(m), y = Y(m); ctx.fillStyle = "rgba(255,197,46,.35)"; ctx.beginPath(); ctx.arc(x, y, 17, 0, 7); ctx.fill(); disc(x, y, 7, "#f2a31e"); }
  }

  /* ---------- okence s podatki ---------- */
  const stat = (k, v) => `<div><small>${esc(k)}</small><b>${v}</b></div>`;
  const profile = (r) => {
    const F = pisteFacts(r), n = F.g.length, lo = F.h[n], hi = F.h[0], top = Math.max(...F.h), y = (h) => 6 + (1 - (h - Math.min(lo, ...F.h)) / (top - Math.min(lo, ...F.h) || 1)) * 38, c = (g) => (g < 0.25 ? "#1f62e0" : g < 0.42 ? "#d3222e" : "#14181f");
    return `<div class="prof"><svg viewBox="0 0 ${n * 10} 52" preserveAspectRatio="none" aria-hidden="true"><path d="M0 52${F.h.map((h, i) => `L${i * 10} ${y(h).toFixed(1)}`).join("")}L${n * 10} 52z" class="pa"/>${F.g.map((g, i) => `<path d="M${i * 10} ${y(F.h[i]).toFixed(1)}L${i * 10 + 10} ${y(F.h[i + 1]).toFixed(1)}" stroke="${c(g)}"/>`).join("")}</svg><span>${fmtNumber(Math.round(hi))} m</span><span>${fmtNumber(Math.round(lo))} m</span></div>`;
  };
  const secs = (s) => (s < 60 ? `${Math.round(s)} s` : `${Math.floor(s / 60)}:${String(Math.round(s % 60)).padStart(2, "0")}`);
  const buildBtn = (o, second) => {
    const p = PL.get(o); if (!p) return ""; const g = second ? "btn-ghost" : "btn-gold", B = (m, tx, off, c = g) => `<button class="btn ${off ? "btn-ghost" : c}" data-m="${m}" ${off ? "disabled" : ""}>${esc(tx)}</button>`;
    if (p.ok) return B("build", mt("build", { c: fmtMoney(p.cost, true) }));
    if (p.act === "unlock") return p.lv ? B("", mt("needLv", { n: p.lv }), true) : p.can ? B("unlock", mt("unl", { n: t(p.sector.nameKey).toLowerCase(), c: fmtMoney(p.sector.unlockCost, true) })) : B("", mt("needM", { c: fmtMoney(p.sector.unlockCost - sim.state.money, true) }), true);
    if (p.act === "first" && (p.lift || p.piste)) return B("first", mt("first", { n: (p.lift || p.piste).name }));
    if (p.act === "research") return B("research", mt("resrch"));
    if (p.act === "level") return B("", mt("needLv", { n: p.lv }), true);
    return B("", p.act === "money" ? mt("needM", { c: fmtMoney(p.cost - sim.state.money, true) }) : reasonText(p.Q), true);
  };
  const whyTag = (o) => { const p = PL.get(o); return !p || p.ok ? "" : `<span class="tag w">${esc(p.act === "unlock" ? `${t(p.sector.nameKey)}: ${mt("lockT").toLowerCase()}` : reasonText(p.Q, o.l && o.l.type))}</span>`; };
  /** Cel spust: izbrana proga in naprej po progah do dna */
  const downOf = (r) => { if (r.down === undefined) { const p = d.pistes.find((x) => x.name === r.name); r.down = p ? SkiMode.longest(d, new Set([p.id])) : null; } return r.down; };
  const nextPlan = () => [...PL].filter(([o, p]) => p && p.ok && o !== sel).sort((a, b) => a[1].cost - b[1].cost)[0];
  const nP = (n) => { const A = mt("nPiste"); return getLanguage() === "sl" ? A[n === 1 ? 0 : n === 2 ? 1 : n < 5 ? 2 : 3].replace("{n}", n) : A[n === 1 ? 0 : 1].replace("{n}", n); };
  const cycle = () => (mode === "build" ? [...LF, ...runs.filter((r) => r.no)].filter((o) => (!o.built && shown(o)) || o === sel) : sel.kind === "start" ? ST : sel.kind ? LF : runs.filter((r) => r.no).sort((a, c) => a.no - c.no));
  function sheet() {
    const box2 = q(".msheet"); let html = ""; if (!sel) return; if (nowM) { const parts = nowSheet(sel).split(/(?=<div class="(?:mst|tags|mrec|mact)")/); if (box2.children.length !== parts.length) box2.innerHTML = parts.map(() => `<div class="mp"></div>`).join(""); parts.forEach((h, i) => { box2.children[i].html_ = h.trim(); }); return; }
    const many = cycle().length > 1;
    const nav = many ? `<button class="icon-btn" data-m="prev" aria-label="${esc(mt("prev"))}"><svg><use href="#i-prev2"/></svg></button><button class="icon-btn" data-m="next" aria-label="${esc(mt("next"))}"><svg><use href="#i-next2"/></svg></button>` : "";
    const J = sim.jobsView().find((j) => j.ref === sel.id && sel.id), wip = J ? `<span class="tag w">${esc(mt("wip", { t: fmtLong(J.left) }))}</span>` : "";
    if (sel.kind === "start") {
      const T = sel.at ? null : longOf(sel), h = Math.round(sel.pts[0].y), rows = sel.at ? [] : [...sel.runs].sort((a, b) => b.built - a.built || b.length - a.length);
      html = `<div class="mh"><span class="no s"><svg><use href="#i-flag"/></svg></span><div><strong>${esc(sel.name)}</strong><small>${fmtNumber(h)} m · ${esc(sel.at ? mt("hereD") : nP(rows.length))}</small></div>${sel.at ? "" : nav}</div>
        <div class="tags srun">${rows.map((r) => `<button data-now="${esc(r.id)}"><span class="no" style="background:${MAP_COL[r.diff]}">${r.no}</span><span class="t"><strong>${esc(r.name)}</strong><small>${(() => { const D = downOf(r); return D ? esc(mt("toBottom", { n: fmtNumber(D.len / 1000, 1), t: Math.max(1, Math.round(D.len / 780)) })) : `${fmtNumber(Math.round(r.length / 10) * 10)} m`; })()}</small></span></button>`).join("") || `<span class="tag">${esc(mt("near"))}: ${esc(sel.nearName || "")}</span>`}</div>
        ${condRow()}<div class="mact"><button class="btn btn-gold" data-m="from"><svg><use href="#i-ski"/></svg>${esc(T ? mt("longGo", { n: `${fmtNumber(T.len / 1000, 1)} km` }) : mt("start"))}</button></div>`;
    } else if (sel.kind) {
      const i = sel.id ? sim.getLiftInfo(sel.id) : null, bp = sel.l, Q = i ? null : (PL.get(sel) || {}).Q || {}, T = LIFT_TYPES[bp.type];
      html = `<div class="mh"><span class="no lift"><svg><use href="#i-lift"/></svg></span><div><strong>${esc(sel.name)}</strong><small>${esc(realText(sel.bp) || t(T.nameKey))}</small></div>${nav}</div>
        <div class="mst">${stat(mt("len"), `${fmtNumber(Math.round(bp.slopeLength || bp.length))} m`)}${stat(mt("drop"), `↑ ${fmtNumber(Math.round(bp.vertical))} m`)}${i ? stat(mt("ride"), `${fmtNumber(i.rideMin, 1)} ${mt("minA")}`) + stat(mt("queue"), `${fmtNumber(i.wait, 0)} ${mt("minA")}`) : stat(mt("cap"), fmtNumber(T.capacityPerHour)) + stat(mt("state"), mt("plan"))}</div>
        <div class="tags">${wip || (i ? `<span class="tag ${i.status === "running" ? "g" : "r"}">${esc(t(i.statusKey))}</span><span class="tag">${fmtNumber(i.capacity)} ${esc(t("unit.perHour"))}</span>` : `<span class="tag">${esc(mt("takes", { t: fmtLong(Q.sec || __sim.buildSeconds.lift(bp.type, bp.length)) }))}</span>`)}${whyTag(sel)}</div>
        <div class="mact">${i ? `<button class="btn btn-gold" data-m="open">${esc(mt("more"))}</button>` : buildBtn(sel)}</div>`;
    } else {
      const F = pisteFacts(sel), i = sel.built ? sim.getPisteInfo(sel.id) : null, bp = sel.built ? null : d.pistes.find((p) => p.id === sel.id), Q = bp ? (PL.get(sel) || buildStep(sel) || {}).Q : null, en = Math.round(mapEnergy());
      const tags = wip || (i ? `<span class="tag ${i.open ? "g" : "r"}">${esc(i.open ? mt("ready") : mt("closed"))}</span><span class="tag">${esc(mt("snow", { n: i.quality }))} · ${i.depth} cm</span>${i.lit ? `<span class="tag">${esc(mt("lit"))}</span>` : ""}<span class="tag">${esc(mt("skiers", { n: fmtNumber(i.skiers) }))}</span>` : `<span class="tag w">${esc(mt("raw"))}</span>${Q.ok ? `<span class="tag">${esc(mt("takes", { t: fmtLong(__sim.buildSeconds.piste(1, bp.length)) }))}</span>` : whyTag(sel)}`);
      html = `<div class="mh"><span class="no" style="background:${MAP_COL[sel.diff]}">${sel.no || "·"}</span><div><strong>${esc(sel.name)}</strong><small>${esc(t(DIFFICULTIES[sel.diff].nameKey))} · ${esc(mt("easy")[F.hard])}</small></div>${nav}</div>
        <div class="mst">${stat(mt("len"), `${fmtNumber(Math.round(sel.length / 10) * 10)} m`)}${stat(mt("drop"), `↓ ${fmtNumber(Math.round(sel.vertical))} m`)}${stat(mt("avg"), `${Math.round(F.avg * 100)} %`)}${stat(mt("max"), `${Math.round(F.max * 100)} %`)}</div>${profile(sel)}
        <div class="tags">${i && !wip ? `<button class="tag b" data-m="guns"><svg><use href="#i-gun"/></svg>${esc(gunChip(sel.id))}</button>` : ""}${tags}${en < 60 && d.core ? `<button class="tag b" data-m="eat">${esc(mt("energy", { n: en }))} · ${esc(mt("eat"))}</button>` : ""}</div>
        ${mode === "ski" ? condRow() : ""}<div class="mrec"><span>${esc(mt("best"))}: <b>${sel.rec ? fmtRaceTime(sel.rec.time) : esc(mt("none"))}</b>${sel.rec && sel.rec.medal ? `<i class="md ${sel.rec.medal}"></i>` : ""}</span><span>${esc(mt("time"))}: <b>${secs(F.time)}</b></span></div>
        <div class="mact">${mode === "build" && Q && !wip ? `${buildBtn(sel)}<button class="btn btn-ghost sm" data-m="go" aria-label="${esc(mt("goRaw"))}"><svg><use href="#i-ski"/></svg></button>` : `<button class="btn btn-gold" data-m="go"><svg><use href="#i-ski"/></svg>${esc(ski.active ? mt("top") : i ? mt("go") : mt("goRaw"))}</button>${wip ? "" : i ? `<button class="btn btn-ghost catb" data-m="cat"><svg><use href="#i-cat"/></svg>${esc(mt("catGo"))}</button><button class="btn btn-ghost sm" data-m="open" aria-label="${esc(mt("more"))}"><svg><use href="#i-manage"/></svg></button>` : buildBtn(sel, true)}`}</div>`;
    }
    if (mode === "build" && (wip || sel.built)) { const n = nextPlan(); if (n) html = html.replace(/<div class="mact">[\s\S]*$/, `<div class="mact"><button class="btn btn-gold" data-m="nextb">${esc(mt("nextB", { n: n[0].name, c: fmtMoney(n[1].cost, true) }))}</button>${wip ? "" : `<button class="btn btn-ghost sm" data-m="open" aria-label="${esc(mt("more"))}"><svg><use href="#i-manage"/></svg></button>`}</div>`); }
    // po delih: spremenijo se le podatki, gumbi ostanejo isti in dotik se ne izgubi
    const parts = html.split(/(?=<div class="(?:mst|tags|mrec|mact)")/); if (box2.children.length !== parts.length) box2.innerHTML = parts.map(() => `<div class="mp"></div>`).join("");
    parts.forEach((h, i) => { box2.children[i].html_ = h.trim(); });
  }
  function listDraw() {
    const row2 = (r) => { const F = pisteFacts(r); return `<button data-pick="${esc(r.id)}" class="${r === sel ? "on" : ""}"><span class="no" style="background:${MAP_COL[r.diff]}">${r.no || "·"}</span><span class="t"><strong>${esc(r.name)}</strong><small>${fmtNumber(Math.round(r.length / 10) * 10)} m · ↓ ${fmtNumber(Math.round(r.vertical))} m · ${esc(mt("easy")[F.hard])}</small></span>${r.rec && r.rec.medal ? `<i class="md ${r.rec.medal}"></i>` : ""}<svg><use href="#i-chevron"/></svg></button>`; };
    const L = runs.filter((r) => r.no && (filter === "all" || r.diff === filter)).sort((a, b) => a.no - b.no), A = L.filter((r) => r.built), B = L.filter((r) => !r.built);
    if (mode === "build") { const G = [...PL].filter(([o]) => shown(o)).sort((a, b) => !!b[1].ok - !!a[1].ok || a[1].cost - b[1].cost); q(".mlist").innerHTML = G.map(([o, p]) => `<button data-${o.kind ? "lift" : "pick"}="${esc(o.kind ? o.bp : o.id)}">${o.kind ? '<span class="no lift"><svg><use href="#i-lift"/></svg></span>' : `<span class="no" style="background:${MAP_COL[o.diff]}">${o.no}</span>`}<span class="t"><strong>${esc(o.name)}</strong><small>${p.ok ? `${fmtNumber(Math.round(o.kind ? o.l.length : o.length))} m` : esc(p.act === "first" && (p.lift || p.piste) ? mt("first", { n: (p.lift || p.piste).name }) : p.lv ? mt("needLv", { n: p.lv }) : reasonText(p.Q))}</small></span><b class="pr${p.ok ? " ok" : ""}">${fmtMoney(p.cost, true)}</b></button>`).join(""); return; }
    q(".mlist").innerHTML = (filter === "lifts" ? `<h3>${esc(mt("lifts"))}</h3>${LF.map((l) => `<button data-lift="${esc(l.bp)}"><span class="no lift"><svg><use href="#i-lift"/></svg></span><span class="t"><strong>${esc(l.name)}</strong><small>${esc(l.built ? t(LIFT_TYPES[l.l.type].nameKey) : mt("plan"))} · ${fmtNumber(Math.round(l.l.slopeLength || l.l.length))} m</small></span><svg><use href="#i-chevron"/></svg></button>`).join("")}` :
      `${tour && filter === "all" ? `<button data-tour="1" class="tr"><span class="no" style="background:#b06a00"><svg><use href="#i-ski"/></svg></span><span class="t"><strong>${esc(mt("tour"))} · ${fmtNumber(tour.len / 1000, 1)} km</strong><small>${esc(mt("tourD"))}</small></span><svg><use href="#i-chevron"/></svg></button>` : ""}${A.length ? `<h3>${esc(mt("built"))} (${A.length})</h3>${A.map(row2).join("")}` : ""}${B.length ? `<h3>${esc(mt("planned"))} (${B.length})</h3>${B.map(row2).join("")}` : ""}`);
  }
  const chips = () => { strip(); el.querySelectorAll("[data-start]").forEach((b) => { const on = sel && sel.kind === "start" && sel.i === Number(b.dataset.start); b.classList.toggle("on", on); if (on && view === "map") { const f = q(".mf"); f.scrollTo({ left: b.offsetLeft - f.clientWidth / 2 + b.offsetWidth / 2, behavior: "smooth" }); } }); el.querySelectorAll("[data-mode]").forEach((b) => b.setAttribute("aria-selected", b.dataset.mode === mode)); el.dataset.mode = mode; el.querySelectorAll("[data-f]").forEach((b) => b.classList.toggle("on", b.dataset.f === filter)); el.querySelectorAll("[data-v]").forEach((b) => b.classList.toggle("is-active", view === "list")); el.dataset.view = view; };
  function choose(o, go = true) { sel = o; if (!o.kind) mapLast = o.id; if (o.kind === "start" && !o.at) { mapStart = o.i; longOf(o); } sheet(true); chips(); q(".msheet").scrollTop = 0; if (view === "list") { view = "map"; chips(); size(); } if (go && o.kind === "start") fly(target(o.tour ? o.tour.xy || o.tour.pts.map((p) => mapXY(V, { x: p.x, z: p.z, y: world.gy(p.x, p.z) })) : proj(o), 50, 110, 30, Math.max(zFit * 1.3, 0.8))); else if (go) fly(target(proj(o), 56, 84, 34, Math.max(zFit * 1.5, 0.95))); else redraw(); }
  function refresh() { const id = sel && (sel.kind ? sel.bp : sel.name), k = sel && sel.kind; if (k === "start") return; runs = mapRuns(); LF = lifts(); ST = skiStarts(runs); plans(); sel = k ? LF.find((l) => l.bp === id) : runs.find((r) => r.name === id) || runs[0]; chips(); sheet(true); listDraw(); redraw(); }
  const size = () => { const w = box.clientWidth, h = box.clientHeight; if (!w || !h) return; const first = !W; W = w; H = h; zFit = target(runs.filter((r) => !r.name.startsWith("Križišče")).flatMap(proj), 26, 74, 26, 1.4)[0]; bound(); if (first) { fitAll(0); if (pick && (pick.piste || pick.lift)) setTimeout(() => skiMapEl === el && choose(sel), 60); } redraw(); };

  /* ---------- dotiki ---------- */
  const pt = new Map(); let moved = 0, pinch = 0, last = 0;
  cv.addEventListener("pointerdown", (e) => { cv.setPointerCapture(e.pointerId); pt.set(e.pointerId, [e.clientX, e.clientY]); if (pt.size === 1) moved = 0; cancelAnimationFrame(anim); pinch = 0; });
  cv.addEventListener("pointermove", (e) => {
    const p = pt.get(e.pointerId); if (!p) return; const dx = e.clientX - p[0], dy = e.clientY - p[1]; moved += Math.abs(dx) + Math.abs(dy); pt.set(e.pointerId, [e.clientX, e.clientY]);
    if (pt.size === 1) { if (moved > 7) { ox += dx; oy += dy; bound(); redraw(); } } else { const [a, b] = [...pt.values()], r = box.getBoundingClientRect(), D = Math.hypot(a[0] - b[0], a[1] - b[1]); ox += dx / 2; oy += dy / 2; if (pinch) zoomAt((a[0] + b[0]) / 2 - r.left, (a[1] + b[1]) / 2 - r.top, D / pinch); pinch = D; moved = 99; }
  });
  const up = (e) => {
    if (!pt.delete(e.pointerId) || pt.size || moved > 9 || e.type === "pointercancel") { pinch = 0; return; }
    const b = cv.getBoundingClientRect(), mx = e.clientX - b.left, my = e.clientY - b.top, now = performance.now();
    if (now - last < 280) { last = 0; zoomAt(mx, my, 1.8); return; } last = now;
    const dist = (o) => { const P = proj(o); let m = 1e9; for (let i = 1; i < P.length; i++) { const ax = X(P[i - 1]), ay = Y(P[i - 1]), bx = X(P[i]) - ax, by = Y(P[i]) - ay, k = clamp(((mx - ax) * bx + (my - ay) * by) / (bx * bx + by * by || 1), 0, 1); m = Math.min(m, Math.hypot(ax + bx * k - mx, ay + by * k - my)); } return m; };
    if (mode === "ski") { const h = ST.map((x) => { const p = proj(x)[0]; return [Math.hypot(X(p) - mx, Y(p) - 14 - my), x]; }).sort((a, c) => a[0] - c[0])[0]; if (h && h[0] < 25) { audio.play("click"); haptic(6); choose(h[1]); return; } }
    const hits = nowM ? [] : [...runs, ...LF].filter((o) => (mode === "build" ? shown(o) || o.built : !o.kind || o.built)).map((o) => [dist(o) + (mode === "ski" ? (o.kind ? 9 : 0) : o.built ? 9 : 0), o]).filter((h) => h[0] < (mode === "ski" ? 17 : 28)).sort((a, c) => a[0] - c[0]);
    if (!hits.length) {      // prazen sneg: začni točno tam
      if (mode !== "ski") return; const p = mapPick(V, (mx - ox) / Z, (my - oy) / Z); if (!p) return; let nr = null, nd = 1e9; for (const r of runs) for (const c of r.pts) { const w = (c.x - p.x) ** 2 + (c.z - p.z) ** 2; if (w < nd) { nd = w; nr = r; } }
      if (Math.sqrt(nd) > (nowM ? 900 : 700)) { if (nowM) toast(nw("far"), "warn"); return; } audio.play("click"); haptic(6); choose({ kind: "start", at: true, i: -1, name: mt("here"), pts: [p], runs: [], near: nr.id, nearName: nr.name }, false); return;
    }
    const near = hits.filter((h) => h[0] < hits[0][0] + 7).map((h) => h[1]), at = near.indexOf(sel);
    audio.play("click"); haptic(6); choose(near[(at + 1) % near.length], false);
  };
  cv.addEventListener("pointerup", up); cv.addEventListener("pointercancel", up);
  cv.addEventListener("wheel", (e) => { e.preventDefault(); const b = cv.getBoundingClientRect(); zoomAt(e.clientX - b.left, e.clientY - b.top, Math.exp(-e.deltaY * 0.0016)); }, { passive: false });
  const start = (id, T, at) => { closeSkiMap(); if (!T) ski.tour = null; ski.at = at || null; enterSki(id, T); };
  const setMode = (m) => { mode = m; filter = m === "build" ? ([...PL.values()].some((p) => p && p.ok) ? "now" : "all") : "all"; };
  el.addEventListener("click", (e) => {
    const b = e.target.closest("button"); if (!b) return; audio.init();
    if (b.classList.contains("x")) { audio.play("click"); closeSkiMap(); if (nowM && !ski.active) liveHub("races"); return; }
    if (b.classList.contains("mfit")) { audio.play("click"); fitAll(); return; }
    if (b.dataset.nt) { audio.play("click"); if (b.dataset.nt !== "free") { closeSkiMap(); liveHub(b.dataset.nt); } return; }
    if (b.dataset.m === "now") { if (!sel.near) { let nd = 1e12; const p = sel.pts[0]; for (const r of runs) for (const c of r.pts) { const w = (c.x - p.x) ** 2 + (c.z - p.z) ** 2; if (w < nd) { nd = w; sel.near = r.id; sel.nearName = r.name; } } } nowGo(sel); return; }
    if (b.dataset.live) { audio.play("click"); closeSkiMap(); enterLive(); return; }
    if (b.dataset.mode) { audio.play("click"); if (b.dataset.mode === mode && view === "map") return; view = "map"; setMode(b.dataset.mode); const n = mode === "build" ? nextPlan() : null; choose(mode === "ski" ? ST.find((x) => x.i === mapStart) || ST[0] : n ? n[0] : [...PL.keys()][0] || LF[0], false); requestAnimationFrame(() => { size(); fitAll(); }); return; }
    if (b.dataset.start) { audio.play("click"); choose(ST.find((x) => x.i === Number(b.dataset.start))); return; }
    if (b.dataset.wx !== undefined) { S.snowSet = b.dataset.wx || null; audio.play("click"); haptic(6); sheet(); return; }
    if (b.dataset.now) { const r = runs.find((x) => String(x.id) === b.dataset.now), T = downOf(r); T ? start(T.id, T) : start(r.id); return; }
    if (b.dataset.v) { view = view === "list" ? "map" : "list"; audio.play("click"); chips(); if (view === "list") listDraw(); else size(); return; }
if (b.dataset.f) { filter = b.dataset.f; audio.play("click"); if (mode === "build" && view === "map" && (!shown(sel) || sel.built)) { const f = [...PL.keys()].find((o) => shown(o)); if (f) sel = f; } chips(); if (view === "list") listDraw(); sheet(); redraw(); return; }
    if (b.dataset.pick) { audio.play("click"); choose(runs.find((r) => String(r.id) === b.dataset.pick)); return; }
    if (b.dataset.lift) { audio.play("click"); choose(LF.find((l) => l.bp === b.dataset.lift)); return; }
    if (b.dataset.tour) { start(tour.id, tour); return; }
    const m = b.dataset.m; if (!m) return;
    if (m === "prev" || m === "next") { const L = cycle(); audio.play("click"); choose(L[(L.indexOf(sel) + (m === "next" ? 1 : -1) + L.length) % L.length]); }
    else if (m === "go") start(sel.id);
    else if (m === "guns") { audio.play("open"); openGuns(sel.id); }
    else if (m === "cat") { const id = sel.id; closeSkiMap(); enterCat(id); }
    else if (m === "from") { if (sel.at) start(sel.near, null, sel.pts[0]); else { const T = longOf(sel); T ? start(T.id, T) : start(sel.runs[0].id); } }
    else if (m === "nextb") { const n = nextPlan(); if (n) { audio.play("click"); choose(n[0]); } }
    else if (m === "first") { const p = PL.get(sel); audio.play("click"); const o = p.lift ? LF.find((l) => l.bp === p.lift.id) : runs.find((r) => r.name === p.piste.name); mode = "build"; filter = "all"; choose(o); }
    else if (m === "research") { if (ski.active) ski.stop(); closeSkiMap(); openTab("research"); }
    else if (m === "unlock") { const r = sim.unlockSector(PL.get(sel).sector.id); if (r.ok) { audio.play("fanfare"); haptic([15, 30, 15]); for (const k of ["liftList", "slopeList"]) delete $(k).dataset.bpHtml; } else { toast(reasonText(r), "error"); audio.play("error"); } refresh(); }
    else if (m === "eat") { const id = sel.id; start(id); ski.goPlaza(); }
    else if (m === "open") { const o = { type: sel.kind ? "lift" : "piste", id: sel.id }, P = sel.pts, c = P[Math.floor(P.length / 2)]; if (ski.active) ski.stop(); closeSkiMap(); world.focusOn(c.x, c.z, Math.max(500, (sel.length || sel.l.length) * 0.8)); selectObject(o); }
    else if (m === "build") { const r = sel.kind ? sim.buildLiftFromBlueprint(sel.bp) : sim.buildPisteFromBlueprint(sel.id); if (r.ok) { audio.play("build"); haptic(15); for (const k of ["liftList", "slopeList"]) delete $(k).dataset.bpHtml; } else { toast(reasonText(r), "error"); audio.play("error"); } refresh(); }
  });
  el._key = (e) => { if (e.key === "Escape") { closeSkiMap(); if (nowM && !ski.active) liveHub("races"); } else if (e.key === "Enter" && sel && !sel.kind && mode === "ski" && e.target.tagName !== "BUTTON") start(sel.id); }; document.addEventListener("keydown", el._key);
  sel = pick && pick.lift ? LF.find((l) => l.bp === pick.lift || l.id === pick.lift) : pick && pick.piste ? runs.find((r) => r.id === pick.piste) : null;
  if (mode === "build") { setMode("build"); if (sel && !shown(sel)) filter = "all"; }
  if (!sel) { const n = mode === "build" ? nextPlan() : null; sel = n ? n[0] : mode === "build" ? [...PL.keys()][0] || LF[0] : ST.find((x) => x.i === mapStart) || [...ST].sort((a, b) => b.runs.filter((r) => r.built).length - a.runs.filter((r) => r.built).length)[0]; if (sel.kind === "start") longOf(sel); }
  chips(); sheet(true); audio.play("open");
  el._ro = new ResizeObserver(size); el._ro.observe(box); size();
  el._iv = setInterval(() => { if (nowM) redraw(); if (performance.now() > touchBusy) { if (mode === "build" && ++el._n % 3 === 0) { const a = [...PL.values()].filter((p) => p && p.ok).length; plans(); if ([...PL.values()].filter((p) => p && p.ok).length !== a) { chips(); redraw(); } } if (sel && sel.id && !sel.built) { const w = world.pistes.has(sel.id); if (w) refresh(); } sheet(); } }, 1000); el._n = 0;
  img.ok.then(redraw); if (document.fonts && document.fonts.ready) document.fonts.ready.then(redraw);
}

const MAP_PLACES = () => {
  if (MAP_PLACES.d === S.d) return MAP_PLACES.v; const d = S.d, y = (x, z) => world.gy(x, z), L = [], pk = d.peaks.filter((p) => Math.abs(p.x) < 1400 && Math.abs(p.z) < 2200).sort((a, b) => b.ele - a.ele).slice(0, 3);
  L.push({ x: PLZ.x, z: PLZ.z, y: y(PLZ.x, PLZ.z), n: t("plz.name"), st: 1, bg: "#f2b01e", c: "#2d1a05", f: 15 });
  for (const p of pk) L.push({ x: p.x, z: p.z, y: p.ele, n: `▲ ${p.name} ${fmtNumber(p.ele)} m`, st: 1, bg: "rgba(20,40,63,.82)", c: "#fff", f: 14 });
  for (const p of d.map.places) if (p.kind !== "food") L.push({ x: p.x, z: p.z, y: y(p.x, p.z), n: p.name, z1: 1.25 }); else L.push({ x: p.x, z: p.z, y: y(p.x, p.z), n: p.name, z1: 1.9, bg: "#5b3116", c: "#fff" });
  MAP_PLACES.d = d; return (MAP_PLACES.v = L);
};

/* ---------- mini zemljevid med smučanjem ---------- */
const mini = { t: 0, n: 0, near: null };
function miniMap(now) {
  const b = $("skiMapBtn"), cv = b && b.querySelector("canvas"); if (!cv || now - mini.t < 66) return; mini.t = now;
  const d = S.d, img = mapImage("top"), dpr = Math.min(2, window.devicePixelRatio || 1), R = cv.clientWidth, s = Math.round(R * dpr); if (!R) return; if (cv.width !== s) cv.width = cv.height = s;
  if (mini.d !== d) { mini.d = d; mini.runs = null; }
  if (!mini.runs || mini.v !== world.pistes.size) { mini.v = world.pistes.size; mini.runs = skiRunList(); }
  const c = cv.getContext("2d"), P = ski.pos, sp = Math.hypot(ski.vel.x, ski.vel.z); if (sp > 1.2) { const a = Math.atan2(ski.vel.x, -ski.vel.z); mini.a = mini.a === undefined ? a : mini.a + Math.atan2(Math.sin(a - mini.a), Math.cos(a - mini.a)) * 0.22; }
  const A = mini.a || 0, k = R / (300 + sp * 9), T = TOP, m = (q) => [(q.x - P.x) * k, (q.z - P.z) * k];
  c.setTransform(dpr, 0, 0, dpr, s / 2, s * 0.6); c.fillStyle = "#cfdde9"; c.fillRect(-R, -R, R * 2, R * 2); c.save(); c.rotate(-A); c.imageSmoothingQuality = "medium";
  if (img.complete && img.naturalWidth) c.drawImage(img, (T.x0 - P.x) * k, (T.z0 - P.z) * k, T.s * k, T.s * k);
  c.lineCap = c.lineJoin = "round"; const L = (pts) => { c.beginPath(); pts.forEach((q, i) => { const v = m(q); c[i ? "lineTo" : "moveTo"](v[0], v[1]); }); };
  for (const l of d.lifts) { L([l.bottom, l.top]); c.strokeStyle = "rgba(20,40,63,.75)"; c.lineWidth = 1.4; c.stroke(); }
  const own = ski.tour ? ski.tour.pts : null;
  for (const r of mini.runs) { const cur = mini.near && r.name === mini.near.name; L(r.pts); c.strokeStyle = "#fff"; c.lineWidth = cur ? 7 : 4.4; c.stroke(); L(r.pts); c.strokeStyle = MAP_COL[r.diff] || MAP_COL.blue; c.lineWidth = cur ? 4.4 : 2.4; if (!r.built) c.setLineDash([5, 5]); c.stroke(); c.setLineDash([]); }
  if (own) { L(own); c.strokeStyle = "#ffc52e"; c.lineWidth = 3; c.stroke(); }
  const dot = (q, r, col) => { const v = m(q), l = Math.hypot(v[0], v[1]), lim = R * 0.4, f = l > lim ? lim / l : 1; c.beginPath(); c.arc(v[0] * f, v[1] * f, r + 1.5, 0, 7); c.fillStyle = "#fff"; c.fill(); c.beginPath(); c.arc(v[0] * f, v[1] * f, r, 0, 7); c.fillStyle = col; c.fill(); };
  if (sim.resortState.plaza && !ski.race) dot(PLZ, 4, "#f2b01e");
  if (ski.sar && ski.sar.acc) dot(ski.sar.phase === "go" ? ski.sar.P : ski.sar.E, 5.5, "#ff2a3a");
  if (ski.race) { const g = ski.course.gates[ski.race.next]; if (g) dot(g, 4.5, "#7a3ff0"); }
  c.restore();
  c.fillStyle = "#ffc52e"; c.strokeStyle = "#14283f"; c.lineWidth = 2; c.beginPath(); c.moveTo(0, -9); c.lineTo(6.5, 7); c.lineTo(0, 3.5); c.lineTo(-6.5, 7); c.closePath(); c.fill(); c.stroke();
  const nd = b.querySelector("i"); if (nd) nd.style.transform = `rotate(${-A}rad)`;
  if (now - mini.n > 450) {      // ime proge pod smučmi in koliko je še do dna
    mini.n = now; let best = null, bd = 60 * 60; for (const r of mini.runs) for (let i = 0; i < r.pts.length; i++) { const q = r.pts[i], w = (q.x - P.x) ** 2 + (q.z - P.z) ** 2 - (mini.near && mini.near.name === r.name ? 250 : 0); if (w < bd) { bd = w; best = { name: r.name, diff: r.diff, left: (1 - i / (r.pts.length - 1)) * r.length }; } }
    mini.near = best; const n = $("skiWhere"); n.innerHTML = best ? `<i style="background:${MAP_COL[best.diff]}"></i><b>${esc(best.name)}</b><span>${fmtNumber(Math.round(best.left / 10) * 10)} m</span>` : "";
  }
}
