// Check 1: at each pose the canvas is the still picture (drawn like CSS object-fit: cover).
// Limits: mean difference under 3 levels of 255 (4 in the smaller window of s: there the browser and the land make the fine pattern smaller in their own way), and under 1.5 % of the dots differ by more than 24 levels.
// t: an upright tablet. It shows the tall pictures, and each picture stands lower on the screen (drop, see src/home.js).
// s: a tablet on its side. It shows the wide pictures, and some of them stand more to the left or to the right (side, see src/home.js).
// x: a laptop with a fine screen (two dots for each px). It shows the wide pictures with more dots.
// node tests/land/poses.cjs [w|p|t|s|x]
const L = require("./lib.cjs"), sets = process.argv[2] ? [process.argv[2]] : ["w", "p", "t", "s", "x"], DROP = [0, 0, 150, 247, 352, 352, -200, 0], SIDE = [0, 0, -60, 0, -76, 46, -76, 0];
(async () => {
  let bad = 0;
  for (const set of sets) {
    const tab = set === "t", flat = set === "s", dense = set === "x", pics = tab ? "p" : flat || dense ? "w" : set, [w, h] = tab ? [820, 1180] : flat ? [1024, 768] : dense ? [1280, 800] : set === "w" ? [1440, 900] : [390, 760], t = await L.open(w, h, `set=${pics}&nogeo=1${dense ? "&fine=1" : ""}`, { dpr: dense ? 2 : 1 });
    if (tab || flat) await t.p.evaluate(([d, s]) => land.resize(innerWidth, innerHeight, undefined, d, s), [tab ? DROP : null, flat ? SIDE : null]);
    for (let i = 0; i < L.PATH.length; i++) {
      const name = `${L.PATH[i]}-${pics}`, r = await t.p.evaluate(async ([i, name, drop, side, file]) => {
        land.jump(i); await settle([name]); const a = await copy(), W = a.width, H = a.height, im = new Image(); im.src = "/land/shot-" + file + ".webp"; await im.decode();
        const c = document.createElement("canvas"); c.width = W; c.height = H; const g = c.getContext("2d", { willReadFrequently: true }), s = Math.max(W / im.width, H / im.height); g.imageSmoothingQuality = "high"; g.drawImage(im, (W - im.width * s) / 2 + (side * W) / innerWidth, (H - im.height * s) / 2 + (drop * H) / innerHeight, im.width * s, im.height * s);
        const x = a.getContext("2d").getImageData(0, 0, W, H).data, y = g.getImageData(0, 0, W, H).data; let sum = 0, off = 0, top = 0;
        for (let k = 0; k < x.length; k += 4) { const d = [0, 1, 2].map((j) => Math.abs(x[k + j] - y[k + j])), m = Math.max(...d); sum += d[0] + d[1] + d[2]; if (m > 24) off++; if (m > top) top = m; }
        return { mean: sum / (W * H * 3), off: (100 * off) / (W * H), top, size: im.width + "x" + im.height };
      }, [i, name, tab ? DROP[i] : 0, flat ? SIDE[i] : 0, dense ? `${L.PATH[i]}-x` : name]);
      const ok = r.mean < (flat ? 4 : 3) && r.off < 1.5; if (!ok) bad++; console.log(ok ? "ok  " : "BAD ", (tab ? "tablet " : flat ? "side " : dense ? "fine " : "") + name.padEnd(8), `mean ${r.mean.toFixed(2)}  over 24: ${r.off.toFixed(3)} %  largest ${r.top}  (still ${r.size})`);
      if (L.OUT) await t.save(`${L.OUT}/pose-${name}.png`);
    }
    if (t.errors.length) bad++; await t.b.close();
  }
  console.log(bad ? `${bad} BAD` : "all poses equal their stills"); process.exit(bad ? 1 : 0);
})();
