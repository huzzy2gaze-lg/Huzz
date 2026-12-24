#!/usr/bin/env python3
"""Packs the land for the live 3D of the home page (public/land): heights, houses as boxes, and the list of cameras.
The pictures (shot-*.webp, base-*.webp, sky.webp) come from land_scene.py + finish.py; pictures() below only sizes them.
  python3 web_data.py <land dir> <public/land>            heights, houses, land.json
Scene units as in the page: 1 = 337.3 m, +x north, -z west, y up (hills drawn 1.35 x). The same numbers as in Blender,
so a picture made in Blender lies exactly on the live land."""
import sys, os, json, math, gzip
import numpy as np
from scipy import ndimage as nd
HERE = os.path.dirname(os.path.abspath(__file__)); LAND, OUT = sys.argv[1:3]; os.makedirs(OUT, exist_ok=True)
V = json.load(open(HERE + '/views.json')); HQ = 4096.                             # heights are stored as whole numbers, 1/4096 unit (8 cm)

# files: gzip over 16-bit numbers with their high and low bytes apart (packs about 25% better); the page unpacks them with DecompressionStream
def pack(name, arrays):
    raw = b''.join(np.frombuffer(a.tobytes(), np.uint8).reshape(-1, 2).T.tobytes() for a in arrays); z = gzip.compress(raw, 9, mtime=0); open(f'{OUT}/{name}', 'wb').write(z); return len(raw), len(z)

# ---- heights: nested tiles; a coarse tile lies lower where a finer one covers it. Two sizes: laptop and phone.
def tile(k, n, fine):
    d = np.load(f'{LAND}/terrain-{k}.npz'); h = d['h'].astype(np.float64); xa, xb, za, zb = map(float, d['r']); nz = round((n - 1) * (zb - za) / (xb - xa)) + 1
    s = h.shape[1] / n; hs = nd.gaussian_filter(h, max(0, (s - 1) * .35)); zi, xi = np.meshgrid(np.linspace(0, h.shape[0] - 1, nz), np.linspace(0, h.shape[1] - 1, n), indexing='ij'); q = nd.map_coordinates(hs, [zi, xi], order=1)
    X, Z = np.meshgrid(np.linspace(xa, xb, n), np.linspace(za, zb, nz))
    if fine: a, b, c, e = fine; g = 1.6 * (xb - xa) / n; q = np.where((X > a + g) & (X < b - g) & (Z > c + g) & (Z < e - g), q - .06, q)
    return q, (xa, xb, za, zb)
def grids(name, sizes):
    out, meta, f, off = [], [], None, 0
    for k, n in sizes:
        q, r = tile(k, n, f); f = r; a = np.clip(np.round(q * HQ), -32768, 32767).astype('<i2')
        d = np.diff(a, axis=1, prepend=np.int16(0)).astype('<i2')                  # differences along a row pack better
        out.append(d); meta.append({'k': k, 'r': r, 'nx': int(a.shape[1]), 'nz': int(a.shape[0]), 'at': off}); off += d.size
    print(name, pack(name, out), [(m['k'], m['nx'], m['nz']) for m in meta]); return meta

