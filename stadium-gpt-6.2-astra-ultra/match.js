// All positions are metres. Match time wraps after 120 seconds.
const TAU = Math.PI * 2;
const DURATION = 120;
const HALF_LENGTH = 52.5;
const HALF_WIDTH = 34;
const FIELD_Y = 0.07;
const TURF_LENGTH = 115.4;
const TURF_WIDTH = 77;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const smooth = (t) => t * t * (3 - 2 * t);

function rng(seed) {
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
}

function turfTexture(THREE, renderer) {
  const canvas = document.createElement('canvas');
  canvas.width = 2048;
  canvas.height = 1366;
  const g = canvas.getContext('2d');
  const data = g.createImageData(canvas.width, canvas.height);
  const random = rng(23109);
  const noise = new Float32Array(64 * 64).map(() => random() - 0.5);
  function soil(x, z) {
    const ix = Math.floor(x),
      iz = Math.floor(z);
    const fx = smooth(x - ix),
      fz = smooth(z - iz);
    const a = noise[(iz & 63) * 64 + (ix & 63)];
    const b = noise[(iz & 63) * 64 + ((ix + 1) & 63)];
    const c = noise[((iz + 1) & 63) * 64 + (ix & 63)];
    const d = noise[((iz + 1) & 63) * 64 + ((ix + 1) & 63)];
    return (a + (b - a) * fx) * (1 - fz) + (c + (d - c) * fx) * fz;
  }
  const ridge = [];
  for (let u = 0; u < canvas.width; u++) {
    const x = (u / canvas.width - 0.5) * TURF_LENGTH;
    const t = (x + HALF_LENGTH) / (105 / 16);
    const distance = t - Math.floor(t);
    const middle = Math.min(distance, 1 - distance);
    const band = (Math.floor(t) % 2 === 0 ? 1 : -1) * smooth(Math.min(1, middle / 0.034));
    ridge.push([x, band, Math.abs(Math.abs(x) - 52)]);
  }
  for (let v = 0, n = 0; v < canvas.height; v++) {
    const z = (v / canvas.height - 0.5) * TURF_WIDTH;
    for (let u = 0; u < canvas.width; u++, n += 4) {
      const [x, band, goal] = ridge[u];
      const grain = (random() - 0.5) * 16;
      const patch = 11 * soil(x * 0.32, z * 0.32) + 6 * soil(x * 1.8, z * 1.8);
      const fleck = grain + patch;
      const wear = Math.max(0, 1 - ((goal * goal) / 28 + (z * z) / 29)) * (0.58 + soil(x, z));
      const perimeter = Math.abs(x) > HALF_LENGTH || Math.abs(z) > HALF_WIDTH;
      const mow = perimeter ? -4 : band * 6;
      data.data[n] = 51 + mow + fleck * 0.63 + wear * 58;
      data.data[n + 1] = 111 + mow + fleck + wear * 13;
      data.data[n + 2] = 61 + mow * 0.8 + fleck * 0.52 - wear * 8;
      data.data[n + 3] = 255;
    }
  }
  g.putImageData(data, 0, 0);
  const sx = canvas.width / TURF_LENGTH,
    sz = canvas.height / TURF_WIDTH;
  g.setTransform(sx, 0, 0, sz, canvas.width / 2, canvas.height / 2);
  g.strokeStyle = 'rgba(238,244,220,0.94)';
  g.fillStyle = 'rgb(232,240,216)';
  g.lineWidth = 0.155;
  function stroke(points) {
    g.beginPath();
    points.forEach(([x, z], i) => (i ? g.lineTo(x, z) : g.moveTo(x, z)));
    g.stroke();
  }
  function circle(x, z, radius, a = 0, b = TAU, fill = false) {
    g.beginPath();
    g.arc(x, z, radius, a, b);
    fill ? g.fill() : g.stroke();
  }
  g.strokeRect(-HALF_LENGTH, -HALF_WIDTH, HALF_LENGTH * 2, HALF_WIDTH * 2);
  stroke([
    [0, -HALF_WIDTH],
    [0, HALF_WIDTH]
  ]);
  circle(0, 0, 9.15);
  circle(0, 0, 0.15, 0, TAU, true);
  for (const s of [-1, 1]) {
    const end = s * HALF_LENGTH;
    for (const [depth, half] of [
      [16.5, 20.16],
      [5.5, 9.16]
    ]) {
      stroke([
        [end, -half],
        [end - s * depth, -half],
        [end - s * depth, half],
        [end, half]
      ]);
    }
    circle(end - s * 11, 0, 0.14, 0, TAU, true);
    const arc = Math.acos(5.5 / 9.15);
    const center = s === 1 ? Math.PI : 0;
    circle(end - s * 11, 0, 9.15, center - arc, center + arc);
    for (const side of [-1, 1]) {
      const dx = -s,
        dz = -side;
      const phi = Math.atan2(dz, dx);
      circle(end, side * HALF_WIDTH, 1, phi - Math.PI / 4, phi + Math.PI / 4);
    }
    // Technical areas on the exposed side of the field.
    g.save();
    g.lineWidth = 0.09;
    g.setLineDash([0.55, 0.6]);
    g.strokeRect(s * 14 - 5.5, 35.05, 11, 2.4);
    g.restore();
  }
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  return map;
}

