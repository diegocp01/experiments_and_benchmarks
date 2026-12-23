// @ts-nocheck
import * as THREE from 'three/webgpu';
import { attribute, texture, textureLoad, vec2, vec3, vec4, ivec2, float, int, select, mix, smoothstep, clamp, floor, fract, abs, max, min, sign, length, dot, cross, normalize, sin, uniform, positionView, positionWorld, normalView, faceDirection, dFdx, dFdy, step, pow, cameraPosition, cameraViewMatrix, mrt, normalGeometry, screenCoordinate, interleavedGradientNoise, hash, sqrt, varying, Fn } from 'three/tsl';
import { T } from './geo.ts';
export interface Tex { rail: THREE.Texture; noise: THREE.Texture; ads: THREE.Texture; pal: THREE.DataTexture; meta: any }
/** values the module changes at run time */
export const U = { lamp: uniform(1), light: uniform(1), screen: uniform(2.9), shift: uniform(new THREE.Vector3()), time: uniform(0) };
const dec = (c) => c.mul(c.mul(c.mul(.305306011).add(.682171111)).add(.012522878));
export async function loadTex(a): Promise<Tex> {
  const [rail, noise, ads, meta] = await Promise.all([a.texture('assets/trackside/rail.ktx2', { repeat: 1, aniso: 8 }), a.texture('assets/trackside/noise.ktx2', { repeat: 1, aniso: 8 }), a.texture('assets/trackside/ads.ktx2', { aniso: 12 }), a.json('assets/trackside/ads.json')]);
  const n = meta.cells.length, d = new Uint8Array(4 * 4 * n); meta.cells.forEach((c, j) => c.c.forEach((h, k) => { const v = parseInt(h.slice(1), 16); d.set([(v >> 16) & 255, (v >> 8) & 255, v & 255, 255], (j * 4 + k) * 4); })); const pal = new THREE.DataTexture(d, 4, n); pal.colorSpace = THREE.SRGBColorSpace; pal.needsUpdate = true; return { rail, noise, ads, pal, meta };
}
/** crisp artwork from the distance field atlas: cell id, u in cells (repeats), v 0..1 bottom to top */
export const artwork = (t: Tex, id, uv) => {
  const { cols, rows, cell, spread } = t.meta, dx = dFdx(uv), dy = dFdy(uv), sc = vec2(1 / cols, -1 / rows), f = vec2(fract(uv.x), uv.y.clamp(.004, .996)); const col = id.mod(cols), row = floor(id.div(cols).add(1e-3)); const p = vec2(col.add(f.x.clamp(.002, .998)).div(cols), row.add(1).sub(f.y).div(rows));
  const px = max(length(vec2(dx.x, dy.x)).mul(cell[0]), length(vec2(dx.y, dy.y)).mul(cell[1])), w = clamp(px.mul(.38 / spread), .035, .5); const s = texture(t.ads, p).grad(dx.mul(sc), dy.mul(sc)).rgb, k = smoothstep(vec3(.5).sub(w), vec3(.5).add(w), s); const L = (i) => textureLoad(t.pal, ivec2(int(i), int(id))).rgb;
  return mix(mix(mix(L(0), L(3), k.b), L(2), k.g), L(1), k.r);
};
/** surface gradient bump from a height in metres */
const bump = (h) => { const a = dFdx(positionView), b = dFdy(positionView), n = normalView, r1 = cross(b, n), r2 = cross(n, a), det = dot(a, r1); const g = r1.mul(dFdx(h)).add(r2.mul(dFdy(h))).mul(sign(det)); const q = n.mul(abs(det).max(1e-14)).sub(g); return q.div(length(q).max(1e-16)); };
/** antialiased joint lines: 1 inside a joint of width w (metres) at multiples of p */
const joint = (x, p, w) => { const P = float(p), q = x.div(P), f = max(dFdx(q).abs().add(dFdy(q).abs()), 1e-5), a = abs(fract(q.add(.5)).sub(.5)), hw = float(w).div(P).mul(.5), s = f.mul(.75); return float(1).sub(smoothstep(max(hw.sub(s), 0), hw.add(s), a)).mul(min(float(1), hw.mul(2).div(f).add(.12))); };
const h2 = (p) => fract(sin(dot(p, vec2(12.9898, 78.233))).mul(43758.5453));

