"""Builds every Blender-made asset. Run: Blender --background --python blender/create_scene.py

Writes to assets/: apple.glb (apple, stem, splash shapes), baked apple and stem textures,
and apple_wire.bin (the apple's quad grid for the viewport side).
"""
import bpy, bmesh, math, os, random
import numpy as np
from mathutils import Vector

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
ASSETS = os.path.join(ROOT, 'assets')
BAKE_SIZE = 2048
random.seed(2013)
bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
scene.render.engine = 'CYCLES'
scene.cycles.device = 'CPU'
scene.cycles.samples = 8
scene.world = bpy.data.worlds.new('Studio')
scene.world.use_nodes = True
scene.world.node_tree.nodes['Background'].inputs[0].default_value = (0, 0, 0, 1)


def link_object(obj):
    bpy.context.collection.objects.link(obj)
    return obj


# ---------------------------------------------------------------- apple
def apple_point(t, a):
    r = 1.17 * math.sin(t) * (1 + .028 * math.cos(5 * a) * math.sin(t) ** 2) * (1 + .10 * math.cos(t))
    z = 1.21 * math.cos(t) - .30 * math.exp(-(t / .24) ** 2) + .15 * math.exp(-((t - math.pi) / .26) ** 2)
    return r * math.cos(a), r * math.sin(a), z


def build_apple(nu=160, nv=110):
    verts, faces, uvs = [], [], []
    for j in range(nv + 1):
        for i in range(nu + 1):
            verts.append(apple_point(math.pi * j / nv, 2 * math.pi * i / nu))
    w = nu + 1
    for j in range(nv):
        for i in range(nu):
            faces.append((j * w + i, (j + 1) * w + i, (j + 1) * w + i + 1, j * w + i + 1))
            uvs.append([(i / nu, 1 - j / nv), (i / nu, 1 - (j + 1) / nv), ((i + 1) / nu, 1 - (j + 1) / nv), ((i + 1) / nu, 1 - j / nv)])
    mesh = bpy.data.meshes.new('Apple surface')
    mesh.from_pydata(verts, [], faces)
    mesh.update()
    uv = mesh.uv_layers.new(name='UVMap')
    for poly, face_uvs in zip(mesh.polygons, uvs):
        for loop, value in zip(poly.loop_indices, face_uvs):
            uv.data[loop].uv = value
    mesh.polygons.foreach_set('use_smooth', [True] * len(mesh.polygons))
    mesh.update()
    return link_object(bpy.data.objects.new('Apple', mesh))


def build_stem(segments=120, around=20):
    # The reference's long green stalk: a tapered, slightly flattened ribbon.
    curve = [Vector((0, 0, .72)), Vector((.26, .0, 1.5)), Vector((1.05, .02, 2.55)), Vector((2.35, .04, 3.38)), Vector((3.3, .05, 3.72))]

    def along(u):
        x = u * (len(curve) - 1)
        i = min(int(x), len(curve) - 2)
        f = x - i
        p0, p1, p2, p3 = curve[max(i - 1, 0)], curve[i], curve[i + 1], curve[min(i + 2, len(curve) - 1)]
        return .5 * (2 * p1 + (p2 - p0) * f + (2 * p0 - 5 * p1 + 4 * p2 - p3) * f * f + (3 * p1 - p0 - 3 * p2 + p3) * f ** 3)

    verts, faces, uvs = [], [], []
    for j in range(segments + 1):
        u = j / segments
        p = along(u)
        tangent = (along(min(u + .002, 1)) - along(max(u - .002, 0))).normalized()
        side = Vector((0, 1, 0))
        normal = tangent.cross(side).normalized()
        width = .165 * (1 - u) ** .72 * (.55 + .45 * math.sin(min(u * 7, math.pi / 2))) + .012
        depth = width * (.52 + .3 * (1 - u))
        for k in range(around + 1):
            a = 2 * math.pi * k / around
            verts.append(tuple(p + side * (math.cos(a) * width) + normal * (math.sin(a) * depth)))
    w = around + 1
    for j in range(segments):
        for k in range(around):
            faces.append((j * w + k, j * w + k + 1, (j + 1) * w + k + 1, (j + 1) * w + k))
            uvs.append([(k / around, j / segments), ((k + 1) / around, j / segments), ((k + 1) / around, (j + 1) / segments), (k / around, (j + 1) / segments)])
    mesh = bpy.data.meshes.new('Stem surface')
    mesh.from_pydata(verts, [], faces)
    mesh.update()
    uv = mesh.uv_layers.new(name='UVMap')
    for poly, face_uvs in zip(mesh.polygons, uvs):
        for loop, value in zip(poly.loop_indices, face_uvs):
            uv.data[loop].uv = value
    mesh.polygons.foreach_set('use_smooth', [True] * len(mesh.polygons))
    mesh.update()
    return link_object(bpy.data.objects.new('Stem', mesh))


