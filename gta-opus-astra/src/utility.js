// The pole line along the left curb and its cabling: wooden poles with side-arm crossarms, pin insulators, neutral and
// secondary racks, transformer cans with cutouts, telecom strands with splice cases and slack loops, cobra-head lights,
// sagging spans between poles and service drops to the buildings; plus the signal mast arm at the crosswalk.
// Wires are tubes whose radius is widened in the vertex shader to stay >= ~1px on screen, so they never shimmer away.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { tex, rng, lerp, rod, cyl, rbox, sphere, V, canvas } from './util.js';
import * as TX from './textures.js';
import { L, GUIDE, GX, GR, POLE_X, cityMats, decalPlane } from './city.js';
import { signCanvas } from './buildings.js';

export const wireUniforms = { uPx: { value: 0.0012 } };
export function updateWirePx(camera, heightPx) { wireUniforms.uPx.value = 2 * Math.tan(THREE.MathUtils.degToRad(camera.fov) / 2) / heightPx; }
function wireMaterial(color, rough = 0.5, metal = 0.1) {
  const m = new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: metal });
  m.onBeforeCompile = sh => {
    sh.uniforms.uPx = wireUniforms.uPx;
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute float wireR;\nuniform float uPx;')
      .replace('#include <begin_vertex>', `vec3 wc = position - normal * wireR;
        vec4 wv = modelViewMatrix * vec4(wc, 1.0);
        float wr = max(wireR, -wv.z * uPx * 0.41);
        vec3 transformed = wc + normal * wr;`);
  };
  m.customProgramCacheKey = () => 'wire';
  return m;
}
class Wires {
  constructor() { this.parts = new Map(); }
  add(mat, pts, r, seg = 24, rad = 5) {
    const g = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), seg, r, rad, false);
    g.setAttribute('wireR', new THREE.Float32BufferAttribute(new Float32Array(g.attributes.position.count).fill(r), 1));
    if (!this.parts.has(mat)) this.parts.set(mat, []);
    this.parts.get(mat).push(g);
  }
  span(mat, a, b, sag, r, n = 12) {
    const pts = [];
    for (let i = 0; i <= n; i++) { const t = i / n; pts.push(new THREE.Vector3().lerpVectors(a, b, t).add(V(0, -sag * 4 * t * (1 - t), 0))); }
    this.add(mat, pts, r, Math.max(12, Math.round(a.distanceTo(b) * 1.2)));
  }
  build(parent) {
    for (const [mat, list] of this.parts) {
      const m = new THREE.Mesh(mergeGeometries(list, false), mat);
      m.userData.keep = true; m.receiveShadow = true; m.castShadow = false; parent.add(m);
    }
  }
}

