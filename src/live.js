/* =====================================================================
   LIVESKI: pet tekmovalnih prog po Krvavcu, štart z odštevanjem, vrata,
   nasprotniki (pravi posnetki voženj ali računalniški tempo).
   ===================================================================== */
const LIVE = [
  { id: "smuk", no: 1, pf: [66,108,145,182,220,258,296,334,371,412,505,572,615,653,690,729,782,838,934], kind: "downhill", from: "Zvoh", long: true, cut: 1585, set: "sun", hour: 11, step: 92, half: 7.5, amp: 5.5, w: 34, gold: 95, col: "#d3222e" },
  { id: "svsl", no: 2, pf: [70,132,195,266,332,393,449,508,564,620,662,700,736,770,804,836,868,907,953], kind: "superg", from: "Gradišče – Tiha dolina", cut: 725, set: "fresh", hour: 10, step: 62, half: 6.4, amp: 6.5, w: 36, gold: 53, col: "#e8821e" },
  { id: "vsl", no: 3, pf: [92,157,209,256,302,347,391,436,480,528,585,631,675,719,767,813,857,901,952], kind: "gs", from: "Njivice 1", set: "sun", hour: 13.5, step: 42, half: 4.8, amp: 6, w: 40, gold: 36, col: "#1f62e0" },
  { id: "sl", no: 4, pf: [79,147,210,270,325,369,408,451,500,549,592,629,665,698,731,764,797,834,915], kind: "slalom", from: "Tekmovalna steza II", set: "ice", hour: 9.6, step: 25, half: 3.3, amp: 3.3, w: 36, gold: 30, col: "#1f9d57" },
  { id: "noc", no: 5, pf: [82,144,205,268,319,364,406,448,487,527,566,612,658,701,741,784,842,891,945], kind: "gs", from: "Hanek", set: "sun", hour: 19.2, step: 40, half: 4.8, amp: 5.6, w: 36, gold: 40, col: "#8b46d6" }
];
const LIVE_MED = { gold: 1, silver: 1.1, bronze: 1.28 };

