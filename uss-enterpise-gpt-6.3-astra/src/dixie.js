// Tropical whites. Dimensions in millimetres from the chin, forward -Z.
// The short hairline, exposed pinnae and folded cotton brim are separate
// from the split cranials and ear defenders of the working flight deck.
import * as T from 'three';
const { PI, sin, cos, abs, max } = Math;
const tau = PI * 2;
const tint = (color, t) => new T.Color(color).multiplyScalar(t);
const bell = (d, r) => Math.exp(-((d / r) ** 2));
export function navalCover(body, { base, hair, seed, color, cap = true }) {
  for (const s of [-1, 1]) {
    // Concha, helical fold and earlobe, with extra occlusion towards the skull.
    body.sph(80 * s, 91, 5, 9, 27, 16, tint(base, 0.81), 14, 10, -0.21);
    body.sph(87 * s, 91, 1, 3.1, 13, 8.4, tint(base, 0.46), 14, 9, -0.29);
    body.sph(82 * s, 69, -1, 8, 8.7, 8.5, tint(base, 0.88), 12, 9, -0.23);
    body.sph(88 * s, 85, -7, 3.7, 5.8, 3.05, tint(base, 0.85), 10, 8, 0.21);
    const helix = (v, r, k) => {
      const a = -1.38 + 4.18 * v;
      const x = 89 + 3.11 * cos(a) - 4.81 * v;
      return [
        (x + r * cos(k)) * s,
        95 + r * sin(k) * cos(a) + 23.3 * cos(a),
        5 + 13.1 * sin(a) + r * sin(k) * sin(a) + 5 * cos(a),
      ];
    };
    body.patch(
      10,
      28,
      (u, v) => [...helix(v, 3.03 - 1.01 * v, tau * u), tint(base, 0.96 - 0.14 * v)],
      s < 0,
      true,
    );
    body.patch(
      8,
      18,
      (u, v) => [...helix(0.22 + v * 0.6, -3.3 - 1.72 * cos(tau * u), tau * u), tint(base, 0.55)],
      s > 0,
      true,
    );
  }
  // Clipped sides and raised crew cut. Five distinct partings.
  const part = seed % 2 === 0 ? 1 : -1;
  body.patch(
    72,
    19,
    (u, v) => {
      const a = tau * (u - 0.5),
        k = cos(a),
        j = sin(a);
      const t = PI * 0.499 * v;
      const hairline = 56 + 112 * max(k, 0) ** 0.545 + 62 * bell(k - 0.09, 0.28) + 10 * bell(k - 0.3, 0.13);
      const y0 = hairline + 2 * sin(a * 10 + seed) + 1.44 * sin(a * 24 - 2);
      const cut = bell(j * part - 0.67, 0.021) * max(0, k);
      const h = (seed % 5) * 1.93;
      const comb = 0.64 * sin((u + v * 0.039 * part) * tau * 69 + seed);
      const fall = sin(t);
      const y = y0 + (228 + h - y0) * fall ** 1.29;
      const f = Math.sqrt(Math.max(0.0001, 1 - (Math.max(0, y - 134) / (95 + h)) ** 2));
      return [
        j * (79.3 + comb - 2.1 * cut) * f,
        y,
        4 - k * (97 + comb) * f,
        tint(hair, (0.96 + 0.17 * comb - 0.38 * cut + 0.1 * sin(v * 15)) * (0.93 + 0.19 * fall)),
      ];
    },
    true,
    true,
  );
  if (!cap) return;
  const lean = -0.043 + (seed % 3) * 0.028;
  const shape = (u, y, rx, rz, t = 0) => {
    const a = (u - 0.5) * tau,
      roll = 1.1 * cos(6 * a + seed) + 0.59 * sin(11 * a);
    const x = (rx + t + roll) * sin(a);
    return [x, y + lean * x + 1.5 * cos(2 * a) - 5.8 * cos(a), 1.8 - (rz + t + roll) * cos(a)];
  };
  // Double-faced turn-up around a shallow six-panel crown.
  const rows = [
    [150, 84, 106, 0.48],
    [144, 88, 108, 0.58],
    [143, 91, 110, 0.6],
    [146, 93, 111, 0.88],
    [150, 94, 112, 0.95],
    [162, 96, 114, 0.96],
    [182, 99, 118, 1.02],
    [207, 105, 124, 0.95],
    [213, 106, 125, 1.04],
    [216, 106, 124, 0.98],
    [217, 104, 123, 0.9],
    [215, 102, 121, 0.76],
    [210, 101, 120, 0.68],
    [193, 97, 116, 0.61],
    [176, 93, 111, 0.52],
    [163, 89, 107, 0.39],
    [163, 87, 103, 0.37],
    [177, 85, 101, 0.57],
    [192, 81, 94, 0.72],
    [205, 71, 84, 0.83],
    [219, 59, 66, 0.89],
    [229, 42, 48, 0.93],
    [236, 22, 26, 0.91],
    [238, 1, 1, 0.89],
  ];
  const fold = (u, j, r = 0) => {
    const [y, rx, rz, k] = rows[j];
    const v = sin(6 * PI * u);
    const valley = j > 15 ? Math.exp(-48 * v * v) : 0;
    const p = shape(u, y, rx, rz, r - 0.97 * valley);
    if (j > 17) p[1] -= 0.88 * valley;
    return [...p, tint(color, (k - 0.21 * valley) * (0.985 + 0.015 * cos(u * tau * 16)))];
  };
  body.patch(72, rows.length - 1, (u, v, i, j) => fold(u, j), true, true);
  for (const y of [151, 157, 164, 171, 178, 185, 192, 199, 206, 211]) {
    const raw = (y - 150) / 63;
    body.patch(
      72,
      1,
      (u, v) => {
        const points = shape(u, y + 0.77 * v, 94 + raw * 12, 112 + raw * 13, 0.84);
        return [...points, tint(color, 0.663 + 0.155 * v)];
      },
      true,
      true,
    );
  }
  for (let k = 0; k < 6; k++) {
    body.patch(
      2,
      7,
      (u, v, i, j) => {
        const a = k / 6 + (u - 0.5) * 0.0072;
        const p = fold(a, 16 + j, 0.67);
        p[1] += 0.81;
        return p;
      },
      true,
    );
  }
}
