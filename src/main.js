const __main = (() => {
/* =====================================================================
   ALPINE TYCOON 3.0 — main.js
   Povezava vseh modulov: data.js, terrain.js, world3d.js, sim.js,
   ski3d.js → vmesnik, zvok, shranjevanje in glavna zanka.
   ---------------------------------------------------------------------
   1.  Dodatni prevodi (UI nizi, ki jih ni v data.js)
   2.  Pomočniki (DOM, oblikovanje)
   3.  Nastavitve (localStorage)
   4.  Web Audio sintetizator (glasba, veter, žičnice, smuči, SFX)
   5.  Nalagalni zaslon
   6.  Obvestila, pas dogodkov, modalna okna
   7.  HUD
   8.  Paneli (žičnice, proge, sektorji, upravljanje, raziskave,
       finance, zemljevid Alp)
   9.  Kartica izbranega objekta
   10. Gradbeni način (žičnica, proga, objekt, reflektorji)
   11. 3D smučanje
   12. Shranjevanje: samodejno, 3 mesta, izvoz/uvoz JSON
   13. Nastavitve, jezik, tipkovnica
   14. Nalaganje smučišča in zagon
   15. Glavna zanka (requestAnimationFrame)
   ===================================================================== */

const { GAME, I18N, LIFT_TYPES, LIFT_ORDER, BUILDINGS, BUILDING_ORDER, INFRASTRUCTURE, EQUIPMENT, SECTORS, STAFF, MARKETING, WEATHER, RESEARCH, RESEARCH_BRANCHES, RESORTS, RESORT_BY_ID, DIFFICULTIES, ALPS_MAP_BOUNDS, t, L: Lx, getLanguage, setLanguage, applyTranslations, fmtMoney, fmtNumber, fmtDuration, fmtRaceTime, isUnlocked } = __data;
const { loadTerrain } = __terrain;
const { World3D, PLZ } = __world3d;
const { Simulation } = __sim;
const { SkiMode } = __ski3d;

/* =====================================================================
   1. DODATNI PREVODI
   ===================================================================== */
const EXTRA_I18N = {
  sl: {
    "ui.blueprints": "Načrti (resnične trase)",
    "ui.build": "Zgradi",
    "ui.from": "od",
    "ui.focus": "Pokaži",
    "ui.lights": "Luči",
    "ui.ski": "Smučaj",
    "ui.chooseRun": "Izberi progo za spust",
    "ui.pickPiste": "Tapni progo, na kateri želiš reflektorje.",
    "ui.saveSlots": "Shranjene igre",
    "ui.slot": "Mesto {n}",
    "ui.empty": "prazno",
    "ui.save": "Shrani",
    "ui.load": "Naloži",
    "ui.export": "Izvozi JSON",
    "ui.import": "Uvozi JSON",
    "ui.imported": "Igra uvožena.",
    "ui.importFail": "Datoteke ni bilo mogoče uvoziti.",
    "ui.loaded": "Igra naložena.",
    "ui.nextLoad": "Velja ob naslednjem nalaganju smučišča.",
    "ui.noImagery": "Satelitski posnetek ni na voljo – uporabljam stiliziran teren.",
    "ui.owned": "Imaš: {n}",
    "ui.noLifts": "Še ni zgrajenih žičnic.",
    "ui.noPistes": "Še ni zgrajenih prog.",
    "ui.goals": "Cilji poglavja",
    "ui.reward": "Nagrada",
    "ui.seasonTitle": "Konec sezone {n}",
    "ui.profit": "Dobiček",
    "ui.revenue": "Prihodki",
    "ui.nightPreview": "Nočni pogled",
    "ui.satellite": "Satelitski teren",
    "ui.stylized": "Stiliziran teren",
    "ui.refund": "Vračilo",
    "ui.coverage": "Pokritost",
    "ui.events": "Dogodki",
    "ui.status": "Stanje",
    "ui.open": "Odprta",
    "ui.closedPiste": "Zaprta",
    "ui.snow": "Sneg",
    "ui.depth": "Globina snega",
    "ui.skiers": "Smučarjev",
    "ui.capacityNow": "Zmogljivost",
    "ui.util": "Zasedenost",
    "ui.sector": "Sektor",
    "ui.upkeep": "Vzdrževanje",
    "ui.chapterIntro": "Poglavje {no}",
    "ui.travelHint": "Preseli se na to smučišče. Napredek trenutnega smučišča ostane shranjen.",
    "ui.groomPlanned": "Nocoj na vrsti za teptanje",
    "ui.best": "Najboljši čas",
    "ui.medal": "Medalja",
    "ui.tapStart": "Tapni ali klikni za začetek",
    "reason.short": "Prekratko.",
    "reason.flat": "Premalo naklona.",
    "reason.terrain": "Teren je na poti – trasa ni izvedljiva.",
    "reason.bounds": "Izven območja smučišča.",
    "reason.water": "Na jezeru ni mogoče graditi.",
    "reason.noLiftAccess": "Proga se mora začeti pri vrhu žičnice ali na drugi progi.",
    "reason.occupied": "Parcela je že zasedena.",
    "reason.exists": "Že zgrajeno.",
    "reason.max": "Največja stopnja je že dosežena.",
    "reason.active": "Že poteka.",
    "reason.previousSector": "Najprej odkleni nižji sektor.",
    "reason.creditLimit": "Kreditni limit je dosežen.",
    "reason.noDebt": "Nimaš dolga.",
    "reason.locked": "Zaklenjeno.",
    "reason.generic": "Ni mogoče.",
    "build.hintLiftTop": "Zdaj tapni zgornjo postajo.",
    "build.hintPlot": "Tapni zeleno parcelo na gori ali v dolini.",
    "build.hintDrawAgain": "Nariši znova ali potrdi.",
    "ui.copy": "Kopiraj",
    "ui.copied": "Kopirano v odložišče.",
    "ui.download": "Prenesi",
    "ui.exportHint": "Kopiraj besedilo ali prenesi datoteko. Shrani ga v datoteko .json za kasnejši uvoz."
  },
  en: {
    "ui.blueprints": "Blueprints (real routes)",
    "ui.build": "Build",
    "ui.from": "from",
    "ui.focus": "Show",
    "ui.lights": "Lights",
    "ui.ski": "Ski",
    "ui.chooseRun": "Choose a run",
    "ui.pickPiste": "Tap the piste you want to floodlight.",
    "ui.saveSlots": "Save slots",
    "ui.slot": "Slot {n}",
    "ui.empty": "empty",
    "ui.save": "Save",
    "ui.load": "Load",
    "ui.export": "Export JSON",
    "ui.import": "Import JSON",
    "ui.imported": "Game imported.",
    "ui.importFail": "The file could not be imported.",
    "ui.loaded": "Game loaded.",
    "ui.nextLoad": "Applies the next time a resort is loaded.",
    "ui.noImagery": "No satellite imagery available – using stylised terrain.",
    "ui.owned": "Owned: {n}",
    "ui.noLifts": "No lifts built yet.",
    "ui.noPistes": "No pistes built yet.",
    "ui.goals": "Chapter goals",
    "ui.reward": "Reward",
    "ui.seasonTitle": "End of season {n}",
    "ui.profit": "Profit",
    "ui.revenue": "Revenue",
    "ui.nightPreview": "Night view",
    "ui.satellite": "Satellite terrain",
    "ui.stylized": "Stylised terrain",
    "ui.refund": "Refund",
    "ui.coverage": "Coverage",
    "ui.events": "Events",
    "ui.status": "Status",
    "ui.open": "Open",
    "ui.closedPiste": "Closed",
    "ui.snow": "Snow",
    "ui.depth": "Snow depth",
    "ui.skiers": "Skiers",
    "ui.capacityNow": "Capacity",
    "ui.util": "Utilisation",
    "ui.sector": "Sector",
    "ui.upkeep": "Upkeep",
    "ui.chapterIntro": "Chapter {no}",
    "ui.travelHint": "Move to this resort. Your current resort's progress stays saved.",
    "ui.groomPlanned": "Scheduled for grooming tonight",
    "ui.best": "Best time",
    "ui.medal": "Medal",
    "ui.tapStart": "Tap or click to start",
    "reason.short": "Too short.",
    "reason.flat": "Not steep enough.",
    "reason.terrain": "The terrain is in the way – this line isn't feasible.",
    "reason.bounds": "Outside the resort area.",
    "reason.water": "You can't build on the lake.",
    "reason.noLiftAccess": "A piste must start at a lift's top station or on another piste.",
    "reason.occupied": "This plot is already taken.",
    "reason.exists": "Already built.",
    "reason.max": "Maximum level reached.",
    "reason.active": "Already running.",
    "reason.previousSector": "Unlock the lower sector first.",
    "reason.creditLimit": "Credit limit reached.",
    "reason.noDebt": "You have no debt.",
    "reason.locked": "Locked.",
    "reason.generic": "Not possible.",
    "build.hintLiftTop": "Now tap the top station.",
    "build.hintPlot": "Tap a green plot on the mountain or in the valley.",
    "build.hintDrawAgain": "Draw again or confirm.",
    "ui.copy": "Copy",
    "ui.copied": "Copied to clipboard.",
    "ui.download": "Download",
    "ui.exportHint": "Copy the text or download the file. Save it as a .json file to import later."
  },
  de: {
    "ui.blueprints": "Pläne (echte Trassen)",
    "ui.build": "Bauen",
    "ui.from": "ab",
    "ui.focus": "Zeigen",
    "ui.lights": "Licht",
    "ui.ski": "Fahren",
    "ui.chooseRun": "Piste für die Abfahrt wählen",
    "ui.pickPiste": "Tippe auf die Piste, die Flutlicht bekommen soll.",
    "ui.saveSlots": "Speicherplätze",
    "ui.slot": "Platz {n}",
    "ui.empty": "leer",
    "ui.save": "Speichern",
    "ui.load": "Laden",
    "ui.export": "JSON exportieren",
    "ui.import": "JSON importieren",
    "ui.imported": "Spielstand importiert.",
    "ui.importFail": "Die Datei konnte nicht importiert werden.",
    "ui.loaded": "Spielstand geladen.",
    "ui.nextLoad": "Gilt beim nächsten Laden eines Skigebiets.",
    "ui.noImagery": "Kein Satellitenbild verfügbar – stilisiertes Gelände.",
    "ui.owned": "Vorhanden: {n}",
    "ui.noLifts": "Noch keine Lifte gebaut.",
    "ui.noPistes": "Noch keine Pisten gebaut.",
    "ui.goals": "Kapitelziele",
    "ui.reward": "Belohnung",
    "ui.seasonTitle": "Ende der Saison {n}",
    "ui.profit": "Gewinn",
    "ui.revenue": "Einnahmen",
    "ui.nightPreview": "Nachtansicht",
    "ui.satellite": "Satellitengelände",
    "ui.stylized": "Stilisiertes Gelände",
    "ui.refund": "Rückerstattung",
    "ui.coverage": "Abdeckung",
    "ui.events": "Events",
    "ui.status": "Status",
    "ui.open": "Geöffnet",
    "ui.closedPiste": "Gesperrt",
    "ui.snow": "Schnee",
    "ui.depth": "Schneehöhe",
    "ui.skiers": "Skifahrer",
    "ui.capacityNow": "Kapazität",
    "ui.util": "Auslastung",
    "ui.sector": "Sektor",
    "ui.upkeep": "Unterhalt",
    "ui.chapterIntro": "Kapitel {no}",
    "ui.travelHint": "In dieses Skigebiet wechseln. Der Fortschritt des aktuellen Gebiets bleibt gespeichert.",
    "ui.groomPlanned": "Heute Nacht zur Präparierung eingeplant",
    "ui.best": "Bestzeit",
    "ui.medal": "Medaille",
    "ui.tapStart": "Tippen oder klicken zum Starten",
    "reason.short": "Zu kurz.",
    "reason.flat": "Zu flach.",
    "reason.terrain": "Das Gelände ist im Weg – die Trasse ist nicht machbar.",
    "reason.bounds": "Außerhalb des Skigebiets.",
    "reason.water": "Auf dem See kann nicht gebaut werden.",
    "reason.noLiftAccess": "Eine Piste muss an einer Bergstation oder auf einer anderen Piste beginnen.",
    "reason.occupied": "Dieses Grundstück ist bereits belegt.",
    "reason.exists": "Bereits gebaut.",
    "reason.max": "Höchste Stufe erreicht.",
    "reason.active": "Läuft bereits.",
    "reason.previousSector": "Schalte zuerst den unteren Sektor frei.",
    "reason.creditLimit": "Kreditlimit erreicht.",
    "reason.noDebt": "Du hast keine Schulden.",
    "reason.locked": "Gesperrt.",
    "reason.generic": "Nicht möglich.",
    "build.hintLiftTop": "Jetzt die Bergstation antippen.",
    "build.hintPlot": "Tippe auf ein grünes Grundstück am Berg oder im Tal.",
    "build.hintDrawAgain": "Neu zeichnen oder bestätigen.",
    "ui.copy": "Kopieren",
    "ui.copied": "In die Zwischenablage kopiert.",
    "ui.download": "Herunterladen",
    "ui.exportHint": "Text kopieren oder Datei herunterladen. Als .json-Datei speichern, um sie später zu importieren."
  }
};

function extendI18n() {
  for (const lang of Object.keys(EXTRA_I18N)) Object.assign(I18N[lang], EXTRA_I18N[lang]);
}

/* =====================================================================
   2. POMOČNIKI
   ===================================================================== */
const $ = (id) => document.getElementById(id);
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const lerp = (a, b, k) => a + (b - a) * k;
const esc = (s) => String(s === undefined || s === null ? "" : s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

/** HTML zamenja le, če se je res spremenil: dotik na gumb v seznamu se ne izgubi */
if (typeof Element !== "undefined") Object.defineProperty(Element.prototype, "html_", { get() { return this._html || ""; }, set(v) { if (this._html === v) return; this._html = v; this.innerHTML = v; } });
let touchBusy = 0;
if (typeof document !== "undefined") { document.addEventListener("pointerdown", () => { touchBusy = Infinity; }, { capture: true, passive: true }); for (const k of ["pointerup", "pointercancel"]) document.addEventListener(k, () => { touchBusy = performance.now() + 350; }, { capture: true, passive: true }); }

function setText(el, value) {
  if (el && el.textContent !== value) el.textContent = value;
}

function setI18n(el, key, vars) {
  if (!el) return;
  el.setAttribute("data-i18n", key);
  setText(el, t(key, vars));
}

function icon(id, cls = "") {
  return `<svg class="${cls}"><use href="#${id}"/></svg>`;
}

function reasonText(res, typeId) {
  if (!res) return t("reason.generic");
  if (res.key) return t(res.key, res.vars);
  switch (res.reason) {
    case "money": return t("build.notEnoughMoney", res.vars || { missing: "" });
    case "level": return t("lift.locked", res.vars || {});
    case "research": return t("lift.lockedResearch", res.vars || {});
    case "requires": return t("research.requires", res.vars || {});
    case "sectorLocked": return t("build.sectorLocked");
    case "tooLong": return t("lift.tooLong", { max: typeId && LIFT_TYPES[typeId] ? fmtNumber(LIFT_TYPES[typeId].maxLength) : "?" });
    case "tooSteep": return t("lift.tooSteep");
    case "badPlacement": return t("bld.badPlacement", res.vars || { where: "" });
    case "carFree": return t("bld.carFree");
    case "noGlacier": return t("sector.noGlacier");
    case "busy": return t("research.busy");
    case "needBlack": return t("mkt.needBlack");
    case "noSlopes": return t("ski.noSlopes");
    default: {
      const k = `reason.${res.reason}`;
      const v = t(k, res.vars);
      return v === k ? t("reason.generic") : v;
    }
  }
}

function haptic(pattern) {
  if (S.settings.haptics && typeof navigator !== "undefined" && navigator.vibrate) navigator.vibrate(pattern);
}

/* =====================================================================
   3. NASTAVITVE
   ===================================================================== */
const DEFAULT_SETTINGS = {
  quality: "auto",
  terrainRes: typeof matchMedia !== "undefined" && matchMedia("(pointer: coarse)").matches ? 384 : 512,
  noOnline: true,
  shadows: true,
  bloom: true,
  ssao: false,
  snowfall: true,
  realData: true,
  plan: true,
  offline: false,
  sound: true,
  haptics: true,
  volume: 70,
  music: 70, sfx: 80, station: "kamin", theme: null,
  layer: "satellite"
};

function loadSettings() {
  try {
    const raw = localStorage.getItem(GAME.settingsKey);
    return Object.assign({}, DEFAULT_SETTINGS, raw ? JSON.parse(raw) : {});
  } catch (e) {
    return { ...DEFAULT_SETTINGS };
  }
}

function saveSettings() {
  try { localStorage.setItem(GAME.settingsKey, JSON.stringify(S.settings)); } catch (e) { /* zasebni način */ }
}

/* =====================================================================
   4. WEB AUDIO SINTETIZATOR
   ===================================================================== */
const midiHz = (m) => 440 * Math.pow(2, (m - 69) / 12);

/* @RADIO@ */

class AlpineAudio {
  constructor() {
    this.ctx = null;
    this.enabled = true;
    this.volume = 0.7;
    this.mode = "build";
    this.night = 0;
    this._step = 0;
    this._melIdx = 4;
    this._lastClack = 0;
  }

  init() {
    if (this.ctx) { this.resume(); return; }
    const AC = typeof window !== "undefined" ? window.AudioContext || window.webkitAudioContext : null;
    if (!AC) return;
    this.session();      // pred zagonom, sicer iPhone zvok igre veže na stikalo za tiho zvonjenje
    let ctx;
    try { ctx = new AC(); } catch (e) { return; }
    this.ctx = ctx;
    this.master = ctx.createGain();
    this.master.gain.value = this.enabled ? this.volume : 0;
    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -16;
    comp.ratio.value = 3;
    this.master.connect(comp);
    this.comp = comp; this.probe = ctx.createAnalyser(); this.probe.fftSize = 2048; comp.connect(this.probe);
    this.route = "ctx"; comp.connect(ctx.destination); if (this.wantRoute === "el") this.setRoute("el");
    this.reverb = ctx.createConvolver();
    this.reverb.buffer = this._impulse(3.4, 2.6);
    const rev = ctx.createGain();
    rev.gain.value = 0.32;
    this.reverb.connect(rev);
    rev.connect(this.master);
    this.music = ctx.createGain();
    this.music.gain.value = 0.3;
    this.music.connect(this.master);
    this.music.connect(this.reverb);
    this.sfx = ctx.createGain();
    this.sfx.gain.value = 0.75;
    this.sfx.connect(this.master);
    this.sfxRev = ctx.createGain();
    this.sfxRev.gain.value = 0.25;
    this.sfx.connect(this.sfxRev);
    this.sfxRev.connect(this.reverb);
    this.amb = ctx.createGain();
    this.amb.gain.value = 0.55;
    this.amb.connect(this.master);
    this.noise = this._noiseBuffer(2.5);
    this.radioOut = ctx.createGain(); this.radioOut.gain.value = 0; this.radioOut.connect(this.master);
    this.radio = new Radio(ctx, this.radioOut, this.reverb); this.station = this.station === undefined ? "kamin" : this.station; this.radio.tune(this.station);
    this.setLevels(this.musicV, this.sfxV);
    this._initWind();
    this._initSki();
    this._initLift();
    this._initParty(); this._initCat();
    this._nextTime = ctx.currentTime + 0.2;
    this._timer = setInterval(() => this._schedule(), 100);
  }

  resume() {
    const c = this.ctx; if (c && c.state !== "running" && c.state !== "closed") c.resume().catch(() => {});      // iPhone pozna še stanje "interrupted" (klic, zaklenjen zaslon)
  }

  session() { try { if (navigator.audioSession && navigator.audioSession.type !== "playback") navigator.audioSession.type = "playback"; } catch (e) { /* */ } }

  /** Pot do zvočnika: neposredno ali prek predvajalnika strani (nekateri telefoni spustijo ven samo to) */
  setRoute(r) {
    const c = this.ctx; this.wantRoute = r; if (!c || r === this.route) return; if (r === "el" && !c.createMediaStreamDestination) return;
    try { this.comp.disconnect(); } catch (e) { /* */ } this.comp.connect(this.probe); if (this._out) { this._out.pause(); this._out.srcObject = null; this._out = null; }
    if (r === "el") { const d = c.createMediaStreamDestination(), a = (this._out = new Audio()); this.comp.connect(d); a.setAttribute("playsinline", ""); a.srcObject = d.stream; a.play().catch(() => {}); } else this.comp.connect(c.destination);
    this.route = r;
  }

  /** Nov predvajalnik, kadar je stari obstal */
  rebuild() {
    const o = this.ctx, r = this.route; if (this._timer) clearInterval(this._timer); if (this._out) { this._out.pause(); this._out = null; }
    for (const k of ["gunN", "crowdG", "crowdF", "crowdP", "sk", "air", "_sndP", "ctx", "dry", "_hT"]) this[k] = null; this.wantRoute = r || this.wantRoute; try { if (o) o.close().catch(() => {}); } catch (e) { /* */ } this.init(); this.resume();
  }

  /** Stanje: ali ura predvajalnika teče in kako glasen je izhod */
  health() {
    const c = this.ctx, n = performance.now(); let db = -99; if (c && this.probe) { const d = (this._pd = this._pd || new Uint8Array(2048)); this.probe.getByteTimeDomainData(d); let s = 0; for (const x of d) s += (x - 128) ** 2; db = 20 * Math.log10(Math.sqrt(s / d.length) / 128 + 1e-5); }
    if (c && (!this._hT || n - this._hT[0] > 400)) { this._mv = this._hT ? c.currentTime > this._hT[1] : c.state === "running"; this._hT = [n, c.currentTime]; }
    const u = navigator.userAgent, dev = (/iP(hone|ad)[^)]*OS (\d+[_\d]*)/.exec(u) || /Android [\d.]+/.exec(u) || /Windows|Mac OS X|Linux/.exec(u) || ["?"])[0].replace(/ CPU.*OS /, " "), br = (/(CriOS|FxiOS|EdgA?|SamsungBrowser|Firefox|Chrome|Version)\/[\d]+/.exec(u) || [""])[0];
    return { state: c ? c.state : "brez", moves: !!(c && c.state === "running" && this._mv !== false), db, route: this.route || "-", snd: !!this.skReal, dev: `${dev} ${br}` };
  }

  testBell() { const c = this.ctx; if (!c) return; this.unlock(); const t = c.currentTime + 0.05; for (const [o, f] of [[0, 1175], [0.28, 1568], [0.56, 1175], [0.84, 1568]]) for (const [m, v] of [[1, 0.5], [2.01, 0.22], [2.98, 0.12]]) { const s = c.createOscillator(), g = c.createGain(); s.frequency.value = f * m; g.gain.setValueAtTime(0.0001, t + o); g.gain.exponentialRampToValueAtTime(v, t + o + 0.008); g.gain.exponentialRampToValueAtTime(0.0001, t + o + 0.7); s.connect(g); g.connect(this.master); s.start(t + o); s.stop(t + o + 0.75); } }
  testEnd() { /* zvonec izzveni sam */ }

  /** Ob vsakem dotiku: brskalnik dovoli zvok šele ob spustu prsta, iPhone ga po prekinitvi znova ustavi */
  unlock() {
    this.session(); if (!this.ctx) this.init(); if (!this.ctx) return; const st = this.ctx.state === "running" && this.health() && this._mv === false; this._stall = st ? (this._stall || 0) + 1 : 0; if (this._stall > 2) { this._stall = 0; this.rebuild(); } this.resume(); if (this._out && this._out.paused) this._out.play().catch(() => {});
    const ios = /iP(hone|ad|od)/.test(navigator.userAgent) || (/Mac/.test(navigator.platform || "") && navigator.maxTouchPoints > 1);
    if (ios && !navigator.audioSession && !this._sil) {      // starejši iPhone: tiha zanka v <audio>, da stikalo za tiho zvonjenje ne utiša igre
      const n = 4000, b = new Uint8Array(44 + n).fill(128), v = new DataView(b.buffer), w = (o, s) => { for (let i = 0; i < s.length; i++) b[o + i] = s.charCodeAt(i); }; w(0, "RIFF"); v.setUint32(4, 36 + n, true); w(8, "WAVEfmt "); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true); v.setUint32(24, 8000, true); v.setUint32(28, 8000, true); v.setUint16(32, 1, true); v.setUint16(34, 8, true); w(36, "data"); v.setUint32(40, n, true);
      const a = (this._sil = new Audio(URL.createObjectURL(new Blob([b], { type: "audio/wav" })))); a.loop = true; a.setAttribute("playsinline", "");
    }
    if (this._sil && this._sil.paused && !document.hidden) this._sil.play().catch(() => {});
  }

  setEnabled(on) {
    this.enabled = !!on;
    if (on) this.unlock(); else if (this._sil) this._sil.pause();
    if (this.ctx) this.master.gain.setTargetAtTime(this.enabled ? this.volume : 0, this.ctx.currentTime, 0.1);
  }

  /** Ločeni jakosti: radio in zvoki gore (0–100) */
  setLevels(music = 70, sfx = 80) {
    this.musicV = music; this.sfxV = sfx; if (!this.ctx) return;
    const t = this.ctx.currentTime, k = sfx / 80; this.sfx.gain.setTargetAtTime(0.75 * k, t, 0.1); if (this.dry) this.dry.gain.setTargetAtTime(1.95 * k, t, 0.1); this.amb.gain.setTargetAtTime(0.55 * k, t, 0.1);
  }

  /** Izbira postaje; null izklopi radio */
  tune(id) {
    this.station = id; if (!this.ctx) return;
    const now = this.ctx.currentTime; if (id) this._noiseBurst(now, 0.42, 1700, 0.5, 0.09);
    this.radio.tune(id); this._nextTime = now + 0.6; this._step = 0;
  }

  setVolume(v) {
    this.volume = clamp(v, 0, 1);
    if (this.ctx && this.enabled) this.master.gain.setTargetAtTime(this.volume, this.ctx.currentTime, 0.1);
  }

  _impulse(seconds, decay) {
    const ctx = this.ctx;
    const len = Math.floor(ctx.sampleRate * seconds);
    const buf = ctx.createBuffer(2, len, ctx.sampleRate);
    for (let c = 0; c < 2; c++) {
      const d = buf.getChannelData(c);
      for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, decay);
    }
    return buf;
  }

  _noiseBuffer(seconds) {
    const ctx = this.ctx;
    const len = Math.floor(ctx.sampleRate * seconds);
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const d = buf.getChannelData(0);
    let b = 0;
    for (let i = 0; i < len; i++) {
      const w = Math.random() * 2 - 1;
      b = 0.97 * b + 0.03 * w; // malo "rožnatega" šuma
      d[i] = w * 0.6 + b * 2.2;
    }
    return buf;
  }

  _noiseSource() {
    const s = this.ctx.createBufferSource();
    s.buffer = this.noise;
    s.loop = true;
    return s;
  }

  /* --- ambient: veter --- */
  _initWind() {
    const ctx = this.ctx;
    const src = this._noiseSource();
    const bp = ctx.createBiquadFilter();
    bp.type = "bandpass";
    bp.frequency.value = 420;
    bp.Q.value = 0.6;
    this.windGain = ctx.createGain();
    this.windGain.gain.value = 0;
    src.connect(bp);
    bp.connect(this.windGain);
    this.windGain.connect(this.amb);
    this.windFilter = bp;
    const src2 = this._noiseSource();
    const hp = ctx.createBiquadFilter();
    hp.type = "bandpass";
    hp.frequency.value = 1800;
    hp.Q.value = 3;
    this.whistleGain = ctx.createGain();
    this.whistleGain.gain.value = 0;
    src2.connect(hp);
    hp.connect(this.whistleGain);
    this.whistleGain.connect(this.amb);
    this.whistleFilter = hp;
    src.start();
    src2.start(ctx.currentTime + 0.37);
  }

  /* --- šumenje smuči --- */
  /* zrnat sneg (drobni poki), hrapavo struženje in mehko drsenje: trije posnetki, ki jih igra meša po hitrosti, robniku in podlagi */
  _snowBuffer(kind) {
    const c = this.ctx, sr = c.sampleRate, n = Math.floor(sr * 3.1), x = Math.floor(sr * 0.1), T = new Float32Array(n + x), R = Math.random; let p = 0, q = 0, e = 0, am = 0.5, to = 0.5, k = 0, r = 0, pk = 0;
    for (let i = 0; i < n + x; i++) {
      const w = R() * 2 - 1; p = 0.985 * p + 0.015 * w; q = 0.86 * q + 0.14 * w;
      if (kind === "grain") { if (R() < 1500 / sr) { e = Math.pow(R(), 3.2) * 1.5; r = Math.exp(-1 / (sr * (0.0004 + R() * 0.0022))); } e *= r; T[i] = w * e + w * 0.1; }
      else if (kind === "scrape") { if (--k <= 0) { to = 0.18 + R() * R() * 1.1; k = Math.floor(sr / (26 + R() * 46)); } am += (to - am) * 0.004; T[i] = (q * 1.7 + w * 0.32) * am; }
      else T[i] = p * 5.5 + q * 0.5;
      pk = Math.max(pk, Math.abs(T[i]));
    }
    const B = c.createBuffer(1, n, sr), d = B.getChannelData(0); let s2 = 0; for (let i = 0; i < n; i++) { const u = i < x ? i / x : 1; d[i] = i < x ? T[i] * Math.sqrt(u) + T[n + i] * Math.sqrt(1 - u) : T[i]; s2 += d[i] * d[i]; }
    const g = 0.2 / Math.sqrt(s2 / n); for (let i = 0; i < n; i++) d[i] = Math.max(-1, Math.min(1, d[i] * g)); return B;
  }

  /** Pravi posnetki (sneg z Zvona, veter, navijači, zvonci); dokler se ne naložijo, igra uporablja izdelani šum */
  async _loadSnd() {
    if (this._sndP) return; this._sndP = true; const c = this.ctx, get = async (n) => { const r = await fetch(`snd/${n}.mp3`); if (!r.ok) throw new Error(n); const b = await r.arrayBuffer(); return new Promise((ok, no) => { const p = c.decodeAudioData(b, ok, no); if (p && p.catch) p.catch(no); }); };
    // del posnetka kot zanka brez šiva (zadnjih x sekund se prelije v začetek)
    const loop = (B, t0, len, x = 0.12) => { const sr = B.sampleRate, n = Math.floor(len * sr), k = Math.floor(x * sr), o = Math.floor(t0 * sr), out = c.createBuffer(B.numberOfChannels, n - k, sr); for (let ch = 0; ch < B.numberOfChannels; ch++) { const S = B.getChannelData(ch), D = out.getChannelData(ch); for (let i = 0; i < n - k; i++) { const u = i / k; D[i] = i < k ? S[o + i] * Math.sqrt(u) + S[o + n - k + i] * Math.sqrt(1 - u) : S[o + i]; } } return out; };
    const part = (B, t0, len) => { const sr = B.sampleRate, n = Math.floor(len * sr), o = Math.floor(t0 * sr), out = c.createBuffer(1, n, sr); out.getChannelData(0).set(B.getChannelData(0).subarray(o, o + n)); return out; };
    const tryGet = async (n, f) => { try { f(await get(n)); } catch (e) { /* brez posnetka ostane izdelani zvok */ } };
    await tryGet("ski", (B) => { const L = loop(B, 0.12, 6.2); this.snd.turns = [[6.57, 0.74], [7.43, 0.8], [8.35, 0.5], [8.97, 0.62], [9.71, 0.5]].map(([o, l]) => part(B, o, l + 0.06)); this._skiLayers({ real: L, scrape: this._snowBuffer("scrape") }); });
    await tryGet("wind", (B) => this._airLayers(loop(B, 0.1, 7.9, 0.4)));
    await tryGet("crowd", (B) => { const g = this.crowdG = c.createGain(), p = this.crowdP = c.createStereoPanner ? c.createStereoPanner() : c.createGain(), f = this.crowdF = c.createBiquadFilter(), s = c.createBufferSource(); f.type = "lowpass"; f.frequency.value = 2500; g.gain.value = 0; s.buffer = loop(B, 0.1, 6.9, 0.4); s.loop = true; s.connect(f); f.connect(g); g.connect(p); p.connect(this.dry); s.start(); });
    await tryGet("bells", (B) => { this.snd.bells = [0.05, 1.65, 3.25].map((o) => part(B, o, 1.5)); });
  }

  /** Plasti smuči. Dve smučki sta dve neodvisni zanki, vsaka malo na svojo stran */
  _skiLayers(B) {
    const c = this.ctx, out = this.skiOut; if (this.sk) for (const k in this.sk) { try { this.sk[k].s.stop(); } catch (e) { /* */ } this.sk[k].g.disconnect(); }
    const real = !!B.real, R = B.real || B.grain, G = B.real || B.glide, L = (buf, type, f, Q, pan = 0) => { const s = c.createBufferSource(), F = c.createBiquadFilter(), g = c.createGain(); s.buffer = buf; s.loop = true; F.type = type; F.frequency.value = f; F.Q.value = Q; g.gain.value = 0; s.connect(F); F.connect(g); if (pan && c.createStereoPanner) { const p = c.createStereoPanner(); p.pan.value = pan; g.connect(p); p.connect(out); } else g.connect(out); s.start(c.currentTime, Math.random() * 2); return { s, F, g }; };
    this.sk = { real: { s: { stop() {} }, g: c.createGain() }, glide: L(G, "lowpass", 500, 0.5), hiss: L(R, "highpass", 3400, 0.4), carveL: L(R, "bandpass", 2100, 0.42, -0.45), carveR: L(R, "bandpass", 2300, 0.42, 0.45), body: L(R, "bandpass", 380, 0.7), skid: L(R, "bandpass", 1100, 0.3), chat: L(B.scrape, "bandpass", 640, 0.6), ice: L(R, "bandpass", 5200, 1.6) }; this.skReal = real;
    // drget robnikov pri drsenju postrani: hrapava zanka trese glasnost struženja
    const m = c.createBufferSource(), mg = this.skTrem = c.createGain(), lp = c.createBiquadFilter(); lp.type = "lowpass"; lp.frequency.value = 46; m.buffer = B.scrape; m.loop = true; mg.gain.value = 0; m.connect(lp); lp.connect(mg); mg.connect(this.sk.skid.g.gain); m.start();
  }

  /** Veter ob čeladi: globoko bobnenje, šum in tanek pisk visoke hitrosti */
  _airLayers(B) {
    const c = this.ctx, L = (type, f, Q) => { const s = c.createBufferSource(), F = c.createBiquadFilter(), g = c.createGain(); s.buffer = B; s.loop = true; F.type = type; F.frequency.value = f; F.Q.value = Q; g.gain.value = 0; s.connect(F); F.connect(g); g.connect(this.airPan); s.start(c.currentTime, Math.random() * 3); return { s, F, g }; };
    this.air = { low: L("lowpass", 260, 0.6), mid: L("bandpass", 800, 0.45), high: L("highpass", 2600, 0.5) };
  }

  _initSki() {
    const c = this.ctx, P = () => (c.createStereoPanner ? c.createStereoPanner() : c.createGain()); this.snd = { turns: [], bells: [] };
    this.dry = c.createGain(); this.dry.gain.value = this.sfx.gain.value * 2.6; this.dry.connect(this.master);      // brez dolgega odmeva: na odprtem snegu ga ni
    const out = this.skiOut = c.createGain(), pan = this.skiPan = P(); out.gain.value = 1.12; out.connect(pan); pan.connect(this.dry); this.airPan = P(); this.airPan.connect(this.dry);
    { const D = c.createDelay(0.2), fb = c.createGain(), lp = c.createBiquadFilter(); D.delayTime.value = 0.047; fb.gain.value = 0.52; lp.type = "lowpass"; lp.frequency.value = 2600; this.skiEcho = c.createGain(); this.skiEcho.gain.value = 0; out.connect(this.skiEcho); this.skiEcho.connect(D); D.connect(lp); lp.connect(fb); fb.connect(D); lp.connect(this.dry); }      // odmev v tunelu
    this._skiLayers({ grain: this._snowBuffer("grain"), scrape: this._snowBuffer("scrape"), glide: this._snowBuffer("glide") });
  }

  /** En sam posnetek: zavoj, zvonec … */
  _shot(buf, vol, rate = 1, pan = 0, f = 0, type = "lowpass", when = 0) {
    if (!buf || !this.ctx) return; const c = this.ctx, s = c.createBufferSource(), g = c.createGain(), t = c.currentTime + when; let n = s; s.buffer = buf; s.playbackRate.value = rate; if (f) { const F = c.createBiquadFilter(); F.type = type; F.frequency.value = f; n.connect(F); n = F; } n.connect(g); g.gain.value = vol; if (pan && c.createStereoPanner) { const p = c.createStereoPanner(); p.pan.value = clamp(pan, -1, 1); g.connect(p); p.connect(this.dry); } else g.connect(this.dry); s.start(t);
  }

  /** Švist mimo vratc, mreže ali stebra */
  whoosh(speed, pan, near = 1) {
    if (!this.ctx || !this.enabled || speed < 7) return; const c = this.ctx, t = c.currentTime, s = this._noiseSource(), F = c.createBiquadFilter(), g = c.createGain(), d = clamp(5.5 / speed, 0.16, 0.5), v = clamp(speed / 30, 0, 1) ** 1.4 * 0.42 * near; F.type = "bandpass"; F.Q.value = 0.8; F.frequency.setValueAtTime(1500 + speed * 26, t); F.frequency.exponentialRampToValueAtTime(420 + speed * 6, t + d * 1.5); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(Math.max(0.001, v), t + d * 0.42); g.gain.exponentialRampToValueAtTime(0.0001, t + d * 1.6); s.connect(F); F.connect(g); if (c.createStereoPanner) { const p = c.createStereoPanner(); p.pan.setValueAtTime(clamp(pan * 0.5, -1, 1), t); p.pan.linearRampToValueAtTime(clamp(pan, -1, 1), t + d * 1.2); g.connect(p); p.connect(this.dry); } else g.connect(this.dry); s.start(t, Math.random() * 2); s.stop(t + d * 1.7);
  }

  /** Smuči na snegu: drsenje, rez robnika, struženje postrani, led in pršič */
  _skiMix(info, now, speed, on) {
    const K = this.sk, set = (l, v, f, r, tc = 0.045) => { l.g.gain.setTargetAtTime(v, now, on ? tc : 0.04); if (f) l.F.frequency.setTargetAtTime(f, now, 0.06); if (r) l.s.playbackRate.setTargetAtTime(r, now, 0.08); };
    if (this.skiEcho) this.skiEcho.gain.setTargetAtTime((info.skiTunnel || 0) * 0.85, now, 0.06);
    const turn = info.skiTurn || 0; if (this.skiPan.pan) this.skiPan.pan.setTargetAtTime(clamp(-turn * 0.24, -0.24, 0.24), now, 0.08);
    if (!on) { for (const k in K) if (K[k].F) set(K[k], 0); this.skTrem.gain.setTargetAtTime(0, now, 0.03); return; }
    const sp = clamp(speed / 26, 0, 1.2), roll = clamp(speed / 4, 0, 1), ice = info.skiIce || 0, force = clamp((info.skiG || 0) / 11, 0, 1.3), edge = clamp((info.skiEdge || 0) * 0.75 + force * 0.65, 0, 1.35), skid = clamp((info.skiSkid || 0) * 1.3 + (info.skiBrake ? 0.8 * roll : 0), 0, 1.3), soft = info.skiPowder ? 1 : 0, hard = 1 - soft * 0.82, rate = 0.72 + sp * 0.36, l = clamp(0.62 + turn * 0.5, 0.25, 1), r = clamp(0.62 - turn * 0.5, 0.25, 1);
    const cut = roll * hard * Math.pow(edge, 1.15) * (0.22 + sp * 1.2) * (1 - 0.45 * clamp(skid, 0, 1)), f = 1500 + edge * 1500 + speed * 24 + ice * 700;
    set(K.glide, roll * (0.12 + sp * 0.42 + soft * 0.5), 240 + speed * 22 + soft * 260, 0.55 + sp * 0.3);
    set(K.hiss, roll * hard * (0.03 + sp * 0.17), 3000 + speed * 45, rate);
    set(K.carveL, cut * l, f, rate * (0.95 + edge * 0.16)); set(K.carveR, cut * r, f * 1.12, rate * (1 + edge * 0.16));      // skiTurn > 0 je zavoj v desno; zunanja smučka nosi več in se bolj sliši
    set(K.body, roll * hard * (edge * 0.55 + skid * 0.5) * (0.2 + sp), 280 + speed * 7 + edge * 90, 0.7 + sp * 0.25);
    const sv = roll * (1 - soft * 0.5) * skid * (0.35 + sp * 1.1); set(K.skid, sv, (soft ? 520 : 850) + speed * 18 + ice * 900, 0.8 + sp * 0.3); this.skTrem.gain.setTargetAtTime(sv * hard * 3.2, now, 0.05);
    set(K.chat, roll * hard * (skid * 0.55 + clamp(edge - 0.75, 0, 1) * 0.5) * (0.2 + sp * 0.8), 520 + speed * 10, 0.8 + sp * 0.6);
    set(K.ice, roll * ice * (edge * 0.5 + skid * 0.8) * (0.3 + sp), 4600 + edge * 1500, 1 + sp * 0.3);
  }

  /** Veter ob čeladi raste s kvadratom hitrosti; v preži je bolj piskajoč in tišji, pokonci in v zraku glasnejši */
  _airMix(info, now, speed, ski) {
    const A = this.air; if (!A) return; const v = ski ? clamp(speed / 30, 0, 1.2) : 0, tuck = info.skiTuck ? 1 : 0, up = 1 + (info.onGround ? 0 : 0.35) - tuck * 0.22, tn = 1 - 0.6 * (info.skiTunnel || 0), gust = 1 + 0.16 * Math.sin(now * 1.7) + 0.1 * Math.sin(now * 4.3 + 1), set = (l, g, f) => { l.g.gain.setTargetAtTime(g, now, 0.12); l.F.frequency.setTargetAtTime(f, now, 0.15); };
    set(A.low, v * v * 1.5 * up * gust * tn, 170 + speed * 9); set(A.mid, Math.pow(v, 2.2) * 1.15 * up * gust * tn, 480 + speed * 26 + tuck * 180); set(A.high, Math.pow(v, 3) * (0.7 + tuck * 0.35) * tn, 2300 + speed * 50);
    if (this.airPan.pan) this.airPan.pan.setTargetAtTime(clamp((info.skiTurn || 0) * 0.3, -0.3, 0.3), now, 0.2);
  }

  /** Snežni top ob progi: brnenje ventilatorja in sikanje vode */
  gun(c, now) {
    if (!this.dry || !this._sndP) return; const k = c ? c.k : 0; if (!this.gunN) { if (k < 0.02) return; const C = this.ctx, g = C.createGain(), p = C.createStereoPanner ? C.createStereoPanner() : C.createGain(), N = (type, f, Q, v) => { const s = this._noiseSource(), F = C.createBiquadFilter(), G = C.createGain(); s.loop = true; F.type = type; F.frequency.value = f; F.Q.value = Q; G.gain.value = v; s.connect(F); F.connect(G); G.connect(g); s.start(C.currentTime, Math.random() * 2); }; g.gain.value = 0; N("bandpass", 330, 0.8, 0.8); N("highpass", 3600, 0.4, 0.16); for (const [f, v] of [[98, 0.16], [196, 0.09], [294, 0.05]]) { const o = C.createOscillator(), G = C.createGain(); o.type = "triangle"; o.frequency.value = f; G.gain.value = v; o.connect(G); G.connect(g); o.start(); } g.connect(p); p.connect(this.dry); this.gunN = { g, p }; }
    this.gunN.g.gain.setTargetAtTime(k > 0.03 ? k * 1.45 : 0, now, 0.12); if (this.gunN.p.pan) this.gunN.p.pan.setTargetAtTime(c ? c.pan : 0, now, 0.1);
  }

  /** Navijači: c = { k: 0–1 bližina, pan } */
  crowd(c, now) {
    const k = c ? c.k : 0; if (!this.crowdG) return; this.crowdG.gain.setTargetAtTime(k * (0.85 + 0.15 * Math.sin(now * 1.3)), now, 0.25); this.crowdF.frequency.setTargetAtTime(900 + 4200 * k, now, 0.25); if (this.crowdP.pan) this.crowdP.pan.setTargetAtTime(clamp(c ? c.pan : 0, -0.8, 0.8), now, 0.2);
    if (k > 0.1 && this.snd.bells.length && now > (this._bellT || 0)) { this._bellT = now + 0.35 + Math.random() * (1.7 - k); this._shot(this.snd.bells[Math.floor(Math.random() * 3)], 0.05 + 0.3 * k * (0.5 + Math.random() * 0.5), 0.9 + Math.random() * 0.25, (c.pan || 0) + Math.random() * 0.8 - 0.4, 1400 + 5000 * k); }
  }

  /* --- brnenje žičnic --- */
  _initLift() {
    const ctx = this.ctx;
    const osc = ctx.createOscillator();
    osc.type = "sawtooth";
    osc.frequency.value = 46;
    const osc2 = ctx.createOscillator();
    osc2.type = "sine";
    osc2.frequency.value = 92.5;
    const lp = ctx.createBiquadFilter();
    lp.type = "lowpass";
    lp.frequency.value = 170;
    this.liftGain = ctx.createGain();
    this.liftGain.gain.value = 0;
    osc.connect(lp);
    osc2.connect(lp);
    lp.connect(this.liftGain);
    this.liftGain.connect(this.amb);
    osc.start();
    osc2.start();
  }

  /* --- ratrak: dizel, gosenice, freza --- */
  _initCat() {
    const c = this.ctx, g = (this.catGain = c.createGain()), lp = (this.catLp = c.createBiquadFilter()); g.gain.value = 0; lp.type = "lowpass"; lp.frequency.value = 260; lp.connect(g); g.connect(this.sfx);
    this.catO = [["sawtooth", 1, 0.5], ["square", 0.5, 0.32], ["sawtooth", 1.51, 0.2]].map(([ty, m, v]) => { const o = c.createOscillator(), q = c.createGain(); o.type = ty; o.frequency.value = 40 * m; q.gain.value = v; o.connect(q); q.connect(lp); o.start(); return [o, m]; });
    const trem = c.createOscillator(), tg = c.createGain(); trem.frequency.value = 13; tg.gain.value = 0.0; trem.connect(tg); tg.connect(g.gain); trem.start(); this.catTr = [trem, tg];
    const n = this._noiseSource(), bp = c.createBiquadFilter(); bp.type = "bandpass"; bp.frequency.value = 780; bp.Q.value = 0.7; this.catTill = c.createGain(); this.catTill.gain.value = 0; n.connect(bp); bp.connect(this.catTill); this.catTill.connect(this.sfx); n.start();
  }
  _cat(k) {
    const T = this.ctx.currentTime, on = !!k; if (!on && !this._catOn) return; this._catOn = on; const v = on ? k.v : 0, f = 33 + v * 4.2 + Math.max(0, on ? k.load : 0) * 26;
    for (const [o, m] of this.catO) o.frequency.setTargetAtTime(f * m, T, 0.25); this.catLp.frequency.setTargetAtTime(210 + v * 55, T, 0.3); this.catGain.gain.setTargetAtTime(on ? 0.16 : 0, T, 0.2); this.catTr[0].frequency.setTargetAtTime(4 + v * 3.2, T, 0.2); this.catTr[1].gain.setTargetAtTime(on ? 0.02 + v * 0.004 : 0, T, 0.2); this.catTill.gain.setTargetAtTime(on && k.down ? 0.05 + v * 0.007 : 0, T, 0.15);
  }

  /* --- glasba: sproščujoča alpska --- */
  _schedule() {
    if (!this.ctx || this.ctx.state !== "running") return;
    if (this.station !== "mir") { if (this.radio.run(document.hidden ? 1.6 : 0.6) && this.onSong) this.onSong(this.radio.cur); return; }
    const night = this.night > 0.5;
    const tempo = night ? 62 : 74;
    const eighth = 60 / tempo / 2;
    while (this._nextTime < this.ctx.currentTime + 0.6) {
      this._playStep(this._step, this._nextTime, eighth, night);
      this._nextTime += eighth;
      this._step++;
    }
  }

  _playStep(step, time, eighth, night) {
    const day = [[50, 62, 66, 69], [47, 62, 66, 71], [43, 62, 67, 71], [45, 61, 64, 69]];
    const nightP = [[47, 59, 62, 66], [43, 59, 62, 67], [50, 57, 62, 66], [45, 57, 61, 64]];
    const prog = night ? nightP : day;
    const bar = Math.floor(step / 8) % prog.length;
    const inBar = step % 8;
    const chord = prog[bar];
    const barDur = eighth * 8;
    if (this.mode === "ski" && Math.random() < 0.5 && inBar !== 0) return; // med smučanjem redkeje
    if (inBar === 0) {
      this._pad(time, chord.slice(1).map(midiHz), barDur * 1.05, night ? 0.05 : 0.06);
      this._bass(time, midiHz(chord[0] - 12), eighth * 3.5, 0.11);
      if (!night && Math.random() < 0.18) this._cowbell(time + eighth * (1 + Math.floor(Math.random() * 6)));
    }
    if (inBar === 4) this._bass(time, midiHz(chord[0] - 12 + (Math.random() < 0.5 ? 7 : 0)), eighth * 3, 0.08);
    // melodija (citre/brenkanje) v pentatoniki D
    const scale = [57, 59, 62, 64, 66, 69, 71, 74, 76, 78, 81];
    const p = night ? 0.28 : inBar % 2 === 0 ? 0.62 : 0.32;
    if (Math.random() < p) {
      this._melIdx = clamp(this._melIdx + Math.round((Math.random() - 0.5) * 4), 1, scale.length - 1);
      let note = scale[this._melIdx];
      if (inBar === 0) {
        // na prvo dobo raje akordni ton
        const tones = chord.slice(1).map((m) => m + 12);
        note = tones.reduce((a, b) => (Math.abs(b - note) < Math.abs(a - note) ? b : a));
      }
      this._pluck(time, midiHz(note), night ? 0.05 : 0.075);
      // "jodel" skok
      if (!night && Math.random() < 0.06) this._pluck(time + eighth * 0.5, midiHz(note + 12), 0.05);
    }
  }

  /* --- Na Plaži: après-ski ritem (128 bpm), glasnost in ostrina po razdalji --- */
  _initParty() {
    const ctx = this.ctx;
    this.pLp = ctx.createBiquadFilter(); this.pLp.type = "lowpass"; this.pLp.frequency.value = 300;
    this.pGain = ctx.createGain(); this.pGain.gain.value = 0;
    this.pLp.connect(this.pGain); this.pGain.connect(this.master);
    const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain(), lfo = ctx.createOscillator(), lg = ctx.createGain();
    s.buffer = this.noise; s.loop = true; f.type = "bandpass"; f.frequency.value = 620; f.Q.value = 0.8; g.gain.value = 0.16; lfo.frequency.value = 0.37; lg.gain.value = 0.05;
    s.connect(f); f.connect(g); g.connect(this.pLp); lfo.connect(lg); lg.connect(g.gain); s.start(); lfo.start();
    this.partyV = 0; this._pStep = 0; this._pNext = 0;
  }

  _pTone(time, f, dur, vol, type, cut) {
    const ctx = this.ctx, o = ctx.createOscillator(), g = ctx.createGain(), l = ctx.createBiquadFilter();
    o.type = type; o.frequency.value = f; l.type = "lowpass"; l.frequency.value = cut;
    this._env(g, time, 0.008, vol, dur); o.connect(l); l.connect(g); g.connect(this.pLp); o.start(time); o.stop(time + dur + 0.05);
  }

  _pNoise(time, dur, freq, vol) {
    const ctx = this.ctx, s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
    s.buffer = this.noise; f.type = "highpass"; f.frequency.value = freq; this._env(g, time, 0.002, vol, dur);
    s.connect(f); f.connect(g); g.connect(this.pLp); s.start(time, Math.random()); s.stop(time + dur + 0.03);
  }

  _party(v) {
    const ctx = this.ctx, now = ctx.currentTime, E = 60 / 128 / 2;
    this.partyV = v;
    this.pGain.gain.setTargetAtTime(v * 0.6, now, 0.25);
    this.pLp.frequency.setTargetAtTime(260 + Math.pow(v, 1.6) * 11000, now, 0.25);
    if (v < 0.012) { this._pNext = 0; return; }
    if (this._pNext < now) this._pNext = now + 0.05;
    while (this._pNext < now + 0.35) {
      const s = this._pStep++ % 128, T = this._pNext, b = s % 8, bar = (s >> 3) % 8, brk = s >= 112; this._pNext += E;
      const root = [43, 43, 48, 48, 50, 50, 43, 50][bar], minor = [0, 4, 7];
      if (b % 2 === 0 && !brk) {
        const o = ctx.createOscillator(), g = ctx.createGain(); o.frequency.setValueAtTime(150, T); o.frequency.exponentialRampToValueAtTime(44, T + 0.13); this._env(g, T, 0.002, 0.75, 0.22); o.connect(g); g.connect(this.pLp); o.start(T); o.stop(T + 0.3);
        this._pTone(T, midiHz(root - 12 + (b % 4 ? 7 : 0)), 0.2, 0.34, "triangle", 500);
        if (this.sunK) { const q = [12, 16, 19, 16, 14, 16, 12, 7, 12, 14, 16, 19, 21, 19, 16, 14][((s >> 1) + (s >> 5) * 4) % 16]; this._pTone(T, midiHz(root + 12 + q), 0.17, 0.085 * this.sunK, "square", 2600); this._pTone(T, midiHz(root + 24 + q), 0.12, 0.03 * this.sunK, "sawtooth", 3800); }
      } else {
        this._pNoise(T, 0.05, 7000, 0.16);
        for (const m of minor) this._pTone(T, midiHz(root + 12 + m), 0.13, 0.075, "sawtooth", 2300);   // harmonika na lahko dobo
      }
      if (b === 2 || b === 6) this._pNoise(T, 0.12, 1700, 0.24);
      if (brk && b % 2 === 0) this._pNoise(T, 0.1, 1400, 0.1 + (s - 112) * 0.014);
      const mel = [7, -1, 9, 7, 4, -1, 2, 4, 7, 7, 9, 11, 12, -1, 11, 9, 7, -1, 4, 2, 4, 7, -1, 2, 0, -1, 2, 4, 2, -1, -1, -1][(s >> 0) % 32];
      if (s >= 32 && mel >= 0) this._pTone(T, midiHz(67 + mel), E * 1.5, 0.085, "square", 2600);
    }
  }

  _env(g, time, attack, peak, decay) {
    g.gain.setValueAtTime(0.0001, time);
    g.gain.linearRampToValueAtTime(peak, time + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, time + attack + decay);
  }

  _pad(time, freqs, dur, vol) {
    const ctx = this.ctx;
    const lp = ctx.createBiquadFilter();
    lp.type = "lowpass";
    lp.frequency.value = 1100;
    lp.connect(this.music);
    for (const f of freqs) {
      for (const [type, det] of [["triangle", -6], ["sine", 7]]) {
        const o = ctx.createOscillator();
        o.type = type;
        o.frequency.value = f;
        o.detune.value = det;
        const g = ctx.createGain();
        g.gain.setValueAtTime(0.0001, time);
        g.gain.linearRampToValueAtTime(vol, time + 1.2);
        g.gain.setValueAtTime(vol, time + dur - 0.6);
        g.gain.exponentialRampToValueAtTime(0.0001, time + dur + 1.6);
        o.connect(g);
        g.connect(lp);
        o.start(time);
        o.stop(time + dur + 1.7);
      }
    }
  }

  _bass(time, f, dur, vol) {
    const o = this.ctx.createOscillator();
    o.type = "sine";
    o.frequency.value = f;
    const g = this.ctx.createGain();
    this._env(g, time, 0.03, vol, dur);
    o.connect(g);
    g.connect(this.music);
    o.start(time);
    o.stop(time + dur + 0.1);
  }

  _pluck(time, f, vol) {
    const ctx = this.ctx;
    const o1 = ctx.createOscillator();
    o1.type = "triangle";
    o1.frequency.value = f;
    const o2 = ctx.createOscillator();
    o2.type = "sine";
    o2.frequency.value = f * 2.003;
    const lp = ctx.createBiquadFilter();
    lp.type = "lowpass";
    lp.frequency.setValueAtTime(3200, time);
    lp.frequency.exponentialRampToValueAtTime(700, time + 0.9);
    const g = ctx.createGain();
    this._env(g, time, 0.004, vol, 1.3);
    const g2 = ctx.createGain();
    g2.gain.value = 0.35;
    o1.connect(lp);
    o2.connect(g2);
    g2.connect(lp);
    lp.connect(g);
    g.connect(this.music);
    o1.start(time);
    o2.start(time);
    o1.stop(time + 1.4);
    o2.stop(time + 1.4);
  }

  _cowbell(time) {
    const ctx = this.ctx;
    const base = 560 + Math.random() * 320;
    const pan = ctx.createStereoPanner ? ctx.createStereoPanner() : null;
    const out = ctx.createGain();
    out.gain.value = 0.03;
    if (pan) { pan.pan.value = Math.random() * 1.6 - 0.8; out.connect(pan); pan.connect(this.music); } else out.connect(this.music);
    for (const [mult, dec] of [[1, 0.9], [2.32, 0.6], [4.25, 0.35], [6.63, 0.2]]) {
      const o = ctx.createOscillator();
      o.type = "sine";
      o.frequency.value = base * mult;
      const g = ctx.createGain();
      this._env(g, time, 0.002, 1 / mult, dec);
      o.connect(g);
      g.connect(out);
      o.start(time);
      o.stop(time + dec + 0.05);
    }
  }

  /* --- zvočni učinki --- */
  _noiseBurst(time, dur, freq, q, vol, type = "bandpass") {
    const ctx = this.ctx;
    const src = ctx.createBufferSource();
    src.buffer = this.noise;
    const f = ctx.createBiquadFilter();
    f.type = type;
    f.frequency.value = freq;
    f.Q.value = q;
    const g = ctx.createGain();
    this._env(g, time, 0.005, vol, dur);
    src.connect(f);
    f.connect(g);
    g.connect(this.sfx);
    src.start(time, Math.random() * 1.5);
    src.stop(time + dur + 0.05);
  }

  _tone(time, f, dur, vol, type = "sine", f2) {
    const o = this.ctx.createOscillator();
    o.type = type;
    o.frequency.setValueAtTime(f, time);
    if (f2) o.frequency.exponentialRampToValueAtTime(f2, time + dur);
    const g = this.ctx.createGain();
    this._env(g, time, 0.006, vol, dur);
    o.connect(g);
    g.connect(this.sfx);
    o.start(time);
    o.stop(time + dur + 0.05);
  }

  play(name) {
    if (!this.ctx || !this.enabled) return;
    const now = this.ctx.currentTime + 0.01;
    switch (name) {
      case "click": this._noiseBurst(now, 0.025, 2600, 1.6, 0.16); this._tone(now, 520, 0.05, 0.07, "triangle", 330); break;
      case "open": this._noiseBurst(now, 0.16, 1500, 0.7, 0.07); this._tone(now, 392, 0.09, 0.05, "triangle", 587); break;
      case "build":
        for (let i = 0; i < 3; i++) this._noiseBurst(now + i * 0.11, 0.07, 700 + i * 120, 2.5, 0.35, "bandpass");
        this._tone(now + 0.36, 660, 0.25, 0.12, "triangle");
        this._tone(now + 0.48, 990, 0.4, 0.12, "triangle");
        break;
      case "demolish":
        this._noiseBurst(now, 0.6, 300, 0.8, 0.45, "lowpass");
        this._tone(now, 120, 0.5, 0.15, "sine", 50);
        break;
      case "error": this._tone(now, 150, 0.25, 0.12, "sawtooth", 110); break;
      case "coin": this._tone(now, 1320, 0.12, 0.08, "square"); this._tone(now + 0.07, 1760, 0.22, 0.08, "square"); break;
      case "cash":
        for (let i = 0; i < 6; i++) this._tone(now + i * 0.06, 1400 + Math.random() * 900, 0.12, 0.05, "triangle");
        break;
      case "chime":
        [0, 4, 7, 12].forEach((s, i) => this._tone(now + i * 0.09, midiHz(74 + s), 0.9, 0.08, "sine"));
        break;
      case "fanfare":
        [0, 4, 7, 12, 16].forEach((s, i) => this._tone(now + i * 0.12, midiHz(62 + s), 0.5, 0.1, "triangle"));
        this._tone(now + 0.7, midiHz(74), 1.2, 0.1, "triangle");
        break;
      case "bell": case "bells":   // zvon: delni toni pravega zvona, "bells" zazvoni trikrat
        for (let i = 0; i < (name === "bells" ? 3 : 1); i++) for (const [m, v, d] of [[0.5, 0.05, 3.2], [1, 0.075, 2.4], [1.19, 0.05, 1.9], [1.5, 0.03, 1.4], [2, 0.06, 1.2], [2.67, 0.025, 0.7], [4.1, 0.015, 0.35]]) this._tone(now + i * 0.62, 523 * m, d, v);
        break;
      case "trick": this._tone(now, 600, 0.25, 0.08, "triangle", 1400); break;
      case "breath": this._noiseBurst(now, 0.42, 1150, 0.9, 0.05); this._noiseBurst(now + 0.5, 0.3, 700, 0.9, 0.025); break;
      case "tired": this._noiseBurst(now, 0.5, 900, 0.8, 0.12); this._tone(now, 330, 0.4, 0.06, "sine", 220); break;
      case "order": this._tone(now, 1560, 0.35, 0.05, "sine"); this._tone(now + 0.07, 2090, 0.3, 0.04, "sine"); break;
      case "fed": this._tone(now, 523, 0.2, 0.07, "triangle"); this._tone(now + 0.11, 659, 0.2, 0.07, "triangle"); this._tone(now + 0.22, 784, 0.35, 0.08, "triangle"); break;
      case "turn": { const v = this.turnV || 0, T = this.snd.turns; if (T.length) { const k = v > 13 ? Math.floor(Math.random() * 2) : 2 + Math.floor(Math.random() * 3); this._shot(T[k], (0.18 + 0.85 * clamp(v / 26, 0, 1)) * (k < 2 ? 1 : 0.8), 0.86 + v * 0.008 + Math.random() * 0.12, (this.turnP || 0) * 0.35); } else this._noiseBurst(now, 0.2 + Math.random() * 0.08, 1500 + Math.random() * 700, 0.7, 0.1 + 0.12 * clamp(v / 20, 0, 1)); break; }
      case "beep": this._tone(now, 880, 0.15, 0.62, "sine"); this._tone(now, 1760, 0.1, 0.12, "sine"); break;
      case "beepGo": this._tone(now, 1318, 0.62, 0.7, "sine"); this._tone(now, 2637, 0.45, 0.14, "sine"); this._noiseBurst(now + 0.02, 0.05, 2400, 2, 0.6); if (this.snd.turns.length) for (let i = 0; i < 4; i++) { this._shot(this.snd.turns[2 + (i % 3)], 0.6 - i * 0.08, 1.25 + (i % 2) * 0.1, i % 2 ? 0.4 : -0.4, 0, "lowpass", 0.12 + i * 0.36); this._noiseBurst(now + 0.14 + i * 0.36, 0.05, 900, 1.5, 0.2 - i * 0.03); } break;
      case "gatehit": this._noiseBurst(now, 0.1, 950, 0.7, 2.4); this._noiseBurst(now + 0.05, 0.18, 2100, 0.6, 0.9); this._tone(now, 190, 0.12, 0.8, "triangle", 80); break;
      case "land": { const h = clamp((this.landV || 0.4), 0.15, 1.2);
        this._tone(now, 88, 0.2, 0.35 + 0.6 * h, "sine", 40); this._noiseBurst(now, 0.14, 420, 0.7, 0.9 * h, "lowpass"); this._shot(this.snd.turns[1], 0.95 * h, 0.8, 0, 3400); if (!this.snd.turns.length) this._noiseBurst(now, 0.25, 900, 0.7, 0.25);
        break; }
      case "crash":
        this._noiseBurst(now, 0.7, 500, 0.6, 1.1, "lowpass"); this._tone(now, 80, 0.5, 0.8, "sine", 35);
        for (let i = 0; i < 5; i++) { this._shot(this.snd.turns[i % 2], 1.1 - i * 0.18, 0.6 + Math.random() * 0.3, Math.random() * 1.2 - 0.6, 2600, "lowpass", i * 0.19 + Math.random() * 0.06); if (i) this._tone(now + i * 0.21, 95 - i * 8, 0.12, 0.2 - i * 0.03, "sine", 45); } this._noiseBurst(now + 0.16, 0.06, 1700, 3, 0.24); this._noiseBurst(now + 0.41, 0.05, 2300, 3, 0.16);
        break;
      case "heli": {
        const ctx = this.ctx;
        const src = ctx.createBufferSource();
        src.buffer = this.noise;
        src.loop = true;
        const lp = ctx.createBiquadFilter();
        lp.type = "lowpass";
        lp.frequency.value = 380;
        const g = ctx.createGain();
        g.gain.value = 0;
        const lfo = ctx.createOscillator();
        lfo.frequency.value = 13;
        const lfoG = ctx.createGain();
        lfoG.gain.value = 0.12;
        lfo.connect(lfoG);
        lfoG.connect(g.gain);
        g.gain.setValueAtTime(0.0001, now);
        g.gain.linearRampToValueAtTime(0.14, now + 1.2);
        g.gain.linearRampToValueAtTime(0.0001, now + 6);
        src.connect(lp);
        lp.connect(g);
        g.connect(this.sfx);
        src.start(now);
        lfo.start(now);
        src.stop(now + 6.2);
        lfo.stop(now + 6.2);
        break;
      }
      case "clack": this._noiseBurst(now, 0.06, 1900, 4, 0.12); break;
      default: break;
    }
  }

  /** Planinske kavke podnevi, zvon iz doline opoldne in ob šestih zvečer */
  _nature(info, now) {
    if (this._bird === undefined) this._bird = now + 6;
    if (now > this._bird) {
      this._bird = now + 7 + Math.random() * 16;
      if (this.night < 0.3 && (info.wind || 0) < 14 && !info.party) { const f = 2300 + Math.random() * 700, n = 1 + Math.floor(Math.random() * 3); for (let i = 0; i < n; i++) { this._tone(now + i * 0.24, f, 0.13, 0.014, "triangle", f * 0.62); this._tone(now + i * 0.24, f * 1.5, 0.09, 0.006, "sine", f); } }
    }
    const h = Math.floor(info.hour === undefined ? -1 : info.hour); if (this._hr !== undefined && h !== this._hr && (h === 12 || h === 18)) for (let i = 0; i < 5; i++) for (const [k, v, d] of [[0.5, 0.02, 3.4], [1, 0.03, 2.6], [1.19, 0.016, 1.9], [1.5, 0.012, 1.5], [2, 0.014, 1.1], [2.7, 0.006, 0.7]]) this._tone(now + 0.2 + i * 1.35, 392 * k * (i % 2 ? 0.891 : 1), d, v);
    this._hr = h;
  }

  /** Vsak okvir: veter, smuči, žičnice, glasna razmerja */
  update(info) {
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    this.night = info.night || 0;
    if (info.mode !== this.mode) this.mode = info.mode;
    const ski = this.mode === "ski"; if (ski && !this._sndP) this._loadSnd();
    this.sunK = info.sun || 0; this._party(info.party || 0);
    const near = (1 - Math.min(1, (info.party || 0) * 4)) * (this.musicV === undefined ? 0.7 : this.musicV / 100), musicTarget = this.station === "mir" ? near * 0.5 : 0;
    this.radioOut.gain.setTargetAtTime(near * (ski ? (info.live ? 0.3 : 0.5) * (1 - 0.66 * clamp((info.skiSpeed || 0) / 14, 0, 1)) : 0.56), now, 0.25);
    this._nature(info, now);
    this.music.gain.setTargetAtTime(musicTarget, now, 0.8);
    // veter
    const wind = info.wind || 3;
    const gust = 0.75 + 0.25 * Math.sin(now * 0.7) + 0.15 * Math.sin(now * 2.3);
    const speed = ski ? info.skiSpeed || 0 : 0;
    const windVol = clamp(0.015 + (wind / 25) * 0.16, 0, 0.25) * gust + (ski && !this.air ? Math.pow(clamp(speed / 31, 0, 1.15), 1.6) * 0.3 : 0);
    this.windGain.gain.setTargetAtTime(windVol, now, 0.4);
    this.windFilter.frequency.setTargetAtTime(320 + wind * 18 + speed * (ski ? 26 : 14), now, 0.25);
    this.whistleGain.gain.setTargetAtTime(wind > 12 ? (wind - 12) / 40 * gust : 0, now, 0.6);
    // smuči
    this._skiMix(info, now, speed, ski && !!info.onGround); this._airMix(info, now, speed, ski); this.crowd(ski ? info.crowd : null, now); this.gun(ski ? info.gun : null, now);
    // žičnice
    this._cat(info.cat);
    const prox = ski ? 0 : info.liftProx || 0;
    this.liftGain.gain.setTargetAtTime(prox * 0.09, now, 0.5);
    if (prox > 0.2 && now - this._lastClack > 2.2 - prox) {
      this._lastClack = now;
      this.play("clack");
    }
  }
}

