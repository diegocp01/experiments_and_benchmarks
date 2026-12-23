// @ts-nocheck
import * as THREE from 'three/webgpu';
import { Fn, vec2, vec3, vec4, float, uniform, texture, atan, asin, sin, cos, dot, mix, smoothstep, exp, exp2, max, min, positionWorld, cameraPosition, cameraProjectionMatrix, cameraViewMatrix, positionLocal, normalize, length, output, renderGroup, If, fract, pow, clamp } from 'three/tsl';
import scene0 from '../data/scene.json';
const D = Math.PI / 180, SALT = typeof location === 'undefined' ? 0 : +(new URLSearchParams(location.search).get('salt') ?? 0) * 1e-12;
/** unit vector toward the sun from scene.json (azimuth clockwise from north; x east, z south) */
export function sunDirection(az = scene0.sun.azimuthDeg, el = scene0.sun.elevationDeg) { const a = az * D, e = el * D; return new THREE.Vector3(Math.sin(a) * Math.cos(e), Math.sin(e), -Math.cos(a) * Math.cos(e)); }
const half = (d: Uint16Array, w: number, h: number, linear = true) => { const t = new THREE.DataTexture(d, w, h, THREE.RGBAFormat, THREE.HalfFloatType); t.minFilter = t.magFilter = linear ? THREE.LinearFilter : THREE.NearestFilter; t.wrapS = THREE.RepeatWrapping; t.colorSpace = THREE.NoColorSpace; t.needsUpdate = true; return t; };