def add_nodes(tree, *kinds):
    return [tree.nodes.new(kind) for kind in kinds]


def apple_channels(mat):
    """Node graph for the skin; returns the sockets for base color, roughness and height."""
    tree, link = mat.node_tree, mat.node_tree.links.new
    coord = tree.nodes.new('ShaderNodeTexCoord')
    # Streaks run pole to pole: squash noise coordinates along the fruit's axis.
    streak_map = tree.nodes.new('ShaderNodeMapping')
    streak_map.inputs['Scale'].default_value = (11, 11, .55)
    link(coord.outputs['Object'], streak_map.inputs['Vector'])
    streak, patch, fine = add_nodes(tree, 'ShaderNodeTexNoise', 'ShaderNodeTexNoise', 'ShaderNodeTexNoise')
    streak.inputs['Scale'].default_value = 1
    streak.inputs['Detail'].default_value = 4
    link(streak_map.outputs[0], streak.inputs['Vector'])
    patch.inputs['Scale'].default_value = 1.35
    patch.inputs['Detail'].default_value = 5
    link(coord.outputs['Object'], patch.inputs['Vector'])
    fine.inputs['Scale'].default_value = 90
    fine.inputs['Detail'].default_value = 6
    link(coord.outputs['Object'], fine.inputs['Vector'])
    ramp = tree.nodes.new('ShaderNodeValToRGB')
    r = ramp.color_ramp
    r.elements[0].position, r.elements[0].color = .26, (.2, .006, .016, 1)
    r.elements[1].position, r.elements[1].color = .76, (.42, .024, .032, 1)
    mid = r.elements.new(.52)
    mid.color = (.3, .012, .022, 1)
    link(streak.outputs[0], ramp.inputs['Fac'])
    # Yellow-green breaks through near the stem well and on one sun-shaded cheek.
    sep = tree.nodes.new('ShaderNodeSeparateXYZ')
    link(coord.outputs['Object'], sep.inputs[0])
    axis = tree.nodes.new('ShaderNodeCombineXYZ')
    link(sep.outputs['X'], axis.inputs['X'])
    link(sep.outputs['Y'], axis.inputs['Y'])
    radial = tree.nodes.new('ShaderNodeVectorMath')
    radial.operation = 'LENGTH'
    link(axis.outputs[0], radial.inputs[0])
    near_axis = tree.nodes.new('ShaderNodeMapRange')
    near_axis.inputs['From Min'].default_value, near_axis.inputs['From Max'].default_value = .46, .12
    link(radial.outputs['Value'], near_axis.inputs['Value'])
    upper = tree.nodes.new('ShaderNodeMapRange')
    upper.inputs['From Min'].default_value, upper.inputs['From Max'].default_value = .2, .6
    link(sep.outputs['Z'], upper.inputs['Value'])
    well = tree.nodes.new('ShaderNodeMath')
    well.operation = 'MULTIPLY'
    link(near_axis.outputs[0], well.inputs[0])
    link(upper.outputs[0], well.inputs[1])
    cheek = tree.nodes.new('ShaderNodeMapRange')
    cheek.inputs['From Min'].default_value, cheek.inputs['From Max'].default_value = .57, .72
    link(patch.outputs[0], cheek.inputs['Value'])
    multiply = tree.nodes.new('ShaderNodeMath')
    multiply.operation = 'MAXIMUM'
    link(well.outputs[0], multiply.inputs[0])
    cheek_weak = tree.nodes.new('ShaderNodeMath')
    cheek_weak.operation = 'MULTIPLY'
    cheek_weak.inputs[1].default_value = .24
    link(cheek.outputs[0], cheek_weak.inputs[0])
    link(cheek_weak.outputs[0], multiply.inputs[1])
    streak_gate = tree.nodes.new('ShaderNodeMath')
    streak_gate.operation = 'MULTIPLY'
    link(multiply.outputs[0], streak_gate.inputs[0])
    gate = tree.nodes.new('ShaderNodeMapRange')
    gate.inputs['From Min'].default_value, gate.inputs['From Max'].default_value = .3, .62
    link(streak.outputs[0], gate.inputs['Value'])
    link(gate.outputs[0], streak_gate.inputs[1])
    blush = tree.nodes.new('ShaderNodeMix')
    blush.data_type = 'RGBA'
    blush.inputs['B'].default_value = (.56, .34, .045, 1)
    link(streak_gate.outputs[0], blush.inputs['Factor'])
    link(ramp.outputs[0], blush.inputs['A'])
    # Lenticels: tiny pale pores scattered over the skin.
    pores = tree.nodes.new('ShaderNodeTexVoronoi')
    pores.inputs['Scale'].default_value = 22
    link(coord.outputs['Object'], pores.inputs['Vector'])
    pore_mask = tree.nodes.new('ShaderNodeMapRange')
    pore_mask.inputs['From Min'].default_value, pore_mask.inputs['From Max'].default_value = .04, .012
    link(pores.outputs['Distance'], pore_mask.inputs['Value'])
    lenticel = tree.nodes.new('ShaderNodeMix')
    lenticel.data_type = 'RGBA'
    lenticel.inputs['B'].default_value = (.5, .3, .16, 1)
    link(pore_mask.outputs[0], lenticel.inputs['Factor'])
    link(blush.outputs['Result'], lenticel.inputs['A'])
    # Water beads clinging to the wet skin: Voronoi cells become small domes.
    beads = tree.nodes.new('ShaderNodeTexVoronoi')
    beads.inputs['Scale'].default_value = 7.5
    beads.inputs['Randomness'].default_value = 1
    link(coord.outputs['Object'], beads.inputs['Vector'])
    bead_noise = tree.nodes.new('ShaderNodeMapRange')
    bead_noise.inputs['From Min'].default_value, bead_noise.inputs['From Max'].default_value = .2, 0
    link(beads.outputs['Distance'], bead_noise.inputs['Value'])
    bead_power = tree.nodes.new('ShaderNodeMath')
    bead_power.operation = 'POWER'
    bead_power.inputs[1].default_value = .55
    link(bead_noise.outputs[0], bead_power.inputs[0])
    keep = tree.nodes.new('ShaderNodeMapRange')
    keep.inputs['From Min'].default_value, keep.inputs['From Max'].default_value = .58, .7
    link(beads.outputs['Color'], keep.inputs['Value'])
    bead_height = tree.nodes.new('ShaderNodeMath')
    bead_height.operation = 'MULTIPLY'
    link(bead_power.outputs[0], bead_height.inputs[0])
    link(keep.outputs[0], bead_height.inputs[1])
    # Height: broad waviness, fine skin grain and beads on top.
    grain = tree.nodes.new('ShaderNodeMath')
    grain.operation = 'MULTIPLY'
    grain.inputs[1].default_value = .0018
    link(fine.outputs[0], grain.inputs[0])
    bead_scaled = tree.nodes.new('ShaderNodeMath')
    bead_scaled.operation = 'MULTIPLY'
    bead_scaled.inputs[1].default_value = .1
    link(bead_height.outputs[0], bead_scaled.inputs[0])
    height = tree.nodes.new('ShaderNodeMath')
    height.operation = 'ADD'
    link(grain.outputs[0], height.inputs[0])
    link(bead_scaled.outputs[0], height.inputs[1])
    # Roughness: waxy, polished where beaded, a little duller around pores.
    rough = tree.nodes.new('ShaderNodeMapRange')
    rough.inputs['From Min'].default_value, rough.inputs['From Max'].default_value = .2, .8
    rough.inputs['To Min'].default_value, rough.inputs['To Max'].default_value = .16, .27
    link(fine.outputs[0], rough.inputs['Value'])
    rough_mix = tree.nodes.new('ShaderNodeMix')
    rough_mix.data_type = 'FLOAT'
    rough_mix.inputs['B'].default_value = .035
    link(bead_height.outputs[0], rough_mix.inputs['Factor'])
    link(rough.outputs[0], rough_mix.inputs['A'])
    return lenticel.outputs['Result'], rough_mix.outputs['Result'], height.outputs[0]


