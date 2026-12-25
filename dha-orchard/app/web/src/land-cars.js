// The small cars of the first picture (src/land.js): they drive on Park Road, on the main boulevard and on the two large roads beside the scheme.
// Each car is a short soft stroke along its road. By day it has its colour, darker where a cloud takes the sun away. In the dark it has its lights: warm white ones with a pale pool on the road before it, red ones behind.
// The lines come from the open map and from our plan (tools/blender/drive.py), always in the direction of the traffic. The cars drive with the wind of the living light (src/land-life.js), so they rest when it rests.
import { program } from "./land-gl.js";
import { smooth } from "./land-path.js";
import { SUNAT } from "./land-shaders.js";
import ROADS from "./drive.json";

const SPEED = 0.062, GAP = { park: 0.34, avenue: 0.5, east: 0.52, south: 0.36 };  // 1 = 337 m: 21 metres in a second; one car on so much road
const PAINT = [[0.96, 0.96, 0.94], [0.96, 0.96, 0.94], [0.96, 0.96, 0.94], [0.82, 0.84, 0.86], [0.82, 0.84, 0.86], [0.5, 0.52, 0.55], [0.72, 0.3, 0.24]]; // most cars here are white or silver
const HEAD = [1, 0.95, 0.85], TAIL = [0.95, 0.22, 0.12], POOL = [1, 0.9, 0.7];      // the head lights are whiter than the golden street lamps, so the eye finds them
const BODY = [0.0085, 0.0044], LAMP = [0.0165, 0.0062], BACK = [0.0105, 0.0052], GLOW = [0.056, 0.024], END = 0.25; // half length and half width: a car, its lights in front and behind, the pool of light. END: at the end of its road a car goes away softly
const VS = `#version 300 es
precision highp float; layout(location=0) in vec4 aP; layout(location=1) in vec4 aC; layout(location=2) in vec3 aD; uniform mat4 uVP; uniform vec2 uZ; uniform vec4 uPx; out vec4 vC; flat out vec4 vL;
precision highp sampler2D; uniform sampler2D tCloud; uniform vec4 uWind, uLamp, uLife; ${SUNAT((at) => `textureLod(tCloud, ${at}, 1.)`)} // aP: place and half width; aD: the way it drives (x, z) and its half length; uPx: dots of the screen for one unit at distance 1, the smallest half width, half the screen in dots
void main() {
  vec4 p = uVP * vec4(aP.xyz, 1.), q = uVP * vec4(aP.xyz + vec3(aD.x, 0., aD.y) * .01, 1.); float r = aP.w * uPx.x / p.w, k = max(r, uPx.y), z = max(p.w * .995 - .006, .02);
  vec2 d = (q.xy / q.w - p.xy / p.w) * uPx.zw * 100.; float m = length(d); vL = vec4(max(k, aD.z * m), k, m > 0. ? d / m : vec2(1., 0.)); // the stroke on the screen: half length, half width, direction
  float s = uLife.w * smoothstep(uLamp.x - 1.3, uLamp.x + .9, aP.y) * mix(sunAt(aP.xz), 1., .4 * uLife.z); vec3 sun = mix(vec3(1., .93, .84), vec3(.97, .83, .66), uLife.z), shade = mix(vec3(.50, .56, .61), vec3(.13, .22, .40), uLife.y); // the light that lies on the land there, as white walls have it in the pictures
  vC = vec4(aC.rgb * (max(aC.r, aC.g) > aC.a + .001 ? vec3(1.) : mix(shade, sun, s)), aC.a) * mix(1., r / k, .55); gl_PointSize = 2. * vL.x + .6 * k + 1.; gl_Position = p.w < .05 ? vec4(2., 2., 2., 1.) : vec4(p.xy / p.w, uZ.x + uZ.y / z, 1.); // far away a car gets paler, not smaller than a dot: so it does not flicker
}`;
const FS = `#version 300 es
precision highp float; in vec4 vC; flat in vec4 vL; out vec4 o;
void main() {
  vec2 q = (gl_PointCoord - .5) * vec2(1., -1.) * (2. * vL.x + .6 * vL.y + 1.); float d = length(vec2(max(abs(dot(q, vL.zw)) - vL.x + vL.y, 0.), dot(q, vec2(-vL.w, vL.z)))) / vL.y;
  o = vC * (vC.a > 0. ? smoothstep(1.3, .3, d) : pow(max(0., 1. - d * d), 2.));                       // a colour without cover is light: it is added
}`;

