// Check 8: on a phone the land has all dots of its pictures when the page rests, and fewer dots while it moves. Upright tablets and laptops stay as they were.
// The detail of the live land is compared with the picture that it comes from: it must not get softer when the live land takes over. A fine phone draws exactly the dots of its picture (900 across), so nearly all detail stays
const L = require("./lib.cjs"), fs = require("fs"), path = require("path");
(async () => {
  let bad = 0; const say = (ok, t) => { if (!ok) bad++; console.log(ok ? "ok  " : "BAD ", t); };
  for (const [set, w, h, dpr, rest, move] of [["p", 390, 844, 3, 2.31, 1.75], ["p", 360, 640, 3, 2.5, 1.75], ["p", 360, 640, 2, 2, 1.75], ["p", 820, 1180, 2, 1.75, 1.75], ["w", 1280, 720, 2, 2, 2]]) {
    const t = await L.open(w, h, `set=${set}&p=2`, { dpr }), name = `${w}x${h}`;
    const r = await t.p.evaluate(async ([w, h, set]) => {
      const wait = (ms) => new Promise((r) => setTimeout(r, ms)), dots = () => +(document.getElementById("c").width / w).toFixed(2); await settle(["where-" + set]); await wait(700); const out = { rest: dots() };
      // detail: how much one dot differs from the next one, in the middle part of the picture
      const fine = (c, x0, y0, W, H, to) => { const k = document.createElement("canvas"); k.width = to; k.height = Math.round((H * to) / W); const g = k.getContext("2d", { willReadFrequently: true }); g.imageSmoothingQuality = "high"; g.drawImage(c, x0, y0, W, H, 0, 0, k.width, k.height); const d = g.getImageData(0, 0, k.width, k.height).data; let s = 0, n = 0; for (let y = 1; y < k.height; y++) for (let x = 1; x < k.width; x++) { const i = (y * k.width + x) * 4; s += Math.abs(d[i + 1] - d[i - 3]) + Math.abs(d[i + 1] - d[i + 1 - k.width * 4]); n++; } return s / n; };
      const im = new Image(); im.src = `/land/shot-where-${set}.webp`; await im.decode(); const k = Math.max(w / im.width, h / im.height), box = [0.2, 0.5, 0.6, 0.3], a = [im.width / 2 + ((box[0] - 0.5) * w) / k, im.height / 2 + ((box[1] - 0.5) * h) / k, (box[2] * w) / k, (box[3] * h) / k];
      const c = await copy(), q = c.width / w, to = Math.round(box[2] * w * 2.3); out.live = fine(c, box[0] * w * q, box[1] * h * q, box[2] * w * q, box[3] * h * q, to); out.still = fine(im, ...a, to);
      const seen = []; window.grab = function see() { seen.push(dots()); window.grab = see; }; land.set(3); for (let i = 0; i < 500 && seen.length < 2; i++) await wait(10); window.grab = null; await settle(["plan-" + set]); // the first frames of the way
      out.move = [...new Set(seen.slice(0, 2))]; for (let i = 0; i < 160 && Math.abs((out.after = dots()) - out.rest) > 0.02; i++) await wait(50); return out;
    }, [w, h, set]).catch((e) => ({ failed: e.message }));
    if (r.failed) { say(false, `${name}: ${r.failed.slice(0, 300)}`); await t.b.close(); continue; }
    say(Math.abs(r.rest - rest) < 0.02, `${name}: ${r.rest} dots for each px at rest (${rest})`); say(r.move.length === 1 && Math.abs(r.move[0] - move) < 0.02, `${name}: ${r.move} while it moves (${move})`); say(Math.abs(r.after - rest) < 0.02, `${name}: ${r.after} again at the next place`);
    say(r.live > r.still * (rest > 2.2 ? 0.95 : 0.78), `${name}: detail of the live land ${r.live.toFixed(1)}, of its picture ${r.still.toFixed(1)} (${((100 * r.live) / r.still).toFixed(0)} %)`); say(!t.errors.length, `${name}: no script errors ${t.errors.join(" ").slice(0, 200)}`); await t.b.close();
  }
  console.log(bad ? `${bad} BAD` : "sharp at rest, light in motion"); process.exit(bad ? 1 : 0);
})();
