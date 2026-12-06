import * as THREE from 'three'

// Paint each room, masonry panel and illuminated sign into one shared atlas.
function cityAtlas(scene) {
  const size = 4096
  const canvas = document.createElement('canvas')
  canvas.width = size
  canvas.height = 3584
  const g = canvas.getContext('2d')
  let u = 4,
    v = 4,
    bottom = 4
  const vertices = [],
    uv = [],
    colors = [],
    indices = []
  function paint(w, h, draw) {
    w = Math.round(w)
    h = Math.round(h)
    if (u + w + 4 > size) {
      u = 4
      v = bottom
    }
    if (v + h + 4 > canvas.height) throw Error('City atlas is full')
    g.save()
    g.translate(u, v)
    g.beginPath()
    g.rect(0, 0, w, h)
    g.clip()
    draw(g, w, h)
    g.restore()
    const bounds = [u / size, 1 - (v + h) / canvas.height, (u + w) / size, 1 - v / canvas.height]
    u += w + 8
    bottom = Math.max(bottom, v + h + 8)
    return bounds
  }

  function panel(bounds, x, y, z, width, height, angle = 0, power = 1, horizontal = false) {
    const dx = (width / 2) * Math.cos(angle),
      dz = (-width / 2) * Math.sin(angle)
    const first = vertices.length / 3
    const [left, low, right, high] = bounds
    uv.push(left, low, right, low, right, high, left, high)
    const h = horizontal ? 0 : height / 2
    const d = horizontal ? height / 2 : 0
    vertices.push(
      x - dx,
      y - h,
      z - dz + d,
      x + dx,
      y - h,
      z + dz + d,
      x + dx,
      y + h,
      z + dz - d,
      x - dx,
      y + h,
      z - dz - d
    )
    for (let i = 0; i < 4; i++) colors.push(power, power, power)
    indices.push(first, first + 1, first + 2, first, first + 2, first + 3)
  }

  function finish() {
    const texture = new THREE.CanvasTexture(canvas)
    texture.colorSpace = THREE.SRGBColorSpace
    texture.anisotropy = 8
    const geometry = new THREE.BufferGeometry()
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3))
    geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2))
    geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3))
    geometry.setIndex(indices)
    const material = new THREE.MeshBasicMaterial({ map: texture, vertexColors: true })
    scene.add(new THREE.Mesh(geometry, material))
  }
  return { paint, panel, finish }
}

function rect(g, color, x, y, w, h) {
  g.fillStyle = color
  g.fillRect(x, y, w, h)
}

function glow(g, x, y, radius, color) {
  const grad = g.createRadialGradient(x, y, 0, x, y, radius)
  grad.addColorStop(0, color)
  grad.addColorStop(1, 'transparent')
  rect(g, grad, x - radius, y - radius, radius * 2, radius * 2)
}

function gradient(g, top, height, colors) {
  const grad = g.createLinearGradient(0, top, 0, top + height)
  for (let i = 0; i < colors.length; i++) grad.addColorStop(i / (colors.length - 1), colors[i])
  return grad
}

function lettering(g, message, font, color, x, y, width) {
  g.font = font
  g.fillStyle = color
  g.textAlign = 'center'
  g.textBaseline = 'middle'
  g.fillText(message, x, y, width)
}

function room(g, w, h, mode, rand) {
  const schemes = [
    ['#0c1825', '#274055', '#101721', '#576572'],
    ['#825335', '#ffb457', '#6c3722', '#fff0c7'],
    ['#4b251e', '#e97130', '#391d1b', '#ffd293'],
    ['#485c75', '#87abc4', '#2a3850', '#cff0ff']
  ]
  const [dim, bright, dark, bulb] = schemes[mode]
  rect(g, gradient(g, 0, h, [dark, bright, dim, dark]), 0, 0, w, h)
  const edge = w * rand() * 0.36
  rect(g, '#130a123d', 0, 0, edge, h)
  rect(g, '#16101a96', 0, 0, w, 4)
  glow(g, w * 0.62, h * 0.36, w * 0.59, bright)
  if (mode) {
    const x = 20 + rand() * (w - 40),
      y = 32 + rand() * 50
    if (rand() < 0.58) {
      glow(g, x, y, 65, bulb)
      rect(g, dark, x - 1, 0, 2, y)
      rect(g, dim, x - 13, y - 8, 26, 12)
      rect(g, bulb, x - 13, y + 3, 26, 3)
    } else {
      rect(g, dark, x - 17, y, 34, 36)
      rect(g, dim, x - 15, y + 2, 30, 32)
    }
    for (let i = 0; i < 6; i++) {
      const height = rand() ** 2 * h * 0.4
      rect(g, '#2417228f', rand() * w, h - height, 13 + (rand() * w) / 3, height)
    }
    if (rand() < 0.5) {
      const px = w * (0.15 + rand() * 0.7)
      for (let i = 0; i < 22; i++) {
        g.beginPath()
        g.ellipse(px + rand() * 17 - 9, h - 10 - rand() * 24, 2 + rand() * 2, 5 + rand() * 13, rand() * 2 - 1, 0, 7)
        g.fillStyle = '#191819ae'
        g.fill()
      }
    }
  }
  if (rand() < 0.52) {
    for (const side of [-1, 1]) {
      const length = rand() ** 2 * w * 0.64
      for (let x = 0; x < length; x++) {
        g.globalAlpha = 0.62 + Math.cos(x * 0.53) * 0.22
        rect(g, dark, side < 0 ? x : w - x, 0, 1, h)
      }
    }
    g.globalAlpha = 1
  }
  if (rand() < 0.57) {
    const shade = h * (0.13 + rand() ** 2 * 0.87)
    rect(g, '#23182075', 0, 0, w, shade)
    for (let y = 3; y < shade; y += 5) rect(g, '#21181e81', 0, y, w, 1)
    rect(g, dark, 0, shade, w, 3)
  }
  rect(g, '#a9d8ff15', 0, 0, w, h)
  for (let i = 0; i < 7; i++) rect(g, '#8abcdf13', rand() * w, 0, 8 * rand(), h)
}

function masonry(g, w, h, building, palette, rand, isFront) {
  const { color, brick } = building
  const unit = w / building.width
  rect(g, color, 0, 0, w, h)
  const course = brick ? 5 : 24
  const length = brick ? 14 : 49
  for (let y = 0; y < h; y += course) {
    for (let x = y % (2 * course) ? -length / 2 : 0; x < w; x += length) {
      g.globalAlpha = rand() * (brick ? 0.22 : 0.08)
      rect(g, rand() < 0.73 ? '#090a12' : '#c49074', x, y, length, course - 1)
      g.globalAlpha = 0.38
      rect(g, '#18151a', x, y, 1, course)
    }
    g.globalAlpha = 0.4
    rect(g, '#161923', 0, y, w, 1)
  }
  g.globalAlpha = 1
  for (let i = 0; i < 220; i++) {
    rect(g, '#1614200d', rand() * w, rand() * h, rand() * 16, rand() * 220)
  }
  rect(g, gradient(g, 0, h, ['#50709b3a', '#19223887', '#1913226e']), 0, 0, w, h)
  for (let i = 0; i < 2; i++) {
    glow(g, i * w, h * 0.45, w * 0.42, '#04061960')
    if (isFront) glow(g, i * w, h - unit * 3.5, unit * 6.5, '#ffc38450')
  }
  if (isFront && palette) glow(g, w * 0.85, h - unit * 6, unit * 4, palette)
  if (!isFront) glow(g, w * 0.46, h - unit * 3.08, unit * 2.26, '#ffa547a6')
  rect(g, gradient(g, 0, unit * 0.8, ['#06071acb', 'transparent']), 0, 0, w, unit * 0.8)
}

