#!/usr/bin/env python3
"""The finished pictures of the land in the sizes of the page, as webp.
  python3 to_web.py <work>/out <public/land>            shot-*.png, base-*.png, round-*.png, sky.png
  python3 to_web.py <work>/acc <public/land>            <w|p>-<lit|dim|low|dusk|late|early>.png (accent.py) -> light-<state>-<w|p>.webp
  ... fine                                              only the wide ones, as -x: 3456 dots, for laptops with a fine screen
  python3 to_web.py <work>/out <public/home> both       only both-*.png, the picture of both schemes
A phone gets smaller views (-p, 900 dots) and smaller grounds (-s). A picture all around (round-A.png) becomes one small file (-s), four
sharp quarters from left to right (-1 to -4), and the same quarters with 1.5 times the dots for a fine screen (-x1 to -x4). Each quarter has
a rim of 8 dots from its neighbours (src/around.js: PARTS, RIM)."""
import sys, os
from concurrent.futures import ProcessPoolExecutor
import cv2, numpy as np
from PIL import Image
SIZE = {'base-core': (3072, 1536), 'base-near': (2304, 1152)}                    # ground pictures: laptop, phone
STATE = {'lit': 70, 'dim': 66, 'low': 66, 'dusk': 66, 'late': 66, 'early': 66}                # the living light: quality of each picture

def jobs(src, fine, both):                                                       # (file, name on the site, width, quality)
    for f in sorted(os.listdir(src)):
        n, e = os.path.splitext(f)
        if e not in ('.png', '.jpg') or both != n.startswith('both-'): continue
        if both: yield f, n, 1080 if n[-1] == 'p' else 2592, 70; continue
        v, _, s = n.partition('-')
        if v in 'wp' and s in STATE: v, name, q = v, 'light-' + s, STATE[s]
        elif n.startswith('shot-'): v, name, q = n[-1], n[:-2], 76
        elif fine: continue
        elif n in SIZE: yield f, n, SIZE[n][0], 50; yield f, n + '-s', SIZE[n][1], 50; continue
        elif n == 'sky': yield f, n, None, 78; continue
        elif n.startswith('round-'):
            yield f, n.lower() + '-s', 2048, 62
            for k in range(4): yield f, f'{n.lower()}-{k + 1}', (k, 8192), 56; yield f, f'{n.lower()}-x{k + 1}', (k, 12288), 46
            continue
        else: continue
        if fine and v == 'w': yield f, name + '-x', 3456, q - 18                 # two of its dots lie on one point of the screen: less quality is enough
        elif not fine: yield f, f'{name}-{v}', 900 if v == 'p' else 2592, q

def one(src, out, f, name, w, q):
    a = cv2.imread(f'{src}/{f}'); o = f'{out}/{name}.webp'
    if isinstance(w, tuple):                                                     # one quarter with its rims; the left and the right edge of the picture belong together
        k, full = w; w = None
        if a.shape[1] < full and '-x' in name: return f'{name}: the picture has only {a.shape[1]} dots'
        if a.shape[1] > full: a = cv2.resize(a, (full, round(a.shape[0] * full / a.shape[1])), interpolation=cv2.INTER_AREA)
        p = a.shape[1] // 4; a = np.concatenate([a[:, -8:], a, a[:, :8]], 1)[:, k * p:(k + 1) * p + 16]
    if w and a.shape[1] < w: raise SystemExit(f'{f} is too small: {a.shape[1]} dots, it needs {w}')
    if w and a.shape[1] > w:                                                     # a little smaller: a sharp filter; much smaller: the mean of the dots
        z = (w, round(a.shape[0] * w / a.shape[1])); a = np.asarray(Image.fromarray(a).resize(z, Image.LANCZOS)) if a.shape[1] < 1.5 * w else cv2.resize(a, z, interpolation=cv2.INTER_AREA)
    Image.fromarray(a[..., ::-1]).save(o, 'WEBP', quality=q, method=6); return f'{name} {a.shape[1]} x {a.shape[0]}, {os.path.getsize(o) // 1024} KB'

if __name__ == '__main__':
    src, out = sys.argv[1:3]; os.makedirs(out, exist_ok=True)
    with ProcessPoolExecutor(2) as p:
        for r in [p.submit(one, src, out, *j) for j in jobs(src, 'fine' in sys.argv[3:], 'both' in sys.argv[3:])]: print(r.result())