# ---- houses: every footprint as its smallest upright box. The ones nearest to the scheme and the cameras come first.
def houses():
    B = np.load(LAND + '/buildings.npz'); P, S, H, C, Y, DS = (B[k] for k in ('pts', 'start', 'h', 'c', 'y', 'ds')); ok = np.flatnonzero((DS > .012) & (DS < 9)); M = 337.3143; rows = []
    cams = np.array([v['pos'] for v in V['views'].values()]); d = np.min([np.hypot(C[ok, 0] - c[0], C[ok, 1] - c[2]) for c in cams], 0); near = np.minimum(d, DS[ok] * 1.4); area = np.zeros(len(ok))
    for j, i in enumerate(ok):
        p = P[S[i]:S[i + 1]].astype(float); best = None
        e = np.roll(p, -1, 0) - p; L = np.hypot(*e.T)
        for k in np.argsort(-L)[:4]:
            a = math.atan2(e[k, 1], e[k, 0]); c, s = math.cos(a), math.sin(a); q = p @ np.array([[c, -s], [s, c]]); lo, hi = q.min(0), q.max(0); ar = (hi - lo).prod()
            if best is None or ar < best[0]: m = (lo + hi) / 2; best = (ar, a % math.pi, hi - lo, np.array([m[0] * c - m[1] * s, m[0] * s + m[1] * c]))
        area[j] = best[0]; rows.append((best[3][0], best[3][1], Y[i], best[2][0], best[2][1], best[1], H[i] / M))
    R = np.array(rows); score = near - np.sqrt(area) * 14 - R[:, 6] * 12; o = np.argsort(score); R = R[o][:60000]
    q = np.zeros(len(R), dtype=[('x', '<i2'), ('z', '<i2'), ('y', '<i2'), ('w', '<u2'), ('d', '<u2'), ('h', '<u2'), ('a', '<u2')])
    q['x'], q['z'] = np.round(R[:, 0] * 1024), np.round(R[:, 1] * 1024); q['y'] = np.round(R[:, 2] * HQ); q['w'], q['d'], q['h'] = (np.clip(np.round(R[:, c] * HQ * 4), 1, 65535) for c in (3, 4, 6)); q['a'] = np.round(R[:, 5] / math.pi * 65535)
    n1 = min(16000, len(q))
    def order(p): c = ((p['x'].astype(int) + 32768) // 512) * 200 + (p['z'].astype(int) + 32768) // 512; return p[np.lexsort((p['x'], c))]     # neighbours together: smaller files
    for name, part in (('houses.bin', q), ('houses-s.bin', q[:n1])): part = order(part); print(name, len(part), pack(name, [np.diff(part[c].astype('<i2') if part[c].dtype.kind == 'i' else part[c].astype('<u2').view('<i2'), prepend=np.int16(0)).astype('<i2') if c in 'xzy' else part[c].copy() for c in part.dtype.names]))
    return {'houses.bin': len(q), 'houses-s.bin': n1}

SIZE = {'base-core': (3072, 1536), 'base-near': (2304, 1152)}                    # ground pictures: laptop, phone
def pictures(src):                                                               # src: folder with finished pictures (png or jpg) shot-*.png, base-*.png, sky.png -> webp of the right size
    import cv2
    from PIL import Image
    for f in sorted(os.listdir(src)):
        n, e = os.path.splitext(f)
        if e not in ('.png', '.jpg') or not (n.startswith(('shot-', 'base-')) or n == 'sky'): continue
        a = cv2.imread(f'{src}/{f}'); q = {'s': 76, 'b': 64}[n[0]] if n != 'sky' else 78       # a phone (canvas about 680 dots wide) gets smaller views (-p) and smaller grounds (-s)
        for m, w in {n: 900}.items() if n.endswith('-p') else {n: 2592}.items() if n.startswith('shot') else {n: SIZE[n][0], n + '-s': SIZE[n][1]}.items() if n in SIZE else {n: a.shape[1]}.items():
            b = cv2.resize(a, (w, round(a.shape[0] * w / a.shape[1])), interpolation=cv2.INTER_AREA) if a.shape[1] > w else a
            Image.fromarray(b[..., ::-1]).save(f'{OUT}/{m}.webp', 'WEBP', quality=q, method=6); print(m, b.shape[1], b.shape[0], os.path.getsize(f'{OUT}/{m}.webp') // 1024, 'KB')

if __name__ == '__main__':
    if len(sys.argv) > 3: pictures(sys.argv[3])
    J = {'about': 'Made by tools/blender/web_data.py', 'm': 337.3143, 'ex': 1.35, 'hq': HQ,
         'terrain': {'land.bin': grids('land.bin', (('core', 97), ('near', 209), ('mid', 257), ('far', 385))), 'land-s.bin': grids('land-s.bin', (('core', 49), ('near', 105), ('mid', 129), ('far', 213)))},
         'houses': houses(), 'views': {k: {a: o[a] for a in ('pos', 'look', 'tx', 'ty', 'haze') if a in o} for k, o in V['views'].items()}, 'ortho': V['ortho'], 'sky': V['sky'], 'plain': V['plain'], 'route': V['route'], 'gate': V['gate']}
    old = json.load(open(OUT + '/land.json')) if os.path.exists(OUT + '/land.json') else {}
    if 'rims' in old: J.update({k: old[k] for k in ('rims', 'net') if k in old})                                      # the lines around the blocks stay: rims.py makes them
    else: print('land.json has no lines around the blocks: now run rims.py')
    json.dump(J, open(OUT + '/land.json', 'w'), separators=(',', ':')); print('land.json', os.path.getsize(OUT + '/land.json'), 'bytes')
