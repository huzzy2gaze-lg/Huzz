// The programs for the graphics card (src/land.js). Colours are display colours, as in the pictures: a still goes through unchanged.
//
// How a point of the land gets its colour:
//   still A and still B (the two nearest pictures) are projected onto the land from their own cameras. Each has a trust 0..1:
//   inside the picture, seen from that camera (depth map), and not much softer than the ground picture. What no still saw comes from the
//   ground picture taken from straight above ("base"). All sources first get the light and the air of the present camera:
//   air: 1 km takes away 3.6 / 4.4 / 5.8 % (r, g, b) and adds the colour of the sky at the horizon; sunlit ground looks brighter
//   when the sun is behind the camera. The numbers were measured on the stills with tests/land/fit-colour.py.
//   At a pose the trust of its still is 1 everywhere: the canvas is the still.
import { SEA } from "./land-sky.js";

const VERSION = "#version 300 es\n", PRECISION = "precision highp float; precision highp int; precision highp sampler2D;\n";

// ---- light and air, for the corners
const AIR = `
const vec3 SUN = vec3(.2637, .225, -.938);
float thin(float y) { return exp(-.27762 * max(y, -.24)); }                       // the air gets thinner with the height (900 m)
float way(vec3 c, vec3 p) {                                                       // km of air between the camera and a point
  float dy = p.y - c.y; return distance(c, p) * .3373143 * (abs(dy) > .004 ? (thin(c.y) - thin(p.y)) / (dy * .27762) : thin(.5 * (c.y + p.y)));
}
vec3 airLight(vec3 d) {                                                           // the light of the air: strong near the sun (north-west)
  float c = clamp(dot(normalize(d.xz + 1e-5), vec2(.27066, -.96267)), -1., 1.) * (1. - smoothstep(.2, .6, abs(d.y) / length(d))), a = acos(c); // looking down there is no such direction
  return vec3(3.532, 4.152, 4.226) + vec3(2.073, 2.294, 1.672) * c * c + vec3(39.258, 30.73, 17.529) * exp(-vec3(4.164, 4.115, 4.068) * a);
}`;
const OUT = `
uniform mat4 uVP; uniform vec3 uCam, uCA, uCB, uHz; uniform float uFlat;
out vec3 vP, vS, vF, vAir, vN; out float vUp;
void send(vec3 p, vec3 n) {
  vP = p; vN = n; vec3 d = uCam - p; float l = length(d);
  vS = vec3(way(uCam, p), way(uCA, p), way(uCB, p)) * uHz;
  vF = vec3(dot(d / l, SUN), dot(normalize(uCA - p), SUN), dot(normalize(uCB - p), SUN)); vUp = d.y / l; vAir = airLight(-d);
  gl_Position = uVP * vec4(p.x, p.y * (1. - uFlat), p.z, 1.);
}`;
const BOX = `
layout(location=0) in vec4 aC; layout(location=1) in vec3 aO; layout(location=2) in vec2 aR; layout(location=3) in vec4 aS;                 // middle, direction, size; w = 1: a part of the main gate
vec3 corner(out vec3 size) { size = aS.xyz * 3.99994; vec3 q = vec3(aC.x * .5, aC.y * .5 + .5, aC.z * .5) * size; return aO + vec3(aR.x * q.x - aR.y * q.z, q.y, aR.y * q.x + aR.x * q.z); }`;

export const groundVS = VERSION + PRECISION + AIR + OUT + `
layout(location=0) in vec3 aP; layout(location=1) in vec4 aN;
void main() { send(aP, aN.xyz); }`;
export const houseVS = VERSION + PRECISION + AIR + OUT + BOX + `
out vec2 vW; flat out vec4 vH;                                                    // on a wall: metres along and up. The middle of the house, 1 = wall, a number of its own
void main() {
  vec3 s, p = corner(s); int f = int(aC.w + .5); vec3 n = f == 0 ? vec3(1, 0, 0) : f == 1 ? vec3(-1, 0, 0) : f == 2 ? vec3(0, 0, 1) : f == 3 ? vec3(0, 0, -1) : vec3(0, 1, 0);
  vW = vec2(f < 2 ? aC.z * s.z : aC.x * s.x, p.y - aO.y - .02) * vec2(168.66, 337.3); vH = vec4(aO.xz, f < 4 ? 1. : 0., aS.w > .5 ? 9. : fract(aO.x * 17.13 + aO.z * 9.71));
  send(p, vec3(aR.x * n.x - aR.y * n.z, n.y, aR.y * n.x + aR.x * n.z));
}`;
// only the depth, for the pictures of what a still could see
export const groundDepthVS = VERSION + PRECISION + "uniform mat4 uVP; layout(location=0) in vec3 aP; void main() { gl_Position = uVP * vec4(aP, 1.); }";
export const houseDepthVS = VERSION + PRECISION + "uniform mat4 uVP;" + BOX + "void main() { vec3 s; gl_Position = uVP * vec4(corner(s), 1.); }";
export const depthFS = VERSION + PRECISION + "void main() {}";

// ---- the pictures, for every dot
const PICTURES = `
uniform sampler2D tA, tB, dA, dB, vA, vB;                                         // stills, what they could see, and what the base misses, seen from their cameras (small, see diffFS)
uniform mat4 uMA, uMB; uniform vec3 uKA, uKB;                                     // (dots of the still for one dot of the screen at its pose; how close the camera is to that pose; soft level of the still)
uniform vec4 uMix;                                                                // way from A to B 0..1; how far A and B are loaded; night: 0 = day, up to 1 = it gets dark (B is the night still, if it is loaded), 2 = A is the night still
const vec3 BETA = vec3(.036, .044, .058), PH0 = vec3(.014, .038, .101), PH1 = vec3(1.522, 1.13, .868);
const float NEAR = .05;                                                           // near plane of the depth maps
vec3 toLight(vec3 c) { c = clamp(c, .003, .985); return pow(c / (1. - c), vec3(.825)); }          // the tone curve of the stills, and back
vec3 toShow(vec3 l) { return 1. / (1. + pow(max(l, 1e-4), vec3(-1.2121))); }
float sunlit(vec3 l) { return clamp(1. - .7 * l.b / max(l.r, 1e-3), 0., 1.); }

uniform vec4 uMist;                                                               // on the way to the plan: colour of land that has no picture yet, and how much of the light of the plan is there
#define PLANLIGHT smoothstep(.08, .46, uMist.a)
uniform vec4 uLife;                                                               // how much of the living light; way from tS0 to tS1; way from tU0 to tU1; how strong the sun is
uniform vec4 uLamp;                                                               // height under which the last sun is gone; the night comes: 0..1, or -1; how dark the day pictures get; how much cloud
struct Look { vec2 uv; float in_; float w; };                                     // where a point lies in a still
Look find(mat4 M, vec4 p, float hold) {
  vec4 c = M * p; float w = max(c.w, 1e-3), go = smoothstep(.01, .14, uMist.a); vec2 n = c.xy / w, e = 1. - abs(n); hold *= 1. - go;   // go: the flight to the plan begins
  float lo = mix(0., -.05, hold), way = smoothstep(0., .02, uMist.a), far = mix(p.w < .5 ? 1. : smoothstep(5., 16., w), max(uLife.x * min(1., 3. * uLamp.z), go), way); // between two stills: far land and sky get a wide soft edge to the sides, so that the air of both meets without a line. On the way to the plan: at once at night (beside the picture there is no light), by day while the camera begins to turn
  return Look(vec2(.5 + .5 * n.x, .5 - .5 * n.y), c.w > .02 ? smoothstep(lo, mix(.1, 0., hold), e.y) * smoothstep(lo, mix(mix(.1, .55, far), 0., hold), e.x) : 0., w);
}
// what the model of light and air misses at this place, as a soft difference of colours: it makes the base and the still meet without a
// seam. The lower half of the map is for the land, the upper half for the sky (part: 0 or 1). Where the soft level knows too little, a softer one helps.
// on: how far the still is loaded. alpha: how far this place lies outside the still
vec4 miss(sampler2D V, Look k, float part, float on) {
  if (k.w < .02 || on <= 0.) return vec4(0., 0., 0., 9.); vec2 o = max(abs(k.uv - .5) - .5, 0.), q = clamp(vec2(k.uv.x, 1. - k.uv.y), .03, .97); q.y = (q.y + part) * .5;
  vec4 d = textureLod(V, q, 2.6) + .2 * textureLod(V, q, 4.3); return vec4((d.rgb - .502 * 1.2) * .5 / max(d.a, .06) * on, o.x + o.y + 9. * (1. - on));
}
// the corrections of both stills: at the edge of a still only its own counts, so no line shows between them; far from both they fade
vec3 meet(vec4 a, vec4 b, float s, float fade) { return mix(a.rgb, b.rgb, (a.a + .01 * s) / (a.a + b.a + .01)) * exp(-fade * min(a.a, b.a)); }
// a day colour in the evening, where the night still shows nothing (or is not loaded yet, on: how far it is): dark and blue, and a part of the soft colour of the night still
vec3 dim(vec3 c, sampler2D T, vec2 uv, float on) { return mix(c * mix(vec3(.24, .27, .38), vec3(1.), PLANLIGHT), textureLod(T, clamp(uv, .01, .99), 3.).rgb, on); } // a flight from the night to the plan: the day comes
// smallest number of picture dots for one dot of the screen, in any direction: under 1 the picture looks soft
float sharpness(vec2 x, vec2 y) { float q = .5 * (dot(x, x) + dot(y, y)), d = abs(x.x * y.y - x.y * y.x); return d / sqrt(q + sqrt(max(q * q - d * d, 0.)) + 1e-9); }
// the moment when the second still takes over: earlier where it is the sharper one. x: fine detail, changes fast, so that trees do not
// show twice for long. y: soft colours, change slowly
vec2 turnOver(float t, float a, float b) { float c = .5 + clamp(.15 * log2((a + .01) / (b + .01)), -.25, .25); return vec2(smoothstep(c - .075, c + .075, t), smoothstep(c - .2, c + .2, t)); }
`;


