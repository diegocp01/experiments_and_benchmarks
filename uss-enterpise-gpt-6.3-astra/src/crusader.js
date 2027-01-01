// VF-33 F-8E and VFP-62 RF-8A. US Navy NAVAIR 00-110AF8-5, descriptive arrangement.
// The wing is a separate rigid assembly pivoting around the rear spar.
// The photographic airframe has a flat-sided, flat-bottomed camera
// compartment. In the Cannes photos dark red protective panels cover
// the side windows while the aeroplane is parked on deck.
function opticalBay(b, fus, s, park, loft) {
  const side = (z, h, d) => [s * (fus.breadth(z, h, s) + d), h, z];
  // The flat faces are mounted through the outer skin. Surround the
  // lenses with a continuous metal lip and a small rubber gasket.
  const plate = (z, h, w, H, fn) => {
    const at = (u, v, x, dx = 0, dy = 0) => fn(z + (u - 0.5) * (w + 2 * dx), h + (v - 0.5) * (H + 2 * dy), x);
    for (const [margin, d, col] of [
      [0.031, 0.003, 0x7a8081],
      [0.022, 0.006, 0xe0ded9],
      [0.008, 0.009, 0x1d1d1f],
      [0, 0.013, park ? 0x8e2727 : 0x16222f],
    ]) {
      b.grid(16, 12, (u, v) => at(u, v, d, margin, margin), col);
    }
    if (park) {
      b.grid(7, 8, (u, v) => at(0.069 + u * 0.862, 0.062 + v * 0.876, 0.015), 0xa73432);
      b.grid(9, 2, (u, v) => at(0.31 + u * 0.38, 0.456 + v * 0.071, 0.017), 0xc45844);
    } else {
      for (const [r, k, c] of [
        [0.435, 0.014, 0x353940],
        [0.366, 0.016, 0x141923],
        [0.329, 0.018, 0x233443],
        [0.246, 0.021, 0x161c21],
        [0.185, 0.022, 0x0e171e],
      ]) {
        b.grid(
          42,
          6,
          (u, v) =>
            at(
              0.5 + ((v * r * Math.min(w, H)) / w) * Math.sin(2 * Math.PI * u),
              0.5 + ((v * r * Math.min(w, H)) / H) * Math.cos(2 * Math.PI * u),
              k,
            ),
          c,
        );
      }
      b.grid(11, 9, (u, v) => at(0.238 + u * 0.356, 0.262 + u * 0.106 + v * 0.182, 0.023), 0x334858);
      b.grid(12, 3, (u, v) => at(0.12 + u * 0.76, 0.813 - 0.246 * u + v * 0.023, 0.024), 0x445364);
    }
    for (const x of [-0.014 / w, 1 + 0.014 / w])
      for (let j = 0; j < 6; j++) b.orb(at(x, 0.035 + 0.184 * j, 0.011), 0.0045, 0.005, 0.005, 0x383d42, 6);
  };
  for (const [z, w] of [
    [-4.01, 0.39],
    [-2.68, 0.271],
  ]) {
    plate(z, 1.323, w, 0.362, side);
    plate(z, 0.306, w, 0.372, (q, x, d) => {
      let lo = 1.53,
        hi = 3.14;
      for (let j = 0; j < 12; j++) {
        const m = (lo + hi) * 0.5;
        if (Math.abs(fus(q, m, s)[0]) > x) lo = m;
        else hi = m;
      }
      return [s * x, fus(q, (lo + hi) * 0.5, s)[1] - d, q];
    });
  }
  if (s === 1) {
    loft(
      b,
      [
        [-5.755, 1.155, 0.039, 0.037],
        [-5.657, 1.109, 0.149, 0.115, 0.756],
        [-5.313, 1.071, 0.249, 0.179, 0.685],
        [-5.047, 1.057, 0.256, 0.148, 0.632],
        [-4.725, 1.041, 0.14, 0.091, 0.865],
        [-4.638, 1.042, 0.009, 0.011],
      ],
      { coated: false, col: 0xe8e6dc },
    );
    b.orb([0, 1.013, -5.502], 0.133, 0.082, 0.174, park ? 0x9d3735 : 0x162435, 24);
  }
}

