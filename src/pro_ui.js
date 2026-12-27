/* =====================================================================
   PAVZA, TEKMOVALNI PRIKAZ IN NASTAVITVE PO ZAVIHKIH
   ===================================================================== */
const PUT = {
  sl: { pause: "Pavza", resume: "Nadaljuj", again: "Začni znova", quitR: "Končaj tekmo", quitF: "Končaj smučanje", assist: "Pomoč pri zavijanju", sound: "Zvok", radio: "Radio", next: "Naslednja proga", goldG: "zlata", silverG: "srebra", bronzeG: "brona", to: "Do {m} manjka {t} s", top: "Najboljša medalja je tvoja.", gates: "Vratca", speed: "Najvišja hitrost", pen: "Kazen", tabs: ["Splošno", "Vožnja", "Zvok", "Slika"], ctl: "Krmiljenje na tekmi", ctls: ["En palec", "Dva palca", "Gumba"], ctlH: ["Palec položi kamor koli. Levo in desno zavija, dol zavira.", "Drži levo ali desno polovico zaslona. Obe hkrati zavirata.", "Velika gumba zavijata, vmes je zavora."], hint: "Puščici levo in desno zavijata, dol zavira", steep: "Najstrmeje", gold: "zlato", silver: "srebro", bronze: "bron", reward: "Nagrada", ch: "Poglavje" },
  en: { pause: "Paused", resume: "Resume", again: "Restart", quitR: "End the race", quitF: "Stop skiing", assist: "Steering help", sound: "Sound", radio: "Radio", next: "Next course", goldG: "gold", silverG: "silver", bronzeG: "bronze", to: "{t} s short of {m}", top: "The best medal is yours.", gates: "Gates", speed: "Top speed", pen: "Penalty", tabs: ["General", "Skiing", "Sound", "Graphics"], ctl: "Race controls", ctls: ["One thumb", "Two thumbs", "Buttons"], ctlH: ["Put your thumb anywhere. Left and right steer, down brakes.", "Hold the left or right half of the screen. Both together brake.", "Two large buttons steer, the brake is between them."], hint: "Left and right arrows steer, down brakes", steep: "Steepest", gold: "gold", silver: "silver", bronze: "bronze", reward: "Reward", ch: "Chapter" },
  de: { pause: "Pause", resume: "Weiter", again: "Neu starten", quitR: "Rennen beenden", quitF: "Skifahren beenden", assist: "Lenkhilfe", sound: "Ton", radio: "Radio", next: "Nächste Strecke", goldG: "Gold", silverG: "Silber", bronzeG: "Bronze", to: "{t} s fehlen zu {m}", top: "Die beste Medaille gehört dir.", gates: "Tore", speed: "Höchsttempo", pen: "Strafe", tabs: ["Allgemein", "Fahren", "Ton", "Grafik"], ctl: "Steuerung im Rennen", ctls: ["Ein Daumen", "Zwei Daumen", "Tasten"], ctlH: ["Daumen irgendwo auflegen. Links und rechts lenkt, runter bremst.", "Linke oder rechte Bildschirmhälfte halten. Beide zusammen bremsen.", "Zwei große Tasten lenken, dazwischen ist die Bremse."], hint: "Pfeile links und rechts lenken, runter bremst", steep: "Steilste Stelle", gold: "Gold", silver: "Silber", bronze: "Bronze", reward: "Belohnung", ch: "Kapitel" }
};
const CTL = ["one", "two", "btn"], CTL_I = ['<path d="M12 21a5 5 0 0 0 5-5V8.500a2 2 0 0 0-4 0V4.500a2 2 0 0 0-4 0V14l-2-1.500a1.700 1.700 0 0 0-2.200 2.500L8.500 19.500A5 5 0 0 0 12 21z"/>', '<path d="M7 20c-2 0-3.500-1.500-3.500-3.500v-7a1.700 1.700 0 0 1 3.400 0V13M17 20c2 0 3.500-1.500 3.500-3.500v-7a1.700 1.700 0 0 0-3.400 0V13M12 4v16"/>', '<circle cx="6.500" cy="12" r="4.500"/><circle cx="17.500" cy="12" r="4.500"/><path d="M7.500 10 5.500 12l2 2M16.500 10l2 2-2 2"/>'];
/** Izbira krmiljenja: v pavzi in v nastavitvah */
function ctlPick() { const c = CTL.indexOf(SkiMode.ctl || "btn"); return `<div class="ctl"><h4>${esc(pu("ctl"))}</h4><div role="radiogroup">${CTL.map((k, i) => `<button role="radio" data-ctl="${k}" aria-checked="${i === c}"><svg viewBox="0 0 24 24">${CTL_I[i]}</svg>${esc(pu("ctls")[i])}</button>`).join("")}</div><p>${esc(pu("ctlH")[c])}</p></div>`; }
document.addEventListener("click", (e) => { const b = e.target.closest && e.target.closest("[data-ctl]"); if (!b) return; S.settings.ctl = SkiMode.ctl = b.dataset.ctl; saveSettings(); audio.play("click"); if (ski && ski.live) ski.setCtl(); document.querySelectorAll(".ctl").forEach((n) => { n.outerHTML = ctlPick(); }); });
const ctlHint = () => (matchMedia("(hover: hover) and (pointer: fine)").matches ? pu("hint") : pu("ctlH")[CTL.indexOf(SkiMode.ctl || "btn")]);
const pu = (k, v) => { let s = (PUT[getLanguage()] || PUT.en)[k]; if (v) for (const q in v) s = s.replace(`{${q}}`, v[q]); return s; };
let pauseEl = null;

