// Reads the packed land (made by tools/blender/web_data.py) and builds the lists for the graphics card (src/land.js).
// Scene units: 1 = 337.3 m, +x north, -z west, y up; the hills are drawn 1.35 x as high.
const { cos, sin, hypot, atan2, floor, round, min, max, PI, sqrt, ceil } = Math;
export const M = 337.3143;

// ------------------------------------------------------------------------------------------------ files
export async function unzip(buf) {
  const b = new Uint8Array(buf); if (b[0] !== 0x1f || b[1] !== 0x8b) return b; // the server or the browser unpacked it already
  return new Uint8Array(await new Response(new Blob([buf]).stream().pipeThrough(new DecompressionStream("gzip"))).arrayBuffer());
}
// n whole numbers that start at number `at`: first all low bytes, then all high bytes
const word = (b, at, n, i) => ((b[at * 2 + n + i] << 24) >> 16) | b[at * 2 + i];

// tiles: from fine to coarse, each a grid of heights, stored as differences along a row
export function readHeights(raw, tiles, hq) {
  if (raw.length !== tiles.reduce((a, t) => a + t.nx * t.nz * 2, 0)) throw new Error("the height file does not match land.json");
  return tiles.map(({ k, r, nx, nz, at }) => {
    const n = nx * nz, h = new Float32Array(n);
    for (let j = 0, i = 0; j < nz; j++) for (let c = 0, s = 0; c < nx; c++, i++) { s = ((s + word(raw, at, n, i)) << 16) >> 16; h[i] = s / hq; }
    return { k, r, nx, nz, h, dx: (r[1] - r[0]) / (nx - 1), dz: (r[3] - r[2]) / (nz - 1) };
  });
}
// the height of the ground, exactly on the triangles that are drawn
export function heightAt(tiles, x, z) {
  for (const t of tiles) {
    const u = (x - t.r[0]) / t.dx, v = (z - t.r[2]) / t.dz; if (!(u >= 0 && v >= 0 && u <= t.nx - 1 && v <= t.nz - 1)) continue;
    const i = min(floor(u), t.nx - 2), j = min(floor(v), t.nz - 2), a = u - i, b = v - j, o = j * t.nx + i, h = t.h, B = h[o + 1], C = h[o + t.nx];
    return a + b <= 1 ? h[o] + (B - h[o]) * a + (C - h[o]) * b : h[o + t.nx + 1] * (a + b - 1) + C * (1 - a) + B * (1 - b);
  }
  return 0;
}
// one mesh for all tiles: x, y, z (float) and the normal (4 signed bytes) = 16 bytes a corner. No ground where a finer tile covers it.
export function terrainMesh(tiles) {
  const total = tiles.reduce((a, t) => a + t.nx * t.nz, 0), buf = new ArrayBuffer(total * 16), f = new Float32Array(buf), q = new Int8Array(buf), ix = new Uint32Array(tiles.reduce((a, t) => a + (t.nx - 1) * (t.nz - 1) * 6, 0));
  let v = 0, n = 0;
  tiles.forEach((t, k) => {
    const { nx, nz, h, r, dx, dz } = t, fine = k ? tiles[k - 1].r : null, base = v;
    for (let j = 0, i = 0; j < nz; j++) for (let c = 0; c < nx; c++, i++, v++) {
      f[v * 4] = r[0] + c * dx; f[v * 4 + 1] = h[i]; f[v * 4 + 2] = r[2] + j * dz;
      const gx = (h[i + (c < nx - 1 ? 1 : 0)] - h[i - (c ? 1 : 0)]) / (dx * (c && c < nx - 1 ? 2 : 1)), gz = (h[i + (j < nz - 1 ? nx : 0)] - h[i - (j ? nx : 0)]) / (dz * (j && j < nz - 1 ? 2 : 1)), l = 127 / sqrt(gx * gx + gz * gz + 1);
      q[v * 16 + 12] = -gx * l; q[v * 16 + 13] = l; q[v * 16 + 14] = -gz * l;
    }
    const m = 2.8 * max(dx, dz), under = (x, z) => fine && x > fine[0] + m && x < fine[1] - m && z > fine[2] + m && z < fine[3] - m;
    for (let j = 0; j < nz - 1; j++) for (let c = 0; c < nx - 1; c++) {
      const x = r[0] + c * dx, z = r[2] + j * dz; if (under(x, z) && under(x + dx, z + dz)) continue;
      const a = base + j * nx + c, b = a + 1, e = a + nx, d = e + 1; ix[n++] = a; ix[n++] = e; ix[n++] = b; ix[n++] = b; ix[n++] = e; ix[n++] = d;
    }
  });
  return { verts: buf, index: ix.slice(0, n) };
}