export function makeCars({ gl, groundAt }) {
  const prog = program(gl, VS, FS), vao = gl.createVertexArray(), buf = gl.createBuffer(); let seed = 7; const dice = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const cars = Object.entries(ROADS).flatMap(([name, lanes]) => lanes.flatMap((l) => {
    const p = []; for (let i = 0; i < l.length; i += 2) p.push([l[i], groundAt(l[i], l[i + 1]) + 0.004, l[i + 1]]);
    const s = [0]; for (let i = 1; i < p.length; i++) s.push(s[i - 1] + Math.hypot(p[i][0] - p[i - 1][0], p[i][2] - p[i - 1][2]));
    const road = { p, s, long: s[s.length - 1] }, n = Math.round(road.long / GAP[name]);
    return Array.from({ length: n }, (_, i) => ({ road, at: ((i + dice() * 0.8) / n) * road.long, quick: 0.86 + 0.28 * dice(), paint: PAINT[Math.floor(dice() * PAINT.length)], i: 0 }));
  }));
  const data = new Float32Array(cars.length * 3 * 11);
  gl.bindVertexArray(vao); gl.bindBuffer(gl.ARRAY_BUFFER, buf); gl.bufferData(gl.ARRAY_BUFFER, data, gl.DYNAMIC_DRAW); for (const k of [0, 1, 2]) { gl.enableVertexAttribArray(k); gl.vertexAttribPointer(k, k < 2 ? 4 : 3, gl.FLOAT, false, 44, k * 16); } gl.bindVertexArray(null);
  return {
    draw(u, eye, { clock, day, lights, dark }, on) { // eye: the camera; day, lights: how much the eye sees of the cars themselves and of their lights; dark: how far the night is
      let n = 0, dx = 0, dz = 0; const put = (x, y, z, [long, wide], c, k, cover) => { data[n++] = x; data[n++] = y; data[n++] = z; data[n++] = wide; data[n++] = c[0] * k; data[n++] = c[1] * k; data[n++] = c[2] * k; data[n++] = cover; data[n++] = dx; data[n++] = dz; data[n++] = long; };
      for (const c of cars) {
        const { p, s, long } = c.road, at = (((c.at + clock * SPEED * c.quick) % long) + long) % long; if (s[c.i] > at) c.i = 0; while (s[c.i + 1] < at) c.i++;
        const a = p[c.i], b = p[c.i + 1], l = s[c.i + 1] - s[c.i] || 1, k = (at - s[c.i]) / l, x = a[0] + (b[0] - a[0]) * k, y = a[1] + (b[1] - a[1]) * k, z = a[2] + (b[2] - a[2]) * k; dx = (b[0] - a[0]) / l; dz = (b[2] - a[2]) / l;
        const seen = on * smooth(0, END, at) * (1 - smooth(long - END, long, at)), ex = eye[0] - x, ez = eye[2] - z, face = (dx * ex + dz * ez) / (Math.hypot(ex, ez) || 1); // face: 1 when it comes to us, -1 when it drives away
        if (day > 0.01) put(x, y, z, BODY, c.paint, 0.95 * day * seen, 0.95 * day * seen);
        if (lights > 0.01) { const w = lights * seen * (0.62 + 0.38 * dark); put(x + dx * 0.045, y, z + dz * 0.045, GLOW, POOL, 0.4 * w, 0); if (face > -0.12) { const k = (0.65 + 0.35 * smooth(-0.1, 0.6, face)) * w; put(x + dx * 0.006, y, z + dz * 0.006, LAMP, HEAD, k, 0.6 * k); } else put(x - dx * 0.006, y, z - dz * 0.006, BACK, TAIL, 0.72 * w, 0.46 * w); }
      }
      gl.bindBuffer(gl.ARRAY_BUFFER, buf); gl.bufferSubData(gl.ARRAY_BUFFER, 0, data, 0, n); gl.bindVertexArray(vao); prog.use(u); gl.drawArrays(gl.POINTS, 0, n / 11); gl.bindVertexArray(null); return n / 11;
    },
    dispose() { gl.deleteBuffer(buf); gl.deleteVertexArray(vao); gl.deleteProgram(prog.p); },
  };
}
