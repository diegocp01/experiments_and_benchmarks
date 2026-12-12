"""Native Blender presentation view. Geometry, colors and lighting come from Rushmore.blend."""
import bpy
import gpu
import os
import sys
import time
import math
import traceback
import numpy as np
from mathutils import Matrix, Vector
from math import sin, cos, pi, exp, log, radians
from gpu_extras.batch import batch_for_shader
ROOT = os.path.dirname(os.path.abspath(__file__))
os.chdir(ROOT)


def read(seq, key, n, dtype=np.float32):
    a = np.empty(len(seq)*n, dtype)
    seq.foreach_get(key, a)
    return a.reshape(-1, n)


def clamp(x, a, b): return max(a, min(b, x))


def shader(sky=False, forest=False):
    info = gpu.types.GPUShaderCreateInfo()
    it = gpu.types.GPUStageInterfaceInfo('VarySky' if sky else 'VaryGranite')
    info.push_constant('MAT4', 'matrix')
    info.push_constant('VEC3', 'eye')
    info.sampler(0, 'FLOAT_3D', 'cloud')
    it.smooth('VEC3', 'pt')
    info.vertex_in(0, 'VEC3', 'pos')
    if sky:
        info.vertex_source('void main(){gl_Position=vec4(pos,1.); pt=(matrix*vec4(pos.xy,-1.,0.)).xyz;}')
    else:
        info.vertex_in(1, 'VEC4', 'lightIn')
        it.smooth('VEC4', 'lit')
        info.vertex_source('void main(){pt=pos;lit=lightIn;gl_Position=matrix*vec4(pos,1.);}')
    if forest:
        info.typedef_source("struct StandBlock { vec4 points[512]; };")
        info.uniform_buf(0, 'StandBlock', 'stand')
        info.vertex_source("""
        void main(){
            int id=gl_InstanceID*2;
            vec4 at=stand.points[id];
            vec2 prm=stand.points[id+1].xy;
            float c=cos(prm.x),s=sin(prm.x);
            mat2 rot=mat2(c,s,-s,c);
            float away=distance(eye,at.xyz+vec3(0.,0.,.72*at.w));
            float height=at.w*smoothstep(7.,14.,away);
            pt=at.xyz+vec3(rot*pos.xy,pos.z)*height;
            vec3 normal=vec3(rot*lightIn.xy,lightIn.z);
            float light=max(0.,dot(normal,vec3(-.79,-.56,.4)));
            float outer=clamp(length(pos.xy)*5.4+.6*pos.z,.12,1.);
            vec3 albedo=mix(vec3(.037,.054,.027),vec3(.079,.034,.011),lightIn.w);
            lit=vec4(albedo*(.83*vec3(.28,.39,.58)+2.1*vec3(1.,.73,.45)*prm.y*light*light)*outer*(.6+.4*outer),3.);
            gl_Position=matrix*vec4(pt,1.);
        }""")
    info.vertex_out(it)
    info.fragment_out(0, 'VEC4', 'fragColor')
    src = open('shading.glsl').read()
    info.fragment_source(('#define SKY\n' if sky else '#define FOREST\n' if forest else '')+src)
    return gpu.shader.create_from_info(info)


