// App start, data loading, live updates, screen drawing and user input: the website and the sales system (src/team.js).
import "./base.css";
import { S, G, hooks, $, esc, num, iso, isAdmin, can, toast, notice, totals, nameOf, dealsFor, dstr } from "./core.js";
import { buildGeo } from "./geo.js";
import { createApi, bookPlain, TABLES } from "./api/index.js";
import { go, focusPlot, blinkPlot, fromHash, attachMap, resetLift, setHash } from "./map.js";
import { logo } from "./brand/logo.js";

import { renderHome, unmountHome, geoReady, keepPlace, placeOf, stepOver } from "./home.js";
import { waHref } from "./home-view.js";
import { bookSummary } from "./book-options.js";
import { sitePage, siteModel, isPlace, hashNow, sitePageFor, sectionOf, isHome, toSection, planReady, planFailed, closeMap, renderLayer, leaveMap, findPlot, adSource, plotNo } from "./site.js";
import { planPicture } from "./plan.js";

let T = null; // the sales system: loaded when a team member signs in
const A = new Proxy({}, { get: (_, k) => T.actions[k] }); // its actions: A.setPrice(...), A.saveClient(...)
const loadTeam = async () => { if (!T) T = await import("./team.js"); };

hooks.go = go;
hooks.focusPlot = focusPlot;
hooks.render = render;
hooks.refresh = () => refresh(S.me ? TABLES : ["site_settings", "leads"]);
hooks.mapClose = () => closeMap();

// ---------------------------------------------------------------- data
const norm = {
  plots: (r) => ({ ...r, price: num(r.price), tags: r.tags || [], updated_at: iso(r.updated_at), created_at: iso(r.created_at) }),
  deals: (r) => {
    const o = { ...r, sale_price: num(r.sale_price), token_amount: num(r.token_amount), created_at: iso(r.created_at), updated_at: iso(r.updated_at) };
    for (const k of ["agreement_on", "transfer_deadline", "ndc_submitted_on", "ndc_expected", "ndc_approved_on", "transfer_on", "allotment_expected", "allotment_received"]) o[k] = dstr(r[k]) || null;
    return o;
  },
  documents: (r) => ({ ...r, size_bytes: num(r.size_bytes), created_at: iso(r.created_at) }),
  download_requests: (r) => ({ ...r, created_at: iso(r.created_at), decided_at: iso(r.decided_at), used_at: iso(r.used_at) }),
  events: (r) => ({ ...r, on_date: dstr(r.on_date), at_time: r.at_time ? String(r.at_time).slice(0, 5) : null, created_at: iso(r.created_at) }),
  requests: (r) => ({ ...r, sale_price: num(r.sale_price), token_amount: num(r.token_amount), created_at: iso(r.created_at), decided_at: iso(r.decided_at), transfer_deadline: iso(r.transfer_deadline) }),
  activity: (r) => ({ ...r, id: Number(r.id), at: iso(r.at) }),
  clients: (r) => ({ ...r, created_at: iso(r.created_at), updated_at: iso(r.updated_at) }),
};

async function loadTable(t) {
  const api = S.api;
  if (t === "members" && !isAdmin()) { S.members = []; return; }
  if (!S.me && !["site_settings", "leads"].includes(t)) return; // the public and clients read only the website data
  if (t === "activity") {
    const rows = (await api.select("activity", { order: { col: "id", asc: false }, limit: 80 })).map(norm.activity);
    announce(rows);
    S.activity = rows;
    return;
  }
  const rows = await api.select(t);
  switch (t) {
    case "plots": {
      const m = {};
      for (const r of rows) if (G.geo.plots[r.id]) m[r.id] = norm.plots(r);
      S.plots = m;
      break;
    }
    case "plot_fixes": {
      const f = {};
      for (const r of rows) f[r.key] = { n: r.n, size: r.size };
      S.fixes = f;
      const curKey = S.plot && G.geo.plots[S.plot] ? G.geo.plots[S.plot].key : null;
      G.geo = buildGeo(G.raw, f);
      const want = S._goAfterFix ? S._goAfterFix.key : curKey;
      S._goAfterFix = null;
      if (want && G.geo.byKey[want] && G.geo.byKey[want].id !== S.plot && S.tab === "map" && S.view === "block") S.plot = G.geo.byKey[want].id;
      break;
    }
    case "people": S.people = Object.fromEntries(rows.map((r) => [r.id, r])); break;
    case "plot_demand": S.demand = Object.fromEntries(rows.map((r) => [r.plot_id, Number(r.interested)])); break;
    case "clients": S.clients = Object.fromEntries(rows.map((r) => [r.id, norm.clients(r)])); break;
    case "deals": S.deals = rows.map(norm.deals); break;
    case "requests": S.requests = rows.map(norm.requests); break;
    case "members": S.members = rows; break;
    case "documents": S.documents = rows.map(norm.documents); break;
    case "events": S.events = rows.map(norm.events); break;
    case "download_requests": S.downloadRequests = rows.map(norm.download_requests); break;
    case "site_settings": S.site = Object.fromEntries(rows.map((r) => [r.key, r.value])); break;
    case "leads": { const l = rows.map((r) => ({ ...r, created_at: iso(r.created_at), assigned_at: iso(r.assigned_at) })); if (S.me) S.leads = l; else S.myLeads = l; break; }
    case "listing_owners": S.owners = Object.fromEntries(rows.map((r) => [r.plot_id, { ...r, owner_demand: num(r.owner_demand) }])); break;
  }
}

