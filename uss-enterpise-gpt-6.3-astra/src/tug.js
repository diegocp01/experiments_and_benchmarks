// Aircraft tow tractors. Negative Z is the grille end. The driver's
// station is on the port side. Distances are in metres, relative to deck.
import * as T from 'three';
import { V, poly, instanced } from './kit.js';
import { paintedMarks } from './stencils.js';
import { Metalwork } from './metalwork.js';
import { wornEnamel } from './paint.js';

const both = [-1, 1],
  A = Math.PI * 0.5,
  I = new T.Matrix4();
const tread = 0x242524,
  rubber = 0x1d1e20,
  iron = 0x555957,
  steel = 0x888985,
  patina = 0x606059,
  black = 0x171a1c,
  red = 0x993326;
const ring = new T.TorusGeometry(1, 0.021, 8, 60);
export function tractorDatum(year) {
  const late = year === 2012;
  const width = (late ? 70 : 65) * 0.0254,
    height = (late ? 40 : 36) * 0.0254,
    length = 117 * 0.0254;
  const wheels = [];
  for (const side of both)
    for (const front of [true, false]) {
      const r = (front ? 0.274 : 0.366) * (late ? 1.034 : 1);
      const w = front ? 0.187 : 0.212;
      const x = side * (width * 0.5 - w * 0.5 - 0.031);
      wheels.push({ front, r, w, x, z: front ? -0.852 : 0.738, side });
    }
  return { width, height, length, wheels };
}

function tire(b, { front, r, w, x, z, side }, rim) {
  const y = r;
  b.rod(iron, 0.091, [x * 0.53, y, z], [x, y, z]);
  const revolve = (col, rows, n = 72) => {
    const lathe = new T.LatheGeometry(
      rows.map(([q, d]) => new T.Vector2(q * r, d * w)),
      n,
    );
    b.part(lathe, col, x, y, z, 1, 1, 1, 0, 0, -A * side);
  };
  // Moulded casing and a separate pressed wheel. A slight flat is left at
  // the contact patch instead of letting the raised treads pierce the deck.
  revolve(rubber, [
    [0.536, -0.36],
    [0.57, -0.46],
    [0.643, -0.498],
    [0.736, -0.512],
    [0.855, -0.495],
    [0.928, -0.48],
    [0.968, -0.436],
    [0.987, -0.36],
    [0.99, -0.26],
    [0.99, 0.26],
    [0.987, 0.36],
    [0.968, 0.436],
    [0.928, 0.48],
    [0.855, 0.495],
    [0.82, 0.501],
    [0.815, 0.508],
    [0.803, 0.509],
    [0.8, 0.503],
    [0.739, 0.512],
    [0.678, 0.507],
    [0.649, 0.497],
    [0.646, 0.49],
    [0.638, 0.49],
    [0.631, 0.493],
    [0.562, 0.45],
    [0.536, 0.36],
    [0.536, -0.36],
  ]);
  revolve(rim, [
    [0.002, -0.4],
    [0.564, -0.4],
    [0.581, -0.32],
    [0.581, 0.35],
    [0.596, 0.448],
    [0.59, 0.477],
    [0.578, 0.48],
    [0.567, 0.46],
    [0.558, 0.355],
    [0.553, 0.31],
    [0.53, 0.25],
    [0.49, 0.205],
    [0.4, 0.198],
    [0.357, 0.215],
    [0.3, 0.26],
    [0.254, 0.29],
    [0.001, 0.295],
  ]);
  revolve(patina, [
    [0.474, 0.207],
    [0.481, 0.207],
    [0.49, 0.214],
    [0.494, 0.223],
  ]);
  revolve(steel, [
    [0.556, 0.439],
    [0.56, 0.467],
    [0.569, 0.488],
    [0.582, 0.49],
    [0.59, 0.482],
  ]);
  const center = x + side * w * 0.3;
  b.cyl(iron, center, y, z, r * 0.204, 0.049, 0, A);
  b.cyl(rim, center + side * 0.027, y, z, r * 0.171, 0.035, 0, A);
  b.cyl(patina, center + side * 0.045, y, z, r * 0.126, 0.006, 0, A);
  b.cyl(rim, center + side * 0.05, y, z, r * 0.113, 0.008, 0, A);
  const lugs = front ? 5 : 8;
  for (let k = 0; k < lugs; k++) {
    const a = (k * 4 * A) / lugs;
    b.stud(
      side,
      x + side * w * 0.255,
      y + r * 0.302 * Math.cos(a),
      z + r * 0.302 * Math.sin(a),
      0.0123,
      steel,
      0.41 * k,
    );
    b.cyl(
      0x3e4140,
      x + side * w * 0.213,
      y + r * 0.428 * Math.cos(a + 0.24),
      z + r * 0.428 * Math.sin(a + 0.24),
      0.011,
      0.005,
      0,
      A,
    );
  }
  const n = front ? 45 : 55;
  const at = (d, q, a) => [x + d * w, Math.max(0, y + r * q * Math.cos(a)), z + r * q * Math.sin(a)];
  for (let k = 0; k < n; k++) {
    const a = (k * 4 * A) / n;
    for (const s of both) {
      const a0 = a + (s > 0 ? 0.031 : 0);
      const segments = [
        [0.004, 0.99, -0.016],
        [0.295, 0.99, 0.034],
        [0.425, 0.973, 0.047],
        [0.472, 0.935, 0.057],
      ];
      const points = segments.flatMap(([d, q, da]) => [
        at(s * d, q + 0.01, a0 + da),
        at(s * d, q + 0.01, a0 + da + 0.073),
        at(s * d, q - 0.018, a0 + da),
        at(s * d, q - 0.018, a0 + da + 0.073),
      ]);
      const ix = [];
      for (let j = 0; j < 12; j += 4)
        for (const [l, h] of [
          [0, 1],
          [1, 3],
          [2, 0],
        ]) {
          ix.push(j + l, j + h, j + h + 4, j + l, j + h + 4, j + l + 4);
        }
      ix.push(12, 13, 15, 12, 15, 14, 0, 3, 1, 0, 2, 3);
      if (s < 0) ix.reverse();
      b.add(poly(points, ix), tread, I);
    }
  }
}
// Extrude a side elevation across the tractor. This leaves open, circular
// wheel arches in the cast body, with a rolled edge and shadow inside.
function fender(b, datum, tint, x, width, lo, hi, top, bottom) {
  const { z, r, side } = datum,
    rad = r + 0.025;
  const f = new T.Shape();
  f.moveTo(lo, top);
  f.lineTo(hi, top);
  f.lineTo(hi, bottom);
  f.lineTo(z + rad, bottom);
  f.lineTo(z + rad, r);
  f.absarc(z, r, rad, 0, Math.PI, false);
  f.lineTo(z - rad, bottom);
  f.lineTo(lo, bottom);
  f.closePath();
  const g = new T.ExtrudeGeometry(f, {
    depth: width - 0.012,
    curveSegments: 28,
    bevelSize: 0.006,
    bevelThickness: 0.006,
    bevelSegments: 3,
  });
  g.translate(0, 0, -(width - 0.012) * 0.5);
  b.part(g, tint, x, 0, 0, 1, 1, 1, 0, -A);
  const q = x + side * (width / 2 - 0.009);
  const pos = (a) => [q, r + rad * Math.sin(a), z + rad * Math.cos(a)];
  for (let i = 0; i < 32; i++) b.rod(0x4d483e, 0.005, pos((i * Math.PI) / 32), pos(((i + 1) * Math.PI) / 32));
}

