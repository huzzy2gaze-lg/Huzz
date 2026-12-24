#!/usr/bin/env python3
"""The home picture: empty plot, home at dusk, home at night. Same street, same camera.
  python3 build.py --state dusk --frame w --size 960 --samples 32        one preview  -> prev/dusk-w.jpg
  python3 build.py --all                                                 the six finals -> out/<state>-<w|p>.png
  options: --frame wp (both from one build)  --clay  --crop x0,x1,y0,y1 (0..1 from the top left)  --out name  --skip far,neigh,...  --exposure +0.3
Needs: pip bpy numpy scipy pillow; downloads in $HOME_DIR/dl (see NOTES.md); terrain in $LAND_DIR."""
import sys, os, argparse, json, subprocess
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
A = argparse.ArgumentParser(); A.add_argument('--state', default='dusk'); A.add_argument('--frame', default='w'); A.add_argument('--size', type=int, default=960); A.add_argument('--samples', type=int, default=32); A.add_argument('--clay', action='store_true'); A.add_argument('--crop'); A.add_argument('--out'); A.add_argument('--skip', default=''); A.add_argument('--exposure', type=float, default=0); A.add_argument('--final', action='store_true'); A.add_argument('--all', action='store_true'); A.add_argument('--noise', type=float, default=None); A.add_argument('--cam', default='')
a = A.parse_args()
if a.all:
    for s in ('plot', 'dusk', 'night'): subprocess.run([sys.executable, os.path.abspath(__file__), '--state', s, '--frame', 'wp', '--final', '--samples', str(a.samples if a.samples != 32 else 192)], check=True)
    sys.exit()
import bpy
bpy.ops.wm.read_factory_settings(use_empty=True)
from common import *
import materials; materials.ST.update(state=a.state, wet=0.0 if a.state == 'plot' else 1.0, line=.032 if a.frame == 'p' else .020)
import sky, street, plants, house, interior, finish
SKIP = a.skip.split(','); GAIN[0] = {'plot': 0, 'dusk': 1.6, 'night': 1.15}[a.state]
CAM = dict(position=[7.3, -14.3, 1.65], heading_deg=-20.0, note='level camera, vertical lines straight by lens shift; metres, x east, y north, front line of the plot at y=0',
           w=dict(size=[2880, 1620], sensor_width_mm=36, lens_mm=28.0, shift_x=.006, shift_y=.1013), p=dict(size=[1080, 2160], sensor_width_mm=36, lens_mm=46.0, shift_x=.0626, shift_y=.20))  # p: three corners of the plot are in the picture
json.dump(CAM, open(HOME + '/camera.json', 'w'), indent=1)

