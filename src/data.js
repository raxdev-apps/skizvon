const __data = (() => {
/* =====================================================================
   ALPINE TYCOON 3.0 — data.js
   Statični podatki igre + i18n (SL / EN / DE)
   ---------------------------------------------------------------------
   Vsebina:
     1.  GAME            – osnovne konstante igre (čas, ekonomija, offline)
     2.  DATA_SOURCES    – resnični viri (Terrarium DEM, Esri, Overpass)
     3.  DIFFICULTIES    – težavnosti prog
     4.  LIFT_TYPES      – 5 tipov žičnic
     5.  BUILDINGS       – 6 objektov (dolina + gora)
     6.  INFRASTRUCTURE  – parkirišče, blagajna
     7.  EQUIPMENT       – ratrak, snežni top, razsvetljava, skakalnica
     8.  SECTORS         – gorski sektorji po višini
     9.  STAFF, MARKETING, WEATHER, GUEST_TYPES
     10. RESEARCH        – drevo raziskav / nadgradenj (5 vej × 3 stopnje)
     11. TRICKS, SKI     – 3D smučanje (triki, fizika)
     12. RESORTS         – 10 resničnih smučišč + poglavja zgodbe
     13. I18N            – vsi prevodi SL / EN / DE
     14. i18n pomočniki  – t(), setLanguage(), applyTranslations(), fmt*
   Opomba: koordinate vrhov in dolžine prog so prilagojene za igro
   (približne). Resnične trase se ob povezavi naložijo iz OSM.
   ===================================================================== */

/* ---------------------------------------------------------------------
   1. OSNOVNE KONSTANTE IGRE
   --------------------------------------------------------------------- */
const GAME = {
  version: "0.1.0",
  saveKey: "skiresort1.save",
  settingsKey: "skiresort1.settings",
  langKey: "skiresort1.lang",

  startMoney: 600000,
  startLevel: 1,
  startResort: "krvavec",

  // čas: en igralni dan traja DAY_LENGTH_SEC realnih sekund pri ×1
  dayLengthSec: 480,
  openHour: 8.5,          // 08:30
  closeHour: 16.5,        // 16:30
  nightCloseHour: 22,     // z nočno smuko
  seasonDays: 120,
  speeds: [1, 2, 3],

  // ekonomija
  defaultDayPass: 52,
  minDayPass: 15,
  maxDayPass: 120,
  defaultVipPrice: 390,
  guestsPerCar: 2.6,
  baseSpendFood: 14,      // € na gosta v gostinstvu (pri 100 % pokritosti)
  parkingFee: 8,          // € na avto
  priceElasticity: 1.35,  // občutljivost povpraševanja na ceno
  loanRates: { 500000: 0.045, 2000000: 0.059 },
  sellRefund: 0.55,       // vračilo ob rušenju

  // offline zaslužek (Idle Tycoon)
  offline: {
    minAwaySec: 120,      // pod 2 min ni modala
    maxHours: 8,          // zgornja meja obračuna
    efficiency: 0.45,     // delež spletnega zaslužka
    researchBonusKey: "offlineEfficiency",
    doubleCooldownHours: 4 // ×2 prevzem največ enkrat na 4 h
  },

  // napredovanje
  xpPerGuest: 0.2,
  xpPerBuild: 80,
  levelXp: (lvl) => Math.round(400 * Math.pow(lvl, 1.55)),
  ratingThresholds: [0, 45, 60, 72, 84], // zadovoljstvo % → 1..5 zvezdic

  // vrste pred žičnicami
  queue: {
    maxVisibleSkiers: 60,   // 3D figur v vrsti
    toleranceMin: 12,       // povprečna strpnost v minutah
    leaveSatisfactionHit: 6
  },

  // VIP helikopter
  vip: {
    baseArrivalsPerDay: 6,
    flightDurationSec: 22,
    satisfactionBonus: 2
  }
};

/* ---------------------------------------------------------------------
   2. VIRI RESNIČNIH PODATKOV
   --------------------------------------------------------------------- */
const DATA_SOURCES = {
  terrarium: {
    url: "https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{z}/{x}/{y}.png",
    // višina = (R * 256 + G + B / 256) - 32768
    decode: (r, g, b) => r * 256 + g + b / 256 - 32768,
    maxZoom: 15,
    defaultZoom: 13,
    timeoutMs: 9000,
    attribution: "Terrain © Mapzen, AWS Open Data Terrain Tiles"
  },
  imagery: {
    url: "https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}",
    maxZoom: 17,
    defaultZoom: 14,
    timeoutMs: 9000,
    attribution: "Imagery © Esri, Maxar, Earthstar Geographics"
  },
  overpass: {
    endpoints: [
      "https://overpass-api.de/api/interpreter",
      "https://overpass.kumi.systems/api/interpreter",
      "https://maps.mail.ru/osm/tools/overpass/api/interpreter"
    ],
    timeoutMs: 14000,
    // {bbox} = south,west,north,east
    query: (bbox) => `[out:json][timeout:25];(way["piste:type"="downhill"](${bbox});way["aerialway"](${bbox});node["aerialway"="station"](${bbox});way["piste:type"="nordic"](${bbox}););out body geom;`,
    attribution: "Data © OpenStreetMap contributors (ODbL)"
  },
  cacheName: "alpine-tycoon-tiles-v1",
  cacheMaxAgeDays: 30
};

/* OSM vrednosti → notranji tipi */
const OSM_MAP = {
  pisteDifficulty: {
    novice: "green",
    easy: "blue",
    intermediate: "red",
    advanced: "black",
    expert: "black",
    freeride: "freeride",
    extreme: "freeride"
  },
  aerialway: {
    "t-bar": "tbar",
    "j-bar": "tbar",
    "platter": "tbar",
    "drag_lift": "tbar",
    "rope_tow": "tbar",
    "magic_carpet": "tbar",
    "chair_lift": "chair4d",
    "mixed_lift": "gondola",
    "gondola": "gondola",
    "cable_car": "gondola"
  }
};

/* ---------------------------------------------------------------------
   3. TEŽAVNOSTI PROG
   --------------------------------------------------------------------- */
const DIFFICULTIES = {
  green:    { id: "green",    color: "#3ecf7a", minGrade: 0,  maxGrade: 14, costPer100m: 4000,  groomable: true,  skillMin: 0,    attract: { beginner: 1.0, family: 1.0, intermediate: 0.3, expert: 0.05 }, nameKey: "diff.green" },
  blue:     { id: "blue",     color: "#3d8bff", minGrade: 8,  maxGrade: 25, costPer100m: 6000,  groomable: true,  skillMin: 0.2,  attract: { beginner: 0.5, family: 0.9, intermediate: 1.0, expert: 0.3 }, nameKey: "diff.blue" },
  red:      { id: "red",      color: "#ff4d5e", minGrade: 20, maxGrade: 40, costPer100m: 8000,  groomable: true,  skillMin: 0.45, attract: { beginner: 0.0, family: 0.3, intermediate: 1.0, expert: 0.8 }, nameKey: "diff.red" },
  black:    { id: "black",    color: "#1a1d24", minGrade: 35, maxGrade: 75, costPer100m: 11000, groomable: true,  skillMin: 0.7,  attract: { beginner: 0.0, family: 0.0, intermediate: 0.3, expert: 1.0 }, nameKey: "diff.black" },
  freeride: { id: "freeride", color: "#ff9f43", minGrade: 25, maxGrade: 90, costPer100m: 1500,  groomable: false, skillMin: 0.8,  attract: { expert: 0.6, freerider: 1.0 }, nameKey: "diff.freeride" },
  park:     { id: "park",     color: "#c06cff", minGrade: 8,  maxGrade: 30, costFlat: 60000,    groomable: true,  skillMin: 0.4,  attract: { freerider: 0.8, intermediate: 0.4, expert: 0.5 }, nameKey: "diff.park" },
  slalom:   { id: "slalom",   color: "#ff5fa2", minGrade: 15, maxGrade: 45, costFlat: 25000,    groomable: true,  skillMin: 0.5,  attract: { expert: 0.6, intermediate: 0.3 }, nameKey: "diff.slalom" }
};

/* ---------------------------------------------------------------------
   4. TIPI ŽIČNIC (5)
   capacityPerHour = osebe/h, speed = m/s, cene v €
   --------------------------------------------------------------------- */
const LIFT_TYPES = {
  chair1: {
    id: "chair1", category: "chair", nameKey: "lift.chair1", descKey: "lift.chair1.desc", icon: "i-lift",
    seats: 1, capacityPerHour: 600, speed: 2.2, detachable: false, maxLength: 1500, maxVertical: 480, maxGradient: 0.75,
    baseCost: 70000, costPerMeter: 95, towerCost: 3500, towerSpacing: 95, upkeepPerDay: 170, energyPerHour: 60,
    comfort: 0.2, windLimit: 15, beginnerFriendly: 0.5, minLevel: 1, requires: null, buildDays: 1, upgradeTo: "chair2",
    visual: { carrier: "chair", seatsPerCarrier: 1, bubble: false, heated: false, cableHeight: 8, towerHeight: 9, color: "#5a4a3a", accent: "#c8a060", stationSize: [4, 5, 5] }
  },
  chair8h: {
    id: "chair8h", category: "chair", nameKey: "lift.chair8h", descKey: "lift.chair8h.desc", icon: "i-lift",
    seats: 8, capacityPerHour: 4200, speed: 6.5, detachable: true, maxLength: 3000, maxVertical: 900, maxGradient: 0.85,
    baseCost: 1500000, costPerMeter: 560, towerCost: 22000, towerSpacing: 150, upkeepPerDay: 880, energyPerHour: 430,
    comfort: 1.0, windLimit: 22, beginnerFriendly: 0.95, minLevel: 7, requires: null, buildDays: 5, upgradeTo: null,
    visual: { carrier: "chair", seatsPerCarrier: 8, bubble: true, bubbleColor: "#49b6ff", heated: true, cableHeight: 12, towerHeight: 15, color: "#f2f5f8", accent: "#49b6ff", stationSize: [9, 7, 16] }
  },
  gondola6: {
    id: "gondola6", category: "gondola", nameKey: "lift.gondola6", descKey: "lift.gondola6.desc", icon: "i-lift",
    seats: 6, capacityPerHour: 2000, speed: 5.0, detachable: true, maxLength: 4500, maxVertical: 1300, maxGradient: 1.0,
    baseCost: 700000, costPerMeter: 420, towerCost: 18000, towerSpacing: 200, upkeepPerDay: 800, energyPerHour: 380,
    comfort: 0.6, windLimit: 18, beginnerFriendly: 1.0, carriesPedestrians: true, minLevel: 3, requires: null, buildDays: 5, upgradeTo: "gondola",
    visual: { carrier: "gondola", seatsPerCarrier: 6, cabinColor: "#c9302c", cabinGlass: "#9fd6ff", cableHeight: 13, towerHeight: 16, color: "#b8b0a0", accent: "#c9302c", stationSize: [10, 6, 12] }
  },
  tbar: {
    id: "tbar",
    category: "surface",
    nameKey: "lift.tbar",
    descKey: "lift.tbar.desc",
    icon: "i-lift",
    seats: 2,
    capacityPerHour: 1000,
    speed: 3.0,
    detachable: false,
    maxLength: 1300,
    maxVertical: 380,
    maxGradient: 0.6,
    baseCost: 45000,
    costPerMeter: 85,
    towerCost: 2500,
    towerSpacing: 90,
    upkeepPerDay: 160,
    energyPerHour: 55,         // kWh
    comfort: 0.25,             // 0..1
    windLimit: 22,             // m/s – nad tem se ustavi
    beginnerFriendly: 0.45,
    minLevel: 1,
    requires: null,
    buildDays: 1,
    upgradeTo: "chair2",
    visual: { carrier: "tbar", cableHeight: 4.5, towerHeight: 6, color: "#d6dde8", accent: "#e8c878", stationSize: [4, 3, 3] }
  },
  chair2: {
    id: "chair2",
    category: "chair",
    nameKey: "lift.chair2",
    descKey: "lift.chair2.desc",
    icon: "i-lift",
    seats: 2,
    capacityPerHour: 1200,
    speed: 2.3,
    detachable: false,
    maxLength: 1700,
    maxVertical: 520,
    maxGradient: 0.75,
    baseCost: 120000,
    costPerMeter: 160,
    towerCost: 6000,
    towerSpacing: 110,
    upkeepPerDay: 240,
    energyPerHour: 90,
    comfort: 0.45,
    windLimit: 18,
    beginnerFriendly: 0.75,
    minLevel: 1,
    requires: null,
    buildDays: 2,
    upgradeTo: "chair4d",
    visual: { carrier: "chair", seatsPerCarrier: 2, bubble: false, heated: false, cableHeight: 9, towerHeight: 11, color: "#3a4a63", accent: "#e8c878", stationSize: [8, 5, 6] }
  },
  chair4d: {
    id: "chair4d",
    category: "chair",
    nameKey: "lift.chair4d",
    descKey: "lift.chair4d.desc",
    icon: "i-lift",
    seats: 4,
    capacityPerHour: 2400,
    speed: 5.0,
    detachable: true,
    maxLength: 2300,
    maxVertical: 700,
    maxGradient: 0.8,
    baseCost: 320000,
    costPerMeter: 260,
    towerCost: 11000,
    towerSpacing: 130,
    upkeepPerDay: 420,
    energyPerHour: 210,
    comfort: 0.65,
    windLimit: 17,
    beginnerFriendly: 0.85,
    minLevel: 3,
    requires: null,
    buildDays: 3,
    upgradeTo: "chair6h",
    visual: { carrier: "chair", seatsPerCarrier: 4, bubble: false, heated: false, cableHeight: 10, towerHeight: 13, color: "#2b3a52", accent: "#8fd3ff", stationSize: [14, 7, 9] }
  },
  chair6h: {
    id: "chair6h",
    category: "chair",
    nameKey: "lift.chair6h",
    descKey: "lift.chair6h.desc",
    icon: "i-lift",
    seats: 6,
    capacityPerHour: 3200,
    speed: 6.0,
    detachable: true,
    maxLength: 2700,
    maxVertical: 800,
    maxGradient: 0.85,
    baseCost: 780000,
    costPerMeter: 380,
    towerCost: 16000,
    towerSpacing: 140,
    upkeepPerDay: 640,
    energyPerHour: 330,
    comfort: 0.9,
    windLimit: 19,
    beginnerFriendly: 0.9,
    minLevel: 5,
    requires: { research: "comfort_1" },
    buildDays: 4,
    upgradeTo: "chair8h",
    visual: { carrier: "chair", seatsPerCarrier: 6, bubble: true, bubbleColor: "#f0a640", heated: true, cableHeight: 11, towerHeight: 14, color: "#1f2b3e", accent: "#e8c878", stationSize: [18, 8, 11] }
  },
  gondola: {
    id: "gondola",
    category: "gondola",
    nameKey: "lift.gondola",
    descKey: "lift.gondola.desc",
    icon: "i-lift",
    seats: 10,
    capacityPerHour: 3400,
    speed: 6.0,
    detachable: true,
    maxLength: 4500,
    maxVertical: 1300,
    maxGradient: 1.0,
    baseCost: 1100000,
    costPerMeter: 520,
    towerCost: 24000,
    towerSpacing: 220,
    upkeepPerDay: 900,
    energyPerHour: 420,
    comfort: 1.0,
    windLimit: 20,
    beginnerFriendly: 1.0,
    carriesPedestrians: true,   // gostje brez smuči (koče, razgled)
    minLevel: 4,
    requires: null,
    buildDays: 6,
    upgradeTo: null,
    visual: { carrier: "gondola", seatsPerCarrier: 10, cabinColor: "#1c2430", cabinGlass: "#9fd6ff", cableHeight: 14, towerHeight: 18, color: "#cfd6e2", accent: "#e8c878", stationSize: [20, 10, 14] }
  }
};
for (const T of Object.values(LIFT_TYPES)) for (const k of ["baseCost", "costPerMeter", "towerCost"]) T[k] = Math.round(T[k] * 0.6);
const LIFT_ORDER = ["tbar", "chair2", "chair4d", "chair6h", "chair8h", "gondola"];

/* ---------------------------------------------------------------------
   5. OBJEKTI ZA GRADNJO (6) — dolina in gora
   placement: valley | station | slope | summit
   --------------------------------------------------------------------- */
const BUILDINGS = {
  hut: {
    id: "hut",
    nameKey: "bld.hut",
    descKey: "bld.hut.desc",
    icon: "i-hut",
    category: "food",
    placement: ["slope", "station", "summit"],
    cost: 150000,
    upkeepPerDay: 260,
    capacity: 80,               // sedežev
    spendPerGuest: 16,
    satisfaction: 6,            // + točke v radiju
    radius: 600,                // m vpliva vzdolž prog
    restBonus: 0.15,            // gostje ostanejo dlje → več voženj
    attract: { family: 0.6, intermediate: 0.5, beginner: 0.4, expert: 0.3 },
    minLevel: 1,
    requires: null,
    footprint: 14,
    levels: [
      { cost: 0,      capacityMult: 1.0, incomeMult: 1.0 },
      { cost: 90000,  capacityMult: 1.6, incomeMult: 1.3 },
      { cost: 220000, capacityMult: 2.4, incomeMult: 1.7 }
    ],
    visual: { model: "alpineHut", roof: "#5a3a26", wall: "#8a5a3a", stone: "#9aa0a8", smoke: true }
  },
  rental: {
    id: "rental",
    nameKey: "bld.rental",
    descKey: "bld.rental.desc",
    icon: "i-ski",
    category: "service",
    placement: ["valley", "station"],
    cost: 120000,
    upkeepPerDay: 210,
    capacity: 220,              // kompletov opreme
    spendPerGuest: 28,
    rentalShare: 0.35,          // delež gostov, ki si izposodi
    satisfaction: 4,
    radius: 300,
    attract: { beginner: 1.0, family: 0.8 },
    minLevel: 1,
    requires: null,
    footprint: 12,
    levels: [
      { cost: 0,      capacityMult: 1.0, incomeMult: 1.0 },
      { cost: 70000,  capacityMult: 1.5, incomeMult: 1.25 },
      { cost: 180000, capacityMult: 2.2, incomeMult: 1.6, unlocks: "servicePro" }
    ],
    visual: { model: "rentalShop", roof: "#2b3a52", wall: "#e9e2d4", sign: "#e8c878" }
  },
  apres: {
    id: "apres",
    nameKey: "bld.apres",
    descKey: "bld.apres.desc",
    icon: "i-hut",
    category: "food",
    placement: ["valley", "slope", "station"],
    cost: 210000,
    upkeepPerDay: 380,
    capacity: 140,
    spendPerGuest: 24,
    satisfaction: 9,
    radius: 450,
    peakHours: [15, 19],        // največji promet popoldne
    musicBonus: 0.2,            // z vklopljeno glasbo (ops.music)
    attract: { intermediate: 0.8, expert: 0.6, freerider: 0.9, family: 0.2 },
    minLevel: 2,
    requires: null,
    footprint: 16,
    levels: [
      { cost: 0,      capacityMult: 1.0, incomeMult: 1.0 },
      { cost: 140000, capacityMult: 1.7, incomeMult: 1.35 },
      { cost: 360000, capacityMult: 2.6, incomeMult: 1.8, unlocks: "dj" }
    ],
    visual: { model: "apresBar", roof: "#3a2418", wall: "#6b3e26", lights: "#ffb347", umbrellas: true, speakers: true }
  },
  terrace: {
    id: "terrace",
    nameKey: "bld.terrace",
    descKey: "bld.terrace.desc",
    icon: "i-sun",
    category: "attraction",
    placement: ["summit", "station", "slope"],
    cost: 180000,
    upkeepPerDay: 220,
    capacity: 200,
    spendPerGuest: 9,
    satisfaction: 8,
    radius: 500,
    // dve različici: igralec izbere ob postavitvi
    variants: {
      viewpoint: {
        nameKey: "bld.terrace.viewpoint",
        descKey: "bld.terrace.viewpoint.desc",
        placement: ["summit", "station"],
        pedestrianDemand: 0.25,      // gostje brez smuči (z gondolo)
        photoBonus: 0.1,             // marketing (+ obiskovalci)
        attract: { family: 0.8, beginner: 0.5, vip: 0.4 },
        visual: { model: "viewDeck", glass: true, telescopes: 3 }
      },
      snowpark: {
        nameKey: "bld.terrace.snowpark",
        descKey: "bld.terrace.snowpark.desc",
        placement: ["slope"],
        trickZone: true,             // v 3D smučanju: rampe, rails, boxi
        features: ["kicker", "rail", "box", "halfpipe"],
        attract: { freerider: 1.0, intermediate: 0.5, expert: 0.4 },
        visual: { model: "snowpark", rails: 3, kickers: 3, flags: "#c06cff" }
      }
    },
    minLevel: 3,
    requires: null,
    footprint: 22,
    levels: [
      { cost: 0,      capacityMult: 1.0, incomeMult: 1.0 },
      { cost: 120000, capacityMult: 1.5, incomeMult: 1.3 },
      { cost: 300000, capacityMult: 2.0, incomeMult: 1.6 }
    ],
    visual: { model: "terrace" }
  },
  wellness: {
    id: "wellness",
    nameKey: "bld.wellness",
    descKey: "bld.wellness.desc",
    icon: "i-star",
    category: "lodging",
    placement: ["valley", "station"],
    cost: 3800000,
    upkeepPerDay: 2600,
    capacity: 160,              // postelj
    spendPerGuest: 0,
    nightlyRate: 240,           // € na posteljo na noč
    occupancyBase: 0.55,
    satisfaction: 10,
    radius: 800,
    multiDayGuests: true,       // gostje ostanejo več dni → stalen dohodek tudi offline
    offlineBonus: 0.1,
    attract: { vip: 1.0, family: 0.5, expert: 0.3 },
    minLevel: 7,
    requires: { research: "marketing_1" },
    footprint: 40,
    levels: [
      { cost: 0,       capacityMult: 1.0, incomeMult: 1.0 },
      { cost: 1600000, capacityMult: 1.5, incomeMult: 1.35, unlocks: "spaPool" },
      { cost: 4200000, capacityMult: 2.2, incomeMult: 1.8, unlocks: "fiveStars" }
    ],
    visual: { model: "wellnessHotel", floors: 4, roof: "#3b2a20", wall: "#efe7d8", wood: "#7a4e2d", pool: true, windowsLit: true }
  },
  heliport: {
    id: "heliport",
    nameKey: "bld.heliport",
    descKey: "bld.heliport.desc",
    icon: "i-heli",
    category: "vip",
    placement: ["valley", "summit"],
    pairRequired: true,         // dolinski + gorski helipad
    cost: 2200000,
    upkeepPerDay: 1800,
    capacity: 40,               // VIP potnikov na uro
    seatsPerFlight: 5,
    flightsPerHour: 8,
    vipTicket: 390,             // privzeto, nastavljivo v Upravljanju
    satisfaction: 5,
    radius: 1000,
    attract: { vip: 1.0, freerider: 0.4 },
    minLevel: 8,
    requires: { research: "marketing_2" },
    footprint: 26,
    levels: [
      { cost: 0,       capacityMult: 1.0, incomeMult: 1.0 },
      { cost: 900000,  capacityMult: 1.6, incomeMult: 1.3, unlocks: "heliSkiing" },
      { cost: 2400000, capacityMult: 2.4, incomeMult: 1.7, unlocks: "glacierDrops" }
    ],
    visual: { model: "helipad", padColor: "#2b2f36", markColor: "#ffffff", lights: "#ff4d5e", heliColor: "#111823", heliAccent: "#e8c878" }
  }
};
const BUILDING_ORDER = ["hut", "rental", "apres", "terrace", "wellness", "heliport"];

/* ---------------------------------------------------------------------
   6. INFRASTRUKTURA
   --------------------------------------------------------------------- */
const INFRASTRUCTURE = {
  parking: {
    id: "parking",
    nameKey: "bld.parking",
    descKey: "bld.parking.desc",
    icon: "i-top",
    placement: ["valley"],
    cost: 60000,
    upkeepPerDay: 60,
    cars: 120,
    minLevel: 1,
    footprint: 46,
    visual: { model: "parkingLot", rows: 6, carsPerRow: 20, asphalt: "#2b2f36", lines: "#e9edf3" }
  },
  tickets: {
    id: "tickets",
    nameKey: "bld.tickets",
    descKey: "bld.tickets.desc",
    icon: "i-coin",
    placement: ["valley", "station"],
    cost: 40000,
    upkeepPerDay: 140,
    throughputPerHour: 900,
    minLevel: 1,
    footprint: 8,
    visual: { model: "ticketBooth", roof: "#2b3a52", wall: "#e9e2d4" }
  }
};

/* ---------------------------------------------------------------------
   7. OPREMA PROG
   --------------------------------------------------------------------- */
const EQUIPMENT = {
  groomer: { id: "groomer", nameKey: "equip.groomer", descKey: "equip.groomer.desc", cost: 380000, upkeepPerDay: 320, groomKmPerNight: 18, qualityGain: 0.45, visual: { model: "snowcat", color: "#d32f2f", tracks: true } },
  cannon:  { id: "cannon",  nameKey: "equip.cannon",  descKey: "equip.cannon.desc",  cost: 35000,  upkeepPerDay: 40,  snowCmPerNight: 6, coverageM: 120, energyPerHour: 22, maxTempC: -2, visual: { model: "fanGun", color: "#f2c230" } },
  lights:  { id: "lights",  nameKey: "equip.lights",  descKey: "equip.lights.desc",  cost: 90000,  upkeepPerDay: 70,  coverageM: 400, energyPerHour: 60, enablesNight: true, visual: { model: "floodlight", intensity: 3.2, color: "#fff4d6" } },
  kicker:  { id: "kicker",  nameKey: "equip.kicker",  descKey: "equip.kicker.desc",  cost: 22000,  upkeepPerDay: 20,  airBonus: 1.0, trickMult: 1.5, visual: { model: "kicker", height: 2.2 } }
};

/* ---------------------------------------------------------------------
   8. GORSKI SEKTORJI (relativno na višinski razpon smučišča)
   --------------------------------------------------------------------- */
const SECTORS = [
  { id: "valley",  nameKey: "sector.valley",  descKey: "sector.valleyDesc",  band: [0.00, 0.25], unlockCost: 0,       minLevel: 1, unlocked: true },
  { id: "mid",     nameKey: "sector.mid",     descKey: "sector.midDesc",     band: [0.25, 0.60], unlockCost: 400000,  minLevel: 2 },
  { id: "summit",  nameKey: "sector.summit",  descKey: "sector.summitDesc",  band: [0.60, 0.88], unlockCost: 450000, minLevel: 3 },
  { id: "glacier", nameKey: "sector.glacier", descKey: "sector.glacierDesc", band: [0.88, 1.00], unlockCost: 6000000, minLevel: 9, requiresGlacier: true }
];

/* ---------------------------------------------------------------------
   9. OSEBJE, MARKETING, VREME, GOSTJE
   --------------------------------------------------------------------- */
const STAFF = {
  operators:   { id: "operators",   nameKey: "staff.operators",   wage: 140, perLift: 1,   start: 4, effect: "liftUptime" },
  groomers:    { id: "groomers",    nameKey: "staff.groomers",    wage: 180, perGroomer: 1, start: 1, effect: "groomQuality" },
  patrol:      { id: "patrol",      nameKey: "staff.patrol",      wage: 160, perKm: 0.25,  start: 2, effect: "safety" },
  instructors: { id: "instructors", nameKey: "staff.instructors", wage: 150, perSchool: 4, start: 2, effect: "beginnerRetention" },
  service:     { id: "service",     nameKey: "staff.service",     wage: 110, perSeats: 0.04, start: 3, effect: "foodSpeed" }
};

const MARKETING = {
  local:    { id: "local",    nameKey: "mkt.local",    cost: 8000,   boost: 0.08, days: 3 },
  social:   { id: "social",   nameKey: "mkt.social",   cost: 25000,  boost: 0.15, days: 5 },
  tv:       { id: "tv",       nameKey: "mkt.tv",       cost: 120000, boost: 0.35, days: 7, minLevel: 4 },
  worldcup: { id: "worldcup", nameKey: "mkt.worldcup", cost: 900000, boost: 0.80, days: 2, minLevel: 8, requiresSlope: "black", vipBoost: 0.5 }
};

const WEATHER = {
  sunny:    { id: "sunny",    nameKey: "weather.sunny",    icon: "i-sun",  demand: 1.15, snowCm: 0,  tempShift: 1,  wind: 3,  fog: 0.0,  bloom: 1.0 },
  cloudy:   { id: "cloudy",   nameKey: "weather.cloudy",   icon: "i-sun",  demand: 1.0,  snowCm: 0,  tempShift: 0,  wind: 5,  fog: 0.15, bloom: 0.6 },
  snowfall: { id: "snowfall", nameKey: "weather.snowfall", icon: "i-snow", demand: 0.85, snowCm: 18, tempShift: -2, wind: 7,  fog: 0.45, bloom: 0.4, mist: 0.0016 },
  powder:   { id: "powder",   nameKey: "weather.powder",   icon: "i-sun",  demand: 1.3,  snowCm: 0,  tempShift: -3, wind: 2,  fog: 0.0,  bloom: 1.1, freerideBoost: 0.6 },
  storm:    { id: "storm",    nameKey: "weather.storm",    icon: "i-snow", demand: 0.45, snowCm: 30, tempShift: -5, wind: 24, fog: 0.75, bloom: 0.2, mist: 0.006 },
  foehn:    { id: "foehn",    nameKey: "weather.foehn",    icon: "i-sun",  demand: 0.95, snowCm: -6, tempShift: 7,  wind: 14, fog: 0.0,  bloom: 0.9 },
  windy:    { id: "windy",    nameKey: "weather.windy",    icon: "i-sun",  demand: 0.85, snowCm: 0,  tempShift: -4, wind: 15, fog: 0.08, bloom: 0.9 },
  fog:      { id: "fog",      nameKey: "weather.fog",      icon: "i-sun",  demand: 0.8,  snowCm: 0,  tempShift: 1,  wind: 1,  fog: 0.8,  bloom: 0.3, mist: 0.0105 },
  spring:   { id: "spring",   nameKey: "weather.spring",   icon: "i-sun",  demand: 1.1,  snowCm: -3, tempShift: 6,  wind: 3,  fog: 0.0,  bloom: 1.1 }
};

const GUEST_TYPES = {
  beginner:     { id: "beginner",     nameKey: "guest.beginner",     share: 0.22, skill: 0.15, spend: 0.9, patience: 1.1, color: "#3ecf7a" },
  family:       { id: "family",       nameKey: "guest.family",       share: 0.20, skill: 0.30, spend: 1.2, patience: 0.8, color: "#ffd166" },
  intermediate: { id: "intermediate", nameKey: "guest.intermediate", share: 0.32, skill: 0.55, spend: 1.0, patience: 1.0, color: "#3d8bff" },
  expert:       { id: "expert",       nameKey: "guest.expert",       share: 0.16, skill: 0.85, spend: 1.0, patience: 0.9, color: "#ff4d5e" },
  freerider:    { id: "freerider",    nameKey: "guest.freerider",    share: 0.08, skill: 0.9,  spend: 0.8, patience: 1.2, color: "#ff9f43" },
  vip:          { id: "vip",          nameKey: "guest.vip",          share: 0.02, skill: 0.6,  spend: 4.5, patience: 0.5, color: "#e8c878" }
};

/* ---------------------------------------------------------------------
   10. RAZISKAVE / NADGRADNJE
   5 vej × 3 stopnje. Učinki (effects) so množilniki ali seštevki,
   ki jih bere simulacija (economy.js / guests.js).
   --------------------------------------------------------------------- */
const RESEARCH_BRANCHES = [
  { id: "snowmaking", nameKey: "research.branch.snowmaking", icon: "i-snow" },
  { id: "grooming",   nameKey: "research.branch.grooming",   icon: "i-slope" },
  { id: "comfort",    nameKey: "research.branch.comfort",    icon: "i-lift" },
  { id: "ticketing",  nameKey: "research.branch.ticketing",  icon: "i-coin" },
  { id: "marketing",  nameKey: "research.branch.marketing",  icon: "i-star" }
];

const RESEARCH = {
  /* --- varčnejši snežni topovi --- */
  snowmaking_1: {
    id: "snowmaking_1", branch: "snowmaking", tier: 1,
    nameKey: "tech.snowmaking_1", descKey: "tech.snowmaking_1.desc",
    cost: 60000, durationSec: 90, minLevel: 2, requires: [],
    effects: { cannonEnergyMult: 0.85 }
  },
  snowmaking_2: {
    id: "snowmaking_2", branch: "snowmaking", tier: 2,
    nameKey: "tech.snowmaking_2", descKey: "tech.snowmaking_2.desc",
    cost: 180000, durationSec: 180, minLevel: 4, requires: ["snowmaking_1"],
    effects: { cannonEnergyMult: 0.70, cannonMaxTempC: 1, cannonOutputMult: 1.15 }
  },
  snowmaking_3: {
    id: "snowmaking_3", branch: "snowmaking", tier: 3,
    nameKey: "tech.snowmaking_3", descKey: "tech.snowmaking_3.desc",
    cost: 520000, durationSec: 320, minLevel: 7, requires: ["snowmaking_2"],
    effects: { cannonEnergyMult: 0.55, cannonOutputMult: 1.35, snowMeltMult: 0.75 }
  },

  /* --- hitrejši ratraki --- */
  grooming_1: {
    id: "grooming_1", branch: "grooming", tier: 1,
    nameKey: "tech.grooming_1", descKey: "tech.grooming_1.desc",
    cost: 50000, durationSec: 80, minLevel: 2, requires: [],
    effects: { groomerSpeedMult: 1.2 }
  },
  grooming_2: {
    id: "grooming_2", branch: "grooming", tier: 2,
    nameKey: "tech.grooming_2", descKey: "tech.grooming_2.desc",
    cost: 160000, durationSec: 170, minLevel: 4, requires: ["grooming_1"],
    effects: { groomerSpeedMult: 1.45, steepGrooming: true, slopeQualityDecayMult: 0.85 }
  },
  grooming_3: {
    id: "grooming_3", branch: "grooming", tier: 3,
    nameKey: "tech.grooming_3", descKey: "tech.grooming_3.desc",
    cost: 450000, durationSec: 300, minLevel: 6, requires: ["grooming_2"],
    effects: { groomerSpeedMult: 1.8, slopeQualityDecayMult: 0.65, groomerUpkeepMult: 0.8 }
  },

  /* --- ogrevani sedeži / udobje --- */
  comfort_1: {
    id: "comfort_1", branch: "comfort", tier: 1,
    nameKey: "tech.comfort_1", descKey: "tech.comfort_1.desc",
    cost: 140000, durationSec: 150, minLevel: 4, requires: [],
    effects: { unlockLift: "chair6h", chairComfortBonus: 0.1 }
  },
  comfort_2: {
    id: "comfort_2", branch: "comfort", tier: 2,
    nameKey: "tech.comfort_2", descKey: "tech.comfort_2.desc",
    cost: 300000, durationSec: 220, minLevel: 6, requires: ["comfort_1"],
    effects: { chairComfortBonus: 0.2, coldWeatherDemandMult: 1.15 }
  },
  comfort_3: {
    id: "comfort_3", branch: "comfort", tier: 3,
    nameKey: "tech.comfort_3", descKey: "tech.comfort_3.desc",
    cost: 640000, durationSec: 340, minLevel: 8, requires: ["comfort_2"],
    effects: { liftWindLimitAdd: 4, liftSpeedMult: 1.1 }
  },

  /* --- avtomatske blagajne --- */
  ticketing_1: {
    id: "ticketing_1", branch: "ticketing", tier: 1,
    nameKey: "tech.ticketing_1", descKey: "tech.ticketing_1.desc",
    cost: 40000, durationSec: 70, minLevel: 1, requires: [],
    effects: { ticketThroughputMult: 1.4, queueToleranceMult: 1.1 }
  },
  ticketing_2: {
    id: "ticketing_2", branch: "ticketing", tier: 2,
    nameKey: "tech.ticketing_2", descKey: "tech.ticketing_2.desc",
    cost: 130000, durationSec: 150, minLevel: 3, requires: ["ticketing_1"],
    effects: { ticketThroughputMult: 1.9, ticketStaffMult: 0.6, dynamicPricing: true }
  },
  ticketing_3: {
    id: "ticketing_3", branch: "ticketing", tier: 3,
    nameKey: "tech.ticketing_3", descKey: "tech.ticketing_3.desc",
    cost: 380000, durationSec: 260, minLevel: 6, requires: ["ticketing_2"],
    effects: { queueToleranceMult: 1.35, offlineEfficiency: 0.15, spendMult: 1.08 }
  },

  /* --- VIP marketing --- */
  marketing_1: {
    id: "marketing_1", branch: "marketing", tier: 1,
    nameKey: "tech.marketing_1", descKey: "tech.marketing_1.desc",
    cost: 200000, durationSec: 180, minLevel: 5, requires: [],
    effects: { unlockBuilding: "wellness", vipShareMult: 1.5 }
  },
  marketing_2: {
    id: "marketing_2", branch: "marketing", tier: 2,
    nameKey: "tech.marketing_2", descKey: "tech.marketing_2.desc",
    cost: 520000, durationSec: 280, minLevel: 7, requires: ["marketing_1"],
    effects: { unlockBuilding: "heliport", vipPriceToleranceMult: 1.3 }
  },
  marketing_3: {
    id: "marketing_3", branch: "marketing", tier: 3,
    nameKey: "tech.marketing_3", descKey: "tech.marketing_3.desc",
    cost: 1200000, durationSec: 420, minLevel: 9, requires: ["marketing_2"],
    effects: { vipShareMult: 2.4, globalDemandMult: 1.12, unlockCampaign: "worldcup" }
  }
};

/* ---------------------------------------------------------------------
   11. 3D SMUČANJE — triki in fizika
   --------------------------------------------------------------------- */
const TRICKS = {
  grab:      { id: "grab",      nameKey: "trick.grab",      points: 150,  minAir: 0.4, input: "hold" },
  spin360:   { id: "spin360",   nameKey: "trick.spin360",   points: 400,  minAir: 0.7, input: "spin", rotY: Math.PI * 2 },
  spin540:   { id: "spin540",   nameKey: "trick.spin540",   points: 650,  minAir: 0.9, input: "spin", rotY: Math.PI * 3 },
  spin720:   { id: "spin720",   nameKey: "trick.spin720",   points: 1000, minAir: 1.1, input: "spin", rotY: Math.PI * 4 },
  backflip:  { id: "backflip",  nameKey: "trick.backflip",  points: 1200, minAir: 1.2, input: "flipBack", rotX: -Math.PI * 2 },
  frontflip: { id: "frontflip", nameKey: "trick.frontflip", points: 1200, minAir: 1.2, input: "flipFront", rotX: Math.PI * 2 },
  rail:      { id: "rail",      nameKey: "trick.rail",      points: 80,   perSecond: true },
  carve:     { id: "carve",     nameKey: "trick.carve",     points: 20,   perSecond: true },
  nearMiss:  { id: "nearMiss",  nameKey: "trick.nearMiss",  points: 120 },
  gate:      { id: "gate",      nameKey: "trick.gate",      points: 100 },
  perfectLanding: { id: "perfectLanding", nameKey: "trick.perfectLanding", points: 250 }
};

const SKI = {
  gravity: 9.81,
  mass: 80,
  friction: { groomed: 0.032, powder: 0.09, ice: 0.025, offpiste: 0.12 },
  airDrag: 0.33,         // ½ρCdA (pokončno, na 1900 m)
  tuckDragMult: 0.48,     // položaj "jajce"
  brakeFriction: 0.6,
  turnRate: 1.9,          // rad/s
  carveGrip: 0.85,
  jumpImpulse: 4.6,       // m/s
  maxSpeedKmh: 145,
  crashImpactMs: 13,      // pristajanje strmejše od tega → padec
  cameraDistance: 6.5,
  cameraHeight: 2.6,
  comboWindowSec: 2.5,
  comboMax: 10,
  slalomMissPenaltySec: 2,
  medalTimesFactor: { gold: 1.0, silver: 1.15, bronze: 1.4 } // × referenčni čas proge
};

/* ---------------------------------------------------------------------
   12. RESNIČNA SMUČIŠČA (10) + POGLAVJA ZGODBE
   center = središče območja za DEM/OSM; radiusKm = polmer nalaganja
   procedural = parametri rezervnega terena (brez interneta)
   --------------------------------------------------------------------- */
const RESORTS = [
  {
    id: "kranjska-gora",
    name: "Kranjska Gora",
    country: "SI",
    region: { sl: "Gorenjska, Julijske Alpe", en: "Upper Carniola, Julian Alps", de: "Oberkrain, Julische Alpen" },
    center: { lat: 46.4800, lon: 13.7580 },
    radiusKm: 3.2,
    demZoom: 13,
    imageryZoom: 15,
    elevation: { base: 806, top: 1568 },
    verticalDrop: 762,
    peaks: [
      { name: "Vitranc", ele: 1637, lat: 46.47326, lon: 13.74980 },
      { name: "Ciprnik", ele: 1746, lat: 46.46878, lon: 13.74004 },
      { name: "Prisojnik", ele: 2547, lat: 46.4245, lon: 13.7535 },
      { name: "Razor", ele: 2601, lat: 46.4153, lon: 13.7900 },
      { name: "Špik", ele: 2472, lat: 46.4310, lon: 13.8360 }
    ],
    pistes: [
      { name: "Podkoren FIS", diff: "black", lengthM: 1170, signature: true },
      { name: "Vitranc 1", diff: "red", lengthM: 1470 },
      { name: "Vitranc 2", diff: "red", lengthM: 1240 },
      { name: "Velika dolina", diff: "red", lengthM: 1210 },
      { name: "Podkoren pod sedežnico", diff: "red", lengthM: 1200 },
      { name: "Podles", diff: "red", lengthM: 1020 },
      { name: "Gozdna cesta Kekec", diff: "blue", lengthM: 1010 },
      { name: "Dolenčev rut", diff: "blue", lengthM: 990 },
      { name: "Bedanec", diff: "blue", lengthM: 780 },
      { name: "Snow park Kranjska Gora", diff: "blue", lengthM: 730 },
      { name: "Kekec", diff: "blue", lengthM: 730 },
      { name: "Ruteč", diff: "black", lengthM: 730 },
      { name: "Rožle", diff: "blue", lengthM: 500 },
      { name: "Kolovrat", diff: "blue", lengthM: 490 },
      { name: "Brsnina", diff: "red", lengthM: 450 },
      { name: "Mojca 2", diff: "blue", lengthM: 430 },
      { name: "Mojca 1", diff: "blue", lengthM: 260 },
      { name: "Povezava Podkoren – Kolovrat", diff: "red", lengthM: 600 },
      { name: "Povezava Vitranc 1 – Podkoren", diff: "red", lengthM: 380 },
      { name: "Povezava Vitranc 2 – Podkoren", diff: "red", lengthM: 370 },
      { name: "Povezava Dolenčev rut – Vitranc 1", diff: "red", lengthM: 300 },
      { name: "Povezava Velika dolina – Bedanec", diff: "red", lengthM: 230 }
    ],
    climate: { snowReliability: 0.55, avgSnowCm: 70, sunshine: 0.6, avgTempC: -2 },
    features: { carFree: false, glacier: false, nightSkiing: true, worldCup: true },
    baseDemandPerDay: 1800,
    procedural: { seed: 1101, ridges: 3, roughness: 0.42, steepness: 0.55, mainAspect: "N", valleyWidth: 0.35, forestLine: 1500 },
    unlock: { level: 6, cost: 3000000 },
    chapter: {
      no: 2,
      title: { sl: "Pod Vitrancem", en: "Beneath Vitranc", de: "Unter dem Vitranc" },
      intro: {
        sl: "Podedoval si majhno smučišče ob vznožju Vitranca. Vlečnice škripajo, parkirišče je prazno, a slalomska legenda Podkorna še živi. Postavi temelje in pripelji prve goste.",
        en: "You've inherited a small ski area at the foot of Vitranc. The lifts creak and the car park is empty, but the slalom legend of Podkoren lives on. Lay the foundations and bring in your first guests.",
        de: "Du hast ein kleines Skigebiet am Fuße des Vitranc geerbt. Die Lifte knarren, der Parkplatz ist leer, doch die Slalomlegende von Podkoren lebt weiter. Lege den Grundstein und hole die ersten Gäste."
      },
      goals: [
        { type: "lifts", target: 2 },
        { type: "slopes", target: 3 },
        { type: "guestsDay", target: 400 },
        { type: "building", id: "rental", target: 1 }
      ],
      reward: { money: 150000, xp: 500 },
      outro: {
        sl: "Prvi gostje se vračajo. Pod Vitrancem spet diši po zmagah.",
        en: "The first guests are coming back. Vitranc smells of victory again.",
        de: "Die ersten Gäste kommen wieder. Am Vitranc riecht es wieder nach Sieg."
      }
    }
  },
  {
    id: "krvavec",
    name: "Krvavec",
    country: "SI",
    region: { sl: "Kamniško-Savinjske Alpe", en: "Kamnik–Savinja Alps", de: "Steiner Alpen" },
    center: { lat: 46.2920, lon: 14.5328 },
    radiusKm: 3.2,
    demZoom: 13,
    imageryZoom: 15,
    elevation: { base: 1450, top: 1971 },
    verticalDrop: 521,
    peaks: [
      { name: "Veliki Zvoh", ele: 1972, lat: 46.30800, lon: 14.54055 },
      { name: "Krvavec", ele: 1853, lat: 46.29905, lon: 14.53645 },
      { name: "Mali Zvoh", ele: 1814, lat: 46.30570, lon: 14.53420 },
      { name: "Grintovec", ele: 2558, lat: 46.3575, lon: 14.5355 },
      { name: "Skuta", ele: 2532, lat: 46.3628, lon: 14.5583 },
      { name: "Kalški greben", ele: 2224, lat: 46.3397, lon: 14.5243 },
      { name: "Košutna", ele: 1974, lat: 46.3175, lon: 14.5480 }
    ],
    pistes: [
      { name: "Zvoh", diff: "red", lengthM: 1900, signature: true },
      { name: "Njivice", diff: "red", lengthM: 1400 },
      { name: "Luža", diff: "red", lengthM: 1200 },
      { name: "Podkev", diff: "black", lengthM: 800 },
      { name: "Tihi dol", diff: "blue", lengthM: 1600 },
      { name: "Plazišče", diff: "blue", lengthM: 1100 },
      { name: "Kriška planina", diff: "blue", lengthM: 1500 },
      { name: "Gospinca", diff: "green", lengthM: 600 }
    ],
    climate: { snowReliability: 0.7, avgSnowCm: 110, sunshine: 0.7, avgTempC: -4 },
    features: { carFree: false, glacier: false, nightSkiing: true, gondolaAccess: true },
    baseDemandPerDay: 2600,
    procedural: { seed: 2207, ridges: 2, roughness: 0.38, steepness: 0.45, mainAspect: "S", valleyWidth: 0.25, forestLine: 1600, plateau: 0.4 },
    unlock: { level: 1, cost: 0 },
    chapter: {
      no: 1,
      title: { sl: "Balkon nad Ljubljano", en: "Ljubljana's Balcony", de: "Der Balkon über Ljubljana" },
      intro: {
        sl: "Prevzel si Krvavec, kakršen je bil nekoč: stara kabinska žičnica, enosedežnica Gospinca in ena vlečnica. Zgradi žičnice na Zvoh in Njivice, medtem ko delavci gradijo, pa odsmučaj svoje proge.",
        en: "You've taken over Krvavec as it once was: an old gondola, the Gospinca single chair and one drag lift. Build the lifts to Zvoh and Njivice, and ski your own runs while the crews are at work.",
        de: "Du hast den Krvavec von früher übernommen: eine alte Gondel, den Einersessellift Gospinca und einen Schlepplift. Baue die Lifte zum Zvoh und nach Njivice und fahre Ski, während gebaut wird."
      },
      goals: [
        { type: "lifts", target: 5 },
        { type: "slopes", target: 6 },
        { type: "building", id: "hut", target: 1 },
        { type: "guestsDay", target: 1500 }
      ],
      reward: { money: 300000, xp: 900 },
      outro: {
        sl: "Krvavec spet živi. Zdaj zamenjaj stare naprave z najsodobnejšimi.",
        en: "Krvavec is alive again. Now replace the old lifts with the most modern ones.",
        de: "Der Krvavec lebt wieder. Ersetze nun die alten Lifte durch die modernsten."
      }
    }
  },
  {
    id: "vogel",
    name: "Vogel",
    country: "SI",
    region: { sl: "Bohinj, Triglavski narodni park", en: "Bohinj, Triglav National Park", de: "Bohinj, Triglav-Nationalpark" },
    center: { lat: 46.2620, lon: 13.8390 },
    radiusKm: 2.8,
    demZoom: 13,
    imageryZoom: 15,
    elevation: { base: 1535, top: 1800 },
    verticalDrop: 265,
    accessBase: 569,                // dolinska postaja nihalke v Ukancu
    peaks: [
      { name: "Vogel", ele: 1922, lat: 46.2558, lon: 13.8333 },
      { name: "Šija", ele: 1880, lat: 46.2569, lon: 13.8461 },
      { name: "Rodica", ele: 1966, lat: 46.2470, lon: 13.8700 },
      { name: "Triglav", ele: 2864, lat: 46.3786, lon: 13.8369 }
    ],
    pistes: [
      { name: "Zadnji Vogel", diff: "red", lengthM: 1500, signature: true },
      { name: "Orlove glave", diff: "red", lengthM: 1200 },
      { name: "Šija", diff: "black", lengthM: 900 },
      { name: "Žagarjev graben", diff: "black", lengthM: 2400 },
      { name: "Ski raj", diff: "blue", lengthM: 1000 },
      { name: "Vogel", diff: "blue", lengthM: 1300 },
      { name: "Bohinjska tura", diff: "freeride", lengthM: 3500 }
    ],
    climate: { snowReliability: 0.8, avgSnowCm: 180, sunshine: 0.55, avgTempC: -4 },
    features: { carFree: true, glacier: false, nightSkiing: false, cableCarOnly: true, nationalPark: true },
    baseDemandPerDay: 1500,
    procedural: { seed: 3313, ridges: 4, roughness: 0.55, steepness: 0.6, mainAspect: "N", valleyWidth: 0.15, forestLine: 1650, lake: { x: 0.5, y: 0.9, r: 0.12 } },
    unlock: { level: 4, cost: 1400000 },
    chapter: {
      no: 3,
      title: { sl: "Nad Bohinjskim jezerom", en: "Above Lake Bohinj", de: "Über dem Bohinjer See" },
      intro: {
        sl: "Na Vogel ne vodi nobena cesta — vsi gostje pridejo z nihalko iz Ukanca. Parkirišča gradiš v dolini, na gori pa varuješ narodni park. Najlepši razgled na Triglav si zasluži razgledno teraso.",
        en: "No road leads to Vogel — every guest arrives by cable car from Ukanc. Car parks go in the valley, while on the mountain you protect a national park. The finest view of Triglav deserves a panoramic terrace.",
        de: "Keine Straße führt auf den Vogel — alle Gäste kommen mit der Seilbahn aus Ukanc. Parkplätze baust du im Tal, am Berg schützt du einen Nationalpark. Der schönste Blick auf den Triglav verdient eine Aussichtsterrasse."
      },
      goals: [
        { type: "building", id: "terrace", variant: "viewpoint", target: 1 },
        { type: "satisfaction", target: 80 },
        { type: "skiRun", piste: "Zadnji Vogel", medal: "silver", target: 1 },
        { type: "rating", target: 3 }
      ],
      reward: { money: 500000, xp: 1400 },
      outro: {
        sl: "Slovenija je osvojena. Čas je za mejo — Nassfeld čaka na Koroškem.",
        en: "Slovenia is conquered. Time to cross the border — Nassfeld awaits in Carinthia.",
        de: "Slowenien ist erobert. Zeit für die Grenze — das Nassfeld wartet in Kärnten."
      }
    }
  },
  {
    id: "nassfeld",
    name: "Nassfeld",
    country: "AT",
    region: { sl: "Koroška, Karnijske Alpe", en: "Carinthia, Carnic Alps", de: "Kärnten, Karnische Alpen" },
    center: { lat: 46.5620, lon: 13.2780 },
    radiusKm: 4.5,
    demZoom: 13,
    imageryZoom: 14,
    elevation: { base: 610, top: 2020 },
    verticalDrop: 1410,
    peaks: [
      { name: "Gartnerkofel", ele: 2195, lat: 46.5594, lon: 13.3147 },
      { name: "Trogkofel", ele: 2280, lat: 46.5517, lon: 13.2558 },
      { name: "Rosskofel", ele: 2240, lat: 46.5583, lon: 13.2283 },
      { name: "Madritsche", ele: 1920, lat: 46.5700, lon: 13.2650 }
    ],
    pistes: [
      { name: "Carnia", diff: "black", lengthM: 1500, signature: true },
      { name: "Trogkofel", diff: "red", lengthM: 2600 },
      { name: "Gartnerkofel", diff: "red", lengthM: 2200 },
      { name: "Tressdorfer Höhe", diff: "red", lengthM: 1800 },
      { name: "Familienabfahrt Tröpolach", diff: "red", lengthM: 7600 },
      { name: "Madritsche", diff: "blue", lengthM: 1700 },
      { name: "Zweikofel", diff: "blue", lengthM: 1400 },
      { name: "Kinderland Nassfeld", diff: "green", lengthM: 350 }
    ],
    climate: { snowReliability: 0.8, avgSnowCm: 160, sunshine: 0.65, avgTempC: -3 },
    features: { carFree: false, glacier: false, nightSkiing: true, crossBorder: true },
    baseDemandPerDay: 4200,
    procedural: { seed: 4421, ridges: 3, roughness: 0.48, steepness: 0.5, mainAspect: "N", valleyWidth: 0.3, forestLine: 1750, longValleyRun: true },
    unlock: { level: 5, cost: 2500000 },
    chapter: {
      no: 4,
      title: { sl: "Dolga pot v dolino", en: "The Long Way Down", de: "Die lange Abfahrt ins Tal" },
      intro: {
        sl: "Nassfeld leži na meji z Italijo in ponuja eno najdaljših dolinskih prog v Avstriji. Iz Tröpolacha zgradi gondolo do planote in poveži sektorje. Srednja postaja mora postati živahno središče.",
        en: "Nassfeld straddles the Italian border and offers one of the longest valley runs in Austria. Build a gondola from Tröpolach up to the plateau and connect the sectors. The mid-station must become a lively hub.",
        de: "Das Nassfeld liegt an der Grenze zu Italien und bietet eine der längsten Talabfahrten Österreichs. Baue eine Gondel von Tröpolach aufs Plateau und verbinde die Sektoren. Die Mittelstation soll ein lebendiges Zentrum werden."
      },
      goals: [
        { type: "sector", id: "mid", target: 1 },
        { type: "slopeLengthKm", target: 12 },
        { type: "building", id: "apres", target: 2 },
        { type: "guestsDay", target: 3000 }
      ],
      reward: { money: 900000, xp: 2000 },
      outro: {
        sl: "Karnija je tvoja. Na Štajerskem se pripravlja nočni slalom — Schladming.",
        en: "Carnia is yours. In Styria a night slalom is in the making — Schladming.",
        de: "Die Carnia gehört dir. In der Steiermark bahnt sich ein Nachtslalom an — Schladming."
      }
    }
  },
  {
    id: "schladming",
    name: "Schladming",
    country: "AT",
    region: { sl: "Štajerska, Dachstein", en: "Styria, Dachstein", de: "Steiermark, Dachstein" },
    center: { lat: 47.3780, lon: 13.6950 },
    radiusKm: 5.0,
    demZoom: 13,
    imageryZoom: 14,
    elevation: { base: 745, top: 2015 },
    verticalDrop: 1270,
    peaks: [
      { name: "Planai", ele: 1906, lat: 47.3700, lon: 13.6900 },
      { name: "Hochwurzen", ele: 1850, lat: 47.3655, lon: 13.6390 },
      { name: "Hauser Kaibling", ele: 2015, lat: 47.3830, lon: 13.7740 },
      { name: "Dachstein", ele: 2995, lat: 47.4753, lon: 13.6061 }
    ],
    pistes: [
      { name: "Planai WM-Abfahrt", diff: "black", lengthM: 3200, signature: true },
      { name: "Nightrace-Piste", diff: "red", lengthM: 700 },
      { name: "Planai Talabfahrt", diff: "red", lengthM: 5400 },
      { name: "Hochwurzen Talabfahrt", diff: "red", lengthM: 7700 },
      { name: "Hauser Kaibling Talabfahrt", diff: "red", lengthM: 6000 },
      { name: "Krummholz", diff: "blue", lengthM: 2100 },
      { name: "Reiteralm Bergabfahrt", diff: "blue", lengthM: 2600 },
      { name: "Planai Kinderland", diff: "green", lengthM: 300 }
    ],
    climate: { snowReliability: 0.8, avgSnowCm: 130, sunshine: 0.6, avgTempC: -3 },
    features: { carFree: false, glacier: false, nightSkiing: true, worldCup: true, nightRace: true },
    baseDemandPerDay: 6500,
    procedural: { seed: 5531, ridges: 4, roughness: 0.4, steepness: 0.55, mainAspect: "N", valleyWidth: 0.4, forestLine: 1700, multiPeak: 3 },
    unlock: { level: 6, cost: 4200000 },
    chapter: {
      no: 5,
      title: { sl: "Nočni slalom", en: "The Night Race", de: "Das Nightrace" },
      intro: {
        sl: "Pod reflektorji Planaia se zbere 50.000 navijačev. Osvetli črno progo, utrdi jo z ratraki in odpri nočno smuko. Po tekmi naj après-ski bari ostanejo polni do polnoči.",
        en: "Fifty thousand fans gather under the floodlights of the Planai. Light up the black run, harden it with groomers and open night skiing. After the race, the après-ski bars should stay packed until midnight.",
        de: "Unter dem Flutlicht der Planai versammeln sich 50.000 Fans. Beleuchte die schwarze Piste, präpariere sie mit Pistenraupen und öffne das Nachtskifahren. Nach dem Rennen sollen die Après-Ski-Bars bis Mitternacht voll bleiben."
      },
      goals: [
        { type: "equipment", id: "lights", target: 3 },
        { type: "equipment", id: "groomer", target: 2 },
        { type: "nightSkiing", target: 1 },
        { type: "skiRun", piste: "Nightrace-Piste", medal: "gold", target: 1 }
      ],
      reward: { money: 1500000, xp: 2800 },
      outro: {
        sl: "Svet je videl tvoje smučišče v živo. Čez Brenner čaka Kronplatz.",
        en: "The world watched your resort live. Across the Brenner, Kronplatz awaits.",
        de: "Die Welt hat dein Skigebiet live gesehen. Hinter dem Brenner wartet der Kronplatz."
      }
    }
  },
  {
    id: "kronplatz",
    name: "Kronplatz / Plan de Corones",
    country: "IT",
    region: { sl: "Južna Tirolska, Dolomiti", en: "South Tyrol, Dolomites", de: "Südtirol, Dolomiten" },
    center: { lat: 46.7380, lon: 11.9570 },
    radiusKm: 4.5,
    demZoom: 13,
    imageryZoom: 14,
    elevation: { base: 935, top: 2275 },
    verticalDrop: 1340,
    peaks: [
      { name: "Kronplatz", ele: 2275, lat: 46.7383, lon: 11.9571 },
      { name: "Peitlerkofel", ele: 2875, lat: 46.6650, lon: 11.8040 },
      { name: "Piz da Peres", ele: 2507, lat: 46.6930, lon: 12.0020 },
      { name: "Heiligkreuzkofel", ele: 2907, lat: 46.6200, lon: 11.9300 }
    ],
    pistes: [
      { name: "Sylvester", diff: "black", lengthM: 4700, signature: true },
      { name: "Erta", diff: "black", lengthM: 2300 },
      { name: "Herrnegg", diff: "black", lengthM: 4500 },
      { name: "Pre da Peres", diff: "black", lengthM: 2400 },
      { name: "Piculin", diff: "black", lengthM: 2300 },
      { name: "Lorenzi", diff: "red", lengthM: 3000 },
      { name: "Belvedere", diff: "blue", lengthM: 2600 },
      { name: "Ried", diff: "blue", lengthM: 3400 }
    ],
    climate: { snowReliability: 0.75, avgSnowCm: 90, sunshine: 0.8, avgTempC: -4 },
    features: { carFree: false, glacier: false, nightSkiing: false, snowmakingGiant: true, summitHub: true },
    baseDemandPerDay: 8000,
    procedural: { seed: 6643, ridges: 1, roughness: 0.3, steepness: 0.5, mainAspect: "radial", valleyWidth: 0.5, forestLine: 1900, domeSummit: true },
    unlock: { level: 7, cost: 6500000 },
    chapter: {
      no: 6,
      title: { sl: "Krona Dolomitov", en: "The Crown of the Dolomites", de: "Die Krone der Dolomiten" },
      intro: {
        sl: "Kronplatz je zaobljen vrh, na katerega se žičnice stekajo z vseh strani. Snega je malo, sonca veliko — brez varčnega zasneževanja ne gre. Vrh spremeni v zvezdišče z razgledno teraso.",
        en: "Kronplatz is a rounded summit with lifts converging from every side. Snow is scarce and sunshine plentiful — efficient snowmaking is a must. Turn the summit into a hub with a panoramic terrace.",
        de: "Der Kronplatz ist ein runder Gipfel, auf den die Lifte von allen Seiten zulaufen. Wenig Schnee, viel Sonne — ohne sparsame Beschneiung geht es nicht. Mach den Gipfel mit einer Aussichtsterrasse zum Knotenpunkt."
      },
      goals: [
        { type: "research", id: "snowmaking_2", target: 1 },
        { type: "equipment", id: "cannon", target: 12 },
        { type: "liftsToSummit", target: 3 },
        { type: "slopeQuality", target: 85 }
      ],
      reward: { money: 2200000, xp: 3600 },
      outro: {
        sl: "Dolomiti so te sprejeli. Sellaronda in Saslong v Val Gardeni sta naslednja.",
        en: "The Dolomites have embraced you. The Sellaronda and Saslong in Val Gardena are next.",
        de: "Die Dolomiten haben dich aufgenommen. Als Nächstes: Sellaronda und Saslong im Grödnertal."
      }
    }
  },
  {
    id: "val-gardena",
    name: "Val Gardena / Gröden",
    country: "IT",
    region: { sl: "Južna Tirolska, Dolomiti Superski", en: "South Tyrol, Dolomiti Superski", de: "Südtirol, Dolomiti Superski" },
    center: { lat: 46.5600, lon: 11.7250 },
    radiusKm: 6.0,
    demZoom: 12,
    imageryZoom: 14,
    elevation: { base: 1236, top: 2518 },
    verticalDrop: 1282,
    peaks: [
      { name: "Seceda", ele: 2519, lat: 46.6000, lon: 11.7250 },
      { name: "Ciampinoi", ele: 2254, lat: 46.5355, lon: 11.7360 },
      { name: "Sassolungo / Langkofel", ele: 3181, lat: 46.5180, lon: 11.7322 },
      { name: "Piz Boè (Sella)", ele: 3152, lat: 46.5100, lon: 11.8280 }
    ],
    pistes: [
      { name: "Saslong", diff: "black", lengthM: 3450, signature: true },
      { name: "La Longia", diff: "red", lengthM: 10500 },
      { name: "Ciampinoi", diff: "red", lengthM: 2900 },
      { name: "Dantercepies", diff: "red", lengthM: 3000 },
      { name: "Seceda – Ortisei", diff: "red", lengthM: 6500 },
      { name: "Sellaronda", diff: "blue", lengthM: 26000 },
      { name: "Piz Sella", diff: "blue", lengthM: 2200 },
      { name: "Monte Pana", diff: "green", lengthM: 700 }
    ],
    climate: { snowReliability: 0.8, avgSnowCm: 110, sunshine: 0.8, avgTempC: -5 },
    features: { carFree: false, glacier: false, nightSkiing: false, worldCup: true, circuit: true },
    baseDemandPerDay: 11000,
    procedural: { seed: 7759, ridges: 5, roughness: 0.62, steepness: 0.7, mainAspect: "E", valleyWidth: 0.3, forestLine: 2000, towers: true },
    unlock: { level: 8, cost: 9000000 },
    chapter: {
      no: 7,
      title: { sl: "Saslong", en: "Saslong", de: "Saslong" },
      intro: {
        sl: "Saslong je ena najslavnejših smukaških prog sveta, Sellaronda pa krožna pot okoli masiva Sella. Poveži doline z ogrevanimi šestsedežnicami in pripravi teren za svetovni pokal.",
        en: "The Saslong is one of the world's most famous downhill courses, and the Sellaronda circles the Sella massif. Link the valleys with heated six-seaters and prepare the ground for the World Cup.",
        de: "Die Saslong ist eine der berühmtesten Abfahrtsstrecken der Welt, die Sellaronda umrundet das Sellamassiv. Verbinde die Täler mit beheizten Sechsersesseln und bereite den Weltcup vor."
      },
      goals: [
        { type: "lift", id: "chair6h", target: 2 },
        { type: "capacityPerHour", target: 15000 },
        { type: "campaign", id: "worldcup", target: 1 },
        { type: "skiRun", piste: "Saslong", medal: "silver", target: 1 }
      ],
      reward: { money: 3500000, xp: 4800 },
      outro: {
        sl: "Svetovni pokal je bil uspeh. Arlberg — zibelka alpskega smučanja — te pričakuje.",
        en: "The World Cup was a triumph. The Arlberg — cradle of alpine skiing — awaits.",
        de: "Der Weltcup war ein Triumph. Der Arlberg — die Wiege des alpinen Skilaufs — erwartet dich."
      }
    }
  },
  {
    id: "st-anton",
    name: "St. Anton am Arlberg",
    country: "AT",
    region: { sl: "Tirolska, Arlberg", en: "Tyrol, Arlberg", de: "Tirol, Arlberg" },
    center: { lat: 47.1380, lon: 10.2350 },
    radiusKm: 5.0,
    demZoom: 13,
    imageryZoom: 14,
    elevation: { base: 1304, top: 2811 },
    verticalDrop: 1507,
    peaks: [
      { name: "Valluga", ele: 2811, lat: 47.1572, lon: 10.2130 },
      { name: "Galzig", ele: 2185, lat: 47.1440, lon: 10.2390 },
      { name: "Rendl", ele: 2030, lat: 47.1170, lon: 10.2350 },
      { name: "Kapall", ele: 2330, lat: 47.1520, lon: 10.2560 }
    ],
    pistes: [
      { name: "Kandahar", diff: "black", lengthM: 3500, signature: true },
      { name: "Osthang", diff: "black", lengthM: 1800 },
      { name: "Kapall", diff: "red", lengthM: 4200 },
      { name: "Run of Fame", diff: "red", lengthM: 85000 },
      { name: "Galzig", diff: "blue", lengthM: 2500 },
      { name: "Schindlerkar", diff: "freeride", lengthM: 2800 },
      { name: "Mattun", diff: "freeride", lengthM: 2400 },
      { name: "Valluga Nord", diff: "freeride", lengthM: 3000 }
    ],
    climate: { snowReliability: 0.9, avgSnowCm: 220, sunshine: 0.6, avgTempC: -6 },
    features: { carFree: false, glacier: false, nightSkiing: false, freerideMecca: true, apresLegend: true },
    baseDemandPerDay: 12000,
    procedural: { seed: 8867, ridges: 4, roughness: 0.6, steepness: 0.75, mainAspect: "S", valleyWidth: 0.2, forestLine: 1800, couloirs: 6 },
    unlock: { level: 9, cost: 13000000 },
    chapter: {
      no: 8,
      title: { sl: "Zibelka smučanja", en: "Cradle of Skiing", de: "Wiege des Skilaufs" },
      intro: {
        sl: "Tu so se rodile smučarske šole in legendarni après-ski. Freeriderji iščejo globok pršič pod Vallugo, ob štirih pa vsi plešejo v barih. Zgradi helipad za VIP goste.",
        en: "Ski schools and legendary après-ski were born here. Freeriders hunt deep powder beneath the Valluga, and at four o'clock everyone dances in the bars. Build a heliport for your VIP guests.",
        de: "Hier wurden Skischulen und das legendäre Après-Ski geboren. Freerider suchen tiefen Pulverschnee unter der Valluga, und um vier tanzen alle in den Bars. Baue einen Heliport für deine VIP-Gäste."
      },
      goals: [
        { type: "building", id: "heliport", target: 1 },
        { type: "building", id: "apres", target: 4 },
        { type: "slopeType", id: "freeride", target: 3 },
        { type: "trickScore", target: 25000 }
      ],
      reward: { money: 5000000, xp: 6500 },
      outro: {
        sl: "Arlberg je pokorjen. Pred teboj je najvišja gora Alp — Mont Blanc.",
        en: "The Arlberg is conquered. Ahead lies the highest mountain in the Alps — Mont Blanc.",
        de: "Der Arlberg ist bezwungen. Vor dir liegt der höchste Berg der Alpen — der Mont Blanc."
      }
    }
  },
  {
    id: "chamonix",
    name: "Chamonix-Mont-Blanc",
    country: "FR",
    region: { sl: "Haute-Savoie, masiv Mont Blanc", en: "Haute-Savoie, Mont Blanc massif", de: "Haute-Savoie, Mont-Blanc-Massiv" },
    center: { lat: 45.9200, lon: 6.8750 },
    radiusKm: 7.0,
    demZoom: 12,
    imageryZoom: 13,
    elevation: { base: 1035, top: 3842 },
    verticalDrop: 2807,
    peaks: [
      { name: "Mont Blanc", ele: 4808, lat: 45.8326, lon: 6.8652 },
      { name: "Aiguille du Midi", ele: 3842, lat: 45.8786, lon: 6.8873 },
      { name: "Aiguille Verte", ele: 4122, lat: 45.9346, lon: 6.9700 },
      { name: "Le Brévent", ele: 2525, lat: 45.9338, lon: 6.8392 },
      { name: "Grands Montets", ele: 3275, lat: 45.9520, lon: 6.9900 }
    ],
    pistes: [
      { name: "Vallée Blanche", diff: "freeride", lengthM: 20000, signature: true },
      { name: "Pente de l'Hélico", diff: "black", lengthM: 1800 },
      { name: "Kandahar (Les Houches)", diff: "black", lengthM: 3300 },
      { name: "Point de Vue", diff: "red", lengthM: 3900 },
      { name: "Bochard", diff: "red", lengthM: 4000 },
      { name: "Charles Bozon", diff: "red", lengthM: 2800 },
      { name: "Pierre à Ric", diff: "blue", lengthM: 2200 },
      { name: "Planpraz", diff: "green", lengthM: 900 }
    ],
    climate: { snowReliability: 0.85, avgSnowCm: 250, sunshine: 0.55, avgTempC: -8 },
    features: { carFree: false, glacier: true, nightSkiing: false, highAlpine: true, offPisteLegend: true },
    baseDemandPerDay: 14000,
    procedural: { seed: 9973, ridges: 6, roughness: 0.75, steepness: 0.9, mainAspect: "N", valleyWidth: 0.25, forestLine: 2000, glacierLine: 2900, needles: 8 },
    unlock: { level: 10, cost: 20000000 },
    chapter: {
      no: 9,
      title: { sl: "Streha Evrope", en: "Roof of Europe", de: "Das Dach Europas" },
      intro: {
        sl: "Iz Chamonixa vodijo žičnice skoraj na 3.842 metrov. Odpri sektor ledenika, zgradi panoramsko gondolo in VIP gostom ponudi spust z Vallée Blanche. Vreme tu odloča o vsem.",
        en: "From Chamonix, lifts climb to nearly 3,842 metres. Open the glacier sector, build a panoramic gondola and offer VIP guests the descent of the Vallée Blanche. Here, the weather decides everything.",
        de: "Von Chamonix führen die Bahnen bis auf 3.842 Meter. Erschließe den Gletschersektor, baue eine Panoramagondel und biete VIP-Gästen die Abfahrt durch das Vallée Blanche. Hier entscheidet das Wetter über alles."
      },
      goals: [
        { type: "sector", id: "glacier", target: 1 },
        { type: "research", id: "comfort_3", target: 1 },
        { type: "vipFlightsDay", target: 30 },
        { type: "rating", target: 4 }
      ],
      reward: { money: 8000000, xp: 9000 },
      outro: {
        sl: "Ostal je le še en vrh. Najslavnejša gora sveta — Matterhorn.",
        en: "Only one summit remains. The most famous mountain in the world — the Matterhorn.",
        de: "Nur noch ein Gipfel bleibt. Der berühmteste Berg der Welt — das Matterhorn."
      }
    }
  },
  {
    id: "zermatt",
    name: "Zermatt",
    country: "CH",
    region: { sl: "Valais, Peninske Alpe", en: "Valais, Pennine Alps", de: "Wallis, Walliser Alpen" },
    center: { lat: 45.9850, lon: 7.7350 },
    radiusKm: 7.0,
    demZoom: 12,
    imageryZoom: 13,
    elevation: { base: 1620, top: 3883 },
    verticalDrop: 2263,
    peaks: [
      { name: "Matterhorn", ele: 4478, lat: 45.9763, lon: 7.6586 },
      { name: "Klein Matterhorn", ele: 3883, lat: 45.9384, lon: 7.7292 },
      { name: "Breithorn", ele: 4164, lat: 45.9411, lon: 7.7472 },
      { name: "Gornergrat", ele: 3135, lat: 45.9833, lon: 7.7847 },
      { name: "Monte Rosa (Dufourspitze)", ele: 4634, lat: 45.9369, lon: 7.8669 }
    ],
    pistes: [
      { name: "Triftji", diff: "black", lengthM: 1800, signature: true },
      { name: "Stockhorn", diff: "black", lengthM: 2600 },
      { name: "Gornergrat – Riffelalp", diff: "red", lengthM: 5200 },
      { name: "Furggsattel", diff: "red", lengthM: 3300 },
      { name: "Schwarzsee", diff: "red", lengthM: 4400 },
      { name: "Matterhorn Glacier Paradise", diff: "blue", lengthM: 3800 },
      { name: "Hörnli", diff: "blue", lengthM: 2100 },
      { name: "Breithorn Plateau", diff: "freeride", lengthM: 6000 }
    ],
    climate: { snowReliability: 0.95, avgSnowCm: 200, sunshine: 0.75, avgTempC: -9 },
    features: { carFree: true, glacier: true, nightSkiing: false, yearRound: true, crossBorder: true, trainAccess: true },
    baseDemandPerDay: 16000,
    procedural: { seed: 10087, ridges: 6, roughness: 0.7, steepness: 0.85, mainAspect: "NE", valleyWidth: 0.2, forestLine: 2200, glacierLine: 3000, pyramid: { x: 0.18, y: 0.35, h: 1.25 } },
    unlock: { level: 12, cost: 30000000 },
    chapter: {
      no: 10,
      title: { sl: "V senci Matterhorna", en: "In the Shadow of the Matterhorn", de: "Im Schatten des Matterhorns" },
      intro: {
        sl: "Zermatt je brez avtomobilov — gostje prispejo z vlakom. Nad vasjo se dviga Matterhorn, ledenik pa omogoča smuko vse leto. Zgradi najluksuznejše smučišče v Alpah in postani legenda.",
        en: "Zermatt is car-free — guests arrive by train. The Matterhorn towers over the village, and the glacier allows skiing all year round. Build the most luxurious resort in the Alps and become a legend.",
        de: "Zermatt ist autofrei — die Gäste kommen mit dem Zug. Über dem Dorf thront das Matterhorn, und der Gletscher ermöglicht Skifahren das ganze Jahr. Baue das luxuriöseste Skigebiet der Alpen und werde zur Legende."
      },
      goals: [
        { type: "building", id: "wellness", level: 3, target: 1 },
        { type: "research", id: "marketing_3", target: 1 },
        { type: "rating", target: 5 },
        { type: "resortValue", target: 150000000 }
      ],
      reward: { money: 20000000, xp: 15000 },
      outro: {
        sl: "Postal si legenda Alp. Vsa smučišča ostajajo odprta za prosto igro.",
        en: "You have become a legend of the Alps. Every resort stays open for free play.",
        de: "Du bist eine Legende der Alpen. Alle Skigebiete bleiben für das freie Spiel geöffnet."
      }
    }
  }
];

/* @KRVAVEC_MAP@ */
Object.assign(KRVAVEC_MAP, {
  version: 1,
  village: { lat: 46.29665, lon: 14.52180 },
  starterLifts: ["Gondola Krvavec", "Gospinca", "Luža"],
  starterPistes: ["Luža", "Hanek"],
  accessLift: "Gondola Krvavec",
  camera: { lat: 46.29950, lon: 14.52980, dist: 2350 },
  focus: { x0: -1050, x1: 950, z0: -1850, z1: 320 },
  places: [
    { name: "Kriška planina", lat: 46.2940, lon: 14.5354, kind: "place" },
    { name: "Planina Koren", lat: 46.30675, lon: 14.5474, kind: "place" },
    { name: "Dom na Krvavcu", lat: 46.29643, lon: 14.52887, kind: "place" },
    { name: "Tiha dolina", lat: 46.2991, lon: 14.52780, kind: "place" },
    { name: "Hotel Krvavec", lat: 46.30076, lon: 14.52584, kind: "food", near: 1500 },
    { name: "Kekec", lat: 46.30140, lon: 14.52701, kind: "food", near: 900 },
    { name: "Sladka terasa", lat: 46.29985, lon: 14.52622, kind: "food", near: 1300 },
    { name: "Brunarica Sonček", lat: 46.29704, lon: 14.52197, kind: "food", near: 1500 },
    { name: "Hotel Rozka", lat: 46.29557, lon: 14.52199, kind: "food", near: 1500 },
    { name: "Planšarija Pr' Florjan", lat: 46.29437, lon: 14.53528, kind: "food", near: 1500 }
  ]
});
{ const kv = RESORTS.find((r) => r.id === "krvavec"); kv.map = KRVAVEC_MAP; RESORTS.length = 0; RESORTS.push(kv); }   // zdaj samo Krvavec

const RESORT_BY_ID = Object.fromEntries(RESORTS.map((r) => [r.id, r]));

/* geografski okvir zemljevida Alp (za #alpsCanvas) */
const ALPS_MAP_BOUNDS = { west: 5.8, east: 15.2, south: 45.4, north: 47.9 };

/* ---------------------------------------------------------------------
   13. PREVODI
   Ploski ključi (z pikami). Interpolacija: {ime}
   --------------------------------------------------------------------- */
const I18N = {
  /* ================================================================ SL */
  sl: {
    "lang.name": "Slovenščina",

    /* nalaganje */
    "loader.tagline": "Zgradi goro. Nato jo prismučaj.",
    "loader.init": "Inicializacija 3D pogona …",
    "loader.offline": "Brez interneta (samo proceduralno)",
    "loader.terrain": "Nalagam relief …",
    "loader.imagery": "Nalagam satelitsko teksturo …",
    "loader.osm": "Nalagam proge in žičnice iz OpenStreetMap …",
    "loader.procedural": "Ustvarjam proceduralno goro …",
    "loader.trees": "Sadim smreke …",
    "loader.world": "Postavljam žičnice, koče in parkirišče …",
    "loader.ready": "Pripravljeno!",
    "loader.tapToStart": "Tapni za začetek",
    "src.dem": "Relief (AWS Terrarium DEM)",
    "src.imagery": "Satelitska tekstura (Esri World Imagery)",
    "src.osm": "Proge in žičnice (OpenStreetMap Overpass)",
    "src.procedural": "Proceduralni rezervni teren",
    "src.waiting": "čaka",
    "src.standby": "pripravljen",
    "src.loading": "nalaganje …",
    "src.ok": "naloženo",
    "src.fail": "ni dosegljivo",
    "src.active": "v uporabi",
    "src.skipped": "preskočeno",

    /* napake */
    "err.webglTitle": "WebGL ni na voljo",
    "err.webglText": "Tvoja naprava ali brskalnik ne podpira strojnega 3D upodabljanja. Poskusi z najnovejšim Chrome, Edge, Firefox ali Safari in vklopi strojno pospeševanje.",
    "err.network": "Povezava ni uspela – uporabljam proceduralni teren.",
    "err.saveFailed": "Shranjevanje ni uspelo.",
    "err.loadFailed": "Shranjene igre ni bilo mogoče naložiti.",

    /* HUD */
    "hud.level": "Raven",
    "hud.guests": "gostov",
    "hud.satisfaction": "zadovoljstvo",
    "hud.day": "Dan",
    "hud.pause": "Pavza",
    "hud.resume": "Nadaljuj",
    "hud.speed": "Hitrost simulacije",
    "hud.closed": "Zaprto",
    "hud.night": "Nočna smuka",
    "hud.perMin": "/min",
    "hud.levelUp": "Nova raven {level}!",

    /* vreme */
    "weather.sunny": "Sončno",
    "weather.cloudy": "Oblačno",
    "weather.snowfall": "Sneži",
    "weather.powder": "Pršič!",
    "weather.storm": "Snežni vihar",
    "weather.foehn": "Fen", "weather.windy": "Vetrovno", "weather.fog": "Megla", "weather.spring": "Pomladno sonce",
    "weather.windStop": "Močan veter – {lift} ustavljena",

    /* kamera */
    "cam.orbit": "Orbitalna kamera",
    "cam.top": "Pogled od zgoraj",
    "cam.daynight": "Dan / noč",
    "cam.layer": "Satelitski / stiliziran teren",
    "cam.plan": "Karta prog in imena",
    "cam.follow": "Sledi gostu",

    /* zavihki */
    "tab.lifts": "Žičnice",
    "tab.slopes": "Proge",
    "tab.sectors": "Sektorji",
    "tab.manage": "Upravljanje",
    "tab.research": "Raziskave",
    "tab.finance": "Finance",
    "tab.map": "Alpe",

    /* enote */
    "unit.perHour": "os/h",
    "unit.min": "min",
    "unit.m": "m",
    "unit.km": "km",
    "unit.kmh": "km/h",
    "unit.perDay": "/dan",
    "unit.seats": "sedežev",
    "unit.beds": "postelj",
    "unit.cars": "avtov",
    "unit.days": "dni",
    "unit.sec": "s",

    /* filtri */
    "filter.all": "Vse",
    "filter.surface": "Vlečnice",
    "filter.chair": "Sedežnice",
    "filter.gondola": "Gondole",
    "filter.heli": "VIP",

    /* žičnice */
    "lifts.capacity": "Kapaciteta",
    "lifts.queue": "Povp. vrsta",
    "lifts.count": "Žičnic",
    "lifts.build": "Gradnja žičnice",
    "lifts.existing": "Obstoječe žičnice",
    "lifts.empty": "Še nimaš žičnic. Izberi tip zgoraj in na gori označi spodnjo ter zgornjo postajo.",
    "lift.chair1": "Enosedežnica",
    "lift.chair1.desc": "Starejša naprava iz začetkov smučišča. Počasna in mrzla, zato jo čim prej zamenjaj.",
    "lift.chair8h": "Osemsedežnica",
    "lift.chair8h.desc": "Vrh ponudbe: ogrevani usnjeni sedeži, zaščitna kupola in največja kapaciteta.",
    "lift.gondola6": "Kabinska žičnica (6 oseb)",
    "lift.gondola6.desc": "Stara kabinska žičnica. Zanesljiva, a ob koncih tedna premajhna.",
    "lift.tbar": "Sidrna vlečnica",
    "lift.tbar.desc": "Poceni in zanesljiva. Idealna za kratke začetniške in parkovne proge, a začetniki z njo težko shajajo.",
    "lift.chair2": "Dvosedežnica",
    "lift.chair2.desc": "Klasična fiksna sedežnica. Počasna, a prijazna do začetnikov in poceni za vzdrževanje.",
    "lift.chair4d": "Odklopna štirisedežnica",
    "lift.chair4d.desc": "Na postajah upočasni, na trasi pospeši na 5 m/s. Hrbtenica vsakega sodobnega smučišča.",
    "lift.chair6h": "Ogrevana šestsedežnica",
    "lift.chair6h.desc": "Ogrevani sedeži in zaščitni mehurček. Največje udobje in visoka kapaciteta tudi pri mrazu.",
    "lift.gondola": "Sodobna gondola (10 oseb)",
    "lift.gondola.desc": "Zaprte kabine za 8 oseb. Prevaža tudi pešce do koč in teras, kos je dolgim trasam in vetru.",
    "lift.length": "Dolžina",
    "lift.vertical": "Višinska razlika",
    "lift.speed": "Hitrost",
    "lift.rideTime": "Čas vožnje",
    "lift.queueNow": "Vrsta zdaj",
    "lift.ridesToday": "Voženj danes",
    "lift.comfort": "Udobje",
    "lift.status.running": "Obratuje",
    "lift.status.stopped": "Ustavljena",
    "lift.status.wind": "Ustavljena (veter)",
    "lift.status.building": "V gradnji",
    "lift.status.broken": "Okvara",
    "lift.tooLong": "Trasa je predolga za ta tip (največ {max} m).",
    "lift.tooSteep": "Trasa je prestrma za ta tip.",
    "lift.upgrade": "Nadgradi v {type}",
    "lift.locked": "Zahteva raven {level}",
    "lift.lockedResearch": "Zahteva raziskavo: {tech}",

    /* proge */
    "slopes.length": "Dolžina prog",
    "slopes.quality": "Kakovost snega",
    "slopes.count": "Prog",
    "slopes.draw": "Nariši progo",
    "slopes.equipment": "Oprema prog",
    "slopes.existing": "Obstoječe proge",
    "slopes.empty": "Izberi težavnost in s prstom/miško nariši traso od zgornje postaje navzdol.",
    "slopes.groomed": "Utrjena",
    "slopes.ungroomed": "Neutrjena",
    "slopes.closed": "Zaprta (premalo snega)",
    "slopes.skiIt": "Prismučaj to progo",
    "slopes.bestTime": "Najboljši čas",
    "slopes.gradeWarn": "Naklon {grade} % ne ustreza težavnosti – proga bo označena kot {diff}.",
    "diff.green": "Začetniška",
    "diff.blue": "Modra",
    "diff.red": "Rdeča",
    "diff.black": "Črna",
    "diff.freeride": "Freeride",
    "diff.park": "Snow park",
    "diff.slalom": "Slalom",
    "equip.groomer": "Ratrak",
    "equip.groomer.desc": "Ponoči utrdi proge in pusti značilne sledi. Višja kakovost snega = bolj zadovoljni gostje.",
    "equip.cannon": "Snežni top",
    "equip.cannon.desc": "Zasnežuje pri temperaturah pod −2 °C. Rešilna bilka v suhih zimah.",
    "equip.lights": "Nočna razsvetljava",
    "equip.lights.desc": "Reflektorji omogočijo nočno smuko in poskrbijo za čarobne odseve na snegu.",
    "equip.kicker": "Skakalnica",
    "equip.kicker.desc": "Rampa za skoke in trike v 3D smučanju. Navdušuje freeriderje.",

    /* sektorji */
    "sectors.title": "Gorski sektorji",
    "sectors.buildings": "Objekti",
    "sector.valley": "Dolina",
    "sector.valleyDesc": "Parkirišče, blagajne, šola smučanja",
    "sector.mid": "Srednja postaja",
    "sector.midDesc": "Rdeče proge, gozdne poti, koče",
    "sector.summit": "Vrh",
    "sector.summitDesc": "Črne proge, razgledna restavracija",
    "sector.glacier": "Ledenik",
    "sector.glacierDesc": "Celoletna smuka, helipad, freeride",
    "sector.unlock": "Odkleni za {cost}",
    "sector.unlocked": "Sektor {name} je odklenjen!",
    "sector.noGlacier": "To smučišče nima ledenika.",
    "state.open": "Odprto",
    "state.closed": "Zaprto",
    "state.locked": "Zaklenjeno",

    /* objekti */
    "bld.hut": "Planinska koča",
    "bld.hut.desc": "Topel obrok ob progi ali na zgornji postaji. Gostje se spočijejo in ostanejo na gori dlje.",
    "bld.rental": "Izposoja & servis",
    "bld.rental.desc": "Izposoja smuči, desk in čelad ter brušenje robnikov. Nujno za začetnike in družine.",
    "bld.apres": "Après-ski bar",
    "bld.apres.desc": "Glasba, kuhano vino in ples v pancerjih. Popoldne največji zaslužek na gori.",
    "bld.terrace": "Razgledna terasa / Snowpark",
    "bld.terrace.desc": "Izberi različico: razgledna terasa za fotografije in pešce ali snowpark z rampami za trike.",
    "bld.terrace.viewpoint": "Razgledna terasa",
    "bld.terrace.viewpoint.desc": "Steklena ploščad z daljnogledi. Privabi tudi goste brez smuči, ki pridejo z gondolo.",
    "bld.terrace.snowpark": "Snowpark",
    "bld.terrace.snowpark.desc": "Rampe, railsi, boxi in halfpipe. V 3D smučanju prava igralnica za trike.",
    "bld.wellness": "Wellness hotel",
    "bld.wellness.desc": "Luksuzni hotel s spa centrom in bazenom. Gostje ostanejo več dni – dohodek tudi ko te ni.",
    "bld.heliport": "VIP heliport",
    "bld.heliport.desc": "Dolinski in gorski helipad. Helikopter vozi VIP goste na vrh za premijsko ceno.",
    "bld.heliport.pair": "Postavi še drugi helipad (dolina ↔ vrh).",
    "bld.parking": "Parkirišče",
    "bld.parking.desc": "Več parkirnih mest = več gostov. Polno parkirišče je prvi znak, da potrebuješ razširitev.",
    "bld.tickets": "Blagajna",
    "bld.tickets.desc": "Hitrejša prodaja kart skrajša vrste ob prihodu.",
    "bld.level": "Stopnja {level}",
    "bld.upgrade": "Nadgradi ({cost})",
    "bld.maxLevel": "Največja stopnja",
    "bld.occupancy": "Zasedenost",
    "bld.income": "Prihodek danes",
    "bld.placement.valley": "Dolina",
    "bld.placement.station": "Ob postaji",
    "bld.placement.slope": "Ob progi",
    "bld.placement.summit": "Na vrhu",
    "bld.badPlacement": "Tega objekta tu ne moreš postaviti. Dovoljeno: {where}.",
    "bld.tooSteep": "Teren je prestrm za gradnjo.",
    "bld.carFree": "To smučišče je brez avtomobilov – parkirišča niso mogoča.",

    /* gradnja */
    "build.hintLift": "Tapni spodnjo postajo, nato zgornjo.",
    "build.hintSlope": "Nariši traso navzdol. Dvigni prst za konec.",
    "build.hintBuilding": "Tapni mesto za postavitev. Zavrti po potrebi.",
    "build.cost": "Cena",
    "build.confirm": "Potrdi",
    "build.cancel": "Prekliči",
    "build.rotate": "Zavrti",
    "build.notEnoughMoney": "Premalo denarja (manjka {missing}).",
    "build.done": "{name} je zgrajen(a)!",
    "build.demolish": "Poruši",
    "build.demolishConfirm": "Res porušim {name}? Vrnjenih bo {refund}.",
    "build.sectorLocked": "Ta sektor še ni odklenjen.",

    /* upravljanje */
    "manage.pricing": "Cene vozovnic",
    "manage.dayPass": "Dnevna karta",
    "manage.vipPass": "VIP heli-prevoz",
    "manage.demand": "Povpraševanje",
    "manage.staff": "Osebje",
    "manage.operations": "Obratovanje",
    "manage.marketing": "Marketing",
    "demand.veryHigh": "zelo visoko",
    "demand.high": "visoko",
    "demand.normal": "normalno",
    "demand.low": "nizko",
    "demand.veryLow": "zelo nizko",
    "staff.operators": "Upravljavci žičnic",
    "staff.groomers": "Ratrakisti",
    "staff.patrol": "Reševalci",
    "staff.instructors": "Učitelji smučanja",
    "staff.service": "Gostinsko osebje",
    "staff.short": "Premalo osebja: {role}",
    "ops.snowmaking": "Umetno zasneževanje",
    "ops.night": "Nočna smuka (18:00–22:00)",
    "ops.grooming": "Nočno teptanje prog",
    "ops.music": "Glasba v après-ski barih",
    "mkt.local": "Lokalni radio",
    "mkt.social": "Družbena omrežja",
    "mkt.tv": "TV oglas v DACH",
    "mkt.worldcup": "Tekma svetovnega pokala",
    "mkt.active": "Kampanja {name} teče še {days} dni.",
    "mkt.needBlack": "Za tekmo potrebuješ vsaj eno črno progo.",

    /* raziskave */
    "research.points": "Raziskovalne točke",
    "research.active": "V teku",
    "research.none": "Ni aktivne raziskave",
    "research.start": "Začni ({cost})",
    "research.done": "Raziskava končana: {name}",
    "research.busy": "Hkrati lahko poteka le ena raziskava.",
    "research.requires": "Zahteva: {req}",
    "research.remaining": "Še {time}",
    "research.lifts": "Žičnice",
    "research.snow": "Sneg & proge",
    "research.guests": "Gostje",
    "research.branch.snowmaking": "Zasneževanje",
    "research.branch.grooming": "Ratraki",
    "research.branch.comfort": "Udobje",
    "research.branch.ticketing": "Blagajne",
    "research.branch.marketing": "VIP marketing",
    "tech.snowmaking_1": "Varčni snežni topovi I",
    "tech.snowmaking_1.desc": "Nove šobe porabijo 15 % manj energije.",
    "tech.snowmaking_2": "Ventilatorski topovi II",
    "tech.snowmaking_2.desc": "−30 % energije, +15 % snega in delovanje že pri −1 °C.",
    "tech.snowmaking_3": "Pametno zasneževanje III",
    "tech.snowmaking_3.desc": "Senzorji in vremenska napoved: −45 % energije, +35 % snega, počasnejše taljenje.",
    "tech.grooming_1": "Hitrejši ratraki I",
    "tech.grooming_1.desc": "Močnejši motorji: ratraki uredijo 20 % več prog na noč.",
    "tech.grooming_2": "Ratrak z vitlom II",
    "tech.grooming_2.desc": "Vitel omogoča teptanje strmih črnih prog, proge se počasneje kvarijo.",
    "tech.grooming_3": "GPS merjenje snega III",
    "tech.grooming_3.desc": "Natančno merjenje debeline snega: +80 % hitrost, −20 % stroški vzdrževanja.",
    "tech.comfort_1": "Ogrevani sedeži I",
    "tech.comfort_1.desc": "Odklene ogrevano šestsedežnico in poveča udobje sedežnic.",
    "tech.comfort_2": "Zaščitni mehurčki II",
    "tech.comfort_2.desc": "Mehurčki ščitijo pred vetrom: več gostov tudi v mrazu.",
    "tech.comfort_3": "Vetrovno odporne žičnice III",
    "tech.comfort_3.desc": "Žičnice obratujejo pri močnejšem vetru in so 10 % hitrejše.",
    "tech.ticketing_1": "Avtomatske blagajne I",
    "tech.ticketing_1.desc": "Samopostrežni avtomati: +40 % pretok, gostje so bolj potrpežljivi.",
    "tech.ticketing_2": "RFID vrata II",
    "tech.ticketing_2.desc": "Brezkontaktna vrata in dinamične cene. Manj osebja na blagajnah.",
    "tech.ticketing_3": "Mobilna aplikacija III",
    "tech.ticketing_3.desc": "Nakup v aplikaciji: krajše vrste, več porabe in +15 % offline zaslužka.",
    "tech.marketing_1": "Luksuzni turizem I",
    "tech.marketing_1.desc": "Odklene wellness hotel in podvoji delež premožnih gostov.",
    "tech.marketing_2": "VIP mreža II",
    "tech.marketing_2.desc": "Odklene VIP heliport. VIP gostje sprejmejo višje cene.",
    "tech.marketing_3": "Globalna blagovna znamka III",
    "tech.marketing_3.desc": "Smučišče postane svetovno znano: +12 % povpraševanja, odklene tekmo svetovnega pokala.",

    /* finance */
    "fin.today": "Danes",
    "fin.profit": "dobiček",
    "fin.season": "Sezona",
    "fin.revenue": "prihodki",
    "fin.value": "Vrednost",
    "fin.resort": "smučišča",
    "fin.chart": "Prihodki in odhodki (zadnjih 14 dni)",
    "fin.in": "prihodki",
    "fin.out": "odhodki",
    "fin.breakdown": "Razčlenitev",
    "fin.tickets": "Vozovnice",
    "fin.food": "Gostinstvo",
    "fin.parking": "Parkiranje",
    "fin.rentals": "Izposoja & šola",
    "fin.vip": "VIP helikopter",
    "fin.hotel": "Hotel",
    "fin.wages": "Plače",
    "fin.energy": "Energija & zasneževanje",
    "fin.maintenance": "Vzdrževanje",
    "fin.interest": "Obresti",
    "fin.loans": "Krediti",
    "fin.repay": "Odplačaj",
    "fin.debt": "Dolg",
    "fin.loanTaken": "Kredit {amount} odobren.",
    "fin.repaid": "Dolg odplačan.",
    "fin.bankrupt": "Pozor: stanje na računu je negativno!",

    /* zemljevid Alp */
    "map.hint": "Izberi smučišče: igra naloži resnični relief, satelitsko sliko in trase iz OpenStreetMap. Brez povezave se ustvari proceduralna gora.",
    "map.travel": "Odpotuj",
    "map.unlock": "Odkleni ({cost})",
    "map.current": "Trenutno smučišče",
    "map.requiresLevel": "Zahteva raven {level}",
    "map.chapter": "Poglavje {no}",
    "map.vertical": "Višinska razlika",
    "map.peaks": "Vrhovi",
    "map.pistes": "Znane proge",
    "map.carFree": "Brez avtomobilov",
    "map.glacier": "Ledenik",
    "map.loading": "Nalagam {name} …",

    /* zgodba */
    "story.chapter": "Poglavje {no}",
    "story.goals": "Cilji",
    "story.reward": "Nagrada",
    "story.complete": "Poglavje zaključeno!",
    "story.continue": "Nadaljuj",
    "story.freePlay": "Prosta igra",
    "goal.lifts": "Zgradi {target} {target|žičnico|žičnici|žičnice|žičnic}",
    "goal.lift": "Zgradi {target}× {name}",
    "goal.slopes": "Zgradi {target} {target|progo|progi|proge|prog}",
    "goal.slopeType": "Zgradi {target} {target|progo|progi|proge|prog} tipa {name}",
    "goal.slopeLengthKm": "Doseži {target} km prog",
    "goal.slopeQuality": "Kakovost snega vsaj {target} %",
    "goal.guestsDay": "{target} gostov v enem dnevu",
    "goal.building": "Zgradi {target}× {name}",
    "goal.equipment": "Postavi {target}× {name}",
    "goal.queueMax": "Najdaljša vrsta pod {target} min",
    "goal.satisfaction": "Zadovoljstvo vsaj {target} %",
    "goal.rating": "Ocena {target} ★",
    "goal.skiRun": "Prismučaj {piste} – medalja: {medal}",
    "goal.sector": "Odkleni sektor {name}",
    "goal.nightSkiing": "Odpri nočno smuko",
    "goal.research": "Raziskaj: {name}",
    "goal.capacityPerHour": "Kapaciteta žičnic {target} os/h",
    "goal.campaign": "Izvedi kampanjo: {name}",
    "goal.trickScore": "{target} točk trikov v enem spustu",
    "goal.liftsToSummit": "{target} {target|žičnica|žičnici|žičnice|žičnic} do vrha",
    "goal.vipFlightsDay": "{target} VIP poletov v enem dnevu",
    "goal.resortValue": "Vrednost smučišča {target}",
    "medal.gold": "zlata",
    "medal.silver": "srebrna",
    "medal.bronze": "bronasta",

    /* VIP helikopter */
    "vip.arriving": "VIP helikopter pristaja na vrhu!",
    "vip.departed": "VIP gost je plačal {amount} za let na vrh.",
    "vip.noPad": "VIP gostje čakajo – zgradi heliport.",
    "vip.weather": "VIP leti odpovedani zaradi vremena.",
    "vip.flightsToday": "VIP poletov danes",

    /* gostje */
    "guest.beginner": "Začetnik",
    "guest.family": "Družina",
    "guest.intermediate": "Rekreativec",
    "guest.expert": "Strokovnjak",
    "guest.freerider": "Freerider",
    "guest.vip": "VIP gost",
    "guest.thought.queue": "Vrsta je predolga!",
    "guest.thought.hungry": "Lačen sem – kje je koča?",
    "guest.thought.noSlope": "Ni prog zame.",
    "guest.thought.great": "Odlična smuka!",
    "guest.thought.parking": "Ni prostega parkirnega mesta.",
    "guest.thought.icy": "Proga je ledena.",
    "guest.thought.party": "Gremo na après-ski!",

    /* offline */
    "offline.title": "Dobrodošel nazaj!",
    "offline.while": "Medtem ko te ni bilo",
    "offline.earned": "je smučišče zaslužilo:",
    "offline.guests": "Gostje",
    "offline.rides": "Vožnje",
    "offline.collect": "Prevzemi",
    "offline.collect2x": "Prevzemi ×2",
    "offline.cooldown": "×2 spet na voljo čez {time}",
    "offline.capped": "Obračunano največ {hours} h.",
    "offline.hotelIncome": "Od tega hotel: {amount}",

    /* 3D smučanje */
    "ski.rewind": "Previj nazaj",
    "ski.zoom": "Oddaljenost kamere",
    "ski.map": "Zemljevid",
    "ski.goal": "Zapelji skozi vsa vrata",
    "ski.gold": "Zlato",
    "ski.missed": "Zgrešeno {n}/3",
    "ski.failed": "Ni uspelo",
    "ski.failHint": "Tri zgrešena vratca. Poskusi še enkrat.",
    "ski.enterGate": "Zapelji skozi",
    "ski.liftHold": "Drži za hitrejšo vožnjo",
    "ski.ungroomed": "neutrjeno",
    "ski.continue": "Naprej",
    "ski.k.slalom": "Slalom",
    "ski.k.gs": "Veleslalom",
    "ski.k.downhill": "Smuk",
    "ski.c.turn": "Zavijaj",
    "ski.c.turn.t": "Drži levo ali desno stran zaslona",
    "ski.c.turn.k": "Drži ← ali →",
    "ski.c.brake": "Zaviraj",
    "ski.c.brake.t": "Drži obe strani hkrati",
    "ski.c.brake.k": "Drži ↓",
    "ski.c.jump": "Skoči",
    "ski.c.jump.t": "Potegni prst navzgor",
    "ski.c.jump.k": "Drži in spusti preslednico",
    "ski.enter": "Smučaj!",
    "ski.exit": "Nazaj v gradnjo",
    "ski.gates": "Vratca",
    "ski.score": "Točke",
    "ski.gradient": "naklon",
    "ski.brake": "Zavora",
    "ski.tuck": "Jajce",
    "ski.jump": "Skok",
    "ski.keys": "A/D ali ←/→ zavoj · W jajce · S zavora · Presledek drži in spusti za skok · C kamera · Esc izhod",
    "ski.chooseStart": "Izberi začetek: zgornja postaja žičnice",
    "ski.cam0": "Kamera: z višine",
    "ski.cam1": "Kamera: tik zadaj",
    "ski.cam2": "Kamera: skozi očala",
    "ski.free": "Prosta vožnja",
    "ski.freeHint": "Vsa gora, brez vrat. Ob spodnji postaji sedi na žičnico.",
    "ski.race": "Tekma",
    "ski.noSlopes": "Najprej zgradi progo in žičnico.",
    "ski.ready": "Pripravljen …",
    "ski.go": "Start!",
    "ski.finish": "Cilj!",
    "ski.crash": "Skisano!",
    "ski.missedGate": "Zgrešena vratca +{sec} s",
    "ski.newRecord": "Nov rekord proge!",
    "ski.result": "Rezultat",
    "ski.time": "Čas",
    "ski.topSpeed": "Najvišja hitrost",
    "ski.airtime": "Čas v zraku",
    "ski.tricks": "Triki",
    "ski.retry": "Ponovi",
    "ski.rideLift": "Z žičnico na vrh",
    "ski.combo": "Kombo ×{n}",
    "trick.grab": "Grab",
    "trick.spin360": "360",
    "trick.spin540": "540",
    "trick.spin720": "720",
    "trick.backflip": "Backflip",
    "trick.frontflip": "Frontflip",
    "trick.rail": "Rail slide",
    "trick.carve": "Carving",
    "trick.nearMiss": "Za las!",
    "trick.gate": "Vratca",
    "trick.perfectLanding": "Popoln pristanek",

    /* obvestila */
    "toast.saved": "Igra shranjena.",
    "toast.parkingFull": "Parkirišče je polno – gostje se obračajo!",
    "toast.queueLong": "Vrsta pri {lift}: {min} min",
    "toast.snowLow": "Premalo snega na progi {slope}.",
    "toast.record": "Nov rekord obiska: {n} gostov!",
    "toast.ratingUp": "Ocena smučišča: {stars} ★",
    "toast.seasonEnd": "Konec sezone! Dobiček: {amount}",
    "toast.groomed": "Ratraki so uredili {km} km prog.",

    /* nastavitve */
    "settings.title": "Nastavitve",
    "settings.quality": "Kakovost grafike",
    "settings.terrainRes": "Podrobnost terena", "ski.brakeBtn": "Zavora", "tr.128": "Nizka", "tr.256": "Srednja", "tr.384": "Visoka", "tr.512": "Najvišja",
    "settings.shadows": "Realistične sence",
    "settings.bloom": "Bleščanje snega",
    "settings.ssao": "Mehke sence v kotih",
    "settings.snowfall": "Padanje snega",
    "settings.realData": "Pravi teren in satelitska slika",
    "settings.sound": "Zvok in glasba",
    "settings.haptics": "Vibracije", "settings.assist": "Pomoč pri zavijanju v smuku",
    "settings.volume": "Glasnost",
    "settings.fps": "FPS",
    "settings.save": "Shrani igro",
    "settings.reset": "Nova igra",
    "settings.resetConfirm": "Res začnem novo igro? Ves napredek bo izgubljen.",
    "q.auto": "Samodejno",
    "q.low": "Nizka, varčuje baterijo",
    "q.medium": "Srednja",
    "q.high": "Visoka",
    "q.ultra": "Najvišja",

    /* splošno */
    "common.yes": "Da",
    "common.no": "Ne",
    "common.ok": "V redu",
    "common.close": "Zapri",
    "common.back": "Nazaj",
    "common.free": "Brezplačno",
    "common.locked": "Zaklenjeno",
    "common.new": "Novo"
  },

  /* ================================================================ EN */
  en: {
    "lang.name": "English",

    "loader.tagline": "Build the mountain. Then ski it.",
    "loader.init": "Initialising 3D engine …",
    "loader.offline": "No internet (procedural only)",
    "loader.terrain": "Loading terrain …",
    "loader.imagery": "Loading satellite texture …",
    "loader.osm": "Loading pistes and lifts from OpenStreetMap …",
    "loader.procedural": "Generating procedural mountain …",
    "loader.trees": "Planting spruces …",
    "loader.world": "Placing lifts, huts and car park …",
    "loader.ready": "Ready!",
    "loader.tapToStart": "Tap to start",
    "src.dem": "Elevation (AWS Terrarium DEM)",
    "src.imagery": "Satellite texture (Esri World Imagery)",
    "src.osm": "Pistes & lifts (OpenStreetMap Overpass)",
    "src.procedural": "Procedural fallback terrain",
    "src.waiting": "waiting",
    "src.standby": "standing by",
    "src.loading": "loading …",
    "src.ok": "loaded",
    "src.fail": "unavailable",
    "src.active": "in use",
    "src.skipped": "skipped",

    "err.webglTitle": "WebGL not available",
    "err.webglText": "Your device or browser does not support hardware 3D rendering. Try the latest Chrome, Edge, Firefox or Safari and enable hardware acceleration.",
    "err.network": "Connection failed – using procedural terrain.",
    "err.saveFailed": "Saving failed.",
    "err.loadFailed": "The saved game could not be loaded.",

    "hud.level": "Level",
    "hud.guests": "guests",
    "hud.satisfaction": "satisfaction",
    "hud.day": "Day",
    "hud.pause": "Pause",
    "hud.resume": "Resume",
    "hud.speed": "Simulation speed",
    "hud.closed": "Closed",
    "hud.night": "Night skiing",
    "hud.perMin": "/min",
    "hud.levelUp": "Level {level} reached!",

    "weather.sunny": "Sunny",
    "weather.cloudy": "Cloudy",
    "weather.snowfall": "Snowing",
    "weather.powder": "Powder day!",
    "weather.storm": "Blizzard",
    "weather.foehn": "Foehn wind", "weather.windy": "Windy", "weather.fog": "Fog", "weather.spring": "Spring sun",
    "weather.windStop": "Strong wind – {lift} stopped",

    "cam.orbit": "Orbit camera",
    "cam.top": "Top view",
    "cam.daynight": "Day / night",
    "cam.layer": "Satellite / stylised terrain",
    "cam.plan": "Piste map and names",
    "cam.follow": "Follow a guest",

    "tab.lifts": "Lifts",
    "tab.slopes": "Pistes",
    "tab.sectors": "Sectors",
    "tab.manage": "Manage",
    "tab.research": "Research",
    "tab.finance": "Finance",
    "tab.map": "Alps",

    "unit.perHour": "p/h",
    "unit.min": "min",
    "unit.m": "m",
    "unit.km": "km",
    "unit.kmh": "km/h",
    "unit.perDay": "/day",
    "unit.seats": "seats",
    "unit.beds": "beds",
    "unit.cars": "cars",
    "unit.days": "days",
    "unit.sec": "s",

    "filter.all": "All",
    "filter.surface": "Surface",
    "filter.chair": "Chairlifts",
    "filter.gondola": "Gondolas",
    "filter.heli": "VIP",

    "lifts.capacity": "Capacity",
    "lifts.queue": "Avg. queue",
    "lifts.count": "Lifts",
    "lifts.build": "Build a lift",
    "lifts.existing": "Your lifts",
    "lifts.empty": "No lifts yet. Pick a type above, then mark the bottom and top station on the mountain.",
    "lift.chair1": "Single chairlift",
    "lift.chair1.desc": "A relic from the early days. Slow and cold, so replace it soon.",
    "lift.chair8h": "Eight-seater",
    "lift.chair8h.desc": "Top of the range: heated leather seats, a weather dome and the highest capacity.",
    "lift.gondola6": "Gondola (6 seats)",
    "lift.gondola6.desc": "The old gondola. Reliable, but too small on weekends.",
    "lift.tbar": "T-bar lift",
    "lift.tbar.desc": "Cheap and reliable. Ideal for short beginner and park runs, though beginners struggle with it.",
    "lift.chair2": "Double chairlift",
    "lift.chair2.desc": "A classic fixed-grip chair. Slow, but beginner-friendly and cheap to maintain.",
    "lift.chair4d": "Detachable quad",
    "lift.chair4d.desc": "Slows down in stations and speeds up to 5 m/s on the line. The backbone of every modern resort.",
    "lift.chair6h": "Heated six-seater",
    "lift.chair6h.desc": "Heated seats and a weather bubble. Top comfort and high capacity even in the cold.",
    "lift.gondola": "Modern gondola (10 seats)",
    "lift.gondola.desc": "Enclosed 8-person cabins. Also carries pedestrians to huts and terraces, handles long lines and wind.",
    "lift.length": "Length",
    "lift.vertical": "Vertical",
    "lift.speed": "Speed",
    "lift.rideTime": "Ride time",
    "lift.queueNow": "Queue now",
    "lift.ridesToday": "Rides today",
    "lift.comfort": "Comfort",
    "lift.status.running": "Running",
    "lift.status.stopped": "Stopped",
    "lift.status.wind": "Stopped (wind)",
    "lift.status.building": "Under construction",
    "lift.status.broken": "Breakdown",
    "lift.tooLong": "Line too long for this type (max {max} m).",
    "lift.tooSteep": "Line too steep for this type.",
    "lift.upgrade": "Upgrade to {type}",
    "lift.locked": "Requires level {level}",
    "lift.lockedResearch": "Requires research: {tech}",

    "slopes.length": "Piste length",
    "slopes.quality": "Snow quality",
    "slopes.count": "Pistes",
    "slopes.draw": "Draw a piste",
    "slopes.equipment": "Piste equipment",
    "slopes.existing": "Your pistes",
    "slopes.empty": "Choose a difficulty and draw the route downhill from a top station with your finger or mouse.",
    "slopes.groomed": "Groomed",
    "slopes.ungroomed": "Ungroomed",
    "slopes.closed": "Closed (not enough snow)",
    "slopes.skiIt": "Ski this piste",
    "slopes.bestTime": "Best time",
    "slopes.gradeWarn": "A {grade} % gradient doesn't match the difficulty – the piste will be marked {diff}.",
    "diff.green": "Beginner",
    "diff.blue": "Blue",
    "diff.red": "Red",
    "diff.black": "Black",
    "diff.freeride": "Freeride",
    "diff.park": "Snow park",
    "diff.slalom": "Slalom",
    "equip.groomer": "Snowcat",
    "equip.groomer.desc": "Grooms pistes at night and leaves the classic corduroy. Better snow = happier guests.",
    "equip.cannon": "Snow cannon",
    "equip.cannon.desc": "Makes snow below −2 °C. A lifesaver in dry winters.",
    "equip.lights": "Floodlights",
    "equip.lights.desc": "Enable night skiing and create magical reflections on the snow.",
    "equip.kicker": "Kicker",
    "equip.kicker.desc": "A jump ramp for air and tricks in 3D skiing. Freeriders love it.",

    "sectors.title": "Mountain sectors",
    "sectors.buildings": "Buildings",
    "sector.valley": "Valley",
    "sector.valleyDesc": "Car park, ticket office, ski school",
    "sector.mid": "Mid-station",
    "sector.midDesc": "Red runs, forest trails, huts",
    "sector.summit": "Summit",
    "sector.summitDesc": "Black runs, panoramic restaurant",
    "sector.glacier": "Glacier",
    "sector.glacierDesc": "Year-round skiing, heliport, freeride",
    "sector.unlock": "Unlock for {cost}",
    "sector.unlocked": "Sector {name} unlocked!",
    "sector.noGlacier": "This resort has no glacier.",
    "state.open": "Open",
    "state.closed": "Closed",
    "state.locked": "Locked",

    "bld.hut": "Mountain hut",
    "bld.hut.desc": "A hot meal beside the piste or at a top station. Guests recharge and stay on the mountain longer.",
    "bld.rental": "Rental & service",
    "bld.rental.desc": "Ski, board and helmet rental plus edge tuning. Essential for beginners and families.",
    "bld.apres": "Après-ski bar",
    "bld.apres.desc": "Music, mulled wine and dancing in ski boots. The biggest earner on the mountain in the afternoon.",
    "bld.terrace": "Viewing terrace / Snowpark",
    "bld.terrace.desc": "Pick a variant: a viewing terrace for photos and pedestrians, or a snowpark with ramps for tricks.",
    "bld.terrace.viewpoint": "Viewing terrace",
    "bld.terrace.viewpoint.desc": "A glass deck with telescopes. Also attracts non-skiers arriving by gondola.",
    "bld.terrace.snowpark": "Snowpark",
    "bld.terrace.snowpark.desc": "Kickers, rails, boxes and a halfpipe. A trick playground in 3D skiing.",
    "bld.wellness": "Wellness hotel",
    "bld.wellness.desc": "A luxury hotel with spa and pool. Guests stay for days – income even while you're away.",
    "bld.heliport": "VIP heliport",
    "bld.heliport.desc": "A valley and a mountain helipad. The helicopter flies VIP guests to the summit at a premium.",
    "bld.heliport.pair": "Place the second helipad (valley ↔ summit).",
    "bld.parking": "Car park",
    "bld.parking.desc": "More spaces = more guests. A full car park is the first sign you need to expand.",
    "bld.tickets": "Ticket office",
    "bld.tickets.desc": "Faster ticket sales shorten queues on arrival.",
    "bld.level": "Level {level}",
    "bld.upgrade": "Upgrade ({cost})",
    "bld.maxLevel": "Max level",
    "bld.occupancy": "Occupancy",
    "bld.income": "Income today",
    "bld.placement.valley": "Valley",
    "bld.placement.station": "Next to a station",
    "bld.placement.slope": "Beside a piste",
    "bld.placement.summit": "On the summit",
    "bld.badPlacement": "You can't place this here. Allowed: {where}.",
    "bld.tooSteep": "The terrain is too steep to build on.",
    "bld.carFree": "This resort is car-free – car parks aren't possible.",

    "build.hintLift": "Tap the bottom station, then the top one.",
    "build.hintSlope": "Draw the route downhill. Lift your finger to finish.",
    "build.hintBuilding": "Tap a spot to place it. Rotate if needed.",
    "build.cost": "Cost",
    "build.confirm": "Confirm",
    "build.cancel": "Cancel",
    "build.rotate": "Rotate",
    "build.notEnoughMoney": "Not enough money ({missing} short).",
    "build.done": "{name} built!",
    "build.demolish": "Demolish",
    "build.demolishConfirm": "Really demolish {name}? You'll get {refund} back.",
    "build.sectorLocked": "This sector isn't unlocked yet.",

    "manage.pricing": "Ticket prices",
    "manage.dayPass": "Day pass",
    "manage.vipPass": "VIP heli transfer",
    "manage.demand": "Demand",
    "manage.staff": "Staff",
    "manage.operations": "Operations",
    "manage.marketing": "Marketing",
    "demand.veryHigh": "very high",
    "demand.high": "high",
    "demand.normal": "normal",
    "demand.low": "low",
    "demand.veryLow": "very low",
    "staff.operators": "Lift operators",
    "staff.groomers": "Snowcat drivers",
    "staff.patrol": "Ski patrol",
    "staff.instructors": "Ski instructors",
    "staff.service": "Catering staff",
    "staff.short": "Understaffed: {role}",
    "ops.snowmaking": "Snowmaking",
    "ops.night": "Night skiing (18:00–22:00)",
    "ops.grooming": "Overnight grooming",
    "ops.music": "Music in après-ski bars",
    "mkt.local": "Local radio",
    "mkt.social": "Social media",
    "mkt.tv": "TV ad in DACH region",
    "mkt.worldcup": "World Cup race",
    "mkt.active": "Campaign {name} runs for {days} more days.",
    "mkt.needBlack": "You need at least one black piste to host a race.",

    "research.points": "Research points",
    "research.active": "In progress",
    "research.none": "No active research",
    "research.start": "Start ({cost})",
    "research.done": "Research complete: {name}",
    "research.busy": "Only one research project can run at a time.",
    "research.requires": "Requires: {req}",
    "research.remaining": "{time} left",
    "research.lifts": "Lifts",
    "research.snow": "Snow & pistes",
    "research.guests": "Guests",
    "research.branch.snowmaking": "Snowmaking",
    "research.branch.grooming": "Snowcats",
    "research.branch.comfort": "Comfort",
    "research.branch.ticketing": "Ticketing",
    "research.branch.marketing": "VIP marketing",
    "tech.snowmaking_1": "Efficient snow cannons I",
    "tech.snowmaking_1.desc": "New nozzles use 15 % less energy.",
    "tech.snowmaking_2": "Fan guns II",
    "tech.snowmaking_2.desc": "−30 % energy, +15 % snow output, works from −1 °C.",
    "tech.snowmaking_3": "Smart snowmaking III",
    "tech.snowmaking_3.desc": "Sensors and forecasts: −45 % energy, +35 % snow, slower melting.",
    "tech.grooming_1": "Faster snowcats I",
    "tech.grooming_1.desc": "Stronger engines: snowcats groom 20 % more pistes per night.",
    "tech.grooming_2": "Winch snowcats II",
    "tech.grooming_2.desc": "Winches allow grooming of steep black runs; pistes wear more slowly.",
    "tech.grooming_3": "GPS snow depth III",
    "tech.grooming_3.desc": "Precise snow depth measurement: +80 % speed, −20 % upkeep.",
    "tech.comfort_1": "Heated seats I",
    "tech.comfort_1.desc": "Unlocks the heated six-seater and improves chairlift comfort.",
    "tech.comfort_2": "Weather bubbles II",
    "tech.comfort_2.desc": "Bubbles shield riders from the wind: more guests even in the cold.",
    "tech.comfort_3": "Wind-resistant lifts III",
    "tech.comfort_3.desc": "Lifts keep running in stronger winds and are 10 % faster.",
    "tech.ticketing_1": "Automatic ticket machines I",
    "tech.ticketing_1.desc": "Self-service machines: +40 % throughput, more patient guests.",
    "tech.ticketing_2": "RFID gates II",
    "tech.ticketing_2.desc": "Contactless gates and dynamic pricing. Fewer ticket staff needed.",
    "tech.ticketing_3": "Mobile app III",
    "tech.ticketing_3.desc": "In-app purchases: shorter queues, higher spending and +15 % offline earnings.",
    "tech.marketing_1": "Luxury tourism I",
    "tech.marketing_1.desc": "Unlocks the wellness hotel and boosts the share of wealthy guests.",
    "tech.marketing_2": "VIP network II",
    "tech.marketing_2.desc": "Unlocks the VIP heliport. VIP guests accept higher prices.",
    "tech.marketing_3": "Global brand III",
    "tech.marketing_3.desc": "Your resort becomes world-famous: +12 % demand, unlocks the World Cup race.",

    "fin.today": "Today",
    "fin.profit": "profit",
    "fin.season": "Season",
    "fin.revenue": "revenue",
    "fin.value": "Value",
    "fin.resort": "of resort",
    "fin.chart": "Revenue and expenses (last 14 days)",
    "fin.in": "revenue",
    "fin.out": "expenses",
    "fin.breakdown": "Breakdown",
    "fin.tickets": "Tickets",
    "fin.food": "Food & drink",
    "fin.parking": "Parking",
    "fin.rentals": "Rental & school",
    "fin.vip": "VIP helicopter",
    "fin.hotel": "Hotel",
    "fin.wages": "Wages",
    "fin.energy": "Energy & snowmaking",
    "fin.maintenance": "Maintenance",
    "fin.interest": "Interest",
    "fin.loans": "Loans",
    "fin.repay": "Repay",
    "fin.debt": "Debt",
    "fin.loanTaken": "Loan of {amount} approved.",
    "fin.repaid": "Debt repaid.",
    "fin.bankrupt": "Warning: your balance is negative!",

    "map.hint": "Choose a resort: the game loads real elevation, satellite imagery and routes from OpenStreetMap. Offline, a procedural mountain is generated.",
    "map.travel": "Travel",
    "map.unlock": "Unlock ({cost})",
    "map.current": "Current resort",
    "map.requiresLevel": "Requires level {level}",
    "map.chapter": "Chapter {no}",
    "map.vertical": "Vertical drop",
    "map.peaks": "Peaks",
    "map.pistes": "Famous pistes",
    "map.carFree": "Car-free",
    "map.glacier": "Glacier",
    "map.loading": "Loading {name} …",

    "story.chapter": "Chapter {no}",
    "story.goals": "Goals",
    "story.reward": "Reward",
    "story.complete": "Chapter complete!",
    "story.continue": "Continue",
    "story.freePlay": "Free play",
    "goal.lifts": "Build {target} lifts",
    "goal.lift": "Build {target}× {name}",
    "goal.slopes": "Build {target} pistes",
    "goal.slopeType": "Build {target} {name} pistes",
    "goal.slopeLengthKm": "Reach {target} km of pistes",
    "goal.slopeQuality": "Snow quality at least {target} %",
    "goal.guestsDay": "{target} guests in a single day",
    "goal.building": "Build {target}× {name}",
    "goal.equipment": "Place {target}× {name}",
    "goal.queueMax": "Longest queue under {target} min",
    "goal.satisfaction": "Satisfaction at least {target} %",
    "goal.rating": "Rating {target} ★",
    "goal.skiRun": "Ski {piste} – medal: {medal}",
    "goal.sector": "Unlock the {name} sector",
    "goal.nightSkiing": "Open night skiing",
    "goal.research": "Research: {name}",
    "goal.capacityPerHour": "Lift capacity of {target} p/h",
    "goal.campaign": "Run the campaign: {name}",
    "goal.trickScore": "{target} trick points in one run",
    "goal.liftsToSummit": "{target} lifts reaching the summit",
    "goal.vipFlightsDay": "{target} VIP flights in a single day",
    "goal.resortValue": "Resort value of {target}",
    "medal.gold": "gold",
    "medal.silver": "silver",
    "medal.bronze": "bronze",

    "vip.arriving": "VIP helicopter landing on the summit!",
    "vip.departed": "A VIP guest paid {amount} for a summit flight.",
    "vip.noPad": "VIP guests are waiting – build a heliport.",
    "vip.weather": "VIP flights cancelled due to weather.",
    "vip.flightsToday": "VIP flights today",

    "guest.beginner": "Beginner",
    "guest.family": "Family",
    "guest.intermediate": "Intermediate",
    "guest.expert": "Expert",
    "guest.freerider": "Freerider",
    "guest.vip": "VIP guest",
    "guest.thought.queue": "This queue is too long!",
    "guest.thought.hungry": "I'm hungry – where's a hut?",
    "guest.thought.noSlope": "No pistes for my level.",
    "guest.thought.great": "Great skiing!",
    "guest.thought.parking": "No free parking space.",
    "guest.thought.icy": "The piste is icy.",
    "guest.thought.party": "Après-ski time!",

    "offline.title": "Welcome back!",
    "offline.while": "While you were away",
    "offline.earned": "your resort earned:",
    "offline.guests": "Guests",
    "offline.rides": "Rides",
    "offline.collect": "Collect",
    "offline.collect2x": "Collect ×2",
    "offline.cooldown": "×2 available again in {time}",
    "offline.capped": "Capped at {hours} h.",
    "offline.hotelIncome": "Of which hotel: {amount}",

    "ski.rewind": "Rewind",
    "ski.zoom": "Camera distance",
    "ski.map": "Map",
    "ski.goal": "Pass all the gates",
    "ski.gold": "Gold",
    "ski.missed": "Missed {n}/3",
    "ski.failed": "Failed",
    "ski.failHint": "Three missed gates. Try again.",
    "ski.enterGate": "Ski through",
    "ski.liftHold": "Hold to ride faster",
    "ski.ungroomed": "ungroomed",
    "ski.continue": "Continue",
    "ski.k.slalom": "Slalom",
    "ski.k.gs": "Giant slalom",
    "ski.k.downhill": "Downhill",
    "ski.c.turn": "Turn",
    "ski.c.turn.t": "Hold the left or right side of the screen",
    "ski.c.turn.k": "Hold ← or →",
    "ski.c.brake": "Brake",
    "ski.c.brake.t": "Hold both sides",
    "ski.c.brake.k": "Hold ↓",
    "ski.c.jump": "Jump",
    "ski.c.jump.t": "Swipe up",
    "ski.c.jump.k": "Hold and release Space",
    "ski.enter": "Ski!",
    "ski.exit": "Back to building",
    "ski.gates": "Gates",
    "ski.score": "Score",
    "ski.gradient": "gradient",
    "ski.brake": "Brake",
    "ski.tuck": "Tuck",
    "ski.jump": "Jump",
    "ski.keys": "A/D or ←/→ turn · W tuck · S brake · hold and release Space to jump · C camera · Esc exit",
    "ski.chooseStart": "Choose a start: a lift's top station",
    "ski.cam0": "Camera: from above",
    "ski.cam1": "Camera: close",
    "ski.cam2": "Camera: goggles",
    "ski.free": "Free ride",
    "ski.freeHint": "The whole mountain, no gates. Take a lift at its bottom station.",
    "ski.race": "Race",
    "ski.noSlopes": "Build a piste and a lift first.",
    "ski.ready": "Ready …",
    "ski.go": "Go!",
    "ski.finish": "Finish!",
    "ski.crash": "Crash!",
    "ski.missedGate": "Missed gate +{sec} s",
    "ski.newRecord": "New piste record!",
    "ski.result": "Result",
    "ski.time": "Time",
    "ski.topSpeed": "Top speed",
    "ski.airtime": "Airtime",
    "ski.tricks": "Tricks",
    "ski.retry": "Retry",
    "ski.rideLift": "Take the lift up",
    "ski.combo": "Combo ×{n}",
    "trick.grab": "Grab",
    "trick.spin360": "360",
    "trick.spin540": "540",
    "trick.spin720": "720",
    "trick.backflip": "Backflip",
    "trick.frontflip": "Frontflip",
    "trick.rail": "Rail slide",
    "trick.carve": "Carving",
    "trick.nearMiss": "Near miss!",
    "trick.gate": "Gate",
    "trick.perfectLanding": "Perfect landing",

    "toast.saved": "Game saved.",
    "toast.parkingFull": "The car park is full – guests are turning away!",
    "toast.queueLong": "Queue at {lift}: {min} min",
    "toast.snowLow": "Not enough snow on {slope}.",
    "toast.record": "New attendance record: {n} guests!",
    "toast.ratingUp": "Resort rating: {stars} ★",
    "toast.seasonEnd": "End of season! Profit: {amount}",
    "toast.groomed": "Snowcats groomed {km} km of pistes.",

    "settings.title": "Settings",
    "settings.quality": "Graphics quality",
    "settings.terrainRes": "Terrain detail", "ski.brakeBtn": "Brake", "tr.128": "Low", "tr.256": "Medium", "tr.384": "High", "tr.512": "Highest",
    "settings.shadows": "Realistic shadows",
    "settings.bloom": "Snow glare",
    "settings.ssao": "Soft shadows in corners",
    "settings.snowfall": "Falling snow",
    "settings.realData": "Real terrain and satellite image",
    "settings.sound": "Sound & music",
    "settings.haptics": "Vibration", "settings.assist": "Steering help in the tuck",
    "settings.volume": "Volume",
    "settings.fps": "FPS",
    "settings.save": "Save game",
    "settings.reset": "New game",
    "settings.resetConfirm": "Really start a new game? All progress will be lost.",
    "q.auto": "Automatic",
    "q.low": "Low, saves battery",
    "q.medium": "Medium",
    "q.high": "High",
    "q.ultra": "Highest",

    "common.yes": "Yes",
    "common.no": "No",
    "common.ok": "OK",
    "common.close": "Close",
    "common.back": "Back",
    "common.free": "Free",
    "common.locked": "Locked",
    "common.new": "New"
  },

  /* ================================================================ DE */
  de: {
    "lang.name": "Deutsch",

    "loader.tagline": "Bau den Berg. Dann fahr ihn ab.",
    "loader.init": "3D-Engine wird gestartet …",
    "loader.offline": "Ohne Internet (nur prozedural)",
    "loader.terrain": "Gelände wird geladen …",
    "loader.imagery": "Satellitentextur wird geladen …",
    "loader.osm": "Pisten und Lifte aus OpenStreetMap werden geladen …",
    "loader.procedural": "Prozeduraler Berg wird erzeugt …",
    "loader.trees": "Fichten werden gepflanzt …",
    "loader.world": "Lifte, Hütten und Parkplatz werden aufgebaut …",
    "loader.ready": "Bereit!",
    "loader.tapToStart": "Tippen zum Starten",
    "src.dem": "Gelände (AWS Terrarium DEM)",
    "src.imagery": "Satellitentextur (Esri World Imagery)",
    "src.osm": "Pisten & Lifte (OpenStreetMap Overpass)",
    "src.procedural": "Prozedurales Ersatzgelände",
    "src.waiting": "wartet",
    "src.standby": "bereit",
    "src.loading": "lädt …",
    "src.ok": "geladen",
    "src.fail": "nicht erreichbar",
    "src.active": "aktiv",
    "src.skipped": "übersprungen",

    "err.webglTitle": "WebGL nicht verfügbar",
    "err.webglText": "Dein Gerät oder Browser unterstützt kein hardwarebeschleunigtes 3D. Versuche die neueste Version von Chrome, Edge, Firefox oder Safari und aktiviere die Hardwarebeschleunigung.",
    "err.network": "Verbindung fehlgeschlagen – prozedurales Gelände wird verwendet.",
    "err.saveFailed": "Speichern fehlgeschlagen.",
    "err.loadFailed": "Der Spielstand konnte nicht geladen werden.",

    "hud.level": "Stufe",
    "hud.guests": "Gäste",
    "hud.satisfaction": "Zufriedenheit",
    "hud.day": "Tag",
    "hud.pause": "Pause",
    "hud.resume": "Weiter",
    "hud.speed": "Simulationsgeschwindigkeit",
    "hud.closed": "Geschlossen",
    "hud.night": "Nachtskilauf",
    "hud.perMin": "/Min.",
    "hud.levelUp": "Stufe {level} erreicht!",

    "weather.sunny": "Sonnig",
    "weather.cloudy": "Bewölkt",
    "weather.snowfall": "Schneefall",
    "weather.powder": "Pulvertag!",
    "weather.storm": "Schneesturm",
    "weather.foehn": "Föhn", "weather.windy": "Windig", "weather.fog": "Nebel", "weather.spring": "Frühlingssonne",
    "weather.windStop": "Starker Wind – {lift} gestoppt",

    "cam.orbit": "Orbit-Kamera",
    "cam.top": "Draufsicht",
    "cam.daynight": "Tag / Nacht",
    "cam.layer": "Satellit / stilisiertes Gelände",
    "cam.plan": "Pistenplan und Namen",
    "cam.follow": "Einem Gast folgen",

    "tab.lifts": "Lifte",
    "tab.slopes": "Pisten",
    "tab.sectors": "Sektoren",
    "tab.manage": "Verwaltung",
    "tab.research": "Forschung",
    "tab.finance": "Finanzen",
    "tab.map": "Alpen",

    "unit.perHour": "P./h",
    "unit.min": "Min.",
    "unit.m": "m",
    "unit.km": "km",
    "unit.kmh": "km/h",
    "unit.perDay": "/Tag",
    "unit.seats": "Plätze",
    "unit.beds": "Betten",
    "unit.cars": "Autos",
    "unit.days": "Tage",
    "unit.sec": "s",

    "filter.all": "Alle",
    "filter.surface": "Schlepplifte",
    "filter.chair": "Sessellifte",
    "filter.gondola": "Gondeln",
    "filter.heli": "VIP",

    "lifts.capacity": "Kapazität",
    "lifts.queue": "Ø Wartezeit",
    "lifts.count": "Lifte",
    "lifts.build": "Lift bauen",
    "lifts.existing": "Deine Lifte",
    "lifts.empty": "Noch keine Lifte. Wähle oben einen Typ und markiere am Berg die Tal- und Bergstation.",
    "lift.chair1": "Einersessellift",
    "lift.chair1.desc": "Ein Relikt aus den Anfangsjahren. Langsam und kalt.",
    "lift.chair8h": "Achtersesselbahn",
    "lift.chair8h.desc": "Spitzenklasse: beheizte Sitze, Haube und höchste Kapazität.",
    "lift.gondola6": "Gondelbahn (6 Personen)",
    "lift.gondola6.desc": "Die alte Gondel. Zuverlässig, aber am Wochenende zu klein.",
    "lift.tbar": "Ankerlift",
    "lift.tbar.desc": "Günstig und zuverlässig. Ideal für kurze Anfänger- und Parkpisten, aber Anfänger tun sich damit schwer.",
    "lift.chair2": "Zweiersessellift",
    "lift.chair2.desc": "Ein klassischer fix geklemmter Sessellift. Langsam, aber anfängerfreundlich und günstig im Unterhalt.",
    "lift.chair4d": "Kuppelbare Vierersesselbahn",
    "lift.chair4d.desc": "Bremst in den Stationen ab und beschleunigt auf der Strecke auf 5 m/s. Das Rückgrat jedes modernen Skigebiets.",
    "lift.chair6h": "Beheizte Sechsersesselbahn",
    "lift.chair6h.desc": "Sitzheizung und Wetterschutzhaube. Höchster Komfort und hohe Kapazität auch bei Kälte.",
    "lift.gondola": "Moderne Gondelbahn (10 Personen)",
    "lift.gondola.desc": "Geschlossene 8er-Kabinen. Befördert auch Fußgänger zu Hütten und Terrassen und meistert lange Strecken und Wind.",
    "lift.length": "Länge",
    "lift.vertical": "Höhenunterschied",
    "lift.speed": "Geschwindigkeit",
    "lift.rideTime": "Fahrzeit",
    "lift.queueNow": "Wartezeit jetzt",
    "lift.ridesToday": "Fahrten heute",
    "lift.comfort": "Komfort",
    "lift.status.running": "In Betrieb",
    "lift.status.stopped": "Gestoppt",
    "lift.status.wind": "Gestoppt (Wind)",
    "lift.status.building": "Im Bau",
    "lift.status.broken": "Störung",
    "lift.tooLong": "Strecke zu lang für diesen Typ (max. {max} m).",
    "lift.tooSteep": "Strecke zu steil für diesen Typ.",
    "lift.upgrade": "Aufrüsten zu {type}",
    "lift.locked": "Erfordert Stufe {level}",
    "lift.lockedResearch": "Erfordert Forschung: {tech}",

    "slopes.length": "Pistenlänge",
    "slopes.quality": "Schneequalität",
    "slopes.count": "Pisten",
    "slopes.draw": "Piste zeichnen",
    "slopes.equipment": "Pistenausstattung",
    "slopes.existing": "Deine Pisten",
    "slopes.empty": "Wähle eine Schwierigkeit und zeichne die Strecke mit Finger oder Maus von einer Bergstation talwärts.",
    "slopes.groomed": "Präpariert",
    "slopes.ungroomed": "Unpräpariert",
    "slopes.closed": "Geschlossen (zu wenig Schnee)",
    "slopes.skiIt": "Diese Piste fahren",
    "slopes.bestTime": "Bestzeit",
    "slopes.gradeWarn": "{grade} % Gefälle passt nicht zur Schwierigkeit – die Piste wird als {diff} markiert.",
    "diff.green": "Anfänger",
    "diff.blue": "Blau",
    "diff.red": "Rot",
    "diff.black": "Schwarz",
    "diff.freeride": "Freeride",
    "diff.park": "Snowpark",
    "diff.slalom": "Slalom",
    "equip.groomer": "Pistenraupe",
    "equip.groomer.desc": "Präpariert nachts die Pisten und hinterlässt den typischen Cord. Besserer Schnee = zufriedenere Gäste.",
    "equip.cannon": "Schneekanone",
    "equip.cannon.desc": "Beschneit unter −2 °C. Die Rettung in trockenen Wintern.",
    "equip.lights": "Flutlicht",
    "equip.lights.desc": "Ermöglicht Nachtskilauf und zaubert Reflexe auf den Schnee.",
    "equip.kicker": "Schanze",
    "equip.kicker.desc": "Eine Sprungrampe für Sprünge und Tricks im 3D-Skifahren. Freerider lieben sie.",

    "sectors.title": "Bergsektoren",
    "sectors.buildings": "Gebäude",
    "sector.valley": "Tal",
    "sector.valleyDesc": "Parkplatz, Kassen, Skischule",
    "sector.mid": "Mittelstation",
    "sector.midDesc": "Rote Pisten, Waldabfahrten, Hütten",
    "sector.summit": "Gipfel",
    "sector.summitDesc": "Schwarze Pisten, Panoramarestaurant",
    "sector.glacier": "Gletscher",
    "sector.glacierDesc": "Ganzjahresskilauf, Heliport, Freeride",
    "sector.unlock": "Freischalten für {cost}",
    "sector.unlocked": "Sektor {name} freigeschaltet!",
    "sector.noGlacier": "Dieses Skigebiet hat keinen Gletscher.",
    "state.open": "Geöffnet",
    "state.closed": "Geschlossen",
    "state.locked": "Gesperrt",

    "bld.hut": "Berghütte",
    "bld.hut.desc": "Eine warme Mahlzeit an der Piste oder an der Bergstation. Gäste tanken auf und bleiben länger am Berg.",
    "bld.rental": "Verleih & Service",
    "bld.rental.desc": "Verleih von Ski, Boards und Helmen sowie Kantenschliff. Unverzichtbar für Anfänger und Familien.",
    "bld.apres": "Après-Ski-Bar",
    "bld.apres.desc": "Musik, Glühwein und Tanzen in Skischuhen. Am Nachmittag die größte Einnahmequelle am Berg.",
    "bld.terrace": "Aussichtsterrasse / Snowpark",
    "bld.terrace.desc": "Wähle eine Variante: Aussichtsterrasse für Fotos und Fußgänger oder Snowpark mit Rampen für Tricks.",
    "bld.terrace.viewpoint": "Aussichtsterrasse",
    "bld.terrace.viewpoint.desc": "Eine Glasplattform mit Fernrohren. Lockt auch Nicht-Skifahrer an, die mit der Gondel kommen.",
    "bld.terrace.snowpark": "Snowpark",
    "bld.terrace.snowpark.desc": "Kicker, Rails, Boxen und Halfpipe. Ein Trick-Spielplatz im 3D-Skifahren.",
    "bld.wellness": "Wellnesshotel",
    "bld.wellness.desc": "Ein Luxushotel mit Spa und Pool. Gäste bleiben mehrere Tage – Einnahmen auch, wenn du nicht spielst.",
    "bld.heliport": "VIP-Heliport",
    "bld.heliport.desc": "Ein Tal- und ein Berg-Helipad. Der Helikopter fliegt VIP-Gäste gegen Aufpreis auf den Gipfel.",
    "bld.heliport.pair": "Platziere das zweite Helipad (Tal ↔ Gipfel).",
    "bld.parking": "Parkplatz",
    "bld.parking.desc": "Mehr Stellplätze = mehr Gäste. Ein voller Parkplatz ist das erste Zeichen, dass du erweitern musst.",
    "bld.tickets": "Kassa",
    "bld.tickets.desc": "Schnellerer Ticketverkauf verkürzt die Schlangen bei der Ankunft.",
    "bld.level": "Stufe {level}",
    "bld.upgrade": "Ausbauen ({cost})",
    "bld.maxLevel": "Höchste Stufe",
    "bld.occupancy": "Auslastung",
    "bld.income": "Einnahmen heute",
    "bld.placement.valley": "Tal",
    "bld.placement.station": "An einer Station",
    "bld.placement.slope": "An der Piste",
    "bld.placement.summit": "Am Gipfel",
    "bld.badPlacement": "Das kannst du hier nicht bauen. Erlaubt: {where}.",
    "bld.tooSteep": "Das Gelände ist zu steil zum Bauen.",
    "bld.carFree": "Dieses Skigebiet ist autofrei – Parkplätze sind nicht möglich.",

    "build.hintLift": "Tippe die Talstation an, dann die Bergstation.",
    "build.hintSlope": "Zeichne die Strecke talwärts. Finger anheben zum Beenden.",
    "build.hintBuilding": "Tippe auf einen Platz zum Bauen. Bei Bedarf drehen.",
    "build.cost": "Kosten",
    "build.confirm": "Bestätigen",
    "build.cancel": "Abbrechen",
    "build.rotate": "Drehen",
    "build.notEnoughMoney": "Nicht genug Geld (es fehlen {missing}).",
    "build.done": "{name} gebaut!",
    "build.demolish": "Abreißen",
    "build.demolishConfirm": "{name} wirklich abreißen? Du erhältst {refund} zurück.",
    "build.sectorLocked": "Dieser Sektor ist noch nicht freigeschaltet.",

    "manage.pricing": "Ticketpreise",
    "manage.dayPass": "Tageskarte",
    "manage.vipPass": "VIP-Heli-Transfer",
    "manage.demand": "Nachfrage",
    "manage.staff": "Personal",
    "manage.operations": "Betrieb",
    "manage.marketing": "Marketing",
    "demand.veryHigh": "sehr hoch",
    "demand.high": "hoch",
    "demand.normal": "normal",
    "demand.low": "niedrig",
    "demand.veryLow": "sehr niedrig",
    "staff.operators": "Liftpersonal",
    "staff.groomers": "Pistenraupenfahrer",
    "staff.patrol": "Pistenrettung",
    "staff.instructors": "Skilehrer",
    "staff.service": "Gastronomiepersonal",
    "staff.short": "Zu wenig Personal: {role}",
    "ops.snowmaking": "Technische Beschneiung",
    "ops.night": "Nachtskilauf (18:00–22:00)",
    "ops.grooming": "Nächtliche Pistenpräparierung",
    "ops.music": "Musik in den Après-Ski-Bars",
    "mkt.local": "Lokalradio",
    "mkt.social": "Soziale Medien",
    "mkt.tv": "TV-Spot im DACH-Raum",
    "mkt.worldcup": "Weltcuprennen",
    "mkt.active": "Kampagne {name} läuft noch {days} Tage.",
    "mkt.needBlack": "Für ein Rennen brauchst du mindestens eine schwarze Piste.",

    "research.points": "Forschungspunkte",
    "research.active": "Läuft",
    "research.none": "Keine aktive Forschung",
    "research.start": "Starten ({cost})",
    "research.done": "Forschung abgeschlossen: {name}",
    "research.busy": "Es kann immer nur ein Projekt erforscht werden.",
    "research.requires": "Erfordert: {req}",
    "research.remaining": "Noch {time}",
    "research.lifts": "Lifte",
    "research.snow": "Schnee & Pisten",
    "research.guests": "Gäste",
    "research.branch.snowmaking": "Beschneiung",
    "research.branch.grooming": "Pistenraupen",
    "research.branch.comfort": "Komfort",
    "research.branch.ticketing": "Kassen",
    "research.branch.marketing": "VIP-Marketing",
    "tech.snowmaking_1": "Sparsame Schneekanonen I",
    "tech.snowmaking_1.desc": "Neue Düsen verbrauchen 15 % weniger Energie.",
    "tech.snowmaking_2": "Propellerkanonen II",
    "tech.snowmaking_2.desc": "−30 % Energie, +15 % Schnee und Betrieb schon ab −1 °C.",
    "tech.snowmaking_3": "Intelligente Beschneiung III",
    "tech.snowmaking_3.desc": "Sensoren und Wetterprognose: −45 % Energie, +35 % Schnee, langsameres Schmelzen.",
    "tech.grooming_1": "Schnellere Pistenraupen I",
    "tech.grooming_1.desc": "Stärkere Motoren: Pistenraupen präparieren 20 % mehr Pisten pro Nacht.",
    "tech.grooming_2": "Windenraupen II",
    "tech.grooming_2.desc": "Seilwinden ermöglichen das Präparieren steiler schwarzer Pisten; Pisten verschleißen langsamer.",
    "tech.grooming_3": "GPS-Schneehöhenmessung III",
    "tech.grooming_3.desc": "Präzise Schneehöhenmessung: +80 % Tempo, −20 % Unterhaltskosten.",
    "tech.comfort_1": "Sitzheizung I",
    "tech.comfort_1.desc": "Schaltet die beheizte Sechsersesselbahn frei und erhöht den Sessellift-Komfort.",
    "tech.comfort_2": "Wetterschutzhauben II",
    "tech.comfort_2.desc": "Hauben schützen vor Wind: mehr Gäste auch bei Kälte.",
    "tech.comfort_3": "Windresistente Lifte III",
    "tech.comfort_3.desc": "Lifte laufen auch bei stärkerem Wind und sind 10 % schneller.",
    "tech.ticketing_1": "Ticketautomaten I",
    "tech.ticketing_1.desc": "Selbstbedienungsautomaten: +40 % Durchsatz, geduldigere Gäste.",
    "tech.ticketing_2": "RFID-Drehkreuze II",
    "tech.ticketing_2.desc": "Kontaktlose Drehkreuze und dynamische Preise. Weniger Kassenpersonal nötig.",
    "tech.ticketing_3": "Mobile App III",
    "tech.ticketing_3.desc": "Kauf per App: kürzere Schlangen, höhere Ausgaben und +15 % Offline-Einnahmen.",
    "tech.marketing_1": "Luxustourismus I",
    "tech.marketing_1.desc": "Schaltet das Wellnesshotel frei und erhöht den Anteil wohlhabender Gäste.",
    "tech.marketing_2": "VIP-Netzwerk II",
    "tech.marketing_2.desc": "Schaltet den VIP-Heliport frei. VIP-Gäste akzeptieren höhere Preise.",
    "tech.marketing_3": "Globale Marke III",
    "tech.marketing_3.desc": "Dein Skigebiet wird weltberühmt: +12 % Nachfrage, schaltet das Weltcuprennen frei.",

    "fin.today": "Heute",
    "fin.profit": "Gewinn",
    "fin.season": "Saison",
    "fin.revenue": "Einnahmen",
    "fin.value": "Wert",
    "fin.resort": "des Skigebiets",
    "fin.chart": "Einnahmen und Ausgaben (letzte 14 Tage)",
    "fin.in": "Einnahmen",
    "fin.out": "Ausgaben",
    "fin.breakdown": "Aufschlüsselung",
    "fin.tickets": "Tickets",
    "fin.food": "Gastronomie",
    "fin.parking": "Parken",
    "fin.rentals": "Verleih & Skischule",
    "fin.vip": "VIP-Helikopter",
    "fin.hotel": "Hotel",
    "fin.wages": "Löhne",
    "fin.energy": "Energie & Beschneiung",
    "fin.maintenance": "Instandhaltung",
    "fin.interest": "Zinsen",
    "fin.loans": "Kredite",
    "fin.repay": "Tilgen",
    "fin.debt": "Schulden",
    "fin.loanTaken": "Kredit über {amount} genehmigt.",
    "fin.repaid": "Schulden getilgt.",
    "fin.bankrupt": "Achtung: Dein Kontostand ist negativ!",

    "map.hint": "Wähle ein Skigebiet: Das Spiel lädt echte Höhendaten, Satellitenbilder und Strecken aus OpenStreetMap. Offline wird ein prozeduraler Berg erzeugt.",
    "map.travel": "Reisen",
    "map.unlock": "Freischalten ({cost})",
    "map.current": "Aktuelles Skigebiet",
    "map.requiresLevel": "Erfordert Stufe {level}",
    "map.chapter": "Kapitel {no}",
    "map.vertical": "Höhenunterschied",
    "map.peaks": "Gipfel",
    "map.pistes": "Berühmte Pisten",
    "map.carFree": "Autofrei",
    "map.glacier": "Gletscher",
    "map.loading": "{name} wird geladen …",

    "story.chapter": "Kapitel {no}",
    "story.goals": "Ziele",
    "story.reward": "Belohnung",
    "story.complete": "Kapitel abgeschlossen!",
    "story.continue": "Weiter",
    "story.freePlay": "Freies Spiel",
    "goal.lifts": "Baue {target} Lifte",
    "goal.lift": "Baue {target}× {name}",
    "goal.slopes": "Baue {target} Pisten",
    "goal.slopeType": "Baue {target} Pisten vom Typ {name}",
    "goal.slopeLengthKm": "Erreiche {target} km Pisten",
    "goal.slopeQuality": "Schneequalität mindestens {target} %",
    "goal.guestsDay": "{target} Gäste an einem Tag",
    "goal.building": "Baue {target}× {name}",
    "goal.equipment": "Stelle {target}× {name} auf",
    "goal.queueMax": "Längste Wartezeit unter {target} Min.",
    "goal.satisfaction": "Zufriedenheit mindestens {target} %",
    "goal.rating": "Bewertung {target} ★",
    "goal.skiRun": "Fahre {piste} – Medaille: {medal}",
    "goal.sector": "Schalte den Sektor {name} frei",
    "goal.nightSkiing": "Öffne den Nachtskilauf",
    "goal.research": "Erforsche: {name}",
    "goal.capacityPerHour": "Liftkapazität von {target} P./h",
    "goal.campaign": "Führe die Kampagne durch: {name}",
    "goal.trickScore": "{target} Trickpunkte in einer Abfahrt",
    "goal.liftsToSummit": "{target} Lifte bis zum Gipfel",
    "goal.vipFlightsDay": "{target} VIP-Flüge an einem Tag",
    "goal.resortValue": "Skigebietswert von {target}",
    "medal.gold": "Gold",
    "medal.silver": "Silber",
    "medal.bronze": "Bronze",

    "vip.arriving": "VIP-Helikopter landet am Gipfel!",
    "vip.departed": "Ein VIP-Gast hat {amount} für einen Gipfelflug bezahlt.",
    "vip.noPad": "VIP-Gäste warten – baue einen Heliport.",
    "vip.weather": "VIP-Flüge wegen Wetter abgesagt.",
    "vip.flightsToday": "VIP-Flüge heute",

    "guest.beginner": "Anfänger",
    "guest.family": "Familie",
    "guest.intermediate": "Fortgeschrittener",
    "guest.expert": "Experte",
    "guest.freerider": "Freerider",
    "guest.vip": "VIP-Gast",
    "guest.thought.queue": "Die Schlange ist zu lang!",
    "guest.thought.hungry": "Ich habe Hunger – wo ist eine Hütte?",
    "guest.thought.noSlope": "Keine Pisten für mein Können.",
    "guest.thought.great": "Super Skitag!",
    "guest.thought.parking": "Kein freier Parkplatz.",
    "guest.thought.icy": "Die Piste ist eisig.",
    "guest.thought.party": "Ab zum Après-Ski!",

    "offline.title": "Willkommen zurück!",
    "offline.while": "Während du weg warst",
    "offline.earned": "hat dein Skigebiet verdient:",
    "offline.guests": "Gäste",
    "offline.rides": "Fahrten",
    "offline.collect": "Einsammeln",
    "offline.collect2x": "×2 einsammeln",
    "offline.cooldown": "×2 wieder verfügbar in {time}",
    "offline.capped": "Maximal {hours} h abgerechnet.",
    "offline.hotelIncome": "Davon Hotel: {amount}",

    "ski.rewind": "Zurückspulen",
    "ski.zoom": "Kameraabstand",
    "ski.map": "Karte",
    "ski.goal": "Durchfahre alle Tore",
    "ski.gold": "Gold",
    "ski.missed": "Verpasst {n}/3",
    "ski.failed": "Nicht geschafft",
    "ski.failHint": "Drei verpasste Tore. Versuch es noch einmal.",
    "ski.enterGate": "Hindurchfahren",
    "ski.liftHold": "Halten für schnellere Fahrt",
    "ski.ungroomed": "unpräpariert",
    "ski.continue": "Weiter",
    "ski.k.slalom": "Slalom",
    "ski.k.gs": "Riesenslalom",
    "ski.k.downhill": "Abfahrt",
    "ski.c.turn": "Lenken",
    "ski.c.turn.t": "Halte die linke oder rechte Seite",
    "ski.c.turn.k": "Halte ← oder →",
    "ski.c.brake": "Bremsen",
    "ski.c.brake.t": "Halte beide Seiten",
    "ski.c.brake.k": "Halte ↓",
    "ski.c.jump": "Springen",
    "ski.c.jump.t": "Wische nach oben",
    "ski.c.jump.k": "Leertaste halten und loslassen",
    "ski.enter": "Ski fahren!",
    "ski.exit": "Zurück zum Bauen",
    "ski.gates": "Tore",
    "ski.score": "Punkte",
    "ski.gradient": "Gefälle",
    "ski.brake": "Bremsen",
    "ski.tuck": "Hocke",
    "ski.jump": "Sprung",
    "ski.keys": "A/D oder ←/→ lenken · W Hocke · S bremsen · Leertaste halten und loslassen zum Springen · C Kamera · Esc beenden",
    "ski.chooseStart": "Wähle einen Start: Bergstation eines Lifts",
    "ski.cam0": "Kamera: von oben",
    "ski.cam1": "Kamera: nah",
    "ski.cam2": "Kamera: Skibrille",
    "ski.free": "Freie Fahrt",
    "ski.freeHint": "Der ganze Berg, ohne Tore. Nimm an der Talstation den Lift.",
    "ski.race": "Rennen",
    "ski.noSlopes": "Baue zuerst eine Piste und einen Lift.",
    "ski.ready": "Bereit …",
    "ski.go": "Los!",
    "ski.finish": "Ziel!",
    "ski.crash": "Sturz!",
    "ski.missedGate": "Tor verpasst +{sec} s",
    "ski.newRecord": "Neuer Pistenrekord!",
    "ski.result": "Ergebnis",
    "ski.time": "Zeit",
    "ski.topSpeed": "Höchstgeschwindigkeit",
    "ski.airtime": "Flugzeit",
    "ski.tricks": "Tricks",
    "ski.retry": "Nochmal",
    "ski.rideLift": "Mit dem Lift hinauf",
    "ski.combo": "Kombo ×{n}",
    "trick.grab": "Grab",
    "trick.spin360": "360",
    "trick.spin540": "540",
    "trick.spin720": "720",
    "trick.backflip": "Backflip",
    "trick.frontflip": "Frontflip",
    "trick.rail": "Rail-Slide",
    "trick.carve": "Carving",
    "trick.nearMiss": "Knapp!",
    "trick.gate": "Tor",
    "trick.perfectLanding": "Perfekte Landung",

    "toast.saved": "Spiel gespeichert.",
    "toast.parkingFull": "Der Parkplatz ist voll – Gäste kehren um!",
    "toast.queueLong": "Wartezeit bei {lift}: {min} Min.",
    "toast.snowLow": "Zu wenig Schnee auf {slope}.",
    "toast.record": "Neuer Besucherrekord: {n} Gäste!",
    "toast.ratingUp": "Skigebietsbewertung: {stars} ★",
    "toast.seasonEnd": "Saisonende! Gewinn: {amount}",
    "toast.groomed": "Die Pistenraupen haben {km} km Pisten präpariert.",

    "settings.title": "Einstellungen",
    "settings.quality": "Grafikqualität",
    "settings.terrainRes": "Geländeauflösung", "ski.brakeBtn": "Bremse", "tr.128": "Niedrig", "tr.256": "Mittel", "tr.384": "Hoch", "tr.512": "Höchste",
    "settings.shadows": "Realistische Schatten",
    "settings.bloom": "Bloom (Schneeglanz)",
    "settings.ssao": "Umgebungsverdeckung",
    "settings.snowfall": "Schneefall",
    "settings.realData": "Echte Daten (DEM, Satellit, OSM)",
    "settings.sound": "Ton & Musik",
    "settings.haptics": "Vibration (mobil)", "settings.assist": "Lenkhilfe in der Hocke",
    "settings.volume": "Lautstärke",
    "settings.fps": "FPS",
    "settings.save": "Spiel speichern",
    "settings.reset": "Neues Spiel",
    "settings.resetConfirm": "Wirklich ein neues Spiel starten? Der gesamte Fortschritt geht verloren.",
    "q.auto": "Automatisch",
    "q.low": "Niedrig (Akku)",
    "q.medium": "Mittel",
    "q.high": "Hoch",
    "q.ultra": "Ultra (PBR + alles)",

    "common.yes": "Ja",
    "common.no": "Nein",
    "common.ok": "OK",
    "common.close": "Schließen",
    "common.back": "Zurück",
    "common.free": "Kostenlos",
    "common.locked": "Gesperrt",
    "common.new": "Neu"
  }
};

const LANGUAGES = [
  { id: "sl", label: "SL", name: "Slovenščina", locale: "sl-SI" },
  { id: "en", label: "EN", name: "English", locale: "en-GB" },
  { id: "de", label: "DE", name: "Deutsch", locale: "de-AT" }
];

/* ---------------------------------------------------------------------
   14. i18n POMOČNIKI
   --------------------------------------------------------------------- */
let currentLang = "sl";

function storageGet(key) {
  try { return localStorage.getItem(key); } catch (e) { return null; }
}
function storageSet(key, value) {
  try { localStorage.setItem(key, value); } catch (e) { /* zasebni način */ }
}

/** Začetni jezik: shranjen → jezik brskalnika → SL */
function detectLanguage() {
  const saved = storageGet(GAME.langKey);
  if (saved && I18N[saved]) return saved;
  const nav = (navigator.language || "sl").slice(0, 2).toLowerCase();
  if (nav === "de") return "de";
  if (nav === "sl") return "sl";
  return "sl"; // privzeto slovenščina (tudi za EN brskalnike – igralec preklopi)
}

function getLanguage() {
  return currentLang;
}

function getLocale() {
  const l = LANGUAGES.find((x) => x.id === currentLang);
  return l ? l.locale : "sl-SI";
}

/** Prevod ključa z interpolacijo {spremenljivk}. Rezerva: SL → ključ. */
function t(key, vars) {
  const dict = I18N[currentLang] || I18N.sl;
  let str = dict[key];
  if (str === undefined) str = I18N.sl[key];
  if (str === undefined) return key;
  if (vars) {
    str = str.replace(/\{(\w+)\}/g, (m, name) => (vars[name] !== undefined ? String(vars[name]) : m));
  }
  return str;
}

/** Izbere niz iz večjezičnega objekta {sl, en, de} */
function L(obj) {
  if (obj == null) return "";
  if (typeof obj === "string") return obj;
  return obj[currentLang] || obj.sl || obj.en || "";
}

/** Prevede vse elemente z data-i18n / data-i18n-title / data-i18n-placeholder */
function applyTranslations(root) {
  const scope = root || document;
  scope.querySelectorAll("[data-i18n]").forEach((el) => {
    el.textContent = t(el.getAttribute("data-i18n"));
  });
  scope.querySelectorAll("[data-i18n-title]").forEach((el) => {
    const v = t(el.getAttribute("data-i18n-title"));
    el.setAttribute("title", v);
    el.setAttribute("aria-label", v);
  });
  scope.querySelectorAll("[data-i18n-placeholder]").forEach((el) => {
    el.setAttribute("placeholder", t(el.getAttribute("data-i18n-placeholder")));
  });
}

/** Preklopi jezik, shrani izbiro, prevede DOM in sproži dogodek 'langchange' */
function setLanguage(lang) {
  if (!I18N[lang]) lang = "sl";
  currentLang = lang;
  storageSet(GAME.langKey, lang);
  if (typeof document !== "undefined") {
    document.documentElement.lang = lang;
    applyTranslations(document);
    const label = document.getElementById("langLabel");
    if (label) label.textContent = lang.toUpperCase();
    document.querySelectorAll("[data-lang]").forEach((b) => {
      b.classList.toggle("is-active", b.getAttribute("data-lang") === lang);
    });
    window.dispatchEvent(new CustomEvent("langchange", { detail: { lang } }));
  }
  return lang;
}

/* ---------- oblikovanje števil ---------- */
function fmtNumber(value, digits = 0) {
  return new Intl.NumberFormat(getLocale(), { maximumFractionDigits: digits, minimumFractionDigits: digits }).format(value || 0);
}

/** Denar: "€ 250.000" (SL/DE) ali "€250,000" (EN). compact → "€ 1,2 mio." */
function fmtMoney(value, compact = false) {
  const v = Math.round(value || 0);
  const sign = v < 0 ? "−" : "";
  const abs = Math.abs(v);
  let body;
  if (compact && abs >= 10000) {
    body = new Intl.NumberFormat(getLocale(), { notation: "compact", maximumFractionDigits: abs >= 1e6 ? 2 : 1 }).format(abs);
  } else {
    body = new Intl.NumberFormat(getLocale(), { maximumFractionDigits: 0 }).format(abs);
  }
  return currentLang === "en" ? `${sign}€${body}` : `${sign}€ ${body}`;
}

/** Trajanje v sekundah → "2 h 14 min" / "45 s" */
function fmtDuration(sec) {
  const s = Math.max(0, Math.floor(sec || 0));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  if (h > 0) return `${h} h ${m} min`;
  if (m > 0) return `${m} min ${s % 60} s`;
  return `${s} s`;
}

/** Igralna ura iz deleža dneva (0..1) → "08:30" */
function fmtClock(hourFloat) {
  const h = Math.floor(hourFloat);
  const m = Math.floor((hourFloat - h) * 60);
  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
}

/** Čas spusta → "01:23.45" */
function fmtRaceTime(sec) {
  const m = Math.floor(sec / 60);
  const s = sec - m * 60;
  return `${String(m).padStart(2, "0")}:${s.toFixed(2).padStart(5, "0")}`;
}

/** Besedilo cilja zgodbe */
function goalText(goal) {
  const vars = { target: goal.target };
  if (goal.type === "resortValue") vars.target = fmtMoney(goal.target, true);
  if (goal.id) {
    if (LIFT_TYPES[goal.id]) vars.name = t(LIFT_TYPES[goal.id].nameKey);
    else if (BUILDINGS[goal.id]) vars.name = goal.variant ? t(`bld.terrace.${goal.variant}`) : t(BUILDINGS[goal.id].nameKey);
    else if (EQUIPMENT[goal.id]) vars.name = t(EQUIPMENT[goal.id].nameKey);
    else if (RESEARCH[goal.id]) vars.name = t(RESEARCH[goal.id].nameKey);
    else if (MARKETING[goal.id]) vars.name = t(MARKETING[goal.id].nameKey);
    else if (DIFFICULTIES[goal.id]) vars.name = t(DIFFICULTIES[goal.id].nameKey);
    else {
      const sec = SECTORS.find((s) => s.id === goal.id);
      if (sec) vars.name = t(sec.nameKey);
    }
  }
  if (goal.piste) vars.piste = goal.piste;
  if (goal.medal) vars.medal = t(`medal.${goal.medal}`);
  return t(`goal.${goal.type}`, vars).replace(/\{target\|([^}]*)\}/g, (_, f) => { const w = f.split("|"), n = Math.abs(goal.target) % 100; return n === 1 ? w[0] : n === 2 ? w[1] : n === 3 || n === 4 ? w[2] : w[3]; });
}

/** Preveri, ali so izpolnjene zahteve (raven + raziskava) */
function isUnlocked(def, state) {
  if (!def) return false;
  if (def.minLevel && state.level < def.minLevel) return false;
  if (def.requires && def.requires.research && !(state.research && state.research[def.requires.research])) return false;
  return true;
}

/** Skupni učinki opravljenih raziskav: množilniki se množijo, ostali seštevajo/prepisujejo */
function collectResearchEffects(doneMap) {
  const fx = {};
  Object.keys(doneMap || {}).forEach((id) => {
    const node = RESEARCH[id];
    if (!node || !doneMap[id]) return;
    Object.entries(node.effects).forEach(([k, v]) => {
      if (typeof v === "number" && k.endsWith("Mult")) {
        // znotraj iste veje velja najvišja stopnja (vrednosti niso kumulativne)
        const key = `${k}@${node.branch}`;
        fx[key] = v;
      } else if (typeof v === "number") {
        fx[k] = Math.max(fx[k] || 0, v);
      } else if (typeof v === "boolean") {
        fx[k] = fx[k] || v;
      } else {
        // nizi (npr. unlockLift, unlockBuilding) se zberejo v seznam
        if (!Array.isArray(fx[k])) fx[k] = [];
        fx[k].push(v);
      }
    });
  });
  // združi množilnike iz različnih vej
  const out = {};
  Object.entries(fx).forEach(([k, v]) => {
    if (k.includes("@")) {
      const base = k.split("@")[0];
      out[base] = (out[base] || 1) * v;
    } else {
      out[k] = v;
    }
  });
  return out;
}

setLanguage(detectLanguage());

return { GAME, DATA_SOURCES, OSM_MAP, DIFFICULTIES, LIFT_TYPES, LIFT_ORDER, BUILDINGS, BUILDING_ORDER, INFRASTRUCTURE, EQUIPMENT, SECTORS, STAFF, MARKETING, WEATHER, GUEST_TYPES, RESEARCH_BRANCHES, RESEARCH, TRICKS, SKI, RESORTS, RESORT_BY_ID, ALPS_MAP_BOUNDS, I18N, LANGUAGES, detectLanguage, getLanguage, getLocale, t, L, applyTranslations, setLanguage, fmtNumber, fmtMoney, fmtDuration, fmtClock, fmtRaceTime, goalText, isUnlocked, collectResearchEffects };
})();

