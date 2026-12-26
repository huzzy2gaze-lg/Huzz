// The living first screen for a device without the live land: an old phone, a slow graphics card, a computer without one. And for
// everybody else, only the clouds, while the live land is still on its way (a slow network).
// There is no 3D here. Finished pictures of the evening, the night and the first sun lie over the still picture of the day. They come
// from the same camera (tools/land/lite.cjs, tools/land/lite.py), and they come and go at the same moments as the light in src/land-life.js.
// The shade of the clouds is one small picture on a flat plane, the ground. The browser itself moves this plane and draws it in
// perspective (CSS): near clouds go fast, far clouds go slowly. That is little work, so a weak phone does it too.
import { BOX, SKYLINE, SEA, cover, orbs, journey, place, aside, follow, words } from "./land-sky.js";

const ROUND = 66, EVENING = 14, NIGHT = 46, REST = 170;                              // seconds, as in src/land-life.js. REST: so long without a sign of the visitor, then the clouds stop (battery)
const NAMES = ["low", "red", "dusk", "late", "early"];                               // the last sun, the red sky after it, the first lamps, the night, the first sun of the next day
// The camera of the first picture (public/land/land.json, hero-w and hero-p) for a picture 1000 px high. box: its size. f: focal length. y: the horizon. up: how high the camera is
// above the ground, in units of the land (337 m). far: how deep the plane is, wide: how wide one round of clouds is. n: rounds side by side. px: pixels of one round. s: seconds for
// one round. at: where the clouds start: first the scheme lies in the sun, then the first shade comes over it
const VIEW = {
  w: { box: BOX.w, f: 1302.6, y: 420, up: 1.69, far: 24, wide: 24, n: 4, px: [640, 320], s: 42, at: 0.817 },
  p: { box: BOX.p, f: 578, y: 256, up: 2.4, far: 24, wide: 16, n: 3, px: [512, 256], s: 27, at: 0.733 },
};
const smooth = (a, b, v) => { const t = Math.min(1, Math.max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t); };

// how much of each picture is there at a moment t of the day. A picture stays until the next one covers it. sun: the picture of the first sun is there; without it the day comes straight out of the night
export function mixAt(t, sun = true) {
  if (t <= NIGHT) return { low: t < 24 ? smooth(EVENING, 20, t) : 0, red: t < 27.6 ? smooth(19.8, 22.6, t) : 0, dusk: t < 34.8 ? smooth(24, 27.2, t) : 0, late: smooth(27.4, 34.6, t), early: 0, shade: 1 - smooth(16, 24, t), night: t > 25.5 };
  return { low: 0, red: 0, dusk: 0, late: sun ? +(t < 59) : 1 - smooth(54, 62, t), early: sun ? smooth(51.6, 58.2, t) * (1 - smooth(59.4, 65.6, t)) : 0, shade: smooth(59, 65, t), night: t < (sun ? 55.2 : 57.4) };
}

// the face of the moon as in src/land-shaders.js: pale high in the sky, warm at the hills
function face(name, light, grey) { // grey: how dark its seas are
  const n = 96, e = document.createElement("canvas"); e.className = name; e.width = e.height = n; const g = e.getContext("2d"), d = g.createImageData(n, n);
  for (let i = 0; i < n * n; i++) {
    const x = ((i % n) + 0.5) / (n / 2) - 1, y = 1 - (Math.floor(i / n) + 0.5) / (n / 2), r = Math.hypot(x, y); if (r > 1.02) continue; const u = x + 0.04 * Math.sin(7 * y + 2) + 0.03 * Math.sin(13 * x + 5 * y), v = y + 0.04 * Math.sin(8 * x + 1) + 0.03 * Math.sin(11 * y - 6 * x);
    const sea = 0.92 * smooth(0.13, 1.17, SEA.reduce((q, s) => q + Math.exp((-0.75 * ((u - s[0]) ** 2 + (v - s[1]) ** 2)) / s[2] ** 2), 0)), k = (1 - grey * sea) * (0.66 + 0.34 * Math.sqrt(Math.max(0, 1 - r * r)));
    for (let c = 0; c < 3; c++) d.data[4 * i + c] = 255 / (1 + (light[c] * k) ** -1.2121); d.data[4 * i + 3] = 255 * Math.min(1, Math.max(0, ((1 - r) * n) / 2 + 0.5));
  }
  g.putImageData(d, 0, 0); return e;
}

