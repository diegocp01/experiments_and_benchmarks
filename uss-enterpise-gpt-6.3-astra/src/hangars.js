// Hangar maintenance areas glimpsed through the deck-edge elevator openings.
// Local +Z is outboard, with Z=0 on the ship centerline and Y=0 on the hangar deck.
import * as T from 'three';
import { Batch, rand, mesh, map, canvas } from './kit.js';
import { lifts } from './plan.js';

const steel = 0x8c989b,
  light = 0xd1d6ce,
  shadow = 0x303940,
  black = 0x15191c;
const brass = 0xbda66a,
  red = 0xbf3926,
  yellow = 0xe9b231,
  navy = 0x234c6b;
const PI = Math.PI;

function floorPaint() {
  const p = canvas(1536, 1536),
    r = rand(382);
  p.fillStyle = '#505657';
  p.fillRect(0, 0, 1536, 1536);
  for (let i = 0; i < 150; i++) {
    const x = 1536 * r(),
      y = 1536 * r(),
      rad = 150 * r() + 14;
    const grad = p.createRadialGradient(x, y, 0, x, y, rad);
    grad.addColorStop(0, i % 2 ? '#34332b40' : '#a0a6a41c');
    grad.addColorStop(1, '#282a2b00');
    p.fillStyle = grad;
    p.fillRect(x - rad, y - rad, rad * 2, rad * 2);
  }
  for (let x = 0; x < 1536; x += 128) {
    p.fillStyle = '#272d3044';
    p.fillRect(x, 0, 1, 1536);
    p.fillRect(0, x, 1536, 1);
    for (let y = 0; y < 1536; y += 128) {
      const a = x + 64,
        b = y + 64;
      p.save();
      p.translate(a, b);
      p.fillStyle = '#838783';
      p.beginPath();
      p.arc(0, 0, 5.7, 0, 2 * PI);
      p.fill();
      p.fillStyle = '#20272a';
      p.beginPath();
      p.arc(0, 0, 4.6, 0, 2 * PI);
      p.fill();
      p.fillStyle = '#616767';
      for (let k = 0; k < 5; k++) {
        p.rotate(0.4 * PI);
        p.fillRect(-0.77, -4.8, 1.54, 5.8);
      }
      p.restore();
    }
  }
  p.fillStyle = '#d0b053';
  p.fillRect(763, 34, 10, 1501);
  for (const x of [151, 1385]) {
    p.fillStyle = '#e0dbca';
    p.fillRect(x, 0, 7, 1536);
    p.fillStyle = '#b6543e';
    for (let i = 0; i < 1536; i += 59) p.fillRect(x, i, 7, 28);
  }
  p.fillStyle = '#e5e1c9';
  p.fillRect(0, 1477, 1536, 9);
  for (let x = 0; x < 1536; x += 44) {
    p.fillStyle = '#c4442c';
    p.fillRect(x, 1477, 22, 9);
  }
  for (let i = 0; i < 172; i++) {
    const x = 768 + (r() - 0.5) * 740;
    p.strokeStyle = '#14161313';
    p.lineWidth = r() * 9 + 1;
    p.beginPath();
    p.moveTo(x, 1560);
    p.quadraticCurveTo(x, 1050, x + (r() - 0.5) * 370, 310 + r() * 820);
    p.stroke();
  }
  for (let i = 0; i < 115000; i++) {
    p.fillStyle = i % 2 ? '#a8a1992b' : '#16181932';
    p.fillRect(1536 * r(), 1536 * r(), 0.5 + r() * 2, 0.5 + r() * 3.2);
  }
  const shadows = [
    [768, 734, 731, 989],
    [1294, 870, 142, 92],
    [190, 1024, 99, 66],
  ];
  for (const s of [-1, 1])
    for (const z of [6.6, 12.66, 17.71]) shadows.push([768 + 677 * s, z * 75 - 14, 144, 134]);
  for (const [x, y, w, h] of shadows) {
    p.save();
    p.translate(x, y);
    p.scale(w, h);
    const g = p.createRadialGradient(0, 0, 0, 0, 0, 1);
    g.addColorStop(0, '#070a0bef');
    g.addColorStop(0.35, '#070a0ba3');
    g.addColorStop(1, '#0b101100');
    p.fillStyle = g;
    p.fillRect(-1, -1, 2, 2);
    p.restore();
  }
  const dark = p.createLinearGradient(0, 0, 0, 1536);
  dark.addColorStop(0, '#141b24c7');
  dark.addColorStop(0.43, '#141b2426');
  dark.addColorStop(1, '#141b2400');
  p.fillStyle = dark;
  p.fillRect(0, 0, 1536, 1536);
  return map(p);
}

