// HS-6 Indians, Cruise WestPac 1986. NH 614 appears on the starboard
// side on p.349 of the ship's cruise book (photographed suffix 9918).
// Station origin: halfway along the USN 54.75 ft SH-3H plan view.
import * as T from 'three';
import {
  ft,
  inch,
  bulkhead,
  span,
  blend,
  sides,
  skin,
  word,
  roundel,
  trim,
  grille,
  joint,
  line,
  box,
  black,
  iron,
  rim,
  steel,
  white,
  red,
} from './rotor-kit.js';
import { rotor } from './rotors.js';
import { stencil } from './stencils.js';
const { PI, sin, cos } = Math,
  tau = PI * 2;
const paper = 0xf1efe7,
  gray = 0x9b9d98,
  navy = 0x202e4b,
  stain = 0xbcbdb9,
  soot = 0x2b2a27,
  gold = 0xefa724;
const bow = -27.375 * ft,
  tip = -bow,
  hinge = bow + 46.46 * ft;
const radius = 31 * ft,
  tailRadius = 5.15 * ft;
const shaft = bow + 15.47 * ft,
  inclination = 0.0595;
const tr = shaft + (72.6 - 5.15 - 31 * cos(inclination)) * ft;
export const kingOrigin = shaft - radius * cos(inclination) + 36.3 * ft;

