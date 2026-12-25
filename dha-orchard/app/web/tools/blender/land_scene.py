#!/usr/bin/env python3
"""DHA Margalla Orchard and the real land around it as a Blender scene (bpy 5.3, Cycles on the processor).
Reads the files of land_data.py. Blender units are metres: X = north, Y = west (= -z of the web page), Z = up.

  python3 land_scene.py build  <land dir>                          -> <land dir>/land.blend (one time, about 2 minutes)
  python3 land_scene.py render <land dir> <out.exr> --view hero-w --state gold --w 960 --spp 24 [--ortho core]
  ... render ... --near      adds the small things close to the camera (near.py): used for gate-w and gate-p
  ... render ... --thin      thin lamp posts with two arms, for a camera that is near a road: used for C-w and C-p (--near has them, too)
  the views round-A, round-B, round-C (part "around" of views.json) are pictures all around: the middle looks north, west is on the left. "round": how far down and up (degrees); "sharp": the ground is painted sharp this far around the camera (scene units)
  python3 land_scene.py plan   <land dir> <out dir> --pieces list.json --state plan --spp 8    -> the ground for the plot search, piece by piece (plan_land.py makes the list)
The picture has a transparent sky; finish.py adds air, sky, lamps and the tone curve. Views stand in views.json."""
import sys, os, json, math, time
import numpy as np, bpy
from mathutils import Matrix, Vector
T0 = time.time(); HERE = os.path.dirname(os.path.abspath(__file__)); MODE, LAND = sys.argv[1], os.path.abspath(sys.argv[2]); M = 337.3143
def say(*a): print(f'[{time.time() - T0:5.0f}s]', *a, flush=True)
def opt(k, d=None): return sys.argv[sys.argv.index('--' + k) + 1] if '--' + k in sys.argv else d

# ------------------------------------------------------------------------------------------------ helpers
def mesh(name, co, faces_start, corner_vert, mat=None, smooth=False):
    me = bpy.data.meshes.new(name); n = len(faces_start) - 1
    me.vertices.add(len(co)); me.vertices.foreach_set('co', np.asarray(co, np.float32).ravel())
    me.loops.add(len(corner_vert)); me.loops.foreach_set('vertex_index', np.asarray(corner_vert, np.int32))
    me.polygons.add(n); me.polygons.foreach_set('loop_start', np.asarray(faces_start[:-1], np.int32))
    if not smooth: me.polygons.foreach_set('use_smooth', np.zeros(n, bool))
    me.update(calc_edges=True)
    if mat:
        for m in (mat if isinstance(mat, (list, tuple)) else [mat]): me.materials.append(m)
    return me
def obj(name, data, coll=None): o = bpy.data.objects.new(name, data); (coll or bpy.context.scene.collection).objects.link(o); return o
class N:                                                                          # a small helper to write shaders as text
    def __init__(s, m): s.t = m.node_tree; s.t.nodes.clear()
    def __call__(s, kind, _out=0, **kw):
        n = s.t.nodes.new(kind)
        for k, v in kw.items():
            if k.startswith('i_'):
                k = k[2:]; q = n.inputs[int(k)] if k.isdigit() else n.inputs[k.replace('_', ' ')]
                if isinstance(v, bpy.types.NodeSocket): s.t.links.new(v, q)
                else: q.default_value = v
            else: setattr(n, k, v)
        return n.outputs[_out] if _out is not None else n
    def math(s, op, a, b=0., c=0.): return s('ShaderNodeMath', operation=op, i_0=a, i_1=b, i_2=c)
    def ramp(s, x, a, b, lo=0., hi=1.): return s('ShaderNodeMapRange', i_0=x, i_1=a, i_2=b, i_3=lo, i_4=hi)
    def mix(s, f, a, b, mode='MIX'):
        n = s('ShaderNodeMix', None, data_type='RGBA', blend_type=mode); 
        for q, v in ((n.inputs[0], f), (n.inputs[6], a), (n.inputs[7], b)):
            if isinstance(v, bpy.types.NodeSocket): s.t.links.new(v, q)
            else: q.default_value = v
        return n.outputs[2]
def mat(name): m = bpy.data.materials.new(name); return m, N(m)
def img(path, data=False): i = bpy.data.images.load(path); i.colorspace_settings.name = 'Non-Color' if data else 'sRGB'; return i

def night(n, albedo, extra=None):                                                # light of the street lamps, as a picture on the ground (one tile lookup), times the colour of the thing
    geo = n('ShaderNodeNewGeometry'); sep = n('ShaderNodeSeparateXYZ', None, i_0=geo); x, y, z = sep.outputs
    r = R_LAMP; u = n.math('DIVIDE', n.math('SUBTRACT', x, r[0] * M), (r[1] - r[0]) * M); v = n.math('SUBTRACT', 1., n.math('DIVIDE', n.math('SUBTRACT', n.math('MULTIPLY', y, -1.), r[2] * M), (r[3] - r[2]) * M))
    im = n('ShaderNodeTexImage', None, image=LAMPIMG, extension='CLIP', i_0=n('ShaderNodeCombineXYZ', i_0=u, i_1=v)).outputs[0]
    at = n('ShaderNodeAttribute', None, attribute_type='VIEW_LAYER', attribute_name='["night"]').outputs[2]
    e = n.mix(1., n.mix(1., albedo, im, 'MULTIPLY'), n('ShaderNodeCombineColor', i_0=at, i_1=at, i_2=at), 'MULTIPLY')
    em = n('ShaderNodeEmission', i_0=e, i_1=LAMPGAIN); return n('ShaderNodeAddShader', i_0=em, i_1=extra) if extra else em
R_LAMP = (-17.0, 17.0, -19.0, 15.0); LAMPGAIN = 1.0; LAMPIMG = None

# ------------------------------------------------------------------------------------------------ materials
def ground_mat(k):
    m, n = mat('ground-' + k); uv = n('ShaderNodeUVMap'); c = n('ShaderNodeTexImage', None, image=img(f'{LAND}/alb-{k}.png'), i_0=uv, interpolation='Cubic', extension='EXTEND').outputs[0]
    wt = n('ShaderNodeTexImage', None, image=img(f'{LAND}/wet-{k}.png', True), i_0=uv, extension='EXTEND').outputs[0]; pos = n('ShaderNodeNewGeometry')
    a = n('ShaderNodeTexNoise', i_Vector=pos, i_Scale=.55, i_Detail=3.); b = n('ShaderNodeTexNoise', i_Vector=pos, i_Scale=.09, i_Detail=4.)
    c = n.mix(1., c, n('ShaderNodeCombineColor', i_0=(v := n.math('MULTIPLY', n.ramp(a, .25, .75, .80, 1.20), n.ramp(b, .25, .75, .86, 1.14))), i_1=v, i_2=v), 'MULTIPLY')
    h = n.math('ADD', n.math('MULTIPLY', a, .35), n.math('MULTIPLY', b, 1.6)); bump = n('ShaderNodeBump', i_Strength=.55, i_Distance=1.0, i_Height=h)
    dry = n('ShaderNodeBsdfDiffuse', i_0=c, i_1=.6, i_2=bump); w1 = n('ShaderNodeTexNoise', i_Vector=pos, i_Scale=.35, i_Detail=2.)
    wet = n('ShaderNodeBsdfPrincipled', i_Base_Color=(.012, .026, .028, 1), i_Roughness=.07, i_Normal=n('ShaderNodeBump', i_Strength=.12, i_Distance=.4, i_Height=w1))
    s = n('ShaderNodeMixShader', i_0=n.ramp(wt, .35, .65), i_1=dry, i_2=wet); n('ShaderNodeOutputMaterial', None, i_0=night(n, c, s) if k in ('core', 'near') else s); return m
