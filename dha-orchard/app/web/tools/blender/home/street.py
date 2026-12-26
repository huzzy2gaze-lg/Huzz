"""Street, verge, footpath, lamp posts, the plot (open land), the front wall and gate, garden ground, neighbours."""
from common import *
from materials import ST
import plants
W, DP = 15.24, 27.43                                       # plot
GX0, GX1 = 1.95, 6.45                                      # gate opening
Z_FP, Z_GARDEN, Z_FLOOR = .15, .30, .60                    # footpath, garden, house floor

def terrain_grid(name, m, x0, x1, y0, y1, step, zf, smooth=True):
    nx, ny = int(round((x1 - x0) / step)) + 1, int(round((y1 - y0) / step)) + 1; X, Y = np.meshgrid(np.linspace(x0, x1, nx), np.linspace(y0, y1, ny), indexing='ij'); Z = zf(X, Y)
    i, j = np.meshgrid(np.arange(nx - 1), np.arange(ny - 1), indexing='ij'); a = (i * ny + j).ravel(); return mesh_np(name, np.stack([X, Y, Z], -1).reshape(-1, 3), np.stack([a, a + ny, a + ny + 1, a + 1], 1), m, smooth=smooth)

def street():
    collection('street')
    terrain_grid('asphalt', 'asphalt', -70, 62, -12.35, -2.88, .25, lambda x, y: .055 * (1 - ((y + 7.6) / 4.75) ** 2) + .004 * field(x, y, 14, 2.2, 5))
    # kerbs in 0.9 m stones, lowered at the drive
    b = Batch('kerbs', 'kerb', .012)
    for s, yc in ((0, -2.9), (1, -12.64)):
        x = -70.0
        while x < 62:
            d = not s and GX0 - .6 < x + .45 < GX1 + .6; r = abs(x + .45 - (GX0 + GX1) / 2) - (GX1 - GX0) / 2; top = .155 if s or r > .7 else .05 if r < 0 else .10
            jit = b.r.uniform(-.003, .003); b.box(x + .003, x + .894, yc, yc + .29, -.25, top + jit); x += .9
    b.done()
    # gutter drain near the drive
    b = Batch('drain', 'steel_dark', .003); X = -3.4
    b.box(X, X + .62, -3.32, -2.95, .0, .012); [b.box(X + .04 + i * .055, X + .065 + i * .055, -3.29, -2.98, .008, .02) for i in range(10)]; b.done()
    # manhole cover
    lathe('manhole', 'steel_dark', [(0, .060), (.29, .060), (.30, .056), (.31, .056), (.33, .061), (.36, .061), (.37, .04)], (-1.9, -7.2, .0), 40)
    # footpath and drive crossing: interlocking pavers 200 x 100, two herringbone directions
    b = Batch('pavers', 'paver', .004); r = random.Random(4)
    for iy in range(14):
        y = -1.47 + iy * .105; x = -26 + (iy % 2) * .1
        while x < 17:
            if y + .1 < .0: b.box(x + .002, x + .198, y + .002, y + .102, .08, Z_FP + r.gauss(0, .0011))
            x += .2
    M = lambda x: 0
    for ix in range(int((GX1 - GX0 + 1.0) / .105)):                      # crossing over the verge, slopes to the kerb
        x = GX0 - .5 + ix * .105; y = -2.6 + (ix % 2) * .1 - .1
        while y < -1.5:
            y0, y1 = max(y, -2.6), min(y + .2, -1.5)
            if y1 - y0 > .04: t = ((y0 + y1) / 2 + 2.6) / 1.1; z = .055 + (Z_FP - .055) * t; b.box(x + .002, x + .103, y0 + .002, y1 - .002, z - .07, z + r.gauss(0, .001))
            y += .2
    for xb in (GX0 - .60, GX1 + .50): b.box(xb, xb + .10, -2.62, -1.5, -.05, Z_FP + .012, bevel=.008)
    b.done(); box('verge_bed', 'soil', -70, 62, -2.62, -1.5, -.1, .045, bevel=0); box('footpath_bed', 'mortar', -70, 62, -1.5, 0, -.1, Z_FP - .012, bevel=0)
    for xa, xb, n in ((-70, -26, 'l'), (17, 62, 'r')): box('footpath_far_' + n, 'paver', xa, xb, -1.5, 0, 0, Z_FP, bevel=0)
    b = Batch('edging', 'kerb', .006); x = -30.0
    while x < 20:
        if not (GX0 - .6 < x + .3 < GX1 + .5): b.box(x + .002, x + .598, -1.555, -1.49, .0, Z_FP + .012)
        x += .6
    b.done()
    vz = lambda x, y: .125 + .012 * field(x, y, 6, 2, 8) + .02 * np.clip(1 - np.abs((y + 2.05) / .5) ** 4, 0, 1)
    terrain_grid('verge_l', 'soil', -30, GX0 - .55, -2.62, -1.53, .1, vz); terrain_grid('verge_r', 'soil', GX1 + .55, 20, -2.62, -1.53, .1, vz)
    # the other side of the street stays out of the picture but catches light and shows in reflections
    box('far_side', 'ground_far', -70, 62, -60, -12.35, -.3, .14, bevel=0)
    lamp_post(-6.6, -2.12); lamp_post(20.5, -2.12)
    if ST['state'] == 'night':                                              # lamps on the camera side of the street, out of the picture
        for x in (6.5, -20): area(f'opp{x}', (x, -11.3, 7.4), (x, -10.2, 0), .15, .4, 150, 3600, 165)
