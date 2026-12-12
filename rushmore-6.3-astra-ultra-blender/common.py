import bpy
import numpy as np
import math
import os
import sys
import time
from mathutils import Vector
from numpy import sin, cos, exp, pi, sqrt, abs, maximum as mx, minimum as mn
sc = bpy.context.scene


def mesh(name, v, f, mat, smooth=False):
    m = bpy.data.meshes.new(name)
    v = np.ascontiguousarray(v, np.float32).reshape(-1, 3)
    f = np.ascontiguousarray(f, np.int32)
    m.vertices.add(len(v))
    m.vertices.foreach_set('co', v.ravel())
    m.loops.add(f.size)
    m.loops.foreach_set("vertex_index", f.ravel())
    m.polygons.add(len(f))
    m.polygons.foreach_set("loop_start", np.arange(0, f.size, f.shape[1], dtype=np.int32))
    if smooth:
        m.polygons.foreach_set("use_smooth", np.ones(len(f), bool))
    m.update(calc_edges=True)
    obj = bpy.data.objects.new(name, m)
    sc.collection.objects.link(obj)
    if mat:
        m.materials.append(mat)
    return obj


def grid(n, m, loop=False, cap=False):
    a = np.arange(n*m, dtype=np.int32).reshape(n, m)[:-1]
    b = np.roll(a, -1, axis=1)
    f = np.stack([a, b, b+m, a+m], axis=2)
    if not loop:
        f = f[:, :-1]
    f = f.reshape(-1, 4)
    if cap:
        if m % 2 == 0:
            # Pair opposite edges to close a ring with quads
            i = np.arange(0, m//2-1)
            c = np.stack([i, i+1, m-2-i, m-1-i], 1)
            c = (c+m//4) % m
            f = np.vstack([f, c[:, ::-1], c+(n-1)*m])
    return f


def stack(*a): return np.stack(np.broadcast_arrays(*a), -1)
def sat(x): return np.clip(x, 0, 1)


def S(x, a, b):
    q = sat((x-a)/(b-a))
    return q*q*(3-2*q)


def G(x): return exp(-x*x)


def P(x, *args):
    k = np.array(args).reshape(-1, 2)
    return np.interp(x, *k.T)


def H(x, *args):
    k, y = np.array(args).reshape(-1, 2).T
    d = np.diff(y)/np.diff(k)
    s = np.r_[d[0], (d[:-1]+d[1:])/2, d[-1]]
    i = np.clip(np.searchsorted(k, x)-1, 0, len(d)-1)
    h = k[i+1]-k[i]
    u = sat((x-k[i])/h)
    return y[i]+(y[i+1]-y[i])*u*u*(3-2*u)+h*u*(1-u)*((1-u)*s[i]-u*s[i+1])


def noise(x, y, z, seed=0, linear=False):
    x, y, z = np.broadcast_arrays(x, y, z)
    a, b, c = [np.floor(t).astype(np.int32) for t in (x, y, z)]
    u, v, w = x-a, y-b, z-c
    if not linear:
        u, v, w = [t*t*(3-2*t) for t in (u, v, w)]
    n = (a*331+b*2023+c*3839+seed*19991)
    def f(i): return _rng[i & 65535]
    def lerp(a, b, t): return a+(b-a)*t
    def plane(i): return lerp(lerp(f(i), f(i+331), u), lerp(f(i+2023), f(i+2354), u), v)
    return lerp(plane(n), plane(n+3839), w)


_rng = np.random.default_rng(624).uniform(-1, 1, 65536)


def diffuse(name, c):
    mat = bpy.data.materials.new(name)
    mat.diffuse_color = (*c, 1)
    mat.use_nodes = True
    mat.node_tree.nodes['Principled BSDF'].inputs[0].default_value = (*c, 1)
    return mat


def setup():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    global sc
    sc = bpy.context.scene
    sc.render.engine = "CYCLES"
    pref = bpy.context.preferences.addons["cycles"].preferences
    pref.compute_device_type = 'METAL'
    for d in pref.get_devices_for_type('METAL'):
        d.use = d.type == 'METAL'
    sc.cycles.device = 'CPU' if 'cpu' in sys.argv else 'GPU'
    sc.cycles.samples = 5
    sc.cycles.max_bounces = 2
    sc.cycles.use_denoising = True
    sc.render.resolution_percentage = 100
    sc.render.resolution_x = 1200
    sc.render.resolution_y = 650
    sc.view_settings.view_transform = 'AgX'
    sc.view_settings.look = 'AgX - Medium High Contrast'
    w = sc.world = bpy.data.worlds.new("Blue hour")
    w.use_nodes = True
    w.node_tree.nodes['Background'].inputs[0].default_value = (.175, .277, .495, 1)
    bpy.ops.object.light_add(type='SUN')
    sun = bpy.context.object
    sun.rotation_euler = Vector((.8, .59, -.45)).to_track_quat('-Z', 'Y').to_euler()
    sun.data.energy = 8
    sun.data.color = (1, .61, .296)
    sun.data.angle = .018
    bpy.ops.object.camera_add()
    sc.camera = bpy.context.object
    sc.camera.data.clip_end = 8500


def shot(name, eye, target, width):
    c = sc.camera
    c.location = eye
    d = Vector(target)-Vector(eye)
    c.rotation_euler = d.to_track_quat('-Z', 'Y').to_euler()
    c.data.lens = 36*d.length/width
    sc.render.filepath = os.path.abspath('review/'+name+'.png')
    bpy.ops.render.render(write_still=True)
