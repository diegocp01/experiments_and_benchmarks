import { construction, graphic } from './construction.js';

export function buildFixtures({ THREE: T, scene, camera }) {
  const kit = construction(T, scene),
    { box, beam, add, matte, steel } = kit;
  const chrome = '#b4b8ad',
    truss = '#8f968f',
    back = '#354347';
  const V = (x, y, z) => new T.Vector3(x, y, z);
  const allLamps = new T.MeshStandardMaterial({
    color: '#d0d0c0',
    metalness: 0.18,
    roughness: 0.22,
    emissive: '#e6f5ff',
    emissiveIntensity: 0.02
  });
  allLamps.userData.unshadowed = true;
  const lampGeometry = new T.CylinderGeometry(0.5, 0.43, 1, 12);
  const flares = [],
    beams = [],
    spots = [];
  const flareMap = graphic(T, 256, 256, (g, w, h) => {
    const pixels = g.createImageData(w, h);
    for (let y = 0; y < h; y++)
      for (let x = 0; x < w; x++) {
        const dx = (x - w / 2) / (w / 2),
          dy = (y - h / 2) / (h / 2),
          r = Math.hypot(dx, dy);
        const value =
          0.66 * Math.exp(-r * r * 23) +
          0.19 * Math.exp(-r * r * 5) +
          0.22 * Math.exp(-Math.abs(dy) * 65 - Math.abs(dx) * 4);
        const i = (x + y * w) * 4;
        pixels.data.set([217, 234, 255, 255 * Math.max(0, value * Math.max(0, 1 - r * r))], i);
      }
    g.putImageData(pixels, 0, 0);
  });
  const beamMat = new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: T.DoubleSide,
    blending: T.AdditiveBlending,
    uniforms: { amount: { value: 0 } },
    vertexShader:
      'varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader:
      'varying vec2 vUv;uniform float amount;void main(){float width=mix(.085,.49,vUv.y);float d=abs(vUv.x-.5)/width;float mist=exp(-3.9*d*d)*exp(-2.9*vUv.y)*(1.-smoothstep(.7,1.,vUv.y))*smoothstep(0.,.07,vUv.y);gl_FragColor=vec4(.66,.81,1.,mist*amount);}'
  });
  const side = new T.Vector3(),
    normal = new T.Vector3(),
    camV = new T.Vector3(),
    mat4 = new T.Matrix4();
  function addArray(x, z, height) {
    const pos = V(x, height, z),
      aim = V(x > 0 ? -8 : 8, 0.4, z > 0 ? -4 : 5),
      dir = aim.clone().sub(pos).normalize();
    const forward = V(-x, 0, -z).normalize(),
      right = V(forward.z, 0, -forward.x);
    // Tapered square mast, with angle-steel diagonals, a climbing ladder and rings.
    const levels = 9,
      footY = 0.15;
    function corner(k, h) {
      const t = h / height,
        w = 1.47 * (1 - t) + 0.52 * t;
      return [x + (k & 1 ? 1 : -1) * w, footY + h, z + (k & 2 ? 1 : -1) * w];
    }
    for (let k = 0; k < 4; k++) {
      const a = corner(k, 0);
      box([a[0], 0.27, a[2]], [1.15, 0.55, 1.15], '#9a9b8d');
      beam(a, corner(k, height), 0.22, chrome);
    }
    for (let i = 0; i < levels; i++) {
      const h = (i * height) / levels,
        h2 = ((i + 1) * height) / levels;
      for (const [a, b] of [
        [0, 1],
        [1, 3],
        [3, 2],
        [2, 0]
      ]) {
        beam(corner(a, h), corner(b, h), 0.113, truss);
        beam(corner(i % 2 ? a : b, h), corner(i % 2 ? b : a, h2), 0.135, chrome);
      }
    }
    for (const dx of [-0.33, 0.33])
      beam([x + dx, 0.4, z + 0.35], [x + dx, height + 1, z + 0.35], 0.085, '#68726f');
    for (let yi = 0.6; yi < height; yi += 0.61)
      beam([x - 0.33, yi, z + 0.35], [x + 0.33, yi, z + 0.35], 0.065, '#7a8781');
    box([x, height - 0.7, z], [4, 0.27, 3], '#65736e', steel, [0, Math.atan2(forward.x, forward.z), 0]);
    const panelCenter = pos
      .clone()
      .addScaledVector(forward, 0.65)
      .add(V(0, 1.15, 0));
    const vert = new T.Vector3().crossVectors(dir, right).normalize();
    const frame = new T.Quaternion().setFromRotationMatrix(new T.Matrix4().makeBasis(right, vert, dir));
    const coord = (u, v, w) =>
      panelCenter
        .clone()
        .addScaledVector(right, u)
        .addScaledVector(vert, v)
        .addScaledVector(dir, w)
        .toArray();
    box(coord(0, 0, -0.19), [8.85, 3.95, 0.36], back, steel, frame);
    // The outside elevation exposes the heat sinks, supply boxes and mounting yoke.
    for (let j = 0; j < 8; j++) {
      const u = (j - 3.5) * 1.065;
      box(coord(u, 0, -0.46), [0.81, 3.4, 0.27], '#525f60', steel, frame);
      for (const du of [-0.27, 0, 0.27])
        box(coord(u + du, 0, -0.63), [0.07, 3.12, 0.1], '#728185', steel, frame);
    }
    for (const vv of [-1.38, 1.38]) box(coord(0, vv, -0.7), [8.55, 0.13, 0.19], '#a3aca9', steel, frame);
    box(coord(0, -0.14, -0.8), [1.89, 1.36, 0.64], '#748084', steel, frame);
    for (const u of [-3, 3]) {
      beam(coord(u, -1.26, -0.69), coord(0, -2.6, -1.3), 0.24, chrome);
      beam(coord(u, 0.5, -0.68), coord(0, -1.6, -1.21), 0.15, truss);
    }
    for (const u of [-4.47, 4.47]) box(coord(u, 0, 0), [0.14, 4.08, 0.57], chrome, steel, frame);
    for (const vv of [-2, 2]) box(coord(0, vv, 0), [9.06, 0.15, 0.57], chrome, steel, frame);
    const lensQ = new T.Quaternion().setFromUnitVectors(V(0, 1, 0), dir);
    for (let col = 0; col < 8; col++)
      for (let row = 0; row < 3; row++) {
        const u = (col - 3.5) * 1.065,
          vv = (row - 1) * 1.2;
        add(lampGeometry, steel, '#868d84', coord(u, vv, 0.08), [1.01, 0.5, 1.01], lensQ);
        add(lampGeometry, allLamps, '#ffffff', coord(u, vv, 0.355), [0.83, 0.075, 0.83], lensQ);
      }
    const flareMat = new T.SpriteMaterial({
      map: flareMap,
      color: '#dcefff',
      blending: T.AdditiveBlending,
      transparent: true,
      depthWrite: false,
      toneMapped: false
    });
    const halo = new T.Sprite(flareMat);
    halo.position.fromArray(coord(0, 0, 1));
    halo.scale.set(22, 13, 1);
    halo.renderOrder = 5;
    scene.add(halo);
    flares.push({ halo, dir });
    const distance = pos.distanceTo(aim),
      mid = pos.clone().lerp(aim, 0.5);
    const air = new T.Mesh(new T.PlaneGeometry(distance * 0.71, distance), beamMat);
    air.position.copy(mid);
    air.frustumCulled = false;
    air.renderOrder = 1;
    scene.add(air);
    beams.push({ air, dir });
    const spot = new T.SpotLight('#ecf5ff', 0, 150, 0.73, 0.7, 2);
    spot.position.copy(panelCenter);
    spot.target.position.copy(aim);
    if (spots.length === 0 || spots.length === 3) {
      spot.castShadow = true;
      spot.shadow.mapSize.set(1024, 1024);
      spot.shadow.camera.near = 2.5;
      spot.shadow.camera.far = 146;
      spot.shadow.bias = -0.00018;
      spot.shadow.normalBias = 0.07;
      spot.shadow.autoUpdate = false;
      spot.shadow.needsUpdate = true;
    }
    scene.add(spot, spot.target);
    spots.push(spot);
  }
  addArray(-73, -51, 35);
  addArray(73, -51, 35);
  addArray(-72, 43, 32);
  addArray(72, 43, 32);

  const screenTexture = graphic(T, 1024, 392, (g, w, h) => {
    const grad = g.createLinearGradient(0, 0, w, h);
    grad.addColorStop(0, '#472a29');
    grad.addColorStop(0.5, '#191d20');
    grad.addColorStop(1, '#143f48');
    g.fillStyle = grad;
    g.fillRect(0, 0, w, h);
    g.textAlign = 'center';
    g.fillStyle = '#f2e9d4';
    g.font = '600 38px Arial';
    g.fillText('E M B E R   P A R K', w / 2, 62);
    g.fillStyle = '#c96d52';
    g.fillRect(70, 108, 222, 7);
    g.fillStyle = '#6ba7aa';
    g.fillRect(w - 292, 108, 222, 7);
    g.fillStyle = '#f3eee3';
    g.font = 'bold 92px Arial';
    g.fillText('VER', 182, 238);
    g.fillText('AZU', w - 182, 238);
    g.font = 'bold 139px Arial';
    g.fillText('2 – 1', w / 2, 253);
    g.fillStyle = '#c6bca6';
    g.font = '28px monospace';
    g.fillText('S E C O N D   H A L F', w / 2, 342);
    for (let y = 0; y < h; y += 4) {
      g.fillStyle = 'rgba(6,14,16,.14)';
      g.fillRect(0, y, w, 1);
    }
  });
  const scoreMat = new T.MeshStandardMaterial({
    map: screenTexture,
    emissiveMap: screenTexture,
    emissive: '#ffffff',
    emissiveIntensity: 0.28,
    roughness: 0.6
  });
  const sx = -42,
    sz = -51,
    sy = 26;
  for (const dx of [-6.5, 6.5]) {
    beam([sx + dx, 14, sz - 1.2], [sx + dx, sy + 3, sz - 1.2], 0.39, '#596266');
    beam([sx + dx, 16, sz - 5], [sx + dx, sy + 2, sz - 1], 0.27, '#737c79');
  }
  box([sx, sy, sz], [18.85, 7.6, 0.84], '#30383b', steel);
  const display = new T.Mesh(new T.PlaneGeometry(18.1, 6.94), scoreMat);
  display.position.set(sx, sy, sz + 0.435);
  scene.add(display);
  for (let i = 0; i < 8; i++) box([sx - 8 + i * 2.2, sy, sz - 0.56], [0.24, 6.92, 0.33], '#5f6866', steel);

  // Original LED perimeter sponsorship, printed as one repeating strip per side.
  const ad = graphic(T, 2048, 96, (g, w, h) => {
    const entries = [
      ['#762c26', '#ffe5cb', 'VERMILION  /  ATHLETIC'],
      ['#e1ddc6', '#293631', 'T E R R A C E'],
      ['#215862', '#e6f3e3', 'PORT   AZURE'],
      ['#283635', '#ead9af', 'EMBER PARK   ◆   MATCHDAY']
    ];
    entries.forEach(([bg, fg, label], i) => {
      const x = (i * w) / 4;
      g.fillStyle = bg;
      g.fillRect(x, 0, w / 4, h);
      g.fillStyle = fg;
      g.font = 'bold 30px Arial';
      g.textAlign = 'center';
      g.fillText(label, x + w / 8, 60);
    });
    for (let y = 0; y < h; y += 3) {
      g.fillStyle = 'rgba(5,9,8,.19)';
      g.fillRect(0, y, w, 1);
    }
  });
  const ads = [];
  function boards(x, z, length, rot, repeat) {
    const tx = ad.clone();
    tx.wrapS = T.RepeatWrapping;
    tx.repeat.x = repeat;
    tx.needsUpdate = true;
    const mat = new T.MeshStandardMaterial({
      map: tx,
      emissiveMap: tx,
      emissive: '#fff',
      emissiveIntensity: 0.16,
      roughness: 0.72,
      side: T.DoubleSide
    });
    const mesh = new T.Mesh(new T.PlaneGeometry(length, 1.02), mat);
    mesh.rotation.y = rot;
    mesh.position.set(x, 0.87, z);
    scene.add(mesh);
    ads.push(mat);
    box([x - Math.sin(rot) * 0.17, 0.81, z - Math.cos(rot) * 0.17], [length, 1.22, 0.26], '#36403e', steel, [
      0,
      rot,
      0
    ]);
    for (let j = 2; j < length; j += 5) {
      const u = j - length / 2;
      box([x + u * Math.cos(rot), 0.22, z - u * Math.sin(rot)], [0.18, 0.3, 0.76], '#586259', steel, [
        0,
        rot,
        0
      ]);
    }
  }
  boards(0, -37.5, 109, 0, 3);
  boards(-56.1, 0, 68, Math.PI / 2, 2);
  boards(56.1, 0, 68, -Math.PI / 2, 2);
  boards(-43.6, 38.3, 23, Math.PI, 0.65);
  boards(43.6, 38.3, 23, Math.PI, 0.65);
  kit.finish();
  return (t, n) => {
    const on = T.MathUtils.smoothstep(n, 0.12, 0.97);
    allLamps.emissiveIntensity = 0.035 + on * 5.8;
    scoreMat.emissiveIntensity = 0.27 + on * 2.3;
    for (const m of ads) m.emissiveIntensity = 0.12 + on * 0.69;
    for (const spot of spots) {
      spot.intensity = on * 11500;
      if (spot.castShadow && on > 0.01) spot.shadow.needsUpdate = true;
    }
    for (const { halo, dir } of flares) {
      camV.copy(camera.position).sub(halo.position).normalize();
      const facing = T.MathUtils.smoothstep(camV.dot(dir), -0.33, 0.9);
      halo.material.opacity = on * (0.12 + 0.84 * facing);
      halo.visible = n > 0.015;
    }
    beamMat.uniforms.amount.value = on * 0.056;
    for (const { air, dir } of beams) {
      air.visible = n > 0.025;
      if (!air.visible) continue;
      camV.copy(camera.position).sub(air.position).normalize();
      side.crossVectors(dir, camV).normalize();
      normal.crossVectors(side, dir);
      air.quaternion.setFromRotationMatrix(mat4.makeBasis(side, dir, normal));
    }
  };
}
