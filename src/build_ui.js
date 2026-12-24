/* =====================================================================
   GRADBIŠČE: seznam gradenj, odštevanje, oznake na gori, odprtje
   ===================================================================== */
const { fmtLong } = __sim;
const BI = {
  sl: {
    "job.now": "Dokončaj takoj", "rx.gem": "Trgovina in diamanti", "fest.title": "Dogodki", "fest.gig": "Koncert na Plaži", "fest.cup": "Pokal Krvavca", "fest.gigS": "od 14.30 do 20.30 · ognjemet", "fest.cupS": "od 10.00 do 14.00 · Poligon FIS", "fest.book": "Organiziraj: {name} · {cost}", "fest.today": "Danes ob {h}", "fest.tmr": "Jutri ob {h}", "fest.live": "V živo", "fest.liveTo": "V živo do {h}",
    "fest.join": "Nastopi na tekmi", "fest.booked": "{name}: {when}", "fest.r.active": "Dogodek je že napovedan.", "fest.r.stage": "Koncert potrebuje oder: nadgradi Plažo na stopnjo 3.", "fest.r.piste": "Najprej zgradi progo Poligon FIS.", "fest.r.rest": "Naslednjič čez {n} dni.", "fest.r.stageS": "Plaža stopnje 3", "fest.r.pisteS": "Potrebuje Poligon FIS", "fest.r.restS": "Čez {n} dni",
    "fest.gigLive": "Koncert na Plaži se začenja!", "fest.cupLive": "Pokal Krvavca se začenja!", "fest.gigDone": "Koncert: {crowd} obiskovalcev, +{money}", "fest.cupDone": "Pokal: zmagal je {winner} ({time}), +{money}", "fest.cupWin": "Zmagal si na Pokalu Krvavca! +{money}", "fest.cupYou": "Tvoje mesto: {n}. od {m}, nagrada {prize}", "fest.rank": "Pokal: {n}. mesto od {m}",
    "job.started": "Delavci začenjajo: {name} ({time})", "job.queued": "V čakalni vrsti: {name} ({time})",
    "job.title": "Gradbišče", "job.idle": "Ekipa čaka na delo", "job.wait": "čaka", "job.crews": "Ekipe {a}/{b}", "job.hire": "Najemi ekipo · {cost}", "job.hireLv": "Nova ekipa na ravni {level}",
    "job.boost": "Medalja pri smučanju skrajša gradnjo: zlata 10 min, srebrna 6, bronasta 3.", "job.boosted": "Gradnja hitrejša za {time}",
    "job.open": "Odprto: {name}", "job.up": "Prenovljeno: {name}", "job.away": "Zgrajeno, ko te ni bilo", "job.see": "Poglej",
    "job.p2": "Širša proga, mreže in startni lok", "job.p3": "Snežni topovi", "job.p4": "Reflektorji za nočno smuko",
    "job.upP": "Nadgradi: {what} · {cost} · {time}", "job.upL": "Nadgradi v {type} · {cost} · {time}", "job.level": "Stopnja {n}/4", "job.real": "V resnici", "job.left": "Še {time}",
    "reason.wip": "Tu se že gradi.", "reason.max": "Najvišja stopnja je dosežena.", "job.time": "gradnja {time}", "ui.start": "Začni",
    "plz.name": "Na Plaži", "plz.hint": "Hrana, pijača in glasba sredi smučišča", "plz.type": "Zabavišče · stopnja {n}/4", "plz.guests": "Gostje na terasi", "plz.today": "Prihodek danes", "plz.peak": "Vrhunec", "plz.peakV": "14.30 do 17.30",
    "plz.u2": "Burgerji, kuhano vino in mize", "plz.u3": "DJ oder, plesišče in lučke", "plz.u4": "Iglu bar, ognjišče in luči", "plz.level": "Na voljo na ravni {level}",
    "tour.name": "Dolgi spust", "tour.done": "Dolgi spust opravljen", "tour.btn": "Dolgi spust · {km} km", "tour.boost": "Gradnja hitrejša za {time}",
    "en.tired": "Noge postajajo težke", "en.tiredH": "Ustavi se na Plaži in se okrepčaj", "en.empty": "Moči je zmanjkalo", "en.emptyH": "Do Plaže te lahko odpelje ratrak", "en.noRace": "Preutrujen za tekmo",
    "en.stop": "Ustavi se na Plaži", "en.taxi": "Ratrak do Plaže", "en.pick": "Kot lastnik ješ zastonj. Kaj boš?", "en.full": "Spočit in pripravljen.", "en.go": "Naprej na smuči", "en.lock": "Plaža, stopnja {n}", "en.buff": "{m} min manj utrujenosti", "en.dec": ",", "en.chip": "moč {n} %", "en.eat": "Okrepi se na Plaži",
    "sn.tea": "Vroč čaj", "sn.sandwich": "Sendvič", "sn.burger": "Burger", "sn.sausage": "Kranjska v žemlji", "sn.crepe": "Palačinke", "sn.choco": "Vroča čokolada", "sn.igloo": "Iglu krožnik",
    "demo.go": "Ogled: Krvavec danes, vse zgrajeno", "demo.goH": "Odpre dokončan Krvavec s pravimi žičnicami. Tvoja igra ostane shranjena.", "demo.back": "Nazaj v mojo igro", "demo.backH": "Zapustiš ogled in nadaljuješ, kjer si končal.",
    "wx.set": "Vreme kot zdaj na Krvavcu", "wx.now": "Na Krvavcu je zdaj {temp} °C, {what}"
  },
  en: {
    "job.now": "Finish now", "rx.gem": "Shop and diamonds", "fest.title": "Events", "fest.gig": "Concert at Na Plaži", "fest.cup": "Krvavec Cup", "fest.gigS": "14:30 to 20:30 · fireworks", "fest.cupS": "10:00 to 14:00 · Poligon FIS", "fest.book": "Host: {name} · {cost}", "fest.today": "Today at {h}", "fest.tmr": "Tomorrow at {h}", "fest.live": "Live", "fest.liveTo": "Live until {h}",
    "fest.join": "Enter the race", "fest.booked": "{name}: {when}", "fest.r.active": "This event is already booked.", "fest.r.stage": "A concert needs a stage: upgrade Na Plaži to tier 3.", "fest.r.piste": "Build the Poligon FIS piste first.", "fest.r.rest": "Available again in {n} days.", "fest.r.stageS": "Needs Na Plaži tier 3", "fest.r.pisteS": "Needs Poligon FIS", "fest.r.restS": "In {n} days",
    "fest.gigLive": "The concert at Na Plaži is starting!", "fest.cupLive": "The Krvavec Cup is starting!", "fest.gigDone": "Concert: {crowd} visitors, +{money}", "fest.cupDone": "Cup: {winner} won ({time}), +{money}", "fest.cupWin": "You won the Krvavec Cup! +{money}", "fest.cupYou": "You finished {n} of {m}, prize {prize}", "fest.rank": "Cup: place {n} of {m}",
    "job.started": "Crew at work: {name} ({time})", "job.queued": "Queued: {name} ({time})",
    "job.title": "Construction", "job.idle": "Crew is waiting for work", "job.wait": "queued", "job.crews": "Crews {a}/{b}", "job.hire": "Hire a crew · {cost}", "job.hireLv": "New crew at level {level}",
    "job.boost": "Ski medals speed up construction: gold 10 min, silver 6, bronze 3.", "job.boosted": "Construction sped up by {time}",
    "job.open": "Now open: {name}", "job.up": "Rebuilt: {name}", "job.away": "Built while you were away", "job.see": "Show me",
    "job.p2": "Wider run, nets and start arch", "job.p3": "Snow cannons", "job.p4": "Floodlights for night skiing",
    "job.upP": "Upgrade: {what} · {cost} · {time}", "job.upL": "Upgrade to {type} · {cost} · {time}", "job.level": "Tier {n}/4", "job.real": "In reality", "job.left": "{time} left",
    "reason.wip": "Construction is already under way here.", "reason.max": "Top tier reached.", "job.time": "takes {time}", "ui.start": "Start",
    "plz.name": "Na Plaži", "plz.hint": "Food, drinks and music in the heart of the resort", "plz.type": "Après-ski · tier {n}/4", "plz.guests": "Guests on the terrace", "plz.today": "Income today", "plz.peak": "Peak hours", "plz.peakV": "14:30 to 17:30",
    "plz.u2": "Burgers, mulled wine and tables", "plz.u3": "DJ stage, dance floor and lights", "plz.u4": "Igloo bar, fire pit and light show", "plz.level": "Available at level {level}",
    "tour.name": "The long run", "tour.done": "Long run complete", "tour.btn": "The long run · {km} km", "tour.boost": "Construction sped up by {time}",
    "en.tired": "Your legs are getting heavy", "en.tiredH": "Stop at Na Plaži for a bite", "en.empty": "You are out of energy", "en.emptyH": "A snowcat can take you to Na Plaži", "en.noRace": "Too tired to race",
    "en.stop": "Stop at Na Plaži", "en.taxi": "Snowcat to Na Plaži", "en.pick": "The owner eats for free. What will it be?", "en.full": "Rested and ready.", "en.go": "Back on the skis", "en.lock": "Na Plaži, tier {n}", "en.buff": "{m} min of slower fatigue", "en.dec": ".", "en.chip": "energy {n} %", "en.eat": "Eat at Na Plaži",
    "sn.tea": "Hot tea", "sn.sandwich": "Sandwich", "sn.burger": "Burger", "sn.sausage": "Carniolan sausage roll", "sn.crepe": "Pancakes", "sn.choco": "Hot chocolate", "sn.igloo": "Igloo platter",
    "demo.go": "Tour: Krvavec today, fully built", "demo.goH": "Opens the finished resort with its real lifts. Your own game stays saved.", "demo.back": "Back to my game", "demo.backH": "Leaves the tour and continues where you stopped.",
    "wx.set": "Weather as on Krvavec right now", "wx.now": "On Krvavec it is now {temp} °C, {what}"
  }
};
BI.de = BI.en;
const SKI_TX = {
  sl: { "ski.c.tuck": "Smuk", "ski.c.tuck.t": "Drži Smuk in vleci levo ali desno", "ski.c.tuck.k": "Pritisni F, s puščicama zavijaj", "ski.smuk": "Smuk", "sc.packed": "Urejen sneg", "sc.hard": "Trd sneg", "sc.ice": "Led", "sc.fresh": "Nov sneg", "sc.firn": "Srenj", "sc.wet": "Južen sneg", "sc.deep": "Celec", "sc.crust": "Skorja", "sc.wetOff": "Težek južen sneg",
    "off.head": "Zunaj proge", "off.main": "Pazi na drevesa in skale", "off.back": "Nazaj na progo", "off.skip": "Preskoči", "hp.low": "Hudo si potolčen", "hp.lowH": "Še en padec in pride helikopter", "hp.out": "Poškodovan", "hp.heli": "Helikopter je na poti",
    "cl.name": "Bolnišnica na Plaži", "cl.text": "Pokrpan si in spet cel. Zdravje 100 %.", "cl.go": "Nazaj na smuči", "cl.eat": "Na Plažo" },
  en: { "ski.c.tuck": "Tuck", "ski.c.tuck.t": "Hold Tuck and drag left or right", "ski.c.tuck.k": "Press F, steer with the arrows", "ski.smuk": "Tuck", "sc.packed": "Groomed", "sc.hard": "Firm snow", "sc.ice": "Ice", "sc.fresh": "Fresh snow", "sc.firn": "Spring corn", "sc.wet": "Slush", "sc.deep": "Deep snow", "sc.crust": "Crust", "sc.wetOff": "Heavy slush",
    "off.head": "Off piste", "off.main": "Watch out for trees and rocks", "off.back": "Back to the piste", "off.skip": "Skip", "hp.low": "You are badly bruised", "hp.lowH": "One more fall and the helicopter comes", "hp.out": "Injured", "hp.heli": "The helicopter is on its way",
    "cl.name": "Na Plaži hospital", "cl.text": "All patched up. Health 100 %.", "cl.go": "Back to skiing", "cl.eat": "To Na Plaži" },
  de: { "ski.c.tuck": "Hocke", "ski.c.tuck.t": "Halte Hocke und ziehe nach links oder rechts", "ski.c.tuck.k": "Drücke F, lenke mit den Pfeiltasten", "ski.smuk": "Hocke", "sc.packed": "Präpariert", "sc.hard": "Harter Schnee", "sc.ice": "Eis", "sc.fresh": "Neuschnee", "sc.firn": "Firn", "sc.wet": "Sulzschnee", "sc.deep": "Tiefschnee", "sc.crust": "Harsch", "sc.wetOff": "Schwerer Sulz",
    "off.head": "Abseits der Piste", "off.main": "Achte auf Bäume und Felsen", "off.back": "Zurück zur Piste", "off.skip": "Überspringen", "hp.low": "Du bist schwer angeschlagen", "hp.lowH": "Noch ein Sturz und der Heli kommt", "hp.out": "Verletzt", "hp.heli": "Der Hubschrauber ist unterwegs",
    "cl.name": "Krankenhaus Na Plaži", "cl.text": "Wieder zusammengeflickt. Gesundheit 100 %.", "cl.go": "Zurück auf die Ski", "cl.eat": "Zu Na Plaži" }
};
for (const k of Object.keys(SKI_TX)) Object.assign(BI[k] = BI[k] || {}, SKI_TX[k]);
for (const k of Object.keys(BI)) if (I18N[k]) Object.assign(I18N[k], BI[k]);

