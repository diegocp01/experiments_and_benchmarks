// @ts-nocheck
import * as THREE from 'three/webgpu';
import type { Ctx, GameModule } from '../core/types.ts';
import { cityMaterials, setFrame, FADE, KITD, TREED } from './materials.ts';

const TYPES = { f4: Float32Array, f2: Uint16Array, u4: Uint32Array, i2: Int16Array, u2: Uint16Array, u1: Uint8Array, i1: Int8Array } as const;
/** metres (at 50 degrees field of view) up to which are drawn: balconies and awnings, ledges and roof parts, furniture, real windows, trees, shrubs, trees with small leaves */
const RANGE = { race: [50, 34, 16, 27, 400, 60, 28], free: [150, 108, 62, 84, 900, 200, 90], air: [95, 60, 0, 40, 1500, 160, 60] }, CG = 50;

/**
 * Monaco: terrain, streets, ~4300 real buildings with facades, balconies, roofs and the mountains behind. Everything is precomputed in assets-src/city.
 * Meshes are sorted by where they can be seen from (class 0 racing cameras, 1 balcony, dive and trackside cameras, 2 only from the air);
 * shadows come from separate low stand-ins on the static shadow layer, so detail levels never change them.
 */
export class City implements GameModule {
  name = 'city'; root = new THREE.Group(); ready = false; private J: any; private S: Record<string, any> = {}; private bld!: THREE.DataTexture; private index = new Map<number, number>(); private hidden = new Set<number>(); mats: any;
  private sets: THREE.Object3D[][] = [[], [], []]; private zone = -1; private cells: any[] = []; private chunks: any[] = [];

  /** hide buildings (OSM ids) that another module replaces. Works before and after init, false brings them back. */
  exclude(ids: number[], hide = true) { for (const i of ids) hide ? this.hidden.add(i) : this.hidden.delete(i); if (this.bld) this.applyHidden(ids); }
  private applyHidden(ids: Iterable<number>) { const d = this.bld.image.data as Float32Array; for (const id of ids) { const i = this.index.get(id); if (i !== undefined) d[i * 32 + 28] = this.hidden.has(id) ? 0 : 1; } this.bld.needsUpdate = true; }

