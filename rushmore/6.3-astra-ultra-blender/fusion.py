from common import *


def fuse(target, o):
    bpy.context.view_layer.objects.active = target
    m = target.modifiers.new('Carve '+o.name, 'BOOLEAN')
    m.operation = 'UNION'
    m.solver = 'MANIFOLD'
    m.material_mode = 'TRANSFER'
    m.object = o
    a = len(target.data.vertices)
    b = len(o.data.vertices)
    bpy.ops.object.modifier_apply(modifier=m.name)
    print(o.name, a, b, len(target.data.vertices), flush=True)
    if len(target.data.vertices) == a:
        raise RuntimeError("Union did not change the cliff")
    bpy.data.objects.remove(o, do_unlink=True)
