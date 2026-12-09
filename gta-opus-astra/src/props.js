// Street furniture, clutter and vegetation: palms (curved tapered trunks with leaf-scar bark, folded alpha fronds,
// coconuts, dead-frond skirts, sway), instanced grass/weeds and shrub cards, the vacant lot with its chain-link fence,
// hydrant, bins and bags, news boxes, a bus stop, electrical cabinet, signs, cones, cart, chairs and cooler, crates, tires.
import * as THREE from 'three';
import { mergeGeometries, mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import { canvas, tex, rng, lerp, clamp, fbm, rbox, cyl, sphere, rod, tube, V } from './util.js';
import * as TX from './textures.js';
import { L, LOT, PARKING_BAY, GUIDE, GX, GR, BR, BENTS, cityMats, decalPlane, groundPlane } from './city.js';
import { tbox, signCanvas } from './buildings.js';

const std = o => new THREE.MeshStandardMaterial(o);
const shadowy = g => { g.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } }); return g; };

// ------------------------------------------------------------------ palms
// leaf translucency: sunlight comes through a blade on the side facing away from the sun (diffuse transmission, plus a
// little forward scatter when looking toward the sun), tinted yellow-green; main.js points sunDir/sunCol at the live sun
export const FOLIAGE = { sunDir: { value: new THREE.Vector3(0.36, 0.695, -0.623) }, sunCol: { value: new THREE.Color(9, 8.6, 7.9) } };
function translucent(m, k = 0.3) {
  m.onBeforeCompile = sh => {
    sh.uniforms.uSunDirW = FOLIAGE.sunDir; sh.uniforms.uSunCol = FOLIAGE.sunCol; sh.uniforms.uTrans = { value: k };
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform vec3 uSunDirW, uSunCol; uniform float uTrans;')
      .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
      { vec3 Ls = normalize((viewMatrix * vec4(uSunDirW, 0.0)).xyz);
        float tr = max(0.0, -dot(normal, Ls)) * (0.6 + 0.8 * pow(max(0.0, dot(-normalize(vViewPosition), Ls)), 4.0));
        float tip = smoothstep(0.0, 0.9, vMapUv.y);   // the outer blades catch the light; the bases deep in the crown sit in its shade
        reflectedLight.directDiffuse += diffuseColor.rgb * vec3(1.1, 1.2, 0.55) * uSunCol * (RECIPROCAL_PI * uTrans * tr * tip);
        reflectedLight.indirectDiffuse *= mix(0.3, 1.0, tip);
        reflectedLight.indirectSpecular *= 0.35 * mix(0.3, 1.0, tip); }`);   // the canopy hides most of the sky from its own leaves
  };
  m.customProgramCacheKey = () => 'leafT' + k;
  return m;
}
let PALM = null;
function palmMats() {
  if (PALM) return PALM;
  const b = TX.palmBark();
  PALM = {
    bark: std({ map: tex(b.map, 2, 1), normalMap: tex(b.normal, 2, 1, false), normalScale: new THREE.Vector2(1.4, 1.4), roughness: 0.95, color: 0xcdbfa8 }),
    royal: std({ map: tex(b.map, 2, 1), normalMap: tex(b.normal, 2, 1, false), normalScale: new THREE.Vector2(0.4, 0.4), roughness: 0.8, color: 0xe2e0da }),
    shaft: std({ color: 0x6f8f3c, roughness: 0.55 }),
    frond: translucent(new THREE.MeshStandardMaterial({ map: tex(TX.frond(false), 1, 1, true, false), alphaTest: 0.45, side: THREE.DoubleSide, roughness: 0.62, color: 0xd8e0c0 })),
    dry: translucent(new THREE.MeshStandardMaterial({ map: tex(TX.frond(true), 1, 1, true, false), alphaTest: 0.45, side: THREE.DoubleSide, roughness: 0.85 }), 0.15),
    nut: std({ color: 0x6f7a2a, roughness: 0.6 }), boot: std({ color: 0x6b5236, roughness: 1 }),
  };
  return PALM;
}
// tube along a curve with a radius profile (frenet frames), bark uv in metres
function taperTube(curve, n, rad, rf, vScale) {
  const fr = curve.computeFrenetFrames(n, false), pos = [], nor = [], uv = [], idx = [];
  let s = 0, prev = curve.getPoint(0);
  for (let i = 0; i <= n; i++) {
    const t = i / n, c = curve.getPoint(t); s += c.distanceTo(prev); prev = c;
    const r = rf(t), N = fr.normals[i], B = fr.binormals[i];
    for (let k = 0; k <= rad; k++) {
      const a = k / rad * Math.PI * 2, cs = Math.cos(a), sn = Math.sin(a);
      const nx = N.x * cs + B.x * sn, ny = N.y * cs + B.y * sn, nz = N.z * cs + B.z * sn;
      pos.push(c.x + nx * r, c.y + ny * r, c.z + nz * r); nor.push(nx, ny, nz); uv.push(k / rad, s / vScale);
    }
  }
  // counter-clockwise seen from outside (the faces were wound inward: the near wall was culled and AO blacked the trunk out)
  for (let i = 0; i < n; i++) for (let k = 0; k < rad; k++) { const a = i * (rad + 1) + k, b = a + rad + 1; idx.push(a, a + 1, b, b, a + 1, b + 1); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx);
  return g;
}
// one frond: folded strip along an arching spine; u across (0..1, spine at .5), v base->tip
function frondGeo(len, half, elev, fold, twist, droop, r) {
  const n = 14, pos = [], uv = [], idx = [];
  const dir = V(Math.cos(elev), Math.sin(elev), 0);
  let p = V(0, 0, 0), d = dir.clone();
  for (let i = 0; i <= n; i++) {
    const t = i / n, w = half * (0.25 + 0.75 * Math.pow(Math.sin(Math.PI * Math.min(1, t * 1.02 + 0.06)), 0.55));
    if (i > 0) { d.y -= droop * (len / n) * (0.4 + t); d.normalize(); p = p.clone().addScaledVector(d, len / n); }
    const side = V(0, 0, 1), up = new THREE.Vector3().crossVectors(side, d).normalize();
    const tw = twist * t, cs = Math.cos(tw), sn = Math.sin(tw);
    const s2 = side.clone().multiplyScalar(cs).addScaledVector(up, sn), u2 = up.clone().multiplyScalar(cs).addScaledVector(side, -sn);
    const f = fold * (0.6 + 0.4 * t) * w;
    for (const [k, sg] of [[0, -1], [0.5, 0], [1, 1]]) {
      const q = p.clone().addScaledVector(s2, sg * w).addScaledVector(u2, sg === 0 ? 0 : -f);
      pos.push(q.x, q.y, q.z); uv.push(k, t);
    }
  }
  for (let i = 0; i < n; i++) for (let k = 0; k < 2; k++) { const a = i * 3 + k, b = a + 3; idx.push(a, b, a + 1, b, b + 1, a + 1); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals();
  return g;
}

// The leaf texture supplies the fine pinnae, while each rachis follows its own
// bowed and twisted surface. Older fronds fold down close to the trunk.
let dateFoliage;
function dateMaterials() {
  if (dateFoliage) return dateFoliage;
  const map = new THREE.TextureLoader().load(new URL('../assets/foliage/date-palm-frond.webp', import.meta.url).href);
  map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 4;
  const blade = (color, transmission) => translucent(new THREE.MeshPhysicalMaterial({
    color, map, alphaTest: 0.30, side: THREE.DoubleSide, vertexColors: true,
    roughness: 0.91, specularIntensity: 0.09, envMapIntensity: 0.24,
  }), transmission);
  dateFoliage = { green: blade(0x839c98, 0.026), spent: blade(0x604e41, 0.012) };
  return dateFoliage;
}

function dateCrown(crown, random, radius, count) {
  const materials = dateMaterials();
  const rows = 18, bands = [-1, -0.55, -0.17, 0, 0.17, 0.55, 1];
  const batch = () => ({ p: [], uv: [], color: [], index: [] });
  const green = batch(), spent = batch();
  const frond = (dst, az, reach, endHeight, arch, halfWidth, spiral, fold, shade, dry) => {
    const origin = dst.p.length / 3, cs = Math.cos(az), sn = Math.sin(az), sideDrift = (random() - 0.5) * 0.37;
    const attachY = dry ? -0.16 - random() * 0.44 : 0.16 - random() * 0.32;
    if (!dry) {
      // Sample individual pinnae from the feather texture. Each one has its own
      // taper, fold and attachment, leaving actual air between neighboring blades.
      const spine = t => {
        const reachAt = reach * (0.83 * t + 0.17 * t * t);
        const drift = sideDrift * t * t * (3 - 2 * t);
        const height = attachY + endHeight * t + arch * Math.sin(Math.PI * t) * (1 - 0.18 * t);
        return V(cs * reachAt - sn * drift, height, sn * reachAt + cs * drift);
      };
      const add = (position, x, y, light) => {
        dst.p.push(position.x, position.y, position.z);
        dst.uv.push(x / 820, 1 - y / 1536);
        dst.color.push(light * 0.92, light, light * 0.97);
        return dst.p.length / 3 - 1;
      };
      // Adjacent three-vertex sections form two folded strips.
      const stitch = (a, b) => dst.index.push(a, a + 1, b, a + 1, b + 1, b, a + 1, a + 2, b + 1, a + 2, b + 2, b + 1);
      let previous;
      for (let k = 0; k <= 18; k++) {
        const t = k / 18, center = spine(t), width = 0.023 * (1 - t) + 0.002;
        const offset = V(-sn * width, 0, cs * width), light = shade * (0.39 + 0.61 * t);
        const start = add(center.clone().sub(offset), 405, 900, light);
        add(center.clone().add(V(0, width * 0.72, 0)), 407, 900, light);
        add(center.clone().add(offset), 408, 900, light);
        if (k) stitch(previous, start);
        previous = start;
      }
      const pairs = 23 + Math.floor(random() * 8), skew = 0.85 + 0.33 * random();
      for (let k = 0; k < pairs; k++) for (const sign of [-1, 1]) {
        const t = (k + 0.65 + 0.34 * random()) / (pairs + 0.4), center = spine(t);
        const tangent = spine(Math.min(1, t + 0.004)).sub(center).normalize();
        const lateral = V(-sn, 0, cs), up = lateral.clone().cross(tangent).normalize();
        const twist = spiral * (0.12 + 0.88 * t) + sign * (0.08 + 0.15 * random());
        lateral.multiplyScalar(Math.cos(twist)).addScaledVector(up, Math.sin(twist));
        const profile = 0.055 + 1.15 * Math.sin(Math.PI * (0.035 + 0.965 * t)) ** 0.6 + 0.11 * (1 - t);
        const length = halfWidth * profile * (0.86 + 0.31 * random());
        const sweep = length * skew * (0.58 + 0.59 * t), belly = length * (0.25 + 0.31 * random());
        const sink = length * fold * (0.20 + 0.52 * t);
        const width = (0.013 + 0.020 * random()) * (0.66 + 0.34 * Math.sin(Math.PI * t));
        const light = shade * (0.24 + 0.76 * t ** 0.64) * (0.76 + 0.31 * random());
        const patch = sign > 0 ? [428, 201, 550, 41] : [416, 279, 278, 94];
        const dx = patch[2] - patch[0], dy = patch[3] - patch[1], span = Math.hypot(dx, dy);
        for (let j = 0; j <= 5; j++) {
          const u = j / 5, taper = 0.015 + Math.sin(Math.PI * (0.16 + 0.84 * u)) ** 0.71;
          const point = center.clone().addScaledVector(tangent, sweep * u).addScaledVector(lateral, sign * length * u)
            .addScaledVector(up, belly * Math.sin(Math.PI * u) - sink * u * u);
          const x = patch[0] + dx * u, y = patch[1] + dy * u, uvWidth = (sign > 0 ? 2.2 : 3.9) * taper;
          const start = add(point.clone().addScaledVector(tangent, -width * taper),
            x + dy / span * uvWidth, y - dx / span * uvWidth, light * 0.81);
          add(point.clone().addScaledVector(up, width * 0.38 * taper), x, y, light * 1.04);
          add(point.clone().addScaledVector(tangent, width * taper),
            x - dy / span * uvWidth, y + dx / span * uvWidth, light * 0.89);
          if (j) stitch(previous, start);
          previous = start;
        }
      }
      return;
    }
    for (let i = 0; i <= rows; i++) {
      const t = i / rows, sweep = t * t * (3 - 2 * t), along = reach * (0.83 * t + 0.17 * t * t);
      // The initial steep lift and flattened terminal section read as a feather even edge-on.
      const y = attachY + endHeight * t + arch * Math.sin(Math.PI * t) * (1 - 0.18 * t);
      const dy = endHeight + arch * (Math.PI * Math.cos(Math.PI * t) * (1 - 0.18 * t) - 0.18 * Math.sin(Math.PI * t));
      const dx = reach * (0.83 + 0.34 * t), inv = 1 / (Math.hypot(dx, dy) || 1), nx = -dy * inv, ny = dx * inv;
      const twist = spiral * (0.2 + 0.8 * sweep), ct = Math.cos(twist), st = Math.sin(twist);
      for (let j = 0; j < bands.length; j++) {
        const b = bands[j], across = b * halfWidth, camber = -Math.abs(b) * halfWidth * fold * (0.38 + 0.62 * t);
        const sideways = across * ct - camber * st + sideDrift * sweep, lifted = across * st + camber * ct;
        dst.p.push(cs * (along + nx * lifted) - sn * sideways, y + ny * lifted, sn * (along + nx * lifted) + cs * sideways);
        dst.uv.push((b + 1) / 2, t);
        const shadeAtLeaf = shade * (0.39 + 0.61 * Math.sqrt(t)) * (0.94 + 0.06 * Math.abs(b));
        dst.color.push(shadeAtLeaf, shadeAtLeaf * (dry ? 0.87 : 1), shadeAtLeaf * (dry ? 0.66 : 0.98));
        if (i < rows && j < bands.length - 1) { const a = origin + i * bands.length + j, h = a + bands.length; dst.index.push(a, a + 1, h, a + 1, h + 1, h); }
      }
    }
  };
  for (let i = 0; i < count; i++) {
    const tier = i / (count - 1), az = i * 2.39996 + (random() - 0.5) * 0.6;
    const run = radius * (0.25 + 0.75 * Math.sin(Math.PI * (0.025 + tier * 0.84))) * (0.84 + random() * 0.26);
    const fall = radius * (0.62 - 1.08 * tier) * (0.91 + random() * 0.21);
    const arch = radius * (0.055 + 0.20 * Math.sin(Math.PI * tier)) * (0.83 + 0.28 * random());
    frond(green, az, run, fall, arch, radius * (0.17 + random() * 0.06), (random() - 0.5) * 1.95,
      0.19 + 0.57 * random(), (0.69 - 0.32 * tier) * (0.69 + random() * 0.35), false);
  }
  // The newest, partially opened spears stand above the more horizontal crown.
  for (let i = 0; i < 5; i++) {
    frond(green, 0.31 + i * 2.39996, radius * (0.26 + random() * 0.25),
      radius * (0.65 + random() * 0.12), radius * 0.045, radius * (0.046 + 0.023 * random()),
      (random() - 0.5) * 0.67, 0.16, 0.45 + 0.19 * random(), false);
  }
  for (let i = 0; i < 28; i++) {
    const a = i * 2.39996 + random() * 0.42, age = i / 27;
    frond(spent, a, radius * (0.22 + 0.35 * (1 - age)), -radius * (0.50 + 0.48 * random()), radius * (0.055 + random() * 0.15), radius * (0.075 + 0.055 * random()), (random() - 0.5) * 2.4, 0.66 + 0.85 * age, 0.17 + 0.20 * random(), true);
  }
  for (const [data, material] of [[green, materials.green], [spent, materials.spent]]) {
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(data.p, 3)); geo.setAttribute('uv', new THREE.Float32BufferAttribute(data.uv, 2)); geo.setAttribute('color', new THREE.Float32BufferAttribute(data.color, 3)); geo.setIndex(data.index); geo.computeVertexNormals();
    const foliage = new THREE.Mesh(geo, material); foliage.castShadow = foliage.receiveShadow = true; crown.add(foliage);
  }
}

export function palm(root, x, z, o = {}) {
  const P = palmMats(), r = rng(o.seed || 1), royal = o.kind === 'royal';
  const H = o.h ?? (royal ? 14 + r() * 4 : 8 + r() * 5), lean = o.lean ?? (royal ? 0.2 : 0.6 + r() * 1.8), la = o.leanDir ?? r() * Math.PI * 2;
  const base = V(x, L.curb, z), ld = V(Math.cos(la), 0, Math.sin(la));
  const pts = []; for (let i = 0; i <= 8; i++) { const t = i / 8; pts.push(base.clone().add(V(0, H * t, 0)).addScaledVector(ld, lean * Math.pow(t, 1.7) + (royal ? 0 : Math.sin(t * 3 + r()) * 0.15))); }
  const curve = new THREE.CatmullRomCurve3(pts);
  const rf = royal ? t => 0.3 * (1 + 0.18 * Math.sin(Math.PI * Math.min(1, t * 1.6))) * (1 - 0.25 * t) + 0.12 * Math.exp(-t * 20) : t => (lerp(0.21, 0.14, t) + 0.12 * Math.exp(-t * 16)) * (o.thick ?? 1);
  const bark = royal ? P.royal : P.bark;
  const trunkMat = o.dateRadius ? bark.clone() : bark;
  if (o.dateRadius) trunkMat.color.set(0x4e4d44);
  const trunk = new THREE.Mesh(taperTube(curve, 40, 12, rf, royal ? 6 : 2.4), trunkMat); trunk.castShadow = trunk.receiveShadow = true; root.add(trunk);
  const top = curve.getPoint(1), tan = curve.getTangent(1);
  const crown = new THREE.Group(); crown.position.copy(top); crown.userData.dynamic = true; crown.userData.sway = { ph: r() * 6.28, amp: 0.028 + r() * 0.018 }; root.add(crown);
  if (royal) { const sh = cyl(0.26, 0.3, 1.8, P.shaft, crown, 0, 0.9, 0, 14); sh.castShadow = true; crown.position.add(V(0, 0, 0)); }
  const cy = royal ? 1.8 : 0;
  const geos = [], dry = [];
  if (o.dateRadius) dateCrown(crown, r, o.dateRadius, o.fronds);
  const nF = o.dateRadius ? 0 : o.fronds ?? (royal ? 16 : 20 + (r() * 6 | 0));
  for (let i = 0; i < nF; i++) {
    const az = i * 2.39996 + r() * 0.3, layer = i / nF;
    const clearance = o.prunedEast ? 0.85 - 0.40 * Math.cos(az) : 1;
    const elev = lerp(1.05, -0.55, layer) + (r() - 0.5) * 0.3, len = (royal ? 4.2 : 3.6) * (0.75 + r() * 0.35) * (layer < 0.15 ? 0.7 : 1) * (o.size ?? 1) * clearance;
    const g = frondGeo(len, royal ? 0.85 : 0.78, elev, 0.55 + r() * 0.3, (r() - 0.5) * 1.2, 0.18 + layer * 0.22 + r() * 0.08, r);
    g.rotateY(az); g.translate(0, cy + (r() - 0.5) * 0.15, 0); geos.push(g);
  }
  if (!royal && !o.dateRadius && o.skirt !== false) for (let i = 0, nSk = typeof o.skirt === 'number' ? o.skirt : 4 + (r() * 5 | 0); i < nSk; i++) { const g = frondGeo(2.6 + r() * 0.8, 0.6, -1.25 - r() * 0.25, 0.3, (r() - 0.5) * 1.5, 0.05, r); g.rotateY(r() * 6.28); g.translate(0, -0.2, 0); dry.push(g); }
  let frondM = P.frond, dryM = P.dry;
  if (o.tint) { frondM = translucent(P.frond.clone(), o.trans ?? 0.3); frondM.color.set(o.tint); dryM = translucent(P.dry.clone(), 0.025); dryM.color.set(0x3c4038); }   // a shaded, denser-looking crown
  if (geos.length) { const fm = new THREE.Mesh(mergeGeometries(geos), frondM); fm.castShadow = true; fm.receiveShadow = true; crown.add(fm); }
  if (dry.length) { const dm = new THREE.Mesh(mergeGeometries(dry), dryM); dm.castShadow = dm.receiveShadow = true; crown.add(dm); }
  if (!royal && !o.dateRadius) { const boot = sphere(0.3, P.boot, crown, 0, -0.05, 0, 12, 8); boot.scale.set(1, 0.8, 1); for (let i = 0; i < 6 + (r() * 6 | 0); i++) { const a = r() * 6.28; const nut = sphere(0.11, P.nut, crown, Math.cos(a) * 0.26, -0.2 - r() * 0.2, Math.sin(a) * 0.26, 10, 8); nut.castShadow = true; } }
  crown.quaternion.setFromUnitVectors(V(0, 1, 0), tan.clone().lerp(V(0, 1, 0), 0.5).normalize());
  crown.userData.baseQ = crown.quaternion.clone();
  return crown;
}

// ------------------------------------------------------------------ instanced grass / weeds / shrub cards
function cardGeo(w, h, planes) {
  const list = [];
  for (let i = 0; i < planes; i++) { const g = new THREE.PlaneGeometry(w, h); g.translate(0, h / 2, 0); g.rotateY(i * Math.PI / planes); list.push(g); }
  const g = mergeGeometries(list); // normals point up-ish so cards shade like a clump
  const n = g.attributes.normal; for (let i = 0; i < n.count; i++) { n.setXYZ(i, n.getX(i) * 0.3, 1, n.getZ(i) * 0.3); }
  n.needsUpdate = true; g.normalizeNormals(); return g;
}
export function scatter(root, pts, kind = 'grass') {
  const grass = kind === 'grass';
  const mat = new THREE.MeshStandardMaterial({ map: tex(grass ? TX.grassTuft() : TX.leafCard(kind === 'shrub2' ? 75 : 71, kind === 'shrub2' ? 85 : 105), 1, 1, true, false), alphaTest: 0.4, side: THREE.DoubleSide, roughness: 0.85 });
  const geo = cardGeo(grass ? 0.55 : 1.2, grass ? 0.5 : 1.1, grass ? 2 : 3);
  const im = new THREE.InstancedMesh(geo, mat, pts.length), r = rng(pts.length * 7 + (grass ? 1 : 2)), m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), c = new THREE.Color();
  pts.forEach((p, i) => { const s = (p.s ?? 1) * (0.5 + r() * 0.7); q.setFromEuler(new THREE.Euler((r() - 0.5) * 0.15, r() * 6.28, (r() - 0.5) * 0.15)); m4.compose(V(p.x, p.y ?? L.curb, p.z), q, V(s, s * (0.7 + r() * 0.5), s)); im.setMatrixAt(i, m4);
    const dry = r(); c.setHSL(grass ? 0.11 + dry * 0.1 : 0.22 + r() * 0.06, grass ? 0.22 + r() * 0.15 : 0.22 + r() * 0.15, grass ? 0.26 + r() * 0.16 : 0.3 + r() * 0.15); im.setColorAt(i, c); });
  im.castShadow = !grass; im.receiveShadow = true; root.add(im); return im;
}

// ------------------------------------------------------------------ small props
function hydrant(g, x, z) {
  const y = std({ color: 0xe2b31c, roughness: 0.45, metalness: 0.1 }), s = std({ color: 0xc7c9c8, metalness: 0.85, roughness: 0.35 });
  const h = new THREE.Group(); h.position.set(x, L.curb, z); g.add(h);
  cyl(0.17, 0.19, 0.08, y, h, 0, 0.04, 0, 18); cyl(0.115, 0.125, 0.55, y, h, 0, 0.34, 0, 18); cyl(0.14, 0.14, 0.06, y, h, 0, 0.6, 0, 18);
  const dome = sphere(0.125, y, h, 0, 0.63, 0, 18, 10); dome.scale.y = 0.75; cyl(0.03, 0.045, 0.07, s, h, 0, 0.76, 0, 5);
  for (const [a, r0, l] of [[0, 0.06, 0.12], [Math.PI, 0.045, 0.1], [Math.PI / 2, 0.045, 0.1]]) { const n = cyl(r0, r0, l, y, h, Math.cos(a) * 0.13, 0.42, Math.sin(a) * 0.13, 14); n.rotation.set(0, -a, Math.PI / 2, 'YXZ'); const c = cyl(r0 + 0.012, r0 + 0.012, 0.035, s, h, Math.cos(a) * 0.2, 0.42, Math.sin(a) * 0.2, 6); c.rotation.set(0, -a, Math.PI / 2, 'YXZ'); }
  for (let k = 0; k < 6; k++) rbox(0.02, 0.05, 0.02, 0.005, y, h, Math.cos(k) * 0.18, 0.06, Math.sin(k) * 0.18);
  shadowy(h);
}
function bin(g, x, z, ry, color, lidOpen = 0) {
  const m = std({ color, roughness: 0.55 }), w = std({ color: 0x111111, roughness: 0.7 });
  const b = new THREE.Group(); b.position.set(x, L.curb, z); b.rotation.y = ry; g.add(b);
  const body = cyl(0.5, 0.4, 1.0, m, b, 0, 0.55, 0, 4); body.rotation.y = Math.PI / 4;
  const lid = rbox(0.74, 0.06, 0.76, 0.02, m, b, 0, 1.08, 0); if (lidOpen) { lid.position.set(0, 1.1 + 0.3 * lidOpen, -0.36 - 0.05); lid.rotation.x = -lidOpen * 1.2; }
  for (const s of [-1, 1]) { const wh = cyl(0.1, 0.1, 0.06, w, b, s * 0.3, 0.1, -0.35, 12); wh.rotation.z = Math.PI / 2; }
  rod([-0.35, 1.0, -0.4], [0.35, 1.0, -0.4], 0.02, m, b); shadowy(b);
}
// stuffed bin bag: lumpy contents, a flat slumped base, stretch wrinkles running up into a gathered neck, a knot with two ears
const sstep = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
function bagGeometry(seed) {
  const r = rng(seed), ph = [r() * 6, r() * 6, r() * 6, r() * 6];
  let body = new THREE.SphereGeometry(0.28, 72, 48); body.deleteAttribute('uv'); body.deleteAttribute('normal');
  body = mergeVertices(body);
  const p = body.attributes.position, v = V();
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i);
    const th = Math.atan2(v.z, v.x), yn = v.y / 0.28;
    let k = 1 + 0.08 * Math.sin(th * 3 + ph[0]) * Math.sin(yn * 2.5 + ph[1]) + 0.05 * Math.sin(th * 5 - yn * 3 + ph[2]) + 0.035 * Math.sin(th * 2 + yn * 6 + ph[3]);
    const wr = Math.pow(Math.abs(Math.sin(th * 9 + yn * 2.4 + Math.sin(th * 3 + ph[1]) * 0.9)), 8) + 0.6 * Math.pow(Math.abs(Math.sin(th * 17 - yn * 1.5 + ph[2])), 12);
    k -= wr * (0.025 + 0.05 * sstep(0.3, 0.95, yn)) * sstep(-0.3, 0.9, yn);   // folds bunch up where the neck is gathered
    const neck = sstep(0.6, 1, yn); k *= 1 - 0.84 * neck;
    v.x *= k; v.z *= k; v.y *= 1 + 0.18 * neck - 0.06 * sstep(0.2, 0.6, yn) * (1 - neck);   // shoulders sag a little
    if (v.y < -0.14) { const d = -0.14 - v.y; v.y = -0.14 - d * 0.12; const s = 1 + d * 1.1; v.x *= s; v.z *= s; }
    p.setXYZ(i, v.x, v.y, v.z);
  }
  const top = 0.28 * 1.18;
  const knot = new THREE.SphereGeometry(0.034, 18, 12); knot.deleteAttribute('uv'); knot.scale(1.1, 0.8, 0.9); knot.translate(0, top + 0.01, 0);
  const parts = [body, knot];
  for (const s of [-1, 1]) { const ear = new THREE.ConeGeometry(0.05, 0.12, 12, 1); ear.deleteAttribute('uv'); ear.scale(1, 1, 0.14); ear.translate(0, 0.06, 0); ear.rotateZ(s * (0.75 + r() * 0.3)); ear.rotateY(r() * 0.6); ear.translate(0, top + 0.02, 0); parts.push(ear); }
  const out = mergeGeometries(parts.map(q => q.index ? q.toNonIndexed() : q).map(q => { q.deleteAttribute('normal'); return q; }));
  const merged = mergeVertices(out, 1e-5); merged.computeVertexNormals(); return merged;
}
let bagGeos = null;
function bags(g, x, z, n, r) {
  if (!bagGeos) bagGeos = [1, 2, 3].map(bagGeometry);
  const m = new THREE.MeshPhysicalMaterial({ color: 0x0b0b0c, roughness: 0.3, clearcoat: 0.6, clearcoatRoughness: 0.25, specularIntensity: 0.8 });
  for (let i = 0; i < n; i++) {
    const b = new THREE.Mesh(bagGeos[i % 3], m), sy = 0.75 + r() * 0.45;
    b.scale.set(0.9 + r() * 0.35, sy, 0.85 + r() * 0.3);
    b.position.set(x + (r() - 0.5) * 0.8, L.curb + 0.148 * sy, z + (r() - 0.5) * 1.0);
    b.rotation.set((r() - 0.5) * 0.25, r() * 6, (r() - 0.5) * 0.3);
    b.castShadow = b.receiveShadow = true; g.add(b);
  }
}
function newsBoxes(g, x, z, ry) {
  const cols = [0xc8231b, 0x1d4f91, 0xf2c12e, 0xeeeeee], b = new THREE.Group(); b.position.set(x, L.curb, z); b.rotation.y = ry; g.add(b);
  const glass = new THREE.MeshPhysicalMaterial({ color: 0x1a2228, roughness: 0.05, metalness: 0.2 });
  cols.forEach((c, i) => {
    const m = std({ color: c, roughness: 0.45, metalness: 0.2 }), zz = (i - 1.5) * 0.5;
    rbox(0.44, 0.78, 0.42, 0.02, m, b, 0, 0.62, zz); rbox(0.36, 0.3, 0.02, 0.01, glass, b, 0.222, 0.72, zz).rotation.y = Math.PI / 2;
    cyl(0.03, 0.03, 0.25, cityMats().steel, b, 0, 0.12, zz, 6); rbox(0.1, 0.12, 0.08, 0.01, cityMats().steel, b, 0.22, 0.95, zz + 0.12);
  });
  shadowy(b);
}
function busStop(g, x, z) {
  const C = cityMats(), b = new THREE.Group(); b.position.set(x, L.curb, z); g.add(b);
  const steel = std({ color: 0x2f3437, metalness: 0.6, roughness: 0.4 }), glass = new THREE.MeshPhysicalMaterial({ color: 0x9fb4bd, roughness: 0.08, transparent: true, opacity: 0.25, metalness: 0.1 });
  for (const [dx, dz] of [[-0.6, -2], [-0.6, 2], [0.7, -2], [0.7, 2]]) cyl(0.04, 0.04, 2.6, steel, b, dx, 1.3, dz, 8);
  rbox(1.8, 0.08, 4.4, 0.03, steel, b, 0.05, 2.62, 0);
  const back = new THREE.Mesh(new THREE.PlaneGeometry(4, 2), glass); back.position.set(-0.6, 1.2, 0); back.rotation.y = Math.PI / 2; b.add(back);
  const ad = signCanvas([['ISLAND', 0.28, '#fff', 0.2], ['RADIO', 0.3, '#ffd34e', 0.42], ['99.1 FM', 0.18, '#fff', 0.62], ['THE SOUND OF THE CITY', 0.06, '#fff', 0.85]], { w: 512, h: 900, bg: ['#5f6e6b', '#455359', '#303b43'], seed: 77, wear: 0.9 });
  const at = tex(ad, 1, 1, true, false);
  const panel = new THREE.Mesh(new THREE.PlaneGeometry(1.1, 1.8), std({ map: at, emissive: 0xffffff, emissiveMap: at, emissiveIntensity: 0.035, roughness: 0.4 })); panel.position.set(0.05, 1.25, 2.04); b.add(panel);
  rbox(1.3, 2.0, 0.08, 0.02, steel, b, 0.05, 1.25, 2.0);
  rbox(0.4, 0.05, 2.6, 0.02, std({ color: 0x6b6f72, metalness: 0.6, roughness: 0.4 }), b, -0.35, 0.5, -0.2);
  for (const dz of [-1.3, 0.9]) rbox(0.05, 0.45, 0.05, 0.01, steel, b, -0.35, 0.25, dz);
  // bus stop sign on its own post near the curb
  const sc = signCanvas([['BUS', 0.36, '#fff', 0.3], ['STOP', 0.36, '#fff', 0.62], ['ROUTE 7 · 20', 0.12, '#ffd34e', 0.88]], { w: 256, h: 384, bg: '#13509a', border: '#fff', seed: 4, wear: 0.5 });
  postSign(b, 1.6, -2.6, Math.PI / 2 + 0.25, sc, 0.46, 0.7, 2.55 - L.curb);
  shadowy(b); back.castShadow = false;
}
function cabinet(g, x, z, ry) {
  const m = std({ color: 0x7d8a7f, metalness: 0.4, roughness: 0.55 }), b = new THREE.Group(); b.position.set(x, L.curb, z); b.rotation.y = ry; g.add(b);
  tbox(-0.7, 0.7, 0, 0.12, -0.4, 0.4, cityMats().concrete, b);
  rbox(1.0, 1.4, 0.55, 0.02, m, b, 0, 0.82, 0); rbox(1.04, 0.05, 0.6, 0.01, m, b, 0, 1.54, 0);
  for (let k = 0; k < 6; k++) rbox(0.3, 0.015, 0.01, 0.004, std({ color: 0x3a403b }), b, 0.25, 1.2 - k * 0.04, 0.28);
  const t = TX.tag(4242); decalPlane(t, 0.8, 0.3, b, 0, 0.7, 0.281, 0);
  shadowy(b);
}
function crossingSymbol() {
  const c = canvas(768, 768), ctx = c.getContext('2d');
  ctx.fillStyle = '#eac43b'; ctx.fillRect(0, 0, 768, 768);
  ctx.strokeStyle = '#292722'; ctx.lineWidth = 13;
  ctx.beginPath(); ctx.roundRect(17, 17, 734, 734, 22); ctx.stroke();
  // Counter-rotate the ink so the pedestrian stands upright on the diamond.
  ctx.translate(384, 384); ctx.rotate(Math.PI / 4);
  ctx.fillStyle = ctx.strokeStyle; ctx.beginPath(); ctx.arc(22, -193, 34, 0, Math.PI * 2); ctx.fill();
  ctx.lineJoin = ctx.lineCap = 'round';
  function stroke(width, points) {
    ctx.lineWidth = width; ctx.beginPath(); ctx.moveTo(...points[0]);
    for (const point of points.slice(1)) ctx.lineTo(...point);
    ctx.stroke();
  }
  stroke(70, [[10,-124],[-15,-29]]);
  stroke(31, [[5,-121],[66,-63],[119,-49]]);
  stroke(31, [[3,-126],[-72,-83],[-103,-27]]);
  stroke(42, [[-15,-32],[37,52],[75,142]]);
  stroke(42, [[-16,-32],[-49,62],[-115,134]]);
  ctx.fillRect(-193, 172, 112, 15); ctx.fillRect(-45, 172, 86, 15); ctx.fillRect(80, 172, 99, 15);
  return c;
}

function postSign(g, x, z, yaw, cv, w, h, y = 2.3, angle = 0) {
  const mount = new THREE.Group(), plate = new THREE.Group(), metal = cityMats().galv;
  mount.position.set(x, L.curb, z); mount.rotation.y = yaw; g.add(mount);
  const postHeight = y + h * 0.26;
  cyl(0.024, 0.024, postHeight, metal, mount, 0, postHeight / 2, -0.032, 12);
  plate.position.y = y; plate.rotation.z = angle; mount.add(plate);
  rbox(w, h, 0.009, 0.003, metal, plate);
  const face = new THREE.Mesh(new THREE.PlaneGeometry(w - 0.005, h - 0.005),
    std({ map: tex(cv, 1, 1, true, false), roughness: 0.48, metalness: 0.09 }));
  face.position.z = 0.006; plate.add(face);
  for (const offset of [-0.22, 0.22]) {
    const bolt = cyl(0.007, 0.007, 0.011, metal, mount, 0, y + h * offset, 0.009, 6);
    bolt.rotation.x = Math.PI / 2;
  }
  shadowy(mount);
}
function cone(g, x, z, r, tipped = false, y = 0) {
  const o = std({ color: 0xff5a14, roughness: 0.55 }), w = std({ color: 0xf2f2f2, roughness: 0.4 }), b = new THREE.Group(); b.position.set(x, y, z); g.add(b);
  rbox(0.38, 0.03, 0.38, 0.01, std({ color: 0x1a1a1a, roughness: 0.8 }), b, 0, 0.015, 0);
  cyl(0.03, 0.13, 0.66, o, b, 0, 0.36, 0, 16); cyl(0.07, 0.09, 0.1, w, b, 0, 0.42, 0, 16, true);
  if (tipped) { b.rotation.z = Math.PI / 2 - 0.12; b.position.y = y + 0.15; b.rotation.y = r() * 6; }
  b.rotation.y += r() * 3; shadowy(b);
}
function chair(g, x, z, ry, color = 0xf2f2ee) {
  const m = std({ color, roughness: 0.4 }), b = new THREE.Group(); b.position.set(x, L.curb, z); b.rotation.y = ry; g.add(b);
  rbox(0.46, 0.04, 0.44, 0.02, m, b, 0, 0.42, 0);
  const back = rbox(0.46, 0.42, 0.035, 0.02, m, b, 0, 0.66, -0.24); back.rotation.x = -0.18;
  for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) rod([sx * 0.2, 0.42, sz * 0.18], [sx * 0.24, 0.0, sz * 0.24], 0.018, m, b, 6);
  for (const s of [-1, 1]) rbox(0.04, 0.03, 0.4, 0.01, m, b, s * 0.25, 0.6, 0);
  shadowy(b); return b;
}
function cooler(g, x, z, ry) {
  const b = new THREE.Group(); b.position.set(x, L.curb, z); b.rotation.y = ry; g.add(b);
  rbox(0.62, 0.36, 0.38, 0.04, std({ color: 0x1f6fd6, roughness: 0.4 }), b, 0, 0.18, 0);
  rbox(0.64, 0.08, 0.4, 0.03, std({ color: 0xf2f2f2, roughness: 0.4 }), b, 0, 0.39, 0);
  rbox(0.28, 0.03, 0.05, 0.01, std({ color: 0xdddddd }), b, 0, 0.45, 0); shadowy(b);
}
function crate(g, x, y, z, ry, color) {
  const c = canvas(128, 128), ctx = c.getContext('2d'); ctx.fillStyle = color; ctx.fillRect(0, 0, 128, 128); ctx.clearRect(14, 14, 100, 46); ctx.clearRect(14, 70, 100, 44); for (let x2 = 30; x2 < 120; x2 += 22) ctx.fillRect(x2, 0, 6, 128);
  const m = std({ map: tex(c, 1, 1, true, false), alphaTest: 0.5, side: THREE.DoubleSide, roughness: 0.5 });
  const b = new THREE.Mesh(new THREE.BoxGeometry(0.33, 0.28, 0.33), m); b.position.set(x, y + 0.14, z); b.rotation.y = ry; b.castShadow = b.receiveShadow = true; g.add(b); return b;
}
let tireG = null;
function tireStack(g, x, z, n, r) {
  if (!tireG) tireG = new THREE.TorusGeometry(0.29, 0.1, 10, 24).rotateX(Math.PI / 2);
  const m = std({ color: 0x151515, roughness: 0.85 });
  for (let i = 0; i < n; i++) { const t = new THREE.Mesh(tireG, m); t.scale.y = 1.15; t.position.set(x + (r() - 0.5) * 0.06, L.curb + 0.115 + i * 0.22, z + (r() - 0.5) * 0.06); t.rotation.z = (r() - 0.5) * 0.06; t.castShadow = t.receiveShadow = true; g.add(t); }
}
function cart(g, x, z, ry) {
  const m = std({ color: 0xb9bcbe, metalness: 0.85, roughness: 0.35 }), red = std({ color: 0xc8231b, roughness: 0.5 }), b = new THREE.Group(); b.position.set(x, L.curb, z); b.rotation.y = ry; g.add(b);
  const P = [[-0.45, 0.45, -0.27], [0.45, 0.4, -0.22], [0.45, 0.4, 0.22], [-0.45, 0.45, 0.27]], T = P.map(([px, py, pz]) => [px * 1.08, py + 0.5, pz * 1.1]);
  for (let i = 0; i < 4; i++) { rod(P[i], P[(i + 1) % 4], 0.008, m, b, 4); rod(T[i], T[(i + 1) % 4], 0.01, m, b, 4); rod(P[i], T[i], 0.008, m, b, 4); }
  for (let k = 1; k < 8; k++) { const t = k / 8; for (const [a0, a1] of [[0, 1], [3, 2]]) rod(V(...P[a0]).lerp(V(...P[a1]), t), V(...T[a0]).lerp(V(...T[a1]), t), 0.005, m, b, 3); }
  for (let k = 1; k < 5; k++) { const t = k / 5; rod(V(...P[1]).lerp(V(...P[2]), t), V(...T[1]).lerp(V(...T[2]), t), 0.005, m, b, 3); }
  rod([-0.55, 0.98, -0.3], [-0.55, 0.98, 0.3], 0.018, red, b, 8);
  for (const [px, pz] of [[-0.42, -0.25], [0.42, -0.2], [0.42, 0.2], [-0.42, 0.25]]) { rod([px, 0.4, pz], [px, 0.08, pz], 0.012, m, b, 4); const w = cyl(0.05, 0.05, 0.03, std({ color: 0x222222 }), b, px, 0.05, pz, 10); w.rotation.x = Math.PI / 2; }
  shadowy(b);
}
function aframe(g, x, z, ry) {
  const cv = canvas(256, 384), ctx = cv.getContext('2d'); ctx.fillStyle = '#1d2321'; ctx.fillRect(0, 0, 256, 384); ctx.strokeStyle = '#7a5a36'; ctx.lineWidth = 16; ctx.strokeRect(0, 0, 256, 384);
  ctx.fillStyle = '#f4f1e6'; ctx.textAlign = 'center'; ctx.font = 'bold 44px "Marker Felt", "Chalkduster", cursive'; ctx.fillText('COFFEE', 128, 70);
  ctx.font = 'bold 30px "Marker Felt", "Chalkduster", cursive'; ctx.fillStyle = '#ffd34e'; ctx.fillText('$1.50', 128, 120); ctx.fillStyle = '#f4f1e6'; ctx.fillText('Espresso $2', 128, 170); ctx.fillText('Pastries', 128, 215); ctx.fillStyle = '#ff8fb0'; ctx.fillText('Guava', 128, 255); ctx.fillText('& Cheese', 128, 290); ctx.fillStyle = '#9fe0ff'; ctx.fillText('♥ 305', 128, 345);
  const m = std({ map: tex(cv, 1, 1, true, false), roughness: 0.8 }), w = std({ color: 0x7a5a36, roughness: 0.8 });
  const b = new THREE.Group(); b.position.set(x, L.curb, z); b.rotation.y = ry; g.add(b);
  for (const s of [-1, 1]) { const p = new THREE.Group(); p.position.set(s * 0.22, 0, 0); p.rotation.z = -s * 0.24; b.add(p); const bd = rbox(0.03, 0.95, 0.6, 0.005, w, p, 0, 0.5, 0); const f = new THREE.Mesh(new THREE.PlaneGeometry(0.52, 0.78), m); f.position.set(s * 0.017, 0.52, 0); f.rotation.y = s * Math.PI / 2; p.add(f); }
  shadowy(b);
}
function bicycle(g, x, z, ry, lean) {
  const m = std({ color: 0x1e7fbf, metalness: 0.5, roughness: 0.35 }), blk = std({ color: 0x141414, roughness: 0.6 }), b = new THREE.Group(); b.position.set(x, L.curb, z); b.rotation.set(lean, ry, 0, 'YXZ'); g.add(b);
  for (const wx of [-0.52, 0.52]) { const w = new THREE.Mesh(new THREE.TorusGeometry(0.33, 0.022, 8, 32), blk); w.position.set(wx, 0.35, 0); b.add(w); for (let k = 0; k < 12; k++) { const a = k / 12 * Math.PI * 2; rod([wx, 0.35, 0], [wx + Math.cos(a) * 0.31, 0.35 + Math.sin(a) * 0.31, 0], 0.002, m, b, 3); } }
  const bb = V(0, 0.32, 0), st = V(-0.12, 0.88, 0), hd = V(0.42, 0.9, 0);
  for (const [a, c] of [[V(-0.52, 0.35, 0), bb], [bb, st], [st, hd], [bb, hd], [V(-0.52, 0.35, 0), st], [hd, V(0.52, 0.35, 0)]]) rod(a, c, 0.018, m, b, 6);
  rod(hd, V(0.38, 1.02, 0), 0.016, m, b, 6); rod(V(0.36, 1.03, -0.26), V(0.36, 1.03, 0.26), 0.012, blk, b, 6); rbox(0.24, 0.05, 0.1, 0.02, blk, b, -0.14, 0.93, 0);
  shadowy(b);
}
function dumpster(g, x, z, ry) {
  const m = std({ color: 0x2d5a3c, metalness: 0.4, roughness: 0.6 }), b = new THREE.Group(); b.position.set(x, L.curb, z); b.rotation.y = ry; g.add(b);
  const body = new THREE.Mesh(new THREE.BoxGeometry(1.8, 1.2, 1.4), m); body.position.y = 0.75; b.add(body);
  for (const s of [-1, 1]) { const lid = rbox(0.92, 0.05, 1.46, 0.02, std({ color: 0x1a1a1a, roughness: 0.4 }), b, s * 0.45, 1.38, 0); lid.rotation.x = s > 0 ? -0.1 : 0; }
  for (const s of [-1, 1]) rbox(1.9, 0.12, 0.12, 0.02, m, b, 0, 0.5, s * 0.72);
  const t = TX.tag(888); decalPlane(t, 1.2, 0.45, b, 0, 0.85, 0.705, 0);
  shadowy(b);
}

// ------------------------------------------------------------------ the old paved lot between the bodega and the laundromat
// (where the bike crew plays): sun-bleached asphalt with sealed cracks, faded stall lines, oil and burnout marks
export const LOOP_BOX = { x0: -19.4, x1: -11.8, z0: -19.5, z1: -6.6 };   // the two-lane bike loop's footprint (legs along the street), kept clear of clutter
const inLoop = (x, z, pad = 0) => x > LOOP_BOX.x0 - pad && x < LOOP_BOX.x1 + pad && z > LOOP_BOX.z0 - pad && z < LOOP_BOX.z1 + pad;
function lotDecal(g, x0, x1, z0, z1, r, o = {}) {
  const W = o.W ?? 1024, H = Math.round(W * (z0 - z1) / (x1 - x0)), k = W / (x1 - x0), c = canvas(W, H), ctx = c.getContext('2d');
  ctx.setTransform(k, 0, 0, k, -x0 * k, -z1 * k);   // world metres: x right, z down the canvas
  const blot = (x, z, rr, col, a, sx = 1) => { ctx.save(); ctx.translate(x, z); ctx.scale(sx, 1); const gr = ctx.createRadialGradient(0, 0, 0, 0, 0, rr); gr.addColorStop(0, `rgba(${col},${a})`); gr.addColorStop(0.6, `rgba(${col},${a * 0.55})`); gr.addColorStop(1, `rgba(${col},0)`); ctx.fillStyle = gr; ctx.beginPath(); ctx.arc(0, 0, rr, 0, 7); ctx.fill(); ctx.restore(); };
  // bleached patches and darker re-sealed areas
  for (let i = 0; i < (o.patches ?? 14); i++) blot(x0 + r() * (x1 - x0), z1 + r() * (z0 - z1), 1 + r() * 2.5, r() < 0.5 ? '235,228,214' : '30,28,25', 0.12 + r() * 0.12, 0.6 + r());
  // faded stall lines at the back (wheel stops sit in them)
  ctx.lineCap = 'butt';
  for (let z = -6.0; z >= -19.5; z -= 3) { ctx.strokeStyle = `rgba(236,232,220,${0.22 + r() * 0.2})`; ctx.lineWidth = 0.1; ctx.setLineDash([0.6 + r(), 0.08 + r() * 0.2]); ctx.beginPath(); ctx.moveTo(x0, z); ctx.lineTo(x0 + 5.4, z); ctx.stroke(); }
  ctx.setLineDash([]);
  // crack network: tar-sealed dark lines with a lighter worn edge, mostly running across the lot
  const crack = (x, z, ang, len) => { const pts = [[x, z]]; for (let i = 0; i < len; i++) { ang += (r() - 0.5) * 0.9; x += Math.cos(ang) * 0.35; z += Math.sin(ang) * 0.35; pts.push([x, z]); } for (const [w, col] of [[0.07, 'rgba(225,218,200,0.14)'], [o.crackW ?? 0.05, `rgba(18,16,14,${o.crackA ?? 0.75})`]]) { ctx.strokeStyle = col; ctx.lineWidth = w; ctx.beginPath(); pts.forEach(([a, b], i) => i ? ctx.lineTo(a, b) : ctx.moveTo(a, b)); ctx.stroke(); } return pts; };
  const cracks = [];
  for (let i = 0; i < (o.cracks ?? 16); i++) cracks.push(...crack(x0 + r() * (x1 - x0), z1 + r() * (z0 - z1), r() * 6.28, 8 + (r() * 22 | 0)));
  // oil stains where cars used to park, and under the UTV
  for (let i = 0; i < 9; i++) blot(x0 + 1.5 + r() * 3, -7.5 - (i % 5) * 3 + r(), 0.35 + r() * 0.4, '8,7,6', 0.3 + r() * 0.25, 0.7 + r() * 0.5);
  { const [ox, oz] = o.oil ?? [-15.6, -13.05]; blot(ox, oz, 0.9, '8,7,6', 0.3, 1.4); }
  // burnout donuts around the U-turns and wheelie streaks down the legs
  for (const [cx, cz, rr] of o.donuts ?? [[-15.6, -10.4, 2.25], [-15.6, -10.4, 3.3], [-15.6, -15.7, 2.25], [-15.6, -15.7, 3.3], [-20.6, -11.4, 1.2]]) for (let k = 0; k < 9; k++) { ctx.strokeStyle = `rgba(6,6,6,${(0.08 + r() * 0.1) * (o.marks ?? 1)})`; ctx.lineWidth = 0.13 + r() * 0.07; ctx.beginPath(); ctx.ellipse(cx + (r() - 0.5) * 0.5, cz + (r() - 0.5) * 0.5, rr * (0.85 + r() * 0.3), rr * (0.8 + r() * 0.35), r() * 3, r() * 6, r() * 6 + Math.PI * (0.8 + r())); ctx.stroke(); }
  for (const [x, za, zb] of o.streaks ?? [[-13.35, -15.7, -10.4], [-12.3, -15.7, -10.4], [-17.85, -15.7, -10.4], [-18.9, -15.7, -10.4]]) for (let k = 0; k < 4; k++) { ctx.strokeStyle = `rgba(6,6,6,${(0.1 + r() * 0.12) * (o.marks ?? 1)})`; ctx.lineWidth = 0.1; ctx.beginPath(); const xx = x + (r() - 0.5) * 0.5; ctx.moveTo(xx, za); ctx.bezierCurveTo(xx + (r() - 0.5) * 0.5, za + (zb - za) / 3, xx + (r() - 0.5) * 0.5, za + (zb - za) * 2 / 3, xx + (r() - 0.5) * 0.4, zb); ctx.stroke(); }
  // litter and leaves
  const cols = o.cols ?? ['245,245,240', '200,30,30', '30,80,190', '230,140,40', '90,110,40', '120,80,40'], la = o.litterA ?? [0.5, 0.4];
  for (let i = 0; i < (o.litter ?? 260); i++) { ctx.fillStyle = `rgba(${cols[(r() * cols.length) | 0]},${la[0] + r() * la[1]})`; ctx.save(); ctx.translate(x0 + r() * (x1 - x0), z1 + r() * (z0 - z1)); ctx.rotate(r() * 3); ctx.fillRect(-0.03, -0.03, 0.03 + r() * 0.1, 0.03 + r() * 0.08); ctx.restore(); }
  if (o.mesh === false) return cracks;
  const m = new THREE.Mesh(new THREE.PlaneGeometry(x1 - x0, z0 - z1), std({ map: tex(c, 1, 1, true, false), transparent: true, depthWrite: false, roughness: 0.95, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }));
  m.rotation.x = -Math.PI / 2; m.position.set((x0 + x1) / 2, L.curb + 0.004, (z0 + z1) / 2); m.receiveShadow = true; m.renderOrder = -2; g.add(m);
  return cracks;
}
function lot(g, r) {
  const C = cityMats(), z0 = -6, z1 = -20, x0 = L.side[0];
  const old = lotDecal(g, x0 - 17, x0, z0, z1, r, { mesh: false });   // (the old lot's layout, still drawn into the shared random stream so everything placed after it stays put)
  // the paved lot now: the grill's forecourt, the strip the crew rides and the back lot behind the grill, out to the apron
  const cracks = lotDecal(g, -29.5, LOT.x1, LOT.z0, LOT.z1, rng(4455), { W: 2048, marks: 0.22, patches: 24, cracks: 28, crackW: 0.03, crackA: 0.42, litter: 300, litterA: [0.25, 0.3],
    cols: ['236,232,222', '214,200,170', '150,120,80', '118,96,64', '96,100,60', '60,52,44'], oil: [-13.5, -7.5],   // expansion-joint cracks, faded paper, butts and leaves
    donuts: [[-7.9, -5.35, 4.1], [-7.5, -5.31, 2.1], [-7.9, -17.5, 4.1], [-7.5, -17.5, 2.1], [-13.0, -16.9, 1.2], [-10.0, -12.0, 1.0]],   // U-turn scrubs + two old donuts
    streaks: [[-12.0, -16.8, -6.0], [-9.6, -16.8, -6.2], [-11.0, -15.0, -7.6], [-10.2, -18.6, -9.2]] });                                     // wheelie lines down the legs
  dumpster(g, x0 - 9.5, -18.9, 0.05);
  tireStack(g, x0 - 12.4, -15.2, 3, r); tireStack(g, x0 - 13.1, -14.9, 2, r);   // in the back lot, behind the grill
  for (let i = 0; i < 3; i++) { const p = rbox(1.2, 0.14, 1.0, 0.01, std({ color: 0xa88a5c, roughness: 0.9 }), g, x0 - 11 - i * 0.2, L.curb + 0.07 + i * 0.14, -17.2 + i * 0.05); p.rotation.y = r() * 0.3; p.castShadow = true; }
  for (const z of [-16.5]) tbox(x0 - 15, x0 - 13.2, L.curb, L.curb + 0.14, z, z + 0.2, C.concrete, g);   // wheel stop in the last back stall
  return { old, cracks };
}

function landscapedParkingBay(parent) {
  const bay = PARKING_BAY, M = cityMats(), r = rng(974), depth = bay.near - bay.far;
  const surface = new THREE.PlaneGeometry(bay.lip - bay.back, depth, 20, 1);
  surface.rotateX(-Math.PI / 2); surface.translate((bay.lip + bay.back) / 2, 0, (bay.near + bay.far) / 2);
  const pos = surface.attributes.position, uv = surface.attributes.uv;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), slope = clamp((bay.lip - x) / 0.72, 0, 1);
    pos.setY(i, 0.004 + (bay.padY - 0.004) * slope); uv.setXY(i, x, -pos.getZ(i));
  }
  surface.computeVertexNormals();
  const drive = new THREE.Mesh(surface, M.pad); drive.receiveShadow = true; parent.add(drive);

  const cx = -7.18, cz = -26.85, hw = 1.42, hl = 2.65, radius = 0.71, top = 0.232;
  const contour = inset => {
    const a = hw - inset, b = hl - inset, c = radius - inset, s = new THREE.Shape();
    s.moveTo(-a + c, -b); s.lineTo(a - c, -b); s.quadraticCurveTo(a, -b, a, -b + c);
    s.lineTo(a, b - c); s.quadraticCurveTo(a, b, a - c, b); s.lineTo(-a + c, b);
    s.quadraticCurveTo(-a, b, -a, b - c); s.lineTo(-a, -b + c); s.quadraticCurveTo(-a, -b, -a + c, -b); return s;
  };
  const bed = new THREE.Group(); bed.position.set(cx, 0, cz); parent.add(bed);
  const inner = contour(0.118), border = contour(0); border.holes.push(inner);
  const kerb = new THREE.ExtrudeGeometry(border, { depth: top - 0.023, bevelThickness: 0.013, bevelSize: 0.014, bevelSegments: 2, curveSegments: 10 });
  kerb.rotateX(-Math.PI / 2); const rim = new THREE.Mesh(kerb, M.curb); rim.position.y = 0.009; rim.castShadow = rim.receiveShadow = true; bed.add(rim);

  const S = 256, turf = canvas(S, S), ctx = turf.getContext('2d'), stamp = ctx.createImageData(S, S), patch = fbm(S, 5, 5, 541);
  for (let i = 0; i < S * S; i++) {
    const mottling = (patch[i] - 0.5) * 1.5 + (r() - 0.5) * 0.53;
    stamp.data.set([86 + 62 * mottling, 104 + 51 * mottling, 36 + 28 * mottling, 255], i * 4);
  }
  ctx.putImageData(stamp, 0, 0);
  const mound = (x, z) => 0.19 * (1 - Math.min(1, Math.max(Math.abs(x) / (hw - 0.118), Math.abs(z) / (hl - 0.118))) ** 2) ** 2;
  const edge = inner.getPoints(12), sp = [], st = [], ix = [];
  for (const f of [0.001, 0.25, 0.5, 0.73, 0.89, 1]) {
    const start = sp.length / 3;
    for (let i = 0; i < edge.length; i++) {
      const x = edge[i].x * f, z = -edge[i].y * f;
      sp.push(x, mound(x, z), z); st.push(x, -z);
      if (start) { const a = start - edge.length + i, b = start - edge.length + (i + 1) % edge.length; ix.push(a, a + edge.length, b, b, a + edge.length, b + edge.length); }
    }
  }
  const sod = new THREE.BufferGeometry(); sod.setAttribute('position', new THREE.Float32BufferAttribute(sp, 3)); sod.setAttribute('uv', new THREE.Float32BufferAttribute(st, 2)); sod.setIndex(ix); sod.computeVertexNormals();
  const lawn = new THREE.Mesh(sod, std({ map: tex(turf, 0.68, 0.68), roughness: 0.97 })); lawn.position.y = top - 0.014; lawn.receiveShadow = true; bed.add(lawn);
  const blades = [], colors = [], green = new THREE.Color();
  for (let i = 0; i < 2500; i++) {
    const x = (r() * 2 - 1) * (hw - 0.115), z = (r() * 2 - 1) * (hl - 0.115);
    if (Math.hypot(Math.max(0, Math.abs(x) - hw + radius), Math.max(0, Math.abs(z) - hl + radius)) > radius - 0.125) continue;
    const w = 0.006 + r() * 0.005, h = 0.02 + r() * 0.037, drift = (r() - 0.4) * 0.035;
    const y = mound(x, z);
    blades.push(x - w, y, z, x + w, y, z + w, x + drift, y + h, z - w * 0.9);
    green.set(r() > 0.14 ? 0x738632 : 0x9a9250).multiplyScalar(0.68 + r() * 0.42);
    for (const light of [0.66, 0.83, 1.09]) colors.push(green.r * light, green.g * light, green.b * light);
  }
  const grass = new THREE.BufferGeometry(); grass.setAttribute('position', new THREE.Float32BufferAttribute(blades, 3)); grass.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3)); grass.computeVertexNormals();
  const tips = new THREE.Mesh(grass, std({ vertexColors: true, roughness: 0.98, side: THREE.DoubleSide })); tips.position.y = lawn.position.y; tips.receiveShadow = true; bed.add(tips);
}

// A broadleaf canopy rises over the rear alley behind the painted shop. Branch
// forks carry discrete terminal sprays so that little pockets of sky remain.
function alleyTree(parent) {
  const root = new THREE.Group(); root.position.set(-29.3, 0, -40.5); parent.add(root);
  const random = rng(7881), wood = std({ color: 0x5d5647, roughness: 0.94 });
  const fork = V(0.34, 7.4, -0.14);
  rod(V(0, 0, 0), fork, 0.30, wood, root, 10, 0.23);
  const positions = [], colors = [], indices = [], color = new THREE.Color();
  for (let stem = 0; stem < 12; stem++) {
    const az = stem * 2.39996 + random() * 0.42;
    const run = 0.9 + random() * 1.9;
    const limb = V(Math.cos(az) * run, 9 + random() * 2.1, Math.sin(az) * run * 0.82);
    rod(fork, limb, 0.14, wood, root, 7, 0.064);
    for (let tip = 0; tip < 10; tip++) {
      const a = az + (random() - 0.5) * 2.35, span = 0.42 + random() * 1.8;
      const end = limb.clone().add(V(Math.cos(a) * span, 0.62 + random() * 1.35, Math.sin(a) * span));
      rod(limb, end, 0.035, wood, root, 5, 0.008);
      for (let leaf = 0; leaf < 76; leaf++) {
        const theta = random() * Math.PI * 2, vertical = 2 * random() - 1;
        const radial = (0.32 + 0.78 * Math.cbrt(random())) * Math.sqrt(1 - vertical * vertical);
        const p = end.clone().add(V(Math.cos(theta) * radial, vertical * 0.60, Math.sin(theta) * radial));
        const ang = random() * 6.283, len = 0.149 + random() * 0.159, w = len * (0.19 + 0.14 * random());
        const tangent = V(Math.cos(ang) * len, (random() - 0.34) * len, Math.sin(ang) * len), side = V(-Math.sin(ang) * w, 0, Math.cos(ang) * w);
        const offset = positions.length / 3, mid = p.clone().addScaledVector(tangent, 0.49);
        color.set(random() < 0.53 ? 0x566040 : random() < 0.65 ? 0x49563b : 0x79774e).multiplyScalar(0.52 + 0.58 * random());
        for (const [v, l] of [[p, 0.73], [mid.clone().add(side), 1], [mid.clone().sub(side), 0.87], [p.clone().add(tangent), 1.08]]) {
          positions.push(v.x, v.y, v.z); colors.push(color.r * l, color.g * l, color.b * l);
        }
        indices.push(offset, offset + 1, offset + 2, offset + 2, offset + 1, offset + 3);
      }
    }
  }
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3)); geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3)); geo.setIndex(indices); geo.computeVertexNormals();
  const leaves = new THREE.Mesh(geo, new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide })); leaves.castShadow = leaves.receiveShadow = true; root.add(leaves);
  return root;
}

export function buildProps(root) {
  const g = new THREE.Group(); root.add(g); const r = rng(4321), crowns = [];
  // This median palm is trimmed on the deck side. Its western feathers extend
  // over the lane and cast a moving shadow across the foreground pavement.
  const mulch = canvas(256, 256), soil = mulch.getContext('2d'), chips = rng(378);
  soil.fillStyle = '#483933'; soil.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 3800; i++) {
    const x = chips() * 256, y = chips() * 256, angle = chips() * Math.PI * 2, length = 0.7 + chips() * 3.2;
    soil.strokeStyle = ['#5c4537', '#765b48', '#392e29', '#4c3c31'][Math.floor(chips() * 4)];
    soil.lineWidth = 0.45 + chips() * 1.5; soil.beginPath(); soil.moveTo(x, y);
    soil.lineTo(x + Math.cos(angle) * length, y + Math.sin(angle) * length); soil.stroke();
  }
  tbox(6.24, 7.64, 0.012, L.curb - 0.023, 1.67, 3.53,
    std({ map: tex(mulch, 1, 1), roughness: 1 }), g, false);
  landscapedParkingBay(g);
  const alleyCanopy = alleyTree(g);
  const marketTree = alleyCanopy.clone();
  marketTree.position.set(-11.56, 0, -61.7); marketTree.rotation.y = 1.41;
  marketTree.scale.set(0.61, 0.63, 0.58); g.add(marketTree);
  const { old: oldCracks, cracks } = lot(g, r);
  // palms: lot, sidewalk wells, behind the buildings (skyline silhouettes), far down the street
  const P = [
    [6.94, 2.6, { lean: 0.45, leanDir: -2.89, h: 9.38, fronds: 24, size: 1.12, prunedEast: true, skirt: 4, thick: 1.17, seed: 1083 }],
    [-15.1, -10.5, { lean: 0.86, leanDir: -2.34, h: 7.89, fronds: 27, dateRadius: 3.12, thick: 1.12, seed: 31 }],
    [-15.26, -8.42, { lean: 0.54, leanDir: -2.18, h: 6.13, fronds: 38, dateRadius: 2.82, thick: 1.06, seed: 32 }],
    [-30.8, -7.6, { lean: 2.4, leanDir: 0.4, h: 8.1, seed: 1 }], [-23.4, -16.3, { lean: 1.2, leanDir: 0.9, h: 7.5, seed: 2 }], [-31.2, -12.8, { kind: 'royal', h: 8.4, seed: 3 }],
    [-11.4, -38.1, { lean: 0.57, leanDir: 0.24, h: 5.66, dateRadius: 1.98, fronds: 38, thick: 1.05, seed: 4 }], [-11.2, -79.5, { lean: 1.6, leanDir: 0.3, h: 10.5, seed: 5 }],
    [-34, 20, { kind: 'royal', h: 17, seed: 6 }], [-31, -2.6, { kind: 'royal', h: 11, seed: 7 }], [-38, -30, { kind: 'royal', h: 8.2, seed: 8 }], [-29, -55, { lean: 2, h: 9.6, seed: 9 }],
    [-36, -70, { kind: 'royal', h: 17.5, seed: 10 }], [-44, -100, { kind: 'royal', h: 19, seed: 11 }], [-33, -130, { lean: 1.5, h: 14, seed: 12 }],
    [30.5, 12, { lean: 1.6, leanDir: Math.PI + 0.3, h: 14, seed: 13 }], [33, -18, { kind: 'royal', h: 18, seed: 14 }], [31, -46, { lean: 2.2, leanDir: Math.PI, h: 15, seed: 15 }], [38, -75, { kind: 'royal', h: 20, seed: 16 }],
    [-11.3, -150, { lean: 0.8, h: 10, seed: 17 }], [-11.3, -190, { kind: 'royal', h: 14, seed: 18 }], [-11.3, -232, { lean: 1.2, h: 11, seed: 19 }], [-11.3, -280, { kind: 'royal', h: 15, seed: 20 }],
  ];
  for (const [x, z, o] of P) crowns.push(palm(g, x, z, o));
  // tree wells for the sidewalk palms
  for (const [x, z] of [[-11.4, -38.1], [-11.56, -61.7], [-11.2, -79.5], [-11.3, -150], [-11.3, -190], [-11.3, -232]]) tbox(x - 0.6, x + 0.6, L.curb - 0.01, L.curb + 0.02, z - 0.6, z + 0.6, std({ color: 0x4a3c2c, roughness: 1 }), g, false);
  { const [px, pz] = [-15.1, -10.5], s = 0.8, t = 0.12, cm = cityMats().curb;   // the lot palm's curbed planter
    tbox(px - s, px + s, L.curb - 0.01, L.curb + 0.05, pz - s, pz + s, std({ color: 0x4a3c2c, roughness: 1 }), g, false);
    for (const [a, b, c, d] of [[-s, s, -s, -s + t], [-s, s, s - t, s], [-s, -s + t, -s + t, s - t], [s - t, s, -s + t, s - t]]) tbox(px + a, px + b, L.curb, L.curb + 0.16, pz + c, pz + d, cm, g); }
  // grass + weeds
  const gp = [];
  // (the random stream is consumed exactly as before the lot was repaved, so the street's other weeds stay where they were)
  for (let i = 0; i < 900; i++) { const x = L.side[0] - 0.5 - r() * 16, z = -6.3 - r() * 13.4; if (!inLoop(x, z, 0.3) || r() < 0.04) { const s = (inLoop(x, z) ? 0.45 : 0.8) + r() * 0.8; if (z < -13.8 && x < -13.6) gp.push({ x, z, s }); } }   // only the back lot: the front is driven on
  for (let i = 0; i < oldCracks.length; i += 2) { const [x, z] = oldCracks[i]; if (!inLoop(x, z) || r() < 0.3) { r(); r(); r(); } }
  { const rw = rng(4466); for (let i = 0; i < cracks.length; i += 2) { const [x, z] = cracks[i], q = rw();   // weeds in the cracks, off the crew's lanes and the UTV
    if (q < 0.6 && !(x < LOT.x0 && z > -13.5) && !(x < L.side[0] && z < -20) && !(x > -12.2 && z > -22.4 && z < -0.4) && Math.hypot(x + 13.5, z + 7.5) > 2.3) gp.push({ x: x + (rw() - 0.5) * 0.1, z: z + (rw() - 0.5) * 0.1, s: 0.35 + rw() * 0.4 }); } }
  for (let i = 0; i < 260; i++) { const z = 30 - r() * 230, x = L.side[0] + 0.12 + r() * 0.15, s = 0.5 + r() * 0.4;                        // building base cracks
    if (z > LOT.z0 || z < -20) gp.push({ x, z, s }); else if (z > -13.5 && z < -1.6) gp.push({ x: x + LOT.x0 - L.side[0], z, s }); }   // (along the grill's set-back wall)
  for (let i = 0; i < 120; i++) { const z = 30 - r() * 300; gp.push({ x: r() < 0.5 ? L.median[0] + 0.15 + r() * 0.3 : L.median[1] - 0.15 - r() * 0.3, z, s: 0.45 + r() * 0.4 }); } // median edges
  for (let i = 0; i < 200; i++) { const b = BENTS[(r() * Math.min(10, BENTS.length)) | 0], a = r() * 6.28; const d = BR + 0.12 + r() * 0.4; gp.push({ x: 8.5 + Math.cos(a) * d, z: b + Math.sin(a) * d, s: 0.5 + r() * 0.6 }); }
  for (let i = 0; i < 160; i++) { const b = GUIDE[(r() * 6) | 0], a = r() * 6.28; const d = GR + 0.12 + r() * 0.3, sz = 0.5 + r() * 0.5; if (b !== GUIDE[0]) gp.push({ x: GX + Math.cos(a) * d, z: b + Math.sin(a) * d, s: sz }); }   // (the hero view's V pillar base stays clean)
  for (let i = 0; i < 140; i++) { const x = L.side[1] - 0.25 - r() * 0.2, z = 30 - r() * 120, sz = 0.45 + r() * 0.3; if (z > 12 || z < -22) gp.push({ x, z, s: sz }); }   // curb joint weeds (not where the crew hops the curb, nor along the hangout's clean curb)
  scatter(g, gp, 'grass');
  const sp = [];
  for (let i = 0; i < 26; i++) { const x = L.side[0] - 1 - r() * 15, z = -6.6 - r() * 12.8; if (!inLoop(x, z, 0.8) && !(x > -18 && z > -10)) { const s = 0.7 + r() * 0.9; if (z < -13.9) sp.push({ x, z, s }); } }   // (back lot only)
  for (let i = 0; i < 12; i++) { const x = -21 - r() * 5, z = -12 + r() * 4; if (!inLoop(x, z, 0.8)) r(); }   // (these grew where the grill's back rooms are now)
  scatter(g, sp, 'shrub'); scatter(g, sp.map(p => ({ x: p.x + 0.6, z: p.z + 0.4, s: p.s * 0.8 })), 'shrub2');
  // street furniture
  // Oxidized reverse of the diamond sign beyond the near column. The blank
  // aluminum back picks up warm street bounce; its traffic face points away.
  {
    const post = new THREE.Group(); post.position.set(-14.1, 0, -3.46); post.rotation.y = 0.37; g.add(post);
    const rail = cityMats().galv;
    tbox(-0.038, 0.038, L.curb, 4.44, -0.04, 0.04, rail, post);
    const skin = canvas(256, 256), c = skin.getContext('2d'), noise = rng(213);
    c.fillStyle = '#b9b8a9'; c.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 2200; i++) {
      c.fillStyle = noise() > 0.5 ? 'rgba(69,75,68,.13)' : 'rgba(239,232,203,.22)';
      c.beginPath(); c.ellipse(noise() * 256, noise() * 256, 0.55 + noise() * 2.6, 0.5 + noise() * 2.2, noise() * Math.PI, 0, Math.PI * 2); c.fill();
    }
    const reverse = std({ map: tex(skin, 1, 1, true, false), roughness: 0.73, metalness: 0.35 });
    const panel = rbox(1.34, 1.34, 0.035, 0.012, reverse, post, 0, 3.94, 0.065); panel.rotation.z = Math.PI / 4; panel.castShadow = panel.receiveShadow = true;
    for (const offset of [-0.48, 0.48]) { const nut = cyl(0.018, 0.018, 0.021, rail, post, 0, 3.94 + offset, 0.089, 6); nut.rotation.x = Math.PI / 2; }
    const yellow = std({ color: 0xc29938, roughness: 0.63 });
    const front = new THREE.Mesh(new THREE.PlaneGeometry(1.31, 1.31), yellow); front.rotation.set(0, Math.PI, Math.PI / 4); front.position.set(0, 3.94, 0.044); post.add(front);
  }
  hydrant(g, -6.55, 15.6);
  bin(g, -11.9, 7.2, Math.PI / 2, 0x2f5a3a); bin(g, -11.9, 6.3, Math.PI / 2, 0x1d4f91, 0.6); bags(g, -11.7, 5.0, 4, r);
  bin(g, -11.9, -34.4, Math.PI / 2 + 0.2, 0x2f5a3a); bags(g, -11.6, -35.6, 3, r);
  newsBoxes(g, -8.6, -45.5, 0); busStop(g, -8.4, -40);
  cabinet(g, -12.05, 3.3, Math.PI / 2);   // against the wall behind the V pillar: out of the hero view's line to the UTV and clear of the crew's loop
  postSign(g, -6.3, 17.5, Math.PI / 2, signCanvas([['NO', 0.2, '#c8231b', 0.15], ['PARKING', 0.2, '#c8231b', 0.36], ['ANY TIME', 0.16, '#c8231b', 0.56], ['TOW-AWAY ZONE', 0.11, '#111', 0.8]], { w: 256, h: 384, bg: '#f6f6f0', border: '#c8231b', seed: 8, wear: 0.6 }), 0.32, 0.48);
  postSign(g, -6.3, -46.2, Math.PI / 2, signCanvas([['SPEED', 0.17, '#111', 0.18], ['LIMIT', 0.17, '#111', 0.38], ['30', 0.42, '#111', 0.72]], { w: 256, h: 320, bg: '#f6f6f0', border: '#111', seed: 9, wear: 0.5 }), 0.46, 0.58);
  postSign(g, -6.25, 9.0, 0.42, crossingSymbol(), 0.64, 0.64, 2.6, Math.PI / 4);
  // the curb hangout by the V pillar: chairs, cooler, crates, cart, a-frame, bike
  chair(g, -7.9, 7.4, 1.1); chair(g, -9.7, 6.9, 1.5, 0xe6e2d4); cooler(g, -8.6, 8.4, 0.4);
  crate(g, -7.1, L.curb, 8.95, 0.3, '#1d4fbf'); crate(g, -7.1, L.curb + 0.28, 8.95, 0.5, '#c8231b');
  cart(g, -11.65, 0.3, 1.2); aframe(g, -10.9, 1.9, Math.PI / 2 + 0.3);   // (the sidewalk north of here is the bike crew's lane)
  bicycle(g, -6.75, -42.6, 0.15, -0.22);
  // cones near the bike crew + one knocked over in the road
  cone(g, 2.8, -18.5, r); cone(g, 2.7, -24.2, r); cone(g, 3.1, -21.3, r, true); cone(g, -16.6, -17.4, r, false, L.curb); cone(g, -21.0, -15.4, r, true, L.curb);
  // tire shop stacks on the right side
  for (let i = 0; i < 6; i++) tireStack(g, 25.4, 30 - i * 0.9 - (i > 2 ? 2 : 0), 3 + (r() * 4 | 0), r);
  return { group: g, crowns };
}
