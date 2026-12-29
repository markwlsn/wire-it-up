"""Small modelling kit for WireItUp parts, on top of Blender's Python module (pip install bpy).

Units are breadboard pitches (2.54 mm). Coordinates are the same as in js/parts.js:
x goes right, y goes down the screen (towards the viewer in 3D) and z goes up from the board.
"""
import bpy, bmesh, math, json, base64, os
import numpy as np
from mathutils import Vector, Matrix

# name: (colour, roughness, metalness, extras)
MATS = {
    'tin': ('#d5d8dc', .26, 1, {}), 'steel': ('#bfc3c8', .34, 1, {}), 'can': ('#d9dcdf', .3, 1, {}), 'gold': ('#e2b75c', .28, 1, {}), 'copper': ('#c9783f', .32, 1, {}),
    'shell': ('#a4a9ae', .48, 1, {}), 'trace': ('#0b7781', .62, 0, {}), 'iron': ('#7c8288', .5, 1, {}), 'black': ('#1a1b1d', .42, 0, {}), 'epoxy': ('#232427', .62, 0, {}), 'rubber': ('#101112', .8, 0, {}), 'hole': ('#060607', .9, 0, {}),
    'white': ('#e4e3de', .45, 0, {}), 'abs': ('#e5e3dc', .5, 0, {}), 'grey': ('#8d9298', .5, 0, {}), 'print': ('#e9ebec', .55, 0, {}),
    'teal': ('#00656f', .62, 0, {}), 'pcbblue': ('#154a94', .62, 0, {}), 'pcbgreen': ('#14613a', .62, 0, {}), 'pcbblack': ('#18222b', .62, 0, {}),
    'beige': ('#d8b684', .42, 0, {}), 'ceramic': ('#dedacd', .75, 0, {}), 'cement': ('#c9c5b9', .95, 0, {}), 'silver': ('#d7dadd', .4, .6, {}),
    'blue': ('#1b54a6', .35, 0, {}), 'servo': ('#1f62c4', .3, 0, {}), 'dht': ('#2f8fd0', .42, 0, {}), 'sleeve': ('#1c2f5e', .3, 0, {}), 'stripe': ('#b9c6dc', .35, 0, {}), 'burnt': ('#33302d', .85, 0, {}),
    'red': ('#c4231f', .3, 0, {}), 'wred': ('#cf2a26', .42, 0, {}), 'wblack': ('#1c1d20', .45, 0, {}), 'wbrown': ('#6b3b1c', .45, 0, {}), 'worange': ('#e27a1b', .42, 0, {}),
    'cds': ('#e6cf9d', .5, 0, {}), 'track': ('#9c4a1c', .55, 0, {}), 'enamel': ('#b05a24', .3, .55, {}), 'enamel2': ('#c98436', .3, .55, {}), 'bobbin': ('#e8e0c9', .6, 0, {}), 'tape': ('#d6b53a', .45, 0, {}),
    'label': ('#d9a321', .42, 0, {}), 'dome': ('#cfd1cf', .3, 0, {}), 'glassblue': ('#1d3f97', .12, 0, {}), 'term': ('#1f7a46', .45, 0, {}), 'segface': ('#26272a', .5, 0, {}), 'fan': ('#26282b', .35, 0, {}),
    'crystal': ('#c9ccd0', .2, 1, {}), 'tan': ('#b99a5f', .55, 0, {}), 'smdled': ('#e8efd9', .3, 0, {}),
    'ledred': ('#d4120f', .12, 0, {'glass': .55}), 'ledgreen': ('#12a63c', .12, 0, {'glass': .55}), 'ledblue': ('#1450e6', .12, 0, {'glass': .55}), 'ledyellow': ('#ffc414', .12, 0, {'glass': .3}), 'ledwhite': ('#eef3f7', .1, 0, {'glass': .75}), 'leddead': ('#2f2a28', .5, 0, {'glass': .2}),
}
GLOW = {'red': '#ff2a1c', 'green': '#2dff62', 'blue': '#2f7bff', 'yellow': '#ffd21f', 'white': '#ffffff'}
lin = lambda h: tuple((lambda c: c / 12.92 if c <= .04045 else ((c + .055) / 1.055) ** 2.4)(int(h[i:i + 2], 16) / 255) for i in (1, 3, 5))
_m = {}
def mat(name, glow=None):
    key = (name, glow)
    if key in _m: return _m[key]
    c, r, metal, x = MATS[name]; m = bpy.data.materials.new(name); m.use_nodes = True; b = next(n for n in m.node_tree.nodes if n.type == 'BSDF_PRINCIPLED'); i = b.inputs
    i['Base Color'].default_value = (*lin(c), 1); i['Roughness'].default_value = r; i['Metallic'].default_value = metal
    if x.get('glass'): i['Transmission Weight'].default_value = x['glass']; i['IOR'].default_value = 1.45; i['Coat Weight'].default_value = .4; i['Coat Roughness'].default_value = .03
    if glow: i['Emission Color'].default_value = (*lin(GLOW[glow]), 1); i['Emission Strength'].default_value = .55
    _m[key] = m; return m

