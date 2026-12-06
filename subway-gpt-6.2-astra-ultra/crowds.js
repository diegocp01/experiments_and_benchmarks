import { humans } from './humans.js'
import { trainHead } from './trains.js'

const pi = Math.PI,
  surface = 0.16,
  hall = -5.1,
  platform = -10.3,
  lower = -15.95
const stepTime = 28 / 2.5
const length = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2])
const stepCenter = (t) => 0.2 + Math.round((t - 0.2) * 2.5) * 0.4
const mod = (t, n) => ((t % n) + n) % n
const smooth = (t) => (t <= 0 ? 0 : t >= 1 ? 1 : t * t * (3 - 2 * t))
const turn = (a, b, t) => a + (mod(b - a + pi, 2 * pi) - pi) * smooth(t)

// All trips have absolute waypoints on the service clock. A moving train
// supplies the reference frame at either end of a trip.
class Trip {
  constructor(t, point) {
    this.points = [{ t, point, angle: 0, distance: 0 }]
  }
  get last() {
    return this.points.at(-1)
  }
  get t() {
    return this.last.t
  }
  to(t, point, moving = true, angle) {
    const a = this.last
    if (t <= a.t) throw Error('Non-monotonic passenger schedule at ' + a.t + ' / ' + t)
    a.angle = angle ?? Math.atan2(point[0] - a.point[0], point[2] - a.point[2])
    a.walk = moving ? 1 : 0
    this.points.push({ point, t, angle: a.angle, distance: a.distance + (moving ? length(point, a.point) : 0) })
    return this
  }
  walk(points, speed = 1.49, until) {
    if (until != null) {
      let distance = 0,
        previous = this.last.point
      for (const p of points) {
        distance += length(p, previous)
        previous = p
      }
      speed = distance / (until - this.t)
    }
    for (const p of points) this.to(this.t + length(this.last.point, p) / speed, p)
    return this
  }
  wait(t, angle) {
    if (t > this.t) this.to(t, this.last.point, false, angle)
    return this
  }
  shift(dt) {
    for (const p of this.points) p.t += dt
    return this
  }
  onboard(line, until, angle) {
    this.last.train = line
    return this.wait(until, angle)
  }
}

const doorXs = [-14.5, -9, -3.5, 3.5, 9, 14.5]
const incoming = (x, j) => [x + (j === 2 ? 0.04 : (j - 0.5) * 0.93), platform, j === 2 ? 9.08 : 9.83]
const waiting = (x, j) => [x + (j % 2 === 0 ? -1 : 1) * 0.96, platform, 12.03]
function boardA(trip, x, j, t) {
  const spot = incoming(x, j)
  trip
    .wait(t, pi)
    .walk([[x, platform, 11.68], spot], 1.4)
    .onboard(0, 27.65, 0)
}
function leaveA(x, j, delay = 0) {
  const trip = new Trip(-1.9, incoming(x, j))
  trip.onboard(0, 6.93 + j * 1.06 + delay, 0)
  return trip.walk(
    [
      [x, platform, 11.25],
      [x, platform, 12.65]
    ],
    1.38
  )
}
function walkToStreet(trip, side, speed) {
  const landing = trip.t + stepTime
  trip
    .to(landing, [-16, hall, 15.78], false)
    .walk(
      [
        [-18.38, hall, 15.78],
        [-18.38, hall, 12.16],
        [side * 5.4, hall, 12.16],
        [side * 5.4, hall, 8.44],
        [side * 10, hall, 8.63]
      ],
      1.5,
      landing + (side === 1 ? 25.6 : 18.4)
    )
    .to(trip.t + stepTime, [side * 19, surface, 8.63], side === -1)
    .walk([[side * 25, surface, 8.63]], speed)
}

