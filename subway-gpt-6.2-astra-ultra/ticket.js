import * as THREE from 'three'

// A single backlit print sheet serves the vending machines, maps and posters.
function printSheet(ctx) {
  const area = {}
  const map = ctx.canvas(2048, 1024, (g) => {
    const cream = '#fff3d4'
    function rect(x, y, w, h, color) {
      g.fillStyle = color
      g.fillRect(x, y, w, h)
    }
    function letters(x, y, text, size, color = cream, face = 'bold Arial') {
      g.fillStyle = color
      g.font = face.replace(' ', ' ' + size + 'px ')
      g.fillText(text, x, y)
    }
    function disk(x, y, r, color) {
      g.fillStyle = color
      g.beginPath()
      g.arc(x, y, r, 0, 2 * Math.PI)
      g.fill()
    }
    function card(key, x, y, w, h, color, paint) {
      area[key] = [x, y, w, h]
      g.save()
      g.translate(x, y)
      g.beginPath()
      g.rect(0, 0, w, h)
      g.clip()
      rect(0, 0, w, h, color)
      paint()
      g.restore()
    }
    card('map', 0, 0, 576, 676, '#f6f1dc', () => {
      g.lineCap = 'round'
      g.lineJoin = 'round'
      function line(points, color, width, stops = false) {
        g.strokeStyle = color
        g.lineWidth = width
        g.beginPath()
        g.moveTo(...points[0])
        for (const [x, y] of points) g.lineTo(x, y)
        g.stroke()
        if (stops)
          for (let j = 1; j < points.length; j++) {
            const [ax, ay] = points[j - 1],
              [bx, by] = points[j]
            const count = Math.floor(Math.hypot(bx - ax, by - ay) / 26)
            for (let k = 0; k < count; k++) {
              const x = ax + ((bx - ax) * k) / count,
                y = ay + ((by - ay) * k) / count
              disk(x, y, 3, '#111')
              if (k % 3 === 0) disk(x, y, 2, '#eee')
              rect(x + 6, y, 14 + (k % 7), 1.55, '#504f47')
            }
          }
      }
      for (let j = 0; j < 100; j++)
        line(
          [
            [0, j * 8],
            [576, j * 8 - 128]
          ],
          '#dbd7ca',
          1.3
        )
      line(
        [
          [69, 0],
          [69, 423],
          [110, 477],
          [97, 691]
        ],
        '#87bcc8',
        82
      )
      line(
        [
          [359, 0],
          [312, 159],
          [317, 309],
          [205, 464],
          [101, 480]
        ],
        '#87bcc8',
        47
      )
      rect(195, 59, 62, 119, '#a9c790')
      disk(331, 558, 44, '#b5d39c')
      letters(324, 227, 'QUEENS', 18, '#62615b')
      letters(354, 595, 'BROOKLYN', 18, '#62615b')
      line(
        [
          [144, 63],
          [144, 395],
          [258, 509],
          [286, 509],
          [286, 648]
        ],
        '#d63143',
        6,
        true
      )
      line(
        [
          [164, 67],
          [164, 351],
          [299, 486],
          [557, 486]
        ],
        '#135aa8',
        7,
        true
      )
      line(
        [
          [173, 67],
          [173, 303],
          [229, 359],
          [557, 359]
        ],
        '#135aa8',
        5,
        true
      )
      line(
        [
          [180, 67],
          [180, 179],
          [202, 201],
          [202, 348],
          [379, 525],
          [379, 638]
        ],
        '#f58832',
        6,
        true
      )
      line(
        [
          [129, 244],
          [300, 244],
          [413, 131],
          [561, 131]
        ],
        '#9f429b',
        5,
        true
      )
      line(
        [
          [275, 62],
          [275, 224],
          [252, 247],
          [252, 319],
          [185, 386],
          [185, 413],
          [268, 496],
          [530, 496]
        ],
        '#0c956d',
        6,
        true
      )
      line(
        [
          [530, 83],
          [414, 198],
          [227, 198],
          [227, 339],
          [279, 391],
          [279, 466],
          [219, 526],
          [219, 650]
        ],
        '#deb52c',
        7,
        true
      )
      line(
        [
          [138, 307],
          [401, 307],
          [526, 432],
          [526, 575]
        ],
        '#74767b',
        5,
        true
      )
      disk(168, 307, 10, '#111')
      disk(168, 307, 6, '#fff')
      rect(0, 0, 576, 57, '#142033')
      letters(14, 41, 'New York City Subway', 37)
    })
    card('booth', 585, 0, 920, 112, '#13191e', () => {
      disk(60, 58, 39, '#226bb0')
      letters(49, 81, 'i', 69)
      letters(132, 79, 'Station information', 71)
    })
    card('buy', 1508, 0, 530, 116, '#ffb022', () => {
      letters(44, 83, 'MetroCard', 83, '#152a4d', 'italic Arial')
    })
    card('tap', 1511, 124, 242, 170, '#162844', () => {
      letters(18, 81, 'OMNY', 64)
      letters(18, 130, 'Tap and go', 31)
    })
    card('screen', 1760, 124, 279, 222, '#9edbea', () => {
      letters(24, 46, 'Select language', 26, '#0d273a')
      for (const [i, s] of ['English', 'Español', 'Italiano'].entries()) {
        rect(22, 62 + i * 47, 220, 36, '#275782')
        letters(33, 87 + i * 47, s, 21)
      }
    })
    card('arrow', 1511, 300, 147, 147, '#070d14', () => {
      disk(74, 74, 66, '#04714f')
      letters(38, 113, '↑', 114, '#bbfff3')
    })
    card('jazz', 586, 122, 424, 556, '#da392c', () => {
      for (let i = 0; i < 16; i++) disk(293, 315, 254 - i * 14, i % 2 ? '#b03c38' : '#181a20')
      letters(21, 117, 'JAZZ', 141)
      letters(20, 213, 'NIGHTS', 97)
      letters(19, 462, 'THE VILLAGE', 49)
      letters(24, 509, 'FRI   •   SAT   •   SUN', 29)
    })
    card('art', 1021, 122, 424, 556, '#066791', () => {
      for (let i = 0; i < 34; i++)
        disk(210 + 164 * Math.sin(i * 0.217), 160 + i * 5.6, 141 - i * 2, i % 2 ? '#e7d5b4' : '#104570')
      rect(0, 405, 424, 151, '#ebe4d0')
      letters(18, 515, 'MoMA', 123, '#232223')
    })
    card('schedule', 0, 690, 600, 326, '#0e1116', () => {
      letters(24, 53, 'Subway service', 43)
      for (const [i, route] of ['Inwood–207 St', 'Far Rockaway', 'Canarsie'].entries()) {
        const y = 119 + 80 * i
        rect(22, y - 40, 556, 2, '#555760')
        disk(55, y, 26, i === 2 ? '#91949d' : '#185bc4')
        letters(43, y + 12, i === 2 ? 'L' : 'A', 35)
        letters(107, y + 11, route, 31)
        letters(411, y + 10, i === 2 ? 'Local' : 'Express', 29, '#ffa644')
      }
    })
  })
  const ink = new THREE.MeshBasicMaterial({
    map,
    polygonOffset: true,
    polygonOffsetUnits: -1,
    polygonOffsetFactor: -1
  })
  return (parent, id, x, y, z, w, h) => {
    const panel = new THREE.PlaneGeometry(w, h)
    const [left, top, width, height] = area[id]
    const uv = panel.attributes.uv
    for (let i = 0; i < uv.count; i++)
      uv.setXY(i, (left + uv.getX(i) * width) / 2048, 1 - (top + (1 - uv.getY(i)) * height) / 1024)
    const mesh = ctx.geom(panel, ink, parent)
    mesh.position.set(x, y, z)
    return mesh
  }
}

