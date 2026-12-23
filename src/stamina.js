
/* =====================================================================
   MOČ SMUČARJA: spusti utrudijo, na Plaži se okrepča
   ===================================================================== */
const SNACKS = [
  { id: "tea", lv: 1, e: 30, sec: 2.2, hot: 1 }, { id: "sandwich", lv: 1, e: 45, sec: 3.2 },
  { id: "burger", lv: 2, e: 85, sec: 4.6 }, { id: "sausage", lv: 2, e: 65, sec: 3.8 },
  { id: "crepe", lv: 3, e: 55, sec: 3.4, buff: 150 }, { id: "choco", lv: 3, e: 40, sec: 2.6, buff: 90, hot: 1 },
  { id: "igloo", lv: 4, e: 100, sec: 5, buff: 240 }
];
const SNACK_ICON = {
  tea: '<path d="M7 20h22v9a8 8 0 0 1-8 8h-6a8 8 0 0 1-8-8zM29 22h4a4 4 0 0 1 0 9h-4M14 14c-3-3 3-4 0-8M22 14c-3-3 3-4 0-8"/>',
  sandwich: '<path d="M5 28 21 8l16 20zM5 28v7h32v-7M11 28c2 4 5 4 7 0 2 4 5 4 7 0 2 4 5 4 7 0"/>',
  burger: '<path d="M6 18c0-8 6-11 15-11s15 3 15 11zM5 23h32M6 28h30v2c0 4-3 6-6 6H12c-3 0-6-2-6-6zM15 12h.1M22 11h.1M28 13h.1"/>',
  sausage: '<path d="M8 30C4 26 6 20 10 21c8 3 14-3 12-11 0-4 6-6 9-2 7 10-9 28-23 22zM14 25l3 3M21 21l3 3M25 14l4 2"/>',
  crepe: '<path d="M4 25 21 9l17 16c-9 8-25 8-34 0zM13 17l6 13M21 9l1 22M29 17l-6 13"/>',
  choco: '<path d="M7 18h23v11a8 8 0 0 1-8 8h-7a8 8 0 0 1-8-8zM30 21h3a4 4 0 0 1 0 9h-3M7 18c1-6 6-3 7-6 2-5 8-3 8 1 4-2 8 1 8 5"/>',
  igloo: '<path d="M4 34C4 18 12 9 21 9s17 9 17 25zM15 34v-6a6 6 0 0 1 12 0v6M7 24h28M13 14v10M29 14v10M21 9v13"/>'
};

