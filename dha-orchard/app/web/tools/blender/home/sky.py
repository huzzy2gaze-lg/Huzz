"""Sky, sun, stars, thin high cloud, and the real Margalla Hills (heights / 1.35 = true) with evening air in front of them."""
from common import *
from materials import ST, P, _M
from materials import *
# compass: north = +y. Sun azimuth is measured clockwise from north. July sun: sets at 297 deg, left of the picture.
# sat, top, low, sun: gentle grade of the physical sky (saturation, tint overhead, tint at the horizon, tint at the horizon toward the sun)
SKY = {
    'plot':  dict(el=8.5, az=291, strength=.085, dust=1.6, ozone=1.3, cloud=.62, tint=(1.0, .80, .60), haze=(.47, .565, .74), haze_w=(.98, .80, .62), L=27000, sat=.92, top=(1, 1, 1), low=(1.02, 1, .98), sun=(1.12, 1.0, .88)),
    'dusk':  dict(el=-3.3, az=300, strength=5.0, dust=1.35, ozone=1.9, cloud=1.0, tint=(1.0, .50, .36), haze=(.15, .165, .235), haze_w=(.40, .24, .20), L=12500, fill=1.7, sat=.80, top=(.27, .47, .60), low=(1.02, .98, .84), sun=(2.5, 1.12, .50), wide=1.35),
    'night': dict(el=-6.2, az=300, strength=2.3, dust=1.0, ozone=2.2, cloud=.30, tint=(.5, .45, .55), haze=(.0075, .0105, .019), haze_w=(.014, .015, .021), L=11500, fill=2.4, sat=.60, top=(.9, .9, 1.0), low=(1.15, 1.0, .95), sun=(1.7, 1.15, .85)),
}
def world():
    s = SKY[ST['state']]; w = bpy.data.worlds.new('sky'); bpy.context.scene.world = w; w.use_nodes = True; g = NT(w.node_tree)
    sky = g('TexSky', None, 'Color', sky_type='MULTIPLE_SCATTERING', sun_disc=False, sun_elevation=math.radians(s['el']), sun_rotation=math.radians(s['az']), altitude=600, air_density=1.0, aerosol_density=s['dust'], ozone_density=s['ozone'])
    d = g('TexCoord', None, 'Generated'); d = g.vmath('NORMALIZE', d); x, y, z = g.xyz(d); a = math.radians(s['az']); sd = (math.sin(a), math.cos(a), 0)
    toward = g.vmath('DOT_PRODUCT', d, sd, 'Value')
    bw = g('RGBToBW', {0: sky}, 0); sky = g.mix(s['sat'], bw, sky); hz = g.math('POWER', g.rng(z, 0, .62, 1, 0), s.get('wide', 2.2)); sunny = g.math('MULTIPLY', hz, g.math('POWER', g.rng(toward, -.1, 1.0, 0, 1), 2.3)); sky = g.mix(1.0, sky, g.mix(sunny, g.mix(hz, s['top'], s['low']), s['sun']), 'MULTIPLY')
    # high cirrus: the view ray meets a sheet; the noise is stretched along the wind and warped
    zz = g.math('MAXIMUM', g.math('ADD', z, .06), .02); q = g.vec(g.math('DIVIDE', x, zz), g.math('DIVIDE', y, zz), 0)
    q = g('Mapping', {'Vector': q, 'Rotation': (0, 0, math.radians(28)), 'Location': (3.1, 1.7, 0)}); wp = g('TexNoise', {'Vector': q, 'Scale': .35, 'Detail': 3}, 'Color'); q2 = g.vmath('ADD', q, g.smul(wp, 1.6))
    st = g.noise(g.scale(q2, (.22, 1.25, 1)), 1.0, 9, .62, .5); ma = g.noise(g.scale(q2, (.16, .3, 1)), 1.0, 4, .55); fi = g.noise(g.scale(q2, (1.2, 6, 1)), 1.0, 6, .7)
    c = g.math('MULTIPLY', g.rng(st, .46, .80, 0, 1, True), g.rng(ma, .42, .64, 0, 1, True)); c = g.math('MULTIPLY', c, g.mixf(.45, 1.0, g.rng(fi, .2, .75))); fade = g.rng(z, .0, .10, .25, 1); c = g.math('MULTIPLY', g.math('MULTIPLY', c, fade), s['cloud'])
    warm = g.rng(toward, -.35, .95, 0, 1, True); low = g.rng(z, .03, .55, 1, .12)
    cc = g.mix(g.math('MULTIPLY', warm, low), g.mix(.5, sky, (.5, .55, .7), 'MULTIPLY'), s['tint']); lum = g('RGBToBW', {0: sky}, 0)
    lit = g.mix(1.0, cc, g.math('MULTIPLY', lum, g.mixf(warm, 1.25, 2.1 if ST['state'] == 'plot' else 2.5)), 'MULTIPLY'); lit = g.mix(.35 if ST['state'] == 'plot' else .15, lit, g.mix(1.0, sky, (1.25, 1.25, 1.25), 'MULTIPLY'))
    col = g.mix(c, sky, lit)
    if ST['state'] == 'night':
        v = g('TexVoronoi', {'Vector': d, 'Scale': 95}, 'Distance'); b = g('TexVoronoi', {'Vector': d, 'Scale': 95}, 'Color'); m = g.math('MULTIPLY', g.rng(v, .02, .07, 1, 0), g.math('POWER', g.xyz(b)[0], 7)); m = g.math('MULTIPLY', m, g.rng(z, .12, .5, 0, 1)); cam = g('LightPath', None, 'Is Camera Ray')
        col = g.mix(1.0, col, g.mix(1.0, (.9, .95, 1.1), g.math('MULTIPLY', g.math('MULTIPLY', m, cam), .6), 'MULTIPLY'), 'ADD')
    dif = g('LightPath', None, 'Is Diffuse Ray'); k = g.math('MULTIPLY', s['strength'], g.mixf(dif, 1.0, s.get('fill', 1.0)))          # a little more skylight on surfaces than the lens sees in the sky
    g.out(g('Background', {0: col, 1: k}), target='ShaderNodeOutputWorld')
    if ST['state'] == 'plot':                                       # the sun itself: a lamp, so that shadows stay clean
        l = bpy.data.lights.new('sun', 'SUN'); l.energy = 9.5; l.color = (1.0, .64, .36); l.angle = math.radians(.9); o = link(bpy.data.objects.new('sun', l)); e = math.radians(s['el'])
        o.rotation_euler = Vector((math.sin(a) * math.cos(e), math.cos(a) * math.cos(e), math.sin(e))).to_track_quat('Z', 'Y').to_euler()