function rearPaint(early) {
  const c = canvas(2048, 704);
  c.fillStyle = '#788181';
  c.fillRect(0, 0, 2048, 704);
  c.fillStyle = '#475259';
  c.fillRect(0, 483, 2048, 221);
  for (let x = 0; x < 2048; x += 156) {
    c.fillStyle = '#272c2e57';
    c.fillRect(x, 0, 3, 704);
    c.fillStyle = '#c3cfcd80';
    c.fillRect(x + 4, 0, 2, 704);
  }
  c.fillStyle = '#25292b';
  c.fillRect(0, 509, 2048, 14);
  for (let x = 0; x < 2048; x += 31) {
    c.fillStyle = '#c9ac5a';
    c.fillRect(x, 509, 15, 14);
  }
  for (const x of [257, 1791]) {
    c.fillStyle = '#293e49';
    c.fillRect(x - 216, 189, 432, 153);
    c.strokeStyle = '#dedac8';
    c.lineWidth = 3;
    c.strokeRect(x - 209, 196, 418, 139);
    c.textAlign = 'center';
    c.fillStyle = '#f3eeda';
    c.font = 'bold 61px sans-serif';
    c.fillText(x < 1000 ? 'ENTERPRISE' : 'SAFETY', x, 261, 380);
    c.font = 'bold 43px monospace';
    c.fillText(x > 1000 ? 'FIRST' : early ? 'C V A N   6 5' : 'C V N   6 5', x, 314, 297);
  }
  c.fillStyle = '#111a2257';
  c.fillRect(0, 0, 2048, 704);
  for (const x of [236, 736, 1300, 1812]) {
    const g = c.createRadialGradient(x, 123, 1, x, 123, 357);
    g.addColorStop(0, '#fff8cd7d');
    g.addColorStop(1, '#ffffe000');
    c.fillStyle = g;
    c.fillRect(x - 357, 0, 714, 480);
  }
  return map(c);
}

