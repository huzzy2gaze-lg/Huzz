"""Shared helpers: node shorthand, axis-aligned solids with bevels, batched boxes, tubes, instancing.
World axes: +x = east (along the street), +y = north (into the plot), +z = up, metres. Plot front line y = 0."""
import bpy, math, os, sys, time, random
import numpy as np
from mathutils import Matrix, Vector, Euler

HOME = os.environ.get('HOME_DIR', os.path.join(os.path.dirname(os.path.abspath(__file__)), 'work'))      # downloads, previews and results; not in git
LAND = os.environ.get('LAND_DIR', os.path.join(os.path.dirname(HOME), 'land'))
DL = HOME + '/dl'
T0 = time.time()
def say(*a): print(f'[{time.time()-T0:6.1f}s]', *a, flush=True)

# ------------------------------------------------------------------ smooth random fields (tileable, metres are up to the caller)
def fbm_tile(n=1024, beta=2.0, seed=1, lo=0, hi=1e9):
    r = np.random.default_rng(seed); f = np.fft.fftfreq(n) * n; kx, ky = np.meshgrid(f, f); k = np.hypot(kx, ky); k[0, 0] = 1
    a = k ** (-beta / 2 - .5) * ((k >= lo) & (k <= hi)); a[0, 0] = 0
    s = np.fft.ifft2(np.fft.fft2(r.standard_normal((n, n))) * a).real
    return (s / s.std()).astype(np.float32)
_T = {}
def field(x, y, period=8.0, beta=2.0, seed=1, lo=0, hi=1e9):
    """tileable fbm with the given period in metres, unit variance"""
    k = (beta, seed, lo, hi)
    if k not in _T: _T[k] = fbm_tile(1024, beta, seed, lo, hi)
    from scipy.ndimage import map_coordinates
    x, y = np.broadcast_arrays(np.asarray(x, float), np.asarray(y, float)); v = map_coordinates(_T[k], [np.atleast_1d(y) / period * 1024, np.atleast_1d(x) / period * 1024], order=1, mode='wrap'); return v if x.ndim else float(v[0])

# ------------------------------------------------------------------ nodes
class NT:
    """tiny node language: g('ShaderNodeTexNoise', {'Scale': 5}, out='Fac', noise_dimensions='3D') returns an output socket"""
    def __init__(s, tree): s.t = tree; s.t.nodes.clear()
    def __call__(s, typ, ins=None, out=0, **props):
        n = s.t.nodes.new(typ if '.' in typ or typ.startswith(('ShaderNode', 'GeometryNode', 'FunctionNode', 'NodeGroup', 'CompositorNode')) else 'ShaderNode' + typ)
        for k, v in props.items(): setattr(n, k, v)
        for k, v in (ins or {}).items():
            i = n.inputs[k]
            if isinstance(v, bpy.types.NodeSocket): s.t.links.new(v, i)
            elif v is not None:
                if hasattr(i, 'default_value') and hasattr(i.default_value, '__len__') and not isinstance(v, str):
                    v = list(v); L = len(i.default_value); v = (v + [1.0])[:L] if len(v) < L else v[:L]
                i.default_value = v
        return n.outputs[out]
    def math(s, op, a, b=0.0, c=None, clamp=False):
        d = {0: a, 1: b}
        if c is not None: d[2] = c
        return s('Math', d, operation=op, use_clamp=clamp)
    def vmath(s, op, a, b=(0, 0, 0), out=0): return s('VectorMath', {0: a, 1: b}, out, operation=op)
    def smul(s, v, k): return s('VectorMath', {0: v, 'Scale': k}, operation='SCALE')
    def mix(s, f, a, b, mode='MIX'): return s('Mix', {0: f, 6: a, 7: b}, 2, data_type='RGBA', blend_type=mode)
    def mixf(s, f, a, b): return s('Mix', {0: f, 2: a, 3: b}, 0, data_type='FLOAT')
    def ramp(s, f, stops, interp='LINEAR'):
        n = s.t.nodes.new('ShaderNodeValToRGB'); e = n.color_ramp.elements; n.color_ramp.interpolation = interp
        while len(e) < len(stops): e.new(.5)
        for x, (p, c) in zip(e, stops): x.position = p; x.color = (*c, 1) if hasattr(c, '__len__') else (c, c, c, 1)
        s.t.links.new(f, n.inputs[0]); return n.outputs[0]
    def rng(s, v, a, b, c=0.0, d=1.0, smooth=False): return s('MapRange', {0: v, 1: a, 2: b, 3: c, 4: d}, 0, interpolation_type='SMOOTHSTEP' if smooth else 'LINEAR')
    def noise(s, vec, scale, detail=4, rough=.5, dist=0.0, out='Fac'): return s('TexNoise', {'Vector': vec, 'Scale': scale, 'Detail': detail, 'Roughness': rough, 'Distortion': dist}, out)
    def scale(s, vec, k): return s('Mapping', {'Vector': vec, 'Scale': k if hasattr(k, '__len__') else (k, k, k)})
    def pos(s): return s('NewGeometry', out='Position')
    def bump(s, h, dist, strength=1.0, normal=None): return s('Bump', {'Height': h, 'Distance': dist, 'Strength': strength, 'Normal': normal})
    def attr(s, name, out='Color'): return s('Attribute', None, out, attribute_name=name)
    def xyz(s, v):
        n = s.t.nodes.new('ShaderNodeSeparateXYZ'); s.t.links.new(v, n.inputs[0]); return n.outputs
    def vec(s, x, y, z): return s('CombineXYZ', {0: x, 1: y, 2: z})
    def out(s, sh, disp=None, target='ShaderNodeOutputMaterial'):
        o = s.t.nodes.new(target); s.t.links.new(sh, o.inputs[0])
        if disp: s.t.links.new(disp, o.inputs['Displacement'])

