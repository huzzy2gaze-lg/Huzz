// The living first screen for a device without the live land: an old phone, a slow graphics card, a computer without one. And for
// everybody else, only the clouds, while the live land is still on its way (a slow network).
// There is no 3D here. Finished pictures of the evening, the night and the first sun lie over the still picture of the day. They come
// from the same camera (tools/land/lite.cjs, tools/land/lite.py), and they come and go at the same moments as the light in src/land-life.js.
// The shade of the clouds is one small picture on a flat plane, the ground. The browser itself moves this plane and draws it in
// perspective (CSS): near clouds go fast, far clouds go slowly. That is little work, so a weak phone does it too.
const ROUND = 66, EVENING = 14, NIGHT = 46, REST = 170;                              // seconds, as in src/land-life.js. REST: so long without a sign of the visitor, then the clouds stop (battery)
const NAMES = ["low", "dusk", "late", "early"];                                      // the last sun, the first lamps, the night, the first sun of the next day
// The camera of the first picture (public/land/land.json, hero-w and hero-p) for a picture 1000 px high. box: its size. f: focal length. y: the horizon. up: how high the camera is
// above the ground, in units of the land (337 m). far: how deep the plane is, wide: how wide one round of clouds is. n: rounds side by side. px: pixels of one round. s: seconds for
// one round. at: where the clouds start: first the scheme lies in the sun, then the first shade comes over it
const VIEW = {
  w: { box: [2400, 1000], f: 1302.6, y: 420, up: 1.69, far: 24, wide: 24, n: 4, px: [640, 320], s: 42, at: 0.817 },
  p: { box: [435.2, 1000], f: 578, y: 256, up: 2.4, far: 24, wide: 16, n: 3, px: [512, 256], s: 27, at: 0.733 },
};
const smooth = (a, b, v) => { const t = Math.min(1, Math.max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t); };

// how much of each picture is there at a moment t of the day. A picture stays until the next one covers it. sun: the picture of the first sun is there; without it the day comes straight out of the night
export function mixAt(t, sun = true) {
  if (t <= NIGHT) return { low: t < 27.4 ? smooth(EVENING, 20.5, t) : 0, dusk: t < 34 ? smooth(20.8, 26.6, t) : 0, late: smooth(26.2, 33.2, t), early: 0, shade: 1 - smooth(16, 25, t), night: t > 29 };
  return { low: 0, dusk: 0, late: sun ? +(t < 59) : 1 - smooth(54, 62, t), early: sun ? smooth(51.6, 58.2, t) * (1 - smooth(59.4, 65.6, t)) : 0, shade: smooth(59, 65, t), night: t < (sun ? 55.2 : 57.4) };
}