/** One material for everything opaque beside the track. */
export function uber(t: Tex, side: THREE.Side = THREE.FrontSide) {
  const m = new THREE.MeshStandardNodeMaterial({ side }); m.name = 'trackside'; const uv = attribute('uv4', 'vec4'), vc = attribute('col', 'vec4'), mt = attribute('mt', 'vec4');
  const ty = floor(mt.z.mul(255).add(.5)), id = floor(mt.w.mul(255).add(.5)), is = (k) => ty.equal(float(k)), base = dec(vc.rgb).toVar();
  const rl = is(T.RAIL).or(is(T.FILM)), nuv = select(rl, uv.xy.mul(vec2(4.05, 1.7)), uv.xy).toVar(); const n1 = texture(t.noise, nuv.mul(.62)).toVar(), n2 = texture(t.noise, nuv.yx.mul(.071).add(.37)).toVar(), n3 = texture(t.noise, nuv.yx.mul(vec2(3.3, .8))).toVar(), rt = texture(t.rail, uv.xy).toVar();
  // galvanised beam, bare or painted: x = paint, y = wear
  const paint = mt.x, wear = mt.y; const back = rl.and(faceDirection.lessThan(0)); const galv = vec3(.40, .412, .425).mul(rt.r.mul(.46).add(.77)).mul(n2.g.mul(.34).add(.83)).mul(n3.b.sub(.5).mul(.09).add(n1.r.sub(.5).mul(.10)).add(1)); const chip = smoothstep(.46, .74, rt.b.mul(wear.mul(1.5).add(.25)).add(n1.r.sub(.5).mul(.12))), pm = select(back, 0, paint.mul(float(1).sub(chip))).toVar();
  const rub = smoothstep(.10, .95, rt.a.mul(wear.mul(1.2).add(.3))).toVar(); const railC = mix(mix(galv, base.mul(rt.r.mul(.5).add(.75)), pm), vec3(.045, .042, .040), rub.mul(.70)); const railR = mix(mix(float(.42).add(rt.g.mul(.16)).add(n1.b.sub(.5).mul(.10)).sub(chip.mul(.08)), float(.34).add(rt.g.mul(.2)), pm), .82, rub), railM = mix(.5, 0, pm).mul(float(1).sub(rub));
  // adverts: film over the beams (uv.zw) or flat sheets
  const film = is(T.FILM).and(back.not()), ad = film.or(is(T.AD)); const art = artwork(t, id, select(film, uv.zw, uv.xy)).toVar(); const filmC = mix(art.mul(n2.g.mul(.10).add(.95)).add(chip.mul(.10)), vec3(.035), rub.mul(.72));
  // mineral surfaces
  const conc = is(T.CONCRETE), tile = is(T.TILE), brick = is(T.BRICK), stone = is(T.STONE), asph = is(T.ASPHALT); const min_ = conc.or(stone).or(brick).or(asph); const mott = n2.g.sub(.5).mul(.62).add(n1.g.sub(.5).mul(.30)).add(n1.r.sub(.5).mul(.34)).add(n1.b.sub(.5).mul(select(conc, .34, .1))); const mc = base.mul(float(1).add(mott.mul(select(asph, .8, .75)))).mul(n1.a.mul(.42).add(.58));
  const by = uv.y.div(select(stone, .34, .105)), row = floor(by), bx = uv.x.div(select(stone, .62, .215)).add(row.mul(.5)).add(h2(vec2(row, 3)).mul(select(stone, .4, 0))), bl = h2(vec2(floor(bx), row)); const bj = max(joint(uv.y, select(stone, .34, .105), .008), joint(bx.mul(select(stone, .62, .215)), select(stone, .62, .215), .008)).mul(select(stone, .85, .55)); const blk = mc.mul(bl.mul(select(stone, .5, .34)).add(select(stone, .75, .83))).mul(float(1).sub(bj.mul(.62)));
  // tunnel tiles, 0.2 m, faint tone and tilt per tile
  const tq = floor(uv.xy.div(.2)), tr = h2(tq), tj = max(joint(uv.x, .2, .006), joint(uv.y, .2, .006)), dirt = clamp(n2.b.mul(.8).add(n1.b.mul(.5)).sub(.52), 0, 1); const tc = mix(base.mul(tr.mul(.12).add(.92)), base.mul(vec3(.36, .33, .29)), max(tj.mul(.8), dirt.mul(.45).add(float(1).sub(smoothstep(0, 1.1, uv.y)).mul(.22)))); 
  const lou = is(T.LOUVRE), lw = abs(fract(uv.y.div(.09)).sub(.5)).mul(2); const plain = base.mul(float(1).add(n2.g.sub(.5).mul(.22)).add(n1.r.sub(.5).mul(.07)));
  const lines = is(T.LINES), lineC = base; // road paint
  let alb = select(rl, select(film, filmC, railC), select(ad, mix(art.mul(n2.g.mul(.10).add(.94)), vec3(.032), smoothstep(.50, .74, n3.g.mul(.72).add(n2.r.mul(.40)).sub(.08)).mul(wear).mul(.62)), select(tile, tc, select(brick.or(stone), blk, select(min_, mc, select(lou, plain.mul(lw.mul(.55).add(.45)), select(lines, lineC.mul(n1.a.mul(.5).add(.5)).mul(n1.r.mul(.3).add(.8)), plain)))))));
  const rgh = select(rl, select(film, mix(.36, .8, rub), railR), select(ad, .42, select(tile, tr.mul(.10).add(.16).add(dirt.mul(.3)).add(tj.mul(.5)), select(min_, .86, mt.x.add(n1.r.sub(.5).mul(.10)).add(n2.g.sub(.5).mul(.12))))));
  const emi = is(T.EMIT).or(is(T.LAMP)), glass = is(T.GLASS); const met = select(rl, select(film, 0, railM), select(min_.or(ad).or(tile), 0, mt.y));
  m.colorNode = select(emi, vec3(.02), alb).clamp(0, .95); m.roughnessNode = select(glass, mt.x, rgh.clamp(.05, 1)); m.metalnessNode = met; m.emissiveNode = select(emi, base.mul(mt.x.mul(60)).mul(select(is(T.LAMP), U.lamp, U.light)), vec3(0));
  const H = select(min_, n1.r.mul(.0011).add(n1.a.mul(.0022)).sub(bj.mul(select(brick.or(stone), .006, 0))).add(select(stone, bl.mul(.02).add(n1.g.mul(.012)), 0)), select(tile, tj.mul(-.0014).add(tr.mul(uv.x.div(.2).fract().sub(.5)).mul(.0011)), select(rl, rt.b.mul(-.0005).add(rt.r.mul(.0016)).add(n2.g.mul(.004)).add(n3.b.mul(.00012)), select(lou, lw.mul(.02), select(is(T.CLOTH), n1.g.mul(.02).add(n2.g.mul(.05)), n2.g.mul(.0025))))));
  const near = float(1).sub(smoothstep(12, 60, length(positionView))); m.normalNode = select(emi.or(glass), normalView, normalize(mix(normalView, bump(H), near))); m.aoNode = vc.a; m.envMapIntensity = 1; return m;
}

