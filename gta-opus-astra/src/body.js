// Human anatomy + outfits as layered signed-distance fields, meshed with surface nets.
// No three.js here: this runs inside Web Workers (see worker.js). Units are metres, figure faces +z, "L" is +x.
import { Capsule, Ellipsoid, RBox, Torus, Layer, SdfModel, meshModel, splitByRegion, finalize } from './sdf.js';

export const BONES = ['hips', 'spine', 'chest', 'neck', 'head',
  'shoulderL', 'upperArmL', 'foreArmL', 'handL', 'shoulderR', 'upperArmR', 'foreArmR', 'handR',
  'thighL', 'shinL', 'footL', 'thighR', 'shinR', 'footR'];
export const PARENT = [-1, 0, 1, 2, 3, 2, 5, 6, 7, 2, 9, 10, 11, 0, 13, 14, 0, 16, 17];
export const ARM_ANGLE = 21 * Math.PI / 180; // A-pose: arms 21 degrees out from vertical
const BI = Object.fromEntries(BONES.map((n, i) => [n, i]));
const lerp = (a, b, t) => a + (b - a) * t;
const clamp01 = t => (t < 0 ? 0 : t > 1 ? 1 : t);

function kit(s) {
  const v = p => [p[0] * s, p[1] * s, p[2] * s];
  return {
    v,
    C: (a, b, r1, r2 = r1) => new Capsule(v(a), v(b), r1 * s, r2 * s),
    E: (c, r, rot = null) => new Ellipsoid(v(c), [r[0] * s, r[1] * s, r[2] * s], rot),
    S: (c, r) => new Ellipsoid(v(c), [r * s, r * s, r * s]),
    B: (c, h, r, rot = null) => new RBox(v(c), [h[0] * s, h[1] * s, h[2] * s], r * s, rot),
    T: (c, R, r, rot = null) => new Torus(v(c), R * s, r * s, rot),
  };
}
const shoulderX = f => (f ? 0.163 : 0.186);

// joint positions in the bind (A) pose, scaled to the figure's height
export function joints(spec) {
  const s = spec.H / 1.75, f = spec.sex === 'f', sh = shoulderX(f);
  const P = (x, y, z) => [x * s, y * s, z * s], J = {};
  J.hips = P(0, 0.95, 0); J.spine = P(0, 1.1, 0); J.chest = P(0, 1.3, 0); J.neck = P(0, 1.47, -0.012); J.head = P(0, 1.585, 0);
  J.headEnd = P(0, 1.77, 0);
  for (const [k, sg] of [['L', 1], ['R', -1]]) {
    const ax = sg * Math.sin(ARM_ANGLE), ay = -Math.cos(ARM_ANGLE);
    J['shoulder' + k] = P(sg * 0.035, 1.43, -0.012);
    J['upperArm' + k] = P(sg * sh, 1.425, -0.012);
    J['foreArm' + k] = P(sg * sh + ax * 0.29, 1.425 + ay * 0.29, -0.012);
    J['hand' + k] = P(sg * sh + ax * 0.545, 1.425 + ay * 0.545, -0.012);
    J['hand' + k + 'End'] = P(sg * sh + ax * 0.72, 1.425 + ay * 0.72, -0.012);
    J['thigh' + k] = P(sg * 0.09, 0.93, 0);
    J['shin' + k] = P(sg * 0.097, 0.505, 0.004);
    J['foot' + k] = P(sg * 0.1, 0.085, -0.012);
    J['foot' + k + 'End'] = P(sg * 0.1, 0.03, 0.17);
  }
  return J;
}

// ------------------------------------------------------------------ head solid
// Monotone cubic (Fritsch-Carlson) through knots xs, for several value columns at once: no overshoot between knots,
// and a continuous slope, so the gradient normals of a surface built on it show no bands at the knots.
class Knots {
  constructor(xs, cols) {
    this.xs = xs; this.cols = cols; this.ms = cols.map(ys => {
      const n = xs.length, d = [], m = new Array(n);
      for (let i = 0; i < n - 1; i++) d.push((ys[i + 1] - ys[i]) / (xs[i + 1] - xs[i]));
      m[0] = d[0]; m[n - 1] = d[n - 2];
      for (let i = 1; i < n - 1; i++) m[i] = d[i - 1] * d[i] <= 0 ? 0 : (d[i - 1] + d[i]) / 2;
      for (let i = 0; i < n - 1; i++) {
        if (d[i] === 0) { m[i] = m[i + 1] = 0; continue; }
        const a = m[i] / d[i], b = m[i + 1] / d[i], h = a * a + b * b;
        if (h > 9) { const t = 3 / Math.sqrt(h); m[i] = t * a * d[i]; m[i + 1] = t * b * d[i]; }
      }
      return m;
    });
  }
  at(x, out) {
    const xs = this.xs, n = xs.length;
    if (x <= xs[0]) { for (let c = 0; c < this.cols.length; c++) out[c] = this.cols[c][0]; return out; }
    if (x >= xs[n - 1]) { for (let c = 0; c < this.cols.length; c++) out[c] = this.cols[c][n - 1]; return out; }
    let i = 0; while (x > xs[i + 1]) i++;
    const h = xs[i + 1] - xs[i], t = (x - xs[i]) / h, t2 = t * t, t3 = t2 * t;
    const h00 = 2 * t3 - 3 * t2 + 1, h10 = (t3 - 2 * t2 + t) * h, h01 = 3 * t2 - 2 * t3, h11 = (t3 - t2) * h;
    for (let c = 0; c < this.cols.length; c++) { const y = this.cols[c], m = this.ms[c]; out[c] = h00 * y[i] + h10 * m[i] + h01 * y[i + 1] + h11 * m[i + 1]; }
    return out;
  }
}

// The head as one smooth solid instead of a pile of blended blobs (which always left ledges where a part was glued on).
// From the chin up to the brow it is lofted from horizontal sections that change shape with height: each section is a
// half superellipse in front of its line of greatest width and a half ellipse behind it, so the face can be flat across
// the brow and cheekbones, rounded over the mouth and V-shaped toward the chin. Above the brow the sections are those
// of the cranium ellipsoid, and the solid hands over to that ellipsoid itself, which the hair and hats are built on.
// Landmarks of bone and fat (brow ridges, eye sockets, cheekbones, the mouth's muzzle, chin, jaw angles) are gaussian
// swellings and hollows of this one surface, so the planes of the face run into each other the way skin does.
class HeadSolid {
  // keys: rows [y, W, zc, zf, zb, nf, nb] in metres (W half-width at the line of greatest width zc, zf/zb the front/back
  // at the midline, nf/nb the front/back superellipse exponents, >= 2); cran: the cranium ellipsoid; bumps: rows
  // [cx, cy, cz, rx, ry, rz, amplitude] (+ swells, - hollows)
  constructor(keys, cran, bumps, handover) {
    this.kn = new Knots(keys.map(k => k[0]), [1, 2, 3, 4, 5, 6].map(c => keys.map(k => k[c])));
    this.y0 = keys[0][0]; this.P = new Float64Array(6); this.e = 0.0012 * (cran.ry / 0.09);
    this.ell = cran; this.h0 = handover[0]; this.h1 = handover[1];
    this.bumps = bumps.map(b => ({ c: [b[0], b[1], b[2]], i: [1 / b[3], 1 / b[4], 1 / b[5]], a: b[6] }));
    const lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9];
    for (const b of bumps) for (let k = 0; k < 3; k++) { lo[k] = Math.min(lo[k], b[k] - 3 * b[k + 3]); hi[k] = Math.max(hi[k], b[k] + 3 * b[k + 3]); }
    this.blo = lo; this.bhi = hi;
    let W = 0, zf = -1e9, zb = 1e9;
    for (const k of keys) { W = Math.max(W, k[1]); zf = Math.max(zf, k[3]); zb = Math.min(zb, k[4]); }
    const amp = bumps.reduce((m, b) => Math.max(m, b[6]), 0);
    this.min = [Math.min(-W, cran.min[0]) - amp, this.y0 - amp, Math.min(zb, cran.min[2]) - amp];
    this.max = [Math.max(W, cran.max[0]) + amp, cran.max[1] + amp, Math.max(zf, cran.max[2]) + amp];
  }
  // signed distance estimate within the horizontal section at height y: (g - 1) / |grad g| for the superellipse g
  sec(x, y, z) {
    const P = this.kn.at(y, this.P), W = P[0], zc = P[1], dz = z - zc;
    const D = dz >= 0 ? P[2] - zc : zc - P[3], n = dz >= 0 ? P[4] : P[5];
    const ax = Math.abs(x) / W, az = Math.abs(dz) / D, pa = Math.pow(ax, n), pz = Math.pow(az, n), sum = pa + pz;
    if (sum < 1e-12) return -Math.min(W, D);
    const g = Math.pow(sum, 1 / n), k = Math.pow(g, 1 - n);
    const gx = ax > 0 ? k * (pa / ax) / W : 0, gz = az > 0 ? k * (pz / az) / D : 0;
    return (g - 1) / Math.sqrt(gx * gx + gz * gz);
  }
  loft(x, y, z) {
    const e = this.e, yc = y < this.y0 + e ? this.y0 + e : y;
    const d0 = this.sec(x, yc, z), sl = (this.sec(x, yc + e, z) - this.sec(x, yc - e, z)) / (2 * e);
    const d = d0 / Math.sqrt(1 + sl * sl);                  // the section distance, corrected for the slope of the wall
    if (y >= yc) return d;
    const v = yc - y; return d > 0 ? Math.sqrt(d * d + v * v) : Math.max(d, v);   // under the last section: a flat cap
  }
  d(x, y, z) {
    let d;
    if (y >= this.h1) d = this.ell.d(x, y, z);
    else {
      d = this.loft(x, y, z);
      if (y > this.h0) { const t = (y - this.h0) / (this.h1 - this.h0); d += (this.ell.d(x, y, z) - d) * t * t * (3 - 2 * t); }
    }
    const lo = this.blo, hi = this.bhi;
    if (x > lo[0] && x < hi[0] && y > lo[1] && y < hi[1] && z > lo[2] && z < hi[2]) {
      for (const b of this.bumps) {
        const u = (x - b.c[0]) * b.i[0], v = (y - b.c[1]) * b.i[1], w = (z - b.c[2]) * b.i[2], q = u * u + v * v + w * w;
        if (q < 9) d -= b.a * Math.exp(-q);
      }
    }
    return d;
  }
}

// a prim bent backward around the vertical axis: z is shifted by k·x², so a lip follows the curve of the dental arch
class Bent {
  constructor(p, k) {
    const w = Math.max(Math.abs(p.min[0]), Math.abs(p.max[0]));
    this.p = p; this.k = k; this.min = [p.min[0], p.min[1], p.min[2] - k * w * w]; this.max = p.max;
  }
  d(x, y, z) { const k = this.k; return this.p.d(x, y, z + k * x * x) / Math.sqrt(1 + 4 * k * k * x * x); }
}

// a thin plate with rounded edges: an ellipse (radii ra along U, rb along V) in the plane through O spanned by the unit
// vectors U and V, t thick; r rounds its rim
class Plate {
  constructor(O, U, V, ra, rb, t, r) {
    const N = [U[1] * V[2] - U[2] * V[1], U[2] * V[0] - U[0] * V[2], U[0] * V[1] - U[1] * V[0]];
    Object.assign(this, { O, U, V, N, ra: ra - r, rb: rb - r, t: t / 2 - r, r });
    const R = Math.max(ra, rb) + t; this.min = O.map(v => v - R); this.max = O.map(v => v + R);
  }
  d(x, y, z) {
    const px = x - this.O[0], py = y - this.O[1], pz = z - this.O[2], U = this.U, V = this.V, N = this.N, ra = this.ra, rb = this.rb;
    const a = px * U[0] + py * U[1] + pz * U[2], b = px * V[0] + py * V[1] + pz * V[2], c = Math.abs(px * N[0] + py * N[1] + pz * N[2]) - this.t;
    const k0 = Math.hypot(a / ra, b / rb), k1 = Math.hypot(a / (ra * ra), b / (rb * rb));
    const e = k1 > 1e-9 ? k0 * (k0 - 1) / k1 : -Math.min(ra, rb);
    return Math.min(Math.max(e, c), 0) + Math.hypot(Math.max(e, 0), Math.max(c, 0)) - this.r;
  }
}