/** Pavza med smučanjem: nikoli ne izgubiš vožnje z enim napačnim dotikom */
function skiPause() {
  if (pauseEl) { pauseEl._resume(); return true; } if (!ski.active || ski.fin || ski.cat || document.querySelector(".live-res")) return false;
  ski.paused = true; ski.input.keys.clear(); ski.input._knob && ski.input._knob(); const race = !!ski.race, live = !!ski.live && race, solo = live && liveRun && liveRun.mode !== "cup", r = ski.race;
  const el = (pauseEl = document.createElement("div")); el.className = "pz"; el.setAttribute("role", "dialog"); el.setAttribute("aria-modal", "true"); el.setAttribute("aria-label", pu("pause"));
  const tg = (k, on, l) => `<button class="pz-t" data-p="${k}" role="switch" aria-checked="${on}"><span>${esc(l)}</span><i></i></button>`;
  el.innerHTML = `<div class="pz-c"><div class="pz-h"><h2>${esc(pu("pause"))}</h2>${race ? `<p>${live ? `${esc(lname(ski.live.C))}, ` : ""}${liveT(r.t + ski.penalty)}${ski.course.gates.length ? `, ${esc(pu("gates").toLowerCase())} ${r.passed}/${ski.course.gates.length}` : ""}</p>` : ""}</div>
    <button class="pz-b go" data-p="go">${esc(pu("resume"))}</button>${solo ? `<button class="pz-b" data-p="again">${esc(pu("again"))}</button>` : ""}
    ${live ? ctlPick() : ""}<div class="pz-s">${tg("assist", SkiMode.assist, pu("assist"))}${tg("sound", S.settings.sound, pu("sound"))}<button class="pz-t" data-p="snd"><span>${esc(sn("t"))}: test</span>${SND_I}</button></div>
    <button class="pz-b end" data-p="end">${esc(pu(race ? "quitR" : "quitF"))}</button></div>`;
  document.body.appendChild(el); document.body.classList.add("ski-paused"); const shut = () => { pauseEl = null; el.remove(); document.body.classList.remove("ski-paused"); document.removeEventListener("keydown", key, true); };
  el._resume = () => { shut(); const cd = $("liveCd"); if (!live || !cd || ski.live.cd > 0) { ski.paused = false; return; } let n = 3; const tick = () => { if (pauseEl || !ski.active) return; if (n) { cd.textContent = String(n--); cd.className = "live-cd"; void cd.offsetWidth; cd.className = "live-cd on"; audio.play("tap"); setTimeout(tick, 520); } else { cd.className = "live-cd"; ski.paused = false; } }; tick(); };
  const key = (e) => { if (e.code === "Escape") { e.preventDefault(); e.stopPropagation(); el._resume(); } }; document.addEventListener("keydown", key, true);
  el.addEventListener("click", (e) => { const b = e.target.closest("[data-p]"); if (!b) return; audio.play("click"); const p = b.dataset.p; if (p === "go") el._resume(); else if (p === "again") { shut(); ski.paused = false; liveStart(liveRun); } else if (p === "snd") soundTest(); else if (p === "end") { shut(); ski.paused = false; ski.stop(); }
    else { const on = b.getAttribute("aria-checked") !== "true"; b.setAttribute("aria-checked", on); if (p === "assist") S.settings.assist = SkiMode.assist = on; else { S.settings.sound = on; audio.setEnabled(on); } saveSettings(); } });
  el.querySelector(".go").focus({ preventScroll: true }); audio.play("open"); return true;
}
document.addEventListener("visibilitychange", () => { if (document.hidden && S.ready && ski && ski.active && ski.race && !ski.paused) skiPause(); });

