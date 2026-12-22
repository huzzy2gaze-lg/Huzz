// The 3D version of the website ("#experience"), inspired by immersive studio sites and award-winning real estate sites.
// Its one idea: the official FGEHA master plan comes alive. The plan lies in 3D, each block rises out of it in gold,
// and the camera flies from block to block (A to H) while the visitor scrolls. The block shapes are the hulls traced
// from the official plan, at their own positions: nothing is moved or made up. The booking form is the real one.
import * as THREE from "three";
import { S, G, esc } from "./core.js";
import { ACTIVE } from "./geo.js";
const TOUR = ["A", "B", "C"]; // the blocks the page flies to, in order
import { makeGround, stepGround, mark } from "./ground.js";
import { outlookFor } from "./showcase.js";
import { MILESTONES, FAQ, STEPS } from "./content.js";
import { makeCommunity } from "./community.js";
// the home on a plot is shown with videos and pictures made offline (Blender Cycles), not drawn live: smooth on every phone
const SIZES = { "1K": "1 Kanal", "14M": "14 Marla", "10M": "10 Marla" };
const STYLES = { white: "Modern white", brick: "Warm brick", dark: "Contemporary dark" };
const studioChoice = () => ({ size: rs.size, style: rs.style, label: SIZES[rs.size], styleLabel: STYLES[rs.style] });

let cfg = null; // { BLOCKS, bookSection, waLink, company, logo } from site.js
export function setExperience(c) { cfg = c; }

const reduce = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
// round half up (3.825 shows 3.83 everywhere)
const f2 = (v) => (Math.round(v * 100 + 1e-6) / 100).toFixed(2), f1 = (v) => v.toFixed(1);

// ---------------------------------------------------------------- the page (HTML over the 3D scene)
function words(text, cls = "") {
  return text.split(" ").map((w, i) => `<span class="xw ${cls}"><span style="--d:${i * 0.06}s">${esc(w)}</span></span>`).join(" ");
}
// all the block prices in one card. A tap on a block flies the camera to it (the section's data-cam is the chosen block)
let picked = "A";
function pricesSection() {
  const row = (b) => {
    const o = outlookFor(b), info = cfg.BLOCKS[b];
    return `<button type="button" class="xpr${b === picked ? " on" : ""}" data-pick="${b}" aria-pressed="${b === picked}"><span class="xpn"><b>${b}</b><small>${esc(info.sizes)}</small></span><span>${f2(o.mid)}</span><span>${f2(o.y27)}</span><span class="xpe">${f2(o.y28)}<em>+${Math.round((o.y28 / o.mid - 1) * 100)}%</em></span></button>`;
  };
  const from = TOUR.map((b) => { const o = outlookFor(b); return `Block ${b} ${o.today[1] > o.today[0] ? `${f2(o.today[0])}–${f2(o.today[1])}, average ${f2(o.mid)}` : f2(o.today[0])} (${o.asOf})`; }).join("; ");
  return `<section class="xch xprices" data-cam="${picked}" id="x-prices"><div class="xcard wide">
      <h2>${words("1 Kanal prices by block")}</h2>
      <div class="xpt"><div class="xph" aria-hidden="true"><span>Block</span><span>Today</span><span>Jul 2027</span><span>Dec 2028, up to</span></div>${TOUR.map(row).join("")}</div>
      <div class="xpd" aria-live="polite">${pickedInfo()}</div>
      <p class="xfine">Crore for one 1 Kanal plot. Today is the market asking price: ${from}. 2027 and 2028 are our team's outlook, not a promise. Each block starts from its own price. For Blocks D to H, ask us for today's prices.</p>
    </div></section>`;
}
function pickedInfo() {
  const b = picked, info = cfg.BLOCKS[b];
  return `<p class="xmuted">${esc(info.line)} About ${info.plots.toLocaleString("en-IN")} plots.</p>
      <div class="xrow"><a href="#book" class="xbtn goldbtn" data-act="askPlot" data-block="${b}">Book a call about Block ${b}</a><button type="button" class="xbtn ghost" data-mapopen="${b}">See the plots of Block ${b}</button></div>`;
}
function pick(b) {
  picked = b;
  const sec = document.getElementById("x-prices"); if (!sec) return;
  sec.dataset.cam = b; sec.querySelector(".xpd").innerHTML = pickedInfo();
  sec.querySelectorAll("[data-pick]").forEach((x) => { x.classList.toggle("on", x.dataset.pick === b); x.setAttribute("aria-pressed", x.dataset.pick === b); });
  onScroll();
}
// the first screen says what we sell and what it costs: the 1 Kanal asking prices are the same figures as on the block cards
function heroFacts() {
  const asks = TOUR.map(outlookFor).filter(Boolean).flatMap((o) => o.today);
  const range = asks.length ? ` 1 Kanal asking prices: ${f2(Math.min(...asks))}–${f2(Math.max(...asks))} crore (October and November 2026).` : "";
  return `1 Kanal, 14 Marla and 10 Marla plots on the official FGEHA master plan.${range}`;
}
export function experiencePage(c) {
  if (c) cfg = c;
  const now = Date.now();
  const nDone = MILESTONES.filter(([d]) => Date.parse(d) <= now).length;
  const rail = MILESTONES.length > 1 ? Math.min(100, ((Math.max(nDone, 1) - 0.4) / (MILESTONES.length - 1)) * 100) : 100;
  const tl = MILESTONES.map(([d, t, s], i) => `<li class="${Date.parse(d) <= now ? "done" : "next"}" style="--d:${(i * 0.9).toFixed(1)}s"><div class="xtl-t"><time>${new Date(d).toLocaleDateString("en-GB", { month: "short", year: "numeric", timeZone: "UTC" })}</time><b>${esc(t)}</b><span>${esc(s)}</span></div><div class="xsa xtl-a" aria-hidden="true">${TL_ART[i] || ""}</div></li>`).join("");
  const enc = [["Margalla Enclave, Mar 2025", 4.41], ["Margalla Enclave, Dec 2025", 5.6], ["Margalla Enclave, Sep 2026", 7.29], ["Margalla Orchard, today", TOUR.reduce((a, b) => a + outlookFor(b).mid, 0) / TOUR.length]];
  const wa = cfg.waLink();
  return `<div class="xp">
    <div class="xloader" aria-hidden="true"><div class="xlogo">${cfg.logo()}</div><b class="xcount">0</b><span>Loading the official master plan</span></div>
    <div class="xcursor" aria-hidden="true"><span></span></div>
    <div class="xtip" aria-hidden="true"></div>
    <section class="xch xhero" data-cam="hero">
      <h1>${words("Your plot in")}<br>${words("DHA Margalla Orchard.", "gold")}</h1>
      <p class="xlead">${heroFacts()} We help you choose, buy and transfer your plot.</p>
      <div class="xrow"><a href="#book" class="xbtn" data-magnet>Book a call</a>${wa ? `<a href="${wa}" class="xbtn ghost" target="_blank" rel="noopener" data-magnet>WhatsApp</a>` : ""}</div>
      <div class="xscroll"><i></i>Scroll</div>
    </section>
    <section class="xch xsite" data-cam="overview" id="x-site"><div class="xcard wide">
      <h2>${words("On the site, November 2026")}</h2>
      <p class="xlead">Our team filmed the main gate, the earthwork and the new roads. The work is still in progress.</p>
      <div class="xsite-film"><video class="xsite-v" src="${siteFilmSrc()}" poster="site/film-poster.webp" muted loop playsinline preload="none" aria-label="Film from the site: a car drives to the main gate of Margalla Orchards, excavators and earthwork inside the scheme, and a new road"></video></div>
      <div class="xsite-pics">
        <figure><img src="site/photo-gate.webp" alt="The Margalla Orchards main gate, under construction" loading="lazy" decoding="async" width="960" height="540"><figcaption>The main gate, under construction</figcaption></figure>
        <figure><img src="site/photo-road.webp" alt="New road and kerb on the way to the Margalla Orchards main gate" loading="lazy" decoding="async" width="960" height="540"><figcaption>New road to the main gate</figcaption></figure>
        <figure><img src="site/photo-earthwork.webp" alt="Earthwork in progress inside the scheme" loading="lazy" decoding="async" width="960" height="540"><figcaption>Earthwork in progress</figcaption></figure>
      </div>
      <a href="#book" class="xbtn" data-magnet>Book a call and a site visit</a>
    </div></section>
    <section class="xch xnumbers" data-cam="overview"><div class="xcard wide">
      <h2>${words("Every plot, on one official plan.")}</h2>
      <div class="xstats"><div><b data-count="4781">4,781</b><span>residential plots</span></div><div><b data-count="8432">8,432</b><span>kanals of land</span></div><div><b data-count="50" data-suffix="%">50%</b><span>of development done</span></div></div>
      <p class="xmuted">Developed by DHA Islamabad on Main Park Road, opposite COMSATS University. Every plot has a number on FGEHA's approved layout plan. Tap a block on the plan to see its plots and their numbers.</p>
      <button type="button" class="xbtn ghost" data-mapopen="all">Find a plot number</button>
    </div></section>
    ${pricesSection()}
    ${renderSection()}
    <section class="xch" data-cam="timeline"><div class="xcard wide">
      <h2>${words("From development to possession")}</h2>
      <ol class="xtl" style="--rail:${rail.toFixed(0)}%;--n:${MILESTONES.length}">${tl}</ol></div></section>
    <section class="xch" data-cam="enclave"><div class="xcard wide">
      <h2>${words("DHA's price for 1 Kanal next door rose 65% in 18 months")}</h2>
      <div class="xbars">${enc.map(([l, v], i) => `<div class="${i === 3 ? "orc" : ""}"><span>${l}</span><div class="xgt"><i style="--w:${((v / 7.29) * 100).toFixed(1)}%"></i></div><b>${v.toFixed(2)} Cr</b></div>`).join("")}</div>
      <p class="xfine">DHA Margalla Enclave, about 4 km away: DHA's published prices. Margalla Orchard: the average market asking price in Blocks A, B and C, October and November 2026. <b>The gap is the opportunity.</b></p>
    </div></section>
    <section class="xch" data-cam="how"><div class="xcard wide">
      <h2>${words("From a call to your allotment letter")}</h2>
      <ol class="xsteps">${STEPS.map(([t, d], i) => `<li style="--d:${(i * 0.7).toFixed(1)}s"><div class="xsa" aria-hidden="true">${STEP_ART[i] || ""}</div><span>${i + 1}</span><b>${t}</b><small>${d}</small></li>`).join("")}</ol></div></section>
    <section class="xch" data-cam="faq"><div class="xcard wide">
      <h2>${words("What buyers ask us")}</h2>
      <div class="xfaq">${FAQ.map(([q, a]) => `<details><summary>${q}</summary><p>${a}</p></details>`).join("")}</div></div></section>
    <div class="xbook" data-cam="book" id="book">${cfg.bookSection()}</div>
    <footer class="xfoot"><div><b>${esc(cfg.company())}</b><span>${cfg.contact ? cfg.contact() : ""}</span><span><a href="/privacy">Privacy policy</a>${cfg.signin ? ` · ${cfg.signin}` : ""}</span></div>
      <p class="xfine">Scheme facts: FGEHA, October 2026. Prices: asking prices in October and November 2026 and DHA's published Margalla Enclave prices. The outlook is our team's view, not a promise: prices can go up or down. The map is the official FGEHA layout plan. The land around it: buildings and roads © OpenStreetMap contributors, Overture Maps Foundation; contains modified Copernicus Sentinel data 2026; heights: Mapzen terrain tiles.</p></footer>
  </div>`;
}


