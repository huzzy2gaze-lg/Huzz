#!/usr/bin/env python3
"""The hills of the first picture as a strip with a clear sky (public/land/ridge-<w|p>.webp). It lies over the headline, so the
hills stand in front of the letters from the first moment, also without the live 3D.
  python3 ridge.py <shot-hero-w.png> <hero-w.exr> <out.webp> <width>"""
import sys, numpy as np, cv2
from PIL import Image
import OpenEXR
shot, exr, out, w = sys.argv[1], sys.argv[2], sys.argv[3], int(sys.argv[4])
f = OpenEXR.File(exr, separate_channels=True); a = next(np.asarray(c.pixels, np.float32) for p in f.parts for k, c in p.channels.items() if k.endswith('Combined.A') and 'Noisy' not in k)
im = cv2.imread(shot); h = round(im.shape[0] * w / im.shape[1]); im = cv2.resize(im, (w, h), interpolation=cv2.INTER_AREA); a = np.clip(cv2.resize(a, (w, h), interpolation=cv2.INTER_AREA), 0, 1)
top = np.where((a > .5).any(0), (a > .5).argmax(0), h).astype(np.float32); top = cv2.GaussianBlur(top[None], (0, 0), w / 60)[0]   # the ridge line, smooth
y = np.arange(h, dtype=np.float32)[:, None]; k = h * .085; fade = np.clip((top[None] + 2.2 * k - y) / k, 0, 1); fade = fade * fade * (3 - 2 * fade)
al = (a * fade * 255).round().astype(np.uint8); y0, y1 = max(0, int(top.min()) - 6), min(h, int(top.max() + 2.2 * k) + 2)
rgba = np.dstack([im[..., ::-1], al]); rgba[al == 0] = 0
Image.fromarray(rgba, 'RGBA').save(out, 'WEBP', quality=72, alpha_quality=88, method=6, exact=False)
import os; print(out, w, h, 'band', y0, y1, os.path.getsize(out) // 1024, 'KB')
