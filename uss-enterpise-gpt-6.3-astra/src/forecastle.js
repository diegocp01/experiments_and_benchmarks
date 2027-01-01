import { wornEnamel } from './paint.js';
import * as T from 'three';
import { Batch, V, clamp, mix, poly } from './kit.js';
import { deckFore, bowHalf, H, cats, dimensions } from './plan.js';
import { paintedMarks } from './stencils.js';

// Project fittings and numerals onto the actual shell triangles. Near the
// stem a plate may be several metres ahead of its waterline station.
export function shellProjector(rows) {
  const bins = new Map();
  const key = (y, z) => Math.floor(y) * 512 + Math.floor(z);
  function add([x, y, z], b, c) {
    const dy = b[1] - y,
      dz = b[2] - z,
      ey = c[1] - y,
      ez = c[2] - z;
    const inv = 1 / (dy * ez - ey * dz);
    if (!Number.isFinite(inv)) return;
    const box = { x, y, z, p: ez * inv, q: -ey * inv, s: -dz * inv, t: dy * inv, u: b[0] - x, v: c[0] - x };
    const first = Math.floor(Math.min(z, b[2], c[2]));
    if ((first > -142 && first < -8) || (first > -2 && first < 146)) return;
    for (let i = Math.floor(Math.min(y, b[1], c[1])); i <= Math.max(y, b[1], c[1]); i++) {
      for (let j = first; j <= Math.max(z, b[2], c[2]); j++) {
        const k = key(i, j);
        if (!bins.has(k)) bins.set(k, []);
        bins.get(k).push(box);
      }
    }
  }
  for (let k = 1; k < rows.length; k++) {
    const a = rows[k - 1],
      b = rows[k];
    for (let j = 1; j < a.length; j++) {
      add(a[j - 1], a[j], b[j]);
      add(a[j - 1], b[j], b[j - 1]);
    }
  }
  function half(y, z) {
    const bin = bins.get(key(y, z));
    if (bin)
      for (const face of bin) {
        const h = y - face.y,
          d = z - face.z;
        const a = h * face.p + d * face.q,
          b = h * face.s + d * face.t;
        if (a >= -1e-7 && b >= -1e-7 && a + b <= 1.0000001) return face.x + a * face.u + b * face.v;
      }
    return NaN;
  }
  function front(x, y) {
    let lo = deckFore - 1,
      hi = -144;
    for (let i = 0; i < 23; i++) {
      const z = (lo + hi) / 2,
        v = half(y, z);
      if (v >= Math.abs(x)) hi = z;
      else lo = z;
    }
    return hi;
  }
  return { half, front };
}
const ft = 0.3048;
export function draftScales(group, year, half) {
  const marks = paintedMarks(),
    d = dimensions(year).draft;
  // US draft marks. Set the *bottom* of each six inch numeral to its
  // corresponding foot above the keel. Both sides read from off the beam.
  for (const side of [-1, 1])
    for (const z of [-150.41, -5.02, 149.75]) {
      const start = z > 0 ? Math.round(d / ft) - 6 : z < -100 ? Math.round(d / ft) - 20 : Math.round(d / ft) - 18;
      for (let i = start; i <= Math.round(d / ft) + 15; i++) {
        const line = i * ft - d;
        const place = (u, v) => {
          const pos = z + (0.5 - u) * side * 0.2539;
          const y = line + (12 + 1 / 3 - (v * 38) / 3) * 0.0127;
          const beam = half(y, pos);
          if (!Number.isFinite(beam)) throw Error('Missing draft plate at ' + [year, y, pos]);
          return [side * (beam + 0.0025), y, pos];
        };
        marks.print(String(i), place, line < 0.787 ? 0xe8e1cc : 0x232b30, 5, 10);
      }
    }
  marks.finish(group, 'Draft scales');
}

