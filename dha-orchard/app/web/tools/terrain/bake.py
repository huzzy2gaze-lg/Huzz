#!/usr/bin/env python3
"""Bakes the real ground around DHA Margalla Orchard for the 3D home page (src/experience.js).

Sources (both free to use, credited in the page footer):
  - colour: Copernicus Sentinel-2 L2A true colour, 10 Nov 2026, tile 43SCT (10 m)
  - height: AWS open terrain tiles ("terrarium", z12)
Registration: the plan is turned and scaled on two points that are on the plan and on the photo:
the main gate on Park Road and the central roundabout. Check: Block H then ends where the earthwork ends.

  - roads and buildings: Overture Maps / OpenStreetMap (fetch_map.py)
Usage: python3 bake.py <work folder with TCI.tif, dem.npz and ov_*.jsonl> [--core] [--near] [--far]; writes ../../public/ground/*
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
    return (height(X, Z, blur) - base) / M * EX * k - .006
meta = {'outline': ol, 'm': round(M, 1), 'ex': EX, 'grids': {}}
GR = {'core': (-7.4, 7, -7, 7.4, 97, 97), 'near': (-11, 13, -12, 12, 97, 97), 'far': (-22, 64, -50, 50, 173, 201)}
blob = b''
for k, (xa, xb, za, zb, nx, nz) in GR.items():
    X, Z = np.meshgrid(np.linspace(xa, xb, nx), np.linspace(za, zb, nz)); h = ground(X, Z, 1.0 if k != 'far' else .8)
    if k == 'near': h = np.where((X > -7.2) & (X < 6.8) & (Z > -6.8) & (Z < 7.2), h - .1, h)   # the sharpest tile lies on top here
    if k == 'far': h = np.where((X > -10.6) & (X < 12.6) & (abs(Z) < 11.6), h - .25, h)  # the detailed tile lies on top here
    meta['grids'][k] = [xa, xb, za, zb, nx, nz, len(blob) // 2]; blob += np.round(h * 2000).clip(-32000, 32000).astype('<i2').tobytes(); print(k, h.min(), h.max())
open(OUT + '/height.bin', 'wb').write(blob)

# ---- colour. Far away: the satellite photo. Near the scheme the photo (10 m a dot) is too coarse, so the ground is
# painted sharp from real shapes: every building and road of the open map (fetch_map.py), over the soft colours of the photo.
# The scheme itself is painted as land from the official plan: asphalt roads, plots, parks. Nothing is moved.
import random
from PIL import ImageDraw
src = rasterio.open(W + '/TCI.tif'); rnd = random.Random(7); rng = np.random.default_rng(7)
def scene(lat, lon):
    c = complex(math.radians(lon) * 6378137, math.asinh(math.tan(math.radians(lat))) * 6378137); p = (c - B) / A
    return [(p.real - PW / 2) / U, (-p.imag - PH / 2) / U]
def rows(t):
    for l in open(f'{W}/ov_{t}.jsonl'):
        r = json.loads(l); g = r['g']; c = g['coordinates']
        yield r, g['type'], ([c] if g['type'] in ('LineString', 'Polygon') else c if g['type'].startswith('Multi') else [])
to = lambda ring: [scene(q[1], q[0]) for q in ring]
WID = dict(motorway=30, trunk=26, primary=20, secondary=17, tertiary=11, residential=6.5, unclassified=7, living_street=5.5, service=4.5, track=3.5)
ROADS = []; NAMES = []
for r, t, ls in rows('segment'):
    if r['subtype'] != 'road' or r['class'] not in WID: continue
    n = r['names'] or {}; cm = n.get('common') or {}; cm = dict(cm) if not isinstance(cm, dict) else cm; nm = cm.get('en') or n.get('primary') or ''
    for l in ls: ROADS.append((WID[r['class']], to(l), nm, r['class']))
ROADS.sort(key=lambda r: r[0])
BLD = [to(p[0]) for r, t, ps in rows('building') if 'Polygon' in t for p in ps]
WATER = [(t, to(p[0]) if 'Polygon' in t else to(p), r['subtype']) for r, t, ps in rows('water') for p in ps]
GREEN = [to(p[0]) for r, t, ps in rows('land_use') if 'Polygon' in t and r['subtype'] in ('park', 'cemetery', 'golf', 'managed') for p in ps] + [to(p[0]) for r, t, ps in rows('land') if 'Polygon' in t and r['subtype'] in ('forest', 'grass') for p in ps]
print('roads', len(ROADS), 'buildings', len(BLD))

# the plan sorted by use, on a quarter-size grid: 1 road, 2 plot, 3 park, 4 commercial, 5 other buildings
aq = nd.median_filter(np.asarray(im.resize((ms.shape[1], ms.shape[0]), Image.BOX)).astype(np.float32), (9, 9, 1)); aq = nd.gaussian_filter(aq, (3, 3, 0)); mx, mn = aq.max(2), aq.min(2)
sat = (mx - mn); gr = (aq[..., 1] - (aq[..., 0] + aq[..., 2]) / 2); bl = aq[..., 2] - aq[..., 0]
use = np.ones(ms.shape, np.uint8); col = (sat > 11) | (mx < 226)
use[col] = 5; use[nd.binary_opening(col & (gr > 6), iterations=6)] = 3; use[col & (bl > 6) & (gr <= 5)] = 4
PLOT = [([(x * s, y * s) for x, y in zip(p[3][::2], p[3][1::2])], p[0], p[2]) for p in geo['plots']]
pm = features.rasterize([({'type': 'Polygon', 'coordinates': [[(x / q, y / q) for x, y in p + [p[0]]]]}, 1) for p, _, _ in PLOT], out_shape=ms.shape).astype(bool); use[pm] = 2
mq = q * M / U                                                                    # metres per mask dot
road = use == 1; dr = nd.distance_transform_edt(road) * mq; dout = nd.distance_transform_edt(ms) * mq
use[road & ((dr > 34) | (dout < 9))] = 0; use[road & (dr > 19) & (dr <= 34) & (dout > 30)] = 3    # open land; the green strip of the boulevard

SOFT = [nd.gaussian_filter((use == k).astype(np.float32), 1.1) for k in range(6)]            # smooth edges between the uses
SUN = (.42, .90)                                                                   # shadows fall to the east
def paint(xa, xb, za, zb, w, ss, trees):
    st = (xb - xa) / w; h = round((zb - za) / st); k = 1 / st; mpx = st * M; P = lambda l: [((x - xa) * k, (z - za) * k) for x, z in l]
    f = lambda i, j: merc(xa + i * st, za + j * st)
    (ox, oy), (ax, ay), (bx, by) = f(0, 0), f(1, 0), f(0, 1); T = Affine(ax - ox, bx - ox, ox, ay - oy, by - oy, oy)
    c = np.zeros((3, h, w), np.uint8); reproject(rasterio.band(src, [1, 2, 3]), c, dst_transform=T, dst_crs='EPSG:3857', resampling=Resampling.cubic_spline)
    c = np.moveaxis(c, 0, 2).astype(np.float32); g0 = nd.gaussian_filter(c, (9 / mpx, 9 / mpx, 0))
    leaf = np.clip((g0[..., 1] - (g0[..., 0] + g0[..., 2]) / 2) / 14, 0, 1) * np.clip((150 - g0.mean(2)) / 70, 0, 1)
    l0 = g0.mean(2, keepdims=True); g0 = np.clip((l0 + (g0 - l0) * .8) * .62 + 62, 0, 255)               # calm, lighter earth
    noise = sum(np.asarray(Image.fromarray(rng.normal(0, 1, (max(2, int(h * mpx / m_)), max(2, int(w * mpx / m_)))).astype(np.float32)).resize((w, h), Image.BICUBIC)) * a_ for m_, a_ in ((3, 3), (11, 4), (45, 5)))
    img = Image.fromarray(np.clip(g0 + noise[..., None], 0, 255).astype(np.uint8)); d = ImageDraw.Draw(img)
    X = lambda l: any(xa - .1 < x < xb + .1 and za - .1 < z < zb + .1 for x, z in l)
    for g in GREEN:
        if X(g) and len(g) > 2: d.polygon(P(g), fill=(122, 134, 92))
    for t, g, sub in WATER:
        if not X(g): continue
        if 'Polygon' in t: d.polygon(P(g), fill=(58, 92, 96))
        else: d.line(P(g), fill=(66, 98, 98), width=max(1, round((22 if sub == 'river' else 7) / mpx)), joint='curve')
    for e, cc in ((3.0, (176, 166, 148)), (0, (112, 110, 108))):                                        # verge, then asphalt
        for wd, g, nm, cl in ROADS:
            if X(g): d.line(P(g), fill=cc if wd > 5 or e else (150, 138, 120), width=max(1, round((wd + e * (wd > 6)) / mpx)), joint='curve')
    if mpx < 2:
        for wd, g, nm, cl in ROADS:
            if wd >= 17 and X(g): d.line(P(g), fill=(214, 206, 188), width=1)
    # trees where the photo is green, more in parks
    ty, tx = np.nonzero(rng.random(leaf.shape) < leaf * trees * mpx * mpx); tr = rng.uniform(2.6, 6, len(tx)) / mpx
    def tree(d, x, y, r): d.ellipse((x - r, y - r, x + r, y + r), fill=(70 + rnd.randint(-10, 12), 92 + rnd.randint(-10, 14), 56)); r *= .55; d.ellipse((x - r * 1.3, y - r * 1.3, x + r * .5, y + r * .5), fill=(104, 124, 76))
    sh = Image.new('L', (w, h), 0); ds = ImageDraw.Draw(sh)
    for x, y, r in zip(tx, ty, tr): a_ = 5 / mpx; ds.ellipse((x - r + SUN[0] * a_, y - r + SUN[1] * a_, x + r + SUN[0] * a_, y + r + SUN[1] * a_), fill=120)
    vis = []
    for b in BLD:
        if not (xa < b[0][0] < xb and za < b[0][1] < zb): continue
        p = P(b); vis.append(p); L_ = 9 / mpx
        for f_ in (.33, .66, 1): ds.polygon([(x + SUN[0] * L_ * f_, y + SUN[1] * L_ * f_) for x, y in p], fill=165)
    c = np.asarray(img).astype(np.float32); c *= 1 - np.asarray(sh.filter(__import__('PIL.ImageFilter', fromlist=['x']).GaussianBlur(.8 / mpx)))[..., None] / 255 * .62
    img = Image.fromarray(c.astype(np.uint8)); d = ImageDraw.Draw(img)
    for x, y, r in zip(tx, ty, tr): tree(d, x, y, r)
    for p in vis:
        v = rnd.choice((0, 0, 0, -26, -40, 18)); wm = rnd.randint(-4, 14); cc = (196 + v + wm, 190 + v + wm // 2, 180 + v)
        d.polygon(p, fill=cc, outline=tuple(int(t * .8) for t in cc) if mpx < 2 else None)
    # the scheme
    if ss:
        q2 = lambda l: [((x - PW / 2) / U, (y - PH / 2) / U) for x, y in l]
        gx, gz = np.meshgrid((xa + (np.arange(w) + .5) * st) * U / q + PW / 2 / q, (za + (np.arange(h) + .5) * st) * U / q + PH / 2 / q)
        us = np.zeros(gx.shape, np.uint8); top = np.full(gx.shape, -1., np.float32)
        for k_, f_ in enumerate(SOFT): v_ = nd.map_coordinates(f_, [gz, gx], order=1); b_ = v_ > top; us[b_] = k_; top[b_] = v_[b_]
        del top; mk = nd.map_coordinates(ms.astype(np.float32), [gz, gx], order=1, mode='constant', cval=0); mk = np.clip((nd.gaussian_filter(mk, 7 / mpx) - .3) / .45, 0, 1)[..., None]
        pal = np.array([(190, 172, 140), (120, 119, 118), (194, 184, 152), (126, 146, 92), (196, 190, 184), (188, 178, 162)], np.float32)
        sc = Image.fromarray(np.clip(pal[us] + noise[..., None] * .8, 0, 255).astype(np.uint8)); sd = ImageDraw.Draw(sc)
        for p, b_, sz in PLOT:
            v = rnd.randint(-7, 7); pp = P(q2(p)); sd.polygon(pp, fill=(196 + v, 187 + v, 154 + v), outline=(232, 226, 206))
        green = us == 3; ty, tx = np.nonzero(green & (rng.random(green.shape) < .0065 * mpx * mpx)); tr = rng.uniform(2.6, 5.5, len(tx)) / mpx
        s2 = Image.new('L', (w, h), 0); ds = ImageDraw.Draw(s2)
        for x, y, r in zip(tx, ty, tr): a_ = 4 / mpx; ds.ellipse((x - r + SUN[0] * a_, y - r + SUN[1] * a_, x + r + SUN[0] * a_, y + r + SUN[1] * a_), fill=120)
        sc = Image.fromarray((np.asarray(sc) * (1 - np.asarray(s2)[..., None] / 255 * .55)).astype(np.uint8)); sd = ImageDraw.Draw(sc)
        for x, y, r in zip(tx, ty, tr): tree(sd, x, y, r)
        img = Image.fromarray((np.asarray(img) * (1 - mk) + np.asarray(sc) * mk).astype(np.uint8))
    return np.asarray(img).astype(np.float32) / 255
def light(c, xa, xb, za, zb, warm=1.):                                              # low evening sun on the slopes, cool shade, warm light
    h, w = c.shape[:2]; st = (xb - xa) / w; X, Z = np.meshgrid(xa + (np.arange(w) + .5) * st, za + (np.arange(h) + .5) * st)
    H = (height(X, Z, .7) - base) / M * 2.6; dd = np.clip(dscheme(X, Z) / .5, 0, 1); gy, gxx = np.gradient(nd.gaussian_filter(H, .02 / st), st); gy, gxx = gy * dd, gxx * dd; nl = np.sqrt(1 + gxx ** 2 + gy ** 2)
    L = np.array([-.35, .42, -.84]); L /= np.linalg.norm(L); sh = np.clip(np.clip((-gxx * L[0] + L[1] - gy * L[2]) / nl, 0, 1.2) / L[1], .25, 1.75)[..., None]
    t = np.clip((sh - .35) / 1.0, 0, 1); return np.clip(c, 0, 1) ** 1.12 * (np.array([.50, .70, .76]) * (1 - t) + np.array([1.02, .98, .88]) * t) * (.55 + .45 * sh)
def save(c, name, w, ql): Image.fromarray((np.clip(c, 0, 1) * 255).astype(np.uint8)).resize((w, round(w * c.shape[0] / c.shape[1])), Image.LANCZOS).save(f'{OUT}/{name}.webp', quality=ql, method=5)
def photo(xa, xb, za, zb, w):
    st = (xb - xa) / w; h = round((zb - za) / st); f = lambda i, j: merc(xa + i * st, za + j * st)
    (ox, oy), (ax, ay), (bx, by) = f(0, 0), f(1, 0), f(0, 1); T = Affine(ax - ox, bx - ox, ox, ay - oy, by - oy, oy)
    c = np.zeros((3, h, w), np.uint8); reproject(rasterio.band(src, [1, 2, 3]), c, dst_transform=T, dst_crs='EPSG:3857', resampling=Resampling.cubic)
    c = np.moveaxis(c, 0, 2).astype(np.float32) / 255; c = np.clip(c + .4 * (c - nd.gaussian_filter(c, (1.6, 1.6, 0))), 0, 1); l = c.mean(2, keepdims=True); return (l + (c - l) * .6) * .8 + .12
def edge(c, g):                                                                    # the painted tile fades into the photo at its border
    xa, xb, za, zb = g[:4]; h, w = c.shape[:2]; p = photo(xa, xb, za, zb, w)[:h]; x = np.linspace(xa, xb, w)[None]; z = np.linspace(za, zb, h)[:, None]
    k = np.clip(np.minimum(np.minimum(x - xa, xb - x), np.minimum(z - za, zb - z)) / 2.2, 0, 1)[..., None]; return p * (1 - k) + c * k
only = [a_[2:] for a_ in sys.argv[2:] if a_.startswith('--')]
if not only or 'core' in only: g = GR['core'][:4]; c = light(paint(*g, 5120, True, .0035), *g); save(c, 'core', 4096, 74); save(c, 'core-m', 2048, 68)
if not only or 'near' in only: g = GR['near'][:4]; c = light(edge(paint(*g, 3072, False, .002), g), *g); save(c, 'near', 2560, 70); save(c, 'near-m', 1280, 64)
if not only or 'far' in only: g = GR['far'][:4]; c = light(photo(*g, 2304), *g); save(c, 'far', 2304, 60); save(c, 'far-m', 768, 62)

# ---- real buildings next to the scheme as low blocks: x, z, half length, half width, angle, height
import shapely
rnd = random.Random(3); R_ = []
for b in BLD:
    p = shapely.Polygon(b); c = p.centroid; dd = float(dscheme(np.array([c.x]), np.array([c.y]))[0])
    if not .06 < dd < 2.6 or p.area * M * M < 45: continue
    r = np.array(p.minimum_rotated_rectangle.exterior.coords)[:4]; e1, e2 = r[1] - r[0], r[2] - r[1]; a1, a2 = np.hypot(*e1), np.hypot(*e2); f_ = math.sqrt(p.area / max(a1 * a2, 1e-9))
    R_.append((dd, c.x, c.y, a1 / 2 * f_, a2 / 2 * f_, math.atan2(e1[1], e1[0]), (6.6 if p.area * M * M < 220 else 9.5 if p.area * M * M < 900 else 13) * rnd.uniform(.8, 1.3) / M * 1.3))
R_.sort(); meta['bld'] = len(R_); print('3D buildings', len(R_))
bb = np.array([r[1:] for r in R_]); (bb * [3000, 3000, 30000, 30000, 8000, 200000]).round().clip(-32000, 32000).astype('<i2').tofile(OUT + '/buildings.bin')

# ---- the roads to the gate, as lines with a name
keep = {'Park Road': 1, 'Lehtrar Road': 0, 'Islamabad Expressway': 0, 'Murree Road': 0, 'Srinagar Highway': 0}
meta['roads'] = []
for nm, main in keep.items():
    ls = shapely.line_merge(shapely.unary_union([shapely.LineString(g) for wd, g, n, cl in ROADS if n == nm and cl in ('trunk', 'primary', 'secondary') and len(g) > 1]))
    for l in getattr(ls, 'geoms', [ls]):
        if l.length > .5: meta['roads'].append({'n': nm, 'main': main, 'p': [[round(x, 2), round(z, 2)] for x, z in l.simplify(.02).coords]})
def on_road(nm, x, z):                                                           # the point of a road nearest to where its name fits on the screen
    q_ = min((shapely.LineString(r['p']) for r in meta['roads'] if r['n'] == nm), key=lambda l: l.distance(shapely.Point(x, z))); p = q_.interpolate(q_.project(shapely.Point(x, z))); return [nm, round(p.x, 2), round(p.y, 2)]
meta['names'] = [on_road('Park Road', -5.3, -3.2), on_road('Lehtrar Road', -7, -1), on_road('Islamabad Expressway', -9, -16), on_road('Murree Road', 7, -16)]
print(meta['names'])
print('road lines', [(r['n'], len(r['p'])) for r in meta['roads']][:30])

# ---- landmarks: scene position from the real position (OpenStreetMap)
marks = {'Rawal Lake': (33.700, 73.125), 'Margalla Hills': (33.775, 73.125)}
gate = complex(128, -20) * PW / 1100; g = [(gate.real - PW / 2) / U, (-gate.imag - PH / 2) / U]
meta['marks'] = [{'n': 'Main gate', 'p': [round(g[0], 2), .05, round(g[1], 2)], 'km': 0}]
for k, ll in marks.items():
    x, zz = scene(*ll); meta['marks'].append({'n': k, 'p': [round(x, 2), round(float(ground(np.array([x]), np.array([zz]))[0]), 2), round(zz, 2)], 'km': round(math.hypot(x - g[0], zz - g[1]) * M / 1000, 1)})
# on a phone the view goes straight north, so the hills get their name on the ridge in the middle of the screen
far_ = next(k for k in meta['marks'] if k['n'] == 'Margalla Hills'); far_['on'] = 'wide'
x, zz = scene(33.768, 73.165); meta['marks'].append({'n': 'Margalla Hills', 'on': 'phone', 'p': [round(x, 2), round(float(ground(np.array([x]), np.array([zz]))[0]), 2), round(zz, 2)], 'km': round(math.hypot(x - g[0], zz - g[1]) * M / 1000)})
json.dump(meta, open(OUT + '/ground.json', 'w'), separators=(',', ':')); print(meta['marks'])

