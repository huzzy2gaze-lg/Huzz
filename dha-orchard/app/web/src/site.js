// The public website of WH Ventures: the state of the page, the numbered plan over the home page, sign-in and the account.
// The home page itself is src/home-view.js (its HTML) and src/home.js (its behaviour).
// It shows the official plan and the blocks, never our stock or our clients.
import { S, G, esc, hooks, toast } from "./core.js";
import { SITE_DEFAULTS } from "./content.js";
export { SITE_DEFAULTS };
import { SIZES, ACTIVE } from "./geo.js";
import { mapSVG, attachMap, siteFocus, blinkPlot } from "./map.js";
import { head, foot, waHref } from "./home-view.js";
import { setHome, mapView, flyIn, flyOut, mapModeOff, stageAsleep, goTo } from "./home.js";

// One home page. The names of its sections work as addresses (#prices), and so do the names of the old pages.
const OLD = { experience: "home", blocks: "numbers", outlook: "prices", contact: "book" };
export const HOME_SECTIONS = ["home", "site", "where", "numbers", "prices", "dates", "steps", "questions", "book", "plan", ..."abcdefgh"].map((h) => (h.length > 1 ? h : "plan-" + h)); // #plan-a opens the numbered plan at Block A
export const SITE_PAGES = [...HOME_SECTIONS, ...Object.keys(OLD), "account", "signin"];
export const sectionOf = (h) => OLD[h] || h || "home";
export const sitePageFor = (h) => (["account", "signin"].includes(h) ? h : "home");
export const isHome = () => S.sitePage === "home";

const set = (k) => ((S.site[k] || "").trim() || SITE_DEFAULTS[k] || "");
const company = () => set("company") || "WH Ventures";
const wa = (msg, num) => waHref(num || set("whatsapp"), company(), msg);

// everything that the page shows and that can change while it is open
export function siteModel() {
  const acc = S.account || {}, m = { company: company(), now: Date.now(), team: !!S.me };
  for (const k of ["phone", "phone2", "whatsapp", "email", "address", "hours", "meet_link", "credits"]) m[k] = set(k);
  m.account = S.me ? `<button type="button" data-act="toApp">Sales system</button>` : S.user ? `<a href="#account">My account</a>` : S.mode && S.mode !== "public" ? `<a href="#signin">Sign in</a>` : "";
  m.form = { sent: S.siteSent || null, canSubmit: !(S.api && S.api.canSubmit === false), whatsappLink: S.mode === "public" && S.siteSent ? S.api.lastLink || "" : "", offerAccount: !S.user && S.mode !== "public",
    blocks: [...S.siteBlocks].sort(), plot: plotNo(), ans: S.bookAns || {}, time: S.bookTime || "", more: !!S.bookMore, busy: !!S.bookBusy, help: S.bookHelp || null, name: acc.full_name, phone: acc.phone, wa: acc.whatsapp, email: acc.email };
  return m;
}

