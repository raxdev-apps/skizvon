/* =====================================================================
   PRIPOROČILA ZA GRADNJO in postavljanje objektov brez iskanja po terenu
   ===================================================================== */
const AT = {
  sl: { title: "Priporočamo", map: "Gradi na zemljevidu", queue: "Vrsta {n} min, nadgradi", opens: "Odpre proge: {n}", piste: "{n} m nove proge", sector: "Odpre načrte: {n}", none: "Tega še nimaš", save: "Naslednje: {n}, manjka {c}", spot: "Mesto {a} od {b}", near: "ob: {n}", noSpot: "Za ta objekt zdaj ni prostega mesta.", put: "Zgradi · {c}", s1: "1. korak: tapni spodnjo postajo", s2: "2. korak: tapni zgornjo postajo", dr: "Potegni s prstom od vrha navzdol", takes: "{t}", other: "Vse žičnice, proge in objekti" },
  en: { title: "Recommended", map: "Build on the map", queue: "{n} min queue, upgrade it", opens: "Opens pistes: {n}", piste: "{n} m of new piste", sector: "Opens plans: {n}", none: "You don’t have one yet", save: "Next: {n}, {c} short", spot: "Spot {a} of {b}", near: "near {n}", noSpot: "There is no free spot for this right now.", put: "Build · {c}", s1: "Step 1: tap the bottom station", s2: "Step 2: tap the top station", dr: "Drag from the top down the slope", takes: "{t}" },
  de: { title: "Empfohlen", map: "Auf der Karte bauen", queue: "{n} Min. Schlange, ausbauen", opens: "Öffnet Pisten: {n}", piste: "{n} m neue Piste", sector: "Öffnet Pläne: {n}", none: "Hast du noch nicht", save: "Als Nächstes: {n}, es fehlen {c}", spot: "Platz {a} von {b}", near: "bei {n}", noSpot: "Dafür ist gerade kein Platz frei.", put: "Bauen · {c}", s1: "Schritt 1: Talstation antippen", s2: "Schritt 2: Bergstation antippen", dr: "Von oben nach unten ziehen", takes: "{t}" }
};
const at = (k, v) => { let s = (AT[getLanguage()] || AT.en)[k] || ""; if (v) for (const q in v) s = s.replace(`{${q}}`, v[q]); return s; };

function buildAdvice() {
  const rs = sim.resortState, d = S.d, out = [], BL = new Set(rs.lifts.map((l) => l.blueprint)), BP = new Set(rs.pistes.map((p) => p.blueprint)), busy = (sim.jobsView() || []).length;
  const lifts = d.lifts.filter((l) => !BL.has(l.id)).map((l) => [l, buildStep({ kind: "lift", l })]), pis = d.pistes.filter((p) => !BP.has(p.id) && p.length > 110).map((p) => [p, buildStep({ id: p.id })]);
  const worst = rs.lifts.filter((l) => !l.wip).map((l) => sim.getLiftInfo(l.id)).filter((l) => l && l.wait > 5).sort((a, b) => b.wait - a.wait)[0];
  if (worst) { const u = sim.quoteLiftUp(worst.id); if (u && u.cost <= sim.state.money && isUnlocked(LIFT_TYPES[u.to], stateForUnlock())) out.push({ id: `up:${worst.id}`, ic: "i-lift", n: worst.name, w: at("queue", { n: fmtNumber(worst.wait, 0) }), c: u.cost, s: u.sec }); }
  for (const s of SECTORS) if (!rs.sectors[s.id] && !s.requiresGlacier) { if (sim.state.level >= s.minLevel && sim.state.money >= s.unlockCost) out.push({ id: `sec:${s.id}`, ic: "i-flag", n: t(s.nameKey), w: at("sector", { n: [...lifts, ...pis].filter(([, p]) => p && p.sector && p.sector.id === s.id).length }), c: s.unlockCost }); break; }
  const opens = (l) => pis.filter(([p, q]) => q && q.act === "first" && q.lift && q.lift.id === l.id).length;
  const L = lifts.filter(([, p]) => p && p.ok).map(([l, p]) => [l, p, opens(l)]).sort((a, b) => b[2] - a[2] || a[1].cost - b[1].cost)[0];
  const P = pis.filter(([, p]) => p && p.ok).sort((a, b) => b[0].length / b[1].cost - a[0].length / a[1].cost)[0];
  if (P) out.push({ id: `piste:${P[0].id}`, no: P[0].diff, n: P[0].name, w: at("piste", { n: fmtNumber(Math.round(P[0].length / 10) * 10) }), c: P[1].cost, s: __sim.buildSeconds.piste(1, P[0].length) });
  if (L) out.push({ id: `lift:${L[0].id}`, ic: "i-lift", n: L[0].name, w: L[2] ? at("opens", { n: L[2] }) : `${fmtNumber(Math.round(L[0].length))} m`, c: L[1].cost, s: __sim.buildSeconds.lift(L[0].type, L[0].length) });
  const have = new Set(rs.buildings.map((b) => b.typeId));
  for (const id of ["tickets", "hut", "rental", "parking", "apres"]) { const def = sim.buildingDef(id); if (!def || have.has(id) || !isUnlocked(def, stateForUnlock()) || def.cost > sim.state.money || !bestPlots(id).length) continue; out.push({ id: `bld:${id}`, ic: PIC[id] || "i-hut", n: t(def.nameKey), w: at("none"), c: def.cost, s: __sim.buildSeconds.building(id, 1) }); break; }
  return { list: out.slice(0, 3), next: out.length ? null : [...lifts, ...pis].filter(([, p]) => p && p.act === "money").sort((a, b) => a[1].cost - b[1].cost)[0], busy };
}

