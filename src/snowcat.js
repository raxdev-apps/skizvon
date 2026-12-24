/* =====================================================================
   RATRAK: nočna izmena. Igralec sam pelje teptalec po odseku proge.
   Freza za njim pusti svež rebrast sneg (rebra riše maska v senčilniku
   snega), kakovost proge v igri zares zraste.
   ===================================================================== */
const CATT = {
  sl: { name: "Ratrak", job: "Odsek {a} od {b}", hint: "Ratrak pelje sam. Drži levo ali desno, da zaviješ.", hintK: "Zavijaj s puščicama levo in desno.", obst: "Pazi na stebre", away: "Nazaj na odsek", rev: "Vzvratno", fwd: "Naprej", up: "Freza je dvignjena", done: "Odsek je urejen", pile: "Kup snega", pushH: "Zapelji v kupe, deska jih razrine po progi", spread: "Razrinjeno", snow: "Sneg na progi", pay: "Zaslužek", over: "Dvakrat zvoženo", time: "Čas", next: "Naslednji odsek", ski: "Presmučaj progo", end: "Končaj izmeno", allDone: "Vsa proga je urejena", half: "Pol odseka je urejenega", last: "Še malo, poglej bele lise na načrtu", old: "Danes že urejeno", s3: "Mojstrsko", s2: "Dobro", s1: "Opravljeno" },
  en: { name: "Snowcat", job: "Section {a} of {b}", hint: "It drives by itself. Hold left or right to turn.", hintK: "Steer with the left and right arrows.", obst: "Mind the towers", away: "Back to the section", rev: "Reverse", fwd: "Forward", up: "Tiller is raised", done: "Section groomed", pile: "Snow pile", pushH: "Drive into the piles, the blade spreads them", spread: "Spread", snow: "Snow on the piste", pay: "Earned", over: "Driven twice", time: "Time", next: "Next section", ski: "Ski the piste", end: "End the shift", allDone: "The whole piste is groomed", half: "Half the section is done", last: "Nearly there, check the white gaps on the plan", old: "Already groomed today", s3: "Masterful", s2: "Good", s1: "Done" },
  de: { name: "Pistenraupe", job: "Abschnitt {a} von {b}", hint: "Sie fährt von selbst. Links oder rechts halten zum Lenken.", hintK: "Mit den Pfeiltasten links und rechts lenken.", obst: "Achtung, Stützen", away: "Zurück zum Abschnitt", rev: "Rückwärts", fwd: "Vorwärts", up: "Fräse ist angehoben", done: "Abschnitt präpariert", pile: "Schneehaufen", pushH: "Fahre in die Haufen, der Schild verteilt sie", spread: "Verteilt", snow: "Schnee auf der Piste", pay: "Verdienst", over: "Doppelt gefahren", time: "Zeit", next: "Nächster Abschnitt", ski: "Piste fahren", end: "Schicht beenden", allDone: "Die ganze Piste ist präpariert", half: "Der halbe Abschnitt ist fertig", last: "Fast fertig, achte auf die weißen Lücken im Plan", old: "Heute schon präpariert", s3: "Meisterhaft", s2: "Gut", s1: "Erledigt" }
};
const ct = (k, v) => { let s = (CATT[getLanguage()] || CATT.en)[k]; if (v) for (const q in v) s = s.replace(`{${q}}`, v[q]); return s; };
const CAT = { w: 5.4, back: -3.9, need: 0.94, sec: 200, maxW: 21 };

/** Maska odseka v pogledu od zgoraj: R = zvoženo, G = rob sledi, B = območje odseka */
class CatMask {
  constructor(renderer, cx, cz, L) {
    this.r = renderer; this.cx = cx; this.cz = cz; this.L = L; this.max = 260; this.list = [];
    this.rt = new THREE.WebGLRenderTarget(1024, 1024, { depthBuffer: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, generateMipmaps: false });
    const g = new THREE.BufferGeometry(), ix = [];
    for (let i = 0; i < this.max; i++) { const b = i * 4; ix.push(b, b + 1, b + 2, b + 2, b + 1, b + 3); }
    g.setAttribute("position", new THREE.BufferAttribute(this.P = new Float32Array(this.max * 12), 3).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute("aQ", new THREE.BufferAttribute(this.Q = new Float32Array(this.max * 8), 2).setUsage(THREE.DynamicDrawUsage)); g.setIndex(ix);
    this.mat = new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendEquation: THREE.MaxEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor,
      vertexShader: "attribute vec2 aQ; varying vec2 vQ; void main(){ vQ = aQ; gl_Position = vec4(position.xy, 0.0, 1.0); }",
      fragmentShader: "varying vec2 vQ; void main(){ float u = abs(vQ.x); gl_FragColor = vQ.y > 0.5 ? vec4(0.0, 0.0, 1.0 - smoothstep(0.93, 1.0, u), 1.0) : vec4(1.0 - smoothstep(0.93, 1.0, u), smoothstep(0.86, 0.94, u) * (1.0 - smoothstep(0.95, 1.0, u)), 0.0, 1.0); }" });
    this.mesh = new THREE.Mesh(g, this.mat); this.mesh.frustumCulled = false; this.scene = new THREE.Scene(); this.scene.add(this.mesh); this.cam = new THREE.Camera(); this.fresh = true;
  }
  /** Štirikotnik: levo in desno prej, levo in desno zdaj */
  quad(a, b, c, d, kind) { if (this.list.length < this.max) this.list.push([a, b, c, d, kind]); }
  flush() {
    const r = this.r; if (!r || (!this.fresh && !this.list.length)) return;
    const old = r.getRenderTarget(), ac = r.autoClear; r.setRenderTarget(this.rt); r.autoClear = false;
    if (this.fresh) { const cc = r.getClearColor(new THREE.Color()), ca = r.getClearAlpha(); r.setClearColor(0, 0); r.clear(true, false, false); r.setClearColor(cc, ca); this.fresh = false; }
    const k = 2 / this.L; let n = 0;
    for (const q of this.list) { for (let i = 0; i < 4; i++) { this.P[(n * 4 + i) * 3] = (q[i][0] - this.cx) * k; this.P[(n * 4 + i) * 3 + 1] = (q[i][1] - this.cz) * k; this.Q[(n * 4 + i) * 2] = i & 1 ? 1 : -1; this.Q[(n * 4 + i) * 2 + 1] = q[4]; } n++; }
    this.list.length = 0;
    if (n) { const A = this.mesh.geometry.attributes; A.position.needsUpdate = A.aQ.needsUpdate = true; this.mesh.geometry.setDrawRange(0, n * 6); r.render(this.scene, this.cam); }
    r.autoClear = ac; r.setRenderTarget(old);
  }
  dispose() { this.rt.dispose(); this.mesh.geometry.dispose(); this.mat.dispose(); }
}

