import * as T from 'three';
import { Metalwork } from './metalwork.js';
import { wornEnamel } from './paint.js';
import { Batch, V, canvas, map, rand, mesh } from './kit.js';

import { paintedMarks } from './stencils.js';

// Visual props for the fictional training sequence. Local Z points toward the tail.
const profile = [
  [-1.1, 0.012],
  [-1.098, 0.027],
  [-1.092, 0.037],
  [-1.077, 0.044],
  [-1.048, 0.049],
  [-1.042, 0.05],
  [-1.04, 0.047],
  [-1.037, 0.049],
  [-1.032, 0.055],
  [-0.988, 0.066],
  [-0.93, 0.081],
  [-0.858, 0.098],
  [-0.79, 0.113],
  [-0.7, 0.128],
  [-0.62, 0.138],
  [-0.56, 0.144],
  [-0.48, 0.149],
  [-0.412, 0.151],
  [-0.285, 0.152],
  [0.26, 0.152],
  [0.355, 0.15],
  [0.4, 0.147],
  [0.448, 0.143],
  [0.451, 0.144],
  [0.462, 0.144],
  [0.467, 0.141],
  [0.47, 0.14],
  [0.49, 0.139],
  [0.54, 0.135],
  [0.61, 0.127],
  [0.72, 0.109],
  [0.82, 0.09],
  [0.945, 0.062],
  [1.03, 0.058],
  [1.064, 0.058],
  [1.071, 0.055],
  [1.071, 0.044],
  [1.018, 0.043],
].map(([z, r]) => [z, r > 0.044 ? Math.max(0.044, r * 0.908) : r]);
// These color and wear choices represent three pieces of training equipment.
// They do not claim to recover paint values from an individual flight.
function enamel(type) {
  const small = type !== 'F18',
    early = type === 'A4',
    c = canvas(2048, 1024);
  const r = rand(early ? 63504 : small ? 86303 : 12302);
  const line = (x, w, col) => {
    c.fillStyle = col;
    c.fillRect(Math.round(((x + 1.1) / 2.2) * 2048), 0, w, 1024);
  };
  const blue = early ? '#5188a8' : small ? '#367698' : '#457a93';
  line(-1.1, 2048, blue);
  if (small) {
    line(-1.1, 17, '#39494e');
    line(-1.077, 7, '#456f84');
    line(-0.145, 10, '#254150');
    line(-0.137, 8, '#6094ad');
    line(0.516, 6, '#2b5261');
    line(0.523, 610, early ? '#568cb6' : '#35688b');
    line(0.557, 3, '#244957');
    line(1.054, 56, '#315168');
    if (early)
      for (const h of [0, 512]) {
        c.fillStyle = '#ddddcc';
        c.fillRect(783, h, 406, 14);
      }
  } else {
    line(-1.1, 37, '#393d3a');
    line(-1.062, 11, '#808175');
    line(-1.05, 3, '#363d3e');
    line(-1.018, 3, '#436b7e');
    line(0.45, 21, '#797f76');
    line(0.47, 700, '#72735b');
    line(0.473, 8, '#474940');
    line(0.489, 7, '#969781');
    line(1.06, 62, '#525547');
    for (const z of [-0.999, 0.444, 0.466, 0.492, 0.792, 1.03]) {
      line(z, 2, '#171a1d75');
      line(z + 0.003, 1, '#e8e8dd97');
    }
  }
  // Draw the rolled coating, dings down to iron, salt tracks and
  // burnishing. Longitudinal scratches get darker near the tail join.
  for (let i = 0; i < 6200; i++) {
    c.fillStyle = r() < 0.55 ? '#18232809' : '#c4d8e508';
    c.fillRect(r() * 2048, r() * 1024, 3 + r() * 67, 1 + r() * 10);
  }
  const scuff = (x, y, len, w, col) => {
    c.fillStyle = col;
    c.beginPath();
    c.ellipse(x, y, len, w, (r() - 0.5) * 0.38, 0, Math.PI * 2);
    c.fill();
  };
  const patina = small && !early ? 2 : 1;
  for (let i = 0; i < 98 * patina; i++) {
    const x = 51 + r() * 1844,
      y = r() * 1024;
    const abrasion = x < 870 && small;
    const size = r() ** 3 * (abrasion ? 35 : 18) + 0.47;
    for (let j = 0; j < 21; j++) {
      const u = x + size * (r() - 0.5),
        v = y + size * (r() - 0.5);
      scuff(u, v, size * r(), size * 0.44 * r(), abrasion ? '#8a512111' : '#2c31230a');
    }
    for (let j = 0; j < 13; j++) {
      const u = x + size * (r() - 0.5),
        v = y + size * (r() - 0.5);
      scuff(u, v, 0.67 + r() * 3, 0.4 + 1.21 * r(), r() < 0.2 ? '#c1b38c9c' : '#323430a1');
    }
  }
  for (let i = 0; i < 2700; i++) {
    const z = small ? (i % 2 ? -0.14 : 0.52) : 0.468;
    const y = r() * 1024,
      wear = Math.pow(r(), 7);
    scuff(
      ((z + 1.1) * 2048) / 2.2 + (r() - 0.5) * wear * 152,
      y,
      r() * 14 + 1,
      0.8 + r(),
      r() > 0.47 ? '#2b242224' : '#c8c6a326',
    );
  }
  for (let i = 0; i < 5000; i++) {
    const l = 1 + Math.pow(r(), 5) * 34;
    scuff(r() * 2048, r() * 1024, l * 0.44, r() * 0.88 + 0.34, r() < 0.77 ? '#151f2753' : '#e1dfbb68');
  }
  const im = c.getImageData(0, 0, 2048, 1024);
  for (let i = 0; i < im.data.length; i += 4) {
    const n = (r() - 0.5) * (small ? 38 : 21);
    for (let j = 0; j < 3; j++) im.data[i + j] += n;
  }
  c.putImageData(im, 0, 0);
  return map(c, 16);
}
// Curved ID panels and small circumferential lettering under worn paint.
function roundMarks(type, rows, group) {
  const marks = paintedMarks();
  const light = 0xdedccc,
    edge = 0xc7cabb,
    small = type !== 'F18',
    early = type === 'A4';
  const radius = (z) => {
    let i = 1;
    while (i < rows.length - 1 && rows[i][0] < z) i++;
    const [x, r] = rows[i - 1],
      [y, s] = rows[i];
    return r + ((s - r) * (z - x)) / (y - x);
  };
  const b = new Batch();
  for (const s of [-1, 1]) {
    const point = (z, h, off = 0.00124) => {
      const r = radius(z),
        a = h / r;
      return [s * (r + off) * Math.cos(a), (r + off) * Math.sin(a), z];
    };
    function label(txt, z, h, w, size, ink = light, vertical = false) {
      marks.print(
        txt,
        (u, v) =>
          vertical
            ? point(z + s * (0.5 - v) * size, (u - 0.5) * w + h)
            : point(z + s * (0.5 - u) * w, h + (0.5 - v) * size),
        ink,
        5,
        7,
      );
    }
    if (small) {
      // Bordered stencil blocks visible on the Enterprise stowage photo.
      const mid = -0.414,
        dz = 0.175,
        dy = 0.083;
      for (const sign of [-1, 1]) {
        for (let j = 0; j < 22; j++)
          b.rod(
            edge,
            0.0025,
            point(mid + sign * dz, -dy + (2 * dy * j) / 22),
            point(mid + sign * dz, -dy + (2 * dy * (j + 1)) / 22),
            true,
          );
        for (let j = 0; j < 8; j++)
          b.rod(
            edge,
            0.00245,
            point(mid - dz + (2 * dz * j) / 8, dy * sign),
            point(mid - dz + (2 * dz * (j + 1)) / 8, dy * sign),
            true,
          );
      }
      label(early ? 'PRACTICE' : 'BOMB PRACTICE', mid, 0.042, 0.268, 0.024);
      label('MK 76', mid, -0.001, 0.164, 0.033);
      label('25 LB INERT', mid, -0.047, 0.229, 0.021);
      label('INERT', -0.785, 0.001, 0.122, 0.024, edge);
    } else {
      label('BDU-45/B', -0.826, 0, 0.129, 0.02, light, true);
      label('INERT', -0.542, 0.001, 0.126, 0.025, edge, true);
      for (const [j, txt] of [
        'PRACTICE BOMB',
        'BDU-45/B',
        '500 LB CLASS',
        'INERT',
        'TRAINING USE ONLY',
      ].entries()) {
        label(txt, -0.076 + j * 0.032, -0.01, txt.length * 0.014, 0.018, light, true);
      }
      label('PRACTICE', 0.326, -0.003, 0.119, 0.018, edge, true);
    }
  }
  if (small) b.finish(group, { roughness: 0.82, metalness: 0.08 });
  marks.finish(group, 'Practice markings');
}
// Compact painted display shapes. The small metal loop and the four
// separate folded sheet surfaces are conspicuous in the 2004 CVN-65 still.
const miniature = [
  [-1.1, 0.012],
  [-1.099, 0.044],
  [-1.097, 0.056],
  [-1.093, 0.067],
  [-1.086, 0.076],
  [-1.074, 0.083],
  [-1.062, 0.094],
  [-1.043, 0.108],
  [-1.008, 0.129],
  [-0.963, 0.148],
  [-0.903, 0.165],
  [-0.834, 0.178],
  [-0.755, 0.187],
  [-0.676, 0.191],
  [-0.595, 0.193],
  [-0.432, 0.193],
  [-0.206, 0.192],
  [-0.158, 0.191],
  [-0.147, 0.188],
  [-0.143, 0.179],
  [-0.138, 0.177],
  [-0.134, 0.186],
  [-0.123, 0.189],
  [-0.068, 0.18],
  [0.037, 0.16],
  [0.177, 0.132],
  [0.337, 0.099],
  [0.502, 0.067],
  [0.514, 0.066],
  [0.522, 0.061],
  [0.534, 0.062],
  [0.569, 0.057],
  [0.968, 0.056],
  [1.031, 0.057],
  [1.058, 0.057],
  [1.066, 0.054],
  [1.067, 0.035],
  [1.062, 0.031],
  [1.019, 0.031],
];

