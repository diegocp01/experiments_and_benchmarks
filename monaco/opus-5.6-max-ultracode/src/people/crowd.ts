// @ts-nocheck
/**
 * GPU-driven crowd. One storage-buffer instance list, two compute dispatches per frame (reset, simulate+cull+pose) and indirect draws
 * (archetype x LOD). Behaviour (gaze, arousal, gesture choice, standing up) lives in WGSL and depends only on seeds, time and the inputs.
 */
import * as THREE from 'three/webgpu';
import { Fn, attribute, storage, uniform, instanceIndex, varying, vec2, vec3, vec4, float, int, uint, texture, mix, smoothstep, dot, normalize, positionPrevious, normalLocal, select, sin, cos, clamp, wgsl, wgslFn, transformNormalToView, fract, floor, step, abs, max, min, uv } from 'three/tsl';
import type { PeopleLibrary } from './library';
import { bakeCrowdClips, NCLIP } from './crowdBake';
import { Rng } from './rng';
import { crowdWGSL } from './crowdSim';
export type CrowdType = 'seat' | 'stand' | 'rail' | 'flag' | 'marshal' | 'photographer' | 'crew';
export interface CrowdInstance { x: number; y: number; z: number; yaw: number; type: CrowdType; seed: number; /** optional overrides, sRGB hex */ top?: number; bottom?: number; accent?: number }
export interface CrowdContext { time: number; camera: THREE.PerspectiveCamera; cars: { pos: THREE.Vector3; speed: number }[]; excitement: number; hotspots: { pos: THREE.Vector3; strength: number }[]; /** viewport height in pixels */ height?: number }
const TYPE: Record<CrowdType, number> = { seat: 0, stand: 1, rail: 2, flag: 3, marshal: 4, photographer: 5, crew: 6 };
const NI = 6, NS = 3, MAXCAR = 16, MAXHOT = 8, CTX = 160, LODS = 4;
/** Summer crowd palettes, sRGB */
const TOPS: [number, number][] = [[0xf4f3ef, 22], [0xe9e4d8, 7], [0xdcd3c2, 5], [0x1d2330, 9], [0x15161a, 7], [0x8fb2d6, 7], [0xb9cfe4, 5], [0x34558b, 5], [0xd8d9dc, 5], [0x9aa0a6, 3], [0xc8372d, 4], [0xe48f86, 3], [0xf0c9c0, 3], [0x5c7f58, 2], [0xa9b98c, 2], [0xe7c54a, 2], [0x6f5a94, 1.4], [0x7a2f3a, 1.6], [0x2f7f86, 1.6], [0xd98a3d, 1.4]];
const BOTTOMS: [number, number][] = [[0x2c3a52, 12], [0x46597a, 9], [0x6c83a3, 6], [0xcdbf9f, 10], [0xb3a07c, 5], [0xeeeae0, 8], [0x1a1b1f, 9], [0x54575c, 5], [0x7b7a70, 3], [0x5a6048, 2]];
const HAIR: [number, number][] = [[0x1b1512, 5], [0x2f2119, 6], [0x4a3325, 5], [0x6a4b33, 3], [0xa47d4f, 2], [0xc9a873, 1.6], [0x8b8783, 1.8], [0xcfcac3, 1]];
export interface CrowdOptions { teams?: { colors: number[] }[]; teamShare?: number; lodPixels?: [number, number, number]; maxDistance?: number; castShadow?: boolean }
export class Crowd {
  root = new THREE.Group(); count = 0; private list: CrowdInstance[] = []; private J: any; private geoData: any; private tex: any; private ready = false; private ctx!: Float32Array; private ctxAttr: any; private nReset: any; private nSim: any; private frame = 0; private last = -1; private parity = uniform(0, 'uint'); private uTime = uniform(0);
  private frustum = new THREE.Frustum(); private pm = new THREE.Matrix4(); drawAttr: any; meshes: THREE.Mesh[] = [];
  constructor(public lib: PeopleLibrary, public opt: CrowdOptions = {}) { this.root.name = 'Crowd'; }
  async load() {
    const b = this.lib.base + 'crowd/'; await this.lib.loadRig(); const [j, bin, alb, mask] = await Promise.all([fetch(b + 'crowd.json').then((r) => r.json()), fetch(b + 'crowd.bin').then((r) => r.arrayBuffer()), this.lib.ktx2.loadAsync(b + 'albedo.ktx2'), this.lib.ktx2.loadAsync(b + 'mask.ktx2')]);
    alb.colorSpace = THREE.SRGBColorSpace; mask.colorSpace = THREE.NoColorSpace; alb.anisotropy = mask.anisotropy = 4; this.J = j; this.tex = { alb, mask }; const nv = j.nv, V = new Float32Array(bin, 0, nv * 8), A = new Uint8Array(bin, nv * 32, nv * 8), I = new Uint16Array(bin, nv * 40, j.ni);
    const P = new Float32Array(nv * 3), Nn = new Float32Array(nv * 3), U = new Float32Array(nv * 2), S = new Uint8Array(nv * 4), C = new Uint8Array(nv * 4); for (let i = 0; i < nv; i++) { for (let k = 0; k < 3; k++) { P[i * 3 + k] = V[i * 8 + k]; Nn[i * 3 + k] = V[i * 8 + 3 + k]; } U[i * 2] = V[i * 8 + 6]; U[i * 2 + 1] = V[i * 8 + 7]; for (let k = 0; k < 4; k++) { S[i * 4 + k] = A[i * 8 + k]; C[i * 4 + k] = A[i * 8 + 4 + k]; } }
    this.geoData = { P, Nn, U, S, C, I };
  }
  addInstances(l: CrowdInstance[]) { for (const i of l) this.list.push(i); }
  /** Builds the GPU buffers. Call once after load() and all addInstances(). */
  finalize() {
    const { J } = this, n = (this.count = this.list.length); if (!n) return; const NB = J.bones.length, arch = J.arch, byUse: Record<string, number[]> = {}; arch.forEach((a, i) => a.use.forEach((u) => (byUse[u] ??= []).push(i)));
    const inst = new Float32Array(n * NI * 4), st = new Float32Array(n * NS * 4), cnt = new Uint32Array(arch.length), col = new THREE.Color(), lin = (h) => { col.setHex(h, THREE.SRGBColorSpace); return [col.r, col.g, col.b]; }, lumLin = (c) => { const f = (v) => Math.pow(v, 2.2); return 0.3 * f(c[0]) + 0.59 * f(c[1]) + 0.11 * f(c[2]); };
    const teams = this.opt.teams ?? [], share = this.opt.teamShare ?? 0.15; /* washed cotton, not fresh paint */ const wash = (c, s, v = 1) => { const l = 0.3 * c[0] + 0.59 * c[1] + 0.11 * c[2]; return c.map((x) => (l + (x - l) * s) * v); };
    this.list.forEach((p, i) => {
      const r = new Rng(p.seed * 7 + 13), use = byUse[p.type] ?? byUse.stand, a = use[r.int(use.length)], A = arch[a], o = i * NI * 4; cnt[a]++; const jit = (c, k) => { const v = 1 + r.range(-k, k); return c.map((x) => Math.min(1, x * v * (1 + r.range(-0.04, 0.04)))); };
      const team = teams.length && r.next() < (p.type === 'crew' ? 1 : p.type === 'flag' ? 0.75 : share) ? teams[r.int(teams.length)] : null; let top = jit(lin(r.weighted(TOPS)), 0.12), bot = jit(lin(r.weighted(BOTTOMS)), 0.15), acc = jit(lin(r.weighted(TOPS)), 0.1), kt = 1, kb = 1;
      if (team) { top = lin(team.colors[0]); acc = lin(team.colors[Math.min(1, team.colors.length - 1)]); } else if (r.next() < 0.3 && p.type !== 'marshal') kt = 0; if (r.next() < 0.45 && p.type !== 'marshal' && p.type !== 'crew') kb = 0;
      if (p.type !== 'crew' && p.type !== 'flag') { top = wash(top, 0.66, team ? 0.8 : 0.92); acc = wash(acc, 0.72, 0.9); bot = wash(bot, 0.85); } if (p.type === 'marshal') { top = jit(lin(0xf0641a), 0.06); bot = top.map((x) => x * 0.96); acc = lin(0xf4f4f0); } if (p.type === 'photographer') { top = lin(r.pick([0x1f8f5a, 0x2a62b0, 0x7a7f86])); bot = lin(0x24262b); kt = kb = 1; acc = lin(0x1a1b1e); } if (p.type === 'crew') { bot = lin(0x1a1c22); kb = 1; acc = team ? lin(team.colors[0]) : acc; }
      if (p.top !== undefined) { top = lin(p.top); kt = 1; } if (p.bottom !== undefined) { bot = lin(p.bottom); kb = 1; } if (p.accent !== undefined) acc = lin(p.accent);
      const h = A.g === 'f' ? 1 + r.gauss() * 0.028 : 1 + r.gauss() * 0.03; let props = 0; const cap = p.type === 'marshal' ? 0 : p.type === 'crew' ? 0.7 : team ? 0.6 : A.g === 'f' ? 0.14 : 0.3; if (r.next() < cap && A.id !== 'Construction_Male_03') props |= 2; if (r.next() < (p.type === 'marshal' ? 0.25 : 0.55)) props |= 32; if (p.type === 'flag') props |= 4; if (p.type === 'photographer') props |= 16;
      const sk = r.range(0.72, 1.12), hr = lin(r.weighted(HAIR)); inst.set([p.x, p.y, p.z, p.yaw, r.next(), TYPE[p.type], a, h, ...top, kt / Math.max(0.01, lumLin(A.mean.top)), ...bot, kb / Math.max(0.01, lumLin(A.mean.bottom)), ...acc, props, sk * (1 + r.range(-0.03, 0.05)), sk, sk * (1 - r.range(0, 0.06)), hr[0] * 0.299 + hr[1] * 0.587 + hr[2] * 0.114 > 0.12 && A.g === 'm' ? -1 : r.next()], o);
      // hair colour is packed into the w of the skin factor as an index
      inst[o + 23] = r.next() < 0.55 ? 0 : 1 + r.int(HAIR.length); st.set([0, 0, -1, r.next() * 7, 0, 0, 0, r.next() * 5, -10, 0, 0, 0], i * NS * 4);
    });
    // draw arguments: archetype x lod
    const nb = arch.length * LODS, draw = new Uint32Array(nb * 5); let slot = 0; for (let a = 0; a < arch.length; a++) for (let l = 0; l < LODS; l++) { const b = a * LODS + l, [ic, fi, bv] = J.bins[b]; draw.set([ic, 0, fi, bv, slot], b * 5); slot += cnt[a]; }
    const bake = bakeCrowdClips(this.lib.rig, J.bones); const S = (arr, k, type) => new THREE.StorageBufferAttribute(arr, k); const aInst = S(inst, 4), aState = S(st, 4), aPal = S(new Float32Array(n * 2 * NB * 12), 4), aAnim = S(bake.data, 4), aVis = S(new Uint32Array(Math.max(4, slot)), 1); this.drawAttr = new THREE.IndirectStorageBufferAttribute(draw, 5);
    this.ctx = new Float32Array(CTX * 4); this.ctxAttr = S(this.ctx, 4); this.ctx.set(bake.rows, 34 * 4); (['m', 'f'] as const).forEach((g, gi) => J.bones.forEach((b, k) => { const p = J.rest[g]?.[b] ?? [0, 0, 0]; this.ctx.set([...p, 0], (66 + gi * NB + k) * 4); })); arch.forEach((a, i) => { this.ctx[(110 + i) * 4] = a.g === 'f' ? 1 : 0; });
    const nInst = aInst.count, sInst = () => storage(aInst, 'vec4', nInst).toReadOnly(), sPal = (ro) => { const s = storage(aPal, 'vec4', aPal.count); return ro ? s.toReadOnly() : s; };
    const drawA = storage(this.drawAttr, 'uint', nb * 5).toAtomic(), help = wgsl(crowdWGSL.helpers);
    const resetFn = wgslFn(crowdWGSL.reset), simFn = wgslFn(crowdWGSL.sim, [help]);
    this.nReset = resetFn({ draw: drawA, i: instanceIndex }).compute(nb).setName('Crowd reset');
    this.nSim = simFn({ inst: sInst(), state: storage(aState, 'vec4', aState.count), pal: sPal(false), anim: storage(aAnim, 'vec4', aAnim.count).toReadOnly(), vis: storage(aVis, 'uint', aVis.count), draw: drawA, ctx: storage(this.ctxAttr, 'vec4', CTX).toReadOnly(), i: instanceIndex }).compute(n, [64]).setName('Crowd simulate');
    // geometry shared by a near (casts shadows) and a far mesh
    const mk = (lods: number[]) => { const g = new THREE.BufferGeometry(), d = this.geoData; g.setAttribute('position', d.aP ??= new THREE.BufferAttribute(d.P, 3)); g.setAttribute('normal', d.aN ??= new THREE.BufferAttribute(d.Nn, 3)); g.setAttribute('uv', d.aU ??= new THREE.BufferAttribute(d.U, 2)); g.setAttribute('skin', d.aS ??= new THREE.Uint8BufferAttribute(d.S, 4)); g.setAttribute('vc', d.aC ??= new THREE.Uint8BufferAttribute(d.C, 4, true)); g.setIndex(d.aI ??= new THREE.BufferAttribute(d.I, 1)); const off = []; for (let a = 0; a < arch.length; a++) for (const l of lods) off.push((a * LODS + l) * 20); g.setIndirect(this.drawAttr, off); g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), Infinity); return g; };
    const mat = this.material(storage(aVis, 'uint', aVis.count).toReadOnly(), sInst(), sPal(true), NB);
    for (const [name, lods, sh] of [['near', [0, 1], this.opt.castShadow ?? true], ['far', [2, 3], false]] as const) { const m = new THREE.Mesh(mk([...lods]), mat); m.name = 'Crowd ' + name; m.frustumCulled = false; m.castShadow = sh; m.receiveShadow = true; this.meshes.push(m); this.root.add(m); }
    this.ready = true;
  }
  private material(vis, inst, pal, NB) {
    const m = new THREE.MeshStandardNodeMaterial(); const v = vis.element(instanceIndex), id = v.bitAnd(uint(0xfffff)), props = v.shiftRight(uint(20)), sk = attribute('skin', 'uvec4'), vc = attribute('vc', 'vec4'), U = attribute('uv', 'vec2'), I = (k) => inst.element(id.mul(uint(NI)).add(uint(k)));
    const mode = vc.w.mul(255).round();
    const place = (p, base) => { const q = vec4(p, 1), j0 = base.add(sk.x.mul(uint(3))), j1 = base.add(sk.y.mul(uint(3))), w = float(sk.z).div(255); const r = (k) => mix(pal.element(j1.add(uint(k))), pal.element(j0.add(uint(k))), w); return [r(0), r(1), r(2), q]; };
    const base = id.mul(uint(2)).add(this.parity).mul(uint(NB * 3)), basePrev = id.mul(uint(2)).add(uint(1).sub(this.parity)).mul(uint(NB * 3));
    const flap = Fn(([p, t]) => { const u = U.x, ph = float(id).mul(1.7), k = u.mul(0.06).add(0.01); const w = sin(u.mul(7).sub(t.mul(10)).add(ph)).mul(k).add(sin(u.mul(11).sub(t.mul(14.3)).add(U.y.mul(2)).add(ph)).mul(k).mul(0.45)); return p.add(attribute('normal', 'vec3').mul(w).mul(select(attribute('normal', 'vec3').y.abs().greaterThan(2), 0, 1))); });
    m.positionNode = Fn(() => {
      const isFlag = mode.equal(3), p0 = attribute('position', 'vec3'), pNow = select(isFlag, flap(p0, this.uTime), p0), show = sk.w.equal(uint(0)).or(props.shiftRight(sk.w.sub(uint(1))).bitAnd(uint(1)).equal(uint(1)));
      const [a, b, c, q] = place(pNow, base); const a0 = a.toVar(), b0 = b.toVar(), c0 = c.toVar(); const wp = vec3(dot(a0, q), dot(b0, q), dot(c0, q)); const n = attribute('normal', 'vec3'); normalLocal.assign(normalize(vec3(dot(a0.xyz, n), dot(b0.xyz, n), dot(c0.xyz, n))));
      const [pa, pb, pc] = place(pNow, basePrev); positionPrevious.assign(vec3(dot(pa, q), dot(pb, q), dot(pc, q))); return select(show, wp, I(0).xyz.sub(vec3(0, 3, 0)));
    })();
    // --- surface
    const layer = varying(int(I(1).z.add(0.5))).setInterpolation('flat'), top = varying(I(2)), bot = varying(I(3)), acc = varying(I(4)), skn = varying(I(5)), vcol = varying(vc), h = varying(attribute('position', 'vec3').y), type = varying(I(1).y);
    const T = texture(this.tex.alb, uv()).depth(layer), K = texture(this.tex.mask, uv()).depth(layer);
    m.colorNode = Fn(() => {
      const c = T.rgb.toVar(), k = K.toVar(), lum = dot(c, vec3(0.3, 0.59, 0.11)).toVar(); const md = vcol.w.mul(255).round();
      c.assign(mix(c, top.xyz.mul(clamp(lum.mul(top.w), 0.12, 1.9)), k.x.mul(step(0.0001, top.w)))); c.assign(mix(c, bot.xyz.mul(clamp(lum.mul(bot.w), 0.12, 1.9)), k.y.mul(step(0.0001, bot.w)))); c.assign(mix(c, c.mul(skn.xyz), k.z));
      const f = uv(), stripe = floor(f.x.mul(2.999)), fl = select(stripe.equal(1), vec3(0.9), select(stripe.equal(0), top.xyz, acc.xyz)); const chk = floor(f.x.mul(8)).add(floor(f.y.mul(6))).mod(2); const flag = select(fract(skn.x.mul(91.7)).lessThan(0.22), vec3(chk.mul(0.85).add(0.03)), fl);
      return select(md.equal(0), c, select(md.equal(1), vcol.xyz.pow(2.2), select(md.equal(2), acc.xyz.mul(vcol.xyz), flag)));
    })();
    m.roughnessNode = mix(float(0.86), float(0.58), K.z.mul(step(vcol.w, 0.001))); m.metalnessNode = float(0);
    const seat = step(type, 0.5); m.aoNode = mix(mix(0.62, 0.4, seat), float(1), smoothstep(0.0, 1.25, h)); return m;
  }
  /** Advances and culls the crowd. Must run once per rendered frame, before rendering. */
  update(c: CrowdContext) {
    if (!this.ready) return; const X = this.ctx, dt = this.last < 0 ? 0 : Math.min(0.1, Math.max(0, c.time - this.last)); this.last = c.time; this.frame++; this.parity.value = this.frame & 1; this.uTime.value = c.time; const cam = c.camera; cam.updateMatrixWorld(); const H = c.height ?? this.lib.opt.renderer.domElement.height;
    X.set([c.time, dt, c.excitement, this.frame & 1], 0); const e = cam.matrixWorld.elements; X.set([e[12], e[13], e[14], (H * 0.5) * cam.projectionMatrix.elements[5]], 4); this.frustum.setFromProjectionMatrix(this.pm.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse), cam.coordinateSystem); this.frustum.planes.forEach((p, i) => X.set([p.normal.x, p.normal.y, p.normal.z, p.constant], (2 + i) * 4));
    const nc = Math.min(MAXCAR, c.cars.length), nh = Math.min(MAXHOT, c.hotspots.length), L = this.opt.lodPixels ?? [100, 48, 17]; X.set([nc, nh, this.frame, this.count], 32); X.set([...L, this.opt.maxDistance ?? 900], 36); for (let i = 0; i < nc; i++) { const k = c.cars[i]; X.set([k.pos.x, k.pos.y, k.pos.z, k.speed], (10 + i) * 4); } for (let i = 0; i < nh; i++) { const k = c.hotspots[i]; X.set([k.pos.x, k.pos.y, k.pos.z, k.strength], (26 + i) * 4); }
    this.ctxAttr.needsUpdate = true; const R = this.lib.opt.renderer; R.compute([this.nReset, this.nSim]);
  }
  /** Reads back the draw arguments (tests only): instances and triangles per LOD. */
  async stats() { const b = new Uint32Array(await this.lib.opt.renderer.getArrayBufferAsync(this.drawAttr)); const r = { inst: [0, 0, 0, 0], tris: [0, 0, 0, 0] }; for (let i = 0; i < b.length / 5; i++) { r.inst[i % LODS] += b[i * 5 + 1]; r.tris[i % LODS] += (b[i * 5 + 1] * b[i * 5]) / 3; } return r; }
}
