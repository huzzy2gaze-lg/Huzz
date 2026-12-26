// The view all around from the air above a block: a picture from Blender on the inside of a ball (tools/blender: views.json "around", pictures.sh).
// The home page (src/home.js) and the block pages (tools/pages/page.js) load this file only when a visitor asks for it. It needs nothing from the rest of the page.
//   openAround({ block, book, plan, onClose })   book, plan: functions that give the address of the form and of the numbered plan for a block
//   onClose(how, to): how = "back" when the browser went back, "link" when the visitor goes to the address "to"
import { EYES, RIMS } from "./around-data.js";
const { PI, sin, cos, tan, atan, atan2, hypot, min, max, abs, exp, round, floor } = Math, RAD = PI / 180;
const clamp = (v, a, b) => max(a, min(b, v)), lerp = (a, b, t) => a + (b - a) * t, soft = (t) => t * t * (3 - 2 * t), wait = (ms) => new Promise((ok) => setTimeout(ok, ms));
const NAMES = { "Main gate": [-3.862, 0.04, -3.898], "COMSATS University": [-4.35, 0.05, -4.95], "Park Road": [0.6, 0.03, -5.97], "Rawal Lake": [14.5, 0.08, -13.3], "Margalla Hills": [50, 4.3, -7] };
const START = { A: [25, -13], B: [28, -12], C: [42, -12] };                      // the first look: degrees from north to the east, and up. The block itself is in front, the hills behind it
const SUN = { A: 251, B: 19, C: 1 };                                                 // where the clouds start: the block lies in the sun for some seconds, then a cloud comes
const OWN = { A: [-3, -1.26], B: [0.55, 2.3], C: [-0.35, 0.15] };               // the name of the block itself stands here, inside its line (north, east)
const PARTS = 4, RIM = 8, WIDE = 8192, FINEST = 50;                                 // the sharp picture comes in four parts; each has a rim of 8 dots from its neighbours. FINEST: so many points of the screen for one degree, no more: the picture has 23 dots, on a fine screen 34
const EDGE = 16, LINE = 3;                                                          // metres: how far the light of the border goes, how wide the line on the ground is
const V = typeof __LAND_V__ === "string" ? "?v=" + __LAND_V__ : "";

