"""Model the Road trip scenery and write src/modules/scenery-data.mjs.

    blender -b --factory-startup -P tools/scenery/build.py

Everything is modelled in game axes: metres, y up, the front of a piece facing -z (toward the player). Each vertex
carries a position, a normal and a colour with soft shading baked in. The fourth colour channel says how much of
the game's own tint applies, so one house model can be painted peach or cream. Output is the same on every run.
"""
import base64
import math
import random
import struct
from pathlib import Path

import bmesh
import bpy
from mathutils import Matrix, Vector, noise
from mathutils.bvhtree import BVHTree

OUT = Path(__file__).resolve().parents[2] / 'src/modules/scenery-data.mjs'
TAU = math.tau
WHITE = (1, 1, 1, 1)          # takes the tint in full


def rgb(value, tint=0.0):
    return ((value >> 16) / 255, (value >> 8 & 255) / 255, (value & 255) / 255, tint)


def mix(a, b, t):
    t = min(1, max(0, t))
    return tuple(x + (y - x) * t for x, y in zip(a, b))


def shade(c, k):
    return (min(1, c[0] * k), min(1, c[1] * k), min(1, c[2] * k), c[3])


def step(a, b, x):
    t = min(1, max(0, (x - a) / (b - a)))
    return t * t * (3 - 2 * t)


