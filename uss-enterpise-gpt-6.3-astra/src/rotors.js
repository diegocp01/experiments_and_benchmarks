import { reach } from './crew.js';
import * as T from 'three';
import { black, iron, rim, steel, amber, red, span, sides } from './rotor-kit.js';
const { PI, sin, cos, abs, pow } = Math,
  tau = 2 * PI;
const composite = 0x292b2b;
const exposure = new T.MeshBasicMaterial({
  color: 0x2e3435,
  transparent: true,
  opacity: 0.2,
  depthWrite: false,
  side: T.DoubleSide,
  forceSinglePass: true,
});
exposure.onBeforeCompile = (shader) => {
  shader.vertexShader =
    'varying vec2 arc;\n' +
    shader.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\narc=uv;');
  shader.fragmentShader =
    'varying vec2 arc;\n' +
    shader.fragmentShader.replace(
      '#include <opaque_fragment>',
      `
    diffuseColor.a*=smoothstep(.0,.13,arc.x)*(1.-smoothstep(.32,1.,abs(2.*arc.y-1.)));
    #include <opaque_fragment>
  `,
    );
};
// Local spindle is Y, blade lies along +Z. Five independent spindles
// on the SH-3 fold to different lead/lag stops around their root pins.
export function rotor(
  t,
  parent,
  {
    name,
    centre,
    radius: R,
    blades: n,
    rpm,
    phase = 0,
    hand = 1,
    chord,
    twist = 0.1,
    coning = 0.033,
    hinge = 0.111,
    tail = false,
    skin = composite,
    cap = amber,
    axis,
    fold,
    capBand = 0,
    sweep = 0,
    paired = 0,
    teeter = 0,
    storedPitch,
  },
) {
  const { Shell, mat, park } = t;
  const stator = new T.Group();
  stator.name = name;
  stator.position.fromArray(centre);
  if (axis) stator.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), new T.Vector3(...axis).normalize());
  parent.add(stator);
  const spider = new T.Group(),
    hub = new Shell();
  const omega = ((rpm * tau) / 60) * hand;
  spider.name = 'Pitch links and blades';
  spider.rotation.y = phase;
  spider.userData = { angularSpeed: park ? 0 : omega, rpm, phase, n, R, tail };
  stator.add(spider);
  const pin = hinge * R,
    scale = pin / 0.68;
  const mast = (h1, h2, w, c, w2 = w, segments = 36) =>
    hub.tube([0, h1 * scale, 0], [0, h2 * scale, 0], w * scale, c, w2 * scale, segments);
  mast(-0.569, -0.127, 0.11, iron, 0.108);
  mast(-0.318, -0.294, 0.26, steel, 0.26, 64);
  mast(-0.294, -0.242, 0.247, iron, 0.211);
  mast(-0.242, -0.086, 0.118, steel);
  mast(-0.086, 0.076, 0.195, iron);
  mast(0.076, 0.107, 0.168, steel, 0.145);
  mast(0.107, 0.158, 0.126, black, 0.093, 16);
  mast(0.158, 0.175, 0.066, steel);
  for (let i = 0; i < 12; i++) {
    const a = (i * tau) / 12;
    const p = (h) => [0.154 * cos(a) * scale, h * scale, 0.154 * sin(a) * scale];
    hub.tube(p(0.084), p(0.118), 0.01 * scale, iron, 0.01 * scale, 6);
  }
  // True thickness and pitch washout. The developable Ni erosion strip
  // and the high-visibility end bands follow the blade, including sweep.
  const strata = [0, 0.026, 0.078, 0.148, 0.891, 0.943, 0.959, 0.979, 1];
  const section = (u, x, s) => {
    const r = span(pin, R, u);
    const tip = Math.max(0, (u - 0.905) / 0.095);
    const w = chord * (0.45 + 0.55 * Math.min(1, u * 0.075 ** -1)) * (1 - 0.22 * tip * tip);
    const yy =
      w *
      (0.57 * (0.2969 * Math.sqrt(x) - 0.126 * x - 0.3516 * x ** 2 + 0.2843 * x ** 3 - 0.1015 * x ** 4) * s +
        0.043 * x * (1 - x));
    const pitch = (park ? 0.032 : 0.105) + twist * (0.75 - u);
    const xx = w * (0.32 - x);
    const lead = (xx * cos(pitch) - yy * sin(pitch) - sweep * tip * R) * hand;
    const lift = xx * sin(pitch) + yy * cos(pitch) + R * (park ? (tail ? 0 : -0.026) * u ** 2 : coning * u);
    return [lead, lift, Math.sqrt(Math.max(0.0001, r * r - lead * lead)) - pin];
  };
  const blade = new Shell();
  for (const s of sides) {
    for (let k = 1; k < strata.length; k++) {
      const u0 = strata[k - 1],
        u1 = strata[k];
      const tint = capBand && k === 6 ? capBand : k >= 7 ? cap : skin;
      for (const [l, h, col] of [
        [0, 0.061, k >= 7 ? cap : steel],
        [0.061, 1, k === 1 ? iron : tint],
      ]) {
        blade.grid(
          Math.ceil((u1 - u0) * 70),
          l === 0 ? 7 : 15,
          (u, v) => section(span(u0, u1, u), span(l, h, (1 - cos(PI * v)) * 0.5), s),
          col,
        );
      }
    }
    for (const u of [0, 1])
      blade.grid(24, 1, (x, v) => section(u, (1 - cos(x * PI)) * 0.5, v ? 1 : -1), u ? cap : black);
  }
  // Shutter sweep is limited to the passing aerofoil. The rotor head,
  // crew and parked blades always retain their sharp surface data.
  const wing = blade.mesh(mat, 'Rotor blade');
  let trail;
  if (!park) {
    const sweepArc = new Shell();
    const sweepAngle = Math.min(0.28, abs(omega) / 395);
    sweepArc.grid(
      41,
      18,
      (u, v) => {
        const a = sweepAngle * (v - 0.5) * hand;
        const [x, y, z] = section(u, 0.53, 1);
        return [x + sin(a) * (z + pin), y - 0.013, cos(a) * (z + pin) - pin];
      },
      0xffffff,
      (u, v) => [2048 * u, 2048 * (1 - v)],
    );
    trail = sweepArc.mesh(exposure, 'Rotor exposure');
    trail.castShadow = trail.receiveShadow = false;
  }
  for (let i = 0; i < n; i++) {
    const a = (i * tau) / n + (i % 2 ? paired : 0);
    const local = (x, h, r) => [(x * cos(a) + r * sin(a)) * scale, h * scale, (r * cos(a) - x * sin(a)) * scale];
    const strut = (p, q, w, c, w2 = w, k = 14) => hub.tube(local(...p), local(...q), w * scale, c, w2 * scale, k);
    strut([0, 0, 0.12], [0, 0, 0.56], 0.081, iron, 0.069);
    strut([0, 0, 0.208], [0, 0, 0.29], 0.09, steel);
    strut([0, 0, 0.334], [0, 0, 0.423], 0.085, steel);
    strut([0.156, -0.276, 0.154], [0.147, 0.022, 0.461], 0.014, steel);
    strut([0.149, -0.181, 0.239], [0.147, -0.044, 0.401], 0.021, iron);
    strut([0.154, 0.012, 0.433], [0, 0.039, 0.417], 0.025, iron, 0.046);
    strut([-0.096, 0.033, 0.248], [-0.176, 0.021, 0.545], 0.021, steel);
    strut([-0.101, 0.031, 0.278], [-0.138, 0.028, 0.413], 0.036, black);
    strut([-0.174, 0.024, 0.537], [0, 0.026, 0.583], 0.023, steel);
    for (const s of sides) {
      strut([0, s * 0.045, 0.487], [0, s * 0.044, 0.692], 0.042, iron, 0.057);
      strut([s * 0.037, -0.055, 0.633], [s * 0.037, 0.103, 0.633], 0.016, rim, 0.016, 6);
    }
    strut([0, -0.115, 0.68], [0, 0.113, 0.68], 0.032, steel, 0.032, 8);
    const holder = new T.Group();
    holder.position.fromArray(local(0, 0, 0.68));
    holder.rotation.y = park && fold ? fold[i] - phase : a;
    if (park && storedPitch) {
      holder.rotation.order = 'YXZ';
      holder.rotation.x = storedPitch[i];
    } else holder.rotation.x = teeter * (i % 2 ? 0.5 : -0.5);
    holder.name = 'Blade grip';
    holder.add(wing.clone());
    if (trail) holder.add(trail.clone());
    spider.add(holder);
  }
  spider.add(hub.mesh(mat, 'Rotor head'));
  return stator;
}

