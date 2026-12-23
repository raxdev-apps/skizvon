/* =====================================================================
   PREDSTAVITVENA STRAN (medtem ko se gora nalaga) IN PRVI KORAKI ZA NOVEGA IGRALCA
   ===================================================================== */
const IN = window.__IN;
const inTx = () => IN[getLanguage()] || IN.en;
function introTexts() {
  const T = inTx(), keys = !matchMedia("(pointer: coarse)").matches;
  document.querySelectorAll("[data-in]").forEach((e) => { e.textContent = T[(keys && e.dataset.ink) || e.dataset.in] || ""; });
  document.querySelectorAll("[data-tu]").forEach((e) => { e.textContent = tuTx()[e.dataset.tu]; });
}
function introInit() {
  introTexts(); window.addEventListener("langchange", () => { introTexts(); if (tutor) tutorDraw(true); });
  for (const [id, w] of [["introPlay", "tycoon"], ["introLive", "live"]]) $(id).addEventListener("click", () => { audio.init(); S.want = w; document.querySelectorAll(".in-modes button").forEach((b) => b.classList.toggle("on", b.id === id)); if (!document.body.classList.contains("can-play")) { S.playSoon = true; document.body.classList.add("play-soon"); } }, true);
  document.querySelector(".in-more").addEventListener("click", (e) => { e.preventDefault(); $("inHow").scrollIntoView({ behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" }); });
  $("btnTutor").addEventListener("click", () => { audio.play("click"); const c = document.querySelector("#settingsModal .modal-close, #settingsClose"); if (c) c.click(); document.querySelectorAll(".modal").forEach((m) => m.classList.add("hidden")); tutorStart(true); });
}

/* ---------- prvi koraki: vsak korak čaka na pravo dejanje igralca ---------- */
const TU = {
  sl: { again: "Ponovi navodila", next: "Naprej", skip: "Preskoči", end: "Začni graditi", of: "{a} od {b}",
    hi: ["Smučišče je tvoje", "Imaš gondolo, eno sedežnico in vlečnico. Zgradiš lahko cel Krvavec."], open: ["Odpri Gradnjo", "Tu so žičnice in proge, ki jih lahko dodaš."], pick: ["Izberi prvo gradnjo", "Najboljše možnosti so na vrhu seznama. Vse načrte vidiš na zemljevidu."],
    wait: ["Delavci gradijo", "Tu teče čas do odprtja. Gradijo tudi, ko igro zapreš."], ski: ["Medtem smučaj", "Pritisni Smučaj in odpri zemljevid prog."], go: ["Izberi spust", "Izberi vrh, sneg in progo. Nato pritisni rdeči gumb."], done: ["To je vse", "Tu te čaka naslednji cilj. Za vsakega dobiš nagrado."] },
  en: { again: "Replay the guide", next: "Next", skip: "Skip", end: "Start building", of: "{a} of {b}",
    hi: ["The resort is yours", "You have a gondola, one chairlift and a drag lift. You can build all of Krvavec."], open: ["Open Build", "Here are the lifts and pistes you can add."], pick: ["Choose your first project", "The best options are at the top of the list. All plans are on the map."],
    wait: ["The crew is building", "This shows the time to opening. They keep building when you close the game."], ski: ["Ski in the meantime", "Press Ski to open the piste map."], go: ["Choose a descent", "Choose a summit, the snow and a piste. Then press the red button."], done: ["That is all", "Your next goal waits here. Each one pays a reward."] },
  de: { again: "Anleitung wiederholen", next: "Weiter", skip: "Überspringen", end: "Los geht’s", of: "{a} von {b}",
    hi: ["Das Skigebiet gehört dir", "Du hast eine Gondel, einen Sessellift und einen Schlepplift. Du kannst den ganzen Krvavec bauen."], open: ["Öffne Bauen", "Hier sind die Lifte und Pisten, die du ergänzen kannst."], pick: ["Wähle das erste Projekt", "Die besten Optionen stehen oben. Alle Pläne zeigt die Karte."],
    wait: ["Die Arbeiter bauen", "Hier läuft die Zeit bis zur Eröffnung, auch wenn du das Spiel schließt."], ski: ["Fahr inzwischen Ski", "Drücke Fahren und öffne die Pistenkarte."], go: ["Wähle eine Abfahrt", "Wähle Gipfel, Schnee und Piste. Dann drücke den roten Knopf."], done: ["Das war’s", "Hier wartet dein nächstes Ziel. Jedes bringt eine Belohnung."] }
};
const tuTx = () => TU[getLanguage()] || TU.en;
const TU_STEPS = [
  { id: "hi", next: 1 },
  { id: "open", at: () => document.querySelector('#tabbar [data-group="build"]'), ok: () => !!skiMapEl || ["lifts", "slopes"].includes(S.tab) },
  { id: "pick", ok: () => sim.resortState.jobs.length > tutor.jobs, back: () => (!skiMapEl && !S.tab && !S.ctx && !S.build ? 1 : null) },
  { id: "wait", next: 1, at: () => $("siteBox"), in: () => { closeSkiMap(); closePanel(); hideContext(); } },
  { id: "ski", at: () => $("btnSkiMode"), ok: () => !!skiMapEl || ski.active, in: () => { closePanel(); hideContext(); } },
  { id: "go", ok: () => ski.active, back: () => (!skiMapEl && !ski.active ? 4 : null) },
  { id: "done", next: 1, at: () => $("goalPill"), ok: () => false }
];
let tutor = null;
const tutorSeen = (v) => { try { if (v) localStorage.setItem("skiresort1.tutor", v); return localStorage.getItem("skiresort1.tutor"); } catch (e) { return "1"; } };
function tutorStart(again) {
  if (S.demo || (!again && tutorSeen() === "1")) return false;
  tutorEnd(true); if (ski.active) ski.stop(); closeSkiMap(); closePanel(); hideContext(); tutorSeen("0");
  tutor = { i: 0, jobs: sim.resortState.jobs.length, el: document.createElement("section"), ring: document.createElement("div") };
  tutor.el.className = "tutor"; tutor.el.setAttribute("aria-live", "polite"); tutor.ring.className = "tutor-ring"; document.body.append(tutor.ring, tutor.el);
  tutor.el.addEventListener("click", (e) => { const b = e.target.closest("button"); if (!b) return; audio.init(); audio.play("click"); if (b.dataset.t === "skip") tutorEnd(); else tutorGo(tutor.i + 1); });
  tutor.iv = setInterval(tutorTick, 180); tutorGo(0); return true;
}
/** Igralec je igro zaprl sredi navodil: nadaljuj na začetku */
function tutorResume() { if (tutorSeen() === "0" && !tutor) setTimeout(() => tutorStart(true), 600); }
function tutorEnd(quiet) { if (!tutor) return; clearInterval(tutor.iv); tutor.el.remove(); tutor.ring.remove(); tutor = null; if (!quiet) tutorSeen("1"); }
function tutorGo(i) { if (i >= TU_STEPS.length) { tutorEnd(); return; } tutor.i = i; const s = TU_STEPS[i]; if (s.in) s.in(); tutorDraw(true); tutorTick(); }
function tutorDraw() {
  const s = TU_STEPS[tutor.i], T = tuTx(), last = tutor.i === TU_STEPS.length - 1;
  tutor.el.dataset.step = s.id;
  tutor.el.innerHTML = `<b>${esc(T[s.id][0])}</b><p>${esc(T[s.id][1])}</p><div><span>${esc(T.of.replace("{a}", tutor.i + 1).replace("{b}", TU_STEPS.length))}</span>${last ? "" : `<button type="button" data-t="skip">${esc(T.skip)}</button>`}${s.next ? `<button type="button" class="n" data-t="next">${esc(last ? T.end : T.next)}</button>` : ""}</div>`;
}
function tutorTick() {
  if (!tutor) return; const s = TU_STEPS[tutor.i], modal = !!document.querySelector(".modal:not(.hidden)");
  if (ski.active && s.id === "go") { tutor.i = TU_STEPS.length - 1; tutorDraw(); }
  const hide = ski.active || modal; tutor.el.classList.toggle("off", hide);
  if (!hide && s.ok && s.ok()) { audio.play("coin"); tutorGo(tutor.i + 1); return; }
  if (!hide && s.back && s.back() !== null) { tutorGo(s.back()); return; }
  const t = !hide && s.at ? s.at() : null, r = t && t.getBoundingClientRect(), on = !!r && r.width > 0 && !t.classList.contains("hidden");
  tutor.ring.classList.toggle("on", on); if (on) Object.assign(tutor.ring.style, { left: `${r.left - 6}px`, top: `${r.top - 6}px`, width: `${r.width + 12}px`, height: `${r.height + 12}px`, borderRadius: `calc(${getComputedStyle(t).borderRadius} + 6px)` });
}
