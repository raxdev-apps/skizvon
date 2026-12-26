/* =====================================================================
   RAZMERE NA SNEGU: vreme, temperatura in ura določijo, kako smuči tečejo
   mu = oprijem robnikov, fr = dodatno trenje, sink = pogrez (m), spr = količina
   snega izpod smuči, hurt = trdota ob padcu, t = množilnik časa za zlato
   ===================================================================== */
const SNOW = {
  packed: { mu: 1.04, fr: 0,      sink: 0,     spr: 0.5,  hurt: 1,    t: 1 },
  hard:   { mu: 0.9,  fr: -0.008, sink: 0,     spr: 0.4,  hurt: 1.15, t: 0.97, ice: 0.3 },
  ice:    { mu: 1,    fr: 0,      sink: 0,     spr: 0.3,  hurt: 1.35, t: 1, ice: 1 },
  fresh:  { mu: 0.9,  fr: 0.02,   sink: 0.07,  spr: 1.9,  hurt: 0.6,  t: 1.06, fresh: 1 },
  firn:   { mu: 1.02, fr: -0.004, sink: 0,     spr: 0.6,  hurt: 1.05, t: 0.99, ice: 0.12 },
  wet:    { mu: 0.86, fr: 0.034,  sink: 0.035, spr: 1.25, hurt: 0.8,  t: 1.1, wet: 1 }
};
/** Izbira razmer za vožnjo; null = kot je zdaj na smučišču */
const SNOW_SETS = {
  sun: { wx: "sunny", c: "packed", T: -4 }, fresh: { wx: "snowfall", c: "fresh", T: -5 }, ice: { wx: "windy", c: "ice", T: -9 },
  spring: { wx: "spring", c: "wet", T: 7 }, fog: { wx: "fog", c: "packed", T: -2 }, storm: { wx: "storm", c: "fresh", T: -11 }
};
/** Poledenele zaplate: isti vzorec računa tudi senčilnik snega */
const icePatch = (x, z) => 0.42 + 0.58 * sstep(-0.45, 0.2, Math.sin(x * 0.071 + Math.sin(z * 0.053) * 1.7) * Math.sin(z * 0.083 + Math.sin(x * 0.047) * 1.3));

SkiMode.SETS = SNOW_SETS;
SkiMode.condOf = (sim, y = 1700) => {
  const rs = sim && sim.resortState; if (!rs) return { id: "packed", T: -4, wind: 3 };
  const W = WEATHER[rs.weather.id] || WEATHER.sunny, h = sim.state.hour, T = sim.tempAt(y), late = sim.state.day / GAME.seasonDays, w = W.id;
  const wind = sim.live && sim._liveOk() ? sim.live.wind : W.wind * rs.weather.intensity;
  let id = "packed";
  if (w === "storm" || w === "snowfall" || w === "powder") id = T > 1.5 ? "wet" : "fresh";
  else if (w === "foehn") id = "wet";
  else if (w === "spring" || (late > 0.75 && T > -1)) id = h < 9.8 ? "firn" : "wet";      // zjutraj srenj, večino dneva južen
  else if (w === "windy" || wind > 9.5) id = "ice";
  else if (T > 2.5) id = "wet";
  else if ((rs.wxPrev === "foehn" || rs.wxPrev === "spring") && T < 0) id = "ice";      // čez noč je zmrznilo
  else if (T < -12) id = "hard";
  return { id, T, wind };
};

const SkiSnow = {
  /** Osveži razmere (na začetku in vsako sekundo in pol) */
  _conditions(force, dt = 0) {
    if (!force && (this._cT = (this._cT || 0) + dt) < 1.5) return; this._cT = 0;
    const S = SNOW_SETS[this.opts.snowSet ? this.opts.snowSet() : ""], c = S ? { id: S.c, T: S.T, wind: S.wind || WEATHER[S.wx].wind } : SkiMode.condOf(this.sim, this.pos ? this.pos.y : 1700);
    this.cond = { ...SNOW[c.id], id: c.id, T: c.T, wind: c.wind };
    if (this.patch) this.patch.uCond.value.set(this.cond.ice || 0, this.cond.wet || 0, this.cond.fresh || 0, this.world.groomLive ? 1 : 0);
    this._snowText();
  },

  /** Napis levo spodaj: sneg pod smučmi in temperatura */
  _snowText() {
    const el = this._hud && this._hud.snow; if (!el || !this.cond) return;
    const c = this.cond, off = this.surf === "powder", key = this.surf === "ice" || (this.icy > 0.6 && !off) ? "ice" : off ? (c.ice === 1 ? "crust" : c.wet ? "wetOff" : "deep") : c.id === "ice" ? "hard" : c.id;
    const T = Math.round(c.T), s = `${key}|${T}`;
    if (el._s !== s) { el._s = s; el.dataset.k = key; el.innerHTML = "<b></b><span></span>"; el.children[0].textContent = t(`sc.${key}`); el.children[1].textContent = `${T > 0 ? "+" : T < 0 ? "−" : ""}${Math.abs(T)} °C`; }
  },

  /** Sunki vetra potiskajo smučarja vstran */
  _windPush(dt) {
    const w = this.cond ? this.cond.wind : 0; if (w < 11 || this.vel.length() < 4) return;
    this._gust = (this._gust || 0) + dt; const g = Math.max(0, Math.sin(this._gust * 0.62) * 0.6 + Math.sin(this._gust * 1.7) * 0.4), a = (w / 25) * 1.5 * g;
    this.vel.x += 0.91 * a * dt; this.vel.z += 0.41 * a * dt;
  }
};
Object.defineProperties(SkiMode.prototype, Object.getOwnPropertyDescriptors(SkiSnow));
