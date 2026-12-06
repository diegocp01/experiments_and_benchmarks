import * as THREE from 'three'

export function buildStrata(ctx) {
  const { box, geom, cylinder, beam, group, mat } = ctx
  const stone = new THREE.MeshStandardMaterial({ roughness: 0.96 })
  stone.userData.finish = 'STONE'
  let seed = 589332
  function random() {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
    return seed / 4294967296
  }
  function rock(x0, x1, y0, y1, z0, z1) {
    box((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2, x1 - x0, y1 - y0, z1 - z0, stone)
  }
  // Rough underside. Coincident vertices on adjoining faces receive the same displacement.
  const foundation = new THREE.BoxGeometry(48, 1.62, 35, 64, 3, 48)
  const p = foundation.attributes.position
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i),
      y = p.getY(i),
      z = p.getZ(i)
    const weight = (0.81 - y) / 1.62
    const relief =
      0.27 * Math.sin(x * 0.84) +
      0.24 * Math.sin(z * 1.12) +
      0.17 * Math.sin(x * 8.32 + z * 9.16) +
      0.14 * Math.cos(z * 13.1 - x * 14.82)
    p.setXYZ(i, x - weight * 0.022 * x * (1 + relief), y + weight * relief, z - weight * 0.03 * z * (1 + relief))
  }
  foundation.computeVertexNormals()
  geom(foundation, stone).position.set(0, -18.19, -0.5)
  const cx = -10.3,
    cy = -15.2,
    r = 1.53,
    floor = -16.68
  rock(-24, 15.14, -17.38, -11.72, -18, 13.65)
  const front = new THREE.Shape()
  front.moveTo(-24, -17.38)
  front.lineTo(5.4, -17.38)
  front.lineTo(5.4, -11.72)
  front.lineTo(-24, -11.72)
  front.closePath()
  const arch = new THREE.Path()
  arch.moveTo(cx - r, floor)
  arch.lineTo(cx - r, cy)
  arch.absarc(cx, cy, r, Math.PI, 0, true)
  arch.lineTo(cx + r, floor)
  arch.closePath()
  front.holes.push(arch)
  geom(new THREE.ExtrudeGeometry(front, { bevelEnabled: false, depth: 3.35, curveSegments: 22 }), stone).position.z =
    13.65
  rock(-24, 24, -5.23, -1.12, -10, 2.54)
  rock(-24, 24, -11.72, -5.23, -10, -4)
  rock(-24, 24, -11.72, -6.12, -10.35, -10)
  rock(-24, 24, -11.72, -6.12, 4, 7.65)
  rock(-24, 24, -11.72, -9.6, -4, 4)
  rock(-24, 24, -6, -5.23, -4, 2.54)
  rock(-21.13, 21.13, -9.6, -6, -4, 4)

  const steel = mat(0x747479, 0.36, 0.48)
  const iron = mat(0x352e32, 0.46, 0.31)
  const copper = mat(0xaf6335, 0.42, 0.38)
  const black = new THREE.MeshBasicMaterial({ color: 0x0a0a0c })
  const concrete = new THREE.MeshStandardMaterial({ color: 0x81766d, roughness: 0.9 })
  concrete.userData.finish = 'CONCRETE'
  const rust = new THREE.MeshStandardMaterial({ color: 0x763929, roughness: 0.62 })
  rust.userData.finish = 'CONCRETE'
  const light = mat(0xffaa40, 0.5, 0, 5.8)
  function frame(x, z, rotation) {
    const f = group()
    f.position.set(x, 0, z)
    f.rotation.y = rotation
    return f
  }
  function ring(f, x, y, z, radius, thickness, material) {
    const mesh = geom(new THREE.TorusGeometry(radius, thickness, 4, radius > 0.25 ? 20 : 14), material, f)
    mesh.position.set(x, y, z)
    return mesh
  }
  function worklight(f, x, y, z) {
    cylinder(x, y, z, 0.107, 0.095, 0.253, light, f)
    for (const sign of [-1, 1]) cylinder(x, y + sign * 0.136, z, 0.139, 0.135, 0.04, iron, f)
    for (let i = 0; i < 6; i++) {
      const a = (i * Math.PI) / 3
      box(x + 0.114 * Math.sin(a), y, z + 0.114 * Math.cos(a), 0.015, 0.279, 0.014, iron, f)
    }
    cylinder(x, y + 0.219, z, 0.051, 0.169, 0.132, steel, f)
  }

  // The stone texture carries continuous bedding through the relief and loose fragments.
  const clast = new THREE.IcosahedronGeometry(1, 0)
  const pebble = new THREE.OctahedronGeometry(1, 0)
  function strata(f, x0, x1, y0, y1) {
    const w = x1 - x0,
      h = y1 - y0
    const relief = new THREE.PlaneGeometry(w, h, Math.ceil(w * 2.7), Math.ceil(h * 4.7))
    const points = relief.attributes.position
    for (let i = 0; i < points.count; i++) {
      const x = points.getX(i),
        y = points.getY(i)
      const edge = Math.min((w / 2 - Math.abs(x)) * 3, (h / 2 - Math.abs(y)) * 4, 1)
      const band = 0.5 + 0.5 * Math.sin(15 * (y + 0.21 * Math.sin(x * 0.65)))
      points.setXYZ(
        i,
        x + 0.19 * (random() - 0.5) * edge,
        y + 0.11 * (random() - 0.5) * edge,
        0.001 + edge * (0.02 + 0.16 * random() ** 2 * band)
      )
    }
    relief.computeVertexNormals()
    geom(relief, stone, f).position.set((x0 + x1) / 2, (y0 + y1) / 2, 0)
    for (let i = 0; i < w * h * 1.88; i++) {
      const x = x0 + w * random(),
        y = y0 + h * random()
      const r = 0.035 + 0.223 * random() ** 3
      const ob = geom(r > 0.13 ? clast : pebble, stone, f)
      ob.position.set(x, y, 0.049)
      ob.scale.set(r * (1.35 + random()), r * (0.5 + random() * 0.36), r)
      ob.rotation.z = (random() - 0.5) * 0.41
    }
  }
  function cutPipe(f, x, y, radius, material) {
    const end = 0.46 + random() * 0.12
    beam([x, y, -0.04], [x, y, end], radius, material, f, 20)
    ring(f, x, y, end - 0.112, radius, radius * 0.074, iron)
    beam([x, y, end], [x, y, end + 0.012], radius * 0.86, black, f, 20)
    ring(f, x, y, end, radius * 0.93, radius * 0.081, material)
  }
  function ductBank(f, x, y) {
    box(x, y, 0.11, 2.16, 1.14, 0.41, concrete, f)
    for (let i = 0; i < 4; i++) {
      for (const s of [-1, 1]) cutPipe(f, x + (i - 1.5) * 0.486, y + s * 0.24, 0.174, i < 3 ? rust : iron)
    }
  }
  function pipeRun(f, x0, x1, y, z, radius, material) {
    beam([x0, y, z], [x1, y, z], radius, material, f, 16)
    for (const x of [x0, x1]) {
      beam([x, y, z], [x, y, z - 0.64], radius, material, f)
      ctx.ball(x, y, z, radius, radius, radius, material, f)
    }
    for (let x = x0 + 0.45; x < x1 - 0.12; x += 1.94) {
      box(x, y, z - radius - 0.14, 0.14, radius * 2 + 0.15, 0.34, iron, f)
      beam([x - 0.038, y, z], [x + 0.038, y, z], radius + 0.025, steel, f, 16)
    }
  }
  const face = frame(0, 17, 0),
    rear = frame(0, -18, Math.PI)
  strata(face, -24, cx - 1.93, -17.38, -11.72)
  strata(face, cx + 1.93, 5.4, -17.38, -11.72)
  strata(face, cx - 1.93, cx + 1.93, cy + 1.96, -11.72)
  strata(rear, -15.14, 24, -17.38, -11.72)
  for (const f of [face, rear]) {
    const s = f === face ? 1 : -1
    cutPipe(f, -20.85 * s, -13.22, 0.59, rust)
    cutPipe(f, -19.54 * s, -13.22, 0.45, rust)
    cutPipe(f, -18.55 * s, -13.11, 0.26, steel)
    ductBank(f, 0.82 * s, -15.36)
  }
  for (const [dy, radius, material] of [
    [0, 0.14, rust],
    [0.39, 0.085, copper],
    [0.62, 0.067, iron]
  ]) {
    pipeRun(face, -7.42, 3.61, -13.12 + dy, 0.32, radius, material)
    pipeRun(rear, -12.6, 8.28, -13.56 + dy, 0.32, radius, material)
  }

  function sewer() {
    // Brick-by-brick ring, with a thick front collar and a barred recess at the back.
    const bricks = [0x87432a, 0x744237, 0x72351f, 0x8f4427, 0x58312b, 0x9b5933]
    const tone = () => bricks[Math.floor(random() * bricks.length)]
    const radial = 27
    const arc = Math.PI / radial
    const wedge = new THREE.Shape()
    wedge.moveTo(1.39, 0)
    wedge.lineTo(1.85, 0)
    wedge.lineTo(1.85 * Math.cos(arc - 0.006), 1.85 * Math.sin(arc - 0.006))
    wedge.lineTo(1.39 * Math.cos(arc - 0.006), 1.39 * Math.sin(arc - 0.006))
    const brick = new THREE.ExtrudeGeometry(wedge, { bevelEnabled: false, depth: 0.28 })
    for (let row = 0; row < 12; row++) {
      const z = -0.292 * row
      for (let j = 0; j < radial; j++) {
        const block = geom(brick, tone(), face)
        block.position.set(cx, cy, z)
        block.rotation.z = j * arc
      }
      for (let i = 0; i < 10; i++)
        for (const s of [-1, 1]) {
          box(cx + 1.62 * s, cy - 0.148 * (i + 0.5), z + 0.141, 0.46, 0.14, 0.281, tone(), face)
        }
    }
    box(cx, cy, -3.31, 3, 3.1, 0.047, black, face)
    for (let k = -5; k <= 5; k++) box(cx + k * 0.24, cy, -2.97, 0.037, 2.88, 0.042, iron, face)
    box(cx, cy - 0.09, -2.97, 2.87, 0.072, 0.08, iron, face)
    box(cx, floor - 0.13, -1.5, 3.7, 0.28, 3.56, concrete, face)
    for (const side of [-1, 1]) box(cx + side, floor + 0.151, -1.49, 0.78, 0.302, 3.52, concrete, face)
    for (let i = 0; i < 3; i++) {
      const y = floor + 0.77 + i * 0.273
      beam([cx - 1.24, y, -3.3], [cx - 1.24, y, 0.27], 0.085, copper, face)
      beam([cx - 1.24, y, 0.27], [cx - 1.24, y, 0.283], 0.067, black, face)
    }
    worklight(face, cx - 1.01, cy + 0.39, -0.61)
    beam([cx - 1.01, cy + 0.64, -0.61], [cx - 1.01, cy + 1, -0.61], 0.024, steel, face)
    const time = { value: 0 }
    const water = new THREE.ShaderMaterial({
      uniforms: { time },
      vertexShader: `
        varying vec2 surface;
        void main() {
          surface = uv;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.);
        }`,
      fragmentShader: `
        varying vec2 surface;
        uniform float time;
        void main() {
          vec2 p=surface;
          float theta=sin(p.x*17.+sin(time));
          float ripple=sin(p.y*98.+4.*time+theta)*.6+sin(p.y*147.+5.*time+p.x*9.)*.36;
          float glint=pow(max(ripple,0.),2.5)*exp(-abs(p.x-.25)*6.);
          gl_FragColor=vec4(vec3(.03,.062,.063)*(1.+ripple*.4)+glint*vec3(2.,.71,.11),1.);
        }`
    })
    ctx.plane(cx, floor + 0.164, -1.51, 1.22, 3.56, water, face).rotation.x = -Math.PI / 2
    box(cx, floor + 0.082, 0.26, 1.21, 0.162, 0.02, 0x344448, face)
    ctx.updates.push((t) => (time.value = t * Math.PI))
  }
  sewer()

  function valve(f, x, y, z) {
    const red = mat(0xb4311a, 0.55, 0.2)
    beam([x, y, z - 0.37], [x, y, z + 0.035], 0.07, steel, f)
    ring(f, x, y, z, 0.279, 0.031, red)
    for (let i = 0; i < 5; i++) {
      const a = (i * 2 * Math.PI) / 5
      beam([x, y, z], [x + 0.27 * Math.cos(a), y + 0.27 * Math.sin(a), z], 0.017, red, f)
    }
  }

  function fan(f, x, y, z, speed) {
    box(x, y, z - 0.45, 2.27, 2.23, 0.88, steel, f)
    beam([x, y, z - 0.1], [x, y, z + 0.01], 1.017, black, f, 32)
    ring(f, x, y, z + 0.13, 1, 0.099, iron)
    ring(f, x, y, z + 0.264, 0.98, 0.022, steel)
    const rotor = group(f, true)
    rotor.position.set(x, y, z + 0.11)
    beam([0, 0, -0.1], [0, 0, 0.087], 0.19, steel, rotor)
    const profile = new THREE.Shape()
    profile.moveTo(0.12, 0.07)
    profile.lineTo(0.854, 0.148)
    profile.lineTo(0.878, -0.136)
    profile.lineTo(0.756, -0.279)
    profile.lineTo(0.16, -0.08)
    const blade = new THREE.ExtrudeGeometry(profile, { depth: 0.028, bevelEnabled: false }).rotateX(0.304)
    for (let k = 0; k < 6; k++) {
      geom(blade, steel, rotor).rotation.z = (k * Math.PI) / 3
    }
    for (let i = 1; i < 7; i++) ring(f, x, y, z + 0.26, i * 0.137, 0.009, iron)
    for (let k = 0; k < 6; k++) box(x, y, z + 0.26, 0.018, 1.98, 0.023, iron, f).rotation.z = (k * Math.PI) / 6
    ctx.updates.push((t) => (rotor.rotation.z = t * speed * Math.PI))
  }

  function utilities(f, side) {
    for (const x of [-3.91, 3.91]) box(x, -7.8, -1.29, 0.28, 3.65, 3.11, concrete, f)
    for (const y of [-9.48, -6.11]) box(0, y, -1.29, 8.1, 0.26, 3.13, concrete, f)
    box(0, -7.78, -2.71, 8, 3.4, 0.34, concrete, f)
    for (let i = -2; i <= 2; i++) box(i * 1.52, -7.8, -2.5, 0.07, 3.05, 0.13, iron, f)
    for (const x of [-2.3, 2.3]) worklight(f, x, -6.505, -0.75)
    fan(f, side > 0 ? 0.68 : -0.04, -7.72, -1.64, side > 0 ? 1.1 : 0.8)
    if (side < 0) {
      fan(f, 2.44, -7.72, -1.64, 1.2)
    } else {
      for (const x of [2.31, 3.16]) {
        box(x, -8.27, -1.86, 0.78, 2.14, 0.63, 0x545a54, f)
        box(x, -7.74, -1.52, 0.67, 0.54, 0.06, iron, f)
        for (const j of [-1, 0, 1]) {
          const u = x + j * 0.176
          box(u, -7.65, -1.48, 0.129, 0.083, 0.035, mat(0xc5c6ad, 0.7, 0, 0.2), f)
          box(u, -7.86, -1.48, 0.047, 0.039, 0.035, mat(j ? 0x2dff93 : 0xff2309, 0.6, 0, 1.8), f)
        }
        for (let k = 0; k < 8; k++) box(x, -8.43 - k * 0.051, -1.537, 0.53, 0.024, 0.035, iron, f)
        beam([x, -7.23, -1.86], [x, -6.18, -1.86], 0.041, iron, f)
      }
    }
    for (let i = 0; i < (side > 0 ? 4 : 3); i++) {
      const x = -3.24 + i * 0.706
      const radius = i % 2 ? 0.126 : 0.196
      const z = -1.55
      cylinder(x, -7.8, z, radius, radius, 3.25, i % 2 ? copper : rust, f)
      for (const y of [-8.95, -8.32, -7.83, -6.49]) {
        cylinder(x, y, z, radius + 0.065, radius + 0.065, 0.128, steel, f)
        cylinder(x, y, z, radius + 0.076, radius + 0.076, 0.025, iron, f)
      }
      if (!(i % 2)) valve(f, x, -8.09, z + 0.46)
    }
    for (const s of [-1, 1]) {
      for (const x of [0.71, 2.18, 3.62]) box(s * x, -8.87, -0.01, 0.046, 0.94, 0.051, iron, f)
      for (const y of [-8.43, -8.91]) box(s * 2.18, y, -0.01, 2.94, 0.043, 0.047, 0xda942e, f)
    }
  }

  for (const side of [-1, 1]) {
    const f = frame(24 * side, 0, (Math.PI * side) / 2)
    // The side rooms occupy the central core between the two upper tracks.
    function strataZ(z0, z1, y0, y1) {
      strata(f, side > 0 ? -z1 : z0, side > 0 ? -z0 : z1, y0, y1)
    }
    strataZ(-10, 2.54, -5.23, -1.12)
    strataZ(-10, -4.12, -11.72, -5.23)
    strataZ(4.12, 7.65, -11.72, -6.12)
    strataZ(-4.12, 2.54, -5.93, -5.23)
    strataZ(-4.12, 4.12, -11.72, -9.69)
    utilities(f, side)
    ductBank(f, 7.82 * side, -2.34)
    cutPipe(f, -1.12 * side, -2.26, 0.61, rust)
    cutPipe(f, 0.27 * side, -2.26, 0.45, rust)
    cutPipe(f, 1.41 * side, -2.26, 0.33, iron)
    for (let i = 0; i < 5; i++) {
      const y = -3.46 - i * 0.165
      const wire = i === 1 ? copper : mat(0x1b1d21, 0.46, 0.07)
      let last = null
      for (let j = 0; j <= 32; j++) {
        const x = ((j / 32) * 10.57 - 1.64) * side
        const sag = 0.03 * (1 - Math.cos(j * Math.PI * 0.5))
        const to = [x, y - sag * (1 + i * 0.07), 0.309]
        if (last) beam(last, to, 0.071, wire, f)
        if (i === 2 && j % 4 === 0) box(x, y, 0.285, 0.076, 0.88, 0.25, steel, f)
        last = to
      }
    }
    if (side < 0) {
      strataZ(-18, 17, -17.38, -11.72)
      pipeRun(f, -14, 8.55, -12.8, 0.46, 0.24, rust)
      pipeRun(f, -14, 7.12, -13.31, 0.38, 0.133, copper)
      valve(f, 2.75, -12.8, 0.98)
      cutPipe(f, 12.53, -13.65, 0.51, steel)
      cutPipe(f, 13.73, -13.65, 0.38, steel)
      ductBank(f, -8.6, -15.03)
    }
  }
}