// Separate a hull prow, stepped keel and narrow elevated tail boom.
// The lowered even keel ends forward of the castoring tailwheel.
function cabin(t) {
  const { body: b, group } = t;
  const windows = [
    { z: [-8.096, -7.457], a: [0.895, 1.622], frame: black, shade: 0x829394 },
    { z: [-7.652, -6.874], a: [0.009, 0.255], frame: paper, edge: 0.027 },
    { z: [-7.652, -6.874], a: [0.284, 0.837], frame: paper, edge: 0.027 },
    { z: [-7.404, -6.802], a: [0.869, 1.256], frame: paper, edge: 0.028 },
    { z: [-6.727, -6.352], a: [0.846, 1.291], frame: paper, edge: 0.025 },
    { z: [-6.277, -6.036], a: [0.821, 1.293], frame: paper, edge: 0.022 },
    { z: [-5.865, -5.318], a: [0.921, 1.141], frame: stain, edge: 0.018 },
    { z: [-4.461, -4.028], a: [1.246, 1.658], frame: stain, side: 1 },
    { z: [-3.534, -3.162], a: [1.278, 1.678], frame: stain, side: -1 },
    { z: [-1.743, -1.206], a: [1.281, 1.669], frame: stain, side: 1 },
  ];
  const hull = skin(
    t,
    [
      [bow + 0.005, 1.817, 0.074, 0.091],
      [-8.29, 1.827, 0.387, 0.301],
      [-8.049, 1.782, 0.728, 0.539, 0.919],
      [-7.796, 1.735, 0.895, 0.661, 0.727],
      [-7.625, 1.714, 0.918, 0.726, 0.56],
      [-7.416, 1.774, 0.931, 0.871, 0.65],
      [-7.205, 1.854, 0.945, 1.104, 0.667],
      [-6.729, 1.931, 0.996, 1.416, 0.703],
      [-6.44, 1.944, 1.033, 1.486, 0.687],
      [-5.952, 1.936, 1.061, 1.505, 0.694],
      [-5.071, 1.9, 1.095, 1.516, 0.673],
      [-3.853, 1.899, 1.108, 1.537, 0.637],
      [-2.431, 1.912, 1.114, 1.562, 0.65],
      [-1.667, 1.912, 1.086, 1.537, 0.643],
      [-0.727, 1.861, 0.994, 1.498, 0.625],
      [0.653, 1.823, 0.877, 1.459, 0.696],
      [1.988, 1.763, 0.711, 1.431, 0.691],
      [2.508, 1.759, 0.632, 1.401, 0.71],
      [2.645, 1.863, 0.619, 1.306, 0.738],
      [2.855, 2.094, 0.581, 1.065, 0.768],
      [3.137, 2.227, 0.542, 0.914, 0.773],
      [4.698, 2.412, 0.413, 0.654, 0.804],
      [hinge, 2.46, 0.333, 0.519, 0.829],
      [bow + 47.25 * ft - (t.park ? 0.023 : 0), 2.476, 0.259, 0.48, 0.878],
    ],
    (z, a) => (a < 1.86 ? paper : gray),
    { cuts: windows },
  );
  for (const s of sides) {
    // Gloss white uppers with a hard demarcation against the grey belly.
    const demarc = (z) => 1.83 - 0.239 * Math.min(1, Math.max(0, (z - 1.717) / 2.9));
    const p = (z, v, d = 0.0047) => hull(z, span(demarc(z), PI, v), s, d);
    b.grid(248, 54, (u, v) => p(span(bow + 0.006, hinge, u), v), gray);
    for (let j = 0; j < 134; j++) {
      const z = span(-7.74, hinge, j / 134),
        a = demarc(z) + 0.046;
      b.tube(hull(z, a, s, 0.003), hull(z, a, s, 0.009), 0.0051, 0x737876, 0.004, 8);
    }
    for (const z of [
      -6.002, -5.071, -4.491, -3.767, -3.178, -2.337, -1.919, -1.094, -0.707, -0.156, 0.555, 0.947, 1.612, 2.329,
      2.986, 3.913, 4.58, 5.171,
    ]) {
      if (z > -6.102) joint(b, hull, s, z, z, 0.044, 0.951, stain);
      joint(b, hull, s, z, z, 1.896, 2.771, 0x848581, 0.059);
      if (z > -0.21 || z < -4.512) joint(b, hull, s, z, z, 0.961, 1.796, 0xbbbcb5);
    }
    for (const a of [1.112, 2.124, 2.506]) joint(b, hull, s, -5.002, 2.393, a, a, a < 2 ? 0xc0bfb8 : 0x858984);
    for (const z of [-6.633, -6.334, -6.101]) {
      b.tube(hull(z, 1.421, s, 0.013), hull(z + 0.072, 1.427, s, 0.022), 0.014, iron, 0.015, 12);
    }
    trim(b, hull, s, -5.975, -4.986, 0.906, 2.279, 0.012, 0x90938f);
    trim(b, hull, s, -5.973, -4.99, 1.498, 1.562, 0.007, stain);
    for (const z of [-5.822, -5.271])
      b.tube(hull(z, 2.284, s, 0.013), hull(z + 0.143, 2.284, s, 0.015), 0.017, steel);
    b.tube(hull(-5.84, 1.642, s, 0.023), hull(-5.825, 1.797, s, 0.025), 0.013, iron);
    for (const z of [-6.191, -5.081, -4.708, -3.824, -2.709]) {
      const u = z === -6.191 ? 1.426 : 1.664;
      for (let j = 0; j < 4; j++)
        b.grid(4, 3, (x, y) => hull(z + 0.132 * x, u + j * 0.021 + 0.009 * y, s, 0.009), 0x595957);
    }
    // Rescue markings flank the crew door. Recessed release and hinge straps.
    b.grid(21, 6, (u, v) => hull(-5.944 + 0.892 * u, 1.207 + 0.186 * u + 0.074 * v, s, 0.017), 0xcd8c1d);
    stencil(
      b,
      'RESCUE',
      (u, v) => {
        const x = 0.5 + s * (0.5 - u) * 0.79;
        return hull(-5.944 + 0.892 * x, 1.219 + 0.186 * x + 0.049 * v, s, 0.022);
      },
      black,
    );
    b.grid(24, 11, (u, v) => hull(-5.415 + 0.242 * u, 1.794 + 0.263 * v, s, 0.019), iron);
    b.grid(18, 12, (u, v) => hull(-5.397 + 0.202 * u, 1.811 + 0.226 * v, s, 0.028), red);
    for (const z of [-5.126, -4.788]) {
      b.tube(hull(z, 0.988, s, 0.014), hull(z, 1.029, s, 0.096), 0.013, iron, 0.011, 10);
      b.tube(hull(z, 1.029, s, 0.096), hull(z - 0.123, 1.029, s, 0.077), 0.013, rim, 0.014, 10);
    }
    // Upper cable fairing, local intake warnings and walkways.
    b.grid(29, 9, (u, v) => hull(span(-7.902, -7.653, u), v * 0.854, s, 0.013), black);
    b.grid(29, 11, (u, v) => hull(span(-6.857, -6.067, u), 0.018 + v * 0.629, s, 0.01), black);
    line(b, (u) => hull(span(-7.624, -6.944, u), 0.483 + 0.105 * u, s, 0.035), 19, 0.013, black);
    line(b, (u) => hull(span(-7.392, -6.957, u), 0.539 - 0.456 * u, s, 0.049), 19, 0.01, iron);
    b.tube(hull(-7.149, 0.46, s, 0.036), hull(-6.877, 0.05, s, 0.045), 0.009, black);
    b.tube(hull(-7.868, 1.513, s, 0.023), hull(-7.744, 1.381, s, 0.018), 0.018, rim);
    roundel(b, hull, s, s === 1 ? -3.237 : -2.142, 2.013, 0.682, false, 0.013);
    word(b, hull, s, 'NAVY', 3.179, 2.388, 2.334, 0.549, black, 0.013);
    word(b, hull, s, 'HS-6', 3.109, 1.916, 0.938, 0.247, black, 0.012);
    word(b, hull, s, '614', 0.387, 1.96, 1.436, 0.799, black, 0.018);
    word(b, hull, s, '9918', 0.578, 0.913, 0.907, 0.295, black, 0.018);
    word(b, hull, s, 'USS ENTERPRISE', -3.986, 2.827, 0.981, 0.077, 0x494d49, 0.011);
    for (const [a0, a1] of [
      [0, 1.037],
      [1.929, PI],
    ])
      b.grid(14, 22, (u, v) => hull(1.977 + 0.384 * u, span(a0, a1, v), s, 0.017), navy);
    b.grid(23, 42, (u, v) => hull(5.019 + u * 0.702, v * PI, s, 0.008), gold);
    // Direction-of-fold stencil on the yellow hinge collar.
    b.tube(hull(5.05, 1.635, s, 0.011), hull(5.595, 1.635, s, 0.015), 0.036, red, 0.037, 12);
    b.grid(7, 6, (u, v) => hull(5.554 + 0.155 * u, 1.635 + (v - 0.5) * (1 - u) * 0.333, s, 0.021), red);
    word(b, hull, s, 'DANGER', 5.318, 2.653, 0.461, 0.083, black, 0.017);
    for (const a of [0.864, 1.391, 2.105]) {
      const p = hull(hinge - 0.025, a, s, 0.034);
      b.orb(p, 0.041, 0.057, 0.059, steel, 12);
      b.tube([p[0], p[1] - 0.075, p[2]], [p[0], p[1] + 0.075, p[2]], 0.025, iron, 0.025, 12);
    }
    for (let j = 0; j < 3; j++) {
      const z = -1.068 + 0.108 * j;
      b.tube(hull(z, 1.91, s, 0.007), hull(z + 0.071, 1.978, s, 0.015), 0.016, 0xd4a235);
    }
  }
  // Cabin sliding door outline and rescue hoist on the right only.
  trim(b, hull, 1, -2.559, -0.779, 0.999, 2.213, 0.016, 0x7f8483);
  line(b, (u) => hull(span(-2.709, 0.539, u), 0.94, 1, 0.017), 48, 0.022, steel);
  line(b, (u) => hull(span(-2.502, 0.507, u), 2.233, 1, 0.022), 46, 0.016, steel);
  b.tube([1.017, 2.97, -2.622], [1.53, 3.09, -2.322], 0.032, iron);
  b.tube([0.981, 3.042, -2.081], [1.521, 3.078, -2.347], 0.031, steel);
  b.orb([1.378, 3.134, -2.367], 0.261, 0.091, 0.182, black, 24);
  b.tube([1.516, 3.09, -2.389], [1.511, 2.889, -2.389], 0.009, iron);
  b.orb([1.511, 2.892, -2.389], 0.036, 0.091, 0.041, 0xc7882d, 18);
  // Forward chine, belly fairings and boat hull.
  skin(
    t,
    [
      [-8.198, 1.424, 0.158, 0.103],
      [-7.776, 1.232, 0.784, 0.171, 0.646],
      [-7.035, 1.001, 0.887, 0.394, 0.701],
      [-6.213, 0.737, 0.921, 0.421, 0.688],
      [-5.43, 0.658, 0.834, 0.426],
      [-3.728, 0.522, 0.711, 0.303],
      [-2.432, 0.459, 0.609, 0.221],
      [-0.686, 0.398, 0.481, 0.116],
      [1.774, 0.398, 0.344, 0.123],
      [2.325, 0.416, 0.13, 0.094],
    ],
    0x898c87,
    { fineness: 0.486 },
  );
  for (const s of sides) {
    for (const z of [-7.498, -6.769, -6.071, -5.488]) {
      const p = hull(z, 2.289, s, 0.027);
      b.orb(p, 0.022, 0.036, 0.052, 0x707573, 12);
    }
  }
  stencil(b, '614', (u, v) => hull.front((0.5 - u) * 0.716, 2.073 - 0.347 * v, -7.857, 0.005), black, 11, 15);
  // Dark interior lining and folded utility seating behind the aft glass.
  box(b, [0, 1.933, -2.921], [0.078, 1.638, 4.653], 0x292e2e);
  box(b, [0, 1.351, -2.932], [1.495, 0.106, 4.63], 0x353a3b);
  for (const s of sides)
    for (let i = 0; i < 5; i++) {
      const z = -1.14 - 0.858 * i;
      box(b, [s * 0.147, 1.919, z], [0.103, 0.597, 0.543], 0x474d46);
      box(b, [s * 0.274, 1.675, z], [0.356, 0.064, 0.504], 0x434638);
      b.tube([s * 0.318, 1.39, z], [s * 0.318, 1.653, z], 0.014, steel);
      b.tube([s * 0.203, 2.193, z + 0.176], [s * 0.209, 1.719, z - 0.161], 0.023, 0x373630);
    }
  b.tube([0, 1.472, -8.146], [0, 1.444, -8.22], 0.072, iron, 0.062, 18);
  t.cabin(0.411, 2.358, -6.483, 1.565, 1.412, 1.616);
  b.tube([0, 3.413, -2.308], [0, 3.052, 4.449], 0.043, gray, 0.03, 18);
}