def srgb(h):
    """'#rrggbb' -> linear"""
    if not isinstance(h, str): return h
    c = [int(h[i:i + 2], 16) / 255 for i in (1, 3, 5)]; return tuple(x / 12.92 if x <= .04045 else ((x + .055) / 1.055) ** 2.4 for x in c)

_M = {}
def material(name):
    """decorator: builds the material once and returns it by name"""
    def deco(f):
        _M[name] = f; return f
    return deco
def mat(name):
    if name is None or isinstance(name, bpy.types.Material): return name
    m = bpy.data.materials.get(name)
    if m: return m
    m = bpy.data.materials.new(name); m.use_nodes = True; g = NT(m.node_tree); _M[name](g); return m

# ------------------------------------------------------------------ meshes
_COL = [None]
def collection(name=None):
    if name is None: _COL[0] = None; return bpy.context.scene.collection
    c = bpy.data.collections.get(name)
    if not c: c = bpy.data.collections.new(name); bpy.context.scene.collection.children.link(c)
    _COL[0] = c; return c
def link(o, col=None): (col or _COL[0] or bpy.context.scene.collection).objects.link(o); return o

def mesh_np(name, verts, faces, m=None, uv=None, rnd=None, smooth=False, col=None, loops=None, sizes=None, obj=True):
    """faces: (n,k) int array, or loops + sizes for mixed polygons; uv per loop; rnd per face (n,3)"""
    me = bpy.data.meshes.new(name); v = np.asarray(verts, np.float32)
    if loops is None:
        f = np.asarray(faces, np.int32); loops = f.ravel(); sizes = np.full(len(f), f.shape[1], np.int32)
    loops = np.asarray(loops, np.int32); sizes = np.asarray(sizes, np.int32); starts = np.concatenate([[0], np.cumsum(sizes)[:-1]]).astype(np.int32)
    me.vertices.add(len(v)); me.vertices.foreach_set('co', v.ravel())
    me.loops.add(len(loops)); me.loops.foreach_set('vertex_index', loops)
    me.polygons.add(len(sizes)); me.polygons.foreach_set('loop_start', starts)
    me.polygons.foreach_set('use_smooth', np.full(len(sizes), bool(smooth)))
    if uv is not None: me.uv_layers.new(name='UVMap').data.foreach_set('uv', np.asarray(uv, np.float32).ravel())
    if rnd is not None:
        a = me.attributes.new('rnd', 'FLOAT_COLOR', 'FACE'); r = np.asarray(rnd, np.float32); a.data.foreach_set('color', np.concatenate([r, np.ones((len(r), 1), np.float32)], 1).ravel())
    if m: me.materials.append(mat(m))
    me.update(calc_edges=True); me.validate()
    if not obj: return me
    return link(bpy.data.objects.new(name, me), col)

