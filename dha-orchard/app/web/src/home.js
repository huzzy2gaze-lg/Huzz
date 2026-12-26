// The home page in the browser. The HTML comes from src/home-view.js (the build already puts it into index.html); this file
// gives it its behaviour. One idea: the page is one flight over the real land. The scroll position moves the camera:
//   hero -> the main gate -> (the film opens from the gate) -> where it is -> Block A -> Block B -> Block C -> ... -> night.
// The land is drawn by src/land.js (WebGL2, loaded after the first picture). Without it (an old phone, data saver, or
// "reduce motion") the same views are still pictures, and the page works the same.
import { homeHTML, PARTS, still, f2 } from "./home-view.js";
import { PRICED } from "./content.js";
import { S, G, oneTap } from "./core.js";
import { planAhead } from "./plan.js";
import { calmRim, points, soften } from "./rims.js";
import "./home.css";

const V = typeof __LAND_V__ === "string" ? __LAND_V__ : "";
const PATH = ["hero", "gate", "where", "plan", "A", "B", "C", "night"], PLAN = 3, FIRST = 4; // the places of the camera; FIRST: Block A, then B and C
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)), lerp = (a, b, t) => a + (b - a) * t;
const ease = (t) => t * t * (3 - 2 * t), easeIO = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
const reduce = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
const saver = () => !!(navigator.connection && navigator.connection.saveData);
const fine = () => matchMedia("(hover: hover) and (pointer: fine)").matches;
const FV = typeof __FILM_V__ === "string" ? "?v=" + __FILM_V__ : "";
const touch = matchMedia("(pointer: coarse)").matches; // a finger scrolls the page on another thread than this script: there the headline stays normal text
const UNIT = 4367 / 2096.1, plan2 = (x, y) => [(x * UNIT - 2183.5) / 436.7, (y * UNIT - 1787.5) / 436.7]; // a point of the traced plan (plotdata.json, 2096 units wide) on the land

// names on the land: [text, x (north), height, z (south), which side of its line the plate stands: -1 left, 0 middle, 1 right, more].
// under: the plate hangs so far under its point. stem: the line on phones. tall and wide: the line on upright tablets and on wide screens, in parts of the width.
// The names at the gate stand close together: so each one is near its own point, and none lies on the yellow road.
// way: the far end of the yellow road. An arrow stands there; it points away from this second point. The shortest way to the Red Zone goes along the whole line
const GATE = [-3.862, 0.03, -3.898];
const PLACES = [
  ["Main gate", ...GATE, 1, { under: 12 }], ["COMSATS University", -4.35, 0.03, -4.95, 1, { stem: 40, tall: 0.128, wide: 0.046 }], ["Park Road", 0.6, 0.03, -5.97, -1], ["DHA Margalla Orchard", 0.9, 0.05, 0.55, 0],
  ["Rawal Lake", 12.2, 0.1, -12.6, 0], ["To the Red Zone, 10 km", 8.846, 0.03, -16.744, -1, { way: [8.849, 0.03, -16.156] }],
];
const HILLS = { w: [71.8, 3.41, -40.8], p: [62.4, 3.29, -55.0] };                  // "Margalla Hills" stands on the ridge that each picture shows
const MID = [0, 0, 0.35, 0.319, 0.2, 0.2, 0.2];                                 // the middle of what the tall pictures of these places show (hills to gate, the scheme, Block A, B, C), in parts of their height

let H = null;            // the page on the screen
let L = null;            // the live land (it stays when the visitor opens another page and comes back)
const tooSlow = () => { try { return sessionStorage.getItem("wh_still") === "1"; } catch { return false; } };
let canvas = null, starting = null, dead = tooSlow(), views = null, borders = null, net = [], route = null, landSet = "";
let api = { openMap: () => {}, leaveMap: () => {}, toast: () => {} };
export const setHome = (o) => { api = { ...api, ...o }; };

// ---------------------------------------------------------------- draw: the whole page once, then only the parts that change
export function renderHome(app, model) {
  let root = app.querySelector(":scope > [data-home]");
  if (!root) { app.innerHTML = homeHTML(model); root = app.firstElementChild; }
  else for (const k in PARTS) {
    const el = root.querySelector(`[data-part="${k}"]`); if (!el) continue;
    const t = el.cloneNode(false); t.innerHTML = PARTS[k](model); morph(el, t, true);
  }
  if (!H || H.root !== root) mount(root);
  else { barName(H.s.named); H.dirty = true; ask(); }
}
// changes a piece of the page to a new version and keeps what the visitor typed, the focus and open lists
function morph(a, b, kidsOnly) {
  if (a.nodeType !== b.nodeType || a.nodeName !== b.nodeName || (a.id || "") !== (b.id || "")) { a.replaceWith(b); return; }
  if (a.nodeType === 3) { if (a.data !== b.data) a.data = b.data; return; }
  if (a.nodeType !== 1) return;
  if (!kidsOnly) {
    for (const { name, value } of [...b.attributes]) if (a.getAttribute(name) !== value) a.setAttribute(name, value);
    for (const { name } of [...a.attributes]) if (!b.hasAttribute(name)) a.removeAttribute(name);
  }
  const ac = [...a.childNodes], bc = [...b.childNodes];
  for (let i = 0; i < bc.length; i++) { if (ac[i]) morph(ac[i], bc[i]); else a.append(bc[i]); }
  for (let i = bc.length; i < ac.length; i++) ac[i].remove();
}

export function unmountHome() {
  if (!H) return;
  H.off.abort(); H.io.forEach((o) => o.disconnect()); cancelAnimationFrame(H.raf);
  if (H.video) { H.video.pause(); H.video.removeAttribute("src"); H.video.load(); }
  if (L) { L.sleep(true); L.sign(null); } if (H.lite) H.lite.stop(0);
  H = null;
}

function mount(root) {
  if (H) unmountHome();
  const off = new AbortController(), q = (s) => root.querySelector(s), on = (t, ev, f, o = {}) => t.addEventListener(ev, f, { signal: off.signal, ...o });
  H = {
    root, off, io: [], raf: 0, s: {}, m: null, tags: new Map(), hover: null, pan: "A", dirty: true, film: { k: -1, want: true },
    stage: q(".stage"), stills: q(".stills"), shade: q(".shade"), tagbox: q(".tags"), main: q("main"), hdr: q(".hdr"), bar: q(".cbar"), h1: q(".mega"), end: q(".heroend"), ridge: q(".ridge"),
    hero: q(".a-hero"), filmsec: q(".film"), pin: q(".filmpin"), box: q(".filmbox"), video: q(".filmv"), where: q(".a-where"), cols: [...root.querySelectorAll(".col")], wrap: q(".numwrap"),
    prices: q(".a-prices"), light: q(".light"), wipe: q(".wipe"), light2: q(".light.l2"), night: q(".a-night"), foot: q(".ft"),
  };
  root.classList.add("js");
  on(window, "scroll", ask, { passive: true });
  on(window, "resize", () => { H.dirty = true; ask(); });
  on(document, "visibilitychange", () => { if (document.hidden) H.video.pause(); else { H.film.k = -1; if (L && H.live) L.redraw(); ask(); } });
  on(window, "pageshow", (e) => { if (e.persisted && L && H.live) L.redraw(); });
  const ro = new ResizeObserver(() => { if (H) { H.dirty = true; ask(); } }); ro.observe(H.main); H.io.push(ro);
  root.classList.toggle("noair", !window.WebGL2RenderingContext); on(root, "pointerover", aroundAhead); on(root, "focusin", aroundAhead);
  on(root, "click", click); on(root, "keydown", keys); on(root, "submit", submit, { capture: true });
  on(H.main, "pointermove", hover); on(H.main, "pointerleave", () => { if (L) L.pointer(0, 0); setHover(null); });
  on(root, "focusin", (e) => {
    if (e.target.closest(".formcard input,.formcard textarea")) H.typing = true, ask();
    if (H.m && !H.m.stack && H.cols[1].fade < 0.95 && H.cols[1].contains(e.target)) glide(targetOf("numbers")); // a keyboard user is in the finder of a wide screen while it is faded: go to the place where it stands
  });
  on(root, "focusout", () => { H.typing = false; ask(); });
  on(root, "input", (e) => { const l = e.target.closest(".bad"); if (l) { l.classList.remove("bad"); const m = l.querySelector(".err"); if (m) m.remove(); } if (e.target.id === "hf_n") find(false); });
  film(); chart(); stories(); watchButtons();
  document.fonts && document.fonts.ready.then(() => { if (H) { H.dirty = true; H.signed = null; ask(); } });
  tick();
  startLand();
}

