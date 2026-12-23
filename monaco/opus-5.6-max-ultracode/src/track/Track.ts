import type { Assets } from '../core/assets.ts';

export interface TrackFrame { x: number; z: number; tx: number; tz: number; nx: number; nz: number; k: number }
export interface KerbDef { s0: number; s1: number; side: 1 | -1; width: number; height: number; type: string }
const C = { x: 0, y: 1, z: 2, nx: 3, nz: 4, k: 5, wl: 6, wr: 7, cam: 8, bl: 9, br: 10, rn: 11, rk: 12 } as const;
export type Col = keyof typeof C;

/**
 * Circuit geometry shared by physics and visuals. s = metres along the centreline from the finish line, n = metres sideways (+ = left).
 * wl / wr: distance from the centreline to the left / right road edge; bl / br: distance to the barrier face.
 * The road surface used by the simulation is exactly y(s, n) here (kerbs and millimetre bumps come on top).
 */
export class Track {
  n = 0; ds = 1; L = 1; d!: Float32Array; meta: any; kerbs: KerbDef[] = []; tunnel: [number, number] = [0, 0]; private dy!: Float32Array; private dc!: Float32Array;
  async load(a: Assets) {
    const [bin, meta] = await Promise.all([a.bin('assets/track/track.bin'), a.json('assets/track/track.json')]); this.d = new Float32Array(bin); this.meta = meta; this.n = this.d.length / 13; this.ds = meta.ds; this.L = this.n * this.ds; this.kerbs = meta.kerbs; this.tunnel = meta.tunnel;
    const n = this.n, d = this.d; this.dy = new Float32Array(n); this.dc = new Float32Array(n); for (let i = 0; i < n; i++) { const p = ((i - 1 + n) % n) * 13, q = ((i + 1) % n) * 13; this.dy[i] = (d[q + 1] - d[p + 1]) * .5; this.dc[i] = (d[q + 8] - d[p + 8]) * .5; } return this;
  }
  wrap(s: number) { s %= this.L; return s < 0 ? s + this.L : s; }
  /** signed shortest distance a - b along the lap */ delta(a: number, b: number) { const d = a - b; return d - this.L * Math.round(d / this.L); }
  /** interpolated column value */ at(c: Col, s: number) { const q = this.wrap(s) / this.ds, i = Math.floor(q) % this.n, j = (i + 1) % this.n, f = q - Math.floor(q), o = C[c], d = this.d; return d[i * 13 + o] + (d[j * 13 + o] - d[i * 13 + o]) * f; }
  frame(s: number, r: TrackFrame = {} as TrackFrame): TrackFrame {
    const q = this.wrap(s) / this.ds, i = (Math.floor(q) % this.n) * 13, j = ((Math.floor(q) + 1) % this.n) * 13, f = q - Math.floor(q), d = this.d; r.x = d[i] + (d[j] - d[i]) * f; r.z = d[i + 2] + (d[j + 2] - d[i + 2]) * f;
    const a = d[i + 3] + (d[j + 3] - d[i + 3]) * f, b = d[i + 4] + (d[j + 4] - d[i + 4]) * f, l = 1 / Math.hypot(a, b); r.nx = a * l; r.nz = b * l; r.tx = -r.nz; r.tz = r.nx; r.k = d[i + 5] + (d[j + 5] - d[i + 5]) * f; return r;
  }
  /** road surface height */ y(s: number, n = 0) {
    const q = this.wrap(s) / this.ds, i = Math.floor(q) % this.n, j = (i + 1) % this.n, f = q - Math.floor(q), f2 = f * f, f3 = f2 * f, d = this.d, h0 = 2 * f3 - 3 * f2 + 1, h1 = f3 - 2 * f2 + f, h2 = -2 * f3 + 3 * f2, h3 = f3 - f2;
    return h0 * d[i * 13 + 1] + h1 * this.dy[i] + h2 * d[j * 13 + 1] + h3 * this.dy[j] + n * (h0 * d[i * 13 + 8] + h1 * this.dc[i] + h2 * d[j * 13 + 8] + h3 * this.dc[j]);
  }
  /** world position of a point beside the centreline, h metres above the road surface */
  pos<T extends { x: number; y: number; z: number }>(s: number, n: number, h: number, out: T): T { const f = this.frame(s, this.tmp); out.x = f.x + f.nx * n; out.z = f.z + f.nz * n; out.y = this.y(s, n) + h; return out; }
  private tmp = {} as TrackFrame;
  /** heading for an object whose +Z should point along the driving direction (rotation.y) */ yaw(s: number) { const f = this.frame(s, this.tmp); return Math.atan2(f.tx, f.tz); }
  /** nearest track coordinates of a world position */
  project(x: number, z: number, hint = -1): { s: number; n: number } {
    let s = hint; if (s < 0) { let b = 1e18; for (let i = 0; i < this.n; i += 3) { const dx = x - this.d[i * 13], dz = z - this.d[i * 13 + 2], q = dx * dx + dz * dz; if (q < b) { b = q; s = i * this.ds; } } }
    let n = 0; const f = {} as TrackFrame; for (let q = 0; q < 5; q++) { this.frame(s, f); const dx = x - f.x, dz = z - f.z; n = dx * f.nx + dz * f.nz; s = this.wrap(s + (dx * f.tx + dz * f.tz) / Math.max(.25, 1 - n * f.k)); } return { s, n };
  }
  inTunnel(s: number) { s = this.wrap(s); return s > this.tunnel[0] && s < this.tunnel[1]; }
}
