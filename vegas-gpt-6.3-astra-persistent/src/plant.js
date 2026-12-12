import {
  T,
  uniforms,
  V,
  PI,
  TAU,
  sin,
  cos,
  box,
  put,
  ball,
  cyl,
  line,
  cable,
  glow,
  mesh,
  shader,
  noiseGLSL,
  label,
  range,
  mod,
  animate,
  makeGroup
} from './world.js'
import { pool } from './garden.js'
import { person, stroll } from './people.js'
import { nozzles, frames, fps, duration } from './show.js'
const steel = 0x7992a6,
  navy = 0x203c4d,
  alum = 0xa8bbc5,
  cyan = 0x71efff,
  blue = 0x2472a2,
  brass = 0xca8030,
  red = 0xb73d25,
  amber = 0xffad36,
  dark = 0x16212d
function pipe(pts, r, c) {
  cable(pts, r, c, -1, 'cyl')
  for (let j = 1; j < pts.length - 1; j++) ball(...pts[j], r, c, -1)
  for (let i = 1; i < pts.length; i++) {
    const a = V(...pts[i - 1]),
      b = V(...pts[i])
    const len = a.distanceTo(b)
    let n = Math.ceil(len / 2.24)
    if (len < 0.77) continue
    for (let j = 0; j <= n; j++) {
      let d = 0.054 / len,
        u = 0.1 + (0.8 * j) / n
      let p = a.clone().lerp(b, u - d),
        q = a.clone().lerp(b, u + d)
      line(p.toArray(), q.toArray(), r * 1.27, alum, -1, 'cyl')
    }
  }
}
function valve(x, y, z) {
  line([x, y, z - 0.31], [x, y, z + 0.09], 0.043, brass, -1)
  put('ring', x, y, z + 0.12, 0.46, 0.46, 0.46, red, 0.46)
  for (let a = 0; a < PI; a += PI / 3)
    line(
      [x - 0.21 * cos(a), y - 0.21 * sin(a), z + 0.123],
      [x + 0.21 * cos(a), y + 0.21 * sin(a), z + 0.123],
      0.012,
      red,
      0.48
    )
  ball(x, y, z + 0.14, 0.048, brass, -1)
}
export function machinery(banks) {
  // Cut-back basement, road deck, load-bearing steel piers and galleries.
  box(-5.5, -5.21, 24.72, 30.96, 0.21, 16.4, navy, -10)
  box(-5.5, -3.2, 16.69, 30.94, 4.13, 0.15, navy, -10)
  box(-5.5, -0.268, 23.91, 31, 0.21, 7.35, steel, -1)
  box(-5.5, -1.8, 18.48, 31, 0.22, 3.73, navy, -1)
  for (let x = -21; x <= 10; x += 3.875) {
    box(x, -2.7, 27.45, 0.31, 4.75, 0.22, steel, -1)
    for (let z of [27.3, 27.6]) box(x, -2.64, z, 0.49, 4.84, 0.079, alum, -1)
    box(x, -4.95, 27.45, 0.74, 0.31, 0.94, steel, -10)
    box(x, -0.537, 23.99, 0.32, 0.42, 7.38, steel, -1)
    if (x < 9.99) {
      for (let u of [-0.06, -0.88]) box(x + 1.94, u, 27.49, 3.89, 0.105, 0.19, steel, -1)
      for (let j = 0; j < 6; j++) {
        let v = x + j * 0.645
        line([v, j % 2 ? -0.07 : -0.89, 27.5], [v + 0.645, j % 2 ? -0.89 : -0.07, 27.5], 0.047, alum, -1, 'box')
      }
      box(x + 1.94, -1.04, 27.42, 2.56, 0.053, 0.153, cyan, 2.66)
      glow(x + 1.94, -1.09, 27.49, 4.68, cyan, 0.38, 0.52)
      pool(x + 1.94, -5.07, 28.6, 5.2, cyan, 0.21)
    }
  }
  for (let n = 0; n < 6; n++) {
    let z = 21.17 + n * 1.1
    box(-5.5, -0.476, z, 31, 0.185, 0.132, steel, -1)
    box(-5.5, -0.59, z, 31, 0.056, 0.21, alum, -1)
  }
  for (let j = 0; j < 4; j++) {
    let y = -3.83 + j * 0.47
    pipe(
      [
        [-20.94, y, 24.97],
        [9.94, y, 24.97]
      ],
      0.154,
      [steel, brass, blue, red][j]
    )
    pipe(
      [
        [-20.94, y, 17.47],
        [9.94, y, 17.47]
      ],
      0.13,
      steel
    )
  }
  for (let x = -19.07, i = 0; i < 8; i++, x += 3.875) {
    const motor = i % 2 ? blue : 0x177778
    box(x, -4.94, 29.49, 2.14, 0.27, 3.28, steel, -10)
    box(x, -4.75, 29.49, 1.68, 0.149, 2.99, dark, -1)
    pipe(
      [
        [x, -3.98, 29.4],
        [x, -2.11, 29.4],
        [x, -1.28, 28.54],
        [x, -1.28, 18.22],
        [x, -0.79, 17.73]
      ],
      0.22,
      motor
    )
    pipe(
      [
        [x - 0.61, -4.1, 29.6],
        [x - 1.17, -4.1, 29.6],
        [x - 1.17, -3.28, 29.6],
        [x - 1.17, -3.28, 24.92]
      ],
      0.156,
      brass
    )
    valve(x - 1.17, -3.61, 29.79)
    valve(x, -2.48, 29.73)
    line([x, -4.04, 28.38], [x, -4.04, 30.63], 0.607, motor, -1, 'round')
    for (let j = 0; j < 11; j++) {
      let z = 28.49 + j * 0.183
      line([x, -4.04, z], [x, -4.04, z + 0.076], 0.667, j % 5 ? motor : alum, -10, 'cyl')
    }
    cyl(x, -4.04, 30.68, 0.66, 0.23, steel, -1, 'round', [PI / 2, 0, 0])
    cyl(x, -4.04, 30.81, 0.527, 0.04, dark, 0, 'round', [PI / 2, 0, 0])
    const fan = makeGroup(() => {
      for (let j = 0; j < 8; j++) {
        const a = (j * PI) / 4
        box(0.285 * cos(a), 0.285 * sin(a), 0, 0.431, 0.128, 0.063, alum, -10, [0.36, 0, a + 0.21])
      }
      ball(0, 0, 0.027, 0.111, brass, -1)
    })
    fan.position.set(x, -4.04, 30.87)
    // Angular velocity and the instrument cluster follow the same valve
    // history that launches the water. Integrate once for frame-rate independence.
    const bank = banks[i],
      turns = new Float64Array(frames + 1)
    for (let j = 0; j < frames; j++) turns[j + 1] = turns[j] + (0.916 + bank[j] * 6.87) / fps
    const ratio = (TAU * Math.round(turns[frames] / TAU)) / turns[frames]
    for (let j = 0; j <= frames; j++) turns[j] *= ratio
    const needle = makeGroup(() => {
      line([0, 0, 0], [0, 0.122, 0], 0.011, red, 0.42)
      ball(0, 0, 0.005, 0.021, dark)
    })
    needle.position.set(x, -3.08, 29.918)
    animate.push((t) => {
      const f = mod(t, duration) * fps,
        j = Math.floor(f),
        a = f - j
      const level = bank[j] * (1 - a) + bank[(j + 1) % frames] * a
      uniforms.pump.value[i] = level
      needle.rotation.z = 1.83 - 3.71 * level
      fan.rotation.z = turns[j] * (1 - a) + turns[j + 1] * a + Math.floor(t / duration) * turns[frames]
    })
    for (let j = -3; j < 4; j++) {
      let yy = j * 0.135,
        len = Math.sqrt(0.269 - yy * yy)
      line([x - len, -4.04 + yy, 30.991], [x + len, -4.04 + yy, 30.991], 0.013, alum, -1)
    }
    // Analog gauge, control cubicle and pressure indicators
    box(x + 0.99, -3.29, 30, 0.74, 1.71, 0.51, 0x6d8892, -10)
    box(x + 0.99, -3.03, 30.268, 0.61, 0.53, 0.053, dark)
    for (let j = 0; j < 8; j++)
      box(x + 0.769 + j * 0.065, -3.068, 30.299, 0.039, range(0.289, 0.41), 0.011, 0x47ffa1, -13)
    for (let j = 0; j < 4; j++) ball(x + 0.81 + j * 0.12, -3.54, 30.286, 0.037, j === 2 ? 0xff5732 : 0x5dfed2, 2.3)
    for (let j = 0; j < 4; j++) box(x + 0.99, -3.79 - j * 0.054, 30.28, 0.5, 0.024, 0.03, dark)
    cyl(x, -3.08, 29.83, 0.196, 0.096, alum, -1, 'round', [PI / 2, 0, 0])
    cyl(x, -3.08, 29.89, 0.157, 0.033, 0xffefc8, 1, 'round', [PI / 2, 0, 0])
    for (let k = -6; k <= 6; k++) {
      const a = k * 0.317
      line(
        [x + 0.118 * sin(a), -3.08 + 0.118 * cos(a), 29.911],
        [x + 0.149 * sin(a), -3.08 + 0.149 * cos(a), 29.911],
        0.0054,
        k < 4 ? dark : red
      )
    }
    cyl(x, -3.27, 29.83, 0.024, 0.169, steel, -1)
    box(x, -2.065, 30.74, 1.039, 0.41, 0.092, navy, -1)
    label('P · 0' + (i + 1), x, -2.065, 30.8, 0.87, 0.294, '#b6f8ff', '#122032', 1.2, 'Arial')
    line([x, -1.04, 27.4], [x, -1.81, 30.71], 0.027, steel)
    line([x, -1.81, 30.71], [x, -1.878, 30.71], 0.027, steel)
    for (let j = 0; j < 2; j++) {
      box(x + 0.81 + j * 0.22, -4.85, 31.97, 0.12, 0.12, 1.05, amber, 0.5)
    }
  }
  for (let i = 0; i < 2; i++) box(-5.5, -5.079, 31.04 + i * 1.58, 31, 0.02, 0.046, amber, 0.57)
  for (let j = 0; j < 42; j++) {
    let x = -20.83 + 0.745 * j
    cyl(x, -4.779, 32.71, 0.024, 0.694, amber, -1, 'pipe')
    box(x, -5.032, 32.71, 0.13, 0.115, 0.164, steel)
  }
  for (let y of [-4.44, -4.75]) line([-21, y, 32.71], [10, y, 32.71], 0.03, amber, 0.53)
  for (let i = 0; i < 3; i++) {
    let x = -17.5 + 9.5 * i
    person(x, -5.096, 31.57, PI, 'worker')
  }
  stroll(
    [
      [-19, -5.09, 32.21],
      [-3, -5.09, 32.21],
      [8, -5.09, 32.21],
      [8.5, -5.09, 31.9],
      [-18.7, -5.09, 31.9]
    ],
    0.52,
    0.19,
    'worker'
  )
  // The submerged manifolds really run to each one of the 386 nozzles.
  for (let j = -10; j <= 10; j++) {
    let x = j * 2.72
    line([x, -1.22, 0.18], [x, -1.22, 15.5], 0.088, blue, -10)
    line([x, -1.22, 15.5], [Math.max(-19.07, Math.min(8.05, x)), -0.91, 17.69], 0.092, steel, -10)
  }
  for (let { x, z, kind } of nozzles) {
    let r = kind === 2 ? 0.102 : 0.037
    let X = Math.round(x / 2.72) * 2.72
    line([X, -1.22, z], [x, -0.67, z], r, steel, -10)
    cyl(x, -0.387, z, r, 0.57, brass, -10, 'pipe')
    cyl(x, -0.124, z, r * 1.48, 0.194, alum, -10, 'pipe')
  }
  // Translucent section at the waterline behind the bridge.
  const g = new T.PlaneGeometry(30.96, 1.67)
  const m = mesh(
    g,
    shader(
      `varying vec2 U;void main(){U=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
      `
   varying vec2 U;uniform float time;` +
        noiseGLSL +
        `
   void main(){
     float w=fbm(U*vec2(57.,3.)+vec2(time*.39,0.));
     gl_FragColor=vec4(vec3(.012,.27,.46)*(.3+.76*w)*(.47+.75*U.y),.55);
   }`,
      {},
      { transparent: true, depthWrite: false }
    )
  )
  m.position.set(-5.5, -0.85, 15.134)
  m.renderOrder = 1
  // Distribution gallery beneath the cut edge ties risers to the eight pump feeds.
  for (let i = 0; i < 2; i++)
    pipe(
      [
        [-20.94, -0.914 - i * 0.51, 17.712],
        [9.959, -0.914 - i * 0.51, 17.712]
      ],
      0.112,
      i ? brass : blue
    )
  for (let i = 0; i < 8; i++) {
    let x = -19.07 + 3.875 * i
    cyl(x, -1.298, 17.716, 0.098, 0.989, alum, -1)
    valve(x, -1.447, 17.983)
    line([x, -1.053, 18.122], [x, -1.053, 26.63], 0.018, cyan, -18)
  }
  box(-5.5, -1.847, 9.849, 30.99, 0.181, 16.116, navy, -10)
  for (let s of [-1, 1]) box(-5.5 + s * 15.423, -0.997, 8.39, 0.114, 1.537, 13.39, steel, -10)
  for (let j = -7; j <= 3; j++) {
    const x = j * 2.72
    for (let z = 4.4; z < 15.2; z += 1.13) {
      line([x, -1.22, z - 0.05], [x, -1.22, z + 0.05], 0.129, alum, -10, 'cyl')
    }
    line([x, -1.122, 5.1], [x, -1.122, 15.14], 0.017, cyan, -18)
  }
  for (let s of [-1, 1]) box(-5.5 + s * 15.46, -0.968, 21.216, 0.09, 1.62, 12.21, steel, -1)
  const reveal = makeGroup(() => {
    box(-5.5, -0.14, 15.129, 30.917, 0.027, 0.076, cyan, 1.17)
    for (let s of [-1, 1]) {
      box(-5.5 + s * 15.462, 0.315, 21.46, 0.098, 0.047, 12.65, amber, 1.28)
      box(-5.5 + s * 15.462, -0.134, 21.46, 0.125, 0.811, 12.65, navy, -10)
    }
    for (let j = 0; j < 8; j++) {
      const x = -19.07 + 3.875 * j
      for (let i = 0; i < 6; i++) cyl(x, -5, 18.77 + i * 1.42, 0.084, 0.189, cyan, 1.27)
    }
  })
  animate.push(() => {
    reveal.visible = uniforms.section.value > 0.999
  })
}
