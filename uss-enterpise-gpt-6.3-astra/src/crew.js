import { lightKit } from './sky-key.js';
// Articulated deck crew. The skeleton is in metres, Y up, looking along +X.
// A 0.2 mm clearance keeps the tread away from coplanar deck triangles.
import * as T from 'three';
import { bendCloth } from './limbs.js';
import { issue } from './deck-issue.js';
import { crewHead } from './cranial.js';
import { flightBoot, floatCoat, glove, leg, sleeve } from './uniforms.js';

export const treadGap = 0.0002;
const sides = [-1, 1],
  { sin, cos, sqrt, hypot, PI } = Math;
const skinTones = [0xac704c, 0x7c503b, 0xc28c69, 0xc69a7b, 0x875237, 0xb27c5e, 0x674334, 0xb78267];

const wand = new T.MeshBasicMaterial({ color: new T.Color(4.3, 1.43, 0.21), toneMapped: false });
const lightStick = new T.CylinderGeometry(0.021, 0.022, 0.2622, 14);
const vertical = new T.Vector3(0, -1, 0);
const V = (...p) => new T.Vector3(...p);
const hex = (m) => m?.color?.getHex() ?? m;
const lerp = (a, b, t) => a + (b - a) * t;
const smooth = (x) => {
  const t = Math.min(1, Math.max(0, x));
  return t * t * (3 - 2 * t);
};
const styles = ['stand', 'casual', 'walk', 'salute', 'crouch', 'ears', 'director', 'shooter', 'point'];
const upperArm = 0.313,
  forearm = 0.262,
  thigh = 0.445,
  tibia = 0.429,
  kneeDown = 0.5448;
function node(parent, name, x = 0, y = 0, z = 0) {
  const n = new T.Group();
  n.name = name;
  n.position.set(x, y, z);
  parent.add(n);
  return n;
}
// Rotate a rigid boot about the ankle, maintaining the lowest tread or toe
// exactly on deck through heel rise, toe-off and the catapult officer's kneel.
// Only the convex profile of the sole can touch the ground. Cache its
// vertices so dozens of walking legs can run the same exact support test.
const profiles = new WeakMap();
function support(geo) {
  if (profiles.has(geo)) return profiles.get(geo);
  const a = geo.attributes.position,
    low = new Map();
  for (let i = 0; i < a.count; i++) {
    const x = a.getX(i);
    low.set(x, Math.min(low.get(x) ?? Infinity, a.getY(i)));
  }
  const hull = [];
  for (const [x, y] of [...low].sort((a, b) => a[0] - b[0])) {
    while (hull.length > 1) {
      const [u, v] = hull.at(-2),
        [r, s] = hull.at(-1);
      if ((r - u) * (y - v) > (s - v) * (x - u)) break;
      hull.pop();
    }
    hull.push([x, y]);
  }
  const out = hull.flat();
  profiles.set(geo, out);
  return out;
}
function bootRise(boot, roll) {
  if (roll === 0) return 0.097;
  const pts = support(boot.geometry);
  const sx = sin(roll),
    cy = cos(roll);
  let h = 0;
  for (let i = 0; i < pts.length; i += 2) h = Math.max(h, (0.097 - pts[i + 1]) * cy - pts[i] * sx);
  return h;
}
function lowerLimb(limb, hip, step, roll, width, pose, shift = 0) {
  const { side, upper, lower, foot, boot } = limb;
  const ankle = pose?.ankle ?? bootRise(boot, roll);
  limb.clearance = pose?.lift ?? 0;
  foot.position.set(step, ankle, width * side);
  foot.rotation.set(0, (pose?.yaw ?? 0) - side * 0.094, roll, 'YXZ');
  // Locate the knee at the intersection of two circles in the leg plane.
  // This leaves the thigh and shin lengths unchanged for every pose.
  const dz = side * (width - 0.103) - shift;
  const dy = hip - ankle,
    d = hypot(step, dy, dz);
  const along = (d * d + thigh * thigh - tibia * tibia) / (2 * d);
  const across = sqrt(Math.max(0, thigh * thigh - along * along));
  const knee = V(step, -dy, dz)
    .multiplyScalar(along / d)
    .addScaledVector(V(dy, step, 0).normalize(), across);
  upper.position.set(0, hip, side * 0.103 + shift);
  lower.position.copy(upper.position).add(knee);
  upper.quaternion.setFromUnitVectors(vertical, knee.normalize());
  lower.quaternion.setFromUnitVectors(vertical, V().subVectors(foot.position, lower.position).normalize());
}
function swing(arm, lift, spread, bend, twist = 0, wrist = 0) {
  const { shoulder, elbow, hand, side } = arm;
  shoulder.rotation.set(-side * spread, side * twist, lift, 'ZXY');
  elbow.rotation.set(0, 0, bend);
  hand.rotation.set(0, 0, wrist);
}
// Direct the glove to a helmet contact point. Resolve the elbow toward an
// outboard pole so the upper arm clears the flotation vest.
export function reach(arm, goal, pole, palm) {
  const { shoulder, elbow, hand } = arm;
  const axis = goal.sub(shoulder.position),
    d = axis.length();
  const along = (d * d + upperArm ** 2 - forearm ** 2) / (2 * d);
  axis.normalize();
  const delta = pole
    .addScaledVector(axis, -axis.dot(pole))
    .normalize()
    .multiplyScalar(sqrt(Math.max(0, upperArm ** 2 - along ** 2)))
    .addScaledVector(axis, along);
  const below = axis.multiplyScalar(d).sub(delta).normalize();
  shoulder.quaternion.setFromUnitVectors(vertical, delta.normalize());
  const end = new T.Quaternion().setFromUnitVectors(vertical, below);
  elbow.quaternion.copy(shoulder.quaternion).invert().multiply(end);
  hand.quaternion.copy(end).invert().multiply(new T.Quaternion().setFromUnitVectors(vertical, palm.normalize()));
}