function downtown(add) {
  // Stagger both escalator queues in whole step intervals. On the
  // platform the first arrivals walk to the farthest doors.
  const destinations = [
    [5, 0],
    [5, 1],
    [4, 0],
    [3, 0],
    [3, 1],
    [0, 0],
    [0, 1],
    [1, 0],
    [1, 1],
    [2, 0]
  ]
  destinations.forEach(([k, j], i) => {
    const x = doorXs[k],
      side = i % 2 === 0 ? 1 : -1
    const speed = 1.38 + 0.086 * (i % 4)
    const wait = waiting(x, j)
    const upperEnd = stepCenter([-20.2, -17.4, -14.6, -9.8, -11.8, -7.8, -5.8, -3.8, -1.4, 3.0][i])
    const entry = upperEnd - stepTime
    const gateTime = side === 1 ? 23.6 : 18
    const trip = new Trip(entry - gateTime - stepTime - 4, [side * 25, surface, 6.97])
    trip
      .to(entry - gateTime - stepTime, [side * 19, surface, 6.97])
      .to(entry - gateTime, [side * 10, hall, 6.97], side === -1)
      .walk(
        [
          [side * 3, hall, 7.08],
          [side * 3, hall, 11.08],
          [-17.2, hall, 11.08],
          [-17.2, hall, 14.22],
          [-16, hall, 14.22]
        ],
        speed,
        entry
      )
      .to(upperEnd, [-7, platform, 14.22], false)
      .walk([[-5.88, platform, 14.22], [-5.88, platform, 12.91], [wait[0], platform, 12.91], wait], speed)
    boardA(trip, x, j, 11.2 + j * 2.15 + 0.22 * (k % 3))
    add(trip)

    const exit = leaveA(x, j, (k % 3) * 0.23)
    const board = stepCenter([30, 32, 28, 24, 26, 20, 22, 16.6, 18.2, 14.6][i])
    const lane = x < -7 ? 13.06 : 13.46
    exit.walk(
      [
        [x, platform, lane],
        [-4.98, platform, lane],
        [-4.98, platform, 15.78],
        [-7, platform, 15.78]
      ],
      1.35,
      board
    )
    walkToStreet(exit, side, speed)
    add(exit)
  })
}
function lowerExits(add) {
  for (const [z, speed, ride, side] of [
    [-8.5, 1.72, 45.4, 1],
    [-13.4, 1.5, 57.4, -1]
  ]) {
    const trip = new Trip(0.11, [21.13, lower, z])
    trip
      .onboard(2, 9.33, -pi / 2)
      .walk(
        [
          [18.11, lower, z],
          [18.11, lower, 16.1],
          [15.75, lower, 16.1]
        ],
        speed
      )
      .to(trip.t + 9.22, [6, platform, 16.1])
      .walk(
        [
          [3.91, platform, 14.79],
          [-4.98, platform, 14.79],
          [-4.98, platform, 15.78],
          [-7, platform, 15.78]
        ],
        speed,
        ride
      )
    walkToStreet(trip, side, speed)
    add(trip)
  }
}

function transfers(add) {
  // Visitors arriving on the perpendicular line and vice versa.
  const stops = [-3.6, 2.6, 7.5, 12.4]
  stops.forEach((z, i) => {
    const x = doorXs[i + 2],
      j = i % 2 ? 2 : 1
    const berth = [21.12, lower, z]
    const trip = leaveA(x, j)
    trip
      .walk(
        [
          [x, platform, 12.91],
          [4.71, platform, 12.91],
          [4.71, platform, 14.7],
          [6, platform, 14.7]
        ],
        i === 3 ? 1.73 : 1.54
      )
      .to(trip.t + 9.9 + i * 0.25, [15.75, lower, 14.7])
      .walk(
        [
          [17.12, lower, 14.7],
          [17.12, lower, z + 0.89],
          [18.92, lower, z + 0.89]
        ],
        1.51
      )
      .wait(46.24 - i * 0.51, pi / 2)
      .walk([[19.33, lower, z], berth], 1.5)
      .onboard(2, 59.55, -pi / 2)
    add(trip)
    const exit = new Trip(-29.83, berth)
    const slot = j === 1 ? waiting(x, 1) : [x - 1.68, platform, 12.06]
    const aisle = i === 0 ? 13.44 : 12.85
    exit
      .onboard(2, -20.87 + i * 0.15, -pi / 2)
      .walk(
        [
          [18.11, lower, z],
          [18.11, lower, 16.1],
          [15.75, lower, 16.1]
        ],
        1.62
      )
      .to(exit.t + 9.84, [6, platform, 16.1])
      .walk([[3.76, platform, 16.1], [3.76, platform, aisle], [slot[0], platform, aisle], slot], 1.57)
    boardA(exit, x, j, 15.18 + i * 0.12)
    add(exit)
  })
}
function uptown(add) {
  doorXs.forEach((x, i) => {
    const speed = 1.39 + i * 0.033,
      spot = [x, platform, -12.63]
    const t = -22 + i * 3.1 + (i === 5 ? 1 : 0)
    const trip = new Trip(t - 38, [-25, hall, -12.04])
    trip
      .walk(
        [
          [-3, hall, -12.04],
          [-3, hall, -14.86],
          [21, hall, -14.86],
          [21, hall, -16.54],
          [20, hall, -16.54]
        ],
        1.45,
        t
      )
      .to(t + 9.3, [11, platform, -16.54])
      .walk(
        [
          [10.23, platform, -16.54],
          [10.23, platform, -15.58],
          [x - 1, platform, -15.58],
          [x - 1, platform, -14.77]
        ],
        speed
      )
      .wait(12.07 + i * 0.42, 0)
      .walk([[x, platform, -14.35], spot], 1.44)
      .onboard(1, 27.72, pi)
    add(trip.shift(-14))
    const exit = new Trip(-1.91, spot)
    const lane = x > 11 ? -15.53 : -16.42
    exit
      .onboard(1, 7.33 + 0.31 * (i % 3) - (i === 5 ? 0.76 : 0), pi)
      .walk(
        [
          [x, platform, lane],
          [9.78, platform, lane],
          [9.78, platform, -17.46],
          [11, platform, -17.46]
        ],
        1.49
      )
      .to(exit.t + 10, [20, hall, -17.46])
      .walk(
        [
          [22.02, hall, -17.46],
          [22.02, hall, -15.52],
          [5.4, hall, -15.52],
          [5.4, hall, -11.71],
          [25, hall, -11.71]
        ],
        speed
      )
    add(exit.shift(-14))
  })
}