def stem_channels(mat):
    tree, link = mat.node_tree, mat.node_tree.links.new
    coord = tree.nodes.new('ShaderNodeTexCoord')
    fibers = tree.nodes.new('ShaderNodeTexNoise')
    fibers.inputs['Scale'].default_value = 1
    fibers.inputs['Detail'].default_value = 8
    mapping = tree.nodes.new('ShaderNodeMapping')
    mapping.inputs['Scale'].default_value = (60, 3, 1)
    link(coord.outputs['UV'], mapping.inputs['Vector'])
    link(mapping.outputs[0], fibers.inputs['Vector'])
    ramp = tree.nodes.new('ShaderNodeValToRGB')
    r = ramp.color_ramp
    r.elements[0].position, r.elements[0].color = .32, (.045, .105, .012, 1)
    r.elements[1].position, r.elements[1].color = .7, (.23, .38, .04, 1)
    link(fibers.outputs[0], ramp.inputs['Fac'])
    sep = tree.nodes.new('ShaderNodeSeparateXYZ')
    link(coord.outputs['UV'], sep.inputs[0])
    base = tree.nodes.new('ShaderNodeMapRange')
    base.inputs['From Min'].default_value, base.inputs['From Max'].default_value = .16, .02
    link(sep.outputs['Y'], base.inputs['Value'])
    woody = tree.nodes.new('ShaderNodeMix')
    woody.data_type = 'RGBA'
    woody.inputs['B'].default_value = (.15, .075, .025, 1)
    link(base.outputs[0], woody.inputs['Factor'])
    link(ramp.outputs[0], woody.inputs['A'])
    rough = tree.nodes.new('ShaderNodeMapRange')
    rough.inputs['To Min'].default_value, rough.inputs['To Max'].default_value = .26, .5
    link(fibers.outputs[0], rough.inputs['Value'])
    height = tree.nodes.new('ShaderNodeMath')
    height.operation = 'MULTIPLY'
    height.inputs[1].default_value = .025
    link(fibers.outputs[0], height.inputs[0])
    return woody.outputs['Result'], rough.outputs[0], height.outputs[0]