function crossing(b, x, y, z, w, h, side = 0) {
  const back = side ? 'x' : 'z';
  const toward = Math.sign(side || z);
  const start = (p, q, d) => (back === 'z' ? [x + p, y + q, z + d * toward] : [x + d * toward, y + q, z + p]);
  b.box(black, x, y, z, side ? 0.006 : w, h, side ? w : 0.006);
  for (const s of both) {
    for (let j = -w / 2 - h * 0.7; j < w / 2 + h * 0.7; j += 0.036) {
      const lo = Math.max(-h * 0.47, (-w * 0.49 - j) / 1.47),
        hi = Math.min(h * 0.47, (w * 0.49 - j) / 1.47);
      if (hi - lo > 0.004)
        b.rod(iron, 0.0026, start(j + lo * 1.47, lo * s, 0.005), start(j + hi * 1.47, hi * s, 0.005));
    }
  }
}
// Recessed signal lamps, radiator shutters, painted front bumper and
// end castings. The markings also wrap around the bumper corners.
function front(b, year, paint, top, W, L) {
  const old = year === 1963,
    modern = year === 2012;
  const nose = top - 0.191;
  const y0 = 0.146,
    y1 = old ? 0.359 : 0.344,
    band = y1 - y0;
  const face = modern ? 0x717776 : paint;
  const grille = W - 0.211;
  b.rounded(paint, 0, (y0 + y1) * 0.5, -L + 0.153, 2 * W, band, 0.306, 0.018);
  b.rounded(paint, 0, (y1 + nose) * 0.5, -L + 0.16, 2 * W - 0.015, nose - y1, 0.259, 0.03);
  b.rounded(black, 0, (y1 + nose) * 0.5, -L + 0.037, 2 * grille, nose - y1 - 0.019, 0.021, 0.007);
  for (let i = 0; i < 7; i++) {
    const h = (nose - y1 - 0.026) / 7;
    b.box(iron, 0, y1 + 0.036 + h * i, -L + 0.018, 2 * grille - 0.009, 0.004, 0.025, 0.426);
    b.rounded(face, 0, y1 + 0.033 + h * i, -L + 0.014, 2 * grille - 0.012, h * 0.66, 0.028, 0.0038, 0.234);
  }
  for (let j = 0; j < (old ? 2 : 3); j++)
    b.box(iron, (j - (old ? 0.5 : 1)) * 0.38, (y1 + nose) * 0.5, -L + 0.023, 0.012, nose - y1 - 0.03, 0.022);
  const n = old ? 5 : 8,
    step = (W - 0.05) / n;
  for (const s of both) {
    // Diagonal enamel stripes are individual strips, not a repeating map.
    for (let j = 0; j < n; j++) {
      const x = 0.035 + j * step;
      const shift = old ? -0.078 * s : -0.081;
      const p = (u, v) => [s * (x + u + (v - 0.5) * shift), y0 + 0.008 + v * (band - 0.016), -L - 0.0014];
      const corners = [p(0, 0), p(0.494 * step, 0), p(0.494 * step, 1), p(0, 1)];
      b.add(poly(corners, s < 0 ? [0, 1, 2, 0, 2, 3] : [0, 2, 1, 0, 3, 2]), black, I);
    }
    for (let k = 0; k < 3; k++) {
      const z = -L + 0.021 + k * 0.096;
      b.add(
        poly(
          [
            [s * (W + 0.001), y0 + 0.009, z],
            [s * (W + 0.001), y0 + 0.009, z + 0.045],
            [s * (W + 0.001), y1 - 0.009, z + 0.079],
            [s * (W + 0.001), y1 - 0.009, z + 0.034],
          ],
          [0, 1, 2, 0, 2, 3],
        ),
        black,
        I,
      );
    }
    const x = s * (W - 0.106),
      Y = nose - 0.116;
    for (const [y, r, col] of [
      [Y, 0.069, old ? 0xaaa290 : 0x252729],
      [Y - 0.119, 0.034, old ? 0xd2b66c : 0x776955],
    ]) {
      b.cyl(iron, x, y, -L + 0.012, r * 1.23, 0.041, A);
      b.cyl(black, x, y, -L - 0.008, r * 1.12, 0.014, A);
      b.cyl(col, x, y, -L - 0.016, r, 0.014, A);
      b.part(ring, steel, x, y, -L - 0.023, r, r, r);
      for (let k = -5; k <= 5; k++) {
        const q = k / 6;
        b.box(old ? 0x83877d : 0x393b39, x + r * q, y, -L - 0.023, 0.0016, 1.81 * r * Math.sqrt(1 - q * q), 0.002);
      }
      if (!old) b.rounded(face, x, y + 0.009, -L - 0.027, r * 1.91, r * 0.311, 0.016, 0.0036);
    }
    b.rounded(paint, x, nose - 0.094, -L + 0.236, 0.196, 0.182, 0.396, 0.055);
    if (modern) {
      b.rounded(red, s * (W - 0.002), nose - 0.197, -L + 0.186, 0.013, 0.058, 0.088, 0.005);
      b.rounded(0xf9c146, s * (W + 0.004), nose - 0.203, -L + 0.18, 0.004, 0.035, 0.069, 0.002);
      b.rod(
        steel,
        0.009,
        [s * (W - 0.012), nose - 0.161, -L + 0.065],
        [s * (W + 0.005), nose - 0.229, -L + 0.029],
      );
    }
    // Stamped panels lining the upper bonnet.
    if (s > 0) b.rounded(paint, 0, nose + 0.072, -L + 0.484, 2 * W - 0.039, 0.135, 0.885, 0.027);
    crossing(b, s * (W - 0.393), nose + 0.074, -L + 0.039, 0.426, 0.084);
    crossing(b, s * (W - 0.019), nose + 0.074, -L + 0.486, 0.213, 0.078, s);
    b.box(modern ? 0xe1ad2f : 0xe5e1cb, s * (W - 0.021), nose + 0.087, -L + 0.098, 0.007, 0.037, 0.078);
    b.box(modern ? 0xe1ad2f : 0xe5e1cb, s * (W - 0.094), nose + 0.087, -L + 0.041, 0.102, 0.037, 0.006);
    for (const z of [-L + 0.647, -L + 0.804])
      b.rod(steel, 0.007, [s * (W - 0.029), nose + 0.07, z], [s * (W + 0.007), nose + 0.07, z]);
    b.rod(
      paint,
      0.009,
      [s * (W + 0.007), nose + 0.07, -L + 0.647],
      [s * (W + 0.007), nose + 0.07, -L + 0.804],
      true,
    );
  }
  b.rounded(0x353736, 0, nose + 0.143, -L + 0.481, 2 * W - 0.052, 0.015, 0.858, 0.006);
  for (const sign of both)
    for (let j = 0; j < 3; j++) {
      b.cyl(patina, sign * (W - 0.047), nose + 0.151, -L + 0.132 + j * 0.323, 0.008, 0.003);
    }
}

