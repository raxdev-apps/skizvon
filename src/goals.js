/* =====================================================================
   CILJI: vodijo igralca skozi igro, nagrada v evrih; NAVIGACIJA po skupinah
   ===================================================================== */
const GROUPS = { build: ["lifts", "slopes", "sectors"], research: ["research"], manage: ["manage", "finance"], goals: ["goals"] };
const GT = {
  sl: { build: "Gradnja", manage: "Vodenje", goals: "Cilji", claim: "Prevzemi {m}", got: "Cilj dosežen: +{m}", show: "Pokaži", doneN: "Doseženih {a} od {b}", all: "Vsi cilji so doseženi. Krvavec je tvoj.", view: "Pogled", prices: "Cene in ljudje", next: "Naslednji cilj", ready: "Nagrada čaka" },
  en: { build: "Build", manage: "Manage", goals: "Goals", claim: "Collect {m}", got: "Goal reached: +{m}", show: "Show me", doneN: "{a} of {b} reached", all: "All goals reached. Krvavec is yours.", view: "View", prices: "Prices and staff", next: "Next goal", ready: "Reward waiting" },
  de: { build: "Bauen", manage: "Leitung", goals: "Ziele", claim: "{m} abholen", got: "Ziel erreicht: +{m}", show: "Zeigen", doneN: "{a} von {b} erreicht", all: "Alle Ziele erreicht. Der Krvavec gehört dir.", view: "Ansicht", prices: "Preise und Personal", next: "Nächstes Ziel", ready: "Belohnung wartet" }
};
const gt = (k, v) => { let s = (GT[getLanguage()] || GT.en)[k]; if (v) for (const q in v) s = s.replace(`{${q}}`, v[q]); return s; };
const gRuns = () => Object.values(sim.state.records.skiRuns[sim.state.currentResort] || {}), gOpen = (k) => sim.resortState[k].filter((x) => !x.wip).length;
const GOALS = [
  { id: "ski", pay: 20000, go: () => openSkiChooser(), n: 1, v: () => gRuns().length, t: ["Presmučaj tekmo na katerikoli progi", "Med smučanjem zapelji skozi obroč na začetku in pridi do cilja.", "Finish a race on any piste", "While skiing, go through the ring near the top and reach the finish.", "Fahre ein Rennen auf einer beliebigen Piste", "Fahre oben durch den Ring und bis ins Ziel."] },
  { id: "plan", pay: 30000, go: () => openTab("slopes"), n: 1, v: () => Math.max(0, sim.resortState.lifts.length + sim.resortState.pistes.length - 5), t: ["Začni graditi novo progo ali žičnico", "Izberi jo med načrti pravega Krvavca.", "Start building a new piste or lift", "Choose one from the plans of the real Krvavec.", "Baue eine neue Piste oder einen Lift", "Wähle aus den Plänen des echten Krvavec."] },
  { id: "res", pay: 25000, go: () => openTab("research"), n: 1, v: () => { const r = sim.getResearchView(); return r.doneCount + (r.active ? 1 : 0); }, t: ["Začni prvo raziskavo", "Raziskave odprejo boljše žičnice in topove.", "Start your first research", "Research unlocks better lifts and snow guns.", "Starte die erste Forschung", "Forschung schaltet bessere Lifte frei."] },
  { id: "plz2", pay: 40000, go: () => { world.focusOn(PLZ.x, PLZ.z, 170, 1.2); selectObject({ type: "plaza", id: "plaza" }); }, n: 2, v: () => (sim.resortState.plaza ? sim.resortState.plaza.level : 0), t: ["Nadgradi Plažo na stopnjo 2", "Burgerji in mize prinesejo več denarja.", "Upgrade Na Plaži to tier 2", "Burgers and tables bring in more money.", "Baue Na Plaži auf Stufe 2 aus", "Burger und Tische bringen mehr Geld."] },
  { id: "cat", pay: 35000, go: () => { const p = sim.resortState.pistes.filter((x) => !x.wip && world.pistes.has(x.id)).sort((a, b) => a.quality - b.quality)[0]; openSkiChooser(p ? { piste: p.id } : undefined); }, n: 1, v: () => (sim.state.cat ? sim.state.cat.n : 0), t: ["Z ratrakom uredi odsek proge", "Tapni progo in izberi Vozi ratrak. Boljši sneg pomeni bolj zadovoljne goste.", "Groom a section with the snowcat", "Tap a piste and choose Drive the snowcat. Better snow makes happier guests.", "Präpariere einen Abschnitt mit der Raupe", "Tippe auf eine Piste und wähle Pistenraupe fahren."] },
  { id: "guns", pay: 45000, go: () => { const p = sim.resortState.pistes.find((x) => !x.wip && world.pistes.has(x.id)); if (p) openGuns(p.id); }, n: 3, v: () => sim.resortState.pistes.reduce((a, p) => a + (p.guns || []).length, 0), t: ["Postavi 3 snežne topove", "Ponoči delajo sneg, če je dovolj mrzlo.", "Place 3 snow guns", "They make snow at night when it is cold enough.", "Stelle 3 Schneekanonen auf", "Sie machen nachts Schnee, wenn es kalt genug ist."] },
  { id: "sar", pay: 70000, go: () => (sim.resortState.inc ? enterSar() : openSkiChooser()), n: 3, v: () => sim.state.saved || 0, t: ["Reši 3 poškodovane smučarje", "Ko se pojavi rdeče obvestilo, tapni Pomagaj in ga mirno pripelji do reševalcev.", "Rescue 3 injured skiers", "When the red notice appears, tap Help and bring them calmly to the paramedics.", "Rette 3 verletzte Skifahrer", "Tippe bei der roten Meldung auf Helfen und bringe sie ruhig zu den Rettern."] },
  { id: "push", pay: 60000, go: () => { const p = [...sim.resortState.pistes].filter((x) => world.pistes.has(x.id)).sort((a, b) => (b.guns || []).reduce((s, g) => s + g.v, 0) - (a.guns || []).reduce((s, g) => s + g.v, 0))[0]; if (p) openGuns(p.id); }, n: 300, v: () => sim.state.pushed || 0, t: ["Z ratrakom razrini 300 m³ snega", "Zjutraj so pod topovi kupi. Zapelji vanje z desko.", "Spread 300 m³ of snow with the snowcat", "Piles wait under the guns in the morning. Drive into them.", "Verteile 300 m³ Schnee mit der Raupe", "Morgens liegen Haufen unter den Kanonen. Fahre hinein."] },
  { id: "medal", pay: 30000, go: () => openSkiChooser(), n: 1, v: () => gRuns().filter((r) => r.medal).length, t: ["Osvoji medaljo na tekmi", "Medalja skrajša tudi gradnjo, ki teče.", "Win a medal in a race", "A medal also speeds up the current build.", "Gewinne eine Medaille", "Eine Medaille verkürzt auch den Bau."] },
  { id: "lv3", pay: 60000, go: () => openTab("manage"), n: 3, v: () => sim.state.level, t: ["Doseži raven 3", "Raven raste z gosti, gradnjo in smučanjem.", "Reach level 3", "You level up with guests, building and skiing.", "Erreiche Stufe 3", "Gäste, Bau und Skifahren bringen Erfahrung."] },
  { id: "p6", pay: 80000, go: () => openTab("slopes"), n: 6, v: () => gOpen("pistes"), t: ["Odpri 6 prog", "Več prog pomeni manj gneče.", "Open 6 pistes", "More pistes mean fewer crowds.", "Öffne 6 Pisten", "Mehr Pisten, weniger Gedränge."] },
  { id: "l5", pay: 100000, go: () => openTab("lifts"), n: 5, v: () => gOpen("lifts"), t: ["Odpri 5 žičnic", "Kratke vrste dvignejo zadovoljstvo.", "Open 5 lifts", "Short queues raise satisfaction.", "Öffne 5 Lifte", "Kurze Schlangen machen Gäste zufrieden."] },
  { id: "sat", pay: 80000, go: () => openTab("manage"), n: 80, v: () => Math.round(sim.resortState.satisfaction), pct: true, t: ["Zadovoljstvo gostov 80 %", "Preveri ceno karte in število zaposlenih.", "Guest satisfaction 80 %", "Check the ticket price and staff numbers.", "Zufriedenheit 80 %", "Prüfe Kartenpreis und Personal."] },
  { id: "gig", pay: 150000, go: () => { world.focusOn(PLZ.x, PLZ.z, 170, 1.2); selectObject({ type: "plaza", id: "plaza" }); }, n: 3, v: () => (sim.resortState.plaza ? sim.resortState.plaza.level : 0), t: ["Postavi oder na Plaži", "Stopnja 3 odpre koncerte.", "Build the stage at Na Plaži", "Tier 3 unlocks concerts.", "Baue die Bühne bei Na Plaži", "Stufe 3 schaltet Konzerte frei."] },
  { id: "gold", pay: 150000, go: () => openSkiChooser(), n: 3, v: () => gRuns().filter((r) => r.medal === "gold").length, t: ["Osvoji 3 zlate medalje", "Vsaka na drugi progi.", "Win 3 gold medals", "Each on a different piste.", "Gewinne 3 Goldmedaillen", "Jede auf einer anderen Piste."] },
  { id: "p15", pay: 300000, go: () => openTab("slopes"), n: 15, v: () => gOpen("pistes"), t: ["Odpri 15 prog", "", "Open 15 pistes", "", "Öffne 15 Pisten", ""] },
  { id: "all", pay: 1000000, go: () => openTab("lifts"), n: 11, v: () => gOpen("lifts"), t: ["Odpri vseh 11 žičnic Krvavca", "", "Open all 11 lifts of Krvavec", "", "Öffne alle 11 Lifte des Krvavec", ""] }
];
const gText = (g) => { const i = { sl: 0, en: 2, de: 4 }[getLanguage()]; return [g.t[i === undefined ? 2 : i], g.t[(i === undefined ? 2 : i) + 1]]; };
const gState = () => { const s = sim.state; if (!s.goals) { s.goals = {}; if (s.level > 2) for (const g of GOALS) if (g.v() >= g.n) s.goals[g.id] = 1; } return s.goals; };
const gNext = () => { const s = gState(), L = GOALS.filter((g) => !s[g.id]); return L.find((g) => g.v() >= g.n) || L[0] || null; };