class Model:
    """A list of objects. node groups the pieces that move together in the app; hide='pic' or '3d' leaves a piece out of one output."""
    def __init__(self): self.obs = []; self.glow = None
    def add(self, me, m, node='body', hide=None, smooth=35, bev=0, seg=3, edge=38):
        o = bpy.data.objects.new(node, me); bpy.context.scene.collection.objects.link(o); me.materials.clear(); me.materials.append(mat(m, self.glow if m.startswith('led') else None)); o['node'] = node; o['mat'] = m; o['hide'] = hide or ''
        if bev: b = o.modifiers.new('b', 'BEVEL'); b.width = bev; b.segments = seg; b.limit_method = 'ANGLE'; b.angle_limit = math.radians(edge); b.harden_normals = False
        o['smooth'] = smooth; self.obs.append(o); return o
    def mesh(self, vs, fs, m, facing=None, **k):
        """facing: for open shapes, a function (x, y, z) -> direction that upright faces should look in. Flat faces always look up"""
        me = bpy.data.meshes.new('m'); me.from_pydata([(x, -y, z) for x, y, z in vs], [], fs); bm = bmesh.new(); bm.from_mesh(me); bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-5); bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
        if any(e.is_boundary for e in bm.edges):
            for f in bm.faces:
                n = f.normal; c = f.calc_center_median()
                if abs(n.z) > .3: turn = n.z < 0
                elif facing: d = facing(c.x, -c.y, c.z); turn = n.x * d[0] - n.y * d[1] < 0
                else: continue
                if turn: f.normal_flip()
        bm.to_mesh(me); bm.free(); return self.add(me, m, **k)
    def box(self, x0, x1, y0, y1, z0, z1, m, bev=.05, **k):
        v = [(x, y, z) for z in (z0, z1) for x, y in ((x0, y0), (x1, y0), (x1, y1), (x0, y1))]; return self.mesh(v, [(0, 1, 2, 3), (4, 5, 6, 7), (0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7)], m, bev=bev, **k)
    def prism(self, poly, a, b, m, axis='z', bev=.04, **k):
        """Push a 2D outline along an axis. axis z: (x, y); axis y: (x, z)"""
        n = len(poly); f = (lambda p, t: (p[0], p[1], t)) if axis == 'z' else (lambda p, t: (p[0], t, p[1])); v = [f(p, t) for t in (a, b) for p in poly]
        return self.mesh(v, [tuple(range(n)), tuple(range(n, 2 * n))] + [(i, (i + 1) % n, n + (i + 1) % n, n + i) for i in range(n)], m, bev=bev, **k)
    def lathe(self, prof, m, at=(0, 0, 0), axis='z', segs=56, arc=(0, 360), clampx=None, **k):
        """Spin a profile of (radius, height) points around an axis"""
        full = arc[1] - arc[0] >= 360; n = segs if full else segs + 1; vs = []; fs = []
        for j in range(n):
            t = math.radians(arc[0] + (arc[1] - arc[0]) * j / segs); c, s = math.cos(t), math.sin(t)
            for r, h in prof:
                x, y = r * c, r * s
                if clampx is not None: x = min(x, clampx)
                p = (x, y, h) if axis == 'z' else (h, x, y) if axis == 'x' else (x, h, y); vs.append(tuple(a + b for a, b in zip(p, at)))
        q = len(prof)
        for j in range(segs):
            for i in range(q - 1):
                a, b = j * q + i, ((j + 1) % n) * q + i; f = [a, a + 1, b + 1, b]; fs.append(f)
        return self.mesh(vs, fs, m, **k)
    def cyl(self, r, a, b, m, at=(0, 0), axis='z', bev=.04, segs=48, **k):
        z = min(bev, r * .6, (b - a) / 2.01); arcs = [(r - z + z * math.sin(math.radians(t)), z - z * math.cos(math.radians(t))) for t in (0, 30, 60, 90)] if z > 0 else [(r, 0)]
        prof = [(0, a)] + [(x, a + h) for x, h in arcs] + [(x, b - h) for x, h in reversed(arcs)] + [(0, b)]; loc = (at[0], at[1], 0) if axis == 'z' else (0, at[0], at[1]) if axis == 'x' else (at[0], 0, at[1]); return self.lathe(prof, m, loc, axis, segs, **k)
    def wire(self, pts, r, m, fillet=.25, sides=12, **k):
        """A round wire through points, with rounded corners"""
        P = [Vector((x, -y, z)) for x, y, z in pts]; path = [P[0]]
        for a, b, c in zip(P, P[1:], P[2:]):
            u, v = (a - b), (c - b); f = min(fillet, u.length / 2.01, v.length / 2.01); u.normalize(); v.normalize(); s, e = b + u * f, b + v * f
            for t in np.linspace(0, 1, 7): path.append(s * (1 - t) ** 2 + b * 2 * t * (1 - t) + e * t * t)
        path.append(P[-1]); vs = []; fs = []; n = None
        for i, p in enumerate(path):
            d = (path[min(i + 1, len(path) - 1)] - path[max(i - 1, 0)]).normalized(); n = (d.orthogonal() if n is None else n - d * n.dot(d)).normalized(); w = d.cross(n)
            for j in range(sides): t = 2 * math.pi * j / sides; vs.append(p + (n * math.cos(t) + w * math.sin(t)) * r)
        for i in range(len(path) - 1):
            for j in range(sides): a, b = i * sides + j, i * sides + (j + 1) % sides; fs.append((a, b, b + sides, a + sides))
        fs += [tuple(range(sides)), tuple(range((len(path) - 1) * sides, len(path) * sides))]; me = bpy.data.meshes.new('w'); me.from_pydata(vs, [], fs); bm = bmesh.new(); bm.from_mesh(me); bmesh.ops.recalc_face_normals(bm, faces=bm.faces); bm.to_mesh(me); bm.free(); return self.add(me, m, smooth=50, **k)
    def cut(self, o, cutter):
        """Take the shape of cutter out of o"""
        b = o.modifiers.new('cut', 'BOOLEAN'); b.object = cutter; b.operation = 'DIFFERENCE'; b.solver = 'EXACT'; o.modifiers.move(len(o.modifiers) - 1, 0); cutter.hide_render = True; self.obs.remove(cutter); cutter['cutter'] = 1; return o
    def sphere(self, r, at, m, squash=1, segs=40, **k):
        return self.lathe([(r * math.cos(math.radians(t)), r * squash * math.sin(math.radians(t))) for t in range(-90, 91, 10)], m, at, 'z', segs, **k)
    def leads(self, xs, top, r=.1, m='tin'):
        for x in xs: self.cyl(r, -.06, top, m, (x, 0), bev=.03, segs=14); self.cyl(r, -1.2, -.06, m, (x, 0), bev=.02, segs=10, hide='pic')
    def header(self, pins, y0=.72, z=.62, m='gold'):
        """Right-angle pin header along the top edge of a module"""
        xs = [p for p in pins]; self.box(min(xs) - .47, max(xs) + .47, y0, y0 + .9, z - .42, z + .5, 'black', .05)
        for x in xs: self.box(x - .125, x + .125, -.42, y0 + .1, z - .125, z + .125, m, .04, seg=2)