// how much sun comes through the clouds to a place on the land, for the land itself and for the cars on it (src/land-cars.js). look: how the shader reads the picture of the clouds
export const SUNAT = (look) => `float sunAt(vec2 p) {
  vec2 q = p - uWind.xy; float n = ${look("q / 23.")}.r * .72 + ${look("vec2(q.x * .8 - q.y * .6, q.x * .6 + q.y * .8) / 37. + uWind.yx * .006")}.g * .28;
  float far = smoothstep(7., 26., length(p)); n -= .055 * (1. - smoothstep(3., 6.5, length(p * vec2(1., .8)))); // a little less cloud over the scheme
  n = 1. - smoothstep(.497 - .112 * far, .588 + .132 * far, n + uLamp.w); return mix(n, .45 + .55 * n, far); // far away the shade is seen flat: soft edges, or the hills get spots
}
`;

// ---- the living light of the first picture (src/land-life.js): five pictures from one camera, mixed for every dot
const LIFE = `
uniform sampler2D tS0, tS1, tU0, tU1, tCloud;                                     // the land in the shade, from (day) and to (dusk); the land in the sun, from (high) and to (low), and while the lamps are on tU0 is the night; clouds: four soft noises that repeat
uniform vec4 uWind;                                                               // where the wind has carried the clouds: over the land (north, east), in the sky (north, east)
uniform float uLit;                                                               // the lamps come on: 0..1. In the morning: -1..0
uniform vec4 uCloud;                                                              // colour of the clouds in the sky (light); the glow over the hills when the sun is gone
uniform vec3 uSide;                                                               // where that glow is (north, east): where the sun goes down in the evening, in the east in the morning. Third: how wide it is (0: around the sun that one sees, 1: half of the sky)
uniform vec4 uSun, uMoon;                                                         // the light of the sun and of the moon in the air (src/land-sky.js): its middle (dots of the canvas; it never goes deeper than the edge of the hills), how much of it, how deep (0 high in the sky, 1 at the hills)
uniform vec4 uOrb;                                                                // radius of the sun, radius of the moon (dots), so much lower than that middle stands the sun itself, the moon itself (dots)
uniform float uDot;                                                               // radians for one dot
uniform vec4 uSoft;                                                               // how much of the light of the low sun the land has while the sun is behind the hills; how much darker the sky is then; how much of the shade of the sun behind them the hills have; how far away from the sun (units) the shade of the hills begins: it runs over the plain from the hills to the visitor
uniform vec4 uEve;                                                                // the evening sky: from gold (0) to red (1); from the whole sky over the hills (0) to the place where the sun went down alone (1); how much of its colour the high clouds have. Fourth: how much of its own colours and small shadows the land keeps in the shade: nothing when the sun is gone
uniform float uFree;                                                              // the sun: 0 behind the words, a glare without an edge; 1 free under them, a disc
#define NIGHTFALL (uLife.x * min(1., 4. * uMix.y) * min(1., 3. * uLamp.z))
vec3 beside(vec2 uv) { vec2 u = max(abs(uv - .5) - .5, 0.); float l = 4.5 + 3. * smoothstep(0., .3, u.x + u.y); uv = clamp(uv, .01, .99); return uLamp.y >= 0. ? mix(textureLod(tS1, uv, l).rgb, textureLod(tU0, uv, l).rgb, uLamp.y) : textureLod(tS1, uv, l).rgb; } // evening and night beside the picture: the soft colours of its edge, softer with the distance, or they show as stripes
${SUNAT((at) => `texture(tCloud, ${at})`)}
// the street lamps come on as a line of light: first the main boulevard, from the gate to its end. From there the light goes out to both sides, street
// by street: every piece of a street has its own switch, a little earlier or later than its neighbour. The first windows of the town light up at the same time
const vec2 AVENUE[8] = vec2[8](vec2(-3.86, -3.9), vec2(-1.86, -.5), vec2(-1.41, .17), vec2(-.96, .63), vec2(.39, 1.41), vec2(2.19, 1.61), vec2(3.09, 1.85), vec2(4.15, 2.8));
vec3 dice(vec2 c) { vec3 q = fract(c.xyx * vec3(.1031, .1030, .0973)); q += dot(q, q.yxz + 33.33); return fract((q.xxy + q.yzz) * q.zyx); }
vec2 avenue(vec2 p) {                                                              // the boulevard: how far from its middle, and how far along
  vec2 way = vec2(9., 0.); for (int k = 0; k < 7; k++) { vec2 u = AVENUE[k], v = AVENUE[k + 1] - u; float s = clamp(dot(p - u, v) / dot(v, v), 0., 1.), e = length(p - u - v * s); if (e < way.x) way = vec2(e, (float(k) + s) / 7.); } return way;
}
float lampAt(vec3 p, float way, float at) {
  float t = abs(uLit); if (t >= .99) return 1.; if (t <= 0.) return 0.;
  if (uLit < 0.) return mix(smoothstep(0., .4, t), smoothstep(.42, .95, t), smoothstep(.09, .15, way)); // in the morning one clock switches them off: first all the streets together, then the boulevard. One after the other, dark streets beside bright ones look like missing pieces of the picture
  float in_ = 1. - smoothstep(4.6, 5.6, length(p.xz * vec2(1., 1.18))), n = texture(tCloud, p.xz / 1.7).b, far = smoothstep(6., 17., length(p.xz)), town = .04 + .46 * smoothstep(.2, .8, n);
  town = smoothstep(mix(town, .06, far), mix(town + .3, .84, far), t); if (in_ <= 0.) return town;      // the far plain, seen flat: all of it together, softly
  vec2 q = p.xz / .46, i = floor(q); vec3 near = vec3(9., 9., 0.); float other = 0.;                   // the two nearest switches: between them the light goes over softly
  for (int k = 0; k < 9; k++) { vec2 g = i + vec2(k % 3 - 1, k / 3 - 1); vec3 h = dice(g); vec2 d = g + .1 + .8 * h.xy - q; float e = dot(d, d); if (e < near.x) { other = near.z; near = vec3(e, near.x, h.z); } else if (e < near.y) { near.y = e; other = h.z; } }
  float go = .03 + .1 * at + .058 * min(way, 4.4), a = go + .08 * near.z, b = go + .08 * other; a = smoothstep(a, a + .07, t); b = smoothstep(b, b + .07, t); a = mix(.5 * (a + b), a, smoothstep(0., .32, near.y - near.x));
  a = mix(max(a, smoothstep(.01 + .15 * at, .1 + .15 * at, t)), a, smoothstep(.09, .15, way)); return mix(town, a, in_);
}
// when the sun is gone, the sky over the hills is gold, then rose, before it gets blue: the long way through the air takes the blue out of the light.
// l: the light of the picture, h: height over the horizon (radians), d: direction from above, k: how much of it
float ember(float c) { return mix(1., exp((c - 1.) / .085), uEve.y); }              // the last light stands only over the place where the sun went down. c: cosine of the angle to it, seen from above
vec3 glow(vec3 l, float h, vec2 d, float k, float more) {
  k *= ember(dot(d, uSide.xy)) * uCloud.w * exp(-pow(max(h - .04, 0.) / .13, 2.)) * mix(mix(.42, .6, uSide.z), 1.15, smoothstep(mix(.5, -.5, uSide.z), mix(1., .8, uSide.z), dot(d, uSide.xy))); float u = smoothstep(0., .12, h);
  return l * exp(-k * mix(vec3(0., .62, 1.25), vec3(0., .46, .26), u)) + k * more * mix(vec3(1.6, .42, .03), vec3(.5, .1, .14), u);
}
// the evening sky over the hills: fire at the sun, rose beside it, pale pink on the far side; then deeper. The sun itself stays the brightest place. c: cosine of the angle to the sun, seen from above
const vec3 LUM = vec3(.2126, .7152, .0722);
vec3 band(float c) {
  float w = 1. - c; vec3 fire = mix(vec3(21., 1.45, .36), vec3(15., .92, .26), uEve.x), rose = mix(vec3(10., 2.3, 1.05), vec3(5.2, .95, .78), uEve.x), far = mix(vec3(5.2, 2.9, 1.95), vec3(2.9, 1.85, 2.), uEve.x);
  return mix(far, mix(rose, fire, exp(-w / .035)), exp(-w / .2));
}
vec3 sunset(vec3 l, float h, float c, float k) {                                   // l: the light of the picture, h: height over the horizon (radians), k: how much of it
  float w = 1. - c, u = max(h - .03, 0.) / mix(mix(.10, .16, exp(-w / .1)), .05, smoothstep(0., .55, uEve.y)); vec3 b = band(c) * mix(vec3(1.), vec3(.42, .80, .42), uEve.y); b = mix(b, mix(b, vec3(dot(b, vec3(.2, .5, .3))), .35) * vec3(.8, .92, 1.25), smoothstep(.3, 1.5, u)); // higher up it is paler and more lilac. The last glow is low and wide, and a dull orange red, not pink
  k *= uCloud.w * ember(c) * mix(.5, 1., exp(-w / .2)) * exp(-pow(u, 1.5)); return mix(l * mix(vec3(1.), vec3(1., .72, .38), uEve.y * min(1., 3. * k)), b, k);
}
// the light of the low sun and of the moon in the dusty air: a bright ring around the disc, then a wide soft glow. ring: how much of the first
vec2 seen() { return clamp(1. - uOrb.zw / (1.7 * uOrb.xy), 0., 1.); }              // how much of the disc stands over the hills
vec3 flare(float ring) {
  vec3 l = vec3(0.); vec2 a = uDot * vec2(length(gl_FragCoord.xy - uSun.xy), length(gl_FragCoord.xy - uMoon.xy)), r = uDot * uOrb.xy, up = ring * seen();
  if (uSun.z > 0.) l += uSun.z * (up.x * mix(vec3(26., 22., 15.), vec3(12., 3.2, .45), uSun.w) * exp(-max(a.x - .6 * r.x, 0.) / (mix(1.15, .75, uSun.w) * r.x)) + mix(vec3(1.6, 1.2, .7), vec3(5., .8, .09), uSun.w) * exp(-a.x / .11));
  if (uMoon.z > 0.) l += uMoon.z * (up.y * mix(vec3(.30, .32, .31), vec3(.42, .2, .08), uMoon.w) * exp(-max(a.y - r.y, 0.) / (1.7 * r.y)) + mix(vec3(.09, .115, .13), vec3(.26, .145, .065), uMoon.w) * exp(-a.y / .13));
  return l;
}
float inSun(vec3 p) { if (uSoft.w > 60.) return 1.; float n = texture(tCloud, p.xz / 26.).g - .5, e = .5 + .05 * max(uSoft.w, 0.); return 1. - smoothstep(-e, e, dot(p.xz, uSide.xy) + 5. * n - uSoft.w - 5. * p.y); } // the shade of the hills on the plain; a high place has the sun a little longer
float against(vec3 p) { return uSoft.z * smoothstep(.05, 1.6, p.y); }                // the sun goes down behind the hills, so the side that one sees is in the shade. At their foot there is more haze
vec3 landlight(vec2 uv, vec2 gx, vec2 gy, vec3 p) {
  vec3 a = textureGrad(tS0, uv, gx, gy).rgb; bool lamps = uLamp.y >= 0.; float r = length(p.xz);
  if (uLife.z > 0. && uLife.y < 1.) a = toShow(toLight(a) * mix(vec3(1.), vec3(1.3, 1.01, .76), uLife.z)); // under a low sun the shade gets its light from a yellow sky. Blue shade beside orange land looks like a lake
  if (uLife.y > 0.) a = mix(a, textureGrad(tS1, uv, gx, gy).rgb, uLife.y);
  if (lamps) {                                                                    // the dark comes everywhere at the same time, the lamps come on one after the other. Lamp light is warm: that is how it is found in the night picture
    vec3 n = textureGrad(tU0, uv, gx, gy).rgb, q = min(n, mix(n, a * vec3(.12, .55, .80), smoothstep(0., .10, n.r - .45 * n.b))); float out_ = smoothstep(4.4, 6.5, r);
    if (out_ > 0.) q = mix(q, min(n, textureLod(tU0, uv, 5.).rgb), out_);         // the town and the plain: what is brighter than the soft light of the place is a lamp. A weaker lamp leaves no blue hole there
    vec3 l = toLight(q), more = toLight(n) - l; float deep = smoothstep(.12, .75, uLamp.y); more = mix(vec3(min(more.r, 1.9 * more.g), more.g, max(more.b, .5 * more.g)), more, deep);                    // a weak lamp is cream too, not orange
    more *= mix(.35 * smoothstep(0., .14, max(more.r, more.g)), 1., deep);        // while there is light in the sky a lamp is weak and has a small glow. All of its light comes with the dark blue
    if (max(more.r, more.g) > .002) { vec2 v = avenue(p.xz); float one = mix(.55, 1.45, smoothstep(.22, .78, texture(tCloud, p.xz / .61).b));
      vec3 z = dice(floor(p.xz / .12) + 60.); float own = out_ * (1. - smoothstep(11., 17., r));
      more *= lampAt(p, v.x, v.y) * mix(mix(1., .77 * mix(.8, 1.2, one - .5), smoothstep(.09, .3, v.x)), one * mix(1., .62, smoothstep(6., 15., r)), out_) * mix(vec3(1.), smoothstep(.09, .17, z.x) * mix(.7, 1.25, z.y) * (z.z > .78 ? vec3(.84, 1., 1.45) : vec3(1.04, .97, .84)), own); } // the boulevard is the brightest, the streets beside it are a little calmer. Behind the scheme the lamps are smaller, no two are the same, one in eight is out, and some are white: not like beads on a string
    a = toShow(toLight(mix(a, q, uLamp.y * uLamp.y * (3. - 2. * uLamp.y))) * (1. + uMoon.z * (1. - .85 * uMoon.w) * (1. - .8 * smoothstep(.15, 1.2, p.y)) * (.8 + 1.3 * exp(-uDot * abs(gl_FragCoord.x - uMoon.x) / .22)) * vec3(.34, .32, .27)) + more);   // the higher the moon, the more of its silver light lies on the land. The hills stand between us and the moon: they stay dark
  }
  if (uCloud.w > 0.) { a = toShow(glow(toLight(a), 0., p.xz / max(r, 1e-3), .04 + .42 * smoothstep(5., 60., r), .3)); } // the haze in front of the hills takes a part of it
  float plain = 1. - smoothstep(.12, .45, p.y), s = uLife.w * smoothstep(uLamp.x - 1.3, uLamp.x + .9, p.y); if (s > 0.) s *= mix(sunAt(p.xz), 1., .4 * uLife.z) * (1. - against(p)) * inSun(p);
  float soft = uSoft.x * (1. - s) * plain * (1. - .75 * smoothstep(7., 26., r)), own = .7 * (1. - uLife.y) * uEve.w * plain * (1. - smoothstep(4.5, 13., r)); if (s + soft + own < .004) return a; // not on the hills and little on the far plain: there it is a pale line on the ridge and a milky veil
  vec3 b = uLife.z > 0. ? textureGrad(tU1, uv, gx, gy).rgb : vec3(0.); if (!lamps && uLife.z < 1.) b = mix(textureGrad(tU0, uv, gx, gy).rgb, b, uLife.z);
  vec3 l = toLight(a), sun = toLight(b), e; l = mix(l, sun * vec3(.56, .58, .66), own); e = sun - l;                          // the shade of a cloud: most of it is the land itself with a little more than half of its light, so it keeps its colours and the small dark shadows. The picture of the shade alone is as blue as smoke
  return toShow(max(l + e * s + mix(e, dot(e, vec3(.3, .59, .11)) * vec3(1.22, .95, .74), .5) * soft, 0.));
}
vec3 living(vec2 uv, vec2 gx, vec2 gy, vec3 p, float far, float up) { // far: the way through the air. up: so much higher than the eye is this place
  vec3 a = landlight(uv, gx, gy, p); float eve = uCloud.w * (1. - uSide.z), night = uMoon.z + max(uLamp.y, 0.); if (uSun.z + uSoft.z + eve + night <= 0.) return a;
  float air = 1. - exp(-.05 * max(far - 4., 0.)), foot = smoothstep(-.034, .006, up / far), back = smoothstep(22., 32., far); // foot: the haze in front of the far hills is one flat layer, so it ends at the same height for the eye. With the height of the ground, every fold at their foot gets its own dark top, like waves
  vec3 l = toLight(a) * mix(vec3(1.), vec3(.44, .50, .72), uSoft.z * mix(smoothstep(.05, 1.6, p.y), foot, back));
  if (eve > 0.) { float c = cos(min(uDot * abs(gl_FragCoord.x - uSun.x), 1.5)); vec3 h = band(c); h = mix(h, vec3(dot(h, LUM)), .55); l = mix(l, h * dot(l, LUM) / dot(h, LUM), eve * ember(c) * air * mix(.62, .42, mix(smoothstep(.1, 1.3, p.y), foot, back))); } // the haze has the colour of the sky behind it
  if (uLamp.z > 0.) l *= 1. - mix(.42, .3, smoothstep(20., 45., far)) * uLamp.z * uLamp.z * mix(smoothstep(.1, 1.5, p.y + 1.1 * (texture(tCloud, p.xz / 11.).g - .5)), foot, back) * smoothstep(6., 14., far); // at night the hills are dark against the sky. Their foot stays in the haze, and so does a ridge behind another one
  if (uMoon.z > 0.) { vec2 m = uDot * abs(gl_FragCoord.xy - uMoon.xy); l += uMoon.z * (1. - .8 * uMoon.w) * air * vec3(.066, .098, .128) * exp(-m.x / .17 - m.y / .34); }                      // under the moon the haze has a cool light
  return toShow(l + flare(.12 + .4 * seen().x) * (.2 + .3 * seen().x) * air);      // the light of the low sun lies on the haze in front of the hills too, less when the disc is behind them
}
`;