function street(add) {
  for (const d of [-1, 1]) {
    const phases = [0, 0.19, 1.38, 1.73, 2.96, 3.09, 4.44]
    phases.forEach((offset, i) => {
      const x = d * (i % 2 === 0 ? 0.52 : 1.45) + 0.14 * Math.sin(i * 12 + d)
      const speed = 1.5 + 0.021 * (i % 2)
      const toward = d * (i % 2 ? 1 : -1)
      const dest = d * (i % 2 ? -1 : 1)
      const z = (d === 1 ? -5.51 : 5.25) - toward * 0.34,
        endZ = (d === 1 ? 5.25 : -5.51) + dest * 0.34
      const trip = new Trip(0, [25 * toward, surface, z])
      const crossing = 3.12 + offset + (d > 0 ? 0.26 : 0)
      trip.walk(
        [
          [x, surface, z],
          [x, surface, -4.4 * d]
        ],
        speed
      )
      trip
        .shift(crossing - trip.t - (i < 2 ? 2.66 : 0))
        .wait(crossing, d > 0 ? 0 : pi)
        .to(crossing + 0.3, [x, 0.01, -3.97 * d])
        .walk(
          [
            [x + 0.07 * d, 0.01, 3.97 * d],
            [x, surface, 4.33 * d],
            [x, surface, endZ],
            [25 * dest, surface, endZ]
          ],
          speed
        )
      add(trip)
    })
    for (let i = 0; i < 5; i++) {
      const z = i % 2 ? -5.54 + d * 0.34 : 5.24 + d * 0.285
      const trip = new Trip([0.2, 5.32, 12.1, 20.06, 23.8][i] + 3 * d, [-25 * d, surface, z])
      trip.walk([[25 * d, surface, z]], 1.5 + 0.018 * (i % 2))
      add(trip)
    }
  }
}

