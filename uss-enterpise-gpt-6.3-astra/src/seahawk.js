// HS-11 Dragonslayers • USS Enterprise, March–November 2012.
// The flight crew and sliding cabin windows are behind a cut shell. All
// three ships share the same dynamic components, not their exterior fits.
import * as T from 'three';
import {
  inch,
  bulkhead,
  skin,
  sides,
  blend,
  span,
  trim,
  roundel,
  joint,
  line,
  word,
  grille,
  box,
  black,
  iron,
  steel,
  rim,
  red,
} from './rotor-kit.js';
import { deckCrew } from './crew.js';
import { rotor } from './rotors.js';
import { stencil } from './stencils.js';
const { PI, sin, cos, abs } = Math,
  tau = PI * 2;
const smoke = 0x545a5d,
  slate = 0x70777a,
  upper = 0x848b8d,
  grey = 0x989fa1,
  belly = 0xadb1af,
  green = 0x144638,
  gold = 0xe2a137,
  ink = 0x343b3f,
  chromate = 0x626548;
const nose = (-600.75 * inch) / 2,
  end = -nose;
const shaft = nose + 179.2 * inch,
  incline = (3 * PI) / 180,
  R = 322 * inch;
const tailR = 66 * inch,
  cant = (20 * PI) / 180;
const tr = shaft + 778 * inch - R * cos(incline) - tailR;
const tailY = 204 * inch - tailR * cos(cant);
const jointZ = nose + 491 * inch - 0.1087;
export const hawkOrigin = shaft - R * cos(incline) + 389 * inch;

