#!/usr/bin/env python3
"""Prepares the real land around DHA Margalla Orchard for Blender (land_scene.py renders it).

Everything stands at its real place:
  - heights: AWS open terrain tiles (dem.npz, made by ../terrain/dem step), hills 1.35 x as high as in reality
  - far colour: Copernicus Sentinel-2 L2A true colour, 10 November 2026 (TCI.tif)
  - roads, buildings, water, parks: Overture Maps / OpenStreetMap (../terrain/fetch_map.py)
  - the scheme: the official FGEHA layout plan (tools/plan/plan-site.webp, public/plotdata.json). Nothing is moved.
Illustration only: the trees, the paths in the parks, the heights of the houses, and in the town the yards with their walls, the lanes, the upper floors and the solar panels.

Scene axes (the same as the live 3D page): +x = north (nearly), -z = west, y = up, 1 unit = 337.3 m.
Usage: python3 land_data.py <dir with TCI.tif and dem.npz> <dir with ov_*.jsonl> <out dir> [--terrain] [--scheme] [--paint] [--build] [--trees] [--town]
Without a switch it does everything (about 6 minutes)."""
import sys, os, json, math, random, time
import numpy as np, rasterio, shapely, cv2
from rasterio import features
from rasterio.transform import Affine
from rasterio.warp import reproject, Resampling
from scipy import ndimage as nd
from PIL import Image, ImageDraw
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); from plan_paint import Scheme, lanes
Image.MAX_IMAGE_PIXELS = None
GEO, OV, OUT = sys.argv[1:4]; ONLY = [a[2:] for a in sys.argv[4:] if a.startswith('--')]
os.makedirs(OUT, exist_ok=True); T0 = time.time()
def want(k): return not ONLY or k in ONLY
def say(*a): print(f'[{time.time() - T0:5.0f}s]', *a, flush=True)
PUB = os.path.dirname(os.path.abspath(__file__)) + '/../../public'
A, B = complex(-0.043557612176473866, 0.9269817935156434), complex(8144021.7585954415, 3981780.464745613)  # web mercator = A * (px - i py) + B
PW, PH = 4367, 3575; U = PW / 10; EX = 1.35                                  # plan pixels per unit; the hills are drawn 1.35 x as high
M = abs(A) * math.cos(math.radians(33.66)) * U                              # true metres per unit
R = 20037508.342789244
def merc(X, Z): c = A * ((X * U + PW / 2) - 1j * (Z * U + PH / 2)) + B; return c.real, c.imag
def scene_ll(ll):                                                             # [[lon, lat], ...] -> [[x, z], ...]
    ll = np.asarray(ll, float); c = np.radians(ll[:, 0]) * 6378137 + 1j * np.arcsinh(np.tan(np.radians(ll[:, 1]))) * 6378137
    p = (c - B) / A; return np.stack([(p.real - PW / 2) / U, (-p.imag - PH / 2) / U], 1)

# ---------------------------------------------------------------- the scheme: masks from the official plan, 0.77 m a dot
geo = json.load(open(PUB + '/plotdata.json')); s = PW / geo['w']
PLOTS = [(b, num, np.array(p, float).reshape(-1, 2) * s) for b, num, sz, p in ((q[0], q[1], q[2], q[3]) for q in geo['plots'])]
hull = [[(x * s, y * s) for x, y in poly] for b in geo['blocks'].values() for poly in b['hull']]
def raster(polys, val=1, shape=(PH, PW)): return features.rasterize([({'type': 'Polygon', 'coordinates': [np.vstack([p, p[:1]]).tolist()]}, val) for p in polys], out_shape=shape)
SCH = OUT + '/scheme.npz'
if want('scheme') or not os.path.exists(SCH):
    m = raster([np.array(p) for p in hull]).astype(bool); q = 4; ms = m[::q, ::q]
    ms = nd.binary_closing(np.pad(ms, 60), iterations=22)[60:-60, 60:-60]; ms = nd.binary_fill_holes(ms)
    lab, n = nd.label(ms); ms = lab == 1 + np.argmax(nd.sum(ms, lab, range(1, n + 1))); ms = nd.binary_opening(ms, iterations=2)
    inside = np.asarray(Image.fromarray((nd.gaussian_filter(ms.astype(np.float32), 1.2) * 255).astype(np.uint8)).resize((PW, PH), Image.BICUBIC)) > 127
    im = np.asarray(Image.open(PUB + '/../tools/plan/plan-site.webp').convert('RGB')).astype(np.float32)
    pm = raster([p for _, _, p in PLOTS]).astype(bool); pm = nd.binary_closing(pm, iterations=5)
    # 1 road, 2 plot, 3 park, 4 commercial, 5 other uses (apartments, amenities, grid station, graveyard)
    a = cv2.GaussianBlur(cv2.medianBlur(im.astype(np.uint8), 17).astype(np.float32), (0, 0), 2); col = (np.abs(a - (243, 245, 245)).sum(2) > 24) & ~nd.binary_dilation(pm, iterations=3)   # the median takes the street names away
    big = nd.binary_closing(col, iterations=2); big = nd.distance_transform_edt(big) > 11; big = nd.distance_transform_edt(~big) <= 9.5      # only wide areas: no letters, no lines
    lab, n = nd.label(big); sz = nd.sum(big, lab, range(1, n + 1)); big = np.isin(lab, 1 + np.flatnonzero(sz > 2600)); big = nd.binary_fill_holes(big)
    w_ = big.astype(np.float32); den = nd.uniform_filter(w_, 61) + 1e-6; av = np.stack([nd.uniform_filter(im[..., c] * w_, 61) / den for c in range(3)], -1)   # the mean colour of the area, letters included
    g = av[..., 1] - (av[..., 0] + av[..., 2]) / 2; bl = av[..., 2] - av[..., 0]
    use = np.ones((PH, PW), np.uint8); use[big] = 5; use[big & (bl > 17) & (g > -6)] = 4; use[big & (g > 11)] = 3
    lab, n = nd.label(use == 5); sz = nd.sum(use == 5, lab, range(1, n + 1)); use[np.isin(lab, 1 + np.flatnonzero(sz < 9500))] = 1                  # the words on the boulevard are not an area
    use[pm] = 2; use[~inside] = 0
    px = M / U
    dr = nd.distance_transform_edt(use == 1).astype(np.float32) * px                                                    # metres to the next edge of the road space
    dout = nd.distance_transform_edt(inside).astype(np.float32) * px
    dsch = (nd.distance_transform_edt(~np.pad(ms, 700)) * q / U).astype(np.float32)
    # white space along the boundary is open land, not a road
    yy, xx = np.ogrid[:PH, :PW]; gate = (xx - 508) ** 2 + (yy - 79) ** 2 < 170 ** 2
    use[(use == 1) & ~gate & ((dr > 34) | (dout < 14))] = 6; dr = nd.distance_transform_edt(use == 1).astype(np.float32) * px
    ridge = (dr >= nd.maximum_filter(dr, 3) - 1e-3) & (dr > 4); ix = nd.distance_transform_edt(~ridge, return_distances=False, return_indices=True); hw = dr[ix[0], ix[1]] * (use == 1)   # half the width of the road at each place
    hw = np.where(use == 1, nd.median_filter(hw, 9), 0).astype(np.float32)
    np.savez_compressed(SCH, use=use, dr=dr, dsch=dsch, inside=inside, hw=hw); say('scheme masks', {int(k): int(v) for k, v in zip(*np.unique(use, return_counts=True))})
Q = np.load(SCH); use, dr, dsch, inside, hw = (Q[k] for k in ('use', 'dr', 'dsch', 'inside', 'hw'))
def dscheme(X, Z): return nd.map_coordinates(dsch, [(Z * U + PH / 2) / 4 + 700, (X * U + PW / 2) / 4 + 700], order=1, mode='constant', cval=9)

# ---------------------------------------------------------------- heights
D = np.load(GEO + '/dem.npz'); E, x0, y0, zz = D['e'].astype(np.float32), int(D['x0']), int(D['y0']), int(D['z']); pxm = 2 * R / 2 ** zz / 256
_blur = {}
def height(X, Z, blur=0):
    mx, my = merc(X, Z); e = E if not blur else _blur.setdefault(blur, nd.gaussian_filter(E, blur))
    return nd.map_coordinates(e, [(R - my) / pxm - y0 * 256 - .5, (mx + R) / pxm - x0 * 256 - .5], order=1 if blur else 3, mode='nearest')
_x, _z = np.meshgrid(np.linspace(-4.5, 4.5, 60), np.linspace(-3.6, 3.6, 60)); base = float(np.median(height(_x, _z)[dscheme(_x, _z) <= 0]))
def ground(X, Z, blur=.8):                                                     # level under the plan, the true land around it (as in ../terrain/bake.py)
    k = np.clip((dscheme(X, Z) - .15) / 1.6, 0, 1); k = k * k * (3 - 2 * k)
    return (height(X, Z, blur) - base) / M * EX * k - .006
