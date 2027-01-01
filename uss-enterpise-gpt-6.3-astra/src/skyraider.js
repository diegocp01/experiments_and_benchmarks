// Douglas AD-6 / A-1H, Carrier Air Group Six. Coordinates in level
// attitude. The parked three-point attitude is applied at the end.
// US Navy Standard Aircraft Characteristics, sheet 2, 1 July 1967.
import * as T from 'three';
import { rollingStock } from './running-gear.js';
import { stencil } from './stencils.js';
const { PI, sin, cos, sqrt } = Math,
  tau = PI * 2,
  sides = [-1, 1];
const ft = 0.3048,
  track = (13.9 * ft) / 2,
  tip = 25 * ft,
  mainR = 16 * 0.0254,
  tailR = 4.25 * 0.0254;
const rake = 0.216,
  mainZ = -2.89,
  tailZ = 3.949;
const tailY = mainR + ((tailZ - mainZ) * sin(rake) + tailR - mainR) / cos(rake);
const center = 2.587,
  hub = -5.665,
  bladeR = 6.75 * ft;
const ivory = 0xe5e6df,
  gray = 0xcacec7,
  red = 0xae2f24,
  dark = 0x242725,
  steel = 0x6e7272,
  oil = 0x443933,
  light = 0xb2b3ac;