// changes by other people show as notices at the top; admins also get a browser alert for new requests
function announce(rows) {
  const last = S._lastAct;
  const top = rows.length ? rows[0].id : 0;
  S._lastAct = Math.max(last || 0, top);
  if (last == null) return; // first load: no notices for old changes
  const fresh = rows.filter((r) => r.id > last && r.actor !== (S.me && S.me.id)).reverse();
  const groups = {};
  fresh.forEach((r) => (groups[r.kind] = groups[r.kind] || []).push(r));
  for (const k in groups) {
    const g = groups[k];
    const cls = (r) => (/sold/.test(r.body) ? "sold" : /pre-booked/.test(r.body) ? "prebooked" : /available/.test(r.body) ? "available" : "");
    if (g.length <= 3) g.forEach((r) => notice(esc(r.body) + ` · <span class="by">${esc(nameOf(r.actor))}</span>`, cls(r), r.plot_id));
    else notice(`<b>${g.length} changes</b>: ${g.slice(0, 5).map((r) => esc(r.plot_id || r.body)).join(", ")}${g.length > 5 ? "…" : ""} · ${esc(nameOf(g[0].actor))}`, cls(g[0]), null);
  }
  if (isAdmin() && "Notification" in window && Notification.permission === "granted" && document.hidden) {
    for (const r of fresh) if (r.kind === "request") try { new Notification("Orchard Sales: approval needed", { body: r.body, tag: "req-" + r.id }); } catch (e) {}
  }
}

// several refresh calls close together become one load; every caller waits for that load
let pending = new Set(), timer = null, running = null, waiters = [];
function refresh(tables) {
  tables.forEach((t) => pending.add(t));
  clearTimeout(timer);
  return new Promise((res) => {
    waiters.push(res);
    timer = setTimeout(async () => {
      if (running) await running;
      const list = [...pending];
      const done = waiters;
      pending = new Set();
      waiters = [];
      running = (async () => {
        try {
          if (list.includes("members")) { const me = await S.api.rpc("me"); if (!me) return startSession(); S.me = me; }
          if (list.includes("plot_fixes")) await loadTable("plot_fixes");
          await Promise.all(list.filter((t) => t !== "plot_fixes").map(loadTable));
          S.loaded = true;
        } catch (e) { console.warn(e); }
      })();
      await running;
      running = null;
      render();
      done.forEach((f) => f());
    }, 60);
  });
}
const DEPS = { deals: ["deals", "plot_demand"], members: ["members", "people"] };

// a quick visitor can send the form before the connection is there: the form waits for it. On the live website it waits 3 seconds, then the request goes without it (src/api/index.js)
let apiReady; const connected = new Promise((res) => { apiReady = res; });
// the request does not arrive, or the network is slow: the visitor can send the same details on WhatsApp, so no one is lost
function bookHelp(text, a, at) {
  const m = siteModel(), msg = [["Name", a.p_name], ["Phone", a.p_phone], ["Block", a.p_blocks.join(", ")], ["Plot", a.p_plot_id], ["Best time to call", a.p_best_time], ["Details", a.p_message]].filter((r) => r[1]).map((r) => r.join(": "));
  S.bookHelp = { text, at, link: waHref(m.whatsapp || m.phone, m.company, ["please call me.", ...msg].join("\n")) }; render();
  const o = document.querySelector(".oops"); if (o) o.scrollIntoView({ block: "nearest" });
}
let unsub = null;
async function startSession() {
  if (unsub) { unsub(); unsub = null; }
  const user = await S.api.getUser(), who = user ? user.id || user.email : null;
  const other = S._who !== undefined && S._who !== who; // another person; not only the first answer to "who is here?"
  S._who = who; S.user = user;
  S.me = null;
  S.loaded = false;
  S._lastAct = null;
  if (other) { S.draft = {}; S.sitePlot = null; S.siteSent = false; } // typed text and an open plot never carry over to the next person
  S.ui = {};
  S.salesQ = "";
  S.salesAgent = "all";
  S.plots = {}; S.clients = {}; S.deals = []; S.requests = []; S.activity = []; S.members = []; S.owners = {};
  S.documents = []; S.events = []; S.fileUrls = {}; S.calAgent = "all"; S.downloadRequests = [];
  if (T) T.closeViewer();
  S.account = null; S.myLeads = []; S.leads = [];
  if (S.user) {
    try { S.me = await S.api.rpc("me"); } catch (e) { S.bootErr = e.message; }
    if (S.me) {
      await Promise.all([loadTeam(), refresh(TABLES)]);
      unsub = S.api.subscribe((t) => refresh(t === "*" ? TABLES : DEPS[t] || [t]), (st) => { S.live = st; renderHeader(); });
    } else {
      // a client: the website account and their own enquiries
      try { S.account = await S.api.rpc("my_account"); } catch (e) { S.account = null; }
      await refresh(["site_settings", "leads"]);
    }
  } else await refresh(["site_settings"]);
  S.booting = false;
  route();
  render();
}

// the website for the public and clients; the sales system for the team
function route() {
  const h = hashNow();
  if (h === "signin" && S.user) {
    // after sign-in: the team goes to the sales system, a client to their account
    if (S.me) { S.area = "app"; setHash(""); fromHash(); return; }
    S.area = "site"; S.sitePage = "account"; setHash("account"); return;
  }
  if (isPlace(h)) { S.area = "site"; S.sitePage = sitePageFor(h); return; }
  if (!S.me) { S.area = "site"; if (!isPlace(S.sitePage)) S.sitePage = "home"; if (h && !isPlace(h)) S.sitePage = "home"; return; }
  S.area = "app";
  fromHash();
}