def garden():
    """planting around the finished home"""
    collection('garden'); from street import garden_z as gz, GX0, GX1, W; R = random.Random(12); zf = lambda x, y: gz(x, y) - .005
    lawn = lambda X, Y, r: (X < 1.55) & ~((X > -4.75) & (X < -2.2) & (Y > 2.75)) & ~((np.abs(X + .5) < .64) & (((Y - .45) % .62) < .47) & (Y < 4.1) & (Y > .4)) & ~((X > -1.9) & (Y > 2.6)) & (Y < 3.25) & (Y > 1.05 + .25 * np.sin(X * 1.3)) & (X > -6.3 + .4 * np.sin(Y * 2))
    plants.spread('lawn', 'lawn', -6.6, 1.6, .3, 3.3, 15000, zf, (.75, 1.35), lawn, 1); plants.spread('lawn2', 'green', -6.6, 1.6, .3, 3.3, 500, zf, (.25, .5), lawn, 2)
    # bed behind the steel fins and along the west wall
    r = np.random.default_rng(3); P = [(x + r.normal(0, .06), .62 + r.normal(0, .10)) for x in np.arange(-4.4, 1.2, .52)]; P = np.array([(x, y, gz(x, y)) for x, y in P if not (-1.2 < x < .2)]); plants.scatter('orn', plants.tufts('orn'), P, np.stack([r.normal(0, .06, len(P)), r.normal(0, .06, len(P)), r.uniform(0, 6, len(P))], 1), r.uniform(.62, .92, len(P)))
    plants.spread('strap', 'strap', -7.3, 1.3, .3, 1.0, 46, zf, (.6, .95), lambda X, Y, r: ~((X > -1.2) & (X < .2)), 4); plants.spread('strap2', 'strap', -7.3, -6.4, .8, 6.5, 40, zf, (.7, 1.1), None, 5); plants.spread('agave', 'agave', -6.9, 1.2, .9, 1.3, 7, zf, (.8, 1.1), lambda X, Y, r: ~((X > -1.3) & (X < .3)), 6)
    for i, (x, y, s) in enumerate(((-6.9, 1.4, .95), (-6.8, 2.5, 1.1), (-6.95, 3.5, 1.0), (-6.85, 4.6, 1.15), (-5.5, 3.0, .55), (-1.95, 3.0, .7), (1.05, 2.95, .55), (1.5, 1.0, .8), (1.45, 1.75, .7), (-6.2, .8, .8), (-5.2, .65, .7))): plants.place(f'shr{i}', plants.shrub(['shrub', 'red', 'shrub'][i % 3], 1 + i % 3), (x, y, gz(np.array(x), np.array(y)) - .02), i * 1.7, s)
    # terrace planter: grasses and a trailing edge
    plants.scatter('terr', plants.tufts('orn'), [(x, 3.93 + R.gauss(0, .05), 4.16) for x in np.arange(-6.0, -1.9, .46)], [(0, 0, R.random() * 6) for _ in np.arange(-6.0, -1.9, .46)], [R.uniform(.34, .5) for _ in np.arange(-6.0, -1.9, .46)]); P = []; D = []
    for i in range(420): x = R.uniform(-6.1, -1.85); t = R.random() ** 1.6 * (.32 + .22 * math.sin(x * 3.1) + .12 * math.sin(x * 7)); P.append((x, 3.60 - R.random() * .05, 4.25 - t)); D.append((R.gauss(0, .4), -.55, -.8 + R.random() * .8))
    plants.scatter('trail', plants.twigs('hedge'), P, euler_from_z(D, np.random.default_rng(1).uniform(0, 6, len(P))), [R.uniform(.6, 1.0) for _ in P])
    # east strip beside the drive: clipped hedge
    n = 2600; r = np.random.default_rng(8); q = np.stack([r.uniform(6.98, 7.42, n), r.uniform(.6, 9, n), r.uniform(.3, 1.72, n)], 1); f = r.integers(0, 3, n); q[f == 0, 0] = 6.98; q[f == 1, 2] = 1.72; q[f == 2, 1] = .6 + (r.random((f == 2).sum()) < .02) * 8; d = np.stack([np.where(f == 0, -1, r.normal(0, .5, n)), np.where(f == 2, -1, r.normal(0, .5, n)), np.where(f == 1, 1, r.normal(.4, .4, n))], 1); q += r.normal(0, .035, q.shape); plants.scatter('hedge', plants.twigs('hedge'), q, euler_from_z(d, r.uniform(0, 6, n)), r.uniform(.8, 1.35, n)); box('hedgecore', 'soil', 7.04, 7.42, .66, 9, .2, 1.66, bevel=0)
    # gravel along the house
    b = Batch('gravel', 'gravel', .004); [b.box(-s, s, -s * .8, s * .8, -s * .6, s * .6, Matrix.Translation((x, y, float(gz(np.array(x), np.array(y))) + .012)) @ Euler((R.random() * 3, R.random() * 3, R.random() * 3)).to_matrix().to_4x4()) for x, y, s in ((R.uniform(-1.85, 1.5), R.uniform(2.62, 3.26), R.uniform(.012, .024)) for _ in range(2200))]; b.done()
    plants.place('t_garden', plants.kachnar(1, 5.4), (-6.35, 1.75, .28), .6, 1.0)
    # pot plants: porch and living room
    for i, (at, s, k) in enumerate((((1.75, 8.75, .30), 1.25, 0), ((-5.35, 5.45, .615), 1.35, 0))): lathe(f'pot{i}', 'plaster_dark', [(.0, 0), (.15, 0), (.21, .40), (.20, .42), (.17, .41), (.16, .36), (0, .36)], at, 32); plants.place(f'potp{i}', plants.shrub('shrub', 4 + i), (at[0], at[1], at[2] + .34), .7 + i, .5 * s)
    if a.state != 'plot':
        for i, (x, y) in enumerate(((-5.9, 1.25), (-3.1, 1.15), (.75, 1.35))):                    # low garden lights
            box(f'bol{i}', 'steel_dark', x - .035, x + .035, y - .035, y + .035, .25, .72, bevel=.004); box(f'bolg{i}', 'glow_soft', x - .028, x + .028, y - .036, y - .0355, .64, .70, bevel=0); spot(f'bolL{i}', (x, y - .06, .67), (x, y - .9, .2), 7, 2700, 150, .9, .02)
        spot('treeup', (-6.0, 1.3, .35), (-6.4, 1.9, 4.5), 42, 2800, 75, .9, .03); spot('treeup2', (-4.2, -1.75, .2), (-4.8, -2.2, 4.5), 70, 2900, 95, .9, .03); spot('treeup3', (8.9, -1.75, .2), (9.5, -2.2, 4.5), 50, 2900, 95, .9, .03); spot('pierL', (GX0 - .22, -.16, 1.58), (GX0 - .22, -.05, .2), 7, 2700, 95, .9, .02); spot('pierR', (GX1 + .22, -.16, 1.58), (GX1 + .22, -.05, .2), 7, 2700, 95, .9, .02)
        b = Batch('pierlights', 'steel_dark', .003); [b.box(x - .05, x + .05, -.19, -.04, 1.585, 1.61) for x in (GX0 - .22, GX1 + .22)]; b.done()