function goalClaim(id) {
  const g = GOALS.find((x) => x.id === id), s = gState(); if (!g || s[id] || g.v() < g.n || S.demo) return;
  s[id] = 1; sim._addMoney(g.pay, "goal"); sim.addXp(60); audio.play("cash"); haptic([15, 30, 15]); toast(gt("got", { m: fmtMoney(g.pay) }), "gold"); sim.save(); renderGoals(); goalPill(true); updateHud(true);
}

function goalPill(force) {
  const el = $("goalPill"); if (!el || !sim || !sim.rt) return; const g = S.demo ? null : gNext(), v = g ? Math.min(g.v(), g.n) : 0, key = g ? g.id + v + getLanguage() : "";
  $("badgeGoals").classList.toggle("hidden", !(g && v >= g.n)); if (!force && key === goalPill.k) return; goalPill.k = key; el.classList.toggle("hidden", !g); if (!g) return;
  const ok = v >= g.n; el.classList.toggle("ok", ok);
  el.innerHTML = `<svg><use href="#${ok ? "i-gift" : "i-flag"}"/></svg><span><small>${esc(ok ? gt("ready") : gt("next"))}</small><b>${esc(ok ? gt("claim", { m: fmtMoney(g.pay, true) }) : gText(g)[0])}</b></span>${!ok && g.n > 1 ? `<em>${v}${g.pct ? " %" : `/${g.n}`}</em>` : ""}`;
}