// ---------------------------------------------------------------- drawing
function renderHeader() {
  const bar = $("#bar");
  if (!S.me || S.area === "site") { bar.hidden = true; $("#tabs").hidden = true; return; }
  bar.hidden = false;
  const pend = S.requests.filter((r) => r.status === "pending").length + (isAdmin() ? S.downloadRequests.filter((r) => r.status === "pending").length + S.leads.filter((l) => l.status === "new").length : 0);
  const due = T.dueCount();
  const tabs = [["map", "Map"], ["sales", isAdmin() ? "Sales" : "My sales"], ["calendar", "Calendar" + (due ? ` <b class="badge">${due}</b>` : "")]];
  if (isAdmin()) tabs.push(["approvals", "Approvals" + (pend ? ` <b class="badge">${pend}</b>` : "")], ["team", "Team"]);
  else if (pend) tabs[1][1] += ` <b class="badge">${pend}</b>`;
  const nav = tabs.map(([k, l]) => `<button class="tab${S.tab === k ? " on" : ""}" data-tab="${k}">${l}</button>`).join("");
  $("#tabs").innerHTML = nav;
  $("#tabs").hidden = false;
  let crumbs = "";
  if (S.tab === "map") {
    crumbs = `<button data-nav="all">All blocks</button>`;
    if (S.block) crumbs += ` › ${S.plot ? `<button data-nav="block" data-b="${S.block}">Block ${S.block}</button>` : `<b>Block ${S.block}</b>`}`;
    if (S.plot) crumbs += ` › <b>Plot ${esc(S.plot)}</b>`;
  }
  $("#crumbs").innerHTML = crumbs;
  const t = totals();
  $("#chips").innerHTML = S.tab === "map"
    ? `<span class="chip"><i style="background:var(--avail)"></i>Available ${t.available}</span><span class="chip"><i style="background:var(--book)"></i>Pre-booked ${t.prebooked}</span><span class="chip"><i style="background:var(--sold)"></i>Sold ${t.sold + t.sold_pending}</span>`
    : "";
  const live = S.mode === "demo" ? "Demo · this browser" : S.mode === "artifact" ? "Test version · live" : S.live === "SUBSCRIBED" ? "Live" : S.live === "connecting" ? "Connecting…" : "Reconnecting…";
  $("#who").innerHTML = `<a class="webbtn" href="#home" title="Open the WH Ventures website">${logo()}<span>Website</span></a><span class="sync">${live}</span><span class="me"><span class="av sm" style="background:${S.me.color}">${esc((S.me.full_name || S.me.email)[0].toUpperCase())}</span><span class="mename">${esc(S.me.full_name || S.me.email)}<small>${S.me.role === "admin" ? "Admin" : "Sales agent"}</small></span></span>${S.mode === "artifact" ? "" : `<button class="out" data-act="${S.mode === "demo" ? "switchUser" : "signOut"}">${S.mode === "demo" ? "Switch person" : "Sign out"}</button>`}`;
}

// the fonts of the sales system (the public pages bring their own, so a visitor's browser asks nobody else for a font)
function teamFonts() {
  if (document.getElementById("teamfonts")) return;
  const l = document.createElement("link"); l.id = "teamfonts"; l.rel = "stylesheet";
  l.href = "https://fonts.googleapis.com/css2?family=Albert+Sans:wght@400;500;600;700&family=JetBrains+Mono:wght@400;500&display=swap";
  document.head.append(l);
}
// the home page shows at once, before the plan and the session are loaded; not for a signed-in team member (they go to the sales system)
const homeFirst = () => S.sitePage === "home" && !document.documentElement.classList.contains("app");
function drawHome(app) {
  app.removeAttribute("role"); document.body.dataset.tab = "site";
  renderHome(app, siteModel());
  for (const id in S.draft) { const el = document.getElementById(id); if (el && "value" in el && el.value !== S.draft[id]) el.value = S.draft[id]; }
}

const START = `<div class="bootscreen"><div class="bootlogo">${logo()}</div><span>One moment</span></div>`;
function render() {
  const app = $("#app");
  if ((S.booting || !G.geo) && homeFirst()) {
    if (S.mapOpen && G.geo && document.querySelector(".xmaplayer")) return renderLayer(); // a quick visitor opened the plan before the session is ready
    return drawHome(app);
  }
  if (S.booting || !G.geo) {
    app.innerHTML = S.bootErr ? START.replace("One moment", esc(S.bootErr)) : START;
    return;
  }
  document.documentElement.classList.remove("app");
  const site = S.area === "site" || !S.me;
  document.title = site ? (typeof __SITE_TITLE__ === "string" ? __SITE_TITLE__ : "WH Ventures · Plots in DHA Margalla Orchard") : "Orchard Sales";
  renderHeader();
  // while the numbered plan is open over the home page, only it changes: draw only it
  if (site && S.mapOpen && isHome() && document.querySelector(".xmaplayer")) { renderLayer(); return; }
  if (site && isHome()) return drawHome(app);
  unmountHome();
  if (site) app.removeAttribute("role");
  else {
    if (!T) { app.innerHTML = START; loadTeam().then(render); return; }
    app.setAttribute("role", "main"); teamFonts();
  }
  document.body.dataset.tab = site ? "site" : S.tab;
  const ae = document.activeElement;
  const focusId = ae && ae.id && app.contains(ae) ? ae.id : null;
  const caret = focusId && ae.selectionStart != null ? [ae.selectionStart, ae.selectionEnd] : null;
  const keepScroll = [...app.querySelectorAll(".scroll,.page")].map((e) => e.scrollTop);
  resetLift();
  if (site) app.innerHTML = sitePage();
  else if (S.tab === "sales") app.innerHTML = T.salesPage();
  else if (S.tab === "calendar") app.innerHTML = T.calendarPage();
  else if (S.tab === "approvals" && isAdmin()) app.innerHTML = T.approvalsPage();
  else if (S.tab === "team" && isAdmin()) app.innerHTML = T.teamPage();
  else { S.tab = "map"; app.innerHTML = S.view === "block" && S.block ? T.blockView() : T.allView(); }
  const wrap = app.querySelector(".mapwrap");
  if (wrap) attachMap(wrap);
  for (const id in S.draft) { const el = document.getElementById(id); if (el && "value" in el && el.value !== S.draft[id]) el.value = S.draft[id]; }
  syncClientPick();
  if (focusId) { const el = document.getElementById(focusId); if (el) { el.focus(); if (caret && el.setSelectionRange) try { el.setSelectionRange(caret[0], caret[1]); } catch (e) {} } }
  [...app.querySelectorAll(".scroll,.page")].forEach((e, i) => { if (keepScroll[i] != null && !S._resetScroll) e.scrollTop = keepScroll[i]; });
  S._resetScroll = false;
  fillThumbs();
  if (T) { T.refreshViewerBar(); T.calendarAfterRender(); }
  if (S._focusFind) { S._focusFind = false; const q = $("#q"); if (q) q.focus(); }
}
// photos of documents: the address of each file is asked once, then kept
function fillThumbs() {
  for (const b of document.querySelectorAll("[data-opendoc]")) {
    const doc = S.documents.find((x) => x.id === b.dataset.opendoc);
    if (!doc || !doc.mime.startsWith("image/") || S.fileUrls[doc.path]) continue;
    S.fileUrls[doc.path] = "";
    S.api.fileUrl(doc.path).then((u) => {
      S.fileUrls[doc.path] = u;
      document.querySelectorAll(`[data-opendoc="${doc.id}"] .thumbimg`).forEach((el) => { el.style.backgroundImage = `url("${u}")`; el.classList.add("on"); });
    }).catch(() => { delete S.fileUrls[doc.path]; });
  }
}
function syncClientPick() {
  const pick = $("#cpick"), box = $("#newClientFields");
  if (pick && box) box.hidden = !!pick.value;
}

