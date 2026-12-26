// What a phone does while its visitor stands still (found by reading the code, a real phone would only get warm):
//   the pictures of the land load one time, not again and again; the living light starts without a black frame; with the light on, the first picture gets all its dots back after a scroll
//   node tests/land/phone.cjs [load|dots]
const L = require("./lib.cjs");
(async () => {
  const part = process.argv[2] || ""; let bad = 0; const say = (ok, t) => { if (!ok) bad++; console.log(ok ? "ok  " : "BAD ", t); }; const wait = "const wait = (ms) => new Promise((r) => setTimeout(r, ms)), until = async (f, ms = 40000) => { const a = performance.now(); while (!f() && performance.now() - a < ms) await wait(40); return !!f(); }, dots = () => +(document.getElementById('c').width / 390).toFixed(2);";
  if (part !== "dots") {
  const t = await L.open(390, 844, "set=p&p=0", { dpr: 2, quiet: true, step: 0.05 });
  // every frame that the engine draws at the start of the light: is one part of the screen black?
  let r = await t.run(`${wait} await settle(["hero-p", "base-core", "base-near", "sky"]); const gl = document.getElementById("c").getContext("webgl2"), px = new Uint8Array(4), seen = [];
    window.grab = function see() { window.grab = see; const W = gl.drawingBufferWidth, H = gl.drawingBufferHeight; let min = 255; for (const [x, y] of [[0.85, 0.9], [0.15, 0.9], [0.85, 0.5], [0.5, 0.75]]) { gl.readPixels(Math.round(W * x), Math.round(H * y), 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); min = Math.min(min, px[0] + px[1] + px[2]); } seen.push([land.stats().living > 0 ? 1 : 0, min]); };
    land.live(true); const on = await until(() => land.stats().living > 0); await wait(600); window.grab = null; const lit = seen.filter((s) => s[0]); return { on, frames: seen.length, lit: lit.length, dark: Math.min(...seen.map((s) => s[1])), first: lit[0] && lit[0][1] };`);
  say(r.on && r.lit > 0 && r.dark > 60, `the living light starts without a black frame (${r.lit} frames with it, the darkest point ${r.dark} of 765)`);
  // stay at the main gate, and between two places
  await t.run(`${wait} window.loads = {}; const f = window.fetch; window.fetch = (u, o) => { const n = (/(?:shot|light)-[^.?]+/.exec(String(u)) || [])[0]; if (n) loads[n] = (loads[n] || 0) + 1; return f(u, o); }; await until(() => land.stats().loaded.filter((n) => /^light-/.test(n)).length >= 5);`);
  for (const p of [1, 0.6, 1.4, 0]) {
    r = await t.run(`${wait} land.set(${p}); await until(() => !land.busy); await wait(2500); const a = { ...loads }; await wait(2500); const b = { ...loads }; return { more: Object.keys(b).filter((k) => b[k] !== (a[k] || 0)).map((k) => k + " x" + (b[k] - (a[k] || 0))), loads: b, have: land.stats().loaded.filter((n) => !/base|sky/.test(n)) };`);
    say(!r.more.length, `place ${p}: at rest nothing loads again ${r.more.join(", ")}`); if (p === 1) say(r.have.includes("gate-p") && r.have.includes("where-p"), `at the gate its picture and the next one are there: ${r.have.join(", ")}`);
  }
  say(Math.max(...Object.values(r.loads)) <= 3, `loads on the way to the gate and back: ${Object.entries(r.loads).map(([k, n]) => k + " x" + n).join(", ")}`);
  say(!t.errors.length, `no script errors ${t.errors.join(" ").slice(0, 200)}`); await t.b.close();
  }
  if (part !== "load") {
  // a scroll towards the gate and back, with the light on. A very small window: the frames of the light must come faster than the pause before the full number of dots (380 ms), as on a real phone
  const q = await L.open(150, 325, "set=p&p=0", { dpr: 2, quiet: true, step: 0.05 }), r = await q.run(`${wait.replace("/ 390", "/ 150")} await settle(["hero-p", "base-core", "base-near", "sky"]); land.live(true); await until(() => land.stats().living > 0.99); const f0 = land.stats().frames, t0 = performance.now(); await wait(1500); const gap = (performance.now() - t0) / Math.max(1, land.stats().frames - f0);
    const a = dots(); land.set(0.4); await until(() => dots() < a); const move = dots(); land.set(0); await until(() => !land.busy); await until(() => dots() >= a, 3000); return { a, move, back: dots(), gap: Math.round(gap), living: land.stats().living };`);
  say(r.living > 0 && r.move < r.a && r.back === r.a, `the first picture with the light on: ${r.a} dots for each px, ${r.move} while it moves, ${r.back} when it rests again (a frame of the light every ${r.gap} ms)`); if (r.gap > 300) console.log("     this machine is too slow to prove it"); if (q.errors.length) bad++; await q.b.close();
  }
  console.log(bad ? `${bad} BAD` : "a phone rests when its visitor rests"); process.exit(bad ? 1 : 0);
})();