class Model:
    def __init__(self, name, seed=1):
        self.name, self.random, self.tris = name, random.Random(name + str(seed)), []

    def add(self, bm, colour, kind='solid', smooth=30, at=None):
        """Take the triangles of bm. colour is one rgba or a function of (position, normal)."""
        if at:
            bm.transform(at)
        bmesh.ops.triangulate(bm, faces=bm.faces[:])
        bm.normal_update()
        limit = math.cos(math.radians(smooth))
        for f in bm.faces:
            if f.calc_area() < 1e-7:
                continue
            corners = []
            for v in f.verts:
                n = Vector()
                for g in v.link_faces:
                    if g.normal.dot(f.normal) >= limit - 1e-6:
                        n += g.normal * g.calc_area()
                corners.append((v.co.copy(), (n if n.length > 1e-9 else f.normal).normalized()))
            self.tris.append((kind, [(p, n, colour(p, n) if callable(colour) else colour) for p, n in corners], f.normal.copy()))
        bm.free()

    # ---- shapes
    def box(self, x, y, z, w, h, d, colour, bevel=0.0, rot=None, kind='solid', taper=1.0):
        bm = bmesh.new()
        bmesh.ops.create_cube(bm, size=1)
        for v in bm.verts:
            k = taper if v.co.y > 0 else 1
            v.co = Vector((v.co.x * w * k, v.co.y * h, v.co.z * d * k))
        if bevel:
            bmesh.ops.bevel(bm, geom=bm.edges[:], offset=bevel, segments=1, affect='EDGES', profile=.5)
        self.add(bm, colour, kind, 20, Matrix.Translation((x, y, z)) @ (rot or Matrix.Identity(4)))

    def tube(self, points, radii, colour, seg=8, kind='solid', smooth=50, caps=True):
        bm, rings = bmesh.new(), []
        points = [Vector(p) for p in points]
        for i, p in enumerate(points):
            d = (points[min(i + 1, len(points) - 1)] - points[max(i - 1, 0)]).normalized()
            side = d.cross(Vector((0, 0, 1)) if abs(d.z) < .9 else Vector((1, 0, 0))).normalized()
            up = side.cross(d)
            rings.append([bm.verts.new(p + (side * math.cos(TAU * k / seg) + up * math.sin(TAU * k / seg)) * radii[i]) for k in range(seg)])
        for a, b in zip(rings, rings[1:]):
            for k in range(seg):
                bm.faces.new((a[k], b[k], b[(k + 1) % seg], a[(k + 1) % seg]))
        if caps:
            for ring in (rings[0], rings[-1]):
                bm.faces.new(ring)
        bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:])
        self.add(bm, colour, kind, smooth)

    def cyl(self, x, y, z, r, h, colour, top=None, seg=14, axis='y', kind='solid', smooth=40):
        d = {'x': Vector((h / 2, 0, 0)), 'y': Vector((0, h / 2, 0)), 'z': Vector((0, 0, h / 2))}[axis]
        c = Vector((x, y, z))
        self.tube([c - d, c + d], [r, r if top is None else top], colour, seg, kind, smooth)

    def ball(self, x, y, z, r, colour, sub=1, squash=(1, 1, 1), kind='solid', smooth=60):
        bm = bmesh.new()
        bmesh.ops.create_icosphere(bm, subdivisions=sub, radius=r)
        self.add(bm, colour, kind, smooth, Matrix.Translation((x, y, z)) @ Matrix.Diagonal((*squash, 1)))

    def prism(self, outline, x0, x1, colour, bevel=0.0, kind='solid', smooth=25, change=None):
        """Extrude a (z, y) outline along x."""
        bm = bmesh.new()
        ends = [[bm.verts.new((x, y, z)) for z, y in outline] for x in (x0, x1)]
        for ring in ends:
            bm.faces.new(ring)
        n = len(outline)
        for k in range(n):
            bm.faces.new((ends[0][k], ends[1][k], ends[1][(k + 1) % n], ends[0][(k + 1) % n]))
        bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:])
        if bevel:
            bmesh.ops.bevel(bm, geom=bm.edges[:], offset=bevel, segments=1, affect='EDGES', profile=.5)
        if change:
            change(bm)
        self.add(bm, colour, kind, smooth)

    def crown(self, blobs, colour, voxel, faces, rough=.12, kind='leaf', smooth=35):
        """Melt a pile of balls into one leafy mass, then cut it down to a few hundred faces."""
        bm = bmesh.new()
        for x, y, z, r in blobs:
            bmesh.ops.create_icosphere(bm, subdivisions=3, radius=r, matrix=Matrix.Translation((x, y, z)))
        mesh = bpy.data.meshes.new('crown'); bm.to_mesh(mesh); bm.free()
        ob = bpy.data.objects.new('crown', mesh); bpy.context.scene.collection.objects.link(ob)
        m = ob.modifiers.new('melt', 'REMESH'); m.mode = 'VOXEL'; m.voxel_size = voxel
        bpy.context.view_layer.update()
        done = ob.evaluated_get(bpy.context.evaluated_depsgraph_get()).to_mesh()
        bm = bmesh.new(); bm.from_mesh(done); bpy.data.objects.remove(ob)
        bm.normal_update()
        for v in bm.verts:
            v.co += v.normal * rough * (noise.noise(v.co * 1.7) + .7 * noise.noise(v.co * 3.9))
        mesh = bpy.data.meshes.new('cut'); bm.to_mesh(mesh); bm.free()
        ob = bpy.data.objects.new('cut', mesh); bpy.context.scene.collection.objects.link(ob)
        m = ob.modifiers.new('cut', 'DECIMATE'); m.ratio = min(1, faces / max(1, sum(len(p.vertices) - 2 for p in mesh.polygons)))
        bpy.context.view_layer.update()
        done = ob.evaluated_get(bpy.context.evaluated_depsgraph_get()).to_mesh()
        bm = bmesh.new(); bm.from_mesh(done); bpy.data.objects.remove(ob)
        bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:])
        self.add(bm, colour, kind, smooth)

    # ---- output
    def bake(self, reach, strength=.62, rays=40, ground=True):
        """Soft shading: how much of the sky each vertex sees, within reach."""
        verts, polys = [], []
        for _, corners, _ in self.tris:
            polys.append(tuple(range(len(verts), len(verts) + 3))); verts += [p for p, _, _ in corners]
        if ground:
            polys.append(tuple(range(len(verts), len(verts) + 4))); verts += [Vector(p) for p in ((-40, -.02, -40), (-40, -.02, 40), (40, -.02, 40), (40, -.02, -40))]
        tree = BVHTree.FromPolygons(verts, polys)
        golden, seen = math.pi * (3 - math.sqrt(5)), {}
        dirs = [(math.sqrt((i + .5) / rays), i * golden) for i in range(rays)]

        def light(p, n):
            key = tuple(round(c, 3) for c in (*p, *n))
            if key not in seen:
                t = n.cross(Vector((0, 1, 0)) if abs(n.y) < .9 else Vector((1, 0, 0))).normalized(); b = n.cross(t)
                shut = 0
                for r, a in dirs:
                    d = t * r * math.cos(a) + b * r * math.sin(a) + n * math.sqrt(1 - r * r)
                    hit = tree.ray_cast(p + n * .015 + d * .01, d, reach)
                    if hit[0] is not None:
                        shut += 1 - .6 * hit[3] / reach
                seen[key] = 1 - strength * shut / rays
            return seen[key]

        def corner(p, n, corners):
            # A wall's corners sit in the darkest spots, under the eaves and against the ground. Shaded there alone,
            # the whole wall goes dark. Big faces also look a little way in.
            if max((a[0] - b[0]).length for a in corners for b in corners) < 1.8:
                return light(p, n)
            middle = sum((c[0] for c in corners), Vector()) / 3
            return .3 * light(p, n) + .7 * light(p.lerp(middle, .45), n)
        self.tris = [(kind, [(p, n, c if kind == 'lit' else shade(c, corner(p, n, corners))) for p, n, c in corners], f) for kind, corners, f in self.tris]

    def pack(self):
        size = max(abs(c) for _, corners, _ in self.tris for p, _, _ in corners for c in p) * 1.0001
        parts = {}
        for kind in ('solid', 'leaf', 'lit'):
            lookup, points, index = {}, [], []
            for k, corners, _ in self.tris:
                if k != kind:
                    continue
                for p, n, c in corners:
                    v = (*(round(a / size * 32767) for a in p), *(round(a * 127) for a in n), *(round(min(1, max(0, a)) * 255) for a in c))
                    if v not in lookup:
                        lookup[v] = len(points); points.append(v)
                    index.append(lookup[v])
            if not index:
                continue
            assert len(points) < 65536
            data = b''.join(struct.pack('<3h', *v[:3]) for v in points) + struct.pack(f'<{len(index)}H', *index) \
                + b''.join(struct.pack('<3b4B', *v[3:]) for v in points)
            parts[kind] = (len(points), len(index), base64.b64encode(data).decode())
        return size, parts


MODELS = []


def model(reach, **options):
    def wrap(make):
        m = Model(make.__name__)
        noise.seed_set(7); make(m); m.bake(reach, **options); MODELS.append(m)
        return make
    return wrap


