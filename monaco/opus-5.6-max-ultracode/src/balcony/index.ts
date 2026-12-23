// @ts-nocheck
/** The spectator's terrace: hero building, terrace, apartment, party table. Geometry, light and textures come from assets-src/balcony (Blender), see docs/notes/balcony.md and docs/credits/balcony.md. */
import * as THREE from 'three/webgpu';
import scene0 from '../data/scene.json';
import type { Ctx, GameModule } from '../core/types.ts';
import { SL } from '../render/SunShadow.ts';
import { createMaterials } from './materials.ts';
const D = 'assets/balcony/', pause = () => new Promise((r) => setTimeout(r)), ORDER = { glass_door: 20, sheer: 10, liquid_t: 21, crystal_t: 22, liquid_h: 24, crystal_h: 25, glass_rail: 28 };
/** what stays visible: 2 = on the terrace, 1 = outside but close, 0 = far away in the race */
const SHOW = [/^(opaque_x|window|canvas_f)$/, /^(opaque_f|opaque_s|window|canvas_[ft]|glass_rail|glass_door|floor|sheer|emit)$/, /^(?!opaque_x$)/];
/** street front, never visible from the terrace itself */
const FRONT = /^(opaque_f|window|canvas_f)$/;
export class Balcony implements GameModule {
  name = 'balcony'; root = new THREE.Group(); meshes: Record<string, THREE.Mesh> = {}; people: any[] = []; anchors: any = {}; m!: ReturnType<typeof createMaterials>; private manualOcc = false; private level = -1; private forced = 1; private lp = new THREE.Vector3(); private mvp = new THREE.Matrix4(); private inv = new THREE.Matrix4(); private box: Record<string, { lo: number[]; hi: number[] }> = {}; /** longest uninterrupted piece of work while loading, ms */ block = 0;
  async init(ctx: Ctx) {
    const b = scene0.balcony, A = ctx.assets, opt = (p) => p.catch(() => null); this.root.position.fromArray(b.origin); this.root.rotation.y = b.rotationY; this.root.updateMatrixWorld(true); this.root.name = 'balcony'; this.root.userData.static = true;
    const [meta, bin, a, n, p, m, lm, tv, people, pj, pb, front] = await Promise.all([A.json(D + 'set.json'), A.bin(D + 'set.bin'), A.texture(D + 'tex_a.ktx2', { srgb: true }), A.texture(D + 'tex_n.ktx2'), A.texture(D + 'tex_p.ktx2', { srgb: true }), A.texture(D + 'tex_m.ktx2', { srgb: true }), A.texture(D + 'lm.ktx2'), A.texture(D + 'tv.ktx2', { srgb: true }).catch(() => A.texture(D + 'tex_p.ktx2', { srgb: true })), A.json(D + 'people.json'), opt(A.json(D + 'probe.json')), opt(A.bin(D + 'probe.bin')), opt(A.texture(D + 'front.ktx2'))]); if (front) { front.wrapS = front.wrapT = THREE.ClampToEdgeWrapping; front.anisotropy = 4; front.needsUpdate = true; }
    for (const t of [a, n, p, m]) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = t === m ? 16 : 8; t.needsUpdate = true; } lm.wrapS = lm.wrapT = THREE.ClampToEdgeWrapping; lm.minFilter = lm.magFilter = THREE.LinearFilter; lm.needsUpdate = true;
    const T: any = { a, n, p, m, lm, tv, front: new URLSearchParams(location.search).has('noprobe') ? null : front, rects: meta.rects, brushed: meta.layers.indexOf('brushed'), lmSize: meta.lm }; if (pj && pb && !new URLSearchParams(location.search).has('noprobe')) pj.probes.forEach((q, i) => { const mips = q.levels.map(([w, h, o]) => ({ data: new Uint16Array(pb, o, w * h * 4), width: w, height: h })), t = new THREE.DataTexture(mips[0].data, mips[0].width, mips[0].height, THREE.RGBAFormat, THREE.HalfFloatType); t.mipmaps = mips; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.wrapS = THREE.RepeatWrapping; t.generateMipmaps = false; t.needsUpdate = true; T['p' + i] = t; T['c' + i] = q.at; });
    this.people = people.people; this.anchors = people.anchors; let t0 = performance.now(); const rest = async () => { this.block = Math.max(this.block, performance.now() - t0); await pause(); t0 = performance.now(); }; this.m = createMaterials(ctx, this.root, T); await rest();
    for (const [k, d] of Object.entries<any>(meta.meshes)) {
      const g = new THREE.BufferGeometry(), N = d.nv, at = (name, C, o, s, norm) => o !== undefined && g.setAttribute(name, new THREE.BufferAttribute(new C(bin, o, N * s), s, norm)); at('position', Float32Array, d.pos, 3, false); at('normal', Int16Array, d.nor, 4, true); at('uv', Float32Array, d.uv, 2, false); at('col', Uint8Array, d.col, 4, true); at('par', Uint8Array, d.par, 4, true); at('irr', Uint8Array, d.irr, 4, true); at('lm', Uint16Array, d.lm, 2, true); g.setIndex(new THREE.BufferAttribute(new (N < 65536 ? Uint16Array : Uint32Array)(bin, d.idx, d.ni), 1)); g.boundingBox = new THREE.Box3(new THREE.Vector3(...d.lo), new THREE.Vector3(...d.hi)); g.boundingSphere = g.boundingBox.getBoundingSphere(new THREE.Sphere());
      const s = k === 'shadow', mesh = new THREE.Mesh(g, s ? new THREE.MeshBasicNodeMaterial({ side: THREE.DoubleSide }) : this.m.get(k)); mesh.name = k; mesh.castShadow = s; mesh.receiveShadow = !s && !/glass|emit|liquid|crystal|tv/.test(k); mesh.renderOrder = ORDER[k] ?? 0; if (s) mesh.layers.set(SL.STATIC); this.meshes[k] = mesh; this.box[k] = d; this.root.add(mesh); await rest();
    }
    ctx.scene.add(this.root);
  }
  /** live race picture for both televisions (any texture with v = 1 at the top, like PlaneGeometry) */
  setTvTexture(tex: THREE.Texture) { this.m.setTv(tex); }
  /** upper limit for the detail: 1 = automatic, 0 = only the building */
  setDetail(k: number) { this.forced = k; }
  /** replaces the automatic contact shadows of the guests: feet positions (local x, z) and body radius r */
  setOccluders(list: { x: number; z: number; r?: number }[]) { this.manualOcc = true; this.m.setOccluders(list); }
  update(ctx: Ctx, _dt: number) {
    const G = (ctx.modules as any).people?.guests?.people; if (G?.length && this.level === 2 && !this.manualOcc) for (let i = 0; i < 16; i++) { const p = G[i]?.group.position; if (p) this.m.occ[i].set(p.x, p.z, .25, p.z > -4.6 ? 1 : 0); else this.m.occ[i].w = 0; }   // the guests' contact shadows
    this.m.u.time.value = ctx.time; const c = this.root.worldToLocal(this.lp.copy(ctx.camera.position)), d = c.length(), racing = ctx.state.phase === 'race' || ctx.state.phase === 'finish'; let l = c.y > -5 && c.z < 40 && d < 60 && !(racing && c.y < -4) ? 2 : d > 80 && racing ? 0 : 1; if (this.forced < .5) l = Math.min(l, 1);
    if (l !== this.level) { this.level = l; for (const k in this.meshes) if (k !== 'shadow') this.meshes[k].visible = SHOW[l].test(k); }
    if (l === 2) { ctx.camera.updateMatrixWorld(); const e = this.mvp.multiplyMatrices(ctx.camera.projectionMatrix, ctx.camera.matrixWorldInverse).multiply(this.root.matrixWorld).elements, home = c.z < -.2, q = ctx.camera, v = this.inv.copy(this.root.matrixWorld).invert().multiply(q.matrixWorld).elements, tx = 1.04 / q.projectionMatrix.elements[0], ty = 1.04 / q.projectionMatrix.elements[5], R = [[1, 1], [1, -1], [-1, 1], [-1, -1]].map(([i, j]) => [0, 1, 2].map((a) => v[a] * i * tx + v[4 + a] * j * ty - v[8 + a])); for (const k in this.meshes) if (k !== 'shadow' && k !== 'opaque_x') this.meshes[k].visible = !(home && FRONT.test(k)) && this.sees(e, this.box[k]) && this.faces(c, R, this.box[k]); }
  }
  /** second test: a box behind one of its own side planes is out of view when no corner ray of the picture runs towards it */
  private faces(c: THREE.Vector3, R: number[][], b: { lo: number[]; hi: number[] }) { const p = [c.x, c.y, c.z]; for (let a = 0; a < 3; a++) if ((p[a] > b.hi[a] && R.every((r) => r[a] >= 0)) || (p[a] < b.lo[a] && R.every((r) => r[a] <= 0))) return false; return true; }
  /** box against the view, 4 % wider than the picture (jitter); the game moves the camera before it calls update */
  private sees(e: ArrayLike<number>, b: { lo: number[]; hi: number[] }) {
    for (let i = 0; i < 5; i++) { const s = i === 4 ? 0 : i & 1 ? 1 : -1, r = i >> 1, w = i === 4 ? 1 : 1.04, x = e[3] * w + s * e[r], y = e[7] * w + s * e[4 + r], z = e[11] * w + s * e[8 + r]; if (x * (x > 0 ? b.hi[0] : b.lo[0]) + y * (y > 0 ? b.hi[1] : b.lo[1]) + z * (z > 0 ? b.hi[2] : b.lo[2]) + e[15] * w + s * e[12 + r] < 0) return false; }
    return true;
  }
  /** tool for assets-src/balcony/probe.py: HDR cube of the real surroundings from a local point, as base64 half floats plus the face axes */
  async capture(ctx, at: number[], out: number, hide: RegExp, front = false) {
    const size = front ? out * 2 : out, guests = ctx.modules.people?.guests?.root, was = guests?.visible; if (front && guests) guests.visible = false;
    for (const k in this.meshes) if (k !== 'shadow') this.meshes[k].visible = k !== 'opaque_x'; const r = ctx.renderer, rt = new THREE.CubeRenderTarget(size, { type: THREE.HalfFloatType, format: THREE.RGBAFormat, generateMipmaps: false }), cam = new THREE.CubeCamera(.03, 24000, rt), vis = Object.entries(this.meshes).filter(([k, m]) => hide.test(k) && m.visible), faces = []; cam.position.copy(this.root.localToWorld(new THREE.Vector3(...at))); cam.rotation.y = this.root.rotation.y; vis.forEach(([, m]) => (m.visible = false)); cam.updateMatrixWorld(true); cam.update(r, ctx.scene); cam.update(r, ctx.scene); vis.forEach(([, m]) => (m.visible = true));
    const inv = new THREE.Quaternion().setFromEuler(this.root.rotation).invert(); for (let f = 0; f < 6; f++) { const cc: any = cam.children[f], n = new THREE.Vector3(0, 0, -1).applyQuaternion(cc.getWorldQuaternion(new THREE.Quaternion())).applyQuaternion(inv); if (front && (n.z < -.5 || Math.abs(n.y) > .5)) continue; let px = await r.readRenderTargetPixelsAsync(rt, 0, 0, size, size, 0, f); if (front) { const D = THREE.DataUtils, o = new Uint16Array(out * out * 4), v = D.fromHalfFloat; for (let y = 0; y < out; y++) for (let x = 0; x < out; x++) for (let c = 0; c < 4; c++) { const i = ((y * 2 * size + x * 2) << 2) + c, j = i + (size << 2); o[((y * out + x) << 2) + c] = D.toHalfFloat(Math.min(60, (v(px[i]) + v(px[i + 4]) + v(px[j]) + v(px[j + 4])) / 4)); } px = o; } const by = new Uint8Array(px.buffer, px.byteOffset, px.byteLength), q = cc.getWorldQuaternion(new THREE.Quaternion()), ax = [[-1, 1], [1, 1], [-1, -1]].map(([x, y]) => new THREE.Vector3(x, y, .5).applyMatrix4(cc.projectionMatrixInverse).normalize().applyQuaternion(q).applyQuaternion(inv)).map((v) => v.multiplyScalar(Math.sqrt(3)).toArray()); let s = ''; for (let i = 0; i < by.length; i += 32768) s += String.fromCharCode(...by.subarray(i, i + 32768)); faces.push({ ax, n: by.length, d: btoa(s) }); } if (guests) guests.visible = was; return { at, size: out, front, faces };
  }
}
export default Balcony;
