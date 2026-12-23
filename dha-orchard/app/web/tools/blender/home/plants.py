"""Trees by space colonisation (real branching), twigs with modelled leaves, grass blades, shrubs, ornamental grass, palms."""
from common import *
from scipy.spatial import cKDTree

# ------------------------------------------------------------------ skeleton
def grow(seed, envelope, limbs, n=1800, step=.16, di=1.3, dk=.34, inertia=.45, up=.08, jitter=.12, iters=170, bend=.45):
    """envelope(rng, n) -> attractor points in the crown; limbs = list of polylines, first one is the trunk, others start on an earlier one"""
    r = np.random.default_rng(seed); A = envelope(r, n); P, par, dirs = [], [], []
    for L in limbs:
        L = np.asarray(L, float); d = np.linalg.norm(np.diff(L, axis=0), axis=1); s = np.r_[0, np.cumsum(d)]; t = np.linspace(0, s[-1], max(2, int(s[-1] / step) + 1)); from scipy.interpolate import PchipInterpolator
        Q = PchipInterpolator(s, L)(t) if len(L) > 2 else np.stack([np.interp(t, s, L[:, k]) for k in range(3)], 1)
        u = np.linspace(0, 1, len(Q))[:, None]; w = 0                         # limbs are never straight: slow bends plus small kinks
        for k in (1, 2, 3.3): w = w + np.sin(u * math.pi * 2 * k + r.uniform(0, 6.28, 3)) * r.normal(0, .035 / k, 3)
        Q = Q + (w - w[0]) * s[-1] * np.minimum(1, u * 3) * [1, 1, .6] * (bend if not P else 1.0) + np.cumsum(r.normal(0, step * .06, Q.shape), 0) * [1, 1, .3]
        if not P: P.append(Q[0]); par.append(-1); dirs.append([0, 0, 1.]); last = 0
        else: last = int(np.argmin(np.linalg.norm(np.array(P) - Q[0], axis=1)))
        for q in Q[1:]: v = q - P[last]; dirs.append(v / (np.linalg.norm(v) + 1e-9)); P.append(q); par.append(last); last = len(P) - 1
    P, par, dirs = np.array(P), np.array(par), np.array(dirs)
    for it in range(iters):
        if len(A) < n * .02: break
        d, i = cKDTree(P).query(A, distance_upper_bound=di); ok = np.isfinite(d)
        if not ok.any(): di *= 1.3; continue
        i, a = i[ok], A[ok]; v = a - P[i]; v /= np.linalg.norm(v, axis=1, keepdims=True) + 1e-9; S = np.zeros_like(P); np.add.at(S, i, v); u = np.unique(i); s = S[u]; s /= np.linalg.norm(s, axis=1, keepdims=True) + 1e-9
        s = s + inertia * dirs[u] + [0, 0, up] + r.normal(0, jitter, s.shape); s /= np.linalg.norm(s, axis=1, keepdims=True); new = P[u] + s * step
        dd, _ = cKDTree(P).query(new); good = dd > step * .45
        if good.any(): P = np.vstack([P, new[good]]); par = np.r_[par, u[good]]; dirs = np.vstack([dirs, s[good]])
        d2, _ = cKDTree(new if good.any() else P).query(A); kill = d2 < dk
        if not good.any(): kill |= d2 < dk * 1.6; dk *= 1.1
        A = A[~kill]
    return P, par
def finish(P, par, R, tip=.0035, smooth=2):
    n = len(P); kids = [[] for _ in range(n)]
    for i, p in enumerate(par):
        if p >= 0: kids[p].append(i)
    tips = np.zeros(n)
    for i in range(n - 1, -1, -1):
        if not kids[i]: tips[i] = 1
        if par[i] >= 0: tips[par[i]] += tips[i]
    for _ in range(smooth):
        Q = P.copy()
        for i in range(1, n):
            if len(kids[i]) >= 1: m = max(kids[i], key=lambda k: tips[k]); Q[i] = .5 * P[i] + .25 * (P[par[i]] + P[m])
        P = Q
    e = math.log(max(tips[0], 2)) / math.log(R / tip); rad = tip * tips ** (1 / e); chains = []; stack = [(0, -1)]
    while stack:
        i, p = stack.pop(); c = [p, i] if p >= 0 else [i]
        while kids[i]:
            m = max(kids[i], key=lambda k: tips[k]); stack += [(k, i) for k in kids[i] if k != m]; i = m; c.append(i)
        if len(c) > 1: chains.append(c)
    return P, rad, chains, tips, kids
