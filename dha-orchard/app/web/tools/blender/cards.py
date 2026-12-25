"""The pictures of the cards "Other blocks" on the block pages: each block from the air with its border.
python3 cards.py <folder of the finished 3456 wide views> <public/blocks>
Cut from shot-<A|B|C>-w.png; the border comes from tools/block-outlines.json (the same line as on the pages)."""
import json, os, re, sys
import cv2, numpy as np
SRC, OUT = sys.argv[1:3]; ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'); LINES = json.load(open(ROOT + '/block-outlines.json'))
ASPECT, WIDE, HIGH = 1.6, .86, .56                                       # the card; the block takes at most this part of its width and of its height
TOP = .10                                                                # free land above the block. Below it the words stand
def points(d): return [np.float32(re.findall(r'-?\d+\.?\d*', p)).reshape(-1, 2) for p in re.split('[Mm]', d) if p.strip()]
for b in 'ABC':
    im = cv2.imread(f'{SRC}/shot-{b}-w.png'); k = im.shape[1] / 2592; ls = [p * k for p in points(LINES[f'{b}-w'])]; q = np.concatenate(ls); (x0, y0), (x1, y1) = q.min(0), q.max(0)
    w = max((x1 - x0) / WIDE, (y1 - y0) / HIGH * ASPECT); h = w / ASPECT; x = (x0 + x1) / 2 - w / 2; y = y0 - TOP * h
    x, y = np.clip(x, 0, im.shape[1] - w), np.clip(y, 0, im.shape[0] - h); S = 2560 / w; M = np.float32([[S, 0, -x * S], [0, S, -y * S]])
    c = cv2.warpAffine(im, M, (2560, 1600), flags=cv2.INTER_LANCZOS4 if S > 1 else cv2.INTER_AREA).astype(np.float32); print(b, 'cut', round(w), 'x', round(h), 'from', im.shape[1], 'block', [round(float(v)) for v in ((x0 - x) / w * 100, (x1 - x) / w * 100, (y0 - y) / h * 100, (y1 - y) / h * 100)])
    ls = [((p - (x, y)) * S * 16).round().astype(np.int32).reshape(-1, 1, 2) for p in ls]
    for n, W, H, Q, L in (('l', 1280, 800, 62, 11), ('s', 720, 450, 62, 20)):   # L: the line is about 3 px wide on the page, on a laptop and on a phone
        p = c
        for wide, col, a in ((round(L * 2.4), (42, 37, 6), .5), (L, (178, 160, 242), 1.)):
            m = np.zeros(c.shape[:2], np.uint8); cv2.polylines(m, ls, True, 255, wide, cv2.LINE_AA, 4); m = (m / 255. * a)[..., None]; p = p * (1 - m) + np.float32(col) * m
        f = f'{OUT}/card-{b.lower()}-{n}.webp'; cv2.imwrite(f, cv2.resize(np.clip(p, 0, 255).astype(np.uint8), (W, H), interpolation=cv2.INTER_AREA), [cv2.IMWRITE_WEBP_QUALITY, Q]); print(f, os.path.getsize(f) // 1024, 'KB')
