import * as THREE from 'three/webgpu';
import { ARM_MIN, ARM_ROLL, ARM_STEP, ARM_SWIVEL } from './armTable';

/** Fixed geometry from assets-src/car/hardpoints.json (car-local metres). */
export const HP = {
  wheel: new THREE.Vector3(0, .6, .52), axis: new THREE.Vector3(0, .33, -.944).normalize(), grip: .128,
  eye: new THREE.Vector3(0, .79, .045), neck: new THREE.Vector3(0, .64, -.09), helmet: new THREE.Vector3(0, .775, -.055),
};
const V = () => new THREE.Vector3(), Q = () => new THREE.Quaternion(), D2R = Math.PI / 180;
const FINGERS = ['thumb', 'index', 'middle', 'ring', 'pinky'] as const;
const tab = (t: number[], deg: number) => { const x = Math.min(t.length - 1.001, Math.max(0, (deg - ARM_MIN) / ARM_STEP)), i = Math.floor(x), f = x - i, a = t[Math.max(0, i - 1)], b = t[i], c = t[i + 1], d = t[Math.min(t.length - 1, i + 2)]; return b + .5 * f * (c - a + f * (2 * a - 5 * b + 4 * c - d + f * (3 * (b - c) + d - a))); };
const m4 = new THREE.Matrix4();
/** orthonormal frame with x along d and y as close as possible to h */
function frame(d: THREE.Vector3, h: THREE.Vector3, out: THREE.Quaternion) { _x.copy(d).normalize(); _y.copy(h).addScaledVector(_x, -h.dot(_x)).normalize(); _z.crossVectors(_x, _y); return out.setFromRotationMatrix(m4.makeBasis(_x, _y, _z)); }
const _x = V(), _y = V(), _z = V(), v1 = V(), v2 = V(), v3 = V(), v4 = V(), q1 = Q(), q2 = Q(), q3 = Q(), q4 = Q();
/** signed twist of q about unit axis a, wrapped to +-pi */
function twist(q: THREE.Quaternion, a: THREE.Vector3) { let t = 2 * Math.atan2(q.x * a.x + q.y * a.y + q.z * a.z, q.w); if (t > Math.PI) t -= 2 * Math.PI; if (t < -Math.PI) t += 2 * Math.PI; return t; }

class Bone { r = Q(); p = V(); constructor(public b: THREE.Object3D, public rest: THREE.Vector3, public parent: Bone | null) {} }