# ---------------------------------------------------------------- trees
def fir(m, tiers, height, radius, points, leaf, trunk_seg=7, under=True, lean=.0):
    rnd = m.random
    m.tube([(0, 0, 0), (.02, height * .3, 0), (0, height * .93, 0)], [radius * .15, radius * .11, .03], rgb(0x5d4030), trunk_seg, caps=False)
    for i in range(tiers):
        t = i / (tiers - 1)
        y, r, drop = height * (.2 + .6 * t), radius * (1 - .74 * t), height * (.11 - .035 * t)
        bm, n, turn = bmesh.new(), points * 2, rnd.random() * TAU
        top = bm.verts.new((0, y + height * .215 * (1 - .2 * t), 0)); mid, out = [], []
        for k in range(n):
            a = turn + TAU * k / n + rnd.uniform(-.06, .06); tip = r * (rnd.uniform(.93, 1.08) if k % 2 == 0 else rnd.uniform(.68, .78))
            mid.append(bm.verts.new((math.cos(a) * r * .47, y + drop * .45 + rnd.uniform(-.03, .05), math.sin(a) * r * .47)))
            out.append(bm.verts.new((math.cos(a) * tip, y - drop * (.62 if k % 2 == 0 else .3) + rnd.uniform(-.05, .05), math.sin(a) * tip)))
        if under:
            hub = bm.verts.new((0, y + drop * .25, 0))
        for k in range(n):
            j = (k + 1) % n
            bm.faces.new((top, mid[j], mid[k])); bm.faces.new((mid[k], mid[j], out[j], out[k]))
            if under:
                bm.faces.new((hub, out[k], out[j]))
        m.add(bm, lambda p, q, y=y, r=r, drop=drop: leaf(p, q, math.hypot(p.x, p.z) / r, (p.y - y) / drop, t), 'leaf', 28)


def pine_green(p, n, out, _, t):
    c = mix(rgb(0x1f5136), rgb(0x5a9a4c), out * .72 + t * .25 + .22 * noise.noise(p * 1.3))
    return shade(c, .55 if n.y < -.1 else 1)


def pine_snow(p, n, out, _, t):
    green = mix(rgb(0x24594a), rgb(0x3f8064), out)
    if n.y < .12:
        return shade(green, .7)
    return mix(rgb(0xf3f9ff), green, step(.5, .86, out + .34 * noise.noise(p * 2.1)))


@model(1.6)
def pine(m):
    fir(m, 6, 8.5, 2.25, 8, pine_green)


@model(1.6, strength=.5)
def snowPine(m):
    fir(m, 6, 8.3, 2.3, 8, pine_snow)


@model(1.6)
def farPine(m):
    fir(m, 3, 5.8, 1.55, 4, lambda *a: shade(pine_green(*a), 1.1), 4, under=False)


@model(1.6, strength=.4)
def farSnowPine(m):
    fir(m, 3, 5.8, 1.55, 4, pine_snow, 4, under=False)


def leaves(low, high, base, top, scale=.8):
    def colour(p, n):
        c = mix(rgb(low), rgb(high), step(base, top, p.y) * .75 + .3 + .55 * noise.noise(p * scale))
        return shade(c, .7 if n.y < -.35 else 1)
    return colour


@model(1.5)
def broadleaf(m):
    bark = lambda p, n: mix(rgb(0x5a4132), rgb(0x86654a), .5 + noise.noise(p * 5))
    m.tube([(0, 0, 0), (.04, .5, 0), (.02, 1.7, .03), (-.05, 2.9, 0)], [.34, .22, .18, .13], bark, 8, caps=False)
    for a, r, h in ((.4, .95, 3.5), (2.6, 1.0, 3.3), (4.5, .85, 3.7)):
        m.tube([(0, 1.9, 0), (math.cos(a) * r * .55, 2.6, math.sin(a) * r * .55), (math.cos(a) * r, h, math.sin(a) * r)], [.11, .08, .04], bark, 6, caps=False)
    blobs = [(0, 4.35, 0, 1.4), (0, 5.35, .1, .98)]
    for k in range(6):
        a = TAU * k / 6 + .3; r = 1.2 + .22 * (k % 2)
        blobs.append((math.cos(a) * r, 3.72 + .5 * (k % 3) * .7, math.sin(a) * r, .93 + .13 * (k % 2)))
    m.crown(blobs, leaves(0x2f6a30, 0x8fc04a, 2.9, 5.9), .2, 560, .16)


@model(1.4)
def farRound(m):
    m.tube([(0, 0, 0), (0, 2.2, 0)], [.3, .2], rgb(0x5a4132), 4, caps=False)
    m.crown([(0, 3.5, 0, 1.6), (.9, 3.1, .4, 1.1), (-.8, 3.2, -.5, 1.15), (.1, 4.5, -.1, 1.05)], leaves(0x3f7a38, 0x8fba52, 2.1, 5.2), .35, 78, .1)


@model(1.0)
def bush(m):
    m.crown([(0, .62, 0, .78), (.75, .5, .1, .6), (-.72, .52, -.1, .62), (.3, .45, -.5, .56), (-.3, .45, .5, .56)],
            leaves(0x2e6b35, 0x86b94c, .1, 1.35, 1.4), .13, 230, .1)


