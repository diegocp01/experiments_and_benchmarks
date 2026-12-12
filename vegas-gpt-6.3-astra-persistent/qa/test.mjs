import { strict as assert } from 'node:assert'
import { bake, count, nozzles, liftEvents, duration, fps, frames, beat } from '../src/show.js'
import { cycle, laneSizes, vehicle, lightX, crossing, roadLength } from '../src/traffic.js'
import { poseAt, liftAt } from '../src/path.js'
import { cuts, tourAt } from '../src/tour.js'
import { FrameBudget } from '../src/quality.js'

const { data, wash, banks } = bake()
assert.equal(count, 386)
assert.equal(wash.length, frames)
assert.equal(data.length, frames * count * 4)
assert(data.every(Number.isFinite))
assert(wash.every((v) => v >= 0 && Number.isFinite(v)))
const index = (j, t) => (j * frames + (((Math.round(t * fps) % frames) + frames) % frames)) * 4
let high = 0,
  maxR = 0,
  leap = 0
for (let j = 0; j < count; j++) {
  let { x, z } = nozzles[j]
  for (let i = 0; i < frames; i++) {
    let p = (j * frames + i) * 4
    const v = data[p + 1],
      flight = v / 6.75
    const endX = x + flight * (data[p] + 0.126 * flight),
      endZ = z + flight * (data[p + 2] + 0.044 * flight)
    maxR = Math.max(maxR, (endX / 32.8) ** 2 + ((endZ - 7) / 11.96) ** 2)
    high = Math.max(high, (v * v) / 27)
    if (i === 0) leap = Math.max(leap, Math.abs(data[p + 1] - data[p + 1 + 4 * (frames - 1)]))
  }
}
assert(high >= 26 && high < 31)
assert(maxR < 1, 'Keep nominal landings inside the basin')
assert(leap < 4, 'Pressure must be continuous over the loop')
let worst = 0
for (let [b, h, delay, hold, group] of liftEvents) {
  const id = group === 2 ? 1 : 0
  const j = nozzles.findIndex((n) => n.kind === 2 && n.id === id)
  const intended = h * (1 - 0.59 * Math.abs(id / 9) ** 1.52) * (1 + 0.074 * Math.cos(id * 0.5 * Math.PI))
  const launch = b * beat + delay * id - Math.sqrt(intended / 6.75)
  const actual = data[index(j, launch) + 1]
  worst = Math.max(worst, Math.abs(actual / 13.5 - Math.sqrt(intended / 6.75)))
}
assert(worst < 0.025)
console.log({ duration, count, cues: liftEvents.length, high, maxR, leap, worstApexErrorSeconds: worst })

// The mechanical readouts are derived from the launch data, with smooth
// cyclic transitions including the first and last rendered frame.
for (const bank of banks) {
  assert.equal(bank.length, frames)
  assert(bank.every((x) => Number.isFinite(x) && x >= 0 && x <= 1))
  assert(Math.max(...bank) > 0.99)
  assert(Math.abs(bank[0] - bank.at(-1)) < 0.13)
}

let separation = Infinity,
  clearance = Infinity
for (let frame = 0; frame < cycle * 100; frame++) {
  const t = frame / 100
  const pedestrians = Array.from({ length: 6 }, (_, i) => crossing(t, i))
  for (const sign of [-1, 1])
    for (const [lane, n] of laneSizes.entries()) {
      const positions = Array.from({ length: n }, (_, i) => vehicle(sign, lane, i, t)[0]).sort((a, b) => a - b)
      for (let j = 0; j < n; j++) {
        const ahead = j === n - 1 ? positions[0] + roadLength : positions[j + 1]
        separation = Math.min(separation, ahead - positions[j])
        if (pedestrians.some((p) => Math.abs(p[2] - 24.48) < 3.1))
          clearance = Math.min(clearance, Math.abs(positions[j] - lightX))
      }
    }
}
assert(separation > 1.88 && clearance > 1.7)
assert.deepEqual(poseAt(0), poseAt(80))
let prev = poseAt(0).flat(),
  maxStep = 0
for (let i = 1; i <= 80 * 60; i++) {
  const pose = poseAt(i / 60).flat()
  assert(pose.every(Number.isFinite))
  maxStep = Math.max(maxStep, ...pose.map((v, j) => Math.abs(v - prev[j])))
  prev = pose
}
assert(maxStep < 0.21)
console.log({ pumpBanks: banks.length, separation, clearance, maxCameraStep: maxStep })

assert.equal(cuts.at(-1) * beat, duration)
assert.deepEqual(tourAt(0), tourAt(duration))
assert.equal(liftAt(0), liftAt(duration))
let maxLiftStep = 0
for (let i = 0; i < duration * 60; i++) {
  const t = i / 60
  maxLiftStep = Math.max(maxLiftStep, Math.abs(liftAt(t + 1 / 60) - liftAt(t)))
  for (const aspect of [16 / 9, 1, 390 / 844]) {
    const pose = tourAt(t, aspect)
    assert(pose.flat().every(Number.isFinite))
    const [, , d, [, y], section] = pose
    assert(d > 3.2 && section >= 0 && section <= 1)
    if (t >= 30 && t < 40) assert(Math.abs(y - liftAt(t) - 0.618) < 1e-6)
    if (t > 58.5 && t < 65) assert.equal(section, 1)
    if (t < 55 || t >= 65) assert.equal(section, 0)
  }
}
assert(maxLiftStep < 0.049)
console.log({ tourShots: cuts.length - 1, maxLiftStep })

const budget = new FrameBudget(0)
let now = 0
const drive = (n, step) => {
  for (let i = 0; i < n; i++) {
    const dt = typeof step === 'function' ? step(i) : step
    budget.sample((now += dt * 1000), dt)
  }
}
drive(900, (i) => (i % 70 === 0 ? 0.24 : 1 / 60))
assert.equal(budget.tier, 0)
drive(600, 1 / 30)
assert.equal(budget.tier, 0)
drive(24, 0.249)
assert(budget.tier >= 2)
drive(1200, 1 / 60)
assert(budget.tier < 2)
console.log('Frame budget handles stalls, capped refresh, overload and recovery')
