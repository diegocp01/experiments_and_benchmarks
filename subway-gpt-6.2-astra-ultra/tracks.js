import * as THREE from 'three'

// Glazed bricks around a blue tesserae name tablet. Age and runoff are
// baked into the material so passing headlights still pick up the grout.
function tilework(ctx, random) {
  const texture = ctx.canvas(2048, 768, (g, w, h) => {
    function fill(x, y, width, height, color) {
      g.fillStyle = color
      g.fillRect(x, y, width, height)
    }
    fill(0, 0, w, h, '#6d706b')
    for (let y = 0; y < h; y += 16) {
      const band = y >= 96 && y < 176
      const stripe = y === 96 || y === 160 || y === 608
      for (let x = -(y % 32); x < w; x += 32) {
        fill(x + 1, y + 1, 31, 15, stripe ? '#1a2734' : band ? '#19709a' : y > 608 ? '#535359' : '#dee0d8')
        fill(x + 1, y + 1, 31, 1, '#ffffff58')
        fill(x + 1, y + 1, 31, 15, 'rgba(18,20,28,' + random() * 0.13 + ')')
        if (random() < 0.1) fill(x + 2, y + 2, 2, 3, '#837869')
      }
    }
    // Double Greek-key border.
    const mx = 705,
      my = 207,
      mw = 638,
      mh = 156
    for (const [inset, color] of [
      [0, '#814631'],
      [5, '#d8bb83'],
      [8, '#18426e'],
      [20, '#c8b28c'],
      [24, '#0a284c']
    ])
      fill(mx + inset, my + inset, mw - 2 * inset, mh - 2 * inset, color)
    for (let x = mx + 11; x < mx + mw - 20; x += 20)
      for (const y of [my + 11, my + mh - 17]) {
        fill(x, y, 14, 6, '#ca9751')
        fill(x + 3, y + 2, 12, 2, '#163754')
      }
    g.font = 'bold 87px Georgia'
    g.textAlign = 'center'
    g.fillStyle = '#fff6dc'
    g.fillText('MERCER ST.', w / 2, my + 107, mw - 91)
    for (let y = 0; y < mh; y += 5)
      for (let x = 0; x < mw; x += 5) {
        fill(mx + x, my + y, 1, 5, '#3f352940')
        fill(mx + x, my + y, 5, 1, '#30323f45')
        fill(mx + x + 1, my + y + 1, 4, 4, 'rgba(239,242,218,' + random() * 0.18 + ')')
      }
    for (let i = 0; i < 270; i++) {
      const x = random() * w,
        length = 100 + random() ** 2 * 580
      const streak = g.createLinearGradient(0, 0, 0, length)
      streak.addColorStop(0, '#60380d23')
      streak.addColorStop(1, '#513b2100')
      fill(x, 0, 1 + random() ** 2 * 29, length, streak)
    }
    for (let i = 0; i < 18000; i++) fill(random() * w, random() * h, 1 + random() * 3, 1, '#15131a25')
    const shade = g.createLinearGradient(0, 0, 0, h)
    for (const [stop, alpha] of [
      [0, 0.76],
      [0.2, 0.03],
      [0.38, 0.01],
      [0.74, 0.3],
      [1, 0.82]
    ])
      shade.addColorStop(stop, 'rgba(16,20,25,' + alpha + ')')
    fill(0, 0, w, h, shade)
  })
  return new THREE.MeshStandardMaterial({
    map: texture,
    roughness: 0.45,
    metalness: 0.1,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1
  })
}

function ballast(ctx, random) {
  const map = ctx.canvas(512, 512, (g, w, h) => {
    g.fillStyle = '#18181c'
    g.fillRect(0, 0, w, h)
    for (let i = 0; i < 38000; i++) {
      const x = random() * w,
        y = random() * h,
        r = 1 + random() * 6
      const c = Math.floor(32 + random() * 68)
      g.fillStyle = 'rgb(' + c + ',' + (c - 3) + ',' + (c - 6) + ')'
      g.beginPath()
      g.moveTo(x - r, y)
      g.lineTo(x, y - r * 0.83)
      g.lineTo(x + r, y + r * 0.5)
      g.lineTo(x - r * 0.3, y + r)
      g.fill()
      g.fillStyle = '#11121a6c'
      g.fillRect(x - r / 2, y + r * 0.47, r, r * 0.45)
    }
  })
  map.wrapS = THREE.RepeatWrapping
  map.repeat.x = 12
  return new THREE.MeshStandardMaterial({ map, roughness: 0.82 })
}

