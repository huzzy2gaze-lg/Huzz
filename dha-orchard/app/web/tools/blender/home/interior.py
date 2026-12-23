"""Rooms behind the glass: living, stair, bedroom, lounge, study. Lamps in layers: cove, pendant, floor and table lamps."""
from common import *
from street import curtain_np
from materials import ST, _M, _fabric
from house import *
K = DL + '/khronos/'
def liner(name, x0, x1, y0, y1, z0, z1, m='paint', openings=(), floor='oak', t=.02):
    """inner skin of a room, open to the south"""
    solid(name, m, [(x0 - t, x1 + t, y0, y1 + t, z0 - t, z1 + t)], [(x0, x1, y0 - 1, y1, z0, z1), *openings], bevel=0)
    if floor == 'oak':
        b = Batch(name + '_floor', 'oak', .001); y = y0; r = random.Random(name)
        while y < y1:
            x = x0 - r.random() * 1.5
            while x < x1:
                L = r.choice((1.2, 1.6, 1.9)); a, c = max(x, x0), min(x + L, x1)
                if c - a > .02: b.box(a, c - .001, y, min(y + .179, y1), z0, z0 + .015)
                x += L
            y += .18
        b.done()
    else: box(name + '_floor', floor, x0, x1, y0, y1, z0, z0 + .015, bevel=0)
def cove(name, x0, x1, y0, y1, z, drop=.16, wide=.42, watt=30, k=2700):
    """a lowered ceiling field with light that runs round its edge"""
    solid(name, 'ceiling', [(x0 + wide, x1 - wide, y0 + wide, y1 - wide, z - drop, z - drop + .05)], bevel=.004)
    for i, (at, to, w, h) in enumerate((((x0 + wide + .05, (y0 + y1) / 2, z - drop + .07), (x0, (y0 + y1) / 2, z + .02), y1 - y0 - 2 * wide, .03), ((x1 - wide - .05, (y0 + y1) / 2, z - drop + .07), (x1, (y0 + y1) / 2, z + .02), y1 - y0 - 2 * wide, .03), (((x0 + x1) / 2, y1 - wide - .05, z - drop + .07), ((x0 + x1) / 2, y1, z + .02), x1 - x0 - 2 * wide, .03), (((x0 + x1) / 2, y0 + wide + .05, z - drop + .07), ((x0 + x1) / 2, y0, z + .02), x1 - x0 - 2 * wide, .03))):
        o = area(f'{name}{i}', at, to, w, h, watt * w / 4, k)
        d = (Vector(to) - Vector(at)).normalized(); xax = Vector((0, 1, 0)) if i < 2 else Vector((1, 0, 0)); z_ = -d; y_ = z_.cross(xax).normalized(); o.rotation_euler = Matrix((xax, y_, z_)).transposed().to_euler()
def glb(name, at, rot=0, scale=1.0, recolour=None, drop=('License',)):
    """load a sample model once, place it, repaint it"""
    before = set(bpy.data.objects); bpy.ops.import_scene.gltf(filepath=f'{K}{name}/{name}.glb'); new = [o for o in bpy.data.objects if o not in before]; e = bpy.data.objects.new(name + '_root', None); link(e)
    for o in new:
        for c in list(o.users_collection): c.objects.unlink(o)
        link(o)
        if not o.parent: o.parent = e
        o.animation_data_clear()
        if any(k in o.name for k in drop): o.hide_render = True
        for s in o.material_slots:
            if s.material and recolour:
                for k, m in recolour.items():
                    if k in s.material.name: s.link = 'OBJECT'; s.material = mat(m) if isinstance(m, str) else m(s.material)
    e.location = at; e.rotation_euler = (0, 0, math.radians(rot)); e.scale = (scale,) * 3; return e, new
def shade_lamp(name, x, y, z, h=1.45, r=.2, sh=.26, watt=22, base='brass', kind='floor'):
    lathe(name + 'base', base, [(0, .025), (.13, .022), (.14, 0)], (x, y, z), 32) if kind == 'floor' else lathe(name + 'base', 'black', [(0, .20), (.03, .2), (.055, .15), (.075, .08), (.06, 0)], (x, y, z), 32)
    zt = z + h; tube(name + 'stem', base, [(x, y, z), (x, y, zt)], .008, 10); lathe(name + 'shade', 'shade', [(r, 0), (r * .82, sh)], (x, y, zt - .05), 40); point(name + 'L', (x, y, zt + sh * .4), watt, 2700, .045)