function setTab(t) {
  S.tab = t;
  if (t === "calendar") S._calJump = true;
  S.ui = {};
  S._resetScroll = true;
  if (t === "map") setHash(S.plot ? "plot-" + S.plot : S.block ? "block-" + S.block : "");
  else setHash(t);
  render();
  window.scrollTo(0, 0);
}
window.addEventListener("hashchange", () => {
  if (S._hashLock) { S._hashLock = false; return; }
  const h = hashNow();
  if (isPlace(h) || !S.me) {
    const here = S.area === "site" && isHome();
    if (S.mapOpen) leaveMap(); // a link from the plan (for example "Book a call") leaves it
    S.area = "site"; S.sitePage = isPlace(h) ? sitePageFor(h) : "home"; S.ui = {};
    render();
    const was = placeOf(history.state); if (!isHome()) window.scrollTo(0, 0); else if (here && !/^plan/.test(sectionOf(h)) && was != null) window.scrollTo({ top: was, behavior: "instant" }); // Back: to the same place, not to the start of its section (keepPlace in src/home.js). A link to the plan opens the plan again
    else if (h || !here) toSection(isPlace(h) ? h : "home"); // an address without a section and without a kept place: the browser keeps the place itself
    return;
  }
  S.area = "app"; fromHash();
});

// ---------------------------------------------------------------- input
const val = (id) => { const el = document.getElementById(id); return el ? el.value : ""; };
const clearDraft = (...ids) => ids.forEach((k) => delete S.draft[k]);
const ui = (patch) => { Object.assign(S.ui, patch); render(); };
const focusSoon = (id) => setTimeout(() => { const i = document.getElementById(id); if (i) { i.focus(); if (i.select) i.select(); } });
const selIds = () => [...S.sel].filter((id) => G.geo.plots[id] && G.geo.plots[id].num != null);