@model(1.2, strength=.5)
def palm(m):
    points, radii = [], []
    for i in range(13):
        t = i / 12; points += [(.12 * math.sin(t * 2.2), 5.75 * t, 0)]; radii.append(.31 - .13 * t + (.035 if i % 2 else 0) + (.1 if i == 0 else 0))
    m.tube(points, radii, lambda p, n: mix(rgb(0x8a5f42), rgb(0xc09468), .45 + .6 * noise.noise(Vector((p.x * 3, p.y * 6, p.z * 3)))), 9, smooth=20)
    crown = Vector(points[-1])
    for k in range(4):
        m.ball(crown.x + .24 * math.cos(k * 1.6 + .4), 5.55, .24 * math.sin(k * 1.6 + .4), .15, rgb(0x6d4a2c))
    for k in range(12):
        a, up = TAU * k / 12 + m.random.uniform(-.1, .1), (.95, .5, .12)[k % 3]
        d, side, length = Vector((math.cos(a), 0, math.sin(a))), Vector((-math.sin(a), 0, math.cos(a))), 2.75 - .2 * (k % 3)
        bm, rows, segs = bmesh.new(), [], 9
        for i in range(segs + 1):
            t = i / segs; c = crown + d * length * t * (1 - .12 * t) + Vector((0, up * 1.55 * t - 2.1 * t * t * (1.15 - up * .35), 0))
            w = .5 * math.sin(math.pi * min(1, .16 + t * .86)) * (1.12 if i % 2 else .62)
            fold = Vector((0, -.42 * w, 0)); lag = d * (.16 if i % 2 else 0)
            rows.append([c + side * w + fold + lag, c, c - side * w + fold + lag])
        for flip in (0, 1):
            verts = [[bm.verts.new(p - Vector((0, .012 * flip, 0))) for p in row] for row in rows]
            for r0, r1 in zip(verts, verts[1:]):
                for j in (0, 1):
                    f = (r0[j], r0[j + 1], r1[j + 1], r1[j]); bm.faces.new(f[::-1] if flip else f)
        m.add(bm, lambda p, n: mix(rgb(0x2f7d46), rgb(0xa8c957), .2 + .28 * (p - crown).length + .3 * noise.noise(p * 2)), 'leaf', 60)


# ---------------------------------------------------------------- set pieces
@model(.9)
def wreck(m):
    """A pancaked saloon: 4.9 x 1.4 x 2.5, centred on its body shell."""
    def crumple(bm):
        bmesh.ops.subdivide_edges(bm, edges=[e for e in bm.edges if e.calc_length() > .7], cuts=2, use_grid_fill=True)
        for v in bm.verts:
            v.co += .075 * noise.noise_vector(v.co * 1.35) + .03 * noise.noise_vector(v.co * 4)

    def body(p, n):
        rust = step(.12, .42, noise.noise(p * 1.25) + .35 * noise.noise(p * 4) + .16 * (p.y < -.2))
        return mix((.92, .92, .92, 1), rgb(0x9a5630), rust)
    side = [(-2.42, -.3), (-2.42, .12), (-2.2, .3), (-1.0, .4), (1.05, .42), (2.25, .34), (2.42, .16), (2.42, -.3), (2.05, -.42), (-2.05, -.42)]
    bm = bmesh.new()
    ends = [[bm.verts.new((x, y, z)) for x, y in side] for z in (-1.2, 1.2)]
    for ring in ends:
        bm.faces.new(ring)
    for k in range(len(side)):
        j = (k + 1) % len(side); bm.faces.new((ends[0][k], ends[1][k], ends[1][j], ends[0][j]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:]); bmesh.ops.bevel(bm, geom=bm.edges[:], offset=.07, segments=1, affect='EDGES', profile=.5)
    crumple(bm); m.add(bm, body, smooth=32)
    glass = rgb(0x1c2734)
    m.box(-.05, .6, 0, 2.7, .5, 2.05, glass, .05, taper=.82)
    bm = bmesh.new(); bmesh.ops.create_cube(bm, size=1)
    for v in bm.verts:
        v.co = Vector((v.co.x * 2.45 - .05, v.co.y * .13 + .89, v.co.z * 1.92))
    bmesh.ops.bevel(bm, geom=bm.edges[:], offset=.05, segments=1, affect='EDGES', profile=.5); crumple(bm); m.add(bm, body, smooth=32)
    for x, lean in ((-1.28, .32), (.02, 0), (1.2, -.3)):
        for z in (-1, 1):
            m.box(x, .63, z * .98, .13, .5, .1, body, rot=Matrix.Rotation(-lean, 4, 'Z') @ Matrix.Rotation(z * -.14, 4, 'X'))
    for x in (-1, 1):
        m.box(x * 2.46, -.18, 0, .16, .2, 2.44, rgb(0x9aa5ab), .04, Matrix.Rotation(.05 * x, 4, 'Y'))
        for z in (-1, 1):
            m.box(x * 2.44, .08, z * .82, .09, .15, .4, rgb(0xf3e3b4) if x < 0 else rgb(0xd8483a), .02)
            m.cyl(x * 1.52, -.2, z * 1.17, .39, .28, rgb(0x24252c), seg=14, axis='z'); m.cyl(x * 1.52, -.2, z * 1.2, .2, .28, rgb(0xa9b2b6), seg=8, axis='z')
            m.cyl(x * 1.52, -.17, z * 1.13, .47, .18, rgb(0x15161c), seg=14, axis='z')
    m.box(.35, -.06, -1.245, .05, .5, .03, rgb(0x2a2320)); m.box(-.75, .12, -1.25, .24, .05, .04, rgb(0xc9ced1))


