// Cameras of the live land (src/land.js): the poses of the stills, the way between two poses, and the view from straight above.
// A camera is { look, az, el, dist, ty }: the point it looks at, its direction (azimuth 0 = north = +x, elevation, radians),
// its distance to that point, and the half tangent of the picture height. So it can never roll. low: the picture stands so far lower
// on the screen, side: so far to the right (in half heights and half widths; the camera does not turn).
const { cos, sin, hypot, atan2, asin, exp, log, min, max, PI } = Math;

export const lerp = (a, b, t) => a + (b - a) * t;
export const clamp = (v, a = 0, b = 1) => (v < a ? a : v > b ? b : v);
export const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const lerp3 = (a, b, t) => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];
const geo = (a, b, t) => exp(lerp(log(a), log(b), t));
export const turn = (a, b) => { const d = (b - a) % (2 * PI); return d > PI ? d - 2 * PI : d < -PI ? d + 2 * PI : d; }; // the short way round

// the still covers the stage like CSS object-fit: cover. Returns the half tangent of the height of the stage
export const coverTan = (v, w, h) => h / (2 * max(w / (2 * v.tx), h / (2 * v.ty)));

export function pose(v, w, h) {
  const d = v.look.map((q, i) => q - v.pos[i]), dist = hypot(...d);
  return { look: v.look.slice(), az: atan2(d[2], d[0]), el: asin(d[1] / dist), dist, ty: coverTan(v, w, h) };
}

// the way between two poses: the look point, the angles and the logarithm of the distance change evenly. That is how a
// pilot flies: the picture grows at an even rate. A long way gets a small hill in the middle.
export function between(a, b, t) {
  if (t <= 0) return a; if (t >= 1) return b;
  const c = { look: lerp3(a.look, b.look, t), az: a.az + turn(a.az, b.az) * t, el: lerp(a.el, b.el, t), dist: geo(a.dist, b.dist, t), ty: geo(a.ty, b.ty, t), low: lerp(a.low || 0, b.low || 0, t), side: lerp(a.side || 0, b.side || 0, t) };
  const pa = eye(a).pos, pb = eye(b).pos, way = hypot(pa[0] - pb[0], pa[2] - pb[2]);
  return lift(c, way * 0.035 * sin(PI * t) ** 2);
}

// moves the camera (not the look point) and keeps looking at the same point
export function shift(c, dx, dy, dz) {
  const p = eye(c).pos, d = [c.look[0] - p[0] - dx, c.look[1] - p[1] - dy, c.look[2] - p[2] - dz], dist = hypot(...d);
  return { ...c, az: atan2(d[2], d[0]), el: asin(clamp(d[1] / dist, -1, 1)), dist };
}
export const lift = (c, up) => (up ? shift(c, 0, up, 0) : c);

// straight above the plan rectangle [x, z, half width, half height] (scene units). Plan-up (-z, west) is up on the screen
export function above(r, w, h, ty = 0.24) {
  return { look: [r[0], 0, r[1]], az: -PI / 2, el: -PI / 2, dist: max(r[3] / ty, r[2] / ((ty * w) / h)), ty };
}
// from a pose to straight above. f: how far the picture has grown, t: the part of the time (0 to 1). High above the land the camera turns to the
// plan and tilts down, slowly and in the first half of the time; after that it only goes straight down. One movement after the other is easy to follow.
// The goal moves evenly over the screen: the look point goes there as fast as the picture grows, not evenly over the land
export function rise(a, b, f, t = f) {
  if (f <= 0) return a; if (f >= 1) return b;
  const dist = geo(a.dist, b.dist, f), ty = geo(a.ty, b.ty, f), A = a.dist * a.ty, B = b.dist * b.ty, p = B < A ? 1 - ((1 - f) * dist * ty) / A : (f * dist * ty) / B;
  return { look: lerp3(a.look, b.look, p), az: a.az + turn(a.az, b.az) * smooth(0, 0.54, t), el: lerp(a.el, b.el, smooth(0, 0.48, t)), dist, ty };
}
// the way to a plot, in two movements: first the camera turns, tilts down and comes over the whole block (v). There it is slow for a moment, so the eye
// sees where in the block the plot lies. Then it goes straight down to the plot (b). t: the part of the time. L: the logarithm of the size of the view
export const MID = 0.42;                                                              // at this part of the time the camera is over the block
const SLOW = 0.9, view = (c) => log(c.dist * c.ty);                                   // SLOW: so fast does the picture still grow there
export function visit(a, v, b, t) {
  if (t <= 0) return a; if (t >= 1) return b;
  const A = view(a), M = min(A, view(v)), Z = view(b), s = min(SLOW, (2 * (A - M)) / MID), n = 1 - MID, ty = geo(a.ty, b.ty, smooth(0, MID + 0.1, t)); let L, look;
  if (t < MID) { const q = t / MID, q2 = q * q, q3 = q2 * q; L = A * (2 * q3 - 3 * q2 + 1) + M * (3 * q2 - 2 * q3) - s * MID * (q3 - q2); look = lerp3(v.look, a.look, (1 - smooth(0, 0.7, q)) * exp(L - A)); }  // the block comes to the middle before the turn ends: so it stays on the screen, on phones too
  else { const q = (t - MID) / n; L = M + (Z - M) * bezier(0.42, M > Z ? min(1, (0.42 * s * n) / (M - Z)) : 0, 0.3, 1)(q); look = lerp3(b.look, v.look, (1 - smooth(0, 0.7, q)) * exp(L - M)); }
  return { look, az: a.az + turn(a.az, b.az) * smooth(0, MID + 0.05, t), el: lerp(a.el, b.el, smooth(0, MID, t)), dist: exp(L) / ty, ty };
}