// an ear: a rolled helix rim around a thin auricle that stands off the skull at ~27 degrees, the Y of the antihelix
// inside it, the bowl of the concha in front of that, tragus and antitragus around the canal, and a soft lobe.
// Built in a frame laid on the skull just behind the jaw joint; returns its prims, the concha carve and a mesh box.
function earParts(A, sg) {
  const s = A.s, hd = A.cranium, { C, S } = kit(s);
  const xh = (y, z) => { let x = 0.07; for (let i = 0; i < 8; i++) x -= hd.d(x * s, y * s, z * s) / s; return x; };   // skull surface
  const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], nrm = a => { const l = Math.hypot(a[0], a[1], a[2]); return [a[0] / l, a[1] / l, a[2] / l]; };
  const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const B = [xh(1.636, -0.006) + 0.0006, 1.636, -0.006], T = [xh(1.668, -0.02), 1.668, -0.02], K = [xh(1.636, -0.036), 1.636, -0.036];
  const Vt = nrm(sub(T, B)), Bt = nrm(sub(K, B)), Nh = nrm(cross(Bt, Vt)), ang = 0.47;
  const U = nrm(Bt.map((v, i) => v * Math.cos(ang) + Nh[i] * Math.sin(ang)));
  const V = nrm(sub(Vt, U.map(v => v * dot(Vt, U)))), N = cross(U, V);
  const P = (u, v, h) => { const p = [0, 1, 2].map(i => B[i] + u * U[i] + v * V[i] + h * N[i]); p[0] *= sg; return p; };
  const m = a => [a[0] * sg, a[1], a[2]], sv = p => p.map(c => c * s);
  const chain = (pts, h, rs) => pts.slice(1).map((q, i) => C(P(pts[i][0], pts[i][1], h), P(q[0], q[1], h), rs[i], rs[i + 1]));
  const rim = [[0.0055, 0.006], [0.003, 0.016], [0.006, 0.026], [0.013, 0.0315], [0.022, 0.0302], [0.029, 0.0225], [0.0322, 0.0105], [0.0312, -0.003], [0.0272, -0.0138], [0.021, -0.0208]];
  const prims = [
    ...chain(rim, 0.0005, [0.0021, 0.0027, 0.0031, 0.0033, 0.0034, 0.0034, 0.0033, 0.0031, 0.0029, 0.0027]),          // helix
    ...chain([[0.0215, -0.011], [0.0228, 0.003], [0.0198, 0.0132], [0.0168, 0.0232]], -0.0003, [0.0022, 0.0023, 0.0021, 0.0017]), // antihelix
    ...chain([[0.0198, 0.0132], [0.0102, 0.0168]], -0.0003, [0.0019, 0.0015]),                                       // its lower crus
    S(P(0.0188, -0.0128, 0.0004), 0.0027),                                                                          // antitragus
    S(P(-0.0012, -0.0038, 0.0013), 0.0031),                                                                         // tragus
    new Plate(sv(P(0.017, 0.0062, -0.0012)), m(U), m(V), 0.0158 * s, 0.0255 * s, 0.0026 * s, 0.0011 * s),          // auricle
    new Plate(sv(P(0.0128, -0.0232, -0.0008)), m(U), m(V), 0.0088 * s, 0.0082 * s, 0.0064 * s, 0.0029 * s),        // lobe
  ];
  const carve = { k: 0.0016, p: S(P(0.0102, -0.0012, -0.0043), 0.0079) };                                          // concha
  const lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9];
  for (const u of [-0.007, 0.038]) for (const v of [-0.036, 0.038]) for (const h of [-0.008, 0.007]) { const p = P(u, v, h); for (let i = 0; i < 3; i++) { lo[i] = Math.min(lo[i], p[i]); hi[i] = Math.max(hi[i], p[i]); } }
  return { prims, carve, box: [sv(lo), sv(hi)] };
}