def branch_mesh(name, P, rad, chains, m, col=None, flare=0.0, base=0.0):
    V, F, UV, nv = [], [], [], 0
    for c in chains:
        Q = P[c]; r = rad[c].copy(); r[0] = min(r[0], r[1] * 1.25) if len(c) > 1 else r[0]; k = 14 if r[1] > .07 else 9 if r[1] > .025 else 5 if r[1] > .008 else 3; t = np.gradient(Q, axis=0); t /= np.linalg.norm(t, axis=1, keepdims=True) + 1e-9
        if flare: z = Q[:, 2] - base; r = r * (1 + flare * np.exp(-np.clip(z, 0, 9) / .16))
        a = np.where(abs(t[0, 2]) < .9, [0, 0, 1.], [1., 0, 0]); u = np.cross(t, a); u /= np.linalg.norm(u, axis=1, keepdims=True) + 1e-9; w = np.cross(t, u); an = np.linspace(0, 2 * np.pi, k + 1); n = len(c)
        rr = np.repeat(r[:, None], k + 1, 1)
        if r[1] > .05: rr = rr * (1 + .06 * np.sin(an * 3 + Q[:, 2:3] * 1.7) + .04 * np.sin(an * 5 - Q[:, 2:3] * 2.3))
        V.append((Q[:, None] + rr[..., None] * (np.cos(an)[None, :, None] * u[:, None] + np.sin(an)[None, :, None] * w[:, None])).reshape(-1, 3))
        s = np.r_[0, np.cumsum(np.linalg.norm(np.diff(Q, axis=0), axis=1))]; reps = max(1, round(2 * np.pi * r[0] / .55)); uv = np.stack(np.broadcast_arrays((an / (2 * np.pi) * reps)[None], s[:, None] / .55), -1).reshape(-1, 2)
        i, j = np.meshgrid(np.arange(n - 1), np.arange(k), indexing='ij'); q = (i * (k + 1) + j).ravel(); f = np.stack([q, q + 1, q + k + 2, q + k + 1], 1); F.append(f + nv); UV.append(uv[f].reshape(-1, 2)); nv += n * (k + 1)
    return mesh_np(name, np.concatenate(V), np.concatenate(F), m, uv=np.concatenate(UV), smooth=True, col=col)

# ------------------------------------------------------------------ leaves and twigs
class Leaves:
    """collects leaf blades (and stems) into one mesh; every leaf has its own colour"""
    def __init__(s, seed): s.V, s.F, s.R, s.n = [], [], [], 0; s.r = np.random.default_rng(seed)
    def blade(s, o, d, up, L, W, prof=(.0, .75, 1, .8, .02), bend=.25, fold=.25, rnd=None):
        """one leaf from o along d; prof = half widths at even steps; folded on the midrib and bent down"""
        o, d, up = (np.asarray(x, float) for x in (o, d, up)); d = d / (np.linalg.norm(d) + 1e-9); sd = np.cross(d, up); sd /= np.linalg.norm(sd) + 1e-9; nn = np.cross(sd, d); k = len(prof); t = np.linspace(0, 1, k); c = o + d * (L * t[:, None]) - nn * (bend * L * t[:, None] ** 2)
        w = np.array(prof)[:, None] * W / 2; l = c - sd * w + nn * w * fold; r = c + sd * w + nn * w * fold; s.V.append(np.stack([l, c, r], 1).reshape(-1, 3)); i = np.arange(k - 1) * 3 + s.n; s.F.append(np.concatenate([np.stack([i, i + 1, i + 4, i + 3], 1), np.stack([i + 1, i + 2, i + 5, i + 4], 1)])); s.R += [rnd if rnd is not None else s.r.random(3)] * (2 * (k - 1)); s.n += 3 * k
    def quads(s, V, rnd):
        """raw quads (n,4,3)"""
        n = len(V); s.V.append(V.reshape(-1, 3)); s.F.append(np.arange(4 * n).reshape(-1, 4) + s.n); s.R += list(rnd); s.n += 4 * n
    def stem(s, P, r0, r1):
        P = np.asarray(P, float); k = 3; n = len(P); t = np.gradient(P, axis=0); t /= np.linalg.norm(t, axis=1, keepdims=True) + 1e-9; u = np.cross(t, [.3, .5, .81]); u /= np.linalg.norm(u, axis=1, keepdims=True) + 1e-9; w = np.cross(t, u); a = np.linspace(0, 2 * np.pi, k, endpoint=False); r = np.linspace(r0, r1, n)[:, None, None]
        s.V.append((P[:, None] + r * (np.cos(a)[None, :, None] * u[:, None] + np.sin(a)[None, :, None] * w[:, None])).reshape(-1, 3)); i, j = np.meshgrid(np.arange(n - 1), np.arange(k), indexing='ij'); q = (i * k + j).ravel(); q1 = (i * k + (j + 1) % k).ravel(); s.F.append(np.stack([q, q1, q1 + k, q + k], 1) + s.n); s.R += [(.1, .0, 0)] * (k * (n - 1)); s.n += n * k
    def mesh(s, name, m, col): return mesh_np(name, np.concatenate(s.V), np.concatenate(s.F), m, rnd=np.array(s.R), smooth=True, col=col)