// "From development to possession": one small picture per milestone, played in turn as the gold line reaches it
const TL_ART = [
  // DHA takes on the development: a pen signs the agreement
  `<svg viewBox="0 0 80 64"><rect x="14" y="6" width="40" height="52" rx="3" fill="#EAF1EE"/><g stroke="#A9C4C4" stroke-width="2" stroke-linecap="round"><path d="M20 15h26M20 21h20M20 27h24"/></g>
    <path class="sa-sign" d="M20 46c4-8 6 4 9-2s4-6 6 0 4 2 8-3" fill="none" stroke="#0B3A40" stroke-width="2" stroke-linecap="round" pathLength="1"/>
    <g class="sa-pen"><path d="M44 41l14-18 4 3-14 18-5 2z" fill="#D2A746" stroke="#7A5F22" stroke-width="1"/></g></svg>`,
  // the commercial ballot: a card drops into the ballot box
  `<svg viewBox="0 0 80 64"><g class="sa-card"><rect x="30" y="4" width="20" height="26" rx="2" fill="#EAF1EE"/><path d="M35 12h10M35 17h7" stroke="#A9C4C4" stroke-width="2" stroke-linecap="round"/></g>
    <rect x="16" y="28" width="48" height="32" rx="4" fill="#0B3A40" stroke="#E3C98D" stroke-width="1.6"/><rect x="28" y="27" width="24" height="4" rx="2" fill="#061414"/>
    <text x="40" y="50" text-anchor="middle" font-size="8" font-weight="700" letter-spacing=".5" fill="#E3C98D">BALLOT</text></svg>`,
  // 50% of the development done: the ring fills to half
  `<svg viewBox="0 0 80 64"><circle cx="40" cy="32" r="22" fill="none" stroke="rgba(227,201,141,.2)" stroke-width="6"/>
    <g transform="rotate(-90 40 32)"><circle class="sa-ring" cx="40" cy="32" r="22" fill="none" stroke="#D2A746" stroke-width="6" stroke-linecap="round" pathLength="100" stroke-dasharray="50 100"/></g>
    <text x="40" y="36" text-anchor="middle" font-size="12" font-weight="700" fill="#fff">50%</text></svg>`,
  // Block A possession (the target): a key turns in front of a home
  `<svg viewBox="0 0 80 64"><path d="M14 34l20-17 20 17v24H14z" fill="rgba(234,241,238,.08)" stroke="#A9C4C4" stroke-width="1.8" stroke-linejoin="round"/><rect x="28" y="42" width="12" height="16" rx="1.5" fill="none" stroke="#A9C4C4" stroke-width="1.6"/>
    <g class="sa-key"><circle cx="58" cy="40" r="7" fill="none" stroke="#D2A746" stroke-width="3"/><path d="M58 47v12M58 53h5M58 58h4" stroke="#D2A746" stroke-width="3" stroke-linecap="round"/></g></svg>`,
];