let PM = null;
function poleMats() {
  if (PM) return PM;
  const w = TX.wood(), C = cityMats();
  const map = tex(w.map, 1, 3), nrm = tex(w.normal, 1, 3, false);
  PM = {
    wood: new THREE.MeshStandardMaterial({ map, normalMap: nrm, normalScale: new THREE.Vector2(1.2, 1.2), roughness: 0.92, color: 0xd8cfc0 }),
    arm: new THREE.MeshStandardMaterial({ map: tex(w.map, 3, 0.3), roughness: 0.9, color: 0xbdb3a2 }),
    galv: C.galv, steel: C.steel,
    porcelain: new THREE.MeshPhysicalMaterial({ color: 0x9aa3a6, roughness: 0.18, clearcoat: 0.8 }),
    poly: new THREE.MeshStandardMaterial({ color: 0x5d625f, roughness: 0.5 }),
    xfmr: new THREE.MeshStandardMaterial({ color: 0x8d9597, metalness: 0.5, roughness: 0.45 }),
    black: new THREE.MeshStandardMaterial({ color: 0x141414, roughness: 0.55 }),
    pvc: new THREE.MeshStandardMaterial({ color: 0x9fa4a5, roughness: 0.6 }),
    lens: new THREE.MeshPhysicalMaterial({ color: 0xd7d2c0, roughness: 0.2, emissive: 0xffc98a, emissiveIntensity: 0.0, transmission: 0 }),
    yellow: new THREE.MeshStandardMaterial({ color: 0xe6c21d, roughness: 0.6 }),
    tagAlu: new THREE.MeshStandardMaterial({ color: 0xc8c8c4, metalness: 0.8, roughness: 0.35 }),
    wBare: wireMaterial(0x8a8a86, 0.35, 0.8), wDark: wireMaterial(0x151515, 0.55, 0.05), wTel: wireMaterial(0x0e0e0e, 0.6, 0.0), wGuy: wireMaterial(0x77797a, 0.4, 0.8),
  };
  return PM;
}
// lathe-turned pin insulator (skirts) and spool
let insGeo = null, spoolGeo = null;
function insulator() {
  if (!insGeo) insGeo = new THREE.LatheGeometry([[0.001, 0.25], [0.03, 0.25], [0.036, 0.225], [0.072, 0.175], [0.04, 0.162], [0.064, 0.118], [0.034, 0.105], [0.05, 0.07], [0.026, 0.06], [0.018, 0.0]].map(([x, y]) => new THREE.Vector2(x, y)).reverse(), 12);
  return insGeo;
}
function spool() {
  if (!spoolGeo) spoolGeo = new THREE.LatheGeometry([[0.03, -0.05], [0.045, -0.045], [0.038, -0.03], [0.038, 0.03], [0.045, 0.045], [0.03, 0.05]].map(([x, y]) => new THREE.Vector2(x, y)), 10);
  return spoolGeo;
}
function flyerCanvas(seed) {
  const r = rng(seed), lines = [['WE BUY', 'HOUSES', 'CASH'], ['LOST DOG', 'REWARD', ''], ['TUTORING', 'MATH', ''], ['CASH FOR', 'CARS', '24/7']][(r() * 4) | 0];
  return signCanvas([[lines[0], 0.2, '#111', 0.2], [lines[1], 0.24, '#c8231b', 0.45], [lines[2], 0.18, '#111', 0.68], ['305-555-01' + (10 + (r() * 89 | 0)), 0.1, '#111', 0.88, 'bold']], { w: 256, h: 340, bg: ['#fff', '#fff', '#f6ff7a', '#ff9ad5'][(r() * 4) | 0], seed, wear: 1.6 });
}