/** Teptalec v pravi velikosti (dolg 8,6 m, gosenice 4,2 m, deska in freza 5,4 m), naprej = +Z */
function buildSnowcat(dot) {
  const B = (w, h, l) => new THREE.BoxGeometry(w, h, l), Cy = (r, l, n = 14) => new THREE.CylinderGeometry(r, r, l, n), RED = 0xc8161d, DK = 0x1c2026, GR = 0x565e68, WH = 0xf2f5f8, g = new THREE.Group(), L = [];
  const add = (geo, c, x, y, z, rx, ry, rz) => L.push(placed(geo, c, x, y, z, rx, ry, rz));
  const prof = (pts, w, c, x = 0) => { const s = new THREE.Shape(); pts.forEach(([z, y], i) => (i ? s.lineTo(-z, y) : s.moveTo(-z, y))); s.closePath(); const e = new THREE.ExtrudeGeometry(s, { depth: w, bevelEnabled: true, bevelThickness: 0.05, bevelSize: 0.05, bevelSegments: 2, curveSegments: 6 }); e.translate(0, 0, -w / 2); e.rotateY(Math.PI / 2); L.push(placed(e, c, x, 0, 0)); };
  // podvozje, kolesa, gosenice
  add(B(1.5, 0.55, 4.7), DK, 0, 0.78, 0);
  const TL = 1.95, TR = 0.47, TY = 0.5, belt = new THREE.Shape(); belt.absarc(TL, 0, TR, -Math.PI / 2, Math.PI / 2, false); belt.absarc(-TL, 0, TR, Math.PI / 2, Math.PI * 1.5, false); belt.closePath();
  const hole = new THREE.Path(); hole.absarc(-TL, 0, TR - 0.07, Math.PI * 1.5, Math.PI / 2, true); hole.absarc(TL, 0, TR - 0.07, Math.PI / 2, -Math.PI / 2, true); hole.closePath(); belt.holes.push(hole);
  for (const s of [-1, 1]) {
    const e = new THREE.ExtrudeGeometry(belt, { depth: 1.34, bevelEnabled: false, curveSegments: 9 }); e.translate(0, 0, -0.67); e.rotateY(Math.PI / 2); L.push(placed(e, 0x14161a, s * 1.42, TY, 0));
    for (let i = 0; i < 5; i++) { const z = -1.95 + i * 0.975, r = i === 0 || i === 4 ? 0.36 : 0.33; add(Cy(r, 1.2), 0x23272e, s * 1.42, TY - (i % 4 ? 0.05 : 0), z, 0, 0, Math.PI / 2); add(Cy(r * 0.55, 1.26), GR, s * 1.42, TY - (i % 4 ? 0.05 : 0), z, 0, 0, Math.PI / 2); }
    add(B(1.3, 0.07, 3.5), RED, s * 1.42, 1.13, -0.1); add(B(0.05, 0.16, 3.5), WH, s * 2.06, 1.1, -0.1); add(B(1.3, 0.07, 0.8), RED, s * 1.42, 0.99, 1.98, 0.38);
    add(B(0.12, 0.05, 0.9), GR, s * 1.3, 1.62, 1.35, 0, s * 0.9, 0); add(B(0.1, 0.42, 0.24), DK, s * 1.66, 1.9, 1.6);      // ogledalo
    add(B(0.14, 0.14, 1.5), GR, s * 0.72, 0.62, 2.85, 0.05); add(B(0.14, 0.14, 1.3), GR, s * 0.62, 0.66, -2.75, -0.08);
    add(Cy(0.07, 1.25, 10), 0xa9b2bb, s * 0.98, 2.35, -0.62); add(B(0.05, 0.05, 2.1), GR, s * 1.08, 2.12, -1.72); for (const z of [-0.75, -2.7]) add(B(0.05, 0.5, 0.05), GR, s * 1.08, 1.9, z);
  }
  // kabina, motorni pokrov
  prof([[2.12, 1.02], [2.3, 1.34], [2.18, 1.62], [1.62, 1.62], [-0.28, 1.62], [-0.28, 1.02]], 2.3, RED); prof([[1.52, 2.82], [1.36, 2.98], [-0.12, 2.98], [-0.26, 2.84]], 2.24, RED);
  add(B(2.2, 1.24, 0.09), RED, 0, 2.22, -0.24); for (const s of [-1, 1]) { add(B(0.08, 1.32, 0.08), RED, s * 1.1, 2.22, 1.83, -0.46); add(B(0.07, 1.22, 0.07), RED, s * 1.12, 2.22, 0.72); }
  prof([[-0.36, 1.02], [-0.36, 1.86], [-2.5, 1.66], [-2.62, 1.02]], 2.1, RED); for (let i = 0; i < 5; i++) add(B(1.5, 0.03, 0.1), DK, 0, 1.87 - i * 0.032, -0.8 - i * 0.34, -0.09); add(B(2.22, 0.12, 1.9), WH, 0, 1.2, -1.5);
  add(B(2.16, 0.05, 1.1), DK, 0, 1.69, 1.62); add(B(0.5, 0.2, 0.05), 0x2f6f9f, 0.62, 1.84, 1.75, -0.4); add(new THREE.TorusGeometry(0.17, 0.02, 6, 16), DK, -0.35, 1.98, 1.0, 0.9);
  // voznik
  add(B(0.52, 0.66, 0.3), 0x1d4f8f, -0.35, 2.02, 0.42); add(new THREE.SphereGeometry(0.17, 12, 9), 0xe7b795, -0.35, 2.5, 0.45); add(new THREE.SphereGeometry(0.185, 12, 6, 0, TAU, 0, Math.PI * 0.5), RED, -0.35, 2.52, 0.44); add(B(0.6, 0.8, 0.12), DK, -0.35, 1.98, 0.18); add(B(0.09, 0.09, 0.5), 0x1d4f8f, -0.08, 2.05, 0.72); add(B(0.09, 0.09, 0.5), 0x1d4f8f, -0.62, 2.05, 0.72);
  // deska: ukrivljena, s krili
  const bl = [[0.25, 3.42, 0.5], [0.55, 3.36, 0.12], [0.88, 3.4, -0.3]]; for (const [y, z, a] of bl) { add(B(3.7, 0.36, 0.07), 0x30363e, 0, y, z, a); for (const s of [-1, 1]) add(B(0.95, 0.36, 0.07), 0x30363e, s * 2.27, y, z + 0.17, a, -s * 0.36, 0); }
  add(B(3.7, 0.07, 0.1), 0xf0b21d, 0, 1.06, 3.46); for (const s of [-1, 1]) add(B(0.95, 0.07, 0.1), 0xf0b21d, s * 2.27, 1.06, 3.63, 0, -s * 0.36, 0);
  const bm = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.38, metalness: 0.1 }); bm.onBeforeCompile = (sh) => { sh.fragmentShader = sh.fragmentShader.replace("#include <emissivemap_fragment>", "#include <emissivemap_fragment>\n totalEmissiveRadiance += vColor.rgb * (0.16 + 0.12 * clamp(vNormal.y, 0.0, 1.0));"); };
  const body = new THREE.Mesh(merge(L), bm); body.castShadow = true; g.add(body);
  // freza z gumijasto zaveso
  const T = [], ta = (geo, c, x, y, z, rx, ry, rz) => T.push(placed(geo, c, x, y, z, rx, ry, rz)); ta(B(4.9, 0.44, 0.62), 0x3a424c, 0, 0.44, -3.42); ta(B(4.9, 0.08, 0.7), 0xf0b21d, 0, 0.69, -3.42); ta(Cy(0.2, 4.7, 10), 0x8d96a0, 0, 0.26, -3.5, 0, 0, Math.PI / 2); ta(B(5.4, 0.05, 0.95), 0x16181c, 0, 0.17, -4.12, -0.13); for (const s of [-1, 1]) { ta(B(0.28, 0.4, 0.8), 0x3a424c, s * 2.55, 0.36, -3.5); ta(B(0.09, 0.09, 0.05), 0xff2a1a, s * 2.3, 0.62, -3.75); }
  const till = new THREE.Mesh(merge(T), body.material); till.castShadow = true; g.add(till);
  // steklo
  const q = (pts) => { const o = new THREE.BufferGeometry(); o.setAttribute("position", new THREE.BufferAttribute(new Float32Array([0, 1, 2, 0, 2, 3].flatMap((i) => pts[i])), 3)); o.computeVertexNormals(); return o; }, G = [q([[-1.08, 1.64, 2.13], [1.08, 1.64, 2.13], [1.06, 2.82, 1.56], [-1.06, 2.82, 1.56]])];
  for (const s of [-1, 1]) G.push(q([[s * 1.16, 1.66, 2.05], [s * 1.16, 1.66, -0.2], [s * 1.13, 2.82, -0.2], [s * 1.13, 2.82, 1.5]]));
  const gm = new THREE.MeshStandardMaterial({ color: 0x1b2c3a, roughness: 0.08, metalness: 0.5, transparent: true, opacity: 0.5, side: THREE.DoubleSide }); for (const o of G) g.add(new THREE.Mesh(o, gm));
  // luči
  const lm = new THREE.MeshBasicMaterial({ color: new THREE.Color(1.7, 1.6, 1.4) }), lamps = []; for (let i = 0; i < 6; i++) lamps.push([-0.95 + i * 0.38, 3.12, 1.42]); lamps.push([-0.85, 1.42, 2.32], [0.85, 1.42, 2.32]);
  const Lg = lamps.map(([x, y, z]) => placed(B(0.24, 0.15, 0.08), 0xffffff, x, y, z)); for (const s of [-1, 1]) Lg.push(placed(B(0.24, 0.15, 0.08), 0xffffff, s * 0.85, 3.12, -0.3)); g.add(new THREE.Mesh(merge(Lg), lm)); { const bar = new THREE.Mesh(merge([placed(B(2.3, 0.06, 0.06), DK, 0, 3.04, 1.36), placed(B(2.0, 0.06, 0.06), DK, 0, 3.04, -0.26)]), body.material); g.add(bar); }
  const halo = []; for (const [x, y, z, s, c] of [[-0.55, 3.12, 1.5, 0.9, 0xfff0d0], [0.55, 3.12, 1.5, 0.9, 0xfff0d0], [-0.7, 3.3, 0.3, 1.2, 0xff9a1f]]) { const h = new THREE.Sprite(new THREE.SpriteMaterial({ map: dot, color: c, transparent: true, opacity: 0.3, depthWrite: false, blending: THREE.AdditiveBlending })); h.position.set(x, y, z); h.scale.setScalar(s); g.add(h); halo.push(h); }
  const bea = new THREE.Mesh(Cy(0.1, 0.2, 10), new THREE.MeshBasicMaterial({ color: new THREE.Color(3, 1.3, 0.1) })); bea.position.set(-0.7, 3.12, 0.3); g.add(bea);
  // rebra na gosenicah tečejo z vožnjo
  const N = 34, cl = new THREE.InstancedMesh(B(1.38, 0.06, 0.07), new THREE.MeshStandardMaterial({ color: 0xb4bcc4, roughness: 0.4, metalness: 0.5 }), N * 2); cl.frustumCulled = false; g.add(cl);
  const per = 4 * TL + TAU * TR, put = (i, s, x) => {
    let y, z, a; s = ((s % per) + per) % per;
    if (s < 2 * TL) { z = TL - s; y = -TR; a = 0; } else if (s < 2 * TL + Math.PI * TR) { const f = (s - 2 * TL) / TR; z = -TL - Math.sin(f) * TR; y = -Math.cos(f) * TR; a = f; } else if (s < 4 * TL + Math.PI * TR) { z = -TL + (s - 2 * TL - Math.PI * TR); y = TR; a = 0; } else { const f = (s - 4 * TL - Math.PI * TR) / TR; z = TL + Math.sin(f) * TR; y = Math.cos(f) * TR; a = f; }
    _m4.compose(_v1.set(x, TY + y * 1.05, z), _q.setFromEuler(_e.set(a, 0, 0)), _v2.set(1, 1, 1)); cl.setMatrixAt(i, _m4);
  };
  const roll3 = new THREE.Mesh((() => { const s = new THREE.SphereGeometry(1, 26, 14), p = s.attributes.position; for (let i = 0; i < p.count; i++) { const k = 1 + 0.1 * vnoise(p.getX(i) * 6, p.getY(i) * 3 + p.getZ(i) * 3); p.setXYZ(i, Math.sign(p.getX(i)) * Math.pow(Math.abs(p.getX(i)), 0.55), p.getY(i) * k, p.getZ(i) * k); } s.computeVertexNormals(); return s; })(), new THREE.MeshStandardMaterial({ color: 0xe6edf6, roughness: 0.95 })); roll3.visible = false; g.add(roll3);
  return { roll3, g, till, halo, bea, gm, roll(l, r) { for (let i = 0; i < N; i++) { const o = (i / N) * per; put(i, o + l, 1.42); put(N + i, o + r, -1.42); } cl.instanceMatrix.needsUpdate = true; } };
}

