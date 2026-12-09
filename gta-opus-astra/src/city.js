// Street infrastructure: road + painted/weathered decal layer, sidewalks and curbs, the elevated highway (right) and the
// rail guideway (left) with mural pillars, and a planar-reflection puddle. World: street runs along z, camera looks toward -z.
import * as THREE from 'three';
import { indexBikePavement } from './bike-shadow.js';
export { bikeFlatHeight, bikePavementFaces, bikeSurfaceHeight, placeBikeShadow } from './bike-shadow.js';
import { Reflector } from 'three/addons/objects/Reflector.js';
import { canvas, tex, rng, lerp, clamp, sstep, fbm, rbox, cyl, sphere, tube, rod, V } from './util.js';
import * as TX from './textures.js';
import { letterMural, portraitMural, bgMural, grime, registerMuralSurface } from './murals.js';

// Street-level camera calibrated against the pillar edges, rear bumper and horizon in the reference frame.
export const CAM = new THREE.Vector3(1.8724, 1.659, 10.8477);
// The paint charts use the pixel coordinates of the earlier, tighter crop.
export const PAINT_TARGET = new THREE.Vector3(-12.94584, 3.67851, -15.15886);
export const PAINT_FOV = 27.762;
// Opening camera fitted to the full 1024 × 576 original.
export const CAM_TARGET = new THREE.Vector3(-12.81761, 3.63324, -15.23544);
const openingFov = 33.244;
export function heroFov(aspect) {
  const referenceAspect = 16 / 9;
  const scale = referenceAspect / clamp(aspect, 1.0, referenceAspect);
  return THREE.MathUtils.radToDeg(2 * Math.atan(scale * Math.tan(THREE.MathUtils.degToRad(openingFov) / 2)));
}
export const L = { side: [-12.5, -6], road: [-6, 6], median: [6, 11], roadR: [11, 20], sideR: [20, 26.5], curb: 0.15, z0: 40, z1: -520 };
// the paved lot in front of the set-back grill: asphalt flush with the sidewalk, opening onto the street over a 20 m
// driveway apron (the bike crew's loop runs here); curbY is the ground height across the apron's slope
export const LOT = { x0: -16, x1: -6.3, z0: -1.1, z1: -21.6 };
export const PARKING_BAY = { back: -9.32, lip: -5.75, near: -24.1, far: -36.45, padY: 0.133 };
export const curbY = x => L.curb * (1 - sstep(LOT.x1, LOT.x1 + 0.6, x));
// The approach has been resurfaced several times. Its broad crown drains back
// into the original gutter and levels out at both ends of the block.
export const roadRise = (x, z) => 0.16 * sstep(-5.9, -3.35, x) * (1 - sstep(1.1, 6, x))
  * sstep(6, 15, -z) * (1 - sstep(25, 43, -z));
export const BENTS = []; for (let z = 6; z > -510; z -= 21) BENTS.push(z);
export const GUIDE = [4, -21.36]; for (let z = -61; z > -510; z -= 32) GUIDE.push(z);
export const GX = -8.8; // guideway pillar line (x)
export const GR = 2.0;  // guideway pillar radius: the fat round columns of the hero view (4 m across)
export const BR = 1.6;  // highway bent pillar radius (median and right side)
export const POLE_X = -6.4; // utility pole line (x)

// ------------------------------------------------------------------ textures/materials (texture repeat = 1 / tile metres; geometry carries metre UVs)
const T = {}, M = {};
function mtex(cv, tile, srgb = true) { return tex(cv, 1 / tile, 1 / tile, srgb); }
export function cityMats() {
  if (M.road) return M;
  const a = TX.asphalt(), c = TX.concrete(), sw = TX.sidewalk(), st = TX.stucco();
  T.as = [mtex(a.map, 4.04), mtex(a.rough, 4.04, false), mtex(a.normal, 4.04, false)];
  T.co = [mtex(c.map, 4), mtex(c.rough, 4, false), mtex(c.normal, 4, false)];
  T.sw = [mtex(sw.map, 3), mtex(sw.normal, 3, false)];
  T.st = [mtex(st.map, 3), mtex(st.normal, 3, false)];
  const std = o => new THREE.MeshStandardMaterial(o);
  M.road = std({ map: T.as[0], roughnessMap: T.as[1], normalMap: T.as[2], normalScale: new THREE.Vector2(0.55, 0.55), color: new THREE.Color(1.67, 1.54, 1.37) });   // pale, sun-bleached: in full sun the street reads lighter than the sidewalk
  M.concrete = std({ map: T.co[0], roughnessMap: T.co[1], normalMap: T.co[2], color: 0xe6e1d6 });
  M.whitewash = std({ map: T.st[0], normalMap: T.co[2], normalScale: new THREE.Vector2(0.42, 0.42), color: 0xf4eee0, roughness: 0.91 });
  M.concreteDark = std({ map: T.co[0], roughnessMap: T.co[1], normalMap: T.co[2], color: 0xa29d94 });
  M.under = std({ map: T.co[0], roughnessMap: T.co[1], normalMap: T.co[2], color: 0xc4beb2 });
  M.sidewalk = std({ map: T.sw[0], normalMap: T.sw[1], normalScale: new THREE.Vector2(0.9, 0.9), roughness: 0.92, color: 0xf3eee4 });
  M.curb = std({ map: T.co[0], normalMap: T.co[2], roughness: 0.86, color: 0xdcd7cc });
  // Splash-darkened cement around the drain fades back into dry pavement at
  // the building line. Sample in world space so it crosses the slab joints.
  const dampEdge = material => {
    const result = material.clone();
    result.onBeforeCompile = shader => {
      shader.vertexShader = 'varying vec3 curbPosition;\n' + shader.vertexShader.replace('#include <project_vertex>',
        '#include <project_vertex>\ncurbPosition = (vec4(mvPosition.xyz, 0.0) * viewMatrix).xyz + cameraPosition;');
      shader.fragmentShader = 'varying vec3 curbPosition;\n' + shader.fragmentShader.replace('#include <map_fragment>', `#include <map_fragment>
        float curbPatch = 0.7 * sin(curbPosition.z * 2.1) + 0.33 * sin(dot(curbPosition.xz,vec2(4.8,3.5)));
        float dampness = smoothstep(-8.95, -6.65, curbPosition.x + 0.29 * curbPatch)
          * smoothstep(-0.7, 2.5, curbPosition.z + 0.43 * curbPatch)
          * (1.0 - smoothstep(7.8, 11.2, curbPosition.z));
        diffuseColor.rgb *= mix(vec3(1.0), vec3(0.32,0.31,0.34), dampness);`)
        .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = mix(roughnessFactor, 0.43, dampness);');
    };
    result.customProgramCacheKey = () => 'wet-curb';
    return result;
  };
  M.dampTop = dampEdge(M.sidewalk); M.dampFace = dampEdge(M.curb);
  M.lot = std({ map: T.as[0], roughnessMap: T.as[1], normalMap: T.as[2], color: 0xb0aba2 });
  M.pad = std({ map: T.co[0], roughnessMap: T.co[1], normalMap: T.co[2], normalScale: new THREE.Vector2(0.7, 0.7), color: 0x8f8a83 });   // the grill's sun-bleached concrete forecourt
  M.paint = std({ color: 0xece9df, roughness: 0.62 });
  M.steel = std({ color: 0x7d8185, metalness: 0.8, roughness: 0.45 });
  M.galv = std({ color: 0xa7abae, metalness: 0.9, roughness: 0.38 });
  M.dark = std({ color: 0x1b1b1c, roughness: 0.7 });
  return M;
}
const stuccoCache = new Map();
export function stucco(color) {
  cityMats();
  if (!stuccoCache.has(color)) stuccoCache.set(color, new THREE.MeshStandardMaterial({ color, map: T.st[0], normalMap: T.st[1], normalScale: new THREE.Vector2(0.6, 0.6), roughness: 0.94 }));
  return stuccoCache.get(color);
}
// box with metre UVs on every face
// (long runs are split every ~8 m: a single 250 m quad loses UV precision and its texture smears into blocks up close)
const segs = v => Math.max(1, Math.ceil(v / 8));
export function wbox(w, h, d, mat, parent, x = 0, y = 0, z = 0) {
  const g = new THREE.BoxGeometry(w, h, d, segs(w), segs(h), segs(d)), uv = g.attributes.uv, nm = g.attributes.normal, sc = [[d, h], [d, h], [w, d], [w, d], [w, h], [w, h]];
  for (let i = 0; i < uv.count; i++) {
    const nx = nm.getX(i), ny = nm.getY(i), nz = nm.getZ(i), f = nx > 0.5 ? 0 : nx < -0.5 ? 1 : ny > 0.5 ? 2 : ny < -0.5 ? 3 : nz > 0.5 ? 4 : 5;
    uv.setXY(i, uv.getX(i) * sc[f][0], uv.getY(i) * sc[f][1]);
  }
  const m = new THREE.Mesh(g, mat); m.position.set(x, y, z); m.castShadow = m.receiveShadow = true; if (parent) parent.add(m); return m;
}
// flat plane lying on the ground (metre UVs)
export function groundPlane(w, d, mat, parent, x, y, z) {
  const g = new THREE.PlaneGeometry(w, d, segs(w), segs(d)), uv = g.attributes.uv;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * w, uv.getY(i) * d);
  const m = new THREE.Mesh(g, mat); m.rotation.x = -Math.PI / 2; m.position.set(x, y, z); m.receiveShadow = true; if (parent) parent.add(m); return m;
}
// Shared metre grid for the road and its worn markings. Coincident vertices
// keep the paint on the pavement across the shallow transverse and longitudinal slopes.
function crownedRoad(z0, z1, material, parent, decal = false) {
  const width = 26, depth = z0 - z1, center = (z0 + z1) * 0.5;
  const geo = new THREE.PlaneGeometry(width, depth, width, depth);
  geo.rotateX(-Math.PI / 2); geo.translate(7, 0, center);
  const pos = geo.attributes.position, uv = geo.attributes.uv;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), z = pos.getZ(i);
    pos.setY(i, roadRise(x, z) + (decal ? 0.003 : 0));
    if (!decal) uv.setXY(i, x + 6, L.z0 - z);
  }
  geo.computeVertexNormals();
  const mesh = new THREE.Mesh(geo, material); mesh.receiveShadow = true; parent.add(mesh);
  return mesh;
}

