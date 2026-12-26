/* =====================================================================
   LIVESKI: pet tekmovalnih prog po Krvavcu, štart z odštevanjem, vrata,
   nasprotniki (pravi posnetki voženj ali računalniški tempo).
   ===================================================================== */
const LIVE = [
  { id: "smuk", gl: 1, no: 1, pf: [84,136,180,222,268,311,355,430,480,530,579,624,677,721,770,817,861,907,957], kind: "downhill", from: "Zvoh", long: true, top: true, cut: 1585, set: "sun", hour: 11, step: 80, half: 5.8, amp: 10, w: 44, gold: 69, col: "#d3222e" },
  { id: "svsl", no: 2, pf: [77,150,201,275,335,408,468,519,583,628,676,706,746,788,818,856,883,924,968], kind: "superg", from: "Gradišče – Tiha dolina", cut: 725, set: "fresh", hour: 10, step: 62, half: 5.2, amp: 8.5, w: 36, gold: 44, col: "#e8821e" },
  { id: "vsl", no: 3, pf: [76,141,176,222,249,288,333,377,441,476,528,562,607,657,701,759,841,914,971], kind: "gs", from: "Njivice 1", cut: 525, set: "sun", hour: 13.5, step: 42, half: 4.2, amp: 6.5, w: 40, gold: 31, col: "#1f62e0" },
  { id: "sl", no: 4, pf: [83,137,187,233,277,317,367,398,444,489,527,561,603,723,768,808,845,881,930], kind: "slalom", from: "Tekmovalna steza II", set: "ice", hour: 9.6, step: 25, half: 2.8, amp: 3.6, w: 36, gold: 33, col: "#1f9d57" },
  { id: "noc", no: 5, pf: [77,124,170,233,272,306,338,386,474,528,584,619,659,731,788,830,867,915,956], kind: "gs", from: "Hanek", set: "sun", hour: 19.2, step: 40, half: 4.2, amp: 6.4, w: 36, gold: 40, col: "#8b46d6" },
  { id: "zvon", gl: 1, no: 6, lb: "★", pf: [78,129,174,218,262,333,386,436,484,533,579,626,671,720,771,820,865,908,958], kind: "downhill", from: "Zvoh", long: true, top: true, line: "zvonLine", set: "sun", hour: 11.5, step: 84, half: 5.8, amp: 10, w: 44, gold: 81, col: "#14283f", title: "ZVON RACE", fans: [-470, -350, -2000, 2000] },
  { id: "kris", no: 7, lb: "★", pf: [73,118,162,204,249,296,345,405,460,521,576,625,672,712,757,794,868,917,961], kind: "downhill", from: "Zvoh", long: true, top: true, line: "krisLine", set: "sun", hour: 11.5, step: 82, half: 5.8, amp: 8, w: 36, gold: 97, col: "#c2185b", title: "KRIŠKA RACE", fans: [-2000, 2000, -735, -640] }
];
const LIVE_MED = { gold: 1, silver: 1.06, bronze: 1.16 };

