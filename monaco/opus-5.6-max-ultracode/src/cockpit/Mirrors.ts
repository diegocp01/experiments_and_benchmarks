import * as THREE from 'three/webgpu';
import { helperEyes } from '../render/seen';
/** layer that hides an object from the mirrors: the driver's own helmet and the helmet interior live on it */
export const LAYER_FIRST_PERSON = 5;
const N = new THREE.Vector3(), C = new THREE.Vector3(), E = new THREE.Vector3(), X = new THREE.Vector3(), Y = new THREE.Vector3(), Z = new THREE.Vector3(), D = new THREE.Vector3(), I = new THREE.Matrix4();
/**
 * Two small rear views. The virtual camera sits at the mirrored eye position and looks backwards through the glass with an off-axis frustum,
 * so the picture shifts correctly when the head moves. `convex` < 1 moves that camera towards the glass, which widens the view like the curved
 * glass on the real car.
 */
export class MirrorRig {
  enabled = true; /** render one side per frame */ alternate = true; convex = .42; far = 420; readonly targets: THREE.RenderTarget[]; readonly cameras = [new THREE.PerspectiveCamera(), new THREE.PerspectiveCamera()]; glass: THREE.Object3D[] = []; private tick = 0; private first = 2;
  size: [number, number]; half: [number, number];
  constructor(size: [number, number] = [320, 104], glassSize: [number, number] = [.17, .055], samples = 4) { this.size = size; this.half = [glassSize[0] / 2, glassSize[1] / 2]; this.targets = [0, 1].map(() => { const t = new THREE.RenderTarget(size[0], size[1], { type: THREE.HalfFloatType, samples, depthBuffer: true }); t.texture.generateMipmaps = false; return t; }); for (const c of this.cameras) { c.matrixAutoUpdate = false; helperEyes(c); } }
  get textures() { return this.targets.map((t) => t.texture); }
  setSize(w: number, h: number) { this.size = [w, h]; for (const t of this.targets) t.setSize(w, h); this.first = 2; }
  /** solve the off-axis camera for one mirror. Glass nodes have +Z pointing at the driver. */
  place(i: number, eye: THREE.Vector3) {
    const g = this.glass[i], cam = this.cameras[i]; g.updateWorldMatrix(true, false); g.matrixWorld.extractBasis(X, Y, Z); N.copy(Z).normalize(); C.setFromMatrixPosition(g.matrixWorld); const d = Math.max(.05, D.subVectors(eye, C).dot(N)); E.copy(eye).addScaledVector(N, -2 * d).sub(C).multiplyScalar(this.convex).add(C);
    // camera looks along +N: its local -Z = N, up = glass up, right = look x up
    Y.normalize(); X.crossVectors(N, Y).normalize(); Z.copy(N).negate(); cam.matrix.makeBasis(X, Y, Z).setPosition(E); cam.matrixWorld.copy(cam.matrix); cam.matrixWorldInverse.copy(cam.matrixWorld).invert(); D.subVectors(C, E); const n = D.dot(N), cx = D.dot(X), cy = D.dot(Y), [w, h] = this.half; cam.near = n; cam.far = this.far;
    (cam.projectionMatrix as any).makePerspective(cx - w, cx + w, cy + h, cy - h, n, this.far, cam.coordinateSystem, (cam as any).reversedDepth); cam.projectionMatrixInverse.copy(I.copy(cam.projectionMatrix).invert());
  }
  render(renderer: any, scene: THREE.Scene, camera: THREE.Camera) {
    if (!this.enabled || this.glass.length < 2) return; const eye = new THREE.Vector3().setFromMatrixPosition(camera.matrixWorld), old = renderer.getRenderTarget(), au = scene.matrixWorldAutoUpdate; const list = this.first > 0 || !this.alternate ? [0, 1] : [this.tick++ & 1], vis = this.glass.map((g) => g.visible); this.first--; for (const g of this.glass) g.visible = false; // no feedback loop
    for (const i of list) { const c = this.cameras[i]; (c as any).coordinateSystem = (camera as any).coordinateSystem; (c as any)._reversedDepth = (camera as any).reversedDepth; this.place(i, eye); renderer.setRenderTarget(this.targets[i]); renderer.render(scene, c); }
    renderer.setRenderTarget(old); scene.matrixWorldAutoUpdate = au; this.glass.forEach((g, i) => { g.visible = vis[i]; });
  }
  dispose() { for (const t of this.targets) t.dispose(); }
}
