// Architectural section, drawn in metres. Each repeated solid shares an instance batch.
export function buildSection({ THREE: T, scene }) {
  const root = new T.Group();
  root.name = 'Stadium substructure';
  scene.add(root);
  const tau = Math.PI * 2;
  let seed = 285726;
  function random() {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  }
  const pick = (a) => a[Math.floor(random() * a.length)];
  const boxGeo = new T.BoxGeometry(1, 1, 1);
  const tubeGeo = new T.CylinderGeometry(0.5, 0.5, 1, 12);
  const sphereGeo = new T.SphereGeometry(0.5, 8, 6);
  const slab = new T.MeshStandardMaterial({ color: 0xffffff, roughness: 0.89, metalness: 0.025 });
  const satin = new T.MeshStandardMaterial({
    color: 0xffffff,
    roughness: 0.43,
    metalness: 0.21,
    emissive: 0x080707
  });
  const silver = new T.MeshStandardMaterial({
    color: 0xffffff,
    roughness: 0.4,
    metalness: 0.55,
    emissive: 0x060707
  });
  const darkGlass = new T.MeshStandardMaterial({
    color: 0xffffff,
    roughness: 0.19,
    metalness: 0.44,
    emissive: 0x0c1516
  });
  const fabric = new T.MeshStandardMaterial({ color: 0xffffff, roughness: 0.98, emissive: 0x100c09 });
  const light = new T.MeshBasicMaterial({ color: 0xffffff });
  const materials = { slab, satin, silver, darkGlass, fabric, light };
  // Tiny irregularities retain consistent size across the many differently sized floorplates.
  const noise = new Uint8Array(128 * 128 * 4);
  for (let i = 0; i < noise.length; i += 4) {
    const value = 165 + Math.floor(random() * 88);
    noise[i] = noise[i + 1] = noise[i + 2] = value;
    noise[i + 3] = 255;
  }
  const aggregate = new T.DataTexture(noise, 128, 128);
  aggregate.wrapS = aggregate.wrapT = T.RepeatWrapping;
  aggregate.magFilter = T.LinearFilter;
  aggregate.minFilter = T.LinearMipmapLinearFilter;
  aggregate.generateMipmaps = true;
  aggregate.needsUpdate = true;
  const galleryNight = { value: 0 };
  function interiorShader(shader, grain) {
    shader.uniforms.aggregateMap = { value: aggregate };
    shader.uniforms.galleryNight = galleryNight;
    shader.vertexShader = 'varying vec3 vAggregatePos;\n' + shader.vertexShader;
    shader.vertexShader = shader.vertexShader.replace(
      '#include <project_vertex>',
      `
      vec4 sectionPosition=vec4(transformed,1.0);
      #ifdef USE_INSTANCING
      sectionPosition=instanceMatrix*sectionPosition;
      #endif
      vAggregatePos=(modelMatrix*sectionPosition).xyz;
      #include <project_vertex>`
    );
    shader.fragmentShader =
      'varying vec3 vAggregatePos;uniform float galleryNight;uniform sampler2D aggregateMap;\n' +
      shader.fragmentShader;
    // Baked-style area light spill inside each open storey, computed in building space.
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <emissivemap_fragment>',
      `
      #include <emissivemap_fragment>
      vec3 sp=vAggregatePos;
      float band=sp.y> -7.15 ? 41.9 : (sp.y> -14.5 ? 48.2 : 53.8);
      float endWall=sp.y> -7.15 ? 75.2 : 78.8;
      float frontF=exp(-.034*(sp.z-band)*(sp.z-band));
      float eastF=exp(-.031*(sp.x-endWall)*(sp.x-endWall));
      float frontSlot=mod(sp.x+3.2,7.3)-3.65;
      float endSlot=mod(sp.z+1.1,8.1)-4.05;
      float lum=max(frontF*exp(-.061*frontSlot*frontSlot),eastF*exp(-.054*endSlot*endSlot));
      float room=step(sp.y,-.35);
      vec3 lampTint=sp.y> -14.5?vec3(1.,.64,.33):vec3(.98,.84,.62);
      float ceiling=sp.y> -7.15 ? -.95 : (sp.y> -14.5 ? -8.05 : -15.42);
      vec3 lamp=frontF>eastF ? vec3(-frontSlot,ceiling-sp.y,band-sp.z) : vec3(endWall-sp.x,ceiling-sp.y,-endSlot);
      float incidence=.27+.94*max(0.,dot(inverseTransformDirection(normal,viewMatrix),normalize(lamp+vec3(.001))));
      totalEmissiveRadiance+=room*lampTint*diffuseColor.rgb*lum*incidence*(.16+.73*galleryNight);`
    );
    if (grain)
      shader.fragmentShader = shader.fragmentShader.replace(
        '#include <color_fragment>',
        `
      #include <color_fragment>
      vec2 aggregateUv=vec2(vAggregatePos.x+vAggregatePos.z*.72,vAggregatePos.y+vAggregatePos.z*.81);
      diffuseColor.rgb*=.64+.42*texture2D(aggregateMap,aggregateUv*.38).r+.09*texture2D(aggregateMap,aggregateUv*.038).r;`
      );
  }
  slab.onBeforeCompile = (shader) => interiorShader(shader, true);
  for (const mat of [satin, silver, darkGlass, fabric])
    mat.onBeforeCompile = (shader) => interiorShader(shader, false);
  const geometries = { box: boxGeo, tube: tubeGeo, ball: sphereGeo };
  const batches = new Map(),
    moving = [];
  const color = new T.Color(),
    dummy = new T.Object3D(),
    ident = new T.Matrix4();
  function transform(x, y, z, sx, sy, sz, rx = 0, ry = 0, rz = 0) {
    dummy.position.set(x, y, z);
    dummy.scale.set(sx, sy, sz);
    dummy.rotation.set(rx, ry, rz, 'YXZ');
    dummy.updateMatrix();
    return dummy.matrix.clone();
  }
  const frame = (x, y, z, a = 0) => transform(x, y, z, 1, 1, 1, 0, a, 0);
  function part(group, shape, mat, x, y, z, sx, sy, sz, tint, rx = 0, ry = 0, rz = 0) {
    const key = shape + mat + (group && group.parts ? 'Moving' : '');
    let batch = batches.get(key);
    if (!batch) {
      batch = { shape, mat, items: [] };
      batches.set(key, batch);
    }
    const local = transform(x, y, z, sx, sy, sz, rx, ry, rz);
    const anim = group && group.parts;
    const matrix = (anim ? group.matrix : group || ident).clone().multiply(local);
    const index = batch.items.length;
    batch.items.push({ matrix, tint });
    if (anim) group.parts.push({ local, batch, index });
  }
  function box(g, x, y, z, w, h, d, c, mat = 'satin', ry = 0, rx = 0, rz = 0) {
    part(g, 'box', mat, x, y, z, w, h, d, c, rx, ry, rz);
  }
  function tube(g, x, y, z, d, h, c, rx = 0, rz = 0, mat = 'silver') {
    part(g, 'tube', mat, x, y, z, d, h, d, c, rx, 0, rz);
  }
  function ball(g, x, y, z, w, h, d, c) {
    part(g, 'ball', 'fabric', x, y, z, w, h, d, c);
  }
  function movingGroup(path) {
    const g = { parts: [], matrix: new T.Matrix4(), path };
    moving.push(g);
    return g;
  }
  const concrete = 0xb9aca0,
    endgrain = 0x9a928a,
    darkSteel = 0x323b3e,
    oak = 0xb47744;
  // Cut plates have chamfered outer corners and a thin screed line at each sawn edge.
  function floorPlate(y, h, right, front, tint, top) {
    const left = -78,
      back = -56,
      chamfer = 4;
    const corners = [
      [left + chamfer, back],
      [right - chamfer, back],
      [right, back + chamfer],
      [right, front - chamfer],
      [right - chamfer, front],
      [left + chamfer, front],
      [left, front - chamfer],
      [left, back + chamfer]
    ];
    function extrude(bottom, height, col) {
      const profile = new T.Shape(corners.map((p) => new T.Vector2(p[0], -p[1])));
      profile.closePath();
      const geo = new T.ExtrudeGeometry(profile, { depth: height, bevelEnabled: false });
      geo.rotateX(-Math.PI / 2);
      geo.translate(0, bottom, 0);
      const cols = new Float32Array(geo.attributes.position.count * 3);
      color.setHex(col);
      for (let i = 0; i < cols.length; i += 3) color.toArray(cols, i);
      geo.setAttribute('color', new T.BufferAttribute(cols, 3));
      const mat = slab.clone();
      mat.vertexColors = true;
      mat.onBeforeCompile = slab.onBeforeCompile;
      const mesh = new T.Mesh(geo, mat);
      mesh.receiveShadow = true;
      mesh.castShadow = true;
      root.add(mesh);
    }
    extrude(y - h, h - 0.085, tint);
    extrude(y - 0.085, 0.085, top);
    box(
      null,
      (right + left) / 2,
      y - h + 0.12,
      front + 0.012,
      right - left - 8,
      0.105,
      0.032,
      0x665e55,
      'slab'
    );
    box(
      null,
      right + 0.012,
      y - h + 0.12,
      (front + back) / 2,
      0.032,
      0.105,
      front - back - 8,
      0x665e55,
      'slab'
    );
  }
  floorPlate(-22.25, 1.28, 85, 63, 0x898781, 0x636a69);
  floorPlate(-14.45, 0.68, 82.4, 56.6, endgrain, 0xc4af91);
  floorPlate(-7.1, 0.68, 79.8, 50.4, endgrain, 0xc7bbae);
  floorPlate(-0.1, 0.88, 78, 44.0, concrete, 0xb3aaa1);
  // Foundation's blind rear and off-side elevations carry retaining-wall formwork.
  box(null, 0, -11.55, -55.65, 147, 21.4, 0.55, 0x7d817d, 'slab');
  box(null, -77.65, -11.55, 0, 0.55, 21.4, 104, 0x737a75, 'slab');
  for (let x = -70; x <= 71; x += 5) {
    box(null, x, -11.55, -55.96, 0.055, 21.2, 0.03, 0x5c6766, 'slab');
    for (const y of [-18, -12, -6]) box(null, x + 1.6, y, -56.01, 0.12, 0.12, 0.09, 0x535c59, 'silver');
  }
  for (const y of [-20, -14.5, -7.1, -2.2]) {
    box(null, 0, y, -55.98, 146, 0.1, 0.04, 0x525b5b, 'slab');
    box(null, -77.96, y, -1, 0.04, 0.1, 101, 0x535a57, 'slab');
  }
  // Stadium ends rest on two deep transfer beams, recessed behind the open galleries.
  for (const side of [-1, 1]) {
    box(null, side * 64, -0.48, 48.15, 23, 0.78, 8.3, concrete, 'slab');
    for (const x of [side * 54, side * 66, side * 73])
      box(null, x, -3.85, 49.9, 0.85, 6.7, 0.88, 0xa69b8c, 'slab');
  }
  const labels = [];
  const signs = document.createElement('canvas');
  signs.width = 2048;
  signs.height = 2048;
  const painter = signs.getContext('2d');
  const signTemplates = new Map();
  function sign(g, x, y, z, w, h, title, bg, fg = '#fff3d8', kind = 'word') {
    const signature = [title, bg, fg, kind].join('|');
    let idx = signTemplates.get(signature);
    if (idx === undefined) {
      idx = signTemplates.size;
      signTemplates.set(signature, idx);
      const col = idx % 4,
        row = Math.floor(idx / 4),
        px = col * 512,
        py = row * 128;
      painter.save();
      painter.translate(px, py);
      painter.fillStyle = bg;
      painter.fillRect(0, 0, 512, 128);
      painter.fillStyle = fg;
      if (kind === 'menu') {
        painter.textAlign = 'left';
        painter.font = 'bold 20px sans-serif';
        painter.fillText(title, 18, 28);
        painter.fillRect(18, 37, 475, 2);
        const words = ['HOUSE SPECIAL', 'DOUBLE STACK', 'FRIES', 'SODA', 'ESPRESSO', 'WATER'];
        for (let j = 0; j < 6; j++) {
          const ox = (j % 2) * 248 + 18,
            oy = Math.floor(j / 2) * 22 + 61;
          painter.font = 'bold 15px sans-serif';
          painter.fillText(words[j], ox, oy);
          painter.font = '14px monospace';
          painter.fillText(['12', '15', '6', '4', '3', '3'][j], ox + 182, oy);
        }
      } else if (kind === 'section') {
        painter.font = 'bold 64px sans-serif';
        painter.textAlign = 'left';
        painter.fillText(title, 22, 86, 468);
        painter.fillRect(22, 14, 98, 5);
      } else {
        painter.textAlign = 'center';
        painter.textBaseline = 'middle';
        painter.font = '900 79px Arial, sans-serif';
        painter.fillText(title, 256, 69, 478);
        painter.fillRect(12, 9, 488, 3);
        painter.fillRect(12, 116, 488, 3);
      }
      painter.restore();
    }
    const matrix = (g || ident).clone().multiply(frame(x, y, z));
    labels.push({
      matrix,
      w: kind === 'word' ? Math.min(w, h * Math.max(1.5, title.length * 0.65)) : w,
      h,
      idx
    });
  }
  function buildSignMesh() {
    const vertices = [],
      uv = [],
      indices = [];
    for (const { idx, matrix, w, h } of labels) {
      const i = vertices.length / 3;
      for (const [sx, sy] of [
        [-1, -1],
        [1, -1],
        [1, 1],
        [-1, 1]
      ]) {
        const p = new T.Vector3((sx * w) / 2, (sy * h) / 2, 0).applyMatrix4(matrix);
        vertices.push(p.x, p.y, p.z);
        uv.push(
          ((idx % 4) * 512 + (sx < 0 ? 1 : 511)) / 2048,
          1 - (Math.floor(idx / 4) * 128 + (sy < 0 ? 127 : 1)) / 2048
        );
      }
      indices.push(i, i + 1, i + 2, i, i + 2, i + 3);
    }
    const geo = new T.BufferGeometry();
    geo.setAttribute('position', new T.Float32BufferAttribute(vertices, 3));
    geo.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
    geo.setIndex(indices);
    const tex = new T.CanvasTexture(signs);
    tex.colorSpace = T.SRGBColorSpace;
    tex.anisotropy = 4;
    const mesh = new T.Mesh(geo, new T.MeshBasicMaterial({ map: tex, color: 0xf6ecde }));
    root.add(mesh);
  }
  // Soft pools of light and contact shadows under wheels and benches.
  const patches = { warm: [], shade: [] };
  function patch(kind, g, x, y, z, w, d, opacity) {
    patches[kind].push({ matrix: (g || ident).clone().multiply(transform(x, y, z, w, 1, d)), opacity });
  }
  function buildPatches() {
    const cv = document.createElement('canvas');
    cv.width = cv.height = 96;
    const c = cv.getContext('2d'),
      grad = c.createRadialGradient(48, 48, 1, 48, 48, 48);
    grad.addColorStop(0, '#ffffff');
    grad.addColorStop(0.42, 'rgba(255,255,255,.70)');
    grad.addColorStop(1, 'rgba(255,255,255,0)');
    c.fillStyle = grad;
    c.fillRect(0, 0, 96, 96);
    const tex = new T.CanvasTexture(cv);
    const geo = new T.PlaneGeometry(1, 1);
    geo.rotateX(-Math.PI / 2);
    for (const [kind, items] of Object.entries(patches)) {
      const mat = new T.MeshBasicMaterial({
        map: tex,
        transparent: true,
        depthWrite: false,
        opacity: kind === 'warm' ? 0.17 : 0.36,
        color: kind === 'warm' ? 0xffbd72 : 0x161714,
        blending: kind === 'warm' ? T.AdditiveBlending : T.NormalBlending
      });
      const mesh = new T.InstancedMesh(geo, mat, items.length);
      items.forEach((p, i) => mesh.setMatrixAt(i, p.matrix));
      root.add(mesh);
    }
  }
  // Rounded shoulder lines and a subtly tapered waist break up the pedestrian silhouettes.
  geometries.coat = new T.CylinderGeometry(0.5, 0.435, 1, 10);
  const clothes = [0x343631, 0x345e67, 0xb75945, 0xd6cbb4, 0xa23536, 0x554d56, 0x688078, 0xe1aa53];
  const skins = [0xd5a889, 0xab795e, 0x79503b, 0xe4bea0, 0xb68464, 0x815a44];
  const hair = [0x413428, 0x2b2824, 0x9b7955, 0x6b4834, 0xc09a6b];
  function person(g, offx, offy, offz, shirt, scale = 1, walk = false) {
    const s = scale,
      skin = pick(skins),
      trousers = pick([0x353639, 0x333f48, 0x5b5146, 0x857e70]),
      stride = 0;
    function swing(direction, pivot) {
      if (!walk) return;
      const item = g.parts[g.parts.length - 1];
      item.direction = direction;
      item.pivotY = pivot * s;
    }
    const p = (x, y, z, w, h, d, c, mat = 'fabric', rz = 0, rx = 0) =>
      box(g, offx + x * s, offy + y * s, offz + z * s, w * s, h * s, d * s, c, mat, 0, rx, rz);
    for (const k of [-1, 1]) {
      p(k * 0.112, 0.485, k * stride, 0.166, 0.77, 0.215, trousers, 'fabric', 0, k * stride * 0.6);
      swing(k, 0.88);
      p(k * 0.115, 0.1, k * stride + 0.047, 0.183, 0.14, 0.29, 0x333436);
      swing(k, 0.88);
    }
    part(g, 'coat', 'fabric', offx, offy + 1.12 * s, offz, 0.53 * s, 0.63 * s, 0.34 * s, shirt);
    if (random() < 0.21) {
      p(0, 1.18, -0.185, 0.3, 0.41, 0.16, pick([0x49463c, 0x697573, 0x785043]));
    }
    for (const k of [-1, 1]) {
      p(k * 0.277, 1.195, k * stride * -0.5, 0.14, 0.33, 0.18, shirt, 'fabric', k * 0.08, -k * stride);
      swing(-k, 1.36);
      p(k * 0.282, 0.972, k * stride * -0.8, 0.12, 0.22, 0.145, skin, 'fabric', k * 0.05, -k * stride);
      swing(-k, 1.36);
    }
    ball(g, offx, offy + 1.615 * s, offz, 0.316 * s, 0.394 * s, 0.32 * s, skin);
    p(0, 1.765, -0.014, 0.3, 0.135, 0.293, pick(hair));
  }
  function walkingPerson(base, x, z, range, phase, period) {
    const local = new T.Matrix4();
    const g = movingGroup((t, out) => {
      const a = (t / period) * tau + phase,
        dx = Math.cos(a) * range,
        dz = 0.52 * Math.sin(a);
      // Elliptical end turns keep velocity and heading continuous on the return.
      const cycles = Math.round(range * 3.6);
      const angle = cycles * (a - 0.18 * Math.sin(2 * a));
      g.gait = 0.43 * Math.sin(angle);
      dummy.position.set(x + dx, 0.027 * Math.cos(2 * angle), z + dz);
      dummy.rotation.set(0, Math.atan2(-Math.sin(a) * range, 0.52 * Math.cos(a)), 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      local.copy(dummy.matrix);
      out.multiplyMatrices(base, local);
    });
    person(g, 0, 0, 0, pick(clothes), 0.91 + random() * 0.17, true);
  }
  function structuralBay(g, x, w, depth = 5.5) {
    for (const xx of [x - w * 0.5 + 0.25, x + w * 0.5 - 0.25]) {
      box(g, xx, 2.95, 4.85, 0.49, 5.9, 0.54, 0xb4a99a, 'slab');
      box(g, xx, 0.34, 4.85, 0.52, 0.66, 0.57, 0x655d53, 'slab');
    }
    box(g, x, 5.89, 4.85, w, 0.31, 0.65, 0xaf9e89, 'slab');
    box(g, x, 5.7, 4.48, w - 0.6, 0.07, 0.095, 0xe0bb89, 'light');
    box(g, x, 5.89, depth - 0.09, w - 0.5, 0.16, 0.2, 0x6b6d62, 'silver');
  }
  const frontCon = frame(0, -7.1, 40.7),
    rightCon = frame(74.25, -7.1, 0, Math.PI / 2);
  const stalls = [
    ['EMBER GRILL', '#872f24', 0xaa4734, 0xc96540],
    ['NORTH PIER', '#215157', 0x305a58, 0x48807d],
    ['KETTLE CORN', '#b48435', 0xb68d58, 0xd2a657],
    ['PRESS COFFEE', '#443b35', 0x5a493b, 0x996e4f],
    ['SLICE CLUB', '#943a2e', 0x923b32, 0xc75b41]
  ];
  function concession(g, x, w, idx) {
    const [title, bg, paint, accent] = stalls[idx % stalls.length];
    box(g, x, 2.83, -0.4, w, 5.66, 0.56, 0xcfb68f, 'slab');
    box(g, x, 0.59, 1.08, w - 0.1, 1.18, 2.4, paint);
    box(g, x, 0.58, 2.315, w - 0.35, 1.03, 0.085, accent);
    for (let dx = -w * 0.5 + 0.52; dx < w * 0.5 - 0.25; dx += 0.4)
      box(g, x + dx, 0.58, 2.37, 0.05, 0.94, 0.06, 0x84573d, 'slab');
    box(g, x, 1.21, 1.88, w + 0.05, 0.13, 1.38, 0xd6c7aa, 'silver');
    box(g, x, 4.15, 1.24, w + 0.16, 0.85, 2.73, paint);
    box(g, x, 3.71, 2.57, w, 0.065, 0.09, 0xffdb9f, 'light');
    sign(g, x, 4.17, 2.62, w * 0.92, 0.77, title, bg);
    const count = Math.max(2, Math.floor(w / 4.8));
    for (let j = 0; j < count; j++) {
      const xx = x + ((j - (count - 1) / 2) * (w - 0.55)) / count;
      sign(
        g,
        xx,
        2.76,
        -0.067,
        (w - 1.1) / count - 0.22,
        0.68,
        'GAME DAY MENU',
        '#2c302e',
        '#fae2b7',
        'menu'
      );
      box(g, xx - 0.8, 1.36, 2.2, 0.48, 0.17, 0.36, 0x2e3430);
      box(g, xx - 0.8, 1.56, 2.18, 0.42, 0.24, 0.12, 0x4e5e55, 'darkGlass', 0, -0.18);
      for (let k = 0; k < 3; k++)
        tube(g, xx + 0.14 * k, 1.41, 2.12, 0.111, 0.29, k % 2 ? 0xc94429 : 0xf0b34a, 0, 0, 'satin');
      patch('warm', g, xx, 0.028, 2.25, 4.0, 3.4, 1);
      if (idx === 3) {
        // Two chromed group heads, boiler, stacked cups and a small grinder.
        box(g, xx + 0.75, 1.58, 1.82, 0.79, 0.61, 0.5, 0x56625e, 'silver');
        box(g, xx + 0.75, 1.77, 2.04, 0.72, 0.14, 0.16, 0xaeb6a7, 'silver');
        for (const d of [-0.16, 0.16]) tube(g, xx + 0.75 + d, 1.62, 2.08, 0.082, 0.15, 0xb6baad);
        tube(g, xx + 1.38, 1.47, 1.78, 0.28, 0.33, 0x676258);
        tube(g, xx + 1.38, 1.75, 1.78, 0.31, 0.24, 0x4e3a2d);
      } else if (idx === 2) {
        // Popcorn warmer, with a bright enamel canopy and a textured bin.
        box(g, xx + 0.82, 1.36, 1.82, 0.99, 0.18, 0.59, 0xad5134);
        box(g, xx + 0.82, 1.57, 1.82, 0.86, 0.3, 0.47, 0xe9b759, 'fabric');
        for (const side of [-1, 1])
          box(g, xx + 0.82 + side * 0.44, 1.72, 1.99, 0.049, 0.76, 0.053, 0xd6c49b, 'silver');
        box(g, xx + 0.82, 2.1, 1.82, 1.04, 0.15, 0.62, 0xd5a452);
      } else {
        box(g, xx + 0.84, 1.4, 1.81, 0.92, 0.23, 0.54, 0x707a71, 'silver');
        for (let k = 0; k < 4; k++)
          box(g, xx + 0.5 + k * 0.22, 1.54, 1.83, 0.15, 0.046, 0.38, k % 2 ? 0xbd8741 : 0xc16238, 'fabric');
        box(g, xx + 0.84, 1.92, 1.73, 1.03, 0.08, 0.59, 0xbabca8, 'silver');
        for (const d of [-0.4, 0.4]) box(g, xx + 0.84 + d, 1.69, 1.53, 0.04, 0.43, 0.04, 0xb0b8a9, 'silver');
      }
    }
    for (const dx of [-w / 2 + 0.18, w / 2 - 0.18]) {
      box(g, x + dx, 2.49, 1.2, 0.34, 2.57, 2.5, 0xb8a382);
      box(g, x + dx, 2.48, 2.48, 0.11, 2.42, 0.12, 0xd9b68a, 'silver');
    }
    for (let j = 0; j < 2; j++) person(g, x - w * 0.25 + j * w * 0.45, 0.24, 1.12, 0xede1c4, 1.03);
    const customers = 1 + Math.floor(random() * 3);
    const queueX = x + (random() - 0.5) * w * 0.48;
    for (let q = 0; q < customers; q++) {
      const xq = queueX + (random() - 0.5) * 0.42;
      const posed = g.clone().multiply(frame(xq, 0, 3.15 + q * 0.74, Math.PI + (random() - 0.5) * 0.8));
      person(posed, 0, 0, 0, pick(clothes), 0.85 + random() * 0.24);
      if (q === 1) tube(posed, 0.37, 1.06, 0.16, 0.115, 0.18, 0xdbc7a0, 0, 0, 'satin');
    }
    structuralBay(g, x, w);
  }
  function doors(g, x, w, label) {
    box(g, x, 2.88, -0.25, w, 5.76, 0.45, 0xc8bbaa, 'slab');
    const doorW = Math.min(3.2, w * 0.52);
    box(g, x, 1.7, 0.016, doorW + 0.28, 3.4, 0.22, 0x3e4a4b);
    for (const k of [-1, 1]) {
      box(g, x + k * doorW * 0.247, 1.65, 0.15, 0.475 * doorW, 3.19, 0.15, 0x516567);
      box(g, x + k * doorW * 0.247, 2.28, 0.237, 0.36 * doorW, 1.19, 0.04, 0x223e47, 'darkGlass');
      box(g, x + k * doorW * 0.15, 1.39, 0.28, 0.41, 0.07, 0.05, 0xbbb3a2, 'silver');
    }
    sign(g, x, 3.64, 0.038, doorW, 0.59, label, '#284446', '#efe3c4', 'section');
    sign(g, x, 4.43, 0.04, 0.94, 0.32, 'EXIT', '#2c8158', '#fffdda');
    structuralBay(g, x, w);
  }
  let cursor = -73;
  for (const [w, k] of [
    [13, 0],
    [8, -1],
    [14, 1],
    [12, 2],
    [8, -1],
    [13, 3],
    [8, -1],
    [17, 4],
    [14, 0],
    [9, -1],
    [13, 1],
    [7, -1]
  ]) {
    if (k < 0)
      doors(frontCon, cursor + w / 2, w, 'GATE  ' + String(Math.round((cursor + 83) / 10)).padStart(2, '0'));
    else concession(frontCon, cursor + w / 2, w, k);
    cursor += w;
  }
  for (let x = -67; x < 69; x += 6.5)
    walkingPerson(
      frontCon,
      x,
      5.3 + random() * 2.65,
      2.4 + random() * 2.3,
      random() * tau,
      pick([20, 24, 30, 40])
    );
  for (let u = -39; u < 50; u += 14) {
    if (u === -11 || u === 31) concession(rightCon, u, 14, 2);
    else doors(rightCon, u, 14, 'ACCESS   ' + String(Math.round((u + 65) / 9)));
    walkingPerson(rightCon, u, 4.7, 4, random() * tau, 24);
  }
  // Deck seams, recessed panel joints, bins, and protective rails read at close zoom.
  for (let x = -74; x <= 75; x += 2.8) {
    box(frontCon, x, 0.009, 4.8, 0.021, 0.014, 9.45, 0xaca091, 'slab');
    if (Math.round((x + 74) / 2.8) % 4 === 0) {
      tube(frontCon, x, 0.55, 4, 0.39, 1.1, 0x576664);
      tube(frontCon, x, 1.12, 4, 0.42, 0.09, 0xb4b5a8);
    }
  }
  for (let j = 0; j < 4; j++) box(frontCon, 0, 0.014, 1.0 + j * 2.7, 148, 0.015, 0.022, 0xaaa091, 'slab');
  const rooms = frame(0, -14.45, 46.6);
  function divider(g, x, depth = 5.4) {
    box(g, x, 3.22, depth / 2 - 0.33, 0.36, 6.44, depth, 0xc0b5a3, 'slab');
    box(g, x, 3.23, depth - 0.29, 0.395, 6.47, 0.115, 0xe1d2b8, 'slab');
    box(g, x, 6.43, depth - 0.3, 0.56, 0.36, 0.36, 0xa39580, 'slab');
  }
  function changingRoom(g, x, w, team, label) {
    const seat = team ? 0xa87947 : 0xb78253,
      kit = team ? 0x438986 : 0xb64142;
    const detail = team ? 0xc1d7bd : 0xf0c68e;
    box(g, x, 3.18, -0.32, w, 6.36, 0.5, 0xd4c3a7, 'slab');
    box(g, x, 0.024, 2.62, w - 0.55, 0.045, 5.4, team ? 0x9c9b82 : 0xaa8e75, 'slab');
    box(g, x, 4.68, 0.04, w - 0.57, 0.65, 0.1, team ? 0x294f50 : 0x752f33);
    sign(
      g,
      x,
      4.68,
      0.103,
      Math.min(7, w * 0.55),
      0.53,
      label,
      team ? '#294f50' : '#752f33',
      '#f9edcc',
      'section'
    );
    const n = Math.floor((w - 0.9) / 1.12),
      spacing = (w - 0.8) / n;
    for (let j = 0; j < n; j++) {
      const u = x + (j - (n - 1) / 2) * spacing;
      box(g, u, 1.72, 0.13, spacing - 0.035, 2.95, 0.32, seat);
      box(g, u, 1.58, 0.33, spacing - 0.14, 2.29, 0.09, 0x6b513e, 'slab');
      box(g, u - spacing * 0.47, 1.7, 0.55, 0.085, 3.12, 0.83, seat);
      box(g, u, 3.18, 0.55, spacing, 0.12, 0.85, seat);
      box(g, u, 2.67, 0.54, spacing, 0.09, 0.78, seat);
      box(g, u, 0.47, 0.6, spacing, 0.12, 1.03, seat);
      for (const k of [-1, 1])
        box(g, u + k * 0.12, 0.59, 0.8, 0.18, 0.13, 0.3, pick([0x35312c, 0xe2d6bc, 0x42473b]));
      if (j % 6 !== 2) {
        box(g, u, 1.87, 0.51, 0.5, 0.72, 0.09, kit, 'fabric');
        box(g, u, 2.168, 0.51, 0.24, 0.14, 0.1, detail, 'fabric');
        for (const k of [-1, 1]) {
          box(g, u + k * 0.286, 2.062, 0.512, 0.22, 0.28, 0.096, kit, 'fabric', 0, 0, k * 0.32);
          box(g, u + k * 0.326, 1.97, 0.52, 0.16, 0.06, 0.11, detail, 'fabric', 0, 0, k * 0.33);
        }
        box(g, u, 1.49, 0.51, 0.49, 0.07, 0.11, detail, 'fabric');
        box(g, u - 0.054, 1.9, 0.564, 0.048, 0.18, 0.02, detail);
        box(g, u + 0.061, 1.9, 0.564, 0.045, 0.18, 0.02, detail);
      } else {
        box(g, u, 2.056, 0.53, 0.35, 0.7, 0.17, 0xd6c6ac, 'fabric');
      }
      box(g, u, 2.87, 0.56, 0.46, 0.23, 0.37, pick([0x443e37, 0xb49976, 0x605d4b]), 'fabric');
    }
    for (let q = 0; q < Math.ceil(w / 8); q++) {
      const nbench = Math.ceil(w / 8),
        width = w / nbench - 1.5;
      const u = x + ((q - (nbench - 1) / 2) * w) / nbench;
      for (let k = 0; k < 3; k++) box(g, u, 0.48, 2.85 + k * 0.19, width, 0.09, 0.17, oak);
      for (const k of [-1, 1])
        box(g, u + k * width * 0.35, 0.24, 3.04, 0.14, 0.48, 0.57, darkSteel, 'silver');
      box(g, u - 0.8, 0.77, 3.05, 0.62, 0.41, 0.33, team ? 0x35595b : 0x623939, 'fabric');
      patch('shade', g, u, 0.057, 3.0, width * 1.22, 1.79, 1);
      box(g, u, 5.66, 2.02, Math.min(width, 3.5), 0.07, 0.23, 0xffe1aa, 'light');
      patch('warm', g, u, 0.07, 2.5, 6.4, 5.6, 1);
    }
    divider(g, x - w / 2);
  }
  changingRoom(rooms, -60, 25, 0, 'HOME  /  DRESSING ROOM');
  changingRoom(rooms, -33.5, 27.9, 1, 'AWAY  /  DRESSING ROOM');
  function physio(g, x, w) {
    box(g, x, 3.2, -0.32, w, 6.4, 0.53, 0xd1d1bb, 'slab');
    divider(g, x - w / 2);
    for (let j = 0; j < Math.floor(w / 3.2); j++) {
      const u = x - w * 0.5 + 1.9 + j * 3.2;
      box(g, u, 1.0, 2.1, 1.22, 0.27, 2.45, 0x526e64);
      box(g, u, 1.18, 1.35, 1.13, 0.12, 0.62, 0xd3d1bb, 'fabric');
      for (const k of [-1, 1]) box(g, u, 0.47, 2.1 + k * 0.91, 0.94, 0.85, 0.15, 0xb0b2a6, 'silver');
      box(g, u, 2.8, 0.08, 1.9, 1.02, 0.23, 0xdfe0ce);
      box(g, u, 2.8, 0.21, 0.11, 0.67, 0.03, 0xa5a99c, 'silver');
    }
    sign(g, x, 4.32, -0.032, 4.5, 0.65, 'MEDICAL  +', '#305856', '#f4edcb', 'section');
  }
  physio(rooms, -12, 14.8);
  // A receding players' tunnel with successive ribs, illuminated doors and lane markings.
  function tunnel(g, x, w, label) {
    const d = 11;
    box(g, x, 3.2, -d, w, 6.4, 0.4, 0x272e2d, 'slab');
    box(g, x, 0.032, -3, w, 0.06, 16, 0x616968, 'slab');
    for (const k of [-1, 1]) {
      box(g, x + k * (w / 2 - 0.17), 3.2, -3, 0.32, 6.4, 16, 0x858780, 'slab');
      box(g, x + k * (w / 2 - 0.36), 1.79, -3, 0.12, 0.44, 16, 0xb9513d);
      box(g, x + k * (w / 2 - 1.3), 0.076, -2.94, 0.11, 0.025, 15.8, 0xe6d8a1);
    }
    for (let j = 0; j < 5; j++) {
      const z = 4 - j * 3.12;
      for (const k of [-1, 1]) box(g, x + k * (w / 2 - 0.46), 2.55, z, 0.38, 5.1, 0.45, 0x888981, 'slab');
      box(g, x, 5.03, z, w - 0.32, 0.55, 0.53, 0x878b84, 'slab');
      box(g, x, 4.71, z + 0.18, w * 0.53, 0.06, 0.12, 0xffe2a0, 'light');
    }
    sign(g, x, 5.62, 4.3, w * 0.89, 0.76, label, '#343d3c', '#f3e2bd', 'section');
    for (const k of [-1, 1]) person(g, x + k * 1.5, 0.075, 0.2 + k, k === 1 ? 0xb2453e : 0x48817c, 1.04);
  }
  tunnel(rooms, 3.2, 15.5, 'PITCH   ↑');
  changingRoom(rooms, 23.5, 24.6, 0, 'FIRST TEAM');
  function plant(g, x, w) {
    divider(g, x - w / 2);
    box(g, x, 3.14, -0.35, w, 6.28, 0.55, 0x93958a, 'slab');
    for (let j = 0; j < Math.floor(w / 3); j++) {
      const u = x - w / 2 + 1.76 + j * 3;
      box(g, u, 1.75, 0.95, 2.3, 3.17, 1.8, 0x71827a, 'silver');
      box(g, u, 2.17, 1.88, 1.92, 1.67, 0.075, 0x3b4745, 'silver');
      for (let k = 0; k < 7; k++) box(g, u, 1.52 + 0.214 * k, 1.935, 1.9, 0.067, 0.071, 0x9bada0, 'silver');
      for (const k of [-1, 1]) {
        box(g, u + k * 0.48, 0.82, 1.89, 0.85, 0.68, 0.07, 0x94a296, 'silver');
        box(g, u + k * 0.48 + 0.27, 0.87, 1.95, 0.05, 0.22, 0.04, 0x323b37, 'silver');
      }
      if (j % 2 === 0) {
        tube(g, u, 3.87, 0.94, 0.43, 0.98, 0xacb3a5);
        tube(g, u, 4.4, 0.95, 0.52, 0.16, 0x8d9b8f);
      }
    }
    for (const [y, d, col] of [
      [4.45, 0.25, 0x8b9994],
      [4.85, 0.15, 0xac6852],
      [5.25, 0.34, 0xb2b5a8]
    ]) {
      tube(g, x, y, 0.98, d, w, col, 0, Math.PI / 2);
      for (let u = -w / 2 + 0.61; u < w / 2; u += 3.92)
        tube(g, x + u, y, 0.98, d + 0.07, 0.075, 0x55635f, 0, Math.PI / 2);
    }
    for (let u = -w / 2 + 2; u < w / 2 - 1; u += 4.5) {
      box(g, x + u, 0.032, 2.97, 1.87, 0.06, 0.84, 0x60665c, 'silver');
      for (let k = 0; k < 8; k++) box(g, x + u - 0.72 + k * 0.207, 0.074, 2.97, 0.064, 0.02, 0.74, 0x383f39);
    }
  }
  plant(rooms, 54.4, 36.8);
  // Right-end facilities read from the camera's oblique view and continue around the corner.
  const rightRooms = frame(77.8, -14.45, -0.5, Math.PI / 2);
  for (const [u, w, type] of [
    [-37, 17, 1],
    [-18, 20, 0],
    [0.7, 16, 2],
    [19, 19, 1],
    [38, 18, 0]
  ]) {
    if (type === 0) changingRoom(rightRooms, u, w, 1, 'STAFF');
    if (type === 1) plant(rightRooms, u, w);
    if (type === 2) tunnel(rightRooms, u, w, 'SERVICE  ↓');
  }
  for (let x = -67; x < 72; x += 11.5) {
    box(rooms, x, 3.33, 6.7, 0.52, 6.66, 0.57, 0xb2a899, 'slab');
    box(rooms, x, 0.53, 6.7, 0.56, 1.05, 0.61, 0x82796a, 'slab');
  }
  box(rooms, 0, 6.45, 6.7, 144, 0.41, 0.59, concrete, 'slab');
  for (const [dy, col] of [
    [6.07, 0x986653],
    [5.83, 0xb5a88e]
  ])
    tube(rooms, 0, dy, 6.62, 0.12, 144, col, 0, Math.PI / 2);
  for (let i = 0; i < 5; i++) walkingPerson(rooms, -63 + i * 29, 5.25, 4.2, random() * tau, 40);
  const garage = frame(0, -22.25, 51.5),
    rightGarage = frame(77.9, -22.25, 0, Math.PI / 2);
  function garageWall(g, center, width, offset = 0) {
    const bx = center - width / 2;
    const portals = g === garage ? [-55.95, -19.04, 65.55] : [];
    function solid(a, b) {
      const x = (a + b) / 2,
        w = b - a;
      box(g, x, 3.33, -4.3, w, 6.66, 0.56, 0x858e87, 'slab');
      box(g, x, 2.2, -3.99, w, 0.85, 0.06, 0xcd9a51, 'slab');
      box(g, x, 1.64, -3.98, w, 0.13, 0.07, 0x414e4a, 'slab');
    }
    let start = bx;
    for (const x of portals) {
      const half = 4.5;
      solid(start, x - half);
      start = x + half;
      box(g, x, 5.62, -4.29, half * 2, 2.12, 0.57, 0x858e87, 'slab');
      box(g, x, 4.62, -3.96, half * 2, 0.25, 0.15, 0xb2a365);
      sign(g, x, 5.13, -3.972, 2.65, 0.51, 'RAMP  ↓', '#405b57', '#fbebc8', 'section');
      for (const k of [-1, 1]) {
        box(g, x + k * (half - 0.13), 2.28, -15.2, 0.27, 4.55, 21.6, 0x69756f, 'slab');
        box(g, x + k * (half - 0.29), 1.45, -15.2, 0.05, 0.24, 21.6, 0xb69353, 'slab');
        box(g, x + k * (half - 0.56), 0.64, -3.81, 0.14, 1.28, 0.16, 0xe4b662);
      }
      box(g, x, 2.25, -27.45, 9.1, 4.5, 0.25, 0x293633, 'slab');
      for (const z of [-5.3, -8.6, -11.8]) box(g, x, 4.41, z, 3.96, 0.09, 0.17, 0xf0d5a6, 'light');
    }
    solid(start, bx + width);
    for (let i = 0; i < Math.floor(width / 9); i++) {
      const x = bx + 4.5 + i * 9;
      box(g, x, 3.59, 4.54, 0.62, 7.18, 0.69, 0xb7b4a2, 'slab');
      box(g, x, 0.7, 4.54, 0.68, 1.4, 0.75, 0xf1b84e);
      for (let k = 0; k < 3; k++) box(g, x, 0.32 + k * 0.33, 4.54, 0.695, 0.14, 0.76, 0x3c433e);
      box(g, x, 2.78, 4.902, 0.625, 0.7, 0.036, 0x314b49);
      sign(g, x, 2.78, 4.926, 0.58, 0.39, 'B' + (offset + i + 1), '#314b49', '#f7edca');
      if (portals.every((v) => Math.abs(v - x) > 4.8))
        sign(
          g,
          x,
          3.53,
          -3.989,
          2.1,
          0.76,
          'P  /  ' + String(offset + i + 1).padStart(2, '0'),
          '#505f58',
          '#eadfc4',
          'section'
        );
      for (const b of [-1, 1]) tube(g, x + b * 0.72, 0.43, 4.66, 0.16, 0.86, 0xbca45e, 0, 0, 'satin');
      box(g, x, 6.65, 1, 3.5, 0.18, 0.48, 0x67726b, 'silver');
      box(g, x, 6.54, 1.04, 3.3, 0.07, 0.31, 0xffe6b8, 'light');
      patch('warm', g, x, 0.057, 1.4, 9.5, 7.9, 1);
    }
    box(g, center, 6.92, 4.51, width, 0.42, 0.78, 0xaca79a, 'slab');
    for (const [dy, depth, d, col] of [
      [6.43, 4.7, 0.19, 0xa46954],
      [6.17, 4.71, 0.11, 0x717f78],
      [6.27, -1.4, 0.42, 0x9ca59e]
    ]) {
      tube(g, center, dy, depth, d, width, col, 0, Math.PI / 2);
      for (let u = bx + 1; u < bx + width; u += 4.8)
        tube(g, u, dy, depth, d + 0.065, 0.09, 0x58675f, 0, Math.PI / 2);
    }
    for (let x = bx + 0.1; x < bx + width; x += 3.08) {
      if (portals.some((v) => Math.abs(v - (x + 1.46)) < 4.4)) continue;
      box(g, x, 0.019, 0.75, 0.088, 0.031, 5.95, 0xd8d5b8, 'slab');
      box(g, x + 1.46, 0.135, -1.68, 1.77, 0.21, 0.26, 0xc2b78d, 'slab');
    }
    for (let x = bx + 1; x < bx + width - 2; x += 7)
      box(g, x, 0.024, 7.38, 2.17, 0.027, 0.105, 0xc5bf9a, 'slab');
  }
  garageWall(garage, 0, 143);
  garageWall(rightGarage, -0.8, 83, 16);
  function profileGeo(points) {
    const shape = new T.Shape(points.map(([z, y]) => new T.Vector2(z, y)));
    shape.closePath();
    const g = new T.ExtrudeGeometry(shape, { depth: 1, bevelEnabled: false });
    g.translate(0, 0, -0.5);
    g.rotateY(-Math.PI / 2);
    return g;
  }
  // The lower silhouette wraps around the wheel wells; the boot lip and bonnet have separate slopes.
  const outline = [
    [-0.498, -0.28],
    [-0.5, 0.17],
    [-0.468, 0.32],
    [-0.36, 0.39],
    [-0.2, 0.41],
    [0.2, 0.47],
    [0.32, 0.42],
    [0.463, 0.21],
    [0.493, 0.08],
    [0.5, -0.26],
    [0.454, -0.43]
  ];
  for (const axle of [0.299, -0.299]) {
    for (let j = 0; j <= 12; j++) {
      const angle = (j * Math.PI) / 12;
      outline.push([axle + 0.084 * Math.cos(angle), -0.43 + 0.525 * Math.sin(angle)]);
    }
  }
  outline.push([-0.46, -0.42]);
  geometries.body = profileGeo(outline);
  geometries.cabin = profileGeo([
    [-0.5, -0.5],
    [-0.34, 0.38],
    [-0.2, 0.5],
    [0.17, 0.5],
    [0.29, 0.37],
    [0.5, -0.5]
  ]);
  const finishes = [
    0xcfba91, 0xbb594c, 0x496f79, 0x9fa7a6, 0xe3ddd0, 0x75726c, 0x657665, 0x333b42, 0x9b7867, 0x8fadb3,
    0xd9ad77
  ];
  function car(g, col, van = false) {
    const style = van ? 'wagon' : pick(['sedan', 'hatch', 'sedan', 'crossover', 'compact']);
    const dims = {
      wagon: [4.82, 1.87, 1.69],
      sedan: [4.62, 1.82, 1.45],
      hatch: [4.07, 1.76, 1.53],
      crossover: [4.46, 1.91, 1.73],
      compact: [3.71, 1.67, 1.45]
    }[style];
    const [len, w, h] = dims;
    part(g, 'body', 'satin', 0, 0.65, 0, w, 0.72, len, col);
    box(g, 0, 0.39, 0, w - 0.27, 0.16, len - 0.2, 0x3b4041);
    const cw = w * 0.87,
      ch = h - 0.84,
      cl = len * (style === 'sedan' ? 0.53 : 0.66),
      cz = style === 'sedan' ? -0.03 : -0.21;
    part(g, 'cabin', 'darkGlass', 0, 0.91 + ch / 2, cz, cw, ch, cl, 0x66848b);
    box(g, 0, 0.92 + ch, cz - 0.05, cw * 0.95, 0.08, cl * 0.35, col);
    box(g, 0, 0.47, len * 0.482, w * 0.86, 0.135, 0.12, 0x414646);
    box(g, 0, 0.46, -len * 0.478, w * 0.87, 0.123, 0.11, 0x484a48);
    for (const k of [-1, 1]) {
      if (style === 'wagon' || style === 'crossover') {
        box(g, k * cw * 0.3, 1.015 + ch, cz - 0.07, 0.062, 0.062, cl * 0.44, 0x566362, 'silver');
      }
      box(g, k * cw * 0.5, 1.0 + ch * 0.34, cz - cl * 0.21, 0.031, ch * 0.74, 0.06, col, 'satin', 0, -0.18);
      box(g, k * (w * 0.5 + 0.007), 0.67, cz - 0.03, 0.028, 0.37, 0.024, 0x6c7775);
      box(g, k * (w * 0.46), 0.41, 0, 0.12, 0.11, len * 0.36, 0x4a5352);
      for (const j of [-1, 1]) {
        const z = j * len * 0.299;
        tube(g, k * (w * 0.5 - 0.023), 0.355, z, 0.66, 0.175, 0x292c2e, 0, Math.PI / 2, 'fabric');
        tube(g, k * (w * 0.5 + 0.072), 0.355, z, 0.37, 0.031, 0xb5b8b0, 0, Math.PI / 2);
        tube(g, k * (w * 0.5 + 0.089), 0.355, z, 0.139, 0.035, 0x686e6b, 0, Math.PI / 2);
      }
      box(g, k * cw * 0.5, 1.01 + ch * 0.37, cz - 0.03, 0.043, ch * 0.92, 0.095, 0x303d3e);
      box(g, k * (w * 0.5 - 0.055), 0.84, cz + 0.5, 0.04, 0.072, 0.216, 0xc3c1b9, 'silver');
      box(g, k * (w * 0.5 + 0.02), 1.04, cz + 0.65, 0.24, 0.15, 0.23, col);
      box(g, k * w * 0.31, 0.7, len * 0.48, 0.38, 0.145, 0.045, 0xffe2ab, 'light');
      box(g, k * w * 0.32, 0.76, -len * 0.486, 0.33, 0.13, 0.054, 0xb94b3a, 'light');
    }
    box(g, 0, 0.57, len * 0.491, 0.72, 0.154, 0.038, 0x353c3c);
    box(g, 0, 0.49, -len * 0.493, 0.36, 0.13, 0.045, 0xeddbaf);
  }
  function coach(g) {
    const skin = 0xe9d3aa,
      green = 0x375d5b;
    box(g, 0, 1.48, 0, 2.45, 2.18, 11.33, skin);
    box(g, 0, 0.69, 0, 2.47, 0.55, 11.16, green);
    box(g, 0, 2.66, -0.2, 2.45, 0.31, 10.91, skin);
    box(g, 0, 2.31, 5.69, 2.13, 1.12, 0.08, 0x4b6466, 'darkGlass', 0, -0.085);
    box(g, 0, 2.11, -5.69, 2.19, 0.65, 0.045, 0x536c6c, 'darkGlass');
    for (const k of [-1, 1]) {
      box(g, k * 1.236, 2.04, -0.15, 0.035, 0.79, 10.62, 0x476367, 'darkGlass');
      box(g, k * 1.247, 1.48, -0.1, 0.032, 0.16, 10.83, green);
      for (let j = 0; j < 10; j++) box(g, k * 1.257, 2.045, -4.84 + j * 1.09, 0.035, 0.83, 0.065, 0xb8b9a4);
      for (let j = 0; j < 6; j++) box(g, k * 1.244, 1.0, -4.6 + j * 1.62, 0.035, 0.55, 0.032, 0x888d7d);
      for (const wz of [-3.06, 3.38]) {
        tube(g, k * 1.18, 0.545, wz, 0.99, 0.27, 0x303335, 0, Math.PI / 2, 'fabric');
        tube(g, k * 1.329, 0.545, wz, 0.55, 0.061, 0xb0b7ac, 0, Math.PI / 2);
      }
      box(g, k * 0.87, 1.13, 5.69, 0.45, 0.18, 0.054, 0xffedbc, 'light');
      box(g, k * 0.96, 1.11, -5.69, 0.28, 0.22, 0.05, 0xb14a3c, 'light');
    }
    for (const wz of [-2.7, 1.1]) {
      box(g, 0, 2.96, wz, 1.42, 0.28, 1.76, 0xb3b4a4);
      for (let j = 0; j < 5; j++) box(g, 0, 3.11, wz - 0.53 + j * 0.26, 1.03, 0.024, 0.081, 0x717b75);
    }
  }
  // Occupied bays stay fixed while four additional cars enter, dwell, and leave on closed routes.
  for (let i = 0, x = -69.9; x < 70; x += 3.08, i++) {
    if (
      [
        2, 3, 4, 5, 6, 8, 12, 13, 14, 15, 16, 17, 18, 22, 24, 25, 26, 29, 33, 34, 35, 36, 38, 41, 43, 44, 45
      ].includes(i)
    )
      continue;
    const parked = garage
      .clone()
      .multiply(
        frame(
          x + (random() - 0.5) * 0.27,
          0,
          0.64 + random() * 0.72,
          (random() < 0.44 ? 0 : Math.PI) + (random() - 0.5) * 0.11
        )
      );
    car(parked, pick(finishes), i % 6 === 1);
    patch('shade', garage, x, 0.049, 1, 3.2, 5.1, 1);
  }
  for (let i = 0, u = -39.7; u < 39; u += 3.08, i++) {
    if ([0, 1, 4, 8, 9, 10, 12, 17, 21, 22, 23].includes(i)) continue;
    const parked = rightGarage
      .clone()
      .multiply(
        frame(
          u + (random() - 0.5) * 0.28,
          0,
          0.5 + random() * 0.53,
          (random() < 0.48 ? 0 : Math.PI) + (random() - 0.5) * 0.09
        )
      );
    car(parked, pick(finishes), i % 4 === 0);
    patch('shade', rightGarage, u, 0.049, 0.55, 3.2, 5.1, 1);
  }
  function incomingCar(index, start, approachTime, dwell, departureTime) {
    const x = -69.9 + index * 3.08,
      entry = index === 12 ? -55.95 : -20.6;
    const curve = (points) => new T.CatmullRomCurve3(points.map(([x, z]) => new T.Vector3(x, 0, z)));
    const arrive = curve([
      [entry, -20],
      [entry, -3.1],
      [entry + 2.6, 5.2],
      [entry + 6.2, 6.28],
      [x - 5.6, 6.28],
      [x - 0.8, 4.83],
      [x, 1.1]
    ]);
    const depart = curve([
      [x - 5.6, 6.28],
      [x + 1.8, 6.28],
      [Math.min(x + 11, 59.2), 6.45],
      [61.8, 6.32],
      [64.6, 4.52],
      [65.55, 0.1],
      [65.55, -20]
    ]);
    const hidden = curve([
      [65.55, -20],
      [61.5, -25],
      [40, -25],
      [entry + 5, -25],
      [entry + 0.6, -23],
      [entry, -20]
    ]);
    const pos = new T.Vector3(),
      tangent = new T.Vector3();
    const motion = (path, u, arc = true) => {
      const p = u * u * (3 - 2 * u);
      if (arc) {
        path.getPointAt(p, pos);
        path.getTangentAt(p, tangent);
      } else {
        path.getPoint(p, pos);
        path.getTangent(p, tangent);
      }
    };
    const actor = movingGroup((time, out) => {
      const t = (time + 120 - start) % 120,
        back = t - approachTime - dwell,
        leave = back - 5;
      if (t < approachTime) motion(arrive, t / approachTime);
      else if (back < 0) motion(arrive, 1);
      else if (leave < 0) {
        const u = back / 5;
        const p = 1 - (1 - 4 / 6) * u * u * (3 - 2 * u);
        arrive.getPoint(p, pos);
        arrive.getTangent(p, tangent);
      } else if (leave < departureTime) motion(depart, leave / departureTime);
      else motion(hidden, (leave - departureTime) / (120 - approachTime - dwell - 5 - departureTime));
      dummy.position.copy(pos);
      dummy.rotation.set(0, Math.atan2(tangent.x, tangent.z), 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      out.multiplyMatrices(garage, dummy.matrix);
    });
    car(actor, pick(finishes), index % 2 === 0);
  }
  incomingCar(12, 0, 16, 33, 23);
  incomingCar(24, 14, 14, 34, 19);
  incomingCar(33, 32, 18, 33, 15);
  incomingCar(41, 50, 20, 32, 12);
  const coachNodes = [
    [-55.95, -17],
    [-55.95, -5],
    [-55.4, 2.6],
    [-52.6, 7.3],
    [-47.8, 9.5],
    [-39.9, 9.58],
    [-29.9, 9.58],
    [-23.4, 8.9],
    [-17.9, 3.42],
    [-17.4, -4.5],
    [-17.4, -17],
    [-23.8, -22],
    [-47.0, -22],
    [-53.6, -21]
  ];
  const coachPath = new T.CatmullRomCurve3(
    coachNodes.map(([x, z]) => new T.Vector3(x, 0.02, z)),
    true
  );
  const coachPos = new T.Vector3(),
    coachHeading = new T.Vector3(),
    stop = 5 / coachNodes.length;
  const bus = movingGroup((time, out) => {
    const t = (time + 16) % 120;
    let along = stop;
    if (t < 22) {
      const u = t / 22;
      along = stop * u * u * (3 - 2 * u);
    } else if (t > 69) {
      const u = (t - 69) / 51;
      along = stop + (1 - stop) * u * u * (3 - 2 * u);
    }
    coachPath.getPoint(along, coachPos);
    coachPath.getTangent(along, coachHeading);
    dummy.position.copy(coachPos);
    dummy.rotation.set(0, Math.atan2(coachHeading.x, coachHeading.z), 0);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    out.multiplyMatrices(garage, dummy.matrix);
  });
  coach(bus);
  const parkedBus = rightGarage.clone().multiply(frame(19, 0.02, 5.45, -Math.PI / 2));
  coach(parkedBus);
  patch('shade', rightGarage, 19, 0.047, 5.45, 13.3, 3.7, 1);
  for (let j = 0; j < 4; j++)
    person(garage, -45 + j * 0.88, 0.01, 11.04, pick(clothes), 0.94 + random() * 0.13);
  for (const g of [garage, rightGarage]) {
    const width = g === garage ? 140 : 76;
    for (let x = -width / 2; x < width / 2; x += 8.6) {
      box(g, x, 1.64, -3.9, 0.18, 0.23, 0.11, 0x8e9691, 'silver');
      if (Math.floor((x + width / 2) / 8.6) % 3 === 0) {
        box(g, x, 0.68, -3.77, 0.54, 1.12, 0.34, 0xb44235);
        box(g, x, 0.77, -3.58, 0.39, 0.67, 0.02, 0x656960, 'darkGlass');
      }
    }
  }
  // Switchback stairs bridge the three plates at the public corner of the cut.
  function stairs(g, rise) {
    const count = 22,
      run = 6.45,
      wide = 1.67,
      dy = rise / (2 * count),
      dx = run / count;
    for (let flight = 0; flight < 2; flight++) {
      const dir = flight === 0 ? 1 : -1,
        z = flight === 0 ? 0 : -1.88,
        y0 = (flight * rise) / 2;
      const startX = flight === 0 ? 0 : run;
      for (let j = 0; j < count; j++) {
        const x = startX + dir * dx * (j + 0.5),
          y = y0 + dy * (j + 1);
        box(g, x, y - 0.11, z, dx + 0.012, 0.22, wide, 0xb5ab98, 'slab');
        box(g, x - dir * (dx * 0.5 - 0.023), y + 0.003, z, 0.047, 0.018, wide - 0.045, 0xd1b475);
        if (j % 4 === 1) {
          for (const side of [-1, 1]) tube(g, x, y + 0.48, z + side * wide * 0.485, 0.057, 0.96, 0x717c77);
        }
      }
      const slope = Math.atan2(rise / 2, run),
        len = Math.hypot(run, rise / 2);
      for (const side of [-1, 1]) {
        box(
          g,
          run / 2,
          y0 + rise / 4 - 0.27,
          z + side * 0.62,
          len,
          0.25,
          0.11,
          0x646e68,
          'silver',
          0,
          0,
          dir * slope
        );
        for (const h of [0.59, 1.03]) {
          box(
            g,
            run / 2,
            y0 + rise / 4 + h,
            z + side * wide * 0.485,
            len,
            0.064,
            0.064,
            0x969e90,
            'silver',
            0,
            0,
            dir * slope
          );
        }
      }
    }
    box(g, run + 0.69, rise * 0.5 - 0.115, -0.94, 1.47, 0.23, 3.57, 0xb2a994, 'slab');
    for (const x of [run + 0.24, run + 1.38]) {
      for (const z of [-2.62, 0.73]) tube(g, x, rise * 0.5 + 0.5, z, 0.06, 1, 0x717c77);
    }
    box(g, run + 1.38, rise * 0.5 + 1, -0.94, 0.076, 0.071, 3.46, 0x939d92, 'silver');
    box(g, 0.15, rise - 0.12, -2.62, 1.59, 0.24, 1.98, 0xb4ab98, 'slab');
  }
  stairs(frame(72, -22.25, 59.1), 7.8);
  stairs(frame(71.8, -14.45, 53.16), 7.35);
  // The narrow pitch-side service walk occupies the strip between turf and the cut.
  for (let x = -52.5; x < 53; x += 4) {
    box(null, x, -0.087, 41.2, 0.024, 0.014, 5.31, 0x887f73, 'slab');
    if (Math.round((x + 52.5) / 4) % 4 === 0) {
      box(null, x, -0.076, 39.37, 1.29, 0.028, 0.42, 0x7e8177, 'silver');
      for (let k = 0; k < 9; k++)
        box(null, x - 0.51 + k * 0.128, -0.052, 39.37, 0.052, 0.012, 0.33, 0x494f4c, 'silver');
    }
  }
  buildSignMesh();
  buildPatches();
  for (const batch of batches.values()) {
    const items = batch.items;
    const mesh = new T.InstancedMesh(geometries[batch.shape], materials[batch.mat], items.length);
    for (let i = 0; i < items.length; i++) {
      mesh.setMatrixAt(i, items[i].matrix);
      mesh.setColorAt(i, color.setHex(items[i].tint));
    }
    mesh.receiveShadow = batch.mat !== 'light';
    mesh.castShadow = batch.mat === 'slab' || batch.mat === 'satin' || batch.mat === 'fabric';
    mesh.frustumCulled = false;
    root.add(mesh);
    batch.mesh = mesh;
    batch.items = null;
  }
  const result = new T.Matrix4(),
    joint = new T.Matrix4(),
    jointOffset = new T.Matrix4(),
    dirty = new Set();
  function update(time, night = 0) {
    galleryNight.value = night;
    for (const g of moving) {
      g.path(time, g.matrix);
      for (const { local, batch, index, direction, pivotY } of g.parts) {
        result.copy(g.matrix);
        if (direction) {
          joint.makeRotationX(g.gait * direction);
          joint.setPosition(0, pivotY, 0);
          jointOffset.makeTranslation(0, -pivotY, 0);
          result.multiply(joint).multiply(jointOffset);
        }
        batch.mesh.setMatrixAt(index, result.multiply(local));
        dirty.add(batch.mesh);
      }
    }
    for (const mesh of dirty) mesh.instanceMatrix.needsUpdate = true;
    dirty.clear();
  }
  update(0);
  return update;
}
