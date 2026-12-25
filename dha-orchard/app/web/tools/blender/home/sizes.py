#!/usr/bin/env python3
"""The three plot sizes from straight above, at one scale, like a photo from a drone: on each plot a pale example house with its drive, lawn and low wall, then the street, and our own cars at their true size.
  python3 sizes.py --size 900 --samples 24     a preview -> prev/sizes.png          python3 sizes.py --final -> out/sizes.png          --grade: only the colours again
The page lays its words over this picture (src/home-view.js, sizePic): FRAME and PLOTS here are the same numbers as there. The houses are drawn examples, not the plans of real houses."""
import sys, os, argparse, math
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
A = argparse.ArgumentParser(); A.add_argument('--size', type=int, default=900); A.add_argument('--samples', type=int, default=24); A.add_argument('--final', action='store_true'); A.add_argument('--grade', action='store_true'); A.add_argument('--threads', type=int, default=4); A.add_argument('--ev', type=float, default=0.0); a = A.parse_args()
import bpy
bpy.ops.wm.read_factory_settings(use_empty=True)
from common import *
import shapely
from shapely.geometry import Polygon, box as rect
from shapely.ops import unary_union
from mathutils.geometry import tessellate_polygon
import materials; materials.ST.update(state='plot', wet=0.0)
from materials import P, _M
import sky, street, plants, finish
from cars import car
FT = .3048; FRAME = (-25.6, 25.0, -8.35, 33.2)                                   # metres: west, east, south, north
PLOTS = [('1 Kanal', -24.0, 50, 90), ('14 Marla', -4.76, 40, 80), ('10 Marla', 11.43, 32, 70)]          # name, west edge, wide, deep (feet)
at = lambda i, x, y: (PLOTS[i][1] + x * FT, .12 + y * FT)
shape = lambda i, q: Polygon([at(i, x, y) for x, y in q]) if len(q) > 2 else rect(*at(i, *q[0]), *at(i, *q[1]))
Z0, Z1, Z2 = 3.7, 7.1, 9.6                                                        # the floors: terrace, roof, top of the stair room
# the example houses, in feet from the front corner of the plot: ground floor, upper floor (smaller: the rest is a terrace), stair room, drive, wooden deck, cars (kind, colour, middle, turn), trees and shrubs (middle, size)
HOUSE = [
    dict(ground=[(5, 43), (23, 43), (23, 28), (45, 28), (45, 80), (5, 80)], upper=[(5, 43), (23, 43), (23, 38), (45, 38), (45, 71), (31, 71), (31, 80), (5, 80)], stairs=[(23, 50), (32, 62)], drive=[(3.5, 0), (21.5, 43)], deck=[(24.6, 29.6), (43.4, 38)], shade=[(32, 29.6), (43.4, 38)],
         sun=[(7, 59.5, 4, 2)], air=[(42.6, 45), (42.6, 49), (42.6, 53)], cars=[('tall', 'white', 8.3, 32.6, 0), ('saloon', 'graphite', 17.4, 31.6, 180)], trees=[(39.5, 13.5, .78), (45.6, 84.4, .5)], tone='#b8ae9e'),
    dict(ground=[(19, 34), (36, 34), (36, 72), (4, 72), (4, 22), (19, 22)], upper=[(4, 31), (19, 31), (19, 34), (36, 34), (36, 63), (4, 63)], stairs=[(15.5, 42), (24, 53)], drive=[(19.6, 0), (36.4, 34)], deck=[(5.6, 23.6), (17.4, 31)], shade=[(5.6, 23.6), (12, 31)],
         sun=[(26.4, 50, 2, 2)], air=[(6.6, 58), (6.6, 54)], cars=[('saloon', 'silver', 23.6, 24.6, 0), ('small', 'white', 32.4, 25.6, 0)], trees=[(8.6, 10.6, .66)], tone='#b9b2a6'),
    dict(ground=[(3.5, 33), (14, 33), (14, 18), (28.5, 18), (28.5, 63), (3.5, 63)], upper=[(3.5, 33), (14, 33), (14, 27), (28.5, 27), (28.5, 55), (3.5, 55)], stairs=[(13, 40), (21, 50)], drive=[(2.4, 0), (13.6, 33)], deck=[(15.6, 19.6), (26.9, 27)], shade=[],
         sun=[], air=[(26, 49), (26, 45)], cars=[('small', 'teal', 8.0, 23.4, 180)], trees=[(24.2, 8.6, .56)], tone='#b5aa98')]

