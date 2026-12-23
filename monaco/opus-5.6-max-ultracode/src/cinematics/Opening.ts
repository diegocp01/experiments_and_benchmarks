// @ts-nocheck
import * as THREE from 'three/webgpu';
import type { Ctx } from '../core/types.ts';
import scene from '../data/scene.json';
import { HeadMotion, placeEyeCamera } from '../cockpit/index.ts';
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z); const clamp = (x: number, l: number, h: number) => Math.min(h, Math.max(l, x)); const sm = (l: number, h: number, x: number) => { const t = clamp((x - l) / (h - l), 0, 1); return t * t * (3 - 2 * t); }; const sm5 = (l: number, h: number, x: number) => { const t = clamp((x - l) / (h - l), 0, 1); return t * t * t * (t * (6 * t - 15) + 10); };
/** cubic Hermite through time-stamped keys with finite-difference tangents: continuous position and velocity */
class Path { constructor(public k: [number, number[]][]) {} at(t: number, out: THREE.Vector3) { const k = this.k, n = k.length; if (t <= k[0][0]) return out.fromArray(k[0][1]); if (t >= k[n - 1][0]) return out.fromArray(k[n - 1][1]); let i = 0; while (k[i + 1][0] < t) i++; const [t0, a] = k[i], [t1, b] = k[i + 1], h = t1 - t0, u = (t - t0) / h, u2 = u * u, u3 = u2 * u; const tan = (j: number, d: number) => (j === 0 || j === n - 1 ? 0 : (k[j + 1][1][d] - k[j - 1][1][d]) / (k[j + 1][0] - k[j - 1][0])); const r = [0, 1, 2].map((d) => (2 * u3 - 3 * u2 + 1) * a[d] + (u3 - 2 * u2 + u) * h * tan(i, d) + (-2 * u3 + 3 * u2) * b[d] + (u3 - u2) * h * tan(i + 1, d)); return out.fromArray(r); } }
export const T_HANDOVER = 24, T_DIVE = 18;
/** The first 24 seconds: free look from the terrace, then one unbroken move down to the street and through the visor. */
export class Opening {
  eye = V(); yaw = 0; pitch = 0; zoom = 1; private vYaw = 0; private vPitch = 0; private base = new THREE.Quaternion(); private p0 = V(); private q0 = new THREE.Quaternion(); private f0 = 55; private began = false; inHelmet = 0; roll = 0; private sway = 0; private drift = V(); origin = V(); rotY = 0; private aim = V(); private lq = new THREE.Quaternion(); private from: THREE.Quaternion | null = null;
  // camera and target in car space (x left, y up, z forward); time in seconds of the opening
  carCam = new Path([[19.0, [4.2, 8.6, -17]], [20.2, [2.7, 3.5, -10.5]], [21.05, [1.70, .80, -5.2]], [21.65, [1.27, .37, -2.75]], [22.1, [1.02, .82, -1.75]], [22.5, [.44, 1.16, -.95]], [22.9, [.52, 1.27, .1]], [23.22, [.20, 1.19, .74]], [23.5, [.0, .955, .45]], [23.72, [0, .83, .215]], [23.92, [0, .79, .045]]]);
  carAim = new Path([[19.0, [0, .5, 0]], [20.2, [0, .5, .3]], [21.05, [-.62, .42, -1.2]], [21.65, [-.80, .42, -.9]], [22.1, [-.30, .62, .2]], [22.5, [0, .76, .8]], [22.9, [0, .80, .16]], [23.22, [0, .80, .06]], [23.5, [0, .79, .05]], [23.72, [0, .78, .0]]]);
  constructor(public ctx: Ctx) { const b = scene.balcony; this.origin.fromArray(b.origin); this.rotY = b.rotationY; const q = new THREE.Quaternion().setFromAxisAngle(V(0, 1, 0), b.rotationY); this.eye.fromArray(b.camera.local).applyQuaternion(q).add(this.origin); this.base.copy(q); this.reset(); }
  reset() { const c = scene.balcony.camera; this.yaw = (c.yawDeg * Math.PI) / 180; this.pitch = (c.pitchDeg * Math.PI) / 180; this.vYaw = this.vPitch = 0; this.zoom = 1; this.began = false; this.inHelmet = 0; this.from = null; this.drift.set(0, 0, 0); }
  /** world direction for a yaw (0 = straight out over the street, + left) and pitch */
  private dir(yaw: number, pitch: number, out: THREE.Vector3) { return out.set(Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch)).applyQuaternion(this.base); }
  spectator(dt: number, t: number, inp: { mx: number; my: number; wheel: number }) {
    const cam = this.ctx.camera, k = .0021 / Math.max(1, this.zoom); this.vYaw += (inp.mx * k * 60 - this.vYaw) * Math.min(1, dt * 22); this.vPitch += (inp.my * k * 60 - this.vPitch) * Math.min(1, dt * 22); this.yaw += this.vYaw * dt; this.pitch = clamp(this.pitch + this.vPitch * dt, -1.25, 1.1); this.zoom = clamp(this.zoom * Math.exp(-inp.wheel * .09), .8, 9);
    // a relaxed standing person: slow weight shifts, breathing, tiny hand tremor that shrinks with zoom
    const s = this.sway += dt; cam.position.copy(this.eye).add(this.drift.set(Math.sin(s * .43) * .011 + Math.sin(s * .19 + 2) * .014, Math.sin(s * 1.55) * .0032, Math.sin(s * .31 + 1) * .009)); const j = .0011 / Math.sqrt(this.zoom); const d = this.dir(this.yaw + Math.sin(s * .9) * j + Math.sin(s * 2.3) * j * .5, this.pitch + Math.sin(s * 1.3 + 1) * j, this.aim); cam.up.set(0, 1, 0); cam.lookAt(d.add(cam.position)); const f = 58 / this.zoom; this.fov(cam, cam.fov + (f - cam.fov) * (1 - Math.exp(-9 * dt)));
  }
  private fov(cam: THREE.PerspectiveCamera, f: number) { if (Math.abs(cam.fov - f) > .002) { cam.fov = f; cam.updateProjectionMatrix(); } }
  /** returns true when the move has arrived at the driver's eye */
  dive(dt: number, t: number, unit: any, head: HeadMotion) {
    const cam = this.ctx.camera; if (!this.began) { this.began = true; this.p0.copy(cam.position); this.q0.copy(cam.quaternion); this.f0 = cam.fov; } const M = unit.root; M.updateMatrixWorld(true); const m = M.matrixWorld;
    // world part: a breath of recognition, then over the railing
    const A = V(), B = V(), out = this.dir(0, 0, V()); const g = sm5(18.15, 19.75, t); A.copy(this.p0).addScaledVector(out, 3.4 * sm(18.25, 19.35, t) + 5.5 * Math.max(0, t - 19.0) ** 1.6 * .7).add(V(0, .34 * sm(18.4, 19.1, t) - 7.4 * Math.max(0, t - 19.05) ** 1.9, 0)); A.y = Math.max(A.y, 3.2);
    this.carCam.at(t, B).applyMatrix4(m); const w = sm5(18.9, 20.75, t); cam.position.lerpVectors(A, B, w); const tr = this.ctx.track, pr = tr.project(cam.position.x, cam.position.z, unit.sHint ?? -1); if (w > .6) { const gy = tr.y(pr.s, pr.n) + .16; if (cam.position.y < gy) cam.position.y = gy; /* never through a barrier: once below the top of the fences the camera stays between the rails */ const lim = tr.at(pr.n > 0 ? 'bl' : 'br', pr.s) - .55, over = Math.abs(pr.n) - lim, low = 1 - sm(4.2, 6.5, cam.position.y - gy); if (over > 0 && low > 0) { const k = -Math.sign(pr.n) * over * low; cam.position.x += tr.at('nx', pr.s) * k; cam.position.z += tr.at('nz', pr.s) * k; } }
    this.carAim.at(t, this.aim).applyMatrix4(m); cam.up.set(0, 1, 0).lerp(V(0, 1, 0).transformDirection(m), sm(21.5, 23, t)).normalize(); const L = new THREE.Matrix4().lookAt(cam.position, this.aim, cam.up); this.lq.setFromRotationMatrix(L); const k = sm5(18.0, 19.35, t); cam.quaternion.slerpQuaternions(this.q0, this.lq, k); void g;
    // bank into the dive
    const bank = Math.sin(Math.PI * sm(19.2, 21.4, t)) * -.16; cam.quaternion.multiply(new THREE.Quaternion().setFromAxisAngle(V(0, 0, 1), bank));
    const f = this.f0 + (42 - this.f0) * sm(18, 19.2, t) + (66 - 42) * sm(19.3, 21.3, t) + (50 - 66) * sm(22.3, 23.2, t) + 14 * sm(23.45, 23.92, t); this.fov(cam, f);
    // through the visor: the view swings round to the road as the eye settles inside the helmet
    const e = sm5(23.46, 23.94, t); if (e > 0) { const p = cam.position.clone(), q = cam.quaternion.clone(); placeEyeCamera(cam, m, head, { basePitch: -.045 }); const pe = cam.position.clone(), qe = cam.quaternion.clone(); cam.position.lerpVectors(p, pe, sm(23.6, 23.94, t)); const mid = this.half ||= new THREE.Quaternion(); mid.setFromAxisAngle(V(0, 1, 0), Math.PI / 2 * 1.0).premultiply(qe); if (e < .5) cam.quaternion.slerpQuaternions(q, mid, e * 2); else cam.quaternion.slerpQuaternions(mid, qe, e * 2 - 1); }
    this.inHelmet = sm(23.52, 23.9, t); cam.updateMatrixWorld(true); return t >= 23.96;
  }
  private half: THREE.Quaternion | null = null;
}
