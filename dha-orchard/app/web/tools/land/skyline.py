#!/usr/bin/env python3
# The edge of the hills in the first picture, for src/land-sky.js: there the sun goes down and the moon comes up. It reads the strips of the hills (public/land/ridge-<w|p>.webp).
#   python3 tools/land/skyline.py      writes the two lists into src/land-sky.js. Run it again after new pictures of the first screen
import os, re, numpy as np
from PIL import Image
HERE = os.path.dirname(os.path.abspath(__file__)); LAND = HERE + "/../../public/land/"; OUT = HERE + "/../../src/land-sky.js"
s = open(OUT).read()
for v, n in (("w", 160), ("p", 108)):
    a = np.asarray(Image.open(f"{LAND}ridge-{v}.webp").getchannel("A"), float) / 255; h, w = a.shape
    top = np.argmax(a > .5, axis=0) * 2000 / h                                       # in half dots of a picture that is 1000 dots high
    y = [int(round(float(np.interp(i / n * (w - 1), np.arange(w), top)))) for i in range(n + 1)]
    s, k = re.subn(rf"(\n  {v}: )\[[^\]]*\]", lambda m: m.group(1) + str(y).replace(" ", ""), s); assert k == 1; print(v, len(y), min(y) / 2, max(y) / 2)
open(OUT, "w").write(s)