// "From a call to your allotment letter": one small picture per step. Each plays its own short animation,
// one step after the other, when the card comes into view (CSS in styles.css, .xsa). Without motion they show the end state.
const STEP_ART = [
  // 1. a call: the phone rings, the sound waves go out, a reply bubble comes up
  `<svg viewBox="0 0 120 72"><g class="sa-phone"><path d="M40 20c-4 1-7 5-6 9 3 14 14 25 28 28 4 1 8-2 9-6l1-5-10-5-5 5c-6-3-10-7-13-13l5-5-5-10z" fill="none" stroke="#E3C98D" stroke-width="2.4" stroke-linejoin="round"/></g>
    <path class="sa-wave w1" d="M70 22a12 12 0 0 1 6 10" fill="none" stroke="#E3C98D" stroke-width="2.2" stroke-linecap="round"/><path class="sa-wave w2" d="M73 13a22 22 0 0 1 12 19" fill="none" stroke="#E3C98D" stroke-width="2.2" stroke-linecap="round"/>
    <g class="sa-bubble"><rect x="84" y="40" width="28" height="18" rx="9" fill="#EAF1EE"/><circle cx="92" cy="49" r="2" fill="#06252A"/><circle cx="98" cy="49" r="2" fill="#06252A"/><circle cx="104" cy="49" r="2" fill="#06252A"/></g></svg>`,
  // 2. token (Bayana): a coin drops onto the stack
  `<svg viewBox="0 0 120 72"><ellipse cx="60" cy="62" rx="24" ry="4" fill="rgba(0,0,0,.25)"/>
    <g fill="#D2A746" stroke="#7A5F22" stroke-width="1.2"><rect x="42" y="50" width="36" height="8" rx="4"/><rect x="44" y="43" width="36" height="8" rx="4"/></g>
    <g class="sa-coin"><ellipse cx="61" cy="34" rx="18" ry="6" fill="#E3C98D" stroke="#7A5F22" stroke-width="1.2"/><text x="61" y="37" text-anchor="middle" font-size="8" font-weight="700" fill="#7A5F22">Rs</text></g>
    <path class="sa-shine" d="M86 26l3-6M90 32l6-2M84 20l-1-6" stroke="#E3C98D" stroke-width="2" stroke-linecap="round"/></svg>`,
  // 3. NDC: the stamp comes down and leaves APPROVED on the paper
  `<svg viewBox="0 0 120 72"><rect x="30" y="8" width="54" height="60" rx="4" fill="#EAF1EE"/><g stroke="#A9C4C4" stroke-width="2.2" stroke-linecap="round"><path d="M38 18h30M38 25h38M38 32h24"/></g>
    <g class="sa-mark"><rect x="40" y="40" width="40" height="15" rx="3" fill="none" stroke="#B8902F" stroke-width="2" transform="rotate(-8 60 47)"/><text x="60" y="51" text-anchor="middle" font-size="8.5" font-weight="800" letter-spacing=".6" fill="#B8902F" transform="rotate(-8 60 47)">APPROVED</text></g>
    <g class="sa-stamp"><rect x="80" y="20" width="9" height="16" rx="4" fill="#4A6B6E"/><rect x="74" y="35" width="21" height="7" rx="2" fill="#D2A746"/></g></svg>`,
  // 4. transfer: biometrics at the authority, the fingerprint is scanned, then a tick
  `<svg viewBox="0 0 120 72"><rect x="38" y="6" width="44" height="60" rx="10" fill="rgba(234,241,238,.06)" stroke="rgba(227,201,141,.4)" stroke-width="1.5"/>
    <g fill="none" stroke="#A9C4C4" stroke-width="2" stroke-linecap="round"><path d="M50 44c0-8 4-15 10-15s10 7 10 15"/><path d="M54 48c0-9 2-14 6-14s6 5 6 14"/><path d="M60 40v14"/><path d="M46 38c2-10 8-15 14-15s12 5 14 15"/><path d="M48 28c3-5 7-8 12-8s9 3 12 8"/></g>
    <rect class="sa-scan" x="42" y="14" width="36" height="3" rx="1.5" fill="#E3C98D"/>
    <g class="sa-ok"><circle cx="82" cy="58" r="9" fill="#D2A746"/><path d="M78 58l3 3 5-6" fill="none" stroke="#06252A" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></g></svg>`,
  // 5. allotment letter: the letter comes out of the envelope with a gold seal
  `<svg viewBox="0 0 120 72"><g class="sa-letter"><rect x="40" y="14" width="40" height="42" rx="3" fill="#EAF1EE"/><g stroke="#A9C4C4" stroke-width="2" stroke-linecap="round"><path d="M46 22h22M46 28h28M46 34h18"/></g>
      <g class="sa-seal"><circle cx="70" cy="44" r="7" fill="#D2A746" stroke="#7A5F22" stroke-width="1"/><path d="M67 44l2 2 4-4" fill="none" stroke="#06252A" stroke-width="1.8" stroke-linecap="round"/></g></g>
    <path d="M34 40h52v26H34z" fill="#0B3A40" stroke="#E3C98D" stroke-width="1.6" stroke-linejoin="round"/><path d="M34 40l26 15 26-15" fill="none" stroke="#E3C98D" stroke-width="1.6" stroke-linejoin="round"/></svg>`,
];
// ---------------------------------------------------------------- from plot to home: videos and photo-real renders (Blender Cycles)
// The video: the finished 1 Kanal home at dusk, a slow cinematic camera (it loops).
// The pictures: every plot size and style, by day, at dusk and at night.
const RMOODS = [["dusk", "Dusk"], ["day", "Day"], ["night", "Night"]];
const rs = { size: "1K", style: "white", mood: "dusk", video: true };
function rsrc() {
  if (rs.size === "1K" && rs.style === "white") return `renders/${rs.mood}-cam_hero.webp`;
  return `renders/${rs.size}-${rs.style}-${rs.mood}.webp`;
}
function rcaption() {
  const c = studioChoice();
  return rs.video ? `Rendered film: a finished 1 Kanal home at dusk. Not a DHA or FGEHA design; a real design must follow the building bylaws.`
    : `Rendered illustration: ${c.label}, 2 floors, ${c.styleLabel.toLowerCase()}. Not a DHA or FGEHA design; a real design must follow the building bylaws.`;
}
const fallback = `onerror="this.onerror=null;this.src='renders/dusk-cam_hero.webp'"`;
function rmedia() {
  if (rs.video) return `<video class="xr-build" src="renders/home-dusk.mp4" poster="renders/dusk-cam_hero.webp" muted loop playsinline preload="none" aria-label="Rendered film of a finished home at dusk"></video>`;
  return `<img src="${rsrc()}" alt="Rendered illustration of a home in DHA Margalla Orchard" loading="lazy" decoding="async" ${fallback}>`;
}
function renderSection() {
  const chip = (k, v, l, on) => `<button type="button" class="xchip${on ? " on" : ""}" data-render="${k}:${v}">${l}</button>`;
  const c = studioChoice();
  return `<section class="xch xrender" data-cam="render" id="x-render"><div class="xr-wrap">
    <h2>${words("Your plot today.")} ${words("Your home tomorrow.", "gold")}</h2>
    <p class="xlead xr-lead">This is how a finished home on a 1 Kanal plot can look.</p>
    <button type="button" class="xr-frame" data-render="zoom:1" aria-label="Open full screen">${rmedia()}</button>
    <div class="xr-ctrls">
      <div class="xs-row">${chip("play", "1", "▶ Film", rs.video)}${RMOODS.filter(([v]) => v !== "dusk").map(([v, l]) => chip("mood", v, l, !rs.video && rs.mood === v)).join("")}</div></div>
    <p class="xfine xr-cap">${rcaption()}</p>
      </div></section>`;
}
// the dusk film plays (and loops) while it is in view
// the site film: 1920x1080 for big, sharp screens; 1280x720 for phones and slow or data-saving connections
function siteFilmSrc() {
  const px = innerWidth * (devicePixelRatio || 1), c = navigator.connection || {};
  return innerWidth >= 760 && px >= 1100 && !c.saveData && !/(^|-)2g$/.test(c.effectiveType || "") ? "site/film-1080.mp4" : "site/film-720.mp4";
}
const filmsOn = new Set();
// while a film is on screen the 3D plan fades out (body.xfilm) and stops drawing: some Windows laptops show
// dark flickering rectangles when Chrome has to mix a playing video with the full-screen 3D canvas
function filmOn(v, on) {
  on ? filmsOn.add(v) : filmsOn.delete(v);
  filmsOn.forEach((x) => { if (!x.isConnected) filmsOn.delete(x); });
  const any = filmsOn.size > 0;
  if (X) { X.videoOn = any; X.sig = ""; }
  document.body.classList.toggle("xfilm", any);
  if (any && X && X.hover) { X.hover = null; showTip(null); }
}
// the site film plays (muted, looped) only while it is on screen; it loads nothing until then
function wireSiteFilm() {
  const v = document.querySelector(".xsite-v");
  if (!v || v.dataset.wired) return;
  v.dataset.wired = 1;
  if (reduce()) { v.controls = true; return; }
  new IntersectionObserver((es) => es.forEach((en) => { if (en.isIntersecting) { v.preload = "auto"; v.play().catch(() => {}); } else v.pause(); filmOn(v, en.isIntersecting); }), { threshold: 0.3 }).observe(v);
}
function wireVideo() {
  wireSiteFilm();
  const v = document.querySelector(".xr-build");
  if (!v || v.dataset.wired) return;
  v.dataset.wired = 1;
  const vio = new IntersectionObserver((es) => es.forEach((en) => { if (en.isIntersecting) { v.preload = "auto"; v.play().catch(() => {}); } else v.pause(); filmOn(v, en.isIntersecting); }), { threshold: 0.35 });
  vio.observe(v);
}
export function refreshRender() {
  const sec = document.getElementById("x-render");
  if (!sec) return;
  const tmp = document.createElement("div"); tmp.innerHTML = renderSection();
  const fresh = tmp.firstElementChild; fresh.classList.add("in");
  sec.replaceWith(fresh);
  wireVideo();
}
function renderClick(target) {
  const b = target.closest("[data-render]");
  if (!b || b.disabled) return !!b;
  const [k, v] = b.dataset.render.split(":");
  if (k === "zoom") {
    const o = document.createElement("div"); o.className = "xr-full";
    const cur = document.querySelector(".xr-build");
    o.innerHTML = rs.video ? `<video src="${cur ? cur.currentSrc || cur.src : "renders/home-dusk.mp4"}" autoplay muted loop playsinline controls></video><button type="button" aria-label="Close">×</button>` : `<img src="${rsrc()}" alt="" ${fallback}><button type="button" aria-label="Close">×</button>`;
    o.addEventListener("click", (e) => { if (e.target.tagName !== "VIDEO") o.remove(); }); document.body.append(o); return true;
  }
  if (k === "play") { rs.video = true; refreshRender(); document.querySelector(".xr-build")?.play().catch(() => {}); return true; }
  const wasVideo = rs.video;
  rs[k] = v; rs.video = false;
  if (wasVideo) { refreshRender(); return true; }
  document.querySelectorAll("[data-render^='" + k + ":']").forEach((c) => c.classList.toggle("on", c.dataset.render === k + ":" + v));
  document.querySelector(".xr-cap").textContent = rcaption();
  const cta = document.querySelector(".xrender .xbtn"); if (cta) cta.textContent = `Book a call about a ${SIZES[rs.size]} plot`;
  const img = document.querySelector(".xr-frame img");
  if (img) { const next = new Image(); next.src = rsrc(); img.classList.add("fade"); next.onload = () => { img.src = next.src; img.classList.remove("fade"); }; next.onerror = () => img.classList.remove("fade"); }
  return true;
}