/* =====================================================================
   GLOBALNO STANJE
   ===================================================================== */
const S = {
  settings: { ...DEFAULT_SETTINGS },
  ready: false,
  booted: false,
  mode: "build",          // 'build' | 'ski'
  tab: null,
  build: null,            // aktivni gradbeni način
  ctx: null,              // izbran objekt { type, id }
  nightPreview: false,
  offline: null,
  d: null,
  loading: false,
  lastHud: 0,
  lastPanel: 0,
  lastMoney: 0,
  hover: 0,
  pointer: null
};
let sim = null;
let world = null;
let ski = null;
const audio = new AlpineAudio();

/* =====================================================================
   5. NALAGALNI ZASLON
   ===================================================================== */
const SRC_STATE_CLASS = { loading: "is-loading", ok: "is-ok", fail: "is-fail", active: "is-active", skipped: "is-fail", standby: "" };

function resetLoaderSources() {
  document.querySelectorAll(".src-item").forEach((li) => {
    li.classList.remove("is-loading", "is-ok", "is-fail", "is-active");
    const em = li.querySelector(".src-state");
    if (em) setI18n(em, li.dataset.src === "procedural" ? "src.standby" : "src.waiting");
  });
}

function setLoaderSource(src, state) {
  const li = document.querySelector(`.src-item[data-src="${src}"]`);
  if (!li) return;
  li.classList.remove("is-loading", "is-ok", "is-fail", "is-active");
  const cls = SRC_STATE_CLASS[state];
  if (cls) li.classList.add(cls);
  const em = li.querySelector(".src-state");
  if (em) setI18n(em, `src.${state}`);
}

