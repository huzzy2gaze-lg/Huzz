"""Cuts the plan picture of the website into 4 x 4 parts and makes one small picture of the whole plan.

  python3 tools/plan/cut.py        (needs Pillow)

Source: tools/plan/plan-site.webp, FGEHA's official layout plan in the colours of the website (4367 x 3575). Nothing is moved.
The numbered plan (src/plan.js) shows whole.webp at once and loads only the parts that the visitor looks at (1 to 4 of 16 for a plot)."""
import os
from PIL import Image

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(HERE, '..', '..', 'public', 'plan')
N, EDGE = 4, 2  # parts in a row; dots that two neighbours share, so no line shows between them (the same numbers in src/plan.js)

im = Image.open(os.path.join(HERE, 'plan-site.webp')).convert('RGB')
W, H = im.size
os.makedirs(OUT, exist_ok=True)
total = 0
for j in range(N):
    for i in range(N):
        box = (max(0, round(W * i / N) - EDGE), max(0, round(H * j / N) - EDGE), min(W, round(W * (i + 1) / N) + EDGE), min(H, round(H * (j + 1) / N) + EDGE))
        f = os.path.join(OUT, f'{j}{i}.webp')
        im.crop(box).save(f, 'WEBP', quality=86, method=6)
        total += os.path.getsize(f)
f = os.path.join(OUT, 'whole.webp')
im.resize((1600, round(H * 1600 / W)), Image.LANCZOS).save(f, 'WEBP', quality=72, method=6)
print(f'16 parts: {total // 1024} KB, whole: {os.path.getsize(f) // 1024} KB')