const SkiLive = {
  /** Trasa kot samostojna proga (točke v pravih koordinatah gore) */
  liveRec(C) {
    const w = this.world, d = w.d; C._d === d || (C.rec = null); if (C.rec) return C.rec; C._d = d;
    const src = d.pistes.find((p) => p.name === C.from) || d.pistes[0], raw = C.top && d.raceLine ? d[C.line || "raceLine"] : C.long ? SkiMode.longest(d, new Set([src.id])).pts : src.points, g = this._coarseGy || w.gy, P = raw.map((q) => ({ x: q.x, z: q.z, y: g(q.x, q.z) }));
    if (C.long && !(C.top && d.raceLine)) for (let n = 0; n < 3; n++) for (let i = 1; i < P.length - 1; i++) { P[i].x = (P[i - 1].x + P[i].x * 2 + P[i + 1].x) / 4; P[i].z = (P[i - 1].z + P[i].z * 2 + P[i + 1].z) / 4; P[i].y = g(P[i].x, P[i].z); }
    const cum = [0]; if (C.cut && !(C.top && d.raceLine)) { let l = 0, i = 1; for (; i < P.length && l < C.cut; i++) l += Math.hypot(P[i].x - P[i - 1].x, P[i].z - P[i - 1].z); P.length = i; } for (let i = 1; i < P.length; i++) cum.push(cum[i - 1] + Math.hypot(P[i].x - P[i - 1].x, P[i].z - P[i - 1].z));
    return (C.rec = { id: `live-${C.id}`, data: { name: C.id, id: C.id }, diff: "red", points: P, cum, length: cum[cum.length - 1], width: C.w, quality: 1, plan: true, drop: P[0].y - P[P.length - 1].y });
  },

  /** rivals: [{ name, time, trace? }]; trace = [x, z, x, z …] v decimetrih, korak 0,5 s */
  startLive(C, rivals = [], o0 = {}) {
    if (!this.active) { this.noPark = true; const r = this.start(); this.noPark = false; if (!r.ok) return r; }
    this._liveOff(); this._endRace(); this._hideResult(); this._sarEnd(); this.tour = null; this.at = null; this.coach = null; this._coachShow();
    const w = this.world, rec = this.liveRec(C); w.liveRace = true; w.liveClear = C.set === "sun" || C.set === "ice"; w.liveDusk = !!o0.dusk; this.markers = []; this.piste = rec; this.free = false; this._conditions(true); this._resetRun(3); const q = this._pointAt(24); this.yaw = Math.atan2(q.x - this.pos.x, q.z - this.pos.z); this.vel.set(0, 0, 0); this.progressIdx = 0; this.camAng = null;
    this.live = { C, rec, cd: C.top && !o0.quick ? 11.4 : 3.6, show: C.top && !o0.quick, n: 4, hold: this.pos.clone(), yaw: this.yaw, tr: [], tt: 0, rv: [], t: 0 }; const gates = this._liveGates(C, rec), R = rivals.slice(0, 3).map((r, i) => this._liveRival(r, i, gates)); this.live.rv = R; if (C.top && w.finishStage) { const n = rec.points.length, e = rec.points[n - 1], b = rec.points[n - 5], l = Math.hypot(e.x - b.x, e.z - b.z) || 1, dx = (e.x - b.x) / l, dz = (e.z - b.z) / l; w.finishStage({ x: e.x + dx * 37, z: e.z + dz * 37, yaw: Math.atan2(-dx, -dz), fans: C.line ? rec.points.filter((q) => q.x > C.fans[0] && q.x < C.fans[1] && q.z > C.fans[2] && q.z < C.fans[3]) : null, sub: C.line ? "SkiZvon   2026   SkiZvon" : "", title: C.title ? C.title : getLanguage() === "sl" ? "VELIKI SMUK" : getLanguage() === "de" ? "GROSSE ABFAHRT" : "THE BIG DOWNHILL" }); }
    const lead = [...R].sort((a, b) => a.time - b.time)[0]; this.race.best = lead ? gates.map((g) => this._rivalAt(lead, g.along)) : null; this._hud.hud.classList.add("lsk"); this.setCtl(); this._hud.title.classList.remove("on"); this._tt = 0; return { ok: true };
  },

  _liveGates(C, rec) {
    const grp = new THREE.Group(), gates = [], L = rec.length; this._vcMat = this._vcMat || new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.6, side: THREE.DoubleSide });
    let side = 1; const gl = [];
    const sT = this._tunnelAt(rec);
    for (let a = Math.max(34, C.step * 1.2); a < L - 38; a += C.step) {
      const pt = this._pointAt(a), A = this._pointAt(Math.min(L, a + 20)), bend = Math.abs(Math.atan2(pt.tx * A.tz - pt.tz * A.tx, pt.tx * A.tx + pt.tz * A.tz)), amp = C.amp * (1 - clamp(bend * 1.4, 0, 0.75)) * (C.top ? sstep(30, 100, a) : sstep(20, 80, a)) * (sT < 0 ? 1 : sstep(16, 90, Math.abs(a - sT))); if (sT >= 0 && Math.abs(a - sT) < 20) continue;
      const bad = (o) => { const X = pt.x + pt.nx * o, Z = pt.z + pt.nz * o; return this._nearObstacle(X, Z, C.half + 2.2) || this._nearObstacle(X + pt.tx * 8, Z + pt.tz * 8, C.half); }, o = [1, 0.5, 0, -0.6, 1.8, -1.6, 2.6, -2.6].map((k) => side * amp * k).find((v) => !bad(v)); if (o === undefined) { side = -side; continue; }
      const x = pt.x + pt.nx * o, z = pt.z + pt.nz * o, col = side > 0 ? 0xe02440 : 0x1d5cff, ny = Math.atan2(pt.nx, pt.nz);
      for (const s of [-1, 1]) gl.push({ x: x + pt.nx * s * C.half, z: z + pt.nz * s * C.half, col, i: gates.length, kind: C.kind, yaw: s > 0 ? ny : ny + Math.PI });
      const dye = this._dye(x - pt.nx * C.half, z - pt.nz * C.half, x + pt.nx * C.half, z + pt.nz * C.half, 0.3, col, 0.6); grp.add(dye); gates.push({ x, z, tx: pt.tx, tz: pt.tz, nx: pt.nx, nz: pt.nz, half: C.half, along: a, off: o, done: false, dye }); side = -side;
    }
    const gm = buildGates(gl, (a, b) => this.gy(a, b), this.envT); grp.add(gm.mesh);
    // modri črti ob idealni liniji, kot na tekmah svetovnega pokala
    if (C.kind !== "slalom") for (const s of [-1, 1]) { const pts = []; for (let a = 16; a < L - 16; a += 3) { let j = gates.findIndex((q) => q.along >= a); if (j < 0) j = gates.length; const A = gates[j - 1] || { along: 11, off: 0 }, E = gates[j] || { along: L - 14, off: 0 }, k = clamp((a - A.along) / (E.along - A.along || 1), 0, 1), q = this._pointAt(a), o = lerp(A.off, E.off, k * k * (3 - 2 * k)) + s * (C.half - 0.35); pts.push([q.x + q.nx * o, q.z + q.nz * o]); } grp.add(this._dyeLine(pts, 0.115, 0x1a5fe0, 0.55)); }
    this._raceDress(C, rec, gates, grp);
    this._raceSnow(C, rec, grp);
    // startna hišica z rampo, ciljni lok
    const en = getLanguage() !== "sl", s0 = this._pointAt(11), sa = buildArch(6.6, 5.7, 0x1450d8, "START", this.envT); sa.position.set(s0.x, this.gy(s0.x, s0.z), s0.z); sa.rotation.y = Math.atan2(s0.tx, s0.tz); grp.add(sa);
    const e = this._pointAt(L - 14), hw = 8.5, fa = buildArch(hw, 6.6, 0xd3222e, en ? "FINISH" : "CILJ", this.envT); fa.position.set(e.x, this.gy(e.x, e.z), e.z); fa.rotation.y = Math.atan2(e.tx, e.tz); grp.add(fa);
    for (const o of [0, 0.9]) grp.add(this._dye(e.x - e.nx * hw + e.tx * o, e.z - e.nz * hw + e.tz * o, e.x + e.nx * hw + e.tx * o, e.z + e.nz * hw + e.tz * o, 0.55, o ? 0xe02440 : 0x222433, 0.8));
    this.root.add(grp); this.course.gates = gates; this.an = null; this.race = { p: rec, kind: C.kind, along: 0, grp, gm, t: 0, missed: 0, passed: 0, next: 0, splits: [], best: null, ref: C.gold }; this.world.skiRacing = true; this.score = this.penalty = 0; this.trickLog = []; this.topSpeed = this.totalAir = 0; this._markNext(); return gates;
  },

  /** Kje na trasi je tunel (m od starta), -1 če ga ni */
  _tunnelAt(rec) { const T = this.world.tunnel; if (!T) return -1; let b = 9, r = -1; rec.points.forEach((q, i) => { const e = Math.hypot(q.x - T.x, q.z - T.z); if (e < b) { b = e; r = rec.cum[i]; } }); return r; },

  /** Oprema tekmovalne proge: modre črtice, smrekove vejice na snegu in varnostne mreže. Ob njih oko zazna hitrost. */
  _raceDress(C, rec, gates, grp) {
    const L = rec.length, rng = ((q) => () => { q = (q + 0x6d2b79f5) | 0; let t = Math.imul(q ^ (q >>> 15), 1 | q); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; })(C.no * 977), off = (a) => { let j = gates.findIndex((q) => q.along >= a); if (j < 0) j = gates.length; const A = gates[j - 1] || { along: 11, off: 0 }, E = gates[j] || { along: L - 14, off: 0 }, k = clamp((a - A.along) / (E.along - A.along || 1), 0, 1); return lerp(A.off, E.off, k * k * (3 - 2 * k)); };
    const v = [], c = [], ix = [], quad = (P, col) => { const o = v.length / 3; for (const p of P) { v.push(p[0], p[1], p[2]); c.push(...col); } ix.push(o, o + 1, o + 2, o, o + 2, o + 3); }, col = new THREE.Color(), rgb = (h) => { col.set(h); return [col.r, col.g, col.b]; }, Y = (x, z) => this._groundY(x, z) + 0.05;
    const blue = rgb(0x2a6bf0), H = C.half, tw = [rgb(0x23402a), rgb(0x2f5233), rgb(0x4a3a26)];
    if (C.kind !== "slalom") for (let a = 24; a < L - 20; a += 9) { const p = this._pointAt(a), o = off(a); for (const s of [-1, 1]) { const u0 = o + s * (H - 0.35), u1 = u0 + s * 1.5, P = [[u0, -0.11], [u1, -0.11], [u1, 0.11], [u0, 0.11]].map(([u, t]) => { const x = p.x + p.nx * u + p.tx * t, z = p.z + p.nz * u + p.tz * t; return [x, Y(x, z), z]; }); quad(P, blue); } }
    for (let a = 14; a < L - 14; a += 0.4) { const p = this._pointAt(a), u = off(a) + (rng() - 0.5) * 2 * (H + 3.5), t = rng() * 0.6, x = p.x + p.nx * u + p.tx * t, z = p.z + p.nz * u + p.tz * t, q = rng() * 6.283, l = 0.035 + rng() * 0.06, w = 0.007 + rng() * 0.008, dx = Math.cos(q), dz = Math.sin(q), y = Y(x, z); quad([[x - dx * l - dz * w, y, z - dz * l + dx * w], [x + dx * l - dz * w, y, z + dz * l + dx * w], [x + dx * l + dz * w, y, z + dz * l - dx * w], [x - dx * l + dz * w, y, z - dz * l - dx * w]], tw[Math.floor(rng() * 3)]); }
    const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(v, 3)); g.setAttribute("color", new THREE.Float32BufferAttribute(c, 3)); g.setAttribute("normal", new THREE.Float32BufferAttribute(v.map((_, i) => (i % 3 === 1 ? 1 : 0)), 3)); g.setIndex(ix);
    const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -6, polygonOffsetUnits: -12 })); m.receiveShadow = true; m.frustumCulled = false; grp.add(m);
    // tik pred kamero se mreža mehko umakne, da ne zakrije smučarja
    const near = (M) => { M.onBeforeCompile = (sh) => { sh.fragmentShader = sh.fragmentShader.replace("#include <clipping_planes_fragment>", "#include <clipping_planes_fragment>\n float nD = smoothstep(5.5, 10.5, length(vViewPosition)), nH = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))); if (nH >= nD) discard;"); }; M.customProgramCacheKey = () => "liveNear1"; };
    // mreže B: v odsekih po 40 do 70 m, kjer ob progi ni žičnic, hiš in drugih prog
    const nv = [], nu = [], ni = [], posts = []; let run = 0; const W = Math.min(C.w / 2 - 1.5, H + (C.kind === "downhill" ? 13 : 7.5));
    const sT = this._tunnelAt(rec), near0 = (a) => (sT < 0 ? 1 : a < sT ? sstep(12, 48, sT - a) : sstep(12, 34, a - sT));
    for (const s of [-1, 1]) { let prev = null, len = 0, gap = s > 0 ? 30 : 0; for (let a = 150; a < L - 60; a += 3) { if (sT >= 0 && Math.abs(a - sT) < 12) { prev = null; len = gap = 0; continue; } if (sT >= 0 && a < sT && sT - a < 50) gap = len = 0; if (gap > 0) { gap -= 3; prev = null; continue; } const p = this._pointAt(a), nT = near0(a), o = off(a) * 0.35 * nT + s * lerp(6.7, W, nT), x = p.x + p.nx * o, z = p.z + p.nz * o; if (this._nearObstacle(x, z, 2.2) || rec.points.some((q, i) => Math.abs(rec.cum[i] - a) > 40 && Math.hypot(q.x - x, q.z - z) < W * 0.8)) { prev = null; gap = 12; continue; }
      const y = this._groundY(x, z), b = nv.length / 3; nv.push(x, y, z, x, y + 1.75, z); nu.push(run, 0, run, 1); if (prev !== null) ni.push(prev, prev + 1, b, prev + 1, b + 1, b); prev = b; run += 1.5; posts.push([x, y, z]); len += 3; if (len > 42 + rng() * 34) { len = 0; gap = 24 + rng() * 40; } } }
    if (ni.length) { const n = new THREE.BufferGeometry(); n.setAttribute("position", new THREE.Float32BufferAttribute(nv, 3)); n.setAttribute("uv", new THREE.Float32BufferAttribute(nu, 2)); n.setIndex(ni); n.computeVertexNormals(); const nm = new THREE.Mesh(n, new THREE.MeshStandardMaterial({ color: 0xe5352b, map: this.world.netTex(), transparent: true, alphaTest: 0.12, side: THREE.DoubleSide, roughness: 0.9 })); nm.frustumCulled = false; near(nm.material); grp.add(nm);
      const pg = new THREE.CylinderGeometry(0.028, 0.034, 2, 5); pg.translate(0, 0.95, 0); const im = new THREE.InstancedMesh(pg, new THREE.MeshStandardMaterial({ color: 0xf2c230, roughness: 0.6 }), posts.length); posts.forEach((p, i) => im.setMatrixAt(i, _m4.makeTranslation(p[0], p[1], p[2]))); near(im.material); im.frustumCulled = false; im.castShadow = true; grp.add(im); }
  },

  /** Grude snega ob robu, kjer teptalec odriva sneg, in delujoči topovi za mrežo */
  _raceSnow(C, rec, grp) {
    const w = this.world, L = rec.length, rng = ((q) => () => { q = (q + 0x6d2b79f5) | 0; let t = Math.imul(q ^ (q >>> 15), 1 | q); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; })(C.no * 3571 + 9), sT = this._tunnelAt(rec), e0 = Math.min(C.w / 2 - 1.5, C.half + (C.kind === "downhill" ? 13 : 7.5));
    if (!this._lumpG) this._lumpG = [1, 2, 3].map((sd) => { const g = new THREE.IcosahedronGeometry(1, 1), P = g.attributes.position, N = g.attributes.normal; for (let i = 0; i < P.count; i++) { const x = P.getX(i), y = P.getY(i), z = P.getZ(i), h = Math.sin(x * 7.1 * sd + 1.3) * Math.sin(y * 6.3 + sd * 2.1) * Math.sin(z * 8.7 + sd), k = 0.86 + h * 0.34 + 0.12 * Math.sin(x * 3 + sd * 4); P.setXYZ(i, x * k, y * k * 0.72, z * k); } g.computeVertexNormals(); for (let i = 0; i < P.count; i++) { _v1.set(P.getX(i), P.getY(i) * 1.4, P.getZ(i)).normalize().multiplyScalar(0.55); _v2.set(N.getX(i), N.getY(i), N.getZ(i)).multiplyScalar(0.45).add(_v1); _v2.y += 0.75; _v2.normalize(); N.setXYZ(i, _v2.x, _v2.y, _v2.z); } return g; });
    this._lumpM = this._lumpM || new THREE.MeshStandardMaterial({ color: 0xf4f8ff, emissive: 0x9fb2d6, emissiveIntensity: 0.14, roughness: 0.92, metalness: 0 });
    this._lumpM.emissive.set(w.liveDusk ? 0xd59a9c : 0x9fb2d6); this._lumpM.emissiveIntensity = w.liveDusk ? 0.3 : 0.14;
    const lod = innerWidth < 700 ? 0.7 : 1, CH = 120, K = (this._lumps = []), qt = new THREE.Quaternion(), eu = new THREE.Euler(), sc = new THREE.Vector3(), ps = new THREE.Vector3();
    for (let c0 = 30; c0 < L - 40; c0 += CH) { const T = [[], [], []]; for (const s of [-1, 1]) for (let a = c0; a < Math.min(c0 + CH, L - 40); a += 0.62 / lod) {
      const cl = Math.sin(a * 0.071 + s * 2 + C.no) * 0.55 + Math.sin(a * 0.293 + s) * 0.45 + 0.1; if (rng() > cl + 0.06 || (sT >= 0 && Math.abs(a - sT) < 26)) continue;
      const p = this._pointAt(a), r = rng(), o = s * (e0 + 0.5 + (rng() + rng() - 1) * 2.1 + (r > 0.8 ? rng() * 3 : 0)), x = p.x + p.nx * o + p.tx * rng(), z = p.z + p.nz * o + p.tz * rng(), S = 0.06 + r * r * r * 0.27 + rng() * 0.09, y = this._groundY(x, z); ps.set(x, y + S * 0.18, z); T[Math.floor(rng() * 3)].push(_m4.compose(ps, qt.setFromEuler(eu.set(rng() * 0.6, rng() * 6.283, rng() * 0.6)), sc.set(S * (0.8 + rng() * 0.6), S, S * (0.8 + rng() * 0.6))).clone()); }
      const m = this._pointAt(Math.min(L, c0 + CH / 2)); T.forEach((A, i) => { if (!A.length) return; const im = new THREE.InstancedMesh(this._lumpG[i], this._lumpM, A.length); A.forEach((M, j) => im.setMatrixAt(j, M)); im.castShadow = true; im.computeBoundingSphere(); grp.add(im); K.push({ im, x: m.x, z: m.z }); }); }
    // topovi: v presledkih, na zunanji strani mreže, pihajo navzdol ob progi in malo stran od nje
    const G = [], st = C.kind === "slalom" ? 170 : 240; let side = C.no % 2 ? 1 : -1; for (let a = 130; a < L - 110; a += 12) { if (sT >= 0 && Math.abs(a - sT) < 70) continue; const p = this._pointAt(a); let ok = false; for (const s of [side, -side]) { const o = s * (e0 + 4.2), x = p.x + p.nx * o, z = p.z + p.nz * o, dx = p.tx * 0.93 + p.nx * s * 0.37, dz = p.tz * 0.93 + p.nz * s * 0.37, X = x + dx * 11, Z = z + dz * 11; if (this._nearObstacle(x, z, 2.4) || this._nearObstacle(X, Z, 3) || Math.abs(this._groundY(x, z) - this._groundY(p.x, p.z)) > 7 || rec.points.some((q, i) => Math.abs(rec.cum[i] - a) > 60 && Math.hypot(q.x - x, q.z - z) < e0 + 3)) continue; G.push({ x, z, dx, dz }); side = -s; ok = true; break; } if (ok) a += st - 12 + rng() * 60; }
    w.setRaceGuns(G);
  },

  /** Nasprotnik: posnetek vožnje ali tempo po idealni črti skozi vrata */
  _liveRival(r, i, gates) {
    const col = [0x37b8ff, 0xffb52e, 0xc05bff][i], rec = this.live.rec, g = (this._ghG = this._ghG || (() => { this.onGround = true; this.skier.race(65); for (let k = 0; k < 40; k++) this._animateSkier(0.05, { tuck: false, brake: false }); this.skier.flesh(); return bakeSkier(this.skier); })()), mt = new THREE.MeshStandardMaterial({ color: col, transparent: true, opacity: 0.5, roughness: 0.35, envMap: this.envT, envMapIntensity: 0.9 }), m = new THREE.Mesh(g, mt);
    mt.onBeforeCompile = (sh) => { sh.fragmentShader = sh.fragmentShader.replace("#include <opaque_fragment>", "{ float f = pow(1.0 - abs(dot(normalize(vViewPosition), normal)), 1.6); outgoingLight += diffuseColor.rgb * (0.25 + 1.1 * f); diffuseColor.a *= 0.55 + 0.9 * f; }\n#include <opaque_fragment>"); }; mt.customProgramCacheKey = () => "ghost-v2"; m.scale.setScalar(1.12); m.castShadow = true; this.root.add(m);
    let P = r.trace; if (!P) {
      // časovni potek iz izmerjene vožnje po tej progi (tisočinke časa na 20 enakih delih)
      const n = rec.points.length - 1, end = rec.length - 14, K = [0, ...this.live.C.pf, 1000], T = rec.cum.map((c) => { const u = (c / end) * 20, i = Math.min(19, Math.floor(u)); return (K[i] + (K[i + 1] - K[i]) * (u - i)) / 1000; }), f = r.time; P = []; const off = (s) => { let j = gates.findIndex((q) => q.along >= s); if (j < 0) return gates.length ? gates[gates.length - 1].off * 0.5 : 0; const B = gates[j], A = gates[j - 1] || { along: 0, off: 0 }, k = clamp((s - A.along) / (B.along - A.along || 1), 0, 1); return lerp(A.off, B.off, k * k * (3 - 2 * k)); }, keep = this.piste; this.piste = rec;
      for (let t0 = 0, k = 0; t0 <= r.time + 2; t0 += 0.5) { while (k < n - 1 && T[k + 1] * f < t0) k++; const s = rec.cum[k] + (rec.cum[k + 1] - rec.cum[k]) * clamp((t0 / f - T[k]) / (T[k + 1] - T[k] || 1), 0, 1), q = this._pointAt(s), o = off(s); P.push(Math.round((q.x + q.nx * o) * 10), Math.round((q.z + q.nz * o) * 10)); } this.piste = keep;
    }
    const lab = document.getElementById("ghLab" + i); if (lab) { lab.textContent = r.name; lab.style.color = "#" + new THREE.Color(col).getHexString(); } return { name: r.name, time: r.time, P, n: P.length / 2, m, lab };
  },
  /** Kdaj gre nasprotnik mimo razdalje s */
  _rivalAt(R, s) { const rec = this.live.rec; if (!R.al) { let k = 0; R.al = []; for (let i = 0; i < R.n; i++) { const x = R.P[i * 2] / 10, z = R.P[i * 2 + 1] / 10; let b = k, bd = 1e12; for (let j = k; j < Math.min(rec.points.length, k + 12); j++) { const d = (rec.points[j].x - x) ** 2 + (rec.points[j].z - z) ** 2; if (d < bd) { bd = d; b = j; } } k = b; const p = rec.points[b], q = rec.points[Math.min(rec.points.length - 1, b + 1)], l = Math.hypot(q.x - p.x, q.z - p.z) || 1; R.al.push(rec.cum[b] + ((x - p.x) * (q.x - p.x) + (z - p.z) * (q.z - p.z)) / l); } } for (let i = 1; i < R.n; i++) if (R.al[i] >= s) return (i - 1 + clamp((s - R.al[i - 1]) / (R.al[i] - R.al[i - 1] || 1), 0, 1)) * 0.5; return R.time; },

  /** Uvod: jezero in zgornja postaja, nato smučar na startu, na koncu pogled čez njegova ramena */
  _introCam() {
    const V = this.live, cam = this.world.camera, u = clamp((11.4 - V.cd) / 8, 0, 1), P = V.hold, fx = Math.sin(V.yaw), fz = Math.cos(V.yaw), K = this.world.d.summitLake || { x: P.x, z: P.z, y: P.y }, S = this.world.d.lifts.reduce((a, l) => (l.top.y > a.top.y ? l : a)).top, port = clamp((1 - cam.aspect) * 1.6, 0, 1), g = (x, z, h) => Math.max(this.gy(x, z) + 1.2, h), mx = (K.x * 1.2 + S.x) / 2.2, mz = (K.z * 1.2 + S.z) / 2.2;
    const A = [[K.x + 78, K.y + 34 + port * 12, K.z - 52 - port * 14], [mx, K.y + 1, mz], 50 + port * 14], B = [[K.x + 40, K.y + 19, K.z - 78], [lerp(mx, P.x, 0.45), K.y + 4, lerp(mz, P.z, 0.45)], 50 + port * 12];
    const mix = (a, b, k) => { k = k * k * (3 - 2 * k); return [0, 1].map((i) => a[i].map((v, j) => lerp(v, b[i][j], k))).concat(lerp(a[2], b[2], k)); }; let q;
    if (u < 0.24) { q = mix(A, B, (u / 0.24) * 0.6); V.look = null; }
    else {      // smučar pogleda proti zgornji sedežnici, nato se obrne naravnost navzdol; kamera gleda čez njegova ramena
      const e = sstep(0.50, 0.86, u), up = Math.atan2(S.x - P.x, S.z - P.z), da = Math.atan2(Math.sin(V.yaw - up), Math.cos(V.yaw - up)), a = up + da * e, sx = Math.sin(a), cx = Math.cos(a), R = lerp(5.2, 6, e), x = P.x - sx * R + cx * 1.1 * (1 - e), z = P.z - cx * R - sx * 1.1 * (1 - e), s = 16, y1 = lerp(P.y + 5.2, this.gy(P.x + fx * s, P.z + fz * s) + 0.7, e);
      V.look = up + da * sstep(0.46, 0.80, u); q = [[x, g(x, z, lerp(P.y + 1.5, P.y + 2.7, e)), z], [P.x + sx * s, y1, P.z + cx * s], lerp(54, 58, e) + port * lerp(14, 8, e)];
    }
    cam.position.set(...q[0]); cam.fov = q[2]; cam.updateProjectionMatrix(); cam.lookAt(...q[1]);
  },
  /** Način krmiljenja na tekmi: en palec, dva palca ali gumba */
  setCtl(m) {
    const on = m !== null, c = SkiMode.ctl || "btn", h = this._hud.hud; this.input.live = on ? c : null; this.input.brk = false; if (this.input._knob) this.input._knob(); this.input.pads = { l: null, r: null }; if (h) for (const k of ["one", "two", "btn"]) h.classList.toggle("ctl-" + k, on && k === c);
  },
  _liveInput(inp) { const V = this.live; if (V.cd > 0 || !this.race) { inp.steer = 0; inp.brake = true; inp.tuck = inp.jump = inp.jumpPressed = false; inp.pop = 0; this.tuckOn = false; } },
  _liveTick(dt) {
    const V = this.live, I = this.input, k = this._skier(); I.rewindPressed = I.liftPressed = I.snackPressed = I.mapPressed = I.backPressed = false; k.e = 100; k.hp = 100; this._eStage = 0;
    { const on = !!(V.show && V.cd > 3.45); if (on !== !!V.shown) { V.shown = on; this._hud.hud.classList.toggle("intro", on); const el = document.getElementById("liveIn") || this._hud.hud.parentNode.appendChild(Object.assign(document.createElement("div"), { id: "liveIn" })); el.className = on ? "on" : ""; if (on) { const p = V.rec.points[0]; void p; el.innerHTML = "<b></b><span></span>"; el.children[0].textContent = "Zvoh, 1965 m"; el.children[1].textContent = Math.round(V.rec.length / 10) * 10 + " m, ↓ " + Math.round(V.rec.drop) + " m"; } else if (V.hint) { this._banner(V.hint, "", "", 4); V.hint = null; } } }
    if (V.show && V.cd > 3.6 && (I.keys.size || I.stick || V.skip)) V.cd = 3.5;
    if (V.cd > 0) { if (V.cd < 3.4 && !this.world._cal) this.world.calibrate(); V.cd -= dt; const n = Math.ceil(V.cd - 0.6), el = document.getElementById("liveCd"); this.pos.copy(V.hold); this.vel.set(0, 0, 0); this.yaw = V.show && V.cd > 3.4 && V.look != null ? V.look : V.yaw; if (n !== V.n && n <= 3) { V.n = n; el.textContent = n > 0 ? String(n) : this.opts.liveGo ? this.opts.liveGo() : "GO"; el.className = "live-cd"; void el.offsetWidth; el.className = "live-cd on"; if (this.opts.onCue) this.opts.onCue(n > 0 ? "tap" : "start"); } if (V.cd <= 0.6) { V.cd = 0; this.vel.set(Math.sin(this.yaw) * 5, 0, Math.cos(this.yaw) * 5); } }
    else if (this.race) { V.t = this.race.t; while (V.tr.length / 2 <= V.t * 2) V.tr.push(Math.round(this.pos.x * 10), Math.round(this.pos.z * 10)); }
    if (this._lumps && (V.lt = (V.lt || 0) + 1) % 12 === 1) for (const q of this._lumps) q.im.visible = Math.hypot(q.x - this.pos.x, q.z - this.pos.z) < 270;
    // nasprotniki
    const t0 = V.cd > 0 ? 0 : this.race ? this.race.t : V.t += dt, W = this._W || 390, Hh = this._H || 700;
    V.rv.forEach((R) => { const f = Math.min(R.n - 1.001, t0 * 2), i = Math.floor(f), u = f - i, P = (j, c) => R.P[clamp(j, 0, R.n - 1) * 2 + c] / 10, cr = (c) => { const a = P(i - 1, c), b = P(i, c), e = P(i + 1, c), g = P(i + 2, c); return 0.5 * (2 * b + (e - a) * u + (2 * a - 5 * b + 4 * e - g) * u * u + (3 * b - a - 3 * e + g) * u * u * u); }, sh = (1 - sstep(1.5, 9, t0)) * [2.6, -2.6, 5][V.rv.indexOf(R)], x = cr(0) + Math.cos(V.yaw) * sh, z = cr(1) - Math.sin(V.yaw) * sh, dx = x - (R.x === undefined ? x : R.x), dz = z - (R.z === undefined ? z : R.z);
      if (Math.hypot(dx, dz) > 0.02) { const a = Math.atan2(dx, dz), da = Math.atan2(Math.sin(a - (R.a || a)), Math.cos(a - (R.a || a))); R.a = (R.a === undefined ? a : R.a) + da * Math.min(1, dt * 9); R.l = lerp(R.l || 0, clamp(-da * 2.4, -0.7, 0.7), Math.min(1, dt * 5)); } else if (R.a === undefined) R.a = V.yaw; R.x = x; R.z = z; const y = this.gy(x, z); R.m.visible = !(V.show && V.cd > 3.4); R.m.position.set(x, y + 0.04, z); R.m.rotation.set(0.12, R.a, R.l || 0, "YXZ"); const D = Math.hypot(x - this.pos.x, z - this.pos.z); R.m.material.opacity = clamp((D - 1.2) / 4, 0.12, 0.55);
      if (R.lab) { _v3.set(x, y + 2.35, z).project(this.world.camera); const on = _v3.z < 1 && Math.abs(_v3.x) < 1 && D > 5 && D < 260; R.lab.classList.toggle("on", on); if (on) R.lab.style.transform = `translate(${Math.round((_v3.x * 0.5 + 0.5) * W)}px,${Math.round((0.5 - _v3.y * 0.5) * Hh)}px) translate(-50%,-100%)`; } });
  },

  _liveOver(ok) { const r = this.race, V = this.live, C0 = V.C.gold, res = { ok, C: V.C, time: Math.round((r.t + this.penalty) * 100) / 100, penalty: this.penalty, gates: r.passed, total: this.course.gates.length, top: Math.round(this.topSpeed * 3.6), trace: V.tr.slice() }; res.an = this._anDone(res); V.old = r.grp; r.grp = null; const q = res.time / (r.ref || C0); this._endRace(); this.free = false; this._finStart(ok, r); this._hud.hud.classList.add("fin"); this.fin.rank = ok ? (q <= LIVE_MED.gold ? 1 : q <= LIVE_MED.silver ? 2 : q <= LIVE_MED.bronze ? 3 : 0) : 0; this.world.skiRacing = true; this._hud.banner.classList.remove("on"); this._bt = 0; if (this.opts.onLive) this.opts.onLive(res); },

  /** Po cilju: smučar odpelje še malo po ravnem, zasuče smuči in se ustavi, preden se teren vzpne */
  _finStart(ok, r) {
    const P = r.p.points, n = P.length, a = P[Math.max(0, n - 5)], b = P[n - 1], vh = Math.hypot(this.vel.x, this.vel.z), l = Math.hypot(b.x - a.x, b.z - a.z) || 1; let dx = ok ? (b.x - a.x) / l : this.vel.x / (vh || 1), dz = ok ? (b.z - a.z) / l : this.vel.z / (vh || 1);
    if (vh > 1) { dx = dx * 0.5 + (this.vel.x / vh) * 0.5; dz = dz * 0.5 + (this.vel.z / vh) * 0.5; const q = Math.hypot(dx, dz) || 1; dx /= q; dz /= q; }
    let D = 38; for (let s = 6; s <= 38; s += 2) { const x = this.pos.x + dx * s, z = this.pos.z + dz * s; if (this._nearObstacle(x, z, 1.6) || (ok && this.gy(x, z) > this.pos.y + 1.2)) { D = Math.max(7, s - 5); break; } }
    this.fin = { t: 0, ok, dx, dz, D, v: 0, a: 0, side: this._nearObstacle(this.pos.x + dx * D - dz * 5, this.pos.z + dz * D + dx * 5, 3) ? -1 : 1, up: 0, s: 0 }; this.tuckOn = false;
  },
  _finish(dt, inp) {
    const F = this.fin; F.t += dt; inp.steer = 0; inp.tuck = inp.jump = inp.jumpPressed = false; inp.pop = 0; inp.brake = false; this.tuckOn = false; if (!this.onGround) return false;
    if (!F.a) { F.v = Math.max(4, Math.hypot(this.vel.x, this.vel.z)); F.a = (F.v * F.v) / (2 * F.D); F.v0 = F.v; }
    F.v = Math.max(0, F.v - F.a * dt); const k = 1 - F.v / F.v0, turn = sstep(0.42, 0.86, k), yaw = Math.atan2(F.dx, F.dz) + F.side * 1.42 * turn, P = this.pos;
    this.yaw += Math.atan2(Math.sin(yaw - this.yaw), Math.cos(yaw - this.yaw)) * (1 - Math.exp(-dt * 7)); P.x += F.dx * F.v * dt; P.z += F.dz * F.v * dt; P.y = this._groundY(P.x, P.z); this.vel.set(F.dx * F.v, 0, F.dz * F.v);
    inp.brake = turn > 0.05 && F.v > 0.6; this.skid = turn * clamp(F.v / 6, 0, 1.2); this.lean = lerp(this.lean, 0, 1 - Math.exp(-dt * 5)); this.steerS = lerp(this.steerS, 0, 1 - Math.exp(-dt * 6)); this.shake = 0; this.load = lerp(this.load, 1, 1 - Math.exp(-dt * 6)); this._lastInput = inp;
    if (F.v > 0.3) { this._addTrack(dt); this._sprayGround(dt, "groomed", F.v); } F.up = lerp(F.up, F.ok && F.v < 1.5 ? 1 : 0, 1 - Math.exp(-dt * 4)); this._podium(dt, F); return true;
  },
  /** Stopničke: ko se smučar ustavi in ima medaljo, sledi kratka zatemnitev in podelitev pred Plažo */
  _podium(dt, F) {
    const st = this.world.stage; if (!F.rank || !st) return; if (F.v > 0.05 && !F.pod) return; F.ps = (F.ps || 0) + dt;
    if (F.ps > 0.9 && !F.fd) { F.fd = document.createElement("div"); F.fd.className = "live-fade"; this._hud.hud.parentNode.appendChild(F.fd); void F.fd.offsetWidth; F.fd.classList.add("on"); }
    if (F.ps > 1.35 && !F.pod) { F.pod = st.steps[F.rank - 1]; F.pt = 0; st.mine = F.rank; F.cp = null; this._gear(false); if (this.opts.onCue) this.opts.onCue("start"); }
    if (F.pod) { F.pt += dt; const p = F.pod; this.pos.set(p.x, p.y - 0.2, p.z); this.yaw = st.yaw; this.vel.set(0, 0, 0); this.skid = this.lean = 0; if (F.pt > 0.12 && F.fd) { F.fd.classList.remove("on"); const e = F.fd; if (F.pt > 0.8) { e.remove(); } } }
  },
  /** Smuči in palice: na stopničkah jih smučar nima */
  _gear(on) { const m = this.skier; if (!m) return; for (const s of m.skis || []) s.visible = on; for (const a of m.arms || []) if (a.pole) a.pole.visible = on; for (const q of m.arms || []) q.noPole = !on; },
  /** Kamera v izteku: mirno zaokroži pred smučarja in ga pokaže nad oknom z rezultatom */
  _finCam(dt) {
    const F = this.fin, cam = this.world.camera, P = this.pos, k = sstep(0.7, 3.2, F.t); if (F.pod) { const st = this.world.stage, pt = clamp((1 - cam.aspect) * 1.6, 0, 1), a = st.yaw + 0.5 - 0.28 * (1 - Math.exp(-F.pt * 0.35)), D = 9.5 + pt * 6.5, x = st.x + Math.sin(a) * D, z = st.z + Math.cos(a) * D; cam.position.set(x, Math.max(this.gy(x, z) + 1.3, st.y + 1.9), z); cam.fov = 44 + pt * 8; cam.updateProjectionMatrix(); { const rs = document.querySelector(".live-res:not(.wait)"); F.sh = lerp(F.sh || 0, rs ? 1 : 0, 1 - Math.exp(-dt * 3)); } const sd = F.sh * (window.innerWidth >= 800 ? 2.9 : 0); cam.lookAt(st.x + Math.cos(a) * sd, st.y + 1.9 - F.sh * (0.1 + pt * 3.4), st.z - Math.sin(a) * sd); this.camLook = this.camAng = null; if (this.world.controls && this.world.controls.target) this.world.controls.target.set(st.x, st.y, st.z); return; }
    const port = clamp((1 - cam.aspect) * 1.6, 0, 1), D = 6 + port * 2.4, a = Math.atan2(F.dx, F.dz) + Math.PI * (1 - k) + F.side * 0.95 * k; if (!F.cp) F.cp = cam.position.clone();
    const h0 = 2.5 - 0.7 * k, tx = P.x + Math.sin(a) * D, tz = P.z + Math.cos(a) * D, ty = Math.max(this.gy(tx, tz) + 1.35, P.y + h0); F.cp.lerp(_v2.set(tx, ty, tz), 1 - Math.exp(-dt * 5)); F.cp.y = Math.max(F.cp.y, this.gy(F.cp.x, F.cp.z) + 1.2); cam.position.copy(F.cp); const fv = lerp(cam.fov, 50, 1 - Math.exp(-dt * 3)); cam.fov = F.fv = F.fv === undefined ? cam.fov : lerp(F.fv, 50, 1 - Math.exp(-dt * 2.4)); void fv; cam.updateProjectionMatrix(); cam.lookAt(P.x, P.y + lerp(1, 0.25 - port * 1.5, k), P.z);
    this.camLook = null; this.camAng = null; if (this.world.controls && this.world.controls.target) this.world.controls.target.copy(P);
  },

  _liveOff() { const V = this.live, LI = document.getElementById("liveIn"); if (LI) LI.className = ""; if (this._hud.hud) this._hud.hud.classList.remove("intro", "fin"); this.world.liveRace = this.world.liveClear = this.world.liveDusk = false; if (this.world.raceGuns) this.world.setRaceGuns(null); if (this.fin && this.fin.fd) this.fin.fd.remove(); if (this.fin && this.fin.pod) this._gear(true); this.fin = null; if (this.world.stage) this.world.finishStage(null); if (V && V.old) { this._dropGates(V.old); V.old = null; } if (!V) return; for (const R of V.rv) { if (R.m.parent) R.m.parent.remove(R.m); R.m.material.dispose(); if (R.lab) R.lab.classList.remove("on"); } this.live = null; this.world.skiRacing = false; if (this._hud.hud) this._hud.hud.classList.remove("lsk"); this.setCtl(null); }
};
Object.defineProperties(SkiMode.prototype, Object.getOwnPropertyDescriptors(SkiLive));
SkiMode.LIVE = LIVE; SkiMode.LIVE_MED = LIVE_MED;
