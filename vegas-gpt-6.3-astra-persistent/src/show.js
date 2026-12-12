// The score and the pumps share a 32-bar, 96 bpm transport.
export const beat = 0.625,
  bar = beat * 4,
  duration = bar * 32
export const sections = [
  [0, 'Aperture'],
  [4, 'Garlands'],
  [8, 'Crosswinds'],
  [12, 'Procession'],
  [16, 'Moon pool'],
  [20, 'Canon'],
  [24, 'Flight'],
  [28, 'Coda']
]
export const liftEvents = [
  // beat of apex, head (model metres), sweep delay, hold, group
  [1, 12, 0.14, 0.4, 0],
  [4, 19, 0.055, 0.65, 1],
  [8, 14, -0.19, 0.36, 2],
  [12, 21, 0.08, 0.65, 0],
  [24, 10, 0.19, 0.42, 1],
  [30, 12, -0.16, 0.38, 2],
  [36, 16, 0.11, 0.42, 0],
  [44, 17, -0.17, 0.55, 0],
  [48, 19, 0, 0.54, 1],
  [52, 14, 0.12, 0.45, 2],
  [56, 19, -0.12, 0.4, 1],
  [60, 23, 0.085, 0.77, 0],
  [79, 9, -0.15, 0.29, 1],
  [84, 15, 0.14, 0.52, 0],
  [90, 17, -0.11, 0.61, 0],
  [96, 19, 0.11, 0.58, 1],
  [100, 15, -0.13, 0.54, 2],
  [104, 20, 0.08, 0.76, 0],
  [108, 17, -0.08, 0.48, 0],
  [112, 21, 0, 0.61, 0],
  [116, 18, 0.08, 0.5, 1],
  [118, 18, -0.08, 0.5, 2],
  [121, 24, 0, 1.38, 0],
  [123, 26, 0.085, 0.69, 0]
]
const { sin, cos, sqrt, abs, exp, PI, max, min } = Math
const tau = 2 * PI
const ease = (x) => {
  x = min(1, max(0, x))
  return x * x * (3 - 2 * x)
}
export const nozzles = []
for (let i = 0; i < 2; i++)
  for (let j = 0; j < 73; j++) {
    const u = j / 36 - 1,
      side = i ? 1 : -1
    nozzles.push({ x: 28 * u, z: 7.1 + side * (7.8 - 5.2 * u * u), side, u, a: (j / 72) * tau, kind: 0, id: j })
  }
for (let c = -2; c <= 2; c++)
  for (let j = 0; j < 36; j++) {
    const a = (j * tau) / 36
    nozzles.push({
      x: c * 10.7 + cos(a) * 4.7,
      z: 7 + sin(a) * (4.4 - abs(c) * 0.46),
      side: c,
      u: c * 0.39 + 0.16 * cos(a),
      a,
      kind: 1,
      id: j
    })
  }
for (let i = -9; i <= 9; i++)
  nozzles.push({ x: i * 2.72, z: 6.7 + 0.79 * cos(i * PI), side: Math.sign(i), u: i / 9, a: i * PI, kind: 2, id: i })
for (let i = -20; i <= 20; i++)
  nozzles.push({
    x: i * 1.32,
    z: 7.25 + 1.82 * sin(0.61 * i),
    side: Math.sign(i),
    u: i / 20,
    a: i * PI,
    kind: 3,
    id: i
  })
