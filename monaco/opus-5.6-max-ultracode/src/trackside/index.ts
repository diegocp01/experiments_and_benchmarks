import * as THREE from 'three/webgpu';
import type { Ctx, GameModule } from '../core/types.ts';
import { Geo } from './geo.ts';
import { Barriers, BEAM } from './barriers.ts';
import { buildTunnel, type Lamp } from './tunnel.ts';
import { bridges, stands, type Works } from './works.ts'; import { paddock } from './paddock.ts';
import { pits } from './pits.ts';
import { SEE, see } from '../render/seen.ts'; import { SL } from '../render/SunShadow.ts';
import { loadTex, uber, fenceMaterial, screenMaterial, U, type Tex } from './materials.ts';

interface Cell { c: THREE.Vector3; r: number; near: THREE.Object3D[]; far: THREE.Object3D[]; bolts: THREE.Object3D[]; fence: THREE.Object3D[] }
const PER = 20; // beams per chunk, 81 m

/** the plain version is always there for mirrors and reflections; the main picture and the shadow map take it only where the detailed one is off */
const far = (o: THREE.Object3D, near: boolean) => { see(o, near ? SEE.SIDE : SEE.MAIN | SEE.SIDE); near ? o.layers.disable(SL.STATIC) : o.layers.enable(SL.STATIC); };