function shopInterior(g, w, h, type, rand) {
  const deli = type === 'deli'
  const cinema = type === 'theater'
  const warm = deli ? '#ffeed0' : cinema ? '#ff9039' : '#ffbf68'
  rect(g, gradient(g, 0, h, ['#30232b', warm, '#543033', '#201722']), 0, 0, w, h)
  for (let x = 15; x < w; x += 75) {
    rect(g, '#3e211f', x, 0, 3, h)
    rect(g, '#56250e43', x, 0, 18, h)
  }
  for (let x = 39; x < w; x += 97) {
    glow(g, x, 40, 100, warm)
    if (deli) {
      rect(g, '#ffffef', x - 30, 27, 63, 6)
    } else {
      rect(g, '#181116', x, 0, 2, 50)
      glow(g, x, 55, 28, '#fff5c4')
      rect(g, '#fff8dc', x - 8, 48, 16, 11)
      rect(g, '#744324', x - 10, 44, 20, 7)
    }
  }
  if (type === 'hotel') {
    for (const x of [50, w - 61]) {
      for (let i = 0; i < 31; i++) {
        const y = 133 + Math.sin(i * 1.3) * 21
        g.beginPath()
        g.ellipse(x + Math.cos(i * 6) * 12, y, 3, 28, Math.sin(i * 2), 0, 7)
        g.fillStyle = '#20291bd2'
        g.fill()
      }
      rect(g, '#70381d', x - 17, 161, 34, 49)
    }
    rect(g, '#4f301a', w * 0.3, h * 0.59, w * 0.4, 85)
    rect(g, '#ffe7bc', w * 0.3, h * 0.59, w * 0.4, 5)
    lettering(g, 'G R A N D', '22px Georgia', '#fbd08f', w / 2, 172, 190)
    for (let i = -6; i <= 6; i++) {
      const x = w / 2 + i * 9,
        y = 75 - Math.abs(i) * 4
      rect(g, '#8b5c1f', x, 15, 1, y - 10)
      glow(g, x, y, 18, '#fff8cd')
      rect(g, '#fffdeb', x - 2, y - 4, 6, 9)
    }
  } else if (type === 'pizza' || type === 'loft') {
    const names = type === 'pizza' ? ['PIZZA', 'PASTA', 'SALADS'] : ['ESPRESSO', 'FILTER', 'PASTRY']
    names.forEach((name, i) => {
      const x = 58 + i * 81
      rect(g, '#38231b', x, 69, 79, 56)
      rect(g, '#151e1c', x + 4, 72, 71, 50)
      lettering(g, name, 'bold 9px Arial', '#ffdda0', x + 39, 80, 63)
      for (let j = 0; j < 6; j++) {
        rect(g, '#b3936c', x + 8, 88 + 5 * j, 25 + Math.sin(j * i) * 16, 2)
        rect(g, '#b3936c', x + 63, 88 + 5 * j, 7, 2)
      }
    })
    for (const x of [375, 442, 509]) {
      rect(g, '#371d15', x, 75, 47, 61)
      rect(g, '#c4793d', x + 5, 80, 37, 51)
      glow(g, x + 22, 92, 19, '#ffcc6d')
      for (let j = 0; j < 9; j++) rect(g, '#613532', x + 5 + j * 4, 111 + 8 * Math.sin(j), 4, 15)
    }
    rect(g, '#462c1d', 0, 157, 315, 73)
    rect(g, '#ffd988', 15, 147, 103, 23)
    for (let i = 0; i < 12; i++) rect(g, '#945a18', 21 + i * 8, 159 - Math.sin(i) * 2, 7, 8)
  } else if (!cinema) {
    const stock = ['#50362c', '#503e1f', '#9e3c22', '#e09146', '#293930', '#401512', '#e4c289']
    for (let row = 0; row < (deli ? 5 : 2); row++) {
      const y = 95 + row * 28
      rect(g, '#241414', 0, y, w, 5)
      rect(g, warm, 0, y + 5, w, 2)
      for (let x = 5; x < w; x += 12) {
        const height = 10 + rand() * 12
        const color = stock[Math.floor(rand() * stock.length)]
        rect(g, color, x, y - height, 9, height)
        rect(g, color, x + 3, y - height - 4, 3, 5)
        rect(g, '#fff5cb99', x + 1, y - height * 0.8, 7, 4)
      }
    }
  }
  // Patrons seated behind the glass, at different depths.
  for (let i = 0; i < 5; i++) {
    const x = rand() * w,
      y = h * (0.4 + rand() * 0.25)
    g.fillStyle = '#19171bd2'
    g.beginPath()
    g.ellipse(x, y, 8, 11, 0, 0, 7)
    g.ellipse(x, y + 31, 18, 24, 0, 0, 7)
    g.fill()
    rect(g, '#161318ca', x - 12, y + 47, 10, h)
    rect(g, '#161318ca', x + 2, y + 47, 10, h)
  }
  if (!cinema && !deli && type !== 'hotel') {
    rect(g, '#6c3718', 0, h * 0.72, w, 7)
    for (let x = 53; x < w; x += 64) {
      rect(g, '#170f10', x, h * 0.82, 36, 6)
      rect(g, '#211217', x + 16, h * 0.83, 4, h)
    }
  }
  for (let i = 0; i < 20; i++) rect(g, '#afcdff16', rand() * w, 0, 27 * rand(), h)
  rect(g, gradient(g, 0, h, ['#1f173785', 'transparent', '#1f173785']), 0, 0, w, h)
}

