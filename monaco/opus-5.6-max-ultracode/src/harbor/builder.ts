// @ts-nocheck
import * as THREE from 'three/webgpu';
export type V3 = [number, number, number];
/** surface code: roughness, metalness, kind (0 plain, 1 hull colour of the instance, 2 cloth in the wind, 3 glass, 4 teak), occlusion */
export type Mat = [number, number, number, number];
export const M: Record<string, Mat> = { gel: [.16, 0, 0, 1], hull: [.12, 0, 1, 1], teak: [.62, 0, 4, 1], glass: [.05, 0, 3, 1], steel: [.22, 1, 0, 1], matt: [.75, 0, 0, 1], cloth: [.85, 0, 0, 1], flag: [.8, 0, 2, 1], black: [.35, 0, 0, 1] };
export const C: Record<string, V3> = { white: [.80, .80, .785], shade: [.62, .62, .61], teak: [.40, .235, .125], glass: [.012, .016, .021], steel: [.72, .73, .74], anti: [.018, .022, .045], boot: [.014, .018, .04], cream: [.66, .60, .49], navy: [.02, .035, .09], grey: [.23, .24, .25], black: [.02, .02, .022], water: [.03, .42, .47], red: [.5, .02, .02], green: [.02, .22, .06], blue: [.02, .09, .36], rope: [.50, .46, .38], orange: [.75, .18, .03], wood: [.28, .10, .035] };
const ao = (m: Mat, k: number): Mat => [m[0], m[1], m[2], m[3] * k];