# chamfered box topology: 24 vertices (corner, axis), 6 + 12 + 8 faces
_C = np.array([[x, y, z] for x in (-1, 1) for y in (-1, 1) for z in (-1, 1)], float)
def _chamfer():
    F = []; idx = lambda c, a: c * 3 + a; code = {tuple(c): i for i, c in enumerate(_C.astype(int))}
    for a in range(3):
        u, w = (a + 1) % 3, (a + 2) % 3
        for s in (-1, 1):
            q = []
            for du, dw in ((-1, -1), (1, -1), (1, 1), (-1, 1)):
                c = [0, 0, 0]; c[a] = s; c[u] = du; c[w] = dw; q.append(idx(code[tuple(c)], a))
            F.append(q if s > 0 else q[::-1])
    for a in range(3):
        u, w = (a + 1) % 3, (a + 2) % 3
        for su in (-1, 1):
            for sw in (-1, 1):
                c0 = [0, 0, 0]; c0[u] = su; c0[w] = sw; c1 = list(c0); c0[a] = -1; c1[a] = 1; i, j = code[tuple(c0)], code[tuple(c1)]
                q = [idx(i, u), idx(j, u), idx(j, w), idx(i, w)]; F.append(q if su * sw < 0 else q[::-1])
    T = []
    for i, c in enumerate(_C):
        t = [idx(i, 0), idx(i, 1), idx(i, 2)]; T.append(t if c.prod() > 0 else t[::-1])
    return np.array(F), np.array(T)