# ------------------------------------------------------------------ light: a warm sun from the west, high enough that a house does not hide the next plot; the sky fills the shade
sky.SKY['plot'].update(el=48, az=300, strength=.145, cloud=.25, dust=1.1); sky.world()
s = bpy.data.objects['sun']; s.data.energy = 3.55; s.data.color = (1.0, .87, .71); s.data.angle = math.radians(1.1)

# ------------------------------------------------------------------ ground and materials
@materials.material('turf')
def _(g):                                                                         # the open land under the grass: olive and straw, a little bare earth
    p = g.pos(); n = g.noise(p, .13, 8, .62); m = g.noise(p, 1.1, 7, .66); f = g.noise(p, 24, 6, .72)
    c = g.mix(g.rng(n, .36, .64, 0, 1, True), srgb('#6f6f3e'), srgb('#8b8150')); c = g.mix(g.rng(m, .46, .74, 0, .5), c, srgb('#596032')); c = g.mix(g.rng(g.noise(p, .34, 7, .7), .60, .74, 0, .75), c, srgb('#a08864')); c = g.mix(g.rng(f, .5, .8, 0, .45), c, srgb('#a3966a'))
    g.out(P(g, c, .95, g.bump(g.math('ADD', g.math('MULTIPLY', m, .04), g.math('MULTIPLY', f, .012)), 1), Specular_IOR_Level=.15))
def pale(name, col, tile=0.0, dirt=.35, rough=.82):                               # a pale floor or roof: large tiles of slightly different tone, faint water marks
    @materials.material(name)
    def _(g):
        p = g.pos(); n = g.noise(p, .55, 7, .62); m = g.noise(p, 3.1, 6, .62); f = g.noise(p, 70, 4, .7); c = g.mix(g.rng(n, .42, .74, 0, dirt), srgb(col), [q * .56 for q in srgb(col)]); c = g.mix(g.rng(m, .5, .8, 0, .22), c, [q * .66 for q in srgb(col)])
        if tile:
            w = g('TexWhiteNoise', {'Vector': g.vmath('FLOOR', g.scale(p, (1 / tile, 1 / tile, 0)))}, 'Value'); c = g.mix(g.rng(w, 0, 1, 0, .20), c, [q * .62 for q in srgb(col)])
            q = g.xyz(g.vmath('FRACTION', g.scale(p, (1 / tile, 1 / tile, 0)))); j = g.math('MINIMUM', g.math('MINIMUM', q[0], g.math('SUBTRACT', 1, q[0])), g.math('MINIMUM', q[1], g.math('SUBTRACT', 1, q[1]))); c = g.mix(g.rng(j, .010 / tile, .022 / tile, .55, 0), c, [q_ * .40 for q_ in srgb(col)])
        g.out(P(g, c, rough, g.bump(f, .001)))
for i, h in enumerate(HOUSE): pale(f'roof{i}', h['tone'], .6)
pale('terrace', '#a5957f', .4, .3); pale('cap', '#d3cbbd', 0, .16); pale('path', '#a79d8d', .5, .4); pale('drive', '#aa9f8f', 0, .3)
@materials.material('drivestone')
def _(g):
    p = g.pos(); r = g.xyz(g.attr('rnd')); n = g.noise(p, 1.0, 6, .65); f = g.noise(p, 90, 4, .7); c = g.ramp(r[0], [(0, srgb('#958a7b')), (.5, srgb('#a99e8e')), (1, srgb('#b9ae9d'))]); c = g.mix(g.rng(n, .42, .74, 0, .42), c, srgb('#75695a')); g.out(P(g, c, .82, g.bump(f, .0012)))
materials.simple('edge', '#dc9f2c', .5, Emission_Color=srgb('#e8a92f'), Emission_Strength=.20); materials.simple('cell', '#121c2d', .16, Coat_Weight=.6, Coat_Roughness=.05); materials.simple('line', '#c9c5ba', .8); materials.simple('plastic_pale', '#d8d5cc', .5)

