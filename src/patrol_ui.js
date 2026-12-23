/* =====================================================================
   OBVESTILA: poškodovan smučar in vikend na Plaži
   ===================================================================== */
const WET = {
  sl: { days: ["pon", "tor", "sre", "čet", "pet", "sob", "ned"], head: "Poškodovan smučar", go: "Pomagaj", k: ["koleno", "rama", "glava", "zapestje"], auto: "Do poškodovanca so prišli drugi reševalci. Ugled je malo nižji.", w2: "Sončen vikend! Na Plaži igra DJ, na gori bo gneča.", w1: "Vikend je. Na Plaži od 10.30 do 18.00 igra DJ.", row2: "Sončna žurka na Plaži", row1: "Vikend na Plaži", till: "do 18.00" },
  en: { days: ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"], head: "Injured skier", go: "Help", k: ["knee", "shoulder", "head", "wrist"], auto: "Other rescuers reached the injured skier. Your reputation dropped a little.", w2: "Sunny weekend! A DJ is playing at Na Plaži and the slopes will be busy.", w1: "It’s the weekend. A DJ plays at Na Plaži from 10:30 to 18:00.", row2: "Sunny party at Na Plaži", row1: "Weekend at Na Plaži", till: "until 18:00" },
  de: { days: ["Mo", "Di", "Mi", "Do", "Fr", "Sa", "So"], head: "Verletzter Skifahrer", go: "Helfen", k: ["Knie", "Schulter", "Kopf", "Handgelenk"], auto: "Andere Retter waren beim Verletzten. Dein Ruf ist etwas gesunken.", w2: "Sonniges Wochenende! Bei Na Plaži legt ein DJ auf, am Berg wird es voll.", w1: "Wochenende. Bei Na Plaži legt von 10.30 bis 18.00 ein DJ auf.", row2: "Sonnenparty Na Plaži", row1: "Wochenende Na Plaži", till: "bis 18.00" }
};
const wt = (k) => (WET[getLanguage()] || WET.en)[k];
const dayLabel = (d) => `${d}, ${wt("days")[(d + 3) % 7]}`;
function enterSar() {
  const inc = sim.resortState.inc; if (!inc) return; audio.init(); cancelBuild(true); hideContext(); closePanel(); closeSkiMap(); if (ski.cat) return;
  ski.at = null; const r = ski.startSar(); if (!r.ok) return; S.mode = "ski"; world.showBlueprints(null); audio.play("chime"); sarPill();
}
/** Rdeče obvestilo med gradnjo in gumb med smučanjem */
function sarPill() {
  const inc = sim && sim.resortState && sim.resortState.inc, el = $("sarPill"), b = $("sarGo"), p = inc && world.pistes.get(inc.p), sk = S.mode === "ski" && ski.active, on = !!p && !sim.quiet;
  el.classList.toggle("hidden", !on || sk); document.body.classList.toggle("has-sar", on && !sk); b.classList.toggle("on", on && sk && !ski.cat && !ski.race && ski.state === "run" && !(ski.sar && ski.sar.acc)); if (!on) return;
  const tx = `${p.data.name} · ${wt("k")[inc.kind]}`; setText(el.querySelector("strong"), wt("head")); setText(el.querySelector("small"), tx); setText(el.querySelector("em"), wt("go")); el.querySelector("u").style.transform = `scaleX(${clamp(inc.left / inc.max, 0, 1)})`; setText(b, `${wt("head")} · ${wt("go")}`);
}
function initSar() {
  $("sarPill").addEventListener("click", enterSar); $("sarGo").addEventListener("click", enterSar);
  sim.on("sar", (e) => { if (e.auto) toast(wt("auto"), "warn"); else { audio.play("tired"); haptic([20, 60, 20]); if (S.mode === "ski" && ski.active && !ski.cat && !ski.race) ski._banner(wt("head"), (world.pistes.get(e.inc.p) || { data: {} }).data.name || "", "", 4); } sarPill(); });
  sim.on("weekend", (e) => toast(wt(e.k > 1 ? "w2" : "w1"), "gold"));
}
