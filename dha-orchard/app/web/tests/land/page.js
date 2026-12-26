// Test page of the live land. ?set=w|p &p=0..7 (start) &reduced=1 &nogeo=1. The object is window.land; window.G is the plan
import { makeLand } from "/src/land.js"; import { buildGeo } from "/src/geo.js";
const q = new URLSearchParams(location.search), set = q.get("set") || (innerWidth / innerHeight < 0.95 ? "p" : "w"); window.frames_ = 0; window.lost = 0;
const raw = await (await fetch("/plotdata.json")).json(); window.G = { raw, geo: buildGeo(raw, {}), world: q.has("full") ? [0, 0, 4367, 3575] : [0, 0, raw.w, raw.h] };
window.start = (more = {}) => makeLand({ canvas: document.getElementById("c"), geo: q.has("nogeo") ? null : G.geo, world: G.world, set, fine: q.has("fine"), path: ["hero", "gate", "where", "plan", "A", "B", "C", "night"], version: "t", baseUrl: "/land/", reduced: q.has("reduced"), cars: !q.has("nocars"), progress: +q.get("p") || 0, step: +q.get("step") || 0, debug: q.has("debug"), onFrame() { window.frames_++; if (window.grab) window.grab(); }, onLost() { window.lost++; }, ...more });
addEventListener("resize", () => window.land && land.resize(innerWidth, innerHeight)); if (!q.has("wait")) try { window.land = await start(); window.ready = true; } catch (e) { window.failed = e.stack || String(e); console.error(e); }
// free flight by keys on a real machine: arrows change the progress
addEventListener("keydown", (e) => { const d = { ArrowRight: 0.05, ArrowLeft: -0.05 }[e.key]; if (d) { window.pp = Math.max(0, Math.min(7, (window.pp ?? (+q.get("p") || 0)) + d)); land.set(window.pp); } });
// a copy of the canvas, taken right after a frame was drawn (later its content is gone). Resolves to a 2D canvas
window.copy = () => new Promise((ok) => { const c = document.getElementById("c"); window.grab = () => { window.grab = null; const k = document.createElement("canvas"); k.width = c.width; k.height = c.height; k.getContext("2d", { willReadFrequently: true }).drawImage(c, 0, 0); ok(k); }; land.sleep(true); land.sleep(false); });
window.png = async () => (await copy()).toDataURL("image/png");
// waits until the pictures that this progress needs are there and nothing moves
window.settle = async (names = []) => { const t = performance.now(); for (;;) { if (window.lost) throw new Error("the browser took the graphics away (too much work for this machine): run this test alone"); const l = land.stats().loaded; if (!land.busy && names.every((n) => l.includes(n))) return l; if (performance.now() - t > 45000) throw new Error("not settled: " + l + (land.busy ? " (busy)" : "")); await new Promise((r) => setTimeout(r, 50)); } };