export function crusader(b, g, park, tools) {
  const {
    loft,
    foil,
    fold,
    mirror,
    inlet,
    exhaust,
    wingtip,
    canopy,
    decal,
    star,
    navy,
    ship,
    warning,
    fairing,
    Batch,
  } = tools;
  const sides = [-1, 1],
    alloy = 0xadb1ae,
    steel = 0x737c7c,
    ash = 0xc0bebb,
    dark = 0x34383a,
    rubber = 0x1c2121;
  const photo = b.type === 'RF8';
  const body = [
    [-8.302625, 2.448, 0, 0],
    [-8.25, 2.451, 0.051, 0.041],
    [-8.07, 2.47, 0.151, 0.113],
    [-7.831, 2.49, 0.249, 0.192],
    [-7.554, 2.51, 0.331, 0.251],
    [-7.263, 2.512, 0.41, 0.326],
    [-6.959, 2.464, 0.451, 0.394],
    [-6.746, 2.352, 0.493, 0.52],
    [-6.408, 2.103, 0.57, 0.791, 0.813],
    [-6.063, 2.036, 0.605, 0.927, 0.805],
    [-5.625, 2.054, 0.622, 0.956, 0.832],
    [-4.791, 2.056, 0.653, 0.999, 0.822],
    [-4.176, 2.048, 0.672, 1.03, 0.767],
    [-3.521, 2.021, 0.687, 1.019, 0.825],
    [-2.74, 1.94, 0.745, 1.011, 0.831],
    [-2.049, 1.871, 0.758, 0.952, 0.766],
    [-1.485, 1.822, 0.76, 0.874, 0.748],
    [-0.925, 1.788, 0.794, 0.852, 0.787],
    [-0.154, 1.759, 0.824, 0.81, 0.839],
    [0.831, 1.716, 0.816, 0.793, 0.84],
    [1.804, 1.677, 0.77, 0.759, 0.892],
    [2.66, 1.642, 0.744, 0.716, 0.887],
    [3.868, 1.586, 0.697, 0.684, 0.942],
    [5.391, 1.51, 0.655, 0.65],
    [6.918, 1.435, 0.593, 0.573],
    [7.283, 1.42, 0.548, 0.537],
  ];
  if (photo) {
    body.splice(
      0,
      7,
      [-8.232775, 2.476, 0.013, 0.014],
      [-8.178, 2.483, 0.072, 0.055],
      [-8.043, 2.486, 0.148, 0.11],
      [-7.81, 2.491, 0.212, 0.169],
      [-7.438, 2.493, 0.285, 0.24],
      [-7.193, 2.499, 0.343, 0.277],
      [-6.959, 2.434, 0.397, 0.348],
    );
    for (const row of body) {
      if (row[0] < -5.7 || row[0] > -0.16) continue;
      const w = Math.min(1, (row[0] + 5.742) * 0.649, (-0.226 - row[0]) * 0.519);
      row[4] -= 0.352 * w;
      row[1] -= 0.004 * w;
      row[3] += 0.046 * w;
      row[2] += 0.039 * w;
    }
  }
  const fus = loft(b, body);
  // Separate radome, ventral inlet with a rolled lip, IR blister and
  // gun troughs. The inlet duct intersects the upper body aft of the rim.
  inlet(b, 1, 0, 1.721, -7.576, 0.515, 0.518, 0.886, 0, 0.058, 0xc94435, 0.319);
  const chin = loft(b, [
    [-7.257, 1.721, 0.515, 0.518, 0.886],
    [-7.022, 1.69, 0.54, 0.526, 0.866],
    [-6.786, 1.654, 0.563, 0.542, 0.857],
    [-6.266, 1.662, 0.594, 0.558, 0.819],
    [-5.537, 1.715, 0.602, 0.604, 0.866],
    [-5.002, 1.747, 0.59, 0.592, 0.861],
  ]);
  if (!photo) {
    fairing(b, 1, 0, 2.778, -7.101, 0.997, dark, 0.103);
    b.orb([0, 2.815, -6.998], 0.063, 0.052, 0.063, 0x445e64, 24);
  }
  for (const s of sides) {
    for (const z of [-7.602, -7.113, -6.925])
      b.grid(42, 1, (u, v) => fus(z + 0.007 * v, Math.PI * u, s, 0.001), steel);
    if (photo) opticalBay(b, fus, s, park, loft);
    else
      for (const [z, h] of [
        [-5.997, 1.626],
        [-5.671, 1.851],
      ]) {
        const stripe = (u, v, d = 0.0015) =>
          fus(z + u * 0.83, h + (v - 0.5) * 0.104 * Math.sin(Math.PI * u) ** 0.42, s, d);
        b.grid(24, 7, stripe, 0x686962);
        b.grid(16, 6, (u, v) => stripe(0.19 + u * 0.78, 0.145 + v * 0.71, 0.003), 0x282b2a);
        b.grid(10, 5, (u, v) => stripe(0.721 + u * 0.24, 0.21 + v * 0.58, 0.004), rubber);
      }
    // Angled vents around the main gear doors, flush antenna housings.
    for (let j = 0; j < 7; j++) {
      const z = -2.388 + 0.057 * j;
      b.grid(4, 5, (u, v) => fus(z + u * 0.039 + 0.038 * v, 1.28 + 0.155 * v, s, 0.002), 0x484c4b);
    }
    fairing(b, s, 0.754, 1.568, -0.66, 3.643, ash, 0.128);
    fairing(b, s, 0.641, 1.82, 3.656, 2.645, steel, 0.054);
    if (photo)
      b.grid(
        40,
        16,
        (u, v) => {
          const z = -3.415 + s * (0.5 - u) * 1.756,
            y = 2.088 + (0.5 - v) * 0.885;
          return [s * (fus.breadth(z, y, s) + 0.0034), y, z];
        },
        0xffffff,
        (u, v) => [star[0] + star[2] * u, star[1] + star[3] * v],
      );
    else decal(b, fus, s, -3.071, 1.246, 1.559, 0.756, star);
    decal(b, fus, s, photo ? 4.868 : 3.532, 1.466, photo ? 1.328 : 1.729, 0.535, navy);
    decal(b, fus, s, photo ? 1.269 : 3.686, 1.07, 1.985, 0.23, ship);
    decal(b, fus, s, -5.687, 1.057, 0.348, 0.286, warning);
  }
  canopy(
    b,
    g,
    [
      [-6.603, 2.776, 0.174, 0.071],
      [-6.361, 2.783, 0.298, 0.194],
      [-5.943, 2.799, 0.414, 0.421],
      [-5.613, 2.814, 0.462, 0.532],
      [-5.21, 2.828, 0.467, 0.566],
      [-4.786, 2.834, 0.465, 0.537],
      [-4.412, 2.846, 0.445, 0.459],
      [-4.081, 2.866, 0.397, 0.313],
      [-3.657, 2.929, 0.281, 0.123],
      [-3.443, 2.978, 0.186, 0.011],
    ],
    false,
    park,
  );
  exhaust(b, 0, 1.416, 7.852, 0.525);
  foil(
    b,
    [
      [1.957, 0, 2.141, 7.357, 0.126],
      [2.15, 0, 2.973, 7.35, 0.117],
      [2.49, 0, 4.311, 7.372, 0.095],
      [2.796, 0, 4.94, 7.493, 0.087],
      [4.287, 0, 6.834, 8.11, 0.058],
      [4.695, 0, 7.321, 8.302625, 0.043],
      [4.80314, 0, 7.559, 8.267, 0.039],
    ],
    { vert: true },
  );
  b.tube([0, 4.742, 7.44], [0, 4.742, 8.22], 0.051, 0x353235, 0.041, 14);
  for (const s of sides) {
    foil(
      b,
      [
        [0.39, 1.581, 4.606, 6.918, 0.078],
        [0.845, 1.555, 5.108, 7.01, 0.07],
        [2.676, 1.435, 7.182, 7.798, 0.041],
        [2.761, 1.419, 7.281, 7.75, 0.026],
      ],
      { tf: mirror(s) },
    );
    if (!photo) {
      // Two canted ventral strakes, characteristic of the later Crusaders.
      foil(
        b,
        [
          [0.445, 0.696, 3.874, 6.18, 0.018],
          [0.574, 0.616, 3.645, 6.104, 0.024],
          [0.96, 0.307, 3.038, 5.796, 0.043],
          [1.1, 0.288, 2.79, 5.619, 0.044],
        ],
        { vert: true, tf: mirror(s), paint: false, col: 0xe0ded1 },
      );
      b.tube([s * 0.693, 0.462, 3.854], [s * 0.683, 0.476, 6.133], 0.014, alloy, 0.009);
    }
    b.tube([s * 0.655, 1.804, 3.856], [s * 0.65, 1.694, 5.112], 0.026, steel, 0.019);
  }
  // A common physical hinge for both halves keeps the centre seal closed
  // when the wing rises. The folded aircraft on deck have incidence down.
  const w = new Batch();
  loft(w, [
    [-1.993, 2.587, 0.027, 0.036],
    [-1.739, 2.597, 0.476, 0.183],
    [-1.372, 2.578, 0.686, 0.237],
    [-0.945, 2.536, 0.777, 0.247, 0.651],
    [0.561, 2.421, 0.801, 0.201, 0.604],
    [1.94, 2.296, 0.628, 0.179, 0.675],
    [2.945, 2.215, 0.395, 0.098],
    [3.667, 2.195, 0.055, 0.038],
  ]);
  for (const s of sides) {
    const xh = 3.3535,
      yh = 2.239;
    const tf = mirror(s),
      tip = fold(xh, yh, s, park ? (Math.PI * 95.37) / 180 : 0);
    foil(
      w,
      [
        [0.006, 2.583, -1.876, 3.542, 0.134],
        [0.722, 2.559, -1.543, 3.511, 0.13],
        [1.093, 2.52, -1.136, 3.571, 0.124],
        [1.938, 2.424, -0.207, 3.899, 0.106],
        [xh, yh, 1.337, 4.518, 0.081],
      ],
      { tf, flip: true, insignia: s < 0, panel: 'inner' },
    );
    foil(
      w,
      [
        [xh, yh, 1.337, 4.518, 0.081],
        [3.451, 2.231, 1.441, 4.532, 0.075],
        [3.469, 2.23, 1.632, 4.538, 0.071],
        [5.278, 2.049, 3.533, 5.266, 0.044],
        [5.433, 2.039, 3.768, 5.196, 0.036],
        [5.4356, 2.038, 3.945, 5.172, 0.029],
      ],
      { tf: tip, panel: 'outer' },
    );
    wingtip(w, tip([5.3846, 2.043, 3.931]), s);
    for (let j = 0; j < 11; j++) {
      const z = 1.552 + 0.245 * j;
      w.tube([s * xh, 2.287, z], [s * xh, 2.287, z + 0.21], 0.032, j % 2 ? alloy : steel, 0.032, 10);
      w.tube([s * xh, 2.287, z + 0.081], [s * xh, 2.287, z + 0.091], 0.038, dark, 0.038, 12);
    }
    // Recess and hydraulic jack showing below the moving leading edge.
    b.tube([s * 0.427, 2.282, -1.055], [s * 0.427, 2.606, -1.055], 0.086, steel, 0.083, 14);
    w.tube([s * 0.427, 2.503, -1.055], [s * 0.427, 1.853, -1.055], 0.049, alloy, 0.049, 16);
    w.tube([s * 0.463, 2.366, 1.927], [s * 0.463, 2.358, 2.998], 0.041, steel, 0.049);
  }
  return {
    fus,
    chin,
    wing: w,
    modex: photo
      ? (z, y, s, d) => [s * (Math.max(fus.breadth(z, y, s), chin.breadth(z, y, s)) + d), y, z]
      : undefined,
    num: photo ? [-6.031, 2.347, 0.713, 0.431] : [-5.426, 1.392, 0.775, 0.285],
    single: true,
    gear: [0, -3.938333, 1.255, 0.266, 1.4732, 1.802067, 1.225, 0.37],
    hook: [0.983, 4.092, 7.568, 0.747],
  };
}
