// The outline of Blocks A, B and C on their pictures (public/land/shot-<block>-<w|p>.webp), for the static pages.
// It uses the same camera, plan and heights as the live 3D, so the line fits the picture.   node tools/block-outlines.mjs  -> tools/block-outlines.json
import { readFileSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path"; import { fileURLToPath } from "node:url";
import { eye, matrix, pose } from "../src/land-path.js"; import { unzip, readHeights, heightAt, planMap, outline, simplify } from "../src/land-data.js"; import { buildGeo } from "../src/geo.js";
const W = resolve(dirname(fileURLToPath(import.meta.url)), ".."), buf = (f) => { const b = readFileSync(resolve(W, f)); return b.buffer.slice(b.byteOffset, b.byteOffset + b.length); };
const J = JSON.parse(readFileSync(resolve(W, "public/land/land.json"))), raw = JSON.parse(readFileSync(resolve(W, "public/plotdata.json"))), geo = buildGeo(raw, {});
const tiles = readHeights(await unzip(buf("public/land/land.bin")), J.terrain["land.bin"], J.hq), map = planMap([0, 0, raw.w, raw.h], geo), out = {};
for (const b of ["A", "B", "C"]) for (const set of ["w", "p"]) {
  const v = J.views[`${b}-${set}`], S = set === "w" ? [2592, 1080] : [1080, 2481], m = matrix(eye(pose(v, ...S)), v.tx, v.ty, 0.05, 150);
  const pts = (x, z) => { const y = heightAt(tiles, x, z), w = m[3] * x + m[7] * y + m[11] * z + m[15]; return [((m[0] * x + m[4] * y + m[8] * z + m[12]) / w + 1) * 0.5 * S[0], (1 - (m[1] * x + m[5] * y + m[9] * z + m[13]) / w) * 0.5 * S[1], w]; };
  out[`${b}-${set}`] = geo.blocks[b].hull.map((h) => "M" + simplify(outline(h).map((p) => map.toScene(p[0] * map.s, p[1] * map.s)).map(([x, z]) => pts(x, z)).filter((q) => q[2] > 0.05), 0.9).map((q) => q[0].toFixed(0) + " " + q[1].toFixed(0)).join("L") + "Z").join("");
}
writeFileSync(resolve(W, "tools/block-outlines.json"), JSON.stringify(out)); console.log(Object.entries(out).map(([k, p]) => k + " " + p.length).join(", "));