def pendant(name, x, y, zc, z, r=.11, watt=10):
    tube(name + 'c', 'black', [(x, y, zc), (x, y, z + r)], .003, 6); lathe(name + 'cap', 'brass', [(0, r * 1.0 + .03), (.025, r + .028), (.03, r * .93)], (x, y, z), 20); sphere(name + 's', 'opal', (x, y, z), r); point(name + 'L', (x, y, z), watt, 2700, r * 1.02)
def frame_pic(name, M, w, h):
    """picture on a wall: local x along the wall, y = out of it (toward -y), z up"""
    f = Batch(name + 'f', 'walnut', .002); t = .03; [f.box(*q, M) for q in ((-w / 2, w / 2, -.035, 0, -h / 2, -h / 2 + t), (-w / 2, w / 2, -.035, 0, h / 2 - t, h / 2), (-w / 2, -w / 2 + t, -.035, 0, -h / 2, h / 2), (w / 2 - t, w / 2, -.035, 0, -h / 2, h / 2))]; f.done()
    box(name + 'mat', 'white', -w / 2 + t, w / 2 - t, -.012, -.008, -h / 2 + t, h / 2 - t, M, bevel=0); o = box(name + 'art', 'art', -w / 2 + .11, w / 2 - .11, -.016, -.011, -h / 2 + .11, h / 2 - .11, bevel=0); o.matrix_world = M

def living():
    collection('living'); x0, x1, y0, y1, z0, z1 = LX0 + .3, LX1 - .0, 4.82, 11.0, F0, 3.40
    liner('liv', x0, x1, y0, y1, z0, z1, 'paint'); box('livclay', 'paint_clay', x0, x0 + .012, y0 + .02, y1, z0, z1, bevel=0); cove('livcove', x0, x1, y0 + .1, y1, z1, watt=46)
    clad('livstone', [(x1, y1, 0), (0, -1, 0), (-1, 0, 0)], y1 - y0, z1 - z0, z0=z0, seed=8, th=.02, fine=.1)
    b = Batch('skirting', 'white', .002); b.box(x0 + .012, x0 + .024, y0, y1, z0, z0 + .09).box(x0, x1, y1 - .012, y1, z0, z0 + .09).done()
    # sofa along the west wall
    sx = x0 + .14; ya, yb = 6.35, 8.95; m = 'linen'; rounded('sofabase', m, sx, sx + .95, ya, yb, z0 + .14, z0 + .34, .03); rounded('sofaback', m, sx, sx + .22, ya, yb, z0 + .3, z0 + .80, .05)
    for i, y in enumerate((ya, yb - .16)): rounded(f'sofaarm{i}', m, sx, sx + .95, y, y + .16, z0 + .14, z0 + .58, .05)
    n = 3; L = (yb - ya - .32) / n
    for i in range(n): rounded(f'seat{i}', m, sx + .2, sx + .97, ya + .16 + i * L + .004, ya + .16 + (i + 1) * L - .004, z0 + .33, z0 + .47, .05, puff=.018); rounded(f'backc{i}', m, sx + .17, sx + .36, ya + .17 + i * L, ya + .15 + (i + 1) * L, z0 + .46, z0 + .86, .07, puff=.03, M=Matrix.Translation((sx + .27, 0, z0 + .46)) @ Matrix.Rotation(-.14, 4, 'Y') @ Matrix.Translation((-sx - .27, 0, -z0 - .46)))
    for i, (y, c, a) in enumerate(((ya + .42, 'cushion_rust', .35), (ya + .74, 'cushion_sage', -.2), (yb - .42, 'cushion_rust', -.3))): rounded(f'cush{i}', c, -.065, .065, -.23, .23, -.23, .23, .05, puff=.05, M=Matrix.Translation((sx + .47, y, z0 + .70)) @ Matrix.Rotation(-.32, 4, 'Y') @ Matrix.Rotation(a * .4, 4, 'X'))
    b = Batch('sofalegs', 'walnut', .003); [b.box(x, x + .05, y, y + .05, z0, z0 + .15) for x in (sx + .05, sx + .85) for y in (ya + .06, yb - .11)]; b.done()
    box('rug', 'rug', x0 + .5, x0 + 3.0, 5.7, 9.3, z0 + .015, z0 + .03, bevel=.004)
    lathe('coffee', 'walnut', [(0, .36), (.52, .36), (.54, .345), (.53, .32), (0, .32)], (x0 + 1.95, 7.6, z0), 48); lathe('coffeeleg', 'steel_dark', [(.05, .32), (.05, .05), (.26, .02), (.27, 0)], (x0 + 1.95, 7.6, z0), 32); lathe('bowl', 'white', [(0, .01), (.06, .01), (.13, .06), (.135, .062), (.07, 0)], (x0 + 1.85, 7.75, z0 + .36), 32); Batch('books', 'cushion_sage', .002).box(x0 + 2.0, x0 + 2.24, 7.25, 7.43, z0 + .36, z0 + .385).box(x0 + 2.01, x0 + 2.22, 7.27, 7.42, z0 + .385, z0 + .405).done()
    frame_pic('pic', Matrix.Translation((x0 + .012, 7.65, z0 + 1.72)) @ Matrix.Rotation(math.pi / 2, 4, 'Z'), 1.75, 1.15)
    shade_lamp('floorlamp', x0 + .55, 9.4, z0, 1.45, .24, .30, 26); shade_lamp('floorlamp2', x0 + .42, 5.85, z0, 1.38, .2, .26, 16)
    glb('SheenChair', (x0 + 3.05, 6.7, z0 + .015), rot=-62, scale=1.02, recolour={'fabric': 'velvet', 'Fabric': 'velvet'})
    # dining further back
    box('table', 'walnut', x0 + 1.0, x0 + 1.95, 9.55, 10.75, z0 + .71, z0 + .75, bevel=.008); b = Batch('tablelegs', 'steel_dark', .003); [b.box(x, x + .05, y, y + .05, z0, z0 + .71) for x in (x0 + 1.06, x0 + 1.84) for y in (9.62, 10.6)]; b.done()
    [pendant(f'pd{i}', x0 + 1.47, 9.75 + i * .42, z1 - .15, z0 + (1.62, 1.75, 1.58)[i], .10, 7) for i in range(3)]
    box('console', 'walnut', x0 + 2.2, x0 + 3.9, y1 - .42, y1 - .02, z0 + .3, z0 + .75, bevel=.005); shade_lamp('tablelamp', x0 + 3.5, y1 - .2, z0 + .75, .34, .15, .2, 10, kind='table')
    curtain_np('cu1', x0 + .05, x0 + .62, y0 + .16, z0 + .01, z1 - .02); curtain_np('cu2', x0 + .5, x0 + 1.15, y0 + .24, z0 + .01, z1 - .02, m='sheer', amp=.035); curtain_np('cu3', x1 - .45, x1 - .06, y0 + .16, z0 + .01, z1 - .02)
    tube('rod', 'black', [(x0, y0 + .2, z1 - .02), (x1, y0 + .2, z1 - .02)], .012, 8)
    area('livfill', ((x0 + x1) / 2, 7.6, z1 - .19), ((x0 + x1) / 2, 7.6, 0), 1.6, 3.0, 34); [spot(f'livsp{i}', (x0 + .75, y, z1 - .19), (x0, y, z0 + 1.55), 16, 2700, 62, .8, .03) for i, y in enumerate((7.2, 8.1))]

