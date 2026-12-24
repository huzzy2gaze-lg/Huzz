// The calm outline of a block, for the live land (src/land-data.js) and for the numbered plan (src/plan.js). The points come from
// tools/blender/rims.py: x and y after each other, in plan units.
const { hypot, min, max } = Math;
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
// a list of numbers (x and y after each other) as points
export const points = (flat) => flat.reduce((a, v, i) => (i % 2 ? a[a.length - 1].push(v) : a.push([v]), a), []);
export const calmRim = (flat) => soften(points(flat), true, 14);
