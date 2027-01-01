import { forecastle } from './forecastle.js';
import { shellFor, shellWaterRow } from './sections.js';
import * as T from 'three';
import { runningGear } from './screws.js';
import { Batch, V, rand, map, canvas, poly, plank, mesh, mix, clamp, rad } from './kit.js';
import { H, edge as limitAt, limits, lifts, lane, deckFore, lipFore, waistZ, waistX, cats } from './plan.js';
const steel = 0x8c969a,
  lip = 0xb8c1c1,
  grey = 0x717e87,
  dark = 0x414851,
  shadow = 0x1f272c,
  black = 0x10171d,
  white = 0xd9dcd5,
  ochre = 0xd6a54c;
function surface(year) {
  const early = year === 1963,
    late = year === 2012;
  const wear = early ? 0.58 : late ? 1 : 0.77;
  const c = canvas(8192, 768),
    rng = rand(6580 + year),
    W = c.canvas.width;
  const grad = c.createLinearGradient(0, 0, 0, 768);
  [
    [0, '#485054'],
    [0.18, early ? '#8b9397' : late ? '#7a8185' : '#858b8e'],
    [0.35, early ? '#a9afb0' : late ? '#90999c' : '#a2a7a9'],
    [0.51, early ? '#959ca0' : late ? '#7c8587' : '#919ba2'],
    [0.595, '#737c80'],
    [0.596, '#282e32'],
    [0.69, '#1e2528'],
    [0.691, '#77392d'],
    [1, '#592923'],
  ].forEach(([y, color]) => grad.addColorStop(y, color));
  c.fillStyle = grad;
  c.fillRect(0, 0, W, 768);
  for (let y = 0; y < 768; y += 54) {
    for (let x = -rng() * 325; x < W; x += 325) {
      c.fillStyle = rng() > 0.45 ? '#f4e5da0b' : '#25190809';
      c.fillRect(x, y, 325, 54);
      c.strokeStyle = '#14242e38';
      c.lineWidth = 1;
      c.strokeRect(x, y, 325, 54);
      c.fillStyle = '#f3ebd535';
      c.fillRect(x, y + 1, 325, 1);
    }
  }
  for (let i = 0; i < 16700 * wear; i++) {
    const x = rng() * W,
      y = rng() * 475,
      w = 0.5 + rng() ** 4 * 12,
      h = 11 + rng() ** 2 * 127;
    const g = c.createLinearGradient(0, y, 0, y + h);
    const col = i % 5 === 1 ? '#673418' : i % 3 === 0 ? '#ffffff' : '#182225';
    g.addColorStop(0, col + '16');
    g.addColorStop(1, col + '00');
    c.fillStyle = g;
    c.fillRect(x, y, w, h);
  }
  for (let i = 0; i < 130; i++) {
    const x = rng() * W,
      y = 140 + rng() * 210;
    c.fillStyle = '#303536';
    c.fillRect(x, y, 8, 5);
    c.fillStyle = '#dbe1e178';
    c.fillRect(x, y - 1, 8, 1);
    for (let j = 0; j < 20; j++) {
      c.fillStyle = '#70311512';
      c.fillRect(x + rng() * 8, y + 5, 1, 110 * rng());
    }
  }

  // Boot-topping spray, weld overlaps and paint repairs.
  for (let k = 0; k < 280 * wear; k++) {
    const x = rng() * W,
      y = 22 + rng() * 405;
    c.fillStyle = k % 2 ? '#737a8032' : '#9da39f30';
    c.fillRect(x, y, 9 + rng() * 52, 4 + rng() * 16);
  }
  for (let k = 0; k < 8300; k++) {
    const x = rng() * W,
      y = 456 + rng() * 49;
    c.fillStyle = rng() > 0.5 ? '#d2d2c428' : '#18222c1d';
    c.fillRect(x, y, 1 + rng() * 16, 1 + rng() * 2);
  }
  for (const side of [-1, 1]) {
    const holeX = W * (0.5 + (side * 157.12) / 344);
    for (let j = 0; j < 47; j++) {
      const x = holeX + Math.sin(j * 1.17) * 34,
        y = 160 + rng() * 39;
      const g = c.createLinearGradient(0, y, 0, y + 158);
      g.addColorStop(0, '#3f271923');
      g.addColorStop(1, '#633b2300');
      c.fillStyle = g;
      c.fillRect(x, y, 1 + rng() * 7, 173);
    }
    // Outboard discharges, with white edge and a short rust run below each.
    for (let z = -133; z < 143; z += 16 + rng() * 18) {
      const x = W * (0.5 + (side * z) / 344),
        y = 289 + rng() * 89;
      for (const off of [-7, 7]) {
        c.fillStyle = '#afb3aa';
        c.beginPath();
        c.arc(x + off, y, 5.4, 0, Math.PI * 2);
        c.fill();
        c.fillStyle = '#273138';
        c.beginPath();
        c.arc(x + off, y + 0.6, 4.2, 0, Math.PI * 2);
        c.fill();
        const stain = c.createLinearGradient(0, y + 5, 0, y + 64);
        stain.addColorStop(0, '#6b381b7d');
        stain.addColorStop(1, '#643d2400');
        c.fillStyle = stain;
        c.fillRect(x + off - 2.4, y + 5, 4.8, 72);
      }
    }
  }
  return map(c);
}
export function shellPanels(root, frames, mat) {
  // The hull stations are stored at float32 precision. Compare to the
  // station values themselves so the plating stops at the lip of each door.
  const sill = Math.fround(6.4),
    lintel = Math.fround(14.8);
  for (const s of [-1, 1]) {
    const pts = [],
      uv = [],
      plating = [],
      idx = [],
      l = frames[0].length;
    frames.forEach((row, k) => {
      const z = row[shellWaterRow][2];
      // Distance around the turn of the bilge. A height-only paint map
      // stretches the last row of pixels over the whole flat of the keel.
      const arc = new Float64Array(row.length);
      for (let i = shellWaterRow - 1; i >= 0; i--) {
        const [x, y, a] = row[i],
          [w, h, b] = row[i + 1];
        arc[i] = arc[i + 1] + Math.hypot(x - w, y - h, a - b);
      }
      row.forEach(([w, Y, Z], j) => {
        plating.push(Z, -arc[j]);
        const x = s * w,
          y = Y;
        pts.push([x, Y, Z]);
        uv.push(0.5 - (s * Z) / 344, (Y + 11.4) / 30);
        if (k && j) {
          const i = k * l + j;
          // Hangar doors interrupt the freeboard.
          if (y <= 8 || y > lintel || !lifts.some(([a, center]) => s === a && Math.abs(z - center - 0.5) < 9.5)) {
            idx.push(i - l - 1, i - l, i, i - l - 1, i, i - 1);
          }
        }
      });
    });
    if (s < 0) idx.reverse();
    let g = poly(pts, idx);
    g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
    g.setAttribute('strake', new T.Float32BufferAttribute(plating, 2));
    const shell = mesh(g, mat);
    shell.name = s > 0 ? 'Starboard shell' : 'Port shell';
    root.userData.shellPaint = mat;
    shell.castShadow = shell.receiveShadow = true;
    root.add(shell);
    const end = pts.slice(-l),
      aft = [],
      aftIndices = [];
    for (let i = 1; i < l; i++) {
      const [x, y, z] = end[i],
        [x0, y0, z0] = end[i - 1];
      const inset = y > sill && y <= lintel ? 7.56 * s : 0;
      const n = aft.length;
      aft.push([x, y, z], [inset, y, z], [inset, y0, z0], [x0, y0, z0]);
      aftIndices.push(n, n + 1, n + 2, n, n + 2, n + 3);
    }
    if (s < 0) aftIndices.reverse();
    const panel = poly(aft, aftIndices);
    panel.setAttribute(
      'uv',
      new T.Float32BufferAttribute(
        aft.flatMap(([x, y]) => [0.654 + x / 344, (y + 11.4) / 30]),
        2,
      ),
    );
    panel.setAttribute(
      'strake',
      new T.Float32BufferAttribute(
        aft.flatMap(([x, y]) => [x, y]),
        2,
      ),
    );
    const stern = mesh(panel, mat);
    stern.name = 'Transom';
    stern.castShadow = stern.receiveShadow = true;
    root.add(stern);
  }
}

