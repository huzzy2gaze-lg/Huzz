// What the view all around needs to know about the land (src/around.js): where each camera stands, the outline of every block, and the places with a name.
// Scene units: 1 = 337.3 m, x = north, z = east; the camera height is in the same unit. The cameras: tools/blender/views.json, part "around".   node tools/around-data.mjs  -> src/around-data.js
import { readFileSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path"; import { fileURLToPath } from "node:url";
import { planMap, rimOf, simplify } from "../src/land-data.js"; import { buildGeo } from "../src/geo.js";
const W = resolve(dirname(fileURLToPath(import.meta.url)), ".."), json = (f) => JSON.parse(readFileSync(resolve(W, f))), J = json("public/land/land.json"), raw = json("public/plotdata.json"), geo = buildGeo(raw, {}), map = planMap([0, 0, raw.w, raw.h], geo);
const around = json("tools/blender/views.json").around, r = (v, n = 3) => +v.toFixed(n), rims = {}, eyes = {};
for (const b of Object.keys(geo.blocks)) rims[b] = rimOf(J, geo, b).map((h) => simplify(h.map((p) => map.toScene(p[0] * map.s, p[1] * map.s)), 0.004).flatMap(([x, z]) => [r(x), r(z)]));
for (const k of Object.keys(around)) eyes[k] = { at: around[k].pos.map((v) => r(v)), range: around[k].round };
const out = `// Made by tools/around-data.mjs. eyes: where the cameras stand (north, height, east; 1 = 337.3 m) and how far the picture goes down and up (degrees). rims: the outline of every block, north and east after each other
export const EYES = ${JSON.stringify(eyes)};
export const RIMS = ${JSON.stringify(rims)};
`; writeFileSync(resolve(W, "src/around-data.js"), out); console.log(out.length, "characters", Object.entries(rims).map(([k, v]) => k + " " + v.map((h) => h.length / 2)).join(", "));
