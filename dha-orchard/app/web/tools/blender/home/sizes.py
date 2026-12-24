#!/usr/bin/env python3
"""The three plot sizes from straight above, at one scale, with a car in the street.
  python3 sizes.py --size 900 --samples 24     a preview -> prev/sizes.png          python3 sizes.py --final -> out/sizes.png
The page lays its words over this picture (src/home-view.js, sizePic): FRAME and PLOTS here are the same numbers as there."""
import sys, os, argparse, math
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
A = argparse.ArgumentParser(); A.add_argument('--size', type=int, default=900); A.add_argument('--samples', type=int, default=24); A.add_argument('--final', action='store_true'); A.add_argument('--grade', action='store_true'); A.add_argument('--threads', type=int, default=4); A.add_argument('--ev', type=float, default=0); a = A.parse_args()
import bpy
bpy.ops.wm.read_factory_settings(use_empty=True)
from common import *
import materials; materials.ST.update(state='plot', wet=0.0)
import sky, street, plants, interior, finish
FT = .3048; FRAME = (-25.6, 25.0, -8.35, 30.15)                                   # metres: west, east, south, north
PLOTS = [('1 Kanal', -24.0, 50, 90), ('14 Marla', -4.76, 40, 80), ('10 Marla', 11.43, 32, 70)]          # name, west edge, wide, deep (feet)
sky.SKY['plot'].update(el=41, az=312, strength=.10, cloud=.2, dust=1.1); sky.world()
s = bpy.data.objects['sun']; s.data.energy = 4.4; s.data.color = (1.0, .90, .76); s.data.angle = math.radians(1.2)
street.street(); [bpy.data.objects.remove(bpy.data.objects[n]) for n in ('footpath_far_l', 'footpath_far_r') if n in bpy.data.objects]
b = Batch('pavers2', 'paver', .004); r = random.Random(9)
for iy in range(14):
    y = -1.47 + iy * .105
    for x0, x1 in ((-32, -26), (17, 28)):
        x = x0 + (iy % 2) * .1
        while x < x1: b.box(x + .002, x + .198, y + .002, y + .102, .08, street.Z_FP + r.gauss(0, .0011)); x += .2
b.done()
g = lambda x, y: .10 + .05 * field(x, y, 14, 2.4, 31) + .015 * field(x, y, 3, 2, 32)
collection('ground'); street.terrain_grid('soil', 'soil', -32, 28, .02, 34, .12, g)
inside = lambda X, Y, m=0.0: np.any([(X > x + m) & (X < x + w * FT - m) & (Y > .12 + m) & (Y < .12 + d * FT - m) for _, x, w, d in PLOTS], 0)
den = lambda X, Y: .55 * field(X, Y, 16, 2.2, 51) + .45 * field(X, Y, 5, 1.8, 52)
collection('grass')
plants.spread('in1', 'lawn', -25, 22, .1, 28, 120000, g, (.9, 1.5), lambda X, Y, r: inside(X, Y, .10) & (den(X, Y) + r.normal(0, .5, len(X)) > -1.35), 1, .2)
plants.spread('in2', 'green', -25, 22, .1, 28, 15000, g, (.35, .8), lambda X, Y, r: inside(X, Y, .14) & (den(X, Y) + r.normal(0, .4, len(X)) > -.1), 2, .3)
plants.spread('in3', 'dry', -25, 22, .1, 28, 6000, g, (.3, .6), lambda X, Y, r: inside(X, Y, .14) & (den(X, Y) + r.normal(0, .4, len(X)) < -.2), 3, .3)
plants.spread('out1', 'dry', -32, 28, .1, 34, 9000, g, (.3, .75), lambda X, Y, r: ~inside(X, Y, -.12) & (den(X, Y) + r.normal(0, .4, len(X)) > .15), 4, .3)
plants.spread('out2', 'green', -32, 28, .1, 34, 2600, g, (.3, .7), lambda X, Y, r: ~inside(X, Y, -.12) & (den(X, Y) + r.normal(0, .4, len(X)) > .55), 5, .3)
collection('verge'); plants.verge(False)
zf = lambda x, y: .128 + .012 * field(x, y, 6, 2, 8)
plants.spread('vg4', 'lawn', -32, -16, -2.6, -1.56, 3000, zf, (.8, 1.7), None, 6); plants.spread('vg5', 'lawn', 12, 28, -2.6, -1.56, 3000, zf, (.8, 1.7), None, 7)
collection('marks'); b = Batch('pegs', 'peg', .02)
for n, x, w, d in PLOTS:
    C = [(x, .12), (x + w * FT, .12), (x + w * FT, .12 + d * FT), (x, .12 + d * FT)]
    for k in range(4):
        (xa, ya), (xb, yb) = C[k], C[(k + 1) % 4]; b.box(xa - .17, xa + .17, ya - .17, ya + .17, 0, .75); tube(f'l{n}{k}', 'goldline', np.array([(xa + (xb - xa) * t, ya + (yb - ya) * t, .40) for t in np.linspace(0, 1, 12)]), .055, 8)
