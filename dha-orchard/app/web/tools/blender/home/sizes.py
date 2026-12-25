#!/usr/bin/env python3
"""The three plot sizes from straight above, at one scale, like a photo from a drone: grass, bare earth, the street, an example house in chalk lines, and our own cars at their true size.
  python3 sizes.py --size 900 --samples 24     a preview -> prev/sizes.png          python3 sizes.py --final -> out/sizes.png          --grade: only the colours again
The page lays its words over this picture (src/home-view.js, sizePic): FRAME and PLOTS here are the same numbers as there."""
import sys, os, argparse, math
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
A = argparse.ArgumentParser(); A.add_argument('--size', type=int, default=900); A.add_argument('--samples', type=int, default=24); A.add_argument('--final', action='store_true'); A.add_argument('--grade', action='store_true'); A.add_argument('--threads', type=int, default=4); A.add_argument('--ev', type=float, default=0); a = A.parse_args()
import bpy
bpy.ops.wm.read_factory_settings(use_empty=True)
from common import *
import materials; materials.ST.update(state='plot', wet=0.0)
from materials import P, _M
import sky, street, plants, finish
from cars import car
FT = .3048; FRAME = (-25.6, 25.0, -8.35, 33.2)                                   # metres: west, east, south, north
PLOTS = [('1 Kanal', -24.0, 50, 90), ('14 Marla', -4.76, 40, 80), ('10 Marla', 11.43, 32, 70)]          # name, west edge, wide, deep (feet)
# the example houses, in feet from the front corner of the plot: outline, walls inside, car porch (a dashed roof line), cars (kind, colour, middle, turn)
HOUSE = [
    dict(out=[(5, 43), (23, 43), (23, 28), (45, 28), (45, 80), (5, 80)], wall=[(23, 43, 45, 43), (27, 43, 27, 62), (27, 54, 45, 54), (5, 62, 36, 62), (36, 54, 36, 62), (23, 62, 23, 80), (23, 70, 29, 70), (29, 62, 29, 80), (36, 62, 45, 62)], porch=(3.5, 21.5, 22.6, 43), cars=[('tall', 'white', 8.3, 32.6, 0), ('saloon', 'graphite', 17.4, 31.6, 180)]),
    dict(out=[(19, 34), (36, 34), (36, 72), (4, 72), (4, 22), (19, 22)], wall=[(4, 34, 19, 34), (18, 34, 18, 54), (4, 44, 18, 44), (4, 54, 36, 54), (10, 44, 10, 54), (21, 54, 21, 72), (16, 62, 21, 62), (16, 54, 16, 72)], porch=(19.4, 15.6, 36.6, 34), cars=[('saloon', 'silver', 23.6, 24.6, 0), ('small', 'white', 32.4, 25.6, 0)]),
    dict(out=[(3.5, 33), (14, 33), (14, 18), (28.5, 18), (28.5, 63), (3.5, 63)], wall=[(14, 33, 28.5, 33), (18, 33, 18, 49), (18, 42, 28.5, 42), (3.5, 49, 28.5, 49), (15, 49, 15, 63), (15, 56, 20, 56), (20, 49, 20, 63)], porch=(2.4, 12.4, 13.6, 33), cars=[('small', 'teal', 8.0, 23.4, 180)])]
DOORS = [[(8.5, 43, 12, 43), (23, 34, 23, 37), (30, 43, 33.5, 43), (27, 47, 27, 50.5), (10, 62, 13, 62), (31, 62, 34, 62)], [(19, 27, 19, 30), (23, 34, 26.5, 34), (18, 38, 18, 41), (24, 54, 27, 54), (6, 54, 9, 54)], [(6, 33, 9.5, 33), (14, 25, 14, 28), (18, 36, 18, 39), (6, 49, 9, 49), (22, 49, 25, 49)]]