const SkiStamina = {
  _skier() {
    const s = this.sim.state, now = Date.now(), k = (s.skier = s.skier || { e: 100, t: now, buff: 0 });
    return k;
  },

  /** Med gradnjo moč počasi priteče nazaj: 1 % na 36 s */
  _wake() { const k = this._skier(), now = Date.now(); k.e = clamp(k.e + Math.max(0, now - k.t) / 36000, 0, 100); if (k.hp !== undefined) k.hp = clamp(k.hp + Math.max(0, now - k.t) / 9000, 0, 100); k.t = now; this._ly = null; this._eStage = k.e < 10 ? 2 : k.e < 30 ? 1 : 0; },

  get energy() { return this.sim && this.sim.state ? this._skier().e : 100; },

  _spendE(v) { const k = this._skier(); k.e = clamp(k.e - v * (k.buff > 0 && v > 0 ? 0.5 : 1) * (this.sim.termos && v > 0 ? 0.75 : 1), 0, 100); },

  _stamina(dt) {
    if (!this.world.plaza) { this.tired = 0; return; }
    const k = this._skier(); k.t = Date.now(); k.buff = Math.max(0, (k.buff || 0) - dt);
    if (this.state === "run") {
      const y = this.pos.y, dy = this._ly === null || this._ly === undefined ? 0 : clamp(this._ly - y, 0, 3); this._ly = y;
      const sp = Math.hypot(this.vel.x, this.vel.z);
      this._spendE(dy * 0.04 + sp * dt * 0.003 + Math.abs(this.latAcc) * dt * 0.008 + (this.poling ? dt * 0.1 : 0) + (this.tuckOn ? dt * 0.1 : 0) - (sp < 0.6 ? dt * 0.35 * (k.e < 25 ? 1 : 0) : 0));
    } else { this._ly = null; if (this.state === "lift" && k.e < 40) k.e = Math.min(40, k.e + dt * 0.28); }
    this.tired = clamp((30 - k.e) / 30, 0, 1);
    const st = k.e < 10 ? 2 : k.e < 30 ? 1 : 0;
    if (st > (this._eStage || 0) && !this.race) { this._banner(t(st > 1 ? "en.empty" : "en.tired"), t(st > 1 ? "en.emptyH" : "en.tiredH"), "", 5); if (this.opts.onCue) this.opts.onCue("tired"); }
    if (!this.race) this._eStage = st;
    this._breath(dt);
  },

  /** Sopara ob izdihu; utrujen smučar sope hitreje */
  _breath(dt) {
    if (this.state === "crash" || !this.skier) return;
    const T = this.tired || 0; this._br = (this._br || 0) + dt * lerp(0.28, 0.85, T);
    if (this._br < 1) return;
    this._br = 0;
    const h = this.skier.head.getWorldPosition(_v1), fx = Math.sin(this.yaw), fz = Math.cos(this.yaw);
    for (let i = 0; i < 4 + T * 6; i++) this.snowFx.emit(h.x + fx * 0.2, h.y - 0.05, h.z + fz * 0.2, this.vel.x * 0.75 + fx * (0.7 + Math.random() * 0.5), 0.15 + Math.random() * 0.2, this.vel.z * 0.75 + fz * (0.7 + Math.random() * 0.5), 0.6 + Math.random() * 0.4, 0.06, 0.5, 0.12 + T * 0.1, 0);
    if (T > 0.25 && this.opts.onCue) this.opts.onCue("breath");
  },

  _staminaHud() {
    const H = this._hud, on = !!this.world.plaza; H.energy.style.display = on ? "" : "none";
    if (!on) return;
    const e = Math.round(this.energy), eat = this.state === "eat" || this.state === "rescue", k = plzK(this.pos.x, this.pos.z), W = this._W || 390, Hh = this._H || 700;
    if (H.energy._e !== e) { H.energy._e = e; H.energy.querySelector("u").style.width = `${e}%`; H.energy.querySelector("b").textContent = `${e} %`; H.energy.dataset.s = e < 10 ? "2" : e < 30 ? "1" : "0"; }
    H.energy.classList.toggle("buff", this._skier().buff > 0);
    const near = k < 1.75 && this.state === "run" && !this.race, far = !near && e < 10 && this.state === "run" && !this.race;
    H.snack.classList.toggle("on", near || far);
    if (near || far) this._text(H.snack, t(near ? "en.stop" : "en.taxi"));
    // kažipot do Plaže, ko je smučar utrujen
    const show = !near && !eat && !this.race && e < 30 && this.state !== "lift";
    H.guide.classList.toggle("on", show);
    if (show) {
      const P = this.world.plaza, d = Math.hypot(PLZ.x - this.pos.x, PLZ.z - this.pos.z);
      _v3.set(PLZ.x, P.y + 7, PLZ.z).project(this.world.camera);
      let x = _v3.x, y = _v3.y; if (_v3.z > 1) { x = x > 0 ? -1.5 : 1.5; y = 0; }
      this._text(H.guide, `${t("plz.name")} · ${Math.round(d / 10) * 10} m`);
      H.guide.style.transform = `translate(${Math.round(clamp((x * 0.5 + 0.5) * W, 86, W - 86))}px,${Math.round(clamp((0.5 - y * 0.5) * Hh, 122, Hh * 0.5))}px) translate(-50%,-100%)`;
    }
    H.hud.classList.toggle("eating", eat);
  },

  /** Ustavi se pri šanku (peš ali z ratrakom) */
  goPlaza() {
    if (this.race || !this.world.plaza) return;
    this.tour = null; this._hideResult(); this.tuckOn = false; this.safe = null; this.offT = 0;
    const [x, z] = plzAt(6.7, -15.4), [bx, bz] = plzAt(0, -18);
    this.pos.set(x, this.surface.smooth(x, z), z); this.vel.set(0, 0, 0); this.yaw = Math.atan2(bx - x, bz - z) - 0.35;
    this.state = "eat"; this.onGround = true; this.lean = this.latAcc = this.slip = this.yawV = this.steerS = this.skid = this.edge = 0;
    this.eat = { t: 0, item: null, orbit: 0 }; this.camLook = null; this.patch.update(x, z, 0, 0, true); this.forest.update(x, z);
    this.skier.gear.forEach((o) => (o.visible = false));
    for (const k of ["_bt", "_tt"]) this[k] = 0;
    this._hud.banner.classList.remove("on"); this._hud.title.classList.remove("on");
    this._menu();
  },

  _menu() {
    const el = this._hud.menu, lv = this.world.plaza.level, e = Math.round(this.energy);
    el.innerHTML = `<h3>${t("plz.name")}</h3><p>${e >= 100 ? t("en.full") : t("en.pick")}</p><div class="sn-list">${SNACKS.map((s) => `<button type="button" data-sn="${s.id}" ${s.lv > lv ? "disabled" : ""}><svg viewBox="0 0 42 42">${SNACK_ICON[s.id]}</svg><b>${t("sn." + s.id)}</b><span>${s.lv > lv ? t("en.lock", { n: s.lv }) : `+${s.e} %${s.buff ? ` · ${t("en.buff", { m: String(s.buff / 60).replace(".", t("en.dec")) })}` : ""}`}</span></button>`).join("")}</div><button type="button" class="sn-go">${t("en.go")}</button>`;
    el.classList.add("on");
    el.onclick = (ev) => { const b = ev.target.closest("[data-sn]"); if (ev.target.closest(".sn-go")) this.leavePlaza(); else if (b && !b.disabled) this._order(b.dataset.sn); };
  },

  _order(id) {
    const s = SNACKS.find((q) => q.id === id);
    if (!s || !this.eat || this.eat.item) return;
    this.eat.item = s; this.eat.t = 0; this.eat.from = this.energy;
    const P = this.skier.props; P.cup.visible = !!s.hot; P.food.visible = !s.hot;
    this._hud.menu.classList.remove("on");
    if (this.opts.onCue) this.opts.onCue("order");
  },

  _eatUpdate(dt) {
    const E = this.eat; E.orbit += dt; const s = E.item;
    if (!s) return;
    E.t += dt; const k = this._skier(), p = clamp(E.t / s.sec, 0, 1);
    k.e = Math.max(k.e, Math.min(100, E.from + s.e * p)); k.hp = Math.min(100, this.health + dt * 14);
    if (E.t < s.sec) return;
    if (s.buff) k.buff = Math.max(k.buff || 0, s.buff);
    E.item = null; this._eStage = 0; this.skier.props.cup.visible = this.skier.props.food.visible = false;
    if (this.opts.onCue) this.opts.onCue("fed");
    this._float(`+${s.e} %`, "good");
    this._menu();
  },

  leavePlaza() {
    if (this.state !== "eat") return;
    this._hud.menu.classList.remove("on");
    const [x, z] = plzAt(24, -9), g = (a, b) => this.surface.smooth(a, b);
    this.pos.set(x, g(x, z), z); this.yaw = Math.atan2(-419 - x, -900 - z); this.vel.set(Math.sin(this.yaw) * 2, 0, Math.cos(this.yaw) * 2);
    this.state = "run"; this.eat = null; this._plz = true; this._ly = null; this.clinic = false; this.camAng = this.camPitch = null; this.camLook = null;
    this.skier.gear.forEach((o) => (o.visible = true)); this.skier.props.cup.visible = this.skier.props.food.visible = false;
    this.patch.update(x, z, 0, 0, true); this.forest.update(x, z);
    if (this.sim.save) this.sim.save();
  },

  /** Drža pri šanku: vzravnan, z roko nosi kozarec ali hrano k ustom */
  _eatPose() {
    const S = this.skier, E = this.eat, T = this.time2 = (this.time2 || 0) + 1 / 60, s = E.item;
    const bite = s ? Math.max(0, Math.sin(E.t * (s.hot ? 2.6 : 3.4) - 0.6)) : 0, b = bite * bite * (3 - 2 * bite);
    S.torso.rotation.set(0.06 - b * 0.04, Math.sin(T * 0.4) * 0.12, 0); S.head.rotation.set(s ? -0.04 - b * (s.hot ? 0.32 : 0.05) : 0.02, Math.sin(T * 0.6) * 0.3 * (1 - b), 0);
    const [L, R] = S.arms;
    R.shoulder.rotation.set(lerp(-0.55, -1.12, b), 0, lerp(-0.12, 0.34, b)); R.elbow.rotation.x = lerp(-1.25, -2.02, b);
    L.shoulder.rotation.set(-0.42, 0, 0.16); L.elbow.rotation.x = -1.1;
  },

  _eatCam(dt) {
    const cam = this.world.camera, P = this.pos, a = this.yaw - 1.45 + Math.sin(this.eat.orbit * 0.16) * 0.35, port = clamp((1 - cam.aspect) * 1.6, 0, 1), D = 4.1 + port * 2.2;
    const tx = P.x + Math.sin(a) * D, tz = P.z + Math.cos(a) * D, ty = Math.max(this.surface.smooth(tx, tz) + 1.2, P.y + 2.1);
    if (!this.camLook) { this.camPos = (this.camPos || new THREE.Vector3()).set(tx, ty, tz); this.camLook = new THREE.Vector3(P.x, P.y + 1.2, P.z); }
    const k = 1 - Math.exp(-dt * 3); this.camPos.lerp(_v2.set(tx, ty, tz), k);
    cam.position.copy(this.camPos);
    if (Math.abs(cam.fov - 44) > 0.05) { cam.fov = 44; cam.updateProjectionMatrix(); }
    cam.lookAt(P.x, P.y + (this.eat.item ? 1.1 : 0.62) - port * 0.55, P.z);
    if (this.world.controls && this.world.controls.target) this.world.controls.target.copy(P);
    SKI_FX.on.value = 1; SKI_FX.ski.value.set(P.x, P.y + 390, P.z); SKI_FX.cam.value.set(P.x, P.y + 400, P.z);
  }
};
Object.defineProperties(SkiMode.prototype, Object.getOwnPropertyDescriptors(SkiStamina));