// ------------------------------------------------------------------------------------------------ houses: upright boxes, 24 bytes each
export function readHouses(raw, n, hq) {
  if (raw.length !== n * 14) throw new Error("the house file does not match land.json");
  const col = (c) => (i) => word(raw, c * n, n, i), x = col(0), z = col(1), y = col(2), w = col(3), d = col(4), h = col(5), a = col(6);
  let X = 0, Z = 0, Y = 0; const s = (q) => (q << 16) >> 16, buf = new ArrayBuffer((n + GATE.length) * 24), f = new Float32Array(buf), k = new Int16Array(buf), u = new Uint16Array(buf);
  const put = (i, px, py, pz, an, pw, ph, pd, kind = 0) => { f[i * 6] = px; f[i * 6 + 1] = py; f[i * 6 + 2] = pz; k[i * 12 + 6] = round(cos(an) * 32767); k[i * 12 + 7] = round(sin(an) * 32767); u[i * 12 + 8] = round(pw * 16384); u[i * 12 + 9] = round(ph * 16384); u[i * 12 + 10] = round(pd * 16384); u[i * 12 + 11] = kind; };
  for (let i = 0; i < n; i++) {
    X = s(X + x(i)); Z = s(Z + z(i)); Y = s(Y + y(i));
    put(i, X / 1024, Y / hq - 0.02, Z / 1024, ((a(i) & 65535) / 65535) * PI, (w(i) & 65535) / 16384, (h(i) & 65535) / 16384 + 0.02, (d(i) & 65535) / 16384); // the foot goes 7 m into the ground: a house never floats
  }
  // the main gate, from the same measures as the Blender model (metres: along the frame, up, across)
  const ga = atan2(-0.504, 0.864), c = cos(ga), e = sin(ga); // the frame stands across the entry road
  GATE.forEach(([x0, x1, y0, y1, z0, z1], j) => { const mx = (x0 + x1) / 2 / M, mz = (z0 + z1) / 2 / M; put(n + j, -3.862 + c * mx - e * mz, y0 / M, -3.898 + e * mx + c * mz, ga, (x1 - x0) / M, (y1 - y0) / M, (z1 - z0) / M, 65535); });
  return { data: buf, n: n + GATE.length };
}
// beam, two legs, two leaning ends, the pier in the middle
const GATE = [[-31.4, 31.4, 8.9, 10.6, -5, 5], [-30, -25, -2, 8.9, -5, 5], [25, 30, -2, 8.9, -5, 5], [-36.4, -34, -2, 8, -4, 4], [34, 36.4, -2, 8, -4, 4], [-3.2, 3.2, -2, 8.9, -2.3, 2.3]];

