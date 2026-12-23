"""All surface materials. Everything is procedural in world metres, except bark (ez-tree, MIT)."""
from common import *
from common import _M
ST = {'state': 'dusk', 'wet': 1.0}                      # set by build.py before anything is made

def P(g, base, rough=.6, bump=None, **k):
    """Principled BSDF with sane defaults"""
    i = {'Base Color': base if isinstance(base, bpy.types.NodeSocket) else srgb(base), 'Roughness': rough}
    if bump: i['Normal'] = bump
    for a, b in k.items(): i[a.replace('_', ' ')] = b
    return g('BsdfPrincipled', i)
def simple(name, col, rough=.6, **k): _M[name] = lambda g: g.out(P(g, col, rough, **k))

# ------------------------------------------------------------------ walls
def _plaster(c1, c2, grain=.0006):
    def f(g):
        p = g.pos(); big = g.noise(p, .55, 5, .6); mid = g.noise(p, 7, 4, .55); fine = g.noise(p, 160, 3, .7)
        x, y, z = g.xyz(p); streak = g.noise(g.vec(g.math('MULTIPLY', x, 5), g.math('MULTIPLY', y, 5), g.math('MULTIPLY', z, .25)), 1, 4, .6)
        c = g.mix(g.rng(big, .3, .7), srgb(c1), srgb(c2)); c = g.mix(g.rng(streak, .48, .78, 0, .24), c, srgb('#8f877b'))
        low = g.rng(z, .3, .75, .22, 0); c = g.mix(g.math('MULTIPLY', low, g.rng(mid, .3, .7)), c, srgb('#7c6c58'))      # splash zone near the ground
        b = g.bump(g.math('ADD', g.math('MULTIPLY', mid, .0035), g.math('ADD', g.math('MULTIPLY', fine, grain), g.math('MULTIPLY', big, .010))), 1)
        g.out(P(g, c, .82, b, Specular_IOR_Level=.3))
    return f
_M['plaster'] = _plaster('#e2dccf', '#d3cbbc')
_M['plaster_warm'] = _plaster('#cfc3b1', '#c4b7a4')
_M['plaster_grey'] = _plaster('#9d978d', '#8f897f')
_M['plaster_dark'] = _plaster('#5e5a55', '#54504b')

@material('stone')
def _(g):                                                # split-face limestone, tone per slab
    r = g.xyz(g.attr('rnd')); p = g.pos(); off = g.vmath('ADD', p, g.smul(g.attr('rnd'), 37))
    c = g.ramp(r[0], [(0, srgb('#9c8b74')), (.25, srgb('#a99a84')), (.5, srgb('#b5a68f')), (.75, srgb('#a3937f')), (1, srgb('#bdb09b'))])
    c = g.mix(g.math('MULTIPLY', g.rng(r[1], .8, 1), .55), c, srgb('#7f6f5b'))
    v = g.noise(off, 3.2, 6, .62, .6); c = g.mix(g.rng(v, .42, .72, 0, .42), c, srgb('#74644f')); c = g.mix(g.rng(v, .5, .25, 0, .3), c, srgb('#cfc4b0'))
    f = g.noise(off, 55, 5, .7); c = g.mix(g.rng(f, .35, .7, 0, .28), c, srgb('#6b5e4d'))
    bed = g.noise(g.scale(off, (6, 6, 34)), 1, 4, .6); pit = g('TexVoronoi', {'Vector': off, 'Scale': 70}, 'Distance')
    h = g.math('ADD', g.math('MULTIPLY', bed, .0045), g.math('ADD', g.math('MULTIPLY', f, .0022), g.math('MULTIPLY', g.rng(pit, 0, .25), .0006)))
    g.out(P(g, c, g.rng(f, .3, .7, .62, .86), g.bump(h, 1), Specular_IOR_Level=.35))
simple('mortar', '#4a4238', .95)

@material('coping')
def _(g):
    p = g.pos(); n = g.noise(p, 9, 6, .65); f = g.noise(p, 90, 4, .7); c = g.mix(g.rng(n, .3, .7), srgb('#a79d8e'), srgb('#8d8375')); c = g.mix(g.rng(f, .4, .75, 0, .4), c, srgb('#6d6458'))
    g.out(P(g, c, g.rng(n, .3, .7, .45, .7), g.bump(f, .0012)))
