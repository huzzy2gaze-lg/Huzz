"""The finished pictures of the home (build.py --out) become the files of the website, public/home:
  <name>-w.webp  2048 dots wide     <name>-x.webp  the full size, for fine screens     <name>-p.webp  the tall one for phones, 1000 dots wide
Usage: python3 -I to_web.py <public/home> plot-w=<picture> dusk-w=<picture> night-p=<picture> ...    (a picture named "-w" also makes the "-x" file when it has more than 2300 dots)
"""
import os
import sys
from PIL import Image

out = sys.argv[1]


def save(im, name, width, quality):
    if im.width > width:
        im = im.resize((width, round(im.height * width / im.width)), Image.LANCZOS)
    path = os.path.join(out, name + '.webp'); im.save(path, 'WEBP', quality=quality, method=6); print(name, im.size, os.path.getsize(path) // 1024, 'KB')


for a in sys.argv[2:]:
    name, file = a.split('='); im = Image.open(file).convert('RGB')
    if name.endswith('-w'):
        im = im.crop((round(im.width * .0875), 0, im.width, im.height))      # a street lamp at the left edge would be cut on most screens: the picture starts right of it
        if im.width > 2300:
            save(im, name[:-1] + 'x', 2803, 70)
        save(im, name, 2048, 78)
    else:
        save(im, name, 1000, 76)