// ---------------------------------------------------------------- the frame: read the scroll position once, then set everything
const ask = () => { if (H && !H.raf) H.raf = requestAnimationFrame(tick); };
// a place on the page as "this section, and so far in it". A phone that is turned has other heights: there the same place is at another number of pixels
const marks = (m) => { let t = 0; return [0, m.f0, ...m.knots.filter((k) => !k[2]).slice(0, -1).map((k) => k[0]), ...m.papers, m.z0, ...m.papers2, m.n0, m.end].map((v) => (t = Math.max(t, v))); }, spot2 = (y, a) => { let i = a.length - 2; while (i > 0 && a[i] > y) i--; return [i, clamp((y - a[i]) / Math.max(1, a[i + 1] - a[i]))]; }, pixels = ([i, t], a) => Math.round(a[i] + (a[i + 1] - a[i]) * t);
export const placeNow = () => ({ w: innerWidth, y: Math.round(scrollY), at: H && H.m ? spot2(scrollY, marks(H.m)) : null });
export const placeOf = (q) => (!q || q.y == null ? null : q.w === innerWidth ? q.y : q.at && H && H.m ? pixels(q.at, marks(H.m)) : null);   // where this place is now, in pixels
// a step of our own in the browser history (the plan, the view from the air). When it closes, the browser would put the page to the old number of pixels: after a turn of the phone this is another section. So the page keeps its place itself until the step is over. (Once more after 600 ms: the way back in the history can end later than the plan)
let over = 0; const restore = (v) => { try { history.scrollRestoration = v; } catch {} };
export const ownStep = (state) => { clearTimeout(over); restore("manual"); history.pushState({ ...state, ...placeNow() }, ""); }, stepOver = () => { clearTimeout(over); restore("auto"); over = setTimeout(restore, 600, "auto"); };
const backTo = (q) => { const y = placeOf(q); if (y != null && Math.abs(scrollY - y) > 1) scrollTo({ top: y, behavior: "instant" }); };
function measure() {
  const old = H.m, y = scrollY, at = (e) => { const r = e.getBoundingClientRect(); return [r.top + y, r.height]; };
  const vw = document.documentElement.clientWidth, vh = innerHeight, phone = matchMedia("(max-width:760px)").matches, sv = H.pin.clientHeight || vh;
  // phones: a low screen gets smaller words. From heights that stay the same when the bars of the browser hide. tall: an upright window. Wider than a phone, the styles decide it: their width has the scroll bar in it, and both must agree
  const lv = H.stage.clientHeight, tall = phone ? H.stage.clientWidth / lv < 0.95 : matchMedia("(max-aspect-ratio:19/20)").matches; H.root.classList.toggle("lowscr", phone && sv <= 640); H.root.classList.toggle("lowpan", phone && sv <= 780); H.root.classList.toggle("lowest", phone && sv <= 700); document.documentElement.classList.toggle("tiny", phone && tall && sv <= 600);
  const [f0, fh] = at(H.filmsec), [w0] = at(H.where), [p0, ph] = at(H.prices), [l0] = at(H.light), [z0, zh] = at(H.wipe), [m0] = at(H.light2), [n0] = at(H.night), stack = phone || tall, gap = stack ? parseFloat(getComputedStyle(H.cols[1]).marginTop) : 0, [w1, wh] = at(H.wrap), c2 = stack ? at(H.cols[1])[0] - gap : w0 + H.cols[0].offsetHeight, hold = stack ? 0 : w1 + wh - sv - c2; // stack: the land stands in windows above the words (phones and upright tablets). c2: the second column, there the window above it. hold: so long the finder of a wide screen stays in its place
  const PL = ph - sv, sw = H.stage.clientWidth, sh = H.stage.clientHeight, set = tall ? "p" : "w", calm = reduce();
  H.m = {
    vw, vh, sv, phone, stack, set, sw, sh, calm, hdr: H.hdr.offsetHeight, bar: H.bar.offsetHeight || (H.m && H.m.bar) || (phone ? 67 : 0), h1: [H.h1.offsetTop + (H.h1.offsetParent || H.root).offsetTop, H.h1.offsetHeight], f0, fh, filmEnd: f0 + fh, full: calm ? f0 - 0.4 * sv : f0 + 0.5 * sv, boxH: H.box.offsetHeight,
    w0, c2, hold, p0, PL, l0, z0, ZL: zh - sv, tall, m0, n0, papers: [...H.light.querySelectorAll(".paper")].map((e) => at(e)[0]), papers2: [...H.light2.querySelectorAll(".paper")].map((e) => at(e)[0]), e1: at(H.root.querySelector(".p-enc + .paper"))[0], end: document.documentElement.scrollHeight - vh,
    // the camera: scroll position -> place on the path. It flies to the whole plan while "Every plot has a number" comes in, then it rests at every block
    // (stack: the land is seen through a window above the words of each part; the camera flies while the window comes in. A window opens close to its own
    // place, so the land in it does not turn far: the plan picture of a phone looks to the west like the numbered plan, that of Block A to the north-east.
    // This step has a third number: it is not a place of the page, marks() leaves it out. Both layouts must have the same number of places)
    // wide: the words of the finder fade in when the camera is there, and fade out before it leaves for Block A)
    wins: stack ? [[w0, at(H.cols[0])[0], "where", 2], [c2, at(H.cols[1])[0], "numbers", PLAN], [p0, 1e9, "prices", FIRST]] : [[w0, 1e9, "where", 2]], // upper edge, lower edge, what it shows
    knots: [[w0, 2], ...(stack ? [[c2 - sh, 2.02], [c2 - sh + 1, 2.6, 1], [c2 - 0.3 * sv, 3], [p0 - sh, 3.02], [p0 - sh + 1, 3.7, 1], [p0 + 0.03 * PL, 4]] : [[c2 - 0.7 * sv, 2.03], [c2 - 0.06 * sv, 3], [c2 + hold - 0.38 * sv, 3.03], [p0 + 0.06 * sv, 4]]), [p0 + 0.2 * PL, 4], [p0 + 0.42 * PL, 5], [p0 + 0.6 * PL, 5], [p0 + 0.82 * PL, 6], [1e9, 6]],
    rest: { A: p0 + (stack ? 0.14 : 0.1) * PL, B: p0 + 0.51 * PL, C: p0 + 0.93 * PL },
    colR: stack ? 0 : H.cols[0].getBoundingClientRect().right + 14,
    texts: [], // where text on the land passes under the header: the header gets a ground of its own there
  };
  const kids = (e, from) => { const r = [...e.children].map((k) => k.getBoundingClientRect()).filter((b) => b.height); if (r.length) H.m.texts.push([from + Math.min(...r.map((b) => b.top)), from + Math.max(...r.map((b) => b.bottom))]); };
  if (stack) for (const c of H.cols) kids(c, y); // wide: the words of the first two places stand still, they never reach the header
  const box = (e) => e.getBoundingClientRect(), nt = box(H.cols[1]).top; H.m.free = stack ? null : [box(H.cols[1].querySelector(".numhead")).bottom - nt, box(H.cols[1].querySelector(".numbar")).top - nt]; // the land between the title and the finder
  const pin = H.prices.querySelector(".pin").getBoundingClientRect().top, card = H.prices.querySelector(".pcol"); kids(card, p0 + PL - pin);
  H.m.win = stack ? card.getBoundingClientRect().top - pin : sh; H.m.mid = {}; // win: the lower edge of the land beside or above the price card
  // a phone and an upright tablet cut the tall pictures at the top and at the bottom: each picture stands so much lower or higher that its subject is in the middle of the window. A phone needs it most: its window is low; the menu is not there while the visitor scrolls down. 64 and 44: room for the names over the plan and over the hills. A phone shows the plan a little higher: the words that come up reach Block A later
  const ih = tall ? (sw * 2068) / 900 : sh, room = Math.max(0, (ih - sh) / 2), wins = [0, 0, at(H.cols[0])[0] - w0, gap, H.m.win, H.m.win, H.m.win];
  const hero = /([\d.]+)px/.exec(getComputedStyle(H.ridge.lastElementChild).objectPosition); // the first picture: src/home.css moves it (--d0), so that it stands right before this script runs
  H.m.drop = stack ? wins.map((w, i) => (!i ? (hero ? +hero[1] : 0) : w ? Math.round(clamp(((phone ? 0 : H.m.hdr) + (i === PLAN ? (phone ? -16 : 64) : phone && i === 2 ? 44 : 0) + w) / 2 - sh / 2 - (MID[i] - 0.5) * ih, -room, room)) : 0)) : null;
  // beside the words: a window that is not so wide cuts the wide pictures at the left and at the right (a tablet, a phone on its side). There each picture stands so much more to one side that its subject is whole between the words and the edge of the window
  const iw = Math.max(sh * 2.4, sw), aside = (s) => { if (!s) return 0; const a = sw / 2 + s[0] * iw, b = sw / 2 + s[1] * iw, to = sw - 18; return Math.round(clamp(b > to || b - a > to - H.m.colR ? to - b : Math.max(0, H.m.colR - a), (sw - iw) / 2, (iw - sw) / 2)); }, moves = stack ? [] : PATH.map((k, i) => aside(i === 2 ? [-0.045, 0.2] : i >= FIRST && i < FIRST + PRICED.length ? [-0.0345, 0.3095] : null));
  H.m.side = moves.some(Boolean) ? moves : null; drops(); // the two numbers: the ends of the subject (Park Road from the gate, the rose line around the block), from the middle of the picture, in widths of the picture
  const say = H.filmsec.querySelector(".filmsay").offsetHeight, wsay = H.wipe.querySelector(".wipesay").offsetHeight;
  if (!phone) H.m.texts.push([f0 + fh - say * 0.7, f0 + fh]); H.m.texts.push([m0 - wsay * 0.62, m0]);
  for (const e of [...H.night.querySelectorAll(".nightsay,.formcard,.nightways"), H.root.querySelector(".ft")]) { const [t, h] = at(e); H.m.texts.push([t, t + h]); }
  H.gate = place(GATE, 1);
  if (H.signed && (H.signed.sw !== sw || H.signed.sh !== sh)) H.signed = null; // the headline has a new size and place
  if ((touch || document.body.classList.contains("mapmode")) && old && old.vw !== vw && H.y > 0) { // the phone was turned (or the window changed under the open plan): stay at the same place
    const to = pixels(spot2(H.y, marks(old)), marks(H.m)); if (Math.abs(to - scrollY) > 0.2 * sv) scrollTo({ top: to, behavior: "instant" });
  }
  H.m.sky = freeSky(); if (H.lite) { H.lite.size(sw, sh, set); H.lite.heaven(H.m.sky); } if (L) { L.heaven(H.m.sky); L.resize(sw, sh, devicePixelRatio, H.m.drop, H.m.side); if (!H.easy) stepAside(L.aside); clearTimeout(H.turn); if (set !== landSet) H.turn = setTimeout(turned, touch ? 120 : 400); } edge();
}
// where the words of the first screen stand, for the sun and the moon (src/land-sky.js): in the evening the headline steps aside for them. Its place in the day counts here, also while it is on its way
function freeSky() {
  const words = [], h1 = H.h1, o = h1.getBoundingClientRect(), k = o.width / h1.offsetWidth || 1, cs = getComputedStyle(h1), size = parseFloat(cs.fontSize), y = H.m.h1[0], x = h1.offsetLeft + (h1.offsetParent || H.root).getBoundingClientRect().left;
  for (const w = document.createTreeWalker(h1, 4); w.nextNode(); ) for (const m of w.currentNode.data.matchAll(/\S+/g)) { const g = document.createRange(); g.setStart(w.currentNode, m.index); g.setEnd(w.currentNode, m.index + m[0].length); const b = g.getClientRects()[0]; if (b && b.width) words.push([(b.left - o.left) / k + x, (b.right - o.left) / k + x, (b.top - o.top) / k + y]); }
  if (!words.length) return null; const low = Math.max(...words.map((b) => b[2])), high = Math.min(...words.map((b) => b[2])), last = words.filter((b) => b[2] > low - size / 2), logo = document.querySelector(".hdr .brand img");
  return { side: (H.m.side && H.m.side[0]) || 0, drop: (H.m.drop && H.m.drop[0]) || 0, x, y, size, cap: high + 0.22 * size, base: low + 0.976 * size, menu: logo ? logo.offsetTop + logo.offsetHeight : H.m.hdr - 14, gaps: last.slice(1).map((b, i) => (last[i][1] + b[0]) / 2), end: Math.max(...last.map((b) => b[1])), edge: parseFloat(cs.getPropertyValue("--sar")) || 0, phone: H.m.phone };
}
// the headline goes up and gets a little smaller in the evening. v: { q: how large, up: how high }, or nothing. With the live land on a computer the land draws the headline and moves it itself (sign)
function stepAside(v) {
  if (!H) return; const s = H.h1.style, on = v && (touch || H.easy); if (!on && !s.translate) return;
  s.translate = on ? `0 ${(-v.up).toFixed(2)}px` : ""; s.scale = on ? v.q.toFixed(4) : ""; s.willChange = on ? "translate,scale" : "";
}
const left = (act) => (act === "numbers" ? 0 : H.m.colR); // the words of this place end here: names and lines on the land stay to the right of it
function edge(act = H.s.act) { const x = Math.round(left(act) * (1 - clamp((H.shade.sy || 0) / H.m.sh - 0.3, 0, 0.35) / 0.35)); H.stage.style.setProperty("--words", x + "px"); if (L) L.words(x - 14, x && x + 110); }            // lines on the land end softly before the words (on a phone the words stand below the land)
function drops() { for (const e of H.stage.querySelectorAll(".still")) { const i = PATH.indexOf(e.dataset.still); for (const [n, l] of [["--drop", H.m.drop], ["--side", H.m.side]]) e.style.setProperty(n, ((l && l[i]) || 0) + "px"); } } // the still pictures
function along(y) {
  const k = H.m.knots; if (y <= k[0][0]) return 2;
  for (let i = 1; i < k.length; i++) if (y < k[i][0]) { const [a, pa] = k[i - 1], [b, pb] = k[i]; return lerp(pa, pb, ease((y - a) / (b - a))); }
  return 6;
}
function tick() {
  if (!H) return;
  H.raf = 0;
  if (!H.root.isConnected) return unmountHome();
  const fresh = H.dirty && !H.live; if (H.dirty) { H.dirty = false; measure(); } // fresh: a new size, so the names and lines on the still picture get new places
  const y = (H.y = Math.max(0, scrollY)), m = H.m, { sv, vh } = m, s = {};
  // where are we?
  const fk = m.calm ? (y > m.full ? 1 : 0) : clamp((y - m.f0) / (0.5 * sv));
  s.zone = y < m.full ? 0 : y < m.l0 ? 1 : 2;
  s.p = s.zone === 0 ? ease(clamp((y - (touch ? 0.12 : 0.03) * sv) / (m.f0 - 0.28 * sv))) : s.zone === 1 ? along(y) : 7; // touch: the camera waits until the headline has left the hills
  const gone = (i) => m.stack && y + 30 > m.wins[i][1] && y + m.sh > m.wins[i + 1][0]; // two windows (phones, upright tablets): the upper one has left the screen, so the lines and names belong to the lower one
  s.act = s.zone === 0 ? (y < 0.62 * sv ? "hero" : s.p > 0.75 ? "gate" : "fly") : s.zone === 2 ? "night" : (m.stack ? y > m.p0 - 0.5 * m.sh : s.p > PLAN + 0.5) || gone(1) || (!m.stack && y > m.p0 - 0.94 * sv) ? "prices" : y + (m.stack ? 0.55 : 0.44) * sv > m.c2 || gone(0) ? "numbers" : "where";
  s.block = s.act === "prices" ? PRICED[clamp(Math.round(s.p) - FIRST, 0, 2)] : null;
  s.named = s.block && y > m.p0 - 0.5 * sv && y < m.p0 + m.PL + 0.3 * sv ? s.block : null; // the block in the bar, only while its price card is on the screen
  s.covered = (s.zone === 1 && fk === 1 && y + vh <= m.filmEnd + 1) || (y >= m.l0 && y + vh <= m.n0 + 1) || document.body.classList.contains("mapopen");
  frame(y, s); camera(s); filmTick(y, fk); wipeTick(y); head(y, fk);
  const fade = 1 - clamp((y - (m.phone ? 0.12 : 0.22) * sv) / ((m.phone ? 0.24 : 0.34) * sv)); if (fade !== H.fade) { H.fade = fade; H.end.style.opacity = fade < 1 ? fade.toFixed(3) : ""; H.end.style.visibility = fade ? "" : "hidden"; } // the white text of the first screen never stands on the bright sky
  if (!H.signed) { // the words dissolve just before they reach the header (its text would lie on them)
    const cut = Math.round(clamp(y + m.hdr - m.h1[0] + 6, -48, m.h1[1] + 8)), soft = Math.round(clamp(y, 0, 48)), k = y > 1 && cut > -48 ? cut + " " + soft : "";
    if (k !== H.cut) { H.cut = k; H.h1.style.webkitMaskImage = H.h1.style.maskImage = k ? `linear-gradient(transparent ${cut}px,#000 ${cut + soft}px)` : ""; }
  }
  if (!m.stack) { // wide screens: the words of the two places on the land go before the camera flies on
    fadeTo(H.cols[0], 1 - clamp((y - m.c2 + 0.6 * sv) / (0.2 * sv))); fadeTo(H.cols[1], Math.min(clamp((y - m.c2 + 0.38 * sv) / (0.28 * sv)), 1 - clamp((y - m.c2 - m.hold + 0.5 * sv) / (0.2 * sv))));
  } else for (const c of H.cols) fadeTo(c, 1);
  shadeTo(s.zone !== 1 || m.stack ? 0 : y < m.c2 ? H.cols[0].fade : 1, m.stack || y < m.c2 ? 0 : Math.round(clamp(m.p0 - y, 0, 1.4 * m.sh)));
  H.ridge.classList.toggle("gone", (H.live ? s.p : H.shown) > 0);
  if (s.block && s.block !== H.pan) panel(s.block);
  const news = s.act !== H.s.act || s.block !== H.s.block;
  H.s = s; overStill();
  if (news || fresh) { names(s); overlay(); } else if (!H.live) { if (shown() !== H.seen) overlay(); moved(); } // without the live land no frame says that the camera moved
  sign(y);
  H.root.classList.toggle("typing", !!H.typing);
}

