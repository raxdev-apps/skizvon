/* =====================================================================
   POŠKODBE, VRNITEV NA PROGO IN HELIKOPTER
   Zunaj prog se sme smučati po vsej gori, a trki bolijo. Ko zdravja zmanjka,
   pride helikopter in smučarja odpelje v bolnišnico na Plaži.
   ===================================================================== */

const SkiRescue = {
  get health() { const k = this._skier(); return k.hp === undefined ? 100 : k.hp; },

  /** Udarec: v = odvzeto zdravje */
  _hurt(v, quiet) {
    if (!this.world.plaza || v <= 0 || this.state === "rescue") return;
    const k = this._skier(), a = this.health; k.hp = clamp(a - v, 0, 100);
    const d = Math.round(a) - Math.round(k.hp); if (d > 0 && !quiet) this._float(`−${d} %`, "bad");
    const H = this._hud.hud; if (d > 3 && H) { H.classList.remove("hit"); void H.offsetWidth; H.classList.add("hit"); }
    if (a >= 30 && k.hp < 30 && k.hp > 0 && !this.race) this._banner(t("hp.low"), t("hp.lowH"), "", 5);
    if (k.hp <= 0 && this.state !== "crash") this._crash("weak");
  },

  /** Koliko boli padec */
  _crashHurt(reason, v) {
    const base = { tree: 13 + Math.max(0, v - 7) * 2.3, tower: 13 + Math.max(0, v - 7) * 2.3, building: 13 + Math.max(0, v - 7) * 2.4, rock: 18 + v * 1.4, net: 4 + v * 0.35, impact: 12 + v * 0.7, rotation: 5 + v * 0.45, weak: 0 }[reason];
    const c = this.cond || SNOW.packed; return (base === undefined ? 14 : base) * (reason === "rotation" || reason === "impact" ? c.hurt : 1) * (this.surfInfo && this.surfInfo.k > 0.5 ? 0.75 : 1.2);
  },

  /** Zunaj proge: ponudi vrnitev; skale in veje praskajo */
  _offPiste(dt) {
    const i = this.surfInfo, on = (i && (i.k > 0.35 || i.rel < 3)) || plzK(this.pos.x, this.pos.z) < 1.9, k = this._skier();
    if (on) { this.offT = 0; if (this.onGround && i && i.k > 0.8 && this.vel.length() > 1) { const q = i.p.points, a = q[i.idx], b = q[Math.min(q.length - 1, i.idx + 1)]; this.safe = this.safe || {}; this.safe.x = this.pos.x; this.safe.z = this.pos.z; this.safe.yaw = Math.atan2(b.x - a.x, b.z - a.z); this.safe.p = i.p; } k.hp = Math.min(100, this.health + dt * 0.12); return; }
    this.offT = (this.offT || 0) + dt;
    if (this.offT > 1.4 && !this._offSaid && !this.race) { this._offSaid = true; this._banner(t("off.head"), t("off.main"), "", 4.5); }
    const v = this.vel.length(); if (!this.onGround || v < 5) return;
    const r = rockiness(this.d, this.pos.x, this.pos.z); if (r > 0.55) { this._scr = (this._scr || 0) + (r - 0.5) * v * 0.3 * dt; if (this._scr > 2) { this._hurt(this._scr); this._scr = 0; } }
  },

  /** Na mesto, kjer je zapustil progo; sicer na najbližjo progo */
  _backSpot() {
    if (this.safe) return this.safe;
    let b = null, bd = 1e12; for (const p of this.surface.list) for (let i = 1; i < p.points.length - 6; i += 2) { const q = p.points[i], w = (q.x - this.pos.x) ** 2 + (q.z - this.pos.z) ** 2; if (w < bd) { bd = w; b = { p, i }; } }
    if (!b) return null; const q = b.p.points[b.i], n = b.p.points[b.i + 1]; return { x: q.x, z: q.z, yaw: Math.atan2(n.x - q.x, n.z - q.z), p: b.p };
  },

  backToPiste() {
    if (this.state === "rescue") { this._toClinic(); return; }
    if (this.race || (this.state !== "run" && this.state !== "crash")) return;
    const s = this._backSpot(); if (!s) return;
    this._wipe(); this.piste = s.p; this.offT = 0; this.tuckOn = false; this.ribbon.cut();
    this.pos.set(s.x, this._groundY(s.x, s.z), s.z); this.yaw = s.yaw; this.vel.set(Math.sin(s.yaw) * 3, 0, Math.cos(s.yaw) * 3);
    let bd = 1e12; s.p.points.forEach((q, i) => { const w = (q.x - s.x) ** 2 + (q.z - s.z) ** 2; if (w < bd) { bd = w; this.progressIdx = i; } });
    if (this._nearObstacle(s.x, s.z, 1.2)) { const q = s.p.points[this.progressIdx]; this.pos.set(q.x, this._groundY(q.x, q.z), q.z); }
    this.state = "run"; this.onGround = true; this.onPiste = true; this.history = []; this._ly = null;
    this.spin = this.flip = this.yawV = this.lean = this.latAcc = this.slip = this.skid = this.stillTimer = 0;
    this.skier.body.quaternion.identity(); this.input.setAir(false); this.camAng = this.camPitch = this.camLook = null;
    this.patch.update(this.pos.x, this.pos.z, 0, 0, true); this.forest.update(this.pos.x, this.pos.z);
    if (this.opts.onCue) this.opts.onCue("gate");
  },

  _wipe() { const H = this._hud.hud; H.classList.remove("wipe"); void H.offsetWidth; H.classList.add("wipe"); },

  /* ---------- helikopter ---------- */
  _startRescue() {
    if (this.race) this._endRace(); this._sarEnd(); this.tour = null; this._hideResult(); this.tuckOn = false;
    this.state = "rescue"; this.vel.set(0, 0, 0); this.crashAng = Math.PI * 0.52; this.crashAxis = 0; this.crashY = 0.24; this.onGround = true; this.skier.gear.forEach((o) => (o.visible = false));
    const w = this.world, S = w._siteParts(), g = new THREE.Group(), body = new THREE.Mesh(S.heli, w.mats.vcMetal), rotor = new THREE.Mesh(S.rotor, w.mats.vc), rope = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 1, 5).translate(0, -0.5, 0), new THREE.MeshBasicMaterial({ color: 0x20242a }));
    rotor.position.y = 2; rope.position.y = -1.4; rope.visible = false; body.castShadow = true; g.add(body, rotor, rope); w.scene.add(g);
    const [px, pz] = plzAt(...CLINIC.pad), a = Math.atan2(px - this.pos.x, pz - this.pos.z);
    this.res = { t: 0, g, rotor, rope, a, x: this.pos.x, y: this.pos.y, z: this.pos.z, px, pz, side: 0 };
    const k = this._skier(); k.res = (k.res || 0) + 1;
    this._banner(t("hp.out"), t("hp.heli"), "", 5); if (this.opts.onCue) this.opts.onCue("heli");
  },

  _endRescue() { const R = this.res; if (!R) return; this.world.scene.remove(R.g); R.rope.geometry.dispose(); R.rope.material.dispose(); this.res = null; },

  _rescueUpdate(dt) {
    const R = this.res; if (!R) { this._toClinic(); return; }
    R.t += dt; R.rotor.rotation.y += dt * 34; const T = R.t, sx = Math.sin(R.a), sz = Math.cos(R.a), E = (a, b) => sstep(a, b, T), G = (x, z) => this.surface.smooth(x, z);
    const H = 13; let x, y, z, yaw = R.a, pit = 0;
    if (T < 11) {                 // prilet iz smeri Plaže, dvig z vrvjo, odlet
      const k = 1 - Math.pow(1 - clamp(T / 5, 0, 1), 2.4), out = Math.max(0, T - 8.2); x = R.x + sx * 230 * (1 - k); z = R.z + sz * 230 * (1 - k); y = R.y + H + 62 * (1 - k); yaw = T < 5 ? R.a + Math.PI * (1 - E(3.4, 5.6)) : R.a;
      x += sx * out * out * 7; z += sz * out * out * 7; y = Math.max(y + out * out * 2.4, G(x, z) + H); pit = T < 5 ? -0.16 * E(2.2, 3.6) * (1 - E(4, 5)) + 0.1 * (1 - E(0, 3)) : 0.2 * clamp(out / 1.5, 0, 1); y += Math.sin(T * 1.7) * 0.22;
      const down = E(5, 6.1), up = E(6.4, 8.2); R.rope.visible = T > 5; const L = lerp(0.2, y - 1.4 - R.y - 1, down); R.rope.scale.y = T < 6.4 ? L : lerp(y - 1.4 - R.y - 1, 2.6, up);
      if (T > 6.2) { this.onGround = false; this.hang = 1; this.skier.gear.forEach((o) => (o.visible = false)); this.pos.set(x, T < 6.4 ? R.y + 0.02 : y - 1.4 - R.rope.scale.y - 1.75, z); this.yaw = yaw; }
    } else {                      // pristanek pred bolnišnico
      if (!R.land) { R.land = 1; this._wipe(); this.camPos = null; this.hang = 0; this.skier.root.visible = false; R.rope.visible = false; if (this.opts.onCue) this.opts.onCue("heli"); R.py = G(R.px, R.pz) + 2.6; }
      const k = 1 - Math.pow(1 - clamp((T - 11) / 4, 0, 1), 2); x = R.px - sx * 85 * (1 - k); z = R.pz - sz * 85 * (1 - k); y = R.py + 34 * Math.pow(1 - k, 1.3); pit = -0.14 * E(12.5, 13.6) * (1 - E(14.2, 15)); this.pos.set(x, y - 2, z);
      if (T > 13.4 && Math.random() < dt * 40) { const q = Math.random() * TAU; this.snowFx.emit(R.px + Math.cos(q) * 3, G(R.px, R.pz) + 0.4, R.pz + Math.sin(q) * 3, Math.cos(q) * 6, 0.8, Math.sin(q) * 6, 1, 0.4, 1.4, 0.35, 0.6); }
    }
    R.g.position.set(x, y, z); R.g.rotation.set(pit, yaw, Math.sin(T * 0.9) * 0.03, "YXZ");
    if (T > 4 && T < 8.4 && Math.random() < dt * 46) { const q = Math.random() * TAU; this.snowFx.emit(R.x + Math.cos(q) * 2.5, R.y + 0.3, R.z + Math.sin(q) * 2.5, Math.cos(q) * 7, 0.7, Math.sin(q) * 7, 0.9, 0.35, 1.3, 0.35, 0.6); }
    if (T > 15.6) this._toClinic();
  },

  _rescueCam(dt) {
    const R = this.res, cam = this.world.camera; if (!R) return; const T = R.t, h = R.g.position, port = clamp((1 - cam.aspect) * 1.6, 0, 1), G = (x, z) => this.surface.smooth(x, z);
    let tx, tz, ty, lx, ly, lz;
    if (T < 11) { const a = R.a + 2.15 + T * 0.05, D = 15 + port * 10, o = Math.min(1, Math.max(0, (T - 6.4) / 1.8)); tx = R.x + Math.sin(a) * D; tz = R.z + Math.cos(a) * D; ty = Math.max(G(tx, tz) + 2.4, R.y + 4.5 + o * 3); const w = sstep(1.5, 5, T); lx = lerp(R.x, (R.x + h.x) / 2, w); lz = lerp(R.z, (R.z + h.z) / 2, w); ly = lerp(R.y + 1, (R.y + h.y) / 2 + 1, w); }
    else { const [ax, az] = plzAt(52 + port * 5, -24 + port * 5), [bx, bz] = plzAt(28, -48); tx = ax; tz = az; ty = G(ax, az) + 6.5; lx = lerp(bx, h.x, 0.1); lz = lerp(bz, h.z, 0.1); ly = lerp(G(bx, bz) + 2.5, h.y, 0.3); }
    if (!this.camPos || !this._rl) { this.camPos = (this.camPos || new THREE.Vector3()).set(tx, ty, tz); this._rl = new THREE.Vector3(lx, ly, lz); }
    const k = 1 - Math.exp(-dt * 2.6); this.camPos.lerp(_v1.set(tx, ty, tz), k); this._rl.lerp(_v2.set(lx, ly, lz), k * 1.4 > 1 ? 1 : k * 1.4);
    if (R.land === 1) { R.land = 2; this.camPos.set(tx, ty, tz); this._rl.set(lx, ly, lz); }
    cam.position.copy(this.camPos); const g = G(cam.position.x, cam.position.z) + 1.6; if (cam.position.y < g) cam.position.y = g;
    if (Math.abs(cam.fov - 56) > 0.05) { cam.fov = 56; cam.updateProjectionMatrix(); } cam.lookAt(this._rl);
    if (this.world.controls && this.world.controls.target) this.world.controls.target.copy(this.pos); SKI_FX.on.value = 1; SKI_FX.ski.value.set(this.pos.x, this.pos.y + 390, this.pos.z); SKI_FX.cam.value.copy(cam.position);
  },

  /** Pred bolnišnico: pozdravljen, spočit, novo izhodišče */
  _toClinic() {
    this._endRescue(); this._wipe(); this._rl = null; this.hang = 0; const k = this._skier(); k.hp = 100; k.e = Math.max(k.e, 60);
    const [x, z] = plzAt(...CLINIC.door); this.pos.set(x, this.surface.smooth(x, z), z); this.vel.set(0, 0, 0); this.yaw = PLZ.rot + Math.PI / 2 + 1.7;
    this.state = "eat"; this.clinic = true; this.eat = { t: 0, item: null, orbit: 0 }; this.onGround = true; this.safe = null; this.offT = 0; this.history = [];
    this.lean = this.latAcc = this.slip = this.yawV = this.steerS = this.skid = this.edge = this.spin = this.flip = this.airTime = 0; this.camLook = null; this.skier.root.visible = true; this.skier.body.quaternion.identity(); this.input.setAir(false);
    this.patch.update(x, z, 0, 0, true); this.forest.update(x, z); this.skier.gear.forEach((o) => (o.visible = false)); this._hud.banner.classList.remove("on"); this._bt = 0;
    const el = this._hud.menu; el.innerHTML = `<h3>${t("cl.name")}</h3><p>${t("cl.text")}</p><div class="cl-act"><button type="button" class="sn-go">${t("cl.go")}</button><button type="button" class="cl-eat">${t("cl.eat")}</button></div>`; el.classList.add("on");
    el.onclick = (e) => { if (e.target.closest(".sn-go")) this.leavePlaza(); else if (e.target.closest(".cl-eat")) { this.clinic = false; this.goPlaza(); } };
    if (this.opts.onCue) this.opts.onCue("fed"); if (this.sim.save) this.sim.save();
  },

  /** Zdravje, gumb za vrnitev in gumb Smuk */
  _rescueHud() {
    const H = this._hud, h = Math.round(this.health), run = this.state === "run", res = this.state === "rescue";
    H.hp.classList.toggle("on", !!this.world.plaza && h < 100 && !res);
    if (H.hp._h !== h) { H.hp._h = h; H.hp.querySelector("u").style.width = `${h}%`; H.hp.querySelector("b").textContent = `${h} %`; H.hp.dataset.s = h < 30 ? "2" : h < 60 ? "1" : "0"; }
    const lift = H.lift.classList.contains("on") || H.snack.classList.contains("on"), show = res || ((run || this.state === "crash") && !this.race && this.offT > 1.4 && !lift);
    H.back.classList.toggle("on", show);
    if (show) { let s = t("off.skip"); if (!res) { const b = this._bs = this.offT % 0.6 < 0.05 || !this._bs ? this._backSpot() : this._bs; s = `${t("off.back")}${b ? ` · ${Math.max(10, Math.round(Math.hypot(b.x - this.pos.x, b.z - this.pos.z) / 10) * 10)} m` : ""}`; } this._text(H.back, s); } else this._bs = null;
    H.tuck.classList.toggle("on", !!this.tuckOn); H.tuck.classList.toggle("off", !run); H.hud.classList.toggle("rescue", res);
  }
};
Object.defineProperties(SkiMode.prototype, Object.getOwnPropertyDescriptors(SkiRescue));