const SkiLive = {
  /** Trasa kot samostojna proga (točke v pravih koordinatah gore) */
  liveRec(C) {
    const w = this.world, d = w.d; C._d === d || (C.rec = null); if (C.rec) return C.rec; C._d = d;
    const src = d.pistes.find((p) => p.name === C.from) || d.pistes[0], raw = C.long ? SkiMode.longest(d, new Set([src.id])).pts : src.points, g = this._coarseGy || w.gy, P = raw.map((q) => ({ x: q.x, z: q.z, y: g(q.x, q.z) }));
    if (C.long) for (let n = 0; n < 3; n++) for (let i = 1; i < P.length - 1; i++) { P[i].x = (P[i - 1].x + P[i].x * 2 + P[i + 1].x) / 4; P[i].z = (P[i - 1].z + P[i].z * 2 + P[i + 1].z) / 4; P[i].y = g(P[i].x, P[i].z); }
    const cum = [0]; if (C.cut) { let l = 0, i = 1; for (; i < P.length && l < C.cut; i++) l += Math.hypot(P[i].x - P[i - 1].x, P[i].z - P[i - 1].z); P.length = i; } for (let i = 1; i < P.length; i++) cum.push(cum[i - 1] + Math.hypot(P[i].x - P[i - 1].x, P[i].z - P[i - 1].z));
    return (C.rec = { id: `live-${C.id}`, data: { name: C.id, id: C.id }, diff: "red", points: P, cum, length: cum[cum.length - 1], width: C.w, quality: 1, plan: true, drop: P[0].y - P[P.length - 1].y });
  },

  /** rivals: [{ name, time, trace? }]; trace = [x, z, x, z …] v decimetrih, korak 0,5 s */
  startLive(C, rivals = []) {
    if (!this.active) { this.noPark = true; const r = this.start(); this.noPark = false; if (!r.ok) return r; }
    this._liveOff(); this._endRace(); this._hideResult(); this._sarEnd(); this.tour = null; this.at = null; this.coach = null; this._coachShow();
    const w = this.world, rec = this.liveRec(C); w.liveRace = true; this.markers = []; this.piste = rec; this.free = false; this._conditions(true); this._resetRun(3); const q = this._pointAt(24); this.yaw = Math.atan2(q.x - this.pos.x, q.z - this.pos.z); this.vel.set(0, 0, 0); this.progressIdx = 0; this.camAng = null;
    this.live = { C, rec, cd: 3.6, n: 4, hold: this.pos.clone(), yaw: this.yaw, tr: [], tt: 0, rv: [], t: 0 }; const gates = this._liveGates(C, rec), R = rivals.slice(0, 3).map((r, i) => this._liveRival(r, i, gates)); this.live.rv = R;
    const lead = [...R].sort((a, b) => a.time - b.time)[0]; this.race.best = lead ? gates.map((g) => this._rivalAt(lead, g.along)) : null; this._hud.hud.classList.add("lsk"); this._hud.title.classList.remove("on"); this._tt = 0; return { ok: true };
  },

  _liveGates(C, rec) {
    const grp = new THREE.Group(), gates = [], L = rec.length, dh = C.kind === "downhill" || C.kind === "superg"; this._vcMat = this._vcMat || new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.6, side: THREE.DoubleSide });
    const panel = (x, z, col, yaw, h, wd) => { const y = this.gy(x, z), a = [placed(new THREE.CylinderGeometry(0.03, 0.03, h, 6), 0xf4f6fa, x, y + h / 2, z)]; if (wd) { const ox = Math.sin(yaw) * wd / 2, oz = Math.cos(yaw) * wd / 2; a.push(placed(new THREE.CylinderGeometry(0.03, 0.03, h, 6), 0xf4f6fa, x + ox * 2, y + h / 2, z + oz * 2), placed(new THREE.BoxGeometry(0.03, 0.62, wd), col, x + ox, y + h - 0.42, z + oz, 0, yaw), placed(new THREE.BoxGeometry(0.035, 0.12, wd), 0xffffff, x + ox, y + h - 0.42, z + oz, 0, yaw)); } else a.push(placed(new THREE.CylinderGeometry(0.035, 0.035, h * 0.8, 6), col, x, y + h * 0.58, z)); return a; };
    let side = 1; const parts = { 1: [], [-1]: [] };
    for (let a = Math.max(34, C.step * 1.2); a < L - 38; a += C.step) {
      const pt = this._pointAt(a), A = this._pointAt(Math.min(L, a + 20)), bend = Math.abs(Math.atan2(pt.tx * A.tz - pt.tz * A.tx, pt.tx * A.tx + pt.tz * A.tz)), amp = C.amp * (1 - clamp(bend * 1.4, 0, 0.75)) * sstep(20, 80, a);
      const bad = (o) => { const X = pt.x + pt.nx * o, Z = pt.z + pt.nz * o; return this._nearObstacle(X, Z, C.half + 2.2) || this._nearObstacle(X + pt.tx * 8, Z + pt.tz * 8, C.half); }, o = [1, 0.5, 0, -0.6, 1.8, -1.6, 2.6, -2.6].map((k) => side * amp * k).find((v) => !bad(v)); if (o === undefined) { side = -side; continue; }
      const x = pt.x + pt.nx * o, z = pt.z + pt.nz * o, col = side > 0 ? 0xe02440 : 0x1d5cff, ny = Math.atan2(pt.nx, pt.nz), own = [];
      for (const s of [-1, 1]) own.push(...panel(x + pt.nx * s * C.half, z + pt.nz * s * C.half, col, s > 0 ? ny : ny + Math.PI, C.kind === "slalom" ? 1.75 : 1.5, C.kind === "slalom" ? 0 : 0.75)); parts[side].push(...own);
      const dye = this._dye(x - pt.nx * C.half, z - pt.nz * C.half, x + pt.nx * C.half, z + pt.nz * C.half, 0.3, col, 0.6); grp.add(dye); gates.push({ x, z, tx: pt.tx, tz: pt.tz, nx: pt.nx, nz: pt.nz, half: C.half, along: a, off: o, done: false, dye }); side = -side;
    }
    const fm = new THREE.Mesh(merge([...parts[1], ...parts[-1]]), this._vcMat); fm.castShadow = true; grp.add(fm);
    // startna hišica z rampo, ciljni lok
    const s0 = this._pointAt(11), sy = Math.atan2(s0.tx, s0.tz), B = (w, h, l, c, x, y, z, rx = 0) => placed(new THREE.BoxGeometry(w, h, l), c, x, y, z, rx), hut = merge([placed(new THREE.CylinderGeometry(0.42, 0.55, 5.6, 14), 0x14283f, -6.4, 2.8, 0), placed(new THREE.CylinderGeometry(0.42, 0.55, 5.6, 14), 0x14283f, 6.4, 2.8, 0), B(13.6, 1.1, 0.7, 0x14283f, 0, 5.7, 0), B(13.62, 0.16, 0.74, 0xffc52e, 0, 5.2, 0)]), hm = new THREE.Mesh(hut, this._vcMat); hm.position.set(s0.x, this.gy(s0.x, s0.z), s0.z); hm.rotation.y = sy; hm.castShadow = true; grp.add(hm);
    const e = this._pointAt(L - 14), ey = Math.atan2(e.tx, e.tz), hw = 8.5, arch = merge([placed(new THREE.CylinderGeometry(0.6, 0.75, 6.4, 14), 0xd3222e, -hw, 3.2, 0), placed(new THREE.CylinderGeometry(0.6, 0.75, 6.4, 14), 0xd3222e, hw, 3.2, 0), B(hw * 2 + 1.3, 1.7, 1, 0xd3222e, 0, 6.6, 0), B(hw * 2 + 1.32, 0.2, 1.04, 0xffffff, 0, 5.9, 0)]), am = new THREE.Mesh(arch, this._vcMat); am.position.set(e.x, this.gy(e.x, e.z), e.z); am.rotation.y = ey; am.castShadow = true; grp.add(am);
    for (const o of [0, 0.9]) grp.add(this._dye(e.x - e.nx * hw + e.tx * o, e.z - e.nz * hw + e.tz * o, e.x + e.nx * hw + e.tx * o, e.z + e.nz * hw + e.tz * o, 0.55, o ? 0xe02440 : 0x222433, 0.8));
    this.root.add(grp); this.course.gates = gates; this.race = { p: rec, kind: C.kind, along: 0, grp, t: 0, missed: 0, passed: 0, next: 0, splits: [], best: null, ref: C.gold }; this.world.skiRacing = true; this.score = this.penalty = 0; this.trickLog = []; this.topSpeed = this.totalAir = 0; this._markNext(); void dh; return gates;
  },

  /** Nasprotnik: posnetek vožnje ali tempo po idealni črti skozi vrata */
  _liveRival(r, i, gates) {
    const col = [0x37b8ff, 0xffb52e, 0xc05bff][i], rec = this.live.rec, g = this.world.ghostGeo(), m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ color: col, emissive: col, emissiveIntensity: 0.35, transparent: true, opacity: 0.5, roughness: 0.6, depthWrite: false })); m.scale.setScalar(1.1); this.root.add(m);
    let P = r.trace; if (!P) {
      // časovni potek iz izmerjene vožnje po tej progi (tisočinke časa na 20 enakih delih)
      const n = rec.points.length - 1, end = rec.length - 14, K = [0, ...this.live.C.pf, 1000], T = rec.cum.map((c) => { const u = (c / end) * 20, i = Math.min(19, Math.floor(u)); return (K[i] + (K[i + 1] - K[i]) * (u - i)) / 1000; }), f = r.time; P = []; const off = (s) => { let j = gates.findIndex((q) => q.along >= s); if (j < 0) return gates.length ? gates[gates.length - 1].off * 0.5 : 0; const B = gates[j], A = gates[j - 1] || { along: 0, off: 0 }, k = clamp((s - A.along) / (B.along - A.along || 1), 0, 1); return lerp(A.off, B.off, k * k * (3 - 2 * k)); }, keep = this.piste; this.piste = rec;
      for (let t0 = 0, k = 0; t0 <= r.time + 2; t0 += 0.5) { while (k < n - 1 && T[k + 1] * f < t0) k++; const s = rec.cum[k] + (rec.cum[k + 1] - rec.cum[k]) * clamp((t0 / f - T[k]) / (T[k + 1] - T[k] || 1), 0, 1), q = this._pointAt(s), o = off(s); P.push(Math.round((q.x + q.nx * o) * 10), Math.round((q.z + q.nz * o) * 10)); } this.piste = keep;
    }
    const lab = document.getElementById("ghLab" + i); if (lab) { lab.textContent = r.name; lab.style.color = "#" + new THREE.Color(col).getHexString(); } return { name: r.name, time: r.time, P, n: P.length / 2, m, lab };
  },
  /** Kdaj gre nasprotnik mimo razdalje s */
  _rivalAt(R, s) { const rec = this.live.rec; if (!R.al) { let k = 0; R.al = []; for (let i = 0; i < R.n; i++) { const x = R.P[i * 2] / 10, z = R.P[i * 2 + 1] / 10; let b = k, bd = 1e12; for (let j = k; j < Math.min(rec.points.length, k + 12); j++) { const d = (rec.points[j].x - x) ** 2 + (rec.points[j].z - z) ** 2; if (d < bd) { bd = d; b = j; } } k = b; const p = rec.points[b], q = rec.points[Math.min(rec.points.length - 1, b + 1)], l = Math.hypot(q.x - p.x, q.z - p.z) || 1; R.al.push(rec.cum[b] + ((x - p.x) * (q.x - p.x) + (z - p.z) * (q.z - p.z)) / l); } } for (let i = 1; i < R.n; i++) if (R.al[i] >= s) return (i - 1 + clamp((s - R.al[i - 1]) / (R.al[i] - R.al[i - 1] || 1), 0, 1)) * 0.5; return R.time; },

  _liveInput(inp) { const V = this.live; if (V.cd > 0 || !this.race) { inp.steer = 0; inp.brake = true; inp.tuck = inp.jump = inp.jumpPressed = false; inp.pop = 0; this.tuckOn = false; } },
  _liveTick(dt) {
    const V = this.live, I = this.input, k = this._skier(); I.rewindPressed = I.liftPressed = I.snackPressed = I.mapPressed = I.backPressed = false; k.e = 100; k.hp = 100; this._eStage = 0;
    if (V.cd > 0) { V.cd -= dt; const n = Math.ceil(V.cd - 0.6), el = document.getElementById("liveCd"); this.pos.copy(V.hold); this.vel.set(0, 0, 0); this.yaw = V.yaw; if (n !== V.n && n <= 3) { V.n = n; el.textContent = n > 0 ? String(n) : this.opts.liveGo ? this.opts.liveGo() : "GO"; el.className = "live-cd"; void el.offsetWidth; el.className = "live-cd on"; if (this.opts.onCue) this.opts.onCue(n > 0 ? "tap" : "start"); } if (V.cd <= 0.6) { V.cd = 0; this.vel.set(Math.sin(this.yaw) * 5, 0, Math.cos(this.yaw) * 5); } }
    else if (this.race) { V.t = this.race.t; while (V.tr.length / 2 <= V.t * 2) V.tr.push(Math.round(this.pos.x * 10), Math.round(this.pos.z * 10)); }
    // nasprotniki
    const t0 = V.cd > 0 ? 0 : this.race ? this.race.t : V.t += dt, W = this._W || 390, Hh = this._H || 700;
    V.rv.forEach((R) => { const f = Math.min(R.n - 1.001, t0 * 2), i = Math.floor(f), u = f - i, P = (j, c) => R.P[clamp(j, 0, R.n - 1) * 2 + c] / 10, cr = (c) => { const a = P(i - 1, c), b = P(i, c), e = P(i + 1, c), g = P(i + 2, c); return 0.5 * (2 * b + (e - a) * u + (2 * a - 5 * b + 4 * e - g) * u * u + (3 * b - a - 3 * e + g) * u * u * u); }, sh = (1 - sstep(1.5, 9, t0)) * [2.6, -2.6, 5][V.rv.indexOf(R)], x = cr(0) + Math.cos(V.yaw) * sh, z = cr(1) - Math.sin(V.yaw) * sh, dx = x - (R.x === undefined ? x : R.x), dz = z - (R.z === undefined ? z : R.z);
      if (Math.hypot(dx, dz) > 0.02) { const a = Math.atan2(dx, dz), da = Math.atan2(Math.sin(a - (R.a || a)), Math.cos(a - (R.a || a))); R.a = (R.a === undefined ? a : R.a) + da * Math.min(1, dt * 9); R.l = lerp(R.l || 0, clamp(-da * 2.4, -0.7, 0.7), Math.min(1, dt * 5)); } else if (R.a === undefined) R.a = V.yaw; R.x = x; R.z = z; const y = this.gy(x, z); R.m.position.set(x, y + 0.04, z); R.m.rotation.set(0.12, R.a, R.l || 0, "YXZ"); const D = Math.hypot(x - this.pos.x, z - this.pos.z); R.m.material.opacity = clamp((D - 1.2) / 4, 0.12, 0.55);
      if (R.lab) { _v3.set(x, y + 2.35, z).project(this.world.camera); const on = _v3.z < 1 && Math.abs(_v3.x) < 1 && D > 5 && D < 260; R.lab.classList.toggle("on", on); if (on) R.lab.style.transform = `translate(${Math.round((_v3.x * 0.5 + 0.5) * W)}px,${Math.round((0.5 - _v3.y * 0.5) * Hh)}px) translate(-50%,-100%)`; } });
  },

  _liveOver(ok) { const r = this.race, V = this.live, res = { ok, C: V.C, time: Math.round((r.t + this.penalty) * 100) / 100, penalty: this.penalty, gates: r.passed, total: this.course.gates.length, top: Math.round(this.topSpeed * 3.6), trace: V.tr.slice() }; this._endRace(); this.free = false; this.world.skiRacing = true; this._hud.banner.classList.remove("on"); this._bt = 0; if (this.opts.onLive) this.opts.onLive(res); },

  _liveOff() { const V = this.live; this.world.liveRace = false; if (!V) return; for (const R of V.rv) { if (R.m.parent) R.m.parent.remove(R.m); R.m.material.dispose(); if (R.lab) R.lab.classList.remove("on"); } this.live = null; this.world.skiRacing = false; if (this._hud.hud) this._hud.hud.classList.remove("lsk"); }
};
Object.defineProperties(SkiMode.prototype, Object.getOwnPropertyDescriptors(SkiLive));
SkiMode.LIVE = LIVE; SkiMode.LIVE_MED = LIVE_MED;