_CF, _CT = _chamfer()
class Batch:
    """many small boxes in one mesh: per box a random colour 'rnd', uv in metres with u along the longest side"""
    def __init__(s, name, m, bevel=.004, col=None): s.n, s.m, s.b, s.c = name, m, bevel, col; s.L = []; s.r = random.Random(name)
    def box(s, x0, x1, y0, y1, z0, z1, M=None, rnd=None, bevel=None):
        s.L.append((min(x0, x1), max(x0, x1), min(y0, y1), max(y0, y1), min(z0, z1), max(z0, z1), M, rnd or (s.r.random(), s.r.random(), s.r.random()), s.b if bevel is None else bevel)); return s
    def bar(s, p, q, w, d, up=(0, 0, 1), rnd=None):
        """a bar from p to q, w wide (across) and d deep (along up)"""
        p, q = Vector(p), Vector(q); a = (q - p); L = a.length; a.normalize(); u = Vector(up); c = a.cross(u)
        if c.length < 1e-4: c = a.cross(Vector((0, 1, 0)))
        c.normalize(); u = c.cross(a); M = Matrix((a, c, u)).transposed().to_4x4(); M.translation = p
        return s.box(0, L, -w / 2, w / 2, -d / 2, d / 2, M, rnd)
    def done(s):
        if not s.L: return None
        V, F, T, UV, UT, R, RT = [], [], [], [], [], [], []
        for i, (x0, x1, y0, y1, z0, z1, M, rnd, b) in enumerate(s.L):
            c = np.array([(x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2]); h = np.array([x1 - x0, y1 - y0, z1 - z0]) / 2; b = min(b, h.min() * .8)
            v = np.repeat(_C[:, None, :], 3, 1) * (h - b); v[:, range(3), range(3)] += _C * b; v = v.reshape(-1, 3)
            o = np.argsort(-h); lo = v[:, o[0]] + h[o[0]]; m1 = v[:, o[1]] + h[o[1]]; m2 = v[:, o[2]] + h[o[2]]
            nf = np.repeat(np.arange(3), 2)
            def uvf(fv, ax):  # ax = axis of the face normal
                return np.stack([lo[fv], m1[fv] + m2[fv] * 1.0 if ax is None else (m2[fv] if ax == o[1] else m1[fv])], -1) if ax != o[0] else np.stack([m2[fv], m1[fv]], -1)
            for k in range(18): UV.append(uvf(_CF[k], nf[k] if k < 6 else None))
            for k in range(8): UT.append(uvf(_CT[k], None))
            w = v + c
            if M is not None: M_ = np.array(M); w = w @ M_[:3, :3].T + M_[:3, 3]
            V.append(w); F.append(_CF + 24 * i); T.append(_CT + 24 * i); R += [rnd] * 18; RT += [rnd] * 8
        F, T = np.concatenate(F), np.concatenate(T); loops = np.concatenate([F.ravel(), T.ravel()]); sizes = np.r_[np.full(len(F), 4), np.full(len(T), 3)]
        return mesh_np(s.n, np.concatenate(V), None, s.m, uv=np.concatenate([np.concatenate(UV), np.concatenate(UT)]), rnd=np.array(R + RT), loops=loops, sizes=sizes, col=s.c)
def box(name, m, *a, bevel=.004, col=None, **k): return Batch(name, m, bevel, col).box(*a, **k).done()

def solid(name, m, adds, subs=(), bevel=.006, seg=2, col=None):
    """union of axis-aligned boxes minus boxes, one welded mesh with real bevelled edges. box = (x0,x1,y0,y1,z0,z1)"""
    A = np.array(adds, float); S = np.array(subs, float).reshape(-1, 6); al = np.vstack([A, S]); ax = []
    lo, hi = A[:, ::2].min(0), A[:, 1::2].max(0)
    for k in range(3): c = np.unique(np.round(np.clip(al[:, 2 * k:2 * k + 2].ravel(), lo[k], hi[k]), 5)); ax.append(c)
    mid = [(c[1:] + c[:-1]) / 2 for c in ax]; X, Y, Z = np.meshgrid(*mid, indexing='ij'); occ = np.zeros(X.shape, bool)
    ins = lambda b: (X > b[0]) & (X < b[1]) & (Y > b[2]) & (Y < b[3]) & (Z > b[4]) & (Z < b[5])
    for b in A: occ |= ins(b)
    for b in S: occ &= ~ins(b)
    P = np.pad(occ, 1); n = [len(c) for c in ax]; vid = lambda i, j, k: (i * n[1] + j) * n[2] + k; F = []
    for a in range(3):
        u, w = (a + 1) % 3, (a + 2) % 3
        for s in (1, -1):
            sh = np.roll(P, -s, a)[1:-1, 1:-1, 1:-1]; I = np.argwhere(occ & ~sh)
            if not len(I): continue
            q = []
            for du, dw in ((0, 0), (1, 0), (1, 1), (0, 1)):
                c = I.copy(); c[:, a] += s > 0; c[:, u] += du; c[:, w] += dw; q.append(vid(c[:, 0], c[:, 1], c[:, 2]))
            q = np.stack(q, 1); F.append(q if s > 0 else q[:, ::-1])
    F = np.concatenate(F); used, inv = np.unique(F, return_inverse=True); F = inv.reshape(-1, 4)
    G = np.stack(np.meshgrid(*ax, indexing='ij'), -1).reshape(-1, 3)[used]
    o = mesh_np(name, G, F, m, col=col)
    if bevel:
        b = o.modifiers.new('b', 'BEVEL'); b.width = bevel; b.segments = seg; b.limit_method = 'ANGLE'; b.angle_limit = math.radians(40); b.use_clamp_overlap = True
    return o

def tube(name, m, pts, r, sides=10, col=None, cyclic=False, caps=True):
    """swept tube through points; r = number or list"""
    P = np.asarray(pts, float); n = len(P); r = np.broadcast_to(np.asarray(r, float), (n,)); t = np.gradient(P, axis=0); t /= np.linalg.norm(t, axis=1, keepdims=True) + 1e-9
    u = np.cross(t[0], [0, 0, 1.]); u = u if np.linalg.norm(u) > .1 else np.cross(t[0], [1., 0, 0]); U = []
    for i in range(n): u = u - t[i] * (u @ t[i]); u /= np.linalg.norm(u) + 1e-9; U.append(u)
    U = np.array(U); W = np.cross(t, U); a = np.linspace(0, 2 * np.pi, sides, endpoint=False)
    V = P[:, None] + r[:, None, None] * (np.cos(a)[None, :, None] * U[:, None] + np.sin(a)[None, :, None] * W[:, None])
    i, j = np.meshgrid(np.arange(n - 1), np.arange(sides), indexing='ij'); k = (j + 1) % sides
    F = np.stack([i * sides + j, i * sides + k, (i + 1) * sides + k, (i + 1) * sides + j], -1).reshape(-1, 4)
    V = V.reshape(-1, 3); loops = F.ravel(); sizes = np.full(len(F), 4)
    if caps: loops = np.r_[loops, np.arange(sides)[::-1], np.arange(sides) + (n - 1) * sides]; sizes = np.r_[sizes, sides, sides]
    o = mesh_np(name, V, None, m, loops=loops, sizes=sizes, smooth=True, col=col); return o
def lathe(name, m, prof, at=(0, 0, 0), sides=32, col=None):
    """surface of revolution, prof = [(r, z), ...]"""
    p = np.asarray(prof, float); a = np.linspace(0, 2 * np.pi, sides, endpoint=False); n = len(p)
    V = np.stack([p[:, None, 0] * np.cos(a), p[:, None, 0] * np.sin(a), np.repeat(p[:, None, 1], sides, 1)], -1).reshape(-1, 3) + np.array(at)
    i, j = np.meshgrid(np.arange(n - 1), np.arange(sides), indexing='ij'); k = (j + 1) % sides
    o = mesh_np(name, V, np.stack([i * sides + j, i * sides + k, (i + 1) * sides + k, (i + 1) * sides + j], -1).reshape(-1, 4), m, smooth=True, col=col); o.modifiers.new('e', 'EDGE_SPLIT').split_angle = math.radians(45); return o
def sphere(name, m, at, r, col=None, seg=24):
    a = np.linspace(0, np.pi, seg // 2 + 1); return lathe(name, m, np.stack([np.sin(a) * r, -np.cos(a) * r], 1), at, seg, col)

def rounded(name, m, x0, x1, y0, y1, z0, z1, r=.05, seg=4, puff=0.0, col=None, M=None):
    """soft box (cushions, mattresses): bevel plus a little inflation"""
    bpy.ops.mesh.primitive_cube_add(size=1); o = bpy.context.object; o.name = name
    for c in list(o.users_collection): c.objects.unlink(o)
    link(o, col); import bmesh; bm = bmesh.new(); bm.from_mesh(o.data); s = Vector((x1 - x0, y1 - y0, z1 - z0))
    for v in bm.verts: v.co = Vector((v.co.x * s.x, v.co.y * s.y, v.co.z * s.z))
    bmesh.ops.subdivide_edges(bm, edges=bm.edges[:], cuts=7, use_grid_fill=True)
    if puff:
        for v in bm.verts:
            q = [1 - (2 * v.co[i] / s[i]) ** 2 for i in range(3)]; d = v.co.copy()
            for i in range(3): j, k = (i + 1) % 3, (i + 2) % 3; v.co[i] += puff * (2 * d[i] / s[i]) * max(0, q[j]) ** .6 * max(0, q[k]) ** .6
    bm.to_mesh(o.data); bm.free()
    b = o.modifiers.new('b', 'BEVEL'); b.width = min(r, min(s) * .45); b.segments = seg; b.angle_limit = math.radians(60)
    for p in o.data.polygons: p.use_smooth = True
    o.data.materials.append(mat(m)); L = Matrix.Translation(((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2)); o.matrix_world = (M or Matrix()) @ L; return o

# ------------------------------------------------------------------ instances
def hidden(name):
    """collection of prototypes that does not render itself"""
    c = bpy.data.collections.get(name)
    if not c: c = bpy.data.collections.new(name)
    return c
def _inst_group(protos):
    g = bpy.data.node_groups.get('scatter_' + protos.name)
    if g: return g
    g = bpy.data.node_groups.new('scatter_' + protos.name, 'GeometryNodeTree'); I = g.interface
    I.new_socket('Geometry', in_out='INPUT', socket_type='NodeSocketGeometry'); I.new_socket('Geometry', in_out='OUTPUT', socket_type='NodeSocketGeometry')
    N, L = g.nodes, g.links; i = N.new('NodeGroupInput'); o = N.new('NodeGroupOutput'); ci = N.new('GeometryNodeCollectionInfo'); ci.inputs['Separate Children'].default_value = True; ci.inputs['Reset Children'].default_value = True
    ip = N.new('GeometryNodeInstanceOnPoints'); ip.inputs['Pick Instance'].default_value = True
    def na(n, t): a = N.new('GeometryNodeInputNamedAttribute'); a.data_type = t; a.inputs['Name'].default_value = n; return next(s for s in a.outputs if s.enabled)
    er = N.new('FunctionNodeEulerToRotation')
    L.new(i.outputs[0], ip.inputs['Points']); ci.inputs['Collection'].default_value = protos; L.new(ci.outputs[0], ip.inputs['Instance'])
    L.new(na('idx', 'INT'), ip.inputs['Instance Index']); L.new(na('rot', 'FLOAT_VECTOR'), er.inputs[0]); L.new(er.outputs[0], ip.inputs['Rotation']); L.new(na('scl', 'FLOAT'), ip.inputs['Scale']); L.new(ip.outputs[0], o.inputs[0]); return g
def scatter(name, protos, P, rot, scl, idx=None, col=None):
    """protos: collection; P (n,3); rot euler (n,3); scl (n,); idx (n,) picks a prototype (sorted by name)"""
    P = np.asarray(P, np.float32); n = len(P); me = bpy.data.meshes.new(name); me.vertices.add(n); me.vertices.foreach_set('co', P.ravel())
    for k, t, v, f in (('rot', 'FLOAT_VECTOR', rot, 'vector'), ('scl', 'FLOAT', scl, 'value'), ('idx', 'INT', idx if idx is not None else np.random.default_rng(len(P)).integers(0, max(1, len(protos.objects)), n), 'value')):
        me.attributes.new(k, t, 'POINT').data.foreach_set(f, np.asarray(np.broadcast_to(v, (n, 3) if f == 'vector' else (n,)), np.int32 if t == 'INT' else np.float32).ravel())
    o = link(bpy.data.objects.new(name, me), col); md = o.modifiers.new('s', 'NODES'); md.node_group = _inst_group(protos)
    return o
def euler_from_z(d, spin):
    """euler angles that turn local +z to direction d with a spin about it (vectorised)"""
    d = np.asarray(d, float); d = d / (np.linalg.norm(d, axis=1, keepdims=True) + 1e-9); a = np.where(np.abs(d[:, 2:3]) < .95, [[0, 0, 1.]], [[1., 0, 0]])
    x = np.cross(a, d); x /= np.linalg.norm(x, axis=1, keepdims=True); y = np.cross(d, x); c, s = np.cos(spin)[:, None], np.sin(spin)[:, None]; X = x * c + y * s; Y = np.cross(d, X)
    # R = [X Y d] columns; XYZ euler
    ry = -np.arcsin(np.clip(X[:, 2], -1, 1)); rx = np.arctan2(Y[:, 2], d[:, 2]); rz = np.arctan2(X[:, 1], X[:, 0]); return np.stack([rx, ry, rz], 1)

# ------------------------------------------------------------------ lamps
GAIN = [1.0]                                             # all lamps, set per state in build.py
def kelvin(t):
    """linear rgb of a black body, luminance 1; +500 K because the camera is balanced for dusk (about 4,300 K), not for noon"""
    t = (t + 500) / 100; r = 255 if t <= 66 else 329.7 * (t - 60) ** -.1332; g = 99.47 * math.log(t) - 161.12 if t <= 66 else 288.12 * (t - 60) ** -.0755; b = 255 if t >= 66 else 0 if t <= 19 else 138.52 * math.log(t - 10) - 305.04
    c = [(max(0, min(255, x)) / 255) ** 2.2 for x in (r, g, b)]; l = .2126 * c[0] + .7152 * c[1] + .0722 * c[2]; return [x / l for x in c]
def area(name, at, to, w, h, watt, k=2700, spread=180, col=None):
    l = bpy.data.lights.new(name, 'AREA'); l.shape = 'RECTANGLE'; l.size = w; l.size_y = h; l.energy = watt * GAIN[0]; l.color = kelvin(k); l.spread = math.radians(spread); o = link(bpy.data.objects.new(name, l), col)
    o.location = at; o.rotation_euler = (Vector(to) - Vector(at)).to_track_quat('-Z', 'Y').to_euler(); o.visible_camera = False; return o
def point(name, at, watt, k=2700, r=.04, col=None):
    l = bpy.data.lights.new(name, 'POINT'); l.energy = watt * GAIN[0]; l.color = kelvin(k); l.shadow_soft_size = r; o = link(bpy.data.objects.new(name, l), col); o.location = at; o.visible_camera = False; return o
def spot(name, at, to, watt, k=2700, angle=60, blend=.6, r=.03, col=None):
    l = bpy.data.lights.new(name, 'SPOT'); l.energy = watt * GAIN[0]; l.color = kelvin(k); l.shadow_soft_size = r; l.spot_size = math.radians(angle); l.spot_blend = blend; o = link(bpy.data.objects.new(name, l), col)
    o.location = at; o.rotation_euler = (Vector(to) - Vector(at)).to_track_quat('-Z', 'Y').to_euler(); o.visible_camera = False; return o