@material('concrete')
def _(g):
    p = g.pos(); n = g.noise(p, 1.3, 6, .62); f = g.noise(p, 60, 5, .7); c = g.mix(g.rng(n, .3, .7), srgb('#8f8a82'), srgb('#746f67')); c = g.mix(g.rng(f, .45, .8, 0, .5), c, srgb('#565149'))
    g.out(P(g, c, .85, g.bump(f, .0015)))

# ------------------------------------------------------------------ wood and metal
def _wood(a, b, c, rough=.45, scale=1.0):
    def f(g):
        uv = g('UVMap'); r = g.attr('rnd'); u = g.vmath('ADD', uv, g.vmath('MULTIPLY', r, (31, 17, 0)))
        st = g.noise(g.scale(u, (1.1 * scale, 16 * scale, 1)), 1, 5, .6, 1.2); fi = g.noise(g.scale(u, (7 * scale, 210 * scale, 1)), 1, 4, .7); R = g.xyz(r)
        col = g.ramp(st, [(.25, srgb(a)), (.5, srgb(b)), (.72, srgb(c))]); col = g.mix(g.rng(fi, .42, .75, 0, .5), col, srgb(a)); col = g.mix(g.rng(R[2], 0, 1, 0, .38), col, srgb(a), 'MULTIPLY')
        g.out(P(g, col, g.rng(fi, .3, .7, rough - .07, rough + .13), g.bump(fi, .0006)))
    return f
_M['teak'] = _wood('#4b2e1b', '#7d4f2e', '#9c6a40')
_M['teak_dark'] = _wood('#2c1b11', '#472c1b', '#5d3c26')
_M['oak'] = _wood('#7a5a3b', '#a58258', '#bd9a70', .42)
_M['walnut'] = _wood('#2f2018', '#4f3727', '#6a4c36', .4)
simple('frame', '#1b1a19', .38, Metallic=.6)            # anodised window frames
simple('bronze', '#4b382a', .42, Metallic=.85)
simple('steel_dark', '#232323', .45, Metallic=.7)
simple('steel', '#9a9a98', .3, Metallic=1.0)
@material('carpaint')
def _(g):
    f = g('TexVoronoi', {'Vector': g('TexCoord', None, 'Object'), 'Scale': 900}, 'Color'); g.out(P(g, g.mix(g.rng(g.xyz(f)[0], .7, 1, 0, .25), srgb('#7d8082'), srgb('#a9acad')), .30, Metallic=.8, Coat_Weight=1.0, Coat_Roughness=.03))
simple('carblack', '#08090a', .18, Coat_Weight=.8, Coat_Roughness=.04)
simple('carseat', '#5b4636', .6)
simple('carred', '#3a0303', .15, Coat_Weight=1.0)
simple('carlamp', '#cfd6dc', .1, Metallic=.6, Coat_Weight=1.0)
simple('zinc', '#6b6d70', .5, Metallic=.9)
simple('brass', '#a77c3c', .28, Metallic=1.0)
simple('white', '#e8e4dc', .55)
simple('black', '#0b0b0b', .5)
simple('jaali', '#6a4a30', .5)
simple('plastic', '#30312f', .5)

@material('glass')
def _(g):                                                # thin pane: mirror by Fresnel, the rest passes straight through
    p = g.pos(); w = g.noise(p, 1.1, 2, .5); fr = g('Fresnel', {'IOR': 1.52}); f2 = g.math('MULTIPLY', fr, 1.75, clamp=True)
    gl = g('BsdfGlossy', {'Color': (1, 1, 1), 'Roughness': 0.0, 'Normal': g.bump(w, .0016)}); tr = g('BsdfTransparent', {'Color': (.93, .955, .94)})
    lp = g('LightPath', None, 'Is Shadow Ray'); g.out(g('MixShader', {0: g.math('MULTIPLY', f2, g.math('SUBTRACT', 1, lp)), 1: tr, 2: gl}))
@material('glass_rail')
def _(g):
    fr = g('Fresnel', {'IOR': 1.45}); g.out(g('MixShader', {0: g.math('MULTIPLY', fr, 1.2, clamp=True), 1: g('BsdfTransparent', {'Color': (.86, .93, .9)}), 2: g('BsdfGlossy', {'Roughness': .0})}))