// Sealed sponsons sit outboard of the V hull, with oleos and the two
// dual main wheels retracting into bays underneath. Track 13 ft.
function floats(t) {
  const { body: b, group } = t;
  for (const s of sides) {
    const x = s * 6.5 * ft,
      z = bow + 12.228 * ft;
    const cross = skin(
      t,
      [
        [-5.321, 1.474, 0.065, 0.065],
        [-5.22, 1.478, 0.247, 0.218],
        [-5.018, 1.446, 0.387, 0.341],
        [-4.731, 1.355, 0.457, 0.411],
        [-4.488, 1.285, 0.486, 0.441],
        [-4.141, 1.251, 0.486, 0.434],
        [-3.019, 1.084, 0.477, 0.403],
        [-2.611, 0.977, 0.392, 0.338],
        [-2.198, 0.88, 0.272, 0.263],
        [-1.901, 0.807, 0.141, 0.142],
        [-1.838, 0.799, 0.018, 0.022],
      ],
      (z, a) => (a < 1.671 ? paper : gray),
      {
        transform: ([a, h, z]) => [x + a, h, z],
        fineness: 0.642,
        cuts: [{ z: [z - 0.361, z + 0.357], a: [2.442, PI], open: true, edge: 0.013, frame: iron }],
      },
    );
    // Landing-gear bay, internal plate and short exposed scissors.
    box(b, [x, 1.164, z], [0.543, 0.066, 0.739], iron);
    for (const dd of sides) {
      for (const dz of [-0.249, 0.247])
        b.tube([x + dd * 0.192, 0.892, z + dz], [x + dd * 0.221, 1.269, z + dz], 0.019, iron);
      b.tube(
        [s * 0.941, 1.485 + dd * 0.038, z + 0.123 + dd * 0.457],
        [x, 1.156, z + 0.27 + dd * 0.359],
        0.115,
        gray,
        0.091,
        18,
      );
      b.tube([s * 0.837, 1.614, z + dd * 0.313], [x, 1.49, z + dd * 0.265], 0.096, paper, 0.071, 14);
      for (const q of [-4.897, -4.44, -3.865, -3.119, -2.464]) joint(b, cross, dd, q, q, 0.038, 2.208, stain);
      line(b, (u) => cross(-4.984 + u * 2.701, 1.552, dd, 0.007), 56, 0.006, stain);
      for (const [start, tint] of [
        [0.731, navy],
        [0.99, red],
      ]) {
        b.grid(39, 5, (u, v) => cross(-5.188 + u * 1.132, start + 0.427 * u + 0.212 * v, dd, 0.008), tint);
      }
    }
    const brace = [x, 1.423, -4.229];
    b.tube(brace, [s * 1.093, 2.726, -4.943], 0.079, paper, 0.101, 20);
    b.tube(brace, [s * 1.042, 2.14, -3.662], 0.046, steel, 0.054, 16);
    b.tube([s * 1.109, 2.387, -4.711], [s * 1.101, 2.692, -4.929], 0.071, iron, 0.078, 16);
    for (const dz of [-0.03, 0.09]) b.orb([s * 1.972, 1.484, -4.272 + dz], 0.078, 0.073, 0.107, stain, 16);
    // Inflatable bag pack on the outboard cheek of each float.
    skin(
      t,
      [
        [-4.924, 1.296, 0.031, 0.074],
        [-4.618, 1.311, 0.087, 0.31, 0.609],
        [-4.163, 1.261, 0.096, 0.34, 0.616],
        [-3.102, 1.115, 0.097, 0.317, 0.543],
        [-2.585, 0.995, 0.067, 0.208],
        [-2.415, 0.944, 0.028, 0.052],
      ],
      0xc6c6bd,
      {
        fineness: 0.383,
        transform: ([a, y, z]) => [
          s * (1.981 + Math.min(0.391, 0.243 + Math.min(z + 4.924, -2.415 - z) * 0.388)) + a,
          y,
          z,
        ],
      },
    );
    for (const zz of [-4.565, -4.39, -3.736, -3.217]) {
      const y = 1.247 - (zz + 4.159) * 0.142;
      line(b, (u) => [s * (2.3763 + 0.096 * sin(PI * u)), y - 0.327 * cos(PI * u), zz], 19, 0.012, stain);
    }
    const r = 0.2775;
    const leg = t.gear(s, x, z, r, true, 0.807),
      st = new t.Shell();
    st.tube([0, 0.016, 0], [0, 0.623, 0], 0.056, steel, 0.064, 19);
    st.tube([0, 0.26, 0], [0, 0.745, 0], 0.079, iron, 0.082, 16);
    st.tube([0, 0.024, 0.006], [0, 0.224, -0.121], 0.024, rim, 0.022, 12);
    st.tube([0, 0.224, -0.121], [0, 0.357, -0.029], 0.025, gray, 0.022, 10);
    st.tube([0, 0.068, 0.018], [s * 0.033, 0.625, 0.33], 0.023, steel, 0.04, 12);
    st.tube([-0.134, 0, 0], [0.134, 0, 0], 0.043, iron, 0.05, 15);
    for (const y of [0.213, 0.287, 0.467, 0.518]) st.tube([0, y, 0], [0, y + 0.024, 0], 0.083, rim, 0.081, 18);
    leg.add(st.mesh(t.mat, 'Oleo and retracting axle'));
    t.lamp([s * (8.15 * ft - 0.041), 1.253, -4.395], s > 0 ? 0x059453 : 0xed2f25);
    for (const z of [0.845, 1.902]) {
      b.tube([s * 0.418, 0.67, z], [s * 0.543, 0.618, z + 0.028], 0.045, iron);
    }
  }
  const tailAxle = 2.468;
  t.gear(0, 0, tailAxle, 0.201);
  b.tube([0, 0.935, 2.084], [0, 0.339, 2.402], 0.069, iron, 0.047, 17);
  for (const s of sides) {
    b.tube([s * 0.092, 0.207, tailAxle], [0, 0.395, 2.374], 0.029, steel, 0.033, 14);
    b.tube([s * 0.124, 0.434, 2.282], [s * 0.091, 0.323, 2.422], 0.018, gray, 0.019, 10);
  }
  b.tube([-0.098, 0.201, tailAxle], [0.098, 0.201, tailAxle], 0.036, iron);
}
// Paired turboshaft cowls, front intake tubes and the airfoil section doghouse.
function transmission(t) {
  const { body: b, group, park } = t;
  const dog = skin(
    t,
    [
      [-6.801, 3.163, 0.627, 0.152],
      [-6.549, 3.35, 0.719, 0.326, 0.601],
      [-6.317, 3.384, 0.882, 0.497, 0.565],
      [-5.825, 3.396, 0.909, 0.528, 0.562],
      [-5.292, 3.369, 0.904, 0.601, 0.553],
      [-4.929, 3.368, 0.864, 0.672, 0.563],
      [-4.524, 3.403, 0.783, 0.742, 0.704],
      [-3.931, 3.551, 0.784, 0.754, 0.663],
      [-3.084, 3.561, 0.779, 0.748, 0.646],
      [-2.191, 3.53, 0.683, 0.704, 0.561],
      [-1.714, 3.336, 0.603, 0.483, 0.648],
      [-1.415, 3.209, 0.496, 0.275],
      [-1.11, 3.151, 0.073, 0.091],
    ],
    paper,
    { fineness: 0.84 },
  );
  for (const s of sides) {
    for (const z of [-6.398, -5.836, -5.268, -4.692, -3.466, -2.411])
      joint(b, dog, s, z, z, 0.024, 1.741, stain, 0.043);
    // Faded handprint stains and the broad black exhaust trough.
    b.grid(
      41,
      15,
      (u, v) => {
        const z = span(-4.909, -2.13, u),
          w = Math.pow(Math.max(0.001, 4 * u * (1 - u)), 0.416);
        return dog(z, 1.367 + 0.473 * u + (v - 0.5) * 0.793 * w, s, 0.019);
      },
      soot,
    );
    const outlet = [s * 0.896, 3.601, -4.614],
      stub = [s * 0.687, 3.55, -5.031];
    for (const [r, l, c] of [
      [0.252, 1, iron],
      [0.222, 1.017, rim],
      [0.203, 1.021, black],
    ]) {
      b.tube(stub, blend(stub, outlet, l), r, c, r * 0.939, 41);
    }
    const duct = [s * 0.464, 3.611, -6.754];
    b.tube([s * 0.405, 3.538, -6.107], duct, 0.291, paper, 0.249, 48);
    b.tube([s * 0.464, 3.611, -6.733], [s * 0.464, 3.611, -6.782], 0.231, steel, 0.231, 47);
    b.tube([s * 0.464, 3.611, -6.773], [s * 0.464, 3.611, -6.789], 0.209, black, 0.209, 42);
    for (let i = -3; i <= 3; i++) {
      const dz = Math.sqrt(0.205 ** 2 - (0.05 * i) ** 2);
      b.tube(
        [s * 0.464 + 0.05 * i, 3.611 - dz, -6.791],
        [s * 0.464 + 0.05 * i, 3.611 + dz, -6.791],
        0.005,
        iron,
        0.005,
        7,
      );
    }
    for (let i = -2; i <= 2; i++) {
      const dx = Math.sqrt(0.205 ** 2 - (0.066 * i) ** 2);
      b.tube(
        [s * 0.464 + dx, 3.611 + 0.066 * i, -6.792],
        [s * 0.464 - dx, 3.611 + 0.066 * i, -6.792],
        0.006,
        iron,
        0.006,
        7,
      );
    }
    grille(b, dog, s, -3.955, -3.284, 0.677, 1.102, 12, gray);
    b.grid(17, 14, (u, v) => dog(-6.169 + 0.59 * u, 1.394 + (v - 0.5) * 0.687 * (1 - u), s, 0.023), red);
    b.grid(15, 12, (u, v) => dog(-6.136 + 0.457 * u, 1.394 + (v - 0.5) * 0.443 * (1 - u), s, 0.031), paper);
    word(b, dog, s, 'DANGER', -6.013, 3.482, 0.231, 0.061, red, 0.041);
    // Blue centre and warm outer ring on the HS-6 nose badge.
    b.orb([s * 0.276, 3.351, -6.657], 0.018, 0.021, 0.014, gray, 10);
  }
  // Centre windshield eyebrow sits above the glazing and between the intakes.
  b.tube([0, 3.395, -6.655], [0, 3.403, -6.862], 0.329, paper, 0.19, 40);
  b.tube([0, 3.388, -6.821], [0, 3.4, -6.893], 0.164, navy, 0.154, 38);
  b.tube([0, 3.4, -6.891], [0, 3.402, -6.902], 0.129, 0x718698, 0.131, 38);
  b.tube([0, 3.4, -6.901], [0, 3.403, -6.912], 0.097, navy, 0.099, 36);
  stencil(b, '6', (u, v) => [(0.5 - u) * 0.095, 3.461 - v * 0.122, -6.914], paper);
  b.tube([0, 4.147, shaft], [0, 4.523, shaft], 0.239, gray, 0.182, 46);
  const head = rotor(t, group, {
    name: 'Main rotor',
    centre: [0, 4.464, shaft],
    axis: [0, cos(inclination), -sin(inclination)],
    radius,
    blades: 5,
    rpm: 203,
    twist: 0.156,
    chord: 0.462,
    coning: 0.029,
    hinge: 0.129,
    cap: 0xc8a432,
    skin: 0x333635,
    fold: [0, 0.048, -0.002, 0.002, -0.048],
  });
  const cover = new t.Shell();
  cover.orb([0, 0.157, 0], 0.34, 0.131, 0.342, navy, 44);
  head.children[0].add(cover.mesh(t.mat, 'Blue hub fairing'));
  t.lamp([0, 0.243, 1.836], 0xe42d24, true);
}

