/* =====================================================================
   PROSTO (LiveSki): smučanje s katere koli točke v razmerah, kakršne so ta hip
   na Krvavcu: prava ura, vreme MET Norway, tema, ratraki po večernem urniku
   ===================================================================== */
const NWT = {
  sl: { wx: "Vreme", clear: "jasno", tab: "Prosto", t: "Krvavec zdaj", hint: "Tapni kamor koli na smučišče in odpelji od tam.", here: "Start tukaj", go: "Odpelji", day: "Smučišče obratuje", dusk: "Žičnice so zaprte, ratraki začenjajo", cat: "Ratraki teptajo, urejeno {n} %", night: "Vse proge so sveže steptane", early: "Sveže steptano, odprejo ob 9. uri", off: "Ni povezave: jasno, −4 °C", far: "Predaleč od prog. Izberi točko bliže smučišču.", near: "Ob progi {n}", snow: "Sneg", wind: "Veter", temp: "Tukaj", sum: "Spust {m} m", dark: "Tema, naglavna svetilka je prižgana", c_packed: "steptan", c_hard: "trd", c_ice: "leden", c_fresh: "nov", c_wet: "južen", c_firn: "srenast", src: "Vreme: MET Norway. Urnik ratrakov je približen." },
  en: { wx: "Weather", clear: "clear", tab: "Free", t: "Krvavec right now", hint: "Tap anywhere on the mountain and ski from there.", here: "Start here", go: "Drop in", day: "The resort is open", dusk: "Lifts closed, snowcats are heading out", cat: "Snowcats at work, {n} % groomed", night: "Every piste is freshly groomed", early: "Freshly groomed, opens at 9 am", off: "No connection: clear, −4 °C", far: "Too far from the pistes. Pick a spot closer to the resort.", near: "By {n}", snow: "Snow", wind: "Wind", temp: "Here", sum: "Descent {m} m", dark: "Dark, headlamp on", c_packed: "groomed", c_hard: "firm", c_ice: "icy", c_fresh: "fresh", c_wet: "wet", c_firn: "corn", src: "Weather: MET Norway. Snowcat schedule is approximate." },
  de: { wx: "Wetter", clear: "klar", tab: "Frei", t: "Krvavec jetzt", hint: "Tippe irgendwo auf den Berg und fahre von dort los.", here: "Start hier", go: "Losfahren", day: "Das Skigebiet ist offen", dusk: "Lifte zu, die Raupen fahren los", cat: "Raupen im Einsatz, {n} % präpariert", night: "Alle Pisten sind frisch präpariert", early: "Frisch präpariert, öffnet um 9 Uhr", off: "Keine Verbindung: klar, −4 °C", far: "Zu weit von den Pisten. Wähle einen näheren Punkt.", near: "Bei {n}", snow: "Schnee", wind: "Wind", temp: "Hier", sum: "Abfahrt {m} m", dark: "Dunkel, Stirnlampe an", c_packed: "präpariert", c_hard: "hart", c_ice: "eisig", c_fresh: "neu", c_wet: "nass", c_firn: "Firn", src: "Wetter: MET Norway. Raupenplan ungefähr." }
};
const nw = (k, v) => { let s = (NWT[getLanguage()] || NWT.en)[k]; if (v) for (const q in v) s = s.replace(`{${q}}`, v[q]); return s; };
/** Ura na Krvavcu (tudi če je igralec drugje) in sonce tega dne, preslikano na nebo v igri */
function nowClock(at = Date.now()) {
  const P = {}; for (const p of new Intl.DateTimeFormat("en-GB", { timeZone: "Europe/Ljubljana", year: "numeric", month: "numeric", day: "numeric", hour: "numeric", minute: "numeric", hourCycle: "h23" }).formatToParts(new Date(at))) P[p.type] = Number(p.value);
  const h = P.hour + P.minute / 60, u = Date.UTC(P.year, P.month - 1, P.day, P.hour, P.minute), off = Math.round((u - at) / 36e5), doy = (Date.UTC(P.year, P.month - 1, P.day) - Date.UTC(P.year, 0, 0)) / 864e5;
  const B = ((doy - 81) / 364) * 2 * Math.PI, eq = 9.87 * Math.sin(2 * B) - 7.53 * Math.cos(B) - 1.5 * Math.sin(B), dec = 0.4093 * Math.sin(B), noon = 12 + off - 14.53 / 15 - eq / 60, ha = Math.acos(clamp((-0.0145 - Math.sin(0.8081) * Math.sin(dec)) / (Math.cos(0.8081) * Math.cos(dec)), -1, 1)) * 12 / Math.PI, up = noon - ha, dn = noon + ha;
  const day = h >= up && h <= dn, m = day ? 7.4 + ((h - up) / (dn - up)) * 9.5 : 16.9 + ((((h - dn) % 24) + 24) % 24) / (24 - (dn - up)) * 14.5;
  return { h, m: m % 24, up, dn, txt: `${P.hour}:${String(P.minute).padStart(2, "0")}`, date: P.year * 1e4 + P.month * 100 + P.day };
}
/** Približen urnik: žičnice 9–16, ratraki 16.30–22.00, nato sveže do jutra */
const nowGroom = (h) => (h >= 16.5 && h < 22 ? (h - 16.5) / 5.5 : h >= 22 || h < 9 ? 1 : 0);
function nowState() {
  const C = nowClock(); let w = null; try { const c = JSON.parse(localStorage.getItem(WX_KEY) || "null"); if (c) w = wxNow(c.s); } catch (e) { /* */ }
  const off = !w; w = w || { id: "sunny", temp: -4, wind: 3, intensity: 0.8 }; const g = nowGroom(C.h), dark = C.h > C.dn + 0.6 || C.h < C.up - 0.6;
  const id = w.id, T = w.temp, c = id === "storm" || id === "snowfall" ? (T > 1.5 ? "wet" : "fresh") : id === "foehn" ? "wet" : T > 2.5 ? (dark ? "firn" : "wet") : w.wind > 9.5 ? "ice" : T < -12 || (g > 0.5 && T < 0) ? "hard" : "packed";
  return { C, w, off, g, dark, open: C.h >= 9 && C.h < 16, c, cats: C.h >= 16.5 && C.h < 22, line: C.h >= 9 && C.h < 16 ? nw("day") : C.h >= 16 && C.h < 17 ? nw("dusk") : C.h >= 17 && C.h < 22 ? nw("cat", { n: Math.round(g * 100) }) : C.h >= 22 ? nw("night") : nw("early") };
}
const degC = (T) => `${T > 0.4 ? "+" : T < -0.4 ? "−" : ""}${Math.abs(Math.round(T))} °C`, nowWx = (N) => N.dark && N.w.id === "sunny" ? nw("clear") : t(WEATHER[N.w.id].nameKey).toLowerCase();
/** Razmere se vpišejo kot nabor "now", da jih uporabljajo smuči, zvok in nebo */
function nowApply(y = 1600) { const N = nowState(); Object.defineProperty(SkiMode.SETS, "now", { value: { wx: N.w.id, c: N.c, T: N.w.temp - (y - 1600) * 0.0065, wind: N.w.wind, int: N.w.intensity }, enumerable: false, configurable: true, writable: true }); return N; }
/** Katere proge so nocoj že urejene (vsak dan drug vrstni red) */
function nowPistes(N) {
  const L = [...world.pistes.values()], r = lrng(N.C.date), O = L.map((p) => [r(), p]).sort((a, b) => a[0] - b[0]), n = Math.floor(O.length * N.g + 1e-6), worn = N.C.h >= 9 && N.C.h < 16 ? lerp(0.97, 0.62, (N.C.h - 9) / 7) : 0.6;
  O.forEach(([, p], i) => { const q = N.g >= 1 || i < n ? 1 : worn; if (Math.abs(p.quality - q) > 0.02 && !(p.grooming || p._nowDone)) world.setPisteCondition(p.id, q); });
}
let nowT = 0, nowN = null, nowY = null;
/** Vsak okvir: ura, vreme, ratraki, prazno smučišče ponoči */
function nowTick(skiing) {
  if (!S.now) return; const n = performance.now(); if (!nowN || n - nowT > 5000) { nowT = n; nowN = nowApply(skiing ? ski.pos.y : 1600); if (Math.floor(n / 6e4) !== nowTick.m) { nowTick.m = Math.floor(n / 6e4); liveWeather(); nowPistes(nowN); } }
  const N = nowN; world.setTime(N.C.m); world.setWeather(N.w.id, N.w.intensity); world.setOpen(N.open); world.setGuests(N.open ? 700 : 0); world.setGrooming({ count: 2, active: true }); world.groomLive = { on: N.cats, x: skiing ? ski.pos.x : 0, z: skiing ? ski.pos.z : -900, v: 5.2 }; world.forceClosed = !N.open;
  if (!world.nowLift || world.nowLift.running !== N.open) { world.nowLift = N.open ? { running: true, load: 0.45, queue: 14 } : { running: false, load: 0, queue: 0 }; for (const id of world.lifts.keys()) world.setLiftState(id, world.nowLift); }
  if (skiing && ski.state === "run") { const y = ski.pos.y; if (nowY !== null && nowY > y && nowY - y < 4) S.nowDrop = (S.nowDrop || 0) + nowY - y; nowY = y; } else nowY = null;
}
function nowStop() { S.now = false; nowN = null; world.groomLive = null; world.forceClosed = false; world.nowLift = null; for (const id of world.lifts.keys()) world.setLiftState(id, { running: false, load: 0, queue: 0 }); S.snowSet = null; for (const p of world.pistes.values()) { p._nowDone = false; world.setPisteCondition(p.id, 1); } }
/** Zemljevid za izbiro točke */
function nowOpen() { closeLive(); document.querySelector(".live-res")?.remove(); if (ski.active && (ski.live || ski.fin)) { S.liveSkip = true; ski.stop(); S.liveSkip = false; } S.now = true; S.snowSet = "now"; nowApply(); liveWeather(); S.mode = ski.active ? "ski" : "build"; openSkiChooser({ free: 1 }); }
function nowSheet(sel) {
  const N = nowState(), p = sel && sel.pts[0], T = N.w.temp - ((p ? p.y : 1600) - 1600) * 0.0065, st = (k, v) => `<div><small>${esc(nw(k))}</small><b>${v}</b></div>`;
  return `<div class="mh"><span class="no s"><svg><use href="#i-flag"/></svg></span><div><strong>${esc(sel ? (sel.at ? nw("here") : sel.name) : nw("t"))}</strong><small>${sel ? `${fmtNumber(Math.round(p.y))} m${sel.nearName ? ` · ${esc(nw("near", { n: sel.nearName }))}` : ""}` : esc(nw("hint"))}</small></div><b class="nwc">${N.C.txt}</b></div>
    <div class="mst">${st("temp", degC(T))}${st("wind", `${Math.round(N.w.wind * 3.6)} km/h`)}${st("snow", esc(nw("c_" + N.c)))}<div><small>${esc(nw("wx"))}</small><b>${esc(N.off ? "–" : nowWx(N))}</b></div></div>
    <div class="tags"><span class="tag ${N.g >= 1 ? "g" : ""}">${esc(N.line)}</span>${N.dark ? `<span class="tag">${esc(nw("dark"))}</span>` : ""}${N.off ? `<span class="tag w">${esc(nw("off"))}</span>` : ""}</div>
    <div class="mact"><button class="btn btn-gold" data-m="now"><svg><use href="#i-ski"/></svg>${esc(nw("go"))}</button></div><p class="lvn">${esc(nw("src"))}</p>`.replace(/<p class="lvn">[\s\S]*$/, "").replace('<div class="mact">', `<div class="mrec"><span>${esc(nw("src"))}</span></div><div class="mact">`);
}
function nowGo(sel) {
  const p = sel.pts[0], N = nowApply(p.y); nowT = 0; nowN = null; nowTick.m = -1; nowPistes(N); S.nowDrop = S.nowDrop || 0; nowY = null; world.setTime(N.C.m); closeSkiMap(); ski.tour = null; ski.at = p; ski.noPark = true; enterSki(sel.near); ski.noPark = false; if (ski.active) { const k = ski._skier(); k.hp = 100; k.e = Math.max(k.e, 80); }
  toast(`${N.C.txt}, ${degC(N.w.temp - (p.y - 1600) * 0.0065)}. ${N.line}.`, "info");
}
/** Konec prostega smučanja: plačilo po prevoženi višini, ponoči za polovico več */
function nowExit() { const m = Math.round(S.nowDrop || 0), N = nowState(); S.nowDrop = 0; if (m > 30) { const e = Math.round(m * 12 * (N.dark ? 1.5 : 1) / 100) * 100; liveBank(e, Math.round(m / 25)); audio.play("cash"); toast(`${nw("sum", { m: fmtNumber(m) })} · +${fmtMoney(e)}`, "gold"); } }