const CSS = `
.air{position:fixed;inset:0;z-index:900;overflow:hidden;background:#06252A;color:#fff;opacity:0;transition:opacity .34s ease;touch-action:none;user-select:none;-webkit-user-select:none;font:400 17px/1.4 var(--body,"Instrument Sans",system-ui,sans-serif);--t:Gloock,"Gloock R",Georgia,serif;--g:max(20px,4.6vw,env(safe-area-inset-left,0px),env(safe-area-inset-right,0px))}
.air:focus{outline:none}.air.in{opacity:1}.air.out{opacity:0;transition-duration:.22s;pointer-events:none}.air *{box-sizing:border-box}
.air canvas{position:absolute;inset:0;width:100%;height:100%;cursor:grab;outline:none;opacity:0;transition:opacity .4s ease}.air.on canvas{opacity:1}.air canvas:active{cursor:grabbing}
.air-tags{position:absolute;inset:0;overflow:hidden;pointer-events:none;transition:opacity .4s ease}
.air-t{position:absolute;left:0;top:0;opacity:0;transition:opacity .25s ease;font-weight:600;font-size:15px;line-height:1;white-space:nowrap;color:#EAF1EE}.air-t.on{opacity:1}
.air-t span{position:absolute;left:0;bottom:34px;transform:translateX(-50%);background:rgba(6,37,42,.9);padding:8px 11px 7px;border-radius:5px}
.air-t::before{content:"";position:absolute;left:-.75px;bottom:0;width:1.5px;height:34px;background:linear-gradient(0deg,#EAF1EE,rgba(234,241,238,.55))}.air-t::after{content:"";position:absolute;left:-3.5px;top:-3.5px;width:7px;height:7px;border-radius:50%;background:#EAF1EE}
.air-t.b span{font:400 23px/1 var(--t);padding:6px 10px 5px}.air-t.go.on span{pointer-events:auto;cursor:pointer}.air-t svg{width:19px;height:19px;margin:0 -1px 0 7px;vertical-align:-3px}.air-t.me span{background:#B04761;font-size:27px;padding:7px 12px 6px}.air-t.me::before{background:#F2A0B2}
.air-top{position:absolute;left:0;right:0;top:0;display:flex;align-items:flex-start;gap:20px;padding:calc(18px + env(safe-area-inset-top,0px)) var(--g) 0;pointer-events:none}
.air-head{display:flex;align-items:center;gap:16px;min-width:0;padding:8px 22px 8px 8px;border-radius:10px;background:#06252A}
.air-top > *{pointer-events:auto}.air :is(button,a){font:inherit;color:inherit;-webkit-tap-highlight-color:transparent}.air button{margin:0;cursor:pointer}
.air .air-back{flex:none;display:inline-flex;align-items:center;gap:8px;min-height:50px;padding:0 17px 0 12px;border:0;border-radius:6px;background:rgba(234,241,238,.13);font-weight:600}
.air-say{margin:0;padding:0;line-height:1.3;font-size:16px;color:#D8E4E2;text-wrap:balance}.air-say b{display:block;font:400 26px/1.12 var(--t);color:#fff}.air-say .s,.air-note{display:none}
.air-tabs{margin-left:auto;flex:none;display:flex;padding:4px;border-radius:10px;background:#06252A}.air .air-tabs button{min-width:48px;height:44px;border:0;border-radius:7px;background:none;font:400 21px/1 var(--t);color:#D8E4E2}.air .air-tabs button[aria-pressed="true"]{background:#EAF1EE;color:#06252A}
.air-map{position:absolute;right:var(--g);top:calc(88px + env(safe-area-inset-top,0px));width:184px;padding:12px 14px;border-radius:10px;background:#06252A;pointer-events:none;opacity:0;transition:opacity .4s ease}.air.on .air-map{opacity:1}.air-map svg{display:block;width:100%;height:auto;overflow:visible}
.air-map path{fill:#5E8482;stroke:#06252A;stroke-width:.06}.air-map .me{fill:#D9738B}.air-map .cone{fill:url(#air-c);stroke:none}.air-map circle{fill:#fff;stroke:#06252A;stroke-width:.07}
.air-low{position:absolute;left:0;right:0;bottom:0;display:flex;align-items:center;gap:12px;padding:64px var(--g) calc(28px + env(safe-area-inset-bottom,0px));background:linear-gradient(0deg,rgba(6,37,42,.7),rgba(6,37,42,.4) 46%,rgba(6,37,42,0));pointer-events:none}.air-low > *{pointer-events:auto}
.air .air-b{display:inline-flex;align-items:center;justify-content:center;min-height:52px;padding:0 24px;border-radius:8px;font-weight:600;text-decoration:none;white-space:nowrap;border:1.5px solid rgba(255,255,255,.8);background:rgba(6,37,42,.5)}.air .air-b.rose{background:#B04761;border-color:#B04761}.air-b .s{display:none}
.air-turn{margin-left:auto;display:flex;border-radius:10px;overflow:hidden;background:#06252A}.air .air-turn button{width:52px;height:52px;padding:0;border:0;background:none;display:grid;place-items:center}
.air-hint{position:absolute;left:50%;top:65%;transform:translate(-50%,-50%);margin:0;padding:13px 20px;border-radius:10px;background:rgba(6,37,42,.9);font-weight:600;pointer-events:none;opacity:0;transition:opacity .35s ease;white-space:nowrap}.air-hint.on{opacity:1}
.air :focus-visible{outline:3px solid #F0C96A;outline-offset:2px}.air:not(.keys) canvas{outline:none}.air canvas:focus-visible{outline-offset:-5px;opacity:1}.air button:active,.air a:active{transform:scale(.975)}
@media (hover:hover){.air .air-back:hover{background:rgba(234,241,238,.24)}.air .air-b:not(.rose):hover{background:rgba(40,78,84,.8)}.air .rose:hover{background:#C2546F;border-color:#C2546F}.air-t.go span:hover{background:#284E54}.air .air-turn button:hover,.air .air-tabs button:not([aria-pressed="true"]):hover{background:rgba(234,241,238,.16)}}
@media (max-width:1020px){.air-map{width:132px;padding:9px 11px}}
@media (max-width:760px){.air{font-size:16px;--g:max(14px,env(safe-area-inset-left,0px),env(safe-area-inset-right,0px))}.air-top{gap:10px;padding-top:calc(10px + env(safe-area-inset-top,0px))}.air-head{gap:11px;padding:3px 14px 3px 3px}.air .air-back{width:46px;min-height:44px;padding:0;justify-content:center}.air-back span,.air-say .l{display:none}.air-say .s{display:inline}.air-say b{font-size:21px;white-space:nowrap}.air .air-tabs button{min-width:38px;height:40px;font-size:19px}
.air-map{top:calc(68px + env(safe-area-inset-top,0px));width:104px;padding:7px 9px}.air-note{display:block;grid-column:1/-1;margin:1px 2px 0;font-size:13px;line-height:1.25;color:#D8E4E2;white-space:nowrap}.air-low{display:grid;grid-template-columns:minmax(0,1.45fr) minmax(0,1fr);gap:9px;padding:56px 12px calc(12px + env(safe-area-inset-bottom,0px))}.air .air-b{padding:0 6px;min-height:50px}.air-b .l{display:none}.air-b .s{display:inline}.air-turn{grid-column:1/-1;grid-row:1;justify-self:end}.air .air-turn button{width:46px;height:46px}.air-t{font-size:14px}.air-t.b span{font-size:20px}}
@media (max-width:350px){.air-say b{font-size:17px}.air-note{font-size:12.5px}.air .air-tabs button{min-width:34px}.air .air-b{font-size:15px}}
@media (max-width:760px) and (max-height:520px){.air-map{display:none}.air-low{padding-top:30px}}
@media (min-width:600px) and (max-height:480px){.air-map{display:none}.air-top{padding-top:8px}.air-head{padding:3px 16px 3px 3px;gap:12px}.air .air-back{min-height:44px}.air-low{display:flex;padding-top:26px;padding-bottom:calc(10px + env(safe-area-inset-bottom,0px))}.air .air-b{min-height:46px;padding:0 18px}.air .air-turn button{height:46px}.air-say .l{display:inline}.air-say .s,.air-note{display:none}.air-say b{font-size:20px}.air-say{font-size:14px}.air-hint{top:70%}}
@media (prefers-reduced-motion:reduce){.air,.air *{transition-duration:.01s!important}}
`;

