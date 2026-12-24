#!/usr/bin/env python3
"""The two outlines on the picture with both schemes (home page, "4 km away"): DHA Margalla Orchard and DHA Margalla Enclave.
  python3 both.py <geo dir with ov_land_use.jsonl from ../terrain/fetch_map.py> <both-w.exr> <both-p.exr>      writes src/both.js
The Orchard line is the outside of its blocks (public/land/land.json, rims.py). The Enclave line is the area "DHA Margalla Enclave" on OpenStreetMap;
notches narrower than 200 m are closed. The height of every point comes from the render itself, so the lines lie on the ground."""
import json, os, sys, math
import numpy as np
from shapely.geometry import Polygon, LineString
from shapely.ops import unary_union
HERE = os.path.dirname(os.path.abspath(__file__)); WEB = HERE + '/../..'; GEO, *EXRS = sys.argv[1:4]; M = 337.3143
A, B = complex(-0.043557612176473866, 0.9269817935156434), complex(8144021.7585954415, 3981780.464745613); PW, PH = 4367, 3575; U = PW / 10       # the same numbers as in land_data.py
def scene_ll(ll):
    ll = np.asarray(ll, float); c = np.radians(ll[:, 0]) * 6378137 + 1j * np.arcsinh(np.tan(np.radians(ll[:, 1]))) * 6378137
    p = (c - B) / A; return np.stack([(p.real - PW / 2) / U, (-p.imag - PH / 2) / U], 1)
def one(g): g = max(g.geoms, key=lambda q: q.area) if hasattr(g, 'geoms') else g; return Polygon(g.exterior)
def close(g, r): return one(g.buffer(r, join_style=1).buffer(-r, join_style=1))
for l in open(GEO + '/ov_land_use.jsonl'):
    d = json.loads(l)
    if (d.get('names') or {}).get('primary') == 'DHA Margalla Enclave': raw = Polygon(scene_ll(d['g']['coordinates'][0]))
G = json.load(open(WEB + '/public/plotdata.json')); s = PW / G['w']; J = json.load(open(WEB + '/public/land/land.json'))
encl = close(raw, .3).simplify(.02); orch = close(unary_union([Polygon([((x * s - PW / 2) / U, (y * s - PH / 2) / U) for x, y in zip(r[0][0::2], r[0][1::2])]).buffer(.03) for r in J['rims'].values()]), .12).simplify(.012)
a, b = np.array(orch.centroid.coords[0]), np.array(encl.centroid.coords[0])
print('Enclave %.0f ha on the map, %.0f ha drawn; Orchard %.0f ha drawn; straight line from middle to middle %.2f km, from edge to edge %.2f km' % (raw.area * M * M / 1e4, encl.area * M * M / 1e4, orch.area * M * M / 1e4, np.hypot(*(b - a)) * M / 1e3, orch.distance(raw) * M / 1e3))
import OpenEXR
V = json.load(open(HERE + '/views.json'))['views']; out = {}
for k, f in zip('wp', EXRS):
    ch = {n: np.asarray(c.pixels, np.float32) for p in OpenEXR.File(f, separate_channels=True).parts for n, c in p.channels.items() if 'Position' in n}
    P = np.stack([ch[[n for n in ch if n.endswith('Position.' + c)][0]] for c in 'XYZ'], -1) / M; h, w = P.shape[:2]; v = V['both-' + k]
    c = np.array(v['pos']); q = np.array(v['look']) - c; q /= np.linalg.norm(q); r = np.cross(q, [0, 1, 0]); r /= np.linalg.norm(r); u = np.cross(r, q)
    def at(x, z, y=0.):
        d = np.array([x, y, z]) - c; t = d @ q; return (d @ r / t / v['tx'] + 1) / 2 * w, (1 - d @ u / t / v['ty']) / 2 * h
    def place(p):                                                              # the pixel that shows this point of the ground
        y = 0.
        for _ in range(6):
            X, Y = at(*p, y); i, j = int(np.clip(Y, 3, h - 4)), int(np.clip(X, 3, w - 4)); y = y * .3 + .7 * float(np.percentile(P[i - 3:i + 4, j - 3:j + 4, 2], 20))
        X, Y = at(*p, y); return X / w * 1000, Y / w * 1000
    path = lambda g: 'M' + 'L'.join('%.1f %.1f' % place(p) for p in list(g.exterior.coords)[:-1]) + 'Z'
    out[k] = {'h': round(h / w * 1000, 1), 'orch': path(orch), 'encl': path(encl), 'a': [round(t, 1) for t in place(a)], 'b': [round(t, 1) for t in place(b)]}; print(k, w, h, out[k]['a'], out[k]['b'])
open(WEB + '/src/both.js', 'w').write('// Made by tools/blender/both.py: the lines on the picture with both schemes. w: laptop, p: phone. Numbers: thousandths of the width of the picture.\nexport const BOTH = ' + json.dumps(out, separators=(',', ':')) + ';\n')