// wide screens: the shade under the words goes with them and comes up with the price panel (v: how strong, d: how far below its place). The lines on the land end before the words only where the words are
function shadeTo(v, d) {
  const e = H.shade; if (e.so !== v) { e.so = v; e.style.setProperty("--so", v); } if (e.sy === d) return; e.sy = d; e.style.setProperty("--sy", d + "px"); edge();
}
// the words stay reachable for the keyboard while they are faded: only the pointer goes through them
function fadeTo(e, v) { v = Math.round(v * 100) / 100; if (e.fade === v) return; e.fade = v; e.style.opacity = v < 1 ? v : ""; e.classList.toggle("faint", v < 0.5); }

// the bar on a phone says which block the call is about
function barName(b) { const e = H.bar.querySelector(".rose"), t = b && H.m && H.m.phone && H.m.vw > 366 ? "Book a call: Block\u00a0" + b : "Book a call"; if (e && e.textContent !== t) e.textContent = t; }
// ---------------------------------------------------------------- the camera and the pictures
function camera(s) {
  const o = H.s;
  if (L) {
    if (s.covered !== o.covered) L.sleep(s.covered);
    if (s.zone !== o.zone || o.p === undefined || (H.m.stack && H.nth !== H.was)) L.jump(s.p); else if (s.p !== o.p) L.set(s.p); H.was = H.nth; // stack: a new window starts at its own place, the window above it keeps its picture
  }
  if (s.named !== o.named) barName(s.named);
  if (s.act !== o.act || s.block !== o.block) {
    H.stage.dataset.shade = s.act === "hero" ? "foot" : !H.m.stack && s.act === "numbers" ? "ends" : !H.m.stack && (s.act === "where" || s.act === "prices") ? "side" : s.act === "night" ? "night" : "";
    if (L) { const other = s.zone !== o.zone; edge(s.act); L.areas(s.act === "numbers" ? 1 : 0, s.act === "numbers" ? 900 : 250); L.lines(s.act === "numbers" ? 1 : s.act === "prices" ? 0.6 : 0, other ? 0 : 700); L.route(s.act === "where" ? 1 : 0, other && s.act !== "where" ? 0 : s.act === "where" ? 1500 : 400); L.focus(H.hover || s.block); }
  }
  if (!H.live) pictures(H.m.stack ? Math.max(H.nth, s.p) : s.p); // stack: every window opens with its own picture
}
// the land comes in with its window, like a picture on the page: it stands lower while the upper edge of the window is still on the screen (0.86: a little slower
// than the page, so it lies deeper). On a phone two windows can be open at once: the upper one keeps its own picture until it has left the screen
function frame(y, s) {
  const m = H.m, list = s.zone === 1 ? m.wins : s.zone === 2 ? [[m.n0, 1e9, "night", 7]] : []; let i = list.length - 1; while (i > 0 && list[i][0] >= y + m.sh) i--;
  const w = list[i], top = w ? clamp(w[0] - y, 0, m.sh) : 0, u = top > 0 && list[i - 1], low = top * (m.calm ? 1 : 0.86);
  H.strip = u && u[1] > y ? { y: (u[1] + w[0]) / 2 - y, p: along(w[0] - m.sh), names: s.act === u[2] } : null; H.nth = w ? w[3] : 0; H.mine = !m.stack || !w || s.act === w[2] || !!(H.strip && H.strip.names); // mine: the window of these names is on the screen
  H.top = H.strip && H.strip.names ? 0 : top; // the upper edge of the window that has the names
  if (L) L.frame(low, H.strip);
  if (low !== H.low) { H.low = low; H.stills.style.transform = H.shade.style.transform = lower(low); }
  if (!H.live) { upper(H.strip); for (const e of H.stage.querySelectorAll(".road,.rims")) lay(e); }
}
const lower = (d) => (d ? `translateY(${d.toFixed(1)}px)` : "");
function upper(q) { // without the live land: the picture in the upper window
  let e = H.stage.querySelector(".stills2"); if (!q) { if (e) e.remove(); return; }
  if (!e) { e = document.createElement("div"); e.className = "stills2"; H.stills.after(e); }
  const k = PATH[Math.round(q.p)]; if (e.dataset.k !== k) { e.dataset.k = k; e.innerHTML = still(k).replace(' loading="lazy"', ""); e.firstElementChild.classList.add("on"); drops(); }
  e.style.clipPath = `inset(0 0 calc(100% - ${q.y.toFixed(0)}px) 0)`;
}
function pictures(p) { // without the live land: the picture of the nearest view, with a soft change
  const i = Math.round(p);
  for (const j of [i, i + 1]) if (PATH[j] && Math.abs(p - j) < 0.95 && !H.stills.querySelector(`[data-still="${PATH[j]}"]`)) { H.stills.insertAdjacentHTML("beforeend", still(PATH[j]).replace(' loading="lazy"', "")); drops(); }
  if (H.shown === i) return; H.shown = i;
  const img = H.stills.querySelector(`[data-still="${PATH[i]}"] img`);
  const show = () => { if (!H || H.shown !== i) return; for (const e of H.stills.children) e.classList.toggle("on", e.dataset.still === PATH[i]); H.pic = i; overlay(); moved(); };
  if (!img || (img.complete && img.naturalWidth)) show(); else img.decode().then(show, show);
}
// lines over the still pictures (the live land draws its own). They move with their picture and stay inside its window
const lay = (e) => { e.style.transform = H.strip ? "" : lower(H.low); e.style.clipPath = H.strip ? `inset(0 0 calc(100% - ${H.strip.y.toFixed(0)}px) 0)` : ""; };
function sheet(name, on, html) {
  let e = H.stage.querySelector("." + name); if (!on) { if (e) e.classList.remove("on"); return null; }
  if (!e) { H.stage.insertBefore(document.createRange().createContextualFragment(`<svg class="${name}">${html}</svg>`), H.stage.querySelector(".shade")); e = H.stage.querySelector("." + name); }
  lay(e); return e;
}
const path = (pts) => "M" + pts.map((q) => q.x.toFixed(1) + "," + q.y.toFixed(1)).join("L");
function overlay() { H.seen = shown(); road(); rims(); }
function road() { // Park Road from the main gate. Its far end has an arrow and a name (names())
  const e = sheet("road", !H.live && H.s.act === "where" && (H.pic === 2 || (H.strip && H.strip.names)) && route && views, '<path pathLength="1"/><path pathLength="1"/>'); if (!e) return;
  const d = path(soften(route, false, 0.3).map(([x, z]) => place([x, 0.03, z], 2)).filter((q) => q && !q.behind)); for (const k of e.children) k.setAttribute("d", d);
  void e.getBoundingClientRect(); e.classList.add("on");
}
function rims() { // the borders of the blocks: a thin line around each of them beside "Every plot has a number", the rose line around the block of the price card
  const s = H.s, m = H.m, i = shown(), one = s.act === "prices" && s.block && i === FIRST + PRICED.indexOf(s.block) ? s.block : "";
  const e = sheet("rims", !H.live && borders && views && (one || (s.act === "numbers" && i === PLAN)), '<defs><linearGradient id="rimrest" x1="0" x2="0" y1="0" y2="1"><stop offset=".2" stop-color="#06252A" stop-opacity="0"/><stop offset=".5" stop-color="#06252A" stop-opacity=".34"/></linearGradient></defs><path class="rest"/><path class="glow" pathLength="1"/><path class="rim" pathLength="1"/>'); if (!e) return;
  const k = [one, i, m.set, m.sw, m.sh, m.drop && m.drop[i], m.side && m.side[i]].join(); if (e.dataset.k === k) return void e.classList.add("on");
  const d = (one ? borders[one].map(calmRim) : net.map(points)).map((l) => path(l.map(([x, y]) => { const [a, c] = plan2(x, y); return place([a, -0.006, c], i); })) + (one ? "Z" : "")).join(""), [rest, glow, rim] = e.querySelectorAll("path");
  e.dataset.k = k; e.classList.toggle("one", !!one); rest.setAttribute("d", one ? `M0,0H${m.sw}V${m.sh}H0Z${d}` : ""); glow.setAttribute("d", one ? d : ""); rim.setAttribute("d", d);
  e.style.transition = "none"; e.classList.remove("on"); void e.getBoundingClientRect(); e.style.transition = ""; e.classList.add("on");
}
// where a point of the land is on the screen, from the camera of a still picture (cover, centred)
function place(p, i) {
  const v = views && views[PATH[i] + "-" + H.m.set]; if (!v) return null;
  const { sw, sh } = H.m, sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], cr = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], un = (a) => { const l = Math.hypot(...a); return a.map((t) => t / l); };
  const f = un(sub(v.look, v.pos)), r = un(cr(f, [0, 1, 0])), u = cr(r, f), d = sub([p[0], p[1] || 0, p[2]], v.pos), z = dot(d, f), k = Math.max(sw / (2 * v.tx), sh / (2 * v.ty));
  return { x: sw / 2 + (dot(d, r) / z) * k + ((H.m.side && H.m.side[i]) || 0), y: sh / 2 - (dot(d, u) / z) * k + ((H.m.drop && H.m.drop[i]) || 0), behind: z <= 0 };
}
const shown = () => (H.strip && H.strip.names ? Math.round(H.strip.p) : H.pic || 0); // without the live land: the picture that has the names
const spot = (p) => { if (H.live && L) return L.project(p); const q = place(p, shown()); if (q && !(H.strip && H.strip.names)) q.y += H.low || 0; return q; };

