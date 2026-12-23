/** Shared skeleton, clip sampling, forward kinematics and IK on flat typed arrays (no Object3D bones). */
export const N = 80;
export interface SkelRest { t: Float32Array; q: Float32Array; /** world rest */ wq: Float32Array; wp: Float32Array }
export interface Clip { name: string; g: 'm' | 'f'; fps: number; n: number; dur: number; root: Float32Array; q: Int16Array; t: Int8Array }
export class Pose { q = new Float32Array(N * 4); t = new Float32Array(N * 3); copy(p: Pose) { this.q.set(p.q); this.t.set(p.t); return this; } }
export class World { q = new Float32Array(N * 4); p = new Float32Array(N * 3); }

export class Rig {
  names: string[]; parents: Int16Array; idx: Record<string, number> = {}; skel: Record<'m' | 'f', SkelRest>; clips: Record<string, Clip> = {};
  qt: number[]; tt: number[]; tq: Float32Array;
  constructor(j: any, bin: ArrayBuffer) {
    this.names = j.bones; this.parents = Int16Array.from(j.parents); this.names.forEach((n, i) => (this.idx[n] = i)); this.qt = j.qt; this.tt = j.tt;
    this.tq = Array.isArray(j.tq) ? Float32Array.from(j.tq) : new Float32Array(this.tt.length).fill(j.tq);
    const mk = (s: any): SkelRest => { const r = { t: Float32Array.from(s.t), q: Float32Array.from(s.q), wq: new Float32Array(N * 4), wp: new Float32Array(N * 3) }; const w = new World(); const p = new Pose(); p.q.set(r.q); p.t.set(r.t); this.fk(p, w); r.wq.set(w.q); r.wp.set(w.p); return r; };
    this.skel = { m: mk(j.skel.m), f: mk(j.skel.f) };
    const QN = this.qt.length, TN = this.tt.length;
    for (const k in j.clips) {
      const c = j.clips[k]; let o = c.o; const root = new Float32Array(bin, o, c.n * 3); o += c.n * 12; const q = new Int16Array(bin, o, c.n * QN * 4); o += c.n * QN * 8; const t = new Int8Array(bin, o, c.n * TN * 3);
      this.clips[k] = { name: k, g: c.g, fps: c.fps, n: c.n, dur: (c.n - 1) / c.fps, root, q, t };
    }
  }
  /** Sample a clip at time t (seconds) into out. Loops when loop=true, otherwise clamps. */
  sample(c: Clip, time: number, out: Pose, g: 'm' | 'f', loop = false) {
    const s = this.skel[g]; out.q.set(s.q); out.t.set(s.t);
    let f = time * c.fps; const last = c.n - 1;
    if (loop) { f = f % last; if (f < 0) f += last; } else f = f < 0 ? 0 : f > last ? last : f;
    const i0 = Math.min(last, Math.floor(f)), i1 = Math.min(last, i0 + 1), a = f - i0, b = 1 - a, QN = this.qt.length, TN = this.tt.length, Q = c.q, T = c.t, q = out.q;
    let o0 = i0 * QN * 4, o1 = i1 * QN * 4;
    for (let k = 0; k < QN; k++, o0 += 4, o1 += 4) {
      const x = Q[o0] * b + Q[o1] * a, y = Q[o0 + 1] * b + Q[o1 + 1] * a, z = Q[o0 + 2] * b + Q[o1 + 2] * a, w = Q[o0 + 3] * b + Q[o1 + 3] * a;
      const l = 1 / Math.sqrt(x * x + y * y + z * z + w * w), j = this.qt[k] * 4; q[j] = x * l; q[j + 1] = y * l; q[j + 2] = z * l; q[j + 3] = w * l;
    }
    o0 = i0 * TN * 3; o1 = i1 * TN * 3;
    for (let k = 0; k < TN; k++, o0 += 3, o1 += 3) { const j = this.tt[k] * 3, m = this.tq[k]; out.t[j] += (T[o0] * b + T[o1] * a) * m; out.t[j + 1] += (T[o0 + 1] * b + T[o1 + 1] * a) * m; out.t[j + 2] += (T[o0 + 2] * b + T[o1 + 2] * a) * m; }
    const r0 = i0 * 3, r1 = i1 * 3; out.t[0] = c.root[r0] * b + c.root[r1] * a; out.t[1] = c.root[r0 + 1] * b + c.root[r1 + 1] * a; out.t[2] = c.root[r0 + 2] * b + c.root[r1 + 2] * a;
    // female clip on male body (or the reverse): keep the hips at the right height for the target legs
    if (c.g !== g) { const k = s.wp[1] / this.skel[c.g].wp[1]; out.t[0] *= k; out.t[1] *= k; out.t[2] *= k; }
  }
  /** a = lerp(a, b, w * mask) */
  blend(a: Pose, b: Pose, w: number, mask?: Float32Array) {
    if (w <= 0) return; const A = a.q, B = b.q, X = a.t, Y = b.t;
    for (let i = 0; i < N; i++) {
      const u = mask ? w * mask[i] : w; if (u <= 0) continue; const o = i * 4, v = 1 - u;
      const s = A[o] * B[o] + A[o + 1] * B[o + 1] + A[o + 2] * B[o + 2] + A[o + 3] * B[o + 3] < 0 ? -u : u;
      const x = A[o] * v + B[o] * s, y = A[o + 1] * v + B[o + 1] * s, z = A[o + 2] * v + B[o + 2] * s, k = A[o + 3] * v + B[o + 3] * s, l = 1 / Math.sqrt(x * x + y * y + z * z + k * k);
      A[o] = x * l; A[o + 1] = y * l; A[o + 2] = z * l; A[o + 3] = k * l; const p = i * 3; X[p] = X[p] * v + Y[p] * u; X[p + 1] = X[p + 1] * v + Y[p + 1] * u; X[p + 2] = X[p + 2] * v + Y[p + 2] * u;
    }
  }
  fk(p: Pose, w: World, from = 0) {
    const P = this.parents, q = p.q, t = p.t, Q = w.q, X = w.p;
    for (let i = from; i < N; i++) {
      const o = i * 4, e = i * 3, pa = P[i];
      if (pa < 0) { Q[o] = q[o]; Q[o + 1] = q[o + 1]; Q[o + 2] = q[o + 2]; Q[o + 3] = q[o + 3]; X[e] = t[e]; X[e + 1] = t[e + 1]; X[e + 2] = t[e + 2]; continue; }
      const a = pa * 4, b = pa * 3, ax = Q[a], ay = Q[a + 1], az = Q[a + 2], aw = Q[a + 3], x = q[o], y = q[o + 1], z = q[o + 2], k = q[o + 3];
      Q[o] = aw * x + ax * k + ay * z - az * y; Q[o + 1] = aw * y - ax * z + ay * k + az * x; Q[o + 2] = aw * z + ax * y - ay * x + az * k; Q[o + 3] = aw * k - ax * x - ay * y - az * z;
      const vx = t[e], vy = t[e + 1], vz = t[e + 2], cx = 2 * (ay * vz - az * vy), cy = 2 * (az * vx - ax * vz), cz = 2 * (ax * vy - ay * vx);
      X[e] = X[b] + vx + aw * cx + ay * cz - az * cy; X[e + 1] = X[b + 1] + vy + aw * cy + az * cx - ax * cz; X[e + 2] = X[b + 2] + vz + aw * cz + ax * cy - ay * cx;
    }
  }
  /** Set local rotation of bone i from its world rotation in w (parent world must be current). */
  localFromWorld(p: Pose, w: World, i: number) {
    const pa = this.parents[i], o = i * 4; if (pa < 0) { for (let k = 0; k < 4; k++) p.q[o + k] = w.q[o + k]; return; }
    const a = pa * 4; qmulTo(-w.q[a], -w.q[a + 1], -w.q[a + 2], w.q[a + 3], w.q[o], w.q[o + 1], w.q[o + 2], w.q[o + 3], p.q, o);
  }
  /** Skinning matrices = world * inverse(rest world), written column-major into out. */
  skinMatrices(w: World, g: 'm' | 'f', out: Float32Array) {
    const s = this.skel[g], Q = w.q, X = w.p, RQ = s.wq, RP = s.wp;
    for (let i = 0; i < N; i++) {
      const o = i * 4, e = i * 3, ax = Q[o], ay = Q[o + 1], az = Q[o + 2], aw = Q[o + 3], bx = -RQ[o], by = -RQ[o + 1], bz = -RQ[o + 2], bw = RQ[o + 3];
      const x = aw * bx + ax * bw + ay * bz - az * by, y = aw * by - ax * bz + ay * bw + az * bx, z = aw * bz + ax * by - ay * bx + az * bw, k = aw * bw - ax * bx - ay * by - az * bz;
      const x2 = x + x, y2 = y + y, z2 = z + z, xx = x * x2, xy = x * y2, xz = x * z2, yy = y * y2, yz = y * z2, zz = z * z2, wx = k * x2, wy = k * y2, wz = k * z2, m = i * 16;
      const m0 = 1 - yy - zz, m1 = xy + wz, m2 = xz - wy, m4 = xy - wz, m5 = 1 - xx - zz, m6 = yz + wx, m8 = xz + wy, m9 = yz - wx, m10 = 1 - xx - yy, px = RP[e], py = RP[e + 1], pz = RP[e + 2];
      out[m] = m0; out[m + 1] = m1; out[m + 2] = m2; out[m + 3] = 0; out[m + 4] = m4; out[m + 5] = m5; out[m + 6] = m6; out[m + 7] = 0; out[m + 8] = m8; out[m + 9] = m9; out[m + 10] = m10; out[m + 11] = 0;
      out[m + 12] = X[e] - (m0 * px + m4 * py + m8 * pz); out[m + 13] = X[e + 1] - (m1 * px + m5 * py + m9 * pz); out[m + 14] = X[e + 2] - (m2 * px + m6 * py + m10 * pz); out[m + 15] = 1;
    }
  }
  mask(pred: (n: string) => number): Float32Array { return Float32Array.from(this.names, (n) => pred(n)); }
}
export function qmulTo(ax: number, ay: number, az: number, aw: number, bx: number, by: number, bz: number, bw: number, out: Float32Array | number[], o: number) {
  out[o] = aw * bx + ax * bw + ay * bz - az * by; out[o + 1] = aw * by - ax * bz + ay * bw + az * bx; out[o + 2] = aw * bz + ax * by - ay * bx + az * bw; out[o + 3] = aw * bw - ax * bx - ay * by - az * bz;
}