# ------------------------------------------------------------------ light: a low, warm sun from the west, as on the land pictures; the sky fills the shade
sky.SKY['plot'].update(el=24, az=296, strength=.105, cloud=.25, dust=1.1); sky.world()
s = bpy.data.objects['sun']; s.data.energy = 6.2; s.data.color = (1.0, .82, .62); s.data.angle = math.radians(1.1)

# ------------------------------------------------------------------ ground
@materials.material('earth')
def _(g):                                                                         # bare earth of the site: sand, red clay, small stones, tracks (vertex colour: red = track, green = trodden)
    p = g.pos(); n = g.noise(p, .16, 8, .62); m = g.noise(p, 1.3, 7, .66); f = g.noise(p, 26, 6, .72); t = g.xyz(g.attr('mark'))
    c = g.mix(g.rng(n, .34, .66, 0, 1, True), srgb('#a1896a'), srgb('#8a6f54')); c = g.mix(g.rng(m, .46, .74, 0, .38), c, srgb('#75614a')); c = g.mix(g.rng(m, .20, .40, .40, 0), c, srgb('#b8a283')); c = g.mix(g.rng(f, .52, .80, 0, .5), c, srgb('#c0a988')); c = g.mix(g.rng(f, .18, .42, .5, 0), c, srgb('#5b4a37'))
    c = g.mix(g.math('MULTIPLY', t[0], g.rng(f, .2, .7, .35, .8)), c, srgb('#a98d69')); pe = g('TexVoronoi', {'Vector': p, 'Scale': 13}, 'Distance'); st = g.math('MULTIPLY', g.rng(pe, .10, .17, 1, 0), g.rng(g.noise(p, .8, 4), .5, .66, 0, 1)); c = g.mix(g.math('MULTIPLY', st, .7), c, srgb('#a8a096'))
    g.out(P(g, c, .95, g.bump(g.math('ADD', g.math('MULTIPLY', m, .045), g.math('ADD', g.math('MULTIPLY', f, .014), g.math('MULTIPLY', st, .02))), 1), Specular_IOR_Level=.15))
@materials.material('chalk')
def _(g):                                                                         # white lime on grass, as builders mark a house: it has gaps
    p = g.pos(); f = g.noise(p, 17, 6, .75); m = g.noise(p, 2.2, 4, .6); al = g.math('MULTIPLY', g.rng(f, .30, .52, .25, 1), g.rng(m, .22, .42, .55, 1)); g.out(g('MixShader', {0: al, 1: g('BsdfTransparent', {}), 2: P(g, '#f6f3ea', .9)}))
materials.simple('edge', '#dc9f2c', .5, Emission_Color=srgb('#e8a92f'), Emission_Strength=.22); materials.simple('pillar', '#ece8de', .7)
def dist(X, Y, seg):                                                              # distance to a polyline
    b = np.full(np.broadcast(X, Y).shape, 1e9)
    for (xa, ya), (xb, yb) in zip(seg[:-1], seg[1:]): vx, vy = xb - xa, yb - ya; t = np.clip(((X - xa) * vx + (Y - ya) * vy) / (vx * vx + vy * vy + 1e-9), 0, 1); b = np.minimum(b, np.hypot(X - xa - t * vx, Y - ya - t * vy))
    return b
at = lambda i, x, y: (PLOTS[i][1] + x * FT, .12 + y * FT)
TR = []                                                                           # tyre tracks: from the street to the cars, and an old one behind the plots
for i, h in enumerate(HOUSE):
    for k, (kind, col, x, y, r) in enumerate(h['cars']):
        for sg in (-.74, .74): X0, Y0 = at(i, x, y); TR.append([(X0 + sg - .25 * (k - .5), -2.6), (X0 + sg - .10 * (k - .5), .8), (X0 + sg, Y0 - 1.2), (X0 + sg, Y0 + .4)])
