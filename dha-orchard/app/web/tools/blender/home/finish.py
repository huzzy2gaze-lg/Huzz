#!/usr/bin/env python3
"""From the linear render to the finished picture: soft bloom from bright lamps only, AgX, fine grain.
Run alone to try another exposure without rendering: python3 finish.py work/dusk-w.exr prev/dusk-w.jpg dusk 0.2"""
import sys, os
import numpy as np, bpy
LOOK = {'plot': dict(ev=0.22, bloom=.05, thr=6), 'dusk': dict(wb=(1.035, 1.0, .955), ev=0.65, bloom=.10, thr=2.2), 'night': dict(wb=(.93, 1.0, 1.10), ev=0.75, bloom=.12, thr=1.6)}
def _blur(a, s):
    from scipy.ndimage import gaussian_filter
    return np.stack([gaussian_filter(a[..., c], s, mode='nearest', truncate=3) for c in range(3)], -1)
def finish(exr, out, state, ev=0.0, scale=1.0):
    from PIL import Image
    im = bpy.data.images.load(exr, check_existing=False); w, h = im.size; p = np.empty(w * h * 4, np.float32); im.pixels.foreach_get(p); p = p.reshape(h, w, 4); L = LOOK[state]; c = p[..., :3] * 2 ** (L['ev'] + ev) * np.array(L.get('wb', (1, 1, 1)), np.float32); c = np.nan_to_num(np.clip(c, 0, 1e4))
    lum = c.max(-1, keepdims=True); hot = c * np.clip((lum - L['thr']) / (lum + 1e-6), 0, 1); hot = np.minimum(hot, 14); u = w / 960; b = .5 * _blur(hot, 2.2 * u) + .32 * _blur(hot, 7 * u) + .18 * _blur(hot, 22 * u); c = c + b * L['bloom'] * 4
    sc = bpy.context.scene; v = sc.view_settings; sc.display_settings.display_device = 'sRGB'; v.view_transform = 'AgX'; v.look = 'None'; v.exposure = 0; v.gamma = 1
    try: v.look = L.get('look', 'AgX - Base Contrast')
    except Exception as e: print('look', e)
    q = bpy.data.images.new('fin', w, h, float_buffer=True, alpha=False); p[..., :3] = c; p[..., 3] = 1; q.pixels.foreach_set(p.ravel()); q.update(); s = sc.render.image_settings; s.file_format = 'PNG'; s.color_mode = 'RGB'; s.color_depth = '16'; t = out + '.tmp.png'; q.save_render(t, scene=sc)
    import cv2; a = cv2.imread(t, cv2.IMREAD_UNCHANGED)[..., ::-1].astype(np.float32) / 65535; os.remove(t); k = L.get('punch', .18); a = a + k * (a * a * (3 - 2 * a) - a); r = np.random.default_rng(7); g = r.normal(0, 1, (h, w, 1)) * .8 + r.normal(0, 1, (h, w, 3)) * .25; l = a.mean(-1, keepdims=True); a = a + g * (.0032 + .0045 * np.sqrt(np.clip(l * (1 - l), 0, 1)))
    a = np.clip(a * 255 + r.random((h, w, 1)) - .5, 0, 255).round().astype(np.uint8); I = Image.fromarray(a); I.save(out, quality=93, subsampling=0) if out.endswith('.jpg') else I.save(out, optimize=True); print('saved', out, I.size, flush=True); bpy.data.images.remove(im); bpy.data.images.remove(q)
if __name__ == '__main__': finish(sys.argv[1], sys.argv[2], sys.argv[3], float(sys.argv[4]) if len(sys.argv) > 4 else 0)
