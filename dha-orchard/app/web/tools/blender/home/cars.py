"""Our own cars for pictures from above: a saloon, a tall car and a small car, at their true size. No model of another author, no brand.
The upper side of a car is one height field; every face knows what it is (paint, glass, lamp, seam)."""
from common import *
from materials import P

PAINT = {'white': '#dfe0dc', 'silver': '#8f9596', 'graphite': '#2b3134', 'teal': '#0f4a50', 'sand': '#a99a80'}
def _paint(c):
    n = 'carp_' + c
    if n not in bpy.data.materials:
        m = bpy.data.materials.new(n); m.use_nodes = True; g = NT(m.node_tree); g.out(P(g, PAINT[c], .32, Metallic=.0 if c == 'white' else .35, Coat_Weight=.7, Coat_Roughness=.05))
    return bpy.data.materials[n]
def _flat(n, c, r, **k):
    n = 'carf_' + n
    if n not in bpy.data.materials:
        m = bpy.data.materials.new(n); m.use_nodes = True; g = NT(m.node_tree); g.out(P(g, c, r, **k))
    return bpy.data.materials[n]
#        length, width; belt line (bonnet, boot) and the line over the cabin: (metres from the front, height); cabin: windscreen foot, roof front, roof end, rear window foot; half width of the roof and of the cabin
KIND = {
    'saloon': (4.56, 1.79, [(0, .52), (.07, .70), (.34, .84), (1.20, .97), (2.4, .99), (3.75, 1.06), (4.30, 1.07), (4.48, 1.00), (4.56, .55)], [(1.12, .96), (1.95, 1.40), (2.45, 1.46), (3.05, 1.43), (3.86, 1.08)], (1.14, 1.94, 3.12, 3.84), (.53, .735)),
    'tall': (4.52, 1.86, [(0, .60), (.07, .88), (.32, 1.00), (1.12, 1.10), (2.4, 1.12), (4.20, 1.14), (4.44, 1.05), (4.52, .60)], [(1.04, 1.09), (1.74, 1.58), (2.3, 1.68), (3.75, 1.64), (4.32, 1.16)], (1.06, 1.76, 3.86, 4.28), (.58, .775)),
    'small': (3.72, 1.64, [(0, .52), (.06, .72), (.28, .84), (.92, .98), (2.0, 1.00), (3.45, 1.02), (3.65, .92), (3.72, .55)], [(.84, .97), (1.52, 1.42), (2.0, 1.49), (3.05, 1.45), (3.56, 1.04)], (.86, 1.54, 3.16, 3.52), (.52, .69))}