// ---------------------------------------------------------------- the 3D scene (lives outside #app, so re-drawing the page keeps it)
let X = null; // { renderer, scene, camera, blocks:{b:{mesh,edge,h}}, ... }
const SCALE = 10; // the plan is 10 units wide

function toWorld(px, py) { const W = G.world[2], H = G.world[3]; return [(px - W / 2) * (SCALE / W), (py - H / 2) * (SCALE / W)]; }
function planSize() { const W = G.world[2], H = G.world[3]; return [SCALE, (H / W) * SCALE]; }

// every view looks north (+x) or north-west over the scheme, so the Margalla Hills stay on the horizon
// a phone: the width of the view is always the same, so a tall phone sees more sky and land, never less of the scheme
const fovNow = () => (innerWidth < 760 ? Math.min(75, (360 / Math.PI) * Math.atan(0.3123 * innerHeight / innerWidth)) : 42);
function camFor(key) {
  const phone = innerWidth < 760, wide = innerWidth / innerHeight;
  if (ACTIVE.includes(key)) {
    // fit the whole block into the part of the screen that the card does not cover:
    // a wide screen: the right half; a phone: the top part (the card is at the bottom)
    const bb = G.geo.blocks[key].bbox, [x0, z0] = toWorld(bb[0], bb[1]), [x1, z1] = toWorld(bb[2], bb[3]);
    const cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, w = x1 - x0, dz = z1 - z0;
    const el = phone ? 0.72 : 0.46, fx = 0.8, fz = -0.6;                    // looks down at el; (fx, fz) is the way it looks
    const across = w * 0.6 + dz * 0.8, deep = w * 0.8 + dz * 0.6;
    const tanV = Math.tan((fovNow() * Math.PI) / 360), tanH = tanV * wide;
    const D = 0.86 * Math.max(across / (2 * tanH * (phone ? 0.9 : 0.5)), (deep * Math.sin(el)) / (2 * tanV * (phone ? 0.42 : 0.72)), 0.9);
    const side = phone ? 0 : 2 * D * tanH * 0.25, back = phone ? (2 * D * tanV * 0.27) / Math.sin(el) : 0;
    const lx = cx - 0.6 * side - fx * back, lz = cz - 0.8 * side - fz * back; // the block sits right of centre, or in the top part
    return { pos: [lx - fx * D * Math.cos(el), D * Math.sin(el), lz - fz * D * Math.cos(el)], look: [lx, 0, lz], fit: true };
  }
  const V = phone ? {
    hero: [[-17.04, 4.96, -3], [-7.86, 1.22, -1.71]], overview: [[-12.21, 5.13, -7.05], [-5.52, -1.03, -2.87]],
    timeline: [[-9.5, 2.6, -1.5], [0, -0.6, 0]], enclave: [[-8.5, 2.8, 5], [0, -0.8, -1]], how: [[-10, 3, 3], [0, -0.8, -1]], faq: [[-10.5, 3.6, -1.6], [0, -2, 0]], book: [[-10, 6, 0], [0, 0, 0]],
  } : {
    hero: [[-15.2, 4.94, 0], [-5.81, 2.87, -2.7]], overview: [[-18.5, 7.5, 0], [-9.51, 4.74, -3.29]],
    timeline: [[-9, 2.9, -0.6], [1, 0.2, -3.6]], enclave: [[-6.5, 3.4, 7.2], [0.8, 0, -3.2]], how: [[-10, 4.4, 1.4], [0, 0, -2.8]], faq: [[-9.5, 3, 4.6], [1, 0.3, -3]], book: [[-10, 7, 1], [0, 0, 0]],
  };
  const P = V[key] || V.overview;
  return { pos: P[0], look: P[1] };
}

function loadPlan(renderer, onProgress) {
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => {
      const max = Math.min(renderer.capabilities.maxTextureSize, innerWidth < 760 ? 2048 : 4096);
      let w = img.naturalWidth, h = img.naturalHeight;
      const k = Math.min(1, max / Math.max(w, h));
      const c = document.createElement("canvas");
      c.width = Math.round(w * k); c.height = Math.round(h * k);
      c.getContext("2d").drawImage(img, 0, 0, c.width, c.height);
      const tex = new THREE.CanvasTexture(c);
      tex.colorSpace = THREE.SRGBColorSpace;
      tex.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
      onProgress(1); resolve(tex);
    };
    img.onerror = () => resolve(null);
    img.src = "plan-site.webp";
    // the plan is big: show a counter while it loads
    let p = 0; const t = setInterval(() => { if (img.complete) return clearInterval(t); p = Math.min(0.92, p + (0.92 - p) * 0.08); onProgress(p); }, 60);
  });
}