@model(.7)
def slotMachine(m):
    """2.6 wide, 4.1 tall, 2.1 deep. Tint: the cabinet."""
    cab = lambda p, n: (.86, .86, .86, 1)
    m.prism([(-.98, 0), (-.98, .95), (-1.05, 1.22), (-.62, 1.5), (-.4, 3.02), (-.66, 3.16), (-.66, 3.98), (-.3, 4.1), (1.0, 4.1), (1.0, 0)], -1.28, 1.28, cab, .05)
    gold = rgb(0xf0be58)
    for x in (-1.3, 1.3):
        m.prism([(-1.02, .02), (-1.02, .98), (-1.1, 1.24), (-.67, 1.52), (-.45, 3.0), (-.71, 3.14), (-.71, 4.02), (-.55, 4.02), (-.55, 3.2), (-.28, 3.0), (-.5, 1.5), (-.9, 1.2), (-.85, .02)], x - .045, x + .045, gold)
    tilt = Matrix.Rotation(-.144, 4, 'X')
    m.box(0, 2.27, -.55, 2.24, 1.34, .1, rgb(0x151726), .02, tilt)
    for k, tone in zip((-1, 0, 1), (0xe5344f, 0xf0a51e, 0x2f8fd8)):
        m.box(k * .7, 2.27, -.61, .6, 1.12, .08, rgb(0xfff4dc), .02, tilt, 'lit')
        for y in (-.36, 0, .36):
            c = rgb((0xe5344f, 0xf0a51e, 0x2f8fd8, 0x2fae62)[(k + 1 + round(y / .36)) % 4])
            m.box(k * .7, 2.27 + y * .99, -.665 + y * .144, .2, .2, .03, c, 0, tilt @ Matrix.Rotation(math.pi / 4 * (k != 0), 4, 'Z'), 'lit')
    m.box(0, 2.27, -.69, 2.2, .035, .02, rgb(0xff4a5e), 0, tilt, 'lit')
    m.box(0, 3.58, -.7, 2.2, .62, .07, rgb(0xffd257), .02, kind='lit')
    for k in range(-2, 3):
        m.box(k * .4, 3.58, -.745, .22, .22, .03, rgb(0xd52c52), 0, Matrix.Rotation(math.pi / 4, 4, 'Z'), 'lit')
    for k in range(7):
        m.ball(-1.08 + .36 * k, 4.02, -.62, .07, rgb(0xfff0b8) if k % 2 else rgb(0xff8f5c), 1, kind='lit')
    deck = Matrix.Rotation(-.99, 4, 'X')
    for k in range(5):
        m.cyl(-.72 + .36 * k, 1.42, -.88, .1, .08, rgb((0xff5a6e, 0xffd257, 0x5ad1ff, 0xffd257, 0x7be37f)[k]), seg=10, kind='lit')
    m.box(0, .72, -1.03, 1.5, .5, .08, rgb(0x20243a), .03); m.box(0, .5, -1.13, 1.6, .1, .22, gold, .03); m.box(0, .12, -.98, 2.5, .2, .1, rgb(0x20243a))
    m.cyl(1.42, 1.95, -.2, .12, .2, gold, seg=10, axis='x'); m.tube([(1.5, 1.95, -.2), (1.56, 2.45, -.3), (1.56, 2.85, -.42)], [.045, .04, .035], rgb(0xd7dde2), 7); m.ball(1.56, 2.93, -.44, .14, rgb(0xe5344f), 2)


@model(.6)
def filmLight(m):
    """A fresnel lamp, pointing along -z, hung from its yoke at the origin."""
    dark, steel = rgb(0x343a48), rgb(0x8d98a5)
    m.cyl(0, 0, .02, .43, .74, dark, .4, 16, 'z'); m.cyl(0, 0, .44, .3, .16, rgb(0x262b37), .2, 12, 'z')
    for z in (-.18, 0, .18, .32):
        m.cyl(0, 0, z, .465, .045, rgb(0x49515f), seg=16, axis='z')
    m.cyl(0, 0, -.36, .47, .07, steel, seg=16, axis='z'); m.cyl(0, 0, -.405, .38, .03, rgb(0xfff2cd), seg=16, axis='z', kind='lit'); m.cyl(0, 0, -.42, .2, .03, rgb(0xffffff), seg=12, axis='z', kind='lit')
    for k in range(4):
        turn = Matrix.Rotation(k * math.pi / 2, 4, 'Z')
        m.box(0, 0, 0, .8 if k % 2 else .66, .5, .03, rgb(0x232732), rot=turn @ Matrix.Translation((0, .6, -.55)) @ Matrix.Rotation(-1.02 + .1 * (k % 2), 4, 'X'))
    m.tube([(-.54, .02, 0), (-.54, -.4, 0), (-.3, -.62, 0), (.3, -.62, 0), (.54, -.4, 0), (.54, .02, 0)], [.045] * 6, steel, 6)
    for x in (-.52, .52):
        m.cyl(x, 0, 0, .11, .1, rgb(0xd8483a), seg=10, axis='x')
    m.cyl(0, -.7, 0, .11, .22, steel, seg=10)


@model(.9)
def parasol(m):
    """5 m tall, 1.9 m radius. Tint: alternate panels."""
    m.cyl(0, .09, 0, .42, .18, rgb(0xcfc7b8), .34, 14); m.cyl(0, 2.6, 0, .065, 5, rgb(0xefe6d2), seg=8)
    n, cream = 12, rgb(0xfff3da)
    for k in range(n):
        a, b = TAU * k / n, TAU * (k + 1) / n; mid = (a + b) / 2; c = WHITE if k % 2 else cream
        at = lambda q, r, y: (math.cos(q) * r, y, math.sin(q) * r)
        bm = bmesh.new()
        ring = lambda pts: [bm.verts.new(p) for p in pts]
        top, r1, r2 = ring([at(mid, .02, 5.05)]), ring([at(a, .95, 4.72), at(b, .95, 4.72)]), ring([at(a, 1.88, 4.12), at(mid, 1.84, 4.08), at(b, 1.88, 4.12)])
        hem = ring([at(a, 1.9, 3.93), at(a + (b - a) * .25, 1.88, 3.8), at(mid, 1.87, 3.75), at(a + (b - a) * .75, 1.88, 3.8), at(b, 1.9, 3.93)])
        for f in ((top[0], r1[1], r1[0]), (r1[0], r1[1], r2[1]), (r1[0], r2[1], r2[0]), (r1[1], r2[2], r2[1]), (r2[0], r2[1], hem[2], hem[1], hem[0]), (r2[1], r2[2], hem[4], hem[3], hem[2])):
            bm.faces.new(f)
        inside = bmesh.new()
        for f in bm.faces:
            inside.faces.new([inside.verts.new((v.co.x * .985, v.co.y - .03, v.co.z * .985)) for v in reversed(f.verts)])
        m.add(bm, c, smooth=24); m.add(inside, shade(c, .62), smooth=10)
        m.tube([at(a, .1, 4.86), at(a, 1.8, 4.06)], [.018, .018], rgb(0x9a8a72), 3, caps=False)
    m.ball(0, 5.12, 0, .11, rgb(0xf0be58), 1)