def _twig_line(r, L, droop):
    t = np.linspace(0, 1, 6); b = r.normal(0, .12, 2); return np.stack([b[0] * L * t ** 2, b[1] * L * t ** 2, L * t - droop * L * t ** 2 * 0], 1)
def twigs(species, n=5):
    """prototype twigs of a species; local +z is the growing direction"""
    c = hidden('tw_' + species)
    if len(c.objects): return c
    for k in range(n):
        Lf = Leaves(100 * k + len(species)); r = Lf.r
        if species in ('ficus', 'kachnar', 'shrub', 'hedge', 'red'):
            L, N, l, w, pr, fo, be = {'ficus': (.30, 13, .078, .036, (.05, .7, 1, .78, .32, .02), .3, .3), 'kachnar': (.36, 11, .075, .078, (.35, .88, 1, .95, .7, .42), .28, .12), 'shrub': (.22, 16, .042, .021, (.05, .7, 1, .75, .02), .3, .2), 'hedge': (.16, 18, .034, .02, (.05, .75, 1, .8, .02), .3, .25), 'red': (.24, 15, .05, .026, (.05, .7, 1, .7, .02), .3, .25)}[species]
            T = _twig_line(r, L, .1); Lf.stem(T, .0032, .0012)
            for i in range(N):
                t = .12 + .88 * i / (N - 1); o = np.array([np.interp(t, np.linspace(0, 1, 6), T[:, q]) for q in range(3)]); a = i * 2.4 + r.normal(0, .3); el = .55 + r.normal(0, .25) if i < N - 1 else 1.2; d = np.array([math.cos(a) * math.cos(el), math.sin(a) * math.cos(el), math.sin(el)]); s = r.uniform(.65, 1.15) * (1 - .35 * abs(t - .55))
                pet = o + d * .018 * s; Lf.blade(pet, d + r.normal(0, .12, 3), [0, 0, 1.] + r.normal(0, .25, 3), l * s, w * s, pr, be + r.uniform(-.1, .25), fo)
        elif species == 'bract':                                             # paper-thin coloured bracts in groups of three
            T = _twig_line(r, .2, .1); Lf.stem(T, .002, .001)
            for i in range(13):
                o = T[-1] * r.uniform(.3, 1) + r.normal(0, .025, 3); a0 = r.uniform(0, 6.28); col = r.random(3)
                for q in range(3): a = a0 + q * 2.09; d = np.array([math.cos(a), math.sin(a), r.uniform(.3, .9)]); Lf.blade(o, d, [0, 0, 1.] + r.normal(0, .2, 3), r.uniform(.026, .036), .024, (.2, .9, 1, .7, .05), -.2, .15, col)
        elif species in ('jacaranda', 'oak'):
            jac = species == 'jacaranda'; T = _twig_line(r, .16, .1); Lf.stem(T, .005, .003)
            for i in range(6 if jac else 7):                                 # feather leaves around the shoot
                a = i * 2.4 + r.normal(0, .3); el = r.uniform(.25, .95); d = np.array([math.cos(a) * math.cos(el), math.sin(a) * math.cos(el), math.sin(el)]); o = T[-1] * (.3 + .7 * i / 6); LL = r.uniform(.26, .38) if jac else r.uniform(.17, .25); t = np.linspace(0, 1, 7)[:, None]; sag = r.uniform(.25, .6); R_ = o + d * LL * t + np.array([0, 0, -1.]) * sag * LL * t ** 2; Lf.stem(R_, .0016, .0006)
                sd = np.cross(d, [0, 0, 1.]); sd /= np.linalg.norm(sd); up = np.cross(sd, d); np_ = 13 if jac else 9; col = r.random(3)
                for q in range(np_):
                    tt = .14 + .86 * q / (np_ - 1); b = np.array([np.interp(tt, t[:, 0], R_[:, e]) for e in range(3)]); pl = (LL * .30 if jac else LL * .42) * math.sin(math.pi * (.2 + .72 * tt)) ** .8
                    for sg in (-1, 1):
                        pd = sd * sg + d * .45 - np.array([0, 0, .22 + r.uniform(0, .15)]); pd /= np.linalg.norm(pd)
                        if jac:                                              # second division: rows of tiny leaflets
                            m = 7; u = np.linspace(.1, 1, m); c0 = b + pd * pl * u[:, None]; ax = np.cross(pd, up); ax /= np.linalg.norm(ax); ll = .021; ww = .0095; V = []
                            for s2 in (-1, 1): e1 = ax * s2 * .9 + pd * .5; e1 /= np.linalg.norm(e1); e2 = pd * .9 - ax * s2 * .4; tl = up * r.normal(0, .25); p0 = c0; p2 = c0 + (e1 + tl) * ll; mid = (p0 + p2) / 2; V.append(np.stack([p0, mid + e2 * ww / 2, p2, mid - e2 * ww / 2], 1))
                            V = np.concatenate(V); Lf.quads(V, np.tile(col, (len(V), 1)) * .8 + r.random((len(V), 3)) * .2)
                        else:
                            Lf.blade(b, pd, up, pl, .011, (.6, 1, .9, .6, .05), .2, .2, col)
                            for z in (.45, .7): pd2 = pd * .7 + d * .7; Lf.blade(b + pd * pl * z, pd2, up, pl * .45, .008, (.6, 1, .6, .05), .2, .2, col)
        elif species == 'pine':
            T = _twig_line(r, .16, 0); Lf.stem(T, .005, .003); N = 95; col = r.random(3)
            for i in range(N):
                a = r.uniform(0, 6.28); el = r.uniform(-.05, 1.35); d = np.array([math.cos(a) * math.cos(el), math.sin(a) * math.cos(el), math.sin(el)]); Lf.blade(T[-1] * r.uniform(.25, 1), d, [0, 0, 1.] + r.normal(0, .3, 3), r.uniform(.13, .20), .0022, (1, .9, .6, .2), r.uniform(.15, .5), 0, col * .7 + r.random(3) * .3)
        Lf.mesh(f'{species}_{k}', {'hedge': 'leaf_shrub', 'bract': 'flower_bou'}.get(species, 'leaf_' + species), c)
    return c