function setLoaderProgress(pct, key) {
  const bar = $("loaderBar");
  if (bar) bar.style.width = `${clamp(pct, 0, 100).toFixed(0)}%`;
  setText($("loaderPct"), `${Math.round(clamp(pct, 0, 100))} %`);
  if (key) setI18n($("loaderStatus"), key);
}

function showLoader() {
  document.body.classList.add("is-loading");
  const card = document.querySelector(".loader-card");
  if (card) { card.onclick = null; card.style.cursor = ""; }
}

function hideLoader() {
  document.body.classList.remove("is-loading");
}

/** Prvi zagon: počakaj na dotik (Web Audio potrebuje uporabnikovo dejanje) */
function waitForStart() {
  return new Promise((resolve) => {
    setLoaderProgress(100, "ui.tapStart");
    const b = $("introPlay"), b2 = $("introLive"), go = () => { b.removeEventListener("click", go); b2.removeEventListener("click", go); document.removeEventListener("keydown", key); resolve(); }, key = (e) => { if (e.key === "Enter" && !(e.target.closest && e.target.closest("button, a"))) go(); };
    document.body.classList.add("can-play");
    if (S.playSoon) { setTimeout(go, 60); return; }
    b.addEventListener("click", go); b2.addEventListener("click", go); document.addEventListener("keydown", key);
  });
}

