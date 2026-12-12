import { PI, box, orb, cyl, arc, glow, local, rand, range } from './world.js'
import { column, casino, conservatory, kitchen, lobby } from './interiors.js'
import { cupola } from './tower.js'
import { cypress, tree, lantern } from './garden.js'
const ivory = 0xeed8b4,
  trim = 0x9b6d43,
  light = 0xffd892,
  gold = 0xfbb151,
  bronze = 0x614437,
  roof = 0xad5836,
  glass = 0x214151,
  dark = 0x342e37
function windowBay(x, z, h, w, lit) {
  const r = w * 0.363
  box(x, h * 0.5 + 0.31, z, w * 0.766, h * 0.88, 0.11, bronze)
  box(x, h * 0.5 + 0.251, z + 0.066, w * 0.69, h * 0.76, 0.064, lit ? 0xffcc7a : glass, lit ? 0.71 : -4)
  for (let i of [-1, 0, 1]) box(x + i * w * 0.216, h * 0.47 + 0.41, z + 0.121, 0.036, h * 0.75, 0.058, trim, -1)
  for (let y of [0.677, h * 0.61]) box(x, y, z + 0.116, w * 0.72, 0.061, 0.071, trim, -1)
  arc(x, h * 0.8 + 0.3, z + 0.141, r, h * 0.173, 0, PI, 12, 0.066, ivory, 0.43)
  for (let i of [-1, 1]) {
    box(x + i * r, h * 0.4 + 0.24, z + 0.121, 0.107, h * 0.8, 0.141, ivory, -8)
    box(x + i * r, h * 0.8 + 0.3, z + 0.139, 0.194, 0.121, 0.218, gold, 0.31)
  }
  if (lit) glow(x, h * 0.61, z + 0.19, 2.66, gold, 0.16)
}
function villa(x, z, w, d, h, angle = 0, dome = false) {
  local(x, 0, z, angle, () => {
    box(0, h / 2 + 0.28, 0, w, h, d, ivory, -7)
    for (let a = 0; a < 4; a++) {
      const front = a % 2 ? w : d,
        wide = a % 2 ? d : w
      local(0, 0, 0, (a * PI) / 2, () => {
        let n = Math.max(1, Math.round(wide / 1.613))
        for (let j = 0; j < n; j++)
          windowBay(wide * ((j + 0.5) / n - 0.5), front * 0.5, h - 0.21, wide / n, rand() < 0.68)
      })
    }
    for (let [t, extra, height, c, k] of [
      [0.28, 0.27, 0.142, trim, -8],
      [0.43, 0.41, 0.097, ivory, 0.61],
      [0.55, 0.26, 0.123, bronze, -1]
    ]) {
      box(0, h + t, 0, w + extra, height, d + extra, c, k)
    }
    for (let i = 0; i < 11; i++)
      box(0, h + 0.646 + i * 0.083, 0, w + 0.24 - i * 0.282, 0.094, d + 0.24 - i * 0.28, roof, -3)
    box(0, h + 1.549, 0, w - 2.67, 0.103, d - 2.66, trim, -1)
    if (dome) cupola(0, h + 1.579, 0, Math.min(w, d) * 0.24)
  })
}
function cut(start, end, z, top, sections = 1) {
  const width = end - start,
    x = (start + end) / 2
  box(x, 0.447, z - 3.04, width, 0.195, 6.154, trim, -7)
  box(x, 0.532, z + 0.041, width, 0.049, 0.118, ivory, 0.46)
  box(x, top, z, width, 0.257, 0.351, dark, -1)
  for (let s of [-1, 1]) {
    box(x, top + s * 0.128, z + 0.166, width, 0.064, 0.092, ivory, 0.41)
    box(x, top + 0.044 * s, z + 0.182, width, 0.036, 0.029, s === 1 ? 0x6f8589 : 0xc4752b, -1)
  }
  for (let j = 0; j <= sections; j++) {
    const u = start + (width * j) / sections
    if (j === 0 || j === sections) {
      box(u, (top + 0.55) / 2, z - 0.198, 0.187, top - 0.58, 0.466, dark, -1)
      for (let k of [-1, 1])
        box(u + k * 0.061, (top + 0.56) / 2, z + 0.05, 0.045, top - 0.51, 0.064, k === 1 ? brass : trim, -1)
    } else column(u, z - 0.126, 0.554, top - 0.697, 0.115)
    box(u, top - 0.218, z - 0.039, 0.428, 0.206, 0.472, trim, -8)
  }
  for (let j = 0; j < width * 3; j++) box(start + j * 0.332, top + 0.215, z, 0.118, 0.127, 0.24, ivory, -8)
  box(x, top + 0.315, z, width + 0.146, 0.109, 0.433, ivory, 0.34)
  box(x, top + 0.374, z - 0.083, width + 0.129, 0.067, 0.297, trim, -1)
}
const brass = 0xd49346
export function podium() {
  // Service cores support all three hotel wings.
  box(0, 2.65, -16.396, 71.2, 4.57, 9.21, 0x896445, -7)
  box(0, 2.681, -25.911, 8.34, 4.62, 10.91, ivory, -7)
  for (let s of [-1, 1]) {
    box(s * 28.36, 2.414, -11.14, 14.66, 4.079, 3.28, trim, -7)
    if (s > 0) box(28.319, 4.726, -10.339, 14.66, 0.602, 6.212, ivory, -7)
    else {
      // The outer edge of this deck surrounds the lift shaft. Carry it
      // behind the guides and leave a continuous opening above the cabin.
      const rear = -13.445,
        returnZ = -7.991,
        front = -7.233
      function slab(left, right, back, face) {
        box((left + right) / 2, 4.726, (back + face) / 2, right - left, 0.602, face - back, ivory, -7)
      }
      slab(-35.649, -20.989, rear, returnZ)
      slab(-35.649, -24.072, returnZ, front)
      slab(-22.271, -20.989, returnZ, front)
    }
    box(s * 17.71, 4.967, -16.34, 35.59, 0.236, 9.37, dark)
    box(s * 28.09, 4.824, -11.683, 15.08, 0.33, 6.707, dark)
  }
  for (let [x1, x2, z] of [
    [-35.74, -24.116, -3.068],
    [-22.31, 6.398, -6.272],
    [20.991, 35.327, -6.262]
  ]) {
    const w = x2 - x1,
      d = -z < 4 ? 5.135 : 6.412
    box((x1 + x2) * 0.5, 4.784, z - d / 2, w, 0.371, d, ivory, -7)
    box((x1 + x2) * 0.5, 4.998, z - d / 2, w, 0.097, d, dark)
  }
  box(-35.612, 2.644, -6.518, 0.25, 4.366, 6.58, ivory, -7)
  box(-24.071, 2.644, -5.63, 0.201, 4.371, 5.064, ivory, -7)
  box(-22.184, 2.579, -9.629, 0.231, 4.38, 3.026, walnut, -6)
  box(-4.866, 2.599, -10.549, 0.23, 4.2, 2.36, trim, -6)
  box(6.285, 2.612, -10.256, 0.214, 4.28, 3.22, trim, -6)
  box(-7.951, 2.569, -11.566, 6.549, 4.18, 0.345, bronze, -6)
  for (let x = -10.285; x < -5; x += 0.57) box(x, 2.678, -11.368, 0.074, 3.98, 0.122, brass, -1)
  cut(-35.681, -24.021, -3.046, 4.653, 3)
  cut(-22.262, -10.976, -6.102, 4.658, 2)
  cut(-10.985, -4.736, -6.104, 4.658)
  cut(-4.736, 6.228, -6.104, 4.658)
  cut(6.234, 20.973, -6.104, 4.658, 3)
  box(-7.91, 0.472, -8.911, 6.21, 0.187, 5.497, ivory, -7)
  for (let i = -2; i <= 2; i++) {
    const x = i * 2.02 + 0.658
    box(x, 5.169, -6.565, 2.074, 0.378, 0.89, ivory, -8)
    box(x, 5.394, -6.566, 2.076, 0.073, 1.05, light, 0.51)
    if (i % 2 === 0) {
      cyl(x, 5.581, -6.611, 0.189, 0.33, ivory, -8, 'pot')
      orb(x, 5.929, -6.611, 0.57, 0.539, 0.584, 0x396230, -2)
    }
  }
  for (let i = -21; i <= 4; i += 2.49) {
    cypress(i, 5.056, -7.593, range(1.38, 2.389))
    box(i, 5.137, -7.591, 0.77, 0.158, 0.691, ivory, -7)
  }
  // Entrance steps descending to the lake.
  for (let i = 0; i < 3; i++) box(0.47, 0.505 - 0.058 * i, -5.927 + i * 0.161, 7.336, 0.069, 0.194, ivory, -8)
  for (let i = 0; i < 4; i++) {
    let x = -34.672 + i * 2.952
    cypress(x, 5.068, -4.38, 1.456)
    box(x, 5.146, -4.41, 0.886, 0.217, 0.712, trim, -7)
  }
  for (let i = 0; i < 6; i++) box(-22.251 + i * 0.25, 0.55, -6.557, 0.119, 0.023, 0.269, ivory, 0.47)
  kitchen()
  casino()
  lobby()
  conservatory()
  // Low lakeside wings with belvederes, arcades and terraces
  villa(27.613, -7.124, 13.341, 7.122, 4.17, 0)
  villa(32.683, -3.637, 4.59, 4.023, 5.115, -0.14, true)
  villa(23.153, -4.917, 4.206, 3.234, 3.972, 0, true)
  villa(-37.691, -5.353, 3.77, 6.391, 4.61, 0.071, true)
  for (let s of [-1, 1]) {
    for (let j = 0; j < 8; j++) {
      let x = s * (20.63 + 2.095 * j),
        z = -1.623
      if (s > 0 || j < 2) tree(x, 0.361, z, range(1.286, 2.251))
    }
    for (let j = 0; j < 12; j++) {
      const x = s * (7.459 + j * 2.382)
      local(x, 0, -21.043, PI, () => windowBay(0, 0, 4.1, 2.293, j % 3 !== 2))
      cypress(x, 0.365, -21.977, range(1.573, 2.819))
      lantern(x + 1.153, 0.36, -22.58, 1.739)
    }
    for (let i = 0; i < 5; i++) {
      local(s * 4.181, 0, -21.962 - i * 1.946, (s * PI) / 2, () => windowBay(0, 0, 3.988, 1.925, true))
    }
    box(s * 2.131, 4.943, -26.181, 4.271, 0.236, 10.562, dark)
  }
  for (let x = -3.3; x <= 3.63; x += 1.66) local(x, 0, -31.412, PI, () => windowBay(0, 0, 4.111, 1.556, true))
}
const walnut = 0x784333
