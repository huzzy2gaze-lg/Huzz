// The outline of Blocks A, B and C on their pictures (public/land/shot-<block>-<w|p>.webp), for the static pages. Also for the picture "where" (Park Road from the
// lake to the main gate): the outline of each block, the line of the road, its far end (it fades out there), and the places of the names in parts of the picture.
// It uses the same camera, plan and heights as the live 3D, so the line fits the picture.   node tools/block-outlines.mjs  -> tools/block-outlines.json
import { readFileSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path"; import { fileURLToPath } from "node:url";
import { eye, matrix, pose } from "../src/land-path.js"; import { unzip, readHeights, heightAt, planMap, rimOf, simplify } from "../src/land-data.js"; import { buildGeo } from "../src/geo.js"; import { soften } from "../src/rims.js";
const W = resolve(dirname(fileURLToPath(import.meta.url)), ".."), buf = (f) => { const b = readFileSync(resolve(W, f)); return b.buffer.slice(b.byteOffset, b.byteOffset + b.length); };
const J = JSON.parse(readFileSync(resolve(W, "public/land/land.json"))), raw = JSON.parse(readFileSync(resolve(W, "public/plotdata.json"))), geo = buildGeo(raw, {});
const tiles = readHeights(await unzip(buf("public/land/land.bin")), J.terrain["land.bin"], J.hq), map = planMap([0, 0, raw.w, raw.h], geo), out = {};
for (const b of ["A", "B", "C"]) for (const set of ["w", "p"]) {
  const v = J.views[`${b}-${set}`], S = set === "w" ? [2592, 1080] : [1080, 2481], m = matrix(eye(pose(v, ...S)), v.tx, v.ty, 0.05, 150);
  const pts = (x, z) => { const y = heightAt(tiles, x, z), w = m[3] * x + m[7] * y + m[11] * z + m[15]; return [((m[0] * x + m[4] * y + m[8] * z + m[12]) / w + 1) * 0.5 * S[0], (1 - (m[1] * x + m[5] * y + m[9] * z + m[13]) / w) * 0.5 * S[1], w]; };
  out[`${b}-${set}`] = rimOf(J, geo, b).map((h) => "M" + simplify(h.map((p) => map.toScene(p[0] * map.s, p[1] * map.s)).map(([x, z]) => pts(x, z)).filter((q) => q[2] > 0.05), 0.9).map((q) => q[0].toFixed(0) + " " + q[1].toFixed(0)).join("L") + "Z").join("");
}
const HILLS = { w: [71.8, 3.41, -40.8], p: [62.4, 3.29, -55.0] }, SPOTS = { "Main gate": [...J.gate.slice(0, 1), 0.03, J.gate[1]], COMSATS: [-4.35, 0.03, -4.95], "Park Road": [0.6, 0.03, -5.97], "Rawal Lake": [12.2, 0.1, -12.6] }; // the same places as in src/home.js
for (const set of ["w", "p"]) {
  const v = J.views[`where-${set}`], S = set === "w" ? [2592, 1080] : [1080, 2481], m = matrix(eye(pose(v, ...S)), v.tx, v.ty, 0.05, 150);
  const at = (x, y, z) => { const w = m[3] * x + m[7] * y + m[11] * z + m[15]; return [((m[0] * x + m[4] * y + m[8] * z + m[12]) / w + 1) * 0.5 * S[0], (1 - (m[1] * x + m[5] * y + m[9] * z + m[13]) / w) * 0.5 * S[1], w]; }, on = ([x, z]) => at(x, heightAt(tiles, x, z), z);
  const line = (l, e) => "M" + simplify(l.filter((q) => q[2] > 0.05), e).map((q) => q[0].toFixed(0) + " " + q[1].toFixed(0)).join("L"), part = (q) => [+((q[0] / S[0]) * 100).toFixed(2), +((q[1] / S[1]) * 100).toFixed(2)];
  for (const b of ["A", "B", "C"]) {
    const rim = rimOf(J, geo, b).map((h) => h.map((p) => on(map.toScene(p[0] * map.s, p[1] * map.s)))), l = geo.blocks[b].label, k = (n) => (n * 4367) / 2096.1;
    out[`${b}@where-${set}`] = rim.map((h) => line(h, 0.7) + "Z").join(""); out[`${b}@spot-${set}`] = part(on([(k(l[0]) - 2183.5) / 436.7, (k(l[1]) - 1787.5) / 436.7]));
  }
  const road = soften(J.route, false, 0.3).map(on), last = road[road.length - 1], from = road[Math.floor(road.length * 0.8)]; out[`road-${set}`] = line(road, 0.8); out[`road-end-${set}`] = [last[0], last[1], Math.hypot(last[0] - from[0], last[1] - from[1])].map(Math.round); out[`names-${set}`] = Object.fromEntries([...Object.entries(SPOTS), ["Margalla Hills", HILLS[set]]].map(([n, q]) => [n, part(at(...q))]));
}
writeFileSync(resolve(W, "tools/block-outlines.json"), JSON.stringify(out)); console.log(Object.entries(out).map(([k, p]) => k + " " + (typeof p === "string" ? p.length : JSON.stringify(p))).join("\n"));