// the face of the sun as in src/land-shaders.js (disc), with the sky and the glare close to it: white in the middle, then yellow, then orange at its soft edge. hot: the light of its middle, low: so much of it at its lower edge, wide: where the light of each colour ends (radii), near: the glare, back: the sky behind it, end: from where to where its picture gets clear
function star(name, hot, low, wide, near, back, end) {
  const n = 128, e = document.createElement("canvas"); e.className = name; e.width = e.height = n; const g = e.getContext("2d"), d = g.createImageData(n, n);
  for (let i = 0; i < n * n; i++) {
    const x = (((i % n) + 0.5) / (n / 2) - 1) * 1.6, y = (1 - (Math.floor(i / n) + 0.5) / (n / 2)) * 1.6, r = Math.hypot(x, y), up = 0.5 + 0.5 * Math.min(1, Math.max(-1, y));
    for (let c = 0; c < 3; c++) d.data[4 * i + c] = 255 / (1 + (back[c] + near[c] * Math.exp(-Math.max(r - 0.6, 0) / 0.75) + (hot[c] * (low[c] + (1 - low[c]) * up)) / (1 + (r / wide[c]) ** 13)) ** -1.2121); d.data[4 * i + 3] = 255 * (1 - smooth(end[0], end[1], r));
  }
  g.putImageData(d, 0, 0); return e;
}

