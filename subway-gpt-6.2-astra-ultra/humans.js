import * as T from 'three'

// An elliptical section has a width, depth and centerline offset. The
// last two fields bake in creases and shape the hairline or collar.
function outline(rows, sides = 7) {
  const pos = [],
    light = [],
    indices = []
  for (const [y, w, d, z = 0, shade = 1, tilt = 0] of rows) {
    const first = pos.length / 3
    for (let j = 0; j < sides; j++) {
      const a = (j * Math.PI * 2) / sides,
        c = Math.cos(a)
      pos.push(w * Math.sin(a), y + c * tilt, z + c * d)
      light.push(shade, shade, shade)
      if (first) {
        const i = first + j,
          n = first + ((j + 1) % sides)
        indices.push(i - sides, n - sides, i, i, n - sides, n)
      }
    }
  }
  const end = pos.length / 3 - sides
  for (let i = 1; i < sides - 1; i++) indices.push(0, i + 1, i, end, end + i, end + i + 1)
  const g = new T.BufferGeometry()
  g.setAttribute('position', new T.Float32BufferAttribute(pos, 3))
  g.setAttribute('color', new T.Float32BufferAttribute(light, 3))
  g.setIndex(indices)
  g.computeVertexNormals()
  return g
}

const jackets = [
  0x172334, 0x3d3432, 0xb39472, 0xc5682b, 0x34485e, 0x191d27, 0x33434a, 0x819283, 0x98231e, 0xe6af32, 0xc8bfb0,
  0x284c66, 0x433946, 0x853849, 0xa9b2bc, 0x263335, 0x243029, 0x348584, 0x787267
]
const skin = [0xc8866a, 0xe5af92, 0x71402c, 0x925838, 0xae6949, 0x593628, 0xc69d71, 0xeec4a0]
const pants = [0x1b283b, 0x22232c, 0x393a43, 0x354757, 0x2e2725, 0x232331, 0x665853]
const hair = [0x201922, 0x221a16, 0x3e2315, 0x211c1b, 0x120e13, 0xc59757, 0x946143, 0x371f15, 0x826d57, 0x968782]