document.addEventListener("toggle", (e) => { if (e.target.classList?.contains("bkmore")) S.bookMore = e.target.open; }, true); // the optional questions stay open after a tap on a chip
document.addEventListener("click", async (e) => {
  const t = e.target.closest("button,[data-agent],[data-calslot],a[data-act],a[data-siteplot]");
  if (!t || t.closest("svg")) return;
  const d = t.dataset;
  if (d.mapopen && !isHome()) { location.hash = "plan"; return; } // on the home page src/home.js opens the plan
  if (d.tab) return setTab(d.tab);
  if (d.nav === "all") return go("all");
  if (d.nav === "block") return go("block", d.b);
  if (d.open) return go("block", d.open);
  if (d.plot) { S.ui = {}; return focusPlot(d.plot); }
  if (d.demo) return S.api.signIn(d.demo);
  if (d.size) { S.size = d.size; return render(); }
  if (d.show) { S.show = d.show; return render(); }
  if (d.sf) { S.statusFilter = d.sf; return render(); }
  if (d.status) return A.setStatus([S.plot], d.status);
  if (d.asize) return ui({ addSize: d.asize });
  if (d.akind) return ui({ addKind: d.akind });
  if (d.esize) { S.ui.editSize = false; return A.setSize([S.plot], d.esize); }
  if (d.unsel) { S.sel.delete(d.unsel); return render(); }
  if (d.bstatus) return A.setStatus(selIds().filter((id) => S.plots[id]), d.bstatus);
  if (d.bsize) return A.setSize(selIds(), d.bsize);
  if (d.btag) { const ids = selIds().filter((id) => S.plots[id]); const all = ids.every((id) => S.plots[id].tags.includes(d.btag)); return A.setTag(ids, d.btag, !all); }
  if (d.tag) return A.setTag([S.plot], d.tag, !S.plots[S.plot].tags.includes(d.tag));
  if (d.prebook) return A.requestPrebook(d.prebook);
  if (d.sale) { ui({ saleFor: d.sale, dropFor: null }); return focusSoon("sp"); }
  if (d.drop) { ui({ dropFor: d.drop, saleFor: null }); return focusSoon("dr"); }
  if (d.again) { const x = S.deals.find((y) => y.id === d.again); return x && A.addInterest(x.client_id, x.plot_id, ""); }
  if (d.cancelreq) return A.cancelRequest(d.cancelreq);
  if (d.approve) return A.decide(d.approve, true, null);
  if (d.reject) { ui({ rejectFor: d.reject }); return focusSoon("rr"); }
  if (d.editclient) return ui({ clientEdit: d.editclient });
  if (d.askdel) return ui({ delClient: d.askdel });
  if (d.delclient) { S.ui.delClient = null; return A.deleteClient(d.delclient); }
  if (d.agent) { S.salesAgent = S.salesAgent === d.agent ? "all" : d.agent; return render(); }
  if (d.editmember) return ui({ memberEdit: d.editmember, memberRole: null });
  if (d.mrole) return ui({ memberRole: d.mrole });
  if (d.dealfile) { S.ui.dealOpen = S.ui.dealOpen === d.dealfile ? null : d.dealfile; S.ui.stageOpen = null; return render(); }
  if (d.opendeal) { const x = S.deals.find((y) => y.id === d.opendeal); if (x) { focusPlot(x.plot_id); S.ui.dealOpen = x.id; render(); } return; }
  if (d.stage && t.classList.contains("stephead")) { S.ui.stageOpen = d.stage; return render(); }
  if (d.setstage) { S.ui.stageOpen = d.setstage; return A.updateDeal(d.deal, d.setstage, {}); }
  if (d.opendoc) return T.openViewer(d.opendoc);
  if (d.askdeldoc) return ui({ delDoc: d.askdeldoc });
  if (d.deldoc) { S.ui.delDoc = null; return A.deleteDocument(d.deldoc); }
  if (d.calview) { S.calView = d.calview; S._calJump = true; S.ui = {}; return render(); }
  if (d.calgo) { T.calStep(d.calgo); S._calJump = true; return render(); }
  if (d.calday) { S.calDate = d.calday; S.calView = "day"; S._calJump = true; S.ui = {}; return render(); }
  if (d.calnew != null && t.tagName === "BUTTON") {
    const ev = d.calnew.startsWith("e:") ? d.calnew.slice(2) : null;
    S.ui = { eventOpen: ev ? { edit: ev } : { date: S.calDate || undefined } };
    render(); return focusSoon("ev_t");
  }
  if (d.calitem) return ui({ calItem: d.calitem, delEvent: null });
  if (d.calslot && t === e.target) { S.ui = { eventOpen: T.slotFromClick(t, e) }; render(); return focusSoon("ev_t"); }
  if (d.evdone) { const ev = S.events.find((x) => x.id === d.evdone); return ev && A.saveEvent(ev.id, { ...ev, done: !ev.done }); }
  if (d.askdelevent) return ui({ delEvent: d.askdelevent });
  if (d.delevent) { S.ui = {}; return A.deleteEvent(d.delevent); }
  if (d.dlapprove) return A.decideDownload(d.dlapprove, true);
  if (d.dlreject) return A.decideDownload(d.dlreject, false);
  if (d.siteplot) { S._openPlot = d.siteplot; return; } // the link (#plan) opens the plan at this plot
  if (d.bookans) { const [k, v] = d.bookans.split(":"); S.bookAns = { ...(S.bookAns || {}), [k]: v }; return render(); }
  if (d.togglesblock) { const b = d.togglesblock; if (S.siteBlocks.has(b)) S.siteBlocks.delete(b); else S.siteBlocks.add(b); S.siteSent = false; return render(); }
  if (d.booktime != null && t.closest("#bookForm")) { S.bookTime = d.booktime; return render(); }
  if (d.acblock) { const cur = new Set(S.ui.acInterests || (S.account && S.account.interests) || []); if (cur.has(d.acblock)) cur.delete(d.acblock); else cur.add(d.acblock); S.ui.acInterests = [...cur]; return render(); }
  if (d.saveplot) {
    const on = !((S.account && S.account.saved) || []).includes(d.saveplot);
    try { await S.api.rpc("save_plot_for_later", { p_plot_id: d.saveplot, p_on: on }); S.account = await S.api.rpc("my_account"); toast(on ? "Plot saved" : "Plot removed"); render(); } catch (err) { toast(err.message, "err"); }
    return;
  }
  if (d.assignlead) { const sel = document.getElementById("la_" + d.assignlead); return sel && sel.value ? A.assignLead(d.assignlead, sel.value) : toast("Choose an agent", "err"); }
  if (d.leadstatus) return A.updateLead(d.lead, d.leadstatus, null);
  if (d.convertlead) return A.convertLead(d.convertlead);
  if (d.toggleactive) {
    const m = S.members.find((x) => x.id === d.toggleactive);
    if (m) return A.saveMember(m.id, { email: m.email, name: m.full_name, phone: m.phone, role: m.role, active: !m.active });
  }
  switch (d.act) {
    case "signIn": try { await S.api.signIn(); } catch (err) { toast(err.message, "err"); } break;
    case "signOut": await S.api.signOut(); break;
    case "switchUser": await S.api.signOut(); break;
    case "resetDemo": await S.api.reset(); location.reload(); break;
    case "alerts": if ("Notification" in window) { await Notification.requestPermission(); render(); } break;
    case "editPrice": ui({ editPrice: true }); focusSoon("pp"); break;
    case "openAdd": ui({ addOpen: true }); focusSoon(document.getElementById("cpick") ? "cpick" : "cn"); break;
    case "cancelAdd": clearDraft("cn", "cp", "cc", "cnote", "cpick"); ui({ addOpen: false }); break;
    case "openFix": ui({ fixOpen: true }); focusSoon("fx"); break;
    case "cancelFix": clearDraft("fx"); ui({ fixOpen: false }); break;
    case "toggleMulti": S.multi = !S.multi; if (S.multi && S.plot && G.geo.plots[S.plot]) S.sel.add(S.plot); if (!S.multi) S.sel = new Set(); S.ui.bulkConfirm = false; render(); break;
    case "clearSel": S.sel = new Set(); ui({ bulkConfirm: false }); break;
    case "bulkAsk": ui({ bulkConfirm: true }); break;
    case "bulkKeep": ui({ bulkConfirm: false }); break;
    case "bulkRemove": S.ui.bulkConfirm = false; await A.removePlots(selIds().filter((id) => S.plots[id])); break;
    case "editSize": ui({ editSize: true }); break;
    case "cancelSize": ui({ editSize: false }); break;
    case "editNote": ui({ editNote: true }); focusSoon("pnote"); break;
    case "cancelNote": clearDraft("pnote"); ui({ editNote: false }); break;
    case "askRemove": ui({ confirmRemove: true }); break;
    case "cancelRemove": ui({ confirmRemove: false }); break;
    case "doRemove": S.ui.confirmRemove = false; await A.removePlots([S.plot]); break;
    case "editOwner": ui({ ownerEdit: true }); focusSoon("on"); break;
    case "cancelOwner": ui({ ownerEdit: false }); break;
    case "openRelist": ui({ relistOpen: true }); focusSoon("rp"); break;
    case "cancelRelist": ui({ relistOpen: false }); break;
    case "cancelSale": clearDraft("sp", "st", "sm", "sd", "sn"); ui({ saleFor: null }); break;
    case "cancelDrop": clearDraft("dr"); ui({ dropFor: null }); break;
    case "newClient": ui({ clientEdit: "new" }); focusSoon("ecn"); break;
    case "cancelClient": clearDraft("ecn", "ecp", "ecc", "ecnote"); ui({ clientEdit: null }); break;
    case "keepClient": ui({ delClient: null }); break;
    case "cancelReject": clearDraft("rr"); ui({ rejectFor: null }); break;
    case "newMember": ui({ memberEdit: "new", memberRole: null }); focusSoon("me_e"); break;
    case "cancelMember": ui({ memberEdit: null, memberRole: null }); break;
    case "keepDoc": ui({ delDoc: null }); break;
    case "loadInvestors": try { S.investors = (await S.api.rpc("investor_list")) || []; render(); } catch (err) { toast(err.message, "err"); } break;
    case "exportInvestors": try { await S.api.saveBlob("investor-list-" + new Date().toISOString().slice(0, 10) + ".csv", new Blob(["\ufeff" + T.investorsCsv(S.investors || [])], { type: "text/csv" })); } catch (err) { toast(err.message || "The file was not saved.", "err"); } break;
    case "mapClose": closeMap(); break;
    case "toApp": S.area = "app"; setHash(S.plot ? "plot-" + S.plot : S.block ? "block-" + S.block : ""); S._resetScroll = true; render(); break;
    case "siteAgain": S.siteSent = false; render(); break;
    case "closePlot": S.sitePlot = null; render(); break;
    case "askPlot": S.siteSent = false; if (d.block) S.siteBlocks.add(d.block); if (!S.mapOpen) render(); break;
    case "cancelEvent": clearDraft("ev_t", "ev_d", "ev_h", "ev_e", "ev_p", "ev_n"); ui({ eventOpen: null }); break;
    case "calClose": ui({ calItem: null, delEvent: null }); break;
    case "closeViewer": T.closeViewer(); break;
    case "dlAsk": case "dlNow": case "dlUse": T.viewerAction(d.act, d); break;
  }
});

