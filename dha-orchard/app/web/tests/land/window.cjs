// Check 6: the picture travels with its window. frame(dy) moves the picture dy px down and nothing else (compared dot by dot), names and taps go with it,
// and with two windows the upper part of the screen keeps its own picture at rest
const L = require("./lib.cjs");
(async () => {
  let bad = 0; const say = (ok, t) => { if (!ok) bad++; console.log(ok ? "ok  " : "BAD ", t); };
  for (const [set, w, h] of [["p", 390, 760], ["w", 1200, 750]]) {
    const t = await L.open(w, h, `set=${set}&p=2`);
    const r = await t.p.evaluate(async ([w, h]) => {
      const data = async () => { const c = await copy(); return { d: c.getContext("2d").getImageData(0, 0, c.width, c.height).data, k: c.width / w, W: c.width, H: c.height }; };
      const compare = (a, b, ay, by, n) => { let sum = 0, big = 0, m = 0; for (let y = 0; y < n; y++) for (let x = 0; x < a.W; x += 3) { const i = ((y + ay) * a.W + x) * 4, j = ((y + by) * b.W + x) * 4, e = Math.abs(a.d[i] - b.d[j]) + Math.abs(a.d[i + 1] - b.d[j + 1]) + Math.abs(a.d[i + 2] - b.d[j + 2]); sum += e / 3; if (e > 90) big++; m++; } return { mean: sum / m, big: big / m }; };
      const out = {}, P = [0.9, null, 0.55], set = innerWidth / innerHeight < 0.95 ? "p" : "w";
      const all = async (names) => { await settle(names); for (let was = "", same = 0; same < 8; ) { const l = land.stats().loaded.join() + land.busy; same = l === was ? same + 1 : 0; was = l; await new Promise((r) => setTimeout(r, 250)); } }; // also the pictures that come later: a picture that arrives between two copies would look like a fault
      await settle(["where-" + set]); land.set(2.02); await all([`where-${set}`, `plan-${set}`, "base-core", "base-near", "sky"]); const rest = await data(), q0 = land.project(P), tap = land.blockAt(q0.x, q0.y), dy = Math.round(h * 0.4), px = Math.round(dy * rest.k);
      land.frame(dy, null); await settle(); const low = await data(), q1 = land.project(P);
      out.shift = compare(low, rest, px, 0, rest.H - px); out.name = [q1.x - q0.x, q1.y - q0.y - dy]; out.tap = [tap, land.blockAt(q1.x, q1.y)];
      // two windows: above, place 2.02 at rest; below, the way to the plan
      const cut = Math.round(h * 0.45), cp = Math.round(cut * rest.k); land.frame(0, null); land.set(2.6); await all([]); const far = await data();
      land.frame(0, { y: cut, p: 2.02, names: true }); await settle(); const two = await data(), q2 = land.project(P); out.upper = compare(two, rest, 0, 0, cp - 2); out.lower = compare(two, far, cp + 2, cp + 2, rest.H - cp - 2); out.q2 = [q2.x - q0.x, q2.y - q0.y];
      land.frame(0, { y: cut, p: 2.02, names: false }); const q3 = land.project(P); out.own = Math.hypot(q3.x - q2.x, q3.y - q2.y);
      // the flight to the plan starts from there and ends at the same view as always
      const W = G.world, k = Math.max(W[2] / w, W[3] / h), vb = [W[2] / 2 - (w * k) / 2, W[3] / 2 - (h * k) / 2, w * k, h * k]; land.frame(dy, { y: cut, p: 2.02, names: false }); await land.flyTo(vb, 1); await settle(); const a = land.sheet().map((v) => v / land.sheet()[8]); land.frame(0, null); await settle(); const b = land.sheet().map((v) => v / land.sheet()[8]); out.sheet = Math.max(...a.map((v, i) => Math.abs(v - b[i])));
      out.loaded = land.stats().loaded; return out;
    }, [w, h]).catch((e) => ({ failed: e.message }));
    if (r.failed) { say(false, `${set}: ${r.failed.slice(0, 300)}`); await t.b.close(); continue; }
    console.log(`     ${set}: ${r.loaded.join(" ")}`);
    say(r.shift.mean < 1.2 && r.shift.big < 0.002, `${set}: the picture is the same, only lower (difference ${r.shift.mean.toFixed(2)} of 255, other dots ${(r.shift.big * 100).toFixed(2)} %)`);
    say(Math.hypot(...r.name) < 0.5, `${set}: names go with it (${r.name.map((v) => v.toFixed(2))} px)`); say(r.tap[1] && r.tap[1] === r.tap[0], `${set}: a tap finds the same block (${r.tap})`);
    say(r.upper.mean < 0.6 && r.upper.big < 0.001, `${set}: the upper window keeps its picture (difference ${r.upper.mean.toFixed(2)})`); say(r.lower.mean < 0.6 && r.lower.big < 0.001, `${set}: the lower window has its own (difference ${r.lower.mean.toFixed(2)})`);
    say(Math.hypot(...r.q2) < 0.5 && r.own > 4, `${set}: names stand in the window that they belong to (${r.q2.map((v) => v.toFixed(2))} px, ${r.own.toFixed(0)} px apart)`); say(r.sheet < 0.01, `${set}: the flight to the plan ends at the same place (${r.sheet.toFixed(4)})`);
    if (t.errors.length) { bad++; console.log(t.errors.join("\n").slice(0, 600)); } await t.b.close();
  }
  console.log(bad ? `${bad} BAD` : "the picture travels with its window"); process.exit(bad ? 1 : 0);
})();
