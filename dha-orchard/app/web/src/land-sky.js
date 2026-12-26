// The sun goes down behind the Margalla Hills, and the moon comes up from behind them. This file says where both stand on the first screen at a
// moment of its day. The live land (src/land-life.js) and the light version (src/land-lite.js) use it, so both show the same evening.
// The first picture looks to the north-north-east. The real sun goes down farther to the left, outside of the picture. Here it goes down where the visitor can see it.
export const PAINTED = { w: 640, p: 178 };                                           // here the light of the low sun is a part of the pictures of the light version (tools/land/lite.cjs): the usual gap between two words of the headline, in dots of the picture
export const BOX = { w: [2400, 1000], p: [435.2, 1000] };                            // the size of the two pictures of the first screen (wide, upright), when they are 1000 high
// the edge of the hills from the left end of the picture to the right end, in half dots from its top (tools/land/skyline.py writes these lists)
export const SKYLINE = {
  w: [713,711,712,713,715,709,707,706,707,704,700,698,700,707,706,707,709,703,693,694,702,706,718,720,705,706,707,709,717,716,709,700,689,694,701,709,713,713,707,706,709,722,737,743,748,741,741,739,731,733,737,750,752,754,756,755,759,759,755,748,754,754,757,757,763,753,752,756,754,761,765,765,767,772,780,772,776,774,774,768,773,780,776,769,763,769,773,770,763,754,758,757,763,770,770,770,770,765,756,744,729,730,712,711,726,734,755,763,763,776,785,784,785,791,791,789,799,802,802,796,789,781,783,789,789,806,820,819,824,815,817,826,833,826,824,819,811,811,813,813,815,810,806,804,798,789,780,783,788,793,795,799,805,813,822,824,815,808,806,796,793],
  p: [477,473,476,476,482,485,485,485,485,485,485,485,485,486,486,487,487,487,485,482,482,485,487,485,486,485,485,486,488,488,483,484,483,484,483,484,485,486,487,487,488,488,489,490,492,495,494,491,491,492,492,492,491,490,489,487,491,496,494,491,491,487,488,485,486,488,491,489,488,487,485,483,479,479,482,480,481,485,483,486,489,485,486,486,486,486,485,482,479,476,473,468,463,466,462,457,455,455,458,464,467,470,478,484,482,481,485,489,494],
};
// seconds of the day. The sun: comes into the picture, touches the hills, is gone. The moon: comes up, is at its highest place. ASIDE: the headline makes room for them, and in the morning it comes back
const SUN = [14, 19.7, 23.3], MOON = [30, 57], ASIDE = [14, 18, 60, 64.4], STEEP = 1.5; // STEEP: how steep both ways are at 33.7° north
// the grey seas of the real moon: place in its face (-1 to 1, up is +), radius. From their latitude and longitude, turned so far to the left as the moon lies when it comes up over Islamabad
export const SEA = [[-0.58, 0.11, 0.31], [-0.23, 0.47, 0.19], [0.15, 0.51, 0.23], [0.22, 0.84, 0.1], [0.52, 0.58, 0.15], [0.52, 0.31, 0.1], [0.14, -0.41, 0.2], [0.02, -0.69, 0.12], [-0.41, -0.36, 0.21], [-0.75, -0.44, 0.21], [-0.5, -0.64, 0.19], [-0.24, -0.64, 0.17]];
const clamp = (v, a, b) => Math.min(b, Math.max(a, v)), smooth = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };

// the picture covers the window (like object-fit: cover): its scale and its left upper corner. side, drop: the picture stands so much more to the right, or lower
export function cover(set, w, h, side = 0, drop = 0) { const [bw, bh] = BOX[set], k = Math.max(w / bw, h / bh); return { k, x: (w - bw * k) / 2 + side, y: (h - bh * k) / 2 + drop }; }
export function ridge(set, c, x) { const l = SKYLINE[set], i = clamp(((x - c.x) / (BOX[set][0] * c.k)) * (l.length - 1), 0, l.length - 1), a = Math.floor(i), b = Math.min(a + 1, l.length - 1); return c.y + (c.k * (l[a] + (l[b] - l[a]) * (i - a))) / 2; }