function equipment(b, lights) {
  const pipe = (c, r, ...points) => {
    for (let i = 1; i < points.length; i++) b.rod(c, r, points[i - 1], points[i]);
  };
  // Erected frames, crane tracks, cable trays and parallel service mains.
  for (const z of [1.7, 5.75, 10.55, 15.79, 19.96]) {
    b.box(steel, 0, 6.37, z, 19.22, 0.42, 0.13);
    for (const y of [6.16, 6.58]) b.box(light, 0, y, z, 19.24, 0.048, 0.28);
    for (const s of [-1, 1]) {
      b.box(steel, s * 9.39, 3.14, z, 0.35, 6.28, 0.16);
      b.box(light, s * 9.19, 3.14, z, 0.067, 6.28, 0.35);
      pipe(steel, 0.11, [s * 9.31, 4.95, z], [s * 7.8, 6.36, z]);
      for (let i = 0; i < 6; i++)
        b.box(i % 2 ? black : yellow, s * 9.37, 0.25 + i * 0.264, z + 0.13, 0.43, 0.25, 0.082);
    }
  }
  for (const s of [-1, 1]) {
    for (const x of [1.86, 5.85, 8.47]) {
      b.box(steel, s * x, 6.245, 10.38, 0.111, 0.243, 20.25);
      b.box(light, s * x, 6.106, 10.38, 0.26, 0.061, 20.25);
      for (let i = 0; i < 2; i++)
        pipe(
          i ? light : shadow,
          0.051,
          [s * (x + 0.23 + i * 0.13), 6.34, 0.22],
          [s * (x + 0.23 + i * 0.13), 6.34, 20.43],
        );
    }
    for (const [j, c] of [steel, red, light, steel].entries()) {
      const y = 5.56 - j * 0.222;
      pipe(c, 0.073, [s * 8.96, y, 0.38], [s * 8.96, y, 19.86], [s * 9.41, y, 20.14]);
      for (const z of [2.9, 8.5, 12.91, 17.49]) b.cyl(light, s * 8.96, y, z, 0.106, 0.087, PI / 2);
    }
    for (const z of [2.9, 8.5, 12.91, 17.49]) {
      b.box(steel, s * 9.17, 4.67, z, 0.86, 0.089, 0.095);
      b.box(steel, s * 8.79, 5.22, z, 0.069, 1.18, 0.095);
    }
    for (let z = 2.35; z < 20; z += 4.6) {
      b.box(0x707978, s * 9.53, 2.35, z, 0.12, 4.54, 3.51);
      b.box(shadow, s * 9.42, 3.51, z, 0.13, 0.78, 2.58);
      for (let j = 0; j < 7; j++) b.box(steel, s * 9.33, 3.2 + j * 0.105, z, 0.12, 0.04, 2.58);
      b.box(shadow, s * 9.46, 1.25, z, 0.25, 2.38, 1.18);
      b.box(steel, s * 9.29, 1.25, z, 0.16, 2.22, 1.01);
      b.cyl(black, s * 9.18, 1.84, z, 0.208, 0.14, 0, PI / 2);
      b.box(light, s * 9.16, 1.15, z, 0.12, 0.079, 0.31);
      for (const q of [-1, 1]) b.box(light, s * 9.12, 1.66 + q * 0.51, z + 0.47, 0.08, 0.14, 0.2);
      b.box(shadow, s * 9.29, 4.06, z, 0.5, 0.18, 1.67);
      lights.box(0xffdcac, s * 9.04, 4.01, z, 0.096, 0.119, 1.39);
    }
    // Side access platforms and wash-down points.
    b.box(steel, s * 8.84, 3.09, 8.15, 1.53, 0.14, 14.75);
    for (let i = 0; i < 11; i++) {
      const z = 1.08 + i * 1.41;
      pipe(light, 0.034, [s * 8.11, 3.11, z], [s * 8.11, 4.09, z]);
      pipe(steel, 0.088, [s * 9.58, 2.23, z], [s * 8.27, 3, z]);
    }
    for (const h of [3.39, 3.73, 4.08]) pipe(light, 0.028, [s * 8.11, h, 0.81], [s * 8.11, h, 15.51]);
    for (const z of [6.6, 12.66, 17.71]) {
      b.box(0x963827, s * 8.91, 1.04, z, 0.77, 2.01, 1.48);
      b.box(red, s * 8.91, 2.09, z, 0.81, 0.07, 1.52);
      b.box(0xa64432, s * 8.91, 1.08, z + 0.748, 0.62, 1.81, 0.03);
      b.box(light, s * 8.91, 1.64, z + 0.778, 0.42, 0.145, 0.03);
      b.box(shadow, s * 8.91, 1.15, z + 0.768, 0.51, 0.54, 0.039);
      for (let k = 0; k < 6; k++) b.box(0x8e3329, s * 8.91, 0.93 + k * 0.084, z + 0.79, 0.5, 0.041, 0.037);
      b.box(brass, s * 8.73, 0.69, z + 0.813, 0.14, 0.053, 0.084);
      for (const t of [-1, 1]) b.box(steel, s * 9.24, 1 + t * 0.64, z + 0.789, 0.061, 0.18, 0.062);
      b.cyl(shadow, s * 8.31, 1.21, z, 0.64, 0.26, 0, PI / 2);
      for (let i = 0; i < 3; i++) {
        const tor = new T.TorusGeometry(0.33 + i * 0.114, 0.051, 5, 22);
        b.part(tor, i === 2 ? red : black, s * 8.11, 1.21, z, 1, 1, 1, 0, PI / 2);
      }
      pipe(
        black,
        0.048,
        [s * 8.13, 1.22, z + 0.55],
        [s * 8.13, 0.44, z + 0.55],
        [s * 8.13, 0.26, z + 0.47],
        [s * 8.13, 0.25, z + 0.23],
        [s * 8.13, 0.55, z + 0.1],
      );
      pipe(brass, 0.071, [s * 8.13, 0.47, z + 0.14], [s * 8.13, 0.76, z + 0.01]);
      b.cyl(red, s * 7.91, 0.49, z + 0.85, 0.158, 0.87);
      b.cyl(light, s * 7.91, 0.64, z + 0.85, 0.164, 0.14);
      b.cyl(black, s * 7.91, 0.99, z + 0.85, 0.077, 0.16);
      b.box(brass, s * 7.91, 1.08, z + 0.85, 0.093, 0.06, 0.24);
    }
    // Outboard door tracks and lift sill guards.
    b.box(steel, s * 8.98, 3.17, 20.27, 0.44, 6.32, 0.58);
    b.box(shadow, s * 8.98, 3.17, 20.58, 0.24, 6.32, 0.067);
    for (let j = 0; j < 23; j++) {
      b.box(j % 2 ? yellow : black, s * 8.98, 0.14 + j * 0.258, 20.627, 0.33, 0.258, 0.06);
      b.box(steel, s * 8.67, 0.13 + j * 0.258, 20.27, 0.23, 0.051, 0.33);
    }
    lights.box(0xff8a25, s * 8.98, 6.06, 20.68, 0.18, 0.19, 0.13);
  }
  b.box(shadow, 0, 6.36, 20.51, 18.23, 0.51, 0.47);
  for (let i = 0; i < 47; i++) b.box(i % 2 ? yellow : black, (i - 23) * 0.378, 6.38, 20.76, 0.374, 0.23, 0.043);
  for (const z of [19.61, 20.02, 20.41, 20.58]) b.box(steel, 0, 0.017, z, 18.12, 0.028, 0.081);
  // Fluorescent banks fit over the original light housings in the hull.
  for (let x = -7; x <= 7; x += 2)
    for (const z of [4, 9, 14, 18.19]) {
      b.box(shadow, x, 6.46, z, 1.47, 0.19, 0.34);
      for (const delta of [-0.08, 0.08]) lights.box(0xfff3de, x, 6.34, z + delta, 1.28, 0.084, 0.081);
    }
  for (const x of [-8, -3, 3, 8]) {
    b.box(steel, x, 5.49, 0.46, 1.53, 0.32, 0.67);
    lights.box(0xffe7b5, x, 5.41, 0.81, 1.32, 0.143, 0.068);
  }
  for (const x of [-4.56, 4.56]) {
    b.box(light, x, 3.25, 0.35, 0.29, 6.47, 0.22);
    for (let j = 0; j < 7; j++) {
      b.box(steel, x, 0.31 + j * 0.88, 0.54, 0.5, 0.054, 0.41);
    }
  }
  b.box(0x464e52, 0, 2.87, 0.28, 8.78, 5.62, 0.13);
  for (let j = 0; j < 29; j++) b.box(0x657175, 0, 0.13 + j * 0.19, 0.37, 8.82, 0.153, 0.115);
  for (const x of [-4.1, -2, 2, 4.1]) b.box(shadow, x, 2.86, 0.44, 0.06, 5.64, 0.074);
  for (const x of [-6.87, 6.87]) {
    b.box(steel, x, 1.03, 0.65, 3.56, 1.99, 1.05);
    for (let j = 0; j < 6; j++) {
      b.box(0x525e62, x - 1.48 + j * 0.59, 1.05, 1.19, 0.534, 1.85, 0.07);
      b.box(light, x - 1.48 + j * 0.59, 1.24, 1.24, 0.29, 0.062, 0.059);
      for (let k = 0; k < 4; k++) b.box(shadow, x - 1.48 + j * 0.59, 1.51 + k * 0.066, 1.24, 0.34, 0.028, 0.044);
      b.box(black, x - 1.63 + j * 0.59, 0.81, 1.242, 0.067, 0.134, 0.024);
    }
  }
  // Portable ground power and rolling tool chest.
  for (const [x, z, w, c] of [
    [6.58, 11.81, 1.41, yellow],
    [-7.22, 13.85, 0.91, navy],
  ]) {
    b.box(shadow, x, 0.34, z, w + 0.14, 0.14, 1.77);
    b.box(c, x, 0.79, z, w, 0.84, 1.62);
    b.box(steel, x, 1.24, z, w + 0.01, 0.085, 1.63);
    b.box(shadow, x, 0.81, z + 0.817, w * 0.85, 0.64, 0.048);
    for (let i = 0; i < 8; i++) b.box(c, x, 0.54 + i * 0.078, z + 0.86, w * 0.8, 0.045, 0.068);
    for (const s of [-1, 1])
      for (const p of [-1, 1]) {
        b.cyl(black, x + (s * w) / 2, 0.217, z + p * 0.55, 0.21, 0.17, 0, PI / 2);
        b.cyl(light, x + s * w * 0.5, 0.217, z + p * 0.55, 0.117, 0.196, 0, PI / 2);
      }
    pipe(steel, 0.047, [x, 0.22, z + 0.85], [x, 0.22, z + 1.24], [x, 0.47, z + 1.93]);
    b.box(shadow, x, 0.46, z + 1.93, 0.3, 0.085, 0.092);
  }
  const hose = new T.CatmullRomCurve3(
    [
      [6.58, 0.52, 11.1],
      [6.51, 0.052, 10.44],
      [6.25, 0.047, 12.88],
      [5.47, 0.053, 14.09],
      [4.28, 0.049, 13.66],
      [3.83, 0.06, 12.55],
      [2.7, 0.045, 12.49],
      [1.79, 0.181, 12.82],
      [0.83, 1.35, 13.5],
      [0.31, 1.86, 13.61],
    ].map((p) => new T.Vector3(...p)),
  );
  b.add(new T.TubeGeometry(hose, 64, 0.046, 7), black, new T.Matrix4());
}