def lamp_post(x, y, energy=1.0, detail=True, name='lamp'):
    """a plain tapered steel pole with a flat LED head over the road"""
    tube(name + 'pole', 'zinc', [(x, y, .1), (x, y, .9), (x, y, .95), (x, y, 7.2)], [.075, .075, .055, .04], 16); lathe(name + 'base', 'zinc', [(0, .19), (.12, .19), (.13, .17), (.13, .12)], (x, y, 0), 16)
    a = np.linspace(0, 1, 9); tube(name + 'arm', 'zinc', np.stack([a * 0 + x, y - 1.35 * a, 7.15 + .32 * np.sin(a * np.pi / 2)], 1), .028, 10)
    box(name + 'head', 'zinc', x - .11, x + .11, y - 1.85, y - 1.25, 7.44, 7.50, bevel=.015); box(name + 'led', 'glow_street' if ST['state'] == 'night' else 'white', x - .075, x + .075, y - 1.80, y - 1.35, 7.43, 7.441, bevel=0)
    if ST['state'] == 'night': o = area(name + 'L', (x, y - 1.55, 7.42), (x, y - 1.35, 0), .15, .4, 95 * energy, 3300, 150)
def far_land():
    collection('far'); r = random.Random(9)
    terrain_grid('land', 'ground_far', -1500, 1500, 28.0, 3200, 40, lambda x, y: 0 * x - .05); terrain_grid('land_l', 'ground_far', -1500, -23, .02, 28, 28, lambda x, y: 0 * x + .1); terrain_grid('land_r', 'ground_far', 23, 1500, .02, 28, 28, lambda x, y: 0 * x + .1)

# ------------------------------------------------------------------ state 1: open land
def plot_z(x, y):
    e = np.clip(y / 1.2, 0, 1); return .135 + e * (.05 + .045 * field(x, y, 20, 2.4, 11) + .016 * field(x, y, 5, 2.0, 12)) + .006 * field(x, y, 1.2, 1.6, 13) * e