@material('glass_edge')
def _(g): g.out(P(g, '#5e8d7c', .15, Transmission_Weight=.6))

# ------------------------------------------------------------------ inside
@material('paint')
def _(g):
    p = g.pos(); n = g.noise(p, 40, 3, .6); g.out(P(g, '#ddd3c3', .75, g.bump(n, .0005)))
@material('paint_clay')
def _(g):
    p = g.pos(); n = g.noise(p, 1.7, 6, .65); f = g.noise(p, 24, 4, .6); g.out(P(g, g.mix(g.rng(n, .3, .7), srgb('#a98c6d'), srgb('#93775a')), .8, g.bump(f, .002)))
simple('ceiling', '#e6dfd3', .8)
@material('marble')
def _(g):
    p = g.pos(); n = g.noise(p, .9, 7, .62, 1.6); v = g.rng(g.math('ABSOLUTE', g.math('SUBTRACT', n, .5)), 0, .045, 1, 0); c = g.mix(g.math('MULTIPLY', v, .5), srgb('#cbbfae'), srgb('#8d7a64')); g.out(P(g, c, .16))
def _fabric(c, sheen=.3, s=420):
    def f(g):
        p = g('TexCoord', None, 'Object'); w = g.math('MULTIPLY', g.math('SINE', g.math('MULTIPLY', g.xyz(p)[0], s * 3)), g.math('SINE', g.math('MULTIPLY', g.xyz(p)[2], s * 3))); n = g.noise(p, 6, 4, .6)
        g.out(P(g, g.mix(g.rng(n, .3, .7, 0, .3), srgb(c), srgb('#5b4c3d')), .9, g.bump(w, .0006), Sheen_Weight=sheen, Sheen_Roughness=.4))
    return f
for n_, c_ in dict(linen='#c3b49d', wool='#8a7a68', cushion_rust='#9a4f2c', cushion_sage='#6f7a62', bedding='#d9d0c2', throw='#7e5a44', rug='#a3917a', velvet='#55615a').items(): _M[n_] = _fabric(c_)
@material('sheer')
def _(g):                                                # light curtain: half open weave, light passes and scatters
    x = g.noise(g.scale(g.pos(), (60, 60, 2)), 1, 3, .6); t = g('MixShader', {0: .55, 1: g('BsdfTranslucent', {'Color': srgb('#efe5d4')}), 2: g('BsdfDiffuse', {'Color': srgb('#e6dccb')})})
    g.out(g('MixShader', {0: g.rng(x, .3, .7, .5, .78), 1: g('BsdfTransparent', {'Color': (1, 1, 1)}), 2: t}))
@material('drape')
def _(g):
    x = g.noise(g.scale(g.pos(), (240, 240, 60)), 1, 3, .6); g.out(g('MixShader', {0: .3, 1: P(g, '#a5937c', .9, g.bump(x, .0008), Sheen_Weight=.3), 2: g('BsdfTranslucent', {'Color': srgb('#a5937c')})}))
@material('art')
def _(g):                                                # an abstract land picture, painted in layers
    uv = g('TexCoord', None, 'Generated'); x, y, z = g.xyz(uv); n = g.noise(g.vec(g.math('MULTIPLY', x, 2.2), 0, g.math('MULTIPLY', z, .9)), 1.6, 7, .6, .8); h = g.math('ADD', z, g.math('MULTIPLY', g.math('SUBTRACT', n, .5), .55))
    c = g.ramp(h, [(.08, srgb('#3c2f26')), (.26, srgb('#8a5a34')), (.38, srgb('#c69863')), (.5, srgb('#d8c3a0')), (.62, srgb('#8fa09a')), (.85, srgb('#3f5a63'))]); f = g.noise(g.pos(), 70, 4, .7); g.out(P(g, g.mix(g.rng(f, .4, .8, 0, .3), c, srgb('#e6d9c0')), .6, g.bump(f, .002)))
def _emit(name, k, s):
    @material(name)
    def _(g):
        lp = g('LightPath', None, 'Is Camera Ray'); lg = g('LightPath', None, 'Is Glossy Ray'); on = 0.0 if ST['state'] == 'plot' else 1.0
        g.out(g('Emission', {'Color': kelvin(k), 'Strength': g.math('MULTIPLY', g.math('ADD', g.math('MAXIMUM', lp, lg), .0), s * on)}))            # seen glow only; the light itself comes from lamp objects
