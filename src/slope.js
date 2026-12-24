/* =====================================================================
   OPREMA PROG: table s številko, zaščitne mreže; nad pobočjem jadralni padalci
   ===================================================================== */
const SIGN_COL = { green: "#1f9d55", blue: "#1f5fc4", red: "#d3222e", black: "#15171b" };
const SIGN_TX = { sl: { green: "Zelo lahka proga", blue: "Lahka proga", red: "Srednje težka proga", black: "Težka proga" }, en: { green: "Beginner run", blue: "Easy run", red: "Intermediate run", black: "Expert run" }, de: { green: "Übungspiste", blue: "Leichte Piste", red: "Mittelschwere Piste", black: "Schwere Piste" } };

function pisteSignTex(ref, name, diff, len, vert) {
  const c = document.createElement("canvas"); c.width = 384; c.height = 448; const g = c.getContext("2d"), col = SIGN_COL[diff] || "#1f5fc4";
  let lang = "sl"; try { lang = localStorage.getItem("skiresort1.lang") || "sl"; } catch (e) { /* zasebni način */ }
  g.fillStyle = "#f7f9fb"; g.fillRect(0, 0, 384, 448); g.fillStyle = col; g.fillRect(0, 0, 384, 20); g.fillRect(0, 372, 384, 76);
  g.beginPath(); g.arc(192, 138, 92, 0, 7); g.fill(); g.textAlign = "center"; g.textBaseline = "middle";
  g.fillStyle = "#ffffff"; g.font = "700 118px Outfit, sans-serif"; g.fillText(ref || "•", 192, 146);
  g.fillStyle = "#15171b"; let fs = 46; do { g.font = `700 ${fs}px Outfit, sans-serif`; fs -= 2; } while (g.measureText(name).width > 350 && fs > 18); g.fillText(name, 192, 276);
  g.font = "600 27px Inter, sans-serif"; g.fillStyle = "#4a525c"; g.fillText((SIGN_TX[lang] || SIGN_TX.sl)[diff] || "", 192, 330);
  g.fillStyle = "#ffffff"; g.font = "700 38px Outfit, sans-serif"; g.fillText(`${Math.round(len / 10) * 10} m   ↓ ${Math.round(vert)} m`, 192, 412);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}

let NET_TEX = null;
function netTex() {
  if (NET_TEX) return NET_TEX;
  const c = document.createElement("canvas"); c.width = c.height = 128; const g = c.getContext("2d");
  g.lineWidth = 5; g.strokeStyle = "rgba(255,255,255,1)"; for (let i = -128; i <= 256; i += 32) { g.beginPath(); g.moveTo(i, 0); g.lineTo(i + 128, 128); g.stroke(); g.beginPath(); g.moveTo(i + 128, 0); g.lineTo(i, 128); g.stroke(); }
  g.fillStyle = "#fff"; g.fillRect(0, 0, 128, 9); g.fillRect(0, 119, 128, 9);
  NET_TEX = new THREE.CanvasTexture(c); NET_TEX.wrapS = NET_TEX.wrapT = THREE.RepeatWrapping; NET_TEX.anisotropy = 4; return NET_TEX;
}