def open_plot():
    collection('plot'); terrain_grid('plot_ground', 'soil', -23, 23, 0, 28, .12, plot_z); plants.open_grass(plot_z)
    b = Batch('pegs', 'peg', .006); hw = W / 2; C = [(-hw + .06, .12), (hw - .06, .12), (hw - .06, DP), (-hw + .06, DP)]
    for x, y in C:
        z = float(plot_z(np.array(x), np.array(y))); b.box(x - .05, x + .05, y - .05, y + .05, z - .1, z + .62, bevel=.008)
    b.done(); P_ = []
    for k in range(4):
        (xa, ya), (xb, yb) = C[k], C[(k + 1) % 4]; t = np.linspace(0, 1, 30); X, Y = xa + (xb - xa) * t, ya + (yb - ya) * t; za, zb = [float(plot_z(np.array(q[0]), np.array(q[1]))) + .55 for q in (C[k], C[(k + 1) % 4])]
        tube(f'string{k}', 'goldline', np.stack([X, Y, za + (zb - za) * t - .02 * 4 * t * (1 - t)], 1), ST.get('line', .020) * (1 if k != 2 else 1.3), 8)
    b = Batch('stakes_small', 'stake', .003)                                # mid pegs that carry the string
    for k, n in ((0, 3), (1, 4), (3, 4)):
        for i in range(1, n):
            (xa, ya), (xb, yb) = C[k], C[(k + 1) % 4]; x, y = xa + (xb - xa) * i / n, ya + (yb - ya) * i / n; z = float(plot_z(np.array(x), np.array(y))); b.box(x - .015, x + .015, y - .015, y + .015, z - .1, z + .52)
    b.done()

# ------------------------------------------------------------------ front wall, gate, garden ground
def garden_z(x, y): return Z_GARDEN + .012 * field(x, y, 5, 2.2, 21) + .03 * np.clip((y - .3) / 2, 0, 1) - .03
def front():
    collection('front'); T = 1.32; zf = Z_FP
    # calm plaster panel on the left, then a low stone base with steel fins, stone gate piers
    solid('wall_solid', 'plaster', [(-W / 2, -4.55, 0, .2, .0, T)], bevel=.008); Batch('wall_cope', 'coping', .007).box(-W / 2 - .0, -4.53, -.03, .23, T, T + .05).box(-4.53, GX0 - .47, -.03, .23, .50, .55).box(GX1 + .42, W / 2, -.03, .23, T, T + .05).done()
    clad('wall_stone', [(-4.55, 0, 0), (1, 0, 0), (0, -1, 0)], GX0 - .45 + 4.55, .50, z0=.10, seed=3, th=.03); solid('wall_core', 'mortar', [(-4.55, GX0 - .45, .001, .2, 0, .50)], bevel=0)
    f = Batch('fins', 'bronze', .002); x = -4.46
    while x < GX0 - .5: f.box(x, x + .010, .075, .115, .55, T + .02); x += .105
    f.box(-4.53, GX0 - .46, .07, .12, T + .02, T + .035).box(-4.53, GX0 - .46, .07, .12, .575, .59).done()
    for x0, x1, s in ((GX0 - .45, GX0, 5), (GX1, GX1 + .45, 6)):
        clad('pier%d' % s, [(x0 - .0, -.0, 0), (1, 0, 0), (0, -1, 0)], x1 - x0, 1.62, z0=.10, seed=s, th=.03); clad('pierb%d' % s, [(x1, 0, 0), (0, 1, 0), (1, 0, 0)], .45, 1.62, z0=.10, seed=s + 10, th=.03); clad('pierc%d' % s, [(x0, .45, 0), (0, -1, 0), (-1, 0, 0)], .45, 1.62, z0=.10, seed=s + 20, th=.03)
        box('piercore%d' % s, 'mortar', x0 + .001, x1 - .001, .001, .45, 0, 1.62, bevel=0); box('piercap%d' % s, 'coping', x0 - .05, x1 + .05, -.05, .5, 1.62, 1.68, bevel=.008)
    solid('wall_right', 'plaster', [(GX1 + .45, W / 2, 0, .2, 0, T)], bevel=.008)
    # letter box, bell and lamp on the left pier
    x = GX0 - .225; Batch('letterbox', 'steel_dark', .004).box(x - .14, x + .14, -.055, -.02, .92, 1.22).box(x - .12, x + .12, -.062, -.05, 1.13, 1.17).done(); box('letterslot', 'black', x - .105, x + .105, -.064, -.06, 1.142, 1.158, bevel=0)
    # gate: two leaves of vertical teak boards in a steel frame, open to the inside
    for hx, sg in ((GX0 + .04, 1), (GX1 - .04, -1)):
        a = math.radians(96 if sg > 0 else 88); M = Matrix.Translation((hx, .30, 0)) @ Matrix.Rotation(a if sg > 0 else -a, 4, 'Z') @ Matrix.Scale(sg, 4, (1, 0, 0)); L = 2.18; g = Batch(f'gate{sg}', 'steel_dark', .003)
        for q in ((0, .06, 1.62), (L - .06, L, 1.62)): g.box(q[0], q[1], -.025, .025, .24, q[2], M)
        g.box(0, L, -.025, .025, .24, .30, M).box(0, L, -.025, .025, 1.56, 1.62, M).done(); t = Batch(f'gateboards{sg}', 'teak', .003); x = .075
        while x < L - .12: t.box(x, x + .058, -.018, .018, .30, 1.56, M); x += .07
        t.done(); box(f'gatehandle{sg}', 'steel', L - .11, L - .085, -.07, -.045, .85, 1.25, M, bevel=.006)
    # side walls to the neighbours
    for s in (-1, 1):
        xa = s * W / 2 - .1; solid(f'side{s}', 'plaster_warm', [(xa, xa + .2, .2, DP, 0, 1.75)], bevel=.008); box(f'sidecope{s}', 'coping', xa - .03, xa + .23, .2, DP, 1.75, 1.80, bevel=.007)