def make_tree(name, species, P, par, R, bark, every=2.6, tw=2, lmax=6, scale=1.0, droop=0.0, seed=1, col=None, flare=.5, upb=.35):
    """branches + twigs of leaves on the young wood; returns the collection that holds the tree at the origin"""
    c = col or hidden('tree_' + name); P, rad, ch, tips, kids = finish(P, par, R); branch_mesh(name + '_wood', P, rad, ch, bark, c, flare); r = np.random.default_rng(seed); par = np.asarray(par); y = np.flatnonzero((tips <= lmax) & (np.arange(len(P)) > 5)); d = P[y] - P[par[y]]; d /= np.linalg.norm(d, axis=1, keepdims=True) + 1e-9; ctr = P[y].mean(0)
    Q, Dd = [], []
    for k in range(tw):
        o = P[y] - ctr; o /= np.linalg.norm(o, axis=1, keepdims=True); v = d * .8 + o * .35 + r.normal(0, .62, d.shape) + [0, 0, upb - droop]; keep = r.random(len(y)) < every / 3 + (tips[y] <= 1); Q.append((P[y] + (P[par[y]] - P[y]) * r.random((len(y), 1)))[keep]); Dd.append(v[keep])
    Q, Dd = np.concatenate(Q), np.concatenate(Dd); _LEAF[name] = (species, Q, Dd, scale); scatter(name + '_leaves', twigs(species), Q, euler_from_z(Dd, r.uniform(0, 6.28, len(Q))), r.uniform(.75, 1.25, len(Q)) * scale, col=c); say(name, 'nodes', len(P), 'twigs', len(Q)); return c
_LEAF = {}
def low(coll, per=5, size=.17):
    """the same tree as one light mesh for the belts far away"""
    n = coll.name[5:]; c = hidden('low_' + n)
    if len(c.objects): return c
    sp, Q, Dd, sc = _LEAF[n]; r = np.random.default_rng(1); q = np.repeat(Q, per, 0) + r.normal(0, .13, (len(Q) * per, 3)); m = len(q); a = r.normal(size=(m, 3)); a /= np.linalg.norm(a, axis=1, keepdims=True); b = np.cross(a, r.normal(size=(m, 3))); b /= np.linalg.norm(b, axis=1, keepdims=True); s = r.uniform(.5, 1.1, (m, 1)) * size * sc / 2
    V = np.stack([q - a * s, q + b * s * .5, q + a * s, q - b * s * .5], 1).reshape(-1, 3); mesh_np('low_' + n + 'L', V, np.arange(4 * m).reshape(-1, 4), 'leaf_' + sp, rnd=r.random((m, 3)), col=c)
    w = bpy.data.objects[n + '_wood']; o = bpy.data.objects.new('low_' + n + 'W', w.data); c.objects.link(o); return c