// a canvas on a vertical plane (signs, tags, posters)
export function decalPlane(cv, w, h, parent, x, y, z, ry = 0, o = {}) {
  const t = tex(cv, 1, 1, true, false);
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial({ map: t, transparent: o.transparent ?? true, alphaTest: o.alphaTest ?? 0.02, roughness: o.roughness ?? 0.85, metalness: o.metalness ?? 0,
    polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1, emissive: o.emissive ? 0xffffff : 0x000000, emissiveMap: o.emissive ? t : null, emissiveIntensity: o.emissive || 0, side: o.side ?? THREE.FrontSide }));
  m.position.set(x, y, z); m.rotation.y = ry; m.receiveShadow = true; if (parent) parent.add(m); return m;
}

// ------------------------------------------------------------------ ground
export function buildGround(root) {
  const m = cityMats(), g = new THREE.Group(); root.add(g);
  const zl = L.z0 - L.z1, zc = (L.z0 + L.z1) / 2;
  crownedRoad(40, -50, m.road, g);
  groundPlane(26, -50 - L.z1, m.road, g, 7, 0, (-50 + L.z1) / 2);
  // surrounding lots / building ground, sidewalks + curbs, median
  { // building ground around (not over) the street corridor (the paved lot in front of the grill is laid separately)
    const xa = L.side[0] - 0.5, xb = L.sideR[1] + 0.5, Z0 = 250, Z1 = -850, y = L.curb - 0.002, xl = LOT.x0;
    groundPlane(xl + 450, Z0 - Z1, m.lot, g, (xl - 450) / 2, y, (Z0 + Z1) / 2);
    for (const [za, zb] of [[Z0, LOT.z0], [LOT.z1, Z1]]) groundPlane(xa - xl, za - zb, m.lot, g, (xa + xl) / 2, y, (za + zb) / 2);
    groundPlane(450 - xb, Z0 - Z1, m.lot, g, (xb + 450) / 2, y, (Z0 + Z1) / 2);
    const approachDepth = Z0 - L.z0, approachZ = (Z0 + L.z0) / 2;
    groundPlane(26, approachDepth, m.road, g, 7, 0, approachZ);
    for (const [a, b] of [[xa, -6], [6, 11], [20, xb]]) {
      wbox(b-a, L.curb, approachDepth, m.sidewalk, g, (a+b)/2, L.curb/2, approachZ);
    }
    for (let z = 45; z < Z0; z += 10) {
      for (const x of [0, 15.5]) wbox(0.11, 0.003, 3.2, m.paint, g, x, 0.002, z);
    }
    groundPlane(xb - xa, L.z1 - Z1, m.lot, g, (xa + xb) / 2, y, (L.z1 + Z1) / 2);
  }
  // the slab stops 3 cm inside the curb's street face (sharing that plane, the two faces z-fought into blocks)
  for (const [x0, x1, cx, runs] of [[L.side[0] - 0.5, L.side[1] + 0.17, L.side[1] + 0.1, [[L.z0, LOT.z0], [LOT.z1, PARKING_BAY.near], [PARKING_BAY.far, L.z1]]], [L.sideR[0] - 0.17, L.sideR[1] + 0.5, L.sideR[0] - 0.1, [[L.z0, L.z1]]]]) for (const [za, zb] of runs) {
    const nearGutter = x0 < 0 && za === L.z0;
    wbox(x1 - x0, L.curb, za - zb, nearGutter ? m.dampTop : m.sidewalk, g, (x0 + x1) / 2, L.curb / 2, (za + zb) / 2).castShadow = false;
    wbox(0.2, L.curb + 0.012, za - zb, nearGutter ? m.dampFace : m.curb, g, cx, (L.curb + 0.012) / 2, (za + zb) / 2).castShadow = false;
  }
  // The sidewalk continues along the back of the parking bay. Its curb opens
  // onto the sloped apron, keeping the walking route level behind the car.
  const backWalk = L.side[0] - 0.5, bay = PARKING_BAY;
  wbox(bay.back - backWalk, L.curb, bay.near - bay.far, m.sidewalk, g, (bay.back + backWalk) / 2, L.curb / 2, (bay.near + bay.far) / 2).castShadow = false;
  // Cast-in-place curb extension at the column. Its rounded nose catches a narrow sunlit
  // lip, with shallow water collecting in the channel below it.
  const corner = new THREE.Shape();
  corner.moveTo(-5.82, -0.4); corner.lineTo(-5.82, -8.8);
  corner.bezierCurveTo(-5.82, -6.8, -5.10, -5.5, -4.65, -4.8);
  corner.bezierCurveTo(-4.20, -4.2, -4.18, -3.4, -4.42, -3.0);
  corner.bezierCurveTo(-4.71, -2.53, -5.36, -2.27, -5.56, -1.75);
  corner.quadraticCurveTo(-5.81, -1.22, -5.82, -0.4);
  const cornerGeo = new THREE.ExtrudeGeometry(corner, { depth: L.curb - 0.026, bevelEnabled: true, bevelSize: 0.018, bevelThickness: 0.018, bevelSegments: 3, curveSegments: 18 });
  cornerGeo.rotateX(-Math.PI / 2);
  const sidewalkEnd = new THREE.Mesh(cornerGeo, [m.dampTop, m.dampFace]);
  sidewalkEnd.position.y = 0.01; sidewalkEnd.castShadow = sidewalkEnd.receiveShadow = true; g.add(sidewalkEnd);
  // the lot: a concrete pad at sidewalk height, then a driveway apron easing down to the gutter (no curb to hop)
  groundPlane(LOT.x1 - LOT.x0, LOT.z0 - LOT.z1, m.pad, g, (LOT.x0 + LOT.x1) / 2, L.curb, (LOT.z0 + LOT.z1) / 2);
  { const w = 0.6, d = LOT.z0 - LOT.z1, cx = LOT.x1 + w / 2, geo = new THREE.PlaneGeometry(w, d, 12, 1); geo.rotateX(-Math.PI / 2);
    const p = geo.attributes.position, uv = geo.attributes.uv;
    for (let i = 0; i < p.count; i++) { const x = cx + p.getX(i); p.setY(i, curbY(x) + 0.003); uv.setXY(i, x, p.getZ(i)); }
    geo.computeVertexNormals();
    const ap = new THREE.Mesh(geo, m.curb); ap.position.set(cx, 0, (LOT.z0 + LOT.z1) / 2); ap.receiveShadow = true; g.add(ap); }
  for (const [xl, xr, near, far] of [
    [6.2, 10.8, L.z0, 3.53], [6.2, 10.8, 1.67, L.z1],
    [6.2, 6.24, 3.53, 1.67], [7.64, 10.8, 3.53, 1.67]
  ]) wbox(xr - xl, L.curb, near - far, m.concreteDark, g, (xl + xr) / 2, L.curb / 2, (near + far) / 2).castShadow = false;
  for (const x of [6.1, 10.9]) wbox(0.2, L.curb + 0.012, zl, m.curb, g, x, (L.curb + 0.012) / 2, zc).castShadow = false;
  // painted curb runs (yellow no-parking by the hydrant, red near the corner)
  for (const [z0, z1, col] of [[16, 9.5, 0xd8b021], [-22, PARKING_BAY.near, 0xb8352c]]) {
    const pm = new THREE.MeshStandardMaterial({ color: col, roughness: 0.7, map: T.co[0] });
    wbox(0.012, L.curb + 0.01, z0 - z1, pm, g, L.side[1] + 0.205, (L.curb + 0.01) / 2, (z0 + z1) / 2).castShadow = false;
  }
  indexBikePavement(g);
  roadDecal(g);
  farLanes(g);
  return g;
}