// stage: the layer with the pictures. before: the layer over them. set: "w" or "p". ver: "?v=…"
// onSky(says, eve): says is as in src/land-life.js: "" (only clouds), "day" or "night", + " ready" when the evening can come. eve: the light is no longer the light of the day
// onAside({ q, up }): the headline makes room for the sun and the moon (src/land-sky.js, words)
export function makeLite({ stage, before, set, ver = "", onSky, onAside }) {
  const box = document.createElement("div"); box.className = "still lite"; box.dataset.still = "hero"; box.setAttribute("aria-hidden", "true");
  box.innerHTML = NAMES.map((n) => `<img class="${n}" alt="">`).join(""); stage.insertBefore(box, before);
  const pic = {}, ready = new Set(), was = {}; for (const n of NAMES) pic[n] = box.querySelector("." + n);
  let t = 0, here = false, full = false, dead = false, clock = 0, last = 0, spent = 0, soft = 0, says = "", eve = false, hold = null, way = null, k = 1, busy = false, tries = 0, back = 0, wind = null, air = null, sky = null, raw = null, spot = null, size = null, room = 0, kept = false, tile = null, weak = false;
  const dark = () => ["low", "red", "dusk", "late"].every((n) => ready.has(n)), rest = () => spent > REST && (!!hold || !full || (t > 3 && t < EVENING));

  // ---- the plane with the clouds
  function ground() {
    if (air) air.remove(); const v = VIEW[set], [w, h] = v.box, [tw, th] = v.px, k0 = (h - v.y) / v.up, c = document.createElement("canvas"), g = document.createElement("div"); // k0: pixels for one unit of the land at the lower edge of the picture
    c.width = tw * v.n; c.height = th; const d = c.getContext("2d"); for (let i = 0; i < v.n; i++) d.drawImage(tile, i * tw, 0, tw, th);
    air = document.createElement("div"); const x0 = (-(v.n - 1) * tw) / 2;                                                       // so much of the plane is always there, whatever the wind does: n - 1 rounds, with the camera in the middle
    air.style.cssText = `position:absolute;left:50%;top:50%;width:${w}px;height:${h}px;margin:${-h / 2}px 0 0 ${-w / 2}px;perspective:${v.f}px;perspective-origin:50% ${v.y}px`;
    g.style.cssText = `position:absolute;left:50%;bottom:0;width:${c.width}px;height:${th}px;margin-left:${x0}px;transform-origin:${-x0}px 100%;transform:rotateX(90deg) scale(${((v.wide * k0) / tw).toFixed(4)},${((v.far * k0) / th).toFixed(4)})`;
    c.className = "cloud"; g.append(c); air.append(g); box.append(air); pic.cloud = c; delete was.cloud; fit();
    wind = c.animate([{ transform: `translateX(${-tw}px)` }, { transform: "translateX(0px)" }], { duration: v.s * 1000, iterations: Infinity, iterationStart: v.at }); wind.pause();
  }
  // ---- the sun and the moon (src/land-sky.js): in a box as large as the picture, and this box ends at the edge of the hills
  function heavens() {
    if (sky) sky.remove(); const [w, h] = BOX[set], l = SKYLINE[set]; sky = document.createElement("div"); sky.className = "heaven";
    sky.style.cssText = `width:${w}px;height:${h}px;margin:${-h / 2}px 0 0 ${-w / 2}px;clip-path:polygon(0 0,${l.map((y, i) => `${((i / (l.length - 1)) * w).toFixed(1)}px ${y / 2}px`).join()},${w}px 0)`;
    sky.innerHTML = `<div class="sun"><i class="hi"></i><i class="ring"></i></div><div class="moon"><i class="ring"></i><i class="ring warm"></i></div>`; sky.lastChild.append(face("pale", [15, 14.6, 11.8], 0.46), face("warm", [14, 3.7, 1.2], 0.4));
    sky.firstChild.append(star("lo white", [60, 52, 42], [1, 1, 1], [1, 1, 1], [19, 12.6, 7.7], [8, 3.4, 2.2], [0.92, 1.12]), ...[["lo", [60, 34, 9], [26, 2.2, 0.45]], ["lo red", [60, 12, 1.6], [20, 1.7, 0.35]]].map(([k, hot, back]) => star(k, hot, [1, 0.5, 0.3], [1.14, 1.01, 0.86], [12, 3.2, 0.45], back, [1.1, 1.6]))); box.append(sky); fit();
  }
  const where = () => spot || (spot = raw && size ? place({ ...raw, set, w: size[0], h: size[1] }) : null);
  function orb() {
    if (!full || !where() || (!sky && !(t > EVENING && t < 60))) return; const q = orbs(t, spot), c = spot.c; if (!sky) heavens();   // from the first evening on both get their place at every moment, also by day: there they wait, hidden
    for (const e of [sky.firstChild, sky.lastChild]) { const o = q[e.className], s = e.style; s.opacity = o.on.toFixed(3); s.visibility = o.on ? "visible" : "hidden"; s.transform = `translate(${((o.x - c.x) / c.k).toFixed(2)}px,${((o.y - c.y) / c.k).toFixed(2)}px) scale(${(o.r / c.k / 50).toFixed(4)})`; s.setProperty("--deep", o.deep.toFixed(3)); if (o.red != null) { s.setProperty("--red", o.red.toFixed(3)); s.setProperty("--edge", o.free.toFixed(3)); s.setProperty("--gold", smooth(0.4, 1.05, o.deep).toFixed(3)); } s.setProperty("--seen", Math.max(0, 1 - (o.y - o.up) / (1.7 * o.r)).toFixed(3)); }
  }
  function fit() { if (size) for (const e of [air, sky]) if (e) e.style.transform = `translate(var(--side,0px),var(--drop,0px)) scale(${cover(set, ...size).k.toFixed(4)})`; } // like object-fit: cover
  function feel() { // a computer that needs more than 90 ms for one frame gets no clouds
    const list = []; let a = 0; const f = (n) => { if (dead || weak || !clock) return; if (a && n - a < 1000) list.push(n - a); a = n; if (list.length < 24) return requestAnimationFrame(f); if (list.sort((p, q) => p - q)[12] > 90) { weak = true; show(); run(); } }; requestAnimationFrame(f);
  }

  // ---- the pictures: one after the other, only while the visitor is at the first screen
  const file = async (img, url) => { img.src = url + ver; await img.decode(); return img; };
  async function load() {
    if (busy || dead || !here) return; const n = !tile ? "cloud" : full && (t > 3 || hold) ? NAMES.find((q) => !ready.has(q) && (q !== "early" || t > EVENING || hold)) : null; if (!n) return; busy = true; const my = set;
    try { const url = `land/lite-${n}${n === "cloud" ? "" : "-" + set}.webp`; if (n === "cloud") { tile = await file(new Image(), url); if (!dead) { ground(); run(); feel(); } } else { await file(pic[n], url); if (my === set) ready.add(n); } tries = 0; }
    catch { if (++tries > 5) return; await new Promise((f) => setTimeout(f, 1500 * 2 ** tries)); }
    busy = false; if (!dead) { show(); load(); }
  }
  function show() {
    const m = mixAt(t, ready.has("early")), o = (n, v) => { v = Math.round(v * 1000) / 1000; if (was[n] === v || !pic[n]) return; was[n] = v; pic[n].style.opacity = v; pic[n].style.visibility = v > 0 ? "visible" : "hidden"; };
    for (const n of NAMES) o(n, ready.has(n) ? m[n] : 0); o("cloud", weak ? 0 : 0.5 * m.shade * smooth(0, 1, soft)); orb();
    const now = !full || !here ? "" : (m.night ? "night" : "day") + (dark() ? " ready" : ""), late = !!now && t > EVENING + 0.5 && t < 64.5; if (now !== says || late !== eve) { says = now; eve = late; onSky && onSky(now, eve); }
  }

  // ---- the clock: five steps in a second are enough, the browser makes the way between them soft
  function step() {
    const n = performance.now(), dt = Math.min(1, (n - last) / 1000); last = n; spent += dt; if (tile) soft = Math.min(1, soft + dt / 2);
    if (full && hold) { if (k < 1 && (hold === "day" || dark())) { k = Math.min(1, k + dt / way.s); t = (way.at(k) + ROUND) % ROUND; } }
    else if (full) { t += dt; if (t > EVENING && t < 40 && !dark()) t = EVENING; if (t >= ROUND) t -= ROUND; }  // the evening waits for its pictures
    show(); move(dt); load(); if (rest()) run();
  }
  function move(dt) { if (!full) return; const r = follow(room, full && here ? aside(t) : kept ? room : 0, dt); if (r !== room || dt > 9) { room = r; onAside && onAside(words(where(), room)); } } // the headline makes room for the sun and the moon
  function run() { // the clock and the clouds go only while somebody can see them
    const go = here && !dead && !document.hidden && !rest(); box.classList.toggle("on", here && !dead); if (wind) go && !weak ? wind.play() : wind.pause();
    if (go === !!clock) return; clearInterval(clock); clock = 0; if (go) { last = performance.now(); clock = setInterval(step, 200); }
  }
  const poke = () => { const slept = rest(); spent = 0; if (slept) run(); }, ears = [[document, "visibilitychange", run], [window, "pointermove", poke], [window, "scroll", poke], [window, "keydown", poke], [window, "touchstart", poke]];
  for (const [e, n, f] of ears) e.addEventListener(n, f, { passive: true });
  const dawn = () => { back = 0; t = 0; hold = null; k = 1; show(); move(99); };

  return {
    get time() { return t; }, get says() { return says; }, get full() { return full; }, get set() { return set; }, get loaded() { return [...(tile ? ["cloud"] : []), ...ready]; }, get wind() { return wind ? wind.currentTime : 0; }, get weak() { return weak; },
    all() { if (full) return; full = true; show(); load(); },                                                 // the live land will not come: this is the whole light now
    size(w, h, s) { size = [w, h]; spot = null; if (s !== set) { set = s; ready.clear(); hold = null; k = 1; t = 0; for (const n of NAMES) pic[n].removeAttribute("src"); if (sky) { sky.remove(); sky = null; } if (tile) { ground(); run(); } show(); load(); } fit(); }, // the phone was turned: the other pictures
    heaven(v) { raw = v; spot = null; orb(); if (room) move(99); },                                                                           // where the sun goes down and the moon comes up: what the page knows (src/land-sky.js)
    here(v, keep) { // is the first picture on the screen? keep: only the plan lies over it, so the day goes on later at the same moment. Else the next visit starts in the day
      kept = !!keep; if (v || keep) { clearTimeout(back); back = 0; } else if (!back && (t || hold)) back = setTimeout(dawn, 700);
      if (v === here) return; here = v; spent = 0; run(); show(); load();
    },
    turn() { hold = (hold || (mixAt(t).night ? "night" : "day")) === "night" ? "day" : "night"; way = hold === "night" ? journey(t > 59 ? t - ROUND : t, NIGHT, true) : journey(t, t > 40 ? ROUND : Math.min(t, 10)); k = 0; spent = 0; run(); load(); }, // the button: from day to night, or back
    go(v) { t = v; soft = 1; show(); move(99); load(); },                                                                // to another moment of the day (tests)
    stop(ms = 1500) { // the living light of the live land is there: these clouds go
      if (dead) return; dead = true; run(); clearTimeout(back); for (const [e, n, f] of ears) e.removeEventListener(n, f); if (!ms) return box.remove(); box.style.transitionDuration = ms + "ms"; setTimeout(() => box.remove(), ms + 50);
    },
  };
}
