/* =====================================================================
   REŠEVALNA SLUŽBA: poškodovan gost na progi. Smučar pride do njega, ga
   naloži na sani in ga mirno pripelje do reševalcev na dnu proge.
   ===================================================================== */
const SART = {
  sl: { head: "Poškodovan smučar", go: "Pomagaj", k0: "poškodba kolena", k1: "izpahnjena rama", k2: "udarec v glavo, pelji počasi", k3: "zlom zapestja", near: "Ustavi se ob njem", load: "Nalagaš ga na sani", tow: "Do reševalcev", towB: "Pelji mirno, do 45 km/h", towH: "Sani so za teboj. Reševalci čakajo na dnu proge.", fast: "Prehitro!", hit: "Previdno!", com: "Udobje {n} %", hand: "Predaja reševalcem", done: "Predan v bolnišnici", doneH: "Motorne sani so ga s proge odpeljale na Plažo.", calm: "Udobje", time: "Čas", pay: "Zahvala", rep: "Ugled", back: "Na vrh proge", ski: "Na smuči", end: "Končaj", s3: "Vzorno", s2: "Dobro", s1: "Opravljeno" },
  en: { head: "Injured skier", go: "Help", k0: "knee injury", k1: "dislocated shoulder", k2: "head injury, go slowly", k3: "broken wrist", near: "Stop next to them", load: "Loading onto the sled", tow: "To the paramedics", towB: "Ski calmly, up to 45 km/h", towH: "The sled is behind you. Paramedics wait at the bottom.", fast: "Too fast!", hit: "Careful!", com: "Comfort {n} %", hand: "Handing over", done: "Safe in the clinic", doneH: "A snowmobile took them from the piste to Na Plaži.", calm: "Comfort", time: "Time", pay: "Thanks", rep: "Reputation", back: "Top of the piste", ski: "Keep skiing", end: "Finish", s3: "Exemplary", s2: "Good", s1: "Done" },
  de: { head: "Verletzter Skifahrer", go: "Helfen", k0: "Knieverletzung", k1: "ausgekugelte Schulter", k2: "Kopfverletzung, langsam fahren", k3: "Handgelenk gebrochen", near: "Halte neben ihm an", load: "Wird auf den Schlitten gelegt", tow: "Zu den Rettern", towB: "Ruhig fahren, bis 45 km/h", towH: "Der Schlitten ist hinter dir. Die Retter warten unten.", fast: "Zu schnell!", hit: "Vorsicht!", com: "Komfort {n} %", hand: "Übergabe", done: "In der Klinik", doneH: "Ein Motorschlitten brachte ihn von der Piste nach Na Plaži.", calm: "Komfort", time: "Zeit", pay: "Dank", rep: "Ruf", back: "Zum Pistenstart", ski: "Weiterfahren", end: "Beenden", s3: "Vorbildlich", s2: "Gut", s1: "Erledigt" }
};
const sat = (k, v) => { let s = (SART[getLanguage()] || SART.en)[k]; if (v) for (const q in v) s = s.replace(`{${q}}`, v[q]); return s; };

