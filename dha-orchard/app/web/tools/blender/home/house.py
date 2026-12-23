"""The home. Three volumes: a stone stair tower, a plaster box that floats over the porch, a low living wing with a planted terrace."""
from common import *
from street import clad, curtain_np, Z_FLOOR
from materials import ST
F0, F1 = Z_FLOOR, 3.87                                      # floor levels
TX0, TX1, TY0, TY1, TZ = -1.75, 1.35, 3.3, 9.4, 8.2           # stone tower
WX0, WX1, WZ1 = -1.05, .55, 7.0                             # its tall window
BX0, BX1, BY0, BY1, BZ0, BZ1 = 1.35, 6.35, 3.75, 14.0, 3.45, 7.25   # floating box
LX0, LX1 = -6.15, -1.75                                     # living wing

def glazing(name, x0, x1, z0, z1, y, mull=(), trans=(), w=.055, d=.09, col='frame', pane=True):
    """window frame with set-back panes; mull = x positions, trans = z positions"""
    f = Batch(name + '_frame', col, .003); f.box(x0, x0 + w, y - d / 2, y + d / 2, z0, z1).box(x1 - w, x1, y - d / 2, y + d / 2, z0, z1).box(x0 + w, x1 - w, y - d / 2, y + d / 2, z0, z0 + w).box(x0 + w, x1 - w, y - d / 2, y + d / 2, z1 - w, z1)
    for x in mull: f.box(x - w / 2, x + w / 2, y - d / 2 + .004, y + d / 2 - .004, z0 + w, z1 - w)
    for z in trans: f.box(x0 + w, x1 - w, y - d / 2 + .006, y + d / 2 - .006, z - w / 2, z + w / 2)
    g = Batch(name + '_gasket', 'black', 0)                                  # dark line between frame and glass
    X = [x0 + w] + [q for x in mull for q in (x - w / 2, x + w / 2)] + [x1 - w]; Z = [z0 + w] + [q for z in trans for q in (z - w / 2, z + w / 2)] + [z1 - w]; V, F = [], []; r = random.Random(name)
    for i in range(0, len(X), 2):
        for j in range(0, len(Z), 2):
            a, b, c, e = X[i], X[i + 1], Z[j], Z[j + 1]; k = len(V); t = [r.gauss(0, .0011) for _ in range(3)]
            V += [(a, y + t[0], c), (b, y + t[1], c), (b, y + t[1] + t[2], e), (a, y + t[0] + t[2], e)]; F.append((k, k + 1, k + 2, k + 3))
            for q in ((a, a + .008, c, e), (b - .008, b, c, e), (a, b, c, c + .008), (a, b, e - .008, e)): g.box(q[0], q[1], y - .012, y + .012, q[2], q[3])
    g.done(); f.done()
    if pane: mesh_np(name + '_glass', V, F, 'glass')

def jaali(name, x0, x1, z0, z1, y, cell=.205, t=.036):
    """a cut screen: eight-point stars and crosses, the old local pattern, in a slim frame"""
    cu = bpy.data.curves.new(name, 'CURVE'); cu.dimensions = '2D'; cu.fill_mode = 'BOTH'; cu.extrude = t / 2; cu.bevel_depth = .0022; cu.bevel_resolution = 0
    def poly(p):
        s = cu.splines.new('POLY'); s.points.add(len(p) - 1); s.use_cyclic_u = True
        for q, v in zip(s.points, p): q.co = (v[0], v[1], 0, 1)
    poly([(x0, z0), (x1, z0), (x1, z1), (x0, z1)]); m = .05; nx = max(1, round((x1 - x0 - 2 * m) / cell)); cx = (x1 - x0 - 2 * m) / nx; nz = max(1, round((z1 - z0 - 2 * m) / cx)); cz = (z1 - z0 - 2 * m) / nz; b = .0105
    R = cx / 2; k = math.sqrt(2) - 1
    for i in range(nx):
        for j in range(nz):
            c = (x0 + m + (i + .5) * cx, z0 + m + (j + .5) * cz); st = []
            for q in range(16): a = q * math.pi / 8; rr = (R - b * .6) if q % 2 == 0 else (R * .62 - b * .5); st.append((c[0] + rr * math.cos(a), c[1] + rr * math.sin(a) * cz / cx))
            poly(st)
    for i in range(1, nx):
        for j in range(1, nz):
            c = (x0 + m + i * cx, z0 + m + j * cz); poly([(c[0] + p * R, c[1] + q * R * cz / cx) for p, q in CROSS])
    o = link(bpy.data.objects.new(name, cu)); cu.materials.append(mat('jaali')); o.rotation_euler = (math.pi / 2, 0, 0); o.location = (0, y, 0)
    f = Batch(name + 'f', 'jaali', .003); d = .032; [f.box(*q) for q in ((x0 - .012, x0 + .02, y - d, y + d, z0 - .012, z1 + .012), (x1 - .02, x1 + .012, y - d, y + d, z0 - .012, z1 + .012), (x0, x1, y - d, y + d, z0 - .012, z0 + .02), (x0, x1, y - d, y + d, z1 - .02, z1 + .012))]; f.done(); return o