function cabin(t) {
  const { body: b, park, number, type } = t;
  const rescue = type === 'HH60',
    special = number === 611;
  const windows = [
    { z: [-6.84, -6.413], a: [1.393, 1.902], frame: slate, shade: 0x849298 },
    { z: [-6.744, -6.142], a: [0.022, 0.761], frame: grey },
    { z: [-6.044, -5.468], a: [0.065, 0.416], frame: upper, shade: 0x809195 },
    { z: [-6.24, -5.552], a: [0.93, 1.48], frame: grey },
    { z: [-5.492, -5.09], a: [0.892, 1.445], frame: grey },
    {
      z: park ? [-3.907, -3.216] : [-4.239, -2.763],
      a: park ? [1.215, 1.786] : [0.877, 2.318],
      side: 1,
      frame: grey,
      open: !park,
    },
    { z: [-3.827, -3.156], a: [1.224, 1.774], frame: grey, side: -1 },
    { z: [-2.891, -2.264], a: [1.226, 1.773], frame: grey, side: -1 },
    { z: [-2.659, -1.994], a: [1.225, 1.773], frame: grey, side: 1 },
  ];
  if (rescue) windows.push({ z: [-5.014, -4.522], a: [1.102, 1.665], frame: grey, side: -1 });
  const hull = skin(
    t,
    [
      [nose + (rescue ? 0 : 0.007), 0.965, 0.162, 0.077, 0.975],
      [-7.554, 0.956, 0.39, 0.241, 0.901],
      [-7.338, 0.972, 0.626, 0.386, 0.71],
      [-7.039, 1.035, 0.751, 0.498, 0.652],
      [-6.84, 1.067, 0.801, 0.521, 0.58],
      [-6.69, 1.096, 0.876, 0.574, 0.612],
      [-6.39, 1.203, 0.944, 0.719, 0.607],
      [-6.031, 1.358, 0.983, 0.885, 0.524],
      [-5.558, 1.441, 1.022, 0.978, 0.519],
      [-5.091, 1.511, 1.052, 1.057, 0.475],
      [-4.473, 1.562, 1.055, 1.12, 0.447],
      [-3.869, 1.582, 1.055, 1.151, 0.443],
      [-3.12, 1.599, 1.054, 1.165, 0.442],
      [-2.52, 1.605, 1.054, 1.141, 0.448],
      [-1.58, 1.597, 1.039, 1.104, 0.463],
      [-1.025, 1.521, 0.976, 1.009, 0.508],
      [-0.56, 1.482, 0.858, 0.944, 0.543],
      [0.155, 1.428, 0.714, 0.847, 0.625],
      [0.809, 1.387, 0.571, 0.747, 0.661],
      [1.835, 1.321, 0.465, 0.634, 0.683],
      [3.291, 1.259, 0.345, 0.517, 0.719],
      [4.372, 1.239, 0.299, 0.411, 0.749],
      [jointZ, 1.236, 0.285, 0.356, 0.77],
    ],
    (z, a, s, p) => {
      if (special && z > 1.874) return green;
      return a < 0.71 ? upper : a < 2.34 ? grey : belly;
    },
    { cuts: windows },
  );
  t.cabin(0.435, 1.547, -5.446, 1.73, 0.666, 1.321);
  for (const s of sides) {
    for (const z of [
      -7.416, -7.125, -6.875, -6.451, -6.009, -5.602, -5.057, -4.418, -3.687, -3.17, -2.68, -1.914, -1.16, -0.598,
      -0.229, 0.437, 0.995, 1.523, 2.091, 2.729, 3.226, 3.94, 4.373, 4.73,
    ]) {
      const ends = z < -6.83 || z > -1.89;
      joint(b, hull, s, z, z, 0.016, z < -6.83 || z > -5.05 ? 0.74 : 0.062, slate);
      joint(b, hull, s, z, z, ends ? 0.74 : 2.4, 2.93, special && z > 1.874 ? 0x11372d : slate);
    }
    for (const a of [0.61, 1.862, 2.211]) {
      const stop = special ? 1.86 : 4.691;
      joint(b, hull, s, -1.764, stop, a, a, slate, 0.069);
    }
    for (const a of [1.852, 2.28]) joint(b, hull, s, -7.159, -4.454, a, a, slate);
    // Pilot door outline and the removable panels in the cheek.
    trim(b, hull, s, -6.314, -5.027, 0.843, 2.235, 0.012, slate);
    trim(b, hull, s, -7.231, -6.869, 0.873, 1.854, 0.007, slate);
    for (const z of [-6.258, -5.135]) {
      const p = hull(z, 1.693, s, 0.021);
      b.tube(p, [p[0], p[1] - 0.025, z + 0.102], 0.017, smoke, 0.016, 12);
      b.tube(hull(z, 2.237, s, 0.009), hull(z + 0.135, 2.237, s, 0.015), 0.023, steel, 0.019, 16);
    }
    for (const z of [-5.824, -5.124]) {
      const p = hull(z, 1.712, s, 0.003);
      b.tube(p, [p[0] + s * 0.023, p[1], z], 0.021, ink, 0.025, 16);
    }
    stencil(
      b,
      'RESCUE',
      (u, v) => {
        const k = 0.55 + s * (0.5 - u) * 0.658;
        return hull.side(s, -5.961 + 0.635 * k, 1.024 + 0.297 * k - 0.063 * v, 0.022);
      },
      rim,
      6,
      8,
    );
    b.grid(24, 6, (u, v) => hull.side(s, -5.961 + 0.635 * u, 1.042 + 0.297 * u - 0.098 * v, 0.016), smoke);
    word(b, hull, s, 'USS ENTERPRISE', -4.698, 2.357, 0.561, 0.067, ink, 0.018);
    // Windshield wipers and mirrors are offset along local skin normals.
    const pin = hull(-6.113, 0.574, s, 0.051),
      knee = hull(-6.391, 0.358, s, 0.054);
    b.tube(pin, knee, 0.012, black, 0.008, 12);
    line(b, (u) => hull(span(-6.627, -6.175, u), 0.364, s, 0.042), 15, 0.015, ink);
    b.tube(hull(-6.161, 0.934, s, 0.019), [s * 1.156, 2.019, -6.626], 0.015, iron, 0.008, 11);
    b.tube(hull(-6.321, 1.186, s, 0.017), [s * 1.148, 2.016, -6.626], 0.012, iron, 0.009, 11);
    b.orb([1.155 * s, 2.039, -6.629], 0.087, 0.126, 0.038, slate, 18);
    b.orb([1.155 * s, 2.039, -6.612], 0.078, 0.114, 0.033, 0x5e7581, 18);
    const over = hull(-6.122, 2.056, s, 0.079);
    b.orb(over, 0.174, 0.121, 0.417, grey, 24);
    b.tube([s * 0.865, 0.842, -6.508], [s * 1.081, 0.717, -6.112], 0.065, slate, 0.094, 29);
    for (const z of [-6.057, -5.406]) b.tube(hull(z, 2.181, s), [s * 1.117, 0.573, z], 0.024, iron, 0.022, 11);
    b.tube([s * 1.117, 0.573, -6.057], [s * 1.117, 0.573, -5.406], 0.025, iron, 0.025, 13);
    for (let j = 0; j < 8; j++)
      b.tube(
        [1.117 * s, 0.573, -6.019 + j * 0.079],
        [1.117 * s, 0.573, -5.982 + j * 0.079],
        0.029,
        ink,
        0.029,
        12,
      );
    // Aircraft numbers and insignia centred on the tapered boom.
    const mid = 1.04;
    if (special) {
      for (let j = 0; j < 3; j++) {
        const a0 = 0.106 + 1.011 * j;
        b.grid(8, 21, (u, v) => hull(1.714 + 0.148 * u + 0.172 * v, a0 + v * 1.002, s, 0.009), gold);
      }
    }
    word(b, hull, s, String(number), mid, 1.539, 0.674, 0.311, ink);
    if (special) word(b, hull, s, 'HS-11', mid, 1.184, 0.526, 0.148, ink);
    else roundel(b, hull, s, mid, 1.223, 0.297, true);
    word(b, hull, s, 'NAVY', 2.854, 1.281, 1.294, 0.337, special ? gold : ink);
    word(
      b,
      hull,
      s,
      special ? 'SH-60F' : rescue ? 'HH-60H' : 'SH-60F',
      4.131,
      1.31,
      0.45,
      0.087,
      special ? gold : ink,
    );
    if (!special) word(b, hull, s, 'HS-11', 4.119, 1.178, 0.355, 0.073, ink);
    // Upper fairlead and hinged inspection doors on the transmission tunnel.
    line(b, (u) => hull(span(0.091, 4.688, u), 0.032, s, 0.012), 70, 0.081, special && s === 1 ? slate : upper);
    grille(b, hull, s, -1.684, -1.476, 1.398, 1.635, 9);
    for (const j of [-1.04, -0.152, 3.614]) {
      const a = j === 3.614 ? 2.05 : 2.483;
      trim(b, hull, s, j, j + 0.233, a, a + 0.312, 0.006, smoke);
    }
    if (rescue) {
      const p = hull(0.079, 1.416, s, 0.052);
      b.orb(p, 0.198, 0.363, 0.411, upper, 32);
      const q = [p[0] + s * 0.141, p[1] + 0.014, p[2]];
      b.tube(q, [q[0] + s * 0.143, q[1], q[2]], 0.142, iron, 0.133, 32);
      b.tube([q[0] + s * 0.144, q[1], q[2]], [q[0] + s * 0.151, q[1], q[2]], 0.096, black, 0.091, 36);
      trim(b, hull, s, -5.026, -4.412, 0.922, 2.312, 0.009, smoke);
    }
  }
  slidingDoor(t, hull);
  if (rescue) rescueFit(t);
  else
    stencil(
      b,
      String(number),
      (u, v) => hull.front((0.5 - u) * 0.442, 1.153 - 0.192 * v, -7.004, 0.007),
      ink,
      12,
      11,
    );
  // Dorsal and ventral aerials, search lights, belly hook and hinges.
  for (const [z, h] of [
    [-6.679, 0.227],
    [-0.622, 0.168],
    [0.478, 0.187],
    [2.033, 0.293],
    [2.544, 0.326],
    [3.861, 0.113],
  ]) {
    const p = hull(z, PI, 1, 0.007);
    b.grid(
      28,
      10,
      (u, v) => [0.017 * cos(u * tau), p[1] - v * h, z + 0.137 * v + (0.118 - 0.076 * v) * sin(u * tau)],
      slate,
    );
  }
  for (const s of sides) {
    const a = hull(-6.676, 2.564, s, 0.009);
    b.tube(a, [a[0], a[1] - 0.045, a[2]], 0.107, slate, 0.099, 24);
    b.orb([a[0], a[1] - 0.047, a[2]], 0.094, 0.042, 0.094, 0xe2decd, 24);
    const p = hull(-7.014, 1.011, s, 0.01);
    b.tube(p, [s * 0.692, p[1] - 0.018, -7.553], 0.012, iron, 0.006, 13);
  }
  b.tube([0, 0.536, shaft], [0, 0.316, shaft], 0.155, slate, 0.178, 28);
  b.tube([0, 0.312, shaft], [0, 0.299, shaft], 0.101, black, 0.099, 28);
  b.tube([-0.068, 0.309, shaft], [0.063, 0.309, shaft], 0.027, iron, 0.027, 18);
  if (park) bulkhead(b, jointZ, 1.236, 0.286, 0.356, 1);
  return hull;
}
function slidingDoor(t, f) {
  const { park, body: b, group } = t;
  const l = park ? -4.24 : -2.778,
    r = l + 1.511;
  for (const a of [0.844, 2.337]) {
    line(b, (u) => f(-4.301 + u * 3.197, a, 1, 0.021), 53, 0.029, slate, 12);
    line(b, (u) => f(-4.301 + u * 3.197, a, 1, 0.048), 53, 0.012, iron, 11);
    for (let i = 0; i < 14; i++) {
      const z = -4.264 + i * 0.233;
      b.tube(f(z, a, 1, 0.032), f(z, a, 1, 0.061), 0.011, steel, 0.009, 7);
    }
  }
  trim(b, f, 1, l, r, 0.884, 2.298, 0.014, smoke, 0.017);
  trim(b, f, -1, -4.263, -1.99, 0.886, 2.227, 0.012, smoke, 0.011);
  for (const z of [l + 0.091, r - 0.148]) {
    const p = f.side(1, z, 1.498, 0.016);
    box(b, p, [0.027, 0.088, 0.142], slate);
    box(b, [p[0] + 0.014, p[1], p[2]], [0.009, 0.056, 0.109], ink);
    b.tube(f.side(1, z - 0.044, 1.503, 0.051), f.side(1, z + 0.044, 1.503, 0.051), 0.012, steel, 0.012, 12);
  }
  // Cable drum and hook, above the rescue opening.
  const a = [1.327, 2.577, -4.109];
  for (const z of [-4.167, -3.875]) {
    b.tube([0.731, 2.45, z], [1.325, 2.493, z], 0.081, upper, 0.057, 18);
    b.tube([0.831, 2.699, z], [1.325, 2.584, z], 0.067, upper, 0.075, 18);
    b.tube([1.325, 2.481, z], [1.357, 2.638, z], 0.089, grey, 0.077, 12);
  }
  b.tube([1.342, 2.561, -4.319], [1.342, 2.561, -3.893], 0.128, upper, 0.127, 32);
  for (let j = 0; j < 9; j++) {
    const z = -4.202 + j * 0.024;
    b.tube([1.342, 2.561, z], [1.342, 2.561, z + 0.018], 0.138, slate, 0.136, 36);
  }
  b.tube(a, [1.327, 2.226, -4.109], 0.01, iron, 0.011, 13);
  b.tube([1.327, 2.377, -4.109], [1.327, 2.231, -4.109], 0.041, gold, 0.033, 14);
  line(b, (u) => [1.328, 2.192 + cos(4.95 * u) * 0.042, -4.109 + sin(4.95 * u) * 0.034], 16, 0.009, iron, 8);
  for (const s of sides) {
    // Fabric liners return into the sliding door at the upper and lower rails.
    // (upper wall lining, lower structural sill and vertical frame posts)
    for (const y of [0.687, 2.303]) box(b, [0.917 * s, y, -2.97], [0.091, 0.123, 2.669], iron);
    for (const z of [-4.317, -2.741, -1.946]) box(b, [0.908 * s, 1.431, z], [0.067, 1.65, 0.037], steel);
    box(b, [0.774 * s, 0.705, -3.124], [0.232, 0.056, 2.455], slate);
  }
  // Raised sill, anti-slip tread, tiedowns and overhead handgrips.
  for (const [y, w] of [
    [0.708, 0.171],
    [2.322, 0.101],
  ]) {
    box(b, [0.956, y, -3.473], [w, 0.045, 1.499], slate);
    for (let j = 0; j < 23; j++) {
      const z = -4.168 + j * 0.062;
      b.tube([0.984, y + 0.023, z], [0.984, y + 0.028, z], 0.008, steel, 0.007, 6);
      box(b, [0.953, y + 0.026, z], [w * 0.884, 0.006, 0.014], iron);
    }
  }
  for (const z of [-4.236, -2.774]) {
    const a = [0.977, 1.186, z],
      d = [0.977, 1.846, z];
    const p = (u) => [a[0] + 0.055 * sin(PI * u) ** 0.5, span(a[1], d[1], u), z];
    line(b, p, 24, 0.014, iron, 12);
    line(b, (u) => p(0.067 + 0.79 * u), 22, 0.018, 0x605e49, 16);
    for (const h of [a[1], d[1]]) b.tube([0.937, h, z], [1.042, h, z], 0.035, smoke, 0.027, 16);
  }
  box(b, [0, 0.667, -2.967], [1.911, 0.105, 2.865], 0x414540);
  box(b, [0, 2.36, -2.988], [1.862, 0.091, 2.766], 0x333631);
  box(b, [0, 1.47, -1.628], [1.722, 1.598, 0.037], 0x343734);
  for (let i = 0; i < 9; i++) {
    const x = -0.844 + i * 0.208;
    box(b, [x, 0.722, -2.963], [0.016, 0.008, 2.777], slate);
    for (let j = 0; j < 6; j++)
      b.tube([x, 0.72, -4.16 + j * 0.445], [x, 0.729, -4.16 + j * 0.445], 0.022, iron, 0.021, 16);
  }
  for (const z of [-3.994, -3.181, -2.374]) {
    box(b, [-0.587, 0.993, z], [0.552, 0.058, 0.532], chromate);
    box(b, [-0.799, 1.367, z], [0.097, 0.749, 0.516], 0x4e543e);
    for (const s of sides) {
      const p = [-0.773, 1.721, z + 0.221 * s];
      b.tube(p, [-0.771, 0.726, z + 0.222 * s], 0.021, iron, 0.021, 12);
      b.tube([-0.347, 1.007, z + 0.229 * s], [-0.67, 0.726, z + 0.215 * s], 0.021, iron, 0.019, 12);
      // Padded lap buckle and broad canvas shoulder straps.
      b.grid(
        3,
        26,
        (u, v) => [
          -0.736 + 0.276 * v + 0.045 * sin(v * PI),
          1.723 - 0.684 * v,
          z + (0.179 - 0.128 * v) * s + 0.042 * (u - 0.5),
        ],
        0x2c3029,
      );
      box(b, [-0.501, 1.086, z + 0.059 * s], [0.033, 0.063, 0.071], slate);
      box(b, [-0.483, 1.086, z + 0.059 * s], [0.009, 0.041, 0.049], black);
      b.tube([-0.282, 0.803, z + s * 0.22], [-0.345, 1.032, z + s * 0.232], 0.014, steel, 0.015, 13);
    }
  }
  for (let i = 0; i < 17; i++) {
    const x = -0.816 + i * 0.101;
    b.tube([x, 2.304, -4.289], [x, 2.304, -1.598], 0.013, i % 3 ? iron : steel, 0.013, 11);
  }
  line(b, (u) => [0.827 + 0.093 * cos(PI * 2 * u), 2.289, -2.451 + u * 0.408], 22, 0.023, gold);
  if (park) return;
  // Naval crewman kneeling inside the door. The lookout moves independently
  // of the two front seats, and has a safety tether back to the overhead.
  const z = -3.394;
  const watch = deckCrew(0x50543c, 0xb7bbb3, {
    wands: false,
    detail: true,
    seed: t.type === 'HH60' ? 3 : t.number === 611 ? 13 : 8,
    year: 2012,
    billet: 'AIR',
  });
  watch.pose('crouch', 2, 1, -0.31, -0.273);
  const lookout = watch.group,
    waist = lookout.getObjectByName('Pelvis'),
    neck = lookout.getObjectByName('Neck pivot');
  waist.rotation.z = -0.716;
  neck.name = 'Rescue lookout';
  lookout.position.set(0.419, 0.73, z);
  lookout.scale.setScalar(0.953);
  // The forward boot stays inside the door sill. The left forearm reaches
  // just past the raised knee.
  for (const a of watch.arms) {
    const rhs = a.side === 1;
    if (rhs) a.shoulder.name = 'Anchor shoulder';
    a.shoulder.rotation.set(rhs ? -0.257 : 0.354, rhs ? 0.316 : -0.275, rhs ? 0.38 : 0.913, 'ZXY');
    a.elbow.rotation.set(0, 0, rhs ? 0.659 : 0.843);
    a.hand.rotation.z = rhs ? -0.219 : -0.519;
  }
  watch.bend();
  group.add(lookout);
  line(
    b,
    (u) => [0.344 - 0.182 * sin(PI * u), 1.389 + 0.907 * u - 0.28 * sin(PI * u), z + 0.879 * u],
    38,
    0.011,
    black,
  );
  line(
    b,
    (u) => [0.361 - 0.187 * sin(PI * u), 1.393 + 0.905 * u - 0.28 * sin(PI * u), z + 0.888 * u],
    38,
    0.009,
    chromate,
  );
  b.tube([0.335, 2.195, z + 0.789], [0.341, 2.304, z + 0.866], 0.024, steel, 0.021, 12);
  const kit = new t.Shell();
  kit.grid(
    42,
    18,
    (u, v) => {
      const a = u * tau,
        l = (1.293 - 0.184 * cos(a)) * v;
      return [0.004 + 0.139 * cos(a) * sin(l), 0.159 + 0.116 * cos(l), 0.117 * sin(a) * sin(l)];
    },
    0x999c8e,
  );
  kit.tube([0.039, 0.095, 0.132], [0.119, 0.061, 0.098], 0.004, black, 0.004, 9);
  kit.tube([0.119, 0.061, 0.098], [0.162, 0.058, 0.032], 0.004, black, 0.004, 9);
  kit.orb([0.158, 0.057, 0.022], 0.018, 0.014, 0.023, black, 14);
  neck.add(kit.mesh(t.mat, 'Rescue flight helmet'));
}