// the first picture is on the screen (or three seconds are over)
const painted = () => new Promise((f) => {
  const is = (l) => l.some((e) => e.name === "first-contentful-paint"); if (is(performance.getEntriesByType("paint"))) return f(); setTimeout(f, 3000);
  try { new PerformanceObserver((l, o) => { if (is(l.getEntries())) { o.disconnect(); setTimeout(f, 60); } }).observe({ type: "paint", buffered: true }); } catch {}
});
// the light version of the living first screen (src/land-lite.js), without the live land. full: this device gets no live land, or the live land has no moving light here (too slow): clouds, evening and night. Else only the clouds, until the live light is there
const lively = () => !saver() && !reduce() && (!/[?&]test\b/.test(location.search) || /[?&]life\b/.test(location.search));
async function easy(full) {
  const h = H; if (!h || !lively()) return; if (full) { h.easy = true; h.root.classList.add("easy"); } if (!h.lites) h.lites = import("./land-lite.js").catch(() => ({}));
  const { makeLite } = await h.lites; if (!makeLite || H !== h || (!h.easy && h.root.classList.contains("living"))) return; if (!h.m) measure();
  if (!h.lite) { h.lite = makeLite({ stage: h.stage, before: h.shade, set: h.m.set, ver: V ? "?v=" + V : "", onSky: sky, onAside: stepAside }); h.lite.size(h.m.sw, h.m.sh, h.m.set); h.lite.heaven(h.m.sky); drops(); if (/[?&]test\b/.test(location.search)) window.__lite = h.lite; }
  if (h.easy) h.lite.all(); ask();
}
function overStill() { if (!H.lite) return; const s = H.s, map = document.body.classList.contains("mapmode"); H.lite.here(s.zone === 0 && !s.covered && (H.live ? s.p === 0 && !map && L.home : !H.pic), s.zone === 0 && (map || s.covered)); } // is the first picture on the screen, and does it stand still? Then the light version lies over it
// the live land: it comes after the first picture, never in the way of it
function startLand() {
  fetchViews();
  if (L) { attach(); return; }
  const air = !window.WebGL2RenderingContext || !window.DecompressionStream; if (dead || air) painted().then(() => later(() => easy(true)));
  if (dead || starting || saver() || reduce() || air) return;
  const go = () => {
    if (starting || dead || !H) return;
    starting = (async () => {
      const { makeLand } = await import("./land.js");
      if (!H) { starting = null; return; }
      canvas = document.createElement("canvas"); canvas.setAttribute("aria-hidden", "true"); H.stage.insertBefore(canvas, H.stage.querySelector(".lite,.shade"));
      if (!H.m) measure();
      canvas.style.cssText = `width:${H.m.sw}px;height:${H.m.sh}px`;
      landSet = H.m.set;
      const l = await makeLand({ canvas, world: () => G.world, set: landSet, fine: /-x\.webp/.test(H.stills.querySelector('[data-still="hero"] img')?.currentSrc || ""), path: PATH, version: V, baseUrl: "land/", reduced: false, drop: H.m.drop, side: H.m.side, before: () => { if (H && H.raf) { cancelAnimationFrame(H.raf); tick(); } }, onFrame: moved, onSky: lit, onAside: stepAside, onTired: () => easy(true), onLost: lost, strict: !/[?&](test|demo)\b/.test(location.search) }); // strict: not in the tests, they have no graphics card
      while (H && !dead && !l.has(H.s.p || 0)) { l.jump(H.s.p || 0); await new Promise((r) => setTimeout(r, 200)); } // slow network: the still pictures stay until the land has its own
      if (dead) return l.dispose();
      L = l; if (!H) { L.sleep(true); return; }
      if (new URLSearchParams(location.search).has("test")) window.__land = L;
      attach();
    })().catch((e) => { console.warn("The live land did not start:", e && e.message); lost(); });
  };
  painted().then(() => setTimeout(() => { if (H && !dead && !H.root.classList.contains("living")) easy(false); }, 2500)); // a slow network: the clouds do not wait for the live land
  const idle = () => painted().then(() => (window.requestIdleCallback ? requestIdleCallback(go, { timeout: 1500 }) : setTimeout(go, 400)));
  if (document.readyState === "complete") idle(); else addEventListener("load", idle, { once: true });
}
function attach() {
  if (canvas.parentNode !== H.stage) H.stage.insertBefore(canvas, H.stage.querySelector(".lite,.shade"));
  canvas.style.cssText = ""; H.s = {}; H.dirty = true; H.live = true; H.signed = null; L.heaven(H.m.sky);
  tick(); later(() => { if (L && H && G.geo) L.setGeo(G.geo); }); // the plan on the land is a longer sum: in a quiet moment
  requestAnimationFrame(() => { if (H && H.live) H.stage.classList.add("live"); });
  L.live(!/[?&]test\b/.test(location.search) || /[?&]life\b/.test(location.search)); lit(L.sky); if (L.tired) easy(true); // in a test the light stands still, so that two pictures of one place are equal
}
// the living light of the first screen (src/land-life.js): clouds, sunset, night. The words on the sky and the button go with it
const lit = (v) => { if (H && H.lite) { if (H.lite.full) return; if (v) { H.lite.stop(); H.lite = null; } } sky(v); }; // from the live land. Its light is there: the clouds of the light version go
function sky(v, eve = true) { // eve: the light version keeps the strip of hills until the evening
  if (!H) return; const [now, ready] = v.split(" "), b = H.root.querySelector("[data-daynight]"), night = now === "night"; H.dark = night;
  H.root.classList.toggle("living", !!now && eve); H.root.classList.toggle("nightsky", night); b.classList.toggle("in", !!ready);
  if (ready) { b.lastChild.textContent = night ? "Day" : "Night"; b.setAttribute("aria-label", night ? "Show the land in the day" : "Show the land at night"); }
  if (H.toned) tone(...H.toned); ask();                                               // the menu and the headline change in the same moment
}
const later = (f) => (window.requestIdleCallback ? requestIdleCallback(f, { timeout: 1500 }) : setTimeout(f, 500));
let turns = 0;
async function turned() { // the phone was turned: the other set of pictures. First the still picture of this place is ready under the land, then the old land goes: so the first screen never shows in between. Without a network the old land stays. Under an open plan nobody sees the change, and the way back ends at the right picture
  const my = ++turns, no = () => my !== turns || !H || !L || H.typing || H.m.set === landSet, soft = () => { if (my === turns && H) H.stills.classList.remove("cut"); }, at = () => (H.m.stack ? Math.max(H.nth, H.s.p) : H.s.p), wait = (ms) => new Promise((r) => setTimeout(r, ms));
  for (let n = 0, ok = false; !ok;) {
    if (no() || n > 60) return soft();
    if (flight) { await wait(120); continue; }                                        // the camera is on its way to the plan or back
    const i = Math.round(at()); H.stills.classList.add("cut"); pictures(at()); const img = H.stills.querySelector(`[data-still="${PATH[i]}"] img`);
    if (H.pic === i && img && img.complete && img.naturalWidth) { await img.decode().catch(() => {}); if (no()) return soft(); ok = !flight && Math.round(at()) === i; }
    if (!ok) await wait(n++ < 10 ? 60 : 250);
  }
  const s = H.stills; setTimeout(() => s.classList.remove("cut"), 700); L.dispose(); L = null; canvas.remove(); canvas = null; starting = null; sky(""); stepAside();
  H.live = false; H.shown = null; H.signed = null; H.stage.classList.remove("live", "sign"); H.s = {}; ask(); startLand();
}
function lost(e) {
  dead = true; if (e && e.message === "too slow") try { sessionStorage.setItem("wh_still", "1"); } catch {} // the next page load starts with the still pictures
  try { if (L) L.dispose(); } catch {} L = null; if (canvas) canvas.remove(); canvas = null; flight = null; sky(""); stepAside();
  if (H) { H.live = false; H.shown = null; H.signed = null; H.stage.classList.remove("live", "sign"); H.s = {}; ask(); easy(true); }
}
export function geoReady() { later(() => { if (L && G.geo) L.setGeo(G.geo); if (H) { H.s = {}; ask(); } }); }
function fetchViews() {
  if (views) return;
  fetch("land/land.json" + (V ? "?v=" + V : "")).then((r) => r.json()).then((j) => { views = j.views; route = j.route; borders = j.rims; net = j.net || []; if (H) { H.dirty = true; ask(); } }).catch(() => {});
}

