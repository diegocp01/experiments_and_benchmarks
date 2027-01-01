// Aircraft photographed at Cannes during the 1963 Mediterranean cruise.
// Projection is in local metres. The Bureau Number suffix only appears when
// the photographed airframe can be paired with the three-digit nose number.
import { stencil } from './stencils.js';
const black = 0x1c2227,
  red = 0xaf242a,
  white = 0xf6f4e9,
  yellow = 0xf3b62a;
const sides = [-1, 1];
const bureau = {
  F4: { 114: '0437' },
  F8: { 211: '9206', 202: '0303' },
  A4: { 504: '9639', 606: '0596' },
  A5: { 709: '9285' },
  RF8: { 904: '146883', 903: '145627' },
  A1: { 405: '39700' },
};
function vertical(fin, s, z, y, w, h, d = 0.003) {
  return (u, v) => fin.plot(y + (0.5 - v) * h, z + s * (0.5 - u) * w, s, d);
}
function side(fus, s, z, y, w, h, d = 0.002) {
  return (u, v) => {
    const p = z + s * (0.5 - u) * w,
      q = y + (0.5 - v) * h;
    return [s * (fus.breadth(p, q, s) + d), q, p];
  };
}
function verticalWord(b, fin, s, word, z, y, w, h, ink = black, extra) {
  stencil(b, word, vertical(fin, s, z, y, w, h, extra), ink, 9, 10);
}
function sideWord(b, fus, s, word, z, y, w, h, tint = black) {
  stencil(b, word, side(fus, s, z, y, w, h), tint, 5, 8);
}
function wingMark(b, foil, side, x, z, w) {
  b.detail(side < 0 ? 'port upper wing insignia' : 'starboard lower wing insignia', () => {
    b.grid(
      23,
      12,
      (u, v) => foil.plot(x + (0.5 - u) * w, z + (v - 0.5) * w * 0.501, -side, 0.0028),
      0xffffff,
      (u, v) => [4 + 631 * u, 1450 + 330 * v],
    );
  });
}
function doubleStripe(b, tip, ink, usStyle) {
  for (const face of sides) {
    b.grid(7, 18, (u, v) => tip(0.866 + u * 0.133, v, face, 0.0017), ink);
    for (let i = 0; i < 3; i++) {
      const offset = 0.026 + i * 0.321;
      const shape = usStyle ? '#' : '*';
      stencil(
        b,
        shape,
        (u, v) => tip(0.932 + 0.126 * (0.5 - v), offset + 0.301 * u, face, 0.0036),
        usStyle ? red : black,
        6,
        6,
      );
    }
  }
}
function diamondbacks(b, fin, fus, s) {
  // Red rudder with pale diamond details, the white outlined lozenge and
  // vertical AE lettering in the port and starboard views of 150437.
  b.grid(38, 14, (u, v) => fin(0.126 + 0.78 * u, 0.77 + v * 0.229, s, 0.0023), red);
  for (let i = 0; i < 6; i++) {
    stencil(b, '#', (u, v) => fin(0.157 + i * 0.116 + 0.086 * v, 0.846 + 0.093 * u, s, 0.0036), white);
  }
  const diamond = (col, w, h, d) => stencil(b, '#', vertical(fin, s, 6.415, 3.989, w, h, d), col, 30, 28);
  diamond(0x91272c, 2.27, 1.576, 0.0032);
  diamond(white, 2.066, 1.418, 0.0042);
  verticalWord(b, fin, s, 'AE', 6.415, 3.99, 0.832, 0.686, black, 0.0053);
  doubleStripe(b, b.outer[s], white, true);
  for (const face of sides) b.grid(6, 20, (u, v) => b.outer[s](0.855 + 0.013 * u, v, face, 0.0027), red);
  wingMark(b, b.outer[s], s, 4.912, 3.218, 1.129);
  // Intake warning forward of the splitter. A point in the same physical
  // direction on either side, with small caution legends readable head-on.
  stencil(b, '>', (u, v) => fus(-4.875 + 0.981 * (1 - u), 0.985 + 1.106 * v, s, 0.0022), red, 26, 32);
  sideWord(b, fus, s, 'INTAKE', -4.135, 2.009, 0.324, 0.055, red);
  sideWord(b, fus, s, 'DANGER', -4.138, 1.931, 0.357, 0.057, red);
}
function tarsiers(b, w, chin, fus, fin, s) {
  // The dark tip and yellow rudder are separate. The stars continue
  // along the folding outer panels, with a dark cap on the fin.
  b.grid(55, 14, (u, v) => fin(0.16 + 0.773 * u, 0.759 + 0.24 * v, s, 0.0024), yellow);
  for (let j = 0; j < 7; j++) {
    const [, y, z] = fin(0.881 - j * 0.104, 0.878, s);
    verticalWord(b, fin, s, '*', z, y, 0.211, 0.149, black, 0.0039);
  }
  b.grid(9, 24, (u, v) => fin(0.926 + 0.073 * u, v, s, 0.0022), 0x323237);
  verticalWord(b, fin, s, 'AE', 6.755, 3.648, 0.927, 0.489);
  // F-8E radar nose and a yellow lightning flash on the shoulder.
  b.grid(62, 26, (u, v) => fus(-8.302625 + v * 1.34, Math.PI * u, s, 0.0014 * Math.min(1, v * 10)), 0x393438);
  const points = [
    [-3.96, 2.805, 2.807],
    [-2.597, 2.58, 2.793],
    [-2.763, 2.708, 2.858],
    [-1.514, 2.527, 2.532],
  ];
  for (let j = 1; j < points.length; j++) {
    const p = points[j - 1],
      q = points[j];
    const line = (u, v, d) => {
      const z = p[0] + u * (q[0] - p[0]),
        h = p[1] * (1 - v) + p[2] * v,
        y = h + u * (q[1] * (1 - v) + q[2] * v - h);
      return [s * (fus.breadth(z, y, s) + d), y, z];
    };
    b.grid(23, 9, (u, v) => line(u, v, 0.0022), black);
    b.grid(23, 9, (u, v) => line(0.022 + 0.956 * u, 0.094 + 0.81 * v, 0.0033), yellow);
  }
  stencil(b, '>', (u, v) => chin(-7.239 + 0.781 * u, 1.06 + v * 0.912, s, 0.002), red, 22, 25);
  doubleStripe(w, w.outer[s], yellow, false);
  // Markings on the underside show when the outer panels fold.
  stencil(
    w,
    'AE',
    (u, v) => w.outer[s].plot(4.194 + s * (0.5 - v) * 0.746, 3.653 + (0.5 - u) * 1.018, -1, 0.0028),
    black,
    14,
    20,
  );
}
export function earlyPaint(type, b, { fus, wing, chin }) {
  for (const s of sides) {
    const fin = b.fin;
    if (type === 'F4') diamondbacks(b, fin, fus, s);
    if (type === 'RF8') {
      // Two film-strip bands, with perforations on both edges.
      const wine = 0x672538;
      for (const q of [0.452, 0.779]) {
        b.grid(7, 32, (u, v) => fin(q + 0.074 * u, v, s, 0.0024), wine);
        for (const y of [0.011, 0.052])
          for (let i = 0; i < 23; i++)
            b.grid(1, 1, (u, v) => fin(q + y + 0.01 * u, (0.25 + i + 0.49 * v) / 23, s, 0.0038), white);
      }
      verticalWord(b, fin, s, 'AE', 6.884, 3.902, 0.766, 0.455);
      sideWord(b, fus, s, 'VFP-62', 4.872, 1.369, 0.989, 0.146);
      b.grid(18, 24, (u, v) => fus(-8.232775 + 1.781 * v, u * (1.558 - 0.735 * v), s, 0.0021), black);
      stencil(b, '>', (u, v) => chin(-7.237 + 0.867 * u, 1.037 + 0.912 * v, s, 0.0054), red, 26, 28);
      for (const f of sides) wing.grid(8, 31, (u, v) => wing.outer[s](0.896 + 0.092 * u, v, f, 0.0032), wine);
      for (const f of sides)
        for (let i = 0; i < 16; i++)
          for (const d of [0.008, 0.071])
            wing.grid(
              1,
              1,
              (u, v) => wing.outer[s](0.896 + d + 0.012 * u, (i + 0.224 + 0.512 * v) / 16, f, 0.0041),
              white,
            );
    }
    if (type === 'F8') tarsiers(b, wing, chin, fus, fin, s);
    if (type === 'A1') {
      verticalWord(b, fin, s, 'AE', 4.936, 4.664, 0.788, 0.386, black, 0.009);
      sideWord(b, fus, s, 'USS ENTERPRISE', 2.552, 3.342, 1.642, 0.107);
      sideWord(b, fus, s, 'NAVY', 2.536, 3.068, 1.307, 0.286);
      sideWord(b, fus, s, 'VA-65', 2.552, 2.793, 0.761, 0.141);
    }
    if (type === 'A4') {
      verticalWord(b, fin, s, 'AE', 4.287, 3.814, 0.738, 0.423);
      sideWord(b, fus, s, 'USS ENTERPRISE', 2.971, 2.346, 1.345, 0.11);
      sideWord(b, fus, s, 'NAVY', 2.973, 2.117, 1.135, 0.258);
      sideWord(b, fus, s, b.livery, 2.969, 1.897, 0.828, 0.127);
    }
    if (type === 'A5') verticalWord(b, fin, s, 'AE', 9.705, 4.327, 0.824, 0.502);
    if (type !== 'F4') {
      const [x, z, w] = {
        A1: [5.948, -1.98, 1.68],
        A4: [2.532, 1.078, 1.259],
        RF8: [2.219, 2.681, 1.598],
        F8: [2.219, 2.681, 1.598],
        A5: [4.365, 4.012, 1.633],
      }[type];
      if (s === 1) wingMark(wing || b, (wing || b).inner[s], s, x, z, w);
    }
  }
}
export function identification(type, nums, specs, digits, plane, mat, Batch) {
  const suffix = bureau[type][+digits],
    fin = specs.tail;
  for (const s of sides) {
    if (type === 'F4') {
      verticalWord(nums, fin, s, digits.slice(1), 6.493, 4.801, 0.24, 0.134);
      if (suffix) verticalWord(nums, fin, s, suffix, 4.934, 3.338, 0.902, 0.294);
    }
    if (type === 'RF8') {
      verticalWord(nums, fin, s, digits, 7.563, 4.477, 0.367, 0.125);
      if (suffix) verticalWord(nums, fin, s, suffix, 6.412, 3.024, 1.165, 0.236);
    }
    if (type === 'F8') {
      verticalWord(nums, fin, s, digits.slice(1), 7.457, 4.46, 0.229, 0.129);
      if (suffix) verticalWord(nums, fin, s, suffix, 6.348, 3.066, 1.17, 0.294);
    }
    if (type === 'A4') {
      verticalWord(nums, fin, s, digits.slice(-1), 4.949, 4.396, 0.136, 0.125);
      if (suffix) sideWord(nums, specs.fus, s, suffix, 2.803, 2.565, 0.887, 0.203);
    }
    if (type === 'A1') {
      verticalWord(nums, fin, s, digits.slice(-1), 4.803, 5.395, 0.099, 0.119, black, 0.007);
      if (suffix) verticalWord(nums, fin, s, suffix, 4.958, 4.211, 1.057, 0.245, black, 0.009);
    }
    if (type === 'A5' && suffix) verticalWord(nums, fin, s, suffix, 8.63, 3.379, 1.314, 0.296);
  }
  const tilts = type === 'F8' || type === 'RF8';
  const code = tilts ? new Batch() : nums;
  const [x, z, w, h] = {
    F4: [2.803, 2.543, 1.921, 0.534],
    A4: [2.32, 1.269, 2.06, 0.385],
    A1: [5.859, -1.986, 2.602, 0.516],
    A5: [4.072, 4.174, 3.702, 0.664],
    RF8: [2.476, 2.804, 1.176, 0.434],
    F8: [2.476, 2.804, 1.176, 0.434],
  }[type];
  code.detail('starboard upper wing code', () => {
    stencil(
      code,
      tilts ? digits : digits + ' AE',
      (u, v) => specs.inner[1].plot(x + (u - 0.5) * w, z + (v - 0.5) * h, 1, 0.0029),
      black,
      7,
      9,
    );
  });
  if (tilts) {
    const moving = plane.getObjectByName('Variable incidence wing');
    const label = code.mesh(mat, 'Wing number');
    label.position.copy(moving.position).multiplyScalar(-1);
    label.castShadow = false;
    moving.add(label);
  }
}