for sg in (-.8, .8): TR.append([(-30, 29.9 + sg), (-12, 30.4 + sg), (-6.6, 28.9 + sg), (1, 27.0 + sg), (9.6, 26.3 + sg), (15, 24.3 + sg), (24, 24.0 + sg), (30, 24.8 + sg)])
def track(X, Y): w = .05 * field(X, Y, 5, 2.2, 77); return np.max([np.clip((.19 - dist(X + w, Y + w, t)) / .08, 0, 1) for t in TR], 0) * np.clip(.72 + .30 * field(X, Y, 4, 1.8, 78), .2, 1)
inside = lambda X, Y, m=0.0: np.any([(X > x + m) & (X < x + w * FT - m) & (Y > .12 + m) & (Y < .12 + d * FT - m) for _, x, w, d in PLOTS], 0)
g0 = lambda x, y: .10 + .05 * field(x, y, 14, 2.4, 31) + .018 * field(x, y, 3, 2, 32)
street.street(); [bpy.data.objects.remove(bpy.data.objects[n]) for n in ('footpath_far_l', 'footpath_far_r', 'manhole') if n in bpy.data.objects]
b = Batch('pavers2', 'paver', .004); r = random.Random(9)
for iy in range(14):
    y = -1.47 + iy * .105
    for x0, x1 in ((-32, -26), (17, 28)):
        x = x0 + (iy % 2) * .1
        while x < x1: b.box(x + .002, x + .198, y + .002, y + .102, .08, street.Z_FP + r.gauss(0, .0011)); x += .2
for i in (0, 2):                                                                  # the two drives over the grass strip
    x0, x1 = at(i, HOUSE[i]['porch'][0], 0)[0] + .15, at(i, HOUSE[i]['porch'][2], 0)[0] - .15; n = int((x1 - x0) / .105)
    for ix in range(n):
        y = -2.95 + (ix % 2) * .1 - .1
        while y < -1.5:
            ya, yb = max(y, -2.95), min(y + .2, -1.5)
            if yb - ya > .04: b.box(x0 + ix * .105 + .002, x0 + ix * .105 + .103, ya + .002, yb - .002, .06, .185 + r.gauss(0, .001))
            y += .2
b.done()
collection('ground'); x0, x1, y0, y1, st = -32, 30, .02, 36, .06; nx, ny = int(round((x1 - x0) / st)) + 1, int(round((y1 - y0) / st)) + 1; X, Y = np.meshgrid(np.linspace(x0, x1, nx), np.linspace(y0, y1, ny), indexing='ij'); T = track(X, Y)
Z = g0(X, Y) - .035 * T + .02 * np.clip(field(X, Y, 1.4, 1.6, 33), 0, 3) * ~inside(X, Y, -.2); o = street.terrain_grid('earth', 'earth', x0, x1, y0, y1, st, lambda x, y: Z); at_ = o.data.attributes.new('mark', 'FLOAT_COLOR', 'POINT'); C = np.zeros((X.size, 4), np.float32); C[:, 0] = T.ravel(); C[:, 3] = 1; at_.data.foreach_set('color', C.ravel())