/* =====================================================================
   6. OBVESTILA, PAS DOGODKOV, MODALI
   ===================================================================== */
function toast(text, kind = "info") {
  const box = $("toasts");
  if (!box || !text) return;
  const el = document.createElement("div");
  el.className = `toast ${kind === "info" ? "" : kind}`;
  el.textContent = text;
  box.appendChild(el);
  while (box.children.length > 4) box.removeChild(box.firstChild);
  setTimeout(() => {
    el.classList.add("out");
    setTimeout(() => el.remove(), 380);
  }, kind === "error" ? 4200 : 3000);
}

let bannerTimer = null;
function banner(text, iconId = "i-heli") {
  const el = $("eventBanner");
  if (!el) return;
  setText($("eventText"), text);
  const ic = $("eventIcon");
  if (ic) ic.innerHTML = icon(iconId);
  el.classList.remove("hidden");
  clearTimeout(bannerTimer);
  bannerTimer = setTimeout(() => el.classList.add("hidden"), 4200);
}

/** Splošni modal. actions: { act: fn } – gumbi z data-act */
function openModal(html, actions = {}, opts = {}) {
  const el = document.createElement("div");
  el.className = `modal ${opts.cls || ""}`;
  el.innerHTML = `<div class="modal-card glass ${opts.wide ? "wide" : ""}">${opts.glow === false ? "" : '<div class="modal-glow"></div>'}${html}</div>`;
  const close = () => { el.remove(); if (opts.onClose) opts.onClose(); };
  el.addEventListener("click", (e) => {
    if (e.target === el && opts.dismissable !== false) { close(); return; }
    const btn = e.target.closest ? e.target.closest("[data-act]") : null;
    if (!btn) return;
    const act = btn.getAttribute("data-act");
    audio.play("click");
    if (act === "close") { close(); return; }
    if (actions[act]) {
      const keep = actions[act](btn.getAttribute("data-arg"), close);
      if (keep !== true) close();
    }
  });
  document.body.appendChild(el);
  return close;
}

/** Lastno potrditveno okno (brskalnik v vgrajenem okvirju zavrne confirm()) */
function askConfirm(text) {
  return new Promise((resolve) => {
    let answered = false;
    openModal(`
      <p style="font-size:16px;margin-top:4px">${esc(text)}</p>
      <div class="modal-actions" style="margin-top:16px">
        <button class="btn btn-ghost" data-act="no">${esc(t("common.no"))}</button>
        <button class="btn btn-danger" data-act="yes">${esc(t("common.yes"))}</button>
      </div>`, {
      yes: () => { answered = true; resolve(true); },
      no: () => { answered = true; resolve(false); }
    }, { glow: false, onClose: () => { if (!answered) resolve(false); } });
  });
}

/* =====================================================================
   7. HUD
   ===================================================================== */
function updateHud(force) {
  if (!sim || !sim.state) return;
  const h = sim.getHud();
  setText($("hudResortName"), h.resortName);
  setText($("hudLevel"), String(h.level));
  const xp = $("hudXpBar");
  if (xp) xp.style.width = `${clamp(h.xpPct, 0, 100)}%`;
  const moneyEl = $("hudMoney");
  setText(moneyEl, h.money);
  if (h.moneyRaw - S.lastMoney > 500 && !force) {
    const stat = moneyEl && moneyEl.closest(".stat");
    if (stat) { stat.classList.remove("bump"); void stat.offsetWidth; stat.classList.add("bump"); }
  }
  S.lastMoney = h.moneyRaw;
  const inc = $("hudIncome");
  setText(inc, h.income);
  if (inc) { inc.classList.toggle("pos", h.incomePositive); inc.classList.toggle("neg", !h.incomePositive); }
  setText($("hudGuests"), h.guests);
  const rating = $("hudRating");
  if (rating && rating.getAttribute("data-value") !== String(h.stars)) rating.setAttribute("data-value", String(h.stars));
  setText($("hudSatisfaction"), h.satisfaction);
  setText($("hudClock"), h.clock);
  setText($("hudDay"), dayLabel(h.day));
  const w = $("hudWeather");
  if (w && w.getAttribute("data-i18n") !== h.weatherKey) setI18n(w, h.weatherKey);
  const wi = $("hudWeatherIcon");
  if (wi) {
    const use = wi.querySelector("use");
    const want = h.night && h.weatherIcon === "i-sun" ? "#i-moon" : `#${h.weatherIcon}`;
    if (use && use.getAttribute("href") !== want) use.setAttribute("href", want);
  }
  setText($("hudSnow"), h.snow);
  setText($("hudTemp"), h.temp);
  const pause = $("btnPause");
  if (pause) {
    const use = pause.querySelector("use");
    const want = h.paused ? "#i-play" : "#i-pause";
    if (use && use.getAttribute("href") !== want) use.setAttribute("href", want);
    pause.classList.toggle("is-active", h.paused);
  }
  setText($("btnSpeed"), `×${h.speed}`);
  // značka raziskav
  const badge = $("badgeResearch");
  if (badge) {
    const rv = sim.getResearchView();
    const avail = !rv.active && rv.nodes.some((n) => n.status === "available" && n.cost <= sim.state.money);
    badge.classList.toggle("hidden", !avail);
    setText(badge, "!");
  }
}

/* =====================================================================
   8. PANELI
   ===================================================================== */
const TAB_TITLE = { lifts: "tab.lifts", slopes: "tab.slopes", sectors: "tab.sectors", manage: "tab.manage", research: "tab.research", finance: "tab.finance", map: "tab.map" };

function openTab(tab) {
  if (S.tab === tab && document.body.classList.contains("panel-open")) { closePanel(); return; }
  S.tab = tab;
  document.body.classList.add("panel-open");
  $("panel").setAttribute("aria-hidden", "false");
  navSync(tab);
  document.querySelectorAll(".panel-view").forEach((v) => v.classList.toggle("is-active", v.dataset.view === tab));
  renderPanel(tab, true);
  updateBlueprints();
  audio.play("open");
}

function closePanel() {
  document.body.classList.remove("panel-open", "panel-expanded");
  $("panel").setAttribute("aria-hidden", "true");
  document.querySelectorAll(".tab").forEach((b) => b.setAttribute("aria-selected", "false"));
  S.tab = null;
  updateBlueprints();
}

function renderPanel(tab = S.tab, full = false) {
  renderAdvice();
  if (!tab || !sim || !sim.rt) return;
  switch (tab) {
    case "lifts": renderLifts(full); break;
    case "slopes": renderSlopes(full); break;
    case "sectors": renderSectors(); break;
    case "manage": renderManage(full); break;
    case "research": renderResearch(); break;
    case "finance": renderFinance(); break;
    case "goals": renderGoals(); break;
    case "map": if (full) renderMap(); break;
    default: break;
  }
}

/* ---------- imena vrhov, krajev, žičnic in prog na zemljevidu ---------- */
let mapLabels = [];
function buildMapLabels() {
  const layer = $("labels-layer");
  layer.textContent = "";
  mapLabels = [];
  const d = S.d;
  if (!d || !d.map || !S.settings.plan) return;
  const rs = sim.resortState;
  const builtL = new Set(rs.lifts.map((l) => l.blueprint)), builtP = new Set(rs.pistes.map((p) => p.blueprint));
  const add = (text, kind, x, z, lift, pri, opt = {}) => {
    const el = document.createElement("div");
    el.className = `map-label k-${kind}${opt.plan ? " is-plan" : ""}`;
    if (opt.color) el.style.setProperty("--mc", opt.color);
    el.textContent = text;
    el.style.display = "none";
    layer.appendChild(el);
    mapLabels.push({ el, x, z, y: (opt.y !== undefined ? opt.y : world.gy(x, z)) + lift, pri, near: opt.near || Infinity, w: 0, on: false });
  };
  for (const p of d.map.places) add(p.name, p.kind, p.x, p.z, p.kind === "food" ? 15 : 25, p.kind === "food" ? 2 : 0, { near: p.near });
  if (rs.plaza) { add(t("plz.name"), "party", PLZ.x, PLZ.z, 14, -1); mapLabels[mapLabels.length - 1].el.addEventListener("click", () => { world.focusOn(PLZ.x, PLZ.z, 170, 1.2); selectObject({ type: "plaza", id: "plaza" }); }); }
  for (const p of d.peaks) if (Math.hypot(p.x, p.z) < 14000) add(`▲ ${p.name} ${fmtNumber(p.ele)} m`, "peak", p.x, p.z, 30, 1, { y: p.ele });
  for (const l of d.lifts) {
    const k = 0.62;
    add(l.name, "lift", l.bottom.x + (l.top.x - l.bottom.x) * k, l.bottom.z + (l.top.z - l.bottom.z) * k, 20, 2, { plan: !builtL.has(l.id), near: 5200 });
  }
  for (const p of d.pistes) {
    if (p.name.startsWith("Povezava")) continue;
    const q = p.points[Math.floor(p.points.length * 0.42)];
    add(p.name, "piste", q.x, q.z, 6, 3, { plan: !builtP.has(p.id), near: 2600, color: p.diff === "black" ? "#cfd6e2" : DIFFICULTIES[p.diff].color });
  }
}

function placeMapLabels() {
  const layer = $("labels-layer");
  const show = S.mode === "build" && S.settings.plan && mapLabels.length > 0;
  layer.style.display = show ? "" : "none";
  if (!show) return;
  const cam = world.camera, W = layer.clientWidth, H = layer.clientHeight, used = [];
  const v = cam.position.clone();
  for (const m of mapLabels) {
    let on = false;
    const dist = Math.hypot(cam.position.x - m.x, cam.position.y - m.y, cam.position.z - m.z);
    if (dist < m.near) {
      v.set(m.x, m.y, m.z).project(cam);
      if (v.z < 1 && Math.abs(v.x) < 0.98 && Math.abs(v.y) < 0.95) {
        if (!m.w) { m.el.style.display = ""; m.w = m.el.offsetWidth; m.h = m.el.offsetHeight; }
        const x = Math.round((v.x * 0.5 + 0.5) * W - m.w / 2), y = Math.round((0.5 - v.y * 0.5) * H - m.h);
        on = !used.some((u) => x < u[0] + u[2] + 4 && x + m.w + 4 > u[0] && y < u[1] + u[3] + 2 && y + m.h + 2 > u[1]);
        if (on) { used.push([x, y, m.w, m.h]); m.el.style.transform = `translate(${x}px,${y}px)`; }
      }
    }
    m.el.style.display = on ? "" : "none";
  }
}

/** Prikaz načrtov (neizgrajenih tras) ob odprtih zavihkih žičnic/prog */
function updateBlueprints() {
  if (!world || !sim || !S.d) return;
  if (S.d.map && S.settings.plan && S.mode === "build" && S.tab !== "lifts" && S.tab !== "slopes") {
    const L = new Set(sim.resortState.lifts.map((l) => l.blueprint)), P = new Set(sim.resortState.pistes.map((p) => p.blueprint));
    world.showBlueprints({ plan: true, lifts: S.d.lifts.filter((l) => !L.has(l.id)), pistes: S.d.pistes.filter((p) => !P.has(p.id)), built: S.d.pistes.filter((p) => P.has(p.id)) });
    return;
  }
  if (S.mode !== "build" || (S.tab !== "lifts" && S.tab !== "slopes")) { world.showBlueprints(null); return; }
  const rs = sim.resortState;
  const builtL = new Set(rs.lifts.map((l) => l.blueprint).filter(Boolean));
  const builtP = new Set(rs.pistes.map((p) => p.blueprint).filter(Boolean));
  world.showBlueprints({
    plan: !!S.d.map,
    lifts: S.tab === "lifts" ? S.d.lifts.filter((l) => !builtL.has(l.id)) : [],
    pistes: S.tab === "slopes" ? S.d.pistes.filter((p) => !builtP.has(p.id)) : []
  });
}

function stateForUnlock() {
  return { level: sim.state.level, research: sim.state.research.done };
}

function buildCard({ action, arg, iconId = "i-lift", name, stats = "", price = "", locked = false, premium = false, type = "", title = "", selected = false }) {
  return `<button class="build-card${locked ? " locked" : ""}${premium ? " premium" : ""}${selected ? " is-selected" : ""}" data-action="${action}" data-arg="${esc(arg)}" data-type="${esc(type)}" title="${esc(title)}">
    <span class="bc-icon">${icon(PIC[String(arg).split(":").pop()] || PIC[String(arg).split(":")[0]] || iconId)}</span>
    <span class="bc-name">${esc(name)}</span>
    ${stats ? `<span class="bc-stats">${stats}</span>` : ""}
    ${price ? `<span class="bc-price">${esc(price)}</span>` : ""}
  </button>`;
}

/* ---------- žičnice ---------- */
let liftFilter = "all";

function renderLifts(full) {
  const rs = sim.resortState, rt = sim.rt;
  const infos = rs.lifts.map((l) => sim.getLiftInfo(l.id)).filter(Boolean);
  const cap = infos.reduce((a, i) => a + i.capacity, 0);
  const waitW = infos.reduce((a, i) => a + i.wait * Math.max(1, i.util), 0) / Math.max(1, infos.reduce((a, i) => a + Math.max(1, i.util), 0));
  setText($("liftCapacity"), fmtNumber(cap));
  setText($("liftQueueAvg"), fmtNumber(waitW, 1));
  setText($("liftCount"), String(infos.length));

  if (full) {
    const st = stateForUnlock();
    let html = LIFT_ORDER.map((id) => {
      const T = LIFT_TYPES[id];
      const locked = !isUnlocked(T, st);
      const title = locked ? (T.requires && T.requires.research && !st.research[T.requires.research] ? t("lift.lockedResearch", { tech: t(RESEARCH[T.requires.research].nameKey) }) : t("lift.locked", { level: T.minLevel })) : t(T.descKey);
      return buildCard({
        action: "buildLift", arg: id, iconId: "i-lift", name: t(T.nameKey), type: T.category,
        stats: `<b>${fmtNumber(T.capacityPerHour)}</b> ${t("unit.perHour")} · ${T.speed} m/s`,
        price: `${t("ui.from")} ${fmtMoney(T.baseCost)}`, locked, premium: id === "chair6h" || id === "gondola", title,
        selected: S.build && S.build.kind === "lift" && S.build.typeId === id
      });
    }).join("");
    const H = BUILDINGS.heliport;
    html += buildCard({
      action: "buildBuilding", arg: "heliport", iconId: "i-heli", name: t(H.nameKey), type: "heli",
      stats: `<b>${H.capacity}</b> VIP/h`, price: fmtMoney(H.cost), locked: !isUnlocked(H, st), premium: true, title: t(H.descKey)
    });
    const grid = $("liftBuildGrid");
    if (grid) {
      grid.html_ = html;
      applyLiftFilter();
    }
  }

  // obstoječe žičnice
  const list = $("liftList");
  if (list) {
    let html = "";
    if (!infos.length) html = `<div class="empty-state">${esc(t("lifts.empty"))}</div>`;
    for (const i of infos) {
      const pct = clamp(i.wait / GAME.queue.toleranceMin, 0, 1) * 100;
      const color = i.status === "running" ? (i.wait > 8 ? "var(--c-warn)" : "var(--c-pos)") : "var(--c-neg)";
      html += `<div class="list-item" data-action="selectLift" data-arg="${i.id}">
        <span class="li-bar" style="background:${color}"></span>
        <div class="li-main"><strong>${esc(i.name)}</strong><small>${esc(i.typeName)} · ${esc(t(i.statusKey))}</small>
          <div class="li-meter"><div style="width:${pct.toFixed(0)}%"></div></div></div>
        <div class="li-side"><b>${fmtNumber(i.wait, 1)} ${t("unit.min")}</b>${i.util} %</div>
      </div>`;
    }
    // načrti
    if (full || !list.dataset.bp) {
      const built = new Set(rs.lifts.map((l) => l.blueprint).filter(Boolean));
      const bps = S.d.lifts.filter((l) => !built.has(l.id)).map((l) => [l, sim.quoteLift(l.type, l.bottom, l.top, { imported: l.imported })]).sort((a, b) => b[1].ok - a[1].ok || (a[1].cost || 0) - (b[1].cost || 0)).map((x) => x[0]);
      if (bps.length) {
        html += `<h3 class="section-title">${esc(t("ui.blueprints"))}</h3>`;
        for (const bp of bps) {
          const q = sim.quoteLift(bp.type, bp.bottom, bp.top, { imported: bp.imported });
          html += `<div class="list-item" data-action="mapLift" data-arg="${bp.id}">
            <span class="li-bar" style="background:var(--c-gold)"></span>
            <div class="li-main"><strong>${esc(bp.name || t(LIFT_TYPES[bp.type].nameKey))}</strong><small>${esc(t(LIFT_TYPES[bp.type].nameKey))} · ${fmtNumber(bp.slopeLength || bp.length)} m · ↑${fmtNumber(bp.vertical)} m · ${esc(t("job.time", { time: fmtLong(__sim.buildSeconds.lift(bp.type, bp.slopeLength || bp.length)) }))}</small>
            ${q.ok ? "" : `<small style="color:var(--c-warn)">${esc(reasonText(q, bp.type))}</small>`}</div>
            <div class="li-side"><button class="btn btn-sm ${q.ok ? "btn-gold" : "btn-ghost"}" data-action="buildLiftBp" data-arg="${bp.id}" ${q.ok ? "" : "disabled"}>${fmtMoney(q.cost || 0, true)}</button></div>
          </div>`;
        }
      }
      list.dataset.bpHtml = html.slice(html.indexOf(`<h3 class="section-title">`) >= 0 ? html.indexOf(`<h3 class="section-title">`) : html.length);
    } else if (list.dataset.bpHtml) {
      html += list.dataset.bpHtml;
    }
    list.html_ = plansFirst(html, "lifts.existing");
  }
}

/** Najprej, kar se da zgraditi, nato že odprto */
function plansFirst(html, key) {
  const i = html.indexOf(`<h3 class="section-title">`), own = `<h3 class="section-title">${esc(t(key))}</h3>`;
  return i < 0 ? own + html : html.slice(i) + own + html.slice(0, i);
}

function applyLiftFilter() {
  document.querySelectorAll("#liftFilter button").forEach((b) => b.classList.toggle("is-active", b.dataset.filter === liftFilter));
  document.querySelectorAll("#liftBuildGrid .build-card").forEach((c) => {
    c.classList.toggle("hidden", liftFilter !== "all" && c.dataset.type !== liftFilter);
  });
}

/* ---------- proge ---------- */
function renderSlopes(full) {
  const rs = sim.resortState;
  const infos = rs.pistes.map((p) => sim.getPisteInfo(p.id)).filter(Boolean);
  const km = infos.reduce((a, p) => a + p.length, 0) / 1000;
  const q = infos.length ? infos.reduce((a, p) => a + p.quality * p.length, 0) / Math.max(1, infos.reduce((a, p) => a + p.length, 0)) : 0;
  setText($("slopeLength"), fmtNumber(km, 1));
  setText($("slopeQuality"), infos.length ? String(Math.round(q)) : "—");
  setText($("slopeCount"), String(infos.length));

  // števci opreme na karticah
  document.querySelectorAll('#panel [data-build^="equip:"]').forEach((card) => {
    const id = card.dataset.build.split(":")[1];
    let badge = card.querySelector(".bc-stats");
    if (!badge) { badge = document.createElement("span"); badge.className = "bc-stats"; card.insertBefore(badge, card.querySelector(".bc-price")); }
    const n = id === "lights" ? rs.pistes.filter((p) => p.lit).length : rs.equipment[id] || 0;
    setText(badge, t("ui.owned", { n }));
  });
  document.querySelectorAll("#slopeDifficulty .diff").forEach((b) => {
    const diff = b.dataset.build.split(":")[1];
    b.classList.toggle("is-selected", !!(S.build && S.build.kind === "piste" && S.build.diff === diff));
  });

  const list = $("slopeList");
  if (!list) return;
  let html = "";
  if (!infos.length) html = `<div class="empty-state">${esc(t("slopes.empty"))}</div>`;
  for (const p of infos) {
    const D = DIFFICULTIES[p.diff];
    const bar = p.diff === "black" ? "#cfd6e2" : D.color;
    html += `<div class="list-item" data-action="selectPiste" data-arg="${p.id}">
      <span class="li-bar" style="background:${bar}"></span>
      <div class="li-main"><strong>${esc(p.name)}</strong><small>${esc(p.diffName)} · ${fmtNumber(p.length)} m · ${p.open ? esc(t("ui.open")) : `<span style="color:var(--c-neg)">${esc(t("ui.closedPiste"))}</span>`}${p.lit ? " · 💡" : ""}${p.best ? ` · ⏱ ${fmtRaceTime(p.best.time)}` : ""}</small>
        <div class="li-meter"><div style="width:${100 - p.quality}%"></div></div></div>
      <div class="li-side"><b>${p.quality} %</b>${p.depth} cm
        <div style="margin-top:4px;display:flex;gap:4px;justify-content:flex-end">
          <button class="btn btn-sm btn-ghost" data-action="skiPiste" data-arg="${p.id}" title="${esc(t("slopes.skiIt"))}">${icon("i-ski")}</button>
        </div></div>
    </div>`;
  }
  if (full || !list.dataset.bpHtml) {
    const built = new Set(rs.pistes.map((p) => p.blueprint).filter(Boolean));
    const bps = S.d.pistes.filter((p) => !built.has(p.id)).map((p) => [p, sim.quotePiste(p.points, p.diff)]).sort((a, b) => b[1].ok - a[1].ok || (a[1].cost || 0) - (b[1].cost || 0)).map((x) => x[0]);
    let bpHtml = "";
    if (bps.length) {
      bpHtml += `<h3 class="section-title">${esc(t("ui.blueprints"))}</h3>`;
      for (const bp of bps) {
        const qq = sim.quotePiste(bp.points, bp.diff);
        const D = DIFFICULTIES[qq.diff || bp.diff] || DIFFICULTIES.blue;
        bpHtml += `<div class="list-item" data-action="mapPiste" data-arg="${bp.id}">
          <span class="li-bar" style="background:${(qq.diff || bp.diff) === "black" ? "#cfd6e2" : D.color}"></span>
          <div class="li-main"><strong>${esc(bp.name)}</strong><small>${esc(t(D.nameKey))} · ${fmtNumber(bp.length)} m · ↓${fmtNumber(bp.vertical)} m · ${esc(t("job.time", { time: fmtLong(__sim.buildSeconds.piste(1, bp.length)) }))}</small>
          ${qq.ok ? "" : `<small style="color:var(--c-warn)">${esc(reasonText(qq))}</small>`}</div>
          <div class="li-side"><button class="btn btn-sm ${qq.ok ? "btn-gold" : "btn-ghost"}" data-action="buildPisteBp" data-arg="${bp.id}" ${qq.ok ? "" : "disabled"}>${fmtMoney(qq.cost || 0, true)}</button></div>
        </div>`;
      }
    }
    list.dataset.bpHtml = bpHtml;
  }
  html += list.dataset.bpHtml || "";
  list.html_ = plansFirst(html, "slopes.existing");
}