document.addEventListener("input", (e) => {
  const el = e.target;
  if (!el.id || el.type === "file") return;
  S.draft[el.id] = el.value;
  if (el.id === "salesQ") { S.salesQ = el.value; render(); }
});
document.addEventListener("change", (e) => {
  const el = e.target;
  if (el.id && el.type !== "file") S.draft[el.id] = el.value;
  if (el.id === "cpick") syncClientPick();
  if (el.id === "salesAgent") { S.salesAgent = el.value; render(); }
  if (el.id === "calAgent") { S.calAgent = el.value; render(); }
  if (el.type === "file" && el.dataset.upkind) T.uploadDoc(el).then(() => refresh(["documents"]));
  if (el.dataset && el.dataset.perm) {
    const m = S.members.find((x) => x.id === el.dataset.mid);
    if (m) A.saveMember(m.id, { email: m.email, name: m.full_name, phone: m.phone, role: m.role, active: m.active, perms: { [el.dataset.perm]: el.checked } });
  }
});

document.addEventListener("submit", async (e) => {
  e.preventDefault();
  const f = e.target;
  switch (f.id) {
    case "searchForm": {
      const b = val("qb"), n = val("q").replace(/[^0-9]/g, "");
      if (S.area === "site") return findPlot(b, parseInt(n, 10) || 0);
      S.findBlock = b;
      if (!n) return toast("Type a plot number");
      const v = b + "-" + parseInt(n, 10);
      if (!G.geo.plots[v]) return toast("No plot " + v + " on the map. Check the number.", "err");
      clearDraft("q");
      if (matchMedia("(pointer:fine)").matches) S._focusFind = true;
      else if (document.activeElement) document.activeElement.blur(); // phone: close the keyboard so the map shows
      blinkPlot(v);
      return focusPlot(v);
    }
    case "enquiryForm": {
      try {
        await S.api.rpc("submit_enquiry", { p_name: val("q_name"), p_phone: val("q_phone"), p_email: val("q_email"), p_message: val("q_msg"),
          p_plot_id: val("q_plot").toUpperCase().replace(/\s+/g, "") || null, p_website: val("q_web") });
        clearDraft("q_name", "q_phone", "q_email", "q_msg", "q_plot");
        S.siteSent = true;
        if (S.user && !S.me) await refresh(["leads"]); else render();
      } catch (e) { toast(e.message || "The enquiry did not send. Try again.", "err"); }
      return;
    }
    case "emailForm": {
      try { if (!S.api) throw new Error("The connection did not load. Reload the page and try again."); await S.api.signInEmail(val("si_email")); S.ui.linkSent = true; render(); } catch (e) { toast(e.message, "err"); }
      return;
    }
    case "accountForm": {
      try {
        await S.api.rpc("save_my_account", { p_full_name: val("ac_name"), p_phone: val("ac_phone"), p_whatsapp: val("ac_wa"),
          p_interests: S.ui.acInterests || (S.account && S.account.interests) || [], p_opt_in: !!(document.getElementById("ac_optin") || {}).checked });
        S.account = await S.api.rpc("my_account"); S.ui.acInterests = null; toast("Saved"); render();
      } catch (e) { toast(e.message, "err"); }
      return;
    }
    case "bookForm": {
      if (S.bookBusy) return;
      const at = e.submitter && e.submitter.closest(".bkmore") ? "more" : "top", a = { p_name: val("bk_name").trim(), p_phone: val("bk_phone").trim(), p_whatsapp: val("bk_wa"), p_email: val("bk_email"), p_blocks: [...S.siteBlocks].sort(),
        p_best_time: S.bookTime || "", p_message: [bookSummary(S.bookAns || {}), val("bk_msg")].filter(Boolean).join(" · "), p_opt_in: !!(document.getElementById("bk_optin") || {}).checked,
        p_source: adSource(), p_plot_id: plotNo() || null, p_website: val("bk_web") };
      S.bookBusy = true; S.bookHelp = null; render();
      const slow = setTimeout(() => bookHelp("The connection is slow. You can also send your details on WhatsApp.", a, at), 9000);
      try {
        if (!S.api) await Promise.race([connected, new Promise((res) => setTimeout(res, bookPlain ? 3000 : 25000))]);
        if (S.api) await S.api.rpc("book_call", a); else if (bookPlain) await bookPlain(a); else throw new Error("fetch");
        S.siteSent = { name: a.p_name, phone: a.p_phone, time: S.bookTime, blocks: a.p_blocks };
        S.bookMore = false; S.bookAns = {}; S.bookHelp = null; S.bookBusy = false;
        clearDraft("bk_name", "bk_phone", "bk_wa", "bk_email", "bk_msg");
        if (S.user && !S.me) await refresh(["leads"]); else render();
        const f2 = document.querySelector(".formcard .sent h3"); if (f2) { f2.tabIndex = -1; f2.focus({ preventScroll: true }); f2.closest(".formcard").scrollIntoView({ block: "center" }); }
      } catch (err) { S.bookBusy = false; if (!S.siteSent) bookHelp(/fetch|network|load failed|timeout/i.test(err.message || "fetch") ? "Your request did not arrive. Try again, or send it on WhatsApp." : err.message, a, at); }
      finally { clearTimeout(slow); }
      return;
    }
    case "leadNoteForm": { const r = await A.updateLead(f.dataset.id, "contacted", val("ln_" + f.dataset.id)); if (r && r.ok) clearDraft("ln_" + f.dataset.id); return; }
    case "siteSettingsForm": {
      const v = {};
      for (const k of ["company", "phone", "whatsapp", "email", "address", "hours"]) v[k] = val("ss_" + k);
      return A.saveSiteSettings(v);
    }
    case "priceForm": S.ui.editPrice = false; clearDraft("pp"); return A.setPrice([S.plot], val("pp"));
    case "addPlotForm": {
      const p = G.geo.plots[S.plot];
      const kind = f.querySelector("[data-akind].on") ? f.querySelector("[data-akind].on").dataset.akind : can("add_plots") ? "own" : "listing";
      const size = S.ui.addSize || p.size;
      const r = await A.addPlots([S.plot], val("np"), size, kind, size === "X" ? ["Corner"] : []);
      if (r && r.ok) { clearDraft("np"); S.ui = {}; render(); }
      return;
    }
    case "addClientForm": {
      const pick = val("cpick");
      let r;
      if (pick) r = await A.addInterest(pick, S.plot, val("cnote"));
      else {
        if (!val("cn").trim()) return toast("Add the client's name", "err");
        r = await A.newClientOnPlot(S.plot, { name: val("cn"), phone: val("cp"), cnic: val("cc"), note: val("cnote") });
      }
      if (r && r.ok) { clearDraft("cn", "cp", "cc", "cnote", "cpick"); S.ui.addOpen = false; render(); }
      return;
    }
    case "fixForm": { const r = await A.saveFix(S.plot, val("fx")); if (r && r.ok) { clearDraft("fx"); S.ui.fixOpen = false; render(); } return; }
    case "bulkPriceForm": clearDraft("bp"); return A.bulkPrice(selIds(), val("bp"));
    case "noteForm": { const r = await A.setNote(S.plot, val("pnote")); if (r && r.ok) { clearDraft("pnote"); S.ui.editNote = false; render(); } return; }
    case "ownerForm": {
      const r = await A.saveOwner(S.plot, { name: val("on"), phone: val("op"), demand: val("od"), commission: val("oc"), note: val("onote") });
      if (r && r.ok) { clearDraft("on", "op", "od", "oc", "onote"); S.ui.ownerEdit = false; render(); }
      return;
    }
    case "relistForm": { const r = await A.relist(S.plot, val("rp")); if (r && r.ok) { clearDraft("rp"); S.ui.relistOpen = false; render(); } return; }
    case "saleForm": {
      const r = await A.requestSale(f.dataset.deal, { price: val("sp"), token: val("st"), mode: val("sm"), deadline: val("sd"), note: val("sn") });
      if (r && r.ok) { clearDraft("sp", "st", "sm", "sd", "sn"); S.ui.saleFor = null; render(); }
      return;
    }
    case "dropForm": { const r = await A.dropDeal(f.dataset.deal, val("dr")); if (r && r.ok) { clearDraft("dr"); S.ui.dropFor = null; render(); } return; }
    case "clientForm": {
      const r = await A.saveClient(f.dataset.id || null, { name: val("ecn"), phone: val("ecp"), cnic: val("ecc"), note: val("ecnote") });
      if (r && r.ok) { clearDraft("ecn", "ecp", "ecc", "ecnote"); S.ui.clientEdit = null; render(); }
      return;
    }
    case "rejectForm": { const r = await A.decide(f.dataset.id, false, val("rr")); if (r && r.ok) { clearDraft("rr"); S.ui.rejectFor = null; render(); } return; }
    case "dlForm": return T.sendDownloadRequest(val("dl_reason"));
    case "stageForm": {
      const fields = {};
      f.querySelectorAll("[data-f]").forEach((i) => { fields[i.dataset.f] = i.dataset.f === "token_amount" ? i.value.replace(/[^0-9]/g, "") : i.value; });
      const r = await A.updateDeal(f.dataset.deal, null, fields, "Details saved");
      if (r && r.ok) { f.querySelectorAll("[data-f]").forEach((i) => clearDraft(i.id)); render(); }
      return;
    }
    case "eventForm": {
      const old = f.dataset.edit ? S.events.find((x) => x.id === f.dataset.edit) : null;
      const r = await A.saveEvent(old ? old.id : null, { title: val("ev_t"), on_date: val("ev_d"), at_time: val("ev_h"), end_time: val("ev_e"), plot_id: val("ev_p"),
        note: val("ev_n"), deal_id: old ? old.deal_id : null, done: old ? old.done : false });
      if (r && r.ok) { clearDraft("ev_t", "ev_d", "ev_h", "ev_e", "ev_p", "ev_n"); S.ui = {}; S.calDate = val("ev_d") || S.calDate; render(); }
      return;
    }
    case "memberForm": {
      const role = S.ui.memberRole || (f.dataset.id ? (S.members.find((m) => m.id === f.dataset.id) || {}).role : "agent") || "agent";
      const perms = {};
      if (role === "agent") for (const [k] of T.PERMS) { const c = document.getElementById("mp_" + k); if (c) perms[k] = c.checked; }
      const old = S.members.find((m) => m.id === f.dataset.id);
      const r = await A.saveMember(f.dataset.id || null, { email: val("me_e"), name: val("me_n"), phone: val("me_p"), role, active: old ? old.active : true, perms });
      if (r && r.ok) { S.ui.memberEdit = null; S.ui.memberRole = null; render(); }
      return;
    }
  }
});
document.addEventListener("keydown", (e) => {
  if (!T) return;
  if (e.key === "Escape" && T && T.viewerOpen()) { T.closeViewer(); return; }
  if (e.key !== "Escape" || S.tab !== "map") return;
  if (S.plot) go("block", S.block);
  else if (S.view === "block") go("all");
});
window.addEventListener("focus", () => { if (S.me) refresh(TABLES); });
document.addEventListener("visibilitychange", () => { if (!document.hidden && S.me) refresh(TABLES); });