function hitch(b, p, L, color) {
  const z = p * (L - 0.018);
  b.rounded(color, 0, 0.253, z, 0.248, 0.157, 0.104, 0.012);
  b.rounded(0x68352b, 0, 0.252, z + p * 0.045, 0.134, 0.107, 0.092, 0.01);
  for (const s of both) {
    b.rounded(color, 0, 0.256 + s * 0.054, z + p * 0.092, 0.14, 0.029, 0.157, 0.013);
    for (const d of both) b.cyl(iron, s * 0.105, 0.251 + d * 0.043, z + p * 0.056, 0.012, 0.024, A);
  }
  b.cyl(steel, 0, 0.253, z + p * 0.127, 0.026, 0.185);
  b.cyl(color, 0, 0.343, z + p * 0.127, 0.036, 0.016);
  b.cyl(iron, 0, 0.154, z + p * 0.127, 0.029, 0.015);
  b.part(new T.TorusGeometry(0.029, 0.007, 7, 20), color, 0, 0.367, z + p * 0.126, 1, 1, 1, 0, -0.33);
}
export const helmZ = -0.261,
  helmTilt = 0.943,
  helmHeight = (top) => 0.911 + (top - 0.9144) * 0.113;
function cab(b, paint, top, W) {
  const x = -(W - 0.249);
  b.rounded(0x444848, x, 0.202, -0.091, 0.498, 0.036, 0.958, 0.011);
  b.rounded(paint, -W + 0.017, 0.211, -0.091, 0.034, 0.059, 0.949, 0.007);
  for (let k = 0; k < 12; k++) {
    b.box(iron, x, 0.223, -0.509 + k * 0.035, 0.422, 0.008, 0.009);
  }
  // Recessed operator footwell and separate treaded pedals.
  b.rounded(paint, x, 0.313, 0.143, 0.487, 0.221, 0.329, 0.02);
  b.rounded(paint, x, 0.48, -0.511, 0.487, 0.514, 0.102, 0.021, 0.074);
  for (const a of [-0.119, 0.118]) {
    b.rod(iron, 0.012, [x + a, 0.209, -0.453], [x + a, 0.222, -0.32], true);
    b.rounded(black, x + a, 0.2396, -0.32, 0.104, 0.015, 0.144, 0.006, 0.108);
    for (let k = -3; k <= 3; k++)
      b.box(iron, x + a, 0.2476 + 0.0020592 * k, -0.32 - 0.019 * k, 0.091, 0.003, 0.006, 0.108);
  }
  const topDash = top - 0.188;
  b.rounded(paint, x, topDash - 0.08, -0.437, 0.471, 0.197, 0.147, 0.029, -0.19);
  b.rounded(black, x, topDash - 0.074, -0.358, 0.429, 0.15, 0.022, 0.008, -0.19);
  for (let i = -2; i <= 2; i++) {
    const u = x + 0.078 * i,
      r = i === 0 ? 0.038 : 0.026,
      Y = topDash - 0.054;
    b.cyl(steel, u, Y, -0.349, r, 0.02, A - 0.19);
    b.cyl(0x252626, u, Y, -0.337, r * 0.88, 0.007, A - 0.19);
    for (let k = 0; k < 11; k++) {
      const a = k * 0.433 - 0.57;
      b.box(
        0xcac9b0,
        u + 0.71 * r * Math.cos(a),
        Y + 0.71 * r * Math.sin(a),
        -0.334 - 0.134 * r * Math.sin(a),
        r * 0.18,
        0.0017,
        0.003,
        0,
        0,
        a,
      );
    }
    const theta = i * 1.1;
    b.box(
      0xe6dbc8,
      u + 0.222 * r * Math.sin(theta),
      Y - 0.222 * r * Math.cos(theta),
      -0.331,
      0.0028,
      r,
      0.002,
      0,
      0,
      theta,
    );
    b.cyl(i === 2 ? red : iron, u, Y - 0.061, -0.33, 0.0095, 0.029, A - 0.16);
    b.cyl(i === -1 ? 0xd57931 : 0xbfbdb3, u, Y - 0.061, -0.315, 0.006, 0.003, A - 0.16);
  }
  b.rounded(black, x, 0.388, 0.118, 0.43, 0.046, 0.361, 0.018);
  b.rounded(0x282828, x, 0.431, 0.119, 0.419, 0.083, 0.341, 0.034);
  for (let k = -3; k <= 3; k++) {
    b.rounded(0x262626, x + k * 0.052, 0.466, 0.113, 0.05, 0.022, 0.296, 0.01);
  }
  // Wheel, column, horn boss and selector, with a visible rubber gaiter.
  const C = [x, helmHeight(top), helmZ],
    rotx = -helmTilt;
  b.rod(iron, 0.026, [x, C[1] - 0.228, -0.456], C, true);
  b.part(new T.TorusGeometry(0.169, 0.014, 12, 64), black, ...C, 1, 1, 1, rotx);
  for (let j = 0; j < 3; j++) {
    const a = (j * 4 * A) / 3 + 0.243;
    b.rod(
      iron,
      0.009,
      C,
      [
        x + 0.17 * Math.cos(a),
        C[1] + 0.17 * Math.sin(a) * Math.cos(rotx),
        C[2] + 0.17 * Math.sin(a) * Math.sin(rotx),
      ],
      true,
    );
  }
  b.cyl(black, ...C, 0.038, 0.061, A + rotx);
  b.cyl(0x55574f, x, C[1] + 0.024, C[2] + 0.024, 0.028, 0.014, A + rotx);
  b.rounded(iron, 0.004, 0.748, 0.013, 0.149, 0.027, 0.354, 0.01);
  for (let k = -1; k <= 1; k++) b.rounded(black, 0.004 + k * 0.038, 0.763, 0.015, 0.016, 0.006, 0.29, 0.003);
  b.rod(black, 0.011, [0.016, 0.737, -0.064], [-0.006, 0.89, -0.017], true);
  b.ball(black, -0.006, 0.89, -0.017, 0.026, 0.029, 0.026);
  for (let k = 0; k < 6; k++)
    b.cyl(iron, 0.016 - 0.002 * k, 0.765 + 0.008 * k, -0.064 + 0.002 * k, 0.031 - 0.002 * k, 0.006);
}
function aft(b, year, paint, top, W, L) {
  // Low tool deck. The modern profile has a wider solid starboard
  // locker. The early port step carries a large two-dimensional number.
  const old = year === 1963,
    late = year === 2012;
  b.rounded(paint, 0.235, 0.472, -0.041, 2 * W - 0.517, 0.45, 0.81, 0.02);
  b.rounded(paint, 0.236, 0.606, -0.12, 2 * W - 0.506, 0.189, 0.901, 0.031);
  b.rounded(0x373a39, 0.237, 0.697, -0.131, 2 * W - 0.517, 0.011, 0.864, 0.004);
  const y = top - 0.154;
  b.rounded(paint, 0, y, 0.856, 2 * W - 0.006, 0.196, 1.208, 0.029);
  b.rounded(0x303331, 0, y + 0.101, 0.858, 2 * W - 0.017, 0.019, 1.183, 0.008);
  if (!late) {
    // Taller rear wheels on the older tractors have a raised shoulder.
    for (const s of both) b.rounded(paint, s * (W - 0.116), y + 0.049, 0.762, 0.207, 0.092, 0.752, 0.023);
  }
  for (const s of both) {
    b.rounded(paint, s * (W - 0.157), 0.464, L - 0.159, 0.305, 0.598, 0.298, 0.022);
    b.rounded(paint, s * (W - 0.136), 0.498, 0.317, 0.265, 0.527, 0.129, 0.019);
    b.rounded(black, s * (W - 0.117), 0.62, L - 0.005, 0.169, 0.125, 0.015, 0.007);
    b.cyl(steel, s * (W - 0.116), 0.626, L + 0.004, 0.045, 0.019, A);
    b.cyl(red, s * (W - 0.116), 0.626, L + 0.014, 0.035, 0.018, A);
    b.cyl(iron, s * (W - 0.116), 0.496, L + 0.012, 0.018, 0.021, A);
    if (s > 0) b.rounded(paint, 0, 0.452, L - 0.122, 2 * W - 0.019, 0.548, 0.203, 0.029);
    b.rod(steel, 0.012, [s * 0.215, 0.595, L - 0.043], [s * 0.28, 0.595, L + 0.016], true);
    b.rod(iron, 0.012, [s * 0.28, 0.595, L + 0.016], [s * 0.59, 0.595, L + 0.016], true);
    b.rod(steel, 0.012, [s * 0.59, 0.595, L + 0.016], [s * 0.625, 0.595, L - 0.031], true);
    for (const z of [0.352, 1.139, 1.352]) {
      for (const Y of [0.301, 0.59]) b.stud(s, s * (W - 0.005), Y, z, 0.009, steel, z * 5);
    }
    b.box(late ? 0xe7ad32 : 0xe2dfcd, s * (W - 0.003), y + 0.029, 1.318, 0.006, 0.036, 0.167);
    const n = old ? 4 : 7,
      d = (W - 0.05) / n;
    for (let i = 0; i < n; i++) {
      const l = s * (0.007 + d * i),
        r = s * (0.007 + d * (i + 0.48)),
        a = (old ? 0.121 : 0.093) * (old ? 1 : s);
      b.add(
        poly(
          [
            [l, 0.198, L - 0.019],
            [r, 0.198, L - 0.019],
            [r + a, 0.441, L - 0.019],
            [l + a, 0.441, L - 0.019],
          ],
          [0, 1, 2, 0, 2, 3],
        ),
        black,
        I,
      );
    }
  }
  // The engine access cover spans the opening in the starboard locker.
  b.rounded(paint, W - 0.493, 0.721, -0.112, 0.977, 0.023, 0.812, 0.009);
  b.rounded(0x333535, W - 0.493, 0.734, -0.112, 0.944, 0.007, 0.788, 0.003);
  for (const z of [-0.49, 0.242]) {
    for (const s of both) {
      b.cyl(steel, W - 0.493 + 0.441 * s, 0.739, z, 0.009, 0.003);
      b.box(iron, W - 0.493 + 0.441 * s, 0.741, z, 0.002, 0.001, 0.009);
    }
  }
  b.rounded(paint, -0.25, 0.68, -0.076, 0.205, 0.038, 0.638, 0.012);
  // Raised stowage rails and recessed fittings in the starboard flank.
  b.rounded(paint, W - 0.015, 0.46, -0.065, 0.028, 0.519, 0.867, 0.01);
  for (const z of [-0.407, 0.25]) {
    b.box(patina, W - 0.001, 0.449, z, 0.002, 0.427, 0.0034);
    for (const d of [-1, 1]) b.stud(1, W, 0.452 + 0.178 * d, z + 0.026, 0.0078, steel, d);
  }
  b.box(iron, W, 0.664, -0.082, 0.005, 0.006, 0.614);
  b.box(iron, W, 0.232, -0.082, 0.005, 0.006, 0.614);
  b.box(late ? 0xe0b44b : 0xded8b4, W, 0.257, -0.08, 0.003, 0.035, 0.163);
  b.rounded(black, W, 0.609, 0.163, 0.012, 0.041, 0.085, 0.006);
  b.rod(steel, 0.007, [W + 0.006, 0.61, 0.136], [W + 0.006, 0.61, 0.19], true);
  b.rounded(paint, -W + 0.019, 0.338, 0.142, 0.035, 0.282, 0.332, 0.014);
  b.stud(-1, -W + 0.001, 0.262, 0.27, 0.007, iron, 0.08);
  b.stud(-1, -W + 0.001, 0.43, 0.272, 0.007, iron, 0.08);
  // Rear edge reinforcement, hinge pins and worn grip strips.
  for (const s of both) {
    for (const z of [0.299, 1.412]) {
      b.box(iron, s * 0.4, y + 0.114, z, 0.144, 0.008, 0.028);
      for (const a of [-1, 1]) b.cyl(steel, s * 0.4 + a * 0.047, y + 0.119, z, 0.006, 0.004);
    }
    b.cyl(iron, s * (W - 0.032), y + 0.112, 0.576, 0.015, 0.006);
    b.cyl(patina, s * (W - 0.032), y + 0.116, 0.576, 0.012, 0.003);
  }
}
function stowedKit(b, year, top) {
  const late = year === 2012;
  const y = top - 0.043;
  const link = new T.TorusGeometry(0.024, 0.006, 6, 12);
  const path = new T.CatmullRomCurve3(
    [
      [-0.412, y + 0.022, 0.648],
      [-0.467, y + 0.026, 0.947],
      [-0.214, y + 0.032, 0.994],
      [0.074, y + 0.025, 0.747],
      [0.273, y + 0.024, 0.732],
      [0.427, y + 0.024, 1.003],
      [0.208, y + 0.021, 0.992],
      [-0.213, y + 0.037, 0.848],
      [-0.372, y + 0.024, 0.743],
      [-0.144, y + 0.067, 0.734],
      [0.093, y + 0.069, 0.821],
      [0.449, y + 0.021, 0.792],
    ].map((p) => new V(...p)),
  );
  const count = Math.round(path.getLength() / 0.053);
  for (let i = 0; i < count; i++) {
    const t = i / (count - 1),
      axis = path.getTangentAt(t),
      p = path.getPointAt(t);
    const q = new T.Quaternion().setFromUnitVectors(new V(1, 0, 0), axis);
    q.multiply(
      new T.Quaternion().setFromAxisAngle(new V(1, 0, 0), Math.PI * 0.5 * (i % 2) + 0.31 * Math.sin(i * 2.28)),
    );
    b.add(link, i % 3 === 0 ? 0x524839 : 0x685d47, new T.Matrix4().compose(p, q, new V(1.56, 0.744, 0.882)));
  }
  if (late) {
    for (const s of both) {
      const z = 0.828 + s * 0.317;
      b.rounded(0xb4611c, 0, y + 0.057, z, 0.91, 0.109, 0.129, 0.018);
      b.rounded(0x372f26, 0, y + 0.109, z, 0.867, 0.015, 0.116, 0.006);
      for (const side of both) {
        b.cyl(0x432f21, 0.451 * side, y + 0.051, z, 0.029, 0.017, 0, A);
        b.cyl(0xb5a586, 0.455 * side, y + 0.051, z, 0.023, 0.016, 0, A);
        b.cyl(0x342924, 0.458 * side, y + 0.051, z, 0.016, 0.015, 0, A);
      }
      for (let j = -13; j <= 13; j++) {
        b.box(iron, j * 0.03, y + 0.118, z, 0.01, 0.006, 0.102, 0, 0.24);
      }
    }
  } else {
    // A coil of heavy deck line lying on the non-skid bonnet.
    for (let j = 0; j < 3; j++) {
      const path = new T.CatmullRomCurve3(
        Array.from({ length: 48 }, (_, i) => {
          const a = (i * 4 * A) / 48;
          return new V(
            -0.176 + 0.434 * Math.cos(a),
            y + 0.032 + j * 0.052 + 0.004 * Math.sin(3 * a + j),
            -0.949 + 0.257 * Math.sin(a),
          );
        }),
        true,
      );
      for (let s = 0; s < 3; s++) {
        const twist = new T.CatmullRomCurve3(
          Array.from({ length: 187 }, (_, i) => {
            const t = i / 187,
              a = 4 * A * (t * 32 + s / 3);
            const p = path.getPointAt(t),
              v = path.getTangentAt(t);
            return p.add(new V(0.012 * v.z * Math.cos(a), 0.012 * Math.sin(a), -0.012 * v.x * Math.cos(a)));
          }),
          true,
        );
        b.add(new T.TubeGeometry(twist, 282, 0.014, 6, true), s === 2 ? 0x524938 : 0x463d32, I);
      }
    }
  }
}
// Straight run past the island, between the ends of the parking line.
// Integrate a cosine speed ramp exactly at either end of the roll. This
// keeps position, velocity and acceleration continuous through the stops.
export const laneX = 12.41,
  laneZ = 58.6,
  driveLength = 13.1;