def bake_maps(obj, channels, prefix, size):
    """Bakes base color, roughness and a tangent-space normal map from the procedural graph."""
    mat = bpy.data.materials.new(prefix)
    mat.use_nodes = True
    obj.data.materials.append(mat)
    tree, link = mat.node_tree, mat.node_tree.links.new
    principled = tree.nodes['Principled BSDF']
    output = tree.nodes['Material Output']
    color, rough, height = channels(mat)
    bump = tree.nodes.new('ShaderNodeBump')
    bump.inputs['Distance'].default_value = .35
    link(height, bump.inputs['Height'])
    link(bump.outputs[0], principled.inputs['Normal'])
    emission = tree.nodes.new('ShaderNodeEmission')
    target = tree.nodes.new('ShaderNodeTexImage')
    tree.nodes.active = target
    bpy.ops.object.select_all(action='DESELECT')
    obj.select_set(True)
    bpy.context.view_layer.objects.active = obj
    scene.cycles.samples = 4
    scene.render.bake.margin = 8

    def bake(name, kind, colorspace, source=None):
        image = bpy.data.images.new(f'{prefix}_{name}', size, size, float_buffer=False)
        image.colorspace_settings.name = colorspace
        target.image = image
        tree.nodes.active = target
        if source is not None:
            link(source, emission.inputs['Color'])
            link(emission.outputs[0], output.inputs['Surface'])
        else:
            link(principled.outputs[0], output.inputs['Surface'])
        bpy.ops.object.bake(type=kind, use_clear=True)
        image.filepath_raw = os.path.join(ASSETS, f'{prefix}_{name}.png')
        image.file_format = 'PNG'
        image.save()
        print('BAKED', prefix, name)

    bake('color', 'EMIT', 'sRGB', color)
    bake('rough', 'EMIT', 'Non-Color', rough)
    bake('normal', 'NORMAL', 'Non-Color')
    # The app applies the baked maps itself; the GLB only carries geometry and UVs.
    obj.data.materials.clear()