def bougainvillea(name, x0, x1, y, z, seed=1):
    """cascades over a wall top toward the street"""
    r = np.random.default_rng(seed); n = int(420 * (x1 - x0)); x = r.beta(1.6, 1.6, n) * (x1 - x0) + x0; fall = (.35 + .55 * np.sin((x - x0) / (x1 - x0) * np.pi)) * (.6 + .5 * np.abs(np.sin(x * 2.3))); t = r.random(n) ** 1.3; q = np.stack([x, y - .04 - .16 * r.random(n) * (1 + t), z + .28 * (1 - t) * r.random(n) - t * fall], 1); d = np.stack([r.normal(0, .5, n), -.7 + 0 * x, .35 - 1.0 * t + r.normal(0, .35, n)], 1); e = euler_from_z(d, r.uniform(0, 6, n)); f = r.random(n) < .42
    plants.scatter(name, plants.twigs('shrub'), q[~f], e[~f], r.uniform(.8, 1.3, (~f).sum())); plants.scatter(name + 'f', plants.twigs('bract'), q[f] + [0, -.03, 0], e[f], r.uniform(.7, 1.2, f.sum()))
def street_trees():
    collection('trees')
    if a.state == 'plot':
        for i, (x, y) in enumerate(((-4.6, -2.05), (9.3, -2.05), (-14.5, -2.05), (-8.5, 57.5), (3.5, 57.5), (-20, 57.5), (-32, 57.5), (15, 57.5))):
            plants.place(f'yt{i}', plants.young(6 + i % 2), (x, y, .12), i * 1.3, 1.0 + .1 * (i % 3)); b = Batch(f'stk{i}', 'stake', .003); [b.box(x + s - .02, x + s + .02, y - .02, y + .02, .05, 1.45) for s in (-.28, .28)]; b.box(x - .3, x + .3, y - .035, y - .02, 1.22, 1.27).done()
    else:
        plants.place('st1', plants.kachnar(11, 6.4, 'street'), (-4.6, -2.05, .12), .5, .92); plants.place('st2', plants.kachnar(8, 5.6, 'street'), (9.35, -2.05, .12), 2.2, .84); plants.place('st3', plants.jacaranda(2, 7.2), (-14.8, -2.05, .12), 3.0, 1.0)
        bougainvillea('bou1', 8.6, 12.4, 0, 1.47, 1); bougainvillea('bou2', -11.4, -8.9, .1, 1.5, 2) if 0 else None
        plants.place('nt1', plants.ficus(3, 6.0), (-11.0, 1.9, .1), 1.0, .8)
        plants.place('bt1', plants.silver_oak(4, 14.0), (-14.0, 22.0, .2), .4, 1.0); plants.place('bt2', plants.pine(5, 12.0), (2.6, 25.5, .2), 1.0, 1.0); plants.place('bt3', plants.silver_oak(4, 14.0), (-22.0, 27.0, .2), 2.1, 1.05); plants.place('bt4', plants.pine(5, 12), (9.9, 30.5, .1), 3.4, .8)
