import { rotorData } from './rotorcraft.js';
import { displayOnly } from './aircraft.js';
import { V, clamp, mix } from './kit.js';
import { H, lane, catX, slope, wires } from './plan.js';
import { updateWheels } from './running-gear.js';
import { configureFlight } from './aircraft.js';
export const smooth = (x) => {
  x = clamp(x);
  return x * x * (3 - 2 * x);
};
const cam = (x, y, z) => new V(x, y, z);
export function newOp(mode) {
  return {
    mode,
    error: 0,
    stick: 0,
    elapsed: 0,
    step: 0,
    hookAt: null,
    drop: null,
    impact: -1,
    hit: new V(),
    hook: null,
    stage: '',
    power: 0,
    rate: 1,
    plates: 0,
    // The formation photograph shows very little disturbed water.
    // Six knots here is an illustrative slow pass.
    speed: mode === 'flag' ? (6 * 1852) / 3600 : 12.346,
    noise: '',
    follow: false,
  };
}
export function release(op, fx, surface) {
  const p = fx.bomb.position.clone();
  // Match the animation's velocity at separation. The ship stays at the
  // origin while the ocean passes astern, including after water contact.
  const velocity = new V(-86 / 93, 4.88, -86);
  const parameter = new V();
  const small = op.type !== 'F18';
  const reach = small ? 0.266 : 1.101;
  const t0 = (velocity.y + Math.sqrt(velocity.y ** 2 + 19.62 * p.y)) / 9.81;
  const direction = new V();
  const contact = (t) => {
    direction.copy(velocity);
    direction.y -= 9.81 * t;
    op.hit.copy(p).addScaledVector(velocity, t);
    op.hit.y -= 4.905 * t * t;
    op.hit.addScaledVector(direction.normalize(), reach);
    const y = surface ? surface(op.hit.x, op.hit.z, t, parameter) : 0;
    const height = op.hit.y - y;
    op.hit.y = y;
    return height;
  };
  let lo = t0 - 0.16,
    hi = t0 + 0.16;
  // The bracket straddles the local swell, including the forward tip.
  // Refine contact below one millisecond, independently of frame time.
  for (let i = 0; i < 13; i++) {
    const t = (lo + hi) / 2;
    if (contact(t) > 0) lo = t;
    else hi = t;
  }
  contact(hi);
  op.drop = {
    t: op.elapsed,
    p,
    velocity,
    flight: hi,
    rotation: fx.bomb.quaternion.clone(),
    small,
    parameter,
    drift: op.speed,
  };
}
// Correct for the axle's offset and the tire radius as pitch changes.
const rollHeight = (wheel, pitch) =>
  0.0005 + Math.sin(pitch) * wheel.position.z + (1 - Math.cos(pitch)) * wheel.userData.radius;
