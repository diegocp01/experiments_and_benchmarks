// @ts-nocheck  TSL graphs are easier to read untyped
import * as THREE from 'three/webgpu';
import { Fn, attribute, cameraProjectionMatrix, clamp, cross, dot, float, fract, max, min, mix, modelViewMatrix, normalGeometry, normalViewGeometry, normalize, oneMinus, positionGeometry, positionLocal, positionView, positionViewDirection, pow, reflect, screenCoordinate, select, smoothstep, sqrt, step, tangentGeometry, tangentView, texture, uniform, uniformArray, uv, vec2, vec3, vec4, sin, abs, exp, floor, interleavedGradientNoise, roughness as roughnessProp, normalView, clearcoatNormalView, mx_noise_float, transformNormalToView, sign } from 'three/tsl';

/** Values shared by every cockpit material. Set once per frame by Cockpit. */
export const shared = {
  sun: uniform(new THREE.Vector3(-.6588, .7314, .1765)), // direction to the sun, car frame
  display: uniform(1), led: uniform(1), interior: uniform(new THREE.Color(.055, .050, .060)), helmetFade: uniform(1), trimFade: uniform(0), reversed: uniform(0),
  wheelX: uniform(new THREE.Vector3(-1, 0, 0)), wheelY: uniform(new THREE.Vector3(0, .944, .33)), // right / up of the wheel face for the driver, car frame
};
/** opening of the survival cell (superellipse in the plane y), mirrored from cockpit.glb extras */
export const OPEN = { zc: .21, az: .51, ax: .265, n: 2.6, y: .645 };

/** 0..1 how much of the outside world a reflection leaving P (car frame) along R can see: through the opening, past the driver's own helmet and chest */
const skyVisibility = Fn(([P, R, rough]) => {
  const t = float(OPEN.y).sub(P.y).div(max(R.y, .02)), Q = P.xz.add(R.xz.mul(t)), e = pow(abs(Q.x).div(OPEN.ax), OPEN.n).add(pow(abs(Q.y.sub(OPEN.zc)).div(OPEN.az), OPEN.n)), s = rough.mul(.75).add(.10);
  const inside = oneMinus(smoothstep(oneMinus(s), s.add(1), e)).mul(smoothstep(rough.mul(-.35).sub(.02), rough.mul(.35).add(.10), R.y)), vis = mix(inside, float(1), smoothstep(-.012, .03, P.y.sub(OPEN.y)));
  const blob = (cx, cy, cz, r) => { const c = vec3(cx, cy, cz).sub(P), a = dot(c, R), d = c.sub(R.mul(max(a, 0))).length(); return oneMinus(oneMinus(smoothstep(float(r).mul(oneMinus(rough.mul(.45))).mul(.86), float(r).mul(rough.mul(.8).add(1.14)), d)).mul(smoothstep(.02, .12, a))); };
  return vis.mul(blob(0, .775, -.055, .150)).mul(blob(0, .50, -.06, .235));
});
/** image based light that respects the cockpit opening instead of leaking sky into the footwell */
class CockpitEnvironment extends THREE.EnvironmentNode {
  setup(builder) {
    super.setup(builder); const c = builder.context, toCar = (v) => vec4(v, 0).mul(modelViewMatrix).xyz.normalize(), P = positionLocal.toVarying('v_carPos'), V = positionViewDirection, N = normalView, r = roughnessProp;
    const vis = skyVisibility(P, toCar(mix(reflect(V.negate(), N), N, pow(r, 4)).normalize()), r).toVar(), inner = c.irradiance.div(Math.PI).mul(shared.interior.mul(2));
    c.radiance.assign(mix(inner, c.radiance, vis)); const cc = c.lightingModel.clearcoatRadiance; if (cc) { const NC = clearcoatNormalView, v2 = skyVisibility(P, toCar(reflect(V.negate(), NC)), float(.05)); cc.assign(mix(inner, cc, v2)); }
  }
}
const withEnv = (Base) => class extends Base { setupEnvironment(builder) { const e = super.setupEnvironment(builder); return e ? new CockpitEnvironment(e.envNode) : null; } customProgramCacheKey() { return super.customProgramCacheKey() + '|cockpit'; } };
export const StdMat = withEnv(THREE.MeshStandardNodeMaterial), PhysMat = withEnv(THREE.MeshPhysicalNodeMaterial);

