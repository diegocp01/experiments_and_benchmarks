// HU-2 aboard Enterprise, Mediterranean deployment of 1963, ship's book
// pp. 212–213. Station spacing from AN 01-250HC-3 p.5. A HUP-2 has no
// stabilizer end plates. Its high aft pylon houses the second gearbox.
import {
  inch,
  ft,
  span,
  sides,
  skin,
  line,
  grille,
  word,
  roundel,
  joint,
  trim,
  black,
  iron,
  steel,
  white,
  amber,
  rim,
} from './rotor-kit.js';
import { rotor } from './rotors.js';
const { sin, cos, PI } = Math;
const gray = 0x454b4d,
  buff = 0xe4e3d7,
  roof = 0xdcdbd1,
  panel = 0x373e41,
  seam = 0x303639;
const z0 = -191.5 * inch,
  z1 = -z0,
  shaft = z0 + 50.8 * inch,
  after = shaft + 263 * inch;
const axes = [shaft, after];

export function retriever(t) {
  const { body: b, group, number, park } = t;
  const digits = String(number);
  const windows = [];
  for (const a of [
    [0.406, 1.472],
    [1.496, 2.466],
  ])
    windows.push({ z: [-4.863, -4.412], a, frame: gray, edge: 0.022 });
  windows.push(
    { z: [-4.391, -3.63], a: [0.799, 1.546], frame: gray },
    { z: [-3.421, -3.206], a: [1.026, 1.57], frame: gray },
  );
  for (const side of sides)
    windows.push({ z: [-1.426, -0.941], a: [1.215, 1.645], frame: iron, edge: 0.014, side });
  const fus = skin(
    t,
    [
      [z0, 1.555, 0.0195, 0.642],
      [-4.832, 1.555, 0.227, 0.651],
      [-4.738, 1.574, 0.39, 0.674],
      [-4.544, 1.603, 0.551, 0.746],
      [-4.306, 1.631, 0.654, 0.825, 0.937],
      [-4.008, 1.687, 0.743, 0.942, 0.936],
      [-3.708, 1.656, 0.789, 0.994, 0.913],
      [-3.493, 1.61, 0.786, 0.984, 0.906],
      [-3.013, 1.512, 0.77, 0.933, 0.844],
      [-2.317, 1.411, 0.722, 0.914, 0.857],
      [-1.517, 1.292, 0.697, 0.883, 0.872],
      [-0.603, 1.157, 0.693, 0.853, 0.901],
      [0.531, 0.999, 0.69, 0.824, 0.91],
      [1.421, 0.869, 0.688, 0.79, 0.93],
      [2.196, 0.805, 0.663, 0.722, 0.936],
      [3.017, 0.877, 0.539, 0.561, 0.916],
      [3.606, 0.898, 0.471, 0.461, 0.969],
      [3.982, 0.917, 0.285, 0.343],
      [4.428, 1.076, 0.185, 0.247],
      [4.683, 0.905, 0.027, 0.106],
    ],
    gray,
    {
      cuts: windows,
      transform: ([x, y, z]) => {
        const curve = Math.min(1, Math.max(0, 1 - (z - z0) / 0.932));
        const top = Math.max(0, y - 1.56),
          lower = Math.max(0, 1.56 - y);
        return [x, y, z + curve * curve * (0.02088 + 0.662 * top * top + 0.491 * lower * lower)];
      },
    },
  );
  // The white crown follows the inclined cabin longerons, then merges into
  // the tail flash. A thin dark gasket runs the full roof edge.
  for (const s of sides) {
    const at = (u, v, d = 0.004) =>
      fus(span(-4.133, 2.534, u), v * (0.773 + 0.244 * Math.max(0, Math.min(1, (u - 0.077) * 10))), s, d);
    b.grid(119, 38, (u, v) => at(u, v), roof);
    line(b, (v) => at(v, 1, 0.007), 95, 0.007, black);
    for (const z of [-3.022, -2.789, -2.036, -1.52, -0.867, -0.288, 0.22, 0.771, 1.397, 1.803]) {
      joint(b, fus, s, z, z - 0.196, 1.029, 2.692, seam);
      joint(b, fus, s, z + 0.085, z, 0.017, 1.01, 0xb3b3ae);
    }
    for (const a of [1.094, 2.463, 2.565]) joint(b, fus, s, -3.073, 1.689, a, a, panel, 0.059);
    trim(b, fus, s, -2.744, -1.575, 1.084, 2.42, 0.009, black);
    trim(b, fus, s, -1.534, -0.849, 1.095, 2.386, 0.007, black);
    const start = fus(-1.65, 1.743, s, 0.02);
    b.tube(start, fus(-1.821, 1.743, s, 0.022), 0.015, steel, 0.014, 12);
    b.tube(fus(-3.529, 1.78, s, 0.022), fus(-3.372, 1.785, s, 0.022), 0.016, steel, 0.014, 12);
    for (let i = 0; i < 3; i++) {
      const a = 1.157 + 0.51 * i;
      b.tube(fus(-2.762, a, s, 0.014), fus(-2.757, a + 0.096, s, 0.014), 0.017, steel, 0.017, 12);
    }
    // Windscreen bows, gutter, operator's hatch and exposed foot step.
    line(b, (u) => fus(-4.398, 0.513 + u * 1.981, s, 0.006), 39, 0.019, gray);
    line(b, (u) => fus(-3.581, 0.746 + u * 1.711, s, 0.004), 22, 0.009, black);
    b.tube(fus(-3.296, 2.246, s), [s * 0.84, 0.816, -3.296], 0.018, iron);
    b.tube(fus(-3.853, 2.154, s), [s * 0.84, 0.883, -3.853], 0.018, iron);
    b.tube([s * 0.84, 0.816, -3.296], [s * 0.84, 0.883, -3.853], 0.021, steel);
    line(b, (v) => fus(-4.748 - 0.055 * v, 0.824 + 0.584 * v, s, 0.026), 19, 0.012, black);
    b.tube(fus(-4.642, 1.507, s, 0.022), fus(-4.781, 1.14, s, 0.047), 0.009, iron);
    // The white 58 and small hull title are both legible on the port
    // crew door in the cruise book. Text follows the ~7° nose-up datum.
    function sloping(txt, z, y, w, h) {
      // Project longitudinal and vertical offsets onto the body, keeping
      // the lettering upright in the ship's static attitude.
      return word(
        b,
        { side: (side, zp, yp, d) => fus.side(side, zp + (yp - y) * 0.139, yp - (zp - z) * 0.139, d) },
        s,
        txt,
        z,
        y,
        w,
        h,
        buff,
        0.009,
      );
    }
    sloping(digits, -2.278, 1.598, 0.769, 0.539);
    sloping('USS ENTERPRISE', -2.756, 1.115, 1.283, 0.092);
    roundel(b, fus, s, 0.183, 1.069, 0.766, false, 0.007);
    b.grid(4, 8, (u, v) => fus(-0.777 + 0.213 * u, 1.06 + 0.512 * v, s, 0.005), buff);
    word(b, fus, s, 'LIFT', -0.673, 1.393, 0.111, 0.038, iron, 0.01);
    const lift = [s * 0.73, 1.531, -0.658];
    b.tube(lift, fus(-0.658, 1.167, s, 0.019), 0.0081, steel, 0.009, 14);
    b.tube(lift, fus(-0.658, 1.24, s, 0.055), 0.009, iron, 0.01, 14);
    // Along the edge of the crown: external rivet heads, short runs of
    // weather-strip, hinges and two hood fasteners.
    for (let j = 0; j < 94; j++) {
      const z = -3.019 + 0.05 * j;
      b.tube(fus(z, 0.974, s, 0.001), fus(z, 0.974, s, 0.009), 0.0062, 0x939695, 0.0056, 9);
    }
    for (const a of [1.126, 1.158, 1.191, 1.222]) {
      b.grid(5, 2, (u, v) => fus(-0.399 + u * 0.106, a + v * 0.017, s, 0.004), rim);
    }
    for (const z of [-2.981, -2.344, -1.964, -1.104, -0.542, 0.291, 0.868, 1.288]) {
      b.tube(fus(z, 1.016, s, 0.012), fus(z + 0.098, 1.016, s, 0.012), 0.012, rim, 0.012, 12);
    }
    for (const [z, a] of [
      [-2.992, 2.26],
      [0.855, 1.597],
      [-0.75, 2.133],
    ]) {
      b.orb(fus(z, a, s, 0.003), 0.042, 0.041, 0.041, black, 14);
      b.orb(fus(z, a, s, 0.018), 0.033, 0.034, 0.034, steel, 12);
    }
  }
  t.cabin(0.308, 1.543, -3.887, 0.966, 0.971, 1.43);
  const tail = skin(
    t,
    [
      [1.318, 1.514, 0.084, 0.146],
      [1.737, 1.389, 0.32, 0.386],
      [2.023, 1.35, 0.403, 0.651],
      [2.218, 1.355, 0.477, 1.023, 0.752],
      [2.531, 1.631, 0.627, 1.427, 0.638],
      [2.872, 1.782, 0.631, 1.49, 0.591],
      [3.235, 1.798, 0.603, 1.472, 0.57],
      [3.87, 1.795, 0.485, 1.361, 0.527],
      [4.286, 1.808, 0.364, 1.244, 0.581],
      [4.458, 1.726, 0.307, 1.113, 0.771],
      [4.611, 1.42, 0.211, 0.925, 0.899],
      [4.776, 1.199, 0.127, 0.483, 0.872],
      [z1, 1.183, 0.012, 0.117],
    ],
    buff,
  );
  for (const s of sides) {
    const paint = (u, v) => {
      const a = 0.89 + 1.907 * v;
      const edge = 3.491 - 0.211 * v + 0.046 * sin(v * PI);
      return tail(span(1.329 + 0.882 * cos(a) * cos(a), edge, u), a, s, 0.006);
    };
    b.grid(72, 38, paint, gray);
    line(b, (u) => paint(1, u), 32, 0.007, iron);
    for (const z of [2.612, 3.082, 3.627, 4.11]) {
      joint(b, tail, s, z, z + 0.067, 0.034, 0.827, 0xb9b9ac);
    }
    for (const a of [1.121, 1.536, 1.673]) joint(b, tail, s, 3.484, 4.334, a, a, 0xaaa99d);
    grille(b, tail, s, 3.698, 4.085, 1.246, 1.386, 13, 0xb1b4ad);
    grille(b, tail, s, 3.751, 4.01, 1.475, 1.578, 11, 0xbabbb4);
    word(b, tail, s, 'UH-25B', 3.872, 1.301, 0.349, 0.068, black, 0.011);
    word(b, tail, s, '128579', 3.88, 0.959, 0.786, 0.17, black, 0.016);
    word(b, tail, s, 'NAVY', 2.829, 1.488, 0.824, 0.268, white, 0.018);
    word(b, tail, s, 'HU-2', 2.933, 1.194, 0.58, 0.179, white, 0.018);
    // Heat shielding and exhaust stubs on the radial engine compartment.
    for (let j = 0; j < 4; j++) {
      const z = 2.389 + 0.059 * j;
      const p = [s * 0.711, 1.82 + 0.082 * j, z - 0.093];
      b.tube([s * 0.312, p[1] - 0.19, z + 0.038], p, 0.053, iron, 0.046, 16, false);
      b.tube([s * 0.688, p[1] - 0.008, p[2] + 0.007], p, 0.038, black, 0.039, 16);
    }
    // Folding blade cradles, lifting points and external longeron.
    for (const h of [0, 1]) {
      const tip = [s * 0.939, 2.492 + h * 0.13, 2.698 + h * 0.256];
      for (const z of [2.514, 2.881]) b.tube([s * 0.473, 2.374, z], tip, 0.014, gray, 0.012, 10);
      b.tube([s * 0.431, 2.54, 2.968], tip, 0.012, iron, 0.012, 10);
    }
    // Long triangular trunnions of the fixed main undercarriage.
    const x = s * 1.25,
      z = -1.052,
      r = 0.219;
    t.gear(s, x, z, r);
    const wheel = [x - s * 0.063, r + 0.021, z],
      lug = [s * 0.522, 0.971, z - 0.171];
    b.tube([s * 0.19, 0.437, z - 0.339], wheel, 0.048, gray, 0.035, 18);
    b.tube([s * 0.167, 0.385, z + 0.397], wheel, 0.041, gray, 0.033, 18);
    b.tube(lug, wheel, 0.043, gray, 0.023, 16);
    b.tube([s * 0.705, 1.087, z + 0.284], wheel, 0.041, iron, 0.021, 16);
    const mid = [s * 0.856, 0.796, z + 0.176];
    b.tube(lug, mid, 0.063, iron, 0.048, 15);
    b.tube(mid, wheel, 0.043, steel, 0.032, 18);
    b.tube([s * 1.282, r, z], [s * 1.139, r, z], 0.039, steel, 0.049, 16);
    b.tube([s * 0.139, 0.469, 3.329], [s * 0.084, 0.114, 3.441], 0.033, iron, 0.023, 14);
    b.tube([s * 0.043, 2.571, -3.434], [s * 0.041, 1.655, 1.882], 0.049, steel, 0.055, 16);
  }
  t.gear(0, 0, 3.444, 0.119);
  b.tube([-0.091, 0.122, 3.441], [0.091, 0.122, 3.441], 0.028, steel, 0.029, 16);
  b.tube([0, 2.191, 2.222], [0, 2.77, 2.54], 0.016, iron, 0.009, 9);
  for (let i = 0; i < 2; i++) {
    const z = axes[i],
      y = (i ? 136.788 : 117.788) * inch;
    b.tube([0, y - 0.557, z], [0, y - 0.21, z], 0.289, gray, 0.18, 44);
    b.tube([0, y - 0.192, z], [0, y - 0.03, z], 0.098, steel, 0.094, 30);
    for (let k = 0; k < 4; k++) {
      const y0 = y - 0.308 + k * 0.028;
      b.tube([0, y0, z], [0, y0 + 0.011, z], 0.242 - 0.012 * k, iron, 0.244 - 0.012 * k, 38);
    }
    rotor(t, group, {
      name: i ? 'Aft rotor' : 'Forward rotor',
      centre: [0, y, z],
      radius: 17.5 * ft,
      blades: 3,
      rpm: 318,
      hand: i ? -1 : 1,
      phase: i ? PI : 0,
      coning: 0.014,
      hinge: 0.099,
      chord: 0.309,
      twist: 0.067,
      cap: amber,
      skin: park ? 0x3f4447 : 0x333737,
    });
  }
  t.lamp([0, 3.157, 4.027], 0xf73220, true);
  for (const s of sides) t.lamp([s * 0.801, 1.817, -3.581], s > 0 ? 0x46d777 : 0xe43a30);
}