function rescueFit(t) {
  const { body: b, park } = t;
  // Nose optical turret sits on a separate arched yoke and shelf. It
  // projects in front of the *fuselage* length on Sikorsky's clean drawing.
  const optic = new t.Shell();
  const z = nose - 0.274,
    y = 1.207,
    o = [0, y, z];
  optic.orb(o, 0.274, 0.281, 0.251, slate, 40);
  for (const s of sides) {
    optic.tube([s * 0.275, y, z], [s * 0.36, y, z], 0.162, iron, 0.151, 32);
    optic.tube([s * 0.36, y, z], [s * 0.369, y, z], 0.123, grey, 0.122, 32);
    optic.tube([s * 0.303, 0.951, nose + 0.166], [s * 0.304, 1.026, z], 0.036, slate, 0.044, 14);
    optic.tube([s * 0.304, 1.026, z], [s * 0.304, 1.225, z], 0.046, slate, 0.041, 16);
  }
  box(optic, [0, 0.903, nose - 0.114], [0.524, 0.099, 0.774], upper);
  optic.tube([0, 0.938, z], [0, 1.018, z], 0.186, iron, 0.209, 36);
  for (const [x, h, r] of [
    [-0.098, 0.03, 0.089],
    [0.086, 0.015, 0.109],
    [-0.059, -0.105, 0.045],
  ]) {
    const p = [x, y + h, z - 0.284],
      a = [x, y + h, z - 0.213];
    optic.tube(a, p, r, iron, r, 32);
    optic.tube(p, [x, y + h, z - 0.291], r * 0.87, black, r * 0.88, 32);
    optic.orb([x, y + h, z - 0.29], r * 0.753, r * 0.751, 0.011, 0x213e45, 24);
    optic.orb([x + r * 0.223, y + h + r * 0.291, z - 0.302], r * 0.241, r * 0.096, 0.0016, 0x72979a, 14);
  }
  t.group.add(optic.mesh(t.mat, 'Rescue sensor'));
  for (const s of sides) {
    const width = s < 0 && !park ? 2.172 : 1.387;
    const zbase = s > 0 ? -4.532 : -4.031;
    const tip = (u, v) => {
      const h = u * 0.085,
        x = span(0.785, width, u);
      return [
        s * x,
        1.156 + h + (0.147 - 0.067 * u) * sin(v * tau),
        zbase + (0.565 - 0.126 * u) * cos(v * tau) + 0.124 * u,
      ];
    };
    b.grid(37, 42, tip, upper);
    b.grid(1, 42, (u, v) => blend(tip(1, v), [s * width, 1.241, zbase + 0.124], u), slate);
    b.tube(
      [s * 1.009, 0.782, zbase - 0.141],
      [s * (width - 0.066), 1.253, zbase - 0.011],
      0.076,
      slate,
      0.054,
      14,
    );
    b.orb([s * width, 1.225, zbase + 0.13], 0.061, 0.081, 0.421, upper, 26);
    t.lamp([s * (width + 0.047), 1.221, zbase - 0.173], s > 0 ? 0x18ba84 : 0xec3025);
  }
  if (!park) {
    // Single port external fuel tank, as photographed on 614 in 2012.
    box(b, [-1.848, 1.064, -3.46], [0.138, 0.291, 1.753], smoke);
    const tank = skin(
      t,
      [
        [-5.087, 0.858, 0.046, 0.046],
        [-4.928, 0.858, 0.181, 0.181],
        [-4.578, 0.858, 0.289, 0.287],
        [-4.352, 0.858, 0.295, 0.295],
        [-1.783, 0.858, 0.295, 0.295],
        [-1.401, 0.858, 0.278, 0.278],
        [-0.859, 0.858, 0.153, 0.153],
        [-0.711, 0.858, 0.083, 0.083],
      ],
      grey,
      { fineness: 0.382, transform: ([x, h, l]) => [x - 1.849, h, l] },
    );
    for (const s of sides) {
      for (const i of [-4.408, -4.053, -3.792, -2.866, -2.596, -1.599])
        line(b, (u) => tank(i, u * PI, s, 0.004), 24, 0.006, slate);
      word(b, tank, s, 'FUEL', -2.154, 0.817, 0.154, 0.04, smoke);
    }
  }
}

