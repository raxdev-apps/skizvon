const __sim = (() => {
/* =====================================================================
   ALPINE TYCOON 3.0 — sim.js
   Simulacija: stanje igre, ekonomija, gostje, vrste, vreme in sneg,
   raziskave, posojila, dogodki (svetovni pokal), zgodba in smučišča,
   shranjevanje in offline zaslužek.
   ---------------------------------------------------------------------
   UPORABA (main.js):
     const sim = new Simulation();
     const offline = sim.load();              // ali sim.newGame()
     const d = await loadTerrain(sim.state.currentResort, ...);
     sim.attachTerrain(d);
     sim.applyToWorld(world);                 // zgradi 3D iz stanja
     if (offline) sim.presentOffline(offline);
     world.start((dt) => { sim.update(dt); sim.updateWorld(world); return sim.timeScale; });

   Dogodki: sim.on('toast'|'money'|'levelup'|'day'|'research'|'chapter'|
            'build'|'remove'|'weather'|'event'|'vipFlight'|'season'|
            'offlineCollected'|'resortUnlocked'|'travel', fn)
   ===================================================================== */

const { GAME, LIFT_TYPES, BUILDINGS, INFRASTRUCTURE, EQUIPMENT, SECTORS, STAFF, MARKETING, WEATHER, GUEST_TYPES, RESEARCH, RESORTS, RESORT_BY_ID, DIFFICULTIES, SKI, collectResearchEffects, t, L: Lx, fmtMoney, fmtNumber, fmtDuration, fmtClock, goalText } = __data;
const { hM, sectorAt, planLiftLine, snapPath, pathStats, classifyDifficulty, pisteWidth } = __terrain;

const SIM_VERSION = 1;

/* Trajanje gradenj v resničnih sekundah (pravila kot v RXHQ: minute do štiri ure) */
const buildSeconds = {
  lift: (type, len) => ({ tbar: 600, chair1: 900, chair2: 1500, chair4d: 3600, chair6h: 7200, chair8h: 10800, gondola6: 10800, gondola: 14400 }[type] || 1800) * Math.min(1.3, Math.max(0.6, len / 900)),
  piste: (level, len) => [0, 300, 480, 1800, 1200][level] * Math.min(1.6, Math.max(0.6, len / 700)),
  plaza: (level) => [0, 0, 900, 4500, 14400][level],
  building: (type, level) => ({ tickets: 300, parking: 420, rental: 600, terrace: 900, hut: 1200, apres: 1500, heliport: 2700, wellness: 5400 }[type] || 900) * [1, 1, 1.8, 3][Math.min(3, level || 1)]
};
const fmtLong = (s) => { s = Math.ceil(s); const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), q = s % 60; return h ? `${h} h ${m} min` : m >= 10 ? `${m} min` : m ? `${m} min ${q} s` : `${q} s`; };

/* =====================================================================
   1. KONSTANTE IN POMOČNIKI
   ===================================================================== */
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const lerp = (a, b, k) => a + (b - a) * k;
const smoothstep = (e0, e1, x) => {
  const k = clamp((x - e0) / (e1 - e0), 0, 1);
  return k * k * (3 - 2 * k);
};
const round = (v, d = 0) => { const f = Math.pow(10, d); return Math.round(v * f) / f; };

const OPEN_REAL_SEC = GAME.dayLengthSec * 0.625;   // 300 s za odprti del dneva pri ×1
const GUN_CAP = 130;                                 // m³ v enem kupu
const CLOSED_REAL_SEC = GAME.dayLengthSec - OPEN_REAL_SEC;
const ENERGY_PRICE = 0.19;                          // € / kWh
const LAPSE_RATE = 0.0065;                          // °C / m
const KIOSK_PER_HOUR = 400;                         // osnovna prodaja kart brez blagajne
const ROADSIDE_CARS = 40;                           // parkiranje ob cesti brez parkirišča
const SECTOR_ORDER = { valley: 0, mid: 1, summit: 2, glacier: 3 };
const MEDAL_RANK = { bronze: 1, silver: 2, gold: 3 };
const REF_SPEED = { green: 6.6, blue: 8.7, red: 10.4, black: 12, freeride: 9, slalom: 8.3, park: 6.6 }; // m/s za zlato medaljo
const WEATHER_SCORE = { sunny: 96, cloudy: 82, snowfall: 74, powder: 100, storm: 30, foehn: 70, windy: 58, fog: 48, spring: 92 };
const MIN_DEPTH = { green: 25, blue: 30, red: 30, black: 35, freeride: 60, park: 40, slalom: 40 };

/* markovska veriga vremena (osnovne verjetnosti naslednjega dne) */
const WEATHER_CHAIN = {
  sunny:    { sunny: 0.5, cloudy: 0.25, snowfall: 0.12, powder: 0.0, storm: 0.03, foehn: 0.1, windy: 0.12, fog: 0.06 },
  cloudy:   { sunny: 0.3, cloudy: 0.3, snowfall: 0.28, powder: 0.0, storm: 0.07, foehn: 0.05, windy: 0.12, fog: 0.12 },
  snowfall: { sunny: 0.1, cloudy: 0.2, snowfall: 0.3, powder: 0.3, storm: 0.1, foehn: 0.0, windy: 0.08, fog: 0.08 },
  powder:   { sunny: 0.6, cloudy: 0.2, snowfall: 0.15, powder: 0.0, storm: 0.0, foehn: 0.05, windy: 0.1 },
  storm:    { sunny: 0.15, cloudy: 0.25, snowfall: 0.3, powder: 0.3, storm: 0.0, foehn: 0.0, windy: 0.2 },
  foehn:    { sunny: 0.4, cloudy: 0.35, snowfall: 0.15, powder: 0.0, storm: 0.05, foehn: 0.05, windy: 0.1, fog: 0.05 },
  windy:    { sunny: 0.45, cloudy: 0.25, snowfall: 0.12, powder: 0.0, storm: 0.06, foehn: 0.02, windy: 0.1 },
  fog:      { sunny: 0.45, cloudy: 0.25, snowfall: 0.15, powder: 0.0, storm: 0.02, foehn: 0.03, fog: 0.1 },
  spring:   { sunny: 0.3, cloudy: 0.2, snowfall: 0.05, powder: 0.0, storm: 0.01, foehn: 0.05, spring: 0.4 }
};

function rngFrom(seed) {
  let a = seed >>> 0;
  return () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let x = Math.imul(a ^ (a >>> 15), 1 | a);
    x = (x + Math.imul(x ^ (x >>> 7), 61 | x)) ^ x;
    return ((x ^ (x >>> 14)) >>> 0) / 4294967296;
  };
}

function pickWeighted(weights, r) {
  let sum = 0;
  for (const k in weights) sum += weights[k];
  let acc = 0;
  for (const k in weights) {
    acc += weights[k] / sum;
    if (r <= acc) return k;
  }
  return Object.keys(weights)[0];
}

/** Oblika prihodov čez dan (normalizirano ~1 na dan) */
function arrivalShape(h) {
  return Math.exp(-Math.pow((h - 9.9) / 0.95, 2)) * 0.52 + Math.exp(-Math.pow((h - 12.2) / 1.2, 2)) * 0.12;
}
const ARRIVAL_NORM = (() => {
  let s = 0;
  for (let h = 0; h < 24; h += 0.01) s += arrivalShape(h) * 0.01;
  return s;
})();

/** Delež gostov, ki ob uri h odidejo (na uro) */
function departureRate(h) {
  if (h < 13.5) return 0.01;
  return 0.04 + smoothstep(13.5, 16.2, h) * 0.55;
}

function encodePts(pts) {
  const out = [];
  for (const p of pts) out.push(round(p.x, 1), round(p.z, 1));
  return out;
}
function decodePts(arr) {
  const out = [];
  for (let i = 0; i < arr.length; i += 2) out.push({ x: arr[i], z: arr[i + 1] });
  return out;
}

class Emitter {
  constructor() { this._h = {}; }
  on(ev, fn) { (this._h[ev] = this._h[ev] || []).push(fn); return () => this.off(ev, fn); }
  off(ev, fn) { if (this._h[ev]) this._h[ev] = this._h[ev].filter((f) => f !== fn); }
  emit(ev, data) { for (const fn of this._h[ev] || []) { try { fn(data); } catch (e) { console.error(`[sim] ${ev}`, e); } } }
}

/* =====================================================================
   2. ZAČETNO STANJE
   ===================================================================== */
function defaultStaff() {
  const s = {};
  for (const k of Object.keys(STAFF)) s[k] = STAFF[k].start;
  return s;
}

function newResortState(resort) {
  const c = resort.climate || {};
  const base = c.avgSnowCm || 80;
  return {
    id: resort.id,
    mapV: resort.map ? resort.map.version : 1,
    created: Date.now(),
    seq: 1,
    lifts: [],
    pistes: [],
    buildings: [],
    equipment: { groomer: 1, cannon: 0, kicker: 0 },
    sectors: { valley: true, mid: true },
    prices: { day: GAME.defaultDayPass, vip: GAME.defaultVipPrice },
    staff: defaultStaff(),
    ops: { snowmaking: true, night: false, grooming: true, music: true },
    campaigns: [],
    event: null,
    reputation: 50,
    satisfaction: 70,
    snow: { valley: base * 0.6, mid: base * 0.85, summit: base * 1.05, glacier: base * 1.3 },
    weather: { id: "sunny", intensity: 1, wind: 3, gust: 0 },
    today: null,
    history: [],
    seasonRevenue: 0,
    seasonProfit: 0,
    avgDailyProfit: 0,
    avgGuestsDay: 0,
    avgRidesPerGuest: 6,
    revenueShare: { hotel: 0 },
    records: { guestsDay: 0, vipFlightsDay: 0, bestMaxWait: null, completedDays: 0 },
    starterDone: false,
    jobs: [],
    crews: 1,
    builtCount: 0
  };
}

function emptyDay(day) {
  return {
    day,
    arrivals: 0,
    hotelGuests: 0,
    turnedAway: 0,
    rides: 0,
    vipFlights: 0,
    rev: { tickets: 0, food: 0, parking: 0, rentals: 0, vip: 0, hotel: 0, events: 0 },
    exp: { wages: 0, energy: 0, maintenance: 0, interest: 0 },
    maxWait: 0,
    satAcc: 0,
    satTime: 0,
    openTime: 0,
    peakGuests: 0,
    flags: {}
  };
}

/* =====================================================================
   3. SIMULACIJA
   ===================================================================== */
class Simulation extends Emitter {
  constructor() {
    super();
    this.state = null;
    this.d = null;
    this.paused = false;
    this.speedIndex = 0;
    this.rt = null;            // izračuni v teku (ne shranjuje se)
    this.fx = {};              // učinki raziskav
    this._acc = 0;
    this._autosaveTimer = 0;
    this._lastVipEmit = 0;
  }

  get timeScale() { return this.paused ? 0 : GAME.speeds[this.speedIndex] || 1; }
  get resortState() { return this.state ? this.state.resorts[this.state.currentResort] : null; }
  get resort() { return this.state ? RESORT_BY_ID[this.state.currentResort] : null; }

  /* ---------------------------------------------------------------
     NOVA IGRA / SHRANJEVANJE / NALAGANJE
     --------------------------------------------------------------- */
  newGame(resortId = GAME.startResort) {
    const r = RESORT_BY_ID[resortId] || RESORTS[0];
    this.state = {
      version: SIM_VERSION,
      createdAt: Date.now(),
      lastTimestamp: Date.now(),
      money: GAME.startMoney,
      xp: 0,
      level: GAME.startLevel,
      debt: 0,
      loans: [],
      day: 1,
      season: 1,
      hour: 9.2,
      currentResort: r.id,
      unlocked: { [r.id]: true },
      chapters: {},
      research: { done: {}, active: null },
      offline: { lastDoubleTs: 0 },
      resorts: { [r.id]: newResortState(r) },
      records: { skiRuns: {}, trickBest: {} },
      completedCampaigns: [],
      stats: { netPerSec: 0, totalGuests: 0, totalRides: 0, playSec: 0 }
    };
    this.fx = collectResearchEffects(this.state.research.done);
    this._rollWeather(true);
    this.resortState.today = emptyDay(this.state.day);
    return this.state;
  }

  serialize() {
    if (!this.state) return null;
    this.state.lastTimestamp = Date.now();
    return JSON.stringify(this.state);
  }

  save() {
    if (!this.state) return false;
    try {
      localStorage.setItem(GAME.saveKey, this.serialize());
      return true;
    } catch (e) {
      this.emit("toast", { key: "err.saveFailed", kind: "error" });
      return false;
    }
  }

  hasSave() {
    try { return !!localStorage.getItem(GAME.saveKey); } catch (e) { return false; }
  }

  /** Naloži shranjeno igro. Vrne offline rezultat (ali null). */
  load() {
    let raw = null;
    try { raw = localStorage.getItem(GAME.saveKey); } catch (e) { raw = null; }
    if (!raw) { this.newGame(); return null; }
    try {
      const s = JSON.parse(raw);
      if (!s || !s.resorts || !s.currentResort) throw new Error("bad save");
      this.state = this._migrate(s);
      this.fx = collectResearchEffects(this.state.research.done);
      if (!this.resortState.today) this.resortState.today = emptyDay(this.state.day);
      return this.computeOffline();
    } catch (e) {
      console.warn("[sim] shranjena igra ni veljavna:", e);
      this.emit("toast", { key: "err.loadFailed", kind: "error" });
      this.newGame();
      return null;
    }
  }

  loadFromString(json) {
    const s = JSON.parse(json);
    this.state = this._migrate(s);
    this.fx = collectResearchEffects(this.state.research.done);
    return this.computeOffline();
  }

  resetGame() {
    try { localStorage.removeItem(GAME.saveKey); } catch (e) { /* */ }
    this.newGame(); this.state.restart = 1;                                      // namerno na novo: sme zamenjati igro v oblaku
    this.d = null;
    this.rt = null;
  }

  _migrate(s) {
    s.version = s.version || 1;
    s.offline = s.offline || { lastDoubleTs: 0 };
    s.records = s.records || { skiRuns: {}, trickBest: {} };
    s.records.skiRuns = s.records.skiRuns || {};
    if (s.skiPhys !== 2) {      // nova fizika smučanja: stari časi se preračunajo, da so rekordi dosegljivi
      for (const b of Object.values(s.records.skiRuns)) for (const r of Object.values(b || {})) if (r && r.time) r.time = Math.round(r.time * 122) / 100;
      s.skiPhys = 2; try { localStorage.removeItem("skiresort1.splits"); } catch (e) { /* ni shrambe */ }
    }
    s.records.trickBest = s.records.trickBest || {};
    s.completedCampaigns = s.completedCampaigns || [];
    s.stats = Object.assign({ netPerSec: 0, totalGuests: 0, totalRides: 0, playSec: 0 }, s.stats || {});
    s.chapters = s.chapters || {};
    s.research = s.research || { done: {}, active: null };
    s.loans = s.loans || [];
    for (const id of Object.keys(s.resorts)) {
      const def = newResortState(RESORT_BY_ID[id] || RESORTS[0]);
      const old = s.resorts[id];
      if ((old.mapV || 1) !== def.mapV) {
        // nov resnični zemljevid: stare trase ne ustrezajo več terenu → vrni celotno vlaganje
        try { if (!localStorage.getItem(GAME.saveKey + ".backup-3.0")) localStorage.setItem(GAME.saveKey + ".backup-3.0", JSON.stringify(s)); } catch (e) { /* kvota */ }
        let refund = 0;
        for (const x of [...(old.lifts || []), ...(old.pistes || []), ...(old.buildings || [])]) refund += (x.cost || 0) + (x.litCost || 0);
        s.money = (s.money || 0) + refund;
        Object.assign(old, { mapV: def.mapV, lifts: [], pistes: [], buildings: [], starterDone: false });
        this.mapRefund = { refund };
      }
      s.resorts[id] = Object.assign(def, s.resorts[id]);
      s.resorts[id].staff = Object.assign(defaultStaff(), s.resorts[id].staff || {});
      s.resorts[id].ops = Object.assign({ snowmaking: true, night: false, grooming: true, music: true }, s.resorts[id].ops || {});
      s.resorts[id].records = Object.assign({ guestsDay: 0, vipFlightsDay: 0, bestMaxWait: null, completedDays: 0 }, s.resorts[id].records || {});
    }
    return s;
  }

  /** Samodejno shranjevanje (interval + ob skritju strani) */
  installAutosave(intervalSec = 30) {
    this._autosaveInterval = intervalSec;
    if (typeof document !== "undefined" && !this._autosaveInstalled) {
      document.addEventListener("visibilitychange", () => { if (document.hidden) this.save(); });
      window.addEventListener("beforeunload", () => this.save());
      window.addEventListener("pagehide", () => this.save());
      this._autosaveInstalled = true;
    }
  }

  /* ---------------------------------------------------------------
     OFFLINE ZASLUŽEK
     --------------------------------------------------------------- */
  /** Izračuna zaslužek od lastTimestamp do zdaj (ne doda denarja). */
  computeOffline(now = Date.now()) {
    const s = this.state;
    if (!s || !s.lastTimestamp) return null;
    const away = (now - s.lastTimestamp) / 1000;
    if (!(away >= GAME.offline.minAwaySec)) return null;
    const capSec = GAME.offline.maxHours * 3600;
    const used = Math.min(away, capSec);
    const fx = collectResearchEffects(s.research.done);
    const rs = s.resorts[s.currentResort];

    // učinkovitost: osnova + raziskave + wellness hoteli (gostje ostanejo več dni)
    let hotelBonus = 0;
    let hotelBeds = 0;
    for (const b of rs.buildings) {
      if (b.typeId !== "wellness") continue;
      const def = BUILDINGS.wellness;
      hotelBonus += def.offlineBonus || 0;
      hotelBeds += def.capacity * (def.levels[(b.level || 1) - 1] || def.levels[0]).capacityMult;
    }
    // topovi so med odsotnostjo delali eno noč
    if (used > 1800 && rs.ops && rs.ops.snowmaking) this._gunsAway = true;
    const eff = clamp(GAME.offline.efficiency + (fx.offlineEfficiency || 0) + Math.min(0.2, hotelBonus), 0.1, 0.95);

    // simulirani igralni dnevi v odsotnosti (pri ×1)
    const gameDays = used / GAME.dayLengthSec;
    const daily = Math.max(0, rs.avgDailyProfit || 0);
    const rate = Math.max(0, s.stats.netPerSec || 0);
    // zanesljivejša od obeh ocen (dnevni povprečni dobiček ima prednost)
    const mainIncome = daily > 0 ? daily * gameDays : rate * used;
    const resortIncome = mainIncome * eff;
    // hoteli: nočitve tečejo tudi brez igralca
    const hotelNight = hotelBeds * (BUILDINGS.wellness.occupancyBase + rs.reputation / 400) * BUILDINGS.wellness.nightlyRate;
    const hotelIncome = hotelNight * gameDays * eff * 0.5;
    // ostala smučišča (upravniki)
    let passive = 0;
    for (const id of Object.keys(s.resorts)) {
      if (id === s.currentResort) continue;
      passive += Math.max(0, s.resorts[id].avgDailyProfit || 0) * 0.35 * gameDays * eff;
    }
    const amount = Math.round(resortIncome + hotelIncome + passive);
    const guests = Math.round((rs.avgGuestsDay || 0) * gameDays * eff);
    const rides = Math.round(guests * (rs.avgRidesPerGuest || 6));
    const cooldownMs = GAME.offline.doubleCooldownHours * 3600 * 1000;
    const canDouble = now - (s.offline.lastDoubleTs || 0) >= cooldownMs;
    return {
      awaySec: away,
      usedSec: used,
      capped: away > capSec,
      efficiency: eff,
      amount,
      hotel: Math.round(hotelIncome),
      passive: Math.round(passive),
      guests,
      rides,
      canDouble,
      doubleInSec: canDouble ? 0 : Math.ceil((cooldownMs - (now - s.offline.lastDoubleTs)) / 1000)
    };
  }