function renderAdvice() {
  const el = $("adviceBox"); if (!el) return; const on = groupOf(S.tab) === "build"; el.classList.toggle("hidden", !on); if (!on) return;
  const A = buildAdvice();
  el.html_ = `<button class="btn btn-gold mapb" data-adv="map"><svg><use href="#i-map"/></svg>${esc(at("map"))}</button>${A.list.length ? `<h3 class="section-title">${esc(at("title"))}</h3>${A.list.map((x) => `<div class="adv" data-adv="see:${x.id}">${x.no ? `<span class="no" style="background:${MAP_COL[x.no]}"><svg><use href="#i-ski"/></svg></span>` : `<span class="no lift"><svg><use href="#${x.ic}"/></svg></span>`}<span class="t"><strong>${esc(x.n)}</strong><small>${esc(x.w)}${x.s ? ` · ${fmtLong(x.s)}` : ""}</small></span><button class="btn btn-gold btn-sm" data-adv="do:${x.id}">${fmtMoney(x.c, true)}</button></div>`).join("")}` : A.next ? `<p class="adv-n">${esc(at("save", { n: A.next[0].name, c: fmtMoney(A.next[1].cost - sim.state.money, true) }))}</p>` : ""}`;
}

function adviceClick(e) {
  const b = e.target.closest("[data-adv]"); if (!b) return; const [a, k, id] = b.dataset.adv.split(":"); audio.init();
  if (a === "map") { openSkiChooser({ mode: "build" }); return; }
  if (k === "bld") { beginBuild({ kind: "building", typeId: id }); return; }
  if (a === "see" && (k === "lift" || k === "piste")) { openSkiChooser({ [k]: id }); return; }
  if (a === "see" && k === "up") { selectObject({ type: "lift", id }); const l = sim.rt.lifts.get(id); if (l) world.focusOn((l.bottom.x + l.top.x) / 2, (l.bottom.z + l.top.z) / 2, Math.max(500, l.length * 0.9)); return; }
  if (a !== "do") return;
  const r = k === "lift" ? sim.buildLiftFromBlueprint(id) : k === "piste" ? sim.buildPisteFromBlueprint(id) : k === "up" ? sim.upgradeLift(id) : sim.unlockSector(id);
  if (r.ok) { audio.play(k === "sec" ? "fanfare" : "build"); haptic([10, 30, 10]); } else { toast(reasonText(r), "error"); audio.play("error"); }
  for (const q of ["liftList", "slopeList"]) delete $(q).dataset.bpHtml; updateBlueprints(); renderPanel(S.tab, true);
}

/* ---------- objekti: igra sama ponudi najboljša mesta ---------- */
function bestPlots(typeId, variant) {
  const st = []; for (const l of sim.rt.lifts.values()) st.push([l.bottom, l.rec.name], [l.top, l.rec.name]);
  const out = []; for (const p of sim.rt.plotsById.values()) { if (p.occupied || !p.allowed.includes(typeId)) continue; const q = sim.quoteBuilding(typeId, p.id, variant); if (!q.ok && q.reason !== "money") continue; let b = null, bd = 1e9; for (const [s, n] of st) { const w = Math.hypot(s.x - p.x, s.z - p.z); if (w < bd) { bd = w; b = n; } } out.push({ p, bd: bd + (p.y < 1200 && typeId !== "parking" ? 400 : 0), n: b }); }
  return out.sort((a, b) => a.bd - b.bd);
}

function plotGo(i) {
  const b = S.build; if (!b || !b.spots || !b.spots.length) return; b.si = (i + b.spots.length) % b.spots.length; const p = b.spots[b.si].p; plotSet(p); world.focusOn(p.x, p.z, 185, 0.7, 0.8);
}
function plotSet(p) {
  const b = S.build; b.plot = p; b.quote = sim.quoteBuilding(b.typeId, p.id, b.variant); world.ghostBuilding(p.x, p.z, b.typeId, b.quote.ok, b.variant); const k = (b.spots || []).findIndex((s) => s.p === p); if (k >= 0) b.si = k; updateBuildBar();
}
function plotNear(pt) { const b = S.build; let r = null, d = 130; for (const s of b.spots || []) { const w = Math.hypot(s.p.x - pt.x, s.p.z - pt.z); if (w < d) { d = w; r = s.p; } } return r; }
function initAdvice() { $("adviceBox").addEventListener("click", adviceClick); $("spotPrev").addEventListener("click", () => { audio.play("click"); plotGo(S.build.si - 1); }); $("spotNext").addEventListener("click", () => { audio.play("click"); plotGo(S.build.si + 1); }); }
