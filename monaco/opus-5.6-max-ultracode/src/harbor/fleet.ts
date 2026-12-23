// @ts-nocheck
import * as THREE from 'three/webgpu'; import { SEE, see } from '../render/seen';
import { Fn, vec2, vec3, vec4, float, uniform, attribute, positionLocal, positionPrevious, positionWorld, normalWorld, cameraPosition, sin, cos, mix, step, smoothstep, fract, floor, max, abs, dot, renderGroup, varying, normalize, clamp, normalViewGeometry, positionViewDirection, select } from 'three/tsl';
import { SPECS, yacht, smallBoat, figure, type Anchor } from './yachts.ts';
import { Builder, C, M } from './builder.ts';
import type { Water } from './water.ts';

const rnd = (n: number) => { const s = Math.sin(n * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };
/** hull colours, linear */
const HULLS: [number, number, number][] = [[.80, .80, .785], [.78, .775, .75], [.80, .80, .785], [.018, .032, .085], [.76, .75, .71], [.80, .80, .785], [.20, .215, .23], [.80, .80, .785], [.55, .48, .36], [.03, .035, .04]];
interface Boat { x: number; z: number; yaw: number; s: number; r: number; m: THREE.Matrix4; io: number[]; hc: number[]; lod: number }
interface Kind { boats: Boat[]; meshes: THREE.InstancedMesh[]; far: number[]; L: number; plain: THREE.InstancedMesh }

export class Fleet {
  root = new THREE.Group(); shadowRoot = new THREE.Group(); kinds: Kind[] = []; uTime = uniform(0).setGroup(renderGroup); uPrev = uniform(0).setGroup(renderGroup); mat!: any; private at = new THREE.Vector3(1e9, 0, 0); private fov = 0; people = 0; anchors: number[][] = []; movers: any[] = []; private tmp = new THREE.Matrix4();
  material(people = false) {
    const m = new THREE.MeshStandardNodeMaterial({ side: THREE.DoubleSide }), col = attribute('col', 'vec4'), mt = attribute('mt', 'vec4'), io = attribute('io', 'vec4'), hc = attribute('hc', 'vec4'), t = this.uTime, kind = mt.z.mul(255 / 20).round(); m.name = people ? 'guests' : 'boats';
    const sway = (t) => {
      const p = positionLocal.toVar(), r = p.sub(vec3(io.x, 0, io.y)), a = io.w, ph = io.z, roll = sin(t.mul(.71).add(ph)).mul(a), pitch = sin(t.mul(.53).add(ph.mul(1.7))).mul(a.mul(.32)), heave = sin(t.mul(.62).add(ph.mul(2.3))).mul(a.mul(5)), s = sin(hc.w), c = cos(hc.w), ax = vec3(s, 0, c).mul(roll).add(vec3(c, 0, s.negate()).mul(pitch)); p.addAssign(ax.cross(r)); p.y.addAssign(heave);
      if (!people) { const fl = step(abs(kind.sub(2)), .4), w = attribute('position', 'vec3'); const f = sin(t.mul(5.2).sub(w.z.mul(2.6)).add(ph)).mul(.09).add(sin(t.mul(8.1).sub(w.z.mul(4.3)).add(w.y.mul(1.4))).mul(.045)); p.addAssign(vec3(c, 0, s.negate()).mul(f.mul(fl))); } return p; };
    // the same sway one frame earlier: without it the temporal filter smears every hull into a ghost
    m.positionNode = Fn(() => { positionPrevious.assign(sway(this.uPrev)); return sway(t); })();
    const base = col.xyz.mul(col.xyz), kv = varying(kind), lp = varying(attribute('position', 'vec3')), tint = varying(hc.xyz), hull = step(abs(kv.sub(1)), .4), teak = step(abs(kv.sub(4)), .4), glass = step(abs(kv.sub(3)), .4), bv = varying(base);
    m.colorNode = Fn(() => {
      const c = mix(bv, tint, hull).toVar(); if (people) return c; c.assign(mix(c.mul(.88), vec3(.012, .015, .019), glass)); const px = positionWorld.sub(cameraPosition).length();
      const pl = lp.x.mul(8), seam = smoothstep(.0, .12, abs(fract(pl).sub(.5)).sub(.38)), tone = fract(sin(floor(pl).mul(12.99).add(floor(lp.z.mul(.45).add(floor(pl).mul(.37))).mul(78.2))).mul(43758.5)); c.mulAssign(mix(float(1), mix(tone.mul(.3).add(.85), float(.35), seam.mul(smoothstep(40, 8, px))), teak));
      // salt, exhaust and water marks low on the hull; plate waviness
      const low = smoothstep(1.1, .3, lp.y).mul(hull), st = sin(lp.z.mul(3.1)).mul(sin(lp.z.mul(7.7).add(1.3))).mul(.5).add(.5); c.mulAssign(float(1).sub(low.mul(st.mul(.16).add(.05)).mul(vec3(.75, .9, 1.25))));
      // rooms behind tinted glass: warm lamps and pale curtains, only just visible
      const cell = floor(vec2(lp.z.mul(.42), lp.y.mul(.36))), h = fract(sin(dot(cell, vec2(41.3, 289.1))).mul(43758.5)); c.addAssign(vec3(.05, .036, .022).mul(step(.62, h)).mul(glass).mul(fract(lp.z.mul(.42)).mul(.6).add(.4))); return c;
    })();
    m.roughnessNode = mix(varying(mt.x), float(.16), glass); m.metalnessNode = varying(mt.y).mul(float(1).sub(glass)); /* tinted glass stays dark, it is no mirror */ m.aoNode = varying(mt.w); /* many panels are wound inwards: the normal always faces the eye, otherwise glass turns into a mirror */ if (!people) m.normalNode = Fn(() => { const n = normalize(normalViewGeometry).toVar(); return select(dot(n, positionViewDirection).lessThan(0), n.negate(), n); })();
    if (!people) m.emissiveNode = Fn(() => { const P = positionWorld, q = P.xz.add(normalWorld.xz.mul(P.y.mul(.9))), a = sin(q.x.mul(2.3).add(sin(q.y.mul(1.9).add(t.mul(1.1)))).add(t.mul(.9))), b = sin(q.y.mul(2.7).sub(P.y.mul(2.1)).add(sin(q.x.mul(1.4).sub(t.mul(.8)))).sub(t.mul(1.3))), k = max(float(1).sub(abs(a.add(b)).mul(.9)), 0); return mix(bv, tint, hull).mul(vec3(.10, .105, .095)).mul(k.mul(k).mul(1.5).add(.25)).mul(smoothstep(4.2, .2, P.y)).mul(float(1).sub(glass)).mul(max(float(.4).sub(normalWorld.y), 0)); })();
    return m;
  }
  private inst(g: THREE.BufferGeometry, mat, n: number, name: string, dynamic = true) { const q = g.clone(); q.setAttribute('io', new THREE.InstancedBufferAttribute(new Float32Array(n * 4), 4)); q.setAttribute('hc', new THREE.InstancedBufferAttribute(new Float32Array(n * 4), 4)); const m = new THREE.InstancedMesh(q, mat, n); m.name = name; m.frustumCulled = false; m.castShadow = false; m.receiveShadow = true; m.matrixAutoUpdate = false; return m; }
  private put(m: THREE.InstancedMesh, i: number, b: Boat) { b.m.toArray(m.instanceMatrix.array, i * 16); m.geometry.attributes.io.array.set(b.io, i * 4); m.geometry.attributes.hc.array.set(b.hc, i * 4); }
  async load(ctx, water: Water) {
    const J = await ctx.assets.json('assets/harbor/berths.json'), mat = (this.mat = this.material()), up = new THREE.Vector3(0, 1, 0), q = new THREE.Quaternion(), P = new THREE.Vector3(), S3 = new THREE.Vector3(); this.root.name = 'boats'; this.shadowRoot.name = 'boat-shadows'; this.shadowRoot.userData.static = true;
    const mk = (x, z, yaw, s, amp, hull, i): Boat => ({ x, z, yaw, s, r: 1, lod: -1, m: new THREE.Matrix4().compose(P.set(x, 0, z), q.setFromAxisAngle(up, yaw), S3.setScalar(s)), io: [x, z, rnd(i + .3) * 6.28, amp], hc: [...hull, yaw] });
    const guests: Anchor[][] = SPECS.map(() => []), LG = SPECS.map((s, k) => ([0, 1, 2] as const).map((l) => yacht(s, l, l === 0 ? guests[k] : null).build())); const per: Boat[][] = SPECS.map(() => []);
    J.big.forEach(([x, z, yaw, L], i) => { let k = 0, best = 9; SPECS.forEach((s, j) => { if (s.sail) return; const d = Math.abs(Math.log(L / s.L)); if (d < best) { best = d; k = j; } }); if (L > 30 && L < 52 && (i === 41 || i === 82 || i % 17 === 9)) k = 6; const hull = HULLS[Math.floor(rnd(i * 3.7) * HULLS.length)], s = L / SPECS[k].L, b = mk(x, z, yaw, Math.max(.75, Math.min(1.5, s)), .006 * Math.pow(20 / Math.max(20, L), .6), hull, i); per[k].push(b); const S = SPECS[k]; if (!S.sail) water.stamp(x, z, yaw, L, S.B * s, (S.fa + S.tiers.reduce((a, t) => a + t.h + .3, 0)) * s, hull[0] > .5 ? [238, 238, 234] : [70, 78, 98]);
      const c = Math.cos(yaw), d = Math.sin(yaw); for (const a of guests[k]) if (rnd(this.anchors.length * 1.3 + i) < .62) this.anchors.push([x + (a.x * c + a.z * d) * b.s, a.y * b.s, z + (-a.x * d + a.z * c) * b.s, yaw + (rnd(this.anchors.length) - .5) * 3 + Math.PI, a.sit ? 1 : 0, i, b.io[2], b.io[3], x, z, yaw]); });
    SPECS.forEach((s, k) => this.kind(LG[k], per[k], mat, s.L, s.id, ctx));
    const sm: Boat[][] = [[], [], [], []]; J.small.forEach(([x, z, yaw, L], i) => { const r = rnd(i * 5.1), k = L > 12.2 ? (r < .72 ? 0 : 2) : r < .46 ? 0 : r < .72 ? 1 : r < .9 ? 2 : 3, L0 = [11, 8, 11, 6.2][k]; sm[k].push(mk(x, z, yaw, Math.max(.7, Math.min(1.5, L / L0)), .014, HULLS[Math.floor(rnd(i * 9.1) * HULLS.length)], i + 500)); water.stamp(x, z, yaw, L, L * .3, k === 0 ? 2.6 : 1.4, [225, 225, 220]); });
    sm.forEach((b, k) => this.kind([0, 1].map((l) => smallBoat(k, l as any).build()), b, mat, [11, 8, 11, 6.2][k], 'small' + k, ctx));
    // guests
    const n = (this.people = this.anchors.length), fig = this.inst(figure().build(), this.material(true), n, 'guests', false), M4 = new THREE.Matrix4(), dress = [[.75, .75, .72], [.6, .55, .45], [.03, .05, .12], [.02, .02, .025], [.25, .4, .62], [.55, .06, .05], [.7, .5, .45], [.75, .75, .72], [.1, .25, .4]]; this.anchors.forEach((a, i) => { M4.compose(P.set(a[0], a[1] - (a[4] ? .35 : 0), a[2]), q.setFromAxisAngle(up, a[3]), S3.setScalar(.94 + rnd(i) * .12)); M4.toArray(fig.instanceMatrix.array, i * 16); fig.geometry.attributes.io.array.set([a[8], a[9], a[6], a[7]], i * 4); fig.geometry.attributes.hc.array.set([...dress[Math.floor(rnd(i * 2.3) * dress.length)], a[10]], i * 4); }); this.root.add(fig);
    this.traffic(mat, mk); this.lod(ctx, true);
  }
  private kind(geos: THREE.BufferGeometry[], boats: Boat[], mat, L: number, id: string, ctx) {
    if (!boats.length) return; let plain; const ms = geos.map((g, l) => { const m = this.inst(g, mat, boats.length, `${id}-lod${l}`); see(m, SEE.MAIN); this.root.add(m); return m; }); { /* mirrors, reflections and television see all boats in their simplest shape */ const m = this.inst(geos[geos.length - 1], mat, boats.length, `${id}-plain`); see(m, SEE.SIDE); boats.forEach((b, i) => this.put(m, i, b)); this.root.add(m); plain = m; } this.kinds.push({ boats, meshes: ms, far: geos.length === 3 ? [L * 2.4 + 22, L * 6 + 90] : [46], L, plain });
    const sh = this.inst(geos[Math.min(1, geos.length - 1)], mat, boats.length, id + '-shadow', false); boats.forEach((b, i) => this.put(sh, i, b)); sh.castShadow = true; sh.receiveShadow = false; sh.userData.shadowOnly = true; this.shadowRoot.add(sh);
  }
  /** tenders and motor boats under way, with wakes */
  private traffic(mat, mk) {
    const wake = this.wakeMesh(); const defs = [[0, 60, 150, 95, 38, .055, 1], [0, 330, 330, 330, 130, .021, 1.15], [1, 720, 260, 380, 210, .03, -1], [1, 560, 520, 260, 90, .034, 1], [3, 190, 190, 70, 60, -.05, 1], [2, 900, 120, 60, 40, .006, 1], [2, 1050, 330, 80, 60, -.005, 1], [2, 830, 560, 50, 90, .007, 1]] as number[][];
    for (const [k, cx, cz, rx, rz, w, sc] of defs) { const g = smallBoat(k, 0), m = this.inst(g.build(), mat, 1, 'under-way', true); see(m, SEE.MAIN); this.root.add(m); const wk = k === 2 ? null : wake.clone(); if (wk) { wk.matrixAutoUpdate = false; this.root.add(wk); } this.movers.push({ k, cx, cz, rx, rz, w, s: Math.abs(sc) * (k === 1 ? 1.2 : 1), m, wk, b: mk(cx, cz, 0, 1, k === 2 ? .02 : .012, HULLS[0], cx) }); }
  }
  private wakeMesh() {
    const p = [], uv = [], I = [], n = 40; for (let i = 0; i <= n; i++) { const t = i / n, z = -3 - t * 95, w = 1.1 + t * 17; for (let j = 0; j <= 8; j++) { p.push((j / 4 - 1) * w, .05, z); uv.push(j / 4 - 1, t); } } for (let i = 0; i < n; i++) for (let j = 0; j < 8; j++) { const a = i * 9 + j; I.push(a, a + 9, a + 1, a + 1, a + 9, a + 10); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute('normal', new THREE.Float32BufferAttribute(p.map((_, i) => (i % 3 === 1 ? 1 : 0)), 3)); g.setIndex(I); const m = new THREE.MeshStandardNodeMaterial({ transparent: true, depthWrite: false }); m.name = 'wake'; const u = attribute('uv', 'vec2'), P = positionWorld.xz, h = (q) => fract(sin(dot(floor(q), vec2(127.1, 311.7))).mul(43758.5)), ns = (q) => { const f = fract(q), s = f.mul(f).mul(f.mul(-2).add(3)); return mix(mix(h(q), h(q.add(vec2(1, 0))), s.x), mix(h(q.add(vec2(0, 1))), h(q.add(vec2(1, 1))), s.x), s.y); };
    m.colorNode = vec3(.82, .86, .87); m.roughnessNode = float(.8); m.opacityNode = Fn(() => { const f = ns(P.mul(1.7)).mul(.6).add(ns(P.mul(4.3)).mul(.4)), e = smoothstep(.72, .93, abs(u.x)).mul(smoothstep(1, .96, abs(u.x))), core = smoothstep(.34, 0, abs(u.x).mul(u.y.mul(6).add(.35))); return clamp(e.mul(.75).add(core.mul(1.15)).mul(f.mul(1.7).sub(.35)).mul(smoothstep(1, .15, u.y)), 0, .95); })(); const q = new THREE.Mesh(g, m); q.renderOrder = 31; q.receiveShadow = true; q.frustumCulled = false; return q;
  }
  private lod(ctx, force = false) {
    const c = ctx.camera, p = c.position; if (!force && p.distanceToSquared(this.at) < 9 && Math.abs(c.fov - this.fov) < 1) return; this.at.copy(p); this.fov = c.fov; const z = Math.tan(c.fov * Math.PI / 360) / .4663;
    for (const K of this.kinds) { const n = K.meshes.map(() => 0); for (const b of K.boats) { const d = Math.hypot(p.x - b.x, p.y, p.z - b.z) * z; let l = 0; while (l < K.far.length && d > K.far[l]) l++; this.put(K.meshes[l], n[l]++, b); } { /* the helper pictures only need the boats around the car; the television on the terrace shows the whole harbour */ const m = K.plain, all = ctx.state.phase === 'spectator' || ctx.state.phase === 'loading'; let i = 0; for (const b of K.boats) if (all || Math.hypot(p.x - b.x, p.z - b.z) < 150) this.put(m, i++, b); m.count = i; m.visible = i > 0; m.instanceMatrix.needsUpdate = m.geometry.attributes.io.needsUpdate = m.geometry.attributes.hc.needsUpdate = true; } K.meshes.forEach((m, l) => { m.count = n[l]; m.visible = n[l] > 0; if (n[l]) { m.instanceMatrix.needsUpdate = true; m.geometry.attributes.io.needsUpdate = true; m.geometry.attributes.hc.needsUpdate = true; } }); }
  }
  update(ctx) {
    const t = ctx.time; this.uPrev.value = this.uTime.value; this.uTime.value = t; this.lod(ctx);
    for (const v of this.movers) { const a = t * v.w + v.cx, x = v.cx + Math.cos(a) * v.rx, z = v.cz + Math.sin(a) * v.rz, dx = -Math.sin(a) * v.rx * Math.sign(v.w), dz = Math.cos(a) * v.rz * Math.sign(v.w), yaw = Math.atan2(dx, dz), c = Math.cos(yaw) * v.s, s = Math.sin(yaw) * v.s; v.b.m.set(c, 0, s, x, 0, v.s, 0, v.k === 2 ? 0 : .12, -s, 0, c, z, 0, 0, 0, 1); v.b.io[0] = x; v.b.io[1] = z; v.b.hc[3] = yaw; this.put(v.m, 0, v.b); v.m.instanceMatrix.needsUpdate = v.m.geometry.attributes.io.needsUpdate = v.m.geometry.attributes.hc.needsUpdate = true; if (v.wk) { v.wk.matrix.copy(v.b.m); v.wk.matrixWorldNeedsUpdate = true; } }
  }
}
