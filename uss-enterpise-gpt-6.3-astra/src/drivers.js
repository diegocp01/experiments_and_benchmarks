// Each driver's pose is solved in the vehicle frame. +X in the skeleton
// looks forward through the wind, towards negative Z on the tractor.
import * as T from 'three';
import { deckCrew, reach } from './crew.js';
import { tractorDatum, helmHeight, helmTilt, helmZ } from './tug.js';
const { sin, cos, PI } = Math;
const v = (x, y, z) => new T.Vector3(x, y, z);
export function driver(year, blue, variant = 0) {
  const { width, height } = tractorDatum(year);
  const rig = deckCrew(blue, blue, { wands: false, detail: true, seed: 80 + variant, year, billet: 'DRIVER' });
  const { group, arms, waist, neck } = rig;
  const sz = 0.905 + variant * 0.007,
    seat = 0.172;
  const hip = 0.476 / sz + 0.092;
  group.name = 'Tractor driver';
  group.position.set(-width / 2 + 0.249, 0, seat);
  group.rotation.y = PI / 2;
  group.scale.setScalar(sz);
  rig.sit(hip, (seat + 0.161) / sz, 0.118 / sz, 0.099, 0.227 / sz);
  const wheel = v(seat - helmZ, helmHeight(height), 0);
  const up = v(sin(helmTilt), cos(helmTilt), 0),
    side = v(0, 0, 1);
  const grips = arms.map((arm) => {
    // The four fingers curl around the rim. Keep the local grasp axis
    // tangent to it on both sides, even when the upper body turns.
    const s = arm.side,
      a = -0.416 + 0.029 * s;
    const x = up
      .clone()
      .multiplyScalar(cos(a))
      .addScaledVector(side, -s * sin(a));
    const y = v(-cos(helmTilt), sin(helmTilt), 0).applyAxisAngle(x, s * 1.031),
      z = x.clone().cross(y);
    const palm = new T.Quaternion().setFromRotationMatrix(new T.Matrix4().makeBasis(x, y, z));
    const point = wheel
      .clone()
      .addScaledVector(up, 0.169 * sin(a))
      .addScaledVector(side, s * 0.169 * cos(a))
      .divideScalar(sz);
    const hold = v(0, -0.094, -s * 0.032);
    const wrist = point.clone().sub(hold.clone().applyQuaternion(palm));
    return { wrist, palm, arm, point, hold };
  });
  function pose(time, working = false, look = 0, reverse = 0) {
    const t = time + 13.34 * variant;
    const left = sin(t * 0.576 + 0.61),
      scan = sin(t * 0.844 + 1.62);
    const nod = working ? 0.076 * sin(t * 6.77) : 0.069 * sin(t * 1.19);
    const check = working ? 0.18 : 0.5 - 0.5 * cos(t * 0.729 - 0.25);
    const head = working ? 0.067 * sin(t * 1.4) : 0.83 * left + 0.25 * scan;
    const scanBack = reverse * (0.86 + 0.14 * cos(t * 1.463));
    neck.rotation.set(
      0.061 * left + 0.127 * reverse,
      head * (1 - reverse) + 1.285 * scanBack,
      0.083 + nod - 0.236 * check * (1 - reverse),
    );
    waist.rotation.set(
      0.042 * scan,
      0.155 * head * (1 - reverse) + look + 0.451 * scanBack,
      -0.108 - 0.047 * check + 0.016 * sin(t * 2.18),
    );
    const inv = waist.quaternion.clone().invert();
    for (const { wrist, palm, arm } of grips) {
      const goal = wrist.clone().sub(waist.position).applyQuaternion(inv);
      reach(arm, goal, v(-0.22, -0.749, 2.11 * arm.side), v(1, 0, 0));
      const local = arm.shoulder.quaternion.clone().multiply(arm.elbow.quaternion).invert();
      arm.hand.quaternion.copy(local).multiply(inv).multiply(palm);
    }
    rig.bend();
  }
  pose(0);
  return { rig, group, pose, grips };
}
export function vehicleCrew(group, year, blue, chassis, tug) {
  // The forward driver waits for the yellow shirt's clearance. Drivers
  // also watch the parked aircraft and drive the tractor passing the island.
  const crew = [0, 2, 7].map((i, k) => {
    const body = driver(year, blue, k);
    if (i === 7) {
      tug.moving.add(body.group);
      return body;
    }
    const pivot = new T.Group();
    pivot.name = 'Tractor station ' + (i + 1);
    pivot.matrix.copy(chassis[i]);
    pivot.matrixAutoUpdate = false;
    pivot.add(body.group);
    group.add(pivot);
    return body;
  });
  return (t, op) => {
    for (const [j, body] of crew.entries())
      body.pose(
        t,
        j === 2 ? Math.abs(tug.speed) > 0.1 : op?.mode === 'launch' && op.elapsed < 5.5,
        j === 0 ? -0.06 : 0,
        j === 2 ? tug.reverse : 0,
      );
  };
}
