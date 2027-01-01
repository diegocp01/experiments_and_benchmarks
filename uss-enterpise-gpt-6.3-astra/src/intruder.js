// Grumman A-6E TRAM (NAVAIR, November 1979) and EA-6B (December 1971).
// The airframes share an aft structure. The longer front fuselage changes
// the nose profile, crew stations and canopy. All station values are metres.
const { sin, cos, PI } = Math,
  tau = PI * 2,
  sides = [-1, 1];
const steel = 0x687174,
  dark = 0x30373a,
  ash = 0xa2abae,
  chalk = 0xc9ced0,
  white = 0xe1e3dd;
function jetPipe(b, s, z0) {
  // Short fixed tailpipes below the wing roots. They have no reheat petals.
  const p = (a, z, r) => [s * (1.126 + 0.05 * z + r * cos(a)), 1.373 - 0.123 * z + r * sin(a), z0 + z];
  const rings = [
    [-0.31, 0.389, 0x848689],
    [-0.184, 0.39, 0x6f716e],
    [-0.18, 0.394, 0xb7ae94],
    [-0.161, 0.394, 0x716d66],
    [-0.15, 0.385, 0x7c7365],
    [-0.02, 0.381, 0x8b8782],
    [-0.013, 0.384, 0xc0b8af],
    [0, 0.382, 0xbab2a3],
    [0, 0.363, 0x746a62],
    [-0.047, 0.359, 0x605545],
    [-0.331, 0.315, 0x47413b],
    [-0.463, 0.277, 0x282727],
    [-0.471, 0.01, 0x121414],
  ];
  b.grid(
    72,
    rings.length - 1,
    (u, t) => {
      const [z, r] = rings[Math.round(t * (rings.length - 1))];
      return p(u * tau, z, r);
    },
    (u, t) => rings[Math.round(t * (rings.length - 1))][2],
  );
  for (let i = 0; i < 26; i++) {
    const a = (i * tau) / 26;
    b.grid(3, 3, (u, v) => p(a + 0.019 * u, -0.053 - 0.271 * v, 0.358 - 0.046 * v), 0x362d28);
    b.orb(p(a, -0.026, 0.38), 0.006, 0.006, 0.0055, 0xb4aba3, 6);
  }
}
function kitPod(b, tools, s, x, z) {
  // Rounded electronic-warfare pod with separate fairings, a turbine,
  // small fairing windows, belly seams and a dark mounting collar.
  const { loft } = tools,
    y = 1.112;
  const skin = loft(
    b,
    [
      [-2.064, 0.035],
      [-2.009, 0.117],
      [-1.914, 0.183],
      [-1.721, 0.204],
      [-1.47, 0.207],
      [-0.983, 0.213],
      [0.935, 0.213],
      [1.29, 0.2],
      [1.639, 0.197],
      [1.782, 0.162],
      [1.904, 0.086],
      [1.923, 0],
    ].map(([d, r]) => [z + d, y, r, r, 1, s * x]),
    { coated: 'tank' },
  );
  for (const f of sides) {
    for (const d of [-1.747, -1.137, -0.503, 0.765, 1.181, 1.674]) {
      b.grid(30, 1, (u, v) => skin(z + d + 0.008 * v, u * PI, f, 0.002), steel);
    }
    for (const [d, h, l, col] of [
      [-1.677, 1.42, 0.498, dark],
      [-1.658, 1.481, 0.457, 0x837951],
      [1.207, 1.442, 0.417, 0x464139],
    ]) {
      b.grid(12, 3, (u, v) => skin(z + d + l * u, h + v * 0.295, f, 0.0031 + (col === dark ? 0 : 0.001)), col);
    }
    for (let i = 0; i < 10; i++)
      b.grid(2, 6, (u, v) => skin(z - 0.946 + 0.022 * i + 0.012 * u, 1.185 + v * 0.237, f, 0.002), 0x555d5e);
    b.grid(9, 1, (u, v) => skin(z + 0.791 + 0.363 * u, 2.141 + v * 0.051, f, 0.002), dark);
  }
  b.tube([x * s, y, z - 2.025], [x * s, y, z - 2.182], 0.062, 0x676766, 0.028, 16);
  b.tube([x * s, y, z - 2.174], [x * s, y, z - 2.248], 0.036, 0x8f9189, 0.008, 16);
  for (const f of sides) {
    b.grid(
      13,
      6,
      (u, v) => {
        const angle = f * 0.788 + (v - 0.5) * 0.155 * (1 - u * 0.6);
        return [
          s * (x + f * (0.019 + u * 0.183)),
          y + f * ((v - 0.5) * (0.063 - 0.024 * u) + 0.027 * u),
          z - 2.161 + f * (v - 0.5) * 0.038 * cos(angle),
        ];
      },
      0x383939,
    );
    b.tube(
      [s * (x + f * 0.176), y + f * 0.023, z - 2.161],
      [s * (x + f * 0.196), y + f * 0.026, z - 2.161],
      0.021,
      0xbcad74,
      0.019,
      10,
    );
  }
}
export function intruder(b, g, park, tools, prowler) {
  const { loft, foil, mirror, fold, inlet, wingtip, canopy, decal, star, navy, ship, warning, fairing, tank } =
    tools;
  const half = prowler ? (712.5 * 0.0254) / 2 : (54.75 * 0.3048) / 2,
    shift = half - (54.75 * 0.3048) / 2,
    high = prowler ? 16.25 * 0.3048 : (16 + 2 / 12) * 0.3048,
    span = (53 * 0.3048) / 2,
    split = ((prowler ? 299 : 304) * 0.0254) / 2 - (prowler ? 0.10116 : 0.0995);
  const fore = (z) => z - shift,
    rear = (z) => z + shift;
  const fus = loft(b, [
    [-half, 2.091, 0, 0],
    [fore(-8.307), 2.088, 0.188, 0.157],
    [fore(-8.211), 2.085, 0.327, 0.278],
    [fore(-8.008), 2.084, 0.492, 0.438],
    [fore(-7.631), 2.09, 0.637, 0.57],
    [fore(-7.111), 2.073, 0.769, 0.718],
    [fore(-6.74), 2.063, 0.825, 0.788, 0.921],
    [fore(-6.322), 2.068, 0.853, 0.809, 0.866],
    [fore(-5.846), 2.041, 0.878, 0.846, 0.84],
    [fore(-5.349), 2.022, 0.884, 0.855, 0.81],
    ...(prowler
      ? [
          [-5.41, 1.987, 0.902, 0.878, 0.8],
          [-4.708, 1.974, 0.892, 0.911, 0.826],
        ]
      : []),
    [rear(-4.799), 1.978, 0.919, 0.868, 0.788],
    [rear(-4.291), 1.984, 0.932, 0.93, 0.829],
    [rear(-3.618), 2.038, 0.969, 1.046, 0.895],
    [rear(-2.988), 2.063, 0.998, 1.089, 0.892],
    [rear(-1.994), 2.033, 0.995, 1.041, 0.92],
    [rear(-0.897), 2.045, 0.963, 0.976, 0.811],
    [rear(0.333), 2.034, 0.887, 0.923, 0.84],
    [rear(1.821), 2.07, 0.791, 0.846, 0.86],
    [rear(3.161), 2.072, 0.722, 0.751, 0.9],
    [rear(4.139), 2.079, 0.639, 0.656, 0.927],
    [rear(5.595), 2.136, 0.534, 0.517],
    [rear(6.938), 2.184, 0.413, 0.409],
    [rear(7.801), 2.206, 0.254, 0.282],
    [rear(8.126), 2.226, 0.132, 0.173],
    [half - 0.021, 2.235, 0.056, 0.062],
    [half, 2.236, 0, 0],
  ]);
  canopy(
    b,
    g,
    [
      [fore(-6.768), 2.808, 0.26, 0.065],
      [fore(-6.577), 2.773, 0.428, 0.173],
      [fore(-6.155), 2.67, 0.704, 0.542],
      [fore(-5.855), 2.627, 0.785, 0.692],
      [fore(-5.494), 2.618, 0.816, 0.753],
      [fore(-5.21), 2.644, 0.816, 0.75],
      ...(prowler
        ? [
            [-5.397, 2.661, 0.824, 0.743],
            [-4.918, 2.682, 0.817, 0.698],
            [-4.491, 2.703, 0.811, 0.623],
          ]
        : []),
      [rear(-4.694), 2.711, 0.797, 0.664],
      [rear(-4.197), 2.789, 0.717, 0.536],
      [rear(-3.627), 2.901, 0.561, 0.348],
      [rear(-3.009), 3.028, 0.273, 0.08],
    ],
    prowler,
    park,
  );
  for (const s of sides) {
    for (const [z, w, c] of [
      [-6.857, 0.012, steel],
      [-6.811, 0.009, 0xb5b5a9],
      [-7.635, 0.008, 0x838786],
    ]) {
      b.grid(51, 2, (u, v) => fus(fore(z) + w * v, PI * u, s, 0.002), c);
    }
    b.grid(
      26,
      14,
      (u, v) => fus(fore(-7.937 + 1.184 * u), (0.086 + 0.556 * sin(u * 1.487)) * v, s, 0.0023),
      0x414747,
    );
    decal(b, fus, s, fore(-5.895), 1.162, 0.296, 0.208, warning);
    decal(b, fus, s, rear(3.843), 1.479, 1.383, 0.522, navy);
    decal(b, fus, s, rear(3.856), 1.113, 1.466, 0.163, ship);
    decal(b, fus, s, rear(2.425), 1.391, 1.126, 0.687, star);
    // Inward-curving lower lips, splitters and bifurcated nacelles.
    const x = 0.986,
      face = rear(-5.961);
    inlet(b, s, x, 1.796, face, 0.324, 0.633, 0.885, 0.116, -0.051, 0xb35348, 0.292);
    const duct = loft(b, [
      [face + 0.292, 1.796, 0.324, 0.633, 0.885, s * x],
      [rear(-5.4), 1.77, 0.368, 0.659, 0.913, s * 1.013],
      [rear(-4.976), 1.718, 0.452, 0.702, 0.871, s * 1.03],
      [rear(-4.329), 1.657, 0.523, 0.761, 0.825, s * 1.036],
      [rear(-3.814), 1.592, 0.57, 0.741, 0.818, s * 1.031],
      [rear(-2.943), 1.535, 0.623, 0.701, 0.793, s * 1.007],
      [rear(-1.87), 1.488, 0.692, 0.686, 0.804, s * 0.953],
      [rear(-0.385), 1.474, 0.719, 0.682, 0.832, s * 0.934],
      [rear(0.837), 1.449, 0.637, 0.613, 0.858, s * 0.993],
      [rear(1.577), 1.425, 0.529, 0.519, 0.932, s * 1.069],
      [rear(1.99), 1.411, 0.413, 0.408, 0.977, s * 1.105],
      [rear(2.041), 1.402, 0.388, 0.389, 1, s * 1.115],
    ]);
    b.tube([s * 0.889, 2.405, face - 0.019], [s * 0.774, 1.224, face + 0.097], 0.025, steel, 0.023, 12);
    for (let j = 0; j < 7; j++)
      b.grid(
        5,
        4,
        (u, v) => duct(rear(-4.614) + u * 0.039 + 0.048 * v + 0.062 * j, 1.123 + 0.401 * v, s, 0.0021),
        0x4e5558,
      );
    for (const z of [-3.73, -0.6, 0.658, 1.459])
      b.grid(32, 2, (u, v) => duct(rear(z) + 0.009 * v, u * PI, s, 0.0015), steel);
    jetPipe(b, s, rear(2.358));
    // Twin triangular wing-root strakes and the fixed inboard panel.
    const tf = mirror(s),
      hingeY = 2.048;
    const angle = park ? (prowler ? 2.509 : 2.521) : 0;
    const tip = fold(split, hingeY, s, angle);
    foil(
      b,
      [
        [0.753, 2.34, rear(-5.389), rear(1.412), 0.191],
        [1.339, 2.296, rear(-3.771), rear(1.657), 0.179],
        [1.529, 2.26, rear(-3.236), rear(1.65), 0.16],
        [1.636, 2.235, rear(-3.16), rear(1.641), 0.151],
        [1.723, 2.224, rear(-2.843), rear(1.636), 0.149],
        [split, 1.981, rear(-1.767), rear(1.945), 0.117],
      ],
      { tf },
    );
    foil(
      b,
      [
        [split, 1.981, rear(-1.767), rear(1.945), 0.117],
        [6.449, 1.853, rear(-0.411), rear(2.28), 0.078],
        [7.283, 1.81, rear(0.011), rear(2.382), 0.065],
        [7.423, 1.792, rear(-0.156), rear(2.407), 0.062],
        [7.695, 1.773, rear(-0.003), rear(2.442), 0.057],
        [7.898, 1.758, rear(0.518), rear(2.466), 0.049],
        [8.054, 1.747, rear(1.264), rear(2.467), 0.042],
        [span, 1.745, rear(1.671), rear(2.436), 0.037],
      ],
      { tf: tip, insignia: s < 0, flip: true },
    );
    wingtip(b, tip([8.024, 1.745, rear(1.739)]), s);
    // Fold joint, hand access panels and vents in the moving substrate.
    for (let j = 0; j < 13; j++) {
      const z = rear(-1.59) + j * 0.261;
      b.tube([s * split, hingeY, z], [s * split, hingeY, z + 0.218], 0.029, j % 3 ? ash : steel, 0.028, 14);
      b.tube([s * split, hingeY, z + 0.116], [s * split, hingeY, z + 0.145], 0.032, steel, 0.032, 14);
      if (j % 3 === 2) {
        const a = tip([split + 0.159, 2.072, z]);
        b.tube([s * split, hingeY, z], a, 0.032, ash, 0.017, 8);
      }
    }
    // Main wing pylon fairings. The radio pods on the Prowler are
    // visual models and remain attached throughout the sortie.
    for (const [i, dx] of [2.396, 3.501].entries()) {
      const z = rear(-1.412 + 0.25 * i),
        y = 1.558;
      foil(
        b,
        [
          [y, dx, z - 1.029, z + 1.409, 0.049],
          [2.097 - 0.087 * i, dx, z - 0.742, z + 1.161, 0.081],
        ],
        { tf, vert: true, rack: true, paint: false },
      );
      b.tube([s * dx, y, z - 0.986], [s * dx, y, z + 1.327], 0.046, steel, 0.042, 12);
      if (prowler && i === 1) {
        foil(
          b,
          [
            [1.238, dx, z - 0.831, z + 1.209, 0.04],
            [y + 0.03, dx, z - 0.969, z + 1.351, 0.059],
          ],
          { tf, vert: true, rack: true, paint: false },
        );
        kitPod(b, tools, s, dx, z - 0.193);
      } else if (prowler && !park && i === 0) {
        tank(b, s * dx, 1.038, z - 0.367, 0.299, 4.296);
      } else {
        for (const t of [-0.569, 0.171, 0.849])
          b.tube([s * dx - 0.094, y - 0.013, z + t], [s * dx + 0.094, y - 0.013, z + t], 0.023, dark, 0.023, 8);
      }
    }
    // All-moving slab tail, 244 in on the SAC drawing.
    foil(
      b,
      [
        [0.055, 2.161, rear(5.119), rear(7.499), 0.124],
        [0.694, 2.187, rear(5.619), rear(7.645), 0.116],
        [2.558, 2.206, rear(6.796), rear(8.048), 0.068],
        [2.991, 2.21, rear(7.081), rear(8.14), 0.048],
        [3.099, 2.211, rear(7.353), rear(8.172), 0.033],
      ],
      { tf },
    );
    fairing(b, s, 0.514, 2.471, rear(4.43), 0.72, steel, 0.071);
    b.tube([s * 0.337, 2.509, rear(5.313)], [s * 0.258, 2.498, rear(6.333)], 0.021, steel, 0.017, 8);
  }
  // Fixed refuelling probe ahead of the wide windscreen.
  const probe = [
    [0, 2.661, fore(-6.93)],
    [0, 3.113, fore(-7.021)],
    [0, 3.312, fore(-7.312)],
    [0, 3.357, fore(-7.713)],
  ];
  for (let i = 1; i < probe.length; i++) {
    b.tube(probe[i - 1], probe[i], i === 1 ? 0.072 : 0.049, ash, i === 1 ? 0.049 : 0.047, 16);
    b.orb(probe[i], 0.049, 0.047, 0.052, steel, 16);
  }
  b.tube(probe[3], [0, 3.36, fore(-7.912)], 0.064, dark, 0.058, 20);
  if (prowler) {
    foil(
      b,
      [
        [2.357, 0, rear(3.636), rear(8.24), 0.14],
        [2.794, 0, rear(5.058), rear(8.249), 0.122],
        [4.337, 0, rear(6.021), rear(7.893), 0.091],
        [high - 0.186, 0, rear(6.471), rear(7.82), 0.069],
      ],
      { vert: true },
    );
    loft(
      b,
      [
        [rear(5.625), 4.539, 0, 0],
        [rear(5.832), 4.583, 0.212, 0.207],
        [rear(6.233), 4.601, 0.256, 0.306],
        [rear(6.987), 4.622, 0.274, high - 4.622],
        [rear(7.633), 4.62, 0.245, 0.292],
        [rear(7.873), 4.618, 0.179, 0.231],
        [rear(7.924), 4.62, 0.042, 0.068],
      ],
      { coated: false, col: 0x8a939a },
    );
    for (const s of sides)
      for (const y of [3.368, 3.784]) {
        fairing(b, s, 0.107, y, rear(6.64), 0.74, ash, 0.058);
      }
    b.orb([0, 1.274, fore(-6.621)], 0.176, 0.195, 0.226, steel);
  } else {
    foil(
      b,
      [
        [2.424, 0, 3.44, 8.24, 0.14],
        [2.716, 0, 4.776, 8.274, 0.13],
        [4.48, 0, 6.135, 7.751, 0.076],
        [4.85, 0, 6.48, 7.675, 0.06],
        [high, 0, 6.779, 7.594, 0.045],
      ],
      { vert: true },
    );
    for (const s of sides) fairing(b, s, 0.087, 4.356, 6.801, 0.91, steel, 0.082);
    // TRAM ball, under-nose fairing and circular optical windows.
    b.orb([0, 1.291, -6.702], 0.224, 0.217, 0.238, ash, 32);
    b.orb([0, 1.163, -6.704], 0.172, 0.156, 0.179, 0x53585b, 36);
    for (const s of sides) b.orb([0.064 * s, 1.121, -6.863], 0.048, 0.049, 0.022, 0x263336, 20);
    if (!park) tank(b, 0, 0.632, -0.646, 0.297, 4.219);
  }
  const nose = -6.143 + shift;
  return {
    fus,
    num: [fore(-6.475), 1.572, 0.715, 0.409],
    gear: [0, nose, 1.239, 0.254, 1.65735, nose + 206.11 * 0.0254, 2.042, 0.4572],
    hook: [1.329, rear(3.643), rear(7.547), 1.05],
  };
}
