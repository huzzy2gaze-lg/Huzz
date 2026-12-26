#!/usr/bin/env python3
"""New colours of the plots in a picture that is already rendered: no new render, about 15 seconds instead of some minutes.
  python3 retone.py <in.exr> <out.exr> <view | ortho> <old land folder> <new land folder> [--views file] [--border x0,x1,y0,y1]
Each dot on the ground of the scheme is multiplied with (mean of the new ground map) / (mean of the old one) over the piece of land that this dot shows.
Trees, houses, posts and cars stay as they are. The light does not change, so this is right for small changes of the ground only.
The ground maps are alb-core.png (land_data.py paint). A view all around has its own ground near the camera (plan_paint.py): there nothing changes."""
import sys, os, json, math, time
import numpy as np, cv2, OpenEXR
A_ = sys.argv; SRC, OUT, VIEW, OLD, NEW = A_[1:6]; HERE = os.path.dirname(os.path.abspath(__file__)); M = 337.3143; T0 = time.time()
def opt(k, d=None): return A_[A_.index('--' + k) + 1] if '--' + k in A_ else d
xa, xb, za, zb = -7.4, 7., -7., 7.4                                                # the land of alb-core.png: north from, to; east from, to
LIN = (lambda q: np.where(q <= .04045, q / 12.92, ((q + .055) / 1.055) ** 2.4))(np.arange(256) / 255.).astype(np.float32)
def halves(f):                                                                     # the piece with the scheme, and the same again and again in half the size
    im = cv2.imread(f)[..., ::-1]; h, w = im.shape[:2]; at = lambda v, a, b, n: int((v - a) / (b - a) * n) // 64 * 64; x0, x1, z0, z1 = at(-5.2, xa, xb, w), at(5.2, xa, xb, w) + 64, at(-4.4, za, zb, h), at(4.4, za, zb, h) + 64
    l = [np.ascontiguousarray(LIN[im[z0:z1, x0:x1]])]
    while len(l) < 7: q = l[-1]; l.append(q.reshape(q.shape[0] // 2, 2, q.shape[1] // 2, 2, 3).mean((1, 3)))
    return l, x0, z0, w / (xb - xa)
(P0, X0, Z0, K), (P1, *_) = halves(OLD + '/alb-core.png'), halves(NEW + '/alb-core.png')
g_ = np.load(NEW + '/terrain-core.npz'); GR, GH = g_['r'], g_['h'].astype(np.float32)
def ground(X, Z): nz, nx = GH.shape; return cv2.remap(GH, ((X - GR[0]) / (GR[1] - GR[0]) * (nx - 1)).astype(np.float32), ((Z - GR[2]) / (GR[3] - GR[2]) * (nz - 1)).astype(np.float32), cv2.INTER_CUBIC, borderMode=cv2.BORDER_REPLICATE) * M
def change(X, Z, wide, deep, dx, dz, on, n=(3, 5)):                                # a dot shows a piece of land wide x deep metres; (dx, dz): the direction away from the camera
    mp = M / K; u, v = (X - xa) * K - X0 - .5, (Z - za) * K - Z0 - .5; h, w = P0[0].shape[:2]; on = on & (u > 4) & (v > 4) & (u < w - 5) & (v < h - 5); q = np.flatnonzero(on.ravel()); r = np.ones((X.size, 3), np.float32)
    if not len(q): return r.reshape(*X.shape, 3)
    u, v, a, b, dx, dz = (np.float32(np.broadcast_to(t, X.shape).ravel()[q]) for t in (u, v, wide / mp, deep / mp, dx, dz)); s0, s1 = np.zeros((len(q), 3), np.float32), np.zeros((len(q), 3), np.float32)
    lev = np.clip(np.round(np.log2(np.maximum(np.maximum(a / n[0], b / n[1]), 1e-3)) + .25), 0, len(P0) - 1).astype(int)
    for l in np.unique(lev):
        j = np.flatnonzero(lev == l); m = len(j); W = 4096; H = -(-m // W); grid = lambda t: np.pad(np.float32(t), (0, H * W - m)).reshape(H, W)
        for i in range(n[0]):
            for k in range(n[1]):
                o, p = ((i + .5) / n[0] - .5) * a[j], ((k + .5) / n[1] - .5) * b[j]; mu, mv = grid((u[j] - dz[j] * o + dx[j] * p + .5) / 2 ** l - .5), grid((v[j] + dx[j] * o + dz[j] * p + .5) / 2 ** l - .5)
                for s, t in ((s0, P0), (s1, P1)): s[j] += cv2.remap(t[l], mu, mv, cv2.INTER_LINEAR, borderMode=cv2.BORDER_REPLICATE).reshape(-1, 3)[:m]
    r[q] = np.clip((s1 + 1e-4) / (s0 + 1e-4), .3, 3); return r.reshape(*X.shape, 3)
ch = {k: np.asarray(c.pixels, np.float32) for p in OpenEXR.File(SRC, separate_channels=True).parts for k, c in p.channels.items() if 'Noisy' not in k}
name = lambda e: sorted([k for k in ch if k.endswith(e)], key=len)[0]; h, w = ch[name('Combined.A')].shape; V = json.load(open(opt('views', HERE + '/views.json'))); V['views'].update({'round-' + k: q for k, q in V['around'].items()}); mid = None; stat = []
for a in range(0, h, 900):                                                          # in strips: a view all around has 48 million dots
    z = slice(a, a + 900); px, py, pz = (ch[name('Position.' + c)][z] for c in 'XYZ'); X, Z = px / M, -py / M; has = (np.abs(px) + np.abs(py) + np.abs(pz)) > 1e-3; lift = pz - ground(X, Z)
    on = has & (np.abs(X) < 5.1) & (np.abs(Z) < 4.3)
    if VIEW == 'ortho': i = (h // 2, w // 2); e = abs(ch[name('Position.X')][i[0], i[1] + 1] - ch[name('Position.X')][i]); r = change(X, Z, e, e, 1., 0., on)
    else:
        v = V['views'][VIEW]; p = np.array(v['pos'], float); b = [float(t) for t in opt('border', '0,1,0,1').split(',')]; qx, qz, qy = X - p[0], Z - p[2], pz / M - p[1]; hz = np.maximum(np.hypot(qx, qz), 1e-6); D = np.hypot(hz, qy)
        dot = 2 * math.pi * (b[1] - b[0]) / w if v.get('round') else 2 * v['tx'] * (b[1] - b[0]) / w; wide = D * M * dot * 1.15; deep = np.minimum(wide / np.maximum(-qy / D, .06), wide * 9); r = change(X, Z, wide, deep, qx / hz, qz / hz, on)
        if v.get('round') and v.get('sharp'): r = 1 + (r - 1) * np.clip((hz / v['sharp'] - .70) / .26, 0, 1)[..., None]      # plan_paint.paint: the near ground changes into the ground map between .70 and .96 of its radius
    low = (np.clip((1.1 - np.abs(lift)) / .5, 0, 1) * on)[..., None].astype(np.float32); r = 1 + (r - 1) * low      # only the ground
    for i, c in enumerate('RGB'): ch[name('Combined.' + c)][z] *= r[..., i]
    stat.append((float(low.sum()), (r * low).sum((0, 1))))
OpenEXR.File({'compression': OpenEXR.ZIPS_COMPRESSION, 'type': OpenEXR.scanlineimage}, ch).write(OUT + '.part'); os.replace(OUT + '.part', OUT); s = sum(q[0] for q in stat); print(os.path.basename(SRC), (h, w), f'ground {s / h / w * 100:.0f} %', 'mean change', (sum(q[1] for q in stat) / max(s, 1)).round(3), f'{time.time() - T0:.0f} s')
