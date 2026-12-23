/* =====================================================================
   RADIO: šest postaj z izvirno glasbo, ki jo igra sklada sproti (brez posnetkov)
   ===================================================================== */
const RADIO = [
  { id: "krav", f: 90.8, c: "#e2483d", n: "Radio Krvavec", d: { sl: "Polke in valčki", en: "Polkas and waltzes", de: "Polkas und Walzer" }, g: 0.95 },
  { id: "plaza", f: 94.3, c: "#f2a31e", n: "Plaža FM", d: { sl: "Après-ski za ples", en: "Après-ski dance", de: "Après-Ski zum Tanzen" }, g: 0.7 },
  { id: "rock", f: 97.6, c: "#8a63d2", n: "Zvoh Rock", d: { sl: "Kitare za strme proge", en: "Guitars for steep runs", de: "Gitarren für steile Pisten" }, g: 0.66 },
  { id: "retro", f: 100.9, c: "#e0559a", n: "Strmina 84", d: { sl: "Sintetizatorji iz osemdesetih", en: "Eighties synths", de: "Synths der Achtziger" }, g: 1 },
  { id: "kamin", f: 103.5, c: "#c9713a", n: "Kamin FM", d: { sl: "Mirni ritmi ob ognju", en: "Mellow beats by the fire", de: "Ruhige Beats am Kamin" }, g: 0.95 },
  { id: "mir", f: 106.0, c: "#3f8fd0", n: "Tiha gora", d: { sl: "Citre, zvonci in veter", en: "Zither, bells and wind", de: "Zither, Glocken und Wind" }, g: 1 }
];
const RADIO_LIVE = [["Radio Aktual", "https://radioaktual.svet24.si/"], ["Radio Veseljak", "https://onlineradiobox.com/si/veseljak/"], ["Val 202", "https://val202.rtvslo.si/"]];
const RADIO_T = {
  krav: ["Mici v gondoli", "Polka za ratrakista", "Valček pod žičnico", "Kranjska na Plaži", "Zadnja vožnja domov", "Teta Ančka smuča", "Harmonika na vrhu", "Tri palačinke"],
  plaza: ["Pancarji gor", "Do dna in še na sedežnico", "Vroče vino", "Smuči v zrak", "Pol štirih na Plaži", "Skupinski padec", "Še ena runda"],
  rock: ["Črna proga", "Robniki", "Brez zavor", "Led na Zvohu", "Sidro", "Od vrha do dna", "Trideset stopinj"],
  retro: ["Neonski pršič", "Nočna smuka", "Kaseta v bundi", "Zadnja gondola", "Laser nad dolino", "Modri reflektorji"],
  kamin: ["Mokre rokavice", "Čaj z limono", "Sneg za oknom", "Volnene nogavice", "Drva pokajo", "Pet popoldne"],
  mir: ["Jutro na Krvavcu", "Zvonovi iz doline", "Meglica", "Prazna proga", "Planina spi"]
};

class Radio {
  constructor(ctx, out, send) {
    this.ctx = ctx; this.out = out; this.id = null; this.count = Math.floor(Math.random() * 40); this.ks = {};
    const g = (v, to) => { const n = ctx.createGain(); n.gain.value = v; n.connect(to); return n; };
    this.bus = g(1, out); this.rev = g(0.22, send);
    this.duck = g(1, this.bus); this.duck.connect(this.rev);            // akordi, ki se umaknejo bobnu
    this.dry = g(1, this.bus);
    // kitara: popačenje in zvočnik
    const ws = ctx.createWaveShaper(), cv = new Float32Array(1024), lp = ctx.createBiquadFilter(), hp = ctx.createBiquadFilter();
    for (let i = 0; i < 1024; i++) { const x = i / 512 - 1; cv[i] = Math.tanh(x * 7) * 0.8; }
    ws.curve = cv; lp.type = "lowpass"; lp.frequency.value = 3400; hp.type = "highpass"; hp.frequency.value = 90;
    this.amp = ctx.createGain(); this.amp.gain.value = 1; this.amp.connect(ws); ws.connect(hp); hp.connect(lp); lp.connect(g(0.3, this.bus)); lp.connect(this.rev);
    // topel, zadušen zvok stare kasete
    this.warm = ctx.createBiquadFilter(); this.warm.type = "lowpass"; this.warm.frequency.value = 2600; this.warm.connect(this.bus); this.warm.connect(this.rev);
    this.S = this._samples();
  }