/** One arm. The skeleton's rest pose is axis aligned with the car, so every world rotation is directly "rotation away from rest". */
class Arm {
  k: number; bones: Record<string, Bone> = {}; fingers: { b: THREE.Object3D; hinge: THREE.Vector3; f: number; i: number; cur: number }[] = [];
  l1: number; l2: number; FU0 = Q(); FF0 = Q(); fAx = V(); uAx = V(); hinge0 = V(); grip = V(); reach: number; twistOut = 0; bendOut = 0;
  constructor(root: THREE.Object3D, public side: 'L' | 'R', chest: Bone) {
    this.k = side === 'L' ? 1 : -1; const get = (n: string, p: Bone | null) => { const b = root.getObjectByName(n + '_' + side)!; const rest = b.position.clone().add(p ? p.rest : v1.set(0, 0, 0)); return this.bones[n] = new Bone(b, rest, p); };
    const c = get('clavicle', chest), u = get('upperarm', c); get('upperarm_twist', u); const f = get('forearm', u); get('forearm_twist_01', f); get('forearm_twist_02', f); const h = get('hand', f);
    this.l1 = u.rest.distanceTo(f.rest); this.l2 = f.rest.distanceTo(h.rest); this.reach = .982 * (this.l1 + this.l2); this.uAx.subVectors(f.rest, u.rest).normalize(); this.fAx.subVectors(h.rest, f.rest).normalize(); this.hinge0.crossVectors(this.uAx, this.fAx).normalize();
    frame(this.uAx, this.hinge0, this.FU0).invert(); frame(this.fAx, this.hinge0, this.FF0).invert(); this.grip.set(HP.grip * this.k, 0, 0).add(HP.wheel);
    FINGERS.forEach((n, fi) => { for (let i = 1; i <= 3; i++) { const b = root.getObjectByName(`${n}_0${i}_${side}`); if (b) this.fingers.push({ b, hinge: new THREE.Vector3().fromArray((b.userData.hinge as number[]) || [1, 0, 0]), f: fi, i: i - 1, cur: 0 }); } });
  }
  /** wrist target for a wheel angle (radians); hand rotation equals the wheel rotation plus a small roll around the grip */
  gripTarget(angle: number, qWheel: THREE.Quaternion, p: THREE.Vector3, q: THREE.Quaternion) {
    const deg = angle * this.k / D2R, roll = tab(ARM_ROLL, deg) * D2R * this.k; q.copy(qWheel).multiply(q4.setFromAxisAngle(v4.set(0, .944, .33).normalize(), roll));
    p.copy(this.grip).sub(HP.wheel).applyQuaternion(qWheel).add(HP.wheel); p.add(v4.subVectors(this.bones.hand.rest, this.grip).applyQuaternion(q)); return tab(ARM_SWIVEL, deg) * D2R;
  }
  solve(W: THREE.Vector3, R: THREE.Quaternion, swivel: number, chest: Bone) {
    const B = this.bones, S0 = v1.copy(B.upperarm.rest).sub(chest.rest).applyQuaternion(chest.r).add(chest.p), d = v2.subVectors(W, S0), D0 = d.length(), over = D0 - this.reach * .93, sh = Math.min(.115, Math.max(0, .5 * (over + Math.sqrt(over * over + .0004))));
    B.upperarm.p.copy(S0).addScaledVector(d, sh / D0); B.clavicle.r.copy(chest.r); B.clavicle.p.copy(B.clavicle.rest).sub(chest.rest).applyQuaternion(chest.r).add(chest.p).addScaledVector(d, .55 * sh / D0);
    const S = B.upperarm.p, u = v2.subVectors(W, S), D = Math.min(u.length(), .9995 * (this.l1 + this.l2)); u.normalize(); const a = (this.l1 ** 2 - this.l2 ** 2 + D * D) / (2 * D), h = Math.sqrt(Math.max(1e-9, this.l1 ** 2 - a * a));
    const dn = v3.set(0, -1, 0).addScaledVector(u, u.y).normalize(), out = v4.crossVectors(dn, u); if (out.x * this.k < 0) out.negate();
    const E = B.forearm.p.copy(S).addScaledVector(u, a).addScaledVector(dn, h * Math.cos(swivel)).addScaledVector(out, h * Math.sin(swivel));
    const U = _u.subVectors(E, S).normalize(), F = _f.subVectors(W, E).normalize(), hg = _h.crossVectors(U, F); if (hg.lengthSq() < 1e-8) hg.copy(this.hinge0); hg.normalize();
    frame(U, hg, q1).multiply(this.FU0); frame(F, hg, B.forearm.r).multiply(this.FF0); B.upperarm_twist.r.copy(q1); B.upperarm_twist.p.copy(B.upperarm_twist.rest).sub(B.upperarm.rest).applyQuaternion(q1).add(S);
    B.upperarm.r.copy(q1).multiply(q2.setFromAxisAngle(this.uAx, -.6 * twist(q1, this.uAx)));
    B.hand.r.copy(R); B.hand.p.copy(W); q2.copy(B.forearm.r).invert().multiply(R); const tw = this.twistOut = twist(q2, this.fAx); this.bendOut = v4.copy(this.fAx).applyQuaternion(q2).angleTo(this.fAx);
    for (const [n, w] of TW) { const t = B[n]; t.r.copy(B.forearm.r).multiply(q3.setFromAxisAngle(this.fAx, tw * w)); t.p.copy(t.rest).sub(B.forearm.rest).applyQuaternion(B.forearm.r).add(E); }
    for (const n in B) { const b = B[n], P = b.parent!; q1.copy(P.r).invert(); b.b.quaternion.copy(q1).multiply(b.r); b.b.position.copy(b.p).sub(P.p).applyQuaternion(q1); }
  }
  /** flex[finger][joint] in radians, positive = curl */
  curl(fn: (finger: number, joint: number) => number, k: number) { for (const f of this.fingers) { f.cur += (fn(f.f, f.i) - f.cur) * k; f.b.quaternion.setFromAxisAngle(f.hinge, f.cur); } }
}
const TW: [string, number][] = [['forearm_twist_01', .38], ['forearm_twist_02', .8]], _u = V(), _f = V(), _h = V();