  /** Prevzem offline zaslužka (mult = 1 ali 2) */
  collectOffline(result, mult = 1) {
    if (!result || result._collected) return 0;
    const s = this.state;
    let m = mult === 2 && result.canDouble ? 2 : 1;
    if (m === 2) s.offline.lastDoubleTs = Date.now();
    const total = result.amount * m;
    result._collected = true;
    this._addMoney(total, "offline");
    s.stats.totalGuests += result.guests;
    s.stats.totalRides += result.rides;
    s.lastTimestamp = Date.now();
    this.emit("offlineCollected", { amount: total, mult: m });
    this.save();
    return total;
  }

  /** Prikaže modal #offlineModal z animiranim zneskom */
  presentOffline(result) {
    if (!result || typeof document === "undefined") return false;
    const modal = document.getElementById("offlineModal");
    if (!modal) return false;
    const $ = (id) => document.getElementById(id);
    const h = Math.floor(result.awaySec / 3600);
    const m = Math.floor((result.awaySec % 3600) / 60);
    if ($("offlineTime")) $("offlineTime").textContent = h > 0 ? `${h} h ${m} min` : `${m} min`;
    if ($("offlineGuests")) $("offlineGuests").textContent = fmtNumber(result.guests);
    if ($("offlineRides")) $("offlineRides").textContent = fmtNumber(result.rides);
    const amountEl = $("offlineAmount");

    // dodatne vrstice (omejitev, hotel)
    const card = modal.querySelector(".modal-card");
    let note = modal.querySelector(".offline-note");
    if (!note && card) {
      note = document.createElement("p");
      note.className = "field-hint offline-note";
      const actions = card.querySelector(".modal-actions");
      card.insertBefore(note, actions);
    }
    if (note) {
      const parts = [];
      if (result.capped) parts.push(t("offline.capped", { hours: GAME.offline.maxHours }));
      if (result.hotel > 0) parts.push(t("offline.hotelIncome", { amount: fmtMoney(result.hotel) }));
      if (!result.canDouble) parts.push(t("offline.cooldown", { time: fmtDuration(result.doubleInSec) }));
      note.textContent = parts.join(" · ");
      note.style.display = parts.length ? "" : "none";
    }

    const b1 = $("btnCollect"), b2 = $("btnCollect2x");
    if (b2) {
      b2.disabled = !result.canDouble;
      b2.textContent = t("offline.collect2x");
    }
    // animacija števca
    let start = null;
    const dur = 1400;
    const animate = (ts) => {
      if (start === null) start = ts;
      const k = clamp((ts - start) / dur, 0, 1);
      const e = 1 - Math.pow(1 - k, 3);
      if (amountEl) amountEl.textContent = fmtMoney(result.amount * e);
      if (k < 1 && !modal.classList.contains("hidden")) requestAnimationFrame(animate);
    };
    modal.classList.remove("hidden");
    if (typeof requestAnimationFrame === "function") requestAnimationFrame(animate);
    else if (amountEl) amountEl.textContent = fmtMoney(result.amount);

    const close = (mult) => {
      const got = this.collectOffline(result, mult);
      if (amountEl) amountEl.textContent = fmtMoney(got);
      modal.classList.add("hidden");
      if (b1) b1.onclick = null;
      if (b2) b2.onclick = null;
      this.emit("toast", { key: "offline.title", kind: "gold", text: `${t("offline.title")} +${fmtMoney(got)}` });
    };
    if (b1) b1.onclick = () => close(1);
    if (b2) b2.onclick = () => close(2);
    return true;
  }

  /* ---------------------------------------------------------------
     TEREN IN ZAČETNA OPREMA
     --------------------------------------------------------------- */
  /** Poveži teren trenutnega smučišča (terrain.loadTerrain) */
  attachTerrain(d) {
    this.d = d;
    const s = this.state;
    if (!s.resorts[d.id]) s.resorts[d.id] = newResortState(d.resort);
    s.currentResort = d.id;
    const rs = this.resortState;
    if (!rs.today) rs.today = emptyDay(s.day);
    this.rt = { lifts: new Map(), pistes: new Map(), sectors: {}, plotsById: new Map(), last: {} };
    for (const p of d.plots) this.rt.plotsById.set(p.id, p);
    // ponovno poveži objekte s parcelami (id-ji parcel se lahko spremenijo)
    for (const b of rs.buildings) {
      let plot = this.rt.plotsById.get(b.plotId);
      if (!plot || Math.hypot(plot.x - b.x, plot.z - b.z) > 30) {
        plot = d.plots.reduce((best, p) => (Math.hypot(p.x - b.x, p.z - b.z) < (best ? Math.hypot(best.x - b.x, best.z - b.z) : Infinity) ? p : best), null);
        if (plot && Math.hypot(plot.x - b.x, plot.z - b.z) < 30) b.plotId = plot.id;
      }
      if (plot && Math.hypot(plot.x - b.x, plot.z - b.z) < 30) plot.occupied = b.id;
    }
    if (!rs.starterDone) this._buildStarter();
    // starejše shranjene igre: imena naprav in prog po zdajšnjem zemljevidu
    for (const [recs, bps] of [[rs.lifts, d.lifts], [rs.pistes, d.pistes]]) for (const r of recs || []) { const bp = r.blueprint && bps.find((q) => q.id === r.blueprint); if (bp && bp.name) r.name = bp.name; }
    { const book = this.state.records && this.state.records.skiRuns[rs.id]; if (book) for (const k of Object.keys(book)) { const p = rs.pistes.find((q) => q.id === book[k].pisteId); if (p && p.name !== k) { if (!book[p.name] || book[k].time < book[p.name].time) book[p.name] = book[k]; delete book[k]; } } }
    if (d.core && !rs.plaza) rs.plaza = { id: "plaza", name: "Na Plaži", level: 1, wip: null, up: null };
    this._rebuildRuntime();
    this.finishedAway = this.tickJobs(Date.now(), true);
    this.emit("travel", { resortId: d.id });
  }

  _buildStarter() {
    const d = this.d, rs = this.resortState;
    rs.starterDone = true;
    let sls = d.lifts.filter((l) => l.starter);
    if (!sls.length) sls = [...d.lifts].sort((x, y) => x.vertical - y.vertical).slice(0, 1);
    for (const sl of sls) this._addLiftRecord({ type: sl.type, a: sl.bottom, b: sl.top, name: sl.name, blueprint: sl.id, starter: true, cost: 0 });
    let sps = d.pistes.filter((p) => p.starter);
    if (!sps.length) sps = [...d.pistes].sort((x, y) => Math.hypot(x.points[0].x - sls[0].top.x, x.points[0].z - sls[0].top.z) - Math.hypot(y.points[0].x - sls[0].top.x, y.points[0].z - sls[0].top.z)).slice(0, 1);
    for (const sp of sps) this._addPisteRecord({ points: sp.points, diff: sp.diff, name: sp.name, blueprint: sp.id, starter: true, cost: 0 });
    const carFree = !!(d.resort.features && d.resort.features.carFree);
    if (!carFree) {
      const pk = d.plots.find((p) => p.kind === "parking" && !p.occupied);
      if (pk) this._addBuildingRecord({ typeId: "parking", plot: pk, cost: 0 });
    }
    const tk = d.plots.find((p) => p.zone === "valley" && p.kind !== "parking" && !p.occupied && p.allowed.includes("tickets"));
    if (tk) this._addBuildingRecord({ typeId: "tickets", plot: tk, cost: 0 });
  }

  /* ---------------------------------------------------------------
     ZAPISI V STANJU
     --------------------------------------------------------------- */
  _nextId(prefix) {
    const rs = this.resortState;
    return `${prefix}${rs.seq++}`;
  }

  _addLiftRecord({ type, a, b, name, blueprint, starter, cost }) {
    const rs = this.resortState;
    const rec = {
      id: this._nextId("l"),
      type,
      a: [round(a.x, 1), round(a.z, 1)],
      b: [round(b.x, 1), round(b.z, 1)],
      name: name || null,
      blueprint: blueprint || null,
      starter: !!starter,
      cost: cost || 0,
      builtDay: this.state.day,
      brokenUntil: -1,
      running: true
    };
    if (!rec.name) rec.name = this._autoLiftName(rec);
    rs.lifts.push(rec);
    return rec;
  }

  _addPisteRecord({ points, diff, name, blueprint, starter, cost, lit }) {
    const rs = this.resortState;
    const thin = points.filter((_, i) => i % 2 === 0 || i === points.length - 1);
    const rec = {
      id: this._nextId("p"),
      diff,
      pts: encodePts(thin),
      name: name || null,
      blueprint: blueprint || null,
      starter: !!starter,
      cost: cost || 0,
      quality: 1,
      made: 0,
      lit: !!lit,
      litCost: 0,
      builtDay: this.state.day
    };
    if (!rec.name) rec.name = `${t(DIFFICULTIES[diff] ? DIFFICULTIES[diff].nameKey : "diff.blue")} ${rs.pistes.length + 1}`;
    rs.pistes.push(rec);
    return rec;
  }

  _addBuildingRecord({ typeId, plot, variant, cost }) {
    const rs = this.resortState;
    const rec = {
      id: this._nextId("b"),
      typeId,
      variant: variant || null,
      level: 1,
      plotId: plot.id,
      x: round(plot.x, 1),
      z: round(plot.z, 1),
      zone: plot.zone,
      cost: cost || 0,
      builtDay: this.state.day
    };
    rs.buildings.push(rec);
    plot.occupied = rec.id;
    return rec;
  }

  _autoLiftName(rec) {
    const d = this.d;
    if (!d) return rec.type;
    let best = null, bd = Infinity;
    for (const pk of d.peaks) {
      const dd = Math.hypot(pk.x - rec.b[0], pk.z - rec.b[1]);
      if (dd < bd) { bd = dd; best = pk; }
    }
    const base = best ? best.name.replace(/\s*\(.*?\)\s*/g, " ").split(" / ")[0].trim() : d.resort.name;
    const n = this.resortState.lifts.filter((l) => l.name && l.name.startsWith(base)).length;
    return n ? `${base} ${["", "II", "III", "IV", "V", "VI", "VII", "VIII", "IX", "X"][n] || n + 1}` : base;
  }

  /* ---------------------------------------------------------------
     IZRAČUNI V TEKU (geometrija, sektorji, kdo napaja katero progo)
     --------------------------------------------------------------- */
  _rebuildRuntime() {
    const d = this.d, rs = this.resortState;
    if (!d) return;
    const prev = this.rt || {};
    const prevLifts = prev.lifts || new Map();
    const rt = { lifts: new Map(), pistes: new Map(), sectors: {}, plotsById: prev.plotsById || new Map(), last: prev.last || {} };
    const range = d.ski.top - d.ski.base;

    for (const L of rs.lifts) {
      const T = LIFT_TYPES[L.type];
      const plan = planLiftLine(d, { x: L.a[0], z: L.a[1] }, { x: L.b[0], z: L.b[1] }, L.type, { ignoreLimits: true });
      const old = prevLifts.get(L.id);
      rt.lifts.set(L.id, {
        rec: L,
        T,
        bottom: plan.bottom,
        top: plan.top,
        length: plan.length,
        slopeLength: plan.slopeLength,
        vertical: plan.vertical,
        rideMin: plan.rideTimeSec / 60,
        towers: plan.towers.length,
        bottomSector: sectorAt(d, plan.bottom.y).id,
        topSector: sectorAt(d, plan.top.y).id,
        capacity: T.capacityPerHour,
        queue: old ? old.queue : 0,
        wait: old ? old.wait : 0,
        demand: 0,
        throughput: 0,
        util: 0,
        assigned: 0,
        ridesToday: old ? old.ridesToday : 0,
        windStop: false,
        feeds: []
      });
    }
    for (const P of rs.pistes) {
      const pts = snapPath(d, decodePts(P.pts), 10);
      const st = pathStats(d, pts);
      const midY = pts.reduce((s, p) => s + p.y, 0) / Math.max(1, pts.length);
      rt.pistes.set(P.id, {
        rec: P,
        points: pts,
        length: st.length,
        vertical: st.vertical,
        maxGrade: st.maxGrade,
        width: ((this.d.map && P.blueprint && (this.d.pistes.find((q) => q.id === P.blueprint) || {}).width) || pisteWidth(P.diff)) * ((P.level || 1) >= 2 ? 1.22 : 1),
        level: P.level || 1,
        startY: pts[0] ? pts[0].y : midY,
        midY,
        sector: sectorAt(d, pts[0] ? pts[0].y : midY).id,
        midSector: sectorAt(d, midY).id,
        fedBy: new Set(),
        open: true,
        depth: 0,
        skiers: 0
      });
    }
    // napajanje: proga se začne blizu vrha žičnice ali na drugi napajani progi
    const fed = new Set();
    const queue = [];
    for (const [pid, p] of rt.pistes) {
      const s0 = p.points[0];
      if (!s0) continue;
      for (const [lid, l] of rt.lifts) {
        if (Math.hypot(s0.x - l.top.x, s0.z - l.top.z) < 170) {
          p.fedBy.add(lid);
          l.feeds.push(pid);
          if (!fed.has(pid)) { fed.add(pid); queue.push(pid); }
        }
      }
    }
    while (queue.length) {
      const pid = queue.shift();
      const src = rt.pistes.get(pid);
      for (const [qid, q] of rt.pistes) {
        if (fed.has(qid) || !q.points[0]) continue;
        const s0 = q.points[0];
        let near = false;
        for (let i = 0; i < src.points.length; i += 2) {
          if (Math.hypot(src.points[i].x - s0.x, src.points[i].z - s0.z) < 60) { near = true; break; }
        }
        if (near) {
          for (const lid of src.fedBy) { q.fedBy.add(lid); rt.lifts.get(lid).feeds.push(qid); }
          fed.add(qid);
          queue.push(qid);
        }
      }
    }
    // sektorji: srednja višina in ali ima ledenik
    for (const sct of SECTORS) {
      const mid = (sct.band[0] + sct.band[1]) / 2;
      rt.sectors[sct.id] = { y: d.ski.base + mid * range, temp: 0, wind: 0 };
    }
    // parkirišča in kapacitete objektov
    this.rt = rt;
    this._recomputeCapacities();
    if (this._gunsAway) { this._gunsAway = false; for (const p of rs.pistes) if (p.guns && p.guns.length && this.gunSlots(p.id)) { const F = this.gunForecast(p.id), v = F.m3 / p.guns.length; for (const g of p.guns) g.v = Math.max(g.v, v); } }
  }

  _levelDef(def, level) {
    return (def.levels && (def.levels[(level || 1) - 1] || def.levels[def.levels.length - 1])) || { capacityMult: 1, incomeMult: 1 };
  }

  _recomputeCapacities() {
    const rs = this.resortState, rt = this.rt;
    const cap = {
      parkingCars: ROADSIDE_CARS,
      ticketPerHour: KIOSK_PER_HOUR,
      foodSeats: 0, foodSpendW: 0,
      apresSeats: 0, apresSpendW: 0,
      rentalKits: 0, rentalSpendW: 0,
      viewpoint: 0, snowparks: 0,
      hotelBeds: 0, hotelRate: 0,
      heliPads: 0, heliCap: 0, heliMult: 1,
      buildingCount: {}
    };
    const fx = this.fx;
    for (const b of rs.buildings) {
      if (b.wip && !b.up) continue;
      cap.buildingCount[b.typeId] = (cap.buildingCount[b.typeId] || 0) + 1;
      if (b.typeId === "parking") { cap.parkingCars += INFRASTRUCTURE.parking.cars * (1 + ((b.level || 1) - 1) * 0.5); continue; }
      if (b.typeId === "tickets") { cap.ticketPerHour += INFRASTRUCTURE.tickets.throughputPerHour; continue; }
      const def = BUILDINGS[b.typeId];
      if (!def) continue;
      const lv = this._levelDef(def, b.level);
      const seats = def.capacity * lv.capacityMult;
      switch (b.typeId) {
        case "hut": cap.foodSeats += seats; cap.foodSpendW += seats * def.spendPerGuest * lv.incomeMult; break;
        case "apres": cap.apresSeats += seats; cap.apresSpendW += seats * def.spendPerGuest * lv.incomeMult; break;
        case "rental": cap.rentalKits += seats; cap.rentalSpendW += seats * def.spendPerGuest * lv.incomeMult; break;
        case "terrace":
          if (b.variant === "snowpark") cap.snowparks += 1;
          else { cap.viewpoint += seats; cap.foodSeats += seats * 0.3; cap.foodSpendW += seats * 0.3 * def.spendPerGuest * lv.incomeMult; }
          break;
        case "wellness": cap.hotelBeds += seats; cap.hotelRate += seats * def.nightlyRate * lv.incomeMult; break;
        case "heliport": cap.heliPads += 1; cap.heliCap += def.flightsPerHour * lv.capacityMult; cap.heliMult = Math.max(cap.heliMult, lv.incomeMult); break;
        default: break;
      }
    }
    cap.ticketPerHour *= fx.ticketThroughputMult || 1;
    rt.cap = cap;
  }

  /* ---------------------------------------------------------------
     POMOŽNE: raven, denar, XP
     --------------------------------------------------------------- */
  _addMoney(amount, reason) {
    this.state.money += amount;
    this.emit("money", { amount, reason, money: this.state.money });
  }

  _spend(amount, reason) {
    if (this.state.money < amount) return false;
    this._addMoney(-amount, reason);
    return true;
  }

  addXp(amount) {
    const s = this.state;
    s.xp += amount;
    let need = GAME.levelXp(s.level);
    while (s.xp >= need) {
      s.xp -= need;
      s.level++;
      need = GAME.levelXp(s.level);
      this.emit("levelup", { level: s.level });
      this.emit("toast", { key: "hud.levelUp", vars: { level: s.level }, kind: "gold" });
    }
  }

  _requireUnlocked(def) {
    const s = this.state;
    if (def.minLevel && s.level < def.minLevel) return { ok: false, reason: "level", vars: { level: def.minLevel } };
    if (def.requires && def.requires.research && !s.research.done[def.requires.research]) {
      return { ok: false, reason: "research", vars: { tech: t(RESEARCH[def.requires.research].nameKey) } };
    }
    return { ok: true };
  }

  _sectorUnlockedAt(y) {
    const sc = sectorAt(this.d, y);
    return !!this.resortState.sectors[sc.id];
  }

  /* =================================================================
     4. GRADNJA — vsaka traja v resničnem času in teče tudi, ko je igra zaprta
     ================================================================= */
  _addJob(kind, rec, to, sec) {
    const rs = this.resortState;
    rs.builtCount = (rs.builtCount || 0) + 1;
    const quick = [20, 40, 75][rs.builtCount - 1];               // prve tri gradnje: hiter uvod
    const j = { id: `j${rs.seq++}`, kind, ref: rec.id, name: rec.name || "", to, dur: Math.max(5, Math.round(quick || sec)), ordered: Date.now(), startedAt: 0, endsAt: 0 };
    rec.wip = j.id;
    rec.up = to || null;
    rs.jobs.push(j);
    this._schedule(Date.now());
    return j;
  }

  _schedule(at) {
    const rs = this.resortState;
    let free = (rs.crews || 1) + (this.extraCrew || 0) - rs.jobs.filter((j) => j.startedAt).length;
    for (const j of rs.jobs) if (free > 0 && !j.startedAt) { j.startedAt = Math.max(at, j.ordered); j.endsAt = j.startedAt + j.dur * 1000; free--; }
  }

