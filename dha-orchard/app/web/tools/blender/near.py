#!/usr/bin/env python3
"""Small things on the land close to the camera, for the pictures of the main gate. Used by land_scene.py render ... --near.
The houses and roads stay where the open map has them. Added: edges and equipment on the roofs, sunshades, walls and yards
around the houses, poles, Park Road with its two carriageways and one green strip between them, parked cars, more kinds of
trees, dry grass on the open ground, seven wall colours and three window layouts, worn earth at the walls and on the ways.

  python3 near.py roads <dir with ov_segment.jsonl> <land dir>     -> <land dir>/roads.npz (one time: the road lines, in scene units)
Blender units are metres: X = north, Y = west, Z = up."""
import sys, os, json, math
import numpy as np, cv2
import shapely
from shapely.geometry import Polygon, LineString, Point, box as rect
from shapely import affinity
M = 337.3143

def roads(ov, land):
    A, B = complex(-0.043557612176473866, 0.9269817935156434), complex(8144021.7585954415, 3981780.464745613); PW, PH, U = 4367, 3575, 436.7
    wid = dict(motorway=30, trunk=26, primary=20, secondary=17, tertiary=11, residential=6.5, unclassified=7, living_street=5.5, service=4.5, track=3.5, path=1.8, footway=2.2); P, S, W, K = [], [0], [], []
    for l in open(ov + '/ov_segment.jsonl'):
        r = json.loads(l); c = r['g']['coordinates']
        if r.get('subtype') != 'road' or r.get('class') not in wid: continue
        park = 'Park Road' in json.dumps(r.get('names') or '')
        for q in ([c] if r['g']['type'] == 'LineString' else c):
            ll = np.asarray(q, float); m = np.radians(ll[:, 0]) * 6378137 + 1j * np.arcsinh(np.tan(np.radians(ll[:, 1]))) * 6378137; p = (m - B) / A
            P.append(np.stack([(p.real - PW / 2) / U, (-p.imag - PH / 2) / U], 1)); S.append(S[-1] + len(ll)); W.append(wid[r['class']]); K.append(park)
    np.savez_compressed(land + '/roads.npz', pts=np.vstack(P), start=np.array(S), w=np.float32(W), park=np.array(K)); print('roads', len(W), 'Park Road', sum(K))

# ------------------------------------------------------------------------------------------------ one mesh from many four-sided faces with a colour each
class Build:
    def __init__(s): s.v, s.c, s.m = [], [], []
    def quads(s, v, col, mat=0):                                                  # v: (n,4,3)
        v = np.asarray(v, np.float32).reshape(-1, 4, 3)
        if len(v): s.v.append(v); s.c.append(np.broadcast_to(np.asarray(col, np.float32), (len(v), 3)).copy()); s.m.append(np.full(len(v), mat, np.int32))
    def ring(s, a, za, b, zb, col, mat=0):                                        # faces between two rings with the same number of points
        a, b = np.asarray(a), np.asarray(b); a1, b1 = np.roll(a, -1, 0), np.roll(b, -1, 0); k = lambda p, z: np.column_stack([p, np.full(len(p), z)])
        s.quads(np.stack([k(a, za), k(a1, za), k(b1, zb), k(b, zb)], 1), col, mat)
    def prism(s, p, z0, z1, col, top=None, mat=0):                                # a wall around a ring, and its top (rings with 4 or 8 points)
        p = np.asarray(p); s.ring(p, z0, p, z1, col, mat); t = np.column_stack([p, np.full(len(p), z1)]); top = col if top is None else top
        if len(p) == 4: s.quads(t[None], top, mat)
        else: s.quads(np.stack([t[[0, 1, 2, 3]], t[[0, 3, 4, 7]], t[[4, 5, 6, 7]]]), top, mat)
    def box(s, c, u, a, b, z0, z1, col, top=None, mat=0): s.prism(corners(c, u, a, b), z0, z1, col, top, mat)
    def make(s, G, name, mats):
        v = np.concatenate(s.v); n = len(v); me = G['mesh'](name, v.reshape(-1, 3), np.arange(0, 4 * n + 1, 4), np.arange(4 * n), mats)
        c = np.concatenate(s.c); me.attributes.new('col', 'FLOAT_COLOR', 'CORNER').data.foreach_set('color', np.repeat(np.column_stack([c, np.ones(n)]), 4, 0).astype(np.float32).ravel())
        me.polygons.foreach_set('material_index', np.concatenate(s.m)); G['obj'](name, me); return n
def corners(c, u, a, b): c, u = np.asarray(c, float), np.asarray(u, float); g = np.array([-u[1], u[0]]); return np.array([c - u * a - g * b, c + u * a - g * b, c + u * a + g * b, c - u * a + g * b])
def ccw(p): return p if np.sum(p[:, 0] * np.roll(p[:, 1], -1) - np.roll(p[:, 0], -1) * p[:, 1]) > 0 else p[::-1]
def clean(p):                                                                    # without points that lie on each other or on a straight line
    p = p[np.hypot(*(p - np.roll(p, 1, 0)).T) > .25]
    while len(p) > 4:
        a, b = p - np.roll(p, 1, 0), np.roll(p, -1, 0) - p; t = np.abs(a[:, 0] * b[:, 1] - a[:, 1] * b[:, 0]) / (np.hypot(*a.T) * np.hypot(*b.T) + 1e-9); i = int(np.argmin(t))
        if t[i] > .02: break
        p = np.delete(p, i, 0)
    return ccw(p)
def offset(p, d):                                                                # the ring moved outwards by d (counter-clockwise ring)
    q = np.roll(p, -1, 0) - p; t = q / (np.hypot(*q.T)[:, None] + 1e-9); n = np.stack([t[:, 1], -t[:, 0]], 1); m = np.roll(n, 1, 0); return p + d * (m + n) / np.maximum(1 + (m * n).sum(1), .45)[:, None]
def axis(p):                                                                     # the direction of the longest side
    q = np.roll(p, -1, 0) - p; i = int(np.argmax(np.hypot(*q.T))); return q[i] / np.hypot(*q[i])