// one pole; returns world attachment points
function pole(g, x, z, o, r) {
  const P = poleMats(), H = 12.2, ca = 11.45, leads = [];
  const p = cyl(0.125, 0.175, H, P.wood, g, x, H / 2 - 0.05, z, 16); p.rotation.z = (r() - 0.5) * 0.012; p.rotation.x = (r() - 0.5) * 0.012;
  cyl(0.135, 0.135, 0.02, P.black, g, x, H - 0.05, z, 16);
  // side-arm crossarm toward the road (+x) with two braces
  rbox(2.55, 0.095, 0.115, 0.01, P.arm, g, x + 1.0, ca, z);
  rod([x + 0.12, ca - 0.78, z + 0.06], [x + 1.0, ca - 0.05, z + 0.06], 0.02, P.galv, g, 6); rod([x + 0.12, ca - 0.78, z - 0.06], [x + 1.0, ca - 0.05, z - 0.06], 0.02, P.galv, g, 6);
  const prim = [];
  for (const dx of [0.45, 1.3, 2.15]) { const m = new THREE.Mesh(insulator(), P.porcelain); m.position.set(x + dx, ca + 0.05, z); g.add(m); m.castShadow = true; prim.push(V(x + dx, ca + 0.05 + 0.25, z)); }
  // neutral + secondary rack + telecom bolts (all on the street face of the pole)
  const sp = (y, dz = 0) => { const m = new THREE.Mesh(spool(), P.porcelain); m.position.set(x + 0.24, y, z + dz); g.add(m); rbox(0.16, 0.03, 0.12, 0.005, P.galv, g, x + 0.12, y - 0.065, z + dz); return V(x + 0.24 + 0.045, y, z + dz); };
  const neutral = sp(10.5);
  rbox(0.04, 0.62, 0.05, 0.01, P.galv, g, x + 0.17, 8.55, z);
  const sec = [sp(8.8), sp(8.55), sp(8.3)];
  const tel = [V(x + 0.22, 6.65, z), V(x + 0.22, 6.2, z), V(x + 0.22, 5.8, z)];
  for (const t of tel) rbox(0.2, 0.05, 0.08, 0.01, P.galv, g, x + 0.12, t.y, z);
  // transformer can + fused cutout + arrester (field side)
  if (o.xfmr) {
    const tx = x - (o.lowerBank ? 0.37 : 0.5), tz = z - (o.lowerBank ? 0.52 : 0);
    const cy = o.lowerBank ? 8.74 : 9.35;
    cyl(0.29, 0.29, 1.05, P.xfmr, g, tx, cy, tz, 20);
    cyl(0.31, 0.30, 0.06, P.xfmr, g, tx, cy + 0.55, tz, 20);
    cyl(0.29, 0.29, 0.04, P.xfmr, g, tx, cy - 0.55, tz, 20);
    for (const y of [-0.23, 0.23]) rod([x, cy + y, z], [tx, cy + y, tz], 0.045, P.galv, g, 6);
    for (const dz of [-0.13, 0.13]) { const b = new THREE.Mesh(insulator(), P.poly); b.scale.setScalar(0.55); b.position.set(tx, cy + 0.57, tz + dz); g.add(b); }
    const co = cyl(0.025, 0.025, 0.42, P.porcelain, g, x + 0.2, 10.85, z + 0.18, 8); co.rotation.z = 0.35;
    rod([x + 0.12, 10.65, z + 0.18], [x + 0.28, 10.65, z + 0.18], 0.012, P.galv, g, 4);
    leads.push([V(x + 0.27, 11.06, z + 0.18), prim[0], 0.12, 'bare'], [V(x + 0.13, 10.64, z + 0.18), V(tx, cy + 0.73, tz + 0.13), 0.06, 'bare'], [V(tx, cy + 0.73, tz - 0.13), sec[0], 0.12, 'dark'], [V(tx, cy + 0.73, tz - 0.13), neutral, 0.05, 'bare']);
  }
  // cobra-head streetlight over the road
  if (o.light) {
    const arm = [V(x + 0.14, 8.95, z), V(x + 0.9, 9.3, z), V(x + 2.0, 9.45, z), V(x + 2.75, 9.42, z)];
    const t = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(arm), 16, 0.035, 8), P.galv); t.castShadow = true; g.add(t);
    const head = sphere(0.36, P.xfmr, g, x + 3.05, 9.4, z, 18, 10); head.scale.set(1, 0.3, 0.52); head.castShadow = true;
    const lens = sphere(0.3, P.lens, g, x + 3.1, 9.36, z, 16, 8); lens.scale.set(0.95, 0.18, 0.45);
    rbox(0.12, 0.06, 0.1, 0.02, P.black, g, x + 3.0, 9.53, z);
  }
  // riser conduit, pole tag, flyers, staples
  rod([x - 0.19, 0.15, z + 0.05], [x - 0.19, 8.3, z + 0.05], 0.03, P.pvc, g, 6);
  for (let y = 1; y < 8; y += 1.5) rbox(0.06, 0.03, 0.08, 0.005, P.galv, g, x - 0.17, y, z + 0.05);
  rbox(0.18, 0.12, 0.01, 0.005, P.tagAlu, g, x + 0.06, 2.3, z + 0.17).rotation.y = 0.3;
  if (o.flyers) for (let i = 0; i < 2 + (r() * 3 | 0); i++) { const a = (r() - 0.5) * 1.6 + 0.3, y = 1.4 + r() * 0.7; decalPlane(flyerCanvas(o.seed * 7 + i), 0.21, 0.28, g, x + Math.sin(a) * 0.17, y, z + Math.cos(a) * 0.17, a, { transparent: false }); }
  // splice case + slack loop on the main telecom strand
  if (o.splice) { const s = cyl(0.09, 0.09, 0.65, P.black, g, x + 0.22, 6.35, z - 1.4, 12); s.rotation.x = Math.PI / 2; s.castShadow = true; }
  if (o.guy) { const a = V(x - 0.1, 11.0, z), b = V(x - 0.1, 0.15, z + o.guy); rod(a, b, 0.008, P.galv, g, 4); const gd = rod(V(x - 0.1, 0.15, z + o.guy), V(x - 0.1, 2.3, z + o.guy * 0.8), 0.04, P.yellow, g, 8); }
  g.traverse(m => { if (m.isMesh && m.material !== PM.lens) { m.castShadow = true; m.receiveShadow = true; } });
  return { prim, neutral, sec, tel, leads, top: V(x, H, z) };
}
function segPillarClear(a, b) { // service drop in plan must stay clear of the guideway pillars
  for (const pz of GUIDE) {
    const ax = a.x - GX, az = a.z - pz, bx = b.x - GX, bz = b.z - pz, dx = bx - ax, dz = bz - az;
    const t = Math.max(0, Math.min(1, -(ax * dx + az * dz) / (dx * dx + dz * dz)));
    if (Math.hypot(ax + dx * t, az + dz * t) < GR + 0.25) return false;
  }
  return true;
}