b.done()
collection('trees')
for i, (x, y) in enumerate(((-16.4, -2.05), (-6.9, -2.05), (9.2, -2.05), (21.6, -2.05))): plants.place(f'yt{i}', plants.young(6 + i % 2), (x, y, .12), i * 1.3, 1.15 + .1 * (i % 3))
collection('car'); interior.glb('CarConcept', (-13.2, -5.35, .06), rot=90, scale=1.0, recolour={'Paint 1': 'carpaint', 'Paint 2': 'carblack', 'Interior 3': 'carseat', 'Interior 2': 'carseat', 'Brakelight': 'carred', 'Headlight': 'carlamp'})
sc = bpy.context.scene; x0, x1, y0, y1 = FRAME; d = bpy.data.cameras.new('top'); o = bpy.data.objects.new('top', d); sc.collection.objects.link(o); d.type = 'ORTHO'; d.ortho_scale = max(x1 - x0, y1 - y0); d.clip_end = 200; o.location = ((x0 + x1) / 2, (y0 + y1) / 2, 80); o.rotation_euler = (0, 0, 0); sc.camera = o
W = 1600 if a.final else a.size; H = round(W * (y1 - y0) / (x1 - x0)); sc.render.engine = 'CYCLES'; c = sc.cycles; c.device = 'CPU'; c.samples = 48 if a.final else a.samples; c.use_adaptive_sampling = True; c.adaptive_threshold = .02 if a.final else .04; c.use_denoising = True; c.denoiser = 'OPENIMAGEDENOISE'; c.denoising_input_passes = 'RGB_ALBEDO_NORMAL'; c.denoising_prefilter = 'ACCURATE'; c.max_bounces = 6; c.transparent_max_bounces = 16; c.caustics_reflective = c.caustics_refractive = False
sc.render.resolution_x, sc.render.resolution_y = W, H; sc.render.resolution_percentage = 100; sc.render.threads_mode = 'FIXED'; sc.render.threads = a.threads
exr = HOME + '/work/sizes.exr'; os.makedirs(HOME + '/work', exist_ok=True); sc.render.image_settings.file_format = 'OPEN_EXR'; sc.render.image_settings.color_depth = '16'; sc.render.image_settings.color_mode = 'RGB'; sc.render.filepath = exr
if not a.grade: say('render', W, H); bpy.ops.render.render(write_still=True); say('done')
OUT = HOME + ('/out/sizes.png' if a.final else '/prev/sizes.png'); finish.finish(exr, OUT, 'plot', a.ev, W / 2440)
# the ground inside the plots gets the green of the land pictures: soft patches of fresh and dry grass. Shapes and shadows stay
import cv2
m = cv2.imread(OUT).astype(np.float32) / 255; H, W = m.shape[:2]; k = W / (x1 - x0); X, Y = np.meshgrid(x0 + (np.arange(W) + .5) / k, y1 - (np.arange(H) + .5) / k)
d = np.max([np.minimum(np.minimum(X - x, x + w * FT - X), np.minimum(Y - .12, .12 + dd * FT - Y)) for _, x, w, dd in PLOTS], 0); t = np.clip((d - .06) / .10, 0, 1)
r = np.random.default_rng(4); n = sum(cv2.resize(r.random((max(2, int((y1 - y0) / c)), max(2, int((x1 - x0) / c)))).astype(np.float32), (W, H), interpolation=cv2.INTER_CUBIC) * g for c, g in ((7, .45), (3, .3), (1.1, .25)))
fresh = np.clip((n - .34) / .26, 0, 1)[..., None]; L = (m @ np.float32([.114, .587, .299]))[..., None]
grass = np.clip(L * (np.float32([.46, 1.16, .92]) * fresh + np.float32([.66, 1.07, 1.12]) * (1 - fresh)) * 1.04, 0, 1); lines = np.clip((m[..., 2] - m[..., 0] - .30) / .12, 0, 1) * np.clip((L[..., 0] - .52) / .1, 0, 1)
t = (t * (1 - lines))[..., None] * .82; cv2.imwrite(OUT, np.clip((m + (grass - m) * t) * 255 + .5, 0, 255).astype(np.uint8)); say('graded', W, H)
