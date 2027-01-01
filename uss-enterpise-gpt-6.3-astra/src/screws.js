import { wornEnamel } from './paint.js';
import * as T from 'three';
import { Batch, V, poly, mesh, mix, clamp } from './kit.js';
import { dimensions } from './plan.js';

// The shipyard specified 22 ft and five blades. The shaft offsets are
// estimated from the side profile and the 1985 Hunters Point photos.
export const screwRadius = 11 * 0.3048,
  bladeCount = 5,
  advance = 6.56;
const tau = Math.PI * 2,
  sin = Math.sin,
  cos = Math.cos;
export const shaftCenters = (year) =>
  [1, -1].flatMap((side) =>
    [true, false].map((inner) => ({
      inner,
      side,
      x: side * (inner ? 5.37 : 13.72),
      y: -dimensions(year).draft + 3.58,
      z: inner ? 141.52 : 118.55,
    })),
  );

function surface(n, m, point, wrap = true) {
  const p = [],
    idx = [];
  for (let i = 0; i <= n; i++) {
    for (let j = 0; j < m; j++) p.push(point(i / n, j / (wrap ? m : m - 1)));
    if (!i) continue;
    for (let j = 0; j < m - (wrap ? 0 : 1); j++) {
      const a = i * m + j,
        b = i * m + ((j + 1) % m);
      idx.push(a - m, b - m, b, a - m, b, a);
    }
  }
  return poly(p, idx);
}
function turning(profile, steps = 128) {
  return surface(profile.length - 1, steps, (t, v) => {
    const [z, r] = profile[Math.round(t * (profile.length - 1))];
    return [r * cos(v * tau), r * sin(v * tau), z];
  });
}
function blade(side) {
  // Sections wrap helically around the shaft. Both faces share an
  // elliptical leading edge, a fine trailing edge and the same tip.
  return surface(124, 112, (t, v) => {
    const u = sin(t * Math.PI * 0.5),
      r = mix(0.475, screwRadius, u);
    const chord = (1.05 + 2.07 * u + 1.85 * u * u) * Math.sqrt(1 - u ** 2);
    const cam = cos(tau * v);
    const bladeCenter = 0.105 * sin(u * Math.PI) - 0.197 * u * u;
    const pitch = Math.atan2(7.23, tau * r);
    const thick = (0.214 * (1 - u) ** 1.68 + 0.016) * (1 - 0.61 * cam) * sin(tau * v) * Math.sqrt(1 - u ** 12);
    const bend = chord * 0.033 * (1 - cam * cam) + thick;
    const offset = 0.5 * chord * cam;
    const theta = side * (bladeCenter + (cos(pitch) * offset + sin(pitch) * bend) / r);
    // A point further along the direction of rotation leads into the
    // water. Its face is upstream, so positive thrust sends water aft.
    const z = 0.26 * u ** 2 - sin(pitch) * offset + cos(pitch) * bend;
    return [r * cos(theta), r * sin(theta), z];
  });
}
function bronzeMaterial() {
  const mat = new T.MeshStandardMaterial({
    color: 0xba8053,
    metalness: 0.82,
    roughness: 0.288,
    side: T.DoubleSide,
  });
  // Draw finish marks in the casting's coordinates, so that the grain
  // travels around with each blade. Filter subpixel lines at a distance.
  mat.onBeforeCompile = (shader) => {
    shader.vertexShader =
      'varying vec3 bronze;\n' +
      shader.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nbronze=position;');
    shader.fragmentShader =
      'varying vec3 bronze;\n' +
      shader.fragmentShader
        .replace(
          '#include <color_fragment>',
          `
      #include <color_fragment>
      float a=atan(bronze.y,bronze.x), r=length(bronze.xy);
      float comb=a+.065*sin(r*2.1)+bronze.z*.28+.007*sin(7.*a+3.*r);
      float polish=sin(comb*431.+3.*sin(comb*72.))*.55+sin(comb*977.+sin(comb*181.))*.26+sin(comb*116.)*.18;
      float pale=sin(51.*comb+1.2*r)+cos(18.*comb-.6*r);
      float density=fwidth(r)+fwidth(bronze.z);
      polish*=1.-smoothstep(.002,.037,density);
      pale*=1.-smoothstep(.02,.17,density);
      float patina=sin(4.5*r+2.*a)*sin(6.2*bronze.z-13.*a);
      diffuseColor.rgb*=vec3(1.-.136*patina,1.,1.+.21*patina)*(.87+.138*pale+.36*polish);
      diffuseColor.rgb+=smoothstep(3.2,3.357,r)*vec3(.099,.068,.046);
    `,
        )
        .replace(
          '#include <roughnessmap_fragment>',
          `
      #include <roughnessmap_fragment>
      roughnessFactor=clamp(.222+.076*polish+.058*pale+.18*(1.-smoothstep(.61,1.66,r)),.121,.56);
    `,
        );
  };
  return mat;
}
function add(group, geometry, material, name, x = 0, y = 0, z = 0) {
  const obj = mesh(geometry, material, x, y, z);
  obj.name = name;
  obj.castShadow = obj.receiveShadow = true;
  group.add(obj);
  return obj;
}
function hub(group, geom, mat, dark) {
  const cap = add(group, geom, mat, 'Tapered propeller boss');
  const ring = new Batch();
  for (let i = 0; i < 16; i++) {
    const a = (tau * i) / 16;
    const x = 0.417 * cos(a),
      y = 0.417 * sin(a);
    ring.cyl(0x664f33, x, y, 0.909, 0.031, 0.011, Math.PI / 2);
    ring.cyl(0xb39060, x, y, 0.916, 0.022, 0.012, Math.PI / 2);
  }
  ring.finish(cap, { metalness: 0.74, roughness: 0.4 });
  const seam = turning([
    [0.898, 0.46],
    [0.908, 0.46],
  ]);
  add(group, seam, dark, 'Cap joint');
}
// One closed, symmetric foil from the rounded nose to the thin tail.
// Fractional chord length is cosine-spaced to resolve the nose radius.
function foil(point, count = 24) {
  const res = 96;
  const g = surface(count, res, (k, v) => {
    const f = 0.5 - 0.5 * cos(tau * v);
    const thickness = 0.2969 * Math.sqrt(f) - 0.126 * f - 0.3516 * f ** 2 + 0.2843 * f ** 3 - 0.1036 * f ** 4;
    return point(k, f, 5 * Math.sign(sin(tau * v)) * thickness);
  });
  const index = Array.from(g.index.array);
  for (let i = 1; i < res - 1; i++) {
    const a = res * count;
    index.push(0, i + 1, i, a, a + i, a + i + 1);
  }
  g.setIndex(index);
  return g;
}
function rudder(group, b, shaft, red) {
  const { x, y, z, inner, side } = shaft;
  const root = inner ? -2.842 : -2.574,
    tail = y - 1.9;
  const yaw = new T.Group();
  yaw.position.set(x - side * 0.12, root, z + (inner ? 6.4 : 6.01));
  group.add(yaw);
  const leaf = foil((k, t, w) => {
    const chord = 5.63 - 1.61 * k;
    const inset = 0.041 * (1 - Math.abs(2 * t - 1));
    return [w * chord * 0.183, (tail - root) * k - inset * (1 - k), chord * (t - 0.276) + 0.441 * k];
  }, 48);
  add(yaw, leaf, red, 'Balanced rudder');
  const X = yaw.position.x,
    Z = yaw.position.z;
  b.cyl(0x3f3430, X, root + 0.57, Z, 0.438, 1.65);
  b.cyl(0x714334, X, root + 0.16, Z, 0.585, 0.174);
  b.cyl(0x272b2c, X, root + 0.061, Z, 0.453, 0.057);
  b.cyl(0x924433, X, root + 0.018, Z, 0.472, 0.042);
  const edge = new Batch();
  for (const dir of [-1, 1]) {
    for (const k of [0.22, 0.74]) {
      const chord = 5.63 - 1.61 * k;
      const z = 0.441 * k + 0.026 * chord,
        dx = 0.09151 * chord;
      edge.box(0x938574, dir * dx, (tail - root) * k, z, 0.042, 0.133, 0.43, 0, 0, -dir * 0.027);
      for (const d of [-1, 1])
        edge.rod(
          0x554638,
          0.018,
          [dir * dx, (tail - root) * k, z + d * 0.155],
          [dir * (dx + 0.024), (tail - root) * k, z + d * 0.155],
          true,
        );
    }
  }
  edge.finish(yaw);
  return yaw;
}
function bearing(group, b, shaft, d, duplex, red, black) {
  const { x, y, z, inner, side } = shaft;
  const zz = z - d;
  add(
    group,
    turning([
      [-1.43, 0.276],
      [-1.36, 0.392],
      [-1.23, 0.447],
      [-1, 0.493],
      [0.88, 0.493],
      [1.04, 0.464],
      [1.12, 0.38],
      [1.14, 0.27],
    ]),
    red,
    'Shaft bearing',
    x,
    y,
    zz,
  );
  b.rod(0x413028, 0.402, [x, y, zz + 1.094], [x, y, zz + 1.17], true);
  b.rod(0x9c7060, 0.423, [x, y, zz + 1.155], [x, y, zz + 1.19], true);
  for (const dir of duplex ? [1, -1] : [-1]) {
    const span = inner ? dir * 2.18 : dir > 0 ? 1.67 : -2.91;
    const strut = foil((k, u, r) => {
      const a = 1.76 - 0.59 * k;
      return [x + side * span * k + r * 0.274 * a, mix(y + 0.12, -1.48, k), zz - 0.38 * k + (u - 0.51) * a];
    });
    add(group, strut, red, 'Bearing strut');
  }
}
function shaftDetails(group, b, shaft, red, black) {
  const { x, y, z, inner } = shaft;
  const stop = inner ? 29 : 65;
  add(
    group,
    turning([
      [-stop, 0.293],
      [-4, 0.293],
      [-3.6, 0.292],
      [-1.07, 0.292],
      [-0.96, 0.345],
      [-0.863, 0.35],
    ]),
    black,
    'Shaft',
    x,
    y,
    z,
  );
  for (const d of [1.21, 1.77, 6.55, 10.72, 15.3, 19.4]) {
    b.rod(0x574b40, 0.306, [x, y, z - d - 0.035], [x, y, z - d + 0.035], true);
    b.rod(0x333737, 0.313, [x, y, z - d - 0.04], [x, y, z - d - 0.014], true);
  }
  bearing(group, b, shaft, 2.778, true, red, black);
  if (!inner) bearing(group, b, shaft, 20.88, false, red, black);
  const d = inner ? 21.6 : 47.2;
  add(
    group,
    turning([
      [-12, 0.82],
      [-3, 0.585],
      [-0.85, 0.462],
      [-0.08, 0.454],
      [0.024, 0.391],
      [0.047, 0.317],
    ]),
    red,
    'Shaft bossing',
    x,
    y,
    z - d,
  );
}