// All tail fittings are in the moving half's coordinates, including the
// left-mounted anti-torque rotor and right horizontal stabilizer.
function pylon(t) {
  const { park, group, Shell } = t;
  const b = new Shell(),
    fin = new T.Group();
  const pivot = new T.Vector3(0.448, 2.472, hinge - 0.023);
  fin.name = 'Folding pylon';
  group.add(fin);
  if (park) {
    fin.rotation.y = 2.847;
    fin.position.copy(pivot).sub(pivot.clone().applyQuaternion(fin.quaternion));
  }
  const boom = skin(
    t,
    [
      [hinge - 0.041, 2.433, 0.33, 0.522, 0.879],
      [hinge + 0.271, 2.473, 0.307, 0.52, 0.875],
      [6.619, 2.627, 0.277, 0.764, 0.704],
      [6.888, 2.86, 0.218, 0.917, 0.693],
      [7.146, 2.941, 0.209, 0.964, 0.663],
      [7.462, 3.122, 0.178, 0.773, 0.751],
      [7.897, 3.266, 0.113, 0.502, 0.84],
      [tip, 3.291, 0.018, 0.052],
    ],
    paper,
    { b },
  );
  for (const s of sides) {
    word(b, boom, s, 'NH', 6.883, 2.92, 0.609, 0.436, black, 0.013);
    joint(b, boom, s, 6.389, 6.628, 0.237, 2.599, stain);
    b.tube(boom(6.76, 0.592, s, 0.014), boom(6.981, 0.641, s, 0.02), 0.023, iron);
    for (let j = 0; j < 3; j++) {
      const a = 1.017 + 0.247 * j;
      b.tube(boom(6.112, a, s, 0.019), boom(6.173, a, s, 0.019), 0.016, iron);
    }
  }
  if (park) {
    bulkhead(t.body, bow + 47.25 * ft - 0.023, 2.476, 0.242, 0.456, 1);
    bulkhead(b, hinge - 0.041, 2.433, 0.312, 0.491, -1);
    for (const h of [2.244, 2.659]) {
      const pin = [pivot.x, h, pivot.z];
      t.body.tube([0.187, h, hinge - 0.092], pin, 0.044, gray, 0.039, 14);
      b.tube([0.197, h, hinge + 0.068], pin, 0.038, steel, 0.036, 14);
      t.body.tube([pivot.x, h - 0.089, pivot.z], [pivot.x, h + 0.089, pivot.z], 0.044, iron, 0.043, 16);
      for (const j of [-0.078, 0, 0.066]) {
        t.body.tube([pivot.x, h + j, pivot.z], [pivot.x, h + j + 0.015, pivot.z], 0.048, steel, 0.048, 13);
      }
    }
  }
  // Horizontal tail tapers out to the 6 ft station on the starboard side.
  b.grid(
    42,
    38,
    (u, v) => {
      const a = v * tau,
        zn = 7.051 + 0.097 * u;
      return [
        span(0.012, 6 * ft, u),
        3.265 + u * 0.065 + (0.073 - 0.039 * u) * sin(a),
        zn + (0.511 - 0.16 * u) * cos(a),
      ];
    },
    (u, v) => (u > 0.957 ? navy : paper),
  );
  b.tube([0.184, 2.467, 6.93], [1.176, 3.317, 7.029], 0.028, iron, 0.021, 14);
  b.tube([-0.146, 3.548, tr], [-0.551, 3.548, tr], 0.129, gray, 0.083, 27);
  b.tube([-0.201, 3.548, tr], [-0.319, 3.548, tr], 0.151, iron, 0.11, 27);
  rotor(t, fin, {
    name: 'Tail rotor',
    centre: [-0.569, 78 * inch + tailRadius, tr],
    axis: [-1, 0, 0],
    radius: tailRadius,
    blades: 5,
    tail: true,
    rpm: 1240,
    twist: 0.025,
    coning: 0.002,
    hinge: 0.133,
    phase: park ? 0.435 : 0.12,
    hand: -1,
    chord: 0.166,
    cap: red,
    capBand: white,
  });
  const light = [0, 3.937, 7.334];
  b.orb(light, 0.062, 0.052, 0.079, red, 18);
  if (!park) t.lamp(light, 0xff3723, true);
  fin.add(b.mesh(t.mat, 'Tail surfaces'));
}
export function seaKing(t) {
  cabin(t);
  floats(t);
  transmission(t);
  pylon(t);
}