def stair():
    collection('stair'); x0, x1, y0, y1 = TX0 + .3, TX1 - .3, TY0 + .42, TY1 - .3; zt = TZ - .55
    solid('stairroom', 'paint', [(x0 - .02, x1 + .02, y0, y1 + .02, F0 - .02, zt + .02)], [(x0, x1, y0 - 1, y1, F0, zt)], bevel=0); box('stairclay', 'paint_clay', x0, x0 + .01, y0, y1, F0, zt, bevel=0); box('stairfloor', 'marble', x0, x1, y0, y1, F0, F0 + .015, bevel=0)
    t = Batch('treads', 'oak', .004); rail = Batch('rail', 'steel_dark', .002); xm = (x0 + x1) / 2; ys, ye = 5.15, 7.95; run = (ye - ys) / 10
    for f, (za, zb) in enumerate(((F0, F1), (F1, F1 + 3.27))):
        rs = (zb - za) / 20
        for i in range(10):
            z = za + (i + 1) * rs; y = ys + i * run; t.box(x0 + .02, xm - .09, y - .02, y + run + .02, z - .055, z); z2 = za + (i + 11) * rs; y2 = ye - i * run
            if f == 0 or z2 < zt - .4: t.box(xm + .09, x1 - .02, y2 - run - .02, y2 + .02, z2 - .055, z2)
        t.box(x0, x1, ye, y1, za + 10 * rs - .10, za + 10 * rs)
        # balustrades: thin flat bars and an oak handrail
        for i in range(0, 20):
            y = ys + (i + .5) * run / 2; z = za + (i / 2 + 1) * rs; rail.box(xm - .10, xm - .09, y - .006, y + .006, z - .03, z + .92)
            y = ye - (i + .5) * run / 2; z = za + (i / 2 + 11) * rs
            if f == 0: rail.box(xm + .09, xm + .10, y - .006, y + .006, z - .03, z + .92)
        t.bar((xm - .095, ys, za + rs * .9 + .92), (xm - .095, ye, za + 10.9 * rs + .92), .045, .035); t.bar((xm + .095, ye, za + 10.9 * rs + .92), (xm + .095, ys, za + 20.9 * rs + .92), .045, .035) if f == 0 else None
    t.box(x0, x1, y0 + .05, ys, F1 - .28, F1); t.done(); [rail.box(x0 + .02 + i * .1, x0 + .03 + i * .1, y0 + .12, y0 + .13, F1, F1 + .95) for i in range(int((x1 - x0) / .1))]; rail.box(x0, x1, y0 + .11, y0 + .14, F1 + .94, F1 + .965); rail.done()
    for i, (dx, dy, z, r) in enumerate(((0, .0, 6.15, .10), (.17, .22, 5.55, .12), (-.15, .1, 5.05, .09), (.08, -.16, 4.45, .10))): pendant(f'sp{i}', xm - .35 + dx, 4.75 + dy, zt, z, r, 7)
    frame_pic('stairpic', Matrix.Translation((x0 + .011, 5.6, F1 + 1.75)) @ Matrix.Rotation(math.pi / 2, 4, 'Z'), .95, 1.25); frame_pic('stairpic2', Matrix.Translation((x0 + .011, 4.75, F0 + 1.75)) @ Matrix.Rotation(math.pi / 2, 4, 'Z'), .7, .95)
    area('stairtop', (xm, 6.4, zt - .03), (xm, 6.4, 0), 1.6, 3.6, 55); area('stairlow', (xm, 4.6, F1 - .3), (xm, 4.6, 0), 1.8, .7, 16); area('stairmid', (xm, 8.5, F1 + 1.4), (xm, 8.5, 0), 1.6, .7, 12)