function build() {
  const canvas = document.createElement("canvas");
  canvas.className = "xcanvas";
  let renderer;
  try { renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: "high-performance", logarithmicDepthBuffer: true }); }
  catch { return null; }
  document.body.prepend(canvas);
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 1.5));
  renderer.setSize(innerWidth, innerHeight);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  const scene = new THREE.Scene();
  // Margalla dusk (colour standard): a deep teal sky with a low gold-and-rose glow on the horizon, the brand's
  // warm accents set against its cool base. The haze takes the horizon colour, so the far edge of the plan fades
  // into dusk light instead of a black void. A dome around the camera keeps the horizon right from every view.
  scene.fog = new THREE.Fog(SKY.haze, 14, 60);
  const sky = new THREE.Mesh(new THREE.SphereGeometry(45, 32, 24), new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, depthTest: false, fog: false,
    uniforms: { uTop: { value: new THREE.Color(SKY.top) }, uMid: { value: new THREE.Color(SKY.mid) }, uGold: { value: new THREE.Color(SKY.gold) }, uHaze: { value: new THREE.Color(SKY.haze) }, uNight: { value: 0 } },
    vertexShader: "varying vec3 vDir; void main(){ vDir = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
    fragmentShader: `uniform vec3 uTop, uMid, uGold, uHaze; uniform float uNight; varying vec3 vDir;
      void main(){
        vec3 d = normalize(vDir); float h = d.y;                // -1 below .. 0 horizon .. 1 overhead
        vec3 c = mix(uMid, uTop, smoothstep(0.10, 0.65, h));
        c = mix(uHaze, c, smoothstep(0.0, 0.20, h));            // the haze over the hills
        float west = max(0.0, dot(normalize(vec3(d.x, 0.0, d.z) + 1e-4), vec3(0.35, 0.0, -0.94)));
        c += uGold * pow(west, 3.0) * exp(-max(h, 0.0) * 7.0) * 0.55 * (1.0 - 0.8 * uNight); // the sun goes down in the west
        gl_FragColor = vec4(c * (1.0 - 0.6 * uNight), 1.0);
        #include <colorspace_fragment>
      }`,
  }));
  sky.renderOrder = -9; sky.frustumCulled = false; scene.add(sky);
  const camera = new THREE.PerspectiveCamera(fovNow(), innerWidth / innerHeight, 0.15, 60); // a nearer start gives finer depth, so small homes do not flicker
  const hemi = new THREE.HemisphereLight(0xfff3d6, 0x0b3a40, 1.4); scene.add(hemi);
  const sun = new THREE.DirectionalLight(0xffe2a8, 2.2); sun.position.set(-6, 10, 6); scene.add(sun);

  const [pw, ph] = planSize();
  // the official plan
  const planMat = new THREE.MeshBasicMaterial({ color: 0xc8d4d2, transparent: true, opacity: 0 }); // the plan, a little darker, so the gold blocks and the text stand out
  const plan = new THREE.Mesh(new THREE.PlaneGeometry(pw, ph), planMat);
  plan.rotation.x = -Math.PI / 2; plan.visible = false; scene.add(plan);
  const ground = makeGround(scene, renderer);
  // the blocks, extruded from the hulls of the official plan
  const blocks = {};
  for (const b of ACTIVE) {
    const shapes = G.geo.blocks[b].hull.map((poly) => new THREE.Shape(poly.map(([x, y]) => { const [wx, wz] = toWorld(x, y); return new THREE.Vector2(wx, -wz); })));
    const geo = new THREE.ExtrudeGeometry(shapes, { depth: 1, bevelEnabled: false });
    geo.rotateX(-Math.PI / 2);
    const mat = new THREE.MeshStandardMaterial({ color: 0xc4526f, emissive: 0xb04761, emissiveIntensity: 0.25, roughness: 0.4, metalness: 0.2, transparent: true, opacity: 0.3, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 });
    const mesh = new THREE.Mesh(geo, mat); mesh.userData.block = b;
    // a clean gold outline at the base and at the top of the block (the top line goes up with the block)
    const lineMat = new THREE.LineBasicMaterial({ color: 0xf2b8c6, transparent: true, opacity: 0.9 });
    const group = new THREE.Group(); group.add(mesh);
    for (const poly of G.geo.blocks[b].hull) {
      const pts = poly.map(([x, y]) => { const [wx, wz] = toWorld(x, y); return new THREE.Vector3(wx, 0, wz); });
      const lg = new THREE.BufferGeometry().setFromPoints(pts);
      const base = new THREE.LineLoop(lg, lineMat); base.position.y = 0.006; base.renderOrder = 3;
      const top = new THREE.LineLoop(lg, lineMat); top.position.y = 1; top.renderOrder = 3;
      scene.add(base); group.add(top); // the base line is not scaled with the block, so it never sinks into the plan
    }
    group.scale.y = 0.001; group.position.y = 0.003; mesh.renderOrder = 2; scene.add(group);
    const edge = { material: lineMat };
    const lb = G.geo.blocks[b].label, [lx, lz] = toWorld(lb[0], lb[1]);
    blocks[b] = { mesh, edge, group, h: 0.001, target: 0.06, label: new THREE.Vector3(lx, 0, lz) };
  }
  // homes that rise on the real plots of each block (illustrations)
  const comm = makeCommunity(G.geo, TOUR, toWorld); // a home on every plot of the block (instancing keeps it fast on phones)
  comm.meshes.forEach((m) => scene.add(m));
  for (const b of ACTIVE) ground.marks.push(mark(scene, b, [blocks[b].label.x, 0, blocks[b].label.z], 0.14, "block"));
  const ray = new THREE.Raycaster(), mouse = new THREE.Vector2(-9, -9);
  const st = { sky, renderer, scene, camera, plan, planMat, hemi, sun, comm, ground, visited: new Set(), night: 0, blocks, ray, mouse, pointer: [0, 0], cam: camFor("hero"), cur: null, active: "hero", hover: null, loaded: false, t0: performance.now(), raf: 0, alive: true };
  st.cur = { pos: new THREE.Vector3(...st.cam.pos).add(new THREE.Vector3(0, 6, 6)), look: new THREE.Vector3(...st.cam.look) };
  camera.position.copy(st.cur.pos); camera.lookAt(st.cur.look);
  return st;
}