  _dropJob(ref) {
    const rs = this.resortState;
    rs.jobs = rs.jobs.filter((j) => j.ref !== ref);
    this._schedule(Date.now());
  }

  _orderedToast(ref) {
    const j = this.resortState.jobs.find((q) => q.ref === ref);
    if (j) this.emit("toast", { kind: "info", key: j.startedAt ? "job.started" : "job.queued", vars: { name: j.name, time: fmtLong(j.dur) } });
  }

  /** Zaključi vse, čemur je potekel čas; naslednja gradnja se začne točno ob koncu prejšnje */
  tickJobs(now = Date.now(), away = false) {
    const rs = this.resortState, done = [];
    if (!rs || !rs.jobs || !rs.jobs.length) return done;
    for (let g = 0; g < 200; g++) {
      const j = rs.jobs.filter((q) => q.startedAt && q.endsAt <= now).sort((a, b) => a.endsAt - b.endsAt)[0];
      if (!j) break;
      const at = j.endsAt;
      rs.jobs = rs.jobs.filter((q) => q !== j);
      const rec = (j.kind === "lift" ? rs.lifts : j.kind === "piste" ? rs.pistes : j.kind === "plaza" ? [rs.plaza] : rs.buildings).find((r) => r.id === j.ref);
      if (rec) {
        if (j.kind === "lift" && j.to) rec.type = j.to;
        if (j.kind === "piste") { if (j.to) rec.level = j.to; if (j.to === 4) rec.lit = true; rec.quality = 1; }
        if ((j.kind === "building" || j.kind === "plaza") && j.to) rec.level = j.to;
        rec.wip = null; rec.up = null; rec.doneAt = at;
        done.push({ kind: j.kind, id: j.ref, name: j.name, to: j.to, rec });
      }
      this._schedule(at);
    }
    if (done.length) {
      this._rebuildRuntime();
      for (const d of done) { this.addXp(GAME.xpPerBuild); this.emit("build", { kind: d.kind, id: d.id, rec: d.rec, finished: true }); }
      if (!away) for (const d of done) this.emit("built", d);
      this.save();
    }
    return done;
  }

  jobsView(now = Date.now()) {
    const rs = this.resortState;
    return ((rs && rs.jobs) || []).map((j) => ({ ...j, active: !!j.startedAt, left: j.startedAt ? Math.max(0, (j.endsAt - now) / 1000) : j.dur, p: j.startedAt ? clamp((now - j.startedAt) / (j.endsAt - j.startedAt), 0, 1) : 0 }));
  }

  /** Na Plaži: štiri stopnje, prihodek raste z gosti in uro */
  quotePlaza() {
    const P = this.resortState.plaza;
    if (!P) return null;
    const to = P.level + 1, cost = [0, 0, 70000, 280000, 900000][to], lv = [0, 0, 1, 3, 6][to];
    if (P.wip) return { to, cost, ok: false, reason: "wip" };
    if (to > 4) return { to, ok: false, reason: "max" };
    const q = { to, cost, sec: buildSeconds.plaza(to), ok: true };
    if (this.state.level < lv) return { ...q, ok: false, reason: "level", vars: { level: lv } };
    if (this.state.money < cost) return { ...q, ok: false, reason: "money", vars: { missing: fmtMoney(cost - this.state.money) } };
    return q;
  }

  upgradePlaza() {
    const q = this.quotePlaza();
    if (!q || !q.ok) return q || { ok: false, reason: "missing" };
    const P = this.resortState.plaza;
    this._spend(q.cost, "build");
    this._addJob("plaza", P, q.to, q.sec);
    this.addXp(GAME.xpPerBuild);
    this.emit("build", { kind: "plaza", id: "plaza", rec: P, upgraded: true });
    this._orderedToast("plaza");
    return { ok: true, cost: q.cost };
  }

  /** Dobro smučanje skrajša vse tekoče gradnje (dnevna meja 90 min) */
  skiBoost(sec) {
    const rs = this.resortState, day = new Date().toDateString();
    if (!rs.boost || rs.boost.day !== day) rs.boost = { day, used: 0 };
    const act = rs.jobs.filter((j) => j.startedAt);
    const s = Math.min(sec, 5400 - rs.boost.used);
    if (!act.length || s <= 0) return 0;
    rs.boost.used += s;
    for (const j of act) { const cut = Math.min(s * 1000, Math.max(0, j.endsAt - Date.now())); j.endsAt -= cut; j.startedAt -= cut; }
    return s;
  }

  crewCost() { const c = this.resortState.crews || 1; return c >= 4 ? null : { cost: [0, 180000, 900000, 3000000][c], level: [0, 2, 5, 8][c] }; }

  hireCrew() {
    const q = this.crewCost();
    if (!q) return { ok: false, reason: "max" };
    if (this.state.level < q.level) return { ok: false, reason: "level", vars: { level: q.level } };
    if (!this._spend(q.cost, "build")) return { ok: false, reason: "money", vars: { missing: fmtMoney(q.cost - this.state.money) } };
    this.resortState.crews++;
    this._schedule(Date.now());
    return { ok: true };
  }

  /** Cena in preverjanje žičnice */
  quoteLift(typeId, a, b, opts = {}) {
    const T = LIFT_TYPES[typeId];
    if (!T || !this.d) return { ok: false, reason: "type" };
    const plan = planLiftLine(this.d, a, b, typeId, { ignoreLimits: !!opts.imported });
    const cost = Math.round(T.baseCost + T.costPerMeter * plan.slopeLength + T.towerCost * plan.towers.length);
    const res = { ok: plan.valid, reason: plan.reason, cost, plan };
    if (!res.ok) return res;
    const u = this._requireUnlocked(T);
    if (!u.ok) return { ...res, ok: false, reason: u.reason, vars: u.vars };
    if (!this._sectorUnlockedAt(plan.bottom.y) || !this._sectorUnlockedAt(plan.top.y)) return { ...res, ok: false, reason: "sectorLocked" };
    if (this.state.money < cost) return { ...res, ok: false, reason: "money", vars: { missing: fmtMoney(cost - this.state.money) } };
    return res;
  }

  buildLift(typeId, a, b, opts = {}) {
    const q = this.quoteLift(typeId, a, b, opts);
    if (!q.ok) return q;
    this._spend(q.cost, "build");
    const rec = this._addLiftRecord({ type: typeId, a: q.plan.bottom, b: q.plan.top, name: opts.name, blueprint: opts.blueprint, cost: q.cost });
    this._addJob("lift", rec, null, buildSeconds.lift(typeId, q.plan.slopeLength));
    this._rebuildRuntime();
    this.addXp(GAME.xpPerBuild);
    this.emit("build", { kind: "lift", id: rec.id, rec });
    this._orderedToast(rec.id);
    return { ok: true, id: rec.id, rec, cost: q.cost };
  }

  /** Gradnja po načrtu iz terena (OSM / proceduralno) */
  buildLiftFromBlueprint(blueprintId) {
    const bp = this.d && this.d.lifts.find((l) => l.id === blueprintId);
    if (!bp) return { ok: false, reason: "blueprint" };
    if (this.resortState.lifts.some((l) => l.blueprint === blueprintId)) return { ok: false, reason: "exists" };
    return this.buildLift(bp.type, bp.bottom, bp.top, { blueprint: blueprintId, name: bp.name, imported: bp.imported });
  }

  /** Naslednja naprava: najprej tista, ki tam stoji v resnici */
  _nextLift(L) {
    const bp = L.blueprint && this.d && this.d.lifts.find((q) => q.id === L.blueprint), R = ["tbar", "chair1", "chair2", "chair4d", "chair6h", "chair8h"];
    const real = bp && { chair6: "chair6h", chair6h: "chair6h", chair4: "chair4d", chair2: "chair2" }[bp.real];
    return real && R.indexOf(real) > R.indexOf(L.type) && R.includes(L.type) ? real : LIFT_TYPES[L.type].upgradeTo;
  }

  /** Ogled: celoten Krvavec, kakršen je danes */
  buildToday() {
    const rs = this.resortState, d = this.d;
    this.state.level = Math.max(this.state.level, 12); this.state.money = 25000000;
    for (const k of ["valley", "mid", "summit"]) rs.sectors[k] = true;
    rs.crews = 40;
    const m = this.state.money; this.state.money = 1e9;
    for (const l of d.lifts) this.buildLiftFromBlueprint(l.id);
    for (const p of d.pistes) this.buildPisteFromBlueprint(p.id);
    for (const j of rs.jobs) { j.startedAt = 1; j.endsAt = 1; }
    this.tickJobs(Date.now(), true);
    for (const L of rs.lifts) { const bp = d.lifts.find((q) => q.id === L.blueprint), r = bp && { chair6: "chair6h", chair6h: "chair6h", chair4: "chair4d", chair2: "chair2", gondola: "gondola6" }[bp.real]; if (r) L.type = r; }
    if (rs.plaza) rs.plaza.level = 4;
    rs.crews = 2; this.state.money = m; rs.demo = true;
    this._rebuildRuntime();
  }

  quoteLiftUp(id) {
    const L = this.resortState.lifts.find((l) => l.id === id), next = L && this._nextLift(L);
    if (!next) return null;
    const T = LIFT_TYPES[next], plan = planLiftLine(this.d, { x: L.a[0], z: L.a[1] }, { x: L.b[0], z: L.b[1] }, next, { ignoreLimits: true });
    const full = T.baseCost + T.costPerMeter * plan.slopeLength + T.towerCost * plan.towers.length;
    return { to: next, cost: Math.round(Math.max(full * 0.35, full - L.cost * 0.6)), sec: buildSeconds.lift(next, plan.slopeLength) };
  }

  upgradeLift(id) {
    const rs = this.resortState;
    const L = rs.lifts.find((l) => l.id === id);
    if (!L) return { ok: false, reason: "missing" };
    if (L.wip) return { ok: false, reason: "wip" };
    const next = this._nextLift(L);
    if (!next) return { ok: false, reason: "max" };
    const T = LIFT_TYPES[next];
    const u = this._requireUnlocked(T);
    if (!u.ok) return { ok: false, reason: u.reason, vars: u.vars };
    const plan = planLiftLine(this.d, { x: L.a[0], z: L.a[1] }, { x: L.b[0], z: L.b[1] }, next, { ignoreLimits: true });
    const newCost = T.baseCost + T.costPerMeter * plan.slopeLength + T.towerCost * plan.towers.length;
    const cost = Math.round(Math.max(newCost * 0.35, newCost - L.cost * 0.6));
    if (!this._spend(cost, "build")) return { ok: false, reason: "money", vars: { missing: fmtMoney(cost - this.state.money) } };
    L.cost += cost;
    this._addJob("lift", L, next, buildSeconds.lift(next, plan.slopeLength));
    this._orderedToast(L.id);
    this._rebuildRuntime();
    this.addXp(GAME.xpPerBuild);
    this.emit("build", { kind: "lift", id, rec: L, upgraded: true });
    return { ok: true, cost };
  }

  demolishLift(id) {
    const rs = this.resortState;
    const i = rs.lifts.findIndex((l) => l.id === id);
    if (i < 0) return { ok: false };
    const L = rs.lifts[i];
    const refund = Math.round((L.cost || 0) * GAME.sellRefund);
    this._dropJob(id);
    rs.lifts.splice(i, 1);
    this._addMoney(refund, "refund");
    this._rebuildRuntime();
    this.emit("remove", { kind: "lift", id });
    return { ok: true, refund };
  }

  /** Cena in preverjanje proge (točke {x,z} od vrha navzdol) */
  quotePiste(points, diff, opts = {}) {
    if (!this.d || points.length < 2) return { ok: false, reason: "short" };
    let pts = snapPath(this.d, points, 10);
    if (pts[0].y < pts[pts.length - 1].y) pts = pts.reverse();
    const st = pathStats(this.d, pts);
    const auto = classifyDifficulty(st.maxGrade, st.avgGrade);
    const special = diff === "park" || diff === "slalom" || diff === "freeride";
    const finalDiff = special ? diff : diff || auto;
    const D = DIFFICULTIES[finalDiff];
    const cost = Math.round(D.costFlat ? D.costFlat + (st.length / 100) * 1500 : (st.length / 100) * D.costPer100m);
    const res = { ok: true, cost, diff: finalDiff, autoDiff: auto, stats: st, points: pts };
    if (st.length < 150) return { ...res, ok: false, reason: "short" };
    if (st.vertical < 15) return { ...res, ok: false, reason: "flat" };
    if (!special && diff && diff !== auto) res.gradeWarn = { grade: Math.round(st.maxGrade * 100), diff: t(DIFFICULTIES[auto].nameKey) };
    if (!this._sectorUnlockedAt(pts[0].y)) return { ...res, ok: false, reason: "sectorLocked" };
    // dostop: začetek blizu vrha žičnice ali na obstoječi progi
    if (!opts.skipAccess) {
      const s0 = pts[0];
      let access = false;
      for (const l of this.rt.lifts.values()) if (Math.hypot(l.top.x - s0.x, l.top.z - s0.z) < 170) access = true;
      if (!access) {
        for (const p of this.rt.pistes.values()) {
          for (let i = 0; i < p.points.length && !access; i += 2) if (Math.hypot(p.points[i].x - s0.x, p.points[i].z - s0.z) < 60) access = true;
        }
      }
      if (!access) return { ...res, ok: false, reason: "noLiftAccess" };
    }
    if (this.state.money < cost) return { ...res, ok: false, reason: "money", vars: { missing: fmtMoney(cost - this.state.money) } };
    return res;
  }

  buildPiste(points, diff, opts = {}) {
    const q = this.quotePiste(points, diff, opts);
    if (!q.ok) return q;
    this._spend(q.cost, "build");
    const rec = this._addPisteRecord({ points: q.points, diff: q.diff, name: opts.name, blueprint: opts.blueprint, cost: q.cost });
    this._addJob("piste", rec, null, buildSeconds.piste(1, q.stats.length));
    this._rebuildRuntime();
    this.addXp(GAME.xpPerBuild * 0.6);
    this.emit("build", { kind: "piste", id: rec.id, rec });
    this._orderedToast(rec.id);
    return { ok: true, id: rec.id, rec, cost: q.cost, gradeWarn: q.gradeWarn };
  }

  buildPisteFromBlueprint(blueprintId) {
    const bp = this.d && this.d.pistes.find((p) => p.id === blueprintId);
    if (!bp) return { ok: false, reason: "blueprint" };
    if (this.resortState.pistes.some((p) => p.blueprint === blueprintId)) return { ok: false, reason: "exists" };
    return this.buildPiste(bp.points, bp.diff, { blueprint: blueprintId, name: bp.name });
  }

  /** Nadgradnja proge: 2 širša in zavarovana, 3 zasneževanje, 4 reflektorji */
  quotePisteUp(id) {
    const P = this.resortState.pistes.find((p) => p.id === id), rt = this.rt.pistes.get(id);
    if (!P || !rt) return { ok: false, reason: "missing" };
    const lv = P.level || 1;
    if (lv >= 4 || P.diff === "freeride") return { ok: false, reason: "max", level: lv };
    const to = lv + 1, km = rt.length / 1000, cost = Math.round(([0, 0, 90000, 210000, 150000][to] * (0.35 + km)) / 1000) * 1000;
    const minLevel = [0, 0, 1, 2, 4][to], res = { ok: true, to, cost, sec: buildSeconds.piste(to, rt.length), minLevel, level: lv };
    if (P.wip) return { ...res, ok: false, reason: "wip" };
    if (this.state.level < minLevel) return { ...res, ok: false, reason: "level", vars: { level: minLevel } };
    if (this.state.money < cost) return { ...res, ok: false, reason: "money", vars: { missing: fmtMoney(cost - this.state.money) } };
    return res;
  }

  upgradePiste(id) {
    const q = this.quotePisteUp(id);
    if (!q.ok) return q;
    const P = this.resortState.pistes.find((p) => p.id === id);
    this._spend(q.cost, "build");
    P.cost = (P.cost || 0) + q.cost;
    this._addJob("piste", P, q.to, q.sec);
    this._rebuildRuntime();
    this.addXp(GAME.xpPerBuild * 0.6);
    this.emit("build", { kind: "piste", id, rec: P });
    this._orderedToast(id);
    return { ok: true, cost: q.cost };
  }

  demolishPiste(id) {
    const rs = this.resortState;
    const i = rs.pistes.findIndex((p) => p.id === id);
    if (i < 0) return { ok: false };
    const P = rs.pistes[i];
    const refund = Math.round(((P.cost || 0) + (P.litCost || 0)) * GAME.sellRefund);
    this._dropJob(id);
    rs.pistes.splice(i, 1);
    this._addMoney(refund, "refund");
    this._rebuildRuntime();
    this.emit("remove", { kind: "piste", id });
    return { ok: true, refund };
  }

  buildingDef(typeId) {
    return BUILDINGS[typeId] || INFRASTRUCTURE[typeId] || null;
  }

  quoteBuilding(typeId, plotId, variant) {
    const def = this.buildingDef(typeId);
    if (!def || !this.d) return { ok: false, reason: "type" };
    const plot = this.rt.plotsById.get(plotId);
    if (!plot) return { ok: false, reason: "plot" };
    const cost = def.cost;
    const res = { ok: true, cost, plot };
    if (plot.occupied) return { ...res, ok: false, reason: "occupied" };
    if (!plot.allowed.includes(typeId)) {
      const where = (def.placement || []).map((p) => t(`bld.placement.${p}`)).join(", ");
      return { ...res, ok: false, reason: "badPlacement", vars: { where } };
    }
    if (variant && def.variants && def.variants[variant] && !def.variants[variant].placement.includes(plot.zone)) {
      const where = def.variants[variant].placement.map((p) => t(`bld.placement.${p}`)).join(", ");
      return { ...res, ok: false, reason: "badPlacement", vars: { where } };
    }
    if (typeId === "parking" && this.d.resort.features && this.d.resort.features.carFree) return { ...res, ok: false, reason: "carFree" };
    const u = this._requireUnlocked(def);
    if (!u.ok) return { ...res, ok: false, reason: u.reason, vars: u.vars };
    if (!this.resortState.sectors[plot.sector]) return { ...res, ok: false, reason: "sectorLocked" };
    if (this.state.money < cost) return { ...res, ok: false, reason: "money", vars: { missing: fmtMoney(cost - this.state.money) } };
    return res;
  }

  buildBuilding(typeId, plotId, variant) {
    const def = this.buildingDef(typeId);
    if (def && def.variants && !variant) variant = Object.keys(def.variants)[0];
    const q = this.quoteBuilding(typeId, plotId, variant);
    if (!q.ok) return q;
    this._spend(q.cost, "build");
    const rec = this._addBuildingRecord({ typeId, plot: q.plot, variant, cost: q.cost });
    const name = variant && def.variants ? t(def.variants[variant].nameKey) : t(def.nameKey);
    rec.name = name;
    this._addJob("building", rec, null, buildSeconds.building(typeId, 1));
    this._recomputeCapacities();
    this.addXp(GAME.xpPerBuild);
    this.emit("build", { kind: "building", id: rec.id, rec });
    this._orderedToast(rec.id);
    if (typeId === "heliport" && this.resortState.buildings.filter((b) => b.typeId === "heliport").length === 1) {
      this.emit("toast", { key: "bld.heliport.pair", kind: "info" });
    }
    return { ok: true, id: rec.id, rec, cost: q.cost };
  }

