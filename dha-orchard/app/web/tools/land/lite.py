# Files of the light version of the living first screen (src/land-lite.js):
#   python3 tools/land/lite.py <folder with low-w.png, red-w.png, dusk-w.png, late-w.png, early-w.png and the same with -p>      -> public/land/lite-<name>-<p|w>.webp
#   python3 tools/land/lite.py cloud                                                                                   -> public/land/lite-cloud.webp
# The cloud picture holds only the shade (one dark colour, more or less transparent). It is one round: its right edge fits its left edge, so the page puts several side by side and moves them.
# Its upper edge is the far side of the land: there the shade gets thin, so that no line shows under the hills.
import sys, os
import numpy as np
from PIL import Image
OUT = os.path.join(os.path.dirname(__file__), '../../public/land')
SIZE = {'p': (720, 1654), 'w': (1920, 800)}
SHADE = (2, 38, 66)      # measured: the land under a cloud against the land in the sun (light-dim, light-lit)

def smooth(a, b, v): t = np.clip((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t)

def noise(w, h, beta, seed, low=3.0):  # soft noise that repeats at all four edges
    r = np.random.default_rng(seed); fy = np.fft.fftfreq(h) * h; fx = np.fft.rfftfreq(w) * w; f = np.hypot(fy[:, None], fx[None, :] * h / w); f[0, 0] = 1
    s = (r.normal(size=f.shape) + 1j * r.normal(size=f.shape)) * f ** -beta; s[f < low] = 0; n = np.fft.irfft2(s, s=(h, w)); return n / n.std()

def soft(a, sigma): h, w = a.shape; f = np.exp(-.5 * ((np.fft.fftfreq(h)[:, None] ** 2 + np.fft.rfftfreq(w)[None, :] ** 2) * (2 * np.pi * sigma) ** 2)); return np.clip(np.fft.irfft2(np.fft.rfft2(a) * f, s=(h, w)), 0, 1)

# the clouds of one round: where the middle is, how long, how wide (pixels of the picture). Between them there is free land. The places come from a search: when the page opens
# (VIEW.at in src/land-lite.js), the scheme lies in the sun for two seconds, then one clear cloud goes over it, then it lies in the sun again
CLOUDS = [(93, 108, 137, 60), (7, 289, 99, 54), (432, 305, 63, 66), (637, 134, 64, 37), (423, 212, 104, 31), (10, 205, 51, 26)]

def cloud(seed=47, w=768, h=384):
    y, x = np.mgrid[0:h, 0:w].astype(float); n = noise(w, h, 1.9, seed); x = x + 16 * noise(w, h, 2.2, seed + 1); y = y + 9 * noise(w, h, 2.2, seed + 2); v = np.full((h, w), -9.)
    for cx, cy, a, b in CLOUDS: dx = (x - cx + w / 2) % w - w / 2; v = np.maximum(v, 1 - np.hypot(dx / a, (y - cy) / b))
    a = soft(smooth(-.06, .3, v + .17 * n), 4.2)                                      # soft edges: a cloud is high above its shade
    a = a * smooth(0, .36, (np.arange(h) + .5) / h)[:, None]; im = np.zeros((h, w, 4), np.uint8); im[..., :3] = SHADE; im[..., 3] = np.round(a * 255); return Image.fromarray(im)

if __name__ == '__main__':
    if sys.argv[1] == 'cloud': p = f'{OUT}/lite-cloud.webp'; cloud().save(p, quality=20, alpha_quality=70, method=6); print(p, os.path.getsize(p))
    else:
        for v, size in SIZE.items():
            for n in ('low', 'red', 'dusk', 'late', 'early'):
                p = f'{OUT}/lite-{n}-{v}.webp'; Image.open(f'{sys.argv[1]}/{n}-{v}.png').convert('RGB').resize(size, Image.LANCZOS).save(p, quality=66 if n != 'late' else 72, method=6); print(p, os.path.getsize(p))