const SkiCat = {
  /** Koliko odsekov ima proga in kateri so danes še neurejeni */
  catPlan(id) {
    const p = this._runRec(id); if (!p || p.plan || p.length < 110) return null;
    const S = this.sim.state, a = 24, L = p.length - 52, n = Math.max(1, Math.round(L / CAT.sec)); if (!S.cat || S.cat.day !== S.day) S.cat = { day: S.day, s: {}, n: (S.cat && S.cat.n) || 0, m2: (S.cat && S.cat.m2) || 0 };
    const m = S.cat.s[id] || 0, G = this.sim.gunsOf(id), pv = (i) => G.reduce((s, g) => s + (g.a >= a + (L * i) / n && g.a < a + (L * (i + 1)) / n ? g.v : 0), 0); let next = -1, bv = -1;
    for (let i = 0; i < n; i++) { const v = pv(i); if (v > 15 ? v > bv : !(m & (1 << i)) && bv < 0) { next = i; bv = v > 15 ? v : 0; } }      // najprej odsek z največ kupi
    return { p, pv, n, next, left: [...Array(n).keys()].filter((i) => !(m & (1 << i))).length, a0: (i) => a + (L * i) / n, a1: (i) => a + (L * (i + 1)) / n };
  },

  startCat(id) {
    const P = this.catPlan(id); if (!P) return { ok: false, reason: "missing" };
    this.noPark = true; const r = this.start(id); this.noPark = false; if (!r.ok) return r; this._sarEnd();
    const w = this.world; this.state = "cat"; this.coach = null; this._coachShow(); this._hud.title.classList.remove("on"); this._tt = 0;
    this.skier.root.visible = false; this.seat.visible = false; this.blob.visible = false; this.air.mesh.visible = false; this.rush.group.visible = false;
    w.catNight = true; this.sim.catBusy = id; this._catCrowd = w.skierCrowd && w.skierCrowd.mesh; for (const g of w.groomers) g.group.visible = false; if (this._catCrowd) this._catCrowd.visible = false;
    this.catM = buildSnowcat(w.tex.dot); this.catM.g.traverse((o) => { if (o.isMesh && !o.isInstancedMesh && o.geometry.attributes.color && o.material.isMeshStandardMaterial) { w.tagGeo(o.geometry); o.material = w.mats.machine; } }); this.root.add(this.catM.g);
    this._hud.hud.classList.add("cat"); const el = document.getElementById("catHud"); el.classList.add("on"); this._catEl = { el, pct: el.querySelector("b"), bar: el.querySelector("u"), sub: el.querySelector("small"), cv: document.getElementById("catMap"), back: document.getElementById("catBack") };
    this._catEl.back.textContent = ct("away"); this._catEl.back.onclick = () => { this._catPlace(); };
    this._catSection(P.next < 0 ? 0 : P.next); return { ok: true };
  },

  _catSection(i) {
    const P = this.catPlan(this.piste.id), p = P.p, w = this.world, a0 = P.a0(i), a1 = P.a1(i), W = Math.min(p.width, CAT.maxW), nu = Math.ceil((a1 - a0) / 1.5), nv = Math.ceil(W / 0.75);
    if (this.cat && this.cat.mask) this.cat.mask.dispose(); if (this.cat) this.root.remove(this.cat.poles);
    const C = (this.cat = { p, i, n: P.n, a0, a1, W, nu, nv, grid: new Uint8Array(nu * nv), tot: 0, got: 0, area: 0, v: 0, yv: 0, t: 0, go: 1.4, l: 0, r: 0, rev: false, paid: !P.left || (P.next < 0), said: 0, res: null, dirty: true });
    // mreža snega na odseku: kupi iz topov, ki jih deska res premika
    p.field = null; C.load = 0; if (p.mounds && p.mounds.some((m) => m.a > a0 - 8 && m.a < a1 + 8)) {
      const F = { a0: a0 - 14, a1: a1 + 14, W: W + 14, c: 1 }; F.nu = Math.ceil(F.a1 - F.a0); F.nv = Math.ceil(F.W); F.h = new Float32Array(F.nu * F.nv);
      for (let u = 0; u < F.nu; u++) for (let v = 0; v < F.nv; v++) for (const m of p.mounds) { const d = ((m.a - F.a0 - u - 0.5) ** 2 + (m.o + F.W / 2 - v - 0.5) ** 2) / (m.r * m.r); if (d < 1) F.h[u * F.nv + v] += m.h * (1 - d) ** 2; }
      C.F = p.field = F; C.V0 = this._pileLeft();
    }
    let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9; const pts = [], M = Math.ceil((a1 - a0) / 4);
    for (let k = 0; k <= M; k++) { const q = this._pointAt(lerp(a0, a1, k / M)); pts.push(q); x0 = Math.min(x0, q.x); x1 = Math.max(x1, q.x); z0 = Math.min(z0, q.z); z1 = Math.max(z1, q.z); }
    C.mask = new CatMask(w.renderer, (x0 + x1) / 2, (z0 + z1) / 2, Math.max(x1 - x0, z1 - z0) + W + 14);
    const side = (q, s) => [q.x + q.nx * s, q.z + q.nz * s]; for (let k = 0; k < M; k++) C.mask.quad(side(pts[k], -W / 2 - 0.5), side(pts[k], W / 2 + 0.5), side(pts[k + 1], -W / 2 - 0.5), side(pts[k + 1], W / 2 + 0.5), 1);
    C.mask.flush(); this.patch.uCatT.value = C.mask.rt.texture; this.patch.uCatO.value.set(C.mask.cx, C.mask.cz, 1 / C.mask.L, 1);
    for (let u = 0; u < nu; u++) { const q = this._pointAt(a0 + (u + 0.5) * ((a1 - a0) / nu)); for (let v = 0; v < nv; v++) { const o = ((v + 0.5) / nv - 0.5) * W, x = q.x + q.nx * o, z = q.z + q.nz * o; if (this._nearbyObstacles(x, z).some((b) => Math.hypot(b.x - x, b.z - z) < b.r + 2.4)) C.grid[u * nv + v] = 2; else C.tot++; } }
    // koli z odsevniki na robovih odseka
    const G = []; for (const [a, col] of [[a0, 0xff5a1f], [(a0 + a1) / 2, 0xffc52e], [a1, 0xff5a1f]]) { const q = this._pointAt(a); for (const s of [-1, 1]) { const [x, z] = side(q, s * (W / 2 + 1)), y = this.gy(x, z); G.push(placed(new THREE.CylinderGeometry(0.05, 0.05, 2.6, 6), col, x, y + 1.3, z), placed(new THREE.BoxGeometry(0.16, 0.34, 0.16), 0xffffff, x, y + 2.3, z)); } }
    C.poles = new THREE.Mesh(merge(G), new THREE.MeshBasicMaterial({ vertexColors: true })); this.root.add(C.poles);
    this._catPlace(); this.input.used = {};
    this._banner(`${p.data.name} · ${ct("job", { a: i + 1, b: P.n })}`, ct(C.V0 ? "pushH" : matchMedia("(pointer: coarse)").matches ? "hint" : "hintK"), "", 5.5); this._catHud(true);
  },

  /** Postavi ratrak na spodnji levi rob odseka, obrnjen navkreber; če je del že urejen, na prvo vrzel */
  _catPlace() {
    const C = this.cat, half = Math.min(C.W / 2 - CAT.w / 2, 40); let o = -half, best = -1;
    for (let k = 0; k <= 8; k++) { const e = -half + (2 * half * k) / 8, v = clamp(Math.round((e / C.W + 0.5) * C.nv), 0, C.nv - 1); let f = 0; for (let u = 0; u < C.nu; u++) for (let d = -2; d <= 2; d++) if (C.grid[u * C.nv + clamp(v + d, 0, C.nv - 1)] === 0) f++; if (f > best + 8) { best = f; o = e; } }
    const q = this._pointAt(Math.min(C.a1 + 5, C.p.length - 6)); this.pos.set(q.x + q.nx * o, 0, q.z + q.nz * o); this.yaw = Math.atan2(-q.tx, -q.tz); C.v = C.yv = 0; C.rev = false; C.go = C.t ? 0.5 : 1.4; C.prev = null; C.py = null; C.cam = null; this.vel.set(0, 0, 0);
    this.patch.update(this.pos.x, this.pos.z, 0, 0, true); this.forest.update(this.pos.x, this.pos.z); C.far = 0;
  },

  /** Višina kupa tik pred desko (žarometi se zatemnijo, da sneg ne zažari) */
  pileAhead(hx, hz) { let m = 0; for (const f of [5, 8, 11]) { const q = this.surface.query(this.pos.x + hx * f, this.pos.z + hz * f, {}); if (q && q.p === this.cat.p) m = Math.max(m, this.surface.pile(q) * (1 - (f - 5) / 12)); } return m; },
  _pileLeft() { const F = this.cat.F; let s = 0; if (F) for (const h of F.h) if (h > 0.22) s += h - 0.22; return s; },

  /** Deska: reže kup, nosi sneg in ga za sabo polaga v tanki plasti */
  _catBlade(hx, hz, rx, rz, st) {
    const C = this.cat, F = C.F, T = this._cT, MAX = 30, px = this.pos.x, pz = this.pos.z; if (!F) return; let ch = false;
    const cell = (x, z) => { const q = this._catProj(x, z, T), u = Math.floor(q.a - F.a0), v = Math.floor(q.o + F.W / 2); return u < 0 || v < 0 || u >= F.nu || v >= F.nv || q.d > F.W ? -1 : u * F.nv + v; };
    if (C.v > 0.25 && !C.rev) {
      for (const f of [3.3, 3.9, 4.4]) for (let j = -6; j <= 6; j++) { const i = cell(px + hx * f + rx * j * 0.45, pz + hz * f + rz * j * 0.45); if (i < 0) continue; const h = F.h[i]; if (h > 0.12 && C.load < MAX) { const t = Math.min(h - 0.1, MAX - C.load, 1.3); F.h[i] -= t; C.load += t; ch = true; } }
      if (C.load > 0) for (let j = -5; j <= 5; j++) { const i = cell(px + hx * 1.6 + rx * j * 0.5, pz + hz * 1.6 + rz * j * 0.5); if (i < 0 || C.load <= 0) continue; const h = F.h[i]; if (h < 0.13) { const t = Math.min(0.13 - h, C.load); F.h[i] += t; C.load -= t; ch = true; } }
    } else if (C.rev && C.load > 0.5) { const L = []; for (const f of [3.6, 4.6, 5.6]) for (let j = -2; j <= 2; j++) { const i = cell(px + hx * f + rx * j, pz + hz * f + rz * j); if (i >= 0) L.push(i); } for (const i of L) F.h[i] += C.load / L.length; C.load = 0; ch = true; }
    if (ch) C.poke = C.dirty = true; C.pn = (C.pn || 0) + 1; if (C.poke && C.pn % 3 === 0) { this.patch.poke(px + hx * 2.4, pz + hz * 2.4, 8); C.poke = false; }
    C.lt = (C.lt || 0) + 1; if (C.lt % 12 === 0) C.left = C.V0 ? clamp(this._pileLeft() / C.V0, 0, 1) : 0;
    const k = Math.sqrt(C.load / MAX), R = this.catM.roll3; R.visible = k > 0.08; if (R.visible) { R.scale.set(2.5, 0.16 + 0.85 * k, 0.3 + 0.95 * k); R.position.set(0, 0.1 + 0.42 * k, 3.75 + 0.55 * k); }
  },

  /** Točka → (razdalja vzdolž, odmik) na progi odseka */
  _catProj(x, z, out) {
    const p = this.cat.p, P = p.points, c = p.cum; let b = 1e12;
    for (let s = 0; s < P.length - 1; s++) { if (c[s + 1] < this.cat.a0 - 60 || c[s] > this.cat.a1 + 60) continue; const A = P[s], B = P[s + 1], dx = B.x - A.x, dz = B.z - A.z, l2 = dx * dx + dz * dz || 1, k = clamp(((x - A.x) * dx + (z - A.z) * dz) / l2, 0, 1), ex = x - A.x - dx * k, ez = z - A.z - dz * k, d = ex * ex + ez * ez; if (d < b) { b = d; out.a = c[s] + (c[s + 1] - c[s]) * k; out.o = (ex * -dz + ez * dx) / Math.sqrt(l2); } }
    out.d = Math.sqrt(b); return out;
  },

  _catUpdate(dt) {
    const I = this.input, inp = I.read(), C = this.cat, w = this.world, M = this.catM, T = this._cT || (this._cT = {});
    if (I.exitPressed) { I.exitPressed = false; this.stop(); return; }
    I.mapPressed = I.rewindPressed = I.liftPressed = I.snackPressed = I.tuckUp = false;
    if (I.backPressed) { I.backPressed = false; if (!C.res) this._catPlace(); }
    if (I.camPressed) { I.camPressed = false; this.camMode = (this.camMode + 1) % 3; C.cam = null; }
    if (I.tuckPressed) { I.tuckPressed = false; if (!C.res) { C.rev = !C.rev; if (this.opts.onCue) this.opts.onCue("tap"); } }
    C.go -= dt; const steer = C.res ? 0 : inp.steer, sx = Math.sin(this.yaw), sz = Math.cos(this.yaw), G = this.gy;
    const grade = (G(this.pos.x + sx * 3, this.pos.z + sz * 3) - G(this.pos.x - sx * 3, this.pos.z - sz * 3)) / 6;
    const top = C.rev ? -3.6 : clamp(7.6 - grade * 6, 4.6, 8.4), want = C.res || C.go > 0 || inp.brake ? 0 : top * (1 - 0.36 * ((C.load || 0) / 30)) * (1 - 0.66 * Math.pow(Math.abs(steer), 0.8));
    C.v += clamp(want - C.v, -5.5 * dt, 3 * dt); C.yv += (steer * 0.98 * clamp(Math.abs(C.v) / 1.2, 0.15, 1) - C.yv) * (1 - Math.exp(-dt * 6)); this.yaw += C.yv * dt;
    const st = C.v * dt, hx = Math.sin(this.yaw), hz = Math.cos(this.yaw); this.pos.x += hx * st; this.pos.z += hz * st; if (!C.res && C.go <= 0) C.t += dt;
    // trk: ustavi se ob stebru ali drevesu
    C.bump = Math.max(0, (C.bump || 0) - dt);
    for (const f of [2.7, 0, -2.6]) { const X = this.pos.x + hx * f, Z = this.pos.z + hz * f; for (const o of this._nearbyObstacles(X, Z)) { const dx = X - o.x, dz = Z - o.z, r = o.r + 1.75, d = Math.hypot(dx, dz); if (d < r && d > 0.01) { this.pos.x += (dx / d) * (r - d); this.pos.z += (dz / d) * (r - d); if (Math.abs(C.v) > 1.5 && !C.bump) { this._float(ct("obst"), "bad"); if (this.opts.onCue) this.opts.onCue("miss"); } C.bump = 1.5; C.v *= 0.9; } } }
    C.stuck = C.bump > 1.2 ? (C.stuck || 0) + dt : Math.max(0, (C.stuck || 0) - dt * 2);
    // lega na snegu iz štirih točk gosenic
    const px = this.pos.x, pz = this.pos.z, rx = -hz, rz = hx, h = (a, b) => G(px + hx * a + rx * b, pz + hz * a + rz * b), fl = h(2, -1.4), fr = h(2, 1.4), bl = h(-2, -1.4), br = h(-2, 1.4), y = (fl + fr + bl + br) / 4, e = 1 - Math.exp(-dt * 9), pit = Math.atan2(fl + fr - bl - br, 8), rol = Math.atan2(fr + br - fl - bl, 5.6);
    if (C.py === null) { C.py = y; C.pit = pit; C.rol = rol; } C.py = Math.max(y - 0.12, lerp(C.py, y, 1 - Math.exp(-dt * 14))); C.pit = lerp(C.pit, pit, e); C.rol = lerp(C.rol, rol, e); this.pos.y = C.py;
    const run = clamp(Math.abs(C.v) / 5, 0, 1), sh = Math.sin(C.t * 41) * 0.006 * (0.4 + run); M.g.position.set(px, C.py + sh, pz); M.g.rotation.set(-C.pit, this.yaw, -C.rol, "YXZ"); M.g.rotation.x -= (want - C.v) * 0.006;
    C.l += (C.v - C.yv * 1.42) * dt; C.r += (C.v + C.yv * 1.42) * dt; M.roll(C.l, C.r);
    const down = !C.res && C.v > 0.35 && !C.rev; C.lift = lerp(C.lift === undefined ? 1 : C.lift, down ? 0 : 1, 1 - Math.exp(-dt * 7)); M.till.position.y = C.lift * 0.42; M.till.rotation.x = C.lift * 0.05;
    M.gm.opacity = this.camMode === 1 ? 0.06 : 0.5;
    { const on = (this._bz = (this._bz || 0) + dt) % 1 < 0.5; M.bea.material.color.setRGB(on ? 3 : 0.5, on ? 1.3 : 0.2, 0.05); M.halo[2].material.opacity = on ? 0.45 : 0; }
    // freza: maska za sliko, mreža za napredek
    const bx = px + hx * CAT.back, bz = pz + hz * CAT.back, hw = CAT.w / 2;
    if (down) {
      const cl = [bx - rx * hw, bz - rz * hw], cr = [bx + rx * hw, bz + rz * hw], pv = C.prev;
      if (pv && Math.hypot(bx - pv.x, bz - pv.z) > 0.12) {
        C.mask.quad(pv.l, pv.r, cl, cr, 0); const D = Math.hypot(bx - pv.x, bz - pv.z), ns = Math.ceil(D / 0.7); let ins = 0;
        for (let k = 1; k <= ns; k++) for (let j = 0; j <= 9; j++) { const f = k / ns, s = (j / 9 - 0.5) * (CAT.w - 0.1), q = this._catProj(lerp(pv.x, bx, f) + rx * s, lerp(pv.z, bz, f) + rz * s, T), u = Math.floor(((q.a - C.a0) / (C.a1 - C.a0)) * C.nu), v = Math.floor((q.o / C.W + 0.5) * C.nv); if (u < 0 || v < 0 || u >= C.nu || v >= C.nv || q.a <= C.a0 || q.a >= C.a1) continue; ins++; const c = u * C.nv + v; if (C.grid[c] === 0) { C.grid[c] = 1; C.got++; C.dirty = true; } }
        C.area += (ins / (ns * 10)) * D * CAT.w; C.prev = { x: bx, z: bz, l: cl, r: cr };
      } else if (!pv) C.prev = { x: bx, z: bz, l: cl, r: cr };
      if (Math.random() < dt * 130) { const s = (Math.random() - 0.5) * 5; this.snowFx.emit(bx + rx * s, C.py + 0.35, bz + rz * s, -hx * 1.4 + (Math.random() - 0.5), 0.7 + Math.random() * 0.6, -hz * 1.4 + (Math.random() - 0.5), 0.7, 0.07, 0.42, 0.2, 1.6); }
    } else { C.prev = null; if (this.tracks && Math.abs(C.v) > 0.3) { C.sm = (C.sm || 0) + Math.abs(st); if (C.sm > 0.55) { C.sm = 0; for (const s of [-1.42, 1.42]) this.tracks.stamp(px + rx * s - hx * 2, pz + rz * s - hz * 2, hx, hz, 0.16, 0.7, 0.24); } } }
    this._catBlade(hx, hz, rx, rz, st);
    // valj snega pred desko
    if (C.v > 1 && Math.random() < dt * 70) { const s = (Math.random() - 0.5) * 4.6; this.snowFx.emit(px + hx * 3.7 + rx * s, C.py + 0.3, pz + hz * 3.7 + rz * s, hx * C.v * 0.9, 0.5 + Math.random() * 0.5, hz * C.v * 0.9, 0.5, 0.08, 0.35, 0.34, 3); }
    C.mask.flush(); this.vel.set(hx * C.v, 0, hz * C.v);
    this.patch.update(px, pz, this.vel.x, this.vel.z); this.patch._fineMove(px, pz, -hx, -hz); this.forest.update(px, pz); if (this.tracks) this.tracks.flush(px, pz); this.snowFx.update(dt, 0.3, 0.1);
    this._catCam(dt, hx, hz); this._catLights(hx, hz);
    const pr = this._catProj(px, pz, T); C.far = Math.abs(pr.o) > C.W / 2 + 13 || pr.a < C.a0 - 24 || pr.a > C.a1 + 24 || pr.d > C.W / 2 + 24 ? C.far + dt : 0; C.here = [pr.a, pr.o];
    const k = C.V0 ? Math.min(C.got / C.tot, 0.5 * (C.got / C.tot) + 0.5 * (1 - Math.max(0, (C.left === undefined ? 1 : C.left) - 0.1) / 0.9)) : C.got / C.tot; C.k = k; if (k > 0.5 && C.said < 1) { C.said = 1; this._banner(ct("half"), `${Math.round(k * 100)} %`, "", 2.4); } if (k > 0.86 && C.said < 2) { C.said = 2; this._banner(`${Math.round(k * 100)} %`, ct("last"), "", 4); }
    if (k >= CAT.need && !C.res) this._catDone(); if (!this.active) return;
    this._catHud(false, dt); for (const [q, el] of [["_bt", this._hud.banner], ["_ft", this._hud.float]]) if (this[q] > 0 && (this[q] -= dt) <= 0) el.classList.remove("on");
    this._text(this._hud.speed, String(Math.round(Math.abs(C.v) * 3.6)));
  },

  _catCam(dt, hx, hz) {
    const C = this.cat, cam = this.world.camera, m = this.camMode, port = 1 - clamp((cam.aspect - 0.45) / 0.65, 0, 1), P = this.pos, G = (x, z) => this.surface.smooth(x, z), fov = m === 1 ? 68 + port * 14 : 52 + port * 12;
    if (Math.abs(cam.fov - fov) > 0.05) { cam.fov = fov; cam.updateProjectionMatrix(); }
    if (m === 1) { _v1.set(0.1, 2.66, 1.05).applyQuaternion(this.catM.g.quaternion).add(P); cam.position.copy(_v1); _v2.set(0, port ? -1.6 : -0.9, 13).applyQuaternion(this.catM.g.quaternion).add(P); cam.lookAt(_v2); }
    else {
      let a = C.cam ? C.cam.a : this.yaw; a += Math.atan2(Math.sin(this.yaw - a), Math.cos(this.yaw - a)) * (1 - Math.exp(-dt * 1.9));
      const D = m === 2 ? 26 : 14.5 + port * 2.5, H = m === 2 ? 21 : 6.6 + port * 1.8, x = P.x - Math.sin(a) * D, z = P.z - Math.cos(a) * D, y = Math.max(P.y + H, G(x, z) + H * 0.62), e = C.cam ? 1 - Math.exp(-dt * 5) : 1; C.cam = C.cam || { y }; C.cam.a = a; C.cam.y = lerp(C.cam.y, y, e);
      cam.position.set(x, C.cam.y, z); const f = m === 2 ? 5 : 7.5; cam.lookAt(P.x + Math.sin(a) * f, lerp(P.y + 1.2, G(P.x + Math.sin(a) * f, P.z + Math.cos(a) * f), 0.6), P.z + Math.cos(a) * f);
    }
    if (this.world.controls && this.world.controls.target) this.world.controls.target.copy(P); SKI_FX.on.value = 1; SKI_FX.cam.value.copy(cam.position); SKI_FX.ski.value.set(P.x, P.y + 1, P.z);
  },

  /** Trije žarometi: dolg snop, širok snop in delovna luč nad frezo */
  _catLights(hx, hz) {
    const S = this.world.groomerSpots, C = this.cat, ah = C.F ? this.pileAhead(hx, hz) : 0; C.dim = lerp(C.dim === undefined ? 1 : C.dim, 1 - 0.78 * clamp(Math.max(ah / 1.4, (C.load || 0) / 24), 0, 1), 0.12); const n = Math.max(0.25, this.world.night), q = this.catM.g.quaternion, P = this.pos;
    for (const [i, a, b, I, ang, pen] of [[0, [0, 3.2, 1.6], [0, -2.5, 34], 210, 0.4, 0.9], [1, [0, 3.1, 1.6], [0, -1, 14], 26, 0.9, 1], [2, [0, 3.4, -1.2], [0, -0.6, -10], 11, 0.85, 1]]) { const l = S[i]; if (!l) continue; l.intensity = I * n * (i < 2 ? C.dim : 1); l.angle = ang; l.penumbra = pen; l.position.set(...a).applyQuaternion(q).add(P); l.target.position.set(...b).applyQuaternion(q).add(P); l.target.updateMatrixWorld(); }
  },

  _catHud(force, dt = 0) {
    const C = this.cat, E = this._catEl; C.ht = (C.ht || 0) + dt; if (!force && C.ht < 0.11) return; C.ht = 0;
    const k = clamp((C.k || 0) / CAT.need, 0, 1); this._text(E.pct, `${Math.floor(k * 100)} %`); E.bar.style.transform = `scaleX(${k})`; this._text(E.sub, C.rev ? ct("up") : C.V0 && C.left > 0.12 ? `${ct("pile")}: ${Math.round(C.left * 100)} %` : `${ct("job", { a: C.i + 1, b: C.n })} · ${Math.floor(C.t / 60)}:${String(Math.floor(C.t % 60)).padStart(2, "0")}`);
    E.back.classList.toggle("on", (C.far > 1.2 || C.stuck > 3) && !C.res); const sp = this._hud.tuck.querySelector("span"); this._text(sp, ct(C.rev ? "fwd" : "rev")); this._hud.tuck.classList.toggle("on", C.rev); this._hud.tuck.classList.remove("off");
    // načrt odseka: vrh je zgoraj
    const cv = E.cv, d = Math.min(2, window.devicePixelRatio || 1), W = cv.clientWidth, H = cv.clientHeight; if (!W) return; if (cv.width !== Math.round(W * d)) { cv.width = Math.round(W * d); cv.height = Math.round(H * d); C.dirty = true; }
    const c = cv.getContext("2d"), im = C.img || (C.img = (() => { const o = document.createElement("canvas"); o.width = C.nv; o.height = C.nu; return o; })()), ic = im.getContext("2d");
    if (C.dirty) { C.dirty = false; const I = ic.createImageData(C.nv, C.nu), D = I.data; for (let u = 0; u < C.nu; u++) for (let v = 0; v < C.nv; v++) { const g = C.grid[u * C.nv + v], o = (u * C.nv + v) * 4, fh = C.F ? C.F.h[clamp(Math.floor(C.a0 + (u + 0.5) * (C.a1 - C.a0) / C.nu - C.F.a0), 0, C.F.nu - 1) * C.F.nv + clamp(Math.floor(((v + 0.5) / C.nv - 0.5) * C.W + C.F.W / 2), 0, C.F.nv - 1)] : 0, q = fh > 0.3 ? [242 - Math.min(1, fh / 2) * 60, 158 - Math.min(1, fh / 2) * 70, 31] : g === 1 ? (v % 2 ? [31, 98, 224] : [58, 122, 240]) : g === 2 ? [20, 40, 63] : [240, 246, 252]; D[o] = q[0]; D[o + 1] = q[1]; D[o + 2] = q[2]; D[o + 3] = 255; } ic.putImageData(I, 0, 0); }
    const mz = 13, mx = 9, X = (o) => mx + (o / C.W + 0.5) * (W - mx * 2), Y = (a) => mz + ((a - C.a0) / (C.a1 - C.a0)) * (H - mz * 2); c.setTransform(d, 0, 0, d, 0, 0); c.clearRect(0, 0, W, H); c.imageSmoothingEnabled = false; c.drawImage(im, X(-C.W / 2), mz, W - mx * 2, H - mz * 2);
    if (C.here) { const q = this._pointAt(clamp(C.here[0], 1, C.p.length - 1)), sx = Math.sin(this.yaw), sz = Math.cos(this.yaw), a = Math.atan2(sx * q.nx + sz * q.nz, -(sx * q.tx + sz * q.tz)); c.save(); c.translate(clamp(X(C.here[1]), 7, W - 7), clamp(Y(C.here[0]), 8, H - 8)); c.rotate(a); c.fillStyle = "#ffc52e"; c.strokeStyle = "#14283f"; c.lineWidth = 2; c.beginPath(); c.moveTo(0, -9); c.lineTo(6.5, 7); c.lineTo(0, 3.8); c.lineTo(-6.5, 7); c.closePath(); c.fill(); c.stroke(); c.restore(); }
  },

  _catDone() {
    const C = this.cat, eff = clamp((C.got / C.tot) * (C.a1 - C.a0) * C.W / Math.max(1, C.area), 0, 1), stars = eff > 0.72 ? 3 : eff > 0.55 ? 2 : 1, area = C.tot * ((C.a1 - C.a0) / C.nu) * (C.W / C.nv), R = this.sim.groomSection(C.p.id, C.i, C.n, area, stars, C.i ? C.a0 : -1, C.i === C.n - 1 ? 1e9 : C.a1);
    C.res = { stars, eff, ...R, p: C.p }; this.world.setPisteCondition(C.p.id, C.p.quality = R.quality); if (this.opts.onGroom) R.mrx = this.opts.onGroom(C.res);
    const el = this._hud.menu, nx = this.catPlan(C.p.id), S = (k, v) => `<div><small>${k}</small><b>${v}</b></div>`; this._hud.banner.classList.remove("on"); this._bt = 0;
    el.innerHTML = `<h3>${ct(nx.left ? "done" : "allDone")}</h3><div class="cat-stars" role="img" aria-label="${stars}/3">${[1, 2, 3].map((i) => `<svg viewBox="0 0 24 24" class="${i <= stars ? "on" : ""}"><path d="M12 2.500l2.900 6.200 6.800.8-5 4.600 1.300 6.700-6-3.300-6 3.300 1.300-6.700-5-4.600 6.800-.8z"/></svg>`).join("")}<span>${ct("s" + stars)}</span></div>
      <div class="cat-res">${S(ct("pay"), R.pay ? `+${fmtMoney(R.pay)}${R.mrx ? ` · ${R.mrx} mRX` : ""}` : ct("old"))}${S(ct("snow"), R.pushed > 15 ? `+${R.cm.toFixed(1).replace(".", ",")} cm` : `${Math.round(R.q0 * 100)} → ${Math.round(R.quality * 100)} %`)}${R.pushed > 15 ? S(ct("spread"), `${Math.round(R.pushed)} m³`) : S(ct("over"), `${Math.round((1 - eff) * 100)} %`)}</div>
      <div class="cl-act">${nx.left ? `<button type="button" class="sn-go" data-cat="next">${ct("next")}</button><button type="button" data-cat="ski">${ct("ski")}</button>` : `<button type="button" class="sn-go" data-cat="ski">${ct("ski")}</button>`}<button type="button" data-cat="end">${ct("end")}</button></div>`;
    el.classList.add("on", "catm"); el.onclick = (e) => { const b = e.target.closest("[data-cat]"); if (!b) return; el.classList.remove("on", "catm"); if (b.dataset.cat === "next") this._catSection(this.catPlan(C.p.id).next); else if (b.dataset.cat === "end") this.stop(); else if (this.opts.onCatSki) this.opts.onCatSki(C.p.id); };
  },

  _catEnd() {
    const C = this.cat; if (!C && !this.catM) return; if (C) C.p.field = null; const w = this.world; w.catNight = false; this.sim.catBusy = null; for (const g of w.groomers) g.group.visible = true; if (this._catCrowd) this._catCrowd.visible = true; this._catCrowd = null;
    for (const s of w.groomerSpots) { s.intensity = 0; s.angle = 0.6; s.penumbra = 0.55; }
    if (C && C.mask) C.mask.dispose(); if (this.patch) { this.patch.uCatO.value.w = 0; this.patch.uCatT.value = null; }
    for (const h of this.catM.halo) h.material.map = null; this.cat = this.catM = null;
    this._hud.hud.classList.remove("cat"); this._catEl.el.classList.remove("on"); this._catEl.back.classList.remove("on"); this._hud.menu.classList.remove("on", "catm"); const sp = this._hud.tuck.querySelector("span"); sp._v = null; sp.textContent = t("ski.smuk"); this._hud.tuck.classList.remove("on");
  }
};
Object.defineProperties(SkiMode.prototype, Object.getOwnPropertyDescriptors(SkiCat));