const REAL_NAMES = { sl: { chair1: "enosedežnica", chair2: "dvosedežnica", chair4: "štirisedežnica", chair6: "šestsedežnica", chair6h: "ogrevana šestsedežnica", tbar: "vlečnica", gondola: "kabinska žičnica" }, en: { chair1: "single chair", chair2: "double chair", chair4: "quad chair", chair6: "six-seater", chair6h: "heated six-seater", tbar: "drag lift", gondola: "gondola" } };
function realText(bpId) {
  const bp = S.d && S.d.lifts.find((l) => l.id === bpId);
  if (!bp || !bp.real) return "";
  const n = (REAL_NAMES[getLanguage()] || REAL_NAMES.en)[bp.real] || bp.real;
  return bp.realYear ? `${n} (${bp.realYear})` : n;
}

let jobTags = new Map();
function jobPos(j) {
  const rt = sim.rt;
  if (j.kind === "lift") { const l = rt.lifts.get(j.ref); return l && { x: l.bottom.x, z: l.bottom.z, h: 34, d: 420 }; }
  if (j.kind === "piste") { const p = rt.pistes.get(j.ref); if (!p) return null; const q = p.points[Math.floor(j.p * (p.points.length - 1))]; return { x: q.x, z: q.z, h: 14, d: 480 }; }
  if (j.kind === "plaza") return { x: PLZ.x, z: PLZ.z, h: 16, d: 170 };
  const b = sim.resortState.buildings.find((q) => q.id === j.ref); return b && { x: b.x, z: b.z, h: 26, d: 260 };
}