export function buildUtilities(root, attach = []) {
  const P = poleMats(), g = new THREE.Group(); root.add(g);
  const W = new Wires(), r = rng(1212);
  const placedPole = (x, z, scale, angle, options) => {
    const support = new THREE.Group(); support.position.set(x, 0, z); support.scale.setScalar(scale); support.rotation.y = angle; g.add(support);
    const p = pole(support, 0, 0, options, r), world = v => support.localToWorld(v.clone());
    return { top: world(p.top), neutral: world(p.neutral), sec: p.sec.map(world), tel: p.tel.map(world), prim: p.prim.map(world), leads: p.leads.map(([a, b, sag, k]) => [world(a), world(b), sag * scale, k]) };
  };
  const zs = [30];
  for (let z = 13; z > -330; z -= 22) { let zz = z; for (const pz of GUIDE) if (Math.abs(zz - pz) < 3.5) zz = pz - 3.5; zs.push(zz); }
  const poles = zs.map((z, i) => {
    const options = { xfmr: i % 2 === 1 || i === 2, lowerBank: i === 2, light: i === 1 || (i > 3 && i % 2 === 0), flyers: i < 6, splice: i === 2 || i === 5, seed: 40 + i, guy: i === 0 ? 4 : 0 };
    const setback = i < 2 ? -5.49 : i === 3 ? -7.05 : i > 3 ? -5.75 : 0;
    const x = POLE_X + setback + (r() - 0.5) * 0.06;
    if (i === 3) return placedPole(x, -20.02, 0.94, 1.91, options);
    if (i < 2) return placedPole(x, z, 1, Math.PI, options);
    if (i !== 2) return pole(g, x, z, options, r);
    // The shorter roadside service pole sits inside the bikes' southern U-turn.
    return placedPole(-7.0, -5.5, 0.81, 0, options);
  });
  const corner = placedPole(-11.92, -0.7, 0.92, Math.PI, {});
  const run = [...poles.slice(0, 2), corner, ...poles.slice(2)];
  // spans between consecutive poles
  for (let i = 0; i < run.length - 1; i++) {
    const a = run[i], b = run[i + 1], len = a.top.distanceTo(b.top), k = len / 22;
    for (let j = 0; j < 3; j++) W.span(P.wBare, a.prim[j], b.prim[j], (0.32 + j * 0.03) * k, 0.0075);
    W.span(P.wBare, a.neutral, b.neutral, 0.38 * k, 0.007);
    W.span(P.wDark, a.sec[0], b.sec[0], 0.55 * k, 0.011);                                  // triplex secondary
    W.span(P.wDark, a.sec[2], b.sec[2], 0.6 * k, 0.008);
    W.span(P.wTel, a.tel[0], b.tel[0], 0.5 * k, 0.019);                                    // lashed telecom bundle
    W.span(P.wGuy, a.tel[0].clone().add(V(0, 0.06, 0)), b.tel[0].clone().add(V(0, 0.06, 0)), 0.48 * k, 0.004); // messenger
    W.span(P.wTel, a.tel[1], b.tel[1], 0.55 * k, 0.014);
    if (i % 3 !== 2) W.span(P.wTel, a.tel[2], b.tel[2], 0.62 * k, 0.011);
    if (a === poles[2] || a === poles[5]) { // fiber slack loop ("snowshoe") hanging near the pole
      const c = a.tel[1].clone().add(V(0.02, -0.25, -1.6)), pts = [];
      for (let t = 0; t <= 24; t++) { const ang = t / 24 * Math.PI * 2; pts.push(c.clone().add(V(0.01 * Math.sin(ang * 3), Math.sin(ang) * 0.22, Math.cos(ang) * 0.55))); }
      W.add(P.wTel, pts, 0.009, 40);
    }
  }
  for (const p of poles) for (const [a, b, sag, kind] of p.leads) W.span(kind === 'bare' ? P.wBare : P.wDark, a, b, sag, 0.0055, 6);
  // The opposite block has its own secondary. Service drops stay on the same
  // side of the street, with one crossing farther north beyond the portrait.
  const east = [7.4, -27.5, -58.6].map((z, i) => placedPole(25.4, z, 0.84, Math.PI, { xfmr: i === 2 }));
  for (let i = 1; i < east.length; i++) for (let j = 0; j < 3; j++) W.span(P.wDark, east[i - 1].sec[j], east[i].sec[j], 0.67 + j * 0.10, 0.012);
  // The alley riser stands beyond the grocery roof. Its slight lean opens up the
  // parked UTV at street level while retaining the high cross-lot attachments.
  const riserBase = V(-23.85, 0.10, -14.70), riserTop = V(-25.31, 14.54, -14.70);
  const creosote = P.wood.clone(); creosote.color.set(0x554f42);
  const timber = rod(riserBase, riserTop, 0.224, creosote, g, 14, 0.171);
  timber.castShadow = timber.receiveShadow = true;
  for (const [height, offset, id] of [[12.75, 0.02, 0], [10.98, -0.04, 1], [10.55, 0.08, 2]]) {
    const t = (height - riserBase.y) / (riserTop.y - riserBase.y);
    const mount = new THREE.Mesh(spool(), P.poly);
    mount.position.lerpVectors(riserBase, riserTop, t).add(V(0.205, 0, offset)); g.add(mount);
    W.span(P.wDark, mount.position, poles[2].sec[id], 0.74 + id * 0.16, 0.019 - id * 0.002);
  }
  // service drops: nearest pole whose drop clears the guideway pillars; power to the weatherhead, telecom lower
  for (const at of attach) {
    const cand = (at.x > 0 ? east : poles).map(p => ({ p, d: Math.abs(p.top.z - at.z) })).sort((a, b) => a.d - b.d).slice(0, 3);
    for (const { p, d } of cand) {
      if (d > 26) break;
      if (!segPillarClear(p.sec[1], at)) continue;
      W.span(P.wDark, p.sec[1], at, 0.45 + p.sec[1].distanceTo(at) * 0.03, 0.009);
      const tl = at.clone().add(V(0, -1.4, (r() - 0.5) * 1.2));
      if (segPillarClear(p.tel[2], tl)) W.span(P.wTel, p.tel[2], tl, 0.35 + p.tel[2].distanceTo(tl) * 0.03, 0.006);
      break;
    }
  }
  // the tangle on the pole beside the lot (centre of the hero view): cable-TV and phone lines fanning out over the lot to
  // the buildings behind it and across the street, each hung with its own sag
  { const p = poles[2], rr = rng(77);
    const ends = [
      [V(-16.1, 5.6, -6), 0.84], [V(-21.9, 8.07, -20.9), 1.42],
      [V(-16.1, 6.2, -10.6), 1.05], [V(-18.9, 8.07, -20.9), 1.58],
      [V(-24.0, 8.07, -20.9), 1.32],
    ];
    ends.forEach(([e, sag], k) => {
      const s = (k % 3 === 0 ? p.tel[0] : k % 3 === 1 ? p.tel[1] : p.sec[1]).clone().add(V(0, (rr() - 0.5) * 0.12, (rr() - 0.5) * 0.12));
      if (segPillarClear(s, e)) W.span(k % 3 === 2 ? P.wDark : P.wTel, s, e, sag, 0.012 + rr() * 0.005);
    });
    // Service spares hang in soft U shapes from the high messenger at the rack.
    const arm = p.sec[2].clone().add(V(0.76, -0.02, -0.17));
    rod(p.sec[2], arm, 0.023, P.galv, g, 6);
    for (let i = 0; i < 3; i++) {
      const a = p.sec[2].clone().add(V(0.17 * i, 0.05, -i * 0.036));
      const b = arm.clone().add(V(-i * 0.16, -0.03 * i, i * 0.04));
      W.span(P.wTel, a, b, 0.59 + 0.13 * i, 0.012 + 0.003 * i);
    }
    // The crossing to the opposite block runs behind the mural pier.
    for (let k = 0; k < 3; k++) W.span(P.wDark, poles[4].sec[k], east[2].sec[k], 0.61 + k * 0.11, 0.014 - k * 0.002);
  }
  // hanging sneakers on the telecom bundle in the second span
  { const a = poles[1].tel[0], b = corner.tel[0], t = 0.45, sag = 0.5 * poles[1].top.distanceTo(corner.top) / 22, pt = new THREE.Vector3().lerpVectors(a, b, t).add(V(0, -sag * 4 * t * (1 - t), 0));
    const sm = new THREE.MeshStandardMaterial({ color: 0xf0f0ee, roughness: 0.6 }), sole = new THREE.MeshStandardMaterial({ color: 0xc8231b, roughness: 0.7 });
    for (const s of [-1, 1]) { const y = pt.y - 0.55 - s * 0.08; W.add(P.wDark, [pt.clone().add(V(0, 0, s * 0.02)), pt.clone().add(V(0.02, -0.3, s * 0.06)), V(pt.x + 0.01, y + 0.08, pt.z + s * 0.08)], 0.0025, 8, 3);
      const sh = rbox(0.11, 0.09, 0.28, 0.04, sm, g, pt.x, y, pt.z + s * 0.08); sh.rotation.set(1.2 + s * 0.2, 0.3 * s, 0.2); const so = rbox(0.1, 0.03, 0.29, 0.01, sole, sh, 0, -0.05, 0); } }
  W.build(g);
  return { group: g, poles };
}