const VS = `#version 300 es
void main() { vec2 p = vec2((gl_VertexID << 1) & 2, gl_VertexID & 2); gl_Position = vec4(p * 2. - 1., 0., 1.); }`;
const FS = `#version 300 es
precision highp float; precision highp int;
uniform sampler2D tLow, t0, t1, t2, t3, tNoise, tRim;
uniform vec3 uF, uR, uU; uniform vec2 uView, uRange; uniform vec4 uHave; uniform vec3 uEye; uniform vec3 uWind, uRim; uniform float uW; // uRange: lowest and highest angle; uHave: how much of each sharp part is there; uWind: where the clouds are (north, east), how much shade; uRim: corner and 1 / size of the map of the border
out vec4 o;
vec4 cat(sampler2D t, vec2 u, vec2 gx, vec2 gy) {                                 // a sharper way between the dots when the picture is magnified (Catmull-Rom, five looks)
  vec2 s = vec2(textureSize(t, 0)), g = max(abs(gx), abs(gy)) * s; float big = max(g.x, g.y); vec4 a = textureGrad(t, u, gx, gy); if (big > .95) return a;
  vec2 p = u * s, c = floor(p - .5) + .5, f = p - c, w0 = f * (-.5 + f * (1. - .5 * f)), w1 = 1. + f * f * (-2.5 + 1.5 * f), w2 = f * (.5 + f * (2. - 1.5 * f)), w3 = f * f * (-.5 + .5 * f), w = w1 + w2;
  vec2 q0 = (c - 1.) / s, q1 = (c + w2 / w) / s, q2 = (c + 2.) / s;
  vec4 r = textureLod(t, vec2(q1.x, q0.y), 0.) * w.x * w0.y + textureLod(t, vec2(q0.x, q1.y), 0.) * w0.x * w.y + textureLod(t, q1, 0.) * w.x * w.y + textureLod(t, vec2(q2.x, q1.y), 0.) * w3.x * w.y + textureLod(t, vec2(q1.x, q2.y), 0.) * w.x * w3.y;
  r /= w.x * w0.y + w0.x * w.y + w.x * w.y + w3.x * w.y + w.x * w3.y; return mix(clamp(r, 0., 1.), a, smoothstep(.7, .95, big));
}
void main() {
  vec2 q = gl_FragCoord.xy / uView * 2. - 1.; vec3 d = normalize(uF + q.x * uR + q.y * uU), dx = dFdx(d), dy = dFdy(d); float c2 = max(d.x * d.x + d.z * d.z, 1e-6), c = sqrt(c2), span = uRange.y - uRange.x;
  vec2 t = vec2(atan(d.z, d.x) / 6.28318531 + .5, (uRange.y - asin(clamp(d.y, -1., 1.))) / span);
  vec2 gx = vec2((d.x * dx.z - d.z * dx.x) / c2 / 6.28318531, -dx.y / c / span), gy = vec2((d.x * dy.z - d.z * dy.x) / c2 / 6.28318531, -dy.y / c / span);
  vec4 a = textureGrad(tLow, t, gx, gy); float k = min(floor(t.x * ${PARTS}.), ${PARTS - 1}.), f = t.x * ${PARTS}. - k, R = ${RIM}. / (uW / ${PARTS}. + ${2 * RIM}.); // the part of the sharp picture, and the place in it
  vec2 s = vec2(R + f * (1. - 2. * R), t.y), z = vec2(${PARTS}. * (1. - 2. * R), 1.); float h = k < .5 ? uHave.x : k < 1.5 ? uHave.y : k < 2.5 ? uHave.z : uHave.w;
  if (h > 0.) { vec4 b = k < .5 ? cat(t0, s, gx * z, gy * z) : k < 1.5 ? cat(t1, s, gx * z, gy * z) : k < 2.5 ? cat(t2, s, gx * z, gy * z) : cat(t3, s, gx * z, gy * z); a = mix(a, b, h); }
  vec2 p = uEye.xz + d.xz * (uEye.y / max(-d.y, .02)), m = (p - uRim.xy) * uRim.z; float land = smoothstep(.02, .03, -d.y), far = length(p - uEye.xz); // p: the point of the ground
  float n = texture(tNoise, (p - uWind.xy) / 7.3).r * .66 + texture(tNoise, (p.yx - uWind.yx * 1.1) / 3.1 + .37).r * .34, sh = smoothstep(.50, .68, n) * (1. - smoothstep(3., 9., far)) * uWind.z * land;
  a.rgb *= mix(vec3(1.), vec3(.57, .64, .72), sh);                               // the shade of the clouds goes over the land. Far away it would be thin lines
  float s_ = (texture(tRim, m).r * 255. - 128.) / 127. * ${EDGE}., e = max(fwidth(s_), 1e-4), w = max(${LINE}. * .5, 1.3 * e); // metres from the border of the block, + is inside. The line lies on the ground: it gets thinner far away, but not less than 2.6 points
  a.rgb *= mix(vec3(1.), vec3(.78, .79, .79), smoothstep(-1., -${EDGE}. * .8, s_) * land * (1. - smoothstep(1.2, 4.5, far))); // the land around the block is a little darker
  a.rgb = mix(a.rgb, vec3(.93, .47, .59), smoothstep(${EDGE}., 0., abs(s_)) * step(0., s_) * .20 * land * (1. - smoothstep(1., 2.4, far)));
  a.rgb = mix(a.rgb, vec3(.957, .56, .665), (1. - smoothstep(w - .5 * e, w + .5 * e, abs(s_))) * land * (1. - smoothstep(2.5, 3.6, far)) * .96);
  o = vec4(a.rgb, 1.);
}`;