function renderGoals() {
  const el = $("goalList"), s = gState(), done = GOALS.filter((g) => s[g.id]).length; if (!el) return; const cur = gNext();
  setText($("goalCount"), done === GOALS.length ? gt("all") : gt("doneN", { a: done, b: GOALS.length }));
  const html = [...GOALS].sort((a, b) => (s[a.id] ? 1 : 0) - (s[b.id] ? 1 : 0)).map((g) => { const v = Math.min(g.v(), g.n), ok = v >= g.n, d = s[g.id], [a, b] = gText(g); return `<article class="goal${d ? " d" : ok ? " ok" : g === cur ? " cur" : ""}"><span class="gi"><svg><use href="#${d ? "i-check" : ok ? "i-gift" : "i-flag"}"/></svg></span><div><strong>${esc(a)}</strong>${!d && b ? `<small>${esc(b)}</small>` : ""}${!d && g.n > 1 ? `<div class="gb"><u style="width:${(v / g.n) * 100}%"></u></div>` : ""}</div>${d ? "" : `<div class="ga"><b>${fmtMoney(g.pay, true)}</b><button class="btn btn-sm ${ok ? "btn-gold" : "btn-ghost"}" data-goal="${g.id}">${esc(ok ? gt("claim", { m: "" }).trim() : gt("show"))}</button></div>`}</article>`; }).join("");
  if (el._h !== html) { el._h = html; el.innerHTML = html; }
}