def bedroom():
    collection('bed'); x0, x1, y0, y1, z0, z1 = BX0 + .2, BX1 - .3, BY0 + .68, 9.3, F1, 6.80
    liner('bed', x0, x1, y0, y1, z0, z1); cove('bedcove', x0, x1, y0 + .1, y1, z1, watt=30); xm = 3.55
    b = Batch('headwall', 'walnut', .003); x = x0
    while x < x1 - .02: b.box(x, min(x + .295, x1), y1 - .035, y1, z0, z0 + 2.05); x += .30
    b.done(); box('headledge', 'walnut', x0, x1, y1 - .06, y1, z0 + 2.05, z0 + 2.08, bevel=.003)
    rounded('mattress', 'bedding', xm - .92, xm + .92, y1 - 2.2, y1 - .16, z0 + .28, z0 + .60, .08); rounded('bedframe', 'linen', xm - .97, xm + .97, y1 - 2.25, y1 - .05, z0 + .08, z0 + .32, .03); rounded('headboard', 'linen', xm - 1.0, xm + 1.0, y1 - .16, y1 - .04, z0 + .2, z0 + 1.15, .04, puff=.02); rounded('throw', 'throw', xm - .95, xm + .95, y1 - 2.23, y1 - 1.65, z0 + .3, z0 + .635, .06)
    for i, x in enumerate((-.46, .46)): rounded(f'pil{i}', 'bedding', xm + x - .36, xm + x + .36, y1 - .42, y1 - .22, z0 + .58, z0 + 1.0, .07, puff=.05); rounded(f'pilb{i}', 'cushion_sage', xm + x - .25, xm + x + .25, y1 - .56, y1 - .42, z0 + .58, z0 + .93, .06, puff=.04)
    for i, x in enumerate((xm - 1.32, xm + 1.32)): box(f'night{i}', 'walnut', x - .25, x + .25, y1 - .45, y1 - .05, z0 + .25, z0 + .5, bevel=.005); pendant(f'bp{i}', x, y1 - .3, z1 - .15, z0 + 1.35, .10, 8)
    frame_pic('bedpic', Matrix.Translation((xm, y1 - .037, z0 + 1.62)), 1.3, .66)
    n = Batch('ward', 'oak', .003); [n.box(x1 - .6, x1, y0 + 1.2 + i * .55, y0 + 1.2 + i * .55 + .544, z0, z0 + 2.4) for i in range(5)]; n.done()
    a, c = BX0 + .27, BX1 - .27; curtain_np('bc1', a + .02, a + 1.95, y0 + .14, z0, z1 - .05, m='sheer'); curtain_np('bc2', c - 1.0, c - .02, y0 + .14, z0, z1 - .05, m='sheer'); curtain_np('bc3', a + 1.95, a + 2.2, y0 + .2, z0, z1 - .05)
    area('bedfill', ((x0 + x1) / 2, 6.6, z1 - .19), ((x0 + x1) / 2, 6.6, 0), 2.2, 2.0, 30); area('jaaliglow', (a + .95, BY0 + .50, z0 + 1.5), (a + .95, BY0, z0 + 1.5), 1.7, 2.6, 7, 2600)