def place(name, coll, at, rot=0, s=1.0, col=None):
    o = bpy.data.objects.new(name, None); o.instance_type = 'COLLECTION'; o.instance_collection = coll; o.location = at; o.rotation_euler = (0, 0, rot); o.scale = (s,) * 3; return link(o, col)

def ellipsoid(c, rx, ry, rz, hollow=.35, low=-.6, lumps=7):
    """crown volume: lumpy, denser near the skin, cut flat below"""
    def f(r, n):
        ph = r.uniform(0, 6.28, (lumps, 2)); q = r.normal(size=(n * 6, 3)); q /= np.linalg.norm(q, axis=1, keepdims=True); az, el = np.arctan2(q[:, 1], q[:, 0]), np.arcsin(q[:, 2]); k = 1 + sum(.10 * np.sin((i % 4 + 1) * az + ph[i, 0]) * np.cos((i % 3 + 1) * el * 2 + ph[i, 1]) for i in range(lumps)); rad = r.uniform(hollow ** 3, 1, n * 6) ** (1 / 3) * k; p = q * rad[:, None]; p = p[p[:, 2] > low][:n]; return p * [rx, ry, rz] + c
    return f
# ---- species
def kachnar(seed=1, h=5.6, name='kachnar'):
    """several stems from the ground, wide light crown"""
    c = bpy.data.collections.get('tree_' + name + str(seed))
    if c: return c
    r = np.random.default_rng(seed); z = h * .34; L = [[(0, 0, 0), (.05, .02, z * .5), (.02, .06, z)]]
    for i in range(5): a = i * 1.257 + r.normal(0, .25); q = h * r.uniform(.2, .30); s = r.uniform(.5, 1); L.append([(.03 * s, .03, z * s), (math.cos(a) * q * .45, math.sin(a) * q * .45, z * s + h * .14), (math.cos(a) * q, math.sin(a) * q, z * s + h * .30)])
    P, par = grow(seed, ellipsoid((0, 0, h * .66), h * .43, h * .43, h * .32), L, 2100, h * .026, h * .24, h * .058); return make_tree(name + str(seed), 'kachnar', P, par, h * .017, 'bark_smooth', seed=seed, tw=2, droop=.2, scale=1.0)
def jacaranda(seed=2, h=7.5):
    c = bpy.data.collections.get(f'tree_jac{seed}')
    if c: return c
    r = np.random.default_rng(seed); z = h * .30; L = [[(0, 0, 0), (.08, -.03, z * .6), (.0, .05, z), (-.1, .1, h * .5)]]
    for i in range(5): a = i * 1.3 + r.normal(0, .3); q = h * r.uniform(.2, .28); b = z * r.uniform(.8, 1.3); L.append([(0, .02, b), (math.cos(a) * q * .5, math.sin(a) * q * .5, b + h * .13), (math.cos(a) * q, math.sin(a) * q, b + h * .30)])
    P, par = grow(seed, ellipsoid((0, 0, h * .69), h * .44, h * .44, h * .30, low=-.5), L, 1900, h * .024, h * .24, h * .056); return make_tree(f'jac{seed}', 'jacaranda', P, par, h * .019, 'bark_oak', seed=seed, tw=2, every=1.7, droop=.15, upb=.3, scale=1.0)
def ficus(seed=3, h=6.0):
    c = bpy.data.collections.get(f'tree_fic{seed}')
    if c: return c
    r = np.random.default_rng(seed); z = h * .28; L = [[(0, 0, 0), (.04, .03, z * .6), (.0, .0, z), (.05, .0, h * .55)]]
    for i in range(6): a = i * 1.05 + r.normal(0, .3); q = h * r.uniform(.15, .24); b = z * r.uniform(.8, 1.4); L.append([(0, 0, b), (math.cos(a) * q * .5, math.sin(a) * q * .5, b + h * .13), (math.cos(a) * q, math.sin(a) * q, b + h * .3)])
    P, par = grow(seed, ellipsoid((0, 0, h * .64), h * .33, h * .33, h * .34, low=-.75), L, 2300, h * .025, h * .22, h * .05); return make_tree(f'fic{seed}', 'ficus', P, par, h * .017, 'bark_smooth', seed=seed, tw=3, scale=1.05)