const LAND = `
in vec3 vP, vS, vF, vAir, vN; in float vUp; out vec4 o;
uniform sampler2D tCore, tNear, tFar, tMask; uniform vec3 uCam, uCA, uCB;
uniform vec4 uRc, uRn, uRf, uPlan; uniform vec3 uHave; uniform float uGain;       // base pictures: x0, z0, 1/width, 1/height; how far they are loaded
uniform float uFocal;                                                             // dots of a depth map for one unit at distance 1
uniform vec3 uF0, uF1, uF2; uniform vec2 uFocus;                                  // strength of the focus per block; sum, how dark the rest gets
const vec3 GREY = vec3(.3, .59, .11);
#ifdef HOUSE
in vec2 vW; flat in vec4 vH;
#endif

float middle(vec2 uv) { vec2 e = min(uv, 1. - uv); return smoothstep(0., .3, min(e.x, e.y)); }   // 0 at the edge of a still, 1 in its middle

// the light and the air of the present camera for a colour that another camera saw
vec3 relight(vec3 c, float way0, float sun0, float ground) {
  float more = vS.x - way0; more = mix(more, max(more, 0.), smoothstep(0., .02, uMist.a)); // on the way to the plan the still keeps its air: to take away many km at once makes a far shadow black and violet
  vec3 l = toLight(c), n = max(vAir + (l - vAir) * exp(-BETA * more), l * .8);      // never much darker than in the still: dark land in thick haze would turn black
  n *= 1. + sunlit(l) * ground * (exp(PH1 * (vF.x - sun0)) - 1.);
  return c + toShow(n) - toShow(l);
}
float depthAt(sampler2D D, ivec2 j) { return 1. / ((1. - texelFetch(D, j, 0).r) / NEAR + 1. / 150.); }     // distance along the view; 150 = nothing there
// how much of the point a still saw. q: place in the depth map and depth there; the plane of the surface gives the depth at the four dots around it
float seen(sampler2D D, vec3 q, vec3 qx, vec3 qy, float w) {
  float det = qx.x * qy.y - qx.y * qy.x; vec2 g = abs(det) > 1e-14 ? vec2(qx.z * qy.y - qy.z * qx.y, qy.z * qx.x - qx.z * qy.x) / det : vec2(0.);
  ivec2 z = textureSize(D, 0); vec2 s = q.xy * vec2(z) - .5, f = fract(s); ivec2 i = ivec2(floor(s)); vec4 v;
  float tol = NEAR / (w * w) * (.005 + .003 * w + .0004 * w * w + .13 * w * smoothstep(9., 20., w)); // units along the view. Far hills: the slope just behind a ridge gets the colour of the ridge, not a light line
  for (int k = 0; k < 4; k++) {
    ivec2 j = i + ivec2(k & 1, k >> 1); float a = q.z + dot(g, (vec2(j) + .5) / vec2(z) - q.xy), d = texelFetch(D, clamp(j, ivec2(0), z - 1), 0).r;
    v[k] = 1. - smoothstep(tol, 2.5 * tol, a - d);
  }
  float e = smoothstep(.35, 1., mix(mix(v.x, v.y, f.x), mix(v.z, v.w, f.x), f.y)), up = clamp(.012 * uFocal / w, 3.5, 6.);
  for (int k = 1; k < 3; k++) {                                                   // just above a roof or a ridge stand things that the live shapes do not have (parapets, tanks, trees)
    vec2 j = floor(s + .5 - vec2(0., up * float(k) * .5)); float a = q.z + dot(g, (j + .5) / vec2(z) - q.xy), d = texelFetch(D, clamp(ivec2(j), ivec2(0), z - 1), 0).r; e *= 1. - smoothstep(tol, 2.5 * tol, a - d);
  }
  return e;
}
// colour of a still at this point and its trust. sharp: 1 = as sharp as at its own pose
// other: sharpness of the ground picture here (0: there is none). low: the same colour, soft
vec4 take(sampler2D T, sampler2D D, mat4 M, vec3 C, vec3 K, float way0, float sun0, float other, float life, out float sharp, out Look k, out vec3 low) {
  k = find(M, vec4(vP, 1.), K.y); vec2 at = k.uv; low = vec3(0.);
  float off = max(1. - K.y, life * uLamp.z); if (k.w > 7. && off > 0.) {          // the top of a far ridge: the live shape can be a little higher than the real one. Stay 3 dots below the line of the ridge in the still, or the bright valley behind it makes light strokes, and at night the sky makes a line of light dots
    ivec2 z = textureSize(D, 0), j = ivec2(vec2(at.x, 1. - at.y) * vec2(z)); float up = 0.;
    for (int n = 1; n < 4; n++) if (depthAt(D, clamp(j + ivec2(0, n), ivec2(0), z - 1)) > 1.25 * k.w + 1.) { up = float(4 - n); break; }
    at.y += up / float(z.y) * off * smoothstep(7., 10., k.w);
  }
  vec2 gx = dFdx(k.uv), gy = dFdy(k.uv), fx = gx * mix(1., .72, K.y), fy = gy * mix(1., .72, K.y); // at its own place the still is read from its finest level: a phone has a little fewer dots than the picture, and would mix in the softer level
  vec4 c = vec4(textureGrad(T, at, fx, fy).rgb, k.in_); if (life > 0.) c.rgb = mix(c.rgb, living(at, fx, fy, vP, distance(uCam, vP), vP.y - uCam.y), life);
  vec2 z = vec2(textureSize(T, 0)); sharp = sharpness(gx * z, gy * z);
  float b = (M * vec4(vP, 1.)).z / k.w * .5 + .5; vec3 p = vec3(k.uv.x, 1. - k.uv.y, b);
  float trust = 1.; if (K.y < 1.) {                                               // at its own pose the still is the picture: nothing to test (most of the time the camera rests there)
  trust = uMist.a > 0. ? smoothstep(.12, .4, sharp / K.x) : smoothstep(.06, .22, sharp / K.x) * smoothstep(.35, .75, sharp / max(min(other, 1.), .01));   // on the way to the plan the whole still gives way at the same time: the edge of the sharp ground picture does not show
  trust = seen(D, p, dFdx(p), dFdy(p), k.w) * max(trust, smoothstep(7., 11., k.w) * smoothstep(.26, .38, vP.y) * smoothstep(.004, .03, 1. - normalize(vN).y)); // the top of a far hill, seen flat: stretched forest is better than the bright ground picture
  trust *= 1. - smoothstep(2., 3., k.w) * (1. - smoothstep(.10, .17, distance(vP.xz, vec2(-3.862, -3.898))));      // the ground around the main gate, seen from far: trees hang over it. The ground picture shows it clean
  }
#ifdef HOUSE
  trust *= smoothstep(.02, .16, dot(vN, normalize(C - vP))); float gr = 0.;
#else
  float gr = exp(-.2 * vS.x);
#endif
  c.a *= mix(trust, 1., K.y); if (c.a > .002) { vec3 l = relight(c.rgb, way0, sun0, gr); low = textureLod(T, at, K.z).rgb + l - c.rgb; c.rgb = l; }
  return c;
}
vec3 hill(vec3 n, float y, float flat_) {                                                      // far hills without any ground picture: forest and rock in the low sun (measured on the stills)
  float s = max(dot(normalize(n), vec3(.2637, .225, -.938)), 0.) * smoothstep(0., .15, flat_); return vec3(.10, .10, .04) + s * mix(vec3(.40, .42, .30), vec3(.10, .09, .04), smoothstep(.3, 1.3, y));
}
vec4 base(vec2 p, vec4 gc, vec4 gn, vec3 n, float y, float flat_) {                             // a: 0 = there is no ground picture here
  vec2 c = (p - uRc.xy) * uRc.zw, m = (p - uRn.xy) * uRn.zw, r = (p - uRf.xy) * uRf.zw; vec2 a = min(c, 1. - c), b = min(m, 1. - m), e = min(r, 1. - r);
  float ic = smoothstep(0., .03, min(a.x, a.y)) * uHave.x, in_ = smoothstep(0., .05, min(b.x, b.y)) * uHave.y, ir = smoothstep(0., .02, min(e.x, e.y)) * uHave.z;
  vec3 q = in_ * (1. - ic) < .999 && ic > 0. ? textureGrad(tCore, c, gc.xy, gc.zw).rgb : vec3(0.), l = vec3(0.);
  if (ic < 1.) { l = toShow(hill(n, y, flat_)); if (ir > 0.) l = mix(l, texture(tFar, r).rgb, ir); if (in_ > 0.) l = mix(l, textureGrad(tNear, m, gn.xy, gn.zw).rgb, in_); }
  return vec4(mix(l, q, ic), 1. - (1. - ic) * (1. - in_) * (1. - ir));
}
void main() {
  // the base: with the slopes from outside of the branch, and how sharp it is here
#ifdef HOUSE
  float flat_ = 1.; vec2 bp = vH.z > .5 ? vH.xy : vP.xz; vec2 wx = dFdx(vW), wy = dFdy(vW);
#else
  // the top of a ridge, seen flat: the ground picture shows the sunny slope behind it too. Take the colour from a little in front of it
  vec3 toCam = normalize(uCam - vP); float flat_ = dot(normalize(vN), toCam); vec2 bp = vP.xz + normalize(toCam.xz + 1e-5) * .45 * (1. - smoothstep(.01, .10, flat_));
#endif
  vec4 g = vec4(dFdx(vP.xz), dFdy(vP.xz)), gc = g * uRc.zwzw, gn = g * uRn.zwzw; vec2 e1 = abs((bp - uRc.xy) * uRc.zw - .5), e2 = abs((bp - uRn.xy) * uRn.zw - .5);
  float other = sharpness(g.xy, g.zw) * max(float(textureSize(tCore, 0).x) * uRc.z * uHave.x * smoothstep(.5, .3, pow(dot(e1 * e1, e1), .3333)), float(textureSize(tNear, 0).x) * uRn.z * uHave.y * smoothstep(.5, .45, max(e2.x, e2.y)));     // wide and round: where a still gives way to the ground picture, no corner shows
#ifdef HOUSE
  if (vH.z > .5) other = 0.;
#endif
  float sa = 0., sb = 0.; Look ka = Look(vec2(.5), 0., 0.), kb = ka; vec4 a = vec4(0.), b = a; vec3 la = vec3(0.), lb = la;
  bool dusk = uMix.w > 0. && uMix.w < 1.5, dark = uMix.w > 1.5; vec4 nb = vec4(0.); float keep = dark ? 1. : uLife.x * uLamp.z;     // the light and the air of the day do not fit to a night still: it stays as it is (with them the far hills are black as soon as the camera moves)
  if (uMix.y > 0.) { a = take(tA, dA, uMA, uCA, uKA, mix(vS.y, vS.x, keep), mix(vF.y, vF.x, keep), other, uLife.x, sa, ka, la); a.a *= uMix.y; }
  if (uMix.z > 0.) { b = take(tB, dB, uMB, uCB, uKB, dusk ? vS.x : vS.z, dusk ? vF.x : vF.z, other, 0., sb, kb, lb); b.a *= uMix.z; if (dusk) { nb = b; b.a = 0.; } }
  vec2 tt = uMix.z > 0. && !dusk ? (uMix.y > 0. ? turnOver(uMix.x, sa, sb) : vec2(1.)) : vec2(0.); float t = tt.x, r = (1. - a.a) * (1. - b.a);
  vec3 c = a.rgb * a.a * ((1. - t) + t * (1. - b.a)) + b.rgb * b.a * (t + (1. - t) * (1. - a.a)) + (lb - la) * (tt.y - tt.x) * a.a * b.a;
  float lost = 0.;                                                                // no still saw this place
  if (r > .003) {
#ifdef HOUSE
    if (vH.z > .5) { gc = vec4(.0010, 0., 0., .0010); gn = gc * .42; }             // a wall: the mean colour of its roof
#endif
    vec4 g0 = base(bp, gc, gn, vN, vP.y, flat_); lost = r; vec3 l = toLight(g0.rgb); float s = sunlit(l), ob = 1. - .6 * smoothstep(.4, 1., vUp);
#ifdef HOUSE
    if (vH.w > 8.) l = vec3(.42, .46, .52) + vec3(3.4, 2.5, 1.5) * max(dot(vN, vec3(.2637, .225, -.938)), 0.);       // the gate: light concrete
    else if (vH.z > .5) {
      l *= mix(.62, 1.5 * max(dot(vN, vec3(.2637, .225, -.938)), 0.) + .30, s);
      vec2 u = vec2(vW.x / 3.1, vW.y / 3.25) + vec2(.5, 0.), f = fract(u), fw = max(abs(wx) + abs(wy), 1e-4) / vec2(3.1, 3.25); // windows, only where they are big enough to be seen
      vec2 w = smoothstep(vec2(.30) - fw, vec2(.30) + fw, f) * (1. - smoothstep(vec2(.75) - fw, vec2(.75) + fw, f));
      l *= 1. - .62 * w.x * w.y * step(.25, fract(sin(dot(floor(u), vec2(12.99, 78.23)) + vH.w * 43.) * 4375.5)) * step(.3, u.y) * (1. - smoothstep(.35, .9, max(fw.x, fw.y)));
    } else
#endif
    l *= mix(vec3(1.96, 1.75, 1.42), exp((PH0 + PH1 * vF.x) * ob), s);              // the shade of the clouds is not as dark and blue from near as in the ground picture
    l = vAir + (l * uGain - vAir) * exp(-BETA * vS.x); vec3 e = toShow(l);
    vec3 m = meet(miss(vA, ka, 0., uMix.y), miss(vB, kb, 0., dusk ? 0. : uMix.z), smoothstep(.1, .9, uMix.x), 5.);
    e = clamp(max(e + dot(m, GREY), e * .75), 0., 1.);                            // only lighter or darker: a dark place in a shadow of the clouds stays dark green, not blue or violet
    // what no still saw and no ground picture shows (or a wall between soft pictures) takes the soft colour that a still has at this place: no dark or light strokes
    float D = distance(uCam, vP), no = 1. - g0.a, qa = ka.in_ * uMix.y, qb = dusk ? 0. : kb.in_ * uMix.z, wa = qa * (1. - tt.y * qb), wb = qb * (1. - (1. - tt.y) * qa);
#ifdef HOUSE
    if (vH.z > .5) no = max(no, 1. - smoothstep(.35, .85, D * max(wa * uKA.x / distance(uCA, vP), wb * uKB.x / distance(uCB, vP)) / max(max(wa, wb), .001)));
#endif
    lost *= 1. - min(1., 8. * (wa + wb));                                         // a small place behind a house or a hill: the soft colour of the still fits, not the mist
    if (no * (wa + wb) > .001) e = mix(e, (textureLod(tA, ka.uv, 2.5).rgb * wa + textureLod(tB, kb.uv, 2.5).rgb * wb) / (wa + wb), no * min(1., 8. * (wa + wb)) * (1. - smoothstep(10., 14., D)));
    if (dark) e = dim(e, tA, ka.uv, uMix.y);                                      // beside the night still: its own soft colours
    if (uLife.x > 0.) e = mix(e * mix(vec3(1.), vec3(.24, .27, .38), uLife.x * uLamp.z * (1. - PLANLIGHT)), beside(ka.uv), NIGHTFALL);  // the visitor leaves the first picture in the night, or comes back to it: no bright holes, no light strip beside the picture
    c += e * r;
  }
  if (dusk) c = mix(c, mix(dim(c, tB, kb.uv, .5 * uMix.z), nb.rgb, nb.a), uMix.w);
  float all = PLANLIGHT;                                                          // on the way to the plan the evening light becomes the light of the plan, before its pictures come. The numbers: both pictures of the same land, measured
  if (all > 0.) c = mix(c, c * mat3(.92, -.075, -.014, -.102, 1.032, -.025, .025, .028, 1.08) + vec3(.111, .091, -.031), all);
  if (uFocus.x > 0.) {                                                            // the block in focus stays, the rest steps back; far away the air hides it. On the way to the plan: the shade of the plan (src/plan.js, "glass")
    vec2 p = (vP.xz - uPlan.xy) * uPlan.zw; float m = 0.;
    if (min(p.x, p.y) > 0. && max(p.x, p.y) < 1.) { p.y = clamp(p.y, .002, .998) / 3.; m = dot(textureLod(tMask, p, 0.).rgb, uF0) + dot(textureLod(tMask, p + vec2(0., 1. / 3.), 0.).rgb, uF1) + dot(textureLod(tMask, p + vec2(0., 2. / 3.), 0.).rgb, uF2); }
    float rest = max(uFocus.x - m, 0.), back = rest * exp(-.22 * vS.x); c = mix(mix(c, vec3(dot(c, GREY)), .45 * back) * (1. - uFocus.y * back), mix(c * mix(vec3(.875, .935, .835), vec3(.915, .985, .9), rest), vec3(.0235, .098, .1137), .46 * rest), all);
  }
  if (uMist.a > 0.) {                                                             // on the way to the plan: the land around the scheme gets darker and greyer, like in the pictures of the plan (tools/blender/plan_land.py)
    vec3 air = uMix.w > 0. ? uMist.rgb : mix(min(toShow(vAir), uMist.rgb + .3), uMist.rgb, all);
    if (uHave.y > 0. && lost > 0.) {                                              // kilometres away, beyond the last ground picture: the soft colour of its edge in the same haze, so no light corner shows
      vec3 w = toLight(textureLod(tNear, clamp((bp - uRn.xy) * uRn.zw, .06, .94), 5.5).rgb);
      w = toShow(vAir + (w * uGain - vAir) * exp(-BETA * vS.x)) * mix(vec3(1.), vec3(.24, .27, .38), max(min(uMix.w, 1.), uLife.x * uLamp.z) * (1. - all)); air = mix(air, mix(w, (w * .62 + dot(w, GREY) * .38) * vec3(.71, .71, .735), all), uHave.y);
    }
    if (uLife.x > 0.) air = mix(air, beside(ka.uv), NIGHTFALL);
    float bare = (1. - uHave.x * smoothstep(.5, .33, pow(dot(e1 * e1, e1), .3333))) * (1. - uHave.y * smoothstep(.5, .38, pow(dot(e2 * e2, e2), .3333)));   // no ground picture here (yet): a round edge, not the corner of a picture
    lost = bare * mix(1. - max(ka.in_ * uMix.y * middle(ka.uv), kb.in_ * uMix.z * middle(kb.uv)), lost, uHave.y);   // a visitor who is faster than the pictures: the plain colour begins inside the still, so its edge does not show
    c = mix(mix(c, (c * .62 + dot(c, GREY) * .38) * vec3(.71, .71, .735), all * smoothstep(-.3, .6, length(max(abs(vP.xz) - vec2(4.6, 3.7), 0.)))), air, lost * smoothstep(0., mix(.2, .03, uHave.y), uMist.a));
  }
  o = vec4(c, 1.);
#ifdef SHOW
  o.rgb = vec3(a.a * ((1. - t) + t * (1. - b.a)), b.a * (t + (1. - t) * (1. - a.a)), r);                             // tests: which source each dot uses
#endif
}`;
export const groundFS = VERSION + PRECISION + PICTURES + LIFE + LAND;
export const houseFS = VERSION + "#define HOUSE\n" + PRECISION + PICTURES + LIFE + LAND;

