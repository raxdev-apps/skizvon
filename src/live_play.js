/* =====================================================================
   LIVESKI: štirje deli. Freeski, Race, normalne proge in izzivi
   ===================================================================== */
const PLT = {
  sl: { free: "Freeski", races: "Race", runs: "Proge", play: "Izzivi", par: "Paralelni slalom", parS: "Dvoboj na izpadanje", parD: "Križišče 2. Dva hkrati, zmagovalec gre naprej.", steep: "Naklon", avg: "povprečno", dg: "lahka", db: "srednja", dr: "zahtevna", dk: "zelo zahtevna", df: "celec", r0: "Četrtfinale", r1: "Polfinale", r2: "Finale", vsN: "Proti: {n}", lvl: "Težavnost", win: "Zmaga", lose: "Izpadel si", winR: "Naprej v: {r}", winF: "Osvojil si paralelni slalom", by: "za {t} s", go: "Na start", again: "Nov dvoboj", back: "Vse proge", wonN: "Osvojeni finali: {n}", none: "Še brez zmage", missed: "Zgrešena vratca so te stala dvoboj.", runD: "{d} proga. Hitri zavoji čez celo širino.", next: "Naslednja proga", you: "Ti" },
  en: { free: "Freeski", races: "Race", runs: "Pistes", play: "Challenges", par: "Parallel slalom", parS: "Knockout duel", parD: "Križišče 2. Side by side, the winner goes through.", steep: "Gradient", avg: "average", dg: "easy", db: "medium", dr: "difficult", dk: "expert", df: "off-piste", r0: "Quarter-final", r1: "Semi-final", r2: "Final", vsN: "Against {n}", lvl: "Difficulty", win: "You win", lose: "You are out", winR: "Through to: {r}", winF: "You won the parallel slalom", by: "by {t} s", go: "To the start", again: "New duel", back: "All courses", wonN: "Finals won: {n}", none: "No win yet", missed: "Missed gates cost you the duel.", runD: "{d} piste. Fast turns across the full width.", next: "Next piste", you: "You" },
  de: { free: "Freeski", races: "Race", runs: "Pisten", play: "Duelle", par: "Parallelslalom", parS: "K.-o.-Duell", parD: "Križišče 2. Zwei zugleich, der Sieger kommt weiter.", steep: "Gefälle", avg: "im Schnitt", dg: "leicht", db: "mittel", dr: "schwierig", dk: "sehr schwierig", df: "Tiefschnee", r0: "Viertelfinale", r1: "Halbfinale", r2: "Finale", vsN: "Gegen {n}", lvl: "Schwierigkeit", win: "Sieg", lose: "Ausgeschieden", winR: "Weiter ins: {r}", winF: "Du hast den Parallelslalom gewonnen", by: "um {t} s", go: "Zum Start", again: "Neues Duell", back: "Alle Strecken", wonN: "Gewonnene Finals: {n}", none: "Noch kein Sieg", missed: "Verpasste Tore haben dich das Duell gekostet.", runD: "{d} Piste. Schnelle Schwünge über die ganze Breite.", next: "Nächste Piste", you: "Du" }
};
const pl = (k, v) => { let s = (PLT[getLanguage()] || PLT.en)[k]; if (v) for (const q in v) s = s.replace(`{${q}}`, v[q]); return s; };
const PLAY = SkiMode.LIVE_PAR, DIF = { green: "dg", blue: "db", red: "dr", black: "dk", freeride: "df" }, DIFC = { green: "#1f9d57", blue: "#1f62e0", red: "#d3222e", black: "#14202c", freeride: "#e8821e" };
const TABS = ["free", "races", "runs", "play"], tabsHtml = (attr, on) => TABS.map((k) => `<button role="tab" data-${attr}="${k}"${on ? ` aria-selected="${k === on}"` : ""}>${esc(pl(k))}</button>`).join("");
let playPick = "par", runPick = 0;
/** Ime in opis proge, tudi za normalne proge smučišča */
const lname = (C) => C.name || (C.id === "par" ? pl("par") : lv(C.id)), ldesc = (C) => (C.run ? pl("runD", { d: pl(DIF[C.diff]) }).replace(/^./, (c) => c.toUpperCase()) : C.id === "par" ? pl("parD") : lv(C.id + "D"));
/** Katera vsebina je odprta: races (list proge), par, cup ali week */
const liveMode = () => (liveTab !== "play" ? "races" : typeof playPick === "string" ? playPick : "races");
const liveCur = () => (liveTab === "runs" ? ski.liveRuns()[runPick] : liveTab === "play" ? (playPick === "par" ? PLAY : playPick === "week" ? liveWeek().C : playPick === "cup" ? LC[Math.min(4, (liveData().cup || {}).i || 0)] : LC[playPick]) : LC[livePick]);
const liveList = () => (liveTab === "runs" ? ski.liveRuns() : liveTab === "play" ? [...LC.slice(0, 5), PLAY] : [LC[5], LC[6]]);
function livePickC(C) { if (liveTab === "runs") runPick = ski.liveRuns().indexOf(C); else if (liveTab === "play") playPick = C === PLAY ? "par" : LC.indexOf(C); else livePick = LC.indexOf(C); }
/** Gumbi v vrstici nad zemljevidom */
function liveChips(d, med) {
  const time = (C, s) => (d.best[C.id] ? `${liveT(d.best[C.id].t)}${med(liveMedal(C, d.best[C.id].t))}` : esc(s)), btn = (v, on, t, s) => `<button data-lc="${v}" class="st${on ? " on" : ""}"><b>${t}</b><small>${s}</small></button>`;
  if (liveTab === "runs") return ski.liveRuns().map((C, i) => btn(i, i === runPick, `<i class="dfd" style="background:${C.col}"></i>${esc(C.name)}`, time(C, `${C.grade} %`))).join("");
  if (liveTab === "play") return btn("par", playPick === "par", esc(pl("par")), esc(d.parWon ? pl("wonN", { n: d.parWon }) : pl("parS"))) + LC.slice(0, 5).map((C, i) => btn(i, i === playPick, esc(lv(C.id)), time(C, lv(C.kind)))).join("") + btn("cup", playPick === "cup", esc(lv("cup")), esc(lv("won", { n: d.won || 0 }))) + btn("week", playPick === "week", esc(lv("week")), esc(lv(liveWeek().C.id)));
  return [5, 6].map((i, n) => btn(i, i === livePick, `${n + 1} ${esc(lv(LC[i].id))}`, time(LC[i], lv(LC[i].kind)))).join("");
}
/* ---------- paralelni slalom: četrtfinale, polfinale, finale ---------- */
const PAR_K = [[1.24, 1.16, 1.1], [1.13, 1.07, 1.02], [1.05, 1.01, 0.975]];
function parFoe(K, i = K.i) { const r = lrng(K.seed + i * 311), P = [[8, 7, 6, 5], [4, 3, 2], [1, 0]][i], [n] = CPU[P[Math.floor(r() * P.length)]]; return { n, t: Math.round(PLAY.gold * (PAR_K[K.lvl][i] + (r() - 0.5) * 0.03) * 100) / 100 }; }
const parNew = (d) => (d.par = { i: 0, lvl: liveLvl, seed: Math.floor(Math.random() * 1e9), res: [] });
function parSheet(d, stat, R) {
  const K = d.par, g = Math.round((R.drop / R.length) * 100);
  return `<div class="mst">${stat(lv("len"), `${Math.round(R.length / 10) * 10} m`)}${stat(lv("drop"), `↓ ${Math.round(R.drop)} m`)}${stat(pl("steep"), `${g} %`)}${stat(lv("best"), d.best.par ? liveT(d.best.par.t) : `<span class="dim">${esc(lv("none"))}</span>`)}</div>${liveProfile(PLAY)}
    <ol class="prb">${[0, 1, 2].map((i) => { const at = K ? K.i : 0, f = K && i <= K.i ? parFoe(K, i) : null; return `<li class="${i < at ? "ok" : i === at ? "on" : ""}"><small>${esc(pl("r" + i))}</small><b>${f ? esc(f.n) : "?"}</b>${i < at ? `<i>${esc(pl("win"))}</i>` : ""}</li>`; }).join("")}</ol>
    ${!K || !K.i ? `<div class="lvv"><small>${esc(pl("lvl"))}</small><div>${["easy", "mid", "hard"].map((k, i) => `<button data-lk="${i}" class="${(K ? K.lvl : liveLvl) === i ? "on" : ""}">${esc(lv(k))}</button>`).join("")}</div></div>` : ""}
    <div class="mact"><button class="btn btn-gold" data-l="par"><svg><use href="#i-ski"/></svg>${esc(pl("r" + (K ? K.i : 0)))}</button></div>`;
}
function parStart() { const d = liveData(), K = d.par || parNew(d); liveSave(d); const f = parFoe(K); liveStart({ mode: "par", C: PLAY, set: PLAY.set, foe: f }); }
/** Konec dvoboja: zmagovalec napreduje, poraženec začne znova */
function parDone(r, d, foe) {
  const K = d.par || parNew(d), win = r.ok && r.time <= foe.t, i = K.i; let money = win ? [6000, 12000, 30000][i] * (K.lvl + 1) : 1500, last = false; if (r.ok && (!d.best.par || r.time < d.best.par.t)) d.best.par = { t: r.time, at: Date.now() };
  if (win) { K.i++; if (K.i > 2) { last = true; d.parWon = (d.parWon || 0) + 1; d.par = null; } } else d.par = null; return { win, i, last, money };
}
function parCard(r, P, foe, money, mrx) {
  const dl = Math.abs(r.time - foe.t).toFixed(2).replace(".", ","), me = `<li class="me"><i>${P.win ? 1 : 2}</i><span>${esc(pl("you"))}</span><b>${r.ok ? liveT(r.time) : "–"}</b></li>`, he = `<li><i>${P.win ? 2 : 1}</i><span>${esc(foe.n)}</span><b>${liveT(foe.t)}</b></li>`;
  return `<div class="lr-h">${P.last ? `<i class="md big gold"></i>` : ""}<div><small>${esc(pl("par"))}, ${esc(pl("r" + P.i).toLowerCase())}</small><b>${esc(P.win ? pl("win") : pl("lose"))}${r.ok ? ` ${esc(pl("by", { t: dl }))}` : ""}</b></div></div><p class="lr-n">${esc(P.last ? pl("winF") : P.win ? pl("winR", { r: pl("r" + (P.i + 1)).toLowerCase() }) : r.ok ? "" : pl("missed"))}</p><ol class="lvt">${P.win ? me + he : he + me}</ol>
    ${r.an ? `<button class="lr-a" data-r="an"><b>${r.an.score}</b><span><small>${esc(dy("sc"))}</small>${esc(anTip(r.an))}</span></button>` : ""}<p class="lr-m">+${fmtMoney(money)}${mrx ? ` · ${mrx} mRX` : ""}<small>${esc(lv("bank"))}</small></p><div class="cl-act"><button class="sn-go" data-r="par">${esc(P.win && !P.last ? pl("r" + (P.i + 1)) : pl("again"))}</button><button data-r="hub">${esc(pl("back"))}</button></div>`;
}
