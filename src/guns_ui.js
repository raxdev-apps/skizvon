/* =====================================================================
   SNEŽNI TOPOVI: igralec izbere mesta ob progi in uro začetka,
   napoved temperature pove, koliko snega bo do jutra.
   ===================================================================== */
const GNT = {
  sl: { title: "Snežni topovi", place: "Tapni mesto ob progi", stock: "V skladišču: {n}", price: "Top stane {c}", h: "Začetek", est: "Do jutra", snow: "+{c} cm snega", vol: "{m} m³", en: "Elektrika {c}", none: "Postavi prvi top in izberi uro.", warm: "Pretoplo. Topovi delajo pod {t} °C.", partly: "Prve ure so pretople, topovi počakajo.", tar: "Po 22. uri je elektrika cenejša.", pile: "Na progi čaka {m} m³ snega", cat: "Razrini z ratrakom", up: "vrh", low: "dno", now: "Topovi delajo", chip: "Topovi: {n}", chipP: "Kupi snega: {m} m³", ready: "Topovi so naredili {m} m³ snega. Razrini ga z ratrakom.", staff: "Osebje je razrinilo kupe: +{c} cm snega. Z ratrakom bi ga bilo več.", add: "Postavi top {i} {s}", rem: "Pospravi top {i} {s}", l: "levo", d: "desno", empty: "Prosto mesto", done: "Končano" },
  en: { title: "Snow guns", place: "Tap a spot beside the piste", stock: "In storage: {n}", price: "A gun costs {c}", h: "Start", est: "By morning", snow: "+{c} cm of snow", vol: "{m} m³", en: "Power {c}", none: "Place your first gun and pick the hour.", warm: "Too warm. Guns run below {t} °C.", partly: "The first hours are too warm, the guns will wait.", tar: "Power is cheaper after 10 pm.", pile: "{m} m³ of snow is waiting on the piste", cat: "Spread it with the snowcat", up: "top", low: "bottom", now: "Guns are running", chip: "Guns: {n}", chipP: "Snow piles: {m} m³", ready: "The guns made {m} m³ of snow. Spread it with the snowcat.", staff: "The staff spread the piles: +{c} cm of snow. You would get more with the snowcat.", add: "Place gun {i} {s}", rem: "Store gun {i} {s}", l: "left", d: "right", empty: "Free spot", done: "Done" },
  de: { title: "Schneekanonen", place: "Tippe auf einen Platz neben der Piste", stock: "Im Lager: {n}", price: "Eine Kanone kostet {c}", h: "Beginn", est: "Bis zum Morgen", snow: "+{c} cm Schnee", vol: "{m} m³", en: "Strom {c}", none: "Stelle die erste Kanone auf und wähle die Uhrzeit.", warm: "Zu warm. Die Kanonen laufen unter {t} °C.", partly: "Die ersten Stunden sind zu warm, die Kanonen warten.", tar: "Nach 22 Uhr ist Strom billiger.", pile: "{m} m³ Schnee warten auf der Piste", cat: "Mit der Raupe verteilen", up: "oben", low: "unten", now: "Kanonen laufen", chip: "Kanonen: {n}", chipP: "Schneehaufen: {m} m³", ready: "Die Kanonen haben {m} m³ Schnee gemacht. Verteile ihn mit der Raupe.", staff: "Das Personal hat die Haufen verteilt: +{c} cm Schnee. Mit der Raupe wäre es mehr.", add: "Kanone {i} {s} aufstellen", rem: "Kanone {i} {s} einlagern", l: "links", d: "rechts", empty: "Freier Platz", done: "Fertig" }
};
const gn = (k, v) => { let s = (GNT[getLanguage()] || GNT.en)[k]; if (v) for (const q in v) s = s.replace(`{${q}}`, v[q]); return s; };
/** Oznaka na zemljevidu in v kartici proge */
const gunChip = (id) => { const r = sim.resortState.pistes.find((p) => p.id === id); if (!r || r.wip) return ""; const n = (r.guns || []).length, m = Math.round((r.guns || []).reduce((a, g) => a + g.v, 0)); return m > 15 ? gn("chipP", { m: fmtNumber(m) }) : gn("chip", { n }); };

