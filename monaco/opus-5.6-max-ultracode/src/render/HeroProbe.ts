// @ts-nocheck
import * as THREE from 'three/webgpu';
import { helperEyes } from './seen';
import { Fn, cubeTexture, uniform, float, smoothstep, mix } from 'three/tsl';
/**
 * Live reflections for the car the camera is with: a small cube map of the real surroundings, one face per frame. Materials opt in with userData.probe.
 * Faces are drawn into a plain target and copied over, because the cube is read by other cars while a face is being drawn.
 */
export class HeroProbe {
  cube: THREE.CubeRenderTarget; face: THREE.RenderTarget; cam: THREE.CubeCamera; pos = uniform(new THREE.Vector3(0, -999, 0)); on = uniform(0); private f = 0; private fresh = 0; enabled = true; private at = new THREE.Vector3(); size: number;
  constructor(size = 160) {
    this.size = size; const o = { type: THREE.HalfFloatType, format: THREE.RGBAFormat, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter };
    this.cube = new THREE.CubeRenderTarget(size, { ...o, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, depthBuffer: false }); this.face = new THREE.RenderTarget(size, size, { ...o, depthBuffer: true }); this.cam = new THREE.CubeCamera(.35, 2600, this.cube); this.cam.layers.set(0); for (const c of this.cam.children) helperEyes(c);
  }
  /** creates the GPU textures, so that materials never see an unfinished cube */
  init(renderer) { renderer.initRenderTarget(this.cube); renderer.initRenderTarget(this.face); }
  /** mixes the live surroundings into a reflected radiance; fades out away from the car */
  apply(P, r, rough, base) { return Fn(() => { const d = P.sub(this.pos), w = this.on.mul(smoothstep(6, 13, d.length()).oneMinus()); const c = cubeTexture(this.cube.texture, r.add(d.div(20)).normalize()).level(rough.mul(5.4)).rgb; return mix(base, c, w); })(); }
  tick(renderer, scene, centre: THREE.Vector3 | null, hide: THREE.Object3D[], faces = 1) {
    if (!this.enabled || !centre) { this.on.value = 0; this.fresh = 0; return; } const first = this.fresh === 0; if (first) faces = 6; const c = this.cam; if (c.coordinateSystem !== renderer.coordinateSystem) { c.coordinateSystem = renderer.coordinateSystem; c.updateCoordinateSystem(); } c.position.copy(centre); c.position.y += .85; c.updateMatrixWorld(true); const vis = hide.map((h) => h.visible); hide.forEach((h) => (h.visible = false)); const old = renderer.getRenderTarget(); if (first) this.on.value = 0; const T = this.cube.texture;
    for (let i = 0; i < faces; i++) { const f = this.f; this.f = (f + 1) % 6; renderer.setRenderTarget(this.face); renderer.render(scene, c.children[f]); T.mipmapsAutoUpdate = f === 2 || f === 5; renderer.copyTextureToTexture(this.face.texture, T, null, this.at.set(0, 0, f)); }
    renderer.setRenderTarget(old); hide.forEach((h, i) => (h.visible = vis[i])); this.pos.value.copy(c.position); this.on.value = 1; this.fresh++;
  }
}