// Fine blade relief survives a close camera without making long-range mowing bands noisy.
function bladeRelief(T, renderer) {
  const c = document.createElement('canvas');
  c.width = c.height = 256;
  const g = c.getContext('2d'),
    random = rng(5112);
  g.fillStyle = '#7c7c7c';
  g.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 16500; i++) {
    const x = random() * 256,
      y = random() * 256;
    const l = 1 + random() * 3.2,
      value = 76 + Math.floor(random() * 94);
    g.strokeStyle = 'rgb(' + value + ',' + value + ',' + value + ')';
    g.lineWidth = 0.5 + random() * 0.6;
    g.beginPath();
    g.moveTo(x, y);
    g.lineTo(x + (random() - 0.55) * l, y - l);
    g.stroke();
  }
  const tex = new T.CanvasTexture(c);
  tex.wrapS = tex.wrapT = T.RepeatWrapping;
  tex.repeat.set(TURF_LENGTH / 1.8, TURF_WIDTH / 1.8);
  tex.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  return tex;
}

function makeKitGeo(T) {
  // Slight forward lean, tailored waist, broad shoulder yoke and collar.
  const rings = [
    [0, 0.224, 0.148, 0],
    [0.1, 0.225, 0.156, 0.006],
    [0.46, 0.241, 0.159, 0.022],
    [0.92, 0.288, 0.169, 0.044],
    [1, 0.111, 0.097, 0.046]
  ];
  const segments = 16,
    positions = [],
    indices = [];
  for (const [h, w, d, lean] of rings) {
    for (let j = 0; j < segments; j++) {
      const a = (j * TAU) / segments;
      positions.push(w * Math.sin(a), h, d * Math.cos(a) + lean);
    }
  }
  for (let k = 0; k < rings.length - 1; k++)
    for (let j = 0; j < segments; j++) {
      const a = k * segments + j,
        b = k * segments + ((j + 1) % segments);
      indices.push(a, b, a + segments, b, b + segments, a + segments);
    }
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.Float32BufferAttribute(positions, 3));
  g.setIndex(indices);
  g.computeVertexNormals();
  return g;
}

// Small surface elements share shape and material. Update banks in place for the rigs.
function banks(T, group, dynamic = false) {
  const material = new T.MeshStandardMaterial({ color: 0xffffff, roughness: 0.79, metalness: 0.015 });
  const geometries = {
    box: new T.BoxGeometry(),
    oval: new T.SphereGeometry(0.5, 12, 8),
    hair: new T.SphereGeometry(0.5, 12, 8, 0, TAU, 0, Math.PI * 0.55),
    rod: new T.CylinderGeometry(0.5, 0.5, 1, 7),
    taper: new T.CylinderGeometry(0.44, 0.5, 1, 8),
    kit: makeKitGeo(T)
  };
  const batches = new Map();
  const center = new T.Vector3(),
    scale = new T.Vector3(),
    quat = new T.Quaternion(),
    angle = new T.Euler();
  const local = new T.Matrix4(),
    world = new T.Matrix4(),
    up = new T.Vector3(0, 1, 0),
    dir = new T.Vector3();
  let parent = null;
  function emit(shape, color) {
    if (!batches.has(shape)) batches.set(shape, { matrices: [], colors: [], cursor: 0, mesh: null });
    const batch = batches.get(shape);
    local.compose(center, quat, scale);
    if (parent) world.multiplyMatrices(parent, local);
    else world.copy(local);
    if (batch.mesh) batch.mesh.setMatrixAt(batch.cursor++, world);
    else {
      batch.matrices.push(world.clone());
      batch.colors.push(color);
    }
  }
  return {
    transform(matrix) {
      parent = matrix;
    },
    item(shape, x, y, z, w, h, d, color, rx = 0, ry = 0, rz = 0) {
      center.set(x, y, z);
      scale.set(w, h, d);
      quat.setFromEuler(angle.set(rx, ry, rz));
      emit(shape, color);
    },
    segment(x1, y1, z1, x2, y2, z2, width, depth, color, shape = 'rod') {
      dir.set(x2 - x1, y2 - y1, z2 - z1);
      const len = dir.length();
      if (len < 1e-7) return;
      center.set((x1 + x2) / 2, (y1 + y2) / 2, (z1 + z2) / 2);
      scale.set(width, len, depth);
      quat.setFromUnitVectors(up, dir.multiplyScalar(1 / len));
      emit(shape, color);
    },
    finish() {
      for (const [shape, b] of batches) {
        const mesh = new T.InstancedMesh(geometries[shape], material, b.matrices.length);
        if (dynamic) mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
        b.matrices.forEach((m, i) => {
          mesh.setMatrixAt(i, m);
          mesh.setColorAt(i, new T.Color(b.colors[i]));
        });
        mesh.castShadow = mesh.receiveShadow = true;
        mesh.frustumCulled = !dynamic;
        mesh.name = dynamic ? 'Running players • ' + shape : 'Touchline details • ' + shape;
        group.add(mesh);
        b.mesh = mesh;
        b.matrices.length = 0;
        b.colors.length = 0;
      }
    },
    flush() {
      for (const b of batches.values()) {
        if (b.mesh) {
          b.mesh.instanceMatrix.needsUpdate = true;
          b.cursor = 0;
        }
      }
    }
  };
}