def smooth(p, step):                                                             # a soft line through the points, a point every `step` metres
    d = np.concatenate([[0], np.cumsum(np.hypot(*np.diff(p, axis=0).T))]); s = np.linspace(0, d[-1], max(3, int(d[-1] / step) + 1)); q = np.stack([np.interp(s, d, p[:, k]) for k in (0, 1)], 1); k = min(int(26 / step) | 1, len(q) // 2 * 2 - 1)
    if k >= 3: w = np.hanning(k + 2)[1:-1]; w /= w.sum(); e = k // 2; pad = np.vstack([2 * q[0] - q[e:0:-1], q, 2 * q[-1] - q[-2:-e - 2:-1]]); q = np.stack([np.convolve(pad[:, k_], w, 'valid') for k_ in (0, 1)], 1)
    return q
def normals(q): t = np.gradient(q, axis=0); t /= np.hypot(*t.T)[:, None] + 1e-9; return t, np.stack([-t[:, 1], t[:, 0]], 1)     # the way it goes, and its left side

# ------------------------------------------------------------------------------------------------ materials
def paint(G, name, rough=.85, grain=.22):
    m, n = G['mat'](name); c = n('ShaderNodeAttribute', attribute_name='col'); pos = n('ShaderNodeNewGeometry'); a = n('ShaderNodeTexNoise', i_Vector=pos, i_Scale=.7, i_Detail=5., i_Roughness=.65); v = n.ramp(a, .25, .75, 1 - grain, 1 + grain)
    c = n.mix(1., c, n('ShaderNodeCombineColor', i_0=v, i_1=v, i_2=v), 'MULTIPLY'); n('ShaderNodeOutputMaterial', None, i_0=n('ShaderNodeBsdfPrincipled', i_Base_Color=c, i_Roughness=rough)); return m
def glass(G):                                                                    # solar panels: dark blue glass with thin light lines between the cells
    m, n = G['mat']('solar'); n('ShaderNodeOutputMaterial', None, i_0=n('ShaderNodeBsdfPrincipled', i_Base_Color=(.012, .020, .050, 1), i_Roughness=.16, i_Coat_Weight=.5)); return m
def blades(G, name, seed, dry):                                                  # a tuft of grass, height 1
    r = np.random.default_rng(seed); V, F, tone = [], [], []
    for _ in range(15):
        a = r.uniform(0, 6.28); d = np.array([math.cos(a), math.sin(a), 0]); w = np.array([-d[1], d[0], 0]) * r.uniform(.05, .10); b = d * r.uniform(.0, .30); t = b + d * r.uniform(.15, .55) + np.array([0, 0, r.uniform(.55, 1.)]); i = len(V); V += [b - w, b + w, t + w * .3, t - w * .3]; F.append((i, i + 1, i + 2, i + 3)); tone.append(r.uniform(.2, 1))
    m = G['leaf_mat'](name, *(((.150, .118, .055, 1), (.265, .215, .110, 1)) if dry else ((.070, .080, .028, 1), (.135, .140, .050, 1)))); F = np.array(F); me = G['mesh'](name, np.array(V), np.arange(0, 4 * len(F) + 1, 4), F.ravel(), m); me.attributes.new('tone', 'FLOAT', 'FACE').data.foreach_set('value', np.float32(tone)); return me
def tree(G, name, kind, seed, leaf, bark):                                       # more forms of trees, height 1: tall and thin (eucalyptus), wide and flat (kikar, shisham), a loose crown on several stems
    r = np.random.default_rng(seed); V, F, tone, mi = [], [], [], []
    def stem(p0, p1, r0, r1, k=5):
        d = p1 - p0; a = np.cross(d, [.3, .9, .1]); a /= np.linalg.norm(a) + 1e-9; b = np.cross(d, a); b /= np.linalg.norm(b) + 1e-9; i = len(V)
        for p, q in ((p0, r0), (p1, r1)):
            for j in range(k): t = 2 * math.pi * j / k; V.append(p + (a * math.cos(t) + b * math.sin(t)) * q)
        for j in range(k): F.append((i + j, i + (j + 1) % k, i + k + (j + 1) % k, i + k + j)); tone.append(.5); mi.append(1)
    def tuft(c, s, n, leafsize):                                                # a cloud of leaf patches; s: its size along x, y, z
        for _ in range(n):
            d = r.normal(size=3); d /= np.linalg.norm(d); p = c + d * s * r.uniform(.45, 1.05); q = d + r.normal(size=3) * .8; q /= np.linalg.norm(q); a = np.cross(q, r.normal(size=3)); a /= np.linalg.norm(a) + 1e-9; b = np.cross(q, a); w = leafsize * r.uniform(.7, 1.3); i = len(V)
            V.extend([p - a * w - b * w * .7, p + a * w - b * w * .7, p + a * w * .7 + b * w * .7, p - a * w * .7 + b * w * .7]); F.append((i, i + 1, i + 2, i + 3)); tone.append(float(np.clip(.35 + .5 * d[2] + r.normal() * .22, 0, 1))); mi.append(0)
    if kind == 'tall':
        lean = r.normal(0, .035, 2); top = np.array([*lean, .93]); stem(np.zeros(3), top * [.5, .5, .55], .013, .009); stem(top * [.5, .5, .55], top, .009, .003)
        for j in range(17):
            z = r.uniform(.34, .97); a = r.uniform(0, 6.28); w = .115 * math.sin(math.pi * min(1, (z - .24) / .76)) ** .6 * r.uniform(.45, 1.15); c = np.array([math.cos(a) * w, math.sin(a) * w, z]) + np.array([*lean, 0]) * z; stem(np.array([*(lean * z * .8), z - .07]), c, .004, .002, 3); tuft(c, np.array([.052, .052, .070]) * r.uniform(.8, 1.25), 62, .0125)
    elif kind == 'wide':
        for j in range(3): a = 2.1 * j + r.uniform(-.4, .4); stem(np.zeros(3), np.array([math.cos(a) * .17, math.sin(a) * .17, .52]), .020, .011)
        for j in range(24):
            a = r.uniform(0, 6.28); w = math.sqrt(r.random()) * .62; c = np.array([math.cos(a) * w, math.sin(a) * w, .80 - .26 * w * w + r.normal() * .05]); r.random() < .5 and stem(np.array([c[0] * .3, c[1] * .3, .50]), c - [0, 0, .04], .008, .003, 3); tuft(c, np.array([.155, .155, .075]) * r.uniform(.7, 1.2), 82, .021)
    else:
        for j in range(4): a = 1.6 * j + r.uniform(-.5, .5); w = r.uniform(.08, .22); stem(np.zeros(3), np.array([math.cos(a) * w, math.sin(a) * w, .55]), .017, .008)
        for j in range(22):
            z = r.uniform(.36, .95); a = r.uniform(0, 6.28); w = r.uniform(.05, .34) * math.sin(math.pi * (z - .16) / .92); c = np.array([math.cos(a) * w, math.sin(a) * w, z]); r.random() < .6 and stem(np.array([c[0] * .4, c[1] * .4, z - .16]), c, .007, .003, 3); tuft(c, np.array([.105, .105, .085]) * r.uniform(.6, 1.25), 84, .018)
    F = np.array(F); me = G['mesh'](name, np.array(V), np.arange(0, 4 * len(F) + 1, 4), F.ravel(), [leaf, bark]); me.polygons.foreach_set('material_index', np.array(mi, np.int32)); me.attributes.new('tone', 'FLOAT', 'FACE').data.foreach_set('value', np.float32(tone)); return me

WALLS = np.float32([(.64, .615, .56), (.53, .445, .325), (.43, .365, .27), (.335, .32, .29), (.33, .135, .080), (.34, .43, .325), (.56, .365, .265)])    # white, cream, sand, bare cement, brick, pale green, pale red
def dress(me, lab, box_, skin, wide):                                            # the near houses get their own wall colour, and one of three window layouts. lab: the number of the house on every dot of the map; skin, wide: colour and window width for each number
    n, L = len(me.polygons), len(me.loops); get = lambda d, k, m, t=np.float32: (d.foreach_get(k, (a := np.empty(m, t))), a)[1]
    c, nr, ls, lt = get(me.polygons, 'center', n * 3).reshape(-1, 3), get(me.polygons, 'normal', n * 3).reshape(-1, 3), get(me.polygons, 'loop_start', n, np.int32), get(me.polygons, 'loop_total', n, np.int32); col, uv = get(me.attributes['col'].data, 'color', L * 4).reshape(-1, 4), get(me.uv_layers[0].data, 'uv', L * 2).reshape(-1, 2)
    x0, y0, st = box_; q = c[:, :2] - nr[:, :2] * .45; u, v = np.floor((q[:, 0] - x0) / st).astype(int), np.floor((q[:, 1] - y0) / st).astype(int); ok = (u >= 0) & (v >= 0) & (u < lab.shape[1]) & (v < lab.shape[0]); i = np.zeros(n, int); i[ok] = lab[v[ok], u[ok]]
    f = col[ls]; wall = (f[:, 3] < .5) & (i > 0); k = np.maximum(np.bincount(i[wall], minlength=len(skin)), 1); old = np.stack([np.bincount(i[wall], f[wall, j], len(skin)) / k for j in range(3)], 1); edge = (i > 0) & (f[:, 3] >= .5) & (np.abs(f[:, :3] / (old[i] * 1.12 + 1e-6) - 1).max(1) < .04)
    new = np.where(edge[:, None], 1.12, 1.) * skin[i]; on = np.repeat(wall | edge, lt); col[on, :3] = np.repeat(new, lt, 0)[on]; on = np.repeat(wall, lt); uv[on, 0] *= np.repeat(wide[i], lt)[on]
    me.attributes['col'].data.foreach_set('color', col.astype(np.float32).ravel()); me.uv_layers[0].data.foreach_set('uv', uv.astype(np.float32).ravel()); me.update(); return int(wall.sum())

# ------------------------------------------------------------------------------------------------ the whole step
def add(G, LAND, view, far=760.):
    import bpy
    say, rng = G['say'], np.random.default_rng(29); cam, look = np.array(view['pos'], float), np.array(view['look'], float); C = np.array([cam[0], -cam[2]]) * M; ax = np.array([look[0] - cam[0], -(look[2] - cam[2])]); ax /= np.hypot(*ax); wide = view['tx'] * 1.12 + .06
    def seen(p, more=0.): d = np.asarray(p) - C; f = d @ ax; s = np.abs(d @ np.array([-ax[1], ax[0]])); return (f > 90 - more) & (f < far + more) & (s < f * wide + 45 + more)      # in the picture, with a margin for shadows
    load = lambda f: dict(np.load(f'{LAND}/{f}.npz')); H = {k: (t['h'].astype(np.float32), t['r']) for k, t in ((k, load('terrain-' + k)) for k in ('core', 'near'))}     # dict: every array is read once
    def ground(p):                                                               # height of the land at points in metres
        p = np.atleast_2d(np.asarray(p, float)); x, z = p[:, 0] / M, -p[:, 1] / M; out = None
        for k in ('near', 'core'):
            h, (xa, xb, za, zb) = H[k]; u, v = (x - xa) / (xb - xa) * (h.shape[1] - 1), (z - za) / (zb - za) * (h.shape[0] - 1); u, v = np.clip(u, 0, h.shape[1] - 1.001), np.clip(v, 0, h.shape[0] - 1.001); i, j = u.astype(int), v.astype(int); fu, fv = u - i, v - j
            q = (h[j, i] * (1 - fu) + h[j, i + 1] * fu) * (1 - fv) + (h[j + 1, i] * (1 - fu) + h[j + 1, i + 1] * fu) * fv
            out = q if out is None else np.where((x > xa) & (x < xb) & (z > za) & (z < zb), q, out)
        return out * M
    # --- a map of what stands where, half a metre a dot
    st = .5; o = C + ax * (far * .5); half = far * .5 + 90; x0, y0 = o - half; n = int(2 * half / st); px = lambda p: np.round((np.asarray(p) - (x0, y0)) / st * 8).astype(np.int32)
    gx, gy = np.meshgrid(x0 + (np.arange(n) + .5) * st, y0 + (np.arange(n) + .5) * st); at = lambda m, p: m[np.clip(((np.asarray(p)[..., 1] - y0) / st).astype(int), 0, n - 1), np.clip(((np.asarray(p)[..., 0] - x0) / st).astype(int), 0, n - 1)]
    def lay(img, k, inter=cv2.INTER_LINEAR): _, (xa, xb, za, zb) = H[k]; w = img.shape[1]; return cv2.remap(img, ((gx / M - xa) / (xb - xa) * w - .5).astype(np.float32), ((-gy / M - za) / (zb - za) * img.shape[0] - .5).astype(np.float32), inter, borderMode=cv2.BORDER_REPLICATE)
    wet = lay(cv2.imread(LAND + '/wet-core.png', 0), 'core') > 40; alb = lay(cv2.imread(LAND + '/alb-core.png'), 'core').astype(np.float32); lawn = (alb[..., 1] > alb[..., 2] * 1.06) & (alb[..., 1] > alb[..., 0] * 1.25)
    q = load('scheme'); on_ = lambda a: cv2.remap(a.astype(np.uint8), (gx / M * 436.7 + 4367 / 2).astype(np.float32), (-gy / M * 436.7 + 3575 / 2).astype(np.float32), cv2.INTER_NEAREST); scheme = on_(q['inside']) > 0
    q = on_(q['use']); field = cv2.erode(((q == 4) | (q == 5)).astype(np.uint8), np.ones((3, 3), np.uint8)) > 0      # the open land of the scheme (the commercial area, places for public buildings): a meadow until somebody builds there
    R = load('roads'); S = R['start']; road, side_, many = (np.zeros((n, n), np.uint8) for _ in range(3)); lines = []
    for i in range(len(S) - 1):
        p = R['pts'][S[i]:S[i + 1]]; p = np.column_stack([p[:, 0], -p[:, 1]]) * M
        if p[:, 0].max() < x0 or p[:, 0].min() > x0 + 2 * half or p[:, 1].max() < y0 or p[:, 1].min() > y0 + 2 * half: continue
        w = float(R['w'][i]); lines.append((w, bool(R['park'][i]), p)); cv2.polylines(road, [px(p)], False, 255, max(1, int((w + 2.6) / st)), cv2.LINE_8, 3)
        if w > 3.6: one = np.zeros((n, n), np.uint8); cv2.polylines(one, [px(p)], False, 1, max(1, int((12 if R['park'][i] else w) / st)), cv2.LINE_8, 3); many += one; side_ |= one * (not R['park'][i])
    B = load('buildings'); BP, BS = B['pts'], B['start']; ids = np.flatnonzero((B['ds'] > .012) & seen(np.column_stack([B['c'][:, 0], -B['c'][:, 1]]) * M, 60)); house = np.zeros((n, n), np.uint8); foot = {}; lab = np.zeros((n, n), np.float32); skin, wide_ = [(0, 0, 0)], [1.]; coat = {}; r2 = np.random.default_rng(57)
    for i in ids:
        p = BP[BS[i]:BS[i + 1]].astype(np.float64) * M; p = clean(np.column_stack([p[:, 0], -p[:, 1]]))
        if len(p) < 3: continue
        foot[i] = p; cv2.fillPoly(house, [px(p)], 255, cv2.LINE_8, 3); cv2.fillPoly(lab, [px(p)], float(len(skin)), cv2.LINE_8, 3); large = Polygon(p).area > 480
        coat[i] = WALLS[r2.choice(7, p=(.36, .24, .14, .20, 0, .06, 0) if large else (.23, .17, .11, .15, .17, .09, .08))] * r2.uniform(.86, 1.08); skin.append(coat[i]); wide_.append(float(r2.choice((1., .62, 1.3), p=(.45, .35, .20))))
    say('near: walls', dress(bpy.data.objects['buildings'].data, lab.astype(np.int32), (x0, y0, st), np.float32(skin), np.float32(wide_)))
    gate = np.array([-3.862, 3.898]) * M; no = (road > 0) | wet | scheme | (np.hypot(gx - gate[0], gy - gate[1]) < 62)
    say('near: houses', len(foot), 'roads', len(lines)); D = Build(); mats = [paint(G, 'near-paint'), glass(G), paint(G, 'near-metal', .45, .08)]
    conc = np.array([.40, .37, .315])

    # --- the houses: sunshades and floor lines on the walls, edges and equipment on the roofs
    def panels(c, u, rows, cols, z, tilt=.33):                                   # solar panels on a frame; u: along the row; they look south
        s = np.array([-u[1], u[0]]); s = s if s[0] < 0 else -s; L, Dp = cols * 1.13, 2 * 2.28
        for r_ in range(rows):
            m = c - s * (r_ - (rows - 1) / 2) * (Dp + 1.5); a, b = m - u * L / 2, m + u * L / 2; dz = Dp / 2 * math.sin(tilt); dy = s * Dp / 2 * math.cos(tilt); lo, hi = z + .5, z + .5 + 2 * dz
            q = [[*(a + dy), lo], [*(b + dy), lo], [*(b - dy), hi], [*(a - dy), hi]]; q = q if np.cross(np.subtract(q[1], q[0]), np.subtract(q[3], q[0]))[2] > 0 else q[::-1]; D.quads([q], (.012, .02, .05), 1)
            for t in np.linspace(0, 1, cols // 2 + 1): g = a + (b - a) * t; e = u * .035; D.quads([[[*(g + dy - e), lo + .03], [*(g + dy + e), lo + .03], [*(g - dy + e), hi + .03], [*(g - dy - e), hi + .03]]], (.42, .43, .44), 2)
            g0, g1 = a - u * .0, b; D.quads([[[*(g0 - dy * .99), z], [*(g1 - dy * .99), z], [*(g1 - dy * .99), z + .45], [*(g0 - dy * .99), z + .45]]], (.30, .30, .30), 2)
    for i, p in foot.items():
        z = float(B['y'][i]) * M; h = float(B['h'][i]); area = Polygon(p).area if len(p) > 2 else 0; u = axis(p); c = p.mean(0); r = rng.random(); tone = rng.uniform(.82, 1.12); rng.uniform(size=2); wall = coat[i] * rng.uniform(.94, 1.04); far_ = np.hypot(*(c - C)) > 560; storeys = int(h // 3.25); q0 = offset(p, .02)
        if not far_: q = offset(p, .05); D.ring(q, z - 1.2, q, z + rng.uniform(.35, .8), wall * (.50, .47, .43)); q = offset(p, .9); D.ring(q, z - .3, p, z + .10, (.135, .112, .086))      # a dark foot of the walls, and trodden earth against them
        if storeys and not far_:
            for k in range(storeys + 1):
                if r < .62 and 3.25 * k + 2.9 < h + .4: q = offset(p, .55 if r < .4 else .38); a, b = z + 3.25 * k + 2.58, z + 3.25 * k + 2.72; D.ring(q, a, q, b, wall * 1.12); D.ring(q, b, q0, b, wall * 1.16); D.ring(q0, a, q, a, wall * .9)
                if (r > .30) and k and 3.25 * k + .2 < h: q = offset(p, .14); a, b = z + 3.25 * k - .16, z + 3.25 * k + .14; D.ring(q, a, q, b, wall * 1.05); D.ring(q, b, q0, b, wall * 1.1)
        poly = Polygon(p); poly = poly if poly.is_valid else poly.buffer(0); top = z + h; big = area > 480
        if len(BP[BS[i]:BS[i + 1]]) > 14:                                        # these had one flat roof without an edge
            q = offset(p, -.32); D.ring(p, top - .02, p, top + .95, wall * 1.02); D.ring(p, top + .95, q, top + .95, wall * 1.2); D.ring(q, top + .95, q, top, wall * .9)
        inner = poly.buffer(-(2.2 if big else 1.0)); used = []
        if inner.is_empty: continue
        xs = np.asarray(inner.bounds); g = np.array([-u[1], u[0]])
        def spot(a, b, tries=24):                                                # a free place on the roof for a thing of the size 2a x 2b
            for _ in range(tries):
                t = np.array([rng.uniform(xs[0], xs[2]), rng.uniform(xs[1], xs[3])]); f = Polygon(corners(t, u, a, b))
                if inner.contains(f) and not any(f.intersects(e) for e in used): used.append(f.buffer(.5)); return t
        if big:
            e = Polygon(p).minimum_rotated_rectangle; e = np.array(e.exterior.coords)[:4]; L = max(np.hypot(*(e[1] - e[0])), np.hypot(*(e[2] - e[1])))
            for d_, step, along in ((g, 7.6, u), (u, 9.4, g)):                   # joints of the roof slabs
                for t in np.arange(-L, L, step):
                    cut = LineString([c + d_ * t - along * L * 1.2, c + d_ * t + along * L * 1.2]).intersection(poly.buffer(-.5))
                    for ln in getattr(cut, 'geoms', [cut]):
                        if ln.is_empty or ln.length < 1: continue
                        a, b = np.array(ln.coords[0]), np.array(ln.coords[-1]); w = d_ * .13; D.quads([[[*(a - w), top + .02], [*(b - w), top + .02], [*(b + w), top + .02], [*(a + w), top + .02]]], conc * .42)
            for _ in range(int(area / 95)):                                      # places where the roof was mended
                a, b = rng.uniform(1.2, 5.5, 2); t = np.array([rng.uniform(xs[0], xs[2]), rng.uniform(xs[1], xs[3])]); f = corners(t, u, a, b)
                if inner.contains(Polygon(f)): D.quads([np.column_stack([f, np.full(4, top + .012 + rng.random() * .006)])], (conc * .80 + rng.normal(0, .012, 3)) * rng.uniform(.62, 1.12))
            for _ in range(1 + int(area / 900)):                                 # stairs to the roof
                t = spot(2.4, 1.7)
                if t is not None: D.box(t, u, 2.4, 1.7, top, top + 2.7, wall, conc * .85); D.box(t, u, 2.65, 1.95, top + 2.7, top + 2.86, wall * 1.15)
            if rng.random() < .72:
                for _ in range(1 + int(area / 700)):                             # a field of solar panels
                    along = u if abs(u[0]) < abs(g[0]) else g; rows, cols = int(rng.integers(2, 4)), int(rng.integers(8, 17)); a, b = cols * .60, rows * 3.05
                    t = spot(*((a, b) if along is u else (b, a)), 60)
                    if t is not None: panels(t, along, rows, cols, top)
            for _ in range(1 + int(area / 600)):                                 # air conditioning, in rows
                m_ = int(rng.integers(3, 7)); t = spot(m_ * 1.45, 1.1)
                if t is not None:
                    for j in range(m_): D.box(t + u * (j - (m_ - 1) / 2) * 2.6, u, .95, .75, top + .15, top + 1.45, np.array([.52, .53, .53]) * rng.uniform(.8, 1.1), np.array([.30, .31, .32]), 2)
            t = spot(9., .5)
            if t is not None: D.box(t, u, 9., .4, top + .3, top + 1.0, (.50, .51, .51), None, 2)
            tanks = 2 + int(area / 800)
        else:
            if area > 60 and rng.random() < .42 and h > 3:
                along = u if abs(u[0]) < abs(g[0]) else g; cols = int(rng.integers(4, 9)); t = spot(*((cols * .6, 2.3) if along is u else (2.3, cols * .6)), 40)
                if t is not None: panels(t, along, 1, cols, top + rng.uniform(.3, 1.2))
            if h > 3 and rng.random() < .7:
                t = spot(.5, .5); t is not None and D.box(t, u, .5, .35, top, top + .8, (.52, .52, .50), None, 2)
            tanks = int(rng.integers(0, 3))
        for _ in range(tanks):
            t = spot(.8, .8)
            if t is not None: a = np.arange(8) * math.pi / 4; blue = rng.random() < .55; D.prism(t + .72 * np.stack([np.cos(a), np.sin(a)], 1), top + .55, top + 2.0, (.075, .15, .27) if blue else (.55, .55, .52), None, 2); D.box(t, u, .75, .75, top, top + .55, conc * .8)
    # --- walls, yards, lawns and parked cars around the houses that have room
    kept, yards, shrubs, cars_, trees_ = no | (cv2.dilate(house, np.ones((5, 5), np.uint8)) > 0), 0, [], [], []; order = sorted(foot, key=lambda i: np.hypot(*(foot[i].mean(0) - C))); used, turf = np.zeros((n, n), np.uint8), np.zeros((n, n), np.uint8); paths = [];      # turf: a yard on green ground keeps its grass
    roadlines = [LineString(p) for w, k, p in lines if w >= 3 and len(p) > 1]
    for i in order:
        p = foot[i]; area = Polygon(p).area; grass = bool(lawn[tuple(np.clip(((p.mean(0) - (x0, y0)) / st).astype(int), 0, n - 1)[::-1])]); wide2 = 1.5 if area > 460 else 1.
        if not 45 < area < (460 if grass else 1000): continue                    # the large buildings on lawns are a campus: no wall around each of them
        u = axis(p); g = np.array([-u[1], u[0]]); a = p @ u; b = p @ g; own = np.zeros((n, n), np.uint8); z = float(B['y'][i]) * M; best = None; gate_ = None
        for k in range(14):
            f = (1 - k / 15) * wide2; e = np.array([a.min() - rng.uniform(2, 11) * f - .8, a.max() + rng.uniform(2, 11) * f + .8, b.min() - rng.uniform(2, 14) * f - .8, b.max() + rng.uniform(2, 14) * f + .8]); q = np.array([u * e[j] + g * e[l] for j, l in ((0, 2), (1, 2), (1, 3), (0, 3))]); own[:] = 0; cv2.fillPoly(own, [px(q)], 255, cv2.LINE_8, 3); own2 = own > 0; m = own2.copy()
            hm = np.zeros((n, n), np.uint8); cv2.fillPoly(hm, [px(offset(p, 1.6))], 255, cv2.LINE_8, 3); bad = m & (hm == 0) & (kept | (used > 0))
            if bad.sum() < 6: best = (e, q, own2); break
        if best is None:                                                         # no room for a yard: a way from the house to the road
            if roadlines: l_ = min(roadlines, key=lambda l: l.distance(Point(*p.mean(0)))); g1 = np.array(l_.interpolate(l_.project(Point(*p.mean(0)))).coords[0]); paths.append((np.array([p.mean(0), g1]), 1.5))
            continue
        e, q, own2 = best; used[own2] = 1; yards += 1; turf[own2 & grass] = 1; q = ccw(q); wall = coat[i] * rng.uniform(.82, 1.) if rng.random() < .55 else conc * rng.uniform(.80, 1.18) * (1, .97, .90) if rng.random() < .6 else np.array([.30, .17, .11]) * rng.uniform(.8, 1.1); zz = ground(q); mid = q.mean(0); near_ = min(roadlines, key=lambda l: l.distance(Point(*mid))) if roadlines else None
        goal = np.array(near_.interpolate(near_.project(Point(*mid))).coords[0]) if near_ is not None else mid + u; side = int(np.argmin([np.hypot(*((q[j] + q[(j + 1) % 4]) / 2 - goal)) for j in range(4)]))
        for j in range(4):
            s0, s1 = q[j], q[(j + 1) % 4]; l = np.hypot(*(s1 - s0)); t = (s1 - s0) / l; parts = [(0, l)]
            if j == side and l > 7: m_ = l * rng.uniform(.3, .7); parts = [(0, m_ - 1.9), (m_ + 1.9, l)]; [D.box(s0 + t * v, t, .3, .3, zz[j] - .5, zz[j] + 2.6, wall * 1.1) for v in (m_ - 2.0, m_ + 2.0)]; D.box(s0 + t * (m_ - .95), t, .92, .04, zz[j] + .1, zz[j] + 2.1, (.07, .085, .09), None, 2); gate_ = s0 + t * m_, np.array([-t[1], t[0]])
            for a0, a1 in parts:
                if a1 - a0 > .4: D.box(s0 + t * (a0 + a1) / 2, t, (a1 - a0) / 2 + .12, .12, min(zz) - .8, zz[j] + 2.05, wall, wall * 1.2)
        inner = Polygon(q).buffer(-.3).difference(Polygon(p).buffer(.1)); style = rng.random(); gc = ground([mid])[0]; f = np.array(Polygon(q).buffer(-.12, join_style=2).exterior.coords)[:4]; base = np.array([.22, .185, .145]) if style < .35 else np.array([.31, .28, .235]) * rng.uniform(.75, 1.05)
        if grass:                                                                # paving around the house, and a drive from the gate
            r_ = offset(p, 1.7); zr = ground(r_) + .12; pv = np.array([.31, .285, .24]) * rng.uniform(.8, 1.05); k2 = np.roll(np.arange(len(p)), -1); D.quads(np.stack([np.column_stack([r_, zr]), np.column_stack([r_[k2], zr[k2]]), np.column_stack([p[k2], zr[k2]]), np.column_stack([p, zr])], 1), pv)
            if gate_ is not None: t = np.array(Polygon(p).exterior.interpolate(Polygon(p).exterior.project(Point(*gate_[0]))).coords[0]); v = t - gate_[0]; l = np.hypot(*v); l > 2.5 and D.quads([np.column_stack([c2, ground(c2) + .13]) for c2 in [corners(gate_[0] + v / 2, v / l, l / 2, 1.55)]], pv * .97)
        elif len(f) == 4: D.quads([np.column_stack([ccw(f), ground(f) + .10])], base)
        if style > .30 and not grass:                                            # a lawn on one side of the house
            for _ in range(8):
                a, b = rng.uniform(2.2, 6., 2); t = mid + u * rng.uniform(-14, 14) + g * rng.uniform(-14, 14); f = corners(t, u, a, b)
                if inner.contains(Polygon(f)): D.quads([np.column_stack([f, ground(f) + .16])], np.array([.060, .100, .026]) * rng.uniform(.8, 1.25)); shrubs += [f[j] + (t - f[j]) * .12 for j in range(4)]; break
        for _ in range(int(rng.integers(1, 5))):
            t = mid + u * rng.uniform(-15, 15) + g * rng.uniform(-15, 15)
            if inner.buffer(-.9).contains(Point(*t)): trees_.append((*t, rng.uniform(3.2, 8.5), 3))
        if gate_ is not None and near_ is not None: a = gate_[0] - gate_[1] * 1.5; paths.append((np.array([gate_[0], a, np.array(near_.interpolate(near_.project(Point(*a))).coords[0])]), 2.6))
        if side >= 0 and rng.random() < .6:
            t, d_ = gate_ if gate_ is not None else (mid, u); t = t + d_ * 5.
            if inner.buffer(-1.).contains(Point(*t)): cars_.append((*t, math.atan2(d_[1], d_[0])))
    say('near: yards', yards)

    # --- Park Road: two carriageways, one green strip between them, a footpath on each side
    park = [p for w, k, p in lines if k]; ways = []
    while park:                                                                  # pieces of one carriageway become one line, in the way the cars go
        l = park.pop(0); again = True
        while again:
            again = False
            for j, q in enumerate(park):
                if np.hypot(*(l[-1] - q[0])) < 1.5: l = np.vstack([l, q[1:]]); park.pop(j); again = True; break
                if np.hypot(*(l[0] - q[-1])) < 1.5: l = np.vstack([q[:-1], l]); park.pop(j); again = True; break
        ways.append(l)
    ways = sorted(ways, key=lambda l: -LineString(l).length)[:2]; say('near: carriageways', [round(LineString(l).length) for l in ways]); lanes = []; posts = []
    if len(ways) == 2:
        W2 = 4.9; other = [LineString(ways[1]), LineString(ways[0])]
        for w_, l in enumerate(ways):
            q = smooth(l, 4.); t, left = normals(q); keep = seen(q, 160); d = np.array([(np.array(other[w_].interpolate(other[w_].project(Point(*a))).coords[0]) - a) @ b for a, b in zip(q, left)]); inn = np.sign(np.median(d[keep])) if keep.any() else 1.; d = np.clip(np.abs(d), W2 * 2 + .6, 26)
            def strip(a, b, z, col, mat=0, on=None):                             # on: only at these points                             # a band along the road between a and b (metres to the inner side)
                a, b = np.broadcast_to(a, len(q)), np.broadcast_to(b, len(q)); P, Q = q + left * inn * a[:, None], q + left * inn * b[:, None]; zp, zq = ground(P) + z, ground(Q) + z; P, Q = np.column_stack([P, zp]), np.column_stack([Q, zq]); f = np.stack([P[:-1], P[1:], Q[1:], Q[:-1]], 1); f = f if inn > 0 else f[:, ::-1]; f = f[:, ::-1] if np.cross(f[len(f) // 2, 1] - f[len(f) // 2, 0], f[len(f) // 2, 3] - f[len(f) // 2, 0])[2] < 0 else f; ok = keep[:-1] & keep[1:]; ok = ok if on is None else ok & on[:-1] & on[1:]; D.quads(f[ok], col, mat)
            open_ = np.array([at(side_, q - left * inn * v) > 0 for v in (W2 + 1.5, W2 + 5.)]).any(0); e = q - left * inn * (W2 + 3) - gate; to = np.array([-.504, .864]); open_ |= (np.abs(e @ [to[1], -to[0]]) < 24) & (e @ to > 0) & (e @ to < 95); shut = ~open_       # a side road comes in here: no kerb and no footpath
            strip(-W2 - 9.5, d / 2 + .1, .10, (.215, .178, .132)); strip(-W2 - 9.6, -W2, .13, (.064, .064, .066), 0, open_); strip(-W2 - 3.4, -W2 - 1.4, .20, (.30, .265, .225), 0, shut); strip(-W2, W2, .16, (.050, .051, .055)); strip(-W2 - .32, -W2, .30, (.40, .385, .35), 0, shut); strip(W2, d / 2, .28, (.40, .385, .35)); strip(W2 + .35, d / 2 + .05, .34, (.066, .096, .028)); s_ = np.arange(len(q))
            strip(W2 - .44, W2 - .26, .18, (.62, .60, .52)); strip(-W2 + .26, -W2 + .44, .18, (.62, .60, .52), 0, shut)
            for v in (-W2 / 3, W2 / 3): strip(v - .08, v + .08, .18, (.62, .62, .60), 0, (s_ % 4 < 2))
            for v in (-3.25, 0., 3.25):
                k = 0.
                while k < len(q) - 2:
                    j = int(k); ok = keep[j]; ok and lanes.append((*(q[j] + left[j] * inn * v + rng.normal(0, .25, 2)), math.atan2(t[j][1], t[j][0]))); k += rng.uniform(7, 26) if v else rng.uniform(5, 20)
            if w_ == 0:
                for j in range(0, len(q), 9):
                    if keep[j]: posts.append((*(q[j] + left[j] * inn * d[j] / 2), 10.5, math.atan2(left[j][1], left[j][0])))
                for j in range(1, len(q) - 1):
                    if keep[j] and rng.random() < .75: shrubs.append(q[j] + left[j] * inn * (d[j] / 2 + rng.normal(0, .25)))
            for j in range(0, len(q), 3):                                        # trees behind the footpath
                a = q[j] - left[j] * inn * (W2 + rng.uniform(5.2, 8.5))
                if keep[j] and shut[j] and rng.random() < .55 and not at(scheme, a) and np.hypot(*(a - gate)) > 75 and not at(house > 0, a): trees_.append((*a, rng.uniform(5, 10), 1 if rng.random() < .45 else 0))
    # --- the smaller roads: asphalt with a clean edge, a low kerb where no other road comes in
    for i_, (w, k, p) in enumerate(sorted(lines, key=lambda l: l[0])):
        if k or w < 4 or len(p) < 2: continue
        q = smooth(p, 2.5); t, left = normals(q); on = seen(q, 120) & ~at(scheme, q); on = on[:-1] & on[1:]
        if not on.any(): continue
        def lane(a, b, z, col, ok): P, Q = q + left * a, q + left * b; P, Q = np.column_stack([P, ground(P) + z]), np.column_stack([Q, ground(Q) + z]); D.quads(np.stack([Q[:-1], P[:-1], P[1:], Q[1:]], 1)[ok], col)
        c_ = np.array([.080, .078, .076]) if w < 9 else np.array([.056, .056, .059]); lane(-w / 2 - 1.1, w / 2 + 1.1, .045, (.225, .188, .142), on); lane(-w / 2, w / 2, .075 + .0004 * i_, c_ * rng.uniform(.9, 1.15), on)
        for v in (-1, 1): e = q + left * v * (w / 2 + .45); ok = on & (at(many, e)[:-1] < 1) & (at(many, e)[1:] < 1); a, b = sorted((v * w / 2, v * (w / 2 + .24))); lane(a, b, .20, (.37, .355, .32), ok)
    # --- poles along the smaller roads
    for w, k, p in lines:
        if k or not 4 <= w <= 12 or len(p) < 2: continue
        q = smooth(p, 3.); t, left = normals(q)
        for j in range(4, len(q) - 2, 15):
            a = q[j] + left[j] * (w / 2 + 1.7)
            if seen(a) and not at(house > 0, a) and not at(wet, a) and not at(scheme, a) and not at(used > 0, a): D.box(a, t[j], .13, .13, ground([a])[0] - .4, ground([a])[0] + 9.2, conc * .95); g0 = ground([a])[0]; D.box(a, left[j], 1.0, .06, g0 + 8.6, g0 + 8.75, (.2, .2, .2)); D.box(a, left[j], .55, .06, g0 + 7.8, g0 + 7.95, (.2, .2, .2))
    for x, y, h, r_ in posts: u = np.array([math.cos(r_), math.sin(r_)]); g0 = ground([(x, y)])[0]; D.box((x, y), u, .11, .11, g0, g0 + h, (.34, .35, .35), None, 2); D.box((x, y), u, 2.6, .07, g0 + h - .12, g0 + h, (.34, .35, .35), None, 2); [D.box(np.array([x, y]) + u * v, u, .55, .16, g0 + h - .2, g0 + h - .05, (.55, .55, .55), None, 2) for v in (-2.4, 2.4)]
    faces = D.make(G, 'near', mats)

    # --- cars: the old ones on Park Road go away, the new ones drive in their lanes; others stand in the yards
    def points(name): me = bpy.data.objects[name].data; c_ = np.empty(len(me.vertices) * 3, np.float32); me.vertices.foreach_get('co', c_); return me, c_.reshape(-1, 3)
    if len(ways) == 2:
        me, c_ = points('cars'); band = np.zeros((n, n), np.uint8); [cv2.polylines(band, [px(l)], False, 255, int(19 / st), cv2.LINE_8, 3) for l in ways]; go = seen(c_[:, :2], 150) & (at(band, c_[:, :2]) > 0); c_[go, 2] = -400; me.vertices.foreach_set('co', c_.ravel()); me.update(); say('near: cars', int(go.sum()), 'out,', len(lanes), 'in,', len(cars_), 'in yards')
    X = np.array(lanes + cars_).reshape(-1, 3)
    if len(X): G['scatter']('cars-near', bpy.data.collections['cars'], np.column_stack([X[:, :2], ground(X[:, :2]) + .2]), np.full(len(X), 1.1), (np.r_[rng.random(len(lanes)) < .10, np.zeros(len(cars_), bool)]).astype(int), X[:, 2])
    # --- trees: near the camera the round ones get other forms
    bark = bpy.data.materials.get('bark') or G['flat_mat']('bark2', (.16, .13, .10), .9); lf = [bpy.data.materials[k] for k in ('leaf-a', 'leaf-b', 'leaf-c')]; pale = G['leaf_mat']('leaf-pale', (.070, .088, .040, 1), (.140, .155, .075, 1)); white = G['flat_mat']('bark-white', (.36, .33, .28), .8)
    K = G['protos']('trees-near', [tree(G, 'n0', 'loose', 71, lf[0], bark), tree(G, 'n1', 'tall', 72, pale, white), tree(G, 'n2', 'wide', 73, lf[2], bark), tree(G, 'n3', 'loose', 74, lf[2], bark), tree(G, 'n4', 'tall', 75, lf[1], white), tree(G, 'n5', 'wide', 76, lf[0], bark)])
    me, c_ = points('trees'); kind = np.empty(len(c_), np.int32); me.attributes['kind'].data.foreach_get('value', kind); size = np.empty(len(c_), np.float32); me.attributes['size'].data.foreach_get('value', size); sel = np.flatnonzero(seen(c_[:, :2]) & ((kind < 6) | (kind > 8))); drop = (at(used > 0, c_[sel, :2]) > 0) | (at(house, c_[sel, :2]) > 0)
    if len(ways) == 2: band = np.zeros((n, n), np.uint8); [cv2.polylines(band, [px(l)], False, 255, int(25 / st), cv2.LINE_8, 3) for l in ways]; drop |= at(band, c_[sel, :2]) > 0
    inn_ = at(scheme, c_[sel, :2]); swap = ~drop & ~inn_ & (rng.random(len(sel)) < .72); old = c_[sel[swap]].copy(); s_ = size[sel[swap]]; f = rng.choice(6, len(old), p=(.26, .12, .20, .20, .08, .14)); s_ = s_ * np.float32([1.05, 1.75, .95, .95, 1.6, .9])[f] * rng.uniform(.8, 1.2, len(old)); c_[sel[swap | drop], 2] = -400; me.vertices.foreach_set('co', c_.ravel()); me.update()
    X = np.array(trees_).reshape(-1, 4); f2 = np.where(X[:, 3] == 3, rng.choice((0, 3, 5), len(X)), np.where(X[:, 3] == 1, 1, rng.choice((0, 3), len(X)))) if len(X) else np.zeros(0, int); co = np.vstack([old, np.column_stack([X[:, :2], ground(X[:, :2]) - .1])]) if len(X) else old
    G['scatter']('trees-near', K, co, np.r_[s_, X[:, 2]] if len(X) else s_, np.r_[f, f2].astype(int), rng.uniform(0, 6.28, len(co)))
    # --- dry grass, weeds and shrubs on the open ground
    k = 1.0; m = int(2 * half / k); a, b = np.meshgrid(np.arange(m), np.arange(m)); p = np.column_stack([a.ravel(), b.ravel()]).astype(np.float64) * k + rng.uniform(0, k, (m * m, 2)) + (x0, y0); p = p[seen(p)]; d = np.hypot(*(p - C).T); no2 = (no & ~field) | (house > 0) | ((used > 0) & (turf == 0))
    nz = sum(cv2.resize(rng.normal(0, 1, (int(2 * half / s) + 3,) * 2).astype(np.float32), (n, n), interpolation=cv2.INTER_CUBIC) * w for s, w in ((60, .5), (22, .5), (7, .45))); dens = np.clip(.20 + .34 * at(nz, p), 0, .85) * np.clip((far - d) / 260, 0, 1) * np.where(at(lawn, p), .25, 1.); ok = (rng.random(len(p)) < dens) & ~at(no2, p); p = p[ok]; green = (rng.random(len(p)) < np.clip(.28 + .35 * at(nz, p), .08, .8))
    G['scatter']('tufts', G['protos']('tufts', [blades(G, 'tuft-dry', 81, True), blades(G, 'tuft-green', 82, False)]), np.column_stack([p, ground(p) - .03]), rng.uniform(.28, .85, len(p)), green.astype(int), rng.uniform(0, 6.28, len(p)))
    w = p[(rng.random(len(p)) < .022 * (1 + at(nz, p)).clip(.2, 3))]; s2 = np.array(shrubs).reshape(-1, 2); q = np.vstack([w, s2]); G['scatter']('shrubs', bpy.data.collections['trees'], np.column_stack([q, ground(q) - .05]), np.r_[rng.uniform(.7, 1.9, len(w)), rng.uniform(.6, 1.2, len(s2))], np.full(len(q), 6), rng.uniform(0, 6.28, len(q)))
    keep_ = co, q
    # --- the ground itself, painted new, a quarter of a metre a dot: calm dry earth and grass, worn edges of the roads, ways to the houses, wheel tracks, dark earth at the walls
    N, s2_ = 2 * n, st / 2; up = lambda a, inter=cv2.INTER_LINEAR: cv2.resize(a.astype(np.float32), (N, N), interpolation=inter); r3 = np.random.default_rng(91); nf = lambda s: cv2.resize(r3.normal(0, 1, (int(2 * half / s) + 3,) * 2).astype(np.float32), (N, N), interpolation=cv2.INTER_CUBIC); ss = lambda x, a, b: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1))
    away = lambda m: up(cv2.distanceTransform((m == 0).astype(np.uint8), cv2.DIST_L2, 5) * st); fine, mid_, big_ = nf(.55) * .5 + nf(1.3) * .6, nf(3.2) * .6 + nf(7.) * .6, nf(19) * .6 + nf(52) * .7
    P_ = np.zeros((N, N, 3), np.float32); A_ = np.zeros((N, N), np.float32)
    def over(c_, a_): nonlocal A_; a_ = np.clip(a_, 0, 1); P_[:] = P_ * (1 - a_)[..., None] + np.asarray(c_, np.float32) * a_[..., None]; A_ = 1 - (1 - A_) * (1 - a_)
    def line_(ps, w_, soft=.6): m_ = np.zeros((n, n), np.uint8); [cv2.polylines(m_, [px(q_)], False, 255, max(1, int(round(w_ / st))), cv2.LINE_8, 3) for q_ in ps]; return ss(away(m_) + (fine * .35 + mid_ * .25) * soft, soft * 1.8, 0)
    lin = (cv2.GaussianBlur(alb, (0, 0), 9 / st)[..., ::-1] / 255) ** 2.2; g_ = (lawn & ~scheme).astype(np.uint8); g_ = cv2.morphologyEx(cv2.morphologyEx(g_, cv2.MORPH_OPEN, np.ones((9, 9), np.uint8)), cv2.MORPH_CLOSE, np.ones((15, 15), np.uint8)); green_ = ss(up(cv2.GaussianBlur(g_.astype(np.float32), (0, 0), 1.6 / st)) + mid_ * .10, .42, .62)
    over(np.stack([up(lin[..., k_]) for k_ in range(3)], -1) * (1.05 + .09 * mid_ + .07 * fine)[..., None], .46 * (1 - green_)); over(np.array([.290, .246, .160]) * (1 + .10 * fine)[..., None], .56 * ss(big_ + .55 * mid_ + .15 * fine, -.15, 1.1) * (1 - green_)); over(np.array([.128, .128, .058]) * (1 + .12 * fine)[..., None], .60 * ss(-big_ + .70 * mid_ + .20 * fine, .25, 1.4) * (1 - green_))
    t_ = ss(big_ * .8 + mid_ * .55, -.9, 1.2)[..., None]; over((np.array([.082, .100, .034]) * (1 - t_) + np.array([.188, .168, .078]) * t_) * (1 + .10 * fine + .06 * mid_)[..., None], .93 * green_); worn = away(1 - g_); over((.225, .186, .136), .85 * green_ * ss(worn + mid_ * 1.4 + fine * .5, 3.4, .4))
    e_ = np.argwhere(g_ > 0) if g_.any() else None
    if e_ is not None and len(e_) > 4000:                                        # people walk straight over the grass
        for _ in range(4): a, b = (e_[r3.integers(len(e_))][::-1] * st + (x0, y0) for _ in range(2)); k_ = np.linspace(0, 1, 24)[:, None]; q_ = a + (b - a) * k_ + np.array([-(b - a)[1], (b - a)[0]]) * (.10 * np.sin(k_ * 3.1)); over((.235, .195, .140), .75 * green_ * line_([q_], 1.2, .8))
    earth = np.array([.246, .208, .160]) * (1 + .09 * fine + .05 * mid_)[..., None]; dh = away((house > 0) | ((used > 0) & (turf == 0))); over(earth, .72 * ss(dh + mid_ * 1.5 + fine * .5, 5.5, .8)); over(earth * 1.06, .80 * ss(away(road) + mid_ * .9 + fine * .45, 3.2, .1)); over(earth * 1.04, .85 * np.maximum(line_([q_ for q_, w_ in paths if w_ > 2], 2.8), line_([q_ for q_, w_ in paths if w_ < 2], 1.2)))
    wheels = []
    for _ in range(26):                                                          # cars drove over the open ground
        a = C + ax * r3.uniform(200, 560) + np.array([-ax[1], ax[0]]) * r3.uniform(-1, 1) * 420 * wide; d_ = r3.uniform(0, 6.28); q_ = [a]
        for _ in range(int(r3.integers(12, 40))): d_ += r3.normal(0, .13); q_.append(q_[-1] + 4. * np.array([math.cos(d_), math.sin(d_)]))
        q_ = smooth(np.array(q_), 2.); _, l_ = normals(q_); wheels += [q_ + l_ * .8, q_ - l_ * .8]
    over(earth * 1.12, .66 * line_(wheels, .5, .35) * (1 - green_ * .5) * ss(mid_, -1.4, .4)); over(earth * 1.08, .9 * np.maximum(line_([q_ for w_, k_, q_ in lines if w_ < 2.5], 1.5, .5), line_([q_ for w_, k_, q_ in lines if 2.5 <= w_ < 4], 3., .7))); over((.085, .068, .050), .62 * ss(dh + fine * .25, 1.5, .1))
    if field.any():                                                              # the fields: fresh and dry grass in soft patches, open places, short ways over them, worn edges
        in_ = ss(up(cv2.GaussianBlur(field.astype(np.float32), (0, 0), 1.2 / st)) + mid_ * .07, .30, .72); t_ = ss(big_ * .75 + mid_ * .45 + fine * .10, -1.0, 1.25)[..., None]
        over((np.array([.078, .108, .036]) * (1 - t_) + np.array([.212, .186, .098]) * t_) * (1 + .13 * fine + .08 * mid_)[..., None], in_); over(earth * 1.04, .70 * in_ * ss(-big_ * .55 + mid_ * .75 + fine * .28, .85, 1.7)); over(earth, .62 * in_ * ss(away(~field) + mid_ * 1.5 + fine * .5, 4.2, .4))
        e_ = np.argwhere(field); q3 = []
        for _ in range(16):
            a = e_[r3.integers(len(e_))][::-1] * st + (x0, y0); d_ = r3.uniform(0, 6.28); b = a + np.array([math.cos(d_), math.sin(d_)]) * r3.uniform(70, 170); k_ = np.linspace(0, 1, 30)[:, None]; q3.append(a + (b - a) * k_ + np.array([-(b - a)[1], (b - a)[0]]) * r3.uniform(-.14, .14) * np.sin(k_ * 3.1))
        w3 = [q_ + normals(q_)[1] * v for q_ in q3[:5] for v in (.8, -.8)]; over(earth * 1.10, in_ * np.maximum(.80 * line_(q3[5:], 1.1, .8), .72 * line_(w3, .55, .4)))
    rgb = P_ / np.maximum(A_, 1e-4)[..., None]; f_ = up((gx - C[0]) * ax[0] + (gy - C[1]) * ax[1]); A_ *= ss(f_ + mid_ * 12, far - 40, far - 170) * (1 - ss(up(cv2.GaussianBlur((((scheme & ~field) | wet) * 255).astype(np.uint8), (0, 0), 1.2)) / 255, .05, .45)) * ss(np.hypot(up(gx) - gate[0], up(gy) - gate[1]), 60, 76)
    f = f'{LAND}/soil-near.png'; cv2.imwrite(f, (np.dstack([np.clip(rgb[..., ::-1], 0, 1) ** (1 / 2.2), A_])[::-1] * 255 + .5).astype(np.uint8), [cv2.IMWRITE_PNG_COMPRESSION, 1]); im_ = G['img'](f); im_.alpha_mode = 'CHANNEL_PACKED'
    m_, nd = G['mat']('soil-near'); t_ = nd('ShaderNodeTexImage', None, image=im_, i_0=nd('ShaderNodeUVMap'), interpolation='Cubic', extension='CLIP'); ps = nd('ShaderNodeNewGeometry'); g1, g2 = nd('ShaderNodeTexNoise', i_Vector=ps, i_Scale=1.9, i_Detail=3.), nd('ShaderNodeTexNoise', i_Vector=ps, i_Scale=.25, i_Detail=3.)
    d_ = nd('ShaderNodeBsdfDiffuse', i_0=t_.outputs[0], i_1=.6, i_2=nd('ShaderNodeBump', i_Strength=.5, i_Distance=1., i_Height=nd.math('ADD', nd.math('MULTIPLY', g1, .16), nd.math('MULTIPLY', g2, .6)))); nd('ShaderNodeOutputMaterial', None, i_0=nd('ShaderNodeMixShader', i_0=t_.outputs[1], i_1=nd('ShaderNodeBsdfTransparent'), i_2=d_))
    k = int(2 * half / 2.5) + 1; a = np.linspace(0, 2 * half, k); U_, V_ = np.meshgrid(a, a); co = np.column_stack([U_.ravel() + x0, V_.ravel() + y0]); i = np.arange((k - 1) * k).reshape(k - 1, k)[:, :-1].ravel(); q = np.stack([i, i + 1, i + k + 1, i + k], 1); hit = cv2.dilate(A_, np.ones((25, 25))) > .01; c_ = co[q].mean(1); q = q[hit[np.clip(((c_[:, 1] - y0) / s2_).astype(int), 0, N - 1), np.clip(((c_[:, 0] - x0) / s2_).astype(int), 0, N - 1)]]
    me = G['mesh']('soil-near', np.column_stack([co, ground(co) + .05]), np.arange(0, 4 * len(q) + 1, 4), q.ravel(), m_, True); me.polygons.foreach_set('use_smooth', np.ones(len(q), bool)); me.uv_layers.new(name='UVMap').data.foreach_set('uv', (np.column_stack([U_.ravel(), V_.ravel()]) / (2 * half))[q.ravel()].astype(np.float32).ravel()); G['obj']('soil-near', me); say('near: ground', N, len(q)); co, q = keep_
    # --- finer grain on the ground
    for nm in ('ground-core', 'ground-near'):
        mt = bpy.data.materials.get(nm)
        if not mt: continue
        nt = mt.node_tree; dif = next(x for x in nt.nodes if x.type == 'BSDF_DIFFUSE'); src = dif.inputs[0].links[0].from_socket; N_ = G['N'].__new__(G['N']); N_.t = nt; pos = N_('ShaderNodeNewGeometry'); g1, g2 = N_('ShaderNodeTexNoise', i_Vector=pos, i_Scale=2.1, i_Detail=2.), N_('ShaderNodeTexNoise', i_Vector=pos, i_Scale=.23, i_Detail=5., i_Roughness=.7); v = N_.math('MULTIPLY', N_.ramp(g1, .3, .7, .84, 1.14), N_.ramp(g2, .3, .7, .82, 1.16)); nt.links.new(N_.mix(1., src, N_('ShaderNodeCombineColor', i_0=v, i_1=v, i_2=v), 'MULTIPLY'), dif.inputs[0])
    say('near: faces', faces, 'trees', len(co), 'tufts', len(p), 'shrubs', len(q))

if __name__ == '__main__' and len(sys.argv) > 3 and sys.argv[1] == 'roads': roads(sys.argv[2], os.path.abspath(sys.argv[3]))
