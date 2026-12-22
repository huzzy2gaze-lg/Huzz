// The real ground around DHA Margalla Orchard: a satellite photo (Copernicus Sentinel-2, November 2026) on the true
// heights of the land, lit by a low evening sun. The official plan lies on it where the scheme really is: the gate on
// Park Road, the Margalla Hills in the north (+x), Rawal Lake in the north-west. Made by tools/terrain/bake.py.
import * as THREE from "three";

export function makeGround(scene, renderer) {
  const phone = innerWidth < 760, out = { mats: [], marks: [], group: new THREE.Group(), ready: null };
  scene.add(out.group);
  const tex = (n) => new Promise((ok) => new THREE.TextureLoader().load(`ground/${n}${phone ? "-m" : ""}.webp`, (t) => {
    t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = Math.min(phone ? 2 : 4, renderer.capabilities.getMaxAnisotropy()); ok(t);
  }, undefined, () => ok(null)));
  out.ready = Promise.all([fetch("ground/ground.json").then((r) => r.json()), fetch("ground/height.bin").then((r) => r.arrayBuffer()), tex("near"), tex("far")]).then(([m, buf, near, far]) => {
    const H = new Int16Array(buf);
    for (const [k, map] of [["far", far], ["near", near]]) {
      if (!map) continue;
      const [xa, xb, za, zb, nx, nz, off] = m.grids[k];
      const g = new THREE.PlaneGeometry(xb - xa, zb - za, nx - 1, nz - 1); g.rotateX(-Math.PI / 2); g.translate((xa + xb) / 2, 0, (za + zb) / 2);
      if (k === "far") { // no ground under the detailed tile: it would only cost drawing time
        const [na, nb, nc, nd] = m.grids.near, q = g.attributes.position, ix = g.index.array, keep = [];
        const under = (i) => q.getX(i) > na + 0.4 && q.getX(i) < nb - 0.4 && q.getZ(i) > nc + 0.4 && q.getZ(i) < nd - 0.4;
        for (let i = 0; i < ix.length; i += 3) if (!(under(ix[i]) && under(ix[i + 1]) && under(ix[i + 2]))) keep.push(ix[i], ix[i + 1], ix[i + 2]);
        g.setIndex(keep);
      }
      const p = g.attributes.position; for (let i = 0; i < p.count; i++) p.setY(i, H[off + i] / 2000);
      const mat = new THREE.MeshBasicMaterial({ map }); out.mats.push(mat);
      const mesh = new THREE.Mesh(g, mat); mesh.renderOrder = k === "far" ? -3 : -2; out.group.add(mesh);
    }
    // the plan is a thin slab with a gold edge, cut along the boundary of the scheme
    const sh = new THREE.Shape(m.outline.map(([x, z]) => new THREE.Vector2(x, -z)));
    const sg = new THREE.ExtrudeGeometry(sh, { depth: 0.07, bevelEnabled: false }); sg.rotateX(-Math.PI / 2);
    const slab = new THREE.Mesh(sg, new THREE.MeshBasicMaterial({ color: 0x0b3a40 })); slab.position.y = -0.075; out.group.add(slab);
    out.edge = new THREE.LineLoop(new THREE.BufferGeometry().setFromPoints(m.outline.map(([x, z]) => new THREE.Vector3(x, 0.008, z))), new THREE.LineBasicMaterial({ color: 0xe3c98d }));
    out.group.add(out.edge);
    for (const k of m.marks) if (k.on === undefined || k.on === (phone ? "phone" : "wide")) out.marks.push(mark(scene, k));
  }).catch(() => {}); // without the ground the plan still works
  return out;
}

// a place name that stands over the land on a thin line
function mark(scene, { n, p, km }) {
  const s = 3, c = document.createElement("canvas"), x = c.getContext("2d"), f = `600 ${15 * s}px "Albert Sans", system-ui, sans-serif`;
  const txt = km ? `${n}  ${km} km` : n; x.font = f;
  c.width = Math.ceil(x.measureText(txt).width + 24 * s); c.height = 28 * s; x.font = f;
  x.fillStyle = "rgba(6,33,38,.86)"; x.beginPath(); x.roundRect(0, 0, c.width, c.height, 14 * s); x.fill();
  x.fillStyle = "#F4EAD3"; x.textBaseline = "middle"; x.fillText(txt, 12 * s, c.height / 2 + s);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, transparent: true, opacity: 0, sizeAttenuation: false, depthTest: false, fog: false }));
  const up = n === "Margalla Hills" ? 0.7 : 0.55; sp.position.set(p[0], p[1] + up, p[2]); sp.renderOrder = 9; sp.center.set(0.5, 0);
  sp.userData.ar = c.width / c.height;
  const ln = new THREE.Line(new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(...p), sp.position.clone()]), new THREE.LineBasicMaterial({ color: 0xf4ead3, transparent: true, opacity: 0, depthTest: false, fog: false }));
  ln.renderOrder = 8; scene.add(sp, ln);
  return { sp, ln, o: 0, far: n === "Margalla Hills" }; // the hills have their name on the first view; the other places on the view of the whole scheme
}
export function stepGround(g, show, light, camera) {
  for (const m of g.mats) m.color.setRGB(light[0], light[1], light[2]);
  const px = 2 * Math.tan((camera.fov * Math.PI) / 360) / innerHeight; // the size of one screen pixel at distance 1
  for (const m of g.marks) {
    m.o += ((show === 2 || (show && m.far) ? 1 : 0) - m.o) * 0.08; m.sp.visible = m.ln.visible = m.o > 0.02;
    m.sp.material.opacity = m.o; m.ln.material.opacity = m.o * 0.7; m.sp.scale.set(28 * m.sp.userData.ar * px, 28 * px, 1);
  }
}