function goalsAndBenches(T, group, batch) {
  const netPositions = [];
  const wire = (a, b) => netPositions.push(...a, ...b);
  for (const s of [-1, 1]) {
    const end = s * HALF_LENGTH,
      h = FIELD_Y + 2.44,
      low = FIELD_Y + 0.035;
    const steel = '#e1e7dc',
      lower = '#9ba5a4',
      width = 3.66;
    for (const z of [-width, width]) {
      batch.segment(end, low, z, end, h, z, 0.14, 0.14, steel);
      batch.segment(end, h, z, end + s * 0.85, h - 0.06, z, 0.067, 0.067, lower);
      batch.segment(end + s * 0.85, h - 0.06, z, end + s * 2.1, low, z, 0.067, 0.067, lower);
      batch.segment(end, low, z, end + s * 2.1, low, z, 0.067, 0.067, lower);
    }
    batch.segment(end, h, -width, end, h, width, 0.14, 0.14, steel);
    batch.segment(end + s * 2.1, low, -width, end + s * 2.1, low, width, 0.075, 0.075, lower);
    for (let j = 0; j <= 26; j++) {
      const z = -width + (j * (2 * width)) / 26,
        slack = 1 - Math.pow(z / width, 2);
      wire([end, h, z], [end + s * 0.88, h - 0.05 - 0.12 * slack, z]);
      wire([end + s * 0.88, h - 0.05 - 0.12 * slack, z], [end + s * 1.67, 1.17 - 0.04 * slack, z]);
      wire([end + s * 1.67, 1.17 - 0.04 * slack, z], [end + s * 2.1, low, z]);
    }
    for (let j = 0; j <= 10; j++) {
      const u = j / 10;
      const y = h + (low - h) * u,
        d = 0.88 + 1.22 * u + 0.12 * Math.sin(u * Math.PI);
      const x = end + s * d;
      wire([x, y, -width], [x, y - 0.13 * (1 - u), 0]);
      wire([x, y - 0.13 * (1 - u), 0], [x, y, width]);
      for (const z of [-width, width]) wire([end, y, z], [x, y, z]);
    }
    for (const z of [-width, width])
      for (let j = 1; j <= 7; j++) {
        const d = j * 0.255;
        const yh = d < 0.88 ? h : h - ((d - 0.88) / 1.22) * (h - low);
        wire([end + s * d, low, z], [end + s * d, yh, z]);
      }
    for (const d of [0.29, 0.57]) wire([end + s * d, h - 0.025, -width], [end + s * d, h - 0.025, width]);
  }
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.Float32BufferAttribute(netPositions, 3));
  const net = new T.LineSegments(
    g,
    new T.LineBasicMaterial({ color: 0xe7e8ce, transparent: true, opacity: 0.28, depthWrite: false })
  );
  net.name = 'Knotted goal meshes';
  group.add(net);

  // Low, curved polycarbonate dugouts with individual seats, drinks and staff.
  const shellVertices = [],
    shellIndices = [];
  for (const s of [-1, 1]) {
    const xc = s * 14,
      zc = 37.05,
      len = 8.7,
      top = 2.03;
    const profile = [
      [0.69, 0.08],
      [0.69, 1.49],
      [0.58, 1.72],
      [0.42, 1.92],
      [0.17, top],
      [-0.15, top + 0.045],
      [-0.71, top + 0.045]
    ];
    const offset = shellVertices.length / 3;
    for (const x of [xc - len / 2, xc + len / 2])
      for (const [z, y] of profile) shellVertices.push(x, y + FIELD_Y, zc + z);
    for (let i = 0; i < profile.length - 1; i++) {
      const a = offset + i,
        b = a + profile.length;
      shellIndices.push(a, b, b + 1, a, b + 1, a + 1);
    }
    for (const dx of [-len / 2, 0, len / 2]) {
      for (let i = 1; i < profile.length; i++) {
        const [z1, y1] = profile[i - 1],
          [z2, y2] = profile[i];
        batch.segment(
          xc + dx,
          y1 + FIELD_Y,
          zc + z1,
          xc + dx,
          y2 + FIELD_Y,
          zc + z2,
          0.052,
          0.052,
          '#9da9a8'
        );
      }
    }
    batch.segment(
      xc - len / 2,
      top + 0.09,
      zc - 0.7,
      xc + len / 2,
      top + 0.09,
      zc - 0.7,
      0.062,
      0.062,
      '#b8bfbb'
    );
    for (let i = 0; i < 8; i++) {
      const x = xc + (i - 3.5) * 0.93,
        z = zc + 0.04;
      batch.item('box', x, 0.4, z, 0.72, 0.15, 0.55, '#27383d');
      batch.item('box', x, 0.72, z + 0.27, 0.68, 0.59, 0.13, '#32454b', -0.12);
      batch.item('rod', x, 0.22, z, 0.09, 0.39, 0.09, '#83918a');
      if (i % 3 !== 0) {
        const skin = ['#b7805e', '#855c45', '#643e32', '#c49b7b'][i % 4];
        batch.item('kit', x, 0.58, z, 0.84, 0.53, 0.9, i % 2 ? '#d1a73d' : '#35545b');
        batch.item('oval', x, 1.31, z - 0.014, 0.244, 0.29, 0.25, skin);
        batch.item('oval', x, 1.413, z + 0.003, 0.23, 0.117, 0.244, '#3a2b23');
        for (const lr of [-1, 1]) {
          batch.segment(x + lr * 0.11, 0.6, z, x + lr * 0.13, 0.53, z - 0.34, 0.17, 0.17, '#283138');
          batch.segment(x + lr * 0.13, 0.53, z - 0.34, x + lr * 0.13, 0.16, z - 0.33, 0.11, 0.12, '#374149');
          batch.item('oval', x + lr * 0.13, 0.127, z - 0.37, 0.13, 0.1, 0.23, '#1e292b');
        }
      }
    }
    const cx = xc + len / 2 + 0.62;
    batch.item('box', cx, 0.32, zc, 0.74, 0.49, 0.51, '#b74d38');
    batch.item('box', cx, 0.59, zc, 0.77, 0.08, 0.53, '#e7e5d8');
    for (let i = 0; i < 4; i++) {
      batch.item('rod', cx - 0.25 + i * 0.16, 0.745, zc, 0.1, 0.22, 0.1, '#8aa09f');
      batch.item('rod', cx - 0.25 + i * 0.16, 0.875, zc, 0.058, 0.045, 0.058, '#de6949');
    }
  }
  const shellG = new T.BufferGeometry();
  shellG.setAttribute('position', new T.Float32BufferAttribute(shellVertices, 3));
  shellG.setIndex(shellIndices);
  shellG.computeVertexNormals();
  const shells = new T.Mesh(
    shellG,
    new T.MeshStandardMaterial({
      color: 0x799194,
      side: T.DoubleSide,
      transparent: true,
      opacity: 0.32,
      roughness: 0.34,
      metalness: 0.19,
      depthWrite: false
    })
  );
  shells.name = 'Dugout glazing';
  group.add(shells);
}