export class Builder {
  p: number[] = []; n: number[] = []; c: number[] = []; m: number[] = []; i: number[] = []; get tris() { return this.i.length / 3; }
  v(p: V3, n: V3, c: V3, m: Mat) { this.p.push(p[0], p[1], p[2]); this.n.push(n[0], n[1], n[2]); this.c.push(c[0], c[1], c[2]); this.m.push(m[0], m[1], m[2], m[3]); return this.p.length / 3 - 1; }
  quad(a: V3, b: V3, c: V3, d: V3, col: V3, m: Mat, k = [1, 1, 1, 1]) { const ux = c[0] - a[0], uy = c[1] - a[1], uz = c[2] - a[2], vx = d[0] - b[0], vy = d[1] - b[1], vz = d[2] - b[2]; let x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx; const l = Math.hypot(x, y, z) || 1; const N: V3 = [x / l, y / l, z / l], o = [a, b, c, d].map((q, j) => this.v(q, N, col, ao(m, k[j]))); this.i.push(o[0], o[1], o[2], o[0], o[2], o[3]); }
  /** smooth surface f(i, j); outward = du x dv */
  grid(f: (i: number, j: number) => V3, nu: number, nv: number, col: V3, m: Mat, flip = false, k: ((i: number, j: number) => number) | null = null) {
    const P: V3[][] = []; for (let i = 0; i <= nu; i++) { P.push([]); for (let j = 0; j <= nv; j++) P[i].push(f(i, j)); } const s = flip ? -1 : 1, base = this.p.length / 3;
    for (let i = 0; i <= nu; i++) for (let j = 0; j <= nv; j++) { const a = P[Math.min(nu, i + 1)][j], b = P[Math.max(0, i - 1)][j], c = P[i][Math.min(nv, j + 1)], d = P[i][Math.max(0, j - 1)]; const ux = a[0] - b[0], uy = a[1] - b[1], uz = a[2] - b[2], vx = c[0] - d[0], vy = c[1] - d[1], vz = c[2] - d[2]; const x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx, l = (Math.hypot(x, y, z) || 1) * s; this.v(P[i][j], [x / l, y / l, z / l], col, k ? ao(m, k(i, j)) : m); }
    for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) { const a = base + i * (nv + 1) + j, b = a + nv + 1; if (flip) this.i.push(a, a + 1, b, b, a + 1, b + 1); else this.i.push(a, b, a + 1, b, b + 1, a + 1); }
  }
  box(x: number, y: number, z: number, sx: number, sy: number, sz: number, col: V3, m: Mat, top: V3 | null = null, tm: Mat | null = null, yaw = 0) {
    const a = sx / 2, b = sy / 2, d = sz / 2, s = Math.sin(yaw), c = Math.cos(yaw), P = (u, v, w): V3 => [x + u * a * c + w * d * s, y + v * b, z - u * a * s + w * d * c]; const q = (e, f, g, h, cc, mm) => this.quad(P(...e), P(...f), P(...g), P(...h), cc, mm);
    q([-1, 1, 1], [1, 1, 1], [1, 1, -1], [-1, 1, -1], top ?? col, tm ?? m); q([-1, -1, 1], [1, -1, 1], [1, 1, 1], [-1, 1, 1], col, m); q([1, -1, -1], [-1, -1, -1], [-1, 1, -1], [1, 1, -1], col, m); q([1, -1, 1], [1, -1, -1], [1, 1, -1], [1, 1, 1], col, m); q([-1, -1, -1], [-1, -1, 1], [-1, 1, 1], [-1, 1, -1], col, m); q([-1, -1, -1], [1, -1, -1], [1, -1, 1], [-1, -1, 1], col, ao(m, .5));
  }
  tube(a: V3, b: V3, r: number, col: V3, m: Mat, s = 4, r2 = r) {
    const d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], l = Math.hypot(...d) || 1; d[0] /= l; d[1] /= l; d[2] /= l; const h = Math.abs(d[1]) > .9 ? [1, 0, 0] : [0, 1, 0]; let u = [h[1] * d[2] - h[2] * d[1], h[2] * d[0] - h[0] * d[2], h[0] * d[1] - h[1] * d[0]]; const q = Math.hypot(...u); u = u.map((x) => x / q); const w = [d[1] * u[2] - d[2] * u[1], d[2] * u[0] - d[0] * u[2], d[0] * u[1] - d[1] * u[0]]; const B = this.p.length / 3;
    for (let i = 0; i < s; i++) { const t = i / s * 2 * Math.PI, c = Math.cos(t), k = Math.sin(t), n: V3 = [u[0] * c + w[0] * k, u[1] * c + w[1] * k, u[2] * c + w[2] * k]; this.v([a[0] + n[0] * r, a[1] + n[1] * r, a[2] + n[2] * r], n, col, m); this.v([b[0] + n[0] * r2, b[1] + n[1] * r2, b[2] + n[2] * r2], n, col, m); }
    for (let i = 0; i < s; i++) { const e = B + i * 2, f = B + ((i + 1) % s) * 2; this.i.push(e, f, e + 1, f, f + 1, e + 1); }
  }
  ball(x: number, y: number, z: number, r: number, col: V3, m: Mat, nu = 10, nv = 6, low = -.6, sy = 1) { this.grid((i, j) => { const a = i / nu * 2 * Math.PI, b = low * 1.5708 + (1 - low) * 1.5708 * (j / nv); return [x + Math.sin(a) * Math.cos(b) * r, y + Math.sin(b) * r * sy, z + Math.cos(a) * Math.cos(b) * r]; }, nu, nv, col, m); }
  /** strip between two closed rings of equal length, smooth around, sharp across */
  strip(A: V3[], B: V3[], col: V3 | ((i: number) => [V3, Mat]), m: Mat, ka = 1, kb = 1) {
    const n = A.length, nr = (R: V3[], O: V3[], i: number): V3 => { const p = R[(i + n - 1) % n], q = R[(i + 1) % n], tx = q[0] - p[0], tz = q[2] - p[2], ux = O[i][0] - R[i][0], uy = O[i][1] - R[i][1], uz = O[i][2] - R[i][2], s = R === A ? 1 : -1; let x = -tz * uy * s, y = (tz * ux - tx * uz) * s, z = tx * uy * s; const l = Math.hypot(x, y, z) || 1; return [x / l, y / l, z / l]; };
    if (typeof col !== 'function') { const b = this.p.length / 3; for (let i = 0; i < n; i++) { this.v(A[i], nr(A, B, i), col, ao(m, ka)); this.v(B[i], nr(B, A, i), col, ao(m, kb)); } for (let i = 0; i < n; i++) { const e = b + i * 2, f = b + ((i + 1) % n) * 2; this.i.push(e, e + 1, f, f, e + 1, f + 1); } return; }
    for (let i = 0; i < n; i++) { const j = (i + 1) % n, [cc, mm] = col(i), a = this.v(A[i], nr(A, B, i), cc, ao(mm, ka)), b = this.v(B[i], nr(B, A, i), cc, ao(mm, kb)), c = this.v(A[j], nr(A, B, j), cc, ao(mm, ka)), d = this.v(B[j], nr(B, A, j), cc, ao(mm, kb)); this.i.push(a, b, c, c, b, d); }
  }
  /** flat lid of a left/right symmetric ring (first half port from stern to bow, second half back) */
  cap(R: V3[], up: boolean, col: V3 | ((i: number) => [V3, Mat]), m: Mat, k = 1) { const n = R.length / 2, N: V3 = [0, up ? 1 : -1, 0]; for (let i = 0; i < n - 1; i++) { const [cc, mm] = typeof col === 'function' ? col(i) : [col, m], a = this.v(R[i], N, cc, ao(mm, k)), b = this.v(R[i + 1], N, cc, ao(mm, k)), c = this.v(R[2 * n - 2 - i], N, cc, ao(mm, k)), d = this.v(R[2 * n - 1 - i], N, cc, ao(mm, k)); if (up) this.i.push(a, b, c, a, c, d); else this.i.push(a, c, b, a, d, c); } }
  build() {
    const g = new THREE.BufferGeometry(), nv = this.p.length / 3, n8 = new Int8Array(nv * 4), c8 = new Uint8Array(nv * 4), m8 = new Uint8Array(nv * 4), b = (f) => Math.max(0, Math.min(255, Math.round(f * 255))); for (let i = 0; i < nv; i++) { for (let k = 0; k < 3; k++) { n8[i * 4 + k] = Math.round(this.n[i * 3 + k] * 127); c8[i * 4 + k] = b(Math.sqrt(this.c[i * 3 + k])); } m8[i * 4] = b(this.m[i * 4]); m8[i * 4 + 1] = b(this.m[i * 4 + 1]); m8[i * 4 + 2] = this.m[i * 4 + 2] * 20; m8[i * 4 + 3] = b(this.m[i * 4 + 3]); }
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(this.p), 3)); g.setAttribute('normal', new THREE.BufferAttribute(n8, 4, true)); g.setAttribute('col', new THREE.BufferAttribute(c8, 4, true)); g.setAttribute('mt', new THREE.BufferAttribute(m8, 4, true)); g.setIndex(new THREE.BufferAttribute(nv > 65535 ? new Uint32Array(this.i) : new Uint16Array(this.i), 1)); g.computeBoundingSphere(); return g;
  }
}