/** Barriers, fences, tunnel, bridges, stands, pits and all other things between the road and the city. */
export class Trackside implements GameModule {
  name = 'trackside'; root = new THREE.Group(); cells: Cell[] = []; lamps: Lamp[] = []; barriers!: Barriers; tex!: Tex; mats: Record<string, THREE.Material> = {}; stats: Record<string, number> = {}; works!: Works; screens: THREE.Mesh[] = []; private seatCells: { c: THREE.Vector3; r: number; near: THREE.Object3D; far: THREE.Object3D }[] = []; private last = new THREE.Vector3(1e9, 0, 0); private first = true; lodAt = new THREE.Vector3(1e9, 0, 0);
  async init(ctx: Ctx) {
    const a = ctx.assets, t = ctx.track, T0 = performance.now(); const [tex, bin, site] = await Promise.all([loadTex(a), a.bin('assets/trackside/strip.bin'), a.json('assets/trackside/site.json')]); this.tex = tex; const T1 = performance.now();
    this.root.name = 'trackside'; this.root.userData.static = true; const M = (this.mats = { solid: uber(tex), two: uber(tex, THREE.DoubleSide), fence: fenceMaterial() });
    const B = (this.barriers = new Barriers(t, tex.meta, { rows: site.rows, d: new Float32Array(bin) })); const dome = this.dome();
    for (let k0 = 0; k0 < B.nb; k0 += PER) {
      const k1 = Math.min(B.nb, k0 + PER), near = new Geo(), far = new Geo(), fen = new Geo(), bolts: number[] = [];
      for (const side of [1, -1] as const) for (let k = k0; k < k1; k++) { const b = B.beams[side][k]; B.apron(near, b, true); B.apron(far, b, false); B.rails(near, b, true); B.rails(far, b, false); B.posts(near, b, true); B.posts(far, b, false); B.boards(near, b); B.boards(far, b); B.bolts(b, bolts); B.fence(fen, b, (k - k0) * B.bl); }
      const cell: Cell = { c: new THREE.Vector3(), r: 0, near: [], far: [], bolts: [], fence: [] }; const n = this.mesh(near, M.two, `rail-near-${k0}`), f = this.mesh(far, M.two, `rail-far-${k0}`); cell.near.push(n); cell.far.push(f); cell.c.copy(n.geometry.boundingSphere!.center); cell.r = n.geometry.boundingSphere!.radius;
      if (!fen.empty) { const g = fen.build(), m = new THREE.Mesh(g, M.fence); m.name = `fence-${k0}`; m.renderOrder = 20; m.castShadow = m.receiveShadow = true; this.root.add(m); cell.fence.push(m); }
      cell.bolts.push(this.boltMesh(dome, bolts, M.solid)); for (const o of [...cell.near, ...cell.bolts]) see(o, SEE.MAIN); this.cells.push(cell);
    }
    buildTunnel(t, B.cells, (g) => this.mesh(g, M.two, 'tunnel'), this.lamps); const w: Works = (this.works = { t, B, id: (c) => { const i = B.cells.get(c); if (i === undefined) throw new Error('advert cell ' + c); return i; }, add: (g, n) => this.mesh(g, M.two, n), seats: [], people: [], screens: [] });
    bridges(w); stands(w); pits(w, site); paddock(w); this.seats(w.seats, M.solid); this.makeScreens(w); const T2 = performance.now();
    this.root.traverse((o) => { o.matrixAutoUpdate = false; o.updateMatrix(); }); ctx.scene.add(this.root); this.lod(ctx.camera.position, true); this.stats.load = T1 - T0; this.stats.build = T2 - T1;
  }
  /** turn a finished builder into a mesh under the root */
  mesh(g: Geo, mat: THREE.Material, name: string, shadow = true) { const m = new THREE.Mesh(g.build(), mat); m.name = name; m.castShadow = shadow; m.receiveShadow = true; this.root.add(m); return m; }
  private dome() { const g = new Geo(); g.col('#a9adaf').mat(0, .42, .8); const R = .0185, P = [[R, 0], [R * .93, .0045], [R * .62, .0085], [0, .0102]], n = 7; for (let j = 0; j < 3; j++) { const [r0, h0] = P[j], [r1, h1] = P[j + 1]; let p = -1, q = -1; for (let k = 0; k <= n; k++) { const t = (k / n) * 6.2832, c = Math.cos(t), s = Math.sin(t), sl = [.95, .72, .3, 0]; const nn = (r: number, i: number) => g.vert(c * r, s * r, i ? h1 : h0, c * sl[j + i], s * sl[j + i], Math.sqrt(1 - sl[j + i] ** 2), 0, 0); const a = nn(r0, 0), b = j === 2 ? nn(r1, 1) : nn(r1, 1); if (k) { g.tri(p, a, b); if (j < 2) g.tri(p, b, q); } p = a; q = b; } } return g.build(); }
  private boltMesh(g: THREE.BufferGeometry, d: number[], mat: THREE.Material) {
    const n = d.length / 6, m = new THREE.InstancedMesh(g, mat, n), M = new THREE.Matrix4(), e = M.elements, x0 = d[0], y0 = d[1], z0 = d[2]; for (let i = 0; i < n; i++) { const o = i * 6, nx = d[o + 3], ny = d[o + 4], nz = d[o + 5], h = Math.hypot(nx, ny, nz), ax = nz, az = -nx, l = Math.hypot(ax, az) || 1; const X = ax / l, Z = az / l, N = [nx / h, ny / h, nz / h]; e[0] = X; e[1] = 0; e[2] = Z; e[8] = N[0]; e[9] = N[1]; e[10] = N[2]; e[4] = N[1] * Z; e[5] = N[2] * X - N[0] * Z; e[6] = -N[1] * X; e[12] = d[o] - x0; e[13] = d[o + 1] - y0; e[14] = d[o + 2] - z0; m.setMatrixAt(i, M); }
    m.position.set(x0, y0, z0); m.name = 'bolts'; m.receiveShadow = true; m.computeBoundingSphere(); this.root.add(m); return m;
  }
  /** folding shells near, plain blocks further away; one group per 40 m block */
  private seats(S: number[][], mat: THREE.Material) {
    const shell = (() => { const g = new Geo(), f = { x: 0, y: 0, z: 0, ax: 1, az: 0, qx: 0, qz: 1 }; g.col('#1f56b4', .95).mat(0, .42, 0); const P = [[.21, .40], [.19, .425], [-.10, .405], [-.17, .43], [-.215, .60], [-.225, .78], [-.215, .80]]; for (let i = 0; i + 1 < P.length; i++) { const [z0, h0] = P[i], [z1, h1] = P[i + 1], w = .225, e = i > 3 ? .19 : w, w0 = i > 4 ? .2 : w; g.fquad(f, [w0, h1, z1], [-w0, h1, z1], [-w, h0, z0], [w, h0, z0]); } g.col('#8d9294', .8).mat(0, .5, .6); g.box(f, -.03, .03, 0, .40, -.10, -.04, 'hH'); return g.build(); })();
    const block = (() => { const g = new Geo(), f = { x: 0, y: 0, z: 0, ax: 1, az: 0, qx: 0, qz: 1 }; g.col('#1f56b4', .85).mat(0, .5, 0); g.fquad(f, [-.225, .41, .20], [.225, .41, .20], [.225, .42, -.17], [-.225, .42, -.17]); g.fquad(f, [-.225, .42, -.17], [.225, .42, -.17], [.205, .79, -.22], [-.205, .79, -.22]); g.fquad(f, [.225, .42, -.18], [-.225, .42, -.18], [-.205, .79, -.23], [.205, .79, -.23]); return g.build(); })();
    const cells = new Map<string, number[][]>(); for (const s of S) { const k = `${Math.floor(s[0] / 42)},${Math.floor(s[2] / 42)}`; (cells.get(k) ?? cells.set(k, []).get(k)!).push(s); } const M = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), one = new THREE.Vector3(1, 1, 1), p = new THREE.Vector3();
    for (const L of cells.values()) { const o = L[0], a = new THREE.InstancedMesh(shell, mat, L.length), b = new THREE.InstancedMesh(block, mat, L.length); L.forEach((s, i) => { M.compose(p.set(s[0] - o[0], s[1] - o[1], s[2] - o[2]), q.setFromAxisAngle(up, s[3]), one); a.setMatrixAt(i, M); }); b.instanceMatrix = a.instanceMatrix; for (const m of [a, b]) { m.position.set(o[0], o[1], o[2]); m.receiveShadow = true; m.computeBoundingSphere(); this.root.add(m); } a.name = 'seats'; b.name = 'seats-far'; see(a, SEE.MAIN); this.seatCells.push({ c: a.boundingSphere!.center.clone().add(a.position), r: a.boundingSphere!.radius, near: a, far: b }); }
  }
  private makeScreens(w: Works) {
    for (const s of w.screens) { const g = new THREE.PlaneGeometry(s.w, s.h), m = new THREE.Mesh(g, screenMaterial(this.tex)); m.name = 'screen_' + s.name; const f = s.f; m.position.set(f.x + f.qx * -.01, f.y + s.y + s.h / 2, f.z + f.qz * -.01); m.rotation.y = Math.atan2(-f.qx, -f.qz); m.renderOrder = 1; this.root.add(m); this.screens.push(m); }
  }
  /** show a live picture on all big screens (or those whose name contains `which`); null returns to the idle card */
  setScreenTexture(tex: THREE.Texture | null, which = '') { for (const m of this.screens) if (m.name.includes(which)) (m.material as any).setMap(tex); }
  /** data files for other modules, written by assets-src/trackside/export.mjs: lamps as [x, y, z, r, g, b, dx, dy, dz], people as [x, y, z, yaw, type] */
  exportData() { const r = (v: number) => Math.round(v * 100) / 100; return { 'tunnel_lamps.json': { columns: ['x', 'y', 'z', 'r', 'g', 'b', 'dx', 'dy', 'dz'], lamps: this.lamps.map((l) => [...l.p, ...l.c, ...l.d]) }, 'crowd.json': this.works.people.map((p) => [r(p[0]), r(p[1]), r(p[2]), r(p[3]), p[4]]) }; }
  /** choose detail by distance; cheap, runs when the camera has moved a few metres */
  private fast = false;
  private lod(p: THREE.Vector3, force = false) {
    if (!force && p.distanceToSquared(this.lodAt) < 9) return; this.lodAt.copy(p);
    /* bolt heads vanish in the motion blur of a fast car */ const fast = this.fast; for (const c of this.cells) { const d = Math.max(0, p.distanceTo(c.c) - c.r), n = d < 34; for (const o of c.near) o.visible = n; for (const o of c.far) far(o, n); for (const o of c.bolts) o.visible = d < 6 && !fast; }
    for (const c of this.seatCells) { const n = p.distanceTo(c.c) - c.r < 30; c.near.visible = n; far(c.far, n); }
  }
  update(ctx: Ctx, dt: number) { this.fast = ctx.state?.phase === 'race' && !ctx.state.replaying && (ctx.sim?.out?.[ctx.sim.player * 124 + 13] ?? 0) > 22;
    const p = ctx.camera.position; if (this.first || dt <= 0) this.last.copy(p); this.first = false; const v = U.shift.value; v.subVectors(p, this.last); if (!(v.lengthSq() <= 25)) v.set(0, 0, 0); this.last.copy(p); v.multiplyScalar(.6); U.time.value = ctx.time; this.lod(p);
  }
}
export default Trackside;