function initBuildUi() {
  const el = document.createElement("section");
  el.id = "siteBox"; el.className = "site-box glass";
  el.innerHTML = `<button class="site-head" type="button"><svg viewBox="0 0 24 24"><path d="M4 21V4h2v17M4 5h16M18 5v5M15.5 10h5v3h-5zM6 9l6-4M9 21v-6h8v6" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round"/></svg><b></b><span></span></button><div class="site-body"></div>`;
  { const fr = document.createElement("div"); fr.id = "festRows"; el.appendChild(fr); fr.addEventListener("click", (e) => { const b = e.target.closest("[data-festgo]"); if (b) { audio.init(); festGo(b.dataset.festgo); } }); }
  $("app").appendChild(el);
  el.querySelector(".site-head").addEventListener("click", () => { el.classList.toggle("is-open"); renderSites(true); });
  el.addEventListener("click", (e) => {
    const b = e.target.closest("[data-site]");
    if (!b) return;
    if (b.dataset.site === "now") { if (SHOP) SHOP.open("hitro"); return; }
    if (b.dataset.site === "hire") {
      const r = sim.hireCrew();
      if (r.ok) { audio.play("cash"); renderSites(true); } else { toast(reasonText(r), "error"); audio.play("error"); }
      return;
    }
    const j = sim.jobsView().find((q) => q.id === b.dataset.site), p = j && jobPos(j);
    if (p) world.focusOn(p.x, p.z, p.d, 1.2);
  });
}