/** Snežinke, ki v zraku švigajo mimo kamere: občutek hitrosti (vse na grafični kartici) */
class SpeedAir {
  constructor(n) {
    const p = new Float32Array(n * 6), e = new Float32Array(n * 2);
    for (let i = 0; i < n; i++) { const a = [Math.random(), Math.random(), Math.random()]; p.set(a, i * 6); p.set(a, i * 6 + 3); e[i * 2 + 1] = 1; }
    const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.BufferAttribute(p, 3)); g.setAttribute("aE", new THREE.BufferAttribute(e, 1));
    this.u = { uC: { value: new THREE.Vector3() }, uV: { value: new THREE.Vector3() }, uA: { value: 0 } };
    this.mesh = new THREE.LineSegments(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: this.u,
      vertexShader: "attribute float aE; uniform vec3 uC, uV; uniform float uA; varying float vA; void main(){ vec3 B = vec3(30., 11., 30.); vec3 q = mod(position * B - uC, B) - B * .5; vec3 w = uC + q; w -= uV * aE * .022; vec4 m = viewMatrix * vec4(w, 1.); float d = -m.z; vA = uA * (1. - aE * .85) * smoothstep(1.2, 4., d) * (1. - smoothstep(9., 15., length(q))); gl_Position = projectionMatrix * m; }",
      fragmentShader: "varying float vA; void main(){ gl_FragColor = vec4(.97, .985, 1., vA); }" }));
    this.mesh.frustumCulled = false; this.mesh.renderOrder = 6;
  }
  update(cam, vel, k) { cam.getWorldDirection(_v1); this.u.uC.value.copy(cam.position).addScaledVector(_v1, 11); this.u.uV.value.copy(vel); this.u.uA.value = k; this.mesh.visible = k > 0.01; }
}
