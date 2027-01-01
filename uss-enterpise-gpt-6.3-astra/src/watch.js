// A watch is a sequence of stations, in ship metres. Each row gives a dwell at
// the home station followed by [x, z, seconds, task, lookX, lookZ] visits.
// Walks are authored through the spaces left clear by the folded air wing.
// No route crosses a live catapult, the jet blast deflector or a wire.
import { clamp, mix } from './kit.js';
const { PI, sin, cos, atan2, hypot, abs, min, max } = Math;
const smooth = (t) => (3 - 2 * clamp(t)) * clamp(t) ** 2;
const turn = (a) => atan2(sin(a), cos(a));
const bearing = (x, z, a, b) => atan2(z - b, a - x);
const visits = {
  // Forward tug. The plane director steps out to check clearance. The
  // green shirt checks the port side as the blue shirt rounds the other.
  1: [
    6.4,
    [16.05, -56.12, 0.83, 'stand', 17.7, -54.56],
    [15.62, -53.37, 4.45, 'check', 16.68, -53.56],
    [15.82, -55.76, 1.28, 'watch', 10, -68],
  ],
  2: [8.8, [17.65, -58.22, 4.1, 'wave', 15.6, -60.2]],
  3: [
    3.7,
    [20.85, -54.48, 1.5, 'nod', 19.5, -54.1],
    [19.47, -51.61, 4.4, 'check', 18, -52.27],
    [20.98, -54.4, 1.2, 'watch', 18.15, -57.7],
  ],
  5: [
    3.26,
    [18.56, -59.92, 2.45, 'watch', 8, -67],
    [16.58, -60.3, 4.81, 'ears', 7, -63],
    [19.08, -60.04, 1.77, 'nod', 18.55, -57.2],
  ],
  6: [
    5.2,
    [23.15, -65.5, 3.76, 'watch', 7, -66],
    [21.22, -65.14, 2.1, 'radio', 18.7, -68.21],
    [23.63, -63.74, 0.82, 'watch', 24, -53],
  ],
  // Maintenance discussion behind the tractor.
  7: [4.75, [9.96, -28.37, 3.6, 'check', 10.95, -28.21]],
  9: [
    3.32,
    [14.04, -27.39, 2.65, 'watch', 16.78, -30],
    [14.11, -29.38, 4.5, 'check', 12.83, -29.22],
    [14.22, -27.24, 0.92, 'nod', 11.2, -26.5],
  ],
  10: [
    4.7,
    [8.42, -23.12, 1.22, 'watch', 5.22, -24.82],
    [8.5, -20.09, 3.84, 'radio', 11.39, -18.2],
    [7.93, -23.21, 1.53, 'watch', 4.54, -25.47],
  ],
  12: [
    3.48,
    [14.08, -18.15, 1.18, 'nod', 15.27, -16.12],
    [14.09, -14.7, 4.98, 'check', 13.21, -14.76],
    [14, -18.05, 1.06, 'watch', 11.2, -18.2],
  ],
  13: [
    1.43,
    [15.82, -18.67, 1.9, 'radio', 14, -14.3],
    [16.58, -21.25, 3.72, 'watch', 19.5, -22.4],
    [15.9, -18.8, 1.54, 'watch', 11.4, -15.6],
  ],
  // Launch observers stay at their stations. Others do local inspections.
  17: [5.2, [-4.45, -52.6, 3.98, 'check', -3.59, -52.87]],
  18: [3.8, [-9.95, -50.39, 2.45, 'radio', -5.2, -49], [-9.63, -46.03, 2.97, 'watch', -4.5, -43.92]],
  19: [
    2.78,
    [-2.94, -39.35, 3.63, 'nod', -3.44, -38.32],
    [-2.95, -43.04, 1.85, 'check', -2.12, -42.61],
    [-4.09, -47.5, 1.48, 'radio', -5.32, -57.78],
  ],
  22: [4.95, [-3.36, -28.32, 1.58, 'watch', 1, -29.4], [-3.12, -22.93, 3.52, 'radio', 2.65, -23.3]],
  23: [6.15, [-6.62, -35.68, 2.85, 'nod', -4.51, -37.1]],
  24: [4.65, [16.72, 9.29, 2.1, 'watch', 19, 4.3], [15.22, 7.46, 4.6, 'radio', 13.03, 2.1]],
  26: [
    2.3,
    [11.12, 12.34, 1.8, 'watch', 4.6, 12.1],
    [10.82, 6.43, 3.98, 'check', 10.11, 5.77],
    [11.02, 11.23, 1.58, 'watch', 14, 12.5],
  ],
  27: [4.35, [16.5, 18.41, 2.77, 'watch', 13.4, 23.5]],
  29: [
    4.5,
    [9.85, 22.56, 1.27, 'nod', 11.5, 23.2],
    [10.84, 17.44, 2.85, 'radio', 16.2, 15.4],
    [10.21, 22.96, 1.64, 'watch', 13.25, 23.2],
  ],
  30: [3.76, [10.5, 28.14, 2.7, 'wave', 12.8, 30.89]],
  31: [
    1.57,
    [10.36, 32.51, 2.38, 'check', 11.74, 32.42],
    [10.55, 29.49, 2.46, 'watch', 12.13, 26.2],
    [10.12, 33.38, 1.28, 'nod', 12.85, 33.75],
  ],
  32: [4.67, [10.05, 38.59, 3.2, 'radio', 7.12, 45.3]],
  35: [5.78, [16.82, 41.52, 2.84, 'watch', 21.27, 46.2]],
  36: [5.9, [-3.45, 2.8, 1.82, 'watch', 1.36, 3.05], [-3.46, -3.88, 2.5, 'check', -2.45, -3.14]],
  38: [3.62, [-5.95, 12.06, 2.86, 'radio', -2.92, 11.67]],
  40: [
    1.72,
    [-3.68, 13.42, 2.52, 'nod', -2.88, 11.94],
    [-3.91, 18.58, 1.11, 'watch', 2.4, 16.67],
    [-3.54, 24.21, 3.7, 'check', -2.74, 24.4],
  ],
  41: [5.21, [10.23, 61.93, 3.62, 'watch', 11, 58.6]],
  43: [
    2.04,
    [8.88, 63.38, 1.5, 'watch', 11.47, 58.6],
    [8.75, 54, 2.2, 'radio', 15.1, 58.6],
    [8.67, 48.4, 2.98, 'watch', 15.78, 46],
    [8.81, 60.29, 2.41, 'watch', 12.19, 58],
  ],
  45: [
    3.65,
    [8.28, 86.2, 1.87, 'nod', 12.9, 84],
    [8.64, 76.88, 2.61, 'watch', 15.22, 71.1],
    [9.3, 72.51, 3.8, 'radio', 11.35, 66.57],
  ],
  48: [4.98, [12.96, 100.08, 3.68, 'watch', 16.58, 97.1]],
  49: [
    1.84,
    [13.88, 105.93, 1.53, 'watch', 16, 109],
    [9.22, 104.19, 2.26, 'nod', 11.3, 103.11],
    [8.52, 96.4, 3.61, 'watch', 13, 91],
    [9.49, 106.15, 1.28, 'watch', 10.45, 109.39],
    [12.83, 106.5, 1.41, 'watch', 13.1, 109],
  ],
  52: [5.28, [-24.6, 112.59, 3.1, 'radio', -14.7, 134]],
  53: [
    2.84,
    [-39.82, -37.08, 1.74, 'watch', -37.8, -37.32],
    [-39.44, -39.28, 3.22, 'check', -38.4, -39.52],
    [-39.35, -43.7, 2.78, 'watch', -30.1, -45.68],
    [-39.83, -36.82, 1.57, 'watch', -37.49, -36],
  ],
  55: [5.84, [-35.11, -39.61, 2.38, 'watch', -37.54, -38.44], [-34.49, -44.85, 3.4, 'radio', -8, -64]],
};
// A step starts and finishes with both soles on deck. Advance the mass
// smoothly through midstance, with a half-step of acceleration at either end.
function travel(u, n) {
  return u < 1 ? u * u * 0.5 : u > n ? n - 0.5 * (n + 1 - u) ** 2 : u - 0.5;
}
function feet() {
  return [-1, 1].map((side) => ({ side, x: -side * 0.032, z: side * 0.132, lift: 0, roll: 0, yaw: 0 }));
}
function traces(w, clip, seconds) {
  const { a, b, n, forward, duration, spin, sign } = clip;
  const u = min(n + 1 - 1e-8, (seconds * (n + 1)) / duration),
    i = Math.floor(u),
    f = u - i,
    side = i % 2 ? -sign : sign,
    swing = smooth((f - 0.087) / 0.816);
  const s = travel(u, n) / n,
    onset = min(smooth(u), smooth(n + 1 - u));
  w.x = mix(a.x, b.x, s);
  w.z = mix(a.z, b.z, s);
  w.yaw = a.yaw + spin * s;
  w.turn = spin * onset;
  w.moving = true;
  w.task = 'walk';
  w.sway = side * sin(PI * u - PI * i);
  w.stride = side * cos(PI * f) * onset * (forward ? 1 : 0.15);
  w.pace = onset * (forward ? 1 : 0.24);
  w.bob = sin(PI * f) ** 2 * onset;
  w.swing = side;
  w.step = i;
  w.fraction = f;
  for (const p of w.feet) {
    const moving = p.side === side;
    // The stance foot is stored in deck coordinates. Only the unloaded
    // foot interpolates between successive planted positions.
    const j0 = moving ? max(0, i - 1) : i,
      j1 = moving ? min(n, i + 1) : i;
    const pose = (j) => {
      const end = j === 0 || j === n;
      const offset = forward && !end ? 0 : -p.side * 0.032 * w.sx;
      const width = (forward && !end ? 0.092 : 0.132) * p.side * w.sz;
      const yaw = a.yaw + (spin * j) / n;
      return {
        x: mix(a.x, b.x, j / n) + cos(yaw) * offset + sin(yaw) * width,
        z: mix(a.z, b.z, j / n) - sin(yaw) * offset + cos(yaw) * width,
        yaw,
      };
    };
    const lo = pose(j0),
      hi = moving ? pose(j1) : lo;
    const dx = mix(lo.x, hi.x, swing) - w.x,
      dz = mix(lo.z, hi.z, swing) - w.z;
    p.x = (cos(w.yaw) * dx - sin(w.yaw) * dz) / w.sx;
    p.z = (sin(w.yaw) * dx + cos(w.yaw) * dz) / w.sz;
    p.yaw = mix(lo.yaw, hi.yaw, swing) - w.yaw;
    p.lift = p.roll = 0;
    if (moving) {
      const height = sin(PI * clamp((f - 0.083) / 0.834));
      p.lift = (forward ? 0.082 : 0.047) * height ** 1.3;
      if (forward) {
        const toe = smooth(f / 0.27) * (1 - smooth((f - 0.31) / 0.39));
        const heel = smooth((f - 0.61) / 0.17) * (1 - smooth((f - 0.82) / 0.18));
        p.roll = -(i ? 0.61 : 0.26) * toe + (i === n ? 0.07 : 0.21) * heel;
        const pivot = p.roll < 0 ? 0.191 : -0.083;
        p.x += pivot * (1 - cos(p.roll)) - 0.097 * sin(p.roll);
      }
    }
  }
}
export function watchFor(person, itinerary) {
  const { x, z, yaw, bias, style, i, phase, rate } = person;
  const [stay, ...stops] = itinerary || visits[i] || [7 + phase];
  const home = {
    x,
    z,
    yaw: yaw + bias,
    duration: stay,
    task: style === 'walk' ? 'watch' : style,
    tx: person.tx,
    tz: person.tz,
  };
  const clips = [];
  let total = 0;
  const add = (clip) => {
    clips.push({ ...clip, start: total, id: clips.length });
    total += clip.duration;
  };
  const stop = (a) => add({ a, duration: a.duration });
  const pivot = (a, yaw) => {
    const spin = turn(yaw - a.yaw);
    if (abs(spin) < 0.00001) return;
    const n = max(1, Math.ceil(abs(spin) / 1.23));
    add({
      a,
      b: a,
      n,
      spin,
      duration: ((n + 1) * (0.236 + 0.047 * min(1, abs(spin)))) / rate,
      sign: spin > 0 ? -1 : 1,
      forward: false,
    });
  };
  const w = { feet: feet(), sx: person.scale.x, sz: person.scale.z };
  person.travelRadius = stops.reduce((r, [xt, zt]) => max(r, hypot(xt - x, zt - z)), 0);
  let a = home;
  stop(home);
  if (stops.length)
    for (const b of [
      ...stops.map(([x, z, duration, task, tx, tz]) => ({
        x,
        z,
        duration,
        task,
        tx,
        tz,
        yaw: bearing(x, z, tx, tz),
      })),
      home,
    ]) {
      const angle = bearing(a.x, a.z, b.x, b.z);
      const dist = hypot(a.x - b.x, a.z - b.z);
      pivot(a, angle);
      const n = max(2, Math.ceil(dist / (0.657 * w.sx)));
      add({
        a: { ...a, yaw: angle },
        b,
        n,
        spin: 0,
        duration: ((n + 1) * (0.457 + 0.049 * cos(phase))) / rate,
        sign: i % 2 ? 1 : -1,
        forward: true,
      });
      pivot({ ...b, yaw: angle }, b.yaw);
      if (b !== home) stop(b);
      a = b;
    }
  // Stagger patrols across the ship. Briefings start together, then split.
  const offset =
    i === 3
      ? 2.46
      : i === 5
        ? 1.32
        : i === 1
          ? 1.1
          : i === 2
            ? 0.79
            : i === 7
              ? 2.15
              : i === 9
                ? 1.85
                : i === 10
                  ? 0.74
                  : total * ((phase * 0.518) % 1);
  return function sample(t) {
    const at = (t + offset) % total;
    const clip = clips.find((v) => at < v.start + v.duration) || clips.at(-1);
    const elapsed = at - clip.start,
      left = clip.duration - elapsed;
    const { a } = clip;
    w.clip = clip.id;
    w.elapsed = elapsed;
    w.left = left;
    w.moving = false;
    w.x = a.x;
    w.z = a.z;
    w.yaw = a.yaw;
    w.task = a.task;
    w.stride = w.pace = w.sway = w.bob = w.turn = 0;
    w.home = a === home;
    w.active = stops.length ? min(smooth(elapsed / 0.66), smooth(left / 0.61)) : 1;
    w.duty = stops.length ? min(smooth(elapsed / 0.92), smooth(left / 0.89)) : 1;
    if (clip.n) traces(w, clip, elapsed);
    w.look = w.moving ? clamp(w.turn * 0.44, -0.8, 0.8) : turn(bearing(w.x, w.z, a.tx, a.tz) - w.yaw) * w.active;
    return w;
  };
}

