#!/usr/bin/env python3
"""Bakes the real ground around DHA Margalla Orchard for the 3D home page (src/experience.js).

Sources (both free to use, credited in the page footer):
  - colour: Copernicus Sentinel-2 L2A true colour, 10 Nov 2026, tile 43SCT (10 m)
  - height: AWS open terrain tiles ("terrarium", z12)
Registration: the plan is turned and scaled on two points that are on the plan and on the photo:
the main gate on Park Road and the central roundabout. Check: Block H then ends where the earthwork ends.

Usage: python3 bake.py <work folder with TCI.tif and dem.npz> ; writes ../../public/ground/*
Scene axes: +x = real north (nearly), -z = real west, 1 unit = plan width / 10 (about 337 m)."""
import sys, os, json, math, numpy as np, rasterio
from rasterio.warp import reproject, Resampling
from rasterio.transform import Affine
from rasterio import features
from scipy import ndimage as nd
from PIL import Image
W = sys.argv[1]; HERE = os.path.dirname(os.path.abspath(__file__)); PUB = HERE + '/../../public'; OUT = PUB + '/ground'; os.makedirs(OUT, exist_ok=True)
A, B = complex(np.float64(-0.043557612176473866), np.float64(0.9269817935156434)), complex(np.float64(8144021.7585954415), np.float64(3981780.464745613))   # web mercator = A * (px - i py) + B, plan image pixels
PW, PH = 4367, 3575; U = PW / 10; EX = 2.0                                  # plan pixels per scene unit; height exaggeration
M = abs(A) * math.cos(math.radians(33.66)) * U                             # true metres per unit
print('metres per unit', M)

# ---- the plan without its paper: everything outside the scheme boundary becomes transparent
im = Image.open(PUB + '/plan-site.webp').convert('RGB'); a = np.asarray(im).astype(np.int16)
geo = json.load(open(PUB + '/plotdata.json')); s = PW / geo['w']
hull = [[(x * s, y * s) for x, y in poly] for b in geo['blocks'].values() for poly in b['hull']]
m = features.rasterize([({'type': 'Polygon', 'coordinates': [p + [p[0]]]}, 1) for p in hull], out_shape=(PH, PW)).astype(bool)
q = 4; ms = m[::q, ::q]                                                       # quarter size is enough for the mask
ms = nd.binary_closing(np.pad(ms, 60), iterations=22)[60:-60, 60:-60]; ms = nd.binary_fill_holes(ms)
lab, n = nd.label(ms); ms = lab == 1 + np.argmax(nd.sum(ms, lab, range(1, n + 1))); ms = nd.binary_opening(ms, iterations=2)
soft = nd.gaussian_filter(ms.astype(np.float32), 1.6); print('scheme area, kanal', ms.sum() * (q * M / U) ** 2 / 505.857)
for name, w, ql in (('plan-cut', 4096, 82), ('plan-cut-m', 2048, 80)):
    h = round(w * PH / PW); al = Image.fromarray((np.clip((soft - .35) / .3, 0, 1) * 255).astype(np.uint8)).resize((w, h), Image.LANCZOS)
    o = im.resize((w, h), Image.LANCZOS).convert('RGBA'); o.putalpha(al); o.save(f'{OUT}/{name}.webp', quality=ql, method=6)

# ---- outline of the scheme (for the slab edge and the gold line)
best = max((g for g, v in features.shapes(ms.astype(np.uint8), mask=ms)), key=lambda g: len(g['coordinates'][0]))['coordinates'][0]
def rdp(p, e):
    p = np.array(p, float)
    if len(p) < 3: return p.tolist()
    d = p[-1] - p[0]; L = np.hypot(*d) or 1; k = np.abs(d[0] * (p[:, 1] - p[0, 1]) - d[1] * (p[:, 0] - p[0, 0])) / L if np.hypot(*d) else np.hypot(*(p - p[0]).T)
    i = int(np.argmax(k)); return rdp(p[:i + 1], e)[:-1] + rdp(p[i:], e) if k[i] > e else [p[0].tolist(), p[-1].tolist()]
ln = rdp(best, 1.2)[:-1]; ol = [[round((x * q - PW / 2) / U, 3), round((y * q - PH / 2) / U, 3)] for x, y in ln]; print('outline points', len(ol))

# ---- height, sampled on the scene grid
D = np.load(W + '/dem.npz'); E, x0, y0, z = D['e'], int(D['x0']), int(D['y0']), int(D['z']); R = 20037508.342789244; px = 2 * R / 2 ** z / 256
def merc(X, Z): c = A * ((X * U + PW / 2) - 1j * (Z * U + PH / 2)) + B; return c.real, c.imag
def height(X, Z, blur=0):
    mx, my = merc(X, Z); e = nd.gaussian_filter(E, blur) if blur else E
    return nd.map_coordinates(e, [(R - my) / px - y0 * 256 - .5, (mx + R) / px - x0 * 256 - .5], order=1, mode='nearest')
dist = nd.distance_transform_edt(~np.pad(ms, 700)) * q / U                       # distance to the scheme, in units
def dscheme(X, Z): return nd.map_coordinates(dist, [(Z * U + PH / 2) / q + 700, (X * U + PW / 2) / q + 700], order=1, mode='constant', cval=9)
gx, gz = np.meshgrid(np.linspace(-4.5, 4.5, 60), np.linspace(-3.6, 3.6, 60)); base = float(np.median(height(gx, gz)[dscheme(gx, gz) <= 0])); print('site height, m', base)
def ground(X, Z, blur=0):                                                     # scene height: level under the plan, the true land around it
    k = np.clip((dscheme(X, Z) - .15) / 1.6, 0, 1); k = k * k * (3 - 2 * k)
    return (height(X, Z, blur) - base) / M * EX * k - .05
