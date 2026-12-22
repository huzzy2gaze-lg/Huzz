// The real ground around DHA Margalla Orchard. Near the scheme it is painted from real shapes (every building and road of
// OpenStreetMap / Overture Maps), far away it is a satellite photo (Copernicus Sentinel-2, November 2026), all on the true
// heights of the land with a low evening sun. The scheme is painted as land from the official plan: roads, plots and parks,
// at its real place: the gate on Park Road, the Margalla Hills in the north (+x). Made by tools/terrain/bake.py.
import * as THREE from "three";

// the files of the land belong together: every new version gets a new address, so a phone never mixes an old file with a new one
const url = (f) => `ground/${f}?v=${__GROUND_V__}`;
export function makeGround(scene, renderer) {
  const phone = innerWidth < 760, out = { mats: [], marks: [], lines: [], group: new THREE.Group(), ready: null };
  scene.add(out.group);
  const tex = (n) => new Promise((ok, no) => new THREE.TextureLoader().load(url(`${n}${phone ? "-m" : ""}.webp`), (t) => {
    t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = Math.min(phone ? 4 : 8, renderer.capabilities.getMaxAnisotropy()); ok(t);
  }, undefined, no));
  const bin = (n) => fetch(url(n + ".bin")).then((r) => { if (!r.ok) throw new Error(n); return r.arrayBuffer(); });
  // resolves to true when the land is on the screen; false: the page shows the flat plan instead
  out.ready = Promise.all([fetch(url("ground.json")).then((r) => r.json()), bin("height"), bin("buildings"), tex("core"), tex("near"), tex("far")]).then(([m, buf, bb, core, near, far]) => {
    const H = new Int16Array(buf), G = m.grids;
    if (H.length !== Object.values(G).reduce((a, g) => a + g[4] * g[5], 0) || bb.byteLength !== m.bld * 12) throw new Error("the land files do not match"); // then the page shows the flat plan
    const height = (x, z) => { // the height of the land at a point
      const k = [G.core, G.near, G.far].find((g) => x > g[0] && x < g[1] && z > g[2] && z < g[3]); if (!k) return 0;
      const i = Math.round(((x - k[0]) / (k[1] - k[0])) * (k[4] - 1)), j = Math.round(((z - k[2]) / (k[3] - k[2])) * (k[5] - 1)); return H[k[6] + j * k[4] + i] / 2000;
    };
    for (const [k, map, inner] of [["far", far, G.near], ["near", near, G.core], ["core", core, null]]) {
      const [xa, xb, za, zb, nx, nz, off] = G[k];
      const g = new THREE.PlaneGeometry(xb - xa, zb - za, nx - 1, nz - 1); g.rotateX(-Math.PI / 2); g.translate((xa + xb) / 2, 0, (za + zb) / 2);
      const p = g.attributes.position;
      if (inner) { // no ground under the sharper tile: it would only cost drawing time
        const ix = g.index.array, keep = [], e = 0.3, under = (i) => p.getX(i) > inner[0] + e && p.getX(i) < inner[1] - e && p.getZ(i) > inner[2] + e && p.getZ(i) < inner[3] - e;
        for (let i = 0; i < ix.length; i += 3) if (!(under(ix[i]) && under(ix[i + 1]) && under(ix[i + 2]))) keep.push(ix[i], ix[i + 1], ix[i + 2]);
        g.setIndex(keep);
      }
      for (let i = 0; i < p.count; i++) p.setY(i, H[off + i] / 2000);
      const mat = new THREE.MeshBasicMaterial({ map }); out.mats.push(mat);
      const mesh = new THREE.Mesh(g, mat); mesh.renderOrder = -1; out.group.add(mesh);
    }
    // the real houses next to the scheme, as low blocks
    const B = new Int16Array(bb), n = Math.min(B.length / 6, phone ? 2600 : 8000), o = new THREE.Object3D(), box = new THREE.BoxGeometry(2, 1, 2); box.translate(0, 0.5, 0);
    const shade = []; for (const [f, v] of [[0, 0.62], [1, 0.5], [2, 1], [3, 0.3], [4, 0.5], [5, 0.86]]) for (let i = 0; i < 4; i++) shade[f * 4 + i] = [v, v, v]; // lit from the west
    box.setAttribute("color", new THREE.Float32BufferAttribute(shade.flat(), 3));
    const hm = new THREE.MeshBasicMaterial({ vertexColors: true }); out.mats.push(hm);
    const homes = new THREE.InstancedMesh(box, hm, n), col = new THREE.Color();
    for (let i = 0; i < n; i++) {
      const [x, z, l, w, a, h] = [B[i * 6] / 3000, B[i * 6 + 1] / 3000, B[i * 6 + 2] / 30000, B[i * 6 + 3] / 30000, B[i * 6 + 4] / 8000, B[i * 6 + 5] / 200000];
      o.position.set(x, height(x, z) - 0.01, z); o.rotation.set(0, -a, 0); o.scale.set(l, h + 0.01, w); o.updateMatrix(); homes.setMatrixAt(i, o.matrix);
      const v = 0.42 + ((i * 7919) % 100) / 420; homes.setColorAt(i, col.setRGB(v * 1.03, v, v * 0.9));
    }
    homes.frustumCulled = false; out.group.add(homes);
    // the boundary of the scheme: a thin gold line
    out.edge = new THREE.LineLoop(new THREE.BufferGeometry().setFromPoints(m.outline.map(([x, z]) => new THREE.Vector3(x, 0.004, z))), new THREE.LineBasicMaterial({ color: 0xe3c98d, transparent: true, opacity: 0.75 }));
    out.group.add(out.edge);
    // the roads to the gate: Park Road in gold, the big roads that lead to it in a quiet light
    for (const r of m.roads) {
      const w = r.main ? 0.05 : 0.04, v = [], q = r.p;
      for (let i = 1; i < q.length; i++) {
        const steps = Math.max(1, Math.ceil(Math.hypot(q[i][0] - q[i - 1][0], q[i][1] - q[i - 1][1]) / 0.25)), dx = q[i][0] - q[i - 1][0], dz = q[i][1] - q[i - 1][1], L = Math.hypot(dx, dz) || 1, nx = (-dz / L) * w, nz = (dx / L) * w;
        for (let s = 0; s < steps; s++) {
          const pt = (t) => [q[i - 1][0] + dx * t, q[i - 1][1] + dz * t], [ax, az] = pt(s / steps), [bx, bz] = pt((s + 1) / steps), ay = height(ax, az) + 0.03, by = height(bx, bz) + 0.03;
          v.push(ax - nx, ay, az - nz, ax + nx, ay, az + nz, bx + nx, by, bz + nz, ax - nx, ay, az - nz, bx + nx, by, bz + nz, bx - nx, by, bz - nz);
        }
      }
      const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(v, 3));
      const l = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: r.main ? 0xffc857 : 0xfff1d0, transparent: true, opacity: 0, side: THREE.DoubleSide, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -8 }));
      l.renderOrder = 1; out.lines.push({ l, main: r.main, o: 0 }); out.group.add(l);
    }
    for (const k of m.marks) if (k.on === undefined || k.on === (phone ? "phone" : "wide")) out.marks.push(mark(scene, k.km ? `${k.n}  ${k.km} km` : k.n, k.p, k.n === "Margalla Hills" ? 0.7 : 0.5, k.n === "Margalla Hills" ? "hills" : k.km ? "far" : "gate"));
    for (const [n, x, z] of m.names) out.marks.push(mark(scene, n, [x, height(x, z), z], 0.32, n === "Park Road" ? "park" : "road", n === "Park Road"));
    return true;
  }).catch(() => false);
  return out;
}

