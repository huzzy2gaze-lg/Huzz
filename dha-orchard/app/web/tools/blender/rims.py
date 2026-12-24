# The calm outline of every block for the live land: python3 rims.py [preview.png]      reads public/plotdata.json, writes "rims" (one outline for each block) and "net" (all borders as single lines) into public/land/land.json, and src/block-rims.json
# The border on the plan has many small steps and thin tails; from the air that looks like a scribble. Here notches and tails are closed,
# and every plot of the block stays inside. Only the drawn line changes: no plot moves. Numbers: plan units, x and y after each other. Needs shapely.
import json, os, sys
import cv2, numpy as np
from shapely.geometry import LineString, Polygon, box
from shapely.ops import unary_union
W = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "..")); D = json.load(open(W + "/public/plotdata.json")); F = W + "/public/land/land.json"
def grow(g, r): return g.buffer(r, join_style=1, quad_segs=6)
def calm(b):
    U = unary_union([Polygon(h).buffer(0) for h in D["blocks"][b]["hull"]]); P = unary_union([Polygon(list(zip(r[3][0::2], r[3][1::2]))).buffer(0) for r in D["plots"] if r[0] == b])
    G = grow(grow(U, 30), -30); G = grow(grow(G, -15), 15)                 # close the notches, then cut off the thin tails
    G = unary_union([G, grow(grow(grow(P, 7), 24), -24)]); G = grow(grow(G, 22), -22); G = max(G.geoms, key=lambda g: g.area) if hasattr(G, "geoms") else G
    G = Polygon(grow(G, 9).simplify(8).exterior).buffer(-7, join_style=2, mitre_limit=2); G = max(G.geoms, key=lambda g: g.area) if hasattr(G, "geoms") else G
    G = Polygon(G.exterior).simplify(1.5); out = P.difference(G).area / P.area
    print(b, "points", len(G.exterior.coords) - 1, "plots outside %.3f%%" % (100 * out), "area against the plan %.3f" % (G.area / U.area)); return G, U, P
# All blocks together: one line around the scheme, and one line between two blocks, in the middle of their road (not one line for each side of it)
def soft(p, closed=False):
    for _ in range(2):                                                         # rounds the corners (Chaikin); the ends of an open line stay
        q = [] if closed else [p[0]]; n = len(p)
        for i in range(n if closed else n - 1): a, c = p[i], p[(i + 1) % n]; q += [(.75 * a[0] + .25 * c[0], .75 * a[1] + .25 * c[1]), (.25 * a[0] + .75 * c[0], .25 * a[1] + .75 * c[1])]
        p = q if closed else q + [p[-1]]
    return list(LineString(p + p[:1] if closed else p).simplify(.8).coords)
def net(G):
    U = grow(grow(unary_union(list(G.values())), 46), -46); U = max(U.geoms, key=lambda g: g.area) if hasattr(U, "geoms") else U; U = Polygon(U.exterior).simplify(3)
    w, h, K = int(D["w"]) + 2, int(D["h"]) + 2, sorted(G); depth = []
    for b in K:                                                                # how deep a point lies in a block (outside: how far away it is, below zero)
        m = np.zeros((h, w), np.uint8); cv2.fillPoly(m, [np.int32(np.round(G[b].exterior.coords))], 1); depth.append(cv2.distanceTransform(m, cv2.DIST_L2, 5) - cv2.distanceTransform(1 - m, cv2.DIST_L2, 5))
    T = np.argmax([cv2.GaussianBlur(d, (0, 0), 3) for d in depth], 0); step = {}      # every point belongs to one block; the lines run between points of two blocks
    def edge(p, q, a, c): step.setdefault(p, []).append((q, a, c)); step.setdefault(q, []).append((p, a, c))
    for y, x in zip(*np.nonzero(T[:, 1:] != T[:, :-1])): edge((x + .5, y - .5), (x + .5, y + .5), *sorted((T[y, x], T[y, x + 1])))
    for y, x in zip(*np.nonzero(T[1:] != T[:-1])): edge((x - .5, y + .5), (x + .5, y + .5), *sorted((T[y, x], T[y + 1, x])))
    ends = [p for p, q in step.items() if len(q) != 2]; used, L = set(), [soft(list(U.exterior.coords)[:-1], True)]
    for p in ends:
        for q, a, c in step[p]:
            if (p, q) in used: continue
            way = [p, q]; used |= {(p, q), (q, p)}
            while len(step[way[-1]]) == 2:
                n = [e[0] for e in step[way[-1]] if e[0] != way[-2]]
                if not n: break
                used |= {(way[-1], n[0]), (n[0], way[-1])}; way.append(n[0])
            g = LineString(way).simplify(5).intersection(U.buffer(3))
            for g in getattr(g, "geoms", [g]):
                if g.geom_type == "LineString" and g.length > 40: L.append(soft(list(g.coords))); print("border", K[a], K[c], round(g.length), "points", len(L[-1]))
    print("net:", len(L), "lines,", sum(map(len, L)), "points"); return [[round(v) for p in q for v in p] for q in L]
R = {b: calm(b) for b in "ABCDEFGH" if b in D["blocks"]}
J = json.load(open(F)); J["rims"] = {b: [[round(v) for p in list(g.exterior.coords)[:-1] for v in p]] for b, (g, _, _) in R.items()}; J["net"] = net({b: g for b, (g, _, _) in R.items()}); json.dump(J, open(F, "w"), separators=(",", ":"))
with open(W + "/src/block-rims.json", "w") as o: json.dump(J["rims"], o, separators=(",", ":")); o.write("\n")             # the same lines for the numbered plan (src/plan.js)
if len(sys.argv) > 1:
    from PIL import Image, ImageDraw
    im = Image.new("RGB", (int(D["w"]), int(D["h"])), "#eef"); d = ImageDraw.Draw(im); col = ["#B04761", "#1177cc", "#C08F2C", "#0B3A40"]
    for i, (b, (g, u, p)) in enumerate(R.items()):
        for q in (p.geoms if hasattr(p, "geoms") else [p]): d.polygon([tuple(c) for c in q.exterior.coords], fill="#cfd8b8", outline="#9aa87a")
        for q in (u.geoms if hasattr(u, "geoms") else [u]): d.line([tuple(c) for c in q.exterior.coords], fill="#99a", width=1)
        d.line([tuple(c) for c in g.exterior.coords], fill=col[i % 4], width=5, joint="curve")
    for q in J["net"]: d.line(list(zip(q[0::2], q[1::2])), fill="#000", width=3, joint="curve")
    im.save(sys.argv[1]); print(im.size)
