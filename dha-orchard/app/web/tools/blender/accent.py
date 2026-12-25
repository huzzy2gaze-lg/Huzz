#!/usr/bin/env python3
"""A little more light and colour on the scheme in the pictures of the first view, a little less on the town around it: from so far
away the haze makes both the same. As a photographer does it in the dark room: no form changes, and all six lights get the same.
  python3 accent.py <in folder> <out folder> <hero-<v>-lit.exr> <v: w|p> [strength 1.0]      reads and writes <v>-<lit|dim|low|dusk|late|early>.png"""
import sys, os, json
import numpy as np, cv2, OpenEXR
from shapely.geometry import Polygon
from shapely.ops import unary_union
HERE = os.path.dirname(os.path.abspath(__file__)); WEB = HERE + '/../..'; SRC, OUT, EXR, v = sys.argv[1:5]; K = float(sys.argv[5]) if len(sys.argv) > 5 else 1.; M = 337.3143; os.makedirs(OUT, exist_ok=True)
#             light on the scheme, its contrast, its colour, turned (degrees, to the green); the town: light, colour
HOW = {'lit': (.044, 1.22, 1.24, 7, -.016, .90), 'dim': (.036, 1.24, 1.10, -16, -.014, .92), 'low': (.032, 1.20, 1.14, 5, -.014, .92), 'early': (.032, 1.20, 1.14, 3, -.014, .92), 'dusk': (.022, 1.22, 1.08, -8, -.006, .96), 'late': (.012, 1.06, 1.04, 0, -.008, .96)}
G = json.load(open(WEB + '/public/plotdata.json')); s = 10 / G['w']; H = G['h'] * s / 2; J = json.load(open(WEB + '/public/land/land.json'))
orch = unary_union([Polygon([(x * s - 5, y * s - H) for x, y in zip(r[0][0::2], r[0][1::2])]).buffer(.03) for r in J['rims'].values()]).buffer(.12).buffer(-.12)
N, R = 1400, 7.; plan = np.zeros((N, N), np.float32)                                # the scheme from above, 14 x 14 units
for g in (orch.geoms if hasattr(orch, 'geoms') else [orch]): cv2.fillPoly(plan, [np.round((np.array(g.exterior.coords) + R) / (2 * R) * N).astype(np.int32)], 1.)
ch = {n: np.asarray(c.pixels, np.float32) for p in OpenEXR.File(EXR, separate_channels=True).parts for n, c in p.channels.items() if 'Position' in n or n.endswith('Combined.A')}
X, Y = (ch[next(n for n in ch if n.endswith('Position.' + c))] / M for c in 'XY'); land = ch[next(n for n in ch if n.endswith('Combined.A'))]
def seen(sig): p = cv2.GaussianBlur(plan, (0, 0), sig * N / (2 * R)); return cv2.remap(p, ((X + R) / (2 * R) * N).astype(np.float32), ((-Y + R) / (2 * R) * N).astype(np.float32), cv2.INTER_LINEAR, borderValue=0) * np.clip(land, 0, 1)
im0 = cv2.imread(f'{SRC}/{v}-lit.png'); h, w = im0.shape[:2]; fit = lambda m, q: cv2.GaussianBlur(cv2.resize(m, (w, h), interpolation=cv2.INTER_AREA), (0, 0), q)[..., None]
on, wide = fit(seen(.05), w / 900), fit(seen(.9), w / 200); off = np.clip(np.clip(wide * 2.2, 0, 1) - on, 0, 1)
A = np.array([[.4122214708, .5363325363, .0514459929], [.2119034982, .6806995451, .1073969566], [.0883024619, .2817188376, .6299787005]]); B = np.array([[.2104542553, .7936177850, -.0040720468], [1.9779984951, -2.4285922050, .4505937099], [.0259040371, .7827717662, -.8086757660]])   # OKLab
Ai, Bi = np.linalg.inv(A), np.linalg.inv(B)
def lab(a): c = np.where(a <= .04045, a / 12.92, ((a + .055) / 1.055) ** 2.4); return np.cbrt(c @ A.T) @ B.T
def rgb(q): c = np.clip((q @ Bi.T) ** 3 @ Ai.T, 0, 1); return np.where(c <= .0031308, c * 12.92, 1.055 * np.maximum(c, 1e-9) ** (1 / 2.4) - .055)
for k, (li, co, sa, tu, tl, ts) in HOW.items():
    f = f'{SRC}/{v}-{k}.png'
    if not os.path.exists(f): continue
    q = lab(cv2.imread(f)[..., ::-1].astype(np.float64) / 255); L = q[..., :1]; soft = cv2.GaussianBlur(L, (0, 0), w / 110)[..., None]
    c, d = np.cos(np.radians(tu)), np.sin(np.radians(tu)); q1 = np.concatenate([soft + (L - soft) * co + li, q[..., 1:] @ (sa * np.array([[c, d], [-d, c]]))], -1); q2 = np.concatenate([L + tl, q[..., 1:] * ts], -1); q = q + (q1 - q) * on * K + (q2 - q) * off * K
    cv2.imwrite(f'{OUT}/{v}-{k}.png', (rgb(q)[..., ::-1] * 255 + .5).astype(np.uint8)); print(v, k, 'scheme %.1f%% of the picture' % (on.mean() * 100))
