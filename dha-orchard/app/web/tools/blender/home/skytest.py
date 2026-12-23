#!/usr/bin/env python3
"""quick look at sky and hills only: python3 skytest.py plot,dusk,night -> work/sky-<state>.jpg"""
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); STATES = sys.argv[1].split(','); sys.argv = sys.argv[:1]
import bpy
for st in STATES:
    bpy.ops.wm.read_factory_settings(use_empty=True)
    sys.argv = ['build.py', '--state', st, '--size', '720', '--samples', '24', '--out', 'sky-' + st]
    for m in ('build', 'street', 'house', 'interior', 'plants', 'sky', 'materials', 'common', 'finish'): sys.modules.pop(m, None)
    import build
    build.sky.world(); build.sky.hills(); build.street.far_land(); build.box('fg', 'soil', -100, 100, -60, 28, -.2, .1); build.sphere('ball', 'white', (0, 4, 1.5), 1.5); build.render('w')
