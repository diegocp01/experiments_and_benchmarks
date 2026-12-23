/** Hero cast on the balcony: behaviour, pose composition, things in their hands. Positions are in the local frame of `root`. */
import * as THREE from 'three/webgpu';
import { N, Pose, World, Clip, qmulTo } from './rig';
import { PeopleLibrary, PoseSkeleton, AvatarAsset } from './library';
import { Props } from './props';
import { Rng, noise1 } from './rng';
import { basisQuat, rotVec } from './ik';
export type Role = 'film' | 'talk' | 'drink' | 'rail' | 'idle' | 'waiter' | 'photostep' | 'sit' | 'cheer';
export interface PersonSlot { x: number; y: number; z: number; yaw: number; role: Role; seed: number; avatar?: string; group?: number; /** [t, x, z, yaw] on the opening clock */ path?: number[][]; /** height of the seat, sitting people only */ seat?: number }
/** all positions in the local frame of the balcony */
export interface PeopleState { t: number; cars: { pos: THREE.Vector3; speed: number; loudness?: number }[]; viewer?: THREE.Vector3; excitement?: number; /** the race is won: everybody cheers */ party?: boolean }
const DT = 1 / 60, RAIL_Y = 1.085, RAIL_Z = -.115;
const F_AV = ['ines', 'naomi', 'chiara', 'clara', 'elise', 'margaux', 'sofia'], M_AV = ['adrien', 'laurent', 'karim', 'jonas', 'george', 'malik', 'oliver', 'stefan', 'tomas'];
const clamp = (x: number, a: number, b: number) => Math.max(a, Math.min(b, x)), sm = (a: number, b: number, x: number) => { const k = clamp((x - a) / (b - a), 0, 1); return k * k * (3 - 2 * k); };
interface Held { side: 'R' | 'L'; grip: string; obj?: THREE.Object3D; q: Float32Array[]; p: number[]; r: number[] }
export class Person {
  group = new THREE.Group(); skel = new PoseSkeleton(); meshes: THREE.SkinnedMesh[] = []; pose = new Pose(); tmp = new Pose(); world = new World(); rng: Rng; g: 'm' | 'f'; held: Held[] = [];
  cur!: Clip; curT = 0; prev: Clip | null = null; prevT = 0; fade = 1; fadeDur = 0.6; t = 0; look = { yaw: 0, pitch: 0, vy: 0, vp: 0, w: 0, target: -1 }; walk = 0; walkT = 0; private lx = 0; private lz = 0; yaw = 0; raise = 0; private clock = 0;
  constructor(public lib: PeopleLibrary, public av: AvatarAsset, public slot: PersonSlot) {
    this.g = av.g; this.rng = new Rng(slot.seed); this.yaw = slot.yaw; this.group.position.set(slot.x, slot.y, slot.z); this.group.rotation.y = slot.yaw; this.group.name = 'guest-' + slot.role + '-' + slot.seed;
    for (const p of av.parts) { const m = new THREE.SkinnedMesh(p.geometry, p.material); m.bindMode = THREE.DetachedBindMode; m.bind(this.skel, new THREE.Matrix4()); m.castShadow = m.receiveShadow = true; m.name = av.id + ':' + p.name; m.frustumCulled = false; this.group.add(m); this.meshes.push(m); }
    this.play(this.choose(), 0, this.rng.next() * 8);
  }
  hold(side: 'R' | 'L', grip: string, obj?: THREE.Object3D) { const G = this.lib.grips.grips[grip][this.g][side]; this.held.push({ side, grip, obj, q: G.q.map((a: number[]) => Float32Array.from(a)), p: G.p, r: G.r }); if (obj) this.group.add(obj); }
  private party = false; private wait = 0;
  choose(): string {
    if (this.party && !/film|photostep|waiter|sit/.test(this.slot.role)) return this.g + '_' + this.rng.pick(['cheer_01', 'cheer_04', 'claphands_01', 'cheer_01']);
    const g = this.g, r = this.rng; const P = (a: string) => g + '_' + a;
    switch (this.slot.role) {
      case 'talk': return P(r.pick(g === 'm' ? ['gestic_talk_neutral_01', 'gestic_talk_relaxed_01', 'gestic_listen_neutral_01', 'gestic_talk_relaxed_02', 'gestic_laugh_low'] : ['gestic_talk_neutral_01', 'gestic_talk_neutral_02', 'gestic_listen_neutral_01', 'gestic_talk_relaxed_01', 'gestic_laugh_low']));
      case 'drink': return P(r.next() < 0.62 ? 'drink_idle' : 'drink_drinking');
      case 'cheer': return P(r.pick(['cheer_01', 'cheer_04', 'claphands_01']));
      case 'sit': return P(r.pick(['sit_chair_idle_neutral_01', 'sit_chair_idle_relaxed_01', 'sit_chair_idle_look_around']));
      default: return P(r.pick(['idle_neutral_01', 'idle_neutral_03', 'idle_neutral_04', 'idle_breathe_01', 'idle_look_around_01']));
    }
  }
  play(name: string, fade = 0.6, at = 0) { const c = this.lib.rig.clips[name]; if (!c) throw new Error('clip ' + name); this.prev = fade > 0 ? this.cur : null; this.prevT = this.curT; this.cur = c; this.curT = Math.min(at, c.dur * 0.8); this.fade = fade > 0 ? 0 : 1; this.fadeDur = fade || 1; }
  /** where a walking guest is at opening time t */
  private route(t: number, dt: number) {
    const P = this.slot.path; if (!P) return; let i = 0; while (i < P.length - 2 && t > P[i + 1][0]) i++; const a = P[i], b = P[i + 1], u = sm(a[0], b[0], t), x = a[1] + (b[1] - a[1]) * u, z = a[2] + (b[2] - a[2]) * u; const vx = (x - this.lx) / dt, vz = (z - this.lz) / dt, v = Math.hypot(vx, vz); this.lx = x; this.lz = z;
    const go = v > .12 && v < 6; const slow = this.lib.rig.clips[this.g + '_walk_slow_01'], stride = Math.abs(slow.root[(slow.n - 1) * 3 + 2] - slow.root[2]) / slow.dur; if (v < 6) this.walkT += dt * clamp(v / stride, .35, 1.9); this.walk += ((go ? 1 : 0) - this.walk) * Math.min(1, dt * 5);
    let ty = a[3] + (((b[3] - a[3] + Math.PI) % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI) * u - Math.PI * u; if (go) ty = Math.atan2(vx, vz); let d = ty - this.yaw; d = Math.atan2(Math.sin(d), Math.cos(d)); this.yaw += d * Math.min(1, dt * (go ? 5 : 3.2)); this.group.position.x = x; this.group.position.z = z; this.group.rotation.y = this.yaw;
  }
  step(dt: number, s: PeopleState, clock: number) {
    if (!!s.party !== this.party) { this.party = !!s.party; this.wait = .1 + this.rng.next() * .9; } if (this.wait > 0 && (this.wait -= dt) <= 0) this.play(this.choose());
    this.t += dt; this.clock = clock; this.curT += dt; this.prevT += dt; this.fade = Math.min(1, this.fade + dt / this.fadeDur); if (this.fade >= 1) this.prev = null; this.route(clock, dt);
    if (this.curT > this.cur.dur - 0.6) this.play(this.choose());
    // attention: the loudest car close by, with a short memory; cars win over conversations when they pass
    let best = -1, bs = this.slot.role === 'talk' || this.slot.role === 'sit' ? .16 : 0.03; const px = this.group.position.x, py = this.group.position.y + 1.6, pz = this.group.position.z; for (let i = 0; i < s.cars.length; i++) { const c = s.cars[i], d = Math.hypot(c.pos.x - px, c.pos.y - py, c.pos.z - pz); const k = (c.loudness ?? 1) / (1 + (d / 25) ** 2) * (i === this.look.target ? 1.5 : 1); if (k > bs) { bs = k; best = i; } }
    const L = this.look, film = this.slot.role === 'film' || this.slot.role === 'photostep'; L.target = best; let ty = noise1(this.t * .21 + this.slot.seed * 3.1) * .7, tp = -.05 + noise1(this.t * .17 + this.slot.seed * 1.7) * .16, tw = film ? .8 : 0;
    if (best >= 0 && this.slot.role !== 'waiter') { const c = s.cars[best].pos, dx = c.x - px, dy = c.y - py, dz = c.z - pz, cy = Math.cos(this.yaw), sy = Math.sin(this.yaw), lx = dx * cy - dz * sy, lz = dx * sy + dz * cy; ty = Math.atan2(lx, lz); tp = Math.atan2(dy, Math.hypot(dx, dz)); tw = Math.abs(ty) < 2.0 ? 1 : 0; ty = clamp(ty, -1.35, 1.35); tp = clamp(tp, -.8, .5); }
    const k = best >= 0 ? 60 : 14, d = 2 * Math.sqrt(k); L.vy += (k * (ty - L.yaw) - d * L.vy) * dt; L.vp += (k * (tp - L.pitch) - d * L.vp) * dt; L.yaw += L.vy * dt; L.pitch += L.vp * dt; L.w += (tw - L.w) * Math.min(1, dt * 4);
    const up = this.slot.role === 'film' ? 1 : this.slot.role === 'photostep' ? (clock > 5.9 && clock < 7.7 ? 1 : 0) : 0; this.raise += (up - this.raise) * Math.min(1, dt * 4.5);
  }
  compose() {
    const { rig } = this.lib; rig.sample(this.cur, this.curT, this.pose, this.g); if (this.prev && this.fade < 1) { rig.sample(this.prev, this.prevT, this.tmp, this.g); const u = this.fade * this.fade * (3 - 2 * this.fade); rig.blend(this.tmp, this.pose, u); const x = this.pose; this.pose = this.tmp; this.tmp = x; }
    if (this.walk > .01) { const c = rig.clips[this.g + '_walk_slow_01']; rig.sample(c, this.walkT, this.tmp, this.g, true); this.tmp.t[2] = 0; rig.blend(this.pose, this.tmp, this.walk); }
    if (this.slot.role === 'sit' && this.slot.seat) this.pose.t[1] += this.slot.seat - .46;
    rig.fk(this.pose, this.world); this.aim(); this.hands(); rig.skinMatrices(this.world, this.g, this.skel.staged);
  }
  private T = [0, 0, 0]; private Q = new Float32Array(4); private Q2 = new Float32Array(4);
  /** put the hand so that the thing it holds sits at p with rotation q (person space) */
  private reach(h: Held, p: number[], q: ArrayLike<number>, pole: number[], w: number) {
    const { rig, solver } = this.lib, I = rig.idx, S = h.side, H = I[S + ' Hand'], r = h.r; qmulTo(q[0], q[1], q[2], q[3], -r[0], -r[1], -r[2], r[3], this.Q2, 0); rotVec(this.Q2, 0, h.p[0], h.p[1], h.p[2], this.T); const [a, b, c] = this.T;
    solver.twoBone(this.pose, this.world, I[S + ' UpperArm'], I[S + ' Forearm'], H, p[0] - a, p[1] - b, p[2] - c, pole[0], pole[1], pole[2], w); solver.setWorldRot(this.pose, this.world, H, this.Q2[0], this.Q2[1], this.Q2[2], this.Q2[3], w); solver.spreadTwist(this.pose, this.world, I[S + ' Forearm'], H, 0, .5 * w);
  }
  private hands() {
    const { rig, solver } = this.lib, I = rig.idx, W = this.world, role = this.slot.role, order = this.lib.grips.order as string[];
    for (const h of this.held) {
      const S = h.side, sg = S === 'R' ? -1 : 1, H = I[S + ' Hand'];
      if (h.grip === 'phone' && this.raise > .01) { // phone at arm's length in front of the eyes, turned to what is filmed
        const hd = I['Head'] * 3, y = this.look.yaw, p = this.look.pitch, cy = Math.cos(y), sy = Math.sin(y), cp = Math.cos(p), sp = Math.sin(p), sh = noise1(this.t * 1.3 + this.slot.seed) * .012; const f = [sy * cp, sp, cy * cp], d = .40, ex = W.p[hd], ey = W.p[hd + 1] + .07, ez = W.p[hd + 2];
        const px = [-cy, 0, sy], z = [-f[0], -f[1], -f[2]], up = [z[1] * px[2] - z[2] * px[1], z[2] * px[0] - z[0] * px[2], z[0] * px[1] - z[1] * px[0]]; // screen looks back at the eyes
        basisQuat(px[0], px[1], px[2], up[0], up[1], up[2], z[0], z[1], z[2], this.Q); this.reach(h, [ex + f[0] * d + sh - .02 * cy, ey + f[1] * d - .035, ez + f[2] * d], this.Q, [sg * .55, -1, -.1], sm(0, 1, this.raise));
      } else if (h.grip === 'rail') { // fixed point on the handrail, in person space
        const g = this.group, wx = g.position.x + sg * .21 * Math.cos(this.yaw) * 1, dx = wx - g.position.x, dz = RAIL_Z - g.position.z, cy = Math.cos(this.yaw), s = Math.sin(this.yaw); const along = [cy, 0, s]; void along; basisQuat(0, 0, 1, cy, 0, s, -s, 0, cy, this.Q); const lx = dx * cy - dz * s, lz = dx * s + dz * cy;
        this.reach(h, [lx, RAIL_Y - g.position.y + .003, lz], railQuat(this.yaw, sg, this.Q), [sg * .8, -.5, -.6], 1);
      } else if (h.grip === 'tray') { const wob = noise1(this.t * .9) * .01; basisQuat(1, 0, 0, 0, 1, 0, 0, 0, 1, this.Q); this.reach(h, [.27, 1.33 + wob, .27], this.Q, [.9, -1, -.2], 1); }
      else if (h.grip === 'flute' && h.obj) { // keep the drink level unless the clip is drinking
        const o = H * 4; qmulTo(W.q[o], W.q[o + 1], W.q[o + 2], W.q[o + 3], h.r[0], h.r[1], h.r[2], h.r[3], this.Q, 0); const y = [0, 0, 0]; rotVec(this.Q, 0, 0, 1, 0, y); const hy = W.p[H * 3 + 1], lift = sm(1.32, 1.46, hy); const ax = -y[2], az = y[0], s = Math.hypot(ax, az), an = Math.atan2(s, y[1]) * (1 - lift) * .92; if (s > 1e-4 && an > .01) { const k = Math.sin(an / 2) / s; const c = Math.cos(an / 2); qmulTo(ax * k, 0, az * k, c, W.q[o], W.q[o + 1], W.q[o + 2], W.q[o + 3], this.Q2, 0); solver.setWorldRot(this.pose, W, H, this.Q2[0], this.Q2[1], this.Q2[2], this.Q2[3], 1); solver.spreadTwist(this.pose, W, I[S + ' Forearm'], H, 0, .4); }
      }
      order.forEach((b, i) => { const o = I[S + ' ' + b] * 4, q = h.q[i]; this.pose.q[o] = q[0]; this.pose.q[o + 1] = q[1]; this.pose.q[o + 2] = q[2]; this.pose.q[o + 3] = q[3]; }); solver.fkSub(this.pose, W, H);
      if (h.obj) { const o = H * 4, a = [0, 0, 0]; rotVec(W.q, o, h.p[0], h.p[1], h.p[2], a); h.obj.position.set(W.p[H * 3] + a[0], W.p[H * 3 + 1] + a[1], W.p[H * 3 + 2] + a[2]); const q = this.Q; qmulTo(W.q[o], W.q[o + 1], W.q[o + 2], W.q[o + 3], h.r[0], h.r[1], h.r[2], h.r[3], q, 0); h.obj.quaternion.set(q[0], q[1], q[2], q[3]); }
    }
    void role;
  }
  private aim() {
    const { rig, solver } = this.lib, L = this.look; if (L.w < 0.01) return; const I = rig.idx, H = I['Head'], v = [0, 0, 0]; rotVec(this.world.q, H * 4, 0, 1, 0, v); const hy = Math.atan2(v[0], v[2]), hp = Math.asin(clamp(v[1], -1, 1));
    const dy = (L.yaw - hy) * L.w * 0.92, dp = (L.pitch - hp + 0.12) * L.w * 0.85; const chain: [number, number][] = [[I['Spine1'], 0.1], [I['Spine2'], 0.15], [I['Neck'], 0.35], [H, 0.4]]; const q = new Float32Array(4), a = new Float32Array(4), b = new Float32Array(4); let acc = 0;
    const W0 = new Float32Array(this.world.q); let pD = new Float32Array([0, 0, 0, 1]); const c = Math.cos(L.yaw), s = Math.sin(L.yaw);
    for (const [i, wt] of chain) { acc += wt; const y2 = dy * acc * 0.5, p2 = -dp * acc * 0.5; a.set([0, Math.sin(y2), 0, Math.cos(y2)]); b.set([c * Math.sin(p2), 0, -s * Math.sin(p2), Math.cos(p2)]); qmulTo(b[0], b[1], b[2], b[3], a[0], a[1], a[2], a[3], q, 0);
      const D = new Float32Array(q), o = i * 4, pa = rig.parents[i] * 4, W = new Float32Array(4), PW = new Float32Array(4); qmulTo(D[0], D[1], D[2], D[3], W0[o], W0[o + 1], W0[o + 2], W0[o + 3], W, 0); qmulTo(pD[0], pD[1], pD[2], pD[3], W0[pa], W0[pa + 1], W0[pa + 2], W0[pa + 3], PW, 0); qmulTo(-PW[0], -PW[1], -PW[2], PW[3], W[0], W[1], W[2], W[3], this.pose.q, o); pD = D; }
    solver.fkSub(this.pose, this.world, I['Spine1']);
  }
}
/** hand over the handrail: the rail runs along local x of the balcony; fingers point out over the street */
function railQuat(yaw: number, sg: number, out: Float32Array) { const c = Math.cos(yaw), s = Math.sin(yaw); /* balcony x and z in person space */ const X = [c, 0, s], Z = [-s, 0, c]; basisQuat(Z[0], 0, Z[2], -X[0] * sg, 0, -X[2] * sg, 0, 1 * sg * -1, 0, out); void N; return out; }
export class BalconyPeople {
  root = new THREE.Group(); people: Person[] = []; props: Props; private acc = 0; private clock = 0;
  constructor(public lib: PeopleLibrary) { this.root.name = 'people-balcony'; this.props = new Props(lib); }
  async load() { await this.lib.loadRig(); }
  async addPerson(slot: PersonSlot) {
    const r = new Rng(slot.seed * 31 + 7); const id = slot.avatar ?? (slot.role === 'waiter' ? 'waiter' : r.pick(r.next() < 0.5 ? F_AV : M_AV)); const av = await this.lib.avatar(id); const p = new Person(this.lib, av, slot); const G = (n: string) => this.props.get(n);
    if (slot.role === 'film' || slot.role === 'photostep') p.hold('R', 'phone', await G('phone')); if (slot.role === 'drink') p.hold('R', 'flute', await G('flute')); if (slot.role === 'rail') { p.hold('L', 'rail'); p.hold('R', 'rail'); }
    if (slot.role === 'talk' && r.next() < .6) p.hold('L', 'flute', await G(r.next() < .6 ? 'flute' : 'wineglass'));
    if (slot.role === 'waiter') { const tray = await G('tray'); for (const [x, z] of [[-.09, -.06], [.05, -.1], [.11, .04], [-.02, .08], [-.12, .07]]) { const f = await G('flute'); f.position.set(x, .018 + .105, z); f.rotation.y = x * 40; tray.add(f); } p.hold('L', 'tray', tray); }
    this.people.push(p); this.root.add(p.group); return p;
  }
  /** t is the opening clock; steps are fixed so the same second always looks the same */
  update(dt: number, s: PeopleState) { this.acc += Math.min(dt, 0.25); this.clock = s.t - this.acc; let n = 0; while (this.acc >= DT - 1e-9 && n < 16) { this.clock += DT; for (const p of this.people) p.step(DT, s, this.clock); this.acc -= DT; n++; } if (n || dt === 0) for (const p of this.people) p.compose(); }
}