// the headline stands in the sky behind the hills: the live land draws the same words behind the ridge
function sign(y) {
  const m = H.m, h1 = H.h1; if (!H.live || !L || touch || H.easy) { if (H.signed) { H.signed = null; H.stage.classList.remove("sign"); if (L) L.sign(null); } return; }
  if (H.signed && y > H.signed.gone) { if (!H.signed.off) { H.signed.off = true; L.sign(null); } return; }
  if (!H.signed) {
    if (y > m.sv || (document.fonts && !document.fonts.check("40px Gloock"))) return;
    const rise = h1.getAnimations ? h1.getAnimations().find((a) => a.playState === "running") : null; if (rise) { rise.finished.then(ask, () => {}); return; }
    const r = h1.getBoundingClientRect(), cs = getComputedStyle(h1), fs = parseFloat(cs.fontSize), pad = fs * 0.25, dpr = Math.min(2, devicePixelRatio || 1), c = document.createElement("canvas");
    c.width = Math.ceil((r.width + pad * 2) * dpr); c.height = Math.ceil((r.height + pad * 2) * dpr);
    const g = c.getContext("2d"); g.scale(dpr, dpr); g.font = `${fs}px Gloock`; g.fillStyle = "#06252A"; g.textBaseline = "alphabetic";
    const ls = parseFloat(cs.letterSpacing) || 0, ws = parseFloat(cs.wordSpacing) || 0, own = "letterSpacing" in g && "wordSpacing" in g; if (own) { g.letterSpacing = ls + "px"; g.wordSpacing = ws + "px"; }
    const up = g.measureText("H").fontBoundingBoxAscent;
    for (const w = document.createTreeWalker(h1, 4); w.nextNode(); ) { // every piece of text at its own place, so nothing jumps when the picture takes the words over
      const t = w.currentNode.data, rg = document.createRange(); rg.selectNodeContents(w.currentNode); const b = rg.getClientRects()[0]; if (!b || !t.trim()) continue;
      const x = b.left - r.left + pad, yy = b.top - r.top + pad + up;
      if (own) g.fillText(t, x, yy); else for (let i = 0; i < t.length; i++) g.fillText(t[i], x + g.measureText(t.slice(0, i + 1)).width - g.measureText(t[i]).width + i * ls + (t.slice(0, i).split(" ").length - 1) * ws, yy);
    }
    H.signed = { c, sw: m.sw, sh: m.sh, pad, x: r.left - pad, y: r.top + scrollY - pad, w: r.width + pad * 2, h: r.height + pad * 2, gone: r.bottom + scrollY + pad };
    H.stage.classList.add("sign");
  }
  const s = H.signed; s.off = false; L.sign(s.c, { x: s.x, y: s.y - y, w: s.w, h: s.h, pad: s.pad, cut: y > 1 ? [m.hdr + 6 - Math.max(0, 46 - y), Math.min(y, 48)] : null }); // the words dissolve before they reach the header
}

// ---------------------------------------------------------------- names on the land
// where the name of a block stands: on a plot in the middle of the part that a visitor sees beside the card.
// i: the place of the camera (PLAN: all blocks, from FIRST on: one block). A list of [x, z] by block, worked out once for a screen size.
function middles(i) {
  const m = H.m; if (m.mid[i]) return m.mid[i];
  const one = i >= FIRST, free = !one && m.free, low = one ? m.win : free ? free[1] : m.sh, side = free ? 0 : m.colR, high = free ? free[0] : 10, spots = [];
  for (const b of one ? [PRICED[i - FIRST]] : Object.keys(G.geo.blocks)) {
    const g = G.geo.blocks[b]; let seen = [];
    for (const p of g.plots) { const [x, z] = plan2(p.cx, p.cy), q = place([x, 0.02, z], i); if (q && !q.behind && q.x > side + 24 && q.x < m.sw - 24 && q.y > high && q.y < low - 14) seen.push([q.x, q.y, x, z]); }
    if (!seen.length) { const [x, z] = plan2(g.label[0], g.label[1]), q = place([x, 0.02, z], i); seen = [[q ? q.x : 0, q ? q.y : 0, x, z]]; }
    const mean = (k) => seen.reduce((a, e) => a + e[k], 0) / seen.length;
    spots.push({ b, seen, x: mean(0), y: one ? clamp(mean(1) + 14, 124, low - 24) : mean(1), lo: Math.min(...seen.map((e) => e[0])), hi: Math.max(...seen.map((e) => e[0])) }); // one block: its plate needs room above
  }
  // all letters: every one gets a column of its own, so that the line of one never runs through the plate of another
  const gap = m.phone ? 27 : 48; for (let n = 0; n < 60; n++) for (const a of spots) for (const c of spots) if (a !== c && a.x <= c.x && c.x - a.x < gap) { const d = (gap - c.x + a.x) / 2; a.x = Math.max(a.lo, a.x - d); c.x = Math.min(c.hi, c.x + d + 0.01); }
  const out = {}; for (const t of spots) { const far = (e) => ((e[0] - t.x) * (one ? 1 : 4)) ** 2 + (e[1] - t.y) ** 2; out[t.b] = t.seen.reduce((a, e) => (far(e) < far(a) ? e : a)).slice(2); }
  return (m.mid[i] = out);
}
function names(s) {
  const want = new Map();
  if (s.act === "gate") want.set("Main gate", { html: "Main gate", p: GATE });
  if (s.act === "where") { const short = H.m.phone || (!H.m.stack && innerWidth < 1440); const few = innerWidth < 350 || (!H.m.stack && H.m.sh <= 480); for (const [t, x, h, z, a, near] of PLACES) if (!few || !t.startsWith("COMSATS")) want.set(t, { html: few && !H.m.phone ? t.replace(/^To the |, 10 km/g, "") : short ? t.replace(/ University|, 10 km/, "") : t, p: [x, h, z], a, ...near, ...(near && near.tall && !H.m.phone && { stem: Math.round((H.m.stack ? near.tall : near.wide) * innerWidth) }) }); want.set("Margalla Hills", { html: "Margalla Hills", p: HILLS[H.m.set], a: 0 }); } // few: no room for COMSATS, and the headline and the list name it already
  const letters = s.act === "numbers" ? (G.geo ? Object.keys(G.geo.blocks) : []) : s.block ? [s.block] : [];
  for (const b of letters) { if (G.geo && G.geo.blocks[b]) { const [x, z] = middles(s.block ? FIRST + PRICED.indexOf(b) : PLAN)[b]; want.set("b" + b, { html: s.block ? "Block " + b : b, p: [x, 0.02, z], cls: "blk" + (s.block ? " hot" : "") }); } }
  if (H.hover && !want.has("h")) want.set("h", H.hoverTag);
  for (const [k, t] of H.tags) if (!want.has(k)) { t.want = false; t.el.classList.remove("on"); }
  let n = 0; for (const [k, w] of want) {
    let t = H.tags.get(k);
    if (!t) { const el = document.createElement("div"); H.tagbox.append(el); t = { el }; H.tags.set(k, t); }
    t.el.className = "tag " + (w.cls || "") + (w.under ? "under" : w.way ? "way" : "") + (t.el.classList.contains("on") ? " on" : "");
    if (t.html !== w.html) { t.html = w.html; t.el.innerHTML = `<span>${w.html}</span>`; }
    const r = t.el.firstElementChild; t.w = r.offsetWidth; t.h = r.offsetHeight; t.under = !!w.under; t.stem0 = w.under || w.stem || parseFloat(getComputedStyle(t.el).getPropertyValue("--stem")) || 44;
    t.p = w.p; t.way = w.way; t.a = w.a || 0; t.rank = n++; t.want = true;
  }
  moved();
}
function moved() { // after every drawn frame of the land
  if (!H || !H.m) return; overStill();
  if (flight && L) return flight(L.sheet(), L.flown);
  const W = H.m.sw, B = H.m.sh, p = (H.strip && H.strip.names ? H.strip.p : H.s.p) || 0, side = H.s.zone === 1 ? left(H.s.act) : 0, free = H.s.act === "numbers" && H.m.free, roof = free ? free[0] - 6 : Math.max(H.m.phone && H.hdr.classList.contains("away") ? 0 : H.m.hdr, H.top || 0), low = free ? free[1] : H.strip && H.strip.names ? Math.min(B, H.strip.y) : B, list = []; // roof: the menu (a phone puts it away on the way down), the upper edge of the window, or the title above the scheme. low: two windows are open, the names belong to the upper one, so none stands in the lower one
  const own = H.s.block ? FIRST + PRICED.indexOf(H.s.block) : { gate: 1, where: 2, numbers: PLAN }[H.s.act] ?? Math.round(p), rest = H.mine && (H.live ? Math.abs(p - own) < 0.35 : shown() === own); // the live camera is near the place of these names, or their picture is on the screen
  for (const t of H.tags.values()) {
    if (!t.want) continue;
    const q = spot(t.p); if (!q) continue;
    t.q = q; const see = rest && !(t.way && H.live && L.driven < 0.98) && !q.behind && q.x > Math.max(8, side) && q.x < W - 8 && (t.under ? q.y > roof + 8 && q.y + t.stem0 + t.h < low - 6 : q.y - t.h > roof + 13 && q.y < low - 8);
    t.el.classList.toggle("on", see); if (see) list.push(t);
  }
  list.sort((a, b) => !!b.way - !!a.way || b.q.y - a.q.y); // the end of the road has a fixed place. Then from near to far: a plate that would cover another one gets a longer line, or moves a little to the side. It never lies on the menu
  // beside "On Park Road" no line goes through another name: a name without a place chooses first at the next try. Then one stays away: this one, or the least important one (the first three in the list always stay)
  const lid = roof - 12, neat = H.s.act === "where", tight = neat && !H.m.stack && B <= 480, went = new Set(), through = (x, a, b, d) => neat && x > d.x0 - 4 && x < d.x1 + 4 && a < d.y1 && b > d.y0; let rows = list, out;
  do { // no room for one of them: the farthest one stays away, and the others find their places again
    const done = []; out = null;
    for (const t of rows) {
      const { q, w, h } = t, own = t.a > 0 ? -14 : t.a < 0 ? 14 - w : -w / 2, first = Math.min(t.stem0, q.y - h - roof - 4); let x0 = 0, stem = first, free = false, best = null; // near the menu: a shorter line
      if (t.way) { const f = spot(t.way), wide = !H.m.stack && q.x - w - 18 > side + 4; x0 = wide ? q.x - w - 18 : clamp(q.x + 18 - w, 8, W - w - 8); t.x0 = x0; t.up = wide ? -h / 2 : 13; t.el.style.setProperty("--turn", Math.atan2(q.y - f.y, q.x - f.x).toFixed(2) + "rad"); done.push({ x0, x1: x0 + w, y0: q.y - t.up - h, y1: q.y - t.up, x: q.x, y: q.y }); continue; } // before the arrow, or above it
      if (t.under) { x0 = clamp(q.x + own, Math.max(8, side), W - w - 8); t.x0 = x0; t.up = t.stem0; done.push({ x0, x1: x0 + w, y0: q.y + t.stem0, y1: q.y + t.stem0 + h, x: q.x, y: q.y }); continue; }
      for (const d of [own, own - w * 0.36, own + w * 0.36]) {
        x0 = clamp(q.x + d, Math.max(8, side), W - w - 8);
        for (stem = first; !free && q.y - stem - h >= Math.min(lid, q.y - first - h); stem += free ? 0 : 3) { const y1 = q.y - stem; free = !done.some((d) => (x0 < d.x1 + 5 && x0 + w > d.x0 - 5 && y1 - h < d.y1 + 4 && y1 > d.y0 - 4) || through(q.x, y1, q.y, d) || through(d.x, d.y1, d.y, { x0, x1: x0 + w, y0: y1 - h, y1 })) && !rows.some((o) => o !== t && o.q.x > x0 - 6 && o.q.x < x0 + w + 6 && o.q.y > y1 - h - 6 && o.q.y < y1 + 6); } // it covers no other plate and no other point
        if (free && tight) { if (!best || stem < best[1] - 9) best = [x0, stem]; free = false; } // a low window: the shortest of the three lines
        if (free) break;
      }
      if (best) [x0, stem] = best; else if (!free) out = t;
      t.x0 = x0; t.up = stem; done.push({ x0, x1: x0 + w, y0: q.y - stem - h, y1: q.y - stem, x: q.x, y: q.y });
    }
    if (out && neat && !went.has(out)) { went.add(out); rows = [...rows.filter((t) => t.way), out, ...rows.filter((t) => t !== out && !t.way)]; }
    else if (out) { const g = neat && out.rank < 3 ? rows.reduce((a, b) => (b.rank > a.rank ? b : a)) : out; g.el.classList.remove("on"); rows = list.filter((t) => rows.includes(t) && t !== g); went.clear(); }
  } while (out);
  for (const t of rows) {
    const { q, x0, up } = t, st = t.el.style; st.transform = `translate3d(${q.x.toFixed(1)}px,${q.y.toFixed(1)}px,0)`;
    if (t.s1 !== up) { t.s1 = up; st.setProperty("--st", up.toFixed(0) + "px"); }
    const dx = Math.round(x0 - q.x); if (t.dx !== dx) { t.dx = dx; st.setProperty("--dx", dx + "px"); }
  }
}