export function buildCrowds(ctx) {
  const actors = []
  function add(trip) {
    const a = trip.points
    const duration = trip.t - a[0].t
    const period = duration > 60 ? 120 : duration > 30 ? 60 : 30
    for (let delay = 0; delay < period; delay += 30) actors.push({ a, delay, period })
  }
  downtown(add)
  transfers(add)
  uptown(add)
  street(add)
  lowerExits(add)
  function still(x, y, z, angle) {
    actors.push({ x, y, z, angle })
  }
  for (const [x, z, a] of [
    [-6.32, 7.18, 0],
    [-6.54, 8.95, pi],
    [-5.75, 9.02, 3.6],
    [6, 7.29, 0.63],
    [-11, -6.52, pi / 2],
    [-10.31, -6.5, 4.95],
    [1.82, -6.49, 2.6],
    [2.6, -6.55, 3.94],
    [4.28, -6.47, 2.9],
    [14.1, -6.42, 3.6],
    [-18.84, -6.5, pi],
    [16.2, -6.48, 2.76]
  ])
    still(x, surface, z, a)
  for (const [x, z, a] of [
    [0.52, 8.57, 0],
    [-0.52, -12.52, pi],
    [0.47, 10.02, pi],
    [-6, 4.11, pi],
    [-4.66, 4.23, pi],
    [-6.4, 5.02, 2.83],
    [7.53, 3.71, 3.32],
    [-13.66, -11.3, 0],
    [-0.72, -14, 0],
    [19.93, 9.04, 0],
    [20.11, 10.46, 3.4],
    [19.45, 11.01, 2.9],
    [18.05, 10.43, 2.83]
  ])
    still(x, hall, z, a)
  for (const [x, z, a] of [
    [2, 15.9, -2.04],
    [1.24, 15.52, 0.95],
    [-1.96, 15.43, 3.13],
    [19.65, 15.04, -2.8],
    [17.25, 14.81, 2.4],
    [17.96, 14.58, -1],
    [-20.65, 14.48, 2.51],
    [-21.4, 14.74, 2],
    [-17.4, -16.84, 0.77],
    [3.96, -17.44, -0.72],
    [4.8, -17.47, -1.28],
    [0.97, -17.07, 0.16]
  ])
    still(x, platform, z, a)
  for (const z of [-11.6, -10.88, -7.7, 0.8, 6.95]) still(16.06, lower, z, pi * 0.55 + 0.5 * Math.sin(z))

  const pose = humans(ctx, actors.length)
  const gates = ctx.gates
  ctx.updates.push((time) => {
    const shift = [trainHead(time, 0) - 17.83, trainHead(time, 1) + 17.83, trainHead(time, 2) - 15.33]
    for (const gate of gates) gate.pivot.quaternion.identity()
    for (let id = 0; id < actors.length; id++) {
      const actor = actors[id],
        a = actor.a
      if (!a) {
        pose(id, actor.x, actor.y, actor.z, actor.angle, 0, 0, time)
        continue
      }
      const t = a[0].t + mod(time - actor.delay - a[0].t, actor.period)
      if (t >= a.at(-1).t) {
        pose(id, 0, -1000, 0, 0, 0, 0, time)
        continue
      }
      let i = 0
      while (t >= a[i + 1].t) i++
      const p = a[i],
        q = a[i + 1],
        prev = a[Math.max(i - 1, 0)]
      const fraction = (t - p.t) / (q.t - p.t)
      let x = p.point[0] + fraction * (q.point[0] - p.point[0])
      const y = p.point[1] + fraction * (q.point[1] - p.point[1])
      let z = p.point[2] + fraction * (q.point[2] - p.point[2])
      if (p.train === 2) z += shift[2]
      else if (p.train != null) x += shift[p.train]
      if (y === hall) {
        for (const gate of gates) {
          if (Math.abs(gate.x - x) < 0.32 && Math.abs(gate.z - z) < 0.49) {
            const amount = smooth(0.5 + (z - gate.z) / 0.98)
            gate.pivot.quaternion.setFromAxisAngle(gate.axis, (gate.sign * amount * 2 * pi) / 3)
          }
        }
      }
      const stride = (p.distance + (q.distance - p.distance) * fraction) * 5.24 + id
      const a0 = Math.min(0.32, (q.t - p.t) * 0.5, (p.t - prev.t) * 0.5)
      const a1 = Math.min(0.32, (q.t - p.t) * 0.5, ((a[i + 2]?.t ?? q.t) - q.t) * 0.5)
      let heading = p.angle,
        walk = p.walk
      if (t - p.t < a0) {
        const blend = 0.5 + (0.5 * (t - p.t)) / a0
        heading = turn(prev.angle, p.angle, blend)
        walk = prev.walk + (p.walk - prev.walk) * smooth(blend)
      }
      if (q.t - t < a1) {
        const blend = 0.5 - (0.5 * (q.t - t)) / a1
        heading = turn(p.angle, q.angle, blend)
        walk = p.walk + (q.walk - p.walk) * smooth(blend)
      }
      pose(id, x, y, z, heading, stride, walk, time)
    }
  })
}
