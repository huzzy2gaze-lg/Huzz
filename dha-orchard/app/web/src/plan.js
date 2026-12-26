// The numbered plan over the home page: its pictures, its numbers and every movement of the view.
// From back to front:
//   .ground  the land from straight above, made in Blender from the official plan (tools/blender/plan_land.py). One small picture of all
//            the land is always there, so no place is ever empty. Sharp tiles lie over it, in three levels, only where the visitor looks.
//   .paper   FGEHA's official drawing as one small picture: the other look of the plan, when the visitor asks for it.
//   .veil    the visitor chose a block: the land around it gets darker (a dark picture with a hole of the shape of the block, and a small one for the land far out).
//   .still   a link to the plan: the picture of the block page. It goes when the sharp land under it is there. The drawing on it is the same.
//   .dusk    the visitor chose a size of plot: a dark veil over the land (a pale one over the official drawing), and on it
//   .glow    all plots of this size as gold light (one picture of the whole plan). It runs over the land from the main gate.
//   .sheet   one view as a drawing (SVG): the plots, their numbers and the names that are printed on the official plan. While the view
//            moves it only slides and grows (work for the graphics card). At rest a new sheet comes in softly over the old one.
//            It also has the rose outline of the chosen block.
//   .spot    the plot that the visitor looks for: a point from the first moment of the flight, then a ring around the red plot.
// A view is a rectangle [x, y, w, h] in plan units with the shape of the window. The camera of the live land can hold the plan too
// (follow): then the plan lies on the land at its true place, until the camera looks straight down (src/land.js, "sheet").
// Every plot, street and number is where FGEHA's plan has it. The plan shows no stock: only plots, numbers and the plot that is open.
import { G, esc, ptsStr, sizeLabel, tapDone } from "./core.js";
import { ACTIVE } from "./geo.js";
import LAND from "./plan-land.json";
import NAMES from "./plan-names.json";
import RIMS from "./block-rims.json";
import { calmRim } from "./rims.js";

const { min, max, abs, floor, hypot, log, exp, sqrt, cosh, sinh, tanh, round } = Math;
const clamp = (v, a = 0, b = 1) => max(a, min(b, v)), smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const calm = () => matchMedia("(prefers-reduced-motion: reduce)").matches, saver = () => !!(navigator.connection && navigator.connection.saveData);
const glide = (q) => { const t = q ** 0.72; return t < 0.5 ? 4 * t * t * t : 1 - (2 - 2 * t) ** 3 / 2; };   // it answers at once and arrives softly

// ---------------------------------------------------------------- the pictures of the official drawing (tools/plan/cut.py): one small whole plan, and the big one in 4 x 4 parts
const PX = 4367, PY = 3575, N = 4, EDGE = 2, V = typeof __PLAN_V__ === "string" ? "?v=" + __PLAN_V__ : "";
const url = (f) => `plan/${f}.webp${V}`, turf = (f) => `plan-land/${f}.webp${V}`, got = new Map();
function load(src) { // loaded and unpacked. It never fails: without a picture the lines and the numbers of the plan still show
  if (!got.has(src)) { const i = new Image(); i.src = src; got.set(src, i.decode().then(() => i, () => { got.delete(src); return null; })); }
  return got.get(src);
}
export const planPicture = () => { if (!saver()) load(turf("base")); };                // early, in a quiet moment: then the land is there when somebody opens the plan
const within = (ms, p) => Promise.race([p, new Promise((r) => setTimeout(r, ms))]);

// ---------------------------------------------------------------- the land: tiles of 512 dots with a rim of 1 dot, in three levels (src/plan-land.json says which tiles exist)
const lod = () => clamp(devicePixelRatio || 1, 1, 2) * (saver() ? 0.6 : 1), two = (n) => String(n).padStart(2, "0"), grown = (v, f) => [v[0] - (v[2] * (f - 1)) / 2, v[1] - (v[3] * (f - 1)) / 2, v[2] * f, v[3] * f];
const FAR = 2.4;                                                                      // on the way in: so much more than the goal is there in the next softer level
const levelOf = (k) => { const q = k * lod(); return q < 0.45 ? 0 : q < 1.75 ? 1 : q < 4.55 ? 2 : 3; };   // how sharp must the land be when one plan unit has k dots of the window?
function tilesOf(l, v) { // the tiles of one level under a view, the middle first
  const q = LAND.levels[l - 1], out = []; if (!q) return out; const t = q.tile, cx = v[0] + v[2] / 2, cy = v[1] + v[3] / 2;
  for (let j = max(0, floor((v[1] - q.y) / t)); j <= min(q.ny - 1, floor((v[1] + v[3] - q.y) / t)); j++) for (let i = max(0, floor((v[0] - q.x) / t)); i <= min(q.nx - 1, floor((v[0] + v[2] - q.x) / t)); i++)
    if (q.has[j * q.nx + i] === "1") out.push({ id: `${l}-${two(j)}-${two(i)}`, l, t, x: q.x + i * t, y: q.y + j * t, d: hypot(q.x + (i + 0.5) * t - cx, q.y + (j + 0.5) * t - cy) });
  return out.sort((a, b) => a.d - b.d);
}
function seen(m, w, h) { // the part of the plan that a window shows through the matrix m: the box around its four corners. null: the sky is in the window
  const [a, b, c, d, e, f, g, i, j] = m, A = e * j - f * i, B = f * g - d * j, C = d * i - e * g, D = a * A + b * B + c * C, x = [], y = [];
  for (const [X, Y] of [[0, 0], [w, 0], [0, h], [w, h]]) { const q = X * (b * f - c * e) + Y * (c * d - a * f) + a * e - b * d; if (!(q / D > 0)) return null; x.push((X * A + Y * B + C) / q); y.push((X * (c * i - b * j) + Y * (a * j - c * g) + b * g - a * i) / q); }
  const x0 = min(...x), y0 = min(...y); return [x0, y0, max(...x) - x0, max(...y) - y0];
}
const underWay = (m, w, h) => { const v = seen(m, w, h); if (!v) return null; const q = tilesOf(min(1, levelOf(sqrt((w * h) / (v[2] * v[3])))), v); return q.length > 26 ? null : q; };   // the land that a moving camera sees, not sharper than it needs to be. null: too much land
export const WAY = [0.46, 0.52, 0.58, 0.64, 0.7, 0.76], WAY2 = [0.1, 0.17, 0.25, 0.3, 0.36, 0.42, 0.5, 0.6, 0.7, 0.8, 0.88];   // at these moments of a flight the land under the camera must be there. WAY2: a flight that stops for a moment over the whole block
const boxes = {}, boxOf = (b) => (boxes[b] = boxes[b] || RIMS[b].reduce((q, f) => { for (let i = 0; i < f.length; i += 2) q = [min(q[0], f[i]), min(q[1], f[i + 1]), max(q[2], f[i]), max(q[3], f[i + 1])]; return q; }, [1e9, 1e9, -1e9, -1e9]));
function wholeBlock(b, w, h, top, goal) { // on the way to a plot: the whole block in the free part of the window under the bar (top). null: the goal shows nearly as much
  const [x0, y0, x1, y1] = boxOf(b), bw = x1 - x0; let k = min(w / (bw * 1.1), (h - top) / ((y1 - y0) * 1.1)), cx = (x0 + x1) / 2;
  if (w < h) { // a tall window: the plot stays in its middle part, from 30 to 70 % of the width, and does not run from one side to the other. So the camera is a little higher there, and its aim nearer to the plot
    const u = clamp((goal[0] + goal[2] / 2 - x0) / bw); k = min(k, (0.655 * w) / (bw * max(u, 1 - u))); const at = 0.5 + ((u - 0.5) * bw * k) / w; cx += ((at - clamp(at, 0.3, 0.7)) * w) / k; }
  return w / k > goal[2] * 1.5 ? [cx - w / (2 * k), (y0 + y1) / 2 - (top + h) / (2 * k), w / k, h / k] : null;
}
export function planAhead(id, at) { // somebody types a plot number: its land is there before the camera arrives. at(f, view, window): the matrix of the camera at a later moment of the flight
  const p = G.geo && G.geo.plots[id]; if (!p || saver()) return; const k = innerWidth <= 760 ? 4.6 : 5.4, w = innerWidth / k, h = innerHeight / k;
  const l = levelOf(k), v = [p.cx - w / 2, p.cy - h / 2, w, h], via = wholeBlock(p.block, innerWidth, innerHeight, innerWidth <= 760 ? 62 : 74, v), way = at ? (via ? WAY2 : WAY).flatMap((f) => underWay(at(f, v, [innerWidth, innerHeight], via), innerWidth, innerHeight) || []) : [];
  for (const q of [...way, ...tilesOf(l, v), ...(l > 1 ? tilesOf(l - 1, grown(v, FAR)) : [])]) load(turf(q.id));
}