function roadDecal(parent) {
  const X0 = -6, X1 = 20, Z0 = -50, Z1 = 30, W = 2048, H = 4096, kx = W / (X1 - X0), kz = H / (Z1 - Z0);
  const c = canvas(W, H), ctx = c.getContext('2d'), rc = canvas(W / 4, H / 4), rx = rc.getContext('2d'), r = rng(77);
  rx.fillStyle = 'rgb(225,225,225)'; rx.fillRect(0, 0, rc.width, rc.height);
  ctx.setTransform(kx, 0, 0, kz, -X0 * kx, -Z0 * kz); rx.setTransform(kx / 4, 0, 0, kz / 4, -X0 * kx / 4, -Z0 * kz / 4);
  const rough = (v, fn) => { const s = rx.fillStyle; rx.fillStyle = rx.strokeStyle = `rgb(${v},${v},${v})`; fn(rx); rx.fillStyle = s; };
  const blot = (x, z, rr, col, a, rv = null, sx = 1) => {
    ctx.save(); ctx.translate(x, z); ctx.scale(sx, 1);
    const g = ctx.createRadialGradient(0, 0, 0, 0, 0, rr); g.addColorStop(0, `rgba(${col},${a})`); g.addColorStop(0.6, `rgba(${col},${a * 0.6})`); g.addColorStop(1, `rgba(${col},0)`);
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, rr, 0, 7); ctx.fill(); ctx.restore();
    if (rv !== null) { rx.save(); rx.translate(x, z); rx.scale(sx, 1); const g2 = rx.createRadialGradient(0, 0, 0, 0, 0, rr); g2.addColorStop(0, `rgba(${rv},${rv},${rv},1)`); g2.addColorStop(1, `rgba(${rv},${rv},${rv},0)`); rx.fillStyle = g2; rx.beginPath(); rx.arc(0, 0, rr, 0, 7); rx.fill(); rx.restore(); }
  };
  // gutters: grime band + sand along every curb
  for (const [x, dir] of [[-6, 1], [6, -1], [11, 1], [20, -1]]) {
    const g = ctx.createLinearGradient(x, 0, x + dir * 0.7, 0); g.addColorStop(0, 'rgba(28,24,19,0.55)'); g.addColorStop(1, 'rgba(28,24,19,0)');
    ctx.fillStyle = g; ctx.fillRect(Math.min(x, x + dir * 0.7), Z0, 0.7, Z1 - Z0);
    for (let i = 0; i < 1800; i++) { ctx.fillStyle = r() < 0.6 ? `rgba(190,176,150,${0.15 + r() * 0.3})` : `rgba(20,18,15,${0.2 + r() * 0.3})`; ctx.fillRect(x + dir * Math.pow(r(), 2) * 0.5, Z0 + r() * (Z1 - Z0), 0.01 + r() * 0.03, 0.01 + r() * 0.03); }
  }
  // tyre-polished wheel paths and lane-centre oil drips
  for (const lc of [-4, 0, 4, 13.25, 17.75]) {
    for (const o of [-0.85, 0.85]) {
      const x = lc + o, track = ctx.createLinearGradient(x - 0.38, 0, x + 0.38, 0);
      track.addColorStop(0, 'rgba(24,22,20,0)'); track.addColorStop(0.48, 'rgba(24,22,20,0.09)'); track.addColorStop(1, 'rgba(24,22,20,0)');
      ctx.fillStyle = track; ctx.fillRect(x - 0.38, Z0, 0.76, Z1 - Z0);
    }
    rough(170, x => x.fillRect(lc - 1.15, Z0, 0.6, Z1 - Z0)); rough(170, x => x.fillRect(lc + 0.55, Z0, 0.6, Z1 - Z0));
    for (let z = Z0; z < Z1; z += 0.2 + r() * 0.9) { const a = 0.08 + r() * 0.25; ctx.fillStyle = `rgba(8,7,6,${a})`; ctx.beginPath(); ctx.ellipse(lc + (r() - 0.5) * 0.5, z, 0.04 + r() * 0.14, 0.05 + r() * 0.25, 0, 0, 7); ctx.fill(); }
  }
  // patches with tar-sealed edges
  for (let i = 0; i < 14; i++) {
    const x = -5.5 + r() * 24.5, z = Z0 + r() * (Z1 - Z0), w = 0.8 + r() * 2.5, l = 0.8 + r() * 4;
    if (x > 5.6 && x < 11.4) continue;
    ctx.fillStyle = `rgba(${r() < 0.5 ? '22,22,22' : '70,68,64'},${0.25 + r() * 0.2})`; ctx.fillRect(x, z, w, l);
    ctx.strokeStyle = 'rgba(12,11,10,0.4)'; ctx.lineWidth = 0.033; ctx.strokeRect(x, z, w, l);
    rough(90, q => { q.lineWidth = 0.06; q.strokeRect(x, z, w, l); });
  }
  // cracks + tar snakes
  const walk = (x, z, n, step, wid, col, rv) => {
    ctx.strokeStyle = col; ctx.lineWidth = wid; ctx.lineJoin = 'round'; ctx.beginPath(); ctx.moveTo(x, z);
    const pts = [[x, z]]; let a = r() * 6.28;
    for (let k = 0; k < n; k++) { a += (r() - 0.5) * 0.9; x += Math.cos(a) * step; z += Math.sin(a) * step; ctx.lineTo(x, z); pts.push([x, z]); }
    ctx.stroke();
    if (rv) rough(rv, q => { q.lineWidth = wid * 1.4; q.beginPath(); pts.forEach(([px, pz], i) => i ? q.lineTo(px, pz) : q.moveTo(px, pz)); q.stroke(); });
  };
  for (let i = 0; i < 70; i++) walk(-5.6 + r() * 25, Z0 + r() * (Z1 - Z0), 6 + r() * 20, 0.12 + r() * 0.25, 0.012 + r() * 0.012, 'rgba(6,6,6,0.75)', 0);
  for (let i = 0; i < 26; i++) walk(-5.6 + r() * 25, Z0 + r() * (Z1 - Z0), 10 + r() * 25, 0.2 + r() * 0.3, 0.04 + r() * 0.03, 'rgba(3,3,3,0.88)', 70);
  // lane paint (worn)
  const paint = (fn, col = '#ebe7dc') => { ctx.fillStyle = col; fn(ctx); rough(150, fn); };
  paint(q => { for (const x of [-5.72, 19.6]) q.fillRect(x, Z0, 0.13, Z1 - Z0); });
  paint(q => { for (const x of [5.55, 11.32]) { q.fillRect(x, Z0, 0.11, Z1 - Z0); q.fillRect(x + 0.18 * (x < 8 ? -1 : 1), Z0, 0.11, Z1 - Z0); } }, '#d6a62a');
  paint(q => { for (const x of [-2.07, 1.93, 15.43]) for (let z = Z1 - 2; z > Z0; z -= 12.2) if (x > 10 || z < -26 || z > 9) q.fillRect(x, z - 3, 0.13, 3); });
  paint(q => { for (let x = -5.4; x < 5.3; x += 1.18) q.fillRect(x, 12.0, 0.58, 3.3); q.fillRect(-5.6, 10.9, 11.1, 0.45); });
  const arrow = (x, z, dir) => { ctx.save(); ctx.translate(x, z); ctx.scale(1, dir); ctx.beginPath(); ctx.moveTo(-0.09, 2.6); ctx.lineTo(0.09, 2.6); ctx.lineTo(0.09, 0.9); ctx.lineTo(0.32, 0.9); ctx.lineTo(0, 0); ctx.lineTo(-0.32, 0.9); ctx.lineTo(-0.09, 0.9); ctx.closePath(); ctx.fill(); ctx.restore(); };
  ctx.fillStyle = '#ebe7dc'; for (const x of [-4, 0, 4]) arrow(x, -32, 1); for (const x of [13.25, 17.75]) arrow(x, -14, 1);   // both roadways run north here
  // wear the paint
  // soft blotches from layered noise (heavier in the wheel paths) plus grain where the aggregate shows through
  {
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    const img = ctx.getImageData(0, 0, W, H), d = img.data, nW = W / 4, nH = H / 4, n = fbm(nW, 32, 5, 91, 0.6, nH, 64);
    const paths = [-4, 0, 4, 13.25, 17.75].flatMap(lc => [lc - 0.85, lc + 0.85]), bias = new Float32Array(W);
    for (let px = 0; px < W; px++) { const x = X0 + (px + 0.5) / kx; let b = 0; for (const p of paths) b = Math.max(b, Math.exp(-((x - p) ** 2) / 0.2)); bias[px] = b * 0.11; }
    let sd = 12345;
    for (let py = 0; py < H; py++) {
      const fy = py / 4 - 0.5, iy = Math.max(0, Math.min(nH - 2, Math.floor(fy))), ty = Math.min(1, Math.max(0, fy - iy));
      for (let px = 0; px < W; px++) {
        const o = (py * W + px) * 4; if (d[o + 3] < 8 || d[o] + d[o + 1] < 300) continue;
        const fx = px / 4 - 0.5, ix = Math.max(0, Math.min(nW - 2, Math.floor(fx))), tx = Math.min(1, Math.max(0, fx - ix)), i0 = iy * nW + ix;
        const a = n[i0] + (n[i0 + 1] - n[i0]) * tx, b = n[i0 + nW] + (n[i0 + nW + 1] - n[i0 + nW]) * tx, v = a + (b - a) * ty + bias[px];
        sd = (sd * 1664525 + 1013904223) >>> 0;
        const t = Math.min(1, Math.max(0, (v - 0.56) / 0.09)), wear = t * t * (3 - 2 * t);
        d[o + 3] *= (1 - wear * 0.92) * (0.8 + 0.2 * (sd / 4294967296));
      }
    }
    ctx.putImageData(img, 0, 0);
    ctx.setTransform(kx, 0, 0, kz, -X0 * kx, -Z0 * kz);
  }
  // manholes + curb inlets
  for (const [x, z] of [[-1.3, 3.6], [3.1, -17.5], [14.8, -4.5], [-3.9, -33]]) {
    ctx.fillStyle = '#34322f'; ctx.beginPath(); ctx.arc(x, z, 0.34, 0, 7); ctx.fill();
    ctx.strokeStyle = '#5c5852'; ctx.lineWidth = 0.05; ctx.stroke();
    ctx.strokeStyle = '#211f1d'; ctx.lineWidth = 0.018; for (let k = -0.24; k <= 0.24; k += 0.08) { ctx.beginPath(); ctx.moveTo(x - 0.26, z + k); ctx.lineTo(x + 0.26, z + k); ctx.stroke(); ctx.beginPath(); ctx.moveTo(x + k, z - 0.26); ctx.lineTo(x + k, z + 0.26); ctx.stroke(); }
    rough(110, q => { q.beginPath(); q.arc(x, z, 0.34, 0, 7); q.fill(); });
  }
  for (const z of [1.5, -24]) { ctx.fillStyle = '#121110'; ctx.fillRect(-5.95, z, 0.45, 1.0); ctx.fillStyle = '#4a4743'; for (let k = 0; k < 8; k++) ctx.fillRect(-5.95, z + 0.06 + k * 0.12, 0.45, 0.04); }
  // burnout donuts + wheelie lines where the bikes play
  for (const [x, z, rr] of [[0.6, -5.5, 1.9], [-2.4, -10, 1.4], [3.2, -13, 2.4], [-0.5, -22, 1.6]]) {
    for (let k = 0; k < 7; k++) { ctx.strokeStyle = `rgba(4,4,4,${0.07 + r() * 0.09})`; ctx.lineWidth = 0.16 + r() * 0.06; ctx.beginPath(); ctx.ellipse(x + (r() - 0.5) * 0.4, z + (r() - 0.5) * 0.4, rr * (0.9 + r() * 0.2), rr * (0.8 + r() * 0.3), r() * 3, 0, Math.PI * (1.2 + r() * 0.8)); ctx.stroke(); }
  }
  for (const x of [0.4, -2.2, 2.9, -0.9]) { ctx.strokeStyle = `rgba(24,22,20,${0.035 + r() * 0.03})`; ctx.lineWidth = 0.11; ctx.beginPath(); ctx.moveTo(x, 4); ctx.bezierCurveTo(x + 0.8, -8, x - 0.7, -20, x + 0.3, -40); ctx.stroke(); }
  // oil stains along the parking lane + under the hero
  for (let i = 0; i < 16; i++) blot(-5.2 + r() * 1.4, Z0 + r() * (Z1 - Z0), 0.25 + r() * 0.5, '10,8,6', 0.25 + r() * 0.3, 95, 0.7 + r() * 0.6);
  blot(-2.0, 7.3, 0.9, '8,7,6', 0.35, 100, 1.4);
  // wet halo around the puddle and a wet trail draining down the gutter
  blot(-5.3, 0.9, 1.5, '6,6,7', 0.42, 40, 0.75); blot(-5.35, 3.0, 1.4, '6,6,7', 0.38, 41, 0.7);
  { const g = ctx.createLinearGradient(-6, 0, -5.1, 0); g.addColorStop(0, 'rgba(6,6,7,0.5)'); g.addColorStop(1, 'rgba(6,6,7,0)'); ctx.fillStyle = g; ctx.fillRect(-6, -12, 0.9, 25); rough(55, q => q.fillRect(-6, -12, 0.6, 25)); }
  // litter + leaves in the gutters
  const cols = ['245,245,240', '200,30,30', '30,80,190', '230,140,40', '90,110,40', '120,80,40', '250,250,250'];
  for (let i = 0; i < 520; i++) {
    const side = [[-6, 1], [6, -1], [11, 1], [20, -1]][(r() * 4) | 0], x = side[0] + side[1] * Math.pow(r(), 1.8) * 0.9, z = Z0 + r() * (Z1 - Z0);
    ctx.fillStyle = `rgba(${cols[(r() * cols.length) | 0]},${0.6 + r() * 0.4})`; ctx.save(); ctx.translate(x, z); ctx.rotate(r() * 3); ctx.fillRect(-0.02, -0.03, 0.02 + r() * 0.09, 0.03 + r() * 0.08); ctx.restore();
  }
  const dt = tex(c, 1, 1, true, false), rt = tex(rc, 1, 1, false, false);
  const mat = new THREE.MeshStandardMaterial({ map: dt, roughnessMap: rt, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
  const m = crownedRoad(Z1, Z0, mat, parent, true); m.renderOrder = -2; m.userData.keep = true;
}

function farLanes(parent) {
  const geos = [];
  const add = (x, z, w, l) => { const g = new THREE.PlaneGeometry(w, l); g.rotateX(-Math.PI / 2); g.translate(x, 0.004, z); geos.push(g); };
  for (const x of [-2, 2, 15.5]) for (let z = -52; z > L.z1; z -= 12.2) add(x, z - 1.5, 0.13, 3);
  for (const x of [-5.65, 19.66]) add(x, (-50 + L.z1) / 2, 0.13, -50 - L.z1);
  const white = new THREE.Mesh(mergeGeos(geos), new THREE.MeshStandardMaterial({ color: 0xd9d5ca, roughness: 0.7, polygonOffset: true, polygonOffsetFactor: -1 }));
  white.receiveShadow = true; parent.add(white);
  const yg = []; for (const x of [5.5, 5.7, 11.35, 11.55]) { const g = new THREE.PlaneGeometry(0.1, -50 - L.z1); g.rotateX(-Math.PI / 2); g.translate(x, 0.004, (-50 + L.z1) / 2); yg.push(g); }
  const yel = new THREE.Mesh(mergeGeos(yg), new THREE.MeshStandardMaterial({ color: 0xc9992a, roughness: 0.7, polygonOffset: true, polygonOffsetFactor: -1 })); yel.receiveShadow = true; parent.add(yel);
}
function mergeGeos(list) {
  const out = new THREE.BufferGeometry(), P = [], N = [], U = [];
  for (const g of list) { const gi = g.index ? g.toNonIndexed() : g; P.push(...gi.attributes.position.array); N.push(...gi.attributes.normal.array); U.push(...gi.attributes.uv.array); }
  out.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); out.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); out.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2));
  return out;
}