// In the evening the headline steps aside: it goes up and gets a little smaller. So the whole sun is free between the words and the hills when it touches them, and the moon has the sky beside the words
export const aside = (t) => smooth(ASIDE[0], ASIDE[1], t) * (1 - smooth(ASIDE[2], ASIDE[3], t));   // how far, 0 to 1
const large = (w, h) => 11.4 + 0.0113 * Math.min(w, 2.1 * h);                         // the radius that the sun has on a screen of this size. The moon is a little smaller, so it stands farther away
export const follow = (x, to, dt) => { const m = dt / (to > x ? 0.4 : 0.7); return Math.abs(to - x) <= m ? to : x + Math.sign(to - x) * m; }; // never faster than this, also when the light jumps
// s: what the page knows, in dots of the screen: { set, w, h, side, drop; x, y: the left upper corner of the headline; cap: the upper edge of its first letters; base: the line on which its last words stand; menu: the lower edge of the menu;
//   size: the size of its letters; gaps: the places between the last words; end: the right end of the words; edge: so wide the camera of a phone on its side lies over the right end of the screen; phone }
// Back comes what the evening needs: q: so large the headline is then (1: as in the day), lift: so far it goes up, gap: there the sun goes down, r: its radius, big: the radius that it wants, end: the right end of the words then, right: the end of the free sky beside them, low: the line on which the last words stand then, top: so high the moon gets
export function evening(s) {
  const c = cover(s.set, s.w, s.h, s.side, s.drop), r0 = large(s.w, s.h), want = 3.8 * r0, tall = s.base - s.cap, most = Math.max(0, s.cap - s.menu - Math.max(12, (s.phone ? 0.022 : 0.03) * s.h)), to = c.x + c.k * PAINTED[s.set], right = s.w - (s.edge || 0), slim = (right - s.x - 1.6 * r0 - 34) / (s.end - s.x), gap = s.gaps.reduce((a, b) => (Math.abs(b - to) < Math.abs(a - to) ? b : a), s.gaps.length ? 9e9 : to);
  let q = 1, at = gap, free = 0, cap = 0, low = 0; for (let n = 0; n < 2; n++) { free = ridge(s.set, c, at) - s.base; q = clamp(Math.min(1 - (want - most - free) / tall, slim), 0.78, s.phone ? 0.88 : 1); at = s.x + (gap - s.x) * q; } // slim: so large may the words be that the moon has room beside them, also on a phone on its side
  const lift = clamp(want - free - (1 - q) * tall, 0, most); cap = s.cap - lift; low = cap + tall * q;
  return { set: s.set, w: s.w, h: s.h, c, q, lift: lift - (s.cap - s.y) * (1 - q), gap: at, r: clamp((free + lift + (1 - q) * tall) / 2 - 2, 10, r0), big: r0, x: s.x, end: s.x + (s.end - s.x) * q, right, low, top: cap + 0.55 * (low - cap) }; // lift: for the left upper corner. The headline gets smaller from there, so its letters come a little closer to it
}
export const place = (s) => (s.gaps ? evening(s) : { c: cover(s.set, s.w, s.h, s.side, s.drop), q: 1, lift: 0, right: s.w, r: large(s.w, s.h), big: large(s.w, s.h), ...s }); // tests and tools say gap, end and top themselves

export const words = (s, room) => (s && room ? { q: 1 - (1 - s.q) * room, up: s.lift * room } : null);    // how large and how high the headline is when so much (room, 0 to 1) of its step is done