function skin(root, b, year) {
  const frames = shellFor(year);
  const paint = surface(year);
  const mat = new T.MeshStandardMaterial({
    map: paint,
    bumpMap: paint,
    bumpScale: 0.012,
    roughness: 0.72,
    metalness: 0.16,
    side: T.DoubleSide,
  });
  shellPanels(root, frames, mat);
  root.userData.runningGear = runningGear(year, frames);
  root.add(root.userData.runningGear.group);
  forecastle(root, b, year, frames);
}

const ring = new T.TorusGeometry(1, 0.145, 7, 36);
const solid = new T.Matrix4();
const two = [-1, 1];

function plate(b, col, ...pts) {
  b.add(poly(pts, pts.length === 3 ? [0, 1, 2] : [0, 1, 2, 0, 2, 3]), col, solid);
}
function label(root, str, x, y, z, w, h, angle = 0, bg = '#465159', ink = '#efeeda') {
  const c = canvas(1024, 128);
  c.fillStyle = bg;
  c.fillRect(0, 0, 1024, 128);
  c.font = 'bold 95px sans-serif';
  c.fillStyle = ink;
  c.textAlign = 'center';
  c.fillText(str, 512, 100, 981);
  const m = mesh(new T.PlaneGeometry(w, h), new T.MeshStandardMaterial({ map: map(c), roughness: 0.72 }), x, y, z);
  m.rotation.y = angle;
  m.receiveShadow = true;
  root.add(m);
}