function eye(b, z, y, sz, col) {
  const profile = new T.Shape();
  profile.moveTo(-0.052, -0.026);
  profile.lineTo(-0.048, 0.037);
  profile.bezierCurveTo(-0.045, 0.099, 0.045, 0.099, 0.048, 0.037);
  profile.lineTo(0.052, -0.026);
  profile.closePath();
  const hole = new T.Path();
  hole.moveTo(-0.025, 0.009);
  hole.lineTo(-0.025, 0.042);
  hole.bezierCurveTo(-0.025, 0.066, 0.025, 0.066, 0.025, 0.042);
  hole.lineTo(0.025, 0.009);
  hole.closePath();
  profile.holes.push(hole);
  const metal = new T.ExtrudeGeometry(profile, {
    depth: 0.016,
    bevelSize: 0.0036,
    bevelThickness: 0.005,
    bevelSegments: 5,
    curveSegments: 18,
  });
  metal.translate(0, 0, -0.008);
  metal.rotateY(-Math.PI * 0.5);
  metal.scale(sz, sz, sz);
  b.add(metal, col, new T.Matrix4().makeTranslation(0, y, z));
  b.rod(0x3c3e34, 0.052 * sz, [0, y - 0.01 * sz, z], [0, y - 0.003 * sz, z], true);
  b.rod(col, 0.048 * sz, [0, y - 0.003 * sz, z], [0, y + 0.003 * sz, z], true);
}
function trainingRound(type) {
  const small = type !== 'F18';
  const outlinePoints = small ? miniature : profile;
  const group = new T.Group(),
    p = [],
    normals = [],
    uv = [],
    idx = [],
    steps = 224;
  for (let k = 0; k < outlinePoints.length; k++) {
    const [z, r] = outlinePoints[k],
      a = outlinePoints[Math.max(0, k - 1)],
      b = outlinePoints[Math.min(k + 1, outlinePoints.length - 1)];
    for (let j = 0; j <= steps; j++) {
      const theta = 2 * Math.PI * (j / steps - 0.25),
        x = Math.cos(theta),
        y = Math.sin(theta);
      p.push(x * r, y * r, z);
      uv.push((z + 1.1) / 2.2, j / steps);
      const dz = b[0] - a[0],
        dr = b[1] - a[1];
      normals.push(...new V(dz * x, dz * y, -dr).normalize().toArray());
      const l = k * (steps + 1) + j;
      if (k && j) idx.push(l - steps - 2, l - steps - 1, l, l - steps - 2, l, l - 1);
    }
  }
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.Float32BufferAttribute(p, 3));
  g.setAttribute('normal', new T.Float32BufferAttribute(normals, 3));
  g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  const paint = enamel(type);
  group.name = 'Practice shape ' + type;
  roundMarks(type, outlinePoints, group);
  const caseMesh = mesh(
    g,
    new T.MeshStandardMaterial({
      map: paint,
      roughness: 0.64,
      metalness: 0.18,
      bumpMap: paint,
      bumpScale: 0.00042,
    }),
  );
  wornEnamel(caseMesh.material);
  caseMesh.castShadow = caseMesh.receiveShadow = true;
  group.add(caseMesh);
  const b = new Metalwork(),
    steel = 0x979888,
    dark = 0x383d39;
  b.cyl(dark, 0, 0, -1.099, 0.015, 0.004, Math.PI / 2);
  b.cyl(0x202220, 0, 0, small ? 1.025 : 1.018, 0.044, 0.005, Math.PI / 2);
  b.cyl(steel, 0, 0, 1.038, 0.022, 0.032, Math.PI / 2);
  b.cyl(dark, 0, 0, 1.053, 0.013, 0.006, Math.PI / 2);
  if (small) {
    const main = type === 'A4' ? 0x5385a8 : 0x396e8e;
    const edge = type === 'A4' ? 0x6c96b2 : 0x477890;
    eye(b, -0.636, 0.193, 1.21, type === 'A4' ? 0xab935a : 0x989179);
    const sheet = new T.Shape();
    sheet.moveTo(0.661, 0.048);
    sheet.lineTo(0.677, 0.245);
    sheet.quadraticCurveTo(0.679, 0.265, 0.695, 0.265);
    sheet.lineTo(1.047, 0.265);
    sheet.quadraticCurveTo(1.065, 0.265, 1.065, 0.248);
    sheet.lineTo(1.065, 0.052);
    sheet.closePath();
    const vane = new T.ExtrudeGeometry(sheet, {
      depth: 0.006,
      bevelSize: 0.0019,
      bevelThickness: 0.0019,
      bevelSegments: 4,
      curveSegments: 10,
    });
    vane.translate(0, 0, -0.003);
    vane.rotateY(-Math.PI / 2);
    for (let j = 0; j < 4; j++) {
      const a = ((j + 0.5) * Math.PI) / 2,
        co = Math.cos(a),
        sn = Math.sin(a);
      const at = (r, z, d = 0) => [co * d - sn * r, sn * d + co * r, z];
      b.add(vane, main, new T.Matrix4().makeRotationZ(a));
      b.rod(edge, 0.0042, at(0.265, 0.696), at(0.265, 1.045), true);
      b.rod(edge, 0.004, at(0.245, 0.677), at(0.05, 0.661), true);
      b.rod(main, 0.014, at(0.056, 0.669), at(0.056, 1.052), true);
      for (const z of [0.722, 0.979]) {
        b.rod(edge, 0.012, at(0.072, z, -0.01), at(0.072, z, 0.01), true);
        b.rod(0x646c69, 0.0054, at(0.072, z, -0.012), at(0.072, z, 0.012), true);
      }
    }
    b.finish(group, { roughness: 0.63, metalness: 0.26 });
    group.scale.setScalar(0.266 / 1.101);
    return group;
  }
  for (const z of [-0.328, 0.235]) eye(b, z, 0.138, 0.39, 0x999884);
  // Four beveled, swept fins. The same geometry is rotated around the centreline.
  const outline = [
    [0.564, 0.121],
    [0.62, 0.153],
    [0.952, 0.281],
    [1.08, 0.281],
    [1.09, 0.273],
    [1.09, 0.056],
    [0.974, 0.051],
  ];
  const fin = new T.ExtrudeGeometry(new T.Shape(outline.map(([z, r]) => new T.Vector2(z, r))), {
    depth: 0.007,
    bevelSegments: 2,
    bevelSize: 0.002,
    bevelThickness: 0.002,
  });
  fin.translate(0, 0, -0.0035);
  fin.rotateY(-Math.PI / 2);
  for (let j = 0; j < 4; j++) {
    const a = ((j + 0.5) * Math.PI) / 2,
      co = Math.cos(a),
      sn = Math.sin(a);
    const at = (r, z, d = 0) => [co * d - sn * r, sn * d + co * r, z];
    b.add(fin, 0x74765d, new T.Matrix4().makeRotationZ(a));
    b.rod(steel, 0.003, at(0.153, 0.62), at(0.281, 0.952));
    b.rod(0x4b4e40, 0.006, at(0.131, 0.607), at(0.062, 1.066));
    for (let k = 0; k < 6; k++) {
      const z = 0.65 + k * 0.076;
      b.rod(steel, 0.005, at(0.154 - 0.011 * k, z, -0.008), at(0.154 - 0.011 * k, z, 0.008));
    }
  }
  b.finish(group, { roughness: 0.55, metalness: 0.33 });
  return group;
}
// Local origins follow the modelled wing fairings. Keep the view and
// release reference on the lowest starboard prop through the whole shot.
const mounts = {
  A4: { x: 1.832, y: 1.137, z: -0.43, top: 1.341 },
  A7: { x: 2.435, y: 1.577, z: 0.406, top: 1.974 },
  F18: { x: 2.469, y: 1.4, z: 1.485, top: 1.64 },
};
function miniatureCarrier(isTriple, h, prop) {
  const root = new T.Group(),
    b = new Metalwork();
  const ivory = isTriple ? 0xb5b8b3 : 0xdadcd9,
    iron = 0x596268,
    dark = 0x373d3c,
    steel = 0x9e9f94;
  const beam = (x, y, offset) => {
    b.rounded(iron, x, y + 0.058, offset, 0.059, 0.024, 0.364, 0.0046);
    b.rounded(dark, x, y + 0.047, offset, 0.046, 0.003, 0.339, 0.0011);
    for (const side of [-1, 1]) {
      b.plaque(side, x + side * 0.0296, y + 0.058, offset, 0.077, 0.014, ['US NAVY', 'PRACTICE'], true);
      for (const z of [-0.162, -0.127, -0.056, 0.056, 0.127, 0.162])
        b.stud(side, x + side * 0.0295, y + 0.058, offset + z, 0.0037, steel, z * 7);
      for (const s of [-1, 1]) {
        const z = offset + s * 0.084;
        if (side === 1) b.rounded(ivory, x, y + 0.068, z, 0.076, 0.028, 0.038, 0.004);
        b.stud(side, x + side * 0.038, y + 0.064, z, 0.0054, steel, s);
        const top = [x + side * 0.02, y + 0.058, z],
          far = [x + side * 0.037, y + (s < 0 ? 0.037 : 0.024), z];
        const sole = [x + side * (s < 0 ? 0.027 : 0.015), y + (s < 0 ? 0.027 : 0.014), z];
        b.rod(iron, 0.0046, top, far, true);
        b.rod(steel, 0.0069, far, sole, true);
        b.rod(dark, 0.0082, sole, [sole[0] - side * 0.002, sole[1] - 0.002, z], true);
        b.rod(
          0xbabbb4,
          0.0031,
          [far[0] - side * 0.0025, far[1] + 0.003, z],
          [far[0] + side * 0.004, far[1] - 0.003, z],
          true,
        );
      }
    }
  };
  beam(0, 0, 0);
  if (isTriple) {
    b.rounded(ivory, 0, 0.181, 0, 0.095, 0.228, 0.526, 0.021);
    for (const s of [-1, 1]) {
      b.rod(ivory, 0.044, [0, 0.219, s * 0.243], [0, 0.136, s * 0.29], true);
      b.rod(iron, 0.041, [0, 0.136, s * 0.29], [0, 0.134, s * 0.291], true);
      b.rod(steel, 0.035, [0, 0.134, s * 0.291], [0, 0.131, s * 0.293], true);
      b.rod(dark, 0.018, [0, 0.131, s * 0.293], [0, 0.13, s * 0.294], true);
      b.plaque(s, s * 0.0477, 0.119, 0.022, 0.155, 0.049, ['US NAVY', 'AIRCRAFT EQUIPMENT', 'PRACTICE'], false);
      for (const z of [-0.185, -0.124, 0.156, 0.208]) b.stud(s, s * 0.0475, 0.116, z, 0.008, steel, 5 * z);
      const round = prop.clone();
      round.position.set(s * 0.111, 0.123, -0.014);
      root.add(round);
      beam(s * 0.111, 0.123, -0.014);
      b.rounded(ivory, s * 0.076, 0.22, -0.014, 0.133, 0.052, 0.392, 0.009);
      b.rounded(iron, s * 0.051, 0.235, 0.04, 0.012, 0.07, 0.256, 0.003);
      b.plaque(s, s * 0.14265, 0.221, -0.017, 0.143, 0.033, ['US NAVY', 'SERVICING DATA'], false);
      for (const z of [-0.18, -0.134, -0.105, 0.073, 0.125, 0.157])
        b.stud(s, s * 0.1425, 0.22, z, 0.0062, steel, 4 * z);
    }
  }
  const bottom = isTriple ? 0.26 : 0.069;
  b.rounded(ivory, 0, (h + bottom) / 2, 0, 0.088, h - bottom, 0.5, 0.012);
  for (const side of [-1, 1]) {
    const x = 0.044 * side;
    b.plaque(side, x, h - 0.079, -0.091, 0.146, 0.042, ['US NAVY', 'AIRCRAFT EQUIPMENT', 'INSPECTION'], false);
    b.rounded(iron, x, h - 0.079, 0.109, 0.0021, 0.049, 0.096, 0.0009);
    b.rounded(ivory, x + 0.00065 * side, h - 0.079, 0.109, 0.0022, 0.047, 0.094, 0.001);
    for (const z of [0.07, 0.148]) {
      for (const y of [h - 0.096, h - 0.063]) b.stud(side, x + 0.0018 * side, y, z, 0.00285, iron, y * z * 53);
    }
    for (let i = 0; i < 6; i++) {
      b.box(dark, x + 0.0018 * side, h - 0.081, 0.083 + i * 0.01, 0.001, 0.021, 0.0038, 0.17);
      b.box(steel, x + 0.0021 * side, h - 0.081, 0.084 + i * 0.01, 0.0015, 0.021, 0.002, 0.17);
    }
    b.box(0x646c68, x, h - 0.042, 0, 0.0008, 0.001, 0.472);
    for (const z of [-0.221, -0.183, -0.027, 0.028, 0.174, 0.211]) {
      b.stud(side, x, h - 0.081, z, 0.0074, steel, z);
    }
    for (const z of [-0.225, -0.135, -0.045, 0.045, 0.135, 0.225]) {
      b.stud(side, x, h - 0.049, z, 0.003, steel, 2 * z);
    }
  }
  b.rounded(iron, 0, h - 0.021, 0, 0.095, 0.027, 0.61, 0.008);
  for (const s of [-1, 1]) {
    b.rod(ivory, 0.021, [0, bottom + 0.019, s * 0.246], [0, h - 0.022, s * 0.313], true);
    b.rod(iron, 0.019, [0, bottom + 0.018, s * 0.246], [0, bottom + 0.023, s * 0.249], true);
    b.stud(s, 0.0475, h - 0.021, -0.262, 0.0062, steel, 0.87);
    b.stud(s, 0.0475, h - 0.021, 0.262, 0.0062, steel, 0.47);
  }
  b.finish(root);
  return root;
}
function hanger(top) {
  const group = new T.Group(),
    b = new Metalwork(),
    gray = 0x939b9c,
    shade = 0x475052;
  const points = [
    [-0.62, 0.205],
    [-0.49, top],
    [0.48, top],
    [0.63, 0.205],
    [0.47, 0.182],
    [-0.46, 0.182],
  ];
  const support = new T.ExtrudeGeometry(new T.Shape(points.map(([z, y]) => new T.Vector2(z, y))), {
    depth: 0.116,
    bevelSize: 0.009,
    bevelThickness: 0.009,
    bevelSegments: 2,
  });
  support.translate(0, 0, -0.058);
  support.rotateY(-Math.PI / 2);
  b.add(support, gray, new T.Matrix4());
  b.rounded(shade, 0, 0.18, 0, 0.163, 0.043, 1.07, 0.008);
  for (const s of [1, -1]) {
    b.plaque(s, 0.0815 * s, 0.18, -0.02, 0.174, 0.027, ['US NAVY', 'GROUND HANDLING'], true);
    b.rounded(0x767d7a, s * 0.081, 0.18, 0.376, 0.003, 0.029, 0.139, 0.001);
    for (let i = 0; i < 11; i++) b.box(0x2c3030, s * 0.0826, 0.18, 0.322 + 0.011 * i, 0.001, 0.016, 0.0035, 0.39);
    for (const z of [-0.502, -0.431, -0.379, -0.224, -0.173, 0.133, 0.176, 0.293, 0.46, 0.497]) {
      b.stud(s, 0.0815 * s, 0.181, z, 0.0054, 0x848887, z * 5);
    }
    for (const z of [-0.558, -0.428, -0.22, -0.123, 0.067, 0.158, 0.381, 0.509]) {
      b.stud(s, 0.058 * s, 0.212, z, 0.0044, 0x969894, z * 7);
    }
  }
  for (const z of [-0.31, 0.24]) {
    b.rounded(0x343e43, 0, 0.156, z, 0.123, 0.035, 0.116, 0.008);
    for (const s of [1, -1]) {
      b.rod(0x565a58, 0.016, [s * 0.064, 0.2, z], [s * 0.102, 0.119, z], true);
      b.rod(0x979995, 0.019, [s * 0.084, 0.158, z], [s * 0.089, 0.147, z], true);
      b.rod(0x4c504d, 0.009, [s * 0.099, 0.155, z], [s * 0.102, 0.155, z], true);
      b.rod(0xb9b8aa, 0.021, [s * 0.099, 0.119, z], [s * 0.09, 0.106, z], true);
      b.rod(0x3d4140, 0.022, [s * 0.09, 0.106, z], [s * 0.087, 0.102, z], true);
      b.stud(s, s * 0.0815, 0.179, z, 0.0112, 0xd1d4d1, 0.27);
    }
  }
  b.finish(group);
  return group;
}
export function practicePair(scene) {
  const mountsGroup = new T.Group(),
    bomb = new T.Group(),
    other = new T.Group(),
    racks = new Map(),
    models = new Map();
  mountsGroup.name = 'Practice racks';
  scene.add(bomb, other, mountsGroup);
  let active;
  function update(jet, mode, drop, elapsed, impact) {
    const type = jet.name.split(' ')[0];
    const visible = !!mounts[type] && mode !== 'flag' && mode !== 'trap' && mode !== 'scram';
    other.visible = visible;
    bomb.visible = visible && impact < 0;
    if (active) active.visible = false;
    if (!visible) return;
    const { x, y, z, top } = mounts[type];
    if (!racks.has(type)) {
      const g = new T.Group(),
        small = type !== 'F18';
      if (!models.has(type)) models.set(type, trainingRound(type));
      const body = models.get(type);
      const a = small ? miniatureCarrier(type === 'A7', top - y, body) : hanger(top - y);
      g.add(a, a.clone());
      g.children.forEach((part, i) => part.position.set(i === 0 ? x : -x, y, z));
      mountsGroup.add(g);
      racks.set(type, { g, right: body.clone(), left: body.clone() });
    }
    const fit = racks.get(type);
    if (active !== fit.g) {
      bomb.clear().add(fit.right);
      other.clear().add(fit.left);
      active = fit.g;
    }
    active.visible = true;
    jet.getWorldPosition(active.position);
    jet.getWorldQuaternion(active.quaternion);
    other.position.set(-x, y, z).applyQuaternion(active.quaternion).add(active.position);
    other.quaternion.copy(active.quaternion);
    if (!drop) {
      bomb.position.set(x, y, z).applyQuaternion(active.quaternion).add(active.position);
      bomb.quaternion.copy(active.quaternion);
    } else if (impact < 0) {
      const d = elapsed - drop.t;
      bomb.position.copy(drop.p).addScaledVector(drop.velocity, d);
      bomb.position.y -= 4.905 * d * d;
      bomb.rotation.set(
        Math.atan2(drop.velocity.y - 9.81 * d, Math.hypot(drop.velocity.x, drop.velocity.z)),
        Math.atan2(-drop.velocity.x, -drop.velocity.z),
        0.105 * d,
        'YXZ',
      );
      bomb.quaternion.slerp(drop.rotation, Math.exp(-d * 7));
    }
  }
  return { bomb, other, mountsGroup, update };
}
