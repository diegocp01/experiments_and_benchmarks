"""Recursive whorl geometry, generated entirely in metres (one unit tree height)."""
from common import *
from geology import ground


def pine(level, seed, bark, needles):
    rand = np.random.default_rng(seed)
    R = rand.uniform
    verts = []
    faces = []
    wood = []
    def v(p): verts.append(p); return len(verts)-1
    def tri(a, b, c, stem=False): faces.append((a, b, c)); wood.append(stem)

    def rod(a, b, r, s, k):
        h = Vector(b)-Vector(a)
        q = h.orthogonal().normalized()
        p = h.normalized().cross(q)
        first = len(verts)
        for j in range(k):
            d = q*cos(2*pi*j/k)+p*sin(2*pi*j/k)
            v(a+d*r)
            v(b+d*s)
        for j in range(k):
            i = first+j*2
            n = first+((j+1) % k)*2
            tri(i, n, i+1, True)
            tri(i+1, n, n+1, True)

    def whorl(p, rad, ht, k):
        lo = v(p-Vector((0, 0, ht*.43)))
        hi = v(p+Vector((0, 0, ht*.57)))
        first = len(verts)
        for j in range(k):
            a = 2*pi*j/k
            v(p+Vector((cos(a), sin(a), R(-.45, .45)))*rad*R(.55, 1.22))
        for j in range(k):
            i = first+j
            n = first+(j+1) % k
            tri(lo, n, i)
            tri(hi, i, n)

    def axis(z): return Vector((.012*sin(4*z+seed)*z, .014*sin(6*z)*z, z))
    thick = R(.011, .016)
    crown = R(.20, .36)
    if level >= 2:
        for k in range(10):
            z = k/10
            rod(axis(z if k else -.12), axis(z+.1), thick*(1-z)**.87, thick*(1-z-.0999)**.87, 8)
    else:
        rod(axis(-.14), axis(.89), .015, .003, 3)
    if level == 0:
        whorl(axis(.576), .157, .82, 6)
        whorl(axis(.773), .09, .44, 5)
    if level == 1:
        for k in range(25):
            z = .26+k*.029
            rad = .125*(1-z)**.68
            a = k*2.39
            whorl(axis(z)+Vector((cos(a), sin(a), 0))*rad*.78, rad*1.13, .187, 4)
    if level >= 2:
        N = 86 if level == 3 else 59
        for k in range(N):
            z = .105+.878*(k+R(-.47, .47))/N
            a = k*2.4+R(-.26, .26)
            rad = R(.141, .266)*(1-z)**.52
            if z < crown:
                rad *= R(.2, .74)
            A = axis(z)
            D = Vector((cos(a), sin(a), 0))
            B = Vector((-D.y, D.x, 0))
            Z = Vector((0, 0, 1))
            rise = R(-.31, .28)+.36*z
            def node(u): return A+rad*(D*u+Z*(u*(rise-.5)+.48*u*u))
            if level == 3:
                rod(A, node(.52), .0032, .00165, 4)
                rod(node(.52), node(1), .00175, .0005, 3)
            else:
                rod(A, node(1), .004, .001, 3)
            if z < crown or R() < .05:
                continue
            if level == 2:
                for t in [.54, .89]:
                    whorl(node(t), rad*.39, .058, 6)
            else:
                for j in range(9):
                    u = .31+.68*j/9
                    p = node(u)
                    twig = (B*(1 if j % 2 else -1)*R(.21, .57)*(1.2-u)+D*.18+Z*R(.06, .32))*rad
                    end = p+twig
                    rod(p, end, .0013, .00032, 3)
                    for t in [.61, 1.]:
                        center = p+twig*t
                        extent = .0041+rad*.029
                        whorl(center, extent*.84, extent*1.49, 5)
                        base = v(center)
                        for _ in range(22):
                            ang = R(0, 2*pi)
                            vec = Vector((sin(ang), cos(ang), R(-.8, 1.62)))*extent
                            side = vec.orthogonal().normalized()*extent*.148
                            tri(base, v(center+vec*.68+side), v(center+vec*R(1.14, 2.43)))
        if level == 2:
            whorl(axis(.979), .013, .06, 6)
    obj = mesh('Ponderosa • '+str(seed), verts, faces, needles)
    obj.data.materials.append(bark)
    obj.data.polygons.foreach_set('material_index', np.asarray(wood, np.int32))
    obj.hide_render = True
    obj.hide_set(True)
    return obj


