from common import *


def bake(o, samples=8):
    bpy.ops.object.select_all(action='DESELECT')
    o.select_set(True)
    bpy.context.view_layer.objects.active = o
    ca = o.data.color_attributes.new(name='Radiance', type='FLOAT_COLOR', domain='POINT')
    o.data.color_attributes.active_color = ca
    sc.render.bake.target = 'VERTEX_COLORS'
    sc.cycles.samples = samples
    sc.cycles.use_denoising = False
    t = time.time()
    bpy.ops.object.bake(type='COMBINED', pass_filter={'DIRECT', 'INDIRECT', 'DIFFUSE', 'COLOR'})
    a = np.zeros(len(ca.data)*4, np.float32)
    ca.data.foreach_get('color', a)
    a = a.reshape(-1, 4)
    print('baked', o.name, len(a), time.time()-t, a.mean(0), a.max(0), a.min(0), flush=True)
    # Cross-bilateral smoothing on mesh edges removes Monte Carlo variance while
    # keeping the separation on either side of a sharp chisel or a shadow.
    e = np.empty(2*len(o.data.edges), np.int32)
    o.data.edges.foreach_get("vertices", e)
    i, j = e.reshape(-1, 2).T
    counts = np.bincount(e, minlength=len(a)).astype('f')
    for step in range(1 if samples > 10 else 2):
        weight = 1/(1+((a[i, 0]-a[j, 0])/(.107+.29*(a[i, 0]+a[j, 0])))**2)
        for k in range(3):
            diff = (a[j, k]-a[i, k])*weight
            a[:, k] += .68*(np.bincount(i, diff, minlength=len(a)) -
                            np.bincount(j, diff, minlength=len(a)))/mx(1, counts)
    ca.data.foreach_set('color', a.ravel())
