// @ts-nocheck
import * as THREE from 'three/webgpu';
import { Fn, vec2, vec3, vec4, float, uniform, texture, pmremTexture, normalWorld, positionWorld, renderGroup, mix, max, clamp, dot, smoothstep, select } from 'three/tsl';
import { Sky } from './Sky.ts';
import { SunShadowNode, SL } from './SunShadow.ts';
import { AmbientVolume } from './AmbientVolume.ts';
import { HeroProbe } from './HeroProbe.ts';

/** Environment light for every standard material: sky reflections with occlusion, and diffuse light from the ambient volume where it exists. */
class EnvNode extends THREE.Node {
  static get type() { return 'EnvNode'; }
  constructor(public owner: Lighting) { super('vec3'); }
  setup(builder) {
    const o = this.owner, getUV = builder.context.getUV, getLevel = builder.context.getTextureLevel; if (!getUV) return vec3(0); const dir = getUV(this, builder), rough = getLevel ? getLevel(this, builder) : float(0);
    if (dir === normalWorld) return o.volume ? o.volume.irradiance(positionWorld, normalWorld).div(Math.PI) : pmremTexture(o.sky.env, normalWorld, float(1)).mul(o.uAmbient);
    const r = vec3(dir).toVar(), sky = pmremTexture(o.sky.env, r, rough), base = o.volume ? o.volume.specular(positionWorld, r, rough, sky) : sky.mul(o.uAmbient); return builder.material?.userData?.probe && o.probe ? o.probe.apply(positionWorld, r, rough, base) : base;
  }
}
export class Lighting {
  sky = new Sky(); sun!: THREE.DirectionalLight; shadow!: SunShadowNode; uAmbient = uniform(1); volume: AmbientVolume | null = null; probe: HeroProbe | null = null; env!: any;
  constructor(public tier = 2) {}
  async init(ctx) {
    await this.sky.load(ctx.assets); if (this.tier > 0) { this.probe = new HeroProbe(this.tier > 2 ? 256 : 160); this.probe.init(ctx.renderer); } if (this.volumeSource) this.volume = await this.volumeSource.load(ctx.assets, this.sky); const dir = this.sky.sunDir, s = (this.sun = new THREE.DirectionalLight(0xffffff, 1)); s.name = 'sun'; s.color.setRGB(6.2, 5.72, 4.86); s.intensity = 1; s.position.copy(dir).multiplyScalar(1000); s.castShadow = true;
    this.shadow = new SunShadowNode(s, dir, this.tier); s.shadow.shadowNode = this.shadow; ctx.scene.add(s, s.target, this.shadow.holder, this.sky.dome); this.env = new EnvNode(this); ctx.scene.environmentNode = this.env; ctx.scene.fogNode = this.sky.fog();
    ctx.light.sunDir.copy(dir); ctx.light.sunColor.setRGB(1, .922, .784); ctx.light.sunIntensity = 6.2; ctx.light.env = this.sky.env; ctx.light.zenith.setRGB(.36, .47, .78); ctx.light.horizon.setRGB(.42, .46, .56); ctx.light.ground.setRGB(.36, .335, .3); return this;
  }
  volumeSource: AmbientVolume | null = new URLSearchParams(location.search).has('novolume') ? null : new AmbientVolume();
  /** put everything below a root on the right shadow layers */
  static tag(root: THREE.Object3D, kind: 'static' | 'dynamic' | 'hero') { const l = kind === 'static' ? SL.STATIC : kind === 'hero' ? SL.HERO : SL.DYNAMIC; root.traverse((o) => { o.layers.enable(l); if (kind === 'hero') o.layers.enable(SL.DYNAMIC); }); }
}
