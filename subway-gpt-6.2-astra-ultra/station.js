import * as T from 'three'

export function buildStation(ctx) {
  const { box, mat, plane, canvas, ball, beam, cylinder, scene, glow, updates } = ctx
  function finish(kind, color, roughness = 0.78) {
    const m = new T.MeshStandardMaterial({ color, roughness })
    m.userData.finish = kind
    return m
  }
  const iron = mat(0x23333b, 0.48, 0.61),
    cyan = mat(0x24505c, 0.46, 0.58)
  const concrete = finish('CONCRETE', 0x615c55),
    stone = finish('STONE', 0x6c4732)
  const tiles = finish('TILE', 0xb8bbad, 0.35),
    paving = finish('TILE', 0x69696a, 0.44)
  const steel = mat(0x96a6ac, 0.29, 0.82),
    yellow = mat(0xf2af38),
    tube = mat(0xb9ebff, 0.25, 0, 3.5)
  function rect(x, X, y, Y, z, Z, m) {
    return box((X + x) / 2, (Y + y) / 2, (Z + z) / 2, X - x, Y - y, Z - z, m)
  }
  function floor(x, X, y, Y, z, Z, m = paving) {
    rect(x, X, y, Y - 0.08, z, Z, concrete)
    rect(x, X, Y - 0.08, Y, z, Z, m)
  }
  const signs = new Map()
  function sign(x, y, z, w, h, text, lines = '', rotation = 0, red = false) {
    const key = [text, lines, red, w / h].join('|')
    if (!signs.has(key)) {
      const map = canvas(Math.round((w / h) * 112), 112, (g, a, b) => {
        g.fillStyle = red ? '#a32214' : '#091016'
        g.fillRect(0, 0, a, b)
        g.fillStyle = '#eef7fa'
        g.fillRect(0, 4, a, 3)
        g.textBaseline = 'middle'
        g.font = 'bold 69px Helvetica, Arial'
        g.fillText(text, 17, 62, a - lines.length * 94 - 34)
        for (let k = 0; k < lines.length; k++) {
          const X = a - 56 - (lines.length - 1 - k) * 94
          g.fillStyle = lines[k] === 'A' ? '#1c58c6' : '#70777e'
          g.beginPath()
          g.arc(X, 58, 41, 0, Math.PI * 2)
          g.fill()
          g.fillStyle = 'white'
          g.textAlign = 'center'
          g.fillText(lines[k], X, 62)
        }
      })
      signs.set(key, new T.MeshBasicMaterial({ map }))
    }
    box(x, y, z, w + 0.05, h + 0.06, 0.095, iron).rotation.y = rotation
    plane(x + 0.05 * Math.sin(rotation), y, z + 0.05 * Math.cos(rotation), w, h, signs.get(key)).rotation.y = rotation
  }
  // The front floors project beyond one another to keep sightlines open.
  rect(-24, 24, -1.12, -0.19, -18, 6, stone)
  for (const [a, b] of [
    [-24, -19],
    [-10, 10],
    [19, 24]
  ])
    rect(a, b, -1.12, -0.19, 6, 10, stone)
  rect(-24, 24, -0.55, -0.19, 9.63, 10, concrete)
  floor(-24, 24, -6.12, -5.1, 2.54, 13.05)
  floor(-19.25, -16, -5.69, -5.1, 13.05, 16.7)
  floor(-24, 24, -6.12, -5.1, -15.94, -10)
  floor(20, 23, -5.69, -5.1, -18, -15.94)
  floor(-24, 24, -11.87, -10.3, 11.35, 13.86)
  floor(-24, 6, -11.87, -10.3, 13.86, 17)
  floor(15.75, 24, -11.87, -10.3, 13.86, 17)
  floor(-24, 24, -11.87, -10.3, -18, -14.1)
  floor(15.24, 19.65, -17.38, -15.95, -18, 17)
  rect(5.39, 15.34, -17.38, -15.95, 13.65, 17, stone)
  rect(5.4, 15.33, -15.95, -11.8, 13.65, 13.78, tiles)
  // Station walls, tile bands, skirting.
  for (const [z, dir] of [
    [2.67, 1],
    [-10.12, -1]
  ]) {
    box(0, -3.11, z, 48, 3.98, 0.26, tiles)
    for (const [h, y, m] of [
      [0.38, -4.91, iron],
      [0.24, -2.33, cyan],
      [0.055, -2.52, iron],
      [0.075, -1.57, cyan]
    ]) {
      box(0, y, z + dir * 0.14, 48, h, 0.023, m)
    }
  }
  // Flanged columns in the trackside colonnade.
  function pillar(x, f, top, z, w = 0.3) {
    const height = top - f
    box(x, (f + top) / 2, z, 0.095, height, w, cyan)
    for (const dz of [-w, w]) box(x, (f + top) / 2, z + dz / 2, w, height, 0.046, cyan)
    for (const y of [f + 0.1, top - 0.09]) box(x, y, z, w + 0.17, 0.18, w + 0.18, iron)
    for (const y of [f + 0.34, top - 0.27]) {
      box(x, y, z, w + 0.028, 0.28, w + 0.067, cyan)
      for (const dx of [-0.1, 0.1])
        for (const dy of [-0.09, 0.09]) box(x + dx, y + dy, z + w / 2 + 0.042, 0.034, 0.034, 0.022, steel)
    }
  }
  function lights(y, z, from = -23, to = 23) {
    box((to + from) / 2, y + 0.05, z, to - from, 0.14, 0.215, iron)
    for (let x = from; x < to - 1; x += 2.85) {
      const len = Math.min(2.52, to - x)
      box(x + len / 2, y - 0.035, z, len, 0.07, 0.14, tube)
    }
  }
  for (const [dir, edge] of [
    [1, 11.35],
    [-1, -14.1]
  ]) {
    const z = edge + dir * 0.85
    for (const x of [-20.55, -11.5, -6.1, 0, 6.05, 11.65, 20.55]) {
      pillar(x, -10.3, -6.11, z)
      sign(x, -8.45, z + 0.19 * dir, 0.52, 0.27, 'Mercer', '', dir === 1 ? 0 : Math.PI)
    }
    lights(-6.19, edge + dir * 1.53)
    lights(-1.2, dir === 1 ? 5 : -12.4)
    if (dir === 1) lights(-1.2, 9.67, -9.9, 9.9)
    else lights(-1.2, -16.4)
    for (const x of [-22.45, -8.3, 8.3, 22.45]) pillar(x, -5.1, -1.12, dir === 1 ? 9.55 : -14.05, 0.34)
    for (const x of [-17, 3, 16]) {
      const title = dir === 1 ? 'Downtown' : 'Uptown'
      sign(x, -6.75, z, 3.52, 0.48, title, 'A', dir === 1 ? 0 : Math.PI)
      for (const side of [-1, 1]) box(x + side * 1.31, -6.31, z, 0.035, 0.44, 0.035, iron)
    }
  }
  for (const z of [-14, -6, 1, 9]) pillar(18.7, -15.95, -11.85, z)
  for (let z = -16; z < 15; z += 3) box(19.4, -11.97, z, 0.19, 0.085, 2.74, tube)
  // Tactile warning strips, drained along their ribbed leading edge.
  const dots = canvas(64, 64, (g) => {
    g.fillStyle = '#e6a639'
    g.fillRect(0, 0, 64, 64)
    g.beginPath()
    g.arc(32, 35, 13, 0, 7)
    g.fillStyle = '#97591b'
    g.fill()
    g.beginPath()
    g.arc(32, 29, 12, 0, 7)
    g.fillStyle = '#ffcf59'
    g.fill()
  })
  dots.wrapS = dots.wrapT = T.RepeatWrapping
  dots.repeat.set(560, 6)
  const tactile = new T.MeshStandardMaterial({ map: dots, roughness: 0.75 })
  for (const [x, y, z, l, a] of [
    [0, -10.29, 11.58, 46, 0],
    [0, -10.29, -14.33, 46, 0],
    [19.42, -15.94, -0.5, 33.4, Math.PI / 2]
  ]) {
    const strip = plane(x, y, z, l, 0.46, tactile)
    strip.rotation.order = 'YXZ'
    strip.rotation.set(-Math.PI / 2, a, 0)
  }
  // Conduit bundles and bolted fascia follow the sawn edges.
  function fascia(a, b, y, z, dir, wide = true) {
    const pipes = wide ? [0.13, 0.3, 0.57, 0.73] : [0.11, 0.26]
    for (let i = 0; i < pipes.length; i++) {
      const r = [0.045, 0.065, 0.1, 0.034][i],
        h = y - pipes[i]
      const coating = [iron, mat(0x935039, 0.56, 0.53), mat(0x536167, 0.43, 0.78), iron][i]
      const tubeZ = z + dir * (r + 0.01)
      beam([a, h, tubeZ], [b, h, tubeZ], r, coating)
      for (let x = a + 0.48; x < b; x += 2.4) beam([x, h, tubeZ], [x + 0.056, h, tubeZ], r + 0.016, steel)
    }
    for (let x = a + 0.52; x < b; x += 4.8)
      box(x, y - (wide ? 0.44 : 0.17), z + dir * 0.02, 0.14, wide ? 0.82 : 0.34, 0.12, iron)
  }
  fascia(-24, 24, -0.17, 10, 1, false)
  fascia(-24, 24, -0.19, -18, -1)
  fascia(-24, -19.26, -5.15, 13.05, 1)
  fascia(-16, 24, -5.15, 13.05, 1)
  fascia(-24, 19.96, -5.15, -15.94, -1)
  fascia(-24, 6, -10.5, 17, 1)
  fascia(15.75, 24, -10.5, 17, 1)
  fascia(-24, 24, -10.49, -18, -1)
  function guard(x1, x2, y, z, m = iron) {
    box((x1 + x2) / 2, y + 0.99, z, Math.abs(x2 - x1), 0.077, 0.097, m)
    box((x1 + x2) / 2, y + 0.1, z, Math.abs(x2 - x1), 0.074, 0.054, m)
    for (let x = Math.min(x1, x2); x < Math.max(x1, x2) + 0.06; x += 0.16) box(x, y + 0.51, z, 0.026, 0.92, 0.026, m)
  }
  const green = mat(0x183e38, 0.43, 0.44)
  for (const d of [-1, 1]) {
    for (const z of [5.99, 9.68]) {
      guard(d * 10, d * 19, 0.16, z, green)
      for (const x of [10, 13, 16, 19]) box(x * d, 0.68, z, 0.114, 1.07, 0.13, green)
      const x = d * 19
      cylinder(x, 1.29, z, 0.083, 0.1, 2.28, green)
      for (const y of [0.35, 2.29, 2.39]) cylinder(x, y, z, 0.145, 0.125, 0.13, green)
      ball(x, 2.64, z, 0.264, 0.29, 0.264, mat(0x54ffaa, 0.4, 0, 1.8))
      cylinder(x, 2.62, z, 0.272, 0.272, 0.045, iron)
      glow(x, 2.64, z, 1.8, 0x48ff91, 0.37)
    }
    for (let z = 6; z <= 9.6; z += 0.17) box(d * 10, 0.68, z, 0.032, 1, 0.032, green)
    box(d * 10, 1.15, 7.83, 0.08, 0.09, 3.7, green)
    sign(d * 14.5, 0.76, 9.745, 5.95, 0.68, 'Mercer St Station', 'AL')
    sign(d * 10, 0.72, 7.83, 3.55, 0.61, 'Subway', 'AL', (d * Math.PI) / 2)
  }
  const tread = mat(0x444c51, 0.45, 0.65),
    glass = new T.MeshStandardMaterial({
      color: 0x6ba3ac,
      metalness: 0.45,
      roughness: 0.25,
      transparent: true,
      opacity: 0.27,
      depthWrite: false
    })
  function flight(start, end, top, low, z, width, moving = false, n = 28) {
    const length = Math.hypot(end - start, top - low),
      angle = Math.atan((low - top) / (end - start))
    function slant(dy, dz, h, depth, m) {
      const rail = box((start + end) / 2, (top + low) / 2 + dy, z + dz, length, h, depth, m)
      rail.rotation.z = angle
    }
    slant(-0.39, 0, 0.43, width, moving ? steel : concrete)
    const run = (end - start) / n,
      rise = (top - low) / n
    if (moving) {
      // The moving steps disappear under comb plates at the two landings.
      for (const lane of [-1, 1]) {
        const count = n + 1,
          stepZ = z + (lane * width) / 4
        const steps = new T.InstancedMesh(
          new T.BoxGeometry(Math.abs(run) + 0.004, 0.24, width / 2 - 0.29),
          tread,
          count
        )
        const nosings = new T.InstancedMesh(new T.BoxGeometry(0.021, 0.012, width / 2 - 0.3), yellow, count)
        scene.add(steps, nosings)
        steps.frustumCulled = nosings.frustumCulled = false
        const matrix = new T.Matrix4()
        updates.push((t) => {
          const shift = (300 - t * lane * 2.5) % 1
          for (let j = 0; j < count; j++) {
            const s = j + shift - 0.5
            const y = T.MathUtils.clamp(top - rise * s, low - 0.015, top - 0.015),
              x = start + run * s
            steps.setMatrixAt(j, matrix.makeTranslation(x, y - 0.12, stepZ))
            nosings.setMatrixAt(j, matrix.makeTranslation(x + run * 0.46, y - 0.001, stepZ))
          }
          steps.instanceMatrix.needsUpdate = nosings.instanceMatrix.needsUpdate = true
        })
      }
    } else {
      for (let j = 0; j < n; j++) {
        const x = start + (j + 0.5) * run,
          y = top - (j + 0.5) * rise
        box(x, y - 0.15, z, Math.abs(run) + 0.002, 0.3, width, paving)
        box(x + run * 0.4, y + 0.002, z, 0.033, 0.012, width - 0.15, j === 0 || j === n - 1 ? yellow : steel)
      }
    }
    for (const dz of width > 2.35 ? [-width / 2, 0, width / 2] : [-width / 2, width / 2]) {
      if (moving) {
        slant(0.01, dz, 0.38, 0.23, steel)
        slant(0.58, dz, 0.66, 0.086, glass)
        slant(1, dz, 0.088, 0.157, iron)
        slant(0.24, dz, 0.025, 0.247, mat(0xc8f4ff, 0.3, 0, 0.9))
        for (const [x, y] of [
          [start, top],
          [end, low]
        ]) {
          cylinder(x, y + 0.58, z + dz, 0.44, 0.44, 0.135, iron, scene, 20).rotation.x = Math.PI / 2
          cylinder(x, y + 0.58, z + dz, 0.37, 0.37, 0.143, steel, scene, 20).rotation.x = Math.PI / 2
          box(x, y + 0.16, z + dz, 0.68, 0.38, 0.28, steel)
        }
      } else {
        for (const k of [0.45, 1])
          beam([start, top + k, z + dz], [end, low + k, z + dz], k === 1 ? 0.044 : 0.022, steel)
        for (let i = 0; i <= 10; i++)
          box(
            start + (i * (end - start)) / 10,
            top + 0.46 + (i * (low - top)) / 10,
            z + dz,
            0.045,
            1.06,
            0.045,
            steel
          )
        if (dz !== 0) slant(-0.28, dz, 0.43, 0.16, iron)
      }
    }
  }
  flight(-19, -10, 0.16, -5.1, 7.81, 3.28)
  flight(19, 10, 0.16, -5.1, 7.81, 3.28, true)
  flight(-16, -7, -5.1, -10.3, 15, 3.12, true)
  flight(20, 11, -5.1, -10.3, -17, 1.84)
  flight(6, 15.75, -10.3, -15.95, 15.4, 2.78, false, 31)
  guard(-19.25, -16, -5.1, 16.64)
  guard(6, 15.73, -10.3, 13.8)
  guard(20, 23, -5.1, -17.96)
  pillar(-18.77, -10.3, -5.69, 16.27)
  pillar(22.61, -10.3, -5.69, -17.56)
  sign(-17.67, -4.54, 16.71, 3.01, 0.49, 'Downtown  ↘', 'A')
  sign(10.37, -9.73, 13.87, 4.05, 0.52, 'Transfer   ↘', 'L')
  sign(21.52, -4.54, -18.03, 2.85, 0.48, 'Uptown  ↘', 'A', Math.PI)
  for (const x of [7.8, 11.2, 14.6]) box(x, -12.11, 13.82, 2.9, 0.071, 0.087, tube)
  function bench(x, z, dir) {
    for (let j = 0; j < 5; j++) box(x, -9.81, z + dir * j * 0.092, 3.65, 0.07, 0.078, 0x884e2e)
    for (let j = 0; j < 3; j++) box(x, -9.61 + 0.115 * j, z + dir * 0.42, 3.65, 0.086, 0.056, 0x975a30)
    for (const dx of [-1.58, 0, 1.58]) {
      box(x + dx, -10.02, z + dir * 0.21, 0.068, 0.53, 0.42, iron)
      box(x + dx, -9.76, z + dir * 0.42, 0.065, 0.74, 0.061, iron)
    }
  }
  bench(-1.47, 16.3, 1)
  bench(19.33, 16.29, 1)
  bench(-3, -17.36, -1)
  // A news kiosk fits beneath the high end of the escalator.
  const red = mat(0x813627, 0.55, 0.18)
  const x = 19.05,
    z = 9.72
  box(x, -3.78, z - 1.81, 4.47, 2.65, 0.11, red)
  box(x, -4.57, z, 4.47, 1.06, 0.48, red)
  for (const side of [-1, 1]) {
    box(x + side * 2.17, -3.81, z - 0.78, 0.148, 2.62, 2.12, red)
    box(x + side * 2.17, -3.82, z + 0.29, 0.08, 2.59, 0.053, steel)
  }
  box(x, -3.99, z, 4.56, 0.114, 0.56, iron)
  box(x, -2.54, z - 0.76, 4.58, 0.42, 2.28, red)
  box(x, -2.8, z + 0.24, 4.28, 0.065, 0.096, mat(0xffc473, 0.38, 0, 4))
  sign(x, -2.56, z + 0.405, 4.32, 0.36, 'MERCER   NEWS  &  GIFTS', '', 0, true)
  const rack = canvas(1024, 384, (g, w, h) => {
    g.fillStyle = '#372524'
    g.fillRect(0, 0, w, h)
    const colors = ['#c85628', '#daae72', '#526b84', '#963d32', '#cccaaf', '#386764', '#ffdd87']
    const titles = ['CITY', 'TIME', 'Daily', 'New York', 'Sports', 'Post', 'Art']
    for (let j = 0; j < 4; j++)
      for (let i = 0; i < 16; i++) {
        const u = i * 64,
          v = j * 96,
          k = (i * 3 + j * 2) % 7
        g.fillStyle = colors[k]
        g.fillRect(u + 1, v, 61, 87)
        g.fillStyle = colors[(i + j * 4) % 7]
        g.beginPath()
        g.arc(u + 32, v + 46, 21, 0, 7)
        g.fill()
        g.fillStyle = '#34272d'
        g.fillRect(u + 2, v + 50, 58, 31)
        g.fillStyle = '#fffbe2'
        g.font = 'bold 18px Georgia'
        g.fillText(titles[k], u + 5, v + 19, 53)
        for (let n = 0; n < 5; n++) g.fillRect(u + 6, v + 55 + n * 5, 24 + ((n * i * 3) % 23), 1)
      }
  })
  const covers = new T.MeshBasicMaterial({ map: rack, color: 0xffe4be })
  plane(x, -3.66, z - 1.74, 4.19, 1.64, covers)
  plane(x, -4.51, z + 0.25, 4.08, 0.91, covers)
  for (let i = 0; i < 5; i++) {
    for (let j = 0; j < 4 + (i % 3); j++)
      box(x - 1.83 + i * 0.39, -3.905 + 0.026 * j, z, 0.36, 0.024, 0.275, 0xe9d8b6)
  }
  box(x + 1.67, -3.76, z, 0.36, 0.33, 0.35, iron)
  // Bins, wayfinding and emergency equipment give the platforms scale.
  for (const [x, f, z] of [
    [-3.97, -10.3, 16.53],
    [16.82, -10.3, 16.5],
    [-5.62, -10.3, -17.48],
    [15.61, -5.1, 10.13],
    [-20.84, -5.1, 11.27],
    [-16.04, -5.1, -14.83]
  ]) {
    cylinder(x, f + 0.47, z, 0.28, 0.3, 0.91, iron)
    for (const h of [0.08, 0.72, 0.94]) cylinder(x, f + h, z, 0.31, 0.315, 0.048, steel)
    cylinder(x, f + 0.968, z, 0.225, 0.23, 0.01, 0x121518)
  }
  sign(13.85, -13.1, 13.86, 2.68, 0.42, 'Brooklyn  →', 'L')
  sign(-16, -1.73, -14.6, 3.61, 0.49, 'Exit    Mercer St', '', Math.PI, true)
  for (const sx of [-17.44, -14.56]) box(sx, -1.31, -14.6, 0.028, 0.44, 0.028, steel)
  for (const [px, y, pz] of [
    [-20.55, -9.11, 12.49],
    [22.45, -3.95, 9.93]
  ]) {
    box(px, y, pz, 0.46, 0.82, 0.19, red)
    box(px, y, pz + 0.103, 0.34, 0.67, 0.025, iron)
    cylinder(px, y, pz + 0.12, 0.077, 0.088, 0.49, 0xd84115)
  }
}