// The lookout leans with the ship. Solve his right arm in the moving
// waist frame while keeping the glove closed around a fixed cabin rail.
function holdRail({ lookout, anchor }) {
  const waist = lookout.parent,
    watch = waist.parent.parent;
  watch.updateMatrix();
  waist.updateMatrix();
  const ws = new T.Matrix4().multiplyMatrices(watch.matrix, waist.matrix).invert();
  const grip = new T.Quaternion().setFromRotationMatrix(
    new T.Matrix4().makeBasis(new T.Vector3(0, 1, 0), new T.Vector3(-0.6, 0, -0.8), new T.Vector3(-0.8, 0, 0.6)),
  );
  const scale = watch.scale.x;
  const handOffset = new T.Vector3(0, -0.082, -0.026).multiplyScalar(scale).applyQuaternion(grip);
  const wrist = new T.Vector3(1.032, 1.516, -2.774).sub(handOffset).applyMatrix4(ws);
  reach(anchor, wrist, new T.Vector3(-0.4, -0.635, 0.623), new T.Vector3(0.6, 0, 0.8));
  const forearm = waist.quaternion.clone().multiply(anchor.shoulder.quaternion).multiply(anchor.elbow.quaternion);
  anchor.hand.quaternion.copy(forearm).invert().multiply(grip);
}

