// @ts-nocheck
import * as THREE from 'three/webgpu';
import { Fn, vec2, vec3, vec4, float, int, ivec2, uniform, texture, textureLoad, shadow, renderGroup, screenCoordinate, positionWorld, normalWorld, max, min, mix, select, smoothstep, dot, clamp, interleavedGradientNoise, vogelDiskSample, abs, If } from 'three/tsl';
/** object layers used to choose what each shadow map contains */
export const SL = { STATIC: 7, DYNAMIC: 6, HERO: 8 } as const;
class Lw extends THREE.Object3D { target = new THREE.Object3D(); castShadow = true; shadow: any; isLight = false; }
const NOISE = uniform(0).setGroup(renderGroup);
interface MapDef { name: string; size: number; width: number; depth: number; layers: number[]; bits16: boolean; taps: number; blockers: number; search: number; minR: number; bias: number; nbias: number }

/**
 * Sun visibility from four maps: the whole circuit once (static), a sharp static map around the camera (redrawn when the camera has moved),
 * moving things every frame, and the hero car every frame. Penumbra grows with blocker distance like the real 0.53 degree sun.
 */
export class SunShadowNode extends THREE.ShadowBaseNode {
  static get type() { return 'SunShadowNode'; }
  maps: Record<string, { def: MapDef; lw: Lw; node: any; on: any; center: THREE.Vector3; uW: any }> = {}; dir = new THREE.Vector3(); frame = 0; ground = 4; private q = new THREE.Quaternion(); private ax = new THREE.Vector3(); private ay = new THREE.Vector3(); staticDirty = true; nearStep = 14; holder = new THREE.Group();
  constructor(light, dir: THREE.Vector3, tier = 2) {
    super(light); this.dir.copy(dir); this.holder.name = 'sun-shadow-rig'; const m = new THREE.Matrix4().lookAt(dir, new THREE.Vector3(), new THREE.Vector3(0, 1, 0)); this.ax.setFromMatrixColumn(m, 0); this.ay.setFromMatrixColumn(m, 1);
    const big = [3072, 4096, 8192, 8192][tier], nearS = [1536, 2048, 3072, 4096][tier], dyn = [1024, 1536, 2048, 2048][tier];
    this.add({ name: 'far', size: big, width: 1640, depth: 1500, layers: [SL.STATIC], bits16: true, taps: 4, blockers: 0, search: 0, minR: 1.1, bias: .0004, nbias: .28 }, new THREE.Vector3(90, 30, -40));
    this.add({ name: 'near', size: nearS, width: 92, depth: 420, layers: [SL.STATIC], bits16: false, taps: 8, blockers: 5, search: .32, minR: .9, bias: .00006, nbias: .022 }, new THREE.Vector3());
    this.add({ name: 'dyn', size: dyn, width: 110, depth: 420, layers: [SL.DYNAMIC], bits16: false, taps: 6, blockers: 4, search: .06, minR: .8, bias: .00005, nbias: .02 }, new THREE.Vector3());
    this.add({ name: 'hero', size: 1024, width: 7.6, depth: 60, layers: [SL.HERO], bits16: false, taps: 8, blockers: 5, search: .018, minR: .9, bias: .00012, nbias: .004 }, new THREE.Vector3());
  }
  private add(def: MapDef, c: THREE.Vector3) {
    const lw = new Lw(); const sh: any = new THREE.DirectionalLight().shadow; sh.mapSize.set(def.size, def.size); sh.bias = 0; sh.normalBias = 0; sh.autoUpdate = false; sh.needsUpdate = true; const cam = sh.camera; cam.left = cam.bottom = -def.width / 2; cam.right = cam.top = def.width / 2; cam.near = 1; cam.far = def.depth; cam.updateProjectionMatrix(); cam.layers.disableAll(); for (const l of def.layers) cam.layers.enable(l);
    lw.shadow = sh; const uW = uniform(def.width).setGroup(renderGroup), on = uniform(1).setGroup(renderGroup); sh.filterNode = this.filter(def, uW); const node = shadow(lw, sh); const orig = node.setupRenderTarget.bind(node); node.setupRenderTarget = (s, b) => { const r = orig(s, b); if (def.bits16) { r.depthTexture.type = THREE.UnsignedShortType; r.depthTexture.format = THREE.DepthFormat; } return r; };
    this.maps[def.name] = { def, lw, node, on, center: c.clone(), uW }; this.holder.add(lw, lw.target); this.place(def.name, c);
  }
  /** depth runs backwards here (1 at the sun, 0 at the far end), as everywhere in this renderer */
  private filter(def: MapDef, uW) {
    return Fn(({ depthTexture, shadowCoord }) => {
      const uvw = shadowCoord, rot = interleavedGradientNoise(screenCoordinate.xy.add(NOISE.mul(5.588238))).mul(6.2831853).toConst(), z = uvw.z.toConst(); const texel = float(1 / def.size), r = float(def.minR / def.size).toVar();
      if (def.blockers) { let sum = float(0).toVar(), n = float(0).toVar(); const sr = float(def.search).div(uW); for (let i = 0; i < def.blockers; i++) { const o = vogelDiskSample(int(i), int(def.blockers), rot).mul(sr); const d = textureLoad(depthTexture, ivec2(uvw.xy.add(o).clamp(0, .9999).mul(def.size))).r; const hit = d.greaterThan(z.add(def.bias)); sum.addAssign(select(hit, d.sub(z), 0)); n.addAssign(select(hit, 1, 0)); } const pen = sum.div(max(n, 1)).mul(def.depth).mul(.0046).div(uW); r.assign(clamp(pen, texel.mul(def.minR), float(def.search * 1.3).div(uW))); }
      let s: any = float(0); for (let i = 0; i < def.taps; i++) s = s.add(texture(depthTexture, uvw.xy.add(vogelDiskSample(int(i), int(def.taps), rot).mul(r))).compare(z.add(def.bias))); /* behind the far end nothing is known: lit */ return select(z.lessThan(0), float(1), s.div(def.taps));
    });
  }
  /** centre a map on a world point, snapped to its texel grid */
  place(name: string, c: THREE.Vector3, width?: number) {
    const m = this.maps[name], d = m.def; if (width && Math.abs(width - m.uW.value) > .01) { const cam = m.lw.shadow.camera; cam.left = cam.bottom = -width / 2; cam.right = cam.top = width / 2; cam.updateProjectionMatrix(); m.uW.value = width; }
    const t = m.uW.value / d.size, a = Math.round(c.dot(this.ax) / t) * t, b = Math.round(c.dot(this.ay) / t) * t, w = c.dot(this.dir); const p = m.lw.target.position.set(0, 0, 0).addScaledVector(this.ax, a).addScaledVector(this.ay, b).addScaledVector(this.dir, w); m.lw.position.copy(p).addScaledVector(this.dir, d.depth * .62); m.center.copy(c); m.lw.updateMatrixWorld(); m.lw.target.updateMatrixWorld(); m.lw.shadow.needsUpdate = true;
  }
  refreshStatic() { this.staticDirty = true; }
  /** once per frame before rendering. focus: what the camera looks at up close; ahead: unit view direction */
  tick(cam: THREE.Camera, ahead: THREE.Vector3, hero: THREE.Vector3 | null, dynCenter: THREE.Vector3, dynWidth = 110, heroWidth = 7.6) {
    this.frame++; NOISE.value = this.frame % 64; if (this.staticDirty) { this.staticDirty = false; this.maps.far.lw.shadow.needsUpdate = true; this.maps.near.lw.shadow.needsUpdate = true; }
    const n = this.maps.near, c = this.tmp.copy(cam.position).addScaledVector(ahead, 26); c.y = cam.position.y - 1; if (c.distanceToSquared(n.center) > this.nearStep ** 2) this.place('near', c);
    this.place('dyn', dynCenter, dynWidth); this.maps.hero.on.value = hero ? 1 : 0; if (hero) this.place('hero', hero, heroWidth);
  }
  private tmp = new THREE.Vector3();
  setup(builder) {
    const M = this.maps; return Fn((b) => {
      this.setupShadowPosition(b); const P = positionWorld, N = normalWorld; const inside = (m, pad) => { const dx = P.sub(uniform(m.lw.target.position).setGroup(renderGroup)); const a = abs(dot(dx, vec3(this.ax.x, this.ax.y, this.ax.z))), q = abs(dot(dx, vec3(this.ay.x, this.ay.y, this.ay.z))); return max(a, q).div(m.uW.mul(.5)).oneMinus().mul(pad).clamp(0, 1); };
      const kn = inside(M.near, 9).toVar(), kf = inside(M.far, 20).toVar(), kd = inside(M.dyn, 20).toVar(), kh = inside(M.hero, 20).mul(M.hero.on).toVar(), lit = float(1).toVar();
      /* every map is only read where it covers the surface, and the moving things only where the sun reaches at all */
      If(kn.lessThan(1).and(kf.greaterThan(0)), () => { lit.assign(mix(float(1), float(M.far.node), kf)); }); If(kn.greaterThan(0), () => { lit.assign(mix(lit, float(M.near.node), kn)); });
      If(lit.greaterThan(.002).and(kd.greaterThan(0)), () => { lit.mulAssign(float(M.dyn.node)); }); If(lit.greaterThan(.002).and(kh.greaterThan(0)), () => { lit.mulAssign(float(M.hero.node)); }); return lit;
    })();
  }
  setupShadowPosition(builder) { super.setupShadowPosition?.(builder); }
}
