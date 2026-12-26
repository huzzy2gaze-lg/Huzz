// The public website of WH Ventures: the state of the page, the numbered plan over the home page, sign-in and the account.
// The home page itself is src/home-view.js (its HTML) and src/home.js (its behaviour).
// It shows the official plan and the blocks, never our stock or our clients.
import { S, G, esc, hooks, toast, oneTap } from "./core.js";
import { SITE_DEFAULTS, PRICED, PLOT_SIZES, outlook } from "./content.js";
export { SITE_DEFAULTS };
import { SIZES, ACTIVE } from "./geo.js";
import { makePlan, miniHTML, WAY, WAY2 } from "./plan.js";
import { head, foot, waHref, ICON } from "./home-view.js";
import SQUARE from "./block-views.json";
import { setHome, keepPlace, ownStep, stepOver, placeNow, placeOf, canFly, landPoint, landSheet, flyIn, flyOut, mapModeOff, stageAsleep, homePlace, goTo } from "./home.js";

// One home page. The names of its sections work as addresses (#prices), and so do the names of the old pages.
const OLD = { experience: "home", blocks: "numbers", outlook: "prices", contact: "book" };
export const HOME_SECTIONS = ["home", "site", "where", "numbers", "prices", "dates", "steps", "checks", "questions", "book", "plan", ..."abcdefgh"].map((h) => (h.length > 1 ? h : "plan-" + h)); // #plan-a opens the numbered plan at Block A
const SITE_PAGES = [...HOME_SECTIONS, ...Object.keys(OLD), "account", "signin"];
export const isPlace = (h) => SITE_PAGES.includes(h) || /^(plan-[a-h]-\d{1,4}|book-[a-h])$/.test(h); // #plan-b-310 opens the plan at that plot (the link of the button "Share"). #book-a opens the form, and the form knows the block (the links of the block pages)
// the address after "#". People and programs write more after it (#plan-b?utm_source=...) or capital letters (#plan-B-310): the place still counts. Other texts stay as they are (the addresses of the sales system)
export const hashNow = () => { let h = location.hash.slice(1); try { h = decodeURIComponent(h); } catch (e) {} const p = h.split(/[?&]/)[0].toLowerCase(); return isPlace(p) ? p : h; };
export const sectionOf = (h) => OLD[h] || (/^book-/.test(h) ? "book" : h) || "home";
export const sitePageFor = (h) => (["account", "signin"].includes(h) ? h : "home");
export const isHome = () => S.sitePage === "home";

const set = (k) => ((S.site[k] || "").trim() || SITE_DEFAULTS[k] || "");
const company = () => set("company") || "WH Ventures";
const wa = (msg, num) => waHref(num || set("whatsapp"), company(), msg);

// everything that the page shows and that can change while it is open
export function siteModel() {
  const acc = S.account || {}, m = { company: company(), now: Date.now(), team: !!S.me };
  for (const k of ["phone", "phone2", "whatsapp", "email", "address", "hours", "meet_link", "credits"]) m[k] = set(k);
  m.account = S.me ? `<button type="button" data-act="toApp">Sales system</button>` : S.user ? `<a href="#account">My account</a>` : S.mode && S.mode !== "public" ? `<a href="#signin">Sign in to save plots</a>` : "";
  m.form = { sent: S.siteSent || null, canSubmit: !(S.api && S.api.canSubmit === false), whatsappLink: S.mode === "public" && S.siteSent ? S.api.lastLink || "" : "", offerAccount: !S.user && !!S.mode && S.mode !== "public",
    blocks: [...S.siteBlocks].sort(), plot: plotNo(), ans: S.bookAns || {}, time: S.bookTime || "", more: !!S.bookMore, busy: !!S.bookBusy, help: S.bookHelp || null, name: acc.full_name, phone: acc.phone, wa: acc.whatsapp, email: acc.email };
  return m;
}