export function deckCrew(
  jersey,
  helmet,
  { wands = true, detail = wands, seed = 0, year = 2012, billet = '' } = {},
) {
  const index = Math.abs(Math.floor(seed)),
    gait = 0.94 + 0.116 * sin(index * 21.734),
    handed = cos(index * 6.838),
    color = hex(jersey);
  const { pants, gloves, cargo, cut } = issue(year, billet, index);
  const group = new T.Group(),
    rig = node(group, 'Deck crew · articulated');

  const waist = node(rig, 'Pelvis'),
    torso = floatCoat(color, pants, detail, index, year, billet, cut);
  waist.add(torso);
  const neck = node(waist, 'Neck pivot', 0.008, 0.532);
  const head = crewHead({
    skin: skinTones[index % skinTones.length],
    color: hex(helmet),
    variant: index,
    detail,
    year,
    safety: billet === 'SAFE',
    billet,
  });
  head.rotation.y = -PI / 2;
  head.position.y = 0.023;
  neck.add(head);
  const legs = sides.map((side) => {
    const [upper, lower] = leg(pants, side, detail, cargo, cut);
    rig.add(upper, lower);
    const foot = node(rig, 'Ankle'),
      boot = flightBoot(detail);
    boot.position.y = -0.097;
    foot.add(boot);
    return { side, upper, lower, foot, boot };
  });
  const arms = sides.map((side) => {
    const shoulder = node(waist, 'Shoulder', -0.005, 0.439, side * 0.202);
    const [top, bottom] = sleeve(color, detail, side, year);
    shoulder.add(top);
    const elbow = node(shoulder, 'Elbow', 0, -upperArm);
    elbow.add(bottom);
    const hand = node(elbow, 'Wrist', 0, -forearm);
    const palm = glove(side, detail, billet === 'DRIVER' ? 'wheel' : billet === 'AIR' && side === 1, gloves);
    hand.add(palm);
    const fingers = palm.children[0];
    let nightGlove, stick;
    if (wands) {
      nightGlove = glove(side, detail, true, gloves);
      hand.add(nightGlove);
      stick = new T.Mesh(lightStick, wand);
      stick.name = 'Signal wand';
      stick.position.set(0.005, -0.2131, -side * 0.028);
      hand.add(stick);
    }
    const tip = node(hand, 'Wand tip', 0.005, wands ? -0.3442 : -0.173, -side * 0.028);
    return { shoulder, elbow, hand, tip, side, fingers, palm, nightGlove, stick, top, bottom };
  });
  function lower(t, stride = 0, lean = 0) {
    const hip = lerp(0.968 - 0.074 * stride * stride, kneeDown, t);
    waist.position.y = hip;
    waist.rotation.z = -0.028 - lean - 0.338 * t;
    for (const limb of legs) {
      const back = limb.side === 1;
      const step = lerp(limb.side * (0.032 + 0.196 * stride), back ? -0.398 : 0.455, t);
      const roll = lerp(stride ? Math.min(0, step) * 1.8 : 0, back ? -1.46 : 0, t);
      lowerLimb(limb, hip, step, roll, 0.132 + 0.036 * t);
    }
  }
  // Solve the two legs together. Limit hip height by actual reachable
  // length for both feet before solving knees, including ankle roll.
  function weightTransfer(w, down, lean, breath) {
    const shift = w.moving ? -0.038 * w.sway : w.shift * (1 - down);
    let hip = w.moving
      ? 0.963 - 0.049 * w.pace + (0.039 + 0.004 * handed) * w.bob * w.pace
      : 0.963 - 0.003 * breath;
    hip = lerp(hip, kneeDown, down);
    for (let i = 0; i < 2; i++) {
      const limb = legs[i],
        p = w.feet[i],
        s = limb.side;
      if (!w.moving) {
        // The back foot steps away first, then the knee goes down. The
        // front foot supports the weight while reaching over the thigh.
        const q = s > 0 ? smooth(down * 2.62) : smooth((down - 0.415) * 2.48);
        p.x = lerp(-s * 0.032, s > 0 ? -0.398 : 0.455, q);
        p.z = s * (0.132 + 0.036 * q);
        p.roll = s > 0 ? -1.46 * smooth(down * 2.12) : 0;
        p.lift = 0.069 * sin(PI * q) ** 2;
        p.yaw = 0;
      }
      p.ankle = bootRise(limb.boot, p.roll) + p.lift;
      hip = Math.min(
        hip,
        p.ankle + sqrt(Math.max(0.01, (thigh + tibia - 0.003) ** 2 - p.x * p.x - (p.z - 0.103 * s - shift) ** 2)),
      );
    }
    waist.position.set(0, hip, shift);
    waist.rotation.z = -0.042 - lean - 0.338 * down + 0.013 * breath;
    for (let i = 0; i < 2; i++) {
      const p = w.feet[i];
      lowerLimb(legs[i], hip, p.x, p.roll, p.z * p.side, p, shift);
    }
  }
  function touch(a, goal, pole, palm, q) {
    if (q <= 1e-4) return;
    const { shoulder, elbow, hand } = a;
    const start = [shoulder, elbow, hand].map((o) => o.quaternion.clone());
    reach(a, goal, pole, palm);
    [shoulder, elbow, hand].forEach((obj, i) => obj.quaternion.slerp(start[i], 1 - q));
  }
  const kneel = (t) => lower(t);
  // All inputs are absolute. A rig can drive several instances in one frame.
  function pose(style = 'stand', time = 0, amount = 1, lookYaw = 0, lookPitch = 0, w = null) {
    if (!styles.includes(style)) style = 'stand';
    const q = T.MathUtils.clamp(amount, 0, 1),
      phase = time * (1.61 + 0.135 * handed) + index * 0.75 + 0.134 * sin(0.72 * time + index);
    const shot = style === 'shooter';
    const down = shot ? smooth((q - 0.45) / 0.33) : style === 'crouch' ? q : 0;
    const throwForward = shot ? smooth((q - 0.78) / 0.22) : 0;
    const stride = w ? w.stride : style === 'walk' ? (0.75 + 0.18 * sin(phase)) * q : 0;
    const lean =
      (style === 'casual'
        ? 0.046 * q
        : shot
          ? 0.174 * down * (1 - throwForward)
          : w?.moving
            ? 0.094 * w.pace
            : 0) + (w?.lean || 0);
    if (w) weightTransfer(w, down, lean, sin(phase * 0.88));
    else lower(down, stride, lean);
    const travel = w?.moving ? w.pace : 0;
    const swingLag = travel ? w.sway * travel : 0;
    const load = travel ? Math.sin(2 * PI * w.fraction) * travel : 0;
    waist.rotation.x = w?.moving ? 0.025 * w.sway : (w?.shift ?? 0) * 0.69 + 0.016 * sin(phase * 0.71);
    waist.rotation.y =
      (style === 'casual' ? 0.14 * q : 0) - (stride + 0.15 * swingLag) * 0.122 * gait + (w?.twist || 0);
    waist.rotation.z += 0.017 * load;
    // Keep the head level while shoulders cross the loaded leg. Shift
    // the sternum and clavicles together with the inhalation.
    const inhale = 0.5 + 0.39 * sin(phase * 0.85) + 0.11 * sin(phase * 1.7 - 0.62);
    torso.scale.set(1 + 0.009 * inhale, 1 + 0.0057 * inhale, 1 + 0.006 * inhale);
    neck.position.y = 0.532 + 0.0035 * inhale;
    neck.position.x = 0.008 + 0.008 * load - 0.006 * travel;
    neck.rotation.set(
      0.017 * sin(phase * 0.6) - 0.021 * swingLag,
      lookYaw + 0.028 * sin(phase * 0.53) + 0.092 * stride,
      lookPitch + 0.016 * cos(phase) + down * 0.231 + lean * 0.44 - 0.015 * load,
      'YZX',
    );
    for (const a of arms) {
      const s = a.side,
        right = s === 1;
      a.shoulder.position.y = 0.439 + 0.0039 * inhale + 0.009 * s * stride;
      if (a.fingers) a.fingers.rotation.x = style === 'point' ? 1.31 * smooth(q) : shot ? 1.29 * throwForward : 0;
      let lift = -0.104 + 0.038 * s + 0.038 * sin(phase + s),
        spread = 0.155,
        bend = 0.288 + 0.062 * s + 0.045 * cos(phase),
        twist = 0.14,
        wrist = -0.11;
      if (style === 'walk') {
        const pendulum = (0.976 * stride + 0.19 * swingLag) * gait * (1 + 0.069 * s * handed);
        lift += s * pendulum * 0.422 - 0.046 * travel;
        bend += 0.13 * travel + 0.117 * s * (0.82 * stride + 0.53 * swingLag);
        spread += 0.039 * travel + 0.028 * s * swingLag;
        wrist -= 0.119 * s * (0.63 * stride + 0.74 * swingLag);
        twist += s * (0.131 * pendulum - 0.038 * swingLag);
      } else if (style === 'casual' && right) {
        lift = lerp(lift, -0.51, q);
        spread = lerp(spread, 0.42, q);
        bend = lerp(bend, 1.27, q);
        twist = lerp(twist, 0.98, q);
        wrist = lerp(wrist, 0.11, q);
      } else if (style === 'salute' && right) {
        reach(a, V(0.138, 0.589, 0.215), V(0.2, -0.34, 0.85), V(-0.35, 0.68, -0.81));
        continue;
      } else if (style === 'crouch') {
        lift = lerp(lift, s * 0.32 + 0.22, q);
        bend = lerp(bend, 0.59, q);
        spread = 0.17 + q * 0.063;
        twist = 0.3;
      } else if (style === 'director') {
        const spin = time * 7 + (right ? PI : 0);
        lift = lerp(lift, 2.46 + 0.25 * sin(spin), q);
        spread = lerp(spread, 0.332 + 0.18 * cos(spin), q);
        bend = lerp(bend, 0.41 + 0.11 * cos(spin), q);
        twist = 0.15;
        wrist = lerp(wrist, 0.084 * sin(spin), q);
      } else if (shot) {
        if (right) {
          const up = smooth(q / 0.45),
            spin = time * 8;
          lift = lerp(lerp(lift, 2.59 + 0.21 * sin(spin), up), 0.327, down) + 1.397 * throwForward;
          spread = lerp(0.153, 0.263 + 0.12 * cos(spin), up * (1 - down));
          bend = lerp(lerp(0.25, 0.373, up), 0.19, down);
          twist = 0.09;
          wrist = lerp(-0.06, 0, down);
        } else {
          lift = lerp(lift, 0.36, down);
          spread = 0.119 + 0.14 * down;
          bend = 0.32;
        }
      } else if (style === 'point' && right) {
        lift = lerp(lift, 1.47, q);
        spread = 0.056;
        bend = 0.155;
        twist = -0.22;
        wrist = -0.015;
      }
      if (w) {
        const point = style === 'point' && right ? q : 0;
        const wave = w.wave || 0;
        if (right && wave > 0) {
          lift = lerp(lift, 2.08 + 0.29 * sin(time * 6.7), wave);
          spread = lerp(spread, 0.24 + 0.1 * cos(time * 6.7), wave);
          bend = lerp(bend, 0.41 + 0.29 * cos(time * 6.7), wave);
          wrist += wave * 0.25 * sin(time * 6.7);
        }
        lift += 0.052 * sin(phase + s) + point * 0.075 * sin(phase * 1.27);
        spread += s * 0.026 * sin(phase * 0.88);
        bend += 0.053 * cos(phase + s) + point * 0.09 * sin(phase * 1.4) + point * (1 - point) * 1.48;
        wrist += 0.061 * sin(phase * 1.41);
        if (right) {
          twist += 0.11 * cos(time * 1.3) * point;
          lift += w.reach * 0.38;
          bend += w.reach * 0.22;
          twist -= w.reach * 0.16;
        }
      }
      swing(a, lift, spread, bend, twist, wrist);
      if (shot && !right && down > 0) {
        touch(a, V(-0.157, 0.137, -0.148), V(-0.9, -0.54, -0.75), V(-0.1, 0.29, 0.95), down);
      }
      const cover = Math.max(style === 'ears' ? q : 0, w?.protect || 0, (!right && w?.radio) || 0);
      if (cover > 0) {
        // Target a point on the ear defender in the moving head frame.
        // Guide the wrist outside the vest before cupping the shell.
        const raise = smooth(cover);
        const local = new T.Quaternion().setFromEuler(new T.Euler(-0.135 * s, 0, PI - 0.135, 'ZXY'));
        const grip = neck.quaternion.clone().multiply(local);
        const contact = V(0.006, 0.125, 0.144 * s)
          .applyQuaternion(neck.quaternion)
          .add(neck.position);
        const wristGoal = contact.addScaledVector(V(0, -0.078, 0).applyQuaternion(grip), -1);
        const upper = a.shoulder.quaternion.clone();
        const lower = upper.clone().multiply(a.elbow.quaternion);
        const startHand = lower.clone().multiply(a.hand.quaternion);
        const start = a.shoulder.position
          .clone()
          .addScaledVector(vertical.clone().applyQuaternion(upper), upperArm)
          .addScaledVector(vertical.clone().applyQuaternion(lower), forearm);
        const arc = 4 * raise * (1 - raise);
        const goal = start.lerp(wristGoal, raise).addScaledVector(V(0.277, 0.038, 0.072 * s), arc);
        const dir = goal.clone().sub(a.shoulder.position);
        const maxReach = upperArm + forearm - 0.0001;
        if (dir.length() > maxReach) goal.copy(a.shoulder.position).add(dir.setLength(maxReach));
        const pole = V(0.42, -0.67, 0.68 * s);
        const q0 = smooth(raise / 0.27);
        const elbowStart = V(0, -upperArm, 0).applyQuaternion(upper);
        reach(a, goal, elbowStart.lerp(pole, q0), V(0, 1, 0));
        const worldHand = startHand.slerp(grip, smooth(Math.min(1, raise * 1.22)));
        a.hand.quaternion.copy(a.shoulder.quaternion).multiply(a.elbow.quaternion).invert().multiply(worldHand);
      } else if (w?.rest > 0 && !right) {
        touch(a, V(0.094, 0.111, -0.209), V(-0.39, -0.5, -0.46), V(-0.18, -0.91, 0.56), w.rest);
      }
    }
  }
  function signalLights(lit) {
    if (!wands) return;
    for (const a of arms) {
      a.palm.visible = !lit;
      a.nightGlove.visible = a.stick.visible = lit;
      a.tip.position.y = lit ? -0.3442 : -0.173;
    }
  }
  const bend = (slot = 0) => bendCloth(waist, legs, arms, slot);
  pose();
  bend();
  if (detail) lightKit(group);
  // The heel stays on the cab floor as the toe rests on a pedal.
  function sit(hip, step, width, roll, level) {
    waist.position.set(0, hip, 0);
    for (const leg of legs)
      lowerLimb(leg, hip, step, roll, width, { ankle: level + bootRise(leg.boot, roll), yaw: 0.094 * leg.side });
  }
  return { group, arms, legs, torso, waist, neck, sit, kneel, pose, signalLights, bend };
}
export function directorPose(crew, time) {
  crew.pose('director', time, 1);
}
export function shooterPose(crew, k, time) {
  const q = k < 0.7 ? 0.45 : k < 0.85 ? 0.45 + (k - 0.7) * 2.2 : 0.78 + (k - 0.85) * (0.22 / 0.15);
  crew.pose('shooter', time, q);
}
