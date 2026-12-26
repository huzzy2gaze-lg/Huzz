// The live land of the home page: pictures of the real land (made in Blender Cycles) lie on light, live geometry.
// At a pose the canvas shows exactly the picture. Between two poses the camera flies through real 3D and the shader goes
// from one picture to the next. The page uses only makeLand(); what the functions do stands next to them.
// The files come from tools/blender/web_data.py (public/land). Tests: tests/land/. Colours and air: src/land-shaders.js.
import { pose, between, rise, visit, above, MID, eye, matrix, shift, coverTan, spring, tween, bezier, clamp, smooth, lerp, turn } from "./land-path.js";
import { M, unzip, readHeights, heightAt, terrainMesh, readHouses, boxMesh, planMap, inside, plotEdges, lineBuffer, ribbon, rimOf, soften, blockMask } from "./land-data.js";
import { points } from "./rims.js";
import * as SH from "./land-shaders.js";
import { program, mesh, texture, picture } from "./land-gl.js";
import { makeLife } from "./land-life.js";
import { makeCars } from "./land-cars.js";
import { orbs, place, ridge, words as moved } from "./land-sky.js";

const { min, max, floor, ceil, round, abs, log2, hypot } = Math;
const GATE = [-3.862, -3.898], FAR = 150, NEAR = 0.05, FADE = 300;                  // NEAR: near plane of the depth maps (also in the shader)
const HAZE = { "where-w": 0.72, "where-p": 0.5, "plan-w": 0.55, "plan-p": 0.55 };     // these stills were made with thinner air (land.json `haze` wins). A wrong number shows between two places: black land far away
const EASE = bezier(0.55, 0, 0.28, 1), WHEN = bezier(0, 0.55, 1, 0.28), hex = (c) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16) / 255);