export function buildTicket(ctx) {
  ctx.gates = []
  const draw = printSheet(ctx)
  const black = 0x121c24
  const steel = ctx.mat(0x797d7a, 0.35, 0.67)
  const chrome = ctx.mat(0x9fa7aa, 0.22, 0.76)
  const warm = ctx.mat(0xffbe5a, 0.6, 0, 3.4)
  const green = ctx.mat(0x13ffad, 0.45, 0, 1.9)
  for (const rear of [false, true]) {
    const hall = ctx.group()
    hall.position.set(0, -5.1, rear ? -13.3 : 9.35)
    if (rear) hall.rotation.y = Math.PI
    const wall = rear ? -3.02 : -6.52
    const box = (...args) => ctx.box(...args, hall)
    const beam = (a, b, r, m) => ctx.beam(a, b, r, m, hall)
    const print = (...args) => draw(hall, ...args)
    function poster(key, x, y, w, h, z = wall) {
      box(x, y, z + 0.098, w + 0.124, h + 0.124, 0.154, steel)
      box(x, y, z + 0.166, w + 0.072, h + 0.072, 0.075, black)
      print(key, x, y, z + 0.211, w, h)
    }
    function machine(x) {
      const face = wall + 1.02
      box(x, 1.04, face - 0.47, 1.285, 2.08, 0.94, steel)
      box(x, 1.189, face - 0.021, 1.166, 1.71, 0.086, 0x174489)
      box(x, 1.19, face + 0.022, 1.114, 0.878, 0.037, 0xdcac42)
      print('buy', x, 1.85, face + 0.026, 1.123, 0.263)
      box(x - 0.18, 1.221, face + 0.05, 0.651, 0.573, 0.079, black)
      print('screen', x - 0.18, 1.231, face + 0.093, 0.561, 0.447)
      box(x + 0.338, 1.188, face + 0.072, 0.259, 0.615, 0.088, steel)
      for (let i = 0; i < 2; i++) {
        box(x + 0.34, 1.317 + i * 0.106, face + 0.117, 0.22, 0.049, 0.038, black)
        box(x + 0.34, 1.32 + i * 0.106, face + 0.137, 0.137, 0.012, 0.008, green)
      }
      for (let k = 0; k < 12; k++)
        box(x + 0.281 + (k % 3) * 0.055, 0.955 + Math.floor(k / 3) * 0.054, face + 0.123, 0.041, 0.042, 0.029, black)
      box(x, 0.561, face + 0.014, 0.561, 0.193, 0.077, black)
      box(x, 0.481, face + 0.066, 0.617, 0.031, 0.128, chrome)
      box(x, 2.059, face + 0.023, 1.275, 0.09, 0.211, 0xe48024)
    }
    for (let i = 0; i < 4; i++) machine((rear ? 10.9 : -7.38) + i * 1.37)
    poster('schedule', rear ? 7.98 : 4.43, 1.86, 3.085, 1.69)
    poster('map', rear ? -4 : 7.396, 1.62, 1.97, 2.306)
    poster('jazz', -12.06, 1.66, 1.61, 2.114)
    poster('art', -14.019, 1.66, 1.61, 2.114)
    if (!rear) poster('art', 13.138, 1.61, 1.61, 2.114)

    // Enclosed transaction booth. Its warm woodwork stands out at floor level.
    const copper = ctx.mat(0xad461a, 0.46, 0.16, 0.14)
    box(0, 0.52, -0.061, 3.75, 1.04, 0.133, copper)
    for (let i = -14; i <= 14; i++) box(i * 0.127, 0.481, 0.007, 0.012, 0.797, 0.025, 0x803b1f)
    box(0, 1.03, -0.148, 3.765, 0.07, 0.425, steel)
    box(0, 1.27, -2.21, 3.74, 2.54, 0.117, ctx.mat(0xdba768, 0.62, 0, 0.54))
    box(0, 2.502, -1.08, 3.844, 0.526, 2.437, copper)
    print('booth', 0, 2.516, 0.148, 3.486, 0.416)
    box(0, 2.21, 0.032, 3.765, 0.036, 0.083, warm)
    box(0, 2.213, -1.36, 3.33, 0.059, 0.52, warm)
    box(0, 2.798, -1.074, 3.934, 0.097, 2.512, steel)
    box(0, 2.776, 0.184, 3.931, 0.054, 0.036, black)
    box(0, 0.085, 0.015, 3.754, 0.171, 0.034, black)
    box(0, 1.118, -0.039, 3.715, 0.03, 0.021, chrome)
    for (const s of [-1, 1]) {
      box(s * 1.809, 1.169, -1.137, 0.112, 2.348, 2.233, copper)
      for (const x of [0.92, 1.766]) box(s * x, 1.64, 0, 0.043, 1.202, 0.075, chrome)
      box(s * 1.319, 1.617, -0.028, 0.761, 1.07, 0.056, black)
      print(s === -1 ? 'map' : 'art', s * 1.319, 1.619, 0.012, 0.695, 0.973)
    }
    box(0, 1.668, -0.017, 0.044, 1.154, 0.059, chrome)
    box(-0.447, 1.25, -0.258, 0.562, 0.359, 0.107, 0x1d2634)
    box(-0.447, 1.369, -0.194, 0.253, 0.017, 0.035, steel)
    poster('schedule', -0.749, 1.651, 1.211, 0.679, -2.162)
    const window = ctx.plane(
      0,
      1.654,
      -0.022,
      1.804,
      1.102,
      new THREE.MeshBasicMaterial({
        color: 0x9fcacc,
        opacity: 0.073,
        transparent: true,
        depthWrite: false
      }),
      hall
    )
    window.renderOrder = 1

    // Each rotating tripod advances one third of a turn per passenger.
    for (const side of [-1, 1]) {
      for (let i = 0; i <= 4; i++) {
        const x = side * (2.4 + 1.2 * i)
        box(x, 0.065, 0, 0.361, 0.131, 1.452, black)
        box(x, 0.537, 0, 0.365, 0.906, 1.51, steel)
        box(x, 0.988, 0, 0.393, 0.1, 1.573, chrome)
        box(x, 1.03, 0, 0.274, 0.052, 1.43, black)
        box(x, 1.082, -0.394, 0.194, 0.079, 0.448, 0xb8b5a7)
        box(x, 1.135, -0.37, 0.019, 0.061, 0.328, black)
        box(x, 1.128, 0.51, 0.264, 0.181, 0.201, black).rotation.x = -0.34
        print('tap', x, 1.164, 0.611, 0.224, 0.163).rotation.x = -0.34
        box(x, 0.962, 0.797, 0.291, 0.025, 0.026, green)
        print('arrow', x, 0.773, 0.761, 0.225, 0.225)
        box(x, 0.282, 0.758, 0.326, 0.024, 0.011, 0x6f7774)
        if (i === 0 || i === 2) {
          const hub = [x + side * 0.271, 0.757, 0]
          beam([x, 0.954, 0], hub, 0.131, steel)
          const pivot = ctx.group(hall, true)
          pivot.position.set(...hub)
          const axis = new THREE.Vector3(side, -1, 0).normalize()
          for (let j = 0; j < 3; j++) {
            const end = new THREE.Vector3(side * 0.65, 0, 0).applyAxisAngle(axis, (2 * Math.PI * j) / 3)
            ctx.beam([0, 0, 0], end.toArray(), 0.028, chrome, pivot)
          }
          const dir = rear ? -1 : 1
          ctx.gates.push({ pivot, axis, x: dir * (x + 0.6 * side), z: hall.position.z, sign: dir * side })
        }
      }
      // Railed ends leave unobstructed approaches to the stairs.
      for (const y of [0.28, 1.027]) beam([side * 7.35, y, 0], [side * 8.4, y, 0], 0.027, steel)
      for (let i = 1; i < 7; i++)
        beam([side * (7.35 + i * 0.175), 0.05, 0], [side * (7.35 + i * 0.175), 1.02, 0], 0.016, steel)
    }
  }
}
