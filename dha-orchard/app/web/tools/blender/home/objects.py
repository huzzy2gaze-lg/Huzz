#!/usr/bin/env python3
"""The small 3D objects of the six steps and of the dates on the home page, the buying guide and the block pages.
  python3 objects.py <work dir> [names …] [--w 520] [--spp 96] [--threads 4]        renders, and writes public/art/<name>.webp
  python3 objects.py <work dir> --sheet out.png                                      all objects as the page shows them at the end, on the dark and on the light ground
Each object is made of layers. All layers have the same camera and the same frame (4 : 3), so the page lays them on each other and moves
them (src/home-art.js, "the motion of the objects" in src/home.css). The layers of one object stand side by side in one picture, from back
to front. The camera has no perspective: a move in the scene is a straight move on the page; "moves" at the end prints them in per cent."""
import sys, os, math, argparse, json, warnings
warnings.filterwarnings('ignore', category=DeprecationWarning)
import numpy as np, cv2
from PIL import Image, ImageDraw, ImageFont, ImageFilter
A = argparse.ArgumentParser(); A.add_argument('work'); A.add_argument('names', nargs='*'); A.add_argument('--w', type=int, default=520); A.add_argument('--spp', type=int, default=96); A.add_argument('--threads', type=int, default=4); A.add_argument('--sheet'); a = A.parse_args()
HERE = os.path.dirname(os.path.abspath(__file__)); WEB = os.path.abspath(HERE + '/../../..'); WORK = os.path.abspath(a.work); OUT = WEB + '/public/art'; os.makedirs(WORK, exist_ok=True); os.makedirs(OUT, exist_ok=True)
FW, FH, EL = 2.8, 2.1, math.radians(38); SE, CE = math.sin(EL), math.cos(EL)               # the frame in units, and how high the camera stands
W, H = a.w, round(a.w * .75); LAYERS = json.load(open(WORK + '/layers.json')) if os.path.exists(WORK + '/layers.json') else {}
lin = lambda h: tuple(((c / 255 + .055) / 1.055) ** 2.4 if c / 255 > .04045 else c / 255 / 12.92 for c in (int(h[i:i + 2], 16) for i in (1, 3, 5)))

# ---------------------------------------------------------------- pictures on the papers
def font(name, size, weight=None):
    p = f'{WORK}/{name}.ttf'
    if not os.path.exists(p):
        from fontTools.ttLib import TTFont
        f = TTFont(f'{WEB}/src/fonts/{name}.woff2'); f.flavor = None; f.save(p)
    f = ImageFont.truetype(p, size)
    if weight: f.set_variation_by_axes([weight] + [100] * (len(f.get_variation_axes()) - 1))
    return f
INK, GREY, GOLD, PAPER = '#0B3A40', '#A9BDBA', '#B58A32', '#FBFAF6'
class Page:
    def __init__(s, w, h, ground=PAPER): s.k = 2; s.w, s.h = w * 2, h * 2; s.im = Image.new('RGBA', (s.w, s.h), ground); s.d = ImageDraw.Draw(s.im)
    def r(s, x, y, w, h, c, rad=0): s.d.rounded_rectangle([x * 2, y * 2, (x + w) * 2, (y + h) * 2], rad * 2, fill=c)
    def box(s, x, y, w, h, c, t, rad=0): s.d.rounded_rectangle([x * 2, y * 2, (x + w) * 2, (y + h) * 2], rad * 2, outline=c, width=round(t * 2))
    def o(s, x, y, r, c=None, line=None, t=1): s.d.ellipse([(x - r) * 2, (y - r) * 2, (x + r) * 2, (y + r) * 2], fill=c, outline=line, width=round(t * 2))
    def text(s, x, y, t, size, c, f='gloock', weight=None, anchor='mm'): s.d.text((x * 2, y * 2), t, font=font(f, round(size * 2), weight), fill=c, anchor=anchor)
    def line(s, pts, c, t): s.d.line([(x * 2, y * 2) for x, y in pts], fill=c, width=round(t * 2), joint='curve'); [s.o(x, y, t / 2, c) for x, y in (pts[0], pts[-1])]
    def rows(s, x, y, ws, c=GREY, t=9, gap=30): [s.r(x, y + i * gap, w, t, c, t / 2) for i, w in enumerate(ws)]
    def save(s, n): p = f'{WORK}/{n}.png'; s.im.save(p); return p
def tick(p, x, y, r, c, t): p.line([(x - .55 * r, y + .02 * r), (x - .12 * r, y + .45 * r), (x + .62 * r, y - .48 * r)], c, t)
def scribble(p, x, y, w, seed, c=INK, t=5):
    r = np.random.default_rng(seed); n = 46; u = np.linspace(0, 1, n); f = 5 + r.random() * 3
    X = x + w * (u + .045 * np.sin(u * math.tau * f + 1)); Y = y - 17 * np.sin(u * math.tau * f) * (1 - .62 * u) * (.7 + .5 * np.sin(u * 9 + seed)) - 9 * np.exp(-((u - .06) / .07) ** 2) * 2
    p.line(list(zip(X, Y)), c, t)

# ---------------------------------------------------------------- shapes
import bpy, bmesh
from mathutils import Matrix, Vector
bpy.ops.wm.read_factory_settings(use_empty=True); sc = bpy.context.scene
def mat(name, base, rough=.5, metal=0., coat=0., emit=0., image=None, alpha=False, bump=None, spec=.5, sheen=0.):
    m = bpy.data.materials.new(name); m.use_nodes = True; n = m.node_tree; p = n.nodes['Principled BSDF']; p.inputs['Base Color'].default_value = (*lin(base), 1) if isinstance(base, str) else (*base, 1)
    p.inputs['Roughness'].default_value = rough; p.inputs['Metallic'].default_value = metal; p.inputs['Coat Weight'].default_value = coat; p.inputs['Coat Roughness'].default_value = .06; p.inputs['Specular IOR Level'].default_value = spec; p.inputs['Sheen Weight'].default_value = sheen
    if image:
        t = n.nodes.new('ShaderNodeTexImage'); t.image = bpy.data.images.load(image, check_existing=False); t.extension = 'CLIP' if alpha else 'EXTEND'; t.interpolation = 'Cubic'; n.links.new(t.outputs['Color'], p.inputs['Base Color'])
        if alpha: n.links.new(t.outputs['Alpha'], p.inputs['Alpha'])
        if emit: n.links.new(t.outputs['Color'], p.inputs['Emission Color'])
    elif emit: p.inputs['Emission Color'].default_value = p.inputs['Base Color'].default_value
    p.inputs['Emission Strength'].default_value = emit
    if bump:                                                                      # (scale, strength, colour change)
        tc = n.nodes.new('ShaderNodeTexCoord'); x = n.nodes.new('ShaderNodeTexNoise'); n.links.new(tc.outputs['Object'], x.inputs['Vector']); x.inputs['Scale'].default_value = bump[0]; x.inputs['Detail'].default_value = 5; b = n.nodes.new('ShaderNodeBump'); b.inputs['Strength'].default_value = bump[1]; b.inputs['Distance'].default_value = .02; n.links.new(x.outputs['Fac'], b.inputs['Height']); n.links.new(b.outputs['Normal'], p.inputs['Normal'])
        if len(bump) > 2:
            c = n.nodes.new('ShaderNodeMix'); c.data_type = 'RGBA'; y = n.nodes.new('ShaderNodeTexNoise'); n.links.new(tc.outputs['Object'], y.inputs['Vector']); y.inputs['Scale'].default_value = bump[0] * .23; q = p.inputs['Base Color'].default_value[:3]
            c.inputs[6].default_value = (*[v * (1 - bump[2]) for v in q], 1); c.inputs[7].default_value = (*[min(1, v * (1 + bump[2])) for v in q], 1); n.links.new(y.outputs['Fac'], c.inputs[0]); n.links.new(c.outputs[2], p.inputs['Base Color'])
    return m