def slab(name, m, q, z0, z1):
    """a flat body with the outline of a shape (metres), holes allowed"""
    V, F = [], []
    for p in (q.geoms if hasattr(q, 'geoms') else [q]):
        if p.is_empty or p.geom_type != 'Polygon': continue
        p = shapely.geometry.polygon.orient(p); R = [list(r.coords)[:-1] for r in (p.exterior, *p.interiors)]; pts = [v for r in R for v in r]; k = len(V); V += [(x, y, z1) for x, y in pts]
        for t in tessellate_polygon([[Vector((x, y, 0)) for x, y in r] for r in R]):
            (x0, y0), (x1, y1), (x2, y2) = (pts[j] for j in t); F.append(tuple(k + j for j in (t if (x1 - x0) * (y2 - y0) - (x2 - x0) * (y1 - y0) > 0 else t[::-1])))
        for r in R:
            n = len(r); k = len(V); V += [(x, y, z0) for x, y in r] + [(x, y, z1) for x, y in r]
            for i in range(n): j = (i + 1) % n; F += [(k + i, k + j, k + n + j), (k + i, k + n + j, k + n + i)]
    return mesh_np(name, V, F, m) if V else None
grow = lambda q, d: q.buffer(d, join_style='mitre')
ring = lambda q, t, o=0.0: grow(q, o).difference(grow(q, -t))                     # a wall along the inside of an outline

GROUND = [shape(i, h['ground']) for i, h in enumerate(HOUSE)]; PLOT = [rect(x, .12, x + w * FT, .12 + d * FT) for _, x, w, d in PLOTS]; DRIVE = [shape(i, h['drive']) for i, h in enumerate(HOUSE)]
PATH = [grow(g_, 2.9 * FT).intersection(grow(p_, -.22)).difference(unary_union([g_, d_])) for g_, p_, d_ in zip(GROUND, PLOT, DRIVE)]
LAWN = [grow(p_, -.24).difference(unary_union([g_, d_, k_])) for p_, g_, d_, k_ in zip(PLOT, GROUND, DRIVE, PATH)]; lawn = unary_union(LAWN); plots = unary_union(PLOT); shapely.prepare(lawn)
on = lambda q, X, Y: shapely.contains_xy(q, X, Y); paved = unary_union([*GROUND, *DRIVE, *PATH]); inner = grow(plots, .3); [shapely.prepare(q) for q in (paved, inner)]
g0 = lambda x, y: np.where(on(inner, x, y), .10 + .010 * field(x, y, 3, 2, 32), .10 + .05 * field(x, y, 14, 2.4, 31) * np.clip(np.asarray(y) / 3, 0, 1) + .018 * field(x, y, 3, 2, 32))      # the gardens are flat, the open land is not
street.street(); [bpy.data.objects.remove(bpy.data.objects[n]) for n in ('footpath_far_l', 'footpath_far_r', 'manhole', 'drain') if n in bpy.data.objects]
b = Batch('pavers2', 'paver', .004); r = random.Random(9)
for iy in range(14):
    y = -1.47 + iy * .105
    for x0, x1 in ((-32, -26), (17, 28)):
        x = x0 + (iy % 2) * .1
        while x < x1: b.box(x + .002, x + .198, y + .002, y + .102, .08, street.Z_FP + r.gauss(0, .0011)); x += .2
for i in (0, 2):                                                                  # the two drives over the grass strip
    x0, x1 = DRIVE[i].bounds[0] + .15, DRIVE[i].bounds[2] - .15; n = int((x1 - x0) / .105)
    for ix in range(n):
        y = -2.95 + (ix % 2) * .1 - .1
        while y < -1.5:
            ya, yb = max(y, -2.95), min(y + .2, -1.5)
            if yb - ya > .04: b.box(x0 + ix * .105 + .002, x0 + ix * .105 + .103, ya + .002, yb - .002, .06, .185 + r.gauss(0, .001))
            y += .2