def drive():
    """large concrete slabs with narrow grass joints, stone path, planting beds, gravel strip"""
    collection('front'); b = Batch('driveslabs', 'coping', .006); r = random.Random(2); y = .02
    while y < 9.4:
        x = GX0 - .05
        for w in (1.12, 1.12, 1.12, 1.12):
            f = lambda q: Z_FP + (.33 - Z_FP) * min(1, q / 2.6); za, zb = f(y), f(y + .75); M = Matrix.Translation((x, y, za + r.gauss(0, .0015))) @ Matrix.Rotation(math.atan2(zb - za, .75), 4, 'X'); b.box(.008, w - .008, .008, .742, -.1, 0, M); x += w
        y += .75
    b.done(); terrain_grid('garden', 'soil', -W / 2 + .1, W / 2 - .1, .2, DP, .15, lambda x, y: np.where((x > GX0 - .1) & (x < GX1 + .05) & (y < 9.6), .10 + .16 * np.clip(y / 2.6, 0, 1), garden_z(x, y)))
    s = Batch('steps', 'coping', .006)
    for i in range(6): s.box(-1.1, .1, .45 + i * .62, .45 + i * .62 + .46, .2, .34)                          # stepping stones to the stair tower
    for i in range(4): s.box(.55 + i * .62 - 2 * .62 + .9, .55 + i * .62 - 2 * .62 + 1.38, 2.35, 2.95, .2, .345) if i > 1 else None
    s.done()