/** Photographic sky: smooth HDR base, 8K cloud detail, separate sun disc, haze colour per azimuth. */
export class Sky {
  sunDir = sunDirection(); meta: any; env!: THREE.DataTexture; base!: THREE.DataTexture; haze!: THREE.DataTexture; detail!: THREE.Texture; dome!: THREE.Mesh;
  uSun = uniform(this.sunDir.clone()).setGroup(renderGroup); uLod = uniform(0).setGroup(renderGroup); uGain = uniform(1); uTint = uniform(new THREE.Vector3(.965, 1.03, .985)); uHaze = uniform(new THREE.Vector3(1.2e-4, 1.42e-4, 1.86e-4)); uHazeGain = uniform(1.18); uDisc = uniform(1);
  async load(assets) {
    const [b, e, h, m, d] = await Promise.all([assets.bin('assets/sky/base.bin'), assets.bin('assets/sky/env.bin'), assets.bin('assets/sky/haze.bin'), assets.json('assets/sky/sky.json'), assets.texture('assets/sky/detail.ktx2', { srgb: false, aniso: 1 })]); this.meta = m;
    const phi = Math.atan2(this.sunDir.z, this.sunDir.x), W = 512, H = 256, warp = m.sunElevationSource * D - Math.asin(this.sunDir.y); this.warp = warp; this.phi = phi;
    // turn the panorama so that the photographed sun sits exactly where the scene's sun is
    const turn = (buf, w, hh, up) => { const s = new Uint16Array(buf), o = new Uint16Array(w * hh * 4), sh = phi / (2 * Math.PI) * w; for (let y = 0; y < hh; y++) { let sy = y; if (hh > 1) { const el = (.5 - (y + .5) / hh) * Math.PI, es = el > 0 ? el + warp * Math.sin(2 * el) : el; sy = Math.min(hh - 1, Math.max(0, Math.round((.5 - es / Math.PI) * hh - .5))); } const oy = up ? hh - 1 - y : y; for (let x = 0; x < w; x++) { const sx = ((Math.round(x - sh) % w) + w) % w, i = (sy * w + sx) * 4, j = (oy * w + x) * 4; o[j] = s[i]; o[j + 1] = s[i + 1]; o[j + 2] = s[i + 2]; o[j + 3] = s[i + 3]; } } return o; };
    /* Riviera haze: the photographed horizon opposite the sun is as dark as a cloud base; over the sea it is the brightest part of the sky */
    const F = THREE.DataUtils.fromHalfFloat, G = THREE.DataUtils.toHalfFloat, veil = (o, w, hh, up) => { for (let y = 0; y < hh; y++) { const el = hh > 1 ? (.5 - ((up ? hh - 1 - y : y) + .5) / hh) * 180 : 0; if (el < -12 || el > 40) continue; const k = .82 * Math.exp(-((Math.max(0, el) / 8.5) ** 1.15)); for (let x = 0; x < w; x++) { const j = (y * w + x) * 4, r = F(o[j]), g = F(o[j + 1]), l = F(o[j + 2]), L = .2126 * r + .7152 * g + .0722 * l; if (L >= .64) continue; const t = k * (1 - L / .64) ** .6; o[j] = G(r + (.555 - r) * t); o[j + 1] = G(g + (.635 - g) * t); o[j + 2] = G(l + (.76 - l) * t); } } return o; };
    this.base = half(veil(turn(b, W, H, false), W, H, false), W, H); this.env = half(veil(turn(e, W, H, true), W, H, true), W, H); this.env.mapping = THREE.EquirectangularReflectionMapping; this.haze = half(veil(turn(h, 256, 1, false), 256, 1, false), 256, 1);
    this.detail = d; d.wrapS = THREE.RepeatWrapping; d.wrapT = THREE.ClampToEdgeWrapping; d.minFilter = THREE.LinearMipmapLinearFilter; d.needsUpdate = true;
    const mat = new THREE.MeshBasicNodeMaterial({ side: THREE.BackSide, depthWrite: false, fog: false }); mat.name = 'sky'; const dir = normalize(positionLocal);
    mat.vertexNode = Fn(() => { const p = cameraProjectionMatrix.mul(vec4(cameraViewMatrix.mul(vec4(positionLocal, 0)).xyz, 1)); return vec4(p.xy, float(0), p.w); })();
    mat.colorNode = Fn(() => this.radiance(normalize(positionLocal), true))(); this.dome = new THREE.Mesh(new THREE.SphereGeometry(10, 48, 32), mat); this.dome.frustumCulled = false; this.dome.renderOrder = 900; this.dome.name = 'sky'; return this;
  }
  /** sky radiance for a world direction */
  radiance = (d, disc = false) => {
    const u = atan(d.z, d.x).div(2 * Math.PI).add(.5), el = asin(clamp(d.y, -1, 1)), v = float(.5).sub(el.div(Math.PI)); const c = texture(this.base, vec2(u, v)).level(0).rgb.toVar();
    const es = el.add(sin(el.mul(2)).mul(max(el, 0).sign()).mul(this.warp)), us = u.sub(this.phi / (2 * Math.PI)), vs = float(.5).sub(es.div(Math.PI)).mul(this.meta.detail[2] / this.meta.detail[1]);
    const det = texture(this.detail, vec2(us, vs)).level(this.uLod).rgb.sub(.5).mul(this.meta.detailRange); const col = c.mul(exp2(det)).mul(this.uTint).mul(this.uGain).toVar();
    if (disc) { const ca = dot(d, this.uSun), r = ca.clamp(-1, 1).acos().div(D); const lim = r.div(.2665); col.addAssign(vec3(1, .95, .86).mul(smoothstep(1.06, .94, lim)).mul(float(1).sub(lim.min(1).pow(2)).max(0).sqrt().mul(.6).add(.4)).mul(1800).mul(this.uDisc)); col.addAssign(vec3(1, .93, .82).mul(exp(r.mul(-1.15)).mul(3.2).add(exp(r.mul(-.28)).mul(.42)))); }
    return col;
  };
  hazeAt = (d) => texture(this.haze, vec2(atan(d.z, d.x).div(2 * Math.PI).add(.5), .5)).level(0).rgb.mul(this.uTint).mul(this.uHazeGain);
  /** aerial perspective applied to every lit material through scene.fogNode */
  fog = Fn(() => {
    const v = positionWorld.sub(cameraPosition), dist = length(v), d = v.div(max(dist, 1e-3)); const hm = max(positionWorld.y.add(cameraPosition.y).mul(.5), 0), dens = exp(hm.mul(-1 / 900)); const t = exp(this.uHaze.mul(dist).mul(dens).negate()); const mu = max(dot(d, this.uSun), 0);
    const ins = this.hazeAt(d).mul(vec3(1).add(vec3(1, .9, .7).mul(pow(mu, 8).mul(.5)))); const c = output.rgb.mul(t).add(ins.mul(vec3(1).sub(t))); /* ?salt=N makes every shader new to the driver, to measure a very first start */ return vec4(SALT ? c.add(vec3(SALT)) : c, output.a);
  });
  update(camera, h) { this.uLod.value = Math.max(0, Math.log2((camera.fov / h) / (360 / 8192))); }
}
