// The home page of WH Ventures as plain HTML: pure functions, no browser code.
//   - the build (tools/static-pages.js) puts this HTML into index.html, so the real page shows before any script runs
//     and search engines and AI tools read the same page as people;
//   - src/home.js wires it in the browser, and src/site.js gives it the live settings and the state of the form.
// Only facts from FGEHA, the plan, the market and DHA's own prices. The outlook is always named as an outlook.
import { BOTH } from "./both.js";
import { SITE_DEFAULTS, BLOCKS, MILESTONES, HOME_FAQ, answerHTML, STEPS, STEPS_BRIEF, PRICED, TODAY_1K, LISTINGS_1K, outlook, ENCLAVE, DISTANCES, PLOT_SIZES, WHO, SOURCES } from "./content.js";
import { GOALS, BUDGETS, WANT_SIZES } from "./book-options.js";
import { dateArt, stepArt, ver } from "./home-art.js";

export const esc = (s) => String(s == null ? "" : s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const ALL = ["A", "B", "C", "D", "E", "F", "G", "H"];
// round half up (3.825 shows 3.83 everywhere)
export const f2 = (v) => (Math.round(v * 100 + 1e-6) / 100).toFixed(2);
const int = (v) => v.toLocaleString("en-US");

// ---------------------------------------------------------------- links
export function telHref(v) { const d = String(v || "").replace(/[^0-9+]/g, ""); return "tel:" + (d.startsWith("+") ? d : d.startsWith("00") ? "+" + d.slice(2) : d.startsWith("0") ? "+92" + d.slice(1) : "+" + d); }
export function waHref(num, company, msg) {
  const n = String(num || "").replace(/[^0-9]/g, ""); if (!n) return "";
  const intl = n.startsWith("0") && !n.startsWith("00") ? "92" + n.slice(1) : n.replace(/^00/, "");
  return `https://wa.me/${intl}?text=${encodeURIComponent("Hello " + company + ", " + (msg || "I want to know about plots in DHA Margalla Orchard."))}`;
}
// the page before anything is known about the visitor (the build uses it)
export function defaultModel(now) {
  return { ...SITE_DEFAULTS, company: "WH Ventures", now, account: "", form: { blocks: [], ans: {}, time: "", canSubmit: true } };
}
const wa = (m, msg, num) => waHref(num || m.whatsapp, m.company, msg);

// ---------------------------------------------------------------- small icons (one weight, 24 px grid)
const I = (d) => `<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
export const ICON = {
  phone: I('<path d="M6.5 3.5h3l1.5 4-2 1.5a12 12 0 0 0 6 6l1.5-2 4 1.5v3a2 2 0 0 1-2.2 2A17 17 0 0 1 4.5 5.7a2 2 0 0 1 2-2.2z"/>'),
  chat: I('<path d="M20.5 11.6a8.5 8.5 0 0 1-12.6 7.5L3.5 20.5l1.4-4.3a8.5 8.5 0 1 1 15.6-4.6z"/><path d="M9 9.2c0 3.2 2.6 5.8 5.8 5.8l1-1.6-2-1-.9.8a4.4 4.4 0 0 1-2.1-2.1l.8-.9-1-2z"/>'),
  play: '<svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><path class="i-play" d="M8 5.5v13l11-6.5z" fill="currentColor"/><path class="i-pause" d="M7 5h3.6v14H7zM13.4 5H17v14h-3.6z" fill="currentColor"/></svg>',
  out: I('<path d="M7 17 17 7M9 7h8v8"/>'),
};
export const AROUND = I('<path d="M8.6 15.7C5.5 15.1 3.4 13.7 3.4 12c0-2.3 3.8-4.2 8.6-4.2s8.6 1.9 8.6 4.2c0 2-2.9 3.7-6.8 4.1"/><path d="m16.2 13.2-2.8 2.9 2.9 2.8"/>'); // a turn around a point: the view all around (src/around.js)

// ---------------------------------------------------------------- header
export function head(m) {
  const link = (h, l) => `<a href="#${h}">${l}</a>`;
  return `<div class="hd"><a href="#home" class="brand" aria-label="${esc(m.company)}, to the top">${LOGO}<span>${esc(m.company)}</span></a>
    <nav class="hdnav" aria-label="Sections">${link("prices", "Prices")}${link("site", "The site")}${link("steps", "How to buy")}<button type="button" data-mapopen="all">Find a plot</button>${m.team ? `<button type="button" data-act="toApp">Sales system</button>` : ""}</nav>
    <a class="hdtel" href="${telHref(m.phone)}">${esc(m.phone)}</a><a href="#book" class="btn rose hdbook">Book a call</a></div>`;
}
const LOGO = '<img src="emblem.svg" alt="" width="40" height="38">';
const SUN = '<svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><path class="moon" d="M20 14.6A8.2 8.2 0 0 1 9.4 4a8.2 8.2 0 1 0 10.6 10.6Z"/><g class="day"><circle cx="12" cy="12" r="4.1"/><path d="M12 3v2M12 19v2M3 12h2M19 12h2M5.6 5.6 7 7M17 17l1.4 1.4M18.4 5.6 17 7M7 17l-1.4 1.4"/></g></svg>'; // the button "Night" / "Day": it is there when the living light of the first picture runs

// ---------------------------------------------------------------- 1 the first screen, and the flight down to the gate
// (the same rule as in src/home.js: a stage narrower than 19:20 takes the tall pictures)
// fine: a laptop with a fine screen takes the larger one (-x, 3456 dots). The window shows the middle of a wide picture, so the whole of it is 2.4 times as wide as the window is high. The live land then takes the same files (home.js)
export const fine = (f, v = ver(), w = 2592, x = 3456, high = 240) => `<source media="(pointer: fine)" srcset="${f}-w.webp${v} ${w}w, ${f}-x.webp${v} ${x}w" sizes="max(100vw, ${high}vh)">`;
export const still = (k, first) => `<picture class="still${first ? " on" : ""}" data-still="${k}"><source media="(max-aspect-ratio: 19/20)" srcset="land/shot-${k}-p.webp${ver()}">${fine("land/shot-" + k)}<img src="land/shot-${k}-w.webp${ver()}" alt="" ${first ? 'fetchpriority="high"' : 'loading="lazy"'} decoding="async" width="2592" height="1080"></picture>`;
function hero(m) {
  const all = PRICED.flatMap((b) => outlook(b).today);
  return `<section class="act a-hero" id="home" data-tone="ink">
    <div class="hero">
      <h1 class="mega"><span class="ln">Your plot in</span> <span class="l2"><span class="ln">DHA<i class="br"></i> Margalla</span> <span class="ln">Orchard.</span></span></h1>
      <div class="heroend">
        <p class="lead"><span class="hidep">${esc(m.company)} is a private company, not DHA. We help you find, check and buy a plot on Park Road, Islamabad.</span><span class="onlyp"><span class="full">We are a private company, not DHA. </span>We help you find, check and buy a plot.</span> <span class="ask"><span class="full">1 Kanal in Blocks A to C: asking price <b>${f2(Math.min(...all))} to ${f2(Math.max(...all))} crore</b> <span class="when">(Oct and Nov 2026).</span></span><span class="short">1 Kanal in Blocks A to C from <b>${f2(Math.min(...all))} crore</b>.</span></span></p>
        <div class="row"><div class="acts"><a href="#book" class="btn rose big hidep">Book a call</a><button type="button" class="btn line big" data-mapopen="all">See the plan</button><a class="btn line big how" href="#checks">How we check</a></div><button type="button" class="btn line big sun" data-daynight aria-label="Show the land at night">${SUN}<span>Night</span></button></div>
        <p class="truth">3D picture of the <span class="hidep">finished </span>plan<span class="hidep"> on the real land</span>. Site work is in progress.</p>
      </div>
    </div></section>`;
}

// ---------------------------------------------------------------- 2 the film from the site: it opens from the gate
export const CHAPTERS = [["Main gate", 0], ["Earthwork", 5.55], ["New road", 13.55]];
function film() {
  return `<section class="film" id="site" data-tone="light"><div class="filmpin">
      <div class="filmbox"><video class="filmv" muted loop playsinline preload="none" aria-label="Film from the site in November 2026: the main gate, excavators and earthwork inside the scheme, and a new road"></video></div>
      <div class="filmsay"><div><h2>On the site, November 2026.</h2><p>Our team filmed the main gate, the earthwork and the new roads. The work is still in progress.<span class="nolow"> The sign on the gate says &ldquo;Margalla Orchards&rdquo;. It is the same&nbsp;scheme.</span></p></div>
        <div class="filmbar"><button type="button" class="round" data-film="toggle" aria-label="Pause the film">${ICON.play}</button>
          <ol>${CHAPTERS.map(([t], i) => `<li><button type="button" data-film="${i}"><i></i>${t}</button></li>`).join("")}</ol></div></div>
    </div></section>`;
}

// ---------------------------------------------------------------- 3 where it is, and every plot by its number
function where(m) {
  return `<section class="act a-where" id="where" data-tone="light">
    <div class="col"><h2>On Park Road, opposite COMSATS University.</h2>
      <table class="dist"><caption>By road from the main gate</caption><tbody>${DISTANCES.map(([p, d]) => `<tr><th scope="row">${p}</th><td>${d}</td></tr>`).join("")}</tbody></table>
      <p class="note">The shortest way on OpenStreetMap roads, in whole kilometres.</p></div>
    <div class="numwrap"><div class="col" id="numbers"><div class="numhead"><h2>Every plot has a number.</h2>
      <p class="lead"><span class="src">The approved plan has 4,781 residential plots. It comes from FGEHA, the federal housing authority that owns the scheme.</span> <span>Type a number to see that plot on the land.</span></p></div>
      <div class="numbar">
      <form class="find" id="homeFind" novalidate><label><span>Block</span><select id="hf_b">${ALL.map((b) => `<option>${b}</option>`).join("")}</select></label><label><span>Plot number</span><input id="hf_n" type="text" inputmode="numeric" autocomplete="off" enterkeyhint="search" placeholder="120"></label><button class="btn gold" type="submit">Find</button><p class="ferr" id="hf_err" role="alert" hidden></p></form>
      <p class="sale">Not every plot is for sale. <a class="link" href="${wa(m, "Which plots are for sale now in DHA Margalla Orchard?")}" target="_blank" rel="noopener">Ask us which ones are for&nbsp;sale&nbsp;now</a></p>
      <button type="button" class="link" data-mapopen="all">Open the whole plan</button>
      <dl class="facts"><div class="num"><dt>Residential plots</dt><dd>4,781</dd></div><div class="size"><dt>Land</dt><dd>8,432 kanals</dd></div><div><dt>Development</dt><dd>50% done</dd></div><div><dt>Block A possession</dt><dd>July 2027, target</dd></div></dl>
      <p class="note">FGEHA<span class="src">, the federal housing authority</span>, October 2026.</p></div></div></div>
  </section>`;
}

// ---------------------------------------------------------------- 4 the prices of A, B and C: one card, the camera flies from block to block
export function pricePanel(b, m) {
  const o = outlook(b), x = BLOCKS[b], gain = Math.round((o.y28 / o.mid - 1) * 100), max = 8.4;
  const range = o.today[1] > o.today[0] ? `${f2(o.today[0])}\u00a0to\u00a0${f2(o.today[1])}` : "";
  const bar = (label, v, cls, extra = "") => `<tr class="${cls}" style="--v:${(v / max).toFixed(4)}"><th scope="row">${label}</th><td><i></i><b>${f2(v)}</b>${extra}</td></tr>`;
  return `<div class="pan" id="pr-${b}" role="tabpanel" aria-labelledby="tab-${b}" data-panel="${b}">
      <h3 class="sr">Block ${b}</h3>
      <p class="fig"><b>${f2(o.mid)}</b><span>crore for 1 Kanal<small>Asking price,${range ? ` middle of ${range},` : ""} ${o.asOf}</small></span></p>
      <p class="plus"><span class="wide">Plus the transfer fee, taxes and any unpaid development charges. <a href="#questions" data-open="fees">What are these?</a></span><a class="low" href="#questions" data-open="fees">Plus <span>transfer </span>fees, taxes and <span>unpaid </span>charges</a></p>
      <table class="outl"><caption class="sr">One 1 Kanal plot in Block ${b}, in crore</caption><tbody>${bar("Today", o.mid, "now")}${bar("Jul 2027 <small>outlook</small>", o.y27, "out")}${bar("Dec 2028 <small>outlook, up to</small>", o.y28, "out", `<em>+${gain}%</em>`)}</tbody></table>
      <p class="view">Outlook: our team's view, not a promise.</p>
      <p class="poss"><b>Possession:</b> ${b === "A" ? "July 2027, FGEHA's target" : `after Block A<span>. FGEHA's target for Block A is July 2027</span>`}.</p>
      <p class="say">${esc(x.place)}<span> About ${int(Math.round(x.plots / 10) * 10)} plots, ${esc(x.sizes.replace(" · ", " and "))}.</span></p>
      <div class="row"><a href="#book" class="btn rose" data-act="askPlot" data-block="${b}">Book a call about Block ${b}</a><button type="button" class="btn line" data-mapopen="${b}">See its plots</button><button type="button" class="btn line airp" data-around="${b}">${AROUND}See from the air</button></div>
    </div>`;
}
function prices(m) {
  return `<section class="act a-prices" id="prices" data-tone="light"><div class="pin"><div class="pcol">
      <h2>1 Kanal prices by block</h2>
      <div class="tabs3" role="tablist" aria-label="Blocks">${PRICED.map((b, i) => `<button type="button" role="tab" id="tab-${b}" aria-controls="pr-${b}" aria-selected="${!i}" data-tab3="${b}"${i ? ' tabindex="-1"' : ""}>Block ${b}</button>`).join("")}</div>
      <div class="pans">${PRICED.map((b, i) => pricePanel(b, m).replace('class="pan"', `class="pan${i ? "" : " on"}"`)).join("")}</div>
      <p class="note">Blocks D to H: ask us for today's prices.</p>
      <button type="button" class="btn lookair" data-around="">${AROUND}Look around from the air</button>
    </div></div></section>`;
}

// ---------------------------------------------------------------- 5 DHA's price next to Orchard's price
const T = (d) => Date.parse(d);
export function enclaveChart(phone) { // a thin line and the gap: no fill, so the 3.04 is the message. The scale starts at 3.7 crore
  const orch = PRICED.reduce((a, b) => a + outlook(b).mid, 0) / PRICED.length, at = "2026-11-01";
  const W = phone ? 350 : 640, H = phone ? 310 : 222, L = phone ? 34 : 34, R = phone ? 10 : 200, top = phone ? 56 : 20, bot = 30, t0 = T("2025-02-01"), t1 = T(at), lo = 3.7, hi = 7.6;
  const x = (d) => L + ((T(d) - t0) / (t1 - t0)) * (W - L - R), y = (v) => top + ((hi - v) / (hi - lo)) * (H - top - bot), n = (v) => v.toFixed(1);
  const pts = ENCLAVE.map(([d, v]) => [x(d), y(v)]), gap = ENCLAVE[2][1] - orch, gx = x(at), ey = pts[2][1], oy = y(orch), mid = (ey + oy) / 2;
  const mon = (d) => new Date(d).toLocaleDateString("en-GB", { month: "short", year: "numeric", timeZone: "UTC" });
  const grid = [4, 5, 6, 7].map((v) => `<line class="g" x1="${L - 10}" x2="${n(gx)}" y1="${n(y(v))}" y2="${n(y(v))}"/><text class="ax" x="0" y="${n(y(v) + 5)}">${v}</text>`).join("");
  const dot = (cx, cy, c, d, v, name) => `<g class="pt" tabindex="0" role="img" aria-label="${name}, ${mon(d)}: ${f2(v)} crore" data-tip="${name}|${mon(d)}|${f2(v)} crore"><circle class="hit" cx="${n(cx)}" cy="${n(cy)}" r="22"/><circle class="dot ${c}" cx="${n(cx)}" cy="${n(cy)}" r="6"/></g>`;
  const say = (a, b, X, Y, end) => `<text class="nm" x="${n(X)}" y="${n(Y)}"${end ? ' text-anchor="end"' : ""}>${a}<tspan class="sm" x="${n(X)}" dy="18">${b}</tspan></text>`;
  return `<svg class="ec ${phone ? "ec-p" : "ec-w"}" viewBox="0 0 ${W} ${H}" preserveAspectRatio="xMinYMid meet" role="group" aria-label="Price of a 1 Kanal plot in crore. DHA Margalla Enclave: 4.41 in March 2025, 5.60 in December 2025, 7.29 in September 2026. DHA Margalla Orchard, Blocks A to C, average asking price: ${f2(orch)} in October and November 2026.">
    ${grid}
    <path class="ln-e" pathLength="1" d="M${pts.map((p) => p.map(n).join(",")).join(" L")} L${n(gx)},${n(ey)}"/>
    <g class="gap"><line x1="${n(gx)}" x2="${n(gx)}" y1="${n(ey + 12)}" y2="${n(oy - 12)}"/>${phone
      ? `<text x="${n(gx - 14)}" y="${n(oy - 49)}" text-anchor="end"><tspan class="gb">${f2(gap)}</tspan><tspan x="${n(gx - 14)}" dy="19">crore lower</tspan></text>`
      : `<text x="${n(gx + 14)}" y="${n(mid + 18)}"><tspan class="gb">${f2(gap)}</tspan><tspan x="${n(gx + 16)}" dy="21">crore lower</tspan></text>`}</g>
    ${ENCLAVE.map(([d, v], i) => dot(pts[i][0], pts[i][1], "e", d, v, "Margalla Enclave") + (i < 2 ? `<text class="vl" x="${n(pts[i][0])}" y="${n(pts[i][1] - 13)}" text-anchor="middle">${f2(v)}</text>` : "") + `<text class="ax" x="${n(phone && i === 2 ? W : pts[i][0])}" y="${H - 5}" text-anchor="${phone && i === 2 ? "end" : "middle"}">${mon(d)}</text>`).join("")}
    ${dot(gx, oy, "o", at, orch, "Margalla Orchard, average asking price of Blocks A, B and C")}
    ${phone ? say(`Margalla Enclave <tspan class="nv">${f2(ENCLAVE[2][1])}</tspan>`, "DHA's price", W, ey - 32, 1) + say(`Blocks A to C <tspan class="nv">${f2(orch)}</tspan>`, "average asking price", gx - 14, oy - 2, 1)
      : say(`Margalla Enclave <tspan class="nv">${f2(ENCLAVE[2][1])}</tspan>`, "DHA's price", gx + 16, ey - 2) + say(`Orchard, A to C <tspan class="nv">${f2(orch)}</tspan>`, "average asking price", gx + 16, oy - 1)}</svg>`; // one label for each end, with the kind of price
}
// both schemes on the real land, each with its price. The pictures: tools/blender (camera "both", light "both"); the lines and places: tools/blender/both.py
// SAY: the words stand beside the land, never on it. A dot on the land [x, y] and a thin line to the edge of the words (its third number);
// km: the place on the line from middle to middle, in the gap between the two schemes. Thousandths of the width of the picture
const SAY = { w: { o: [205, 181, 137], e: [790, 152, 137], km: 0.6 }, p: { o: [434, 908, 1106], e: [555, 400.7, 325], km: 0.69 } };
function bothLands(orch) {
  const at = (k, x, y) => `--${k}x:${(x / 10).toFixed(2)}%;--${k}y:${((y / BOTH[k].h) * 100).toFixed(2)}%`, mid = (k) => BOTH[k].a.map((v, i) => v + (BOTH[k].b[i] - v) * SAY[k].km);
  const lead = (k, c) => { const [x, y, t] = SAY[k][c]; return `<path class="ld l${c}2" d="M${x} ${y}V${t}"/><path class="ld dt l${c}2" d="M${x} ${y}h.01"/>`; };
  const lines = (k) => { const { h, orch: o, encl: e, a, b } = BOTH[k]; return `<svg class="bl-${k}" viewBox="0 0 1000 ${h}" aria-hidden="true"><path class="lo draw" pathLength="1" d="${o}"/><path class="le draw" pathLength="1" d="${e}"/><path class="lw" d="M${a.join(" ")}L${b.join(" ")}"/>${lead(k, "o")}${lead(k, "e")}</svg>`; };
  const tag = (c, words) => `<p class="lt ${c}" style="${["w", "p"].map((k) => at(k, ...(c === "km" ? mid(k) : [SAY[k][c][0], SAY[k][c][2]]))).join(";")}">${words}</p>`;
  return `<figure class="bothpic" style="--both:${(BOTH.w.h / 1000).toFixed(4)};--bothp:${(BOTH.p.h / 1000).toFixed(4)}" role="img" aria-label="From the air: DHA Margalla Orchard and, 4 kilometres away, DHA Margalla Enclave. One 1 Kanal plot is ${f2(ENCLAVE[2][1])} crore in the Enclave, DHA's price, and ${f2(orch)} crore in Blocks A to C of the Orchard, the asking price today">
      <div class="bothin"><picture><source media="(max-width: 760px)" srcset="home/both-p.webp${ver()}"><img src="home/both-w.webp${ver()}" alt="" loading="lazy" decoding="async" width="2592" height="900"></picture>
      ${lines("w")}${lines("p")}${tag("km", "4 km")}${tag("o", `<span>Orchard, Blocks A to C</span><b>${f2(orch)} crore</b><small>1 Kanal, average asking price</small>`)}${tag("e", `<span>Margalla Enclave</span><b>${f2(ENCLAVE[2][1])} crore</b><small>1 Kanal, DHA's price</small>`)}</div>
    </figure>`;
}
function enclave() { // headline, picture and chart stand on one screen of a laptop (src/home.css: .p-enc). What we think of it comes after them
  const orch = PRICED.reduce((a, b) => a + outlook(b).mid, 0) / PRICED.length, far = PRICED.map((b) => outlook(b).y28), list = far.map(f2);
  return `<section class="paper p-enc" data-tone="dark"><h2>4&nbsp;km away, Margalla&nbsp;Enclave costs ${f2(ENCLAVE[2][1])}&nbsp;crore.</h2>
      <p class="encsub">It is a different DHA scheme. ${f2(ENCLAVE[2][1])} crore is DHA's own ballot price. For the Orchard we show what sellers ask.</p>
      ${bothLands(orch)}
      <div class="encrow"><div class="encsay"><p class="lead"><span class="wide">DHA Margalla Enclave is a different scheme. </span>DHA's price for 1 Kanal there rose from ${f2(ENCLAVE[0][1])} to ${f2(ENCLAVE[2][1])} crore in 18 months. That is 65% more.</p>
          <p class="note">Enclave: DHA's price in its ballots, before charges and taxes. Orchard: what sellers asked in October and November 2026. ${f2(orch)} is the average of ${PRICED.map((b) => f2(outlook(b).mid)).join(", ").replace(/, ([^,]*)$/, " and $1")} (Blocks A, B and C). 4 km is the straight line from middle to middle. The area of the Enclave is from OpenStreetMap.</p></div>
        <figure class="chart" data-chart><figcaption>Price of a 1 Kanal plot, in crore</figcaption>${enclaveChart(false)}${enclaveChart(true)}<div class="ctip" hidden></div></figure></div>
      <div class="encthink"><p class="think">We think 1&nbsp;Kanal in Blocks&nbsp;A&nbsp;to&nbsp;C can reach ${f2(Math.min(...far))}&nbsp;to&nbsp;${f2(Math.max(...far))}&nbsp;crore by the end of&nbsp;2028.</p>
        <div class="say2"><p class="fall"><b>Prices can also fall.</b> Past prices do not tell you future prices.</p>
        <details class="how"><summary>How we made our outlook</summary>
          <table><caption>One 1 Kanal plot, in crore</caption><tbody><tr><th scope="row">Margalla Enclave<small>DHA's price, September 2026</small></th><td>${f2(ENCLAVE[2][1])}</td></tr><tr><th scope="row">Orchard, Blocks A, B and C<small>average asking price</small></th><td>${f2(orch)}</td></tr><tr><th scope="row">Orchard, all blocks<small>average of ${LISTINGS_1K} listings, November 2026</small></th><td>about ${TODAY_1K}</td></tr></tbody></table>
          <ul class="dots"><li><b>The average of all blocks:</b> we expect about 85% of today's Enclave price in July 2027, and the same price at the end of 2028.</li><li><b>Blocks A, B and C</b> cost more than this average today, so our outlook for them is higher: up to ${list.slice(0, -1).join(", ")} and ${list[list.length - 1]}&nbsp;crore.</li><li>The difference between Blocks A, B and C is our own estimate.</li></ul></details></div></div>
    </section>`;
}

// ---------------------------------------------------------------- the three plot sizes from straight above, at one scale
// The picture: tools/blender/home/sizes.py. FRAME (metres: west, east, south, north) and the west edges are the same numbers as there
const FRAME = [-25.6, 25, -8.35, 33.2], WEST = [-24, -4.76, 11.43], FT = 0.3048;
function sizePic() {
  const [x0, x1, y0, y1] = FRAME, X = (m) => (((m - x0) / (x1 - x0)) * 100).toFixed(2) + "%", Y = (m) => (((y1 - m) / (y1 - y0)) * 100).toFixed(2) + "%";
  // each plot of the picture does the same as its row beside it (the keyboard and screen readers use the row)
  const spots = PLOT_SIZES.map(([, w, d, , z], i) => `<i data-mapopen="all" data-size="${z}" style="left:${X(WEST[i])};top:${Y(d * FT)};width:${(((w * FT) / (x1 - x0)) * 100).toFixed(2)}%;height:${(((d * FT) / (y1 - y0)) * 100).toFixed(2)}%"></i>`).join("");
  const words = PLOT_SIZES.map(([n, w, d, , z], i) => `<p data-mapopen="all" data-size="${z}" style="left:${X(WEST[i])};bottom:${(100 - parseFloat(Y(0.12 + d * FT))).toFixed(2)}%"><b>${n}</b>${w} × ${d} ft</p>`).join(""); // the name stands on the earth behind its plot
  return `<div class="szpic" role="img" aria-label="Three plots from above, at the same scale: 1 Kanal is 50 by 90 feet, 14 Marla is 40 by 80 feet, 10 Marla is 32 by 70 feet. On each plot stands an example of a house with a drive, a lawn and cars"><img src="home/sizes-l.webp${ver()}" srcset="home/sizes-s.webp${ver()} 960w, home/sizes-l.webp${ver()} 1600w" sizes="(max-width: 760px) 100vw, 56vw" width="1600" height="1314" loading="lazy" decoding="async" alt="">${spots}${words}</div>`;
}
function sizes(m) {
  const has = (s) => { const l = ALL.filter((b) => BLOCKS[b].sizes.includes(s)); return l.length === ALL.length ? `in all&nbsp;${l.length} blocks` : l.length === 1 ? `in Block&nbsp;${l[0]}` : `in Blocks&nbsp;${l.slice(0, -1).join(", ")} and&nbsp;${l[l.length - 1]}`; };
  // each size: a small map with its plots in gold (tools/plan/size-pics.py). A tap opens the land, and the same plots light up there
  const row = ([n, w, d, , z, all]) => `<li><button type="button" data-mapopen="all" data-size="${z}"><span class="szmap" aria-hidden="true"><img src="home/size-land.webp${ver()}" width="396" height="333" loading="lazy" decoding="async" alt=""><img class="lit" src="home/size-${z.toLowerCase()}.webp${ver()}" width="396" height="333" loading="lazy" decoding="async" alt=""></span>
          <span class="szsay"><b>${n}</b> <span>${w} × ${d} ft</span> <span>${int(all)} plots, ${has(n)}</span></span> <span class="szgo">See&nbsp;them</span></button></li>`;
  return `<section class="paper p-size" data-tone="ink"><div class="wrap two flip">
      <div class="say2"><h2>Three plot sizes.</h2><p class="lead">Choose a size, and all its plots light up on the&nbsp;land.</p>
        <ul class="sizes">${PLOT_SIZES.map(row).join("")}</ul>
        <p class="note">Totals from FGEHA, main blocks from the official plan. Some corner plots have other sizes. Possession: Block&nbsp;A first, FGEHA's target is July&nbsp;2027. The other blocks&nbsp;follow.</p>
        <p class="ask1">Not every plot is for sale. The prices on this page are for 1&nbsp;Kanal. <a class="link" href="${wa(m, "Which 14 Marla or 10 Marla plots in DHA Margalla Orchard are for sale today, and what is the price?")}" target="_blank" rel="noopener">Ask us about 14&nbsp;Marla and 10&nbsp;Marla</a></p></div>
      <figure class="szbox">${sizePic()}<figcaption>From above, at one scale. The houses are examples, drawn by us. The cars have their true size.</figcaption></figure>
    </div></section>`;
}
const paper = (i) => { const [t, w, u] = SOURCES[i]; return `<span><a class="link" href="${u}" target="_blank" rel="noopener">${t}</a><small>${w}</small></span>`; };
function who() { // each party in one sentence, with its proof under it. The photo shows the thing itself: the gate, as it stands today
  return `<section class="paper p-who" data-tone="ink"><div class="wrap whohead"><h2>Who does what.</h2><p class="plain">WH Ventures (Private) Limited is a private property company. We are not DHA or FGEHA.</p></div>
      <figure class="gatepic"><div><picture><source media="(max-width: 760px)" srcset="site/arch-p.webp${fv()}" width="1080" height="720"><img src="site/arch-s.webp${fv()}" srcset="site/arch-s.webp${fv()} 1600w, site/arch-l.webp${fv()} 2880w" sizes="100vw" width="2880" height="825" loading="lazy" decoding="async" alt="The main gate of the scheme with the white letters MARGALLA ORCHARDS on its beam. Scaffolding stands around the right part. A painted truck stands under the beam, and a new street lamp stands beside the road"></picture></div><figcaption>The main gate on 17\u00a0November 2026. Our&nbsp;photo.</figcaption></figure>
      <div class="wrap"><ul class="who4">${WHO.map(([n, v, d, src]) => `<li><p class="wh"><b>${n}</b> <span>${v}.</span></p><p class="wd">${d}</p><p class="wl">${src.length ? src.map(paper).join("") : `<span><a class="link" href="#checks">Our five checks</a><small>before you pay</small></span>`}</p></li>`).join("")}</ul></div>
    </section>`;
}

// ---------------------------------------------------------------- 6 the plot, and the home that can stand on it
const homePic = (k) => `<picture class="w-${k}"><source media="(max-aspect-ratio: 19/20)" srcset="home/${k}-p.webp${ver()}">${fine("home/" + k, ver(), 2048, 2803, 162)}<img src="home/${k}-w.webp${ver()}" alt="${{ plot: "An empty 1 Kanal plot with grass, street trees and a new road", dusk: "The same plot with a finished modern home, at dusk", night: "The same home at night, with warm light in the rooms" }[k]}" loading="lazy" decoding="async" width="2048" height="1263"></picture>`;
// The outline of the plot, over the picture of the empty plot. The corners come from the camera of the scene (tools/blender/home: CAM in build.py, open_plot in street.py):
// first where the string stands, then on the ground, from the near left corner to the right and round. A tree with two stakes stands before the wide one: the line goes behind it.
const EDGES = {
  w: { size: [2048, 1263], line: [[66, 944], [1584, 977], [1560, 899], [924, 895]], land: [[66, 1000], [1584, 1054], [1560, 923], [924, 916]], tags: [["50 ft", 1290, 971], ["90 ft", 500, 919]], text: 25, wide: 7, before: [[99, 9], [126, 8], [148, 10]] },
  p: { size: [1000, 2000], line: [[-182, 1263], [929, 1287], [911, 1230], [446, 1226]], land: [[-182, 1304], [929, 1343], [911, 1247], [446, 1242]], tags: [["50 ft", 690, 1282], ["90 ft", 304, 1235]], text: 33, wide: 9, before: [] },
};
function plotLine(k) {
  const { size: [W, H], line, land, tags, text, wide, before } = EDGES[k], P = (list) => "M" + list.map((q) => q.join(" ")).join("L") + "Z", w = text * 3.5, h = text * 1.62;
  return `<svg class="pl-${k}" viewBox="0 0 ${W} ${H}" preserveAspectRatio="xMidYM${k === "w" ? "id" : "ax"} slice" aria-hidden="true"><defs><linearGradient id="pl-${k}" x1="0" y1="${line[0][1]}" x2="0" y2="${land[1][1]}" gradientUnits="userSpaceOnUse"><stop offset="0" stop-color="#F0C96A" stop-opacity=".04"/><stop offset="1" stop-color="#F0C96A" stop-opacity=".34"/></linearGradient>${before.length ? `<mask id="pm-${k}" maskUnits="userSpaceOnUse" x="0" y="0" width="${W}" height="${H}"><path fill="#fff" d="M0 0H${W}V${H}H0Z"/><path fill="#000" d="${before.map(([x, b]) => `M${x} 860h${b}v165h-${b}z`).join("")}"/></mask>` : ""}</defs>
    <g${before.length ? ` mask="url(#pm-${k})"` : ""}><path class="pf" d="${P(land)}"/><path class="pw" fill="url(#pl-${k})" d="${P([line[0], line[1], land[1], land[0]])}"/><path class="pg draw" pathLength="1" stroke-width="${wide * 3}" d="${P(line)}"/><path class="pe draw" pathLength="1" stroke-width="${wide}" d="${P(line)}"/></g>
    ${tags.map(([s, x, y], i) => `<g class="pt" style="--b:${1.25 + i * 0.3}s"><rect x="${x - w / 2}" y="${y - h / 2}" width="${w}" height="${h}" rx="${text * 0.22}"/><text x="${x}" y="${y + text * 0.35}" font-size="${text}">${s}</text></g>`).join("")}</svg>`;
}
function wipe() {
  return `<section class="wipe" id="home-film" data-tone="light"><div class="wipepin"><div class="wipepics">${homePic("plot")}<div class="plotline">${plotLine("w")}${plotLine("p")}</div>${homePic("dusk")}${homePic("night")}</div>
      <div class="wipesay"><h2><span class="h-plot">Your plot today.</span> <span class="h-home">Your home tomorrow.</span></h2><p class="note">Illustration of a home on a 1 Kanal plot (50 × 90 ft). Not a DHA or FGEHA design.</p></div>
    </div></section>`;
}

// ---------------------------------------------------------------- 7 dates, steps, questions
const fv = () => (typeof __FILM_V__ === "string" ? "?v=" + __FILM_V__ : globalThis.__FILM_V__ ? "?v=" + globalThis.__FILM_V__ : "");
// our photos from the site: name: [width and height of the large file, width of the small one, what it shows]
const SITE = {
  lamps: [1400, 687, 700, "New street lamps with solar panels along a road of the scheme"],
  asphalt: [1400, 787, 700, "A new asphalt road in the scheme, with kerb stones on both sides"],
};
export const shot = (n, sizes) => { const [w, h, s, alt] = SITE[n]; return `<div class="ph ph-${n}"><img src="site/${n}-l.webp${fv()}" srcset="site/${n}-s.webp${fv()} ${s}w, site/${n}-l.webp${fv()} ${w}w" sizes="${sizes}" width="${w}" height="${h}" loading="lazy" decoding="async" alt="${alt}"></div>`; };
// three photos: a frame of our own film in its full size (3840 dots wide), the new road and the lamps
const work = () => `<figure class="work"><div class="ph ph-work"><picture><source media="(max-width: 760px)" srcset="site/work-p.webp${fv()}"><img src="site/work-w.webp${fv()}" srcset="site/work-w.webp${fv()} 1760w, site/work-x.webp${fv()} 2640w" sizes="60vw" width="2640" height="940" loading="lazy" decoding="async" alt="A yellow roller on the base of a new road. Behind it stand a dump truck and excavators, and far away the houses of the town"></picture></div>${shot("asphalt", "(max-width: 760px) 46vw, 34vw")}${shot("lamps", "(max-width: 760px) 46vw, 34vw")}<figcaption>Our photos from the site, 17\u00a0November 2026: earthwork, a new road and street lamps.</figcaption></figure>`;
export function timeline(m) { // from top to bottom. The buying guide has it too (tools/static-pages.js)
  const mon = (d) => new Date(d).toLocaleDateString("en-GB", { month: "long", year: "numeric", timeZone: "UTC" }), pics = dateArt(), next = MILESTONES.some(([d]) => T(d) > m.now);
  return `<ol class="tl">${MILESTONES.map(([d, t, s], i) => `<li class="${T(d) <= m.now ? "done" : "next"}">${pics[i] || ""}<time datetime="${d}">${mon(d)}</time><b>${esc(t)}</b><span>${esc(s)}</span></li>`).join("")}${next ? `<li class="now" aria-hidden="true"><b>Today</b></li>` : ""}</ol>`;
}
function dates(m) {
  return `<section class="paper p-dates" id="dates" data-tone="ink"><div class="wrap">
      <h2>From development to possession.</h2>
      <div class="datesgrid">${timeline(m)}
      ${work()}</div>
    </div></section>`;
}
const ticks = (list) => `<ul class="ticks">${list.map((q) => `<li>${Array.isArray(q) ? `<b>${q[0]}:</b> ${q[1]}` : q}</li>`).join("")}</ul>`; // a point is one text, or [name, what must be true]
export const stepList = (pics = stepArt()) => `<ol class="st5">${STEPS.map(([t, d, say, list], i) => `<li><b>${t}</b><div><p>${d}</p>${list ? `<div class="chk"><p>${say}</p>${ticks(list)}</div>` : ""}</div>${pics[i] || ""}</li>`).join("")}</ol>`;
const stepsBrief = (pics = stepArt()) => `<ol class="st5">${STEPS.map(([t], i) => `<li><b>${t}</b><div><p>${STEPS_BRIEF[i]}</p></div>${pics[i] || ""}</li>`).join("")}</ol>`; // the home page: one sentence for each step
function steps() {
  return `<section class="paper p-steps" id="steps" data-tone="dark"><div class="wrap">
      <div class="stephead"><h2>From a&nbsp;call to&nbsp;your allotment letter.</h2><div><p class="lead">Six steps. We do them with you.</p><p class="abr">Do you live abroad? <a class="link" href="#questions" data-open="abroad">You can start by video</a></p></div></div>
      ${stepsBrief()}
      <div class="stepend" id="checks"><div><h3>Do not pay before we check the papers.</h3><a class="btn line big" href="/buying-guide">Read the buying guide</a></div>
        <div><p>Our five checks:</p>${ticks(STEPS[1][3])}</div><div><p>${STEPS[2][2]}</p>${ticks(STEPS[2][3])}<p class="to"><a class="link" href="#questions" data-open="token">Who holds my token money?</a></p></div></div>
    </div></section>`;
}
function questions(m) {
  return `<section class="paper p-faq" id="questions" data-tone="ink"><div class="wrap two">
      <div class="say2 stick"><h2>What buyers ask us.</h2><div class="other"><p>Do you have a different question?</p><a class="btn line" href="${wa(m, "I have a question about plots in DHA Margalla Orchard: ")}" target="_blank" rel="noopener">Ask us on WhatsApp</a></div></div>
      <div class="faq2">${HOME_FAQ.map(([q, a], i) => `<details${/on top/.test(q) ? ' id="fees"' : /token money/.test(q) ? ' id="token"' : /abroad/.test(q) ? ' id="abroad"' : ""}${i ? "" : " open"}><summary>${q}</summary>${answerHTML(a, (t) => wa(m, t))}</details>`).join("")}</div>
    </div></section>`;
}

// ---------------------------------------------------------------- 8 the scheme at night, and the form
function meet(m, cls) { return m.meet_link ? `<a class="${cls}" href="${esc(m.meet_link)}" target="_blank" rel="noopener">Pick a time for a video call</a>` : ""; }
export function bookCard(m) {
  const f = m.form, first = f.sent && f.sent.name ? ", " + esc(f.sent.name.split(" ")[0]) : "";
  if (f.sent) return f.whatsappLink
    ? `<div class="sent"><h3>Thank you${first}. One more step.</h3><p>WhatsApp opened with your request already written. Press <b>Send</b> in WhatsApp. Then our team calls you on <b>${esc(f.sent.phone)}</b>.</p><p>WhatsApp did not open? Use this button.</p><a class="btn rose" target="_blank" rel="noopener" href="${esc(f.whatsappLink)}">Send on WhatsApp</a><p class="note">Or call us on ${esc(m.phone)}.</p>${meet(m, "btn line")}<button class="link" type="button" data-act="siteAgain">Book another call</button></div>`
    : `<div class="sent"><h3>Thank you${first}. We will call you.</h3><p>Our team calls you on <b>${esc(f.sent.phone)}</b>${f.sent.time ? ` in the ${esc(f.sent.time)}` : ""}${f.sent.blocks && f.sent.blocks.length ? ` about Block ${esc(f.sent.blocks.join(", "))}` : ""}. We work from ${esc(m.hours)}.</p><p>Do you want to talk now?</p><div class="row"><a class="btn wa" href="${wa(m, "I booked a call on your website. My name is " + (f.sent.name || "") + ".")}" target="_blank" rel="noopener">Chat on WhatsApp</a>${meet(m, "btn line")}</div>${f.offerAccount ? `<p class="note">Do you want to follow your request online? <a href="#signin">Create a free account</a>.</p>` : ""}<button class="link" type="button" data-act="siteAgain">Book another call</button></div>`;
  if (f.canSubmit === false) return `<div class="sent"><h3>Book a call</h3><p>On the test page, you need Contributor access to book a call. On the real website, everyone can book one.</p></div>`;
  const chips = (key, list) => `<div class="chiprow">${list.map(([k, l]) => { const on = (f.ans[key] || "") === k && (k || f.ans[key] === ""); return `<button type="button" class="chip2${on ? " on" : ""}" aria-pressed="${!!on}" data-bookans="${key}:${k}">${l}</button>`; }).join("")}</div>`;
  const about = [f.plot ? "Plot " + f.plot : "", f.blocks.length ? "Block " + f.blocks.join(", ") : ""].filter(Boolean).join(", ");
  const send = (at) => `<button class="btn rose big wide" type="submit"${f.busy ? " disabled" : ""}>${f.busy ? "Sending…" : "Book my call"}</button>${f.help && f.help.at === at ? `<div class="oops" role="alert"><p>${esc(f.help.text)}</p><a class="btn wa wide" target="_blank" rel="noopener" href="${esc(f.help.link)}">Send it on WhatsApp</a></div>` : ""}`;
  return `<form class="enq" id="bookForm" novalidate><h3>Your name and number</h3>
    ${about ? `<p class="about">About ${esc(about)}</p>` : ""}
    <label><span>Your name</span><input id="bk_name" autocomplete="name" required value="${esc(f.name || "")}"></label>
    <label><span>Phone number</span><input id="bk_phone" type="tel" inputmode="tel" autocomplete="tel" required placeholder="${esc(f.placeholder || "0331 1234567")}" value="${esc(f.phone || "")}" aria-describedby="bk_abroad"><small id="bk_abroad">From abroad, start with your country code, for example&nbsp;+971.</small></label>
    <input id="bk_web" class="hp" tabindex="-1" autocomplete="off" aria-hidden="true">
    ${send("top")}
    <p class="when2">We call between 9&nbsp;am and 9&nbsp;pm in&nbsp;Pakistan. That is 8&nbsp;am to 8&nbsp;pm in&nbsp;Dubai.</p>${meet(m, "btn line wide")}
    <p class="note">No cost and no commitment. We use your details to call you, and for news only if you agree. <a href="/privacy">Privacy policy</a></p>
    <details class="bkmore"${f.more ? " open" : ""}><summary>Tell us more (optional)</summary><div class="enq">
      <div class="lbl">What is the plot for?</div>${chips("goal", GOALS)}
      <div class="lbl">Your budget for one plot</div>${chips("budget", BUDGETS)}
      <div class="lbl">Plot size</div>${chips("size", WANT_SIZES)}
      <div class="lbl">Blocks you like</div><div class="chiprow">${ALL.map((b) => { const on = f.blocks.includes(b); return `<button type="button" class="chip2${on ? " on" : ""}" data-togglesblock="${b}" aria-pressed="${on}" aria-label="Block ${b}">${b}</button>`; }).join("")}</div>
      <div class="lbl">Best time to call</div><div class="chiprow">${[["", "Any time"], ["morning", "Morning"], ["afternoon", "Afternoon"], ["evening", "Evening"]].map(([k, l]) => { const on = (f.time || "") === k; return `<button type="button" class="chip2${on ? " on" : ""}" aria-pressed="${on}" data-booktime="${k}">${l}</button>`; }).join("")}</div>
      <label><span>WhatsApp, if it is another number</span><input id="bk_wa" type="tel" inputmode="tel" value="${esc(f.wa || "")}"></label>
      <label><span>E-mail</span><input id="bk_email" type="email" autocomplete="email" value="${esc(f.email || "")}"></label>
      <label><span>Message</span><textarea id="bk_msg" rows="3" placeholder="For example: I want a 1 Kanal plot for investment.">${f.plot ? "About plot " + esc(f.plot) + ". " : ""}</textarea></label>
      <label class="check"><input type="checkbox" id="bk_optin"><span>Send me news about new plots by WhatsApp, SMS or e-mail. I can stop this at any time.</span></label>
      ${send("more")}</div></details></form>`;
}
export function ways(m) {
  const nums = [m.phone, m.phone2].filter(Boolean);
  return `<div class="ways"><h3>Call or WhatsApp</h3><ul>${nums.map((n) => `<li><a class="num" href="${telHref(n)}">${ICON.phone}<span>${esc(n)}</span></a><a class="wab" href="${wa(m, "", n)}" target="_blank" rel="noopener" aria-label="WhatsApp to ${esc(n)}">${ICON.chat}<span>WhatsApp</span></a></li>`).join("")}</ul>
    <p>${[m.email && `<a href="mailto:${esc(m.email)}">${esc(m.email)}</a>`, m.address && `<span>${esc(m.address)}</span>`, m.hours && `<span>${esc(m.hours)}</span>`].filter(Boolean).join("")}</p></div>`;
}
function night(m) {
  return `<section class="act a-night" id="book" data-tone="light"><div class="wrap nightgrid">
      <div class="nightsay"><h2>Leave your number. We call you.</h2><p class="lead">We answer your questions about blocks, sizes and prices, and arrange a visit to the site.</p></div>
      <div class="formcard" id="bookcard" data-part="book">${bookCard(m)}</div>
      <div class="nightways" data-part="ways">${ways(m)}</div>
    </div></section>`;
}
export function foot(m) {
  return `<div class="wrap"><p class="ftname">${esc(m.company)}</p><p class="ftnot">WH Ventures (Private) Limited is a private property company. We are not DHA or FGEHA.</p>
    <nav aria-label="Pages"><a href="/block-a">Block A</a><a href="/block-b">Block B</a><a href="/block-c">Block C</a><a href="/buying-guide">Buying guide</a><button type="button" data-mapopen="all">Find a plot</button><a href="/privacy">Privacy policy</a>${m.account || ""}</nav>
    <div class="ftfine"><p>Scheme facts: FGEHA, October 2026. Prices: market asking prices in October and November 2026, and DHA's published Margalla Enclave prices. The outlook is our team's view, not a promise: prices can go up or down.</p>
      <p>The 3D pictures show the finished plan on the real land. The map is the official FGEHA layout plan. Buildings and roads © OpenStreetMap contributors, Overture Maps Foundation. Contains modified Copernicus Sentinel data 2026. Heights: Mapzen terrain tiles. ${m.credits || ""}</p></div></div>`;
}
export function callBar(m) {
  return `<a href="${telHref(m.phone)}" class="cb">${ICON.phone}<span>Call</span></a><a href="${wa(m)}" class="cb" target="_blank" rel="noopener">${ICON.chat}<span>WhatsApp</span></a><a href="#book" class="btn rose">Book a call</a>`;
}

// ---------------------------------------------------------------- the page
// data-part: these parts change while the page is open (settings, the form); home.js updates only them
// a number and its unit, a block and its letter, a month and its year never stand on two lines
export const nb = (t) => t.replace(/(\d) (Kanal|Marla|crore|km|ft|sq|months|plots|blocks)\b/g, "$1\u00a0$2").replace(/\b(Blocks?) ([A-H])\b/g, "$1\u00a0$2").replace(/\b(Park) (Road)\b/g, "$1\u00a0$2").replace(/\b(Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sept?|Oct|Nov|Dec)([a-z]*) (20\d\d)/g, "$1$2\u00a0$3");
export function homeHTML(m) {
  return `<div class="site hm" data-home><a class="skip" href="#prices">Skip to the prices</a>
    <div class="stage" aria-hidden="true"><div class="stills">${still("hero", true)}</div><div class="shade"><i></i><b></b></div><div class="tags"></div></div>
    <picture class="ridge" aria-hidden="true"><source media="(max-aspect-ratio: 19/20)" srcset="land/ridge-p.webp${ver()}">${fine("land/ridge")}<img src="land/ridge-w.webp${ver()}" alt="" decoding="async" width="2592" height="1080"></picture>
    <header class="hdr" data-tone="ink" data-part="head">${head(m)}</header>
    <main>${nb(hero(m) + film() + where(m) + prices(m) + `<div class="light">${enclave()}${sizes(m)}${who()}</div>${wipe()}<div class="light l2">${dates(m)}${steps()}${questions(m)}</div>`)}${night(m)}</main>
    <footer class="ft" data-part="foot">${foot(m)}</footer>
    <div class="cbar" data-part="bar" role="region" aria-label="Call or book">${callBar(m)}</div></div>`;
}
export const PARTS = { head, book: bookCard, ways, foot, bar: callBar };