def building_mat():
    m, n = mat('building'); c = n('ShaderNodeAttribute', None, attribute_name='col').outputs; col, kind = c[0], c[3]                                       # alpha: 0 wall, 1 roof
    uv = n('ShaderNodeSeparateXYZ', None, i_0=n('ShaderNodeUVMap')).outputs; pos = n('ShaderNodeNewGeometry')
    dirt = n('ShaderNodeTexNoise', i_Vector=pos, i_Scale=.5, i_Detail=4., i_Roughness=.65); col2 = n.mix(1., col, n('ShaderNodeCombineColor', i_0=(v := n.ramp(dirt, .3, .7, .74, 1.16)), i_1=v, i_2=v), 'MULTIPLY')
    fr = lambda x, p: n.math('FRACT', n.math('DIVIDE', x, p)); box = lambda x, a, b: n.math('MULTIPLY', n.math('GREATER_THAN', x, a), n.math('LESS_THAN', x, b))
    seam = n.math('MAXIMUM', n.math('GREATER_THAN', fr(uv[0], 5.2), .96), n.math('GREATER_THAN', fr(uv[1], 8.4), .97)); old = n.ramp(n('ShaderNodeTexNoise', i_Vector=pos, i_Scale=.05, i_Detail=5., i_Roughness=.7), .32, .68, .74, 1.18)      # a roof: large stains, and on large roofs the seams of the sheets
    v = n.math('ADD', 1., n.math('MULTIPLY', kind, n.math('SUBTRACT', n.math('MULTIPLY', old, n.math('SUBTRACT', 1., n.math('MULTIPLY', seam, .3))), 1.))); col2 = n.mix(1., col2, n('ShaderNodeCombineColor', i_0=v, i_1=v, i_2=v), 'MULTIPLY')
    win = n.math('MULTIPLY', box(fr(uv[0], 3.1), .30, .74), box(fr(uv[1], 3.25), .30, .76)); win = n.math('MULTIPLY', win, n.math('LESS_THAN', kind, .5))
    cell = n('ShaderNodeTexWhiteNoise', None, noise_dimensions='3D', i_0=n('ShaderNodeCombineXYZ', i_0=n.math('FLOOR', n.math('DIVIDE', uv[0], 3.1)), i_1=n.math('FLOOR', n.math('DIVIDE', uv[1], 3.25)), i_2=n('ShaderNodeAttribute', None, attribute_name='rnd').outputs[2])).outputs[0]
    has = n.math('MULTIPLY', win, n.math('GREATER_THAN', cell, .25)); body = n('ShaderNodeBsdfDiffuse', i_0=col2, i_1=.4)
    glass = n('ShaderNodeBsdfPrincipled', i_Base_Color=(.018, .022, .026, 1), i_Roughness=.12); s = n('ShaderNodeMixShader', i_0=has, i_1=body, i_2=glass)
    at = n('ShaderNodeAttribute', None, attribute_type='VIEW_LAYER', attribute_name='["night"]').outputs[2]; lit = n.math('MULTIPLY', n.math('MULTIPLY', has, n.math('GREATER_THAN', cell, .80)), at)
    warm = n.mix(n('ShaderNodeTexWhiteNoise', i_0=pos), (1., .52, .20, 1), (1., .74, .45, 1)); s = n('ShaderNodeAddShader', i_0=s, i_1=n('ShaderNodeEmission', i_0=warm, i_1=n.math('MULTIPLY', lit, WINGAIN)))
    n('ShaderNodeOutputMaterial', None, i_0=night(n, col2, s)); return m
WINGAIN = 2.2
def leaf_mat(name, dark, light, hue=.0):
    m, n = mat(name); r = n('ShaderNodeObjectInfo', None).outputs[5]; f = n('ShaderNodeAttribute', None, attribute_name='tone').outputs[2]
    c = n.mix(r, dark, light); c = n.mix(1., c, n('ShaderNodeCombineColor', i_0=(v := n.ramp(f, 0, 1, .55, 1.35)), i_1=v, i_2=v), 'MULTIPLY')
    s = n('ShaderNodeMixShader', i_0=.32, i_1=n('ShaderNodeBsdfDiffuse', i_0=c), i_2=n('ShaderNodeBsdfTranslucent', i_0=n.mix(.5, c, (light[0] * 1.3, light[1] * 1.35, light[2] * .8, 1))))
    n('ShaderNodeOutputMaterial', None, i_0=night(n, n.mix(.4, c, (0, 0, 0, 1)), s)); return m
def flat_mat(name, c, rough=.7, metal=0.):
    m, n = mat(name); s = n('ShaderNodeBsdfPrincipled', i_Base_Color=(*c, 1), i_Roughness=rough, i_Metallic=metal); n('ShaderNodeOutputMaterial', None, i_0=night(n, (*c, 1), s)); return m