  upgradeBuilding(id) {
    const rs = this.resortState;
    const b = rs.buildings.find((x) => x.id === id);
    if (!b) return { ok: false, reason: "missing" };
    if (b.wip) return { ok: false, reason: "wip" };
    const def = this.buildingDef(b.typeId);
    const levels = def.levels || [{ cost: 0 }, { cost: def.cost * 0.7 }, { cost: def.cost * 1.6 }];
    if ((b.level || 1) >= levels.length) return { ok: false, reason: "max" };
    const cost = Math.round(levels[b.level].cost);
    if (!this._spend(cost, "build")) return { ok: false, reason: "money", vars: { missing: fmtMoney(cost - this.state.money) } };
    if (!b.name) b.name = t(def.nameKey);
    this._addJob("building", b, (b.level || 1) + 1, buildSeconds.building(b.typeId, (b.level || 1) + 1));
    this._orderedToast(id);
    b.cost += cost;
    this._recomputeCapacities();
    this.addXp(GAME.xpPerBuild);
    this.emit("build", { kind: "building", id, rec: b, upgraded: true });
    return { ok: true, cost, level: b.level };
  }

  demolishBuilding(id) {
    const rs = this.resortState;
    const i = rs.buildings.findIndex((b) => b.id === id);
    if (i < 0) return { ok: false };
    const b = rs.buildings[i];
    const refund = Math.round((b.cost || 0) * GAME.sellRefund);
    this._dropJob(id);
    rs.buildings.splice(i, 1);
    const plot = this.rt.plotsById.get(b.plotId);
    if (plot) plot.occupied = null;
    this._addMoney(refund, "refund");
    this._recomputeCapacities();
    this.emit("remove", { kind: "building", id });
    return { ok: true, refund };
  }

  /** Oprema: 'groomer' | 'cannon' | 'kicker' | 'lights' (opts.pisteId) */
  buyEquipment(id, opts = {}) {
    const E = EQUIPMENT[id];
    const rs = this.resortState;
    if (!E) return { ok: false, reason: "type" };
    if (id === "lights") {
      const P = rs.pistes.find((p) => p.id === opts.pisteId);
      const rp = P && this.rt.pistes.get(P.id);
      if (!P || !rp) return { ok: false, reason: "piste" };
      if (P.lit) return { ok: false, reason: "exists" };
      const cost = Math.round(E.cost * Math.max(1, Math.ceil(rp.length / E.coverageM)));
      if (!this._spend(cost, "build")) return { ok: false, reason: "money", vars: { missing: fmtMoney(cost - this.state.money) } };
      P.lit = true;
      P.litCost = cost;
      this.emit("build", { kind: "lights", id: P.id, rec: P });
      return { ok: true, cost };
    }
    const count = Math.max(1, opts.count || 1);
    const cost = E.cost * count;
    if (!this._spend(cost, "build")) return { ok: false, reason: "money", vars: { missing: fmtMoney(cost - this.state.money) } };
    rs.equipment[id] = (rs.equipment[id] || 0) + count;
    this.emit("build", { kind: "equipment", id, count: rs.equipment[id] });
    return { ok: true, cost, count: rs.equipment[id] };
  }

  sellEquipment(id, count = 1) {
    const rs = this.resortState;
    const E = EQUIPMENT[id];
    if (!E || !rs.equipment[id]) return { ok: false };
    const n = Math.min(count, rs.equipment[id]);
    rs.equipment[id] -= n;
    const refund = Math.round(E.cost * n * GAME.sellRefund);
    this._addMoney(refund, "refund");
    this.emit("remove", { kind: "equipment", id, count: rs.equipment[id] });
    return { ok: true, refund };
  }

  unlockSector(id) {
    const rs = this.resortState;
    const sct = SECTORS.find((s) => s.id === id);
    if (!sct) return { ok: false, reason: "type" };
    if (rs.sectors[id]) return { ok: false, reason: "exists" };
    if (sct.requiresGlacier && !(this.resort.features && this.resort.features.glacier)) return { ok: false, reason: "noGlacier" };
    if (this.state.level < sct.minLevel) return { ok: false, reason: "level", vars: { level: sct.minLevel } };
    const order = SECTOR_ORDER[id];
    const prev = SECTORS.find((s) => SECTOR_ORDER[s.id] === order - 1);
    if (prev && !rs.sectors[prev.id]) return { ok: false, reason: "previousSector" };
    if (!this._spend(sct.unlockCost, "sector")) return { ok: false, reason: "money", vars: { missing: fmtMoney(sct.unlockCost - this.state.money) } };
    rs.sectors[id] = true;
    this.addXp(GAME.xpPerBuild * 3);
    this.emit("toast", { key: "sector.unlocked", vars: { name: t(sct.nameKey) }, kind: "gold" });
    this.emit("build", { kind: "sector", id });
    return { ok: true };
  }

  /* ---------------------------------------------------------------
     UPRAVLJANJE
     --------------------------------------------------------------- */
  setPrice(kind, value) {
    const rs = this.resortState;
    if (kind === "day") rs.prices.day = clamp(Math.round(value), GAME.minDayPass, GAME.maxDayPass);
    if (kind === "vip") rs.prices.vip = clamp(Math.round(value), 150, 1200);
    return rs.prices;
  }

  setStaff(role, n) {
    if (!STAFF[role]) return null;
    this.resortState.staff[role] = clamp(Math.round(n), 0, 99);
    return this.resortState.staff[role];
  }

  setOp(name, on) {
    const rs = this.resortState;
    if (!(name in rs.ops)) return null;
    if (name === "night" && on && !rs.pistes.some((p) => p.lit)) {
      this.emit("toast", { key: "equip.lights.desc", kind: "warn" });
    }
    rs.ops[name] = !!on;
    return rs.ops[name];
  }

  setSpeed(index) {
    this.speedIndex = clamp(index | 0, 0, GAME.speeds.length - 1);
    return this.timeScale;
  }

  cycleSpeed() {
    this.speedIndex = (this.speedIndex + 1) % GAME.speeds.length;
    return GAME.speeds[this.speedIndex];
  }

  togglePause(force) {
    this.paused = force === undefined ? !this.paused : !!force;
    return this.paused;
  }

  /* ---------------------------------------------------------------
     MARKETING IN DOGODKI
     --------------------------------------------------------------- */
  startCampaign(id) {
    const M = MARKETING[id];
    const rs = this.resortState;
    if (!M) return { ok: false, reason: "type" };
    if (M.minLevel && this.state.level < M.minLevel) return { ok: false, reason: "level", vars: { level: M.minLevel } };
    if (id === "worldcup") return this.scheduleWorldCup();
    if (rs.campaigns.some((c) => c.id === id)) return { ok: false, reason: "active" };
    if (!this._spend(M.cost, "marketing")) return { ok: false, reason: "money", vars: { missing: fmtMoney(M.cost - this.state.money) } };
    rs.campaigns.push({ id, daysLeft: M.days, boost: M.boost });
    this.emit("toast", { key: "mkt.active", vars: { name: t(M.nameKey), days: M.days }, kind: "info" });
    return { ok: true };
  }

  /** Svetovni pokal: priprava 2 dni, tekma 2 dni na najboljši črni progi */
  scheduleWorldCup() {
    const M = MARKETING.worldcup;
    const rs = this.resortState;
    if (rs.event) return { ok: false, reason: "active" };
    if (!this.fx.unlockCampaign || !this.fx.unlockCampaign.includes("worldcup")) {
      return { ok: false, reason: "research", vars: { tech: t(RESEARCH.marketing_3.nameKey) } };
    }
    const blacks = [...this.rt.pistes.values()].filter((p) => p.rec.diff === "black" && p.fedBy.size > 0);
    if (!blacks.length) return { ok: false, reason: "needBlack", key: "mkt.needBlack" };
    if (!this._spend(M.cost, "marketing")) return { ok: false, reason: "money", vars: { missing: fmtMoney(M.cost - this.state.money) } };
    const best = blacks.sort((a, b) => b.vertical - a.vertical)[0];
    rs.event = { type: "worldcup", pisteId: best.rec.id, startDay: this.state.day + 2, days: M.days, status: "scheduled", postponed: 0, revenue: 0 };
    this.emit("event", { ...rs.event, phase: "scheduled" });
    this.emit("toast", { key: "mkt.worldcup", kind: "gold", text: `${t("mkt.worldcup")}: ${best.rec.name} · ${t("hud.day")} ${rs.event.startDay}` });
    return { ok: true, event: rs.event };
  }

  _eventDayStart() {
    const rs = this.resortState;
    const ev = rs.event;
    if (!ev) return;
    const day = this.state.day;
    if (ev.status === "scheduled" && day >= ev.startDay) {
      const rp = this.rt.pistes.get(ev.pisteId);
      const okSnow = rp && rp.depth >= 50 && rp.rec.quality >= 0.75;
      const okWeather = rs.weather.id !== "storm";
      if (okSnow && okWeather) {
        ev.status = "running";
        ev.dayIndex = 0;
        this.emit("event", { ...ev, phase: "start" });
        this.emit("toast", { key: "mkt.worldcup", kind: "gold", text: `🏁 ${t("mkt.worldcup")} — ${rp.rec.name}` });
      } else if (ev.postponed < 2) {
        ev.postponed++;
        ev.startDay = day + 1;
        this.emit("event", { ...ev, phase: "postponed", reason: okWeather ? "snow" : "weather" });
        this.emit("toast", { key: "mkt.worldcup", kind: "warn", text: `${t("mkt.worldcup")}: ${okWeather ? t("toast.snowLow", { slope: rp ? rp.rec.name : "" }) : t("vip.weather")}` });
      } else {
        this._addMoney(Math.round(MARKETING.worldcup.cost * 0.5), "refund");
        this.emit("event", { ...ev, phase: "cancelled" });
        rs.event = null;
      }
    } else if (ev.status === "running") {
      ev.dayIndex++;
      if (ev.dayIndex >= ev.days) {
        rs.reputation = clamp(rs.reputation + 8, 0, 100);
        if (!this.state.completedCampaigns.includes("worldcup")) this.state.completedCampaigns.push("worldcup");
        this.addXp(1500);
        this.emit("event", { ...ev, phase: "finished" });
        this.emit("toast", { key: "mkt.worldcup", kind: "gold", text: `🏆 ${t("mkt.worldcup")} +${fmtMoney(ev.revenue)}` });
        rs.event = null;
      }
    }
  }

  /* ---------------------------------------------------------------
     RAZISKAVE
     --------------------------------------------------------------- */
  researchStatus(id) {
    const s = this.state, R = RESEARCH[id];
    if (!R) return "missing";
    if (s.research.done[id]) return "done";
    if (s.research.active && s.research.active.id === id) return "active";
    if (R.minLevel && s.level < R.minLevel) return "locked";
    if (R.requires.some((r) => !s.research.done[r])) return "locked";
    return "available";
  }

  startResearch(id) {
    const s = this.state, R = RESEARCH[id];
    if (!R) return { ok: false, reason: "type" };
    if (s.research.active) return { ok: false, reason: "busy", key: "research.busy" };
    const st = this.researchStatus(id);
    if (st === "done") return { ok: false, reason: "done" };
    if (st === "locked") {
      const req = R.requires.filter((r) => !s.research.done[r]).map((r) => t(RESEARCH[r].nameKey)).join(", ");
      return { ok: false, reason: R.minLevel && s.level < R.minLevel ? "level" : "requires", vars: { level: R.minLevel, req } };
    }
    if (!this._spend(R.cost, "research")) return { ok: false, reason: "money", vars: { missing: fmtMoney(R.cost - s.money) } };
    s.research.active = { id, elapsed: 0 };
    this.emit("research", { id, phase: "start" });
    return { ok: true };
  }

  cancelResearch() {
    const s = this.state;
    if (!s.research.active) return { ok: false };
    const R = RESEARCH[s.research.active.id];
    const refund = Math.round(R.cost * 0.5 * (1 - s.research.active.elapsed / R.durationSec));
    s.research.active = null;
    this._addMoney(refund, "refund");
    return { ok: true, refund };
  }

  _updateResearch(realScaledSec) {
    const s = this.state;
    const a = s.research.active;
    if (!a) return;
    const R = RESEARCH[a.id];
    a.elapsed += realScaledSec;
    if (a.elapsed >= R.durationSec) {
      s.research.done[a.id] = true;
      s.research.active = null;
      this.fx = collectResearchEffects(s.research.done);
      if (this.rt) this._recomputeCapacities();
      this.addXp(400 + R.tier * 300);
      this.emit("research", { id: a.id, phase: "done" });
      this.emit("toast", { key: "research.done", vars: { name: t(R.nameKey) }, kind: "gold" });
    }
  }

  /* ---------------------------------------------------------------
     POSOJILA
     --------------------------------------------------------------- */
  takeLoan(amount) {
    const rate = GAME.loanRates[amount];
    if (rate === undefined) return { ok: false, reason: "type" };
    const s = this.state;
    const maxDebt = 1000000 + s.level * 750000;
    if (s.debt + amount > maxDebt) return { ok: false, reason: "creditLimit" };
    s.loans.push({ amount, rate, day: s.day, season: s.season });
    s.debt += amount;
    this._addMoney(amount, "loan");
    this.emit("toast", { key: "fin.loanTaken", vars: { amount: fmtMoney(amount) }, kind: "info" });
    return { ok: true };
  }

  /** Odplačilo (brez zneska = vse, kar se da) */
  repayLoan(amount) {
    const s = this.state;
    if (s.debt <= 0) return { ok: false, reason: "noDebt" };
    const pay = Math.min(s.debt, amount === undefined ? s.money : amount, Math.max(0, s.money));
    if (pay <= 0) return { ok: false, reason: "money" };
    s.debt -= pay;
    this._addMoney(-pay, "repay");
    // zmanjšaj posojila po vrsti (najdražja najprej)
    let left = pay;
    s.loans.sort((a, b) => b.rate - a.rate);
    for (const l of s.loans) {
      const k = Math.min(l.amount, left);
      l.amount -= k;
      left -= k;
      if (left <= 0) break;
    }
    s.loans = s.loans.filter((l) => l.amount > 0.5);
    if (s.debt < 1) { s.debt = 0; s.loans = []; this.emit("toast", { key: "fin.repaid", kind: "success" }); }
    return { ok: true, paid: pay };
  }

  _dailyInterest() {
    const s = this.state;
    let sum = 0;
    for (const l of s.loans) sum += (l.amount * l.rate) / GAME.seasonDays * 4; // ~letna obrestna mera, sezona = 1/4 leta igranja
    return sum;
  }

  /* ---------------------------------------------------------------
     SMUČIŠČA IN ZGODBA
     --------------------------------------------------------------- */
  resortStatus(id) {
    const s = this.state, r = RESORT_BY_ID[id];
    if (!r) return { status: "missing" };
    if (s.currentResort === id) return { status: "current" };
    if (s.unlocked[id]) return { status: "unlocked" };
    const prev = RESORTS.find((x) => x.chapter.no === r.chapter.no - 1);
    const prevDone = !prev || (s.chapters[prev.id] && s.chapters[prev.id].done);
    const reasons = [];
    if (s.level < r.unlock.level) reasons.push({ key: "map.requiresLevel", vars: { level: r.unlock.level } });
    if (!prevDone) reasons.push({ key: "story.chapter", vars: { no: prev.chapter.no } });
    if (s.money < r.unlock.cost) reasons.push({ key: "build.notEnoughMoney", vars: { missing: fmtMoney(r.unlock.cost - s.money) } });
    return { status: reasons.length ? "locked" : "available", reasons, cost: r.unlock.cost };
  }

  unlockResort(id) {
    const st = this.resortStatus(id);
    if (st.status !== "available") return { ok: false, reason: st.status, reasons: st.reasons };
    const r = RESORT_BY_ID[id];
    if (!this._spend(r.unlock.cost, "resort")) return { ok: false, reason: "money" };
    this.state.unlocked[id] = true;
    this.addXp(2000);
    this.emit("resortUnlocked", { id });
    this.emit("toast", { key: "map.unlock", kind: "gold", text: `${r.name} ✓` });
    return { ok: true };
  }

  /** Pripravi selitev; main nato naloži teren in pokliče attachTerrain(d) */
  travelTo(id) {
    const s = this.state;
    if (!s.unlocked[id]) return { ok: false, reason: "locked" };
    if (id === s.currentResort) return { ok: false, reason: "current" };
    if (!s.resorts[id]) s.resorts[id] = newResortState(RESORT_BY_ID[id]);
    s.currentResort = id;
    if (!s.resorts[id].today) s.resorts[id].today = emptyDay(s.day);
    this.d = null;
    this.rt = null;
    this.save();
    return { ok: true, resortId: id };
  }

  /** Napredek ciljev poglavja trenutnega smučišča */
  getGoals(resortId) {
    const id = resortId || this.state.currentResort;
    const r = RESORT_BY_ID[id];
    const rs = this.state.resorts[id];
    if (!r || !rs) return [];
    const isCurrent = id === this.state.currentResort && this.rt;
    return r.chapter.goals.map((g) => {
      const cur = isCurrent ? this._goalValue(g) : 0;
      const better = g.type === "queueMax" ? cur !== null && cur <= g.target : cur >= g.target;
      return { ...g, current: cur, done: !!better, text: goalText(g) };
    });
  }

  _goalValue(g) {
    const s = this.state, rs = this.resortState, rt = this.rt;
    const pistes = [...rt.pistes.values()];
    const lifts = [...rt.lifts.values()];
    switch (g.type) {
      case "lifts": return rs.lifts.filter((l) => !l.wip || l.up).length;
      case "lift": return rs.lifts.filter((l) => l.type === g.id && !l.wip).length;
      case "slopes": return rs.pistes.filter((p) => !p.wip || p.up).length;
      case "slopeType": return rs.pistes.filter((p) => p.diff === g.id).length;
      case "slopeLengthKm": return round(pistes.reduce((a, p) => a + p.length, 0) / 1000, 1);
      case "slopeQuality": {
        const L = pistes.reduce((a, p) => a + p.length, 0) || 1;
        return Math.round((pistes.reduce((a, p) => a + p.rec.quality * p.length, 0) / L) * 100);
      }
      case "guestsDay": return Math.max(rs.records.guestsDay, Math.round(rs.today ? rs.today.arrivals : 0));
      case "building": return rs.buildings.filter((b) => b.typeId === g.id && (!b.wip || b.up) && (!g.variant || b.variant === g.variant) && (!g.level || b.level >= g.level)).length;
      case "equipment":
        if (g.id === "lights") return rs.pistes.filter((p) => p.lit).length;
        return rs.equipment[g.id] || 0;
      case "queueMax": return rs.records.bestMaxWait === null ? null : Math.round(rs.records.bestMaxWait);
      case "satisfaction": return Math.round(rs.satisfaction);
      case "rating": return this.stars();
      case "skiRun": {
        const rec = (s.records.skiRuns[rs.id] || {})[g.piste];
        return rec && MEDAL_RANK[rec.medal] >= MEDAL_RANK[g.medal] ? 1 : 0;
      }
      case "sector": return rs.sectors[g.id] ? 1 : 0;
      case "nightSkiing": return rs.ops.night && rs.pistes.some((p) => p.lit) ? 1 : 0;
      case "research": return s.research.done[g.id] ? 1 : 0;
      case "capacityPerHour": return lifts.reduce((a, l) => a + l.capacity, 0);
      case "campaign": return s.completedCampaigns.includes(g.id) ? 1 : 0;
      case "trickScore": return s.records.trickBest[rs.id] || 0;
      case "liftsToSummit": return lifts.filter((l) => SECTOR_ORDER[l.topSector] >= 2).length;
      case "vipFlightsDay": return Math.max(rs.records.vipFlightsDay, rs.today ? rs.today.vipFlights : 0);
      case "resortValue": return Math.round(this.resortValue());
      default: return 0;
    }
  }