export const redness = (t) => smooth(19.4, 23.6, t);                                // from the touch on the sun and the sky go from gold to red, 0 to 1
// t: the moment (seconds). s: what place() gives
// The moon comes up beside the words, left of the camera of a phone on its side. Then it goes up to the right, into the free sky over the camera: so it never stands close to the last word
// High up and behind the words the sun is only a bright glare. Its edge and its warm colour come when it stands free under them (deep)
// Both come back as { x, y, r: radius, red: redness (the sun), up: y of their light in the air (it stays at the edge of the hills when the disc is behind them), on: how much of it one sees, deep: 0 high in the sky, 1 at the hills } in dots of the screen
// free: 0 while the sun is behind the words: a glare without an edge. 1: it stands free under them, and one sees its round edge. So no letter ever cuts a white disc
export function orbs(t, s) {
  const { c, r } = s, edge = (x) => ridge(s.set, c, x), out = {};
  { const [a, b, z] = SUN, e = edge(s.gap), y0 = -1.7 * r, y1 = e - r, v = (2.3 * r) / (z - b), n = clamp(t, a, 99) - a, T = b - a, v0 = (2 * (y1 - y0)) / T - v;   // it comes in fast, gets slower, and from the touch on it goes down evenly
    const y = n < T ? y0 + v0 * n - ((v0 - v) / T / 2) * n * n : y1 + v * (n - T), d = Math.max(0, y1 - y), x = s.gap - ((d / STEEP) * d) / (d + 3 * r), k = clamp((y - y0) / (y1 - y0), 0, 1), low = Math.min(s.low || y1 - 1.8 * r, y1 - 0.5 * r) - r, free = s.low ? smooth(-0.1, 0.5, (y - r - s.low) / r) : 1;
    out.sun = { x, y, r, red: redness(t), up: Math.min(y, edge(x)), on: t > a && t < z + 2.6 ? smooth(a, a + 0.9, t) * (1 - smooth(z - 0.1, z + 2.6, t)) : 0, deep: smooth(low, y1, y), free, back: smooth(0.4, 0.95, k) * (1 - smooth(z - 0.4, 29, t)) }; }
  // before it comes up, the whole disc is behind the hills, on a slope too
  { const u = (t - MOON[0]) / (MOON[1] - MOON[0]), free = s.right - s.end, m = Math.min(s.big * 0.82, Math.max(9, free / 2 - 5)), x0 = s.end + Math.max(m + 4, Math.min(m * 1.8, free * 0.5)), y0 = 1 + Math.max(...[-1, -0.75, -0.5, -0.25, 0, 0.25, 0.5, 0.75, 1].map((v) => edge(x0 + v * m) + m * Math.sqrt(1 - v * v))), y1 = Math.min(s.top, y0 - 3 * m), k = 1 - (1 - clamp(u, 0, 1)) ** 2.3;
    const y = y0 + (y1 - y0) * k, x = Math.min(x0 + (y0 - y) / STEEP, Math.max(x0, s.w - m - Math.max(10, s.x || 0.03 * s.w))); out.moon = { x, y, r: m, up: Math.min(y, edge(x)), on: smooth(MOON[0] - 2.2, MOON[0] + 0.4, t) * (1 - smooth(55, 59.5, t)), deep: 1 - smooth(0.12, 0.7, k) }; }
  return out;
}

// The button "Night" or "Day": the way of the light from this moment to that one. The visitor wants to see the sun go down and the moon come up, so the day before it goes by fast
const PACE = [[-99, 0.06], [14, 0.33], [27, 0.25], [36, 0.15]];                      // from this second of the day on: one second of the light needs so many seconds of the visitor
export function journey(from, to, night) { // s: how long it takes. at(k): the moment of the day when so much of it is over (0 to 1)
  if (!night || from >= to) return { s: 4.6, at: (k) => from + (to - from) * smooth(0, 1, k) };
  const parts = PACE.map(([a, v], i) => [Math.max(a, from), v, i + 1 < PACE.length ? PACE[i + 1][0] : to]).map(([a, v, b]) => [a, v, Math.max(0, b - a)]), s = parts.reduce((n, [, v, d]) => n + v * d, 0);
  return { s, at: (k) => { let left = s * (1 - (1 - k) ** 1.5); for (const [a, v, d] of parts) { if (left < v * d) return a + left / v; left -= v * d; } return to; } };
}
