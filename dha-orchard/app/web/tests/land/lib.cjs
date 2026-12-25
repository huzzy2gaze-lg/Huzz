// Shared by the checks of the live land. Start a dev server first (npx vite --port 5199 --strictPort), then: node tests/land/<check>.cjs
// BASE=http://localhost:5173 changes the address. The browser draws in software: frame rates mean nothing here.
let pw; try { pw = require("playwright"); } catch { pw = require(require("child_process").execSync("npm root -g").toString().trim() + "/playwright"); }
const fs = require("fs"), BASE = process.env.BASE || "http://localhost:5199", OUT = process.env.OUT || "";
const PATH = ["hero", "gate", "where", "plan", "A", "B", "C", "night"];
exports.PATH = PATH; exports.OUT = OUT;
exports.open = async (w, h, query = "", { dpr = 1, quiet = false, step = 1 } = {}) => {
  const b = await pw.chromium.launch({ args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] });
  const p = await (await b.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: dpr })).newPage(), errors = [];
  p.on("pageerror", (e) => { errors.push(e.message); console.log("[page error]", e.message.slice(0, 700)); }); p.on("console", (m) => { const t = m.text(); if (!quiet && !/vite|GPU stall|GL Driver|favicon/.test(t)) console.log("[page]", t.slice(0, 700)); });
  await p.goto(`${BASE}/tests/land/page.html?step=${step}&${query}`); await p.waitForFunction("window.ready || window.failed", null, { timeout: 50000 });
  const f = await p.evaluate("window.failed"); if (f) { console.log("FAILED", f); await b.close(); process.exit(1); }
  return { b, p, errors, run: (code, arg) => p.evaluate(typeof code === "string" ? `(async () => { ${code} })()` : code, arg), save: async (name) => { const d = await p.evaluate("png()"); fs.writeFileSync(name, Buffer.from(d.split(",")[1], "base64")); return name; } };
};
// the names of the pictures that a progress needs
exports.need = (x, set) => [...new Set([Math.floor(x), Math.ceil(x)])].map((i) => `${PATH[i]}-${set}`).concat(["base-core", "base-near", "sky"]);
