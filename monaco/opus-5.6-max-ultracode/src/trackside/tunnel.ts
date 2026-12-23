import type { Track } from '../track/Track.ts';
import { Geo, T, frameAt, hash, type Fr } from './geo.ts';
/** lamp list for the lighting: x y z, linear colour r g b, direction the lamp faces */
export interface Lamp { p: [number, number, number]; c: [number, number, number]; d: [number, number, number] }
const AMBER = '#ffb45c', COOL = '#dfeaff', AMB: [number, number, number] = [1, .46, .11], COO: [number, number, number] = [.74, .83, 1];
export const TUN = { h: 5.15, mod: 5.38, top: 6.15 };
/** Tunnel from t.tunnel[0] to t.tunnel[1]: tiled land wall (right), open columns to the sea (left), ceiling, hull, portals. Built in parts of `per` modules. */
export function buildTunnel(t: Track, cells: Map<string, number>, part: (g: Geo, s0: number, s1: number) => void, lamps: Lamp[]) {
  const [S0, S1] = t.tunnel, nm = Math.round((S1 - S0) / TUN.mod), L = (S1 - S0) / nm, per = 11, A = {} as Fr, B = {} as Fr; const bl = (s: number) => t.at('bl', s), br = (s: number) => t.at('br', s);
  const F = (s: number, n: number, h: number) => { const f = t.pos(s, n, 0, { x: 0, y: 0, z: 0 }); return [f.x, t.y(s, 0) + h, f.z]; };
  for (let m0 = 0; m0 < nm; m0 += per) {
    const g = new Geo(), m1 = Math.min(nm, m0 + per);
    /** quad along the road between two lateral/height points a -> b; front side is to the left of a->b seen in driving direction */
    const sk = (s0: number, s1: number, a: [number, number], b: [number, number], wa: (s: number) => number, wb: (s: number) => number, v0: number, v1: number) => { const p = F(s0, wa(s0) + a[0], a[1]), q = F(s1, wa(s1) + a[0], a[1]), r = F(s1, wb(s1) + b[0], b[1]), z = F(s0, wb(s0) + b[0], b[1]); g.quad(q[0], q[1], q[2], p[0], p[1], p[2], z[0], z[1], z[2], r[0], r[1], r[2], s1 - S0, v0, s0 - S0, v1); };
    const R = (s: number) => -br(s), LF = (s: number) => bl(s);
    for (let m = m0; m < m1; m++) {
      const s0 = S0 + m * L, s1 = s0 + L, H = TUN.h, open = m > 2 && m < nm - 1 && m % 9 !== 4, gar = [7, 8, 25, 26, 46].includes(m), rw = -.46;
      // land wall: concrete plinth, tiles, dark strips, service duct
      const half = [s0, s0 + L / 2, s1]; g.col('#a8a294', .8).mat(T.CONCRETE, .8);
      for (let j = 0; j < 2; j++) { const a = half[j], b = half[j + 1];
        g.col('#8f897c', .62).mat(T.CONCRETE, .8); sk(a, b, [rw + .22, .0], [rw + .22, .30], R, R, 0, .3); g.ao(.7); sk(a, b, [rw + .22, .30], [rw, .30], R, R, 0, .22); g.ao(.55); sk(a, b, [.35, -.02], [rw + .22, .0], R, R, 0, .8);
        if (!gar) { g.col('#d9d3c0', .86).mat(T.TILE, .22); sk(a, b, [rw, .30], [rw, 2.4], R, R, .3, 2.4); g.ao(.92); sk(a, b, [rw, 2.4], [rw, 4.16], R, R, 2.4, 4.16); }
        g.col('#77746c', .62).mat(T.CONCRETE, .8); sk(a, b, [rw, 4.16], [rw, H], R, R, 4.16, H);
        g.col('#8a867b', .72).mat(T.CONCRETE, .82); sk(a, b, [rw, H], [0, H], R, (s) => 0, 0, br(a)); sk(a, b, [0, H], [1.55, H], () => 0, LF, br(a), br(a) + bl(a) + 1.5); // ceiling
        g.col('#c9c1ac', .8).mat(T.CONCRETE, .8); sk(a, b, [.34, 1.02], [.34, .0], LF, LF, 1.02, 0); g.ao(.95); sk(a, b, [.66, 1.04], [.34, 1.02], LF, LF, 0, .32); g.ao(.55).mat(T.CONCRETE, .8); sk(a, b, [.34, .0], [-.35, -.02], LF, LF, 0, .7); g.ao(.9); sk(a, b, [.66, -.6], [.66, 1.04], LF, LF, 0, 1.6); // sea parapet
        g.col('#a39d90', .8).mat(T.CONCRETE, .82); sk(a, b, [.42, H], [.42, 3.86], LF, LF, H, 3.86); g.ao(.7); sk(a, b, [.42, 3.86], [1.55, 3.86], LF, LF, 0, 1.1); if (!open) { g.ao(.78); sk(a, b, [.44, 3.86], [.44, 1.02], LF, LF, 3.86, 1.02); }
        // hull: roof, land side, sea side fascia
        g.col('#b7b09f', 1).mat(T.CONCRETE, .85); const O = TUN.top; sk(a, b, [1.60, O], [rw - .8, O], LF, R, 0, 14); sk(a, b, [rw - .8, O], [rw - .8, -1], R, R, 0, 7); sk(a, b, [1.55, 3.86], [1.60, O], LF, LF, 0, 2.3); if (!open) sk(a, b, [.70, 1.02], [.70, 3.9], LF, LF, 0, 2.9);
      }
      // steel strips, column, ceiling joint
      for (let j = 0; j < 4; j++) { const s = s0 + (L * j) / 4; frameAt(t, s, -(br(s) - rw), -1, 0, A); g.col('#34373a', .9).mat(T.PLAIN, .42, .6); if (!gar || j === 0) g.box(A, -.04, .04, .3, 4.16, -.026, .02, 'Qh'); }
      { frameAt(t, s0, bl(s0) + .42, 1, 0, A); g.col('#b9b2a2', .85).mat(T.CONCRETE, .8); g.box(A, -.42, .42, 0, 3.9, .0, .62, 'Hh'); g.col('#2d2d2c', .6).mat(T.PLAIN, .9); for (const s of [s0, s0 + L / 2]) { const p = F(s - .012, -br(s) + rw, TUN.h - .004), q = F(s + .012, -br(s) + rw, TUN.h - .004), r = F(s + .012, bl(s) + .42, TUN.h - .004), z = F(s - .012, bl(s) + .42, TUN.h - .004); g.quad(q[0], q[1], q[2], p[0], p[1], p[2], z[0], z[1], z[2], r[0], r[1], r[2]); } }
      if (gar) { // recessed roller shutter with orange frame
        g.col('#6d6f70', .7).mat(T.LOUVRE, .5, .5); sk(s0, s1, [rw - .62, 0], [rw - .62, 4.16], R, R, 0, 4.16); g.col('#8f897c', .6).mat(T.CONCRETE, .8); sk(s0, s1, [rw - .62, 4.16], [rw, 4.16], R, R, 0, .6); frameAt(t, s0 + .1, -(br(s0) - rw), -1, 0, A); g.box(A, -.14, .14, 0, 4.16, 0, .64, 'Qh'); frameAt(t, s1 - .1, -(br(s1) - rw), -1, 0, B); g.box(B, -.14, .14, 0, 4.16, 0, .64, 'Qh'); }
      // cable tray, pipes and lamp rail along the top of the wall
      frameAt(t, s0 + L / 2, -(br(s0 + L / 2) - rw), -1, 0, A); const cu = t.at('k', s0) * L * L / 8; g.col('#5d6163', .8).mat(T.PLAIN, .5, .7); g.box(A, -L / 2, L / 2, 4.22, 4.27, -.16 - cu, .02, 'aAQ'); g.col('#3a3b3c', .7).mat(T.PLAIN, .6, .1); for (const [h, q, r] of [[4.31, -.10, .028], [4.31, -.04, .02], [4.98, -.12, .045]]) g.bar(A, [-L / 2, h, q - cu], [L / 2, h, q - cu], r, 5); g.col('#64676a', .7).mat(T.PLAIN, .5, .7); g.bar(A, [-L / 2, 4.60, -.30 - cu], [L / 2, 4.60, -.30 - cu], .022, 5);
      frameAt(t, s0 + L / 2, bl(s0 + L / 2), 1, 0, B); g.col('#7d7f7e', .75).mat(T.PLAIN, .5, .6); g.box(B, -L / 2, L / 2, 4.55, 4.92, -.95 - cu, -.45 - cu, 'aA'); if (m % 6 === 2) { g.col('#6a6d6e', .8); const p = F(s0 + 2, -.6, 4.72), q = F(s0 + 4.6, -.6, 4.72); g.tube(p[0], p[1], p[2], q[0], q[1], q[2], .34, 14, true); g.col('#1a1b1c', .5).mat(T.PLAIN, .9); const c = F(s0 + 1.98, -.6, 4.72), d = F(s0 + 2, -.6, 4.72); g.tube(c[0], c[1], c[2], d[0], d[1], d[2], .27, 14, true); }
      // flood lamps, amber and cool white in turn; both sides near the entrance
      for (let j = 0; j < 4; j++) for (const side of (m < 6 ? [-1, 1] : [-1]) as (1 | -1)[]) {
        const s = s0 + (L * (j + .5)) / 4, w = side < 0 ? br(s) - rw - .30 : bl(s) + .42 - .16, am = (m * 4 + j) % 2 === 0; frameAt(t, s, side * w, side, 0, A); const y = side < 0 ? 4.52 : 4.38, tilt = .62, cs = Math.cos(tilt), sn = Math.sin(tilt), W = .24, V = .17, D = .13; g.col('#2b2d2f', .9).mat(T.PLAIN, .5, .4); const pt = (a: number, v: number, d: number) => [a, y + v * cs - d * sn, -v * sn - d * cs]; // lamp axis points down and towards the road
        const a = pt(-W, -V, D), b = pt(W, -V, D), c = pt(W, V, D), d = pt(-W, V, D), e = pt(-W, -V, 0), f = pt(W, -V, 0), h = pt(W, V, 0), i = pt(-W, V, 0); g.fquad(A, d, c, h, i); g.fquad(A, f, b, a, e); g.fquad(A, e, a, d, i); g.fquad(A, b, f, h, c); g.fquad(A, e, i, h, f); g.box(A, -.02, .02, y, y + .3, .0, .03, ''); const z = .02, a1 = pt(-W + z, -V + z, D + .002), b1 = pt(W - z, -V + z, D + .002), c1 = pt(W - z, V - z, D + .002), d1 = pt(-W + z, V - z, D + .002); g.col(am ? AMBER : COOL).mat(T.LAMP, am ? .62 : .72); g.fquad(A, b1, a1, d1, c1);
        const o = pt(0, 0, D + .05), r2 = (v: number) => Math.round(v * 100) / 100; lamps.push({ p: [r2(A.x + A.qx * o[2]), r2(A.y + o[1]), r2(A.z + A.qz * o[2])], c: am ? AMB : COO, d: [r2(-A.qx * cs), r2(-sn), r2(-A.qz * cs)] });
      }
    }
    // portals
    const portal = (s: number, dir: 1 | -1) => { const a = s, b = s + .9 * dir, lo = Math.min(a, b), hi = Math.max(a, b), stone = dir > 0; g.col(stone ? '#c2bba9' : '#cfc7b4', .95).mat(T.CONCRETE, .82); const f = frameAt(t, (lo + hi) / 2, 0, 1, 0), l = bl(s), r = -br(s) - .46; f.y = t.y(s, 0); g.box(f, -.45, .45, TUN.h - .12, 7.9, r - 1.6, l + 2.4); g.box(f, -.45, .45, -.6, 7.9, r - 2.4, r - .02); g.box(f, -.45, .45, -.6, 7.9, l + 1.3, l + 2.4); g.box(f, -.6, .6, 7.9, 8.15, r - 2.6, l + 2.6); g.col('#ffffff').mat(T.AD, .4, 0, cells.get(dir > 0 ? 'HELIOR' : 'VALDORO')!); const q = .47 * dir, n0 = r + .4, n1 = l + .4; const c = Math.max(2, Math.round((n1 - n0) / 4.6)); for (let i = 0; i < c; i++) { const x0 = n0 + ((n1 - n0) * i) / c, x1 = n0 + ((n1 - n0) * (i + 1)) / c; if (dir > 0) g.fquad(f, [q, 5.55, x0], [q, 5.55, x1], [q, 6.75, x1], [q, 6.75, x0], 0, 0, 1, 1); else g.fquad(f, [q, 5.55, x1], [q, 5.55, x0], [q, 6.75, x0], [q, 6.75, x1], 0, 0, 1, 1); } };
    if (m0 === 0) portal(S0 + .02, -1); if (m1 === nm) { portal(S1 - .02, 1); }
    part(g, S0 + m0 * L, S0 + m1 * L);
  }
}
