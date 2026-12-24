// The pictures of the blocks from straight above: for the pages of Blocks A, B and C (tools/static-pages.js), and for a link to the plan
// (#plan-b, #plan-b-310): then the picture of the block fills the screen until the plan is there (index.html, src/site.js "openMap").
// The land is the same as on the numbered plan (public/plan-land, made by tools/blender/plan_land.py). Plots, borders and names are
// where FGEHA's plan has them (public/plotdata.json, src/plan-names.json). Nothing is moved.
// Start a dev server first (npx vite --port 5199 --strictPort), then: node tools/plan/block-pics.cjs [A B ...]
// It writes public/blocks/block-a-l.webp (names of the areas), block-a-s.webp (phones: only the blocks and the gate) and block-a-t.webp (small, no words; only A, B, C).
// It also writes src/block-views.json: the square of the plan that each picture shows, [x, y, side] in plan units.
let pw; try { pw = require("playwright"); } catch { pw = require(require("child_process").execSync("npm root -g").toString().trim() + "/playwright"); }
const fs = require("fs"), path = require("path"), { execFileSync } = require("child_process"), BASE = process.env.BASE || "http://localhost:5199", ROOT = path.join(__dirname, "../..");
const read = (f) => JSON.parse(fs.readFileSync(path.join(ROOT, f))), raw = read("public/plotdata.json"), LAND = read("src/plan-land.json"), NAMES = read("src/plan-names.json").names, J = read("public/land/land.json");
let rim = null;                                              // the calm border of a block, the same line as on the live 3D land
const GATE = [238.6, 40.8];                                  // the main gate, as in the live 3D land
const two = (n) => String(n).padStart(2, "0"), pts = (a) => a.map((q) => q.map((v) => v.toFixed(1)).join(",")).join(" "), pairs = (q) => q.reduce((o, v, i) => (i % 2 ? (o[o.length - 1].push(v), o) : (o.push([v]), o)), []);
function frame(b) { // a square around the border of the block (Block A: without its long arm to the S.T.P), with a little of its neighbours
  let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9; for (const h of rim(b)) for (const [x, y] of h) { if (b === "A" && x > 700) continue; x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
  if (b === "A") y0 = Math.min(y0, GATE[1]); const s = Math.max(x1 - x0, y1 - y0) * 1.07, cx = (x0 + x1) / 2, cy = (y0 + y1) / 2; return [cx - s / 2, cy - s / 2, s, s];
}
// the place for the letter of a neighbour: a plot in the middle of its part in the picture. A very small part gets no letter.
// free: on a phone the lower left corner stays free, there the page has its button "Open Block B on the plan" (up to 0.73 of the width on a phone with 360 px)
const middle = (b, v, room, free) => { const m = v[2] * 0.045, l = raw.plots.filter((p) => p[0] === b && p[4] > v[0] + m && p[5] > v[1] + m && p[4] < v[0] + v[2] - m && p[5] < v[1] + v[3] - m && !(free && p[4] < v[0] + v[2] * 0.79 && p[5] > v[1] + v[3] * 0.76)); if (l.length < (free ? 9 : 25)) return null; const c = [4, 5].map((i) => l.reduce((a, p) => a + p[i], 0) / l.length); const far = l.filter((p) => NAMES.every(([s, x, y]) => Math.hypot(p[4] - x, p[5] - y) > (26 + s.length * 4) * room)); return (far.length ? far : l).map((p) => [p[4], p[5]]).sort((p, q) => Math.hypot(p[0] - c[0], p[1] - c[1]) - Math.hypot(q[0] - c[0], q[1] - c[1]))[0]; };
function html(b, W, set) {
  const small = set !== "l", bare = set === "t";
  const v = frame(b), k = W / v[2], u = (px) => (px / k).toFixed(2), L = LAND.levels[k * 1.05 < 1 ? 0 : 1], n = L === LAND.levels[0] ? 1 : 2, t = L.tile, z = bare ? 1.6 : small ? 1.9 : 1.75;   // z: dots of the picture for one dot on the page
  let tiles = ""; for (let j = 0; j < L.ny; j++) for (let i = 0; i < L.nx; i++) { const x = L.x + i * t, y = L.y + j * t, r = t / 512; if (L.has[j * L.nx + i] !== "1" || x > v[0] + v[2] || y > v[1] + v[3] || x + t < v[0] || y + t < v[1]) continue; tiles += `<img src="/plan-land/${n}-${two(j)}-${two(i)}.webp" style="left:${(x - r - v[0]) * k}px;top:${(y - r - v[1]) * k}px;width:${514 * r * k}px;height:${514 * r * k}px">`; }
  const [ux, uy, uw, uh] = LAND.under, under = `<img src="/plan-land/base.webp" style="left:${(ux - v[0]) * k}px;top:${(uy - v[1]) * k}px;width:${uw * k}px;height:${uh * k}px">`;
  const hull = rim(b), lines = (own) => raw.plots.filter((p) => (p[0] === b) === own).map((p) => `M${pts(pairs(p[3]))}Z`).join(""), ring = hull.map((h) => `M${pts(h)}Z`).join("");
  const text = (s, x, y, px, cls, turn) => `<text class="${cls}" x="${x}" y="${y}" font-size="${u(px * z)}" stroke-width="${u(px * z * 0.24)}" text-anchor="middle" dominant-baseline="central"${turn ? ` transform="rotate(${turn} ${x} ${y})"` : ""}>${s}</text>`;
  // few names: the three largest parks of this block and the boulevard one time. All the names stand on the numbered plan
  const within = (x, y) => hull.some((h) => h.reduce((c, [xi, yi], i) => { const [xj, yj] = h[(i || h.length) - 1]; return (yi > y) !== (yj > y) && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi ? !c : c; }, false));
  const far = ([, x, y]) => Math.hypot(x - v[0] - v[2] / 2, y - v[1] - v[3] / 2), parks = NAMES.filter(([s, x, y]) => s === "Park" && within(x, y)).sort((p, q) => q[3] - p[3]).slice(0, 3), road = NAMES.filter(([s]) => /Main Boulevard/.test(s)).sort((p, q) => far(p) - far(q))[0];
  const names = small ? "" : NAMES.filter((n) => (n[0] === "Park" ? parks.includes(n) : !/Main Boulevard/.test(n[0]) || n === road)).filter(([s, x, y, a, turn = 0]) => { const w = (s.length * 14 * z * 0.3) / k, h = w * Math.abs(Math.sin((turn * Math.PI) / 180)) + u(20) * 1, g = w * Math.cos((turn * Math.PI) / 180) + u(14) * 1; return x - g > v[0] && x + g < v[0] + v[2] && y - h > v[1] && y + h < v[1] + v[3] && !(x + g > v[0] + v[2] - u(112 * z) && y > v[1] + v[3] - u(56 * z)); }).filter(([s, x, y, a]) => (!a || (s.length * 14 * z * 0.54) / k < 1.5 * Math.sqrt(51.4 * a))).map(([s, x, y, a, turn]) => text(s, x, y, a ? 14 : 13, "nm", turn)).join("");
  const other = Object.keys(raw.blocks).filter((o) => o !== b).map((o) => [o, middle(o, v, z / k, set === "s")]).filter((q) => q[1]).map(([o, q]) => [o, ...q])
    .map(([o, x, y]) => `<circle cx="${x}" cy="${y}" r="${u(16 * z)}" fill="#06252A"/>` + text(o, x, y, 19, "bl")).join("");
  const [gx, gy] = GATE, gate = b === "A" ? `<g class="tag"><path d="M${gx} ${gy}V${gy + 1}" /><circle cx="${gx}" cy="${gy}" r="${u(5 * z)}" fill="#fff" stroke="#06252A" stroke-width="${u(1.5 * z)}"/>${tag("Main gate", gx + +u(12 * z), gy, u, z)}</g>` : "";
  const nx = v[0] + v[2] - +u(44 * z), ny = v[1] + v[3] - +u(34 * z), north = `<g transform="translate(${nx} ${ny}) rotate(2.7) scale(${u(z)})" stroke-linecap="round"><path d="M-17 0H14M7-6.5L14.5 0 7 6.5" fill="none" stroke="#06252A" stroke-opacity=".55" stroke-width="6"/><path d="M-17 0H14M7-6.5L14.5 0 7 6.5" fill="none" stroke="#fff" stroke-width="2.4"/></g>` + text("N", nx - +u(29 * z), ny, 17, "nm");   // the right side of the plan is north (2.7 degrees lower)
  return `<!doctype html><html><head><style>@font-face{font-family:Gloock;src:url(/src/fonts/gloock.woff2)}@font-face{font-family:Sans;src:url(/src/fonts/instrument-sans.woff2);font-weight:400 700}
body{margin:0;background:#3B4229;overflow:hidden}#p{position:relative;width:${W}px;height:${W}px;overflow:hidden}img{position:absolute;display:block}svg{position:absolute;inset:0;width:100%;height:100%}
text{font-family:Sans;stroke-linejoin:round;paint-order:stroke}.nm{fill:#FFEFC2;stroke:rgba(4,24,26,.74);font-weight:600}.bl{font-family:Gloock;fill:#fff;stroke:none}</style></head><body><div id="p">${under}${tiles}
<svg viewBox="${v.map((q) => q.toFixed(2)).join(" ")}"><path d="M${v[0]} ${v[1]}h${v[2]}v${v[3]}h${-v[2]}z${ring}" fill="#06191D" fill-opacity=".46" fill-rule="evenodd"/><path d="${lines(false)}" fill="none" stroke="#FFF8E4" stroke-opacity=".2" stroke-width="${u(1.1)}"/>
<path d="${lines(true)}" fill="#F0C96A" fill-opacity=".07" stroke="#FFF8E4" stroke-opacity=".66" stroke-width="${u(small ? 1 : 1.3)}"/><g fill="none" stroke-linejoin="round"><path d="${ring}" stroke="#06252A" stroke-opacity=".5" stroke-width="${u(7.5 * z)}"/><path d="${ring}" stroke="#F2A0B2" stroke-width="${u(3 * z)}"/></g>${names}${bare ? "" : other + gate + north}</svg></div></body></html>`;
}
const tag = (s, x, y, u, z) => { const w = +u((s.length * 7.9 + 18) * z), h = +u(28 * z); return `<rect x="${x}" y="${y - h / 2}" width="${w}" height="${h}" rx="${u(5 * z)}" fill="#06252A"/><text x="${x + w / 2}" y="${y}" font-size="${u(14.5 * z)}" font-weight="600" fill="#fff" text-anchor="middle" dominant-baseline="central">${s}</text>`; };
(async () => {
  const { rimOf } = await import("../../src/land-data.js"); rim = (b) => rimOf(J, null, b);
  const list = process.argv.slice(2).length ? process.argv.slice(2) : [..."ABCDEFGH"], out = path.join(ROOT, "public/blocks"), br = await pw.chromium.launch(); fs.mkdirSync(out, { recursive: true });
  fs.writeFileSync(path.join(ROOT, "src/block-views.json"), JSON.stringify(Object.fromEntries([..."ABCDEFGH"].map((b) => [b, frame(b).slice(0, 3).map((v) => +v.toFixed(2))]))) + "\n");
  for (const b of list) for (const [set, W] of [["l", 1400], ["s", 780], ["t", 320]]) {
    if (set === "t" && !"ABC".includes(b)) continue;
    const p = await (await br.newContext({ viewport: { width: W, height: W } })).newPage(); p.on("pageerror", (e) => console.log("ERR", e.message)); await p.route("**/block-pic", (r) => r.fulfill({ contentType: "text/html", body: html(b, W, set) }));
    await p.goto(BASE + "/block-pic"); await p.evaluate(async () => { await document.fonts.load("20px Gloock"); await document.fonts.load("600 20px Sans"); await Promise.all([...document.images].map((i) => i.decode())); });
    const png = path.join(require("os").tmpdir(), `block-${b}-${set}.png`), to = path.join(out, `block-${b.toLowerCase()}-${set}.webp`); await p.screenshot({ path: png });
    execFileSync("python3", ["-I", "-c", "import sys; from PIL import Image; Image.open(sys.argv[1]).convert('RGB').save(sys.argv[2], quality=int(sys.argv[3]), method=6)", png, to, set === "l" ? "74" : "72"]); fs.unlinkSync(png); console.log(to.slice(ROOT.length + 1), Math.round(fs.statSync(to).size / 1024) + " KB"); await p.close();
  }
  await br.close();
})().catch((e) => { console.error(e.message); process.exit(1); });
