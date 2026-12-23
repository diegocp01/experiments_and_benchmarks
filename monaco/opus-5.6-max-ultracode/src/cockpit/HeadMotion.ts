import * as THREE from 'three/webgpu';
/**
 * Damped spring-mass model of a helmeted head on a braced neck, in the car frame (x left, y up, z forward).
 * The head lags the car: braking (accel z < 0) throws it forward and down, a left turn (accel x > 0) leans it right.
 * Read `position` (add to the eye hardpoint) and `rotation` (apply after the car orientation) once per frame.
 */
export interface HeadInput { accelLocal: ArrayLike<number>; speed?: number; roughness?: number; kerb?: number; impact?: ArrayLike<number>; suspensionVel?: number; steer?: number; time?: number; }
export class HeadMotion {
  /** 0 = locked to the car, 1 = realistic, up to about 1.6 */
  intensity = 1;
  /** share of the car's own pitch/roll vibration removed by the neck and eyes, 0..1 (used for the rotational chatter only) */
  stabilise = .55;
  readonly position = new THREE.Vector3(); readonly rotation = new THREE.Quaternion(); readonly euler = new THREE.Euler(0, 0, 0, 'YXZ');
  private x = [0, 0, 0]; private v = [0, 0, 0]; private a = [0, 0, 0]; private r = [0, 0, 0]; private w = [0, 0, 0]; private ph = 0; private n = [0, 0, 0, 0, 0, 0]; private seed = 1234567; private look = 0;
  /** natural frequency (Hz) and damping ratio per axis: lateral, vertical, longitudinal */
  static F = [2.5, 5.2, 2.3]; static Z = [.62, .42, .66];
  /** static deflection in metres per m/s2; 5 g of braking gives about 4.6 cm */
  static G = [.00062, .00042, .00094];
  private rnd() { let s = this.seed = (this.seed * 1664525 + 1013904223) >>> 0; return s / 2147483648 - 1; }
  reset() { this.x.fill(0); this.v.fill(0); this.a.fill(0); this.r.fill(0); this.w.fill(0); this.n.fill(0); this.position.set(0, 0, 0); this.rotation.identity(); }
  /** add a sudden velocity change of the car (m/s, car frame), e.g. from a collision */
  impulse(x: number, y: number, z: number, k = 1) { this.v[0] -= x * .11 * k; this.v[1] -= y * .11 * k; this.v[2] -= z * .11 * k; this.w[2] += x * .35 * k; this.w[0] -= z * .30 * k; this.w[1] += x * .12 * k; }
  update(i: HeadInput, dt: number) {
    dt = Math.min(dt, .05); const K = this.intensity, A = i.accelLocal || [0, 0, 0], sp = i.speed || 0; if (i.impact && (i.impact[0] || i.impact[1] || i.impact[2])) this.impulse(i.impact[0], i.impact[1], i.impact[2]);
    const steps = Math.max(1, Math.ceil(dt / .004)), h = dt / steps, rough = (i.roughness ?? .3) * Math.min(1, sp / 55), kerb = i.kerb || 0, amp = rough * .55 + kerb * 2.6;
    for (let s = 0; s < steps; s++) {
      for (let k = 0; k < 3; k++) { const c = Math.max(-62, Math.min(62, A[k] || 0)); this.a[k] += (c - this.a[k]) * Math.min(1, h * 38); }
      // band-limited road input: two noise bands (about 9 and 24 Hz) plus the kerb's tooth frequency
      this.ph += h * Math.min(46, sp / 1.6) * 6.2832; for (let k = 0; k < 6; k++) this.n[k] += (this.rnd() * 3.2 - this.n[k]) * Math.min(1, h * (k < 3 ? 55 : 150)); const tooth = kerb * Math.sin(this.ph) * 9;
      const road = [(this.n[0] * .7 + this.n[3] * .5) * amp * 2.2, (this.n[1] + this.n[4] * .9) * amp * 6.5 + tooth, (this.n[2] * .5) * amp * 2];
      for (let k = 0; k < 3; k++) { const w0 = 6.2832 * HeadMotion.F[k], tgt = -(this.a[k] * HeadMotion.G[k]) - road[k] / (w0 * w0) * .9; this.v[k] += (-(this.x[k] - tgt) * w0 * w0 - 2 * HeadMotion.Z[k] * w0 * this.v[k]) * h; this.x[k] += this.v[k] * h; }
      // rotation: pitch (x), yaw (y), roll (z). Forward throw pitches the chin down, lateral load rolls the head outwards.
      const wr = 6.2832 * 3.1, tr = [-this.a[2] * .00115 + (this.n[4] * .0030 + tooth * .00035) * amp * (1 - this.stabilise), this.a[0] * .00022, this.a[0] * .00120 + this.n[3] * .0022 * amp * (1 - this.stabilise)];
      for (let k = 0; k < 3; k++) { this.w[k] += (-(this.r[k] - tr[k]) * wr * wr - 2 * .6 * wr * this.w[k]) * h; this.r[k] += this.w[k] * h; }
    }
    // the driver looks slightly into the corner
    const lk = Math.max(-1, Math.min(1, (i.steer || 0) / 2.4)); this.look += (lk * .085 - this.look) * (1 - Math.exp(-dt * 5));
    const f = this.x[2]; this.position.set(this.x[0], this.x[1] - Math.max(0, f) * .42 - Math.abs(this.x[0]) * .12, f).multiplyScalar(K); this.position.clamp(LO, HI);
    this.euler.set(this.r[0] * K, this.r[1] * K + this.look * Math.min(1, K), this.r[2] * K); this.rotation.setFromEuler(this.euler);
  }
}
const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e2 = new THREE.Euler(0, 0, 0, 'YXZ'), FLIP = new THREE.Quaternion(0, 1, 0, 0), _p = new THREE.Vector3(), _s = new THREE.Vector3(), _qc = new THREE.Quaternion();
/**
 * Places a camera at the driver's eye: car matrix * (eye hardpoint + head offset), looking along the car's +Z with the head rotation and an
 * optional free look (yaw to the left / pitch up, radians). `basePitch` is the resting gaze (slightly down the road).
 */
export function placeEyeCamera(camera: THREE.Object3D, carWorld: THREE.Matrix4, head: HeadMotion | null, look: { yaw?: number; pitch?: number; basePitch?: number } = {}, eye: ArrayLike<number> = [0, .79, .045]) {
  carWorld.decompose(_p, _qc, _s); const yaw = look.yaw || 0, pitch = (look.pitch || 0) + (look.basePitch ?? -.075); _s.set(eye[0], eye[1], eye[2]); if (head) _s.add(head.position);
  // turning the head swings the eyes around the neck pivot, about 13 cm behind them
  _s.x += .115 * Math.sin(yaw); _s.z += .115 * (Math.cos(yaw) - 1); _s.y += .05 * Math.sin(pitch) * Math.cos(yaw);
  _q.setFromEuler(_e2.set(-pitch, yaw, 0)); if (head) _q.premultiply(head.rotation); _q.premultiply(_qc).multiply(FLIP); _p.add(_s.applyQuaternion(_qc)); const par = camera.parent;
  if (par && !(par as any).isScene) { par.updateWorldMatrix(true, false); _m.copy(par.matrixWorld).invert(); camera.quaternion.setFromRotationMatrix(_m).multiply(_q); camera.position.copy(_p).applyMatrix4(_m); } else { camera.position.copy(_p); camera.quaternion.copy(_q); }
  camera.updateMatrixWorld(true);
}
const LO = new THREE.Vector3(-.045, -.04, -.03), HI = new THREE.Vector3(.045, .03, .062);