function flags(T, group, batch) {
  const moving = [];
  for (const x of [-HALF_LENGTH, HALF_LENGTH])
    for (const z of [-HALF_WIDTH, HALF_WIDTH]) {
      batch.segment(x, FIELD_Y, z, x, 1.69, z, 0.052, 0.052, '#eee6bb');
      batch.item('oval', x, 1.71, z, 0.077, 0.085, 0.077, '#f6da94');
      const g = new T.PlaneGeometry(0.49, 0.31, 5, 2);
      g.translate(0.245, 0, 0);
      const mesh = new T.Mesh(
        g,
        new T.MeshStandardMaterial({ color: 0xf4954a, roughness: 0.92, side: T.DoubleSide })
      );
      mesh.position.set(x, 1.515, z);
      mesh.rotation.y = -0.38;
      mesh.castShadow = true;
      mesh.name = 'Corner pennant';
      group.add(mesh);
      moving.push({
        a: g.attributes.position,
        base: g.attributes.position.array.slice(),
        phase: x * 0.07 + z * 0.17
      });
    }
  return (t) => {
    for (const { a, base, phase } of moving) {
      for (let i = 0; i < a.count; i++) {
        const x = base[i * 3];
        a.setZ(i, 0.13 * (x / 0.49) * Math.sin((t * TAU) / 2.4 + phase - x * 9));
        a.setY(i, base[i * 3 + 1] + 0.026 * x * Math.cos((t * TAU) / 2.4 + phase - x * 9));
      }
      a.needsUpdate = true;
    }
  };
}

const homeShape = [
  [-48, 0],
  [-31, -21],
  [-33, -6],
  [-31, 8],
  [-27, 23],
  [-9, -14],
  [-6, 0],
  [-8, 17],
  [12, -22],
  [16, -2],
  [12, 22]
];
// The route describes a recycled attack, turnover, counterattack and restart from defence.
const possession = [
  [2, -33, -7],
  [1, -30, -22],
  [5, -18, -13],
  [6, -5, -4],
  [8, 12, -23],
  [5, 2, -15],
  [9, 23, -5],
  [10, 28, 16],
  [15, 30, 20],
  [18, 17, 14],
  [17, 5, 1],
  [19, -10, -19],
  [16, -8, -10],
  [20, -21, -3],
  [3, -29, 7],
  [4, -24, 22],
  [7, -10, 18],
  [10, 12, 25],
  [7, 6, 13],
  [6, 12, 1],
  [8, 25, -18],
  [13, 35, -9],
  [11, 48, -1],
  [14, 33, 11],
  [17, 11, 5],
  [18, 1, 14],
  [21, -15, 23],
  [20, -27, 8],
  [0, -48, 1],
  [3, -35, 10]
];
const phaseLength = DURATION / possession.length;
const roles = Array.from({ length: 22 }, (_, i) =>
  i < 11 ? homeShape[i] : [-homeShape[i - 11][0], homeShape[i - 11][1]]
);