def silver_oak(seed=4, h=14.0):
    """tall, conical, one stem with whorls of rising branches"""
    c = bpy.data.collections.get(f'tree_oak{seed}')
    if c: return c
    r = np.random.default_rng(seed); L = [[(0, 0, 0), (.06, .0, h * .3), (-.05, .06, h * .6), (.03, .02, h * .97)]]; z = h * .16; a = 0
    while z < h * .92: w = h * .20 * (1 - (z / h) ** 1.5) * r.uniform(.7, 1.1); a += 2.4 + r.normal(0, .3); L.append([(0, 0, z), (math.cos(a) * w * .55, math.sin(a) * w * .55, z + w * .30), (math.cos(a) * w, math.sin(a) * w, z + w * .78)]); z += h * .030
    def env(r, n):
        z = h * (.17 + .83 * r.random(n * 2) ** .85); w = h * .205 * (1 - (z / h) ** 1.7) + .15; a = r.uniform(0, 6.28, n * 2); w *= 1 + .22 * np.sin(z * 2.1 + a * 2) + .15 * np.sin(z * 5 - a); q = np.sqrt(r.uniform(.12, 1, n * 2)) * w; return np.stack([q * np.cos(a), q * np.sin(a), z], 1)[:n]
    P, par = grow(seed, env, L, 2600, h * .014, h * .12, h * .032, up=.15); return make_tree(f'oak{seed}', 'oak', P, par, h * .0135, 'bark_oak', seed=seed, tw=2, scale=1.5, lmax=5)
def pine(seed=5, h=12.0):
    """chir pine: bare lower stem, open crown, tufts of long needles"""
    c = bpy.data.collections.get(f'tree_pine{seed}')
    if c: return c
    r = np.random.default_rng(seed); L = [[(0, 0, 0), (.1, .0, h * .35), (-.02, .1, h * .7), (.05, .05, h * .98)]]; z = h * .38; a = 0
    while z < h * .95: w = h * .20 * (1 - ((z / h - .3) / .75) ** 2) * r.uniform(.7, 1.15) + .2; a += 2.4 + r.normal(0, .4); L.append([(0, 0, z), (math.cos(a) * w * .6, math.sin(a) * w * .6, z + w * .02), (math.cos(a) * w, math.sin(a) * w, z + w * .25)]); z += h * .028
    def env(r, n):
        q = np.array(L[1:], dtype=object); i = r.integers(0, len(L) - 1, n); t = r.uniform(.35, 1.05, n)[:, None]; A = np.array([L[k + 1] for k in i], float); p = A[:, 1] + (A[:, 2] - A[:, 1]) * t; return p + r.normal(0, h * .026, (n, 3)) * [1, 1, .6]
    P, par = grow(seed, env, L, 1300, h * .015, h * .10, h * .034, up=.2); return make_tree(f'pine{seed}', 'pine', P, par, h * .015, 'bark_pine', seed=seed, tw=3, scale=1.75, lmax=3, upb=.5)
def young(seed=6, h=2.6):
    """street tree of the first year: thin stem, small crown"""
    c = bpy.data.collections.get(f'tree_young{seed}')
    if c: return c
    r = np.random.default_rng(seed); L = [[(0, 0, 0), (.02, .01, h * .5), (.0, .03, h * .95)]]
    for i in range(6): a = i * 2.4; b = h * (.5 + .07 * i); L.append([(0, .01, b), (math.cos(a) * .18, math.sin(a) * .18, b + .16), (math.cos(a) * .34, math.sin(a) * .34, b + .42)])
    P, par = grow(seed, ellipsoid((0, 0, h * .78), .52, .52, h * .28, low=-.9), L, 260, .06, .6, .13, bend=.12); return make_tree(f'young{seed}', 'kachnar', P, par, .017, 'bark_smooth', seed=seed, tw=1, scale=.85, lmax=3, flare=.3)
def shrub(kind='shrub', seed=1, h=.8, w=.5):
    c = bpy.data.collections.get(f'tree_{kind}s{seed}')
    if c: return c
    r = np.random.default_rng(seed); L = [[(0, 0, 0), (0, 0, h * .2)]]
    for i in range(7): a = i * .9 + r.normal(0, .2); L.append([(0, 0, h * .05), (math.cos(a) * w * .35, math.sin(a) * w * .35, h * .35), (math.cos(a) * w * .6, math.sin(a) * w * .6, h * .7)])
    P, par = grow(seed, ellipsoid((0, 0, h * .55), w, w, h * .5, .3, -.9), L, 420, .05, .5, .10); return make_tree(f'{kind}s{seed}', kind, P, par, .016, 'bark_smooth', seed=seed, tw=2, lmax=4, flare=0)