class BlackHills(bpy.types.Operator):
    bl_idname = 'view3d.black_hills'
    bl_label = 'Explore the Black Hills'

    def reset(self):
        self.az, self.el = radians(21), radians(-13)
        self.d = self.dest = 166.
        self.focus = Vector((0, -6, -2))
        self.anchor = None
        self.panning = False
        self.drag = None

    def init(self, ctx):
        self.reset()
        self.area = ctx.area
        self.body = bpy.data.objects['Batholith']
        m = self.body.data
        v = read(m.vertices, 'co', 3)
        BlackHills.barrier(self, v)
        tris = read(m.loop_triangles, 'vertices', 3, np.int32)
        c = read(m.color_attributes['Radiance'].data, 'color', 4)
        c[:, 3] = 0
        slots = read(m.polygons, 'material_index', 1, np.int32).ravel()
        f = read(m.loop_triangles, 'polygon_index', 1, np.int32).ravel()
        c[tris[:, 0], 3] = slots[f]
        c[tris[:, 1], 3] = slots[f]
        c[tris[:, 2], 3] = slots[f]
        self.rock = shader()
        self.batch = batch_for_shader(self.rock, 'TRIS', {'pos': v, 'lightIn': c}, indices=tris)
        self.trees = shader(forest=True)
        self.stands = []
        self.pool = []
        self.block = np.zeros((256, 8), np.float32)
        self.variants = {}
        rawstands = []
        for o in bpy.context.scene.objects:
            if 'tree' not in o:
                continue
            o.hide_set(True)
            proto = bpy.data.objects[o['tree']]
            proto.hide_set(True)
            pm = proto.data
            pv = read(pm.vertices, 'co', 3)
            idx = read(pm.loop_triangles, 'vertices', 3, np.int32)
            attr = np.zeros((len(pv), 4), np.float32)
            attr[:, :3] = read(pm.vertices, 'normal', 3)
            wood = read(pm.polygons, 'material_index', 1, np.int32).ravel()
            for column in idx.T:
                attr[column, 3] = wood
            bat = batch_for_shader(self.trees, 'TRIS', {'pos': pv, 'lightIn': attr}, indices=idx)
            count = len(o.data.vertices)
            rows = (count+255)//256
            raw = np.zeros((rows*256, 8), np.float32)
            raw[:count, :3] = read(o.data.vertices, 'co', 3)
            for k, key in enumerate(['Height', 'Heading', 'Insolation']):
                raw[:count, 3+k] = read(o.data.attributes[key].data, 'value', 1).ravel()
            seed = int(proto.name.split()[-1])-23
            lod, variant = divmod(seed, 11)
            self.variants[lod, variant] = bat
            raw[:count, 6] = variant
            raw[:count, 7] = lod
            rawstands.append(raw[:count])
        self.alltrees = np.concatenate(rawstands)
        self.centers = self.alltrees[:, :3].copy()
        self.centers[:, 2] += self.alltrees[:, 3]*.59
        self.sky = shader(True)
        self.full = batch_for_shader(self.sky, 'TRIS', {'pos': [(-1, -1, 1), (3, -1, 1), (-1, 3, 1)]})
        a = np.random.default_rng(39).random(128**3, dtype=np.float32)
        self.noise = gpu.types.GPUTexture((128, 128, 128), format='R16F',
                                          data=gpu.types.Buffer('FLOAT', len(a), a))
        self.noise.filter_mode(True)
        self.noise.extend_mode('REPEAT')
        self.region = next(r for r in ctx.area.regions if r.type == 'WINDOW')
        self.area.spaces.active.overlay.show_overlays = False
        self.area.spaces.active.show_gizmo = False
        self.area.spaces.active.shading.type = 'WIREFRAME'
        self.body.hide_set(True)
        self.clock = time.monotonic()
        self.draws = 0
        self.panning = False
        self.refresh()

    def visible_forest(self):
        # Test conservatively against the four view planes. Closer stands use
        # increasingly detailed branch meshes as their crowns fill the screen.
        rel = self.centers-np.array(self.eye, dtype='f')
        axes = np.array([self.right, self.up, -self.axis], dtype='f')
        x, y, z = np.einsum('ij,kj->ik', rel, axes).T
        rad = self.alltrees[:, 3]*.65
        mask = (z > 0) & (abs(x) < z*self.hx+rad) & (abs(y) < z*self.hy+rad)
        trees = self.alltrees[mask]
        apparent = trees[:, 3]/np.maximum(1., z[mask])
        lod = trees[:, 7].copy()
        lod[(apparent > .099) & (lod < 2)] = 2
        near = np.flatnonzero(apparent > .22)
        if len(near) > 18:
            near = near[np.argsort(-apparent[near])[:18]]
        lod[near] = 3
        ids = lod*3+trees[:, 6]
        self.stands.clear()
        for k in range(12):
            picked = trees[ids == k]
            if not len(picked):
                continue
            for offset in range(0, len(picked), 256):
                part = picked[offset:offset+256]
                self.block[:len(part)] = part
                slot = len(self.stands)
                if slot == len(self.pool):
                    self.pool.append(gpu.types.GPUUniformBuf(self.block))
                else:
                    self.pool[slot].update(self.block)
                self.stands.append((self.variants[divmod(k, 3)], self.pool[slot], len(part)))

    @staticmethod
    def barrier(self, vertices):
        # Downsample the actual cliff to a two-metre grid. One point in each
        # cell contributes a soft clearance boundary in every view direction.
        v = vertices[(np.abs(vertices[:,0])<112) & (np.abs(vertices[:,1])<120) &
                     (vertices[:,2]>-48)]
        xyz = np.floor(v*.5).astype(np.int32)
        key=(xyz[:,0]*128+xyz[:,1])*64+xyz[:,2]
        _, first = np.unique(key,return_index=True)
        self.shell = tuple(np.ascontiguousarray(a) for a in v[first].T)

    def refresh(self):
        # Lift away from the valley at the far end of travel.
        k = clamp((self.d-170)/310, 0., 1.)
        el = self.el+(.474*max(0, 1-self.el/1.5))*k*k*(3.-2.*k)
        el += .20*(1-cos(self.az))*.5*clamp((self.d-90)/80, 0., 1.)*(1.-max(0, self.el))
        ca, sa, ce, se = cos(self.az), sin(self.az), cos(el), sin(el)
        out = Vector((sa*ce, -ca*ce, se))
        self.right = Vector((ca, sa, 0))
        self.up = out.cross(self.right)
        self.axis = out
        # A ray through a narrow fissure can hit the next hill. Instead, find
        # a conservative continuous bound over the cliff, discounting points
        # quadratically as they move away from the camera's line of travel.
        sx, sy, sz = self.shell
        x, y, z = sx-self.focus.x, sy-self.focus.y, sz-self.focus.z
        along = x*out.x + y*out.y + z*out.z
        lateral2 = x*x + y*y + z*z - along*along
        safe = max(7., float(np.max(along-lateral2*.018 - np.minimum(z+12.,0.)**2*.061)) + 7.)
        # Leave additional room for the depth of the far shoulder.
        rear = clamp((.91-ca)*.53, 0, 1)
        rear = rear*rear*(3-2*rear)*clamp((self.d-35)/130, 0, 1)
        requested = self.d + 62.*rear
        dist = max(requested, safe) + max(0., 5.-abs(requested-safe))**2 / 20.
        self.eye = self.focus+dist*out
        ok, terrain, _, _ = self.body.ray_cast((self.eye.x, self.eye.y, 280), (0, 0, -1))
        if ok and terrain.z+4 > self.eye.z:
            self.eye.z = terrain.z+4
            out = (self.eye-self.focus).normalized()
            self.up = out.cross(self.right)
            self.axis = out
            dist = (self.eye-self.focus).length
        if '--enable-event-simulate' in sys.argv and ok and terrain.z+3.99 > self.eye.z:
            raise RuntimeError('Terrain clearance check failed')
        self.span = .775*(self.d+62.*rear)
        aspect = self.region.width/max(1, self.region.height)
        self.hx = self.span*.5/dist*max(1, aspect/2.14)
        self.hy = self.hx/aspect
        self.view = Matrix((self.right, self.up, out)).to_4x4() @ Matrix.Translation(-self.eye)
        self.proj = Matrix(((1/self.hx, 0, 0, 0), (0, 1/self.hy, 0, 0),
                           (0, 0, -1.00008, -.32), (0, 0, -1, 0)))
        self.vp = self.proj@self.view
        self.skm = Matrix((self.right*self.hx, self.up*self.hy, out)).transposed().to_4x4()
        self.dirty = True
        self.settle = 5
        self.lastinput = time.monotonic()
        self.size = (self.region.width, self.region.height)
        self.area.tag_redraw()

    def present(self):
        try:
            if self.dirty:
                self.visible_forest()
                self.dirty = False
            gpu.state.depth_mask_set(True)
            gpu.state.active_framebuffer_get().clear(depth=1.)
            gpu.state.blend_set('NONE')
            gpu.state.depth_test_set('NONE')
            for sh, b, mat in [(self.sky, self.full, self.skm), (self.rock, self.batch, self.vp)]:
                if sh == self.rock:
                    gpu.state.depth_test_set('LESS_EQUAL')
                sh.bind()
                sh.uniform_float('matrix', mat)
                sh.uniform_float('eye', self.eye)
                sh.uniform_sampler('cloud', self.noise)
                b.draw(sh)
            sh = self.trees
            sh.bind()
            sh.uniform_float('matrix', self.vp)
            sh.uniform_float('eye', self.eye)
            sh.uniform_sampler('cloud', self.noise)
            for bat, tex, count in self.stands:
                sh.uniform_block('stand', tex)
                bat.draw_instanced(sh, instance_count=count)
            gpu.state.depth_mask_set(False)
            gpu.state.depth_test_set('NONE')
            self.draws += 1
            if self.settle > 0:
                self.settle -= 1
        except Exception:
            if not getattr(self, 'failed', False):
                traceback.print_exc()
                self.failed = True
            self.draws += 1

    def zoom(self, e, amount):
        if self.dest >= 120 and amount < 0 and not self.anchor:
            rx = 2*(e.mouse_x-self.region.x)/self.region.width-1
            ry = 2*(e.mouse_y-self.region.y)/self.region.height-1
            ray = (self.right*rx*self.hx+self.up*ry*self.hy-self.axis).normalized()
            ok, p, _, _ = self.body.ray_cast(self.eye, ray, distance=800)
            if ok and p.length < 90:
                self.anchor = p
            if "--enable-event-simulate" in sys.argv:
                print("pick", rx, ry, self.anchor, flush=True)
        self.dest = clamp(self.dest*exp(amount), 2.8, 488)
        if self.d > 155 and amount > 0 and not self.panning:
            self.anchor = None

    def invoke(self, ctx, e):
        self.init(ctx)
        self.handler = bpy.types.SpaceView3D.draw_handler_add(self.present, (), 'WINDOW', 'POST_PIXEL')
        self.timer = ctx.window_manager.event_timer_add(1/90, window=ctx.window)
        ctx.window_manager.modal_handler_add(self)
        global ready, width, height
        width, height = self.region.width, self.region.height
        ready = True
        print("Presentation ready", self.region.width, self.region.height, flush=True)
        return {'RUNNING_MODAL'}

    def modal(self, ctx, e):
        t = e.type
        if t == 'WINDOW_DEACTIVATE':
            self.drag = None
        if t == 'Q' and (e.oskey or e.ctrl):
            return {'PASS_THROUGH'}
        if t == 'ESC':
            bpy.types.SpaceView3D.draw_handler_remove(self.handler, 'WINDOW')
            ctx.window_manager.event_timer_remove(self.timer)
            self.body.hide_set(False)
            for o in bpy.context.scene.objects:
                if 'tree' in o:
                    o.hide_set(False)
            self.area.spaces.active.shading.type = 'SOLID'
            self.area.spaces.active.overlay.show_overlays = True
            self.area.spaces.active.show_gizmo = True
            self.area.tag_redraw()
            bpy.ops.screen.screen_full_area(use_hide_panels=True)
            return {'FINISHED'}
        if t == 'LEFTMOUSE':
            if "--enable-event-simulate" in sys.argv:
                print(e.value, e.mouse_x, e.mouse_y, math.degrees(self.az), math.degrees(
                    self.el), self.draws, round(time.monotonic(), 3), flush=True)
            if e.value == "PRESS":
                self.drag = (e.mouse_x, e.mouse_y, self.az, self.el, self.focus.copy(), e.shift)
            else:
                self.drag = None
                self.refresh()
        elif t == 'MOUSEMOVE' and self.drag:
            x, y, az, el, p, pan = self.drag
            dx = (e.mouse_x-x)/self.region.width
            dy = (e.mouse_y-y)/self.region.width
            if pan:
                self.panning = True
                self.focus = p-self.span*(dx*self.right+dy*self.up)
                for i in range(3):
                    self.focus[i] = clamp(self.focus[i], (-51, -30, -29)[i], (51, 63, 18)[i])
                self.anchor = self.focus.copy()
                self.panstart = self.d
            else:
                self.az = az-dx*2*pi
                self.el = clamp(el-dy*4.1, -.32, 1.42)
            self.refresh()
        elif t in {'R', 'HOME'} and e.value == 'PRESS':
            self.reset()
            self.refresh()
            if "--enable-event-simulate" in sys.argv:
                print("reset", self.eye, self.focus, self.d, flush=True)
        elif t in {'WHEELUPMOUSE', 'WHEELDOWNMOUSE', 'NUMPAD_PLUS', 'NUMPAD_MINUS'}:
            self.zoom(e, -.155 if t in {'WHEELUPMOUSE', 'NUMPAD_PLUS'} else .155)
        elif t in {'TRACKPADPAN', 'TRACKPADZOOM'}:
            self.zoom(e, clamp((e.mouse_prev_y-e.mouse_y if t ==
                      'TRACKPADPAN' else e.mouse_prev_x-e.mouse_x)*.009, -.35, .35))
        elif t == 'TIMER':
            now = time.monotonic()
            dt = now-self.clock
            self.clock = now
            if self.size != (self.region.width, self.region.height):
                self.refresh()
            if self.settle > 0 and now-self.lastinput > .06:
                self.area.tag_redraw()
            if self.dest != self.d:
                self.d *= exp(log(self.dest/self.d)*(1-exp(-dt*18)))
                if abs(self.d-self.dest) < .001*self.dest:
                    self.d = self.dest
                if self.anchor and self.panning:
                    if self.d > self.panstart:
                        u = clamp(log(self.d/self.panstart)/log(max(1.15, 220/self.panstart)), 0, 1)
                        self.focus = self.anchor.lerp(Vector((0, -6, -2)), u*u*(3-2*u))
                        if u >= 1:
                            self.anchor = None
                            self.panning = False
                elif self.anchor:
                    u = clamp(log(155/self.d)/log(155/19), 0, 1)
                    self.focus = Vector((0, -6, -2)).lerp(self.anchor, u*u*(3-2*u))
                self.refresh()
        return {'RUNNING_MODAL'}


def startup():
    bpy.utils.register_class(BlackHills)
    a = next(a for a in bpy.context.screen.areas if a.type == 'VIEW_3D')
    with bpy.context.temp_override(area=a):
        bpy.ops.screen.screen_full_area(use_hide_panels=True)
    bpy.app.timers.register(launch, first_interval=.25)


def launch():
    a = next(a for a in bpy.context.screen.areas if a.type == 'VIEW_3D')
    with bpy.context.temp_override(area=a, region=next(r for r in a.regions if r.type == 'WINDOW')):
        bpy.ops.view3d.black_hills('INVOKE_DEFAULT')


bpy.app.timers.register(startup, first_interval=.5)