export function setRotorPose(model, time, gear, night) {
  const { rotors, legs, crew, lights } = model.rotating;
  for (const rig of rotors) {
    const { phase, angularSpeed } = rig.userData;
    rig.rotation.set(0, phase + ((time * angularSpeed) % tau), 0);
  }
  for (const leg of legs) {
    const { base, lift, hinge } = leg.userData;
    if (lift) {
      leg.position.y = base + lift * (1 - gear);
      leg.rotation.z = hinge * (1 - gear) * 1.51;
      leg.visible = gear > 0.086;
    }
  }
  for (const head of crew) {
    const side = head.userData.seat ? 1 : -1,
      clock = time * (1.1 - side * 0.115) + side * 0.83;
    head.rotation.set(
      0.05 + 0.101 * sin(clock * 0.684),
      side * (0.083 + 0.32 * sin(clock)) * Math.max(0, 0.81 * sin(clock * 0.473)) + 0.035 * sin(clock * 0.927),
      0.031 * cos(clock * 0.711),
      'YXZ',
    );
  }
  const lookout = model.rotating.lookout;
  if (lookout) {
    const checkBelow = 0.46 + 0.41 * sin(time * 0.907) + 0.093 * cos(time * 1.854);
    lookout.rotation.set(
      0.044 * sin(1.38 * time),
      -0.12 + 0.52 * sin(0.782 * time),
      0.663 - 0.616 * checkBelow,
      'YZX',
    );
    lookout.parent.rotation.z = -0.696 - 0.085 * checkBelow;
    lookout.parent.rotation.y = -0.035 + 0.114 * sin(time * 0.754);
    holdRail(model.rotating);
  }
  for (const lamp of lights)
    lamp.visible = night > 0.17 && (!lamp.userData.flash || sin(tau * time * 0.87) > 0.727);
}
export function prepare(model) {
  const rotors = [],
    legs = [],
    crew = [],
    lights = [];
  model.traverse((o) => {
    if (o.userData.angularSpeed !== undefined) rotors.push(o);
    if (o.name.startsWith('gear')) legs.push(o);
    if (o.name === 'Aviator') crew.push(o);
    if (o.userData.lamp) lights.push(o);
  });
  model.rotating = { rotors, legs, crew, lights, lookout: model.getObjectByName('Rescue lookout') };
  const shoulder = model.getObjectByName('Anchor shoulder');
  if (shoulder)
    model.rotating.anchor = {
      shoulder,
      elbow: shoulder.getObjectByName('Elbow'),
      hand: shoulder.getObjectByName('Wrist'),
    };
  return model;
}