meta = {'outline': ol, 'm': round(M, 1), 'ex': EX, 'grids': {}}
GR = {'near': (-11, 13, -12, 12, 97, 97), 'far': (-22, 64, -50, 50, 173, 201)}
blob = b''
for k, (xa, xb, za, zb, nx, nz) in GR.items():
    X, Z = np.meshgrid(np.linspace(xa, xb, nx), np.linspace(za, zb, nz)); h = ground(X, Z, 1.0 if k == 'near' else .8)
    if k == 'far': h = np.where((X > -10.6) & (X < 12.6) & (abs(Z) < 11.6), h - .25, h)  # the detailed tile lies on top here
    meta['grids'][k] = [xa, xb, za, zb, nx, nz, len(blob) // 2]; blob += np.round(h * 2000).clip(-32000, 32000).astype('<i2').tobytes(); print(k, h.min(), h.max())
open(OUT + '/height.bin', 'wb').write(blob)

# ---- colour: satellite photo + low evening sun on the slopes, cool shade, warm light
src = rasterio.open(W + '/TCI.tif')
def tex(xa, xb, za, zb, w, name, ql):
    h = round(w * (zb - za) / (xb - xa)); st = (xb - xa) / w
    # image pixel -> scene -> mercator is a similarity turn, so rasterio can warp it as an affine
    f = lambda i, j: merc(xa + i * st, za + j * st)
    (ox, oy), (ax, ay), (bx, by) = f(0, 0), f(1, 0), f(0, 1); T = Affine(ax - ox, bx - ox, ox, ay - oy, by - oy, oy)
    c = np.zeros((3, h, w), np.uint8); reproject(rasterio.band(src, [1, 2, 3]), c, dst_transform=T, dst_crs='EPSG:3857', resampling=Resampling.cubic)
    c = np.moveaxis(c, 0, 2).astype(np.float32) / 255
    c = np.clip(c + .6 * (c - nd.gaussian_filter(c, (1.6, 1.6, 0))), 0, 1)                                                        # a little sharper
    X, Z = np.meshgrid(xa + (np.arange(w) + .5) * st, za + (np.arange(h) + .5) * st)
    H = (height(X, Z, .7) - base) / M * 2.6; gy, gxx = np.gradient(H, st); nl = np.sqrt(1 + gxx ** 2 + gy ** 2)
    L = np.array([-.35, .42, -.84]); L /= np.linalg.norm(L); sh = np.clip((-gxx * L[0] + L[1] - gy * L[2]) / nl, 0, 1.2) / L[1]   # sun low in the west-south-west
    lum = c @ np.array([.3, .59, .11]); c = lum[..., None] + (c - lum[..., None]) * .5                                          # calmer colour
    c = np.clip(c * 1.02, 0, 1) ** 1.12; sh = np.clip(sh, .25, 1.75)[..., None]
    lit = np.array([1.02, .98, .88]); cool = np.array([.50, .70, .76]); t = np.clip((sh - .35) / 1.0, 0, 1); c = c * (cool * (1 - t) + lit * t) * (.55 + .45 * sh)
    d = dscheme(X, Z)[..., None]; c *= 1 - .55 * np.exp(-np.clip(d, 0, 9) / .12) * (d > 0)                                         # contact shadow of the slab
    Image.fromarray((np.clip(c, 0, 1) * 255).astype(np.uint8)).save(f'{OUT}/{name}.webp', quality=ql, method=6)
n, f = GR['near'], GR['far']
if '--notex' in sys.argv: tex = lambda *a: None
tex(*n[:4], 1280, 'near', 74); tex(*n[:4], 768, 'near-m', 70); tex(*f[:4], 1536, 'far', 66); tex(*f[:4], 768, 'far-m', 62)

# ---- landmarks: scene position from the real position (OpenStreetMap)
def scene(lat, lon):
    c = complex(math.radians(lon) * 6378137, math.asinh(math.tan(math.radians(lat))) * 6378137); p = (c - B) / A
    return [(p.real - PW / 2) / U, (-p.imag - PH / 2) / U]
marks = {'Rawal Lake': (33.700, 73.125), 'COMSATS University': (33.6515, 73.1565), 'Margalla Hills': (33.775, 73.125)}
gate = complex(128, -20) * PW / 1100; g = [(gate.real - PW / 2) / U, (-gate.imag - PH / 2) / U]
meta['marks'] = [{'n': 'Main gate, Park Road', 'p': [round(g[0], 2), .05, round(g[1], 2)], 'km': 0}]
for k, ll in marks.items():
    x, zz = scene(*ll); meta['marks'].append({'n': k, 'p': [round(x, 2), round(float(ground(np.array([x]), np.array([zz]))[0]), 2), round(zz, 2)], 'km': round(math.hypot(x - g[0], zz - g[1]) * M / 1000, 1)})
# on a phone the view goes straight north, so the hills get their name on the ridge in the middle of the screen
far_ = next(k for k in meta['marks'] if k['n'] == 'Margalla Hills'); far_['on'] = 'wide'
x, zz = scene(33.768, 73.165); meta['marks'].append({'n': 'Margalla Hills', 'on': 'phone', 'p': [round(x, 2), round(float(ground(np.array([x]), np.array([zz]))[0]), 2), round(zz, 2)], 'km': round(math.hypot(x - g[0], zz - g[1]) * M / 1000)})
json.dump(meta, open(OUT + '/ground.json', 'w'), separators=(',', ':')); print(meta['marks'])