/** integral of unit pulses of width t at every integer */
const pulse = (x, t) => floor(x).mul(t).add(min(fract(x), t));
/** share of a filter footprint w around x that is covered by pulses of width t with period 1 */
const cover = (x, w, t) => pulse(x.add(w.mul(.5)).add(t.mul(.5)), t).sub(pulse(x.sub(w.mul(.5)).add(t.mul(.5)), t)).div(w);
/** diamond wire mesh and cables: exact average at any distance, angle and speed. uv4 = along (m), up the sheet (m), first cable height, number of cables. Returns [alpha of wires, alpha of cables] */
const fenceCover = (uv, shift, extra = 0, gz = null) => {
  const Wd = .072, Hd = .072, wire = .0036, k = Math.hypot(1 / Wd, 1 / Hd), a = uv.x.div(Wd).add(uv.y.div(Hd)), b = uv.x.div(Wd).sub(uv.y.div(Hd)); const fw = (q, s) => max(abs(dFdx(q)).add(abs(dFdy(q))).mul(.72).add(abs(s)), 1e-4);
  const ws = shift ? vec2(shift.x.div(Wd).add(shift.y.div(Hd)), shift.x.div(Wd).sub(shift.y.div(Hd))) : vec2(0); const ga = gz ? gz.x : float(1), gb = gz ? gz.y : float(1); const ca = cover(a, fw(a, ws.x).add(extra / Wd), ga.mul(wire * k).min(.8)), cb = cover(b, fw(b, ws.y).add(extra / Wd), gb.mul(wire * k).min(.8)); const cp = .5, cv = uv.y.sub(uv.z).div(cp), cw = fw(cv, shift ? shift.y.div(cp) : float(0)).add(extra / cp), ct = float(.014 / cp); const inside = smoothstep(-.3, -.2, cv).mul(float(1).sub(smoothstep(uv.w.sub(.5), uv.w.sub(.2), cv)));
  return { mesh: float(1).sub(float(1).sub(ca).mul(float(1).sub(cb))).clamp(0, 1), cable: cover(cv, cw, ct).mul(inside).clamp(0, 1), a, b, cv };
};
export function fenceMaterial() {
  const m = new THREE.MeshStandardNodeMaterial({ side: THREE.DoubleSide, transparent: true, depthWrite: false }); m.name = 'fence'; m.forceSinglePass = true; m.shadowSide = THREE.DoubleSide; const uv = attribute('uv4', 'vec4'); m.maskShadowNode = fenceMask(uv);
  // Every root, division and normal below has a safe floor: a single NaN in the alpha would blend to black.
  // How far the sheet slides under this pixel while the shutter is open: camera travel projected along the view ray onto the sheet.
  const vr = positionWorld.sub(cameraPosition), ray = vr.div(length(vr).max(1e-3)), nw = normalGeometry.div(length(normalGeometry).max(1e-3)).toVar(), dn = dot(ray, nw).toVar(), sg = select(dn.lessThan(0), float(-1), float(1)); const sl = U.shift.sub(ray.mul(dot(U.shift, nw).div(dn.abs().max(.08).mul(sg)))); const sh = min(vec2(length(sl.xz), abs(sl.y)), vec2(6)).toVar();
  // round wires keep their width when the sheet is seen at a flat angle, so the mesh closes up
  const vn = dn.abs().max(.02), ua = vec3(nw.z.negate(), 0, nw.x).div(length(nw.xz).max(1e-3)), va = cross(nw, ua), pu = dot(ray, ua), pv = dot(ray, va), ga = pu.add(pv).mul(.7071).div(vn).toVar(), gb = pu.sub(pv).mul(.7071).div(vn).toVar(); const gz = vec2(sqrt(ga.mul(ga).add(1)), sqrt(gb.mul(gb).add(1)));
  const c = fenceCover(uv, sh, 0, gz), al = float(1).sub(float(1).sub(c.mesh).mul(float(1).sub(c.cable))).clamp(0, 1).toVar(), ck = c.cable.div(al.max(1e-3)).clamp(0, 1); m.opacityNode = al.mul(smoothstep(.002, .006, al)).clamp(0, 1); m.colorNode = mix(vec3(.34, .35, .36), vec3(.13, .13, .135), ck).max(0); m.roughnessNode = float(.52); m.metalnessNode = mix(.55, .5, ck).clamp(0, 1);
  const v = mrt({ velocity: vec4(0) }); v.setBlendMode('velocity', new THREE.BlendMode(THREE.MaterialBlending)); m.mrtNode = v; return m;
}
/** shadow mask of the sheet: noise at the density of the wires, which the soft sun filter turns into a veil with cable lines. Part of the fence material, because the game camera also draws every static mesh, so a separate shadow-only sheet would show up black. */
function fenceMask(uv) {
  const c = fenceCover(uv, null, .004), px = length(dFdx(positionWorld)).clamp(0, 10).toVar(), q = floor(uv.xy.div(max(px, .012)).mul(1.0001)); const cov = c.mesh.mul(.95).add(c.cable).clamp(0, 1); return cov.greaterThan(h2(q.mod(vec2(977, 991))).add(.02)).and(px.lessThan(.09));
}