// ---------------------------------------------------------------- the pointer over the land
const onLand = (e) => e.target === H.main || (e.target.closest && !e.target.closest("a,button,input,select,textarea,label,table,dl,.formcard,.film,.light,.wipe,.pcol,.col,.heroend") && e.target.closest("main"));
function hover(e) {
  if (!L || !H.live || e.pointerType === "touch" || H.s.covered) return;
  L.pointer((e.clientX / H.m.vw) * 2 - 1, (e.clientY / H.m.vh) * 2 - 1);
  const b = (H.s.zone === 1 || H.s.act === "hero") && onLand(e) ? L.blockAt(e.clientX, e.clientY) : null;
  setHover(b, e);
}
function setHover(b) {
  if (b === H.hover) return;
  H.hover = b; H.main.style.cursor = b ? "pointer" : "";
  if (b) { const l = G.geo.blocks[b].label, [x, z] = plan2(l[0], l[1]); H.hoverTag = { html: `Block ${b}<small>see its plots</small>`, p: [x, 0.02, z], cls: "hov" }; }
  else { const t = H.tags.get("h"); if (t) { t.want = false; t.el.classList.remove("on"); H.tags.delete("h"); setTimeout(() => t.el.remove(), 320); } }
  if (L) L.focus(b || H.s.block);
  names(H.s);
}

// ---------------------------------------------------------------- the film: it opens from the main gate
function film() {
  const v = H.video; if (!v) return;
  const on = (t, f) => v.addEventListener(t, f, { signal: H.off.signal });
  const btn = H.root.querySelector('[data-film="toggle"]'), show = () => { btn.classList.toggle("paused", v.paused); btn.setAttribute("aria-label", v.paused ? "Play the film" : "Pause the film"); };
  on("play", show); on("pause", show); on("playing", bar); H.film.want = !saver() && !reduce(); show();
}
const filmTall = () => H.m.phone && H.m.vw / H.m.boxH < 1.5; // phones get the tall film. On a very low window the place for it is flat: there the wide film shows more
function filmLoad() { const v = H.video, p = filmTall(); if (v.dataset.src) return; v.dataset.src = p ? "p" : "w"; v.src = `site/film-${p ? "p1080" : saver() || H.m.phone ? "w720" : "w1080"}.mp4${FV}`; v.preload = "auto"; v.load(); }
const CH_W = [0, 4.4, 12.3], CH_P = [0, 3.57, 8.03]; // where the three parts start: the wide film, and the tall cut for phones
const ch = () => (H.video.dataset.src === "p" ? CH_P : CH_W);
function bar() { // the three lines under the film show the position in it
  if (!H || !H.video) return;
  const v = H.video, c = ch(); H.marks = H.marks || [...H.root.querySelectorAll(".filmbar li i")];
  H.marks.forEach((e, i) => e.style.setProperty("--p", clamp((v.currentTime - c[i]) / ((c[i + 1] || v.duration || 20) - c[i])).toFixed(3)));
  if (H.film.k < 1 && v.currentTime > c[1] - 0.2) v.currentTime = 0.02;             // while the film opens from the gate it shows the gate
  if (!v.paused) requestAnimationFrame(bar);
}
function filmTick(y, k) {
  const m = H.m, F = H.film, c = H.filmsec.classList, v = H.video;
  if (!v.poster && document.readyState === "complete" && y > m.f0 - 1.9 * m.sv) v.poster = `site/film-${filmTall() ? "p" : "w"}.webp${FV}`; // the first picture of the film that this screen gets
  if (H.film.want && y > m.f0 - 1.3 * m.sv && y < m.filmEnd) filmLoad();
  if (k !== F.k || F.g !== H.gate) {
    F.k = k; F.g = H.gate;
    if (k <= 0 && v.currentTime > 0.3) v.currentTime = 0; // who comes back sees the film from its first second
    c.toggle("shut", k <= 0); c.toggle("full", k >= 1); c.toggle("open", k > 0.72);
    if (k > 0 && k < 1) { // the whole picture grows out of the gate, from the size of a stamp to the full width
      const W = m.vw, B = m.boxH, g = H.gate || { x: W / 2, y: m.vh * 0.6 }, e = easeIO(k), z = lerp(m.phone ? 0.36 : 0.17, 1, e), st = H.box.style;
      st.transform = `translate3d(${((g.x - W / 2) * (1 - e)).toFixed(1)}px,${((g.y - B / 2) * (1 - e)).toFixed(1)}px,0) scale(${z.toFixed(4)})`;
      st.opacity = clamp(k / 0.08).toFixed(3); st.setProperty("--r", ((8 * (1 - e)) / z).toFixed(1) + "px"); st.setProperty("--b", ((2 * (1 - e)) / z).toFixed(1) + "px");
    } else H.box.style.cssText = "";
  }
  const see = k > 0.3 && y < m.filmEnd - 0.3 * m.sv && !document.hidden && !document.body.classList.contains("mapmode");
  if (see && F.want && v.paused && v.dataset.src) v.play().catch(() => {}); else if (!see && !v.paused) v.pause();
}
function filmClick(k) {
  const v = H.video; filmLoad();
  if (k === "toggle") { H.film.want = v.paused; if (v.paused) v.play().catch(() => {}); else v.pause(); return; }
  const t = ch()[+k] + (+k ? 0.3 : 0.02); H.film.want = true; // after the soft change of picture
  const seek = () => { v.currentTime = t; v.play().catch(() => {}); bar(); };
  if (v.readyState >= 1) seek(); else v.addEventListener("loadedmetadata", seek, { once: true });
}

