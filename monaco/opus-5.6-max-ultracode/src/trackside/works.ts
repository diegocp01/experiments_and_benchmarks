import type { Track } from '../track/Track.ts';
import { Geo, T, frameAt, frameYaw, hash, type Fr } from './geo.ts';
import type { Barriers } from './barriers.ts';
import { stackTop } from './barriers.ts';

export type Seat = [number, number, number, number, string];
/** Shared context for the larger structures. add() closes a builder and returns its mesh. */
export interface Works { t: Track; B: Barriers; id: (cell: string) => number; add: (g: Geo, name: string) => any; seats: number[][]; people: Seat[]; screens: { name: string; f: Fr; w: number; h: number; y: number; q: number }[] }
const STEEL = '#a4a8aa', DARK = '#2a2d30';
/** lattice of scaffold tubes in a frame: bays of about 2.4 m along a and q, levels of 2 m; only standards, ledgers and every other brace */
export function scaffold(g: Geo, f: Fr, a0: number, a1: number, q0: number, q1: number, h0: number, h1: number | ((a: number, q: number) => number), da = 2.57, dq = 2.07, dh = 2, r = .026, ground?: (a: number, q: number) => number) {
  const na = Math.max(1, Math.round((a1 - a0) / da)), nq = Math.max(1, Math.round((q1 - q0) / dq)), top = (a: number, q: number) => (typeof h1 === 'number' ? h1 : h1(a, q)), bot = (a: number, q: number) => (ground ? ground(a, q) : h0); g.col(STEEL, .9).mat(T.PLAIN, .5, .75);
  for (let i = 0; i <= na; i++) for (let j = 0; j <= nq; j++) { const a = a0 + ((a1 - a0) * i) / na, q = q0 + ((q1 - q0) * j) / nq, b = bot(a, q), t = top(a, q); if (t - b < .3) continue; g.bar(f, [a, b, q], [a, t, q], r, 4); for (let h = h0 + dh * .5; h < t; h += dh) { if (h < b) continue; if (i < na && h < top(a + (a1 - a0) / na, q)) g.bar(f, [a, h, q], [a + (a1 - a0) / na, h, q], r * .85, 4); if (j < nq && h < top(a, q + (q1 - q0) / nq)) g.bar(f, [a, h, q], [a, h, q + (q1 - q0) / nq], r * .85, 4); } if (i < na && (i + j) % 2 === 0 && (j === 0 || j === nq)) { const h2 = Math.min(t, top(a + (a1 - a0) / na, q)), n = Math.max(1, Math.floor((h2 - b) / dh / 2)); for (let k = 0; k < n; k++) { const y0 = b + ((h2 - b) * k) / n, y1 = b + ((h2 - b) * (k + 1)) / n; g.bar(f, [a, k % 2 ? y1 : y0, q], [a + (a1 - a0) / na, k % 2 ? y0 : y1, q], r * .8, 4); } } }
}
/** box truss from a0 to a1 along the frame's q axis (across the road): chords, posts, diagonals */
function truss(g: Geo, f: Fr, q0: number, q1: number, h0: number, h1: number, a0: number, a1: number, r = .05) {
  const n = Math.max(2, Math.round(Math.abs(q1 - q0) / 1.6)); for (const a of [a0, a1]) for (const h of [h0, h1]) g.bar(f, [a, h, q0], [a, h, q1], r, 6); for (let i = 0; i <= n; i++) { const q = q0 + ((q1 - q0) * i) / n; for (const a of [a0, a1]) { g.bar(f, [a, h0, q], [a, h1, q], r * .6, 4); if (i < n) { const e = q0 + ((q1 - q0) * (i + 1)) / n; g.bar(f, [a, i % 2 ? h0 : h1, q], [a, i % 2 ? h1 : h0, e], r * .6, 4); } } for (const h of [h0, h1]) g.bar(f, [a0, h, q], [a1, h, q], r * .6, 4); }
}
/** advert board across the road; dir -1 faces drivers coming towards it */
function board(g: Geo, f: Fr, a: number, dir: 1 | -1, q0: number, q1: number, h0: number, h1: number, id: number, n: number) { g.col('#ffffff').mat(T.AD, .4, 0, id); for (let i = 0; i < n; i++) g.signA(f, q0 + ((q1 - q0) * i) / n, q0 + ((q1 - q0) * (i + 1)) / n, h0, h1, a, dir); }
export interface BridgeDef { s: number; clear: number; H: number; depth: number; front: string; back: string; kind: 'gantry' | 'foot' | 'arch' | 'concrete'; col: string; n?: number; stairs?: boolean; ext?: number }
export const BRIDGES: BridgeDef[] = [
  { s: 1.2, clear: 5.6, H: 1.5, depth: .9, front: 'S_CHEQUER', back: 'S_CHEQUER', kind: 'gantry', col: '#ecebe7', n: 3 }, { s: 28, clear: 5.7, H: 1.0, depth: .7, front: 'VALDORO', back: 'VALDORO', kind: 'gantry', col: '#2a2d30', n: 3 },
  { s: 44, clear: 5.5, H: 2.3, depth: 2.6, front: 'GRANDPRIX', back: 'GRANDPRIX', kind: 'foot', col: '#ecebe7', n: 2, stairs: true }, { s: 226, clear: 5.6, H: 1.9, depth: 1.1, front: 'FERROWATT', back: 'FERROWATT', kind: 'arch', col: '#ffcf00', n: 2 },
  { s: 350, clear: 5.6, H: 1.9, depth: 1.1, front: 'PELAGIQ', back: 'PELAGIQ', kind: 'arch', col: '#08264f', n: 2 }, { s: 934, clear: 5.6, H: 2.2, depth: 1.6, front: 'AUREVIA', back: 'AUREVIA', kind: 'arch', col: '#c4122e', n: 2 },
  { s: 1363, clear: 5.0, H: 1.5, depth: 13, front: '', back: '', kind: 'concrete', col: '#b4ad9e' }, { s: 2826, clear: 5.6, H: 2.7, depth: 2.6, front: 'TERRAVOLT', back: 'ORBIVIA', kind: 'foot', col: '#046a63', n: 2, stairs: true },
  { s: 2902, clear: 5.6, H: 2.2, depth: 2.2, front: 'MARROWAY', back: 'MARROWAY', kind: 'foot', col: '#0a7d3e', n: 2, stairs: true }, { s: 2991, clear: 5.6, H: 1.7, depth: 3, front: 'MONTECARLO', back: 'MONTECARLO', kind: 'foot', col: '#dcd8cc', n: 2, stairs: true },
];
export function bridges(w: Works) {
  for (const d of BRIDGES) {
    const { t } = w, g = new Geo(), f = frameAt(t, d.s, 0, 1), l = t.at('bl', d.s) + 1.35, r = -t.at('br', d.s) - 1.35, a = d.depth / 2, h0 = d.clear, h1 = h0 + d.H; f.y = Math.max(t.y(d.s, 0), t.y(d.s - a, 0), t.y(d.s + a, 0));
    if (d.kind === 'concrete') { // road flyover on wall piers
      const L = l + 9, R = r - 9; g.col(d.col, .95).mat(T.CONCRETE, .84); g.box(f, -a, a, h0 + .3, h0 + 1.25, R, L); g.box(f, -a + 2.2, -a + 4, h0 - .35, h0 + .3, R, L, 'H'); g.box(f, a - 4, a - 2.2, h0 - .35, h0 + .3, R, L, 'H'); for (const s of [-1, 1]) { g.box(f, s * a - (s > 0 ? .28 : 0), s * a + (s > 0 ? 0 : .28), h0 + 1.25, h0 + 2.15, R, L); g.box(f, s * a - .45, s * a + .45, h0 + .55, h0 + .75, R, L); } g.ao(.85); g.box(f, -a + .8, a - .8, -.6, h0 + .3, l + .1, l + 1.1, 'H'); g.box(f, -a + .8, a - .8, -.6, h0 + .3, r - 1.1, r - .1, 'H'); w.add(g, 'bridge-concrete'); continue;
    }
    const foot = d.kind === 'foot'; g.col(foot ? '#c9cccd' : STEEL, .95).mat(T.PLAIN, .48, .7);
    if (d.kind === 'arch') { // closed advert box on two box towers
      const id = w.id(d.front); g.col(d.col).mat(T.PLAIN, .42, 0); g.box(f, -a, a, h0, h1, r - .9, l + .9); for (const q of [l, r - .9]) g.box(f, -a, a, -.3, h0, q, q + .9, 'H'); board(g, f, -a - .012, -1, r, l, h0 + .08, h1 - .08, id, d.n!); board(g, f, a + .012, 1, r, l, h0 + .08, h1 - .08, w.id(d.back), d.n!); g.col('#d9dadb').mat(T.PLAIN, .5, .6); g.box(f, -a - .03, a + .03, h0 - .07, h0, r - .9, l + .9); g.box(f, -a - .03, a + .03, h1, h1 + .05, r - .9, l + .9); w.add(g, 'bridge-arch'); continue;
    }
    truss(g, f, r - .5, l + .5, h0 + .05, h1 - .05, -a, a, foot ? .06 : .045); const m = foot ? 1.2 : .55; for (const q of [l + .1, r - .1 - m]) { for (const x of [-a, a]) for (const y of [q, q + m]) g.bar(f, [x, -.4, y], [x, h1 - .05, y], .06, 6); const n = 4; for (let i = 0; i < n; i++) { const y0 = (h0 * i) / n, y1 = (h0 * (i + 1)) / n; for (const x of [-a, a]) g.bar(f, [x, i % 2 ? y1 : y0, q], [x, i % 2 ? y0 : y1, q + m], .035, 4); for (const y of [q, q + m]) { g.bar(f, [-a, i % 2 ? y1 : y0, y], [a, i % 2 ? y0 : y1, y], .035, 4); g.bar(f, [-a, y1, y], [a, y1, y], .035, 4); } } g.col('#8d9193').mat(T.CONCRETE, .8); g.box(f, -a - .3, a + .3, -.4, .16, q - .25, q + m + .25, 'h'); g.col(STEEL, .95).mat(T.PLAIN, .48, .7); }
    if (foot) { g.col('#7d8082', .8).mat(T.PLAIN, .6, .6); g.box(f, -a, a, h0 + .06, h0 + .16, r - .4, l + .4); g.col('#e9e8e3').mat(T.PLAIN, .5, 0); g.box(f, -a - .15, a + .15, h1 + .62, h1 + .74, r - 1, l + 1); for (let q = r; q <= l + .01; q += (l - r) / 5) for (const x of [-a, a]) g.bar(f, [x, h1 - .1, q], [x, h1 + .62, q], .03, 5); }
    const o = foot ? .09 : .07; board(g, f, -a - o, -1, r - .3, l + .3, h0, h1, w.id(d.front), d.n!); board(g, f, a + o, 1, r - .3, l + .3, h0, h1, w.id(d.back), d.n!); g.col(d.col).mat(T.PLAIN, .5, 0); g.fquad(f, [-a - o + .005, h0, r - .3], [-a - o + .005, h0, l + .3], [-a - o + .005, h1, l + .3], [-a - o + .005, h1, r - .3]); g.fquad(f, [a + o - .005, h0, l + .3], [a + o - .005, h0, r - .3], [a + o - .005, h1, r - .3], [a + o - .005, h1, l + .3]);
    if (d.stairs) for (const sd of [1, -1] as const) stairTower(g, f, a + .4, sd > 0 ? l + 1.4 : r - 1.4 - 1.5, 2.6, 1.5, h0 + .1);
    if (d.s === 28) startLights(g, f, -a - .32, h0 - .05);
    w.add(g, `bridge-${d.s | 0}`);
  }
}
/** steel stair tower: flights along a, landings, handrails */
export function stairTower(g: Geo, f: Fr, a0: number, q0: number, la: number, lq: number, H: number) {
  const n = Math.max(1, Math.round(H / 2.1)), dh = H / n, w = lq / 2 - .05; g.col('#8f9395', .9).mat(T.PLAIN, .55, .7); for (const a of [a0, a0 + la + 1.2]) for (const q of [q0, q0 + lq]) g.bar(f, [a, -.3, q], [a, H + 1.1, q], .045, 5);
  for (let i = 0; i < n; i++) { const up = i % 2 === 0, q = q0 + (up ? 0 : lq / 2 + .05), x0 = up ? a0 + .2 : a0 + la + .8, x1 = up ? a0 + la + .4 : a0 + .6, y0 = i * dh, y1 = y0 + dh, m = 9; for (let k = 0; k < m; k++) { const x = x0 + ((x1 - x0) * (k + .5)) / m, y = y0 + (dh * (k + 1)) / m; g.box(f, x - .14, x + .14, y - .035, y, q, q + w, ''); } for (const z of [q, q + w]) { g.bar(f, [x0, y0 - .08, z], [x1, y1 - .08, z], .04, 4); g.bar(f, [x0, y0 + 1, z], [x1, y1 + 1, z], .022, 4); } g.box(f, up ? a0 + la + .4 : a0, up ? a0 + la + 1.2 : a0 + .6, y1 - .05, y1, q0, q0 + lq); }
}
/** five columns of start lamps under the gantry, facing the grid */
function startLights(g: Geo, f: Fr, a: number, h: number) { for (let i = 0; i < 5; i++) { const q = (i - 2) * .95; g.col('#0d0e0f').mat(T.PLAIN, .5, 0); g.box(f, a, a + .22, h - 1.55, h, q - .20, q + .20); g.bar(f, [a + .11, h, q], [a + .11, h + .2, q], .03, 5); for (let j = 0; j < 4; j++) { const y = h - .22 - j * .37, x = a - .004; g.col(j < 2 ? '#4a0606' : '#1a0304').mat(T.PLAIN, .25, 0); const n = 12; for (let k = 0; k < n; k++) { const t0 = (k / n) * 6.2832, t1 = ((k + 1) / n) * 6.2832, R = .135; g.fquad(f, [x, y, q], [x, y + Math.sin(t1) * R, q + Math.cos(t1) * R], [x, y + Math.sin(t0) * R, q + Math.cos(t0) * R], [x, y, q], 0, 0, 1, 1); } } } }

