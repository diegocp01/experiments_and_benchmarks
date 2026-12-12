"""Cycles materials for the editable scene. Units are metres."""
from common import *


def texture(mat, face=False, soil=False):
    nt = mat.node_tree
    shader = nt.nodes['Principled BSDF']
    shader.inputs['Roughness'].default_value = .82

    def node(name, x, y):
        no = nt.nodes.new('ShaderNode'+name)
        no.location = x, y
        return no
    link = nt.links.new
    geo = node('NewGeometry', -1700, 260)

    def noise(scale, loc, detail):
        a = node('TexNoise', -1400, loc)
        a.inputs['Scale'].default_value = scale
        a.inputs['Detail'].default_value = detail
        a.inputs['Roughness'].default_value = .66
        link(geo.outputs['Position'], a.inputs['Vector'])
        return a.outputs['Fac']

    def ramp(inp, x, y, stops):
        n = node('ValToRGB', x, y)
        for e, (p, c) in enumerate(stops):
            k = n.color_ramp.elements[e] if e < 2 else n.color_ramp.elements.new(p)
            k.position = p
            k.color = (*c, 1)
        link(inp, n.inputs[0])
        return n.outputs[0]

    def mix(i, j, x, y, mode='MULTIPLY', amount=1):
        a = node('MixRGB', x, y)
        a.blend_type = mode
        a.inputs[0].default_value = amount
        link(i, a.inputs[1])
        link(j, a.inputs[2])
        return a.outputs[0]
    large = noise(.27, 500, 6)
    granular = noise(35, -490, 3)
    if soil:
        stops = [(.32, (.018, .019, .011)), (.55, (.053, .061, .022)), (.67, (.14, .091, .047))]
    elif face:
        stops = [(.28, (.32, .256, .19)), (.53, (.51, .469, .424)), (.76, (.608, .599, .581))]
    else:
        stops = [(.28, (.104, .076, .06)), (.53, (.308, .267, .22)), (.76, (.496, .494, .481))]
    base = ramp(large, -1140, 580, stops)
    speck = ramp(granular, -1080, -420, [(.33, (.096, .078, .063)),
                 (.51, (.884, .893, .88)), (.63, (1.34, 1.34, 1.37))])
    vor = node('TexVoronoi', -1110, 215)
    vor.feature = 'DISTANCE_TO_EDGE'
    vor.inputs['Scale'].default_value = .134
    warp = node('VectorMath', -1420, 55)
    warp.operation = 'ADD'
    link(geo.outputs['Position'], warp.inputs[0])
    link(noise(1.13, -106, 3), warp.inputs[1])
    link(warp.outputs[0], vor.inputs['Vector'])
    joint = ramp(vor.outputs[0], -803, 321, [(.0, (.047,)*3), (.0038, (1.,)*3)])
    albedo = mix(mix(base, joint, -512, 297, amount=.64), speck, -294, 300, amount=.82)
    link(albedo, shader.inputs[0])
    h = mix(granular, joint, -520, -263, 'ADD', .84)
    if face:
        wave = node('TexWave', -856, -872)
        wave.bands_direction = 'Z'
        wave.inputs['Scale'].default_value = 11
        wave.inputs['Distortion'].default_value = 6.4
        link(geo.outputs['Position'], wave.inputs['Vector'])
        h = mix(h, wave.outputs['Fac'], -418, -625, 'ADD', .097)
    bump = node('Bump', -184, -255)
    bump.inputs['Strength'].default_value = .46
    bump.inputs['Distance'].default_value = .024 if face else .079
    link(h, bump.inputs['Height'])
    link(bump.outputs['Normal'], shader.inputs['Normal'])


def finish():
    for idx, mat in enumerate(bpy.data.objects['Batholith'].data.materials):
        texture(mat, face=idx == 1, soil=idx == 2)
    nt = sc.world.node_tree
    link = nt.links.new

    def node(name, x, y):
        no = nt.nodes.new('ShaderNode'+name)
        no.location = x, y
        return no
    view = node('TexCoord', -1050, 0)
    ang = node('SeparateXYZ', -838, 0)
    link(view.outputs['Generated'], ang.inputs[0])
    v = node('Math', -610, 0)
    v.operation = 'MULTIPLY'
    v.inputs[1].default_value = 1.
    link(ang.outputs[2], v.inputs[0])
    sky = node('ValToRGB', -404, 0)
    sky.color_ramp.elements[0].color = (1.38, .958, .634, 1)
    sky.color_ramp.elements[1].color = (.064, .219, .57, 1)
    sky.color_ramp.elements[1].position = .53
    link(v.outputs[0], sky.inputs[0])
    rays = node('LightPath', -375, 480)
    mix = node('MixRGB', -40, 330)
    link(rays.outputs[0], mix.inputs[0])
    mix.inputs[1].default_value = (.175, .277, .495, 1)
    link(sky.outputs[0], mix.inputs[2])
    bg = nt.nodes['Background']
    bg.location = (195, 236)
    link(mix.outputs[0], bg.inputs[0])
    nt.nodes['World Output'].location = (442, 236)
    c = sc.camera
    c.location = (58.0477, -157.2193, -38.3205)
    c.rotation_euler = (Vector((0, -6, -2))-c.location).to_track_quat('-Z', 'Y').to_euler()
    c.data.lens = 36/.775
    sc.render.resolution_x = 1920
    sc.render.resolution_y = 1080
    sc.cycles.samples = 32
    sc.cycles.use_denoising = True
    sc.cycles.max_bounces = 3
    for a in bpy.context.screen.areas:
        if a.type == 'VIEW_3D':
            s = a.spaces.active
            s.clip_end = 8000
            s.overlay.show_overlays = False
            s.region_3d.view_distance = 170
            s.region_3d.view_perspective = 'CAMERA'
    bpy.ops.object.select_all(action='DESELECT')
