import * as THREE from 'three/webgpu';
import { caster } from '../render/seen'; import { SL } from '../render/SunShadow';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { KTX2Loader } from 'three/examples/jsm/loaders/KTX2Loader.js';
import { ArmRig, HP } from './ArmRig';
import { DashDisplay, activeFlag, shiftLights } from './DashDisplay';
import { addTangents, mergePieces, renameAttr, type Piece } from './geometry';
import { buildMaterials, shared, OPEN } from './materials';
import { LAYER_FIRST_PERSON, MirrorRig } from './Mirrors';
import { defaultState, type CockpitState } from './types';

export interface CockpitOptions { renderer?: any; baseUrl?: string; ktx2?: KTX2Loader; transcoderPath?: string; mirrors?: boolean; mirrorSize?: [number, number]; anisotropy?: number; driver?: boolean; }
const TEX: [string, boolean][] = [['carbon', false], ['suit_fabric', false], ['glove_fabric', false], ['suit_mask', false], ['suit_nrm', false], ['glove_mask', false], ['glove_nrm', false], ['suede', false], ['grip', false], ['webbing', false], ['grunge', false], ['wheel_labels', true], ['helmet_art', true], ['visor_grime', false]];
/** size of the lit area on the wheel face in mm: width, height, centre u, centre v */
const ACTIVE = [95, 53.86, 0, 31];
const m0 = new THREE.Matrix4(), m1 = new THREE.Matrix4(), q0 = new THREE.Quaternion(), q1 = new THREE.Quaternion(), v0 = new THREE.Vector3(), v1 = new THREE.Vector3(), ONE = new THREE.Vector3(1, 1, 1), ZERO = new THREE.Vector3();
async function adapterSupport() { try { const a = await (navigator as any).gpu.requestAdapter(); return { isWebGPURenderer: true, hasFeature: (f: string) => a.features.has(f) || (f === 'texture-compression-s3tc' && a.features.has('texture-compression-bc')) }; } catch { return { isWebGPURenderer: true, hasFeature: () => false }; } }
let sharedLoader: KTX2Loader | null = null;

const SHADE = new THREE.MeshBasicNodeMaterial();
/** Cockpit interior, steering wheel, driver and helmet view of the player's car. Parent `root` to the sprung body (car-local frame). */
export class Cockpit {
  readonly root = new THREE.Group(); readonly state: CockpitState = defaultState(); readonly dash = new DashDisplay(); mirrors: MirrorRig | null = null; rig!: ArmRig; mats: any; textures: Record<string, THREE.Texture> = {};
  /** helmet interior; follows the camera given to update()/followCamera() */
  readonly helmetView = new THREE.Group(); helmet!: THREE.Object3D; bones: Record<string, THREE.Object3D> = {}; meshes: Record<string, THREE.Mesh> = {};
  /** screen and LED emission in scene-linear units for full sun; scaled by state.ambient */
  displayGain = 1.5; ledGain = 11; loaded = false; firstPerson = 0;
  private opt: CockpitOptions; private raise = 0; private boost = 0; private pull = [0, 0]; private gear = 0; private rest: Record<string, THREE.Matrix4> = {}; private camera: THREE.PerspectiveCamera | null = null; private leds = new Float32Array(45); private amb = 1; private knob = { DIFF: 4, STRAT: 6, HARV: 7 } as Record<string, number>; private press: Record<string, number> = { RADIO: 0, BOOST: 0, OVT: 0, AERO: 0 }; private trim = new THREE.Vector3(); private lastAero: any; private wheel = new THREE.Quaternion();
  constructor(opt: CockpitOptions = {}) { this.opt = opt; this.root.name = 'cockpit_root'; this.helmetView.name = 'helmet_view'; this.helmetView.visible = false; this.root.add(this.helmetView); }