def window(m, x, y, z, w, h, frame, glass=0x35556b, shutters=None, sill=True, lit=False):
    m.box(x, y, z, w, h, .06, rgb(0xffcf7a if lit else glass), kind='lit' if lit else 'solid')
    t = .09
    for s in (-1, 1):
        m.box(x + s * (w / 2), y, z - .05, t, h + t, .1, frame); m.box(x, y + s * (h / 2), z - .05, w + t, t, .1, frame)
        if shutters:
            m.box(x + s * (w / 2 + w * .24), y, z - .035, w * .36, h + .06, .07, shutters, .012)
            for k in range(4):
                m.box(x + s * (w / 2 + w * .24), y + h * (k - 1.5) * .22, z - .08, w * .26, .035, .03, shade(shutters, .72))
    m.box(x, y, z - .045, .05, h, .05, frame); m.box(x, y, z - .045, w, .05, .05, frame)
    if sill:
        m.box(x, y - h / 2 - .08, z - .1, w + .26, .08, .24, frame, .015)


def roof(m, x0, x1, z0, z1, y, rise, rows, colour, thick=.1):
    """Two slopes of overlapping tile rows, ridge along x."""
    half, zc = (z1 - z0) / 2, (z0 + z1) / 2
    slope = math.atan2(rise, half); run = math.hypot(rise, half) / rows
    for s in (-1, 1):
        for k in range(rows):
            t = (k + .5) / rows; c = lambda p, n, k=k: shade(colour, .9 + .16 * noise.noise(Vector((round(p.x * 1.6) * 3.7, k * 2.3, s))) + .03 * (k % 2))
            tiles = max(2, round((x1 - x0) / 1.05))
            for i in range(tiles):
                w = (x1 - x0) / tiles
                m.box(x0 + w * (i + .5), y + rise * t + .05, zc + s * half * (1 - t), w - .012, thick, run * 1.16, c, rot=Matrix.Rotation(s * (slope + .07) , 4, 'X'))
    m.tube([(x0 - .04, y + rise + .1, zc), (x1 + .04, y + rise + .1, zc)], [.13, .13], shade(colour, .82), 6)
    for x in (x0 + .16, x1 - .16):
        bm = bmesh.new(); a = [bm.verts.new(p) for p in ((x, y - .02, z0 + .12), (x, y - .02, z1 - .12), (x, y + rise, zc))]; b = [bm.verts.new(v.co + Vector((.03 if x > 0 else -.03, 0, 0))) for v in a]
        bm.faces.new(a); bm.faces.new(b)
        for k in range(3):
            bm.faces.new((a[k], a[(k + 1) % 3], b[(k + 1) % 3], b[k]))
        bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:]); m.add(bm, (.92, .92, .92, 1))


@model(1.3)
def bungalow(m):
    """A stucco unit: 6.38 wide, walls 4.24 high and 3 deep, front wall at z = -1.5. Tint: the walls."""
    cream, tile, teal = rgb(0xfff4dd), rgb(0xc8623f), rgb(0x2f8a8a)
    m.box(0, 2.12, 0, 6.36, 4.24, 3, lambda p, n: shade((.95, .95, .95, 1), 1 + .07 * noise.noise(p * .9)))
    m.box(0, .17, -.03, 6.38, .34, 3.02, rgb(0xb98f70), .02)
    roof(m, -3.32, 3.32, -2.2, 2.0, 4.2, 1.15, 4, tile)
    m.box(0, 4.16, -2.08, 6.6, .16, .12, cream)
    for x in (-1.95, 1.95):
        window(m, x, 2.5, -1.53, 1.25, 1.5, cream, shutters=teal)
        m.box(x, 1.52, -1.74, 1.5, .24, .34, rgb(0x9b5a3a), .02)
        for k in range(5):
            m.ball(x - .56 + .28 * k, 1.72, -1.74, .16, rgb((0xef5d72, 0xffc94f, 0xf489a4, 0xffffff, 0xef5d72)[k]), 1)
            m.ball(x - .5 + .26 * k, 1.63, -1.8, .13, rgb(0x4c9440), 1)
    m.box(0, 1.35, -1.54, 1.16, 2.5, .1, cream, .02); m.box(0, 1.3, -1.6, .94, 2.34, .08, teal, .02)
    for y in (.75, 1.75):
        m.box(0, y, -1.65, .66, .72, .03, shade(teal, 1.25), .01)
    m.ball(.34, 1.25, -1.68, .06, rgb(0xf0be58), 1)
    m.box(0, 2.98, -1.94, 1.9, .1, .95, WHITE, .02, Matrix.Rotation(-.3, 4, 'X'))
    for k in range(-2, 3):
        m.box(k * .38, 3.0, -1.95, .19, .1, .96, cream, 0, Matrix.Rotation(-.3, 4, 'X'))
    m.box(.82, 2.35, -1.6, .16, .3, .16, rgb(0xffdc96), .02, kind='lit'); m.box(0, .1, -1.95, 1.7, .2, .9, rgb(0xd7b48c), .03)