_emit('glow', 2700, 9.0); _emit('glow_soft', 2700, 3.0); _emit('glow_street', 3200, 45.0); _emit('glow_hot', 2700, 30.0)
@material('shade')
def _(g):                                                # fabric lamp shade lit from inside
    x = g.noise(g.scale(g.pos(), (300, 300, 300)), 1, 2, .5); g.out(g('MixShader', {0: .7, 1: g('BsdfDiffuse', {'Color': srgb('#e8d9c0')}), 2: g('BsdfTranslucent', {'Color': srgb('#f0dcb8')})}))
@material('opal')
def _(g): g.out(P(g, '#f3eadb', .25, Emission_Color=kelvin(2700), Emission_Strength=0 if ST['state'] == 'plot' else 2.2))

# ------------------------------------------------------------------ street and ground
@material('asphalt')
def _(g):
    p = g.pos(); wet = ST['wet']; x, y, z = g.xyz(p)
    ag = g('TexVoronoi', {'Vector': p, 'Scale': 95}, 'Distance'); ac = g('TexVoronoi', {'Vector': p, 'Scale': 95}, 'Color'); fi = g.noise(p, 260, 3, .7); big = g.noise(p, .35, 5, .6); mid = g.noise(p, 2.3, 6, .62)
    lane = g.math('ADD', g.rng(g.math('ABSOLUTE', g.math('ADD', y, 4.7)), .2, .9, 1, 0, True), g.rng(g.math('ABSOLUTE', g.math('ADD', y, 6.4)), .2, .9, 1, 0, True))   # wheel tracks are smoother and darker
    c = g.mix(g.rng(big, .3, .7), srgb('#4b4a49'), srgb('#5b5955')); c = g.mix(g.rng(mid, .35, .75, 0, .5), c, srgb('#3a3938')); c = g.mix(g.rng(g.xyz(ac)[0], .55, 1, 0, .5), c, srgb('#8b867e')); c = g.mix(g.math('MULTIPLY', lane, .22), c, srgb('#2e2d2c'))
    cr = g('TexVoronoi', {'Vector': g.vmath('ADD', p, g.smul(g('TexNoise', {'Vector': p, 'Scale': 1.5, 'Detail': 5}, 'Color'), .9)), 'Scale': .42}, 'Distance', feature='DISTANCE_TO_EDGE')
    crack = g.math('MULTIPLY', g.math('MULTIPLY', g.rng(cr, .0008, .0035, 1, 0), g.rng(big, .52, .62)), .8 if not wet else .35); c = g.mix(g.math('MULTIPLY', crack, .8), c, (.008, .008, .008))
    pud = g.math('ADD', g.math('MULTIPLY', g.noise(p, .38, 2, .45), .6), g.math('MULTIPLY', g.noise(p, 1.5, 2, .5), .4)); gutter = g.rng(y, -4.4, -2.9, 0, .1); pd = g.rng(g.math('ADD', g.math('ADD', pud, gutter), g.math('MULTIPLY', lane, .035)), .53, .66, 0, 1, True)      # damp film -> standing water
    damp = g.math('MULTIPLY', g.rng(pud, .30, .58, .72, 1, True), wet); pool = g.math('MULTIPLY', pd, wet)
    c = g.mix(g.math('MULTIPLY', damp, .60), c, (.014, .014, .015)); h = g.math('ADD', g.math('MULTIPLY', g.rng(ag, 0, .55), -.0032), g.math('MULTIPLY', fi, .0009)); h = g.math('MULTIPLY', h, g.math('SUBTRACT', 1, g.math('MULTIPLY', pool, .93)))
    rough = g.mixf(damp, .85, .21); rough = g.mixf(pool, rough, .035)
    g.out(P(g, c, rough, g.bump(g.math('ADD', h, g.math('MULTIPLY', crack, -.003)), 1), Specular_IOR_Level=.5))