function bilge(group, frames, mat) {
  // Long, low fins running along the turn of the bilge, tapered at both ends.
  const rows = frames.filter((r) => r.at(-1)[2] >= -30 && r.at(-1)[2] <= 48);
  for (const hand of [-1, 1]) {
    const g = surface(rows.length - 1, 8, (s, v) => {
      const row = rows[Math.round(s * (rows.length - 1))],
        [x, y, z] = row[36];
      const f = clamp(Math.min(s, 1 - s) * 11);
      const h = 0.87 * f * (0.5 - 0.5 * cos(tau * v)) - 0.038;
      return [hand * (x + 0.725 * h + 0.024 * sin(tau * v)), y - 0.689 * h + 0.025 * sin(tau * v), z];
    });
    add(group, g, mat, 'Bilge keel');
  }
}

export function runningGear(year, frames) {
  const group = new T.Group(),
    fittings = new Batch();
  group.name = 'Rudders and shafting';
  const shafts = shaftCenters(year);
  const blades = [blade(1), blade(-1)];
  const bronze = bronzeMaterial();
  const red = new T.MeshStandardMaterial({
    color: year === 1963 ? 0x86382d : 0x773629,
    roughness: 0.65,
    metalness: 0.28,
    side: T.DoubleSide,
  });
  const black = new T.MeshStandardMaterial({
    color: 0x3c4040,
    metalness: 0.68,
    roughness: 0.43,
    side: T.DoubleSide,
  });
  const boss = turning([
    [-0.927, 0.26],
    [-0.91, 0.471],
    [-0.8, 0.52],
    [-0.56, 0.591],
    [-0.27, 0.616],
    [0, 0.633],
    [0.255, 0.621],
    [0.512, 0.58],
    [0.718, 0.529],
    [0.891, 0.461],
    [0.897, 0.41],
    [0.904, 0.409],
    [0.917, 0.404],
    [0.934, 0.39],
    [0.993, 0.37],
    [1.074, 0.315],
    [1.128, 0.237],
    [1.16, 0.149],
    [1.18, 0.073],
    [1.188, 0.001],
  ]);
  wornEnamel(red);
  wornEnamel(black);
  const screws = [],
    rudders = [];
  for (const shaft of shafts) {
    const { x, y, z, side, inner } = shaft;
    shaftDetails(group, fittings, shaft, red, black);
    rudders.push(rudder(group, fittings, shaft, red));
    const casting = new T.Group();
    casting.name = (inner ? 'Inboard ' : 'Outboard ') + (side > 0 ? 'starboard' : 'port') + ' screw';
    casting.position.set(x, y, z);
    group.add(casting);
    for (let i = 0; i < bladeCount; i++) {
      const leaf = add(casting, blades[side > 0 ? 1 : 0], bronze, 'Propeller blade');
      leaf.rotation.z = (i * tau) / bladeCount;
    }
    hub(casting, boss, bronze, black);
    screws.push(casting);
  }
  bilge(group, frames, red);
  fittings.finish(group, { roughness: 0.56, metalness: 0.32 });
  function update(distance, angle = 0) {
    for (const [i, casting] of screws.entries()) {
      const { side, inner } = shafts[i];
      casting.rotation.z = -side * (tau * ((distance / advance) % 1) + (inner ? 0.274 : -0.15));
      rudders[i].rotation.y = angle;
    }
  }
  update(0);
  return { group, screws, rudders, shafts, update };
}
