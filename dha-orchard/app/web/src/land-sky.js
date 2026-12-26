// The sun goes down behind the Margalla Hills, and the moon comes up from behind them. This file says where both stand on the first screen at a
// moment of its day. The live land (src/land-life.js) and the light version (src/land-lite.js) use it, so both show the same evening.
// The first picture looks to the north-north-east. The real sun goes down farther to the left, outside of the picture. Here it goes down where the visitor can see it.
export const BOX = { w: [2400, 1000], p: [435.2, 1000] };                            // the size of the two pictures of the first screen (wide, upright), when they are 1000 high
// the edge of the hills from the left end of the picture to the right end, in half dots from its top (tools/land/skyline.py writes these lists)
export const SKYLINE = {
  w: [713,711,712,713,715,709,707,706,707,704,700,698,700,707,706,707,709,703,693,694,702,706,718,720,705,706,707,709,717,716,709,700,689,694,701,709,713,713,707,706,709,722,737,743,748,741,741,739,731,733,737,750,752,754,756,755,759,759,755,748,754,754,757,757,763,753,752,756,754,761,765,765,767,772,780,772,776,774,774,768,773,780,776,769,763,769,773,770,763,754,758,757,763,770,770,770,770,765,756,744,729,730,712,711,726,734,755,763,763,776,785,784,785,791,791,789,799,802,802,796,789,781,783,789,789,806,820,819,824,815,817,826,833,826,824,819,811,811,813,813,815,810,806,804,798,789,780,783,788,793,795,799,805,813,822,824,815,808,806,796,793],
  p: [477,473,476,476,482,485,485,485,485,485,485,485,485,486,486,487,487,487,485,482,482,485,487,485,486,485,485,486,488,488,483,484,483,484,483,484,485,486,487,487,488,488,489,490,492,495,494,491,491,492,492,492,491,490,489,487,491,496,494,491,491,487,488,485,486,488,491,489,488,487,485,483,479,479,482,480,481,485,483,486,489,485,486,486,486,486,485,482,479,476,473,468,463,466,462,457,455,455,458,464,467,470,478,484,482,481,485,489,494],
};
const SUN = [14, 23.8], MOON = [28.2, 57], STEEP = 1.5;                            // seconds of the day: the sun comes into the picture and is gone; the moon comes up and gets to its highest place. STEEP: how steep both ways are at 33.7° north
// the grey seas of the real moon: place in its face (-1 to 1, up is +), radius. From their latitude and longitude, turned so far to the left as the moon lies when it comes up over Islamabad
export const SEA = [[-0.58, 0.11, 0.31], [-0.23, 0.47, 0.19], [0.15, 0.51, 0.23], [0.22, 0.84, 0.1], [0.52, 0.58, 0.15], [0.52, 0.31, 0.1], [0.14, -0.41, 0.2], [0.02, -0.69, 0.12], [-0.41, -0.36, 0.21], [-0.75, -0.44, 0.21], [-0.5, -0.64, 0.19], [-0.24, -0.64, 0.17]];
const clamp = (v, a, b) => Math.min(b, Math.max(a, v)), smooth = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };

// the picture covers the window (like object-fit: cover): its scale and its left upper corner. side, drop: the picture stands so much more to the right, or lower
export function cover(set, w, h, side = 0, drop = 0) { const [bw, bh] = BOX[set], k = Math.max(w / bw, h / bh); return { k, x: (w - bw * k) / 2 + side, y: (h - bh * k) / 2 + drop }; }
export function ridge(set, c, x) { const l = SKYLINE[set], i = clamp(((x - c.x) / (BOX[set][0] * c.k)) * (l.length - 1), 0, l.length - 1), a = Math.floor(i), b = Math.min(a + 1, l.length - 1); return c.y + (c.k * (l[a] + (l[b] - l[a]) * (i - a))) / 2; }

// t: the moment (seconds). s: what the page knows: { set, w, h, side, drop, gap: a place between two words of the headline, there the sun goes down; end: the right end of the headline; top: so high the moon gets }
// Both come back as { x, y, r: radius, up: y of their light in the air (it stays at the edge of the hills when the disc is behind them), on: how much of it one sees, deep: 0 high in the sky, 1 at the hills } in dots of the screen
export function orbs(t, s) {
  const c = cover(s.set, s.w, s.h, s.side, s.drop), r = 11 + 0.0075 * Math.min(s.w, 2.1 * s.h), out = {};
  { const u = (t - SUN[0]) / (SUN[1] - SUN[0]), x1 = s.gap, y1 = ridge(s.set, c, x1) + r * 1.25, y0 = -1.6 * r, k = 1 - (1 - clamp(u, 0, 1)) ** 1.8;
    const y = y0 + (y1 - y0) * k, x = x1 - (y1 - y) / STEEP; out.sun = { x, y, r, up: Math.min(y, ridge(s.set, c, x)), on: u > 0 && u < 1.25 ? smooth(0, 0.12, u) * (1 - smooth(1, 1.25, u)) : 0, deep: smooth(0.45, 0.97, k), back: smooth(0.4, 0.95, k) * (1 - smooth(SUN[1] - 0.6, 29, t)) }; }
  { const u = (t - MOON[0]) / (MOON[1] - MOON[0]), free = s.w - s.end, m = Math.min(r * 0.84, Math.max(8, free / 2 - 3)), x0 = Math.min(s.end + Math.max(m + 3, Math.min(m * 1.8, free / 2)), s.w - m - 3), y0 = ridge(s.set, c, x0) + m * 1.1, y1 = Math.min(s.top, y0 - 3 * m), k = 1 - (1 - clamp(u, 0, 1)) ** 2.5;
    const y = y0 + (y1 - y0) * k, x = Math.min(x0 + (y0 - y) / STEEP, Math.max(x0, s.w - m - Math.max(5, 0.03 * s.w))); out.moon = { x, y, r: m, up: Math.min(y, ridge(s.set, c, x)), on: smooth(26.4, MOON[0], t) * (1 - smooth(55, 59.5, t)), deep: 1 - smooth(0.12, 0.6, k) }; }
  return out;
}

// The button "Night" or "Day": the way of the light from this moment to that one. The visitor wants to see the sun go down and the moon come up, so the day before it goes by fast
const PACE = [[-99, 0.06], [14, 0.33], [27, 0.25], [36, 0.15]];                      // from this second of the day on: one second of the light needs so many seconds of the visitor
export function journey(from, to, night) { // s: how long it takes. at(k): the moment of the day when so much of it is over (0 to 1)
  if (!night || from >= to) return { s: 4.6, at: (k) => from + (to - from) * smooth(0, 1, k) };
  const parts = PACE.map(([a, v], i) => [Math.max(a, from), v, i + 1 < PACE.length ? PACE[i + 1][0] : to]).map(([a, v, b]) => [a, v, Math.max(0, b - a)]), s = parts.reduce((n, [, v, d]) => n + v * d, 0);
  return { s, at: (k) => { let left = s * (1 - (1 - k) ** 1.5); for (const [a, v, d] of parts) { if (left < v * d) return a + left / v; left -= v * d; } return to; } };
}
