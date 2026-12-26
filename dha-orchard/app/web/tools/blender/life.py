#!/usr/bin/env python3
"""Life on the roads of the scheme, for the views all around from the air (land_scene.py, views round-A, round-B, round-C):
cars at their true size, some motorbikes and a few people. They give the eye a scale. Near the camera every tree is a little different
(kind, age, place, small leaves) and weeds grow on the plots. Illustration only: every road is a road of the FGEHA plan, and nothing
is built on a plot. The traffic keeps to the left. The car models are our own (home/cars.py).
Blender units are metres: X = north, Y = west, Z = up. The scene has north and east (east = -Y)."""
import math, os, sys
import numpy as np, cv2
from scipy import ndimage as nd
sys.path.append(os.path.dirname(os.path.abspath(__file__))); from plan_paint import lanes
M = 337.3143; PW, PH = 4367, 3575; U = PW / 10; MU = M / U                       # metres per unit, plan pixels, pixels per unit, metres per pixel
LANES = (8.95, 12.15, 15.6)                                                      # middle of the three lanes of a boulevard, metres from its edge (plan_paint.py draws the lines between them)

def places(land, cam, near=40., far=1000., seed=5):
    """where cars and people are. cam: the camera (north, east) in metres. -> cars [north, east, angle, parked, bike], people [north, east, angle, walks]"""
    Q = np.load(land + '/scheme.npz'); use, dr, hw = Q['use'], Q['dr'].astype(np.float32), Q['hw'].astype(np.float32); r = np.random.default_rng(seed)
    dr = np.where(hw > 19, lanes(land)[0], dr); dr = cv2.GaussianBlur(dr, (0, 0), 1.1); s = cv2.GaussianBlur(dr, (0, 0), 1.6); gz, gx = np.gradient(s / MU); at = lambda a, x, y: nd.map_coordinates(a, [y, x], order=1, mode='nearest')
    X, Z = np.meshgrid((np.arange(PW) + .5 - PW / 2) * MU, (np.arange(PH) + .5 - PH / 2) * MU); d = np.hypot(X - cam[0], Z - cam[1]); here = (use == 1) & (d > near) & (d < far)
    def line(mask, ds, half=.45):                                                # places on a line at the distance ds from the edge of the road, where the road is straight and has no junction
        j, i = np.nonzero(here & mask & (np.abs(dr - ds) < half)); n = np.hypot(gx[j, i], gz[j, i]); k = n > .80; j, i, n = j[k], i[k], n[k]; rx, rz = gx[j, i] / n, gz[j, i] / n      # r: from the edge to the middle of the road = the right hand of the driver
        fx, fz = rz, -rx; ok = np.ones(len(i), bool)                             # seen from above (north up, east right) forward is right turned to the left by 90 degrees
        for t in (-14, -8, 8, 14): q = i + fx * t / MU, j + fz * t / MU; ok &= (np.abs(at(dr, *q) - dr[j, i]) < .5) & (np.abs(at(hw, *q) - hw[j, i]) < 1.2)
        return np.stack([X[j, i], Z[j, i], np.arctan2(-fz, fx)], 1)[ok]          # the angle in Blender: X = north, Y = west = -east
    cars = np.zeros((0, 5))
    def put(P, step, parked, bikes=0.):                                          # random places with a free distance around each one
        nonlocal cars; new = []
        for p in P[r.permutation(len(P))]:
            free = step * r.uniform(.6, 1.9); have = np.array([c[:2] for c in new]) if new else np.zeros((0, 2))
            if len(have) and np.hypot(*(have - p[:2]).T).min() < free: continue
            if len(cars) and np.hypot(*(cars[:, :2] - p[:2]).T).min() < 9: continue
            new.append((*p, parked, r.random() < bikes))
        cars = np.vstack([cars, new]) if new else cars
    wide = hw > 19; mid = (hw > 10.4) & ~wide; small = hw <= 10.4
    for ds in LANES: put(line(wide, ds), 120, 0, .12)
    m = line(mid, 7.2); put(m, 170, 0, .2); put(line(mid, 5.7), 150, 1)
    put(line(small, 4.35), 190, 1); put(line(small, 5.2), 330, 0, .35)
    # people: two or three at every third parked car, some alone on the footpaths
    who = []
    for x, z, a, parked, bike in cars[cars[:, 3] > 0]:
        if r.random() > .5: continue
        lx, ly = math.cos(a + math.pi / 2), math.sin(a + math.pi / 2)             # the left side: the footpath
        for k in range(r.integers(2, 4)): u, v = r.uniform(-2.2, 2.2), r.uniform(1.9, 3.2); px, py = x + math.cos(a) * u + lx * v, -z + math.sin(a) * u + ly * v; who.append((px, -py, r.uniform(0, 6.28), 0))
    for ds, st in ((.8, 150),):
        P = line(small | mid, ds, .5); new = []
        for p in P[r.permutation(len(P))]:
            if new and np.hypot(*(np.array(new)[:, :2] - p[:2]).T).min() < st * r.uniform(.5, 1.6): continue
            new.append((*p[:2], p[2] + (math.pi if r.random() < .5 else 0), 1))
        who += new
    return cars, np.array(who).reshape(-1, 4)

