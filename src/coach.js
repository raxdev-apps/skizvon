/* =====================================================================
   TRENER (LiveSki): sproti beleži zavoje, po cilju pove oceno in en nasvet
   ===================================================================== */
Object.assign(SkiMode.prototype, {
  _anTick(dt, v, brake) {
    const A = this.an || (this.an = { t: 0, turns: [], cur: null, path: [], pt: 0, brake: 0, tuck: 0, hold: 0 }), a = this.latAcc || 0, m = Math.abs(a), sk = this._sk || 0, sg = m < 2.4 ? 0 : Math.sign(this.steerS || a);
    A.t += dt; if (brake) A.brake += dt; if (this.tuckOn) A.tuck += dt;
    const q = brake ? 3 : m < 2.4 ? 0 : sk > 0.45 || this.skid > 0.3 ? 2 : 1;
    if (sg && (!A.cur || A.cur.s !== sg)) { this._anTurn(); A.cur = { s: sg, t: 0, c: 0, a: 0, g: 0, v0: v }; }
    if (A.cur) { const c = A.cur; if (sg) { c.t += dt; A.hold = 0; if (q === 1) c.c += dt; c.a = Math.max(c.a, Math.atan(m / 9.81) * 57.3); c.g = Math.max(c.g, Math.hypot(1, m / 9.81)); } else if ((A.hold += dt) > 0.25) this._anTurn(); }
    if ((A.pt -= dt) <= 0) { A.pt = 0.2; A.path.push(Math.round(this.pos.x * 10) / 10, Math.round(this.pos.z * 10) / 10, q); }
  },
  _anTurn() { const A = this.an, c = A.cur; A.cur = null; if (c && c.t > 0.35 && c.a > 18) A.turns.push(c); },
  /** Povzetek: vse v odstotkih in stopinjah, ocena 0–100 */
  _anDone(res) {
    const A = this.an; this.an = null; if (!A || A.t < 4) return null; this.an = A; this._anTurn(); this.an = null; const T = A.turns, n = T.length, s = (f) => T.reduce((a, c) => a + f(c), 0), av = (L, f) => (L.length ? L.reduce((a, c) => a + f(c), 0) / L.length : 0), L = T.filter((c) => c.s > 0), R = T.filter((c) => c.s < 0);
    const carve = n ? s((c) => c.c) / s((c) => c.t) : 1, la = av(L, (c) => c.a), ra = av(R, (c) => c.a), sym = L.length && R.length ? 1 - Math.min(1, Math.abs(la - ra) / 30) : 1, br = A.brake / A.t, tk = A.tuck / A.t, clean = T.filter((c) => c.c / c.t > 0.7).length, fast = res.C.kind === "downhill" || res.C.kind === "superg";
    const miss = res.total - res.gates, sc = 52 * clamp((carve - 0.2) / 0.7, 0, 1) + 16 * sym + 18 * clamp(1 - br / 0.16, 0, 1) + 14 * (fast ? clamp(tk / 0.55, 0, 1) : clamp(av(T, (c) => c.a) / 38, 0, 1)) - Math.min(24, miss * 8 + (res.ok ? 0 : 10));
    const tip = miss > 0 ? ["gate", miss] : br > 0.07 ? ["brake", (A.brake).toFixed(1).replace(".", ",")] : carve < 0.62 ? ["skid", Math.round((1 - carve) * 100)] : sym < 0.77 ? [la < ra ? "left" : "right", Math.round(Math.min(la, ra)), Math.round(Math.max(la, ra))] : fast && tk < 0.4 ? ["tuck", Math.round(tk * 100)] : ["good", 0];
    return { score: Math.round(clamp(sc, 5, 100)), n, clean, carve: Math.round(carve * 100), la: Math.round(la), ra: Math.round(ra), g: Math.round(Math.max(1, ...T.map((c) => c.g)) * 10) / 10, brake: Math.round(A.brake * 10) / 10, tuck: Math.round(tk * 100), tip, path: A.path };
  }
});
