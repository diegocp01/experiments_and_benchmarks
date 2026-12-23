// @ts-nocheck
/**
 * People materials (TSL). Body, head and accessories share one draw: aux = (part 0 body | 0.5 accessory | 1 head, eye flag or metalness, wind, skin).
 * Both classes extend MeshPhysicalNodeMaterial, so global lights, shadows, probes and fog apply as usual; only the response to direct light is specialised.
 */
import * as THREE from 'three/webgpu';
import { attribute, texture, uv, mix, float, vec2, vec3, vec4, step, smoothstep, normalMap, Fn, varying, normalView, normalViewGeometry, positionViewDirection, positionLocal, uniform, sin, pow, clamp, max, dot, normalize, BRDF_GGX, F_Schlick, BRDF_Lambert, diffuseContribution, specularColorBlended, specularColor, specularF90, roughness, modelWorldMatrix, tangentView, modelNormalMatrix, tangentLocal, cameraViewMatrix, property } from 'three/tsl';
const LUM = vec3(0.299, 0.587, 0.114);
/** xz = wind direction in world space (unit), y = strength 0..1 (about 4 m/s at 0.5), w = time in seconds */
export const windUniform = uniform(new THREE.Vector4(1, 0.35, 0, 0));
const sway = Fn(([p, w, amp]) => {
  const M = modelWorldMatrix, wd = vec3(windUniform.x, 0, windUniform.z), d = vec3(dot(M[0].xyz, wd), 0, dot(M[2].xyz, wd)), t = windUniform.w; const id = M[3].x.mul(1.7).add(M[3].z.mul(2.3));
  const gust = sin(t.mul(0.9).add(id)).mul(0.5).add(sin(t.mul(0.37).add(id.mul(1.9))).mul(0.5)).mul(0.45).add(0.6);
  const ph = p.x.mul(11).add(p.y.mul(7)).add(p.z.mul(9)).add(id); const f = sin(t.mul(7.3).add(ph)).mul(0.5).add(sin(t.mul(12.1).add(ph.mul(1.9)).add(1.3)).mul(0.28)).add(sin(t.mul(3.1).add(ph.mul(0.45)).add(2.1)).mul(0.6));
  return p.add(d.mul(gust.mul(0.75).add(f.mul(gust).mul(0.55))).mul(w).mul(windUniform.y).mul(amp)).add(vec3(0, f.mul(-0.22), 0).mul(w).mul(windUniform.y).mul(amp));
});
class SkinClothLighting extends THREE.PhysicalLightingModel {
  constructor(public skin, public fuzz) { super(); }
  direct({ lightDirection, lightColor, reflectedLight }) {
    const L = lightDirection, N = normalView, V = positionViewDirection, sk = this.skin; const nl = dot(N, L), ng = dot(normalViewGeometry, L), nv = clamp(dot(N, V), 0, 1);
    // subsurface scattering: light bleeds past the terminator, red furthest; bumps are softened per channel
    const w = vec3(0.42, 0.13, 0.055).mul(sk), nc = mix(vec3(nl), vec3(mix(nl, ng, 0.75), mix(nl, ng, 0.35), mix(nl, ng, 0.12)), sk); const dif = clamp(nc.add(w).div(w.add(1).mul(w.add(1))), 0, 1);
    const H = normalize(L.add(V)), F = F_Schlick({ f0: specularColor, f90: specularF90, dotVH: clamp(dot(V, H), 0, 1) }); const irr = clamp(nl, 0, 1).mul(lightColor);
    reflectedLight.directDiffuse.addAssign(dif.mul(lightColor).mul(BRDF_Lambert({ diffuseColor: diffuseContribution })).mul(F.oneMinus()));
    reflectedLight.directSpecular.addAssign(irr.mul(BRDF_GGX({ lightDirection: L, f0: specularColorBlended, f90: specularF90, roughness })).mul(this.multiScatteringCompensation));
    // fibre fuzz of cotton, linen and wool
    const rim = pow(nv.oneMinus(), 3.2).mul(clamp(nl.add(0.35).div(1.35), 0, 1)).mul(this.fuzz); reflectedLight.directDiffuse.addAssign(rim.mul(lightColor).mul(mix(diffuseContribution, vec3(dot(diffuseContribution, LUM)).add(0.06), 0.35)));
  }
}
class HairLighting extends THREE.PhysicalLightingModel {
  constructor(public tangent, public shift, public depth) { super(); }
  direct({ lightDirection, lightColor, reflectedLight }) {
    const L = lightDirection, N = normalView, V = positionViewDirection, H = normalize(L.add(V)); const nl = dot(N, L); const wrap = clamp(nl.add(0.35).div(1.35 * 1.2), 0, 1); const occ = mix(float(0.35), float(1), this.depth);
    const lobe = (s, p) => { const t = normalize(this.tangent.add(N.mul(s))), th = dot(t, H); return pow(max(th.mul(th).oneMinus(), 0.0001).sqrt(), p).mul(smoothstep(-0.6, 0.1, th).mul(0.6).add(0.4)); };
    const alb = diffuseContribution, tint = alb.div(max(max(alb.x, max(alb.y, alb.z)), 0.02)); const vis = clamp(nl.mul(1.6).add(0.25), 0, 1).mul(occ);
    reflectedLight.directDiffuse.addAssign(wrap.mul(occ).mul(lightColor).mul(BRDF_Lambert({ diffuseColor: alb })));
    reflectedLight.directSpecular.addAssign(lightColor.mul(vis).mul(vec3(0.95, 0.93, 0.9).mul(0.020).mul(lobe(this.shift.sub(0.10), 130)).add(mix(tint, alb, 0.45).mul(0.055).mul(lobe(this.shift.add(0.16), 26)))));
    // light carried through the outer strands when the sun is behind the head
    const back = pow(clamp(dot(L.negate(), V), 0, 1), 5).mul(clamp(nl.mul(-0.6).add(0.6), 0, 1)).mul(this.depth); reflectedLight.directDiffuse.addAssign(lightColor.mul(alb).mul(back).mul(0.35));
  }
}
class BodyMaterial extends THREE.MeshPhysicalNodeMaterial { skinNode; fuzzNode; setupLightingModel() { return new SkinClothLighting(this.skinNode, this.fuzzNode); } }
class HairMaterial extends THREE.MeshPhysicalNodeMaterial { tangentNode; shiftNode; coverNode; setupLightingModel() { return new HairLighting(this.tangentNode, this.shiftNode, this.coverNode); } }
export function bodyMaterial(tex) {
  const m = new BodyMaterial(); const aux = varying(attribute('aux', 'vec4')), isHead = step(0.75, aux.x), isAcc = step(0.25, aux.x).mul(isHead.oneMinus()), eye = step(0.5, aux.y).mul(isHead), metal = aux.y.mul(isAcc), skin = smoothstep(0.4, 0.6, aux.w).mul(eye.oneMinus()).toVar(), cloth = skin.oneMinus().mul(eye.oneMinus()).mul(isAcc.oneMinus()).toVar();
  const u = uv(); const c = mix(mix(texture(tex.body), texture(tex.head), isHead), texture(tex.acc), isAcc).toVar(); const df = texture(tex.detail, u.mul(vec2(38, 38))), ds = texture(tex.detail, u.mul(mix(float(26), float(15), isHead))).a.toVar();
  const lum = dot(c.rgb, LUM); const haired = smoothstep(0.10, 0.025, lum).mul(skin); // brows, beard, painted scalp
  const tone = float(1).add(df.b.sub(0.5).mul(0.42).mul(cloth)).add(ds.sub(0.55).mul(0.16).mul(skin)); const eyeShade = mix(float(1), float(0.80), eye);
  m.colorNode = vec4(c.rgb.mul(tone).mul(eyeShade), 1); m.roughnessNode = clamp(mix(c.a.add(ds.sub(0.5).mul(-0.22).mul(skin)).add(haired.mul(0.15)), float(0.06), eye), 0.05, 1); m.metalnessNode = metal; m.specularIntensityNode = mix(float(1), float(0.72), skin.mul(haired.oneMinus())).mul(mix(float(1), float(0.6), cloth));
  const nb = texture(tex.bodyN).rg, nh = texture(tex.headN).rg; const n0 = mix(nb, nh, isHead).mul(2).sub(1).mul(isAcc.oneMinus()).mul(eye.oneMinus()).mul(mix(float(1.15), float(1.05), skin)); const fine = df.rg.sub(0.5).mul(cloth).mul(0.55); const e = float(1 / 512); const du = ds.sub(texture(tex.detail, u.mul(mix(float(26), float(15), isHead)).add(vec2(e.mul(2), 0))).a), dv = ds.sub(texture(tex.detail, u.mul(mix(float(26), float(15), isHead)).add(vec2(0, e.mul(2)))).a);
  const n = n0.add(fine).add(vec2(du, dv.negate()).mul(0.9).mul(skin)); m.normalNode = normalMap(vec3(n, dot(n, n).oneMinus().max(0.05).sqrt()).mul(0.5).add(0.5));
  m.skinNode = skin.mul(haired.oneMinus()); m.fuzzNode = cloth.mul(smoothstep(0.55, 0.9, c.a)).mul(0.22); m.positionNode = sway(positionLocal, attribute('aux', 'vec4').z, 0.020); return m;
}
export type HairMode = 'a2c' | 'hash' | 'test';
export function hairMaterial(tex, mode = 'a2c') {
  const m = new HairMaterial(); const c = texture(tex.hair).toVar(), aux = varying(attribute('aux', 'vec4')), depth = clamp(aux.x, 0, 1); const st = texture(tex.hair, uv().mul(vec2(1, 1))).g; const streak = texture(tex.detail, uv().mul(vec2(9, 0.6))).b.sub(0.5);
  m.colorNode = vec4(c.rgb.mul(mix(float(0.5), float(1.05), depth)).mul(streak.mul(0.5).add(1)), c.a); m.side = THREE.DoubleSide; m.roughnessNode = float(0.52); m.specularIntensityNode = float(0.28).mul(mix(float(0.4), float(1), depth)); m.normalNode = normalViewGeometry; m.aoNode = mix(float(0.4), float(1), depth); m.positionNode = sway(positionLocal, attribute('aux', 'vec4').z, 0.026);
  m.tangentNode = normalize(varying(cameraViewMatrix.mul(vec4(modelWorldMatrix.mul(vec4(tangentLocal, 0)).xyz, 0)).xyz)); m.shiftNode = streak.mul(0.35).add(st.sub(0.2).mul(0.15)); m.coverNode = depth; setHairMode(m, mode); return m;
}
export function setHairMode(m, mode) { m.alphaHash = mode === 'hash'; m.alphaToCoverage = mode === 'a2c'; m.alphaTest = mode === 'hash' ? 0 : mode === 'a2c' ? 0.32 : 0.42; m.needsUpdate = true; }