  _checkChapter() {
    const s = this.state, id = s.currentResort;
    const ch = s.chapters[id] || (s.chapters[id] = { done: false });
    if (ch.done) return;
    const goals = this.getGoals(id);
    if (goals.length && goals.every((g) => g.done)) {
      const r = RESORT_BY_ID[id];
      ch.done = true;
      ch.doneDay = s.day;
      this._addMoney(r.chapter.reward.money, "chapter");
      this.addXp(r.chapter.reward.xp);
      this.emit("chapter", { resortId: id, no: r.chapter.no, reward: r.chapter.reward, outro: Lx(r.chapter.outro) });
      this.emit("toast", { key: "story.complete", kind: "gold" });
    }
  }

  /* ---------------------------------------------------------------
     DOGODKA: koncert na Plaži (14.30–20.30) in Pokal na Poligonu (10.00–14.00)
     --------------------------------------------------------------- */
  _fest() { const rs = this.resortState; return rs.fest || (rs.fest = { gig: null, cup: null, gigNext: 0, cupNext: 0 }); }

  quoteFest(kind) {
    const F = this._fest(), rs = this.resortState, s = this.state, cost = kind === "gig" ? 14000 : 18000, start = kind === "gig" ? 14.5 : 10, q = { ok: false, kind, cost, cur: F[kind], day: s.hour < start - 0.4 && s.hour >= 6 ? s.day : s.day + (s.hour < 6 ? 0 : 1) };
    if (s.hour < 6) q.day = s.day + 1;                                           // dan se zamenja ob šestih
    if (F[kind]) q.reason = "active";
    else if (kind === "gig" && !(rs.plaza && rs.plaza.level > 2)) q.reason = "stage";
    else if (kind === "cup" && !this._cupPiste()) q.reason = "piste";
    else if (s.day < F[kind + "Next"]) { q.reason = "rest"; q.days = F[kind + "Next"] - s.day; }
    else q.ok = true;
    return q;
  }
  _cupPiste() { return this.resortState.pistes.find((p) => p.name === "Poligon FIS" && !p.wip) || null; }

  bookFest(kind) {
    const q = this.quoteFest(kind), F = this._fest(), s = this.state;
    if (!q.ok) return q;
    if (!this._spend(q.cost, "marketing")) return { ok: false, reason: "money", vars: { missing: fmtMoney(q.cost - s.money) } };
    const e = { day: q.day, live: false };
    if (kind === "cup") {
      const rng = rngFrom((s.day * 733 + s.season * 97 + 5) >>> 0), pool = ["Tine Brzina", "Žan Karver", "Miha Smuk", "Luka Ledenko", "Nejc Strmina", "Jaka Zavojnik", "Rok Pršič", "Gašper Vetrič", "Matic Robnik", "Anže Vosek", "Blaž Pospešek", "Urban Kant", "Lukas Schnell", "Marco Veloce", "Pierre Glisse", "Ola Snø"];
      for (let i = pool.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [pool[i], pool[j]] = [pool[j], pool[i]]; }
      e.id = this._cupPiste().id; e.seed = 1 + Math.floor(rng() * 1e6); e.ref = 0; e.you = 0;
      e.field = pool.slice(0, 12).map((n, i) => ({ n, k: Math.round((0.93 + i * 0.026 + rng() * 0.03) * 1000) / 1000 }));
      for (let i = e.field.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [e.field[i], e.field[j]] = [e.field[j], e.field[i]]; }
    }
    F[kind] = e;
    this.emit("fest", { kind, phase: "booked", e });
    return { ok: true, e, today: q.day === s.day };
  }

  /** Igralčev čas na tekmi: vrne { rank, of } ali null */
  cupRun(pisteId, time) {
    const c = this.resortState.fest && this.resortState.fest.cup;
    if (!c || !c.live || c.id !== pisteId) return null;
    if (!c.you || time < c.you) c.you = time;
    return this._cupRank(c, c.you);
  }
  _cupRef(c) { if (!c.ref) { const p = this.rt && this.rt.pistes.get(c.id); c.ref = p ? (p.length - 48) / 9.4 : 27; } return c.ref; }
  _cupRank(c, time) { const ref = this._cupRef(c); return { rank: 1 + c.field.filter((f) => f.k * ref < time).length, of: c.field.length + 1 }; }

  _festTick() {
    const F = this.resortState.fest; if (!F) return;
    const s = this.state, rs = this.resortState, h = s.hour;
    for (const kind of ["gig", "cup"]) {
      const e = F[kind]; if (!e) continue;
      const [a, b] = kind === "gig" ? [14.5, 20.5] : [10, 14];
      if (kind === "cup" && !rs.pistes.some((p) => p.id === e.id)) { F.cup = null; this._addMoney(9000, "refund"); continue; }
      if (s.day === e.day && h >= a && h < b) { if (!e.live) { e.live = true; if (kind === "cup") this._cupRef(e); this.emit("fest", { kind, phase: "live", e }); } continue; }
      if (s.day > e.day || (s.day === e.day && h >= b) || (e.live && h < 6)) {
        const storm = rs.weather.id === "storm" ? 0.45 : 1; let out;
        if (kind === "gig") { const crowd = Math.round((260 + rs.reputation * 7 + (rs.plaza ? rs.plaza.level : 3) * 70) * storm), money = crowd * 24; rs.reputation = clamp(rs.reputation + 1.5, 0, 100); rs.satisfaction = clamp(rs.satisfaction + 4, 0, 100); this._addMoney(money, "revenue"); out = { crowd, money }; }
        else {
          const ref = this._cupRef(e), base = Math.round(24000 * storm), r = e.you ? this._cupRank(e, e.you) : null, prize = r ? [40000, 22000, 12000][r.rank - 1] || 3000 : 0, win = [...e.field].sort((x, y) => x.k - y.k)[0];
          rs.reputation = clamp(rs.reputation + 2, 0, 100); this._addMoney(base + prize, "revenue"); out = { money: base, prize, rank: r && r.rank, of: r && r.of, winner: r && r.rank === 1 ? null : win.n, time: (r && r.rank === 1 ? e.you : win.k * ref) };
        }
        F[kind] = null; F[kind + "Next"] = s.day + (kind === "gig" ? 2 : 3); this.addXp(kind === "gig" ? 160 : 220);
        this.emit("fest", { kind, phase: "done", out });
      }
    }
  }
  _festWorld(world) {
    const F = this.resortState.fest; if (!world.setFest || !world.d) return;
    const c = F && F.cup && F.cup.live ? F.cup : null; world.setFest({ gig: !!(F && F.gig && F.gig.live), cup: c });
    if (c && c.you && world._cup && world._cup.you !== c.you) { world._cup.you = c.you; world._cupBoard(); }
  }

  /** Rezultat 3D smučanja: vrne { medal, record } */
  recordSkiRun(pisteId, timeSec, trickScore = 0, gold = 0) {
    const s = this.state, rs = this.resortState;
    const rp = this.rt && this.rt.pistes.get(pisteId);
    if (!rp) return null;
    const ref = gold || rp.length / (REF_SPEED[rp.rec.diff] || 12);
    let medal = null;
    if (timeSec <= ref * SKI.medalTimesFactor.gold) medal = "gold";
    else if (timeSec <= ref * SKI.medalTimesFactor.silver) medal = "silver";
    else if (timeSec <= ref * SKI.medalTimesFactor.bronze) medal = "bronze";
    const book = (s.records.skiRuns[rs.id] = s.records.skiRuns[rs.id] || {});
    const key = rp.rec.name;
    const prev = book[key];
    let record = false;
    if (!prev || timeSec < prev.time) {
      book[key] = { time: round(timeSec, 2), medal: prev && MEDAL_RANK[prev.medal] > MEDAL_RANK[medal] ? prev.medal : medal, pisteId };
      record = true;
    } else if (medal && (!prev.medal || MEDAL_RANK[medal] > MEDAL_RANK[prev.medal])) {
      prev.medal = medal;
    }
    if (trickScore > (s.records.trickBest[rs.id] || 0)) s.records.trickBest[rs.id] = Math.round(trickScore);
    this.addXp(Math.round(30 + trickScore / 100 + (medal ? MEDAL_RANK[medal] * 60 : 0)));
    this._checkChapter();
    return { medal, record, refTime: ref, best: book[key] };
  }

  /* =================================================================
     5. VREME, TEMPERATURA, SNEG
     ================================================================= */
  /** Dan pršiča: 20 cm svežega snega in pršič do konca dneva */
  powderDay() {
    const rs = this.resortState; rs.pow = this.state.day;
    for (const k of Object.keys(rs.snow || {})) if (typeof rs.snow[k] === "number") rs.snow[k] += 20;
    rs.weather = { id: "powder", intensity: 0.8, wind: WEATHER.powder.wind, gust: 0 }; this.emit("weather", { ...rs.weather });
  }

  /** Živo vreme s Krvavca: { id, intensity, wind, temp, at } ali null */
  setLiveWeather(w) {
    this.live = w; const rs = this.resortState;
    if (!w || !rs || rs.pow === this.state.day) return;
    const ch = rs.weather.id !== w.id;
    rs.weather = { id: w.id, intensity: w.intensity, wind: w.wind, gust: 0 };
    if (ch) this.emit("weather", { ...rs.weather });
  }

  _liveOk() { return this.live && this.resortState && this.resortState.pow !== this.state.day && this.resortState && this.resortState.id === "krvavec"; }

  _rollWeather(initial) {
    if (this._liveOk()) { this.setLiveWeather(this.live); return; }
    const rs = this.resortState, r = this.resort;
    const s = this.state;
    const rng = rngFrom((s.day * 7919 + s.season * 104729 + r.id.length * 31) >>> 0);
    const prev = initial ? "sunny" : rs.weather.id;
    const w = { ...WEATHER_CHAIN[prev] };
    const rel = (r.climate && r.climate.snowReliability) || 0.7;
    const sun = (r.climate && r.climate.sunshine) || 0.6;
    w.snowfall *= 0.6 + rel * 0.8;
    w.powder *= 0.6 + rel * 0.8;
    w.sunny *= 0.6 + sun * 0.8;
    // pozna sezona: več fena in sonca
    const late = s.day / GAME.seasonDays;
    if (late > 0.75) { w.foehn *= 1.8; w.sunny *= 1.2; w.snowfall *= 0.6; w.spring = (w.spring || 0) + 0.7; }
    const id = initial ? "sunny" : pickWeighted(w, rng());
    rs.wxPrev = prev; rs.weather = { id, intensity: 0.6 + rng() * 0.4, wind: WEATHER[id].wind, gust: 0 };
    this.emit("weather", { ...rs.weather });
  }

  /** Temperatura (°C) na višini y ob uri h */
  tempAt(y, h = this.state.hour) {
    const r = this.resort, rs = this.resortState;
    if (this._liveOk()) return this.live.temp - LAPSE_RATE * (y - 1600);
    const W = WEATHER[rs.weather.id];
    const base = (r.climate && r.climate.avgTempC) || -3;
    const seasonT = this.state.day / GAME.seasonDays;
    const season = -2.2 * Math.sin(Math.PI * clamp(seasonT * 1.4, 0, 1)) + smoothstep(0.7, 1, seasonT) * 5;
    const diurnal = Math.cos(((h - 14.5) / 24) * Math.PI * 2) * 3.5;      // najtopleje ob 14.30, najhladneje pred zoro
    return base + season + diurnal + W.tempShift * rs.weather.intensity - LAPSE_RATE * (y - r.elevation.base);
  }

  _updateSnow(dh, open) {
    const rs = this.resortState, rt = this.rt, fx = this.fx;
    const W = WEATHER[rs.weather.id];
    const r = this.resort;
    const range = r.elevation.top - r.elevation.base;
    let snowmakingKwh = 0;
    for (const sct of SECTORS) {
      const sy = rt.sectors[sct.id].y;
      const temp = this.tempAt(sy);
      rt.sectors[sct.id].temp = temp;
      let depth = rs.snow[sct.id] || 0;
      const alt = 0.6 + ((sy - r.elevation.base) / Math.max(1, range)) * 0.8;
      // naravno sneženje ali dež
      if (W.snowCm > 0) {
        if (temp < 1) depth += (W.snowCm * rs.weather.intensity * alt / 24) * dh;
        else depth -= (W.snowCm * 0.08 / 24) * dh * temp;
      }
      // taljenje
      if (temp > 0) {
        const sunF = rs.weather.id === "sunny" || rs.weather.id === "spring" || rs.weather.id === "foehn" ? 1.35 : 1;
        depth -= (temp * 0.9 * sunF * (fx.snowMeltMult || 1) / 24) * dh;
      }
      if (W.snowCm < 0) depth += (W.snowCm / 24) * dh; // fen
      // posedanje
      depth -= (0.25 / 24) * dh;
      rs.snow[sct.id] = clamp(depth, 0, 400);
    }
    // umetno zasneževanje (ponoči, ko je dovolj mrzlo)
    const cannons = rs.equipment.cannon || 0;
    const maxTemp = EQUIPMENT.cannon.maxTempC + (fx.cannonMaxTempC || 0);
    const totalLen = [...rt.pistes.values()].reduce((a, p) => a + p.length, 0);
    if (cannons > 0 && rs.ops.snowmaking && !open && totalLen > 0) {
      const coverage = clamp((cannons * EQUIPMENT.cannon.coverageM) / totalLen, 0, 1);
      const nightHours = 24 - (GAME.closeHour - GAME.openHour);
      let running = 0;
      for (const p of rt.pistes.values()) {
        const temp = rt.sectors[p.midSector] ? rt.sectors[p.midSector].temp : 0;
        if (temp > maxTemp) continue;
        const made = (EQUIPMENT.cannon.snowCmPerNight * (fx.cannonOutputMult || 1) * coverage / nightHours) * dh;
        p.rec.made = clamp(p.rec.made + made * (temp < maxTemp - 4 ? 1.25 : 1), 0, 250);
        running += p.length / Math.max(1, totalLen);
      }
      snowmakingKwh = cannons * running * EQUIPMENT.cannon.energyPerHour * (fx.cannonEnergyMult || 1) * dh;
    }
    // umetni sneg se počasi tali v toplem
    for (const p of rt.pistes.values()) {
      const temp = rt.sectors[p.midSector] ? rt.sectors[p.midSector].temp : 0;
      if (temp > 0) p.rec.made = Math.max(0, p.rec.made - (temp * 0.45 * (fx.snowMeltMult || 1) / 24) * dh);
      p.depth = (rs.snow[p.midSector] || 0) + p.rec.made;
      const need = MIN_DEPTH[p.rec.diff] || 30;
      const natural = rs.snow[p.midSector] || 0;
      p.open = !p.rec.wip && (p.rec.diff === "freeride" ? natural >= need : p.depth >= need || (p.rec.level || 1) >= 3);
    }
    return snowmakingKwh + this._runGuns(dh, open);
  }

  /* =================================================================
     6. GLAVNA ZANKA
     ================================================================= */
  /** dt = realni čas (s). Napreduje igralni čas glede na hitrost. */
  update(dt) {
    if (!this.state || !this.d || !this.rt) return;
    this._jobT = (this._jobT || 0) + dt;
    if (this._jobT > 0.25) { this._jobT = 0; this.tickJobs(); }
    const ts = this.timeScale;
    if (ts <= 0) return;
    this._incTick(Math.min(dt, 0.25));
    const sdt = Math.min(dt, 0.25) * ts;
    this.state.stats.playSec += dt;
    this._updateResearch(sdt);
    this._acc += sdt;
    // simulacijski korak ~4× na sekundo
    while (this._acc >= 0.25) {
      this._acc -= 0.25;
      this._step(0.25);
    }
    this._autosaveTimer += dt;
    if (this._autosaveInterval && this._autosaveTimer >= this._autosaveInterval) {
      this._autosaveTimer = 0;
      this.save();
    }
  }

  isOpenAt(h) {
    const rs = this.resortState;
    if (h >= GAME.openHour && h < GAME.closeHour) return true;
    if (rs.ops.night && rs.pistes.some((p) => p.lit) && h >= GAME.closeHour && h < GAME.nightCloseHour) return true;
    return false;
  }

  _hourRate(h) {
    const open = this.isOpenAt(h);
    if (open) return (GAME.closeHour - GAME.openHour) / OPEN_REAL_SEC;
    return (24 - (GAME.closeHour - GAME.openHour)) / CLOSED_REAL_SEC;
  }

  /** Napreduje za realScaledSec "simuliranih" sekund */
  _step(realScaledSec) {
    let remaining = realScaledSec;
    let guard = 0;
    while (remaining > 1e-6 && guard++ < 20) {
      const h = this.state.hour;
      const rate = this._hourRate(h);
      let dh = Math.min(remaining * rate, 0.05);
      // ne preskoči ključnih ur
      const marks = [6, GAME.openHour, GAME.closeHour, GAME.nightCloseHour, 22, 24];
      for (const m of marks) if (h < m && h + dh > m) dh = m - h + 1e-6;
      this._advanceHour(dh);
      remaining -= dh / rate;
    }
  }

  _advanceHour(dh) {
    const s = this.state;
    const prev = s.hour;
    let h = prev + dh;
    if (h >= 24) h -= 24;
    s.hour = h;
    const crossed = (m) => (prev < m && (h >= m || h < prev)) || (h < prev && m === 24);
    if (crossed(6)) this._newDay();
    if (crossed(GAME.openHour)) this._onOpen();
    if (crossed(GAME.closeHour)) this._onClose();
    if (crossed(22)) this._onNight();
    this._festTick();
    this._simulate(dh);
  }

  /* ---------------------------------------------------------------
     DNEVNI DOGODKI
     --------------------------------------------------------------- */
  _newDay() {
    const s = this.state, rs = this.resortState;
    // zaključek prejšnjega dne
    this._finalizeDay();
    s.day++;
    if (s.day > GAME.seasonDays) this._newSeason();
    rs.today = emptyDay(s.day);
    { const v = this.pileTotal(); if (v > 30) this.emit("guns", { v }); }
    // utrjevanje (ponočni plan)
    this._applyGrooming();
    this._rollWeather(false);
    // okvare
    const rng = rngFrom((s.day * 131 + s.season * 977) >>> 0);
    const opCov = this._staffCoverage().operators;
    for (const L of rs.lifts) {
      L.brokenUntil = -1;
      const p = 0.012 + 0.05 * (1 - opCov);
      if (rng() < p) {
        L.brokenUntil = GAME.openHour + 0.5 + rng() * 3;
        const T = LIFT_TYPES[L.type];
        rs.today.exp.maintenance += T.upkeepPerDay * 2;
        this._addMoney(-T.upkeepPerDay * 2, "repair");
        this.emit("toast", { key: "lift.status.broken", kind: "warn", text: `${t("lift.status.broken")}: ${L.name}` });
      }
    }
    // kampanje
    for (const c of rs.campaigns) c.daysLeft--;
    rs.campaigns = rs.campaigns.filter((c) => {
      if (c.daysLeft <= 0 && !this.state.completedCampaigns.includes(c.id)) this.state.completedCampaigns.push(c.id);
      return c.daysLeft > 0;
    });
    this._eventDayStart();
    // pasivni prihodek drugih smučišč
    let passive = 0;
    for (const id of Object.keys(s.resorts)) {
      if (id === s.currentResort) continue;
      passive += Math.max(0, s.resorts[id].avgDailyProfit || 0) * 0.35;
    }
    if (passive > 0) this._addMoney(Math.round(passive), "passive");
    // obresti
    const interest = this._dailyInterest();
    if (interest > 0) {
      rs.today.exp.interest += interest;
      this._addMoney(-interest, "interest");
    }
    if (s.money < 0) this.emit("toast", { key: "fin.bankrupt", kind: "error" });
    this.emit("day", { day: s.day, season: s.season, weather: rs.weather.id });
  }

