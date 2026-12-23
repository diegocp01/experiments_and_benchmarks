import * as THREE from 'three/webgpu';
import type { Track, TrackFrame } from '../track/Track.ts';
/** surface types understood by the shared trackside material (materials.ts) */
export const T = { PLAIN: 0, RAIL: 1, FILM: 2, AD: 3, CONCRETE: 4, TILE: 5, BRICK: 6, EMIT: 7, GLASS: 8, ASPHALT: 9, STONE: 10, LOUVRE: 11, CLOTH: 12, LINES: 13, LAMP: 14 } as const;
export const rng = (seed: number) => { let a = seed >>> 0; return () => { a = (a + 0x6d2b79f5) >>> 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };
export const hash = (a: number, b = 0) => { let h = Math.imul(a | 0, 0x9e3779b1) ^ Math.imul((b | 0) + 0x7f4a7c15, 0x85ebca6b); h ^= h >>> 15; h = Math.imul(h, 0x2c1b3c6d); h ^= h >>> 12; return (h >>> 0) / 4294967296; };
/** local frame: a along the track, h up, q sideways (outwards) */
export interface Fr { x: number; y: number; z: number; ax: number; az: number; qx: number; qz: number }

/** Growing vertex buffers for the shared material: position, normal, uv (metres or cell units) + second uv, colour + occlusion, material bytes. */
export class Geo {
  p = new Float32Array(3 * 4096); n = new Int16Array(4 * 4096); u = new Float32Array(4 * 4096); c = new Uint8Array(4 * 4096); m = new Uint8Array(4 * 4096); i = new Uint32Array(3 * 8192); nv = 0; ni = 0;
  private cc = [200, 200, 200, 255]; private mm = [140, 0, 0, 0];
  private grow(v: number, i: number) {
    if (this.nv + v > this.p.length / 3) { const N = Math.max(this.nv + v, (this.p.length / 3) * 2), g = (A: any, k: number) => { const B = new A.constructor(N * k); B.set(A.subarray(0, this.nv * k)); return B; }; this.p = g(this.p, 3); this.n = g(this.n, 4); this.u = g(this.u, 4); this.c = g(this.c, 4); this.m = g(this.m, 4); }
    if (this.ni + i > this.i.length) { const B = new Uint32Array(Math.max(this.ni + i, this.i.length * 2)); B.set(this.i.subarray(0, this.ni)); this.i = B; }
  }
  /** paint colour as sRGB hex plus baked occlusion 0..1 */
  col(hex: number | string, ao = 1) { const h = typeof hex === 'string' ? parseInt(hex.slice(1), 16) : hex; this.cc[0] = (h >> 16) & 255; this.cc[1] = (h >> 8) & 255; this.cc[2] = h & 255; this.cc[3] = ao * 255; return this; }
  ao(a: number) { this.cc[3] = a * 255; return this; }
  mat(type: number, rough = .55, metal = 0, param = 0) { this.mm[0] = rough * 255; this.mm[1] = metal * 255; this.mm[2] = type; this.mm[3] = param; return this; }
  vert(x: number, y: number, z: number, nx: number, ny: number, nz: number, u: number, v: number, u2 = 0, v2 = 0) {
    if (this.nv + 1 > this.p.length / 3) this.grow(1, 0); const k = this.nv++, a = k * 3, b = k * 4, c = this.cc, m = this.mm; this.p[a] = x; this.p[a + 1] = y; this.p[a + 2] = z; this.n[b] = nx * 32767; this.n[b + 1] = ny * 32767; this.n[b + 2] = nz * 32767; this.u[b] = u; this.u[b + 1] = v; this.u[b + 2] = u2; this.u[b + 3] = v2;
    this.c[b] = c[0]; this.c[b + 1] = c[1]; this.c[b + 2] = c[2]; this.c[b + 3] = c[3]; this.m[b] = m[0]; this.m[b + 1] = m[1]; this.m[b + 2] = m[2]; this.m[b + 3] = m[3]; return k;
  }
  tri(a: number, b: number, c: number) { if (this.ni + 3 > this.i.length) this.grow(0, 3); this.i[this.ni++] = a; this.i[this.ni++] = b; this.i[this.ni++] = c; }
  /** counter-clockwise quad seen from its front; uv runs u0..u1 along ab and v0..v1 along ad */
  quad(ax: number, ay: number, az: number, bx: number, by: number, bz: number, cx: number, cy: number, cz: number, dx: number, dy: number, dz: number, u0 = 0, v0 = 0, u1 = 1, v1 = 1) {
    const e1x = cx - ax, e1y = cy - ay, e1z = cz - az, e2x = dx - bx, e2y = dy - by, e2z = dz - bz; let nx = e1y * e2z - e1z * e2y, ny = e1z * e2x - e1x * e2z, nz = e1x * e2y - e1y * e2x; const l = 1 / (Math.hypot(nx, ny, nz) || 1); nx *= l; ny *= l; nz *= l;
    const a = this.vert(ax, ay, az, nx, ny, nz, u0, v0, u0, v0), b = this.vert(bx, by, bz, nx, ny, nz, u1, v0, u1, v0), c = this.vert(cx, cy, cz, nx, ny, nz, u1, v1, u1, v1), d = this.vert(dx, dy, dz, nx, ny, nz, u0, v1, u0, v1); this.tri(a, b, c); this.tri(a, c, d); return a;
  }
  /** quad in a local frame, corners as [a, h, q]; metre uvs unless given */
  fquad(f: Fr, A: number[], B: number[], C: number[], D: number[], u0?: number, v0 = 0, u1 = 1, v1 = 1) {
    const X = (p: number[]) => f.x + f.ax * p[0] + f.qx * p[2], Y = (p: number[]) => f.y + p[1], Z = (p: number[]) => f.z + f.az * p[0] + f.qz * p[2];
    if (u0 === undefined) { u0 = 0; u1 = Math.hypot(B[0] - A[0], B[1] - A[1], B[2] - A[2]); v1 = Math.hypot(D[0] - A[0], D[1] - A[1], D[2] - A[2]); }
    const flip = f.ax * f.qz - f.az * f.qx < 0; // keep outward faces when the frame is mirrored
    return flip ? this.quad(X(B), Y(B), Z(B), X(A), Y(A), Z(A), X(D), Y(D), Z(D), X(C), Y(C), Z(C), u1, v0, u0, v1) : this.quad(X(A), Y(A), Z(A), X(B), Y(B), Z(B), X(C), Y(C), Z(C), X(D), Y(D), Z(D), u0, v0, u1, v1);
  }
  /** artwork rectangle that reads correctly: in the a-h plane at depth q, dir -1 faces -q, +1 faces +q; u0..u1 runs left to right for the viewer */
  sign(f: Fr, a0: number, a1: number, h0: number, h1: number, q: number, dir: 1 | -1, u0 = 0, v0 = 0, u1 = 1, v1 = 1) {
    const rh = f.ax * f.qz - f.az * f.qx > 0; if (dir < 0) return this.fquad(f, [a1, h0, q], [a0, h0, q], [a0, h1, q], [a1, h1, q], rh ? u0 : u1, v0, rh ? u1 : u0, v1); return this.fquad(f, [a0, h0, q], [a1, h0, q], [a1, h1, q], [a0, h1, q], rh ? u0 : u1, v0, rh ? u1 : u0, v1);
  }
  /** the same in the q-h plane at position a, facing -a or +a */
  signA(f: Fr, q0: number, q1: number, h0: number, h1: number, a: number, dir: 1 | -1, u0 = 0, v0 = 0, u1 = 1, v1 = 1) {
    const rh = f.ax * f.qz - f.az * f.qx > 0; if (dir < 0) return this.fquad(f, [a, h0, q0], [a, h0, q1], [a, h1, q1], [a, h1, q0], rh ? u0 : u1, v0, rh ? u1 : u0, v1); return this.fquad(f, [a, h0, q1], [a, h0, q0], [a, h1, q0], [a, h1, q1], rh ? u0 : u1, v0, rh ? u1 : u0, v1);
  }
  /** axis aligned box in a frame; skip is a string of faces to leave out: a A (along -/+), h H (down/up), q Q (inner/outer) */
  box(f: Fr, a0: number, a1: number, h0: number, h1: number, q0: number, q1: number, skip = '') {
    const s = (k: string) => skip.indexOf(k) < 0;
    if (s('q')) this.fquad(f, [a1, h0, q0], [a0, h0, q0], [a0, h1, q0], [a1, h1, q0]); if (s('Q')) this.fquad(f, [a0, h0, q1], [a1, h0, q1], [a1, h1, q1], [a0, h1, q1]);
    if (s('a')) this.fquad(f, [a0, h0, q0], [a0, h0, q1], [a0, h1, q1], [a0, h1, q0]); if (s('A')) this.fquad(f, [a1, h0, q1], [a1, h0, q0], [a1, h1, q0], [a1, h1, q1]);
    if (s('H')) this.fquad(f, [a0, h1, q1], [a1, h1, q1], [a1, h1, q0], [a0, h1, q0]); if (s('h')) this.fquad(f, [a0, h0, q0], [a1, h0, q0], [a1, h0, q1], [a0, h0, q1]);
  }
  /** round bar between two points */
  tube(x0: number, y0: number, z0: number, x1: number, y1: number, z1: number, r: number, sides = 6, caps = false) {
    let dx = x1 - x0, dy = y1 - y0, dz = z1 - z0; const L = Math.hypot(dx, dy, dz) || 1; dx /= L; dy /= L; dz /= L; let ux = 0, uy = 1, uz = 0; if (Math.abs(dy) > .9) { ux = 1; uy = 0; } let ax = dy * uz - dz * uy, ay = dz * ux - dx * uz, az = dx * uy - dy * ux; const l = 1 / Math.hypot(ax, ay, az); ax *= l; ay *= l; az *= l; const bx = dy * az - dz * ay, by = dz * ax - dx * az, bz = dx * ay - dy * ax;
    let p = -1, q = -1; for (let k = 0; k <= sides; k++) { const t = (k / sides) * Math.PI * 2, c = Math.cos(t), s = Math.sin(t), nx = ax * c + bx * s, ny = ay * c + by * s, nz = az * c + bz * s; const a = this.vert(x0 + nx * r, y0 + ny * r, z0 + nz * r, nx, ny, nz, 0, t * r), b = this.vert(x1 + nx * r, y1 + ny * r, z1 + nz * r, nx, ny, nz, L, t * r); if (k) { this.tri(p, a, b); this.tri(p, b, q); } p = a; q = b; }
    if (caps) for (const e of [0, 1]) { const X = e ? x1 : x0, Y = e ? y1 : y0, Z = e ? z1 : z0, g = e ? 1 : -1, o = this.vert(X, Y, Z, dx * g, dy * g, dz * g, 0, 0); let w = -1; for (let k = 0; k <= sides; k++) { const t = (k / sides) * Math.PI * 2 * g, c = Math.cos(t), s = Math.sin(t), v = this.vert(X + (ax * c + bx * s) * r, Y + (ay * c + by * s) * r, Z + (az * c + bz * s) * r, dx * g, dy * g, dz * g, c * r, s * r); if (k) this.tri(o, w, v); w = v; } }
  }
  /** tube in a local frame between [a, h, q] points */
  bar(f: Fr, A: number[], B: number[], r: number, sides = 5, caps = false) { const X = (p: number[]) => f.x + f.ax * p[0] + f.qx * p[2], Z = (p: number[]) => f.z + f.az * p[0] + f.qz * p[2]; this.tube(X(A), f.y + A[1], Z(A), X(B), f.y + B[1], Z(B), r, sides, caps); }
  /** surface of revolution around a vertical axis, profile [radius, height] from bottom to top (outside faces out) */
  lathe(x: number, y: number, z: number, P: number[][], sides = 12, a0 = 0, a1 = Math.PI * 2, sx = 1, sz = 1) {
    let v = 0; for (let j = 0; j + 1 < P.length; j++) { const [r0, h0] = P[j], [r1, h1] = P[j + 1], l = Math.hypot(r1 - r0, h1 - h0) || 1, nr = (h1 - h0) / l, nh = (r0 - r1) / l; let p = -1, q = -1; for (let k = 0; k <= sides; k++) { const t = a0 + ((a1 - a0) * k) / sides, c = Math.cos(t), s = Math.sin(t); const a = this.vert(x + c * r0 * sx, y + h0, z + s * r0 * sz, c * nr, nh, s * nr, t * Math.max(r0, r1), v), b = this.vert(x + c * r1 * sx, y + h1, z + s * r1 * sz, c * nr, nh, s * nr, t * Math.max(r0, r1), v + l); if (k) { this.tri(p, q, b); this.tri(p, b, a); } p = a; q = b; } v += l; }
  }
  get empty() { return this.ni === 0; }
  build(): THREE.BufferGeometry {
    const g = new THREE.BufferGeometry(), v = this.nv; g.setAttribute('position', new THREE.BufferAttribute(this.p.slice(0, v * 3), 3)); g.setAttribute('normal', new THREE.BufferAttribute(this.n.slice(0, v * 4), 4, true)); g.setAttribute('uv4', new THREE.BufferAttribute(this.u.slice(0, v * 4), 4)); g.setAttribute('col', new THREE.BufferAttribute(this.c.slice(0, v * 4), 4, true)); g.setAttribute('mt', new THREE.BufferAttribute(this.m.slice(0, v * 4), 4, true));
    g.setIndex(new THREE.BufferAttribute(v < 65536 ? new Uint16Array(this.i.subarray(0, this.ni)) : this.i.slice(0, this.ni), 1)); g.computeBoundingSphere(); g.computeBoundingBox(); this.nv = this.ni = 0; return g;
  }
}
const tmp = {} as TrackFrame;
/** frame at track position s, sideways n; q points outwards for side +1 (left) or -1 (right); y is the road height there */
export function frameAt(t: Track, s: number, n: number, side: 1 | -1, h = 0, out = {} as Fr): Fr { const f = t.frame(s, tmp); out.x = f.x + f.nx * n; out.z = f.z + f.nz * n; out.y = t.y(s, n) + h; out.ax = f.tx; out.az = f.tz; out.qx = f.nx * side; out.qz = f.nz * side; return out; }
/** free frame: q axis points along yaw (rotation.y convention: +Z rotated), a to its right hand side */
export function frameYaw(x: number, y: number, z: number, yaw: number): Fr { const qx = Math.sin(yaw), qz = Math.cos(yaw); return { x, y, z, ax: qz, az: -qx, qx, qz }; }