Object.assign(World3D.prototype, {
  netTex() { return netTex(); },
  /** Tabla na začetku proge in mreže, kjer se rob prelomi v strmino */
  _pisteGear(piste, pts, cum, W) {
    const d = this.d, gy = this.gy, n = pts.length, G = new THREE.Group(), src = (d.pistes || []).find((p) => p.name === piste.name), diff = piste.diff, obs = [];
    const dir = (i) => { const a = pts[Math.max(0, i - 2)], b = pts[Math.min(n - 1, i + 2)], x = b.x - a.x, z = b.z - a.z, l = Math.hypot(x, z) || 1; return [x / l, z / l]; };
    const onPiste = (x, z) => { const M = d.masks; if (!M) return false; const i = clamp(Math.round((x + d.half) / d.cell), 0, d.N - 1), j = clamp(Math.round((z + d.half) / d.cell), 0, d.N - 1); return M.piste[j * d.N + i] > 60; };
    if (this.renderer) {
      let i = 0; while (i < n - 2 && cum[i] < 14) i++;
      const [tx, tz] = dir(i); let s = 1; if (onPiste(pts[i].x - tz * (W / 2 + 9), pts[i].z + tx * (W / 2 + 9))) s = -1;
      const x = pts[i].x - tz * s * (W / 2 + 2.6), z = pts[i].z + tx * s * (W / 2 + 2.6), y = gy(x, z), S = new THREE.Group();
      S.add(new THREE.Mesh(mergeGeos([P(Cyl(0.07, 0.07, 3.7, 8), 0x8a5f3a, -0.98, 1.35, -0.05), P(Cyl(0.07, 0.07, 3.7, 8), 0x8a5f3a, 0.98, 1.35, -0.05), P(Box(2.2, 0.14, 0.42), 0x6b4a30, 0, 3.22, 0), P(Box(2.1, 0.14, 0.38), 0xf6f8fc, 0, 3.34, 0), P(Box(1.86, 2.14, 0.06), 0x6b4a30, 0, 2.05, -0.02)]), this.mats.vc));
      const b = new THREE.Mesh(new THREE.PlaneGeometry(1.76, 2.05), new THREE.MeshStandardMaterial({ map: pisteSignTex(src && src.ref, piste.name || "", diff, cum[n - 1], pts[0].y - pts[n - 1].y), roughness: 0.55 }));
      b.position.set(0, 2.05, 0.02); S.add(b); S.position.set(x, y, z); S.rotation.y = Math.atan2(-tx, -tz) + s * -0.18; S.traverse((o) => { o.castShadow = true; }); G.add(S); obs.push({ x, z, r: 0.7 });
    }
    // mreže: zunanji rob pade vsaj 4,5 m na 10 m in tam ni druge proge
    if (diff === "red" || diff === "black") {
      const pos = [], uv = [], idx = [], post = []; let total = 0;
      for (const s of [1, -1]) {
        let run = [];
        const flush = () => {
          if (run.length >= 4 && total < 420) {
            let u = 0; const b0 = pos.length / 3;
            run.forEach((q, k) => { if (k) u += Math.hypot(q.x - run[k - 1].x, q.z - run[k - 1].z); pos.push(q.x, q.y - 0.05, q.z, q.x, q.y + 1.9, q.z); uv.push(u / 1.4, 0, u / 1.4, 1.35); if (k) { const a = b0 + (k - 1) * 2; idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); } post.push(q);
              if (k) { const r = run[k - 1], m = Math.max(1, Math.round(Math.hypot(q.x - r.x, q.z - r.z) / 2)); for (let e = 0; e < m; e++) obs.push({ x: r.x + (q.x - r.x) * e / m, z: r.z + (q.z - r.z) * e / m, r: 0.75 }); } });
            total += u;
          }
          run = [];
        };
        for (let i = 1; i < n - 1; i++) {
          if (cum[i] < 25 || cum[i] > cum[n - 1] - 30) { flush(); continue; }
          const [tx, tz] = dir(i), at = (o) => [pts[i].x - tz * s * (W / 2 + o), pts[i].z + tx * s * (W / 2 + o)], [x, z] = at(2.6), [x2, z2] = at(12.6);
          const drop = gy(x, z) - gy(x2, z2); if (drop > 4.5 && !onPiste(x2, z2) && !onPiste(...at(7)) && plzK(x, z) > 1.3) run.push({ x, y: gy(x, z), z }); else flush();
        }
        flush();
      }
      if (idx.length) {
        const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals();
        const net = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ color: diff === "black" ? 0xe8451c : 0xf07a1a, map: netTex(), alphaMap: null, transparent: true, depthWrite: false, side: THREE.DoubleSide, roughness: 0.9 })); net.renderOrder = 3; G.add(net);
        const pm = new THREE.InstancedMesh(mergeGeos([P(Cyl(0.045, 0.045, 2.5, 6), 0xd9382a, 0, 1, 0)]), this.mats.vc, post.length); _q.identity(); post.forEach((q, i) => { _m4.compose(_v1.set(q.x, q.y, q.z), _q, _sc.set(1, 1, 1)); pm.setMatrixAt(i, _m4); }); pm.computeBoundingSphere(); G.add(pm);
      }
    }
    this.root.add(G); return { group: G, obs };
  },

  /** Jadralni padalci krožijo nad južnim pobočjem ob lepem vremenu */
  _updateGliders(show) {
    if (!this.gliders) {
      if (!show || !this.d.core) return;
      const cols = [[0xe5322d, 0xffffff], [0xf5b820, 0x1f5fc4], [0x2bb673, 0xf7f7f7]];
      this.gliders = cols.map(([a, b], k) => {
        const p = []; for (let i = -8; i <= 8; i++) { const t = i / 8, an = t * 1.05; p.push(P(Box(0.78, 0.16, 2.5 * Math.sqrt(1 - t * t * 0.72)), Math.abs(i) % 4 < 2 ? a : b, Math.sin(an) * 5.6, 5.6 * Math.cos(an) + 1.2, 0, 0, 0, -an)); if (i % 4 === 0) p.push(P(Cyl(0.012, 0.012, 6.7, 3), 0x333333, Math.sin(an) * 2.8, 3.6 * Math.cos(an) + 0.2, 0, 0, 0, -an)); }
        p.push(P(Cyl(0.2, 0.24, 0.8, 8), 0x20242a, 0, -0.1, 0), P(Sph(0.16, 8, 6), 0xf2f2f2, 0, 0.45, 0), P(Cyl(0.1, 0.09, 0.9, 6), 0x3a4048, 0, -0.45, 0.5, 1.45, 0, 0));
        const m = new THREE.Mesh(mergeGeos(p), this.mats.vc); m.userData.k = k; this.root.add(m); return m;
      });
    }
    for (const m of this.gliders) {
      m.visible = show; if (!show) continue;
      const k = m.userData.k, w = 0.045 + k * 0.008, t = this.time * w + k * 2.4, cx = [-250, 330, 60][k], cz = [560, 260, 1050][k], r = [190, 150, 260][k];
      const x = cx + Math.cos(t) * r + Math.sin(t * 0.31) * 120, z = cz + Math.sin(t) * r * 0.7, y = 1690 + k * 85 + Math.sin(t * 0.7 + k) * 55;
      m.position.set(x, Math.max(y, this.gy(x, z) + 60), z); m.rotation.set(0, -t, 0.32, "YXZ");
    }
  }
});