@material('kerb')
def _(g):
    p = g.pos(); n = g.noise(p, 3, 6, .65); f = g.noise(p, 80, 4, .7); z = g.xyz(p)[2]; r = g.xyz(g.attr('rnd')); c = g.mix(g.rng(n, .3, .7), srgb('#a39d92'), srgb('#857f75')); c = g.mix(g.rng(r[0], 0, 1, 0, .3), c, srgb('#6f695f')); c = g.mix(g.rng(z, .0, .09, .65, 0), c, srgb('#3f3a34')); c = g.mix(g.rng(f, .45, .8, 0, .4), c, srgb('#5a554d'))
    g.out(P(g, c, .8 - .25 * ST['wet'], g.bump(f, .0015)))
@material('paver')
def _(g):
    p = g.pos(); r = g.xyz(g.attr('rnd')); n = g.noise(p, 1.4, 6, .65); f = g.noise(p, 120, 4, .7)
    c = g.ramp(r[0], [(0, srgb('#847b70')), (.5, srgb('#968c80')), (1, srgb('#a59a8b'))]); c = g.mix(g.rng(n, .4, .7, 0, .5), c, srgb('#615950')); c = g.mix(g.rng(f, .45, .8, 0, .35), c, srgb('#4c463f'))
    g.out(P(g, c, g.rng(n, .3, .7, .72, .5) if ST['wet'] else .85, g.bump(f, .0014)))
@material('soil')
def _(g):
    p = g.pos(); n = g.noise(p, .5, 7, .65); m = g.noise(p, 6, 6, .65); f = g.noise(p, 70, 5, .7); c = g.mix(g.rng(n, .3, .7), srgb('#86674a'), srgb('#9c7d5b')); c = g.mix(g.rng(m, .4, .75, 0, .5), c, srgb('#5f4833')); c = g.mix(g.rng(f, .5, .8, 0, .4), c, srgb('#b59a78'))
    if ST['state'] != 'plot': c = g.mix(.55, c, srgb('#33261a'))
    pe = g('TexVoronoi', {'Vector': p, 'Scale': 22}, 'Distance'); g.out(P(g, c, .95, g.bump(g.math('ADD', g.math('MULTIPLY', m, .03), g.math('ADD', g.math('MULTIPLY', f, .006), g.math('MULTIPLY', g.rng(pe, 0, .4, 1, 0), .008))), 1), Specular_IOR_Level=.2))
@material('ground_far')
def _(g):                                                # grass and earth seen from far away
    p = g.pos(); n = g.noise(p, .06, 8, .62); m = g.noise(p, .9, 7, .68); f = g.noise(p, 14, 5, .7); c = g.mix(g.rng(n, .35, .65), srgb('#a08a50'), srgb('#7f7c46')); c = g.mix(g.rng(m, .45, .7, 0, .7), c, srgb('#8f7452')); c = g.mix(g.rng(f, .4, .75, 0, .55), c, srgb('#6b683a'))
    g.out(P(g, c, .95, g.bump(f, .06), Specular_IOR_Level=.1))
@material('gravel')
def _(g):
    r = g.xyz(g.attr('rnd')); c = g.ramp(r[0], [(0, srgb('#6e665b')), (.4, srgb('#8f867a')), (.8, srgb('#b3aa9c')), (1, srgb('#8b7a66'))]); g.out(P(g, c, .7))
@material('goldline')
def _(g): g.out(g('Emission', {'Color': srgb('#F2C660'), 'Strength': 1.9}))      # the edge of the plot: the gold of the website
simple('peg', '#e9e6df', .5); simple('string', '#e4dfd2', .6)
simple('rubber', '#121212', .6)

# ------------------------------------------------------------------ plants
def _leaf(cols, rough=.42, trans=.42, back=.25):
    """cols: dark, mid, light, dry. Colour varies per instance and per leaf; light passes through"""
    def f(g):
        o = g('ObjectInfo', None, 'Random'); r = g.xyz(g.attr('rnd')); t = g.math('ADD', g.math('MULTIPLY', o, .5), g.math('MULTIPLY', r[0], .5)); k = 1.55; c = g.ramp(t, [(0, [k * q for q in srgb(cols[0])]), (.5, [k * q for q in srgb(cols[1])]), (1, [k * q for q in srgb(cols[2])])])
        c = g.mix(g.rng(r[1], .93, 1, 0, .8), c, srgb(cols[3])); bk = g('NewGeometry', None, 'Backfacing'); c = g.mix(g.math('MULTIPLY', bk, back), c, srgb('#a9b38d'))
        tc = g.mix(.55, c, srgb('#93a83a' if back or trans < .4 else '#a2a052'), 'MIX'); sh = g('MixShader', {0: trans, 1: P(g, c, rough, Specular_IOR_Level=.4), 2: g('BsdfTranslucent', {'Color': tc})})
        from sky import SKY; s = SKY[ST['state']]; d = g('CameraData', None, 'View Distance'); air = g.math('SUBTRACT', 1, g.math('EXPONENT', g.math('DIVIDE', g.math('MAXIMUM', g.math('SUBTRACT', d, 120), 0), -3600.0)))      # evening air in front of far trees
        g.out(g('MixShader', {0: air, 1: sh, 2: g('Emission', {'Color': [.5 * (a + b) for a, b in zip(s['haze'], s['haze_w'])]})}))
    return f