function rail(b, a, d, tall = 0.96) {
  const n = Math.ceil(new V(...a).distanceTo(new V(...d)) / 1.85);
  for (let i = 0; i <= n; i++) {
    const x = mix(a[0], d[0], i / n),
      y = mix(a[1], d[1], i / n),
      z = mix(a[2], d[2], i / n);
    b.rod(lip, 0.033, [x, y, z], [x, y + tall, z]);
  }
  for (const y of [0.31, 0.61, 1])
    b.rod(steel, 0.024, [a[0], a[1] + tall * y, a[2]], [d[0], d[1] + tall * y, d[2]]);
}
function galleries(b, early, outline) {
  const edge = (z, s) => limitAt(z, s, outline);
  for (const s of [-1, 1]) {
    for (let z = -169; z < 161; z += 2.5) {
      let x = edge(z, s);
      if (lifts.some(([sign, mid]) => sign === s && Math.abs(z - mid) < 13.65)) continue;
      let w = Math.abs(x),
        dir = Math.atan2(edge(z + 1, s) - edge(z - 1, s), 2);
      if (Math.abs(dir) > 0.72) dir = 0;
      let depth = 2.55 / Math.cos(dir);
      const inner = Math.min(
        w - 1.3,
        Math.min(19.67, 20.02 - Math.max(-z - 74, 0) ** 2 * 0.00198 - Math.max(z - 116, 0) ** 2 * 0.0023),
      );
      const h = clamp((w - inner) * 0.7, 1.8, 5.75);
      b.box(grey, (s * (w + inner - 1.35)) / 2, 17.2, z, w - inner + 1.35, 2, depth);
      if (w > inner + 1.7 && z > -143) {
        b.add(
          poly(
            [
              [inner * s, 16.45 - h, z - 1.32],
              [(w - 1.45) * s, 16.25, z - 1.32],
              [(w - 1.45) * s, 16.25, z + 1.32],
              [inner * s, 16.45 - h, z + 1.32],
            ],
            [0, 1, 2, 0, 2, 3],
          ),
          steel,
          new T.Matrix4(),
        );
        plate(b, grey, [inner * s, 16.32 - h, z], [(w - 0.33) * s, 16.23, z], [inner * s, 16.23, z]);
        b.rod(grey, 0.095, [inner * s, 16.32 - h, z], [(w - 0.33) * s, 16.23, z]);
      }
      const point = (off, y, dz) => [x + s * off + Math.sin(dir) * dz, y, z + Math.cos(dir) * dz];
      const strip = (c, o, y, a, h) => b.box(c, ...point(o, y, 0), a, h, depth, 0, dir);
      strip(grey, 0.46, 18.08, 1.6, 0.21);
      strip(lip, 1.24, 18.29, 0.09, 0.45);
      strip(shadow, 0.055, 18.67, 0.09, 0.65);
      strip(steel, 1.25, 18.78, 0.05, 0.047);
      strip(lip, 1.25, 19.08, 0.055, 0.055);
      b.rod(lip, 0.042, point(1.25, 18.19, 0), point(1.25, 19.09, 0));
      b.rod(steel, 0.084, point(-0.06, 16.21, 0), point(1.15, 18, 0));
      if ((z + 154) % 10 === 0) {
        b.box(shadow, ...point(0.14, 17.25, 0), 0.32, 0.76, 2.21, 0, dir);
        for (let q = -1; q <= 1; q += 0.22) b.box(grey, ...point(0.314, 17.25, q), 0.15, 0.71, 0.048, 0, dir);
      } else {
        b.box(z % 4 === 0 ? dark : steel, ...point(0.34, 18.63, -0.45), 0.5, 1, 0.88, 0, dir);
        b.box(dark, ...point(0.61, 18.72, -0.45), 0.055, 0.48, 0.62, 0, dir);
      }
      if (!early && (z + 154) % 7.5 === 0 && z > -115 && z < 130) {
        for (let k = 0; k < 3; k++) {
          const p = point(1.12, 17.69, -0.91 + k * 0.89);
          raft(b, ...p, false);
        }
      }
    }
    for (let z of s > 0
      ? [-128, -107, -76, -48, -6, 36, 63, 112, 135]
      : [-128, -104, -76, -36, 9, 44, 80, 119, 135]) {
      const x = edge(z, s);
      b.box(grey, x + s, 18.48, z, 0.9, 0.89, 1.15);
      b.rod(shadow, 0.09, [x + s, 18.88, z], [x + s * 3, 19.16, z + 1]);
      for (let k = 0; k < 3; k++)
        b.rod(
          k === 2 ? lip : grey,
          0.085 - k * 0.02,
          [x + s * (3 + k * 3.5), 19.16 + k * 0.12, z + 1 + k * 1.4],
          [x + s * (6.5 + k * 3.5), 19.28 + k * 0.12, z + 2.4 + k * 1.4],
        );
    }
  }
  // Transverse catwalk along the leading edge of the angled deck.
  const out = edge(waistZ, -1),
    inner = waistX - 0.1,
    center = (out + inner) / 2;
  b.box(steel, center, 17.22, waistZ, inner - out, 2.11, 0.47);
  b.box(grey, center, 18.09, waistZ - 0.45, inner - out + 0.1, 0.21, 1.59);
  b.box(lip, center, 18.31, waistZ - 1.24, inner - out + 0.1, 0.37, 0.07);
  rail(b, [out, 18.19, waistZ - 1.24], [inner, 18.19, waistZ - 1.24], 0.89);
  for (let x = out + 0.52; x < inner - 0.1; x += 1.44) {
    b.rod(grey, 0.072, [x, 16.24, waistZ - 0.2], [x, 18.08, waistZ - 1.21]);
    b.box(shadow, x, 17.28, waistZ - 0.27, 1.01, 0.49, 0.07);
    for (const dy of [-0.17, 0, 0.17]) b.box(steel, x, 17.28 + dy, waistZ - 0.33, 1.04, 0.051, 0.074);
  }
  for (let z of [deckFore, 162]) {
    const start = edge(z, -1),
      stop = edge(z, 1),
      mid = (start + stop) / 2;
    b.box(grey, mid, 18.41, z, stop - start, 0.27, 1.65);
    for (let x = start + 0.5; x < stop; x += 1.2) b.box(dark, x, 18.79, z, 0.09, 0.49, 1.7);
    b.box(steel, mid, 18.68, z, stop - start, 0.1, 1.72);
  }
}
function doors(b, root) {
  for (const [s, z, ext] of lifts) {
    const x = s * ext,
      inner = s * 20.6;
    elevatorMachinery(b, s, z, ext);
    b.box(0x323b3f, inner / 2, 7.86, z, 20.9, 0.27, 20.9);
    b.box(0x222a30, inner / 2, 14.75, z, 20.9, 0.22, 21);
    b.box(0x151c22, 0, 11.2, z, 0.25, 7, 22);
    for (let v of [-1, 1]) {
      b.box(dark, inner / 2, 11.4, z + v * 9.85, 21, 7, 0.3);
      b.box(steel, s * 20.7, 11.5, z + v * 9.72, 0.87, 7.4, 1.22);
      b.box(grey, s * 21.14, 11.6, z + v * 9.83, 0.21, 7, 0.41);
      b.box(steel, (x + inner) / 2, 8, z + v * 10.3, Math.abs(x - inner) + 2, 0.4, 1.7);
      b.rod(grey, 0.32, [inner, 5, z + v * 10.3], [x, 8, z + v * 10.3]);
      b.box(steel, x, 13.22, z + v * 10.86, 0.79, 10.8, 0.82);
      for (let i = 0; i < 6; i++)
        b.rod(
          i % 2 ? dark : grey,
          0.055,
          [x - s * (0.64 + i * 0.22), 8, z + v * 10.63],
          [x - s * (0.64 + i * 0.22), 18.3, z + v * 10.63],
        );
      b.rod(steel, 0.24, [x, 8.05, z + v * 10.92], [inner, 14.7, z + v * 11.01]);
    }
    for (let a = -7; a <= 7; a += 2) {
      b.box(dark, (inner + x) / 2, 18, z + a, Math.abs(x - inner), 1, 0.17);
      b.rod(grey, 0.126, [inner, 16.89, z + a], [x, 18.39, z + a]);
      for (let d = 4; d <= 15; d += 5) b.box(white, d * s, 14.49, z + a, 0.21, 0.14, 1.24);
    }
    b.box(dark, x, 18.94, z, 0.22, 1.27, 21.7);
    b.box(lip, x, 19.43, z, 0.27, 0.08, 21.7);
    for (let a = -10; a < 11; a += 0.8) b.rod(steel, 0.034, [x, 19.4, z + a], [x + s * 1.78, 19.16, z + a]);
    for (let r = 0; r < 1.8; r += 0.28)
      b.rod(grey, 0.028, [x + s * r, 19.4 - 0.135 * r, z - 10], [x + s * r, 19.4 - 0.135 * r, z + 10.95]);
  }
}
function sponson(b, s, z, type) {
  const x = limitAt(z, s),
    X = x + s * 3,
    y = 14.64;
  const contour = [
    [x - s * 5, z - 9],
    [x + s * 3, z - 6],
    [x + s * 5.7, z - 3],
    [x + s * 5.7, z + 3],
    [x + s * 3, z + 6],
    [x - s * 5, z + 9],
  ];
  b.add(plank(contour, y, 0.6), grey, new T.Matrix4());
  for (let j = 0; j < 5; j++)
    rail(b, [contour[j][0], y, contour[j][1]], [contour[j + 1][0], y, contour[j + 1][1]]);
  const foot = s * (z > 120 || z < -100 ? 16.17 : 19.67);
  const shoulder = x - s * 1.6;
  for (const a of two) {
    const p = z + a * 4.31;
    plate(b, steel, [foot, 9.47, p], [shoulder, 11.69, p], [X, 14.09, p], [foot, 14.09, p]);
    b.rod(lip, 0.071, [x + s * 1.65, y + 0.41, p], [x + s * 1.65, y + 0.41, z + a * 0.76]);
    b.box(steel, x + s * 1.65, y + 0.25, p, 0.43, 0.49, 0.68);
  }
  plate(
    b,
    steel,
    [foot, 9.47, z - 4.33],
    [foot, 9.47, z + 4.33],
    [shoulder, 11.69, z + 4.33],
    [shoulder, 11.69, z - 4.33],
  );
  plate(
    b,
    grey,
    [shoulder, 11.69, z - 4.33],
    [shoulder, 11.69, z + 4.33],
    [X, 14.09, z + 4.33],
    [X, 14.09, z - 4.33],
  );
  for (let d = -4; d <= 4; d += 2) {
    b.rod(steel, 0.12, [foot, 9.47, z + d], [shoulder, 11.69, z + d]);
    b.rod(steel, 0.12, [shoulder, 11.69, z + d], [X, 14.09, z + d]);
  }
  b.cyl(grey, X, y + 0.38, z, 1.45, 0.8);
  b.cyl(dark, X, y + 0.88, z, 1.1, 0.22);
  if (type === 'CIWS') {
    closeInMount(b, X, y, z, (s * Math.PI) / 2);
  } else if (type === 'RAM') {
    b.box(grey, X, y + 1.54, z, 1.54, 1.26, 2.11);
    b.box(steel, X, y + 2.715, z, 2.74, 1.45, 1.86, 0, 0, s * 0.108);
    for (const d of two) {
      b.box(lip, X + s * 1.361 * d, y + 2.715 + 0.145 * d, z, 0.073, 1.53, 1.93, 0, 0, s * 0.108);
      b.box(shadow, X + s * 1.404 * d, y + 2.72 + 0.142 * d, z, 0.02, 1.38, 1.76, 0, 0, s * 0.108);
    }
    for (let k = 0; k < 3; k++)
      for (let j = 0; j < 7; j++) {
        const q = z + (j - 3) * 0.235,
          h = y + 2.864 + (k - 1) * 0.402;
        b.box(steel, X + s * 1.426, h, q, 0.04, 0.368, 0.219, 0, 0, s * 0.108);
        b.box(0x606460, X + s * 1.452, h, q, 0.03, 0.286, 0.185, 0, 0, s * 0.108);
      }
    b.box(lip, X, y + 3.479, z, 2.804, 0.087, 1.965, 0, 0, s * 0.108);
    for (const d of two) {
      b.cyl(steel, X, y + 2.252, z + d * 0.949, 0.478, 0.184, Math.PI / 2);
      b.cyl(dark, X, y + 2.252, z + d * 1.05, 0.264, 0.065, Math.PI / 2);
    }
  } else {
    b.box(grey, X, y + 1.57, z, 1.2, 1.76, 2.2);
    for (let i = -1.5; i < 2; i++)
      for (let j of [2.17, 2.82]) {
        b.box(steel, X, y + j, z + 0.68 * i, 3.6, 0.64, 0.65, 0, 0, s * 0.24);
        b.box(shadow, X + s * 1.77, y + j + 0.432, z + 0.68 * i, 0.079, 0.5, 0.54, 0, 0, s * 0.24);
      }
  }
}
export function hull(year) {
  const early = year === 1963,
    outline = limits(year);
  const root = new T.Group(),
    b = new Batch();
  skin(root, b, year);
  b.add(plank(outline.slice(0, -1), H - 0.04, 1.38), steel, new T.Matrix4());
  galleries(b, early, outline);
  doors(b, root);
  if (!early) {
    sponson(b, 1, -96, 'Sea Sparrow');
    sponson(b, -1, -37, year === 1986 ? 'CIWS' : 'RAM');
    sponson(b, -1, 128, 'Sea Sparrow');
    sponson(b, 1, 127, year === 1986 ? 'Sea Sparrow' : 'RAM');
  }
  // Blade-like bridles continued to project forward long after the last use.
  const spurs = [
    [6.1, deckFore],
    [-6.3, deckFore],
  ];
  if (early) spurs.push([cats[3][2], waistZ]);
  for (const [x, z] of spurs) {
    // Use the transom platform and forward catcher lip as the overall
    // datum. Keep the waterline length fixed instead of stretching the hull.
    const tip = z === deckFore ? lipFore : z - 9.29;
    const l = z - tip - 1.29;
    const railAt = (t) => [x + 1.82 * Math.cos(t), H - 0.21, z - l - 1.258 * Math.sin(t)];
    for (let j = 0; j < 32; j++) b.rod(steel, 0.032, railAt((j * Math.PI) / 32), railAt(((j + 1) * Math.PI) / 32));
    for (const s of two) {
      b.rod(steel, 0.032, [x + s * 1.82, H - 0.21, z - l], [x + s * 1.84, H - 0.21, z]);
      for (let j = 0; j < 9; j++) {
        const f = j / 8;
        b.rod(grey, 0.026, [x + s * 1.82, H - 0.21, z - l * f], [x + s * (1.45 - 0.3 * f), H - 0.208, z - l * f]);
        for (let k = 1; k < 5; k++) {
          const y = H - 0.23 - (2.6 * (1 - f) * k) / 5;
          const p = z - l * f;
          if (j < 8) b.rod(steel, 0.017, [x + s * 1.01, y, p], [x + s * 1.01, y + (2.6 * k) / 40, p - l / 8]);
        }
      }
      for (let k = 0; k < 4; k++) {
        const a = ((k + 0.5) * Math.PI) / 8;
        b.rod(
          steel,
          0.024,
          [x + s * 0.98 * Math.cos(a), H - 0.21, z - l],
          [x + s * 1.82 * Math.cos(a), H - 0.21, z - l - 1.258 * Math.sin(a)],
        );
      }
    }
    b.add(
      plank(
        [
          [x - 1.45, z],
          [x + 1.45, z],
          [x + 1.15, z - l],
          [x - 1.15, z - l],
        ],
        H - 0.02,
        0.31,
      ),
      grey,
      solid,
    );
    for (const a of [-0.98, 0.98]) {
      b.rod(steel, 0.142, [x + a, 16.46, z + 0.05], [x + a, 19.28, z - l + 0.04]);
      b.box(lip, x + a, H - 0.01, z - l * 0.5, 0.145, 0.16, l);
      for (let j = 0; j < 8; j++) {
        const f = j / 8;
        b.box(grey, x + a, 17.92 + f * 1.33, z - l * f, 0.16, 2.79 * (1 - f), 0.093);
      }
      plate(b, steel, [x + a, 16.49, z], [x + a, 19.3, z - l], [x + a, 19.3, z]);
    }
    b.box(dark, x, H + 0.005, z - l * 0.5, 0.41, 0.03, l);
    for (const s of two) {
      b.box(year === 1986 ? white : lip, x + s * 0.58, H + 0.002, z - l * 0.5, 0.629, 0.026, l);
      b.box(steel, x + s * 0.297, H + 0.017, z - l * 0.5, 0.036, 0.018, l);
      for (let k = 0; k < 19; k++) {
        b.cyl(grey, x + s * 0.84, H + 0.016, z - (l * (0.5 + k)) / 19, 0.023, 0.008);
        b.box(shadow, x + s * 0.58, H + 0.016, z - (l * k) / 19, 0.58, 0.002, 0.006);
      }
    }
    b.box(steel, x, H + 0.016, z - l * 0.5, 0.079, 0.03, l);
    for (const k of two) b.box(steel, x + k * 0.42, H + 0.015, z - l * 0.5, 0.14, 0.04, l);
    for (let n = 0; n < 12; n++) b.box(dark, x, 19.37, z - (l * (n + 0.5)) / 12, 2.31, 0.19, 0.103);
    b.ball(grey, x, 17.13, z - 0.21, 1.03, 0.97, 0.73);
  }
  fantail(root, b, early);
  b.finish(root);
  return root;
}

