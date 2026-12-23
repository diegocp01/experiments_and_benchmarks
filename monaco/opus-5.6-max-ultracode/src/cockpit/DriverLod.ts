import * as THREE from 'three/webgpu';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { clone } from 'three/examples/jsm/utils/SkeletonUtils.js';
import { ArmRig } from './ArmRig';
import { buildLod1 } from './materials';
/** Drivers for the other cars: one skinned mesh of about 5.8 k triangles each, recoloured with three tints. */
export class DriverLodPool {
  private src: THREE.Group | null = null;
  async load(baseUrl = '/assets/cockpit/', manager?: THREE.LoadingManager) { this.src = (await new GLTFLoader(manager).loadAsync(baseUrl + 'driver_lod1.glb')).scene; return this; }
  /** tints: suit and helmet base, second colour, gloves/accent. `update(steer)` is optional; the rest pose holds the wheel straight ahead. */
  create(tints: [THREE.ColorRepresentation, THREE.ColorRepresentation, THREE.ColorRepresentation]) {
    const root = clone(this.src!) as THREE.Group, rig = new ArmRig(root), mat = buildLod1(tints.map((t) => new THREE.Color(t))); let mesh: any; root.traverse((o: any) => { if (o.isSkinnedMesh) { mesh = o; o.material = mat; o.castShadow = true; o.receiveShadow = true; o.frustumCulled = false; } });
    return { root, mesh, material: mat, rig, update: (steer: number, dt = 1 / 60, raise = 0) => rig.update({ wheelAngle: steer, raise }, dt) };
  }
}