export function humans(ctx, count) {
  const { scene, canvas } = ctx
  const clip = [
    new T.Plane(new T.Vector3(1, 0, 0), 24),
    new T.Plane(new T.Vector3(-1, 0, 0), 24),
    new T.Plane(new T.Vector3(0, 0, 1), 18),
    new T.Plane(new T.Vector3(0, 0, -1), 17)
  ]
  const cloth = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.91, clippingPlanes: clip })
  const ambient = canvas(64, 64, (g) => {
    const gradient = g.createRadialGradient(32, 32, 0, 32, 32, 32)
    gradient.addColorStop(0, 'rgba(0,0,0,.8)')
    gradient.addColorStop(0.4, 'rgba(0,0,0,.47)')
    gradient.addColorStop(1, 'rgba(0,0,0,0)')
    g.fillStyle = gradient
    g.fillRect(0, 0, 64, 64)
  })
  const shadowMat = new T.MeshBasicMaterial({
    map: ambient,
    transparent: true,
    depthWrite: false,
    clippingPlanes: clip
  })
  const shapes = {
    torso: outline(
      [
        [0.79, 0.184, 0.14, 0, 0.65],
        [0.83, 0.18, 0.129],
        [1.047, 0.145, 0.114, 0, 0.84],
        [1.224, 0.185, 0.127, 0.005],
        [1.324, 0.202, 0.09],
        [1.364, 0.117, 0.083, 0, 0.68]
      ],
      8
    ),
    coat: outline(
      [
        [0.646, 0.218, 0.23, 0.031, 0.65, 0.043],
        [0.821, 0.193, 0.145],
        [1.017, 0.154, 0.121, 0, 0.74],
        [1.198, 0.185, 0.137, 0.01],
        [1.305, 0.21, 0.102],
        [1.371, 0.108, 0.076, 0, 0.65]
      ],
      8
    ),
    face: outline(
      [
        [1.317, 0.062, 0.061, 0, 0.72],
        [1.414, 0.06, 0.058, 0.02, 0.66],
        [1.437, 0.077, 0.07, 0.042],
        [1.526, 0.097, 0.103, 0.019],
        [1.585, 0.093, 0.099, 0.017, 0.81],
        [1.641, 0.068, 0.068, 0.014]
      ],
      8
    ),
    hair: outline(
      [
        [1.505, 0.097, 0.106, 0.013, 0.8, 0.065],
        [1.596, 0.102, 0.111, 0.014, 1, 0.012],
        [1.654, 0.081, 0.09, 0.012],
        [1.672, 0.038, 0.037, 0.009]
      ],
      8
    ),
    long: outline(
      [
        [1.272, 0.12, 0.066, -0.077, 0.7],
        [1.38, 0.126, 0.074, -0.073],
        [1.521, 0.111, 0.106, 0.01, 1, 0.07],
        [1.608, 0.11, 0.122, 0.014],
        [1.672, 0.055, 0.054, 0.009]
      ],
      8
    ),
    beanie: outline(
      [
        [1.544, 0.111, 0.119, 0.014, 1, 0.023],
        [1.614, 0.115, 0.125, 0.014],
        [1.665, 0.098, 0.105, 0.011],
        [1.707, 0.027, 0.024, 0]
      ],
      8
    ),
    collar: outline(
      [
        [1.305, 0.112, 0.108, 0.014, 0.57],
        [1.36, 0.117, 0.112, 0.002],
        [1.415, 0.091, 0.087, 0.005]
      ],
      7
    ),
    thigh: outline(
      [
        [-0.45, 0.062, 0.062, 0, 0.84],
        [-0.152, 0.085, 0.091],
        [-0.01, 0.084, 0.092, 0, 0.53]
      ],
      6
    ),
    calf: outline(
      [
        [-0.4, 0.055, 0.055, 0, 0.68],
        [-0.15, 0.065, 0.076, -0.013],
        [0.021, 0.061, 0.064]
      ],
      6
    ),
    shoe: outline(
      [
        [-0.09, 0.065, 0.14, 0.053, 0.58],
        [-0.045, 0.066, 0.137, 0.053],
        [0.023, 0.049, 0.069, -0.006]
      ],
      6
    ),
    arm: outline(
      [
        [-0.288, 0.056, 0.062, 0, 0.76],
        [-0.14, 0.064, 0.07],
        [0, 0.074, 0.08],
        [0.06, 0.042, 0.052]
      ],
      6
    ),
    forearm: outline(
      [
        [-0.22, 0.051, 0.047],
        [-0.022, 0.058, 0.061],
        [0.027, 0.051, 0.052, 0, 0.67]
      ],
      6
    ),
    hand: outline(
      [
        [-0.125, 0.027, 0.036, 0, 0.83],
        [-0.074, 0.042, 0.05],
        [0.021, 0.029, 0.038]
      ],
      5
    ),
    pack: outline(
      [
        [0.91, 0.11, 0.08, -0.145, 0.55],
        [1, 0.148, 0.089, -0.161],
        [1.278, 0.142, 0.078, -0.144],
        [1.332, 0.071, 0.061, -0.136]
      ],
      7
    ),
    tote: outline(
      [
        [-0.41, 0.047, 0.12],
        [-0.378, 0.084, 0.14],
        [-0.118, 0.055, 0.133, 0, 0.61]
      ],
      6
    ),
    trim: new T.BoxGeometry(),
    shadow: new T.PlaneGeometry(0.87, 1.34).rotateX(-Math.PI / 2)
  }
  shapes.trim.setAttribute(
    'color',
    new T.Float32BufferAttribute(new Float32Array(shapes.trim.attributes.position.count * 3).fill(1), 3)
  )
  // Collect colors by shape, so optional pieces have no unused instances.
  const people = [],
    buckets = new Map()
  let seed = 4137
  function rand() {
    seed = (Math.imul(1664525, seed) + 1013904223) >>> 0
    return seed / 4294967296
  }
  function pick(palette) {
    return palette[Math.floor(rand() * palette.length)]
  }
  function piece(shape, color) {
    if (!buckets.has(shape)) buckets.set(shape, [])
    const list = buckets.get(shape)
    const part = { index: list.length, color }
    list.push(part)
    return part
  }
  for (let i = 0; i < count; i++) {
    const outer = pick(jackets),
      trouser = pick(pants),
      boots = pick([0x17141b, 0x282122, 0x443025, 0xbfbfc2])
    const complexion = pick(skin),
      accessory = pick(jackets)
    const bag = rand() < 0.26,
      carried = !bag && rand() < 0.24
    const torso = rand() < 0.25 ? 'coat' : 'torso'
    const p = {
      size: 0.906 + rand() * 0.17,
      breadth: 0.837 + rand() * 0.206,
      body: piece(torso, outer),
      face: piece('face', complexion),
      hair: piece(rand() < 0.32 ? 'long' : 'hair', pick(hair)),
      nose: piece('trim', complexion),
      lips: piece('trim', 0x764639),
      shadow: piece('shadow', 0x000000),
      hat: rand() < 0.17 && piece('beanie', accessory),
      scarf: rand() < 0.38 && piece('collar', accessory),
      pack: bag && piece('pack', accessory),
      tote: carried && piece('tote', pick([0x6a402c, 0xd59d61, 0x29222c, 0x9b493b])),
      joints: []
    }
    for (const side of [-1, 1]) {
      p.joints.push({
        side,
        thigh: piece('thigh', trouser),
        calf: piece('calf', trouser),
        shoe: piece('shoe', boots),
        arm: piece('arm', outer),
        forearm: piece('forearm', outer),
        hand: piece('hand', complexion),
        eye: piece('trim', 0x251e21),
        strap: bag && piece('trim', 0x22262f),
        handle: carried && piece('trim', 0x65432b)
      })
    }
    people.push(p)
  }
  const color = new T.Color()
  const hidden = new T.Matrix4().makeTranslation(0, -1000, 0)
  for (const [shape, parts] of buckets) {
    const mesh = new T.InstancedMesh(shapes[shape], shape === 'shadow' ? shadowMat : cloth, parts.length)
    mesh.frustumCulled = false
    mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
    scene.add(mesh)
    for (const part of parts) {
      part.mesh = mesh
      mesh.setMatrixAt(part.index, hidden)
      mesh.setColorAt(part.index, color.setHex(part.color))
    }
  }
  const matrix = new T.Matrix4()
  let ox, oy, oz, cy, sy, sx, syz
  function place(part, x, y, z, swing = 0, w = 1, h = 1, d = 1) {
    if (!part) return
    const c = Math.cos(swing),
      s = Math.sin(swing)
    w *= sx
    h *= syz
    d *= syz
    matrix.set(
      w * cy,
      -h * sy * s,
      d * sy * c,
      ox + cy * sx * x + sy * syz * z,
      0,
      h * c,
      d * s,
      oy + syz * y,
      -w * sy,
      -h * cy * s,
      d * cy * c,
      oz - sy * sx * x + cy * syz * z,
      0,
      0,
      0,
      1
    )
    part.mesh.setMatrixAt(part.index, matrix)
    part.mesh.instanceMatrix.needsUpdate = true
  }
  return function pose(index, x, y, z, orientation, cycle, amount, t) {
    const p = people[index]
    if (y < -100 && p.hidden) return
    p.hidden = y < -100
    ox = x
    oy = y
    oz = z
    sy = Math.sin(orientation)
    cy = Math.cos(orientation)
    syz = p.size
    sx = p.size * p.breadth

    const stride = Math.sin(cycle) * amount,
      lift = Math.cos(cycle) * amount
    const breath = 0.006 * Math.cos(t * Math.PI * 0.6 + index) * (1 - amount)
    const rise = breath - 0.051 * stride * stride
    place(p.shadow, 0, 0.022, 0)
    place(p.body, 0, rise, 0)
    place(p.scarf, 0, rise, 0)
    place(p.pack, 0, rise, 0)

    // Heads turn slightly as commuters watch the platform.
    const gaze = orientation + (0.28 - amount * 0.2) * Math.sin(t * Math.PI * 0.2 + index * 5.7)
    sy = Math.sin(gaze)
    cy = Math.cos(gaze)
    place(p.face, 0, rise, 0)
    place(p.hair, 0, rise, 0)
    place(p.hat, 0, rise, 0)
    place(p.nose, 0, 1.497 + rise, 0.12, 0.37, 0.023, 0.041, 0.022)
    place(p.lips, 0, 1.467 + rise, 0.114, 0, 0.029, 0.006, 0.009)
    for (const joint of p.joints) place(joint.eye, joint.side * 0.034, 1.527 + rise, 0.109, 0, 0.018, 0.008, 0.011)
    sy = Math.sin(orientation)
    cy = Math.cos(orientation)
    for (const joint of p.joints) {
      const side = joint.side
      const phase = side * stride
      const hipX = side * 0.089,
        hipY = 0.868 + rise
      const footZ = 0.294 * phase + side * 0.041 * (1 - amount)
      const footY = 0.09 + 0.117 * Math.max(0, lift * side) ** 2
      // Two-link inverse kinematics keeps a sole on the ground while
      // the other knee comes up through the recovery half of the cycle.
      const thigh = 0.402,
        shin = 0.384
      const legLength = Math.hypot(footZ, hipY - footY)
      const bend = (thigh * thigh + legLength * legLength - shin * shin) / (2 * thigh * legLength)
      const angle = Math.atan2(footZ, hipY - footY) + Math.acos(Math.min(1, bend))
      const kneeY = hipY - thigh * Math.cos(angle)
      const kneeZ = thigh * Math.sin(angle)
      place(joint.thigh, hipX, hipY, 0, angle)
      place(joint.calf, hipX, kneeY, kneeZ, Math.atan2(footZ - kneeZ, kneeY - footY))
      place(joint.shoe, hipX, footY, footZ, -0.235 * Math.max(0, lift * side))

      const holding = side === 1 && p.tote
      const shoulder = 1.268 + rise
      const armX = 0.197 * side
      const armAngle = -0.098 - phase * (holding ? 0.091 : 0.348)
      const elbowAngle = armAngle + 0.21 + (holding ? 0 : 0.24 * Math.max(0, -phase))
      const elbowY = shoulder - 0.267 * Math.cos(armAngle)
      const elbowZ = 0.267 * Math.sin(armAngle)
      const wristY = elbowY - 0.21 * Math.cos(elbowAngle)
      const wristZ = elbowZ + 0.21 * Math.sin(elbowAngle)
      place(joint.strap, 0.103 * side, 1.174 + rise, 0.093, 0.015, 0.033, 0.296, 0.022)
      place(joint.arm, armX, shoulder, 0, armAngle)
      place(joint.forearm, armX * 1.08, elbowY, elbowZ, elbowAngle)
      place(joint.hand, armX * 1.16, wristY, wristZ, elbowAngle)
      if (holding) {
        place(p.tote, 0.253, wristY - 0.053, wristZ)
        for (const j of p.joints)
          place(j.handle, 0.249, wristY - 0.146, wristZ + 0.04 * j.side, 0.35 * j.side, 0.015, 0.119, 0.014)
      }
    }
  }
}
