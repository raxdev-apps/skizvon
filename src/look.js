/* =====================================================================
   VIDEZ (svetel, temen) IN RADIJSKI SPREJEMNIK
   ===================================================================== */
const PIC = { tbar: "p-tbar", chair1: "p-chair2", chair2: "p-chair2", chair4d: "p-chair4", chair6h: "p-chair6", chair8h: "p-chair8", gondola: "p-gondola", gondola6: "p-gondola", heliport: "p-heli", parking: "p-parking", tickets: "p-tickets", hut: "p-hut", rental: "p-rental", apres: "p-apres", terrace: "p-terrace", wellness: "p-wellness", snowpark: "p-park", floodlights: "p-lights", lights: "p-lights" };
const LK = {
  sl: { light: "Svetel", dark: "Temen", look: "Videz", sound: "Zvok", music: "Radio", sfx: "Zvoki gore in smuči", gfx: "Slika", lang: "Jezik", on: "Vklopi", off: "Izklopi", none: "Radio je ugasnjen", noise: "Tu ni postaje", live: "Prave postaje se odprejo na svoji strani. Radio v igri takrat utihne." },
  en: { light: "Light", dark: "Dark", look: "Look", sound: "Sound", music: "Radio", sfx: "Mountain and ski sounds", gfx: "Graphics", lang: "Language", on: "Turn on", off: "Turn off", none: "The radio is off", noise: "No station here", live: "Real stations open on their own page. The in-game radio goes quiet." },
  de: { light: "Hell", dark: "Dunkel", look: "Aussehen", sound: "Ton", music: "Radio", sfx: "Berg- und Skigeräusche", gfx: "Grafik", lang: "Sprache", on: "Einschalten", off: "Ausschalten", none: "Das Radio ist aus", noise: "Hier ist kein Sender", live: "Echte Sender öffnen sich auf ihrer eigenen Seite. Das Radio im Spiel verstummt." }
};
const lk = () => LK[getLanguage()] || LK.en;
let raLast = "kamin", raTimer = null, raNewsI = 0, raNowT = null;

function applyLook(theme, save) {
  document.documentElement.dataset.theme = theme;
  const m = document.querySelector('meta[name="theme-color"]'); if (m) m.content = theme === "light" ? "#ffffff" : "#15294a";
  document.querySelectorAll("[data-look]").forEach((b) => { const on = b.dataset.look === theme; b.setAttribute("aria-checked", on); b.classList.toggle("on", on); });
  if (save) { S.settings.theme = theme; saveSettings(); if (S.tab === "finance") renderPanel("finance", true); }
}

function lookTexts() { const L = lk(); document.querySelectorAll("[data-l]").forEach((e) => { e.textContent = L[e.dataset.l] || ""; }); if (S.ready) radioDraw(); }

const raSt = () => RADIO.find((r) => r.id === S.settings.station);
const raDesc = (r) => r.d[getLanguage()] || r.d.en;

function radioTune(id, quiet) {
  S.settings.station = id; if (id) raLast = id; saveSettings(); audio.init(); audio.tune(id); radioDraw();
  if (!quiet) radioFlash();
}

function radioStep(d) { const i = RADIO.findIndex((r) => r.id === (S.settings.station || raLast)); radioTune(RADIO[(i + d + RADIO.length) % RADIO.length].id); }

const raSong = () => { const r = raSt(); if (!r) return ""; if (r.id === "mir") return raDesc(r); const c = audio.radio && audio.radio.cur; return c && c.id === r.id ? c.name : raDesc(r); };

function radioFlash() {
  const r = raSt(), el = $("radioNow"); if (!el) return;
  el.innerHTML = r ? `<i style="background:${r.c}"></i><b>${esc(r.n)}</b><span>${esc(raSong())}</span>` : `<b>${esc(lk().none)}</b>`;
  el.classList.add("on"); clearTimeout(raNowT); raNowT = setTimeout(() => el.classList.remove("on"), 4200);
}