// ---- the sky: one triangle behind everything
export const skyVS = VERSION + PRECISION + "out vec2 vQ; void main() { vQ = vec2(gl_VertexID == 1 ? 3. : -1., gl_VertexID == 2 ? 3. : -1.); gl_Position = vec4(vQ, 1., 1.); }";
const HEAVEN = `
float dot9;                                                                       // how large one dot of the screen is in the net of the stars
float streaks(vec3 d) {                                                           // thin high cloud, pulled long by the wind: the same shapes as in the pictures (tools/blender/finish.py, sky)
  vec2 q = d.xz / (max(d.y, .02) + .10) - uWind.zw, p = vec2(q.x * .8525 + q.y * .5227, q.y * .8525 - q.x * .5227);
  vec4 w = texture(tCloud, p * .5 / 8.); float n = texture(tCloud, vec2(p.x * .34 + (w.r - .5) * 1.3, p.y * 1.35 + (w.g - .5) * 1.5) / 8. + .37).b, big = texture(tCloud, vec2(p.x * .16, p.y * .22) / 8. + .13).a;
  return pow(clamp((n - .47) / .34, 0., 1.), 1.3) * smoothstep(.30, .66, big) * clamp((d.y - .02) / .10, 0., 1.);
}
float stars(vec3 d) {                                                             // a few faint stars, only in the full night: more of them high up, none in the haze over the hills
  vec2 p = d.xz / (1. + d.y) * 46., c = floor(p); vec3 h = fract(sin(vec3(dot(c, vec2(127.1, 311.7)), dot(c, vec2(269.5, 183.3)), dot(c, vec2(419.2, 371.9)))) * 43758.5453);
  float r = length(p - c - .15 - .7 * h.xy) / dot9, b = max(h.z - .76, 0.) / .24; return .9 * b * sqrt(b) * exp(-r * r) * smoothstep(.06, .17, d.y);
}
// the face of the moon (src/land-sky.js): warm at the hills, pale high up. q: -1..1
const vec3 SEA[${SEA.length}] = vec3[${SEA.length}](${SEA.map((v) => `vec3(${v.map((q) => q.toFixed(2)).join()})`).join()});
vec3 moon(vec2 q) {
  float w = min(1. / uOrb.y, .3), sea = 0., rim = sqrt(max(1. - dot(q, q), 0.)); vec2 u = q + .2 * (textureLod(tCloud, q * .19 + .37, 0.).rg - .5);
  for (int k = 0; k < SEA.length(); k++) { vec2 v = (u - SEA[k].xy) / SEA[k].z; sea += exp(-.75 * dot(v, v)); }  // seas side by side run together
  sea = smoothstep(.15 - w, 1.15 + w, sea) * (.7 + .5 * textureLod(tCloud, q * .4, 0.).b);
  return mix(vec3(15., 14.6, 11.8), vec3(14., 3.7, 1.2), uMoon.w) * (1. - mix(.46, .4, uMoon.w) * sea) * (.66 + .34 * rim);
}
// the face of the sun: a white glare without an edge high in the air. When it stands free over the hills it is a disc, white in its middle, then yellow, then orange at its soft edge: the dust takes first the blue and then the green out of its light. Its lower side is redder, and so is its last piece: that light comes a longer way through the dust. a: distance from its middle in radii, y: from the lower edge (-1) to the upper one (1)
vec3 disc(float a, float y) {
  float k = smoothstep(.4, 1.05, uSun.w); vec3 hot = mix(vec3(60., 52., 42.), mix(vec3(60., 34., 9.), vec3(60., 12., 1.6), uEve.x) * mix(vec3(1., .5, .3), vec3(1.), .5 + .5 * y), k);
  return hot / (1. + pow(vec3(a) / mix(vec3(1.), vec3(1.14, 1.01, .86), k), vec3(mix(3., 13., uFree))));
}
vec3 heaven(vec2 uv, vec3 d) {
  float s = 4.5 * smoothstep(.058, .082, d.y);                                    // high over the hills the sky is read from a soft level: the small picture files have flat squares there, and a dark sky shows them as bars
  vec3 a = mix(textureLod(tS0, uv, s).rgb, textureLod(tS1, uv, s).rgb, uLife.y), u = textureLod(tU0, uv, s).rgb; float h = asin(clamp(d.y, -1., 1.)); if (uLamp.y >= 0.) a = mix(a, u, max(uLamp.y, uLit < 0. ? 0. : smoothstep(.52, .9, uLamp.z) * smoothstep(0., .2, h))); if (uLife.w > 0.) a = mix(a, mix(u, textureLod(tU1, uv, s).rgb, uLife.z), uLife.w);
  vec2 way = normalize(d.xz); float c = dot(way, uSide.xy), eve = uCloud.w * (1. - uSide.z);
  if (uCloud.w > 0.) { vec3 l = toLight(a); a = toShow(uSide.z < 1. ? mix(sunset(l, h, c, 1.), glow(l, h, way, 1., 1.), uSide.z) : glow(l, h, way, 1., 1.)); }
  if (uSoft.y > 0.) a = toShow(toLight(a) * (1. - uSoft.y));
  if (uLamp.z > 0.) a = toShow(toLight(a) + uLamp.z * exp(-max(h - .03, 0.) / .055) * vec3(.07, .11, .17));  // at night a last weak light stands over the hills, so one sees their edge
  vec2 su = gl_FragCoord.xy - uSun.xy + vec2(0., uOrb.z), mo = gl_FragCoord.xy - uMoon.xy + vec2(0., uOrb.w); vec3 air = vec3(0.);
  float n = streaks(d) * .66; if (uLamp.z > .7) a = mix(a, vec3(.87, .92, 1.), stars(d) * smoothstep(.7, 1., uLamp.z) * max(1. - 4. * n, 0.) * (1. - uMoon.z * exp(-max(length(mo) * uDot - .03, 0.) / .06)));
  if (uSun.z + uMoon.z > 0.) {
    vec3 l = toLight(a) + (air = flare(1.)); if (uSun.z > 0.) { float r = length(su) / uOrb.x; if (r < 9.) l += uSun.z * disc(r, clamp(su.y / uOrb.x, -1., 1.)); }
    if (uMoon.z > 0. && length(mo) < uOrb.y + .8) l = mix(l, moon(mo / uOrb.y), uMoon.z * smoothstep(uOrb.y + .8, uOrb.y - .8, length(mo))); a = toShow(l);
  }
  if (n < .003) return a; vec3 l = toLight(a), sun = l * .45 + mix(uCloud.rgb * (.72 + .7 * pow(max(c, 0.), mix(9., 3., uSide.z))), 1.25 * band(c), .75 * eve * uEve.z) + 1.6 * air; return toShow(mix(l, sun, n)); // a thin cloud near the sun or the moon catches its light
}
`;
export const skyFS = VERSION + PRECISION + PICTURES + LIFE + HEAVEN + `
in vec2 vQ; out vec4 o; uniform mat3 uDir; uniform sampler2D tSky; uniform vec3 uSky; // sky picture: lower edge, height (radians), loaded
float open(sampler2D D, vec2 uv) {                                                // no land in this direction, seen from the still
  ivec2 z = textureSize(D, 0); vec2 s = vec2(uv.x, 1. - uv.y) * vec2(z) - .5, f = fract(s); ivec2 i = ivec2(floor(s)); vec4 v;
  for (int k = 0; k < 4; k++) v[k] = step(.9999999, texelFetch(D, clamp(i + ivec2(k & 1, k >> 1) - ivec2(0, 2), ivec2(0), z - 1), 0).r);
  return smoothstep(.35, 1., mix(mix(v.x, v.y, f.x), mix(v.z, v.w, f.x), f.y)) * step(.9999999, texelFetch(D, clamp(i - ivec2(0, 4), ivec2(0), z - 1), 0).r);
}
vec2 above(sampler2D D, vec2 uv, float hold) { return uv - vec2(0., (5. + 7. * max(uLamp.z, 0.)) * max(1. - hold, uLamp.z) / float(textureSize(D, 0).y)); } // 5 dots over the land of the still its sky is surely open: this colour goes down to the live land, or a light line shows on the horizon. At night more, and at its own place too: there the painted hills are lighter than the live ones, and in some places higher
void main() {
  vec3 d = normalize(uDir * vec3(vQ, 1.)); dot9 = max(length(dFdx(d.xz / (1. + d.y))) * 46., 1e-5); vec4 a = vec4(0.), b = a; Look ka = Look(vec2(.5), 0., 0.), kb = ka; bool dusk = uMix.w > 0. && uMix.w < 1.5, dark = uMix.w > 1.5; vec4 nb = vec4(0.);
  vec2 on = uMist.a > 0. ? min(uMix.yz * 4., 1.) : uMix.yz;                       // on the way to the plan the sky of the still stays longer than its land: else a white line shows on the hills
  if (uMix.y > 0.) { ka = find(uMA, vec4(d, 0.), uKA.y); vec2 q = above(dA, ka.uv, uKA.y); a = vec4(texture(tA, q).rgb, ka.in_ * on.x * mix(open(dA, q), 1., uKA.y)); if (uLife.x > 0.) a.rgb = mix(a.rgb, heaven(q, d), uLife.x); }
  if (uMix.z > 0.) { kb = find(uMB, vec4(d, 0.), uKB.y); vec2 q = above(dB, kb.uv, uKB.y); b = vec4(texture(tB, q).rgb, kb.in_ * on.y * mix(open(dB, q), 1., uKB.y)); if (dusk) { nb = b; b.a = 0.; } }
  float t = uMix.z > 0. && !dusk ? (uMix.y > 0. ? turnOver(uMix.x, 1., 1.).y : 1.) : 0., r = (1. - a.a) * (1. - b.a);
  vec3 c = a.rgb * a.a * ((1. - t) + t * (1. - b.a)) + b.rgb * b.a * (t + (1. - t) * (1. - a.a));
  if (r > .003) {
    float e = asin(clamp(d.y, -1., 1.)); vec3 g = mix(vec3(.87, .87, .84), vec3(.24, .43, .63), pow(clamp(e / 1.05, 0., 1.), .55)); // without the sky picture
    if (uSky.z > 0.) g = mix(g, textureLod(tSky, vec2(atan(d.z, d.x) / 6.2831853 + .5, clamp(1. - (e - uSky.x) / uSky.y, .002, .998)), 0.).rgb, uSky.z);
    g = clamp(g + meet(miss(vA, ka, 1., on.x), miss(vB, kb, 1., dusk ? 0. : on.y), smoothstep(.1, .9, uMix.x), 1.5), 0., 1.);
    if (dark) g = dim(g, tA, ka.uv, uMix.y);
    if (uLife.x > 0.) g = mix(g * mix(vec3(1.), vec3(.24, .27, .38), uLife.x * uLamp.z * (1. - PLANLIGHT)), heaven(clamp(above(dA, ka.uv, uKA.y), .01, .99), d), NIGHTFALL);
    c += g * r;
  }
  if (dusk) c = mix(c, mix(dim(c, tB, kb.uv, .5 * uMix.z), nb.rgb, nb.a), uMix.w);
  o = vec4(c + (fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715)))) - .5) / 255., 0.); // half a step of noise: no lines in a smooth sky. alpha 0 = sky, only read by diffFS
#ifdef SHOW
  o.rgb = vec3(a.a * ((1. - t) + t * (1. - b.a)), b.a * (t + (1. - t) * (1. - a.a)), r);
#endif
}`;
// still minus base, both seen from the camera of the still: .502 + 2 x difference. Lower half: land, upper half: sky. alpha: how sure
// (not at the line of the ridge, where a small shift would count as a colour)
export const diffFS = VERSION + PRECISION + `
in vec2 vQ; out vec4 o; uniform sampler2D tT, tV; uniform float uLod;
void main() {
  float p = vQ.y + 1.; vec2 q = vec2(vQ.x * .5 + .5, fract(p)); float a = textureLod(tV, q, 1.).a, e = smoothstep(.5, .97, p < 1. ? a : 1. - a);
  o = vec4(.502 + 2. * clamp(textureLod(tT, vec2(q.x, 1. - q.y), uLod).rgb - textureLod(tV, q, 0.).rgb, -.25, .25) * e, e);
}`;