// ---------------------------------------------------------------- the numbered plan
// It opens over the home page: the camera flies down to the block until it looks straight at the plan, and the numbered
// plan (the same drawing, the same place, the same scale) comes in over it. "Back" is the same way up.
const calm = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
const wait = (ms) => new Promise((r) => setTimeout(r, calm() ? 0 : ms));
const saved = () => (S.account && S.account.saved) || [];
const share = (text) => `https://wa.me/?text=${encodeURIComponent(text + " " + location.href.split("#")[0])}`;
const SVG = (d, w = 20) => `<svg viewBox="0 0 24 24" width="${w}" height="${w}" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
export const plotNo = () => (/^[A-H]-\d{1,4}$/.test(S.sitePlot || "") ? S.sitePlot : ""); // 145 plots have no clear number on the plan: a call about such a plot names only its block
function mapLayer() {
  const z = S.planZoom || S.mapOpen, p = S.sitePlot && G.geo.plots[S.sitePlot], sz = p ? SIZES[p.size] : null, at = S.findBlock || (z && z !== "all" ? z : "A");
  const card = p ? `<div class="plotcard" role="status"><button class="x" data-act="closePlot" aria-label="Close">${SVG('<path d="M6 6l12 12M18 6 6 18"/>')}</button><h3>${plotNo() ? "Plot " + esc(S.sitePlot) : "A plot in Block " + p.block}</h3><p>${sz.label}, ${sz.dims}${sz.sqyd ? `, ${sz.sqyd} sq yd` : ""}${plotNo() ? "" : ". Its number is not clear on the plan: ask us."}</p>
      <div class="row"><a href="#book" class="btn rose" data-act="askPlot" data-block="${p.block}">Book a call about this plot</a>${S.user && !S.me && plotNo() && S.mode !== "artifact" ? `<button class="btn line" data-saveplot="${esc(S.sitePlot)}">${saved().includes(S.sitePlot) ? "Saved" : "Save plot"}</button>` : ""}<a class="btn line" target="_blank" rel="noopener" href="${share((plotNo() ? "Plot " + S.sitePlot : "A plot in Block " + p.block) + " (" + sz.label + ") in DHA Margalla Orchard, on the official plan:")}">Share</a></div></div>` : "";
  return `<div class="xmaplayer" role="dialog" aria-modal="true" aria-label="Numbered plan${z === "all" ? "" : ", Block " + z}">
    <div class="planmap mapwrap"><svg role="img" aria-label="The official layout plan of DHA Margalla Orchard with the plot numbers">${mapSVG("site")}</svg>
      <div class="zoom"><button data-z="in" aria-label="Zoom in">${SVG('<path d="M12 5v14M5 12h14"/>')}</button><button data-z="out" aria-label="Zoom out">${SVG('<path d="M5 12h14"/>')}</button><button data-z="fit" aria-label="Fit to the screen">${SVG('<path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/>')}</button></div>
      <div class="tip" hidden></div>${card}</div>
    <div class="xbar"><button type="button" class="xmapback" data-act="mapClose">${SVG('<path d="M19 12H5M11 6l-6 6 6 6"/>', 22)}<span>Back</span></button><p>FGEHA's official layout plan. Tap a plot.</p>
      <form class="mapsearch" id="searchForm" role="search"><label><span class="sr">Block</span><select id="qb">${ACTIVE.map((b) => `<option value="${b}"${b === at ? " selected" : ""}>Block ${b}</option>`).join("")}</select></label><label class="grow"><span class="sr">Plot number</span><input id="q" type="text" inputmode="numeric" enterkeyhint="search" placeholder="Plot number" autocomplete="off"></label><button class="btn gold">Find</button></form></div>
  </div>`;
}
let before = null; // the button that opened the plan: the focus goes back to it
let pushed = false, from = [0, 0]; // the plan has its own step in the history, so the Back button of a phone closes it
const hold = () => { if (innerWidth === from[0] && Math.abs(scrollY - from[1]) > 1) scrollTo({ top: from[1], behavior: "instant" }); }; // a step back makes some browsers go to the start of the section
export async function openMap(b, pt, plot) {
  if (S.mapOpen) return;
  if (!G.geo) { // still loading: it opens as soon as it is there
    if (S.bootErr) return toast(S.bootErr, "err");
    waiting = b === "all" ? "plan" : "plan-" + b.toLowerCase(); return toast("The plan is loading. It opens in a moment.");
  }
  if (b !== "all" && !G.geo.blocks[b]) return;
  from = [innerWidth, scrollY];
  if (!/^#plan/.test(location.hash)) { history.pushState({ plan: 1 }, ""); pushed = true; }
  const vb = mapView(b, pt); before = document.activeElement;
  S.mapOpen = b; S.planZoom = b; S.sitePlot = null; S.findBlock = b === "all" ? null : b; S.vb.site = vb;
  document.body.classList.add("mapmode"); // the page fades away and does not scroll
  renderLayer();
  await flyIn(vb);
  const layer = document.querySelector(".xmaplayer");
  if (!layer || S.mapOpen !== b) return;
  layer.classList.add("in");
  if (plot) { siteFocus(plot); blinkPlot(plot); }
  await wait(360);
  if (S.mapOpen) { document.body.classList.add("mapopen"); stageAsleep(true); const k = document.querySelector(".xmapback"); if (k && !plot) k.focus({ preventScroll: true }); }
}
// draws only the plan (not the page under it)
export function renderLayer() {
  const site = document.querySelector("[data-home]"); if (!site) return hooks.render();
  const old = site.querySelector(".xmaplayer"), box = document.createElement("div"); box.innerHTML = mapLayer();
  const layer = box.firstElementChild, ae = document.activeElement, keep = old && old.contains(ae) ? ae.id || (ae.dataset.act && `[data-act="${ae.dataset.act}"]`) : null;
  if (old) { if (old.classList.contains("in")) layer.classList.add("in"); old.replaceWith(layer); } else site.append(layer);
  attachMap(layer.querySelector(".mapwrap"));
  if (keep) { const e = layer.querySelector(keep.startsWith("[") ? keep : "#" + keep); if (e) e.focus({ preventScroll: true }); }
}
export async function closeMap() {
  const layer = document.querySelector(".xmaplayer"); if (!S.mapOpen || !layer || layer.dataset.closing) return;
  if (pushed) { pushed = false; history.back(); }
  layer.dataset.closing = 1; document.body.classList.remove("mapopen"); stageAsleep(false);
  const back = flyOut((S.vb.site || []).slice()); // from the view that the visitor is looking at
  layer.classList.remove("in"); await wait(300); layer.remove(); hold();
  S.mapOpen = null; S.sitePlot = null; S.planZoom = null;
  document.body.classList.remove("mapmode"); await back;
  if (/^#plan/.test(location.hash)) history.replaceState(null, "", location.pathname + location.search);
  if (before && before.isConnected && before !== document.body) before.focus({ preventScroll: true });
}
// a link in the plan ("Book a call about this plot") leaves it at once
export function leaveMap() { const step = pushed; pushed = false; S.mapOpen = null; S.planZoom = null; const l = document.querySelector(".xmaplayer"); if (l) l.remove(); document.body.classList.remove("mapopen", "mapmode"); mapModeOff(); return step; }
if (typeof window !== "undefined") addEventListener("popstate", () => { if (!S.mapOpen) return; requestAnimationFrame(hold); if (pushed) { pushed = false; closeMap(); } });
setHome({ openMap, leaveMap: () => S.mapOpen && leaveMap(), pick: (b) => { S.siteBlocks.add(b); S.siteSent = false; hooks.render(); } });
if (typeof window !== "undefined") addEventListener("keydown", (e) => {
  if (!S.mapOpen) return;
  if (e.key === "Escape") { if (S.sitePlot) { S.sitePlot = null; hooks.render(); } else closeMap(); }
  if (e.key === "Tab") { // the focus stays in the plan while it is open
    const f = [...document.querySelectorAll(".xmaplayer button,.xmaplayer a,.xmaplayer input,.xmaplayer select")]; if (!f.length) return;
    const a = document.activeElement, first = f[0], last = f[f.length - 1];
    if (!f.includes(a) || (e.shiftKey && a === first) || (!e.shiftKey && a === last)) { e.preventDefault(); (e.shiftKey ? last : first).focus(); }
  }
});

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
let waiting = null;
export function toSection(h) {
  const id = sectionOf(h);
  if (/^plan/.test(id)) { const plot = S._openPlot; S._openPlot = null; if (G.geo) openMap(plot ? plot.split("-")[0] : id.slice(5).toUpperCase() || "all", null, plot); else waiting = h; return; }
  goTo(id, false);
}
export function planReady() { if (waiting) { const h = waiting; waiting = null; toSection(h); } }

// the ad that brought the visitor (utm_source, utm_campaign ...), kept for the booking
export function adSource() {
  try {
    const ref = document.referrer ? new URL(document.referrer) : null, own = !!ref && ref.origin === location.origin;
    const q = new URLSearchParams(location.search || (own ? ref.search : "")); // from /block-a?utm_source=... : the page before had the marks of the ad
    const found = ["utm_source", "utm_medium", "utm_campaign", "utm_content", "fbclid", "gclid"].filter((k) => q.get(k)).map((k) => `${k}=${q.get(k)}`.slice(0, 60)).join("&");
    if (found) sessionStorage.setItem("wh_src", found);
    return sessionStorage.getItem("wh_src") || (own ? "page=" + ref.pathname : ref ? "referrer=" + ref.hostname : "direct");
  } catch (e) { return ""; }
}
