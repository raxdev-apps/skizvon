/* =====================================================================
   RAXDEV: ena Google prijava, shranjevanje v oblak, RX in diamanti
   Skupne datoteke rx-cloud.js in rx-shop.js naloži index.html pred igro. Če jih ni, igra teče brez njih.
   ===================================================================== */
const RX_APP = "skizvon", RX_SAVE = "skiresort1.save", RX_KEY = "skiresort1_rx1";
let SHOP = null, rxTouch = 0;
const rxSl = () => getLanguage() === "sl";

function rxCloudInit() {
  const C = window.RXCloud; if (!C || !C.init) return;
  document.body.classList.add("has-rx");
  const get = (o, k = RX_SAVE) => { try { return JSON.parse(o[k]) || {}; } catch (e) { return {}; } }, res = (d) => (d.resorts && d.resorts[d.currentResort]) || {};
  try {
    C.init({ app: RX_APP, compact: true, size: window.innerWidth < 821 ? 40 : 42, slot: "[data-rx-slot]", theme: "dark", lang: rxSl() ? "sl" : "en", every: 60,
      keys: (k) => k === RX_KEY || k === "skiresort1.splits" || k === "skiresort1.live" || /^skiresort1\.save(\.slot[1-3])?$/.test(k),   // ogled (.danes), kakovost slike in jezik ostanejo na napravi
      // čas zadnjega shranjevanja ostane na napravi, sicer bi bila vsaka naprava videti spremenjena
      pack: (o) => { const d = get(o), r = { ...o }; if (o[RX_SAVE]) { delete d.lastTimestamp; r[RX_SAVE] = JSON.stringify(d); } return r; },
      unpack: (c, l) => { const r = window.RXShop ? window.RXShop.cloudJoin(RX_KEY, c, l) : { ...c }, d = get(r); if (r[RX_SAVE]) { d.lastTimestamp = Date.now(); r[RX_SAVE] = JSON.stringify(d); } return r; },
      // sveža igra brez napredka ne sme povoziti oblaka; namerno nova igra (restart) pa sme
      isEmpty: (o) => { if (window.RXShop) window.RXShop.cloudSeen(RX_KEY, o); const d = get(o), r = res(d); return !d.resorts || (!d.restart && (d.level || 1) === 1 && (d.day || 1) <= 1 && !(r.builtCount > 0) && !Object.keys((d.records && d.records.skiRuns && d.records.skiRuns[r.id]) || {}).length); },
      describe: (o) => { const d = get(o); return `${rxSl() ? "Raven" : "Level"} ${d.level || 1} · ${fmtMoney(d.money || 0)}`; } });
  } catch (e) { console.warn("[rx] prijava ni na voljo", e); }
}