function landing(t, hull) {
  const { body: b } = t;
  for (const s of sides) {
    const x = s * (106.6 / 2) * inch,
      z = -4.174;
    const radius = 0.318,
      foot = [x, radius, z];
    t.gear(s, x, z, radius);
    b.tube([s * 0.85, 1.186, z - 0.271], foot, 0.092, grey, 0.054, 24);
    const head = [s * 1.051, 1.043, z - 0.238];
    b.tube(head, foot, 0.066, steel, 0.054, 24);
    b.tube(head, blend(head, foot, 0.533), 0.102, grey, 0.089, 24);
    for (const [l, k] of [
      [0.093, 0.182],
      [0.441, 0.492],
      [0.519, 0.548],
      [0.695, 0.733],
    ]) {
      b.tube(
        blend(head, foot, l),
        blend(head, foot, k),
        k > 0.59 ? 0.067 : 0.107,
        slate,
        k > 0.59 ? 0.067 : 0.107,
        27,
      );
    }
    const ax = [s * 1.236, 0.322, z],
      upperMount = hull(-5.265, 2.273, s);
    b.tube([s * 0.713, 0.678, -5.284], ax, 0.079, grey, 0.07, 18);
    b.tube([s * 0.641, 0.786, -3.67], ax, 0.059, upper, 0.055, 18);
    b.tube(upperMount, ax, 0.042, slate, 0.051, 16);
    b.tube([s * 1.174, 0.32, z], [s * 1.385, 0.32, z], 0.091, slate, 0.086, 22);
    b.tube([s * 1.045, 0.485, z - 0.591], [s * 1.108, 0.557, z - 0.216], 0.034, steel, 0.031, 16);
    line(
      b,
      (u) => {
        const [dx, y, l] = blend(head, foot, u);
        return [dx - 0.029 * s, y + 0.121 * sin(u * PI), l - 0.16 * sin(u * PI)];
      },
      25,
      0.012,
      ink,
    );
    b.orb([s * 0.992, 1.032, -4.47], 0.18, 0.224, 0.231, upper, 22);
    if (t.type === 'SH60') {
      // SH-60F small side racks and step in place of the rescue fit.
      box(b, [1.124 * s, 1.02, -1.873], [0.391, 0.164, 1.217], slate);
      b.orb([1.309 * s, 1.075, -1.876], 0.093, 0.083, 0.74, grey, 28);
      b.tube([s * 0.857, 0.676, -2.328], [1.279 * s, 1.082, -2.19], 0.031, steel, 0.038, 13);
      t.lamp([1.376 * s, 1.085, -2.267], s > 0 ? 0x21bc84 : 0xfa2b24);
    }
  }
  // The shipboard H-60's two small castering wheels are beneath the cabin
  // taper rather than at the end of the tail boom.
  const z = 0.624,
    r = 0.223;
  t.gear(0, 0, z, r, true);
  b.tube([0, r, z], [0, 0.834, z + 0.068], 0.042, steel, 0.046, 22);
  b.tube([0, 0.513, z + 0.044], [0, 0.835, z + 0.069], 0.092, upper, 0.127, 32);
  b.tube([-0.131, r, z], [0.131, r, z], 0.073, iron, 0.067, 16);
  for (const s of sides) {
    b.tube([0, 0.528, z + 0.048], [s * 0.06, 0.827, z - 0.453], 0.032, slate, 0.032, 14);
    b.tube([s * 0.037, 0.578, z + 0.046], [s * 0.184, 0.741, z + 0.148], 0.027, iron, 0.029, 14);
  }
}