/** apply a tangent space slope (image x right, y up) sampled at uvN to the geometric normal; frame from screen derivatives, so it survives skinning */
const bumpUV = Fn(([uvN, sl]) => { const N = normalViewGeometry, q0 = positionView.dFdx(), q1 = positionView.dFdy(), a = uvN.dFdx(), b = uvN.dFdy(), p1 = cross(q1, N), p0 = cross(N, q0), T = p1.mul(a.x).add(p0.mul(b.x)), B = p1.mul(a.y).add(p0.mul(b.y)), k = max(max(dot(T, T), dot(B, B)), 1e-20).inverseSqrt(); return normalize(N.add(T.mul(k).mul(sl.x)).sub(B.mul(k).mul(sl.y))); });
const slope = (rg) => { const n = rg.mul(2).sub(1); return n.div(sqrt(max(oneMinus(dot(n, n)), .08))); };
/** triplanar lookup in rest space for skinned surfaces; returns view-space normal and the blended ba channels */
function triplanar(tex, scale, k) {
  const P = positionGeometry.mul(scale), Nr = normalize(normalGeometry), w0 = pow(abs(Nr), vec3(6)), w = w0.div(w0.x.add(w0.y).add(w0.z)).toVar();
  const X = texture(tex, P.zy), Y = texture(tex, P.xz), Z = texture(tex, P.xy), sx = slope(X.xy), sy = slope(Y.xy), sz = slope(Z.xy);
  const G = vec3(0, sx.y.negate(), sx.x).mul(w.x).add(vec3(sy.x, 0, sy.y.negate()).mul(w.y)).add(vec3(sz.x, sz.y.negate(), 0).mul(w.z)).mul(k);
  const Tr = normalize(tangentGeometry.xyz), Br = cross(Nr, Tr), N = normalViewGeometry, T = normalize(tangentView), B = cross(N, T);
  return { n: normalize(N.add(T.mul(dot(G, Tr))).add(B.mul(dot(G, Br)))), ba: X.zw.mul(w.x).add(Y.zw.mul(w.y)).add(Z.zw.mul(w.z)) };
}
const facing = () => clamp(dot(normalViewGeometry, positionViewDirection), 0, 1);
/** normal bent by a height in metres, for shapes without texture coordinates */
const bumpH = Fn(([h]) => { const N = normalViewGeometry, sx = positionView.dFdx(), sy = positionView.dFdy(), r1 = cross(sy, N), r2 = cross(N, sx), det = dot(sx, r1); return normalize(abs(det).mul(N).sub(r1.mul(h.dFdx()).add(r2.mul(h.dFdy())).mul(sign(det)))); });
/** soft retro-reflective rim of short fibres */
const fuzz = (c, k, p = 3) => c.mul(pow(oneMinus(facing()), p).mul(k).add(1));
/** label atlas, only on faces that look at the driver */
const AX = new THREE.Vector3(0, .33, -.944).normalize();
const label = (T) => { const l = texture(T.wheel_labels, uv(1)), front = step(.80, dot(normalGeometry, vec3(AX.x, AX.y, AX.z))).mul(step(0, uv(1).x)); return { rgb: l.rgb, a: l.a.mul(front) }; };
const vcol = () => { const c = attribute('col', 'vec4').rgb; return c.mul(c); }; // square-root encoded albedo
const prm = () => attribute('prm', 'vec4'); // roughness, metalness, ao, slot specific
const fadeMask = (f) => interleavedGradientNoise(screenCoordinate.xy).lessThan(f);

