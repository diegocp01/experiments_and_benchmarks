// Flight-deck work parties. +X is the crew rig's forward axis.
// The last two coordinates mark a person, aircraft or piece of equipment
// that the crew member is attending to, in deck metres.
import * as T from 'three';
import { fitJoints } from './limbs.js';
import { deckCrew, treadGap } from './crew.js';
import { attend, watchFor } from './watch.js';
import { vehicleCrew } from './drivers.js';
import { towTractors, laneX, laneZ } from './tug.js';
import { canvas, map, V, instanced, rand, clamp } from './kit.js';
import { H } from './plan.js';
const tops = [0xe5ad23, 0x356eaa, 0x8f5295, 0xb83827, 0x39814c, 0xd7d7c8, 0x825034];
const cloth = tops.map((color) => new T.MeshStandardMaterial({ color, roughness: 0.78 }));
const [yellow, blue, purple, red, green, white, brown] = cloth;
const assignments = [
  // Tug team at the forward starboard lift. The handler looks across the
  // tractor at the wing walker while a second blue shirt checks the hub.
  [blue, 19.48, -54.11, 'crouch', 18.55, -53.98],
  [green, 17.08, -56.26, 'casual', 18.72, -56.63],
  [yellow, 18.62, -56.82, 'point', 16.48, -58.19],
  [blue, 19.86, -56.13, 'stand', 18.62, -56.82],
  [white, 21.68, -57.72, 'ears', 8, -70],
  [green, 22.26, -59.6, 'stand', 7, -65],
  [green, 22.98, -60.84, 'ears', 8, -71],
  // Between the parked aircraft. Keep the tug's path and the nose of
  // the aircraft parked athwartships clear, including the longer F-14.
  [green, 10.21, -26.12, 'point', 12.61, -29.32],
  [blue, 11.73, -26.59, 'stand', 10.21, -26.12],
  [brown, 12.84, -26.14, 'casual', 11.73, -26.59],
  [green, 9.36, -24.79, 'ears', 13.2, -23.81],
  [blue, 11.47, -18.09, 'crouch', 12.05, -16.47],
  [brown, 12.91, -18.45, 'stand', 11.47, -18.09],
  [purple, 15.44, -16.78, 'walk', 13, -21],
  // Catapult oversight. Port personnel are clear of the jet's left
  // wing and of the raised blast deflector behind the exhaust.
  [green, -5.32, -57.78, 'ears', 5, -63],
  [white, -6.71, -58.51, 'casual', -5.32, -57.78],
  [green, -4.03, -57.53, 'crouch', 5, -61.5],
  [green, -5.86, -55.76, 'stand', -4, -58],
  [yellow, -8.48, -56.38, 'stand', -6.71, -58.51],
  [red, -3.51, -43.28, 'walk', 0, -42.56],
  [red, -3.44, -38.32, 'crouch', 0, -38.46],
  [brown, -4.51, -37.1, 'casual', -3.44, -38.32],
  [blue, -3.69, -31.19, 'point', 1, -29.4],
  [white, -5.02, -32.06, 'stand', -3.7, -31.19],
  // Bridge-side aircraft maintenance and tow teams.
  [purple, 16.42, 12.7, 'casual', 14.94, 12.84],
  [purple, 14.85, 12.95, 'stand', 16.42, 12.7],
  [white, 13.53, 14.72, 'walk', 15.5, 12.5],
  [green, 17.83, 16.89, 'ears', 10, -71],
  [blue, 11.76, 23.05, 'crouch', 12.99, 23.26],
  [blue, 11.12, 24.71, 'stand', 11.76, 23.05],
  [yellow, 11.98, 26, 'point', 13.6, 24.6],
  [blue, 11.35, 35.52, 'walk', 12.98, 33.26],
  [yellow, 12.62, 37.47, 'stand', 13.66, 38.6],
  [brown, 13.9, 38.69, 'casual', 12.62, 37.47],
  [blue, 15.57, 39.06, 'stand', 14, 38.3],
  [white, 16.78, 38.38, 'stand', 15.57, 39.06],
  [green, -4.14, 7.52, 'point', 0, 7.88],
  [brown, -5.38, 8.36, 'casual', -4.14, 7.52],
  [red, -3.5, 10.64, 'stand', 3.7, 10.36],
  [red, -2.88, 11.94, 'crouch', 2.4, 11.03],
  [blue, -2.67, 18.23, 'walk', -3.3, 12.9],
  // Aft section and the port deck-edge observers, outside the wire run.
  [white, 10.73, 65.38, 'stand', 14.2, 69.2],
  [brown, 11.35, 66.57, 'casual', 10.73, 65.38],
  [blue, 9.47, 67.71, 'walk', 11, 65.4],
  [green, 10.52, 90.36, 'crouch', 11.9, 91.33],
  [green, 9.41, 89.32, 'stand', 10.52, 90.36],
  [white, 10.69, 88.25, 'stand', -8, 111],
  [yellow, 11.26, 102.94, 'stand', 12.69, 103.7],
  [blue, 12.75, 103.66, 'casual', 11.26, 102.94],
  [brown, 14.15, 103.67, 'walk', 13, 105],
  [white, -21.94, 116.86, 'stand', 0, 169],
  [green, -20.65, 117.85, 'ears', 0, 169],
  [yellow, -22.84, 115.68, 'casual', -21.94, 116.86],
  [blue, -38.35, -36.09, 'stand', -37.2, -39],
  [blue, -37.05, -35.55, 'crouch', -37.2, -38],
  [white, -35.8, -35.16, 'stand', 4, -62],
];
const tractors = [
  [17.56, -53.61, -0.21],
  [12.17, -14.92, 0.08],
  [11.8, -29.48, -0.05],
  [14, 24, 0.13],
  [13, 33, -0.12],
  [13, 91, 0.6],
  [-37.2, -39, Math.PI],
  [laneX, laneZ, 0],
];
const unit = new V(0, 1, 0);
function at(x, z, yaw = 0, size = 1, y = H + treadGap) {
  return new T.Matrix4().compose(
    new V(x, y, z),
    new T.Quaternion().setFromAxisAngle(unit, yaw),
    new V(size, size, size),
  );
}
function aim(x, z, a, b) {
  return Math.atan2(z - b, a - x);
}
function smooth(v) {
  return (3 - 2 * clamp(v)) * clamp(v) ** 2;
}
// Individual sight lines with a dwell, a short turn and a small settling
// motion. The launch choreography can interrupt any of these checks.
const shooterScan = [
  [0, 0.69, -0.016],
  [2.04, 1.16, -0.08],
  [4.65, 0.11, 0.005],
  [6.14, 0.48, -0.245],
  [7.73, 1.11, -0.039],
  [11.51, 0.26, 0.034],
  [13.78, 0.69, -0.016],
];
const directorScan = [
  [0, -0.13, 0.021],
  [1.49, 0.38, -0.035],
  [3.85, -0.62, -0.08],
  [6.81, 0.15, 0.036],
  [9.2, 0.52, -0.16],
  [10.33, -0.13, 0.021],
];
function sightLine(t, track) {
  const u = (t + 0.155 * Math.sin(t * 0.84) + 0.32 * Math.sin(0.31 * t)) % (track.at(-1)[0] + 1.31);
  let i = track.length - 1;
  while (i > 0 && track[i][0] > u) i--;
  const [, yaw, pitch] = track[i],
    [, prev, tilt] = track[Math.max(0, i - 1)];
  const elapsed = u - track[i][0],
    length = 0.247 + 0.246 * Math.abs(yaw - prev);
  const gaze = smooth(elapsed / length),
    settle = smooth((elapsed - 0.122) / (length + 0.21));
  return [
    prev + (yaw - prev) * (gaze + 0.095 * (gaze - settle)),
    tilt + (pitch - tilt) * gaze - 0.072 * (gaze - settle),
    prev + (yaw - prev) * settle,
  ];
}
const scale = (x, z) => new T.Matrix4().makeScale(x, 1, z);

