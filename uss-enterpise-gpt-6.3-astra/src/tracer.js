// VAW-12 Detachment 65. The E-1's fixed radome has a much longer
// teardrop profile than the circular rotodome of the later Hawkeye.
// U.S. Navy E-1B Standard Aircraft Characteristics, sheet 2.
import { stencil } from './stencils.js';
const { sin, cos, PI } = Math,
  tau = 2 * PI;
const inch = 0.0254,
  radius = 66 * inch,
  axleX = 111.022 * inch,
  axisY = 77 * inch,
  shaftZ = -4.253,
  extent = 267 * inch,
  halfSpan = 867.892 * inch * 0.5;
const sides = [-1, 1],
  black = 0x1b2025,
  graphite = 0x353839,
  light = 0xe7e5de,
  white = 0xf4f1e6,
  dark = 0x393d42,
  steel = 0x8f9798,
  grease = 0x575651,
  red = 0xba2d2b;

function engine(b, s, tools, group, mat, moving) {
  const { loft, Batch, spinningPropeller } = tools;
  const x = s * axleX;
  const cowl = loft(
    b,
    [
      [-4.017, axisY, 0.634, 0.655, 1, x],
      [-3.941, axisY, 0.723, 0.718, 1, x],
      [-3.867, 1.975, 0.741, 0.746, 1, x],
      [-3.45, 1.997, 0.755, 0.768, 1, x],
      [-2.985, 2.006, 0.744, 0.776, 0.941, x],
      [-2.269, 2.054, 0.737, 0.811, 0.835, x],
      [-1.16, 2.086, 0.712, 0.767, 0.81, x],
      [-0.548, 2.093, 0.697, 0.732, 0.83, x],
      [0.382, 2.041, 0.632, 0.639, 0.907, x],
      [1.179, 2.001, 0.543, 0.514, 0.88, x],
      [1.466, 1.942, 0.421, 0.345, 0.9, x],
      [1.611, 1.956, 0.101, 0.065, 1, x],
    ],
    { coated: 'tank' },
  );
  const ring = (r, z, a) => [x + s * r * sin(a), axisY + r * cos(a), z];
  b.grid(76, 7, (u, v) => ring(v * 0.623, -4.021, u * tau), 0x191c20);
  for (let k = 0; k < 9; k++) {
    const a = (tau * k) / 9;
    b.tube(ring(0.144, -4.056, a), ring(0.543, -4.056, a), 0.104, grease, 0.119, 14);
    for (let j = 0; j < 7; j++) {
      const l = 0.281 + 0.036 * j;
      b.tube(ring(l, -4.057, a), ring(l + 0.014, -4.057, a), 0.121, dark, 0.121, 12, false);
    }
    for (const m of sides)
      b.tube(ring(0.19, -4.172, a + m * 0.212), ring(0.556, -4.168, a + m * 0.16), 0.013, steel, 0.012, 8);
  }
  for (const side of sides) {
    for (const [z, w, col] of [
      [-4.019, 0.077, steel],
      [-3.912, 0.023, white],
      [-3.62, 0.014, steel],
      [-3.148, 0.021, dark],
      [-3.044, 0.088, steel],
    ]) {
      b.grid(40, 3, (u, v) => cowl(z + w * v, u * PI, s * side, 0.006), col);
    }
    for (let j = 0; j < 11; j++) {
      b.grid(
        7,
        5,
        (u, v) => cowl(-3.241 + v * 0.26, ((j + 0.956 * u) * PI) / 11, side * s, 0.007 + 0.036 * v),
        j % 3 ? light : 0xc4c5c1,
      );
    }
    b.tube([x + s * side * 0.619, 1.687, -3.15], [x + s * side * 0.688, 1.438, -2.718], 0.096, grease, 0.078, 20);
    b.tube([x + s * side * 0.688, 1.438, -2.718], [x + s * side * 0.688, 1.438, -2.711], 0.063, black, 0.061, 20);
  }
  b.tube([x, axisY, -3.997], [x, axisY, -4.232], 0.257, steel, 0.188, 48);
  b.tube([x, axisY, -4.153], [x, axisY, -4.339], 0.156, light, 0.145, 36);
  b.orb([x, axisY, -4.333], 0.144, 0.144, 0.135, steel, 32);
  const blade = new Batch();
  const bands = [
    [0.153, radius - 0.213, 0x34373a],
    [radius - 0.213, radius - 0.168, red],
    [radius - 0.168, radius - 0.101, white],
    [radius - 0.101, radius - 0.043, red],
    [radius - 0.043, radius, 0x33383a],
  ];
  for (let k = 0; k < 3; k++) {
    const a = (tau * k) / 3;
    for (const [lo, hi, col] of bands) {
      blade.grid(
        hi - lo > 0.25 ? 39 : 5,
        20,
        (u, v) => {
          const r = lo + (hi - lo) * u;
          const t = (r - 0.153) / (radius - 0.153);
          const w = (0.071 + 0.052 * sin(PI * t)) * Math.sqrt(Math.max(0.00001, Math.min(1, (1 - t) * 19)));
          const camber = cos(tau * v) * w;
          const chord = camber + 0.012 * sin(t * PI);
          const thickness = (0.018 + 0.007 * (1 - t)) * sin(tau * v),
            twist = 0.794 - 0.582 * t;
          const h = chord * cos(twist) - thickness * sin(twist);
          const l = Math.min(r, Math.sqrt(Math.max(0, radius * radius - h * h)));
          return [l * sin(a) + h * cos(a), l * cos(a) - h * sin(a), chord * sin(twist) + thickness * cos(twist)];
        },
        col,
      );
    }
  }
  let rotor;
  if (moving) {
    spinningPropeller(blade, bands, 3, x, group);
    rotor = group.children.at(-1);
    rotor.userData.rate = tau * (s < 0 ? 18 : 18.125);
  } else {
    rotor = blade.mesh(mat, 'Parked three-blade propeller');
    group.add(rotor);
  }
  rotor.position.set(x, axisY, shaftZ);
  rotor.userData.cyclic = 3;
}
function dorsal(b, tools) {
  const { loft, Batch } = tools;
  const skin = loft(
    new Batch(),
    [
      [-4.973, 4.321, 0.056, 0.024],
      [-4.851, 4.348, 0.841, 0.245],
      [-4.574, 4.387, 1.497, 0.417],
      [-4.075, 4.407, 2.027, 0.574],
      [-3.196, 4.422, 2.464, 0.669],
      [-2.123, 4.433, 2.798, 0.696],
      [-1.266, 4.418, 2.922, 0.689],
      [-0.316, 4.387, 2.934, 0.664],
      [0.937, 4.278, 2.826, 0.596],
      [2.148, 4.153, 2.526, 0.47],
      [3.306, 3.995, 1.973, 0.338],
      [4.038, 3.874, 1.338, 0.228],
      [4.413, 3.804, 0.745, 0.13],
      [4.59, 3.761, 0.01, 0.008],
    ],
    { coated: false, col: 0xcfcfca, n: 112, steps: 13 },
  );
  for (const s of sides) {
    // Split colour at common section vertices rather than overlaying
    // paint on a highly curved surface. The rounded black leading edge
    // follows the local section of the radar housing.
    const at = (u, a) => skin(-4.973 + 9.563 * (1 - cos(PI * u)) * 0.5, a, s);
    const edge = (u) => Math.sqrt(Math.max(0, 1 - (u / 0.326) ** 6.2));
    const band = (amount, rows, first, last, f, g, shade) =>
      b.grid(
        amount,
        rows,
        (r, v) => {
          const u = first + (last - first) * r;
          return at(u, f(u) * (1 - v) + g(u) * v);
        },
        shade,
      );
    const top = (u) => 1.524 - (1.496 - 0.21 * u) * edge(u),
      base = (u) => 1.524 + (1.584 - 0.298 * u) * edge(u);
    for (const [start, end, segments] of [
      [0, 0.326, 124],
      [0.326, 1, 164],
    ]) {
      band(segments, 36, start, end, () => 0, top, 0xe9e7e2);
      if (start === 0) band(segments, 56, start, end, top, base, 0x242328);
      band(segments, 42, start, end, base, () => PI, 0xb7b9b7);
    }
    for (const z of [-2.36, -0.177, 2.422])
      b.grid(2, 69, (u, v) => skin(z + 0.009 * u, PI * v, s, 0.0031), 0xa8acae);
    b.grid(50, 2, (u, v) => skin(-4.973 + 0.0019 * v, PI * u, s, 0.0028), light);
    // Faired pedestal to the spine. Two thin diagonal braces run aft.
    b.tube([s * 0.618, 2.316, 0.872], [s * 1.134, 3.775, 1.562], 0.064, light, 0.048, 17);
  }
  loft(
    b,
    [
      [-2.861, 3.621, 0.041, 0.067],
      [-2.674, 3.241, 0.312, 0.621, 0.79],
      [-2.325, 3.172, 0.509, 0.729, 0.697],
      [-1.137, 3.131, 0.567, 0.791, 0.748],
      [0.015, 3.065, 0.56, 0.833, 0.766],
      [1.196, 3.121, 0.453, 0.777, 0.811],
      [1.629, 3.447, 0.246, 0.414],
      [1.89, 3.615, 0.016, 0.026],
    ],
    { coated: false, col: 0xc2c3bf },
  );
}
function airfoils(b, tools, park, s) {
  const { mirror, foil, wingtip } = tools;
  const centre = 4.136;
  foil(
    b,
    [
      [0.521, 2.673, -2.852, -0.33, 0.218],
      [1.496, 2.677, -2.784, -0.349, 0.217],
      [2.829, 2.691, -2.714, -0.41, 0.209],
      [centre, 2.693, -2.67, -0.483, 0.184],
    ],
    { tf: mirror(s) },
  );
  // The panels turn chordwise and sweep aft against the outside of the pods.
  const tip = park
    ? ([x, y, z]) => [s * (4.267 + y - 2.693), 2.683 + z + 1.638, -1.486 + (x - centre)]
    : mirror(s);
  const panel = foil(
    b,
    [
      [centre, 2.693, -2.67, -0.483, 0.184],
      [6.018, 2.778, -2.551, -0.742, 0.149],
      [8.991, 2.903, -2.389, -1.013, 0.105],
      [halfSpan - 0.29, 2.997, -2.349, -1.143, 0.068],
      [halfSpan - 0.039, 3.016, -2.271, -1.248, 0.046],
      [halfSpan, 3.016, -2.056, -1.492, 0.028],
    ],
    { tf: tip },
  );
  wingtip(b, tip([halfSpan - 0.061, 3.013, -1.683]), s);
  for (const face of sides) {
    b.grid(57, 4, (u, v) => panel(u, 0.02 + 0.118 * v, face, 0.0028), 0x313335);
    b.grid(45, 6, (u, v) => panel(0.064 + 0.885 * u, 0.811 + 0.186 * v, face, 0.003), light);
  }
  b.detail(s < 0 ? 'port upper wing insignia' : 'starboard lower wing insignia', () =>
    b.grid(
      24,
      14,
      (u, v) => panel.plot(7.318 + (u - 0.5) * 1.956, -1.641 + (v - 0.5) * 0.98, -s, 0.0032),
      0xffffff,
      (u, v) => [4 + 631 * u, 1450 + 330 * v],
    ),
  );
  b.tube([s * 4.121, 2.503, -1.711], [s * 4.125, 2.836, -1.538], 0.061, steel, 0.078, 16);
  if (park) {
    for (let j = 0; j < 7; j++) {
      const z = -2.418 + 0.276 * j;
      b.tube([s * 4.064, 2.568, z], [s * 4.132, 2.784, z], 0.037, light, 0.038, 10);
      b.tube([s * 4.125, 2.648, z], [s * 4.222, 2.669, z], 0.052, dark, 0.043, 10);
    }
    b.tube([s * 3.682, 2.609, -1.724], tip([4.209, 2.675, -0.592]), 0.047, steel, 0.027, 16);
    b.tube([s * 3.053, 2.466, -0.324], tip([6.221, 2.773, -1.94]), 0.038, light, 0.034, 14);
  }
  // Dihedral tailplane, paired fins with a short midline end plate.
  foil(
    b,
    [
      [0, 2.611, 4.165, 5.644, 0.103],
      [1.522, 2.82, 4.387, 5.553, 0.091],
      [3.865, 3.188, 4.642, 5.505, 0.064],
      [4.064, 3.22, 4.689, 5.405, 0.04],
    ],
    { tf: mirror(s) },
  );
  const fin = foil(
    b,
    [
      [1.479, 3.575, 5.882, 6.386, 0.043],
      [1.589, 3.584, 5.683, 6.539, 0.078],
      [2.209, 3.591, 5.394, 6.733, 0.101],
      [2.936, 3.611, 5.295, extent, 0.119],
      [3.822, 3.655, 5.397, 6.759, 0.107],
      [4.384, 3.679, 5.531, 6.703, 0.073],
      [178 * inch, 3.688, 5.649, 6.561, 0.036],
    ],
    { vert: true, tf: mirror(s) },
  );
  for (const f of sides) {
    for (const q of [0, 0.962]) b.grid(4, 21, (u, v) => fin(q + 0.038 * u, v, f, 0.004), black);
    b.grid(41, 5, (u, v) => fin(u, 0.006 + 0.059 * v, f, 0.0032), 0x35383b);
  }
  stencil(
    b,
    'AE',
    (u, v) => fin.plot(3.487 + (0.5 - v) * 0.5, 6.06 + s * (0.5 - u) * 0.789, 1, 0.005),
    black,
    14,
    16,
  );
  stencil(
    b,
    'VAW-12',
    (u, v) => fin.plot(2.102 + (0.5 - v) * 0.115, 5.998 + s * (0.5 - u) * 0.649, 1, 0.006),
    black,
    6,
    9,
  );
  return panel;
}
export function tracer(b, g, park, t, group, mat, moving) {
  const { loft, canopy, star, decal, foil } = t;
  const fus = loft(
    b,
    [
      [-extent, 1.633, 0.022, 0.037],
      [-6.692, 1.644, 0.295, 0.238],
      [-6.48, 1.667, 0.521, 0.383],
      [-6.16, 1.735, 0.68, 0.51],
      [-5.841, 1.748, 0.802, 0.616, 0.896],
      [-5.41, 1.764, 0.89, 0.743, 0.821],
      [-4.618, 1.823, 0.939, 0.916, 0.778],
      [-4.027, 1.861, 0.954, 1.009, 0.768],
      [-2.953, 1.886, 0.983, 1.046, 0.805],
      [-1.855, 1.886, 0.991, 1.046, 0.867],
      [-0.176, 1.867, 0.949, 1.005, 0.947],
      [1.027, 1.931, 0.855, 0.918],
      [2.397, 2.001, 0.658, 0.691],
      [3.522, 2.047, 0.486, 0.505],
      [4.523, 2.127, 0.354, 0.372],
      [5.248, 2.187, 0.201, 0.275],
      [5.69, 2.149, 0.056, 0.191],
    ],
    { n: 76 },
  );
  canopy(
    b,
    g,
    [
      [-6.355, 2.134, 0.445, 0.062],
      [-6.168, 2.166, 0.702, 0.372],
      [-5.836, 2.157, 0.849, 0.621],
      [-5.401, 2.154, 0.92, 0.721],
      [-5.096, 2.136, 0.954, 0.791],
      [-4.557, 2.112, 0.956, 0.83],
      [-4.209, 2.147, 0.964, 0.791],
      [-4.114, 2.169, 0.939, 0.72],
    ],
    false,
    park,
  );
  dorsal(b, t);
  const panels = {};
  for (const s of sides) {
    engine(b, s, t, group, mat, moving);
    panels[s] = airfoils(b, t, park, s);

    b.grid(6, 50, (u, v) => fus(-4.008 + u * 0.046, Math.PI * v, s, 0.009), dark);
    for (const [q, c] of [
      [1, steel],
      [0.914, black],
      [0.805, 0x1a2934],
    ]) {
      b.grid(
        11,
        8,
        (u, v) => fus(-3.428 + (u - 0.5) * q * 0.483, 1.448 + (v - 0.5) * q * 0.326, s, 0.008 + (1 - q) * 0.022),
        c,
      );
    }
    b.grid(22, 18, (u, v) => fus(-extent + 0.006 + u * 0.512, 0.008 + 0.67 * v, s, 0.005), 0x24282b);
    // Paired recessed lamps and static ports visible under the glare shield.
    for (const [z, a, r] of [
      [-6.638, 1.286, 0.103],
      [-6.709, 1.858, 0.054],
      [-6.514, 1.869, 0.047],
    ]) {
      for (const [span, rise, col] of [
        [1, 0.006, steel],
        [0.841, 0.011, graphite],
        [0.701, 0.013, r > 0.08 ? 0xb4b9af : black],
      ]) {
        b.grid(
          28,
          5,
          (u, v) =>
            fus(
              z + Math.cos(u * tau) * span * v * r * 0.574,
              a + Math.sin(u * tau) * span * v * r * 3.29,
              s,
              rise,
            ),
          col,
        );
      }
      if (r > 0.08) b.orb(fus(z, a, s, 0.018), 0.038, 0.041, 0.034, 0xf5ecd3, 14);
    }
    decal(b, fus, s, 1.868, 1.48, 1.814, 0.867, star, 0.004);
    const label = (txt, z, y, w, h) =>
      stencil(
        b,
        txt,
        (u, v) => {
          const l = z + s * (0.5 - u) * w,
            k = y + (0.5 - v) * h;
          return [s * (fus.breadth(l, k, s) + 0.0034), k, l];
        },
        black,
        7,
        10,
      );
    label('NAVY', 3.468, 2.018, 1.161, 0.232);
    label('USS ENTERPRISE', 3.261, 2.266, 1.346, 0.09);
  }
  foil(
    b,
    [
      [2.224, 0, 3.334, 5.557, 0.104],
      [2.613, 0, 4.816, 5.532, 0.092],
      [3.084, 0, 5.253, 5.5, 0.033],
    ],
    { vert: true, paint: false, col: light },
  );
  // Tail bumper and small solid wheel, clear of the deck at rest.
  b.tube([0, 1.872, 4.016], [0, 1.064, 4.333], 0.043, steel, 0.036, 14);
  b.tube([-0.036, 1.081, 4.319], [0.036, 1.081, 4.319], 0.09525, black, 0.09525, 24);
  return {
    fus,
    panels,
    modex: (z, y, s, d) => [s * (fus.breadth(z, y, s) + d + 0.007), y, z],
    num: [-5.516, 1.744, 0.813, 0.327],
    gear: [0, -6.234, 1.408, 9 * inch, axleX, -1.947, 1.497, 17 * inch],
    hook: [1.142, 2.09, 5.435, 0.955],
  };
}
export function tracerID(b, specs, digits, door, gear, mat) {
  // Hinged front door travels with the oleo during retraction. The two
  // numerals read left to right facing aft, looking at the aircraft nose.
  const face = (u, v) => [(0.5 - u) * (0.412 - 0.105 * v), -0.016 - 0.421 * v, -0.452 + 0.092 * v];
  door.grid(4, 4, face, white);
  for (const u of [0, 1]) door.tube(face(u, 0), face(u, 1), 0.007, steel, 0.007, 8);
  door.tube(face(0, 1), face(1, 1), 0.007, steel, 0.007, 8);
  door.detail('forward door numerals', () =>
    stencil(
      door,
      digits.slice(-2),
      (u, v) => [(0.5 - u) * 0.257, -0.115 - 0.16 * v, -0.435 + 0.035 * v],
      black,
      5,
      7,
    ),
  );
  gear.add(door.mesh(mat, 'Door code'));

  b.detail('starboard upper wing code', () => {
    stencil(
      b,
      'AE ' + digits,
      (u, v) => specs.panels[1].plot(7.261 + (u - 0.5) * 2.41, -1.702 + (v - 0.5) * 0.508, 1, 0.004),
      black,
      6,
      9,
    );
  });
  b.detail('port lower wing code', () =>
    stencil(
      b,
      'AE ' + digits,
      (u, v) => specs.panels[-1].plot(7.261 + (u - 0.5) * 2.41, -1.702 + (v - 0.5) * 0.508, -1, 0.004),
      black,
      6,
      9,
    ),
  );
}