_M['leaf_ficus'] = _leaf(['#1d3214', '#2c4a1c', '#456527', '#8a7a34'], .32, .32)
_M['leaf_kachnar'] = _leaf(['#2a4419', '#3f5f25', '#5d7d34', '#a08a3c'], .45, .42)
_M['leaf_jacaranda'] = _leaf(['#2c4a1e', '#42662b', '#64863b', '#9c8a3e'], .5, .45)
_M['leaf_oak'] = _leaf(['#2c4025', '#465a36', '#66774c', '#8d7b42'], .45, .35, .6)
_M['leaf_pine'] = _leaf(['#1c3018', '#2b4522', '#43602f', '#6d5e30'], .45, .2, 0)
_M['leaf_palm'] = _leaf(['#22401a', '#365824', '#527636', '#8f7d3a'], .35, .3)
_M['leaf_shrub'] = _leaf(['#1f3a1a', '#345425', '#527235', '#7f7a38'], .4, .38)
_M['leaf_agave'] = _leaf(['#3c5a45', '#547257', '#74906e', '#8a8a56'], .45, .2, 0)
_M['leaf_red'] = _leaf(['#4a1f1f', '#6b2b2a', '#8a3f35', '#6b4a2c'], .4, .4, 0)
_M['flower_bou'] = _leaf(['#8d1f55', '#b32b6d', '#cf4a88', '#d88aa8'], .6, .5, 0)
_M['flower_white'] = _leaf(['#d6d2c4', '#e4e0d4', '#efece2', '#cbbf98'], .6, .4, 0)
_M['grass_lawn'] = _leaf(['#2f4a1c', '#456626', '#5f7f33', '#9b8a4c'], .5, .4, 0)
_M['grass_dry'] = _leaf(['#74703e', '#968b50', '#b3a368', '#cdb67f'], .6, .45, 0)
_M['grass_green'] = _leaf(['#435a2b', '#5f7234', '#7c8743', '#b59f62'], .55, .45, 0)
_M['grass_orn'] = _leaf(['#4f6236', '#74804a', '#9a955c', '#c0a86e'], .5, .4, 0)
_M['plume'] = _leaf(['#a08664', '#bca27c', '#d3bd98', '#d3bd98'], .8, .5, 0)
def _bark(tex, tint, rep=(1, 1), k=.55):
    def f(g):
        B = DL + '/eztree/node_modules/@dgreenheck/ez-tree/src/lib/assets/bark/'; uv = g.scale(g('UVMap'), (rep[0], rep[1], 1))
        im = lambda s, cs: g('TexImage', {'Vector': uv}, image=_img(B + tex + s, cs)); c = g.mix(k, im('_color_1k.jpg', 'sRGB'), srgb(tint)); n = g('NormalMap', {'Color': im('_normal_1k.jpg', 'Non-Color'), 'Strength': 1.2})
        g.out(P(g, c, .88, n, Specular_IOR_Level=.2))
    return f
def _img(p, cs): i = bpy.data.images.load(p, check_existing=True); i.colorspace_settings.name = cs; return i
_M['bark_smooth'] = _bark('birch', '#83796a', (1, 1), .8); _M['bark_oak'] = _bark('oak', '#6a5a49', (1, 1), .45); _M['bark_pine'] = _bark('pine', '#6b4c38', (1, 1), .3); _M['bark_palm'] = _bark('willow', '#8f877a', (1, 1), .8)
simple('stake', '#a48a63', .8)