// ---------------------------------------------------------------- the numbered plan
// It opens over the home page in one movement: the camera of the live land flies straight to the block or the plot, the plan comes
// in over the land at its true place, and a sharp drawing with the numbers waits at the end. "Back" is the same way up.
// The drawing itself and its movements are in src/plan.js; this part opens it, closes it and shows the card of a plot.
const calm = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
const wait = (ms) => new Promise((r) => setTimeout(r, calm() ? 0 : ms)), frame = () => new Promise((r) => requestAnimationFrame(r));
const soft = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const saved = () => (S.account && S.account.saved) || [];
const share = (text, h) => `https://wa.me/?text=${encodeURIComponent(text + " " + location.href.split("#")[0] + h)}`;
const SVG = (d, w = 20) => `<svg viewBox="0 0 24 24" width="${w}" height="${w}" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
export const plotNo = () => (/^[A-H]-\d{1,4}$/.test(S.sitePlot || "") ? S.sitePlot : ""); // 145 plots have no clear number on the plan: a call about such a plot names only its block

let P = null;            // the open plan (src/plan.js)
let turn = 0;            // each opening, search and closing has its number: an older one stops
let arriving = false;    // the view is still on its way to the plot: its card waits
let before = null;       // the button that opened the plan: the focus goes back to it
let pushed = false, from = null, gone = -1e9; // the plan has its own step in the history, so the Back button of a phone closes it. from: the place of the page under it (src/home.js, placeNow). gone: when the plan closed
const layerOf = () => document.querySelector(".xmaplayer");
const hold = () => { const y = placeOf(from); if (y != null && Math.abs(scrollY - y) > 1) scrollTo({ top: y, behavior: "instant" }); }; // a step back makes some browsers go to the start of the section, and after a turn of the phone to a wrong place

function layerHTML(at) {
  return `<div class="xmaplayer whole" role="dialog" aria-modal="true" aria-label="The numbered plan" tabindex="-1">
    <div class="planmap" style="opacity:0"></div><div class="spot" hidden><i></i><b></b></div><div class="tip" hidden></div>
    <div class="xbar"><button type="button" class="xmapback" data-act="mapClose" aria-label="Back to the page">${SVG('<path d="M19 12H5M11 6l-6 6 6 6"/>', 22)}<span>Back</span></button><p>Plots and numbers from FGEHA's official plan</p>
      <form class="mapsearch" id="searchForm" role="search" novalidate><label><span class="sr">Block</span><select id="qb">${ACTIVE.map((b) => `<option value="${b}"${b === at ? " selected" : ""}>Block ${b}</option>`).join("")}</select></label><label class="grow"><span class="sr">Plot number</span><input id="q" type="text" inputmode="numeric" enterkeyhint="search" placeholder="Plot number" autocomplete="off"></label><button class="btn gold">Find</button></form></div>
    <p class="xerr" role="alert" hidden></p>
    <nav class="xblocks" aria-label="Go to a block"><div class="say"><p>Choose a block, or type a plot number.</p><a class="ask link" target="_blank" rel="noopener" hidden></a><b class="fact" hidden></b></div>${ACTIVE.map((b) => `<button type="button" data-goblock="${b}" aria-label="Block ${b}">${b}</button>`).join("")}</nav>
    <div class="xtools"><div class="looks" role="group" aria-label="Show the plan as">${[["land", "Land"], ["paper", "Official plan"]].map(([k, t], i) => `<button type="button" data-show="${k}" aria-pressed="${!i}">${t}</button>`).join("")}</div>
    <label class="bysize"><span class="sr">Show the plots of one size</span><select id="qs"><option value="">All sizes</option>${["1K", "14M", "10M"].map((z) => `<option value="${z}">${SIZES[z].label}</option>`).join("")}</select></label></div>
    <button type="button" class="mini" aria-label="See the whole plan">${miniHTML()}</button>
    <div class="zoom"><button type="button" data-z="in" aria-label="Zoom in">${SVG('<path d="M12 5v14M5 12h14"/>')}</button><button type="button" data-z="out" aria-label="Zoom out">${SVG('<path d="M5 12h14"/>')}</button><button type="button" data-z="fit" aria-label="See the whole plan">${SVG('<path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/>')}</button></div>
    <div class="cards" role="status"></div>
  </div>`;
}
// what the plan and the market say about a plot. It does not say that the plot is for sale
function cardHTML(id) {
  const p = G.geo.plots[id], sz = SIZES[p.size], no = plotNo(), o = PRICED.includes(p.block) && p.size === "1K" ? outlook(p.block) : null, cr = (v) => String(+v.toFixed(2));
  const name = no ? "Plot " + esc(id) : "A plot in Block " + p.block, price = o ? `${sz.label} plots in Block ${p.block} ask ${o.today[1] > o.today[0] ? cr(o.today[0]) + " to " + cr(o.today[1]) : cr(o.mid)} crore (${o.asOf.replace("Oct", "October").replace("Nov", "November")}).` : "Ask us for the price today.";
  const what = no ? "plot " + id : "a plot in Block " + p.block, send = share(`${what[0].toUpperCase() + what.slice(1)} (${sz.label}) in DHA Margalla Orchard, on the official plan:`, "#plan-" + (no || p.block).toLowerCase());
  return `<div class="plotcard"><button type="button" class="x" data-act="closePlot" aria-label="Close">${SVG('<path d="M6 6l12 12M18 6 6 18"/>')}</button><a class="x send" target="_blank" rel="noopener" href="${send}" aria-label="Send this plot to a person on WhatsApp" title="Send this plot to a person">${SVG('<path d="M12 15V4M8 7.6 12 4l4 3.6M6 12.5V19h12v-6.5"/>')}</a><h3>${name}</h3><p>${sz.label}, ${sz.dims}${sz.sqyd ? `, ${sz.sqyd} sq yd` : ""}${no ? "" : ". Its number is not clear on the plan: ask us."}</p><p>${price} Not every plot is for sale. Ask us about ${no ? "this one" : "it"}.</p>
    <div class="row"><a class="btn rose" target="_blank" rel="noopener" href="${wa(`is ${what} (${sz.label}) in DHA Margalla Orchard for sale, and for how much?`)}">${ICON.chat}Ask if it is for sale<span class="sr">, on WhatsApp</span></a><a href="#book" class="btn line" data-act="askPlot" data-block="${p.block}">Book a call<span class="sr"> about this plot</span></a>${S.user && !S.me && no && S.mode !== "artifact" ? `<button type="button" class="btn line" data-saveplot="${esc(id)}">${saved().includes(id) ? "Saved" : "Save plot"}</button>` : ""}</div></div>`;
}
let shown = "";
function drawCard() {
  const box = layerOf() && layerOf().querySelector(".cards"); if (!box) return;
  const html = S.sitePlot && !arriving ? cardHTML(S.sitePlot) : "", old = box.firstElementChild; if (html === shown) return; shown = html;
  if (!html) { if (old) { old.classList.add("bye"); old.inert = true; setTimeout(() => old.remove(), calm() ? 0 : 220); } return; }
  const t = document.createElement("div"); t.innerHTML = html; const c = t.firstElementChild, keep = old && old.contains(document.activeElement) && document.activeElement.dataset.saveplot;
  if (old && !old.classList.contains("bye")) { c.classList.add("still"); old.replaceWith(c); } else { if (old) old.remove(); box.append(c); }  // from plot to plot the card stays, only its words change
  if (keep) { const e = c.querySelector("[data-saveplot]"); if (e) e.focus({ preventScroll: true }); }
}
function cardBox(id) { // where the card of this plot will stand in the window (left, top, right, bottom): the plot comes to the middle of the part that it leaves free
  const l = layerOf(), box = l.querySelector(".cards"), t = document.createElement("div"), was = S.sitePlot; t.style.cssText = "position:absolute;left:0;right:0;visibility:hidden"; S.sitePlot = id; t.innerHTML = cardHTML(id); S.sitePlot = was; box.append(t); const h = t.firstElementChild.offsetHeight; t.remove();
  const r = box.getBoundingClientRect(), o = l.getBoundingClientRect(); return [r.left - o.left, r.bottom - o.top - h, r.right - o.left, r.bottom - o.top];
}
// a phone closes its keyboard first, then the window is measured (while the keyboard is there, some browsers show half a window)
async function keyboardGone() {
  const v = window.visualViewport; if (!v || !matchMedia("(pointer: coarse)").matches || innerWidth > innerHeight * 1.6) return;
  const long = Math.max(screen.width, screen.height), t = performance.now(); let h = 0, same = 0;
  while (performance.now() - t < 650) { await frame(); const n = v.height; same = Math.abs(n - h) < 1 ? same + 1 : 0; h = n; if (same > 2 && n > 0.68 * long) return; }
}
function stand() { // the flight is over: the plan stands still and answers. The live land rests as soon as the land of the plan lies over it
  const l = layerOf(), p = P; if (!p || !l || l.dataset.closing || l.dataset.stands) return; l.dataset.stands = 1; l.classList.add("in");
  p.land().then(() => { if (P !== p || l.dataset.closing) return; l.classList.add("solid"); document.body.classList.add("mapopen"); stageAsleep(true); });
}
// the plots of one size as gold light. No plot of this size in the window, or nearly none in this block: the whole plan comes back
let sizing = 0, sized = null;                                                                                 // a size that waits for the file of the plan
const ofSize = (b, z) => G.geo.blocks[b].plots.filter((p) => p.size === z).length, few = (b, z) => ofSize(b, z) < 10;
function bySize(z) {
  if (!P) return; const l = layerOf(), qb = l.querySelector("#qb"), b = where[0]; l.querySelector("#qs").value = z || ""; P.light(z || null); for (const e of l.querySelectorAll("[data-goblock]")) e.classList.toggle("less", !!z && few(e.dataset.goblock, z));
  const away = z && !flying && ((b && few(b, z)) || !P.sees()); if (away) { if (S.sitePlot) { S.sitePlot = null; renderLayer(); } P.choose(null); P.go(P.whole()); }
  if (z && (away || where[1]) && !l.querySelector("#q").value && few(qb.value, z)) qb.value = ACTIVE.reduce((a, k) => (ofSize(k, z) > ofSize(a, z) ? k : a)); // the search starts in a block that has this size
  helpLine();
}
let where = [null, true, false];                                                                  // what the window shows: block, the whole plan, one block whose numbers are too small to read
function helpLine() { // what the visitor sees, what a tap does now, and the question to us that fits
  const l = layerOf(), [b, far, small] = where, z = P && P.lit, t = z && SIZES[z].label; if (!l) return;
  const none = z && b && !far && !ofSize(b, z), lost = z && !flying && !P.sees(), o = !z && !far && PRICED.includes(b) && outlook(b), cr = (v) => v.toFixed(2);
  l.querySelector(".xblocks p").textContent = none ? `Block ${b} has no ${t} plots.` : lost ? `No ${t} plots in this part.` : z && far ? "Tap the gold to go closer." : far ? "Choose a block, or type a plot number." : small ? "Tap for plot numbers." : "Tap a plot for details.";
  const say = (e, words) => { e.hidden = !words; e.textContent = words || ""; }, a = l.querySelector(".xblocks .ask"), size = z && PLOT_SIZES.find((r) => r[4] === z);
  say(l.querySelector(".xblocks .fact"), size ? `${t}: ${size[1]} × ${size[2]} ft, ${size[5].toLocaleString("en-US")} plots` : o ? `1 Kanal: ${o.today[1] > o.today[0] ? cr(o.today[0]) + " to " + cr(o.today[1]) : cr(o.mid)} crore asked, ${o.asOf}` : "");
  say(a, none || lost || (far && !z) ? "" : z ? "Ask the price" : `Ask about Block ${b}`);
  if (!a.hidden) { const at = b && !far ? `Block ${b} of ` : ""; a.href = wa(z ? `what is the price of a ${t} plot in ${at}DHA Margalla Orchard today?` : `I want to buy a plot in ${at}DHA Margalla Orchard. Which plots are for sale now?`); a.setAttribute("aria-label", z ? `Ask the price of ${t} plots, on WhatsApp` : `Ask about Block ${b}, on WhatsApp`); }
}
// a new wish in the middle of the way in: the flight ends first, then the plan moves on (a cut in the air looks like a fault)
let flying = false, next = null, again = null, part = [0.36, 0.66];                              // part: in this part of the flight the plan comes over the land
const goBlock = (b, at) => { noError(); if (flying) { next = () => goBlock(b, at); return; } turn++; stand(); S.findBlock = b; arriving = false; S.sitePlot = null; renderLayer(); const l = layerOf(); l.querySelector("#q").value = ""; l.querySelector("#qb").value = b; const v = P.blockView(b, at); P.choose(b); P.go(v); };   // on a phone the first tap on a block shows all of it, the second one its numbers
async function goPlot(id) { // from the place where the visitor is to a plot
  if (flying) { next = () => goPlot(id); P.pick(id); P.aim(id); return; }
  const my = ++turn; stand(); S.findBlock = G.geo.plots[id].block; S.sitePlot = null; arriving = true; renderLayer(); await keyboardGone(); if (my !== turn || !P) return;
  S.sitePlot = id; P.resize(); P.choose(S.findBlock); P.pick(id); P.aim(id); await P.go(P.plotView(id, cardBox(id))); if (my === turn && P) arrive();
}
function arrive() { arriving = false; drawCard(); P.found(); }
const handlers = {
  onPlot(id) { // a tap: the card opens. The view moves only when the plot is under the card or a button, or too small to read
    if (!id) { if (S.sitePlot) { S.sitePlot = null; renderLayer(); } return; }
    turn++; arriving = false; S.sitePlot = id; S.findBlock = G.geo.plots[id].block; P.choose(S.findBlock); P.aim(null); renderLayer();
    const p = G.geo.plots[id], v = P.view, k = innerWidth / v[2], X = p.pts.map((q) => (q[0] - v[0]) * k), Y = p.pts.map((q) => (q[1] - v[1]) * k), c = cardBox(id), [x0, y0, x1, y1] = [Math.min(...X) + 8, Math.min(...Y) + 8, Math.max(...X) - 8, Math.max(...Y) - 8];
    const under = (l, t, r, b) => x1 > l && x0 < r && y1 > t && y0 < b, seen = [...layerOf().querySelectorAll(".mini,.zoom,.looks,.bysize,.xblocks")].filter((e) => getComputedStyle(e).visibility !== "hidden").map((e) => e.getBoundingClientRect());
    if (k * p.sh < 14 || x0 < 0 || x1 > innerWidth || y0 < layerOf().querySelector(".xbar").offsetHeight || y1 > innerHeight || under(...c) || seen.some((r) => under(r.left, r.top, r.right, r.bottom))) P.go(P.plotView(id, c));
  },
  onBlock: (b, at) => goBlock(b, at),
  onSize() { // the phone was turned: as soon as the window stands still, the plot comes to the free part beside its card, or the whole plan fills the window again
    if (!P || !P.resize()) return; clearTimeout(sizing); const p = P, my = turn;
    sizing = setTimeout(() => { if (P !== p || my !== turn || flying || arriving) return; if (S.sitePlot) P.go(P.plotView(S.sitePlot, cardBox(S.sitePlot)), 260); else if (layerOf().classList.contains("whole")) P.go(P.whole(), 260); }, 110);
  },
  onView(b, far, small) { // the letters, the search and the small picture say which block this is
    const l = layerOf(); if (!l) return; where = [b, far, small]; helpLine(); for (const e of l.querySelectorAll("[data-goblock]")) e.setAttribute("aria-pressed", e.dataset.goblock === b);
    const s = l.querySelector("#qb"); if (b && document.activeElement !== s && !l.querySelector("#q").value) s.value = b;
  },
};
// a link to the plan: the picture of the block fills the screen (index.html). Which part of the plan does the window show? The same crop as "background-size: cover"
const byLink = () => document.documentElement.classList.contains("toplan"), uncover = () => document.documentElement.classList.remove("toplan");
const pictured = (b, [w, h]) => { const q = SQUARE[b], k = Math.max(w, h) / q[2]; return [q[0] + (q[2] - w / k) / 2, q[1] + (q[2] - h / k) / 2, w / k, h / k]; };
// block: a letter or "all". pt: the place of the tap on the land. plot: fly straight to this plot. back: the element that gets the focus when the plan closes (without it: the one that has it now). size: all plots of this size light up ("14M")
export async function openMap(b, pt, plot, back, size) {
  if (S.mapOpen) { const l = layerOf(); if (l && l.dataset.closing) again = [b, pt, plot, back, size]; return; }   // a tap while the camera is on its way back: it counts, right after
  if (!G.geo) { // still loading: it opens as soon as it is there
    if (S.bootErr) return toast(S.bootErr, "err");
    waiting = b === "all" ? "plan" : "plan-" + b.toLowerCase(); asked = performance.now(); sized = size; uncover(); return toast("The plan is loading. It opens in a moment.");
  }
  const site = document.querySelector("[data-home]"); if (!site || (b !== "all" && !G.geo.blocks[b])) return;
  const my = ++turn, at = pt ? landPoint(pt) : null; from = placeNow(); before = back || document.activeElement; oneTap();
  if (!/^#plan/.test(location.hash)) { keepPlace(); ownStep({ plan: 1 }); pushed = true; }
  S.mapOpen = b; S.sitePlot = null; S.findBlock = b === "all" ? null : b; arriving = !!plot; shown = ""; size = size || sized; sized = null; where = [plot ? plot.split("-")[0] : S.findBlock, !plot && b === "all", false];
  const t = document.createElement("div"); t.innerHTML = layerHTML(plot ? plot.split("-")[0] : b === "all" ? "A" : b); const layer = t.firstElementChild, strip = layer.querySelector(".xblocks"), looks = layer.querySelector(".looks"), mini = layer.querySelector(".mini"); site.append(layer);
  if (plot) layer.querySelector("#q").value = plot.split("-")[1] || "";
  // the height of the letters, and with very large text the small map makes room for "Official plan"
  const room = new ResizeObserver(() => { layer.style.setProperty("--strip", strip.offsetHeight + "px"); const a = looks.getBoundingClientRect(), b = mini.getBoundingClientRect(); layer.classList.toggle("tight", b.width > 0 && a.right > b.left && a.left < b.right && a.bottom > b.top && a.top < b.bottom); }); for (const e of [strip, looks, layer]) room.observe(e);
  document.body.style.setProperty("--bar", innerWidth - document.documentElement.clientWidth + "px"); document.body.classList.add("mapmode"); document.body.classList.toggle("mapover", !byLink() && !canFly()); // the page fades away and does not scroll. No live land in the window (the lower half of the page): the page stays, and the plan comes in over it
  if (plot) await keyboardGone(); if (my !== turn) return;
  P = makePlan(layer, handlers); const view = plot ? P.plotView(plot, cardBox(plot)) : b === "all" ? P.whole() : P.blockView(b, at), win = [layer.clientWidth, layer.clientHeight];
  const own = plot ? plot.split("-")[0] : b === "all" ? null : b; if (own) { P.choose(own); handlers.onView(own, false, !plot && innerWidth < innerHeight); } if (plot) { S.sitePlot = plot; P.pick(plot); }   // the letter of the block, its outline and its line of help are there from the start
  flying = true; next = null; let here = false; const come = () => { if (here || my !== turn) return; here = true; layer.classList.add("in"); if (plot && !next) arrive(); if (size) bySize(size); };   // the card and the buttons come while the view settles
  if (byLink() && SQUARE[b]) { // the plan starts at the place of the picture, takes over from it, and moves to its first view
    const first = calm() ? view : pictured(b, win), pics = layer.querySelector(".planmap"), src = /url\("?(.+?)"?\)/.exec(getComputedStyle(document.getElementById("pre")).backgroundImage);
    P.set(first, calm() ? "" : "bare"); pics.style.opacity = 0; if (src) await P.photo(src[1], SQUARE[b]); await P.paved(700); if (my !== turn) return;
    layer.classList.add("fade"); P.land(); if (plot) P.aim(plot); await wait(calm() ? 0 : 300); if (my !== turn) return; uncover(); setTimeout(come, plot ? 900 : 620); await P.go(view, plot ? 1500 : 1200); if (my !== turn) return;
  } else if (canFly()) {
    const via = own && P.over(own, view); part = via ? [0.09, 0.42] : [0.26, 0.64]; P.set(view, "fly"); P.follow(landSheet(), 0); if (plot) P.aim(plot); P.ahead((via ? WAY2 : WAY).map((f) => landSheet(f, view, win, via))); await frame();   // via: first over the whole block, then down
    if (my === turn) await flyIn(view, win, (m, f) => { if (P && my === turn) { P.follow(m, soft(...part, f)); if (f > (via ? 0.975 : 0.94)) come(); } }, via ? (plot ? 2200 : 1900) : plot ? 1750 : 1500, own, via);
    if (my !== turn) return;
  } else { // without the live land the plan comes in over the page, a little wider, and settles
    const k = calm() ? 1 : plot ? 2.1 : 1.14, c = [view[0] + view[2] / 2, view[1] + view[3] / 2]; P.set([c[0] - (view[2] * k) / 2, c[1] - (view[3] * k) / 2, view[2] * k, view[3] * k]); layer.classList.add("fade"); P.land();
    if (plot) P.aim(plot); if (k > 1) { setTimeout(come, plot ? 560 : 260); await P.go(view, plot ? 850 : 520); } if (my !== turn) return;
  }
  flying = false; come(); stand(); if (next) { const go = next; next = null; return go(); }
  if (!plot) { const typed = b === "all" && matchMedia("(hover:hover) and (pointer:fine)").matches; (size ? layer.querySelector("#qs") : typed ? layer.querySelector("#q") : layer).focus({ preventScroll: true }); } // after a tap on the land the plan itself has the focus: no frame around "Back". The first Tab goes to it
}
// the state changed (a card closed, a plot saved, the visitor signed in): the plan and its card follow
export function renderLayer() { if (!P) return; P.pick(S.sitePlot); drawCard(); }
// the search in the bar of the plan
export function findPlot(b, n) {
  const l = layerOf(), e = l.querySelector(".xerr"), say = (t) => { e.textContent = t; e.hidden = !t; l.querySelector("#q").setAttribute("aria-invalid", String(!!t)); };
  if (!n) { say(""); return goBlock(b); }
  if (!G.geo.plots[b + "-" + n]) { const k = G.geo.blocks[b].plots.map((p) => p.num).filter((v) => v != null); l.querySelector("#q").select(); return say(`Block ${b} has no plot ${n}. Its numbers go from ${Math.min(...k)} to ${Math.max(...k)}.`); }
  say(""); if (!matchMedia("(pointer:fine)").matches && document.activeElement) document.activeElement.blur(); goPlot(b + "-" + n);
}
const noError = () => { const m = document.querySelector(".xerr"); if (m && !m.hidden) { m.hidden = true; document.getElementById("q").setAttribute("aria-invalid", "false"); } }; // the visitor goes on: the message about a wrong number does not stay
function put() { uncover(); const l = layerOf(); if (P) P.dispose(); P = null; flying = false; next = null; if (l) l.remove(); S.mapOpen = null; arriving = false; document.body.classList.remove("mapopen", "mapmode", "mapback", "mapover"); }
export async function closeMap() {
  const layer = layerOf(); if (!S.mapOpen || !layer || layer.dataset.closing) return;
  const [a, z] = flying ? part : [0.4, 0.8]; turn++; flying = false; next = null; if (pushed) { pushed = false; gone = performance.now(); history.back(); }
  oneTap(); layer.dataset.closing = 1; layer.classList.add("out"); layer.classList.toggle("quiet", !!S.sitePlot); layer.inert = true; arriving = false; S.sitePlot = null; if (P) { P.aim(null); P.light(null); } drawCard(); // the plot stays rose until the plan is gone
  document.body.classList.remove("mapopen"); let y = placeOf(from);
  if (y != null) { if (from.w !== innerWidth && before && before.closest && before.closest(".paper")) { const r = before.getBoundingClientRect(); y = Math.round(r.top + scrollY - (innerHeight - r.height) / 2); } from = { w: innerWidth, y: homePlace(y, from.w !== innerWidth && before) }; } hold(); // after a turn of the phone: the row that the visitor tapped stands in the middle
  stageAsleep(false);
  const fly = P && canFly(); document.body.classList.toggle("mapover", !fly);
  if (fly) { const p = P, win = [layer.clientWidth, layer.clientHeight]; layer.classList.remove("in", "solid"); p.ahead(WAY.map((f) => landSheet(f, p.view, win)).reverse()); await flyOut(p.view, win, (m, f) => { p.follow(m, soft(a, z, f)); if (f < 0.1) document.body.classList.add("mapback"); /* the words come when the land is nearly still, never over a moving picture */ }, 1200); }
  else { layer.classList.add("fadeout"); await wait(240); }
  put(); hold(); mapModeOff(); stepOver();
  if (/^#plan/.test(location.hash)) history.replaceState(null, "", location.pathname + location.search);
  if (before && before.isConnected && before !== document.body) before.focus({ preventScroll: true });
  if (again) { const q = again; again = null; openMap(...q); }
}
// a link in the plan ("Book a call about this plot") leaves it at once
export function leaveMap() { const step = pushed; pushed = false; turn++; put(); mapModeOff(); stepOver(); hooks.render(); return step; }
if (typeof window !== "undefined") {
  for (const [k, by] of [["pointerdown", true], ["keydown", false]]) addEventListener(k, () => document.body.classList.toggle("byhand", by), { capture: true, passive: true });
  addEventListener("popstate", () => { if (!S.mapOpen && performance.now() - gone > 500) return; requestAnimationFrame(hold); if (S.mapOpen && pushed) { pushed = false; closeMap(); } });
  addEventListener("click", (e) => { const t = e.target.closest && e.target.closest("[data-goblock],[data-show]"); if (!t || !P || !layerOf().contains(t)) return; if (t.dataset.goblock) return goBlock(t.dataset.goblock);
    P.show(t.dataset.show); for (const b of layerOf().querySelectorAll("[data-show]")) b.setAttribute("aria-pressed", b.dataset.show === P.look); });
  addEventListener("change", (e) => { if (S.mapOpen && /^q[sb]$/.test(e.target.id)) { noError(); if (e.target.id === "qs") bySize(e.target.value); } });
  addEventListener("input", (e) => { if (e.target.id === "q" && S.mapOpen) noError(); });
  addEventListener("pointerdown", (e) => { if (S.mapOpen && !(e.target.closest && e.target.closest(".mapsearch"))) noError(); }, { capture: true, passive: true });
  addEventListener("keydown", (e) => {
    if (!S.mapOpen) return;
    if (e.key === "Escape") { if (S.sitePlot && !arriving) { S.sitePlot = null; hooks.render(); } else closeMap(); }
    if (e.key === "Tab") { // the focus stays in the plan while it is open
      const f = [...document.querySelectorAll(".xmaplayer button,.xmaplayer a,.xmaplayer input,.xmaplayer select")].filter((q) => q.offsetParent && getComputedStyle(q).visibility !== "hidden"); if (!f.length) return;
      const a = document.activeElement, first = f[0], last = f[f.length - 1];
      if (!f.includes(a) || (e.shiftKey && a === first) || (!e.shiftKey && a === last)) { e.preventDefault(); (e.shiftKey ? last : first).focus(); }
    }
  });
}
setHome({ openMap, toast, leaveMap: () => { waiting = sized = null; return S.mapOpen && leaveMap(); }, pick: (b) => { S.siteBlocks.add(b); S.siteSent = false; hooks.render(); } });

// ---------------------------------------------------------------- the small pages: sign in, account
export function sitePage() {
  const m = siteModel(), body = S.sitePage === "account" ? account() : signin();
  return `<div class="site hm sub"><header class="hdr" data-tone="paper">${head(m)}</header><main class="light"><section class="paper"><div class="wrap">${body}</div></section></main><footer class="ft">${foot(m)}</footer></div>`;
}
function signin() {
  if (S.user) return account();
  if (S.mode === "public") return `<div class="narrow"><h1>News about new plots.</h1><p class="lead">Send us a message on WhatsApp and we add you to our list for DHA Margalla Orchard.</p><p><a class="btn rose big" target="_blank" rel="noopener" href="${wa("please add me to your list for DHA Margalla Orchard.")}">Join on WhatsApp</a></p></div>`;
  return `<div class="narrow"><h1>Sign in.</h1><p class="lead">Save plots, follow your calls, and get news about new plots. The account is free. Our team signs in here too.</p>
    ${S.mode === "demo" ? `<p><b>Demo.</b> Choose a person.</p><div class="who demo-who">${S.api.demoUsers.map((u) => `<button class="whobtn" data-demo="${esc(u.email)}"><span><b>${esc(u.name)}</b><small>${esc(u.note)}</small></span></button>`).join("")}</div>`
      : S.mode === "artifact" ? `<p class="note">On the test page, claude.ai knows who you are. Client accounts work on the real website.</p>`
      : `${S.api.google ? `<p><button class="btn line big" data-act="signIn">Continue with Google</button></p>` : ""}
        ${new URLSearchParams(location.search).has("code") && !S.ui.linkSent ? `<p role="alert"><b>The link did not work in this browser.</b> Ask for a new link here, and open it in this browser.</p>` : ""}
        <form id="emailForm" class="enq"><label><span>${S.api.google ? "Or get a sign-in link by e-mail" : "Get a sign-in link by e-mail"}</span><input id="si_email" type="email" autocomplete="email" required></label><button class="btn rose big" type="submit">Send the link</button></form>
        ${S.ui.linkSent ? `<p role="status"><b>We sent a link to your e-mail.</b> Open it in this same browser. In the Facebook or Instagram app, open our website in Safari or Chrome first, and ask for the link there.</p>` : ""}
        <p class="note">When you sign in, you agree to our <a href="/privacy">privacy policy</a>.</p>`}</div>`;
}
function account() {
  if (S.me) return `<div class="narrow"><h1>You are signed in as a team member.</h1><p><button class="btn rose big" data-act="toApp">Open the sales system</button></p></div>`;
  if (!S.user) return signin();
  if (S.mode === "artifact") return `<div class="narrow"><h1>My account.</h1><p>Client accounts work on the real website.</p></div>`;
  const a = S.account || {}, likes = new Set(S.ui.acInterests || a.interests || []);
  const status = { new: "Received. We will call you.", assigned: "We will call you.", contacted: "We called you.", converted: "In progress with our team.", closed: "Closed." };
  return `<div class="two acc"><div><h1>${esc(a.full_name || "Welcome.")}</h1>
      <form class="enq" id="accountForm"><label><span>Name</span><input id="ac_name" value="${esc(a.full_name || "")}" autocomplete="name"></label>
      <label><span>Phone number</span><input id="ac_phone" type="tel" value="${esc(a.phone || "")}" autocomplete="tel"></label>
      <label><span>WhatsApp (optional)</span><input id="ac_wa" type="tel" value="${esc(a.whatsapp || "")}"></label>
      <div class="lbl">Blocks I like</div><div class="chiprow">${ACTIVE.map((b) => `<button type="button" class="chip2${likes.has(b) ? " on" : ""}" aria-pressed="${likes.has(b)}" data-acblock="${b}">${b}</button>`).join("")}</div>
      <label class="check"><input type="checkbox" id="ac_optin"${a.marketing_opt_in ? " checked" : ""}><span>Send me news about new plots by WhatsApp, SMS or e-mail.</span></label>
      <p class="note">${esc(a.email || "")}</p><button class="btn rose big" type="submit">Save</button></form>
      <button class="link" data-act="signOut">Sign out</button></div>
    <div class="acc2"><h2>Saved plots</h2>${(a.saved || []).length ? `<div class="chiprow">${a.saved.map((p) => `<a href="#plan" class="chip2" data-siteplot="${esc(p)}">${esc(p)}</a>`).join("")}</div>` : `<p>No saved plots yet. Open the plan, tap a plot and choose "Save plot".</p><p><a class="btn line" href="#plan">Open the plan</a></p>`}
      <h2>My calls</h2>${S.myLeads.length ? `<ul class="calls">${S.myLeads.map((l) => `<li><b>${esc([l.blocks && l.blocks.length ? "Block " + l.blocks.join(", ") : "", l.plot_id || "", new Date(l.created_at).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" })].filter(Boolean).join(", "))}</b><span>${status[l.status] || esc(l.status)}</span>${l.message ? `<small>${esc(l.message)}</small>` : ""}</li>`).join("")}</ul>` : `<p>No calls yet.</p><p><a class="btn line" href="#book">Book a call</a></p>`}</div></div>`;
}

// the address in the browser -> the place on the page
let waiting = null, asked = 0; // a wish to see the plan before its file is there. asked: the time of the tap (0: a link)
export function toSection(h) {
  const id = sectionOf(h), b = (/^book-([a-h])$/.exec(h) || [])[1]; if (b && !S.siteBlocks.has(b.toUpperCase())) { S.siteBlocks.add(b.toUpperCase()); S.siteSent = false; hooks.render(); }
  if (/^plan/.test(id)) {
    if (!G.geo) { waiting = h; asked = 0; sized = null; return; }
    const link = id.slice(5).toUpperCase(), plot = S._openPlot || (/-\d/.test(link) ? link : null); S._openPlot = null; // a saved plot, or the plot of the link
    openMap((plot || link).split("-")[0] || "all", null, plot && G.geo.plots[plot] ? plot : null); return;
  }
  uncover();
  goTo(id, false);
}
export function planReady() { // the visitor who went on and types in the form, or who tapped long ago, does not get the plan over the page by surprise
  const h = waiting, late = asked && performance.now() - asked > 15000, busy = document.activeElement && /^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement.tagName); waiting = null; if (h && !late && !busy) toSection(h); else { sized = null; uncover(); }
}
export function planFailed() { if (!waiting) return; waiting = sized = null; toast(S.bootErr, "err"); }

// the ad (utm_source, utm_campaign ...) or the website that brought the visitor, kept for the booking. The light pages keep it in the same way (tools/pages/page.js)
let from1 = "";
export function adSource() {
  try {
    const ref = document.referrer ? new URL(document.referrer) : null, own = !!ref && ref.origin === location.origin;
    const q = new URLSearchParams(location.search || location.hash.split("?")[1] || (own ? ref.search : "")); // from /block-a?utm_source=... : the page before had the marks of the ad
    const found = ["utm_source", "utm_medium", "utm_campaign", "utm_content", "fbclid", "gclid"].filter((k) => q.get(k)).map((k) => `${k}=${q.get(k)}`.slice(0, 60)).join("&");
    let kept = from1; try { kept = sessionStorage.getItem("wh_src") || kept; } catch (e) {}
    from1 = found || kept || (ref && !own ? "referrer=" + ref.hostname : "");
    if (from1 && from1 !== kept) try { sessionStorage.setItem("wh_src", from1); } catch (e) {}
    return from1 || (own ? "page=" + ref.pathname : "direct");
  } catch (e) { return ""; }
}