def lounge():
    collection('lounge'); x0, x1, y0, y1, z0, z1 = LX0 + .3, LX1, 7.28, 12.0, F1 + .05, 6.64; liner('lou', x0, x1, y0, y1, z0, z1); cove('loucove', x0, x1, y0 + .1, y1, z1, watt=34)
    b = Batch('shelf', 'walnut', .003); X = x0 + .02; b.box(X, X + .02, 8.2, 11.6, z0, z0 + 2.45); [b.box(X, X + .34, 8.2, 11.6, z0 + .02 + k * .4, z0 + .05 + k * .4) for k in range(7)]; [b.box(X, X + .34, y, y + .03, z0, z0 + 2.45) for y in (8.2, 9.05, 9.9, 10.75, 11.57)]; b.done(); r = random.Random(5)
    for m in ('cushion_rust', 'linen', 'cushion_sage', 'throw', 'white'):
        b = Batch('bk' + m, m, .001)
        for k in range(3, 6):
            for c in range(4):
                y = 8.25 + c * .85 + r.random() * .5
                for q in range(r.randint(2, 6)): w = r.uniform(.02, .045); h = r.uniform(.18, .3); b.box(X + .1, X + .3, y, y + w - .002, z0 + .052 + k * .4, z0 + .052 + k * .4 + h) if y % .85 < .75 else None; y += w
        b.done()
    lathe('ring', 'brass', [(.50, 0), (.53, 0), (.53, .05), (.50, .05), (.50, 0)], (-3.9, 9.0, z0 + 1.95), 64); lathe('ringg', 'glow_soft', [(.502, 0), (.528, 0)], (-3.9, 9.0, z0 + 1.948), 64); [tube(f'ringw{i}', 'black', [(-3.9 + .51 * math.cos(a), 9 + .51 * math.sin(a), z0 + 2.0), (-3.9, 9, z1 - .1)], .002, 5) for i, a in enumerate((0, 2.1, 4.2))]
    point('ringL', (-3.9, 9, z0 + 1.9), 20, 2700, .3); area('loufill', (-3.9, 9.4, z1 - .2), (-3.9, 9.4, 0), 2.4, 2.6, 22); curtain_np('lc1', x0 + .04, x0 + .9, y0 + .15, z0, z1 - .03, m='sheer'); curtain_np('lc2', x1 - .6, x1 - .05, y0 + .15, z0, z1 - .03)
    shade_lamp('loulamp', x0 + 1.4, 8.2, z0, 1.4, .2, .26, 14)
def study():
    collection('study'); liner('stu', TX1 + .05, BX1 - .1, TY1 + .28, TY1 + 3.3, .45, 3.3, floor='marble'); area('stuL', (3.8, 11, 3.25), (3.8, 11, 0), 2.6, 1.6, 40); box('stuclay', 'paint_clay', TX1 + .1, BX1 - .15, TY1 + 3.27, TY1 + 3.29, .45, 3.3, bevel=0)
    frame_pic('stupic', Matrix.Translation((4.4, TY1 + 3.268, 2.15)), 1.2, .9); pendant('stup', 4.6, 11.2, 3.3, 2.35, .14, 10); curtain_np('stuc', 5.3, 5.72, TY1 + .4, 1.0, 3.2, m='sheer')

def car():
    """Khronos 'Car Concept' (CC-BY 4.0), repainted graphite, marks hidden, parked in the porch"""
    collection('car'); e, new = glb('CarConcept', (3.75, 6.15, .33 + .16), rot=0, scale=1.0, recolour={'Paint 1': 'carpaint', 'Paint 2': 'carblack', 'Interior 3': 'carseat', 'Interior 2': 'carseat', 'Brakelight': 'carred', 'Headlight': 'carlamp'}); return e
def everything():
    living(); stair(); bedroom(); lounge(); study()                    # no car: the porch is calmer without it, and the picture needs no credit line