M = dict(gold=mat('gold', (.80, .53, .17), .24, 1), satin=mat('satin', (.72, .47, .15), .36, 1), paper=mat('paper', PAPER, .78, spec=.25), teal=mat('teal', '#1B6470', .42, coat=.16), deep=mat('deep', '#0E434B', .36, coat=.4), black=mat('black', '#0A1517', .1, coat=1), rubber=mat('rubber', '#22302F', .75),
         mist=mat('mist', '#E6EFEC', .42, coat=.2), white=mat('white', '#F4F6F3', .5), soil=mat('soil', '#8A6242', .95, bump=(9, .8, .28)), gravel=mat('gravel', '#A08D73', .95, bump=(46, 1., .3)), tar=mat('tar', '#3E4648', .8, bump=(70, .5, .16)), kerb=mat('kerb', '#D9DAD2', .8, bump=(30, .3)), lining=mat('lining', '#1B6470', .7, spec=.3), rope=mat('rope', '#F1EEE2', .7), lamp=mat('lamp', '#F6C766', .3, emit=3.2), paint=mat('paint', '#D9A83F', .3, coat=.6), fold=mat('fold', '#ECE9DE', .8, spec=.25))
def mesh(name, V, F, m, uv=None, smooth=True):
    d = bpy.data.meshes.new(name); d.from_pydata([tuple(v) for v in V], [], [tuple(f) for f in F]); d.validate(); o = bpy.data.objects.new(name, d); sc.collection.objects.link(o); d.materials.append(M[m] if isinstance(m, str) else m)
    if smooth: d.shade_smooth()
    if uv is not None:
        l = d.uv_layers.new(name='uv'); vi = np.empty(len(d.loops), np.int32); d.loops.foreach_get('vertex_index', vi); l.data.foreach_set('uv', np.asarray(uv, np.float32)[vi].ravel())
    return o
def loft(name, rings, m, caps=True):                                              # closed rings on top of each other
    n = len(rings[0]); V = np.concatenate(rings); F = [(k * n + i, k * n + (i + 1) % n, (k + 1) * n + (i + 1) % n, (k + 1) * n + i) for k in range(len(rings) - 1) for i in range(n)]
    if caps: F += [tuple(range(n))[::-1], tuple(range((len(rings) - 1) * n, len(rings) * n))]
    return mesh(name, V, F, m)
def rounded(w, l, r, k=10): return np.array([(sx * (w / 2 - r) + r * math.cos(t), sy * (l / 2 - r) + r * math.sin(t)) for sx, sy, t0 in ((1, 1, 0), (-1, 1, 90), (-1, -1, 180), (1, -1, 270)) for t in np.radians(np.linspace(t0, t0 + 90, k))])
def slab(name, w, l, t, r, m, b=.02, z=0.):                                       # a flat body with round corners and soft edges, from z to z + t
    R = []; q = np.radians(np.linspace(0, 90, 6))
    for s in q[::-1]: R.append((b * (1 - math.cos(s)), z + b * (1 - math.sin(s))))
    R = R[::1]; lo = [(b * (1 - math.sin(x)), z + b * (1 - math.cos(x))) for x in q]; hi = [(b * (1 - math.cos(x)), z + t - b * (1 - math.sin(x))) for x in q]
    return loft(name, [np.c_[rounded(w - 2 * i, l - 2 * i, max(r - i, .004)), np.full(40, h)] for i, h in lo + hi], m)
def lathe(name, prof, m, n=72, caps=True): c = np.linspace(0, math.tau, n, endpoint=False); return loft(name, [np.c_[r * np.cos(c), r * np.sin(c), np.full(n, z)] for r, z in prof], m, caps)
def disc(name, r, t, m, z=0., b=.015): q = np.radians(np.linspace(0, 90, 5)); return lathe(name, [(r - b * (1 - math.sin(x)), z + b * (1 - math.cos(x))) for x in q] + [(r - b * (1 - math.cos(x)), z + t - b * (1 - math.sin(x))) for x in q], m)
def tube(name, P, r, m, n=14, ring=False):
    P = np.asarray(P, float); T = np.gradient(P, axis=0) if not ring else np.roll(P, -1, 0) - np.roll(P, 1, 0); T /= np.linalg.norm(T, axis=1)[:, None]; up = np.array([0, 0, 1.]) if abs(T[:, 2]).max() < .9 else np.array([.3, 1., .1]); R = []
    for p, t in zip(P, T): u = np.cross(up, t); u /= np.linalg.norm(u); v = np.cross(t, u); c = np.linspace(0, math.tau, n, endpoint=False); R.append(p + r * (np.cos(c)[:, None] * u + np.sin(c)[:, None] * v))
    if ring: R.append(R[0])
    o = loft(name, R, m, not ring)
    if not ring:
        for e in (0, -1): bpy_ball(name + 'e', P[e], r, m, o)
    return o
def bpy_ball(name, at, r, m, parent=None):
    b = bmesh.new(); bmesh.ops.create_uvsphere(b, u_segments=20, v_segments=12, radius=r); d = bpy.data.meshes.new(name); b.to_mesh(d); b.free(); d.shade_smooth(); d.materials.append(M[m] if isinstance(m, str) else m); o = bpy.data.objects.new(name, d); sc.collection.objects.link(o); o.location = at
    if parent: o.parent = parent
    return o
def arc(x, y, r, a0, a1, z=0., n=30): t = np.radians(np.linspace(a0, a1, n)); return np.c_[x + r * np.cos(t), y + r * np.sin(t), np.full(n, z)]
def poly(name, P, t, m, z=0.):                                                    # a flat shape with straight sides, pushed up
    P = np.asarray(P, float); n = len(P); return mesh(name, np.r_[np.c_[P, np.full(n, z)], np.c_[P, np.full(n, z + t)]], [tuple(range(n))[::-1], tuple(range(n, 2 * n))] + [(i, (i + 1) % n, n + (i + 1) % n, n + i) for i in range(n)], m, smooth=False)
