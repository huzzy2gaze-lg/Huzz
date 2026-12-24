// The living light of the first screen: the clouds move, the evening waits for its pictures, the lamps come on, the button, the rest when the
// camera leaves, sleep, and the memory that is given back. At its first moment the living picture must be the still picture (poses.cjs tests the still).
const L = require("./lib.cjs"), LIGHT = ["lit", "dim", "low", "dusk", "late"];
(async () => {
  let bad = 0; const say = (ok, text) => { if (!ok) bad++; console.log(ok ? "ok  " : "BAD ", text); };
  const t = await L.open(640, 400, "set=w&p=0", { quiet: true }), { p } = t, wait = (ms) => `await new Promise((r) => setTimeout(r, ${ms}));`;
  await p.evaluate(() => { window.pix = async () => { const k = await copy(); return k.getContext("2d").getImageData(0, 0, k.width, k.height).data; }; window.until = async (f, ms = 60000) => { const t = performance.now(); while (!f()) { if (performance.now() - t > ms) throw Error("waited too long for " + f); await new Promise((r) => setTimeout(r, 40)); } return performance.now() - t; }; });
  await t.run(`await settle(["hero-w", "base-core", "base-near", "sky"]);`);
  // off: nothing moves
  let r = await t.run(`${wait(1200)} const a = land.stats().frames; ${wait(700)} return [land.stats().frames - a, land.sky, land.stats().loaded.filter((n) => /^light/.test(n)).length];`);
  say(r[0] === 0 && r[1] === "" && r[2] === 0, `off: ${r[0]} frames, ${r[2]} light pictures`);
  // on: two pictures, then the day starts; the evening waits for the other three
  r = await t.run(`land.live(true); await until(() => land.sky.startsWith("day")); const n = land.stats().loaded.filter((n) => /^light/.test(n)).length; land.light(13.9); ${wait(500)} const early = land.sky === "day" ? land.stats().light : -1; await until(() => land.sky === "day ready"); return { n, early, all: land.stats().loaded.filter((n) => /^light/.test(n)).length };`);
  say(r.n >= 2 && r.all === 5 && r.early < 14.01, `on: the day starts with ${r.n} pictures, the evening waited at ${r.early < 0 ? "(all pictures were there already)" : r.early.toFixed(2) + " s"}, then ${r.all} pictures`);
  r = await t.run(`land.light(4); ${wait(300)} const x = await pix(), a = land.stats(); ${wait(2500)} const b = land.stats(), y = await pix(); let d = 0; for (let i = 0; i < x.length; i += 4) d += Math.abs(x[i] - y[i]) > 6 ? 1 : 0; return { frames: b.frames - a.frames, time: b.light - a.light, part: (400 * d) / x.length, busy: land.busy };`);
  say(r.frames > 2 && r.time > 1.2 && r.part > 8 && !r.busy, `the clouds move: ${r.frames} frames and ${r.time.toFixed(1)} s of light in 2.5 s, ${r.part.toFixed(0)}% of the picture changed, the camera counts as still`);
  // the night comes by itself, and goes
  r = await t.run(`const mean = async () => { const x = await pix(); let s = 0; for (let i = 0; i < x.length; i += 4) s += x[i] + x[i + 1] + x[i + 2]; return s / (x.length / 4) / 3; }; const out = {}; for (const k of [4, 20, 29.5, 45, 62]) { land.light(k); const f = land.stats().frames; await until(() => land.stats().frames > f + 2); ${wait(60)} out[k] = [Math.round(await mean()), land.sky.split(" ")[0]]; } return out;`);
  say(r[4][0] > r[20][0] && r[20][0] > r[29.5][0] && r[45][0] < 0.45 * r[4][0] && r[45][1] === "night" && r[62][1] === "day", "brightness and name in the day: " + Object.entries(r).map(([k, v]) => `${k} s ${v.join(" ")}`).join(", "));
  // the button: to the night and back
  r = await t.run(`land.light(3); ${wait(300)} const a = land.turn(), t1 = await until(() => land.sky.startsWith("night")); await until(() => land.stats().light > 45.9); const f = land.stats().frames; ${wait(900)} const still = land.stats().frames - f; const b = land.turn(), t2 = await until(() => land.sky.startsWith("day")); return { a, b, t1, t2, still };`);
  say(r.a === "night" && r.b === "day" && r.t1 < 9000 && r.t2 < 9000 && r.still < 3, `the button: ${r.a} after ${(r.t1 / 1000).toFixed(1)} s, then ${r.still} frames in 0.9 s, ${r.b} after ${(r.t2 / 1000).toFixed(1)} s`);
  // the camera leaves: the still light comes back, then nothing moves
  r = await t.run(`land.light(45); ${wait(200)} land.set(0.5); await until(() => land.sky === ""); await settle(); ${wait(2200)} const a = land.stats().frames; ${wait(900)} const rest = land.stats().frames - a; land.set(0); await until(() => land.sky.startsWith("day")); return { rest, light: land.stats().light };`);
  say(r.rest === 0 && r.light < 12, `the camera leaves: ${r.rest} frames at rest there; back at the first picture it is day again (${r.light.toFixed(1)} s)`);
  // asleep, awake
  r = await t.run(`land.sleep(true); const a = land.stats().frames; ${wait(700)} const b = land.stats().frames; land.sleep(false); await until(() => land.stats().frames > b + 3); return b - a;`); say(r === 0, `asleep: ${r} frames, then the clouds move on`);
  // far away: the memory of the five pictures comes back
  r = await t.run(`land.jump(5); await settle(["B-w"]); await until(() => !land.stats().loaded.some((n) => /^light/.test(n)), 20000); land.jump(0); await until(() => land.sky === "day ready"); land.live(false); await until(() => land.sky === ""); ${wait(900)} const a = land.stats().frames; ${wait(500)} return land.stats().frames - a;`); say(r === 0, `far away the five pictures are gone, back they come again; switched off: ${r} frames`);
  r = await t.run(`land.live(true); ${wait(200)} land.dispose(); return document.getElementById("c").getContext("webgl2").getError();`); say(r === 0 && !t.errors.length, `the end in the middle of it: GL error ${r}, errors on the page: ${t.errors.length} ${t.errors[0] || ""}`);
  await t.b.close(); console.log(bad ? `${bad} BAD` : "the light lives, rests and ends as it should"); process.exit(bad ? 1 : 0);
})().catch((e) => { console.log("BAD ", e.message.slice(0, 300)); process.exit(1); });