  async load(manager?: THREE.LoadingManager): Promise<void> {
    const o = this.opt, base = o.baseUrl ?? '/assets/cockpit/', gl = new GLTFLoader(manager); let kt = o.ktx2 || sharedLoader; if (!kt) { kt = sharedLoader = new KTX2Loader(manager); kt.setTranscoderPath(o.transcoderPath ?? base + 'basis/'); kt.detectSupport(o.renderer?.backend && o.renderer._initialized !== false ? o.renderer : (await adapterSupport()) as any); }
    const glb = (n: string) => gl.loadAsync(base + n).then((g) => g.scene), tex = TEX.map(async ([n, srgb]) => { const t = await kt!.loadAsync(`${base}tex/${n}.ktx2`); t.wrapS = t.wrapT = n === 'wheel_labels' || n === 'helmet_art' || n === 'visor_grime' ? THREE.ClampToEdgeWrapping : THREE.RepeatWrapping; t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace; t.anisotropy = o.anisotropy ?? 8; t.minFilter = THREE.LinearMipmapLinearFilter; this.textures[n] = t; });
    const [ck, dr, hi] = await Promise.all([glb('cockpit.glb'), o.driver === false ? null : glb('driver.glb'), glb('helmet_interior.glb'), DashDisplay.loadFont(base), ...tex] as any[]) as THREE.Group[];
    this.mats = buildMaterials(this.textures); this.mats.setDash(this.dash.texture, ACTIVE); shared.reversed.value = o.renderer?.reversedDepthBuffer ? 1 : 0; this.buildCockpit(ck); if (dr) this.buildDriver(dr); this.buildHelmetView(hi); await Promise.all(this.jobs);
    if (o.mirrors !== false) { this.mirrors = new MirrorRig(o.mirrorSize); this.mirrors.glass = [this.meshes.mirror_glass_L, this.meshes.mirror_glass_R]; this.mirrors.glass.forEach((g: any, i) => { g.material = this.mats.mirror(this.mirrors!.textures[i], true); }); }
    this.setFirstPerson(this.firstPerson); this.loaded = true; this.update(this.state, 1 / 60);
  }
  private buildCockpit(ck: THREE.Group) {
    ck.updateMatrixWorld(true); const groups: Record<string, Piece[]> = {}, boneNodes: THREE.Object3D[] = []; const idx = new Map<THREE.Object3D, number>(); const add = (n: THREE.Object3D) => { if (!idx.has(n)) { idx.set(n, boneNodes.length); boneNodes.push(n); } return idx.get(n)!; };
    add(ck.getObjectByName('cockpit') || ck); const sw = ck.getObjectByName('steering_wheel')!; add(sw); const moving = /^(btn_|knob_|paddle_)/;
    ck.traverse((o: any) => {
      if (!o.isMesh) return; const holder = o.parent && moving.test(o.parent.name) ? o.parent : o, name: string = holder.name, slot = o.material.name; if (/^mirror_glass/.test(name)) { o.geometry.computeBoundingSphere(); this.meshes[name] = o; return; }
      let inWheel = false; for (let p = o; p; p = p.parent) if (p === sw) inWheel = true; const bone = moving.test(name) ? add(holder) : inWheel ? 1 : 0, led = /^led_/.test(name) ? +name.slice(4) : /^flag_led_/.test(name) ? 15 + (name[9] === 'R' ? 3 : 0) + +name[10] : undefined; const to = slotTarget(slot); (groups[to] ||= []).push({ geo: o.geometry, slot, matrix: o.matrixWorld.clone(), bone, led });
    });
    const bones = boneNodes.map((n) => { const b = new THREE.Bone(); b.name = n.name; b.matrixAutoUpdate = false; b.matrix.copy(n.matrixWorld); this.rest[n.name] = n.matrixWorld.clone(); this.bones[n.name] = b; this.root.add(b); return b; }), inv = boneNodes.map((n) => n.matrixWorld.clone().invert()), sk = new THREE.Skeleton(bones as any, inv);
    for (const to in groups) { const g = mergePieces(groups[to], true, ['uber', 'carbon', 'screen'].includes(to)), m = new THREE.SkinnedMesh(g, this.mats[to]); m.name = 'cockpit_' + to; m.bindMode = THREE.AttachedBindMode as any; m.bind(sk, new THREE.Matrix4()); m.frustumCulled = false; m.castShadow = to !== 'led' && to !== 'screen'; m.receiveShadow = true; this.meshes[to] = m; this.root.add(m); }
    this.stand(Object.keys(groups).map((k) => this.meshes[k] as any).filter((m) => m.castShadow), .1, .003, 'cockpit_shadow');
    for (const n of ['mirror_glass_L', 'mirror_glass_R']) { const m: any = this.meshes[n]; m.material = this.mats.mirror(null, true); m.receiveShadow = false; m.castShadow = false; this.root.attach(m); m.name = n; }
  }
  /** a light copy casts the shadow instead of the detailed parts, which all hang on the same skeleton */
  private jobs: Promise<void>[] = [];
  private stand(from: THREE.SkinnedMesh[], keep: number, err: number, name: string) {
    this.jobs.push(caster(from.map((m) => m.geometry), keep, err).then((g) => { const a = from[0], m = new THREE.SkinnedMesh(g, SHADE); m.name = name; m.bindMode = a.bindMode; m.bind(a.skeleton, a.bindMatrix); m.position.copy(a.position); m.quaternion.copy(a.quaternion); m.scale.copy(a.scale); m.frustumCulled = false; m.castShadow = true; m.receiveShadow = false; m.layers.set(SL.HERO); a.parent!.add(m); for (const o of from) o.castShadow = false; }));
  }
  private buildDriver(dr: THREE.Group) {
    this.root.add(dr); dr.name = 'driver'; this.rig = new ArmRig(dr); const helm = this.helmet = dr.getObjectByName('helmet')!, head = dr.getObjectByName('head')!; dr.updateMatrixWorld(true);
    dr.traverse((o: any) => { if (o.isSkinnedMesh) { addTangents(o.geometry); renameAttr(o.geometry, '_ao', 'ao'); const c = o.geometry.getAttribute('color'); if (c) { const a = new Uint8Array(c.count * 4); for (let i = 0; i < c.count; i++) { a[i * 4] = Math.round(255 * Math.sqrt(c.getX(i))); a[i * 4 + 1] = Math.round(255 * Math.sqrt(c.getY(i))); a[i * 4 + 2] = Math.round(255 * Math.sqrt(c.getZ(i))); a[i * 4 + 3] = 255; } o.geometry.setAttribute('col', new THREE.BufferAttribute(a, 4, true)); o.geometry.deleteAttribute('color'); } o.material = this.mats[o.material.name]; o.frustumCulled = false; o.castShadow = o.receiveShadow = true; this.meshes[o.name] = o; } });
    dr.traverse((o: any) => { if (o.isSkinnedMesh && !o.userData.stand) this.stand([o], .2, .002, o.name + '_shadow'); });
    // rigid parts: merge what hangs below the head and below the chest into a few meshes
    for (const [node, tag] of [[helm, 'helmet'], [dr.getObjectByName('hans')!, 'hans']] as [THREE.Object3D, string][]) { const by: Record<string, Piece[]> = {}, inv = node.matrixWorld.clone().invert(), kill: any[] = []; node.traverse((o: any) => { if (!o.isMesh) return; kill.push(o); const s = o.material.name; let to = slotTarget(s); if (tag === 'helmet' && !['helmet_paint', 'visor'].includes(to)) to = 'helmet_parts'; (by[to] ||= []).push({ geo: ensureUV(o.geometry), slot: s, matrix: m0.multiplyMatrices(inv, o.matrixWorld).clone(), bone: 0 }); }); const holder = new THREE.Group(); holder.name = tag + '_merged'; for (const to in by) { const g = mergePieces(by[to], false, ['uber', 'carbon'].includes(to)); if (to === 'helmet_paint') { const p = g.getAttribute('prm'), a = new Float32Array(p.count); for (let i = 0; i < p.count; i++) a[i] = p.getZ(i); g.setAttribute('ao', new THREE.BufferAttribute(a, 1)); } const m = new THREE.Mesh(g, this.mats[to]); m.name = tag + '_' + to; m.castShadow = true; m.receiveShadow = true; m.frustumCulled = false; if (tag === 'helmet') m.layers.set(LAYER_FIRST_PERSON); this.meshes[m.name] = m; holder.add(m); if (to === 'visor') m.name = 'visor'; } for (const k of kill) k.removeFromParent(); node.add(holder); } void head;
  }
  private buildHelmetView(hi: THREE.Group) { hi.traverse((o: any) => { if (!o.isMesh) return; renameAttr(o.geometry, '_soft', 'soft'); o.material = this.mats[o.material.name] || this.mats[o.name]; o.frustumCulled = false; o.castShadow = false; o.receiveShadow = false; o.renderOrder = o.name === 'visor_inner' ? 900 : 1000; o.layers.set(LAYER_FIRST_PERSON); this.meshes[o.name] = o; }); this.helmetView.add(hi); }

