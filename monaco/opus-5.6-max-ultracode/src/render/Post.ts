// @ts-nocheck
import * as THREE from 'three/webgpu';
import { Fn, ivec2, vec2, vec3, vec4, float, int, uniform, uv, texture, mrt, output, velocity, normalView, pass, mix, max, min, clamp, dot, exp2, log2, pow, luminance, smoothstep, step, screenUV, screenCoordinate, interleavedGradientNoise, Loop, instancedArray, renderGroup, length, select, exp, abs, sin, fract, convertToTexture, rtt, packNormalToRGB, directionToColor, colorToDirection, sample, If, Break, saturation } from 'three/tsl';
import { taau } from './Taau'; import { FINE } from './renderer';
import { bloom } from 'three/examples/jsm/tsl/display/BloomNode.js';
import { ao } from 'three/examples/jsm/tsl/display/GTAONode.js';

/** 1 where a surface hides what is behind it */
class Solid extends THREE.Node { constructor() { super('float'); } setup(b) { const m = b.material; return !m?.transparent ? float(1) : m.blending === THREE.AdditiveBlending ? float(0) : step(.5, output.a); } }

/** how quickly a surface changes by itself, 0 to 1 (displays, big screens): the temporal filter must not hold on to its old picture. Set with material.userData.restless */
class Restless extends THREE.Node { constructor() { super('float'); } setup(b) { return float(b.material?.userData?.restless ?? 0); } }

/**
 * Scene -> temporal upscaling -> camera motion blur -> bloom and veiling glare -> eye adaptation -> film curve -> lens and grain.
 * Exposure lives on the GPU (one compute dispatch), so tunnel entry and exit adapt like an eye.
 */