@model(1.6)
def house(m):
    """A clapboard house: 12 wide, walls 5.66 high and 5 deep, front wall at z = -2.5. Tint: the siding."""
    trim, rows = rgb(0xfff6e4), 15
    m.box(0, 2.83, .03, 11.9, 5.66, 4.9, (.8, .8, .8, 1))
    for k in range(rows):
        y = .35 + (k + .5) * 5.3 / rows
        m.box(0, y, -2.45, 11.94, .33, .06, (.97, .97, .97, 1), rot=Matrix.Rotation(-.14, 4, 'X'))
        for x in (-1, 1):
            m.box(x * 5.95, y, 0, .06, .33, 4.9, (.97, .97, .97, 1), rot=Matrix.Rotation(x * -.14, 4, 'Z'))
    m.box(0, .18, 0, 12.06, .36, 5.06, rgb(0x9a8f86), .02)
    for x in (-5.95, 5.95):
        m.box(x, 2.9, -2.47, .24, 5.5, .2, trim)
    roof(m, -6.4, 6.4, -3.1, 3.1, 5.6, 2.1, 5, rgb(0x6a5a5c), .12)
    m.box(0, 5.55, -2.98, 12.8, .2, .14, trim)
    for x in (-4, 0, 4):
        window(m, x, 4.25, -2.5, 1.35, 1.5, trim, shutters=rgb(0x3f6d86))
    for x in (-4, 4):
        window(m, x, 1.75, -2.5, 1.7, 1.5, trim, lit=x > 0)
    m.box(0, 1.35, -2.52, 1.5, 2.6, .1, trim, .02); m.box(0, 1.3, -2.58, 1.2, 2.4, .08, rgb(0xc9473f), .02); m.box(0, 1.85, -2.64, .7, .8, .03, rgb(0x35556b)); m.ball(.45, 1.2, -2.68, .07, rgb(0xf0be58), 1)
    m.box(0, 2.95, -3.2, 3.2, .14, 1.5, rgb(0x6a5a5c), .03, Matrix.Rotation(-.16, 4, 'X'))
    for x in (-1.4, 1.4):
        m.box(x, 1.45, -3.75, .16, 2.9, .16, trim, .02)
    for k in range(3):
        m.box(0, .09 + .16 * k, -3.35 + .16 * k, 2.6 - .1 * k, .18, 1.3 - .3 * k, rgb(0xb7a48c), .02)
    m.box(3.6, 7.4, .9, .95, 2.4, .95, lambda p, n: mix(rgb(0x9a4b3a), rgb(0xb9674f), .5 + noise.noise(p * 5)), .02); m.box(3.6, 8.62, .9, 1.15, .18, 1.15, rgb(0x6b3a30), .02)


@model(1.2)
def falseFront(m):
    """A western set wall: 6.47 wide, 5.3 high, .3 deep, no back. Tint: the planks."""
    trim, n = rgb(0xf2d39a), 16
    for k in range(n):
        x = -3.235 + 6.47 * (k + .5) / n; top = 5.2 + (.75 if 4 <= k < 12 else .34 if 2 <= k < 14 else 0)
        m.box(x, top / 2, 0, 6.47 / n - .02, top, .22, shade((.96, .96, .96, 1), .86 + .22 * m.random.random()))
    for x0, x1, y in ((-3.3, -2.4, 5.24), (2.4, 3.3, 5.24), (-2.5, -1.6, 5.58), (1.6, 2.5, 5.58), (-1.75, 1.75, 5.99)):
        m.box((x0 + x1) / 2, y, -.04, x1 - x0, .14, .42, trim, .02)
    m.box(0, 5.2, -.15, 2.9, .72, .08, rgb(0x4a2a20), .02); m.box(0, 5.2, -.2, 2.66, .5, .03, trim)
    m.box(0, 4.55, -.12, 6.5, .1, .06, trim)
    for x in (-2.1, 2.1):
        window(m, x, 2.05, -.13, 1.3, 1.5, trim, 0x3d5a70, lit=x < 0)
        window(m, x, 4.0, -.13, .8, .74, trim, 0x3d5a70, sill=False)
    m.box(0, 1.32, -.14, 1.6, 2.64, .06, rgb(0x2a1a18)); m.box(0, 2.7, -.17, 1.8, .14, .12, trim)
    for s in (-1, 1):
        m.box(s * .84, 1.35, -.17, .13, 2.7, .12, trim); m.box(s * .39, 1.3, -.24, .72, 1.25, .06, rgb(0x9a5a34), .015, Matrix.Rotation(s * .24, 4, 'Y'))
        for k in range(5):
            m.box(s * .39, .85 + .22 * k, -.29, .5, .05, .03, rgb(0x6d3c24), rot=Matrix.Rotation(s * .24, 4, 'Y'))
    for k in range(9):
        m.box(-2.96 + .74 * k, 3.24, -.68, .72, .07, 1.2, shade(rgb(0xb7774a), .85 + .25 * m.random.random()), rot=Matrix.Rotation(-.2, 4, 'X'))
    for x in (-3.1, -1.1, 1.1, 3.1):
        m.box(x, 1.5, -1.18, .13, 3.0, .13, rgb(0x7a4a30), .02); m.box(x, 2.82, -.98, .07, .5, .07, rgb(0x7a4a30), rot=Matrix.Rotation(.8, 4, 'X'))
    m.box(0, .07, -.68, 6.4, .14, 1.15, rgb(0x8a5a3a), .02)