function frame(now) {
  if (!X || !X.alive) return;
  X.raf = requestAnimationFrame(frame);
  if (document.hidden || document.body.classList.contains("mapopen")) return; // the plot map covers the 3D: it waits
  X.fr = (X.fr || 0) + 1;
  const rm = reduce(), t = (now - X.t0) / 1000;
  // camera: ease towards the chapter's view, plus a small move with the pointer
  const fdt = Math.min(0.25, (now - (X.camT || now)) / 1000); X.camT = now;
  const k = rm ? 1 : 1 - Math.exp(-fdt * 2.6); // time-based: the camera arrives in about 1.5 s on any device
  const tp = new THREE.Vector3(...X.cam.pos), tl = new THREE.Vector3(...X.cam.look);
  const par = X.cam.fit ? 0.12 : 1;
  if (!rm) { tp.x += X.pointer[0] * 0.6 * par; tp.y += X.pointer[1] * 0.35 * par; }
  if (!X.mapMode) { X.cur.pos.lerp(tp, k); X.cur.look.lerp(tl, k); }
  if (X.fly) { // the flight to (or back from) the numbered map: timed and eased, straight down at the map
    const f = X.fly, ft = f.dur ? Math.min(1, (now - f.t0) / f.dur) : 1, fe = ft < 0.5 ? 4 * ft * ft * ft : 1 - Math.pow(-2 * ft + 2, 3) / 2;
    X.cur.pos.lerpVectors(f.fp, f.tp, fe); X.cur.look.lerpVectors(f.fl, f.tl, fe);
    X.camera.up.lerpVectors(f.fu, f.tu, fe).normalize();
    if (ft >= 1) { X.fly = null; X.camera.up.copy(f.tu); f.res(); }
  }
  X.camera.position.copy(X.cur.pos); X.camera.lookAt(X.cur.look);
  X.sky.position.copy(X.camera.position);
  // the haze starts behind what the camera looks at: on a narrow phone screen the camera is further away,
  // and a fixed haze covered the whole plan (it looked black)
  const dist = X.cur.pos.distanceTo(X.cur.look);
  X.scene.fog.near = Math.max(9, dist * (X.mapMode ? 1.4 : 1.05)); X.scene.fog.far = Math.max(95, dist * 5);
  X.scene.fog.color.lerpColors(HAZE, HAZE_N, X.night);
  const far = Math.max(130, dist * 3);
  if (Math.abs(X.camera.far - far) > 1) { X.camera.far = far; X.camera.updateProjectionMatrix(); }
  // blocks rise; the active one rises highest and glows
  for (const b of ACTIVE) {
    const o = X.blocks[b];
    const inBlock = ACTIVE.includes(X.active);
    const on = X.active === b || (X.hover === b && !inBlock);
    if (on && o.lit !== true) { o.lit = true; } else if (!on) o.lit = false;
    const here = X.active === b;
    o.target = !X.loaded || X.mapMode ? 0.001 : here ? 0.006 : X.comm.blocks[b] && X.comm.blocks[b].p > 0.6 && !on ? 0.02 : on ? 0.1 : ACTIVE.includes(X.active) ? 0.012 : 0.012; // steady heights: no pulsing
    o.h += (o.target - o.h) * (rm ? 1 : 0.07);
    o.group.scale.y = Math.max(0.001, o.h);
    const built = !!(X.comm.blocks[b] && X.comm.blocks[b].p > 0.6);
    // the plan stays calm and neutral; rose (the brand's call-to-action colour) marks only the block in focus
    o.mesh.material.opacity += ((X.mapMode ? 0 : here ? 0.22 : on ? 0.45 : built ? 0.02 : ACTIVE.includes(X.active) ? 0.02 : 0.035) - o.mesh.material.opacity) * 0.08;
    o.mesh.material.emissiveIntensity += ((on ? 1.4 : 0.25) - o.mesh.material.emissiveIntensity) * 0.08;
    o.edge.material.opacity += ((X.mapMode ? 0 : on ? 1 : ACTIVE.includes(X.active) ? 0.12 : 0.28) - o.edge.material.opacity) * 0.08;
    o.edge.material.color.lerp(on || here ? EDGE_ON : EDGE_OFF, 0.08); // a quiet mist outline; rose when in focus
  }
  document.body.dataset.xlit = ACTIVE.filter((b) => X.blocks[b].lit).join("");
  if (X.loaded && X.planMat.transparent) { X.planMat.opacity += (1 - X.planMat.opacity) * 0.05; if (X.planMat.opacity > 0.985) { X.planMat.opacity = 1; X.planMat.transparent = false; X.planMat.needsUpdate = true; } }
  // homes: they rise on a block when the camera arrives, and stay; at the end of the page the whole town is built
  if (X.loaded) {
    if (ACTIVE.includes(X.active)) X.visited.add(X.active);
    const all = ["render", "timeline", "enclave", "how", "faq", "book"].includes(X.active) && X.visited.size >= 2;
    for (const b of TOUR) X.comm.blocks[b].target = !X.mapMode && (X.visited.has(b) || all) ? 1.3 : 0;
    const dt = Math.min(0.25, (now - (X.lastT || now)) / 1000); X.lastT = now;
    X.comm.step(rm ? 2 : dt * 0.55); // a block's homes take about 2.5 s to rise
  }
  // day to night down the page: the light falls and the windows light up
  const scrollMax = Math.max(1, document.documentElement.scrollHeight - innerHeight);
  const nightT = Math.max(0, Math.min(1, (scrollY / scrollMax - 0.6) / 0.22));
  X.night += (nightT - X.night) * (rm ? 1 : 0.05);
  X.hemi.intensity = 1.4 - X.night * 1.05; X.sun.intensity = 2.2 - X.night * 1.9;
  X.sky.material.uniforms.uNight.value = X.night;
  const gl = (1.12 - X.night * 0.74) * (0.55 + 0.45 * (X.dim || 1));
  stepGround(X.ground, X.mapMode ? "" : X.active, [gl, gl * (0.97 + X.night * 0.05), gl * (0.92 + X.night * 0.25)], X.camera);
  const quiet = innerWidth < 760 && ["timeline", "enclave", "how", "faq", "book"].includes(X.active); // a phone: the land is behind a text card, so it is darker
  X.dim = (X.dim || 1) + ((quiet ? 0.5 : (ACTIVE.includes(X.active) || X.active === "overview" || X.active === "timeline" || X.active === "enclave") ? 0.88 : 1) - (X.dim || 1)) * 0.06;
  // the plan as paper in dusk light: a soft warm grey (was a cold grey), darker toward night
  X.planMat.color.setRGB((0.94 - X.night * 0.5) * X.dim, (0.92 - X.night * 0.47) * X.dim, (0.85 - X.night * 0.38) * X.dim);
  X.comm.setNight(X.night > 0.5);
  // hover: which block is under the pointer
  if (X.mouse.x > -2 && !planClickable() && X.hover) { X.hover = null; showTip(null); }
  if (X.mouse.x > -2 && planClickable()) {
    X.ray.setFromCamera(X.mouse, X.camera);
    const hit = X.ray.intersectObjects(ACTIVE.map((b) => X.blocks[b].mesh))[0];
    const hb = hit ? hit.object.userData.block : null;
    if (hb !== X.hover) { X.hover = hb; showTip(hb); }
  }
  // a film plays on screen: once the camera has arrived, the plan behind it stops drawing (it looks the same),
  // so the graphics card only has the film to draw. This stops the dark flicker some Windows laptops show.
  if (X.videoOn && !X.fly && !X.mapMode) { X.stillN = (X.stillN || 0) + 1; if (X.stillN > 40) return; } // the plan has faded out (0.6 s): stop drawing
  else X.stillN = 0;
  // nothing moved since the last picture: do not draw it again (cool laptop, longer battery)
  const c = X.cur, sig = [c.pos.x, c.pos.y, c.pos.z, c.look.x, c.look.y, c.look.z, X.night, X.dim, X.planMat.opacity, innerWidth, innerHeight,
    ...X.ground.marks.map((m) => m.o), ...X.ground.lines.map((m) => m.o), ...ACTIVE.flatMap((b) => [X.blocks[b].h, X.blocks[b].mesh.material.opacity, X.blocks[b].edge.material.opacity, X.blocks[b].edge.material.color.g, X.comm.blocks[b] ? X.comm.blocks[b].p : 0])].map((v) => v.toFixed(3)).join() + X.ground.mats.length + !!X.planMat.map;
  X.same = sig === X.sig ? (X.same || 0) + 1 : 0; X.sig = sig;
  if (X.same > 8 && !X.fly) return;
  X.renderer.render(X.scene, X.camera);
}

// where a block is on the screen now (for the zoom into its numbered map)
const _box = new THREE.Box3(), _v = new THREE.Vector3();
export function blockScreenRect(b) {
  if (!X || !X.blocks[b]) return null;
  _box.setFromObject(X.blocks[b].mesh);
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (let i = 0; i < 8; i++) {
    _v.set(i & 1 ? _box.max.x : _box.min.x, i & 2 ? _box.max.y : _box.min.y, i & 4 ? _box.max.z : _box.min.z).project(X.camera);
    const sx = (_v.x + 1) / 2 * innerWidth, sy = (1 - _v.y) / 2 * innerHeight;
    x0 = Math.min(x0, sx); x1 = Math.max(x1, sx); y0 = Math.min(y0, sy); y1 = Math.max(y1, sy);
  }
  if (!isFinite(x0) || x1 - x0 < 4) return null;
  return { x: x0, y: y0, w: x1 - x0, h: y1 - y0 };
}
// the 3D plan reacts to clicks and taps only on the first map views (the opening and "the whole scheme");
// further down the page a tap near a button must never open the plot map by accident
const planClickable = () => X && (X.active === "hero" || X.active === "overview");
function openBlockMap(b, pt) { if (cfg && cfg.openMap) cfg.openMap(b, pt || null); }