// ------------------------------------------------------------------ pillars with murals
function faceCam(m, x, z) { m.rotation.y = Math.PI + Math.atan2(CAM.x - x, CAM.z - z); }

function stationWayfinding(g, m) {
  const signs = new THREE.Group();
  signs.position.set(-6.70, 0, -86.1); signs.rotation.y = 0.03; g.add(signs);
  for (const x of [-0.23, 0.21]) wbox(0.075, 8.2, 0.065, m.galv, signs, x, 4.1, -0.09);
  const plaque = (x, y, width, height, color, ink, legend, kind) => {
    const plate = canvas(192, 192), p = plate.getContext('2d');
    p.fillStyle = color; p.fillRect(0, 0, 192, 192);
    p.strokeStyle = ink; p.lineWidth = 3; p.strokeRect(5, 5, 182, 182);
    if (kind === 'shield') {
      p.fillStyle = ink; p.beginPath(); p.roundRect(24, 21, 144, 139, [10, 10, 61, 61]); p.fill();
      p.fillStyle = color; p.font = 'bold 84px Arial'; p.textAlign = 'center'; p.fillText(legend, 96, 117);
    } else if (kind === 'route') {
      p.strokeStyle = ink; p.lineWidth = 7; p.beginPath(); p.arc(96, 96, 72, 0, Math.PI * 2); p.stroke();
      p.fillStyle = ink; p.font = 'bold 82px Arial'; p.textAlign = 'center'; p.fillText(legend, 96, 126);
    } else {
      p.fillStyle = ink; p.font = 'bold 93px Arial'; p.textAlign = 'center'; p.fillText(legend, 96, 130);
    }
    for (const bolt of [12, 179]) { p.fillStyle = '#8c897c'; p.beginPath(); p.arc(96, bolt, 2.6, 0, 7); p.fill(); }
    wbox(width, height, 0.035, m.galv, signs, x, y, 0);
    decalPlane(plate, width, height, signs, x, y, 0.019, 0, { transparent: false, roughness: 0.69 });
  };
  plaque(0, 7.57, 1.24, 1.4, '#e5dec8', '#3b3855', '95', 'shield');
  plaque(0, 6.36, 1.3, 0.48, '#e6e1cd', '#42434d', 'NORTH');
  plaque(0, 5.36, 1.18, 1.15, '#e2e0cf', '#32312d', '10', 'route');
  plaque(0, 4.28, 0.98, 0.78, '#ebe4d0', '#272626', '↑');
  wbox(2.07, 0.09, 0.09, m.galv, signs, 0.51, 5.25, -0.1);
  wbox(2.07, 0.09, 0.09, m.galv, signs, 0.51, 4.24, -0.1);
  wbox(0.07, 2.69, 0.07, m.galv, signs, 1.11, 5.18, -0.07);
  plaque(1.11, 6.36, 1.0, 0.46, '#474266', '#e7dfd6', 'TO');
  plaque(1.11, 5.37, 1.02, 1.08, '#343e5b', '#e0e0d1', '7', 'shield');
  plaque(1.11, 4.28, 0.91, 0.78, '#373952', '#eae4d0', '↑');
}
function concreteTagCanvas(seed) {
  const S = 1024, c = canvas(S, S), ctx = c.getContext('2d'), r = rng(seed);
  ctx.drawImage(TX.concrete().map, 0, 0);
  ctx.fillStyle = 'rgba(238,232,220,0.25)'; ctx.fillRect(0, 0, S, S);
  for (let i = 0; i < 2 + (r() * 3 | 0); i++) { const t = TX.tag(seed * 3 + i); const w = 260 + r() * 260; ctx.globalAlpha = 0.85; ctx.drawImage(t, 256 + r() * 300 - w / 2 + 120, 420 + r() * 420, w, w * 0.37); ctx.globalAlpha = 1; }
  if (r() < 0.6) { ctx.fillStyle = `rgba(${150 + r() * 60},${140 + r() * 50},${120 + r() * 40},0.85)`; ctx.fillRect(300 + r() * 200, 500 + r() * 200, 140 + r() * 200, 90 + r() * 140); } // buffed-over patch
  grime(ctx, S, S, seed, 0.08, 0);
  return c;
}
const pillarTagMats = [];
function pillarTagMat(i, nrm) {
  if (!pillarTagMats.length) for (let k = 0; k < 4; k++) pillarTagMats.push(new THREE.MeshStandardMaterial({ map: tex(concreteTagCanvas(500 + k * 17), 1, 1, true), normalMap: nrm, normalScale: new THREE.Vector2(0.3, 0.3), roughness: 0.88, color: 0xe8e2d6 }));
  return pillarTagMats[i % pillarTagMats.length];
}
// rep: how many times the mural canvas wraps the column (it was painted for a thinner one; >1 keeps its proportions)
export function pillar(parent, x, z, r, h, mural = null, muralH = 6.2, seed = 1, rep = 1, upperMaterial = M.concrete, footing = 0.25) {
  const g = new THREE.Group(); g.position.set(x, L.curb, z); parent.add(g);
  // the band has 0..1 UVs around the pillar: tile the concrete normal map at its real-world scale (not stretched once)
  const nrm = T.co[2].clone(); nrm.repeat.set(T.co[2].repeat.x * 2 * Math.PI * r, T.co[2].repeat.y * muralH); nrm.needsUpdate = true;
  if (mural) registerMuralSurface(mural, { x, z, radius: r, height: muralH, base: L.curb, camera: CAM, target: PAINT_TARGET, fov: PAINT_FOV });
  const mmap = mural ? tex(mural, rep, 1, true, true) : null; if (mmap) mmap.offset.x = 0.5 - 0.5 * rep;   // canvas centre stays on the camera side
  const mat = mural ? new THREE.MeshStandardMaterial({ map: mmap, normalMap: nrm, normalScale: new THREE.Vector2(0.28, 0.28), roughness: 0.86 }) : pillarTagMat(seed, nrm);
  const band = new THREE.Mesh(new THREE.CylinderGeometry(r, r, muralH, 64, 1, true), mat); band.position.y = muralH / 2; g.add(band);
  const top = new THREE.Mesh(new THREE.CylinderGeometry(r, r, h - muralH, 48, 1, true), upperMaterial); top.position.y = muralH + (h - muralH) / 2; g.add(top);
  const uv = top.geometry.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 2 * Math.PI * r, uv.getY(i) * (h - muralH));
  const lip = footing * 0.4;
  const plinth = new THREE.Mesh(new THREE.CylinderGeometry(r + lip*0.8, r + lip, footing, 64), M.concreteDark); plinth.position.y = footing/2 - 0.004; g.add(plinth);
  { // metre-scale UVs (the default 0..1 wrap stretched the concrete ~50x around the ring into streaks): the side, then the caps
    const pu = plinth.geometry.attributes.uv, side = 65 * 2, D = 2 * (r + lip);
    for (let i = 0; i < pu.count; i++) i < side ? pu.setXY(i, pu.getX(i) * Math.PI * D, pu.getY(i) * footing) : pu.setXY(i, pu.getX(i) * D, pu.getY(i) * D); }
  faceCam(band, x, z); g.traverse(o => { if (o.isMesh) { o.castShadow = o.receiveShadow = true; } });
  return g;
}