// ---- the clouds of the living light: four soft noises (six octaves) in one picture that repeats. Made once, on the graphics card
export const cloudVS = skyVS;
export const cloudFS = VERSION + PRECISION + `
in vec2 vQ; out vec4 o; const float N = 8.;                                       // cells in one repeat
uvec3 mixUp(uvec3 v) { v = v * 1664525u + 1013904223u; v.x += v.y * v.z; v.y += v.z * v.x; v.z += v.x * v.y; v ^= v >> 16u; v.x += v.y * v.z; v.y += v.z * v.x; v.z += v.x * v.y; return v; }
vec4 rnd(vec2 c, float n, uint k) { uvec2 q = uvec2(mod(c, n)); return vec4(vec3(mixUp(uvec3(q, k)) >> 8u), float(mixUp(uvec3(q, k + 77u)).x >> 8u)) / 16777216.; }
void main() {
  vec2 p = (vQ * .5 + .5) * N; vec4 s = vec4(0.); float a = .5, t = 0., n = N;
  for (int i = 0; i < 6; i++) { vec2 c = floor(p), f = p - c; f = f * f * f * (f * (f * 6. - 15.) + 10.); uint k = uint(i) * 13u + 3u; s += a * mix(mix(rnd(c, n, k), rnd(c + vec2(1., 0.), n, k), f.x), mix(rnd(c + vec2(0., 1.), n, k), rnd(c + 1., n, k), f.x), f.y); t += a; a *= .52; p *= 2.; n *= 2.; }
  o = clamp((s / t - .5) * 1.5 + .5, 0., 1.);
}`;