def one(root, bpy):                                                              # an object with its children as one mesh with all their materials
    bpy.context.view_layer.update(); V, F, S, I, mats, off = [], [], [0], [], [], 0; inv = root.matrix_world.inverted()
    for o in root.children_recursive:
        if o.type != 'MESH': continue
        me = o.data; c = np.empty(len(me.vertices) * 3, np.float32); me.vertices.foreach_get('co', c); A = np.array(inv @ o.matrix_world); V.append(c.reshape(-1, 3) @ A[:3, :3].T + A[:3, 3])
        vi = np.empty(len(me.loops), np.int32); me.loops.foreach_get('vertex_index', vi); n = np.empty(len(me.polygons), np.int32); me.polygons.foreach_get('loop_total', n); mi = np.empty(len(me.polygons), np.int32); me.polygons.foreach_get('material_index', mi)
        slot = [mats.index(m) if m in mats else (mats.append(m), len(mats) - 1)[1] for m in me.materials]; F.append(vi + off); S.extend((np.cumsum(n) + S[-1]).tolist()); I.append(np.array(slot, np.int32)[mi]); off += len(me.vertices)
    return np.vstack(V), np.concatenate(F), np.array(S, np.int32), np.concatenate(I), mats

class Body:                                                                      # simple round forms: rings with ten corners
    def __init__(s): s.V, s.F, s.I = [], [], []
    def loft(s, rings, mat):                                                     # rings: (x, y, z, half width, half depth)
        k = 10; a = np.arange(k) * 2 * np.pi / k; b = sum(map(len, s.V))
        for x, y, z, w, d in rings: s.V.append(np.stack([x + w * np.cos(a), y + d * np.sin(a), np.full(k, z)], 1))
        for j in range(len(rings) - 1):
            for i in range(k): s.F.append((b + j * k + i, b + j * k + (i + 1) % k, b + (j + 1) * k + (i + 1) % k, b + (j + 1) * k + i)); s.I.append(mat)
    def limb(s, p, q, r0, r1, mat): s.loft([(*(np.array(p) + (np.array(q) - p) * t), r0 + (r1 - r0) * t, r0 + (r1 - r0) * t) for t in (0, .5, 1)], mat)
    def disc(s, y, z, r, w, mat, n=16):                                          # a wheel across x
        a = np.arange(n) * 2 * np.pi / n; b = sum(map(len, s.V))
        for x in (-w, w): s.V.append(np.stack([np.full(n, x), y + r * np.cos(a), z + r * np.sin(a)], 1))
        for i in range(n): s.F.append((b + i, b + (i + 1) % n, b + n + (i + 1) % n, b + n + i)); s.I.append(mat)
        for q in (0, n):
            for i in range(0, n // 2 - 1): s.F.append((b + q + i, b + q + i + 1, b + q + n - 2 - i, b + q + n - 1 - i)); s.I.append(mat)
    def head(s, x, y, z, skin, hair): s.loft([(x, y, z - .13, .045, .05), (x, y + .005, z - .08, .072, .085), (x, y, z, .080, .098)], skin); s.loft([(x, y, z, .083, .101), (x, y - .008, z + .07, .074, .090), (x, y - .01, z + .115, .030, .036)], hair)
def person(kind, walk):                                                          # looks to +y. materials: 0 cloth, 1 trousers, 2 skin, 3 hair
    b = Body(); st = .17 if walk else .03; long_ = kind != 'shirt'
    for sg in (-1, 1): b.limb((sg * .10, sg * st, .02), (sg * .08, 0, .86), .055 if not long_ else .072, .092, 1); b.limb((sg * .10, sg * st + .05, .0), (sg * .10, sg * st, .07), .05, .05, 3)
    b.loft([(0, 0, .50, .235, .165), (0, 0, .92, .195, .135), (0, 0, 1.28, .225, .140), (0, 0, 1.43, .195, .115), (0, 0, 1.49, .070, .065)] if long_ else [(0, 0, .82, .180, .125), (0, 0, 1.0, .185, .125), (0, 0, 1.28, .222, .138), (0, 0, 1.43, .195, .115), (0, 0, 1.49, .070, .065)], 0)
    for sg in (-1, 1): b.limb((sg * .215, 0, 1.41), (sg * .27, -sg * st * .7 + .03, 1.10), .056, .046, 0); b.limb((sg * .27, -sg * st * .7 + .03, 1.10), (sg * .275, -sg * st + .10, .84), .043, .032, 0 if long_ else 2)
    b.head(0, .01, 1.62, 2, 0 if kind == 'scarf' else 3); return b
def bike():                                                                      # a small motorbike with its rider. 0 cloth, 1 trousers, 2 skin, 3 dark
    b = Body(); [b.disc(y, .30, .30, .045, 3) for y in (-.62, .64)]; b.loft([(0, .0, .38, .10, .34), (0, .0, .60, .13, .42)], 3); b.loft([(0, .12, .62, .12, .24), (0, .12, .82, .11, .20)], 0); b.limb((0, .62, .32), (0, .42, .98), .03, .03, 3); b.limb((-.33, .40, 1.0), (.33, .40, 1.0), .02, .02, 3); b.loft([(0, -.30, .70, .11, .32), (0, -.30, .78, .10, .30)], 3)
    for sg in (-1, 1): b.limb((sg * .11, -.18, .84), (sg * .20, .20, .76), .085, .070, 1); b.limb((sg * .20, .20, .76), (sg * .18, .02, .34), .068, .050, 1); b.limb((sg * .20, -.12, 1.33), (sg * .29, .10, 1.10), .055, .045, 0); b.limb((sg * .29, .10, 1.10), (sg * .28, .38, 1.02), .042, .034, 2)
    b.loft([(0, -.20, .80, .175, .14), (0, -.18, 1.05, .19, .13), (0, -.12, 1.30, .215, .13), (0, -.11, 1.40, .18, .10), (0, -.10, 1.46, .07, .06)], 0); b.head(0, -.06, 1.58, 2, 3); return b

def soft(x, z, size, seed):                                                     # a soft random value from 0 to 1 for a place; size in metres
    t = nd.gaussian_filter(np.random.default_rng(seed).normal(0, 1, (256, 256)), 1., mode='wrap'); t = (t - t.mean()) / t.std(); v = nd.map_coordinates(t, [(np.asarray(z) / size) % 255, (np.asarray(x) / size) % 255], order=1); return np.clip(.5 + v / 4, 0, 1)
def tree(G, name, seed, mats, w, z0, n, top, r0, r1, leaf=.016, thick=1., squash=.88):   # height 1: a trunk, branches and lobes with many small leaves. w: half width of the crown, z0: where it starts, n: number of lobes, r0..r1: their size
    g = np.random.default_rng(seed); V, F, tone, mi = [], [], [], []; O = np.zeros(3)
    def stem(p0, p1, a0, a1, k=5):
        d = p1 - p0; a = np.cross(d, [.3, .9, .1]); a /= np.linalg.norm(a); b = np.cross(d, a); b /= np.linalg.norm(b); i = sum(map(len, V)); q = np.arange(k) * 2 * np.pi / k; ring = a[None] * np.cos(q)[:, None] + b[None] * np.sin(q)[:, None]; V.append(np.vstack([p0 + ring * a0, p1 + ring * a1])); F.append(np.array([(i + j, i + (j + 1) % k, i + k + (j + 1) % k, i + k + j) for j in range(k)])); tone.append(np.full(k, .4)); mi.append(np.ones(k, int))
    L = [(np.array([0, 0, top - r1]), r1), (np.array([0, 0, (z0 + top) / 2]), r1 * 1.15)]; stem(O, np.array([0, 0, (z0 + top) / 2]), .020, .010)
    for _ in range(n): t, q = g.uniform(0, 2 * np.pi), np.sqrt(g.uniform(.05, 1)) * w; z = g.uniform(z0 + r0, top - r0); L.append((np.array([np.cos(t) * q, np.sin(t) * q, z]), g.uniform(r0, r1)))
    for c, r in L[2:]: stem(np.array([0, 0, z0 * g.uniform(.75, 1.15)]), c, .008, .003, 4)
    for c, r in L:
        k = int(thick * .82 * (r / leaf) ** 2); d = g.normal(size=(k, 3)); d /= np.linalg.norm(d, axis=1, keepdims=True); p = c + d * r * g.uniform(.62, 1.10, (k, 1)) * [1.12, 1.12, squash]; ok = (p[:, 2] > z0 - .03) & (p[:, 2] < top + .03); p, d = p[ok], d[ok]; k = len(p)
        m = d + g.normal(size=(k, 3)) * .8; m /= np.linalg.norm(m, axis=1, keepdims=True); a = np.cross(m, g.normal(size=(k, 3))); a /= np.linalg.norm(a, axis=1, keepdims=True); b = np.cross(m, a); s_ = g.uniform(.65, 1.35, (k, 1)) * leaf; e = g.uniform(.6, 1., (k, 1)); i = sum(map(len, V))
        V.append(np.stack([p - a * s_ - b * s_ * e, p + a * s_ - b * s_ * e, p + a * s_ * .7 + b * s_ * e, p - a * s_ * .7 + b * s_ * e], 1).reshape(-1, 3)); F.append(np.arange(4 * k).reshape(k, 4) + i); tone.append(np.clip(.34 + .5 * d[:, 2] + g.normal(size=k) * .24, 0, 1)); mi.append(np.zeros(k, int))
    V, F = np.vstack(V), np.vstack(F); me = G['mesh'](name, V, np.arange(0, 4 * len(F) + 1, 4), F.ravel(), mats); me.polygons.foreach_set('material_index', np.concatenate(mi).astype(np.int32)); me.attributes.new('tone', 'FLOAT', 'FACE').data.foreach_set('value', np.concatenate(tone).astype(np.float32)); return me

def green(G, land, cam, z, far=1100.):
    """the trees of the scheme near the camera again, each one different; and weeds on the plots"""
    import bpy, json; T = np.load(land + '/trees.npz'); keep = ~((T['x'] > 24) & (T['y'] > .3)); x, zz, y, s, k = (T[q][keep] for q in 'xzysk'); mine = T['scheme'][keep] & (np.hypot(x * M - cam[0], zz * M - cam[1]) < far); o = bpy.data.objects['trees']; assert len(o.data.vertices) == len(x)
    rot, s0, k0 = np.empty(len(x), np.float32), np.empty(len(x), np.float32), np.empty(len(x), np.int32); [o.data.attributes[a].data.foreach_get('value', v) for a, v in (('rot', rot), ('size', s0), ('kind', k0))]; me = bpy.data.meshes.new('trees-far'); q = ~mine; me.vertices.add(int(q.sum())); me.vertices.foreach_set('co', np.stack([x * M, -zz * M, y * M - .15], 1)[q].astype(np.float32).ravel())
    for n, v, t in (('size', s0, 'FLOAT'), ('kind', k0, 'INT'), ('rot', rot, 'FLOAT')): me.attributes.new(n, t, 'POINT').data.foreach_set('value', v[q])
    o.data = me; x, zz, y, s, k, rot = x[mine] * M, zz[mine] * M, y[mine] * M - .15, s[mine].astype(np.float64), k[mine].astype(int), rot[mine]; r = np.random.default_rng(12); n = len(x)
    Q = np.load(land + '/scheme.npz'); dr = cv2.GaussianBlur(Q['dr'].astype(np.float32), (0, 0), 1.6); gz, gx = np.gradient(dr); i, j = np.clip((x / MU + PW / 2).astype(int), 0, PW - 1), np.clip((zz / MU + PH / 2).astype(int), 0, PH - 1); street = (Q['use'][j, i] == 1) & (k < 6); L = np.hypot(gx[j, i], gz[j, i]) + 1e-6
    age = .80 + .46 * soft(x, zz, 74, 31); s = np.where(street, s * age * np.clip(r.normal(1, .21, n), .55, 1.5), np.where(k < 6, s * r.uniform(.70, 1.35, n), s)); a, b = r.normal(0, 1.0, n).clip(-1.9, 1.9) * street, r.uniform(-.25, .25, n) * street; x, zz = x - gz[j, i] / L * a + gx[j, i] / L * b, zz + gx[j, i] / L * a + gz[j, i] / L * b      # along the street and a little across
    gap = street & ((r.random(n) < .08) | ((soft(x, zz, 21, 33) > .84) & (r.random(n) < .7)))                                                         # some places are still empty
    lm, fm = G['leaf_mat'], G['flat_mat']; bark, pale = fm('bark-n', (.105, .082, .060), .9), fm('bark-p', (.19, .165, .13), .9)
    A, B_, C_, D, E = lm('leaf-n1', (.046, .082, .022, 1), (.104, .150, .042, 1)), lm('leaf-n2', (.030, .058, .020, 1), (.066, .108, .036, 1)), lm('leaf-n3', (.080, .098, .028, 1), (.156, .164, .054, 1)), lm('leaf-n4', (.026, .056, .024, 1), (.050, .092, .036, 1)), lm('leaf-n5', (.056, .080, .036, 1), (.108, .136, .064, 1))
    kinds = [tree(G, f'n-round{q}', 60 + q, [m, bark], .29 + .03 * q, .24, 12 + q, 1., .14, .21, .0150, 2.3) for q, m in enumerate((A, E, C_))] + [tree(G, f'n-broad{q}', 70 + q, [m, bark], .44 + .05 * q, .31, 17 + 2 * q, .95, .14, .20, .0145, 2.2, .76) for q, m in enumerate((B_, A, E))] \
        + [tree(G, f'n-slim{q}', 80 + q, [m, bark], .11, .13, 17, 1., .09, .13, .0135, 2.2) for q, m in enumerate((D, B_))] + [tree(G, f'n-young{q}', 90 + q, [m, pale], .21 + .03 * q, .36, 7 + q, 1., .12, .17, .016, 1.9) for q, m in enumerate((A, C_))]      # full crowns
    old = [q for q in sorted(bpy.data.collections['trees'].objects, key=lambda q: q.name)]; kinds += [old[6].data, old[8].data]; P = G['protos']('n-trees', kinds)                # 10 = bush, 11 = palm
    sp = soft(x, zz, 120, 35); main = np.where(sp < .46, 0, 1); mix = r.random(n) < .34; fam = np.where(mix, r.choice(4, n, p=(.42, .34, .06, .18)), main); fam = np.where(~street & (fam == 2), 1, fam); first, many = np.array([0, 3, 6, 8]), np.array([3, 3, 2, 2]); kd = first[fam] + (r.random(n) * many[fam]).astype(int); s = np.where(fam == 3, s * .72, np.where(fam == 2, s * 1.12, np.where(fam == 1, s * 1.05, s))); kd = np.where(k == 6, 10, np.where(k == 8, 11, kd)); s = np.where(k == 8, s * r.uniform(.78, 1.12, n), s); go = ~gap
    G['scatter']('n-trees', P, np.stack([x, -zz, y], 1)[go], s[go], kd[go], rot[go])
    g = json.load(open(os.path.dirname(os.path.abspath(__file__)) + '/../../public/plotdata.json')); kk = PW / g['w']; W = []                                                                  # weeds: some plots have many, most have few
    for p in g['plots']:
        q = (np.array(p[3], float).reshape(-1, 2) * kk - (PW / 2, PH / 2)) * MU; c = q.mean(0)
        if np.hypot(*(c - cam)) > 430: continue
        for _ in range(int(r.gamma(.7, 2.6))): t = r.dirichlet(np.ones(len(q)) * 1.1); e = c + (t @ q - c) * .93; W.append((e[0], e[1], r.gamma(3., .16) + .22))
    W = np.array(W); G['scatter']('n-weeds', bpy.data.collections['n-trees'], np.stack([W[:, 0], -W[:, 1], np.full(len(W), z - .06)], 1), np.clip(W[:, 2], .25, 1.5), np.full(len(W), 10), r.uniform(0, 6.28, len(W))); G['say']('green: trees', int(go.sum()), 'of', n, 'weeds', len(W))

def grass(G, land, cam, z, pic, half, far=420., thick=7.):
    """grass and weeds as real things near the camera: low tufts in the colour of the ground under them (pic: the painted ground, half: half its width in scene units). They catch the low sun and throw small shadows"""
    import bpy; im = cv2.imread(pic, -1)[..., 2::-1]; n = im.shape[0]; k = round(.6 / (2 * half * M / n)); im = cv2.resize(im, (n // k, n // k), interpolation=cv2.INTER_AREA).astype(np.float32) / 255; im = np.where(im <= .04045, im / 12.92, ((im + .055) / 1.055) ** 2.4); r = np.random.default_rng(41)
    up = 120.; full = np.log1p((far / up) ** 2); m = int(thick * np.pi * up * up * full); d, a = up * np.sqrt(np.expm1(r.random(m) * full)), r.uniform(0, 2 * np.pi, m); q = r.random(m) < np.clip((far - d) / (far * .40), 0, 1); d, a = d[q], a[q]; x, y = cam[0] + d * np.cos(a), cam[1] + d * np.sin(a)      # many near the eye, fewer far away
    g = n // k; ix, iy = ((x / M - cam[0] / M + half) / (2 * half) * g).astype(int).clip(0, g - 1), ((y / M - cam[1] / M + half) / (2 * half) * g).astype(int).clip(0, g - 1); c = im[iy, ix]; hi, lo = c.max(1), c.min(1); use = np.load(land + '/scheme.npz')['use'][np.clip((y / MU + PH / 2).astype(int), 0, PH - 1), np.clip((x / MU + PW / 2).astype(int), 0, PW - 1)]
    wild = soft(x, y, 26, 43) * .6 + soft(x, y, 7, 44) * .4; ok = (use != 1) & ((hi - lo) / hi > .42) & (r.random(len(x)) < np.where(use == 3, .22, .35 + .9 * wild)); x, y, c, use, wild, d = (v[ok] for v in (x, y, c, use, wild, d)); m = len(x)      # none on roads, paths and the worn strips between the plots
    fresh = np.clip((c[:, 1] / (c[:, 0] + 1e-4) - .95) / .55, 0, 1); s = np.exp(r.normal(0, .34, m)) * (.22 + .17 * wild + .10 * (1 - fresh)) * np.where(use == 3, .7, 1.) * (1 + (d / up) ** 2) ** .22; col = c * np.exp(r.normal(.40, .16, (m, 1))) * np.exp(r.normal(0, .04, (m, 3)))
    col = np.where((r.random(m) < .14)[:, None], col * (1.18, 1.08, .92), col)                                                                                      # some dry straw between the green
    mt = bpy.data.materials.new('tuft'); N_ = G['N'](mt); at = N_('ShaderNodeAttribute', None, attribute_type='INSTANCER', attribute_name='col').outputs[0]; f = N_('ShaderNodeAttribute', None, attribute_name='tone').outputs[2]; v = N_.ramp(f, 0, 1, .78, 1.24); cc = N_.mix(1., at, N_('ShaderNodeCombineColor', i_0=v, i_1=v, i_2=v), 'MULTIPLY')
    N_('ShaderNodeOutputMaterial', None, i_0=N_('ShaderNodeMixShader', i_0=.45, i_1=N_('ShaderNodeBsdfDiffuse', i_0=cc), i_2=N_('ShaderNodeBsdfTranslucent', i_0=cc))); items = []
    for q in range(6):                                                                                                                                             # a tuft of size 1 is about one metre wide and half a metre high
        b = np.random.default_rng(300 + q); w = 30 + 4 * q; t, e = b.uniform(0, 2 * np.pi, w), np.sqrt(b.random(w)) * .42; p = np.stack([np.cos(t) * e, np.sin(t) * e * b.uniform(.6, 1.), np.zeros(w)], 1); lean = p * b.uniform(.2, .9, (w, 1)) + np.column_stack([b.normal(0, .10, (w, 2)), b.uniform(.24, .56, w)]); o = b.uniform(0, np.pi, w); u = np.stack([np.cos(o), np.sin(o), np.zeros(w)], 1) * b.uniform(.045, .085, (w, 1))
        V = np.stack([p - u, p + u, p + lean + u * .35, p + lean - u * .35], 1).reshape(-1, 3); me = G['mesh'](f'tuft{q}', V, np.arange(0, 4 * w + 1, 4), np.arange(4 * w), [mt]); me.attributes.new('tone', 'FLOAT', 'FACE').data.foreach_set('value', b.random(w).astype(np.float32)); items.append(me)
    o = G['scatter']('n-grass', G['protos']('n-tufts', items), np.stack([x, -y, np.full(m, z - .02)], 1), s, r.integers(0, 6, m), r.uniform(0, 6.28, m)); o.data.attributes.new('col', 'FLOAT_COLOR', 'POINT').data.foreach_set('color', np.column_stack([np.clip(col, 0, 1), np.ones(m)]).astype(np.float32).ravel()); G['say']('grass: tufts', m, 'size', np.percentile(s, [5, 50, 95]).round(2))

def add(G, land, view, pic=None):
    """G: the names of land_scene.py (mesh, scatter, protos, flat_mat …)"""
    import bpy; sys.path.append(os.path.dirname(os.path.abspath(__file__)) + '/home'); import cars as C, common
    mesh, scatter, protos, flat, say = (G[k] for k in ('mesh', 'scatter', 'protos', 'flat_mat', 'say')); cam = view['pos'][0] * M, view['pos'][2] * M; cs, who = places(land, cam); z = -.006 * M + .05; green(G, land, cam, z); pic and grass(G, land, cam, z, pic, view['sharp'])
    col = bpy.data.collections.new('car-parts'); bpy.context.scene.collection.children.link(col); common._COL[0] = col; seen = [('saloon', 'white'), ('small', 'white'), ('tall', 'white'), ('saloon', 'silver'), ('small', 'silver'), ('saloon', 'graphite'), ('tall', 'graphite'), ('tall', 'sand'), ('small', 'teal')]; part = (.22, .20, .12, .10, .08, .10, .08, .05, .05); items = []
    for kind, paint in seen:
        V, F, S, I, mats = one(C.car(f'life-{kind}-{paint}', kind, (0, 0, 0), 0, paint, .05), bpy); me = mesh('lifecar', V, S, F, mats, False); me.polygons.foreach_set('material_index', I); me.polygons.foreach_set('use_smooth', np.ones(len(I), bool)); items.append(me)
    skin, hair = flat('skin', (.32, .19, .12), .6), flat('hair', (.012, .010, .009), .7); cl = lambda n, c: flat('cloth-' + n, c, .9); white, blue, grey, dark, clay, moss = cl('white', (.66, .65, .62)), cl('blue', (.20, .30, .40)), cl('grey', (.26, .26, .25)), cl('dark', (.030, .034, .042)), cl('clay', (.40, .26, .12)), cl('moss', (.09, .17, .15))
    def body(b, mats): V = np.vstack(b.V); me = mesh('life', V, np.arange(0, 4 * len(b.F) + 1, 4), np.ravel(b.F), mats); me.polygons.foreach_set('material_index', np.array(b.I, np.int32)); me.polygons.foreach_set('use_smooth', np.ones(len(b.F), bool)); return me
    items += [body(bike(), [q, dark, skin, hair]) for q in (white, blue)]; K = protos('lifecars', items); r = np.random.default_rng(9); kind = np.where(cs[:, 4] > 0, len(seen) + r.integers(0, 2, len(cs)), r.choice(len(seen), len(cs), p=part))
    scatter('lifecars', K, np.stack([cs[:, 0], -cs[:, 1], np.full(len(cs), z)], 1), np.ones(len(cs)), kind, cs[:, 2] - math.pi / 2)
    P = [body(person(k, w), m) for w in (0, 1) for k, m in (('kameez', [white, white, skin, hair]), ('kameez', [grey, grey, skin, hair]), ('kameez', [blue, blue, skin, hair]), ('shirt', [white, dark, skin, hair]), ('scarf', [clay, moss, skin, hair]))]; Q = protos('lifemen', P)
    if len(who): scatter('lifemen', Q, np.stack([who[:, 0], -who[:, 1], np.full(len(who), z + .02)], 1), r.normal(1., .03, len(who)), r.integers(0, 5, len(who)) + 5 * who[:, 3].astype(int), who[:, 2] - math.pi / 2)
    bpy.context.scene.collection.children.unlink(col); say('life:', len(cs), 'cars and bikes,', len(who), 'people'); return cs, who

if __name__ == '__main__':                                                       # a look at the places: life.py <land dir> <views.json> <A|B|C> <out.png>
    import json; land, vf, b, out = sys.argv[1:5]; v = json.load(open(vf))['around'][b]; cs, who = places(land, (v['pos'][0] * M, v['pos'][2] * M)); use = np.load(land + '/scheme.npz')['use']; k = 2; im = np.full((PH * k, PW * k, 3), 40, np.uint8); im[cv2.resize(use, None, fx=k, fy=k, interpolation=cv2.INTER_NEAREST) == 1] = 130
    P = lambda x, z: ((x / MU + PW / 2) * k, (z / MU + PH / 2) * k)
    for x, z, a, pk, bk in cs: p = np.array(P(x, z)); f = np.array([math.cos(a), -math.sin(a)]) * 9; cv2.arrowedLine(im, tuple(np.int32(p - f)), tuple(np.int32(p + f)), (90, 220, 255) if pk else (255, 220, 90), 3, cv2.LINE_AA, 0, .5)
    for x, z, a, w in who: cv2.circle(im, tuple(np.int32(P(x, z))), 3, (120, 120, 255), -1, cv2.LINE_AA)
    c = np.int32(P(v['pos'][0] * M, v['pos'][2] * M)); cv2.circle(im, tuple(c), 14, (255, 255, 255), 3); q = 900; cv2.imwrite(out, im[max(0, c[1] - q):c[1] + q, max(0, c[0] - q):c[0] + q]); d = np.hypot(cs[:, 0] - v['pos'][0] * M, cs[:, 1] - v['pos'][2] * M); print(b, len(cs), 'cars,', int((d < 400).sum()), 'within 400 m,', int(cs[:, 4].sum()), 'bikes,', len(who), 'people')
