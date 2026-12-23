import type { Track, TrackFrame } from '../track/Track.ts';
import { Geo, T, frameAt, hash, type Fr } from './geo.ts';
import { sect, GATES, type Sect } from './layout.ts';

const HP = [[.018, .081], [.031, .072], [.061, .015], [.073, .003], [.096, 0], [.119, .003], [.130, .015], [.152, .053]];
/** W-beam cross-section [height from the beam's middle, depth behind the crest], bottom to top */
export const PROFILE = [...HP.slice().reverse().map(([h, d]) => [-h, d]), ...HP], PITCH = .335, BEAM = 4.05;
const FAR = [[-.152, .053], [-.096, 0], [-.024, .078], [.024, .078], [.096, 0], [.152, .053]];
const prep = (P: number[][]) => { let l = 0; const L = P.map((p, i) => (l += i ? Math.hypot(p[0] - P[i - 1][0], p[1] - P[i - 1][1]) : 0)); return P.map((p, i) => { const a = P[Math.max(i - 1, 0)], b = P[Math.min(i + 1, P.length - 1)], dh = b[0] - a[0], dd = b[1] - a[1], m = 1 / Math.hypot(dh, dd); return [p[0], p[1], -dh * m, dd * m, L[i] / l]; }); };
const NEARP = prep(PROFILE), FARP = prep(FAR); // height, depth, normal sideways (towards the road is negative), normal up, developed 0..1
/** middle height of beam r above the road */
export const beamH = (r: number) => .191 + r * PITCH; export const stackTop = (R: number) => beamH(R - 1) + .152;
export interface Beam { k: number; side: 1 | -1; s0: number; s1: number; p: Sect; off: number; gate: string; ad: number; adU: number }
export interface Strip { rows: number; d: Float32Array }

/** Everything that forms the edge of the circuit: beams, posts, bolts, fences, TecPro, pads and the ground strip behind. */
export class Barriers {
  nb: number; bl: number; cells = new Map<string, number>(); beams: Record<string, Beam[]> = {}; private f = {} as TrackFrame;
  constructor(public t: Track, meta: any, public strip: Strip) {
    meta.cells.forEach((c: any, i: number) => this.cells.set(c.n, i)); this.nb = Math.round(t.L / BEAM); this.bl = t.L / this.nb;
    for (const side of [1, -1] as const) { const o: Beam[] = []; let run = '', at = 0; for (let k = 0; k < this.nb; k++) { const s0 = k * this.bl, p = sect(side, s0 + this.bl / 2), key = p.film.join(), gate = GATES.find((g) => g[1] === side && g[0] >= s0 && g[0] < s0 + this.bl)?.[3] ?? ''; if (key !== run) { run = key; at = 0; } let ad = -1; if (key && !gate && at % p.gap === 0) ad = this.cells.get(p.film[Math.floor(at / p.gap) % p.film.length])!; at++; o.push({ k, side, s0, s1: s0 + this.bl, p, off: p.tec ? 1.02 : 0, gate, ad, adU: 0 }); } this.beams[side] = o; }
  }
  b(s: number, side: number) { return side > 0 ? this.t.at('bl', s) : this.t.at('br', s); }
  /** apron width, ground height at its edge, ground 1.5 m behind the rail (relative to the road at the rail) */
  ground(s: number, side: number, c: 0 | 1 | 2) { const q = this.t.wrap(s) / 2 / this.t.ds, i = Math.floor(q) % this.strip.rows, j = (i + 1) % this.strip.rows, f = q - Math.floor(q), o = (side > 0 ? 0 : 3) + c, d = this.strip.d; return d[i * 6 + o] * (1 - f) + d[j * 6 + o] * f; }