// ------------------------------------------------------------------ anatomy
function anatomy(spec) {
  const s = spec.H / 1.75, f = spec.sex === 'f', g = spec.build ?? 1;
  const { C, E, S, B } = kit(s);
  const sh = shoulderX(f), tg = g, lg = 0.55 + g * 0.45;
  const A = { s, f, g, sh, arm: {}, leg: {}, carve: [] };

  // torso
  A.pelvis = E([0, 0.955, -0.005], [(f ? 0.168 : 0.154) * tg, 0.1, 0.112 * tg]);
  A.glutes = [1, -1].map(sg => E([sg * 0.072, 0.9, -0.07], f ? [0.093 * tg, 0.108, 0.088 * tg] : [0.085 * tg, 0.1, 0.075 * tg]));
  A.belly = E([0, 1.08, 0.02 + (g - 1) * 0.05], [0.13 * tg, 0.12, 0.098 + Math.max(0, g - 1) * 0.14]);
  A.waist = E([0, 1.13, -0.008], [(f ? 0.116 : 0.135) * tg, 0.1, 0.093 * tg]);
  A.ribs = E([0, 1.275, -0.008], [(f ? 0.136 : 0.155) * tg, 0.16, (f ? 0.104 : 0.115) * tg]);
  A.upperChest = E([0, 1.36, -0.012], [(f ? 0.146 : 0.168) * tg, 0.075, 0.098 * tg]);
  A.chest = f
    ? [1, -1].map(sg => E([sg * 0.07, 1.272, 0.074], [0.066, 0.066, 0.06]))
    : [1, -1].map(sg => E([sg * 0.068, 1.318, 0.064 * tg], [0.078 * tg, 0.056, 0.042], [0, 0, sg * 0.25]));
  A.lats = [1, -1].map(sg => E([sg * 0.088, 1.26, -0.048], [0.073 * tg, 0.13, 0.064 * tg]));
  A.traps = [1, -1].map(sg => C([0, 1.468, -0.028], [sg * (sh - 0.032), 1.428, -0.022], f ? 0.04 : 0.046, f ? 0.036 : 0.042));
  A.torso = [A.pelvis, ...A.glutes, A.belly, A.waist, A.ribs, A.upperChest, ...A.chest, ...A.lats, ...A.traps];

  // neck
  // neck: the throat sits back under the jaw (so the chin has an under-plane, not a pouch), and the
  // sternocleidomastoids run diagonally from behind the ears down to the notch between the collarbones
  A.neck = [C([0, 1.44, -0.022], [0, 1.566, -0.02], f ? 0.053 : 0.061, f ? 0.049 : 0.056),
    ...[1, -1].map(sg => C([sg * 0.05, 1.6, -0.03], [sg * 0.016, 1.464, 0.028], 0.0125, 0.011))];

  // head: one lofted solid (see HeadSolid) with the features (nose, mouth, lids, ears) as separate groups joined with
  // tighter blends, so they keep their edges instead of melting into the head the way one soft union does
  const ez = 0.0725, eyeR = 0.0124, jw = f ? 0.0455 : 0.052;   // eyeball centres (±0.032, 1.6485, ez); half-width at the jaw angle
  const cran = E([0, 1.676, -0.016], [0.077, 0.09, 0.1]);
  const ell = y => { const t = (y - 1.676) / 0.09, q = Math.sqrt(1 - t * t); return [y, 0.077 * q, -0.016, -0.016 + 0.1 * q, -0.016 - 0.1 * q, 2, 2]; };
  const fw = f ? 0.965 : 1, fz = f ? -0.002 : 0;   // women: a slightly narrower face, the lower face a little shorter in front
  const keys = [
    // y      W                 zc       zf              zb       nf    nb
    [1.5365, 0.004,            0.069,   0.0730 + fz,    0.064,   2,    2],
    [1.539, f ? 0.011 : 0.013, 0.068,   0.0765 + fz,    0.056,   2,    2.2],   // under the chin: a flat-bottomed U
    [1.543, f ? 0.017 : 0.020, 0.066,   0.0805 + fz,    0.046,   2,    2.4],   // chin corners, then up the jawline
    [1.549, f ? 0.024 : 0.027, 0.0518,  0.0850 + fz,    0.030,   2,    2.4],
    [1.558, f ? 0.034 : 0.037, 0.0304,  0.0872 + fz,    0.008,   2,    2.4],
    [1.566, jw - (f ? 0.004 : 0.006), 0.0114,  0.0876 + fz,    -0.012,  2,    2.4],
    [1.573, jw + 0.001,        -0.006,  0.0881 + fz * 0.5, -0.035, 2,  2.2],   // jaw angles
    [1.583, f ? 0.0528 : 0.056, -0.008, 0.0896,         -0.045,  2.2,  2],
    [1.595, 0.0595 * (f ? 0.955 : 1), -0.009,  0.0915,         -0.062,  2.35, 2],     // mouth: a rounded muzzle
    [1.607, 0.0628 * fw,       -0.010,  0.0905,         -0.081,  2.45, 2],
    [1.620, 0.066 * fw,        -0.011,  0.0885,         -0.0943, 2.5,  2],
    [1.635, 0.069 * fw,        -0.012,  0.0865,         -0.104,  2.5,  2],     // cheekbones: the face flat across
    [1.648, 0.0735,            -0.014,  0.0850,         -0.111,  2.6,  2],
    [1.660, 0.0760,            -0.015,  0.0868,         -0.1144, 2.7,  2],
    [1.675, 0.0770,            -0.016,  0.0880,         -0.116,  2.5,  2],     // brow
    ell(1.69), ell(1.70), ell(1.71), ell(1.72),
  ];
  const bumps = [];
  const bump = (c, r, a, mirror = true) => {
    const y = f && c[1] < 1.595 ? 1.595 - (1.595 - c[1]) * 0.93 : c[1];   // women: follows the shorter lower face
    for (const sg of mirror ? [1, -1] : [1]) bumps.push([sg * c[0] * s, y * s, c[2] * s, r[0] * s, r[1] * s, r[2] * s, a * s]);
  };
  bump([0.031, 1.6725, 0.0855], [0.02, 0.0085, 0.012], f ? 0.0022 : 0.0042);   // brow ridges
  bump([0, 1.669, 0.087], [0.011, 0.009, 0.012], f ? 0.001 : 0.0022, false);    // glabella
  bump([0.033, 1.6525, 0.079], [0.017, 0.0118, 0.02], -0.0076);                // eye sockets, for the lids to sit in
  bump([0.032, 1.6385, 0.079], [0.013, 0.0045, 0.008], 0.0012);                // the lower lid's soft fullness into the cheek
  bump([0.051, 1.633, 0.054], [0.013, 0.0085, 0.014], 0.0035);                 // cheekbones
  bump([0.033, 1.619, 0.077], [0.013, 0.011, 0.012], f ? 0.0036 : 0.0022);    // apples of the cheeks
  bump([0.05, 1.603, 0.042], [0.011, 0.013, 0.016], f ? 0 : -0.0012);     // hollows under the cheekbones
  bump([0.064, 1.667, 0.036], [0.01, 0.015, 0.02], -0.0025);                   // temples
  bump([0, 1.592, 0.086], [0.026, 0.017, 0.014], 0.0035, false);               // muzzle over the teeth
  bump([0.034, 1.6, 0.076], [0.01, 0.012, 0.01], 0.0015);                      // cheek beside the nasolabial fold
  bump([0, 1.5735, 0.0885], [0.011, 0.0045, 0.009], -0.0022, false);  // (only under the lip: no groove across the face)            // dip between lower lip and chin
  bump([0, 1.5565, 0.085], [f ? 0.013 : 0.016, 0.011, 0.012], f ? 0.0035 : 0.0048, false); // chin
  bump([0.052, 1.576, -0.01], [0.009, 0.008, 0.013], f ? 0 : 0.0025);          // jaw angles
  bump([0.053, 1.594, 0.012], [0.006, 0.018, 0.016], f ? 0.0005 : 0.0018);     // masseters
  if (f) for (const k of keys) if (k[0] < 1.595) k[0] = 1.595 - (1.595 - k[0]) * 0.93;   // women: a shorter lower face
  const sc = k => k.map((v, i) => (i >= 5 ? v : v * s));
  A.cranium = new HeadSolid(keys.map(sc), cran, [], [1.692 * s, 1.708 * s]);   // bare skull for hair and hats
  A.skull = new HeadSolid(keys.map(sc), cran, bumps, [1.692 * s, 1.708 * s]);
  A.head = [A.skull];
  A.nose = [
    C([0, 1.664, 0.0855], [0, 1.638, 0.0965], 0.0058, 0.0068),                                 // root and bridge
    C([0, 1.638, 0.0965], [0, 1.622, 0.1045], 0.0068, 0.0082),                                 // dorsum down to the tip
    E([0, 1.6175, 0.1035], [f ? 0.0092 : 0.0102, 0.009, 0.0092]),                              // tip
    ...[1, -1].map(sg => E([sg * (f ? 0.0115 : 0.0128), 1.6115, 0.0935], [0.0072, 0.0068, 0.0085], [0, sg * 0.35, 0])), // alae
    E([0, 1.6095, 0.0985], [0.0055, 0.0042, 0.0075]),                                          // columella
    ...[1, -1].map(sg => C([sg * 0.0055, 1.656, 0.0855], [sg * 0.0105, 1.62, 0.0905], 0.0055, 0.006)), // side walls
  ];
  // the lips are bent back around the teeth (z pushed back by k·x²), so their corners sink into the face at the
  // commissures instead of standing out as flat slabs
  const lip = p => new Bent(p, 11 / s);
  const upperLip = lip(E([0, 1.5958, 0.0902], [0.021, f ? 0.0068 : 0.0058, 0.0082])), lowerLip = lip(E([0, 1.5842, 0.0892], [0.0185, f ? 0.0082 : 0.007, f ? 0.0088 : 0.008]));
  A.mouth = [upperLip, ...[1, -1].map(sg => lip(E([sg * 0.0062, 1.5975, 0.0918], [0.0078, 0.0052, 0.0068]))), lowerLip]; // with a cupid's bow
  A.lids = [1, -1].map(sg => S([sg * 0.032, 1.6485, ez], eyeR + 0.0024));                     // a skin dome over each eyeball
  A.ears = []; A.earBoxes = [];
  for (const sg of [1, -1]) { const e = earParts(A, sg); A.ears.push(...e.prims); A.carve.push(e.carve); A.earBoxes.push(e.box); }
  A.beardBase = [A.skull, upperLip, lowerLip];
  A.eyes = [1, -1].flatMap(sg => [S([sg * 0.032, 1.6485, ez], eyeR), S([sg * 0.032, 1.6485, ez + 0.0056], 0.0078)]); // globe + corneal bulge
  // the slit between the lids, cut along z through each eyeball (front half only) so the lids part right down to the eye:
  // an almond, the intersection of an upper-lid arc (peaking a little toward the nose) and a flatter lower-lid arc
  // (lowest a little toward the ear), with pointed corners and the outer corner tilted up
  for (const sg of [1, -1]) {
    const cx = sg * 0.032 * s, cy = 1.6485 * s, cz = ez * s, a = 0.0142 * s, hu = 0.005 * s, hl = 0.0044 * s, ct = Math.cos(sg * 0.07), st = Math.sin(sg * 0.07);
    const Ru = (a * a + hu * hu) / (2 * hu), Rl = (a * a + hl * hl) / (2 * hl), ux = -sg * 0.0018 * s, lx = sg * 0.0015 * s;
    A.carve.push({ k: 0.0014, p: { d(x, y, z) {
      const dx = x - cx, dy = y - cy, u = dx * ct + dy * st, w = -dx * st + dy * ct;
      return Math.max(Math.hypot(u - ux, w - (hu - Ru)) - Ru, Math.hypot(u - lx, w - (Rl - hl)) - Rl, cz - 0.001 * s - z);
    } } });
  }

  // arms (A-pose, along the arm axis)
  for (const [k, sg] of [['L', 1], ['R', -1]]) {
    const ax = sg * Math.sin(ARM_ANGLE), ay = -Math.cos(ARM_ANGLE), x0 = sg * sh, y0 = 1.425, z0 = -0.012;
    const pt = (t, ox = 0, oy = 0, oz = 0) => [x0 + ax * t + ox * sg, y0 + ay * t + oy, z0 + oz];
    const rot = [0, 0, sg * ARM_ANGLE], ag = lg * (f ? 0.9 : 1);
    A.arm[k] = {
      pt, axis: [ax, ay],
      upper: [
        E(pt(0.035, 0.012), [0.058 * ag, 0.072, 0.056 * ag], rot),       // deltoid
        C(pt(0.03), pt(0.28), 0.045 * ag, 0.036 * ag),
        E(pt(0.15, 0, 0, 0.014), [0.036 * ag, 0.085, 0.039 * ag], rot),  // biceps
        E(pt(0.14, 0, 0, -0.016), [0.039 * ag, 0.1, 0.037 * ag], rot),   // triceps
      ],
      fore: [
        S(pt(0.29, 0, 0, -0.008), 0.035 * ag),                          // elbow
        C(pt(0.3), pt(0.535), 0.039 * ag, 0.025 * ag),
        E(pt(0.36, 0, 0, 0.004), [0.041 * ag, 0.075, 0.036 * ag], rot),  // forearm muscles
      ],
      hand: [], fingers: [],
    };
    // hand frame: d along the arm from the shoulder, m toward the palm (palms face the thighs in the A-pose, so the back of
    // the hand faces out along n = (sg cos, sin)), z forward (thumb side). A relaxed half-curled hand: fingers cascade
    // from a light curl at the index to a deeper one at the little finger, the thumb lies along the side of the index.
    const nx = sg * Math.cos(ARM_ANGLE), ny = Math.sin(ARM_ANGLE), hs = f ? 0.9 : 1, d0 = 0.545;
    const hp = (d, m, zz) => [x0 + ax * (d0 + (d - d0) * hs) - nx * m * hs, y0 + ay * (d0 + (d - d0) * hs) - ny * m * hs, z0 + zz * hs];
    A.arm[k].hand.push(
      B(hp(0.59, 0, 0.002), [0.0125 * hs, 0.045 * hs, 0.041 * hs], 0.011 * hs, rot),                 // palm
      E(hp(0.574, 0.008, 0.022), [0.013 * hs, 0.026 * hs, 0.017 * hs], rot),                       // thenar pad (thumb base)
      E(hp(0.578, 0.006, -0.027), [0.011 * hs, 0.028 * hs, 0.012 * hs], rot),                      // heel under the little finger
      C(hp(0.552, 0.004, 0.022), hp(0.588, 0.016, 0.046), 0.0128 * hs, 0.0108 * hs),             // thumb: metacarpal
      C(hp(0.588, 0.016, 0.046), hp(0.617, 0.027, 0.051), 0.0104 * hs, 0.0096 * hs),             //        proximal
      C(hp(0.617, 0.027, 0.051), hp(0.639, 0.037, 0.046), 0.0094 * hs, 0.0082 * hs),             //        distal
    );
    [[0.634, 0.026, 0.042, 0.025, 0.021, 0.0092, 0.42],   // index:  knuckle d, z, phalanx lengths, radius, base curl
     [0.638, 0.008, 0.046, 0.029, 0.022, 0.0096, 0.52],   // middle
     [0.634, -0.01, 0.043, 0.027, 0.021, 0.0091, 0.62],   // ring
     [0.627, -0.027, 0.035, 0.021, 0.018, 0.008, 0.72]].forEach(([dk, zk, l1, l2, l3, r, c1], i) => {
      const a = spec.gripping ? [0.91 + i * .04, 1.88 + i * .045, 2.75 + i * .035] : [c1, c1 + 0.8 + i * 0.05, c1 + 1.2 + i * 0.05];   // flexion at the knuckle, middle and end joints (radians)
      let d = dk - 0.01, m = -0.002, zz = zk; const pts = [[d, m, zz]];
      for (let j = 0; j < 3; j++) { const L = [l1 + 0.01, l2, l3][j]; d += Math.cos(a[j]) * L; m += Math.sin(a[j]) * L; zz -= zk * 0.06; pts.push([d, m, zz]); }
      A.arm[k].fingers.push([0, 1, 2].map(j => C(hp(...pts[j]), hp(...pts[j + 1]), r * hs * (1 - j * 0.1), r * hs * (0.92 - j * 0.1))));
    });
  }
  // legs
  for (const [k, sg] of [['L', 1], ['R', -1]]) {
    const X = x => sg * x, fl = f ? 1.05 : 1;
    A.leg[k] = {
      thigh: [
        C([X(0.086), 0.9, 0], [X(0.097), 0.52, 0.004], 0.087 * lg * fl, 0.055 * lg),
        E([X(0.1), 0.7, 0.026], [0.06 * lg, 0.17, 0.06 * lg]),          // quads
        E([X(0.062), 0.8, -0.004], [0.05 * lg * fl, 0.12, 0.058 * lg]), // adductors
        E([X(0.098), 0.72, -0.034], [0.054 * lg, 0.15, 0.05 * lg]),     // hamstrings
      ],
      knee: [E([X(0.097), 0.505, 0.01], [0.049, 0.054, 0.05]), E([X(0.097), 0.515, 0.044], [0.029, 0.032, 0.02])],
      shin: [
        C([X(0.097), 0.49, 0.004], [X(0.1), 0.1, -0.012], 0.047 * lg, 0.032 * lg),
        E([X(0.102), 0.37, -0.03], [0.048 * lg, 0.11, 0.048 * lg]),     // calf
      ],
      foot: [
        S([X(0.1), 0.085, -0.012], 0.035),                              // ankle
        E([X(0.1), 0.045, -0.04], [0.035, 0.04, 0.042]),                // heel
        B([X(0.1), 0.045, 0.055], [0.041, 0.029, 0.09], 0.024, [0.12, 0, 0]),
        E([X(0.1), 0.022, 0.145], [0.045, 0.022, 0.05]),                // toes
      ],
    };
  }

  // bone influence shapes for skin weights
  const P = [];
  const add = (p, b) => P.push({ p, bone: BI[b] });
  add(E([0, 0.94, -0.012], [0.14, 0.09, 0.105]), 'hips');
  add(C([0, 1.03, 0], [0, 1.17, 0], 0.11), 'spine');
  add(E([0, 1.31, -0.012], [0.14, 0.12, 0.1]), 'chest');
  add(C([0, 1.465, -0.014], [0, 1.555, -0.004], 0.042), 'neck');
  add(E([0, 1.665, 0.008], [0.072, 0.095, 0.092]), 'head');
  for (const [k, sg] of [['L', 1], ['R', -1]]) {
    const pt = A.arm[k].pt;
    add(C([sg * 0.04, 1.432, -0.014], [sg * (sh - 0.035), 1.428, -0.014], 0.035), 'shoulder' + k);
    add(C(pt(0.035), pt(0.27), 0.034), 'upperArm' + k);
    add(C(pt(0.31), pt(0.525), 0.027), 'foreArm' + k);
    add(C(pt(0.56), pt(0.7), 0.024), 'hand' + k);
    add(C([sg * 0.09, 0.87, 0], [sg * 0.097, 0.53, 0.004], 0.062), 'thigh' + k);
    add(C([sg * 0.097, 0.48, 0.004], [sg * 0.1, 0.11, -0.012], 0.04), 'shin' + k);
    add(C([sg * 0.1, 0.055, -0.03], [sg * 0.1, 0.03, 0.16], 0.03), 'foot' + k);
  }
  A.skinPrims = P;
  return A;
}