export interface ArmInput { wheelAngle: number; load?: number; boost?: number; shiftUp?: number; shiftDown?: number; raise?: number; lean?: number; time?: number; }
/** Drives both arms (and a slight upper body follow-through) of driver.glb or driver_lod1.glb. */
export class ArmRig {
  L: Arm; R: Arm; chest: Bone; neck: Bone; wheelBone: THREE.Object3D | null; qWheel = Q(); private p = V(); private q = Q(); private raiseS = 0;
  constructor(public root: THREE.Object3D) {
    let par: Bone | null = null; for (const n of ['pelvis', 'spine_01', 'spine_02', 'spine_03']) { const b = root.getObjectByName(n)!; const rest: THREE.Vector3 = b.position.clone().add(par ? par.rest : new THREE.Vector3()); par = new Bone(b, rest, par); par.p.copy(rest); }
    this.chest = par!; const nb = root.getObjectByName('neck_01')!; this.neck = new Bone(nb, nb.position.clone().add(this.chest.rest), this.chest); this.wheelBone = root.getObjectByName('wheel') || null; this.L = new Arm(root, 'L', this.chest); this.R = new Arm(root, 'R', this.chest);
  }
  update(i: ArmInput, dt = 1 / 60) {
    const a = Math.max(-3.5, Math.min(3.5, i.wheelAngle)), qW = this.qWheel.setFromAxisAngle(HP.axis, a), kf = 1 - Math.exp(-dt * 22), load = i.load || 0, t = i.time || 0;
    // the chest follows large steering angles by a few degrees
    const c = this.chest; c.r.setFromAxisAngle(v1.set(0, .72, .69), .055 * Math.sin(a * .55) + (i.lean || 0)); c.b.quaternion.copy(c.r); this.neck.b.quaternion.copy(c.r).invert();
    if (this.wheelBone) { this.wheelBone.quaternion.copy(qW); }
    this.raiseS += ((i.raise || 0) - this.raiseS) * (1 - Math.exp(-dt * 7)); const rs = this.raiseS < .001 ? 0 : this.raiseS;
    for (const arm of [this.L, this.R]) {
      let sw = arm.gripTarget(a, qW, this.p, this.q);
      if (arm === this.L && rs > 0) { // release, draw back, punch up through the halo opening
        const e = rs * rs * (3 - 2 * rs), up = v1.set(.176 + .010 * Math.sin(t * 4.1), .898 + .030 * Math.sin(t * 9.5), .438 + .014 * Math.sin(t * 9.5 + .6)), mid = v2.set(.20, .74, .36); const P0 = v3.copy(this.p); this.p.copy(P0).multiplyScalar((1 - e) ** 2).addScaledVector(mid, 2 * e * (1 - e)).addScaledVector(up, e * e);
        q1.setFromEuler(_e.set(-1.25, .25, .15)); this.q.slerp(q1, e); sw = sw * (1 - e) + e * 62 * D2R;
      }
      arm.solve(this.p, this.q, sw, c); const isR = arm === this.R, pull = isR ? (i.shiftUp || 0) : (i.shiftDown || 0), th = isR ? (i.boost || 0) : 0, rz = arm === this.L ? rs : 0;
      arm.curl((f, j) => { let x = load * .035 * (j + .4) + .008 * Math.sin(t * 1.7 + f * 1.9 + j); if (f === 1) x += pull * [.10, .16, .10][j] + rz * [.55, .95, .7][j]; else if (f === 2) x += pull * .03 + rz * [.35, .45, .4][j]; else if (f > 2) x += rz * [.30, .40, .35][j]; else x += th * [.10, -.06, .22][j] + rz * [.25, .35, .4][j]; return x; }, kf);
    }
  }
}
const _e = new THREE.Euler();