def clad(name, frame, L, H, z0=0.0, holes=(), seed=1, th=.03, m='stone', sw=.60, sh=.30, joint=.004, fine=.045):
    """split-face stone slabs on a wall. frame = (origin, direction along the wall, outward normal); holes = (u0,u1,z0,z1)"""
    o, u, n = (np.array(v, float) for v in frame); r = np.random.default_rng(seed); zs = sorted({0.0, H} | {round(k * sh, 4) for k in range(1, int(H / sh) + 1)} | {round(h[k], 4) for h in holes for k in (2, 3) if 0 < h[k] < H}); zs = [z for i, z in enumerate(zs) if i == 0 or z - zs[i - 1] > .02 or z == H]
    V, F, UV, R = [], [], [], []; nv = 0
    for a, b in zip(zs[:-1], zs[1:]):
        c = int(((a + b) / 2) / sh); off = (0, .5, .22, .72, .38)[c % 5] * sw; cuts = [0.0]; x = off - sw
        while x < L:
            x += sw * (1 if r.random() < .72 else .62)
            if .12 < x < L - .12: cuts.append(x)
        cuts.append(L)
        for h in holes:
            if a + 1e-4 < h[3] and b - 1e-4 > h[2]: cuts = [q for q in cuts if not (h[0] - .1 < q < h[1] + .1) or q in (0, L)] + [h[0], h[1]]
        cuts = sorted(set(cuts))
        for p, q in zip(cuts[:-1], cuts[1:]):
            mid = (p + q) / 2, (a + b) / 2
            if q - p < .02 or any(h[0] < mid[0] < h[1] and h[2] < mid[1] < h[3] for h in holes): continue
            p1, q1, a1, b1 = p + joint / 2, q - joint / 2, a + joint / 2, b - joint / 2; nu, nw = max(2, int((q1 - p1) / fine)), max(2, int((b1 - a1) / fine)); us = np.r_[p1, p1 + .004, np.linspace(p1 + .02, q1 - .02, nu), q1 - .004, q1]; ws = np.r_[a1, a1 + .004, np.linspace(a1 + .02, b1 - .02, nw), b1 - .004, b1]
            Uu, Ww = np.meshgrid(us, ws, indexing='ij'); ox, oy = r.random(2) * 8; d = th + r.uniform(-.006, .009) + r.uniform(-.006, .006) * (Uu - mid[0]) / .3 + .0042 * field(Uu + ox, Ww * 1.6 + oy, 2.0, 1.6, 31) + .0025 * field(Uu + oy, Ww + ox, .8, 1.2, 32)
            d[[0, -1], :] = d[:, [0, -1]] = 0; d[1, 1:-1] -= .005; d[-2, 1:-1] -= .005; d[1:-1, 1] -= .005; d[1:-1, -2] -= .005
            v = o + u * Uu[..., None] + np.array([0, 0, 1.]) * (z0 + Ww[..., None]) + n * d[..., None]; A, B = Uu.shape; i, j = np.meshgrid(np.arange(A - 1), np.arange(B - 1), indexing='ij'); k = (i * B + j).ravel() + nv
            f = np.stack([k, k + B, k + B + 1, k + 1], 1)
            if np.dot(np.cross(u, [0, 0, 1.]), n) < 0: f = f[:, ::-1]
            V.append(v.reshape(-1, 3)); F.append(f); R.append(np.repeat(r.random((1, 3)), len(f), 0)); nv += A * B
    ob = mesh_np(name, np.concatenate(V), np.concatenate(F), m, rnd=np.concatenate(R), smooth=True); return ob

