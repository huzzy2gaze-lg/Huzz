// The living light of the first picture (src/land.js): clouds draw over the land and carry the sunlight with them. A visitor who
// stays sees the sun go down, the street lamps come on, the night, and a new day.
// Six pictures from the camera of the first still carry the light (tools/blender/views.json, public/land/light-<name>-<w|p>.webp):
//   lit: sun everywhere   dim: the shade of a cloud everywhere   low: the last sun   dusk: no sun, no lamps   late: night with lamps
//   early: the first sun, from the other side. It loads only for a visitor who stays until the evening
// LIFE and HEAVEN in src/land-shaders.js mix them for every dot. This file has the clock, the pictures and the numbers for the shader.
import { tween, smooth, lerp } from "./land-path.js";
import { journey, aside, follow, redness } from "./land-sky.js";
import * as SH from "./land-shaders.js";
import { program, texture, picture } from "./land-gl.js";

export const ROUND = 66, EVENING = 14, LAMPS = 23.6, DARK = 25.4;                // seconds: a day with its night; the sun starts to go down; the first lamps come on while the last light is still on the hills; the blue of the night comes over the land
const BLOWN = 363;                                                                 // the wind blows since so long: at the first moment all the scheme lies in the sun, and the first shadow of a cloud comes over it after 6 seconds
const REST = 170;                                                                  // so long without a sign of the visitor, then the clouds slow down and stop (battery)
const WEST = [0.27066, -0.96267], EAST = [0.13917, 0.99027];                         // where the light of the sun goes, and where it comes up: north, east. On the first screen the glow stands where one sees the sun go down (src/land-sky.js)
const NAMES = ["lit", "dim", "low", "dusk", "late", "early"], DAY = [6.3, 5.4, 3.9], LOW = [9.5, 3.5, 1.5], FIRE = [8.2, 2.1, 0.8], ASH = [0.42, 0.42, 0.68], DUSK = [0.9, 0.5, 0.42], NIGHT = [0.16, 0.19, 0.27];
const mix3 = (a, b, t) => a.map((v, i) => lerp(v, b[i], t));

