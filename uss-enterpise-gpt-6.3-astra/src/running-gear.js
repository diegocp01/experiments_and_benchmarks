import { stencil } from './stencils.js';
// Physical tires and dished rims. Wheel dimensions here are relative to
// loaded radius, so that all three axles share the same contact datum.
const { PI, sin, cos } = Math,
  tau = 2 * PI;
const sides = [-1, 1],
  white = 0xdedfd6,
  metal = 0x949b9e,
  steel = 0x666865;
const zone = {
  tread: 0x2d3031,
  shoulder: 0x212427,
  groove: 0x121417,
  wall: 0x22262a,
  lip: 0xa8a9a4,
};
const profile = [
  [0, 0.974, zone.groove],
  [0.009, 0.974, zone.groove],
  [0.014, 0.996, zone.shoulder],
  [0.02, 1, zone.tread],
  [0.08, 1, zone.tread],
  [0.086, 0.996, zone.shoulder],
  [0.09, 0.973, zone.groove],
  [0.108, 0.973, zone.groove],
  [0.113, 0.997, zone.shoulder],
  [0.119, 0.999, zone.tread],
  [0.166, 0.994, zone.tread],
  [0.194, 0.984, zone.tread],
  [0.218, 0.964, zone.shoulder],
  [0.241, 0.939, zone.shoulder],
  [0.269, 0.89, zone.wall],
  [0.287, 0.828, zone.wall],
  [0.295, 0.765, zone.wall],
  [0.292, 0.717, zone.wall],
  [0.284, 0.677, zone.wall],
  [0.271, 0.636, zone.wall],
  [0.25, 0.588, zone.shoulder],
  [0.226, 0.542, zone.groove],
  [0.205, 0.528, zone.lip],
  [0.205, 0.505, zone.lip],
];
export function rollingStock(Batch, gear, material, r, y, double, main, type) {
  const b = new Batch(),
    ports = type === 'F4' ? 12 : type === 'F14' ? 10 : 8;
  const centers = double ? [-0.328, 0.328] : [0];
  for (const dx of centers) {
    const p = (f, depth, rad, angle) => [(dx + f * depth) * r, r * rad * cos(angle), r * rad * sin(angle)];
    for (const f of sides) {
      const section = (v) => profile[Math.round(v * (profile.length - 1))];
      b.grid(
        96,
        profile.length - 1,
        (u, v) => {
          const [depth, radius] = section(v);
          return p(f, depth, radius, tau * u);
        },
        (u, v) => section(v)[2],
      );
      const strip = (a, z, q, w, c, steps = 64) =>
        b.grid(steps, 1, (u, v) => p(f, v ? z : a, v ? w : q, u * tau), c);
      // Fine circumferential molding ribs with a witness mark carried
      // from bead to rim. The tread itself has three recessed channels.
      for (const [depth, rad] of [
        [0.257, 0.598],
        [0.271, 0.627],
        [0.296, 0.733],
        [0.295, 0.807],
        [0.291, 0.837],
      ]) {
        strip(depth, depth + 0.003, rad - 0.004, rad, 0x171b1e);
        strip(depth + 0.003, depth, rad, rad + 0.004, 0x363a3b);
      }
      // Molded sidewall legends between the two ribs stay on the tire
      // through gear retraction and wheel spin. Colors represent relief.
      if (!double || Math.sign(dx) === f) {
        for (const [txt, at] of [
          ['AIRCRAFT', 0],
          ['TIRE', PI],
        ]) {
          const span = 0.0615 * txt.length;
          for (const high of [false, true])
            stencil(
              b,
              txt,
              (u, v) => {
                const angle = at + f * (0.5 - u) * span + (high ? 0 : 0.0027);
                const rad = 0.767 + (0.5 - v) * 0.055 - (high ? 0 : 0.0022);
                const depth = 0.2956 - Math.abs(rad - 0.765) * 0.035 + (high ? 0.0029 : 0.0014);
                return p(f, depth, rad, angle);
              },
              high ? 0x37393a : 0x141617,
              3,
              3,
            );
        }
        for (let j = 0; j < 64; j++) {
          const a = (j * tau) / 64;
          if (Math.abs(Math.sin(a)) < 0.282) continue;
          b.grid(
            1,
            2,
            (u, v) => p(f, 0.2954 + 0.0018 * Math.sin(Math.PI * v), 0.744 + 0.053 * u, a + u * 0.016 + 0.008 * v),
            0x2a2d2f,
          );
        }
        // Balance dot and raised index tabs along the shoulder.
        for (let j = 0; j < 12; j++) {
          const a = (j * tau) / 12;
          b.grid(
            2,
            2,
            (u, v) =>
              p(
                f,
                0.288 - 0.016 * v + 0.0025 * Math.sin(tau * u * 0.5),
                0.835 + 0.048 * v,
                a + (0.041 - 0.032 * v) * (u - 0.5),
              ),
            0x323437,
          );
        }
        b.grid(
          14,
          1,
          (u, v) =>
            p(
              f,
              0.286 + 0.005 * v * Math.sin(tau * u),
              0.68 + 0.014 * v * Math.sin(u * tau),
              4.19 + 0.02 * v * Math.cos(u * tau),
            ),
          0x985139,
        );
      }
      strip(0.215, 0.236, 0.528, 0.54, 0x606060);
      strip(0.236, 0.238, 0.54, 0.516, 0xd4d3c6);
      strip(0.238, 0.225, 0.516, 0.483, metal);
      strip(0.225, 0.177, 0.483, 0.44, 0x858581);
      strip(0.177, 0.173, 0.44, 0.371, 0xb5b6ae);
      strip(0.173, 0.226, 0.371, 0.218, white);
      strip(0.226, 0.248, 0.218, 0.191, 0xc5c8c3);
      strip(0.248, 0.248, 0.191, 0, metal);
      const a = 0.632;
      b.grid(
        6,
        3,
        (u, v) => {
          const [depth, radius] = profile[18 + Math.floor(v * 3)];
          return p(f, depth + 0.003, radius, a + 0.043 * u);
        },
        0xb39b68,
      );
      b.grid(6, 2, (u, v) => p(f, 0.24, 0.538 - v * 0.055, a + 0.043 * u), 0x984532);
      for (let j = 0; j < ports; j++) {
        const t = (tau * j) / ports;
        const line = (d1, d2, q, w, col, rad, at = t, n = 18) => {
          b.tube(p(f, d1, rad, at), p(f, d2, rad, at), q * r, col, w * r, n);
        };
        line(0.164, 0.189, 0.077, 0.063, metal, 0.386);
        line(0.189, 0.191, 0.057, 0.049, 0x242a2b, 0.386);
        for (let n = 0; n < 3; n++) {
          const a = t + (n - 1) * 0.067;
          b.tube(p(f, 0.191, 0.359, a), p(f, 0.191, 0.412, a), 0.006 * r, 0x3b3c3a, 0.005 * r, 5);
        }
        line(0.205, 0.225, 0.036, 0.032, steel, 0.262, t + PI / ports);
        line(0.225, 0.24, 0.026, 0.025, 0xd6d8d5, 0.262, t + PI / ports, 6);
        if (j % 2 === 0) line(0.238, 0.261, 0.019, 0.016, 0x444a4e, 0.157, t, 6);
        if (j === 1) {
          line(0.164, 0.245, 0.021, 0.017, 0x333b3f, 0.421, t + 0.19);
          line(0.236, 0.251, 0.021, 0.019, 0xbda891, 0.421, t + 0.19);
        }
      }
      b.tube(p(f, 0.239, 0, 0), p(f, 0.263, 0, 0), 0.12 * r, white, 0.117 * r, 32);
      b.tube(p(f, 0.263, 0, 0), p(f, 0.28, 0, 0), 0.117 * r, main ? 0x626462 : metal, 0.096 * r, 32);
      b.tube(p(f, 0.28, 0, 0), p(f, 0.284, 0, 0), 0.075 * r, main ? 0x3a4145 : white, 0.073 * r, 24);
    }
    b.tube(p(1, 0.216, 0, 0), p(-1, 0.216, 0, 0), r * 0.532, metal, r * 0.532, 48, false);
  }
  const tyre = b.mesh(material, 'Rolling stock');
  tyre.userData.dual = double;
  tyre.position.y = y;
  gear.add(tyre);
}
// A rigid nose launch bar pivots clear of the deck on release and stays
// raised under a landing or parked aircraft. Trunnion is the pivot.
export function noseTow(Batch, gear, mat, r, axle) {
  const b = new Batch(),
    pivot = axle + r * 1.512;
  const angle = Math.atan2(r * 2.512 - 0.127, 0.79);
  const span = 0.79 / cos(angle);
  const pt = (f, w, d) => [w * f, 0, -span * d];
  for (const f of sides) {
    b.tube(pt(f, 0.06, 0), pt(f, 0.032, 0.86), 0.024, white, 0.017, 16);
    b.tube(pt(f, 0.024, 0.681), pt(f, 0.015, 1), 0.026, metal, 0.028, 16);
    b.tube(pt(f, 0.059, 0.01), pt(f, 0.107, 0.01), 0.045, steel, 0.043, 14);
  }
  b.tube([-0.098, 0, -span], [0.098, 0, -span], 0.029, 0x6a665e, 0.029, 16);
  b.tube([-0.073, 0, 0], [0.073, 0, 0], 0.038, steel, 0.038, 16);
  const bar = b.mesh(mat, 'Launch bar');
  bar.userData.angle = angle;
  bar.userData.span = span;
  bar.rotation.x = 0.424;
  bar.position.y = pivot;
  gear.add(bar);
}
// A deterministic distance integral keeps the wheels aligned on the deck
// through arbitrary playback speed, frame skips and repeated pauses.
export function updateWheels(jet, op) {
  const launch = op.mode === 'launch',
    trap = op.mode === 'trap' && !op.waveoff;
  const lock = !op.inspect && (op.mode === 'idle' || op.mode === 'scram' || launch);
  const stop = 5.2,
    run = Math.max(0, op.elapsed - stop);
  const roll = Math.min(1, Math.max(0, (op.elapsed - 2.6) / 2.6));
  const distance = 93 * roll ** 2 + 71.54 * 0.47 * (1 - Math.exp(-run / 0.47));
  const caught = op.hookAt !== null;
  for (const p of jet.children) {
    if (!p.name.startsWith('gear')) continue;
    const main = p.userData.hinge !== 0;
    const wheels = p.children[0];
    const bar = p.children.find((part) => part.name === 'Launch bar');
    let d = launch ? distance : 0;
    if (trap && (main || caught)) {
      const g = op.elapsed - 9.56;
      const q = (t) => {
        const v = Math.min(1, Math.max(0, t / 2.38));
        return 72.59 * (2 * v - v * v);
      };
      d = caught
        ? Math.max(0, q(g) - q(main ? 0 : 0.72))
        : 61 * (Math.min(0.35, Math.max(0, g)) + 0.57 * (1 - Math.exp(-Math.max(0, g - 0.35) / 0.57)));
    }
    wheels.rotation.x = d / p.userData.radius - jet.rotation.x;
    if (bar) {
      const deployed = lock ? Math.max(0, 1 - Math.max(0, op.elapsed - 5.06) * 6 * (launch ? 1 : 0)) : 0;
      bar.rotation.x = 0.424 - (0.424 + bar.userData.angle) * deployed;
    }
  }
}