/* ---------- sektorji in objekti ---------- */
function renderSectors() {
  const rs = sim.resortState;
  const r = sim.resort;
  const range = r.elevation.top - r.elevation.base;
  const hasGlacier = !!(r.features && r.features.glacier);
  const list = $("sectorList");
  if (list) {
    list.html_ = SECTORS.map((s) => {
      const lo = Math.round(r.elevation.base + s.band[0] * range);
      const unlocked = !!rs.sectors[s.id];
      let right;
      if (unlocked) right = `<span class="sector-state">${esc(t("state.open"))}</span>`;
      else if (s.requiresGlacier && !hasGlacier) right = `<span class="sector-state" style="color:var(--c-ink-3)">${esc(t("sector.noGlacier"))}</span>`;
      else right = `<button class="btn btn-gold btn-sm" data-action="unlockSector" data-arg="${s.id}" ${sim.state.level < s.minLevel ? "disabled" : ""} title="${esc(t("lift.locked", { level: s.minLevel }))}">${fmtMoney(s.unlockCost, true)}</button>`;
      return `<article class="sector-card${unlocked ? " is-unlocked" : ""}" data-sector="${s.id}">
        <div class="sector-alt">${fmtNumber(lo)} m</div>
        <div class="sector-info"><strong>${esc(t(s.nameKey))}</strong><small>${esc(t(s.descKey))}</small></div>
        ${right}
      </article>`;
    }).join("");
  }
  const grid = $("buildingGrid");
  if (grid) {
    const st = stateForUnlock();
    const counts = {};
    for (const b of rs.buildings) counts[b.typeId] = (counts[b.typeId] || 0) + 1;
    let html = "";
    for (const inf of [INFRASTRUCTURE.parking, INFRASTRUCTURE.tickets]) {
      const carFree = inf.id === "parking" && r.features && r.features.carFree;
      html += buildCard({
        action: "buildBuilding", arg: inf.id, iconId: inf.icon, name: t(inf.nameKey),
        stats: inf.id === "parking" ? `<b>+${inf.cars}</b> ${t("unit.cars")}` : `<b>+${inf.throughputPerHour}</b> ${t("unit.perHour")}`,
        price: fmtMoney(inf.cost), locked: carFree, title: carFree ? t("bld.carFree") : t(inf.descKey)
      });
    }
    for (const id of BUILDING_ORDER) {
      const B = BUILDINGS[id];
      const locked = !isUnlocked(B, st);
      const title = locked ? (B.requires && B.requires.research && !st.research[B.requires.research] ? t("lift.lockedResearch", { tech: t(RESEARCH[B.requires.research].nameKey) }) : t("lift.locked", { level: B.minLevel })) : t(B.descKey);
      if (B.variants) {
        for (const v of Object.keys(B.variants)) {
          const V = B.variants[v];
          html += buildCard({ action: "buildBuilding", arg: `${id}:${v}`, iconId: v === "snowpark" ? "i-ski" : "i-sun", name: t(V.nameKey), stats: `${(V.placement || []).map((p) => t(`bld.placement.${p}`)).join(", ")}`, price: fmtMoney(B.cost), locked, title: locked ? title : t(V.descKey) });
        }
        continue;
      }
      const unit = id === "wellness" ? t("unit.beds") : id === "heliport" ? "VIP/h" : id === "rental" ? "" : t("unit.seats");
      html += buildCard({
        action: "buildBuilding", arg: id, iconId: B.icon || "i-hut", name: t(B.nameKey),
        stats: `<b>${B.capacity}</b> ${unit}${counts[id] ? ` · ×${counts[id]}` : ""}`,
        price: fmtMoney(B.cost), locked, premium: id === "wellness" || id === "heliport", title
      });
    }
    grid.html_ = html;
  }
}

/* ---------- upravljanje ---------- */
function renderManage(full) {
  const rs = sim.resortState;
  if (full) {
    const pd = $("priceDay");
    if (pd) { pd.min = GAME.minDayPass; pd.max = GAME.maxDayPass; pd.value = rs.prices.day; }
    const pv = $("priceVip");
    if (pv) pv.value = rs.prices.vip;
    const opt = { optSnowmaking: "snowmaking", optNightSki: "night", optGrooming: "grooming", optMusic: "music" };
    for (const [elId, key] of Object.entries(opt)) { const el = $(elId); if (el) el.checked = !!rs.ops[key]; }
  }
  setText($("priceDayOut"), fmtMoney(rs.prices.day));
  setText($("priceVipOut"), fmtMoney(rs.prices.vip));
  const dl = $("demandLabel");
  if (dl) {
    const key = sim.getDemandLabel();
    setI18n(dl, key);
    dl.classList.toggle("pos", key === "demand.high" || key === "demand.veryHigh" || key === "demand.normal");
    dl.classList.toggle("neg", key === "demand.low" || key === "demand.veryLow");
  }
  document.querySelectorAll(".staff-row").forEach((row) => {
    const role = row.dataset.staff;
    const out = row.querySelector("output");
    setText(out, String(rs.staff[role] || 0));
    const small = row.querySelector("small");
    if (small && STAFF[role]) setText(small, `${fmtMoney(STAFF[role].wage)}${t("unit.perDay")}`);
  });
  document.querySelectorAll("[data-campaign]").forEach((card) => {
    const id = card.dataset.campaign;
    const M = MARKETING[id];
    const active = rs.campaigns.some((c) => c.id === id) || (id === "worldcup" && rs.event);
    card.classList.toggle("is-selected", !!active);
    card.classList.toggle("locked", !!(M.minLevel && sim.state.level < M.minLevel));
    const stats = card.querySelector(".bc-stats");
    if (stats) {
      const c = rs.campaigns.find((x) => x.id === id);
      setText(stats, c ? t("mkt.active", { name: t(M.nameKey), days: c.daysLeft }) : `+${Math.round(M.boost * 100)} % · ${M.days} ${t("unit.days")}`);
    }
    const price = card.querySelector(".bc-price");
    if (price) setText(price, fmtMoney(M.cost));
  });
}

/* ---------- raziskave ---------- */
function renderResearch() {
  const rv = sim.getResearchView();
  setText($("researchPoints"), `${rv.doneCount}/${Object.keys(RESEARCH).length}`);
  const act = $("researchActive");
  if (rv.active) {
    setText(act, `${t(RESEARCH[rv.active.id].nameKey)} · ${t("research.remaining", { time: fmtDuration(rv.active.remainingSec) })}`);
    const pb = $("researchProgress");
    if (pb) pb.style.width = `${rv.active.pct}%`;
  } else {
    setText(act, t("research.none"));
    const pb = $("researchProgress");
    if (pb) pb.style.width = "0%";
  }
  const tree = $("techTree");
  if (!tree) return;
  tree.style.gridTemplateColumns = "repeat(auto-fit, minmax(118px, 1fr))";
  const can = (b) => rv.nodes.some((n) => n.branch === b.id && n.status !== "locked" && n.status !== "done");
  tree.html_ = [...RESEARCH_BRANCHES].sort((a, b) => can(b) - can(a)).map((br) => {
    const nodes = rv.nodes.filter((n) => n.branch === br.id).sort((a, b) => a.tier - b.tier);
    return `<div class="tech-col"><h4>${esc(t(br.nameKey))}</h4>${nodes.map((n) => {
      const R = RESEARCH[n.id];
      const cls = n.status === "done" ? "is-done" : n.status === "active" ? "is-active" : n.status === "locked" ? "is-locked" : "";
      const sub = n.status === "done" ? "✓" : n.status === "active" ? `${rv.active ? rv.active.pct : 0} %` : `${fmtMoney(n.cost, true)} · ${fmtDuration(n.durationSec)}`;
      return `<button class="tech-node ${cls}" data-action="research" data-arg="${n.id}" title="${esc(t(R.descKey))}"><strong>${esc(t(R.nameKey))}</strong><small>${esc(sub)}</small></button>`;
    }).join("")}</div>`;
  }).join("");
}

/* ---------- finance ---------- */
function renderFinance() {
  const f = sim.getFinance();
  const today = $("finToday");
  setText(today, fmtMoney(f.today.profit, true));
  if (today) { today.classList.toggle("pos", f.today.profit >= 0); today.classList.toggle("neg", f.today.profit < 0); }
  setText($("finSeason"), fmtMoney(f.seasonRevenue, true));
  setText($("finValue"), fmtMoney(f.value, true));
  setText($("finDebt"), `${fmtMoney(f.debt)}${f.interestPerDay > 0 ? ` (−${fmtMoney(f.interestPerDay)}${t("unit.perDay")})` : ""}`);
  const bd = $("finBreakdown");
  if (bd) {
    const rows = [
      ["fin.tickets", f.today.rev.tickets, false], ["fin.food", f.today.rev.food, false], ["fin.parking", f.today.rev.parking, false],
      ["fin.rentals", f.today.rev.rentals, false], ["fin.vip", f.today.rev.vip, false], ["fin.hotel", f.today.rev.hotel, false],
      ["ui.events", f.today.rev.events, false],
      ["fin.wages", f.today.exp.wages, true], ["fin.energy", f.today.exp.energy, true], ["fin.maintenance", f.today.exp.maintenance, true],
      ["fin.interest", f.today.exp.interest, true]
    ];
    bd.html_ = rows.filter(([k, v, neg]) => v > 0.5 || ["fin.tickets", "fin.food", "fin.wages", "fin.energy", "fin.maintenance"].includes(k))
      .map(([k, v, neg]) => `<li class="${neg ? "neg" : ""}"><span>${esc(t(k))}</span><b>${neg ? "−" : ""}${fmtMoney(v)}</b></li>`).join("");
  }
  drawFinanceChart(f);
}

function drawFinanceChart(f) {
  const c = $("financeChart");
  if (!c || !c.getContext) return;
  const ctx = c.getContext("2d");
  if (!ctx) return;
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  const W = Math.max(200, c.clientWidth || 320), H = Math.max(120, c.clientHeight || 160);
  if (c.width !== W * dpr || c.height !== H * dpr) { c.width = W * dpr; c.height = H * dpr; }
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, W, H);
  const data = f.history.map((h) => ({ rev: h.rev, exp: h.exp, label: String(h.day) }));
  data.push({ rev: f.today.revenue, exp: f.today.expenses, label: "★", today: true });
  const max = Math.max(1, ...data.map((d) => Math.max(d.rev, d.exp)));
  const padL = 44, padB = 18, padT = 8;
  const cw = W - padL - 6, ch = H - padB - padT;
  // mreža
  const css = getComputedStyle(document.documentElement), cv = (k) => css.getPropertyValue(k).trim();
  ctx.strokeStyle = cv("--line");
  ctx.fillStyle = cv("--c-ink-3");
  ctx.font = "500 11px Barlow, sans-serif";
  ctx.textAlign = "right";
  for (let i = 0; i <= 3; i++) {
    const y = padT + ch - (ch * i) / 3;
    ctx.beginPath(); ctx.moveTo(padL, y); ctx.lineTo(W - 6, y); ctx.stroke();
    ctx.fillText(fmtMoney((max * i) / 3, true), padL - 4, y + 3);
  }
  const n = data.length;
  const slot = cw / n;
  const bw = Math.max(3, slot * 0.34);
  ctx.textAlign = "center";
  data.forEach((d, i) => {
    const x = padL + slot * i + slot / 2;
    const hr = (d.rev / max) * ch, he = (d.exp / max) * ch;
    ctx.globalAlpha = d.today ? 0.6 : 1;
    ctx.fillStyle = cv("--c-gold");
    ctx.fillRect(x - bw - 1, padT + ch - hr, bw, hr);
    ctx.fillStyle = cv("--c-ice");
    ctx.fillRect(x + 1, padT + ch - he, bw, he);
    ctx.globalAlpha = 1;
    ctx.fillStyle = cv("--c-ink-3");
    if (n <= 15) ctx.fillText(d.label, x, H - 4);
  });
  // dobiček
  ctx.strokeStyle = cv("--c-pos");
  ctx.lineWidth = 2;
  ctx.beginPath();
  data.forEach((d, i) => {
    const x = padL + slot * i + slot / 2;
    const y = padT + ch - (clamp(d.rev - d.exp, 0, max) / max) * ch;
    if (i) ctx.lineTo(x, y); else ctx.moveTo(x, y);
  });
  ctx.stroke();
}

/* ---------- zemljevid Alp ---------- */
const ALPS_SPINE = [[5.95, 45.4], [6.8, 45.85], [7.6, 45.95], [8.3, 46.4], [9.2, 46.45], [10.2, 46.6], [11.2, 46.9], [12.2, 47.05], [13.2, 46.75], [14.2, 47.15], [15.1, 47.4]];
const ALPS_LAKES = [[6.55, 46.43, 0.33, 0.07], [9.35, 47.6, 0.25, 0.08], [10.7, 45.65, 0.06, 0.2], [9.27, 46.0, 0.05, 0.16], [8.65, 46.05, 0.04, 0.12], [13.87, 46.28, 0.035, 0.015], [14.1, 46.36, 0.02, 0.012], [12.85, 47.75, 0.1, 0.06]];
const ALPS_LABELS = [["SI", 14.6, 45.95], ["AT", 13.0, 47.55], ["IT", 11.2, 45.75], ["CH", 8.1, 46.85], ["FR", 6.3, 45.65], ["DE", 11.0, 47.78]];

function alpsProj(lon, lat, W, H) {
  const b = ALPS_MAP_BOUNDS;
  return [((lon - b.west) / (b.east - b.west)) * W, ((b.north - lat) / (b.north - b.south)) * H];
}

function renderMap() {
  const canvas = $("alpsCanvas");
  if (canvas && canvas.getContext) {
    const ctx = canvas.getContext("2d");
    if (ctx) drawAlps(canvas, ctx);
  }
  const pins = $("alpsPins");
  const views = sim.getResortsView();
  if (pins) {
    pins.innerHTML = views.map((v) => {
      const [x, y] = alpsProj(v.center.lon, v.center.lat, 100, 100);
      const cls = v.status === "current" ? "is-current" : v.status === "locked" ? "locked" : "";
      return `<div class="alps-pin ${cls}" style="left:${x.toFixed(2)}%;top:${y.toFixed(2)}%" data-action="resort" data-arg="${v.id}">${esc(v.name.split(" /")[0].split("-")[0])}</div>`;
    }).join("");
  }
  const list = $("resortList");
  if (list) {
    list.html_ = views.map((v) => {
      const cls = v.status === "current" ? "is-current" : v.status === "locked" ? "locked" : "";
      const tag = v.status === "current" ? t("map.current") : v.status === "unlocked" ? t("map.travel") : v.status === "available" ? fmtMoney(v.cost, true) : `${t("hud.level")} ${v.level}`;
      return `<button class="resort-item ${cls}" data-action="resort" data-arg="${v.id}">
        <span class="ri-flag">${v.country}</span>
        <span class="ri-name">${esc(v.name)}${v.chapterDone ? " ✓" : ""}</span>
        <small>${fmtNumber(v.elevation.base)}–${fmtNumber(v.elevation.top)} m · ${esc(tag)}</small>
        ${icon("i-chevron")}
      </button>`;
    }).join("");
  }
}

function drawAlps(canvas, ctx) {
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  const W = Math.max(300, canvas.clientWidth || 640), H = Math.max(160, canvas.clientHeight || 360);
  canvas.width = W * dpr;
  canvas.height = H * dpr;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  const g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, "#2a4370");
  g.addColorStop(1, "#14223b");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);
  // nižine (zelenkasto-sive)
  ctx.fillStyle = "rgba(120,150,140,0.08)";
  for (let i = 0; i < 60; i++) {
    ctx.beginPath();
    ctx.arc((i * 97) % W, (i * 53) % H, 30 + (i % 5) * 12, 0, Math.PI * 2);
    ctx.fill();
  }
  // gore vzdolž hrbtenice Alp
  let seed = 7;
  const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  const peaks = [];
  for (let k = 0; k < ALPS_SPINE.length - 1; k++) {
    const [ax, ay] = ALPS_SPINE[k], [bx, by] = ALPS_SPINE[k + 1];
    for (let s = 0; s < 26; s++) {
      const tt = rnd();
      const lon = ax + (bx - ax) * tt;
      const lat = ay + (by - ay) * tt + (rnd() - 0.5) * 0.75 * (0.6 + rnd());
      const [x, y] = alpsProj(lon, lat, W, H);
      const dist = Math.abs(lat - (ay + (by - ay) * tt));
      const size = (14 + rnd() * 16) * (1 - dist * 0.9) * (W / 640);
      if (size > 4) peaks.push({ x, y, s: size });
    }
  }
  peaks.sort((a, b) => a.y - b.y);
  for (const p of peaks) {
    const h = p.s * 1.15;
    ctx.beginPath();
    ctx.moveTo(p.x - p.s, p.y);
    ctx.lineTo(p.x, p.y - h);
    ctx.lineTo(p.x + p.s, p.y);
    ctx.closePath();
    const mg = ctx.createLinearGradient(p.x, p.y - h, p.x, p.y);
    mg.addColorStop(0, "#9fb4cf");
    mg.addColorStop(1, "#3c5274");
    ctx.fillStyle = mg;
    ctx.fill();
    // senčna stran
    ctx.beginPath();
    ctx.moveTo(p.x, p.y - h);
    ctx.lineTo(p.x + p.s, p.y);
    ctx.lineTo(p.x + p.s * 0.2, p.y);
    ctx.closePath();
    ctx.fillStyle = "rgba(10,20,40,0.28)";
    ctx.fill();
    // snežna kapa
    ctx.beginPath();
    ctx.moveTo(p.x - p.s * 0.38, p.y - h * 0.62);
    ctx.lineTo(p.x, p.y - h);
    ctx.lineTo(p.x + p.s * 0.38, p.y - h * 0.62);
    ctx.lineTo(p.x + p.s * 0.12, p.y - h * 0.68);
    ctx.lineTo(p.x - p.s * 0.08, p.y - h * 0.58);
    ctx.closePath();
    ctx.fillStyle = "#f4f7fb";
    ctx.fill();
  }
  // jezera
  ctx.fillStyle = "#3d7fb8";
  for (const [lon, lat, rx, ry] of ALPS_LAKES) {
    const [x, y] = alpsProj(lon, lat, W, H);
    const [x2] = alpsProj(lon + rx, lat, W, H);
    const [, y2] = alpsProj(lon, lat - ry, W, H);
    ctx.beginPath();
    ctx.ellipse(x, y, Math.max(2, x2 - x), Math.max(1.5, y2 - y), 0.2, 0, Math.PI * 2);
    ctx.fill();
  }
  // države
  ctx.fillStyle = "rgba(232,200,120,0.55)";
  ctx.font = `700 ${Math.round(13 * (W / 640))}px Outfit, sans-serif`;
  ctx.textAlign = "center";
  for (const [lbl, lon, lat] of ALPS_LABELS) {
    const [x, y] = alpsProj(lon, lat, W, H);
    ctx.fillText(lbl, x, y);
  }
}

/* ---------- modal smučišča (zemljevid) ---------- */
function openResortModal(id) {
  const r = RESORT_BY_ID[id];
  if (!r) return;
  const st = sim.resortStatus(id);
  const ch = r.chapter;
  const done = sim.state.chapters[id] && sim.state.chapters[id].done;
  const reasons = (st.reasons || []).map((x) => `<li>${esc(t(x.key, x.vars))}</li>`).join("");
  let btn = "";
  if (st.status === "available") btn = `<button class="btn btn-gold" data-act="unlock">${esc(t("map.unlock", { cost: fmtMoney(r.unlock.cost) }))}</button>`;
  else if (st.status === "unlocked") btn = `<button class="btn btn-gold" data-act="travel">${esc(t("map.travel"))}</button>`;
  const html = `
    <h2>${esc(r.name)} ${done ? "✓" : ""}</h2>
    <p>${esc(Lx(r.region))} · ${esc(t("map.chapter", { no: ch.no }))}: <b>${esc(Lx(ch.title))}</b></p>
    <div class="offline-stats" style="grid-template-columns:repeat(3,1fr);margin-top:14px">
      <div><small>${esc(t("map.vertical"))}</small><strong>${fmtNumber(r.verticalDrop)} m</strong></div>
      <div><small>${esc(t("map.peaks"))}</small><strong>${r.peaks.length}</strong></div>
      <div><small>${esc(t("map.pistes"))}</small><strong>${r.pistes.length}</strong></div>
    </div>
    <p style="text-align:left">${esc(Lx(ch.intro))}</p>
    <p class="field-hint" style="text-align:left">${r.peaks.map((p) => `${esc(p.name)} ${fmtNumber(p.ele)} m`).join(" · ")}</p>
    <p class="field-hint" style="text-align:left">${r.pistes.slice(0, 6).map((p) => esc(p.name)).join(" · ")}</p>
    ${r.features && r.features.carFree ? `<p class="field-hint">🚫🚗 ${esc(t("map.carFree"))}</p>` : ""}
    ${r.features && r.features.glacier ? `<p class="field-hint">🧊 ${esc(t("map.glacier"))}</p>` : ""}
    ${reasons ? `<ul class="field-hint" style="text-align:left;margin:8px 0 0 18px">${reasons}</ul>` : ""}
    ${st.status === "unlocked" ? `<p class="field-hint">${esc(t("ui.travelHint"))}</p>` : ""}
    <div class="modal-actions" style="margin-top:16px">
      <button class="btn btn-ghost" data-act="close">${esc(t("common.close"))}</button>
      ${btn || `<button class="btn btn-ghost" data-act="close" disabled>${esc(st.status === "current" ? t("map.current") : t("common.locked"))}</button>`}
    </div>`;
  openModal(html, {
    unlock: () => {
      const res = sim.unlockResort(id);
      if (!res.ok) { toast(res.reasons && res.reasons.length ? t(res.reasons[0].key, res.reasons[0].vars) : reasonText(res), "error"); audio.play("error"); return; }
      audio.play("fanfare");
      renderMap();
      setTimeout(() => openResortModal(id), 50);
    },
    travel: () => { travelTo(id); }
  });
}