// what the light does at a moment t (0 to ROUND). At 0 and at ROUND it is the same.
// down: the one number of the sunset. The sky, its clouds, the hills and the land in the shade all get dark with it, so that no part is in the night
// while another is still in the day. Before it the last sun leaves the plain and climbs up the hills (line)
// The morning goes the other way round: the sky gets gold in the east, the first sun lies on the tops of the hills and comes down to the plain, then it is day
// day, lights: how much one sees of the cars on the roads, and of their lights (src/land-cars.js). The drivers switch them on a moment before the street lamps come on
// glow: gold and rose over the hills, between the last sun and the blue hour, and before the first sun
// ember: after the sun is gone the high clouds go grey first (lined), then the sky from the top and from the sides. The place where the sun went down stays red the longest: a low, narrow band on the hills, until the moon comes
// own: in the shade of a cloud the land keeps its own colours and its small shadows. When the sun is gone it does not: then all the light comes from the sky, without a lit side and without a shadow
// sweep: the plain lies in the shade of the hills before a visitor high in the air loses the sun. So no wall is in the sun any more when its last piece goes
// after: the bright sky where the sun went down (or will come up) still lights the land: soft, long shadows, so the land is never flat and dull under a bright sky. deep: at these moments the sky is a little darker. In the half dark neither dark nor light words are easy to read: the sky goes through it fast, and the words change in its middle (night)
export function lightAt(t) {
  const am = t > 45, low = am ? 1 - smooth(61.5, ROUND, t) : smooth(EVENING, 19.5, t), down = smooth(21.6, 27.8, t), back = smooth(54.5, 61, t), dark = down * (1 - back), sun = 1 - down + smooth(56.6, 61.4, t);
  const lamps = t < LAMPS || t > 60 ? -1 : am ? 1 - smooth(52.5, 57, t) : Math.min(1, Math.max(0, t - DARK) / 8.6);                                            // the night picture: how dark; -1: not needed, its place holds the sunny day
  const lit = lamps < 0 ? 0 : am ? 1 - smooth(55.5, 59.8, t) : Math.min(1, (t - LAMPS) / 9.4);                                                                 // the lamps: in the morning they burn until the light is there, so the land is never dark without them
  let cloud = mix3(DAY, LOW, smooth(EVENING, 19.5, t)); cloud = mix3(cloud, FIRE, smooth(19.5, 22.5, t)); cloud = mix3(cloud, ASH, smooth(23.8, 26.4, t)); cloud = mix3(cloud, NIGHT, smooth(27.5, 36, t)); cloud = mix3(cloud, DUSK, smooth(52, 56, t)); cloud = mix3(cloud, LOW, smooth(56, 60, t)); cloud = mix3(cloud, DAY, smooth(61.5, ROUND, t));
  return { low, sun, dark, lamps, lit, cloud, shade: dark, line: am ? lerp(3.4, -1.2, smooth(56.8, 61.8, t)) : -1.2, sweep: am || t < 18.2 ? 99 : lerp(24, -12, smooth(18.2, 22.2, t)), red: am ? 0 : redness(t), ember: am ? 0 : smooth(24.4, 28.2, t), lined: am ? 1 : 1 - smooth(23.8, 26.4, t), own: am ? 1 : 1 - smooth(20.6, 23.4, t), clear: (0.045 * smooth(15, 20, t) + 0.15 * smooth(18.5, 23, t)) * (am ? 1 - smooth(60.5, ROUND, t) : 1), night: t > 25.5 && t < 55.4, day: 1 - smooth(20, 25.5, t) + smooth(57.5, 61.5, t), lights: smooth(LAMPS - 1.6, LAMPS + 1.4, t) * (1 - smooth(57, 60.5, t)),
    after: am ? 0.5 * smooth(55, 58, t) * (1 - smooth(61, 63.5, t)) : 0.08 * smooth(20.5, 22, t) * (1 - smooth(22.6, 25, t)), deep: am ? 0.13 * smooth(56.8, 58.2, t) * (1 - smooth(60, 63, t)) : (0.13 * smooth(20, 23, t) + 0.17 * smooth(25.9, 27.2, t)) * (1 - smooth(28, 33, t)),
    glow: smooth(16.5, 20.5, t) * (1 - 0.45 * smooth(25.4, 28.6, t) - 0.55 * smooth(28.6, 33, t)) + 0.9 * smooth(53.8, 58.2, t) * (1 - smooth(60, 64, t)) };
}