def car(name, kind, at, rot, paint, res=.014):
    """at = the middle of the car on the ground; rot = degrees, 0 = the front looks to the north"""
    from scipy.interpolate import PchipInterpolator as Pc
    L, W, belt, top, (c0, c1, c2, c3), (wr, wg) = KIND[kind]; nx, ny = int(L / res) + 1, int(W / res) | 1
    u = np.linspace(0, L, nx); v = np.linspace(-1, 1, ny); X, V = np.meshgrid(u, v, indexing='ij'); q = np.abs(X / L * 2 - 1); front = X < L / 2
    hw = W / 2 * (1 - np.where(front, .10, .07) * q ** 3.2) * np.clip(1 - q ** 26, 0, 1) ** .30                                         # the outline from above
    hw = np.maximum(hw, .40 * W); Y = V * hw; a = np.abs(Y)
    zb = Pc(*zip(*belt))(X); T = Pc(*zip(*top)); zt = np.where((X > top[0][0]) & (X < top[-1][0]), T(np.clip(X, top[0][0], top[-1][0])), zb); zt = np.maximum(zt, zb)
    k = np.clip((wg - a) / (wg - wr), 0, 1); k = k ** .8; z = zb + (zt - zb) * k - .035 * (a / hw) ** 2 * (k >= 1) - .05 * np.clip((a - .5 * hw) / hw, 0, 1)
    bon = (X > .3) & (X < c0); z = z + np.where(bon, .010 * np.exp(-((a - .46 * hw) / .03) ** 2), 0)                                  # two folds on the bonnet
    d = np.minimum(hw - a, np.minimum(X, L - X) + .015); r = .11; e = np.clip(1 - d / r, 0, 1); z = .30 + (z - .30) * np.sqrt(np.clip(1 - e ** 2, 0, 1)) ** .55
    M = np.zeros(X.shape, int); paintm, glass, black, lampw, lampr, seam = range(6)
    f = np.clip((X - c0) / (c1 - c0), 0, 1); b = np.clip((c3 - X) / (c3 - c2), 0, 1); half = wr + .03
    ws = (X > c0 + .04) & (X < c1) & (a < wg - .05 - (wg - wr) * f * .75); rw = (X < c3 - .05) & (X > c2) & (a < wg - .07 - (wg - wr) * b * .75); M[ws | rw] = glass
    side = (k > .10) & (k < .90) & (X > c0 + .34) & (X < c3 - .30) & ~ws & ~rw; pil = (np.abs(X - (c0 + c3) / 2 - .06) < .045) | ((kind != 'small') & (np.abs(X - (c2 + .10)) < .05)); M[side & ~pil] = glass; M[side & pil] = black
    M[(X > c0 - .10) & (X < c0 + .045) & (a < wg - .02)] = black                                                                        # the gap with the wipers
    M[(X < .035) & (a < .62 * hw)] = black; M[(X > L - .03)] = black
    M[(X > .05 + .22 * (a / hw) ** 3) & (X < .30 + .26 * (a / hw) ** 2) & (a > .60 * hw) & (a < .965 * hw)] = lampw; M[(X > L - .27) & (X < L - .045) & (a > .58 * hw) & (a < .97 * hw)] = lampr
    M[(np.abs(a - .80 * hw - .03 * X) < .007) & (X > .5) & (X < c0 - .10)] = seam; M[(np.abs(X - (L - .30)) < .007) & (a < .60 * hw) & (kind == 'saloon')] = seam; M[(np.abs(X - .33) < .007) & (a < .60 * hw)] = seam
    if kind == 'tall': M[(X > c1 + .22) & (X < c2 - .75) & (a < wr - .13)] = glass                                                       # glass in the roof
    s = -1; y0 = -(X - L / 2)                                                                                                            # the front looks to +y
    V3 = np.stack([Y, y0, z], -1).reshape(-1, 3); i, j = np.meshgrid(np.arange(nx - 1), np.arange(ny - 1), indexing='ij'); A = (i * ny + j).ravel(); F = np.stack([A, A + 1, A + ny + 1, A + ny], 1); Mi = M[:-1, :-1].ravel()
    # the sides down to the sill, and the tyres
    ring = np.r_[np.arange(ny), np.arange(1, nx) * ny + ny - 1, (nx - 1) * ny + np.arange(ny - 2, -1, -1), np.arange(nx - 2, 0, -1) * ny]; n0 = len(V3); low = V3[ring] * [.97, .985, 1]; low[:, 2] = .20; V3 = np.concatenate([V3, low]); m = len(ring); t = np.arange(m)
    F = np.concatenate([F, np.stack([ring[t], n0 + t, n0 + (t + 1) % m, ring[(t + 1) % m]], 1)]); Mi = np.r_[Mi, np.zeros(m, int)]
    o = mesh_np(name, V3, F, _paint(paint), smooth=True); me = o.data
    for x in (_flat('glass', '#0b1113', .05, Coat_Weight=1.0, Coat_Roughness=.02), _flat('black', '#0d0f10', .5), _flat('lampw', '#c9cfd0', .12, Coat_Weight=1.0), _flat('lampr', '#6d0f12', .2, Coat_Weight=1.0), _flat('seam', '#0a0b0c', .8)): me.materials.append(x)
    me.polygons.foreach_set('material_index', Mi.astype(np.int32)); me.update()
    parts = [o]; mx = c0 + .42
    for sgn in (-1, 1):                                                                                                                  # mirrors, wipers, tyres
        parts.append(rounded(f'{name}_mi{sgn}', _paint(paint), -.10, .10, -.055, .075, -.07, .07, .05)); parts[-1].location = (sgn * (W / 2 + .06), L / 2 - mx, zb[int(mx / L * nx), ny // 2] + .10)
        for w in (.80, L - .82): parts.append(lathe(f'{name}_w{sgn}{w:.1f}', _flat('tyre', '#111213', .8), [(0, -.10), (.31, -.10), (.325, -.06), (.325, .06), (.31, .10), (0, .10)], (0, 0, 0), 28)); parts[-1].rotation_euler = (0, math.pi / 2, 0); parts[-1].location = (sgn * (W / 2 - .13), L / 2 - w, .325)
    for y in (-.30, .22): parts.append(tube(f'{name}_wi{y}', _flat('black', '#0d0f10', .5), np.array([(y, L / 2 - c0 + .02, zb[int(c0 / L * nx), ny // 2] + .02), (y - .42, L / 2 - c0 - .12, zb[int(c0 / L * nx), ny // 2] + .10)]), .008, 5))
    if kind == 'tall': parts += [tube(f'{name}_ra{sg}', _flat('rail', '#3a3f41', .35), np.array([(sg * (wr - .03), L / 2 - x, float(T(x)) + .035) for x in np.linspace(c1 + .12, c2 - .05, 9)]), .016, 6) for sg in (-1, 1)]
    e = bpy.data.objects.new(name + '_at', None); link(e)
    for p in parts: p.parent = e
    e.location = at; e.rotation_euler = (0, 0, math.radians(rot)); return e