// a box: 5 faces (no floor), 4 corners each: corner x, y, z (-1 or 1) and the number of the face (0..3 walls, 4 roof)
export function boxMesh() {
  const v = [], ix = [];
  [[1, 0, 0], [-1, 0, 0], [0, 0, 1], [0, 0, -1], [0, 1, 0]].forEach((n, k) => {
    const a = k < 4 ? [n[2], 0, -n[0]] : [0, 0, 1], b = k < 4 ? [0, 1, 0] : [1, 0, 0]; // a x b = n: the front of the face looks outwards
    for (const [s, t] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) v.push(...[0, 1, 2].map((i) => n[i] + a[i] * s + b[i] * t), k);
    ix.push(k * 4, k * 4 + 1, k * 4 + 2, k * 4, k * 4 + 2, k * 4 + 3);
  });
  return { verts: new Int8Array(v), index: new Uint16Array(ix) };
}

// ------------------------------------------------------------------------------------------------ the plan
// plan pixels <-> scene. The traced shapes (plotdata.json) are about 2096 units wide. The page may count in these units
// or in the pixels of the full plan (4367 wide): both work, `s` turns a traced unit into a unit of the page.
export function planMap(world, geo) {
  const [x0, y0, w, h] = world, k = 10 / w; let s = 1;
  if (geo) { const far = max(...Object.values(geo.blocks).map((b) => b.bbox[2])); if (far < w * 0.6) s = 4367 / 2096.1; }
  return { k, s, toScene: (px, py) => [(px - x0 - w / 2) * k, (py - y0 - h / 2) * k], toPlan: (x, z) => [x / k + x0 + w / 2, z / k + y0 + h / 2], rect: [x0, y0, x0 + w, y0 + h] };
}
export const inside = (poly, x, y) => { let c = false; for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) { const a = poly[i], b = poly[j]; if (a[1] > y !== b[1] > y && x < ((b[0] - a[0]) * (y - a[1])) / (b[1] - a[1]) + a[0]) c = !c; } return c; };

