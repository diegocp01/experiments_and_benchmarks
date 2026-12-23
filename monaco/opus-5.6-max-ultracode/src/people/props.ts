// @ts-nocheck
/** Things people hold: phone, champagne flute, wine glass, tray, bottle, camera, binoculars. Shared geometry, one material per substance. */
import * as THREE from 'three/webgpu';
import { float, texture, uv, vec2, vec3, mix, smoothstep, uniform, step, normalView, positionViewDirection, dot, clamp } from 'three/tsl';
const P = (o) => new THREE.MeshPhysicalNodeMaterial(o);
/** see-through surfaces must not erase the motion vectors behind them, see Post.ts */
const glass = (o) => { const m = P({ transparent: true, depthWrite: false, side: THREE.DoubleSide, ...o }); return m; };
export class Props {
  mats: Record<string, THREE.Material>; private cache = new Map<string, Promise<THREE.Group>>(); /** the live picture on phones that are filming */ screen = uniform(1);
  constructor(private lib: any) {
    const rim = clamp(dot(normalView, positionViewDirection).abs().oneMinus(), 0, 1); const g = glass({ color: 0xffffff, roughness: .02, metalness: 0, ior: 1.5, specularIntensity: 1 }); g.colorNode = vec3(.82, .86, .86); g.opacityNode = rim.pow(2.6).mul(.62).add(.05);
    const ch = glass({ roughness: .03, metalness: 0 }); ch.side = THREE.FrontSide; ch.colorNode = vec3(.92, .62, .20); ch.emissiveNode = vec3(.9, .55, .16).mul(.22); ch.opacityNode = rim.mul(.25).add(.55);
    const rose = glass({ roughness: .03, metalness: 0 }); rose.side = THREE.FrontSide; rose.colorNode = vec3(.92, .42, .36); rose.emissiveNode = vec3(.9, .34, .28).mul(.18); rose.opacityNode = float(.6);
    const scr = P({ roughness: .08, metalness: 0 }); const u = uv(), sky = mix(vec3(.62, .60, .55), vec3(.30, .52, .85), smoothstep(.46, .54, u.y)), road = mix(vec3(.17, .17, .18), sky, smoothstep(.40, .46, u.y)); scr.colorNode = vec3(.01); scr.emissiveNode = road.mul(this.screen).mul(.9);
    this.mats = { rubber: P({ color: 0x141416, roughness: .72 }), black: P({ color: 0x0c0c0e, roughness: .32 }), lens: P({ color: 0x08080c, roughness: .04, clearcoat: 1, clearcoatRoughness: .02 }), greenglass: P({ color: 0x0b1f10, roughness: .06, clearcoat: 1, clearcoatRoughness: .03 }), foil: P({ color: 0xcaa35a, roughness: .34, metalness: 1 }), label: P({ color: 0xefe6cf, roughness: .7 }), titan: P({ color: 0xa9a49b, roughness: .3, metalness: 1 }), redring: P({ color: 0xa01818, roughness: .4 }), wood: P({ color: 0xb58a5a, roughness: .6 }), leather: P({ color: 0x7c4a2c, roughness: .5 }), napkin: P({ color: 0xf4f1ea, roughness: .95 }), phoneback: P({ color: 0x2a2c33, roughness: .22, clearcoat: .6 }), silver: P({ color: 0xe4e2dd, roughness: .16, metalness: 1 }), flag: P({ color: 0xd8d8d8, roughness: .9, side: THREE.DoubleSide }), glass: g, champagne: ch, rose, screen: scr };
    for (const k in this.mats) this.mats[k].name = 'prop-' + k;
  }
  /** a fresh instance; geometry is shared */
  async get(name: string): Promise<THREE.Group> {
    let p = this.cache.get(name); if (!p) this.cache.set(name, (p = this.lib.gltf.loadAsync(this.lib.base + 'props/' + name + '.glb').then((g) => { g.scene.traverse((o) => { if (o.isMesh) { const k = o.material.name; o.material = this.mats[k] ?? this.mats.black; o.name = 'prop-' + name + '-' + k; o.castShadow = o.receiveShadow = !o.material.transparent; } }); g.scene.name = name; return g.scene; })));
    return (await p).clone(true);
  }
}