// ------------------------------------------------------------------ signal mast arm at the crosswalk (faces oncoming +z traffic)
export function buildSignal(root) {
  const g = new THREE.Group(); root.add(g);
  const C = cityMats(), galv = C.galv, x0 = -6.5, z = 24.5, armY = 6.4; // far-side signal, past the crosswalk
  cyl(0.16, 0.2, 7.0, galv, g, x0, 3.65, z, 20); cyl(0.32, 0.32, 0.3, C.concrete, g, x0, 0.3, z, 20);
  const arm = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([V(x0, armY - 0.25, z), V(x0 + 3, armY + 0.05, z), V(x0 + 9.5, armY + 0.35, z)]), 24, 0.1, 10), galv);
  g.add(arm); rod([x0, armY + 0.9, z], [x0 + 3.4, armY + 0.12, z], 0.025, galv, g, 6);
  const yel = new THREE.MeshStandardMaterial({ color: 0xd6b01c, roughness: 0.5 }), blk = new THREE.MeshStandardMaterial({ color: 0x151515, roughness: 0.6 });
  const lensOff = new THREE.MeshPhysicalMaterial({ color: 0x1b1b1b, roughness: 0.1, clearcoat: 1 });
  const red = new THREE.MeshPhysicalMaterial({ color: 0x400000, emissive: 0xff2010, emissiveIntensity: 3, roughness: 0.1 });
  for (const hx of [x0 + 4.5, x0 + 8.3]) {
    const h = new THREE.Group(); h.position.set(hx, armY - 0.2, z); g.add(h);
    rbox(0.34, 1.05, 0.26, 0.03, yel, h, 0, -0.6, 0); rbox(0.62, 1.32, 0.03, 0.02, blk, h, 0, -0.6, 0.02);
    for (let k = 0; k < 3; k++) { const y = -0.25 - k * 0.34; const l = cyl(0.11, 0.11, 0.02, k === 0 ? red : lensOff, h, 0, y, -0.135, 16); l.rotation.x = Math.PI / 2; const v = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.13, 0.22, 16, 1, true, -Math.PI / 2, Math.PI), blk); v.rotation.x = Math.PI / 2; v.position.set(0, y + 0.01, -0.24); h.add(v); }
    rod([0, 0, 0], [0, -0.08, 0], 0.03, galv, h);
  }
  const sn = signCanvas([['NW 20 ST', 0.62, '#fff', 0.55, 'bold', null]], { w: 512, h: 128, bg: '#0f6b3c', border: '#fff', seed: 2, wear: 0.4 });
  const streetFace = new THREE.MeshStandardMaterial({ map: tex(sn, 1, 1, true, false), roughness: 0.4 });
  rbox(1.61, 0.41, 0.012, 0.004, galv, g, x0 + 2.2, armY + 0.45, z);
  for (const side of [-1, 1]) {
    const face = new THREE.Mesh(new THREE.PlaneGeometry(1.6, 0.4), streetFace);
    face.position.set(x0 + 2.2, armY + 0.45, z + side * 0.008);
    face.rotation.y = side > 0 ? 0 : Math.PI; g.add(face);
  }
  // pedestrian head + push button
  const ph = rbox(0.34, 0.34, 0.2, 0.02, yel, g, x0 + 0.3, 3.0, z); const hand = new THREE.Mesh(new THREE.PlaneGeometry(0.24, 0.24), new THREE.MeshBasicMaterial({ color: 0xff7a1a })); hand.position.set(x0 + 0.471, 3.0, z); hand.rotation.y = Math.PI / 2; hand.material.color.multiplyScalar(2.4); g.add(hand);
  rbox(0.1, 0.16, 0.08, 0.02, yel, g, x0 + 0.2, 1.1, z + 0.12);
  g.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
  return g;
}