/** Vzdolžni profil proge z vratci */
function liveProfile(C) {
  const R = ski.liveRec(C), P = R.points, W = 320, H = 62, y1 = P[0].y, y0 = Math.min(...P.map((p) => p.y)), X = (s) => (s / R.length) * W, Y = (y) => 6 + (1 - (y - y0) / (y1 - y0 || 1)) * (H - 12); let st = 0, at = 0;
  for (let i = 0, j = 0; i < P.length; i++) { while (R.cum[i] - R.cum[j] > 60) j++; if (R.cum[i] - R.cum[j] > 45) { const g = (P[j].y - P[i].y) / (R.cum[i] - R.cum[j]); if (g > st) { st = g; at = (R.cum[i] + R.cum[j]) / 2; } } }
  const l = P.map((p, i) => `${X(R.cum[i]).toFixed(1)},${Y(p.y).toFixed(1)}`).join(" "), k = R.cum.findIndex((c) => c >= at);
  return `<div class="prf"><svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" aria-hidden="true"><polygon points="0,${H} ${l} ${W},${H}" fill="${C.col}" opacity=".16"/><polyline points="${l}" fill="none" stroke="${C.col}" stroke-width="3" vector-effect="non-scaling-stroke" stroke-linejoin="round"/></svg><i style="left:${((at / R.length) * 100).toFixed(1)}%;top:${((Y(P[Math.max(0, k)].y) / H) * 100).toFixed(1)}%"></i><div><span>${Math.round(y1)} m</span><span>${esc(pu("steep"))} ${Math.round(st * 100)} %</span><span>${Math.round(P[P.length - 1].y)} m</span></div></div>`;
}

/** Nastavitve: štirje zavihki namesto dolgega seznama */
function settingsTabs() {
  const g = document.querySelector("#settingsModal .settings-grid"); if (!g) return; let bar = g.querySelector(".stb");
  if (!bar) {
    const pane = [0, 1, 2, 3].map((i) => { const d = document.createElement("section"); d.className = "stp"; d.dataset.i = i; return d; }), map = { look: 0, sound: 2, gfx: 3, lang: 0 }; let cur = 0;
    for (const n of [...g.children]) { const h = n.matches("h3[data-l]") ? n.dataset.l : null; if (h) cur = map[h] ?? cur; if (n.matches(".settings-footer")) cur = 0; else if (!h && n.querySelector && n.querySelector("#saveSlots")) cur = 0; if (h && h !== "look" && h !== "lang") { n.remove(); continue; } pane[cur].appendChild(n); }
    const dr = document.createElement("div"); dr.className = "toggles"; for (const id of ["setAssist", "setHaptics", "setLiveWx", "setSnowfall"]) { const e = g.querySelector("#" + id) || pane.map((x) => x.querySelector("#" + id)).find(Boolean); if (e) dr.appendChild(e.closest("label")); } pane[1].appendChild(dr);
    const ft = pane[0].querySelector(".settings-footer"); if (ft) pane[0].appendChild(ft); const fps = ft && ft.querySelector(".fps-badge"); if (fps) pane[3].appendChild(fps);
    bar = document.createElement("div"); bar.className = "stb"; bar.setAttribute("role", "tablist"); for (let i = 0; i < 4; i++) { const b = document.createElement("button"); b.setAttribute("role", "tab"); b.dataset.i = i; bar.appendChild(b); } g.replaceChildren(bar, ...pane);
    bar.addEventListener("click", (e) => { const b = e.target.closest("button"); if (b) { audio.play("click"); pick(Number(b.dataset.i)); } });
  }
  { let c = g.querySelector(".ctl"); if (!c) { c = document.createElement("div"); g.querySelectorAll(".stp")[1].prepend(c); } c.outerHTML = ctlPick(); }
  function pick(i) { g._i = i; bar.querySelectorAll("button").forEach((b, k) => { b.textContent = pu("tabs")[k]; b.setAttribute("aria-selected", k === i); }); g.querySelectorAll(".stp").forEach((p, k) => { p.hidden = k !== i; }); g.scrollTop = 0; }
  pick(g._i || 0);
}