/* ---------- zgodba ---------- */
function openStoryModal(id = sim.state.currentResort) {
  const r = RESORT_BY_ID[id];
  if (!r) return;
  const goals = sim.getGoals(id);
  const done = sim.state.chapters[id] && sim.state.chapters[id].done;
  const html = `
    <div class="chp"><small>${esc(t("ui.chapterIntro", { no: r.chapter.no }))}</small><h2>${esc(Lx(r.chapter.title))}</h2><p>${esc(Lx(r.chapter.intro))}</p></div>
    <h3 class="chh">${esc(t("ui.goals"))}</h3>
    <ul class="chg">
      ${goals.map((g) => { const n = typeof g.current === "number", f = (x) => (g.type === "resortValue" ? fmtMoney(x, true) : fmtNumber(x || 0, g.type === "slopeLengthKm" ? 1 : 0)), T = typeof g.target === "number" ? g.target : 0, k = g.done ? 1 : T > 0 && n ? clamp((g.current || 0) / T, 0, 1) : 0; return `<li class="${g.done ? "ok" : ""}"><i><svg viewBox="0 0 24 24"><path d="m5.500 12.500 4.200 4.200 8.800-9.400"/></svg></i><span>${esc(g.text)}</span><b>${g.current === null ? "" : T > 1 ? `${esc(f(Math.min(g.current, T)))} / ${esc(f(T))}` : ""}</b>${T > 1 && !g.done ? `<u><s style="width:${(k * 100).toFixed(0)}%"></s></u>` : ""}</li>`; }).join("")}
    </ul>
    <p class="chr"><span>${esc(t("ui.reward"))}</span><b>${fmtMoney(r.chapter.reward.money)}</b><b>${fmtNumber(r.chapter.reward.xp)} XP</b></p>
    <div class="modal-actions" style="grid-template-columns:1fr;margin-top:14px">
      <button class="btn btn-gold" data-act="close">${esc(t("story.continue"))}</button>
    </div>`;
  openModal(html);
}

function maybeShowChapterIntro() {
  const id = sim.state.currentResort;
  const ch = sim.state.chapters[id] || (sim.state.chapters[id] = { done: false });
  if (ch.introShown) { tutorResume(); return; }
  ch.introShown = true;
  if (tutorStart()) return;      // nov igralec: vodeni prvi koraki namesto besedila
  setTimeout(() => openStoryModal(id), 400);
}

/* =====================================================================
   9. KARTICA IZBRANEGA OBJEKTA
   ===================================================================== */
function selectObject(sel) {
  S.back = isPhone() && S.tab ? S.tab : null; if (S.back) closePanel();
  S.ctx = sel;
  renderContext();
  $("contextCard").classList.remove("hidden");
}

function hideContext() {
  S.ctx = null;
  $("contextCard").classList.add("hidden");
}

function row(label, value) {
  return `<div class="row"><span>${esc(label)}</span><b>${esc(value)}</b></div>`;
}

function renderContext() {
  const sel = S.ctx;
  if (!sel || !sim || !sim.rt) return;
  const body = $("ctxBody"), actions = { html_: "" };
  if (sel.type === "lift") {
    const i = sim.getLiftInfo(sel.id);
    if (!i) { hideContext(); return; }
    const wip = sim.jobsView().find((j) => j.ref === sel.id), upq = i.upgradeTo ? sim.quoteLiftUp(sel.id) : null;
    const lrec = sim.resortState.lifts.find((l) => l.id === sel.id), real = realText(lrec && lrec.blueprint);
    setI18n($("ctxType"), "tab.lifts");
    setText($("ctxTitle"), i.name);
    body.html_ = [
      row(t("ui.status"), t(i.statusKey)),
      row(t("tab.lifts"), i.typeName),
      real ? row(t("job.real"), real) : "",
      row(t("lift.length"), `${fmtNumber(i.length)} m`),
      row(t("lift.vertical"), `${fmtNumber(i.vertical)} m`),
      row(t("lift.speed"), `${i.speed} m/s`),
      row(t("lift.rideTime"), `${fmtNumber(i.rideMin, 1)} ${t("unit.min")}`),
      row(t("ui.capacityNow"), `${fmtNumber(i.capacity)} ${t("unit.perHour")}`),
      row(t("lift.queueNow"), `${fmtNumber(i.queue)} · ${fmtNumber(i.wait, 1)} ${t("unit.min")}`),
      row(t("ui.util"), `${i.util} %`),
      row(t("lift.ridesToday"), fmtNumber(i.ridesToday)),
      row(t("lift.comfort"), `${i.comfort} %`)
    ].join("");
    const refund = Math.round((i.cost || 0) * GAME.sellRefund);
    actions.html_ = `
      ${wip ? `<button class="btn btn-ghost" disabled>${esc(t("job.left", { time: fmtLong(wip.left) }))}</button>` : upq ? `<button class="btn btn-gold" data-ctx="upgradeLift">${esc(t("job.upL", { type: t(LIFT_TYPES[i.upgradeTo].nameKey), cost: fmtMoney(upq.cost, true), time: fmtLong(upq.sec) }))}</button>` : ""}
      <button class="btn btn-ghost" data-ctx="focus">${esc(t("ui.focus"))}</button>
      <button class="btn btn-danger" data-ctx="demolish" data-refund="${refund}">${esc(t("build.demolish"))}</button>`;
  } else if (sel.type === "piste") {
    const p = sim.getPisteInfo(sel.id);
    if (!p) { hideContext(); return; }
    const pw = sim.jobsView().find((j) => j.ref === sel.id), pq = sim.quotePisteUp(sel.id);
    setText($("ctxType"), `${p.diffName} · ${t("job.level", { n: (sim.resortState.pistes.find((q) => q.id === sel.id) || {}).level || 1 })}`);
    setText($("ctxTitle"), p.name);
    body.html_ = [
      row(t("ui.status"), p.open ? t("ui.open") : t("ui.closedPiste")),
      row(t("lift.length"), `${fmtNumber(p.length)} m`),
      row(t("lift.vertical"), `${fmtNumber(p.vertical)} m`),
      row("Max", `${p.maxGrade} %`),
      row(t("slopes.quality"), `${p.quality} %`),
      row(t("ui.depth"), `${p.depth} cm${p.made ? ` (+${p.made} cm ❄)` : ""}`),
      row(t("ui.skiers"), fmtNumber(p.skiers)),
      p.best ? row(t("ui.best"), `${fmtRaceTime(p.best.time)} ${p.best.medal ? { gold: "🥇", silver: "🥈", bronze: "🥉" }[p.best.medal] : ""}`) : "",
      p.groomPlanned ? `<div class="row"><span>🚜 ${esc(t("ui.groomPlanned"))}</span></div>` : ""
    ].join("");
    const P = sim.resortState.pistes.find((x) => x.id === sel.id);
    const refund = Math.round(((P && P.cost) || 0) * GAME.sellRefund);
    actions.html_ = `
      <button class="btn btn-gold" data-ctx="ski">${icon("i-ski")}${esc(t("slopes.skiIt"))}</button>
      ${pw ? "" : `<button class="btn btn-ghost" data-ctx="cat">${icon("i-cat")}${esc(mt("catGo"))}</button><button class="btn btn-ghost" data-ctx="guns">${icon("i-gun")}${esc(gunChip(sel.id))}</button>`}
      ${pw ? `<button class="btn btn-ghost" disabled>${esc(t("job.left", { time: fmtLong(pw.left) }))}</button>` : pq.reason === "max" ? "" : `<button class="btn ${pq.ok ? "btn-gold" : "btn-ghost"}" data-ctx="upgradePiste">${esc(t("job.upP", { what: t("job.p" + pq.to), cost: fmtMoney(pq.cost, true), time: fmtLong(pq.sec) }))}</button>`}
      <button class="btn btn-danger" data-ctx="demolish" data-refund="${refund}">${esc(t("build.demolish"))}</button>`;
    if (P && P.name === "Poligon FIS" && !pw) { const g = sim.quoteFest("cup"); actions.html_ += g.cur ? (g.cur.live ? `<button class="btn btn-gold" data-ctx="festJoin">${esc(t("fest.join"))}</button>` : `<button class="btn btn-ghost" disabled>${esc(t("fest.cup"))} · ${esc(festWhen("cup", g.cur))}</button>`) : `<button class="btn ${g.ok ? "btn-gold" : "btn-ghost"}" data-ctx="festCup">${esc(t("fest.book", { name: t("fest.cup"), cost: fmtMoney(g.cost, true) }))}</button>`; }
  } else if (sel.type === "plaza") {
    const P = sim.resortState.plaza, q = sim.quotePlaza(), w = sim.jobsView().find((j) => j.ref === "plaza");
    if (!P) { hideContext(); return; }
    setText($("ctxType"), t("plz.type", { n: P.level }));
    setText($("ctxTitle"), t("plz.name"));
    body.html_ = [row(t("plz.guests"), fmtNumber(world.plaza ? Math.round(world.plaza.n || 0) : 0)), row(t("plz.today"), fmtMoney(Math.round((sim.resortState.today && sim.resortState.today.plaza) || 0))), row(t("plz.peak"), t("plz.peakV"))].join("");
    actions.html_ = w ? `<button class="btn btn-ghost" disabled>${esc(t("job.left", { time: fmtLong(w.left) }))}</button>` : q.reason === "max" ? `<button class="btn btn-ghost" disabled>${esc(t("reason.max"))}</button>` : `<button class="btn ${q.ok ? "btn-gold" : "btn-ghost"}" data-ctx="upgradePlaza">${esc(q.reason === "level" ? t("plz.level", q.vars) : t("job.upP", { what: t("plz.u" + q.to), cost: fmtMoney(q.cost, true), time: fmtLong(q.sec) }))}</button>`;
    { const g = sim.quoteFest("gig"); actions.html_ += g.cur ? `<button class="btn btn-ghost" disabled>${esc(t("fest.gig"))} · ${esc(festWhen("gig", g.cur))}</button>` : P.level > 2 ? `<button class="btn ${g.ok ? "btn-gold" : "btn-ghost"}" data-ctx="festGig">${esc(t("fest.book", { name: t("fest.gig"), cost: fmtMoney(g.cost, true) }))}</button>` : ""; }
  } else if (sel.type === "building") {
    const b = sim.getBuildingInfo(sel.id);
    if (!b) { hideContext(); return; }
    const bw = sim.jobsView().find((j) => j.ref === sel.id);
    setText($("ctxType"), t("bld.level", { level: b.level }));
    setText($("ctxTitle"), b.name);
    body.html_ = [
      row(t("bld.level", { level: "" }).trim(), `${b.level} / ${b.maxLevel}`),
      row(t("ui.upkeep"), `${fmtMoney(b.upkeep)}${t("unit.perDay")}`),
      row(t("ui.sector"), t(`bld.placement.${b.zone}`))
    ].join("");
    const refund = Math.round((b.cost || 0) * GAME.sellRefund);
    actions.html_ = `
      ${bw ? `<button class="btn btn-ghost" disabled>${esc(t("job.left", { time: fmtLong(bw.left) }))}</button>` : b.upgradeCost !== null && b.upgradeCost !== undefined ? `<button class="btn btn-gold" data-ctx="upgradeBuilding">${esc(t("bld.upgrade", { cost: fmtMoney(b.upgradeCost) }))}</button>` : `<button class="btn btn-ghost" disabled>${esc(t("bld.maxLevel"))}</button>`}
      <button class="btn btn-danger" data-ctx="demolish" data-refund="${refund}">${esc(t("build.demolish"))}</button>`;
  }
  $("ctxActions").html_ = actions.html_;
}

async function contextAction(act, btn) {
  const sel = S.ctx;
  if (!sel) return;
  let res = null;
  if (act === "focus") {
    const l = sim.rt.lifts.get(sel.id);
    if (l) world.focusOn((l.bottom.x + l.top.x) / 2, (l.bottom.z + l.top.z) / 2, Math.max(500, l.length * 0.9));
    return;
  }
  if (act === "upgradeLift") res = sim.upgradeLift(sel.id);
  if (act === "upgradePiste") res = sim.upgradePiste(sel.id);
  if (act === "upgradePlaza") res = sim.upgradePlaza();
  if (act === "upgradeBuilding") res = sim.upgradeBuilding(sel.id);
  if (act === "festGig" || act === "festCup") { bookFest(act === "festGig" ? "gig" : "cup"); renderContext(); return; }
  if (act === "festJoin") { festGo("cup"); return; }
  if (act === "cat") { enterCat(sel.id); return; }
  if (act === "guns") { openGuns(sel.id); return; }
  if (act === "ski") { hideContext(); openSkiChooser({ piste: sel.id }); return; }
  if (act === "lights") res = sim.buyEquipment("lights", { pisteId: sel.id });
  if (act === "demolish") {
    const name = $("ctxTitle").textContent;
    const refund = Number(btn.getAttribute("data-refund")) || 0;
    if (!(await askConfirm(t("build.demolishConfirm", { name, refund: fmtMoney(refund) })))) return;
    if (!S.ctx || S.ctx.id !== sel.id) return;
    if (sel.type === "lift") res = sim.demolishLift(sel.id);
    else if (sel.type === "piste") res = sim.demolishPiste(sel.id);
    else if (sel.type === "building") res = sim.demolishBuilding(sel.id);
    if (res && res.ok) { audio.play("demolish"); hideContext(); renderPanel(S.tab, true); return; }
  }
  if (res && !res.ok) { toast(reasonText(res), "error"); audio.play("error"); }
  else if (res) { audio.play("build"); haptic(15); }
  renderContext();
  renderPanel(S.tab, true);
}

/* =====================================================================
   10. GRADBENI NAČIN
   ===================================================================== */
function beginBuild(spec) {
  cancelBuild(true);
  hideContext();
  S.build = { ...spec, a: null, b: null, points: [], quote: null, plot: null, drawing: false };
  document.body.classList.add("mode-placing");
  $("buildBar").classList.remove("hidden");
  const rot = $("buildRotate");
  if (rot) rot.classList.add("hidden");
  if (spec.kind === "building") world.showPlots(S.d.plots, spec.typeId);
  if (spec.kind === "piste") world.setControlsEnabled(false);
  if (spec.kind === "building") { S.build.spots = bestPlots(spec.typeId, spec.variant); S.build.si = 0; if (S.build.spots.length) setTimeout(() => S.build && S.build.spots && plotGo(0), 30); }
  updateBuildBar();
  if (window.matchMedia && window.matchMedia("(max-width: 820px)").matches) closePanel();
  renderPanel(S.tab, true);
}

function cancelBuild(silent) {
  if (!S.build) return;
  S.build = null;
  document.body.classList.remove("mode-placing");
  $("buildBar").classList.add("hidden");
  world.clearGhost();
  world.showPlots(null);
  world.setControlsEnabled(true);
  if (!silent) renderPanel(S.tab, true);
}

function buildName(b) {
  if (b.kind === "lift") return t(LIFT_TYPES[b.typeId].nameKey);
  if (b.kind === "piste") return `${t("slopes.draw")} · ${t(DIFFICULTIES[b.diff].nameKey)}`;
  if (b.kind === "lights") return t("equip.lights");
  if (b.kind === "building") {
    const def = sim.buildingDef(b.typeId);
    if (b.variant && def.variants) return t(def.variants[b.variant].nameKey);
    return t(def.nameKey);
  }
  return "";
}

function updateBuildBar() {
  const b = S.build;
  if (!b) return;
  setText($("buildName"), buildName(b));
  let hint = "";
  let cost = 0;
  let ok = false;
  if (b.kind === "lift") {
    hint = b.a ? at("s2") : at("s1");
    if (b.quote) { cost = b.quote.cost; ok = b.quote.ok; if (!ok) hint = reasonText(b.quote, b.typeId); }
  } else if (b.kind === "piste") {
    hint = b.quote ? (b.quote.ok ? (b.quote.gradeWarn ? t("slopes.gradeWarn", b.quote.gradeWarn) : t("build.hintDrawAgain")) : reasonText(b.quote)) : at("dr");
    if (b.quote) { cost = b.quote.cost; ok = b.quote.ok; }
  } else if (b.kind === "building") {
    { const s = b.spots && b.spots[b.si || 0]; hint = s ? `${at("spot", { a: (b.si || 0) + 1, b: b.spots.length })}${s.n ? `, ${at("near", { n: s.n })}` : ""}` : at("noSpot"); }
    const def = sim.buildingDef(b.typeId);
    cost = def ? def.cost : 0;
    if (b.quote) { ok = b.quote.ok; if (!ok) hint = reasonText(b.quote); }
  } else if (b.kind === "lights") {
    hint = t("ui.pickPiste");
  }
  setText($("buildHint"), hint);
  setText($("buildCost"), cost ? fmtMoney(cost) : "—");
  const bc = $("buildCost") && $("buildCost").closest(".build-cost");
  if (bc) bc.classList.toggle("over", cost > sim.state.money);
  const confirmBtn = $("buildConfirm");
  if (confirmBtn) { confirmBtn.disabled = !ok; confirmBtn.html_ = `<svg><use href="#i-check"/></svg><span>${esc(at("put", { c: cost ? fmtMoney(cost, true) : "" }).replace(/ · $/, ""))}</span>`; }
  for (const id of ["spotPrev", "spotNext"]) $(id).classList.toggle("hidden", !(b.kind === "building" && b.spots && b.spots.length > 1));
  $("buildConfirm").classList.toggle("hidden", b.kind === "lights");
}

function confirmBuild() {
  const b = S.build;
  if (!b || !b.quote || !b.quote.ok) return;
  let res = null;
  if (b.kind === "lift") res = sim.buildLift(b.typeId, b.a, b.b);
  else if (b.kind === "piste") res = sim.buildPiste(b.points, b.diff);
  else if (b.kind === "building") res = sim.buildBuilding(b.typeId, b.plot.id, b.variant);
  if (res && res.ok) {
    audio.play("build");
    haptic([10, 30, 10]);
    cancelBuild();
  } else if (res) {
    toast(reasonText(res, b.typeId), "error");
    audio.play("error");
  }
}

/* ---------- kazalec na 3D platnu ---------- */
function bindCanvas() {
  const dom = world.renderer.domElement;
  dom.addEventListener("pointerdown", (e) => {
    audio.init();
    S.pointer = { x: e.clientX, y: e.clientY, t: performance.now(), id: e.pointerId };
    const b = S.build;
    if (b && b.kind === "piste" && S.mode === "build") {
      const hit = world.pick(e.clientX, e.clientY);
      if (hit && hit.point) {
        b.drawing = true;
        b.points = [{ x: hit.point.x, z: hit.point.z }];
        b.quote = null;
        dom.setPointerCapture(e.pointerId);
      }
    }
  });
  dom.addEventListener("pointermove", (e) => {
    const b = S.build;
    const now = performance.now();
    if (b && b.kind === "piste" && b.drawing) {
      if (now - (b._lastPick || 0) < 30) return;
      b._lastPick = now;
      const hit = world.pick(e.clientX, e.clientY);
      if (!hit || !hit.point) return;
      const last = b.points[b.points.length - 1];
      if (Math.hypot(hit.point.x - last.x, hit.point.z - last.z) > 12) {
        b.points.push({ x: hit.point.x, z: hit.point.z });
        world.ghostPiste(b.points, b.diff, true, DIFFICULTIES[b.diff] ? undefined : 35);
      }
      return;
    }
    if (b && b.kind === "lift" && b.a && !b.b) {
      if (now - (b._lastPick || 0) < 70) return;
      b._lastPick = now;
      const hit = world.pick(e.clientX, e.clientY);
      if (!hit || !hit.point) return;
      const q = sim.quoteLift(b.typeId, b.a, hit.point);
      world.ghostLift(b.a, hit.point, b.typeId, q.ok);
      b.quote = q;
      updateBuildBar();
      return;
    }
    // namig ob lebdenju (namizni računalnik)
    if (!b && e.pointerType === "mouse" && now - S.hover > 160 && !S.pointer) {
      S.hover = now;
      const hit = world.pick(e.clientX, e.clientY);
      const tip = $("tooltip");
      if (!tip) return;
      let text = "";
      if (hit && hit.type === "lift") { const i = sim.getLiftInfo(hit.id); if (i) text = `${i.name} · ${fmtNumber(i.wait, 1)} ${t("unit.min")}`; }
      else if (hit && hit.type === "piste") { const p = sim.getPisteInfo(hit.id); if (p) text = `${p.name} · ${p.diffName} · ${p.quality} %`; }
      else if (hit && hit.type === "plaza") text = t("plz.name");
      else if (hit && hit.type === "building") { const bi = sim.getBuildingInfo(hit.id); if (bi) text = `${bi.name} · ${t("bld.level", { level: bi.level })}`; }
      if (text) {
        tip.textContent = text;
        tip.style.left = `${e.clientX + 14}px`;
        tip.style.top = `${e.clientY + 12}px`;
        tip.classList.remove("hidden");
      } else tip.classList.add("hidden");
    }
  });
  const up = (e) => {
    const p = S.pointer;
    S.pointer = null;
    const b = S.build;
    if (b && b.kind === "piste" && b.drawing) {
      b.drawing = false;
      if (b.points.length >= 2) {
        b.quote = sim.quotePiste(b.points, b.diff);
        const pts = b.quote.points || b.points;
        world.ghostPiste(pts.map((q) => ({ x: q.x, z: q.z })), b.quote.diff || b.diff, b.quote.ok);
      }
      updateBuildBar();
      return;
    }
    if (!p || p.id !== e.pointerId) return;
    const moved = Math.hypot(e.clientX - p.x, e.clientY - p.y);
    if (moved > 7 || performance.now() - p.t > 500) return;
    handleTap(e.clientX, e.clientY);
  };
  dom.addEventListener("pointerup", up);
  dom.addEventListener("pointercancel", () => { S.pointer = null; });
  dom.addEventListener("pointerleave", () => { const tip = $("tooltip"); if (tip) tip.classList.add("hidden"); });
}

function handleTap(x, y) {
  if (S.mode !== "build") return;
  S.back = null;
  const hit = world.pick(x, y);
  const b = S.build;
  if (b) {
    if (b.kind === "lift" && hit && hit.point) {
      if (!b.a || b.b) {
        b.a = { x: hit.point.x, z: hit.point.z };
        b.b = null;
        b.quote = null;
        world.clearGhost();
      } else {
        b.b = { x: hit.point.x, z: hit.point.z };
        b.quote = sim.quoteLift(b.typeId, b.a, b.b);
        world.ghostLift(b.a, b.b, b.typeId, b.quote.ok);
        if (!b.quote.ok) audio.play("error");
      }
      audio.play("click");
      updateBuildBar();
    } else if (b.kind === "building") {
      const pl = hit && (hit.plot || (hit.point && plotNear(hit.point)));
      if (pl) {
        plotSet(pl);
        audio.play(b.quote.ok ? "click" : "error");
        updateBuildBar();
      }
    } else if (b.kind === "lights") {
      if (hit && hit.type === "piste") {
        const res = sim.buyEquipment("lights", { pisteId: hit.id });
        if (res.ok) { audio.play("build"); cancelBuild(); }
        else { toast(reasonText(res), "error"); audio.play("error"); }
      }
    }
    return;
  }
  // izbira objekta
  if (hit && (hit.type === "lift" || hit.type === "piste" || hit.type === "building" || hit.type === "plaza") && hit.id) {
    audio.play("click");
    selectObject({ type: hit.type, id: hit.id });
  } else hideContext();
}

/* =====================================================================
   11. 3D SMUČANJE
   ===================================================================== */
/* ---------- zemljevid prog: izbira začetka smučanja ---------- */
let skiMapEl = null;

function skiRunList() {
  const rs = sim.resortState, d = S.d, out = [], rec = sim.state.records.skiRuns[sim.state.currentResort] || {};
  const push = (id, p, built) => { if (p.length > 110) out.push({ id, built, name: p.name, diff: p.diff, pts: p.points, length: p.length, vertical: p.vertical, rec: rec[p.name] || null }); };
  const used = new Set();
  for (const p of d.pistes) {
    const b = rs.pistes.find((x) => x.blueprint === p.id && world.pistes.has(x.id));
    if (b) used.add(b.id);
    push(b ? b.id : p.id, b ? { ...p, points: world.pistes.get(b.id).points, length: world.pistes.get(b.id).length } : p, !!b);
  }
  for (const [id, w] of world.pistes) if (!used.has(id)) push(id, { name: w.data.name, diff: w.diff, points: w.points, length: w.length, vertical: w.points[0].y - w.points[w.points.length - 1].y }, true);
  return out;
}