function createTactics() {
  const keyframes = [];
  for (let k = 0; k < possession.length; k++) {
    const [, bx, bz] = possession[k];
    const frame = [];
    for (let p = 0; p < 22; p++) {
      const [ax, az] = roles[p],
        own = p < 11 ? 1 : -1,
        keeper = p % 11 === 0;
      const phase = (TAU * k) / possession.length;
      const strongSide = possession[k][0] < 11 ? 1 : -1;
      const x = keeper
        ? ax + own * (1.35 + 0.85 * Math.cos(phase * 2 + p))
        : ax +
          bx * 0.37 +
          strongSide * 3.6 +
          5.8 * Math.sin(phase * 7 + p * 1.33) +
          1.2 * Math.cos(phase * 3 + p);
      const z = keeper ? bz * 0.105 : az + bz * 0.24 + 4.4 * Math.cos(phase * 5 + p * 2.1);
      frame.push([clamp(x, -49, 49), clamp(z, -31.3, 31.3)]);
    }
    keyframes.push(frame);
  }
  // Give runs into a reception time to develop over adjacent phases.
  const original = keyframes.map((frame) => frame.map((pt) => pt.slice()));
  for (let k = 0; k < possession.length; k++) {
    const [p, x, z] = possession[k];
    for (const [dt, w] of [
      [-2, 0.22],
      [-1, 0.66],
      [0, 1],
      [1, 0.59],
      [2, 0.18]
    ]) {
      const f = (k + dt + possession.length) % possession.length;
      if (dt && possession[f][0] === p) continue;
      keyframes[f][p][0] += (x - original[k][p][0]) * w;
      keyframes[f][p][1] += (z - original[k][p][1]) * w;
    }
  }
  for (let k = 0; k < possession.length; k++) {
    const [p, x, z] = possession[k];
    keyframes[k][p] = [x, z];
  }
  function rawSample(p, t, out) {
    const u = (((t % DURATION) + DURATION) % DURATION) / phaseLength;
    const frame = Math.floor(u),
      f = u - frame;
    const n = keyframes.length;
    const a = keyframes[(frame + n - 1) % n][p],
      b = keyframes[frame][p],
      c = keyframes[(frame + 1) % n][p],
      d = keyframes[(frame + 2) % n][p];
    for (let axis = 0; axis < 2; axis++) {
      const v0 = (c[axis] - a[axis]) * 0.5,
        v1 = (d[axis] - b[axis]) * 0.5;
      const c2 = 3 * (c[axis] - b[axis]) - 2 * v0 - v1,
        c3 = 2 * (b[axis] - c[axis]) + v0 + v1;
      out[axis] = b[axis] + f * (v0 + f * (c2 + f * c3));
      out[axis + 2] = (v0 + f * (2 * c2 + 3 * f * c3)) / phaseLength;
    }
    return out;
  }
  // Resolve crossing runs over a short interval so opponents can shoulder past one another.
  const avoid = roles.map(() => []);
  function sample(p, t, out) {
    rawSample(p, t, out);
    for (const bump of avoid[p]) {
      let dt = t - bump.time;
      dt -= Math.round(dt / DURATION) * DURATION;
      if (Math.abs(dt) >= bump.radius) continue;
      const a = (dt * Math.PI) / bump.radius,
        w = 0.5 + 0.5 * Math.cos(a),
        dw = (-0.5 * Math.sin(a) * Math.PI) / bump.radius;
      out[0] += bump.x * w;
      out[1] += bump.z * w;
      out[2] += bump.x * dw;
      out[3] += bump.z * dw;
    }
    return out;
  }
  for (let pass = 0; pass < 2; pass++) {
    const pts = Array.from({ length: 600 }, (_, k) => roles.map((_, p) => sample(p, k * 0.2, [0, 0, 0, 0])));
    for (let p = 0; p < 22; p++)
      for (let q = p + 1; q < 22; q++) {
        const gaps = pts.map((row) => Math.hypot(row[p][0] - row[q][0], row[p][1] - row[q][1]));
        for (let k = 0; k < gaps.length; k++) {
          const d = gaps[k];
          if (d >= 1.28 || d > gaps[(k + 599) % 600] || d >= gaps[(k + 1) % 600]) continue;
          const a = pts[k][p],
            b = pts[k][q];
          const dx = a[0] - b[0],
            dz = a[1] - b[1],
            vx = a[2] - b[2],
            vz = a[3] - b[3],
            speed = Math.hypot(vx, vz);
          let nx = speed > 0.12 ? -vz / speed : dx / (d || 1),
            nz = speed > 0.12 ? vx / speed : dz / (d || 1);
          if (nx * dx + nz * dz < 0) {
            nx = -nx;
            nz = -nz;
          }
          const amount = (1.38 - Math.abs(nx * dx + nz * dz)) * 0.5;
          const radius = clamp(2.3 / (speed + 0.1), 1.1, 3.3),
            time = k * 0.2;
          avoid[p].push({ time, radius, x: nx * amount, z: nz * amount });
          avoid[q].push({ time, radius, x: -nx * amount, z: -nz * amount });
        }
      }
  }
  const ticks = 1200;
  const distances = roles.map((_, p) => {
    const curve = new Float32Array(ticks + 1),
      a = [0, 0, 0, 0];
    sample(p, 0, a);
    let x = a[0],
      z = a[1];
    for (let k = 1; k <= ticks; k++) {
      sample(p, (k * DURATION) / ticks, a);
      curve[k] = curve[k - 1] + Math.hypot(a[0] - x, a[1] - z);
      x = a[0];
      z = a[1];
    }
    return curve;
  });
  function stride(p, t) {
    const u = (t * ticks) / DURATION,
      j = Math.floor(u),
      d = distances[p],
      len = d[ticks];
    const metres = d[j] + (d[j + 1] - d[j]) * (u - j);
    return (TAU * Math.round(len / 2.53) * metres) / len + p * 1.17;
  }
  return { sample, stride };
}