// A rolled lip over an inset black throat. The mounting flange is
// wrapped over every change of slope on that particular hull plate.
const indent = [
  [1.02, -0.031, 0x646b6c],
  [0.979, 0.041, 0x717774],
  [0.941, 0.055, 0x7d8585],
  [0.913, 0.076, 0x8c979a],
  [0.899, 0.116, 0x929ca0],
  [0.836, 0.155, 0x90999a],
  [0.735, 0.176, 0x80888a],
  [0.682, 0.154, 0x535e64],
  [0.622, 0.105, 0x394449],
  [0.595, 0.036, 0x171f25],
  [0.592, 0.019, 0x0c1217],
  [0.35, 0.017, 0x080d12],
  [0, 0.017, 0x050a0c],
];
function fairlead(b, point, w, h, square = 0.85) {
  const n = 84;
  for (let j = 1; j < indent.length; j++) {
    const m = j === 10 ? 7 : 4;
    const vs = [],
      tri = [];
    for (let i = 0; i < n; i++) {
      for (let k = 0; k <= m; k++) {
        const u = k / m;
        // Interpolate coefficients before projection to follow the front
        // plating even on the inside of the recess.
        const t = (i * 2 * Math.PI) / n;
        const c = (v) => Math.sign(v) * Math.abs(v) ** square;
        const rad = mix(indent[j - 1][0], indent[j][0], u);
        vs.push(point(w * rad * c(Math.cos(t)), h * rad * c(Math.sin(t)), mix(indent[j - 1][1], indent[j][1], u)));
        if (k) {
          const a = (m + 1) * i + k,
            d = (m + 1) * ((i + 1) % n) + k;
          tri.push(a - 1, d - 1, d, a - 1, d, a);
        }
      }
    }
    b.add(poly(vs, tri), indent[j][2], new T.Matrix4());
  }
}