  _finalizeDay() {
    const s = this.state, rs = this.resortState;
    const d = rs.today;
    if (!d) return;
    const rev = Object.values(d.rev).reduce((a, b) => a + b, 0);
    const exp = Object.values(d.exp).reduce((a, b) => a + b, 0);
    const net = rev - exp;
    rs.history.push({ day: d.day, rev: Math.round(rev), exp: Math.round(exp), guests: Math.round(d.arrivals), sat: d.satTime > 0 ? Math.round(d.satAcc / d.satTime) : Math.round(rs.satisfaction) });
    if (rs.history.length > 14) rs.history.shift();
    rs.seasonRevenue += rev;
    rs.seasonProfit += net;
    rs.avgDailyProfit = rs.records.completedDays ? lerp(rs.avgDailyProfit, net, 0.3) : net;
    rs.avgGuestsDay = rs.records.completedDays ? lerp(rs.avgGuestsDay, d.arrivals, 0.3) : d.arrivals;
    if (d.arrivals > 0) rs.avgRidesPerGuest = lerp(rs.avgRidesPerGuest, d.rides / d.arrivals, 0.3);
    rs.revenueShare.hotel = rev > 0 ? d.rev.hotel / rev : 0;
    rs.records.completedDays++;
    s.stats.netPerSec = lerp(s.stats.netPerSec || 0, net / GAME.dayLengthSec, s.stats.netPerSec ? 0.35 : 1);
    // ugled
    if (d.satTime > 0) {
      const avg = d.satAcc / d.satTime;
      rs.reputation = clamp(lerp(rs.reputation, avg, 0.22), 0, 100);
    }
    // rekordi
    if (d.arrivals > rs.records.guestsDay) {
      if (rs.records.guestsDay > 0 && d.arrivals > 100) this.emit("toast", { key: "toast.record", vars: { n: fmtNumber(Math.round(d.arrivals)) }, kind: "gold" });
      rs.records.guestsDay = Math.round(d.arrivals);
    }
    if (d.vipFlights > rs.records.vipFlightsDay) rs.records.vipFlightsDay = d.vipFlights;
    if (d.arrivals >= 200 && d.openTime > 3) {
      if (rs.records.bestMaxWait === null || d.maxWait < rs.records.bestMaxWait) rs.records.bestMaxWait = d.maxWait;
    }
    this._checkChapter();
  }

  _newSeason() {
    const s = this.state;
    const summary = {};
    for (const id of Object.keys(s.resorts)) {
      const rs = s.resorts[id];
      summary[id] = { revenue: Math.round(rs.seasonRevenue), profit: Math.round(rs.seasonProfit) };
      rs.seasonRevenue = 0;
      rs.seasonProfit = 0;
      const r = RESORT_BY_ID[id];
      const base = (r.climate && r.climate.avgSnowCm) || 80;
      rs.snow = { valley: base * 0.5, mid: base * 0.75, summit: base * 0.95, glacier: base * 1.3 };
      for (const p of rs.pistes) p.made = 0;
    }
    const cur = summary[s.currentResort];
    this.emit("season", { season: s.season, summary });
    this.emit("toast", { key: "toast.seasonEnd", vars: { amount: fmtMoney(cur ? cur.profit : 0) }, kind: "gold" });
    s.season++;
    s.day = 1;
  }

  _onOpen() {
    const rs = this.resortState;
    rs.today.flags.parkingWarned = false; if (this.sunDay()) this.emit("weekend", { k: this.sunDay() });
  }

  _onClose() {
    // zaključek dnevnega obratovanja (gostje odidejo; après-ski ostane); kar je ostalo od kupov, razrine osebje z manjšim izkoristkom
    if (this.resortState.ops.grooming) { let cm = 0, n = 0; for (const p of this.resortState.pistes) { if (p.id === this.catBusy) continue; const r = this.spreadPiles(p.id, -1, 1e9, 0.6); if (r.v > 15) { cm += r.cm; n++; } } if (n) this.emit("guns", { staff: true, cm: cm / n }); }
  }

  _onNight() {
    const rs = this.resortState, rt = this.rt;
    // hotel: nočitve
    const beds = rt.cap.hotelBeds;
    if (beds > 0) {
      const occ = clamp(BUILDINGS.wellness.occupancyBase + (rs.reputation - 50) / 160 + (this.fx.vipShareMult ? 0.05 : 0), 0.2, 0.98);
      const income = rt.cap.hotelRate * occ;
      rs.today.rev.hotel += income;
      rs.today.hotelGuests = beds * occ;
      this._addMoney(income, "hotel");
    }
    // plan nočnega teptanja
    this._planGrooming();
  }

  /* ---------------------------------------------------------------
     TEPTANJE
     --------------------------------------------------------------- */
  _planGrooming() {
    const rs = this.resortState, rt = this.rt, fx = this.fx;
    rt.groomPlan = [];
    if (!rs.ops.grooming) return;
    const cov = this._staffCoverage().groomers;
    const machines = Math.min(rs.equipment.groomer || 0, Math.max(0, Math.round((rs.equipment.groomer || 0) * cov)));
    let km = machines * EQUIPMENT.groomer.groomKmPerNight * (fx.groomerSpeedMult || 1);
    const list = [...rt.pistes.values()]
      .filter((p) => p.rec.diff !== "freeride" && (p.maxGrade <= 0.45 || fx.steepGrooming))
      .sort((a, b) => a.rec.quality - b.rec.quality);
    for (const p of list) {
      const need = (p.length / 1000) * (p.width / 18);
      if (need > km) continue;
      km -= need;
      rt.groomPlan.push(p.rec.id);
    }
  }

  _applyGrooming() {
    const rt = this.rt;
    if (!rt || !rt.groomPlan) return;
    for (const id of rt.groomPlan) this.markGroomed(id, true);
    const km = rt.groomPlan.reduce((a, id) => a + (rt.pistes.get(id) ? rt.pistes.get(id).length / 1000 : 0), 0);
    if (km > 0) this.emit("toast", { key: "toast.groomed", vars: { km: round(km, 1) }, kind: "info" });
    rt.groomPlan = [];
  }

  /* --- vikend in reševalna služba --- */
  isWeekend(day = this.state.day) { return (day + 3) % 7 >= 5; }      // 1. dan je petek
  /** 0 = navaden dan, 1 = vikend z glasbo, 2 = sončen vikend */
  sunDay() { const w = this.resortState.weather.id; return !this.resortState.ops.music || !this.isWeekend() || w === "storm" ? 0 : w === "sunny" || w === "spring" ? 2 : 1; }
  sunLive() { const h = this.state.hour; return h >= 10 && h < 18.2 ? this.sunDay() : 0; }

  /** Nesreče: občasno, le ko je na progah dovolj ljudi; čas za pomoč teče v pravih sekundah */
  _incTick(dt) {
    const rs = this.resortState, I = rs.inc, h = this.state.hour; if (this.quiet) return;
    if (I) { if (this.sarBusy) return; I.left -= dt; if (I.left <= 0 || !this.rt.pistes.has(I.p)) { rs.inc = null; this._incAt = this.state.stats.playSec; rs.reputation = clamp(rs.reputation - 0.3, 0, 100); this.emit("sar", { auto: true }); } return; }
    if (this.catBusy || h < 9.2 || h > 15.6 || (this.rt.guests || 0) < 40) return; if (this._incAt === undefined) this._incAt = this.state.stats.playSec - 60; if (this.state.stats.playSec - this._incAt < 110) return;
    if (Math.random() > dt / (this.sunDay() > 1 ? 80 : 130)) return; const L = [...this.rt.pistes.values()].filter((p) => p.open && !p.rec.wip && p.length > 260 && p.skiers > 0 && p.rec.diff !== "freeride"); let s = Math.random() * L.reduce((a, p) => a + p.skiers, 0), P = null; for (const p of L) { P = p; s -= p.skiers; if (s <= 0) break; } if (P) this.newIncident(P.rec.id);
  }
  newIncident(id) { const p = this.rt.pistes.get(id), I = { p: id, a: Math.round(p.length * (0.34 + Math.random() * 0.3)), o: Math.round((Math.random() - 0.5) * p.width * 0.45), kind: Math.floor(Math.random() * 4), left: 100, max: 100 }; this.resortState.inc = I; this.emit("sar", { inc: I }); return I; }
  finishSar(com, sec) {
    const rs = this.resortState, s = this.state, fast = clamp(1.25 - sec / 300, 0.6, 1.1), pay = Math.round((6000 + 14000 * com) * fast * (1 + 0.1 * (s.level - 1)) / 100) * 100, rep = 0.4 + com * 1.1; rs.inc = null; this._incAt = s.stats.playSec; this.sarBusy = false; s.saved = (s.saved || 0) + 1;
    rs.reputation = clamp(rs.reputation + rep, 0, 100); rs.satisfaction = clamp(rs.satisfaction + 1.5 * com, 0, 100); this._addMoney(pay, "rescue"); this.addXp(Math.round(60 + 80 * com)); this.save(); return { pay, rep };
  }

  /* --- snežni topovi --- */
  /** Mesta za topove ob progi (največ 12 na vsaki strani) */
  gunSlots(id) {
    const rp = this.rt && this.rt.pistes.get(id); if (!rp || rp.rec.wip || rp.rec.diff === "freeride") return null;
    const L = rp.length, n = clamp(Math.floor((L - 40) / 50), 2, 12), a = Array.from({ length: n }, (_, i) => 22 + ((L - 44) * (i + 0.5)) / n), rec = rp.rec;
    if ((rec.level || 1) >= 3 && !rec.gunLv) { rec.gunLv = 1; rec.guns = rec.guns || []; a.forEach((_, i) => { const s = i % 2 ? 1 : -1; if (!rec.guns.some((g) => g.i === i)) rec.guns.push({ i, s, v: 0 }); }); }      // nadgradnja proge prinese topove
    return { rec, rp, n, a, L };
  }

  gunsOf(id) { const S = this.gunSlots(id); return S && S.rec.guns ? S.rec.guns.filter((g) => g.i < S.n).map((g) => ({ a: S.a[g.i], s: g.s, v: g.v })) : []; }

  toggleGun(id, i, s) {
    const S = this.gunSlots(id), rs = this.resortState; if (!S) return { ok: false, reason: "piste" };
    const G = (S.rec.guns = S.rec.guns || []), k = G.findIndex((g) => g.i === i && g.s === s);
    if (k >= 0) { if (G[k].v > 0) this._pilesToSnow(S.rp, G[k].v, 0.6); G.splice(k, 1); rs.equipment.cannon = (rs.equipment.cannon || 0) + 1; this.save(); return { ok: true, on: false }; }
    if ((rs.equipment.cannon || 0) > 0) rs.equipment.cannon--; else { const c = EQUIPMENT.cannon.cost; if (!this._spend(c, "build")) return { ok: false, reason: "money", vars: { missing: fmtMoney(c - this.state.money) } }; }
    G.push({ i, s, v: 0 }); this.save(); return { ok: true, on: true };
  }

  setGunHour(id, h) { const S = this.gunSlots(id); if (S) { S.rec.gunH = h; this.save(); } }

  _gunRate(T) { const max = EQUIPMENT.cannon.maxTempC + (this.fx.cannonMaxTempC || 0); return T > max ? 0 : (3.4 + 9 * clamp((max - T) / 8, 0, 1)) * (this.fx.cannonOutputMult || 1); }
  _gunKwh(h) { return EQUIPMENT.cannon.energyPerHour * (this.fx.cannonEnergyMult || 1) * (h >= 22 || h < 6 ? 0.6 : 1); }
  _gunOn(rec, h) { const a = rec.gunH === undefined ? 19 : rec.gunH; return a > 12 ? h >= a || h < 6 : h >= a && h < 6; }
  _pileCm(rp, v, k) { return ((v * k * 3) / (rp.length * rp.width)) * 100; }
  _pilesToSnow(rp, v, k) { const cm = this._pileCm(rp, v, k); rp.rec.made = clamp((rp.rec.made || 0) + cm, 0, 250); return cm; }

  /** Napoved za noč: temperatura po urah, sneg in strošek */
  gunForecast(id) {
    const S = this.gunSlots(id), rec = S.rec, n = (rec.guns || []).length, h0 = rec.gunH === undefined ? 19 : rec.gunH, hours = []; let v = 0, kwh = 0, first = null, wait = false;
    for (let k = 17; k < 30; k++) { const h = k % 24, T = this.tempAt(S.rp.midY, h), on = this._gunOn(rec, h), q = this._gunRate(T); hours.push({ h, T, on, q }); if (on && first === null) { first = q; wait = !q; } if (on && q) { v += q; kwh += this._gunKwh(h); } }
    v = Math.min(v, GUN_CAP); const m3 = v * n; return { h0, hours, m3, cm: this._pileCm(S.rp, m3, 1), cost: Math.round(kwh * n * ENERGY_PRICE), wait: wait && m3 > 0, max: EQUIPMENT.cannon.maxTempC + (this.fx.cannonMaxTempC || 0) };
  }

  /** Topovi delajo: kupi rastejo; vrne porabljene kWh */
  _runGuns(dh, open) {
    let kwh = 0; const h = this.state.hour;
    for (const p of this.rt.pistes.values()) {
      const rec = p.rec; if ((rec.level || 1) >= 3 && !rec.gunLv) this.gunSlots(rec.id); p.gunRun = false; if (!rec.guns || !rec.guns.length || rec.wip || open || !this.resortState.ops.snowmaking || !this._gunOn(rec, h)) continue;
      const q = this._gunRate(this.tempAt(p.midY, h)); if (!q) continue;
      for (const g of rec.guns) if (g.v < GUN_CAP) { g.v = Math.min(GUN_CAP, g.v + q * dh); kwh += this._gunKwh(h) * dh; p.gunRun = true; }
    }
    return kwh;
  }

  /** Vsi kupi na progah (m³) */
  pileTotal() { let v = 0; for (const p of this.resortState.pistes) for (const g of p.guns || []) v += g.v; return v; }

  /** Razrini kupe med metroma a0 in a1; k = izkoristek */
  spreadPiles(id, a0, a1, k) {
    const S = this.gunSlots(id); if (!S || !S.rec.guns) return { v: 0, cm: 0 }; let v = 0; for (const g of S.rec.guns) if (S.a[g.i] >= a0 && S.a[g.i] < a1) { v += g.v; g.v = 0; }
    return { v, cm: v ? this._pilesToSnow(S.rp, v, k) : 0 };
  }

  /** Igralec je z ratrakom uredil odsek: boljša proga, plačilo (vsak odsek enkrat na dan), izkušnje */
  groomSection(id, i, n, area, stars, a0 = 0, a1 = 0) {
    const s = this.state, rp = this.rt && this.rt.pistes.get(id), C = s.cat && s.cat.day === s.day ? s.cat : (s.cat = { day: s.day, s: {}, n: (s.cat && s.cat.n) || 0, m2: (s.cat && s.cat.m2) || 0 });
    const old = !!((C.s[id] || 0) & (1 << i)), q0 = rp ? rp.rec.quality : 1; let left = 0; C.s[id] = (C.s[id] || 0) | (1 << i); for (let k = 0; k < n; k++) if (!(C.s[id] & (1 << k))) left++;
    if (rp) rp.rec.quality = clamp(q0 + (1 - q0) / (left + 1), 0, 1);
    if (rp && !left && this.rt.groomPlan) this.rt.groomPlan = this.rt.groomPlan.filter((x) => x !== id);
    const sp = this.spreadPiles(id, a0, a1, 1); C.v = (C.v || 0) + Math.round(sp.v); s.pushed = (s.pushed || 0) + Math.round(sp.v);
    const pay = Math.round((((old ? 0 : area * [0, 2.2, 3.1, 4][stars]) + sp.v * 14) * (1 + 0.1 * (s.level - 1))) / 100) * 100;
    if (pay) { if (!old) C.n++; C.m2 += Math.round(area); this._addMoney(pay, "groom"); this.addXp(40 + stars * 20); }
    this.save(); return { pay, old, q0, quality: rp ? rp.rec.quality : 1, left, pushed: sp.v, cm: sp.cm };
  }

  /** Klic iz world3d.onPisteGroomed ali ob jutru */
  markGroomed(id, silent) {
    const rp = this.rt && this.rt.pistes.get(id);
    if (!rp) return;
    const depthCap = smoothstep(15, 55, rp.depth);
    rp.rec.quality = clamp(Math.max(rp.rec.quality, 0.55 + 0.45 * depthCap), 0, 1);
    if (this.rt.groomPlan && !silent) this.rt.groomPlan = this.rt.groomPlan.filter((x) => x !== id);
  }

  /* ---------------------------------------------------------------
     OSEBJE
     --------------------------------------------------------------- */
  _staffCoverage() {
    const rs = this.resortState, rt = this.rt;
    const st = rs.staff;
    const km = rt ? [...rt.pistes.values()].reduce((a, p) => a + p.length, 0) / 1000 : 0;
    const seats = rt && rt.cap ? rt.cap.foodSeats + rt.cap.apresSeats : 0;
    const schools = rt && rt.cap ? (rt.cap.buildingCount.rental || 0) : 0;
    const need = {
      operators: Math.max(1, rs.lifts.length * STAFF.operators.perLift),
      groomers: Math.max(1, (rs.equipment.groomer || 0) * STAFF.groomers.perGroomer),
      patrol: Math.max(1, Math.ceil(km * STAFF.patrol.perKm)),
      instructors: Math.max(1, Math.max(1, schools) * STAFF.instructors.perSchool * 0.5),
      service: Math.max(1, Math.ceil(seats * STAFF.service.perSeats))
    };
    const cov = {};
    for (const k of Object.keys(need)) cov[k] = clamp(st[k] / need[k], 0, 1);
    cov.need = need;
    return cov;
  }

  /* ---------------------------------------------------------------
     POVPRAŠEVANJE
     --------------------------------------------------------------- */
  refPrice() {
    const rt = this.rt;
    const km = [...rt.pistes.values()].filter((p) => p.open).reduce((a, p) => a + p.length, 0) / 1000;
    const vert = this.resort.verticalDrop || 500;
    return 22 + this.stars() * 6 + Math.sqrt(km) * 6 + vert * 0.004;
  }

  stars() {
    const rep = this.resortState.reputation;
    const th = GAME.ratingThresholds;
    let s = 1;
    for (let i = 0; i < th.length; i++) if (rep >= th[i]) s = i + 1;
    return clamp(s, 1, 5);
  }

  _seasonCurve(day) {
    const x = day / GAME.seasonDays;
    let f = 0.75 + 0.25 * Math.sin(Math.PI * clamp(x * 1.1, 0, 1));
    if (day >= 22 && day <= 36) f *= 1.45;     // božič, novo leto
    if (day >= 70 && day <= 92) f *= 1.3;      // zimske počitnice
    if (x > 0.88) f *= 0.75;
    return f;
  }

