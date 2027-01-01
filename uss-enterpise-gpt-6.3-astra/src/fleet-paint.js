import * as T from 'three';
import { stencil } from './stencils.js';

// Modex bands of CVG-6, CVW-11 and CVW-1. Keep the basic airframe
// independent of its number (both the 1xx and 2xx in 2012 are F models).
export function unit(type, year, number) {
  const block = Math.floor(number / 100);
  switch (type) {
    case 'E1':
      return 'VAW-12';
    case 'S3':
      return 'VS-21';
    case 'A1':
      return 'VA-65';
    case 'F4':
      return 'VF-102';
    case 'A4':
      return { 3: 'VA-64', 5: 'VA-66', 6: 'VA-76' }[block] || 'VA-66';
    case 'RF8':
      return 'VFP-62';
    case 'F8':
      return 'VF-33';
    case 'A5':
      return 'VAH-7';
    case 'A6':
      return 'VA-95';
    case 'A7':
      return block === 4 ? 'VA-94' : 'VA-22';
    case 'F14':
      return block === 2 ? 'VF-213' : 'VF-114';
    case 'EA6':
      return year === 1986 ? 'VAQ-133' : 'VAQ-137';
    case 'E2early':
      return 'VAW-117';
    case 'E2':
      return 'VAW-123';
    case 'F18':
      return 'VFA-136';
    case 'F18F':
      return block === 1 ? 'VFA-11' : 'VFA-211';
    case 'F18C':
      return 'VMFA-251';
  }
}
const ink = 0x434e57,
  black = 0x262a31,
  light = 0xabb4b6,
  orange = 0xbc4a2a,
  slate = 0x596673;