# the cross that fills the place between four eight-point stars (star and cross, the old tile pattern); unit: half a cell. It keeps a web of about 1 cm to the stars
_Q = [(.88, 0), (.69, .30), (.21, .21), (.30, .69)]
CROSS = [(x * math.cos(a) - y * math.sin(a), x * math.sin(a) + y * math.cos(a)) for a in (0, math.pi / 2, math.pi, 3 * math.pi / 2) for x, y in _Q]

def downlight(x, y, z, watt=14, k=2800, angle=95, name='dl'):
    lathe(f'{name}{x:.2f}{y:.2f}r', 'white', [(.036, -.002), (.047, -.004), (.05, .0)], (x, y, z), 20); lathe(f'{name}{x:.2f}{y:.2f}e', 'glow_hot', [(0, .0), (.036, .0)], (x, y, z - .0015), 16)
    if ST['state'] != 'plot': spot(f'{name}{x:.2f}{y:.2f}', (x, y, z - .02), (x, y, 0), watt, k, angle, .8, .035)

def shell():
    collection('house')
    # ---- stone tower
    solid('tower', 'mortar', [(TX0, TX1, TY0, TY1, 0, TZ)], [(TX0 + .3, TX1 - .3, TY0 + .3, TY1 - .3, .3, TZ - .3), (WX0, WX1, TY0 - .1, TY0 + .4, F0, WZ1)], bevel=0)
    clad('tower_front', [(TX0 - .03, TY0, 0), (1, 0, 0), (0, -1, 0)], TX1 - TX0 + .06, TZ - .1, z0=.1, holes=[(WX0 - TX0 + .03, WX1 - TX0 + .03, F0 - .1, WZ1 - .1)], seed=1)
    clad('tower_east', [(TX1, TY0, 0), (0, 1, 0), (1, 0, 0)], TY1 - TY0, TZ - .1, z0=.1, seed=2, fine=.06)
    # deep window reveal in dark bronze sheet
    r = Batch('reveal', 'bronze', .003); q = .012; r.box(WX0, WX0 + q, TY0 - .045, TY0 + .4, F0, WZ1).box(WX1 - q, WX1, TY0 - .045, TY0 + .4, F0, WZ1).box(WX0, WX1, TY0 - .045, TY0 + .4, WZ1 - q, WZ1).box(WX0 - .0, WX1 + .0, TY0 - .06, TY0 + .4, F0 - .03, F0 + .012).done()
    glazing('stairwin', WX0 + q, WX1 - q, F0 + .012, WZ1 - q, TY0 + .36, mull=[(WX0 + WX1) / 2 + .27], trans=[F1 - .32, F1 + .06, 5.6]); box('stairpanel', 'frame', WX0 + .04, WX1 - .04, TY0 + .35, TY0 + .37, F1 - .30, F1 + .04, bevel=0)
    box('tower_cap', 'coping', TX0 - .07, TX1 + .07, TY0 - .07, TY1 + .07, TZ, TZ + .07, bevel=.008)
    # ---- floating box
    i = .27; solid('box', 'plaster', [(BX0 + .0, BX1, BY0, BY1, BZ0, BZ1)], [(BX0 + i, BX1 - i, BY0 - .1, BY0 + .62, BZ0 + .34, BZ1 - .5), (BX0 + .15, BX1 - .25, BY0 + .6, BY1 - .3, F1 - .05, 6.9), (BX0 + .2, BX1 - .2, BY0 + .2, BY1 - .2, 6.95, 8),
        (BX0 + .0, BX1 + .1, BY0 - .1, BY0 + .010, BZ1 - .262, BZ1 - .25), (BX1 - .010, BX1 + .1, BY0 - .1, BY1, BZ1 - .262, BZ1 - .25), (BX1 - .010, BX1 + .1, 7.0, 7.012, BZ0 - .1, BZ1 - .25)], bevel=.004)      # shadow joints in the render
    B = Batch('box_trim', 'zinc', .002); B.box(BX0 + .02, BX1 + .03, BY0 - .03, BY0 + .22, BZ1, BZ1 + .025).box(BX1 - .2, BX1 + .03, BY0, BY1, BZ1, BZ1 + .025).box(BX0 + .02, BX1 - .0, BY0 + .012, BY0 + .03, BZ0 - .012, BZ0 + .0).done()           # roof edge, drip
    a, b, za, zb = BX0 + i, BX1 - i, BZ0 + .34, BZ1 - .5; glazing('bedwin', a, b, za, zb, BY0 + .56, mull=[a + (b - a) * k / 4 for k in (1, 2, 3)])
    Batch('tracks', 'bronze', .002).box(a, b, BY0 + .13, BY0 + .23, za, za + .022).box(a, b, BY0 + .13, BY0 + .23, zb - .04, zb).done()
    w = (b - a) / 5
    for n, k in enumerate((0, 1, 4)): jaali(f'jaali{n}', a + k * w + .018, a + (k + 1) * w - .018, za + .035, zb - .052, BY0 + .18)
    # soffit in teak boards with recessed lights
    s = Batch('soffit', 'teak', .002); x = BX0 + .06
    while x < BX1 - .1: s.box(x, x + .118, BY0 + .06, TY1, BZ0 - .028, BZ0 - .004); x += .124
    s.done()
    for x in (2.15, 3.85, 5.55):
        for y in (4.7, 7.6): downlight(x, y, BZ0 - .028, 26)
    # porch: fin wall, back wall, door
    solid('fin', 'plaster', [(BX1 - .32, BX1 - .02, 6.3, TY1, 0, BZ0)], bevel=.007)
    DX0, DX1, DZ = 1.75, 3.0, 3.02; SX = 3.42; QX0, QX1 = 3.95, 5.75
    solid('porch_back', 'plaster_warm', [(TX1, BX1, TY1, TY1 + .25, 0, BZ0)], [(DX0 - .05, SX, TY1 - .1, TY1 + .3, .45, DZ), (QX0, QX1, TY1 - .1, TY1 + .3, 1.3, DZ)], bevel=.006)
    b = Batch('battens', 'teak', .002); x = TX1 + .05
    while x < QX0 - .22: b.box(x, x + .036, TY1 - .05, TY1, (DZ + .02 if DX0 - .09 < x < SX + .01 else .42), BZ0 - .04) if not (0) else None; x += .056
    b.done(); box('porchfloor', 'coping', TX1, BX1 - .3, TY1 - 1.5, TY1 + .3, .30, .45, bevel=.006); box('porchstep', 'coping', TX1, BX1 - .3, TY1 - 1.85, TY1 - 1.4, .2, .37, bevel=.006)
    d = Batch('door', 'teak_dark', .002); n = 9; [d.box(DX0 + (DX1 - DX0) * k / n + .002, DX0 + (DX1 - DX0) * (k + 1) / n - .002, TY1 + .06, TY1 + .11, .47, DZ - .06) for k in range(n)]; d.done()
    Batch('doorframe', 'frame', .003).box(DX0 - .05, DX0 - .005, TY1 + .03, TY1 + .13, .45, DZ).box(DX1 + .005, DX1 + .05, TY1 + .03, TY1 + .13, .45, DZ).box(DX0 - .05, SX, TY1 + .03, TY1 + .13, DZ - .05, DZ).box(SX - .05, SX, TY1 + .03, TY1 + .13, .45, DZ).done()
    box('doorpull', 'brass', DX1 - .16, DX1 - .13, TY1 - .02, TY1 + .01, 1.1, 2.3, bevel=.006); Batch('pullfix', 'brass', .002).box(DX1 - .155, DX1 - .135, TY1, TY1 + .07, 1.25, 1.27).box(DX1 - .155, DX1 - .135, TY1, TY1 + .07, 2.13, 2.15).done()
    mesh_np('sidelight', [[DX1 + .05, TY1 + .08, .47], [SX - .05, TY1 + .08, .47], [SX - .05, TY1 + .08, DZ - .05], [DX1 + .05, TY1 + .08, DZ - .05]], [[0, 1, 2, 3]], 'glass'); glazing('studywin', QX0, QX1, 1.3, DZ, TY1 + .12, mull=[QX0 + .6])
    Batch('walllamp', 'steel_dark', .004).box(3.62, 3.72, TY1 - .10, TY1 - .0, 2.05, 2.35).done(); box('walllampglow', 'glow_soft', 3.635, 3.705, TY1 - .085, TY1 - .02, 2.36, 2.365, bevel=0)
    # ---- living wing
    solid('wing', 'plaster', [(LX0, LX0 + .3, 3.75, 14, 0, 3.45), (LX0 - .2, LX1 + .0, 3.45, 14, 3.45, 3.87), (LX0, LX1, 13.7, 14, 0, 3.5)], bevel=.007)
    solid('plinth', 'coping', [(LX0, LX1, 3.35, 14, 0, F0 - .015)], bevel=.008); Batch('deck', 'coping', .004).box(LX0 - .05, -3.98, 3.3, 4.7, F0 - .03, F0).box(-3.975, LX1 - .02, 3.3, 4.7, F0 - .03, F0).done(); box('deckstep', 'coping', -4.6, -2.4, 2.92, 3.32, .2, .45, bevel=.007)
    xs = [LX0 + .3, LX1 - .03]; glazing('livwin', xs[0], xs[1], F0, 3.43, 4.75, mull=[xs[0] + (xs[1] - xs[0]) * k / 4 for k in (1, 2, 3)]); box('livhandle', 'steel', -3.93, -3.905, 4.66, 4.68, 1.45, 1.85, bevel=.004)
    s = Batch('soffit2', 'teak', .002); x = LX0 + .32
    while x < LX1 - .06: s.box(x, x + .118, 3.62, 4.70, 3.424, 3.448); x += .124
    s.done(); [downlight(x, 4.12, 3.424, 9) for x in (-5.1, -3.8, -2.5)]
    Batch('gutter', 'zinc', .003).box(LX0 - .22, LX1, 3.41, 3.452, 3.82, 3.90).done(); Batch('downpipe', 'zinc', .006).box(LX0 - .10, LX0 - .02, 3.86, 3.94, .3, 3.45).box(LX0 - .11, LX0 - .0, 3.85, 3.95, 1.2, 1.23).box(LX0 - .11, LX0, 3.85, 3.95, 2.5, 2.53).done()
    # terrace: planter, glass rail, upper lounge
    solid('planter', 'plaster', [(LX0 - .05, LX1, 3.62, 4.22, 3.86, 4.24)], [(LX0 + .03, LX1 - .06, 3.70, 4.14, 3.95, 4.4)], bevel=.006); box('planterearth', 'soil', LX0 + .03, LX1 - .06, 3.70, 4.14, 3.9, 4.17, bevel=0)
    mesh_np('rail', [[LX0, 4.34, 3.9], [LX1, 4.34, 3.9], [LX1, 4.34, 4.95], [LX0, 4.34, 4.95]], [[0, 1, 2, 3]], 'glass_rail'); Batch('railcap', 'steel_dark', .003).box(LX0, LX1, 4.325, 4.355, 4.95, 4.975).done()
    solid('upper', 'plaster', [(LX0, LX0 + .3, 5.9, 14, 3.87, 6.7), (LX0 - .15, LX1 + .02, 5.45, 14, 6.7, 6.98), (LX0, LX1, 13.7, 14, 3.8, 6.7)], bevel=.007); Batch('upperedge', 'zinc', .003).box(LX0 - .17, LX1 + .02, 5.42, 5.60, 6.98, 7.005).done()
    s = Batch('soffit3', 'teak', .002); x = LX0 + .32
    while x < LX1 - .06: s.box(x, x + .118, 5.55, 7.15, 6.672, 6.697); x += .124
    s.done(); [downlight(x, 6.3, 6.672, 8) for x in (-5.0, -3.0)]
    glazing('loungewin', LX0 + .3, LX1 - .02, F1 + .06, 6.67, 7.2, mull=[LX0 + .3 + 4.08 * k / 3 for k in (1, 2)]); box('terracefloor', 'coping', LX0, LX1, 4.2, 7.2, 3.86, 3.90, bevel=0)
    # rear body so that light does not leak
    solid('rear', 'plaster', [(LX1, BX0 + .2, TY1 - .1, 14, 0, 6.9)], bevel=0); solid('rear2', 'plaster', [(BX0, BX1, TY1 + 3.4, 14, 0, 3.5)], bevel=0)
    # light that grazes the stone from the ground
    if ST['state'] != 'plot':
        for x in (TX0 + .35, TX1 - .38):
            lathe(f'up{x:.1f}', 'steel', [(.045, .0), (.06, .004), (.062, -.02)], (x, TY0 - .26, .345), 20); lathe(f'upg{x:.1f}', 'glow', [(0, 0), (.045, 0)], (x, TY0 - .26, .345), 16); spot(f'upl{x:.1f}', (x, TY0 - .26, .37), (x, TY0 - .0, 7), 75 if ST['state'] == 'dusk' else 120, 2800, 60, 1.0, .03)
