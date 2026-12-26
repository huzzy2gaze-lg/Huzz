#!/usr/bin/env python3
"""The lines on which the small cars of the first picture drive (src/land-cars.js): the two lanes of Park Road from the open map,
the road on the east side of the scheme, the road at the crossing in the south, and the main boulevard of the scheme (its street lamps stand in the middle of it).
  python3 drive.py <land dir>      -> src/drive.json: north and east after each other, 1 = 337.3 m, always in the direction of the traffic (it keeps left)"""
import sys, os, json, heapq
import numpy as np
from shapely.geometry import LineString, MultiLineString
from shapely.ops import linemerge
HERE = os.path.dirname(os.path.abspath(__file__)); LAND = sys.argv[1]; M = 337.3143; FROM, TO = -8.2, 7.4       # what the first camera can see of Park Road, from south to north
EAST, SOUTH = [(-5.223, -2.7), (2.298, 9.652)], [(-8.182, -5.823), (-6.724, 3.769)]   # the two ends of the road in the east, and of the road at the crossing (only phones see it)
R = np.load(LAND + '/roads.npz'); P, S, W = R['pts'], R['start'], R['w']; ways = [LineString(P[S[i]:S[i + 1]]) for i in np.nonzero(R['park'])[0] if W[i] >= 9]
lanes = linemerge(MultiLineString(ways)); lanes = sorted(getattr(lanes, 'geoms', [lanes]), key=lambda q: -q.length)
flat = lambda line, tol: [round(float(v), 3) for p in line.simplify(tol).coords for v in p]
def north(q): c = np.array(q.coords); return q if c[-1, 0] > c[0, 0] else LineString(c[::-1])
def cut(q): c = np.array(q.coords); k = (c[:, 0] > FROM) & (c[:, 0] < TO); return LineString(c[k])
two = [cut(north(q)) for q in lanes if q.length > 6][:2]; assert len(two) == 2, [round(q.length, 1) for q in lanes[:6]]
two.sort(key=lambda q: q.interpolate(.5, normalized=True).y)                       # the western one first: there the cars go to the north
# the road in the east: the shortest way over the large roads from one point to another
def way(a, b):
    near = {}; ends = {}
    for i in np.nonzero(W >= 10.5)[0]:
        q = [tuple(np.round(p, 5)) for p in P[S[i]:S[i + 1]]]
        for u, v in zip(q[:-1], q[1:]): d = float(np.hypot(u[0] - v[0], u[1] - v[1])); near.setdefault(u, []).append((v, d)); near.setdefault(v, []).append((u, d))
    K = np.array(list(near)); at = lambda p: tuple(K[np.hypot(*(K - p).T).argmin()]); s, e = at(a), at(b); best, seen, todo = {s: (0., None)}, set(), [(0., s)]
    while todo:
        d, u = heapq.heappop(todo)
        if u in seen: continue
        seen.add(u)
        if u == e: break
        for v, l in near[u]:
            if d + l < best.get(v, (1e9, 0))[0]: best[v] = (d + l, u); heapq.heappush(todo, (d + l, v))
    out = [e]
    while best[out[-1]][1]: out.append(best[out[-1]][1])
    return LineString(out[::-1])
L = np.load(LAND + '/lamps.npz'); a = L['p'][L['scheme'] & (L['p'][:, 2] > 8.4)][:, :2]; here = np.array([-3.862, -3.898]); line = [here]; left = list(map(np.array, a))
while left:                                                                       # from lamp to lamp, never back and never round a corner
    d = [np.hypot(*(q - here)) for q in left]; turn = [1. if len(line) < 3 else float(np.dot(q - here, here - line[-3]) / (np.hypot(*(q - here)) * np.hypot(*(here - line[-3])) + 1e-9)) for q in left]
    k = [i for i in range(len(left)) if d[i] < .75 and turn[i] > .8]
    if not k: break
    i = min(k, key=lambda i: d[i]); here = left.pop(i); line.append(here)
def both(mid, off): # the two lanes of a road: there on the left hand, back on the other. (x north, z east: the left hand of shapely is the right hand on the land)
    c = np.array(mid.coords); first = c[0]; out = []
    for hand in ('right', 'left'):
        q = np.array(mid.simplify(.006).parallel_offset(off / M, hand, join_style=1).coords); q = q if np.hypot(*(q[0] - first)) < np.hypot(*(q[-1] - first)) else q[::-1]; out.append(LineString(q if hand == 'right' else q[::-1]))
    return [flat(q, .003) for q in out]
out = dict(park=[flat(two[0], .003), flat(LineString(np.array(two[1].coords)[::-1]), .003)], avenue=both(LineString(line), 9.5), east=both(way(*EAST), 3.), south=both(way(*SOUTH).simplify(.045), 6.))
json.dump(out, open(HERE + '/../../src/drive.json', 'w'), separators=(',', ':'))
print({k: [(len(q) // 2, round(LineString(np.array(q).reshape(-1, 2)).length, 2)) for q in v] for k, v in out.items()}, os.path.getsize(HERE + '/../../src/drive.json'), 'bytes')
