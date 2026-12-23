/** IK and aiming on the flat pose arrays of rig.ts. All positions/rotations are in person-local space (feet at origin, +Z forward). */
import { N, Pose, Rig, World, qmulTo } from './rig';
const _q = new Float32Array(4), _r = new Float32Array(4);
export class Solver {
  desc: Int16Array[] = [];
  constructor(public rig: Rig) {
    for (let i = 0; i < N; i++) { const s = new Set<number>([i]); for (let k = i + 1; k < N; k++) if (s.has(rig.parents[k])) s.add(k); this.desc.push(Int16Array.from(s)); }
  }
  /** FK of bone i and all its descendants */
  fkSub(p: Pose, w: World, i: number) {
    const D = this.desc[i], P = this.rig.parents, q = p.q, t = p.t, Q = w.q, X = w.p;
    for (let n = 0; n < D.length; n++) {
      const b = D[n], o = b * 4, e = b * 3, pa = P[b]; if (pa < 0) { this.rig.fk(p, w); return; }
      const a = pa * 4, c = pa * 3, ax = Q[a], ay = Q[a + 1], az = Q[a + 2], aw = Q[a + 3], x = q[o], y = q[o + 1], z = q[o + 2], k = q[o + 3];
      Q[o] = aw * x + ax * k + ay * z - az * y; Q[o + 1] = aw * y - ax * z + ay * k + az * x; Q[o + 2] = aw * z + ax * y - ay * x + az * k; Q[o + 3] = aw * k - ax * x - ay * y - az * z;
      const vx = t[e], vy = t[e + 1], vz = t[e + 2], cx = 2 * (ay * vz - az * vy), cy = 2 * (az * vx - ax * vz), cz = 2 * (ax * vy - ay * vx);
      X[e] = X[c] + vx + aw * cx + ay * cz - az * cy; X[e + 1] = X[c + 1] + vy + aw * cy + az * cx - ax * cz; X[e + 2] = X[c + 2] + vz + aw * cz + ax * cy - ay * cx;
    }
  }
  /** Two-bone IK. Hinge bends toward -Y of the upper bone (true for Biped elbows and knees). pole = direction the middle joint should point to. */
  twoBone(p: Pose, w: World, a: number, b: number, c: number, tx: number, ty: number, tz: number, px: number, py: number, pz: number, weight: number, soft = 0.985) {
    if (weight <= 0) return; const X = w.p, sx = X[a * 3], sy = X[a * 3 + 1], sz = X[a * 3 + 2];
    const la = Math.hypot(p.t[b * 3], p.t[b * 3 + 1], p.t[b * 3 + 2]), lb = Math.hypot(p.t[c * 3], p.t[c * 3 + 1], p.t[c * 3 + 2]);
    let dx = tx - sx, dy = ty - sy, dz = tz - sz, d = Math.hypot(dx, dy, dz) || 1e-6; dx /= d; dy /= d; dz /= d;
    const mx = (la + lb) * soft; if (d > mx) d = mx; const mn = Math.abs(la - lb) + 0.02; if (d < mn) d = mn;
    const k = px * dx + py * dy + pz * dz; let ex = px - dx * k, ey = py - dy * k, ez = pz - dz * k; const el = Math.hypot(ex, ey, ez) || 1e-6; ex /= el; ey /= el; ez /= el;
    const cA = (la * la + d * d - lb * lb) / (2 * la * d), sA = Math.sqrt(Math.max(0, 1 - cA * cA));
    const xx = dx * cA + ex * sA, xy = dy * cA + ey * sA, xz = dz * cA + ez * sA; // upper bone X axis
    let fx = (dx * d - xx * la) / lb, fy = (dy * d - xy * la) / lb, fz = (dz * d - xz * la) / lb; // lower bone direction
    const cT = Math.max(-1, Math.min(1, xx * fx + xy * fy + xz * fz)), sT = Math.sqrt(Math.max(1e-8, 1 - cT * cT));
    const yx = (cT * xx - fx) / sT, yy = (cT * xy - fy) / sT, yz = (cT * xz - fz) / sT; const zx = xy * yz - xz * yy, zy = xz * yx - xx * yz, zz = xx * yy - xy * yx;
    basisQuat(xx, xy, xz, yx, yy, yz, zx, zy, zz, _q);
    const pa = this.rig.parents[a] * 4, Q = w.q; qmulTo(-Q[pa], -Q[pa + 1], -Q[pa + 2], Q[pa + 3], _q[0], _q[1], _q[2], _q[3], _r, 0);
    nlerpInto(p.q, a * 4, _r[0], _r[1], _r[2], _r[3], weight); const th = -Math.acos(cT) * 0.5; nlerpInto(p.q, b * 4, 0, 0, Math.sin(th), Math.cos(th), weight);
    this.fkSub(p, w, a);
  }
  /** Set the world rotation of bone i (weighted). */
  setWorldRot(p: Pose, w: World, i: number, x: number, y: number, z: number, k: number, weight: number) {
    if (weight <= 0) return; const pa = this.rig.parents[i] * 4, Q = w.q; qmulTo(-Q[pa], -Q[pa + 1], -Q[pa + 2], Q[pa + 3], x, y, z, k, _r, 0); nlerpInto(p.q, i * 4, _r[0], _r[1], _r[2], _r[3], weight); this.fkSub(p, w, i);
  }
  /** Move part of the wrist twist (rotation about the bone axis) into the forearm so sleeves and skin do not candy-wrap. */
  spreadTwist(p: Pose, w: World, fore: number, hand: number, rest: number, frac: number) {
    const o = hand * 4, x = p.q[o], k = p.q[o + 3]; let tw = 2 * Math.atan2(x, k) - rest; tw = Math.atan2(Math.sin(tw), Math.cos(tw)) * frac; if (Math.abs(tw) < 1e-3) return;
    const s = Math.sin(tw / 2), c = Math.cos(tw / 2), f = fore * 4; qmulTo(p.q[f], p.q[f + 1], p.q[f + 2], p.q[f + 3], s, 0, 0, c, p.q, f); qmulTo(-s, 0, 0, c, p.q[o], p.q[o + 1], p.q[o + 2], p.q[o + 3], p.q, o); this.fkSub(p, w, fore);
  }
}
export function basisQuat(xx: number, xy: number, xz: number, yx: number, yy: number, yz: number, zx: number, zy: number, zz: number, o: Float32Array | number[]) {
  const t = xx + yy + zz; let s: number, x: number, y: number, z: number, w: number;
  if (t > 0) { s = 0.5 / Math.sqrt(t + 1); w = 0.25 / s; x = (yz - zy) * s; y = (zx - xz) * s; z = (xy - yx) * s; }
  else if (xx > yy && xx > zz) { s = 2 * Math.sqrt(1 + xx - yy - zz); w = (yz - zy) / s; x = 0.25 * s; y = (yx + xy) / s; z = (zx + xz) / s; }
  else if (yy > zz) { s = 2 * Math.sqrt(1 + yy - xx - zz); w = (zx - xz) / s; x = (yx + xy) / s; y = 0.25 * s; z = (zy + yz) / s; }
  else { s = 2 * Math.sqrt(1 + zz - xx - yy); w = (xy - yx) / s; x = (zx + xz) / s; y = (zy + yz) / s; z = 0.25 * s; }
  o[0] = x; o[1] = y; o[2] = z; o[3] = w;
}
export function nlerpInto(q: Float32Array, o: number, x: number, y: number, z: number, w: number, u: number) {
  const v = 1 - u, s = q[o] * x + q[o + 1] * y + q[o + 2] * z + q[o + 3] * w < 0 ? -u : u; const a = q[o] * v + x * s, b = q[o + 1] * v + y * s, c = q[o + 2] * v + z * s, d = q[o + 3] * v + w * s, l = 1 / (Math.sqrt(a * a + b * b + c * c + d * d) || 1);
  q[o] = a * l; q[o + 1] = b * l; q[o + 2] = c * l; q[o + 3] = d * l;
}
export function rotVec(q: ArrayLike<number>, o: number, x: number, y: number, z: number, out: Float32Array | number[]) {
  const ax = q[o], ay = q[o + 1], az = q[o + 2], aw = q[o + 3], cx = 2 * (ay * z - az * y), cy = 2 * (az * x - ax * z), cz = 2 * (ax * y - ay * x); out[0] = x + aw * cx + ay * cz - az * cy; out[1] = y + aw * cy + az * cx - ax * cz; out[2] = z + aw * cz + ax * cy - ay * cx;
}