// ---------------------------------------------------------------- the fly-in to the numbered map
// The 3D plan and the numbered map use the same plan coordinates. With the camera straight above the plan, a map
// view (an SVG viewBox in plan pixels, the shape of the screen) matches the 3D picture exactly, so the numbered
// map can fade in over it as one continuous zoom.
// dusk sky colours, from the Margalla Teal standard: abyss and teal for the sky, gold and rose for the horizon glow
const SKY = { top: 0x0b3a40, mid: 0x3d7276, gold: 0xe0a95a, haze: 0xb9ad93, hazeN: 0x17282b };
const HAZE = new THREE.Color(SKY.haze), HAZE_N = new THREE.Color(SKY.hazeN);
const EDGE_ON = new THREE.Color(0xf2b8c6), EDGE_OFF = new THREE.Color(0xd5e3e0);
const _font = {};
function blockFont(b) { // the usual height of a plot number in plan pixels
  if (_font[b]) return _font[b];
  const fs = G.geo.blocks[b].plots.filter((p) => p.num != null).map((p) => Math.max(1.4, Math.min(p.sh * 0.5, p.ph * 0.3))).sort((a, c) => a - c);
  return (_font[b] = fs[fs.length >> 1] || 4.45);
}
function plotsBox(b) {
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (const p of G.geo.blocks[b].plots) for (const [x, y] of p.pts) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
  return [x0, y0, x1, y1];
}
const _plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0), _hit = new THREE.Vector3();
function planPointAt(x, y) { // the plan pixel under a point on the screen
  if (!X) return null;
  X.ray.setFromCamera(new THREE.Vector2((x / innerWidth) * 2 - 1, -(y / innerHeight) * 2 + 1), X.camera);
  if (!X.ray.ray.intersectPlane(_plane, _hit)) return null;
  const W = G.world[2], H = G.world[3];
  return [_hit.x * (W / SCALE) + W / 2, _hit.z * (W / SCALE) + H / 2];
}
// where the numbered map should end: laptop: the block's plots, unless the numbers would be under 10 px;
// phone: the area around the tap, close enough for numbers of about 11.5 px (a small block fits whole)
export function mapView(b, pt) {
  if (!X || !G.geo) return null;
  const W = G.world[2], H = G.world[3], vw = innerWidth, vh = innerHeight, phone = vw < 760;
  const hdr = Math.max(0, (document.querySelector(".sitehead") || { getBoundingClientRect: () => ({ bottom: 0 }) }).getBoundingClientRect().bottom);
  const effH = vh - hdr;
  let cx, cy, s;
  if (b === "all") { s = Math.min(vw / (W * 1.04), effH / (H * 1.04)); cx = W / 2; cy = H / 2; }
  else {
    const [x0, y0, x1, y1] = plotsBox(b), bw = x1 - x0, bh = y1 - y0, pad = Math.max(bw, bh) * 0.06;
    const fit = Math.min(vw / (bw + 2 * pad), effH / (bh + 2 * pad)), font = blockFont(b);
    const need = (phone ? 11.5 : 10) / font;
    if (fit >= need) { s = fit; cx = (x0 + x1) / 2; cy = (y0 + y1) / 2; }
    else {
      s = need;
      const at = pt ? planPointAt(pt.x, pt.y) : null;
      cx = at ? at[0] : (x0 + x1) / 2; cy = at ? at[1] : (y0 + y1) / 2;
      const ex = vw / (2 * s), ey = effH / (2 * s); // the view stays inside the block where it can
      cx = bw > 2 * ex ? Math.min(Math.max(cx, x0 + ex), x1 - ex) : (x0 + x1) / 2;
      cy = bh > 2 * ey ? Math.min(Math.max(cy, y0 + ey), y1 - ey) : (y0 + y1) / 2;
    }
  }
  const vcy = cy - hdr / (2 * s); // the header covers the top: the view centre is a little higher
  const vb = [cx - vw / (2 * s), vcy - vh / (2 * s), vw / s, vh / s];
  return { vb, cam: camForVB(vb) };
}
function camForVB(vb) {
  const W = G.world[2], H = G.world[3], k = SCALE / W;
  const wx = (vb[0] + vb[2] / 2 - W / 2) * k, wz = (vb[1] + vb[3] / 2 - H / 2) * k;
  const h = (vb[3] * k) / (2 * Math.tan(THREE.MathUtils.degToRad(X.camera.fov / 2)));
  return { pos: [wx, h, wz], look: [wx, 0, wz], up: [0, 0, -1] };
}
const V3 = (a) => new THREE.Vector3(...a);
function fly(cam, dur) {
  return new Promise((res) => {
    X.fly = { fp: X.cur.pos.clone(), fl: X.cur.look.clone(), fu: X.camera.up.clone(), tp: V3(cam.pos), tl: V3(cam.look), tu: V3(cam.up), t0: performance.now(), dur: reduce() ? 0 : dur, res };
  });
}
export function flyIn(cam) {
  if (!X) return Promise.resolve();
  if (!X.mapMode) X.home = { pos: X.cur.pos.clone(), look: X.cur.look.clone() };
  X.mapMode = true;
  return fly(cam, 1050);
}
// back out: first the 3D jumps to the view the visitor left the map at (it was hidden), then flies home
export function flyOut(vb) {
  if (!X || !X.mapMode) return Promise.resolve();
  if (vb) { const c = camForVB(vb); X.cur.pos.copy(V3(c.pos)); X.cur.look.copy(V3(c.look)); X.camera.up.set(0, 0, -1); }
  const home = X.home || { pos: X.cur.pos.clone(), look: X.cur.look.clone() };
  return fly({ pos: home.pos.toArray(), look: home.look.toArray(), up: [0, 1, 0] }, 950).then(() => { X.mapMode = false; X.home = null; });
}
export function mapModeOff() { if (!X) return; X.fly = null; X.mapMode = false; X.camera.up.set(0, 1, 0); if (X.home) { X.cur.pos.copy(X.home.pos); X.cur.look.copy(X.home.look); X.home = null; } }
function showTip(b) {
  const tip = document.querySelector(".xtip"), cur = document.querySelector(".xcursor");
  if (cur) cur.classList.toggle("big", !!b);
  document.body.style.cursor = b ? "pointer" : "";
  if (!tip) return;
  if (!b) { tip.classList.remove("on"); return; }
  const info = cfg.BLOCKS[b], o = outlookFor(b);
  tip.innerHTML = `<b>Block ${b}</b><span>about ${info.plots.toLocaleString("en-IN")} plots · ${esc(info.sizes)}</span>${o ? `<span>Today ${f2(o.today[0])}${o.today[1] > o.today[0] ? "–" + f2(o.today[1]) : ""} Cr · Dec 2028 ≈ ${f1(o.y28)} Cr</span>` : ""}${TOUR.includes(b) ? "<i>Click to fly there</i>" : ""}`;
  tip.classList.add("on");
}