const groupOf = (tab) => Object.keys(GROUPS).find((g) => GROUPS[g].includes(tab));
const groupLast = {};
function navSync(tab) {
  const g = groupOf(tab), seg = $("panelSeg"); if (g) groupLast[g] = tab;
  document.querySelectorAll(".tab").forEach((b) => b.setAttribute("aria-selected", b.dataset.group === g ? "true" : "false"));
  const L = GROUPS[g] || []; seg.classList.toggle("hidden", L.length < 2); const label = { lifts: t("tab.lifts"), slopes: t("tab.slopes"), sectors: t("sectors.buildings"), manage: gt("prices"), finance: t("tab.finance") };
  seg.innerHTML = L.length < 2 ? "" : L.map((x) => `<button data-seg="${x}" class="${x === tab ? "is-active" : ""}">${esc(label[x])}</button>`).join("");
  const h = $("panelTitle"); h.removeAttribute("data-i18n"); h.textContent = g === "research" ? t("tab.research") : gt(g) || "";
  const u = document.querySelector(`.tab[data-group="${g}"] use`); if (u) $("panelIcon").setAttribute("href", u.getAttribute("href"));
  document.querySelector(".panel-body").scrollTop = 0;
}
function navTexts() { for (const g of ["build", "manage", "goals"]) document.querySelectorAll(`[data-nav="${g}"]`).forEach((e) => { e.textContent = gt(g); }); document.querySelectorAll("[data-gt]").forEach((e) => { e.textContent = gt(e.dataset.gt); }); if (S.tab) navSync(S.tab); if (S.ready) { goalPill(true); renderGoals(); } }

function initNav() {
  document.querySelectorAll(".tab").forEach((b) => b.addEventListener("click", () => { const g = b.dataset.group; if (S.tab && groupOf(S.tab) === g && document.body.classList.contains("panel-open")) { closePanel(); audio.play("click"); return; } openTab(groupLast[g] || GROUPS[g][0]); }));
  $("panelSeg").addEventListener("click", (e) => { const b = e.target.closest("[data-seg]"); if (b && b.dataset.seg !== S.tab) openTab(b.dataset.seg); });
  $("goalList").addEventListener("click", (e) => { const b = e.target.closest("[data-goal]"); if (!b) return; const g = GOALS.find((x) => x.id === b.dataset.goal); if (g.v() >= g.n) goalClaim(g.id); else { closePanel(); g.go(); } });
  $("goalPill").addEventListener("click", () => { audio.init(); const g = gNext(); if (!g) return; if (g.v() >= g.n) goalClaim(g.id); else { audio.play("click"); g.go(); } });
  const vm = $("viewMenu"), vb = $("btnView"); vb.addEventListener("click", (e) => { e.stopPropagation(); audio.play("click"); const h = vm.classList.toggle("hidden"); vb.setAttribute("aria-expanded", !h); });
  document.addEventListener("click", (e) => { if (!e.target.closest("#viewMenu")) { vm.classList.add("hidden"); vb.setAttribute("aria-expanded", "false"); } });
  window.addEventListener("langchange", navTexts); navTexts();
  mapImage("pan");
}
const isPhone = () => window.innerWidth <= 820;
