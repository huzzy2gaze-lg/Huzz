// Check 3: flyTo(rectangle of the plan) ends straight above it: the corners of the plots must lie where the numbered map (an SVG with
// the same viewBox over the whole stage) draws them. Limits: under 1 px at the centre, under 3 px at the edges. Also the way back, and the first moment of a flight: it must start where the picture stands.
// The third window is a tablet on its side: there the pictures of the blocks stand more to the left (side, see src/home.js).
const L = require("./lib.cjs");
(async () => {
  let bad = 0;
  for (const [set, w, h, side] of [["w", 1440, 900], ["p", 390, 760], ["w", 1024, 768, [0, 0, -60, 0, -76, 46, -76, 0]]]) {
    const t = await L.open(w, h, `set=${set}&p=4`); if (side) await t.p.evaluate((s) => land.resize(innerWidth, innerHeight, undefined, null, s), side); await t.run(`land.jump(4); await settle(["A-${set}"]);`);
    for (const which of ["A", "all"]) {
      const r = await t.p.evaluate(async ([which, w, h]) => {
        const s = 4367 / 2096.1, m = G.world[2] > 4000 ? s : 1, box = which === "all" ? [0, 0, G.raw.w * m, G.raw.h * m] : G.geo.blocks[which].bbox.map((v) => v * m), cx = (box[0] + box[2]) / 2, cy = (box[1] + box[3]) / 2, k = Math.max((box[2] - box[0]) / w, (box[3] - box[1]) / h) * 1.08, vb = [cx - (w * k) / 2, cy - (h * k) / 2, w * k, h * k];
        const spots = [[0, 0, 0], [2, 0, -1], [-2, 0, 1.5]], see = () => spots.map((q) => land.project(q)), was = see(); land.flyTo(vb, 4e6); for (let i = 0; i < 3; i++) await new Promise(requestAnimationFrame); const first = see(), start = Math.max(...was.map((q, i) => Math.hypot(q.x - first[i].x, q.y - first[i].y)));
        await land.flyBack(vb, 1); land.jump(4); await land.flyTo(vb, 60); const e = [], mid = [], M = 10 / G.world[2]; // plan units -> scene: 10 units wide, the middle of the plan at 0
        for (const b in G.geo.blocks) for (const p of G.geo.blocks[b].plots) for (const [px, py] of p.pts) {
          const X = px * m, Y = py * m, svg = [((X - vb[0]) / vb[2]) * w, ((Y - vb[1]) / vb[3]) * h]; if (svg[0] < 0 || svg[1] < 0 || svg[0] > w || svg[1] > h) continue;
          const q = land.project([(X - G.world[0] - G.world[2] / 2) * M, 0, (Y - G.world[1] - G.world[3] / 2) * M]), d = Math.hypot(q.x - svg[0], q.y - svg[1]); e.push(d); if (Math.hypot(svg[0] - w / 2, svg[1] - h / 2) < h * 0.2) mid.push(d);
        }
        const c = land.camForVB(vb), back = await land.flyBack(vb, 60).then(() => land.project([0, 0, 0])), still = (land.jump(4), land.project([0, 0, 0]));
        return { n: e.length, max: Math.max(...e), mid: Math.max(...mid), camera: c.pos.map((v) => +v.toFixed(2)), start, back: Math.hypot(back.x - still.x, back.y - still.y) };
      }, [which, w, h]);
      const ok = r.n > 100 && r.mid < 1 && r.max < 3 && r.back < 0.5 && r.start < 0.5; if (!ok) bad++; console.log(ok ? "ok  " : "BAD ", `${set}${side ? " side" : ""} block ${which}: ${r.n} corners, centre ${r.mid.toFixed(3)} px, everywhere ${r.max.toFixed(3)} px, the start ${r.start.toFixed(3)} px, back at the pose ${r.back.toFixed(3)} px, camera ${r.camera}`);
    }
    if (t.errors.length) bad++; await t.b.close();
  }
  console.log(bad ? `${bad} BAD` : "the view from above lies on the map"); process.exit(bad ? 1 : 0);
})();