# ------------------------------------------------------------------ grass: thick and thin places, less in the tracks
den = lambda X, Y:   .55 * field(X, Y, 27, 2.1, 51) + .45 * field(X, Y, 8, 1.7, 52); fresh = lambda X, Y: field(X, Y, 23, 2.2, 61) + .4 * field(X, Y, 5, 1.8, 62)
free = lambda X, Y, r: r.random(len(X)) > .86 * track(X, Y); IN = (-25, 22, .1, 28)
collection('grass')
plants.spread('in1', 'lawn', *IN, 150000, g0, (1.0, 1.75), lambda X, Y, r: inside(X, Y, .08) & free(X, Y, r) & (den(X, Y) + r.normal(0, .5, len(X)) > -1.5) & (fresh(X, Y) + r.normal(0, .5, len(X)) > -.9), 1, .25)
plants.spread('in2', 'green', *IN, 62000, g0, (.45, 1.0), lambda X, Y, r: inside(X, Y, .10) & free(X, Y, r) & (den(X, Y) + r.normal(0, .5, len(X)) > -.8), 2, .3)
plants.spread('in3', 'dry', *IN, 34000, g0, (.35, .8), lambda X, Y, r: inside(X, Y, .10) & free(X, Y, r) & (fresh(X, Y) + r.normal(0, .5, len(X)) < .35), 3, .3)
OUT = (-32, 30, .1, 36)
plants.spread('out1', 'dry', *OUT, 60000, g0, (.35, 1.0), lambda X, Y, r: ~inside(X, Y, -.10) & free(X, Y, r) & (den(X + 40, Y) + r.normal(0, .5, len(X)) > .25), 4, .3)
plants.spread('out2', 'green', *OUT, 42000, g0, (.35, .95), lambda X, Y, r: ~inside(X, Y, -.10) & free(X, Y, r) & (den(X + 40, Y) + r.normal(0, .4, len(X)) > .62), 5, .3)
collection('verge'); plants.verge(False); zf = lambda x, y: .128 + .012 * field(x, y, 6, 2, 8)
off = lambda X, Y, r: ~np.any([(X > at(i, HOUSE[i]['porch'][0], 0)[0]) & (X < at(i, HOUSE[i]['porch'][2], 0)[0]) for i in (0, 2)], 0)
plants.spread('vg4', 'lawn', -32, -16, -2.6, -1.56, 5200, zf, (.8, 1.7), off, 6); plants.spread('vg5', 'lawn', 12, 28, -2.6, -1.56, 5200, zf, (.8, 1.7), off, 7)
R = np.random.default_rng(12); collection('stones')                                # stones and weeds on the open earth
n = 900; px, py = R.uniform(-32, 30, n), R.uniform(.3, 35, n); k = ~inside(px, py, -.3) & (track(px, py) < .2); px, py = px[k], py[k]
proto = hidden('stone_p')
for q in range(4): sphere(f'st{q}', 'gravel', (0, 0, 0), .06, proto, 8)
for q in proto.objects:
    for v in q.data.vertices: v.co *= 1 + .5 * (R.random() - .5); v.co.z *= .6
scatter('stones', proto, np.stack([px, py, g0(px, py)], 1), np.stack([R.uniform(0, 6, len(px))] * 3, 1), .35 + R.random(len(px)) ** 4 * 1.7)

# ------------------------------------------------------------------ the edge of each plot, and the example house
collection('marks'); b = Batch('pillars', 'pillar', .02)
for n, x, w, d in PLOTS:
    C = [(x, .12), (x + w * FT, .12), (x + w * FT, .12 + d * FT), (x, .12 + d * FT)]
    for k in range(4):
        (xa, ya), (xb, yb) = C[k], C[(k + 1) % 4]; b.box(xa - .15, xa + .15, ya - .15, ya + .15, 0, .62); q = np.linspace(0, 1, 40); tube(f'l{n}{k}', 'edge', np.stack([xa + (xb - xa) * q, ya + (yb - ya) * q, g0(xa + (xb - xa) * q, ya + (yb - ya) * q) + .13], 1), .065, 8)
b.done()
V, F = [], []
def stripe(i, xa, ya, xb, yb, w, dash=None):
    (xa, ya), (xb, yb) = at(i, xa, ya), at(i, xb, yb); L = math.hypot(xb - xa, yb - ya); u = np.array([xb - xa, yb - ya]) / L; nrm = np.array([-u[1], u[0]]); s = 0.0
    while s < L - .01:
        e = min(L, s + (dash[0] if dash else L)); t = np.arange(s, e + .05, .10).clip(max=e); t = np.unique(t); c = np.array([xa, ya]) + u * t[:, None]; j = (w / 2 * (1 + .10 * field(c[:, 0], c[:, 1], 3, 1.8, 88 + i)))[:, None]; k0 = sum(len(v) for v in V)
        for sg in (-1, 1): q = c + nrm * j * sg; V.append(np.c_[q, g0(q[:, 0], q[:, 1]) + .075])
        m = len(t); a_ = np.arange(m - 1); F.append(np.stack([a_, a_ + 1, a_ + m + 1, a_ + m], 1) + k0); s = e + (dash[1] if dash else 0)