// ---------------------------------------------------------------- the plot and the home: the picture changes behind an edge that follows the scroll
function wipeTick(y) {
  // first the camera stands near the empty plot. It moves back while the home comes, so the whole home is in the picture. ox: the point that stays in its place (home.css: transform-origin)
  const m = H.m, q = clamp((y - m.z0) / m.ZL), a = ease(clamp((q - 0.08) / 0.3)), b = ease(clamp((q - 0.7) / 0.22)), z = reduce() ? 1 : 1 + (m.tall ? 0.24 : 0.16) * (1 - ease(clamp(q / 0.36))), ox = m.tall ? 0.96 : 0.08, st = H.wipe.style;
  if (H.wa === a && H.wb === b && H.wz === z) return; H.wa = a; H.wb = b; H.wz = z;
  st.setProperty("--a", a.toFixed(4)); st.setProperty("--b", b.toFixed(4)); st.setProperty("--z", z.toFixed(4));
  st.setProperty("--edge", (1 - ox - z * (1 - a - ox)).toFixed(4)); st.setProperty("--eo", a > 0.002 && a < 0.998 ? 1 : 0); H.wipe.classList.toggle("home", a > 0.5);
}

// ---------------------------------------------------------------- the prices: one card, three blocks
function panel(b) {
  const was = H.root.querySelector(`[data-panel="${H.pan}"]`), now = H.root.querySelector(`[data-panel="${b}"]`), i = PRICED.indexOf(b); H.pan = b;
  const bars = (e) => [...e.querySelectorAll("tr")];
  if (!reduce()) { // the bars grow from the last block's values to this block's values
    const from = bars(was).map((r) => r.style.getPropertyValue("--v")), to = bars(now).map((r) => r.style.getPropertyValue("--v"));
    bars(now).forEach((r, k) => { r.classList.add("still"); r.style.setProperty("--v", from[k]); }); void now.offsetWidth;
    bars(now).forEach((r, k) => { r.classList.remove("still"); r.style.setProperty("--v", to[k]); });
  }
  for (const p of H.root.querySelectorAll(".pan")) { p.classList.toggle("on", p === now); p.inert = p !== now; }
  for (const t of H.root.querySelectorAll("[data-tab3]")) { const on = t.dataset.tab3 === b; t.setAttribute("aria-selected", on); t.tabIndex = on ? 0 : -1; }
  H.root.querySelector(".tabs3").style.setProperty("--i", i);
}

// ---------------------------------------------------------------- the header and the bar at the bottom of a phone
function tone(y, fk) { // the colour of the menu goes with the picture behind it
  const m = H.m, at = y + m.hdr / 2; let t = "ink"; H.toned = [y, fk];
  if (at >= m.n0) t = "light"; else if (at >= m.m0) t = "paper"; else if (at >= m.z0) t = "light"; else if (at >= m.l0) t = at < m.e1 ? "dark" : "paper";
  else if (at >= m.filmEnd) t = m.phone && at < m.wins[0][1] ? "ink" : "light"; else if (fk > 0.8) t = "light"; // a phone: first a pale sky, then the land from above
  else if (H.dark && y < 0.4 * m.sv) t = "light";
  if (t !== "paper" && m.texts.some(([a, b]) => a < y + m.hdr + 6 && b > y + 14)) t = "dark";
  if (H.hdr.dataset.tone !== t) H.hdr.dataset.tone = t;
}
function head(y, fk) {
  const m = H.m; tone(y, fk);
  // phones: the header goes away on the way down and comes back on the way up
  const d = y - (H.lastY || 0); if (Math.abs(d) > 6 || y < 80) { const go = m.phone && d > 0 && y > 0.8 * m.sv && y < m.end - 40; if (go !== H.hdr.classList.contains("away")) { H.hdr.classList.toggle("away", go); moved(); } H.lastY = y; } // the names make room for it
  H.bar.classList.toggle("away", !!H.typing || !!H.formIn);
}
function watchButtons() { // only one rose button at a time
  const seen = new Set(), io = new IntersectionObserver((es) => { for (const e of es) e.isIntersecting ? seen.add(e.target) : seen.delete(e.target); if (H) H.root.classList.toggle("cta", seen.size > 0); }, { threshold: 0.6 });
  for (const b of H.main.querySelectorAll(".heroend .rose,.pin,.formcard")) io.observe(b);
  const fo = new IntersectionObserver((es) => { if (H) { H.formIn = es[es.length - 1].isIntersecting; ask(); } }, { rootMargin: "0px 0px -30% 0px" }); fo.observe(H.root.querySelector("#bookcard"));
  H.io.push(io, fo);
}

// ---------------------------------------------------------------- the price chart draws once, and answers the pointer and the keyboard
function chart() {
  const c = H.root.querySelector("[data-chart]"), tip = c.querySelector(".ctip"), on = (ev, f) => c.addEventListener(ev, f, { signal: H.off.signal });
  if (!reduce() && c.getBoundingClientRect().top > innerHeight) {
    c.classList.add("wait");
    const io = new IntersectionObserver(([e]) => { if (!e.isIntersecting) return; io.disconnect(); c.classList.add("drawn"); void c.offsetWidth; c.classList.remove("wait"); }, { threshold: 0.45 });
    io.observe(c); H.io.push(io);
  }
  const show = (e) => {
    const p = e.target.closest && e.target.closest(".pt"); if (!p) return;
    const [n, d, v] = p.dataset.tip.split("|"), r = p.querySelector(".dot").getBoundingClientRect(), b = c.getBoundingClientRect();
    tip.innerHTML = `<b>${v}</b>${n}, ${d}`; tip.hidden = false;
    const w = tip.offsetWidth / 2; tip.style.left = clamp(r.left + r.width / 2 - b.left, w, b.width - w) + "px"; tip.style.top = r.top + r.height / 2 - b.top + "px";
  }, hide = () => { tip.hidden = true; };
  on("pointerover", show); on("focusin", show); on("pointerleave", hide); on("focusout", hide); on("pointerout", (e) => { if (!e.relatedTarget || !e.relatedTarget.closest || !e.relatedTarget.closest(".pt")) hide(); });
}

// ---------------------------------------------------------------- the small drawings, the line of the dates and the photos: each plays once when it comes into view
function stories() {
  if (reduce()) return;
  const all = H.root.querySelectorAll(".tl > li,.st5 > li,.sizes > li,.stepend,.work,.bothpic,.wipe");
  const io = new IntersectionObserver((es) => { for (const e of es) if (e.isIntersecting) { io.unobserve(e.target); let k = 0, q = e.target; while ((q = q.previousElementSibling) && q.offsetTop === e.target.offsetTop) k++; setTimeout(() => e.target.classList.remove("wait"), k * 420); } }, { rootMargin: "0px 0px -12% 0px", threshold: 0.2 }); // steps side by side: one after the other
  for (const e of all) if (e.getBoundingClientRect().top > innerHeight * 0.8) { e.classList.add("play", "wait"); io.observe(e); }
  H.io.push(io);
  // a pointer on a drawing (or a tap) plays it again
  const again = (ev) => {
    const a = ev.target.closest && ev.target.closest(".art"), li = a && a.closest("li");
    if (!li || li.closest(".wait") || li.getAnimations({ subtree: true }).some((n) => n.playState === "running")) return;
    li.classList.remove("play"); void li.offsetWidth; li.classList.add("play");
  };
  for (const l of H.root.querySelectorAll(".tl,.st5")) { l.addEventListener("pointerover", again, { signal: H.off.signal }); l.addEventListener("click", again, { signal: H.off.signal }); }
}