// every edge of a plot once. Two neighbours were traced about 1 unit apart: corners closer than 2.3 units become one point,
// and an edge is cut where the corner of another plot lies on it.
export function plotEdges(geo, letters) {
  const X = [], Y = [], N = [], cell = new Map(), key = (i, j) => i * 4096 + j, C = 6;
  const point = (x, y) => {
    const ci = floor(x / C), cj = floor(y / C); let best = -1, bd = 2.3;
    for (let i = ci - 1; i <= ci + 1; i++) for (let j = cj - 1; j <= cj + 1; j++) for (const p of cell.get(key(i, j)) || []) { const d = hypot(X[p] - x, Y[p] - y); if (d < bd) { bd = d; best = p; } }
    if (best >= 0) { const n = ++N[best]; X[best] += (x - X[best]) / n; Y[best] += (y - Y[best]) / n; return best; }
    const id = X.push(x) - 1; Y.push(y); N.push(1); const k = key(ci, cj); (cell.get(k) || cell.set(k, []).get(k)).push(id); return id;
  };
  const list = [];
  letters.forEach((b, bi) => { for (const p of geo.blocks[b].plots) { const id = p.pts.map((q) => point(q[0], q[1])); id.forEach((a, j) => { const c = id[(j + 1) % id.length]; if (a !== c) list.push([a, c, bi]); }); } });
  const seen = new Map(), out = [], add = (a, b, bi) => { const k = a < b ? a * 65536 + b : b * 65536 + a; if (seen.has(k)) return; seen.set(k, 1); out.push([X[a], Y[a], X[b], Y[b], bi]); };
  for (const [a, b, bi] of list) {
    const dx = X[b] - X[a], dy = Y[b] - Y[a], L = hypot(dx, dy), on = [];
    for (let i = floor((min(X[a], X[b]) - 3) / C); i <= floor((max(X[a], X[b]) + 3) / C); i++) for (let j = floor((min(Y[a], Y[b]) - 3) / C); j <= floor((max(Y[a], Y[b]) + 3) / C); j++)
      for (const p of cell.get(key(i, j)) || []) { if (p === a || p === b) continue; const t = ((X[p] - X[a]) * dx + (Y[p] - Y[a]) * dy) / (L * L), d = Math.abs((X[p] - X[a]) * dy - (Y[p] - Y[a]) * dx) / L; if (t > 0 && t < 1 && d < 1.9) on.push([t, p]); }
    let q = a; for (const [, p] of on.sort((m, n) => m[0] - n[0])) { add(q, p, bi); q = p; } add(q, b, bi);
  }
  return out;
}
// lines that follow the ground: x0, y0, z0, x1, y1, z1, block (7 floats). Long edges are cut into short pieces.
export function lineBuffer(edges, map, ground) {
  const v = [];
  for (const [ax, ay, bx, by, b] of edges) {
    const p = map.toScene(ax * map.s, ay * map.s), q = map.toScene(bx * map.s, by * map.s), n = max(1, ceil(hypot(q[0] - p[0], q[1] - p[1]) / 0.1));
    let x = p[0], z = p[1], y = ground(x, z);
    for (let i = 1; i <= n; i++) { const x1 = p[0] + ((q[0] - p[0]) * i) / n, z1 = p[1] + ((q[1] - p[1]) * i) / n, y1 = ground(x1, z1); v.push(x, y, z, x1, y1, z1, b); x = x1; z = z1; y = y1; }
  }
  return new Float32Array(v);
}
// a ribbon along a line: for every point two corners of x, y, z, way (0..1 along the line). One point more at each end for the direction.
// closed: the last point joins the first
export function ribbon(pts, closed, ground, step = 0.05) {
  let P = pts.slice(); if (closed) P.push(P[0]);
  const Q = [P[0]]; for (let i = 1; i < P.length; i++) { const a = P[i - 1], b = P[i], n = max(1, ceil(hypot(b[0] - a[0], b[1] - a[1]) / step)); for (let j = 1; j <= n; j++) Q.push([a[0] + ((b[0] - a[0]) * j) / n, a[1] + ((b[1] - a[1]) * j) / n]); }
  const way = [0]; for (let i = 1; i < Q.length; i++) way.push(way[i - 1] + hypot(Q[i][0] - Q[i - 1][0], Q[i][1] - Q[i - 1][1]));
  const L = way[way.length - 1], m = Q.length, first = closed ? Q[m - 2] : [2 * Q[0][0] - Q[1][0], 2 * Q[0][1] - Q[1][1]], last = closed ? Q[1] : [2 * Q[m - 1][0] - Q[m - 2][0], 2 * Q[m - 1][1] - Q[m - 2][1]];
  const out = new Float32Array((m + 2) * 8), put = (i, p, s) => { const y = ground(p[0], p[1]); for (let k = 0; k < 2; k++) { const o = i * 8 + k * 4; out[o] = p[0]; out[o + 1] = y; out[o + 2] = p[1]; out[o + 3] = s; } };
  put(0, first, 0); Q.forEach((p, i) => put(i + 1, p, way[i] / L)); put(m + 1, last, 1); return { data: out, n: m, length: L };
}
// removes the small steps of the traced outline
export function simplify(P, tol) {
  if (P.length < 4) return P; const keep = new Uint8Array(P.length), st = [[0, P.length - 1]]; keep[0] = keep[P.length - 1] = 1;
  while (st.length) { const [a, b] = st.pop(), dx = P[b][0] - P[a][0], dy = P[b][1] - P[a][1], L = hypot(dx, dy) || 1e-9; let m = 0, k = -1; for (let i = a + 1; i < b; i++) { const d = L < 1e-6 ? hypot(P[i][0] - P[a][0], P[i][1] - P[a][1]) : Math.abs((P[i][0] - P[a][0]) * dy - (P[i][1] - P[a][1]) * dx) / L; if (d > m) { m = d; k = i; } } if (m > tol) { keep[k] = 1; st.push([a, k], [k, b]); } }
  return P.filter((_, i) => keep[i]);
}
export function outline(poly, tol = 2.2) { // the traced border of a block as a calm line. Closed: cut at two far points, so that no corner is lost
  let b = 0, d = -1; poly.forEach((p, i) => { const q = hypot(p[0] - poly[0][0], p[1] - poly[0][1]); if (q > d) { d = q; b = i; } });
  if (hypot(poly[0][0] - poly[poly.length - 1][0], poly[0][1] - poly[poly.length - 1][1]) < 1e-6) poly = poly.slice(0, -1);
  return soften(simplify(poly.slice(0, b + 1), tol).concat(simplify(poly.slice(b).concat([poly[0]]), tol).slice(1, -1)), true, 7);
}
// the border of a block for the eye: the calm line made once for the land (land.json, tools/blender/rims.py), or the traced one
export const rimOf = (J, geo, b) => (J.rims && J.rims[b] ? J.rims[b].map((f) => soften(f.reduce((a, v, i) => (i % 2 ? a[a.length - 1].push(v) : a.push([v]), a), []), true, 14)) : geo.blocks[b].hull.map((h) => outline(h)));
// round corners (radius about r): points closer than r / 3 become one, thin needles go away
export function soften(P, closed, r) {
  const Q = P.slice(), len = (a, b) => hypot(b[0] - a[0], b[1] - a[1]), at = (i) => Q[(i + Q.length) % Q.length];
  for (let i = 1; i < Q.length && Q.length > 4; ) { const a = Q[i - 1], b = Q[i]; if (len(a, b) < r / 3) Q.splice(i - 1, 2, [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]); else i++; }
  for (let i = 0; closed && i < Q.length && Q.length > 6; ) { const a = at(i - 1), b = Q[i], c = at(i + 1), u = len(a, b), v = len(b, c); if (((a[0] - b[0]) * (c[0] - b[0]) + (a[1] - b[1]) * (c[1] - b[1])) / (u * v) > 0.86 && min(u, v) < r * 9) { Q.splice(i, 1); i = max(0, i - 1); } else i++; }
  const out = closed ? [] : [Q[0]];
  for (let i = closed ? 0 : 1; i < Q.length - (closed ? 0 : 1); i++) {
    const a = at(i - 1), b = Q[i], c = at(i + 1), u = len(a, b), v = len(b, c), k = min(r, u * 0.48, v * 0.48), s = [b[0] + ((a[0] - b[0]) / u) * k, b[1] + ((a[1] - b[1]) / u) * k], e = [b[0] + ((c[0] - b[0]) / v) * k, b[1] + ((c[1] - b[1]) / v) * k];
    for (let j = 0; j <= 4; j++) { const t = j / 4, m = 1 - t; out.push([m * m * s[0] + 2 * m * t * b[0] + t * t * e[0], m * m * s[1] + 2 * m * t * b[1] + t * t * e[1]]); }
  }
  if (!closed) out.push(Q[Q.length - 1]); return out;
}
// where each block lies: three pictures under each other, one block in each colour channel (soft edges, read by the shader)
export function blockMask(geo, letters, map, width = 1024) {
  const [x0, y0, x1, y1] = map.rect, k = width / (x1 - x0), h = round((y1 - y0) * k), c = document.createElement("canvas"); c.width = width; c.height = h * 3;
  const g = c.getContext("2d", { alpha: false }); g.fillStyle = "#000"; g.fillRect(0, 0, width, h * 3); g.globalCompositeOperation = "lighter"; g.filter = "none";
  letters.slice(0, 9).forEach((b, i) => { g.fillStyle = ["#f00", "#0f0", "#00f"][i % 3]; g.beginPath(); for (const p of geo.blocks[b].hull) p.forEach((q, j) => g[j ? "lineTo" : "moveTo"]((q[0] * map.s - x0) * k, (q[1] * map.s - y0) * k + floor(i / 3) * h)); g.fill("nonzero"); });
  return c;
}