/** LED wall: visible diode grid up close, bright against daylight; setMap(texture) swaps the picture */
export function screenMaterial(t: Tex) {
  const m = new THREE.MeshStandardNodeMaterial({ roughness: .5, metalness: 0 }); m.name = 'screen'; m.userData.restless = .95; const blank = new THREE.DataTexture(new Uint8Array([0, 0, 0, 255]), 1, 1); blank.colorSpace = THREE.SRGBColorSpace; blank.needsUpdate = true; const map = texture(blank), live = uniform(0), uv0 = attribute('uv', 'vec2'); m.colorNode = vec3(.012); const C = (n) => float(t.meta.cells.findIndex((c) => c.n === n));
  const row = floor(uv0.y.mul(9)), cards = ['VALDORO', 'GRANDPRIX', 'MONTECARLO'], sw = floor(U.time.div(7)).mod(3), id = select(sw.lessThan(.5), C(cards[0]), select(sw.lessThan(1.5), C(cards[1]), C(cards[2]))); const art = artwork(t, id, vec2(uv0.x.mul(1.1).sub(.05).clamp(0, 1), uv0.y.mul(2.25).sub(.625).clamp(0, 1))); const idle = art.mul(.8);
  const q = uv0.mul(vec2(800, 450)), d = length(fract(q).sub(.5)), f = dFdx(q).abs().add(dFdy(q).abs()).length(), dots = mix(float(1).sub(smoothstep(.28, .42, d)).mul(2.3), 1, smoothstep(.35, .9, f)); m.emissiveNode = mix(idle, map.sample(vec2(uv0.x, uv0.y.oneMinus())).rgb /* render targets start at the top */, live).mul(dots).mul(U.screen); m.setMap = (x) => { map.value = x ?? blank; live.value = x ? 1 : 0; }; return m;
}