const lerp = (a, b, t) => a + (b - a) * t;
const polar = (a, r, z) => [r * sin(a), center + r * cos(a), z];
function radial(b) {
  // Deep cowl, cooling shutters and two staggered cylinder banks.
  // The lipped opening is a hollow annulus, exposing the pushrods.
  const rings = [
    [-4.354, 0.796, gray],
    [-5.188, 0.773, gray],
    [-5.327, 0.757, gray],
    [-5.408, 0.724, gray],
    [-5.454, 0.654, ivory],
    [-5.452, 0.613, gray],
    [-5.42, 0.594, steel],
    [-5.296, 0.617, dark],
    [-4.751, 0.656, dark],
    [-4.717, 0.1, 0x171917],
  ];
  const wrap = (a, c, shade) =>
    b.grid(114, 1, (u, v) => polar(u * tau, lerp(a[1], c[1], v), lerp(a[0], c[0], v)), shade);
  for (let j = 0; j < rings.length - 1; j++) wrap(rings[j], rings[j + 1], rings[j][2]);
  for (const z of [-5.22, -5.18, -4.49, -4.411]) {
    const r = lerp(0.774, 0.796, (z + 5.188) / 0.834) + 0.0024;
    wrap([z, r], [z + 0.007, r], 0x898985);
  }
  for (const s of sides) {
    for (let i = 0; i < 8; i++) {
      const a = (i * PI) / 8;
      b.grid(
        8,
        6,
        (u, v) => polar(s * (a + 0.005 + u * (PI / 8 - 0.01)), 0.793 + v * 0.083, -4.421 + v * 0.373),
        i % 2 ? 0xbcbdb8 : gray,
      );
      b.tube(polar(s * a, 0.795, -4.394), polar(s * a, 0.871, -4.044), 0.009, steel, 0.007, 6);
      b.tube(polar(s * a, 0.774, -5.116), polar(s * a, 0.796, -4.406), 0.0028, steel, 0.0028, 6);
      for (let k = 0; k < 6; k++) {
        const p = polar(s * (a + 0.046 + k * 0.057), 0.797, -4.425);
        b.orb(p, 0.005, 0.005, 0.006, steel, 5);
      }
    }
    for (let i = 0; i < 4; i++) {
      const a = 1.468 + 0.178 * i;
      b.tube(polar(a * s, 0.736, -4.22), polar(a * s, 0.832, -3.933), 0.072, oil, 0.062, 18);
      b.tube(polar(a * s, 0.831, -3.935), polar(a * s, 0.834, -3.927), 0.054, 0x191a17, 0.054, 18);
    }
  }
  for (let bank = 0; bank < 2; bank++) {
    const z = -5.11 + bank * 0.224;
    for (let k = 0; k < 9; k++) {
      const a = ((k + bank * 0.5) * tau) / 9;
      const rod = (start, end, r, c, band = 0, z0 = z, z1 = z) => {
        const at = (radius, offset) => [
          radius * sin(a) + band * cos(a),
          center + radius * cos(a) - band * sin(a),
          offset,
        ];
        b.tube(at(start, z0), at(end, z1), r, c, r, 12);
      };
      rod(0.202, 0.63, 0.097, steel);
      for (let l = 0; l < 10; l++) rod(0.32 + l * 0.026, 0.326 + l * 0.026, 0.116, bank ? 0x323534 : 0x404446);
      for (const s of sides) {
        rod(0.185, 0.593, 0.014, light, 0.072 * s, z - 0.102, z - 0.114);
        rod(0.555, 0.649, 0.041, steel, 0.073 * s, z - 0.067, z - 0.059);
      }
    }
  }
  const bar = (z, q, r, c, d = r, n = 48) => b.tube([0, center, z], [0, center, q], r, c, d, n);
  bar(-4.68, -5.253, 0.245, steel, 0.281);
  bar(-5.253, -5.428, 0.302, 0x5c605d, 0.235);
  bar(-5.43, -5.53, 0.225, 0x686966, 0.135);
  bar(-5.492, -5.758, 0.131, steel);
  bar(-5.725, -5.866, 0.159, 0x949792, 0.115);
  bar(-5.866, -5.905, 0.112, 0x83877f, 0.058);
  bar(-5.905, (-38.9 * ft) / 2, 0.056, steel, 0.026);
  for (let j = 0; j < 16; j++)
    b.tube(polar((j * tau) / 16, 0.269, -5.282), polar((j * tau) / 16, 0.269, -5.341), 0.013, light, 0.011, 6);
}
function propeller(tools, parent, material, moving) {
  const { Batch, spinningPropeller } = tools;
  const b = new Batch();
  // A broad, twisted airfoil section. Rake and pitch decrease toward
  // the tip. Each blade is a rotation (not a reflection) of the first.
  const blade = (j, r, u, v) => {
    const a = PI * 0.25 + j * PI * 0.5;
    const s = (r - 0.176) / (bladeR - 0.176);
    const w = (0.052 + 0.112 * sin(PI * s * 0.89) ** 0.47) * Math.sqrt(Math.max(0.001, Math.min(1, (1 - s) * 36)));
    const twist = 0.67 - 0.46 * s;
    const lateral = u * w * cos(twist) + 0.024 * s * s + v * sin(twist);
    return [r * sin(a) + lateral * cos(a), r * cos(a) - lateral * sin(a), u * w * sin(twist) - v * cos(twist)];
  };
  const intervals = [
    [0.176, 0.372, 0x74766f],
    [0.372, 1.868, 0x1b1d1d],
    [1.868, 1.903, ivory],
    [1.903, 1.988, red],
    [1.988, bladeR, ivory],
  ];
  for (let j = 0; j < 4; j++) {
    const a = PI * 0.25 + j * PI * 0.5;
    const p = (r) => [r * sin(a), r * cos(a), 0];
    b.tube(p(0.11), p(0.318), 0.105, steel, 0.071, 28);
    b.tube(p(0.255), p(0.278), 0.089, 0x434642, 0.09, 24);
    for (const [r0, r1, c] of intervals) {
      const n = Math.max(4, Math.ceil(43 * (r1 - r0)));
      b.grid(
        n,
        24,
        (u, v) => {
          const w = cos(v * tau),
            r = lerp(r0, r1, u);
          return blade(j, r, w, (0.032 - 0.012 * r) * sin(v * tau) * (1 - 0.38 * w));
        },
        c,
      );
    }
    b.grid(9, 4, (u, v) => blade(j, 0.518 + 0.039 * v, 0.25 * (u - 0.5), 0.0256), 0xd0ae66);
  }
  let rotor;
  if (moving) {
    spinningPropeller(b, intervals.slice(1), 4, 0, parent);
    rotor = parent.children.at(-1);
    rotor.userData.rate = 15.75 * tau;
  } else {
    rotor = b.mesh(material, 'Propeller · feathered');
    parent.add(rotor);
  }
  rotor.position.set(0, center, hub);
  rotor.userData.cyclic = 4;
}
export function skyGear(group, mat, Batch) {
  for (const s of [0, ...sides]) {
    const main = !!s,
      r = main ? mainR : tailR,
      y = main ? 1.566 : 2.539,
      z = main ? mainZ : tailZ;
    const wheelY = (main ? mainR : tailY) - y;
    const b = new Batch();
    const x = main ? -0.199 * s : 0;
    b.tube([x, wheelY + 0.012, 0], [x, 0, 0.029], main ? 0.063 : 0.025, steel, main ? 0.097 : 0.04, 20);
    b.tube([x, 0.03, 0.032], [x, wheelY * 0.58, 0], main ? 0.105 : 0.047, ivory, main ? 0.077 : 0.034, 24);
    b.tube([x, wheelY, 0], [-0.187 * x, wheelY, 0], r * 0.19, light, r * 0.22, 24);
    if (main) {
      for (let j = 0; j < 3; j++) {
        const h = wheelY * (0.39 + j * 0.091);
        b.tube([x, h - 0.025, 0.014], [x, h + 0.025, 0.014], 0.096, gray, 0.096, 24);
      }
      for (const q of sides) {
        b.tube([x + q * 0.076, -0.684, 0.009], [x + q * 0.191, -0.09, 0.551], 0.036, ivory, 0.043, 16);
        b.tube([x + q * 0.007, -0.902, -0.027], [x + q * 0.06, -0.755, -0.15], 0.016, steel, 0.017, 12);
        b.tube([x + q * 0.06, -0.755, -0.15], [x + q * 0.029, -0.58, -0.061], 0.017, ivory, 0.025, 12);
      }
      b.quad(
        [x - 0.165, -0.09, -0.165],
        [x + 0.165, -0.09, -0.165],
        [x + 0.118, -0.526, -0.153],
        [x - 0.118, -0.526, -0.153],
        gray,
      );
      b.tube([x, -0.527, -0.153], [x + s * 0.108, -0.526, -0.153], 0.009, red);
    } else {
      for (const q of sides)
        b.tube([q * 0.05, wheelY, 0.004], [q * 0.039, -0.058, -0.042], 0.016, ivory, 0.018, 12);
      b.tube([0, -0.01, 0.111], [0, wheelY * 0.66, 0.014], 0.025, dark, 0.019, 16);
      b.tube([0, -0.11, 0.004], [0, -0.39, 0.005], 0.063, ivory, 0.055, 18);
      for (const q of sides)
        b.tube([0.055 * q, -0.417, 0.013], [q * 0.134, -0.018, 0.353], 0.018, light, 0.026, 12);
    }
    const gear = b.mesh(mat, 'gear' + s);
    gear.position.set(track * s, y, z);
    gear.userData = { hinge: s, base: y, radius: r, taildragger: true };
    rollingStock(Batch, gear, mat, r, wheelY, false, main, 'A1');
    group.add(gear);
  }
}
export function skyPark(plane) {
  const root = new T.Group();
  root.name = plane.name;
  root.userData = { ...plane.userData, raked: true };
  plane.rotation.x = rake;
  plane.position.y = mainR * (1 - cos(rake)) + mainZ * sin(rake);
  plane.position.z = -center * sin(rake);
  for (const o of plane.children) if (o.name.startsWith('gear')) o.children[0].rotation.x = -rake;
  root.add(plane);
  return root;
}