const sides = [-1, 1];
function title(b, foil, face, s, text, z, y, w, h, color = ink, d = 0.003) {
  stencil(b, text, (u, v) => foil.plot(y + (0.5 - v) * h, z + s * (0.5 - u) * w, face, d), color, 6, 8);
}
function stamp(b, foil, face, z, y, w, h, points, color, d = 0.003) {
  // A single projected outline, broken into small triangles to sit flush
  // on the curved metal beneath it. Coordinates are relative to the insignia.
  const ring = points.map(([x, t]) => new T.Vector2(z + x * w, y + t * h));
  for (const tri of T.ShapeUtils.triangulateShape(ring, [])) {
    const [a, p, q] = tri.map((i) => ring[i]);
    const n = Math.max(2, Math.ceil(Math.max(a.distanceTo(p), a.distanceTo(q), p.distanceTo(q)) / 0.128));
    b.grid(
      n,
      n,
      (u, v) =>
        foil.plot(
          a.y + (p.y - a.y) * u + (q.y - a.y) * v * (1 - u),
          a.x + (p.x - a.x) * u + (q.x - a.x) * v * (1 - u),
          face,
          d,
        ),
      color,
    );
  }
}
function trim(b, foil, face, at, h, color, marks = 0) {
  b.grid(3, 40, (u, v) => foil(at + h * u, v, face, 0.00175), color);
  if (!marks) return;
  for (let i = 0; i < marks; i++) {
    b.grid(2, 2, (u, v) => foil(at + h * (((i % 2) + u) / 2), (i + v) / marks, face, 0.0026), light);
  }
}
const bolt = [
  [0, 1],
  [0.34, 1],
  [0.6, 0.57],
  [0.466, 0.614],
  [0.814, 0.244],
  [0.674, 0.298],
  [1, 0],
  [0.343, 0.369],
  [0.52, 0.334],
  [0.144, 0.686],
  [0.304, 0.65],
];
const hawk = [
  [0, 0.75],
  [0.311, 0.651],
  [0.717, 0.8],
  [0.859, 0.735],
  [1, 0.562],
  [0.83, 0.605],
  [0.621, 0.404],
  [0.549, 0.061],
  [0.46, 0.252],
  [0.1, 0.45],
  [0.35, 0.439],
  [0.118, 0.553],
  [0.415, 0.536],
];
const feline = [
  [0.03, 0.816],
  [0.101, 0.82],
  [0.166, 0.928],
  [0.244, 0.938],
  [0.24, 1],
  [0.327, 0.9],
  [0.382, 0.716],
  [0.678, 0.604],
  [0.865, 0.603],
  [0.94, 0.466],
  [0.823, 0.457],
  [0.816, 0.307],
  [0.994, 0.118],
  [0.919, 0.019],
  [0.766, 0.024],
  [0.794, 0.144],
  [0.654, 0.295],
  [0.39, 0.289],
  [0.256, 0.37],
  [0.186, 0.037],
  [0.043, 0],
  [0.011, 0.133],
  [0.083, 0.139],
  [0.172, 0.476],
  [0.174, 0.65],
  [0.031, 0.669],
  [0, 0.787],
];
const boar = [
  [0, 0.72],
  [0.22, 0.703],
  [0.185, 0.944],
  [0.344, 0.79],
  [0.467, 0.953],
  [0.744, 0.824],
  [0.897, 0.867],
  [0.833, 0.714],
  [0.993, 0.618],
  [0.785, 0.538],
  [0.876, 0.276],
  [0.731, 0.346],
  [0.659, 0.099],
  [0.556, 0.24],
  [0.422, 0.018],
  [0.39, 0.158],
  [0.243, 0.037],
  [0.111, 0.263],
  [0.24, 0.421],
  [0.082, 0.43],
];
const aardvark = [
  [0, 0.762],
  [0.315, 0.696],
  [0.343, 0.948],
  [0.423, 0.701],
  [0.512, 0.914],
  [0.496, 0.678],
  [0.651, 0.702],
  [0.776, 0.672],
  [0.898, 0.51],
  [0.978, 0.247],
  [1, 0.149],
  [0.845, 0.281],
  [0.872, 0.156],
  [0.684, 0.177],
  [0.599, 0.353],
  [0.471, 0.378],
  [0.496, 0.183],
  [0.365, 0.189],
  [0.264, 0.435],
  [0.222, 0.583],
  [0, 0.664],
];
const shrike = [
  [0, 0.76],
  [0.133, 0.82],
  [0.42, 0.583],
  [0.563, 0.867],
  [0.637, 0.907],
  [0.596, 0.742],
  [0.951, 0.89],
  [0.815, 0.597],
  [0.994, 0.553],
  [0.61, 0.358],
  [0.859, 0.19],
  [0.306, 0.201],
  [0.254, 0.433],
  [0.004, 0.601],
];
function tomcat(b, fin, s, fus) {
  const lion = b.livery === 'VF-213';
  if (lion) {
    // Blue trailing edge and star field on the outboard fin. NH is
    // stacked on the inner face, visible above a swept-back wing.
    b.grid(32, 8, (u, v) => fin(0.069 + 0.923 * u, 0.788 + 0.21 * v, 1, 0.0023), 0x30547c);
    for (let i = 0; i < 6; i++)
      stencil(
        b,
        '*',
        (u, v) => fin(0.173 + 0.137 * i + 0.067 * (0.5 - v), 0.892 + 0.091 * (u - 0.5), 1, 0.0031),
        0xe6dbb7,
        6,
        5,
      );
    stamp(b, fin, 1, 5.81, 3.186, 1.162, 0.855, feline, black);
    stamp(b, fin, 1, 5.821, 3.729, 0.367, 0.351, feline, 0xc1a26b, 0.004);
    const tail = [
      [0.73, 0.53],
      [0.921, 0.721],
      [0.739, 0.906],
      [0.77, 1.042],
      [0.83, 1.134],
      [0.838, 0.982],
      [0.815, 0.904],
      [0.993, 0.734],
      [0.972, 0.619],
      [0.828, 0.45],
    ];
    stamp(b, fin, 1, 5.81, 3.186, 1.162, 0.855, tail, black);
    title(b, fin, -1, -s, 'N', 6.691, 4.254, 0.775, 0.66, black);
    title(b, fin, -1, -s, 'H', 6.977, 3.515, 0.812, 0.69, black);
    trim(b, fin, 1, 0.905, 0.064, 0x30547c);
  } else {
    stamp(b, fin, 1, 5.902, 3.905, 1.381, 0.601, aardvark, orange);
    stamp(
      b,
      fin,
      1,
      6.079,
      3.864,
      0.957,
      0.145,
      [
        [0, 0.39],
        [0.89, 0],
        [1, 0.58],
        [0.18, 1],
      ],
      black,
    );
    title(b, fin, 1, s, 'NH', 6.417, 3.512, 1.159, 0.544, black);
    // Diagonal flash under the star-and-bar on the nose of a VF-114 jet.
    for (const [w, d, col] of [
      [0.548, 0.0015, black],
      [0.44, 0.00238, orange],
    ]) {
      b.grid(24, 16, (u, v) => fus(-7.024 + u * 2.429, 1.036 + 0.981 * u + w * (v - 0.5), s, d), col);
    }
  }
  title(b, fin, 1, s, 'USS ENTERPRISE', 6.306, 3.023, 1.402, 0.122, black);
  title(b, fin, -1, -s, b.livery, 6.257, 2.84, 0.946, 0.164, black);
  for (const z of [-7.259, -6.723])
    b.grid(7, 2, (u, v) => fus(z + u * 0.403, 1.842 + v * 0.052, s, 0.0027), 0xe0b44a);
}
function hornet(b, fin, s) {
  const legacy = b.type === 'F18C',
    knight = b.type === 'F18',
    red = b.livery === 'VFA-11';
  if (legacy) {
    stamp(b, fin, 1, 4.182, 2.761, 1.56, 1.371, bolt, 0x343e49);

    title(b, fin, -1, -s, 'AB', 5.387, 3.782, 0.946, 0.531, ink);
    b.grid(10, 2, (u, v) => fin(0.833 + v * 0.019, u * 0.369, 1, 0.0031), 0xad4034);
  } else if (knight) {
    stamp(b, fin, 1, 4.524, 2.941, 2.118, 1.312, hawk, ink);
    title(b, fin, 1, s, 'AB', 5.989, 4.234, 0.661, 0.265, ink);
    title(b, fin, -1, -s, 'VFA-136', 5.209, 2.674, 1.132, 0.19);
    trim(b, fin, 1, 0.941, 0.053, ink);
  } else if (red) {
    stamp(b, fin, 1, 4.715, 3.005, 1.588, 1.156, boar, ink);
    stamp(
      b,
      fin,
      1,
      4.96,
      3.469,
      0.712,
      0.471,
      [
        [0, 0.83],
        [1, 0.72],
        [0.457, 0.461],
        [0.134, 0],
      ],
      0xa6aeb1,
      0.0046,
    );
    title(b, fin, 1, s, 'AB', 5.873, 4.354, 0.788, 0.318, ink);
    title(b, fin, -1, -s, 'VFA-11', 5.531, 3.237, 1.106, 0.222);
    trim(b, fin, 1, 0.971, 0.028, slate);
  } else {
    for (const y of [0.16, 0.794]) trim(b, fin, 1, y, 0.052, ink, 26);
    title(b, fin, 1, s, 'A', 6.348, 3.864, 0.498, 0.443);
    title(b, fin, 1, s, 'B', 6.213, 3.43, 0.477, 0.418);
    stamp(
      b,
      fin,
      1,
      4.81,
      3.123,
      1.16,
      1.064,
      [
        [0, 0.51],
        [0.887, 1],
        [0.21, 0.557],
        [0.348, 0.54],
        [0, 0],
        [0.102, 0.422],
      ],
      ink,
    );
    title(b, fin, -1, -s, 'VFA-211', 5.471, 3.129, 1.187, 0.222);
  }
  title(
    b,
    fin,
    1,
    s,
    b.livery,
    legacy ? 4.289 : 5.257,
    legacy ? 2.543 : 2.505,
    1.356,
    0.151,
    legacy ? black : ink,
  );
}
function corsair(b, fin, s) {
  const bird = b.livery === 'VA-94';
  trim(b, fin, s, 0.867, 0.042, bird ? light : slate);
  if (bird) {
    b.grid(25, 7, (u, v) => fin(0.31 + 0.48 * u, 0.035 + 0.135 * v, s, 0.0021), slate);
    stamp(b, fin, s, 4.141, 3.101, 1.384, 0.625, shrike, light);
    title(b, fin, s, s, 'N', 5.592, 3.952, 0.383, 0.264, light);
    title(b, fin, s, s, 'H', 5.966, 3.66, 0.393, 0.263, light);
  } else {
    for (let i = 0; i < 4; i++)
      b.grid(19, 2, (u, v) => fin(0.366 + i * 0.116 + v * 0.062, 0.724 + 0.276 * u, s, 0.002), slate);
    for (let j = 0; j < 5; j++)
      stencil(
        b,
        '*',
        (u, v) => fin(0.401 + j * 0.09 + 0.039 * (0.5 - v), 0.878 + 0.062 * (u - 0.5), s, 0.0033),
        light,
      );
    title(b, fin, s, s, 'NH', 5.569, 3.661, 0.849, 0.406);
    b.grid(26, 4, (u, v) => fin(0.286 + 0.112 * u + 0.063 * v, 0.03 + u * 0.704, s, 0.0022), slate);
  }
  title(b, fin, s, s, b.livery, 4.217, 2.871, 0.765, 0.145);
}
function grumman(b, fin, s) {
  const big = b.type === 'EA6',
    rook = b.livery === 'VAQ-137';
  if (rook) {
    const dark = 0x495462;
    stamp(
      b,
      fin,
      s,
      7.359,
      3.021,
      0.93,
      0.838,
      [
        [0, 0],
        [1, 0],
        [1, 0.109],
        [0.87, 0.145],
        [0.714, 0.219],
        [0.68, 0.694],
        [0.854, 0.757],
        [0.854, 1],
        [0.68, 1],
        [0.68, 0.889],
        [0.575, 0.889],
        [0.575, 1],
        [0.402, 1],
        [0.402, 0.889],
        [0.296, 0.889],
        [0.296, 1],
        [0.116, 1],
        [0.116, 0.757],
        [0.297, 0.694],
        [0.26, 0.219],
        [0.082, 0.145],
        [0, 0.109],
      ],
      dark,
    );
    title(b, fin, s, s, 'A', 7.097, 3.959, 0.37, 0.307);
    title(b, fin, s, s, 'B', 6.909, 3.616, 0.362, 0.309);
  } else {
    const z = big ? 7.499 : 6.903;
    title(b, fin, s, s, 'N', z, 3.96, 0.536, 0.376);
    title(b, fin, s, s, 'H', z - 0.258, 3.519, 0.535, 0.382);
    if (big) stamp(b, fin, s, 7.886, 3.025, 0.533, 0.948, bolt, 0x44516a);
    else trim(b, fin, s, 0.896, 0.014, slate);
  }
  title(b, fin, s, s, b.livery, big ? 7.338 : 6.533, 2.92, 1.082, 0.164);
}
export function fleetPaint(type, b, specs) {
  for (const s of sides) {
    const fin = b.fins[s] || b.fin;
    if (type === 'F14') tomcat(b, fin, s, specs.fus);
    else if (type.startsWith('F18')) hornet(b, fin, s);
    else if (type === 'A7') corsair(b, fin, s);
    else grumman(b, fin, s);
  }
}
export function tailNumber(type, b, specs, digits) {
  const row = {
    F14: [7.315, 4.385, 0.391, 0.211],
    F18: [5.931, 4.592, 0.691, 0.158],
    F18C: [5.685, 4.426, 0.631, 0.187],
    F18F: [5.985, 4.61, 0.65, 0.155],
    A7: [6.441, 4.735, 0.419, 0.142],
    A6: [7.201, 4.78, 0.46, 0.157],
    EA6: [7.974, 4.031, 0.497, 0.154],
  }[type];
  if (!row) return;
  const label = ['F18C', 'F18F', 'F18'].includes(type) ? digits : digits.slice(1);
  const col = type === 'F18C' || type === 'F14' ? black : ink;
  const twin = !!specs.fins[-1];
  for (const s of sides) {
    const fin = specs.fins[s] || specs.fins[1];
    title(b, fin, twin ? 1 : s, s, label, ...row, col, 0.0044);
    if (!specs.outer) continue;
    const [x, z, w, h] =
      type === 'F14'
        ? [8.883, 3.897, 0.596, 0.232]
        : type === 'F18C'
          ? [5.146, 3.433, 0.485, 0.181]
          : type === 'A7'
            ? [4.46, 2.092, 0.518, 0.189]
            : [6.281, 3.713, 0.593, 0.201];
    stencil(
      b,
      digits,
      (u, v) => specs.outer[s].plot(x + s * (u - 0.5) * w, z + (v - 0.5) * h, 1, 0.003),
      col,
      4,
      6,
    );
  }
}