/** Prikaz tekme: čas na sredini, medalja, ki je še dosegljiva, in vratca po vrsti */
function duelHud(k, el, r) {
  const R = k.live.rv[0], L = r.p.length - 15, T = r.t + k.penalty; if (!R) return; if (!R.al) k._rivalAt(R, 0); let D = el.querySelector(".du"); if (!D) { D = document.createElement("div"); D.className = "du"; D.innerHTML = `<div><i></i><span>${esc(pl("you"))}</span></div><div><i></i><span>${esc(R.name)}</span></div><b></b>`; el.appendChild(D); D._e = [...D.querySelectorAll("i")]; D._b = D.querySelector("b"); D._s = D.querySelectorAll("span")[1]; }
  D._s.textContent = R.name; const me = clamp(r.p.cum[k.progressIdx] / L, 0, 1), f = Math.min(R.n - 1.001, r.t * 2), j = Math.floor(f), he = clamp((R.al[j] + (R.al[Math.min(R.n - 1, j + 1)] - R.al[j]) * (f - j)) / L, 0, 1); D._e[0].style.width = `${me * 100}%`; D._e[1].style.width = `${he * 100}%`;
  const n = performance.now(); if (!D._t || n - D._t > 220) { D._t = n; const d = r.t > 1.5 ? T - k._rivalAt(R, r.p.cum[k.progressIdx]) : 0; D._b.textContent = r.t > 1.5 ? `${d <= 0 ? "−" : "+"}${Math.abs(d).toFixed(2).replace(".", ",")}` : ""; D._b.className = d <= 0 ? "du-g" : "du-r"; }
}
function raceHud(k, el, r) {
  const du = !!(k.live && k.live.C.lane); el.classList.toggle("duel", du); if (du) duelHud(k, el, r);
  const n = k.course.gates.length, T = r.t + k.penalty, M = SkiMode.LIVE_MED, f = (s, d = 1) => { const m = Math.floor(s / 60); return `${m}:${(s - m * 60).toFixed(d).padStart(d + 3, "0").replace(".", ",")}`; };
  if (el._n !== n || !el.querySelector(".rh")) { el._n = n; el._k = ""; el.innerHTML = `<div class="rh"><b class="rh-t"></b><span class="rh-m"><i class="md"></i><b></b></span><div class="rh-g">${"<i></i>".repeat(n)}</div><em></em></div>`; el._e = { t: el.querySelector(".rh-t"), m: el.querySelector(".rh-m"), mb: el.querySelector(".rh-m b"), g: [...el.querySelectorAll(".rh-g i")], p: el.querySelector("em") }; }
  const E = el._e, t0 = f(T); if (E.t.textContent !== t0) E.t.textContent = t0; const live = !!k.live, q = !live || T <= r.ref ? "gold" : T <= r.ref * M.silver ? "silver" : T <= r.ref * M.bronze ? "bronze" : "";
  const key = `${r.next}|${q}|${k.penalty}|${(r.res || []).join("")}`; if (el._k === key) return; el._k = key; E.m.querySelector("i").className = `md ${q}`; E.m.style.visibility = q ? "" : "hidden"; if (q) E.mb.textContent = f(r.ref * (live ? M[q] : 1)); E.p.textContent = k.penalty ? `+${k.penalty} s` : ""; const R = r.res || []; E.g.forEach((e, i) => { e.className = R[i] === 1 ? "ok" : R[i] === 0 ? "no" : i === r.next ? "nx" : ""; });
}