export class Post {
  pipeline!: THREE.RenderPipeline; scenePass: any; u = {
    dt: uniform(1 / 60), key: uniform(.235), expMin: uniform(.32), expMax: uniform(5.5), bias: uniform(1), adapt: uniform(2.4), snap: uniform(1), blur: uniform(.34), /** makes up for the slight softness of the temporal filter */ crisp: uniform(.5), vignette: uniform(.2), grain: uniform(.016), time: uniform(0), sat: uniform(1.06), gain: uniform(1.34), /** share of the curve that works per colour channel */ sensor: uniform(.72), black: uniform(.036), warm: uniform(new THREE.Vector3(1.03, 1, .962)), aberration: uniform(.00035), fade: uniform(1), flash: uniform(0), helmet: uniform(0), dofFocus: uniform(30), dofAmount: uniform(0), aoAmount: uniform(1), heat: uniform(0), /** where the eye measures light: height in the picture (0 top) and how narrow the band is */ day: uniform(1), meterY: uniform(.48), meterH: uniform(1.9),
  };
  exposure: any; computeExposure: any; bloomNode: any; hdr: any; private scaleV = 1;
  constructor(public renderer: THREE.WebGPURenderer, public scene: THREE.Scene, public camera: THREE.PerspectiveCamera, public opt: any = {}) { this.build(); }
  /** extra sharpness of textures, mip levels */ fine = .5;
  set scale(s: number) { s = Math.round(s * 50) / 50; if (s !== this.scaleV) { this.scaleV = s; this.scenePass.setResolutionScale(s); } } get scale() { return this.scaleV; }
  build() {
    const u = this.u, sp = (this.scenePass = pass(this.scene, this.camera, { samples: 0 })); /* see-through surfaces (visor, glass, smoke) must not replace the motion of what is behind them: the target uses the blending of each material and alpha 0 keeps what is there */ const solid = new Solid(), targets = mrt({ output, velocity: vec4(velocity.mul(solid), new Restless().mul(solid), solid) }); targets.setBlendMode('velocity', new THREE.BlendMode(THREE.MaterialBlending)); sp.setMRT(targets); const color = sp.getTextureNode('output'), depth = sp.getTextureNode('depth'), vel = sp.getTextureNode('velocity'); sp.getTexture('velocity').type = THREE.HalfFloatType;
    let src: any = color; const T: any = taau(src, depth, vel, this.camera); const resolved = T.getTextureNode ? T : T; this.taau = T; const hdrTex = convertToTexture(T);
    // motion blur along the per pixel velocity, sharper things in front keep their edges
    const N = this.opt.blurSamples ?? 9; const blurred = Fn(() => {
      const p = uv(), sz = ivec2(vel.size()), at = ivec2(p.mul(vec2(sz))), m0 = vel.load(at).xy.toVar(); /* the slowest neighbour decides: the outline of the own car keeps its smooth edge instead of being cut by the coarse motion picture */
      for (const [x, y] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) { const q = vel.load(at.add(ivec2(x, y)).clamp(ivec2(0), sz.sub(1))).xy.toConst(); m0.assign(select(dot(q, q).lessThan(dot(m0, m0)), q, m0)); } const v = m0.mul(vec2(.5, -.5)).mul(u.blur).toVar(), l = length(v.mul(vec2(1920, 1080))); v.mulAssign(min(float(1), float(90).div(max(l, 1e-3)))); const c0 = hdrTex.sample(p); const jit = interleavedGradientNoise(screenCoordinate.xy.add(u.time.mul(60).mod(64).floor().mul(5.588))).sub(.5);
      const sum = c0.rgb.toVar(), w = float(1).toVar(); If(l.greaterThan(1.2), () => { for (let i = 0; i < N; i++) { const t = float(i + .5).add(jit).div(N).sub(.5), q = p.add(v.mul(t)); const vq = vel.sample(q).xy.mul(vec2(.5, -.5)).mul(u.blur); const same = smoothstep(.15, .6, length(vq).div(max(length(v), 1e-5))); const ins = step(0, q.x).mul(step(q.x, 1)).mul(step(0, q.y)).mul(step(q.y, 1)); const k = same.mul(ins); sum.addAssign(min(hdrTex.sample(q).rgb, vec3(60)).mul(k)); w.addAssign(k); } }); return vec4(sum.div(w), 1);
    })();
    const hdr = (this.hdr = this.opt.motionBlur === false ? hdrTex : convertToTexture(blurred));
    this.exposure = instancedArray(4, 'float'); const E = this.exposure;
    this.computeExposure = Fn(() => {
      const s = float(0).toVar(), w = float(0).toVar(); Loop({ start: int(0), end: int(24 * 14), type: 'int', condition: '<' }, ({ i }) => { const x = float(i.mod(24)).add(.5).div(24), y = float(i.div(24)).add(.5).div(14); const c = hdrTex.sample(vec2(x, y)).level(0).rgb; const l = log2(clamp(luminance(c), .004, 6)); const d = vec2(x.sub(.5), y.sub(u.meterY)).mul(vec2(1.5, u.meterH)); const k = exp(dot(d, d).mul(-2.2)).add(.12); s.addAssign(l.mul(k)); w.addAssign(k); });
      const raw = s.div(w), /* in daylight the eye knows how bright the street is: a dark wing or cockpit in the middle must not burn out the sunlit walls */ avg = mix(raw, float(-2.6), u.day.mul(.45)), want = log2(u.key).sub(avg.mul(.95)).add(log2(u.bias)).clamp(log2(u.expMin), log2(u.expMax)); const cur = E.element(int(0)).toVar(); const sp2 = select(want.lessThan(cur), u.adapt.mul(2.1), u.adapt); const k = max(float(1).sub(exp(u.dt.mul(sp2).negate())), u.snap); E.element(int(0)).assign(cur.add(want.sub(cur).mul(k))); E.element(int(1)).assign(avg);
    })().compute(1);
    const exposureNode = exp2(this.exposure.toReadOnly ? E.element(int(0)) : E.element(int(0)));
    this.bloomNode = bloom(hdr, .05, .82, 1.6); const final = Fn(() => {
      const p = uv(), c = p.sub(.5), r2 = dot(c.mul(vec2(1.25, 1)), c.mul(vec2(1.25, 1))); const ab = c.mul(r2).mul(u.aberration.mul(6)); const col = vec3(hdr.sample(p.sub(ab)).r, hdr.sample(p).g, hdr.sample(p.add(ab)).b).toVar();
      { const o = vec2(1).div(vec2(hdr.size())), t = (q) => { const c = hdr.sample(p.add(o.mul(q))).rgb; return c.div(c.add(1)); }, a = t(vec2(1, 0)).toConst(), b = t(vec2(-1, 0)).toConst(), c1 = t(vec2(0, 1)).toConst(), d = t(vec2(0, -1)).toConst(), m = col.div(col.add(1)).toConst(), lo = min(min(a, b), min(c1, d)).min(m).toConst(), hi = max(max(a, b), max(c1, d)).max(m).toConst();
        const room = min(lo, hi.oneMinus()).div(hi.max(1e-4)).clamp(0, 1).sqrt(), e = m.add(m.mul(4).sub(a).sub(b).sub(c1).sub(d).mul(u.crisp.mul(.25)).mul(room)).clamp(lo.mul(.96), hi.mul(1.02).min(.9995)); col.assign(e.div(e.oneMinus())); }
      col.addAssign(this.bloomNode.rgb); const ex = this.exposureTex ? this.exposureTex : exposureNode; col.mulAssign(ex); col.mulAssign(u.warm); const vg = float(1).sub(u.vignette.mul(smoothstep(.12, .62, r2))); col.mulAssign(vg);
      /* camera curve instead of a film simulation: a straight middle, a soft shoulder that still reaches white, and a toe. Half per channel (highlights
         bleach like on a sensor), half on brightness only (colours of paint, roofs and sea stay what they are). Constants fitted to refs/targets with tools/look/grade.py */
      const A = 1.15, M = .18, LL = .3, K = 1.38, l0 = (1 - M) * LL / A, S0 = M + l0, S1 = M + A * l0, C2 = A / (1 - S1);
      const curve = (x: any, one: any) => { const q = clamp(x.div(M), 0, 1), w0 = one.sub(q.mul(q).mul(q.mul(-2).add(3))), w2 = step(one.mul(S0), x); return pow(max(x.div(M), one.mul(1e-6)), one.mul(K)).mul(M).mul(w0).add(x.sub(M).mul(A).add(M).mul(one.sub(w0).sub(w2).max(0))).add(one.sub(exp(x.sub(S0).mul(-C2)).mul(1 - S1)).mul(w2)); };
      col.mulAssign(u.gain); const L = max(dot(col, vec3(.2126, .7152, .0722)), 1e-5).toVar(), keep = col.mul(curve(L, float(1)).div(L)), per = curve(col, vec3(1)); const m = clamp(mix(keep, per, u.sensor), 0, 1.2);
      const enc = pow(max(m, vec3(1e-6)), vec3(1 / 2.2)).toVar(); { const k = enc.oneMinus().max(0), k2 = k.mul(k); enc.subAssign(k2.mul(k2).mul(u.black)); } const g = dot(enc, vec3(.2126, .7152, .0722)); enc.assign(mix(vec3(g), enc, u.sat));
      const n = fract(sin(dot(screenCoordinate.xy.add(u.time.mul(61.7).mod(97).floor().mul(vec2(13.1, 7.7))), vec2(12.9898, 78.233))).mul(43758.5453)).sub(.5); enc.addAssign(n.mul(u.grain).mul(float(1.15).sub(g.clamp(0, 1)))); enc.assign(clamp(enc, 0, 1)); enc.assign(mix(enc, vec3(1), u.flash)); enc.mulAssign(u.fade); return vec4(enc, 1);
    })();
    const pl = (this.pipeline = new THREE.RenderPipeline(this.renderer, final)); pl.outputColorTransform = false; this.first = true;
  }
  /** jump the exposure immediately, e.g. after a cut between replay cameras */ cut() { this.first = true; }
  render(dt: number, time: number) {
    const u = this.u; u.dt.value = Math.min(dt, .1); u.time.value = time; u.snap.value = this.first ? 1 : 0; FINE.value = Math.log2(this.scaleV) - this.fine; this.pipeline.render(); FINE.value = 0; this.renderer.compute(this.computeExposure); if (this.warm === undefined) this.warm = 0; if (this.first && ++this.warm > 3) { this.first = false; this.warm = 0; }
  }
}
