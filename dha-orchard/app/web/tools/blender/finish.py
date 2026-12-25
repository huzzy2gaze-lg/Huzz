#!/usr/bin/env python3
"""Turns a render of land_scene.py into a finished picture: sky and thin cloud, air between the camera and the hills,
light of the street lamps, bloom, tone curve (AgX from Blender's own colour files).
  python3 finish.py <land dir> <in.exr> <out.png|jpg|webp> --view hero-w --state gold [--ev 0.0] [--q 90] [--w 1600] [--moon hero-w-dim.exr]
--strip 0/4: one part of a view all around (a large one needs too much memory in one piece); lay the parts side by side.
--moon: a second render of the same view in even light. A night gets the shape of the land from it (state values "moon", "mixed").
The sky comes from land_scene.py sky (sky-<state>.exr, a full panorama), so the picture and the live scene have one sky."""
import sys, os, json, math
import numpy as np, cv2, OpenEXR, PyOpenColorIO as ocio
HERE = os.path.dirname(os.path.abspath(__file__)); LAND, SRC, OUT = sys.argv[1:4]; M, EX = 337.3143, 1.35
def opt(k, d=None): return sys.argv[sys.argv.index('--' + k) + 1] if '--' + k in sys.argv else d
V = json.load(open(opt('views', HERE + '/views.json'))); V['views'].update({'round-' + k: q for k, q in V['around'].items()}); ST = V['states'][opt('state', 'gold')]; state = ST.get('skyof', opt('state', 'gold'))     # skyof: this light has the sky of another state

def exr(path):                                                                    # all channels of the file as one dictionary
    return {k: np.asarray(c.pixels, np.float32) for p in OpenEXR.File(path, separate_channels=True).parts for k, c in p.channels.items() if 'Noisy' not in k}
def pick(ch, *ends):
    for e in ends:
        k = [c for c in ch if c.endswith(e)]
        if k: return ch[sorted(k, key=len)[0]]
    raise KeyError(ends)
