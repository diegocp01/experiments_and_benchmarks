// One demand-controlled crossing on the Strip. The four leading cars in
// each lane follow a trapezoidal speed profile, with staggered braking
// and reaction times. The remaining vehicles pass during the green phase.
export const roadLength = 100,
  cycle = 40,
  lightX = -23,
  green = 13.6,
  amber = 37.5
export const laneSizes = [10, 8, 9]
export const walkStart = 0.61,
  walkEnd = 13.17
const wrap = (n, d) => n - d * Math.floor(n / d)
export function vehicle(sign, lane, index, t) {
  const phase = 0.164 * lane + (sign < 0 ? 0.264 : 0)
  const position = (path) => wrap(lightX + sign * (path - 1.88) + 50, roadLength) - 50
  if (index >= 4) {
    const setback = 51.8 + (index - 4) * (40 / (laneSizes[lane] - 5)) + 0.83 * Math.sin(sign * lane * 7 + index * 13)
    const path = (t * roadLength) / cycle - setback
    return [position(path), roadLength / cycle, 0, path]
  }
  const reaction = 0.532 * index + phase
  const elapsed = wrap(t - green - reaction, cycle)
  const span = cycle - green,
    ramp = 1.79 + 0.25 * lane
  const v = roadLength / (span - ramp)
  let distance = roadLength,
    speed = 0
  const remaining = span - elapsed
  if (elapsed < ramp) {
    speed = (v * elapsed) / ramp
    distance = 0.5 * speed * elapsed
  } else if (remaining >= ramp) {
    speed = v
    distance = speed * (elapsed - 0.5 * ramp)
  } else if (remaining > 0) {
    speed = (v * remaining) / ramp
    distance = roadLength - 0.5 * speed * remaining
  }
  const brake = remaining < ramp && elapsed < cycle - 0.28 ? 1 : 0
  return [position(distance - 2.13 * index - 0.021 * lane), speed, brake, distance]
}
export function crossing(t, i) {
  const half = wrap(t, cycle)
  const side = wrap(Math.floor(t / cycle) + i, 2) ? 1 : -1
  const z0 = 24.48,
    start = walkStart + i * 0.056,
    duration = walkEnd - walkStart - 0.41
  const f = Math.min(1, Math.max(0, (half - start) / duration))
  const x = lightX + (i - 2.5) * 0.225
  const z = z0 + side * (3.776 - f * 7.552)
  const y = 0.364 + 0.052 * Math.min(1, Math.max(0, (3.2 - Math.abs(z - z0)) * 4))
  if (f > 0 && f < 1) return [x, y, z, side < 0 ? 0 : Math.PI, 7.552 / duration]
  // During the green phase the pedestrians linger on the sidewalk.
  const wait = half < start ? half + cycle - start - duration : half - start - duration
  const u = wait / (cycle - duration)
  const turn = f === 0 ? 0 : Math.max(0, Math.min(1, (u - 0.58) * 5))
  return [x, y, z, (side < 0 ? 0 : Math.PI) + Math.PI * turn + 0.238 * Math.sin(u * 12 + i), 0]
}