def sheet(name, w, l, m, curl=.03, z=0., t=.007, n=26, twist=0., seed=1):         # a paper with a soft bend; its picture lies over the whole of it
    u, v = np.meshgrid(np.linspace(0, 1, n), np.linspace(0, 1, n)); x, y = u - .5, v - .5; Z = z + curl * (4 * (x * x) * .55 + 1.7 * np.abs(y) ** 2.2 * (1 + twist * np.sign(x * y)) + .16 * np.sin(5 * y + 3 * x + seed)); Z -= Z.min() - z
    V = np.c_[(x * w).ravel(), (y * l).ravel(), Z.ravel()]; F = [(j * n + i, j * n + i + 1, (j + 1) * n + i + 1, (j + 1) * n + i) for j in range(n - 1) for i in range(n - 1)]; o = mesh(name, V, F, m, np.c_[u.ravel(), v.ravel()])
    if t: s = o.modifiers.new('s', 'SOLIDIFY'); s.thickness = t; s.offset = -1
    return o
def words(name, t, size, m, ext=.012, f='gloock', at=(0, 0, 0)):
    c = bpy.data.curves.new(name, 'FONT'); font(f, 10); c.body = t; c.font = bpy.data.fonts.load(f'{WORK}/{f}.ttf', check_existing=True); c.size = size; c.extrude = ext; c.bevel_depth = .004; c.align_x = 'CENTER'; c.align_y = 'CENTER'; o = bpy.data.objects.new(name, c); sc.collection.objects.link(o); o.location = at; c.materials.append(M[m]); return o
def put(obs, loc=(0, 0, 0), tilt=0., turn=0., face=0.):                           # turn: around the normal of the thing; tilt: its far edge comes up; face: around the vertical line
    m = Matrix.Translation(loc) @ Matrix.Rotation(math.radians(face), 4, 'Z') @ Matrix.Rotation(math.radians(tilt), 4, 'X') @ Matrix.Rotation(math.radians(turn), 4, 'Z')
    for o in obs if isinstance(obs, (list, tuple)) else [obs]:
        if o.parent is None: o.matrix_world = m @ o.matrix_basis
    return obs
def flat(o, x=0, y=0, z=0, turn=0.): o.matrix_basis = Matrix.Translation((x, y, z)) @ Matrix.Rotation(math.radians(turn), 4, 'Z') @ o.matrix_basis; return o
shadow_free = lambda o: setattr(o, 'visible_shadow', False) or o

# ---------------------------------------------------------------- light and camera
cd = bpy.data.cameras.new('c'); cam = bpy.data.objects.new('c', cd); sc.collection.objects.link(cam); cd.type = 'ORTHO'; cd.ortho_scale = FW; sc.camera = cam; ZC = .52      # ZC: the height in the scene that lies in the middle of the picture
cam.location = Vector((0, 0, ZC)) + Vector((0, -math.cos(EL), math.sin(EL))) * 12; cam.rotation_euler = (math.pi / 2 - EL, 0, 0); cd.clip_end = 40
def area(at, size, power, colour, to=(0, 0, .4)): l = bpy.data.lights.new('l', 'AREA'); l.shape = 'RECTANGLE'; l.size, l.size_y = size; l.energy = power; l.color = colour; o = bpy.data.objects.new('l', l); sc.collection.objects.link(o); o.location = at; o.rotation_euler = (Vector(to) - Vector(at)).to_track_quat('-Z', 'Y').to_euler(); return o
area((-3.1, -1.5, 4.4), (2.2, 2.2), 330, (1, .95, .87)); area((3.6, -3.4, 2.4), (3.4, 2.6), 70, (.80, .93, 1)); area((1.9, 3.4, 2.7), (3.2, 1.1), 190, (1, .84, .60)); area((-.4, -.2, 6), (5, 5), 60, (.92, .97, 1))
w = bpy.data.worlds.new('w'); sc.world = w; w.use_nodes = True; w.node_tree.nodes['Background'].inputs[0].default_value = (.62, .74, .78, 1); w.node_tree.nodes['Background'].inputs[1].default_value = .34
sc.render.engine = 'CYCLES'; c = sc.cycles; c.device = 'CPU'; c.samples = a.spp; c.use_adaptive_sampling = True; c.adaptive_threshold = .015; c.use_denoising = True; c.denoiser = 'OPENIMAGEDENOISE'; c.max_bounces = 7; c.film_transparent_glass = True; c.sample_clamp_indirect = 6
sc.render.film_transparent = True; sc.render.resolution_x, sc.render.resolution_y = W, H; sc.render.threads_mode = 'FIXED'; sc.render.threads = a.threads; sc.render.image_settings.file_format = 'OPEN_EXR'; sc.render.image_settings.color_mode = 'RGBA'; sc.render.image_settings.color_depth = '16'
def catcher(tilt=None, loc=(0, 0, 0), size=(9, 9), z=0.): o = mesh('catch', [(-size[0] / 2, -size[1] / 2, z), (size[0] / 2, -size[1] / 2, z), (size[0] / 2, size[1] / 2, z), (-size[0] / 2, size[1] / 2, z)], [(0, 1, 2, 3)], 'white'); o.is_shadow_catcher = True; return o
at = lambda x, y, z=0.: (50 + 100 * x / FW, 50 - 100 * (y * SE + (z - ZC) * CE) / FH)       # a point of the scene in per cent of the picture
way = lambda x, y, z=0.: (100 * x / FW, -100 * (y * SE + z * CE) / FH)                      # a move of the scene in per cent of the picture

np.seterr(all='ignore')
def tone(rgb):                                                                    # Khronos PBR neutral: the colours of the brand stay, only the highlights bend
    x = rgb.min(-1, keepdims=True); c = rgb - np.where(x < .08, x - 6.25 * x * x, .04); p = c.max(-1, keepdims=True); s = .76; d = 1 - s; q = 1 - d * d / (p + d - s); g = 1 - 1 / (.15 * (p - q) + 1); return np.where(p < s, c, c * (q / np.maximum(p, 1e-6)) * (1 - g) + q * g)