// ---------------------------------------------------------------- the views
const W = () => G.world[2], H = () => G.world[3];
const TEXT = 4.45;                                                                    // the usual height of a plot number, in plan units
const fontOf = (p) => clamp(p.sh * 0.5, 1.4, max(1.4, p.ph * 0.3));
const outlines = {}, outline = (b) => (outlines[b] = outlines[b] || G.geo.blocks[b].hull.map((h) => ptsStr(h)));
const extents = {};
function extent(b) { // all plots of a block (not its parks and empty land)
  if (extents[b]) return extents[b];
  let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
  for (const p of G.geo.blocks[b].plots) for (const [x, y] of p.pts) { x0 = min(x0, x); x1 = max(x1, x); y0 = min(y0, y); y1 = max(y1, y); }
  return (extents[b] = [x0, y0, x1, y1]);
}
// the place where a window of 2 ex by 2 ey shows the most plots of a block: there the visit to the block ends, not on a roundabout or a park
const fullest = {};
function busiest(b, ex, ey) {
  const key = `${b} ${round(ex / 4)} ${round(ey / 4)}`; if (fullest[key]) return fullest[key]; const own = G.geo.blocks[b].plots, [x0, y0, x1, y1] = extent(b), mx = (x0 + x1) / 2, my = (y0 + y1) / 2, d = max(7, min(ex, ey) / 7), rx = max(0, mx - x0 - ex * 0.8), ry = max(0, my - y0 - ey * 0.8);
  let top = -1, q = [mx, my]; for (let y = my - ry; y <= my + ry + 0.1; y += d) for (let x = mx - rx; x <= mx + rx + 0.1; x += d) {
    let n = 0; for (const p of own) if (abs(p.cx - x) < ex * 0.94 && abs(p.cy - y) < ey * 0.92) n++; n -= (own.length * 0.04 * hypot(x - mx, y - my)) / (x1 - x0 + y1 - y0); if (n > top) { top = n; q = [x, y]; } // of two equal places the one nearer to the middle
  }
  return (fullest[key] = q);
}
// the border of a block as a calm line, the same as on the live land and in the pictures of the blocks
const calm_ = {}, calmOf = (b) => (calm_[b] = calm_[b] || RIMS[b].map(calmRim)), rings = {}, ring = (b) => (rings[b] = rings[b] || calmOf(b).map((l) => "M" + l.map((p) => p[0].toFixed(1) + " " + p[1].toFixed(1)).join("L") + "Z").join(""));
const SHADE = [-700, -700, 3500, 3116];
function dark(w, [, , a, b], soft) { // a dark plate over a part of the land. soft: it ends softly at its four edges
  const c = document.createElement("canvas"), g = c.getContext("2d"), k = (c.width = w) / a, h = (c.height = round(b * k)), e = round(380 * k);
  const fade = (x, y, x1, y1, r) => { const s = g.createLinearGradient(x, y, x1, y1); s.addColorStop(0, "#000"); s.addColorStop(1, "rgba(0,0,0,0)"); g.fillStyle = s; g.fillRect(...r); };
  g.fillStyle = "#06191D"; g.fillRect(0, 0, w, h); g.globalCompositeOperation = "destination-out"; c.className = "glass";
  if (soft) { fade(0, 0, e, 0, [0, 0, e, h]); fade(w, 0, w - e, 0, [w - e, 0, e, h]); fade(0, 0, 0, e, [0, 0, w, e]); fade(0, h, 0, h - e, [0, h - e, w, e]); }
  return [c, g, k];
}
function shade(b) { // dark land with a hole for the block, and a small plate for the land far out: it begins where the first one ends
  const [c, g, k] = dark(1600, SHADE, true), [f, q, m] = dark(490, LAND.under), at = (v, i) => (v - LAND.under[i]) * m;
  q.drawImage(c, at(SHADE[0], 0), at(SHADE[1], 1), SHADE[2] * m, SHADE[3] * m);
  g.setTransform(k, 0, 0, k, -SHADE[0] * k, -SHADE[1] * k); g.fillStyle = "#000"; g.fill(new Path2D(ring(b))); return [[f, LAND.under], [c, SHADE]];
}
// the smoothest way between two views (van Wijk and Nuij): for a far goal it flies up a little, so the eye keeps the place
function way(a, b) {
  const k = 1.3, c = (v) => [v[0] + v[2] / 2, v[1] + v[3] / 2], [ax, ay] = c(a), [bx, by] = c(b), d = hypot(bx - ax, by - ay), w0 = a[2], w1 = b[2], shape = (x, y, w) => [x - w / 2, y - (w * a[3]) / a[2] / 2, w, (w * a[3]) / a[2]];
  if (d < 1e-3 * min(w0, w1)) { const r = log(w1 / w0); return { len: abs(r) / k, at: (t) => shape(ax + (bx - ax) * t, ay + (by - ay) * t, w0 * exp(r * t)) }; }
  const f = (w, q) => (w1 * w1 - w0 * w0 + q * k ** 4 * d * d) / (2 * w * k * k * d), r0 = ((b0) => log(sqrt(b0 * b0 + 1) - b0))(f(w0, 1)), r1 = ((b1) => log(sqrt(b1 * b1 + 1) - b1))(f(w1, -1)), S = (r1 - r0) / k;
  return { len: S, at: (t) => { const s = t * S, u = (w0 / (k * k * d)) * (cosh(r0) * tanh(k * s + r0) - sinh(r0)); return shape(ax + (bx - ax) * u, ay + (by - ay) * u, (w0 * cosh(r0)) / cosh(k * s + r0)); } };
}