b.done()
b = Batch('lane', 'line', .002)
for k in range(-6, 6): b.box(k * 5.2, k * 5.2 + 2.2, -7.66, -7.54, .03, .064)
b.done()
collection('ground'); X0, X1, Y0, Y1, st = -32, 30, .02, 36, .06; nx, ny = int(round((X1 - X0) / st)) + 1, int(round((Y1 - Y0) / st)) + 1; X, Y = np.meshgrid(np.linspace(X0, X1, nx), np.linspace(Y0, Y1, ny), indexing='ij'); Z = g0(X, Y) + .02 * np.clip(field(X, Y, 1.4, 1.6, 33), 0, 3) * ~on(inner, X, Y) - .06 * on(paved, X, Y); street.terrain_grid('turf', 'turf', X0, X1, Y0, Y1, st, lambda x, y: Z)

# ------------------------------------------------------------------ grass: short and thick on the lawns, natural and uneven on the open land
den = lambda X, Y: .55 * field(X, Y, 27, 2.1, 51) + .45 * field(X, Y, 8, 1.7, 52); fresh = lambda X, Y: field(X, Y, 23, 2.2, 61) + .4 * field(X, Y, 5, 1.8, 62)
IN = (-24.2, 21.4, .1, 28); OUT = (-32, 30, .1, 36); out_ = lambda X, Y: ~on(grow(plots, .06), X, Y)
collection('grass')
plants.spread('in1', 'lawn', *IN, 300000, g0, (1.0, 1.7), lambda X, Y, r: on(lawn, X, Y), 1, .25)
plants.spread('in2', 'green', *IN, 190000, g0, (.34, .62), lambda X, Y, r: on(lawn, X, Y) & (fresh(X, Y) + r.normal(0, .8, len(X)) < .8), 2, .3)
plants.spread('out1', 'green', *OUT, 150000, g0, (.45, 1.0), lambda X, Y, r: out_(X, Y) & (den(X, Y) + r.normal(0, .5, len(X)) > -.75), 4, .3)
plants.spread('out2', 'dry', *OUT, 95000, g0, (.35, .85), lambda X, Y, r: out_(X, Y) & (fresh(X, Y) + r.normal(0, .5, len(X)) < .55), 5, .3)
plants.spread('out3', 'lawn', *OUT, 160000, g0, (1.0, 1.8), lambda X, Y, r: out_(X, Y) & (fresh(X, Y) + r.normal(0, .5, len(X)) > -.35), 6, .3)
collection('verge'); plants.verge(False); zf = lambda x, y: .128 + .012 * field(x, y, 6, 2, 8)
off = lambda X, Y, r: ~np.any([(X > DRIVE[i].bounds[0]) & (X < DRIVE[i].bounds[2]) for i in (0, 2)], 0)
plants.spread('vg4', 'lawn', -32, -16, -2.6, -1.56, 5200, zf, (.8, 1.7), off, 6); plants.spread('vg5', 'lawn', 12, 28, -2.6, -1.56, 5200, zf, (.8, 1.7), off, 7)

# ------------------------------------------------------------------ the edge of each plot: a low wall with the gold line of the website on it, open at the drive
collection('marks'); TOP = 1.35
for i, (n, x, w, d) in enumerate(PLOTS):
    dx0, _, dx1, _ = DRIVE[i].bounds; wall = ring(PLOT[i], .24).difference(rect(dx0, 0, dx1, .5)); slab(f'wall{i}', 'cap', wall, 0, TOP); box(f'gate{i}', 'bronze', dx0, dx1, .20, .25, .25, TOP - .05, bevel=.004)
    C = [(x, .12), (x + w * FT, .12), (x + w * FT, .12 + d * FT), (x, .12 + d * FT)]
    for k in range(4): (xa, ya), (xb, yb) = C[k], C[(k + 1) % 4]; tube(f'l{n}{k}', 'edge', np.array([(xa, ya, TOP + .02), (xb, yb, TOP + .02)]), .10, 10)