// position and axes: f forward, r right, u up
export function eye(c) {
  const ce = cos(c.el), se = sin(c.el), ca = cos(c.az), sa = sin(c.az), f = [ce * ca, se, ce * sa];
  return { f, r: [-sa, 0, ca], u: [-se * ca, ce, -se * sa], pos: [c.look[0] - f[0] * c.dist, c.look[1] - f[1] * c.dist, c.look[2] - f[2] * c.dist] };
}
// view and projection in one matrix (column by column). tx, ty: half tangents of the picture
export function matrix(e, tx, ty, near, far) {
  const { r, u, f, pos } = e, dot = (a) => a[0] * pos[0] + a[1] * pos[1] + a[2] * pos[2], k = (far + near) / (far - near), q = (2 * far * near) / (far - near), R = dot(r), U = dot(u), F = dot(f);
  return new Float32Array([
    r[0] / tx, u[0] / ty, k * f[0], f[0], r[1] / tx, u[1] / ty, k * f[1], f[1], r[2] / tx, u[2] / ty, k * f[2], f[2], -R / tx, -U / ty, -k * F - q, -F,
  ]);
}

// time curves
export function bezier(x1, y1, x2, y2) { // CSS cubic-bezier(x1, y1, x2, y2)
  const b = (a, c, t) => 3 * a * t * (1 - t) ** 2 + 3 * c * t * t * (1 - t) + t ** 3;
  return (x) => {
    if (x <= 0) return 0; if (x >= 1) return 1;
    let a = 0, c = 1; for (let i = 0; i < 26; i++) { const m = (a + c) / 2; if (b(x1, x2, m) < x) a = m; else c = m; }
    return b(y1, y2, (a + c) / 2);
  };
}
// a value that follows its goal softly: critically damped, the same at every frame rate, exact in the end
export function spring(half) {
  const w = 1.678 / half, s = { x: 0, v: 0, goal: 0 };
  s.set = (x) => { s.x = s.goal = x; s.v = 0; };
  s.step = (dt) => { // seconds. Returns true while it moves
    const e = s.x - s.goal; if (Math.abs(e) < 2e-5 && Math.abs(s.v) < 2e-4) { s.x = s.goal; s.v = 0; return false; }
    const a = s.v + w * e, k = exp(-w * dt); s.x = s.goal + (e + a * dt) * k; s.v = (s.v - w * a * dt) * k; return true;
  };
  return s;
}
export function tween(x = 0) { // a value that goes to its goal in a fixed time
  const s = { x, a: x, goal: x, t: 1, ms: 1 };
  s.to = (goal, ms) => { if (goal === s.goal && s.t < 1) return; s.a = s.x; s.goal = goal; s.t = 0; s.ms = max(1, ms || 0); if (!(ms > 0)) s.set(goal); };
  s.set = (v) => { s.x = s.a = s.goal = v; s.t = 1; };
  s.step = (dt) => { if (s.t >= 1) return false; s.t = min(1, s.t + (dt * 1000) / s.ms); s.x = s.t >= 1 ? s.goal : lerp(s.a, s.goal, s.t * s.t * (3 - 2 * s.t)); return true; };
  return s;
}
