import { construction, graphic, seeded } from './construction.js';

// Sawn subgrade, strip footings and service penetrations continue the section below P1.
export function buildSite({ THREE: T, scene }) {
  const kit = construction(T, scene),
    { box, beam, add, matte, steel } = kit,
    rand = seeded(15149);
  const map = graphic(T, 1024, 152, (ctx, w, h) => {
    const img = ctx.createImageData(w, h);
    const seams = Array.from({ length: 19 }, () => [rand() * h, 0.09 + rand() * 0.11, rand() * 6]);
    for (let y = 0; y < h; y++)
      for (let x = 0; x < w; x++) {
        const ripple = Math.sin(x * 0.006) * 4 + Math.sin(x * 0.017) * 1.7 + 0.8 * Math.sin(x * 0.057);
        const k = y + ripple,
          p = (rand() - 0.5) * 27;
        let q = 6 * Math.sin(k * 0.18) + 3.3 * Math.sin(k * 0.31) + 2 * Math.cos(x * 0.037 + k * 0.47) + p;
        for (const [pos, rate, phase] of seams) {
          const delta = k - pos - Math.sin(phase + x * rate * 0.07) * 1.7;
          if (delta > 0 && delta < 1.6) q -= 9;
        }
        img.data.set([89 + q, 78 + q * 0.91, 66 + q * 0.83, 255], (x + y * w) * 4);
      }
    ctx.putImageData(img, 0, 0);
    for (let i = 0; i < 1900; i++) {
      const x = rand() * w,
        y = rand() * h,
        l = 0.6 + rand() * 3.2;
      ctx.fillStyle = rand() > 0.45 ? 'rgba(188,174,149,.33)' : 'rgba(39,38,35,.33)';
      ctx.beginPath();
      ctx.ellipse(x, y, l, 0.45 + rand(), rand() * 0.6, 0, Math.PI * 2);
      ctx.fill();
    }
  });
  map.wrapS = T.RepeatWrapping;
  map.wrapT = T.ClampToEdgeWrapping;
  const earth = new T.MeshStandardMaterial({ map, roughness: 0.99, side: T.DoubleSide });
  const perimeter = [
    [-74, -55.8],
    [81, -55.8],
    [84.8, -52],
    [84.8, 58.9],
    [80.9, 62.8],
    [-73.9, 62.8],
    [-77.8, 58.9],
    [-77.8, -51.9]
  ];
  const xyz = [],
    uv = [],
    indices = [];
  perimeter.forEach(([x, z], i) => {
    const [x1, z1] = perimeter[(i + 1) % perimeter.length],
      l = Math.hypot(x - x1, z - z1);
    const bottom = -25.89,
      top = -23.45;
    xyz.push(x, top, z, x1, top, z1, x1, bottom, z1, x, bottom, z);
    uv.push(0, 1, l / 38, 1, l / 38, 0, 0, 0);
    const k = i * 4;
    indices.push(k, k + 2, k + 1, k, k + 3, k + 2);
  });
  const earthGeo = new T.BufferGeometry();
  earthGeo.setAttribute('position', new T.Float32BufferAttribute(xyz, 3));
  earthGeo.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
  earthGeo.setIndex(indices);
  earthGeo.computeVertexNormals();
  const face = new T.Mesh(earthGeo, earth);
  face.receiveShadow = true;
  scene.add(face);
  const outline = new T.Shape(perimeter.map(([x, z]) => new T.Vector2(x, -z)));
  outline.closePath();
  const underside = new T.ShapeGeometry(outline);
  underside.rotateX(-Math.PI / 2);
  underside.translate(0, -25.88, 0);
  scene.add(
    new T.Mesh(underside, new T.MeshStandardMaterial({ color: '#494136', roughness: 1, side: T.DoubleSide }))
  );
  function footing(x, y, z, w, rot = 0) {
    box([x, y, z], [w, 1.52, 0.12], '#958d7e', matte, [0, rot, 0]);
    const out = rot ? 1 : 0;
    box([x + out * 0.03, y - 0.82, z + (1 - out) * 0.03], [w + 0.68, 0.31, 0.18], '#9e9582', matte, [
      0,
      rot,
      0
    ]);
  }
  for (let x = -68; x < 79; x += 19) footing(x, -24.2, 62.83, 2.5);
  for (let z = -44; z < 56; z += 19) footing(84.83, -24.19, z, 2.35, Math.PI / 2);
  for (const x of [-60.5, 24.1, 25.25, 69]) {
    add(kit.round, steel, '#524b3e', [x, -24.75, 62.87], [0.82, 0.13, 0.82], [Math.PI / 2, 0, 0]);
    add(kit.round, matte, '#252a28', [x, -24.75, 62.946], [0.59, 0.04, 0.59], [Math.PI / 2, 0, 0]);
  }

  // The public entry terrace runs along the intact end of the stadium.
  box([80.45, -0.62, -35.3], [5.7, 1.03, 40.4], '#9d9a8c');
  box([80.4, -0.04, -35.4], [5.72, 0.18, 40.44], '#b6b2a4');
  for (let z = -53; z < -15; z += 7) {
    box([82.5, -3.67, z], [0.66, 6.4, 0.66], '#989a8b');
    box([82.95, 0.18, z], [0.68, 0.24, 0.67], '#a49e90');
    beam([83.05, 0.27, z], [83.05, 1.28, z], 0.08, '#79837b');
  }
  beam([83.05, 1.31, -54.4], [83.05, 1.31, -15.9], 0.115, '#a1a79c');
  beam([83.05, 0.71, -54.4], [83.05, 0.71, -15.9], 0.062, '#8f9990');
  const foliage = new T.IcosahedronGeometry(1, 2),
    p = foliage.attributes.position,
    colors = [];
  for (let j = 0; j < p.count; j++) {
    const x = p.getX(j),
      y = p.getY(j),
      z = p.getZ(j),
      q = 1 + 0.12 * Math.sin(14 * x + 9 * y) * Math.sin(17 * z + 5 * x);
    p.setXYZ(j, x * q, y * q, z * q);
    const f = 0.7 + 0.2 * y + 0.11 * Math.sin(68 * x + 88 * z);
    colors.push(f, f, f * 0.87);
  }
  foliage.computeVertexNormals();
  foliage.setAttribute('color', new T.Float32BufferAttribute(colors, 3));
  const leafMat = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.98 }),
    greens = ['#55643d', '#78864e', '#75894e', '#627341', '#819053'];
  for (const [x, z] of [
    [81, -51.7],
    [80.6, -41],
    [81.2, -28.6],
    [81.1, -18.4]
  ]) {
    box([x, 0.27, z], [2.42, 0.51, 2.28], '#a4a594');
    box([x, 0.55, z], [2.2, 0.08, 2.07], '#584e3e');
    beam([x, 0.53, z], [x - 0.18, 4.6, z + 0.1], 0.34, '#655945', matte);
    for (let j = 0; j < 17; j++) {
      const a = rand() * Math.PI * 2,
        r = rand() * 1.82,
        rr = 0.79 + rand() * 0.79;
      const dx = Math.cos(a) * r,
        dz = Math.sin(a) * r,
        y = 4.35 + rand() * 2.1 - 0.1 * r;
      if (j < 6) beam([x, 2.6, z], [x + dx, y, z + dz], 0.13, '#695b49', matte);
      add(
        foliage,
        leafMat,
        greens[j % 5],
        [x + dx, y, z + dz],
        [rr, rr * (1 + rand() * 0.36), rr],
        [0, a, 0]
      );
    }
  }
  // Broadcast pits and camera operators at the open touchline.
  const sphere = new T.SphereGeometry(0.5, 8, 6);
  for (const [x, z, heading] of [
    [-43, 40.6, -0.14],
    [-34.4, 39.5, 0.32],
    [28.8, 39.9, -0.36],
    [46.3, 40.3, 0.3]
  ]) {
    const sin = Math.sin(heading),
      cos = Math.cos(heading);
    const pt = (u, y, v) => [x + u * cos + v * sin, y, z - u * sin + v * cos];
    for (let k = 0; k < 3; k++) {
      const a = (k * 2 * Math.PI) / 3 + 0.1;
      beam(pt(0.63 * Math.cos(a), 0.02, 0.63 * Math.sin(a)), pt(0, 1.18, 0), 0.09, '#606463');
    }
    box(pt(0, 1.48, 0), [0.54, 0.59, 1.06], '#323c3b', matte, [0, heading, 0]);
    box(pt(0, 1.51, -0.56), [0.65, 0.57, 0.19], '#202a29', matte, [0, heading, 0]);
    box(pt(0.31, 1.8, 0.19), [0.26, 0.25, 0.44], '#455252', steel, [0, heading, 0]);
    const shirt = rand() > 0.5 ? '#909d8d' : '#a48f73';
    add(sphere, matte, shirt, pt(0.21, 1.15, 0.7), [0.55, 0.78, 0.36], [0.15, heading, 0]);
    add(sphere, matte, '#b8876c', pt(0.15, 1.69, 0.65), [0.28, 0.35, 0.27], [0, 0, 0]);
    add(sphere, matte, '#524538', pt(0.15, 1.81, 0.66), [0.31, 0.15, 0.27], [0, 0, 0]);
    for (const s of [-1, 1]) {
      beam(
        pt(0.2 + s * 0.15, 0.87, 0.77),
        pt(0.19 + s * 0.19, 0.08, 0.75 + s * 0.15),
        0.15,
        '#3c4948',
        matte
      );
      beam(pt(0.16 + s * 0.23, 1.4, 0.66), pt(s * 0.28, 1.42, 0.25), 0.109, shirt, matte);
    }
    box(pt(0.95, 0.25, 0.66), [0.79, 0.48, 0.5], '#3c4846', matte, [0, heading, 0]);
    for (const u of [0.69, 1.19])
      box(pt(u, 0.25, 0.66), [0.045, 0.5, 0.54], '#98a095', steel, [0, heading, 0]);
  }
  kit.finish();
}