// ---- the headline: a picture that stands in the sky, behind the hills
export const signVS = VERSION + PRECISION + "uniform vec4 uR; out vec2 vT; void main() { vT = vec2(gl_VertexID & 1, gl_VertexID >> 1); gl_Position = vec4(mix(uR.xy, uR.zw, vT), .9999999, 1.); }";
export const signFS = VERSION + PRECISION + "in vec2 vT; out vec4 o; uniform sampler2D tS; uniform float uOn, uPale; uniform vec2 uCut; void main() { o = texture(tS, vT) * uOn; if (uCut.y > 0.) o *= 1. - smoothstep(uCut.x - uCut.y, uCut.x, gl_FragCoord.y); o.rgb = mix(o.rgb, vec3(.918, .945, .933) * o.a, uPale); }  // pale: in the night the words are light";

// ---- thin lines. Width in CSS pixels; a line far away gets paler, not thinner than a pixel, so it does not flicker
const LINE = `
uniform mat4 uVP; uniform vec3 uView; uniform float uFlat, uScale;                // stage width, height (css), pixel ratio; css pixels for one unit at distance 1
const float N = .02;
`;
export const lineVS = VERSION + PRECISION + LINE + `
layout(location=0) in vec3 aA; layout(location=1) in vec3 aB; layout(location=2) in float aK;
uniform vec2 uZ;                                                                  // depth of a distance w: x + y / w
uniform float uLines; uniform vec2 uWave; uniform float uB[9];                    // wave: how far its front is from the gate, strength
out vec2 vL; flat out vec3 vQ; out float vG;
void main() {
  vec4 a = uVP * vec4(aA.x, aA.y * (1. - uFlat), aA.z, 1.), b = uVP * vec4(aB.x, aB.y * (1. - uFlat), aB.z, 1.);
  bool end = gl_VertexID >= 2; float side = (gl_VertexID & 1) == 0 ? -1. : 1.; vec3 p = end ? aB : aA;
  float d = distance(p.xz, vec2(-3.862, -3.898)), wave = uWave.y * smoothstep(uWave.x + .45, uWave.x - .05, d) * exp(-max(uWave.x - d, 0.) * .42);
  float f = max(uLines, uB[int(aK + .5)]); vG = max(f, wave); vL = vec2(0.); vQ = vec3(0.);
  if ((a.w < N && b.w < N) || max(vG, wave) < .004) { gl_Position = vec4(2., 2., 2., 1.); return; }
  if (a.w < N) a = mix(a, b, (N - a.w) / (b.w - a.w)); else if (b.w < N) b = mix(b, a, (N - b.w) / (a.w - b.w));
  vec2 sa = a.xy / a.w * .5 * uView.xy, sb = b.xy / b.w * .5 * uView.xy, q = sb - sa; float L = length(q); q = L > 1e-3 ? q / L : vec2(1., 0.);
  float w = end ? b.w : a.w, px = .0042 * uScale / w, wd = clamp(px, 1.1, 1.5) + .8 * wave, h = .5 * wd + 1.;                         // px: 1.4 m on the screen
  vec2 s = (end ? sb : sa) + vec2(-q.y, q.x) * side * h; float z = max(w - .005 - .004 * w, N);
  vL = vec2(side * h, wave); vQ = vec3(wd * .5, clamp(px / 2.2, .16, 1.), 0.);                                  // plots far away are only some pixels wide: pale lines, not one gold area
  gl_Position = vec4(s / (.5 * uView.xy), uZ.x + uZ.y / z, 1.);
}`;
export const lineFS = VERSION + PRECISION + `
in vec2 vL; flat in vec3 vQ; in float vG; out vec4 o; uniform vec3 uView; uniform float uGo;   // uGo: on the way to the plan the gold lines get pale, like the lines there
void main() {
  float a = clamp((vQ.x - abs(vL.x)) * uView.z + .5, 0., 1.) * min(1., vQ.y * (1. + 1.6 * vL.y)) * vG; vec3 c = mix(vec3(.941, .788, .416), vec3(1., .93, .74), max(vL.y * .7, uGo)); a *= 1. - .5 * uGo;
  o = vec4(c * a, a);
}`;
// the outline of a block and the road: a ribbon, drawn on from its start. Two times: first the faint glow (wide), then the line (narrow)
export const ribbonVS = VERSION + PRECISION + LINE + `
layout(location=0) in vec3 aP; layout(location=1) in vec4 aC; layout(location=2) in vec3 aN; uniform vec2 uZ, uW; // half width; width of the glow, or 0 for the line itself (css px)
out vec3 vL;
vec2 scr(vec4 c) { return c.xy / max(c.w, N) * .5 * uView.xy; }
void main() {
  float k = 1. - uFlat; vec4 c = uVP * vec4(aC.x, aC.y * k, aC.z, 1.), a = uVP * vec4(aP.x, aP.y * k, aP.z, 1.), b = uVP * vec4(aN.x, aN.y * k, aN.z, 1.); float side = (gl_VertexID & 1) == 0 ? -1. : 1.;
  vec2 s = scr(c), u = s - scr(a), v = scr(b) - s; u = length(u) > 1e-3 ? normalize(u) : vec2(0.); v = length(v) > 1e-3 ? normalize(v) : u; if (dot(u, u) < .5) u = v; if (dot(u, u) < .5) u = v = vec2(1., 0.);
  vec2 t = u + v; t = dot(t, t) > .02 ? normalize(t) : u; vec2 n = vec2(-t.y, t.x); float h = uW.y > 0. ? uW.y : uW.x + 1., m = min(1. / max(dot(n, vec2(-u.y, u.x)), .35), 1.8);
  float z = max(c.w - .006 - .005 * c.w, N); vL = vec3(side * h, aC.w, c.w < N ? 0. : 1.);
  gl_Position = c.w < N ? vec4(2., 2., 2., 1.) : vec4((s + n * side * h * m) / (.5 * uView.xy), uZ.x + uZ.y / z, 1.);
}`;
export const ribbonFS = VERSION + PRECISION + `
in vec3 vL; out vec4 o; uniform vec3 uView, uCol, uEdge; uniform vec2 uW, uDraw;  // draw: how far, strength; edge: next to the words the line fades out between these two x (css px), how much
void main() {
  float d = abs(vL.x), a = uW.y > 0. ? exp(-d * d / (uW.y * uW.y * .16)) * .26 : clamp((uW.x - d) * uView.z + .5, 0., 1.);
  float on = uDraw.x >= 1. ? 1. : smoothstep(uDraw.x, uDraw.x - .012, vL.y); a *= on * uDraw.y * vL.z * mix(1., smoothstep(uEdge.x, uEdge.y, gl_FragCoord.x / uView.z), uEdge.z);
  o = vec4(uCol * a, a);
}`;
