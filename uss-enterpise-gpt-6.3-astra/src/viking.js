// VS-21 Lockheed S-3A. Metres in the aircraft frame. GAO B-163058,
// NASA 19810020580 table I, Navy photos of NH-702 / 705 / 707.
// Rotate each folded part as a rigid unit. The two wing tips pass one
// above the other, and the fin folds to port for hangar clearance.
import * as T from 'three';
import { stencil } from './stencils.js';
const { sin, cos, PI } = Math,
  tau = 2 * PI,
  sides = [-1, 1];
const ft = 0.3048,
  half = (53.3 * ft) / 2,
  span = ((68 + 8 / 12) * ft) / 2,
  height = 22.75 * ft;
const hinge = (29.5 * ft) / 2,
  breakY = 4.536,
  slope = -0.4385;
const dark = 0x242932,
  rubber = 0x18191c,
  steel = 0x79838a,
  light = 0xd4d6d2,
  paint = 0xe4e3dc,
  red = 0xa63733;
function swivel(group, material, b, name, x, y, z, ax, az, angle, ay = 0) {
  const m = b.mesh(material, name);
  const q = new T.Quaternion().setFromAxisAngle(new T.Vector3(ax, ay, az).normalize(), angle);
  const center = new T.Vector3(x, y, z);
  m.quaternion.copy(q);
  m.position.copy(center).applyQuaternion(q).negate().add(center);
  m.userData.foldedPart = name;
  group.add(m);
  return m;
}
function bodyLabel(b, fus, s, text, z, y, w, h, col = dark) {
  stencil(
    b,
    text,
    (u, v) => {
      const l = z + s * (0.5 - u) * w,
        t = y + (0.5 - v) * h;
      return [s * (fus.breadth(l, t, s) + 0.0038), t, l];
    },
    col,
    7,
    9,
  );
}
// A high-bypass turbofan in a short pod. The recessed inlet and separate
// core and fan exhausts are integral to the silhouette of the Viking.
function fan(b, s, loft, Batch, mat, group, park) {
  const X = 2.767,
    Y = 1.92;
  const surface = (a, r, z) => [s * (X + r * sin(a)), Y + r * cos(a), z];
  const wall = (a, d, r, R, c, n = 80) =>
    b.grid(n, 1, (u, v) => surface(u * tau, r + v * (R - r), a + v * (d - a)), c);
  // Angled strut and fillet behind the fan.
  loft(
    b,
    [
      [-2.823, 2.66, 0.036, 0.07, 1, s * X],
      [-2.535, 2.924, 0.181, 0.322, 0.9, s * X],
      [-2.005, 2.945, 0.182, 0.39, 0.79, s * X],
      [-1.047, 2.84, 0.146, 0.507, 0.77, s * X],
      [0.646, 2.694, 0.089, 0.748, 0.98, s * X],
      [1.269, 2.69, 0.009, 0.372, 1, s * X],
    ],
    { coated: false, col: light },
  );
  const rings = [
    [-3.952, 0.672, 0x353b41],
    [-4.331, 0.675, 0x777c7e],
    [-4.445, 0.687, 0x666e78],
    [-4.487, 0.704, steel],
    [-4.508, 0.733, light],
    [-4.493, 0.757, 0xabb0b0],
    [-4.436, 0.78, paint],
    [-4.259, 0.804, paint],
    [-3.986, 0.824, paint],
    [-3.598, 0.835, light],
    [-3.369, 0.827, 0x989c9e],
    [-3.355, 0.827, light],
    [-2.942, 0.805, light],
    [-2.644, 0.767, light],
    [-2.539, 0.736, steel],
    [-2.539, 0.697, dark],
    [-2.968, 0.667, 0x43444b],
    [-2.972, 0.534, 0x373a3f],
    [-2.682, 0.554, 0x999d9a],
    [-2.196, 0.515, 0x777b78],
    [-2.002, 0.482, 0x323b40],
    [-1.925, 0.477, 0xb5b4ad],
    [-1.885, 0.475, 0x6f716f],
    [-1.216, 0.384, 0x656662],
    [-0.855, 0.336, 0x514d47],
    [-0.812, 0.333, 0x898987],
    [-0.812, 0.298, 0x1b1d1e],
    [-1.225, 0.287, rubber],
    [-1.228, 0.107, dark],
    [-1.077, 0, 0x4f4a44],
  ];
  for (let j = 1; j < rings.length; j++) {
    const [a, r] = rings[j - 1],
      [d, R, c] = rings[j];
    wall(a, d, r, R, c);
  }
  wall(-3.96, -3.96, 0.69, 0, park ? rubber : 0x282b31);
  for (let i = 0; i < 8; i++) wall(-3.97, -3.97, 0.21 + i * 0.055, 0.212 + i * 0.055, 0x44484a);
  const blades = park ? b : new Batch();
  for (let j = 0; j < 28; j++) {
    const a = (tau * j) / 28;
    blades.grid(
      9,
      7,
      (u, v) =>
        surface(
          a + 0.28 * u + 0.218 * v - 0.093 * u * v,
          0.157 + 0.513 * v,
          -4.112 + 0.125 * u + 0.063 * v + 0.018 * sin(PI * u),
        ),
      (u) => (u < 0.1 ? light : 0x58616a),
    );
  }
  if (!park) {
    const rotor = blades.mesh(
      new T.MeshStandardMaterial({
        vertexColors: true,
        transparent: true,
        opacity: 0.8,
        depthWrite: false,
        roughness: 0.43,
        metalness: 0.39,
        side: T.DoubleSide,
        forceSinglePass: true,
      }),
      'Inlet fan',
    );
    rotor.geometry.translate(-s * X, -Y, 4.12);
    rotor.position.set(s * X, Y, -4.12);
    rotor.castShadow = false;
    group.add(rotor);
  }
  for (let j = 0; j < 10; j++) {
    const a = (PI * j) / 20,
      b1 = (PI * (j + 1)) / 20;
    wall(
      -4.085 - 0.194 * sin(a),
      -4.085 - 0.194 * sin(b1),
      0.177 * cos(a),
      0.177 * cos(b1),
      j === 2 ? steel : dark,
      40,
    );
  }
  // Intake warning chevrons, a maintenance hatch and black sealing strips.
  const skin = (a, z, d = 0) => {
    let i = 7;
    while (i < 14 && rings[i][0] < z) i++;
    const [l, r] = rings[i - 1],
      [end, top] = rings[i];
    return surface(a, r + ((top - r) * (z - l)) / (end - l) + d, z);
  };
  for (const side of sides) {
    const l = side * 1.55;
    for (const d of sides)
      b.grid(12, 1, (u, v) => skin(l + u * 0.548 * d, -3.269 - 0.742 * u + 0.046 * v, 0.0051), red);
    for (const a of [-1.012, -0.606, 0.428, 0.797]) {
      b.grid(2, 16, (u, v) => skin(l + a + 0.009 * u, -4.199 + 1.221 * v, 0.003), 0x8e9292);
    }
  }
  for (let n = 0; n < 38; n++) b.orb(skin((n * tau) / 38, -3.415), 0.008, 0.008, 0.009, steel, 6);
}
function wing(t, b, group, mat, s, park) {
  const { foil, mirror, Batch, wingtip } = t;
  const outer = new Batch();
  const pivot = [hinge, 3.293, -1.19, 1.746, 0.231];
  const wing = foil(
    b,
    [
      [0.57, 3.338, -2.75, 1.542, 0.394],
      [1.488, 3.334, -2.215, 1.581, 0.326],
      [2.768, 3.331, -1.78, 1.626, 0.297],
      pivot,
    ],
    { tf: mirror(s) },
  );
  const panel = foil(
    outer,
    [
      pivot,
      [6.55, 3.245, -0.468, 1.801, 0.165],
      [8.9, 3.19, 0.334, 1.883, 0.103],
      [span - 0.082, 3.151, 0.837, 1.924, 0.075],
      [span - 0.014, 3.15, 0.911, 1.86, 0.049],
    ],
    { tf: mirror(s) },
  );
  wingtip(outer, [s * (span - 0.051), 3.149, 1.61], s);
  for (const z of [-1.015, -0.483, -0.061, 0.378, 0.968, 1.475]) {
    b.tube([s * (hinge - 0.197), 3.319, z], [s * (hinge - 0.06), 3.565, z], 0.062, steel, 0.041, 12);
    b.tube([s * (hinge - 0.06), 3.557, z], [s * (hinge - 0.06), 3.557, z + 0.145], 0.052, light, 0.052, 12);
    for (const [a, c] of [
      [b, -1],
      [outer, 1],
    ])
      for (let j = 0; j < 3; j++) {
        const x = hinge + c * (0.024 + j * 0.049);
        a.tube([s * x, 3.287, z], [s * x, 3.532, z], 0.022, steel, 0.017, 8);
      }
  }
  // The large upper-port and lower-starboard stars move with the panels.
  outer.detail(s < 0 ? 'port upper wing insignia' : 'starboard lower wing insignia', () => {
    outer.grid(
      30,
      16,
      (u, v) => panel.plot(7.441 + (u - 0.5) * 2.08, 0.777 + (v - 0.5) * 1.011, -s, 0.0046),
      0xffffff,
      (u, v) => [4 + 631 * u, 1450 + 330 * v],
    );
  });
  for (const x of [1.52, 2.44, 3.99, 5.19, 7.29]) {
    const a = x > hinge ? outer : b,
      shape = x > hinge ? panel : wing;
    const base = shape.plot(x, 1.165, -1);
    a.tube(base, [s * x, base[1] - 0.019, 1.718], 0.055, light, 0.028, 12);
  }
  swivel(
    group,
    mat,
    outer,
    s < 0 ? 'Port folding panel' : 'Starboard folding panel',
    s * (hinge - 0.037),
    3.593,
    0.031,
    0,
    1,
    park ? s * (PI - (s > 0 ? 0.0922 : -0.012)) : 0,
  );
}
function tail(t, b, group, mat, park) {
  const { foil, mirror, Batch } = t;
  const skew = ([x, y, z]) => [
    x,
    y +
      slope *
        (z - 4.58) *
        (y < breakY ? Math.max(0, y - 3.398) / (breakY - 3.398) : Math.max(0, (height - y) / (height - breakY))),
    z,
  ];
  const part = new Batch(),
    seam = [breakY, 0, 4.58, 6.878, 0.128];
  const foot = foil(
    b,
    [[2.577, 0, 2.669, 6.838, 0.115], [3.121, 0, 2.886, 6.684, 0.227], [3.398, 0, 3.795, 6.703, 0.204], seam],
    { vert: true, tf: skew },
  );
  const fin = foil(
    part,
    [
      seam,
      [5.98, 0, 5.66, 7.708, 0.092],
      [height - 0.103, 0, 6.25, half, 0.068],
      [height, 0, 6.354, half - 0.014, 0.04],
    ],
    { vert: true, tf: skew },
  );
  for (const s of sides) {
    const stab = foil(
      b,
      [
        [0.18, 2.995, 4.018, 6.549, 0.167],
        [1.25, 3.021, 4.619, 6.667, 0.129],
        [3.733, 3.074, 5.976, 6.94, 0.064],
        [3.842, 3.087, 6.115, 6.902, 0.032],
      ],
      { tf: mirror(s) },
    );
    for (const f of sides) {
      b.grid(12, 2, (u, v) => stab(u, 0.767 + v * 0.214, f, 0.006), paint);
      b.grid(2, 18, (u, v) => stab(0.973 + u * 0.025, v, f, 0.0052), red);
    }
    part.grid(24, 4, (u, v) => fin(0.971 + 0.029 * v, u, s, 0.005), red);
    part.grid(12, 1, (u, v) => fin(0.0, u, s, 0.003 + v * 0.006), steel);
    stencil(
      part,
      'NH',
      (u, v) => fin.plot(5.579 + (0.5 - v) * 0.464, 6.107 + s * (0.5 - u) * 0.871, s, 0.004),
      dark,
      12,
      14,
    );
    // Painted dark silhouette of the squadron's fighting cat.
    const code = (z, y) => fin.plot(y, z, s, 0.006);
    const ear = (a, c, d) => part.quad(code(...a), code(...c), code(...d), code(...a), dark);
    ear([6.21, 6.316], [6.32, 6.573], [6.421, 6.357]);
    ear([6.555, 6.323], [6.684, 6.52], [6.735, 6.299]);
    part.grid(24, 5, (u, v) => code(6.463 + 0.239 * v * cos(u * tau), 6.279 + 0.174 * v * sin(u * tau)), dark);
    for (const n of sides) {
      const x = 6.475 + n * 0.113;
      part.grid(
        6,
        2,
        (u, v) => fin.plot(6.29 + v * 0.034 + 0.081 * n * (u - 0.5), x + (u - 0.5) * 0.113, s, 0.009),
        light,
      );
      for (const j of [-1, 1])
        part.grid(7, 1, (u, v) => code(x + n * 0.318 * u, 6.251 + 0.075 * j * u + 0.017 * v), dark);
    }
    for (const [d, r] of [
      [0, 0.049],
      [0.041, 0.032],
    ]) {
      part.tube(
        [s * (0.062 + d), height - 0.151, 6.652],
        [s * (0.054 + d), height - 0.173, 7.393],
        r,
        light,
        r * 0.51,
        12,
      );
    }
    b.tube(
      skew([s * 0.124, breakY - 0.04, 4.622]),
      skew([s * 0.101, breakY - 0.04, 6.787]),
      0.025,
      steel,
      0.016,
      12,
    );
    for (let j = 0; j < 6; j++) {
      const z = 4.676 + j * 0.376;
      b.tube(skew([s * 0.114, breakY, z]), skew([s * 0.114, breakY, z + 0.149]), 0.034, light, 0.034, 12);
    }
  }
  // A skew hinge shortens the stowed envelope as the fin rolls to port.
  const moved = swivel(group, mat, part, 'Port-folding fin', -0.106, breakY, 4.58, 0, 1, park ? 1.576 : 0, slope);
  return { foot, moved };
}
function cockpitTrim(b, fus, s) {
  const projected = (z, y, dx = 0.004) => [s * (fus.breadth(z, y, s) + dx), y, z];
  for (const [w, h, k, c] of [
    [0.15, 0.19, 0.004, steel],
    [0.131, 0.166, 0.009, dark],
    [0.117, 0.152, 0.013, 0x1a2b3c],
  ]) {
    b.grid(
      32,
      4,
      (u, v) =>
        projected(
          -2.974 + w * Math.sign(cos(u * tau)) * Math.abs(cos(u * tau)) ** 0.764 * v,
          2.569 + h * Math.sign(sin(u * tau)) * Math.abs(sin(u * tau)) ** 0.686 * v,
          k,
        ),
      c,
    );
  }
  for (const y of [1.916, 2.109]) {
    b.grid(10, 2, (u, v) => projected(-3.507 + 0.783 * u, y + 0.039 * v), 0xb79354);
  }
  for (let n = 0; n < 5; n++)
    b.grid(7, 1, (u, v) => projected(-3.315 + u * 0.432, 1.827 - 0.036 * n + 0.018 * v), steel);
  bodyLabel(b, fus, s, 'RESCUE', -3.11, 2.004, 0.418, 0.064);
}
export function viking(b, g, park, t, group, mat) {
  const { loft, foil, canopy, mirror, Batch, star } = t;
  const fus = loft(
    b,
    [
      [-half, 1.979, 0.006, 0.012],
      [-8.082, 2, 0.275, 0.22],
      [-7.951, 2.039, 0.483, 0.434],
      [-7.676, 2.075, 0.756, 0.599],
      [-7.225, 2.092, 0.917, 0.738],
      [-6.686, 2.128, 1.062, 0.891, 0.921],
      [-6.374, 2.157, 1.108, 0.955, 0.932],
      [-5.946, 2.164, 1.17, 1.039, 0.91],
      [-5.383, 2.173, 1.213, 1.14, 0.876],
      [-4.456, 2.224, 1.248, 1.211, 0.813],
      [-3.959, 2.292, 1.254, 1.328, 0.798],
      [-3.658, 2.276, 1.257, 1.305, 0.846],
      [-3, 2.303, 1.265, 1.334, 0.837],
      [-1.826, 2.304, 1.265, 1.33, 0.819],
      [0.66, 2.287, 1.262, 1.315, 0.85],
      [1.307, 2.318, 1.21, 1.265, 0.843],
      [2.055, 2.368, 1.081, 1.129, 0.87],
      [3.306, 2.456, 0.814, 0.867, 0.899],
      [4.724, 2.609, 0.617, 0.647],
      [5.526, 2.655, 0.517, 0.543],
      [6.371, 2.664, 0.311, 0.384],
      [6.582, 2.626, 0.22, 0.27],
      [6.683, 2.604, 0.13, 0.151],
    ],
    { n: 82, steps: 9 },
  );
  canopy(
    b,
    g,
    [
      [-6.874, 2.757, 0.309, 0.079],
      [-6.639, 2.663, 0.732, 0.251],
      [-6.19, 2.54, 1.03, 0.611],
      [-5.577, 2.491, 1.185, 0.998],
      [-4.922, 2.465, 1.238, 1.145],
      [-4.204, 2.459, 1.259, 1.185],
      [-4.053, 2.51, 1.244, 1.113],
      [-3.966, 2.566, 1.153, 1.05],
    ],
    false,
    park,
  );
  // Fibreglass nose and seam, retractable sensor fairing, MAD stinger.
  for (const s of sides) {
    b.grid(36, 64, (u, v) => fus(-half + 0.006 + 1.374 * u, v * PI, s, 0.0037), 0xe0dac9);
    b.grid(2, 64, (u, v) => fus(-half + 1.38 + u * 0.016, v * PI, s, 0.005), steel);
    b.grid(4, 20, (u, v) => fus(-6.608 + u * 1.26, 0.142 + v * 0.32, s, 0.009), dark);
    cockpitTrim(b, fus, s);
  }
  b.orb([0, 1.317, -6.344], 0.273, 0.293, 0.391, light, 32);
  b.orb([0, 1.26, -6.621], 0.169, 0.136, 0.087, dark, 20);
  b.tube([0, 2.613, 6.329], [0, 2.625, 6.795], 0.187, paint, 0.149, 40);
  b.orb([0, 2.625, 6.762], 0.146, 0.153, 0.172, steel, 28);
  b.orb([0, 2.636, 6.717], 0.157, 0.156, 0.117, light, 24);
  // Paired antennae and dorsal fairings.
  for (const [z, y, d] of [
    [-2.266, 3.587, 0.243],
    [2.294, 3.347, 0.174],
    [3.298, 3.257, 0.139],
  ]) {
    foil(
      b,
      [
        [y, 0, z - 0.111, z + 0.126, 0.024],
        [y + d, 0, z + 0.028, z + 0.136, 0.013],
      ],
      { paint: false, vert: true, col: light },
    );
  }
  const { foot } = tail(t, b, group, mat, park);
  for (const s of sides) {
    wing(t, b, group, mat, s, park);
    fan(b, s, loft, Batch, mat, group, park);
    // Slotted metal ribs, clevis pins and lines inside the wing joint.
    for (let j = 0; j < 7; j++) {
      const z = -0.925 + j * 0.325;
      const lo = hinge - 0.064,
        x = lo * s;
      b.tube([x, 3.267, z], [x, 3.516, z + 0.022], 0.029, dark, 0.018, 12);
      b.tube([x, 3.407, z + 0.012], [x, 3.591, z + 0.033], 0.015, light, 0.014, 12);
      for (const c of [-0.054, 0.054]) {
        b.tube([s * (lo - 0.126), 3.31, z + c], [x, 3.529, z + c], 0.046, steel, 0.032, 12);
        b.tube([x, 3.522, z + c - 0.018], [x, 3.522, z + c + 0.018], 0.049, light, 0.049, 14);
        b.tube([x, 3.522, z + c - 0.025], [x, 3.522, z + c + 0.025], 0.022, dark, 0.022, 8);
      }
      if (j < 6)
        for (let n = 0; n < 2; n++)
          b.tube(
            [x, 3.425 + n * 0.052, z],
            [s * (lo - 0.035), 3.425 + n * 0.052, z + 0.321],
            0.012,
            n ? steel : dark,
            0.012,
            8,
          );
    }
    // White external tanks and pylons shown in the Enterprise deck views.
    const xt = 3.955 * s;
    t.tank(b, xt, 2.199, -0.887, 0.313, 4.746);
    foil(
      b,
      [
        [2.731, xt, -1.835, -0.047, 0.059],
        [3.279, xt, -1.624, 0.187, 0.081],
      ],
      { vert: true, paint: false, rack: true },
    );
    for (const side of sides) {
      foil(
        b,
        [
          [0, 2.194, 0.702, 1.371, 0.019],
          [0.46, 2.194, 1.113, 1.389, 0.004],
        ],
        { tf: ([x, y, z]) => [xt + side * x, y, z], paint: false, col: paint },
      );
      foil(
        b,
        [
          [0, xt, 0.753, 1.388, 0.023],
          [0.325, xt, 1.033, 1.397, 0.01],
        ],
        { tf: ([x, y, z]) => [x, 2.199 + side * y, z], vert: true, paint: false, col: light },
      );
    }
    // Main wheel sponsons blended into the lower body.
    loft(
      b,
      [
        [-1.892, 1.72, 0.11, 0.147, 1, s * 1.094],
        [-1.463, 1.643, 0.242, 0.327, 1, s * 1.118],
        [-0.727, 1.528, 0.316, 0.482, 0.868, s * 1.186],
        [0.638, 1.55, 0.459, 0.497, 0.793, s * 1.311],
        [1.247, 1.58, 0.408, 0.427, 0.806, s * 1.256],
        [1.994, 1.62, 0.286, 0.33, 0.891, s * 1.096],
        [2.762, 1.806, 0.083, 0.144, 1, s * 0.831],
      ],
      { coated: 'tank' },
    );
    b.grid(
      27,
      16,
      (u, v) => {
        const z = -4.72 + s * (0.5 - u) * 1.657,
          y = 1.969 + (0.5 - v) * 0.827;
        return [s * (fus.breadth(z, y, s) + 0.006), y, z];
      },
      0xffffff,
      (u, v) => [star[0] + star[2] * u, star[1] + star[3] * v],
    );
    bodyLabel(b, fus, s, 'NAVY', 3.343, 2.421, 2.081, 0.516);
    bodyLabel(b, fus, s, 'VS-21', 3.349, 2.005, 0.811, 0.231);
    bodyLabel(b, fus, s, 'USS', 3.418, 3.016, 0.315, 0.124);
    bodyLabel(b, fus, s, 'ENTERPRISE', 3.418, 2.877, 0.941, 0.127);
    bodyLabel(b, fus, s, 'S-3A', 4.352, 2.029, 0.267, 0.094);
    for (const z of [-5.387, -4.079])
      b.grid(3, 25, (u, v) => fus(z + 0.021 * u, 1.671 + 0.886 * v, s, 0.0064), steel);
    b.grid(38, 1, (u, v) => fus(-5.375 + 1.301 * u, 2.52 + 0.019 * v, s, 0.007), steel);
    // Rows of recessed sonobuoy tube covers aft of the bay.
    for (let i = 0; i < 5; i++)
      for (let j = 0; j < 6; j++) {
        const z = 1.616 + j * 0.239 + (i % 2) * 0.118,
          a = 3.038 - i * 0.171;
        for (const [r, c, d] of [
          [0.084, 0x676b6c, 0.004],
          [0.061, dark, 0.006],
        ])
          b.grid(16, 2, (u, v) => fus(z + r * cos(u * tau) * v, a + r * sin(u * tau) * v, s, d), c);
      }
    for (const angle of [2.707, 3.117]) {
      b.grid(72, 1, (u, v) => fus(-4.333 + 5.675 * u, angle + 0.011 * v, s, 0.005), 0x696d6f);
    }
    for (let i = 0; i < 15; i++) {
      const z = -4.108 + i * 0.359;
      b.grid(3, 3, (u, v) => fus(z + 0.061 * u, 2.689 + 0.024 * v, s, 0.006), steel);
    }
  }
  return {
    fus,
    foot,
    modex: (z, y, s, d) => [s * (fus.breadth(z, y, s) + d + 0.004), y, z],
    num: [-3.576, 2.561, 0.643, 0.249],
    gear: [0, -5.426, 1.203, 0.258, 1.668, 0.734, 1.633, 0.413],
    hook: [1.439, 2.187, 5.838, 1.302],
  };
}
export function vikingID(b, specs, digits) {
  const bureau = { 702: '0157', 705: '0164', 707: '0568' }[digits];
  if (bureau)
    for (const s of sides)
      stencil(
        b,
        bureau,
        (u, v) => specs.foot.plot(3.948 + (0.5 - v) * 0.215, 5.159 + s * (0.5 - u) * 0.739, s, 0.0043),
        dark,
        7,
        9,
      );
}