  /** beams of one side; near = full profile, far = light version */
  rails(g: Geo, b: Beam, near: boolean) {
    const { t, f } = this, { side, k, p } = b, P = near ? NEARP : FARP, sheet = b.ad >= 0 && !b.gate, R = sheet && !near ? 0 : p.R, top = stackTop(p.R), n = P.length; const bend = Math.abs(t.at('k', b.s0 + 2)) > .012;
    const S = near ? [-.17, .155, .70, 1.36, 2.03, 2.70, 3.37, this.bl + .17] : bend ? [0, this.bl / 3, this.bl * 2 / 3, this.bl] : [0, this.bl / 2, this.bl]; const nj = S.length;
    const X: number[] = [], Y: number[] = [], Z: number[] = [], NX: number[] = [], NZ: number[] = []; for (let j = 0; j < nj; j++) { const s = b.s0 + S[j], w = this.b(s, side) * side; t.frame(s, f); X.push(f.x + f.nx * w); Z.push(f.z + f.nz * w); NX.push(f.nx * side); NZ.push(f.nz * side); Y.push(t.y(s, w)); }
    for (let r = 0; r < R; r++) {
      const h1 = hash(k * 7 + r, side + 3), h2 = hash(k * 13 + r, side + 9), h3 = hash(k, r * 5 + side), hc = beamH(r) + (h1 - .5) * .012, dn = b.off + h2 * .011, dent = h3 > .86 ? (h3 - .86) * .32 : 0, row = Math.floor(h1 * 4), flip = h2 > .5 ? -1 : 1, u0 = h3, tone = .82 + .18 * h2;
      if (b.gate) g.col(b.gate).mat(T.RAIL, 1, .5, 0); else g.col(p.col || '#ffffff').mat(T.RAIL, p.col ? 1 : 0, p.wear * (.6 + .8 * h1), 0);
      const base = g.nv; for (let j = 0; j < nj; j++) {
        const lap = near ? (j === 0 ? .0055 : j === 1 ? .0055 : 0) : 0, ds = dent * Math.exp(-(((S[j] - 1.2 - h1 * 1.8) / .7) ** 2)), q0 = dn + lap + ds, us = u0 + (flip * S[j]) / 4.05, au = side * (b.s0 + S[j]) / p.len, ao = near && j === 1 ? .55 : 1; g.ao(tone * ao);
        for (let i = 0; i < n; i++) { const e = P[i], q = q0 + e[1], h = hc + e[0]; g.vert(X[j] + NX[j] * q, Y[j] + h, Z[j] + NZ[j] * q, NX[j] * e[2], e[3], NZ[j] * e[2], us, (row + .015 + .97 * e[4]) / 4, au, (h - .035) / (top - .035)); }
      }
      for (let j = 0; j + 1 < nj; j++) for (let i = 0; i + 1 < n; i++) { const a = base + j * n + i, c = a + n; if (side < 0) { g.tri(a, a + 1, c + 1); g.tri(a, c + 1, c); } else { g.tri(a, c, c + 1); g.tri(a, c + 1, a + 1); } }
    }
    if (sheet) this.sheet(g, b, near);
  }
  /** printed vinyl board stretched in front of the beams: flat, tied at the top, with a lip folded back over the rail and slight waves */
  sheet(g: Geo, b: Beam, near: boolean) {
    const { t, f } = this, { side, k, p } = b, top = stackTop(p.R), n = near ? (Math.abs(t.at('k', b.s0 + 2)) > .012 ? 6 : 4) : Math.abs(t.at('k', b.s0 + 2)) > .012 ? 3 : 1, rows: number[][] = near ? [[.045, -.014], [top * .5, -.017], [top - .006, -.014], [top + .004, .075]] : [[.045, -.014], [top, -.014]], m = rows.length, base = g.nv; g.ao(1); g.col('#ffffff').mat(T.AD, .40, p.wear, b.ad);
    for (let j = 0; j <= n; j++) { const s = b.s0 + (this.bl * j) / n, w = this.b(s, side) * side; t.frame(s, f); const y = t.y(s, w), au = side * s / p.len; for (let i = 0; i < m; i++) { const [h, q] = rows[i], Q = q + b.off, e = near && j > 0 && j < n ? (hash(k * 5 + j, i * 7 + side) - .5) : 0, x = side * Q, lip = near && i === m - 1, nx = lip ? .1 : 1, ty = lip ? 1 : e * .07; g.vert(f.x + f.nx * (w + x), y + h, f.z + f.nz * (w + x), -f.nx * side * nx + f.nz * e * .09, ty, -f.nz * side * nx - f.nx * e * .09, au, Math.min(1, (h - .045) / (top - .05)), 0, 0); } }
    for (let j = 0; j < n; j++) for (let i = 0; i + 1 < m; i++) { const a = base + j * m + i, c = a + m; if (side < 0) { g.tri(a, a + 1, c + 1); g.tri(a, c + 1, c); } else { g.tri(a, c, c + 1); g.tri(a, c + 1, a + 1); } }
  }
  /** bolt places on a beam: x y z and outward (towards the road) normal, appended to out */
  bolts(b: Beam, out: number[]) {
    const { t, f } = this, { side, k, p } = b; const put = (a: number, r: number, h: number, d: number, nq: number, nh: number, lap = 0) => { const s = b.s0 + a, w = this.b(s, side), h1 = hash(k * 7 + r, side + 3), h2 = hash(k * 13 + r, side + 9); t.frame(s, f); const q = w + b.off + h2 * .011 + d - lap; out.push(f.x + f.nx * side * q, t.y(s, w * side) + beamH(r) + (h1 - .5) * .012 + h, f.z + f.nz * side * q, f.nx * side * nq, nh, f.nz * side * nq); };
    for (let r = 0; r < p.R; r++) { for (const a of [.056, -.056]) for (const [h, d, nh] of [[-.137, .027, -.8], [-.046, .044, .8], [.046, .044, -.8], [.137, .027, .8]]) put(a, r, h, d, -.55, nh * 1.02, .001); for (const a of [this.bl / 3, this.bl * 2 / 3]) put(a, r, 0, .081, -1, 0); }
  }
  /** 1 when the fence stops at the end of this beam, -1 when it starts here, 0 inside a run (the tunnel portal closes a run by itself) */
  fend(b: Beam) { const B = this.beams[b.side], n = B.length, open = (o: number) => { const p = B[(b.k + o + n) % n].p; return !p.f && !p.tun; }; return !b.p.f ? 0 : open(1) ? 1 : open(-1) ? -1 : 0; }
  /** posts, arms, base strip, pads and TecPro of one beam length */
  posts(g: Geo, b: Beam, near: boolean) {
    const { t } = this, { side, p, k } = b, top = stackTop(p.R), q0 = b.off + .086, fr = {} as Fr, fe = this.fend(b), full = p.f === 2 ? 3.62 : p.f === 3 ? 2.95 : 2.82, low = top + (full - top) * .45; const steel = () => g.col(hash(k, side) > .7 ? '#8d9091' : '#9a9d9e', .9).mat(T.PLAIN, .58, .72);
    for (let i = 0; i < 3; i++) {
      const s = b.s0 + (this.bl * i) / 3; frameAt(t, s, this.b(s, side) * side, side, 0, fr); const tall = i === 0 && p.f > 0, H = tall ? (fe < 0 ? low : full) : top + .035; steel(); const tilt = (hash(k * 3 + i, side) - .5) * .02;
      if (near) { g.box(fr, -.03 + tilt, .03 + tilt, -.05, H, q0, q0 + .008, 'hQ'); g.box(fr, -.03 + tilt, -.022 + tilt, -.05, H, q0, q0 + .12, 'hq'); g.box(fr, .022 + tilt, .03 + tilt, -.05, H, q0, q0 + .12, 'hq'); g.box(fr, -.022 + tilt, .022 + tilt, H - .008, H, q0, q0 + .12, 'hqaA'); } else g.box(fr, -.03, .03, 0, H, q0, q0 + .12, 'h');
      if (tall && p.f !== 2 && fe >= 0) { const a = p.f === 1 ? [.80, .80] : [1.45, .42], w = .024; g.col('#7e8182', .92).mat(T.PLAIN, .55, .7); const y0 = H - .28, y1 = H + a[1], Q0 = q0 + .05, Q1 = q0 + .02 - a[0]; // arm: two plates of an angle
        g.fquad(fr, [w, y0, Q0], [w, H + .02, Q0 - .05], [w, y1, Q1], [w, y1 - .055, Q1], 0, 0, .1, 1); g.fquad(fr, [-w, H + .02, Q0 - .05], [-w, y0, Q0], [-w, y1 - .055, Q1], [-w, y1, Q1], 0, 0, .1, 1); g.fquad(fr, [-w, H + .02, Q0 - .05], [w, H + .02, Q0 - .05], [w, y1, Q1], [-w, y1, Q1], 0, 0, .1, 1); g.fquad(fr, [w, y0, Q0], [-w, y0, Q0], [-w, y1 - .055, Q1], [w, y1 - .055, Q1], 0, 0, .1, 1); g.fquad(fr, [w, H - .5, q0 + .10], [w, H - .5, q0 + .06], [w, y0 + .3, Q0 - .20], [w, y0 + .36, Q0 - .20], 0, 0, .1, 1); }
      if (tall && near) for (let h = top + .14; h < H; h += .5) g.box(fr, -.045, .045, h - .012, h + .03, q0 - .014, q0, 'Q');
    }
    if (fe) { // closing post and the edge tube of the sloping last panel
      const e = frameAt(t, b.s1 - .06, this.b(b.s1 - .06, side) * side, side), a = frameAt(t, b.s0, this.b(b.s0, side) * side, side), q = q0 + .02; steel(); if (fe > 0) g.box(e, -.03, .03, -.05, low, q0, q0 + .12, 'h'); const hs = fe > 0 ? full - .03 : low - .03, he = fe > 0 ? low - .03 : full - .03; g.tube(a.x + a.qx * q, a.y + hs, a.z + a.qz * q, e.x + e.qx * q, e.y + he, e.z + e.qz * q, .024, near ? 6 : 4);
    }
    if (b.gate) for (const a of [-.55, this.bl - .25]) this.pad(g, b.s0 + a, side, p.R, b.off, near);
    if (p.tec) this.tec(g, b, near);
  }
  /** foam filled cover over the rail ends of an opening */
  pad(g: Geo, s: number, side: 1 | -1, R: number, off: number, near: boolean) {
    const fr = frameAt(this.t, s, this.b(s, side) * side, side), H = stackTop(R) + .05, W = .8, hz = this.cells.get('S_HAZARD')!; g.col('#dd4a12', .95).mat(T.CLOTH, .62, 0); const P = [[0, .15], [.03, .03], [.09, -.022], [W - .09, -.022], [W - .03, .03], [W, .15]];
    for (let i = 0; i + 1 < P.length; i++) { const [a, q] = P[i], [c, r] = P[i + 1]; if (i === 2) g.mat(T.AD, .5, 0, hz); else g.mat(T.CLOTH, .62, 0); g.fquad(fr, [c, .03, r], [a, .03, q], [a, H, q], [c, H, r], i === 2 ? 0 : 0, 0, i === 2 ? .42 : 1, 1); g.mat(T.CLOTH, .62, 0); g.fquad(fr, [a, H, .15], [c, H, .15], [c, H, r], [a, H, q], 0, 0, 1, 1); } if (near) g.fquad(fr, [0, .03, .15], [W, .03, .15], [W, H, .15], [0, H, .15]);
  }
  /** energy absorbing blocks, 1.35 m long, 1.2 m high, grooved, strapped, in front of the rail */
  tec(g: Geo, b: Beam, near: boolean) {
    const { t } = this, { side, p, k } = b, C: Record<string, string> = { k: '#17181a', r: '#b3161d', g: '#6d7175', b: '#123f8c', w: '#dfe0dd' }, L = this.bl / 3;
    for (let i = 0; i < 3; i++) {
      const idx = k * 3 + i, c = C[p.tec[Math.floor(idx / 3) % p.tec.length]], s = b.s0 + L * (i + .5), jq = hash(idx, side) * .03 + .012, fr = frameAt(t, s, (this.b(s, side) + jq) * side, side), yaw = (hash(idx, 77) - .5) * .014; fr.ax += fr.qx * yaw; fr.az += fr.qz * yaw; const e = L / 2 - .008, A = [-e, -e + .05, e - .05, e]; g.col(c, .96).mat(T.PLAIN, .48, 0);
      const V = near ? [[.0, .05], [.05, .0], [.27, .0], [.285, .022], [.33, .022], [.345, 0], [.57, 0], [.585, .022], [.63, .022], [.645, 0], [.87, 0], [.885, .022], [.93, .022], [.945, 0], [1.14, 0], [1.2, .06]] : [[0, 0], [1.2, 0]];
      for (let j = 0; j + 1 < V.length; j++) { const [h0, d0] = V[j], [h1, d1] = V[j + 1]; g.ao(d0 + d1 > .03 && j > 1 && j < V.length - 2 ? .6 : .97); if (near) { g.fquad(fr, [A[1], h0, d0 + .03], [A[0], h0, d0 + .08], [A[0], h1, d1 + .08], [A[1], h1, d1 + .03]); g.fquad(fr, [A[3], h0, d0 + .08], [A[2], h0, d0 + .03], [A[2], h1, d1 + .03], [A[3], h1, d1 + .08]); } const z = near ? .03 : .03; g.fquad(fr, [A[2], h0, d0 + z], [A[1], h0, d0 + z], [A[1], h1, d1 + z], [A[2], h1, d1 + z]); }
      g.ao(.97); g.box(fr, -e, e, 0, 1.2, .08, .94, near ? 'qh' : 'qhaA'); if (near) { g.col('#0c0c0d').mat(T.PLAIN, .7, 0); for (const a of [-.42, .42]) g.box(fr, a - .022, a + .022, .06, 1.206, .024, .95, 'hQ'); }
    }
    if (p.sheet.length) { const id = this.cells.get(p.sheet[Math.floor(k / 2) % p.sheet.length])!; g.col('#ffffff', 1).mat(T.AD, .42, 0, id); const n = 3; for (let i = 0; i < n; i++) { const s0 = b.s0 + (this.bl * i) / n, s1 = b.s0 + (this.bl * (i + 1)) / n, A = frameAt(t, s0, (this.b(s0, side) + .012) * side, side), B = frameAt(t, s1, (this.b(s1, side) + .012) * side, side), u0 = side * s0 / 4.05, u1 = side * s1 / 4.05, h0 = .10, h1 = 1.12; if (side > 0) g.quad(A.x, A.y + h0, A.z, B.x, B.y + h0, B.z, B.x, B.y + h1, B.z, A.x, A.y + h1, A.z, u0, 0, u1, 1); else g.quad(B.x, B.y + h0, B.z, A.x, A.y + h0, A.z, A.x, A.y + h1, A.z, B.x, B.y + h1, B.z, u1, 0, u0, 1); } }
  }
  /** advert boards fixed to the fence above the rails, with back sheets */
  boards(g: Geo, b: Beam) {
    const { t } = this, { side, p, k } = b; if (!p.up.length || this.fend(b)) return; const id = this.cells.get(p.up[k % p.up.length])!, [h0, h1] = p.uh, q = b.off + .068, s0 = b.s0 + .04, s1 = b.s1 - .04; const A = frameAt(t, s0, (this.b(s0, side) + q) * side, side), B = frameAt(t, s1, (this.b(s1, side) + q) * side, side);
    g.col('#ffffff').mat(T.AD, .4, 0, id); if (side > 0) g.quad(A.x, A.y + h0, A.z, B.x, B.y + h0, B.z, B.x, B.y + h1, B.z, A.x, A.y + h1, A.z, 0, 0, 1, 1); else g.quad(B.x, B.y + h0, B.z, A.x, A.y + h0, A.z, A.x, A.y + h1, A.z, B.x, B.y + h1, B.z, 0, 0, 1, 1);
    const d = .012; g.col('#b9bab8').mat(T.PLAIN, .6, 0); const ax = A.x + A.qx * d, az = A.z + A.qz * d, bx = B.x + B.qx * d, bz = B.z + B.qz * d; if (side > 0) g.quad(bx, B.y + h0, bz, ax, A.y + h0, az, ax, A.y + h1, az, bx, B.y + h1, bz, 0, 0, 4, 1); else g.quad(ax, A.y + h0, az, bx, B.y + h0, bz, bx, B.y + h1, bz, ax, A.y + h1, az, 0, 0, 4, 1);
  }
  /** wire mesh sheet of one beam length; uv4 = metres along, metres up the sheet, first cable, cable count */
  fence(g: Geo, b: Beam, u0: number) {
    const { t } = this, { side, p } = b; if (!p.f) return; const fe = this.fend(b), top = stackTop(p.R), h0 = top - .10, q = b.off + .074, full = p.f === 2 ? 3.6 : p.f === 1 ? 2.80 : 2.93, low = top + (full - top) * .45; const V: [number, number][] = fe || p.f === 2 ? [[q, h0], [q, full]] : p.f === 1 ? [[q, h0], [q, 2.78], [q - .06, 2.93], [q - .78, 3.63]] : [[q, h0], [q, 2.92], [q - 1.42, 3.36]]; const n = Math.abs(t.at('k', b.s0 + 2)) > .012 ? 3 : 1;
    const H = (h: number, f: number) => (fe && h > h0 ? full + (low - full) * (fe > 0 ? f : 1 - f) : h), W = (F: Fr, q: number, h: number) => [F.x + F.qx * q, F.y + h, F.z + F.qz * q], cb = .24, cn = p.f === 2 ? 6 : 7;
    for (let i = 0; i < n; i++) {
      const f0 = i / n, f1 = (i + 1) / n, s0 = b.s0 + this.bl * f0, s1 = b.s0 + this.bl * f1, A = frameAt(t, s0, this.b(s0, side) * side, side), B = frameAt(t, s1, this.b(s1, side) * side, side), ua = u0 + this.bl * f0, ub = u0 + this.bl * f1; let la = 0, lb = 0;
      for (let j = 0; j + 1 < V.length; j++) {
        const [qa, ha] = V[j], [qb, hb] = V[j + 1], da = Math.hypot(qb - qa, H(hb, f0) - ha), db = Math.hypot(qb - qa, H(hb, f1) - ha), a = W(A, qa, ha), c = W(B, qa, ha), d = W(B, qb, H(hb, f1)), e = W(A, qb, H(hb, f0)); const w = side > 0 ? [a, c, d, e] : [c, a, e, d], uu = side > 0 ? [ua, ub, ub, ua] : [ub, ua, ua, ub], vv = side > 0 ? [la, lb, lb + db, la + da] : [lb, la, la + da, lb + db];
        const N = g.quad(w[0][0], w[0][1], w[0][2], w[1][0], w[1][1], w[1][2], w[2][0], w[2][1], w[2][2], w[3][0], w[3][1], w[3][2], 0, 0, 1, 1); for (let v = 0; v < 4; v++) { const o = (N + v) * 4; g.u[o] = uu[v]; g.u[o + 1] = vv[v]; g.u[o + 2] = cb; g.u[o + 3] = cn; } la += da; lb += db;
      }
    }
  }
  /** ground strip from under the rail to about 4 m behind it, with a skirt down to the terrain */
  apron(g: Geo, b: Beam, near: boolean) {
    const { t } = this, { side, p } = b; if (p.tun) return; const n = 2, M: Record<string, [number, string]> = { asph: [T.ASPHALT, '#4b4b4c'], conc: [T.CONCRETE, '#9a978f'], brick: [T.BRICK, '#a58478'], stone: [T.STONE, '#9d978a'], pale: [T.CONCRETE, '#b5aea0'] }, [ty, c] = M[p.ap], bo = b.off + .05, H = p.base ? .15 : .12;
    for (let i = 0; i < n; i++) { const S = [b.s0 + (this.bl * i) / n, b.s0 + (this.bl * (i + 1)) / n], F = S.map((s) => frameAt(t, s, this.b(s, side) * side, side)), W = S.map((s) => Math.max(this.ground(s, side, 0), .3) + bo), G = S.map((s) => Math.min(this.ground(s, side, 1), .05) - .35);
      const V = (j: number, q: number, h: number) => [F[j].x + F[j].qx * q, F[j].y + h, F[j].z + F[j].qz * q]; const strip = (q0: number[], h0: number[], q1: number[], h1: number[], v0: number, v1: number) => { const a = V(0, q0[0], h0[0]), e = V(1, q0[1], h0[1]), d = V(1, q1[1], h1[1]), z = V(0, q1[0], h1[0]), u0 = S[0] % 40, u1 = u0 + S[1] - S[0]; if (side > 0) g.quad(a[0], a[1], a[2], e[0], e[1], e[2], d[0], d[1], d[2], z[0], z[1], z[2], u0, v0, u1, v1); else g.quad(e[0], e[1], e[2], a[0], a[1], a[2], z[0], z[1], z[2], d[0], d[1], d[2], u1, v0, u0, v1); };
      if (near) { g.col('#3d3d3e', .55).mat(T.ASPHALT, .9, 0); strip([-.3, -.3], [-.025, -.025], [bo, bo], [-.018, -.018], 0, .4); g.col('#b9b4a8', .7).mat(T.CONCRETE, .85, 0); strip([bo, bo], [-.02, -.02], [bo + .01, bo + .01], [H, H], 0, .15); }
      g.col('#b3aea2', .95).mat(T.CONCRETE, .85, 0); strip([bo + .01, bo + .01], [H, H], [Math.min(bo + .2, W[0]), Math.min(bo + .2, W[1])], [H, H], 0, .2); g.col(c, .95).mat(ty, .85, 0); strip([Math.min(bo + .2, W[0]), Math.min(bo + .2, W[1])], [H, H], W, [H, H], 0, W[0] - bo); g.col('#a39d90', .8).mat(T.CONCRETE, .85, 0); strip(W, [H, H], [W[0] + .02, W[1] + .02], G, 0, H - G[0]); }
  }
}