  async init(ctx: Ctx) {
    const A = ctx.assets, P = 'assets/city/', arr = { repeat: 1, aniso: 8 }; const [J, TJ, B, TB, ma, mn, fa, fm, fn, gr, gm, mid, far, xfar] = await Promise.all([A.json(P + 'city2.json'), A.json(P + 'terrain.json'), A.bin(P + 'city2.bin'), A.bin(P + 'terrain.bin'), A.texture(P + 'mat_a.ktx2', { ...arr, srgb: true }), A.texture(P + 'mat_n.ktx2', arr), A.texture(P + 'fac_a.ktx2', { aniso: 8, srgb: true }), A.texture(P + 'fac_m.ktx2', { aniso: 8 }), A.texture(P + 'fac_n.ktx2', { aniso: 8 }), A.texture(P + 'ground.ktx2', { srgb: true, aniso: 12 }), A.texture(P + 'ground_m.ktx2', { aniso: 4 }), A.texture(P + 'mid.ktx2', { srgb: true }), A.texture(P + 'far.ktx2', { srgb: true }), A.texture(P + 'xfar.ktx2', { srgb: true })]);
    this.J = { ...J, terrain: TJ }; for (const k in J.sections) { const [o, n, t] = J.sections[k]; this.S[k] = new TYPES[t](B, o, n); } const S = this.S; const lists = this.cellLists(); J.ids.forEach((id, i) => this.index.set(id, i));
    const tex = (d, w, type, fmt = THREE.RGBAFormat) => { const h = Math.ceil(d.length / 4 / w), n = w * h * 4; if (d.length < n) { const q = new d.constructor(n); q.set(d); d = q; } const t = new THREE.DataTexture(d, w, h, fmt, type); t.needsUpdate = true; return t; };
    const col = new Float32Array(S.bld); for (let i = 0; i < col.length; i += 32) { /* slightly darker and a little stronger, bright walls less than dark ones */ const l = Math.max(.02, col[i] * .3 + col[i + 1] * .59 + col[i + 2] * .11), f = Math.pow(l, .38); for (let k = 0; k < 3; k++) col[i + k] = col[i + k] * f * Math.pow(col[i + k] / l, .1); }
    { /* light walls, balcony slabs and trim: lime plaster and limestone in every shade between white and golden cream, never paper white */ const st = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); }, T = [1.17, 1.015, .72]; for (let b = 0; b * 32 < col.length; b++) for (const q of [0, 1, 5]) { const i = b * 32 + q * 4, l = col[i] * .3 + col[i + 1] * .59 + col[i + 2] * .11, m = st(.12, .32, l) * (.38 + .57 * ((b * .6180339) % 1)) * (q === 1 ? .8 : 1), d = 1 - .24 * st(.34, .66, l); for (let k = 0; k < 3; k++) col[i + k] = (col[i + k] * (1 - m) + l * T[k] * m) * d; } }
    this.bld = tex(col, 512, THREE.FloatType); this.applyHidden(this.hidden); const T = { ma, mn, fa, fm, fn, gr, gm, mid, far, xfar, bld: this.bld, runs: tex(S.runs, 1024, THREE.FloatType), cells: tex(S.cells, 1024, THREE.UnsignedByteType), kit: tex(S.kit, 1024, THREE.HalfFloatType) }; const M = (this.mats = cityMaterials(T, J));
    this.root.name = 'city'; this.root.userData.static = true; const add = (g, m, name, cls = -1) => { const o = new THREE.Mesh(g, m); o.name = name; o.castShadow = false; o.receiveShadow = true; o.matrixAutoUpdate = false; this.root.add(o); if (cls >= 0) this.sets[cls].push(o); return o; };
    this.terrain(TB, M, add); this.walls(M, add); this.roofs(M, add); this.shadows(M, add); this.kit(M, add);
    for (const l of lists) for (const [q, m] of [[l.a, M.kit], [l.b, M.rail]]) if (q.length) this.cells.push({ mesh: this.kitMesh(M, add, q, 'cells', l.lo, l.hi, m), lo: l.lo, hi: l.hi, id: l.id });
    ctx.scene.add(this.root); this.ready = true;
  }
  private terrain(TB, M, add) {
    for (const t of this.J.terrain) {
      const q = new Int16Array(TB, t.off, t.nv * 4), n = new Int8Array(TB, t.off + t.nv * 8, t.nv * 4), io = t.off + t.nv * 12, idx = t.i32 ? new Uint32Array(TB, io, t.ni) : new Uint16Array(TB, io, t.ni); const p = new Float32Array(t.nv * 3), st = new Float32Array(t.nv); for (let i = 0; i < t.nv; i++) { p[i * 3] = q[i * 4] * t.s + t.o[0]; p[i * 3 + 1] = q[i * 4 + 1] * t.s + t.o[1]; p[i * 3 + 2] = q[i * 4 + 2] * t.s + t.o[2]; st[i] = q[i * 4 + 3]; }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.BufferAttribute(n, 4, true)); g.setAttribute('steep', new THREE.BufferAttribute(st, 1)); g.setIndex(new THREE.BufferAttribute(idx, 1)); g.computeBoundingSphere(); add(g, t.kind === 'inner' ? M.ground : t.kind === 'mid' ? M.mid : t.kind === 'far' ? M.far : M.xfar, 'terrain_' + t.name, t.c ?? 0);
    }
  }
  private walls(M, add) {
    const Q = this.S.quads; this.J.wallTiles.forEach(([q0, n, c], ti) => {
      const p = new Float32Array(n * 12), nr = new Float32Array(n * 12), w = new Float32Array(n * 8), I = new Uint32Array(n * 6); for (let i = 0; i < n; i++) { const o = (q0 + i) * 11, ax = Q[o], az = Q[o + 1], bx = Q[o + 2], bz = Q[o + 3], y0 = Q[o + 4], y1 = Q[o + 5], u0 = Q[o + 6], u1 = Q[o + 7], r = Q[o + 8], na = Q[o + 9], nb = Q[o + 10]; p.set([ax, y0, az, bx, y0, bz, bx, y1, bz, ax, y1, az], i * 12); const sa = -Math.sin(na), ca = Math.cos(na), sb = -Math.sin(nb), cb = Math.cos(nb); nr.set([sa, 0, ca, sb, 0, cb, sb, 0, cb, sa, 0, ca], i * 12); w.set([u0, r, u1, r, u1, r, u0, r], i * 8); const v = i * 4; I.set([v, v + 1, v + 2, v, v + 2, v + 3], i * 6); }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nr, 3)); g.setAttribute('wa', new THREE.BufferAttribute(w, 2)); g.setIndex(new THREE.BufferAttribute(I, 1)); g.computeBoundingSphere(); add(g, M.wall, 'walls' + ti, c);
    });
  }
  private roofs(M, add) {
    const { rpos, ruv, rnor, rb, ridx } = this.S; this.J.roofTiles.forEach(([ox, oy, oz, v0, nv, i0, ni, c, sp, su], ti) => { /* sp, su: metres per step of the 16-bit positions and texture coordinates of this tile */
      const p = new Float32Array(nv * 3), a = new Float32Array(nv * 4), ao = new Float32Array(nv), n = new Float32Array(nv * 3); for (let i = 0; i < nv; i++) { const s = (v0 + i) * 4; p[i * 3] = rpos[s] * sp + ox; p[i * 3 + 1] = rpos[s + 1] * sp + oy; p[i * 3 + 2] = rpos[s + 2] * sp + oz; a[i * 4] = ruv[(v0 + i) * 2] * su; a[i * 4 + 1] = ruv[(v0 + i) * 2 + 1] * su; a[i * 4 + 2] = rpos[s + 3]; a[i * 4 + 3] = rb[v0 + i]; n[i * 3] = rnor[s] / 127; n[i * 3 + 1] = rnor[s + 1] / 127; n[i * 3 + 2] = rnor[s + 2] / 127; ao[i] = rnor[s + 3] / 127; }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.BufferAttribute(n, 3)); g.setAttribute('ra', new THREE.BufferAttribute(a, 4)); g.setAttribute('rao', new THREE.BufferAttribute(ao, 1)); g.setIndex(new THREE.BufferAttribute(ridx.slice(i0, i0 + ni), 1)); g.computeBoundingSphere(); add(g, M.roof, 'roofs' + ti, c);
    });
  }
  /** what casts shadows: walls turned away from the sun, balcony slabs, awnings, steep ground and simple crowns. On the static shadow layer only. */
  private shadows(M, add) {
    const { spos, sidx } = this.S; this.J.shTiles.forEach(([ox, oy, oz, v0, nv, i0, ni], ti) => { const p = new Float32Array(nv * 3), w = new Float32Array(nv); for (let i = 0; i < nv; i++) { const s = (v0 + i) * 4; p[i * 3] = spos[s] / 50 + ox; p[i * 3 + 1] = spos[s + 1] / 50 + oy; p[i * 3 + 2] = spos[s + 2] / 50 + oz; w[i] = spos[s + 3] < -5000 ? (spos[s + 3] + 10000) / 100 : spos[s + 3]; } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('sw', new THREE.BufferAttribute(w, 1)); g.setIndex(new THREE.BufferAttribute(sidx.slice(i0, i0 + ni), 1)); g.computeBoundingSphere(); const o = add(g, M.shadow, 'shadow' + ti); o.castShadow = true; o.receiveShadow = false; o.layers.set(7); });
  }
  private kitMesh(M, add, list: number[], name, lo, hi, mat) {
    const n = list.length / 12, d = new THREE.InstancedInterleavedBuffer(new Float32Array(list), 12), g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(this.J.cl * 9), 3)); g.setAttribute('iA', new THREE.InterleavedBufferAttribute(d, 4, 0)); g.setAttribute('iB', new THREE.InterleavedBufferAttribute(d, 4, 4)); g.setAttribute('iC', new THREE.InterleavedBufferAttribute(d, 4, 8)); g.instanceCount = n;
    g.boundingSphere = new THREE.Sphere(new THREE.Vector3((lo[0] + hi[0]) / 2, (lo[1] + hi[1]) / 2, (lo[2] + hi[2]) / 2), Math.hypot(hi[0] - lo[0], hi[1] - lo[1], hi[2] - lo[2]) / 2); const o = add(g, mat, name); o.visible = false; if (mat === M.rail) o.renderOrder = 2; return o;
  }
  private box() { return { lo: [1e9, 1e9, 1e9], hi: [-1e9, -1e9, -1e9] }; }
  private grow(b, x, y, z, r, h) { b.lo[0] = Math.min(b.lo[0], x - r); b.lo[1] = Math.min(b.lo[1], y - .5); b.lo[2] = Math.min(b.lo[2], z - r); b.hi[0] = Math.max(b.hi[0], x + r); b.hi[1] = Math.max(b.hi[1], y + h); b.hi[2] = Math.max(b.hi[2], z + r); }
  /** real window geometry for every bay near the circuit, unpacked from the same cell map the wall shader reads */
  private cellLists() {
    const { runs: R, rp, rpts: Pt, cells: C } = this.S, J = this.J, stone = J.names.indexOf('stone'), D = J.bake.map(([m, t]) => [...J.kit[m], t]); const G = new Map<number, any>(); const n = rp.length / 2;
    for (let r = 0; r < n; r++) {
      const o = r * 16, nb = R[o + 1], nr = R[o + 2]; if (!R[o + 11] || !nb || !nr) { R[o + 15] = 0; continue; } const s0 = rp[r * 2] * 3, m = rp[r * 2 + 1], base = R[o], bi = R[o + 3], gz = R[o + 4], g = R[o + 5], fh = R[o + 6], mg = R[o + 7], bw = R[o + 9], nbase = R[o + 10]; const at = (u) => { let q = 0; while (q < m - 2 && Pt[s0 + (q + 1) * 3 + 2] < u) q++; const a = s0 + q * 3, l = Math.max(1e-4, Pt[a + 5] - Pt[a + 2]), t = (u - Pt[a + 2]) / l; return [Pt[a] + (Pt[a + 3] - Pt[a]) * t, Pt[a + 1] + (Pt[a + 4] - Pt[a + 1]) * t]; };
      const mid = at(R[o + 8] / 2), k = Math.floor((mid[0] + 1200) / CG) * 1000 + Math.floor((mid[1] + 1300) / CG); let c = G.get(k); if (!c) { if (G.size >= 398) { R[o + 15] = 0; continue; } G.set(k, (c = { ...this.box(), a: [], b: [], id: G.size + 1 })); } R[o + 15] = c.id;
      for (let b = 0; b < nb; b++) {
        const u0 = mg + b * bw, p = at(u0), q = at(u0 + bw), a = Math.atan2(q[1] - p[1], q[0] - p[0]), w = Math.hypot(q[0] - p[0], q[1] - p[1]); for (let f = 0; f < nr; f++) {
          const ci = (base + f * nb + b) * 4, l = C[ci]; if (!l || l === stone) continue; const k2 = f - nbase, y = gz + (k2 <= 0 ? k2 * fh : g + (k2 - 1) * fh), H = k2 === 0 ? g : fh, [c0, cn, , d0, dn, t] = D[l], fl = C[ci + 1], fl2 = c.id + (fl & 1 ? .25 : 0) + (k2 === 0 && g > fh + .4 ? .5 : 0), code = Math.round((y - gz + 64) * 64) + t * .99; this.grow(c, p[0], y, p[1], 1.5 + w, H);
          for (let z = 0; z < cn; z++) c.a.push(p[0], y, p[1], c0 + z, a, fl & 2 ? -w : w, H, u0, code, bi, C[ci + 2], fl2); for (let z = 0; z < dn; z++) c.b.push(p[0], y, p[1], d0 + z, a, fl & 2 ? -w : w, H, u0, code, bi, C[ci + 2], fl2);
        }
      }
    } return [...G.values()];
  }
  /** instanced pieces, in 100 m blocks. Each block is sorted from coarse to fine, so a detail level is just a shorter instance count. */
  private kit(M, add) {
    const { ipos, idim, imod, ibld } = this.S, J = this.J, cl = J.mods.map((m) => J.kit[m]), near = J.mods.map((m) => J.kit[m + 'n'] ?? (/^(palm|shrub)/.test(m) ? J.kit[m] : null)); const G = new Map<string, any>(), n = ibld.length;
    for (let i = 0; i < n; i++) {
      const g = imod[i * 4 + 2], s = g < 3 ? 100 : 400, x = ipos[i * 3], y = ipos[i * 3 + 1], z = ipos[i * 3 + 2], k = g === 3 ? 'm' : (g < 3 ? 'k' : g === 6 ? 'u' : 't') + Math.floor((x + 1200) / s) + '_' + Math.floor((z + 1300) / s); let c = G.get(k); if (!c) G.set(k, (c = { ...this.box(), a: [], b: [], na: [0, 0, 0], nb: [0, 0, 0], kind: k[0] }));
      const [c0, cn, , d0, dn] = cl[imod[i * 4]], w = idim[i * 4 + 1] / 100, h = idim[i * 4 + 2] / 100, d = (idim[i * 4 + 3] / 100) * (g > 3 ? -1 : 1); this.grow(c, x, y, z, Math.max(3, Math.min(60, w + Math.abs(d))), Math.max(3, h * 1.1)); for (let q = 0; q < cn; q++) c.a.push(x, y, z, c0 + q, idim[i * 4] / 1e4, w, h, d, (imod[i * 4 + 3] / 255) * .99, ibld[i], imod[i * 4 + 1], 0); for (let q = 0; q < dn; q++) c.b.push(x, y, z, d0 + q, idim[i * 4] / 1e4, w, h, d, (imod[i * 4 + 3] / 255) * .99, ibld[i], imod[i * 4 + 1], 0);
      /* trees exist twice: coarse in the large blocks (negative depth) and with small leaves in 100 m blocks (negative height); the shader shows one of them by the distance of each tree */ if (g > 3 && near[imod[i * 4]]) { const [n0, nn] = near[imod[i * 4]], k2 = 'n' + Math.floor((x + 1200) / 100) + '_' + Math.floor((z + 1300) / 100); let f = G.get(k2); if (!f) G.set(k2, (f = { ...this.box(), a: [], b: [], na: [0, 0, 0], nb: [0, 0, 0], kind: 'n' })); this.grow(f, x, y, z, Math.max(3, w - d), Math.max(3, h * 1.1)); for (let q = 0; q < nn; q++) f.a.push(x, y, z, n0 + q, idim[i * 4] / 1e4, w, -h, -d, 0, ibld[i], imod[i * 4 + 1], 0); f.na.fill(f.a.length / 12); }
      for (let q = g < 3 ? g : g === 5 ? 1 : 0; q < 3; q++) { c.na[q] = c.a.length / 12; c.nb[q] = c.b.length / 12; }
    }
    for (const c of G.values()) { const e: any = { lo: c.lo, hi: c.hi, kind: c.kind, na: c.na, nb: c.nb }; if (c.a.length) e.a = this.kitMesh(M, add, c.a, 'kit_' + c.kind, c.lo, c.hi, M.kit); if (c.b.length) e.b = this.kitMesh(M, add, c.b, 'rail_' + c.kind, c.lo, c.hi, M.rail); if (c.kind === 'm') { if (e.a) e.a.visible = true; if (e.b) e.b.visible = true; } else this.chunks.push(e); }
  }
  /** 0 = camera of a racing car, 1 = balcony, dive or trackside, 2 = anywhere else */
  private where(p) { let b = 1e9, y = 0; for (const q of this.J.zone) { const d = (q[0] - p.x) ** 2 + (q[2] - p.z) ** 2; if (d < b) { b = d; y = q[1]; } } const h = p.y - y; if (b < 196 && h < 5.2) return 0; if (b < 484 && h < 14) return 1; for (const q of this.J.dive) if ((q[0] - p.x) ** 2 + (q[1] - p.y) ** 2 + (q[2] - p.z) ** 2 < 256) return 1; return 2; }
  update(ctx: Ctx) {
    if (!this.ready) return; const cam = ctx.camera as THREE.PerspectiveCamera, e = cam.matrixWorld.elements, px = e[12], py = e[13], pz = e[14], z = Math.min(2.8, Math.max(.62, .4663 / Math.tan((cam.fov * Math.PI) / 360))), w = this.where((P.x = px, P.y = py, P.z = pz, P)), D = ctx.state?.phase === 'race' ? RANGE.race : w > 1 ? RANGE.air : RANGE.free; setFrame(ctx.frame ?? 0); KITD.value = D[0] * z; TREED.value = D[6] * z;
    if (w !== this.zone) { this.zone = w; for (let c = 0; c < 3; c++) for (const o of this.sets[c]) o.visible = c <= w; }
    for (const c of this.chunks) { const dx = Math.max(c.lo[0] - px, px - c.hi[0], 0), dy = Math.max(c.lo[1] - py, py - c.hi[1], 0), dz = Math.max(c.lo[2] - pz, pz - c.hi[2], 0), d = Math.sqrt(dx * dx + dy * dy + dz * dz) / z; const l = c.kind === 'n' ? (d < D[6] ? 2 : -1) : c.kind === 'k' ? (d < D[2] ? 2 : d < D[1] ? 1 : d < D[0] ? 0 : -1) : c.kind === 'u' && w < 2 ? -1 : d < D[5] ? 2 : d < D[4] ? 0 : -1; if (c.a) { const n = l < 0 ? 0 : c.na[l]; c.a.visible = n > 0; c.a.geometry.instanceCount = n; } if (c.b) { const n = l < 0 ? 0 : c.nb[l]; c.b.visible = n > 0; c.b.geometry.instanceCount = n; } }
    const F = FADE.array, r = D[3] * z; for (const c of this.cells) { const dx = Math.max(c.lo[0] - px, px - c.hi[0], 0), dy = Math.max(c.lo[1] - py, py - c.hi[1], 0), dz = Math.max(c.lo[2] - pz, pz - c.hi[2], 0), f = Math.min(1, Math.max(0, (r - Math.sqrt(dx * dx + dy * dy + dz * dz)) / 14)); F[c.id] = f; c.mesh.visible = f > 0; }
  }
  dispose() { this.root.traverse((o: any) => o.geometry?.dispose()); this.root.removeFromParent(); }
}
const P = { x: 0, y: 0, z: 0 };