// ------------------------------------------------------------------ elevated highway (right) + rail guideway (left)
export function buildStructures(root) {
  const m = cityMats(), g = new THREE.Group(); root.add(g);
  const z0 = L.z0, z1 = L.z1, zl = z0 - z1, zc = (z0 + z1) / 2;
  // --- highway deck: x 7.0 .. 26.5, over the median and the far roadway (the street under the guideway keeps the
  // morning sun from the north-east; the deck's shade only clips the right edge of the hero view), AASHTO-style girders on bent caps
  const hx0 = 8.65, hx1 = 26.5, hxc = (hx0 + hx1) / 2;
  // Continue both elevated roads behind the opening camera. These distant spans share a few batched materials.
  const length = 210, middle = z0 + length / 2;
  wbox(hx1-hx0, 1.38, length, m.under, g, hxc, 9.4, middle);
  wbox(5.8, 1.15, length, m.concrete, g, GX - 0.25, 19.57, middle);
  for (let z = 27; z < z0 + length; z += 24) {
    for (const [x, y, width] of [[hxc, 8.7, 13], [GX, 19, 5.8]]) {
      cyl(0.84, 0.97, y-0.7, m.concrete, g, x, (y-0.7)/2, z, 12);
      wbox(width, 0.78, 1.9, m.concrete, g, x, y-0.35, z);
    }
  }
  stationWayfinding(g, m);
  // The shorter crossing span is visible through the gap between station piers.
  // Its edge girder sits in the shade under the projecting concrete deck.
  const crossingSteel = new THREE.MeshStandardMaterial({color:0x4b4944, roughness:0.84, metalness:0.21});
  const crossingCenter = -18.75, crossingWidth = 55, crossZ = -117.5, deckHeight = 13.67;
  const westEnd = crossingCenter - crossingWidth / 2, eastEnd = crossingCenter + crossingWidth / 2;
  wbox(crossingWidth, 0.30, 4.9, m.curb, g, crossingCenter, deckHeight, crossZ);
  for (const dz of [-1.99, 0, 1.99]) {
    wbox(crossingWidth, 0.77, 0.16, crossingSteel, g, crossingCenter, deckHeight - 0.5, crossZ + dz);
    wbox(crossingWidth, 0.1, 0.38, crossingSteel, g, crossingCenter, deckHeight - 0.92, crossZ + dz);
  }
  for (const dz of [-2.28, 2.28]) {
    rod([westEnd, deckHeight+0.98, crossZ+dz], [eastEnd, deckHeight+0.98, crossZ+dz], 0.045, m.galv, g);
    rod([westEnd, deckHeight+0.57, crossZ+dz], [eastEnd, deckHeight+0.57, crossZ+dz], 0.027, m.steel, g);
    for (let x=westEnd+0.1; x<eastEnd; x+=1.82) cyl(0.034,0.034,0.91,m.steel,g,x,deckHeight+0.56,crossZ+dz,8);
  }
  for (const x of [westEnd+1.5, -13.2, eastEnd-1.36]) {
    const shaftHeight = deckHeight - 1.47;
    wbox(0.78, 0.52, 4.27, m.concreteDark, g, x, shaftHeight+0.26, crossZ);
    cyl(0.54, 0.62, shaftHeight, m.concrete, g, x, shaftHeight/2, crossZ, 20);
  }
  const gx = [0, 1, 2, 3, 4, 5, 6, 7].map(i => +(hx0 + 1.3 + i * (hx1 - 1.2 - hx0 - 1.3) / 7).toFixed(2));
  wbox(hx1 - hx0, 0.3, zl, m.under, g, hxc, 10.0, zc);
  for (const x of gx) { wbox(0.66, 0.24, zl, m.under, g, x, 8.72, zc); wbox(0.2, 0.9, zl, m.under, g, x, 9.29, zc); wbox(1.05, 0.16, zl, m.under, g, x, 9.77, zc); }
  for (let z = z0 - 5; z > z1; z -= 10.5) for (let i = 0; i < gx.length - 1; i++) wbox(gx[i + 1] - gx[i] - 0.2, 0.8, 0.22, m.under, g, (gx[i] + gx[i + 1]) / 2, 9.35, z); // diaphragms
  // fascia, jersey barrier, fence
  wbox(0.28, 1.75, zl, m.concrete, g, hx0 + 0.02, 9.33, zc);
  // An insulated service bundle runs from the corner pole to a bolted standoff on
  // the highway fascia. Its shallow catenary casts a broken stripe across the apron.
  const cable = new THREE.MeshStandardMaterial({ color: 0x282929, roughness: 0.85 });
  wbox(0.2, 0.28, 0.23, m.steel, g, hx0 - 0.18, 8.78, 6.92);
  tube([[-11.92, 7.22, -0.7], [-6.8, 7.02, 1.22], [-1.72, 7.21, 3.12], [3.39, 7.8, 5.02],
    [hx0 - 0.22, 8.78, 6.92]], 0.049, cable, g, 36, 8);
  const jb = new THREE.Shape(); jb.moveTo(0, 0); jb.lineTo(0.6, 0); jb.lineTo(0.6, 0.82); jb.lineTo(0.42, 0.82); jb.lineTo(0.38, 0.33); jb.lineTo(0.22, 0.25); jb.lineTo(0.15, 0.82); jb.lineTo(0, 0.82); jb.closePath();
  const jg = new THREE.ExtrudeGeometry(jb, { depth: zl, bevelEnabled: false }); jg.translate(hx0 - 0.12, 10.15, z1);
  const jm = new THREE.Mesh(jg, m.concrete); jm.castShadow = jm.receiveShadow = true; g.add(jm);
  const ft = tex(TX.fenceMesh(), 1 / 0.6, 1 / 0.6, true); ft.colorSpace = THREE.SRGBColorSpace;
  const fence = new THREE.Mesh(new THREE.PlaneGeometry(zl, 1.8), new THREE.MeshStandardMaterial({ map: ft, alphaTest: 0.45, side: THREE.DoubleSide, metalness: 0.7, roughness: 0.45 }));
  { const uv = fence.geometry.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * zl, uv.getY(i) * 1.8); }
  fence.rotation.y = Math.PI / 2; fence.position.set(hx0 + 0.15, 11.87, zc); fence.castShadow = true; g.add(fence);
  for (let z = z0; z > z1; z -= 3) cyl(0.03, 0.03, 1.85, m.galv, g, hx0 + 0.15, 11.9, z, 6);
  rod([hx0 + 0.15, 12.78, z0], [hx0 + 0.15, 12.78, z1], 0.025, m.galv, g, 6);
  // deck light poles
  for (let z = 30; z > z1; z -= 42) { cyl(0.09, 0.12, 9, m.galv, g, hx0 + 0.3, 15.1, z, 10); rod([hx0 + 0.3, 19.5, z], [hx0 + 2.6, 19.75, z], 0.05, m.galv, g); rbox(0.75, 0.16, 0.34, 0.06, m.galv, g, hx0 + 2.9, 19.72, z); }
  // bent caps + pillars (median pillars carry the VIDA murals)
  const murals = [
    letterMural('A', 'cosmic', 63, { fillA: '#ff4d6d', fillB: '#ffd166' }),
    bgMural('sea', 52, 1024, 1024, 0.07, 2),
    letterMural('!', 'teal', 74, { fillA: '#ffd166', fillB: '#fff3b0', line: '#073b4c' }),
  ];
  BENTS.forEach((z, i) => {
    wbox(hx1 - 6.9 + 0.6, 1.25, 2 * BR + 0.2, m.concrete, g, (hx1 + 6.9) / 2, 7.98, z);
    pillar(g, 8.5, z, BR, 7.35 - L.curb, i < 3 ? murals[i] : null, 6.2, i, BR / 1.15);
    pillar(g, 22.5, z, BR, 7.35 - L.curb, null, 6.2, i + 7);
    // bearings on the caps under each girder
    for (const x of gx) rbox(0.55, 0.06, 0.5, 0.02, m.dark, g, x, 8.63, z);
    // downspout on the median pillar
    if (i < 6) { const px = 8.5 - BR - 0.02, pz = z + 0.35; cyl(0.075, 0.075, 7.3, m.steel, g, px, 3.8, pz, 10); rod([px, 7.45, pz], [px + 0.1, 8.6, pz + 0.6], 0.075, m.steel, g); for (const y of [1.5, 3.5, 5.5]) rbox(0.1, 0.04, 0.2, 0.01, m.steel, g, px + 0.06, y, pz); }
  });
  // clearance sign on the nearest cap
  const cs = canvas(512, 160), cx = cs.getContext('2d');
  cx.fillStyle = '#f0c419'; cx.fillRect(0, 0, 512, 160); cx.strokeStyle = '#111'; cx.lineWidth = 10; cx.strokeRect(8, 8, 496, 144);
  cx.fillStyle = '#111'; cx.font = '900 58px "Arial Narrow", Arial'; cx.textAlign = 'center'; cx.fillText('CLEARANCE', 256, 70); cx.font = '900 64px Arial'; cx.fillText(`14'-6"`, 256, 135);
  grime(cx, 512, 160, 9, 0, 0);
  decalPlane(cs, 1.9, 0.6, g, 9.0, 7.98, BENTS[0] + BR + 0.11, 0, { transparent: false });
  // under-deck sodium lights
  const lamp = new THREE.MeshStandardMaterial({ color: 0x222222, emissive: 0xffb15e, emissiveIntensity: 3.2 });
  for (let z = 24; z > -120; z -= 14) for (const x of [(gx[0] + gx[1]) / 2, (gx[3] + gx[4]) / 2, (gx[6] + gx[7]) / 2]) { rbox(0.5, 0.18, 0.32, 0.04, m.steel, g, x, 8.95, z); const l = new THREE.Mesh(new THREE.PlaneGeometry(0.4, 0.22), lamp); l.rotation.x = Math.PI / 2; l.position.set(x, 8.85, z); g.add(l); }
  // graffiti along the fascia
  for (let i = 0; i < 9; i++) { const t = TX.tag(900 + i * 7), w = 2.2 + (i % 3) * 0.9; decalPlane(t, w, w * 0.37, g, hx0 - 0.125, 9.0 + (i % 2) * 0.35, 14 - i * 13.5 - (i % 3) * 2, -Math.PI / 2); }
  // pigeons on the girder bulbs and caps
  const pg = new THREE.MeshStandardMaterial({ color: 0x6d6f78, roughness: 0.8 }), pgs = [];
  const r = rng(404);
  for (let i = 0; i < 46; i++) {
    const onCap = i < 18, z = onCap ? BENTS[(i % 4)] + BR - 0.2 : 18 - r() * 90, x = onCap ? hx0 + 0.9 + r() * (hx1 - hx0 - 0.9) : gx[(r() * gx.length) | 0] + (r() - 0.5) * 0.4, y = onCap ? 8.62 : 8.86;
    const b = new THREE.SphereGeometry(0.11, 8, 6); b.scale(0.75, 0.7, 1.25); b.translate(0, 0.08, 0);
    const hd = new THREE.SphereGeometry(0.05, 8, 6); hd.translate(0, 0.17, 0.1);
    const tl = new THREE.BoxGeometry(0.07, 0.02, 0.12); tl.translate(0, 0.07, -0.16);
    const bird = mergeGeos([b, hd, tl]); bird.rotateY(r() * 6.28); bird.translate(x, y, z); pgs.push(bird);
  }
  const pigeons = new THREE.Mesh(mergeGeos(pgs), pg); pigeons.castShadow = true; g.add(pigeons);

  // --- rail guideway, high on the left: U-girder on single pillars with hammerhead caps
  // The south approach rides a narrow concrete box. Beyond the portrait pier the deck
  // flares into the wider station approach over the next two caps.
  const gy = 19.55, gw0 = GX - 3.15, gw1 = GX + 2.65;
  const approachLift = z => 2.7 * sstep(31, 53, -z) * (1 - sstep(66, 89, -z));
  // The single-track approach occupies the east bearing seat on the first
  // two hammerheads. It flares into the full station width north of the shops.
  const trackX = (x, z) => {
    const taper = sstep(-36, -19, z) * (1 - sstep(14, 38, z));
    return x + taper * (2.35 - 0.26 * (x - GX));
  };
  const deckRun = (w, h, x, y, mat) => {
    const mesh = wbox(w, h, zl, mat, g, x, y, zc), pos = mesh.geometry.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const z = zc + pos.getZ(i);
      pos.setX(i, trackX(x + pos.getX(i), z) - x);
      pos.setY(i, pos.getY(i) + approachLift(z));
    }
    mesh.geometry.computeVertexNormals();
    return mesh;
  };
  deckRun(gw1 - gw0, 0.5, (gw0 + gw1) / 2, gy + 0.23, m.under);
  for (const x of [gw0 + 0.18, gw1 - 0.18]) deckRun(0.36, 1.6, x, gy + 0.8, m.concrete);
  deckRun(gw1 - gw0 - 0.75, 0.62, (gw0 + gw1) / 2, gy - 0.31, m.under);
  const platformStart = -58.6, platformEdge = GX + 11.8;
  for (const [near, far, edge] of [[platformStart, -77, platformEdge], [-77, -101, -4.75], [-101, z1, platformEdge]]) {
    const depth = near - far, mid = (near + far) / 2, width = edge - gw1;
    wbox(width, 0.68, depth, m.under, g, (gw1 + edge) / 2, gy + 0.14, mid);
    wbox(width - 0.42, 0.77, depth, m.concreteDark, g, (gw1 + edge) / 2, gy - 0.56, mid);
  }
  for (const z of GUIDE) {
    const edge = z < platformStart ? platformEdge : gw1, west = trackX(gw0, z), east = trackX(edge, z);
    wbox(east - west, 0.9, 2.4, m.under, g, (west + east) / 2, gy - 1.38, z);
    for (let x = gw0 + 1.1; x < edge; x += 2.42)
      wbox(0.78, 0.14, 0.68, m.dark, g, trackX(x, z), gy - 0.90, z);
  }
  for (const x of [GX + 0.85, GX - 0.75]) deckRun(0.08, 0.18, x, gy + 0.55, m.steel);

  // The southbound slip lane flares out from the highway above the camera. Its tapered
  // soffit shades the curb extension and the tail of the coupe, while the lot stays in sun.
  const gore = new THREE.Shape();
  gore.moveTo(0.46, -8.94); gore.lineTo(hx0 + 0.08, -6.05);
  gore.lineTo(hx0 + 0.08, -40.7); gore.closePath();
  const flareGeo = new THREE.ExtrudeGeometry(gore, { depth: 1.56, bevelEnabled: false });
  flareGeo.rotateX(-Math.PI / 2);
  const flare = new THREE.Mesh(flareGeo, m.under); flare.position.y = 8.56;
  flare.castShadow = flare.receiveShadow = true; g.add(flare);
  // Precast parapet and expansion joint on its outer edge.
  const edgeLength = Math.hypot(8.27, 31.76), edgeAngle = Math.atan2(8.27, 31.76);
  wbox(0.3, 0.78, edgeLength, m.concrete, g, 4.595, 10.50, 24.82).rotation.y = edgeAngle;
  wbox(0.22, 0.12, edgeLength, m.concreteDark, g, 4.535, 8.66, 24.82).rotation.y = edgeAngle;
  // Reinforced transverse cap at the mouth of the station. The haunch thickens over
  // the pier and exposes a dark, streaked soffit between the concrete fascia and shaft.
  const stationCap = new THREE.Shape();
  stationCap.moveTo(-18.4, 20.55);
  stationCap.bezierCurveTo(-15.6, 19.56, -11.9, 18.49, -10.05, 18.16);
  stationCap.bezierCurveTo(-8.7, 17.97, -7.6, 18.04, -6.75, 18.19);
  stationCap.bezierCurveTo(-4.3, 18.61, -1.5, 18.97, 3.1, 19.87);
  stationCap.lineTo(3.1,21.79); stationCap.lineTo(-18.4,21.79); stationCap.closePath();
  const capGeo = new THREE.ExtrudeGeometry(stationCap, { depth: 4.9, bevelEnabled: true, bevelSegments: 2, bevelSize: 0.075, bevelThickness: 0.06, curveSegments: 12 });
  capGeo.translate(0, 0, -63.5);
  const weathered = m.concreteDark.clone();
  const stain = canvas(1024, 1024), paint = stain.getContext('2d'), rain = rng(671);
  paint.drawImage(TX.concrete().map, 0, 0);
  for (let k = 0; k < 54; k++) {
    const x = rain() * 1024, y = rain() * 440, length = 40 + rain() ** 2 * 620, width = 1 + rain() ** 3 * 18;
    const wash = paint.createLinearGradient(0, y, 0, y + length);
    wash.addColorStop(0, 'rgba(42,39,29,0.35)'); wash.addColorStop(1, 'rgba(42,39,29,0)');
    paint.fillStyle = wash; paint.fillRect(x, y, width, length);
  }
  weathered.map = mtex(stain, 5.3);
  weathered.color.set(0xe6d8b8);
  weathered.color.multiplyScalar(1.43);
  const underside = weathered.clone(); underside.color.set(0x928777);
  // The cantilever blocks most of the sky seen from the cap and soffit. Occlude
  // skylight only, so the exposed lip still takes the full direct sun.
  for (const material of [weathered, underside]) {
    material.onBeforeCompile = shader => {
      shader.fragmentShader = shader.fragmentShader.replace('#include <aomap_fragment>', `#include <aomap_fragment>
        reflectedLight.indirectDiffuse *= 0.42;
        reflectedLight.indirectSpecular *= 0.58;`);
    };
    material.customProgramCacheKey = () => 'sheltered-concrete';
  }
  const stationHead = new THREE.Mesh(capGeo, [weathered, underside]);
  stationHead.castShadow = stationHead.receiveShadow = true; g.add(stationHead);
  // The western box cantilevers past the cap. The eastern landing is set back,
  // admitting sun onto the round shaft below its lip.
  const cover = new THREE.Shape();
  cover.moveTo(-18.5, 64.0); cover.lineTo(3.14, 64.0); cover.lineTo(3.14, 58.13);
  cover.lineTo(-3.25, 58.25); cover.lineTo(-10.05, 53.0); cover.lineTo(-18.5, 53.0); cover.closePath();
  const coverGeo = new THREE.ExtrudeGeometry(cover, { depth: 0.59, bevelEnabled: true, bevelSize: 0.055, bevelThickness: 0.045, bevelSegments: 2 });
  coverGeo.rotateX(-Math.PI / 2); coverGeo.translate(0, 21.9, 0);
  g.add(new THREE.Mesh(coverGeo, underside));
  // Cast-in repair panel and the old conduit fastened to the cap face. The
  // elbows turn into the station deck and the steel saddles project past the pipes.
  const conduit = new THREE.MeshStandardMaterial({color:0x4e4941, roughness:0.7, metalness:0.42});
  wbox(7.45, 0.77, 0.19, underside, g, -13.2, 19.98, -58.37);
  for (const x of [-16.55,-14.65,-12.8,-10.0,-8.25,-5.8,-3.54,-0.6]) {
    wbox(0.043, 1.67, 0.027, underside, g, x, 20.86, -58.51);
    for (const y of [20.42, 21.45]) rbox(0.11, 0.11, 0.036, 0.012, conduit, g, x + 0.18, y, -58.48);
  }
  for (const offset of [0, 0.13]) {
    const cableZ = -58.27 - offset * 0.3;
    tube([[-18.2,21.6+offset,cableZ],[-15.72,21.54+offset,cableZ],[-15.2,21.3+offset,cableZ],
      [-14.85,20.52+offset,cableZ]], 0.062, conduit, g, 25, 8);
    tube([[-10.05,20.4+offset,cableZ],[-8.66,20.13+offset,cableZ],[-6.91,20.14+offset,cableZ],
      [-4.58,20.64+offset,cableZ],[-2.6,21.52+offset,cableZ],[-1.6,22.21+offset,cableZ]], 0.045, conduit, g, 36, 8);
  }
  for (const [x,y] of [[-16.8,21.6],[-15.35,21.45],[-8.65,20.14],[-4.62,20.64],[-2.56,21.55]]) {
    wbox(0.11,0.32,0.25,conduit,g,x,y+0.06,-58.35);
  }
  const farCap = stationHead.clone(); farCap.position.set(1.9, -0.48, -32); g.add(farCap);
  // Hand-painted columns from the near curb to the station.
  // painted 12 m up the 4 m columns (the art reads at the same proportions, just bigger); the near V column gets a
  // 2048 canvas so its paint stays sharp a few metres from the hero camera
  const GMH = 12.0;
  const gMurals = [
    letterMural('V', 'cosmic', 33, { w: 2048, h: 2048, fillA: '#ff3fa4', fillB: '#ffe45c', line: '#1d0b3d', ly: 0.6 }),   // letter low enough to show at eye level
    portraitMural(41, { letter: 'E', sq: GMH / (2 * Math.PI * GR) }),
    letterMural('R', 'sunset', 52),
    letterMural('B', 'band', 66),
  ];
  const hh = new THREE.Shape(); hh.moveTo(-GR, 0); hh.lineTo(GR, 0); hh.lineTo(3.7, 0.9); hh.lineTo(3.7, 1.7); hh.lineTo(-3.7, 1.7); hh.lineTo(-3.7, 0.9); hh.closePath();
  GUIDE.forEach((z, i) => {
    const pierX = i === 3 ? GX + 2.5 : GX;
    const hg = new THREE.ExtrudeGeometry(hh, { depth: 2 * GR, bevelEnabled: false }); hg.translate(pierX, gy - 1.7, z - GR);
    const hm = new THREE.Mesh(hg, m.concrete); hm.castShadow = hm.receiveShadow = true; g.add(hm);
    const radius = i === 1 ? 1.88 : i === 2 ? 2.24 : GR;
    pillar(g, pierX, z, radius, gy - 1.7 - L.curb, gMurals[i] || null, i === 3 ? 15 : i === 1 ? 13.8 : GMH, 20 + i, 1, i === 2 || i === 3 ? m.whitewash : m.concrete, i === 0 ? 0.045 : 0.25);
  });
  // cable trays + conduit along the guideway web
  deckRun(0.1, 0.12, gw1 + 0.02, gy + 0.6, m.steel);
  g.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
  // The distant fine mesh transmits nearly all of the sunlight. Its posts still cast.
  fence.castShadow = false;
  return g;
}