const bays = new Map();
let commonFloor;
function templateFor(early) {
  const body = new Batch(),
    lamps = new Batch(),
    template = new T.Group();
  equipment(body, lamps);
  body.finish(template, { roughness: 0.61, metalness: 0.08, emissive: 0x191818, emissiveIntensity: 0.58 });
  // Diffuse fill fades toward the back of the opening and under the catwalks.
  const steelTint = new T.Color();
  for (const g of body.chunks) {
    const { position: p, color: c } = g.attributes;
    for (let i = 0; i < c.count; i++) {
      const fade =
        (0.48 + 0.021 * p.getZ(i)) *
        (0.64 + 0.36 * Math.min(1, p.getY(i) / 1.76)) *
        (Math.abs(p.getX(i)) > 7.9 ? 0.68 : 1);
      steelTint.fromBufferAttribute(c, i).multiplyScalar(fade);
      c.setXYZ(i, steelTint.r, steelTint.g, steelTint.b);
    }
  }
  lamps.finish(template, { color: 0xffead6, emissive: 0xffe1bd, emissiveIntensity: 1.6 });
  const floor = (commonFloor ??= floorPaint()),
    rear = rearPaint(early);
  for (const [tex, x, y, z, w, h, angle] of [
    [floor, 0, 0.007, 10.46, 19.19, 20.49, -PI / 2],
    [rear, 0, 3.32, 0.16, 19.28, 6.56, 0],
  ]) {
    const mat = new T.MeshStandardMaterial({
      map: tex,
      roughness: 0.64,
      metalness: 0.13,
      emissiveMap: tex,
      emissive: 0xffffff,
      emissiveIntensity: angle ? 0.14 : 0.32,
    });
    const p = mesh(new T.PlaneGeometry(w, h), mat, x, y, z);
    p.rotation.x = angle;
    template.add(p);
  }
  bays.set(early, template);
  return template;
}
export function addHangars(root, early) {
  const template = bays.get(early) ?? templateFor(early);
  // Shared geometry across all four bays, without adding scene lights.
  for (const [i, [s, z]] of lifts.entries()) {
    const bay = template.clone();
    bay.name = 'Hangar opening ' + (i + 1);
    bay.position.set(0, 8, z);
    bay.rotation.y = (s * PI) / 2;
    bay.traverse((o) => {
      o.castShadow = false;
      o.receiveShadow = false;
    });
    root.add(bay);
  }
}