export function buildMaterials(T) {
  const M = {};
  { // plain parts: colour, roughness and metalness come from the vertices
    const m = M.uber = new StdMat(), g = texture(T.grunge, uv().mul(6)), g2 = texture(T.grunge, uv().mul(1.3)), l = label(T), p = prm(), base = vcol();
    m.colorNode = mix(base.mul(g.r.mul(.24).add(.88)).add(vec3(.10, .095, .085).mul(g2.a).mul(.35).mul(oneMinus(p.y))), l.rgb.mul(.86), l.a); m.roughnessNode = clamp(p.x.add(g.r.sub(.5).mul(.22)).add(g2.g.sub(.5).mul(.20)).add(g2.b.mul(.16)), .07, 1).mix(float(.42), l.a); m.metalnessNode = p.y.mul(oneMinus(l.a)); m.aoNode = p.z; m.name = 'uber';
  }
  { // 2x2 twill under resin. Fibre term is part of the albedo so that it obeys shadow and occlusion.
    const m = M.carbon = new PhysMat(), uvC = uv().mul(62.5), c = texture(T.carbon, uvC), g = texture(T.grunge, uv().mul(3.1)), l = label(T), p = prm(), warp = c.b, sl = slope(c.xy).mul(.55), n = bumpUV(uvC, sl), V = positionViewDirection;
    const fib = Fn(() => { const N = normalViewGeometry, q0 = positionView.dFdx(), q1 = positionView.dFdy(), a = uvC.dFdx(), b = uvC.dFdy(), p1 = cross(q1, N), p0 = cross(N, q0), Tu = normalize(p1.mul(a.x).add(p0.mul(b.x)).add(1e-9)), Tv = normalize(p1.mul(a.y).add(p0.mul(b.y)).add(1e-9)), F = normalize(mix(Tu, Tv, warp).add(N.mul(mix(sl.x, sl.y, warp)).mul(-.8))), L = normalize(modelViewMatrix.mul(vec4(shared.sun, 0)).xyz), H = normalize(L.add(V)), th = dot(F, H), s = sqrt(max(oneMinus(th.mul(th)), 0)), U = normalize(modelViewMatrix.mul(vec4(0, 1, .15, 0)).xyz.add(V)), tu = dot(F, U), su = sqrt(max(oneMinus(tu.mul(tu)), 0)); return pow(s, 90).mul(.17).add(pow(s, 14).mul(.030)).add(pow(su, 10).mul(.034)); })();
    m.colorNode = mix(vec3(.0085, .0087, .0095).add(vec3(.98, 1, 1.04).mul(fib)).mul(c.a.mul(.75).add(.25)).add(vec3(.10, .095, .085).mul(g.a).mul(.25)), l.rgb.mul(.86), l.a); m.normalNode = n; m.roughnessNode = mix(clamp(p.x.add(g.g.sub(.5).mul(.22)).add(g.b.mul(.15)), .1, 1), float(.45), l.a); m.metalnessNode = float(0); m.aoNode = p.z;
    m.clearcoatNode = p.w; m.clearcoatRoughnessNode = clamp(float(.07).add(g.g.sub(.35).mul(.16)).add(g.b.mul(.25)), .04, .6); m.clearcoatNormalNode = normalViewGeometry; m.name = 'carbon';
  }
  const cloth = (name, tex, rep, k, col, rough, fz, extra?) => { const m = M[name] = new StdMat(), u = uv().mul(rep), t = texture(tex, u), p = prm(), c = vcol().mul(col); m.normalNode = bumpUV(u, slope(t.xy).mul(k)); let a = fuzz(c.mul(t.b.mul(.75).add(.45)), fz); if (extra) a = extra(a, t, u); m.colorNode = a; m.roughnessNode = float(rough); m.aoNode = p.z.mul(t.b.mul(.4).add(.6)); m.name = name; return m; };
  cloth('suede', T.suede, 62.5, .8, 1, .95, 1.6, (a, t) => a.mul(t.a.mul(.5).add(.75))); cloth('foam', T.suit_fabric, 60, .8, 1, .9, 1.2);
  cloth('belt', T.webbing, 1, 1, 1, .62, .6, (a, t) => mix(a, a.mul(2.4).add(.02), t.a.mul(.8)));
  { const m = M.grip = new StdMat(), u = uv().mul(62.5), t = texture(T.grip, u), g = texture(T.grunge, uv().mul(4)), p = prm(); m.normalNode = bumpUV(u, slope(t.xy).mul(.85)); m.colorNode = vcol().mul(t.b.mul(.55).add(.55)).mul(t.a.mul(.4).add(.8)).add(vec3(.05, .047, .042).mul(g.a).mul(.5)); m.roughnessNode = clamp(float(.52).add(t.a.sub(.5).mul(.22)).add(g.g.sub(.5).mul(.22)), .2, 1); m.aoNode = p.z.mul(t.b.mul(.5).add(.5)); m.name = 'silicone_grip'; }
  { // halo: titanium hoop wrapped in matte 2x2 twill, no UVs, triplanar in object space
    const m = M.halo = new PhysMat(), Nr = normalize(normalGeometry), w0 = pow(abs(Nr), vec3(5)), w = w0.div(w0.x.add(w0.y).add(w0.z)).toVar(), P = positionGeometry.mul(52), X = texture(T.carbon, P.zy), Y = texture(T.carbon, P.zx), Z = texture(T.carbon, P.xy), Q = positionGeometry.mul(5), g = texture(T.grunge, Q.zy).mul(w.x).add(texture(T.grunge, Q.xz).mul(w.y)).add(texture(T.grunge, Q.xy).mul(w.z)), p = prm();
    const sx = slope(X.xy), sy = slope(Y.xy), sz = slope(Z.xy), G = vec3(0, sx.y, sx.x).mul(w.x).add(vec3(sy.y, 0, sy.x).mul(w.y)).add(vec3(sz.x, sz.y, 0).mul(w.z)), warp = X.b.mul(w.x).add(Y.b.mul(w.y)).add(Z.b.mul(w.z));
    /* the two directions of the weave catch the light differently, so one is a little darker and smoother */ m.normalNode = transformNormalToView(normalize(Nr.add(G.mul(.42)))); m.colorNode = mix(vec3(.0085, .0088, .0095), vec3(.021, .0215, .023), warp).mul(g.r.mul(.4).add(.8)).add(vec3(.045, .042, .037).mul(g.a).mul(.22)); m.roughnessNode = clamp(mix(float(.50), float(.68), warp).add(g.g.sub(.5).mul(.2)), .35, 1); m.aoNode = p.z; m.specularIntensity = .5; m.name = 'halo';
  }
  { // display seen through 1.1 mm of cover glass; the picture is found from the wheel-face coordinate, so it has real parallax
    const m = M.screen = new StdMat(); m.userData.restless = 1; const g = texture(T.grunge, uv(1).mul(3)); M.setDash = (tex, active) => { // active = [width, height, centre u, centre v] in mm on the face
      const face = vec2(uv(1).x.mul(300).sub(150), uv(1).y.mul(-187.5).add(93.75)), v = vec4(positionViewDirection, 0).mul(modelViewMatrix).xyz, q = face.sub(vec2(dot(v, shared.wheelX), dot(v, shared.wheelY)).mul(.72)).sub(vec2(active[2], active[3])).div(vec2(active[0], active[1])), st = vec2(q.x.add(.5), float(.5).sub(q.y)), inA = step(0, st.x).mul(step(st.x, 1)).mul(step(0, st.y)).mul(step(st.y, 1));
      m.emissiveNode = texture(tex, st).rgb.mul(inA).mul(shared.display).mul(mix(.55, 1, pow(facing(), .5))); };
    m.colorNode = vec3(.004, .004, .005).add(vec3(.05).mul(g.a).mul(.4)); m.roughnessNode = clamp(float(.09).add(g.g.sub(.45).mul(.32)).add(g.b.mul(.22)), .05, .6); m.metalnessNode = float(0); m.name = 'screen';
  }
  { const m = M.led = new StdMat(); m.userData.restless = 1; const col = M.ledColors = uniformArray(Array.from({ length: 21 }, () => new THREE.Vector3()), 'vec3'), i = attribute('led', 'float').add(.5).toInt(), c = col.element(i).toVarying('v_led'), f = facing(); m.colorNode = vec3(.045, .046, .05); m.roughnessNode = float(.22); m.emissiveNode = c.mul(shared.led).mul(pow(f, 3).mul(.8).add(.2)).add(c.dot(vec3(.3333)).mul(shared.led).mul(pow(f, 24)).mul(.55)); m.aoNode = prm().z; m.name = 'led'; }
  { // overall and gloves: violet, coral and ivory cloth, printed and stitched (assets-src/cockpit/sleeve.py, glove.py). Masks: r violet, g coral, b ivory, rest black; a shade
    const INK = { v: vec3(.071, .037, .192), c: vec3(.74, .105, .066), i: vec3(.66, .625, .55), k: vec3(.017, .016, .019) }, ink = (k) => INK.v.mul(k.r).add(INK.c.mul(k.g)).add(INK.i.mul(k.b)).add(INK.k.mul(clamp(oneMinus(k.r.add(k.g).add(k.b)), 0, 1))).mul(k.a);
    { const m = M.suit = new StdMat(), U = uv(), art = step(0, U.x), k = texture(T.suit_mask, U), n = texture(T.suit_nrm, U), t = triplanar(T.suit_fabric, 52, .95), ao = attribute('ao', 'float'), print = n.b.mul(art); m.normalNode = normalize(t.n.add(bumpUV(U, slope(n.xy)).sub(normalViewGeometry).mul(art)));
      m.colorNode = fuzz(mix(vcol().mul(2.5), ink(k), art).mul(mix(t.ba.x.mul(1.15).add(.20), float(1), print.mul(.7))), .42); m.roughnessNode = mix(float(.96), float(.62), print); m.aoNode = ao.mul(t.ba.x.mul(.3).add(.7)); m.name = 'suit'; }
    { const m = M.glove = new StdMat(), U = uv(), k = texture(T.glove_mask, U), n = texture(T.glove_nrm, U), t = triplanar(T.glove_fabric, 52, .95), ao = attribute('ao', 'float'), sil = n.b; m.normalNode = normalize(bumpUV(U, slope(n.xy)).add(t.n.sub(normalViewGeometry).mul(oneMinus(sil.mul(.85)))));
      m.colorNode = fuzz(ink(k).mul(mix(t.ba.x.mul(1.15).add(.20), float(1), sil)), .38); m.roughnessNode = mix(float(.94), float(.50), sil); m.aoNode = ao.mul(t.ba.x.mul(.3).add(.7)); m.name = 'glove'; }
  }
  { // helmet outside
    const m = M.helmet_paint = new THREE.MeshPhysicalNodeMaterial(), a = texture(T.helmet_art, uv()), g = texture(T.grunge, uv().mul(vec2(6, 3))); m.colorNode = a.rgb.mul(.92); m.roughnessNode = clamp(float(.42).add(g.r.sub(.5).mul(.12)), .1, 1); m.clearcoat = 1; m.clearcoatRoughnessNode = clamp(float(.045).add(g.g.sub(.4).mul(.08)).add(g.b.mul(.15)), .03, .4); m.aoNode = attribute('ao', 'float'); m.maskNode = fadeMask(shared.helmetFade); m.name = 'helmet_paint';
    const u = M.helmet_parts = new THREE.MeshStandardNodeMaterial(), p = prm(), gg = texture(T.grunge, uv().mul(6)); u.colorNode = vcol().mul(gg.r.mul(.24).add(.88)); u.roughnessNode = clamp(p.x.add(gg.r.sub(.5).mul(.2)), .06, 1); u.metalnessNode = p.y; u.aoNode = p.z; u.maskNode = fadeMask(shared.helmetFade); u.name = 'helmet_parts';
    // mirror-coated visor: dark violet body with a gold to magenta interference coat
    const v = M.visor = new THREE.MeshPhysicalNodeMaterial(), f = facing(), vg = texture(T.visor_grime, uv()); v.colorNode = mix(vec3(.62, .20, .55), vec3(.95, .55, .22), smoothstep(.15, .95, f)).mul(mix(vec3(1), vec3(.55, .45, 1.1), smoothstep(.35, .75, uv().y))); v.metalnessNode = float(.92); v.roughnessNode = clamp(float(.07).add(vg.r.mul(.12)).add(vg.g.mul(.3)), .05, .6); v.clearcoat = 1; v.clearcoatRoughness = .03; v.maskNode = fadeMask(shared.helmetFade); v.name = 'visor';
  }
  // helmet inside, attached to the eye: depth is written by hand, so no camera near plane can cut it
  const nearClip = Fn(() => { const c = cameraProjectionMatrix.mul(modelViewMatrix.mul(vec4(positionLocal, 1))), d = clamp(c.w.mul(.02), 0, .01); return vec4(c.xy, c.w.mul(mix(d, oneMinus(d), shared.reversed)), c.w); })();
  { const m = M.helmet_trim = new THREE.MeshStandardNodeMaterial({ transparent: true, depthWrite: true }), s = attribute('soft', 'float'), t = texture(T.suit_fabric, uv().mul(28)), side = clamp(normalViewGeometry.z.mul(.5).add(.5), 0, 1); m.colorNode = vec3(.016, .0155, .018).mul(t.b.mul(.6).add(.55)).mul(side.mul(.8).add(.35)); m.roughnessNode = float(.93); m.opacityNode = smoothstep(0, 1, s).mul(shared.trimFade); m.vertexNode = nearClip; m.envMapIntensity = .55; m.name = 'helmet_trim'; }
  { // visor inner face: grime only shows where it catches the sun or a bright background
    const m = M.visor_inner = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, depthTest: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending }), g = texture(T.visor_grime, uv()), L = normalize(modelViewMatrix.mul(vec4(0, 0, -1, 0)).xyz), sunV = M.sunView = uniform(new THREE.Vector3(0, .7, -.7)), col = M.sunColor = uniform(new THREE.Color(1, .95, .88)), c = clamp(dot(positionViewDirection.negate(), sunV), 0, 1);
    m.colorNode = col.mul(g.r.mul(pow(c, 10).mul(.10).add(.0035)).add(g.g.mul(pow(c, 5).mul(.07).add(.006))).add(g.b.mul(pow(c, 26)).mul(.05))).mul(M.grime = uniform(1)); m.opacityNode = shared.trimFade; m.vertexNode = nearClip; m.name = 'visor_inner'; }
  M.mirror = (tex, flipU) => { const m = new PhysMat(); m.userData.restless = .97; const g = texture(T.grunge, uv().mul(vec2(2, .7))), u = vec2(flipU ? oneMinus(uv().x) : uv().x, uv().y); const pic = tex ? texture(tex, u).rgb : vec3(.2); m.colorNode = vec3(.01); m.roughnessNode = float(.4); m.emissiveNode = mix(pic.mul(.86), vec3(pic.dot(vec3(.3333))).mul(.9), g.a.mul(.25).add(g.g.mul(.06))); m.clearcoat = .4; m.clearcoatRoughness = .12; m.name = 'mirror_glass'; return m; };
  for (const k in M) if ((M as any)[k]?.isMaterial) (M as any)[k].userData.probe = true; return M;
}

/** one-mesh driver for the other cars; colour channels are a recolour mask */
export const buildLod1 = (tint) => { const m = new THREE.MeshStandardNodeMaterial(), k = attribute('color', 'vec4').rgb, rm = attribute('_rm', 'vec2'), c = tint.map((x) => uniform(x.isColor ? x : new THREE.Color(x))), s = k.x.add(k.y).add(k.z), base = c[0].mul(k.x).add(c[1].mul(k.y)).add(c[2].mul(k.z)); m.colorNode = mix(vec3(.022), base.div(max(s, 1e-3)), smoothstep(.02, .3, s)); m.roughnessNode = rm.x; m.metalnessNode = rm.y; m.aoNode = attribute('_ao', 'float'); m.tints = c; m.name = 'driver_lod1'; return m; };