function ballTexture(T) {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 128;
  const g = c.getContext('2d');
  g.fillStyle = '#f5f1d7';
  g.fillRect(0, 0, 256, 128);
  for (let row = 0; row < 4; row++)
    for (let j = -1; j < 6; j++) {
      const x = (j + (row % 2) * 0.5) * 51.2,
        y = (row + 0.5) * 32;
      g.fillStyle = '#27363a';
      g.beginPath();
      for (let a = 0; a < 5; a++) {
        const theta = (a * TAU) / 5 - 0.7;
        const px = x + 9 * Math.cos(theta),
          py = y + 7 * Math.sin(theta);
        if (a) g.lineTo(px, py);
        else g.moveTo(px, py);
      }
      g.closePath();
      g.fill();
    }
  const map = new T.CanvasTexture(c);
  map.colorSpace = T.SRGBColorSpace;
  map.wrapS = T.RepeatWrapping;
  return map;
}

const skinColors = [
  '#bb8b69',
  '#714832',
  '#9c6746',
  '#dbad8d',
  '#80513d',
  '#c99a70',
  '#614336',
  '#c8a28c',
  '#a97754',
  '#d5ab8c',
  '#976b4b'
];
const hairColors = [
  '#33271f',
  '#2d2420',
  '#403026',
  '#493b2d',
  '#2c2824',
  '#674a33',
  '#231f1c',
  '#33271f',
  '#392e24',
  '#795b3f',
  '#2a2724'
];
function kitFor(i) {
  if (i >= 22) return { shirt: '#edb735', shorts: '#222b2c', socks: '#2e3534', trim: '#151e22' };
  if (i === 0) return { shirt: '#e7b82e', shorts: '#4c5140', socks: '#e9c03d', trim: '#4a4b36' };
  if (i === 11) return { shirt: '#889cd5', shorts: '#394467', socks: '#8b9ccb', trim: '#e8edf1' };
  return i < 11
    ? { shirt: '#cb3f34', shorts: '#e7e0c9', socks: '#b8312d', trim: '#f2dfbd' }
    : { shirt: '#39bcce', shorts: '#19384f', socks: '#d8efe5', trim: '#e0f3e9' };
}
function contactShadows(T, group, count) {
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const g = c.getContext('2d');
  const grad = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  grad.addColorStop(0, 'rgba(32,38,27,.67)');
  grad.addColorStop(0.38, 'rgba(32,38,27,.47)');
  grad.addColorStop(1, 'rgba(32,38,27,0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, 64, 64);
  const geo = new T.PlaneGeometry(1, 1);
  geo.rotateX(-Math.PI / 2);
  const mesh = new T.InstancedMesh(
    geo,
    new T.MeshBasicMaterial({
      map: new T.CanvasTexture(c),
      transparent: true,
      depthWrite: false,
      opacity: 0.67
    }),
    count
  );
  mesh.frustumCulled = false;
  mesh.renderOrder = 1;
  mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
  group.add(mesh);
  return mesh;
}
function shirtNumbers(T, group) {
  const numbers = [1, 2, 4, 5, 3, 6, 8, 12, 7, 9, 11];
  const canvas = document.createElement('canvas');
  canvas.width = 704;
  canvas.height = 64;
  const g = canvas.getContext('2d');
  g.font = 'bold 50px Arial';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillStyle = '#f4eddb';
  numbers.forEach((num, i) => g.fillText(String(num), i * 64 + 32, 34));
  const map = new T.CanvasTexture(canvas);
  map.colorSpace = T.SRGBColorSpace;
  const positions = new Float32Array(22 * 4 * 3),
    uv = [],
    index = [];
  for (let i = 0; i < 22; i++) {
    const k = i * 4,
      cell = i % 11,
      l = cell / 11,
      r = (cell + 1) / 11;
    index.push(k, k + 1, k + 2, k, k + 2, k + 3);
    uv.push(l, 0, r, 0, r, 1, l, 1);
  }
  const geo = new T.BufferGeometry();
  const attr = new T.BufferAttribute(positions, 3).setUsage(T.DynamicDrawUsage);
  geo.setAttribute('position', attr);
  geo.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
  geo.setIndex(index);
  const mesh = new T.Mesh(
    geo,
    new T.MeshBasicMaterial({
      map,
      alphaTest: 0.4,
      side: T.DoubleSide,
      polygonOffset: true,
      polygonOffsetFactor: -1
    })
  );
  mesh.frustumCulled = false;
  mesh.name = 'Squad numbers';
  group.add(mesh);
  const v = new T.Vector3();
  return {
    place(i, m, hipY) {
      const xs = [0.125, -0.125, -0.125, 0.125],
        ys = [0.21, 0.21, 0.43, 0.43];
      for (let j = 0; j < 4; j++) {
        v.set(xs[j], hipY + ys[j], -0.154 + 0.035 * ys[j]).applyMatrix4(m);
        attr.setXYZ(4 * i + j, v.x, v.y, v.z);
      }
    },
    flush() {
      attr.needsUpdate = true;
    }
  };
}

function matchPlayers(T, group) {
  const actors = banks(T, group, true),
    tactics = createTactics();
  const kits = Array.from({ length: 25 }, (_, i) => kitFor(i));
  const shadow = contactShadows(T, group, 26),
    shadowM = new T.Matrix4(),
    rigM = new T.Matrix4();
  const v = new T.Vector3(),
    q = new T.Quaternion(),
    axis = new T.Vector3(0, 1, 0),
    sc = new T.Vector3();
  const ball = new T.Mesh(
    new T.SphereGeometry(0.16, 12, 9),
    new T.MeshStandardMaterial({ map: ballTexture(T), roughness: 0.48 })
  );
  ball.castShadow = true;
  ball.name = 'Match ball';
  group.add(ball);
  const decals = shirtNumbers(T, group);
  const states = Array.from({ length: 25 }, () => [0, 0, 0, 0]);
  const step = new Float64Array(25);
  const faces = new Float64Array(25);
  function draw(i, t, focusX, focusZ) {
    const [x, z, vx, vz] = states[i],
      kit = kits[i];
    const skin = skinColors[(i * 7 + 2) % skinColors.length],
      hair = hairColors[(i * 3 + 1) % hairColors.length];
    const size = i >= 22 ? 0.98 : i % 11 === 0 ? 1.075 : 1.004 + 0.035 * Math.sin(i * 2);
    const speed = Math.hypot(vx, vz),
      phase = step[i],
      am = clamp(speed / 3.5, 0, 1);
    const looking = Math.atan2(focusX - x + 0.2, focusZ - z + 0.15);
    const blend = smooth(clamp((speed - 0.18) / 0.86, 0, 1)),
      run = Math.atan2(vx, vz);
    const yaw = Math.atan2(
      Math.sin(run) * blend + Math.sin(looking) * (1 - blend),
      Math.cos(run) * blend + Math.cos(looking) * (1 - blend)
    );
    faces[i] = yaw;
    rigM.compose(v.set(x, FIELD_Y + 0.014, z), q.setFromAxisAngle(axis, yaw), sc.setScalar(size));
    actors.transform(rigM);
    const hip = 0.875 + am * 0.048 * Math.cos(phase * 2);
    actors.item('kit', 0, hip + 0.008, 0, 1, 0.52, 1, kit.shirt);
    actors.item('oval', 0, hip + 0.534, 0.047, 0.165, 0.115, 0.147, skin);
    actors.item('oval', 0, hip + 0.684, 0.064, 0.246, 0.31, 0.253, skin);
    actors.item('hair', 0, hip + 0.718, 0.057, 0.252, 0.284, 0.26, hair, -0.19);
    actors.item('oval', 0, hip + 0.651, -0.035, 0.221, 0.151, 0.101, hair, -0.2);
    actors.item('oval', 0, hip - 0.013, 0.007, 0.407, 0.19, 0.276, kit.shorts);
    actors.item('oval', 0, hip + 0.672, 0.192, 0.072, 0.065, 0.059, skin);
    for (const side of [-1, 1]) {
      actors.item('oval', side * 0.116, hip + 0.672, 0.058, 0.045, 0.076, 0.05, skin);
      const s = Math.sin(phase) * side;
      const thigh = am * 0.94 * s,
        knee = am * (0.4 + 0.86 * Math.max(0, -s));
      const hx = side * 0.115,
        ky = hip - 0.397 * Math.cos(thigh),
        kz = 0.397 * Math.sin(thigh);
      const ay = ky - 0.385 * Math.cos(thigh - knee),
        az = kz + 0.385 * Math.sin(thigh - knee);
      const splitY = hip + (ky - hip) * 0.6,
        splitZ = kz * 0.6;
      actors.segment(hx, hip + 0.055, 0, hx * 1.04, splitY, splitZ, 0.213, 0.22, kit.shorts, 'taper');
      actors.segment(hx * 1.04, splitY, splitZ, hx * 1.07, ky, kz, 0.155, 0.162, skin, 'taper');
      const sy = ky + (ay - ky) * 0.16,
        sz = kz + (az - kz) * 0.16;
      actors.segment(hx * 1.07, ky, kz, hx * 1.03, sy, sz, 0.138, 0.14, skin);
      actors.segment(hx * 1.03, sy, sz, hx, ay, az, 0.128, 0.14, kit.socks, 'taper');
      actors.segment(
        hx * 1.03,
        sy,
        sz,
        hx * 1.03,
        sy + (ay - sy) * 0.085,
        sz + (az - sz) * 0.085,
        0.135,
        0.145,
        kit.trim
      );
      const shoe = i % 4 === 0 ? '#ddcda7' : i % 4 === 2 ? '#bc7244' : '#262e31';
      actors.item(
        'oval',
        hx,
        Math.max(0.062, ay - 0.034),
        az + 0.065,
        0.149,
        0.125,
        0.277,
        shoe,
        -0.15 * am * s
      );

      const ax = side * 0.233,
        shoulder = hip + 0.468,
        swing = -0.75 * s * am - 0.12;
      const ex = side * (0.282 + 0.022 * am),
        ey = shoulder - 0.282 * Math.cos(swing),
        ez = 0.035 + 0.28 * Math.sin(swing);
      const fx = side * 0.271,
        fy = ey - 0.202 * Math.cos(swing + 0.5 + 0.65 * am),
        fz = ez + 0.219 * Math.sin(swing + 0.5 + 0.65 * am);
      const mx = (ex - ax) * 0.61 + ax,
        my = (ey - shoulder) * 0.61 + shoulder,
        mz = 0.036 + (ez - 0.036) * 0.61;
      actors.segment(ax, shoulder, 0.036, mx, my, mz, 0.172, 0.179, kit.shirt, 'taper');
      actors.segment(mx, my, mz, ex, ey, ez, 0.107, 0.117, skin, 'taper');
      actors.segment(ex, ey, ez, fx, fy, fz, 0.085, 0.096, skin, 'taper');
      actors.item(
        'oval',
        fx,
        fy - 0.042,
        fz + 0.012,
        0.094,
        0.125,
        0.086,
        i % 11 === 0 && i < 22 ? '#d4d8cb' : skin
      );
      // Narrow contrasting shoulders identify teams even from the gantry.
      actors.item('oval', side * 0.193, hip + 0.484, 0.032, 0.147, 0.045, 0.179, kit.trim);
    }
    if (i < 22) decals.place(i, rigM, hip);
    if (i === 23 || i === 24) {
      actors.segment(0.31, hip + 0.15, 0.13, 0.34, hip - 0.48, 0.22, 0.031, 0.031, '#3f4644');
      actors.item('box', 0.34, hip - 0.35, 0.12, 0.032, 0.22, 0.235, '#e99339', -0.1);
    }
    shadowM.makeScale(0.74 * size, 1, 0.53 * size);
    shadowM.setPosition(x, FIELD_Y + 0.008, z);
    shadow.setMatrixAt(i, shadowM);
  }
  function pose(t) {
    t = ((t % DURATION) + DURATION) % DURATION;
    const active = Math.floor(t / phaseLength),
      f = t / phaseLength - active,
      next = (active + 1) % possession.length;
    const from = possession[active][0],
      to = possession[next][0];
    for (let i = 0; i < 22; i++) {
      tactics.sample(i, t, states[i]);
      step[i] = tactics.stride(i, t);
    }
    const x0 = states[from][0],
      z0 = states[from][1],
      x1 = states[to][0],
      z1 = states[to][1];
    const travel = smooth(clamp((f - 0.48) / 0.52, 0, 1));
    const focusX = x0 + (x1 - x0) * travel,
      focusZ = z0 + (z1 - z0) * travel;
    const h = (t * TAU) / DURATION;
    for (let i = 22; i < 25; i++) {
      const a = states[i],
        k = i - 22;
      if (k === 0) {
        a[0] = 6 * Math.sin(h * 3) - 2;
        a[1] = 7 * Math.sin(h * 5 + 0.8);
        a[2] = ((6 * 3 * TAU) / DURATION) * Math.cos(h * 3);
        a[3] = ((7 * 5 * TAU) / DURATION) * Math.cos(h * 5 + 0.8);
      } else {
        const sign = k === 1 ? -1 : 1,
          ang = h * 3 + 0.52 + k * 1.8;
        a[0] = sign * 26 + 12 * Math.sin(ang);
        a[1] = sign * 34.83;
        a[2] = ((12 * 3 * TAU) / DURATION) * Math.cos(ang);
        a[3] = 0;
      }
      step[i] = h * (k === 0 ? 49 : 56) + i;
    }
    for (let i = 0; i < 25; i++) draw(i, t, focusX, focusZ);
    function foot(i) {
      const yaw = faces[i],
        forward = 0.49 + 0.12 * Math.sin(step[i] * 2),
        side = 0.09 * Math.cos(step[i]);
      return [
        states[i][0] + Math.sin(yaw) * forward + Math.cos(yaw) * side,
        states[i][1] + Math.cos(yaw) * forward - Math.sin(yaw) * side
      ];
    }
    const a = foot(from),
      b = foot(to);
    const bx = a[0] + (b[0] - a[0]) * travel,
      bz = a[1] + (b[1] - a[1]) * travel;
    const loft = active % 7 === 3 ? 1.55 : active % 5 === 2 ? 0.55 : 0.12;
    const ballY = FIELD_Y + 0.159 + Math.sin(travel * Math.PI) * loft;
    ball.position.set(bx, ballY, bz);
    ball.rotation.set(t * TAU * 0.8, t * TAU * 0.6, 0);
    shadowM.makeScale(0.3 + loft * 0.04, 1, 0.27 + loft * 0.04);
    shadowM.setPosition(bx, FIELD_Y + 0.008, bz);
    shadow.setMatrixAt(25, shadowM);
    shadow.instanceMatrix.needsUpdate = true;
    decals.flush();
    actors.flush();
  }
  pose(0);
  actors.finish();
  return pose;
}

export function buildMatch({ THREE: T, scene, renderer }) {
  const group = new T.Group();
  group.name = 'Match and playing surface';
  scene.add(group);
  const map = turfTexture(T, renderer);
  const turf = new T.Mesh(
    new T.PlaneGeometry(TURF_LENGTH, TURF_WIDTH),
    new T.MeshStandardMaterial({
      map,
      bumpMap: bladeRelief(T, renderer),
      bumpScale: 0.0035,
      roughness: 0.95,
      metalness: 0
    })
  );
  turf.rotation.x = -Math.PI / 2;
  turf.position.y = FIELD_Y;
  turf.receiveShadow = true;
  turf.name = 'Mown stadium turf';
  group.add(turf);
  const batch = banks(T, group);
  goalsAndBenches(T, group, batch);
  const wind = flags(T, group, batch);
  batch.finish();
  const play = matchPlayers(T, group);
  return (time) => {
    play(time);
    wind(time);
  };
}
