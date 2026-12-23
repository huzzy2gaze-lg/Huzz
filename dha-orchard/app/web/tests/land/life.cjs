// Checks 5 and 6, and the life of the engine: no drawing at rest or asleep, lost context, dispose and make again, missing files,
// reduced motion, promises that always end.
const L = require("./lib.cjs");
(async () => {
  let bad = 0; const say = (ok, text) => { if (!ok) bad++; console.log(ok ? "ok  " : "BAD ", text); };
  const t = await L.open(960, 600, "set=w&p=3", { quiet: true }), { p } = t, wait = (ms) => `await new Promise((r) => setTimeout(r, ${ms}));`;
  await t.run(`land.jump(3); await settle(["A-w", "B-w", "base-core", "base-near", "sky"]);`);
  // 5: rest
  let r = await t.run(`${wait(1500)} const a = land.stats().frames; land.set(3.4); const moved = land.busy; await settle(); const b = land.stats().frames; ${wait(600)} const c = land.stats().frames; ${wait(1500)} return { moved, flown: b - a, after: land.stats().frames - b, first: c - b, busy: land.busy };`);
  say(r.moved && r.flown > 1 && r.after === 0 && !r.busy, `after set(): ${r.flown} frames in the flight, ${r.first} within 600 ms of rest, ${r.after} within 2.1 s`);
  r = await t.run(`land.set(4); ${wait(50)} land.sleep(true); const a = land.stats().frames; ${wait(700)} land.set(3); land.pointer(1, 1); land.lines(1, 100); land.wave(); land.focus("B"); land.sign(document.createElement("canvas"), { x: 0, y: 0, w: 10, h: 10 }); ${wait(700)} const b = land.stats().frames; land.sign(null); land.pointer(0, 0); land.sleep(false); await settle(); return { asleep: b - a, awake: land.stats().frames - b };`);
  say(r.asleep === 0 && r.awake > 0, `asleep: ${r.asleep} frames (set, pointer, lines, wave, focus and sign were called), after waking ${r.awake}`);
  r = await t.run(`const vb = [0, 0, 960, 600], out = []; land.sleep(true); await land.flyTo(vb, 500); out.push("asleep"); land.sleep(false); await land.flyBack(vb, 300); out.push("back"); const a = land.flyTo(vb, 5000); ${wait(200)} const b = land.flyBack(vb, 200); await a; out.push("broken off"); await b; out.push("back again"); const c = land.flyTo(vb, 5000); ${wait(100)} land.sleep(true); await c; out.push("sent to sleep in the flight"); land.sleep(false); await land.flyBack(vb, 1); return out;`);
  say(r.length === 5, `flights always end: ${r.join(", ")}`);
  r = await t.run(`land.focus(null); land.lines(0, 1); land.jump(3); await settle(); const a = land.project([0, 0, 0]); land.pointer(1, -1); await settle(); const b = land.project([0, 0, 0]); land.pointer(0, 0); await settle(); const c = land.project([0, 0, 0]); return [Math.hypot(a.x - b.x, a.y - b.y), Math.hypot(a.x - c.x, a.y - c.y)];`);
  say(r[0] > 0.5 && r[1] < 0.01, `pointer moves the land by ${r[0].toFixed(1)} px and back to ${r[1].toFixed(3)} px`);
  // dispose and make again on the same canvas, three times
  r = await t.run(`const out = []; for (let i = 0; i < 3; i++) { land.dispose(); land.dispose(); window.land = await start({ progress: i }); out.push(land.stats().loaded[0]); } await settle(); return { out, lost, err: document.getElementById("c").getContext("webgl2").getError() };`);
  say(r.out.join() === "hero-w,gate-w,where-w" && r.lost === 0 && r.err === 0, `dispose and make again: ${r.out.join(", ")}, GL error ${r.err}`);
  // a stage that gets another size, also zero
  r = await t.run(`land.resize(0, 0); land.resize(700, 900); land.resize(960, 600); await settle(); return document.getElementById("c").width + "x" + document.getElementById("c").height;`); say(r === "960x600", `resize: ${r}`);
  // a missing file rejects, a missing picture that is not needed at once does not
  r = await t.run(`land.dispose(); const k = async (o) => { try { const l = await start(o); l.dispose(); return "made"; } catch (e) { return "rejected: " + e.message.slice(0, 60); } }; const a = await k({ baseUrl: "/nothing/" }), f = window.fetch; window.fetch = (u, o) => (/base-|sky/.test(u) ? Promise.resolve(new Response("x", { status: 404 })) : f(u, o)); let b; try { const l = await start(); await new Promise((r) => setTimeout(r, 1500)); b = "made, loaded " + l.stats().loaded; l.dispose(); } catch (e) { b = "rejected " + e.message; } window.fetch = f; return [a, b];`);
  say(/^rejected/.test(r[0]) && /^made/.test(r[1]), `wrong folder: ${r[0]}; without ground and sky pictures: ${r[1]}`);
  // 6: lost context
  r = await t.run(`window.lost = 0; window.land = await start(); const x = document.getElementById("c").getContext("webgl2").getExtension("WEBGL_lose_context"); land.set(1); ${wait(60)} x.loseContext(); ${wait(400)} land.set(2); land.jump(1); land.focus("A"); land.wave(); land.resize(500, 500); land.project([0, null, 0]); land.pointer(1, 1); await land.flyTo([0, 0, 500, 500], 100); land.sleep(true); land.sleep(false); const c = document.createElement("canvas"); c.width = c.height = 8; land.sign(c, { x: 0, y: 0, w: 9, h: 9 }); ${wait(300)} const n = lost; land.dispose(); return n;`);
  say(r === 1, `context lost: onLost called ${r} time(s), later calls do no harm`); say(t.errors.length === 0, `errors on the page: ${t.errors.length}`); await t.b.close();
  // reduced motion
  const q = await L.open(960, 600, "set=w&reduced=1&p=0", { quiet: true }); r = await q.run(`await settle(["hero-w", "gate-w", "base-core", "base-near", "sky"]); ${wait(1200)} await settle(); const a = land.stats().frames; land.pointer(1, 1); land.wave(); ${wait(300)} const b = land.stats().frames; land.set(1); await settle(); const x = land.project([0, 0, 0]); land.jump(1); const y = land.project([0, 0, 0]); return { still: b - a, jump: Math.hypot(x.x - y.x, x.y - y.y), n: land.stats().frames - b };`);
  say(r.still === 0 && r.jump < 1e-6 && r.n < 6, `reduced motion: ${r.still} frames for pointer and wave, set() needs ${r.n} frame(s)`); if (q.errors.length) bad++; await q.b.close();
  console.log(bad ? `${bad} BAD` : "the engine rests, sleeps and ends as it should"); process.exit(bad ? 1 : 0);
})();