export const count = nozzles.length
const gravity = 13.5
export const fps = 30
export const frames = fps * duration
export function bake() {
  // Each texel is launch velocity and flow. Its position on the time axis is the birth of a parcel of water.
  const data = new Float32Array(frames * count * 4)
  const wash = new Float32Array(frames)
  const banks = Array.from({ length: 8 }, () => new Float32Array(frames))
  for (let j = 0; j < count; j++) {
    const { u, side: s, kind: k, a, id } = nozzles[j]
    const x = abs(u),
      q = cos(a),
      r = sin(a)
    const bank = banks[min(7, max(0, Math.floor((nozzles[j].x + 29) / 7.25)))]
    const cues =
      k === 2
        ? liftEvents.flatMap(([at, height, delay, hold, g]) => {
            if ((g === 1 && id % 2 !== 0) || (g === 2 && id % 2 === 0)) return []
            let h = height * (1 - 0.59 * x ** 1.52) * (1 + 0.074 * cos(id * 0.5 * PI))
            const start = at * beat + delay * abs(id) - sqrt((2 * h) / gravity)
            return [start, start - duration, start + duration].map((t) => [t, h, hold])
          })
        : []
    for (let i = 0; i < frames; i++) {
      const t = i / fps,
        b = t / beat
      let h = 0,
        dx = 0,
        dz = 0,
        flow = 1
      const phase = b * PI * 0.25
      const wave = (v, p = 2) => Math.pow(0.5 + 0.5 * cos(v), p)
      const quiet = ease((b - 62) / 2) * ease((79 - b) / 2)
      const end = ease((b - 122) / 1.7) * ease((128 - b) / 2)
      if (k === 2) {
        for (const [launch, height, hold] of cues) {
          const age = t - launch
          if (age < -0.36 || age > hold + 1.18) continue
          const m = ease((age + 0.36) / 0.36) * ease((hold + 1.18 - age) / 0.77)
          h = max(h, height * m * m)
        }
        flow = 2.46
      } else {
        // Blend distinct phrases at bar lines. The flight time supplies the overlap between attacks.
        const phrase = (start, stop) => ease((b - start + 1.3) / 1.8) * ease((stop - b + 0.5) / 1.8)
        const w1 = phrase(0, 16) + phrase(128, 131),
          w2 = phrase(16, 32),
          w3 = phrase(32, 48),
          w4 = phrase(48, 64)
        const w5 = phrase(64, 80),
          w6 = phrase(80, 96),
          w7 = phrase(96, 112),
          w8 = phrase(112, 128) + phrase(-16, 0)
        if (k === 0) {
          const f = phase + 0.7 * s
          h =
            w1 * (0.55 + 8.3 * wave(phase - x * 6.35, 1.57)) +
            w2 * (4.23 * wave(f - u * 8, 4)) +
            w3 * (1.11 + 7.67 * wave(phase * 1.5 - u * 8 * s)) +
            w4 * (0.35 + 7.6 * wave(phase * 2 - x * 7)) +
            w5 * (0.14 + 1.1 * wave(f - u * 11, 5)) +
            w6 * (0.15 + 8.62 * wave(phase - x * 10, 3)) +
            w7 * (1.2 + 8.7 * wave(2 * phase - u * 10 * s)) +
            w8 * (3.6 + 5.8 * wave(phase - x * 5.4))
          dx =
            sin(phase - 0.6 + u * 3.2) * (0.78 * w1 + 1.7 * w2 + 1.42 * w3 + 0.95 * w5 + 1.3 * w6) +
            sin(phase * 1.5 + x * 5.1) * (w4 + w7) +
            u * 0.83 * w8
          dz = -s * (0.43 * w1 + 1.15 * w2 + 0.8 * w3 + 0.35 * w4 + 0.87 * w5 + 0.67 * w6 + 0.66 * w7 + 0.52 * w8)
          flow = 0.65 * (1 - 0.98 * w2 - 0.82 * w5)
          dx = dx * (1 - w1) + w1 * (u * 1.47 + 0.58 * sin(phase + 4 * x))
          dz = dz * (1 - w1) - w1 * 0.69 * s
        } else if (k === 1) {
          const v = phase - s * 0.85,
            spiral = cos(a + phase * 0.72),
            spiralZ = sin(a + phase * 0.72)
          h =
            w1 * (0.85 + 7.83 * wave(phase - abs(s) * 1.08 - a, 2)) +
            w2 * (4.6 + 3.82 * wave(phase - abs(s) * 1.33)) +
            w3 * (0.2 + 9.96 * wave(phase + s * 0.75, 1.6)) +
            w4 * (2.4 + 9.9 * wave(phase * 2 - s * 1.3 - a)) +
            w5 * (1.1 + 4.9 * wave(phase * 0.5 - a - s * 0.75, 3)) +
            w6 * (1.55 + 7.75 * wave(phase * 1.5 - s * 1.17 - a)) +
            w7 * (2.8 + 8 * wave(phase - s * 0.64 + a * 2)) +
            w8 * (5 + 6.1 * wave(phase + a + s))
          dx =
            q * (w1 * 0.57 + w2 * 1.2 * sin(v) + w4 * 0.83 + w7 * 1.15 * cos(v) + w8 * 0.67) +
            1.34 * sin(v) * w3 +
            w5 * 0.69 * spiral +
            w6 * spiral * 0.83
          dz =
            r * (w1 * 0.59 + w2 * 1.2 * sin(v) + w4 * 0.76 + w7 * 1.1 * cos(v) + w8 * 0.56) +
            0.56 * cos(v) * w3 +
            w5 * 0.8 * spiralZ +
            w6 * spiralZ * 0.81
          flow = 0.89 * (1 - 0.46 * w3 - 0.63 * w6)
          // Umbrellas invert into chalices, followed by pairs of counter-rotating fans.
          const fan = 1.26 * sin(phase * 0.5 + abs(s) * 0.87)
          dx = dx * (1 - w2) + w2 * q * fan
          dz = dz * (1 - w2) + w2 * r * fan
          if (w5 > 0.012) flow *= 1 - w5 * 0.92 * (1 - wave(phase * 0.5 - s * 0.94, 0.78))
        } else {
          h =
            w1 * (0.7 + 9 * wave(phase - x * 5, 3)) +
            w2 * (0.4 + 5.5 * wave(phase * 2 - u * 7, 4)) +
            w3 * (1.3 + 7.5 * wave(phase + u * 3.1)) +
            w4 * (2.1 + 10 * wave(phase * 2 + x * 4)) +
            w5 * (1.7 * wave(phase - u * 9, 5)) +
            w6 * (0.4 + 12 * wave(phase * 2 - u * 6, 3)) +
            w7 * (2.7 + 11 * wave(2 * phase + x * 4.8)) +
            w8 * (5.6 + 10.2 * wave(phase + x * 5.6))
          dx = -u * 1.27 * w2 + sin(phase) * w3 + 0.42 * cos(phase) * w4 + u * 0.53 * w8
          dz = cos(a) * 0.26
          flow = 1.1 * (1 - w2 - 0.84 * w3 - w5 - 0.82 * w6)
          if (w6 > 0) flow += w6 * wave(phase * 2 - u * 6, 3) * 1.21
        }
        h *= 1 - 0.99 * end
        const stop = ease((b - 59.5) / 1.48) * ease((65.1 - b) / 1.85)
        flow *= 1 - 0.992 * stop
        h *= 1 + 0.014 * sin((157 * PI * b) / 64 + j * 21.74) + 0.005 * cos(b * 17.63 + j)
        flow *= 1 - 0.11 * quiet
      }
      const p = (j * frames + i) * 4
      const vy = sqrt(2 * gravity * h)
      data[p] = dx * min(4.3, vy * 0.49)
      data[p + 1] = vy
      data[p + 2] = dz * min(4.3, vy * 0.49)
      // Restrict the landing footprint to the basin, including prevailing drift.
      const flight = (vy * 2) / gravity
      let travel = 1
      const nozzle = nozzles[j]
      for (let n = 0; n < 13; n++) {
        const xx = (nozzle.x + flight * (data[p] * travel + 0.13 * flight)) / 31.45
        const zz = (nozzle.z - 7 + flight * (data[p + 2] * travel + 0.044 * flight)) / 10.44
        if (xx * xx + zz * zz < 1) break
        travel *= 0.78
      }
      data[p] *= travel
      data[p + 2] *= travel
      data[p + 3] = max(0, flow) * ease(h / 0.58)
      wash[i] += (max(0, flow) * vy) / count
      bank[i] += vy * data[p + 3]
    }
  }
  for (const bank of banks) {
    // Smooth the manifold demand around the wrap to give the rotors inertia.
    let level = 0,
      peak = 0
    for (let i = -fps * 2; i < frames; i++) {
      level += (bank[(frames + i) % frames] - level) * 0.123
      if (i >= 0) {
        bank[i] = level
        peak = max(peak, level)
      }
    }
    for (let i = 0; i < frames; i++) bank[i] /= peak
  }
  return { data, wash, banks }
}
