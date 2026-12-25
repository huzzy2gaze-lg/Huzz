// Check 4: project, ground, planAt and blockAt agree (random points of the ground, at the poses, in the middle of a flight and from above). The third window is a tablet on its side: there some pictures stand more to the left or to the right (side, see src/home.js)
const L = require("./lib.cjs");
(async () => {
  let bad = 0;
  for (const [set, w, h, side] of [["w", 1440, 900], ["p", 390, 760], ["w", 1024, 768, [0, 0, -60, 0, -76, 46, -76, 0]]]) {
    const t = await L.open(w, h, `set=${set}&p=3`); if (side) await t.p.evaluate((s) => land.resize(innerWidth, innerHeight, undefined, null, s), side);
    for (const p of [0, 1, 2, 3, 4, 4.5, 5, 6, "above"]) {
      const r = await t.p.evaluate(async ([p, w, h]) => {
        const W = G.world, M = 10 / W[2], s = W[2] > 4000 ? 4367 / 2096.1 : 1;
        if (p === "above") { land.jump(4); const k = Math.max(W[2] / w, W[3] / h); await land.flyTo([W[2] / 2 - (w * k) / 2, W[3] / 2 - (h * k) / 2, w * k, h * k], 1); } else { land.jump(p); }
        const inside = (P, x, y) => { let c = false; for (let i = 0, j = P.length - 1; i < P.length; j = i++) { const a = P[i], b = P[j]; if (a[1] > y !== b[1] > y && x < ((b[0] - a[0]) * (y - a[1])) / (b[1] - a[1]) + a[0]) c = !c; } return c; };
        let seed = 7, n = 0, hidden = 0, worst = 0, wrong = 0, sky = 0, named = 0, slow = 0; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
        for (let i = 0; i < 4000 && n < 400; i++) {
          const X = W[0] + rnd() * W[2], Y = W[1] + rnd() * W[3], x = (X - W[0] - W[2] / 2) * M, z = (Y - W[1] - W[3] / 2) * M, q = land.project([x, null, z]); if (q.behind || q.x < 1 || q.y < 1 || q.x > w - 1 || q.y > h - 1) continue; n++;
          const t0 = performance.now(), a = land.planAt(q.x, q.y); slow = Math.max(slow, performance.now() - t0); if (!a) { hidden++; continue; }
          const u = land.project([(a[0] - W[0] - W[2] / 2) * M, null, (a[1] - W[1] - W[3] / 2) * M]), d = Math.hypot(u.x - q.x, u.y - q.y); worst = Math.max(worst, d); if (Math.hypot(a[0] - X, a[1] - Y) * M > 0.05) { hidden++; continue; } // a hill in front of the point
          const b = land.blockAt(q.x, q.y); let want = null; for (const k in G.geo.blocks) if (!want && G.geo.blocks[k].hull.some((H) => inside(H, a[0] / s, a[1] / s))) want = k; if (b !== want) wrong++; if (b) named++;
        }
        for (let i = 0; i < 40; i++) if (land.planAt(rnd() * w, 2) === null) sky++;
        return { n, hidden, worst, wrong, named, sky, slow };
      }, [p, w, h]);
      const ok = r.n > 60 && r.worst < 1 && r.wrong === 0 && r.hidden < r.n * 0.25; if (!ok) bad++; console.log(ok ? "ok  " : "BAD ", `${set}${side ? " side" : ""} p ${p}: ${r.n} points, there and back ${r.worst.toFixed(3)} px, wrong block ${r.wrong} (in a block: ${r.named}), hidden behind land ${r.hidden}, top row is no land ${r.sky} of 40, slowest ${r.slow.toFixed(1)} ms`);
    }
    if (t.errors.length) bad++; await t.b.close();
  }
  console.log(bad ? `${bad} BAD` : "all functions for points agree"); process.exit(bad ? 1 : 0);
})();