def blur(a, s):                                                                   # large soft blur, fast
    k = max(1, int(s // 4)); h, w = a.shape[:2]; b = cv2.resize(a, (max(2, w // k), max(2, h // k)), interpolation=cv2.INTER_AREA); return cv2.resize(cv2.GaussianBlur(b, (0, 0), s / k, borderType=cv2.BORDER_REPLICATE), (w, h), interpolation=cv2.INTER_CUBIC)

# ---- sky: directions are (north x, up y, south z) = scene axes
def noise2(x, y, seed):                                                          # smooth noise on any coordinates
    r = np.random.default_rng(seed).random((256, 256)).astype(np.float32); xi, yi = np.floor(x).astype(int), np.floor(y).astype(int); u, v = x - xi, y - yi; u, v = u * u * (3 - 2 * u), v * v * (3 - 2 * v); g = lambda a, b: r[(yi + b) & 255, (xi + a) & 255]
    return (g(0, 0) * (1 - u) + g(1, 0) * u) * (1 - v) + (g(0, 1) * (1 - u) + g(1, 1) * u) * v
def fbm(x, y, seed, o=5):
    s, a, t = 0., .5, 0.
    for k in range(o): s = s + noise2(x * 2 ** k, y * 2 ** k, seed + k) * a; t += a; a *= .52
    return s / t
def sundir(): a, e = math.radians(ST['az'] - 357.3), math.radians(ST['el']); return np.array([math.cos(a) * math.cos(e), math.sin(e), math.sin(a) * math.cos(e)])
def sky(d, clouds=True):
    P = exr(f'{LAND}/sky-{state}.exr'); pan = np.stack([pick(P, 'Combined.' + c, c) for c in 'RGB'], -1); h, w = pan.shape[:2]
    az = np.arctan2(d[..., 2], d[..., 0]); el = np.arcsin(np.clip(d[..., 1], -1, 1)); lut = lambda a, e: cv2.remap(pan, (((.5 + a / (2 * np.pi)) % 1) * w - .5).astype(np.float32), ((.5 - np.maximum(e, .024) / np.pi) * h - .5).astype(np.float32), cv2.INTER_LINEAR, borderMode=cv2.BORDER_WRAP)
    c = lut(az, el); hz = (lut(az, np.full_like(el, .026)) + lut(az, np.full_like(el, .060))) * .5; s = sundir(); cs = np.clip(d @ s, -1, 1)
    k = np.clip((-np.degrees(el) - 42) / 34, 0, 1)                                 # straight below the camera all directions of the compass meet: there the air has one colour, or a false beam of light starts at that point
    if k.max() > 0: A = np.linspace(-np.pi, np.pi, 720, endpoint=False, dtype=np.float32)[None]; mid = np.median((lut(A, np.full_like(A, .026)) + lut(A, np.full_like(A, .060))) * .5, axis=(0, 1)); hz = hz + (mid - hz) * (k * k * (3 - 2 * k))[..., None]
    if clouds and ST.get('cirrus', 1):                                             # thin high cloud, streaked by the wind, lit from below when the sun is low
        up = np.maximum(d[..., 1], .02); px, py = d[..., 0] / (up + .10), d[..., 2] / (up + .10); a = .55; x, y = px * math.cos(a) + py * math.sin(a), -px * math.sin(a) + py * math.cos(a)
        wx, wy = fbm(x * .5, y * .5, 5, 3) - .5, fbm(x * .5 + 7, y * .5, 9, 3) - .5; n = fbm(x * .34 + wx * 1.6, y * 1.35 + wy * 1.8, 21, 6); big = fbm(x * .16 + 3, y * .22 + 9, 33, 3)
        den = np.clip((n - .50) / .30, 0, 1) ** 1.3 * np.clip((big - .36) / .26, 0, 1); den *= np.clip((d[..., 1] - .015) / .10, 0, 1) * ST.get('cirrus', 1)
        lit = hz * .55 + np.float32(ST.get('cloud', (1.0, .72, .50))) * hz.mean(-1, keepdims=True) * (.75 + 1.3 * np.clip(cs, 0, 1)[..., None] ** 3); c = c + (lit - c) * (den * .62)[..., None]
    return c, hz, cs

PANO = opt('pano')                                                                 # --pano bottom,top (degrees): a strip of the sky all around, the middle looks north, west is on the left (for the live scene)
if PANO:
    e0, e1 = map(float, PANO.split(',')); w = int(opt('w', 2048)); h = round(w * (e1 - e0) / 360); al = np.zeros((h, w, 1), np.float32); a_, e_ = np.meshgrid(((np.arange(w) + .5) / w - .5) * 2 * np.pi, np.radians(e1 - (np.arange(h) + .5) / h * (e1 - e0)))
    d = np.stack([np.cos(a_) * np.cos(e_), np.sin(e_), np.sin(a_) * np.cos(e_)], -1).astype(np.float32); rgb = np.zeros((h, w, 3), np.float32); pos = rgb
else:
    ch = exr(SRC); rgb = np.stack([pick(ch, 'Combined.' + c) for c in 'RGB'], -1); al = np.clip(pick(ch, 'Combined.A'), 0, 1)[..., None]; pos = rgb if opt('ortho') else np.stack([pick(ch, 'Position.' + c) for c in 'XYZ'], -1); h, w = al.shape[:2]
rgb = np.nan_to_num(rgb, nan=0, posinf=0, neginf=0); wf, lap, cols, ROUND = w, 0, None, None if opt('ortho') or PANO else V['views'][opt('view', 'hero-w')].get('round')
if ROUND:                                                                          # all around the land ends at a different distance in every direction (6 km in the south): from there the plain goes on at the height (ze) and in the colour (ce) of that edge
    row = np.argmax(al[..., 0] > .98, 0); near_ = np.clip(row[None] + np.arange(2, 2 + max(6, h // 90))[:, None], 0, h - 1); at = lambda q: np.take_along_axis(q, near_.reshape(near_.shape + (1,) * (q.ndim - 2)) if q.ndim > 2 else near_, 0)
    ring = lambda q, s: cv2.GaussianBlur(np.concatenate([q, q, q]).astype(np.float32).reshape(3 * w, -1), (0, 0), sigmaX=.01, sigmaY=s)[w:2 * w].reshape(w, -1)      # smooth along the horizon, over the left and right edge of the picture
    ze = ring(np.percentile(at(pos[..., 2]), 25, axis=0), w / 90)[:, 0]; ce = ring(np.median(at(rgb) / np.maximum(at(al), 1e-3), 0), w / 60)
    if opt('strip'): i_, n_ = map(int, opt('strip').split('/')); lap = w // 32; cols = np.arange(i_ * w // n_ - lap, (i_ + 1) * w // n_ + lap); rgb, al, pos = (q[:, cols % wf] for q in (rgb, al, pos)); ze, ce, w = ze[cols % wf], ce[cols % wf], len(cols); ch = None
if opt('ortho'): full = rgb; dist = None
elif PANO: bg, hz, cs = sky(d); full = bg + (np.float32((1., .62, .30)) * hz.mean() * ST.get('glow', .35)) * (np.clip(cs, 0, 1) ** 24)[..., None]
else:
    v = V['views'][opt('view', 'hero-w')]; p = np.array(v['pos'], float)
    b = [float(t) for t in opt('border', '0,1,0,1').split(',')]; b[:2] = (b[:2] if cols is None else [cols[0] / wf, (cols[-1] + 1) / wf]); X, Y = np.meshgrid(b[0] + (np.arange(w) + .5) / w * (b[1] - b[0]), 1 - (b[3] - (np.arange(h) + .5) / h * (b[3] - b[2])))
    if ROUND: a_, e_ = ((X - .5) * 2 * np.pi).astype(np.float32), np.radians(ROUND[1] - Y * (ROUND[1] - ROUND[0])).astype(np.float32); d = np.stack([np.cos(a_) * np.cos(e_), np.sin(e_), np.sin(a_) * np.cos(e_)], -1)      # a view all around (land_scene.py)
    else:
        q = np.array(v['look'], float); f = q - p; f /= np.linalg.norm(f); r = np.cross(f, [0, 1, 0]); r /= np.linalg.norm(r); u = np.cross(r, f)
        d = f + ((X * 2 - 1) * v['tx'])[..., None] * r + ((1 - 2 * Y) * v['ty'])[..., None] * u; d = (d / np.linalg.norm(d, axis=-1, keepdims=True)).astype(np.float32)
    bg, hz, cs = sky(d); cam = np.array([p[0] * M, -p[2] * M, p[1] * M]); has = al[..., 0] > .02
    lost = has & ((np.abs(pos).sum(-1) < 1e-3) | (al[..., 0] < .995)); ok_ = has & ~lost; dist = np.where(ok_, np.linalg.norm(pos - cam, axis=-1), 0).astype(np.float32); pz = np.where(ok_, pos[..., 2], 0).astype(np.float32)
    for _ in range(4):                                                             # pixels on an edge have no exact place: they take the distance of the land beside them
        need = lost & (dist == 0)
        if not need.any(): break
        dd, zz = cv2.dilate(dist, np.ones((3, 3), np.uint8)), cv2.dilate(pz, np.ones((3, 3), np.uint8)); dist = np.where(need, dd, dist); pz = np.where(need, zz, pz)
    h0, h1 = cam[2] / EX, np.where(has, pz / EX, 0)                                 # true heights above the scheme
    H = ST.get('scale', 900.); g = lambda z: np.exp(-np.maximum(z, -60) / H); dz = h1 - h0; mean = np.where(np.abs(dz) > 1, H * (g(h0) - g(h1)) / np.where(np.abs(dz) > 1, dz, 1), g((h0 + h1) / 2))
    tau = (dist * mean / 1000)[..., None] * np.float32(ST.get('beta', (.050, .060, .078))) * v.get('haze', 1.); far = v.get('far'); more = lambda q, m: (far[1] * (np.maximum(q - far[0], 0) / 1e4) ** far[2] * m / .43)[..., None] * np.float32((.82, 1., 1.24)) if far else 0; tau = tau + more(dist, mean)      # far: [from (m), how much at 10 km more, power] = the evening haze over a wide plain: hills and plain fade together (the foot of a hill more than its top), the near land stays clear
    T = np.exp(-tau); air = hz * np.float32(ST.get('air_tint', (1, 1, 1))) * ST.get('air_gain', .92)
    land = rgb / np.maximum(al, 1e-3)
    sky_ = bg
    if ROUND:                                                                      # the plain behind the edge of the land
        tn = np.maximum(-d[..., 1], 1e-4); t_ = np.clip((cam[2] - ze)[None] / tn, 0, 6e5); on = (al[..., 0] < .999) & (d[..., 1] < 0) & (cam[2] > ze)[None]
        wx, wy = cam[0] + d[..., 0] * t_, cam[1] - d[..., 2] * t_; tone = (.62 + .76 * fbm(np.clip(wx, -4e5, 4e5) / 700 + 311, np.clip(wy, -4e5, 4e5) / 700 + 97, 41, 5))[..., None].astype(np.float32); hp = ze[None] / EX
        mp = H * (g(hp) - g(h0)) / np.where(np.abs(cam[2] / EX - hp) > 1, cam[2] / EX - hp, 1); tp = np.exp(-(t_ * mp / 1000)[..., None] * np.float32(ST.get('beta', (.050, .060, .078))) * v.get('haze', 1.)); pl = ce[None] * tone * tp + air * (1 - tp)
        k_ = np.clip(-d[..., 1] / .004, 0, 1)[..., None]; k_ = k_ * k_ * (3 - 2 * k_); bg = np.where(on[..., None], bg + (pl - bg) * k_, bg)
    elif V.get('plain') is not None:                                               # the land model ends about 21 km out: the plain goes on to the horizon, in the colour of its last kilometres
        zp = V['plain'] * M; edge = has & (al[..., 0] > .98) & (pos[..., 2] < 330) & (dist > 17000); dn = np.maximum(-d[..., 1], 1e-4); t_ = (cam[2] - zp) / dn; on = (al[..., 0] < .999) & (d[..., 1] < 0) & (cam[2] > zp)
        if edge.sum() > 400 and on.any():
            c0 = np.median(land[edge], 0); wx, wy = cam[0] + d[..., 0] * t_, cam[1] - d[..., 2] * t_; tone = (.45 + 1.1 * fbm(np.clip(wx, -4e5, 4e5) / 1900 + 311, np.clip(wy, -4e5, 4e5) / 1900 + 97, 41, 4))[..., None].astype(np.float32); hp = zp / EX
            mp = H * (g(hp) - g(h0)) / max(cam[2] / EX - hp, 1); tp = np.exp(-(np.minimum(t_, 6e5) * mp / 1000)[..., None] * np.float32(ST.get('beta', (.050, .060, .078))) * v.get('haze', 1.) - more(np.minimum(t_, 6e5), mp)); pl = c0 * tone * tp + air * (1 - tp)
            k_ = np.clip(-d[..., 1] / v.get('plain_fade', .006), 0, 1)[..., None]; k_ = k_ * k_ * (3 - 2 * k_); bg = np.where(on[..., None], bg + (pl - bg) * k_, bg)     # high cameras: dust hides the far plain, or it looks like a sea
    land = land * T + air * (1 - T)
    if v.get('plain_fade') and V.get('plain') is not None and edge.sum() > 400 and on.any():      # the last kilometres of the model melt into the plain, or its edge looks like a tilted horizon
        sm = lambda x, a, b: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1)); ab = cam[2] > zp; m_ = v.get('melt', (11000, 19500, 260, 430))
        w_ = (sm(dist, m_[0], m_[1]) * (1 - sm(pos[..., 2], m_[2], m_[3])) * (d[..., 1] < 0) * ab * (al[..., 0] > .02))[..., None]; far_ = sky_ + (pl - sky_) * k_; land = land + (far_ - land) * w_
    full = land * al + bg * (1 - al)
    if ROUND: a_, e_ = np.meshgrid((np.arange(512) / 512 - .5) * 2 * np.pi, np.radians(ROUND[1] - (np.arange(160) + .5) / 160 * (ROUND[1] - ROUND[0]))); hzm = sky(np.stack([np.cos(a_) * np.cos(e_), np.sin(e_), np.sin(a_) * np.cos(e_)], -1).astype(np.float32), False)[1].mean()      # the same for every strip
    else: hzm = hz.mean()
    disc = ST.get('glow', .35); full = full + (np.float32((1., .62, .30)) * hzm * disc) * (np.clip(cs, 0, 1) ** 24)[..., None]
    if opt('moon'):                                                                # moon light: a second render of the same view in soft daylight, very weak and blue, stronger on the scheme
        qm = exr(opt('moon')); mo = np.stack([pick(qm, 'Combined.' + c) for c in 'RGB'], -1); mo = cv2.resize(np.nan_to_num(mo), (w, h), interpolation=cv2.INTER_AREA) if mo.shape[:2] != (h, w) else np.nan_to_num(mo); q_ = np.load(LAND + '/scheme.npz'); U_ = 436.7; ph, pw_ = q_['use'].shape
        ins_ = cv2.remap(cv2.GaussianBlur(q_['inside'].astype(np.float32), (0, 0), 9), (pos[..., 0] / M * U_ + pw_ / 2).astype(np.float32), (-pos[..., 1] / M * U_ + ph / 2).astype(np.float32), cv2.INTER_LINEAR, borderValue=0) * (dist > 0); lu = (mo @ np.float32([.2126, .7152, .0722]))[..., None]
        full = full + (lu * .55 + mo * .45) * np.float32(ST.get('moon_tint', (.62, .80, 1.25))) * (ST.get('moon', .02) * (ST.get('moon_out', .45) + (1 - ST.get('moon_out', .45)) * ins_))[..., None] * T * (dist > 0)[..., None]
        lu = (full @ np.float32([.2126, .7152, .0722])) * (dist > 0); cold = np.clip((full[..., 2] / np.maximum(full[..., 0], 1e-6) - 1.4) / .6, 0, 1); full = full * (1 + (np.minimum(1, 1.45 * cv2.GaussianBlur(lu, (0, 0), w / 110) / np.maximum(lu, 1e-6)) - 1) * cold * (dist > 0))[..., None]      # water shows the sky: bright by day, dark at night. No cold light is much brighter than the ground around it
    if ST['night'] > 0:
        gl = ST.get('ground', 1.); lit = full.max(axis=2, keepdims=True); full = np.where(dist[..., None] > 0, full * (1 + (gl - 1) * np.exp(-lit / .35) * np.exp(-np.maximum(dist[..., None], 0) / 4200)), full)   # the light of the lamps on streets and plots, a little stronger (the bright windows stay)
    if ST.get('streets'):                                                          # the asphalt of the scheme shines in the light of its lamps: from far away a street at night is a warm line, not a row of dots
        q_ = np.load(LAND + '/scheme.npz'); D = np.load(LAND + '/lamps.npz'); k_ = D['scheme']; L = D['p'][k_]; U_ = 436.7; mp = M / U_; ph, pw_ = q_['use'].shape; road = cv2.GaussianBlur((q_['use'] == 1).astype(np.float32), (0, 0), .8)
        some = np.random.default_rng(5).uniform(1 - ST.get('mixed', 0), 1 + ST.get('mixed', 0), len(L)).astype(np.float32); big = L[:, 2] > 8.4; I = np.zeros((ph, pw_), np.float32); np.add.at(I, ((L[:, 1] * U_ + ph / 2).astype(int).clip(0, ph - 1), (L[:, 0] * U_ + pw_ / 2).astype(int).clip(0, pw_ - 1)), some * np.where(big, ST.get('avenue', 2.6), 1.))
        near_, far_ = (cv2.GaussianBlur(I, (0, 0), s_ / mp) * 2 * np.pi * (s_ / mp) ** 2 for s_ in ST.get('pools', (6.5, 19.))); G = (near_ * .6 + far_ * .4) * (road + (1 - road) * ST.get('spill', .16))
        X_, Z_ = pos[..., 0] / M * U_ + pw_ / 2, -pos[..., 1] / M * U_ + ph / 2; g = (cv2.remap(G, X_.astype(np.float32), Z_.astype(np.float32), cv2.INTER_LINEAR, borderValue=0) * (dist > 0))[..., None]
        if opt('moon'): al_ = mo / np.maximum(np.median(mo[(g[..., 0] > .8) & (dist > 0)], 0), 1e-6); g = g * np.clip(al_, 0, 2.2)       # asphalt, grass and trees each send back their own part of the light
        full = full + g * np.float32([1., .60, .27]) * ST['streets'] * T
    if ST['night'] > 0:                                                            # the lamp heads: small warm lights, hidden behind hills and houses
        D = np.load(LAND + '/lamps.npz'); L = D['p']; P3 = np.stack([L[:, 0], D['y'] + L[:, 2] / M * 1.0, L[:, 1]], 1) - p; zc = P3 @ f; ok = zc > .05; sx, sy = (P3 @ r)[ok] / zc[ok] / v['tx'], (P3 @ u)[ok] / zc[ok] / v['ty']; zc = zc[ok]; sx, sy = ((sx + 1) / 2 - b[0]) / (b[1] - b[0]) * 2 - 1, 1 - ((1 - sy) / 2 - (1 - b[3])) / (b[3] - b[2]) * 2; inn = (np.abs(sx) < 1) & (np.abs(sy) < 1);   # b: only a part of the picture
        sx, sy, zc = sx[inn], sy[inn], zc[inn]; st = L[ok][inn][:, 3]; ins = D['scheme'][ok][inn]
        ix, iy = ((sx + 1) / 2 * w).astype(int), ((1 - sy) / 2 * h).astype(int); md = dist[iy, ix]; vis = (md == 0) | (md > zc * M * .985); I = np.zeros((h, w, 3), np.float32); st = np.where(ins, st * ST.get('heads', 1.) * np.random.default_rng(6).uniform(1 - ST.get('mixed', 0), 1 + ST.get('mixed', 0), len(st)), st * ST.get('town', 1.)); pw = ST['night'] * st * (max(w / (b[1] - b[0]), h / (b[3] - b[2])) / 2592) ** 2 * np.clip(30 / zc ** 2, .02, 6) * np.exp(-zc * M / 9000); np.add.at(I, (iy[vis], ix[vis]), (np.where(ins[:, None], np.float32([1, .68, .36]), np.float32([1, .60, .28])) * pw[:, None])[vis])
        k = max(w / (b[1] - b[0]), h / (b[3] - b[2])) / 2592; h1, h2, h3 = ST.get('halo', (5, 9, 11)); full = full + (cv2.GaussianBlur(I, (0, 0), 1.0 * max(k, .5)) * h1 + cv2.GaussianBlur(I, (0, 0), 5 * k) * h2 + blur(I, 26 * k) * h3) * ST.get('lampgain', 1.) * v.get('lamp', 1.)   # a small halo only: a wide one hides the lit streets

ev = 2 ** (ST.get('ev', 0) + float(opt('ev', 0))); img = np.maximum(full, 0) * ev * np.float32(ST.get('wb', (1, 1, 1)))
if lap: pad = lap                                                                   # the neighbours are already there
elif ROUND: pad = w // 16; img = np.concatenate([img[:, -pad:], img, img[:, :pad]], 1)     # its left and right edge meet: the glow goes over the edge
else: pad = 0
hi = np.maximum(img - ST.get('bloom_at', 1.2), 0); hi = np.minimum(hi, 12); k = wf / (10900 if pad else 2592); gn, gw = ST.get('bloom', (.06, .05)); img = img + (blur(hi, ST.get('bloom_px', 10) * k) * gn + blur(hi, 60 * k) * gw)
if pad: img = img[:, pad:-pad]
cfg = ocio.Config.CreateFromFile('/usr/local/lib/python3.13/site-packages/bpy/5.3/datafiles/colormanagement/config.ocio'); t = ocio.DisplayViewTransform(src='Linear Rec.709', display='sRGB', view='AgX')
lv = ocio.LegacyViewingPipeline(); lv.setDisplayViewTransform(t); lv.setLooksOverrideEnabled(True); lv.setLooksOverride(ST.get('look', 'AgX - Medium High Contrast')); pr = lv.getProcessor(cfg).getDefaultCPUProcessor()
o = np.ascontiguousarray(img.astype(np.float32)); pr.applyRGB(o); o = np.clip(o, 0, 1)
# the grade: a soft S curve around a pivot, a little more colour, cool shade and warm light (split tone)
k_, pv = ST.get('contrast', 1.18), ST.get('pivot', .44); l = (o @ np.float32([.2126, .7152, .0722]))[..., None]; l2 = np.clip(np.where(l < pv, pv * (l / pv) ** k_, 1 - (1 - pv) * ((1 - l) / (1 - pv)) ** k_), 0, 1); o = o * (l2 / np.maximum(l, 1e-4)); l = l2
sat = ST.get('sat', 1.14); o = l + (o - l) * sat; sh, hl = np.float32(ST.get('shadow_tint', (-.012, .004, .010))), np.float32(ST.get('light_tint', (.014, .004, -.016))); o = np.clip(o + sh * (1 - l) ** 2 * 1.2 + hl * l ** 1.5, 0, 1)
W = int(opt('w', w)); o = cv2.resize(o, (W, round(h * W / w)), interpolation=cv2.INTER_AREA) if W < w else o
if ST.get('lamps'):                                                          # the street lamps shine a little into the air around them. Where many lights stand close together (the town), less
    lin = np.where(o <= .04045, o / 12.92, ((np.maximum(o, 0) + .055) / 1.055) ** 2.4).astype(np.float32); lamp = np.clip(lin[..., 0] - .62 * lin[..., 2], 0, None); s_ = o.shape[1] / (960 if o.shape[0] > o.shape[1] else 1700)
    lamp = (lamp / (1 + cv2.GaussianBlur(lamp, (0, 0), 26 * s_) / .016))[..., None] * np.float32([1, .64, .33]) * ST['lamps'] * (1.5 if o.shape[0] > o.shape[1] else 1); lin = np.clip(lin + .7 * lamp + 1.3 * cv2.GaussianBlur(lamp, (0, 0), 1.9 * s_) + 1.0 * cv2.GaussianBlur(lamp, (0, 0), 6.5 * s_), 0, 1)
    o = np.where(lin <= .0031308, lin * 12.92, 1.055 * np.maximum(lin, 1e-9) ** (1 / 2.4) - .055)
o8 = np.clip(o * 255 + np.random.default_rng(1).uniform(-.5, .5, o.shape) + .0, 0, 255).round().astype(np.uint8)[..., ::-1]     # a little dither: no bands in the sky
q = int(opt('q', 90)); cv2.imwrite(OUT, o8, [cv2.IMWRITE_JPEG_QUALITY, q] if OUT.endswith('jpg') else [cv2.IMWRITE_WEBP_QUALITY, q] if OUT.endswith('webp') else []); print(OUT, o8.shape, os.path.getsize(OUT) // 1024, 'KB', 'mean', o8.mean(axis=(0, 1)).round(1))