function aftLadder(b, x, base, tall, z, lean = 0) {
  for (const s of two) {
    const a = x + 0.302 * s;
    b.rod(lip, 0.037, [a, base, z], [a, base + tall, z - lean]);
    for (let i = 0.15; i < tall; i += 1.15)
      b.box(steel, a, base + i, z - (lean * i) / tall - 0.114, 0.063, 0.062, 0.27);
  }
  for (let i = 0.149; i < tall; i += 0.307) b.box(lip, x, base + i, z - (lean * i) / tall, 0.61, 0.052, 0.054);
}
function reel(b, x, y, z, r) {
  b.cyl(steel, x, y, z, r, 0.55, Math.PI / 2);
  for (let i = 0; i < 7; i++) b.cyl(0x746252, x, y, z + i * 0.067 - 0.2, r + 0.046, 0.052, Math.PI / 2);
  for (const s of two) {
    b.cyl(grey, x, y, z + s * 0.27, r + 0.073, 0.059, Math.PI / 2);
    b.cyl(shadow, x, y, z + s * 0.33, r * 0.3, 0.12, Math.PI / 2);
    b.rod(steel, 0.072, [x + s * r * 0.66, y - r - 0.28, z + 0.35], [x, y, z + 0.34]);
  }
}
function raft(b, x, y, z, axisZ) {
  const q = (off) => (axisZ ? [x, y, z + off] : [x + off, y, z]);
  const band = (c, d, a, r) => b.rod(c, r, q(d - a / 2), q(d + a / 2), false);
  band(0xc4c9c6, 0, 1.82, 0.352);
  for (const s of two) {
    band(grey, s * 0.554, 0.079, 0.367);
    band(lip, s * 0.79, 0.059, 0.363);
    band(steel, s * 0.925, 0.065, 0.287);
    band(0xaeb6b6, s * 0.968, 0.071, 0.201);
    b.rod(
      dark,
      0.051,
      q(s * 0.55),
      q(s * 0.55).map((v, i) => (i === 1 ? v - 0.389 : v)),
    );
  }
}
// Exterior of the white close-in mount. The exposed cradle swivels
// about a low ring. Local +Z runs outboard on the side sponsons.
function closeInMount(b, x, y, z, azimuth = 0) {
  const local = new Batch(),
    greyBlue = 0x8c959a,
    whiteShell = 0xe7e4da;
  local.cyl(steel, 0, 0.33, 0, 1.28, 0.65);
  local.cyl(dark, 0, 0.72, 0, 1.06, 0.18);
  local.cyl(lip, 0, 0.84, 0, 1.23, 0.1);
  local.cyl(grey, 0, 0.95, 0, 1.05, 0.12);
  for (let i = 0; i < 24; i++) {
    const a = (i * Math.PI) / 12;
    local.cyl(shadow, Math.sin(a) * 1.151, 0.899, Math.cos(a) * 1.151, 0.031, 0.021);
  }
  local.box(greyBlue, 0, 1.47, 0, 1.48, 0.94, 1.83);
  local.box(grey, 0, 1.94, -0.41, 1.19, 1.58, 1.11);
  for (const s of two) {
    const X = 0.733 * s;
    local.box(steel, X, 1.83, 0.01, 0.28, 1.65, 1.58);
    local.box(lip, X, 1.96, 0.8, 0.29, 1.19, 0.09);
    local.cyl(grey, X * 1.13, 2.1, 0.25, 0.45, 0.28, 0, Math.PI / 2);
    local.cyl(dark, X * 1.326, 2.1, 0.25, 0.297, 0.072, 0, Math.PI / 2);
    local.cyl(lip, X * 1.36, 2.1, 0.25, 0.237, 0.08, 0, Math.PI / 2);
    local.box(shadow, X * 1.22, 1.32, 0.5, 0.057, 0.43, 0.49);
    for (let k = 0; k < 5; k++) local.box(steel, X * 1.25, 1.16 + 0.079 * k, 0.5, 0.042, 0.034, 0.485);
    local.rod(dark, 0.052, [X * 0.94, 2.36, 0.85], [X * 0.62, 2.73, 0.38]);
  }
  local.cyl(dark, 0, 2.62, -0.15, 0.806, 0.24);
  local.cyl(lip, 0, 2.786, -0.15, 0.88, 0.118);
  const r = 0.741;
  const dome = new T.LatheGeometry(
    [
      [0.67, 0],
      [0.71, 0.045],
      [r, 0.16],
      [r, 1.51],
      ...Array.from({ length: 17 }, (_, i) => [
        r * Math.cos((i * Math.PI) / 32),
        1.51 + r * Math.sin((i * Math.PI) / 32),
      ]),
    ].map(([u, v]) => new T.Vector2(u, v)),
    48,
  );
  local.part(dome, whiteShell, 0, 2.84, -0.15, 1, 1, 1);
  for (const h of [2.96, 3.81]) local.cyl(0xc8c9c2, 0, h, -0.15, 0.746, 0.014);
  const axis = (z, u = 0, v = 0) => [u, 2.065 + v + z * 0.092, z];
  for (const [a, d, r, c] of [
    [0.64, 1.29, 0.412, grey],
    [1.22, 1.58, 0.265, dark],
    [1.47, 1.56, 0.27, steel],
    [1.89, 1.99, 0.166, dark],
    [2.7, 2.79, 0.159, black],
  ]) {
    local.rod(c, r, axis(a), axis(d), true);
  }
  for (let i = 0; i < 6; i++) {
    const a = (Math.PI * i) / 3,
      u = 0.102 * Math.cos(a),
      v = 0.102 * Math.sin(a);
    local.rod(0x212328, 0.036, axis(1.5, u, v), axis(2.87, u, v), true);
  }
  local.flush();
  const frame = new T.Matrix4().makeRotationY(azimuth).setPosition(x, y, z);
  // White multiplier preserves per-part vertex colour across the transform.
  for (const part of local.chunks) b.add(part, 0xffffff, frame);
}
function fantail(root, b, early) {
  // The hangar level is open astern, with a recessed mooring deck under
  // the ramp. Full-depth side walls make the opening visible in silhouette.
  const stripe = early ? white : 0xe6ae3f;
  b.box(shadow, 0, 10.62, 154.57, 15.21, 8.48, 0.28);
  b.box(0x4b5658, 0, 6.361, 158.86, 15.35, 0.22, 8.69);
  b.box(grey, 0, 6.231, 162.98, 15.36, 0.31, 0.34);
  b.box(dark, 0, 14.82, 157.98, 15.6, 0.21, 8.1);
  for (const s of two) {
    b.box(grey, s * 7.61, 10.49, 157.79, 0.19, 8.52, 6.66);
    b.box(steel, s * 7.67, 10.53, 160.99, 0.46, 8.19, 0.49);
    plate(
      b,
      steel,
      [s * 7.51, 6.4, 160.13],
      [s * 7.51, 14.8, 161.63],
      [s * 7.51, 14.8, 154.41],
      [s * 7.51, 6.4, 154.41],
    );
    plate(b, steel, [s * 7.54, 14.87, 161.65], [s * 7.54, 13.87, 161.5], [s * 6.6, 14.87, 161.65]);
    b.box(grey, s * 5.64, 10.31, 158.92, 0.29, 7.73, 0.31);
    b.box(steel, s * 5.64, 10.84, 157.94, 3.7, 0.24, 5.3);
    rail(b, [s * 3.83, 10.96, 160.55], [s * 7.43, 10.96, 160.55]);
    rail(b, [s * 3.83, 10.96, 155.4], [s * 3.83, 10.96, 160.55]);
    b.rod(steel, 0.12, [s * 7.24, 8.98, 160.11], [s * 4.42, 10.85, 160.11]);
    b.box(0x768187, s * 4.89, 7.92, 155.15, 3.86, 2.88, 0.97);
    for (let j = 0; j < 5; j++) {
      b.box(0x56656d, s * (3.56 + j * 0.67), 7.88, 155.67, 0.6, 2.48, 0.17);
      b.box(lip, s * (3.56 + j * 0.67), 8.41, 155.78, 0.27, 0.103, 0.047);
    }
    aftLadder(b, s * 5.65, 6.47, 4.57, 159.33, 0.2);
    b.box(shadow, s * 6.45, 11.74, 159.26, 1.14, 1.53, 0.91);
    for (let k = 0; k < 7; k++) b.box(steel, s * 6.45, 11.19 + k * 0.17, 159.78, 1.04, 0.059, 0.12);
    b.box(grey, s * 4.48, 7.04, 159.22, 1.09, 1.18, 0.65);
    reel(b, s * 4.48, 7.46, 159.65, 0.54);
    for (const a of [1.56, 2.33, 6.64]) {
      b.cyl(shadow, a * s, 6.83, 161.75, 0.123, 0.79);
      b.cyl(steel, a * s, 7.23, 161.75, 0.211, 0.092);
      b.cyl(grey, a * s, 6.55, 161.75, 0.238, 0.16);
    }
    b.box(steel, s * 2.73, 8.21, 155.03, 0.17, 3.5, 0.61);
    b.box(black, s * 2.09, 7.64, 155.22, 0.94, 2.21, 0.37);
    b.box(grey, s * 2.1, 7.64, 155.5, 0.84, 2.08, 0.18);
    b.cyl(black, s * 2.1, 8.03, 155.63, 0.13, 0.15, Math.PI / 2);
    b.part(ring, 0xcd6137, s * 6.31, 7.92, 161.11, 0.396, 0.396, 0.426);
    for (const y of [7.5, 8.33]) b.box(white, s * 6.31, y, 161.12, 0.091, 0.095, 0.132);
    for (let k = 0; k < 4; k++) b.cyl(k % 2 ? 0x903827 : steel, s * (2.97 + k * 0.23), 8.66, 156.47, 0.08, 4.29);
    for (const h of [10.82, 11.05, 11.28]) {
      b.rod(grey, 0.07, [s * 7.63, h, 159 + h * 0.176 + 0.05], [s * 11.75, h, 159 + h * 0.176 + 0.05]);
      b.rod(grey, 0.07, [s * 11.75, h, 159 + h * 0.176 + 0.05], [s * 11.75, 8, 160.46]);
    }
    for (let k = 0; k < 3; k++) {
      const x = s * (8.52 + k * 1.44);
      b.box(grey, x, 16.71, 162, 1.14, 0.81, 0.38);
      b.box(shadow, x, 16.71, 162.21, 0.96, 0.63, 0.12);
      for (let j = -2; j <= 2; j++) b.box(steel, x, 16.71 + j * 0.128, 162.29, 0.97, 0.034, 0.062);
    }
    // Eccentric platforms on each side of the opening.
    const y = s < 0 ? 6.47 : 7.58;
    const ledge = [
      [s * 7.4, 158.87],
      [s * 13.27, 155.59],
      [s * 15.12, 157.53],
      [s * 15.12, 160.72],
      [s * 13.1, 162.11],
      [s * 7.45, 162.11],
    ];
    b.add(plank(ledge, y, 0.37), steel, solid);
    b.add(plank(ledge, y + 0.01, 0.025), dark, solid);
    for (let k = 1; k < 5; k++) {
      rail(b, [ledge[k][0], y, ledge[k][1]], [ledge[k + 1][0], y, ledge[k + 1][1]], 0.91);
      for (const h of [0.12, 0.28, 0.43, 0.58])
        b.rod(grey, 0.082, [ledge[k][0], y + h, ledge[k][1]], [ledge[k + 1][0], y + h, ledge[k + 1][1]]);
    }
    for (let j = 0; j < 3; j++)
      plate(
        b,
        grey,
        [s * 9.54, y - 0.26, 157.72 + j * 1.47],
        [s * 14.84, y - 0.26, 157.72 + j * 1.47],
        [s * 10, y - 2.84, 157.72 + j * 1.47],
      );
    if (!early && s < 0) closeInMount(b, -13.21, y, 159.65);
    if (s > 0) {
      for (let j = 0; j < 3; j++) {
        const x = 11.49 + j * 0.91;
        b.cyl(grey, x, y + 0.38, 160.22, 0.286, 0.75);
        b.cyl(steel, x, y + 0.79, 160.22, 0.354, 0.086);
      }
      reel(b, 11.73, y + 0.7, 158.79, 0.52);
    }
    for (let j = 0; j < 2; j++) {
      b.box(steel, s * (8.74 + 1.16 * j), y + 0.69, 161.11, 1.06, 1.34, 0.92);
      b.box(shadow, s * (8.74 + 1.16 * j), y + 0.8, 161.585, 0.91, 0.47, 0.06);
    }
    // Drainage, bosses and degaussing cable below the name board.
    for (const x of [7.98, 9.17])
      for (const h of [3.57, 4.31]) {
        b.cyl(grey, x * s, h, 159 + h * 0.176 + 0.072, 0.211, 0.19, Math.PI / 2);
        b.cyl(shadow, x * s, h, 159 + h * 0.176 + 0.17, 0.137, 0.095, Math.PI / 2);
      }
    b.rod(grey, 0.137, [s * 5.77, 0.23, 159.92], [s * 5.77, 3.01, 159.74]);
    for (const a of two) b.rod(lip, 0.116, [s * 5.77, 2.4, 159.73], [s * 5.77 + a * 0.54, 3.07, 159.61]);
    b.rod(steel, 0.061, [s * 4.95, 0.88, 160.06], [s * 4.95, 1.88, 160.36]);
    for (const z of [159.66, 161.44]) b.rod(lip, 0.072, [s * 1.36, 14.07, z], [s * 7.18, 14.07, z]);
  }
  for (let x = -7; x <= 7; x += 1.4) b.box(steel, x, 14.49, 158.07, 0.174, 0.42, 7.23);
  for (let h = 12.71; h < 14.19; h += 0.26) b.box(h > 14 ? lip : steel, 0, h, 155.14, 14.83, 0.119, 0.36);
  for (let x = -6.7; x < 7.1; x += 1.22) b.box(steel, x, 13.22, 155.69, 0.107, 1.67, 0.36);
  b.box(black, 0, 8.21, 154.92, 2.62, 3.48, 0.22);
  b.box(grey, 0, 10.06, 155.11, 2.97, 0.19, 0.51);
  b.box(steel, 0, 14.86, 161.6, 15.45, 0.34, 0.31);
  rail(b, [-7.55, 6.49, 163.09], [7.55, 6.49, 163.09], 0.92);
  for (let j = -6; j <= 6; j++) b.rod(grey, 0.14, [j, 6.12, 162.81], [j, 5.18, 159.84]);
  b.box(shadow, 0, 1.1, 159.87, 11.72, 0.18, 0.22);
  b.box(steel, 0, 1.87, 159.62, 11.6, 0.099, 0.16);
  for (let x = -5.56; x <= 5.59; x += 0.68) b.box(grey, x, 1.31, 159.82, 0.078, 1.23, 0.21, -0.17);
  const mark = lane(162);
  b.box(stripe, mark, 18.5, 162.9, 0.744, 0.45, 0.09);
  b.box(stripe, mark, 17.19, 162.125, 0.74, 3.97, 0.24);
  b.box(stripe, mark, 3.41, 159.74, 0.73, 5.71, 0.22, 0.174);
  b.box(steel, mark, 13.47, 161.75, 2.43, 0.191, 2.06);
  b.box(grey, mark, 14.31, 162.03, 1.62, 1.53, 1.17);
  b.box(stripe, mark, 14.35, 162.651, 0.745, 1.55, 0.084);
  for (const s of two) {
    b.rod(grey, 0.063, [mark + s * 1.18, 13.45, 162.64], [mark + s * 1.18, 15.62, 161.54]);
    b.box(dark, mark + s * 0.63, 14.87, 162.68, 0.19, 0.18, 0.14);
  }
  label(root, 'E N T E R P R I S E', -2.18, 4.61, 159.98, 5.1, 0.661);
}

