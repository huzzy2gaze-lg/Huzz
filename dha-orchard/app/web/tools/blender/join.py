#!/usr/bin/env python3
"""Joins the parts of one big render (land_scene.py --border) into one file, so a big picture needs no more memory than a small one.
  python3 join.py <out.exr> <W> <H> <part.exr> <x0,y0,x1,y1> [<part.exr> <x0,y0,x1,y1> ...]   (pixels, from the top left; parts overlap, the seam is faded)"""
import sys, numpy as np, OpenEXR
out, W, H = sys.argv[1], int(sys.argv[2]), int(sys.argv[3]); parts = [(sys.argv[i], tuple(map(int, sys.argv[i + 1].split(',')))) for i in range(4, len(sys.argv), 2)]
KEEP = ('Combined.R', 'Combined.G', 'Combined.B', 'Combined.A', 'Position.X', 'Position.Y', 'Position.Z')
acc, wsum = {}, np.zeros((H, W), np.float32)
def ramp(n, a, b, full):                                                           # weight along one side: up from the part's edge, 1 inside; no fade at the edge of the picture
    x = np.arange(n, dtype=np.float32) + .5; w = np.ones(n, np.float32)
    if a > 0: w = np.minimum(w, x / 48)
    if b < full: w = np.minimum(w, (n - x) / 48)
    return np.clip(w, 1e-4, 1)
for f, (x0, y0, x1, y1) in parts:
    ch = {k: np.asarray(c.pixels, np.float32) for p in OpenEXR.File(f, separate_channels=True).parts for k, c in p.channels.items() if 'Noisy' not in k}
    w = ramp(y1 - y0, y0, y1, H)[:, None] * ramp(x1 - x0, x0, x1, W)[None]; wsum[y0:y1, x0:x1] += w
    for e in KEEP:
        k = sorted([c for c in ch if c.endswith(e)], key=len)[0]; a = ch[k]
        assert a.shape == (y1 - y0, x1 - x0), (f, a.shape, (y1 - y0, x1 - x0)); acc.setdefault(e, np.zeros((H, W), np.float32))[y0:y1, x0:x1] += a * w
    del ch
OpenEXR.File({'compression': OpenEXR.ZIP_COMPRESSION, 'type': OpenEXR.scanlineimage}, {'ViewLayer.' + e: a / wsum for e, a in acc.items()}).write(out); print('joined', out, W, H, len(parts), 'parts')