// ---------------------------------------------------------------- start
(async function boot() {
  const at = hashNow(), known = isPlace(at); if (known) S.sitePage = sitePageFor(at); // an unknown address shows the home page. A person who is signed in goes to the sales system: index.html hides the home page for them
  render();
  if (homeFirst() && (known || history.scrollRestoration === "manual")) { // manual: the page was loaded again while the plan or the view from the air was open (ownStep in src/home.js). Then the browser does not put the page to its place
    const plan = /^plan/.test(sectionOf(at)), was = plan ? null : placeOf(history.state); if (known) toSection(at);
    if (was != null) scrollTo({ top: was, behavior: "instant" }); // Back from a block page, or a new load of the page: the same place, not the start of its section
    else if (known && !plan) document.fonts.ready.then(() => { if (Math.abs(scrollY - S._at) < 4) toSection(at); }); S._at = scrollY; stepOver();
  }
  addEventListener("pagehide", () => { if (isHome() && S.area === "site" && !S.mapOpen) keepPlace(); });
  adSource(); // keep the ad that brought the visitor
  const conn = createApi().then((a) => { S.api = a; S.mode = a.mode; }); conn.catch(() => {}).then(() => apiReady()); // the booking form works without the plan
  // the plan: after a failure it comes again and again, with longer breaks, and at once when the network is back. After four failures the page says so
  for (let i = 1; !G.geo; i++) try {
    const r = await fetch("plotdata.json", { priority: "low" }); if (!r.ok) throw new Error("HTTP " + r.status);
    G.raw = await r.json();
    G.world = [0, 0, G.raw.w, G.raw.h];
    G.geo = buildGeo(G.raw, {}); S.bootErr = null;
    geoReady(); planReady();
    if (homeFirst()) setTimeout(planPicture, 2500); // the small picture of the whole plan, in a quiet moment
  } catch (e) {
    if (G.geo) { console.error(e); break; }
    if (i === 4) { S.bootErr = "The layout plan did not load. Check your internet connection and try again."; document.documentElement.classList.remove("toplan"); render(); planFailed(); }
    await new Promise((f) => { setTimeout(f, Math.min(1500 * i, 15000)); addEventListener("online", f, { once: true }); });
  }
  try {
    await conn;
    S.api.onSettings = () => { if (S.area === "site" && S.sitePage === "signin") render(); };
    document.body.classList.toggle("demo", S.mode === "demo");
    S.api.onAuthChange(() => startSession());
    await startSession();
  } catch (e) {
    console.error(e);
    S.bootErr = "The app could not start: " + e.message;
    render();
  }
  if (import.meta.env.PROD && (S.mode === "live" || S.mode === "public") && "serviceWorker" in navigator) navigator.serviceWorker.register("sw.js").catch(() => {});
})();

// for tests in the browser console
window.__orchard = { S, G, refresh: () => refresh(TABLES), dealsFor };