let siteKey = "", festKey = "";
const festH = (k) => (k === "gig" ? ["14.30", "20.30"] : ["10.00", "14.00"]);
function festWhen(k, e) { const [a, b] = festH(k); return e.live ? t("fest.liveTo", { h: b }) : t(e.day <= sim.state.day ? "fest.today" : "fest.tmr", { h: a }); }
/** Vrstici z napovedanimi dogodki pod gradbiščem in kartici v Upravljanju */
function renderFest() {
  const F = sim.resortState.fest || {}, box = $("festRows"); if (!box) return;
  const key = ["gig", "cup"].map((k) => (F[k] ? k + F[k].live + F[k].day + sim.state.day : "")).join("|") + getLanguage() + (F.gig && F.gig.live ? 0 : sim.sunLive());
  if (key !== festKey) { festKey = key; const sn = F.gig && F.gig.live ? 0 : sim.sunLive(); box.innerHTML = (sn ? `<button type="button" class="fest-row live" data-festgo="gig"><i></i><b>${esc(wt("row" + sn))}</b><span>${esc(wt("till"))}</span></button>` : "") + ["gig", "cup"].filter((k) => F[k]).map((k) => `<button type="button" class="fest-row${F[k].live ? " live" : ""}" data-festgo="${k}"><i></i><b>${esc(t("fest." + k))}</b><span>${esc(k === "cup" && F[k].live ? t("fest.join") : festWhen(k, F[k]))}</span></button>`).join(""); }
  document.querySelectorAll("[data-fest]").forEach((c) => { const k = c.dataset.fest, q = sim.quoteFest(k), e = q.cur; c.classList.toggle("is-selected", !!e); c.classList.toggle("locked", q.reason === "stage" || q.reason === "piste"); setText(c.querySelector(".bc-stats"), e ? festWhen(k, e) : q.ok ? t("fest." + k + "S") : t("fest.r." + q.reason + "S", { n: q.days })); setText(c.querySelector(".bc-price"), fmtMoney(q.cost)); });
}
function bookFest(k) {
  const q = sim.quoteFest(k); if (!q.ok) { toast(t("fest.r." + q.reason, { n: q.days }), "warn"); audio.play("error"); return q; }
  const r = sim.bookFest(k); if (!r.ok) { toast(reasonText(r), "error"); audio.play("error"); return r; }
  audio.play("chime"); toast(t("fest.booked", { name: t("fest." + k), when: festWhen(k, r.e).toLowerCase() }), "success"); renderFest(); return r;
}
function festGo(k) {
  const e = (sim.resortState.fest || {})[k]; if (!e && !(k === "gig" && sim.sunLive())) return;
  if (k === "gig") { world.focusOn(PLZ.x, PLZ.z, 95, 1.4); return; }
  if (!e.live) { const p = world.pistes.get(e.id); if (p) { const q = p.points[Math.floor(p.points.length / 2)]; world.focusOn(q.x, q.z, 330, 1.4); } return; }
  const p = world.pistes.get(e.id); if (!p) return; hideContext(); enterSki(e.id); if (ski.active) ski.retryRace(p);
}
function initFest() {
  sim.on("fest", ({ kind, phase, e, out }) => {
    if (phase === "live") { banner(t("fest." + kind + "Live"), "i-star"); audio.play("fanfare"); }
    if (phase === "done") {
      if (kind === "gig") toast(t("fest.gigDone", { crowd: fmtNumber(out.crowd), money: fmtMoney(out.money) }), "gold");
      else { toast(out.winner ? t("fest.cupDone", { winner: out.winner, time: `${out.time.toFixed(2).replace(".", ",")} s`, money: fmtMoney(out.money) }) : t("fest.cupWin", { money: fmtMoney(out.money + out.prize) }), "gold"); if (out.winner && out.rank) toast(t("fest.cupYou", { n: out.rank, m: out.of, prize: fmtMoney(out.prize) }), "gold"); }
    }
    festKey = "";
  });
}
function renderSites(force) {
  const el = $("siteBox");
  if (!el || !sim || !sim.rt) return;
  renderFest();
  const jobs = sim.jobsView(), rs = sim.resortState, act = jobs.filter((j) => j.active), head = el.querySelector(".site-head");
  const next = act.length ? Math.min(...act.map((j) => j.left)) : 0;
  setText(head.children[1], act.length ? `${t("job.title")} · ${jobs.length}` : t("job.title"));
  setText(head.children[2], act.length ? fmtLong(next) : t("job.idle"));
  el.classList.toggle("is-idle", !act.length);
  const key = jobs.map((j) => j.id + j.active).join() + (SHOP && next > 60 ? "g" : "") + rs.crews + (sim.extraCrew || 0) + sim.state.level + el.classList.contains("is-open");
  const body = el.querySelector(".site-body");
  if (force || key !== siteKey) {
    siteKey = key;
    const q = sim.crewCost();
    body.innerHTML = jobs.map((j) => `<button type="button" class="site-row" data-site="${j.id}"><span><b>${esc(j.name)}</b><em></em></span><i><u></u></i></button>`).join("") +
      `<div class="site-foot"><span>${esc(t("job.crews", { a: act.length, b: rs.crews + (sim.extraCrew || 0) }))}</span>${q ? (sim.state.level >= q.level ? `<button type="button" class="btn btn-sm btn-gold" data-site="hire">${esc(t("job.hire", { cost: fmtMoney(q.cost, true) }))}</button>` : `<small>${esc(t("job.hireLv", { level: q.level }))}</small>`) : ""}</div>` +
      (SHOP && next > 60 ? `<button type="button" class="btn btn-sm btn-ghost site-now" data-site="now">${esc(t("job.now"))} · 2 💎</button>` : "") + (act.length ? `<p>${esc(t("job.boost"))}</p>` : "");
  }
  const rows = body.querySelectorAll(".site-row");
  jobs.forEach((j, i) => { if (!rows[i]) return; setText(rows[i].querySelector("em"), j.active ? fmtLong(j.left) : t("job.wait")); rows[i].querySelector("u").style.width = `${(j.p * 100).toFixed(1)}%`; });
}