def behind_camera():
    """homes and trees on the other side: never seen directly, but the glass and the wet street mirror them"""
    collection('behind'); r = np.random.default_rng(5); T = [plants.low(t, 6, .2) for t in (plants.ficus(3, 6.0), plants.jacaranda(2, 7.2), plants.kachnar(1, 5.4))]
    for i, x in enumerate((-31, -24, -16.5, -10, -3, 5.5, 12.5, 19, 27)): plants.place(f'bh{i}', T[i % 3], (x + r.normal(0, .8), -17.2 - 3.2 * r.random(), .1), r.uniform(0, 6), r.uniform(.85, 1.25))
    b = Batch('bh_house', 'plaster_grey', 0); w = Batch('bh_win', 'farwin', 0)
    for x, h in ((-36, 7), (-20.5, 7.4), (-5, 6.9), (10.5, 7.3), (26, 7)):
        b.box(x, x + 12, -33, -19.6, 0, h); [w.box(x + 1 + k * 3.7, x + 3 + k * 3.7, -19.6, -19.56, z, z + 1.7) for k in range(3) for z in (1.1, 4.3) if r.random() < .4]
    b.done(); w.done()
def far_trees():
    """belts of trees between the street and the hills; whole trees as instances"""
    collection('fartrees'); r = np.random.default_rng(77); c = hidden('forest')
    if not len(c.objects):
        for i, t in enumerate((plants.kachnar(1, 5.4), plants.ficus(3, 6.0), plants.pine(5, 12.0), plants.silver_oak(4, 14.0))): plants.place(f'f{i}', plants.low(t), (0, 0, 0), col=c)
    P, S, I = [], [], []
    def belt(y0, y1, n, s=(.7, 1.2), w=(.38, .38, .12, .12)):
        for _ in range(n):
            y = r.uniform(y0, y1); x = r.uniform(-1.55, .55) * (y + 14) + 7
            if y < 95 and -.09 < (x - 7.3) / (y + 14.3) < .17: continue                          # keep the gap to the hills open
            P.append((x, y, -.1)); S.append(r.uniform(*s)); I.append(r.choice(4, p=w))
    if a.state != 'plot': belt(52, 90, 26)
    def groves(y0, y1, k, n, spr, s=(.6, 1.2)):
        for _ in range(k):                                                   # trees stand in groups and lines, not evenly
            cy = r.uniform(y0, y1); cx = r.uniform(-1.6, .6) * cy + 7; ax = r.uniform(1.5, 4); kind = r.choice(4, p=(.46, .46, .05, .03))
            for _ in range(int(r.integers(n // 2, n * 2))): P.append((cx + r.normal(0, spr * ax), cy + r.normal(0, spr * .5), -.1)); S.append(r.uniform(*s)); I.append(kind if r.random() < .75 else r.choice(4, p=(.45, .45, .06, .04)))
    groves(300, 520, 9, 6, 6); groves(600, 1000, 34, 14, 14, (.7, 1.4)); groves(1100, 2600, 90, 26, 34, (.8, 1.7))
    plants.scatter('forest_pts', c, P, [(0, 0, q) for q in r.uniform(0, 6, len(P))], S, I)
def far_street():
    """the next street: kerb line and lamp posts, small"""
    collection('farstreet'); box('fs_road', 'coping', -120, 90, 58.6, 68, -.05, .03, bevel=0); Batch('fs_kerb', 'kerb', .01).box(-120, 90, 58.2, 58.6, 0, .16).box(-120, 90, 68, 68.3, 0, .16).done()
    for i, x in enumerate((-62, -35, -8, 19)): street.lamp_post(x, 58.0, name=f'fl{i}')
    r = random.Random(3)
    if a.state == 'plot':                                                   # the scheme goes on: more streets with lamps, then the villages that stand around it in reality
        for j, y in enumerate((117.0, 176.0, 235.0)):
            box(f'fs_r{j}', 'coping', -260, 150, y, y + 9.4, -.05, .03, bevel=0); Batch(f'fs_k{j}', 'kerb', 0).box(-260, 150, y - .3, y, 0, .16).done()
            for i, x in enumerate(np.arange(-150 - 13 * j, 80, 27.0)): street.lamp_post(float(x), y - .6, name=f'gl{j}_{i}')
        q = random.Random(21); b = [Batch(f'vil{k}', m, 0) for k, m in enumerate(('plaster', 'plaster_warm', 'plaster_grey'))]; w = Batch('vilwin', 'steel_dark', 0)
        for c in range(34):
            cy = q.uniform(620, 2500); cx = q.uniform(-1.5, .6) * cy + 7
            for i in range(q.randint(5, 20)):
                x, y = cx + q.gauss(0, 60), cy + q.gauss(0, 45); L, h = q.uniform(8, 15), q.choice((3.6, 3.9, 6.8, 7.2, 7.4, 10.4)); b[q.randrange(3)].box(x, x + L, y, y + 11, -1, h).box(x + 1, x + 4.5, y + 3, y + 7, h, h + 2.2)
                for z in ([1.1] if h < 5 else [1.1, 4.3]): u = x + q.uniform(.6, 2); [w.box(u + k * 3.1, u + 1.6 + k * 3.1, y - .03, y, z, z + 1.4) for k in range(int((L - 2) // 3.1))]
        [p.done() for p in b]; w.done()
    if a.state != 'plot' : 
        b = [Batch(f'town{k}', m, .0) for k, m in enumerate(('plaster', 'plaster_warm', 'plaster_grey'))]; w = Batch('townwin', 'farwin', 0)
        for i in range(46):
            y = r.uniform(80, 300); x = r.uniform(-1.5, .5) * (y + 14) + 7
            if y < 230 and -.2 < (x - 7.3) / (y + 14.3) < .17: continue
            h = r.choice((3.6, 6.8, 7.2)); q = r.uniform(9, 13); b[i % 3].box(x, x + q, y, y + 12, 0, h).box(x + 2, x + 5, y + 3, y + 7, h, h + 2.2)
            for k in range(r.randint(0, 3)): u = x + r.uniform(.5, q - 2.5); z = r.choice((1, 4)) if h > 5 else 1; w.box(u, u + 1.6, y - .02, y, z, z + 1.4)
        [q.done() for q in b]; w.done()
    if a.state == 'night':                                                  # a few lights at the foot of the hills
        P = []; w = Batch('hilllights', 'glow_hot', 0)
        for i in range(70): y = r.uniform(3500, 9500); x = (r.gauss(-.35, .5) if i < 45 else r.uniform(-.03, .24)) * y; s = y * .00042 * r.uniform(.5, 1.2); w.box(x, x + s, y, y + s, 8 + y * .001, 8 + y * .001 + s)
        w.done()

def build():
    S = lambda k: k not in SKIP
    sky.world()
    if S('hills'): collection('hillsc'); sky.hills()
    street.street(); street.far_land()
    if S('plants'): collection('vergec'); plants.verge(False)
    if S('far'): far_street()
    if S('fartrees') and S('plants'): far_trees()
    if S('plants'): street_trees()
    if a.state == 'plot': street.open_plot()
    else:
        street.front(); street.drive(); house.shell()
        if S('neigh'): street.neighbours()
        if S('behind') and S('plants'): behind_camera()
        if S('int'): interior.everything()
        if S('plants'): garden()
    import resource; say('built', resource.getrusage(resource.RUSAGE_SELF).ru_maxrss // 1024, 'MB')

def camera(k):
    c = CAM[k]; d = bpy.data.cameras.new('cam_' + k); o = bpy.data.objects.new('cam_' + k, d); bpy.context.scene.collection.objects.link(o); d.sensor_fit = 'HORIZONTAL'; d.sensor_width = 36; d.lens = c['lens_mm']; d.shift_x, d.shift_y = c['shift_x'], c['shift_y']; d.clip_end = 60000; d.clip_start = .05
    o.location = CAM['position']; o.rotation_euler = (math.pi / 2, 0, math.radians(-CAM['heading_deg'])); return o
def render(k):
    sc = bpy.context.scene; sc.camera = camera(k); W, H = CAM[k]['size']; s = 1.0 if a.final else a.size / (W if k == 'w' else W * 1.35)
    sc.render.engine = 'CYCLES'; c = sc.cycles; c.device = 'CPU'; c.samples = a.samples; c.use_adaptive_sampling = True; c.adaptive_threshold = a.noise or (.012 if a.final else .03); c.adaptive_min_samples = 24
    c.use_denoising = True; c.denoiser = 'OPENIMAGEDENOISE'; c.denoising_input_passes = 'RGB_ALBEDO_NORMAL'; c.denoising_prefilter = 'ACCURATE'; c.denoising_quality = 'HIGH'
    c.max_bounces = 9; c.diffuse_bounces = 4; c.glossy_bounces = 4; c.transmission_bounces = 6; c.transparent_max_bounces = 24; c.volume_bounces = 0; c.caustics_reflective = False; c.caustics_refractive = False; c.sample_clamp_indirect = 6; c.sample_clamp_direct = 0; c.blur_glossy = .6; c.use_light_tree = True; c.light_sampling_threshold = .008
    sc.render.resolution_x, sc.render.resolution_y = int(W * s), int(H * s); sc.render.resolution_percentage = 100; sc.render.use_persistent_data = True; sc.render.threads_mode = 'AUTO'
    if a.crop: x0, x1, y0, y1 = map(float, a.crop.split(',')); sc.render.use_border = True; sc.render.use_crop_to_border = True; sc.render.border_min_x, sc.render.border_max_x, sc.render.border_min_y, sc.render.border_max_y = x0, x1, 1 - y1, 1 - y0
    if a.clay:
        m = bpy.data.materials.new('clay'); m.use_nodes = True; m.node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value = (.5, .5, .5, 1); bpy.context.view_layer.material_override = m
    n = a.out or f'{a.state}-{k}'; exr = f'{HOME}/work/{n}.exr'; os.makedirs(HOME + '/work', exist_ok=True); sc.render.image_settings.file_format = 'OPEN_EXR'; sc.render.image_settings.color_depth = '16'; sc.render.image_settings.color_mode = 'RGB'; sc.render.filepath = exr
    t = time.time(); say('render', k, sc.render.resolution_x, sc.render.resolution_y, a.samples); bpy.ops.render.render(write_still=True); say(__import__('resource').getrusage(__import__('resource').RUSAGE_SELF).ru_maxrss // 1024, 'MB', f'rendered {k} in {(time.time() - t) / 60:.1f} min')
    finish.finish(exr, (f'{HOME}/out/{n}.png' if a.final else f'{HOME}/prev/{n}.jpg'), a.state, a.exposure, W / CAM[k]['size'][0] * s)
if __name__ == '__main__':
    build()
    for k in a.frame: render(k)
