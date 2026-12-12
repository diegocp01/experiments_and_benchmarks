// Continuous dolly, timed against the 8 musical phrases. All distances are in scene units.
const path = [
  [0, -0.34, 0.389, 149, 0, 6.5, 0],
  [5, -0.287, 0.374, 141, 0, 6.4, 0],
  [10, -0.19, 0.322, 107, 0, 7.4, 2.7],
  [15, -0.07, 0.23, 76, 0, 6.1, 6.47],
  [20, 0.115, 0.245, 72, 0, 6.34, 6.7],
  [25, 0.304, 0.437, 84, 0, 7.07, 6.25],
  [30, 0.373, 0.643, 98, 0, 6.861, 5.16],
  [35, 0.281, 0.81, 96, 0, 6.3, 4.16],
  [40, 0.041, 0.54, 69, 0, 4.737, 5.15],
  [45, -0.23, 0.146, 39, -0.38, 3.33, 6.548],
  [50, -0.452, 0.189, 63, 0, 5.73, 6.46],
  [55, -0.479, 0.237, 79, 0, 7.873, 5.52],
  [60, -0.328, 0.218, 84, 0, 10.55, 4.85],
  [65, -0.162, 0.224, 92, 0, 11.781, 3.366],
  [70, -0.151, 0.296, 109, 0, 11.789, 2.486],
  [75, -0.27, 0.342, 134, 0, 9.211, 0.59],
  [80, -0.34, 0.389, 149, 0, 6.5, 0]
]
export function poseAt(t, aspect = 16 / 9) {
  t = ((t % 80) + 80) % 80
  const i = Math.floor(t / 5),
    u = (t % 5) / 5,
    n = path.length - 1
  const p = [-1, 0, 1, 2].map((k) => path[(i + k + n) % n])
  const out = p[1].slice(1).map((b, j) => {
    const [a, _, c, d] = p.map((v) => v[j + 1])
    return b + 0.5 * u * (c - a + u * (2 * a - 5 * b + 4 * c - d + u * (3 * (b - c) + d - a)))
  })
  out[2] *= Math.max(1, 1.492 / aspect)
  return [...out.slice(0, 3), out.slice(3)]
}

// Use the same guide for the car, its passengers and the tracking camera.
export function liftAt(t) {
  const p = ((t * 87) / 80) % 29
  const ramp = (start) => {
    const u = Math.max(0, Math.min(1, (p - start) / 8))
    return u * u * (3 - 2 * u)
  }
  return 0.54 + 13.389 * (ramp(4) - ramp(18))
}
