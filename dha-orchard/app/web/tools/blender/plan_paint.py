#!/usr/bin/env python3
"""The finished land of the scheme from straight above, sharp enough for the plot search (land_scene.py plan uses it).
It paints one small piece at a time, 0.2 m a dot, from the official FGEHA plan: every plot, street and park at its place (nothing is moved).
Illustration only: grass, kerbs, footpaths and road markings. The noise hangs on the land, not on the piece, so no seam shows."""
import json, math, os
import numpy as np, cv2
from scipy import ndimage as nd
PW, PH = 4367, 3575; U = PW / 10; M = 337.3143; MU = M / U                       # plan pixels, plan pixels per unit, metres per unit, metres per plan pixel
PUB = os.path.dirname(os.path.abspath(__file__)) + '/../../public'
_l = np.linspace(0, 1, 4096); LUT = np.round(np.where(_l <= .0031308, _l * 12.92, 1.055 * _l ** (1 / 2.4) - .055) * 255).astype(np.uint8)
def enc8(l): return LUT[(np.clip(l, 0, 1) * 4095).astype(np.uint16)]              # linear -> sRGB
def C(*l): return np.float32(l)

class Scheme:
    def __init__(s, land):
        Q = np.load(land + '/scheme.npz'); s.use, dr, s.dsch, ins, s.hw = (Q[k] for k in ('use', 'dr', 'dsch', 'inside', 'hw'))
        s.dr = cv2.GaussianBlur(dr.astype(np.float32), (0, 0), 1.1)                # soft: a line at a fixed distance has no steps
        s.ins = cv2.GaussianBlur(ins.astype(np.float32), (0, 0), 5 / MU); s.masks = [cv2.GaussianBlur((s.use == u).astype(np.float32), (0, 0), 1.3) for u in range(7)]
        s.park = nd.distance_transform_edt(s.use == 3).astype(np.float32) * MU
        g = json.load(open(PUB + '/plotdata.json')); k = PW / g['w']; r = np.random.default_rng(17)
        s.plots = [(np.array(q[3], float).reshape(-1, 2) * k, q[1]) for q in g['plots']]; s.tone = np.clip(r.normal(.72, .21, len(s.plots)), .12, 1); s.val = 1 + r.uniform(-.09, .09, len(s.plots))
        s.box = np.array([(*p.min(0), *p.max(0)) for p, _ in s.plots]); s.tex = {}
    def noise(s, xs, zs, size, seed):                                              # soft random pattern, mean 0, spread 1; size in metres. xs, zs: places in metres
        if seed not in s.tex: t = np.random.default_rng(seed).normal(0, 1, (512, 512)).astype(np.float32); s.tex[seed] = np.pad(t, 4, mode='wrap')
        a = np.float32((xs / size) % 512 + 4); b = np.float32((zs / size) % 512 + 4); X, Z = np.meshgrid(a, b); return cv2.remap(s.tex[seed], X, Z, cv2.INTER_CUBIC) * 1.35
    def far(s, x, z): return nd.map_coordinates(s.dsch, [(z * U + PH / 2) / 4 + 700, (x * U + PW / 2) / 4 + 700], order=1, mode='nearest') * M   # metres to the scheme
    def paint(s, xa, xb, za, zb, w):                                               # scene units; -> picture (sRGB, 8 bit), how much of it is scheme (0..1)
        st = (xb - xa) / w; h = round((zb - za) / st); mpx = st * M; xs, zs = (xa + (np.arange(w) + .5) * st), (za + (np.arange(h) + .5) * st)
        mx, my = np.meshgrid((xs * U + PW / 2 - .5).astype(np.float32), (zs * U + PH / 2 - .5).astype(np.float32)); xm, zm = (xs + 40) * M, (zs + 40) * M
        smp = lambda a, o=cv2.INTER_CUBIC: cv2.remap(a, mx, my, o, borderMode=cv2.BORDER_CONSTANT, borderValue=0); n = lambda parts: sum(s.noise(xm, zm, m_, 100 + int(m_ * 10)) * a_ for m_, a_ in parts)
        us = np.zeros((h, w), np.uint8); top = np.full((h, w), -1, np.float32)
        for u in range(7): v = smp(s.masks[u]); b = v > top; us[b] = u; top[b] = v[b]
        ds, hw, ins, pd = smp(s.dr), smp(s.hw, cv2.INTER_NEAREST), smp(s.ins, cv2.INTER_LINEAR), smp(s.park, cv2.INTER_LINEAR)
        fine = n(((.5, .10), (1.1, .09), (2.4, .07), (6, .06), (17, .07), (55, .05))); big = n(((9, .5), (38, .6), (120, .7)))
        c = np.array([(.27, .215, .155), (.050, .051, .054), (.17, .19, .09), (.052, .098, .024), (.30, .275, .225), (.165, .165, .092), (.13, .145, .068)], np.float32)[us]
        dry = np.clip(.35 + .22 * big, 0, 1)[..., None]; g = us == 3; c[g] = (c * (1 - dry * .5) + C(.115, .135, .05) * dry * .5)[g]                  # lawns: fresh and drier patches
        path = g & (((pd > 9) & (pd < 11.4)) | ((np.abs(np.sin((mx + my * .7) * MU / 46 + np.sin(my * MU / 60))) < .028) & (pd > 11))); c[path] = (.33, .29, .235)
        op = (us == 5) | (us == 4) | (us == 6); dd = np.clip(.42 + .3 * big, 0, 1)[..., None] * .62; c[op] = (C(.225, .205, .125) * dd + C(.085, .125, .040) * (1 - dd))[op]; c[us == 4] = (c * .74 + C(.27, .262, .225) * .26)[us == 4]
        road = us == 1; wide = hw > 19; midw = (hw > 10.4) & ~wide; e1 = np.where(wide, 6.6, np.where(midw, 4.2, 2.7)); f1 = np.where(wide, 1.9, 1.5)
        c[road & (ds < e1)] = (.066, .108, .032); c[road & (ds < f1)] = (.33, .315, .285); c[road & (ds >= e1) & (ds < e1 + .34)] = (.46, .45, .42)            # footpath, grass, kerb
        dash = (np.sin(mx * MU * .62) + np.sin(my * MU * .62)) > 0; line = np.zeros_like(road)
        for q in (10.4, 13.9): line |= wide & (np.abs(ds - q) < .12) & dash
        line |= wide & ((np.abs(ds - 7.5) < .11) | (np.abs(ds - 17.3) < .11)); c[road & line] = (.55, .55, .53)
        med = road & wide & (ds > 18.6); c[med] = (.058, .106, .026); c[road & wide & (ds > 18.0) & (ds <= 18.6)] = (.46, .45, .42); lane = road & ~med & (ds > e1)
        c *= (1 + fine * np.where(lane, .45, 1.))[..., None]
        P = lambda p: np.round(((p - (PW / 2, PH / 2)) / U - (xa, za)) / st * 8).astype(np.int32); x0, x1, y0, y1 = xa * U + PW / 2, xb * U + PW / 2, za * U + PH / 2, zb * U + PH / 2
        see = np.flatnonzero((s.box[:, 2] > x0 - 4) & (s.box[:, 0] < x1 + 4) & (s.box[:, 3] > y0 - 4) & (s.box[:, 1] < y1 + 4)); id_ = np.zeros((h, w), np.int32)
        for j, i in enumerate(see): cv2.fillPoly(id_, [P(s.plots[i][0])], j + 1, cv2.LINE_8, 3)
        if len(see):                                                               # every plot a little different: dry grass to green grass, and patches in it
            t = np.concatenate([[0], s.tone[see]])[id_] + big * .10 + n(((5, .10), (2.2, .07))); t = np.clip(t, 0, 1)[..., None]; v = np.concatenate([[1], s.val[see]])[id_][..., None]
            pk = id_ > 0; c[pk] = ((C(.215, .205, .096) * (1 - t) + C(.082, .134, .036) * t) * v * (1 + fine * 1.15)[..., None])[pk]
            _, lab = cv2.distanceTransformWithLabels((~pk).astype(np.uint8), cv2.DIST_L2, 5, labelType=cv2.DIST_LABEL_PIXEL); near = np.zeros(lab.max() + 1, np.int32); near[lab[pk]] = id_[pk]; full = np.where((us == 2) | pk, near[lab], -1)   # the narrow strip between two plots belongs to the nearest plot
            gap = (us == 2) & ~pk; t2 = np.concatenate([[0], s.tone[see]])[near[lab]][..., None]; c[gap] = ((C(.215, .205, .096) * (1 - t2) + C(.082, .134, .036) * t2) * (1 + fine * 1.15)[..., None])[gap]
            lo, hi = cv2.erode(full.astype(np.float32), np.ones((3, 3))), cv2.dilate(full.astype(np.float32), np.ones((3, 3))); line = ((hi != lo) & (full >= 0)).astype(np.uint8); r_ = max(1, round(.62 / mpx)); line = cv2.dilate(line, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (r_, r_)))   # one thin pale line, in the middle of the strip
            k = (cv2.GaussianBlur(line.astype(np.float32), (0, 0), .8) * .78)[..., None]; c = c * (1 - k) + C(.40, .375, .30) * k
        return enc8(c), np.clip((ins - .35) / .4, 0, 1).astype(np.float32)

if __name__ == '__main__':                                                          # a look at one place: plan_paint.py <land dir> <out.png> x z half-width-in-metres
    import sys; q = Scheme(sys.argv[1]); x, z, r = float(sys.argv[3]), float(sys.argv[4]), float(sys.argv[5]) / M; im, a = q.paint(x - r, x + r, z - r, z + r, int(2 * r * M / .2)); cv2.imwrite(sys.argv[2], im[..., ::-1]); print(im.shape, a.min(), a.max())