const RX_IC = (b) => `<svg viewBox="0 0 54 54" fill="none" stroke-linecap="round" stroke-linejoin="round">${b}</svg>`;
function rxShopInit() {
  if (!window.RXShop || SHOP) return;
  window.RX_ECONOMY_APP = {
    sl: ["mRX zaslužiš s smučanjem, tekmami, gradnjo in dogodki.", "Evri so denar v igri in ostanejo na smučišču.", "Termovko dobiš brezplačno po 10 dneh igranja, zlato opremo po 14, stalno ekipo po 30.", "Za prvo zmago na Pokalu dobiš 1 💎."],
    en: ["You earn mRX by skiing, racing, building and hosting events.", "Euros are in-game money and stay at the resort.", "The thermos is free after 10 days of play, the golden gear after 14, the permanent crew after 30.", "Your first Cup win gives you 1 💎."]
  };
  const L = (sl, en) => (rxSl() ? sl : en), longest = () => sim.resortState.jobs.filter((j) => j.startedAt).sort((a, b) => b.endsAt - a.endsAt)[0];
  try {
    SHOP = window.RXShop.init({
      app: RX_APP, key: RX_KEY, lang: () => (rxSl() ? "sl" : "en"),
      theme: { bg: "#101a2c", head: "#17263f", card: "#1e2f4c", dim: "#2a3d60", ink: "#eef4ff", soft: "#a9bbd8", acc: "#f0bd3c", acci: "#231a06", accd: "#a97d17", ok: "#7be0a5", font: "Inter,system-ui,sans-serif" },
      toast: (x) => toast(x, "gold"), sound: (k) => { try { audio.play({ win: "fanfare", coin: "cash", tap: "click" }[k] || "click"); } catch (e) { /* brez zvoka */ } }, onChange: rxApply,
      items: [
        { id: "hitro", gem: 2, wait: { sl: "da delavci končajo", en: "until the crew is done" }, icon: RX_IC('<path d="M10 45V16h7v29M10 18h34M36 18v9M31 27h10v7H31z" stroke="#f0bd3c" stroke-width="4"/><path d="M30 38l-5 8h7l-4 6" stroke="#8fd0ff" stroke-width="4"/>'),
          t: { sl: ["Dokončaj gradnjo takoj", "Najdaljša gradnja, ki teče, je končana v trenutku"], en: ["Finish building now", "The longest running job is done in an instant"] },
          ready: () => { if (S.demo) return L("V ogledu diamantov ne porabljaš.", "You don’t spend diamonds in the tour."); const j = longest(); return j && j.endsAt - Date.now() > 60000 ? true : L("Zdaj ni gradnje, ki bi trajala še več kot minuto.", "No job has more than a minute left right now."); },
          give: () => { const j = longest(); if (!j) throw new Error("ni gradnje"); j.endsAt = Date.now() - 1; sim.tickJobs(); sim.save(); } },
        { id: "prsic", gem: 2, wait: { sl: "da zapade sam", en: "until it snows" }, icon: RX_IC('<path d="M27 6v42M9 16l36 22M45 16L9 38" stroke="#bfe3ff" stroke-width="4"/><path d="M21 9l6 5 6-5M21 45l6-5 6 5" stroke="#eef7ff" stroke-width="3.500"/>'),
          t: { sl: ["Dan pršiča", "Zapade 20 cm svežega snega, na gori je pršič do konca dneva"], en: ["Powder day", "20 cm of fresh snow and powder on the mountain until the day ends"] },
          ready: () => (S.demo ? L("V ogledu diamantov ne porabljaš.", "You don’t spend diamonds in the tour.") : sim.resortState.pow === sim.state.day ? L("Danes je pršič že zapadel.", "It’s already a powder day.") : true),
          give: () => { sim.powderDay(); sim.save(); } },
        { id: "termos", gem: 3, once: true, days: 10, icon: RX_IC('<rect x="17" y="16" width="20" height="32" rx="6" fill="#d3222e"/><rect x="19" y="6" width="16" height="10" rx="3" fill="#dfe6ee"/><path d="M17 26h20" stroke="#fff" stroke-width="4"/>'),
          t: { sl: ["Termovka", "Moč med smučanjem pada četrtino počasneje, za vedno"], en: ["Thermos", "You tire a quarter more slowly while skiing, forever"] } },
        { id: "oprema", gem: 5, once: true, days: 14, toggle: true, icon: RX_IC('<path d="M15 6l8 42M39 6l-8 42" stroke="#f0bd3c" stroke-width="6"/><path d="M13 30h28" stroke="#101a2c" stroke-width="3"/><circle cx="27" cy="16" r="6" fill="#ffe08a"/>'),
          t: { sl: ["Zlata oprema", "Zlat kombinezon, čelada in smuči za tvojega smučarja"], en: ["Golden gear", "Golden suit, helmet and skis for your skier"] } },
        { id: "ekipa", gem: 10, once: true, days: 30, icon: RX_IC('<path d="M12 28a15 15 0 0 1 30 0z" fill="#f0bd3c"/><path d="M8 29h38" stroke="#f0bd3c" stroke-width="5"/><path d="M27 12v10" stroke="#a97d17" stroke-width="4"/><path d="M15 34q0 14 12 14t12-14" fill="#f3b98c"/>'),
          t: { sl: ["Stalna ekipa", "Ena gradnja več hkrati, za vedno"], en: ["Permanent crew", "One more job at the same time, forever"] } }
      ]
    });
  } catch (e) { SHOP = null; console.warn("[rx] trgovina ni na voljo", e); return; }
  for (const k of ["pointerdown", "keydown"]) window.addEventListener(k, (e) => { if (e.isTrusted) rxTouch = Date.now(); }, { capture: true, passive: true });
  const b = $("btnGem"); if (b) { b.classList.remove("hidden"); b.addEventListener("click", () => { audio.init(); SHOP.open("shop"); }); }
  sim.on("build", (e) => { if (e.finished) rxEarn(25); });
  sim.on("levelup", () => rxEarn(60));
  sim.on("fest", ({ kind, phase, out }) => { if (phase !== "done") return; rxEarn(kind === "cup" && out.rank ? [250, 170, 120][out.rank - 1] || 60 : 50); if (kind === "cup" && out.rank === 1 && !S.demo) SHOP.big("pokal"); });
  rxApply();
}

/** Kar igralec ima, začne veljati takoj */
function rxApply() {
  if (!SHOP || !sim || !sim.state) return;
  const crew = SHOP.has("ekipa") ? 1 : 0; if (sim.extraCrew !== crew) { sim.extraCrew = crew; if (sim.resortState && sim.resortState.jobs) sim._schedule(Date.now()); renderSites(true); }
  sim.termos = SHOP.has("termos");
  const h = SHOP.balance(), b = $("btnGem"); if (b) setText(b.querySelector("strong"), h.ok ? String(h.gem) : "");
}
/** mRX samo za pravo igranje: v ogledu in brez dotika zadnjih pet minut nič */
function rxEarn(n) { return SHOP && !S.demo && !S.liveBusy && Date.now() - rxTouch < 300000 ? SHOP.earn(n) : 0; }
/** Smučanje: prve tri vožnje na progi vsak dan polno, potem četrtina */
const rxRuns = {};
function rxSki(r) {
  if (!r.ok) return 0;
  const k = `${new Date().toDateString()}/${r.p.data.name}`, n = (rxRuns[k] = (rxRuns[k] || 0) + 1), base = ({ gold: 45, silver: 32, bronze: 22 }[r.medal] || 12) + (r.record ? 20 : 0);
  return rxEarn(n > 3 ? base / 4 : base);
}
/** Ratrak: prvih šest odsekov na dan polno, potem četrtina */
function rxCat(stars) { const k = `${new Date().toDateString()}/cat`, n = (rxRuns[k] = (rxRuns[k] || 0) + 1), b = [0, 24, 34, 45][stars]; return rxEarn(n > 6 ? b / 4 : b); }
/** Reševanje: prvih pet na dan polno, potem četrtina */
function rxSar(n) { const k = `${new Date().toDateString()}/sar`, c = (rxRuns[k] = (rxRuns[k] || 0) + 1), b = [0, 22, 32, 45][n]; return rxEarn(c > 5 ? b / 4 : b); }
const rxGear = () => (SHOP && SHOP.active("oprema") ? { jacket: 0xe9b62f, jacket2: 0x2a2008, pants: 0x1d1a12, helmet: 0xffd76a, skis: 0xffc400, poles: 0xf3d27a, gloves: 0x2a2008, goggles: 0x7fd0ff } : {});