// stage: the layer with the pictures. before: the layer over them. set: "w" or "p". ver: "?v=…"
// onSky(says, eve): says is as in src/land-life.js: "" (only clouds), "day" or "night", + " ready" when the evening can come. eve: the light is no longer the light of the day
export function makeLite({ stage, before, set, ver = "", onSky }) {
  const box = document.createElement("div"); box.className = "still lite"; box.dataset.still = "hero"; box.setAttribute("aria-hidden", "true");
  box.innerHTML = NAMES.map((n) => `<img class="${n}" alt="">`).join(""); stage.insertBefore(box, before);
  const pic = {}, ready = new Set(), was = {}; for (const n of NAMES) pic[n] = box.querySelector("." + n);
  let t = 0, here = false, full = false, dead = false, clock = 0, last = 0, spent = 0, soft = 0, says = "", eve = false, hold = null, from = 0, to = 0, k = 1, busy = false, tries = 0, back = 0, wind = null, air = null, size = null, tile = null, weak = false;
  const dark = () => ready.has("low") && ready.has("dusk") && ready.has("late"), rest = () => spent > REST && (!!hold || !full || (t > 3 && t < EVENING));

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
  function fit() { if (!air || !size) return; const [w, h] = VIEW[set].box; air.style.transform = `translate(var(--side,0px),var(--drop,0px)) scale(${Math.max(size[0] / w, size[1] / h).toFixed(4)})`; } // like object-fit: cover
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
    for (const n of NAMES) o(n, ready.has(n) ? m[n] : 0); o("cloud", weak ? 0 : 0.5 * m.shade * smooth(0, 1, soft));
    const now = !full || !here ? "" : (m.night ? "night" : "day") + (dark() ? " ready" : ""), late = !!now && t > EVENING + 0.5 && t < 64.5; if (now !== says || late !== eve) { says = now; eve = late; onSky && onSky(now, eve); }
  }

  // ---- the clock: five steps in a second are enough, the browser makes the way between them soft
  function step() {
    const n = performance.now(), dt = Math.min(1, (n - last) / 1000); last = n; spent += dt; if (tile) soft = Math.min(1, soft + dt / 2);
    if (full && hold) { if (k < 1 && (hold === "day" || dark())) { k = Math.min(1, k + dt / 4.6); t = (from + (to - from) * smooth(0, 1, k) + ROUND) % ROUND; } }
    else if (full) { t += dt; if (t > EVENING && t < 40 && !dark()) t = EVENING; if (t >= ROUND) t -= ROUND; }  // the evening waits for its pictures
    show(); load(); if (rest()) run();
  }
  function run() { // the clock and the clouds go only while somebody can see them
    const go = here && !dead && !document.hidden && !rest(); box.classList.toggle("on", here && !dead); if (wind) go && !weak ? wind.play() : wind.pause();
    if (go === !!clock) return; clearInterval(clock); clock = 0; if (go) { last = performance.now(); clock = setInterval(step, 200); }
  }
  const poke = () => { const slept = rest(); spent = 0; if (slept) run(); }, ears = [[document, "visibilitychange", run], [window, "pointermove", poke], [window, "scroll", poke], [window, "keydown", poke], [window, "touchstart", poke]];
  for (const [e, n, f] of ears) e.addEventListener(n, f, { passive: true });
  const dawn = () => { back = 0; t = 0; hold = null; k = 1; show(); };

  return {
    get time() { return t; }, get says() { return says; }, get full() { return full; }, get set() { return set; }, get loaded() { return [...(tile ? ["cloud"] : []), ...ready]; }, get wind() { return wind ? wind.currentTime : 0; }, get weak() { return weak; },
    all() { if (full) return; full = true; show(); load(); },                                                 // the live land will not come: this is the whole light now
    size(w, h, s) { size = [w, h]; if (s !== set) { set = s; ready.clear(); hold = null; k = 1; t = 0; for (const n of NAMES) pic[n].removeAttribute("src"); if (tile) { ground(); run(); } show(); load(); } fit(); }, // the phone was turned: the other pictures
    here(v, keep) { // is the first picture on the screen? keep: only the plan lies over it, so the day goes on later at the same moment. Else the next visit starts in the day
      if (v || keep) { clearTimeout(back); back = 0; } else if (!back && (t || hold)) back = setTimeout(dawn, 700);
      if (v === here) return; here = v; spent = 0; run(); show(); load();
    },
    turn() { hold = (hold || (mixAt(t).night ? "night" : "day")) === "night" ? "day" : "night"; from = hold === "night" && t > 59 ? t - ROUND : t; to = hold === "night" ? NIGHT : t > 40 ? ROUND : Math.min(t, 10); k = 0; spent = 0; run(); load(); }, // the button: from day to night, or back
    go(v) { t = v; soft = 1; show(); load(); },                                                                // to another moment of the day (tests)
    stop(ms = 1500) { // the living light of the live land is there: these clouds go
      if (dead) return; dead = true; run(); clearTimeout(back); for (const [e, n, f] of ears) e.removeEventListener(n, f); if (!ms) return box.remove(); box.style.transitionDuration = ms + "ms"; setTimeout(() => box.remove(), ms + 50);
    },
  };
}