function engines(t) {
  const { body: b, park, group, type } = t;
  const rescue = type === 'HH60';
  // Transmission cover, heat shields and inlet fairings.
  const cover = skin(
    t,
    [
      [-5.59, 2.331, 0.347, 0.088, 0.76],
      [-5.276, 2.391, 0.617, 0.224, 0.721],
      [-4.517, 2.547, 0.753, 0.267, 0.789],
      [-3.91, 2.559, 0.779, 0.357, 0.662],
      [-3.168, 2.584, 0.778, 0.385, 0.647],
      [-2.551, 2.57, 0.758, 0.363, 0.573],
      [-1.76, 2.502, 0.681, 0.349, 0.632],
      [-0.987, 2.41, 0.564, 0.331, 0.823],
      [0.387, 2.122, 0.207, 0.176],
      [1.69, 1.971, 0.081, 0.071],
    ],
    upper,
    { fineness: 0.581 },
  );
  for (const s of sides) {
    for (const z of [-5.263, -5.018, -4.77, -4.128, -3.873, -3.281, -2.475, -0.628])
      joint(b, cover, s, z, z, 0.093, 1.182, smoke);
    grille(b, cover, s, -4.512, -4.198, 0.391, 1.053, 17);
    const x = s * 0.914,
      y = 2.486;
    const nacelle = skin(
      t,
      [
        [-3.326, 2.481, 0.303, 0.293],
        [-3.206, 2.48, 0.368, 0.364],
        [-2.893, 2.465, 0.389, 0.38, 0.868],
        [-2.453, 2.442, 0.376, 0.369, 0.78],
        [-1.406, 2.403, 0.374, 0.364, 0.792],
        [-1.174, 2.411, 0.389, 0.367, 0.873],
        [-0.961, 2.39, 0.371, 0.37],
        [-0.794, 2.39, 0.35, 0.348],
      ],
      upper,
      { fineness: 0.614, transform: ([i, h, z]) => [i + x, h, z] },
    );
    // Curved bell mouth with lips and a recessed spinner.
    const mouth = (u, v, rr) => {
      const a = u * tau;
      return [
        x + cos(a) * rr + 0.092 * s * v,
        y + sin(a) * rr + 0.044 * v,
        -3.278 - 0.386 * v + cos(a) * s * 0.078 * v,
      ];
    };
    b.grid(84, 20, (u, v) => mouth(u, v, 0.324 + 0.021 * sin(v * PI)), grey);
    b.grid(84, 20, (u, v) => mouth(u, v, 0.255 + 0.009 * sin(v * PI)), iron);
    b.grid(84, 20, (u, v) => mouth(u, 1 + 0.096 * sin(v * PI), 0.29 + 0.035 * cos(v * PI)), slate);
    b.grid(84, 3, (u, v) => mouth(u, 0.319, v * 0.277), black);
    b.tube([x + 0.031 * s, y, -3.378], [x + 0.057 * s, y + 0.02, -3.509], 0.079, slate, 0.025, 26);
    for (let j = 0; j < 24; j++) {
      const a = j / 24;
      b.grid(2, 5, (u, v) => mouth(a + 0.019 * u + 0.052 * v, 0.361, 0.088 + v * 0.176), 0x34393d);
    }
    for (const z of [-3.226, -2.976, -2.673, -2.412, -1.468, -1.251, -0.91])
      for (const d of sides) joint(b, nacelle, d, z, z, 0.043, 2.923, smoke, 0.046);
    trim(b, nacelle, s, -2.587, -1.622, 1.012, 1.937, 0.005, slate);
    for (let j = 0; j < 4; j++) {
      const z = -2.56 + j * 0.249;
      b.tube(nacelle(z, 1.942, s, 0.006), nacelle(z + 0.078, 1.942, s, 0.014), 0.017, steel, 0.011, 10);
    }
    word(b, nacelle, s, 'DANGER', -2.123, 2.469, 0.349, 0.085, ink, 0.008);
    word(b, nacelle, s, 'INTAKE', -2.102, 2.357, 0.223, 0.057, ink, 0.009);
    b.grid(
      6,
      33,
      (u, v) => nacelle(-2.963 + 0.245 * abs(1 - 2 * v) + 0.043 * u, 0.876 + v * 1.377, s, 0.011),
      iron,
    );
    // The naval rescue model has a different, raised, baffled exhaust.
    if (rescue) {
      skin(
        t,
        [
          [-1.287, 2.435, 0.357, 0.313, 0.693],
          [-0.847, 2.41, 0.389, 0.421, 0.655],
          [-0.531, 2.403, 0.355, 0.423, 0.47],
          [-0.19, 2.501, 0.299, 0.259, 0.556],
          [0.107, 2.461, 0.067, 0.073, 0.56],
        ],
        0x424548,
        { fineness: 0.481, transform: ([i, h, z]) => [i + s * span(0.921, 0.684, z + 1), h, z] },
      );
      for (let j = 0; j < 15; j++) {
        const z = -0.995 + 0.046 * j;
        b.tube([s * 0.578, 2.766, z], [s * 1.08, 2.792, z], 0.024, 0x282a28, 0.019, 9);
      }
    } else {
      const nozzle = (u, v, r) => {
        const a = u * tau;
        return [
          x + s * (0.088 * v + 0.168 * v * v + cos(a) * r),
          2.393 + v * 0.052 + sin(a) * r,
          -0.926 + v * 0.628 - cos(a) * 0.283 * v,
        ];
      };
      b.grid(96, 20, (u, v) => nozzle(u, v, 0.372 - 0.068 * v), 0x565455);
      b.grid(96, 21, (u, v) => nozzle(u, v, 0.34 - 0.053 * v), 0x302d2a);
      b.grid(96, 2, (u, v) => nozzle(u, 1, 0.288 + 0.017 * v), steel);
      // The centre of the exhaust is recessed, with a light-absorbing
      // inner wall between the curved nozzle and the aft fuselage.
      b.grid(87, 3, (u, v) => nozzle(u, 0.712, 0.308 * v), 0x171a1a);
      b.grid(87, 6, (u, v) => nozzle(u, 0.641 + 0.357 * v, 0.302 - 0.017 * v), 0x262523);
    }
    const q = cover(-4.221, 0.819, s);
    b.tube(q, [q[0] + s * 0.053, 3.088, -4.424], 0.017, slate, 0.011, 14);
    b.tube([q[0] + s * 0.053, 3.088, -4.424], [q[0] + s * 0.051, 3.103, -4.657], 0.016, iron, 0.009, 13);
  }
  t.lamp([0, 2.91, -2.342], 0xeb2423, true);
  // Spindle and swashplate remain visible below the rotating spider.
  b.tube([0, 2.877, shaft], [0, 3.343, shaft], 0.177, smoke, 0.132, 42);
  b.tube([0, 3.021, shaft], [0, 3.074, shaft], 0.34, iron, 0.341, 57);
  b.tube([0, 3.077, shaft], [0, 3.114, shaft], 0.33, steel, 0.328, 57);
  const mast = rotor(t, group, {
    name: 'Main rotor',
    centre: [0, 3.393, shaft],
    radius: R,
    blades: 4,
    rpm: 258,
    axis: [0, cos(incline), -sin(incline)],
    twist: 0.239,
    coning: 0.022,
    chord: 0.527,
    hinge: 0.103,
    phase: PI / 4,
    hand: 1,
    fold: [-0.016, 0.109697, 0.058, 0.137],
    sweep: 0.036,
    cap: smoke,
    storedPitch: [-0.042, 0.083, 0.069, -0.05797],
  });
  if (park) bladeSupports(t, mast);
}
// Each support follows an individual stowed blade. Evaluate in the
// actual pin frame after droop so the stays do not float in space.
function bladeSupports(t, mast) {
  const b = new t.Shell(),
    safety = 0x9d3b28,
    rod = 0xb7472c;
  const blades = mast.children[0].children.filter((o) => o.name === 'Blade grip');
  mast.updateMatrixWorld(true);
  blades.forEach((grip, i) => {
    const outer = i === 1 || i === 2,
      side = i < 2 ? 1 : -1;
    const u = outer ? 0.756 : 0.845;
    const lift = -0.026 * R * u * u;
    const section = (x, y, z = 0) =>
      new T.Vector3(x, lift + y, R * (1 - 0.103) * u + z).applyMatrix4(grip.matrixWorld).toArray();
    const top = section(-0.097, -0.071);
    box(b, top, [0.136, 0.062, 0.119], safety);
    for (const z of [-0.041, 0.041])
      line(b, (v) => section(0.29 * cos(v * tau) - 0.097, 0.052 * sin(v * tau), z), 38, 0.012, safety);
    const mountZ = outer ? 2.051 : 3.313;
    for (const sign of sides) {
      const q = [
        (0.34 + 0.043 * (sign === -1)) * side,
        outer ? 1.326 : 1.584,
        mountZ + sign * (outer ? 0.471 : 0.465),
      ];
      b.tube(top, q, 0.016, rod, 0.017, 12);
      b.tube(blend(top, q, 0.476), blend(top, q, 0.517), 0.021, rim, 0.02, 10);
      b.tube(q, [0, q[1], q[2]], 0.027, safety, 0.03, 16);
      b.tube([q[0], q[1] - 0.045, q[2]], [q[0], q[1] + 0.039, q[2]], 0.024, iron, 0.023, 17);
    }
    b.orb(top, 0.062, 0.054, 0.046, safety, 14);
  });
  t.group.add(b.mesh(t.mat, 'Stowed blade supports'));
}