// ---------------------------------------------------------------- stands
export interface StandDef { name: string; /** along the track, or a free frame */ s0?: number; s1?: number; side?: 1 | -1; n0?: number; yaw?: number; at?: [number, number, number]; len?: number; rows: number; h0: number; rise: number; dep: number; roof?: [number, number, number]; upper?: { rows: number; q: number; h: number }; sign: string; ban: string; base: string; crowd: number; ty?: string }
export const STANDS: StandDef[] = [
  { name: 'K', s0: 2352, s1: 2476, side: -1, n0: 12.6, rows: 17, h0: 2.2, rise: .40, dep: 1.02, sign: 'S_TRIB1:0', ban: 'VALDORO', base: '#e8e6df', crowd: .92 },
  { name: 'T', s0: 2694, s1: 2792, side: 1, n0: 6.9, rows: 12, h0: 1.35, rise: .42, dep: 1.0, upper: { rows: 9, q: 13.4, h: 7.4 }, roof: [15.6, 14.4, 12.6], sign: 'S_TRIB1:1', ban: 'STRATEON', base: '#b0141c', crowd: .93 },
  { name: 'B', s0: 866, s1: 897, side: 1, n0: 10.4, rows: 10, h0: 1.5, rise: .40, dep: .82, sign: 'S_TRIB1:3', ban: 'KORVANTE', base: '#e8e6df', crowd: .95 },
  { name: 'A1', at: [-214, 6.7, -79], yaw: .42, len: 30, rows: 12, h0: 1.4, rise: .42, dep: .95, sign: 'S_TRIB1:2', ban: 'AUREVIA', base: '#e8e6df', crowd: .94 },
  { name: 'O', at: [-176, 1.7, 151.5], yaw: Math.PI, len: 34, rows: 10, h0: .7, rise: .44, dep: .95, sign: 'S_TRIB2:2', ban: 'NIMBRIX', base: '#1d57b8', crowd: .92 },
  { name: 'P', at: [-155, 1.2, 265.5], yaw: 0, len: 32, rows: 12, h0: 4.4, rise: .42, dep: .98, roof: [9.9, 9.4, 4], sign: 'S_TRIB2:3', ban: 'ORBIVIA', base: '#e8e6df', crowd: .94 },
  { name: 'C', s0: 1428, s1: 1452, side: -1, n0: 8.4, rows: 9, h0: 1.4, rise: .40, dep: .82, sign: 'S_TRIB2:0', ban: 'HELIOR', base: '#e8e6df', crowd: .9 },
  { name: 'V', s0: 2950, s1: 2974, side: 1, n0: 9.6, rows: 8, h0: 1.5, rise: .40, dep: .82, sign: 'S_TRIB2:1', ban: 'BRISKA', base: '#e8e6df', crowd: .93 },
];
export function stands(w: Works) {
  for (const d of STANDS) {
    const { t } = w, side = d.side ?? 1, tl = d.s0 !== undefined; const len = tl ? d.s1! - d.s0! : d.len!, bays = Math.round(len / 5.14), L = len / bays; const yaw0 = d.yaw ?? 0;
    // free stands: q points away from the track side they face (the crowd looks along -q)
    const frame = (i: number): Fr => tl ? frameAt(t, d.s0! + L * i, side * d.n0!, side) : (() => { const f = frameYaw(d.at![0], d.at![1], d.at![2], yaw0 + Math.PI), o = (i - bays / 2) * L; return { ...f, x: f.x + f.ax * o, z: f.z + f.az * o }; })();
    for (let b0 = 0; b0 < bays; b0 += 6) {
      const g = new Geo(), b1 = Math.min(bays, b0 + 6);
      for (let b = b0; b < b1; b++) {
        const A = frame(b), Z = frame(b + 1); const mid: Fr = { x: (A.x + Z.x) / 2, y: (A.y + Z.y) / 2, z: (A.z + Z.z) / 2, ax: Z.x - A.x, az: Z.z - A.z, qx: (A.qx + Z.qx) / 2, qz: (A.qz + Z.qz) / 2 }; const m = Math.hypot(mid.ax, mid.az), hl = m / 2 + .01; mid.ax /= m; mid.az /= m; const ql = Math.hypot(mid.qx, mid.qz); mid.qx /= ql; mid.qz /= ql; const gr = ((Z.qx - A.qx) * mid.ax + (Z.qz - A.qz) * mid.az) / 2, HL = (q: number) => hl + gr * q;
        tier(w, g, mid, HL, d.rows, d.h0, d.rise, d.dep, 0, d, b % 3 === 1, b); const D = d.rows * d.dep, top = d.h0 + d.rows * d.rise;
        g.col(d.base).mat(T.PLAIN, .6, 0); g.box(mid, -hl, hl, -.4, d.h0 - .25, -.42, -.36, 'h'); if (b % 2 === 0) { g.col('#ffffff').mat(T.AD, .45, 0, w.id(d.ban)); g.sign(mid, -hl, hl, .1, d.h0 - .32, -.43, -1); }
        scaffold(g, mid, -hl, hl, .2, D, -.3, (a, q) => d.h0 + (q / D) * (top - d.h0) - .3, 2.57, 2.2, 2);
        g.col('#e9e8e4').mat(T.PLAIN, .6, 0); if (d.upper) { const u = d.upper; tier(w, g, mid, HL, u.rows, u.h, .56, 1.05, u.q, d, b % 3 === 1, b + 40); const uD = u.rows * 1.05, uT = u.h + u.rows * .56; scaffold(g, mid, -HL(u.q + uD / 2), HL(u.q + uD / 2), u.q, u.q + uD, -.3, (a, q) => u.h + ((q - u.q) / uD) * (uT - u.h) - .3, 2.57, 2.6, 2.4); g.col(d.base).mat(T.PLAIN, .5, 0); g.box(mid, -HL(u.q), HL(u.q), u.h - 1.15, u.h + .05, u.q - .34, u.q - .26); g.col('#1b2733').mat(T.GLASS, .08, .85); g.box(mid, -HL(u.q), HL(u.q), u.h - 2.6, u.h - 1.2, u.q - .1, u.q - .04, 'h'); }
        const bq = d.upper ? d.upper.q + d.upper.rows * 1.05 : D, bh = d.upper ? d.upper.h + d.upper.rows * .56 : top, hb = HL(bq) + .01; g.col('#dfe0de').mat(T.CLOTH, .7, 0); g.box(mid, -hb, hb, bh - 2.4, bh + 1.1, bq + .22, bq + .26); g.col('#ffffff').mat(T.AD, .5, 0, w.id(d.ban)); g.sign(mid, -hb, hb, bh - 1.35, bh - .07, bq + .275, 1);
        if (d.roof) { const [r0, r1, rd] = d.roof, q1 = bq + .8, q0 = q1 - rd, k0 = HL(q0) + .01, k1 = HL(q1) + .01; g.col('#eceae4').mat(T.CLOTH, .55, 0); g.fquad(mid, [k0, r0 + .22, q0], [-k0, r0 + .22, q0], [-k1, r1 + .22, q1], [k1, r1 + .22, q1]); g.col('#23272b', .8).mat(T.CLOTH, .7, 0); g.fquad(mid, [-k0, r0, q0], [k0, r0, q0], [k1, r1, q1], [-k1, r1, q1]); g.col(d.base).mat(T.PLAIN, .5, 0); g.box(mid, -k0, k0, r0 - .32, r0 + .36, q0 - .12, q0, ''); g.box(mid, -k1, k1, r1 - .02, r1 + .25, q1, q1 + .06); g.col(STEEL).mat(T.PLAIN, .5, .7); for (const a of [-hb + .1]) { g.bar(mid, [a, bh - .4, bq + .1], [a, r1, bq + .1], .06, 6); g.bar(mid, [a, r0 - .3, q0 + .1], [a, r1 - .25, q1 - .1], .05, 5); g.bar(mid, [a, bh + 1.2, bq + .1], [a, r0 - .15, q0 + rd * .45], .045, 5); } }
        if (b === 0 || b === bays - 1) { const a = b === 0 ? -Math.max(hl, HL(D)) : Math.max(hl, HL(D)), sg = b === 0 ? -1 : 1; g.col('#2456a8').mat(T.CLOTH, .7, 0); const X = a + sg * .06; const pan = (q0: number, q1: number, h0: number, h1: number, h2: number) => sg < 0 ? g.fquad(mid, [X, -.2, q0], [X, -.2, q1], [X, h2, q1], [X, h1, q0]) : g.fquad(mid, [X, -.2, q1], [X, -.2, q0], [X, h1, q0], [X, h2, q1]); pan(-.3, D, 0, d.h0 + .6, top + 1); if (d.upper) pan(d.upper.q, d.upper.q + d.upper.rows * 1.05, 0, d.upper.h + .8, d.upper.h + d.upper.rows * .56 + 1); const [cell, k] = d.sign.split(':'), kk = +k, u0 = (kk % 2) * .5, v0 = kk < 2 ? .5 : 0; g.col('#ffffff').mat(T.AD, .45, 0, w.id(cell)); const y0 = 1.2, Q = D * .55, W = 2.4; g.signA(mid, Q - W, Q + W, y0, y0 + 1.2, X + sg * .02, sg as 1 | -1, u0 + .005, v0 + .02, u0 + .495, v0 + .48); }
      }
      w.add(g, `stand-${d.name}-${b0}`);
    }
  }
}
/** one sloped tier of a bay: decking, risers, seats (as instances), stair every third bay, front rail; also places the people */
function tier(w: Works, g: Geo, f: Fr, HL: (q: number) => number, rows: number, h0: number, rise: number, dep: number, q0: number, d: StandDef, stair: boolean, b: number) {
  const px = Math.atan2(-f.qx, -f.qz); for (let r = 0; r < rows; r++) {
    const y = h0 + r * rise, q = q0 + r * dep, hl = Math.max(HL(q), HL(q + dep)); g.col(r % 2 ? '#8b8f91' : '#92969a', .8).mat(T.PLAIN, .62, .55); g.box(f, -hl, hl, y - .05, y, q, q + dep, 'qhaAQ'); g.ao(.45); g.fquad(f, [hl, y - rise, q], [-hl, y - rise, q], [-hl, y, q], [hl, y, q]);
    const gap = stair ? .62 : 0, span = 2 * hl; const cnt = Math.floor((span - 2 * gap) / .55); for (let i = 0; i < cnt; i++) { let a = -hl + .02 + (i + .5) * ((span - 2 * gap - .04) / cnt); if (stair && a > -gap) a += 2 * gap; const x = f.x + f.ax * a + f.qx * (q + dep * .60), z = f.z + f.az * a + f.qz * (q + dep * .60), yy = f.y + y; w.seats.push([x, yy, z, px]); if (hash(b * 977 + r * 61 + i, d.name.charCodeAt(0)) < d.crowd) w.people.push([x - f.qx * .06, yy, z - f.qz * .06, px, 'seat']); }
    if (stair) { g.col('#a9adaf', .9).mat(T.PLAIN, .55, .6); g.box(f, -gap + .05, gap - .05, y - .02, y + rise / 2, q + dep / 2, q + dep, 'hQ'); if (r % 2 === 0) for (const a of [-gap, gap]) { g.bar(f, [a, y, q + .1], [a, y + 1, q + .1], .02, 4); if (r + 2 <= rows) g.bar(f, [a, y + 1, q + .1], [a, y + 1 + 2 * rise, q + .1 + 2 * dep], .02, 4); } }
  }
  const hl = HL(q0); g.col('#c9ccce').mat(T.PLAIN, .45, .7); for (const h of [.5, 1.02]) g.bar(f, [-hl, h0 + h, q0 - .3], [hl, h0 + h, q0 - .3], .024, 5); for (const a of [-hl, 0]) g.bar(f, [a, h0 - .3, q0 - .3], [a, h0 + 1.02, q0 - .3], .024, 5); g.col('#7f8385', .8).mat(T.PLAIN, .6, .6); g.box(f, -hl, hl, h0 - .06, h0, q0 - .36, q0, 'aA');
}