def finish(o, dg):
    ev = o.evaluated_get(dg); me = bpy.data.meshes.new_from_object(ev, preserve_all_data_layers=False, depsgraph=dg); return me
def polish(model):
    """Smooth normals, splitting at sharp edges"""
    for o in model.obs:
        for p in o.data.polygons: p.use_smooth = True
        o.data.set_sharp_from_angle(angle=math.radians(o['smooth'])) if not o.modifiers.get('b') else None
        if o.modifiers.get('b'): w = o.modifiers.new('n', 'WEIGHTED_NORMAL'); w.keep_sharp = True

def export(model):
    """Meshes for the 3D view, as {node: {material: [positions, normals, triangles]}} in base64. x, z, y order for Three.js"""
    dg = bpy.context.evaluated_depsgraph_get(); out = {}
    for o in model.obs:
        if o['hide'] == '3d': continue
        me = finish(o, dg); me.calc_loop_triangles(); W = np.array(o.matrix_world); n = len(me.loops); co = np.empty(len(me.vertices) * 3, np.float32); me.vertices.foreach_get('co', co); co = co.reshape(-1, 3) @ W[:3, :3].T + W[:3, 3]
        vi = np.empty(n, np.int32); me.loops.foreach_get('vertex_index', vi); no = np.array([l.vector for l in me.corner_normals], np.float32) @ W[:3, :3].T; tri = np.empty(len(me.loop_triangles) * 3, np.int32); me.loop_triangles.foreach_get('loops', tri)
        p = np.round(co[vi][:, [0, 2, 1]] * [1, 1, -1] * 900).astype(np.int16); q = np.clip(np.round(no[:, [0, 2, 1]] * [1, 1, -1] * 127), -127, 127).astype(np.int8); a = out.setdefault(o['node'], {}).setdefault(o['mat'], [[], [], [], 0]); a[0].append(p); a[1].append(q); a[2].append(tri + a[3]); a[3] += n; bpy.data.meshes.remove(me)
    res = {}; b64 = lambda a: base64.b64encode(a.tobytes()).decode()
    for node, ms in out.items():
        for m, (p, q, t, _) in ms.items():
            p, q, t = np.concatenate(p), np.concatenate(q), np.concatenate(t); key = np.concatenate([p, q.astype(np.int16)], 1); u, inv = np.unique(key, axis=0, return_inverse=True); inv = inv.reshape(-1); t = inv[t].reshape(-1, 3); t = t[(t[:, 0] != t[:, 1]) & (t[:, 1] != t[:, 2]) & (t[:, 0] != t[:, 2])]; assert len(u) < 65536, (node, m, len(u))
            res.setdefault(node, {})[m] = [b64(u[:, :3].astype(np.int16)), b64(u[:, 3:].astype(np.int8)), b64(t.astype(np.uint16))]
    return res