// ---------------------------------------------------------------- the plan in its window
// box: the element for the pictures. Around it, in the same layer: .spot, .mini, .tip. o: onPlot(id | null), onBlock(b, point), onView(b | null, far, small): far = the whole plan, small = one block, but its numbers are too small to read
export function makePlan(layer, o) {
  const box = layer.querySelector(".planmap"), spot = layer.querySelector(".spot"), mini = layer.querySelector(".mini"), tip = layer.querySelector(".tip");
  const UW = 640, UH = (UW * PY) / PX, phone = () => innerWidth <= 760, dots = clamp(devicePixelRatio || 1, 1, 3), div = (c) => { const e = document.createElement("div"); e.className = c; return e; };
  let ww = layer.clientWidth || innerWidth, wh = layer.clientHeight || innerHeight, view = null, cur = null, sheets = [], picked = null, goal = null, run = 0, raf = 0, resting = 0, drawn = 0, live = false, dead = false, ended = null;
  const ground = div("ground"), paper = div("print"), veil = div("veil"), still = div("still"), dusk = div("dusk"), glow = div("glow"), tiles = new Map(); let look = "land", want = new Set(), first = null, bed = false, firm = 1, tick = 0, paved = 0, closed = null, chosen = null;
  paper.style.cssText = `width:${UW}px;height:${UH}px`; box.prepend(ground, paper, veil, still, dusk, glow);

  // ---- the land. One dot of a picture gets one dot of the screen in the memory of the graphics card, also on a phone with 3 dots for each CSS dot
  const lay = (el, w, h, x, y, u) => { el.alt = ""; el.draggable = false; el.style.cssText = `width:${w / dots}px;height:${h / dots}px;transform:matrix(${u * dots},0,0,${u * dots},${x},${y})`; };
  load(turf("base")).then((i) => { if (!i || dead) return; const c = i.cloneNode(), [x, y, w] = LAND.under; lay(c, i.naturalWidth, i.naturalHeight, x, y, w / i.naturalWidth); ground.prepend(c); bed = true; });
  function tile(q, now, held) {
    const old = tiles.get(q.id); if (old) return old; const el = new Image(), u = q.t / 512, n = { el, on: false, held }; el.className = "tile"; el.decoding = "async"; el.fetchPriority = now ? "high" : "low";
    lay(el, 514, 514, q.x - u, q.y - u, u); el.style.zIndex = q.l; el.src = turf(q.id); ground.append(el); tiles.set(q.id, n);
    n.ready = el.decode().then(() => { n.on = true; if (!n.held) el.classList.add("on"); }, () => { if (tiles.get(q.id) === n) tiles.delete(q.id); el.remove(); }); return n;
  }
  function pave(v, held) { // the land for a view: sharp where the visitor looks, and a softer level around it for the next movement
    // held: the goal of a flight. Its sharp tiles come all together, near the end (open): one after the other, with an edge between sharp and soft land, they look like a fault
    if (look !== "land") return null; const l = levelOf(ww / v[2]), own = tilesOf(l, grown(v, 1.08)), wide = l > 1 ? tilesOf(l - 1, grown(v, held ? FAR : 2)) : [], list = own.map((q) => tile(q, true, held)), soft = held ? wide.map((q) => tile(q, true)) : [], all = Promise.all(list.map((n) => n.ready));
    const land = { list, soft, all, there: () => list.every((n) => n.on), show(q) { for (const n of q) { n.held = false; if (n.on) n.el.classList.add("on"); } }, open() { if (closed === land) closed = null; land.show([...soft, ...list]); } }; if (held) { if (closed) closed.open(); closed = land; }
    paved = performance.now(); want = new Set([...own, ...wide].map((q) => q.id)); all.then(() => { if (!dead) for (const q of wide) if (want.has(q.id)) tile(q); }); return land;
  }
  const covered = (m) => { const q = bed && underWay(m, ww, wh); return !!q && q.every((t) => { const n = tiles.get(t.id); return n && n.on && !n.held; }); };   // is the land there for all of the window, at this moment of a flight?
  const bye = () => { for (const e of still.children) { e.style.opacity = 0; setTimeout(() => e.remove(), 340); } };                                 // the picture of the block page has done its work
  function sweep() { bye(); for (const [id, n] of tiles) if (!want.has(id)) { n.el.remove(); tiles.delete(id); } }                                        // what nobody looks at goes
  const cover = () => { if (firm < 1) { firm = 1; for (const e of [ground, veil]) { e.classList.add("soft"); e.style.opacity = 1; } } };          // the land of the plan takes over from the live 3D land

  // ---- places on the screen: 3 x 3 matrices, plan units -> window (column by column)
  const flat = (v) => { const k = ww / v[2]; return [k, 0, 0, 0, k, 0, -v[0] * k, -v[1] * k, 1]; };
  const css = (m, x, y, ux, uy) => { // for an element whose first dot is the plan point (x, y) and whose dots are ux by uy plan units
    const w = m[2] * x + m[5] * y + m[8], n = (q) => +(q / w).toPrecision(9), e = n(m[0] * x + m[3] * y + m[6]), f = n(m[1] * x + m[4] * y + m[7]);
    if (abs(m[2]) + abs(m[5]) < 1e-9 * abs(w)) return `matrix(${n(m[0] * ux)},${n(m[1] * ux)},${n(m[3] * uy)},${n(m[4] * uy)},${e},${f})`;
    return `matrix3d(${n(m[0] * ux)},${n(m[1] * ux)},0,${n(m[2] * ux)},${n(m[3] * uy)},${n(m[4] * uy)},0,${n(m[5] * uy)},0,0,1,0,${e},${f},0,1)`;
  };
  const put = (m, x, y) => { const w = m[2] * x + m[5] * y + m[8]; return w > 0 ? [(m[0] * x + m[3] * y + m[6]) / w, (m[1] * x + m[4] * y + m[7]) / w] : null; };
  const size = (m, x, y) => { const a = put(m, x - 0.5, y), b = put(m, x + 0.5, y); return a && b ? hypot(b[0] - a[0], b[1] - a[1]) : 0; };      // window dots for one plan unit, at a place

  function place() { // everything goes to its place for the matrix of this moment
    ground.style.transform = veil.style.transform = still.style.transform = glow.style.transform = css(cur, 0, 0, 1, 1); if (look === "paper") paper.style.transform = css(cur, 0, 0, W() / UW, H() / UH);
    for (const s of sheets) { s.el.style.transform = css(cur, s.v[0], s.v[1], s.v[2] / s.w, s.v[3] / s.h); s.el.style.opacity = s.on; }
    if (goal) { const p = G.geo.plots[goal], q = put(cur, p.cx, p.cy), out = !q || q[0] < -40 || q[1] < -40 || q[0] > ww + 40 || q[1] > wh + 40; spot.hidden = out; if (!out) { spot.style.transform = `translate(${q[0].toFixed(1)}px,${q[1].toFixed(1)}px)`; spot.classList.toggle("in", size(cur, p.cx, p.cy) * p.sh > 15 && sheets.some((s) => !s.bare && s.on > 0.45 && p.cx > s.v[0] && p.cy > s.v[1] && p.cx < s.v[0] + s.v[2] && p.cy < s.v[1] + s.v[3])); } } // the point stays until the red plot itself can be seen
    if (live && view) { const r = mini.querySelector("rect"), x0 = clamp(view[0], 0, W()), y0 = clamp(view[1], 0, H()); for (const [k, v] of [["x", x0], ["y", y0], ["width", max(24, clamp(view[0] + view[2], 0, W()) - x0)], ["height", max(24, clamp(view[1] + view[3], 0, H()) - y0)]]) r.setAttribute(k, v.toFixed(0)); }
  }

  // ---- one sharp drawing
  const isFar = (v) => TEXT * (ww / v[2]) < 6.4 || (min(v[2], W()) * min(v[3], H())) / (W() * H()) > 0.55;                                // too far out to read a plot number: then only the blocks answer a tap
  // the border of the block during a flight: one line, always as rose and as wide on the window. (The line in a sheet gets thinner and wider with its sheet.) near: 0 = as on the live land, 1 = as on the plan at rest
  let cord = null; const uncord = () => { if (cord) cord.remove(); cord = null; box.classList.remove("flying"); };
  function rope(on, near) {
    if (!chosen || !cur) return uncord(); if (!cord) { cord = document.createElementNS("http://www.w3.org/2000/svg", "svg"); cord.setAttribute("class", "cord"); cord.setAttribute("aria-hidden", "true"); cord.innerHTML = '<path class="under"/><path/>'; box.append(cord); box.classList.add("flying"); }
    let d = ""; for (const l of calmOf(chosen)) { const q = l.map((p) => put(cur, p[0], p[1])); if (q.every(Boolean)) d += "M" + q.map((p) => p[0].toFixed(1) + " " + p[1].toFixed(1)).join("L") + "Z"; }
    const [u, r] = cord.children; u.setAttribute("d", d); r.setAttribute("d", d); r.style.strokeWidth = (2.8 + 1.2 * near).toFixed(2); u.style.strokeWidth = (5 + 4 * near).toFixed(2); u.style.strokeOpacity = (0.18 + 0.32 * near).toFixed(3); cord.style.opacity = on;
  }
  const parts = (v) => { const a = W() / PX, b = H() / PY, l = []; for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const x0 = max(0, round((PX * i) / N) - EDGE) * a, y0 = max(0, round((PY * j) / N) - EDGE) * b, x1 = min(PX, round((PX * (i + 1)) / N) + EDGE) * a, y1 = min(PY, round((PY * (j + 1)) / N) + EDGE) * b; if (x1 > v[0] && y1 > v[1] && x0 < v[0] + v[2] && y0 < v[1] + v[3]) l.push([`${j}${i}`, x0, y0, x1 - x0, y1 - y0]); } return l; };
  const number = (p, on) => `<text class="pn${on ? " on" : p.size === lit ? " q" : ""}" x="${p.cx.toFixed(1)}" y="${p.cy.toFixed(1)}" font-size="${(on ? min(max(1.4, p.sh * 0.62), max(1.4, p.ph * 0.3)) : fontOf(p)).toFixed(2)}" dominant-baseline="central" text-anchor="middle">${p.num != null ? p.num : "?"}</text>`;
  function named([t, x, y, a, turn], k) { // a name of the official plan, 13 to 18 dots high, only where its area has room for it
    const f = clamp(5 * k, 13, 18) / k; return (a ? t.length * f * 0.56 > 1.75 * sqrt(51.4 * a) : k < 1.7) ? "" : `<text class="nm" x="${x}" y="${y}" font-size="${f.toFixed(2)}" dominant-baseline="central" text-anchor="middle"${turn ? ` transform="rotate(${turn} ${x} ${y})"` : ""}>${t}</text>`;
  }
  const pickHTML = () => { const p = picked && G.geo.plots[picked]; return p ? `<polygon class="p sel" data-p="${p.id}" points="${ptsStr(p.pts)}"/>${number(p, true)}` : ""; };
  const ringHTML = () => (chosen ? `<path class="under" d="${ring(chosen)}"/><path d="${ring(chosen)}"/>` : "");
  function choose(b) { // the block of the visitor keeps its outline, and the land around it steps back. null: all blocks are the same
    if (b === chosen) return; chosen = b; for (const e of veil.children) { e.classList.remove("on"); setTimeout(() => e.remove(), 340); } for (const s of sheets) { s.el.querySelector(".ring").innerHTML = ringHTML(); for (const e of s.el.querySelectorAll(".bl")) e.classList.toggle("me", e.dataset.bl === b); }
    if (b) for (const [c, v] of shade(b)) { lay(c, c.width, c.height, v[0], v[1], v[2] / c.width); veil.append(c); void c.offsetWidth; c.classList.add("on"); }
  }
  // the plots of one size: gold on a dark land. A light runs over the land from the main gate, then each plot has a sharp edge. z: "1K", "14M", "10M" (src/geo.js), null = all plots are the same again
  let lit = null, wave = 0; const GOLD = "#F0C05A", GATE = [238, 41], ofSize = () => Object.values(G.geo.plots).filter((p) => p.size === lit), inView = (p, v) => p.cx > v[0] - 9 && p.cx < v[0] + v[2] + 9 && p.cy > v[1] - 9 && p.cy < v[1] + v[3] + 9;
  const less = (b) => !!lit && G.geo.blocks[b].plots.filter((p) => p.size === lit).length < 10;   // a block with (nearly) no plot of this size: its letter is pale
  const sizeHTML = (v) => { const d = lit ? ofSize().filter((p) => inView(p, v)).map((p) => `M${ptsStr(p.pts)}Z`).join("") : ""; return d ? `<path d="${d}"/>` : ""; };
  function light(z) {
    if (z === lit) return; lit = z; cancelAnimationFrame(wave); layer.classList.toggle("sized", !!z); for (const c of glow.children) { c.classList.remove("on"); setTimeout(() => c.remove(), 300); } for (const s of sheets) { s.el.querySelector(".size").innerHTML = ""; for (const e of s.el.querySelectorAll(".bl")) e.classList.toggle("less", less(e.dataset.bl)); }
    const edges = () => { layer.classList.remove("rising"); for (const s of sheets) if (!s.bare) s.el.querySelector(".size").innerHTML = sizeHTML(s.v); if (live && !ended && sheets.length) { sheets[sheets.length - 1].stale = true; rest(); } }; if (!z) return edges();
    const c = document.createElement("canvas"), u = phone() ? 1 : 1.4, g = c.getContext("2d"), list = ofSize().map((p) => [hypot(p.cx - GATE[0], p.cy - GATE[1]), p.pts]).sort((a, b) => a[0] - b[0]), end = list[list.length - 1][0]; let i = 0, t0 = 0;
    c.width = round(W() * u); c.height = round(H() * u); lay(c, c.width, c.height, 0, 0, 1 / u); g.scale(u, u); g.fillStyle = GOLD; glow.append(c); void c.offsetWidth; c.classList.add("on"); layer.classList.add("rising");
    const more = (now) => { if (dead || lit !== z) return; t0 = t0 || now; const f = calm() ? 1 : clamp((now - t0) / 1150), far = f * (1.7 - 0.7 * f) * end; g.beginPath(); for (; i < list.length && (f === 1 || list[i][0] <= far); i++) list[i][1].forEach((q, j) => (j ? g.lineTo(q[0], q[1]) : g.moveTo(q[0], q[1]))); g.fill(); if (f < 1) wave = requestAnimationFrame(more); else edges(); }; wave = requestAnimationFrame(more);
  }
  const buttons = () => [".looks", ".bysize", ".mini", ".zoom", phone() ? "" : ".xblocks"].map((s) => s && layer.querySelector(s)).filter((e) => e && e.offsetWidth).map((e) => { const r = e.getBoundingClientRect(), o = layer.getBoundingClientRect(); return [r.left - o.left - 7, r.top - o.top - 7, r.right - o.left + 7, r.bottom - o.top + 7]; });
  const onBlock = (b, x, y) => { let c = false; for (const r of RIMS[b]) for (let i = 0, j = r.length - 2; i < r.length; j = i, i += 2) if (r[i + 1] > y !== r[j + 1] > y && x < ((r[j] - r[i]) * (y - r[i + 1])) / (r[j + 1] - r[i + 1]) + r[i]) c = !c; return c; };
  // beside the block in focus: the letter of another block that would lie under a button or a bar moves a little on its own block. No room there: it stays away
  function seat(b, [x, y], at, k, r) {
    const [t, f] = bars(), all = buttons(), X = (x - at[0]) * k, Y = (y - at[1]) * k, m = r + 4, ok = (p, q) => p > m && p < ww - m && q > t + m && q < wh - f - m && !all.some((e) => p > e[0] - r && p < e[2] + r && q > e[1] - r && q < e[3] + r);
    if (ok(X, Y)) return [x, y];
    for (let d = 6; d < 110; d += 6) for (let a = 0; a < 16; a++) { const p = X + d * Math.cos((a * Math.PI) / 8), q = Y + d * Math.sin((a * Math.PI) / 8), u = p / k + at[0], v = q / k + at[1], e = m / k; if (ok(p, q) && [[0, 0], [e, 0], [-e, 0], [0, e], [0, -e]].every(([i, j]) => onBlock(b, u + i, v + j))) return [u, v]; }
    return [];
  }
  function sheet(at, bare) { // bare: only the outline of the block. A sheet reaches a little over the edges of the window, so a small movement shows no empty strip
    const k = ww / at[2], far = bare || isFar(at), M = bare ? 0.6 : far ? 0 : phone() ? 0.2 : 0.11, v = [at[0] - at[2] * M, at[1] - at[3] * M, at[2] * (1 + 2 * M), at[3] * (1 + 2 * M)], w = ww * (1 + 2 * M), h = wh * (1 + 2 * M);
    const need = look === "paper" && !bare && k * min(3, devicePixelRatio || 1) > 1.05 ? parts(v) : [], el = div("sheet");
    let s = need.map(([f, x, y, w, h]) => `<image href="${url(f)}" x="${x.toFixed(2)}" y="${y.toFixed(2)}" width="${w.toFixed(2)}" height="${h.toFixed(2)}" preserveAspectRatio="none"/>`).join(""), lab = "", line = ""; if (s) s += `<rect class="pale" x="${v[0].toFixed(2)}" y="${v[1].toFixed(2)}" width="${v[2].toFixed(2)}" height="${v[3].toFixed(2)}"/>`;
    if (!bare) for (const b in G.geo.blocks) for (const h of outline(b)) s += `<polygon class="bcard hit" data-b="${b}" points="${h}"/>`;
    if (!far) {
      const [x0, y0] = v, x1 = v[0] + v[2], y1 = v[1] + v[3];
      for (const b in G.geo.blocks) for (const p of G.geo.blocks[b].plots) if (p.cx > x0 && p.cx < x1 && p.cy > y0 && p.cy < y1) {
        const at = ptsStr(p.pts); line += `M${at}Z`; s += `<polygon class="p${p.num == null ? " unread" : ""}" data-p="${p.id}" points="${at}"/>`; if (p.num != null) lab += number(p, false);
      }
      if (look === "land") for (const q of NAMES.names) if (q[1] > x0 && q[1] < x1 && q[2] > y0 && q[2] < y1) lab += named(q, k);
    } else if (!bare && (look === "land" || k < 0.35)) for (const b in G.geo.blocks) { const z = clamp(k / 0.3, 1, 1.5), r = (13.5 * z) / k, own = G.geo.blocks[b].label, [x, y] = chosen && b !== chosen ? seat(b, own, at, k, r * k) : own; if (x == null) continue; const n = (q) => (q / k).toFixed(1), mid = `x="${x}" y="${y}" dominant-baseline="central" text-anchor="middle"`; lab += `<g class="bl${b === chosen ? " me" : ""}${less(b) ? " less" : ""}" data-bl="${b}"><circle class="bdot" cx="${x}" cy="${y}" r="${r.toFixed(1)}"/><text class="bname" ${mid} font-size="${n(17 * z)}">${b}</text><rect class="btag" x="${(x - 52 / k).toFixed(1)}" y="${(y - 18 / k).toFixed(1)}" width="${n(104)}" height="${n(36)}" rx="${n(5)}"/><text class="btext" ${mid} font-size="${n(24)}">Block ${b}</text></g>`; }
    el.style.cssText = `width:${w}px;height:${h}px;opacity:0`;
    el.innerHTML = `<svg role="img" aria-label="${look === "land" ? "The land of DHA Margalla Orchard from above, with the plots and the plot numbers of the official plan" : "The official layout plan of DHA Margalla Orchard with the plot numbers"}" class="${far ? "far" : ""}" viewBox="${v.map((q) => q.toFixed(3)).join(" ")}" preserveAspectRatio="none">${s}<path class="edges" d="${line}"/><g class="size${need.length ? " own" : ""}" style="--sw:${min(0.7, 1.5 * k).toFixed(2)}px">${bare ? "" : sizeHTML(v)}</g><g class="ring">${ringHTML()}</g><g class="labels">${lab}</g><g class="pick">${bare ? "" : pickHTML()}</g></svg>`;
    for (const q of sheets) { const g = q.el.firstElementChild; g.removeAttribute("role"); g.setAttribute("aria-hidden", "true"); q.el.classList.add("old"); }
    box.append(el); drawn = performance.now(); const n = { el, at: at.slice(), v, w, h, ww, wh, on: 0, far, bare, ready: within(700, Promise.all(need.map(([f]) => load(url(f))))) }; sheets.push(n); return n;
  }
  const only = (n) => { for (const s of sheets) if (s !== n) s.el.remove(); sheets = [n]; n.on = 1; };
  const told = { b: undefined, far: undefined, small: undefined };
  function tell() { // which block is the visitor looking at?
    if (chosen && view[2] > whole()[2] * 0.9) choose(null);                                                                                // the whole plan is in the window again
    const c = [view[0] + view[2] / 2, view[1] + view[3] / 2], out = isFar(view), far = out && !chosen, small = out && !!chosen; let b = picked ? G.geo.plots[picked].block : out ? chosen : null, best = 1e9;
    if (!out && !b) for (const k in G.geo.blocks) for (const p of G.geo.blocks[k].plots) { const d = (p.cx - c[0]) ** 2 + (p.cy - c[1]) ** 2; if (d < best) { best = d; b = k; } }
    if (far) b = null; const none = !!lit && !api.sees(); if (b === told.b && far === told.far && small === told.small && none === told.none) return; told.b = b; told.far = far; told.small = small; told.none = none; layer.classList.toggle("whole", far); layer.classList.toggle("near", !out);
    mini.querySelectorAll("polygon").forEach((e) => e.classList.toggle("on", e.dataset.m === b)); o.onView && o.onView(b, far, small);
  }
  // the view rests: a sharp drawing comes in over the moved one
  async function rest() {
    clearTimeout(resting); const top = sheets[sheets.length - 1]; if (dead || (top && !top.stale && top.at.every((q, i) => abs(q - view[i]) < 1e-6) && top.ww === ww && top.wh === wh)) return;
    const my = run, land = pave(view), n = sheet(view); place(); if (land) land.all.then(() => setTimeout(() => { if (!dead && my === run) sweep(); }, 260)); await n.ready; if (dead || !sheets.includes(n)) return;
    n.el.classList.add("soft"); void n.el.offsetWidth; n.on = 1; n.el.style.opacity = 1; tell(); await new Promise((r) => setTimeout(r, 170)); n.el.classList.remove("soft"); if (my === run && sheets.includes(n)) only(n);
  }
  const restSoon = (ms) => { clearTimeout(resting); resting = setTimeout(rest, ms); };

  // ---- the views that the page asks for
  const bars = () => { const b = layer.querySelector(".xbar"), n = layer.querySelector(".xblocks"); return [b ? b.offsetHeight : 0, phone() && n ? n.offsetHeight : 0]; };
  const around = (cx, cy, k, top, foot) => [cx - ww / (2 * k), cy - (top + (wh - top - foot) / 2) / k, ww / k, wh / k];                      // the point (cx, cy) in the middle of the free part of the window
  function whole() { const [t, f] = bars(), k = min(ww / (W() * 1.04), (wh - t - f) / (H() * 1.04)); return around(W() / 2, H() / 2, k, t, f); }
  // the whole block with its border and its name: as large as it can be without a part of the border under a button. On a tall window its numbers are too small to read there
  function fullView(b) {
    const [t, f] = bars(), [x0, y0, x1, y1] = boxOf(b), bw = x1 - x0, bh = y1 - y0, most = min(ww / (bw * 1.07), (wh - t - f) / (bh * 1.07)), steps = [0, -0.5, 0.5, -1, 1];
    const boxes = buttons();
    for (let s = 1; s > 0.6; s -= 0.03) { const k = most * s, sx = max(0, (ww - bw * k) / 2 - 10), sy = max(0, (wh - t - f - bh * k) / 2 - 10);
      for (const [i, j] of steps.flatMap((i) => steps.map((j) => [i, j])).sort((p, q) => hypot(...p) - hypot(...q))) { const X = ww / 2 + i * sx - (bw / 2 + x0) * k, Y = t + (wh - t - f) / 2 + j * sy - (bh / 2 + y0) * k;
        if (RIMS[b].every((r) => { for (let n = 0; n < r.length; n += 2) { const x = X + r[n] * k, y = Y + r[n + 1] * k; if (boxes.some((q) => x > q[0] && x < q[2] && y > q[1] && y < q[3])) return false; } return true; })) return [-X / k, -Y / k, ww / k, wh / k]; } }
    return around((x0 + x1) / 2, (y0 + y1) / 2, most, t, f);
  }
  // a block: all its plots, unless their numbers would be too small to read; then the part around the point `at`.
  // Phones and upright tablets show then only a small part of a block, and nobody knows which one: there the whole block comes first, and a tap on it goes to the numbers of that place
  function blockView(b, at) {
    if (ww < wh && !(at && chosen === b)) return fullView(b); const [t, f] = bars(), [x0, y0, x1, y1] = extent(b), bw = x1 - x0, bh = y1 - y0, fh = wh - t - f, pad = max(bw, bh) * 0.06, k = max(min(ww / (bw + 2 * pad), fh / (bh + 2 * pad)), (phone() ? 11.5 : 10) / TEXT), ex = ww / (2 * k), ey = fh / (2 * k);
    let [cx, cy] = at || [(x0 + x1) / 2, (y0 + y1) / 2]; cx = bw > 2 * ex ? clamp(cx, x0 + ex, x1 - ex) : (x0 + x1) / 2; cy = bh > 2 * ey ? clamp(cy, y0 + ey, y1 - ey) : (y0 + y1) / 2;
    if (!at) { [cx, cy] = busiest(b, ex, ey); let best = 1e9, q = null; for (const p of G.geo.blocks[b].plots) { const d = (p.cx - cx) ** 2 + (p.cy - cy) ** 2; if (d < best) { best = d; q = p; } } if (q && best > (0.4 * min(ex, ey)) ** 2) [cx, cy] = [q.cx, q.cy]; }     // never an empty middle
    return around(cx, cy, k, t, f);
  }
  const over = (b, goal) => wholeBlock(b, ww, wh, bars()[0], goal);
  // a plot: the plot, its street and its neighbours. It stands in the middle of the part that its card leaves free: of the window, or above the card (a phone), or beside it (a phone or a tablet on its side)
  function plotView(id, card) {
    const p = G.geo.plots[id], [t] = bars(), k = clamp((phone() ? 27 : 31) / fontOf(p) / 1.15, phone() ? 4 : 4.6, phone() ? 5.4 : 6.2), mid = around(p.cx, p.cy, k, t, 0); if (!card) return mid;
    const [x0, y0, x1] = card, y = t + (wh - t) / 2, above = around(p.cx, p.cy, k, t, wh - y0); if (x1 - x0 > ww - 2) return above;
    if (ww / 2 + min(...p.pts.map((q) => q[0] - p.cx)) * k > x1 + 24 || y + max(...p.pts.map((q) => q[1] - p.cy)) * k < y0 - 24) return mid;                    // the card does not reach the middle
    const z = layer.querySelector(".zoom"), end = phone() || !z ? ww : z.offsetLeft; return min(end - x1, wh - t) > y0 - t ? [p.cx - (x1 + end) / 2 / k, p.cy - y / k, ww / k, wh / k] : above;
  }
  const shaped = (v) => { const k = min(ww / v[2], wh / v[3]), w = ww / k, h = wh / k; return [v[0] + v[2] / 2 - w / 2, v[1] + v[3] / 2 - h / 2, w, h]; };
  function inside(v) { // not farther out than the whole plan, not closer than one plot, and never off the plan
    const most = whole()[2] * 1.25, w = clamp(v[2], phone() ? 30 : 60, most), h = (w * wh) / ww, cx = clamp(v[0] + v[2] / 2, 0, W()), cy = clamp(v[1] + v[3] / 2, 0, H()); return [cx - w / 2, cy - h / 2, w, h];
  }

  // ---- movements
  const stop = () => { run++; cancelAnimationFrame(raf); if (closed) closed.open(); if (ended) { const e = ended; ended = null; e(false); } };
  function go(to, ms) { // a soft flight to another view. The drawing of the goal is there from the start and comes in as soon as its numbers can be read
    stop(); cover(); clearTimeout(resting); tip.hidden = true; to = shaped(to); const from = view, path = way(from, to), T = ms == null ? clamp(260 + 210 * path.len, 340, 1150) : ms, my = run;
    if (first && first.there()) bye(); const land = pave(to, true), tidy = () => land && land.all.then(() => setTimeout(() => { if (!dead && my === run) sweep(); }, 260)); if (land && path.len > 1.5) { const m = path.at(0.5), q = tilesOf(levelOf(ww / m[2]), m); if (q.length < 40) for (const t of q) tile(t); }        // a long way: the land in the middle of it too
    if (calm() || T < 17 || path.len < 1e-3) { if (land) land.open(); tidy(); view = to; cur = flat(view); const n = sheet(view); place(); only(n); n.el.style.opacity = 1; tell(); return Promise.resolve(true); }
    const n = sheet(to), t0 = performance.now(); place();
    return new Promise((ok) => {
      ended = ok; const step = (now) => {
        if (my !== run || dead) return; const t = clamp((now - t0) / T), e = glide(t); view = t < 1 ? path.at(e) : to; cur = flat(view); n.on = t < 1 ? min(smooth(0.5, 0.92, to[2] / view[2]), smooth(0.08, 0.5, t)) : 1; for (const s of sheets) if (s.bare) s.on = (1 - n.on) * (1 - smooth(1.9, 3.2, s.at[2] / view[2])); place();                // a line that grows too thick goes
        if (land && land === closed && to[2] / view[2] > 0.86 && land.there()) land.open();
        if (t < 1) raf = requestAnimationFrame(step); else { if (land && land === closed) within(700, land.all).then(() => land.open()); only(n); place(); tell(); tidy(); ended = null; ok(true); }
      }; raf = requestAnimationFrame(step);
    });
  }
  function hand(v) { // a finger, the wheel or a button moves the plan. Where the drawing ends, the next one comes on the way
    cover(); view = inside(v); cur = flat(view); place(); if (performance.now() - paved > 140) pave(view); const t = sheets[sheets.length - 1], bare = !t || view[0] < t.v[0] || view[1] < t.v[1] || view[0] + view[2] > t.v[0] + t.v[2] || view[1] + view[3] > t.v[1] + t.v[3];
    if (bare && performance.now() - drawn > 260) rest();
  }

  const api = {
    get lit() { return lit; }, light, sees: () => ofSize().some((p) => inView(p, view)),
    get view() { return view.slice(); }, get moving() { return !!ended; }, get chosen() { return chosen; }, whole, blockView, plotView, over, go, choose,
    set(v, how = "") { // the first view. how: "bare" = only the land and the outline of the block; "fly" = the camera of the live land brings it, and the outline is there on all the way
      view = shaped(v); cur = flat(view); first = pave(view, true); if (how === "fly" && first) for (const n of first.soft.length ? first.soft : first.list) n.held = first.soft.length > 0; const n = sheet(view, how === "bare"); if (how !== "fly") only(n); place(); return n.ready;
    },
    async photo(src, [x, y, side]) { const i = await load(src); if (!i || dead) return; const c = i.cloneNode(); lay(c, i.naturalWidth, i.naturalHeight, x, y, side / i.naturalWidth); still.append(c); },   // the picture of the block page, over the land until the sharp land is there
    async paved(ms) { if (first) { await within(ms, first.all); first.open(); } for (const [id, n] of tiles) if (!n.on) { n.el.remove(); tiles.delete(id); } },                                 // the land of this view is there. A slow connection: it does not wait, and loads only the land of the next view
    ahead(ms) { if (look === "land" && !saver()) for (const m of ms) for (const q of underWay(m, ww, wh) || []) tile(q, true); },                                       // the land that the camera sees on its way: ms = its matrices at later moments
    follow(m, a) { // the camera of the live land holds the plan: m = its matrix, a = how much of the plan shows. The land of the plan comes in the fast part of the flight, when it is there for all of the window: until then the 3D land is better. Its sharpest level comes at the end, all at once
      const now = performance.now(), s = sheets[sheets.length - 1], near = s ? size(m, s.v[0] + s.v[2] / 2, s.v[1] + s.v[3] / 2) * (s.at[2] / ww) : 0, on = smooth(0.4, 0.85, near); cur = m; box.style.opacity = ""; if (!live && !tick) firm = 0; // near = 1: the window shows the goal
      const all = first && first.soft.length > 0 && first.soft.every((n) => n.on); if (all && first === closed) first.show(first.soft); if (firm < 1 && a > 0 && ((all && near * FAR > 1.04) || covered(m))) firm = min(1, firm + clamp(now - tick, 8, 50) / 240); tick = now; if (first && first === closed && near > 0.86 && first.there()) first.open();
      for (const q of sheets) q.on = a * (q === s ? on : 1 - on); for (const e of [ground, veil]) e.classList.remove("soft"); ground.style.opacity = veil.style.opacity = a * firm; paper.style.opacity = a; place(); rope(a * (look === "land" ? firm : 1), clamp(near));       // the shade around the block comes with the land: the 3D land has its own
    },
    land() { // the flight is over: the plan stands still and answers. It resolves when the land of the plan lies over the 3D land
      uncord(); cur = flat(view); box.style.opacity = paper.style.opacity = ""; if (firm === 1) veil.style.opacity = ""; only(sheets[sheets.length - 1]); live = true; place(); tell(); if (firm === 1 && (!first || first !== closed)) { ground.style.opacity = 1; return Promise.resolve(); }
      return within(2600, first ? first.all : null).then(() => { if (dead) return; cover(); if (first) first.open(); return new Promise((r) => setTimeout(r, 240)); });
    },
    get look() { return look; },
    show(x) { // the land, or FGEHA's official drawing of the same place
      if (x === look || !live) return; stop(); cover(); clearTimeout(resting); look = x; if (x === "paper" && !paper.firstChild) load(url("whole")).then((i) => { if (i && !dead && !paper.firstChild) { const c = i.cloneNode(); c.alt = ""; paper.append(c); } });
      const land = pave(view), old = sheets.slice(), n = sheet(view); place(); n.ready.then(() => { if (dead || look !== x) return; layer.dataset.look = x; for (const s of [n, ...old]) s.el.classList.add("soft"); void n.el.offsetWidth; n.on = 1; n.el.style.opacity = 1; for (const s of old) { s.on = 0; s.el.style.opacity = 0; } setTimeout(() => { if (!dead && sheets.includes(n)) { n.el.classList.remove("soft"); for (const s of old) s.el.remove(); sheets = sheets.filter((s) => !old.includes(s)); if (land) sweep(); } }, 260); });
    },
    aim(id) { goal = id; spot.classList.remove("found"); if (!id) spot.hidden = true; else { spot.querySelector("b").textContent = G.geo.plots[id].num == null ? "" : id; if (cur) place(); } },  // the point that shows where the plot is
    found() { if (goal && !calm()) { spot.classList.add("found"); } },
    pick(id) { if (id === picked) return; picked = id; for (const s of sheets) s.el.querySelector(".pick").innerHTML = pickHTML(); if (!id) api.aim(null); if (live) tell(); },
    resize() { // the window has a new shape: the same middle, the same scale
      const w = layer.clientWidth, h = layer.clientHeight; if (!w || !h || (w === ww && h === wh) || !view) { if (w && h) { ww = w; wh = h; } return false; }
      const k = ww / view[2], c = [view[0] + view[2] / 2, view[1] + view[3] / 2]; ww = w; wh = h; view = [c[0] - w / (2 * k), c[1] - h / (2 * k), w / k, h / k]; if (!live) return false; stop(); cur = flat(view); place(); restSoon(120); return true;
    },
    dispose() { dead = true; stop(); clearTimeout(resting); cancelAnimationFrame(wave); if (ro) ro.disconnect(); },
  };
  const ro = new ResizeObserver(() => { if (o.onSize) o.onSize(); else api.resize(); }); ro.observe(layer);
  box.__map = { animateTo: (v, ms) => go(shaped(v), ms) };                               // for the tests

  // ---------------------------------------------------------------- finger, mouse, wheel, buttons
  const at = (x, y) => { const r = layer.getBoundingClientRect(), k = view[2] / ww; return [view[0] + (x - r.left) * k, view[1] + (y - r.top) * k]; };
  const zoomed = (v, f, x, y) => { const [px, py] = at(x, y), w = clamp(v[2] * f, 1, 1e5), k = w / v[2]; return [px - (px - v[0]) * k, py - (py - v[1]) * k, w, v[3] * k]; };
  const centre = () => { const r = layer.getBoundingClientRect(), [t, f] = bars(); return [r.left + ww / 2, r.top + t + (wh - t - f) / 2]; };
  // with a size on, "+" keeps its plots in the window: when no gold plot would stay in the middle part, the nearest one comes to the middle. Not away from a plot that was found, not out of the chosen block, and not from a place without gold: there the visitor looks at something else on purpose
  const golden = (v) => { if (picked || !lit || !api.sees()) return v; const all = ofSize().filter((p) => !chosen || p.block === chosen); if (all.length < 10 || all.some((p) => inView(p, [v[0] + v[2] * 0.2, v[1] + v[3] * 0.2, v[2] * 0.6, v[3] * 0.6]))) return v; const c = [v[0] + v[2] / 2, v[1] + v[3] / 2], d = (p) => hypot(p.cx - c[0], p.cy - c[1]), q = all.reduce((a, p) => (d(p) < d(a) ? p : a)); return inside([v[0] + q.cx - c[0], v[1] + q.cy - c[1], v[2], v[3]]); };
  layer.querySelector(".zoom").addEventListener("click", (e) => {
    const z = e.target.closest("[data-z]"), way = z && z.dataset.z; if (!z || !live) return; if (way === "fit") { choose(null); return go(whole(), 300); }
    const to = inside(zoomed(view, way === "in" ? 0.56 : 1.8, ...centre())), gold = way === "in" ? golden(to) : to; go(gold, gold === to ? 300 : 620);
  });
  mini.addEventListener("click", () => { if (live) { choose(null); go(whole()); } });
  box.addEventListener("wheel", (e) => { e.preventDefault(); if (!live) return; stop(); hand(zoomed(view, exp(clamp(e.deltaY * (e.deltaMode ? 20 : 1), -160, 160) * (e.ctrlKey ? 0.008 : 0.0019)), e.clientX, e.clientY)); restSoon(150); }, { passive: false });
  const fingers = new Map(); let grab = null, moved = false, trail = [];
  const mid = () => { const a = [...fingers.values()]; return a.length > 1 ? [(a[0][0] + a[1][0]) / 2, (a[0][1] + a[1][1]) / 2, hypot(a[0][0] - a[1][0], a[0][1] - a[1][1])] : [...a[0], 0]; };
  const hold = () => { const [x, y, d] = mid(); grab = { v: view.slice(), p: at(x, y), d }; };
  box.addEventListener("pointerdown", (e) => {
    if (!live || (e.pointerType === "mouse" && e.button)) return; stop(); clearTimeout(resting); view = inside(view); cur = flat(view); if (!fingers.size) { moved = false; trail = []; } fingers.set(e.pointerId, [e.clientX, e.clientY]); box.setPointerCapture(e.pointerId); if (fingers.size > 1) moved = true; hold(); grab.x = e.clientX; grab.y = e.clientY;
  });
  box.addEventListener("pointermove", (e) => {
    if (!fingers.has(e.pointerId)) { if (e.pointerType === "mouse" && live) point(e); return; }
    fingers.set(e.pointerId, [e.clientX, e.clientY]); if (!moved && hypot(e.clientX - grab.x, e.clientY - grab.y) < (e.pointerType === "mouse" ? 4 : 9)) return; if (!moved) { moved = true; hold(); layer.classList.add("drag"); tip.hidden = true; }
    const [x, y, d] = mid(), r = layer.getBoundingClientRect(), w = clamp(grab.d && d ? (grab.v[2] * grab.d) / d : grab.v[2], 20, 1e5), k = w / ww; hand([grab.p[0] - (x - r.left) * k, grab.p[1] - (y - r.top) * k, w, wh * k]);
    if (fingers.size > 1 && inside([0, 0, w, wh * k])[2] !== w) hold();                  // at the limit of the zoom the fingers take a new hold
    trail.push([e.timeStamp, x, y]); if (trail.length > 6) trail.shift();
  });
  const up = (e) => {
    if (!fingers.delete(e.pointerId)) return; if (fingers.size) return hold(); layer.classList.remove("drag");
    if (!moved) { if (e.type === "pointerup") { tapDone(); tap(e); } if (!ended) restSoon(60); return; }
    const a = trail[0], b = trail[trail.length - 1], dt = a && b ? b[0] - a[0] : 0, my = run; let vx = dt > 8 && e.timeStamp - b[0] < 60 ? (b[1] - a[1]) / dt : 0, vy = dt > 8 && e.timeStamp - b[0] < 60 ? (b[2] - a[2]) / dt : 0;  // dots in a millisecond
    if (calm() || hypot(vx, vy) < 0.25) return restSoon(40);
    let t = performance.now(); const slide = (now) => { if (my !== run || dead || fingers.size) return; const g = min(50, now - t), k = view[2] / ww; t = now; hand([view[0] - vx * g * k, view[1] - vy * g * k, view[2], view[3]]); const s = exp(-g / 210); vx *= s; vy *= s; if (hypot(vx, vy) > 0.03) raf = requestAnimationFrame(slide); else restSoon(20); }; raf = requestAnimationFrame(slide); // the plan runs on a little and comes to rest
  };
  box.addEventListener("pointerup", up); box.addEventListener("pointercancel", up); box.addEventListener("pointerleave", () => { tip.hidden = true; });
  function below(e) { const el = document.elementFromPoint(e.clientX, e.clientY), d = (el && box.contains(el) && el.dataset) || {}, p = d.p || null; return { p, b: p ? G.geo.plots[p].block : d.b || null }; }
  function tap(e) { const { p, b } = below(e); if (p) o.onPlot(p); else if (b && isFar(view)) o.onBlock(b, at(e.clientX, e.clientY)); else o.onPlot(null); }  // far out a tap goes to the block, close in it opens the plot; a tap beside the plots closes the card
  let last = null, asked = 0;
  function point(e) {
    last = e; if (asked) return; asked = requestAnimationFrame(() => {
      asked = 0; if (dead || layer.classList.contains("drag")) return; const { p, b } = below(last); box.style.cursor = p || (b && isFar(view)) ? "pointer" : "";
      const q = p && G.geo.plots[p], t = q ? `<b>${q.num == null ? "Number not clear" : "Plot " + esc(p)}</b><span>${sizeLabel(q.size)}</span>` : b && isFar(view) ? `<b>Block ${b}</b><span>${G.geo.blocks[b].plots.length.toLocaleString("en-US")} plots</span>` : "";
      if (tip.innerHTML !== t) tip.innerHTML = t; tip.hidden = !t;
    });
  }
  return api;
}

// the small picture of all blocks in the corner: where in the scheme is this?
export const miniHTML = () => `<svg viewBox="0 0 ${W().toFixed(0)} ${H().toFixed(0)}" aria-hidden="true">${ACTIVE.map((b) => outline(b).map((h) => `<polygon data-m="${b}" points="${h}"/>`).join("")).join("")}<rect x="0" y="0" width="10" height="10"/></svg>`;