function launch(op, jet) {
  const t = op.elapsed,
    roll = clamp((t - 2.6) / 2.6),
    fly = Math.max(0, t - 5.2);
  // Ease into cruise speed without a velocity jump at the end of the climb.
  const accel = Math.min(fly, 2);
  const d = 93 * roll * roll + 71.54 * accel + 3.615 * accel * accel + 86 * (fly - accel);
  const z = -65 - d,
    boost = smooth((t - 4.77) / 1.32);
  const rise = 1.22 * accel * accel + 4.88 * (fly - accel);
  jet.position.set(catX(z), H + rise + rollHeight(jet.getObjectByName('gear1'), boost * 0.108), z);
  jet.rotation.set(boost * (0.108 - 0.055 * smooth((fly - 2) / 1.6)), 0.01075, 0, 'YXZ');
  op.gear = 1 - smooth((fly - 0.54) / 1.48);
  op.plates = smooth(t / 1.13) * (1 - smooth((t - 5.47) / 1.67));
  op.power = 0.16 + 0.84 * smooth((t - 0.22) / 1.85) - 0.4 * smooth((t - 6.1) / 1.49);
  op.noise = t > 2.6 && t < 5.29 ? 'steam' : '';
  if (op.drop) {
    op.impact = t - op.drop.t - op.drop.flight;
    if (op.impact >= 0 && op.impact < 2.12) op.noise = 'splash';
    op.stage = op.impact < 0 ? 'away' : op.impact < 1.41 ? 'splash' : 'done';
  } else op.stage = t < 2.6 ? 'spin' : t < 5.2 ? 'fire' : t < 7.7 ? 'climb' : 'ready';
  op.follow = true;
  const u = smooth((t - 0.8) / 6.19);
  op.camera = cam(29, 7, -18).lerp(cam(19, 5, 24), u);
  op.focus = jet.position.clone().add(cam(0, 1.88, -0.38));
}
function recovery(op, jet, scale) {
  const t = op.elapsed,
    g = t - 9.56,
    latched = op.hookAt !== null && !op.waveoff;
  const decel = clamp(g / 2.38),
    stopped = decel >= 1;
  const d = g < 0 || !latched ? 61 * g : 72.59 * (2 * decel - decel * decel);
  // Solve the touchdown datum from the selected jet, so its own hook
  // meets the third wire as the tires reach the moving deck.
  const yaw = Math.atan2(slope, scale),
    wheel = jet.getObjectByName('gear1');
  if (!op.touch) {
    const a = 0.097,
      hook = jet.getObjectByName('hook'),
      v = hook.position;
    const drop = rollHeight(wheel, a) + v.y * Math.cos(a) - v.z * Math.sin(a) - 0.106;
    const length = jet.getObjectByName('hook-tip').position.z;
    const aft = v.z * Math.cos(a) + v.y * Math.sin(a) + Math.sqrt(Math.max(0, length * length - drop * drop));
    const z = wires[2] * scale - Math.cos(yaw) * aft;
    const wheelZ = z + Math.cos(yaw) * (wheel.position.z * Math.cos(a) + Math.sin(a) * wheel.userData.radius);
    op.touch = { z, wheelZ, wheelX: lane(wheelZ / scale), yaw };
  }
  const z = op.touch.z - d,
    climb = latched ? 0 : Math.max(0, g - 0.35);
  const pitch = g < 0 ? 0.097 : latched ? 0.097 * (1 - smooth(g / 0.72)) : 0.093 + 0.073 * smooth(g / 0.79);
  jet.rotation.set(pitch, yaw, 0, 'YXZ');
  const lift = rollHeight(wheel, pitch);
  jet.position.set(lane(z / scale), H + lift + Math.max(0, -g) * 3.77 + 1.75 * climb * climb, z);
  op.gear = 1 - smooth((climb - 1.25) / 1.44);
  op.hookDown = latched ? smooth((t - op.hookAt) / 0.68) : 0;
  op.power = g < 0 ? 0.44 : latched ? 0.52 * (1 - smooth(g / 1.56)) + 0.05 : 0.99;
  op.stage =
    t < 8.74
      ? latched
        ? 'down'
        : 'approach'
      : latched
        ? g < 0
          ? 'final'
          : stopped
            ? 'trapped'
            : 'wire'
        : 'bolter';
  op.noise = g >= 0 && g < 0.7 ? 'steam' : '';
  op.follow = true;
  const v = smooth((t - 6.89) / 3.75);
  op.camera = cam(6.6, 9.4, 38).lerp(cam(30, 7.4, 17), v);
  op.focus = jet.position.clone().add(cam(0, 1.32, -2.8 + v * 2));
  if (!latched && g > 4) op.stage = 'missed';
  if (op.manual) {
    const w = smooth((t - 8.48) / 1.02);
    if (!op.lock) op.stage = 'manual';
    jet.position.x += op.error * (1 - w);
    jet.rotation.z = -op.stick * 0.19 * (1 - w);
    jet.rotation.y -= op.stick * 0.038 * (1 - w);
    op.focus.x += op.error * (1 - w);
    if (op.waveoff) {
      op.stage = t < 12 ? 'waveoff' : 'missed';
      jet.position.y = H + 4.28 + 6.3 * (t - 8.48);
      jet.position.x += op.error * w;
      jet.rotation.x = 0.138;
      op.focus.copy(jet.position).add(cam(0, 1.3, -2.8));
    }
  }
}
export function simulate(op, air, fx, year, time, night) {
  const { jet, contact } = air;
  jet.visible = op.mode !== 'flag';
  op.hook = null;
  op.gear = 1;
  op.hookDown = 0;
  op.follow = false;
  op.plates = 0;
  if (op.mode === 'launch') launch(op, jet);
  else if (op.mode === 'trap') recovery(op, jet, air.group.parent.scale.z);
  else {
    jet.position.set(7.1, H + 0.0005, -65);
    jet.rotation.set(0, 0.01075, 0);
    op.power = op.mode === 'scram' ? 0 : 0.09;
    if (op.mode === 'scram') {
      op.stage = ['trip', 'hold', 'stable'][op.step];
      if (op.step === 2) op.speed = mix(12.346, 8.23, smooth((op.elapsed - op.at) / 5));
    } else op.stage = op.mode;
  }
  if (op.inspect) {
    jet.position.copy(op.inspect);
    jet.rotation.set(0, 0, 0);
    op.gear = op.parked || rotorData(op.type)?.fixed ? 1 : smooth(op.gearProgress || 0);
    op.power = op.parked || displayOnly(op.type) ? 0 : 0.42;
  }
  configureFlight(jet, op.gear, op.hookDown, op.power, night, time, op);
  updateWheels(jet, op);
  if (op.mode === 'trap' && op.hookDown > 0 && !op.waveoff && op.elapsed > 8.8) {
    const hook = jet.getObjectByName('hook'),
      tip = jet.getObjectByName('hook-tip');
    const dy = hook.getWorldPosition(new V()).y - H - 0.106;
    const angle = Math.asin(clamp(dy / tip.position.z, -1, 1)) - jet.rotation.x;
    // Ride the surface before engagement, then keep the wire on the
    // same moving tip through the pitch change and payout.
    hook.rotation.x = op.elapsed >= 9.56 ? angle : Math.min(hook.rotation.x, angle);
    if (op.elapsed >= 9.56) op.hook = tip.getWorldPosition(new V());
  }
  contact.position.set(jet.position.x, H + 0.027, jet.position.z);
  contact.visible = (!op.inspect || op.parked) && jet.visible && jet.position.z >= -169.63 && jet.position.z < 163;
  air.animate(time, op, jet, night);
  const training = (op.index || 0) === air.practiceIndex;
  const small = year !== 2012;
  fx.update({ ...op, jet, night, small, clean: op.parked || !training });
  if (op.mode === 'launch' && op.drop) {
    op.focus.lerp(fx.bomb.position, smooth((op.elapsed - op.drop.t) / 0.41));
    const plume = op.drop.small ? 0.49 : 1;
    const focusHeight = 3.62 * plume;
    op.focus.y += focusHeight * smooth((op.impact + 0.92) / 0.92);
    if (op.impact >= 0)
      op.focus
        .copy(op.hit)
        .add(
          cam(
            0,
            focusHeight * (1 - 0.84 * smooth((op.impact - 1.23) / 2.15)),
            op.impact * op.drop.drift - 3.86 * plume * smooth(op.impact / 0.83),
          ),
        );
    const near = smooth((op.elapsed - op.drop.t) / 0.69);
    op.camera
      .lerp(small ? cam(1.07, 0.21, 0.29) : cam(3.25, 0.66, 1.1), near)
      .lerp(cam(18.52, 9.41, 21.28).multiplyScalar(plume), smooth((op.impact + 1.13) / 1.22));
  }
  const airframe = air.types[op.index || 0].label;
  const strike = air.types[air.practiceIndex].label.split(' ')[0];
  const count = year === 1986 ? 'Six' : 'Two';
  return {
    spin: [airframe, 'Watch the catapult officer signal the launch.'],
    fire: ['Catapult 1', 'Steam catapult engaged. The jet is accelerating toward the bow.'],
    climb: [
      'Airborne',
      training
        ? 'Gear retracting. ' + count + ' inert practice bombs are aboard.'
        : 'The gear retracts as the jet clears the bow.',
    ],
    ready: training
      ? ['Over open water', 'Follow one starboard practice bomb down to the sea.', 'Release bomb', 'release']
      : [
          airframe + ' airborne',
          strike + ' is ready for a separate practice flight.',
          'Launch ' + strike,
          'exercise',
          'Night trap',
          'trap',
        ],
    away: ['Practice bomb away', 'Following the inert round to splashdown.'],
    splash: ['Splashdown', 'The practice round hit open water.'],
    done: [
      'Launch complete',
      'The ' + strike + ' is clear of the ship. Bring it back after dark.',
      'Night trap',
      'trap',
      'End sortie',
      'exit',
    ],
    approach: [
      'Night approach',
      'The approach is guided. Lower the hook before reaching the stern.',
      'Lower tailhook',
      'hook',
      'Fly lineup',
      'manual',
    ],
    manual: ['Lineup  /  Hook down', 'Hold ◀ or ▶ to keep the marker in the green.'],
    waveoff: ['Wave-off', 'Outside the landing area. The jet is climbing clear of the ship.'],
    down: ['Hook down', 'Lined up on the illuminated centerline. The third wire is ahead.'],
    final: ['Crossing the ramp', 'The main wheels are about to touch down.'],
    wire: ['Wire 3 caught', 'The cable is paying out as the jet slows.'],
    trapped: [
      'Safe aboard',
      'Third wire. The aircraft has come to a stop on the angled deck.',
      'Return to ship',
      'exit',
      'Try again',
      'trap',
    ],
    bolter: ['Hook still up', 'No wire to stop the jet. Full power for a go-around.'],
    missed: op.waveoff
      ? [
          'Missed approach',
          'Counter the crosswind earlier to stay in the center.',
          'Fly again',
          'manual',
          'Guided approach',
          'trap',
        ]
      : ['Bolter', 'The aircraft is climbing away. Lower the hook sooner on the next pass.', 'Try again', 'trap'],
    trip: [
      'SCRAM drill  /  Automatic trip',
      'A simulated fault shut down one of eight reactors. Flight operations are still active.',
      'Hold launches',
      'hold',
    ],
    hold: [
      'Flight deck secured',
      'Seven reactors remain online. Reduce the simulated propulsion demand.',
      'Reduce speed',
      'slow',
    ],
    stable: [
      'Reduced power',
      'The ship is settling at 16 knots. Flight operations remain on hold.',
      'End drill',
      'exit',
    ],
    flag: [
      '30 May 1963  /  Mediterranean',
      '1,352 sailors and 55 aircraft recreate the National Ensign formation.',
      'View in color',
      'color',
      'Inspect flag',
      'inspect',
    ],
  }[op.stage];
}