GATE = np.array([-3.862, -3.898]); GDIR = np.array([-.504, -.864]); GNRM = np.array([.864, -.504])            # the main gate, the direction from the scheme to Park Road, and across
REG = {  # name: x0, x1, z0, z1, width of the colour picture, points of the height grid across x
    'core': (-7.4, 7.0, -7.0, 7.4, 8192, 513), 'near': (-17.0, 17.0, -19.0, 15.0, 8192, 513),
    'mid': (-22.0, 34.0, -42.0, 34.0, 6144, 701), 'far': (-22.0, 76.0, -62.0, 62.0, 4096, 1101)}
if want('terrain'):
    for k, (xa, xb, za, zb, w, nx) in REG.items():
        nz = round((nx - 1) * (zb - za) / (xb - xa)) + 1; X, Z = np.meshgrid(np.linspace(xa, xb, nx), np.linspace(za, zb, nz)); h = ground(X, Z, .8)
        np.savez_compressed(f'{OUT}/terrain-{k}.npz', h=h.astype(np.float32), r=np.array([xa, xb, za, zb])); say('terrain', k, h.shape, round(float(h.min()), 3), round(float(h.max()), 3))

# ---------------------------------------------------------------- the open map
def rows(t):
    for l in open(f'{OV}/ov_{t}.jsonl'):
        r = json.loads(l); g = r['g']; c = g['coordinates']
        yield r, g['type'], ([c] if g['type'] in ('LineString', 'Polygon') else c if g['type'].startswith('Multi') else [])
WID = dict(motorway=30, trunk=26, primary=20, secondary=17, tertiary=11, residential=6.5, unclassified=7, living_street=5.5, service=4.5, track=3.5)
if want('paint') or want('trees') or want('build') or want('town'):
    ROADS = sorted(((WID[r['class']], scene_ll(l)) for r, t, ls in rows('segment') if r['subtype'] == 'road' and r['class'] in WID for l in ls), key=lambda r: r[0])
    WATER = [(t, scene_ll(p[0] if 'Polygon' in t else p), r['subtype']) for r, t, ps in rows('water') for p in ps]
    GREEN = [scene_ll(p[0]) for r, t, ps in rows('land_use') if 'Polygon' in t and r['subtype'] in ('park', 'cemetery', 'golf', 'managed') for p in ps]
    WOOD = [scene_ll(p[0]) for r, t, ps in rows('land') if 'Polygon' in t and r['subtype'] in ('forest', 'shrub') for p in ps]
    say('roads', len(ROADS), 'water', len(WATER), 'green', len(GREEN), 'wood', len(WOOD))
src = rasterio.open(GEO + '/TCI.tif'); rng = np.random.default_rng(7); rnd = random.Random(7)
def sat(xa, xb, za, zb, w):                                                    # real reflectance (linear light) from the satellite picture
    w0 = min(w, 4096); st = (xb - xa) / w0; h0 = round((zb - za) / st); f = lambda i, j: merc(xa + i * st, za + j * st)
    (ox, oy), (ax, ay), (bx, by) = f(0, 0), f(1, 0), f(0, 1); T = Affine(ax - ox, bx - ox, ox, ay - oy, by - oy, oy)
    c = np.zeros((3, h0, w0), np.uint8); reproject(rasterio.band(src, [1, 2, 3]), c, dst_transform=T, dst_crs='EPSG:3857', resampling=Resampling.cubic_spline, num_threads=4)
    c = np.moveaxis(c, 0, 2).astype(np.float32) / 255 * .3558
    return c if w == w0 else cv2.resize(c, (w, round((zb - za) / ((xb - xa) / w))), interpolation=cv2.INTER_CUBIC)
def noise(h, w, mpx, parts):                                                    # soft random pattern, sizes in metres
    o = np.zeros((h, w), np.float32)
    for m_, a_ in parts:
        n = rng.normal(0, 1, (max(3, int(h * mpx / m_)) + 2, max(3, int(w * mpx / m_)) + 2)).astype(np.float32); o += cv2.resize(n, (w, h), interpolation=cv2.INTER_CUBIC) * a_
    return o
CELL = 74.                                                                       # fields around the villages (illustration): parcels of about 70 m with a low green edge, each a little different. The places hang on the land, not on the tile
def parcels(k, xa, za, st, w, h):                                              # -> tone of the parcel (-1..1), its edge (0..1), scrub (0..1: only for the tiles far away, near the camera real bushes stand there)
    mp = st * M; q = max(1, int(round(1.4 / mp))); w_, h_, s_ = w // q, h // q, st * q; r = np.random.default_rng(71); nx, nz = int(110 * M / CELL), int(140 * M / CELL); ju, jv, tn = r.uniform(.08, .92, (nz, nx)), r.uniform(.08, .92, (nz, nx)), np.clip(r.normal(0, .52, nz * nx), -1, 1).astype(np.float32)
    pad = int(2.2 * CELL / (s_ * M)); gi, gj = np.meshgrid(np.arange(nx), np.arange(nz)); px_, pz = ((gi + ju) * CELL / M - 26 - xa) / s_ + pad, ((gj + jv) * CELL / M - 66 - za) / s_ + pad; ok = (px_ >= 0) & (px_ < w_ + 2 * pad - 1) & (pz >= 0) & (pz < h_ + 2 * pad - 1)
    m_ = np.ones((h_ + 2 * pad, w_ + 2 * pad), np.uint8); iy, ix = pz[ok].astype(int), px_[ok].astype(int); m_[iy, ix] = 0; _, lab = cv2.distanceTransformWithLabels(m_, cv2.DIST_L2, 5, labelType=cv2.DIST_LABEL_PIXEL); of = np.zeros(lab.max() + 1, np.float32); of[lab[iy, ix]] = tn[(gj * nx + gi)[ok]]; lot = of[lab][pad:pad + h_, pad:pad + w_]; del lab, m_
    e_ = (cv2.dilate(lot, np.ones((3, 3))) != cv2.erode(lot, np.ones((3, 3)))).astype(np.float32); rim = cv2.GaussianBlur(e_, (0, 0), max(.6, 1.6 / (s_ * M))); lot = cv2.GaussianBlur(lot, (0, 0), max(.5, 1.2 / (s_ * M)))
    X_, Z_ = np.meshgrid(xa + (np.arange(0, w_, 16) + 8) * s_, za + (np.arange(0, h_, 16) + 8) * s_); flat = cv2.resize(np.clip(1.25 - (ground(X_, Z_, .8) + .006) / .28, 0, 1).astype(np.float32), (w_, h_), interpolation=cv2.INTER_LINEAR); lot, rim = lot * flat, np.clip(rim * 1.1, 0, 1) * flat       # not on the hills
    big = lambda a: a if q == 1 else cv2.resize(a, (w, h), interpolation=cv2.INTER_LINEAR); rs = np.random.default_rng(72); f_ = lambda m0: cv2.resize(rs.normal(0, 1, (max(3, int(h_ * s_ * M / m0)) + 2, max(3, int(w_ * s_ * M / m0)) + 2)).astype(np.float32), (w_, h_), interpolation=cv2.INTER_CUBIC)
    if k in ('core', 'near'): return big(lot), big(rim), np.zeros((h, w), np.float32)
    p_ = np.clip(.05 + .16 * f_(60) + .15 * f_(210) + .10 * f_(700), .01, .55) * flat; return big(lot), big(rim), big((rs.random(p_.shape) < p_ * (1. if k == 'mid' else .8)).astype(np.float32) * (.72 if k == 'mid' else .42))
