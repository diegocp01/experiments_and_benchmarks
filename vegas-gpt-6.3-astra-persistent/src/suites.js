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
  glow,
  local,
  label,
  range,
  pick,
  color,
  mod,
  animate,
  makeGroup,
  smooth,
  scene,
  panel
} from './world.js'
import { person } from './people.js'
import { liftAt } from './path.js'
import { cabinDetail } from './lift.js'
import { pool } from './garden.js'
import { landscape } from './paintings.js'
import { bloom } from './botanical.js'
const brass = 0xb08248,
  ivory = 0xfbeaca,
  walnut = 0x623823,
  slate = 0x252431,
  iron = 0x494452,
  gold = 0xffbe61
function bed(x, y, z, w, spread) {
  box(x, y + 0.062, z, w - 0.01, 0.11, 1.04, walnut, -6)
  box(x, y + 0.152, z, w + 0.015, 0.086, 1.04, 0xfff4e9, -6)
  box(x, y + 0.202, z + 0.104, w + 0.042, 0.039, 0.82, ivory, -6)
  box(x, y + 0.232, z + 0.322, w + 0.052, 0.032, 0.254, spread, -6)
  for (let s of [-1, 1]) {
    box(x, y + 0.252, z + 0.322 + 0.099 * s, w + 0.05, 0.009, 0.012, brass, 0.67)
    orb(x + s * w * 0.226, y + 0.296, z - 0.258, w * 0.229, 0.092, 0.126, spread, -6)
  }
  for (let side of [-1, 1]) {
    orb(x + side * w * 0.238, y + 0.253, z - 0.354, w * 0.479, 0.116, 0.33, 0xfff9ed, -6)
    box(x + side * w * 0.51, y + 0.179, z + 0.322, 0.03, 0.105, 0.259, spread, -6)
  }
  box(x, y + 0.312, z - 0.54, w + 0.1, 0.448, 0.073, spread, -6)
  for (let j = -2; j < 3; j++) box(x + j * w * 0.183, y + 0.392, z - 0.494, w * 0.164, 0.219, 0.034, spread, 0.82)
}
function suite(x, y, z, index) {
  const wall = pick([0xa59788, 0xb6aba1, 0x855e4d, 0xbfa184])
  const spread = pick([0x424756, 0xa87053, 0x47586d, 0x7f3947, 0x437474])
  const active = index % 4 !== 1
  const w = 2.5
  local(x, y, z, 0, () => {
    box(0, 0.032, -1.17, w, 0.068, 2.34, spread, -6)
    box(0, 0.076, -0.99, 1.9, 0.017, 1.7, wall, -6)
    box(0, 0.83, -2.27, w, 1.67, 0.12, wall, active ? -6 : 0)
    box(-1.248, 0.87, -1.117, 0.11, 1.704, 2.34, wall, -7)
    for (let s of [-1, 1]) {
      box(s * 1.06, 0.87, -2.165, 0.18, 1.4, 0.06, walnut, -6)
      box(s * 1.07, 0.87, -2.125, 0.045, 1.4, 0.018, gold, 0.75)
      box(s * 1.03, 0.19, -1.67, 0.271, 0.29, 0.46, walnut, -6)
      cyl(s * 1.03, 0.45, -1.67, 0.026, 0.258, brass, -1)
      cyl(s * 1.03, 0.595, -1.67, 0.136, 0.184, 0xffda89, active ? 1.9 : 0.035, 'taper')
      if (active) {
        glow(s * 1.03, 0.612, -1.58, 1.649, 0xffa443, 0.46)
        glow(s * 1.03, 0.659, -1.884, 1.398, 0xffbc68, 0.36, 1.51)
      }
      cyl(s * 1.03, 0.519, -1.67, 0.138, 0.013, brass, -1)
      cyl(s * 1.03, 0.683, -1.67, 0.096, 0.017, brass, -1)
      box(s * 1.04, 0.363, -1.52, 0.128, 0.043, 0.081, iron, -1)
      for (let row = 0; row < 2; row++) {
        box(s * 1.03, 0.131 + 0.118 * row, -1.438, 0.249, 0.113, 0.024, spread, -6)
        box(s * 1.03, 0.145 + 0.118 * row, -1.413, 0.087, 0.023, 0.012, gold, -1)
      }
      for (let i = 0; i < 3; i++)
        cyl(s * (1.165 - i * 0.048), 0.886, -0.128 + i * 0.031, 0.042, 1.568, wall, -6, 'pipe')
    }
    box(0, 1.184, -2.179, 1.137, 0.538, 0.081, walnut, -6)
    box(0, 1.184, -2.127, 1.05, 0.469, 0.013, 0xffdfaa, -6)
    panel(landscape(index), 0, 1.184, -2.104, 0.942, 0.381, active ? 1.31 : 0.34)
    box(0, 1.439, -2.038, 0.581, 0.031, 0.11, brass, -1)
    box(0, 1.417, -2.027, 0.523, 0.016, 0.077, ivory, active ? 1.44 : 0)
    for (let v of [-1, 1])
      for (let i = 0; i < 3; i++) {
        const sx = v * (1.081 - i * 0.046)
        box(sx, 0.823, -0.056, 0.063, 1.461, 0.056, spread, -6)
        box(sx, 0.804, -0.03, 0.064, 0.072, 0.052, brass, -1)
      }
    box(0, 1.581, -1.22, 2.38, 0.061, 1.95, wall, -6)
    box(0, 1.547, -0.29, 2.31, 0.026, 0.047, 0xffd884, active ? 1.7 : 0.036)
    if (index % 3 === 0) {
      for (let s of [-1, 1]) bed(s * 0.495, 0.061, -1.441, 0.788, spread)
    } else bed(-0.132, 0.061, -1.44, 1.324, spread)
    // Drinks trolley, armchair, linen, and suitcase
    box(0.846, 0.137, -0.689, 0.42, 0.107, 0.429, spread, -6)
    box(1.045, 0.232, -0.689, 0.071, 0.322, 0.44, spread, -6)
    for (let u of [-1, 1]) box(0.846, 0.205, -0.689 + u * 0.204, 0.429, 0.056, 0.056, walnut, -6)
    if (index % 3 === 2) {
      cyl(-0.702, 0.203, -0.513, 0.046, 0.221, brass, -1)
      cyl(-0.702, 0.332, -0.513, 0.197, 0.054, walnut, -6)
      cyl(-0.702, 0.391, -0.513, 0.048, 0.091, ivory, -6)
      cyl(-0.792, 0.413, -0.453, 0.032, 0.109, 0x365044, -1)
      cyl(-0.792, 0.492, -0.453, 0.012, 0.065, brass, -1)
      put('round', -0.621, 0.371, -0.474, 0.117, 0.014, 0.129, ivory, -6)
      ball(-0.617, 0.394, -0.478, 0.032, 0xd6443a, 0.62)
    } else {
      box(-0.805, 0.264, -0.444, 0.34, 0.384, 0.182, spread, -6)
      for (let s of [-1, 1]) box(-0.805 + s * 0.129, 0.27, -0.444, 0.018, 0.404, 0.191, brass, -1)
      box(-0.805, 0.495, -0.444, 0.164, 0.026, 0.048, slate)
    }
  })
  if (active) {
    if (index % 7 === 0) {
      // A celebration with silk ribbons and a bouquet in a brass vase.
      for (let j = 0; j < 5; j++) {
        let xx = x - 0.805 + 0.148 * sin(j * 1.29),
          zz = z - 0.504 + 0.149 * cos(j * 1.29)
        let h = y + 1.076 + 0.169 * sin(j * 3.5)
        line([x - 0.784, y + 0.452, z - 0.464], [xx, h, zz], 0.004, ivory, -6)
        put('sphere', xx, h, zz, 0.139, 0.189, 0.151, j % 2 ? 0xfc6846 : gold, -1)
      }
      cyl(x + 0.852, y + 0.279, z - 0.682, 0.097, 0.191, brass, -1, 'pot')
      for (let j = 0; j < 14; j++) {
        const xx = x + 0.852 + 0.108 * sin(j * 2.36),
          zz = z - 0.682 + 0.079 * cos(j * 2.36)
        line([x + 0.852, y + 0.31, z - 0.682], [xx, y + 0.48, zz], 0.004, 0x57804c, -2)
        bloom(xx, y + 0.481 + 0.046 * sin(j * 3.4), zz, 0.078, j % 3 ? 0xff4966 : ivory)
      }
    }
    pool(x, y + 0.092, z - 0.82, 1.79, gold, 0.24)
    if (index % 3 === 1 && index % 7 !== 0) person(x + 0.821, y + 0.088, z - 0.67, -PI / 2, 'sit')
    else person(x + range(-0.42, 0.29), y + 0.09, z - 0.225, range(-0.32, 0.47), pick(['phone', 'guest', 'wave']))
    if (index % 5 === 0) person(x + 0.61, y + 0.09, z - 0.412, -1.23, 'chat')
  }
}
function elevator() {
  const x = -23.17,
    z = -7.22,
    top = 17.46
  box(x, 9, z - 0.63, 1.77, 16.98, 0.072, 0x222734)
  for (let s of [-1, 1]) {
    box(x + s * 0.778, 9.09, z + 0.59, 0.152, 17.1, 0.22, iron, -1)
    box(x + s * 0.768, 9.09, z + 0.72, 0.057, 17.1, 0.064, gold, 1)
    for (let j = 0; j < 2; j++) cyl(x + s * (0.367 + 0.092 * j), 9.03, z - 0.582, 0.019, 17, steel, -1, 'pipe')
  }
  box(x, top + 0.13, z, 1.91, 0.394, 1.55, iron, -1)
  for (let j = 0; j <= 7; j++) {
    let y = 5.12 + j * 1.762
    box(x, y, z - 0.646, 1.5, 0.134, 0.098, brass, -1)
    box(x + 0.631, y + 0.558, z + 0.63, 0.068, 0.179, 0.112, 0x94edff, 2.28)
    if (j < 7) {
      box(x + 0.048, y + 0.073, z - 0.637, 1.532, 0.082, 0.114, iron, -1)
      box(x + 0.048, y + 0.074, z + 0.716, 1.539, 0.031, 0.026, 0xffbc5a, 1.23)
    }
  }
  let dial
  const car = makeGroup(() => {
    box(0, 0.012, 0, 1.31, 0.106, 1.101, brass, -1)
    box(0, 1.017, 0, 1.31, 0.117, 1.101, brass, -1)
    box(0, 0.951, 0, 1.19, 0.044, 0.971, 0xffdfad, 2.4)
    for (let s of [-1, 1]) {
      box(s * 0.612, 0.51, 0.476, 0.045, 1.021, 0.056, gold, 0.62)
      box(s * 0.59, 0.51, -0.456, 0.065, 1.071, 0.056, ivory, -1)
    }
    dial = cabinDetail()
    box(0, 0.51, -0.49, 1.26, 0.921, 0.04, 0x6c493a, -6)
    glow(0, 0.67, 0.37, 1.82, gold, 0.28)
  })
  animate.push((t) => {
    car.position.set(x, liftAt(t), z)
    dial(car.position.y)
  })
  for (let s of [-1, 1]) {
    const guest = person(x, 0.55, z, 0, 'guest', (t) => {
      const u = mod((87 * t) / 80, 29),
        enter = smooth(0, 3.8, u),
        exit = smooth(12.16, 14.91, u) - smooth(15.11, 17.94, u),
        leave = smooth(26, 29, u)
      const xx = x + s * 0.159 + (s > 0 ? 1.7 : 1.32) * (1 - enter + leave) - exit * 1.866
      const zz = z + 0.17 + 0.52 * (1 - enter + leave) - exit * 0.761
      const chat = smooth(4.41, 5.28, u) - smooth(7.42, 8.71, u)
      const angle =
        -1.88 * (1 - smooth(3.05, 4.04, u)) -
        s * chat * 0.47 -
        2.13 * (smooth(11.74, 12.5, u) - smooth(14.61, 15.35, u)) +
        0.97 * (smooth(14.61, 15.35, u) - smooth(17.44, 18.31, u)) +
        1.3 * smooth(25.52, 26.64, u) +
        (2 * PI - 3.18) * smooth(28.09, 29, u)
      const stride = (v, start, end) => {
        const f = Math.min(1, Math.max(0, (v - start) / (end - start)))
        return f * (1 - f) * 2.63
      }
      const speed = stride(u, 0, 3.8) + stride(u, 12.16, 14.91) + stride(u, 15.11, 17.94) + stride(u, 26, 29)
      return [xx, liftAt(t) + 0.081, zz, angle, speed]
    })
    guest.mode = s < 0 ? 12 : 13
    guest.style = s > 0
    guest.coat = s < 0 ? 0x28334a : 0xc21f34
    guest.hair = s < 0 ? 0x774124 : 0x3b211e
    guest.pants = s < 0 ? 0x181d2a : guest.coat
    guest.height = s < 0 ? 0.616 : 0.581
  }
}
const steel = 0x899598
export function suites() {
  for (let i = 0; i < 7; i++) {
    let y = 5.12 + i * 1.762
    box(-27.883, y, -9.488, 7.76, 0.104, 2.82, 0x514347, -1)
    box(-27.883, y, -8.084, 7.76, 0.082, 0.068, ivory, 0.38)
    for (let j = 0; j < 3; j++) suite(-30.38 + j * 2.5, y + 0.031, -8.29, 3 * i + j)
  }
  box(-24.101, 11.27, -9.957, 0.13, 12.38, 1.995, ivory, -8)
  box(-27.88, 17.49, -10.134, 7.71, 0.165, 4.14, slate, -1)
  box(-27.87, 17.55, -8.048, 7.81, 0.116, 0.264, ivory, 0.63)
  for (let side of [-1, 1]) {
    box(-27.88 + side * 3.862, 11.315, -8.212, 0.189, 12.4, 0.302, ivory, -8)
    for (let i = 0; i < 3; i++) {
      cyl(-27.88 + side * 3.862 + i * 0.047 - 0.051, 11.315, -8.016, 0.018, 12.4, i === 1 ? brass : steel, -1, 'pipe')
    }
  }
  // Bridge from the suite corridor to the lift.
  for (let j = 0; j < 7; j++) {
    const y = 5.12 + j * 1.762
    box(-24.692, y, -7.622, 1.59, 0.121, 1.19, 0x544644, -6)
    box(-24.692, y + 0.48, -7.037, 1.59, 0.031, 0.05, brass, -1)
    for (let k = 0; k < 7; k++) box(-25.382 + k * 0.219, y + 0.259, -7.037, 0.022, 0.456, 0.026, brass, -1)
  }
  elevator()
}
export function escalator() {
  const run = 4.39,
    rise = 2.23,
    x0 = -10.52,
    y0 = 0.577
  const n = 27
  for (let s of [-1, 1]) {
    const z = -7.61 + s * 0.466
    line([x0, y0 - 0.136, z], [x0 + run, y0 + rise - 0.136, z], 0.134, slate, -1, 'box', 0.676)
    for (let a of [-1, 1]) {
      let zz = z + a * 0.344
      for (let dy of [0.069, 0.264, 0.299]) {
        line(
          [x0, y0 + dy, zz],
          [x0 + run, y0 + rise + dy, zz],
          dy > 0.29 ? 0.027 : 0.013,
          dy > 0.29 ? slate : gold,
          dy > 0.29 ? -1 : 0.71
        )
      }
      for (let j = 0; j <= n; j += 3)
        box(x0 + (j * run) / n, y0 + 0.124 + (j * rise) / n, zz, 0.027, 0.321, 0.034, brass, -1)
    }
    const flight = new T.InstancedMesh(
      new T.BoxGeometry(run / n, 0.112, 0.65),
      new T.MeshBasicMaterial({ color: 0x72695d }),
      n
    )
    const mat = new T.Matrix4()
    animate.push((t) => {
      for (let j = 0; j < n; j++) {
        const u = (j + mod((s * t * (99 / 80) * n) / 9, 1)) / n
        flight.setMatrixAt(j, mat.makeTranslation(x0 + run * u, y0 + rise * u - 0.056, z))
      }
      flight.instanceMatrix.needsUpdate = true
    })
    // Add directly to the scene so the treads slide independently of the truss.
    scene.add(flight)
  }
  // Guests walk a continuous circuit. Both transfer paths turn through the
  // landing and their step-off times fall on the moving tread grid.
  for (let i = 0; i < 9; i++) {
    person(0, 0, 0, 0, 'guest', (t) => {
      const u = mod(t * (99 / 80) + (i * 11) / 3, 33)
      if (u < 9) return [x0 + (run * u) / 9, y0 + (rise * u) / 9, -7.144, PI / 2, 0]
      if (u >= 17 && u < 26) return [x0 + (run * (26 - u)) / 9, y0 + (rise * (26 - u)) / 9, -8.076, -PI / 2, 0]
      const high = u < 17,
        dir = high ? 1 : -1
      const p = high ? (u - 9) / 8 : (u - 26) / 7
      const reach = high ? 1.809 : 0.916,
        r = 0.466
      const length = reach * 2 + PI * r,
        q = p * length
      const a = Math.min(PI, Math.max(0, (q - reach) / r))
      const x = Math.min(q, length - q, reach) + r * sin(a)
      return [
        x0 + (high ? run : 0) + x * dir,
        y0 + (high ? rise : 0),
        -7.61 + dir * r * cos(a),
        (dir * PI) / 2 + a,
        (length * (99 / 80)) / (high ? 8 : 7)
      ]
    })
  }
  // A warm marble landing, an inlaid compass and the gallery wall clock
  box(-7.848, 0.565, -7.498, 6.154, 0.014, 2.769, 0xd1b898, -6)
  cyl(-7.82, 0.573, -6.513, 0.348, 0.014, brass, -1, 'round')
  cyl(-7.82, 0.584, -6.513, 0.292, 0.017, 0x382719, -6, 'round')
  for (let j = 0; j < 8; j++) box(-7.82, 0.595, -6.513, 0.022, 0.012, 0.534, gold, 0.67, (j * PI) / 8)
  for (let j = 0; j < 3; j++) {
    const x = -9.261 + 1.457 * j
    cyl(x, 3.667, -11.17, 0.468, 0.11, brass, -1, 'round', [PI / 2, 0, 0])
    cyl(x, 3.667, -11.108, 0.426, 0.023, ivory, 1.053, 'round', [PI / 2, 0, 0])
    for (let k = 0; k < 12; k++) {
      const a = (k * TAU) / 12
      box(x + 0.367 * sin(a), 3.667 + 0.367 * cos(a), -11.084, 0.018, 0.074, 0.011, slate, 0, [0, 0, -a])
    }
    line(
      [x, 3.667, -11.059],
      [x + 0.201 * sin(0.871 + j * 1.571), 3.667 + 0.201 * cos(0.871 + j * 1.571), -11.059],
      0.018,
      slate
    )
    line([x, 3.667, -11.041], [x - 0.229, 3.867, -11.041], 0.013, slate)
    const second = makeGroup(() => {
      box(0, 0.129, 0, 0.009, 0.381, 0.013, 0xac3627, 0.43)
      ball(0, 0, 0.008, 0.019, brass, -1)
    })
    second.position.set(x, 3.667, -11.013)
    animate.push((t) => {
      second.rotation.z = (-t * TAU) / 60
    })
    label(['LAS VEGAS', 'NEW YORK', 'PARIS'][j], x, 3.096, -11.051, 1.013, 0.192, '#ffe9ab', '#482719', 1.64)
  }
  box(-4.92, 2.71, -8.54, 2.88, 0.19, 4.149, walnut, -6)
  for (let j = 0; j < 12; j++) box(-6.136 + j * 0.224, 3.013, -6.476, 0.024, 0.451, 0.021, brass, -1)
  box(-4.92, 3.234, -6.476, 2.732, 0.041, 0.069, gold, 0.58)
  box(-7.882, 2.723, -9.757, 8.58, 0.172, 1.71, walnut, -6)
}