// a name that stands over the land on a thin line
export function mark(scene, txt, p, up, kind, gold) {
  const s = 3, c = document.createElement("canvas"), x = c.getContext("2d"), f = `600 ${14 * s}px "Albert Sans", system-ui, sans-serif`, r = 26 * s;
  x.font = f; const round = txt.length === 1; c.width = round ? r : Math.ceil(x.measureText(txt).width + 22 * s); c.height = r; x.font = f;
  x.fillStyle = gold ? "#E3C98D" : round ? "rgba(6,33,38,.92)" : "rgba(6,33,38,.88)"; x.beginPath(); x.roundRect(0, 0, c.width, r, r / 2); x.fill();
  x.fillStyle = gold ? "#06252A" : "#F4EAD3"; x.textBaseline = "middle"; x.textAlign = "center"; x.fillText(txt, c.width / 2, r / 2 + s);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, transparent: true, opacity: 0, sizeAttenuation: false, depthTest: false, fog: false }));
  sp.position.set(p[0], p[1] + up, p[2]); sp.renderOrder = 9; sp.center.set(kind === "gate" || kind === "park" ? 0.04 : 0.5, 0); sp.userData.ar = c.width / r;
  const ln = new THREE.Line(new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(...p), sp.position.clone()]), new THREE.LineBasicMaterial({ color: 0xf4ead3, transparent: true, opacity: 0, depthTest: false, fog: false }));
  ln.renderOrder = 8; scene.add(sp, ln);
  return { sp, ln, o: 0, kind };
}
// view: the chapter on the screen decides which names and roads show
const SHOW = { hero: ["hills", "park", "gate", "block"], overview: ["hills", "far", "gate", "park", "road", "block"], A: ["block", "park", "gate"], B: ["block"], C: ["block"] };
export function stepGround(g, view, light, camera) {
  for (const m of g.mats) m.color.setRGB(light[0], light[1], light[2]);
  const px = 2 * Math.tan((camera.fov * Math.PI) / 360) / innerHeight, on = SHOW[view] || []; // px: one screen pixel at distance 1
  for (const m of g.marks) {
    m.o += ((on.includes(m.kind) ? 1 : 0) - m.o) * 0.08; m.sp.visible = m.ln.visible = m.o > 0.02;
    m.sp.material.opacity = m.o; m.ln.material.opacity = m.o * 0.7; const z = innerWidth < 760 ? (m.kind === "block" ? 19 : 23) : 26; m.sp.scale.set(z * m.sp.userData.ar * px, z * px, 1);
  }
  for (const r of g.lines) { r.o += ((on.includes(r.main ? "park" : "road") ? (r.main ? 0.95 : 0.6) : 0) - r.o) * 0.08; r.l.visible = r.o > 0.02; r.l.material.opacity = r.o; }
}
