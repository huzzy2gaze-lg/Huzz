# The calm outline of every block for the live land: python3 rims.py [preview.png]      reads public/plotdata.json, writes "rims" into public/land/land.json and src/block-rims.json
# The border on the plan has many small steps and thin tails; from the air that looks like a scribble. Here notches and tails are closed,
# and every plot of the block stays inside. Only the drawn line changes: no plot moves. Numbers: plan units, x and y after each other. Needs shapely.
import json, os, sys
from shapely.geometry import Polygon, box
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
R = {b: calm(b) for b in "ABCDEFGH" if b in D["blocks"]}
J = json.load(open(F)); J["rims"] = {b: [[round(v) for p in list(g.exterior.coords)[:-1] for v in p]] for b, (g, _, _) in R.items()}; json.dump(J, open(F, "w"), separators=(",", ":"))
with open(W + "/src/block-rims.json", "w") as o: json.dump(J["rims"], o, separators=(",", ":")); o.write("\n")             # the same lines for the numbered plan (src/plan.js)
if len(sys.argv) > 1:
    from PIL import Image, ImageDraw
    im = Image.new("RGB", (int(D["w"]), int(D["h"])), "#eef"); d = ImageDraw.Draw(im); col = ["#B04761", "#1177cc", "#C08F2C", "#0B3A40"]
    for i, (b, (g, u, p)) in enumerate(R.items()):
        for q in (p.geoms if hasattr(p, "geoms") else [p]): d.polygon([tuple(c) for c in q.exterior.coords], fill="#cfd8b8", outline="#9aa87a")
        for q in (u.geoms if hasattr(u, "geoms") else [u]): d.line([tuple(c) for c in q.exterior.coords], fill="#99a", width=1)
        d.line([tuple(c) for c in g.exterior.coords], fill=col[i % 4], width=5, joint="curve")
    im.save(sys.argv[1]); print(im.size)