LUTN = 4096; _l = np.linspace(0, 1, LUTN); LUT = np.round(np.where(_l <= .0031308, _l * 12.92, 1.055 * _l ** (1 / 2.4) - .055) * 255).astype(np.uint8)       # linear -> sRGB
DEC = (lambda q: np.where(q <= .04045, q / 12.92, ((q + .055) / 1.055) ** 2.4))(np.arange(256) / 255.).astype(np.float32)      # 8 bit -> linear
def enc8(l): return LUT[(np.clip(l, 0, 1) * (LUTN - 1)).astype(np.uint16)]
def G8(*l): return tuple(int(enc8(np.float32(v))) for v in l)                    # a reflectance as an 8 bit colour
ASPH, ASPH2, DIRT, KERB = G8(.050, .051, .054), G8(.078, .077, .076), G8(.225, .190, .140), G8(.42, .405, .37)
SH = 3                                                                          # cv2 draws with 1/8 dot precision
def ip(l, xa, za, st): return np.round((l - (xa, za)) / st * (1 << SH)).astype(np.int32)
if want('paint'):
    for k, (xa, xb, za, zb, w, _) in REG.items():
        if k not in (ONLY or REG) and any(r in ONLY for r in REG): continue
        st = (xb - xa) / w; h = round((zb - za) / st); mpx = st * M; P = lambda l: ip(l, xa, za, st); th = lambda m_: max(1, int(round(m_ / mpx)))
        X = lambda l: l[:, 0].max() > xa and l[:, 0].min() < xb and l[:, 1].max() > za and l[:, 1].min() < zb
        c = sat(xa, xb, za, zb, w)
        if k == 'far': c = np.clip(c + .55 * (c - cv2.GaussianBlur(c, (0, 0), 2.2)), .008, 1)                              # a little sharper
        # the photo tells what grows there; the colours are those of real soil, dry grass and leaves
        l = c.mean(2); t = np.clip(((c[..., 1] - c[..., 0]) / (c[..., 1] + c[..., 0] + 1e-4) + .115) / .20, 0, 1); t += .16 + noise(h, w, mpx, ((14, .05), (50, .06), (160, .05), (900, .07)))
        lot, rim, scrub = parcels(k, xa, za, st, w, h); t = np.clip(t + lot * .36, 0, 1)[..., None]
        so, dg, gn = np.float32((.172, .140, .092)), np.float32((.130, .128, .058)), np.float32((.054, .098, .027)); n_ = np.where(t < .5, so + (dg - so) * t * 2, dg + (gn - dg) * (t * 2 - 1))
        n_ *= np.clip(l * .74 / (n_.mean(2) + 1e-4), .45, 1.6)[..., None] ** (.62 if k != 'far' else .85); c = n_ * .85 + (l[..., None] + (c - l[..., None]) * .90) * np.float32((.92, 1., .96)) * .15; c *= (1 + lot * .06)[..., None]; del n_, t, l, lot
        c += (np.float32((.078, .098, .038)) - c) * (rim * .55)[..., None]; c += (np.float32((.040, .060, .021)) - c) * scrub[..., None]; del rim, scrub
        c *= (1.06 + noise(h, w, mpx, ((2.4, .07), (7, .08), (24, .07), (90, .05))))[..., None]; img = enc8(c); del c
        wet = np.zeros((h, w), np.uint8); RIV = []
        for g in GREEN:
            if X(g) and len(g) > 2: cv2.fillPoly(img, [P(g)], G8(.075, .108, .036), cv2.LINE_AA, SH)
        for t, g, sub in WATER:
            if not X(g): continue
            if 'Polygon' in t: cv2.fillPoly(img, [P(g)], G8(.018, .036, .038), cv2.LINE_AA, SH); cv2.fillPoly(wet, [P(g)], 255, cv2.LINE_AA, SH)
            else:
                m_ = 34 if sub == 'river' else 9
                if sub == 'river' and mpx < 2: RIV.append(P(g)); continue
                cv2.polylines(img, [P(g)], False, G8(.22, .185, .14), th(m_ * 1.7), cv2.LINE_AA, SH); cv2.polylines(img, [P(g)], False, G8(.024, .042, .041), th(m_ * .62), cv2.LINE_AA, SH); cv2.polylines(wet, [P(g)], False, 255, th(m_ * .62), cv2.LINE_AA, SH)
        if RIV:
            m_ = np.zeros((h, w), np.uint8); cv2.polylines(m_, RIV, False, 255, 1, cv2.LINE_8, SH); d_ = cv2.distanceTransform(255 - m_, cv2.DIST_L2, 3) * mpx + noise(h, w, mpx, ((6, .8), (22, 2.2), (70, 4.5)))
            a_ = lambda e_, s_: np.clip((e_ - d_) / s_ + .5, 0, 1)[..., None]; img = img.astype(np.float32)
            for e_, s_, cc in ((27, 9, (.095, .115, .048)), (15.5, 5, (.225, .19, .14)), (7.6, 1.4, (.022, .040, .036))): img += (np.float32(G8(*cc)) - img) * a_(e_, s_) * (.85 if e_ > 20 else 1)
            img = img.astype(np.uint8); wet = np.maximum(wet, (a_(7.6, 1.4)[..., 0] * 255).astype(np.uint8)); del m_, d_
        for e in (3.4, 0):                                                                                                   # dusty shoulder, then asphalt
            for wd, g in ROADS:
                if X(g) and (mpx < 4 or wd > 6): cv2.polylines(img, [P(g)], False, G8(.205, .182, .142) if e else ASPH if wd > 9 else ASPH2 if wd > 3.6 else DIRT, th(wd + e * (wd > 5)), cv2.LINE_AA, SH)
        if mpx < 3:
            for wd, g in ROADS:
                if wd >= 17 and X(g): cv2.polylines(img, [P(g)], False, G8(.10, .135, .06), th(2.8), cv2.LINE_AA, SH)              # the green strip in the middle of the big roads
        if k == 'core':                                                                                                       # ---- the scheme as finished land
            mx_, my_ = np.meshgrid(((np.arange(w) + .5) * st * U + xa * U + PW / 2 - .5).astype(np.float32), ((np.arange(h) + .5) * st * U + za * U + PH / 2 - .5).astype(np.float32))
            smp = lambda a_, o=cv2.INTER_LINEAR: cv2.remap(a_, mx_, my_, o, borderMode=cv2.BORDER_CONSTANT, borderValue=0)
            us = np.zeros((h, w), np.uint8); top = np.full((h, w), -1, np.float32)
            for u in range(7): v_ = smp(cv2.GaussianBlur((use == u).astype(np.float32), (0, 0), .9)); b_ = v_ > top; us[b_] = u; top[b_] = v_[b_]
            del top, v_, b_; dm, ds = (smp(a_) for a_ in lanes(OUT)); hw_ = smp(hw, cv2.INTER_NEAREST); ins = smp(cv2.GaussianBlur(inside.astype(np.float32), (0, 0), 5 * U / M))
            n1 = noise(h, w, mpx, ((1.4, .09), (4, .09), (15, .08), (55, .06))); n2 = noise(h, w, mpx, ((9, .5), (38, .6), (120, .7)))
            pal = np.array([(.27, .215, .155), (.050, .051, .054), (.17, .19, .09), (.055, .098, .024), (.30, .275, .225), (.165, .165, .092), (.13, .145, .068)], np.float32); sc = pal[us]
            dry = np.clip(.35 + .22 * n2, 0, 1)[..., None]; gr = us == 3; sc[gr] = (sc * (1 - dry * .5) + np.float32((.115, .135, .05)) * dry * .5)[gr]                                                          # lawns: fresh and drier patches
            pd = smp((nd.distance_transform_edt(use == 3) * (M / U)).astype(np.float32)); pth = gr & (((pd > 9) & (pd < 11.6)) | ((np.abs(np.sin((mx_ + my_ * .7) * M / U / 46 + np.sin(my_ * M / U / 60))) < .030) & (pd > 11))); sc[pth] = (.33, .29, .235); del pd
            op = (us == 5) | (us == 4) | (us == 6); dd = np.clip(.5 + .3 * n2, 0, 1)[..., None]; dd = dd * .7; sc[op] = (np.float32((.225, .205, .125)) * dd + np.float32((.085, .125, .040)) * (1 - dd))[op]; sc[us == 4] = (sc * .68 + np.float32((.30, .28, .235)) * .32)[us == 4]
            road = us == 1; wide = hw_ > 19; midw = (hw_ > 10.4) & ~wide; e1 = 2.7 + 3.9 * smp(cv2.GaussianBlur(np.float32(hw > 19), (0, 0), 4.5)) + 1.5 * smp(cv2.GaussianBlur(np.float32((hw > 10.4) & (hw <= 19)), (0, 0), 4.5)); f1 = np.where(wide, 1.9, 1.5)
            sc[road & (ds < e1)] = (.070, .110, .034); sc[road & (ds < f1)] = (.34, .325, .295); sc[road & (ds >= e1) & (ds < e1 + .36)] = (.44, .43, .40)                                                       # footpath, grass, kerb
            line = np.zeros_like(road); dash = (np.sin(mx_ * M / U * .62) + np.sin(my_ * M / U * .62)) > 0
            line |= midw & (np.abs(ds - hw_ + .25) < .24) & dash
            for q_ in (10.4, 13.9): line |= wide & (np.abs(dm - q_) < .14) & dash
            line |= wide & (((np.abs(dm - 7.5) < .13) & (ds < 8.6)) | (np.abs(dm - 17.3) < .13)); sc[road & line] = (.55, .55, .53)
            med = road & wide & (dm > 18.6); sc[med] = (.062, .108, .028); sc[road & wide & (dm > 18.0) & (dm <= 18.6)] = (.44, .43, .40)
            sc *= (1 + n1 * np.where(road & ~med & (ds > e1), .55, 1.0))[..., None]; si = enc8(sc); del sc
            q2 = lambda p: (p - (PW / 2, PH / 2)) / U; pl = np.zeros((h, w, 3), np.uint8); pm_ = np.zeros((h, w), np.uint8); ed = np.zeros((h, w), np.uint8)
            r_ = np.random.default_rng(17); tone = np.clip(r_.normal(.72, .21, len(PLOTS)), .12, 1); val = 1 + r_.uniform(-.09, .09, len(PLOTS))
            for (b_, num, p), t_, v in zip(PLOTS, tone, val):                                                                # every plot at its place, each a little different: dry grass to green grass. The same numbers as in plan_paint.py
                cc = (np.array((.204, .200, .096)) * (1 - t_) + np.array((.078, .134, .038)) * t_) * v; pp = P(q2(p))
                cv2.fillPoly(pl, [pp], G8(*cc), cv2.LINE_8, SH); cv2.fillPoly(pm_, [pp], 255, cv2.LINE_8, SH)
            for b_, num, p in PLOTS: cv2.polylines(ed, [P(q2(p))], True, 255, 1, cv2.LINE_AA, SH)
            ids = np.zeros((h, w), np.int32); TO = Scheme(OUT); xm, zm = (xa + (np.arange(w) + .5) * st + 40) * M, (za + (np.arange(h) + .5) * st + 40) * M
            for j_, (b_, num, p) in enumerate(PLOTS): cv2.fillPoly(ids, [P(q2(p))], j_ + 1, cv2.LINE_8, SH)
            nn = np.clip(1 + n1 * 1.5 + n2 * .10, .55, 1.5)[..., None]; pk = pm_ > 0; si[pk] = np.clip(pl * nn ** .45, 0, 255).astype(np.uint8)[pk]
            for a_ in range(0, h, 1024): z_ = slice(a_, a_ + 1024); i_ = ids[z_]; si[z_] = np.where(i_[..., None] > 0, enc8(TO.own(DEC[si[z_]], i_, xm, zm[z_])), si[z_])        # each plot has its own tone, as in the numbered plan and in the views from the air
            del ids; k_ = (ed.astype(np.float32) / 255 * .45)[..., None]; si = (si * (1 - k_) + np.float32(G8(.43, .41, .36)) * k_).astype(np.uint8)
            k_ = np.clip((ins - .35) / .4, 0, 1)[..., None]; img = (img * (1 - k_) + si * k_).astype(np.uint8)
            for off in (-13.2, 13.2):                                                                                           # the two carriageways from the gate to Park Road
                p = GATE + np.outer((-26, 47), GDIR) / M + off * GNRM / M
                for e in (1.2, 0): cv2.polylines(img, [P(p)], False, G8(.42, .405, .37) if e else ASPH, th(11.6 + e), cv2.LINE_AA, SH)
            cv2.polylines(img, [P(GATE + np.outer((-24, 27), GDIR) / M)], False, G8(.062, .108, .028), th(12.5), cv2.LINE_AA, SH); wet = (wet * (1 - k_[..., 0])).astype(np.uint8)
            del mx_, my_, us, ds, hw_, ins, n1, n2, si, pl, pm_, ed
        cv2.imwrite(f'{OUT}/alb-{k}.png', img[..., ::-1], [cv2.IMWRITE_PNG_COMPRESSION, 1]); cv2.imwrite(f'{OUT}/wet-{k}.png', cv2.resize(wet, (w // 2, h // 2), interpolation=cv2.INTER_AREA)); say('paint', k, img.shape[:2], f'{mpx:.2f} m a dot')

# ---------------------------------------------------------------- buildings: footprint, height, colour of the roof
if want('build'):
    xa, xb, za, zb = REG['far'][:4]; w = 4096; stf = (xb - xa) / w; lum = sat(xa, xb, za, zb, w).mean(2)
    pts, start, hh, cen, rf = [], [0], [], [], []; n = 0
    for r, t, ps in rows('building'):
        if 'Polygon' not in t: continue
        for p in ps:
            q_ = scene_ll(p[0])[:-1]
            if len(q_) < 3: continue
            cx, cz = q_.mean(0)
            if not (-22 < cx < 60 and -60 < cz < 60): continue
            x1, y1 = q_[:, 0], q_[:, 1]; ar = (np.dot(x1, np.roll(y1, -1)) - np.dot(y1, np.roll(x1, -1))) / 2
            if abs(ar) * M * M < 22: continue
            if ar < 0: q_ = q_[::-1]
            ar = abs(ar) * M * M; f = r.get('num_floors'); hm = r.get('height')
            if not hm: hm = f * 3.3 + .5 if f else (rnd.choice((3.9, 3.9, 7.1, 7.1, 7.1, 10.3)) if ar < 260 else rnd.choice((7.2, 7.2, 10.5, 13.6)) if ar < 900 else rnd.choice((8, 10, 14))) * rnd.uniform(.92, 1.1)
            pts.append(q_); start.append(start[-1] + len(q_)); hh.append(min(hm, 90)); cen.append((cx, cz)); n += 1
            rf.append(lum[min(int((cz - za) / stf), lum.shape[0] - 1), min(int((cx - xa) / stf), w - 1)])
    cen = np.array(cen, np.float32); ds_ = np.empty(len(cen), np.float32)
    ds_[:] = dscheme(cen[:, 0], cen[:, 1]); keep = ds_ > .02                                                                      # nothing stands inside the scheme
    np.savez_compressed(OUT + '/buildings.npz', pts=np.vstack(pts).astype(np.float32), start=np.array(start, np.int64), h=np.array(hh, np.float32), c=cen, y=ground(cen[:, 0], cen[:, 1], .8).astype(np.float32), ds=ds_, keep=keep, lum=np.array(rf, np.float32))
    say('buildings', len(cen), 'outside the scheme', int(keep.sum()))

# ---------------------------------------------------------------- trees: x, z, y, size (m), kind (0..5 leaf trees, 6 bush, 7 pine)
if want('trees'):
    T_ = []
    xa, xb, za, zb = REG['mid'][:4]; w = 5600; st = (xb - xa) / w; h = round((zb - za) / st); mpx = st * M
    c = nd.gaussian_filter(sat(xa, xb, za, zb, w), (4 / mpx, 4 / mpx, 0)); g = c[..., 1] - (c[..., 0] + c[..., 2]) / 2; lu = c.mean(2)
    leaf = np.clip((g - .001) / .022, 0, 1) * np.clip((.17 - lu) / .09, 0, 1)
    mask = Image.new('L', (w, h), 0); d = ImageDraw.Draw(mask); P = lambda l: list(map(tuple, (l - (xa, za)) / st))
    for g_ in WOOD: len(g_) > 2 and d.polygon(P(g_), fill=255)
    wood = np.asarray(mask) > 0; mask = Image.new('L', (w, h), 0); d = ImageDraw.Draw(mask)
    for wd, g_ in ROADS: d.line(P(g_), fill=255, width=max(1, round((wd + 2.5) / mpx)))
    for t, g_, sub in WATER: d.polygon(P(g_), fill=255) if 'Polygon' in t else d.line(P(g_), fill=255, width=max(1, round((24 if sub == 'river' else 5) / mpx)))
    bz = np.load(OUT + '/buildings.npz') if os.path.exists(OUT + '/buildings.npz') else None
    if bz is not None:
        bp, bs = np.round((bz['pts'] - np.float32((xa, za))) / st).astype(np.int32), bz['start']; bm = np.zeros((h, w), np.uint8)
        for i in range(0, len(bs) - 1, 4000): cv2.fillPoly(bm, [bp[bs[j]:bs[j + 1]] for j in range(i, min(i + 4000, len(bs) - 1))], 255)
    free = np.asarray(mask) == 0
    if bz is not None: free &= bm == 0
    gg = 7.0 / mpx; ny, nx = int(h / gg), int(w / gg); jy, jx = np.meshgrid(np.arange(ny), np.arange(nx), indexing='ij')
    py, px_ = (jy + rng.random(jy.shape)) * gg, (jx + rng.random(jx.shape)) * gg; iy, ix = np.minimum(py.astype(int), h - 1), np.minimum(px_.astype(int), w - 1)
    near = np.hypot((xa + px_ * st) + 2, (za + py * st) + 2); fade = np.clip(1.15 - near / 24, .13, 1)
    p_ = (leaf[iy, ix] * .62 + .035 + wood[iy, ix] * .35) * fade; ok = (rng.random(p_.shape) < p_) & free[iy, ix]; x, z = xa + px_[ok] * st, za + py[ok] * st
    ok2 = dscheme(x, z) > .012; x, z = x[ok2], z[ok2]; sz = rng.uniform(4.2, 10.5, len(x)) * (1.4 - .4 * fade[ok][ok2]); kd = rng.integers(0, 6, len(x)); b_ = rng.random(len(x)) < .30; kd[b_] = 6; sz[b_] = rng.uniform(1.8, 3.6, b_.sum())
    T_.append(np.stack([x, z, sz, kd], 1)); say('trees outside', len(x))
    # the hills: forest where the photo is dark or green, more on the lower slopes
    X0, X1, Z0, Z1 = 24., 66., -56., 44.; n_ = 620000; x, z = rng.uniform(X0, X1, n_), rng.uniform(Z0, Z1, n_); xf, xt, zf, zt = REG['far'][:4]; cf = nd.gaussian_filter(sat(xf, xt, zf, zt, 4096), (1.2, 1.2, 0)); sf = (xt - xf) / 4096
    v = cf[np.minimum(((z - zf) / sf).astype(int), cf.shape[0] - 1), ((x - xf) / sf).astype(int)]; hh_ = ground(x, z, .8); k = (hh_ > .35) & (rng.random(n_) < np.clip((.13 - v.mean(1)) / .06, .05, 1)); x, z = x[k], z[k]
    T_.append(np.stack([x, z, rng.uniform(8, 17, len(x)), np.where(rng.random(len(x)) < .55, 7, rng.integers(0, 6, len(x)))], 1)); say('trees on the hills', len(x))
    # the scheme: trees along every street, palms in the boulevard, groups in the parks
    q2 = lambda p: (np.asarray(p, float) - (PW / 2, PH / 2)) / U; mU = M / U; S_ = []
    def along(band, gap):                                                                                                     # points of a band, about `gap` metres apart
        yy, xx = np.nonzero(band); o = rng.permutation(len(yy)); taken = {}; out = []; r2 = (gap / mU) ** 2; c_ = gap / mU
        for i in o:
            y_, x_ = yy[i] + rng.random(), xx[i] + rng.random(); cy, cx = int(y_ / c_), int(x_ / c_)
            if all((y_ - q_[0]) ** 2 + (x_ - q_[1]) ** 2 >= r2 for dy in (-1, 0, 1) for dx in (-1, 0, 1) for q_ in taken.get((cy + dy, cx + dx), ())): taken.setdefault((cy, cx), []).append((y_, x_)); out.append((x_, y_))
        return np.array(out)
    road = use == 1; wide = hw > 19; midw = (hw > 10.4) & ~wide; lv = cv2.GaussianBlur(dr, (0, 0), 1.0); lm = cv2.GaussianBlur(lanes(OUT)[0], (0, 0), 1.0); tg = np.where(wide, 4.3, np.where(midw, 2.9, 2.15))
    p = along(road & (np.abs(lv - tg) < .5), 9.2); S_.append(np.column_stack([p, rng.uniform(5.2, 8.6, len(p)), rng.integers(0, 6, len(p))]))
    p = along(road & wide & (np.abs(lm - 21.4) < .5), 9.0); S_.append(np.column_stack([p, rng.uniform(9.0, 11.5, len(p)), np.full(len(p), 8)])); n_street = sum(map(len, S_))
    grove = nd.gaussian_filter(rng.normal(0, 1, (PH // 8, PW // 8)), 3.2); grove = cv2.resize((grove / grove.std()).astype(np.float32), (PW, PH), interpolation=cv2.INTER_CUBIC)
    edge = nd.distance_transform_edt(use == 3) * mU; pk = np.where(use == 3, np.clip(.22 + .55 * grove, .03, 1) + (edge < 8) * .55, 0) + np.where(use == 6, .42, 0) + np.where(use == 5, np.clip(.05 + .16 * grove, .02, .5), 0) + np.where(use == 4, .03, 0)
    ny, nx = int(PH * mU / 6.5), int(PW * mU / 6.5); jy, jx = np.meshgrid(np.arange(ny), np.arange(nx), indexing='ij'); py, px_ = (jy + rng.random(jy.shape)) * 6.5 / mU, (jx + rng.random(jx.shape)) * 6.5 / mU
    iy, ix = np.minimum(py.astype(int), PH - 1), np.minimum(px_.astype(int), PW - 1); ok = rng.random(py.shape) < pk[iy, ix] * .8
    S2 = np.stack([px_[ok], py[ok], rng.uniform(5.5, 11.5, ok.sum()), rng.integers(0, 7, ok.sum())], 1); S2[S2[:, 3] == 6, 2] *= .35
    S_ = np.vstack(S_ + [S2]); xz = q2(S_[:, :2]); T_.append(np.column_stack([xz, S_[:, 2:]])); say('trees in the scheme', len(S_), 'on streets', n_street)
    T = np.vstack(T_).astype(np.float32); y = ground(T[:, 0], T[:, 1], .8); np.savez_compressed(OUT + '/trees.npz', x=T[:, 0], z=T[:, 1], y=y.astype(np.float32), s=T[:, 2], k=T[:, 3].astype(np.int8), scheme=np.arange(len(T)) >= len(T) - len(S_)); say('trees', len(T))
    # lamps: x, z, y, height (m), strength; in the scheme and along the open map's roads
    e1 = np.where(wide, 6.6, np.where(midw, 4.2, 2.7)); L_ = []
    p = q2(along(road & ~wide & (np.abs(lv - e1 + .4) < .45), 34)); L_.append(np.column_stack([p, np.full(len(p), 7.), np.full(len(p), 1.)]))
    p = q2(along(road & wide & (lv > hw - 1.0), 36)); L_.append(np.column_stack([p, np.full(len(p), 10.), np.full(len(p), 1.8)])); n_in = sum(map(len, L_))
    C_ = []
    for wd, g_ in ROADS:
        if wd < 4 or not (-20 < g_[:, 0].mean() < 34 and -42 < g_[:, 1].mean() < 34): continue
        ln = shapely.LineString(g_); Lm = ln.length * M; big = wd >= 11; gap = 40 if big else 55
        for d_ in np.arange(rnd.uniform(0, gap), Lm, gap):
            if not big and rnd.random() > .62: continue
            p0, p1 = ln.interpolate(d_ / M), ln.interpolate(min(Lm, d_ + 3) / M); dx, dz = p1.x - p0.x, p1.y - p0.y; n_ = math.hypot(dx, dz) or 1; o_ = (0 if wd >= 17 else wd / 2 + .8) / M * rnd.choice((-1, 1)); L_.append(np.array([[p0.x - dz / n_ * o_, p0.y + dx / n_ * o_, 10. if big else 6.5, 1.6 if big else .55]]))
        if wd >= 11:                                                                                                          # cars, both ways, on their own side (left-hand traffic)
            for way in (-1, 1):
                d_ = rnd.uniform(0, 60)
                while d_ < Lm:
                    p0, p1 = ln.interpolate(d_ / M), ln.interpolate(min(Lm, d_ + 3) / M); dx, dz = (p1.x - p0.x) * way, (p1.y - p0.y) * way; n_ = math.hypot(dx, dz) or 1; o_ = wd * rnd.choice((.16, .34)) / M
                    C_.append((p0.x + dz / n_ * o_, p0.y - dx / n_ * o_, math.atan2(dz, dx), rnd.choice((0, 0, 0, 1, 1, 2, 2, 3, 4)), rnd.random())); d_ += rnd.expovariate(1 / (34 if wd >= 17 else 70)) + 9
    L_ = np.vstack(L_); keep = np.arange(len(L_)) < n_in; keep |= dscheme(L_[:, 0], L_[:, 1]) > .01; ins_ = np.arange(len(L_)) < n_in; L_ = L_[keep]; ins_ = ins_[keep]; C_ = np.array(C_); C_ = C_[dscheme(C_[:, 0], C_[:, 1]) > .01]
    np.savez_compressed(OUT + '/lamps.npz', p=L_.astype(np.float32), y=ground(L_[:, 0], L_[:, 1], .8).astype(np.float32), scheme=ins_); np.savez_compressed(OUT + '/cars.npz', c=C_.astype(np.float32), y=ground(C_[:, 0], C_[:, 1], .8).astype(np.float32)); say('lamps', len(L_), 'in the scheme', int(ins_.sum()), 'cars', len(C_))
say('done')

# ---------------------------------------------------------------- the town around the scheme. The houses are the real ones of the open map; what makes them a town is added here (illustration):
# a yard with a wall around most houses, trees in the yards, lanes between them, an upper floor on some roofs, solar panels
if want('town'):
    rt = np.random.default_rng(21); bz = np.load(OUT + '/buildings.npz'); bp, bs, bh, bc, by, bd = (bz[k] for k in ('pts', 'start', 'h', 'c', 'y', 'ds')); xa, xb, za, zb = REG['near'][:4]; mp = 1.2; st = mp / M; w, h = int((xb - xa) / st), int((zb - za) / st); P = lambda l: ip(l, xa, za, st)
    occ = np.zeros((h, w), np.uint8); X_ = lambda l: l[:, 0].max() > xa and l[:, 0].min() < xb and l[:, 1].max() > za and l[:, 1].min() < zb                                      # 0 free, 1 house, 2 road or water, 3 yard, 4 scheme
    for wd, g in ROADS: X_(g) and cv2.polylines(occ, [P(g)], False, 2, max(1, int(round((wd + 2.4) / mp))), cv2.LINE_8, SH)
    for t, g, sub in WATER:
        if X_(g): cv2.fillPoly(occ, [P(g)], 2, cv2.LINE_8, SH) if 'Polygon' in t else cv2.polylines(occ, [P(g)], False, 2, max(1, int(round((30 if sub == 'river' else 8) / mp))), cv2.LINE_8, SH)
    own = np.flatnonzero((bc[:, 0] > xa + .05) & (bc[:, 0] < xb - .05) & (bc[:, 1] > za + .05) & (bc[:, 1] < zb - .05) & (bd > .012)); rnd_ = rt.permutation(len(own)); own = own[rnd_]
    for i in own: cv2.fillPoly(occ, [P(bp[bs[i]:bs[i + 1]])], 1, cv2.LINE_8, SH)
    gx, gz = np.meshgrid(xa + (np.arange(w // 4 + 1) * 4 + 2) * st, za + (np.arange(h // 4 + 1) * 4 + 2) * st); sc_ = cv2.resize((dscheme(gx, gz) < .016).astype(np.uint8), (w, h), interpolation=cv2.INTER_NEAREST); occ[sc_ > 0] = 4; del gx, gz, sc_
    say('town: houses', len(own)); T01 = np.linspace(-.94, .94, 7); YARD, WALL, TREE, UP, SUN = [], [], [], [], []
    for n, i in enumerate(own):
        p = (bp[bs[i]:bs[i + 1]].astype(np.float64) - (xa, za)) * M; q = np.roll(p, -1, 0) - p; L = np.hypot(*q.T); best = None                                                            # metres from the corner of the picture
        for k in np.argsort(-L)[:3]:
            u = q[k] / (L[k] + 1e-9); g = np.array([-u[1], u[0]]); a1, b1 = p @ u, p @ g; ar = (a1.max() - a1.min()) * (b1.max() - b1.min())
            if best is None or ar < best[0]: best = (ar, u, g, a1.min(), a1.max(), b1.min(), b1.max())
        ar, u, g, a0, a1, b0, b1 = best; full = abs(np.dot(p[:, 0], np.roll(p[:, 1], -1)) - np.dot(p[:, 1], np.roll(p[:, 0], -1))) / 2 / max(ar, 1e-6); H_ = bh[i]
        if ar < 1400 and rt.random() < .86:                                                                                                            # ---- the yard: each side goes out as far as it is free
            f_ = rt.uniform(.75, 1.35); m = np.array([rt.uniform(1.2, 3.2), rt.uniform(1.2, 3.2), rt.uniform(1.0, 3.0), rt.uniform(3.6, 8.0)])[rt.permutation(4)] * f_; e = [a0, a1, b0, b1]
            for s_ in rt.permutation(4):
                ax = s_ < 2; sg = -1 if s_ % 2 == 0 else 1; lo, hi = (e[2], e[3]) if ax else (e[0], e[1]); t_ = (lo + hi) / 2 + T01 * (hi - lo) / 2; ok_ = 0.
                for f in (1., .62, .36):
                    d = m[s_] * f
                    if d < 1.1: break
                    v = np.concatenate([np.full(7, e[s_] + sg * d), np.full(7, e[s_] + sg * max(1.0, d * .5))]); tt = np.concatenate([t_, t_]); xy = (np.outer(v, u) + np.outer(tt, g)) if ax else (np.outer(v, g) + np.outer(tt, u)); ij = (xy / mp).astype(int)
                    if ij.min() < 0 or ij[:, 0].max() >= w or ij[:, 1].max() >= h: break
                    if not occ[ij[:, 1], ij[:, 0]].any(): ok_ = d; break
                m[s_] = ok_; e[s_] += sg * ok_
            if m.max() > 1.1:
                c4 = np.array([u * e[0] + g * e[2], u * e[1] + g * e[2], u * e[1] + g * e[3], u * e[0] + g * e[3]]); kind = rt.choice(4, p=(.30, .30, .12, .28)); cv2.fillPoly(occ, [np.round(c4 / mp * (1 << SH)).astype(np.int32)], 3, cv2.LINE_8, SH); cv2.fillPoly(occ, [P(bp[bs[i]:bs[i + 1]])], 1, cv2.LINE_8, SH)
                YARD.append((*(c4 / M + (xa, za)).ravel(), kind)); hw_ = rt.uniform(1.7, 2.5)
                for s_, (j, k) in ((2, (0, 1)), (1, (1, 2)), (3, (2, 3)), (0, (3, 0))):
                    if m[s_] > 1.1 or L.max() < 6: WALL.append((*(c4[j] / M + (xa, za)), *(c4[k] / M + (xa, za)), hw_, n))
                for _ in range(rt.choice(4, p=(.34, .40, .18, .08))):                                                                                   # trees stand in the wide part of the yard
                    s_ = int(np.argmax(m * rt.uniform(.6, 1.4, 4)))
                    if m[s_] < 2.6: continue
                    d = rt.uniform(.45, .8) * m[s_]; ax = s_ < 2; sg = -1 if s_ % 2 == 0 else 1; v = e[s_] - sg * (m[s_] - d); lo, hi = (e[2], e[3]) if ax else (e[0], e[1]); t_ = rt.uniform(lo + 1, max(lo + 1.1, hi - 1)); xy = u * v + g * t_ if ax else g * v + u * t_
                    TREE.append((*(xy / M + (xa, za)), rt.uniform(3.6, 8.6), rt.integers(0, 6) if rt.random() < .86 else 6))
        la, lb = a1 - a0, b1 - b0; lift = 0.
        if full > .80 and min(la, lb) > 6.2 and H_ < 12 and bd[i] < 8 and rt.random() < .46:                                                            # ---- an upper floor over a part of the roof
            f = rt.uniform(.36, .68); lng = la >= lb; lo, hi = (a0, a1) if lng else (b0, b1); d = (hi - lo) * f; o = lo + .25 if rt.random() < .5 else hi - .25 - d; r_ = (o, o + d, b0 + .25, b1 - .25) if lng else (a0 + .25, a1 - .25, o, o + d); ce = u * (r_[0] + r_[1]) / 2 + g * (r_[2] + r_[3]) / 2
            UP.append((*(ce / M + (xa, za)), *u, (r_[1] - r_[0]) / 2, (r_[3] - r_[2]) / 2, H_, rt.uniform(2.9, 3.4), n)); lift = 1. if o < (lo + hi) / 2 - d * .3 else -1.; free_ = (r_[1] + .4, a1, b0, b1) if lng and lift > 0 else (a0, r_[0] - .4, b0, b1) if lng else (a0, a1, r_[3] + .4, b1) if lift > 0 else (a0, a1, b0, r_[2] - .4)
        else: free_ = (a0, a1, b0, b1)
        fa, fb = free_[1] - free_[0], free_[3] - free_[2]
        if full > .74 and min(fa, fb) > 4.6 and fa * fb > 34 and bd[i] < 6 and rt.random() < .30: ce = u * (free_[0] + free_[1]) / 2 + g * (free_[2] + free_[3]) / 2; r_ = min(fa, fb) / 2; SUN.append((*(ce / M + (xa, za)), rt.uniform(.62, .92) * r_, int(min(3, 1 + r_ // 2.4)), H_, n))   # ---- solar panels, they look to the south
        if n % 20000 == 0: say('  house', n)
    rg = np.random.default_rng(41); gr = lambda m0, a=rg: cv2.resize(a.normal(0, 1, (int(h * mp / m0) + 3, int(w * mp / m0) + 3)).astype(np.float32), (w // 4, h // 4), interpolation=cv2.INTER_CUBIC); far0 = np.hypot(*np.meshgrid(np.linspace(xa, xb, w // 4) + 1, np.linspace(za, zb, h // 4) + 1)); thin = np.clip(1.5 - far0 / 15, .25, 1).astype(np.float32)
    leafy = np.clip(.5 + .30 * gr(260) + .22 * gr(80), .04, 1); at = lambda a, x, z: a[np.clip(((z - za) / st / 4).astype(int), 0, a.shape[0] - 1), np.clip(((x - xa) / st / 4).astype(int), 0, a.shape[1] - 1)]; cell = lambda x, z: occ[np.clip(((z - za) / st).astype(int), 0, h - 1), np.clip(((x - xa) / st).astype(int), 0, w - 1)]
    def ring(x, z, r, ok): return np.all([ok(cell(x + a * r / M, z + b * r / M)) for a, b in ((0, 0), (1, 0), (-1, 0), (0, 1), (0, -1))], 0)
    y_ = np.array(YARD)[:, :8].reshape(-1, 4, 2); n_ = len(y_); X1, Z1 = [], []                                                                       # in the yards: up to three more
    for _ in range(9): a, b = rg.uniform(.06, .94, (2, n_, 1)); q = (y_[:, 0] * (1 - a) + y_[:, 1] * a) * (1 - b) + (y_[:, 3] * (1 - a) + y_[:, 2] * a) * b; ok = ring(q[:, 0], q[:, 1], .6, lambda c: c == 3) & (rg.random(n_) < .30 + .6 * at(leafy, q[:, 0], q[:, 1])); X1.append(q[ok, 0]); Z1.append(q[ok, 1])
    x, z = np.concatenate(X1), np.concatenate(Z1); MORE = [np.column_stack([x, z, rg.uniform(4.8, 11.5, len(x)), np.where(rg.random(len(x)) < .88, rg.integers(0, 6, len(x)), 6)])]; n1 = len(x); X1, Z1, S1 = [], [], []
    for wd, g in ROADS:                                                                                                                              # along the streets, on both sides
        if wd < 4 or wd > 24 or not X_(g): continue
        ln = shapely.LineString(g); Lm = ln.length * M
        for side in (-1, 1):
            d_ = np.cumsum(rg.uniform(7, 15, int(Lm / 11) + 2)); d_ = d_[d_ < Lm - 1]
            if not len(d_): continue
            p0, p1 = shapely.get_coordinates(shapely.line_interpolate_point(ln, d_ / M)), shapely.get_coordinates(shapely.line_interpolate_point(ln, (d_ + 1) / M)); u_ = p1 - p0; u_ /= np.hypot(*u_.T)[:, None] + 1e-12; q = p0 + np.stack([-u_[:, 1], u_[:, 0]], 1) * side * (wd / 2 + rg.uniform(2.0, 3.4, (len(d_), 1))) / M; X1.append(q[:, 0]); Z1.append(q[:, 1]); S1.append(np.full(len(q), 1. if wd > 9 else .85))
    x, z, s_ = map(np.concatenate, (X1, Z1, S1)); ok = ring(x, z, .7, lambda c: (c == 0) | (c == 3)) & (rg.random(len(x)) < .30 + .75 * at(leafy, x, z)); x, z, s_ = x[ok], z[ok], s_[ok]; MORE.append(np.column_stack([x, z, rg.uniform(5.2, 11., len(x)) * s_, rg.integers(0, 6, len(x))])); n2 = len(x)
    lot, rim, _ = parcels('near', xa, za, st, w, h); del lot; j_ = 8.5; nx_, nz_ = int(w * mp / j_), int(h * mp / j_); gx_, gz_ = np.meshgrid(np.arange(nx_), np.arange(nz_)); x, z = xa + (gx_ + rg.random(gx_.shape)).ravel() * j_ / M, za + (gz_ + rg.random(gx_.shape)).ravel() * j_ / M   # on the open land: groups, and rows on the edges of the fields
    clump = np.clip(.02 + .17 * gr(48) + .16 * gr(170) + .14 * gr(520), 0, .75) * thin; e_ = cv2.resize(cv2.dilate(rim, np.ones((5, 5))), (w // 4, h // 4), interpolation=cv2.INTER_AREA); hedge = np.clip(e_ * 1.4, 0, 1) * np.clip(.18 + .22 * gr(300), .02, .7) * thin; del rim
    ok = rg.random(len(x)) < np.maximum(at(clump, x, z), at(hedge, x, z)); x, z = x[ok], z[ok]; ok = ring(x, z, 2.2, lambda c: c == 0); x, z = x[ok], z[ok]; b_ = rg.random(len(x)) < .42; MORE.append(np.column_stack([x, z, np.where(b_, rg.uniform(1.6, 3.6, len(x)), rg.uniform(3.6, 9.2, len(x))), np.where(b_, 6, rg.integers(0, 6, len(x)))]))
    say('town: more trees in yards', n1, 'on streets', n2, 'on open land', len(x)); del far0, thin, leafy, clump, hedge, e_
    # the lanes near the scheme: every house takes the shortest free way to the next road, and never through a yard. A way that several houses share is a lane, and the more houses, the wider. So all lanes hang together and end at a road, as in a real village
    from scipy.sparse import coo_matrix; from scipy.sparse.csgraph import dijkstra
    rl = np.random.default_rng(51); solid = np.isin(occ, (1, 3)).astype(np.uint8); dens = cv2.resize(cv2.GaussianBlur(cv2.resize(solid.astype(np.float32), (w // 8, h // 8), interpolation=cv2.INTER_AREA), (0, 0), 28 / mp / 8), (w, h), interpolation=cv2.INTER_LINEAR)
    xc, xd, zc, zd = REG['core'][:4]; i0, i1, j0, j1 = (int((v - o) / st) // 2 * 2 for v, o in ((xc, xa), (xd, xa), (zc, za), (zd, za))); oc = occ[j0:j1, i0:i1]; hc, wc = oc.shape[0] // 2, oc.shape[1] // 2; pool = lambda a: a.reshape(hc, 2, wc, 2).mean((1, 3), dtype=np.float32)
    house, yard, road_ = pool(oc == 1), pool(oc == 3), pool(oc == 2); wall_ = cv2.distanceTransform(1 - solid[j0:j1, i0:i1], cv2.DIST_L2, 5)[::2, ::2] * mp; cost = 1 + 60 * house + 16 * yard + 2.4 * np.exp(-wall_ / 1.6); cost[pool(oc == 4) > 0] = 1e4; cost[(road_ > .4) & (house == 0)] = .8; ID = np.arange(hc * wc).reshape(hc, wc); I_, J_, C2 = [], [], []
    for (sa, sb), len_ in (((np.s_[:, :-1], np.s_[:, 1:]), 1.), ((np.s_[:-1], np.s_[1:]), 1.), ((np.s_[:-1, :-1], np.s_[1:, 1:]), 1.4142), ((np.s_[:-1, 1:], np.s_[1:, :-1]), 1.4142)): c2 = (cost[sa] + cost[sb]) * .5 * len_; k = c2 < 1e3; I_.append(ID[sa][k]); J_.append(ID[sb][k]); C2.append(c2[k])
    gr_ = coo_matrix((np.concatenate(C2), (np.concatenate(I_), np.concatenate(J_))), shape=(hc * wc,) * 2).tocsr(); del I_, J_, C2, ID
    far_, pre, _ = dijkstra(gr_, directed=False, indices=np.flatnonzero((road_ > .4) & (house == 0)), min_only=True, return_predecessors=True, limit=260); del gr_
    use_ = np.zeros(hc * wc, np.int32); PATH = []; hx = ((bc[own] - (xa, za)) / st - (i0, j0)) / 2; hx = hx[(hx.min(1) > 9) & (hx[:, 0] < wc - 9) & (hx[:, 1] < hc - 9)].astype(int); free2 = (house == 0) & (yard < .3); far2 = far_.reshape(hc, wc); gy_, gx_ = np.mgrid[-8:9, -8:9]
    for x, z in hx:
        q = far2[z - 8:z + 9, x - 8:x + 9] + 3. * np.hypot(gx_, gy_); q = np.where(free2[z - 8:z + 9, x - 8:x + 9], q, np.inf); k = int(q.argmin())
        if not np.isfinite(q.flat[k]): continue
        n = (z + k // 17 - 8) * wc + x + k % 17 - 8; L_ = [n]
        while pre[n] >= 0: n = pre[n]; L_.append(n)
        if len(L_) > 3: PATH.append(np.array(L_)); use_[L_] += 1
    LANE = []; done_ = np.zeros(hc * wc, bool)                                                                                                            # (points, width in metres): smooth lines, each part only one time
    for L_ in sorted(PATH, key=len, reverse=True):
        q = np.stack([L_ % wc, L_ // wc], 1).astype(np.float32); e = len(q); pad = np.vstack([np.repeat(q[:1], 6, 0), q, np.repeat(q[-1:], 6, 0)]); q = np.stack([np.convolve(pad[:, a_], np.hanning(15)[1:-1] / np.hanning(15)[1:-1].sum(), 'same') for a_ in (0, 1)], 1)[6:6 + e]; q = ((q + .5) * 2 + (i0, j0)) * st + (xa, za); n = use_[L_]; new = ~done_[L_]; done_[L_] = True
        for lo, hi, wd in ((2, 5, 2.7), (5, 13, 3.5), (13, 10 ** 6, 4.4)):
            k = np.flatnonzero((n >= lo) & (n < hi) & new)
            if len(k) > 1: LANE.append((q[max(0, k[0] - 1):k[-1] + 3], wd))
    way = np.zeros((h, w), np.uint8); [cv2.polylines(way, [P(q)], False, 1, int(round((wd + 1.2) / mp)), cv2.LINE_8, SH) for q, wd in LANE]; on = lambda x, z: way[np.clip(((z - za) / st).astype(int), 0, h - 1), np.clip(((x - xa) / st).astype(int), 0, w - 1)] > 0
    X2 = lambda x, z, lo, hi, p, bush=.0: (lambda k: MORE.append(np.column_stack([x[k], z[k], rl.uniform(lo, hi, k.sum()), np.where(rl.random(k.sum()) < bush, 6, rl.integers(0, 6, k.sum()))])))((rl.random(len(x)) < p) & (dscheme(x, z) < 8.5)); B1, CAR = [], []
    for q, wd in LANE:                                                                                                                                    # trees and some cars beside the lanes
        ln = shapely.LineString(q); Lm = ln.length * M
        for gap, off, out_ in ((9., lambda n: wd / 2 + rl.uniform(1., 2.4, n), B1), (62., lambda n: np.full(n, wd / 2 - .95), CAR)):
            if out_ is CAR and wd < 3: continue
            d_ = np.cumsum(rl.exponential(gap, int(Lm / gap * 3) + 3) + 3); d_ = d_[d_ < Lm - 1.5]
            if len(d_): p0, p1 = (shapely.get_coordinates(shapely.line_interpolate_point(ln, (d_ + e) / M)) for e in (0, 1.4)); u_ = p1 - p0; u_ /= np.hypot(*u_.T)[:, None] + 1e-12; sd = rl.choice((-1, 1), len(d_)); v = p0 + np.stack([-u_[:, 1], u_[:, 0]], 1) * (sd * off(len(d_)))[:, None] / M; out_.append(np.column_stack([v, np.arctan2(u_[:, 1], u_[:, 0])]))
    B1 = np.vstack(B1); x, z = B1[:, 0], B1[:, 1]; ok = ring(x, z, .8, lambda c: (c == 0) | (c == 3)) & ~on(x, z); X2(x[ok], z[ok], 4.6, 10.5, .8)
    for _ in range(4): a, b = rl.uniform(.08, .92, (2, n_, 1)); q = (y_[:, 0] * (1 - a) + y_[:, 1] * a) * (1 - b) + (y_[:, 3] * (1 - a) + y_[:, 2] * a) * b; ok = ring(q[:, 0], q[:, 1], .7, lambda c: c == 3); X2(q[ok, 0], q[ok, 1], 4.8, 10.5, .5, .1)                                       # in the yards
    j_ = 8.; nx_, nz_ = int(w * mp / j_), int(h * mp / j_); gx_, gz_ = np.meshgrid(np.arange(nx_), np.arange(nz_)); x, z = xa + (gx_ + rl.random(gx_.shape)).ravel() * j_ / M, za + (gz_ + rl.random(gx_.shape)).ravel() * j_ / M; ok = ring(x, z, 1.6, lambda c: c == 0) & ~on(x, z); x, z = x[ok], z[ok]; X2(x, z, 4.2, 11.5, .30 * np.clip((dens[np.clip(((z - za) / st).astype(int), 0, h - 1), np.clip(((x - xa) / st).astype(int), 0, w - 1)] - .08) / .12, 0, 1), .25)   # on the free ground between the houses
    say('town: ways', len(PATH), 'lanes', round(sum(shapely.LineString(q).length for q, _ in LANE) * M / 1000, 1), 'km, trees beside them, in the yards, between the houses', [len(q) for q in MORE[3:]]); del far_, pre, use_, cost, house, yard, road_
    for wd, g in ROADS:                                                                                                                              # parked cars beside the small streets
        if not 4 <= wd <= 11 or not X_(g) or dscheme(g[:, 0], g[:, 1]).min() > 6: continue
        ln = shapely.LineString(g); Lm = ln.length * M; d_ = np.cumsum(rl.exponential(38, int(Lm / 20) + 2) + 7); d_ = d_[d_ < Lm - 3]
        if len(d_): p0, p1 = (shapely.get_coordinates(shapely.line_interpolate_point(ln, (d_ + e) / M)) for e in (0, 2)); u_ = p1 - p0; u_ /= np.hypot(*u_.T)[:, None] + 1e-12; sd = rl.choice((-1, 1), len(d_)); q = p0 + np.stack([-u_[:, 1], u_[:, 0]], 1) * (sd * (wd / 2 - .75))[:, None] / M; CAR.append(np.column_stack([q, np.arctan2(u_[:, 1], u_[:, 0]) + (rl.random(len(d_)) < .4) * np.pi]))
    CAR = np.vstack(CAR); CAR = CAR[(dscheme(CAR[:, 0], CAR[:, 1]) > .03) & (dscheme(CAR[:, 0], CAR[:, 1]) < 7)]; TREE = np.vstack([np.array(TREE, np.float64), *MORE])
    YARD, WALL, TREE, UP, SUN = (np.array(q, np.float64) for q in (YARD, WALL, TREE, UP, SUN)); gy = lambda q, a=0: ground(q[:, a], q[:, a + 1], .8).astype(np.float32)
    np.savez_compressed(OUT + '/town.npz', wall=WALL.astype(np.float32), wy=np.stack([gy(WALL), gy(WALL, 2)], 1), tree=TREE.astype(np.float32), ty=gy(TREE), up=UP.astype(np.float32), sun=SUN.astype(np.float32), uy=by[own[UP[:, -1].astype(int)]], sy=by[own[SUN[:, -1].astype(int)]], own=own, car=CAR.astype(np.float32), cy=gy(CAR))
    say('town: yards', len(YARD), 'walls', len(WALL), 'trees', len(TREE), 'upper floors', len(UP), 'roofs with solar panels', len(SUN), 'parked cars', len(CAR))
    # the ground of the town: every yard its own (concrete, earth, bricks, green), and worn lanes between the yards
    built = ((occ == 1) | (occ == 3)).astype(np.uint8); D_ = cv2.distanceTransform(1 - built, cv2.DIST_L2, 5) * mp
    ss = lambda x, a, b: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1)); lane = ss(dens, .16, .34) * ss(D_, 6.5, 2.8) * (occ == 0); worn = ss(dens, .10, .30) * (occ == 0) * .45; lawn = ss(dens, .07, .20) * (occ == 0); del D_, built
    COL = [(.300, .292, .270), (.205, .178, .132), (.225, .150, .110), (.074, .112, .036)]; rc = np.random.default_rng(22); tn = rc.uniform(.80, 1.20, len(YARD))
    for k in ('core', 'near'):
        f = f'{OUT}/alb-{k}.png'; img = cv2.imread(f)[..., ::-1].copy(); xk, xl, zk, zl = REG[k][:4]; W_ = img.shape[1]; sk = (xl - xk) / W_; H_ = img.shape[0]; mx_, my_ = np.meshgrid((((np.arange(W_) + .5) * sk + xk - xa) / st - .5).astype(np.float32), (((np.arange(H_) + .5) * sk + zk - za) / st - .5).astype(np.float32))
        n_ = 1 + noise(H_, W_, sk * M, ((2.5, .06), (8, .07), (30, .07))); la_ = cv2.remap(lane.astype(np.float32), mx_, my_, cv2.INTER_LINEAR) * .90; lk_ = np.clip(.42 + noise(H_, W_, sk * M, ((26, .16), (110, .20), (330, .20))), 0, 1)[..., None]; wo_ = cv2.remap(worn.astype(np.float32), mx_, my_, cv2.INTER_LINEAR); sho_, wy_ = np.zeros((2, H_, W_), np.uint8); [cv2.polylines(a_, [ip(q, xk, zk, sk)], False, 255, max(1, int(round((wd + e) / (sk * M)))), cv2.LINE_AA, SH) for q, wd in LANE for a_, e in ((sho_, 1.7), (wy_, 0))]; lw_ = cv2.remap(lawn.astype(np.float32), mx_, my_, cv2.INTER_LINEAR) * np.clip(.42 + noise(H_, W_, sk * M, ((5, .22), (22, .42), (90, .40))), 0, 1); pv_ = np.clip(.80 + noise(H_, W_, sk * M, ((70, .30), (260, .55))), 0, 1)[..., None]; del mx_, my_
        for y0_ in range(0, H_, 1024):
            q = slice(y0_, y0_ + 1024); a_ = img[q].astype(np.float32); a_ += (np.float32(G8(.205, .182, .140)) - a_) * wo_[q][..., None]; lc_ = np.float32(G8(.092, .090, .086)) * (1 - lk_[q]) + np.float32(G8(.215, .202, .178)) * lk_[q]; a_ += (np.clip(lc_ * n_[q][..., None], 0, 255) - a_) * la_[q][..., None] * .55; a_ += (np.float32(G8(.082, .112, .040)) * n_[q][..., None] - a_) * lw_[q][..., None] * .78; pc_ = np.float32(G8(.090, .088, .084)) * (1 - pv_[q]) + np.float32(G8(.310, .290, .250)) * pv_[q]; a_ += (np.float32(G8(.190, .166, .124)) - a_) * (sho_[q][..., None] / 255 * .6); a_ += (np.clip(pc_ * n_[q][..., None], 0, 255) - a_) * (wy_[q][..., None] / 255 * .95); img[q] = np.clip(a_, 0, 255).astype(np.uint8)
        for q, t_ in zip(YARD, tn):
            g_ = q[:8].reshape(4, 2)
            if g_[:, 0].max() > xk and g_[:, 0].min() < xl and g_[:, 1].max() > zk and g_[:, 1].min() < zl: cv2.fillPoly(img, [ip(g_, xk, zk, sk)], G8(*(np.array(COL[int(q[8])]) * t_)), cv2.LINE_AA, SH)
        cv2.imwrite(f, img[..., ::-1], [cv2.IMWRITE_PNG_COMPRESSION, 1]); say('town: ground', k)