def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True); _m.clear()
def studio():
    s = bpy.context.scene; w = bpy.data.worlds.new('w'); s.world = w; w.use_nodes = True; nt = w.node_tree; bg = nt.nodes['Background']; tc = nt.nodes.new('ShaderNodeTexCoord'); g = nt.nodes.new('ShaderNodeSeparateXYZ'); r = nt.nodes.new('ShaderNodeValToRGB'); nt.links.new(tc.outputs['Generated'], g.inputs[0]); nt.links.new(g.outputs[1], r.inputs[0]); nt.links.new(r.outputs[0], bg.inputs[0])
    e = r.color_ramp.elements; e[0].position = 0; e[0].color = (.12, .125, .135, 1); e[1].position = .5; e[1].color = (1, 1, 1, 1); bg.inputs[1].default_value = .55
    def area(loc, size, power, look=(0, 0, 0)):
        l = bpy.data.lights.new('a', 'AREA'); l.energy = power; l.size = size; o = bpy.data.objects.new('a', l); o.location = loc; o.rotation_euler = (Vector(look) - Vector(loc)).to_track_quat('-Z', 'Y').to_euler(); s.collection.objects.link(o); return o
    return area
def picture(model, box, path, lay=False, ppp=48, floor=None, samples=64, shadow=True, tilt=1):
    """Render from straight above. lay=True tips an upright part back, so its front faces the camera"""
    s = bpy.context.scene; x0, y0, x1, y1 = box; cx, cy = (x0 + x1) / 2, -(y0 + y1) / 2; S = max(x1 - x0, y1 - y0)
    root = bpy.data.objects.new('root', None); s.collection.objects.link(root)
    for o in model.obs: o.parent = root; o.hide_render = o['hide'] == 'pic'
    for o in s.collection.objects:
        if o.get('cutter'): o.parent = root
    if lay: root.rotation_euler = (-math.pi / 2, 0, 0)
    area = studio(); k = max(8, S * 1.1); area((cx - k * .55 * tilt, cy + k * .75 * tilt, k * 1.6), k * .8, k * k * 21, (cx, cy, 0)); area((cx + k * .9, cy - k * .2, k * 1.1), k * .8, k * k * 5, (cx, cy, 0))
    if shadow:
        me = bpy.data.meshes.new('f'); z = floor or 0; me.from_pydata([(-99, -99, z), (99, -99, z), (99, 99, z), (-99, 99, z)], [], [(0, 1, 2, 3)]); f = bpy.data.objects.new('f', me); s.collection.objects.link(f); f.is_shadow_catcher = True
    c = bpy.data.cameras.new('c'); c.type = 'ORTHO'; c.ortho_scale = S; c.clip_end = 200; o = bpy.data.objects.new('c', c); o.location = (cx, cy, 60); s.collection.objects.link(o); s.camera = o
    r = s.render; r.engine = 'CYCLES'; s.cycles.samples = samples; s.cycles.use_denoising = True; s.cycles.max_bounces = 8; r.film_transparent = True; r.resolution_x = round((x1 - x0) * ppp); r.resolution_y = round((y1 - y0) * ppp); r.resolution_percentage = 100; s.view_settings.view_transform = 'Standard'; r.image_settings.color_mode = 'RGBA'; r.filepath = path; bpy.ops.render.render(write_still=True)