function ladder(b, s, x, y, z, h) {
  for (const a of two) {
    b.rod(steel, 0.042, [x, y, z + a * 0.33], [x, y + h, z + a * 0.33]);
    for (let i = 0.16; i < h; i += 1.02)
      b.rod(grey, 0.043, [x, y + i, z + a * 0.33], [x - s * 0.26, y + i, z + a * 0.33]);
  }
  for (let i = 0.178; i < h; i += 0.327) b.box(lip, x, y + i, z, 0.063, 0.054, 0.691);
}
function elevatorMachinery(b, s, z, ext) {
  const x = s * ext;
  for (const v of two) {
    const m = z + v * 10.855;
    ladder(b, s, x + s * 0.62, 8.07, m, 10.89);
    b.box(grey, x + s * 0.47, 13.33, m + v * 0.434, 0.153, 10.73, 0.103);
    b.box(steel, x - s * 0.58, 13.3, m + v * 0.37, 0.197, 10.6, 0.09);
    b.box(dark, x - s * 1.28, 13.18, m + v * 0.28, 1.19, 10.18, 0.108);
    for (const a of [8.44, 17.33]) {
      for (let j = 0; j < 4; j++) {
        const X = x - s * (0.82 + j * 0.26);
        b.cyl(grey, X, a, m - 0.04 * v, 0.37, 0.17, 0, Math.PI / 2);
        b.cyl(shadow, X, a, m - 0.04 * v, 0.383, 0.069, 0, Math.PI / 2);
      }
      b.box(steel, x - s * 1.27, a - 0.451, m, 1.56, 0.127, 0.949);
    }
    for (let j = 0; j < 4; j++) {
      const y = 8.44 + j * 2.16;
      b.box(steel, x - s * 1.22, y, m + v * 0.438, 1.77, 0.112, 0.097);
      b.rod(grey, 0.046, [x - s * 2.08, y, m + v * 0.435], [x - s * 0.51, y + 2.17, m + v * 0.435]);
    }
    b.box(steel, (x + s * 20.59) / 2, 8.2, m, ext - 20.43, 0.144, 1.13);
    rail(b, [s * 20.6, 8.29, m + v * 0.48], [x, 8.29, m + v * 0.48]);
    rail(b, [s * 20.6, 8.29, m - v * 0.46], [x - s * 1.92, 8.29, m - v * 0.46]);
    for (let j = 0; j < 4; j++) {
      const X = s * mix(20.48, ext, (j + 0.4) / 4);
      b.box(steel, X, 7.68, m, 0.163, 0.69, 1.71);
      b.box(grey, X, 7.32, m, 0.24, 0.091, 1.76);
    }
    for (const j of [-0.36, 0.36]) {
      plate(b, steel, [x, 8, m + j], [s * 20.34, 4.72, m + j], [s * 20.34, 7.94, m + j]);
      b.rod(lip, 0.085, [x, 8, m + j], [s * 20.34, 4.72, m + j]);
      b.rod(steel, 0.084, [x, 8.12, m + j], [s * 20.34, 14.69, m + j]);
    }
    for (let i = 0; i < 4; i++) b.box(steel, x - s * (2.47 + 1.77 * i), 17.15, m, 0.178, 2.04, 0.238);
    b.box(steel, x - s * 4.83, 16.14, m, 9.61, 0.16, 0.21);
    // Tie both frames back into the ship, including the recessed port opening.
    const beam = s * (ext + 19.62) * 0.5;
    b.box(grey, beam, 15.4, m + v * 1.43, ext - 19.49, 1.48, 2.21);
    plate(b, grey, [x, 16.1, m + v * 2.39], [s * 18.85, 9.51, m + v * 2.39], [s * 18.85, 16.1, m + v * 2.39]);
    for (const h of [11.5, 12.71, 13.85]) b.box(steel, s * 21.42, h, m - v * 1.01, 0.38, 0.29, 0.49);
  }
  b.box(dark, s * 20.95, 15.75, z, 0.37, 1.72, 19.18);
  for (let j = -8.5; j < 9; j += 0.6) b.box(grey, s * 21.19, 15.77, z + j, 0.204, 1.67, 0.124);
  b.box(steel, s * 21.28, 14.91, z, 0.37, 0.21, 19.18);
  b.box(steel, s * 21.28, 16.68, z, 0.37, 0.21, 19.18);
  b.box(grey, s * 21.076, 7.41, z, 0.4, 1.02, 19.2);
  b.box(steel, s * 21.29, 7.93, z, 0.57, 0.158, 19.2);
  for (let j = -8.81; j <= 9; j += 1.08) {
    b.box(grey, s * 21.12, 7.32, z + j, 0.26, 1.06, 0.112);
    b.rod(steel, 0.067, [s * 21.46, 7.92, z + j], [s * 19.49, 6.45, z + j]);
  }
  for (let j = 0; j < 12; j++) {
    const d = s * mix(20.91, ext, (j + 0.25) / 12);
    b.box(grey, d, 17.54, z, 0.12, 0.184, 21.58);
  }
  for (let j = -9; j < 10; j += 0.58) b.box(steel, x + s * 0.16, 18.96, z + j, 0.156, 0.88, 0.042);
}