/* @MAP@ */
function mapEnergy() { const k = sim.state.skier; return ski.active ? ski.energy : k ? clamp(k.e + (Date.now() - k.t) / 36000, 0, 100) : 100; }

function enterSki(pisteId, tour) {
  cancelBuild(true);
  hideContext();
  closePanel();
  const res = tour ? ski.startTour(tour) : ski.start(pisteId);
  if (!res.ok) { toast(reasonText(res), "warn"); return; }
  S.mode = "ski";
  world.showBlueprints(null);
  audio.init();
  audio.play("chime");
}

/** Nočna izmena: igralec sam pelje ratrak po progi */
function enterCat(id) {
  cancelBuild(true); hideContext(); closePanel(); if (ski.active) ski._teardown(true);
  const res = ski.startCat(id); if (!res.ok) { S.mode = "build"; toast(reasonText(res), "warn"); return; }
  S.mode = "ski"; S.catH = 17.7; world.showBlueprints(null); audio.init(); audio.play("open");
}
function onSkiExit() {
  if (S.liveOn && S.now) { S.mode = "build"; nowExit(); if (!S.liveSkip) nowOpen(); return; }
  if (S.liveOn) { S.mode = "build"; document.querySelector(".live-res")?.remove(); if (!S.liveSkip && !liveEl) liveHub(liveRun && liveRun.mode === "cup" ? "cup" : liveRun && liveRun.mode === "week" ? "week" : "races"); return; }
  if (tutor) tutor.skied = true;
  closeSkiMap();
  S.mode = "build";
  updateBlueprints();
  updateHud(true);
  renderPanel(S.tab, true);
}

function onTour() {
  const cut = sim.skiBoost(300);
  audio.play("fanfare");
  if (cut > 0) toast(t("tour.boost", { time: fmtLong(cut) }), "gold");
}

function onSkiResult(r) {
  audio.play(r.medal ? "fanfare" : "chime");
  r.mrx = rxSki(r);
  const cut = r.ok ? sim.skiBoost({ gold: 600, silver: 360, bronze: 180 }[r.medal] || 0) : 0;
  if (cut > 0) { toast(t("job.boosted", { time: fmtLong(cut) }), "gold"); }
  if (r.reward > 0) setTimeout(() => audio.play("cash"), 600);
}

/* =====================================================================
   12. SHRANJEVANJE: samodejno, 3 mesta, izvoz/uvoz
   ===================================================================== */
const SLOT_KEY = (n) => `${GAME.saveKey}.slot${n}`;

function injectSaveUI() {
  const grid = document.querySelector("#settingsModal .settings-grid");
  if (!grid || $("saveSlots")) return;
  const box = document.createElement("div");
  box.style.gridColumn = "1 / -1";
  box.innerHTML = `
    <h3 class="section-title" data-i18n="ui.saveSlots">${esc(t("ui.saveSlots"))}</h3>
    <div id="saveSlots" class="staff-list"></div>
    <div class="loan-row" style="margin-top:10px">
      <button class="btn btn-ghost" id="btnExport" data-i18n="ui.export">${esc(t("ui.export"))}</button>
      <button class="btn btn-ghost" id="btnImport" data-i18n="ui.import">${esc(t("ui.import"))}</button>
      <input type="file" id="importFile" accept="application/json,.json" style="display:none" />
    </div>`;
  const footer = grid.querySelector(".settings-footer");
  grid.insertBefore(box, footer);
  const dm = document.createElement("div");
  dm.style.gridColumn = "1 / -1";
  dm.innerHTML = `<button class="btn btn-gold" id="btnDemo" style="width:100%">${esc(t(S.demo ? "demo.back" : "demo.go"))}</button><p class="field-hint">${esc(t(S.demo ? "demo.backH" : "demo.goH"))}</p>`;
  grid.insertBefore(dm, box);
  $("btnDemo").addEventListener("click", () => { sim.save(); try { localStorage.setItem("skiresort1.demo", S.demo ? "0" : "1"); } catch (e) { return; } location.reload(); });
  $("btnExport").addEventListener("click", exportSave);
  $("btnImport").addEventListener("click", () => $("importFile").click());
  $("importFile").addEventListener("change", (e) => { const f = e.target.files && e.target.files[0]; if (f) importSave(f); e.target.value = ""; });
  $("saveSlots").addEventListener("click", (e) => {
    const btn = e.target.closest("[data-slot]");
    if (!btn) return;
    const n = Number(btn.dataset.slot);
    if (btn.dataset.op === "save") saveSlot(n);
    else loadSlot(n);
  });
  renderSlots();
}

function slotMeta(n) {
  try {
    const raw = localStorage.getItem(SLOT_KEY(n));
    return raw ? JSON.parse(raw) : null;
  } catch (e) { return null; }
}

function renderSlots() {
  const box = $("saveSlots");
  if (!box) return;
  let html = "";
  for (let n = 1; n <= 3; n++) {
    const m = slotMeta(n);
    const info = m ? `${esc(m.resort)} · ${t("hud.level")} ${m.level} · ${fmtMoney(m.money, true)} · ${new Date(m.ts).toLocaleString()}` : esc(t("ui.empty"));
    html += `<div class="staff-row" style="grid-template-columns:auto 1fr auto auto">
      <span><b>${esc(t("ui.slot", { n }))}</b></span>
      <small style="text-align:left">${info}</small>
      <button class="btn btn-sm btn-ghost" data-slot="${n}" data-op="save">${esc(t("ui.save"))}</button>
      <button class="btn btn-sm btn-gold" data-slot="${n}" data-op="load" ${m ? "" : "disabled"}>${esc(t("ui.load"))}</button>
    </div>`;
  }
  box.innerHTML = html;
}

function saveSlot(n) {
  const json = sim.serialize();
  const meta = { ts: Date.now(), resort: sim.resort.name, level: sim.state.level, money: Math.round(sim.state.money), json };
  try {
    localStorage.setItem(SLOT_KEY(n), JSON.stringify(meta));
    sim.save();
    toast(t("toast.saved"), "success");
    audio.play("chime");
  } catch (e) {
    toast(t("err.saveFailed"), "error");
  }
  renderSlots();
}

async function loadSlot(n) {
  const m = slotMeta(n);
  if (!m) return;
  await applyLoadedJson(m.json);
  toast(t("ui.loaded"), "success");
}

function exportFileName() {
  const d = new Date();
  return `alpine-tycoon-${sim.state.currentResort}-${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, "0")}${String(d.getDate()).padStart(2, "0")}.json`;
}

function downloadJson(json) {
  try {
    const blob = new Blob([json], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = exportFileName();
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 2000);
  } catch (e) { /* prenos ni dovoljen */ }
}

/** Izvoz: okno z JSON besedilom, gumbom za kopiranje in prenosom datoteke */
function exportSave() {
  const json = sim.serialize();
  openModal(`
    <h2>${esc(t("ui.export"))}</h2>
    <p class="field-hint">${esc(t("ui.exportHint"))}</p>
    <textarea id="exportText" readonly spellcheck="false" style="width:100%;height:160px;margin-top:10px;font:12px/1.4 ui-monospace,monospace;background:rgba(0,0,0,.3);color:inherit;border:1px solid rgba(255,255,255,.15);border-radius:10px;padding:8px;resize:vertical">${esc(json)}</textarea>
    <p class="field-hint">${esc(exportFileName())} · ${fmtNumber(json.length / 1024, 1)} kB</p>
    <div class="modal-actions" style="margin-top:12px">
      <button class="btn btn-ghost" data-act="download">${esc(t("ui.download"))}</button>
      <button class="btn btn-gold" data-act="copy">${esc(t("ui.copy"))}</button>
    </div>`, {
    copy: () => {
      const ta = $("exportText");
      const done = () => toast(t("ui.copied"), "success");
      const fallback = () => { try { ta.select(); document.execCommand("copy"); done(); } catch (e) { ta.select(); } };
      if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(json).then(done, fallback);
      else fallback();
      return true;
    },
    download: () => { downloadJson(json); return true; }
  }, { wide: true, glow: false });
}

function importSave(file) {
  const reader = new FileReader();
  reader.onload = async () => {
    try {
      JSON.parse(reader.result);
      await applyLoadedJson(String(reader.result));
      toast(t("ui.imported"), "success");
    } catch (e) {
      toast(t("ui.importFail"), "error");
    }
  };
  reader.readAsText(file);
}

async function applyLoadedJson(json) {
  if (ski.active) ski.stop();
  const prevResort = sim.state.currentResort;
  const off = sim.loadFromString(json);
  sim.save();
  closeSettings();
  await loadResort(sim.state.currentResort, { force: sim.state.currentResort !== prevResort || true });
  if (off) sim.presentOffline(off);
}

/* =====================================================================
   13. NASTAVITVE, JEZIK, TIPKOVNICA
   ===================================================================== */
function openSettings() {
  const s = S.settings;
  const set = (id, v) => { const el = $(id); if (!el) return; if (el.type === "checkbox") el.checked = !!v; else el.value = v; };
  set("setQuality", s.quality);
  set("setTerrainRes", String(s.terrainRes));
  set("setShadows", s.shadows);
  set("setBloom", s.bloom);
  set("setSsao", s.ssao);
  set("setSnowfall", s.snowfall);
  set("setLiveWx", s.liveWx !== false);
  set("setRealData", s.realData);
  set("setSound", s.sound);
  set("setHaptics", s.haptics); set("setAssist", s.assist !== false);
  set("setVolume", s.volume); for (const [id, k] of [["setMusic", "music"], ["setSfx", "sfx"]]) { set(id, s[k]); setText($(id + "Out"), `${s[k]} %`); }
  setText($("setVolumeOut"), `${s.volume} %`);
  injectSaveUI();
  renderSlots();
  settingsTabs(); $("settingsModal").classList.remove("hidden");
}

function closeSettings() {
  $("settingsModal").classList.add("hidden");
}

function bindSettings() {
  $("btnSettings").addEventListener("click", () => { audio.play("click"); openSettings(); });
  document.querySelectorAll('[data-close="settingsModal"]').forEach((b) => b.addEventListener("click", closeSettings));
  $("settingsModal").addEventListener("click", (e) => { if (e.target === $("settingsModal")) closeSettings(); });
  const on = (id, ev, fn) => { const el = $(id); if (el) el.addEventListener(ev, fn); };
  on("setQuality", "change", async (e) => {
    S.settings.quality = e.target.value;
    saveSettings();
    try { localStorage.removeItem("skiresort1.gfx"); } catch (err) { /* */ }
    world._noAA = world._noAO = false; await world.setQuality(S.settings.quality, true); world.loadMaterials(snowReal);
  });
  on("setTerrainRes", "change", (e) => { S.settings.terrainRes = Number(e.target.value); saveSettings(); toast(t("ui.nextLoad"), "info"); });
  on("setShadows", "change", (e) => { S.settings.shadows = e.target.checked; saveSettings(); world.setOptions({ shadows: S.settings.shadows }); });
  on("setBloom", "change", (e) => { S.settings.bloom = e.target.checked; saveSettings(); world.setOptions({ bloom: S.settings.bloom }); });
  on("setSsao", "change", (e) => { S.settings.ssao = e.target.checked; saveSettings(); });
  on("setLiveWx", "change", (e) => { S.settings.liveWx = e.target.checked; saveSettings(); if (e.target.checked) liveWeather(true); else sim.setLiveWeather(null); });
  on("setSnowfall", "change", (e) => { S.settings.snowfall = e.target.checked; saveSettings(); world.setOptions({ snowfall: S.settings.snowfall }); });
  on("setRealData", "change", (e) => { S.settings.realData = e.target.checked; saveSettings(); toast(t("ui.nextLoad"), "info"); });
  on("setSound", "change", (e) => { S.settings.sound = e.target.checked; saveSettings(); audio.setEnabled(S.settings.sound); });
  on("setAssist", "change", (e) => { S.settings.assist = SkiMode.assist = e.target.checked; saveSettings(); });
  on("setHaptics", "change", (e) => { S.settings.haptics = e.target.checked; saveSettings(); });
  on("setVolume", "input", (e) => {
    S.settings.volume = Number(e.target.value);
    setText($("setVolumeOut"), `${S.settings.volume} %`);
    audio.setVolume(S.settings.volume / 100);
  });
  on("setVolume", "change", saveSettings);
  for (const [id, k] of [["setMusic", "music"], ["setSfx", "sfx"]]) { on(id, "input", (e) => { S.settings[k] = Number(e.target.value); setText($(id + "Out"), `${S.settings[k]} %`); audio.setLevels(S.settings.music, S.settings.sfx); }); on(id, "change", saveSettings); }
  on("btnSave", "click", () => { if (sim.save()) { toast(t("toast.saved"), "success"); audio.play("chime"); } });
  on("btnReset", "click", async () => {
    if (!(await askConfirm(t("settings.resetConfirm")))) return;
    sim.resetGame();
    sim.save();
    closeSettings();
    await loadResort(sim.state.currentResort, { force: true });
  });
  const off = $("loaderOfflineMode");
  if (off) {
    off.checked = !!S.settings.offline;
    off.addEventListener("change", () => { S.settings.offline = off.checked; saveSettings(); });
  }
}

function bindLanguage() {
  const menu = $("langMenu");
  $("btnLang").addEventListener("click", (e) => {
    e.stopPropagation();
    menu.classList.toggle("hidden");
    $("btnLang").setAttribute("aria-expanded", menu.classList.contains("hidden") ? "false" : "true");
  });
  document.addEventListener("click", (e) => {
    if (!menu.classList.contains("hidden") && !e.target.closest(".lang-wrap")) menu.classList.add("hidden");
  });
  document.querySelectorAll("[data-lang]").forEach((b) => b.addEventListener("click", (e) => {
    e.stopPropagation();
    setLanguage(b.dataset.lang);
    menu.classList.add("hidden");
  }));
  window.addEventListener("langchange", () => {
    if (!sim || !sim.rt) return;
    updateHud(true);
    if (S.tab) {
      navSync(S.tab);
      const list = { lifts: $("liftList"), slopes: $("slopeList") }[S.tab];
      if (list) delete list.dataset.bpHtml;
      renderPanel(S.tab, true);
    }
    if (S.ctx) renderContext();
    if (S.build) updateBuildBar();
    renderSlots();
  });
}

function bindKeyboard() {
  document.addEventListener("keydown", (e) => {
    if (S.mode !== "build" || !S.ready) return;
    if (e.target && (e.target.tagName === "INPUT" || e.target.tagName === "SELECT" || e.target.tagName === "TEXTAREA")) return;
    const k = e.code || e.key;
    if (k === "Escape") {
      if (S.build) cancelBuild();
      else if (!$("settingsModal").classList.contains("hidden")) closeSettings();
      else if (S.ctx) hideContext();
      else if (S.tab) closePanel();
    } else if (k === "Space") {
      e.preventDefault();
      sim.togglePause();
      updateHud(true);
    } else if (k === "Digit1" || k === "Digit2" || k === "Digit3") {
      sim.setSpeed(Number(k.slice(-1)) - 1);
      updateHud(true);
    } else if (k === "KeyK") openSkiChooser();
    else if (k === "Enter" && S.build) confirmBuild();
  });
}

/* ---------- statični gumbi in delegacija klikov v panelu ---------- */
function bindUi() {
  initNav(); initAdvice();
  $("panelClose").addEventListener("click", closePanel);
  const grip = $("panelGrip");
  if (grip) {
    let startY = null;
    grip.addEventListener("pointerdown", (e) => { startY = e.clientY; grip.setPointerCapture(e.pointerId); });
    grip.addEventListener("pointerup", (e) => {
      if (startY === null) return;
      const dy = e.clientY - startY;
      startY = null;
      if (dy > 60) closePanel();
      else if (dy < -40) document.body.classList.add("panel-expanded");
      else document.body.classList.toggle("panel-expanded");
    });
  }
  // filter žičnic
  const lf = $("liftFilter");
  if (lf) lf.addEventListener("click", (e) => {
    const b = e.target.closest("button[data-filter]");
    if (!b) return;
    liftFilter = b.dataset.filter;
    applyLiftFilter();
  });
  // panel: delegacija
  $("panel").addEventListener("click", (e) => {
    const el = e.target.closest("[data-action],[data-build],[data-campaign],[data-fest],[data-loan],[data-step],#btnRepay");
    if (!el) return;
    audio.init();
    if (el.matches("[data-step]")) {
      const rowEl = el.closest(".staff-row");
      if (!rowEl) return;
      const role = rowEl.dataset.staff;
      sim.setStaff(role, (sim.resortState.staff[role] || 0) + Number(el.dataset.step));
      audio.play("click");
      renderManage(false);
      return;
    }
    if (el.id === "btnRepay") {
      const r = sim.repayLoan();
      if (!r.ok) toast(reasonText(r), "warn"); else audio.play("cash");
      renderFinance();
      return;
    }
    if (el.dataset.loan) {
      const r = sim.takeLoan(Number(el.dataset.loan));
      if (!r.ok) { toast(reasonText(r), "error"); audio.play("error"); } else audio.play("cash");
      renderFinance();
      return;
    }
    if (el.dataset.fest) { bookFest(el.dataset.fest); return; }
    if (el.dataset.campaign) {
      const r = sim.startCampaign(el.dataset.campaign);
      if (!r.ok) { toast(reasonText(r), "error"); audio.play("error"); } else audio.play("chime");
      renderManage(false);
      return;
    }
    if (el.dataset.build) {
      const [kind, id] = el.dataset.build.split(":");
      if (kind === "slope") { beginBuild({ kind: "piste", diff: id }); return; }
      if (kind === "equip") {
        if (id === "lights") { beginBuild({ kind: "lights" }); return; }
        const r = sim.buyEquipment(id);
        if (!r.ok) { toast(reasonText(r), "error"); audio.play("error"); }
        else { audio.play("build"); toast(`${t(EQUIPMENT[id].nameKey)} ×${r.count}`, "success"); }
        renderSlopes(false);
        return;
      }
    }
    const act = el.dataset.action, arg = el.dataset.arg;
    if (!act) return;
    e.stopPropagation();
    switch (act) {
      case "buildLift": {
        const T = LIFT_TYPES[arg];
        if (!isUnlocked(T, stateForUnlock())) { toast(el.getAttribute("title") || t("common.locked"), "warn"); audio.play("error"); return; }
        beginBuild({ kind: "lift", typeId: arg });
        break;
      }
      case "buildBuilding": {
        const [typeId, variant] = arg.split(":");
        const def = sim.buildingDef(typeId);
        if (!def || el.classList.contains("locked")) { toast(el.getAttribute("title") || t("common.locked"), "warn"); audio.play("error"); return; }
        beginBuild({ kind: "building", typeId, variant: variant || (def.variants ? Object.keys(def.variants)[0] : undefined) });
        break;
      }
      case "buildLiftBp": {
        const r = sim.buildLiftFromBlueprint(arg);
        if (!r.ok) { toast(reasonText(r), "error"); audio.play("error"); } else audio.play("build");
        delete $("liftList").dataset.bpHtml;
        renderLifts(true);
        updateBlueprints();
        break;
      }
      case "buildPisteBp": {
        const r = sim.buildPisteFromBlueprint(arg);
        if (!r.ok) { toast(reasonText(r), "error"); audio.play("error"); } else audio.play("build");
        delete $("slopeList").dataset.bpHtml;
        renderSlopes(true);
        updateBlueprints();
        break;
      }
      case "selectLift": {
        selectObject({ type: "lift", id: arg });
        const l = sim.rt.lifts.get(arg);
        if (l) world.focusOn((l.bottom.x + l.top.x) / 2, (l.bottom.z + l.top.z) / 2, Math.max(500, l.length * 0.9));
        break;
      }
      case "selectPiste": {
        selectObject({ type: "piste", id: arg });
        const p = sim.rt.pistes.get(arg);
        if (p) { const m = p.points[Math.floor(p.points.length / 2)]; world.focusOn(m.x, m.z, Math.max(500, p.length * 0.6)); }
        break;
      }
      case "skiPiste": openSkiChooser({ piste: arg }); break;
      case "mapLift": openSkiChooser({ lift: arg }); break;
      case "mapPiste": openSkiChooser({ piste: arg }); break;
      case "focusPoint": {
        const [x, z] = arg.split(",").map(Number);
        world.focusOn(x, z, 900);
        break;
      }
      case "unlockSector": {
        const r = sim.unlockSector(arg);
        if (!r.ok) { toast(reasonText(r), "error"); audio.play("error"); } else { audio.play("fanfare"); renderSectors(); }
        break;
      }
      case "research": {
        const r = sim.startResearch(arg);
        if (!r.ok) { toast(reasonText(r), "warn"); audio.play("error"); } else audio.play("chime");
        renderResearch();
        break;
      }
      case "resort": openResortModal(arg); break;
      default: break;
    }
  });
  // alpski zemljevid: piki
  $("alpsPins").addEventListener("click", (e) => {
    const pin = e.target.closest("[data-arg]");
    if (pin) openResortModal(pin.dataset.arg);
  });
  // cene
  const pd = $("priceDay");
  if (pd) pd.addEventListener("input", () => { sim.setPrice("day", Number(pd.value)); renderManage(false); });
  const pv = $("priceVip");
  if (pv) pv.addEventListener("input", () => { sim.setPrice("vip", Number(pv.value)); renderManage(false); });
  // obratovanje
  const ops = { optSnowmaking: "snowmaking", optNightSki: "night", optGrooming: "grooming", optMusic: "music" };
  for (const [id, key] of Object.entries(ops)) {
    const el = $(id);
    if (el) el.addEventListener("change", () => { sim.setOp(key, el.checked); audio.play("click"); });
  }
  // gradbena vrstica
  $("buildCancel").addEventListener("click", () => cancelBuild());
  $("buildConfirm").addEventListener("click", confirmBuild);
  // kartica objekta
  $("ctxClose").addEventListener("click", () => { const b = S.back; S.back = null; hideContext(); if (b) openTab(b); });
  $("ctxActions").addEventListener("click", (e) => {
    const b = e.target.closest("[data-ctx]");
    if (b) contextAction(b.dataset.ctx, b);
  });
  // HUD gumbi
  $("btnPause").addEventListener("click", () => { sim.togglePause(); updateHud(true); audio.play("click"); });
  $("btnSpeed").addEventListener("click", () => { sim.cycleSpeed(); updateHud(true); audio.play("click"); });
  $("btnResort").addEventListener("click", () => openStoryModal());
  $("btnSkiMode").addEventListener("click", () => { audio.init(); openSkiChooser(); });
  // kamera in sloj
  const camBtns = [$("btnCamOrbit"), $("btnCamTop")];
  $("btnCamOrbit").addEventListener("click", () => { world.setCameraMode("orbit"); camBtns.forEach((b) => b.classList.toggle("is-active", b.id === "btnCamOrbit")); });
  $("btnCamTop").addEventListener("click", () => { world.setCameraMode("top"); camBtns.forEach((b) => b.classList.toggle("is-active", b.id === "btnCamTop")); });
  $("btnDayNight").addEventListener("click", () => {
    S.nightPreview = !S.nightPreview;
    $("btnDayNight").classList.toggle("is-active", S.nightPreview);
    toast(S.nightPreview ? t("ui.nightPreview") : t("cam.daynight"), "info");
  });
  $("btnRealData").addEventListener("click", () => {
    const layer = world.toggleLayer();
    S.settings.layer = layer;
    saveSettings();
    if (!world.tex || !world.tex.terrainSatellite) toast(t("ui.noImagery"), "warn");
    else toast(layer === "satellite" ? t("ui.satellite") : t("ui.stylized"), "info");
    $("btnRealData").classList.toggle("is-active", layer === "satellite");
  });
  $("btnPlan").addEventListener("click", () => {
    S.settings.plan = !S.settings.plan;
    saveSettings();
    $("btnPlan").classList.toggle("is-active", S.settings.plan);
    updateBlueprints();
    buildMapLabels();
  });
  // prvi dotik → zvok
  for (const k of ["pointerup", "touchend", "click", "keydown"]) document.addEventListener(k, () => { if (S.settings.sound) audio.unlock(); }, { capture: true, passive: true });
  document.addEventListener("visibilitychange", () => { if (!document.hidden) audio.resume(); });
}