// ---------------------------------------------------------------- clicks
const SECTIONS = ["home", "site", "where", "numbers", "prices", "dates", "steps", "checks", "questions", "book"];
function click(e) {
  const t = e.target, map = t.closest("[data-mapopen]"), air = t.closest("[data-around]"), film = t.closest("[data-film]"), tab = t.closest("[data-tab3]"), a = t.closest('a[href^="#"]');
  if (map) { e.stopPropagation(); return api.openMap(map.dataset.mapopen, null, null, map.tabIndex < 0 ? H.root.querySelector(`.sizes [data-size="${map.dataset.size}"]`) : map, map.dataset.size); } // a tap on the picture of the three plots does the same as its row, and the focus goes to the row
  if (air) return lookAround(air.dataset.around || H.s.block || "A");
  if (film) return filmClick(film.dataset.film);
  if (t.closest("[data-daynight]")) { if (H.lite && H.lite.full) H.lite.turn(); else if (L) L.turn(); return; }
  if (tab) return glide(H.m.rest[tab.dataset.tab3]);
  if (a && SECTIONS.includes(a.hash.slice(1)) && !e.metaKey && !e.ctrlKey) {
    e.preventDefault(); if (a.dataset.open) document.getElementById(a.dataset.open).open = true; // "What are these?" next to a price opens its answer
    if (a.classList.contains("rose") && H.s.block && H.m.phone && api.pick) api.pick(H.s.block); // the bar on a phone: the call is about the block on the screen
    const id = a.dataset.open || a.hash.slice(1), leave = () => { // straight to the answer, not to the first question
      const was = api.leaveMap(); // a link in the numbered plan ("Book a call about this plot") closes the plan; its step in the history is used again
      if (location.hash === a.hash) return; if (!was) keepPlace(); history[was ? "replaceState" : "pushState"](null, "", a.hash === "#home" ? location.pathname + location.search : a.hash);
    };
    if (S.mapOpen && !reduce()) return dip(() => { leave(); goTo(id, true, true); });
    leave(); return goTo(id, true);
  }
  // a tap or a click on a block of the land opens its numbered plan
  if (!L || !H.live || H.s.covered || !onLand(e) || !(H.s.zone === 1 || H.s.act === "hero")) return;
  const b = L.blockAt(e.clientX, e.clientY); if (b) api.openMap(b, { x: e.clientX, y: e.clientY });
}
// "Look around from the air": the view all around from above a block (src/around.js). Its code and its pictures load only now. It has a step in the browser history of its own: Back closes it
let around = null;
const aroundCode = () => import("./around.js");
async function lookAround(b) {
  if (around) return; around = {}; oneTap(); let view = null; const from = placeNow(), hold = () => requestAnimationFrame(() => { backTo(from); stepOver(); }), sorry = (t) => { around = null; api.toast(t, "err"); };
  const popped = () => view && view.close("back"), then = (to) => { stepOver(); if (/^#plan/.test(to)) api.openMap(to.slice(-1).toUpperCase(), null); else { keepPlace(); if (location.hash !== to) return (location.hash = to); api.pick(to.slice(-1).toUpperCase()); goTo("book", true); } }; // the address is there already: nothing would happen by itself
  const code = await aroundCode().catch(() => null); if (!code) return sorry("The view did not load. Check your internet connection, then reload the page."); if (!H) return (around = null);
  view = code.openAround({ block: b, book: (k) => "#book-" + k.toLowerCase(), plan: (k) => "#plan-" + k.toLowerCase(), onClose(how, to) {
    around = null; oneTap(); removeEventListener("popstate", popped); stageAsleep(false); if (how === "back") return hold();
    addEventListener("popstate", to ? () => then(to) : hold, { once: true }); history.back();
  } });
  if (!view) return sorry("The view does not open in this browser."); around = view; oneTap(); ownStep({ around: 1 }); addEventListener("popstate", popped); stageAsleep(true);
}
const aroundAhead = (e) => { const t = e.target.closest && e.target.closest("[data-around]"); if (t && !around && !t._ahead) { t._ahead = true; aroundCode().then((m) => m.ahead(t.dataset.around || H.s.block || "A")).catch(() => {}); } }; // the pointer is on the button: the first small picture loads already
function keys(e) {
  const t = e.target.closest && e.target.closest("[data-tab3]"); if (!t) return;
  const d = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key]; if (!d) return;
  e.preventDefault(); const b = PRICED[(PRICED.indexOf(t.dataset.tab3) + d + 3) % 3], n = H.root.querySelector(`#tab-${b}`); glide(H.m.rest[b]); n.focus({ preventScroll: true });
}
function submit(e) {
  if (e.target.id === "homeFind") { e.preventDefault(); e.stopPropagation(); return find(true); }
  if (e.target.id !== "bookForm") return;
  const bad = [], check = (id, ok, text) => {
    const i = H.root.querySelector("#" + id), l = i.closest("label"), old = l.querySelector(".err"); if (old) old.remove(); l.classList.toggle("bad", !ok); i.setAttribute("aria-invalid", String(!ok));
    if (!ok) { const s = document.createElement("small"); s.className = "err"; s.id = id + "_err"; s.textContent = text; l.append(s); i.setAttribute("aria-describedby", s.id); bad.push(i); }
  };
  check("bk_name", H.root.querySelector("#bk_name").value.trim().length > 1, "Type your name.");
  check("bk_phone", H.root.querySelector("#bk_phone").value.replace(/\D/g, "").length >= 7, "Type your phone number, for example 0331 1234567.");
  if (bad.length) { e.preventDefault(); e.stopPropagation(); bad[0].focus(); }
}
// "Find a plot": block and number, then straight to the plot on the numbered plan
function find(go) {
  const b = H.root.querySelector("#hf_b").value, i = H.root.querySelector("#hf_n"), er = H.root.querySelector("#hf_err"), n = parseInt(i.value.replace(/\D/g, ""), 10);
  const say = (t) => { er.textContent = t; er.hidden = !t; i.setAttribute("aria-invalid", t ? "true" : "false"); if (t) i.focus(); };
  if (!go) return say2(er, i);
  if (!G.geo) return say(S.bootErr || "The plan is loading. Try again in a moment.");
  if (!n) return say("Type a plot number.");
  if (!G.geo.plots[b + "-" + n]) { const k = G.geo.blocks[b].plots.map((p) => p.num).filter((v) => v != null); return say(`Block ${b} has no plot ${n}. Its numbers go from ${Math.min(...k)} to ${Math.max(...k)}.`); }
  say(""); if (document.activeElement) document.activeElement.blur();
  api.openMap(b, null, b + "-" + n, H.root.querySelector("#homeFind button"));    // after the plan the keys go on from this button
}
let soon = 0;
const say2 = (er, i) => { er.hidden = true; i.setAttribute("aria-invalid", "false"); clearTimeout(soon); soon = setTimeout(() => { if (H) planAhead(H.root.querySelector("#hf_b").value + "-" + parseInt(i.value.replace(/\D/g, ""), 10), canFly() && landSheet); }, 350); }; // the land of this plot loads while the visitor goes to the button

// ---------------------------------------------------------------- moving through the page
let gl = 0, glOff = null;
function glide(to, ms) { // a short, soft move; the visitor's own scroll stops it
  const from = scrollY, d = to - from; if (Math.abs(d) < 2) return;
  if (reduce()) { scrollTo({ top: to, behavior: "instant" }); return; }
  const T = ms || clamp(420 + Math.abs(d) * 0.55, 500, 1500), t0 = performance.now(), my = ++gl, stop = (e) => { if (e.timeStamp < t0) return; off.abort(); if (my === gl) gl++; }, off = new AbortController(); // not the key press that started it
  if (glOff) glOff.abort(); glOff = off;
  for (const ev of ["wheel", "touchstart", "keydown"]) addEventListener(ev, stop, { passive: true, signal: off.signal });
  const step = (now) => { if (my !== gl) return; const k = clamp((now - t0) / T); scrollTo({ top: from + d * easeIO(k), behavior: "instant" }); if (k < 1) requestAnimationFrame(step); else off.abort(); };
  requestAnimationFrame(step);
}
function targetOf(id) {
  const m = H.m, top = (e) => e.getBoundingClientRect().top + scrollY;
  if (id === "site") return m.calm ? m.f0 : m.f0 + 0.62 * m.sv;
  if (id === "prices") return m.rest.A;
  if (id === "where") return m.stack ? top(H.cols[0]) - m.sv * (m.phone ? 0.5 : 0.64) : m.w0;
  if (id === "numbers") return m.stack ? top(H.cols[1]) - m.sv * 0.6 : m.c2 + 0.12 * m.sv; // stack: the whole scheme stands above the words
  if (id === "book") return top(H.root.querySelector(m.phone ? "#bookcard" : ".a-night")) - (m.phone ? m.hdr + 10 : 0); // a phone lands on the form itself
  const e = H.root.querySelector("#" + id), h = e && !m.phone && e.querySelector("h2"); if (e && (id === "checks" || e.tagName === "DETAILS")) return top(e) - m.hdr - (m.phone ? 12 : 26); return e ? Math.max(0, h ? Math.min(top(e) - 24, top(h) - m.hdr - 28) : top(e)) : 0; // the heading stands free under the menu
}
// the place that the visitor leaves goes into this step of the browser history: Back then comes to the same place, not to the start of the section (src/main.js, hashchange)
export const keepPlace = () => { try { history.replaceState({ ...history.state, ...placeNow() }, ""); } catch {} };
// a short dip to dark: the page changes while nothing is to be seen
function dip(change) {
  const v = document.createElement("div"); v.className = "dip"; document.body.append(v); void v.offsetWidth; v.classList.add("on");
  setTimeout(() => { change(); tick();
    const t = performance.now(), up = () => { // the land of the new place must be there, but nobody waits longer than a second
      if (L && H && H.live && !H.s.covered && !L.has(H.s.p) && performance.now() - t < 900) return setTimeout(up, 60);
      requestAnimationFrame(() => requestAnimationFrame(() => { v.classList.remove("on"); setTimeout(() => v.remove(), 420); }));
    }; up(); }, 170);
}
// near: glide. Far: a short dip to dark and the page is there (nobody wants to watch ten screens fly past). dark: the screen is dark already
export function goTo(id, byClick, dark) {
  if (!H) return;
  if (H.dirty || !H.m) { H.dirty = false; measure(); }
  const to = clamp(targetOf(id), 0, document.documentElement.scrollHeight - innerHeight), far = Math.abs(to - scrollY) > 1.6 * innerHeight, sec = H.root.querySelector("#" + id);
  const done = () => { if (id === "book" && byClick && fine()) { const n = H.root.querySelector("#bk_name"); if (n) return n.focus({ preventScroll: true }); } if (byClick && sec) { sec.tabIndex = -1; sec.focus({ preventScroll: true }); } };
  gl++;
  if (!byClick) { scrollTo({ top: to, behavior: "instant" }); ask(); return; }
  const jump = () => { scrollTo({ top: to, behavior: "instant" }); done(); };
  if (dark) return jump();
  if (!far) { glide(to); setTimeout(done, reduce() ? 0 : 900); return; }
  if (reduce()) return jump();
  dip(jump);
}

// ---------------------------------------------------------------- the numbered plan: the camera flies down to it
// src/site.js opens and closes the plan, src/plan.js draws it. A view of the plan is a rectangle [x, y, w, h] in plan units that
// fills the window win = [w, h]. On a phone the land is higher than the window (it also lies under the bars of the browser).
let flight = null; // while the camera flies, each drawn frame tells the plan where it lies now
const onStage = (v, win) => [v[0], v[1], (v[2] * H.m.sw) / win[0], (v[3] * H.m.sh) / win[1]];
export const canFly = () => !!(H && L && H.live && !H.s.covered && !reduce());
export const landPoint = (pt) => (canFly() ? L.planAt(pt.x, pt.y) : null);  // the place of the plan under a tap on the land
export const landSheet = (f, view, win, via) => L.sheet(f, view && onStage(view, win), via && onStage(via, win));   // where the plan lies on the screen: now, or later in a flight to this view (via: over the whole block)
export async function flyIn(view, win, onFrame, ms, block, via) { H.hdr.classList.remove("away"); setHover(null); L.focus(block || null, null, 420); L.lines(0, 300); L.areas(0, 300); L.route(0, 200); flight = onFrame; await L.flyTo(onStage(view, win), ms, via && onStage(via, win)); if (flight === onFrame) flight = null; }  // the way back can start before the way in is over: then the signal belongs to it
export async function flyOut(view, win, onFrame, ms) { flight = onFrame; await L.flyBack(onStage(view, win), ms); if (flight === onFrame) flight = null; }
// the page comes back from the plan. On a phone the words can hide most of the land (the keyboard moved the page): then the page
// goes so far down that the land is open above the words and the search still stands on the screen
// After a turn (button: the one that opened the plan) the page has another layout: when the visitor came from the finder, it stands on the screen again, on a wide screen in its full strength
export function homePlace(y, button) {
  const m = H && H.m, mine = m && button && H.cols[1].contains(button), low = () => H.root.querySelector("#homeFind").getBoundingClientRect().bottom + scrollY - (m.sv - m.bar - 14);   // m.bar: the bar itself has no height while the plan is open
  if (mine) return Math.round(m.stack ? Math.max(m.c2, low()) : clamp(y, m.c2 - 0.1 * m.sv, m.c2 + m.hold - 0.5 * m.sv));
  if (!m || !m.phone || y < m.c2 || y > m.p0 - m.sv) return y;
  return Math.round(clamp(low(), m.c2, y));
}
export function mapModeOff() { // the page is back: the strip of hills stands at once on the same hills of the land, so the headline is never in front of them
  if (!H) return; const r = H.ridge, st = r.style; st.transition = "none"; void r.offsetWidth; requestAnimationFrame(() => requestAnimationFrame(() => { st.transition = ""; }));
  if (L && (L.flown || flight)) L.flyBack([0, 0, 1, 1], 0); // a link in the plan left it: there was no flight back, so the camera stands at once above the page's own land again
  H.s = {}; H.dirty = true; ask();
}
export const stageAsleep = (v) => { if (L && H) { if (v) L.sleep(true); else { H.s = { ...H.s, act: null, covered: undefined }; tick(); } } }; // awake again: the names, the lines and the outline of this place too
export { f2 };
