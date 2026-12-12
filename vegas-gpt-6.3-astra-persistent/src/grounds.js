import {
  T,
  PI,
  TAU,
  sin,
  cos,
  box,
  put,
  ball,
  orb,
  cyl,
  line,
  cable,
  arc,
  glow,
  local,
  mesh,
  shader,
  noiseGLSL,
  label,
  rand,
  range,
  pick,
  canvasTexture,
  panel
} from './world.js'
import { pool, palm, tree, lantern, cypress } from './garden.js'
import { person, stroll } from './people.js'
import { cupola } from './tower.js'
import { column } from './interiors.js'
const ivory = 0xf5d5a1,
  bronze = 0x624834,
  brass = 0xc98236,
  gold = 0xffbe5c,
  blue = 0x173551,
  cream = 0xffe8ae,
  rose = 0x9d3545,
  green = 0x24452c
function hedge(x, y, z, w, d, h = 0.41, flowers = false) {
  box(x, y + 0.073, z, w + 0.109, 0.146, d + 0.124, 0x93745a, -7)
  box(x, y + 0.154 + h * 0.38, z, w, h * 0.75, d, green, -2)
  const count = Math.floor(w * d * 4.34)
  for (let j = 0; j < count; j++) {
    const dx = x + range(-w * 0.49, w * 0.49),
      dz = z + range(-d * 0.49, d * 0.49),
      t = range(0.674, 0.834) * h + y + 0.078
    put(
      'pebble',
      dx,
      t,
      dz,
      range(0.29, 0.71),
      range(0.253, 0.51),
      range(0.34, 0.78),
      pick([0x376b36, 0x395335, 0x3b622c, 0x466835]),
      -2
    )
    if (flowers && j % 2 === 0)
      put('pebble', dx, t + 0.221, dz, 0.174, 0.131, 0.164, pick([0xed6944, 0xd74361, 0xf78376, 0xffb953]), 0.62)
  }
}
function marquee() {
  local(-35.79, 0.369, 14.46, -0.447, () => {
    for (let [y, w, d, h, c] of [
      [0.165, 6.42, 3.51, 0.33, bronze],
      [0.462, 5.946, 2.98, 0.267, ivory],
      [0.682, 5.544, 2.81, 0.169, bronze],
      [1.272, 5.212, 2.526, 1.026, ivory],
      [1.864, 5.472, 2.697, 0.178, brass]
    ]) {
      box(0, y, 0, w, h, d, c, -8)
    }
    box(0, 4.035, 0, 4.85, 4.349, 1.52, ivory, -8)
    for (let s of [-1, 1]) {
      for (let v of [-1, 1]) {
        column(s * 2.11, v * 0.746, 1.924, 4.28, 0.269)
        cyl(s * 2.237, 6.211, v * 0.693, 0.329, 0.58, bronze, -1, 'pot')
        ball(s * 2.237, 6.573, v * 0.693, 0.297, cream, 2.483)
        glow(s * 2.237, 6.61, v * 0.733, 2.92, gold, 0.737)
      }
      box(s * 2.417, 4.131, 0, 0.211, 4.249, 1.47, trim, -8)
    }
    box(0, 6.134, 0, 5.596, 0.258, 2.18, bronze, -1)
    box(0, 6.304, 0, 5.803, 0.116, 2.334, gold, 0.671)
    const mono = canvasTexture(512, 512, (c, w, h) => {
      let grd = c.createRadialGradient(260, 254, 11, 256, 256, 266)
      grd.addColorStop(0, '#625128')
      grd.addColorStop(0.62, '#332413')
      grd.addColorStop(1, '#161424')
      c.fillStyle = grd
      c.fillRect(0, 0, w, h)
      for (let i = 0; i < 45; i++) {
        c.strokeStyle = i % 2 ? '#98662f' : '#d49f40'
        c.lineWidth = 1.51
        c.beginPath()
        c.ellipse(256, 256, 213, 173, (i * PI) / 45, 0, TAU)
        c.stroke()
      }
      c.textBaseline = 'middle'
      c.textAlign = 'center'
      c.font = 'italic 311px Georgia'
      c.fillStyle = '#ffe594'
      c.fillText('B', 246, 275)
    })
    for (let v of [0, PI])
      local(0, 0, 0, v, () => {
        box(0, 4.037, 0.819, 3.755, 3.913, 0.139, bronze)
        panel(mono, 0, 4.116, 0.907, 3.49, 3.49, 1.86)
        for (let s of [-1, 1]) {
          box(0, 4.111 + s * 1.793, 0.906, 3.687, 0.061, 0.067, gold, 1.51)
          box(s * 1.779, 4.11, 0.906, 0.048, 3.61, 0.067, gold, 1.34)
        }
        for (let i = 0; i < 3; i++)
          arc(
            0,
            6.569,
            1.048,
            2.891 - i * 0.13,
            1.42 - i * 0.126,
            0,
            PI,
            30,
            0.069,
            i === 1 ? gold : ivory,
            i === 1 ? 1.987 : 0.546
          )
        box(0, 6.795, 0.751, 5.609, 1.071, 0.71, bronze, -1)
        label('BELLAGIO', 0, 6.796, 1.121, 5.484, 0.924, '#ffe29c', '#382219', 2.27)
        glow(0, 6.814, 1.163, 7.073, gold, 0.34, 0.333)
      })
    cupola(0, 7.555, 0, 0.686)
  })
  pool(-35.78, 0.391, 14.46, 8.843, 0xfbb14b, 0.263, 5.11)
}
const trim = 0x937055
function cabana(x, z) {
  local(x, 0.354, z, PI, () => {
    box(0, 0.071, 0, 2.741, 0.151, 1.961, ivory, -7)
    box(0, 0.202, 0, 1.937, 0.141, 1.249, bronze)
    box(0, 0.318, 0, 1.797, 0.112, 1.165, ivory, -6)
    for (let i = -2; i <= 2; i++) orb(i * 0.286, 0.452, -0.447, 0.355, 0.289, 0.307, i % 2 ? 0x2993b4 : ivory, -6)
    for (let s of [-1, 1])
      for (let v of [-1, 1]) {
        cyl(s * 1.131, 0.826, v * 0.766, 0.04, 1.458, brass, -1)
        put('taper', s * 1.073, 0.816, v * 0.766, 0.273, 1.317, 0.277, ivory, -6)
      }
    for (let j = 0; j < 8; j++)
      box(0, 1.506 + j * 0.077, 0, 2.68 - j * 0.206, 0.086, 1.878 - j * 0.199, j % 2 ? ivory : 0x347b92, -6)
    glow(0, 1.327, 0.568, 2.134, gold, 0.346)
  })
}
function parasol(x, y, z, s = 1) {
  const col = pick([0xc94738, 0xe4ae37, 0xfdf3d5, 0x3d9197])
  cyl(x, y + 0.638 * s, z, 0.024 * s, 1.276 * s, bronze)
  cyl(x, y + 1.223 * s, z, 0.804 * s, 0.418 * s, col, -6, 'cone')
  cyl(x, y + 1.447 * s, z, 0.127 * s, 0.078 * s, ivory, -6, 'cone')
  for (let j = 0; j < 12; j++)
    line(
      [x, y + 1.428 * s, z],
      [x + cos((j * PI) / 6) * 0.785 * s, y + 1.028 * s, z + sin((j * PI) / 6) * 0.785 * s],
      0.011,
      ivory,
      -6
    )
}
function table(x, y, z, canopy = false) {
  cyl(x, y + 0.159, z, 0.034, 0.312, brass, -1)
  cyl(x, y + 0.318, z, 0.331, 0.052, ivory, -6)
  for (let s of [-1, 1]) {
    cyl(x + s * 0.477, y + 0.109, z, 0.04, 0.204, bronze)
    cyl(x + s * 0.477, y + 0.205, z, 0.113, 0.052, rose, -6)
    box(x + s * 0.588, y + 0.313, z, 0.048, 0.232, 0.206, rose, -6)
    cyl(x + s * 0.169, y + 0.389, z, 0.034, 0.073, 0xffdfb1, 0.413)
    if (rand() < 0.77) person(x + s * 0.482, y + 0.051, z, -s * PI * 0.5, 'sit')
  }
  ball(x, y + 0.421, z, 0.053, 0xffc478, 2.43)
  glow(x, y + 0.445, z, 1.38, gold, 0.492)
  if (canopy) parasol(x, y, z, 0.934)
}
function poolDeck(x, z, w, d) {
  box(x, 0.423, z, w + 0.331, 0.131, d + 0.319, ivory, -7)
  box(x, 0.49, z, w, 0.029, d, 0x1788a3, 0.75)
  const g = new T.PlaneGeometry(w - 0.248, d - 0.261)
  g.rotateX(-PI / 2)
  const m = mesh(
    g,
    shader(
      `varying vec2 p;void main(){p=position.xz;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
      `
    uniform float time;varying vec2 p;` +
        noiseGLSL +
        `
    void main(){
      vec2 q=p*6.4;
      float h=fbm(q+time*.66);
      float h2=fbm(q+h*5.-time*.23);
      float c=pow(max(0.,1.-3.*abs(.52-h2)),6.);
      gl_FragColor=vec4(vec3(.004,.344,.476)*(.6+h)+vec3(.22,.526,.56)*c,1.);
    }`
    )
  )
  m.position.set(x, 0.511, z)
  for (let s of [-1, 1]) {
    for (let i = 0; i < 7; i++) {
      let xx = x - w * 0.441 + i * w * 0.147
      glow(xx, 0.51, z + s * (d / 2 - 0.2), 2.351, 0x48e6fc, 0.428)
      if (s > 0) {
        box(xx, 0.455, z + d * 0.5 + 1.117, 0.577, 0.156, 1.294, bronze, -7)
        box(xx, 0.562, z + d * 0.5 + 1.117, 0.557, 0.085, 1.222, cream, -6)
        box(xx, 0.735, z + d * 0.5 + 1.56, 0.554, 0.142, 0.55, cream, -6, [-0.72, 0, 0])
        if (i % 2 === 0) parasol(xx + 0.68, 0.365, z + d * 0.5 + 1.451, 0.771)
      }
    }
  }
  for (let j = 0; j < 4; j++) cabana(x - w * 0.39 + j * w * 0.26, z - d * 0.5 - 1.719)
}
function poolGardens() {
  poolDeck(-17.16, -27.44, 17.714, 4.31)
  poolDeck(14.655, -27.44, 14.6, 4.31)
  for (let x of [-29.789, -27.41, -6.47, 5.51, 23.57, 26.562]) {
    hedge(x, 0.361, -27.74, 1.448, 7.92, 0.416, true)
    for (let j = 0; j < 3; j++) palm(x, 0.742, -30.855 + 3.111 * j, range(2.763, 4.176))
  }
  for (let x = -30.42; x < 27.4; x += 2.687) {
    if (Math.abs(x) < 4.47) continue
    cypress(x, 0.37, -32.046, range(1.356, 2.324))
    lantern(x + 1.047, 0.368, -31.926, 1.346)
  }
  for (let i = 0; i < 14; i++)
    stroll(
      [
        [5.247, 0.37, -23.47],
        [17.384, 0.37, -23.379],
        [26.447, 0.37, -23.398],
        [18.971, 0.37, -23.048],
        [6.1, 0.37, -23.133]
      ],
      0.437,
      i / 14
    )
  for (let i = 0; i < 11; i++)
    stroll(
      [
        [-31.133, 0.37, -23.384],
        [-14.774, 0.37, -23.348],
        [-6.741, 0.37, -23.087],
        [-14.53, 0.37, -23.022]
      ],
      0.365,
      i / 11
    )
}
function motorCourt() {
  // Porte cochère, circular arrival drive, fountain court and waiting taxis.
  box(37.66, 0.396, -24.133, 18.734, 0.072, 15.127, 0x70665a, -7)
  cyl(37.31, 0.457, -24.336, 6.877, 0.051, 0x333138, -5, 'round')
  cyl(37.31, 0.513, -24.336, 4.973, 0.061, ivory, -7, 'round')
  cyl(37.31, 0.594, -24.336, 4.511, 0.107, green, -2, 'round')
  cyl(37.31, 0.691, -24.336, 3.202, 0.124, ivory, -8, 'round')
  cyl(37.31, 0.781, -24.336, 2.966, 0.08, 0x126380, 0.69, 'round')
  for (let i = 0; i < 26; i++) {
    let a = (i * TAU) / 26
    const x = 37.31 + 3.849 * sin(a),
      z = -24.336 + 3.849 * cos(a)
    orb(x, 0.889, z, 0.768, 0.667, 0.831, 0x387331, -2)
    if (i % 2 === 0) lantern(x, 0.738, z, 1.104)
    let pts = []
    for (let j = 0; j <= 12; j++) {
      const r = 2.577 - j * 0.137
      pts.push([37.31 + r * sin(a), 0.846 + 1.35 * sin((PI * j) / 12), -24.336 + r * cos(a)])
    }
    cable(pts, 0.019, 0x83e0ff, 1.67)
  }
  cyl(37.31, 1.481, -24.336, 0.29, 1.251, ivory, -8)
  for (let i = 0; i < 3; i++) cyl(37.31, 1.464 + 0.491 * i, -24.336, 1.081 - 0.247 * i, 0.329, ivory, -8, 'pot')
  ball(37.31, 2.824, -24.336, 0.313, 0xffcf71, 1.647)
  glow(37.31, 2.113, -24.33, 5.16, 0x7adfff, 0.738)
  for (let x of [28.6, 45.886]) for (let j = 0; j < 6; j++) palm(x, 0.483, -30.758 + j * 2.506, range(3.38, 4.652))
  for (let j = 0; j < 6; j++) {
    let z = -25.54 + j * 1.39
    column(29.878, z, 0.442, 2.784, 0.149)
    glow(30.13, 2.888, z, 2.363, gold, 0.331)
  }
  box(28.267, 3.249, -22.366, 4.575, 0.271, 7.449, trim, -8)
  box(28.267, 3.432, -22.366, 4.768, 0.124, 7.585, gold, 0.639)
  for (let j = 0; j < 9; j++)
    box(28.267, 3.522 + j * 0.094, -22.366, 4.66 - j * 0.343, 0.096, 7.34 - j * 0.339, 0x8e4739, -3)
  for (let j = 0; j < 13; j++)
    person(range(29.5, 30.393), 0.454, range(-25.33, -19.891), 1.47, j % 4 ? 'guest' : 'bell')
  for (let j = 0; j < 6; j++) {
    const a = TAU * (0.637 + j * 0.052)
    local(37.31 + 5.82 * sin(a), 0.488, -24.336 + 5.82 * cos(a), a, () => {
      let c = pick([0xcb992d, 0xf6f1ed, 0x343844])
      box(0, 0.178, 0, 1.481, 0.3, 0.596, c, -1)
      box(0, 0.398, 0, 0.921, 0.216, 0.521, glass, -4)
      box(0, 0.517, 0, 0.859, 0.065, 0.521, c, -1)
      for (let s of [-1, 1]) {
        ball(0.731, 0.222, s * 0.21, 0.068, cream, 3.32)
        for (let b of [-1, 1]) cyl(0.459 * s, 0.121, 0.276 * b, 0.119, 0.084, dark, 0, 'pipe', [PI / 2, 0, 0])
      }
    })
  }
}
const glass = 0x627891,
  dark = 0x272431
export function grounds() {
  poolGardens()
  motorCourt()
  marquee()
  hedge(-33.897, 0.36, 19.03, 13.937, 1.681, 0.476, true)
  hedge(-37.674, 0.36, 4.057, 5.068, 9.479, 0.53, true)
  hedge(-38.457, 0.36, 12.469, 1.77, 7.56, 0.493)
  for (let i = 0; i < 6; i++) palm(-39.91 + i * 2.39, 0.92, 19.117, range(2.49, 3.871))
  for (let j = 0; j < 4; j++) {
    tree(-37.731, 0.872, 0.76 + j * 2.081, range(2.13, 3.88))
    lantern(-34.53, 0.37, 1.356 + j * 2.472, 1.846)
  }
  for (let j = 0; j < 6; j++) {
    let a = j * 0.492
    table(-33.693 + 1.35 * cos(a), 0.371, 10.77 + 1.336 * sin(a), j % 2 === 0)
  }
  for (let i = 0; i < 13; i++)
    stroll(
      [
        [-40.64, 0.374, -1.443],
        [-40.87, 0.374, 12.233],
        [-39.962, 0.374, 17.217],
        [-39.24, 0.374, 9.992],
        [-40.299, 0.374, 4.733]
      ],
      0.466,
      i / 13
    )
  hedge(-29.2, 0.359, 17.292, 4.987, 1.388, 0.391, true)
  for (let i = 0; i < 4; i++) cypress(-31.524 + 1.38 * i, 0.689, 17.34, range(1.641, 2.57))
  hedge(27.371, 0.361, 18.314, 8.911, 2.719, 0.449, true)
  for (let i = 0; i < 5; i++) palm(23.83 + i * 1.791, 0.848, 18.383, range(2.57, 4.29))
  for (let i = 0; i < 9; i++) table(23.436 + i * 0.927, 0.371, 20.547)
  for (let x of [35.4, 38.62, 42.081, 45.116]) palm(x, 0.361, 13.441, 3.286)
  for (let j = 0; j < 3; j++) {
    cypress(46.862, 0.36, 13.043 + j * 1.42, 2.67)
    cypress(46.862, 0.36, 28.031 + j * 1.28, 2.602)
  }
  hedge(-34.19, 0.37, 31.844, 23.958, 1.111, 0.511, true)
  for (let j = 0; j < 9; j++) {
    const x = -45.04 + j * 2.698
    palm(x, 0.761, 31.94, range(2.276, 3.74))
    lantern(x + 1.147, 0.369, 30.879, 1.389)
    table(x, 0.371, 29.427, j % 3 !== 0)
  }
  for (let i = 0; i < 13; i++)
    stroll(
      [
        [-45.531, 0.372, 28.634],
        [-32.379, 0.372, 28.569],
        [-22.876, 0.372, 28.56],
        [-31.74, 0.372, 28.053]
      ],
      0.423,
      i / 13
    )
  for (let j = 0; j < 7; j++) {
    let x = -19.534 + j * 2.317
    table(x, 5.063, -9.638, true)
    lantern(x - 0.896, 5.064, -8.187, 1.346)
    hedge(x, 5.058, -11.206, 2.14, 0.789, 0.32, true)
  }
  for (let x of [-35.5, 35.5])
    for (let i = 0; i < 5; i++)
      local(x, 0, -12.736 - i * 1.71, x < 0 ? -PI / 2 : PI / 2, () => {
        box(0, 2.232, 0.126, 1.116, 2.79, 0.123, bronze)
        box(0, 2.232, 0.197, 1.026, 2.657, 0.06, light, 0.74)
        for (let s of [-1, 0, 1]) box(s * 0.302, 2.232, 0.249, 0.064, 2.697, 0.067, bronze)
        arc(0, 3.59, 0.211, 0.614, 0.591, 0, PI, 12, 0.059, ivory, -8)
      })
  for (let x of [41, 42, 18, 30.2]) {
    let z = x === 41 ? 4 : x === 42 ? -7 : 30.58,
      h = x === 41 ? 7.47 : x === 42 ? 10.346 : x === 18 ? 5.446 : 6.21
    for (let i = -2; i <= 2; i++) {
      box(x + i * 1.432, h, z, 0.934, 0.451, 0.949, 0x4e5052, -1)
      cyl(x + i * 1.432, h + 0.259, z, 0.337, 0.086, dark)
    }
  }
}
const light = 0xffca86