// ------------------------------------------------------------------ puddle: planar reflection with ripples, fresnel and a soft mask
const PuddleShader = {
  name: 'PuddleShader',
  uniforms: { color: { value: null }, tDiffuse: { value: null }, textureMatrix: { value: null }, uMask: { value: null }, uTime: { value: 0 } },
  vertexShader: /* glsl */`
    uniform mat4 textureMatrix; varying vec4 vUvR; varying vec2 vUv; varying vec3 vWorld;
    #include <common>
    #include <logdepthbuf_pars_vertex>
    void main() { vUv = uv; vUvR = textureMatrix * vec4(position, 1.0); vWorld = (modelMatrix * vec4(position, 1.0)).xyz;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      #include <logdepthbuf_vertex>
    }`,
  fragmentShader: /* glsl */`
    uniform vec3 color; uniform sampler2D tDiffuse; uniform sampler2D uMask; uniform float uTime;
    varying vec4 vUvR; varying vec2 vUv; varying vec3 vWorld;
    #include <logdepthbuf_pars_fragment>
    void main() {
      #include <logdepthbuf_fragment>
      float m = texture2D(uMask, vUv).r;
      if (m < 0.02) discard;
      vec2 w = vec2(sin(vWorld.x * 5.0 + uTime * 1.1) + sin(vWorld.z * 6.5 - uTime * 0.9 + vWorld.x * 1.5),
                    cos(vWorld.z * 4.5 + uTime * 0.8) + sin(vWorld.x * 3.0 - vWorld.z * 2.5 + uTime * 1.3));
      vec4 uv = vUvR; uv.xy += w * 0.00035 * uv.w * smoothstep(0.05, 0.6, m);   // a calm puddle: a slow, broad wobble, no zig-zags
      vec3 refl = texture2DProj(tDiffuse, uv).rgb;
      vec3 V = normalize(cameraPosition - vWorld);
      float f = 0.02 + 0.98 * pow(1.0 - clamp(V.y, 0.0, 1.0), 5.0);   // water fresnel (Schlick, n = 1.33)
      float depth = smoothstep(0.03, 0.6, m);                          // 0 at the dry edge .. 1 where the water stands
      float R = f * mix(0.3, 1.0, smoothstep(0.08, 0.7, m));           // the mirror builds up inward: a film of water at the rim
      float under = mix(0.8, 0.38, depth);                             // the submerged asphalt reads darker than the wet halo
      // premultiplied over the lit asphalt below, faded in over the rim (s): out = s * (R * reflection + (1 - R) * under * asphalt) + (1 - s) * asphalt
      float s = smoothstep(0.02, 0.3, m);
      gl_FragColor = vec4(refl * color * (R * s), s * (1.0 - (1.0 - R) * under));
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`,
};
export function buildPuddle(root, x, z, w, d, angle = 0, seed = 5, renderScale = 0.6, width = innerWidth, height = innerHeight) {
  const S = 256, c = canvas(S * 2, S), ctx = c.getContext('2d'), r = rng(seed);
  ctx.fillStyle = '#000'; ctx.fillRect(0, 0, S * 2, S);
  ctx.filter = 'blur(10px)'; ctx.fillStyle = '#fff';
  for (let i = 0; i < 26; i++) { ctx.beginPath(); ctx.ellipse(S * (0.2 + r() * 1.6), S * (0.27 + r() * 0.46), S * (0.1 + r() * 0.2), S * (0.06 + r() * 0.1), (r() - 0.5) * 0.5, 0, 7); ctx.fill(); } // a chain of shallow pools strung along the gutter
  ctx.filter = 'none';
  const mask = tex(c, 1, 1, false, false);
  const p = new Reflector(new THREE.PlaneGeometry(w, d), { shader: PuddleShader, textureWidth: Math.round(width * renderScale), textureHeight: Math.round(height * renderScale), clipBias: 0.002, color: 0xd6d9d6 });   // slightly dirty water
  p.material.uniforms.uMask.value = mask; p.material.transparent = true;
  Object.assign(p.material, { blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor, depthWrite: false });
  p.rotation.x = -Math.PI / 2; p.rotation.z = angle; p.position.set(x, 0.007, z); p.renderOrder = -1; p.userData.keep = true;
  root.add(p);
  return p;
}
