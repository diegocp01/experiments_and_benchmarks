// Cockpit furnishings and flight gear. Shapes use metres, with the seated
// pilot facing -Z. A separate shell follows the neck under the fixed hood.
import * as T from 'three';
const { cos, sin, abs, PI, pow, sqrt } = Math;
const sides = [-1, 1],
  dark = 0x1a1e20,
  carbon = 0x111513,
  seat = 0x292d2c,
  metal = 0x828886,
  strap = 0x52513c;
const visor = new T.MeshStandardMaterial({
  vertexColors: true,
  color: 0x475258,
  metalness: 0.45,
  roughness: 0.136,
  envMapIntensity: 1.29,
  side: T.DoubleSide,
});
const headPaint = new T.MeshStandardMaterial({
  vertexColors: true,
  roughness: 0.5,
  metalness: 0.104,
  side: T.DoubleSide,
});
const mix = (a, b, x) => a + x * (b - a);
const signed = (x, e) => Math.sign(x) * pow(abs(x), e);
function fairing(b, x, y, z, rows, color, n = 18, e = 0.75) {
  for (const s of sides)
    b.grid(
      n,
      rows.length - 1,
      (u, t) => {
        const row = rows[Math.round(t * (rows.length - 1))];
        const a = (s > 0 ? u : 1 - u) * PI;
        return [
          x + s * row[1] * pow(Math.max(0, sin(a)), e),
          y + row[0],
          z + (row[3] || 0) - row[2] * signed(cos(a), e),
        ];
      },
      color,
    );
}
function block(b, x, y, z, w, h, d, color, bevel = 0.006, lean = 0) {
  const r = Math.min(bevel, h * 0.37, w * 0.25, d * 0.25);
  const a = w * 0.5,
    c = d * 0.5;
  const shape = [
    [a - r, -c],
    [a, -c + r],
    [a, c - r],
    [a - r, c],
    [-a + r, c],
    [-a, c - r],
    [-a, -c + r],
    [-a + r, -c],
  ];
  b.grid(
    8,
    3,
    (u, t) => {
      const p = shape[Math.round(8 * u) % 8];
      const cap = t === 0 || t === 1,
        dy = t > 0.5 ? h * 0.5 : -h * 0.5;
      return [x + (cap ? 0 : p[0]), y + dy, z + (cap ? 0 : p[1]) + dy * lean];
    },
    color,
  );
}
function ribbon(b, row, w, col, d = 0) {
  b.grid(
    4,
    row.length - 1,
    (u, t) => {
      const [x, y, z] = row[Math.round(t * (row.length - 1))];
      return [x + w * (u - 0.5), y, z - (d + 0.003 * sin(u * PI))];
    },
    (u) => (u === 0 || u === 1 ? 0x3a4031 : col),
  );
}
const screw = (b, x, y, z, s = 0.0032) => b.tube([x, y, z], [x, y, z + 0.0028], s, metal, s * 0.89, 10);
function helmet(type, Shell) {
  const b = new Shell(),
    glass = new Shell();
  const old = ['E1', 'A4', 'F4', 'F8', 'RF8', 'A5', 'A1'].includes(type),
    tom = type === 'F14',
    modern = type.startsWith('F18');
  const enamel = old ? 0xf0e5cf : tom ? 0xede9d9 : 0xd1d2c9;
  const mark = type === 'A4' ? 0x305781 : tom ? 0xc35321 : 0x992e25;
  // Balaclava, exposed cheek under the visor and the helmet's padded liner.
  fairing(
    b,
    0,
    0,
    0,
    [
      [-0.179, 0.063, 0.068, 0.027],
      [-0.104, 0.074, 0.088, 0.016],
      [-0.067, 0.096, 0.111, 0.008],
      [0.021, 0.096, 0.114],
      [0.107, 0.037, 0.049],
    ],
    0x403f36,
    18,
    0.83,
  );
  fairing(
    b,
    0,
    0,
    0,
    [
      [-0.129, 0.028, 0.036, -0.04],
      [-0.117, 0.064, 0.086, -0.018],
      [-0.054, 0.088, 0.102, -0.011],
      [-0.008, 0.089, 0.106, -0.009],
      [0.052, 0.085, 0.089, -0.007],
    ],
    0x965d40,
    20,
    0.79,
  );
  const shell = (u, v, s, k = 0) => {
    const a = u * PI;
    const ear = 0.5 - 0.5 * cos(a);
    const rim = 0.037 - 0.107 * ear - 0.061 * sin(a) ** 4;
    const r = 0.124 + k;
    const angle = Math.acos(Math.max(-0.89, Math.min(0.89, (rim - 0.016) / 0.137))) * (1 - v);
    return [
      r * sin(angle) * sin(a) * s,
      0.016 + (0.137 + k) * cos(angle),
      0.009 - (0.142 + k) * sin(angle) * cos(a),
    ];
  };
  for (const s of sides) {
    b.grid(44, 25, (u, v) => shell(u, v, s), enamel);
    b.grid(42, 3, (u, v) => shell(u, -0.022 + v * 0.047, s, 0.001), 0x272b29);
    b.grid(42, 2, (u, v) => shell(u, 0.016 + v * 0.012, s, 0.0016), 0x62645d);
    b.grid(26, 5, (u, v) => shell(0.52 + 0.194 * v, 0.032 + 0.961 * u, s, 0.0011), mark);
    b.grid(28, 2, (u, v) => shell(0.72 + 0.044 * v, 0.036 + 0.959 * u, s, 0.001), mark);
    b.grid(22, 6, (u, v) => shell(0.792 + 0.208 * v, 0.12 + 0.16 * u, s, 0.0014), 0xd4d3c6);
    // Tinted, wraparound visor with rubber seals and alloy pivot screws.
    const lens = (u, v, d = 0) => {
      const a = u * 1.297,
        l = 0.144 + d;
      const he = mix(-0.045 + 0.026 * pow(u, 3) + 0.015 * pow(1 - u, 5), 0.059 + 0.015 * pow(1 - u, 2), v);
      const scale = sqrt(Math.max(0.46, 1 - ((he - 0.009) / 0.165) ** 2));
      return [s * l * sin(a) * scale, he, -0.021 - (l + 0.004) * cos(a) * scale];
    };
    glass.grid(30, 15, (u, v) => lens(u, v), 0x5d7378);
    b.grid(30, 2, (u, v) => lens(u, 0.969 + v * 0.058, 0.0017), 0x2b3131);
    b.grid(30, 2, (u, v) => lens(u, 0.007 + v * 0.035, 0.0016), carbon);
    b.grid(30, 4, (u, v) => lens(u, 1.006 + 0.114 * v, 0.0034), modern ? 0x393e40 : enamel);
    b.grid(2, 12, (u, v) => lens(0.963 + 0.041 * u, v, 0.0007), dark);
    const pivot = [s * 0.118, 0.015, -0.039];
    b.tube(pivot, [s * 0.137, 0.015, -0.039], 0.033, 0x292d2a, 0.026, 24);
    b.tube([s * 0.137, 0.015, -0.039], [s * 0.14, 0.015, -0.039], 0.013, 0x515758, 0.013, 20);
    b.tube([s * 0.14, 0.015, -0.039], [s * 0.142, 0.015, -0.039], 0.005, 0xb2b6b8, 0.0046, 8);
    b.orb([s * 0.102, -0.043, 0.009], 0.025, 0.057, 0.056, 0x292d2b, 20);
    b.tube([s * 0.11, -0.029, -0.009], [s * 0.129, -0.029, -0.009], 0.041, enamel, 0.036, 24);
    if (modern || tom) {
      block(b, s * 0.118, 0.042, 0.003, 0.015, 0.032, 0.086, dark, 0.004);
      block(b, s * 0.124, 0.042, 0.004, 0.008, 0.021, 0.067, 0x424746, 0.002);
      block(b, s * 0.128, 0.042, 0.024, 0.004, 0.017, 0.021, metal, 0.002);
    }
    b.tube([s * 0.103, -0.043, -0.012], [s * 0.056, -0.087, -0.124], 0.009, 0x47473c, 0.015, 12);
    b.tube([s * 0.122, -0.035, -0.031], [s * 0.083, -0.047, -0.115], 0.007, 0x646856);
    b.tube([s * 0.063, -0.084, -0.112], [s * 0.087, -0.043, -0.106], 0.007, 0x30372f);
    for (const r of [0, 0.021])
      b.tube([s * 0.112, -0.022 - r, -0.054], [s * 0.123, -0.022 - r, -0.054], 0.006, metal, 0.005, 8);
    for (let i = 0; i < 3; i++) {
      const p = shell(0.522 + 0.048 * i, 0.19, s, 0.0018);
      b.orb(p, 0.0022, 0.003, 0.003, 0x535453, 8);
    }
  }
  // Face seal, shaped oxygen mask, valve and corrugated hose. Its natural
  // one-sided routing is recorded separately for the airframe mirror check.
  fairing(
    b,
    0,
    0,
    0,
    [
      [-0.136, 0.032, 0.023, -0.108],
      [-0.111, 0.057, 0.048, -0.116],
      [-0.058, 0.076, 0.052, -0.12],
      [-0.036, 0.057, 0.042, -0.123],
      [-0.012, 0.028, 0.024, -0.134],
      [0.002, 0, 0, -0.136],
    ],
    0x262f2a,
    22,
    0.83,
  );
  fairing(
    b,
    0,
    0,
    0,
    [
      [-0.127, 0.029, 0.022, -0.134],
      [-0.102, 0.053, 0.042, -0.139],
      [-0.065, 0.064, 0.04, -0.144],
      [-0.047, 0.047, 0.034, -0.144],
      [-0.016, 0.027, 0.021, -0.143],
      [0.001, 0.002, 0.004, -0.141],
    ],
    modern ? 0x545d55 : 0x60624e,
    22,
    0.76,
  );
  for (let j = 0; j < 4; j++)
    b.tube(
      [0, -0.073, -0.177 - 0.003 * j],
      [0, -0.073, -0.181 - 0.003 * j],
      0.024 - 0.001 * j,
      j % 2 ? 0x393e39 : 0x5b615a,
      0.023 - 0.001 * j,
      22,
    );
  b.tube([0, -0.113, -0.149], [0, -0.143, -0.173], 0.026, 0x363d38, 0.024, 18);
  b.detail('oxygen hose', () => {
    const curve = new T.CatmullRomCurve3(
      [
        [0, -0.134, -0.165],
        [0.016, -0.186, -0.197],
        [0.062, -0.23, -0.206],
        [0.096, -0.272, -0.196],
        [0.081, -0.346, -0.157],
        [0.071, -0.386, -0.13],
      ].map((p) => new T.Vector3(...p)),
    );
    const frames = curve.computeFrenetFrames(80, false),
      points = curve.getSpacedPoints(80);
    b.grid(
      14,
      80,
      (u, v) => {
        const j = Math.round(v * 80),
          r = j % 2 ? 0.0167 : 0.0205;
        return points[j]
          .clone()
          .addScaledVector(frames.normals[j], r * cos(u * PI * 2))
          .addScaledVector(frames.binormals[j], r * sin(u * PI * 2))
          .toArray();
      },
      (u, v) => (Math.round(v * 80) % 2 ? 0x222923 : 0x474d44),
    );
  });
  const rig = new T.Group();
  rig.name = 'Aviator';
  rig.add(b.mesh(headPaint, 'Flight helmet · shell, mask and hose'), glass.mesh(visor, 'Sun visor'));
  return rig;
}
export function cockpit(b, y, z, h, occupied, seatNo) {
  const type = b.type,
    modern = type.startsWith('F18');
  const py = y + Math.min(0.362, h * 0.55);
  // Chamfered headbox, headrest, guide rails, harness and seat cushions.
  const top = py + 0.104;
  block(b, 0, y + 0.065, z + 0.206, 0.423, 0.34, 0.14, seat, 0.016, -0.12);
  block(b, 0, top - 0.103, z + 0.213, 0.271, 0.21, 0.171, carbon, 0.025, 0.16);
  block(b, 0, top - 0.105, z + 0.113, 0.242, 0.175, 0.069, 0x383b34, 0.02, 0.16);
  block(b, 0, top - 0.106, z + 0.08, 0.205, 0.133, 0.028, 0x32352f, 0.012, 0.16);
  for (const s of sides) {
    b.tube([s * 0.177, y - 0.02, z + 0.132], [s * 0.153, top - 0.042, z + 0.224], 0.013, 0x575f63, 0.012, 14);
    b.tube([s * 0.196, y - 0.015, z + 0.158], [s * 0.178, top - 0.041, z + 0.246], 0.012, dark, 0.012, 12);
    block(b, s * 0.148, top - 0.105, z + 0.208, 0.026, 0.159, 0.134, 0x323939, 0.007, 0.15);
    for (let j = 0; j < 5; j++) {
      const yy = top - 0.044 - 0.028 * j;
      b.tube(
        [s * 0.157, yy, z + 0.204],
        [s * 0.164, yy, z + 0.204],
        0.0056,
        j === 3 ? 0xcc9d37 : metal,
        0.0054,
        8,
      );
      b.tube([s * 0.157, yy, z + 0.244], [s * 0.164, yy, z + 0.244], 0.0046, strap, 0.0046, 8);
    }
    block(b, s * 0.152, y + 0.076, z + 0.083, 0.079, 0.23, 0.083, 0x3e4635, 0.013, 0.16);
    if (!modern && !b.heloHead) {
      // The older seat has an upper face curtain handle.
      const loop = (f) => [s * (0.012 + 0.091 * f), top + 0.012 + 0.026 * sin(PI * f), z + 0.195];
      for (let k = 0; k < 14; k++)
        b.tube(loop(k / 14), loop((k + 1) / 14), 0.008, k % 3 ? 0xffbd3d : dark, 0.008, 8);
    }
  }
  // Recessed instrument coaming, banks of switches and wiring behind
  // the seat. These are visual details, with no functional instruments.
  const pitch = z - 0.424;
  block(b, 0, y + 0.055, pitch, 0.484, 0.181, 0.134, carbon, 0.021, 0.094);
  b.grid(
    28,
    12,
    (u, v) => {
      const x = u * 2 - 1,
        arch = Math.pow(Math.max(0, 1 - x * x), 0.36);
      return [
        x * (0.267 - 0.025 * v),
        y - 0.041 + arch * (0.225 - 0.104 * v),
        pitch + 0.061 - 0.298 * v + 0.025 * x * x,
      ];
    },
    0x222a29,
  );
  for (const s of sides) {
    block(b, s * 0.117, y + 0.05, pitch + 0.076, 0.156, 0.123, 0.021, dark, 0.009, 0.12);
    block(
      b,
      s * 0.117,
      y + 0.057,
      pitch + 0.088,
      0.127,
      0.094,
      0.006,
      occupied ? 0x17433b : 0x222724,
      0.004,
      0.12,
    );
    for (let i = 0; i < 7; i++) {
      block(b, s * (0.061 + 0.019 * i), y + 0.118, pitch + 0.092, 0.011, 0.007, 0.009, 0x747a70, 0.003);
      screw(b, s * (0.061 + 0.019 * i), y + 0.001, pitch + 0.085);
      if (occupied && modern)
        block(
          b,
          s * 0.119,
          y + 0.033 + i * 0.009,
          pitch + 0.094 + i * 0.00073,
          0.097 - i * 0.011,
          0.0015,
          0.001,
          0x789f82,
          0.0004,
        );
    }
    const side = s * (type === 'A4' ? 0.284 : 0.313);
    block(b, side, y - 0.067, z - 0.058, 0.122, 0.108, 0.625, carbon, 0.009);
    for (let k = 0; k < 3; k++) {
      block(b, side, y - 0.009, z - 0.262 + 0.197 * k, 0.109, 0.012, 0.191, seat, 0.004);
      for (let i = 0; i < 4; i++)
        for (let j = -1; j <= 1; j++) {
          const x = side + 0.031 * j,
            d = z - 0.324 + 0.197 * k + 0.041 * i;
          if (i % 3 === 2) {
            b.tube([x, y - 0.005, d], [x, y + 0.015, d], 0.009, 0x535954, 0.009, 10);
            b.tube([x, y + 0.014, d], [x, y + 0.018, d], 0.007, 0x9c9c8d, 0.008, 10);
          } else {
            b.tube([x, y - 0.005, d], [x, y + 0.009, d + 0.004], 0.0034, metal, 0.0024, 8);
            b.tube(
              [x, y + 0.009, d + 0.004],
              [x, y + 0.013, d + 0.006],
              0.004,
              k === 2 && i === 0 ? 0xaf4333 : 0xaaa997,
              0.004,
              8,
            );
          }
        }
    }
    for (const d of [-0.306, -0.276, 0.204]) {
      block(b, side, y + 0.006, z + d, 0.106, 0.008, 0.006, 0xa9a696, 0.001);
    }
    for (const xx of [0.104, 0.158]) {
      block(b, s * xx, y + 0.052, z + 0.353, 0.094, 0.137, 0.134, 0x262e2f, 0.01);
      block(b, s * xx, y + 0.127, z + 0.354, 0.071, 0.012, 0.116, 0x464e4d, 0.003);
      for (let i = 0; i < 7; i++)
        block(b, s * xx, y + 0.135, z + 0.315 + 0.013 * i, 0.05, 0.006, 0.006, 0x192020, 0.001);
    }
    for (let j = 0; j < 3; j++) {
      const d = 0.014 * j;
      let a = [s * 0.153, y + 0.17 + d, z + 0.202];
      for (let k = 1; k <= 14; k++) {
        const u = k / 14;
        const tip = [
          s * (0.153 + 0.079 * sin(PI * u) - 0.037 * u + d),
          y + 0.17 + d - 0.067 * u + 0.088 * sin(PI * u),
          z + 0.206 + 0.258 * u,
        ];
        b.tube(a, tip, 0.007, k === 11 ? 0x908e7d : 0x242623, 0.007, 8, false);
        a = tip;
      }
    }
  }
  if (!occupied) return;
  const jersey = modern ? 0xa08e66 : 0x565d46,
    padding = modern ? 0x93835e : 0x606850;
  const chest = py - 0.199;
  fairing(
    b,
    0,
    chest,
    z - 0.026,
    [
      [-0.295, 0.155, 0.099],
      [-0.057, 0.187, 0.124],
      [0.006, 0.197, 0.126],
      [0.049, 0.175, 0.104],
      [0.067, 0.1, 0.081],
      [0.074, 0.071, 0.055],
    ],
    jersey,
    18,
    0.74,
  );
  fairing(
    b,
    0,
    chest,
    z - 0.021,
    [
      [0.039, 0.093, 0.093],
      [0.051, 0.099, 0.096],
      [0.074, 0.095, 0.089],
      [0.08, 0.076, 0.078],
    ],
    strap,
    18,
  );
  for (const s of sides) {
    // Continuous cloth sleeve around the bent upper arm, including
    // compression folds in the crook and a stitched outer patch.
    const upper = (u, t, k = 0) => {
      const theta = PI * 2 * u,
        mid = mix(chest + 0.042, y - 0.061, t);
      const f = 0.061 + 0.022 * sin(PI * Math.min(t * 1.35, 1)) - 0.01 * t;
      const wr =
        (0.002 * sin(t * 29 + 3 * sin(theta) + 2 * sin(2 * theta)) +
          0.0019 * cos(t * 53 + 5 * sin(theta - 0.5 * t))) *
          (0.21 + t) +
        0.004 * sin(4 * theta + t * 1.76);
      const r = (f + wr + k) * Math.min(1, sqrt(t * 8), sqrt((1 - t) * 14));
      return [
        s * (0.162 + 0.033 * sin(t * PI) + r * sin(theta)),
        mid + (0.043 * cos(theta) * r) / 0.082,
        z - 0.035 - 0.138 * t * t - r * cos(theta),
      ];
    };
    b.grid(35, 39, (u, t) => upper(u, t), jersey);
    b.grid(14, 14, (u, t) => upper(0.167 + 0.164 * u, 0.223 + 0.244 * t, 0.0021), 0x625e48);
    b.grid(12, 12, (u, t) => upper(0.175 + 0.148 * u, 0.248 + 0.194 * t, 0.0035), 0x7b775f);
    const strip = [
      [s * 0.142, chest - 0.05, z + 0.086],
      [s * 0.142, chest + 0.036, z + 0.047],
      [s * 0.129, chest + 0.069, z - 0.046],
      [s * 0.116, chest + 0.045, z - 0.122],
      [s * 0.086, chest - 0.056, z - 0.164],
      [s * 0.069, y - 0.025, z - 0.148],
    ];
    ribbon(b, strip, 0.067, 0x30372f);
    ribbon(b, strip, 0.048, padding, 0.003);
    ribbon(b, strip, 0.031, 0x565a44, 0.005);
    block(b, s * 0.101, chest + 0.006, z - 0.15, 0.045, 0.051, 0.019, 0x353b35, 0.006, 0.38);
    block(b, s * 0.101, chest + 0.006, z - 0.161, 0.038, 0.039, 0.009, 0x9b997c, 0.004, 0.38);
    block(b, s * 0.101, chest + 0.006, z - 0.167, 0.023, 0.027, 0.006, 0x4d5348, 0.002, 0.38);
    block(b, s * 0.157, chest - 0.046, z - 0.143, 0.064, 0.111, 0.045, strap, 0.012, 0.21);
    block(b, s * 0.157, chest - 0.013, z - 0.166, 0.067, 0.038, 0.011, padding, 0.006, 0.15);
    screw(b, s * 0.157, chest - 0.018, z - 0.173, 0.0046);
    if (b.flaps && seatNo === 0 && s === 1) {
      // Separate elbow pivot. The sleeve meets the existing stitched
      // upper arm and the fingertips end at the right edge of the visor.
      const forearm = new b.constructor();
      const reach = py - y + 0.042;
      forearm.tube([0, 0, 0], [0.027, reach - 0.127, 0.012], 0.054, jersey, 0.043, 24);
      forearm.orb([0, 0, 0], 0.052, 0.046, 0.05, jersey, 18);
      for (const f of [0.14, 0.38, 0.62, 0.83]) {
        const h = f * (reach - 0.13);
        forearm.tube(
          [0.027 * f, h, 0.012 * f],
          [0.027 * f, h + 0.014, 0.012 * f],
          0.058 - 0.01 * f,
          jersey,
          0.053 - 0.011 * f,
          19,
        );
      }
      forearm.tube([0.027, reach - 0.158, 0.012], [0.029, reach - 0.113, 0.012], 0.046, 0x363937, 0.04, 20);
      forearm.orb([0.017, reach - 0.085, 0.01], 0.037, 0.058, 0.035, 0x393f36, 20);
      for (let k = 0; k < 4; k++) {
        const finger = [-0.068 + 0.006 * k, reach - 0.011 * k, -0.019 + 0.018 * k];
        const joint = [0.017, reach - 0.074 - 0.011 * k, -0.016 + 0.018 * k];
        forearm.tube(joint, finger, 0.011, 0x424437, 0.009, 12);
        forearm.orb(finger, 0.01, 0.01, 0.009, 0x464a3d, 12);
      }
      forearm.tube([0.042, reach - 0.096, 0.008], [-0.002, reach - 0.066, 0.049], 0.015, dark, 0.011, 10);
      const arm = forearm.mesh(headPaint, 'Pilot salute');
      arm.position.set(0.173, y - 0.004, z - 0.159);
      arm.rotation.x = -1.24;
      b.helmets.push(arm);
      continue;
    }
    b.tube([s * 0.179, y - 0.007, z - 0.164], [s * 0.136, y + 0.042, z - 0.267], 0.046, jersey, 0.038, 20);
    b.orb([s * 0.114, y + 0.054, z - 0.282], 0.037, 0.031, 0.052, dark, 16);
    for (let k = 0; k < 4; k++)
      b.orb([s * (0.094 + k * 0.013), y + 0.046, z - 0.316], 0.009, 0.021, 0.025, 0x293027, 10);
  }
  const head = b.heloHead ? b.heloHead() : helmet(type, b.constructor);
  head.position.set(0, py, z - 0.057);
  head.userData.seat = seatNo;
  b.helmets.push(head);
}