export function buildCity(ctx) {
  const { scene, box, cylinder, beam, mat, ball } = ctx
  const { panel, paint, finish } = cityAtlas(scene)
  let seed = 753786
  function rand() {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
    return seed / 4294967296
  }

  const iron = mat(0x24232b, 0.44, 0.35)
  const metal = mat(0x8893a0, 0.46, 0.48)
  const brass = mat(0xc68336, 0.37, 0.55)
  const dark = 0x161923
  const bulb = mat(0xffbb55, 0.5, 0, 5)
  const neonRed = mat(0xff2b0d, 0.5, 0, 3)
  const turquoise = mat(0x40ead6, 0.5, 0, 2.6)
  const rooms = Array.from({ length: 4 }, (_, mode) =>
    Array.from({ length: 13 }, () => paint(144, 174, (g, w, h) => room(g, w, h, mode, rand)))
  )

  const buildings = [
    { from: -23.88, to: -16.75, floors: 2, columns: 3, type: 'pizza', brick: true, color: '#825640', trim: 0xae795c },
    { from: -16.75, to: -8.6, floors: 4, columns: 4, type: 'hotel', color: '#968271', trim: 0xb49672 },
    { from: -8.6, to: -0.65, floors: 3, columns: 4, type: 'deli', brick: true, color: '#813e30', trim: 0x925b4b },
    { from: 0.78, to: 10.0, floors: 2, columns: 3, type: 'theater', color: '#ac7f54', trim: 0xc2986a },
    { from: 10.0, to: 18.1, floors: 4, columns: 3, type: 'loft', color: '#476276', trim: 0x647785 },
    { from: 18.1, to: 23.88, floors: 2, columns: 3, type: 'noodle', brick: true, color: '#964537', trim: 0x99514b }
  ]
  for (const b of buildings) {
    b.x = (b.from + b.to) / 2
    b.width = b.to - b.from
    b.pitch = b.type === 'loft' ? 2.83 : b.type === 'hotel' ? 3.12 : 2.93
    b.height = 4.02 + b.pitch * b.floors
    b.front = b.type === 'hotel' ? -7.45 : -7.11
    b.back = b.type === 'pizza' ? -15.63 : b.type === 'noodle' ? -16.1 : -16.78
    b.depth = b.front - b.back
    b.z = (b.front + b.back) / 2
    const hue = { pizza: '#ee7d3666', hotel: '#ff352989', theater: '#ea2b2777', noodle: '#ff422476' }[b.type]
    b.face = paint(b.width * 46, b.height * 46, (g, w, h) => masonry(g, w, h, b, hue, rand, true))
    b.wall = paint(b.width * 46, b.height * 46, (g, w, h) => masonry(g, w, h, b, null, rand, false))
  }

  // Local coordinates keep the cornice, windows and framing aligned on all four sides.
  function facade(x, z, angle) {
    const c = Math.cos(angle),
      s = Math.sin(angle)
    function point(u, y, d) {
      return [x + u * c + d * s, y, z - u * s + d * c]
    }
    function block(u, y, d, width, height, depth, material) {
      const obj = box(...point(u, y, d), width, height, depth, material)
      obj.rotation.y = angle
      return obj
    }
    function print(bounds, u, y, d, width, height, power) {
      panel(bounds, ...point(u, y, d), width, height, angle, power)
    }
    function pipe(u0, y0, d0, u1, y1, d1, r, material = iron) {
      return beam(point(u0, y0, d0), point(u1, y1, d1), r, material)
    }
    return { block, print, pipe, point }
  }

  function windows(b, f, span, columns, minY = 0, front = false) {
    const { block, print } = f
    const loft = b.type === 'loft'
    const cell = (span - 0.46) / columns
    const w = cell * (loft ? 0.83 : 0.58)
    const h = loft ? 2.17 : 1.83
    for (let floor = 0; floor < b.floors; floor++) {
      const y = 3.75 + (floor + 0.5) * b.pitch
      if (y - 0.5 < minY) continue
      if (loft || (!b.brick && floor % 2 === 0)) {
        block(0, y - b.pitch / 2, 0.1, span, 0.17, 0.22, b.trim)
        block(0, y - b.pitch / 2 - 0.12, 0.09, span, 0.05, 0.2, iron)
      }
      for (let col = 0; col < columns; col++) {
        const u = (col + 0.5 - columns / 2) * cell
        const chance = rand()
        const mode = chance < (front ? 0.35 : 0.47) ? 0 : chance < 0.75 ? 1 : chance < 0.89 ? 2 : 3
        const texture = rooms[mode][Math.floor(rand() * rooms[mode].length)]
        const brightness = mode ? 1.02 + rand() ** 2 * 1.85 : 0.7
        block(u, y, 0.024, w + 0.24, h + 0.19, 0.025, 0x191720)
        print(texture, u, y, 0.054, w, h, brightness)
        for (const sign of [-1, 1]) {
          block(u + sign * (w / 2 + 0.025), y, 0.088, 0.067, h + 0.08, 0.15, iron)
          block(u, y + sign * (h / 2 + 0.07), 0.14, w + 0.29, 0.14, 0.29, b.trim)
        }
        block(u, y + (loft ? 0.39 : 0.01), 0.08, w, 0.044, 0.06, iron)
        if (loft || b.type === 'pizza') block(u, y, 0.084, 0.042, h, 0.07, iron)
        if (loft || b.type === 'hotel') {
          block(u - cell / 2, y, 0.09, 0.18, b.pitch, 0.18, b.trim)
          block(u - cell / 2, y + h / 2, 0.11, 0.28, 0.14, 0.22, b.trim)
        }
        if (b.brick && rand() < 0.22 && !((b.type === 'deli' || !front) && Math.abs(u) < 1.9)) {
          const ay = y - h / 2 + 0.24
          block(u, ay, 0.26, 0.69, 0.43, 0.52, 0x9d9083)
          for (let k = -2; k <= 2; k++) block(u, ay + k * 0.058, 0.53, 0.56, 0.03, 0.02, iron)
        }
      }
    }
  }

  const shopStyles = {
    pizza: ['D E L U C A    P I Z Z A', '#38241b', '#ffba64', 'bold 72px Georgia', 0x224332],
    deli: ['MERCER   •   DELICATESSEN', '#19372f', '#fff6c2', '900 65px Arial', 0x235047],
    hotel: ['THE   G R A N D   HOTEL', '#151d25', '#ffe2aa', '60px Georgia', 0x383537],
    loft: ['Bluebird     Coffee Roasters', '#102632', '#63edff', 'italic 70px Georgia', 0x133942],
    noodle: ['N O R I   •   R A M E N', '#9e261a', '#ffeea4', 'bold 74px Arial', 0x5d1613]
  }

  function shop(b, f) {
    const { block, print } = f
    const cinema = b.type === 'theater'
    const style = shopStyles[b.type]
    const trim = style ? style[4] : 0x6b3220
    const w = b.width - 0.63
    const interior = paint(648, 244, (g, w, h) => shopInterior(g, w, h, b.type, rand))
    print(interior, 0, 1.43, 0.028, w, 2.5, 2.2)
    for (const side of [-1, 1]) {
      const x = side * (w / 2 + 0.14)
      block(x, 1.75, 0.12, 0.29, 3.3, 0.24, b.trim)
      block(x, 0.49, 0.18, 0.4, 0.66, 0.39, trim)
    }
    const cells = b.width > 6 ? 6 : 4
    for (let i = 0; i <= cells; i++) {
      block(w * (i / cells - 0.5), 1.44, 0.108, 0.065, 2.55, 0.162, trim)
    }
    for (const side of [-1, 1]) {
      block(side * 0.11, 1.17, 0.19, 0.037, 0.54, 0.065, brass)
      if (cinema) continue
      block(side * w * (0.25 + 0.5 / cells), 0.4, 0.096, w * (0.5 - 1 / cells), 0.46, 0.14, trim)
    }
    block(0, 2.24, 0.09, w, 0.06, 0.1, trim)
    block(0, 2.67, 0.14, w, 0.12, 0.32, trim)
    if (cinema) return

    const sign = paint(898, 108, (g, w, h) => {
      const [name, bg, fg, font] = style
      rect(g, bg, 0, 0, w, h)
      g.shadowColor = fg
      g.shadowBlur = 13
      lettering(g, name, font, fg, w / 2, h * 0.52, w - 64)
      if (b.type !== 'loft') {
        g.strokeStyle = fg
        g.lineWidth = 2
        g.strokeRect(9, 7, w - 18, h - 14)
      }
    })
    block(0, 3.1, 0.16, w + 0.2, 0.94, 0.33, trim)
    print(sign, 0, 3.1, 0.341, w + 0.07, 0.78, 2.1)
    if (b.type === 'pizza' || b.type === 'deli') {
      // Pitched canvas, alternating fabric strips and a short skirt.
      const stripes = b.type === 'pizza' ? 21 : 1
      for (let i = 0; i < stripes; i++) {
        const color = i % 2 === 0 ? trim : 0xe9cda2
        const x = w * ((i + 0.5) / stripes - 0.5)
        block(x, 2.55, 0.54, w / stripes, 0.047, 0.86, color).rotation.x = 0.23
        block(x, 2.38, 0.95, w / stripes, 0.15, 0.04, color)
      }
    }
    if (b.type === 'noodle') {
      block(0, 2.72, 0.39, w + 0.27, 0.08, 0.84, trim)
      for (const x of [-2.25, -1.78, -1.31, 1.31, 1.78, 2.25]) {
        const y = 2.27,
          z = b.front + 0.54
        ball(b.x + x, y, z, 0.188, 0.235, 0.188, mat(0xff4010, 0.6, 0, 2.6))
        cylinder(b.x + x, y, z, 0.094, 0.094, 0.49, trim)
        cylinder(b.x + x, 2.59, z, 0.012, 0.012, 0.24, iron)
      }
    }
    if (b.type === 'hotel') {
      block(0, 2.65, 0.72, 3.47, 0.17, 1.48, iron)
      block(0, 2.62, 1.48, 3.47, 0.047, 0.038, bulb)
      for (const side of [-1, 1]) {
        f.pipe(side * 1.65, 3.75, 0.02, side * 1.65, 2.73, 1.36, 0.017)
        block(side * 1.23, 1.39, 0.21, 0.16, 2.48, 0.31, brass)
      }
    }
    if (b.type === 'pizza' || b.type === 'loft' || b.type === 'noodle') {
      const small = paint(192, 80, (g, w, h) => {
        rect(g, '#0d1120', 0, 0, w, h)
        g.shadowBlur = 7
        g.shadowColor = '#fa2313'
        lettering(g, 'OPEN', 'bold 54px Arial', '#ff4939', w / 2, h * 0.53, w * 0.79)
        g.strokeStyle = '#66c4ff'
        g.shadowColor = '#279aff'
        g.lineWidth = 3
        g.strokeRect(5, 5, w - 10, h - 10)
      })
      print(small, w * (0.5 - 0.5 / cells), 1.65, 0.074, 0.78, 0.33, 5)
    }
  }

  function blade(x, z, y, name, width, height, hotel) {
    const trim = hotel ? neonRed : turquoise
    const bounds = paint(156, 758, (g, w, h) => {
      rect(g, hotel ? '#210e18' : '#071c24', 0, 0, w, h)
      g.font = '900 159px Arial'
      g.textBaseline = 'middle'
      g.textAlign = 'center'
      g.shadowColor = hotel ? '#ff2311' : '#de260e'
      g.shadowBlur = 21
      g.strokeStyle = hotel ? '#ff8959' : '#ffe597'
      g.lineWidth = 6
      for (let i = 0; i < name.length; i++) {
        const top = ((i + 0.56) * h) / name.length
        g.strokeText(name[i], w / 2, top, w - 39)
        if (!hotel) {
          g.fillStyle = '#ff3b15'
          g.fillText(name[i], w / 2, top, w - 39)
        }
      }
    })
    const a = hotel ? 0.57 : 0.34
    const face = facade(x, z, a)
    face.block(0, y, 0, width, height, 0.42, iron)
    for (const side of [-1, 1]) {
      face.block(side * width * 0.49, y, 0, 0.033, height, 0.455, trim)
      face.block(0, y + side * height * 0.494, 0, width, 0.045, 0.454, trim)
      panel(bounds, ...face.point(0, y, side * 0.222), width - 0.12, height - 0.18, a + (side < 0 ? Math.PI : 0), 4)
      box(x, y + side * height * 0.365, z - 0.68, 0.12, 0.11, 1.43, iron)
    }
    if (!hotel) {
      const cy = y + height * 0.49 + 0.38
      const point = (i) => {
        const r = i % 2 ? 0.27 : 0.6
        return face.point(Math.sin((i * Math.PI) / 5) * r, cy + Math.cos((i * Math.PI) / 5) * r, 0.242)
      }
      for (let i = 0; i < 10; i++) beam(point(i), point(i + 1), 0.03, bulb)
    }
  }

  function theater(b, f) {
    const { block, print } = f
    const w = b.width - 0.38
    // Limestone fins rise in steps behind the blade sign.
    for (let k = -4; k <= 4; k++) {
      const top = b.height + 2.2 - Math.abs(k) * 0.44
      block(k * 0.89, (top + 3) / 2, 0.052, 0.875, top - 3, 0.22, b.trim)
      block(k * 0.89, (top + 4) / 2, 0.22, 0.34, top - 4, 0.36, b.trim)
      block(k * 0.89, top, 0.22, 0.42, 0.12, 0.47, brass)
      if (k) {
        block(k * 0.89, (top + 3.5) / 2, 0.41, 0.049, top - 4.75, 0.034, mat(0xff992e, 0.5, 0, 1.62))
        block(k * 0.89, 4.4, 0.48, 0.27, 0.23, 0.27, iron)
      }
    }
    blade(b.x, b.front + 1.08, 7.69, 'BIJOU', 1.68, 6.69, false)
    const titles = paint(864, 106, (g, w, h) => {
      rect(g, gradient(g, 0, h, ['#ab6c3c', '#ffeabf', '#ffd99e', '#ffebb8', '#cf9863']), 0, 0, w, h)
      lettering(g, 'TONIGHT    ★    MIDNIGHT  IN  MANHATTAN', '900 40px Arial', '#231a16', w / 2, 31, w - 41)
      lettering(g, '7:45      9:30      11:00       •       35 MM', 'bold 33px Arial', '#41251e', w / 2, 76, w - 55)
      for (let y = 8; y < h; y += 43) rect(g, '#5438226a', 0, y, w, 2)
      for (let x = 78; x < w; x += 87) rect(g, '#87755c55', x, 0, 2, h)
    })
    block(0, 3.46, 0.85, w, 1.36, 1.7, 0x561616)
    print(titles, 0, 3.46, 1.714, w - 0.12, 0.94, 1.6)
    const sideTitle = paint(176, 100, (g, w, h) => {
      rect(g, '#ffda97', 0, 0, w, h)
      lettering(g, 'BIJOU', '900 60px Arial', '#852619', w / 2, h / 2, w - 18)
    })
    for (const side of [-1, 1]) {
      panel(sideTitle, b.x + side * (w / 2 + 0.015), 3.46, b.front + 0.96, 1.36, 0.94, (side * Math.PI) / 2, 1.56)
      block(0, 3.46 + side * 0.65, 1.732, w + 0.11, 0.04, 0.046, neonRed)
      for (const end of [-1, 1]) block(end * (w / 2 + 0.03), 3.46 + side * 0.65, 0.86, 0.047, 0.04, 1.78, neonRed)
      for (let x = -w / 2 + 0.08; x < w / 2; x += 0.152) {
        block(x, 3.46 + side * 0.548, 1.71, 0.058, 0.058, 0.075, bulb)
      }
      const poster = paint(115, 180, (g, w, h) => {
        rect(g, gradient(g, 0, h, ['#142d53', '#c76739', '#ffb868']), 0, 0, w, h)
        glow(g, 59, 108, 54, '#ffdb6d')
        lettering(g, 'MIDNIGHT', 'bold 26px Georgia', '#ffe8af', 58, 27, 108)
        lettering(g, 'IN MANHATTAN', 'bold 17px Georgia', '#ffe8af', 58, 49, 96)
        for (let i = 0; i < 13; i++) {
          const y = 80 + rand() * 76
          rect(g, '#231932', i * 9, y, 10, 180 - y)
          for (let k = 0; k < 10; k++) rect(g, '#fed778', i * 9 + rand() * 8, y + rand() * 57, 1, 3)
        }
      })
      const x = side * w * 0.4
      block(x, 1.33, 0.2, 1.19, 1.92, 0.2, brass)
      print(poster, x, 1.33, 0.316, 1.07, 1.77, 2.5)
    }
  }

  function fireEscape(b, f) {
    const { block, pipe } = f
    const width = Math.min(4.1, b.width * 0.78)
    const half = width / 2
    for (let i = 0; i < b.floors; i++) {
      const y = 3.86 + i * b.pitch
      block(0, y, 0.37, width, 0.095, 0.72, iron)
      for (const s of [-1, 1]) {
        block(s * (half - 0.31), y, 0.93, 0.62, 0.09, 0.46, iron)
        block(s * half, y + 0.82, 0.58, 0.055, 0.043, 1.16, iron)
        pipe(s * half, y - 0.53, 0.04, s * half, y, 1.15, 0.028)
        for (let z = 0.14; z < 1.1; z += 0.18) block(s * half, y + 0.4, z, 0.024, 0.82, 0.02, iron)
      }
      for (const dy of [0, 0.15, 0.82]) block(0, y + dy, 1.16, width, 0.046, 0.052, iron)
      for (let x = -half; x <= half; x += 0.155) block(x, y + 0.4, 1.16, 0.024, 0.82, 0.025, iron)
      if (i === b.floors - 1) continue
      const a = half - 0.62
      for (const d of [0.74, 1.13]) {
        pipe(-a, y, d, a, y + b.pitch, d, 0.042)
        pipe(-a, y + 0.79, d, a, y + b.pitch + 0.79, d, 0.027)
      }
      for (let j = 1; j <= 15; j++) {
        const x = -a + (j / 15) * 2 * a
        const sy = y + (j / 15) * b.pitch
        block(x, sy, 0.934, a * 0.14, 0.051, 0.41, iron)
        if (j % 2) block(x, sy + 0.4, 1.126, 0.02, 0.8, 0.023, iron)
      }
    }
    for (const x of [-half, -half + 0.52]) block(x, 3.88, 1.23, 0.044, 2.46, 0.047, iron)
    for (let k = 0; k < 9; k++) block(0.26 - half, 2.74 + k * 0.28, 1.23, 0.54, 0.028, 0.032, iron)
  }

  const tags = ['SKY', 'ACE', '72', 'BOOM']
  let shutter = 0
  function loadingDoor(f, span, roller) {
    const { block, pipe } = f
    const width = roller ? span * 0.51 : 1.16
    block(-0.29, 1.49, 0.043, width + 0.15, 2.65, 0.07, dark)
    block(-0.29, 1.47, 0.09, width, 2.6, 0.07, 0x58606a)
    if (roller) {
      const tag = tags[shutter++]
      const roll = paint(272, 192, (g, w, h) => {
        rect(g, gradient(g, 0, h, ['#51565e', '#363846', '#222026']), 0, 0, w, h)
        glow(g, w * 0.5, 10, 133, '#d7a16080')
        g.save()
        g.translate(w * (0.29 + rand() * 0.42), h * 0.72)
        g.transform(1, -0.14, -0.045, 0.86, 0, 0)
        g.font = 'italic 900 74px Arial'
        g.textAlign = 'center'
        g.lineJoin = 'round'
        g.strokeStyle = '#171221'
        g.lineWidth = 14
        g.strokeText(tag, 0, 0, 137)
        g.strokeStyle = shutter % 2 ? '#927459' : '#576a7c'
        g.lineWidth = 3
        g.strokeText(tag, -3, -4, 137)
        g.fillStyle = '#372530'
        g.fillText(tag, -3, -4, 137)
        g.restore()
        for (let j = 0; j < 100; j++) rect(g, '#16121922', rand() * w, rand() * h, rand() * 12, rand() * 60)
        for (let y = 0; y < h; y += 8) {
          rect(g, '#01081072', 0, y, w, 2)
          rect(g, '#ced2dd25', 0, y + 2, w, 1)
        }
      })
      f.print(roll, -0.29, 1.47, 0.138, width, 2.56, 0.73)
      block(-0.29, 2.73, 0.22, width + 0.32, 0.23, 0.45, iron)
    } else {
      block(0.16, 1.26, 0.15, 0.068, 0.39, 0.074, metal)
      block(-0.29, 2.2, 0.15, 0.82, 0.44, 0.042, iron)
      block(-0.29, 2.2, 0.18, 0.76, 0.37, 0.031, mat(0xdd813c, 0.5, 0, 0.54))
    }
    block(-0.29, 3.1, 0.14, 0.52, 0.21, 0.27, iron)
    block(-0.29, 3.09, 0.274, 0.41, 0.11, 0.05, bulb)
    const x = span * 0.34
    block(x, 1.62, 0.17, 0.58, 0.87, 0.33, metal)
    for (let k = 0; k < 4; k++) {
      pipe(x + k * 0.09, 1.38, 0.1, x + k * 0.09, 0.2, 0.1, 0.024, metal)
      block(x, 1.71 + k * 0.055, 0.347, 0.24, 0.031, 0.021, dark)
    }
    pipe(x, 1.94, 0.1, x, 3.48, 0.1, 0.031, metal)
    pipe(x, 3.48, 0.1, -span * 0.41, 3.48, 0.1, 0.031, metal)
  }

  function rearService(b, f, i) {
    const { block, point, pipe } = f
    const s = b.width * 0.37
    const z = b.back < -16.5 ? 0.616 : 0.82
    if (i % 3 === 1 || i === 5) {
      const paint = i === 1 ? 0x354c65 : 0x29453c
      const x = i === 5 ? s * 0.67 : -s * 0.86
      block(x, 0.79, z, 1.86, 0.98, 0.95, paint)
      block(x, 1.26, z, 1.97, 0.099, 1.028, paint)
      for (const dx of [-0.47, 0.47]) {
        block(x + dx, 1.354, z, 0.91, 0.118, 0.97, iron)
        block(x + dx, 0.92, z + 0.49, 0.12, 0.052, 0.049, iron)
        block(x + dx, 0.278, z, 0.179, 0.2, 0.57, dark)
      }
      for (let j = 0; j < 12; j++) block(x - 0.84 + 0.152 * j, 1.416, z, 0.036, 0.038, 0.92, dark)
      block(x, 0.89, z + 0.48, 0.38, 0.21, 0.021, 0xad9f72)
    } else {
      for (let j = 0; j < 2 + (i % 2); j++) {
        const u = -s + 0.51 * j
        cylinder(...point(u, 0.56, z), 0.237, 0.2, 0.77, metal)
        for (const dy of [0.21, 0.87, 0.96]) cylinder(...point(u, dy, z), 0.244, 0.249, 0.045, iron)
        cylinder(...point(u, 1.011, z), 0.157, 0.254, 0.071, metal)
        block(u, 1.059, z, 0.09, 0.04, 0.05, iron)
      }
    }
    const sign = i === 5 ? -1 : 1
    for (let j = 0; j < 4; j++) {
      const y = 0.4 + (j > 2 ? 0.33 : 0),
        x = sign * s * 0.88 + 0.34 * ((j % 3) - 1),
        d = z + rand() * 0.24
      const bag = ball(...point(x, y, d), 0.268, 0.288, 0.255, mat(0x1a1c21, 0.4))
      bag.rotation.set(rand(), rand(), rand())
      cylinder(...point(x, y + 0.26, d), 0.068, 0.021, 0.072, iron)
    }
    if (i % 3 !== 2) {
      for (let k = 0; k < 6; k++) block(s, 0.3 + k * 0.17, 0.275, 0.94, 0.12, 0.055, 0xa57c52)
      for (const dx of [-0.397, 0, 0.397]) block(s + dx, 0.71, 0.203, 0.098, 1.1, 0.13, 0x865a3a)
    }
    const u = b.width * 0.448
    pipe(u, 0.19, 0.24, u, b.height - 0.14, 0.24, 0.068, metal)
    for (let y = 0.5; y < b.height; y += 2.17) block(u, y, 0.218, 0.256, 0.08, 0.248, iron)
  }

  function ghostSign(b, f, right) {
    const face = paint(528, 320, (g, w, h) => {
      masonry(g, w, h, b, null, rand, false)
      rect(g, '#38191c6b', 16, 8, w - 32, h - 16)
      g.strokeStyle = '#d7aa8169'
      g.lineWidth = 5
      g.strokeRect(19, 12, w - 38, h - 24)
      g.save()
      g.translate(w / 2, h / 2)
      g.rotate(-0.05)
      lettering(g, right ? 'M E R C E R   S T.' : 'THE ORIGINAL', '900 40px Arial', '#dfc097cf', 0, -93, 374)
      const name = right ? 'Bluebird' : 'DeLuca'
      lettering(g, name, 'italic bold 116px Georgia', '#251821', 6, 0, 436)
      lettering(g, name, 'italic bold 116px Georgia', '#dda778ef', 0, -7, 436)
      lettering(g, right ? 'FINE  COFFEES' : 'N.Y.   PIZZA', '900 58px Arial', '#eddebbcc', 0, 80, 414)
      g.restore()
      for (let y = 0; y < h; y += 6) rect(g, '#3d292944', 0, y, w, 1)
      for (let k = 0; k < 9600; k++) {
        rect(g, '#49282b61', rand() * w, rand() * h, 9 * rand(), 3 * rand())
      }
      rect(g, gradient(g, 0, h, ['#16172d05', '#11172491']), 0, 0, w, h)
      for (const u of [0.22, 0.78]) glow(g, w * u, 0, h * 0.82, '#ffad573f')
    })
    f.print(face, 0, 6.36, 0.029, b.depth - 1.15, 4.77, 0.68)
    for (const sign of [-1, 1]) {
      const x = sign * (b.depth - 1.15) * 0.28
      f.pipe(x, 9.13, 0.02, x, 9.15, 0.46, 0.03)
      cylinder(...f.point(x, 9.1, 0.49), 0.08, 0.19, 0.12, iron)
      cylinder(...f.point(x, 9.029, 0.49), 0.15, 0.15, 0.036, bulb)
    }
  }

  function tower(x, y, z) {
    const r = 1.61
    const frame = 0x4b4542
    for (const sx of [-1, 1])
      for (const sz of [-1, 1]) {
        const a = [x + 1.12 * sx, y + 0.13, z + 1.12 * sz]
        const b = [x + sx, y + 2.76, z + sz]
        box(a[0], y + 0.085, a[2], 0.37, 0.17, 0.37, 0x999080)
        beam(a, b, 0.097, frame)
        beam(a, [x - sx, b[1], b[2]], 0.041, frame)
        beam(a, [b[0], b[1], z - sz], 0.041, frame)
      }
    cylinder(x, y + 1.47, z, 0.17, 0.17, 2.94, metal)
    box(x, y + 2.7, z, 2.77, 0.18, 2.77, frame)
    const sideCount = 60
    cylinder(x, y + 4.41, z, r, r, 3.24, 0x502b1a, scene, sideCount)
    for (let i = 0; i < sideCount; i++) {
      const a = (2 * Math.PI * (i + 0.5)) / sideCount
      const wood = [0x965d37, 0x7c4b33, 0x995f38, 0xb88655, 0xa9754b][Math.floor(rand() * 5)]
      box(x + Math.sin(a) * r, y + 4.4, z + Math.cos(a) * r, 0.161, 3.18, 0.025, wood).rotation.y = a
    }
    for (const yy of [2.84, 3.02, 3.26, 3.64, 4.16, 4.78, 5.35, 5.9]) {
      cylinder(x, y + yy, z, r + 0.031, r + 0.031, 0.049, iron, scene, sideCount)
    }
    cylinder(x, y + 6.56, z, 0.075, r + 0.2, 1.07, mat(0x52677c, 0.46, 0.48), scene, 24)
    cylinder(x, y + 6.03, z, r + 0.2, r + 0.2, 0.086, iron, scene, 24)
    for (let i = 0; i < 12; i++) {
      const a = (i * Math.PI) / 6
      beam([x + 1.811 * Math.sin(a), y + 6.036, z + 1.811 * Math.cos(a)], [x, y + 7.14, z], 0.016, metal)
    }
    cylinder(x, y + 7.16, z, 0.104, 0.108, 0.16, iron)
    for (const s of [-0.22, 0.22]) box(x + 1.82, y + 3.13, z + s, 0.039, 6.23, 0.043, metal)
    for (let i = 0; i < 22; i++) box(x + 1.82, y + 0.22 + 0.27 * i, z, 0.032, 0.03, 0.46, metal)
  }

  function ventilation(x, y, z, fans) {
    const w = fans * 1.32
    box(x, y + 0.08, z, w + 0.15, 0.16, 1.46, iron)
    box(x, y + 0.6, z, w, 1, 1.31, 0x7b848c)
    for (let i = 0; i < 10; i++) box(x, y + 0.28 + i * 0.076, z + 0.664, w - 0.2, 0.034, 0.03, iron)
    for (let i = 0; i < fans; i++) {
      const fx = x + 1.32 * (i + 0.5 - fans * 0.5)
      cylinder(fx, y + 1.128, z, 0.549, 0.549, 0.065, iron, scene, 24)
      cylinder(fx, y + 1.184, z, 0.117, 0.117, 0.047, metal)
      for (let k = 0; k < 4; k++) box(fx, y + 1.17, z, 0.86, 0.017, 0.109, 0x505558).rotation.y = (k * Math.PI) / 4
      for (let k = -3; k <= 3; k++) box(fx, y + 1.22, z + k * 0.14, Math.sqrt(1 - k * k * 0.078), 0.016, 0.019, metal)
    }
    box(x, y + 0.44, z - 1.49, 0.75, 0.64, 1.85, metal)
    box(x, y + 0.12, z - 2.14, 0.72, 0.24, 0.59, metal)
    for (let i = 0; i < 4; i++) box(x, y + 0.44, z - 0.98 - i * 0.42, 0.798, 0.678, 0.041, iron)
  }

  function antenna(x, y, z) {
    cylinder(x, y + 1.42, z, 0.018, 0.038, 2.84, metal)
    for (const side of [-1, 1]) beam([x + side * 0.48, y, z], [x, y + 1.18, z], 0.014, metal)
    box(x, y + 2.27, z, 1.46, 0.037, 0.029, metal)
    for (let i = 0; i < 6; i++) box(x + 0.24 * (i - 2.5), y + 2.27, z, 0.021, 0.023, 0.67 + i * 0.107, metal)
  }

  function dish(x, y, z, yaw) {
    cylinder(x, y + 0.41, z, 0.043, 0.071, 0.83, iron)
    const g = ctx.group()
    g.position.set(x, y + 0.79, z)
    g.rotation.order = 'YXZ'
    g.rotation.set(0.96, yaw, 0.12)
    const points = []
    for (let i = 0; i <= 8; i++) points.push(new THREE.Vector2(i * 0.084, 0.0032 * i * i))
    for (let i = 8; i >= 0; i--) points.push(new THREE.Vector2(i * 0.084, 0.0032 * i * i + 0.058))
    ctx.geom(new THREE.LatheGeometry(points, 24), 0x949797, g)
    for (const dx of [-0.21, 0.21]) beam([dx, 0.21, 0.59], [0, 0.68, 0.18], 0.021, iron, g)
    cylinder(0, 0.68, 0.18, 0.093, 0.062, 0.16, iron, g)
  }

  function tarRoof(b, bulkX, bulkWidth, unitX, unitWidth) {
    const tex = paint(366, 328, (g, w, h) => {
      rect(g, gradient(g, 0, h, ['#353744', '#3e4553', '#363847']), 0, 0, w, h)
      const unit = w / b.width
      for (let x = 0; x < w; x += unit) {
        let y = -rand() * 104
        while (y < h) {
          const dy = 68 + rand() * 81
          rect(g, rand() < 0.6 ? '#1b1c2924' : '#52546131', x, y, unit, dy)
          rect(g, '#14161f', x, y, unit, 2)
          y += dy
        }
      }
      for (let i = 0; i < 4400; i++) {
        const r = rand() ** 4 * 23
        rect(g, i % 2 ? '#1a18200c' : '#bec3cd0a', rand() * w, rand() * h, r, rand() * r)
      }
      g.shadowColor = '#050614'
      g.shadowBlur = 18
      g.lineWidth = 18
      g.strokeStyle = '#212434'
      g.strokeRect(4, 4, w - 8, h - 8)
      const shadow = (x, z, sx, sz) => {
        const u = (x - b.from - sx / 2) * unit
        const v = ((z - b.back - sz / 2) * h) / b.depth
        rect(g, '#161622', u, v, sx * unit, (sz * h) / b.depth)
      }
      shadow(bulkX, b.back + 2.19, bulkWidth + 0.21, 3)
      shadow(b.to - 1.05, b.back + 1.19, 1.03, 1.32)
      if (b.type !== 'deli') shadow(unitX, b.front - 2.11, unitWidth + 0.22, 1.53)
      g.shadowBlur = 0
      if (b.type === 'deli') glow(g, w * 0.62, h * 0.63, w * 0.37, '#101127c4')
      glow(g, (bulkX - b.from) * unit, (h * 4) / b.depth, unit * 1.39, '#fdb35b63')
    })
    panel(tex, b.x, b.height + 0.064, b.z, b.width, b.depth, 0, 0.76, true)
  }

  function roofAccess(b, bulkX, bulkWidth) {
    const { width: w, height: y } = b
    box(bulkX, y + 1.08, b.back + 2.16, bulkWidth, 2.11, 2.81, b.trim)
    // Reuse a similarly sized patch of brickwork from the gable wall.
    const [u, v, right, top] = b.wall
    for (let k = 0; k < 4; k++) {
      const width = k % 2 ? 2.81 : bulkWidth
      const bounds = [u, v + 0.41 * (top - v), u + ((right - u) * width) / w, v + (0.41 + 2.11 / y) * (top - v)]
      const o = facade(bulkX, b.back + 2.16, (k * Math.PI) / 2)
      const edge = (k % 2 ? bulkWidth : 2.81) / 2 + 0.006
      o.print(bounds, 0, y + 1.08, edge, width, 2.11, k % 2 ? 0.34 : 0.55)
      if (!k) continue
      o.block(0, y + 1.23, edge, 0.95, 0.63, 0.08, iron)
      for (let j = -4; j <= 4; j++) o.block(0, y + 1.22 + j * 0.06, edge + 0.067, 0.84, 0.025, 0.082, metal)
    }
    box(bulkX, y + 2.18, b.back + 2.16, bulkWidth + 0.18, 0.18, 2.98, 0x3e424b)
    for (let i = 0; i < bulkWidth; i += 0.435)
      box(bulkX - bulkWidth / 2 + i, y + 2.276, b.back + 2.16, 0.032, 0.025, 2.95, iron)
    box(bulkX, y + 0.96, b.back + 3.575, 0.91, 1.85, 0.061, dark)
    box(bulkX, y + 1.45, b.back + 3.615, 0.56, 0.42, 0.024, mat(0xb57541, 0.5, 0, 0.32))
    box(bulkX, y + 0.078, b.back + 3.69, 1.19, 0.095, 0.4, 0x8f7863)
    box(bulkX + 0.31, y + 0.96, b.back + 3.61, 0.052, 0.16, 0.073, metal)
    box(bulkX, y + 1.99, b.back + 3.606, 0.31, 0.095, 0.134, mat(0xffac63, 0.5, 0, 3.7))
    for (const s of [-0.22, 0.22])
      box(bulkX + bulkWidth * 0.5 + 0.114, y + 1.32, b.back + 3.04 + s, 0.042, 2.48, 0.052, metal)
    for (let i = 1; i < 10; i++)
      box(bulkX + bulkWidth * 0.5 + 0.114, y + 0.269 * i, b.back + 3.04, 0.029, 0.026, 0.47, metal)
    if (b.type === 'loft') antenna(bulkX, y + 2.24, b.back + 2.16)
    if (b.type === 'hotel' || b.type === 'pizza') dish(bulkX - bulkWidth * 0.23, y + 2.26, b.back + 2.02, 0.37)
    if (b.type === 'loft') dish(b.to - 1.04, y + 0.06, b.front - 1.15, 0.19)
    if (b.type === 'hotel') dish(bulkX + 1.04, y + 2.26, b.back + 2.36, -0.94)
  }

  function skylight(x, y, z, w) {
    box(x, y + 0.38, z, w, 0.76, 2.7, iron)
    const glass = mat(0x9b7646, 0.25, 0.33, 0.47)
    const slope = 0.53
    const height = Math.tan(slope) * 1.35
    for (const side of [-1, 1]) {
      box(x, y + 0.76 + height / 2, z + side * 0.675, w, 0.055, 1.35 / Math.cos(slope), glass).rotation.x =
        side * slope
      box(x, y + 0.76 + height / 2, z + side * 0.675, w, 0.117, 0.041, iron)
      for (let i = 0; i <= 10; i++) {
        box(
          x + (i / 10 - 0.5) * w,
          y + 0.76 + height / 2,
          z + side * 0.675,
          0.044,
          0.13,
          1.35 / Math.cos(slope),
          iron
        ).rotation.x = side * slope
      }
      box(x, y + 0.41, z + side * 1.355, w - 0.09, 0.51, 0.022, glass)
      for (let i = 1; i < 10; i++) box(x + (i / 10 - 0.5) * w, y + 0.42, z + side * 1.375, 0.045, 0.52, 0.044, iron)
      const profile = new THREE.Shape()
      profile.moveTo(-1.35, 0)
      profile.lineTo(1.35, 0)
      profile.lineTo(0, height)
      const face = ctx.geom(new THREE.ExtrudeGeometry(profile, { depth: 0.048, bevelEnabled: false }), iron)
      face.rotation.y = (side * Math.PI) / 2
      face.position.set(x + (side * w) / 2, y + 0.76, z)
    }
    box(x, y + 0.76 + height, z, w + 0.12, 0.13, 0.15, iron)
  }

  function terrace(x, y, z, w) {
    const slat = mat(0x85533a, 0.67, 0, 0.23)
    const wood = mat(0x694330, 0.71, 0, 0.18)
    for (let i = 0; i < 19; i++) box(x, y + 0.08, z + (i - 9) * 0.146, w, 0.159, 0.136, slat)
    for (const side of [-1, 1]) {
      const depth = z + 1.27 * side
      const len = w - 0.19
      for (const dx of [-len / 2, len / 2]) box(x + dx, y + 1.33, depth, 0.071, 2.36, 0.071, wood)
      let last = null
      for (let j = 0; j <= 18; j++) {
        const u = j / 18
        const pos = [x + (u - 0.5) * len, y + 2.48 - 1.34 * u * (1 - u), depth]
        if (last) beam(last, pos, 0.012, iron)
        if (j % 2) ball(pos[0], pos[1] - 0.058, depth, 0.041, 0.056, 0.041, bulb)
        last = pos
      }
      const benchZ = z + side * 0.54
      box(x, y + 0.59, benchZ, 1.66, 0.093, 0.33, slat)
      for (const dx of [-0.52, 0.52]) box(x + dx, y + 0.35, benchZ, 0.099, 0.4, 0.34, iron)
    }
    for (let i = 0; i < 6; i++) box(x, y + 0.88, z + 0.115 * (i - 2.5), 1.66, 0.078, 0.107, slat)
    for (const dx of [-0.52, 0.52]) box(x + dx, y + 0.5, z, 0.12, 0.68, 0.4, iron)
    for (let i = 0; i < 5; i++) box(x, y + 0.35 + i * 0.18, z - 1.27, w - 0.23, 0.123, 0.045, wood)
    for (const dx of [-1.32, 1.32])
      for (const dz of [-0.88, 0.88]) {
        cylinder(x + dx, y + 0.41, z + dz, 0.209, 0.16, 0.5, slat)
        for (let j = 0; j < 9; j++) {
          const h = 0.36 + 0.14 * Math.sin(j + dx)
          const leaf = ball(
            x + dx + Math.sin(j) * 0.12,
            y + 0.63 + h,
            z + dz + Math.cos(j) * 0.13,
            0.076,
            h + 0.075,
            0.109,
            mat(0x45552a, 0.76, 0, 0.22)
          )
          leaf.rotation.z = -0.36 * Math.sin(j)
        }
      }
  }

  const stacks = []
  function roof(b) {
    const { x, z, width: w, depth: d, height: y } = b
    box(x, y + 0.025, z, w, 0.06, d, 0x2e313d)
    for (let i = 1; i < w; i++) box(b.from + i, y + 0.06, z, 0.03, 0.018, d - 0.43, dark)
    for (const s of [-1, 1]) {
      box(x, y + 0.2, z + (s * (d - 0.2)) / 2, w, 0.51, 0.23, b.trim)
      box(x, y + 0.46, z + (s * (d - 0.2)) / 2, w + 0.02, 0.065, 0.29, metal)
      box(x + (s * (w - 0.21)) / 2, y + 0.2, z, 0.22, 0.52, d - 0.24, b.trim)
      box(x + (s * (w - 0.21)) / 2, y + 0.46, z, 0.264, 0.082, d - 0.28, metal)
    }
    const bulkWidth = { hotel: 4.54, theater: 5.13, loft: 3.21, noodle: 3.34 }[b.type] || 2.18
    const bulkX = b.from + bulkWidth / 2 + (b.type === 'hotel' ? 1.03 : 0.62)
    const fans = b.type === 'hotel' || b.type === 'theater' ? 3 : b.brick ? 1 : 2
    const unitX = x + (rand() - 0.5) * 1.55
    tarRoof(b, bulkX, bulkWidth, unitX, fans * 1.32)
    if (b.type === 'theater') skylight(bulkX, y + 0.065, b.back + 2.16, bulkWidth)
    else if (b.type === 'noodle') terrace(bulkX, y + 0.065, b.back + 2.16, bulkWidth)
    else roofAccess(b, bulkX, bulkWidth)
    if (b.type === 'deli') {
      tower(x + 0.65, y + 0.08, z + 0.96)
    } else {
      ventilation(unitX, y + 0.06, b.front - 2.12, fans)
    }
    for (let k = 0; k < 2; k++) {
      const u = b.from + 0.54 + k * 0.16,
        v = b.front - 2.18 - k * 0.16,
        h = y + 0.16
      beam([u, h, b.back + 3.54], [u, h, v], 0.047, metal)
      beam([u, h, v], [unitX, h, v], 0.047, metal)
      beam([u, h, b.back + 3.54], [bulkX, h, b.back + 3.54], 0.047, metal)
    }
    if (!b.brick) {
      for (let i = 0; i < 3; i++) {
        const p = b.type === 'loft' ? b.to - 2.55 : b.to - 1.81
        const z = b.back + 3.07 + i * 0.91
        cylinder(p, y + 0.56, z, 0.31, 0.31, 0.99, metal)
        cylinder(p, y + 1.03, z, 0.317, 0.317, 0.22, dark)
        cylinder(p, y + 1.19, z, 0.4, 0.415, 0.129, metal)
        cylinder(p, y + 0.17, z, 0.38, 0.4, 0.13, iron)
      }
    }
    const corner = b.to - 1.05
    box(corner, y + 0.83, b.back + 1.19, 0.87, 1.57, 1.19, 0x89452d)
    box(corner, y + 1.63, b.back + 1.19, 0.99, 0.13, 1.29, 0x776650)
    for (const s of [-0.3, 0.3]) {
      cylinder(corner, y + 1.88, b.back + 1.19 + s, 0.191, 0.179, 0.47, 0xa46644)
      cylinder(corner, y + 2.119, b.back + 1.19 + s, 0.15, 0.15, 0.012, dark)
    }
    if (b.type === 'noodle' || b.type === 'hotel' || b.type === 'theater')
      stacks.push([corner, y + 2.13, b.back + 1.49])
    const vents = Math.floor(1 + rand() * 4)
    for (let i = 0; i < vents; i++) {
      const h = 0.49 + rand() * 0.97
      cylinder(corner, y + h / 2, z + 0.54 * i - 1.83, 0.083, 0.089, h, metal)
      cylinder(corner, y + h, z + 0.54 * i - 1.83, 0.141, 0.149, 0.087, iron)
    }
  }

  buildings.forEach((b, i) => {
    const { x, z, width: w, depth: d, height: h } = b
    box(x, h / 2, z, w - 0.018, h, d - 0.019, b.trim)
    for (let side = 0; side < 4; side++) {
      const s = side < 2 ? 1 : -1
      const lateral = side % 2 !== 0
      const span = lateral ? d : w
      const f = facade(x + (lateral ? (s * w) / 2 : 0), z + (lateral ? 0 : (s * d) / 2), (side * Math.PI) / 2)
      const neighbor = buildings[i + s]
      const alley = (side === 1 && i === 2) || (side === 3 && i === 3)
      const outside = lateral && !neighbor
      const minY = lateral && neighbor && !alley ? neighbor.height + 0.48 : 0
      if (lateral && minY >= h) continue
      f.print(side ? b.wall : b.face, 0, h / 2, 0.004, span, h, side ? 0.39 : 0.62)
      for (const [dy, width] of [
        [-0.44, 0.14],
        [-0.18, 0.24],
        [-0.02, 0.4]
      ]) {
        f.block(0, h + dy, width / 2 - 0.032, span, 0.15, width, b.trim)
      }
      for (let u = -span / 2 + 0.22; u < span / 2; u += 0.43) {
        f.block(u, h - 0.3, 0.078, 0.14, 0.35, 0.23, b.trim)
      }
      if (outside) {
        ghostSign(b, f, s === 1)
      } else if (side === 0 && b.type === 'theater') {
        theater(b, f)
      } else {
        windows(b, f, span, lateral ? 4 : b.columns, minY, !side)
      }
      if (!side) {
        shop(b, f)
        if (b.type === 'hotel') blade(b.to - 0.52, b.front + 1.1, 8.21, 'HOTEL', 1.18, 6.17, true)
        if (b.type === 'deli' || b.type === 'pizza') fireEscape(b, f)
      } else if (!minY) {
        loadingDoor(f, span, side === 2 && i % 3 !== 1)
        if (side === 2) rearService(b, f, i)
        f.pipe(-span / 2 + 0.23, 0.16, 0.12, -span / 2 + 0.23, h - 0.4, 0.12, 0.067)
        if (side === 2 && (i % 2 === 1 || i === 2)) fireEscape(b, f)
      }
    }
    roof(b)
  })
  finish()
  roofSteam(ctx, stacks)
}