// Cast portal segments run from the spring line to the crown. Their
// elliptical inner radius clears the shoulders of the car at the section.
function portalSegment(a, b, depth) {
  const shape = new THREE.Shape()
  shape.moveTo(Math.cos(a) * 1.766, Math.sin(a) * 1.765)
  shape.lineTo(Math.cos(b) * 1.766, Math.sin(b) * 1.765)
  shape.lineTo(Math.cos(b) * 2.22, Math.sin(b) * 2.21)
  shape.lineTo(Math.cos(a) * 2.22, Math.sin(a) * 2.21)
  return new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: false })
    .translate(0, 0, -depth / 2)
    .rotateY(-Math.PI / 2)
}

function portalLining(width, height, depth) {
  const shape = new THREE.Shape()
  shape.moveTo(-2.17, -0.35)
  shape.lineTo(-2.17, height)
  shape.lineTo(width, height)
  shape.lineTo(width, -0.35)
  shape.lineTo(1.79, -0.35)
  shape.absarc(0, 2.79, 1.79, 0, Math.PI, false)
  shape.lineTo(-1.79, -0.35)
  shape.closePath()
  return new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: false, curveSegments: 12 })
    .translate(0, 0, -depth / 2)
    .rotateY(-Math.PI / 2)
}

export function buildTracks(ctx) {
  let state = 913
  const random = () => (state = Math.imul(state, 16807) >>> 0) / 4294967296
  const tiles = tilework(ctx, random),
    gravel = ballast(ctx, random)
  const steel = ctx.mat(0xc0bab3, 0.23, 0.66)
  const dark = 0x24242a,
    iron = ctx.mat(0x634c42, 0.48, 0.44)
  const concrete = new THREE.MeshStandardMaterial({ color: 0x897f71, roughness: 0.88 })
  concrete.userData.finish = 'CONCRETE'
  const lining = new THREE.MeshStandardMaterial({ color: 0x4d413a, roughness: 0.83 })
  lining.userData.finish = 'CONCRETE'
  const stones = Array.from({ length: 19 }, (_, i) =>
    portalSegment((Math.PI * i) / 19 + 0.001, (Math.PI * (i + 1)) / 19 - 0.001, 0.539)
  )
  // Local Z always faces the open edge, and local Y starts at the rails.
  for (const id of [0, 1, 2]) {
    const lower = id === 2
    const length = lower ? 35 : 48,
      half = length / 2
    const origin = ctx.group()
    origin.position.set(lower ? 21.25 : 0, lower ? -17 : -11.35, [9.75, -12.5, -0.5][id])
    origin.rotation.y = [0, Math.PI, Math.PI / 2][id]
    const box = (...args) => ctx.box(...args, origin)
    const beam = (a, b, r, m) => ctx.beam(a, b, r, m, origin, 8)
    const plane = (...args) => ctx.plane(...args, origin)
    box(0, -0.354, 0, length, 0.072, 3.79, dark)
    plane(0, -0.315, 0, length, 3.76, gravel).rotation.x = -Math.PI / 2
    for (let x = -half + 0.19; x < half - 0.14; x += 0.57) {
      box(x, -0.255, 0, 0.195, 0.125, 2.71, random() > 0.5 ? 0x463b36 : 0x38332f)
      for (const z of [-0.753, 0.753]) {
        box(x, -0.183, z, 0.192, 0.025, 0.302, iron)
        for (const s of [-1, 1]) box(x, -0.151, z + s * 0.094, 0.073, 0.034, 0.048, dark)
      }
    }
    for (const z of [-0.753, 0.753]) {
      box(0, -0.159, z, length, 0.029, 0.161, iron)
      box(0, -0.091, z, length, 0.114, 0.033, iron)
      box(0, -0.024, z, length, 0.048, 0.075, steel)
    }
    const shoe = lower ? 1.256 : -1.256
    box(0, 0.087, shoe, length, 0.138, 0.099, iron)
    box(0, 0.336, shoe, length, 0.062, 0.212, 0x72634c)
    for (let x = -half + 0.27; x < half; x += 2.85) {
      box(x, -0.09, shoe, 0.144, 0.217, 0.13, 0x63503c)
      box(x, 0.158, Math.sign(shoe) * 1.396, 0.068, 0.365, 0.039, dark)
      box(x, 0.37, shoe, 0.072, 0.029, 0.317, iron)
    }

    const wallZ = lower ? -6 : -1.95
    const wallStart = lower ? -14.19 : -half + 0.08,
      wallEnd = half - 0.08
    const wallWidth = wallEnd - wallStart,
      mid = (wallStart + wallEnd) / 2
    const count = lower ? 3 : 4,
      pitch = wallWidth / count
    box(mid, 2.36, wallZ - 0.07, wallWidth, 5.49, 0.246, 0x49484a)
    for (let i = 0; i < count; i++) {
      const x = wallStart + i * pitch
      plane(x + pitch / 2, 2.148, wallZ + 0.067, pitch, 4.39, tiles)
      if (i) {
        box(x, 2.24, wallZ + 0.08, 0.288, 4.91, 0.115, 0x676966)
        box(x, 2.14, wallZ + 0.132, 0.213, 4.72, 0.073, 0x929897)
        box(x, 3.56, wallZ + 0.172, 0.229, 0.436, 0.014, 0x214b68)
      }
      for (const j of [0.23, 0.77]) {
        const sx = x + pitch * j
        box(sx, 4.04, wallZ + 0.155, 2.33, 0.13, 0.148, dark)
        box(sx, 4.023, wallZ + 0.249, 2.12, 0.08, 0.057, ctx.mat(0xc4e6ff, 0.4, 0, 2.65))
        box(sx, 4.136, wallZ + 0.22, 2.36, 0.072, 0.236, steel)
      }
    }
    for (const [y, r, m] of [
      [4.42, 0.054, dark],
      [4.54, 0.043, dark],
      [4.69, 0.073, iron],
      [4.86, 0.039, steel]
    ]) {
      beam([wallStart, y, wallZ + 0.217], [wallEnd, y, wallZ + 0.217], r, m)
    }
    for (let x = wallStart + 0.84; x < wallEnd; x += 2.22) box(x, 4.65, wallZ + 0.278, 0.063, 0.636, 0.055, 0x5b6060)
    if (!lower) {
      for (let i = 0; i < 4; i++)
        beam([wallStart, 0.35 + i * 0.125, -1.735], [wallEnd, 0.35 + i * 0.125, -1.735], 0.041, dark)
      for (let x = wallStart + 0.62; x < wallEnd; x += 1.18) box(x, 0.54, -1.7, 0.064, 0.561, 0.057, iron)
    }

    const depth = lower ? 0.63 : 1.35
    const surround = portalLining(lower ? 2.73 : 2.31, lower ? 5.14 : 5.24, depth)
    for (const sign of [-1, 1]) {
      const x = sign * (half - (lower ? 0.31 : 0.4))
      const spring = 2.79
      ctx.geom(surround, lining, origin).position.x = x + sign * (0.21 - depth / 2)
      for (const stone of stones) ctx.geom(stone, concrete, origin).position.set(x, spring, 0)
      for (let i = 1; i < 19; i += 2) {
        const angle = (Math.PI * (i + 0.5)) / 19
        const y = spring + 1.994 * Math.sin(angle),
          z = 1.994 * Math.cos(angle)
        beam([x + sign * 0.27, y, z], [x + sign * 0.296, y, z], 0.053, iron)
      }
      for (const s of [-1, 1]) {
        for (let i = 0; i < 8; i++) {
          box(x, spring - 0.39 * (i + 0.5), s * 1.993, 0.54, 0.383, 0.454, concrete)
        }
        box(x, 0.541, s * 2.047, 0.56, 1.816, 0.386, 0x6b6763)
        box(x, 1.494, s * 2.053, 0.583, 0.095, 0.439, 0xa29987)
      }
      // Emergency marker on one jamb and a hooded signal on the other.
      for (const side of [-1, 1]) {
        const z = side * 1.99,
          fx = x + sign * 0.293
        const n = side < 0 ? 1 : 3
        box(fx, 2.296, z, 0.061, 0.206 * n + 0.16, 0.293, dark)
        for (let i = 0; i < n; i++) {
          const y = 2.303 + 0.208 * ((n - 1) / 2 - i)
          const color = n === 1 ? 0x138bff : sign === 1 ? 0xff1b09 : 0x31d59d
          const active = n === 1 || i === (sign === 1 ? 2 : 0)
          beam([fx, y, z], [fx + sign * 0.081, y, z], 0.083, 0x14181e)
          beam(
            [fx + sign * 0.08, y, z],
            [fx + sign * 0.087, y, z],
            0.061,
            active ? ctx.mat(color, 0.6, 0, 6) : 0x181620
          )
        }
      }
    }
  }
}