/** Novice z gore: resnični podatki iz igre */
function radioNews() {
  const l = getLanguage(), T = (sl, en, de) => (l === "sl" ? sl : l === "de" ? de : en), tx = (id) => ($(id) ? $(id).textContent : ""), rs = sim.resortState, N = [];
  N.push(T(`Na Krvavcu je ${tx("hudTemp")}, ${tx("hudWeather").toLowerCase()}. Snega je ${tx("hudSnow")}.`, `On Krvavec it’s ${tx("hudTemp")}, ${tx("hudWeather").toLowerCase()}. Snow depth ${tx("hudSnow")}.`, `Auf dem Krvavec: ${tx("hudTemp")}, ${tx("hudWeather")}. Schneehöhe ${tx("hudSnow")}.`));
  N.push(T(`Na smučišču je ${tx("hudGuests")} gostov, zadovoljstvo ${tx("hudSatisfaction")}.`, `${tx("hudGuests")} guests on the slopes, satisfaction ${tx("hudSatisfaction")}.`, `${tx("hudGuests")} Gäste auf den Pisten, Zufriedenheit ${tx("hudSatisfaction")}.`));
  const q = rs.lifts.map((x) => sim.getLiftInfo(x.id)).filter((x) => x && x.status === "running").sort((a, b) => b.wait - a.wait)[0];
  if (q) N.push(q.wait > 3 ? T(`Najdaljša vrsta: ${q.name}, ${fmtNumber(q.wait, 0)} min.`, `Longest queue: ${q.name}, ${fmtNumber(q.wait, 0)} min.`, `Längste Schlange: ${q.name}, ${fmtNumber(q.wait, 0)} Min.`) : T("Na žičnicah ni vrst. Pohiti na sneg.", "No queues at the lifts. Get out there.", "Keine Schlangen an den Liften. Ab in den Schnee."));
  const j = (rs.jobs || []).filter((x) => x.startedAt).sort((a, b) => a.endsAt - b.endsAt)[0];
  if (j) N.push(T(`Delavci bodo naslednjo gradnjo končali čez ${fmtLong(Math.max(1000, j.endsAt - Date.now()))}.`, `The crew finishes the next job in ${fmtLong(Math.max(1000, j.endsAt - Date.now()))}.`, `Der nächste Bau ist in ${fmtLong(Math.max(1000, j.endsAt - Date.now()))} fertig.`));
  return N;
}

function radioDraw() {
  const r = raSt(), L = lk(), f = r ? r.f : raOff === null ? 88 : raOff;
  setText($("raName"), r ? r.n : raOff === null ? L.none : L.noise); setText($("raSong"), r ? raSong() : ""); setText($("raFreq"), r || raOff !== null ? fmtNumber(f, 1) : "");
  $("raNeedle").style.left = `${((f - 88) / 20) * 100}%`; $("raDial").value = f;
  $("raPower").textContent = S.settings.station ? L.off : L.on; $("raPower").className = `btn ${S.settings.station ? "btn-ghost" : "btn-gold"}`;
  $("radioModal").classList.toggle("is-on", !!r);
  $("raList").querySelectorAll("button").forEach((b) => { const x = RADIO.find((q) => q.id === b.dataset.st), on = r === x; b.setAttribute("aria-pressed", on); b.querySelector("small").textContent = raDesc(x); });
  $("btnRadio").classList.toggle("is-active", !!r);
  $("skiRadio").style.opacity = r ? "" : 0.45;
}
let raOff = null;

function radioOpen() {
  audio.init(); audio.play("open"); raOff = null; $("radioModal").classList.remove("hidden"); radioDraw();
  const news = () => { const n = radioNews(), p = $("raNews"); p.textContent = n[raNewsI++ % n.length]; p.classList.remove("in"); void p.offsetWidth; p.classList.add("in"); if (S.settings.station) setText($("raSong"), raSong()); };
  news(); clearInterval(raTimer); raTimer = setInterval(news, 6000);
}
function radioClose() { clearInterval(raTimer); $("radioModal").classList.add("hidden"); if (raOff !== null) { raOff = null; } }