// Camera-facing wisps grow and disperse as they rise from each flue.
function roofSteam(ctx, stacks) {
  const quads = new THREE.InstancedBufferGeometry()
  const shape = new THREE.PlaneGeometry()
  quads.index = shape.index
  quads.attributes = shape.attributes
  const origins = []
  stacks.forEach((source, j) => {
    for (let i = 0; i < 19; i++) origins.push(...source, i / 19 + j * 0.27)
  })
  quads.instanceCount = origins.length / 4
  quads.setAttribute('origin', new THREE.InstancedBufferAttribute(new Float32Array(origins), 4))
  const time = { value: 0 }
  const vapor = new THREE.ShaderMaterial({
    uniforms: { time },
    transparent: true,
    depthWrite: false,
    vertexShader: `
      attribute vec4 origin;
      varying vec2 p;
      varying float age, phi;
      uniform float time;
      void main(){
        p = uv*2.-1.;
        age = fract(time*.25 + origin.w);
        phi = age*13. + origin.w*29.;
        vec3 wind = vec3(2.4*age + sin(phi)*.29, 3.2, -.79 + sin(phi*1.43)*.29);
        vec4 view = viewMatrix*vec4(origin.xyz+wind*age,1.);
        view.xy += p*(.185 + .97*age);
        gl_Position = projectionMatrix*view;
      }`,
    fragmentShader: `
      varying vec2 p;
      varying float age, phi;
      void main(){
        float opacity = smoothstep(0.,.074,age)*pow(1.-age,2.)*.13;
        float wisp = .68 + .27*cos(9.*p.x + phi + 2.*sin(5.*p.y)) + .13*sin(phi-7.*p.y);
        gl_FragColor = vec4(.32,.39,.51,opacity*wisp*pow(max(0.,1.-dot(p,p)),2.5));
      }`
  })
  const cloud = ctx.geom(quads, vapor)
  cloud.frustumCulled = false
  cloud.userData.dynamic = true
  ctx.updates.push((t) => (time.value = t))
}