function openGuns(id) {
  if (!sim.gunSlots(id)) return;
  let close = null;
  const html = () => {
    const S1 = sim.gunSlots(id), F = sim.gunForecast(id), rec = S1.rec, G = rec.guns || [], stock = sim.resortState.equipment.cannon || 0, m = Math.round(G.reduce((a, g) => a + g.v, 0)), at = (i, s) => G.find((g) => g.i === i && g.s === s);
    const lo = Math.min(...F.hours.map((h) => h.T), F.max - 1) - 1, hi = Math.max(...F.hours.map((h) => h.T), F.max + 1) + 1, Y = (T) => ((hi - T) / (hi - lo)) * 100;
    const spot = (i, s) => { const g = at(i, s), l = gn(g ? "rem" : "add", { i: i + 1, s: gn(s < 0 ? "l" : "d") }); return `<button class="gspot${g ? " on" : ""}" data-act="spot" data-arg="${i}:${s}" aria-label="${esc(l)}" aria-pressed="${!!g}">${g ? '<svg><use href="#i-gun"/></svg>' : "<i>+</i>"}</button>`; };
    const est = !G.length ? `<p class="gnote">${esc(gn("none"))}</p>` : !F.m3 ? `<p class="gnote w">${esc(gn("warm", { t: fmtNumber(F.max) }))}</p>` : `<div class="gest"><b>${esc(gn("snow", { c: fmtNumber(F.cm, 1) }))}</b><span>${esc(gn("vol", { m: fmtNumber(Math.round(F.m3)) }))}</span><span>${esc(gn("en", { c: fmtMoney(F.cost) }))}</span></div>${F.wait ? `<p class="gnote w">${esc(gn("partly"))}</p>` : F.h0 < 22 && F.h0 > 12 ? `<p class="gnote">${esc(gn("tar"))}</p>` : ""}`;
    return `<div class="ghead"><h2>${esc(gn("title"))}</h2><small>${esc(rec.name)} · ${fmtNumber(Math.round(S1.L / 10) * 10)} m</small></div>
      <div class="gcols"><div class="gmap"><small>${esc(gn("up"))}</small><div class="grows" style="--pc:${MAP_COL[rec.diff] || MAP_COL.blue}">${S1.a.map((a, i) => `<div>${spot(i, -1)}<span></span>${spot(i, 1)}</div>`).join("")}</div><small>${esc(gn("low"))}</small></div>
      <div class="gside"><p class="gprice">${esc(stock ? gn("stock", { n: stock }) : gn("price", { c: fmtMoney(EQUIPMENT.cannon.cost, true) }))}<br><small>${esc(gn("place"))}</small></p>
        <h3>${esc(gn("h"))}</h3><div class="ghrs">${[17, 19, 22, 0, 2].map((h) => `<button data-act="hour" data-arg="${h}" class="${h === F.h0 ? "on" : ""}" aria-pressed="${h === F.h0}">${String(h).padStart(2, "0")}</button>`).join("")}</div>
        <div class="gtemp" role="img" aria-label="${F.hours.map((h) => `${h.h}h ${Math.round(h.T)}°`).join(", ")}"><u style="top:${Y(F.max)}%"><em>${fmtNumber(F.max)}°</em></u>${F.hours.map((h) => `<span class="${h.on ? (h.q ? "on" : "bad") : ""}" style="--y:${Y(h.T)}%"></span>`).join("")}</div><div class="gax"><span>17</span><span>${Math.round(Math.min(...F.hours.map((h) => h.T)))} °C</span><span>06</span></div>
        <h3>${esc(gn("est"))}</h3>${est}</div></div>
      ${m > 15 ? `<div class="gpile"><span>${esc(gn("pile", { m: fmtNumber(m) }))}</span></div>` : ""}<div class="modal-actions gact">${m > 15 ? `<button class="btn btn-gold" data-act="cat"><svg><use href="#i-cat"/></svg>${esc(gn("cat"))}</button>` : ""}<button class="btn ${m > 15 ? "btn-ghost" : "btn-gold"}" data-act="close">${esc(gn("done"))}</button></div>`;
  };
  const draw = () => { const c = document.querySelector(".modal.guns .gwrap"), sc = c.querySelector(".gmap") ? c.querySelector(".gmap").scrollTop : 0; c.innerHTML = html(); const g = c.querySelector(".gmap"); if (g) g.scrollTop = sc; };
  close = openModal(`<div class="gwrap">${html()}</div>`, {
    spot: (arg) => { const [i, s] = arg.split(":").map(Number), r = sim.toggleGun(id, i, s); if (r.ok) { audio.play(r.on ? "build" : "click"); haptic(8); } else { toast(reasonText(r), "error"); audio.play("error"); } draw(); return true; },
    hour: (arg) => { sim.setGunHour(id, Number(arg)); draw(); return true; },
    cat: () => { close(); closeSkiMap(); enterCat(id); return true; }
  }, { cls: "guns", glow: false, wide: true });
}