apple = build_apple()
stem = build_stem()
bake_maps(apple, apple_channels, 'apple', BAKE_SIZE)
bake_maps(stem, stem_channels, 'stem', 1024)


def write_wire():
    """The quad grid the viewport side draws: every 4th ring and every 5th meridian of the real surface."""
    segments = []
    rings, meridians = 30, 40
    for j in range(1, rings):
        t = math.pi * j / rings
        for i in range(meridians * 4):
            segments += [apple_point(t, 2 * math.pi * i / (meridians * 4)), apple_point(t, 2 * math.pi * (i + 1) / (meridians * 4))]
    for i in range(meridians):
        a = 2 * math.pi * i / meridians
        for j in range(rings * 4):
            segments += [apple_point(math.pi * j / (rings * 4), a), apple_point(math.pi * (j + 1) / (rings * 4), a)]
    # Same axis conversion as glTF export: Blender (x,y,z) becomes (x,z,-y).
    data = np.array([(x, z, -y) for x, y, z in segments], dtype=np.float32)
    data.tofile(os.path.join(ASSETS, 'apple_wire.bin'))
    print('WIRE segments', len(segments) // 2)


write_wire()


# ---------------------------------------------------------------- splash shapes
def chain(points, samples=76):
    """A smooth Catmull-Rom curve through the points, so threads flow instead of stepping."""
    out = []
    n = len(points)
    for s in range(samples):
        x = s / (samples - 1) * (n - 1)
        i = min(int(x), n - 2)
        f = x - i
        p0, p1, p2, p3 = points[max(i - 1, 0)], points[i], points[i + 1], points[min(i + 2, n - 1)]
        out.append(tuple(.5 * (2 * p1[k] + (p2[k] - p0[k]) * f + (2 * p0[k] - 5 * p1[k] + 4 * p2[k] - p3[k]) * f * f + (3 * p1[k] - p0[k] - 3 * p2[k] + p3[k]) * f ** 3) for k in range(4)))
    return out


# Silhouettes traced from the reference: (x, y, z, radius) along each blob or ligament.
SHAPES = {
    'bean': [(-1, .05, 0, .27), (-.55, .16, .02, .36), (-.05, .14, 0, .34), (.5, .0, -.02, .27), (1, -.16, 0, .17)],
    'dumbbell': [(-1, 0, 0, .42), (-.62, .02, 0, .27), (-.2, .05, 0, .11), (.18, .02, 0, .13), (.58, 0, 0, .29), (1, -.03, 0, .4)],
    'pill': [(-.85, 0, 0, .33), (-.3, .05, 0, .42), (.3, .02, 0, .43), (.85, -.03, 0, .32)],
    'egg': [(-.45, 0, 0, .62), (.1, .03, 0, .72), (.5, 0, 0, .55)],
    'teardrop': [(-1, 0, 0, .05), (-.55, 0, 0, .11), (-.05, 0, 0, .33), (.42, 0, 0, .5), (.72, 0, 0, .34)],
    'budded': [(-.7, -.1, 0, .48), (-.05, .05, 0, .52), (.52, .34, .05, .22), (.86, .5, .08, .23)],
    'hook': [(-1, -.45, 0, .1), (-.58, -.22, .02, .12), (-.15, .05, 0, .13), (.3, .42, 0, .13), (.68, .72, 0, .15), (.94, .56, 0, .13), (.8, .22, 0, .11), (.42, .02, 0, .08), (.1, -.12, 0, .06)],
    'ligament': [(-1, 0, 0, .03), (-.5, .05, 0, .055), (0, .04, 0, .045), (.5, -.01, 0, .07), (.84, -.03, 0, .12), (1, -.03, 0, .13)],
    'sheet': [(-1, 0, -.04, .05), (-.5, .02, .03, .12), (0, .01, .05, .16), (.5, .03, 0, .13), (1, 0, -.03, .05)],
    'curl': [(-1, 0, 0, .08), (-.55, .28, 0, .11), (-.1, .36, 0, .13), (.35, .12, 0, .12), (.34, -.25, 0, .1), (.72, -.42, 0, .13), (1, -.1, 0, .1), (.78, .18, 0, .07)],
}


def build_shape(name, points):
    ball = bpy.data.metaballs.new(f'{name}_meta')
    ball.resolution = .014
    ball.render_resolution = .014
    ball.threshold = .6
    obj = link_object(bpy.data.objects.new(f'Splash_{name}', ball))
    for x, y, z, r in chain(points):
        element = ball.elements.new()
        element.co = (x, y, z)
        element.radius = r * 1.5
        element.stiffness = 2.2
    bpy.ops.object.select_all(action='DESELECT')
    obj.select_set(True)
    bpy.context.view_layer.objects.active = obj
    bpy.context.view_layer.update()
    bpy.ops.object.convert(target='MESH')
    obj = bpy.context.view_layer.objects.active
    obj.name = f'Splash_{name}'
    bm = bmesh.new()
    bm.from_mesh(obj.data)
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=.002)
    # Liquid has no sharp creases: relax the polygonizer's facets and keep only the main body.
    bmesh.ops.smooth_vert(bm, verts=bm.verts, factor=.5, use_axis_x=True, use_axis_y=True, use_axis_z=True)
    bm.to_mesh(obj.data)
    bm.free()
    decimate = obj.modifiers.new('Decimate', 'DECIMATE')
    decimate.ratio = min(1, 9000 / max(len(obj.data.polygons), 1))
    smooth = obj.modifiers.new('Smooth', 'SMOOTH')
    smooth.iterations = 6
    bpy.ops.object.modifier_apply(modifier='Decimate')
    bpy.ops.object.modifier_apply(modifier='Smooth')
    obj.data.polygons.foreach_set('use_smooth', [True] * len(obj.data.polygons))
    obj.data.update()
    # Normalize: centered, longest half-extent of 1, so the app can size each one from the reference.
    coords = np.array([v.co for v in obj.data.vertices])
    center = (coords.max(0) + coords.min(0)) / 2
    scale = (coords.max(0) - coords.min(0)).max() / 2
    for v in obj.data.vertices:
        v.co = (Vector(v.co) - Vector(center)) / float(scale)
    print('SHAPE', name, len(obj.data.vertices), 'verts', len(obj.data.polygons), 'faces')
    return obj


shapes = [build_shape(name, points) for name, points in SHAPES.items()]


bpy.ops.wm.save_as_mainfile(filepath=os.path.join(ROOT, 'blender', 'apple.blend'))
bpy.ops.object.select_all(action='DESELECT')
for obj in [apple, stem, *shapes]:
    obj.select_set(True)
bpy.ops.export_scene.gltf(filepath=os.path.join(ASSETS, 'apple.glb'), export_format='GLB', use_selection=True, export_apply=True, export_materials='NONE', export_tangents=False)
print('EXPORTED apple.glb')