/* ---------- dogodki simulacije ---------- */
function hookSim() {
  sim.on("toast", (e) => {
    const text = e.text || t(e.key, e.vars);
    toast(text, e.kind || "info");
  });
  initSar();
  sim.on("guns", (e) => toast(e.staff ? gn("staff", { c: fmtNumber(e.cm, 1) }) : gn("ready", { m: fmtNumber(Math.round(e.v)) }), e.staff ? "info" : "success"));
  sim.on("build", (e) => {
    if (e.kind === "lift" || e.kind === "piste") {
      const l = $("liftList"), p = $("slopeList");
      if (l) delete l.dataset.bpHtml;
      if (p) delete p.dataset.bpHtml;
      updateBlueprints();
      buildMapLabels();
    }
    if (S.tab) renderPanel(S.tab, true);
    if (S.ctx) renderContext();
  });
  sim.on("remove", () => {
    const l = $("liftList"), p = $("slopeList");
    if (l) delete l.dataset.bpHtml;
    if (p) delete p.dataset.bpHtml;
    updateBlueprints();
    buildMapLabels();
    if (S.tab) renderPanel(S.tab, true);
  });
  sim.on("built", onBuilt);
  sim.on("levelup", () => { audio.play("fanfare"); haptic([20, 40, 20]); if (S.tab) renderPanel(S.tab, true); });
  sim.on("research", (e) => { if (e.phase === "done") audio.play("chime"); if (S.tab === "research") renderResearch(); });
  sim.on("chapter", (e) => {
    audio.play("fanfare");
    const r = RESORT_BY_ID[e.resortId];
    openModal(`
      <h2>${esc(t("story.complete"))}</h2>
      <p>${esc(Lx(r.chapter.title))}</p>
      <div class="offline-amount" style="font-size:36px">+${fmtMoney(e.reward.money)}</div>
      <p>${esc(e.outro)}</p>
      <div class="modal-actions" style="margin-top:14px">
        <button class="btn btn-ghost" data-act="close">${esc(t("story.continue"))}</button>
        <button class="btn btn-gold" data-act="map">${esc(t("tab.map"))}</button>
      </div>`, { map: () => openTab("goals") });
  });
  sim.on("vipFlight", () => { banner(t("vip.arriving"), "i-heli"); audio.play("heli"); });
  initFest();
  sim.on("event", (e) => {
    if (e.phase === "start") banner(`🏁 ${t("mkt.worldcup")}`, "i-star");
    if (e.phase === "finished") audio.play("fanfare");
  });
  sim.on("weather", (w) => {
    if (w.id === "storm") banner(t("weather.storm"), "i-snow");
    else if (w.id === "powder") banner(t("weather.powder"), "i-snow");
  });
  sim.on("season", (e) => {
    const rows = Object.entries(e.summary).map(([id, v]) => `<li style="display:flex;justify-content:space-between"><span>${esc(RESORT_BY_ID[id] ? RESORT_BY_ID[id].name : id)}</span><b>${fmtMoney(v.profit, true)}</b></li>`).join("");
    openModal(`
      <h2>${esc(t("ui.seasonTitle", { n: e.season }))}</h2>
      <ul style="list-style:none;display:grid;gap:6px;margin-top:12px">${rows}</ul>
      <div class="modal-actions" style="grid-template-columns:1fr;margin-top:14px"><button class="btn btn-gold" data-act="close">${esc(t("story.continue"))}</button></div>`);
  });
  sim.on("offlineCollected", () => audio.play("cash"));
  sim.on("day", () => { if (S.tab === "finance") renderFinance(); });
}

/* @BUILD_UI@ */
/* @INTRO@ */
/* =====================================================================
   14. NALAGANJE SMUČIŠČA IN ZAGON
   ===================================================================== */
async function loadResort(id, opts = {}) {
  S.ready = false;
  S.loading = true;
  if (ski && ski.active) ski.stop();
  S.mode = "build";
  cancelBuild(true);
  hideContext();
  closePanel();
  showLoader();
  resetLoaderSources();
  setLoaderProgress(2, "loader.init");
  const useReal = S.settings.realData && !S.settings.offline;
  const d = await loadTerrain(id, {
    offline: !useReal,
    embedded: S.settings.realData !== false,
    resolution: S.settings.terrainRes,
    imagery: false,
    imageryType: "satellite",
    imagerySize: world.q && world.q.terrainTex >= 4096 ? 4096 : 2048,
    onProgress: ({ src, state, pct, key }) => {
      setLoaderSource(src, state);
      setLoaderProgress(pct * 0.72, key);
    }
  });
  S.d = d;
  await world.setTerrain(d, (p, key) => setLoaderProgress(72 + p * 26, key));
  sim.attachTerrain(d);
  if (S.demo && d.core && !sim.resortState.demo) sim.buildToday();
  sim.applyToWorld(world);
  const layer = world.setLayer(S.settings.layer);
  $("btnRealData").classList.toggle("is-active", layer === "satellite");
  const l = $("liftList"), p = $("slopeList");
  if (l) delete l.dataset.bpHtml;
  if (p) delete p.dataset.bpHtml;
  $("btnPlan").classList.toggle("is-active", !!S.settings.plan);
  $("btnPlan").style.display = d.map ? "" : "none";
  updateBlueprints();
  buildMapLabels();
  renderSites(true);
  if (sim.mapRefund) {
    const amount = fmtMoney(sim.mapRefund.refund);
    sim.mapRefund = null;
    const msg = { sl: `Nov resnični zemljevid Kranjske Gore: stare trase so odstranjene, vrnjeno ${amount}.`, en: `New real map of Kranjska Gora: old routes removed, ${amount} refunded.`, de: `Neue echte Karte von Kranjska Gora: alte Strecken entfernt, ${amount} erstattet.` };
    setTimeout(() => toast(Lx(msg), "info"), 1500);
  }
  setLoaderProgress(100, "loader.ready");
  updateHud(true);
  S.loading = false;
  if (!opts.first) {
    hideLoader();
    S.ready = true;
    maybeShowChapterIntro();
  }
  return d;
}

async function travelTo(id) {
  const res = sim.travelTo(id);
  if (!res.ok) { toast(reasonText(res), "warn"); return; }
  audio.play("chime");
  await loadResort(id);
}

function webglAvailable() {
  try {
    const c = document.createElement("canvas");
    return !!(c.getContext("webgl2") || c.getContext("webgl"));
  } catch (e) {
    return false;
  }
}

/** Gumb Začni je že na voljo; medtem v ozadju pripravi goro in nato smučanje (senčilniki, teksture), da v igri ni zatikov.
    Če igralec začne prej, se priprava smučanja preskoči. */
const snowReal = (m) => SkiMode.realSnow(m);
async function warmUp(tapped) {
  world.restoreGfx(); world.loadMaterials(snowReal);
  await wait(250);
  const draw = async () => { world.update(0.016, 1); await world.precompile(); if (ski.active) ski.update(0.016); world.frame(0.016, 1); await nextTick(); };
  try { await draw(); } catch (e) { /* brez priprave se senčilniki prevedejo sproti */ }
  await wait(120);
  if (tapped()) return;
  try { if (ski.start().ok) { await nextTick(); if (!tapped()) await draw(); } } catch (e) { /* */ }
  // vratca, štartni lok in nasprotnik: brez zastoja ob prvi tekmi
  try { if (!tapped() && ski.active) { ski.startLive(SkiMode.LIVE[0], [{ name: "", time: 100 }]); await nextTick(); if (!tapped()) await draw(); } } catch (e) { /* */ }
  // pripravljeni senčilniki ostanejo v spominu tudi po pospravljanju, zato prvi spust steče brez čakanja
  if (world.renderer) for (const p of world.renderer.info.programs || []) if (!p._keep) { p._keep = true; p.usedTimes++; }
  if (ski.active) ski._teardown(true);
}
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const nextTick = () => new Promise((r) => setTimeout(r, 0));

async function boot() {
  extendI18n();
  S.settings = loadSettings();
  setLanguage(getLanguage());
  applyTranslations(document);
  audio.enabled = S.settings.sound;
  audio.volume = S.settings.volume / 100;
  audio.musicV = S.settings.music; audio.sfxV = S.settings.sfx; audio.station = S.settings.station;
  audio.wantRoute = S.settings.aout; if (!S.settings.sndFix) { S.settings.sndFix = 1; soundFix(true); }      // enkrat: zvok nazaj na vklopljeno
  lookInit(); introInit();
  setLoaderProgress(1, "loader.init");
  bindLanguage();

  if (!webglAvailable()) {
    hideLoader();
    $("webglError").classList.remove("hidden");
    return;
  }

  try { S.demo = localStorage.getItem("skiresort1.demo") === "1"; } catch (e) { S.demo = false; }
  if (S.demo) GAME.saveKey += ".danes";                 // ogled ima svojo shrambo, prava igra ostane nedotaknjena
  rxCloudInit();
  sim = new Simulation();
  S.offline = sim.hasSave() ? sim.load() : null;
  if (!sim.state) sim.newGame();

  SkiMode.assist = S.settings.assist !== false; SkiMode.ctl = ["one", "two", "btn"].includes(S.settings.ctl) ? S.settings.ctl : "btn";
  world = new World3D($("scene-root"), {
    quality: S.settings.quality,
    shadows: S.settings.shadows,
    bloom: S.settings.bloom,
    snowfall: S.settings.snowfall
  });
  try {
    await world.init();
  } catch (e) {
    console.error(e);
    hideLoader();
    $("webglError").classList.remove("hidden");
    return;
  }
  ski = new SkiMode(world, sim, {
    colors: rxGear, snowSet: () => S.snowSet, onExit: onSkiExit, onResult: onSkiResult, onMap: () => openSkiChooser(S.now ? { free: 1 } : undefined), onPause: () => skiPause(), raceTick: raceHud,
    onLive, liveGo: () => lv("go"),
    onSar: (n) => { audio.play("fanfare"); setTimeout(() => audio.play("cash"), 500); return rxSar(n); },
    onTour, onGroom: (r) => { audio.play("fanfare"); if (r.pay) setTimeout(() => audio.play("cash"), 500); return r.pay ? rxCat(r.stars) : 0; }, onCatSki: (id) => { ski._teardown(true); ski.tour = null; ski.at = null; enterSki(id); },
    onCue: (c) => { if (c === "gatehit") { audio.play("gatehit"); haptic(12); return; } if (ski && ski.live) { if (c === "gate") { haptic(8); return; } if (c === "tap" || (c === "start" && !ski.fin)) { audio.play(c === "tap" ? "beep" : "beepGo"); return; } } audio.play({ start: "bell", gate: "coin", miss: "error", tired: "tired", breath: "breath", order: "order", fed: "fed", heli: "heli" }[c] || "click"); if (c === "gate") haptic(8); }
  });

  bindUi();
  rxShopInit();
  bindSettings();
  bindKeyboard();
  bindCanvas();
  hookSim();
  initBuildUi();

  requestAnimationFrame(loop);
  try {
    await loadResort(sim.state.currentResort, { first: true });
  } catch (e) {
    console.error("[main] nalaganje ni uspelo, preklapljam na proceduralni teren", e);
    S.settings.offline = true;
    await loadResort(sim.state.currentResort, { first: true });
    S.settings.offline = false;
  }
  let go = false;
  const start = waitForStart().then(() => { go = true; }), warm = warmUp(() => go);
  await start; await warm;
  audio.init();
  hideLoader();
  S.ready = true;
  liveWeather(true);
  setInterval(() => liveWeather(false), 1800000);
  S.booted = true;
  sim.installAutosave(30);
  if (S.want === "live") await enterLive(true);
  else {
    if (S.offline) sim.presentOffline(S.offline);
    else maybeShowChapterIntro();
    if (sim.finishedAway && sim.finishedAway.length) setTimeout(() => showAway(sim.finishedAway), S.offline ? 5200 : 900);
    sim.save();
  }

  // za razhroščevanje v konzoli
  window.__alpine = { sim, world, ski, audio, S };
}

/* =====================================================================
   15. GLAVNA ZANKA
   ===================================================================== */
let lastFrame = performance.now();
let lastSec = 0;

function liftProximity() {
  if (!world || !world.lifts.size) return 0;
  const cam = world.camera.position;
  let best = Infinity;
  for (const L of world.lifts.values()) {
    const d1 = Math.hypot(cam.x - L.A.x, cam.y - L.A.y, cam.z - L.A.z);
    const d2 = Math.hypot(cam.x - L.B.x, cam.y - L.B.y, cam.z - L.B.z);
    best = Math.min(best, d1, d2);
  }
  return clamp(1 - best / 700, 0, 1);
}

function loop(now) {
  requestAnimationFrame(loop);
  const dt = Math.min(S.mode === "ski" ? 0.25 : 0.1, Math.max(0, (now - lastFrame) / 1000));
  lastFrame = now;
  if (!world || !sim) return;

  if (!S.ready || !sim.rt) {
    // med nalaganjem: počasno kroženje kamere za ozadjem nalagalnika
    return;      // predstavitvena stran prekriva prizor: vsa moč gre za nalaganje
  }

  const skiing = S.mode === "ski" && ski.active;
  sim.quiet = !!tutor || !!S.liveOn; if (!S.liveOn) sim.update(dt); if (now - (S.sarT || 0) > 300) { S.sarT = now; sarPill(); }
  sim.updateWorld(world);
  if (skiing && SkiMode.SETS[S.snowSet]) world.setWeather(SkiMode.SETS[S.snowSet].wx, 1);      // izbrane razmere veljajo samo za vožnjo
  if (S.nightPreview && !skiing) world.setTime(21.5);
  if (S.liveOn) world.setTime(skiing ? S.liveH || 11 : 11); if (S.now) nowTick(skiing);
  if (skiing && ski.cat) world.setTime((S.catH = Math.min(20.5, S.catH + dt * 0.012)));      // iz modrega mraka v noč
  if (skiing) {
    ski.update(dt);
    world.frame(dt, 1);
    if (mapLabels.length) placeMapLabels();
    placeJobTags();
  } else {
    world.frame(dt, sim.timeScale);
    placeMapLabels();
    placeJobTags();
  }

  // zvok
  const pc = skiing ? ski.pos : world.camera.position, party = sim.resortState.ops.music ? world.partyLevel(pc.x, pc.y, pc.z, skiing ? 48 : 120) : 0;
  const own = skiing && SkiMode.SETS[S.snowSet], W = WEATHER[own ? own.wx : sim.resortState.weather.id] || WEATHER.sunny;
  audio.update({
    mode: skiing ? "ski" : "build",
    party, sun: world.sunK || 0, hour: sim.resortState.hour !== undefined ? sim.resortState.hour : sim.state.hour,
    night: S.nightPreview ? 1 : world.night,
    wind: W.wind * (own ? 1 : sim.resortState.weather.intensity),
    skiSpeed: skiing && !ski.cat ? ski.vel.length() : 0,
    skiEdge: skiing ? ski.edge || 0 : 0,
    skiSkid: skiing ? ski.skid || 0 : 0,
    live: skiing && !!ski.live, skiG: skiing ? Math.abs(ski.latAcc || 0) : 0, skiTuck: skiing && !!ski.tuckOn, crowd: skiing ? crowdNear() : null, gun: skiing && ski.live && world.raceGuns ? world.gunNear(ski.pos.x, ski.pos.z, ski.yaw) : skiing && S.now ? world.catNear(ski.pos.x, ski.pos.z, ski.yaw) : null, skiTunnel: skiing ? ski.inTunnel || 0 : 0, skiBrake: skiing && !!(ski._lastInput && ski._lastInput.brake), skiTurn: skiing ? -(ski.steerS || 0) : 0,
    skiPowder: skiing && (ski.surf === "powder" || !!(ski.cond && ski.cond.fresh)), skiIce: skiing ? ski.icy || 0 : 0,
    onGround: skiing ? ski.onGround && ski.state === "run" : false,
    cat: skiing && ski.cat ? { v: Math.abs(ski.cat.v), load: ski.cat.pit || 0, down: ski.cat.lift < 0.5 } : null,
    liftProx: skiing ? 0 : liftProximity()
  });
  if (skiing && !ski.cat) { trackSkiSounds(); if (!ski.live) miniMap(now); }

  // UI (omejeno)
  if (now - S.lastHud > 250 && !skiing) {
    S.lastHud = now;
    updateHud(false);
    renderSites(false);
    goalPill();
    if (S.build) updateBuildBar();
  }
  if (now - S.lastPanel > 1000 && !skiing) {
    S.lastPanel = now;
    if (S.tab && now > touchBusy) renderPanel(S.tab, false);
    if (S.ctx && now > touchBusy) renderContext();
  }
  if (now - lastSec > 1000) {
    lastSec = now;
    const fps = $("fpsValue");
    if (fps) setText(fps, String(world.fps));
  }
}

/* zvoki dogodkov med smučanjem (pristanek, padec, triki, kovanci) */
const skiPrev = { onGround: true, state: "idle", score: 0, coins: 0 };
/* ---------- živo vreme s Krvavca (MET Norway, CC BY 4.0; predpomnjeno 3 ure po njihovih pravilih) ---------- */
const WX_URL = "https://api.met.no/weatherapi/locationforecast/2.0/compact?altitude=1600&lat=46.2996&lon=14.5279", WX_KEY = "skiresort1.wx";
function wxNow(series, now = Date.now()) {
  let e = null;
  for (const q of series) { if (Date.parse(q.time) <= now + 1800000) e = q; else break; }
  e = e || series[0];
  if (!e || now - Date.parse(e.time) > 7200000) return null;
  const a = e.data.instant.details, n = e.data.next_1_hours || e.data.next_6_hours || {}, code = (n.summary && n.summary.symbol_code) || "", mm = (n.details && n.details.precipitation_amount) || 0;
  const T = a.air_temperature, w = a.wind_speed || 0, cl = a.cloud_area_fraction || 0, wet = mm > 0.05 || /snow|sleet|rain/.test(code);
  const id = /fog/.test(code) ? "fog" : wet && T < 1.5 ? (w > 11 ? "storm" : "snowfall") : T > 4 && w > 7 ? "foehn" : w > 9 ? "windy" : wet || cl > 55 ? "cloudy" : T > 3 ? "spring" : "sunny";
  return { id, temp: T, wind: Math.max(1, w * (id === "storm" ? 1.6 : 1)), intensity: clamp(id === "snowfall" || id === "storm" ? 0.45 + mm * 0.4 : 0.8, 0.45, 1), at: e.time };
}
async function liveWeather(say) {
  if (!sim || S.settings.liveWx === false || sim.state.currentResort !== "krvavec") return;
  let c = null;
  try { c = JSON.parse(localStorage.getItem(WX_KEY) || "null"); } catch (e) { /* */ }
  if (!c || Date.now() - c.t > 10800000) {
    try {
      const r = await fetch(WX_URL);
      if (!r.ok) return;
      const j = await r.json();
      c = { t: Date.now(), s: j.properties.timeseries.slice(0, 30).map((q) => ({ time: q.time, data: { instant: q.data.instant, next_1_hours: q.data.next_1_hours, next_6_hours: q.data.next_6_hours } })) };
      try { localStorage.setItem(WX_KEY, JSON.stringify(c)); } catch (e) { /* kvota */ }
    } catch (e) { return; }                       // brez povezave ostane vreme iz igre
  }
  const w = wxNow(c.s);
  sim.setLiveWeather(w);
  if (w && say) toast(t("wx.now", { temp: fmtNumber(w.temp, 1), what: t(WEATHER[w.id].nameKey).toLowerCase() }), "info");
}

/** Kako blizu so navijači in na kateri strani */
function crowdNear() {
  const Z = world && world.stage; if (!Z || !ski.live) return null; const n = performance.now(), c = crowdNear.c || (crowdNear.c = { k: 0, pan: 0, t: 0 }); if (n - c.t < 110) return c; c.t = n;
  const p = ski.pos, sx = Math.cos(ski.yaw), sz = -Math.sin(ski.yaw); let k = 0, q = 0; for (const w of Z.who) { const dx = w.x - p.x, dz = w.z - p.z, d2 = dx * dx + dz * dz; if (d2 > 8100) continue; const g = 1 / (1 + d2 / 190); k += g; q -= g * (dx * sx + dz * sz) / (Math.sqrt(d2) + 1); }
  c.pan = k > 0 ? q / k : 0; c.k = clamp(k / 9, 0, 1) * (ski.fin && ski.fin.ok ? 1 : 0.85); return c;
}
/** Švist, ko peljemo tik mimo stebra, drevesa ali vratc */
function passSounds() {
  const v = ski.vel.length(), p = ski.pos, n = performance.now(); if (v < 7 || !ski.onGround && !ski.live) return; const fx = ski.vel.x / v, fz = ski.vel.z / v, P = passSounds.m || (passSounds.m = new Map());
  const chk = (id, x, z, R, k) => { const dx = x - p.x, dz = z - p.z, a = dx * fx + dz * fz, l = dx * fz - dz * fx, o = P.get(id); P.set(id, a); if (o > 0 && a <= 0 && Math.abs(l) < R) audio.whoosh(v, l > 0 ? -0.8 : 0.8, k * (1 - Math.abs(l) / R * 0.7)); };
  if (P.size > 400) P.clear();
  const G = ski.course && ski.course.gates, r = ski.race; if (G && r) for (let i = Math.max(0, r.next - 1); i < Math.min(G.length, r.next + 1); i++) for (const s of [-1, 1]) chk(`g${i}${s}`, G[i].x + G[i].nx * s * G[i].half, G[i].z + G[i].nz * s * G[i].half, 9, 1);
  if (n - (passSounds.t || 0) > 60) { passSounds.t = n; passSounds.o = ski._nearbyObstacles ? [...ski._nearbyObstacles(p.x, p.z)].slice(0, 40) : []; } for (const q of passSounds.o || []) chk(`${q.x | 0},${q.z | 0}`, q.x, q.z, 7, q.kind === "tree" ? 0.55 : 0.9);
}
function trackSkiSounds() {
  if (ski.state === "crash" && skiPrev.state !== "crash") audio.play("crash");
  if (!ski.onGround) { skiPrev.vy = Math.min(skiPrev.vy || 0, ski.vel.y); skiPrev.airT = (skiPrev.airT || 0) + 1; }
  if (ski.onGround && !skiPrev.onGround && ski.state === "run" && (skiPrev.airT || 0) > 7) { audio.landV = 0.2 + Math.min(1, (skiPrev.airT || 0) / 55); audio.play("land"); }
  if (ski.onGround) { skiPrev.vy = 0; skiPrev.airT = 0; }
  if (ski.coins > skiPrev.coins) audio.play("coin");
  if (ski.score - skiPrev.score >= 300 && ski.state === "run" && !ski.live) audio.play("trick");
  // vsak nov zavoj zareže v sneg
  if (ski.onGround && ski.state === "run" && ski.turnSign !== skiPrev.turn) { skiPrev.turn = ski.turnSign; audio.turnV = ski.vel.length(); audio.turnP = ski.turnSign > 0 ? 1 : -1; if (audio.turnV > 5) audio.play("turn"); }
  passSounds();
  skiPrev.onGround = ski.onGround;
  skiPrev.state = ski.state;
  skiPrev.score = ski.score;
  skiPrev.coins = ski.coins;
}

/* =====================================================================
   ZAGON
   ===================================================================== */
if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot);
else boot();

return {  };
})();