function lookInit() {
  applyLook(S.settings.theme || document.documentElement.dataset.theme || "light");
  document.querySelectorAll("[data-looks]").forEach((e) => e.addEventListener("click", (v) => { const b = v.target.closest("[data-look]"); if (!b) return; v.stopPropagation(); applyLook(b.dataset.look, true); audio.play("click"); }));
  for (const ev of ["pointerdown", "pointerup"]) document.querySelectorAll(".loader [data-looks]").forEach((e) => e.addEventListener(ev, (v) => v.stopPropagation()));
  $("raList").innerHTML = RADIO.map((r) => `<button data-st="${r.id}" style="--c:${r.c}"><b>${r.f.toFixed(1).replace(".", ",")}</b><span><strong>${esc(r.n)}</strong><small></small></span></button>`).join("");
  $("raMarks").innerHTML = RADIO.map((r) => `<i style="left:${((r.f - 88) / 20) * 100}%;background:${r.c}"></i>`).join("");
  $("raLive").innerHTML = RADIO_LIVE.map(([n, u]) => `<a class="btn btn-ghost btn-sm" href="${u}" target="_blank" rel="noopener">${n}</a>`).join("");
  $("raList").addEventListener("click", (e) => { const b = e.target.closest("[data-st]"); if (b) { raOff = null; radioTune(b.dataset.st, true); } });
  $("raLive").addEventListener("click", (e) => { if (e.target.closest("a")) radioTune(null, true); });
  $("raPrev").addEventListener("click", () => { raOff = null; radioStep(-1); }); $("raNext").addEventListener("click", () => { raOff = null; radioStep(1); });
  $("raPower").addEventListener("click", () => { raOff = null; radioTune(S.settings.station ? null : raLast, true); });
  $("raDial").addEventListener("input", (e) => {          // iskanje po lestvici: med postajami šumi
    const f = Number(e.target.value), r = RADIO.find((x) => Math.abs(x.f - f) <= 0.55);
    if (r) { raOff = null; if (S.settings.station !== r.id) radioTune(r.id, true); else radioDraw(); }
    else { raOff = f; if (S.settings.station) { audio.tune(null); S.settings.station = null; } if (audio.ctx && audio.enabled) audio._noiseBurst(audio.ctx.currentTime, 0.12, 1500 + (f - 88) * 60, 0.6, 0.07); radioDraw(); }
  });
  $("raDial").addEventListener("change", () => { if (raOff !== null) { const r = RADIO.reduce((a, b) => (Math.abs(b.f - raOff) < Math.abs(a.f - raOff) ? b : a)); raOff = null; radioTune(r.id, true); } });
  $("radioClose").addEventListener("click", radioClose); $("radioModal").addEventListener("click", (e) => { if (e.target === $("radioModal")) radioClose(); });
  $("btnRadio").addEventListener("click", radioOpen);
  $("skiRadio").addEventListener("pointerdown", (e) => e.stopPropagation()); $("skiRadio").addEventListener("click", (e) => { e.stopPropagation(); e.currentTarget.blur(); if (!S.settings.station) radioTune(raLast); else radioStep(1); });
  if (S.settings.station) raLast = S.settings.station;
  audio.onSong = () => { if (S.ready) { radioFlash(); if (!$("radioModal").classList.contains("hidden")) radioDraw(); } };
  document.addEventListener("keydown", (e) => { if (e.key === "Escape") radioClose(); });
  document.addEventListener("visibilitychange", () => { if (audio.ctx) { if (document.hidden) { if (audio._sil) audio._sil.pause(); audio.ctx.suspend().catch(() => {}); } else audio.unlock(); } });
  window.addEventListener("langchange", lookTexts); lookTexts(); radioDraw();
}
