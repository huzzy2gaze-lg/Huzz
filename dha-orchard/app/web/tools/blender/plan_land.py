#!/usr/bin/env python3
"""The land from straight above for the numbered plan of the page (src/plan.js): the same Blender land, in four levels of sharpness.
  python3 plan_land.py list <land dir> <work dir>                 -> <work dir>/pieces.json, for: land_scene.py plan <land dir> <work dir>/exr --pieces <work dir>/pieces.json --spp 8
  python3 plan_land.py cut  <land dir> <work dir> [only-level]    -> public/plan-land/*.webp and src/plan-land.json (which tiles exist)
Everything is in plan units (plotdata.json, 2096.1 wide; 1 unit = 1.609 m). A tile has 512 dots and a rim of 1 dot, so no line shows between two tiles.
Outside of the scheme the land is a little darker and greyer: the eye stays on the plots. Nothing on the plan is moved."""
import sys, os, json, subprocess
import numpy as np, cv2
from scipy import ndimage as nd
from PIL import Image
HERE = os.path.dirname(os.path.abspath(__file__)); MODE, LAND, WORK = sys.argv[1:4]; OUT = HERE + '/../../public/plan-land'
PW, PH = 4367, 3575; UN = PW / 2096.1; M = 337.3143; sx = lambda u: (u * UN - PW / 2) / (PW / 10); sz = lambda v: (v * UN - PH / 2) / (PW / 10); RIM = 1
LV = {1: dict(tile=400, x0=-400, y0=-400, nx=7, ny=6, group=4, mp=.5), 2: dict(tile=160, x0=-240, y0=-240, nx=16, ny=14, group=4, mp=.3), 3: dict(tile=80, x0=0, y0=80, nx=26, ny=20, group=4, mp=.2)}
UNDER = dict(r=[-1400, -1300, 4900, 4316], w=2048)                               # the whole land as one picture: it is always there
D = np.load(LAND + '/scheme.npz')['dsch']
def far(u, v): return nd.map_coordinates(D, [(sz(v) * PW / 10 + PH / 2) / 4 + 700, (sx(u) * PW / 10 + PW / 2) / 4 + 700], order=1, mode='nearest') * M   # metres to the scheme
def near(l, j, i): q = LV[l]; t = q['tile']; a = np.linspace(0, t, 9); U, V = np.meshgrid(q['x0'] + i * t + a, q['y0'] + j * t + a); return float(far(U, V).min())
want = {1: {(j, i) for j in range(LV[1]['ny']) for i in range(LV[1]['nx'])}, 2: {(j, i) for j in range(LV[2]['ny']) for i in range(LV[2]['nx']) if near(2, j, i) < 230}, 3: {(j, i) for j in range(LV[3]['ny']) for i in range(LV[3]['nx']) if near(3, j, i) < 12}}
kids = lambda j, i: [(int((LV[2]['y0'] + j * 160 + b * 80 - LV[3]['y0']) // 80), int((LV[2]['x0'] + i * 160 + a * 80 - LV[3]['x0']) // 80)) for b in (0, 1) for a in (0, 1)]
full = {t for t in want[2] if all(k in want[3] for k in kids(*t))}                # these come from the sharper level

if MODE == 'list':
    P = []; MAR = 24                                                                # dots around a piece: there the noise filter sees less
    for l in (3, 2, 1):
        q = LV[l]; g = q['group']; ppu = 512 / q['tile']
        for J in range(0, q['ny'], g):
            for I in range(0, q['nx'], g):
                T = [(j, i) for j in range(J, J + g) for i in range(I, I + g) if (j, i) in want[l] and not (l == 2 and (j, i) in full)]
                if not T: continue
                j0, j1, i0, i1 = min(t[0] for t in T), max(t[0] for t in T) + 1, min(t[1] for t in T), max(t[1] for t in T) + 1; m = MAR / ppu; u0, u1, v0, v1 = q['x0'] + i0 * q['tile'] - m, q['x0'] + i1 * q['tile'] + m, q['y0'] + j0 * q['tile'] - m, q['y0'] + j1 * q['tile'] + m
                P.append(dict(n=f'{l}-{j0:02d}-{i0:02d}', l=l, j=j0, i=i0, r=[sx(u0), sx(u1), sz(v0), sz(v1)], w=round((u1 - u0) * ppu), h=round((v1 - v0) * ppu), sharp=True, mp=q['mp']))
    r, w = UNDER['r'], UNDER['w']; P.append(dict(n='0-00-00', l=0, j=0, i=0, r=[sx(r[0]), sx(r[0] + r[2]), sz(r[1]), sz(r[1] + r[3])], w=w, h=round(w * r[3] / r[2]), sharp=False))
    os.makedirs(WORK, exist_ok=True); json.dump(P, open(WORK + '/pieces.json', 'w')); print({l: len(want[l]) for l in want}, 'from the sharper level', len(full), 'pieces', len(P), 'million dots', {l: round(sum(p['w'] * p['h'] for p in P if p['l'] == l) / 1e6, 1) for l in range(4)}); sys.exit()

os.makedirs(OUT, exist_ok=True); P = json.load(open(WORK + '/pieces.json')); MAR = 24; tiles = {}
def soft(a):                                                                       # the shade under the trees is a dark blue-green, not black: the trees stay readable
    x = np.clip(a.astype(np.float32) / 255, 0, 1); L = (x @ np.float32([.11, .59, .30]))[..., None]; return np.clip(x ** .94 + np.float32([.46, .50, .30]) * np.clip(1 - L / .42, 0, 1) ** 1.6 * .15, 0, 1) * 255
def shade(a, u0, v0, ppu):                                                          # darker and greyer outside of the scheme
    h, w = a.shape[:2]; U, V = np.meshgrid(u0 + (np.arange(0, w, 8) + .5) / ppu, v0 + (np.arange(0, h, 8) + .5) / ppu); d = cv2.resize(far(U, V).astype(np.float32), (w, h), interpolation=cv2.INTER_LINEAR); t = np.clip((d - 4) / 130, 0, 1); t = (t * t * (3 - 2 * t))[..., None]
    a = soft(a); g = a @ np.float32([.114, .587, .299]); return a + ((a * .72 + g[..., None] * .28) * np.float32([.72, .70, .685]) - a) * t
def picture(p):
    f = f"{WORK}/png/{p['n']}.png"; e = f"{WORK}/exr/{p['n']}.exr"; os.makedirs(WORK + '/png', exist_ok=True)
    if not os.path.exists(f) or os.path.getmtime(f) < os.path.getmtime(e): subprocess.run([sys.executable, HERE + '/finish.py', LAND, e, f, '--ortho', '1', '--state', 'plan'], check=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    return cv2.imread(f)
QUALITY = {0: 60, 1: 70, 2: 66, 3: 62}
def save(name, a, l): Image.fromarray(np.clip(a + .5, 0, 255).astype(np.uint8)[..., ::-1]).save(f'{OUT}/{name}.webp', 'WEBP', quality=QUALITY[l], method=5); return os.path.getsize(f'{OUT}/{name}.webp')
ONLY = int(sys.argv[4]) if len(sys.argv) > 4 else None
def piece(p):                                                                       # one picture from Blender -> its tiles. Returns the sizes, the tiles, and small copies for the level below
    l = p['l']; a = picture(p); size, done, small = [], [], {}
    if l == 0:                                                                      # the whole land in one file: it must be small, so it gets softer with the distance to the scheme
        r = UNDER['r']; ppu = a.shape[1] / r[2]; a = shade(a, r[0], r[1], ppu); h, w = a.shape[:2]; U, V = np.meshgrid(r[0] + (np.arange(w) + .5) / ppu, r[1] + (np.arange(h) + .5) / ppu); d = far(U, V)
        for s, d0, d1 in ((1.1, 60, 260), (2.6, 300, 900)): t = np.clip((d - d0) / (d1 - d0), 0, 1)[..., None]; a = a + (cv2.GaussianBlur(a, (0, 0), s) - a) * t
        return l, [save('base', a, 0)], [], {}
    q = LV[l]; ppu = 512 / q['tile']; a = shade(a, q['x0'] + p['i'] * q['tile'] - MAR / ppu, q['y0'] + p['j'] * q['tile'] - MAR / ppu, ppu)
    if l == 1:                                                                      # at the outer border this level gets as soft as the small picture under it: no edge shows where the tiles end
        h, w = a.shape[:2]; X, Y = np.meshgrid(p['i'] * q['tile'] + (np.arange(w) - MAR + .5) / ppu, p['j'] * q['tile'] + (np.arange(h) - MAR + .5) / ppu); d = np.minimum(np.minimum(X, q['nx'] * q['tile'] - X), np.minimum(Y, q['ny'] * q['tile'] - Y))
        for s, d0 in ((3., 250), (8., 150)): t = np.clip(1 - d / d0, 0, 1)[..., None]; a = a + (cv2.GaussianBlur(a, (0, 0), s) - a) * np.clip(t * 1.6, 0, 1)
    for j in range(p['j'], p['j'] + round((p['h'] - 2 * MAR) / 512)):
        for i in range(p['i'], p['i'] + round((p['w'] - 2 * MAR) / 512)):
            if (j, i) not in want[l]: continue
            y, x = MAR + (j - p['j']) * 512, MAR + (i - p['i']) * 512
            if l == 3: small[j, i] = cv2.resize(a[y - 2:y + 514, x - 2:x + 514], (258, 258), interpolation=cv2.INTER_AREA)
            if (l != 2 or (j, i) not in full) and (ONLY is None or l == ONLY): size.append(save(f'{l}-{j:02d}-{i:02d}', a[y - RIM:y + 512 + RIM, x - RIM:x + 512 + RIM], l)); done.append((j, i))
    return l, size, done, small
def joined(j, i, t):                                                                # a tile of level 2 from four tiles of level 3
    a = np.zeros((514, 514, 3), np.float32)
    for n in range(4): y, x = (n // 2) * 256, (n % 2) * 256; a[y + (n // 2):y + 257 + (n // 2), x + (n % 2):x + 257 + (n % 2)] = t[n][(n // 2):257 + (n // 2), (n % 2):257 + (n % 2)]
    return save(f'2-{j:02d}-{i:02d}', a, 2)
from concurrent.futures import ProcessPoolExecutor
size, done, tiles = {}, {1: set(), 2: set(), 3: set()}, {}; TODO = [p for p in P if (ONLY is None or p['l'] == ONLY or (ONLY == 2 and p['l'] == 3)) and os.path.exists(f"{WORK}/exr/{p['n']}.exr")]
with ProcessPoolExecutor(int(os.environ.get('WORKERS', 4))) as pool:
    for l, z, d, t in pool.map(piece, TODO): size.setdefault(l, []).extend(z); tiles.update(t); done[l].update(d) if l else None
    if ONLY in (None, 2):
        T = [(j, i) for j, i in sorted(full) if all(k in tiles for k in kids(j, i))]; size.setdefault(2, []).extend(pool.map(joined, *zip(*[(j, i, [tiles[k] for k in kids(j, i)]) for j, i in T]))) if T else None; done[2].update(T)
if ONLY is None:
    json.dump({'about': 'Made by tools/blender/plan_land.py: the land from above for the numbered plan. has: one letter for each tile, row by row, 1 = it exists', 'under': UNDER['r'], 'levels': [dict(k=l, tile=LV[l]['tile'], x=LV[l]['x0'], y=LV[l]['y0'], nx=LV[l]['nx'], ny=LV[l]['ny'], has=''.join('1' if (j, i) in done[l] else '0' for j in range(LV[l]['ny']) for i in range(LV[l]['nx']))) for l in (1, 2, 3)]}, open(HERE + '/../../src/plan-land.json', 'w'), separators=(',', ':'))
print({k: (len(v), 'tiles', sum(v) // 1024, 'KB', 'biggest', max(v) // 1024) for k, v in size.items() if v}, 'pieces', len(TODO), 'of', len(P))
