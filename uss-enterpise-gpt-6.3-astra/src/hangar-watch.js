// The lift openings have a common local +Z (outboard), +Y up. Route
// endpoints lie between the folded wings, the cable, and the door guides.
import * as T from 'three';
import { fitJoints } from './limbs.js';
import { deckCrew, treadGap } from './crew.js';
import { contacts } from './deck-teams.js';
import { watchFor, attend } from './watch.js';
import { lifts } from './plan.js';
const jobs = [
  // Director checks clearance at the sill and consults the handler.
  [
    0xe5ad23,
    -4.51,
    17.46,
    'point',
    -6.34,
    16.54,
    [4.77, [-3.03, 18.51, 4.2, 'watch', -0.55, 18.67], [-4.99, 18.17, 3.62, 'casual', -6, 15.8]],
  ],
  // Blue shirt tends the rolling chest. Face the tools while crouched.
  [0x356eaa, -6.58, 16.68, 'stand', -4.51, 17.46, [3.82, [-6.14, 15.18, 6.69, 'check', -6.86, 14.57]]],
  // Green shirt crosses from the power cart to the forward gear area.
  [
    0x39814c,
    6.38,
    14.51,
    'casual',
    6.59,
    11.33,
    [
      4.62,
      [4.48, 15.42, 0.7, 'stand', 1.3, 15.09],
      [2.09, 15.71, 5.27, 'check', 0.01, 15.81],
      [4.73, 15.61, 2.76, 'watch', -4.51, 17.46],
    ],
  ],
];
export function hangarRoster() {
  return lifts.map(([side, station], bay) =>
    jobs.map((job, j) => {
      const [, x, z, style, tx, tz, route] = job;
      const i = 101 + bay * 3 + j;
      const person = {
        x,
        z,
        style,
        tx,
        tz,
        side,
        station,
        bay,
        i,
        j,
        phase: (i * 1.41 + 0.9) % 6.28,
        rate: 0.878 + (i % 7) * 0.036,
        yaw: Math.atan2(z - tz, tx - x),
        bias: 0,
        scale: new T.Vector3().setScalar(0.933 + (i % 5) * 0.022),
      };
      person.watch = watchFor(person, route);
      return person;
    }),
  );
}
const up = new T.Vector3(0, 1, 0);
const planeY = 8.007;
export function hangarWatch() {
  const group = new T.Group();
  group.name = 'Hangar work parties';
  const bays = hangarRoster(),
    slots = jobs.length * lifts.length;
  let teams;
  const va = new T.Vector3(),
    q = new T.Quaternion(),
    base = new T.Matrix4(),
    local = new T.Matrix4(),
    m = new T.Matrix4();
  const vp = new T.Matrix4(),
    frustum = new T.Frustum(),
    sphere = new T.Sphere(new T.Vector3(), 9.5);
  const patch = contacts(
    group,
    Array.from({ length: slots * 3 }, () => new T.Matrix4()),
  );
  patch.frustumCulled = false;
  patch.instanceMatrix.setUsage(T.DynamicDrawUsage);
  const torsoShadow = new T.Matrix4().makeScale(1.16, 1, 1.09);
  const versions = new Map();
  function prepare(year) {
    teams = [];
    versions.set(year, teams);
    for (const [j, [c]] of jobs.entries()) {
      const model = deckCrew(c, c, {
        detail: true,
        wands: false,
        seed: [117, 81, 92][j],
        year,
        billet: ['DIR', 'BAY', 'GSE'][j],
      });
      const bones = [];
      model.group.traverse((part) => {
        if (!part.isMesh) return;
        fitJoints(part.geometry, lifts.length);
        const draw = new T.InstancedMesh(part.geometry, part.material, lifts.length);
        draw.customDepthMaterial = part.customDepthMaterial;
        draw.name = 'Hangar · ' + part.name;
        draw.frustumCulled = false;
        draw.receiveShadow = true;
        draw.instanceMatrix.setUsage(T.DynamicDrawUsage);
        bones.push({ part, draw });
        group.add(draw);
      });
      teams.push({ model, bones });
    }
  }
  const visible = [];
  function update(ship, camera, t, year) {
    if (group.parent !== ship) ship.add(group);
    camera.updateMatrixWorld();
    ship.updateWorldMatrix(true, false);
    vp.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse).multiply(ship.matrixWorld);
    frustum.setFromProjectionMatrix(vp);
    visible.length = 0;
    const scale = ship.scale.z;
    const eye = va.copy(camera.position).applyMatrix4(m.copy(ship.matrixWorld).invert());
    for (const people of bays) {
      const { side, station } = people[0];
      sphere.center.set(14.91 * side, 9, station);
      if (eye.x * side < -0.5 || !frustum.intersectsSphere(sphere)) continue;
      // The overhanging flight deck blocks high angles.
      if (eye.y > 19.61 + Math.max(0, eye.x * side - 25) * 1.14) continue;
      visible.push(people);
    }
    group.visible = visible.length > 0;
    if (!group.visible) return;
    if (teams !== versions.get(year) || !teams) {
      if (teams) for (const { bones } of teams) for (const { draw } of bones) draw.visible = false;
      teams = versions.get(year);
      if (!teams) prepare(year);
      for (const { bones } of teams) for (const { draw } of bones) draw.visible = true;
    }
    let n = 0;
    for (let k = 0; k < visible.length; k++) {
      for (const person of visible[k]) {
        const { model, bones } = teams[person.j];
        const { side, station } = person;
        const w = person.watch(t);
        model.pose(...attend(person, w, t));
        person.neckTurn = model.neck.rotation.y;
        person.lean = model.waist.rotation.z;
        model.bend(k);
        model.group.updateMatrixWorld(true);
        base.compose(
          va.set(side * w.z, planeY + treadGap, station - side * w.x),
          q.setFromAxisAngle(up, side * Math.PI * 0.5 + w.yaw),
          person.scale,
        );
        // Compensate only the stationing of the parent shell. The crew and
        // the aircraft retain their true scale, including the early hull.
        for (let j = 0; j < 12; j += 4) base.elements[j + 2] /= scale;
        for (const { part, draw } of bones) draw.setMatrixAt(k, m.multiplyMatrices(base, part.matrixWorld));
        patch.setMatrixAt(n++, m.multiplyMatrices(base, torsoShadow));
        for (const { foot } of model.legs) {
          const pressure = T.MathUtils.clamp(1 - 6 * (foot.position.y - 0.097), 0.05, 1);
          local.makeRotationY(foot.rotation.y).scale(va.set(0.52 * pressure, 1, 0.27 * pressure));
          local.setPosition(foot.position.x + 0.045, 0.001, foot.position.z);
          patch.setMatrixAt(n++, m.multiplyMatrices(base, local));
        }
      }
    }
    patch.count = n;
    patch.instanceMatrix.needsUpdate = true;
    for (const { bones } of teams)
      for (const { draw } of bones) {
        draw.count = visible.length;
        draw.instanceMatrix.needsUpdate = true;
      }
  }
  return { group, update, bays, visible };
}