  /** Dnevno povpraševanje (gostje/dan) in razčlenitev dejavnikov */
  demand() {
    const s = this.state, rs = this.resortState, rt = this.rt, fx = this.fx, r = this.resort;
    const W = WEATHER[rs.weather.id];
    const openKm = [...rt.pistes.values()].filter((p) => p.open && p.fedBy.size > 0).reduce((a, p) => a + p.length, 0) / 1000;
    const scale = Math.max(6, (r.verticalDrop || 500) / 60);
    const offer = 0.12 + 0.88 * (1 - Math.exp(-openKm / scale));
    const repF = 0.5 + rs.reputation / 100;
    const ref = this.refPrice();
    const price = rs.prices.day;
    const priceF = clamp(Math.pow(ref / price, GAME.priceElasticity), 0.12, 1.9);
    let mkt = 1;
    for (const c of rs.campaigns) mkt += c.boost;
    if (rs.event && rs.event.status === "running") mkt += MARKETING.worldcup.boost;
    if (rs.fest) { if (rs.fest.gig && rs.fest.gig.day === s.day) mkt += 0.14; if (rs.fest.cup && rs.fest.cup.day === s.day) mkt += 0.16; }
    const weekend = this.isWeekend() ? (this.sunDay() > 1 ? 1.8 : 1.3) : 1;
    let weatherF = W.demand;
    if (rs.weather.id === "powder") {
      const hasFree = [...rt.pistes.values()].some((p) => p.rec.diff === "freeride" && p.open);
      if (hasFree) weatherF += W.freerideBoost || 0;
    }
    const cold = this.tempAt(rt.sectors.mid.y, 11) < -8 ? (fx.coldWeatherDemandMult || 0.92) : 1;
    const total = r.baseDemandPerDay * offer * repF * priceF * mkt * weekend * weatherF * this._seasonCurve(s.day) * (fx.globalDemandMult || 1) * cold;
    return { total, offer, repF, priceF, mkt, weekend, weatherF, ref, price, openKm };
  }

  /* ---------------------------------------------------------------
     SIMULACIJA KORAKA (dh = igralne ure)
     --------------------------------------------------------------- */
  _simulate(dh) {
    const s = this.state, rs = this.resortState, rt = this.rt, fx = this.fx;
    const day = rs.today;
    const h = s.hour;
    const open = this.isOpenAt(h);
    const nightSession = open && h >= GAME.closeHour;
    const cov = this._staffCoverage();
    const W = WEATHER[rs.weather.id];

    // sneg in temperatura
    const snowKwh = this._updateSnow(dh, open);

    // veter
    const gust = Math.sin(h * 2.3 + s.day) * 0.25 + Math.sin(h * 5.1) * 0.15;
    const windBase = W.wind * rs.weather.intensity * (1 + gust);
    const r = this.resort;
    const range = r.elevation.top - r.elevation.base;

    // stanje žičnic
    let liftEnergyKwh = 0;
    for (const l of rt.lifts.values()) {
      const T = l.T;
      const tTop = (l.top.y - r.elevation.base) / Math.max(1, range);
      const wind = windBase * (0.7 + 0.6 * tTop);
      const limit = T.windLimit + (fx.liftWindLimitAdd || 0);
      const wasStop = l.windStop;
      l.windStop = wind > limit;
      if (l.windStop && !wasStop && open) this.emit("toast", { key: "weather.windStop", vars: { lift: l.rec.name }, kind: "warn" });
      const broken = l.rec.brokenUntil > h;
      l.running = open && !l.windStop && !broken && l.rec.running !== false && !l.rec.wip;
      const speedMult = (fx.liftSpeedMult || 1);
      l.capacityNow = l.running ? T.capacityPerHour * (0.62 + 0.38 * cov.operators) * Math.min(1.12, speedMult) : 0;
      if (l.running) liftEnergyKwh += T.energyPerHour * dh;
    }

    // ---- gostje: prihodi in odhodi ----
    const dem = open ? this.demand() : null;
    let G = rt.guests || 0;
    let carGuests = rt.carGuests || 0;
    let arrivalsNow = 0;
    if (open && dem) {
      const carFree = !!(r.features && r.features.carFree);
      let rate;
      if (nightSession) rate = dem.total * 0.12 * Math.exp(-Math.pow((h - 18.6) / 0.9, 2)) / 1.6;
      else rate = (dem.total * arrivalShape(h)) / ARRIVAL_NORM;
      // hotelski gostje prihajajo zjutraj brez avtomobila
      const hotelRate = !nightSession ? ((day.hotelGuests || rs._lastHotelGuests || 0) * arrivalShape(h)) / ARRIVAL_NORM : 0;
      let want = (rate + hotelRate) * dh + (rt.ticketBacklog || 0);
      // blagajne
      const ticketCap = rt.cap.ticketPerHour * dh;
      const sold = Math.min(want, ticketCap);
      rt.ticketBacklog = Math.max(0, want - sold) * 0.85;
      // parkirišče / dostop
      let admitted = sold;
      const hotelPart = Math.min(admitted, hotelRate * dh);
      let carPart = admitted - hotelPart;
      if (carFree) {
        const accessCap = [...rt.lifts.values()].filter((l) => l.bottomSector === "valley").reduce((a, l) => a + l.capacityNow, 0) * 0.85 * dh + 60 * dh;
        carPart = Math.min(carPart, accessCap);
      } else {
        const freeSeats = Math.max(0, rt.cap.parkingCars * GAME.guestsPerCar - carGuests);
        if (carPart > freeSeats) {
          day.turnedAway += carPart - freeSeats;
          carPart = freeSeats;
          if (!day.flags.parkingWarned && day.turnedAway > 15) {
            day.flags.parkingWarned = true;
            this.emit("toast", { key: "toast.parkingFull", kind: "warn" });
          }
        }
        carGuests += carPart;
      }
      admitted = hotelPart + carPart;
      arrivalsNow = admitted;
      G += admitted;
      day.arrivals += admitted;
      s.stats.totalGuests += admitted;
      this.addXp(admitted * GAME.xpPerGuest);

      // prihodki ob prihodu
      const dyn = fx.dynamicPricing ? 1.06 : 1;
      const tickets = admitted * rs.prices.day * dyn;
      day.rev.tickets += tickets;
      const parking = carFree ? 0 : (carPart / GAME.guestsPerCar) * GAME.parkingFee;
      day.rev.parking += parking;
      // izposoja in šola
      const begShare = GUEST_TYPES.beginner.share + GUEST_TYPES.family.share;
      const wantRental = admitted * BUILDINGS.rental.rentalShare * (begShare / 0.42);
      const rentalCapLeft = Math.max(0, rt.cap.rentalKits * 1.0 - (day._rented || 0));
      const rented = Math.min(wantRental, rentalCapLeft);
      day._rented = (day._rented || 0) + rented;
      const rentalSpend = rt.cap.rentalKits > 0 ? rt.cap.rentalSpendW / rt.cap.rentalKits : 0;
      const school = Math.min(admitted * GUEST_TYPES.beginner.share * 0.5, rs.staff.instructors * 8 * dh * cov.instructors);
      const rentalRev = rented * rentalSpend + school * 45 * (rt.cap.buildingCount.rental ? 1 : 0.6);
      day.rev.rentals += rentalRev;
      day._rentalWant = (day._rentalWant || 0) + wantRental;
      day._rentalGot = (day._rentalGot || 0) + rented;
      this._addMoney(tickets + parking + rentalRev, "revenue");
    }
    // odhodi
    let leave = 0;
    if (G > 0) {
      if (!open) leave = G;
      else {
        let rateOut = departureRate(h);
        if (nightSession) rateOut = h > GAME.nightCloseHour - 1 ? 1.2 : 0.25;
        if (rs.satisfaction < 40) rateOut += (40 - rs.satisfaction) / 120;
        leave = Math.min(G, G * rateOut * dh);
      }
    }
    // après-ski zajame del odhajajočih (15–19)
    if (leave > 0 && rt.cap.apresSeats > 0 && h >= 14.5 && h <= 20) {
      const music = rs.ops.music ? 1 + BUILDINGS.apres.musicBonus : 1;
      const wantApres = leave * 0.45 * music;
      const capApres = rt.cap.apresSeats * 1.5 * dh * (0.6 + 0.4 * cov.service);
      const served = Math.min(wantApres, capApres + leave * 0.05);
      const spend = rt.cap.apresSpendW / rt.cap.apresSeats;
      const rev = served * spend * (fx.spendMult || 1);
      day.rev.food += rev;
      this._addMoney(rev, "revenue");
    }
    const carShare = G > 0 ? carGuests / G : 0;
    G -= leave;
    carGuests = Math.max(0, carGuests - leave * carShare);
    if (!open) { G = 0; carGuests = 0; rt.ticketBacklog = 0; }
    rt.guests = G;
    rt.carGuests = carGuests;
    rs._lastHotelGuests = day.hotelGuests || rs._lastHotelGuests || 0;
    day.peakGuests = Math.max(day.peakGuests, G);

    // ---- gostinstvo ----
    const lunch = Math.exp(-Math.pow((h - 12.6) / 0.8, 2));
    const visitRate = open ? 0.06 + 0.45 * lunch : 0;
    const foodDemand = G * visitRate * dh;
    const foodCap = rt.cap.foodSeats * 1.25 * dh * (0.55 + 0.45 * cov.service);
    const foodServed = Math.min(foodDemand, foodCap);
    if (foodServed > 0) {
      const spend = rt.cap.foodSeats > 0 ? rt.cap.foodSpendW / rt.cap.foodSeats : 0;
      const rev = foodServed * spend * (fx.spendMult || 1);
      day.rev.food += rev;
      this._addMoney(rev, "revenue");
    }
    if (rs.plaza && G > 0) {
      const L = rs.plaza.level, party = smoothstep(9, 10.5, h) * (0.3 + 0.45 * Math.exp(-Math.pow((h - 12.7) / 1.1, 2)) + 0.7 * smoothstep(13.6, 15, h)) * (rs.ops.music ? 1 : 0.7);
      const rev = G * dh * party * [0, 0.1, 0.19, 0.28, 0.38][L] * [0, 7, 9, 11, 13][L] * (fx.spendMult || 1) * (rs.fest && rs.fest.gig && rs.fest.gig.live ? 2.4 : [1, 1.4, 2][this.sunLive()]);
      day.rev.food += rev;
      day.plaza = (day.plaza || 0) + rev;
      this._addMoney(rev, "revenue");
    }
    day._foodWant = (day._foodWant || 0) + foodDemand;
    day._foodGot = (day._foodGot || 0) + foodServed;
    // razgledna terasa (pešci z gondolo)
    if (open && rt.cap.viewpoint > 0 && !nightSession) {
      const gondolaUp = [...rt.lifts.values()].some((l) => l.T.carriesPedestrians && l.running);
      if (gondolaUp) {
        const ped = Math.min(rt.cap.viewpoint * dh, (dem ? dem.total : 0) * BUILDINGS.terrace.variants.viewpoint.pedestrianDemand * (dh / 8));
        const rev = ped * (BUILDINGS.terrace.spendPerGuest + 12);
        day.rev.food += rev;
        this._addMoney(rev, "revenue");
      }
    }

    // ---- VIP helikopter ----
    if (open && !nightSession && rt.cap.heliPads > 0) {
      const flyable = rs.weather.id !== "storm" && windBase < 18;
      if (flyable) {
        const rep = rs.reputation / 100;
        const priceTol = (GAME.defaultVipPrice * (fx.vipPriceToleranceMult || 1)) / rs.prices.vip;
        const vipPerDay = GAME.vip.baseArrivalsPerDay * (fx.vipShareMult || 1) * (0.5 + rep) * clamp(Math.pow(priceTol, 1.6), 0.1, 2.5) * (rs.event && rs.event.status === "running" ? 1 + MARKETING.worldcup.vipBoost : 1);
        const openLen = GAME.closeHour - GAME.openHour;
        rt.vipBacklog = (rt.vipBacklog || 0) + (vipPerDay / openLen) * dh;
        const flightCap = rt.cap.heliCap * dh;
        const seatsPer = BUILDINGS.heliport.seatsPerFlight;
        const flights = Math.floor(Math.min(rt.vipBacklog / seatsPer + 0.35, flightCap + (rt.vipFlightAcc || 0)));
        rt.vipFlightAcc = (rt.vipFlightAcc || 0) + flightCap - flights;
        rt.vipFlightAcc = clamp(rt.vipFlightAcc, 0, 2);
        if (flights > 0) {
          const pax = Math.min(rt.vipBacklog, flights * seatsPer);
          rt.vipBacklog -= pax;
          const rev = pax * rs.prices.vip * rt.cap.heliMult;
          day.rev.vip += rev;
          day.vipFlights += flights;
          this._addMoney(rev, "revenue");
          rs.satisfaction = clamp(rs.satisfaction + GAME.vip.satisfactionBonus * 0.05, 0, 100);
          this.emit("vipFlight", { flights, pax, revenue: rev });
          this.emit("toast", { key: "vip.departed", vars: { amount: fmtMoney(rev) }, kind: "gold" });
        }
      } else if (!day.flags.vipWeather) {
        day.flags.vipWeather = true;
        this.emit("toast", { key: "vip.weather", kind: "warn" });
      }
    }

    // ---- svetovni pokal: prihodki ----
    if (rs.event && rs.event.status === "running" && open && !nightSession) {
      const tv = (350000 + rs.reputation * 5000) * (dh / (GAME.closeHour - GAME.openHour));
      day.rev.events += tv;
      rs.event.revenue += tv;
      this._addMoney(tv, "event");
    }

    // ---- vrste in pretok po sektorjih ----
    const flow = this._flows(G, dh, open, h);

    // ---- obraba prog ----
    for (const p of rt.pistes.values()) {
      if (!open || p.skiers <= 0) continue;
      const density = p.skiers / Math.max(1, p.length / 100);
      const temp = rt.sectors[p.midSector] ? rt.sectors[p.midSector].temp : -5;
      const warm = temp > 0 ? 1 + temp * 0.25 : 1;
      p.rec.quality = clamp(p.rec.quality - density * 0.0045 * dh * (fx.slopeQualityDecayMult || 1) * warm, 0.05, 1);
    }

    // ---- stroški ----
    const wages = Object.keys(STAFF).reduce((a, k) => a + rs.staff[k] * STAFF[k].wage, 0) / 24 * dh;
    let upkeep = 0;
    for (const L of rs.lifts) upkeep += LIFT_TYPES[L.type].upkeepPerDay;
    for (const b of rs.buildings) {
      const def = this.buildingDef(b.typeId);
      if (def) upkeep += def.upkeepPerDay * (1 + ((b.level || 1) - 1) * 0.35);
    }
    upkeep += (rs.equipment.groomer || 0) * EQUIPMENT.groomer.upkeepPerDay * (fx.groomerUpkeepMult || 1);
    upkeep += (rs.equipment.cannon || 0) * EQUIPMENT.cannon.upkeepPerDay;
    upkeep += (rs.equipment.kicker || 0) * EQUIPMENT.kicker.upkeepPerDay;
    const lit = rs.pistes.filter((p) => p.lit);
    upkeep += lit.length * EQUIPMENT.lights.upkeepPerDay;
    upkeep = (upkeep / 24) * dh;
    let lightsKwh = 0;
    if (nightSession) {
      for (const P of lit) {
        const rp = rt.pistes.get(P.id);
        if (rp) lightsKwh += Math.ceil(rp.length / EQUIPMENT.lights.coverageM) * EQUIPMENT.lights.energyPerHour * dh;
      }
    }
    // ticketStaffMult: avtomatske blagajne znižajo stroške blagajn
    const ticketSaving = fx.ticketStaffMult ? (1 - fx.ticketStaffMult) * (rt.cap.buildingCount.tickets || 0) * INFRASTRUCTURE.tickets.upkeepPerDay / 24 * dh : 0;
    const energy = (liftEnergyKwh + snowKwh + lightsKwh) * ENERGY_PRICE;
    day.exp.wages += wages;
    day.exp.maintenance += Math.max(0, upkeep - ticketSaving);
    day.exp.energy += energy;
    this._addMoney(-(wages + Math.max(0, upkeep - ticketSaving) + energy), "expense");

    // ---- zadovoljstvo ----
    if (open && G > 1) {
      const inst = this._satisfaction(G, flow, cov, dem);
      rs.satisfaction = clamp(lerp(rs.satisfaction, inst.total + (rs.plaza ? (rs.plaza.level - 1) * 1.5 : 0), clamp(dh * 0.9, 0, 1)), 0, 100);
      rt.satBreakdown = inst;
      day.satAcc += rs.satisfaction * dh;
      day.satTime += dh;
      day.openTime += dh;
    }

    // ---- statistika neto / s ----
    const revNow = Object.values(day.rev).reduce((a, b) => a + b, 0);
    const expNow = Object.values(day.exp).reduce((a, b) => a + b, 0);
    rt.last.netDay = revNow - expNow;
    const realPerHour = 1 / this._hourRate(h);
    const netRate = rt._prevNet !== undefined ? (rt.last.netDay - rt._prevNet) / Math.max(1e-6, dh * realPerHour) : 0;
    rt._prevNet = rt.last.netDay;
    rt.netPerRealSec = lerp(rt.netPerRealSec || 0, netRate, 0.02);

    // cilji (občasno)
    rt._goalTimer = (rt._goalTimer || 0) + dh;
    if (rt._goalTimer >= 1) { rt._goalTimer = 0; this._checkChapter(); }
  }