// A broad occlusion patch under the body and smaller contact patches
// underneath the boots. They supplement the directional shadow map.
export function contacts(group, matrices) {
  const ctx = canvas(96, 96),
    g = ctx.createRadialGradient(48, 48, 0, 48, 48, 48);
  for (const [stop, alpha] of [
    [0, 0.56],
    [0.28, 0.42],
    [0.6, 0.117],
    [1, 0],
  ])
    g.addColorStop(stop, 'rgba(5,9,13,' + alpha + ')');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 96, 96);
  const mat = new T.MeshBasicMaterial({
    map: map(ctx, 2),
    transparent: true,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -0.5,
    polygonOffsetUnits: -1,
  });
  const shade = instanced(group, new T.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), mat, matrices, false);
  shade.name = 'Deck contact shadows';
  return shade;
}
const roles = ['Director', 'Tractor crew', 'Fuel', 'Ordnance', 'Maintenance', 'Safety', 'Plane captain'];
export function operationalCrew(group, year) {
  const early = year === 1963;
  const colors = early
    ? [0xf7c445, 0x3c57a4, 0x744479, 0xcc2d2b, 0x316340, 0xebebdd, 0x80573e]
    : year === 1986
      ? [0xe8af31, 0x3f69a0, 0x78468e, 0xbc3627, 0x2f7854, 0xebe9dd, 0x78503c]
      : tops;
  const rng = rand(1862),
    members = [],
    shadows = [],
    teams = new Map();
  const chassis = tractors.map(([x, z, a]) => at(x, z, a));
  const tug = towTractors(group, year, chassis),
    { wheels } = tug;
  group.userData.dutyTug = tug;
  const drive = vehicleCrew(group, year, colors[1], chassis, tug);
  for (const matrix of chassis) {
    shadows.push(matrix.clone().multiply(scale(2.91, 4.46)));
    for (const { x, z, w, r } of wheels)
      shadows.push(
        matrix
          .clone()
          .multiply(new T.Matrix4().makeTranslation(x, 0.003, z))
          .multiply(scale(2.21 * w, 1.96 * r)),
      );
  }
  // Pose one articulated template for each jersey and complexion, sharing
  // its meshes among that team. Each member gets their own joint matrices.
  for (const [i, [jersey, x, z, style, tx, tz]] of assignments.entries()) {
    const color = cloth.indexOf(jersey),
      detail = i < 14;
    const variant = detail ? 2 + (i % 2) : i % 2;
    const key = color * 4 + variant;
    if (!teams.has(key)) {
      const issue = {
        year,
        billet: ['DIR', 'FLY', 'FUEL', 'ORD', 'V2', 'SAFE', 'PC'][color],
        seed: 13 + color * 33 + variant * 11 + (variant === 3 ? 2 : 0),
        detail,
        wands: false,
      };
      const model = deckCrew(colors[color], colors[color], issue);
      const parts = [];
      model.group.traverse((o) => {
        if (o.isMesh) parts.push(o);
      });
      teams.set(key, {
        model,
        parts,
        people: [],
        issue,
        color: colors[color],
        refined: detail,
        close: detail ? parts : null,
      });
    }
    const team = teams.get(key);
    const yaw = aim(x, z, tx, tz),
      bodyYaw = (rng() - 0.5) * (style === 'point' ? 0.045 : 0.43);
    const base = at(x, z, yaw + bodyYaw, 0.936 + rng() * 0.118);
    base.scale(new V(0.966 + rng() * 0.09, 1, 0.938 + rng() * 0.117));
    const member = {
      i,
      base,
      scale: new V().setFromMatrixScale(base),
      style,
      x,
      z,
      yaw,
      tx,
      tz,
      phase: rng() * 6.283,
      rate: 0.86 + rng() * 0.24,
      bias: bodyYaw,
    };
    member.watch = watchFor(member);
    team.people.push(member);
    members.push(member);
    shadows.push(base.clone().multiply(scale(1.08, 1.16)));
    member.footprints = shadows.length;
    shadows.push(base, base);
  }
  for (const [key, team] of teams) {
    team.draw = team.parts.map((part) => {
      fitJoints(part.geometry, team.people.length);
      const batch = new T.InstancedMesh(part.geometry, part.material, team.people.length);
      batch.customDepthMaterial = part.customDepthMaterial;
      batch.name = roles[Math.floor(key / 4)] + ' · ' + part.name;
      batch.castShadow = batch.receiveShadow = true;
      batch.instanceMatrix.setUsage(T.DynamicDrawUsage);
      group.add(batch);
      return batch;
    });
  }
  const operators = [];
  for (const [x, z, role, rot] of [
    [-4.55, -75.36, 'director', aim(-4.55, -75.36, 7.1, -70)],
    [18.7, -68.21, 'shooter', Math.PI * 0.5],
  ]) {
    const model = deckCrew(colors[0], colors[0], {
      year,
      billet: role === 'shooter' ? 'CAT' : 'DIR',
      wands: true,
      detail: true,
      seed: role === 'director' ? 94 : 27,
    });
    const body = model.group;
    body.position.set(x, H + treadGap, z);
    body.rotation.y = rot;
    body.name = role === 'director' ? 'Flight deck director' : 'Catapult officer';
    group.add(body);
    const base = at(x, z, rot);
    shadows.push(base.clone().multiply(scale(1.31, 1.3)));
    operators.push({ model, role, rot, base, footprints: shadows.length });
    shadows.push(base, base);
  }
  const ground = contacts(group, shadows);
  ground.instanceMatrix.setUsage(T.DynamicDrawUsage);
  const contact = new T.Matrix4(),
    local = new T.Matrix4(),
    footprintSize = new V();
  // Project each boot into the deck, sliding contact forward from heel to
  // toe as the ankle rolls. The shadow stretches back out as the foot lands.
  function shadeFeet({ base, footprints }, legs) {
    for (const [i, { foot, clearance }] of legs.entries()) {
      const angle = foot.rotation.z;
      const flat = Math.cos(angle);
      const toe = 0.048 * flat - 0.097 * Math.sin(angle);
      const contactScale = 1 - 0.78 * smooth((clearance || 0) / 0.094);
      local
        .makeRotationY(foot.rotation.y)
        .scale(footprintSize.set((0.245 + 0.268 * flat) * contactScale, 1, 0.264 * contactScale));
      local.setPosition(foot.position.x + toe, 0.0012, foot.position.z);
      ground.setMatrixAt(footprints + i, contact.multiplyMatrices(base, local));
    }
  }
  group.userData.personnel = members.length + operators.length + 3;
  group.userData.deckTeams = members;
  const m = new T.Matrix4(),
    orientation = new T.Quaternion(),
    spot = new V(),
    bodyShade = scale(1.08, 1.16);
  let previous = -1,
    lastDark,
    lastCycle,
    lastOperation;
  const animate = (t, op, jet, night = 0) => {
    const dark = night >= 0.48;
    const cycle = op?.mode === 'launch' ? op.elapsed : -1;
    if (previous === t && lastCycle === cycle && op === lastOperation && dark === lastDark) return;
    lastDark = dark;
    previous = t;
    lastCycle = cycle;
    lastOperation = op;
    tug.update(t);
    drive(t, op);
    const first = (chassis.length - 1) * 5;
    for (let i = first; i < first + 5; i++) {
      contact.copy(shadows[i]);
      contact.elements[14] -= tug.distance;
      ground.setMatrixAt(i, contact);
    }
    const launch = cycle >= 0 && cycle < 6;
    const ready = launch ? smooth(cycle / 0.57) * (1 - smooth((cycle - 2.35) / 0.84)) : 0;
    const signal = launch ? 0.43 * smooth(cycle / 0.79) + 0.57 * smooth((cycle - 1.63) / 0.97) : 0;
    const release = launch ? 1 - smooth((cycle - 3.48) / 1.28) : 0;
    for (const operator of operators) {
      const { model, role, rot } = operator;
      model.signalLights(dark);
      const shooter = role === 'shooter';
      // Both officers stay clear of the jet. The catapult officer checks
      // forward and back before looking along the bow during the stroke.
      const clock = t * (shooter ? 1 : 1.29) + (shooter ? 0 : 2.3);
      const [look, pitch, follow] = sightLine(clock, shooter ? shooterScan : directorScan);
      const action = shooter ? signal * release : ready;
      const idle = 1 - action;
      // Look toward the next station before the neck and shoulders catch up.
      const lead = model.neck.children[0].userData.lead;
      if (lead) {
        const [ahead, tilt] = sightLine(clock + 0.183, shooter ? shooterScan : directorScan);
        lead.set((look - ahead) * 10.6, (tilt - pitch) * 10.6).multiplyScalar(idle);
      }
      const shift = 0.56 * Math.sin(clock * 0.935) + 0.44 * Math.sin(clock * 0.381 + 1.5);
      model.pose(
        role,
        t,
        action,
        (look - 0.164 * follow) * idle,
        (pitch + 0.017 * Math.sin(clock * 1.56)) * idle + 0.094 * action,
      );
      const hip = model.torso.parent;
      hip.rotation.y += 0.164 * follow * idle;
      hip.rotation.x += 0.046 * shift * idle;
      hip.rotation.z += (0.014 * Math.sin(clock * 1.16) - 0.041 + 0.024 * shift) * idle;
      model.neck.rotation.x -= 0.038 * shift * idle;
      for (const a of model.arms) {
        a.elbow.rotation.z += 0.052 * Math.sin(clock * 1.41 + a.side) * idle;
        a.shoulder.rotation.z += 0.055 * Math.sin(clock * 1.13 + a.side * 0.84) * idle;
        a.hand.rotation.x += idle * 0.077 * Math.sin(clock * 0.81 + a.side);
      }
      model.bend();
      model.group.rotation.y = rot;
      shadeFeet(operator, model.legs);
    }
    for (const { model, parts, people, draw } of teams.values()) {
      for (const [k, person] of people.entries()) {
        const w = person.watch(t);
        person.base.compose(
          spot.set(w.x, H + treadGap, w.z),
          orientation.setFromAxisAngle(unit, w.yaw),
          person.scale,
        );
        model.pose(...attend(person, w, t, op, jet));
        ground.setMatrixAt(person.footprints - 1, contact.multiplyMatrices(person.base, bodyShade));
        shadeFeet(person, model.legs);
        model.bend(k);
        model.group.updateMatrixWorld(true);
        for (let j = 0; j < parts.length; j++)
          draw[j].setMatrixAt(k, m.multiplyMatrices(person.base, parts[j].matrixWorld));
      }
      for (const batch of draw) {
        batch.instanceMatrix.needsUpdate = true;
        if (!batch.boundingSphere) {
          batch.computeBoundingSphere();
          batch.boundingSphere.radius += 1.72 + Math.max(...people.map((p) => 2 * p.travelRadius));
        }
      }
    }
    ground.instanceMatrix.needsUpdate = true;
  };
  // The watch route may bring a worker from the far lift right past
  // the lens. Distance is evaluated from the current pose even when time
  // is held. Retain the same joint slots and matrices for both meshes.
  const vp = new T.Matrix4(),
    view = new T.Matrix4(),
    frustum = new T.Frustum();
  const bubble = new T.Sphere(new V(), 3.8),
    viewPoint = new V();
  function inspect(team) {
    const worker = deckCrew(team.color, team.color, { ...team.issue, detail: true });
    const close = [];
    worker.group.traverse((part) => {
      if (!part.isMesh) return;
      const base = team.parts[close.length];
      if (!base || part.name !== base.name) throw new Error('Mismatched clothing ' + part.name);
      for (const name of ['above', 'below', 'centreShift']) {
        const attr = base.geometry.getAttribute(name);
        if (attr) part.geometry.setAttribute(name, attr);
      }
      close.push(part);
    });
    if (close.length !== team.parts.length) throw new Error('Incomplete flight deck rig');
    return close;
  }
  animate.focus = (camera) => {
    camera.updateMatrixWorld();
    group.updateWorldMatrix(true, false);
    view.multiplyMatrices(camera.matrixWorldInverse, group.matrixWorld);
    vp.multiplyMatrices(camera.projectionMatrix, view);
    frustum.setFromProjectionMatrix(vp);
    const f = camera.projectionMatrix.elements[5];
    for (const team of teams.values()) {
      let pixels = 0;
      for (const person of team.people) {
        bubble.center.setFromMatrixPosition(person.base);
        bubble.center.y += 0.93;
        if (!frustum.intersectsSphere(bubble)) continue;
        const depth = -viewPoint.copy(bubble.center).applyMatrix4(view).z;
        pixels = Math.max(pixels, (832 * f) / Math.max(0.2, depth));
      }
      const visible = pixels > 0;
      for (const mesh of team.draw) mesh.visible = visible;
      const high = team.issue.detail || pixels > (team.refined ? 63 : 82);
      if (team.refined === high || !visible) continue;
      if (high) team.close ??= inspect(team);
      const detail = high ? team.close : team.parts;
      for (const [j, draw] of team.draw.entries()) {
        draw.geometry = detail[j].geometry;
        draw.material = detail[j].material;
      }
      team.refined = high;
    }
  };
  // A detached level is outside the scene traversal on a year change.
  animate.release = () => {
    for (const t of teams.values()) {
      if (!t.close || t.parts === t.close) continue;
      for (const o of t.refined ? t.parts : t.close) o.geometry.dispose();
    }
  };
  animate(0);
  return animate;
}
