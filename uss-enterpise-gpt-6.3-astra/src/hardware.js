import * as T from 'three';
import { launchLugs } from './bridle.js';
import { Batch, V, rand, map, canvas, mesh } from './kit.js';
import { H, cats, wires, lane, slope } from './plan.js';

const iron = 0x383e40,
  steel = 0x828785,
  worn = 0xbab7aa,
  pit = 0x1a2022;
let deflectorTexture;
function deflectorFace() {
  const c = canvas(2048, 768),
    r = rand(43);
  c.fillStyle = '#414446';
  c.fillRect(0, 0, 2048, 768);
  for (let k = 0; k < 6; k++) {
    c.save();
    c.translate((k * 2048) / 6, 0);
    let g = c.createLinearGradient(0, 0, 0, 768);
    g.addColorStop(0, '#a4a29b');
    g.addColorStop(0.17, '#807e75');
    g.addColorStop(0.51, '#636464');
    g.addColorStop(1, '#747878');
    c.fillStyle = g;
    c.fillRect(3, 0, 335, 768);
    for (let j = 0; j < 2300; j++) {
      c.fillStyle = r() > 0.48 ? '#22262812' : '#c5c2b911';
      c.fillRect(3 + 330 * r(), r() * 755, r() * 7, r() * 175 + 1);
    }
    for (let j = 0; j < 16; j++) {
      c.fillStyle = '#29292a52';
      c.fillRect(8 + j * 21.1, 0, 2, 768);
      c.fillStyle = '#eee9e22e';
      c.fillRect(10 + j * 21.1, 0, 1, 768);
    }
    for (let j = 0; j < 7; j++)
      for (let x of [13, 326]) {
        c.fillStyle = '#303032';
        c.beginPath();
        c.arc(x, 35 + 115 * j, 5, 0, Math.PI * 2);
        c.fill();
        c.fillStyle = '#aba9a3';
        c.fillRect(x - 2, 33 + 115 * j, 4, 4);
      }
    c.fillStyle = '#dfd7b9b3';
    c.font = 'bold 20px monospace';
    c.fillText('1  /  ' + (k + 1), 41, 59);
    c.restore();
  }
  for (let i = 0; i < 17; i++) {
    c.save();
    c.translate(1024 + (r() - 0.5) * 640, 410 + r() * 230);
    c.scale(1, 0.7);
    const g = c.createRadialGradient(0, 0, 0, 0, 0, 500);
    g.addColorStop(0, '#170d0641');
    g.addColorStop(1, '#0d0c0800');
    c.fillStyle = g;
    c.fillRect(-500, -500, 1000, 1000);
    c.restore();
  }
  return map(c, 12);
}
function deflector(parent, staticParts) {
  const plate = new T.Group(),
    b = new Batch(),
    r = rand(76);
  plate.position.set(7.24, H + 0.018, -52.15);
  plate.rotation.order = 'YXZ';
  plate.rotation.y = 0.01075;
  const face = mesh(
    new T.PlaneGeometry(12.47, 4.84),
    new T.MeshStandardMaterial({ map: (deflectorTexture ??= deflectorFace()), roughness: 0.58, metalness: 0.21 }),
    0,
    0.002,
    2.42,
  );
  face.rotation.x = -Math.PI / 2;
  face.receiveShadow = true;
  plate.add(face);
  for (let i = 0; i < 6; i++) {
    const x = i * 2.08 - 5.2;
    b.box(iron, x, -0.077, 2.42, 2.06, 0.15, 4.84);
    for (const j of [-0.9, -0.48, 0, 0.48, 0.9]) b.box(steel, x + j, -0.237, 2.42, 0.075, 0.26, 4.84);
    for (const z of [0.18, 1.33, 2.49, 3.65, 4.68]) {
      b.box(steel, x, -0.23, z, 2.055, 0.35, 0.079);
      b.box(iron, x, -0.405, z, 2.055, 0.038, 0.165);
    }
    for (let j of [-1, 1]) {
      b.cyl(steel, x + j * 0.65, 0.001, 0.022, 0.047, 0.63, 0, Math.PI / 2);
      b.cyl(iron, x + j * 0.65, 0.001, 0.022, 0.051, 0.075, 0, Math.PI / 2);
      b.box(worn, x + j * 1.015, 0.006, 2.42, 0.015, 0.009, 4.79);
      b.rod(worn, 0.033, [x + j * 0.21, -0.35, 0.3], [x + j * 0.21, -0.35, 4.57]);
    }
    for (let k = 0; k < 16; k++)
      b.box(r() > 0.5 ? steel : iron, x - 0.98 + 0.13 * k, 0.007, 4.813, 0.116, 0.014, 0.034);
  }
  b.finish(plate);
  parent.add(plate);
  const braces = [];
  for (const x of [-5.2, -3.12, -1.04, 1.04, 3.12, 5.2]) {
    const base = new V(x + 7.28, H + 0.03, -47.75);
    staticParts.box(iron, base.x, H + 0.006, base.z, 0.45, 0.013, 0.76);
    for (let i = 0; i < 2; i++) {
      const shaft = mesh(
        new T.CylinderGeometry(i ? 0.062 : 0.104, i ? 0.062 : 0.104, 1, 12),
        new T.MeshStandardMaterial({ color: i ? worn : iron, metalness: 0.62, roughness: 0.34 }),
      );
      shaft.castShadow = true;
      parent.add(shaft);
      braces.push({ shaft, i, base, x });
    }
  }
  const up = new V(0, 1, 0);
  return (amount) => {
    plate.rotation.x = -1.08 * amount;
    for (const { shaft, i, base, x } of braces) {
      shaft.visible = amount > 0.13;
      if (!shaft.visible) continue;
      const tip = new V(x, -0.225, 3.65).applyQuaternion(plate.quaternion).add(plate.position);
      const dir = tip.clone().sub(base);
      shaft.position.lerpVectors(base, tip, i ? 0.77 : 0.27);
      shaft.scale.y = dir.length() * (i ? 0.46 : 0.54);
      shaft.quaternion.setFromUnitVectors(up, dir.normalize());
    }
  };
}
function track(parent) {
  const rails = new Batch(),
    hardware = new Batch(),
    bolt = new T.CylinderGeometry(0.029, 0.029, 0.009, 6);
  for (const [x, z, u, v] of cats) {
    const dist = Math.hypot(u - x, v - z),
      sin = (x - u) / dist,
      cos = (z - v) / dist,
      yaw = Math.atan2(sin, cos);
    const point = (offset, d) => [x + cos * offset - d * sin, z - sin * offset - d * cos];
    for (const s of [1, -1]) {
      for (const [offset, w, h, col] of [
        [0.305, 0.494, 0.006, steel],
        [0.074, 0.042, 0.013, worn],
        [0.592, 0.043, 0.005, iron],
        [0.452, 0.019, 0.007, worn],
      ]) {
        const [px, pz] = point(s * offset, dist * 0.5);
        rails.box(col, px, H + h * 0.5, pz, w, h, dist, 0, yaw);
      }
      for (let d = 0.15; d < dist; d += 0.56) {
        const [px, pz] = point(s * 0.5, d);
        hardware.part(bolt, iron, px, H + 0.008, pz, 1, 1, 1);
      }
      for (let d = 1; d < dist; d += 2) {
        const [px, pz] = point(s * 0.31, d);
        rails.box(iron, px, H + 0.008, pz, 0.486, 0.003, 0.027, 0, yaw);
      }
    }
  }
  rails.finish(parent, { metalness: 0.48, roughness: 0.48 });
  hardware.finish(parent);
}
function shuttle(parent) {
  const shoe = new T.Group(),
    b = new Batch();
  b.box(iron, 0, 0.035, 0, 0.17, 0.063, 0.95);
  b.box(steel, 0, 0.076, -0.07, 0.26, 0.08, 0.44);
  for (const s of [-1, 1]) {
    b.box(worn, s * 0.108, 0.139, 0.012, 0.045, 0.088, 0.186);
    b.cyl(iron, s * 0.124, 0.123, 0.025, 0.04, 0.036, 0, Math.PI / 2);
  }
  b.finish(shoe, { roughness: 0.45, metalness: 0.58 });
  const xAxis = new V(1, 0, 0),
    forward = new V(0, 0, 1),
    cableEnd = new V();
  const cables = [-1, 1].map(() => {
    const line = new T.Group(),
      b = new Batch();
    b.rod(iron, 0.021, [0, 0, 0.019], [0, 0, 0.979], true);
    // A few twisted highlights pick up moving sunlight on the cable.
    for (let f = 0; f < 4; f++) {
      let previous;
      for (let j = 0; j <= 180; j++) {
        const a = j * 0.56 + f * Math.PI * 0.5;
        const pt = [Math.sin(a) * 0.018, Math.cos(a) * 0.018, 0.034 + (j * 0.926) / 180];
        if (previous) b.rod(f % 2 ? steel : 0x565957, 0.0037, previous, pt);
        previous = pt;
      }
    }
    for (const dir of [1, -1]) {
      const end = dir === 1 ? 0 : 1;
      b.rod(steel, 0.03, [0, 0, end + 0.015 * dir], [0, 0, end + 0.044 * dir], true);
      for (const side of [-1, 1]) b.rod(worn, 0.013, [side * 0.034, 0, end], [0, 0, end + dir * 0.022]);
      b.rod(iron, 0.023, [-0.035, 0, end], [0.035, 0, end], true);
      for (let i = 0; i < 4; i++) {
        const q = end + dir * (0.019 + i * 0.006);
        b.rod(worn, 0.031, [0, 0, q], [0, 0, q + dir * 0.002], true);
      }
    }
    b.finish(line, { metalness: 0.71, roughness: 0.44 });
    line.name = 'Catapult pendant';
    shoe.add(line);
    return line;
  });
  parent.add(shoe);
  return (op, jet, year, scale) => {
    shoe.visible =
      (op.mode === 'idle' && !op.inspect) || op.mode === 'scram' || (op.mode === 'launch' && op.elapsed < 5.2);
    if (!shoe.visible) return;
    const lug = launchLugs[jet.name.split(' ')[0]];
    const offset = jet.getObjectByName('gear0').position.z + (lug?.offset ?? -0.79);
    const a = jet.rotation.y;
    shoe.rotation.y = a;
    shoe.scale.z = 1 / scale;
    const trackZ = (jet.position.z + offset * Math.cos(a)) / scale;
    shoe.position.set(jet.position.x + offset * Math.sin(a), H, Math.max(-158, trackZ));
    for (const [i, cable] of cables.entries()) {
      cable.visible = !!lug && year === 1963 && trackZ >= -158 && (i === 0 || lug.x !== 0);
      if (!cable.visible) continue;
      const side = lug.x ? 2 * i - 1 : 0;
      cable.position.set(side * 0.109, 0.127, 0.003);
      cableEnd.set(lug.x * side, lug.y, lug.z).applyAxisAngle(xAxis, jet.rotation.x);
      cableEnd.y += jet.position.y - H;
      cableEnd.z -= offset;
      cableEnd.sub(cable.position);
      cable.scale.z = cableEnd.length();
      cable.quaternion.setFromUnitVectors(forward, cableEnd.normalize());
    }
  };
}
function wireGuides(b) {
  for (const z of wires)
    for (const s of [-1, 1]) {
      const x = lane(z) + 15 * s,
        cz = z - 15 * s * slope;
      b.box(iron, x, H + 0.023, cz, 0.83, 0.042, 0.8, 0, Math.atan(slope));
      b.cyl(steel, x, H + 0.078, cz, 0.22, 0.093);
      b.cyl(iron, x, H + 0.129, cz, 0.215, 0.044);
      b.cyl(worn, x, H + 0.164, cz, 0.078, 0.038);
      for (let j of [-1, 1]) b.box(steel, x, H + 0.087, cz + j * 0.28, 0.59, 0.144, 0.085, 0, Math.atan(slope));
    }
}
export function flightDeckHardware(group) {
  const b = new Batch();
  wireGuides(b);
  track(group);
  const raise = deflector(group, b),
    slide = shuttle(group);
  b.finish(group);
  return { raise, slide };
}