_e = lambda n: np.clip(np.minimum(np.arange(n) + .5, n - .5 - np.arange(n)) / (n * .13), 0, 1); EDGE = (lambda q: (q * q * (3 - 2 * q))[..., None])(np.minimum.outer(_e(H), _e(W)).astype(np.float32))
def render(name, layers, catch=None, gain=()):                                             # layers: lists of things, back to front. catch: for each layer the ground that takes its shadow (default: the desk)
    every = [o for l in layers for o in l]; kids = lambda o: [o] + [k for c in o.children for k in kids(c)]; ims = []
    for i, l in enumerate(layers):
        own = {k for o in l for k in kids(o)}; g = catch[i] if catch and catch[i] is not None else floor
        for o in every:
            for k in kids(o): k.hide_render = k not in own
        for o in floors: o.hide_render = o is not g
        sc.render.filepath = f'{WORK}/{name}-{i}.exr'; bpy.ops.render.render(write_still=True)
        os.environ['OPENCV_IO_ENABLE_OPENEXR'] = '1'; import OpenEXR
        ch = OpenEXR.File(sc.render.filepath, separate_channels=True).parts[0].channels; get = lambda k: np.nan_to_num(np.asarray(next(v.pixels for n, v in ch.items() if n == k or n.endswith('.' + k)), np.float32))
        al = np.clip(get('A'), 0, 1)[..., None]; pm = np.stack([get(k) for k in 'RGB'], -1); st = tone(np.clip(pm / np.maximum(al, 1e-4), 0, 40) * EV)
        sh = np.clip(1 - pm.max(-1, keepdims=True) / np.maximum(al * .02, 1e-6), 0, 1) * np.clip((.72 - al) / .12, 0, 1); al = al * (1 - sh) + sh * np.clip((al - .035) / .965, 0, 1) * EDGE; al = np.where(al < .004, 0, al); st = np.clip(st * (gain[i] if i < len(gain) else 1), 0, 1); st = np.where(st > .0031308, 1.055 * st ** (1 / 2.4) - .055, 12.92 * st)
        ims.append(np.concatenate([st, al], -1)); print(name, i, 'covers', round(float((al > .02).mean()) * 100), '%', flush=True)
    im = Image.fromarray((np.concatenate(ims, 1) * 255 + .5).astype(np.uint8), 'RGBA'); im.save(f'{WORK}/{name}.png'); im.save(f'{OUT}/{name}.webp', quality=82, alpha_quality=90, method=6); LAYERS[name] = len(layers); json.dump(LAYERS, open(WORK + '/layers.json', 'w'))
    for o in every:
        for k in kids(o): bpy.data.objects.remove(k)
    for o in floors[1:]: bpy.data.objects.remove(o)
    del floors[1:]
    for o in floors: o.hide_render = False
EV = 1.0; floor = catcher(); floors = [floor]
def ground(tilt, loc, size, turn=0., z=.004, face=0.): o = catcher(size=size, z=z); put(o, loc, tilt, turn, face); floors.append(o); return o

