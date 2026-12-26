"""Three small maps for the home page: where the plots of each size are.

  python3 tools/plan/size-pics.py [output folder, default public/home]

  size-land.webp                     the whole scheme from above, darker (our own land, public/plan-land/base.webp)
  size-1k / size-14m / size-10m      the plots of this size as gold light, with a clear ground: they lie on the first picture

The places and the sizes of the plots come only from the official plan (public/plotdata.json). Run it again after new map pieces
(tools/blender/plan_land.py cut) and after a new reading of the plan.
"""
import json
import sys
from pathlib import Path

import cv2
import numpy as np

WEB = Path(__file__).resolve().parents[2]
OUT = Path(sys.argv[1]) if len(sys.argv) > 1 else WEB / "public/home"
FRAME = (-30.0, -48.0, 2156.0, 1812.0)      # the part of the plan in the picture (x, y, width, height)
W, H, S = 396, 333, 4                       # the picture, and how much finer it is drawn before it is made small
DEEP, GOLD = np.array([42, 37, 6], np.float32), np.array([78, 190, 246], np.float32)  # blue, green, red


def at(pts):
    """plan units -> dots of the fine drawing"""
    p = np.asarray(pts, np.float32).reshape(-1, 2)
    return np.stack([(p[:, 0] - FRAME[0]) / FRAME[2] * W * S, (p[:, 1] - FRAME[1]) / FRAME[3] * H * S], 1)


def small(a):
    return cv2.resize(a, (W, H), interpolation=cv2.INTER_AREA)


def fill(shapes):
    m = np.zeros((H * S, W * S), np.uint8)
    cv2.fillPoly(m, [np.round(at(s) * 16).astype(np.int32) for s in shapes], 255, cv2.LINE_AA, 4)
    return m.astype(np.float32) / 255


def main():
    data = json.loads((WEB / "public/plotdata.json").read_text())
    ux, uy, uw, uh = json.loads((WEB / "src/plan-land.json").read_text())["under"]
    base = cv2.imread(str(WEB / "public/plan-land/base.webp")).astype(np.float32)
    k = base.shape[1] / uw
    move = np.float32([[W * S / FRAME[2] / k, 0, (ux - FRAME[0]) * W * S / FRAME[2]], [0, H * S / FRAME[3] / k, (uy - FRAME[1]) * H * S / FRAME[3]]])
    land = small(cv2.warpAffine(base, move, (W * S, H * S), flags=cv2.INTER_AREA))
    # the scheme keeps its green, the land around it goes back
    inside = fill([h for b in data["blocks"].values() for h in b["hull"]])
    inside = small(cv2.GaussianBlur(cv2.morphologyEx(inside, cv2.MORPH_CLOSE, np.ones((61, 61))), (0, 0), 14))[..., None]
    grey = land.mean(2, keepdims=True)
    out = (land * 0.45 + grey * 0.55) * 0.34 + DEEP * 0.55
    ins = land * np.array([0.6, 0.76, 0.62], np.float32) + DEEP * 0.16
    pic = np.clip(ins * inside + out * (1 - inside), 0, 255)
    OUT.mkdir(parents=True, exist_ok=True)
    cv2.imwrite(str(OUT / "size-land.webp"), pic.astype(np.uint8), [cv2.IMWRITE_WEBP_QUALITY, 80])
    for size in ("1K", "14M", "10M"):
        own = [p[3] for p in data["plots"] if p[2] == size]
        fine = fill(own)
        core, glow = small(fine), small(cv2.GaussianBlur(fine, (0, 0), 5 * S))
        a = np.clip(core * 1.04 + glow * 0.34 * (1 - core), 0, 1)
        img = np.dstack([np.broadcast_to(GOLD, (H, W, 3)), a * 255]).round().astype(np.uint8)
        cv2.imwrite(str(OUT / f"size-{size.lower()}.webp"), img, [cv2.IMWRITE_WEBP_QUALITY, 82])
        print(size, len(own), "plots")


main()