  /** Pretok po sektorjih in žičnicah; posodobi vrste. */
  _flows(G, dh, open, h) {
    const rt = this.rt, rs = this.resortState, fx = this.fx;
    const lifts = [...rt.lifts.values()];
    const pistes = [...rt.pistes.values()];
    for (const l of lifts) { l.assigned = 0; l.demand = 0; l.throughput = 0; }
    for (const p of pistes) p.skiers = 0;
    const result = { skiing: 0, idle: 0, avgWait: 0, maxWait: 0, noSlope: 0, sectorDemand: {} };
    if (!open || G <= 0) {
      for (const l of lifts) { l.queue = Math.max(0, l.queue - l.queue * 2 * dh); l.wait = 0; l.util = 0; }
      return result;
    }
    const lunch = Math.exp(-Math.pow((h - 12.6) / 0.8, 2));
    const skiingShare = 0.82 - 0.35 * lunch;
    const Gski = G * skiingShare;
    result.skiing = Gski;

    // ponudba sektorjev po tipih gostov
    const usable = pistes.filter((p) => p.open && [...p.fedBy].some((id) => rt.lifts.get(id) && rt.lifts.get(id).running));
    const types = Object.values(GUEST_TYPES).filter((g) => g.id !== "vip");
    const typeShareSum = types.reduce((a, g) => a + g.share, 0);
    const sectorGuests = {};
    let noSlope = 0;
    for (const g of types) {
      const share = (g.share / typeShareSum) * Gski;
      const scores = {};
      let sum = 0;
      for (const p of usable) {
        const D = DIFFICULTIES[p.rec.diff];
        let a = (D.attract && D.attract[g.id]) || 0;
        if (p.rec.diff === "park" && rt.cap.snowparks) a *= 1.2;
        if (a <= 0) continue;
        const sc = a * Math.pow(Math.max(0.05, p.length / 1000), 0.7) * (0.6 + 0.4 * p.rec.quality);
        scores[p.rec.id] = sc;
        sum += sc;
      }
      if (sum <= 0) { noSlope += share; continue; }
      for (const p of usable) {
        const sc = scores[p.rec.id];
        if (!sc) continue;
        const n = (share * sc) / sum;
        p.skiers += n;
        sectorGuests[p.sector] = (sectorGuests[p.sector] || 0) + n;
      }
    }
    result.noSlope = noSlope;
    result.idle = G - Gski + noSlope;
    result.sectorDemand = sectorGuests;

    // smučarji na progi → žičnice, ki jo napajajo (po zmogljivosti)
    for (const p of usable) {
      const feeders = [...p.fedBy].map((id) => rt.lifts.get(id)).filter((l) => l && l.running);
      const capSum = feeders.reduce((a, l) => a + l.capacityNow, 0) || 1;
      for (const l of feeders) l.assigned += (p.skiers * l.capacityNow) / capSum;
    }
    // prevoz v višje sektorje (dostopne žičnice)
    for (const [sid, n] of Object.entries(sectorGuests)) {
      const order = SECTOR_ORDER[sid] || 0;
      if (order === 0) continue;
      const access = lifts.filter((l) => l.running && SECTOR_ORDER[l.bottomSector] < order && SECTOR_ORDER[l.topSector] >= order);
      const capSum = access.reduce((a, l) => a + l.capacityNow, 0);
      if (!capSum) continue;
      for (const l of access) l.transfer = (l.transfer || 0) + (n * 0.25 * l.capacityNow) / capSum;
    }

    // vrste
    const tolerance = GAME.queue.toleranceMin * (fx.queueToleranceMult || 1);
    let wSum = 0, wWeight = 0;
    for (const l of lifts) {
      const transfer = l.transfer || 0;
      l.transfer = 0;
      if (!l.running) {
        // ustavljena: vrsta se počasi razide
        l.queue = Math.max(0, l.queue - l.queue * 0.8 * dh);
        l.wait = 0;
        l.util = 0;
        continue;
      }
      const descentMin = l.feeds.length
        ? l.feeds.reduce((a, id) => a + (rt.pistes.get(id) ? rt.pistes.get(id).length : 0), 0) / l.feeds.length / 7 / 60
        : 3;
      const cycleMin = l.rideMin + descentMin + l.wait + 1.5;
      l.demand = (l.assigned * 60) / Math.max(1, cycleMin) + transfer;
      const cap = l.capacityNow;
      l.queue = Math.max(0, l.queue + (l.demand - cap) * dh);
      // balking: predolga vrsta → gostje odnehajo
      let wait = cap > 0 ? (l.queue / cap) * 60 : 0;
      if (wait > tolerance) {
        const maxQ = (tolerance * cap) / 60;
        const quit = (l.queue - maxQ) * Math.min(1, 0.6 * dh);
        l.queue -= quit;
        rt.quitters = (rt.quitters || 0) + quit;
        wait = (l.queue / cap) * 60;
        if (wait > tolerance * 0.9 && !rs.today.flags[`q_${l.rec.id}`]) {
          rs.today.flags[`q_${l.rec.id}`] = true;
          this.emit("toast", { key: "toast.queueLong", vars: { lift: l.rec.name, min: Math.round(wait) }, kind: "warn" });
        }
      }
      l.wait = wait;
      l.throughput = Math.min(cap, l.demand + l.queue / Math.max(dh, 0.01));
      l.util = cap > 0 ? clamp(l.demand / cap, 0, 1) : 0;
      const rides = Math.min(cap, l.demand + l.queue) * dh;
      l.ridesToday += rides;
      rs.today.rides += rides;
      this.state.stats.totalRides += rides;
      wSum += wait * l.assigned;
      wWeight += l.assigned;
      if (wait > result.maxWait) result.maxWait = wait;
    }
    result.avgWait = wWeight > 0 ? wSum / wWeight : 0;
    rs.today.maxWait = Math.max(rs.today.maxWait, result.maxWait);
    return result;
  }

  /** Zadovoljstvo 0..100 z razčlenitvijo */
  _satisfaction(G, flow, cov, dem) {
    const rs = this.resortState, rt = this.rt, fx = this.fx;
    const pistes = [...rt.pistes.values()];
    const openP = pistes.filter((p) => p.open);
    const day = rs.today;
    const f = {};
    f.queue = clamp(100 - flow.avgWait * 5.5, 0, 100);
    // raznolikost: delež gostov s primernimi progami + število težavnosti
    const diffs = new Set(openP.map((p) => p.rec.diff));
    const served = G > 0 ? 1 - flow.noSlope / Math.max(1, flow.skiing) : 1;
    f.variety = clamp(served * 75 + diffs.size * 6.5, 0, 100);
    const lenSum = openP.reduce((a, p) => a + p.length, 0) || 1;
    f.snow = clamp((openP.reduce((a, p) => a + p.rec.quality * smoothstep(15, 70, p.depth) * p.length, 0) / lenSum) * 100, 0, 100);
    if (!openP.length) f.snow = 10;
    f.food = day._foodWant > 0 ? clamp((day._foodGot / day._foodWant) * 100, 0, 100) : 80;
    const ref = dem ? dem.ref : this.refPrice();
    f.price = clamp(100 - (rs.prices.day / ref - 1) * 120, 0, 100);
    const km = lenSum / 1000;
    const density = flow.skiing / Math.max(0.2, km);
    f.crowd = clamp(100 - Math.max(0, density - 60) * 0.8, 0, 100);
    let cw = 0, cs = 0;
    for (const l of rt.lifts.values()) {
      const c = l.T.comfort + (l.T.category === "chair" ? fx.chairComfortBonus || 0 : 0);
      cw += clamp(c, 0, 1) * (l.assigned + 1);
      cs += l.assigned + 1;
    }
    f.comfort = cs > 0 ? (cw / cs) * 100 : 50;
    const temp = rt.sectors.mid ? rt.sectors.mid.temp : -5;
    if (temp < -12) f.comfort *= 0.85 + (fx.chairComfortBonus || 0);
    f.service = clamp((day._rentalWant > 0 ? (day._rentalGot / day._rentalWant) * 60 : 45) + cov.instructors * 40, 0, 100);
    f.safety = clamp(cov.patrol * 100, 0, 100);
    f.weather = WEATHER_SCORE[rs.weather.id] || 80;
    const weights = { queue: 0.22, variety: 0.14, snow: 0.14, food: 0.1, price: 0.12, crowd: 0.08, comfort: 0.06, service: 0.06, safety: 0.04, weather: 0.04 };
    let total = 0;
    for (const k of Object.keys(weights)) total += f[k] * weights[k];
    // kazni
    const turned = day.arrivals > 0 ? day.turnedAway / (day.arrivals + day.turnedAway) : 0;
    total -= Math.min(12, turned * 40);
    total -= Math.min(10, (rt.quitters || 0) / Math.max(50, G) * 4);
    rt.quitters = (rt.quitters || 0) * 0.9;
    if ((rt.ticketBacklog || 0) > 150) total -= 3;
    // bonusi: snowpark, terasa, après-ski
    if (rt.cap.snowparks) total += 2;
    if (rt.cap.viewpoint) total += 1.5;
    if (rt.cap.apresSeats) total += 1.5;
    f.total = clamp(total, 0, 100);
    return f;
  }

  /* =================================================================
     7. VREDNOST, HUD, POGLEDI ZA UI
     ================================================================= */
  resortValue(resortId) {
    const rs = resortId ? this.state.resorts[resortId] : this.resortState;
    if (!rs) return 0;
    let assets = 0;
    for (const l of rs.lifts) assets += l.cost || LIFT_TYPES[l.type].baseCost;
    for (const p of rs.pistes) assets += (p.cost || 20000) + (p.litCost || 0);
    for (const b of rs.buildings) assets += b.cost || (this.buildingDef(b.typeId) || { cost: 0 }).cost;
    for (const [k, n] of Object.entries(rs.equipment)) assets += (EQUIPMENT[k] ? EQUIPMENT[k].cost : 0) * n;
    for (const s of SECTORS) if (rs.sectors[s.id]) assets += s.unlockCost;
    const goodwill = Math.max(0, rs.avgDailyProfit) * 60 * (0.5 + rs.reputation / 100);
    return assets * 0.8 + goodwill;
  }

  /** Vrednosti za HUD (že oblikovane) */
  getHud() {
    const s = this.state, rs = this.resortState, rt = this.rt;
    const W = WEATHER[rs.weather.id];
    const perMin = rt ? (rt.netPerRealSec || 0) * 60 : 0;
    const topY = this.resort.elevation.top;
    return {
      resortName: this.resort.name,
      level: s.level,
      xpPct: Math.round((s.xp / GAME.levelXp(s.level)) * 100),
      money: fmtMoney(s.money),
      moneyRaw: s.money,
      income: `${perMin >= 0 ? "+" : "−"}${fmtMoney(Math.abs(perMin)).replace("−", "")}${t("hud.perMin")}`,
      incomePositive: perMin >= 0,
      guests: fmtNumber(Math.round(rt ? rt.guests || 0 : 0)),
      guestsRaw: rt ? rt.guests || 0 : 0,
      satisfaction: `${Math.round(rs.satisfaction)} %`,
      stars: this.stars(),
      clock: fmtClock(s.hour),
      day: s.day,
      season: s.season,
      weatherKey: W.nameKey,
      weatherIcon: W.icon,
      snow: `${Math.round(rs.snow.summit || rs.snow.mid || 0)} cm`,
      temp: `${Math.round(this.tempAt(this.resort.elevation.base))} °C`.replace("-", "−"),
      tempTop: Math.round(this.tempAt(topY)),
      open: this.isOpenAt(s.hour),
      night: s.hour < 7.4 || s.hour > 16.9,
      paused: this.paused,
      speed: GAME.speeds[this.speedIndex]
    };
  }

  getLiftInfo(id) {
    const l = this.rt && this.rt.lifts.get(id);
    if (!l) return null;
    const status = l.rec.wip ? "building" : l.rec.brokenUntil > this.state.hour ? "broken" : l.windStop ? "wind" : l.running ? "running" : "stopped";
    return {
      id, name: l.rec.name, type: l.rec.type, typeName: t(l.T.nameKey),
      length: Math.round(l.slopeLength), vertical: Math.round(l.vertical),
      speed: l.T.speed, rideMin: round(l.rideMin, 1), capacity: l.T.capacityPerHour,
      queue: Math.round(l.queue), wait: round(l.wait, 1), util: Math.round(l.util * 100),
      ridesToday: Math.round(l.ridesToday), status, statusKey: `lift.status.${status}`,
      comfort: Math.round(l.T.comfort * 100), feeds: l.feeds.length,
      bottomSector: l.bottomSector, topSector: l.topSector,
      upgradeTo: this._nextLift(l.rec), cost: l.rec.cost
    };
  }

  getPisteInfo(id) {
    const p = this.rt && this.rt.pistes.get(id);
    if (!p) return null;
    const best = (this.state.records.skiRuns[this.state.currentResort] || {})[p.rec.name] || null;
    return {
      id, name: p.rec.name, diff: p.rec.diff, diffName: t(DIFFICULTIES[p.rec.diff].nameKey),
      length: Math.round(p.length), vertical: Math.round(p.vertical), maxGrade: Math.round(p.maxGrade * 100),
      quality: Math.round(p.rec.quality * 100), depth: Math.round(p.depth), made: Math.round(p.rec.made),
      open: p.open, lit: p.rec.lit, skiers: Math.round(p.skiers), fed: p.fedBy.size > 0,
      sector: p.sector, best, groomPlanned: !!(this.rt.groomPlan && this.rt.groomPlan.includes(id))
    };
  }

  getBuildingInfo(id) {
    const b = this.resortState.buildings.find((x) => x.id === id);
    if (!b) return null;
    const def = this.buildingDef(b.typeId);
    const maxLevel = def.levels ? def.levels.length : 1;
    return {
      id, typeId: b.typeId, variant: b.variant, level: b.level, maxLevel,
      name: b.variant && def.variants ? t(def.variants[b.variant].nameKey) : t(def.nameKey),
      upgradeCost: b.level < maxLevel && def.levels ? def.levels[b.level].cost : null,
      upkeep: def.upkeepPerDay, zone: b.zone, cost: b.cost
    };
  }

  /** Finančni pogled: danes, zgodovina 14 dni, sezona, dolg */
  getFinance() {
    const rs = this.resortState, s = this.state;
    const d = rs.today || emptyDay(s.day);
    const rev = Object.values(d.rev).reduce((a, b) => a + b, 0);
    const exp = Object.values(d.exp).reduce((a, b) => a + b, 0);
    return {
      today: { revenue: rev, expenses: exp, profit: rev - exp, rev: { ...d.rev }, exp: { ...d.exp } },
      history: rs.history.slice(),
      seasonRevenue: rs.seasonRevenue + rev,
      seasonProfit: rs.seasonProfit + rev - exp,
      value: this.resortValue(),
      debt: s.debt,
      loans: s.loans.slice(),
      interestPerDay: this._dailyInterest(),
      avgDailyProfit: rs.avgDailyProfit
    };
  }

  getResearchView() {
    const s = this.state;
    return {
      active: s.research.active ? { id: s.research.active.id, pct: Math.round((s.research.active.elapsed / RESEARCH[s.research.active.id].durationSec) * 100), remainingSec: Math.max(0, RESEARCH[s.research.active.id].durationSec - s.research.active.elapsed) } : null,
      nodes: Object.values(RESEARCH).map((R) => ({ id: R.id, branch: R.branch, tier: R.tier, cost: R.cost, durationSec: R.durationSec, status: this.researchStatus(R.id) })),
      doneCount: Object.keys(s.research.done).length
    };
  }

  getResortsView() {
    return RESORTS.map((r) => {
      const st = this.resortStatus(r.id);
      const rs = this.state.resorts[r.id];
      return {
        id: r.id, name: r.name, country: r.country, chapter: r.chapter.no,
        status: st.status, reasons: st.reasons || [], cost: r.unlock.cost, level: r.unlock.level,
        chapterDone: !!(this.state.chapters[r.id] && this.state.chapters[r.id].done),
        owned: !!rs, avgDailyProfit: rs ? Math.round(rs.avgDailyProfit) : 0,
        elevation: r.elevation, center: r.center
      };
    });
  }

  getSatisfactionBreakdown() {
    return this.rt && this.rt.satBreakdown ? { ...this.rt.satBreakdown } : null;
  }

  getDemandLabel() {
    if (!this.rt) return "demand.normal";
    const f = this.demand().priceF;
    if (f > 1.35) return "demand.veryHigh";
    if (f > 1.05) return "demand.high";
    if (f > 0.75) return "demand.normal";
    if (f > 0.45) return "demand.low";
    return "demand.veryLow";
  }

  /* =================================================================
     8. POVEZAVA S 3D SVETOM (world3d.js)
     ================================================================= */
  _liftForWorld(l) {
    return { id: l.rec.id, type: l.rec.type, bottom: { x: l.bottom.x, z: l.bottom.z }, top: { x: l.top.x, z: l.top.z }, name: l.rec.name };
  }

  _pisteForWorld(p) {
    return { id: p.rec.id, diff: p.rec.diff, width: p.width, points: p.points, name: p.rec.name, wip: !!p.rec.wip };
  }

  /** Celotna sinhronizacija stanja → 3D (po attachTerrain ali selitvi) */
  applyToWorld(world) {
    if (!world || !this.rt) return;
    const rs = this.resortState;
    for (const id of [...world.lifts.keys()]) if (!this.rt.lifts.has(id)) { world.endConstruction(id); world.removeLift(id); }
    for (const id of [...world.pistes.keys()]) if (!this.rt.pistes.has(id)) { world.endConstruction(id); world.removePiste(id); }
    for (const id of [...world.buildings.keys()]) if (!rs.buildings.some((b) => b.id === id)) { world.endConstruction(id); world.removeBuilding(id); }
    // končane gradnje: pospravi gradbišče in postavi novo podobo
    const busy = new Set(rs.jobs.map((j) => j.ref));
    for (const id of [...((world.sites && world.sites.keys()) || [])]) if (!busy.has(id)) {
      world.endConstruction(id);
      if (world.lifts.has(id)) world.removeLift(id);
      if (world.pistes.has(id)) world.removePiste(id);
      if (world.buildings.has(id)) world.removeBuilding(id);
    }
    for (const l of this.rt.lifts.values()) { const w = world.lifts.get(l.rec.id); if (w && !busy.has(l.rec.id) && w.type !== l.rec.type) world.removeLift(l.rec.id); }
    for (const l of this.rt.lifts.values()) if (!world.lifts.has(l.rec.id)) world.addLift(this._liftForWorld(l), { running: true, load: 0.4 });
    for (const p of this.rt.pistes.values()) {
      if (!world.pistes.has(p.rec.id)) world.addPiste(this._pisteForWorld(p), { quality: p.rec.quality, lit: p.rec.lit });
      else if (!!world.pistes.get(p.rec.id).lit !== !!p.rec.lit) world.setPisteLights(p.rec.id, p.rec.lit);
    }
    for (const p of this.rt.pistes.values()) world.setPisteLevel(p.rec.id, p.rec.level || 1);
    this._gunsWorld(world);
    for (const b of rs.buildings) {
      if (world.buildings.has(b.id)) {
        if (world.buildings.get(b.id).level !== b.level) world.upgradeBuilding(b.id, b.level);
        continue;
      }
      const plot = this.rt.plotsById.get(b.plotId);
      world.addBuilding({ id: b.id, typeId: b.typeId, variant: b.variant, level: b.level, x: b.x, z: b.z, plot, zone: b.zone });
    }
    if (rs.plaza) world.setPlaza(rs.plaza.level);
    this._festWorld(world);
    this._syncSites(world);
    world.setGrooming({ count: Math.min(3, rs.equipment.groomer || 0), active: rs.ops.grooming });
    world.setNightSkiing(rs.ops.night);
    if (!world._simHooked) {
      world.onPisteGroomed = (id) => this.markGroomed(id);
      this.on("vipFlight", () => world.launchHelicopter());
      this.on("build", () => this.applyToWorld(world));
      this.on("remove", () => this.applyToWorld(world));
      world._simHooked = true;
    }
  }

  _gunsWorld(world) { for (const p of this.rt.pistes.values()) if (p.rec.guns && (p.rec.guns.length || (world.pistes.get(p.rec.id) || {}).guns)) world.setPisteGuns(p.rec.id, p.rec.wip ? [] : this.gunsOf(p.rec.id), !!p.gunRun); }

  _syncSites(world) {
    for (const j of this.jobsView()) {
      const rec = j.kind === "lift" ? this.resortState.lifts.find((l) => l.id === j.ref) : null;
      world.setConstruction({ kind: j.kind, id: j.ref, p: j.p, active: j.active, to: j.to, from: rec ? rec.type : null });
    }
  }

  /** Dinamični podatki vsak okvir (ali nekajkrat na sekundo) */
  updateWorld(world) {
    if (!world || !this.rt) return;
    const s = this.state, rs = this.resortState, rt = this.rt;
    world.setTime(s.hour); world.dayNo = s.day; this._festWorld(world); if (world.setSun) world.setSun(this.sunLive());
    world.setWeather(rs.weather.id, rs.weather.intensity);
    world.setGuests(rt.guests || 0);
    world.setOpen(this.isOpenAt(s.hour));
    world.setNightSkiing(rs.ops.night && rs.pistes.some((p) => p.lit));
    this._worldTick = (this._worldTick || 0) + 1;
    world.snowmaking = rs.ops.snowmaking && this.tempAt(this.d.ski.base + 200) < 1;
    if (this._worldTick % 6 === 3) this._syncSites(world);
    if (this._worldTick % 6 !== 0) return; // težji del ~10× na sekundo
    for (const l of rt.lifts.values()) {
      if (l.rec.wip) continue;
      world.setLiftState(l.rec.id, world.nowLift || { running: !!l.running, load: l.util, queue: l.queue });
    }
    if (this._worldTick % 30 === 0) {
      this._gunsWorld(world);
      for (const p of rt.pistes.values()) {
        const wp = world.pistes.get(p.rec.id);
        if (wp && !world.groomLive && Math.abs(wp.quality - p.rec.quality) > 0.03) world.setPisteCondition(p.rec.id, p.rec.quality);
      }
      world.setGrooming({ count: Math.min(3, rs.equipment.groomer || 0), active: rs.ops.grooming });
    }
  }
}

return { SIM_VERSION, Simulation, fmtLong, buildSeconds };
})();