# ------------------------------------------------------------------ neighbours: plainer, darker, each one different
def neighbours():
    collection('neigh'); on = {'dusk': 1.0, 'night': 1.0}[ST['state']]
    def window(n, x0, x1, y, z0, z1, axis='y', lit=0.0, k=2700, curtain=True, blind=False, deep=3.3):
        """a window in a wall that faces south (axis y) or east (axis x, then x0,x1 run along y and y is the x of the wall)"""
        M = Matrix() if axis == 'y' else Matrix.Translation((y, 0, 0)) @ Matrix.Rotation(math.pi / 2, 4, 'Z') if axis == 'x' else Matrix.Translation((y, x0 + x1, 0)) @ Matrix.Rotation(-math.pi / 2, 4, 'Z'); yy = y if axis == 'y' else 0
        f = Batch(n + 'f', 'frame', .003); w = .06
        for q in ((x0, x0 + w), (x1 - w, x1), ((x0 + x1) / 2 - w / 2, (x0 + x1) / 2 + w / 2)): f.box(q[0], q[1], yy + .16, yy + .22, z0, z1, M)
        f.box(x0, x1, yy + .16, yy + .22, z0, z0 + w, M).box(x0, x1, yy + .16, yy + .22, z1 - w, z1, M).done()
        V = np.array([[x0, yy + .19, z0], [x1, yy + .19, z0], [x1, yy + .19, z1], [x0, yy + .19, z1]]); M_ = np.array(M); mesh_np(n + 'g', V @ M_[:3, :3].T + M_[:3, 3], [[0, 1, 2, 3]], 'glass')
        solid_ = [(x0 - .02, x1 + .02, yy + .26, yy + deep, z0 - .02, z1 + .02)]; o = solid(n + 'room', 'paint', solid_, [(x0, x1, yy + .2, yy + deep - .05, z0, z1)], bevel=0); o.matrix_world = M
        if curtain: curtain_np(n + 'c', x0 + .03, x0 + (x1 - x0) * .3, yy + .36, z0, z1, M=M); curtain_np(n + 'd', x1 - (x1 - x0) * .22, x1 - .03, yy + .36, z0, z1, M=M)
        if blind: curtain_np(n + 'b', x0 + .03, x1 - .03, yy + .34, z0, z1, m='sheer', M=M)
        if lit: at = M @ Vector(((x0 + x1) / 2, yy + deep * .5, z1 - .05)); area(n + 'L', at, at - Vector((0, 0, 1)), max(.5, (x1 - x0) * .5), deep * .3, lit * on, k)
    nw = window
    # left neighbour: plaster and dark brick volumes, seen from its east side
    X = -9.2; solid('nl_main', 'plaster_grey', [(-21, X, 6.2, 20, 0, 7.1), (-21, X, 6.2, 20, 7.1, 7.45)], [(-20.8, X - .2, 6.4, 19.8, 7.1, 8), (-16.2, -13.0, 6.0, 9.6, 4.3, 6.6), (-19.8, -17.4, 6.0, 9.6, 4.3, 6.6), (X - 3.4, X + .1, 9.8, 11.6, 4.4, 6.5), (X - 3.4, X + .1, 14, 15.2, 4.9, 6.4)], bevel=.01)
    solid('nl_low', 'plaster_dark', [(-15.8, X - .0, 3.6, 7.2, 0, 3.7)], [(-14.9, X - .8, 3.5, 7.0, 1.0, 3.2)], bevel=.01); solid('nl_slab', 'plaster', [(-16.6, X + .35, 3.0, 7.0, 3.7, 3.95)], bevel=.008); solid('nl_roof', 'plaster', [(-21.3, X + .4, 5.6, 20.3, 7.45, 7.62)], bevel=.008)
    solid('nl_mumty', 'plaster_grey', [(-19, -14.5, 12, 17, 7.4, 9.7), (-19.2, -14.3, 11.8, 17.2, 9.7, 9.85)], bevel=.01); lathe('nl_tank', 'plastic', [(0, 1.3), (.35, 1.28), (.55, 1.15), (.58, 1.0), (.58, .1), (.55, 0)], (-11.6, 15.5, 7.6), 28)
    nw('nl1', -14.9, X - .8, 3.66, 1.0, 3.2, lit=34, blind=False); nw('nl2', -16.2, -13.0, 6.2, 4.3, 6.6, lit=30, blind=True); nw('nl3', -19.8, -17.4, 6.2, 4.3, 6.6); nw('nl4', 9.8, 11.6, X, 4.4, 6.5, 'x', lit=26, k=2600, blind=True); nw('nl5', 14, 15.2, X, 4.9, 6.4, 'x')
    solid('nl_wall', 'plaster_dark', [(-22.8, -12.2, 0, .2, 0, 1.45), (-8.6, -W / 2, 0, .2, 0, 1.45)], bevel=.008); box('nl_cope', 'coping', -22.8, -12.2, -.03, .23, 1.45, 1.5, bevel=.007); box('nl_cope2', 'coping', -8.6, -W / 2 - .02, -.03, .23, 1.45, 1.5, bevel=.007)
    g = Batch('nl_gate', 'steel_dark', .003); [g.box(-12.15 + i * .12, -12.08 + i * .12, .08, .11, .25, 1.5) for i in range(30)]; g.box(-12.2, -8.6, .075, .115, .25, .3).box(-12.2, -8.6, .075, .115, 1.42, 1.48).done()
    # right neighbour: low and set back, its garden side toward us, so that the view stays open to the hills
    X = 11.4; Y = 12.5; solid('nr_main', 'plaster', [(X, 21, Y, 24, 0, 3.7), (X + 2.2, 21, Y + 1.2, 24, 3.7, 6.9)], [(X + .8, X + 4.6, Y - .1, Y + 3.4, .5, 3.0), (X + 2.9, X + 5.4, Y + 1.1, Y + 4.6, 4.5, 6.3), (X - .1, X + .75, Y + 1.5, Y + 3.7, 1.0, 2.9), (X + 2.1, X + 2.85, Y + 3, Y + 4.6, 4.6, 6.2)], bevel=.01)
    solid('nr_slab', 'plaster_warm', [(X - .5, 21.4, Y - 1.3, Y + 2.0, 3.7, 3.95), (X - .3, 21.3, Y + 1.0, 24.2, 3.7, 3.95), (X + 1.9, 21.3, Y + .5, 24.2, 6.9, 7.08)], bevel=.008); lathe('nr_col', 'steel_dark', [(.06, 0), (.06, 3.7)], (X - .2, Y - 1.05, 0), 16)
    nw('nr1', X + .8, X + 4.6, Y, .5, 3.0, lit=30); nw('nr2', X + 2.9, X + 5.4, Y + 1.2, 4.5, 6.3, lit=22, k=2900, blind=True); nw('nr3', Y + 1.5, Y + 3.7, X, 1.0, 2.9, 'w', lit=9, blind=True, deep=.72); nw('nr4', Y + 3, Y + 4.6, X + 2.2, 4.6, 6.2, 'w', deep=.62)
    solid('nr_wall', 'plaster_grey', [(W / 2 + .1, 22.8, 0, .2, 0, 1.42)], bevel=.008); box('nr_cope', 'coping', W / 2 + .1, 22.8, -.03, .23, 1.42, 1.47, bevel=.007)
    box('nl_ground', 'coping', -23, -W / 2 - .1, .02, 28, -.1, .17, bevel=0); terrain_grid('nr_ground', 'ground_far', W / 2 + .1, 23, .02, 28, .5, lambda x, y: .2 + 0 * x)
    # homes of the next street, behind
    r = random.Random(31)
    for i, x in enumerate((-49, -36, -23, -9.5, 30)):
        w, h, y = 11 + r.random() * 1.5, 6.6 + r.random(), 34 + r.random() * 3; m = r.choice(['plaster', 'plaster_warm', 'plaster_grey']); solid(f'bk{i}', m, [(x, x + w, y, y + 14, 0, h), (x + 2, x + 5.5, y + 3, y + 8, h, h + 2.3)], bevel=0)
        for k in range(3):
            a = x + 1 + k * 3.6; z = 4.2 if r.random() < .7 else 1.1; mesh_np(f'bkw{i}{k}', [[a, y - .01, z], [a + 1.9, y - .01, z], [a + 1.9, y - .01, z + 1.6], [a, y - .01, z + 1.6]], [[0, 1, 2, 3]], 'farwin' if r.random() < .55 else 'black')