def palm(seed=7, h=3.6):
    """bottle palm: swollen grey stem, green shaft, few arching fronds"""
    c = hidden(f'tree_palm{seed}')
    if len(c.objects): return c
    z = np.linspace(0, h * .5, 26); R = .13 + .16 * np.exp(-((z - h * .13) / (h * .17)) ** 2); lathe('palmstem', 'bark_palm', [(a * (1 + .02 * (i % 2)), b) for i, (a, b) in enumerate(zip(R, z))] + [(0, h * .5)], sides=24, col=c); lathe('palmshaft', 'leaf_palm', [(.13, h * .5), (.12, h * .56), (.075, h * .68), (.03, h * .72), (0, h * .73)], sides=16, col=c); Lf = Leaves(seed); r = Lf.r
    for i in range(8):
        a = i * .785 + r.normal(0, .12); el = r.uniform(.7, 1.25); L = r.uniform(1.5, 1.9); t = np.linspace(0, 1, 14); d = np.array([math.cos(a), math.sin(a), 0]); X = np.cos(el) * L * t + .32 * L * t ** 2; Z = np.sin(el) * L * t - .78 * L * t ** 2.2; C = d * X[:, None] + np.array([0, 0, 1.]) * (Z[:, None] + h * .69); Lf.stem(C, .014, .004); sd = np.array([-d[1], d[0], 0]); col = r.random(3)
        for q in range(46):
            u = .16 + .84 * q / 45; b = np.array([np.interp(u, t, C[:, e]) for e in range(3)]); tg = np.array([np.interp(min(1, u + .05), t, C[:, e]) for e in range(3)]) - b; tg /= np.linalg.norm(tg) + 1e-9 if u < .98 else 1
            for sg in (-1, 1): Lf.blade(b, sd * sg * .85 + tg * .6 + [0, 0, .5], [0, 0, 1.], .46 * math.sin(math.pi * (.12 + .8 * u)) ** .6, .024, (.5, 1, .9, .6, .05), .55, .3, col * .8 + r.random(3) * .2)
    Lf.mesh('palmleaf', 'leaf_palm', c); return c

# ------------------------------------------------------------------ grass and low plants
def tufts(kind):
    c = hidden('tf_' + kind)
    if len(c.objects): return c
    for k in range(6):
        Lf = Leaves(k * 7 + len(kind)); r = Lf.r; N, L0, L1, w, sp, lean = {'lawn': (70, .025, .058, .0034, .085, .5), 'dry': (46, .06, .26, .0030, .07, .55), 'green': (40, .05, .17, .0036, .07, .6), 'orn': (150, .45, .85, .0050, .07, .55), 'strap': (34, .28, .5, .020, .05, .75), 'agave': (26, .30, .46, .055, .03, .8), 'trail': (0, 0, 0, 0, 0, 0)}[kind]
        for i in range(N):
            a = r.uniform(0, 6.28); q = sp * math.sqrt(r.random()); o = [q * math.cos(a), q * math.sin(a), -.01]; a2 = a + r.normal(0, .7); el = 1.57 - lean * r.random() ** .7 * 1.1; d = [math.cos(a2) * math.cos(el), math.sin(a2) * math.cos(el), math.sin(el)]; L = r.uniform(L0, L1); up = [-math.cos(a2) * math.sin(el), -math.sin(a2) * math.sin(el), math.cos(el)]
            Lf.blade(o, d, up, L, w * r.uniform(.7, 1.2), (.7, 1, .85, .5, .05) if kind != 'agave' else (.55, .9, 1, .7, .03), r.uniform(.1, .75) if kind != 'agave' else r.uniform(-.15, .1), .25)
        if kind == 'orn':
            for i in range(14):
                a = r.uniform(0, 6.28); el = r.uniform(1.0, 1.45); L = r.uniform(.95, 1.25); t = np.linspace(0, 1, 7)[:, None]; d = np.array([math.cos(a) * math.cos(el), math.sin(a) * math.cos(el), math.sin(el)]); C = d * L * t - np.array([0, 0, 1.]) * .16 * L * t ** 3; Lf.stem(C, .0018, .0010)
        o = Lf.mesh(f'tf_{kind}{k}', {'lawn': 'grass_lawn', 'dry': 'grass_dry', 'green': 'grass_green', 'orn': 'grass_orn', 'strap': 'leaf_shrub', 'agave': 'leaf_agave'}[kind], c)
        if kind == 'orn':                                                   # soft flower spikes
            pl = Leaves(k + 50); r2 = np.random.default_rng(k * 7 + 3)
            for i in range(14):
                a = r2.uniform(0, 6.28); el = r2.uniform(1.05, 1.42); L = r2.uniform(.9, 1.2); d = np.array([math.cos(a) * math.cos(el), math.sin(a) * math.cos(el), math.sin(el)])
                for q in range(46): t = .80 + .2 * q / 46; b = d * L * t - np.array([0, 0, 1.]) * .16 * L * t ** 3; v = r2.normal(size=3) + d * 1.1; pl.blade(b, v, d, .024 * (1.15 - abs(q / 23 - 1) * .6), .0022, (1, .8, .2), .1, 0)
            q = pl.mesh('tmp', 'plume', c); bpy.context.view_layer.update(); import bmesh; bm = bmesh.new(); bm.from_mesh(o.data); n = len(bm.faces); bm.from_mesh(q.data); bm.faces.ensure_lookup_table()
            for f in bm.faces[n:]: f.material_index = 1
            bm.to_mesh(o.data); bm.free(); o.data.materials.append(mat('plume')); bpy.data.objects.remove(q)
    return c