function casting(year) {
  const b = new Batch();
  const late = year === 2012;
  const coat = late ? 0xa37525 : 0x383d40;
  const ridge = late ? 0xb98c39 : 0x494a49;
  const shade = late ? 0x725024 : 0x272622;
  const edge = late ? 0xc8a24f : 0x505255;
  const ox = late ? 0x594127 : 0x352d25;
  // A continuous series of approximately rectangular sections, with the
  // edge radii and shoulder tapers of the forged pieces.
  function section(col, path, exp, axis = false) {
    const pts = [],
      idx = [],
      m = 56;
    for (let k = 0; k < path.length; k++) {
      const [t, x, z, rx, rz] = path[k],
        f = (v) => Math.sign(v) * Math.abs(v) ** exp;
      for (let j = 0; j < m; j++) {
        const a = (2 * Math.PI * j) / m;
        const u = x + f(Math.cos(a)) * rx,
          v = z + f(Math.sin(a)) * rz;
        pts.push(axis ? [t, u, v] : [u, t, v]);
        if (k) {
          const l = m * k + j,
            r = m * k + ((j + 1) % m);
          idx.push(l - m, r - m, r, l - m, r, l);
        }
      }
    }
    const end = pts.length - m;
    for (let j = 1; j < m - 1; j++) idx.push(0, j + 1, j, end, end + j, end + j + 1);
    b.add(poly(pts, idx), col, new T.Matrix4());
  }
  // Stockless crown and transverse pivot. The shank disappears into the
  // hawse while the two heavy palms bear against the outer plating.
  section(
    coat,
    [
      [-0.422, 0, 0, 0.313, 0.262],
      [-0.373, 0, 0, 0.391, 0.326],
      [-0.21, 0, 0, 0.476, 0.378],
      [0.194, 0, 0, 0.47, 0.36],
      [0.39, 0, -0.026, 0.434, 0.29],
      [0.61, 0, -0.085, 0.307, 0.24],
      [1.067, 0, -0.245, 0.248, 0.236],
      [1.89, 0, -0.85, 0.232, 0.21],
      [2.32, 0, -1.19, 0.225, 0.215],
    ],
    0.62,
  );
  section(
    shade,
    [
      [-1.385, 0, 0, 0.171, 0.201],
      [-1.26, 0, 0, 0.26, 0.311],
      [-0.73, 0, 0, 0.318, 0.327],
      [0.73, 0, 0, 0.318, 0.327],
      [1.26, 0, 0, 0.26, 0.311],
      [1.385, 0, 0, 0.171, 0.201],
    ],
    0.74,
    true,
  );
  for (const s of [-1, 1]) {
    // The two fluke roots broaden across the crown to the flat tripping
    // palms, then narrow sharply into the aft pointing bills.
    const rows = [
      [-0.426, 1.34, 0.016, 0.078, 0.72],
      [-0.373, 1.29, 0.02, 0.163, 1.018],
      [-0.29, 1.27, 0.024, 0.207, 1.086],
      [-0.073, 1.237, 0.033, 0.257, 1.056],
      [0.081, 1.21, 0.042, 0.292, 0.905],
      [0.164, 1.195, 0.06, 0.308, 0.506],
      [0.271, 1.188, 0.07, 0.35, 0.317],
      [0.407, 1.19, 0.062, 0.442, 0.235],
      [0.549, 1.204, 0.022, 0.451, 0.181],
      [1.077, 1.232, -0.173, 0.385, 0.138],
      [1.482, 1.271, -0.36, 0.32, 0.123],
      [1.844, 1.321, -0.602, 0.235, 0.103],
      [2.144, 1.398, -0.762, 0.121, 0.056],
      [2.221, 1.414, -0.793, 0.066, 0.034],
      [2.246, 1.418, -0.804, 0.027, 0.01],
    ];
    section(
      coat,
      rows.map(([y, x, z, w, h]) => [y, x * s, z, w, h]),
      0.397,
    );
    section(
      ridge,
      [
        [0.252, 1.184 * s, 0.246, 0.181, 0.142],
        [0.448, 1.208 * s, 0.193, 0.131, 0.147],
        [1.06, 1.223 * s, -0.076, 0.106, 0.116],
        [1.48, 1.273 * s, -0.29, 0.089, 0.094],
        [1.845, 1.32 * s, -0.562, 0.061, 0.094],
        [2.088, 1.38 * s, -0.738, 0.041, 0.04],
      ],
      0.66,
    );
    const cross = [
      [0.406, -0.01, 0, 0.342, 0.427],
      [0.531, -0.025, 0, 0.389, 0.489],
      [0.636, -0.029, 0, 0.375, 0.448],
      [0.82, -0.025, 0, 0.26, 0.347],
      [1.232, -0.02, 0, 0.345, 0.379],
    ].map(([x, ...rest]) => [s * x, ...rest]);
    section(coat, cross, 0.562, true);
    for (const [t, width, rad, color] of [
      [1.423, 0.138, 0.177, shade],
      [1.512, 0.045, 0.146, ridge],
      [1.552, 0.011, 0.101, ox],
      [1.564, 0.013, 0.052, edge],
    ]) {
      b.rod(color, rad, [s * t, 0, 0], [s * (t + width), 0, 0], true);
    }
    b.rod(edge, 0.114, [s * 0.56, -0.026, 0.346], [s * 0.56, -0.026, 0.51], true);
    b.rod(ox, 0.083, [s * 0.56, -0.026, 0.51], [s * 0.56, -0.026, 0.523], true);
    b.box(ridge, s * 0.555, -0.023, 0.53, 0.122, 0.13, 0.019);
  }
  const root = new T.Group();
  root.name = 'Stockless anchor';
  wornEnamel(b.finish(root, { roughness: late ? 0.54 : 0.66, metalness: late ? 0.43 : 0.26 }));
  return root;
}