  _buf(sec, fn) {
    const sr = this.ctx.sampleRate, b = this.ctx.createBuffer(1, Math.ceil(sr * sec), sr), d = b.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = fn(i / sr, i, d); return b;
  }

  _samples() {
    const N = () => Math.random() * 2 - 1, S = {}; let h = 0, p = 0, c = 0;
    S.kick = this._buf(0.34, (t) => Math.sin(2 * Math.PI * (46 * t + 5.2 * (1 - Math.exp(-t * 34)))) * Math.exp(-t * 9) + N() * Math.exp(-t * 400) * 0.25);
    S.snare = this._buf(0.26, (t) => { const n = N(); h = n - p; p = n; return h * 0.42 * Math.exp(-t * 17) + Math.sin(2 * Math.PI * 190 * t) * Math.exp(-t * 26) * 0.5; }); p = 0;
    S.gate = this._buf(0.3, (t) => { const n = N(); h = n - p * 0.7; p = n; return h * 0.42 * (t < 0.17 ? 1 - t * 1.6 : Math.max(0, 0.73 - (t - 0.17) * 9)) + Math.sin(2 * Math.PI * 170 * t) * Math.exp(-t * 18) * 0.5; }); p = 0;
    S.hat = this._buf(0.07, (t) => { const n = N(); h = n - p; p = n; return h * 0.4 * Math.exp(-t * 80); }); p = 0;
    S.open = this._buf(0.3, (t) => { const n = N(); h = n - p; p = n; return h * 0.33 * Math.exp(-t * 14); }); p = 0;
    S.clap = this._buf(0.24, (t) => { const n = N(); c = c * 0.55 + n * 0.45; const e = [0, 0.011, 0.023].reduce((a, q) => a + (t >= q ? Math.exp(-(t - q) * 160) : 0), 0) * 0.5 + (t > 0.03 ? Math.exp(-(t - 0.03) * 20) * 0.6 : 0); return (n - c) * 0.55 * e; });
    S.rim = this._buf(0.05, (t) => Math.sin(2 * Math.PI * 1720 * t) * Math.exp(-t * 110) * 0.6 + N() * Math.exp(-t * 240) * 0.2);
    S.dust = this._buf(4, () => (Math.random() < 0.0004 ? N() * 0.6 : 0) + N() * 0.006);
    return S;
  }

  /** Brenkana struna (Karplus-Strong), izračunana enkrat za vsak ton */
  _string(m) {
    if (this.ks[m]) return this.ks[m];
    const sr = this.ctx.sampleRate, f = midiHz(m), L = Math.max(2, Math.round(sr / f - 0.5)), ring = new Float32Array(L);
    for (let i = 0; i < L; i++) ring[i] = Math.random() * 2 - 1;
    for (let k = 0; k < 2; k++) for (let i = 0; i < L; i++) ring[i] = (ring[i] + ring[(i + 1) % L]) / 2;
    let i = 0; return (this.ks[m] = this._buf(1.7, (t) => { const j = (i + 1) % L, v = ring[i]; ring[i] = (ring[i] + ring[j]) * 0.4985; i = j; return v * 0.9 * Math.min(1, (1.7 - t) * 6); }));
  }

  hit(name, t, v = 1, to = this.dry, rate = 1) {
    const s = this.ctx.createBufferSource(), g = this.ctx.createGain(); s.buffer = this.S[name] || name; s.playbackRate.value = rate; g.gain.value = v; s.connect(g); g.connect(to); s.start(t); return [s, g];
  }

  pluck(m, t, dur, v, to = this.dry) { const sr = this.ctx.sampleRate, f = midiHz(m), [s, g] = this.hit(this._string(m), t, v, to, (f * (Math.round(sr / f - 0.5) + 0.5)) / sr); g.gain.setValueAtTime(v, t + dur); g.gain.linearRampToValueAtTime(0, t + dur + 0.05); s.stop(t + dur + 0.07); }