# ---------------------------------------------------------------- the six steps
def call():                                                                       # a call: the phone rings, waves of gold, an answer
    p = Page(400, 840, '#0B3A40'); g = Image.fromarray(np.uint8(np.linspace(0, 1, p.h)[:, None, None] * np.array([[[-4, 34, 38, 0]]]) + np.array([[[12, 62, 70, 255]]])).repeat(p.w, 1), 'RGBA'); p.im.paste(g); e = Image.open(WEB + '/public/icon-512.png').convert('RGBA').resize((300, 300))
    p.o(200, 250, 98, '#EAF1EE'); k = Image.new('L', (300, 300), 0); ImageDraw.Draw(k).ellipse([0, 0, 299, 299], fill=255); p.im.paste(e, (p.w // 2 - 150, 350), k); p.text(200, 420, 'WH Ventures', 52, '#FFFFFF'); p.text(200, 480, 'calling …', 34, '#B9D0CE', 'instrument-sans', 500)
    p.o(200, 690, 66, '#D2A746'); X = lambda t, r: (200 + r * math.cos(math.radians(t)), 712 + r * math.sin(math.radians(t))); p.line([X(t, 40) for t in range(212, 329, 6)], '#06252A', 15); [p.r(200 + s * 34 - 13, 688, 26, 22, '#06252A', 7) for s in (-1, 1)]
    body = slab('body', .84, 1.66, .10, .15, 'deep', .035); rim = slab('rim', .852, 1.672, .045, .155, 'gold', .015, .028); glass = slab('glass', .775, 1.595, .012, .125, 'black', .005, .098)
    P = rounded(.735, 1.555, .11, 14); scr = mesh('scr', np.c_[P, np.full(len(P), .1125)], [tuple(range(len(P)))], mat('screen', '#ffffff', .25, emit=.72, image=p.save('screen')), np.c_[P[:, 0] / .735 + .5, P[:, 1] / 1.555 + .5])
    k = dict(loc=(-.36, .02, .44), tilt=42, turn=0, face=17); ph = put([body, rim, glass, scr], **k)
    wv = put([tube(f'w{i}', arc(.47, .42, r, -14, 72, .05), .030, 'paint') for i, r in enumerate((.17, .33, .49))], **k)
    b = slab('b', .80, .50, .13, .16, 'mist', .05); tail = poly('t', [(-.30, -.12), (-.42, -.40), (-.02, -.18)], .09, 'mist', .02); dots = [bpy_ball(f'd{i}', (-.2 + .2 * i, 0, .13), .052, 'teal') for i in range(3)]; bub = put([b, tail, *dots], (.70, -.50, .42), 50, 0, 6)
    render('call', [ph, wv, bub])
def easel(p, w, l, name, m=None, loc=(0, 0, .5), tilt=32, turn=-8, more=0, curl=.05):    # a paper that stands towards us, with more papers behind it
    s = [sheet(name, w, l, mat(name, PAPER, .78, image=p, spec=.25), curl)]
    for i in range(more): s.append(flat(sheet(f'{name}b{i}', w, l, 'paper', curl, -.034 * (i + 1)), .03 * (i + 1), -.02 * (i + 1), 0, 2.6 * (i + 1)))
    return put(s, loc, tilt, turn)
def decal(p, w, l, name, k, curl=.05, z=.006, rough=.5, metal=0, emit=0): return put([shadow_free(sheet(name, w, l, mat(name, '#ffffff', rough, metal, image=p, alpha=True, emit=emit), curl, z, 0))], **k)
def check():                                                                      # the papers: the glass goes down the letter, and point after point is right
    w, l = 1.20, 1.62; p, q = Page(600, 810), Page(600, 810, (181, 138, 50, 0)); p.text(300, 96, 'Allotment letter', 58, INK); p.r(250, 142, 100, 8, GOLD, 4)
    for i, n in enumerate((330, 280, 360, 300, 240)): y = 238 + i * 104; p.o(116, y, 31, None, '#9FB6B2', 5); p.r(180, y - 18, n, 13, GREY, 6); p.r(180, y + 9, n * .62, 11, '#CFDBD8', 5); q.o(116, y, 33, '#B58A32'); tick(q, 116, y, 26, '#FFFFFF', 9)
    k = dict(loc=(-.08, .08, .56), tilt=33, turn=-7); s = easel(p.save('letter'), w, l, 'letter', more=2, **k); t = decal(q.save('ticks'), w, l, 'ticks', k)
    ring = tube('ring', arc(0, 0, .37, 0, 354, 0, 60), .042, 'gold', 18, True); gl = bpy.data.materials.new('lens'); gl.use_nodes = True; n = gl.node_tree; n.nodes.clear(); o = n.nodes.new('ShaderNodeOutputMaterial'); mx = n.nodes.new('ShaderNodeMixShader'); tr = n.nodes.new('ShaderNodeBsdfTransparent'); gs = n.nodes.new('ShaderNodeBsdfGlossy'); f = n.nodes.new('ShaderNodeFresnel'); f.inputs[0].default_value = 1.55; gs.inputs['Roughness'].default_value = .02; tr.inputs[0].default_value = (.93, .98, 1, 1); hf = n.nodes.new('ShaderNodeMath'); hf.operation = 'MULTIPLY'; hf.inputs[1].default_value = .6; n.links.new(f.outputs[0], hf.inputs[0]); n.links.new(hf.outputs[0], mx.inputs[0]); n.links.new(tr.outputs[0], mx.inputs[1]); n.links.new(gs.outputs[0], mx.inputs[2]); n.links.new(mx.outputs[0], o.inputs[0])
    R = np.linspace(0, .36, 9); L = lathe('lens', [(max(r, .002), .05 * math.sqrt(max(0, 1 - (r / .40) ** 2))) for r in R[::-1]], gl, caps=False); shadow_free(L)
    hd = lathe('h', [(.03, 0), (.052, .01), (.055, .05), (.052, .09), (.040, .10), (.040, .13)], 'gold', 40); hb = lathe('hb', [(.040, .13), (.060, .15), (.070, .28), (.074, .48), (.070, .62), (.048, .665), (.01, .68)], 'deep', 40)
    for o_ in (hd, hb): o_.matrix_basis = Matrix.Rotation(math.radians(-38), 4, 'Z') @ Matrix.Translation((0, -.40, 0)) @ Matrix.Rotation(math.radians(90), 4, 'X')
    # -38: the handle goes to the lower right
    lens = [ring, L, hd, hb]; [flat(o_, .26, -.30, .20) for o_ in lens]; put(lens, **k); render('check', [s, t, lens], [None, None, ground(33, k['loc'], (w * .98, l * .98), -7, .05)]); mx = Matrix.Rotation(math.radians(33), 4, 'X') @ Matrix.Rotation(math.radians(-7), 4, 'Z'); f = lambda x, y: at(*(Vector(k['loc']) + mx @ Vector((x, y, .02)))); print('check: the glass rests at', f(.26, -.30), 'the points', [f((116 / 600 - .5) * w, (.5 - (238 + i * 104) / 810) * l) for i in range(5)])
def coin(name, z=0.):
    r = .36; e = disc(name, r, .075, 'gold', z, .012); rim = tube(name + 'r', arc(0, 0, r - .035, 0, 354, z + .073, 60), .013, 'gold', 10, True); t = words(name + 't', 'Rs', .36, 'deep', .008, at=(0, .01, z + .076)); return [e, rim, t]
def token():                                                                      # the token: the paper, and the first money goes over
    p = Page(520, 700); p.text(60, 92, 'Token', 74, INK, anchor='lm'); p.r(60, 142, 96, 8, GOLD, 4); p.rows(60, 206, (400, 360, 390, 250), t=13, gap=42); p.r(60, 400, 400, 96, '#EFE6CF', 12); p.text(86, 449, 'Rs', 52, '#7A5F22', anchor='lm'); p.r(170, 440, 250, 16, '#BFA76A', 8); p.r(60, 622, 190, 5, GREY); scribble(p, 74, 602, 150, 4); p.r(300, 622, 160, 5, GREY); scribble(p, 312, 602, 130, 9)
    s = easel(p.save('token'), 1.12, 1.51, 'token', loc=(-.42, .10, .53), tilt=33, turn=9, curl=.06, more=1); st = []
    for i, (x, y) in enumerate(((0, 0), (.035, -.02), (-.02, .015))): st += [flat(o, x, y, 0, 31 * i - 20) for o in coin(f'c{i}', .075 * i)]
    put(st, (.72, -.40, 0)); top = put([flat(o, .015, -.005, 0, -12) for o in coin('top', .225)], (.72, -.40, 0)); render('token', [s + st, top], [None, ground(0, (.72, -.40, 0), (.70, .70), z=.222)]); print('token: the coin falls from', way(0, 0, .9))
def stampbody():
    b = slab('sb', .50, .34, .085, .05, 'gold', .02); n = lathe('sn', [(.19, .08), (.185, .11), (.10, .16), (.066, .24), (.070, .34), (.118, .44), (.150, .54), (.140, .64), (.085, .70), (.01, .715)], 'teal'); c = lathe('sc', [(.104, .15), (.116, .165), (.104, .18)], 'gold'); return [b, n, c]
def ndc():                                                                        # the No Demand Certificate: the authority approves it
    w, l = 1.78, 1.27; p, q = Page(890, 635), Page(890, 635, (18, 92, 104, 0)); p.box(28, 28, 834, 579, GOLD, 5, 6); p.box(42, 42, 806, 551, '#D8BE84', 2, 3); p.text(445, 158, 'NDC', 150, INK); p.text(445, 262, 'NO DEMAND CERTIFICATE', 34, '#5E7B79', 'instrument-sans', 600); p.rows(170, 330, (550, 480), t=13, gap=40)
    p.r(120, 520, 250, 5, GREY); scribble(p, 140, 498, 190, 5); T = '#12616C'; q.o(640, 478, 96, None, T, 9); q.o(640, 478, 78, None, T, 3); tick(q, 640, 480, 60, T, 19); q.im = q.im.rotate(9, center=(1280, 956), resample=Image.BICUBIC)
    k = dict(loc=(-.10, .10, .53), tilt=34, turn=-5); s = easel(p.save('ndc'), w, l, 'ndc', curl=.05, **k); m = decal(q.save('ndcmark'), w, l, 'ndcmark', k); st = stampbody(); [flat(o, .80, -.10, .16, -14) for o in st]; put(st, **k)
    render('ndc', [s, m, st], [None, None, ground(34, k['loc'], (w * .99, l * .99), -5, .04)]); mx = Matrix.Rotation(math.radians(34), 4, 'X') @ Matrix.Rotation(math.radians(-5), 4, 'Z'); f = lambda v: way(*(mx @ Vector(v)))
    print('ndc: from its rest to the mark', f((.39 - .80, -.321 + .10, -.15)), 'up', f((0, 0, .45)))
def finger():
    n = 700; y, x = np.mgrid[0:n, 0:n] / n; x = (x - .5) * 2; y = (.42 - y) * 2; r = np.random.default_rng(3); N = sum(cv2.resize(r.random((c, c)).astype(np.float32) - .5, (n, n), interpolation=cv2.INTER_CUBIC) * s for c, s in ((5, .13), (9, .06)))
    xx = x + .10 * y + N * .7; d = np.where(y > 0, np.hypot(xx, y * .86), np.abs(xx) + .02 * y); rg = np.sin(d * math.tau / .118 - .6); gaps = cv2.resize(r.random((34, 34)).astype(np.float32), (n, n), interpolation=cv2.INTER_CUBIC); al = np.clip((rg + .10) / .35, 0, 1) * np.clip((gaps - .02) / .06, 0, 1); al = np.maximum(al * np.clip((gaps + .05) / .06, 0, 1), 0); al *= np.clip((1 - np.hypot(x / .74, (y - .02) / .92)) / .03, 0, 1); im = np.dstack([np.full((n, n), v, np.uint8) for v in (246, 199, 102)] + [np.uint8(al * 255)]); p = f'{WORK}/finger.png'; Image.fromarray(im, 'RGBA').save(p); return p
def transfer():                                                                   # the transfer: card and fingerprint, then it is confirmed
    k = dict(loc=(.16, .10, .44), tilt=30, turn=-6); b = slab('b', 1.12, 1.46, .24, .19, 'deep', .06, -.12); g = slab('g', .85, 1.10, .022, .11, 'gold', .010, .116); gl = slab('gl', .80, 1.05, .022, .09, 'black', .008, .122); led = disc('led', .030, .012, 'lamp', .118, .004); flat(led, 0, -.625); [flat(o, 0, .05) for o in (g, gl)]
    dev = put([b, g, gl, led], **k); f = put([shadow_free(flat(sheet('f', .74, .92, mat('f', '#F6C766', .4, emit=1.5, image=finger(), alpha=True), 0, .147, 0), 0, .05))], **k); bar = put([shadow_free(flat(slab('bar', .76, .022, .012, .008, 'lamp', .004, .15), 0, .52))], **k)
    p = Page(860, 540, '#DCEAE4'); p.r(0, 0, 860, 104, '#1B6470'); p.text(44, 53, 'CNIC', 60, '#FFFFFF', 'instrument-sans', 700, 'lm'); p.r(48, 148, 216, 270, '#B9CFC9', 14); p.o(156, 246, 52, '#5E8682'); p.d.pieslice([2 * 74, 2 * 312, 2 * 238, 2 * 530], 180, 360, fill='#5E8682'); p.rows(312, 168, (420, 330, 380, 290), '#7FA09B', 18, 56); p.r(620, 420, 180, 62, '#D2A746', 10); p.r(48, 452, 380, 18, '#7FA09B', 9)
    P = rounded(1.02, .64, .06, 8); cb = slab('cb', 1.03, .65, .022, .065, 'mist', .006, -.024); cf = mesh('cf', np.c_[P, np.full(len(P), .0015)], [tuple(range(len(P)))], mat('card', '#ffffff', .3, image=p.save('card'), coat=.5), np.c_[P[:, 0] / 1.02 + .5, P[:, 1] / .64 + .5]); card = put([cb, cf], (-.68, -.50, .33), 38, 10)
    o1 = disc('o', .25, .07, 'paint', 0, .02); t = tube('t', [(-.115, .0, .085), (-.03, -.085, .085), (.125, .095, .085)], .030, 'deep'); ok = put([o1, t], (.86, -.50, .42), 52, 0)
    render('transfer', [dev, f, bar, card, ok], [None, None, None, None, None]); mx = Matrix.Rotation(math.radians(30), 4, 'X') @ Matrix.Rotation(math.radians(-6), 4, 'Z'); print('transfer: the light goes', way(*(mx @ Vector((0, -.94, 0)))))
def letter():                                                                     # the allotment letter comes out of its envelope
    k = dict(loc=(0, -.17, .575), tilt=36, turn=-6); w, l = 1.72, 1.10; y0 = -.86; back = poly('back', [(-w / 2, y0), (w / 2, y0), (w / 2, y0 + l), (-w / 2, y0 + l)], .012, 'lining', -.03); y1 = y0 + l; fl = poly('flap', [(-w / 2, y1), (w / 2, y1), (.10, y1 + .52), (-.10, y1 + .52)], .012, 'lining', -.032); edge = poly('fe', [(-w / 2 - .012, y1 - .02), (w / 2 + .012, y1 - .02), (.105, y1 + .545), (-.105, y1 + .545)], .010, 'paper', -.044)
    p = Page(700, 760); p.o(350, 104, 58, '#D2A746'); p.o(350, 104, 47, None, '#8A6A22', 3); tick(p, 350, 106, 34, '#5F4715', 9); p.text(350, 226, 'Allotment letter', 76, INK); p.rows(110, 306, (480, 440, 480, 300), t=14, gap=44); lt = flat(sheet('lt', 1.44, 1.56, mat('lt', PAPER, .78, image=p.save('allot'), spec=.25), .02, -.012), 0, .16)
    f1 = [poly('l', [(-w / 2, y0), (-w / 2, y1), (-.02, y0 + .47)], .010, 'fold', .010), poly('r', [(w / 2, y1), (w / 2, y0), (.02, y0 + .47)], .010, 'fold', .010), poly('bt', [(-w / 2, y0), (w / 2, y0), (.09, y0 + .60), (-.09, y0 + .60)], .012, 'paper', .021)]
    for o in f1: b = o.modifiers.new('b', 'BEVEL'); b.width = .004; b.segments = 3
    put([back, fl, edge], **k); put([lt], **k); put(f1, **k); render('letter', [[edge, fl, back], [lt], f1], [None, ground(36, k['loc'], (w, 2.4), -6, -.016), None]); mx = Matrix.Rotation(math.radians(36), 4, 'X') @ Matrix.Rotation(math.radians(-6), 4, 'Z'); print('letter: it comes from', way(*(mx @ Vector((0, -.80, 0)))), 'cut it below', [at(*(Vector(k['loc']) + mx @ Vector((x, y0, 0)))) for x in (-w / 2, w / 2)])

# ---------------------------------------------------------------- the dates
def deal():                                                                       # the agreement: three parties sign
    w, l = 1.22, 1.62; p, q = Page(610, 810), Page(610, 810, (11, 58, 64, 0)); p.text(60, 100, 'Agreement', 82, INK, anchor='lm'); p.r(60, 156, 110, 9, GOLD, 4); p.rows(60, 224, (490, 455, 480, 430, 470, 300), t=14, gap=48)
    for i in range(3): p.r(60 + i * 172, 690, 146, 6, '#8FA9A5'); scribble(q, 72 + i * 172, 664, 112, 3 + 4 * i, INK, 7)
    k = dict(loc=(-.22, .08, .56), tilt=33, turn=-7); s = easel(p.save('deal'), w, l, 'deal', more=1, **k); t = decal(q.save('signs'), w, l, 'signs', k)
    pn = [lathe('nib', [(.004, 0), (.016, .05), (.040, .17), (.046, .20)], 'gold', 40), lathe('grip', [(.046, .20), (.052, .22), (.060, .42), (.064, .44)], 'black', 40), lathe('r1', [(.066, .44), (.072, .455), (.066, .47)], 'gold', 40), lathe('pb', [(.066, .47), (.074, .60), (.078, .95), (.074, 1.02)], 'teal', 40), lathe('r2', [(.076, 1.02), (.083, 1.035), (.083, 1.06), (.076, 1.075)], 'gold', 40), lathe('cap', [(.074, 1.075), (.070, 1.25), (.058, 1.36), (.03, 1.40), (.004, 1.405)], 'teal', 40)]
    for o in pn: o.matrix_basis = Matrix.Translation((.505, -.505, .045)) @ Matrix.Rotation(math.radians(-32), 4, 'Z') @ Matrix.Rotation(math.radians(-52), 4, 'X')
    put(pn, **k); render('deal', [s, t, pn], [None, None, ground(33, k['loc'], (w * .98, l * .98), -7, .05)]); mx = Matrix.Rotation(math.radians(33), 4, 'X') @ Matrix.Rotation(math.radians(-7), 4, 'Z'); print('deal: the pen comes from', way(*(mx @ Vector((-1.0, 0, 0)))), 'signatures', [at(*(Vector(k['loc']) + mx @ Vector(((x / 610 - .5) * w, (.5 - 664 / 810) * l, .02)))) for x in (72, 184, 244, 356, 416, 528)])
def ballot():                                                                     # the commercial ballot: a card goes into the box of the shops
    fc = 20; w, d, h = 1.26, .86, .84; R = lambda *o: put(list(o), (.0, .06, 0), 0, 0, fc); bx = slab('bx', w, d, h, .07, 'teal', .03); lid = slab('lid', w + .06, d + .06, .10, .09, 'deep', .03, h - .02); rim = slab('rim', .74, .13, .012, .05, 'gold', .004, h + .078); slot = slab('slot', .66, .055, .010, .02, 'black', .003, h + .084); base = slab('bs', w + .05, d + .05, .07, .08, 'gold', .02)
    fr = -d / 2 - .012; X = [-.30, -.18, -.06, .06, .18, .30]; aw = []
    for i in range(5):                                                            # the shop: awning with five strips, door and window, in gold on the front
        x0, x1 = X[i], X[i + 1]; xm = (x0 + x1) / 2; P = [(x0 * .82, .60), (x1 * .82, .60), (x1, .44)] + [(xm + .06 * math.cos(t), .44 - .055 * math.sin(t)) for t in np.linspace(0, math.pi, 9)] + [(x0, .44)]; aw.append((P, 'gold' if i % 2 == 0 else 'mist'))
    aw += [([(-.24, .16), (.24, .16), (.24, .37), (-.24, .37)], 'mist')]; sh = []
    for i, (P, m) in enumerate(aw): o = poly(f'a{i}', P, .030 if i < 5 else .010, m); o.matrix_basis = Matrix.Translation((0, fr + .014, 0)) @ Matrix.Rotation(math.radians(90), 4, 'X'); sh.append(o)
    dr = poly('dr', [(.04, .16), (.17, .16), (.17, .33), (.04, .33)], .018, 'teal'); wi = poly('wi', [(-.18, .22), (-.02, .22), (-.02, .33), (-.18, .33)], .018, 'gold')
    for o in (dr, wi): o.matrix_basis = Matrix.Translation((0, fr + .012, 0)) @ Matrix.Rotation(math.radians(90), 4, 'X'); sh.append(o)
    box = R(bx, lid, rim, slot, base, *sh); p = Page(520, 640); p.text(260, 120, 'Shop', 104, INK); p.r(200, 186, 120, 10, GOLD, 5); p.rows(90, 270, (340, 290, 320), t=18, gap=56); cardw = .56; cd_ = sheet('cd', cardw, .70, mat('slip', PAPER, .7, image=p.save('slip'), spec=.25), .012, 0, .012); cd_.matrix_basis = Matrix.Translation((0, 0, h + .10 + .13 + .25)) @ Matrix.Rotation(math.radians(90), 4, 'X'); R(cd_)
    render('ballot', [box, [cd_]], [None, ground(0, (0, 0, -9), (.01, .01))], (1, 1.32)); c, s_ = math.cos(math.radians(fc)), math.sin(math.radians(fc)); e = [at(x * c - y * s_, x * s_ + y * c + .06, h + .092) for x, y in ((-.40, -.024), (.40, -.024))]; print('ballot: cut the card below the line', e, 'at rest it is lower by', way(0, 0, -.25))
def blades(name, w, l, z, n, m, hmin, hmax, seed=1, keep=None):                   # short grass: single blades
    r = np.random.default_rng(seed); X = (r.random(n) - .5) * w; Y = (r.random(n) - .5) * l
    if keep is not None: q = keep(X, Y); X, Y = X[q], Y[q]; n = len(X)
    t = r.random(n) * math.tau; hh = hmin + (hmax - hmin) * r.random(n) ** 1.6; b = .0065 + .004 * r.random(n); lean = .55 * hh * r.normal(0, 1, n).clip(-1.4, 1.4); lx, ly = np.cos(t), np.sin(t); V = np.empty((n, 3, 3)); V[:, 0] = np.c_[X - lx * b, Y - ly * b, np.full(n, z)]; V[:, 1] = np.c_[X + lx * b, Y + ly * b, np.full(n, z)]; V[:, 2] = np.c_[X - ly * lean, Y + lx * lean, z + hh]; return mesh(name, V.reshape(-1, 3), np.arange(n * 3).reshape(-1, 3), m, smooth=False)
def stones(name, w, l, z, n, m, seed=2, size=(.006, .02), keep=None):
    r = np.random.default_rng(seed); X = (r.random(n) - .5) * w; Y = (r.random(n) - .5) * l
    if keep is not None: q = keep(X, Y); X, Y = X[q], Y[q]; n = len(X)
    B = np.array([(1, 0, 0), (-1, 0, 0), (0, 1, 0), (0, -1, 0), (0, 0, 1), (0, 0, -1)], float); F = np.array([(0, 2, 4), (2, 1, 4), (1, 3, 4), (3, 0, 4), (2, 0, 5), (1, 2, 5), (3, 1, 5), (0, 3, 5)]); s = size[0] + (size[1] - size[0]) * r.random(n) ** 3; V = (B[None] * (s[:, None, None] * (.7 + .6 * r.random((n, 6, 1)))) + np.c_[X, Y, z + s * .3][:, None, :]).reshape(-1, 3); return mesh(name, V, (F[None] + 6 * np.arange(n)[:, None, None]).reshape(-1, 3), m, smooth=False)
def half():                                                                       # half of the development: the roller has done half of the road
    fc = -20; L, B, T = 2.16, 1.04, .22; loc = (0, .06, 0); R = lambda *o: put([x for x in o], loc, 0, 0, fc); so = slab('so', L, B, T, .09, 'soil', .03); g = slab('gr', L - .05, .70, .012, .02, 'gravel', .004, T - .002); st = stones('st', L - .10, .66, T + .006, 2600, 'gravel', 5); st2 = stones('st2', L - .08, B - .08, T, 500, 'soil', 6, keep=lambda X, Y: np.abs(Y) > .37); k = [slab(f'k{i}', L - .05, .035, .05, .01, 'kerb', .006, T - .005) for i in (0, 1)]; flat(k[0], 0, .365); flat(k[1], 0, -.365)
    G = mat('grassm', '#6F8A35', .8, bump=(20, .1, .35)); gb = blades('gb', L - .10, B - .06, T, 9000, G, .03, .075, 7, lambda X, Y: np.abs(Y) > .40); base = R(so, g, st, st2, *k, gb)
    ta = slab('ta', L / 2 - .02, .68, .030, .012, 'tar', .006, T + .002); flat(ta, -L / 4 + .0, 0); da = [flat(slab(f'da{i}', .15, .026, .006, .004, 'white', .002, T + .030), -.90 + i * .26, 0) for i in range(4)]; road = R(ta, *da)
    y = mat('machine', '#E0AE3C', .38, coat=.5); z0 = T + .03; q = []; dm = lathe('dm', [(.02, -.29), (.165, -.29), (.175, -.28), (.175, .28), (.165, .29), (.02, .29)], mat('steel', (.55, .57, .57), .3, 1), 64); dm.matrix_basis = Matrix.Translation((.36, 0, z0 + .175)) @ Matrix.Rotation(math.radians(90), 4, 'X'); q.append(dm); yk = [flat(slab(f'yk{i}', .46, .045, .07, .02, y, .012, z0 + .14), .22, s * .325) for i, s in enumerate((-1, 1))]; q += yk; q += [flat(slab('cr', .06, .69, .07, .02, y, .012, z0 + .14), .0, 0)]
    for s in (-1, 1): wh = lathe(f'wh{s}', [(.02, -.08), (.10, -.085), (.165, -.075), (.18, -.05), (.18, .05), (.165, .075), (.10, .085), (.02, .08)], 'rubber', 56); wh.matrix_basis = Matrix.Translation((-.34, s * .235, z0 + .18)) @ Matrix.Rotation(math.radians(90), 4, 'X'); hb = lathe(f'hb{s}', [(.02, -.09), (.075, -.09), (.08, -.08), (.08, .08), (.075, .09), (.02, .09)], y, 40); hb.matrix_basis = wh.matrix_basis.copy(); q += [wh, hb]
    q += [flat(slab('hood', .42, .36, .22, .05, y, .035, z0 + .21), -.36, 0), flat(slab('plat', .30, .44, .10, .03, y, .02, z0 + .17), -.06, 0), flat(slab('seat', .13, .22, .12, .03, 'rubber', .025, z0 + .27), -.13, 0), flat(slab('back', .04, .22, .20, .02, 'rubber', .015, z0 + .33), -.20, 0), flat(slab('dash', .05, .24, .16, .02, 'rubber', .015, z0 + .27), .06, 0), flat(slab('roof', .46, .52, .035, .05, y, .014, z0 + .78), -.08, 0)]
    q += [tube(f'p{i}{j}', [(x_, s * .21, z0 + .24), (x_ + .01 * (1 if i else -1), s * .21, z0 + .79)], .013, 'rubber') for i, x_ in enumerate((-.25, .10)) for j, s in enumerate((-1, 1))]; [flat(o, .10, 0) for o in q if o.parent is None]; rol = R(*q)
    sg = [tube('po', [(0, 0, 0), (0, 0, .30)], .018, 'satin'), ]; pl = slab('pl', .60, .33, .03, .06, 'paint', .010); tx = words('tx', '50%', .25, 'deep', .008, at=(0, -.005, .034)); [setattr(o, 'matrix_basis', Matrix.Translation((0, -.02, .40)) @ Matrix.Rotation(math.radians(66), 4, 'X') @ o.matrix_basis) for o in (pl, tx)]; sg += [pl, tx]; cf, sf = math.cos(math.radians(fc)), math.sin(math.radians(fc)); sign = put(sg, (.84 * cf + .45 * sf, .84 * sf - .45 * cf + .06, T), 0, 0, 0)
    render('half', [base, road, rol, sign], [None, None, ground(0, loc, (L, B), 0, T + .03, fc), None]); c, s_ = math.cos(math.radians(fc)), math.sin(math.radians(fc)); print('half: the roller comes from', way(-.98 * c, -.98 * s_), 'the road ends at', at(0, .06, T + .03), 'and starts at', at(-1.06 * c, -1.06 * s_ + .06, T + .03), 'across it goes', way(-s_, c))
def plot():                                                                       # possession: the plot with its four pegs, and the key
    fc = -24; L, B, T = 1.92, 1.30, .24; loc = (0, .10, 0); R = lambda *o: put(list(o), loc, 0, 0, fc); so = slab('so', L, B, T, .08, 'soil', .03); G = mat('lawn', '#7C9A3A', .8, bump=(7, .05, .4)); G2 = mat('lawn2', '#A9AE55', .85, bump=(9, .05, .3)); f = lambda X, Y: np.ones(len(X), bool); top = slab('tp', L - .02, B - .02, .012, .07, mat('turf', '#5F7A2E', .95, bump=(26, .5, .3)), .004, T - .004); b1 = blades('b1', L - .06, B - .06, T, 26000, G, .025, .070, 3); b2 = blades('b2', L - .06, B - .06, T, 6000, G2, .03, .085, 4); base = R(so, top, b1, b2)
    X, Y = .78, .47; C = [(-X, -Y), (X, -Y), (X, Y), (-X, Y)]; pg = []
    for i, (x, y) in enumerate(C): pg.append(flat(lathe(f'pg{i}', [(.030, T - .02), (.032, T + .22), (.026, T + .235), (.004, T + .24)], 'white', 24), x, y)); pg.append(flat(lathe(f'pr{i}', [(.0325, T + .13), (.034, T + .135), (.034, T + .18), (.0325, T + .185)], 'gold', 24), x, y))
    for i in range(4): (x0, y0), (x1, y1) = C[i], C[(i + 1) % 4]; pg.append(tube(f'rp{i}', [(x0 + (x1 - x0) * t, y0 + (y1 - y0) * t, T + .155 - .035 * math.sin(math.pi * t)) for t in np.linspace(0, 1, 18)], .011, 'rope'))
    pegs = R(*pg); bow = tube('bow', arc(0, .36, .185, 0, 354, 0, 60), .050, 'gold', 18, True); sh = tube('sh', [(0, .15, 0), (0, -.52, 0)], .045, 'gold', 20); te = [slab('t1', .20, .085, .055, .02, 'gold', .012, -.0275), slab('t2', .15, .085, .055, .02, 'gold', .012, -.0275)]; flat(te[0], .11, -.46); flat(te[1], .085, -.30); co = tube('co', arc(0, .165, .055, 0, 354, 0, 30), .022, 'gold', 12, True); co.matrix_basis = Matrix.Translation((0, .155, 0)) @ Matrix.Rotation(math.radians(90), 4, 'X') @ Matrix.Translation((0, -.165, 0)); key = [bow, sh, *te, co]
    [setattr(o, 'matrix_basis', Matrix.Scale(.88, 4) @ o.matrix_basis) for o in key]; put(key, (.02, .02, T + .66), 66, 0, -14); render('plot', [base, pegs, key], [None, ground(0, loc, (L, B), 0, T + .02, fc), ground(0, loc, (L, B), 0, T + .035, fc)]); print('plot: the key comes from', way(0, 0, .7))

ALL = dict(call=call, check=check, token=token, ndc=ndc, transfer=transfer, letter=letter, deal=deal, ballot=ballot, half=half, plot=plot)
if a.sheet:
    rows = []
    for g in ((6, 37, 42), (234, 241, 238)):
        r = []
        for n in ALL:
            im = np.asarray(Image.open(f'{WORK}/{n}.png')).astype(np.float32) / 255; h = im.shape[0]; k = LAYERS[n]; ww = im.shape[1] // k; c_ = np.ones((h, ww, 3), np.float32) * np.array(g, np.float32) / 255
            for i in range(k): l_ = im[:, i * ww:(i + 1) * ww]; c_ = c_ * (1 - l_[..., 3:]) + l_[..., :3] * l_[..., 3:]
            r.append(c_)
        rows += [np.concatenate(r[:5], 1), np.concatenate(r[5:], 1)]
    Image.fromarray((np.concatenate(rows) * 255 + .5).astype(np.uint8)).save(a.sheet)
else:
    for n in a.names or ALL: ALL[n]()
