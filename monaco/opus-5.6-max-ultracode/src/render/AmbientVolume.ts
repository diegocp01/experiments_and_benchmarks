// @ts-nocheck
import * as THREE from 'three/webgpu';
import { Fn, vec2, vec3, vec4, float, uniform, texture3D, textureLoad, ivec2, mix, smoothstep, clamp, max, min, dot, floor, fract, log2, normalize, If } from 'three/tsl';
/**
 * Baked light for the whole circuit (geo/ambient.sh): how much sky every point sees and from where, plus sunlight bounced off streets and facades,
 * and the tunnel lamps. One RGBA8 3D texture (two slabs: sky, bounce) that follows the terrain, and a ground height map read without a sampler.
 */
export class AmbientVolume {
  tex!: THREE.Data3DTexture; ground!: THREE.DataTexture; m: any; sky: any; uSkyE = uniform(new THREE.Vector3(1.314, 1.486, 2.062)); uSky = uniform(1); uBounce = uniform(1); uOutE = uniform(new THREE.Vector3(.62, .56, .47)); uSunH = uniform(new THREE.Vector3(-.974, 0, .225));
  async load(assets, sky) {
    const [m, v, g] = await Promise.all([assets.json('assets/light/volume.json'), assets.bin('assets/light/volume.bin'), assets.bin('assets/light/ground.bin')]); this.m = m; this.sky = sky;
    const t = (this.tex = new THREE.Data3DTexture(new Uint8Array(v), m.nx, m.nz, m.ny * 2)); t.format = THREE.RGBAFormat; t.type = THREE.UnsignedByteType; t.minFilter = t.magFilter = THREE.LinearFilter; t.wrapS = t.wrapT = t.wrapR = THREE.ClampToEdgeWrapping; t.unpackAlignment = 1; t.needsUpdate = true;
    const q = (this.ground = new THREE.DataTexture(new Float32Array(g), m.nx, m.nz, THREE.RedFormat, THREE.FloatType)); q.minFilter = q.magFilter = THREE.NearestFilter; q.needsUpdate = true; return this;
  }
  /** sky (a0, a1) and bounce (rgb, up-down balance) at a point; both slabs, shared per fragment through the cache of the builder */
  fetch = Fn(([P]) => {
    const m = this.m, g = P.xz.sub(vec2(m.x0, m.z0)).div(m.cell).sub(.5), c = clamp(g, vec2(0), vec2(m.nx - 1.001, m.nz - 1.001)), i = floor(c), f = fract(c), T = (x, y) => textureLoad(this.ground, ivec2(i.add(vec2(x, y)))).r; const h = mix(mix(T(0, 0), T(1, 0), f.x), mix(T(0, 1), T(1, 1), f.x), f.y);
    const lay = clamp(log2(max(P.y.sub(h).mul(m.layerScale).add(1), 1)).div(Math.log2(m.layerBase)), 0, m.ny - 1).add(.5); const uv = vec2(c.x.add(.5).div(m.nx), c.y.add(.5).div(m.nz)); return vec4(uv, lay.div(m.ny * 2), g.sub(c).length().mul(m.cell).add(max(P.y.sub(h).sub(95), 0).mul(2)));
  });
  irradiance(P, N) {
    return Fn(() => { const q = this.fetch(P.add(N.mul(.6))).toVar(), a = texture3D(this.tex, q.xyz, 0).toVar(), b = texture3D(this.tex, q.xyz.add(vec3(0, 0, .5)), 0).toVar(); const v = a.yzw.mul(2).sub(1), sky = clamp(a.x.add(dot(v, N).mul(.667)), 0, 1.05).mul(dot(N, this.uSunH).mul(.22).add(1)); const by = b.w.sub(.5).mul(4), bounce = b.rgb.mul(b.rgb).mul(3).mul(max(by.mul(N.y).add(1), .15)); const E = this.uSkyE.mul(sky).mul(this.uSky).add(bounce.mul(this.uBounce)); const far = smoothstep(20, 260, q.w), out = this.uSkyE.mul(N.y.mul(.5).add(.5)).add(this.uOutE.mul(N.y.mul(-.45).add(.55))); return mix(E, out, far); })();
  }
  specular(P, R, rough, sky) {
    return Fn(() => { const q = this.fetch(P.add(R.mul(1.2))).toVar(), a = texture3D(this.tex, q.xyz, 0).toVar(), b = texture3D(this.tex, q.xyz.add(vec3(0, 0, .5)), 0).toVar(); const v = a.yzw.mul(2).sub(1), far = smoothstep(20, 260, q.w); const s0 = clamp(a.x.add(dot(v, R)), 0, 1), soft = mix(float(.10), float(.42), rough), vis = mix(smoothstep(float(.5).sub(soft), float(.5).add(soft), s0), smoothstep(-.03, .06, R.y), far); const by = b.w.sub(.5).mul(4), E = b.rgb.mul(b.rgb).mul(3).mul(max(by.mul(R.y).mul(1.2).add(1), .12)), L = mix(E.div(Math.PI).div(max(a.x.oneMinus(), .35)), this.uOutE.div(Math.PI), far); return mix(L.mul(this.uBounce), sky, vis); })();
  }
}