export async function makeLand(o) {
  if (typeof DecompressionStream === "undefined") throw new Error("this browser cannot unpack the land");
  const { canvas } = o, set = o.set === "p" ? "p" : "w", path = o.path || ["hero", "gate", "where", "plan", "A", "B", "C", "night"], reduced = !!o.reduced, last = path.length - 1;
  const small = set === "p" || (matchMedia("(pointer: coarse)").matches && min(innerWidth, innerHeight) < 600); // a phone: smaller files, fewer pictures in memory
  // dots for each css px. When the page rests, a phone gets exactly the dots of its pictures (900 x 2068): then each dot of the picture lies on one dot of the canvas and stays sharp. While the page moves it gets fewer
  const most = (w, h) => (!small ? 2 : min(w, h) >= 600 ? 1.75 : set === "p" ? max(2, min(2.5, 900 / w, 2068 / h)) : 2.3), best = (d, w = innerWidth, h = innerHeight) => min(d || window.devicePixelRatio || 1, most(w, h)), quick = (f) => (small ? min(f, 1.75) : f);
  const url = (f) => (o.baseUrl || "land/") + f + (o.version ? "?v=" + o.version : ""), fine = !!o.fine && set === "w", named = (n) => (fine ? n.replace(/-w$/, "-x") : n); // fine: the same pictures with more dots, for a laptop with a fine screen
  const gl = canvas.getContext("webgl2", { alpha: false, antialias: small || best() < 2, depth: true, stencil: false, powerPreference: "high-performance", preserveDrawingBuffer: false, failIfMajorPerformanceCaveat: !!o.strict }); // strict (real visitors): no 3D without a graphics card
  if (!gl || gl.isContextLost()) throw new Error("no WebGL2");
  const stop = new AbortController(), trash = [];                                  // trash: what dispose() has to free
  const P = Object.fromEntries(["ground", "house", "sky", "sign", "line", "ribbon", "groundDepth", "houseDepth", "diff"].map((k) => [k, program(gl, SH[(k === "diff" ? "sky" : k) + "VS"], (o.debug ? (s) => s.replace("precision", "#define SHOW\nprecision") : (s) => s)(SH[k.endsWith("Depth") ? "depthFS" : k + "FS"]))]));       // debug (tests only): shows which source each dot uses

  // ---- the state
  const S = { w: 0, h: 0, dpr: 1, top: 1, dead: false, asleep: false, lost: false, dirty: true, frames: 0, moving: false, drop: o.drop || null, side: o.side || null };
  const way = spring(0.12), px = spring(0.22), py = spring(0.22), lines = tween(0), areas = tween(0), wave = { t: -1, r: 0 }, road = { draw: tween(0), on: tween(0) };
  const fly = { f: 0, a: null, vb: null, via: null, from: 0, to: 0, t: 1, ms: 1, flat: 0, off: 0, air: 0, late: 0, soon: 0, fade: 0.36, eve: 0.3, low: 0, side: 0, done: null };
  let J, tiles = [], ground, houses, box, homes, stills = [], poses = [], map = null, geo = null, plan = null, sign = null, words = null, heaven = null, spot = null, low = 0, strip = null, cars = null, now = null, raf = 0, clock = 0, slow = [], calls = 0, tris = 0;
  const have = { core: tween(0), near: tween(0), far: tween(0), sky: tween(0) }, pics = {}, blank = texture(gl, { w: 1, h: 1 }).t; trash.push(() => gl.deleteTexture(blank));
  const groundAt = (x, z) => heightAt(tiles, x, z);
  const life = makeLife({ gl, url: (f) => url(f), set, file: named, wake: () => wake(), calm: (ms) => calm(ms), limited: () => limited(), onSky: (v) => o.onSky && o.onSky(v), onAside: () => o.onAside && o.onAside(land.aside), more: () => feed() }); // clouds, sunlight, evening and night on the first picture
  const NOLIFE = { tS0: blank, tS1: blank, tU0: blank, tU1: blank, tCloud: blank, uLife: [0, 0, 0, 0], uWind: [0, 0, 0, 0], uLamp: [0, -1, 0, 0], uLit: 0, uSide: [0, 0, 1], uSun: [0, 0, 0, 0], uMoon: [0, 0, 0, 0], uOrb: [1, 1, 0, 0], uDot: 1, uCloud: [0, 0, 0, 0], uSoft: [0, 0, 0, 99], uEve: [0, 0, 0, 1], uFree: 1 };

  // ---- the files
  const file = async (f) => { const r = await fetch(url(f), { signal: stop.signal, priority: "high" }); if (!r.ok || /html/.test(r.headers.get("content-type"))) throw new Error("no file " + f); return r; };
  const tries = {}, again = (k, clear) => { tries[k] = (tries[k] || 0) + 1; if (tries[k] > 8 || stop.signal.aborted) return; setTimeout(() => { if (S.dead) return; clear(); feed(); }, min(30000, 1000 * 2 ** tries[k])); }; // the network was away for a moment: try again, with longer and longer pauses
  const limited = () => { const c = new AbortController(), end = () => c.abort(), t = setTimeout(end, 90000); stop.signal.addEventListener("abort", end, { once: true }); return { signal: c.signal, done: () => { clearTimeout(t); stop.signal.removeEventListener("abort", end); } }; }; // a download that hangs does not block the next one for ever
  const loadStill = async (s, first) => {
    if (s.state) return; s.state = "loading"; const lim = limited();
    try {
      const b = await picture(url(`shot-${named(s.name)}.webp`), { signal: lim.signal, priority: first ? "high" : "auto", limit: gl.getParameter(gl.MAX_TEXTURE_SIZE), wait: first ? null : () => calm(needed(s) ? 400 : 1500) });
      if (!first) await calm(needed(s) ? 0 : 900); if (S.dead) return b.close(); room(s);
      const t = texture(gl, b, { mip: true, wrap: gl.MIRRORED_REPEAT, soft: 4 }); b.close(); Object.assign(s, t, { state: "ready" }); s.on.set(0); first ? s.on.set(1) : s.on.to(1, reduced ? 0 : FADE); wake();
    } catch (e) { s.state = first || stop.signal.aborted ? "" : "missing"; if (first) throw e; again(s.name, () => { if (s.state === "missing") s.state = ""; }); } finally { lim.done(); }
  };
  const loadBase = async (k) => {
    if (pics[k]) return; pics[k] = { state: "loading" }; const lim = limited();
    try {
      const b = await picture(url(k === "sky" ? "sky.webp" : `base-${k}${small ? "-s" : ""}.webp`), { signal: lim.signal, limit: small ? 2048 : 4096, wait: () => calm(1500) }); await calm(900); if (S.dead) return b.close();
      Object.assign(pics[k], texture(gl, b, { mip: k !== "sky", soft: k === "sky" ? 1 : 4 }), { state: "ready" }); b.close(); have[k].to(1, FADE); for (const a of pool) a.soft = null; wake();
    } catch { pics[k].state = "missing"; again(k, () => { if (pics[k] && pics[k].state === "missing") delete pics[k]; }); } finally { lim.done(); }
  };
  const calm = async (ms) => { const t = performance.now(); while (S.moving && !S.dead && performance.now() - t < ms) await new Promise((r) => setTimeout(r, 60)); }; // big pictures go to the graphics card while the camera rests
  const needed = (s) => abs(s.i - way.x) < 1 || abs(s.i - way.goal) < 1;
  const places = () => (small ? (life.held ? 3 : 4) : fine ? 5 : 7);                // so many stills are in the memory at one time: 4 on a phone (3 beside the pictures of the living light), 7 on a laptop (5 large ones)
  const wanted = () => { const g = way.goal, i = round(g); return [...new Set([floor(g), ceil(g), i + 1, i - 1, i + 2])].filter((k) => stills[k]).slice(0, places()); }; // best first, and never more than there is place for: one more would push another one out, which would be wanted again, and so on without an end
  function room(s) { // no place left: first the ones that nobody wants now, then the one farthest away
    const on = stills.filter((q) => q.state === "ready"), w = wanted(); if (on.length < places()) return;
    const q = on.sort((a, b) => w.includes(a.i) - w.includes(b.i) || abs(b.i - way.goal) - abs(a.i - way.goal)).find((q) => q !== s && !needed(q)); if (!q) return; gl.deleteTexture(q.t); q.t = null; q.state = ""; q.on.set(0); for (const a of pool) if (a.of === q) a.of = null;
  }
  let jobs = 0;
  function feed() { // what comes next, best first; two at a time
    if (S.dead || !ground) return; if (life.held && way.goal > (small ? 1.6 : 3.4)) life.free();
    const i = round(way.goal), w = wanted(), q = (k) => w.includes(k) && !stills[k].state && (() => loadStill(stills[k]));
    const near0 = way.goal < 0.5, list = [q(floor(way.goal)), q(ceil(way.goal)), q(i + 1), !pics.core && (() => loadBase("core")), near0 && life.first(), near0 && life.first(), J.sky && !pics.sky && (() => loadBase("sky")), !pics.near && (() => loadBase("near")), q(i - 1), J.ortho.far && !pics.far && (() => loadBase("far")), !navigator.connection?.saveData && q(i + 2), near0 && life.rest()].filter(Boolean);
    while (jobs < 2 && list.length) { jobs++; list.shift()().finally(() => { jobs--; feed(); }); }
  }

  // ---- what a still could see: a depth map from its camera, and the base as its camera sees it (small, for the soft colour correction)
  const pool = [0, 1, 2].map(() => ({ of: null, used: 0, depth: null, soft: null }));
  function aux(s) {
    let a = pool.find((q) => q.of === s); if (!a) { a = pool.slice().sort((m, n) => m.used - n.used)[0]; a.of = s; a.depth = a.soft = null; } a.used = S.frames;
    if (!a.t) {
      const v = s.v, r = v.tx / v.ty, area = small ? 7e5 : 1.1e6; a.w = round(Math.sqrt(area * r)); a.h = round(a.w / r); a.t = texture(gl, { w: a.w, h: a.h, format: gl.DEPTH_COMPONENT24 }).t; a.f = gl.createFramebuffer();
      gl.bindFramebuffer(gl.FRAMEBUFFER, a.f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, a.t, 0); gl.drawBuffers([gl.NONE]); gl.readBuffer(gl.NONE);
      a.vw = r > 1 ? 256 : round(256 * r); a.vh = round(a.vw / r); a.v = texture(gl, { w: a.vw, h: a.vh }, { mip: true }).t; a.d = texture(gl, { w: a.vw, h: a.vh * 2 }, { mip: true }).t; a.g = gl.createFramebuffer(); a.e = gl.createFramebuffer(); a.r = gl.createRenderbuffer(); gl.bindRenderbuffer(gl.RENDERBUFFER, a.r); gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT24, a.vw, a.vh);
      gl.bindFramebuffer(gl.FRAMEBUFFER, a.g); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, a.v, 0); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, a.r);
      gl.bindFramebuffer(gl.FRAMEBUFFER, a.e); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, a.d, 0);
      trash.push(() => { gl.deleteFramebuffer(a.f); gl.deleteFramebuffer(a.g); gl.deleteFramebuffer(a.e); gl.deleteRenderbuffer(a.r); gl.deleteTexture(a.t); gl.deleteTexture(a.v); gl.deleteTexture(a.d); });
    }
    solid();
    if (!a.depth) {
      gl.bindFramebuffer(gl.FRAMEBUFFER, a.f); gl.viewport(0, 0, a.w, a.h); gl.clear(gl.DEPTH_BUFFER_BIT);
      P.groundDepth.use({ uVP: s.m }); drawGround(); P.houseDepth.use({ uVP: s.m }); drawHouses(); a.depth = true;
    }
    if (!a.soft && !s.night) {
      gl.bindFramebuffer(gl.FRAMEBUFFER, a.g); gl.viewport(0, 0, a.vw, a.vh); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      scene({ vp: s.m, eye: s.eye, tx: s.v.tx, ty: s.v.ty, hz: [s.haze, 0, 0], A: null, B: null, mix: [0, 0, 0, 0], flat: 0, focus: 0, gain: 1, full: true }); const mips = (t) => { gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, t); gl.generateMipmap(gl.TEXTURE_2D); }; mips(a.v);
      gl.bindFramebuffer(gl.FRAMEBUFFER, a.e); gl.viewport(0, 0, a.vw, a.vh * 2); gl.disable(gl.DEPTH_TEST); gl.bindVertexArray(empty); P.diff.use({ tT: s.t, tV: a.v, uLod: log2(s.w / a.vw) }); gl.drawArrays(gl.TRIANGLES, 0, 3); gl.enable(gl.DEPTH_TEST); mips(a.d); a.soft = true;
    }
    return a;
  }

  // ---- drawing
  const solid = () => { gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL); gl.depthMask(true); gl.disable(gl.BLEND); gl.clearColor(0, 0, 0, 1); };
  const count = (n) => { calls++; tris += n / 3; };
  const drawGround = () => { gl.enable(gl.CULL_FACE); gl.bindVertexArray(ground.vao); gl.drawElements(gl.TRIANGLES, ground.n, ground.type, 0); count(ground.n); };
  const drawHouses = () => { gl.enable(gl.CULL_FACE); gl.bindVertexArray(homes.vao); gl.drawElementsInstanced(gl.TRIANGLES, homes.n, homes.type, 0, houses.n); count(homes.n * houses.n); };
  const tex = (p) => (p && p.t ? p.t : blank), rect = (r) => (r ? [r[0], r[2], 1 / (r[1] - r[0]), 1 / (r[3] - r[2])] : [0, 0, 1, 1]);
  function scene(c) { // land, houses, sky for one camera. c.A, c.B: the stills in use. c.full: the ground pictures as they are at the end of their fade (the colour correction is measured once, when they arrive)
    const { A, B } = c, shows = (k) => (c.full ? (pics[k] && pics[k].state === "ready" ? 1 : 0) : have[k].x), K = (s, hold) => (s ? [(s.w / (2 * s.v.tx)) / ((S.h * S.dpr) / (2 * s.ty)), hold, log2(s.w / s.a.vw) + 1.5] : [1, 0, 0]), F = foci.map((q) => (c.focus ? q.x : 0)), sum = min(1, F.reduce((a, b) => a + b, 0));
    const u = {
      uVP: c.vp, uCam: c.eye.pos, uCA: A ? A.eye.pos : c.eye.pos, uCB: B ? B.eye.pos : c.eye.pos, uHz: c.hz, uFlat: c.flat, uMix: c.mix, uGain: c.gain, uFocal: pool[0].h ? pool[0].h / (2 * stills[0].v.ty) : 800,
      tA: tex(A), tB: tex(B), dA: A ? A.a.t : blank, dB: B ? B.a.t : blank, vA: A ? A.a.d : blank, vB: B ? B.a.d : blank, uMA: A ? A.m : c.vp, uMB: B ? B.m : c.vp, uKA: K(A, c.ha), uKB: K(B, c.hb),
      tCore: tex(pics.core), tNear: tex(pics.near), tFar: tex(pics.far), uRc: rect(J.ortho.core), uRn: rect(J.ortho.near), uRf: rect(J.ortho.far), uHave: ["core", "near", "far"].map(shows),
      tMask: plan ? plan.mask : blank, uPlan: plan ? plan.rect : [0, 0, 1, 1], uFocus: [sum, 0.42], uF0: F.slice(0, 3), uF1: F.slice(3, 6), uF2: F.slice(6, 9), uMist: c.mist || [0, 0, 0, 0], ...(c.life || NOLIFE),
    };
    P.house.use(u); drawHouses(); P.ground.use(u); drawGround();
    const { r, u: up, f } = c.eye, d = [r[0] * c.tx, r[1] * c.tx, r[2] * c.tx, up[0] * c.ty, up[1] * c.ty, up[2] * c.ty, ...f.map((v, i) => v + up[i] * c.ty * (c.low || 0) - r[i] * c.tx * (c.side || 0))], e = (J.sky || [-3, 62]).map((q) => (q * Math.PI) / 180);
    gl.disable(gl.CULL_FACE); gl.bindVertexArray(empty); P.sky.use({ ...u, uDir: d, tSky: tex(pics.sky), uSky: [e[0], e[1] - e[0], shows("sky")] }); gl.drawArrays(gl.TRIANGLES, 0, 3); count(3);
  }
  const empty = gl.createVertexArray(), foci = Array.from({ length: 9 }, () => tween(0)), rims = Array.from({ length: 9 }, () => ({ draw: tween(0), on: tween(0), col: hex("#E58AA0") })); trash.push(() => gl.deleteVertexArray(empty));

  function view(go, goal, via) { // the camera at this place of the page, and go (0 to 1) of the way to the goal on the plan. via: the whole block, on the way to a plot
    const p = clamp(way.x, 0, last), i = min(floor(p), last), t = p - i, a = poses[i], b = poses[min(i + 1, last)]; let c = between(a, b, t); const still = 1 - smooth(0, 0.3, go), own = fly.a ? fly.low : (low * 2) / S.h + (c.low || 0), aside = fly.a ? fly.side : c.side || 0;
    if (!reduced && (px.x || py.x) && still > 0) { const e = eye(c), k = c.dist * 0.012 * still, l = min(1, 1 / (hypot(px.x, py.x) || 1)); const x = px.x * k * l, y = -py.x * k * l * 0.7; c = shift(c, e.r[0] * x + e.u[0] * y, e.r[1] * x + e.u[1] * y, e.r[2] * x + e.u[2] * y); }
    let flat = 0, off = 0; const u = WHEN(go);                                     // u: the part of the time (EASE makes go from it)
    if (go > 0 || fly.a) { const end = above(goal, S.w, S.h); c = via ? visit(fly.a || c, above(via, S.w, S.h), end, u) : rise(fly.a || c, end, go, u); flat = lerp(fly.flat, 1, via ? smooth(0.26, MID, u) : smooth(0.42, 0.8, go)); off = lerp(fly.off, 1, smooth(0.05 * (1 - fly.late), fly.fade, u)); } // off: the picture of this place was made for one direction, so it fades out while the camera turns
    const keep = 1 - smooth(0, via ? MID : 0.5, u); return through(c, { p, i, t, flat, off, low: own * keep, side: aside * keep });
  }
  const look = () => (now = view(fly.f, fly.vb, fly.via));                        // the camera of this moment
  const light = () => lerp(fly.air, 1, max(lerp(fly.via ? min(1, fly.f * 1.6) : fly.f, min(1, 2 * WHEN(fly.f)), fly.soon), fly.late * 0.46 * (fly.eve && smooth(0.04, fly.eve, WHEN(fly.f))))); // the light of the plan, 0 to 1. soon: on the way to the plan it comes at the start, while the page fades away and the camera is still slow. A new flight in the middle of the way back begins with the light of that moment
  const late = () => (stills[min(last, round(way.x))].night ? 1 : way.x < 0.5 ? life.dark : 0); // is it night at this place of the page? Then the day comes at the start of the flight
  function through(c, q) { // the camera with everything that the drawing needs. q.low, q.side: the picture stands lower, or more to the right, on the screen (in half heights and half widths); the camera itself does not turn
    let e = eye(c); const floor_ = groundAt(e.pos[0], e.pos[2]) * (1 - q.flat) + 0.05; if (e.pos[1] < floor_) { c = shift(c, 0, floor_ - e.pos[1], 0); e = eye(c); }
    const up = max(0.05, e.pos[1] - groundAt(e.pos[0], e.pos[2]) * (1 - q.flat)), near = clamp(up * 0.3, 0.02, 1), far = FAR, tx = (c.ty * S.w) / S.h, vp = matrix(e, tx, c.ty, near, far);
    if (q.low || q.side) for (let k = 0; k < 16; k += 4) { vp[k] += (q.side || 0) * vp[k + 3]; vp[k + 1] -= (q.low || 0) * vp[k + 3]; }
    return { ...q, c, eye: e, tx, ty: c.ty, near, far, vp };
  }
  const held = () => { // the picture in the upper window while the next one is already open below it: the camera at rest
    if (!strip || fly.f > 0 || fly.a || fly.t < 1) return null; if (strip.n) return strip.n;
    const p = clamp(strip.p, 0, last), i = min(floor(p), last); const c = between(poses[i], poses[min(i + 1, last)], p - i); return (strip.n = through(c, { p, i, t: p - i, flat: 0, off: 0, low: c.low || 0, side: c.side || 0 }));
  };
  // the sun and the moon: a place on the first screen -> a direction in the world -> the dots where this frame sees it
  function where() { // what the evening needs on this screen (src/land-sky.js); worked out once for a size
    if (!heaven) return null; const side = (S.side && S.side[0]) || 0, drop = (S.drop && S.drop[0]) || 0, key = [set, S.w, S.h, side, drop].join(); if (!spot || spot.key !== key) spot = { ...place({ ...heaven, set, w: S.w, h: S.h, side, drop }), key }; return spot;
  }
  function sight(n) {
    const s = where(); if (!s || !poses[0]) return null; const c = poses[0], e = eye(c), dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], W = canvas.width, H = canvas.height, tx = (c.ty * S.w) / S.h, q = orbs(life.time, s);
    const aim = (x, y) => { const X = (2 * x) / S.w - 1 - (c.side || 0), Y = 1 - (2 * y) / S.h + (c.low || 0), d = e.f.map((v, i) => v + e.r[i] * tx * X + e.u[i] * c.ty * Y), l = hypot(...d); return d.map((v) => v / l); };
    const at = (o) => { const d = aim(o.x, o.up), z = dot(d, n.eye.f); return z < 0.05 ? [0, 0, 0, 0] : [W * (0.5 + 0.5 * (dot(d, n.eye.r) / (z * n.tx) + (n.side || 0))), H * (0.5 + 0.5 * (dot(d, n.eye.u) / (z * n.ty) - (n.low || 0))), o.on, o.deep]; }, k = H / S.h;
    const w = aim(s.gap, ridge(set, s.c, s.gap)), l = hypot(w[0], w[2]); return { uSun: at(q.sun), uMoon: heaven.disc ? at(q.moon) : [-1e5, -1e5, q.moon.on, q.moon.deep], uOrb: [q.sun.r * k * heaven.disc || 1e-3, q.moon.r * k * heaven.disc || 1e-3, (q.sun.y - q.sun.up) * k, (q.moon.y - q.moon.up) * k], uDot: (2 * n.ty) / H, back: q.sun.back, free: q.sun.free, west: [w[0] / l, w[2] / l] };
  }
  function draw() {
    calls = tris = 0; const n = look(), up = held();
    if (up) { paint(up, 0, strip.y); paint(n, strip.y, S.h); } else paint(n);
    S.frames++;
  }
  function paint(n, y0 = 0, y1 = S.h) { // one camera; y0, y1: the part of the screen that it fills
    const W = canvas.width, H = canvas.height, part = y0 > 0 || y1 < S.h, ready = (s) => s && s.state === "ready" && n.off < 1;
    let A = stills[n.i], B = stills[n.i + 1];
    let oa = ready(A) ? A.on.x : 0, ob = ready(B) ? B.on.x : 0; if (n.t < 1e-4 && oa >= 1) ob = 0; if (n.t > 1 - 1e-4 && ob >= 1) oa = 0; // at a pose one still is enough
    if (B && B.night && n.t <= 0.25) ob = 0;                                       // the night still comes with the dusk, not before
    A = oa > 0 ? A : null; B = ob > 0 ? B : null; if (A) A.a = aux(A); if (B) B.a = aux(B);
    const h0 = stills[n.i].haze, h1 = (stills[n.i + 1] || stills[n.i]).haze, hz = h0 * (h1 / h0) ** (h1 > h0 ? 1 - (1 - n.t) ** 4 : n.t) * (1 - n.off * 0.6), // from thin to full air the haze comes back early: the far land, which no still shows here, stays soft
      free = 1 - smooth(0, 0.12, fly.f);
    const lit = fly.f > 0 ? light() : 0, day = smooth(0.08, 0.46, lit), night = stills[n.i].night ? (A ? 2 : 1) : stills[n.i + 1] && stills[n.i + 1].night ? smooth(0.25, 0.75, n.t) : 0; // without the night still: the blue evening of the live land, never black
    const living = A && A.i === 0 && life.x > 0 && life.values(sight(n));                  // first of all: the first time it draws the clouds into a picture of its own, and that changes the state of the graphics card
    solid(); gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, W, H); if (part) { const a = round(y0 * S.dpr), b = round(y1 * S.dpr); gl.enable(gl.SCISSOR_TEST); gl.scissor(0, H - b, W, b - a); } gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    scene({ ...n, hz: [hz, A ? A.haze : hz, B ? B.haze : hz], A, B, mix: [n.t, oa * (1 - n.off), ob * (1 - n.off), night], ha: (1 - smooth(0, 0.08, n.t)) * free, hb: smooth(0.92, 1, n.t) * free, focus: 1, gain: 1 + 0.5 * n.off, mist: [...(night > 0.5 ? [lerp(0.2, 0.38, day), lerp(0.24, 0.38, day), lerp(0.2, 0.26, day)] : [0.38, 0.38, 0.26]), lit], life: living });
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.depthMask(false);
    if (sign && sign.r && fly.f < 0.22) { const { pad, cut } = sign.r, { q, up } = moved(where(), life.room) || { q: 1, up: 0 }, x = sign.r.x + pad * (1 - q), y = sign.r.y + pad * (1 - q) - up, w = sign.r.w * q, h = sign.r.h * q, X = (v) => (v / S.w) * 2 - 1, Y = (v) => 1 - (v / S.h) * 2; gl.bindVertexArray(empty); P.sign.use({ tS: sign.t, uR: [X(x), Y(y), X(x + w), Y(y + h)], uOn: 1 - smooth(0.02, 0.2, fly.f), uPale: life.pale, uCut: cut ? [canvas.height - cut[0] * S.dpr, cut[1] * S.dpr] : [0, 0] }); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); count(6); }
    const line = { uVP: n.vp, uView: [S.w, S.h, S.dpr], uFlat: n.flat, uScale: S.h / 2 / n.ty, uZ: [(n.far + n.near) / (n.far - n.near), (-2 * n.far * n.near) / (n.far - n.near)], uEdge: words ? [...words, 1 - smooth(0, 0.15, fly.f)] : [0, 1, 0] };
    if (cars && n.i === 0 && life.x > 0 && free > 0) count(cars.draw({ ...life.values(), uVP: n.vp, uZ: line.uZ, uPx: [H / 2 / n.ty, 0.8 * S.dpr, W / 2, H / 2] }, n.eye.pos, life.drive, life.x * free * (1 - smooth(0, 0.2, n.t))));
    if (plan && plan.lines && (lines.x > 0.004 || wave.t >= 0 || foci.some((q) => q.x > 0.004))) {
      gl.bindVertexArray(plan.lines.vao); P.line.use({ ...line, uGo: smooth(0.1, 0.42, fly.f), uLines: lines.x, uWave: [wave.r, wave.t >= 0 ? 1 - smooth(0.7, 1, wave.t) : 0], uB: Float32Array.from(foci, (q) => q.x) }); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, plan.count); count(6 * plan.count);
    }
    if (road.mesh && road.on.x > 0.004) rope(road.mesh, line, 1.35, 9, hex("#F0C96A"), road.draw.x, road.on.x);
    if (plan && areas.x > 0.004) (plan.net.length ? plan.net : plan.rims.flat()).forEach((m) => rope(m, line, 0.7, 0, hex("#EAF1EE"), 1, areas.x * 0.8));
    if (plan) rims.forEach((q, k) => { if (q.on.x > 0.004 && plan.rims[k]) plan.rims[k].forEach((m) => rope(m, line, 1.125, 9, q.col, q.draw.x, q.on.x)); });
    gl.bindVertexArray(null); if (part) gl.disable(gl.SCISSOR_TEST);
  }
  const rope = (m, line, half, glow, uCol, how, on) => { gl.bindVertexArray(m.vao); for (const g of glow ? [glow, 0] : [0]) { P.ribbon.use({ ...line, uW: [half, g], uCol, uDraw: [how, on] }); gl.drawArrays(gl.TRIANGLE_STRIP, 0, m.count); count(3 * m.count); } };
  const ropeMesh = (r) => { const m = mesh(gl, r.data, null, [[0, 3, gl.FLOAT, false, 16, 0], [1, 4, gl.FLOAT, false, 16, 32], [2, 3, gl.FLOAT, false, 16, 64]]); m.count = r.n * 2; return m; };

  // ---- the clock: a frame is drawn only when something moves or changed
  const everything = () => [lines, areas, road.draw, road.on, ...Object.values(have), ...foci, ...rims.flatMap((r) => [r.draw, r.on]), ...stills.map((s) => s.on)];
  function wake() { S.dirty = true; if (!raf && !S.asleep && !S.dead && ground) raf = requestAnimationFrame(tick); }
  function tick(t) {
    raf = 0; if (S.dead || S.asleep) return; if (o.before) { o.before(); if (S.dead || S.asleep) return; } // the page first tells where it is: the picture and the page move in the same frame
    if (S.dirty) quiet = false; const gap = clock ? t - clock : 0; if (quiet && gap > 0 && gap < 24) { raf = requestAnimationFrame(tick); return; } // for the light alone 30 frames in a second are enough
    long = gap > 1000 ? long + 1 : 0; if (o.strict && long > 3) return fail(new Error("too slow")); // each frame needs more than a second: here only the still pictures help
    const dt = clock ? clamp(gap / 1000, 0, o.step || 0.05) : 1 / 60; // step: longest step of time in one frame (the tests use a long one)
    clock = t; let go = false;
    for (const s of [way, px, py]) go = s.step(dt) || go; const travel = go; for (const s of everything()) go = s.step(dt) || go;
    if (wave.t >= 0) { wave.t += dt / 2.6; wave.r = -0.4 + (plan ? plan.far + 3.4 : 12) * (0.35 * wave.t + 0.65 * wave.t * wave.t * (3 - 2 * wave.t)); if (wave.t >= 1) wave.t = -1; go = true; }
    if (fly.t < 1) { fly.t = min(1, fly.t + (dt * 1000) / fly.ms); fly.f = lerp(fly.from, fly.to, EASE(fly.t)); go = true; if (fly.t >= 1) landed(); }
    const first = way.goal < 0.02 && way.x < 0.02, alive = life.step(dt, first && fly.f === 0 && fly.to === 0 && fly.t >= 1, first && fly.to === 0 && fly.t < 1 ? fly.ms * (1 - fly.t) : 0, !first);
    S.moving = go; pace(gap, travel || fly.t < 1); if (alive && quiet) tempo(gap); if (S.dead || S.lost) return;
    try { draw(); S.dirty = false; if (!quiet) o.onFrame && o.onFrame(land); } catch (e) { return fail(e); }
    if (go || S.dirty) { quiet = false; raf = raf || requestAnimationFrame(tick); return; }
    if (!quiet) { quiet = true; lag = []; sharp(); feed(); warm(); }
    if (alive) raf = raf || requestAnimationFrame(tick); else clock = 0;
  }
  function tempo(gap) { // the light has to run on a slow device too: fewer dots, or no moving light
    if (!o.strict || !gap || gap > 1000 || lag.push(gap) < 14) return; const mid = lag.sort((a, b) => a - b)[7], next = [1.75, 1.5, 1.25, 1].find((d) => d < S.dpr - 0.01); lag = []; if (mid < (S.dpr > 1.76 && small ? 42 : 55)) return;
    if (next) { S.rest = next; size(next); } else { life.tire(); o.onTired && o.onTired(); }
  }
  let rest = 0, ahead = 0, quiet = false, lag = [], long = 0;                                // quiet: only the living light moves, the camera rests
  function pace(gap, flying) { // slow device: fewer dots while the camera flies (never more again). A steady 30 frames in a second is fine: phones do that to save power
    if (flying) { clearTimeout(rest); if (S.dpr !== S.top) size(S.top); } if (!flying || !gap || gap > 1000) return; slow.push(gap); if (slow.length < 12) return;
    const mid = slow.slice().sort((a, b) => a - b)[6], next = [1.5, 1.25, 1].find((d) => d < S.top - 0.01); S.ms = mid; slow = [];    // the middle value: one long frame does not count
    if (mid > 40 && next) { S.top = mid > 80 ? 1 : next; size(S.top); } else if (mid > 60 && !next && o.strict) fail(new Error("too slow"));  // even with few dots: the still pictures are better here
  }
  function warm() { // at rest: what the two neighbours could see, one at a time, so that the start of the next flight has no long frame
    clearTimeout(ahead); ahead = setTimeout(() => {
      if (S.moving || S.asleep || S.dead || S.lost) return; const i = round(way.x);
      const s = [stills[i + 1], stills[i - 1]].find((q) => q && q.state === "ready" && !pool.some((a) => a.of === q && a.depth && (a.soft || q.night)));
      if (!s) return; try { s.a = aux(s); } catch (e) { return fail(e); } warm();
    }, 150);
  }
  function sharp() { const d = min(S.full, S.rest || 9); if (S.dpr < d - 0.01) rest = setTimeout(() => { if (S.moving || S.asleep || S.dead) return; size(d); draw(); o.onFrame && o.onFrame(land); }, 380); } // at rest: one frame with all dots
  function size(d) { S.dpr = d; const w = max(1, round(S.w * d)), h = max(1, round(S.h * d)); if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; } }
  function landed() { const d = fly.done; fly.done = null; if (fly.to === 0) { fly.f = 0; fly.a = null; } d && d(); }
  function fail(e) { if (S.dead || S.lost) return; S.lost = true; cancelAnimationFrame(raf); raf = 0; S.asleep = true; console.warn("live land:", e && e.message); fly.t = 1; landed(); o.onLost && o.onLost(e); }
  const onLost = (e) => { e.preventDefault(); fail(new Error("graphics context lost")); }; canvas.addEventListener("webglcontextlost", onLost);

  // ---- the plan on the land: lines, outlines, the mask of the blocks
  const world = () => (typeof o.world === "function" ? o.world() : o.world) || [0, 0, 4367, 3575]; // the size of the plan. The plan data can come later than the land: so ask each time, do not keep the first answer
  const rope3 = (l, ring) => ropeMesh(ribbon(l.map((p) => map.toScene(p[0] * map.s, p[1] * map.s)), ring, groundAt));
  function setGeo(g) {
    if (!g || S.dead || !tiles.length) { geo = g || geo; return; } if (g === geo && plan) return; geo = g; freePlan(); map = planMap(world(), g);
    const names = Object.keys(g.blocks).slice(0, 9), edges = plotEdges(g, names), data = lineBuffer(edges, map, groundAt), r = map.toScene(map.rect[0], map.rect[1]), q = map.toScene(map.rect[2], map.rect[3]), c = blockMask(g, names, map, small ? 768 : 1024);
    const st = 28, vao = mesh(gl, null, null, [], { data, layout: [[0, 3, gl.FLOAT, false, st, 0], [1, 3, gl.FLOAT, false, st, 12], [2, 1, gl.FLOAT, false, st, 24]] }); let far = 0; for (let i = 0; i < data.length; i += 7) far = max(far, hypot(data[i] - GATE[0], data[i + 2] - GATE[1]));
    plan = { names, lines: vao, count: data.length / 7, far, mask: texture(gl, c).t, rect: [r[0], r[1], 1 / (q[0] - r[0]), 1 / (q[1] - r[1])], rims: names.map((b) => rimOf(J, g, b).map((h) => rope3(h, true))), net: (J.net || []).map((l) => rope3(points(l), false)) }; // net: all borders as single lines
    c.width = c.height = 0; wake();
  }
  function freePlan() { if (!plan) return; plan.lines.free(); [...plan.rims.flat(), ...plan.net].forEach((m) => m.free()); gl.deleteTexture(plan.mask); plan = null; }

  // ---- points of the stage and points of the land
  const at = () => now || look(), over = (y) => (strip && y < strip.y ? held() : null) || at();
  function ray(x, y) { // the point of the ground under a point of the stage, or null for the sky
    const n = over(y), a = ((x / S.w) * 2 - 1 - (n.side || 0)) * n.tx, b = (1 - (y / S.h) * 2 + n.low) * n.ty, { pos: e, f, r, u } = n.eye, d = [0, 1, 2].map((i) => f[i] + r[i] * a + u[i] * b), k = 1 - n.flat, above_ = (t) => e[1] + d[1] * t - groundAt(e[0] + d[0] * t, e[2] + d[2] * t) * k;
    if (n.flat >= 1) { const t = -e[1] / d[1]; return t > 0 ? [e[0] + d[0] * t, 0, e[2] + d[2] * t] : null; }
    let t = 0.02, s = 0.02; while (t < 130 && above_(t) > 0) { s = max(0.012, t * 0.012); t += s; } if (t >= 130) return null;
    let lo = t - s, hi = t; for (let i = 0; i < 30; i++) { const m = (lo + hi) / 2; if (above_(m) > 0) lo = m; else hi = m; } return [e[0] + d[0] * hi, e[1] + d[1] * hi, e[2] + d[2] * hi];
  }
  const onPlan = (vb) => { const m = map || planMap(world(), null), c = m.toScene(vb[0] + vb[2] / 2, vb[1] + vb[3] / 2); return [c[0], c[1], (vb[2] / 2) * m.k, (vb[3] / 2) * m.k]; };
  const turned = (ms, az) => ms * (1 + 0.22 * smooth(0.9, 2, Math.abs(turn(az, -Math.PI / 2))));  // west is up on the plan. When the land must turn a quarter turn or more on the way (phones, the first picture), the flight takes a little longer, so the eye can follow
  function travel(from, to, vb, ms) {
    if (fly.done) { const d = fly.done; fly.done = null; d(); } fly.vb = onPlan(vb); fly.from = from; fly.to = to; fly.f = from; fly.ms = max(1, ms || 1); fly.t = 0;
    return new Promise((ok) => { fly.done = ok; if (reduced || !(ms > 0) || S.asleep || S.dead) { fly.t = 1; fly.f = to; look(); landed(); } wake(); });
  }

  const land = {
    set(p) { p = clamp(+p || 0, 0, last); if (p === way.goal) return; life.poke(); way.goal = p; if (reduced) way.set(p); wake(); feed(); },          // progress on the path, followed softly
    jump(p) { p = clamp(+p || 0, 0, last); if (p === way.goal && p === way.x) return; way.set(p); look(); wake(); feed(); },              // progress without the soft way
    pointer(x, y) { if (reduced || (x === px.goal && y === py.goal)) return; life.poke(); px.goal = clamp(x, -1, 1); py.goal = clamp(y, -1, 1); wake(); }, // a very small move of the camera with the pointer
    focus(b, colour, draw = 700) { // one block stays bright, with an outline; null: none. draw: how long the line needs
      const k = plan ? plan.names.indexOf(b) : geo ? Object.keys(geo.blocks).indexOf(b) : -1, ms = reduced ? 0 : 450;
      foci.forEach((q, i) => { const on = i === k ? 1 : 0; if (q.goal !== on) q.to(on, ms); });
      rims.forEach((q, i) => { if (i === k) { if (colour) q.col = hex(colour); if (q.on.goal !== 1) { q.draw.set(0); q.draw.to(1, reduced ? 0 : draw); q.on.set(1); } } else if (q.on.goal !== 0) q.on.to(0, reduced ? 0 : 280); }); wake();
    },
    lines(v, ms = 400) { v = clamp(+v || 0); if (v !== lines.goal) { lines.to(v, reduced ? 0 : ms); wake(); } },                          // strength of all plot lines
    words(a, b) { if ((words ? words[1] : 0) !== (b || 0)) { words = b ? [a, b] : null; wake(); } },                                      // the words stand left of a..b (css px): lines on the land fade out there
    frame(dy, s) { // the picture comes in with its window: it stands dy css px lower. s: { y, p, names }: above y the screen still shows the picture of place p; names: project() is for that one
      dy = dy || 0; const a = strip, same = !s === !a && (!s || (a.y === s.y && a.p === s.p && a.names === s.names)); if (dy === low && same) return;
      if (!same) strip = s ? { ...s, n: a && a.p === s.p ? a.n : null } : null; low = dy; wake();
    },
    areas(v, ms = 700) { v = clamp(+v || 0); if (v !== areas.goal) { areas.to(v, reduced ? 0 : ms); wake(); } },                          // a thin line around every block
    wave() { if (reduced || !plan) return; wave.t = 0; wave.r = -0.4; wake(); },                                                         // the plot lines light up once, from the main gate through the scheme
    route(v, ms = 1600) { v = clamp(+v || 0); if (v === road.draw.goal && (v === 0 || road.on.goal === 1)) return; if (v > 0) { road.on.set(1); road.draw.to(v, reduced ? 0 : ms); } else { road.on.to(0, reduced ? 0 : 300); road.draw.to(0, 1); } wake(); }, // Park Road in gold, drawn from the main gate: 0 = off, 1 = the whole road
    // drop, side: how far the picture of each place stands lower, or more to the right, on the screen (css px). Upright tablets show the land in a window above the words, tablets on their side beside the words
    resize(w, h, d, drop, side) { if (!(w > 0 && h > 0)) return; const f = best(d, w, h), list = [drop || "", side || ""].join("/"); if (list !== [S.drop || "", S.side || ""].join("/")) { S.drop = drop; S.side = side; if (S.w === w && S.h === h && S.full === f) { setPoses(); look(); return wake(); } } if (S.w === w && S.h === h && S.full === f) return; S.w = w; S.h = h; S.full = f; S.top = quick(f); slow = []; size(f); setPoses(); look(); wake(); },
    project([x, y, z]) { const n = (strip && strip.names && held()) || at(), m = n.vp, Y = (y == null ? groundAt(x, z) : y) * (1 - n.flat), w = m[3] * x + m[7] * Y + m[11] * z + m[15], q = max(w, 1e-6); return { x: ((m[0] * x + m[4] * Y + m[8] * z + m[12]) / q + 1) * 0.5 * S.w, y: (1 - (m[1] * x + m[5] * Y + m[9] * z + m[13]) / q) * 0.5 * S.h, behind: w < n.near }; },
    ground: groundAt,
    planAt(x, y) { const q = ray(x, y); if (!q) return null; const m = map || planMap(world(), null), p = m.toPlan(q[0], q[2]), [a, b, c, d] = m.rect; return p[0] >= a && p[1] >= b && p[0] <= c && p[1] <= d ? p : null; },
    blockAt(x, y) { if (!geo || !map) return null; const p = land.planAt(x, y); if (!p) return null; const a = p[0] / map.s, b = p[1] / map.s; for (const k in geo.blocks) { const q = geo.blocks[k], [x0, y0, x1, y1] = q.bbox; if (a >= x0 && b >= y0 && a <= x1 && b <= y1 && q.hull.some((h) => inside(h, a, b))) return k; } return null; },
    camForVB(vb) { const c = above(onPlan(vb), S.w, S.h), e = eye(c); return { pos: e.pos, look: c.look, up: e.u, tx: (c.ty * S.w) / S.h, ty: c.ty }; }, // the camera straight above a plan rectangle
    flyTo(vb, ms = 1200, via) { // via: a wider view on the way, the whole block
      if (fly.f > 0) { fly.a = now.c; fly.air = light(); fly.flat = now.flat; fly.off = now.off; fly.low = now.low; fly.side = now.side; } else { fly.a = null; fly.air = fly.flat = fly.off = 0; fly.late = late(); fly.fade = lerp(0.36, 0.22, fly.late); fly.eve = 0.3; } fly.soon = 1 - (fly.late || 0); life.leave(); fly.via = via ? onPlan(via) : null; return travel(0, 1, vb, turned(ms, now.c.az));
    },
    flyBack(vb, ms = 1200) { const from = fly.t < 1 && fly.f > 0 ? fly.f : 1; fly.a = null; fly.air = fly.flat = fly.off = 0; way.set(way.goal); fly.late = max(late(), life.kept); if (from === 1) { fly.soon = 0; fly.via = null; fly.fade = lerp(lerp(0.36, 0.22, late()), 0.46, life.kept); fly.eve = life.kept ? 0 : 0.3; } return travel(from, 0, vb, turned(ms, poses[min(last, round(way.x))].az) * max(0.4, from) * (1 + 0.35 * life.kept)); }, // also from the middle of the way. Back to the first picture in the night: a little slower, and the evening falls during the second half
    get home() { return way.goal < 0.02 && way.x < 0.02 && fly.f === 0 && fly.t >= 1; },                                                  // the camera rests at the first picture
    get tired() { return life.tired; },                                                                                                  // this device is too slow for the living light
    get driven() { return road.draw.x; },                                                                                                // how far is the yellow road drawn? 0 to 1
    get flown() { return fly.f; },                                                                                                       // how far is the flight to the plan? 0 to 1
    sheet(f, vb, via) { // where the plan lies on the stage: 3 x 3 numbers, column by column, for (x, y, 1) of the plan. It lies as high as the ground under the goal. f, vb: at the later moment f of a flight from here to vb
      const to = vb ? onPlan(vb) : fly.vb, n = vb ? view(f, to, via && onPlan(via)) : at(), m = n.vp, q = map || planMap(world(), geo), k = q.k * q.s, [x, z] = q.toScene(0, 0), y = to ? groundAt(to[0], to[1]) * (1 - n.flat) : 0, col = (a, b, w) => [((a + w) / 2) * S.w, ((w - b) / 2) * S.h, w];
      return [...col(m[0] * k, m[1] * k, m[3] * k), ...col(m[8] * k, m[9] * k, m[11] * k), ...col(m[0] * x + m[4] * y + m[8] * z + m[12], m[1] * x + m[5] * y + m[9] * z + m[13], m[3] * x + m[7] * y + m[11] * z + m[15])];
    },
    sign(source, r, changed) { // the headline in the sky. The same canvas is sent to the graphics card again when its size changes, or with changed = true. r.cut: [y, soft]: above this line of the screen the words dissolve
      if (!source || !r) { if (sign) { gl.deleteTexture(sign.t); sign = null; wake(); } return; }
      if (!sign || sign.source !== source || sign.w !== source.width || sign.h !== source.height || changed) { if (sign) gl.deleteTexture(sign.t); sign = { source, w: source.width, h: source.height, t: texture(gl, source, { alpha: true, mip: true }).t, r: null }; }
      const q = sign.r; if (!q || changed || q.x !== r.x || q.y !== r.y || q.w !== r.w || q.h !== r.h) { sign.r = { x: r.x, y: r.y, w: r.w, h: r.h, pad: r.pad || 0, cut: r.cut }; wake(); }
    },
    setGeo,
    sleep(v) { v = !!v; if (S.lost || v === S.asleep) return; S.asleep = v; if (v) { cancelAnimationFrame(raf); raf = 0; clearTimeout(rest); clearTimeout(ahead); clock = 0; S.moving = quiet = false; way.set(way.goal); if (fly.t < 1) { fly.t = 1; fly.f = fly.to; look(); landed(); } } else { look(); wake(); feed(); } },
    live(v) { life.want(!!v && !reduced); feed(); },                                                                                     // the living light of the first picture: on or off (it starts when its pictures are there)
    heaven(s) { heaven = s && { disc: 1, ...s }; spot = null; wake(); },                                                                  // where the words of the first screen stand, so that the sun, the moon and the headline find their places (src/land-sky.js, place). disc: 0 draws only the light of the sun and the moon: the pictures of the light version (tools/land/lite.cjs)
    get aside() { return moved(where(), life.room); },                                                                                          // how small and how high the headline is at this moment of the evening
    light(t) { life.go(t); },                                                                                                            // tests: go to a moment of its day (seconds)
    get sky() { return life.sky; },                                                                                                      // what the visitor sees now: "" (the still light), "day" or "night"; + " ready" when the evening can come
    turn() { const v = life.turn(); feed(); return v; },                                                                                 // the button of the visitor: to the night, or back to the day
    get busy() { return !!raf && (S.dirty || !quiet); },                                                                                           // does the camera move? (the living light alone does not count)
    has(p) { const i = floor(clamp(+p || 0, 0, last)), ok = (s) => !s || s.state === "ready"; return S.dead || S.lost || (!!pics.core && pics.core.state === "ready" && ok(stills[i]) && (p - i < 0.01 || ok(stills[i + 1]))); }, // are the pictures for this place there?
    redraw() { if (!S.lost) wake(); },                                                                                                 // after the visitor comes back from another app
    stats: () => ({ fps: S.ms ? round(1000 / S.ms) : 0, dpr: S.dpr, light: life.x ? life.time : null, living: life.x, tris: round(tris), ms: S.ms || 0, calls, frames: S.frames, loaded: [...stills.filter((s) => s.state === "ready").map((s) => s.name), ...Object.keys(pics).filter((k) => pics[k].state === "ready").map((k) => (k === "sky" ? k : "base-" + k)), ...life.names] }),
    dispose() {
      if (S.dead) return; S.dead = true; stop.abort(); cancelAnimationFrame(raf); clearTimeout(rest); clearTimeout(ahead); canvas.removeEventListener("webglcontextlost", onLost); if (fly.done) { const d = fly.done; fly.done = null; d(); }
      freePlan(); life.dispose(); if (sign) gl.deleteTexture(sign.t); for (const s of stills) if (s.t) gl.deleteTexture(s.t); for (const k in pics) if (pics[k].t) gl.deleteTexture(pics[k].t);
      for (const m of [ground, homes, road.mesh]) m && m.free(); for (const k in P) gl.deleteProgram(P[k].p); trash.forEach((f) => f()); stills = []; tiles = [];
    },
  };
  function setPoses() { const half = round(S.h * S.full) / 2, whole = (v) => (small && set === "p" ? (round(v * S.full + half) - half) / S.full : v); // whole: the picture moves by whole dots
    if (strip) strip.n = null; poses = stills.map((s, i) => ({ ...pose(s.v, S.w, S.h), low: (whole(S.drop ? S.drop[i] || 0 : 0) * 2) / S.h, side: ((S.side ? S.side[i] || 0 : 0) * 2) / S.w })); stills.forEach((s) => { s.ty = coverTan(s.v, S.w, S.h); }); }

  // ---- the start: the still of the first pose, the heights and the houses. The rest comes after the first frame
  try {
    J = await (await file("land.json")).json(); const p0 = clamp(+o.progress || 0, 0, last); way.set(p0);
    stills = path.map((n, i) => { const name = `${n}-${set}`, v = J.views[name]; if (!v) throw new Error("no view " + name); const e = eye(pose(v, 1, 1)); return { i, name, v, eye: e, m: matrix(e, v.tx, v.ty, NEAR, FAR), haze: v.haze ?? HAZE[name] ?? 1, night: n === "night", on: tween(0), state: "", t: null }; });
    const f1 = small ? "land-s.bin" : "land.bin", f2 = small ? "houses-s.bin" : "houses.bin", un = async (f) => unzip(await (await file(f)).arrayBuffer());
    const [, h, b] = await Promise.all([loadStill(stills[round(p0)], true), un(f1), un(f2)]); if (S.dead) throw new Error("stopped");
    tiles = readHeights(h, J.terrain[f1], J.hq); const t = terrainMesh(tiles); houses = readHouses(b, J.houses[f2], J.hq); box = boxMesh();
    homes = mesh(gl, box.verts, box.index, [[0, 4, gl.BYTE, false, 4, 0]], { data: houses.data, layout: [[1, 3, gl.FLOAT, false, 24, 0], [2, 2, gl.SHORT, true, 24, 12], [3, 4, gl.UNSIGNED_SHORT, true, 24, 16]] });
    ground = mesh(gl, t.verts, t.index, [[0, 3, gl.FLOAT, false, 16, 0], [1, 4, gl.BYTE, true, 16, 12]]);
    if (o.cars !== false) { cars = makeCars({ gl, groundAt }); trash.push(() => cars.dispose()); } if (J.route) road.mesh = ropeMesh(ribbon(soften(J.route, false, 0.3), false, groundAt, 0.06));
    if (!S.w) land.resize(canvas.clientWidth || innerWidth, canvas.clientHeight || innerHeight); else setPoses();
    if (o.geo) setGeo(o.geo); for (const k in P) P[k].ready(); cancelAnimationFrame(raf); raf = 0; draw(); if (gl.isContextLost()) throw new Error("graphics context lost");
  } catch (e) { land.dispose(); throw e; }
  o.onFrame && o.onFrame(land); feed(); return land;
}