function anchors(group, b, year, half) {
  const cast = casting(year);
  for (const side of [-1, 1]) {
    const y = 10.28,
      z = -158.46,
      delta = 0.16;
    const dy = (half(y + delta, z) - half(y - delta, z)) / (2 * delta);
    const dz = (half(y, z + delta) - half(y, z - delta)) / (2 * delta);
    const n = new V(side, -dy, -dz).normalize();
    const aft = new V(0, 0.32, 1).projectOnPlane(n).normalize();
    const cross = new V().crossVectors(aft, n).normalize();
    const base = new V(side * half(y, z), y, z);
    const center = base.clone().addScaledVector(aft, 1.5);
    const lip = (x, k, d) => {
      const h = center.y + 0.76 * k;
      const p = center.z + x - 0.31 * k;
      return [side * (half(h, p) + d * 1.56), h, p];
    };
    fairlead(b, lip, 1.19, 1.44, 0.956);
    const g = side === 1 ? cast : cast.clone();
    g.position.copy(base).addScaledVector(n, 0.726);
    g.quaternion.setFromRotationMatrix(new T.Matrix4().makeBasis(cross, aft, n));
    group.add(g);
  }
}
export function forecastle(group, b, year, frames) {
  const { half, front } = shellProjector(frames);
  draftScales(group, year, half);
  anchors(group, b, year, half);
  const steel = 0x8c969a,
    grey = 0x717e87,
    lip = 0xafb8b7,
    dark = 0x48555f;
  // Lower pair of closed chocks and the round central lead, set under
  // the overhanging edge of the hurricane bow.
  for (const s of [-1, 0, 1]) {
    const fair = (u, v, d) => {
      const x = s * 2.54 + u;
      const y = (s ? 13.78 : 13.34) + v * 0.665;
      return [x, y, front(x, y) - d * 1.62];
    };
    fairlead(b, fair, s ? 0.91 : 0.869, s ? 0.677 : 0.852, s ? 0.691 : 1);
  }
  const lipZ = deckFore;
  b.box(steel, 0, 17.27, lipZ + 0.36, bowHalf * 2 - 0.01, 2.17, 0.69);
  b.box(grey, 0, 16.18, lipZ + 0.34, bowHalf * 2, 0.145, 0.69);
  b.box(dark, 0, 18.11, lipZ - 0.09, bowHalf * 2 + 0.04, 0.16, 0.37);
  for (let x = -bowHalf + 0.52; x < bowHalf - 0.1; x += 1.53) {
    b.box(lip, x, 17.18, lipZ - 0.01, 0.045, 1.93, 0.062);
    b.rod(grey, 0.047, [x, 18.28, lipZ - 0.6], [x, 17.77, lipZ - 0.03]);
  }
  // Three small leads just under the forward lip.
  for (const x of [-1.47, 0, 1.47]) {
    b.cyl(0x465058, x, 17.47, lipZ - 0.022, 0.21, 0.12, Math.PI / 2);
    b.cyl(0x19242d, x, 17.47, lipZ - 0.093, 0.156, 0.05, Math.PI / 2);
    b.cyl(0xa9ada5, x, 16.836, lipZ - 0.086, 0.187, 0.117, Math.PI / 2);
  }
  // Close the curved soffit back into the actual stations, including
  // the two inclined cheeks either side of the stem.
  for (const side of [-1, 1]) {
    const pts = [],
      idx = [];
    for (let i = 0; i <= 78; i++) {
      const x = (side * bowHalf * i) / 78;
      const end = front(x, 16.19);
      for (let j = 0; j <= 6; j++) {
        const t = j / 6,
          k = pts.length;
        pts.push([x, 16.123 - 0.085 * t, mix(lipZ + 0.003, end + 0.35, t)]);
        if (i && j) idx.push(k - 8, k - 7, k, k - 8, k, k - 1);
      }
    }
    b.add(poly(pts, idx), 0x737e84, new T.Matrix4());
    for (const z of [lipZ + 2.2, lipZ + 4.5]) {
      const x = bowHalf - 0.58 + 0.109 * (z - lipZ);
      b.box(grey, side * x, 17.25, z, 1.87, 2.04, 2.61, 0, side * 0.107);
      b.box(dark, side * (x + 0.952), 17.17, z, 0.09, 0.91, 1.82, 0, side * 0.107);
      for (let i = 0; i < 7; i++)
        b.box(steel, side * (x + 0.989), 16.81 + i * 0.12, z, 0.15, 0.043, 1.79, 0, side * 0.107);
    }
  }
  for (const [, , x, end] of cats.slice(0, 2)) {
    const len = end - deckFore;
    b.box(0x646b6b, x, H + 0.001, end - len / 2, 1.12, 0.009, len);
    b.box(0x263135, x, H + 0.007, end - len / 2, 0.159, 0.007, len);
    for (const side of [-1, 1]) {
      b.box(0x899293, x + side * 0.131, H + 0.012, end - len / 2, 0.073, 0.012, len);
      b.box(0x1b2326, x + side * 0.548, H + 0.006, end - len / 2, 0.031, 0.007, len);
      for (let j = 0.14; j < len; j += 0.242) b.cyl(0x393f43, x + side * 0.447, H + 0.006, end - j, 0.021, 0.005);
    }
    for (let k = 1; k < 7; k++) b.box(dark, x, H + 0.006, deckFore + (k * len) / 7, 1.041, 0.006, 0.024);
  }
}