def curtain_np(name, x0, x1, y, z0, z1, amp=.045, wave=.16, m='drape', M=None, seed=0):
    """hanging cloth with folds that open a little toward the floor"""
    n = max(12, int((x1 - x0) / wave * 14)); x = np.linspace(x0, x1, n); zs = np.linspace(z0 + .01, z1 - .02, 9); r = np.random.default_rng(abs(hash(name)) % 9999); ph = np.cumsum(np.full(n, (x1 - x0) / n * 2 * np.pi / wave) * (1 + .35 * np.interp(np.arange(n), np.linspace(0, n, 9), r.standard_normal(9)))); V = []
    for z in zs: k = 1 - .25 * (z - z0) / (z1 - z0); V.append(np.stack([x, y + amp * k * np.sin(ph) + .012 * np.sin(ph * .37 + z), np.full(n, z)], 1))
    V = np.stack(V, 0); i, j = np.meshgrid(np.arange(len(zs) - 1), np.arange(n - 1), indexing='ij'); a = (i * n + j).ravel(); V = V.reshape(-1, 3)
    if M is not None: M_ = np.array(M); V = V @ M_[:3, :3].T + M_[:3, 3]
    return mesh_np(name, V, np.stack([a, a + 1, a + n + 1, a + n], 1), m, smooth=True)
from materials import _M
_M['farwin'] = lambda g: g.out(g('Emission', {'Color': kelvin(2700), 'Strength': .9}))