export function makeLife({ gl, url, set, file, wake, calm, limited, onSky, onAside, more }) { // more(): one more picture is wanted now
  // onSky(what the visitor sees): "" the still picture, "day" or "night"; + " ready" when the pictures of the evening are there too. The menu and the headline change colour at the same moment
  const on = tween(0), pale = tween(0), pics = {}; const speed = tween(1); let t = 0, wind = 0, spent = 0, want = false, says = "", cloud = null, prog = null, dead = false, tired = false;
  let hold = null, way = null, k = 1;                                               // the visitor chose "day" or "night": the light goes there and stays
  let dawn = false, asked = false, east = 0;                                        // the picture of the first sun is there in time for this morning; it was asked for; the bright side of the sky: 0 west, 1 east. Without that picture the light comes back where it went
  let kept = false;                                                                 // the plan was opened in the evening or at night: the way back ends in the same light
  let room = 0;                                                                     // how far the headline has stepped aside for the sun and the moon (src/land-sky.js)
  const reset = () => { t = wind = 0; hold = null; k = 1; kept = false; };
  const have = (...k) => k.every((n) => pics[n] && pics[n].t), tries = {};
  function sky() { // the clouds: made once, on the graphics card
    if (cloud) return; prog = prog || program(gl, SH.cloudVS, SH.cloudFS); const n = 512; cloud = texture(gl, { w: n, h: n }, { mip: true, wrap: gl.REPEAT, soft: 4 }); const f = gl.createFramebuffer(), v = gl.createVertexArray();
    gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, cloud.t, 0); gl.viewport(0, 0, n, n); gl.disable(gl.DEPTH_TEST); gl.disable(gl.BLEND); gl.disable(gl.CULL_FACE); gl.bindVertexArray(v); prog.use({}); gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.bindVertexArray(null); gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.deleteFramebuffer(f); gl.deleteVertexArray(v); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, cloud.t); gl.generateMipmap(gl.TEXTURE_2D);
  }
  async function load(k) {
    pics[k] = { state: "loading" }; const lim = limited();
    try {
      const b = await picture(url(`${file(`light-${k}-${set}`)}.webp`), { signal: lim.signal, limit: gl.getParameter(gl.MAX_TEXTURE_SIZE), wait: () => calm(1500) }); await calm(900); if (dead || !pics[k]) return b.close();
      Object.assign(pics[k], texture(gl, b, { mip: true, wrap: gl.MIRRORED_REPEAT, soft: 4 }), { state: "ready" }); b.close(); if (have("lit", "dim")) sky(); wake();          // the clouds are ready before the first frame that needs them
    } catch { tries[k] = (tries[k] || 0) + 1; pics[k] = { state: "missing" }; if (tries[k] < 5) setTimeout(() => { if (!dead && pics[k] && pics[k].state === "missing") { delete pics[k]; asked = false; wake(); } }, 2000 * 2 ** tries[k]); } finally { lim.done(); }
  }
  const job = (list) => { const next = () => want && !tired && !dead && list.find((n) => !pics[n]); return next() ? () => { const k = next(); return k ? load(k) : Promise.resolve(); } : null; };
  return {
    first: () => job(["lit", "dim"]), rest: () => (have("lit", "dim") ? job(t > EVENING || hold ? ["low", "dusk", "late", "early"] : ["low", "dusk", "late"]) : null),                     // the next picture to load, or nothing
    get names() { return NAMES.filter((k) => pics[k] && pics[k].t).map((k) => `light-${k}-${set}`); }, get held() { return NAMES.some((k) => pics[k] && pics[k].t); }, get x() { return on.x; }, get sky() { return says; }, get tired() { return tired; }, get pale() { return pale.x; }, get time() { return t; }, get dark() { return on.x * lightAt(t).dark; }, get room() { return room; }, get drive() { const q = lightAt(t); return { clock: wind, day: q.day, lights: q.lights, dark: q.dark }; }, get kept() { return kept ? lightAt(t).dark : 0; },   // kept: how dark will it be at the end of the way back?
    leave() { kept = kept || (on.x > 0 && (t > EVENING || k < 1 || !!hold)); },     // a flight to the plan starts here
    want(v) { if (want !== v) { want = v; this.poke(); wake(); } },
    poke() { spent = 0; if (!speed.goal) speed.to(1, 900); },                      // the visitor is still here
    turn() { // the button: from day to night, or back
      hold = (hold || says.split(" ")[0]) === "night" ? "day" : "night"; way = hold === "night" ? journey(t > 59 ? t - ROUND : t, 46, true) : journey(t, t > 40 ? ROUND : Math.min(t, 10)); k = 0; this.poke(); wake(); return hold;
    },
    tire() { tired = true; wake(); },                                              // this device is too slow for it
    go(v) { wind += v - t; t = v; dawn = t > 40 && have("early"); east = +(dawn && t < 62); wake(); },               // to another moment of the day
    step(dt, here, back = 0, away = false) { // here: the camera rests at the first picture. back: so many ms until it is there again. away: it is at another picture of the page. True: another frame is needed
      const home = here || (kept && back > 0 && back < 900), goal = want && !tired && home && have("lit", "dim") ? 1 : 0, dark = have("low", "dusk", "late"); if (on.goal !== goal) on.to(goal, goal ? (kept && back ? back : 1400) : 600);
      let moves = on.step(dt); if (goal) moves = speed.step(dt) || speed.x > 0 || moves;
      if (goal && hold && k < 1) { if (hold === "day" || dark) { k = Math.min(1, k + dt / way.s); t = (way.at(k) + ROUND) % ROUND; wind += dt; } moves = true; }
      else if (goal && hold === "night") { spent += dt; if (spent > REST && speed.goal) speed.to(0, 3000); } // the night stays, the cars go on
      else if (goal) { const d = dt * speed.x; spent += dt; if (!hold) { t += d; if (t > EVENING && t < 40 && !dark) t = EVENING; if (t >= ROUND) t -= ROUND; } if (spent > REST && speed.goal && t > 3 && t < EVENING) speed.to(0, 3000); } // the evening waits for its pictures
      if (goal) wind += dt * speed.x;
      if (t < 34) dawn = false; else if (t < 56) dawn = have("early");              // later than that it would jump into the light of the morning
      { const e = +(dawn && t < 62); if (e !== east) { east = e ? Math.min(1, east + dt / 3) : Math.max(0, east - dt / 3); moves = true; } } // it goes over in the dark, when nobody sees it
      if (goal && dark && t > EVENING && !asked && !pics.early) { asked = true; more && more(); }
      if (!on.x && !goal && (!kept || away)) reset(); if (here && on.x === 1) kept = false;
      { const r = follow(room, goal ? aside(t) : kept ? room : 0, dt); if (r !== room) { room = r; moves = true; onAside && onAside(room); } } // it keeps its place while the plan is open
      const l = lightAt(t), night = goal && l.night ? 1 : 0, now = !goal ? "" : (night ? "night" : "day") + (dark ? " ready" : ""); if (now !== says) { says = now; if (pale.goal !== night) pale.to(night, goal ? 220 : 450); onSky && onSky(now); } // the headline changes at once, when the sky behind it is half dark: on a slow way it takes the colour of the sky
      return pale.step(dt) || moves;
    },
    values(orb) { // for the shader. orb: the sun and the moon as this frame sees them (sight() in src/land.js), or nothing
      if (!cloud) sky(); const q = lightAt(t), west = (orb && orb.west) || WEST, T = (k, or) => (have(k) ? pics[k].t : pics[or].t);
      return { tS0: T("dim", "dim"), tS1: T("dusk", "dim"), tU0: q.lamps >= 0 ? T("late", "lit") : T("lit", "lit"), tU1: dawn ? pics.early.t : T("low", "lit"), tCloud: cloud.t, uLife: [on.x, q.shade, q.low, q.sun], uWind: [(BLOWN + wind) * 0.17, (BLOWN + wind) * 0.52, wind * 0.018, wind * 0.055], uLamp: [q.line, q.lamps, q.dark, -q.clear], uLit: t > 45 ? -q.lit : q.lit, uSide: [...west.map((v, i) => lerp(v, EAST[i], east)), orb ? east : 1], uSun: orb ? orb.uSun : [0, 0, 0, 0], uMoon: orb ? orb.uMoon : [0, 0, 0, 0], uOrb: orb ? orb.uOrb : [1, 1, 0, 0], uDot: orb ? orb.uDot : 1, uCloud: [...q.cloud, q.glow], uSoft: [q.after, q.deep, orb ? orb.back : 0, q.sweep], uEve: [q.red, q.ember, q.lined, q.own], uFree: orb ? orb.free : 1 };
    },
    free() { for (const k in pics) if (pics[k].t || pics[k].state === "ready") { gl.deleteTexture(pics[k].t); delete pics[k]; } on.set(0); asked = dawn = false; east = 0; reset(); },                                              // the camera is far away: give the memory back
    dispose() { dead = true; for (const k in pics) if (pics[k].t) gl.deleteTexture(pics[k].t); if (cloud) gl.deleteTexture(cloud.t); if (prog) gl.deleteProgram(prog.p); },
  };
}