export function skyraider(b, g, park, tools, group, mat, moving) {
  const { loft, foil, mirror, fold, canopy, star, decal, fairing, tank } = tools;
  const fus = loft(
    b,
    [
      [-4.468, 2.591, 0.714, 0.71],
      [-4.151, 2.6, 0.767, 0.791],
      [-3.99, 2.605, 0.781, 0.84, 0.93],
      [-3.74, 2.633, 0.796, 0.913, 0.91],
      [-3.12, 2.66, 0.807, 1.002, 0.84],
      [-2.65, 2.685, 0.796, 1.03, 0.845],
      [-2.04, 2.685, 0.767, 1.05, 0.849],
      [-1.321, 2.681, 0.768, 1.058, 0.866],
      [-0.678, 2.702, 0.723, 1.021, 0.879],
      [0.4, 2.767, 0.671, 0.971, 0.889],
      [1.344, 2.855, 0.586, 0.861, 0.93],
      [2.07, 2.91, 0.49, 0.806],
      [3.42, 3.068, 0.398, 0.694],
      [4.28, 3.169, 0.32, 0.576],
      [5.05, 3.246, 0.226, 0.514],
      [5.49, 3.188, 0.111, 0.431],
      [5.677, 3.14, 0.06, 0.24],
      [5.784, 3.126, 0.005, 0.009],
    ],
    { steps: 8, n: 76 },
  );
  canopy(
    b,
    g,
    [
      [-3.527, 3.55, 0.072, 0.067],
      [-3.19, 3.545, 0.378, 0.302],
      [-2.85, 3.566, 0.464, 0.551],
      [-2.476, 3.587, 0.504, 0.607],
      [-1.958, 3.619, 0.486, 0.521],
      [-1.47, 3.641, 0.393, 0.351],
      [-1.026, 3.668, 0.234, 0.17],
      [-0.742, 3.675, 0.024, 0.061],
    ],
    false,
    park,
  );
  radial(b);
  propeller(tools, group, mat, moving);
  loft(
    b,
    [
      [-4.497, 3.344, 0.112, 0.065],
      [-4.448, 3.37, 0.139, 0.09],
      [-4.236, 3.387, 0.148, 0.099],
      [-3.971, 3.409, 0.118, 0.079],
      [-3.699, 3.495, 0.026, 0.042],
    ],
    { coated: false, col: steel },
  );
  b.orb([0, 3.354, -4.5], 0.106, 0.047, 0.02, dark, 24);
  const top = 18.6 * ft;
  foil(
    b,
    [
      [2.843, 0, 4.452, 5.898, 0.094],
      [3.24, 0, 4.12, (38.9 * ft) / 2, 0.196],
      [3.61, 0, 2.806, 5.898, 0.179],
      [3.715, 0, 2.437, 5.851, 0.152],
      [3.88, 0, 3.515, 5.816, 0.136],
      [4.1, 0, 3.981, 5.775, 0.121],
      [4.266, 0, 4.201, 5.744, 0.115],
      [4.55, 0, 4.303, 5.683, 0.105],
      [5.414, 0, 4.447, 5.529, 0.061],
      [5.58, 0, 4.597, 5.443, 0.047],
      [5.645, 0, 4.781, 5.275, 0.043],
      [top, 0, 4.931, 5.151, 0.024],
    ],
    { vert: true },
  );
  // Low centre section, almost straight trailing edge and a visible
  // hinge spar on the outer panel. Tip stations include the lens housing.
  const pivot = 3.54725,
    pivotY = 1.985;
  const inner = [
    [0.287, 1.733, -3.477, -0.24, 0.224],
    [0.844, 1.758, -3.441, -0.313, 0.225],
    [1.415, 1.782, -3.4, -0.389, 0.207],
    [2.138, 1.84, -3.335, -0.453, 0.192],
    [3.11, 1.932, -3.236, -0.562, 0.162],
    [pivot, pivotY, -3.195, -0.623, 0.146],
  ];
  const outer = [
    [pivot, pivotY, -3.195, -0.623, 0.146],
    [4.725, 2.092, -3.084, -0.728, 0.132],
    [6.47, 2.241, -2.904, -0.935, 0.119],
    [7.29, 2.324, -2.823, -1.042, 0.109],
    [7.476, 2.335, -2.77, -1.079, 0.093],
    [7.552, 2.341, -2.69, -1.18, 0.073],
    [7.607, 2.345, -2.47, -1.344, 0.055],
    [tip, 2.347, -2.31, -1.607, 0.027],
  ];
  for (const s of sides) {
    const tf = mirror(s),
      panel = fold(pivot, pivotY, s, park ? 2.12248 : 0);
    foil(b, inner, { tf });
    const out = foil(b, outer, { tf: panel, panel: 'inner' });
    if (s === -1)
      b.detail('port upper wing insignia', () =>
        b.grid(
          24,
          14,
          (u, v) => out.plot(5.948 + (u - 0.5) * 1.68, -1.98 + (v - 0.5) * 0.846, 1, 0.0032),
          0xffffff,
          (u, v) => [4 + 631 * u, 1450 + 330 * v],
        ),
      );
    foil(
      b,
      [
        [0.101, 3.448, 3.357, 5.163, 0.1],
        [0.479, 3.449, 3.494, 5.133, 0.094],
        [2.77, 3.521, 4.052, 5.093, 0.057],
        [2.934, 3.531, 4.112, 5.021, 0.042],
        [3.048, 3.54, 4.307, 4.981, 0.018],
      ],
      { tf },
    );
    const finPoint = (u, v, d) => b.fin(u, v, s, d);
    b.grid(20, 42, (u, v) => finPoint(u, 0.638 + 0.362 * v, 0.0032), red);
    for (let k = 0; k < 6; k++)
      stencil(
        b,
        '*',
        (u, v) => finPoint(0.117 + 0.155 * k + (0.5 - v) * 0.058, 0.838 + (0.5 - u) * 0.103, 0.0062),
        ivory,
        7,
        9,
      );
    // Hinge covers, hydraulic cylinders, fixed leading edge projections.
    for (let j = 0; j < 5; j++) {
      const z = -3.02 + j * 0.522;
      b.tube([s * (pivot - 0.091), 1.926, z], [s * (pivot - 0.091), 1.926, z + 0.224], 0.044, steel, 0.044, 16);
      b.tube([s * 3.25, 1.799, z], panel([3.715, 1.851, z]), 0.027, light, 0.031, 10);
      for (let n = 0; n < 3; n++) b.orb(panel([3.592 + 0.043 * n, 1.843, z]), 0.015, 0.013, 0.014, dark, 6);
    }
    for (const x of [3.628, 4.166]) {
      const front = -3.184 + 0.084 * (x - 3.55),
        y = 1.997 + 0.076 * (x - 3.55);
      b.tube(panel([x, y, front + 0.077]), panel([x, y, front - 0.419]), 0.069, steel, 0.045, 18);
      b.tube(panel([x, y, front - 0.419]), panel([x, y, front - 0.443]), 0.043, dark, 0.032, 16);
    }
    for (let j = 0; j < 6; j++) {
      const x = 4.327 + j * 0.418,
        y = 2.018 + (x - 4.0) * 0.092;
      foil(
        b,
        [
          [y - 0.238, 0, -2.679 + j * 0.04, -1.717, 0.019],
          [y - 0.189, 0, -2.756 + j * 0.035, -1.549, 0.039],
          [y - 0.055, 0, -2.834 + j * 0.031, -1.428, 0.046],
        ],
        { vert: true, paint: false, col: ivory, tf: ([a, h, z]) => panel([a + x, h, z]) },
      );
      b.tube(panel([x, y - 0.23, -2.57]), panel([x, y - 0.23, -1.756]), 0.026, steel, 0.027, 10);
    }
    b.orb(panel([7.568, 2.335, -2.241]), 0.042, 0.037, 0.093, s < 0 ? 0xc64935 : 0x348575, 16);
    // Retractable wheel fairing and the pale wing tank visible on AE-405.
    fairing(b, s, track, 1.611, -3.66, 2.089, gray, 0.285);
    foil(
      b,
      [
        [1.337, 0, -2.89, -1.54, 0.019],
        [1.448, 0, -2.971, -1.244, 0.056],
        [1.814, 0, -2.891, -1.312, 0.051],
      ],
      { vert: true, paint: false, col: ivory, tf: ([x, y, z]) => [s * (x + 2.921), y, z] },
    );
    tank(b, s * 2.921, 1.112, -2.04, 0.294, 4.729);
    for (const z of [-2.55, -1.677]) {
      b.tube([s * 2.921, 1.625, z], [s * 2.921, 1.354, z], 0.047, steel, 0.04, 12);
      b.tube([s * 2.854, 1.485, z], [s * 2.781, 1.363, z], 0.019, steel, 0.016, 12);
    }
    decal(b, fus, s, 0.755, 1.343, 1.684, 0.839, star, 0.003);
    b.grid(57, 2, (u, v) => fus(-1.164 + 5.216 * u, 0.017 + 0.093 * v, s, 0.0052), red);
    b.grid(27, 3, (u, v) => fus(-4.381 + 1.015 * u, 0.05 + 0.361 * v, s, 0.005), 0x373c39);
    // Perforated step, static ports and side air brake seams.
    for (const z of [-0.917, -0.746, -0.578])
      b.tube(fus(z, 1.691, s, 0.011), fus(z + 0.084, 1.691, s, 0.011), 0.014, steel, 0.014, 8);
    for (const a of [1.499, 2.194])
      b.grid(27, 1, (u, v) => fus(0.009 + 1.715 * u, a + 0.008 * v, s, 0.0039), 0x676861);
    for (const z of [0.009, 1.725])
      b.grid(12, 1, (u, v) => fus(z + 0.007 * v, 1.49 + 0.698 * u, s, 0.004), 0x676861);
    b.tube([0, 2.182, 2.842], [s * 0.182, 2.375, 3.351], 0.028, ivory, 0.025, 12);
    b.tube([s * 0.298, 1.735, -1.12], [s * 0.536, 1.475, -1.657], 0.017, steel, 0.024, 10);
  }
  // Lower empennage, gear doors and faired hook pivot.
  for (const s of sides) {
    b.quad(
      [s * 0.169, 2.263, 3.352],
      [s * 0.189, 2.346, 3.868],
      [s * 0.149, 2.562, 4.196],
      [s * 0.139, 2.565, 3.269],
      gray,
    );
    b.tube([s * 0.162, 2.392, 3.81], [s * 0.121, 2.565, 4.34], 0.029, ivory, 0.036, 12);
    b.tube([s * 0.147, 2.471, 3.219], [s * 0.112, 2.239, 3.299], 0.047, steel, 0.065, 14);
    // Cowl outlet stains trail back across the fuselage skin.
    for (let j = 0; j < 4; j++) {
      const a = 1.446 + 0.17 * j;
      for (let l = 0; l < 7; l++) {
        const z0 = -3.989 + 0.073 * (l % 3),
          za = -3.332 + 0.48 * Math.cos(j * 1.62 + l * 3.38);
        b.grid(
          29,
          2,
          (u, v) => fus(lerp(z0, za, u), a + l * 0.013 + 0.009 * v + 0.036 * u, s, 0.0024),
          (u) => (u > 0.61 ? 0x8b8577 : u > 0.28 ? 0x696861 : 0x514d46),
        );
      }
    }
  }
  b.tube([0, 3.628, 0.016], [0, 4.248, 0.303], 0.046, gray, 0.021, 16);
  b.tube([0, 4.234, 0.29], [0, 5.633, 4.812], 0.0036, steel, 0.0036, 6);
  b.orb([0, top - 0.009, 5.146], 0.016, 0.009, 0.04, red, 10);
  return {
    fus,
    hook: [2.245, 3.281, 5.208, 0.614],
    num: [-4.884, 1.437, 0.873, 0.48],
    // The nose code crosses the cowl, whose shallow taper is separate
    // from the much deeper fuselage loft.
    modex: (z, a, s, d) => polar(s * (1.472 - (a - 1.437)), 0.776 + 0.027 * (z + 5.192) + d, z),
  };
}
