/* =====================================================================
   PAVZA, TEKMOVALNI PRIKAZ IN NASTAVITVE PO ZAVIHKIH
   ===================================================================== */
const PUT = {
  sl: { pause: "Pavza", resume: "Nadaljuj", again: "Začni znova", quitR: "Končaj tekmo", quitF: "Končaj smučanje", assist: "Pomoč pri zavijanju", sound: "Zvok", radio: "Radio", next: "Naslednja proga", goldG: "zlata", silverG: "srebra", bronzeG: "brona", to: "Do {m} manjka {t} s", top: "Najboljša medalja je tvoja.", gates: "Vratca", speed: "Najvišja hitrost", pen: "Kazen", tabs: ["Splošno", "Vožnja", "Zvok", "Slika"], hint: "Drsnik vleci levo in desno", steep: "Najstrmeje", gold: "zlato", silver: "srebro", bronze: "bron", reward: "Nagrada", ch: "Poglavje" },
  en: { pause: "Paused", resume: "Resume", again: "Restart", quitR: "End the race", quitF: "Stop skiing", assist: "Steering help", sound: "Sound", radio: "Radio", next: "Next course", goldG: "gold", silverG: "silver", bronzeG: "bronze", to: "{t} s short of {m}", top: "The best medal is yours.", gates: "Gates", speed: "Top speed", pen: "Penalty", tabs: ["General", "Skiing", "Sound", "Graphics"], hint: "Drag the slider left and right", steep: "Steepest", gold: "gold", silver: "silver", bronze: "bronze", reward: "Reward", ch: "Chapter" },
  de: { pause: "Pause", resume: "Weiter", again: "Neu starten", quitR: "Rennen beenden", quitF: "Skifahren beenden", assist: "Lenkhilfe", sound: "Ton", radio: "Radio", next: "Nächste Strecke", goldG: "Gold", silverG: "Silber", bronzeG: "Bronze", to: "{t} s fehlen zu {m}", top: "Die beste Medaille gehört dir.", gates: "Tore", speed: "Höchsttempo", pen: "Strafe", tabs: ["Allgemein", "Fahren", "Ton", "Grafik"], hint: "Zieh den Regler nach links und rechts", steep: "Steilste Stelle", gold: "Gold", silver: "Silber", bronze: "Bronze", reward: "Belohnung", ch: "Kapitel" }
};
const pu = (k, v) => { let s = (PUT[getLanguage()] || PUT.en)[k]; if (v) for (const q in v) s = s.replace(`{${q}}`, v[q]); return s; };
let pauseEl = null;

/** Pavza med smučanjem: nikoli ne izgubiš vožnje z enim napačnim dotikom */
function skiPause() {
  if (pauseEl) { pauseEl._resume(); return true; } if (!ski.active || ski.fin || ski.cat || document.querySelector(".live-res")) return false;
  ski.paused = true; ski.input.keys.clear(); ski.input._knob && ski.input._knob(); const race = !!ski.race, live = !!ski.live && race, solo = live && liveRun && liveRun.mode !== "cup", r = ski.race;
  const el = (pauseEl = document.createElement("div")); el.className = "pz"; el.setAttribute("role", "dialog"); el.setAttribute("aria-modal", "true"); el.setAttribute("aria-label", pu("pause"));
  const tg = (k, on, l) => `<button class="pz-t" data-p="${k}" role="switch" aria-checked="${on}"><span>${esc(l)}</span><i></i></button>`;
  el.innerHTML = `<div class="pz-c"><div class="pz-h"><h2>${esc(pu("pause"))}</h2>${race ? `<p>${live ? `${esc(lv(ski.live.C.id))}, ` : ""}${liveT(r.t + ski.penalty)}, ${esc(pu("gates").toLowerCase())} ${r.passed}/${ski.course.gates.length}</p>` : ""}</div>
    <button class="pz-b go" data-p="go">${esc(pu("resume"))}</button>${solo ? `<button class="pz-b" data-p="again">${esc(pu("again"))}</button>` : ""}
    <div class="pz-s">${tg("assist", SkiMode.assist, pu("assist"))}${tg("sound", S.settings.sound, pu("sound"))}</div>
    <button class="pz-b end" data-p="end">${esc(pu(race ? "quitR" : "quitF"))}</button></div>`;
  document.body.appendChild(el); document.body.classList.add("ski-paused"); const shut = () => { pauseEl = null; el.remove(); document.body.classList.remove("ski-paused"); document.removeEventListener("keydown", key, true); };
  el._resume = () => { shut(); const cd = $("liveCd"); if (!live || !cd || ski.live.cd > 0) { ski.paused = false; return; } let n = 3; const tick = () => { if (pauseEl || !ski.active) return; if (n) { cd.textContent = String(n--); cd.className = "live-cd"; void cd.offsetWidth; cd.className = "live-cd on"; audio.play("tap"); setTimeout(tick, 520); } else { cd.className = "live-cd"; ski.paused = false; } }; tick(); };
  const key = (e) => { if (e.code === "Escape") { e.preventDefault(); e.stopPropagation(); el._resume(); } }; document.addEventListener("keydown", key, true);
  el.addEventListener("click", (e) => { const b = e.target.closest("[data-p]"); if (!b) return; audio.play("click"); const p = b.dataset.p; if (p === "go") el._resume(); else if (p === "again") { shut(); ski.paused = false; liveStart(liveRun); } else if (p === "end") { shut(); ski.paused = false; ski.stop(); }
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
  function pick(i) { g._i = i; bar.querySelectorAll("button").forEach((b, k) => { b.textContent = pu("tabs")[k]; b.setAttribute("aria-selected", k === i); }); g.querySelectorAll(".stp").forEach((p, k) => { p.hidden = k !== i; }); g.scrollTop = 0; }
  pick(g._i || 0);
}

/** Prikaz tekme: čas na sredini, medalja, ki je še dosegljiva, in vratca po vrsti */
function raceHud(k, el, r) {
  const n = k.course.gates.length, T = r.t + k.penalty, M = SkiMode.LIVE_MED, f = (s, d = 1) => { const m = Math.floor(s / 60); return `${m}:${(s - m * 60).toFixed(d).padStart(d + 3, "0").replace(".", ",")}`; };
  if (el._n !== n || !el.querySelector(".rh")) { el._n = n; el._k = ""; el.innerHTML = `<div class="rh"><b class="rh-t"></b><span class="rh-m"><i class="md"></i><b></b></span><div class="rh-g">${"<i></i>".repeat(n)}</div><em></em></div>`; el._e = { t: el.querySelector(".rh-t"), m: el.querySelector(".rh-m"), mb: el.querySelector(".rh-m b"), g: [...el.querySelectorAll(".rh-g i")], p: el.querySelector("em") }; }
  const E = el._e, t0 = f(T); if (E.t.textContent !== t0) E.t.textContent = t0; const live = !!k.live, q = !live || T <= r.ref ? "gold" : T <= r.ref * M.silver ? "silver" : T <= r.ref * M.bronze ? "bronze" : "";
  const key = `${r.next}|${q}|${k.penalty}|${(r.res || []).join("")}`; if (el._k === key) return; el._k = key; E.m.querySelector("i").className = `md ${q}`; E.m.style.visibility = q ? "" : "hidden"; if (q) E.mb.textContent = f(r.ref * (live ? M[q] : 1)); E.p.textContent = k.penalty ? `+${k.penalty} s` : ""; const R = r.res || []; E.g.forEach((e, i) => { e.className = R[i] === 1 ? "ok" : R[i] === 0 ? "no" : i === r.next ? "nx" : ""; });
}