function pylon(t) {
  const { park, group, body, number } = t;
  const fin = new T.Group(),
    b = new t.Shell(),
    special = number === 611,
    paint = special ? green : upper;
  fin.name = 'Folding tail pylon';
  group.add(fin);
  const pivot = new T.Vector3(-0.375, 1.236, jointZ - 0.005);
  if (park) {
    // The inclined hinge carries the shaft, stabilator and tail rotor
    // together, out to port and just under the main blade bundle.
    fin.quaternion.setFromAxisAngle(new T.Vector3(0.012, 1, -0.182).normalize(), -PI + 0.008);
    fin.position.subVectors(pivot, pivot.clone().applyQuaternion(fin.quaternion));
  }
  const aft = skin(
    t,
    [
      [jointZ + 0.014, 1.236, 0.283, 0.351, 0.746],
      [5.179, 1.248, 0.273, 0.339, 0.774],
      [5.671, 1.281, 0.248, 0.327, 0.738],
      [6.148, 1.35, 0.201, 0.252, 0.782],
      [6.524, 1.396, 0.139, 0.206, 0.791],
      [6.779, 1.414, 0.107, 0.133],
    ],
    paint,
    { b, fineness: 0.721 },
  );
  const tilt = (h) => -0.017 - 0.073 * Math.max(0, h - 1.381);
  const vertical = skin(
    t,
    [
      [1.233, 5.777, 0.218, 0.526, 0.782],
      [1.535, 5.871, 0.265, 0.558, 0.831],
      [1.873, 6.037, 0.2, 0.476, 0.841],
      [2.366, 6.302, 0.181, 0.422, 0.867],
      [2.995, 6.596, 0.166, 0.396, 0.85],
      [3.324, 6.736, 0.191, 0.398, 0.933],
      [3.518, 6.775, 0.186, 0.387, 0.96],
      [3.627, 6.851, 0.092, 0.26, 0.912],
    ],
    paint,
    { b, fineness: 0.769, transform: ([x, z, y]) => [x + tilt(y), y, z] },
  );
  const footZ = jointZ + 0.014;
  if (park) bulkhead(b, footZ, 1.236, 0.273, 0.339, -1);
  for (const j of [-0.219, 0.184]) {
    const h = 1.236 + j,
      pin = [pivot.x, h, pivot.z];
    b.tube([-0.181, h, footZ + 0.042], pin, 0.048, slate, 0.038, 18);
    body.tube([-0.174, h, jointZ - 0.102], pin, 0.047, upper, 0.04, 16);
    body.tube([pivot.x, h - 0.074, pivot.z], [pivot.x, h + 0.068, pivot.z], 0.039, steel, 0.037, 20);
    for (const y of [-0.071, 0.003, 0.057]) {
      body.tube([pivot.x, h + y, pivot.z], [pivot.x, h + y + 0.016, pivot.z], 0.044, iron, 0.042, 14);
    }
  }
  for (const s of sides) {
    for (const z of [4.928, 5.193, 5.512, 5.988, 6.285]) joint(b, aft, s, z, z, 0.167, 2.948, smoke);
    for (const h of [1.58, 1.776, 2.226, 2.959, 3.237])
      joint(b, vertical, s, h, h, 0.155, 3.071, special ? 0x19342d : smoke, 0.039);
    trim(b, vertical, s, 1.835, 2.984, 0.847, 1.882, 0.006, special ? 0x19342d : smoke);
    for (let j = 0; j < 4; j++) {
      const p = vertical(1.909 + 0.167 * j, 1.866, s, 0.012);
      b.tube(p, [p[0] + 0.012 * s, p[1] + 0.045, p[2] + 0.014], 0.013, steel, 0.01, 10);
    }
    // On 611 the full-height gold legend is legible in the cruise
    // book. 612 and 614 carry a much more subdued pylon.
    if (special)
      stencil(
        b,
        'DOUBLE ONE',
        (u, v) => {
          const h = 2.472 + (u - 0.5) * 1.278 * -s;
          return vertical(h, 2.176 - 0.589 * v, s, 0.012);
        },
        gold,
        9,
        9,
      );
    else {
      trim(b, vertical, s, 2.211, 2.485, 0.981, 1.325, 0.008, slate);
      for (let i = 0; i < 6; i++) {
        const h = 2.228 + i * 0.046;
        line(b, (u) => vertical(h, 1.028 + u * 0.248, s, 0.015), 5, 0.006, iron);
      }
    }
    // Rectangular 172-inch stabilator with 34.5 inch chord. The outer
    // panels break upwards before the pylon swings across the tail.
    const leaf = (u, v) => {
      const h = 2 * PI * v;
      const radial = u * 86 * inch;
      const rot = park ? 1.518 : 0;
      const a = Math.min(0.279, radial),
        span = Math.max(0, radial - 0.279);
      const chord = 34.5 * inch;
      const dz = 0.5 * chord * cos(h);
      const dy = (0.077 - u * 0.03) * sin(h) - dz * (park ? 0.018 : 0.176);
      return [
        s * (a + cos(rot) * span - sin(rot) * dy),
        1.508 + sin(rot) * span + cos(rot) * dy,
        end - chord * 0.5 + dz - (park ? 0 : 0.005235),
      ];
    };
    b.grid(50, 48, leaf, (u, v) => (u > 0.964 || abs(u - 0.136) < 0.008 ? smoke : paint));
    b.grid(1, 48, (u, v) => blend(leaf(1, v), blend(leaf(1, 0), leaf(1, 0.5), 0.5), u), paint);
    b.tube([s * 0.129, 1.471, 6.251], leaf(0.127, 0.5), 0.069, iron, 0.04, 20);
    b.tube(leaf(0.128, 0.48), leaf(0.128, 0), 0.027, steel, 0.029, 18);
    for (const u of [0.257, 0.622, 0.962]) {
      b.grid(3, 5, (i, j) => leaf(u + 0.023 * i, 0.871 + j * 0.068), rim);
    }
    for (const u of [0.132, 0.217, 0.469, 0.701, 0.878]) {
      line(b, (v) => leaf(u, v), 41, 0.005, smoke);
    }
  }
  const x = 0.466;
  const align = (l) => [x + l * cos(cant), tailY + l * sin(cant), tr];
  b.tube(align(-0.72), align(-0.294), 0.223, paint, 0.219, 38);
  b.tube(align(-0.302), align(-0.091), 0.181, smoke, 0.114, 38);
  b.tube(align(-0.174), align(-0.029), 0.113, steel, 0.099, 28);
  b.orb([-0.219, 3.422, tr], 0.219, 0.274, 0.434, paint, 36);
  b.orb([-0.229, 3.682, tr + 0.028], 0.058, 0.079, 0.056, red, 16);
  if (!park) t.lamp([-0.229, 3.707, tr + 0.028], 0xff370c, true);
  rotor(t, fin, {
    name: 'Tail rotor',
    centre: align(0),
    axis: [cos(cant), sin(cant), 0],
    radius: tailR,
    blades: 4,
    tail: true,
    rpm: 1190,
    twist: 0.069,
    coning: 0.001,
    hinge: 0.138,
    phase: park ? 0.462 : 0,
    hand: -1,
    chord: 0.246,
    cap: 0xa0a29d,
    skin: 0x34383a,
  });
  fin.add(b.mesh(t.mat, 'Tail surfaces'));
}
export function seaHawk(t) {
  const hull = cabin(t);
  landing(t, hull);
  engines(t);
  pylon(t);
}
