import { construction, seeded, graphic } from './construction.js';

// A single street behind the ground gives the island a scale reference on the reverse orbit.
export function buildDistrict({ THREE: T, scene }) {
  const c = construction(T, scene),
    { box, beam, add, matte, steel } = c,
    rand = seeded(18755);
  const windows = new T.MeshStandardMaterial({
    roughness: 0.26,
    metalness: 0.35,
    emissive: '#ffbb79',
    emissiveIntensity: 0.01
  });
  const streetLamps = new T.MeshStandardMaterial({
    roughness: 0.31,
    emissive: '#ffd4a4',
    emissiveIntensity: 0.01
  });
  const darkest = '#3e4544';
  box([0, -10.9, -66.5], [150, 21.8, 21.2], '#686963');
  box([0, -22.49, -66.5], [150, 1.35, 21.2], '#5d605d');
  box([0, -0.24, -66.5], [150, 0.44, 21.55], '#797c74');
  const soilMap = graphic(T, 1024, 224, (ctx, w, h) => {
    const img = ctx.createImageData(w, h),
      freq = new Float32Array(h);
    for (let j = 0; j < h; j++) freq[j] = (rand() - 0.5) * 8;
    for (let j = 0; j < h; j++)
      for (let i = 0; i < w; i++) {
        const y = j + 3.1 * Math.sin(i * 0.014) + 4.2 * Math.sin(i * 0.008 + j * 0.037);
        const r =
          (rand() - 0.5) * 20 +
          freq[Math.abs(Math.floor(y)) % h] +
          6 * Math.sin(y * 0.22) +
          3 * Math.sin(y * 0.86) +
          2 * Math.sin(i * 0.03);
        const d = 1 - j / h;
        const k = 4 * ((j / 32) % 1 < 0.03);
        img.data.set([89 + r + d * 21 - k, 85 + r + d * 17 - k, 75 + r + d * 14 - k, 255], (j * w + i) * 4);
      }
    ctx.putImageData(img, 0, 0);
  });
  const strata = new T.MeshStandardMaterial({ map: soilMap, roughness: 1 });
  function slice(x, z, w, rot) {
    const m = new T.Mesh(new T.PlaneGeometry(w, 21.6), strata);
    m.position.set(x, -11, z);
    m.rotation.y = rot;
    m.receiveShadow = true;
    scene.add(m);
  }
  slice(0, -77.115, 150, Math.PI);
  slice(75.01, -66.5, 21.2, Math.PI / 2);
  slice(-75.01, -66.5, 21.2, -Math.PI / 2);
  box([0, 0.035, -61.12], [149, 0.12, 6.07], '#52595a');
  for (const z of [-64.25, -57.97]) box([0, 0.14, z], [149, 0.29, 0.45], '#c2beb3');
  for (let x = -71; x < 74; x += 6) box([x, 0.106, -61.1], [2.7, 0.02, 0.15], '#c6c6aa');
  for (const x of [-62, 44])
    for (let z = -63.7; z < -58; z += 0.93) box([x, 0.12, z], [2.2, 0.02, 0.5], '#c7c3b4');
  const envelope = ['#916d57', '#8b7e6d', '#a89177', '#765e50', '#807f72', '#966c53'];
  const wood = ['#c4b19b', '#b8b9a7', '#aa9e8b'];
  const coolWindows = new T.MeshStandardMaterial({
    roughness: 0.27,
    metalness: 0.32,
    emissive: '#c4ddd8',
    emissiveIntensity: 0.01
  });
  const stoneWare = new T.MeshStandardMaterial({ roughness: 0.93 });
  const brick = graphic(T, 256, 128, (g, w, h) => {
    g.fillStyle = '#9c9a91';
    g.fillRect(0, 0, w, h);
    for (let row = 0; row < 16; row++)
      for (let col = -1; col < 9; col++) {
        const q = Math.round(207 + rand() * 38);
        g.fillStyle = 'rgb(' + q + ',' + (q - 3) + ',' + (q - 8) + ')';
        g.fillRect(col * 32 + (row % 2) * 16, row * 8, 30.9, 7.3);
      }
  });
  brick.wrapS = brick.wrapT = T.RepeatWrapping;
  stoneWare.onBeforeCompile = (sh) => {
    sh.uniforms.brickMap = { value: brick };
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec2 wallUv;')
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
      vec3 b=(instanceMatrix*vec4(position,1.)).xyz;
      wallUv=vec2(abs(normal.x)>.6?b.z:b.x,b.y)*vec2(.32,.52);`
      );
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec2 wallUv;uniform sampler2D brickMap;')
      .replace(
        '#include <color_fragment>',
        '#include <color_fragment>\ndiffuseColor.rgb*=.52+.52*texture2D(brickMap,wallUv).rgb;'
      );
  };
  const paneDull = new T.MeshStandardMaterial({ color: '#ffffff', roughness: 0.26, metalness: 0.41 });
  function house(x, z, w, d, floors, i) {
    const h = floors * 2.52 + 0.5,
      wall = envelope[i % envelope.length],
      trim = wood[i % 3];
    box([x, h / 2, z], [w, h, d], wall, stoneWare);
    for (const f of [0, 1]) {
      const sign = f ? 1 : -1,
        face = z + sign * (d / 2 + 0.041),
        columns = Math.floor(w / 2.15),
        spacing = w / columns;
      for (let level = 0; level < floors; level++) {
        const yy = level * 2.52 + 1.64;
        for (let j = 0; j < columns; j++) {
          const cx = x - w / 2 + spacing * (j + 0.5);
          box([cx, yy, face], [1.37, 1.65, 0.15], trim);
          const lit = rand() > 0.51,
            winCol = lit ? '#a6a599' : ['#465155', '#3c484a', '#515957'][Math.floor(rand() * 3)];
          box(
            [cx, yy + 0.01, face + sign * 0.082],
            [1.09, 1.39, 0.065],
            winCol,
            lit ? (rand() > 0.73 ? coolWindows : windows) : paneDull
          );
          box([cx, yy + 0.11, face + sign * 0.127], [1.13, 0.075, 0.071], '#485355', steel);
          box([cx, yy, face + sign * 0.126], [0.057, 1.43, 0.063], '#55605e', steel);
          if (lit && rand() > 0.45)
            box([cx, yy + 0.51, face + sign * 0.125], [1.07, 0.22 + rand() * 0.38, 0.045], '#b3ac98');
          if (level > 0 && i % 3 === 1 && j % 2 === 1) {
            box([cx, yy - 0.77, face + sign * 0.44], [1.95, 0.17, 1.02], trim);
            box([cx, yy - 0.16, face + sign * 0.91], [1.94, 0.076, 0.075], '#586460', steel);
            for (const u of [-0.9, -0.6, -0.3, 0, 0.3, 0.6, 0.9])
              box([cx + u, yy - 0.44, face + sign * 0.91], [0.042, 0.61, 0.042], '#626c67', steel);
          }
          box([cx, yy - 0.84, face + sign * 0.105], [1.51, 0.13, 0.33], trim);
        }
        if (level === 0 || level === floors - 1)
          box([x, (level + 1) * 2.52 + 0.18, face], [w + 0.16, 0.18, 0.26], trim);
      }
    }
    box([x, h + 0.02, z], [w + 0.26, 0.28, d + 0.27], '#a9a79a');
    box([x, h + 0.2, z], [w - 0.18, 0.15, d - 0.21], '#686c67');
    for (const sign of [-1, 1]) {
      box([x, h + 0.37, z + sign * (d / 2 - 0.15)], [w, 0.33, 0.18], '#b0ac9e');
      box([x + sign * (w / 2 - 0.12), h + 0.37, z], [0.18, 0.33, d], '#b0ac9e');
    }
    for (const sign of [-1, 1]) {
      const sideX = x + sign * (w * 0.5 + 0.036);
      for (let fl = 0; fl < floors; fl++)
        for (const u of [-0.24, 0.24]) {
          const yy = fl * 2.52 + 1.59,
            zz = z + d * u;
          box([sideX, yy, zz], [0.13, 1.51, 1.07], trim);
          box(
            [sideX + sign * 0.068, yy, zz],
            [0.035, 1.28, 0.83],
            '#4a5354',
            rand() > 0.67 ? windows : paneDull
          );
        }
      beam(
        [x + sign * (w / 2 - 0.21), 0.2, z - d / 2 - 0.11],
        [x + sign * (w / 2 - 0.21), h - 0.02, z - d / 2 - 0.11],
        0.14,
        '#69726a',
        steel
      );
    }
    if (i % 4 === 0) {
      // A folded metal roof and chimney pots distinguish the older row houses.
      const pitch = 0.27,
        half = d * 0.5 + 0.15,
        rise = half * Math.tan(pitch);
      for (const sign of [-1, 1]) {
        box(
          [x, h + 0.45 + rise / 2, z + (sign * half) / 2],
          [w + 0.32, 0.13, half / Math.cos(pitch)],
          '#555f60',
          steel,
          [sign * pitch, 0, 0]
        );
        for (let u = -w / 2 + 0.18; u < w / 2; u += 0.6) {
          beam([x + u, h + 0.53 + rise, z], [x + u, h + 0.53, z + sign * half], 0.041, '#88918a', steel);
        }
      }
      for (const u of [-w * 0.39, w * 0.4])
        box([x + u, h + 1.2, z + 0.3], [0.68, 2.35, 0.84], '#876c59', stoneWare);
    }
    const units = i % 4 === 0 ? 0 : Math.max(1, Math.floor(w / 4.5));
    for (let j = 0; j < units; j++) {
      const cx = x + (rand() - 0.5) * w * 0.72,
        cz = z + (rand() - 0.5) * d * 0.58;
      box([cx, h + 0.62, cz], [1.6, 1, 1.25], '#8c9690', steel);
      for (let s = -0.6; s <= 0.65; s += 0.24)
        box([cx + s, h + 1.14, cz], [0.09, 0.03, 1.04], darkest, steel);
      if (j % 2 === 0) box([cx + 1.45, h + 0.93, cz], [0.57, 1.63, 0.62], '#8a715e');
    }
    if (i % 3 === 1) {
      const zz = z + d / 2 + 0.67;
      box(
        [x, 2.55, zz],
        [w - 0.21, 0.22, 1.35],
        ['#b7ad8a', '#8f6658', '#71877f'][i % 3],
        matte,
        [-0.13, 0, 0]
      );
    }
  }
  const lots = [
    [-67, 11, 4],
    [-55, 11.5, 6],
    [-41, 12.5, 5],
    [-22, 15.6, 8],
    [-6.7, 12.6, 6],
    [7.7, 13, 4],
    [28, 14.3, 3],
    [42.6, 12.7, 6],
    [58.4, 13.2, 7],
    [69.2, 6.75, 5]
  ];
  lots.forEach(([x, w, f], i) => house(x, -70.63, w, 8.1 - rand() * 1.4, f, i));
  // Sculpt high-frequency leaf clusters around a deciduous crown and bake shade into its underside.
  const leafGeo = new T.IcosahedronGeometry(1, 2),
    p = leafGeo.attributes.position,
    leafCols = [];
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i),
      y = p.getY(i),
      z = p.getZ(i);
    const jitter =
      1 + 0.09 * Math.sin(x * 19 + z * 12) * Math.cos(y * 27 - z * 6) + 0.048 * Math.sin(y * 34 + x * 72);
    p.setXYZ(i, x * jitter, y * jitter, z * jitter);
    const l = 0.71 + 0.23 * y + 0.08 * Math.sin(x * 93 + z * 49 + y * 130);
    leafCols.push(l * 0.98, l, l * 0.87);
  }
  leafGeo.setAttribute('color', new T.Float32BufferAttribute(leafCols, 3));
  leafGeo.computeVertexNormals();
  const leaves = new T.MeshStandardMaterial({ vertexColors: true, roughness: 1 });
  const greens = ['#5e6e40', '#6b7843', '#647444', '#758452', '#56653a', '#74814f'];
  function tree(x, z, s) {
    box([x, 0.13, z], [2.1, 0.18, 1.8], '#686b60');
    beam([x, 0.13, z], [x + 0.12, 4.3 * s, z], 0.38 * s, '#686251', matte);
    for (let j = 0; j < 11; j++) {
      const a = rand() * Math.PI * 2,
        r = rand() * 1.9 * s,
        dx = Math.cos(a) * r,
        dz = Math.sin(a) * r,
        y = (4.8 + rand() * 1.7) * s,
        rr = (1.1 + rand() * 0.65) * s;
      if (j < 5) beam([x, 2.4 * s, z], [x + dx, y, z + dz], 0.18 * s, '#655d4b', matte);
      add(
        leafGeo,
        leaves,
        greens[Math.floor(rand() * greens.length)],
        [x + dx, y, z + dz],
        [rr, rr * (1 + rand() * 0.32), rr],
        [0, a, 0]
      );
    }
  }
  for (const x of [-70, -45, -29, -14, 2, 20, 36, 52, 68]) tree(x, -57, 0.78 + rand() * 0.25);
  for (const x of [-48, 17.4]) tree(x, -66, 0.87);
  const poolTex = graphic(T, 128, 128, (g, w, h) => {
    const grad = g.createRadialGradient(64, 64, 0, 64, 64, 64);
    grad.addColorStop(0, '#ffd5a0b8');
    grad.addColorStop(0.45, '#ffc48367');
    grad.addColorStop(1, '#ffc48300');
    g.fillStyle = grad;
    g.fillRect(0, 0, w, h);
  });
  const poolMat = new T.MeshBasicMaterial({
    map: poolTex,
    transparent: true,
    opacity: 0,
    blending: T.AdditiveBlending,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -1
  });
  const poolGeo = new T.PlaneGeometry(9, 6);
  for (let x = -70; x < 75; x += 17) {
    const pool = new T.Mesh(poolGeo, poolMat);
    pool.rotation.x = -Math.PI / 2;
    pool.position.set(x + 0.14, 0.13, -61.1);
    scene.add(pool);
    beam([x, 0.1, -63.5], [x, 4.8, -63.5], 0.13, '#687475', steel);
    beam([x, 4.8, -63.5], [x + 0.14, 5, -62.15], 0.13, '#687475', steel);
    box([x + 0.14, 4.93, -62.02], [0.47, 0.19, 0.8], '#697170', steel);
    box([x + 0.14, 4.812, -62.02], [0.37, 0.05, 0.67], '#e7d8a8', streetLamps);
  }
  for (const [x, z] of [
    [-49, -59.1],
    [-33, -59.2],
    [10, -59.23],
    [52, -59.2],
    [29, -63.05],
    [63, -62.95],
    [-15, -63.02]
  ]) {
    const shade = ['#bfc1b2', '#a3694b', '#66868b', '#44525c', '#927567'][Math.floor(rand() * 5)];
    box([x, 0.65, z], [3.8, 0.76, 1.65], shade, steel);
    box([x + 0.12, 1.2, z], [2.13, 0.57, 1.43], '#43565c', paneDull);
    box([x + 0.12, 1.51, z], [1.85, 0.08, 1.4], shade, steel);
    for (const j of [-1, 1])
      for (const k of [-1, 1])
        add(
          c.round,
          matte,
          '#30312e',
          [x + j * 1.18, 0.4, z + k * 0.77],
          [0.71, 0.19, 0.71],
          [Math.PI / 2, 0, 0]
        );
  }
  c.finish();
  return (t, n) => {
    windows.emissiveIntensity = 0.004 + n * 0.96;
    coolWindows.emissiveIntensity = 0.004 + n * 0.7;
    poolMat.opacity = n * 0.2;
    streetLamps.emissiveIntensity = 0.03 + n * 4;
  };
}