const SkiPatrol = {
  _sarParts() {
    const B = (w, h, l) => new THREE.BoxGeometry(w, h, l), Cp = (r, l) => new THREE.CapsuleGeometry(r, l, 4, 9), Cy = (r, h) => new THREE.CylinderGeometry(r, r, h, 10), mt = () => new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.6 }), M = (L) => { const m = new THREE.Mesh(merge(L), mt()); m.castShadow = true; return m; }, H = Math.PI / 2, J = 0x1f8fd0, R = 0xd3222e, W = 0xf4f7fb, D = 0x22262c, K = 0xe2b795;
    // ležeči smučar (glava pri −Z), prekrižane smuči nad njim
    const lie = new THREE.Group(); lie.add(M([placed(Cp(0.17, 0.34), J, 0, 0.17, -0.28, H), placed(new THREE.SphereGeometry(0.12, 10, 8), K, 0, 0.17, -0.7), placed(new THREE.SphereGeometry(0.145, 10, 7), W, 0, 0.18, -0.75), placed(Cp(0.09, 0.62), 0x20262e, 0.11, 0.1, 0.4, H, 0, -0.1), placed(Cp(0.09, 0.3), 0x20262e, -0.13, 0.26, 0.2, H - 0.7), placed(Cp(0.075, 0.3), 0x20262e, -0.13, 0.22, 0.52, H + 0.75), placed(B(0.13, 0.24, 0.3), D, 0.15, 0.12, 0.85), placed(B(0.13, 0.24, 0.3), D, -0.14, 0.12, 0.74), placed(Cp(0.06, 0.4), J, 0.27, 0.09, -0.2, H)]));
    const arm = M([placed(Cp(0.06, 0.42), J, 0, 0.27, 0), placed(new THREE.SphereGeometry(0.07, 8, 6), D, 0, 0.55, 0)]); arm.position.set(-0.2, 0.2, -0.42); lie.add(arm);
    const cross = M([placed(B(0.1, 1.75, 0.03), 0xf2c14e, 0, 0.75, 0, 0, 0, 0.42), placed(B(0.1, 1.75, 0.03), 0xf2c14e, 0, 0.75, 0.04, 0, 0, -0.42)]); cross.position.set(0, 0, -2.4); lie.add(cross);
    // sani (akia) z odejo in glavo
    const sled = new THREE.Group(); sled.add(M([placed(B(0.62, 0.05, 1.9), R, 0, 0.1, 0), placed(B(0.05, 0.24, 1.9), R, 0.32, 0.2, 0, 0, 0, -0.25), placed(B(0.05, 0.24, 1.9), R, -0.32, 0.2, 0, 0, 0, 0.25), placed(B(0.6, 0.05, 0.4), R, 0, 0.18, 1.1, -0.45), placed(B(0.6, 0.05, 0.35), R, 0, 0.17, -1.08, 0.45), ...[-1, 1].flatMap((s) => [placed(Cy(0.02, 1.5), 0xc8ccd2, s * 0.26, 0.55, 1.75, H - 0.5), placed(Cy(0.02, 0.8), 0xc8ccd2, s * 0.26, 0.42, -1.4, H + 0.55)]), placed(Cp(0.2, 1.05), 0xf28a1e, 0, 0.27, 0.1, H), placed(B(0.44, 0.03, 0.12), D, 0, 0.45, 0.35), placed(B(0.44, 0.03, 0.12), D, 0, 0.45, -0.15), placed(B(0.3, 0.02, 0.09), W, 0, 0.475, 0.1), placed(B(0.09, 0.02, 0.3), W, 0, 0.475, 0.1), placed(new THREE.SphereGeometry(0.12, 10, 8), K, 0, 0.3, -0.72), placed(new THREE.SphereGeometry(0.145, 10, 7), W, 0, 0.31, -0.77)]));
    // reševalci na dnu: šotor, motorne sani, zastava
    const post = new THREE.Group(); post.add(M([placed(new THREE.CylinderGeometry(0.02, 2.4, 2.1, 4), R, 0, 1.75, 0, 0, Math.PI / 4), placed(B(3.1, 0.9, 3.1), W, 0, 0.45, 0), placed(B(0.9, 0.26, 0.05), R, 0, 0.5, 1.57), placed(B(0.26, 0.9, 0.05), R, 0, 0.5, 1.57), placed(Cy(0.05, 5), 0xb5bdc8, 2.4, 2.5, 0), placed(B(1.5, 1, 0.04), W, 3.15, 4.4, 0), placed(B(0.75, 0.22, 0.06), R, 3.15, 4.4, 0), placed(B(0.22, 0.75, 0.06), R, 3.15, 4.4, 0),
      placed(B(0.5, 0.34, 2.4), D, 4.4, 0.3, 0.4), placed(B(0.8, 0.5, 1.1), R, 4.4, 0.75, 1.1, 0.2), placed(B(0.42, 0.22, 1.1), D, 4.4, 0.86, 0), placed(B(0.7, 0.45, 0.05), 0x9fd0ea, 4.4, 1.2, 0.9, -0.5), ...[-1, 1].map((s) => placed(B(0.12, 0.05, 1.1), 0xc8ccd2, 4.4 + s * 0.42, 0.06, 1.5)), placed(B(0.8, 0.1, 0.08), D, 4.4, 1.12, 0.62)]));
    for (const [x, z, c] of [[1.9, 1.7, R], [2.9, 1.2, 0xf28a1e]]) { const p = M([placed(Cp(0.18, 0.42), c, 0, 1.12, 0), placed(Cp(0.09, 0.55), D, 0.1, 0.42, 0), placed(Cp(0.09, 0.55), D, -0.1, 0.42, 0), placed(new THREE.SphereGeometry(0.13, 10, 8), K, 0, 1.62, 0.02), placed(new THREE.SphereGeometry(0.145, 10, 6, 0, TAU, 0, H), W, 0, 1.65, 0), placed(B(0.22, 0.07, 0.02), W, 0, 1.2, 0.19), placed(B(0.07, 0.22, 0.02), W, 0, 1.2, 0.19)]); p.position.set(x, 0, z); post.add(p); }
    return { lie, arm, sled, post };
  },

  /** Skok k poškodovancu: začne 230 m nad njim */
  startSar() {
    const inc = this.sim.resortState.inc; if (!inc || !this.world.pistes.has(inc.p)) return { ok: false, reason: "missing" };
    this._sarEnd(); const r = this.active ? this.jumpTo(inc.p) : this.start(inc.p); if (!r.ok) return r;
    this.tour = null; this._resetRun(clamp(inc.a - 230, 8, this.piste.length)); this._sarMake(); this.sar.acc = true; this.sim.sarBusy = true; this._hud.title.classList.remove("on"); this._tt = 0;
    this._banner(sat("head"), `${this.piste.data.name} · ${sat("k" + inc.kind)}`, "", 5); return r;
  },

  _sarMake() {
    const inc = this.sim.resortState.inc, p = this.world.pistes.get(inc.p), O = this._sarParts(), keep = this.piste; this.piste = p; const q = this._pointAt(inc.a), e = this._pointAt(p.length - 16); this.piste = keep;
    const at = (Q, o) => { const x = Q.x + Q.nx * o, z = Q.z + Q.nz * o; return new THREE.Vector3(x, this.gy(x, z), z); }, P = at(q, inc.o), side = this._nearObstacle(at(e, p.width / 2 - 5).x, at(e, p.width / 2 - 5).z, 3) ? -1 : 1, E = at(e, side * Math.max(3, p.width / 2 - 6)), yaw = Math.atan2(q.tx, q.tz), n = new THREE.Vector3();
    O.lie.position.copy(P); O.lie.quaternion.setFromUnitVectors(_up, this._groundNormal(P.x, P.z, n)).multiply(_q.setFromAxisAngle(_up, yaw)); O.post.position.copy(E); O.post.rotation.y = Math.atan2(-e.tx, -e.tz); O.sled.visible = O.post.visible = false; this.root.add(O.lie, O.sled, O.post);
    this.sar = { ...O, inc, p, P, E: at(e, side * Math.max(1, p.width / 2 - 11)), phase: "go", t: 0, com: 1, clock: 0, s: new THREE.Vector3(), yaw };
  },

  _sarEnd() { const S = this.sar; if (this.sim) this.sim.sarBusy = false; if (!S) return; for (const g of [S.lie, S.sled, S.post]) { if (g.parent) g.parent.remove(g); g.traverse((o) => { if (o.geometry) { o.geometry.dispose(); o.material.dispose(); } }); } this.sar = null; if (this._hud.hud) this._hud.hud.classList.remove("sar", "tow"); },

  /** Med vožnjo s sanmi ni smuka ne skokov; med nalaganjem smučar stoji */
  _sarInput(inp) { const S = this.sar; if (!S || S.phase === "go") return; this.tuckOn = false; inp.tuck = false; inp.jump = inp.jumpPressed = false; inp.pop = 0; if (S.phase !== "tow") { inp.steer = 0; inp.brake = true; } },

  _sarUpdate(dt) {
    const inc = this.sim.resortState.inc; let S = this.sar;
    if (S && S.inc !== inc && S.phase !== "end") { this._sarEnd(); S = null; } if (!S) { if (!inc || !this.world.pistes.has(inc.p) || this.cat || this.state === "eat" || this.state === "rescue") return; this._sarMake(); S = this.sar; }
    const run = this.state === "run", v = this.vel.length(), d = Math.hypot(this.pos.x - S.P.x, this.pos.z - S.P.z), H = this._hud.hud; S.t += dt; if (S.acc || S.phase !== "go") S.clock += dt;
    if (S.phase === "go") {
      S.arm.rotation.z = 0.35 + Math.sin(S.t * 5) * 0.45; if (d < 450 && !S.acc && !this.race && run) { S.acc = true; this.sim.sarBusy = true; this._banner(sat("head"), sat("k" + inc.kind), "", 4); }
      if (S.acc && d > 700 && !this.race) { S.acc = false; this.sim.sarBusy = false; }
      if (run && this.onGround && !this.race && (d < 5 ? v < 9 : d < 9 && v < 3.5)) { S.phase = "load"; S.t = 0; S.hold = this.pos.clone(); if (this.opts.onCue) this.opts.onCue("tap"); }
    } else if (S.phase === "load") {
      this.vel.set(0, 0, 0); if (this.state === "run") { this.pos.x = S.hold.x; this.pos.z = S.hold.z; this.pos.y = this._groundY(this.pos.x, this.pos.z); } S.arm.rotation.z = 0.2;
      if (S.t > 1.6 && !S.sled.visible) { S.sled.visible = true; S.sled.position.copy(S.P); S.sled.quaternion.copy(S.lie.quaternion); S.lie.visible = false; S.s.copy(S.P); if (this.opts.onCue) this.opts.onCue("order"); }
      if (S.t > 3) { S.phase = "tow"; S.t = 0; S.post.visible = true; const f = _v1.set(Math.sin(S.yaw), 0, Math.cos(S.yaw)); this.yaw = S.yaw; S.s.set(this.pos.x - f.x * 3.2, 0, this.pos.z - f.z * 3.2); this.vel.set(f.x * 2, 0, f.z * 2); this.stillTimer = 0; this.history = []; this._banner(sat("towB"), sat("towH"), "", 6); if (this.opts.onCue) this.opts.onCue("gate"); }
    } else if (S.phase === "tow" || S.phase === "hand") {
      const hx = this.pos.x - Math.sin(this.yaw) * 0.5, hz = this.pos.z - Math.cos(this.yaw) * 0.5; if (Math.hypot(hx - S.s.x, hz - S.s.z) > 12) S.s.set(hx - Math.sin(this.yaw) * 2.7, 0, hz - Math.cos(this.yaw) * 2.7);
      const dx = hx - S.s.x, dz = hz - S.s.z, l = Math.hypot(dx, dz) || 1; S.s.x = hx - (dx / l) * 2.7; S.s.z = hz - (dz / l) * 2.7; const gy = this._groundY(S.s.x, S.s.z); S.s.y = this.onGround ? gy : Math.max(gy, lerp(S.s.y, this.pos.y, 0.3));
      const n = this._groundNormal(S.s.x, S.s.z, _n, 0.9), a = Math.atan2(dx, dz); S.sled.position.set(S.s.x, S.s.y + 0.02, S.s.z); S.sled.quaternion.slerp(_q.setFromUnitVectors(_up, n).multiply(_q2.setFromAxisAngle(_up, a)), 1 - Math.exp(-dt * 12));
      if (this.onGround && v > 5 && Math.random() < dt * 30) this.snowFx.emit(S.s.x, S.s.y + 0.1, S.s.z, (Math.random() - 0.5) * 2, 0.8 + Math.random(), (Math.random() - 0.5) * 2, 0.6, 0.15, 0.6, 0.3, 3);
      const tol = S.inc.kind === 2 ? 1.5 : 1; let loss = 0; if (v > 12.5) loss += (v - 12.5) * 0.014 * dt; if (Math.abs(this.latAcc) > 10.5 && v > 9) loss += Math.min(4, Math.abs(this.latAcc) - 10.5) * 0.003 * dt; if (!this.onGround) S.air = (S.air || 0) + dt; else { if (S.air > 0.42) { loss += Math.min(0.14, 0.03 + S.air * 0.08); this._float(sat("hit"), "bad"); } S.air = 0; }
      if (this.state === "crash" && !S.cr) { S.cr = true; loss += 0.3; } if (run) S.cr = false; S.com = Math.max(0, S.com - loss * tol); S.warn = Math.max(0, (S.warn || 0) - dt); if (v > 13.6 && !S.warn && run) { S.warn = 2.2; this._float(sat("fast"), "bad"); }
      if (S.phase === "tow" && run) { const e = Math.hypot(this.pos.x - S.E.x, this.pos.z - S.E.z); if (e < 9 || (e < 15 && v < 3)) { S.phase = "hand"; S.t = 0; } }
      if (S.phase === "hand") { this.vel.multiplyScalar(Math.exp(-dt * 3.5)); if (S.t > 1.8) { this._sarDone(); return; } }
    }
    this._sarHud(d, v); H.classList.toggle("sar", !!S.acc); H.classList.toggle("tow", S.phase !== "go");
  },

  _sarHud(d) {
    const S = this.sar, E = this._sarEl || (this._sarEl = { el: document.getElementById("sarHud"), mk: document.getElementById("sarMark") }), h = E.el; if (!E.b) { E.b = h.querySelector("b"); E.u = h.querySelector("u"); E.s = h.querySelector("small"); }
    if (!S.acc) return; const go = S.phase === "go", T = go ? S.P : S.E, D = Math.round(Math.hypot(T.x - this.pos.x, T.z - this.pos.z)), lo = S.phase === "load" ? S.t / 3 : S.com;
    this._text(E.b, go || S.phase === "tow" ? `${D > 99 ? Math.round(D / 10) * 10 : D} m` : ""); E.u.style.transform = `scaleX(${go ? 0 : clamp(lo, 0, 1)})`; h.dataset.s = !go && S.phase !== "load" && S.com < 0.5 ? "2" : !go && S.com < 0.75 ? "1" : "0";
    this._text(E.s, go ? (d < 60 ? sat("near") : sat("k" + S.inc.kind)) : S.phase === "load" ? sat("load") : S.phase === "hand" ? sat("hand") : sat("com", { n: Math.round(S.com * 100) }));
    const W = this._W || 390, Hh = this._H || 700; _v3.set(T.x, T.y + 3.4, T.z).project(this.world.camera); let x = _v3.x, y = _v3.y; if (_v3.z > 1) { x = x > 0 ? -1.5 : 1.5; y = 0; }
    E.mk.style.transform = `translate(${Math.round(clamp((x * 0.5 + 0.5) * W, 28, W - 28))}px,${Math.round(clamp((0.5 - y * 0.5) * Hh, 150, Hh * 0.72))}px) translate(-50%,-100%)`;
  },

  _sarDone() {
    const S = this.sar, R = this.sim.finishSar(S.com, S.clock), p = S.p, stars = S.com > 0.85 ? 3 : S.com > 0.6 ? 2 : 1, com = S.com, tm = S.clock; S.phase = "end"; this._sarEnd(); const mrx = this.opts.onSar ? this.opts.onSar(stars) : 0;
    this._toClinic(); const el = this._hud.menu, s = (k, v) => `<div><small>${k}</small><b>${v}</b></div>`;
    el.innerHTML = `<h3>${sat("done")}</h3><p>${sat("doneH")}</p><div class="cat-stars" role="img" aria-label="${stars}/3">${[1, 2, 3].map((i) => `<svg viewBox="0 0 24 24" class="${i <= stars ? "on" : ""}"><path d="M12 2.500l2.900 6.200 6.800.8-5 4.600 1.300 6.700-6-3.300-6 3.300 1.300-6.700-5-4.600 6.800-.8z"/></svg>`).join("")}<span>${sat("s" + stars)}</span></div>
      <div class="cat-res">${s(sat("pay"), `+${fmtMoney(R.pay)}${mrx ? ` · ${mrx} mRX` : ""}`)}${s(sat("calm"), `${Math.round(com * 100)} %`)}${s(sat("rep"), `+${R.rep.toFixed(1).replace(".", ",")}`)}</div><div class="cl-act"><button type="button" class="sn-go" data-s="ski">${sat("ski")}</button><button type="button" data-s="top">${sat("back")}</button><button type="button" data-s="end">${sat("end")}</button></div>`; void tm;
    el.classList.add("catm"); el.onclick = (e) => { const b = e.target.closest("[data-s]"); if (!b) return; el.classList.remove("catm"); if (b.dataset.s === "end") this.stop(); else { this.leavePlaza(); if (b.dataset.s === "top") this.jumpTo(p.id); } };
  }
};
Object.defineProperties(SkiMode.prototype, Object.getOwnPropertyDescriptors(SkiPatrol));