// ------------------------------------------------------------------ cloth folds
// Displacement (+ = outward, metres) added to a garment layer's field in the bind pose, so the folds ride on the skinned
// mesh: compression rolls where fabric bunches (above long hems and cuffs, behind the knee, inside the elbow, at an
// elastic waist), tension folds fanning from the crotch and the armpits, and long soft drape lines on loose cuts.
// Sums of sines keep the field smooth (the mesher takes its normals from the field's gradient) and cheap.
const sstep = (a, b, x) => { const t = clamp01((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const win = (y, a, b, f) => sstep(a - f, a, y) * (1 - sstep(b, b + f, y));
const roll = t => Math.abs(Math.cos(t * 0.5)) - 0.637;   // rounded rolls with sharp creases between them (period 2 pi)
const TAU = Math.PI * 2;
function foldSeed(spec, salt) {
  const str = JSON.stringify([spec.top, spec.bottom, spec.H, salt]); let h = 2166136261;
  for (let i = 0; i < str.length; i++) h = Math.imul(h ^ str.charCodeAt(i), 16777619);
  return ((h >>> 0) % 10007) / 10007 * TAU;
}
function pantsFolds(spec, A, P, kind) {
  const relaxed = spec.bottom.fit === 'relaxed';
  const s = A.s, ph = foldSeed(spec, 'b'), long = P.hem < 0.2, k = kind === 'joggers' ? 1.25 : kind === 'jeans' ? 0.9 : 1;
  return (x, y, z) => {
    const X = x / s, Y = y / s, Z = z / s;
    let d = 0;
    if (Y < 0.93) {
      const sg = X >= 0 ? 1 : -1, lat = (X - sg * 0.097) * sg, phi = Math.atan2(lat, Z), front = Math.cos(phi);   // phi: 0 front, +pi/2 outer side
      if (long) { // stacking above the hem: wavy rolls
        const w = win(Y, P.hem + 0.025, P.hem + 0.12, 0.05);
        if (w > 0) d += 0.0055 * k * w * roll((Y - P.hem) / 0.048 * TAU + 1.4 * Math.sin(phi + ph) + 0.6 * Math.sin(2 * phi - ph));
      } else { // shorts: a soft roll above the hem
        const w = win(Y, P.hem + 0.02, P.hem + 0.09, 0.03);
        if (w > 0) d += 0.003 * w * roll((Y - P.hem) / 0.05 * TAU + 1.2 * Math.sin(2 * phi + ph));
      }
      { const w = win(Y, 0.46, 0.56, 0.05) * sstep(0.2, -0.6, front);   // behind the knee: horizontal rolls
        if (w > 0) d += 0.0035 * k * w * roll((Y - 0.5) / 0.036 * TAU + 0.8 * Math.sin(3 * phi + ph)); }
      if (P.hem < 0.45) d += 0.0022 * Math.exp(-(((Y - 0.53) / 0.06) ** 2)) * Math.max(0, front);   // the knee bags a little
      { const w = win(Y, 0.66, 0.84, 0.05) * sstep(-0.2, 0.6, front) * sstep(0.16, 0.05, Math.abs(X));   // whiskers from the crotch
        if (w > 0) d += 0.0028 * w * Math.sin((Y - 0.42 * Math.abs(X)) / 0.045 * TAU + ph); }
      { const w = win(Y, 0.72, 0.8, 0.03) * sstep(0, -0.7, front);   // under the seat
        if (w > 0) d += 0.002 * w * roll((Y - 0.76) / 0.04 * TAU + Math.sin(2 * phi + ph)); }
      if (long) d += 0.0022 * win(Y, P.hem + 0.1, 0.44, 0.08) * Math.sin(3 * phi + 1.6 * Math.sin(Y * 9 + ph) + ph);   // drape down the shin
    }
    if (relaxed) {
      const local = (Math.abs(X) - 0.10), angle = Math.atan2(local, Z);
      // Cloth bridges the bent joint in large diagonal pleats. They break around the leg instead of forming rings.
      const knee = win(Y, 0.43, 0.59, 0.085);
      const upper = win(Y, P.hem + 0.01, P.hem + 0.17, 0.04);
      d += knee * 0.010 * roll(54 * Y + 1.7 * Math.sin(angle + ph));
      d += upper * 0.009 * roll(49 * Y + 2.3 * Math.sin(angle - ph));
      d += 0.004 * win(Y, P.hem + 0.025, 0.85, 0.025) * Math.exp(-(((angle - 1.51) / 0.17) ** 2));
    }
    if (kind === 'joggers') { const w = win(Y, P.waist - 0.045, P.waist, 0.012); if (w > 0) d += 0.0022 * w * roll(Math.atan2(X, Z) * 30 + Math.sin(Y * 80)); }   // elastic waist
    return d * s * 1.25;   // (amplitudes above are for a lightweight knit; denim and fleece fold a little deeper)
  };
}
function topFolds(spec, A, P, kind) {
  const s = A.s, ph = foldSeed(spec, 't'), sh = A.sh, ax = Math.sin(ARM_ANGLE), ay = -Math.cos(ARM_ANGLE);
  const relaxed = spec.top.fit === 'relaxed';
  const k = kind === 'hoodie' ? 1.3 : 1, body = kind !== 'crop';   // (heavy fleece bunches deeper; a jersey's mesh hangs)
  return (x, y, z) => {
    const X = x / s, Y = y / s, Z = z / s, sg = X >= 0 ? 1 : -1, aX = Math.abs(X);
    // along the A-pose arm (t from the shoulder) and across it (q, in the x-y plane); armW blends sleeve and body folds
    const px = aX - sh, py = Y - 1.425, t = px * ax + py * ay, q = px * -ay + py * ax;
    const armW = P.sleeve > 0 ? sstep(0.075, 0.055, Math.abs(q)) * sstep(sh - 0.03, sh, aX) * sstep(0, 0.03, t) : 0;
    let da = 0, db = 0;
    if (armW > 0) {
      const phi = Math.atan2(q, Z + 0.012);   // 0 = front of the arm
      if (P.sleeve > 0.3) {
        { const w = win(t, 0.26, 0.32, 0.03) * sstep(0, 0.7, Math.cos(phi));   // inside of the elbow
          if (w > 0) da += 0.002 * k * w * roll((t - 0.29) / 0.03 * TAU + Math.sin(2 * phi + ph)); }
        { const w = win(t, P.sleeve - 0.075, P.sleeve - 0.012, 0.02);   // stacked at the cuff: a few zigzag rings that come and go around the arm
          if (w > 0) da += 0.0032 * k * w * (0.35 + 0.65 * (0.5 + 0.5 * Math.sin(2 * phi + 1.7 * ph))) * roll((t - P.sleeve) / 0.03 * TAU + 2.2 * Math.sin(phi + ph) + 0.8 * Math.sin(3 * phi - ph)); }
        da += 0.0015 * win(t, 0.05, 0.24, 0.04) * Math.sin(2 * phi + 1.5 * Math.sin(t * 9 + ph));   // loose over the upper arm
      } else da += 0.0022 * win(t, 0.03, P.sleeve, 0.02) * Math.sin((t * 0.9 + q * 0.8) / 0.045 * TAU + ph);   // short sleeve
    }
    if (armW < 1 && body) {
      const psi = Math.atan2(X, Z);
      { const w = win(Y, P.hem + 0.03, P.hem + 0.13, 0.04);   // blousing above the hem
        if (w > 0) db += (kind === 'tank' ? 0.002 : 0.0035 * k) * w * (0.3 + 0.7 * (0.5 + 0.5 * Math.sin(3 * psi + ph))) * roll((Y - P.hem) / 0.05 * TAU + 1.5 * Math.sin(2 * psi + ph) + 0.7 * Math.sin(5 * psi - ph)); }
      if (P.sleeve > 0) { const ux = aX - 0.15, uy = Y - 1.3, r = Math.hypot(ux, uy), w = win(r, 0.04, 0.16, 0.05) * sstep(0.02, -0.1, uy) * sstep(0.04, 0, ux);   // armpit fans
        if (w > 0) db += 0.0024 * w * Math.sin(Math.atan2(uy, ux) * 9 + ph); }
      if (P.drape) db += 0.0019 * win(Y, 0.92, 1.18, 0.06) * Math.sin(5 * psi + 2 * Math.sin(Y * 7 + ph) + ph);   // hanging from the chest
    }
    if (relaxed) {
      const psi = Math.atan2(X, Z);
      const hem = win(Y, P.hem + 0.015, P.hem + 0.19, 0.045);
      const drape = win(Y, P.hem + 0.06, 1.34, 0.06);
      db += hem * .012 * roll((Y - P.hem) * 61 + 2.8 * Math.sin(psi + ph) + Math.sin(3 * psi));
      db += drape * .009 * roll(5 * psi + 1.8 * Math.sin(Y * 6 + ph));
      const sleeve = win(t, 0.065, P.sleeve - 0.015, .03);
      da += sleeve * .010 * roll(t * 51 + 2 * Math.atan2(q, Z + .012) + ph);
      const stitch = Math.exp(-(((t - P.sleeve + .016) / .006) ** 2));
      da += stitch * .003;
    }
    return (da * armW + db * (1 - armW)) * s * 1.2;
  };
}

// ------------------------------------------------------------------ clothing
function addTop(M, spec, A) {
  const kind = spec.top?.kind; if (!kind || kind === 'none') return;
  const s = A.s, { C, E, B, v } = kit(s);
  const P = {
    tee: { off: 0.011, hem: 0.86, sleeve: 0.17, drape: 1 },
    tank: { off: 0.007, hem: 0.88, sleeve: 0, drape: 0 },
    long: { off: 0.01, hem: 0.87, sleeve: 0.535, drape: 1 },
    hoodie: { off: 0.019, hem: 0.85, sleeve: 0.545, drape: 1.07 },
    jersey: { off: 0.017, hem: 0.83, sleeve: 0.54, drape: 1.08 },
    crop: { off: 0.008, hem: 1.17, sleeve: 0.09, drape: 0 },
  }[kind];
  const relaxed = spec.top.fit === 'relaxed';
  if (relaxed) {
    P.off += .009; P.drape *= 1.08;
    if (kind === 'tee') { P.hem -= .025; P.sleeve += .026; }
  }
  const L = M.add(new Layer('top', { offset: P.off * s, blend: 0.02 * s, priority: 2, disp: topFolds(spec, A, P, kind), amp: (relaxed ? 0.024 : 0.01) * s }));
  const prims = [...A.torso];
  if (P.drape) prims.push(C([0, 1.3, 0.004], [0, 0.92, 0.014 + Math.max(0, A.g - 1) * 0.06], (A.f ? 0.128 : 0.146) * A.g * P.drape));
  const hem = relaxed ? (x, y, z) => (P.hem + .009 * Math.sin(3 * Math.atan2(x,z) + .9)) * s - y : (x,y) => P.hem * s - y;
  let clip = hem;
  if (kind === 'tank') clip = (x, y) => { const X = Math.abs(x) / s, Y = y / s; return Math.max(hem(x, y), Math.min(X - 0.112, Y - 1.2) * s, Math.min(0.058 - X, Y - 1.36) * s); };
  L.group(prims, 0.06 * s, clip);
  if (P.sleeve > 0) for (const k of ['L', 'R']) {
    const a = A.arm[k], O = v(a.pt(0)), [ax, ay] = a.axis, long = P.sleeve > 0.3;
    const ps = long ? [...a.upper, ...a.fore] : [...a.upper];
    if (relaxed) ps.push(C(a.pt(.035), a.pt(P.sleeve - .016), .064, long ? .043 : .065));
    ps.push(C(a.pt(0.02), a.pt(Math.min(P.sleeve, 0.5)), long ? 0.048 : 0.058, long ? 0.04 : 0.056));
    const len = P.sleeve * s;
    L.group(ps, 0.03 * s, (x, y) => (x - O[0]) * ax + (y - O[1]) * ay - len);
  }
  if (relaxed) {
    // Slightly tilted rib-knit binding around the crew neck. The front drops below the base of the throat.
    const trim = M.add(new Layer('topTrim', { blend: .002 * s, priority: 4 }));
    trim.group([kit(s).T([0, 1.466, -.018], .071, .008, [.26, 0, 0])], 0);
  }
  if (kind === 'hoodie') {
    L.group([E([0, 1.49, -0.09], [0.115, 0.075, 0.065]), E([0, 1.44, -0.06], [0.13, 0.05, 0.07])], 0.03 * s);
    L.group([B([0, 0.99, 0.128 + Math.max(0, A.g - 1) * 0.08], [0.1, 0.06, 0.01], 0.008)], 0.01 * s);
  }
}

function addBottom(M, spec, A) {
  const kind = spec.bottom?.kind; if (!kind) return;
  const s = A.s, { C } = kit(s);
  const P = {
    jeans: { off: 0.012, hem: 0.075, drape: 0.068, ankle: 0.058, waist: 0.99 },
    shorts: { off: 0.016, hem: 0.5, drape: 0.084, ankle: 0.08, waist: 0.99 },
    leggings: { off: 0.004, hem: 0.09, drape: 0, waist: 1.03 },
    moto: { off: 0.02, hem: 0.27, drape: 0.076, ankle: 0.068, waist: 1.02 },
    joggers: { off: 0.015, hem: 0.1, drape: 0.07, ankle: 0.045, waist: 1.0 },
    cargo: { off: 0.018, hem: 0.42, drape: 0.084, ankle: 0.08, waist: 0.99 },
  }[kind];
  if (spec.bottom.fit === 'relaxed') { P.off += .006; P.drape += .009; P.ankle += .004; }
  const L = M.add(new Layer('bottom', { offset: P.off * s, blend: 0.025 * s, priority: 3, disp: kind === 'leggings' ? null : pantsFolds(spec, A, P, kind), amp: (spec.bottom.fit === 'relaxed' ? .025 : .012) * s }));
  const wY = P.waist * s, hY = P.hem * s;
  L.group([A.pelvis, ...A.glutes, A.belly], 0.05 * s, (x, y) => y - wY);
  for (const [k, sg] of [['L', 1], ['R', -1]]) {
    const l = A.leg[k], ps = [...l.thigh, ...l.knee, ...l.shin];
    if (P.drape) ps.push(C([sg * 0.112, 0.84, 0.002], [sg * 0.104, Math.max(P.hem, 0.1), -0.006], P.drape, P.ankle)); // straight-hanging leg, kept clear of the other leg
    L.group(ps, 0.04 * s, (x, y) => Math.max(hY - y, y - wY));
  }
  if (kind === 'jeans' || kind === 'cargo' || kind === 'shorts') { // waistband
    const W = M.add(new Layer('belt', { offset: (P.off + 0.004) * s, priority: 4 }));
    W.group([A.pelvis, A.belly, ...A.glutes], 0.05 * s, (x, y) => Math.max(y - wY, wY - 0.035 * s - y));
  }
}

function addShoes(M, spec, A) {
  const kind = spec.shoes?.kind || 'sneaker';
  const s = A.s, { C, E, B } = kit(s);
  for (const [k, sg] of [['L', 1], ['R', -1]]) {
    const l = A.leg[k], X = x => sg * x;
    if (kind === 'sneaker' || kind === 'hightop') {
      const top = (kind === 'hightop' ? 0.17 : 0.118) * s;
      const sh = M.add(new Layer('shoe', { offset: 0.011 * s, priority: 5 }));
      sh.group([...l.foot, E([X(0.1), 0.04, 0.115], [0.05, 0.036, 0.085]), E([X(0.1), 0.06, -0.035], [0.042, 0.05, 0.05]),
        ...(kind === 'hightop' ? [C([X(0.1), 0.08, -0.012], [X(0.1), 0.16, -0.01], 0.045)] : [])],
      0.025 * s, (x, y) => Math.max(y - top, 0.024 * s - y));
      M.add(new Layer('sole', { priority: 6 })).group([B([X(0.1), 0.0155, 0.05], [0.054, 0.0175, 0.152], 0.012)], 0);
      // crew socks; under leggings (same thickness, so they would fight for the surface) only a no-show liner inside the shoe
      const sockTop = (spec.bottom?.kind === 'leggings' ? 0.1 : 0.2) * s;
      M.add(new Layer('sock', { offset: 0.004 * s, priority: 4 })).group([...l.shin, l.foot[0]], 0.02 * s, (x, y) => Math.max(y - sockTop, 0.09 * s - y));
    } else if (kind === 'boot') {
      M.add(new Layer('shoe', { offset: 0.016 * s, priority: 5 })).group([...l.foot,
        C([X(0.1), 0.09, -0.014], [X(0.1), 0.42, -0.008], 0.058, 0.062), E([X(0.1), 0.045, 0.12], [0.052, 0.038, 0.085])],
      0.03 * s, (x, y) => Math.max(y - 0.43 * s, 0.03 * s - y));
      M.add(new Layer('sole', { priority: 6 })).group([B([X(0.1), 0.019, 0.048], [0.06, 0.021, 0.158], 0.012)], 0);
      M.add(new Layer('buckle', { priority: 7 })).group([0.2, 0.28, 0.36].map(y => B([X(0.1), y, 0.06], [0.07, 0.012, 0.012], 0.006)), 0);
    } else if (kind === 'slide') {
      M.add(new Layer('shoe', { priority: 5 })).group([B([X(0.1), 0.05, 0.065], [0.05, 0.032, 0.04], 0.018)], 0);
      M.add(new Layer('sole', { priority: 6 })).group([B([X(0.1), 0.011, 0.05], [0.05, 0.012, 0.145], 0.01)], 0);
    }
  }
}

// the hairline around the head by azimuth (0 = front, pi = nape): a gently rounded front edge about 5 cm above the brow,
// temple corners, sideburns down in front of the ears, a curve up over each ear and down to the nape
const HAIRLINE = new Knots([0, 0.3, 0.55, 0.8, 1.0, 1.17, 1.32, 1.5, 1.72, 1.95, 2.3, 2.7, Math.PI],
  [[1.718, 1.72, 1.712, 1.692, 1.672, 1.646, 1.66, 1.67, 1.665, 1.64, 1.61, 1.588, 1.582]]);
function hairline(s) { // positive below the hairline -> clipped away
  const P = new Float64Array(1);
  return (x, y, z) => (HAIRLINE.at(Math.atan2(Math.abs(x) / s, z / s + 0.016), P)[0] - y / s) * s;
}
function addHair(M, spec, A) {
  const kind = spec.hair?.kind; if (!kind || kind === 'bald') return;
  const s = A.s, { C, E, S } = kit(s), hl = hairline(s);
  const off = { buzz: 0.003, short: 0.008, top: 0.004, afro: 0.01, long: 0.01, bun: 0.008, pony: 0.008, dreads: 0.012, curly: 0.016, twists: 0.002 }[kind] ?? 0.008;
  // the scalp shell thins to nothing over the last 1.4 cm before the hairline, so the hair grows out of the skin there
  // instead of ending in a cut ledge like a helmet's rim
  M.add(new Layer('hair', { blend: 0.012 * s, priority: 7, amp: off * s, disp: (x, y, z) => off * s * sstep(0, 0.014 * s, -hl(x, y, z)) }))
    .group([A.cranium], 0, hl);
  const L = M.add(new Layer('hair', { offset: off * s, blend: 0.012 * s, priority: 7 }));   // buns, ponytails and other masses
  if (kind === 'top') { // short sides, textured top
    const T = M.add(new Layer('hair', { offset: 0.012 * s, blend: 0.01 * s, priority: 7 }));
    T.group([E([0, 1.712, -0.004], [0.07, 0.068, 0.094]), ...[-0.03, 0, 0.03].map(x => S([x, 1.758, 0.045], 0.03))], 0.02 * s, (x, y, z) => (1.69 - y / s) * s);
  } else if (kind === 'afro') {
    L.group([E([0, 1.705, -0.022], [0.126, 0.116, 0.134])], 0, (x, y, z) => Math.max(Math.min(z - 0.035 * s, 1.715 * s - y), 1.6 * s - y));
  } else if (kind === 'curly') {
    const parts = [];
    for (let i = 0; i < 22; i++) { const a = i * 2.39996, r = 0.07 * Math.sqrt((i + 0.5) / 22); parts.push(S([Math.cos(a) * r, 1.745 + 0.02 * Math.cos(r * 20), -0.02 + Math.sin(a) * r * 1.25], 0.032)); }
    L.group(parts, 0.012 * s, (x, y, z) => Math.max(hl(x, y, z), Math.min(z - 0.06 * s, 1.7 * s - y)));
  } else if (kind === 'long') {
    L.group([E([0, 1.56, -0.075], [0.104, 0.17, 0.058]), ...[1, -1].map(sg => E([sg * 0.072, 1.585, -0.025], [0.034, 0.13, 0.06]))],
      0.03 * s, (x, y, z) => Math.max(Math.min(z - 0.022 * s, 1.705 * s - y), 1.38 * s - y));
  } else if (kind === 'bun') {
    L.group([S([0, 1.77, -0.07], 0.043)], 0.02 * s);
  } else if (kind === 'pony') {
    L.group([C([0, 1.69, -0.106], [0, 1.52, -0.14], 0.03, 0.017)], 0.02 * s);
  } else if (kind === 'dreads') {
    for (let i = 0; i < 15; i++) {
      const a = Math.PI + lerp(-1.95, 1.95, i / 14), y1 = 1.47 + ((i * 7) % 5) * 0.012;
      L.group([C([Math.sin(a) * 0.066, 1.725, Math.cos(a) * 0.08 - 0.016], [Math.sin(a) * 0.1, y1, Math.cos(a) * 0.098 - 0.034], 0.0135, 0.0115)], 0.006 * s);
    }
  }
}

// a full, close-trimmed beard: a 3 mm shell over the jaw, chin, lower cheeks and upper lip, bounded by a cheek line that
// runs from the sideburns down to the mouth corners, with the lips left bare
function addBeard(M, spec, A) {
  if (spec.sex === 'f' || spec.beard !== 'full') return;
  const s = A.s;
  const clip = (x, y, z) => {
    const X = Math.abs(x) / s, Y = y / s, Z = z / s;
    const t = clamp01((X - 0.026) / 0.05), yb = X < 0.026 ? 1.6068 : lerp(1.5985, 1.652, t * t * (3 - 2 * t));
    let d = Y - yb;
    if (Z > 0.055) d = Math.max(d, 0.012 * (1 - Math.hypot(X / 0.029, (Y - 1.5895) / 0.0128)));    // keep the lips clear
    return Math.max(d, -0.008 - Z) * s;                                                             // stop in front of the ears
  };
  // the shell thins to nothing over the last centimetre before the cheek line, so the beard grows out of the skin instead
  // of sitting on it as a cut-out sheet
  const disp = (x, y, z) => 0.0003 * s + 0.0026 * s * sstep(0, 0.011 * s, -clip(x, y, z));
  M.add(new Layer('beard', { offset: 0, blend: 0.006 * s, priority: 7, disp, amp: 0.003 * s })).group(A.beardBase, 0.02 * s, (x, y, z) => clip(x, y, z) - 0.002 * s);
}

function addHat(M, spec, A) {
  const kind = spec.hat?.kind; if (!kind) return;
  const s = A.s, { C, E, S, B, v } = kit(s);
  if (kind === 'cap' || kind === 'capBack') {
    const H = M.add(new Layer('hat', { priority: 8 })), z = kind === 'cap' ? 1 : -1;
    H.group([E([0, 1.705, -0.01], [0.088, 0.077, 0.104])], 0, (x, y) => 1.672 * s - y);
    H.group([B([0, 1.677, z * 0.118], [0.078, 0.0055, 0.06], 0.006, [z * -0.1, 0, 0])], 0);
    H.group([S([0, 1.782, -0.01], 0.008)], 0);
  } else if (kind === 'durag') {
    const H = M.add(new Layer('hat', { offset: 0.01 * s, priority: 8 }));
    H.group([A.cranium], 0, (x, y, z) => (Math.max(1.6 + 0.09 * clamp01((z / s + 0.02) / 0.1), 1.6) - y / s) * s);
    H.group([C([0, 1.63, -0.11], [0.012, 1.48, -0.13], 0.016, 0.01)], 0.01 * s);
  } else if (kind === 'balaclava') { // knit ski mask: hugs the whole head and neck down into the collar, one slot for the eyes
    const H = M.add(new Layer('hat', { offset: 0.0065 * s, blend: 0.012 * s, priority: 8 }));
    H.group([...A.head, ...A.nose, ...A.neck], 0.014 * s, (x, y) => 1.455 * s - y);
    H.carve(B([0, 1.6485, 0.096], [0.05, 0.0125, 0.04], 0.008), 0.004 * s);
  } else if (kind === 'helmet') { // motocross: long shell, pointed chin bar, big peak, goggles strapped over the eye port
    const H = M.add(new Layer('helmet', { priority: 8, blend: 0.01 * s }));
    const shell = E([0, 1.672, -0.008], [0.13, 0.146, 0.158]);
    H.group([shell, ...[1, -1].map(sg => E([sg * 0.088, 1.6, 0.04], [0.05, 0.06, 0.085]))], 0.03 * s, (x, y) => 1.528 * s - y);
    H.group([...[1, -1].map(sg => C([sg * 0.082, 1.588, 0.062], [sg * 0.012, 1.548, 0.178], 0.034, 0.02)), E([0, 1.552, 0.168], [0.03, 0.026, 0.03])], 0.03 * s); // chin bar beak
    H.carve(B([0, 1.652, 0.15], [0.082, 0.039, 0.11], 0.026), 0.008 * s);           // eye port
    H.carve(E([0, 1.585, 0.205], [0.03, 0.018, 0.03]), 0.006 * s);                 // vent mouth
    H.group([B([0, 1.79, 0.16], [0.112, 0.0065, 0.094], 0.006, [0.3, 0, 0]), E([0, 1.785, 0.09], [0.1, 0.012, 0.04])], 0.012 * s); // peak
    M.add(new Layer('strap', { priority: 9 })).group([new Ellipsoid(v([0, 1.672, -0.008]), [0.1345 * s, 0.15 * s, 0.1625 * s])], 0, (x, y, z) => Math.max(Math.abs(y / s - 1.654) - 0.017, z / s - 0.075) * s);
    M.add(new Layer('goggle', { priority: 10 })).group([B([0, 1.652, 0.142], [0.079, 0.033, 0.016], 0.014)], 0.006 * s);
    M.add(new Layer('visor', { priority: 11 })).group([B([0, 1.653, 0.156], [0.066, 0.025, 0.006], 0.012)], 0);
  }
}

function addGloves(M, spec, A) {
  if (!spec.gloves) return;
  const s = A.s, { C } = kit(s);
  const L = M.add(new Layer('glove', { offset: 0.005 * s, blend: 0.008 * s, priority: 6 }));
  for (const k of ['L', 'R']) {
    const a = A.arm[k], O = a.pt(0), [ax, ay] = a.axis, cuff = 0.5 * s;
    L.group([...a.hand, C(a.pt(0.49), a.pt(0.56), 0.034, 0.03)], 0.01 * s, (x, y) => cuff - ((x - O[0] * s) * ax + (y - O[1] * s) * ay));
  }
  // glove fingers: a thinner skin of their own so the fingers stay separate (riding gloves are close-fitting)
  const F = M.add(new Layer('glove', { offset: 0.0022 * s, blend: 0.002 * s, priority: 6 }));
  for (const k of ['L', 'R']) for (const fg of A.arm[k].fingers) F.group(fg, 0.005 * s);
}

function accessories(spec, A) {
  const s = A.s, { C, B, S, T, v } = kit(s), out = [];
  if (spec.shades) {
    const M = new SdfModel(), L = M.add(new Layer('shades', { blend: 0.002 * s }));
    for (const sg of [1, -1]) {
      L.group([B([sg * 0.034, 1.651, 0.1035], [0.025, 0.0165, 0.0045], 0.006, [0, sg * 0.12, 0])], 0);
      L.group([C([sg * 0.058, 1.656, 0.098], [sg * 0.081, 1.66, 0.018], 0.0038)], 0);
    }
    L.group([C([-0.012, 1.657, 0.105], [0.012, 1.657, 0.105], 0.0035)], 0);
    out.push({ M, min: v([-0.1, 1.62, 0.0]), max: v([0.1, 1.69, 0.118]), h: 0.0022 * s });
  }
  if (spec.chain) {
    const M = new SdfModel(), L = M.add(new Layer('gold'));
    L.group([T([0, 1.43, 0.035], 0.08, 0.0042, [0.55, 0, 0]), S([0, 1.381, 0.104], 0.011)], 0.004 * s);
    out.push({ M, min: v([-0.1, 1.33, -0.05]), max: v([0.1, 1.5, 0.125]), h: 0.0026 * s });
  }
  return out;
}

// Build a tapered sweep in the bind pose. These fine details share their owner's bone but have
// their own longitudinal UVs, so fibres and braid directions can follow an individual lock or lace.
const unit3 = v => { const length = Math.hypot(...v) || 1; return v.map(x => x / length); };
const cross3 = (a, b) => [a[1]*b[2] - a[2]*b[1], a[2]*b[0] - a[0]*b[2], a[0]*b[1] - a[1]*b[0]];

function strandMesh(acc, name, path, radius, bone, sides, phase = 0, twist = false) {
  const mesh = acc[name] || (acc[name] = { pos: [], nor: [], uv: [], si: [], sw: [], idx: [] });
  const first = mesh.pos.length / 3, last = path.length - 1;
  let lateral;
  for (let k = 0; k <= last; k++) {
    const t = k / last, prev = path[Math.max(0, k - 1)], next = path[Math.min(last, k + 1)];
    const tangent = unit3(next.map((v, j) => v - prev[j]));
    if (!lateral) lateral = unit3(cross3(tangent, Math.abs(tangent[1]) > .88 ? [1,0,0] : [0,1,0]));
    const binormal = unit3(cross3(tangent, lateral));
    lateral = unit3(cross3(binormal, tangent));
    for (let j = 0; j <= sides; j++) {
      const u = j / sides, angle = u * TAU, braid = 2 * angle - t * TAU * 3.3 + phase;
      const r = radius(t) * (twist ? 1 + .16 * Math.cos(braid) + .047 * Math.sin(5 * angle + t * 17) : 1);
      const lightAngle = angle + (twist ? .18 * Math.sin(braid) : 0);
      for (let q = 0; q < 3; q++) {
        mesh.pos.push(path[k][q] + r * (Math.cos(angle) * lateral[q] + Math.sin(angle) * binormal[q]));
        mesh.nor.push(Math.cos(lightAngle) * lateral[q] + Math.sin(lightAngle) * binormal[q]);
      }
      mesh.uv.push(u + phase / TAU, t);
      mesh.si.push(bone, 0, 0, 0);
      mesh.sw.push(1, 0, 0, 0);
      if (k < last && j < sides) {
        const a = first + k * (sides + 1) + j, b = a + sides + 1;
        mesh.idx.push(a, a + 1, b, a + 1, b + 1, b);
      }
    }
  }
}

function hairTwists(acc, anatomy) {
  const rootCentre = [0,1.676,-.016], radii = [.077,.09,.10], line = hairline(1), s = anatomy.s;
  const random = (i, k) => {
    const n = Math.sin(i * 127.1 + k * 311.7) * 43758.5453;
    return n - Math.floor(n);
  };
  const strands = 148;
  for (let i = 0; i < strands; i++) {
    const theta = Math.acos(1 - 1.28 * (i + .5) / strands), phi = i * 2.39996;
    const n = [Math.sin(theta) * Math.cos(phi), Math.cos(theta), Math.sin(theta) * Math.sin(phi)];
    const root = rootCentre.map((v, j) => v + radii[j] * n[j]);
    if (line(...root) > -.004) continue;
    const outward = unit3(n.map((v, j) => v / radii[j]));
    const swirl = [n[2], 0, -n[0]], up = .016 + .008 * random(i, 2);
    const reach = .033 + .026 * random(i, 3), drop = .046 + .03 * random(i, 4);
    const bend = (random(i, 6) - .43) * .053;
    const curve = t => {
      const splay = Math.sin(t * Math.PI * .81), fall = t * t;
      const curl = Math.sin(t * 4.1) * bend + .0014 * Math.sin(t * 19 + phi);
      return root.map((v, k) => s * (v + outward[k] * (reach * splay - .006)
        + swirl[k] * curl + (k === 1 ? up * splay - drop * fall : 0)));
    };
    const path = Array.from({length: 15}, (_, j) => curve(j / 14));
    const r = s * (.0049 + .0036 * random(i, 5));
    const taper = t => r * (.98 - .30 * t) * (.17 + .83 * (1 - t ** 13));
    const shade = random(i, 8) > .82 ? 'twistDark' : 'twist';
    strandMesh(acc, shade, path, taper, BI.head, 8, random(i, 9) * TAU, true);
    // Short flyaways catch light across the silhouette of each twisted lock.
    for (let j = 0; j < 3; j++) {
      const azimuth = random(i, 12 + j) * TAU;
      const flyaway = path.slice(5).map((p, k) => {
        const t = (k + 5) / 14, lift = r * (.73 + .4 * Math.sin(k / 9 * Math.PI));
        return [p[0] + lift * Math.cos(azimuth + t * 5), p[1] + .002 * s * Math.sin(t * 11 + azimuth),
          p[2] + lift * Math.sin(azimuth + t * 5)];
      });
      strandMesh(acc, shade, flyaway, t => s * .00055 * (1 - .86 * t), BI.head, 3, azimuth);
    }
  }
}

function lacedSneakers(acc, model, anatomy) {
  const scale = anatomy.s;
  const { E } = kit(scale);
  const uppers = model.layers.filter(layer => layer.region === 'shoe');
  const soles = model.layers.filter(layer => layer.region === 'sole');
  // Close each sneaker around the instep before attaching it to the ankle. The sock can then turn
  // with the shin without pulling a hole in the leather or separating the laces from the tongue.
  delete acc.shoe;
  delete acc.sole;
  for (const [side, sign] of [['L', 1], ['R', -1]]) {
    const index = sign === 1 ? 0 : 1, bone = BI['foot' + side], xCentre = sign * .1;
    const shoe = new SdfModel();
    shoe.add(uppers[index]);
    shoe.add(soles[index]);
    shoe.add(new Layer('shoeTrim', { priority: 7 })).group([
      E([xCentre,.095,.044], [.033,.022,.068], [.43,0,0]),
      E([xCentre,.093,-.005], [.039,.040,.034]),
    ], .005 * scale);
    const geometry = meshModel(shoe,
      [(xCentre-.09)*scale,-.023*scale,-.145*scale],
      [(xCentre+.09)*scale,.162*scale,.25*scale], .0045*scale);
    splitByRegion(geometry, shoe.layers, acc);

    const surface = (x, z) => {
      let high = .16 * scale, low = .035 * scale;
      for (let n = 0; n < 10; n++) {
        const middle = (high + low) / 2;
        if (shoe.d(x, middle, z) > 0) high = middle;
        else low = middle;
      }
      return high + .0013 * scale;
    };
    for (let row = 0; row < 4; row++) {
      for (const direction of [-1, 1]) {
        const cord = [];
        for (let j = 0; j <= 6; j++) {
          const t = j / 6;
          const x = (xCentre + (.023 + .001 * row) * direction * (2 * t - 1)) * scale;
          const z = (.043 + .020 * row + .017 * t) * scale;
          cord.push([x, surface(x, z) + .0015 * scale * Math.sin(t * Math.PI), z]);
        }
        strandMesh(acc, 'lace', cord, () => .0022 * scale, bone, 6);
      }
    }
    const toeSeam = [];
    for (let j = 0; j <= 16; j++) {
      const a = Math.PI * j / 16;
      const x = (xCentre + .045 * Math.cos(a)) * scale;
      const z = (.112 + .024 * Math.sin(a)) * scale;
      toeSeam.push([x, surface(x, z) - .0008 * scale, z]);
    }
    strandMesh(acc, 'lace', toeSeam, () => .00085 * scale, bone, 5);
  }
  for (const region of [acc.shoe, acc.sole, acc.shoeTrim]) {
    for (let v = 0; v < region.pos.length / 3; v++) {
      region.si.push(BI[region.pos[v*3] > 0 ? 'footL' : 'footR'], 0, 0, 0);
      region.sw.push(1, 0, 0, 0);
    }
  }
}

export function buildPerson(spec) {
  const A = anatomy(spec), s = A.s;
  const M = new SdfModel();
  const skin = M.add(new Layer('skin', { blend: 0.012 * s }));
  skin.group(A.torso, 0.05 * s).group(A.neck, 0.03 * s).group(A.head, 0.016 * s);
  skin.group(A.nose, 0.005 * s, null, 0.008 * s).group(A.mouth, 0.004 * s, null, 0.007 * s).group(A.lids, 0, null, 0.0045 * s).group(A.ears, 0.0016 * s, null, 0.0035 * s);
  for (const k of ['L', 'R']) skin.group([...A.arm[k].upper, ...A.arm[k].fore], 0.03 * s).group(A.arm[k].hand, 0.008 * s);
  // fingers in a layer of their own with a tight blend, so neighbouring fingers keep the creases between them
  const digits = M.add(new Layer('skin', { blend: 0.0022 * s }));
  for (const k of ['L', 'R']) for (const fg of A.arm[k].fingers) digits.group(fg, 0.005 * s);
  for (const k of ['L', 'R']) { const l = A.leg[k]; skin.group([...l.thigh, ...l.knee, ...l.shin], 0.035 * s).group(l.foot, 0.02 * s); }
  for (const c of A.carve) skin.carve(c.p, c.k * s);
  M.add(new Layer('eye', { priority: 1 })).group(A.eyes, 0.002 * s);
  addTop(M, spec, A); addBottom(M, spec, A); addShoes(M, spec, A); addHair(M, spec, A); addBeard(M, spec, A); addHat(M, spec, A); addGloves(M, spec, A);

  const sk = { prims: A.skinPrims, nBones: BONES.length }, acc = {}, y0 = 1.5 * s;
  // body at ~1cm, head at ~5mm (faces need it), thin accessories finer still
  const q = spec.res || 1; // coarser sculpt for background people
  // the hands get their own finer pass (fingers are ~18 mm thick): the body box stops just above the wrists (only the
  // forearms reach that far out in the A-pose) and the hand boxes overlap it by 2 cm, so the open mesh edges hide inside
  const handTop = (spec.top?.fit === 'relaxed' ? 1.33 : 1.16) * s;
  const xs = (A.sh + Math.sin(ARM_ANGLE) * 0.47) * s, hh = 0.0042 * s * Math.min(q, 1.5), yh = y0 + 0.025 * s, ov = 0.02 * s;
  // inside each overlap band a pass sinks 1.5 mm toward its own open edge, so the neighbouring pass covers that edge and
  // no seam line shows where the two meshes meet (wrists, neck)
  const sink = (m, f) => { const p = m.pos, n = m.nor; for (let i = 0; i < p.length; i += 3) { const d = 0.0015 * s * f(p[i], p[i + 1], p[i + 2]); if (d > 0) { p[i] -= n[i] * d; p[i + 1] -= n[i + 1] * d; p[i + 2] -= n[i + 2] * d; } } return m; };
  // the face and the ears get passes of their own at ~2 mm (eyelids, lip borders, nostrils and the rims of the ears are
  // finer than the head voxels): the head pass drops its triangles deeper than the overlap band inside those boxes and
  // sinks toward the holes, each fine pass sinks toward its own box edges, so the surfaces hand over inside the band
  // like the hand and neck seams
  const fine = [[[-0.06 * s, 1.534 * s, 0.028 * s], [0.06 * s, 1.694 * s, 0.135 * s]], ...A.earBoxes], fov = 0.008 * s;
  const inBox = (b, x, y, z) => Math.min(x - b[0][0], b[1][0] - x, y - b[0][1], b[1][1] - y, z - b[0][2], b[1][2] - z);
  const inAny = (x, y, z) => { let m = -1e9; for (const b of fine) m = Math.max(m, inBox(b, x, y, z)); return m; };
  const cut = (m, keep) => { const t = m.tris, o = []; for (let i = 0; i < t.length; i += 3) { if (keep(t[i]) || keep(t[i + 1]) || keep(t[i + 2])) o.push(t[i], t[i + 1], t[i + 2]); } m.tris = o; return m; };
  splitByRegion(sink(meshModel(M, [-xs, -0.03 * s, -0.28 * s], [xs, yh, 0.3 * s], 0.0115 * s * q, sk), (x, y) => Math.max(sstep(xs - 0.45 * ov, xs, Math.abs(x)), sstep(yh - 0.45 * ov, yh, y))), M.layers, acc);
  splitByRegion(sink(meshModel(M, [xs - ov, 0.6 * s, -0.15 * s], [0.56 * s, handTop, 0.15 * s], hh, sk), x => sstep(xs - 0.55 * ov, xs - ov, x)), M.layers, acc);
  splitByRegion(sink(meshModel(M, [-0.56 * s, 0.6 * s, -0.15 * s], [-xs + ov, handTop, 0.15 * s], hh, sk), x => sstep(xs - 0.55 * ov, xs - ov, -x)), M.layers, acc);
  { const hm = meshModel(M, [-0.2 * s, y0, -0.25 * s], [0.2 * s, 1.9 * s, 0.26 * s], (q <= 1 ? 0.0045 : 0.0055) * s * Math.min(q, 1.6), sk), hp = hm.pos;
    cut(hm, v => inAny(hp[v * 3], hp[v * 3 + 1], hp[v * 3 + 2]) < fov);
    splitByRegion(sink(hm, (x, y, z) => Math.max(sstep(y0 + 0.55 * 0.025 * s, y0, y), sstep(0.45 * fov, fov, inAny(x, y, z)))), M.layers, acc); }
  for (const b of fine) splitByRegion(sink(meshModel(M, b[0], b[1], 0.0022 * s * Math.min(q, 1.6), sk), (x, y, z) => sstep(0.55 * fov, 0, inBox(b, x, y, z))), M.layers, acc);
  for (const a of accessories(spec, A)) splitByRegion(meshModel(a.M, a.min, a.max, a.h, sk), a.M.layers, acc);
  if (spec.hair?.kind === 'twists') hairTwists(acc, A);
  if (spec.shoes?.laced) lacedSneakers(acc, M, A);
  return { regions: finalize(acc), joints: joints(spec) };
}

// ------------------------------------------------------------------ a sitting dog (static), faces +z
// a marking painted on another layer's surface: where mask(x, y, z) < 0 this layer reports that layer's distance, so the
// geometry is unchanged and only the material changes there
class Paint extends Layer {
  constructor(region, base, mask, priority) { super(region, { priority }); this.base = base; this.mask = mask; }
  lb(x, y, z) { return this.base.lb(x, y, z); }
  d(x, y, z) { return this.mask(x, y, z) < 0 ? this.base.d(x, y, z) : 1e9; }
}

// a rottweiler's mahogany points in the dog's model space (metres, nose toward +z): negative inside a marking. The
// mesh uses it to split the coat materials and makeDog to feather the colours across the edges
// one forechest mark: a rounded shield, broad at the top and tapering to a point
const chestMark = (cx, y, z) => { const ty = Math.max(0, (y - 0.366) / 0.064);
  return Math.max(Math.abs(cx) - 0.0195 * Math.sqrt(ty) * (1 - 0.3 * ty * ty), y - 0.43 + 28 * cx * cx, 0.366 - y, 0.1 - z); };
export function dogMarks(x, y, z) {
  const ax = Math.abs(x);
  return Math.min(
    Math.max(y - 0.652 - Math.max(0, 0.235 - z) * 0.4, 0.212 - z),                       // muzzle sides, lips, chin
    Math.max(y - 0.612, 0.575 - y, 0.17 - z, ax - 0.04),                                // under the jaw
    Math.hypot(ax - 0.057, (y - 0.648) * 1.1, (z - 0.172) * 0.8) - 0.023,               // cheeks
    Math.hypot(ax - 0.036, (y - 0.711) * 1.2, (z - 0.2) * 0.8) - 0.0095,                // pips over the eyes
    chestMark(ax - 0.034, y, z),                                                        // the two marks on the forechest
    Math.max(y - 0.1 - 0.05 * sstep(0.11, 0.085, z), 0.06 - z),                         // front feet, pasterns, a trace up the back of the forearm
    Math.max(y - 0.05, 0.055 - ax),                                                     // hind feet and hocks
  );
}

// the seated rottweiler as an SDF model (also handy for probing its surface)
export function dogModel() {
  // deep chest, straight front legs, the haunches folded with the hind feet forward under the knees, a broad head
  // with a clear stop, a deep square muzzle with hanging flews, high-set triangular ears falling forward against the
  // cheeks; the tail is docked (makeDog adds the stub)
  const { C, E, S, B, T } = kit(1);
  const M = new SdfModel();
  const fur = M.add(new Layer('fur', { blend: 0.016 }));
  fur.group([E([0, 0.35, -0.035], [0.105, 0.185, 0.11], [0.6, 0, 0]), E([0, 0.378, 0.102], [0.08, 0.087, 0.052]), E([0, 0.478, 0.035], [0.088, 0.075, 0.08]),
    E([0, 0.225, -0.07], [0.088, 0.075, 0.1], [0.6, 0, 0]), E([0, 0.15, -0.175], [0.105, 0.11, 0.1])], 0.05);      // ribs, forechest, withers, belly, rump
  fur.group([C([0, 0.44, 0.05], [0, 0.63, 0.112], 0.09, 0.07), E([0, 0.565, 0.05], [0.07, 0.062, 0.052])], 0.04);   // a thick neck and its crest
  fur.group([E([0, 0.688, 0.125], [0.074, 0.058, 0.078]), E([0, 0.712, 0.072], [0.042, 0.03, 0.04]),                   // a broad, flat-topped skull, occiput
    ...[1, -1].map(sg => E([sg * 0.052, 0.655, 0.152], [0.04, 0.045, 0.05])), E([0, 0.706, 0.18], [0.056, 0.025, 0.031]),  // cheeks, brow
    B([0, 0.645, 0.255], [0.035, 0.034, 0.055], 0.026), C([0, 0.675, 0.21], [0, 0.668, 0.296], 0.02),                  // muzzle, its straight top line
    ...[1, -1].map(sg => E([sg * 0.024, 0.62, 0.268], [0.022, 0.02, 0.04])), E([0, 0.604, 0.24], [0.024, 0.016, 0.038]),  // flews, chin
    E([0, 0.618, 0.14], [0.05, 0.045, 0.06])], 0.02);                                                                 // throat
  const n3 = a => { const l = Math.hypot(a[0], a[1], a[2]); return a.map(c => c / l); };
  for (const sg of [1, -1]) {
    const Uv = n3([sg * 0.2, -0.86, 0.47]), V0 = [0, 0.47, 0.88], dp = Uv[0] * V0[0] + Uv[1] * V0[1] + Uv[2] * V0[2], Vv = n3(V0.map((c, i) => c - dp * Uv[i]));
    fur.group([new Plate([sg * 0.082, 0.695, 0.123], Uv, Vv, 0.041, 0.032, 0.0058, 0.0026), new Plate([sg * 0.089, 0.662, 0.14], Uv, Vv, 0.030, 0.018, 0.0055, 0.0026),
      E([sg * 0.068, 0.72, 0.118], [0.016, 0.01, 0.026])], 0.006);                                                  // ears: a fold set level with the top of the skull
    fur.group([E([sg * 0.072, 0.375, 0.08], [0.034, 0.1, 0.058], [0.3, 0, 0]), E([sg * 0.07, 0.3, 0.058], [0.032, 0.05, 0.04]), S([sg * 0.069, 0.262, 0.066], 0.026),
      E([sg * 0.066, 0.215, 0.1], [0.027, 0.05, 0.03]), C([sg * 0.066, 0.26, 0.094], [sg * 0.062, 0.1, 0.11], 0.029, 0.022), S([sg * 0.062, 0.09, 0.114], 0.023),
      C([sg * 0.062, 0.085, 0.115], [sg * 0.06, 0.04, 0.133], 0.021, 0.023),
      E([sg * 0.06, 0.026, 0.155], [0.03, 0.022, 0.034]), ...[-1.5, -0.5, 0.5, 1.5].map(k => S([sg * 0.06 + k * 0.0135, 0.019, 0.182 - Math.abs(k) * 0.006], 0.0118))], 0.014);   // front leg
    fur.group([E([sg * 0.088, 0.13, -0.085], [0.058, 0.088, 0.125], [0.39, 0, 0]), C([sg * 0.098, 0.085, 0.0], [sg * 0.094, 0.036, -0.165], 0.034, 0.022),
      C([sg * 0.094, 0.03, -0.17], [sg * 0.09, 0.022, -0.005], 0.022, 0.02), E([sg * 0.09, 0.022, 0.018], [0.029, 0.021, 0.034]),
      ...[-1.5, -0.5, 0.5, 1.5].map(k => S([sg * 0.09 + k * 0.013, 0.017, 0.042 - Math.abs(k) * 0.006], 0.0115))], 0.018);   // hind leg, folded
  }
  for (const sg of [1, -1]) fur.carve(E([sg * 0.038, 0.689, 0.199], [0.0135, 0.0092, 0.0105]), 0.004);   // almond eye openings
  for (const sg of [1, -1]) fur.carve(C([sg * 0.04, 0.614, 0.212], [sg * 0.018, 0.61, 0.286], 0.0022), 0.002);  // lip line
  M.add(new Paint('tan', fur, dogMarks, 3));
  const nose = M.add(new Layer('nose', { priority: 4 }));
  nose.group([E([0, 0.664, 0.314], [0.024, 0.0175, 0.015]), E([0, 0.651, 0.31], [0.014, 0.01, 0.011])], 0.006);
  for (const sg of [1, -1]) nose.carve(E([sg * 0.0092, 0.659, 0.328], [0.0055, 0.0042, 0.007], [0, 0, sg * 0.5]), 0.002);   // nostrils
  const lips = M.add(new Layer('dogLip', { priority: 4 }));
  for (const side of [-1, 1]) {
    let prev;
    for (let i = 0; i <= 16; i++) {
      const t = i / 16, z = .179 + .132 * t, y = .641 - .023 * Math.sin(t * Math.PI * .88);
      let inner = 0, outer = .115;
      for (let j = 0; j < 12; j++) {
        const x = (inner + outer) * .5;
        if (fur.d(side * x, y, z) < 0) inner = x;
        else outer = x;
      }
      const point = [side * (inner + .0005), y, z];
      if (prev) lips.group([C(prev, point, .0009 + .00055 * Math.sin(t * Math.PI))], .0005);
      prev = point;
    }
  }
  M.add(new Layer('eye', { priority: 4 })).group([1,-1].map(sg =>
    E([sg*.039,.689,.1938], [.011,.0075,.0085], [0,sg*.28,-sg*.16])), 0);
  M.add(new Layer('pupil', { priority: 5 })).group([1,-1].map(sg =>
    E([sg*.0395,.689,.2003], [.0043,.005,.0035])), 0);
  // the collar's ring and tag at the throat (the strap itself is a mesh of its own: collarStrap)
  M.add(new Layer('tag', { priority: 4 })).group([T([0, 0.4887, 0.158], 0.0068, 0.0019, [Math.PI / 2, 0, 0]), B([0, 0.467, 0.1535], [0.012, 0.015, 0.0025], 0.002, [0.12, 0, 0])], 0.002);
  return M;
}

// the collar: a flat strap laid around the coat, square to the neck. It is a mesh of its own rather than part of the
// field, so its edges stay crisp where it sits on the fur; its radius at each angle is the coat's furthest point across
// the strap's width, so the fur never pokes through
function collarStrap(fur, acc) {
  const ca = Math.cos(0.32), sa = Math.sin(0.32), c = [0, 0.53, 0.085], N = 120, h = 0.0125, th = 0.0028, rc = 0.0014;
  const at = (q, a, r) => [c[0] + r * Math.sin(q), c[1] + a * ca - r * Math.cos(q) * sa, c[2] + a * sa + r * Math.cos(q) * ca];
  const surf = (q, a) => {
    let r = 0.13; while (r > 0.03 && fur.d(...at(q, a, r)) > 0) r -= 0.003;
    let lo = r, hi = r + 0.003; for (let i = 0; i < 12; i++) { const m = (lo + hi) / 2; if (fur.d(...at(q, a, m)) > 0) hi = m; else lo = m; }
    return (lo + hi) / 2;
  };
  // cross-section: [radial offset from the outer face (or 'in' = down into the fur), axial position]
  const prof = [['in', -h]];
  for (let k = 0; k <= 3; k++) { const f = -Math.PI / 2 + k * Math.PI / 6; prof.push([-rc + rc * Math.cos(f), -h + rc + rc * Math.sin(f)]); }
  for (let k = 0; k <= 3; k++) { const f = k * Math.PI / 6; prof.push([-rc + rc * Math.cos(f), h - rc + rc * Math.sin(f)]); }
  prof.push(['in', h]);
  const pos = [], uv = [], idx = [], P = prof.length;
  for (let i = 0; i <= N; i++) {
    const q = (i % N) / N * Math.PI * 2; let mx = 0, mn = 1;
    for (const a of [-h, -h / 2, 0, h / 2, h]) { const r = surf(q, a); mx = Math.max(mx, r); mn = Math.min(mn, r); }
    const Ro = mx + 0.0006 + th;
    for (const [o, a] of prof) { pos.push(...at(q, a, o === 'in' ? mn - 0.003 : Ro + o)); uv.push(i / N * 3, a * 20); }
  }
  for (let i = 0; i < N; i++) for (let j = 0; j < P - 1; j++) { const a = i * P + j, b = a + P; idx.push(a, a + 1, b + 1, a, b + 1, b); }
  // vertex normals from the faces; wind them outward (test one face on the outer surface against the radial direction)
  const nor = new Array(pos.length).fill(0), V = k => [pos[k * 3], pos[k * 3 + 1], pos[k * 3 + 2]];
  const face = t => { const A = V(idx[t]), B = V(idx[t + 1]), C = V(idx[t + 2]), u = B.map((v, i) => v - A[i]), w = C.map((v, i) => v - A[i]); return [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]]; };
  { const t0 = 4 * 6, n = face(t0), A = V(idx[t0]); if (n[0] * A[0] + n[1] * (A[1] - c[1]) + n[2] * (A[2] - c[2]) < 0) for (let t = 0; t < idx.length; t += 3) [idx[t + 1], idx[t + 2]] = [idx[t + 2], idx[t + 1]]; }
  for (let t = 0; t < idx.length; t += 3) { const n = face(t); for (let k = 0; k < 3; k++) for (let e = 0; e < 3; e++) nor[idx[t + k] * 3 + e] += n[e]; }
  for (let k = 0; k < nor.length; k += 3) { const l = Math.hypot(nor[k], nor[k + 1], nor[k + 2]) || 1; nor[k] /= l; nor[k + 1] /= l; nor[k + 2] /= l; }
  acc.collar = { pos, nor, uv, si: [], sw: [], idx };
}

export function buildDog() {
  const M = dogModel();
  // body at 5 mm; the head and the collar's ring and tag at 2.5 mm, handing over inside an overlap band like the people's face pass
  const acc = {}, sink = (m, f) => { const p = m.pos, nn = m.nor; for (let i = 0; i < p.length; i += 3) { const d = 0.0015 * f(p[i], p[i + 1], p[i + 2]); if (d > 0) { p[i] -= nn[i] * d; p[i + 1] -= nn[i + 1] * d; p[i + 2] -= nn[i + 2] * d; } } return m; };
  const fine = [[[-0.125, 0.58, 0.05], [0.125, 0.77, 0.345]], [[-0.045, 0.44, 0.112], [0.045, 0.535, 0.2]]], fov = 0.008;
  const inB = (b, x, y, z) => Math.min(x - b[0][0], b[1][0] - x, y - b[0][1], b[1][1] - y, z - b[0][2], b[1][2] - z);
  const inAny = (x, y, z) => Math.max(...fine.map(b => inB(b, x, y, z)));
  const bm = meshModel(M, [-0.2, -0.01, -0.3], [0.2, 0.78, 0.35], 0.005), bp = bm.pos, keep = [];
  for (let i = 0; i < bm.tris.length; i += 3) { const k = [0, 1, 2].some(j => { const q = bm.tris[i + j] * 3; return inAny(bp[q], bp[q + 1], bp[q + 2]) < fov; }); if (k) keep.push(bm.tris[i], bm.tris[i + 1], bm.tris[i + 2]); }
  bm.tris = keep;
  splitByRegion(sink(bm, (x, y, z) => sstep(0.45 * fov, fov, inAny(x, y, z))), M.layers, acc);
  for (const b of fine) splitByRegion(sink(meshModel(M, b[0], b[1], 0.0025), (x, y, z) => sstep(0.55 * fov, 0, inB(b, x, y, z))), M.layers, acc);
  collarStrap(M.layers.find(L => L.region === 'fur'), acc);
  return { regions: finalize(acc) };
}