/** Odštevalnik nad vsakim gradbiščem */
function placeJobTags() {
  const jobs = sim.jobsView(), cam = world.camera, layer = $("job-layer"), ski0 = S.mode === "ski";
  const W = window.innerWidth, H = window.innerHeight, seen = new Set(), put = [];
  for (const j of jobs) {
    if (!j.active) continue;
    const p = jobPos(j);
    if (!p) continue;
    seen.add(j.id);
    let el = jobTags.get(j.id);
    if (!el) { el = document.createElement("div"); el.className = "job-tag"; el.innerHTML = `<b></b><span></span><i><u></u></i>`; layer.appendChild(el); jobTags.set(j.id, el); setText(el.children[0], j.name); }
    const v = cam.position.clone().set(p.x, world.gy(p.x, p.z) + p.h, p.z), dist = v.distanceTo(cam.position);
    v.project(cam);
    const on = v.z < 1 && Math.abs(v.x) < 1.05 && Math.abs(v.y) < 1.05 && dist < (ski0 ? 700 : 9000);
    el.style.display = on ? "" : "none";
    if (!on) continue;
    setText(el.children[1], fmtLong(j.left));
    el.children[2].firstChild.style.width = `${(j.p * 100).toFixed(1)}%`;
    const sx = (v.x * 0.5 + 0.5) * W; let sy = (0.5 - v.y * 0.5) * H;
    while (put.some((q) => Math.abs(q[0] - sx) < 130 && Math.abs(q[1] - sy) < 50)) sy -= 52;
    put.push([sx, sy]);
    el.style.transform = `translate(${sx.toFixed(1)}px,${sy.toFixed(1)}px) translate(-50%,-100%)`;
  }
  for (const [id, el] of jobTags) if (!seen.has(id)) { el.remove(); jobTags.delete(id); }
}

function onBuilt(e) {
  const p = jobPos({ kind: e.kind, ref: e.id, p: 0.2 });
  audio.play("fanfare"); haptic([20, 40, 20, 40]);
  banner(t(e.to ? "job.up" : "job.open", { name: e.name }), e.kind === "lift" ? "i-lift" : e.kind === "piste" ? "i-slope" : "i-hut");
  if (!p) return;
  world.celebrate(p.x, p.z, 10);
  if (S.mode === "build" && !S.build && S.ready) world.focusOn(p.x, p.z, p.d, 1.6);
  renderSites(true);
}

function showAway(list) {
  openModal(`<h2>${esc(t("job.away"))}</h2><ul class="away-list">${list.map((d) => `<li>${esc(d.name)}</li>`).join("")}</ul><div class="modal-actions" style="grid-template-columns:1fr;margin-top:14px"><button class="btn btn-gold" data-act="see">${esc(t("job.see"))}</button></div>`,
    { see: () => { const d = list[list.length - 1], p = jobPos({ kind: d.kind, ref: d.id, p: 0.2 }); if (p) { world.focusOn(p.x, p.z, p.d, 1.6); world.celebrate(p.x, p.z, 10); } } });
}