function program(gl) {
  const p = gl.createProgram(); for (const [t, s] of [[gl.VERTEX_SHADER, VS], [gl.FRAGMENT_SHADER, FS]]) { const q = gl.createShader(t); gl.shaderSource(q, s); gl.compileShader(q); gl.attachShader(p, q); }
  gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error("around: " + (gl.getAttachedShaders(p).map((s) => gl.getShaderInfoLog(s)).join(" ") || gl.getProgramInfoLog(p)));
  gl.useProgram(p); const at = {}; for (let i = 0, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i < n; i++) { const u = gl.getActiveUniform(p, i); at[u.name] = gl.getUniformLocation(p, u.name); }
  ["tLow", "t0", "t1", "t2", "t3", "tNoise", "tRim"].forEach((n, i) => at[n] && gl.uniform1i(at[n], i)); return at;
}
function noise(gl) { // soft spots that repeat: the clouds
  const n = 128, a = new Float32Array(n * n); let seed = 7; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  for (const [cells, w] of [[4, 0.52], [8, 0.27], [16, 0.14], [32, 0.07]]) { const g = Array.from({ length: cells * cells }, rnd); for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const u = (x / n) * cells, v = (y / n) * cells, i = floor(u), j = floor(v), s = soft(u - i), t = soft(v - j), at = (p, q) => g[(q % cells) * cells + (p % cells)]; a[y * n + x] += w * lerp(lerp(at(i, j), at(i + 1, j), s), lerp(at(i, j + 1), at(i + 1, j + 1), s), t); } }
  const b = Uint8Array.from(a, (v) => clamp((v - 0.5) * 1.7 + 0.5, 0, 1) * 255), t = gl.createTexture(); gl.activeTexture(gl.TEXTURE5); gl.bindTexture(gl.TEXTURE_2D, t); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1); gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, n, n, 0, gl.RED, gl.UNSIGNED_BYTE, b); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 4); gl.generateMipmap(gl.TEXTURE_2D);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); return t;
}
// the border of the block as a small map: how far is a point of the ground from the border (metres, + inside, at most EDGE). The shader draws the line and the light with it
function border(gl, rings, old) {
  const N = 1024, U = 337.3143, X = rings.flatMap((r) => r.filter((_, i) => !(i % 2))), Z = rings.flatMap((r) => r.filter((_, i) => i % 2)), rim = (EDGE * 1.5) / U, x0 = min(...X) - rim, z0 = min(...Z) - rim, size = max(max(...X) - x0, max(...Z) - z0) + rim, d = new Float32Array(N * N).fill(EDGE), out = new Uint8Array(N * N), k = N / size, R = (EDGE / U) * k;
  const cross = Array.from({ length: N }, () => []);
  for (const r of rings) for (let i = 0; i < r.length; i += 2) {
    const j = (i + 2) % r.length, ax = (r[i] - x0) * k - 0.5, az = (r[i + 1] - z0) * k - 0.5, bx = (r[j] - x0) * k - 0.5, bz = (r[j + 1] - z0) * k - 0.5, vx = bx - ax, vz = bz - az, L = vx * vx + vz * vz || 1e-9;
    for (let y = max(0, floor(min(az, bz) - R)); y <= min(N - 1, max(az, bz) + R + 1); y++) for (let x = max(0, floor(min(ax, bx) - R)); x <= min(N - 1, max(ax, bx) + R + 1); x++) { const t = clamp(((x - ax) * vx + (y - az) * vz) / L, 0, 1), q = (hypot(x - ax - vx * t, y - az - vz * t) / k) * U; if (q < d[y * N + x]) d[y * N + x] = q; }
    for (let y = max(0, floor(min(az, bz)) + 1); y <= min(N - 1, floor(max(az, bz))); y++) cross[y].push(ax + (vx * (y - az)) / vz);
  }
  for (let y = 0; y < N; y++) { const c = cross[y].sort((a, b) => a - b); for (let x = 0, i = 0; x < N; x++) { while (i < c.length && c[i] <= x) i++; out[y * N + x] = 128 + (i % 2 ? 1 : -1) * round((d[y * N + x] / EDGE) * 127); } }
  const t = old || gl.createTexture(), T = gl.TEXTURE_2D; gl.activeTexture(gl.TEXTURE6); gl.bindTexture(T, t); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1); gl.texImage2D(T, 0, gl.R8, N, N, 0, gl.RED, gl.UNSIGNED_BYTE, out); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 4); gl.generateMipmap(T); gl.texParameteri(T, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(T, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(T, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  return { t, at: [x0, z0, 1 / size] };
}
async function bitmap(url, signal) {
  const r = await fetch(url, { signal }); if (!r.ok) throw new Error(url + " " + r.status); const b = await r.blob(), opt = { premultiplyAlpha: "none", colorSpaceConversion: "none" };
  try { return await createImageBitmap(b, opt); } catch { try { return await createImageBitmap(b); } catch { const i = new Image(); i.src = URL.createObjectURL(b); await i.decode(); URL.revokeObjectURL(i.src); i.close = () => {}; return i; } }
}
const SVG = (d) => `<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
const LOOK = SVG('<path d="M8.6 15.7C5.5 15.1 3.4 13.7 3.4 12c0-2.3 3.8-4.2 8.6-4.2s8.6 1.9 8.6 4.2c0 2-2.9 3.7-6.8 4.1"/><path d="m16.2 13.2-2.8 2.9 2.9 2.8"/>'); // there is a view from this block too: a tap on its name goes there
const files = (b, fine) => { const f = "/land/round-" + b.toLowerCase(); return { low: `${f}-s.webp${V}`, parts: Array.from({ length: PARTS }, (_, i) => `${f}-${fine ? "x" : ""}${i + 1}.webp${V}`) }; };
export const ahead = (b) => { fetch(files(b).low).catch(() => {}); };              // the visitor's pointer is on the button: the first picture loads already

let open = null;
export function openAround({ block = "A", book = (b) => "/#book-" + b.toLowerCase(), plan = (b) => "/#plan-" + b.toLowerCase(), onClose = () => {}, look } = {}) {
  if (open) return open;
  const el = document.createElement("div"), calm = matchMedia("(prefers-reduced-motion: reduce)").matches, before = document.activeElement, stop = new AbortController(), button = (k, name, d) => `<button type="button" data-air="${k}" aria-label="${name}">${SVG(d)}</button>`;
  el.className = "air"; el.tabIndex = -1; /* a click beside the buttons keeps the keys here */ el.setAttribute("role", "dialog"); el.setAttribute("aria-modal", "true");
  el.innerHTML = `<style>${CSS}</style><canvas tabindex="0" role="img"></canvas><div class="air-tags" aria-hidden="true"></div><div class="air-map" aria-hidden="true"></div>
    <div class="air-top"><div class="air-head"><button type="button" class="air-back" data-air="close" aria-label="Back to the page">${SVG('<path d="M19 12H5M11 6l-6 6 6 6"/>')}<span>Back</span></button><p class="air-say" aria-live="polite"><b></b><span class="l">3D picture of the finished plan. Site work is in&nbsp;progress.</span></p></div>
      <div class="air-tabs" role="group" aria-label="Look around from above a block">${Object.keys(EYES).map((b) => `<button type="button" data-air="${b}" aria-label="Block ${b}">${b}</button>`).join("")}</div></div>
    <div class="air-low"><a class="air-b rose" data-air="book"></a><a class="air-b" data-air="plan">See its plots</a>
      <div class="air-turn" role="group" aria-label="Turn and zoom">${button("left", "Turn left", '<path d="M15 5l-7 7 7 7"/>')}${button("right", "Turn right", '<path d="M9 5l7 7-7 7"/>')}${button("in", "Zoom in", '<path d="M12 5v14M5 12h14"/>')}${button("out", "Zoom out", '<path d="M5 12h14"/>')}</div><p class="air-note">3D picture of the plan. Site work is in progress.</p></div>
    <p class="air-hint"></p>`;
  const q = (s) => el.querySelector(s), canvas = q("canvas"), tagbox = q(".air-tags"), hint = q(".air-hint"), tabs = q(".air-tabs"), low = q(".air-low"), bar = q(".air-turn");
  let gl = null, U = null; try { gl = canvas.getContext("webgl2", { antialias: false, alpha: false, powerPreference: "high-performance" }); if (gl) { U = program(gl); noise(gl); } } catch (e) { console.warn(e.message); gl = null; } if (!gl) return null;
  const sharp = gl.getExtension("EXT_texture_filter_anisotropic"), limit = gl.getParameter(gl.MAX_TEXTURE_SIZE), net = navigator.connection || {}, thrifty = min(screen.width, screen.height) < 700 || net.saveData || /2g|3g/.test(net.effectiveType || ""), // thrifty: only the parts in view
    fine = !thrifty && limit >= 4096 && matchMedia("(pointer: fine)").matches && (innerWidth * (devicePixelRatio || 1)) / 78 > 26;   // the screen has more points for one degree than the normal picture has dots
  const S = { block: null, yaw: 0, pitch: -14, fov: 60, vy: 0, vp: 0, t: 0, wind: 0, raf: 0, auto: !calm, dead: false, grab: null, zoom: 0, aim: null, key: "", drawn: 0, dirty: false, low: null, w: WIDE, tex: [], on: [0, 0, 0, 0], have: [0, 0, 0, 0] };

  // ---- the camera. The width of the view is chosen, the height follows; a tall phone sees less to the sides
  const rest = () => { const a = el.clientWidth / el.clientHeight; return a < 0.62 ? 43 : a < 0.95 ? 56 : a < 1.25 ? 64 : 78; }, high = (fov) => (2 * atan(tan((fov / 2) * RAD) * (el.clientHeight / el.clientWidth))) / RAD;
  const widest = () => { const [lo, hi] = EYES[S.block].range; return min(98, (2 * atan(tan(((hi - lo - 6) / 2) * RAD) * (el.clientWidth / el.clientHeight))) / RAD); }, tightest = () => max(20, el.clientWidth / (fine ? FINEST * 1.4 : FINEST));
  const cam = () => { const a = el.clientWidth / el.clientHeight, tx = tan((S.fov / 2) * RAD), ty = tx / a, y = S.yaw * RAD, p = S.pitch * RAD; return { f: [cos(p) * cos(y), sin(p), cos(p) * sin(y)], r: [-sin(y), 0, cos(y)], u: [-sin(p) * cos(y), cos(p), -sin(p) * sin(y)], tx, ty }; };
  const tame = () => { const [lo, hi] = EYES[S.block].range, v = high(S.fov) / 2 + 1; S.pitch = hi - v > lo + v ? clamp(S.pitch, lo + v, hi - v) : (lo + hi) / 2; S.yaw = ((((S.yaw + 180) % 360) + 360) % 360) - 180; };

  // ---- pictures: first a small one, then the sharp parts, the part in front of the visitor first
  const put = (unit, b, wrap) => {
    const t = gl.createTexture(), T = gl.TEXTURE_2D; gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(T, t); gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE); gl.texImage2D(T, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, b); gl.generateMipmap(T);
    gl.texParameteri(T, gl.TEXTURE_WRAP_S, wrap ? gl.REPEAT : gl.CLAMP_TO_EDGE); gl.texParameteri(T, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE); gl.texParameteri(T, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); if (sharp) gl.texParameterf(T, sharp.TEXTURE_MAX_ANISOTROPY_EXT, min(8, gl.getParameter(sharp.MAX_TEXTURE_MAX_ANISOTROPY_EXT))); b.close && b.close(); return t;
  };
  const away = (i) => abs(((((i + 0.5) / PARTS) * 360 - 180 - S.yaw + 540) % 360) - 180), drop = (i) => { gl.deleteTexture(S.tex[i]); S.tex[i] = null; S.on[i] = S.have[i] = 0; };
  let turn = 0, going = false; // going: a change to another block is under way
  const dark = (v) => { canvas.style.opacity = tagbox.style.opacity = v; };
  async function show(b) {
    if (b === S.block && !going) return; const my = ++turn, F = files(b, fine), first = !S.block; let low;
    if (b === S.block) { going = false; dark(""); hint.classList.remove("on"); S.aim = null; S.zoom = min(rest(), widest()); wake(); return sharpen(my, F); } // back to the block that is still on the screen, before the other one is there
    going = true;
    const slow = setTimeout(() => my === turn && say("One moment, the picture loads.", 1e6), first ? 260 : 1100);
    if (!first && !calm) { const [x, , z] = EYES[S.block].at, [X, , Z] = EYES[b].at; S.vy = S.vp = 0; S.aim = [((atan2(Z - z, X - x) / RAD - S.yaw + 900) % 360) - 180, -7 - S.pitch]; S.zoom = max(tightest(), S.fov * 0.64); wake(); } // from block to block: first the look goes there
    try { [low] = await Promise.all([bitmap(F.low, stop.signal), wait(first || calm ? 0 : 430)]); } catch { clearTimeout(slow); if (!S.dead && my === turn) { going = false; if (first) { clearTimeout(late); el.classList.add("in"); } say("The picture does not load. Please try again.", first ? 1e6 : 4200); if (!first) { dark(""); S.zoom = min(rest(), widest()); wake(); return sharpen(my, files(S.block, fine)); } } return; }
    clearTimeout(slow); if (!first && my === turn && !S.dead) { dark(0); await wait(calm ? 0 : 260); } if (my !== turn || S.dead) return low.close && low.close(); going = false; dark(""); hint.classList.remove("on");                              // "One moment" and "does not load" end here. Then down to dark, and up again above the other block
    [0, 1, 2, 3].forEach((i) => S.tex[i] && drop(i)); if (S.low) gl.deleteTexture(S.low); S.low = put(0, low, true); S.block = b; S.wind = calm ? 0 : SUN[b] || 0; dress(b); [S.yaw, S.pitch] = (first && look) || START[b] || [-20, -13]; if (el.clientWidth / el.clientHeight < 0.62) { S.pitch -= 7; if (!(first && look)) S.yaw -= 8; } /* a tall phone: more land, less sky. The view is narrow and turns to the right by itself, so it starts more to the left: the name of the block stays longer */ S.zoom = min(rest(), widest()); S.fov = min(S.zoom * (calm ? 1 : 1.16), widest()); if (calm) S.fov = S.zoom; S.auto = !calm && !used; S.dirty = true; el.classList.add("in", "on"); wake();
    if (first && !used) { say(matchMedia("(pointer:coarse)").matches ? "Swipe to look around" : "Drag to look around", 4200); }
    return sharpen(my, F);
  }
  async function sharpen(my, F) { // the sharp parts of the block on the screen
    const bad = [0, 0, 0, 0];
    while (my === turn && !S.dead) {
      const todo = [0, 1, 2, 3].filter((i) => !S.on[i] && bad[i] < 2 && away(i) < (thrifty ? 53 : 75) + S.fov / 2).sort((a, c) => away(a) - away(c)), i = todo[0]; if (i === undefined) { if (bad.every((n) => n > 1)) return; await wait(300); continue; }
      try { const m = await bitmap(F.parts[i], stop.signal); if (my !== turn || S.dead || m.height > limit) return void (m.close && m.close()); S.w = (m.width - 2 * RIM) * PARTS; S.tex[i] = put(1 + i, m, false); S.on[i] = 1; const all = [0, 1, 2, 3].filter((k) => S.on[k]).sort((a, c) => away(c) - away(a)); if (all.length > 3) drop(all[0]); wake(); /* never more than three in the memory */ } catch { bad[i]++; /* the small picture stays there */ }
      await wait(40);
    }
  }
  let mute = 0; const say = (t, ms) => { hint.textContent = t; hint.classList.add("on"); clearTimeout(mute); mute = setTimeout(() => hint.classList.remove("on"), ms); };

  // ---- the words, the names, the lines and the small map of this block
  let tags = [], edge = null;
  function dress(b) {
    const [x, y, z] = EYES[b].at, m = round((y * 337.3) / 10) * 10; el.setAttribute("aria-label", `Look around from the air above Block ${b}`); q(".air-say b").innerHTML = `<span class="l">${m} metres above</span><span class="s">Above</span> Block ${b}`;
    canvas.setAttribute("aria-label", `The land around Block ${b}, seen from ${m} metres above the ground: the Margalla Hills in the north, Rawal Lake in the north-west, Park Road and COMSATS University in the west. The arrow keys turn the view, plus and minus change the zoom.`);
    for (const t of el.querySelectorAll(".air-tabs button")) t.setAttribute("aria-pressed", String(t.dataset.air === b));
    const B = q('[data-air="book"]'); B.innerHTML = `<span>Book a call<span class="l"> about</span><span class="s">:</span> Block ${b}</span>`; B.href = book(b); q('[data-air="plan"]').href = plan(b);
    const mid = ([r]) => { let a = 0, cx = 0, cz = 0; for (let i = 0; i < r.length; i += 2) { const j = (i + 2) % r.length, w = r[i] * r[j + 1] - r[j] * r[i + 1]; a += w; cx += (r[i] + r[j]) * w; cz += (r[i + 1] + r[j + 1]) * w; } return [cx / (3 * a), 0.02, cz / (3 * a)]; };
    tagbox.textContent = ""; tags = [...Object.entries(NAMES), ...Object.keys(RIMS).map((k) => ["Block " + k, k === b ? [OWN[b][0], 0.02, OWN[b][1]] : mid(RIMS[k])])].map(([n, p]) => { const e = document.createElement("div"), d = [p[0] - x, p[1] - y, p[2] - z], l = hypot(...d); const k = /^Block (.)/.exec(n), me = k && k[1] === b, go = k && !me && EYES[k[1]]; e.className = "air-t" + (k ? " b" : "") + (go ? " go" : "") + (me ? " me" : ""); e.innerHTML = go ? `<span data-air="${k[1]}">${n}${LOOK}</span>` : `<span>${n}</span>`; tagbox.append(e); return { e, d: d.map((k) => k / l), w: e.firstChild.offsetWidth }; });
    edge = border(gl, RIMS[b], edge && edge.t); gl.uniform3f(U.uRim, ...edge.at);
    const M = (r) => { let d = ""; for (let i = 0; i < r.length; i += 2) d += (i ? "L" : "M") + r[i].toFixed(2) + " " + r[i + 1].toFixed(2); return d + "Z"; };   // the small map lies like the numbered plan: north is on the right
    q(".air-map").innerHTML = `<svg viewBox="-5 -4.1 9.9 8.2"><defs><radialGradient id="air-c" gradientUnits="userSpaceOnUse" cx="0" cy="0" r="3.4"><stop stop-color="#fff" stop-opacity=".9"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></radialGradient></defs>${Object.keys(RIMS).map((k) => RIMS[k].map((r) => `<path${k === b ? ' class="me"' : ""} d="${M(r)}"/>`).join("")).join("")}<g><path class="cone"/><circle r=".22"/></g></svg>`;
  }
  // ---- one frame
  function draw() {
    const w = el.clientWidth, h = el.clientHeight, d = min(devicePixelRatio || 1, 2), W = round(w * d), Q = round(h * d), c = cam(), E = EYES[S.block]; if (canvas.width !== W || canvas.height !== Q) { canvas.width = W; canvas.height = Q; }
    gl.viewport(0, 0, W, Q); gl.uniform3f(U.uF, ...c.f); gl.uniform3f(U.uR, ...c.r.map((k) => k * c.tx)); gl.uniform3f(U.uU, ...c.u.map((k) => k * c.ty)); gl.uniform2f(U.uView, W, Q); gl.uniform2f(U.uRange, E.range[0] * RAD, E.range[1] * RAD); gl.uniform4f(U.uHave, ...S.have.map(soft)); gl.uniform3f(U.uEye, ...E.at); gl.uniform3f(U.uWind, S.wind * 0.05, S.wind * 0.11, calm ? 0 : 0.55); gl.uniform1f(U.uW, S.w);
    gl.drawArrays(gl.TRIANGLES, 0, 3); const key = [S.block, S.yaw, S.pitch, S.fov, w, h].join(); if (key === S.key) return; S.key = key;   // only the clouds moved
    const at = (v) => { const f = v[0] * c.f[0] + v[1] * c.f[1] + v[2] * c.f[2]; return [f, ((v[0] * c.r[0] + v[2] * c.r[2]) / f / c.tx + 1) * 0.5 * w, (1 - (v[0] * c.u[0] + v[1] * c.u[1] + v[2] * c.u[2]) / f / c.ty) * 0.5 * h]; };
    const from = tabs.offsetTop + tabs.offsetHeight + 76, foot = low.offsetTop + bar.offsetTop - 6, M = q(".air-map"), used_ = M.offsetHeight ? [[M.offsetLeft - 8, 1e5, 0, M.offsetTop + M.offsetHeight + 8]] : []; for (const t of tags) { const [f, x, y] = at(t.d); let on = f > 0.05 && x > t.w / 2 + 8 && x < w - t.w / 2 - 8 && y > from && y < foot; if (on) { const r = [x - t.w / 2 - 8, x + t.w / 2 + 8, y - 70, y - 28], l = [x - 5, x + 5, y - 34, y + 5], hit = (a, u) => a[0] < u[1] && a[1] > u[0] && a[2] < u[3] && a[3] > u[2]; if (used_.some((u) => hit(r, u) || hit(l, u))) on = false; else used_.push(r, l); } t.e.classList.toggle("on", on); if (f > 0.05) t.e.style.transform = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px)`; }
    const a = (S.fov / 2) * RAD, R = 3.4, g = q(".air-map g"), [cx, cy] = [(R * cos(a)).toFixed(3), (R * sin(a)).toFixed(3)]; g.setAttribute("transform", `translate(${E.at[0]} ${E.at[2]}) rotate(${S.yaw.toFixed(2)})`); g.firstChild.setAttribute("d", `M0 0L${cx} -${cy}A${R} ${R} 0 0 1 ${cx} ${cy}Z`);
  }
  const wake = () => { if (!S.raf && !S.dead) S.raf = requestAnimationFrame(tick); };
  function tick(now) {
    S.raf = 0; if (S.dead || !S.block) return; const dt = S.t ? min(0.05, (now - S.t) / 1000) : 1 / 60; S.t = now; let go = S.dirty; S.dirty = false;
    if (S.auto && !S.zoom) { S.yaw += 1.7 * dt; go = true; }
    if (!S.grab && (abs(S.vy) > 0.4 || abs(S.vp) > 0.4)) { S.yaw += S.vy * dt; S.pitch += S.vp * dt; const k = exp(-dt / 0.32); S.vy *= k; S.vp *= k; go = true; }
    if (S.aim) { const k = 1 - exp(-dt / 0.13); S.yaw += S.aim[0] * k; S.pitch += S.aim[1] * k; S.aim = S.aim.map((v) => v * (1 - k)); go = true; if (abs(S.aim[0]) + abs(S.aim[1]) < 0.02) S.aim = null; }
    if (S.zoom) { S.fov = lerp(S.fov, S.zoom, 1 - exp(-dt / 0.2)); go = true; if (abs(S.fov - S.zoom) < 0.03) { S.fov = S.zoom; S.zoom = 0; } }
    for (let i = 0; i < PARTS; i++) if (S.on[i] && S.have[i] < 1) { S.have[i] = min(1, S.have[i] + dt / 0.5); go = true; }
    if (!calm) S.wind += dt; if (go) tame(); if (go || (!calm && now - S.drawn > 30)) { S.drawn = now; draw(); } if (go || !calm) wake(); else S.t = 0;   // when only the clouds move, 30 pictures in a second are enough
  }
  // ---- the hand, the wheel, the keys
  let used = false; const on = (t, n, f, o) => t.addEventListener(n, f, { signal: stop.signal, ...o }), fingers = new Map(), zoomBy = (k) => { S.zoom = clamp((S.zoom || S.fov) * k, tightest(), widest()); wake(); };
  const touch = () => { S.auto = false; if (!used) { used = true; if (S.block) hint.classList.remove("on"); } }, step = (a, b) => { touch(); if (!S.block) return; if (calm) { S.yaw += a; S.pitch += b; } else S.aim = [(S.aim ? S.aim[0] : 0) + a, (S.aim ? S.aim[1] : 0) + b]; S.dirty = true; wake(); };
  on(canvas, "pointerdown", (e) => { canvas.setPointerCapture(e.pointerId); fingers.set(e.pointerId, [e.clientX, e.clientY]); S.vy = S.vp = 0; S.aim = null; S.grab = { t: e.timeStamp }; touch(); });
  on(canvas, "pointermove", (e) => {
    const a = fingers.get(e.pointerId); if (!a || !S.block) return; const b = [e.clientX, e.clientY], k = S.fov / el.clientWidth;
    if (fingers.size > 1) { const o = [...fingers].find(([n]) => n !== e.pointerId)[1], was = hypot(a[0] - o[0], a[1] - o[1]), is = hypot(b[0] - o[0], b[1] - o[1]); if (was > 8 && is > 8) { S.zoom = 0; S.fov = clamp((S.fov * was) / is, tightest(), widest()); } }
    else { const dy = -(b[0] - a[0]) * k, dp = (b[1] - a[1]) * k, dt = max(8, e.timeStamp - S.grab.t) / 1000; S.yaw += dy; S.pitch += dp; S.vy = lerp(S.vy, dy / dt, 0.4); S.vp = lerp(S.vp, dp / dt, 0.4); S.grab.t = e.timeStamp; }
    fingers.set(e.pointerId, b); S.dirty = true; wake();
  });
  const letGo = (e) => { if (!fingers.delete(e.pointerId) || fingers.size) return; if (e.timeStamp - S.grab.t > 90 || calm) S.vy = S.vp = 0; S.vy = clamp(S.vy, -200, 200); S.vp = clamp(S.vp, -110, 110); S.grab = null; wake(); }; on(canvas, "pointerup", letGo); on(canvas, "pointercancel", letGo);
  on(el, "wheel", (e) => { e.preventDefault(); touch(); if (S.block) zoomBy(exp(clamp(e.deltaY, -240, 240) * (e.ctrlKey ? 0.008 : 0.0016))); }, { passive: false }); on(el, "touchmove", (e) => e.preventDefault(), { passive: false });
  on(el, "keydown", (e) => {
    el.classList.add("keys");                                                      // from now on the frame shows where the keys go
    const k = e.key, by = S.fov / 4, own = e.target.closest("button,a"); if (k === "Escape") { e.preventDefault(); e.stopPropagation(); return close(); }
    if (k === "Tab") { const f = [...el.querySelectorAll("canvas,button,a")].filter((n) => n.offsetParent), i = f.indexOf(document.activeElement); if (e.shiftKey ? i <= 0 : i === f.length - 1 || i < 0) { e.preventDefault(); f[e.shiftKey ? f.length - 1 : 0].focus(); } return; }
    const m = { ArrowLeft: [-by, 0], ArrowRight: [by, 0], ArrowUp: [0, by / 2], ArrowDown: [0, -by / 2] }[k]; if (m) { e.preventDefault(); step(...m); } else if (S.block && (k === "+" || k === "=")) zoomBy(0.8); else if (S.block && k === "-") zoomBy(1.25); else if (/^(PageUp|PageDown|Home|End)$/.test(k) || (k === " " && !own)) e.preventDefault(); // the page behind does not scroll
  });
  on(el, "click", (e) => {
    const b = e.target.closest("[data-air]"); if (!b) return; const a = b.dataset.air; if (b.href) { if (e.metaKey || e.ctrlKey || e.shiftKey) return; e.preventDefault(); return close("link", b.getAttribute("href")); }
    if (a === "close") close(); else if (a === "left") step(-S.fov / 2.5, 0); else if (a === "right") step(S.fov / 2.5, 0); else { touch(); if (/^[A-H]$/.test(a)) { show(a); if (b.tagName !== "BUTTON") canvas.focus({ preventScroll: true }); } else if (S.block) zoomBy(a === "in" ? 0.75 : 1.34); }
  });
  on(window, "resize", () => { if (S.block) { S.zoom = 0; S.fov = min(rest(), widest()); S.dirty = true; wake(); } }); on(canvas, "webglcontextlost", (e) => { e.preventDefault(); close(); });
  function close(how, to) {
    if (S.dead) return; S.dead = true; open = null; stop.abort(); cancelAnimationFrame(S.raf); clearTimeout(mute); clearTimeout(late); el.inert = true; el.classList.add("out"); el.classList.remove("in");
    setTimeout(() => { el.remove(); const x = gl.getExtension("WEBGL_lose_context"); x && x.loseContext(); }, how === "now" || calm ? 0 : 240); if (how !== "link" && before && before.isConnected && before.focus) before.focus({ preventScroll: true }); onClose(how, to);
  }
  document.body.append(el); canvas.focus({ preventScroll: true }); const late = setTimeout(() => { if (!S.block && !S.dead) { el.classList.add("in"); say("One moment, the picture loads.", 1e6); } }, 260); show(EYES[block] ? block : "A");
  open = { el, close, show, state: S }; return open;
}