# ------------------------------------------------------------------------------------------------ geometry
def terrain(k, fine):                                                           # one tile; it lies a little lower where a finer tile covers it
    d = np.load(f'{LAND}/terrain-{k}.npz'); h = d['h'].astype(np.float64).copy(); xa, xb, za, zb = d['r']; nz, nx = h.shape; X, Z = np.meshgrid(np.linspace(xa, xb, nx), np.linspace(za, zb, nz))
    if k in ('mid', 'far'):                                                      # finer relief than the 30 m height data has: gullies and rock
        rng = np.random.default_rng(5); import cv2; amp = np.clip((h - .30) / 1.2, 0, 1); q = np.zeros_like(h)
        for c_, a_ in ((8, .012), (4, .008), (2, .005)): q += cv2.resize(np.abs(rng.normal(0, 1, (nz // c_ + 2, nx // c_ + 2))).astype(np.float32), (nx, nz), interpolation=cv2.INTER_CUBIC) * a_
        h -= q * amp
    if fine:
        a, b, c, e = fine; g = 2.2 * max((xb - xa) / nx, .02); h = np.where((X > a + g) & (X < b - g) & (Z > c + g) & (Z < e - g), h - .05, h)
    co = np.stack([X * M, -Z * M, h * M], -1).reshape(-1, 3); i = np.arange((nz - 1) * nx).reshape(nz - 1, nx)[:, :-1].ravel(); q = np.stack([i, i + nx, i + nx + 1, i + 1], 1)
    me = mesh('ground-' + k, co, np.arange(0, 4 * len(q) + 1, 4), q.ravel(), ground_mat(k), True); me.polygons.foreach_set('use_smooth', np.ones(len(q), bool))
    uv = me.uv_layers.new(name='UVMap'); u, v = (X.ravel() - xa) / (xb - xa), 1 - (Z.ravel() - za) / (zb - za); uv.data.foreach_set('uv', np.stack([u, v], 1)[q.ravel()].astype(np.float32).ravel()); obj('ground-' + k, me); say('ground', k, len(q))
    return xa, xb, za, zb
def buildings():
    B = np.load(LAND + '/buildings.npz'); P, S, H, C, Y, DS, L = B['pts'], B['start'], B['h'], B['c'], B['y'], B['ds'], B['lum']; rng = np.random.default_rng(11)
    keep = np.flatnonzero(DS > .012); n = len(keep); cnt = (S[1:] - S[:-1])[keep]; say('buildings', n)
    roofs = np.float32([(.215, .209, .197), (.37, .368, .352), (.185, .083, .052), (.215, .176, .125), (.105, .105, .104), (.140, .116, .091)]); walls = np.float32([(.43, .418, .392), (.345, .303, .240), (.235, .233, .226), (.22, .116, .075), (.290, .247, .187), (.245, .286, .283)])
    ri, wi = rng.choice(6, n, p=(.34, .12, .15, .13, .14, .12)), rng.choice(6, n, p=(.24, .22, .22, .13, .14, .05)); tone = .86 * np.clip(rng.normal(1, .17, n), .6, 1.4) * np.clip(.72 + L[keep] * 1.9, .7, 1.15)
    rc, wc = roofs[ri] * tone[:, None], walls[wi] * tone[:, None]; near = (DS[keep] < 5.5)
    vs, ls, st, cc, uu, rr, nv, nl = [], [], [0], [], [], [], 0, 0
    def add(v, f, col, uv, r):                                                   # v: (k,3), f: list of index lists (as an array of equal length)
        nonlocal nv, nl
        vs.append(v); f = np.asarray(f); ls.append((f + nv).ravel()); k = f.shape[1]; st.extend(range(nl + k, nl + k * len(f) + 1, k)); cc.append(np.repeat(col, k, 0)); uu.append(uv.reshape(-1, 2)); rr.append(np.full(f.size, r, np.float32)); nl += f.size; nv += len(v)
    import shapely; rb = np.random.default_rng(71); grey = np.float32([(.245, .240, .229), (.305, .301, .288), (.200, .195, .183), (.232, .216, .188)]); BOX = [(0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7), (4, 5, 6, 7)]; WHITE, STEEL, DARK, PANEL = (.50, .50, .48), (.33, .335, .34), (.085, .10, .12), (.012, .020, .048)
    def topside(p, h, wall, r):                                                  # a large roof: stair rooms, rows of air units, skylights, tanks, ducts, on some of them rows of solar panels. Illustration only
        pg = shapely.Polygon(p).buffer(0); A = pg.area; e = np.roll(p, -1, 0) - p; d = e[np.hypot(*e.T).argmax()]; d = d / np.hypot(*d); g = np.array([-d[1], d[0]]); q = np.stack([p @ d, p @ g], 1); lo, hi = q.min(0), q.max(0); used = []; ring_ = lambda t, a, b: np.array([t - d * a - g * b, t + d * a - g * b, t + d * a + g * b, t - d * a + g * b])
        def put(n_, a, b, hh, side, top, row=1, step=0., gap=1.3):               # n_ groups of row boxes (half sizes a, b, height hh), only where they are free of the edge and of each other
            for _ in range(n_ * 9):
                if n_ <= 0: break
                t = d * (u := rb.uniform(lo, hi))[0] + g * u[1]; w_ = (row - 1) * step / 2; f = shapely.Polygon(ring_(t, a + (w_ if step > 0 else 0) + gap, b + (-w_ if step < 0 else 0) + gap))
                if not pg.contains(f) or any(f.intersects(o) for o in used): continue
                used.append(f); n_ -= 1
                for m_ in range(row): bx = ring_(t + (d if step > 0 else g) * (m_ - (row - 1) / 2) * abs(step), a, b); add(np.column_stack([np.vstack([bx, bx]), np.repeat([h, h + hh], 4)]), BOX, np.array([(*side, 1.)] * 4 + [(*top, 1.)]), np.zeros((5, 4, 2)), r)
        k = A / 1000; put(int(1 + k / 1.6), 2.9, 2.2, 3.1, wall, STEEL); sun = rb.random() < .34
        if sun: put(int(1 + k / 1.5), rb.uniform(5, 9), .95, .55, DARK, PANEL, int(rb.integers(3, 6)), -2.9)
        put(int(.4 + k * (.5 if sun else 1.1)), rb.uniform(3.5, 7), .8, .55, WHITE, DARK, int(rb.integers(1, 4)), -5.); put(int(1 + k * 1.3), .85, .55, 1.15, STEEL, WHITE, int(rb.integers(3, 7)), 2.7); put(int(1 + k * .7), .95, .95, 1.7, WHITE if rb.random() < .6 else (.10, .17, .28), WHITE, int(rb.integers(1, 4)), 2.6); put(int(k * .8), rb.uniform(4, 8), .35, .6, STEEL, STEEL)
    for j, i in enumerate(keep):
        p = P[S[i]:S[i + 1]].astype(np.float64) * M; p = np.stack([p[:, 0], -p[:, 1]], 1); k = len(p); z0 = Y[i] * M - 1.5; h = z0 + 1.5 + H[i]; q = np.roll(p, -1, 0); a = np.arange(k); b = (a + 1) % k; r = rng.random()
        # after the mirror (y = -z) the ring turns the other way: wall faces point outwards with this order
        e = np.hypot(*(q - p).T); u0 = np.concatenate([[0], np.cumsum(e)[:-1]]); hh = H[i] + 1.5; wuv = np.stack([np.stack([u0, np.zeros(k)], 1), np.stack([u0, np.full(k, hh)], 1), np.stack([u0 + e, np.full(k, hh)], 1), np.stack([u0 + e, np.zeros(k)], 1)], 1) - [0, 1.5]
        ruv = np.zeros((k, 2)); area = abs(np.sum(p[:, 0] * q[:, 1] - q[:, 0] * p[:, 1])) / 2; large = near[j] and area > 420
        if large: d = (q - p)[e.argmax()] / e.max(); ruv = np.stack([p @ d, p @ np.array([-d[1], d[0]])], 1)[::-1] + 4e3
        if large and area > 700 and rb.random() < .8: rc[j] = grey[rb.integers(4)] * rb.uniform(.8, 1.1)
        w4 = np.array([(*wc[j], 0.)]); r4 = np.array([(*rc[j], 1.)]); lo, hi = np.column_stack([p, np.full(k, z0)]), np.column_stack([p, np.full(k, h)])
        if near[j] and k <= 14:
            c = p.mean(0); rad = np.hypot(*(p - c).T).mean(); s = max(.55, 1 - .38 / max(rad, 1)); pi = c + (p - c) * s; par = h + .85; hi = np.column_stack([p, np.full(k, par)]); wuv[:, 1:3, 1] += .85
            add(np.vstack([lo, hi]), np.stack([a, a + k, b + k, b], 1), np.repeat(w4, k, 0), wuv, r)
            ti, tl = np.column_stack([pi, np.full(k, par)]), np.column_stack([pi, np.full(k, h)]); z = np.zeros((k, 4, 2)); top = w4 * [1.12, 1.12, 1.12, 0] + [0, 0, 0, 1]
            add(np.vstack([hi, ti]), np.stack([a, a + k, b + k, b], 1), np.repeat(top, k, 0), z, r); add(np.vstack([ti, tl]), np.stack([a, a + k, b + k, b], 1), np.repeat(top, k, 0), z, r); add(tl, [a[::-1]], r4, ruv, r)
            for kind, pr in (('stair', .5), ('tank', .55)):
                if rad > 3.2 and rng.random() < pr:
                    t = c + (p[rng.integers(k)] - c) * rng.uniform(.25, .62); d = q[0] - p[0]; d = d / (np.hypot(*d) + 1e-6); g = np.array([-d[1], d[0]]); s1, s2, hh2 = (1.6, 1.4, 2.5) if kind == 'stair' else (.62, .62, 1.35)
                    bx = np.array([t - d * s1 - g * s2, t + d * s1 - g * s2, t + d * s1 + g * s2, t - d * s1 + g * s2]); f = np.array([(0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7), (4, 5, 6, 7)])
                    cl = w4 if kind == 'stair' else np.array([(*((.10, .17, .28) if rng.random() < .45 else (.55, .55, .53)), 1.)]); add(np.column_stack([np.vstack([bx, bx]), np.repeat([h, h + hh2], 4)]), f, np.repeat(cl * [1, 1, 1, 0] + [0, 0, 0, 1], 5, 0), np.zeros((5, 4, 2)), r)
        else:
            if large: wuv[:, 1:3, 1] += .95; add(hi, [a[::-1]], r4, ruv, r); hi = hi + [0, 0, .95]                                                              # a complex outline: the wall goes on above the roof
            add(np.vstack([lo, hi]), np.stack([a, a + k, b + k, b], 1), np.repeat(w4, k, 0), wuv, r)
            if not large: add(hi, [a[::-1]], r4, ruv, r)
        if large: topside(p, h, wc[j], r)
    me = mesh('buildings', np.vstack(vs), np.array(st), np.concatenate(ls), building_mat()); ca = me.attributes.new('col', 'FLOAT_COLOR', 'CORNER'); ca.data.foreach_set('color', np.vstack(cc).astype(np.float32).ravel())
    me.uv_layers.new(name='UVMap').data.foreach_set('uv', np.vstack(uu).astype(np.float32).ravel()); me.attributes.new('rnd', 'FLOAT', 'CORNER').data.foreach_set('value', np.concatenate(rr)); obj('buildings', me); say('building mesh', len(st) - 1, 'faces')

def town():                                                                       # what makes the houses a town (land_data.py --town): walls around the yards, upper floors, solar panels, trees in the yards. Illustration only
    T = np.load(LAND + '/town.npz'); rng = np.random.default_rng(31); cols = np.float32([(.41, .402, .378), (.335, .297, .234), (.238, .235, .227), (.22, .120, .078), (.290, .247, .187), (.262, .240, .202)]); roofs = np.float32([(.215, .209, .197), (.355, .353, .337), (.215, .176, .125), (.108, .108, .107)])
    V, C_, U_ = [], [], []                                                       # faces with four corners, their colour (alpha 0: a wall with windows, 1: without), their place on the wall in metres
    def quads(v, col, uv=None): V.append(np.asarray(v, np.float32)); C_.append(np.repeat(np.asarray(col, np.float32)[:, None], 4, 1)); U_.append(np.zeros((len(v), 4, 2), np.float32) if uv is None else np.asarray(uv, np.float32))
    def block(c, u, a, b, z0, z1, side, top):                                    # boxes: c middle, u long side, a and b half sizes
        g = np.stack([-u[:, 1], u[:, 0]], 1); k = [c - u * a[:, None] - g * b[:, None], c + u * a[:, None] - g * b[:, None], c + u * a[:, None] + g * b[:, None], c - u * a[:, None] + g * b[:, None]]; lo = [np.column_stack([p, z0]) for p in k]; hi = [np.column_stack([p, z1]) for p in k]
        for i in range(4):
            j = (i + 1) % 4; l = np.hypot(*(k[j] - k[i]).T); z_ = np.zeros(len(l)); quads(np.stack([lo[i], lo[j], hi[j], hi[i]], 1), side, np.stack([np.stack([z_, z_], 1), np.stack([l, z_], 1), np.stack([l, z1 - z0], 1), np.stack([z_, z1 - z0], 1)], 1))
        quads(np.stack(hi, 1), top)
    w, y = T['wall'].astype(np.float64), T['wy'].astype(np.float64); a, b = np.stack([w[:, 0], -w[:, 1]], 1) * M, np.stack([w[:, 2], -w[:, 3]], 1) * M; d = b - a; l = np.hypot(*d.T); ok = l > 1.5; a, b, d, l, w, y = (q[ok] for q in (a, b, d, l, w, y)); u = d / l[:, None]; g = np.stack([-u[:, 1], u[:, 0]], 1) * .12
    n = w[:, 5].astype(int); own = np.random.default_rng(32); wc = cols[own.choice(6, n.max() + 1, p=(.26, .24, .16, .10, .14, .10))] * own.uniform(.80, 1.12, (n.max() + 1, 1)).astype(np.float32); col = np.column_stack([wc[n], np.ones(len(n))]); cap = col * [1.12, 1.12, 1.12, 1]; z0, z1 = y * M - .6, y * M + w[:, 4:5]
    for s_ in (1, -1): p, q = (a + g * s_, b + g * s_) if s_ < 0 else (b + g * s_, a + g * s_); i, j = (0, 1) if s_ < 0 else (1, 0); quads(np.stack([np.column_stack([p, z0[:, i]]), np.column_stack([q, z0[:, j]]), np.column_stack([q, z1[:, j]]), np.column_stack([p, z1[:, i]])], 1), col)
    quads(np.stack([np.column_stack([a - g, z1[:, 0]]), np.column_stack([b - g, z1[:, 1]]), np.column_stack([b + g, z1[:, 1]]), np.column_stack([a + g, z1[:, 0]])], 1), cap); nw = len(w)
    q = T['up'].astype(np.float64); y = T['uy'].astype(np.float64) * M; n = q[:, 8].astype(int); r = rng.integers(0, 4, len(q)); c = np.stack([q[:, 0], -q[:, 1]], 1) * M; u = np.stack([q[:, 2], -q[:, 3]], 1); wc = cols[rng.integers(0, 6, len(q))] * rng.uniform(.8, 1.12, (len(q), 1))
    block(c, u, q[:, 4], q[:, 5], y + q[:, 6] - .1, y + q[:, 6] + q[:, 7], np.column_stack([wc, np.zeros(len(q))]), np.column_stack([roofs[r] * rng.uniform(.75, 1.05, (len(q), 1)), np.ones(len(q))]))
    k = np.flatnonzero(rng.random(len(q)) < .5); t = rng.uniform(-.5, .5, (len(k), 2)); u2 = u[k]; g2 = np.stack([-u2[:, 1], u2[:, 0]], 1); block(c[k] + u2 * (q[k, 4] * t[:, 0])[:, None] + g2 * (q[k, 5] * t[:, 1])[:, None], u2, np.full(len(k), .62), np.full(len(k), .62), y[k] + q[k, 6] + q[k, 7] - .1, y[k] + q[k, 6] + q[k, 7] + 1.3, *(np.column_stack([np.where((rng.random(len(k)) < .4)[:, None], np.float32([(.10, .17, .28)]), np.float32([(.52, .52, .50)])), np.ones(len(k))]),) * 2)       # water tanks
    v, c_, u_ = np.concatenate(V), np.concatenate(C_), np.concatenate(U_); me = mesh('town', v.reshape(-1, 3), np.arange(0, 4 * len(v) + 1, 4), np.arange(4 * len(v)), bpy.data.materials['building']); me.attributes.new('col', 'FLOAT_COLOR', 'CORNER').data.foreach_set('color', c_.ravel()); me.uv_layers.new(name='UVMap').data.foreach_set('uv', u_.ravel()); me.attributes.new('rnd', 'FLOAT', 'CORNER').data.foreach_set('value', np.repeat(rng.random(len(v)), 4).astype(np.float32)); obj('town', me)
    q = T['sun'].astype(np.float64); y = T['sy'].astype(np.float64) * M + q[:, 4]; P_ = []                                                                                     # rows of panels on frames: they run from east to west and look to the south (-X)
    for (x, z, r, k, h_, n_), y_ in zip(q, y):
        k = int(k); L = math.sqrt(max(r * r - (k * 1.25) ** 2 * .6, 1.)); c = np.array([x * M, -z * M])
        for j in range(k): x0 = c[0] + (j - (k - 1) / 2) * 2.5; P_.append([(x0 - .95, c[1] + L, y_ + .45), (x0 - .95, c[1] - L, y_ + .45), (x0 + .95, c[1] - L, y_ + 1.15), (x0 + .95, c[1] + L, y_ + 1.15)])
    P_ = np.array(P_, np.float32); m, n = mat('solar'); n('ShaderNodeOutputMaterial', None, i_0=n('ShaderNodeBsdfPrincipled', i_Base_Color=(.010, .018, .045, 1), i_Roughness=.22)); obj('town-solar', mesh('town-solar', P_.reshape(-1, 3), np.arange(0, 4 * len(P_) + 1, 4), np.arange(4 * len(P_)), m))
    t = T['tree']; scatter('town-trees', bpy.data.collections['trees'], np.stack([t[:, 0] * M, -t[:, 1] * M, T['ty'] * M - .15], 1), (ks := species(t[:, 3], np.where(t[:, 3] == 6, t[:, 2] * .4, t[:, 2]), 7))[1], ks[0], rng.uniform(0, 6.28, len(t))); say('town: walls', nw, 'upper floors', len(T['up']), 'solar', len(P_), 'trees', len(t))
def tree_proto(name, kind, seed, m, trunk):                                      # a tree of height 1: a trunk, and a crown of many small leaf patches on several rounded lobes
    rng = np.random.default_rng(seed); V, F, tone, mi = [], [], [], []
    def quad(c, n, s, t, asp=1.):
        n = n / (np.linalg.norm(n) + 1e-9); a = np.cross(n, rng.normal(size=3)); a /= np.linalg.norm(a) + 1e-9; b = np.cross(n, a); i = len(V); V.extend([c - a * s - b * s * asp, c + a * s - b * s * asp, c + a * s * .8 + b * s * asp, c - a * s * .8 + b * s * asp]); F.append((i, i + 1, i + 2, i + 3)); tone.append(t); mi.append(0)
    def stem(p0, p1, r0, r1, k=5):
        d = p1 - p0; a = np.cross(d, [.3, .9, .1]); a /= np.linalg.norm(a); b = np.cross(d, a); b /= np.linalg.norm(b); i = len(V)
        for p, r in ((p0, r0), (p1, r1)):
            for j in range(k): t = 2 * math.pi * j / k; V.append(p + (a * math.cos(t) + b * math.sin(t)) * r)
        for j in range(k): F.append((i + j, i + (j + 1) % k, i + k + (j + 1) % k, i + k + j)); tone.append(.4); mi.append(1)
    O = np.zeros(3)
    if kind == 'leaf':
        w = rng.uniform(.30, .46); z0 = rng.uniform(.22, .34); stem(O, np.array([0, 0, z0 + .2]), .022, .013); L = []
        for j in range(rng.integers(6, 10)): t = rng.uniform(0, 2 * math.pi); r = rng.uniform(.25, .75) * w; L.append((np.array([math.cos(t) * r, math.sin(t) * r, rng.uniform(z0 + .1, .82)]), rng.uniform(.13, .22)))
        L.append((np.array([0, 0, .76]), .22)); L.append((np.array([0, 0, .55]), .26))
    elif kind == 'tall': z0 = .17; stem(O, np.array([0, 0, .86]), .018, .007); L = [(np.array([*rng.normal(0, .026, 2), z]), .078 + .066 * math.sin(math.pi * (z - .10) / .92)) for z in np.linspace(.22, .91, 9)]                     # a narrow, high crown
    elif kind == 'flat': z0 = .40; stem(O, np.array([0, 0, .62]), .026, .016); L = [(np.array([math.cos(t) * r, math.sin(t) * r, z]), q) for t, r, z, q in zip(rng.uniform(0, 6.28, 12), rng.uniform(.16, .46, 12), rng.uniform(.70, .84, 12), rng.uniform(.10, .15, 12))] + [(np.array([0, 0, .80]), .17)]      # a wide, flat crown on a clear trunk
    elif kind == 'dome': z0 = .20; stem(O, np.array([0, 0, .5]), .030, .018); L = [(np.array([math.cos(t) * .23, math.sin(t) * .23, rng.uniform(.38, .60)]), rng.uniform(.17, .22)) for t in np.linspace(0, 5.5, 8)] + [(np.array([0, 0, .56]), .31), (np.array([.04, -.03, .78]), .19)]          # dense and round, like a mango tree
    if kind in ('leaf', 'tall', 'flat', 'dome'):
        for c, r in L:
            if r < .2: stem(np.array([0, 0, z0]), c, .010, .004, 4)
            for _ in range(int(2600 * r * r)):
                d = rng.normal(size=3); d /= np.linalg.norm(d); p = c + d * r * rng.uniform(.72, 1.08) * [1.12, 1.12, .88]
                if p[2] < z0 - .02 or p[2] > 1.02: continue
                quad(p, d + rng.normal(size=3) * .75, rng.uniform(.020, .038), np.clip(.35 + .5 * d[2] + rng.normal() * .22, 0, 1), rng.uniform(.6, 1.))
    elif kind == 'bush':
        for j in range(4):
            c = np.array([rng.uniform(-.45, .45), rng.uniform(-.45, .45), rng.uniform(.25, .55)]); r = rng.uniform(.28, .45)
            for _ in range(70): d = rng.normal(size=3); d /= np.linalg.norm(d); p = c + d * r; p[2] = abs(p[2]); quad(p, d + rng.normal(size=3) * .7, rng.uniform(.05, .09), np.clip(.3 + .5 * d[2] + rng.normal() * .2, 0, 1))
    elif kind == 'pine':
        stem(O, np.array([0, 0, .97]), .016, .004)
        for z in np.linspace(.16, .98, 26):
            r = .20 * (1.02 - z) ** .8 + .015
            for j in range(int(9 + r * 90)): t = rng.uniform(0, 2 * math.pi); q = r * rng.uniform(.35, 1.05); quad(np.array([math.cos(t) * q, math.sin(t) * q, z - q * .25 + rng.normal() * .012]), np.array([math.cos(t) * .5, math.sin(t) * .5, 1.]) + rng.normal(size=3) * .4, rng.uniform(.014, .026), np.clip(.3 + q / r * .4 + rng.normal() * .2, 0, 1), .6)
    elif kind == 'palm':
        stem(O, np.array([0, 0, .74]), .026, .015, 7)
        for j in range(17):
            t = 2 * math.pi * j / 17 + rng.uniform(-.1, .1); up = rng.uniform(.10, 1.05); d = np.array([math.cos(t), math.sin(t), 0]); p = np.array([0, 0, .74]); v = d * math.cos(up) + np.array([0, 0, math.sin(up)])
            for s in range(7):
                q = p + v * .058; a = np.cross(v, [0, 0, 1.]); a /= np.linalg.norm(a) + 1e-9; w_ = .030 * math.sin((s + 1.2) / 8 * math.pi)
                for sd in (-1, 1): i = len(V); V.extend([p, q, q + a * sd * w_ - np.array([0, 0, w_ * .55]), p + a * sd * w_ - np.array([0, 0, w_ * .55])]); F.append((i, i + 1, i + 2, i + 3)); tone.append(np.clip(.45 + .1 * s + rng.normal() * .1, 0, 1)); mi.append(0)
                p = q; v = v - np.array([0, 0, .20]); v /= np.linalg.norm(v)
    F = np.array(F); me = mesh(name, np.array(V), np.arange(0, 4 * len(F) + 1, 4), F.ravel(), [m, trunk]); me.polygons.foreach_set('material_index', np.array(mi, np.int32)); me.attributes.new('tone', 'FLOAT', 'FACE').data.foreach_set('value', np.array(tone, np.float32)); return me

def scatter(name, coll, co, size, kind, rot, rz_only=True):                       # instances of the objects of a collection on points (geometry nodes)
    me = bpy.data.meshes.new(name); me.vertices.add(len(co)); me.vertices.foreach_set('co', np.asarray(co, np.float32).ravel())
    for k, v, t in (('size', size, 'FLOAT'), ('kind', kind, 'INT'), ('rot', rot, 'FLOAT')): me.attributes.new(k, t, 'POINT').data.foreach_set('value', np.asarray(v, np.float32 if t == 'FLOAT' else np.int32))
    o = obj(name, me); ng = bpy.data.node_groups.new(name, 'GeometryNodeTree'); ng.interface.new_socket('Geometry', in_out='INPUT', socket_type='NodeSocketGeometry'); ng.interface.new_socket('Geometry', in_out='OUTPUT', socket_type='NodeSocketGeometry')
    nn, lk = ng.nodes, ng.links; i, u = nn.new('NodeGroupInput'), nn.new('NodeGroupOutput'); p = nn.new('GeometryNodeInstanceOnPoints'); c = nn.new('GeometryNodeCollectionInfo'); c.inputs['Collection'].default_value = coll; c.inputs['Separate Children'].default_value = True; c.inputs['Reset Children'].default_value = True
    def attr(nm, t): a = nn.new('GeometryNodeInputNamedAttribute'); a.data_type = t; a.inputs['Name'].default_value = nm; return a.outputs['Attribute']
    x = nn.new('ShaderNodeCombineXYZ'); lk.new(attr('rot', 'FLOAT'), x.inputs[2]); lk.new(i.outputs[0], p.inputs['Points']); lk.new(c.outputs[0], p.inputs['Instance']); p.inputs['Pick Instance'].default_value = True; lk.new(attr('kind', 'INT'), p.inputs['Instance Index']); lk.new(x.outputs[0], p.inputs['Rotation']); lk.new(attr('size', 'FLOAT'), p.inputs['Scale']); lk.new(p.outputs[0], u.inputs[0])
    o.modifiers.new('scatter', 'NODES').node_group = ng; return o
def protos(name, items):
    c = bpy.data.collections.new(name)
    for k, me in enumerate(items): c.objects.link(bpy.data.objects.new(f'{name}-{k:02d}', me))       # index = name order; the collection is not in the scene, so it does not show itself
    return c
def species(kind, size, seed, part=(.11, .15, .12)):                               # some of the leaf trees (0..5) become another kind (9 tall, 10 flat crown, 11 dome), and no two trees of a row have the same height
    r = np.random.default_rng(seed); k, s, leaf = kind.astype(int).copy(), np.asarray(size, float).copy(), kind < 6; q, f = r.random(len(k)), np.clip(r.lognormal(0, .20, len(k)), .62, 1.5); a = np.cumsum(part)
    for j, (lo, hi, big) in enumerate(((0, a[0], 1.42), (a[0], a[1], 1.12), (a[1], a[2], 1.06))): m = leaf & (q >= lo) & (q < hi); k[m] = 9 + j; f[m] *= big
    s[leaf] *= f[leaf]; return k, s
def trees():
    bark = flat_mat('bark', (.11, .085, .06), .9); g = [leaf_mat('leaf-a', (.052, .088, .022, 1), (.112, .156, .040, 1)), leaf_mat('leaf-b', (.042, .072, .024, 1), (.084, .126, .040, 1)), leaf_mat('leaf-c', (.074, .096, .026, 1), (.152, .164, .050, 1))]
    pine = leaf_mat('leaf-pine', (.020, .040, .015, 1), (.042, .068, .025, 1)); palm = leaf_mat('leaf-palm', (.062, .104, .027, 1), (.112, .152, .044, 1))
    it = [tree_proto(f't{k}', 'leaf', 20 + k, g[k % 3], bark) for k in range(6)] + [tree_proto('bush', 'bush', 40, g[2], bark), tree_proto('pine', 'pine', 41, pine, bark), tree_proto('palm', 'palm', 42, palm, bark), tree_proto('tall', 'tall', 43, g[1], bark), tree_proto('flat', 'flat', 44, leaf_mat('leaf-d', (.066, .080, .022, 1), (.138, .140, .042, 1)), bark), tree_proto('dome', 'dome', 45, leaf_mat('leaf-e', (.034, .062, .020, 1), (.070, .110, .034, 1)), bark)]
    C = protos('trees', it); T = np.load(LAND + '/trees.npz'); rng = np.random.default_rng(3); co = np.stack([T['x'] * M, -T['z'] * M, T['y'] * M - .15], 1); hill = (T['x'] > 24) & (T['y'] > .3)
    k_, s_ = species(T['k'], T['s'], 5); gap = T['scheme'] & (T['k'] < 6) & (np.random.default_rng(6).random(len(co)) < .08); s_[gap] = .02                    # small gaps in the rows of the scheme (the point stays: life.py counts them)
    scatter('trees', C, co[~hill], s_[~hill], k_[~hill], rng.uniform(0, 6.28, (~hill).sum())); say('trees', int((~hill).sum()))
    # the hill forest: groups of trees as one instance
    def group(seed):
        r = np.random.default_rng(seed); vs, fs, tn, off = [], [], [], 0
        for _ in range(16):
            me = it[r.choice([0, 1, 2, 3, 7, 7, 7])]; nv = len(me.vertices); co_ = np.empty(nv * 3, np.float32); me.vertices.foreach_get('co', co_); co_ = co_.reshape(-1, 3); nf = len(me.polygons); vi = np.empty(nf * 4, np.int32); me.loops.foreach_get('vertex_index', vi); t = np.empty(nf, np.float32); me.attributes['tone'].data.foreach_get('value', t)
            sel = r.random(nf) < .35; vi = vi.reshape(-1, 4)[sel]; s = r.uniform(8, 15); a = r.uniform(0, 6.28); c, q = math.cos(a), math.sin(a); p = co_ * s; p[:, :2] = p[:, :2] @ np.array([[c, q], [-q, c]]) + r.uniform(-24, 24, 2); mid = p[vi].mean(1, keepdims=True); w = mid + (p[vi] - mid) * 1.7; vs.append(w.reshape(-1, 3)); fs.append(np.arange(len(vi) * 4).reshape(-1, 4) + off); off += len(vi) * 4; tn.append(t[sel])
        F = np.vstack(fs); me = mesh(f'group{seed}', np.vstack(vs), np.arange(0, 4 * len(F) + 1, 4), F.ravel(), [pine if seed % 2 else g[1]]); me.attributes.new('tone', 'FLOAT', 'FACE').data.foreach_set('value', np.concatenate(tn).astype(np.float32)); return me
    G = protos('forest', [group(60 + k) for k in range(4)]); h = np.flatnonzero(hill); h = h[rng.random(len(h)) < .45]; scatter('forest', G, co[h], rng.uniform(.8, 1.5, len(h)), rng.integers(0, 4, len(h)), rng.uniform(0, 6.28, len(h))); say('forest groups', len(h))
def boxes(name, B, m):                                                            # [(x0,x1,y0,y1,z0,z1)] as one mesh
    V, F = [], []
    for x0, x1, y0, y1, z0, z1 in B: i = len(V); V += [(x0, y0, z0), (x1, y0, z0), (x1, y1, z0), (x0, y1, z0), (x0, y0, z1), (x1, y0, z1), (x1, y1, z1), (x0, y1, z1)]; F += [(i, i + 3, i + 2, i + 1), (i + 4, i + 5, i + 6, i + 7), (i, i + 1, i + 5, i + 4), (i + 1, i + 2, i + 6, i + 5), (i + 2, i + 3, i + 7, i + 6), (i + 3, i, i + 4, i + 7)]
    return mesh(name, V, np.arange(0, 4 * len(F) + 1, 4), np.ravel(F), m)
def cars():
    body, n = mat('car'); r = n('ShaderNodeObjectInfo', None).outputs[5]; cr = n('ShaderNodeValToRGB', None, i_0=r); e = cr.color_ramp; e.interpolation = 'CONSTANT'
    for p_, c_ in ((0, (.62, .62, .60)), (.42, (.09, .09, .10)), (.60, (.25, .26, .27)), (.80, (.16, .035, .03)), (.86, (.05, .09, .20)), (.93, (.42, .36, .25))): q = e.elements.new(p_) if p_ else e.elements[0]; q.color = (*c_, 1)
    n('ShaderNodeOutputMaterial', None, i_0=night(n, cr.outputs[0], n('ShaderNodeBsdfPrincipled', i_Base_Color=cr.outputs[0], i_Roughness=.28, i_Coat_Weight=.6)))
    gl = flat_mat('carglass', (.012, .014, .016), .1); a = boxes('car', [(-2.2, 2.2, -.88, .88, .32, .86), (-1.35, .95, -.74, .74, .86, 1.02)], body); b = boxes('carcab', [(-1.25, .8, -.72, .72, .86, 1.40)], gl); t = boxes('truck', [(-3.6, 1.6, -1.15, 1.15, .7, 3.0), (1.8, 3.4, -1.1, 1.1, .5, 2.4)], body)
    def join(ms):
        V, F, mi, off = [], [], [], 0
        for k, me in enumerate(ms):
            c = np.empty(len(me.vertices) * 3, np.float32); me.vertices.foreach_get('co', c); f = np.empty(len(me.polygons) * 4, np.int32); me.loops.foreach_get('vertex_index', f); V.append(c.reshape(-1, 3)); F.append(f.reshape(-1, 4) + off); off += len(me.vertices); mi += [k] * len(me.polygons)
        F = np.vstack(F); o = mesh('car', np.vstack(V), np.arange(0, 4 * len(F) + 1, 4), F.ravel(), [body, gl]); o.polygons.foreach_set('material_index', np.array(mi, np.int32)); return o
    C = protos('cars', [join([a, b]), t]); D = np.load(LAND + '/cars.npz'); c, y = D['c'], D['y']; T = np.load(LAND + '/town.npz'); q = T['car'] if 'car' in T else np.zeros((0, 3), np.float32); c, y = np.vstack([c, np.column_stack([q, np.ones((len(q), 2))])]), np.concatenate([y, T['cy'] if len(q) else y[:0]]); co = np.stack([c[:, 0] * M, -c[:, 1] * M, y * M + .05], 1); scatter('cars', C, co, np.full(len(c), 1.12), (c[:, 4] < .08).astype(int), -c[:, 2]); say('cars', len(c), 'of them parked in the town', len(q))
def gate():                                                                       # the real main gate (site photos, November 2026): a wide concrete frame, leaning ends, a dark stone pier, the name on top
    con, n = mat('concrete'); p = n('ShaderNodeNewGeometry'); a = n('ShaderNodeTexNoise', i_Vector=p, i_Scale=.6, i_Detail=5.); c = n.mix(n.ramp(a, .3, .7), (.40, .375, .335, 1), (.56, .53, .48, 1)); n('ShaderNodeOutputMaterial', None, i_0=night(n, c, n('ShaderNodeBsdfDiffuse', i_0=c)))
    st = flat_mat('pier', (.060, .056, .052), .6); wh = flat_mat('letters', (.85, .85, .83), .4); g = np.array([-3.862, -3.898]) * M; root = bpy.data.objects.new('gate', None); bpy.context.scene.collection.objects.link(root); root.location = (g[0], -g[1], 0); d = np.array([-.504, .864]); root.rotation_euler = (0, 0, math.atan2(d[1], d[0]) - math.pi / 2)   # +y of the gate looks to Park Road
    def add(me): o = obj('gate-part', me); o.parent = root; return o
    W, D_, H, T = 31., 5.0, 10.6, 1.7
    def slab(x0b, x1b, x0t, x1t, z0, z1, d, m):
        V = [(x0b, -d, z0), (x1b, -d, z0), (x1b, d, z0), (x0b, d, z0), (x0t, -d, z1), (x1t, -d, z1), (x1t, d, z1), (x0t, d, z1)]; F = [(0, 3, 2, 1), (4, 5, 6, 7), (0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7)]; return add(mesh('g', V, np.arange(0, 25, 4), np.ravel(F), m))
    o = slab(-W, W, -W - .4, W + .4, H - T, H, D_, con); o.data.materials.append(flat_mat('gate-roof', (.075, .070, .064), .8)); o.data.polygons[1].material_index = 1      # the top of the beam is dark and weathered: from the air the white name stands on it
    for s in (-1, 1): a_, b_ = sorted((s * (W - 1.5), s * (W - 6.0))); c_, e_ = sorted((s * (W + .4), s * (W - 2.2))); slab(a_, b_, c_, e_, -.3, H - T, D_, con); a_, b_ = sorted((s * (W + 3.0), s * (W + 4.4))); c_, e_ = sorted((s * (W + 5.2), s * (W + 6.0))); slab(a_, b_, c_, e_, -.3, H - 2.6, D_ * .8, con)
    slab(-3.2, 3.2, -2.3, 2.3, -.3, H - T, D_ * .9, st)
    cu = bpy.data.curves.new('name', 'FONT'); cu.body = 'MARGALLA ORCHARDS'; cu.size = 3.7; cu.extrude = .26; cu.align_x = 'CENTER'; cu.space_character = 1.08; cu.materials.append(wh)
    o = add(cu); o.location = (0, D_ - .6, H + .12); o.rotation_euler = (math.pi / 2, 0, math.pi); say('gate')
def lamps():                                                                      # posts in the scheme (their light is in the lamp picture)
    m = flat_mat('post', (.20, .21, .22), .5); C = protos('posts', [boxes('post', [(-.07, .07, -.07, .07, 0, 1.), (-.05, .05, -.17, .17, .985, 1.)], m)]); D = np.load(LAND + '/lamps.npz'); k = D['scheme']; p, y = D['p'][k], D['y'][k]; scatter('posts', C, np.stack([p[:, 0] * M, -p[:, 1] * M, y * M], 1), p[:, 2], np.zeros(len(p), int), np.zeros(len(p)))
def lampmap():                                                                    # light of all lamps on the ground, 1.5 m a dot, as a colour picture
    import cv2; D = np.load(LAND + '/lamps.npz'); xa, xb, za, zb = R_LAMP; w = 7680; st = (xb - xa) / w; h = round((zb - za) / st); mp = st * M; p = D['p']; out = np.zeros((h, w, 3), np.float32); rng = np.random.default_rng(2)
    warm = np.where(rng.random(len(p))[:, None] < .72, np.float32([1., .56, .22]), np.float32([1., .80, .56])).astype(np.float32); warm[D['scheme']] = (1., .66, .33)
    for hl in (7., 10.):
        s = np.abs(p[:, 2] - hl) < 1.6 if hl > 8 else p[:, 2] < 8.4; I = np.zeros((h, w, 3), np.float32); ix, iz = ((p[:, 0] - xa) / st).astype(int), ((p[:, 1] - za) / st).astype(int); ok = s & (ix >= 0) & (ix < w) & (iz >= 0) & (iz < h); np.add.at(I, (iz[ok], ix[ok]), (warm * p[:, 3:4])[ok])
        r = int(48 / mp); g = np.hypot(*np.mgrid[-r:r + 1, -r:r + 1]) * mp; K = (hl ** 3 / (g * g + hl * hl) ** 1.5) * np.clip(1 - g / 48, 0, 1) * np.where(g < 1.2, .7, 1); out += cv2.filter2D(I, -1, K.astype(np.float32), borderType=cv2.BORDER_CONSTANT)
    cv2.imwrite(LAND + '/lamps.png', (np.clip(out[..., ::-1] / 2.0, 0, 1) ** (1 / 2.2) * 255).astype(np.uint8), [cv2.IMWRITE_PNG_COMPRESSION, 1]); say('lamp picture', out.max(), out.shape)

if MODE == 'build':
    os.environ.setdefault('OPENCV_IO_ENABLE_OPENEXR', '1'); bpy.ops.wm.read_factory_settings(use_empty=True); lampmap(); LAMPIMG = img(LAND + '/lamps.png')
    r = terrain('core', None); r = terrain('near', r); r = terrain('mid', r); terrain('far', r); buildings(); trees(); town(); cars(); gate(); lamps()
    bpy.ops.wm.save_as_mainfile(filepath=LAND + '/land.blend', compress=False); say('saved', os.path.getsize(LAND + '/land.blend') // 2 ** 20, 'MB'); sys.exit()

# ------------------------------------------------------------------------------------------------ render
OUT = sys.argv[3]; SKY = MODE == 'sky'; bpy.ops.wm.read_factory_settings(use_empty=True) if SKY else bpy.ops.wm.open_mainfile(filepath=LAND + '/land.blend'); sc = bpy.context.scene; say('open')
if '--gate' in sys.argv: LAMPIMG = img(LAND + '/lamps.png'); [bpy.data.objects.remove(o) for o in list(bpy.data.objects) if o.name.startswith('gate')]; gate()      # the main gate as this file makes it now, in a scene that was built earlier
V = json.load(open(opt('views', HERE + '/views.json'))); V['views'].update({'round-' + k: q for k, q in V['around'].items()}); W = int(opt('w', 4096 if SKY else 960)); vl = sc.view_layers[0]; h = math.radians
c = bpy.data.cameras.new('cam'); co = obj('cam', c); sc.camera = co
sc.render.engine = 'CYCLES'; cy = sc.cycles; cy.samples = int(opt('spp', 24)); cy.use_adaptive_sampling = True; cy.adaptive_threshold = .015; cy.use_denoising = not SKY; cy.denoiser = 'OPENIMAGEDENOISE'; cy.denoising_input_passes = 'RGB_ALBEDO_NORMAL'; cy.denoising_prefilter = 'ACCURATE'
cy.max_bounces = 4; cy.diffuse_bounces = 3; cy.glossy_bounces = 2; cy.transmission_bounces = 2; cy.transparent_max_bounces = 4; cy.caustics_reflective = cy.caustics_refractive = False; cy.sample_clamp_indirect = 4
for m_ in bpy.data.materials: m_.cycles.emission_sampling = 'NONE'              # the light of the street lamps is a picture on every surface (night()): without this line Cycles counts every tree and house as a lamp (4 GB more memory)
sc.render.film_transparent = not SKY; sc.render.use_persistent_data = True; sc.render.threads_mode = 'FIXED'; sc.render.threads = int(opt('threads', 4))
sc.view_settings.view_transform = 'Standard'; im = sc.render.image_settings; im.media_type = 'MULTI_LAYER_IMAGE'; im.file_format = 'OPEN_EXR_MULTILAYER'; im.color_depth = '32'; im.exr_codec = 'ZIP'; vl.use_pass_position = not SKY
def windows(q):                                                                     # [part of the windows with light, strength, a warm colour, a pale one]: from far away a town at night is calm and warm, and no two windows are equally bright
    m = bpy.data.materials.get('building'); t = m and m.node_tree
    if not t: return
    one = lambda type_, ok: next(n for n in t.nodes if n.type == type_ and ok(n)); num = lambda n, op, v: n.operation == op and not n.inputs[1].is_linked and abs(n.inputs[1].default_value - v) < 1e-3
    cut, mul = one('MATH', lambda n: num(n, 'GREATER_THAN', .80)), one('MATH', lambda n: num(n, 'MULTIPLY', WINGAIN)); hue = one('MIX', lambda n: abs(n.inputs[6].default_value[1] - .52) < 1e-3); part, gain, a, b = q; cell = cut.inputs[0].links[0].from_socket
    cut.inputs[1].default_value = 1 - part; r = t.nodes.new('ShaderNodeMapRange'); t.links.new(cell, r.inputs[0]); [setattr(i, 'default_value', v) for i, v in zip(r.inputs[1:5], (1 - part, 1., gain * .3, gain * 1.7))]; t.links.new(r.outputs[0], mul.inputs[1])
    x = t.nodes.new('ShaderNodeMath'); x.operation = 'MULTIPLY'; t.links.new(cell, x.inputs[0]); x.inputs[1].default_value = 371.7; y = t.nodes.new('ShaderNodeMath'); y.operation = 'FRACT'; t.links.new(x.outputs[0], y.inputs[0]); t.links.new(y.outputs[0], hue.inputs[0]); hue.inputs[6].default_value, hue.inputs[7].default_value = (*a, 1), (*b, 1)
def world(st):
    w = bpy.data.worlds.new('sky'); sc.world = w; n = N(w); sk = n('ShaderNodeTexSky', None, sky_type='MULTIPLE_SCATTERING', sun_disc=not SKY, sun_size=h(st.get('size', .9)), sun_elevation=h(st['el']), altitude=500., air_density=st.get('air', 1.), aerosol_density=st.get('dust', 1.2), ozone_density=1.)
    sk.sun_rotation = h(90 + (st['az'] - 357.3)); sk.sun_intensity = st.get('sun', 1.)                          # rotation 0 = sun toward +Y (west here is +Y, north is +X)
    n('ShaderNodeOutputWorld', None, i_0=n('ShaderNodeBackground', i_0=n.mix(1., sk.outputs[0], (*st.get('tint', (1, 1, 1)), 1), 'MULTIPLY'), i_1=st.get('sky', 1.))); vl['night'] = float(st.get('night', 0))
    if st.get('windows'): windows(st['windows'])
    old = bpy.data.objects.get('clouds'); old and bpy.data.objects.remove(old)
    if st.get('clouds') and not SKY:                                                # soft cloud shade on the city, an opening over the scheme: a sheet high above that only shadow rays see
        HC = 5000.; R = 60000.; a, e = h(st['az'] - 357.3), h(max(st['el'], 1)); sx, sy = math.cos(a) * HC / math.tan(e), -math.sin(a) * HC / math.tan(e); q = np.load(LAND + '/scheme.npz')['dsch']; ph, pw = q.shape; import cv2; cv2.imwrite(LAND + '/dsch.png', np.clip(q / 6 * 255, 0, 255).astype(np.uint8))
        m, n = mat('clouds'); g = n('ShaderNodeVectorMath', operation='SUBTRACT', i_0=n('ShaderNodeNewGeometry'), i_1=(sx, sy, HC)); x, y, z = n('ShaderNodeSeparateXYZ', None, i_0=g).outputs; PW_, PH_, U_ = 4367, 3575, 436.7
        u = n.math('DIVIDE', n.math('ADD', n.math('MULTIPLY', x, U_ / M / 4), PW_ / 8 + 700), pw); v = n.math('SUBTRACT', 1., n.math('DIVIDE', n.math('ADD', n.math('MULTIPLY', y, -U_ / M / 4), PH_ / 8 + 700), ph))
        d = n('ShaderNodeTexImage', None, image=img(LAND + '/dsch.png', True), extension='EXTEND', i_0=n('ShaderNodeCombineXYZ', i_0=u, i_1=v)).outputs[0]; no = n('ShaderNodeTexNoise', i_Vector=n('ShaderNodeVectorMath', operation='ADD', i_0=g, i_1=(st.get('seed', 0) * 7919., 0, 0)), i_Scale=1 / 2600., i_Detail=4., i_Roughness=.55)
        inn = n('ShaderNodeMapRange', interpolation_type='SMOOTHSTEP', i_0=n.math('ADD', d, n.math('MULTIPLY', n.math('SUBTRACT', no, .5), .35)), i_1=.03, i_2=st.get('open', .30), i_3=1., i_4=0.); far = n('ShaderNodeMapRange', interpolation_type='SMOOTHSTEP', i_0=no, i_1=st.get('cut', .50), i_2=st.get('cut', .50) + .14, i_3=0., i_4=st.get('patch', .75))
        fr = st.get('front')                                                        # front: [north, south, from, to, light]: sun on the land in front of the scheme, seen along this direction (scene units from its middle)
        if fr: q_ = math.hypot(fr[0], fr[1]); far = n.math('MAXIMUM', far, n('ShaderNodeMapRange', interpolation_type='SMOOTHSTEP', i_0=n.math('ADD', n.math('ADD', n.math('MULTIPLY', x, fr[0] / q_ / M), n.math('MULTIPLY', y, -fr[1] / q_ / M)), n.math('MULTIPLY', n.math('SUBTRACT', no, .5), 9.)), i_1=fr[2], i_2=fr[3], i_3=0., i_4=fr[4]))
        sp = st.get('spot')                                                         # spot: [x, z, from, to, light]: sun on a second round piece of the land (scene units), for the picture with both schemes
        if sp: far = n.math('MAXIMUM', far, n('ShaderNodeMapRange', interpolation_type='SMOOTHSTEP', i_0=n.math('ADD', n.math('SQRT', n.math('ADD', n.math('POWER', n.math('SUBTRACT', n.math('DIVIDE', x, M), sp[0]), 2.), n.math('POWER', n.math('ADD', n.math('DIVIDE', y, M), sp[1]), 2.)), 0.), n.math('MULTIPLY', n.math('SUBTRACT', no, .5), 5.)), i_1=sp[2], i_2=sp[3], i_3=sp[4], i_4=0.))
        t = n.math('MAXIMUM', n.math('MAXIMUM', inn, far), st.get('shade', .10)) if 'full' not in st else n.math('ADD', float(st['full']), 0.); sd = Vector((-math.cos(a) * math.cos(e), math.sin(a) * math.cos(e), -math.sin(e)))
        isun = n.math('GREATER_THAN', n('ShaderNodeVectorMath', 1, operation='DOT_PRODUCT', i_0=n('ShaderNodeNewGeometry', 4), i_1=sd), math.cos(h(3)))   # only the rays to the sun: the light of the sky stays
        wm = st.get('warm', (1., 1., 1.)); col = n.mix(isun, (1, 1, 1, 1), n('ShaderNodeCombineColor', i_0=n.math('MULTIPLY', t, wm[0]), i_1=n.math('MULTIPLY', t, wm[1]), i_2=n.math('MULTIPLY', t, wm[2]))); n('ShaderNodeOutputMaterial', None, i_0=n('ShaderNodeBsdfTransparent', i_0=col))
        ob = obj('clouds', mesh('clouds', [(sx - R, sy - R, HC), (sx + R, sy - R, HC), (sx + R, sy + R, HC), (sx - R, sy + R, HC)], [0, 4], [0, 1, 2, 3], m)); ob.visible_camera = ob.visible_diffuse = ob.visible_glossy = ob.visible_transmission = ob.visible_volume_scatter = False
SCH = None
def sharp(n_, r_, mp, out, air=None):                                                      # the ground of the scheme (r_: from, to north; from, to east), painted new by plan_paint.py, mp metres a dot. Without r_: takes the old one away
    global SCH; import cv2; from plan_paint import Scheme; old = bpy.data.objects.get('sharp')
    if old: me = old.data; m = me.materials[0]; bpy.data.objects.remove(old); bpy.data.meshes.remove(me); bpy.data.materials.remove(m); [bpy.data.images.remove(i) for i in list(bpy.data.images) if i.name.startswith('sharp')]
    if not r_: return
    xa, xb, za, zb = r_; f = f"{out}/sharp-{n_}.png"; age = os.path.getmtime
    if os.path.exists(f) and age(f) > max(map(age, (LAND + '/scheme.npz', HERE + '/plan_paint.py', opt('views', HERE + '/views.json')))): low = cv2.imread(f, -1)[..., 3].min() / 255      # another part of the same large picture has painted it
    else: SCH = SCH or Scheme(LAND); a, al = (SCH.paint_large if air else SCH.paint)(xa, xb, za, zb, int((xb - xa) * M / mp), air); low = al.min(); cv2.imwrite(f, np.dstack([a[..., ::-1], (al * 255).astype(np.uint8)]), [cv2.IMWRITE_PNG_COMPRESSION, 1])
    m, n = mat('sharp'); im_ = img(f); im_.name = 'sharp'; im_.alpha_mode = 'CHANNEL_PACKED'; t = n('ShaderNodeTexImage', None, image=im_, i_0=n('ShaderNodeUVMap'), interpolation='Cubic', extension='EXTEND'); pos = n('ShaderNodeNewGeometry')
    g = [n('ShaderNodeTexNoise', i_Vector=pos, i_Scale=s, i_Detail=2.) for s in (4.2, .55, .09)]; h_ = n.math('ADD', n.math('MULTIPLY', g[0], .16), n.math('ADD', n.math('MULTIPLY', g[1], .30), n.math('MULTIPLY', g[2], 1.2)))
    soft = n('ShaderNodeSeparateColor', None, mode='HSV', i_0=t.outputs[0]).outputs[1]      # asphalt, kerbs and paths are grey (little colour): they are smooth, only grass and earth are rough
    dif = n('ShaderNodeBsdfDiffuse', i_0=t.outputs[0], i_1=.6, i_2=n('ShaderNodeBump', i_Strength=n.ramp(soft, .22, .40, .05, .55), i_Distance=1., i_Height=h_)); n('ShaderNodeOutputMaterial', None, i_0=dif if low > .99 else n('ShaderNodeMixShader', i_0=t.outputs[1], i_1=n('ShaderNodeBsdfTransparent'), i_2=dif))
    z = -.006 * M + .05; me = mesh('sharp', [(xa * M, -zb * M, z), (xb * M, -zb * M, z), (xb * M, -za * M, z), (xa * M, -za * M, z)], [0, 4], [0, 1, 2, 3], m); me.uv_layers.new(name='UVMap').data.foreach_set('uv', np.float32([0, 0, 1, 0, 1, 1, 0, 1])); obj('sharp', me); return f
def thin():                                                                       # from near a lamp post is thin and has two arms (the thick ones are for a view from far away)
    q = bpy.data.collections['posts'].objects[0]; q.data = boxes('post-thin', [(-.011, .011, -.011, .011, 0, .985), (-.005, .005, -.16, .16, .972, .982), (-.018, .018, .10, .17, .966, .982), (-.018, .018, -.17, -.10, .966, .982)], q.data.materials[0])
def shoot(name, out):
    if SKY: c.type = 'PANO'; c.panorama_type = 'EQUIRECTANGULAR'; co.rotation_euler = (math.pi / 2, 0, -math.pi / 2); rx, ry = W, W // 2      # the middle of the picture looks north (+X), west is on the left
    elif name in V['ortho']:                                                        # the ground from straight above, with light and shadows, for the live scene
        xa, xb, za, zb = V['ortho'][name]; c.type = 'ORTHO'; c.sensor_fit = 'HORIZONTAL'; c.ortho_scale = (xb - xa) * M; co.location = ((xa + xb) / 2 * M, -(za + zb) / 2 * M, 12000); co.rotation_euler = (0, 0, 0); c.clip_start, c.clip_end = 10, 20000; rx, ry = W, round(W * (zb - za) / (xb - xa))
    elif 'round' in V['views'].get(name, {}):                                       # all around from one point in the air (the page shows it on the inside of a ball: src/around.js)
        v = V['views'][name]; p, (lo, hi), g = v['pos'], v['round'], v.get('sharp', 0); c.type = 'PANO'; c.panorama_type = 'EQUIRECTANGULAR'; c.latitude_min, c.latitude_max, c.longitude_min, c.longitude_max = h(lo), h(hi), -math.pi, math.pi
        co.location = (p[0] * M, -p[2] * M, p[1] * M); co.rotation_euler = (math.pi / 2, 0, -math.pi / 2); c.clip_start, c.clip_end = 1, 90000; rx, ry = W, round(W * (hi - lo) / 360); f = g and sharp(name, [p[0] - g, p[0] + g, p[2] - g, p[2] + g], .15, os.path.dirname(out) or '.', (p[0], p[2], g))
        import life; life.add(globals(), LAND, v, f)                                # cars and people on the roads (one view for each start)
        thin()
    else:
        v = V['views'][name]; p, q = np.array(v['pos'], float), np.array(v['look'], float); C_ = lambda a: Vector((a[0] * M, -a[2] * M, a[1] * M)); co.location = C_(p); co.rotation_euler = (C_(q) - C_(p)).to_track_quat('-Z', 'Y').to_euler()
        c.type = 'PERSP'; c.sensor_fit = 'VERTICAL'; c.angle = 2 * math.atan(v['ty']); c.clip_start, c.clip_end = 1, 90000; tall = v['ty'] > v['tx']; rx, ry = (round(W * .46), round(W * .46 * v['ty'] / v['tx'])) if tall and '--px' not in sys.argv else (W, round(W * v['ty'] / v['tx']))
    sc.render.resolution_x, sc.render.resolution_y, sc.render.resolution_percentage = rx, ry, 100; b = opt('border')
    if b: x0, x1, y0, y1 = map(float, b.split(',')); sc.render.use_border = True; sc.render.use_crop_to_border = True; sc.render.border_min_x, sc.render.border_max_x, sc.render.border_min_y, sc.render.border_max_y = x0, x1, y0, y1
    sc.render.filepath = out; t = time.time(); bpy.ops.render.render(write_still=True); say('done', out, rx, ry, cy.samples, 'spp', round(time.time() - t), 's')
def plan():                                                                       # pieces of the land from straight above. sharp: the ground of the scheme is painted new, 0.2 m a dot (plan_paint.py)
    thin(); world(V['states'][opt('state', 'plan')]); c.type = 'ORTHO'; c.sensor_fit = 'HORIZONTAL'; c.clip_start, c.clip_end = 10, 20000; co.rotation_euler = (0, 0, 0); os.makedirs(OUT, exist_ok=True)
    for q in json.load(open(opt('pieces'))):
        out = f"{OUT}/{q['n']}.exr"; xa, xb, za, zb = q['r']
        if os.path.exists(out): continue
        f = sharp(q['n'], q['r'] if q.get('sharp') else None, q.get('mp', .2), OUT)
        c.ortho_scale = (xb - xa) * M; co.location = ((xa + xb) / 2 * M, -(za + zb) / 2 * M, 12000); sc.render.resolution_x, sc.render.resolution_y, sc.render.resolution_percentage = q['w'], q['h'], 100
        sc.render.filepath = out + '.part.exr'; t_ = time.time(); bpy.ops.render.render(write_still=True); os.replace(out + '.part.exr', out); q.get('sharp') and os.remove(f); say('piece', q['n'], q['w'], q['h'], round(time.time() - t_), 's')
if MODE == 'plan': vl.use_pass_position = False; plan(); sys.exit()
for s_ in opt('state', 'gold').split(','):
    world(V['states'][s_])
    for v_ in (['sky'] if SKY else opt('view', 'hero-w').split(',')):
        if '--thin' in sys.argv or '--near' in sys.argv: thin()
        if '--near' in sys.argv: import near; near.add(globals(), LAND, V['views'][v_])           # small things close to the camera (near.py). It changes the open scene: one view for each start
        shoot(v_, OUT.replace('{view}', v_).replace('{state}', s_))