  /** Splošen ton: oscilatorji z razglasitvijo, filter in ovojnica */
  tone(ms, t, dur, v, { w = "sawtooth", det = [0], cut = 2400, cut2, q = 0.7, a = 0.01, r = 0.08, vib = 0, to = this.dry, dec = 0 } = {}) {
    const c = this.ctx, f = c.createBiquadFilter(), g = c.createGain(), end = t + dur + r;
    f.type = "lowpass"; f.Q.value = q; f.frequency.setValueAtTime(cut, t); if (cut2) f.frequency.exponentialRampToValueAtTime(cut2, t + dur);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + a);
    if (dec) g.gain.setTargetAtTime(v * 0.25, t + a, dec); else g.gain.setValueAtTime(v, Math.max(t + a, t + dur));
    if (dec) g.gain.cancelAndHoldAtTime ? g.gain.cancelAndHoldAtTime(t + dur) : 0; g.gain.linearRampToValueAtTime(0, end);
    f.connect(g); g.connect(to);
    let l = null; if (vib) { l = c.createOscillator(); const lg = c.createGain(); l.frequency.value = 5.4; lg.gain.value = vib; l.connect(lg); l.start(t); l.stop(end); l = lg; }
    for (const m of [].concat(ms)) for (const d of det) { const o = c.createOscillator(); o.type = w; o.frequency.value = midiHz(m); o.detune.value = d; if (l) l.connect(o.detune); o.connect(f); o.start(t); o.stop(end + 0.01); }
  }

  bell(m, t, dur, v, to = this.warm) {               // električni klavir (FM)
    const c = this.ctx, o = c.createOscillator(), k = c.createOscillator(), kg = c.createGain(), g = c.createGain(), f = midiHz(m);
    o.frequency.value = f; k.frequency.value = f * 2; kg.gain.setValueAtTime(f * 1.1, t); kg.gain.exponentialRampToValueAtTime(f * 0.08, t + 0.5); k.connect(kg); kg.connect(o.frequency);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + 0.006); g.gain.setTargetAtTime(v * 0.18, t + 0.02, 0.45); g.gain.setTargetAtTime(0, t + dur, 0.09); o.connect(g); g.connect(to);
    o.start(t); k.start(t); o.stop(t + dur + 0.5); k.stop(t + dur + 0.5);
  }

  /* ---------- pesem: tonaliteta, akordi, motivi in oblika iz semena ---------- */
  song(id, n) {
    let s = (n * 7919 + id.charCodeAt(0) * 104729 + id.length * 31) >>> 0;
    const R = () => { s = (s + 0x6d2b79f5) >>> 0; let x = Math.imul(s ^ (s >>> 15), 1 | s); x = (x + Math.imul(x ^ (x >>> 7), 61 | x)) ^ x; return ((x ^ (x >>> 14)) >>> 0) / 4294967296; };
    for (let i = 0; i < 4; i++) R();
    const pick = (a) => a[Math.floor(R() * a.length)], T = RADIO_T[id];
    const P = {   // akordi kot stopnje v lestvici, po en na takt
      krav: { A: [[0, 0, 4, 4, 4, 4, 0, 0], [0, 0, 3, 3, 4, 4, 0, 0], [0, 4, 4, 0, 0, 3, 4, 0]], B: [[3, 3, 0, 0, 4, 4, 0, 0], [3, 0, 4, 0, 3, 0, 4, 0]], bpm: [108, 122], key: [53, 55, 58, 60] },
      plaza: { A: [[5, 3, 0, 4], [0, 4, 5, 3], [5, 0, 3, 4]], B: [[3, 4, 5, 5], [3, 0, 4, 5]], bpm: [126, 131], key: [52, 53, 55, 57] },
      rock: { A: [[5, 5, 3, 4], [5, 3, 0, 4], [5, 4, 3, 4]], B: [[3, 0, 4, 5], [0, 4, 5, 3]], bpm: [118, 142], key: [52, 55, 57] },
      retro: { A: [[5, 3, 0, 4], [5, 5, 3, 4], [5, 2, 3, 4]], B: [[3, 4, 2, 5], [3, 4, 5, 0]], bpm: [98, 114], key: [50, 52, 55, 57] },
      kamin: { A: [[1, 4, 0, 5], [3, 2, 1, 0], [5, 1, 4, 0]], B: [[3, 3, 2, 5], [1, 2, 3, 4]], bpm: [72, 82], key: [51, 53, 56, 58] }
    }[id] || { A: [[0, 5, 3, 4]], B: [[3, 4, 0, 0]], bpm: [74, 74], key: [50] };
    const waltz = id === "krav" && n % 2 === 1, per = waltz ? 12 : 16;
    const grids = { krav: waltz ? ["x...x...x...", "x.....x.x...", "x...x.x.x...", "x..........."] : ["x...x...x.x.x...", "x.x.x...x...x...", "x...x.x.x...x.x.", "x.......x......."], plaza: ["x..x..x.x..x..x.", "x...x.x...x.x...", "x..x..x.........", "x.x...x.x.x....."], rock: ["x...x.x...x.x...", "x.....x.x.......", "x..x..x.x...x...", "x..............."], retro: ["x.....x.....x...", "x..x..x.........", "x...........x.x.", "x.......x......."], kamin: ["....x.....x.x...", "x.....x.........", "..x...x.....x...", "x..............."] }[id] || ["x......."];
    const key = pick(P.key), scale = [0, 2, 4, 5, 7, 9, 11], deg = (d) => key + 12 * Math.floor(d / 7) + scale[((d % 7) + 7) % 7];
    const line = (prog, base) => {   // 8 taktov: a a' a b, močne dobe na akordnih tonih
      const m1 = pick(grids), m2 = pick(grids), end = grids[3], bars = []; let at = base + Math.floor(R() * 4); const walk = Array.from({ length: 24 }, () => Math.round((R() - 0.5) * (id === "krav" ? 5 : 4)));
      for (let b = 0; b < 8; b++) {
        const ch = prog[b % prog.length], grid = b === 7 ? end : b % 4 === 2 || b === 5 ? m2 : b === 3 ? m2 : m1, L = []; let w = (b % 4 === 2 || b === 3 ? 11 : 0);
        for (let i = 0; i < per; i++) {
          if (grid[i] !== "x") continue;
          let len = 1; while (i + len < per && grid[i + len] !== "x") len++;
          at = clamp(at + walk[w++ % 24], base - 2, base + 8);
          if (i % (waltz ? 12 : 8) === 0 || b === 7) { let best = at, bd = 9; for (let q = at - 3; q <= at + 3; q++) if ([0, 2, 4].includes((((q - ch) % 7) + 7) % 7) && Math.abs(q - at) < bd) { bd = Math.abs(q - at); best = q; } at = best; }
          L.push([i, len, at]);
        }
        bars.push(L);
      }
      return bars;
    };
    const A = pick(P.A), B = pick(P.B), form = id === "kamin" ? "iAAmBAAmBAo" : id === "krav" ? "iAABBAmBAo" : "iAABAmBBAo";
    const bpm = P.bpm[0] + Math.floor(R() * (P.bpm[1] - P.bpm[0] + 1));
    return { id, n, name: T[n % T.length], key, deg, per, waltz, A, B, la: line(A, id === "krav" ? 4 : 2), lb: line(B, id === "krav" ? 6 : 4), form, bars: form.length * 8 - 8, step: waltz ? 60 / (bpm * 1.45) / 4 : 60 / bpm / 4, seed: Math.floor(R() * 1000) };
  }

  tune(id) {
    if (id === this.id) return;
    this.id = id; this.cur = null; this.pos = 0; const t = this.ctx.currentTime;
    this.bus.gain.cancelScheduledValues(t); this.bus.gain.setTargetAtTime(0, t, 0.03);         // kar je še v zraku, utihne
    this.next = t + 0.45; if (id) this.bus.gain.setTargetAtTime((RADIO.find((r) => r.id === id) || {}).g || 1, t + 0.4, 0.04);
    if (this.dust) { this.dust.stop(); this.dust = null; }
    if (id === "kamin") { const s = this.ctx.createBufferSource(), g = this.ctx.createGain(); s.buffer = this.S.dust; s.loop = true; g.gain.value = 0.5; s.connect(g); g.connect(this.bus); s.start(); this.dust = s; }
  }

  /** Razpored za naslednje pol sekunde; vrne true, če se je začela nova pesem */
  run(ahead = 0.6) {
    if (!this.id || this.id === "mir") return false;
    const now = this.ctx.currentTime; let fresh = false; if (this.next < now - 0.3) this.next = now + 0.05;
    while (this.next < now + ahead) {
      if (!this.cur) { this.cur = this.song(this.id, this.count++); this.pos = 0; fresh = true; }
      const S = this.cur, bar = Math.floor(this.pos / S.per), i = this.pos % S.per;
      if (bar >= S.bars) { this.cur = null; this.next += 1.6; continue; }
      const k = bar < 4 ? "i" : bar >= S.bars - 4 ? "o" : S.form[1 + ((bar - 4) >> 3)], in8 = k === "i" ? bar : k === "o" ? bar - (S.bars - 4) : (bar - 4) % 8;
      this["_" + this.id](S, k, in8, i, this.next, S.step, bar);
      this.next += S.step; this.pos++;
    }
    return fresh;
  }

  _mel(S, k, b, i) { const L = k === "B" ? S.lb : k === "A" ? S.la : null; return L ? L[b].find((x) => x[0] === i) : null; }
  _ch(S, k, b) { const P = k === "B" ? S.B : S.A; return P[b % P.length]; }

  _krav(S, k, b, i, t, d) {
    const ch = this._ch(S, k, b), last = k === "o" && b === 3, beat = S.waltz ? i % 4 === 0 : i % 4 === 0, n = i / 4;
    const tri = [S.deg(ch), S.deg(ch + 2), S.deg(ch + 4)];
    if (last && i > 0) return;
    if (beat) {
      const on = S.waltz ? n === 0 : n % 2 === 0;
      if (on) { this.tone(S.deg(ch + (n === 2 || (S.waltz && b % 2) ? 4 : 0) - 14), t, d * 3, 0.3, { w: "triangle", cut: 620, a: 0.012 }); this.hit("kick", t, 0.28); }
      if (!on || last) { this.tone(tri, t, last ? 0.9 : d * 1.5, 0.055, { w: "sawtooth", det: [-7, 7], cut: 1900, a: 0.012, r: 0.05 }); for (const m of tri) this.pluck(m, t, d * 2, 0.1); this.hit("hat", t, 0.2); this.hit("snare", t, 0.1); }
    }
    let x = this._mel(S, k, b, i); if (k === "m") x = S.lb[b].find((q) => q[0] === i); if (k === "i" && b > 1) x = S.la[b + 4].find((q) => q[0] === i);
    if (x) {
      const len = Math.min(x[1] * d * 0.88, 1.5), m = S.deg(x[2]);
      if (k === "m") this.tone(m, t, len, 0.12, { w: "square", cut: 1500, a: 0.03, vib: 9 });                                           // klarinet
      else if (k === "B") { this.tone(m, t, len, 0.12, { w: "sawtooth", cut: 1700, cut2: 2600, a: 0.035, vib: 7, q: 1 }); this.tone(S.deg(x[2] - 2), t, len, 0.07, { w: "sawtooth", cut: 1500, a: 0.035, vib: 7 }); }   // trobenti v tercah
      else this.tone([m, S.deg(x[2] - 2)], t, len, 0.06, { w: "square", det: [-9, 8], cut: 3000, a: 0.02, r: 0.05 });                   // harmonika
    }
  }

  _plaza(S, k, b, i, t, d) {
    const ch = this._ch(S, k, b), brk = k === "m", full = k !== "i" && !brk, q = i % 4 === 0, tri = [0, 2, 4].map((x) => S.deg(ch + x));
    if (!brk || b >= 6) { if (q && !(brk && b === 7 && i > 8)) { this.hit("kick", t, 0.62); this.duck.gain.setValueAtTime(0.25, t); this.duck.gain.linearRampToValueAtTime(1, t + d * 3.2); } }
    if (i % 4 === 2 && !brk) this.hit("open", t, 0.3);
    if (i % 2 === 1 && full) this.hit("hat", t, 0.14);
    if ((i === 4 || i === 12) && full) this.hit("clap", t, 0.5);
    if (brk && b >= 6 && (b === 7 || i % 2 === 0)) this.hit("snare", t, 0.08 + (b - 6) * 0.1 + i * 0.008);
    if (!q && !brk && k !== "i") this.tone(S.deg(ch - 14), t, d * 0.9, 0.26, { cut: 700, cut2: 260, to: this.duck });
    if ([0, 3, 6, 10, 12].includes(i) && (full || brk)) this.tone(tri, t, d * (brk ? 2.4 : 1.6), brk ? 0.04 : 0.05, { det: [-12, 0, 11], cut: brk ? 700 + b * 380 : 3400, cut2: brk ? undefined : 1100, to: this.duck });
    const x = brk ? S.la[b].find((z) => z[0] === i) : k === "B" || (k === "A" && b >= 0) ? this._mel(S, k, b, i) : null;
    if (x) this.tone(S.deg(x[2] + (k === "B" ? 7 : 0)), t, Math.min(x[1], 4) * d * 0.85, brk ? 0.07 : 0.085, { w: brk ? "triangle" : "square", det: [-5, 5], cut: brk ? 1800 : 3000, a: 0.006 });
  }

  _rock(S, k, b, i, t, d, bar) {
    const ch = this._ch(S, k, b), r = S.deg(ch - 14), solo = k === "m", last = k === "o" && b === 3, on = [[0, 6, 10], [0, 7, 8], [0, 3, 10]][S.seed % 3], big = k === "B" || solo;
    if (last && i) return;
    if (k !== "i" || b >= 2) { if (on.includes(i)) this.hit("kick", t, 0.6); if (i === 4 || i === 12) this.hit("snare", t, 0.62); if (i % 2 === 0) this.hit(big ? "open" : "hat", t, big ? 0.16 : 0.26); if (b === 7 && i > 9) this.hit("snare", t, 0.2 + i * 0.02); }
    if (i % 2 === 0 && !last) this.tone(r, t, d * 1.7, 0.24, { cut: 640, a: 0.005 });
    const pw = [r + 12, r + 19, r + 24];
    if (big || last ? i === 0 || (i === 8 && !last) : i % 2 === 0) for (const m of pw) this.pluck(m, t, big || last ? (last ? 1.6 : d * 7.6) : i % 4 === 0 || i === 6 ? d * 1.7 : d * 0.7, 0.42, this.amp);
    let x = this._mel(S, k, b, i); if (solo) x = S.lb[b].find((z) => z[0] === i); if (k === "i") x = null;
    if (x && (k === "B" || solo || S.seed % 2)) this.tone(S.deg(x[2] + (solo ? 7 : 0)), t, Math.min(x[1], 7) * d * 0.95, 0.085, { det: [-6, 6], cut: 2500, a: 0.01, vib: solo ? 16 : 8, q: 1.4 });
  }

  _retro(S, k, b, i, t, d) {
    const ch = this._ch(S, k, b), quiet = k === "i" || k === "m";
    if (!quiet || (k === "m" && b > 5)) { if (i === 0 || i === 8 || i === 10) this.hit("kick", t, 0.55); if (i === 4 || i === 12) this.hit("gate", t, 0.42); if (i % 2 === 0) this.hit("hat", t, 0.16); }
    if (i % 2 === 0 && k !== "i") this.tone(S.deg(ch - 14) + (i % 4 === 2 ? 12 : 0), t, d * 1.6, 0.2, { cut: 900, cut2: 300, q: 3 });
    if (i === 0) this.tone([0, 2, 4, 7].map((x) => S.deg(ch + x)), t, d * 15.5, 0.028, { det: [-9, 9], cut: 900, cut2: k === "B" ? 2600 : 1500, a: 0.18, r: 0.3 });
    const arp = [0, 2, 4, 7, 9, 7, 4, 2]; this.tone(S.deg(ch + arp[i % 8] + 7), t, d * 0.8, 0.05, { w: "square", cut: 1300 + Math.sin((b * 16 + i) / 20) * 700, a: 0.004, dec: 0.05 });
    const x = this._mel(S, k, b, i); if (x) this.tone(S.deg(x[2] + 7), t, Math.min(x[1], 8) * d * 0.95, 0.085, { det: [-7, 7], cut: 2600, a: 0.02, r: 0.2, vib: 8 });
  }

  _kamin(S, k, b, i, t, d) {
    const ch = this._ch(S, k, b), T = t + (i % 2 ? d * 0.32 : 0), v = 0.8 + ((i * 7 + b * 3) % 5) * 0.05;
    if (i === 0 || (i === 10 && b % 2)) [0, 2, 4, 6].forEach((x, j) => this.bell(S.deg(ch + x - (x > 3 ? 7 : 0)), T + j * 0.014, d * (i ? 5 : 9), 0.115 * v));
    if (i === 0 || i === 7 || (i === 10 && b % 2 === 0)) this.tone(S.deg(ch - 14) + (i === 7 ? 7 : 0), T, d * (i ? 2 : 5), 0.3, { w: "sine", cut: 500, a: 0.015, r: 0.1 });
    if (k !== "i" && k !== "o") { if (i === 0 || i === 7 || (i === 10 && b % 2)) this.hit("kick", T, 0.5, this.warm); if (i === 4 || i === 12) { this.hit("snare", T + 0.012, 0.3, this.warm, 0.85); this.hit("rim", T + 0.012, 0.2, this.warm); } if (i % 2 === 0) this.hit("hat", T, 0.16 * v, this.warm); }
    const x = k === "m" ? null : this._mel(S, k, b, i); if (x) { const m = S.deg(x[2] + 7), L = Math.min(x[1], 6) * d; if (k === "B") this.pluck(m - 12, T, L, 0.26, this.warm); else this.bell(m, T, L, 0.12); }
  }
}