@model(1.8)
def windmill(m):
    """The putt windmill. Fits its colliders: legs 2 wide at x = +-3.25, 5.8 high, a beam from 4.45 to 6.55, 3 deep."""
    plaster, timber = rgb(0xfff2d8), rgb(0x7d4d33)
    wash = lambda p, n: mix(plaster, rgb(0xe3c9a0), .35 + .5 * noise.noise(p * .8))
    for s in (-1, 1):
        m.box(s * 3.25, 2.9, 0, 1.94, 5.8, 2.94, wash)
        for y in range(5):
            for z in (-1.47, 1.47):
                for k in range(2 + y % 2):
                    w = 2.02 / (2 + y % 2); m.box(s * 3.25 - 1.01 + w * (k + .5), .16 + .31 * y, z, w - .035, .28, .1, shade(rgb(0xb9ab9c), .84 + .3 * m.random.random()))
            for x in (-1, 1):
                for k in range(3):
                    m.box(s * 3.25 + x * .985, .16 + .31 * y, -1 + k + (y % 2) * .3 - .15, .08, .28, .94, shade(rgb(0xb9ab9c), .84 + .3 * m.random.random()))
        for x in (-.94, .94):
            m.box(s * 3.25 + x, 3.6, -1.49, .16, 4.2, .07, timber)
        for y in (1.72, 4.3):
            m.box(s * 3.25, y, -1.49, 2.02, .17, .07, timber)
        m.box(s * 3.25, 5.0, -1.49, .13, 1.75, .06, timber, rot=Matrix.Rotation(s * .95, 4, 'Z'))
        window(m, s * 3.25, 3.0, -1.5, .92, 1.15, rgb(0x7d4d33), shutters=rgb(0xd5463f), lit=True)
        m.box(s * 3.25, 2.18, -1.62, 1.1, .2, .24, rgb(0x9b5a3a), .02)
        for k in range(4):
            m.ball(s * 3.25 - .4 + .27 * k, 2.36, -1.62, .14, rgb((0xef5d72, 0xffffff, 0xffc94f, 0xf489a4)[k]), 1)
    m.box(0, 5.5, 0, 8.44, 2.05, 2.94, wash)
    for k in range(9):
        a = math.pi * (k + .5) / 9
        m.box(math.cos(a) * 2.16, 4.4 + math.sin(a) * .42, -1.49, .16, .74, .08, timber, rot=Matrix.Rotation(a - math.pi / 2, 4, 'Z')) if .25 < a < 2.9 else None
    for y in (4.56, 6.42):
        m.box(0, y, -1.5, 8.5, .19, .09, timber)
    for x in (-4.14, -2.2, 2.2, 4.14):
        m.box(x, 5.5, -1.5, .17, 1.9, .08, timber)
    for x, a in ((-3.17, .84), (3.17, -.84)):
        m.box(x, 5.5, -1.5, .13, 2.35, .06, timber, rot=Matrix.Rotation(a, 4, 'Z'))
    m.cyl(0, 4.62, -1.66, .52, .42, rgb(0x6b4230), seg=14, axis='z')
    rows, seg = 6, 16
    for k in range(rows):
        t0, t1 = k / rows, (k + 1) / rows; r0, r1 = 5.15 * (1 - t0) ** .92 + .16, 5.15 * (1 - t1) ** .92 + .1; y0, y1 = 6.5 + 3.05 * t0, 6.5 + 3.05 * t1
        bm = bmesh.new(); up, low, hem = [], [], []
        for j in range(seg * 2):
            a = TAU * (j + (k % 2)) / (seg * 2)
            up.append(bm.verts.new((math.cos(a) * r1, y1 + .1, math.sin(a) * r1))); q = 1.02 if j % 2 else .975
            low.append(bm.verts.new((math.cos(a) * r0 * q, y0 + (0 if j % 2 else .07), math.sin(a) * r0 * q))); hem.append(bm.verts.new((math.cos(a) * r0 * .93, y0 + .1, math.sin(a) * r0 * .93)))
        for j in range(seg * 2):
            i = (j + 1) % (seg * 2); bm.faces.new((up[j], up[i], low[i], low[j])); bm.faces.new((low[j], low[i], hem[i], hem[j]))
        m.add(bm, lambda p, n, k=k: shade(rgb(0xd8473c), (.82 + .3 * abs(noise.noise(Vector((round(math.atan2(p.z, p.x) * 3.2) * 1.7, k * 3.1, 0))))) * (1.06 if k % 2 else .94)), smooth=20)
    bm = bmesh.new(); bmesh.ops.create_circle(bm, cap_ends=True, segments=20, radius=4.9, matrix=Matrix.Translation((0, 6.56, 0)) @ Matrix.Rotation(math.pi / 2, 4, 'X')); m.add(bm, rgb(0x8a5a3c))
    m.cyl(0, 9.62, 0, .1, .5, rgb(0xf0be58), .04, 8); m.ball(0, 9.92, 0, .17, rgb(0xf0be58), 1)


total, lines = 0, []
for m in MODELS:
    size, parts = m.pack()
    lines.append(f'  {m.name}: {{ size: {size:.5f}, ' + ', '.join(f"{k}: [{v}, {i}, '{d}']" for k, (v, i, d) in parts.items()) + ' },')
    total += sum(len(d) for _, _, d in parts.values())
    print(f"{m.name:12} {sum(i for _, i, _ in parts.values()) // 3:5} triangles  {sum(v for v, _, _ in parts.values()):5} vertices  {sum(len(d) for _, _, d in parts.values()) // 1024:4} KB")
OUT.write_text('// Generated by tools/scenery/build.py. Do not edit by hand.\n'
               '// Each part is [vertices, indices, base64 of int16 positions, uint16 indices, int8 normals with uint8 rgb and tint].\n'
               'export const sceneryData = {\n' + '\n'.join(lines) + '\n};\n')
print('total', total // 1024, 'KB')