function travel(t, duration, ramp) {
  if (t <= 0) return [0, 0];
  if (t >= duration) return [driveLength, 0];
  const v = driveLength / (duration - ramp);
  const r = Math.min(t, duration - t);
  if (r >= ramp) return [(t - ramp * 0.5) * v, v];
  const angle = (Math.PI * r) / ramp;
  const dx = 0.5 * v * (r - (ramp * Math.sin(angle)) / Math.PI);
  return [t < duration * 0.5 ? dx : driveLength - dx, 0.5 * v * (1 - Math.cos(angle))];
}
export function driveCycle(t) {
  const phase = (t + 1.25) % 32;
  const [a, u] = travel(phase, 10.3, 2.31);
  const [b, v] = travel(phase - 16.4, 12.5, 2.8);
  const look = (x) => (x <= 0 ? 0 : x >= 1 ? 1 : 0.5 - 0.5 * Math.cos(Math.PI * x));
  return { distance: a - b, speed: u - v, reverse: look((phase - 14.5) / 1.45) - look((phase - 29.1) / 1.6) };
}
export function towTractors(group, year, chassis) {
  const { width, height: top, length, wheels } = tractorDatum(year);
  const old = year === 1963,
    modern = year === 2012,
    L = length * 0.5,
    W = width * 0.5;
  const paint = old ? 0xe2ad38 : modern ? 0xd6d4c8 : 0xedae27;
  const b = new Metalwork();
  const moving = new T.Group(),
    wheelParts = [];
  moving.name = 'Duty tractor';
  group.add(moving);
  moving.position.setFromMatrixPosition(chassis.at(-1));
  const parked = chassis.slice(0, -1);
  b.rounded(iron, 0.132, 0.335, 0, 2 * W - 0.83, 0.288, length - 0.134, 0.021);
  b.rounded(paint, 0.097, 0.474, 0, 2 * W - 0.874, 0.425, length - 0.137, 0.024);
  for (const w of wheels) {
    const { front: f, side: s } = w;
    const rolling = new Metalwork();
    tire(rolling, w, modern ? 0xbdbab0 : old ? 0xc0bbac : paint);
    rolling.flush();
    wheelParts.push(rolling.chunks[0]);
    fender(
      b,
      w,
      paint,
      s * (W - 0.147),
      0.278,
      f ? -L + 0.102 : 0.273,
      f ? -0.46 : L - 0.07,
      f ? top - 0.193 : top - 0.067,
      0.203,
    );
  }
  front(b, year, paint, top, W, L);
  for (const end of both) hitch(b, end, L, modern ? 0xa33726 : 0x622c1c);
  cab(b, paint, top, W);
  aft(b, year, paint, top, W, L);
  stowedKit(b, year, top);
  b.flush();
  const mat = wornEnamel(
    new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.688, metalness: 0.146, side: T.DoubleSide }),
  );
  function fixed(chunk) {
    const fleet = instanced(group, chunk, mat, parked);
    fleet.name = 'Tow tractors';
  }
  function movingPart(chunk, tag, x = 0, y = 0, z = 0) {
    const o = new T.Mesh(chunk, mat);
    o.position.set(x, y, z);
    o.name = tag;
    o.castShadow = o.receiveShadow = true;
    moving.add(o);
    return o;
  }
  for (const chunk of b.chunks) {
    fixed(chunk);
    movingPart(chunk, 'Duty tractor frame');
  }
  const staticWheels = new Metalwork();
  for (const [i, w] of wheels.entries()) {
    const geo = wheelParts[i];
    staticWheels.add(geo, 0xffffff, I);
    // The new wheel origin lies on the axle. Rotate by signed distance/r.
    geo.translate(0, -w.r, -w.z);
    w.mesh = movingPart(geo, 'Rolling tractor tire', 0, w.r, w.z);
  }
  staticWheels.flush();
  staticWheels.chunks.forEach(fixed);
  // V-3 numerals and V-1 shop markings change per vehicle. The two
  // prominent 1963 stencils are visible in the ship's cruise book.
  const parkedTags = paintedMarks(),
    movingTags = paintedMarks();
  let tags = parkedTags;
  const digits = ['3', '5', '8', '2', '4', '9', '1', '6'];
  const vehicleCodes = ['205', '217', '268', '254', '228', '247', '233', '252'];
  const mark = (str, x, y, z, w, h, side, xf, dye = 0x1a1b1d) => {
    tags.print(
      str,
      (u, v) => new V(x, y + (0.5 - v) * h, z + side * (0.5 - u) * w).applyMatrix4(xf).toArray(),
      dye,
      1,
      1,
    );
  };
  for (const [i, origin] of chassis.entries()) {
    const active = i === chassis.length - 1;
    tags = active ? movingTags : parkedTags;
    const xf = active ? I : origin;
    mark(digits[i], -W - 0.00055, 0.341, 0.122, old ? 0.15 : 0.128, old ? 0.233 : 0.196, -1, xf);
    if (!old) {
      mark('GPCX', W + 0.00065, 0.535, -0.07, 0.234, 0.082, 1, xf);
      mark(
        modern ? 'SGM0' + digits[i] + '6' : '5MH' + vehicleCodes[i],
        W + 0.00065,
        0.434,
        -0.07,
        0.316,
        0.073,
        1,
        xf,
      );
    } else mark(digits[i], W + 0.00065, 0.46, -0.06, 0.2, 0.327, 1, xf);
    for (const s of both) {
      if (!modern) mark('5MH' + vehicleCodes[i], s * (W - 0.0187), top - 0.116, -L + 0.258, 0.207, 0.049, s, xf);
      if (modern) mark('GPCX', s * (W - 0.0068), top - 0.242, -L + 0.234, 0.142, 0.043, s, xf);
      mark('LIFT', s * (W - 0.001), 0.569, 1.315, 0.087, 0.026, s, xf);
    }
  }
  parkedTags.finish(group, 'Tow tractor markings');
  movingTags.finish(moving, 'Duty tractor markings');
  const state = { moving, wheels, speed: 0, reverse: 0, distance: 0 };
  state.update = (t) => {
    const m = driveCycle(t);
    Object.assign(state, m);
    moving.position.z = laneZ - m.distance;
    for (const w of wheels) w.mesh.rotation.x = -m.distance / w.r;
  };
  return state;
}