  /** 0 = seen from outside (helmet on), 1 = eyes inside the helmet. Values between fade the helmet out and its interior in. */
  setFirstPerson(k: number) { this.firstPerson = k = Math.max(0, Math.min(1, k)); shared.helmetFade.value = 1 - Math.min(1, k / .7); shared.trimFade.value = Math.max(0, Math.min(1, (k - .45) / .55)); if (this.helmet) this.helmet.visible = k < .7; this.helmetView.visible = k > .45; }
  /** left arm celebration, 0..1 */
  raiseHand(k: number) { this.raise = Math.max(0, Math.min(1, k)); }
  /** direction towards the sun in world space; keeps fibre highlights and visor glare consistent with the scene light */
  sunWorld = new THREE.Vector3(-.6588, .7314, .1765);
  /** wire the first-person camera once; it needs layer 5 to see the helmet interior */
  setCamera(c: THREE.PerspectiveCamera) { this.camera = c; c.layers.enable(LAYER_FIRST_PERSON); }
  private followCamera() {
    const c = this.camera; if (!c || !this.helmetView.visible) return; m0.copy(this.root.matrixWorld).invert().multiply(c.matrixWorld); m0.decompose(this.helmetView.position, this.helmetView.quaternion, v0); const ty = Math.tan(c.fov * Math.PI / 360) / c.zoom, tx = ty * c.aspect; /* a little wider than life: the rim should be felt, not hide the road */ this.helmetView.scale.set((tx / .985) * 1.13, (ty / .5543) * 1.17, 1); this.helmetView.position.addScaledVector(v1.set(1, 0, 0).applyQuaternion(this.helmetView.quaternion), this.trim.x).addScaledVector(v1.set(0, 1, 0).applyQuaternion(this.helmetView.quaternion), this.trim.y);
  }
  update(s: Partial<CockpitState>, dt: number): void {
    const S = this.state; for (const k in s) if ((s as any)[k] !== undefined) (S as any)[k] = (s as any)[k]; if (!this.loaded) return; dt = Math.min(.1, Math.max(0, dt)); const t = S.time || 0, e = (r: number) => 1 - Math.exp(-dt * r), a = S.accelLocal || [0, 0, 0];
    // gear change: right hand pulls for an upshift, left hand for a downshift
    if (S.gear !== this.gear) { if (this.gear !== 0 || S.gear > 0) this.pull[S.gear > this.gear ? 1 : 0] = 1; this.gear = S.gear; } this.pull[0] = Math.max(0, this.pull[0] - dt / .16); this.pull[1] = Math.max(0, this.pull[1] - dt / .16); const bell = (x: number) => Math.sin(Math.PI * Math.pow(x, .75)), pl = [bell(this.pull[0]), bell(this.pull[1])];
    this.boost += ((S.deploy > .5 ? 1 : 0) - this.boost) * e(16); const load = Math.min(1.4, Math.hypot(a[0], a[2]) / 38), ang = S.steerWheelAngle || 0;
    // wheel and its moving parts
    this.wheel.setFromAxisAngle(HP.axis, ang); m1.makeRotationFromQuaternion(this.wheel); m0.makeTranslation(HP.wheel.x, HP.wheel.y, HP.wheel.z).multiply(m1).multiply(m1.makeTranslation(-HP.wheel.x, -HP.wheel.y, -HP.wheel.z)); const W = m0; shared.wheelX.value.set(-1, 0, 0).applyQuaternion(this.wheel); shared.wheelY.value.set(0, .944, .33).applyQuaternion(this.wheel);
    for (const n in this.bones) { const b = this.bones[n]; if (n === 'steering_wheel') { b.matrix.multiplyMatrices(W, this.rest[n]); continue; } const mt = /^(paddle|knob|btn)_(.*)$/.exec(n); if (!mt) continue; const L = m1.identity(); if (mt[1] === 'paddle') { const right = n.endsWith('R'), k = mt[2].startsWith('shift') ? pl[right ? 1 : 0] : 0; L.makeRotationY((right ? 1 : -1) * .085 * k); } else if (mt[1] === 'knob') L.makeRotationZ((this.knob[mt[2]] - KNOB0[mt[2]]) * Math.PI / 8); else { const tgt = mt[2] === 'BOOST' ? this.boost : 0; this.press[mt[2]] = Math.max(tgt, this.press[mt[2]] - dt * 6); L.makeTranslation(0, 0, .0016 * Math.min(1, this.press[mt[2]])); } b.matrix.multiplyMatrices(W, this.rest[n]).multiply(L); }
    if (this.rig) this.rig.update({ wheelAngle: ang, load, boost: this.boost, shiftUp: pl[1], shiftDown: pl[0], raise: this.raise, lean: -.0011 * (a[0] || 0), time: t }, dt);
    if (S.aeroMode !== this.lastAero) { if (this.lastAero !== undefined) this.press.AERO = 1; this.lastAero = S.aeroMode; }
    // light output. The panel dims itself in the tunnel but stays readable.
    this.amb += ((S.ambient ?? 1) - this.amb) * e(3.5); const am = this.amb; shared.display.value = this.displayGain * (.16 + .84 * am); shared.led.value = this.ledGain * (.14 + .86 * am); this.dash.update(S, dt); const pit = false; shiftLights(S.rpm, S.redline || 12600, t, this.leds, pit); const lc = this.mats.ledColors.array as THREE.Vector3[]; for (let i = 0; i < 15; i++) lc[i].fromArray(this.leds, i * 3);
    const f = activeFlag(S.flags), bl = Math.floor(t * 5) % 2 === 0; for (let i = 15; i < 21; i++) { const c = lc[i]; c.set(0, 0, 0); if (f === 'red') { if (bl) c.set(1, .012, .01); } else if (f === 'yellow' || f === 'doubleYellow' || f === 'sc' || f === 'vsc') { if (bl || f === 'vsc') c.set(1, .52, .01); } else if (f === 'blue') { if (bl) c.set(.05, .12, 1); } else if (f === 'green') c.set(.02, 1, .1); else if (f === 'white' || f === 'chequered') c.set(.7, .7, .7); }
    this.trim.x += (-(a[0] || 0) * .000022 - this.trim.x) * e(14); this.trim.y += ((a[2] || 0) * .000016 - this.trim.y) * e(14); this.root.updateWorldMatrix(true, false); this.root.getWorldQuaternion(q0).invert(); shared.sun.value.copy(this.sunWorld).applyQuaternion(q0).normalize(); if (this.camera) { this.mats.sunView.value.copy(this.sunWorld).transformDirection(this.camera.matrixWorldInverse); this.followCamera(); }
  }
  setKnob(name: 'DIFF' | 'STRAT' | 'HARV', position: number) { this.knob[name] = position; }
  dispose() { this.root.traverse((o: any) => { o.geometry?.dispose?.(); }); for (const k in this.textures) this.textures[k].dispose(); this.dash.dispose(); this.mirrors?.dispose(); }
}
const KNOB0: Record<string, number> = { DIFF: 4, STRAT: 6, HARV: 7 };
import { SLOTS } from './geometry';
const slotTarget = (s: string) => SLOTS[s]?.to ?? 'uber';
function ensureUV(g: THREE.BufferGeometry) { if (!g.attributes.uv) { const p = g.attributes.position, a = new Float32Array(p.count * 2); for (let i = 0; i < p.count; i++) { a[i * 2] = p.getX(i) + p.getZ(i) * .3; a[i * 2 + 1] = p.getY(i) + p.getZ(i) * .7; } g.setAttribute('uv', new THREE.BufferAttribute(a, 2)); } return g; }
void OPEN; void ONE; void ZERO; void q1;