// ---------------------------------------------------------------- page life
let bound = false, io = null;
function onScroll() {
  if (!X) return;
  if (X.hover || X.mouse.x !== -9) { X.mouse.set(-9, -9); if (X.hover) { X.hover = null; showTip(null); } }
  document.querySelectorAll("[data-magnet]").forEach((m) => { if (m.style.transform) m.style.transform = ""; });
  const secs = document.querySelectorAll(".xp [data-cam]");
  let best = null, bd = 1e9;
  const mid = innerHeight * 0.5;
  secs.forEach((s) => { const r = s.getBoundingClientRect(); const d = r.top <= mid && r.bottom >= mid ? 0 : Math.min(Math.abs(r.top - mid), Math.abs(r.bottom - mid)); if (d < bd) { bd = d; best = s; } });
  const key = best ? best.dataset.cam : "hero";
  if (key !== X.active) { X.active = key; X.cam = camFor(key); document.body.dataset.xactive = key; }
  const bar = document.querySelector(".xprog i");
  if (bar) bar.style.width = (scrollY / Math.max(1, document.documentElement.scrollHeight - innerHeight)) * 100 + "%";
}
function onResize() { if (!X) return; X.sig = ""; X.renderer.setSize(innerWidth, innerHeight); X.camera.aspect = innerWidth / innerHeight; X.camera.fov = fovNow(); X.camera.updateProjectionMatrix(); X.cam = camFor(X.active); }
function onMove(e) {
  if (!X) return;
  if (e.pointerType && e.pointerType !== "mouse") { X.mouse.set(-9, -9); if (X.hover) { X.hover = null; showTip(null); } return; }
  const p = [(e.clientX / innerWidth - 0.5) * 2, -(e.clientY / innerHeight - 0.5) * 2];
  const over = e.target.closest && e.target.closest(".xcard,.xbook,.xr-wrap,video,a,button,input,textarea,header,.floatcta");
  // over a card or a video the plan stays still (no parallax) and does not react, so nothing moves behind the card
  if (!over) X.pointer = p;
  X.mouse.set(over ? -9 : p[0], over ? -9 : p[1]);
  const cur = document.querySelector(".xcursor");
  if (cur) { cur.style.transform = `translate(${e.clientX}px,${e.clientY}px)`; cur.classList.toggle("link", !!(e.target.closest && e.target.closest("a,button"))); }
  const tip = document.querySelector(".xtip");
  if (tip) tip.style.transform = `translate(${Math.min(e.clientX + 18, innerWidth - 260)}px,${e.clientY + 18}px)`;
  // magnetic buttons
  document.querySelectorAll("[data-magnet]").forEach((m) => {
    const r = m.getBoundingClientRect(), dx = e.clientX - (r.left + r.width / 2), dy = e.clientY - (r.top + r.height / 2);
    const d = Math.hypot(dx, dy);
    m.style.transform = d < 90 && !reduce() ? `translate(${dx * 0.25}px,${dy * 0.3}px)` : "";
  });
}
function blockAt(x, y) { // the block under a point of the screen, right now
  X.camera.updateMatrixWorld();
  X.ray.setFromCamera(new THREE.Vector2((x / innerWidth - 0.5) * 2, -(y / innerHeight - 0.5) * 2), X.camera);
  const hit = X.ray.intersectObjects(ACTIVE.map((b) => X.blocks[b].mesh))[0];
  return hit ? hit.object.userData.block : null;
}
function onClick(e) {
  if (renderClick(e.target)) return;
  const pk = e.target.closest && e.target.closest("[data-pick]"); if (pk) { pick(pk.dataset.pick); return; }
  const mo = e.target.closest && e.target.closest("[data-mapopen]");
  if (mo) { openBlockMap(mo.dataset.mapopen); return; }
  if (matchMedia("(pointer: coarse)").matches) return; // phones: taps on the plan are handled by onTouch
  if (S.mapOpen || !X || X.fly || X.mapMode || !planClickable() || (e.target.closest && e.target.closest(".xcard,.xbook,.xmaplayer,.xr-wrap,a,button,header"))) return;
  const b = blockAt(e.clientX, e.clientY); if (b) openBlockMap(b, { x: e.clientX, y: e.clientY }); // a click on a block flies into its numbered map
}
let touch0 = null;
function onTouchStart(e) { const t = e.touches && e.touches[0]; touch0 = t ? { x: t.clientX, y: t.clientY, t: performance.now(), sy: scrollY } : null; }
function onTouch(e) { // a short tap on a block flies there; a swipe (a scroll) does nothing
  if (!X || !touch0 || !e.changedTouches || !e.changedTouches[0]) return;
  const t = e.changedTouches[0], t0 = touch0; touch0 = null;
  if (Math.hypot(t.clientX - t0.x, t.clientY - t0.y) > 10 || performance.now() - t0.t > 350 || Math.abs(scrollY - t0.sy) > 4) return;
  if (S.mapOpen || !planClickable() || (e.target.closest && e.target.closest(".xcard,.xbook,.xs-view,.xmaplayer,.xr-wrap,a,button,header,input,textarea"))) return;
  const b = blockAt(t.clientX, t.clientY);
  if (b) { e.preventDefault?.(); openBlockMap(b, { x: t.clientX, y: t.clientY }); } // a tap on a block flies into its numbered map
}

function counters(root) {
  // the figures are written with their final values; nothing counts up from 0 (a count-up could show, for a moment,
  // a Dec 2028 value lower than Jul 2027, or 4,780 plots)
  root.querySelectorAll("[data-count]:not([data-done])").forEach((el) => { el.dataset.done = 1; });
}

export function experienceAfterRender() {
  const page = document.querySelector(".xp");
  if (!page) { stopExperience(); return; }
  document.body.classList.add("xmode");
  if (!document.querySelector(".xprog")) { const p = document.createElement("div"); p.className = "xprog"; p.innerHTML = "<i></i>"; document.body.append(p); }
  // the text comes in when its chapter comes into view
  if (io) io.disconnect();
  io = new IntersectionObserver((es) => es.forEach((en) => { if (en.isIntersecting) { en.target.classList.add("in"); counters(en.target); } }), { threshold: 0.25 });
  page.querySelectorAll(".xch,.xbook").forEach((s) => (reduce() ? (s.classList.add("in"), counters(s)) : io.observe(s)));
  if (!bound) {
    bound = true;
    addEventListener("scroll", onScroll, { passive: true }); addEventListener("resize", onResize);
    addEventListener("pointermove", onMove, { passive: true }); addEventListener("click", onClick); addEventListener("touchstart", onTouchStart, { passive: true }); addEventListener("touchend", onTouch, { passive: true });
  }
  wireVideo();
  const loader = page.querySelector(".xloader");
  if (X) { loader.remove(); onScroll(); return; }
  if (!G.geo) return;
  try { X = build(); if (import.meta.env.DEV) window.__X = X; } catch (e) { console.error(e); document.querySelectorAll(".xcanvas").forEach((c) => c.remove()); X = null; }
  if (!X) { document.body.classList.add("xnogl"); loader.remove(); return; } // no WebGL: the page still works, over a still picture of the plan
  const count = loader.querySelector(".xcount");
  // if the plan is slow, the page opens after 15 s anyway (the plan comes in when it arrives)
  const slow = new Promise((r) => setTimeout(() => r("slow"), 15000));
  // the painted land carries the plan; the flat plan is only the reserve when the land does not load
  let pc = 0; const tick = setInterval(() => { pc = Math.min(0.96, pc + (0.96 - pc) * 0.07); if (count) count.textContent = Math.round(pc * 100); }, 60);
  const plan = X.ground.ready.then((ok) => { clearInterval(tick); if (!X) return null; X.plan.visible = !ok; return ok ? null : loadPlan(X.renderer, () => {}); });
  plan.then((tex) => { if (X && tex) { X.planMat.map = tex; X.planMat.needsUpdate = true; } });
  Promise.race([plan, slow]).then(() => {
    if (!X) return;
    X.loaded = true;
    const l = document.querySelector(".xloader"); if (l) { l.classList.add("done"); setTimeout(() => l.remove(), 900); }
    document.querySelector(".xhero")?.classList.add("in"); if (!document.body.dataset.xactive) document.body.dataset.xactive = X ? X.active : "hero";
  });
  onScroll();
  X.raf = requestAnimationFrame(frame);
}

export function stopExperience() {
  document.body.classList.remove("xfilm");
  document.body.classList.remove("xmode", "xnogl");
  document.body.style.cursor = "";
  document.querySelector(".xprog")?.remove();
  if (io) { io.disconnect(); io = null; }
  if (bound) {
    bound = false;
    removeEventListener("scroll", onScroll); removeEventListener("resize", onResize);
    removeEventListener("pointermove", onMove); removeEventListener("click", onClick); removeEventListener("touchstart", onTouchStart); removeEventListener("touchend", onTouch);
  }
  if (!X) return;
  X.alive = false; cancelAnimationFrame(X.raf);
  X.scene.traverse((o) => { if (o.geometry) o.geometry.dispose(); if (o.material) { if (o.material.map) o.material.map.dispose(); o.material.dispose(); } });
  X.renderer.dispose();
  document.querySelectorAll(".xcanvas").forEach((c) => c.remove());
  X = null;
}