# ------------------------------------------------------------------ the example houses
collection('houses'); boards = Batch('boards', 'oak', .004); beams = Batch('beams', 'white', .004); cells = Batch('cells', 'cell', .003); frames = Batch('frames', 'steel', .002); units = Batch('units', 'white', .02); fans = Batch('fans', 'steel_dark', .003); stones = Batch('stones', 'drivestone', .006); rr = random.Random(5)
for i, h in enumerate(HOUSE):
    g_, u_, m_ = GROUND[i], shape(i, h['upper']), shape(i, h['stairs']); roof = f'roof{i}'
    slab(f'ground{i}', 'terrace', g_, 0, Z0); slab(f'par0{i}', 'cap', ring(g_, .23, .03).difference(u_), Z0 - .2, Z0 + .95)
    slab(f'upper{i}', roof, u_, Z0, Z1); slab(f'par1{i}', 'cap', ring(u_, .23, .03), Z1 - .2, Z1 + .85)
    slab(f'stairs{i}', roof, m_, Z1, Z2); slab(f'lid{i}', 'cap', ring(m_, .2, .16), Z2 - .16, Z2 + .10)
    slab(f'path{i}', 'path', PATH[i], 0, .17)
    x0, y0, x1, y1 = DRIVE[i].bounds; ny = int((y1 - y0) / .2); nx = int((x1 - x0) / .4) + 1                                    # the drive: stones of 40 x 20 cm
    for iy in range(ny):
        for ix in range(nx + 1):
            xa, xb = max(x0, x0 + (ix - (iy % 2) * .5) * .4), min(x1, x0 + (ix + 1 - (iy % 2) * .5) * .4)
            if xb - xa > .05: stones.box(xa + .004, xb - .004, y0 + iy * .2 + .004, y0 + iy * .2 + .196, .02, .19 + rr.gauss(0, .0015))
    x0, y0, x1, y1 = shape(i, h['deck']).intersection(grow(g_, -.25)).difference(grow(u_, .02)).bounds; y = y0
    while y < y1 - .06: boards.box(x0, x1, y + .004, min(y + .136, y1), Z0, Z0 + .06); y += .14
    if h['shade']:
        x0, y0, x1, y1 = shape(i, h['shade']).bounds; x = x0 + .05
        while x < x1: beams.box(x, x + .07, y0 - .05, y1, Z0 + 2.45, Z0 + 2.62); x += .42
        beams.box(x0 - .1, x1 + .1, y0, y0 + .12, Z0 + 2.27, Z0 + 2.45); beams.box(x0 - .1, x1 + .1, y1 - .16, y1 - .04, Z0 + 2.27, Z0 + 2.45); [beams.box(q, q + .12, y0, y0 + .12, Z0, Z0 + 2.3) for q in (x0, x1 - .12)]
    for sx, sy, nx, ny in h['sun']:                                               # solar panels, tilted to the south
        for ix in range(nx):
            for iy in range(ny):
                X_, Y_ = at(i, sx, sy); M = Matrix.Translation((X_ + ix * 1.08, Y_ + iy * 2.05, Z1 + .25)) @ Matrix.Rotation(math.radians(14), 4, 'X'); frames.box(0, 1.04, 0, 1.76, 0, .035, M); cells.box(.03, 1.01, .03, 1.73, .03, .042, M); frames.box(.03, 1.01, .87, .885, .03, .046, M)
    for x, y in h['air']: X_, Y_ = at(i, x, y); units.box(X_ - .19, X_ + .19, Y_ - .43, Y_ + .43, Z1 + .08, Z1 + .72); fans.box(X_ - .15, X_ + .15, Y_ - .06, Y_ + .34, Z1 + .70, Z1 + .728)
    (xa, ya, xb, yb) = m_.bounds; lathe(f'tank{i}', 'plastic_pale', [(0, 0), (.56, 0), (.58, .06), (.58, 1.0), (.50, 1.14), (.18, 1.22), (.17, 1.30), (0, 1.31)], (xb - 1.0, yb - 1.1, Z2), 40)
[q.done() for q in (boards, beams, cells, frames, units, fans, stones)]
collection('cars'); [car(f'car{i}{k}', kind, (*at(i, x, y), .19), rot + (1.4, -1.2, .9)[(i + k) % 3], col) for i, h in enumerate(HOUSE) for k, (kind, col, x, y, rot) in enumerate(h['cars'])]; car('road', 'saloon', (-15.2, -5.15, .035), -90.6, 'sand')

