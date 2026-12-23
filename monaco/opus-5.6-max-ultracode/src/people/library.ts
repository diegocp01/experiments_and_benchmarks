/** Loads the people asset pack: clips, avatars (skinned geometry + KTX2 textures), props. Everything is cached and shared. */
import * as THREE from 'three/webgpu';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { KTX2Loader } from 'three/examples/jsm/loaders/KTX2Loader.js';
import { N, Rig } from './rig';
import { Solver } from './ik';
import { bodyMaterial, hairMaterial, setHairMode, windUniform, type HairMode } from './materials';
export interface AvatarAsset { id: string; g: 'm' | 'f'; parts: { name: string; geometry: THREE.BufferGeometry; material: THREE.Material }[]; eye: THREE.Vector3; top: number }
export interface LibraryOptions { renderer: any; baseUrl?: string; ktx2?: KTX2Loader; transcoderPath?: string; /** hair transparency: 'a2c' needs MSAA, 'hash' needs TAA, 'test' always works */ hair?: HairMode }
/** Skeleton whose matrices are written by our own pose code. staged is copied on render so previous-frame data stays valid for motion vectors. */
export class PoseSkeleton extends THREE.Skeleton {
  staged = new Float32Array(N * 16);
  constructor() { const b: THREE.Bone[] = [], inv: THREE.Matrix4[] = []; for (let i = 0; i < N; i++) { b.push(SHARED_BONE); inv.push(IDENTITY); } super(b, inv); }
  update() { this.boneMatrices!.set(this.staged); if (this.boneTexture) this.boneTexture.needsUpdate = true; }
}
const SHARED_BONE = new THREE.Bone(), IDENTITY = new THREE.Matrix4();
export class PeopleLibrary {
  rig!: Rig; solver!: Solver; base: string; ktx2: KTX2Loader; gltf = new GLTFLoader(); private cache = new Map<string, Promise<AvatarAsset>>();
  constructor(public opt: LibraryOptions) {
    this.base = opt.baseUrl ?? '/assets/people/'; this.ktx2 = opt.ktx2 ?? new KTX2Loader().setTranscoderPath(opt.transcoderPath ?? '/node_modules/three/examples/jsm/libs/basis/').detectSupport(opt.renderer);
  }
  grips: any; private hairs: any[] = []; private shared: Promise<any> | null = null;
  async loadRig() { if (this.rig) return; const [j, b, g] = await Promise.all([fetch(this.base + 'clips.json').then((r) => r.json()), fetch(this.base + 'clips.bin').then((r) => r.arrayBuffer()), fetch(this.base + 'grips.json').then((r) => r.json())]); this.rig = new Rig(j, b); this.solver = new Solver(this.rig); this.grips = g; }
  async tex(name: string, srgb: boolean) { const t = await this.ktx2.loadAsync(this.base + name + '.ktx2'); t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace; t.anisotropy = 8; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.needsUpdate = true; return t; }
  setHairMode(m: HairMode) { this.opt.hair = m; for (const h of this.hairs) setHairMode(h, m); }
  /** dir: world xz direction the wind blows to; strength 0..1; time in seconds of game time */
  setWind(dx: number, dz: number, strength: number, time: number) { const l = Math.hypot(dx, dz) || 1; (windUniform as any).value.set(dx / l, strength, dz / l, time); }
  avatar(id: string): Promise<AvatarAsset> { let p = this.cache.get(id); if (!p) this.cache.set(id, (p = this.loadAvatar(id))); return p; }
  private async loadAvatar(id: string): Promise<AvatarAsset> {
    if (!this.shared) this.shared = Promise.all([this.tex('avatars/acc', true), this.tex('detail', false)]); const [acc, detail] = await this.shared; const A = 'avatars/' + id;
    const g: any = await this.gltf.loadAsync(this.base + A + '.glb'); const meshes: THREE.SkinnedMesh[] = []; g.scene.traverse((o: any) => o.isSkinnedMesh && meshes.push(o)); const x = g.asset.extras ?? {};
    const hasHair = meshes.some((m) => m.name.startsWith('hair')); const [body, head, bodyN, headN, hair] = await Promise.all([this.tex(A + '_body', true), this.tex(A + '_head', true), this.tex(A + '_body_n', false), this.tex(A + '_head_n', false), hasHair ? this.tex(A + '_hair', true) : null]);
    const t = { body, head, bodyN, headN, hair, acc, detail }; const bm = bodyMaterial(t), hm = hair ? hairMaterial(t, this.opt.hair ?? 'a2c') : null; bm.name = 'people-body'; if (hm) { hm.name = 'people-hair'; this.hairs.push(hm); }
    return { id, g: x.g ?? 'm', eye: new THREE.Vector3(...(x.eye ?? [0, 1.65, 0.1])), top: x.top ?? 1.75, parts: meshes.map((m) => ({ name: m.name, geometry: prep(m.geometry), material: (m.name.startsWith('hair') ? hm : bm) as any })) };
  }
}
/** Quantised normals and tangents become plain float attributes, aux keeps its bytes. */
function prep(geo: THREE.BufferGeometry) {
  const n = geo.getAttribute('_n') as any, t = geo.getAttribute('_t') as any, a = geo.getAttribute('_aux') as any, c = n.count, N3 = new Float32Array(c * 3), T4 = new Float32Array(c * 4);
  for (let i = 0; i < c; i++) { let x = n.getX(i), y = n.getY(i), z = n.getZ(i), l = 1 / (Math.hypot(x, y, z) || 1); N3[i * 3] = x * l; N3[i * 3 + 1] = y * l; N3[i * 3 + 2] = z * l; x = t.getX(i); y = t.getY(i); z = t.getZ(i); l = 1 / (Math.hypot(x, y, z) || 1); T4[i * 4] = x * l; T4[i * 4 + 1] = y * l; T4[i * 4 + 2] = z * l; T4[i * 4 + 3] = t.getW(i) < 0 ? -1 : 1; }
  geo.setAttribute('normal', new THREE.BufferAttribute(N3, 3)); geo.setAttribute('tangent', new THREE.BufferAttribute(T4, 4)); geo.setAttribute('aux', a); geo.deleteAttribute('_n'); geo.deleteAttribute('_t'); geo.deleteAttribute('_aux');
  geo.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 0.95, 0), 1.35); geo.boundingBox = new THREE.Box3(new THREE.Vector3(-1, -0.1, -1), new THREE.Vector3(1, 2.2, 1)); return geo;
}