@material('hills')
def _(g):
    s = SKY[ST['state']]; p = g.pos(); n = g.noise(p, .0009, 9, .62); m = g.noise(p, .008, 7, .65); sl = g.xyz(g('NewGeometry', None, 'Normal'))[2]
    c = g.mix(g.rng(n, .35, .65), srgb('#3d4a2c'), srgb('#6b6a45')); c = g.mix(g.rng(m, .4, .7, 0, .5), c, srgb('#2f3b22')); c = g.mix(g.rng(sl, .82, .6, 0, .5), c, srgb('#8a7a62'))
    dist = g('CameraData', None, 'View Distance'); air = g.math('SUBTRACT', 1, g.math('EXPONENT', g.math('DIVIDE', dist, -s['L']))); hgt = g.rng(g.xyz(p)[2], 0, 1300, 1.0, .80); air = g.math('MULTIPLY', air, hgt)
    a = math.radians(s['az']); d = g.vmath('NORMALIZE', g.vmath('SUBTRACT', p, (0, 0, 0))); tw = g.rng(g.vmath('DOT_PRODUCT', d, (math.sin(a), math.cos(a), 0), 'Value'), .35, 1.0, 0, 1, True)
    rib = g.math('ADD', g.math('MULTIPLY', g.noise(p, .0035, 8, .62), 95), g.math('MULTIPLY', m, 26))         # gullies and forest that the height grid is too coarse for
    g.out(g('MixShader', {0: air, 1: P(g, c, .95, g.bump(rib, 1)), 2: g('Emission', {'Color': g.mix(tw, s['haze'], s['haze_w'])})}))
def hills():
    Z = np.load(LAND + '/terrain-far.npz'); h = Z['h']; x0, x1, z0, z1 = Z['r']; U = 337.3; k = 1
    N = np.linspace(x0, x1, h.shape[0] if h.shape[0] < h.shape[1] else h.shape[1]); E_ = np.linspace(z0, z1, max(h.shape)); H = h if h.shape == (len(E_), len(N)) else h.T      # rows run west -> east, columns south -> north
    yy = (N + 3.0) * U; xx = (E_ + 2.6) * U; base = float(H[np.abs(xx) < 900][:, np.abs(yy) < 900].mean())
    jx = np.arange(0, len(xx), k); jy = np.flatnonzero(yy > 2500)[::k]; X, Y = np.meshgrid(xx[jx], yy[jy], indexing='ij'); V = (H[np.ix_(jx, jy)] - base) * U / 1.35 - (X ** 2 + Y ** 2) / 2 / 7.4e6
    n, m = X.shape; i, j = np.meshgrid(np.arange(n - 1), np.arange(m - 1), indexing='ij'); a = (i * m + j).ravel(); F = np.stack([a, a + m, a + m + 1, a + 1], 1)
    say('hills', V.shape, 'highest', round(float(V.max()))); return mesh_np('hills', np.stack([X, Y, V - 6], -1).reshape(-1, 3), F, 'hills', smooth=True)