def spread(name, kind, x0, x1, y0, y1, n, zf, scl=(.8, 1.25), keep=None, seed=1, tilt=.12):
    r = np.random.default_rng(seed); X, Y = r.uniform(x0, x1, n), r.uniform(y0, y1, n)
    if keep is not None: k = keep(X, Y, r); X, Y = X[k], Y[k]
    P = np.stack([X, Y, zf(X, Y)], 1); m = len(P); return scatter(name, tufts(kind), P, np.stack([r.normal(0, tilt, m), r.normal(0, tilt, m), r.uniform(0, 6.28, m)], 1), r.uniform(*scl, m) if not callable(scl) else scl(P[:, 0], P[:, 1], r))
def verge(young_state):
    """grass strip between kerb and footpath, same in all states"""
    zf = lambda x, y: .128 + .012 * field(x, y, 6, 2, 8) + .02 * np.clip(1 - np.abs((y + 2.05) / .5) ** 4, 0, 1); from street import GX0, GX1
    out = lambda X, Y, r: ((X < GX0 - .52) | (X > GX1 + .55)) & (field(X, Y, 5, 1.8, 41) + r.normal(0, .5, len(X)) > -1.0)
    spread('vg1', 'lawn', -16, 12, -2.6, -1.56, 5200, zf, (.8, 1.7), out, 3); spread('vg2', 'green', -16, 12, -2.6, -1.56, 420, zf, (.3, .7), out, 4); spread('vg3', 'dry', -16, 12, -2.6, -1.56, 260, zf, (.25, .5), out, 5)
def open_grass(zf):
    """dry-green grass of the open land: patches, bare soil between, blades near the camera"""
    dens = lambda X, Y: .55 * field(X, Y, 22, 2.2, 51) + .45 * field(X, Y, 6, 1.8, 52)
    k1 = lambda X, Y, r: dens(X, Y) + r.normal(0, .40, len(X)) > -.18; k2 = lambda X, Y, r: dens(X, Y) + .5 * field(X, Y, 14, 2, 53) + r.normal(0, .4, len(X)) > .22; s1 = lambda x, y, r: np.clip(.75 + .28 * dens(x, y), .35, 1.5) * r.uniform(.6, 1.25, len(x))
    n = 1.0; spread('og1', 'dry', -22, 16, .05, 28, int(30000 * n), zf, s1, k1, 1, .2); spread('og2', 'green', -22, 16, .05, 28, int(26000 * n), zf, s1, k2, 2, .2); spread('og3', 'dry', -22, 16, .05, 28, 700, zf, (1.3, 2.4), k2, 7, .15); spread('og4', 'lawn', -22, 16, .05, 14, 16000, zf, (.8, 1.8), k1, 8)
    flat = lambda x, y: 0 * x; side = lambda x, y: 0 * x + .1; spread('og7', 'dry', -62, -22.6, .3, 28, 16000, side, (.9, 1.6), k1, 9); spread('og8', 'green', -62, -22.6, .3, 28, 15000, side, (.9, 1.6), k2, 10)
    spread('og5', 'dry', -80, 40, 28, 130, 42000, flat, (1.0, 2.4), k1, 5); spread('og6', 'green', -80, 40, 28, 130, 22000, flat, (1.0, 2.6), k2, 6)