// Split short gestures into a look, a response and a release. Job motion runs
// on the ship clock while aircraft-related reactions follow the sortie clock.
function windowed(t, start, end, edge) {
  return smooth((t - start) / edge) * smooth((end - t) / edge);
}
function pulse(t, period, hold, rise) {
  return windowed((t + 200 * period) % period, 0, hold + 2 * rise, rise);
}
export function attend(person, w, t, op, jet) {
  const { i, phase, rate } = person,
    { task, active, duty } = w;
  const tau = t * rate + phase,
    slow = sin(tau * 0.58 + phase);
  const hold = w.moving ? 0 : active;
  const oversee = task === 'watch' || task === 'stand' || task === 'nod';
  const signal = pulse(tau + sin(tau * 0.248) * 0.55, 7.7 + phase * 0.48, 1.46 + 0.13 * phase, 0.59);
  const brief = pulse(t + 1.07 + 0.49 * sin(t * 0.34), 9.41, 2.3, 0.72);
  const glance = pulse(tau + phase * 0.61, 5.98 + phase * 0.42, 1.22, 0.54);
  const launch = op?.mode === 'launch',
    trap = op?.mode === 'trap',
    elapsed = op?.elapsed || 0;
  const launchReact =
    launch && person.z < -32 ? windowed(elapsed, 0.16 + 0.05 * (i % 7), 5.86 + 0.15 * (i % 6), 0.74) : 0;
  const recover = trap && person.z > 3 ? windowed(elapsed, 5 + 0.23 * (i % 6), 14.7, 0.93) : 0;
  const watch = max(launchReact, recover);
  w.shift = hold * (0.033 * slow + 0.012 * cos(tau * 0.92));
  w.lean = hold * (0.027 + 0.027 * sin(tau * 1.42 + phase));
  w.twist = hold * (0.11 * sin(tau * 0.77 + phase) + 0.05 * sin(tau * 1.47));
  w.reach = w.wave = w.rest = w.radio = 0;
  w.protect = 0;
  let behavior = w.moving ? 'walk' : 'stand',
    amount = 0;
  let yaw = w.look + 0.068 * sin(tau * 1.4) + 0.41 * glance * sin(phase * 5.24 + tau * 0.32);
  let pitch = -0.047 + 0.054 * sin(tau * 0.91 + phase);
  if (!w.moving) {
    w.rest = oversee ? hold * pulse(tau, 10.34 + phase * 0.51, 2.25, 0.75) : 0;
    const nod = pulse(tau + 0.5, 6.4 + phase * 0.41, 0.57, 0.45);
    if (task === 'crouch' || task === 'check') {
      behavior = 'crouch';
      amount = task === 'check' ? duty : 0.97 - 0.97 * pulse(tau, 13.75 + phase, 3.53, 1.39);
      const handle = 0.5 + 0.5 * sin(tau * 3.03 + 0.53 * sin(tau * 2.8));
      w.reach = smooth((amount - 0.42) * 2) * (0.16 + 0.73 * handle);
      w.lean += 0.14 * w.reach;
      w.twist += 0.13 * w.reach;
      pitch -= 0.28 * amount + 0.29 * w.reach;
      yaw += 0.19 * amount * cos(tau * 1.77);
    } else if (task === 'point') {
      behavior = 'point';
      amount = hold * (i === 2 ? brief : signal);
      w.lean += 0.063 * amount;
      if (i === 2) yaw += 0.67 * hold * (1 - brief);
      if (i === 7) yaw -= 0.63 * hold * (1 - signal);
      w.twist += 0.21 * (amount - 0.36) * hold;
    } else if (task === 'casual') {
      behavior = 'casual';
      amount = hold * (1 - pulse(tau, 8.3 + phase * 0.41, 2.13, 0.7));
      pitch += nod * 0.148 * cos(tau * 9.6);
      if (i === 1) {
        yaw += 0.61 * brief * hold;
        pitch -= 0.13 * brief * hold;
      }
    } else if (task === 'wave') {
      w.wave = duty * (1 - watch);
      w.twist += 0.16 * w.wave;
    } else if (task === 'ears') {
      w.protect = duty * (w.home ? pulse(tau + 0.8, 8.27 + phase * 0.32, 3.7, 0.69) : 1);
      pitch -= 0.12 * w.protect;
    } else if (task === 'radio') {
      w.radio = duty;
      pitch -= 0.19 * duty;
    } else if (oversee) {
      yaw += 0.3 * hold * glance * (i % 2 ? 1 : -1);
      pitch += nod * 0.154 * cos(tau * 8.44) * hold;
      if (i === 3 || i === 8) {
        const follow = pulse(t - 0.43, 8.4, 1.94, 0.68);
        yaw -= 0.38 * follow * hold;
        w.twist += 0.16 * follow * hold;
      }
      if (i % 3 === 0) w.radio = pulse(tau + phase, 11.3 + phase * 0.57, 1.75, 0.66) * hold;
      w.lean += 0.124 * hold * pulse(tau * 0.71 + phase, 8.25, 1.21, 0.69);
    }
  }
  if (watch > 0) {
    const rel = turn(bearing(w.x, w.z, jet.position.x, jet.position.z) - w.yaw);
    const tracking = clamp(rel, -1.24, 1.24);
    const see = watch * (1 - smooth((abs(rel) - 2.65) / 0.49));
    yaw = mix(yaw, tracking * 0.76, see);
    w.twist = mix(w.twist, tracking * 0.34, see);
    pitch = mix(
      pitch,
      clamp((jet.position.y - 19.6) / max(3, hypot(w.x - jet.position.x, w.z - jet.position.z)), 0, 0.27),
      see,
    );
    if (i % 3 !== 2) w.protect = max(w.protect, watch * hold);
    w.lean += 0.115 * watch * hold;
    if (behavior === 'point') amount *= 1 - watch;
  }
  if (op?.mode === 'scram' && i === 2) {
    w.wave = 0;
    amount = 0;
    w.radio = max(w.radio, hold * windowed(elapsed, 0, 7, 0.74));
  }
  const neck = clamp(yaw - 0.63 * w.twist, -1.02, 1.02);
  w.action = w.moving
    ? 'step'
    : w.protect > 0.5
      ? 'protect'
      : w.radio > 0.5
        ? 'radio'
        : w.wave > 0.5
          ? 'direct'
          : behavior;
  person.motion = w;
  return [behavior, tau, amount, neck, pitch, w];
}