def cut(line, doors):                                                             # a wall line without its door openings
    xa, ya, xb, yb = line; H = abs(ya - yb) < 1e-6; lo, hi = sorted((xa, xb) if H else (ya, yb)); c = ya if H else xa; P0 = [(lo, hi)]
    for x, y, u, v in doors:
        if (abs(y - v) < 1e-6) == H and abs((y if H else x) - c) < .01: p, q = sorted((x, u) if H else (y, v)); P0 = [z for l, h in P0 for z in ((l, min(h, p)), (max(l, q), h)) if z[1] - z[0] > .2]
    return [(l, c, h, c) if H else (c, l, c, h) for l, h in P0]
for i, h in enumerate(HOUSE):
    O = h['out']
    for k in range(len(O)): [stripe(i, *z, .105) for z in cut((*O[k], *O[(k + 1) % len(O)]), DOORS[i])]
    for w in h['wall']: [stripe(i, *z, .065) for z in cut(w, DOORS[i])]
    xa, ya, xb, yb = h['porch']; [stripe(i, *z, .07, (.55, .38)) for z in ((xa, ya, xb, ya), (xa, ya, xa, yb), (xb, ya, xb, yb))]
mesh_np('chalk', np.concatenate(V), np.concatenate(F), 'chalk')
collection('cars'); [car(f'car{i}{k}', kind, (*at(i, x, y), float(g0(*at(i, x, y))) - .02), rot + (2.0, -1.4, 1.1)[(i + k) % 3], col) for i, h in enumerate(HOUSE) for k, (kind, col, x, y, rot) in enumerate(h['cars'])]
collection('trees')
for i, (x, y) in enumerate(((-15.6, -2.05), (-6.9, -2.05), (9.2, -2.05), (21.6, -2.05))): plants.place(f'yt{i}', plants.young(6 + i % 2), (x, y, .12), i * 1.3, 1.25 + .12 * (i % 3))
plants.place('big', plants.kachnar(3), (24.1, 28.6, .1), .7, 1.05); plants.place('big2', plants.kachnar(3), (6.6, 34.2, .1), 2.3, .95)

# ------------------------------------------------------------------ camera, render, colours
sc = bpy.context.scene; x0, x1, y0, y1 = FRAME; d = bpy.data.cameras.new('top'); o = bpy.data.objects.new('top', d); sc.collection.objects.link(o); d.type = 'ORTHO'; d.ortho_scale = max(x1 - x0, y1 - y0); d.clip_end = 200; o.location = ((x0 + x1) / 2, (y0 + y1) / 2, 60); sc.camera = o
W = 1600 if a.final else a.size; H = round(W * (y1 - y0) / (x1 - x0)); sc.render.engine = 'CYCLES'; c = sc.cycles; c.device = 'CPU'; c.samples = 56 if a.final else a.samples; c.use_adaptive_sampling = True; c.adaptive_threshold = .02 if a.final else .04; c.use_denoising = True; c.denoiser = 'OPENIMAGEDENOISE'; c.max_bounces = 6; c.transparent_max_bounces = 12; c.caustics_reflective = c.caustics_refractive = False
sc.render.resolution_x, sc.render.resolution_y = W, H; sc.render.resolution_percentage = 100; sc.render.threads_mode = 'FIXED'; sc.render.threads = a.threads
exr = HOME + '/work/sizes.exr'; os.makedirs(HOME + '/work', exist_ok=True); sc.render.image_settings.file_format = 'OPEN_EXR'; sc.render.image_settings.color_depth = '16'; sc.render.image_settings.color_mode = 'RGB'; sc.render.filepath = exr
if not a.grade: say('render', W, H); bpy.ops.render.render(write_still=True); say('done')
OUTP = HOME + ('/out/sizes.png' if a.final else '/prev/sizes.png'); finish.finish(exr, OUTP, 'plot', a.ev + .28, W / 2440); say('graded', W, H)