def grove(proto, pts, seed):
    # Vertex attributes are also consumed by the Blender presentation shader.
    name = 'Stand • '+str(seed)
    m = bpy.data.meshes.new(name)
    m.from_pydata(pts[:, :3].tolist(), [], [])
    obj = bpy.data.objects.new(name, m)
    sc.collection.objects.link(obj)
    for i, key in enumerate(['Height', 'Heading', 'Insolation']):
        m.attributes.new(key, 'FLOAT', 'POINT').data.foreach_set(
            'value', np.ascontiguousarray(pts[:, i+3], np.float32))
    obj['tree'] = proto.name
    mod = obj.modifiers.new('Whorls', 'NODES')
    g = mod.node_group = bpy.data.node_groups.new(name, 'GeometryNodeTree')
    g.interface.new_socket(name='Geometry', in_out='INPUT', socket_type='NodeSocketGeometry')
    g.interface.new_socket(name='Geometry', in_out='OUTPUT', socket_type='NodeSocketGeometry')

    def node(typ, x, y):
        n = g.nodes.new(typ)
        n.location = x, y
        return n
    link = g.links.new
    inp = node('NodeGroupInput', -580, 120)
    out = node('NodeGroupOutput', 280, 0)
    inst = node('GeometryNodeInstanceOnPoints', 30, 0)
    tree = node('GeometryNodeObjectInfo', -370, 0)
    tree.inputs['Object'].default_value = proto
    link(inp.outputs[0], inst.inputs['Points'])
    link(tree.outputs['Geometry'], inst.inputs['Instance'])

    def attr(key, y):
        a = node('GeometryNodeInputNamedAttribute', -580, y)
        a.data_type = 'FLOAT'
        a.inputs['Name'].default_value = key
        return a.outputs['Attribute']
    ang = node('ShaderNodeCombineXYZ', -220, -350)
    link(attr('Heading', -400), ang.inputs[2])
    link(ang.outputs[0], inst.inputs['Rotation'])
    link(attr('Height', -610), inst.inputs['Scale'])
    link(inst.outputs[0], out.inputs[0])


def populate(body):
    bark = diffuse('Cinnamon bark', (.098, .042, .021))
    needles = diffuse('Ponderosa needles', (.027, .059, .018))
    rng = np.random.default_rng(9913)
    R = rng.uniform
    bpy.context.view_layer.update()

    def place(x, y, h):
        ok, p, normal, _ = body.ray_cast((x, y, 38), (0, 0, -1))
        if not ok or normal.z < .42 and h != 18:
            return None
        vis = not body.ray_cast(p+Vector((0, 0, h*.77)), (-.8, -.59, .45), distance=200)[0]
        return (x, y, p.z, h, R(0, 2*pi), R(.6, 1.14) if vis else .08)
    for level, n, limit, minr in [(0, 55000, 1220, 235), (1, 14100, 255, 104), (2, 5200, 120, 41), (3, 0, 0, 0)]:
        pts = []
        x, y = R(-limit, limit, (2, n))
        r = np.hypot(x, y)
        # A natural opening on the lower south slope
        lateral = x*.93358+(y+6)*.35837
        depth = 166-x*.367+(y+6)*.958
        h = R(7, 19, n)*(.85+.26*noise(x/32, y/33, 1))
        density = .77+noise(x/60, y/60, 1)*.44+noise(x/17, y/17, 1)*.32
        mask = (r > minr) & (r < limit) & (R(size=n) < density) & ~(
            (depth < 74) & (depth > -10) & (abs(lateral) < .39*depth+5))
        for j in np.where(mask)[0]:
            if r[j] < 98:
                h[j] *= np.clip((r[j]-40)/66, .26, .8)
            p = place(x[j], y[j], h[j])
            if p and (p[2] < -34 or (p[2] < -5 and R() < .091)):
                pts.append(p)
        if level == 3:
            for depth, side, top in [(36, -.413, .118), (45, -.341, .029), (53, -.396, .168), (33, .412, .18), (40, .364, .003), (54, .345, .079), (36, -.28, -.088), (55, .27, -.06), (47, -.207, -.132), (48, .158, -.147), (46, -.063, -.20), (31, .248, -.13)]:
                x = (166-depth)*.349+depth*side*.9336
                y = -6-(166-depth)*.91+depth*side*.3584
                p = place(x, y, 18)
                if p:
                    ht = -2-(166-depth)*.225+top*depth-p[2]
                    print('foreground', tuple(round(a, 1) for a in (x, y, p[2], ht)))
                    pts.append((*p[:3], max(min(ht, 30), 5), p[4], .3))
        print('level', level, len(pts), flush=True)
        for j in range(3):
            seed = 23+level*11+j
            tree = pine(level, seed, bark, needles)
            grove(tree, np.array(pts[j::3]), seed)