# ------------------------------------------------------------------ trees, hedges and pots
collection('trees')
for i, (x, y) in enumerate(((-15.6, -2.05), (-6.9, -2.05), (9.2, -2.05), (21.6, -2.05))): plants.place(f'yt{i}', plants.young(6 + i % 2), (x, y, .12), i * 1.3, 1.25 + .12 * (i % 3))
plants.place('big', plants.kachnar(3), (24.1, 28.6, .1), .7, 1.05); plants.place('big2', plants.kachnar(3), (6.6, 34.2, .1), 2.3, .95)
for i, h in enumerate(HOUSE): [plants.place(f'gt{i}{k}', plants.kachnar(5 if (i + k) % 2 else 3), (*at(i, x, y), .1), 1.1 + i * 2 + k, z) for k, (x, y, z) in enumerate(h['trees'])]
R = np.random.default_rng(12); S0, S1 = plants.shrub('shrub', 1, .8, .5), plants.shrub('shrub', 4, .7, .45)
def hedge(i, xa, ya, xb, yb, step=.62, s=.8):
    (xa, ya), (xb, yb) = at(i, xa, ya), at(i, xb, yb); n = max(1, int(math.hypot(xb - xa, yb - ya) / step))
    for k in range(n + 1): plants.place(f'hd{i}{xa:.1f}{ya:.1f}{k}', S0 if k % 2 else S1, (xa + (xb - xa) * k / n + R.normal(0, .03), ya + (yb - ya) * k / n + R.normal(0, .03), .08), R.uniform(0, 6.28), s * R.uniform(.88, 1.12))
hedge(0, 24, 2.4, 47.4, 2.4); hedge(0, 47.6, 4.4, 47.6, 25); hedge(0, 6, 87.4, 40, 87.4)
hedge(1, 2.4, 2.4, 17.2, 2.4); hedge(1, 2.4, 4.6, 2.4, 19); hedge(1, 4, 77.6, 36, 77.6)
hedge(2, 16, 2.4, 29.4, 2.4); hedge(2, 29.6, 4.4, 29.6, 15); hedge(2, 4, 67.6, 28, 67.6)
for i, q in enumerate((((25.8, 31, .5), (28.4, 31, .45)), ((15.6, 25.2, .5), (15.8, 28, .42)), ((17, 21, .5), (25.6, 21, .45), (21.4, 21, .4)))): [plants.place(f'pot{i}{k}', S0, (*at(i, x, y), Z0 + .05), k * 2.1, z) for k, (x, y, z) in enumerate(q)]

# ------------------------------------------------------------------ camera, render, colours
sc = bpy.context.scene; x0, x1, y0, y1 = FRAME; d = bpy.data.cameras.new('top'); o = bpy.data.objects.new('top', d); sc.collection.objects.link(o); d.type = 'ORTHO'; d.ortho_scale = max(x1 - x0, y1 - y0); d.clip_end = 200; o.location = ((x0 + x1) / 2, (y0 + y1) / 2, 60); sc.camera = o
W = 1600 if a.final else a.size; H = round(W * (y1 - y0) / (x1 - x0)); sc.render.engine = 'CYCLES'; c = sc.cycles; c.device = 'CPU'; c.samples = 56 if a.final else a.samples; c.use_adaptive_sampling = True; c.adaptive_threshold = .02 if a.final else .04; c.use_denoising = True; c.denoiser = 'OPENIMAGEDENOISE'; c.max_bounces = 6; c.transparent_max_bounces = 12; c.caustics_reflective = c.caustics_refractive = False
sc.render.resolution_x, sc.render.resolution_y = W, H; sc.render.resolution_percentage = 100; sc.render.threads_mode = 'FIXED'; sc.render.threads = a.threads
exr = HOME + '/work/sizes.exr'; os.makedirs(HOME + '/work', exist_ok=True); sc.render.image_settings.file_format = 'OPEN_EXR'; sc.render.image_settings.color_depth = '16'; sc.render.image_settings.color_mode = 'RGB'; sc.render.filepath = exr
if not a.grade: say('render', W, H); bpy.ops.render.render(write_still=True); say('done')
OUTP = HOME + ('/out/sizes.png' if a.final else '/prev/sizes.png'); finish.finish(exr, OUTP, 'plot', a.ev + .28, W / 2440); say('graded', W, H)
