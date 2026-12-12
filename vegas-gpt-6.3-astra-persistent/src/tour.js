import { poseAt, liftAt } from './path.js'
import { duration, beat } from './show.js'

// The tour is edited on the score's beat grid. Each shot moves in 3D, so
// taking the camera back at any point leaves the visitor in that space.
export const cuts = [0, 8, 16, 24, 32, 40, 48, 64, 71, 76, 80, 88, 96, 104, 112, 128]
const clamp = (x) => Math.min(1, Math.max(0, x))
const ease = (x) => {
  const v = clamp(x)
  return v * v * (3 - 2 * v)
}
const mix = (a, b, v) => a + (b - a) * v

export function tourAt(time, aspect = 16 / 9) {
  const t = ((time % duration) + duration) % duration
  const b = t / beat
  const shot = cuts.findIndex((stop) => stop > b) - 1
  const u = (b - cuts[shot]) / (cuts[shot + 1] - cuts[shot])
  const s = mix(u, ease(u), 0.36)
  const m = (a, b) => mix(a, b, s)
  const lens = Math.max(1, 1.38 / aspect)
  const frame = (a, e, d, x, y, z, section = 0) => [a, e, d * Math.min(d < 26 ? 1.62 : 2.55, lens), [x, y, z], section]
  switch (shot) {
    case 0: {
      const [a, e, d, [x, y, z]] = poseAt(t, aspect)
      const k = u * u
      return [a - 0.108 * k, e - 0.042 * k, d * (1 - 0.153 * k), [x - 3.3 * k, y + 1.64 * k, z + 3.81 * k], 0]
    }
    case 1: // Arrival at the crossing during the pedestrian interval.
      return frame(m(-0.57, -0.216), m(0.726, 0.442), m(19.4, 12.4), -23.31, m(1.52, 1.24), m(24.37, 23.68))
    case 2: // Move underneath the blown-glass canopy.
      return frame(m(-0.159, 0.164), m(0.129, -0.082), m(11.62, 6.92), 0.613, m(2.41, 2.57), -8.71)
    case 3: // The two opposing escalators.
      return frame(m(-0.492, -0.111), m(0.179, 0.115), m(7.815, 6.55), m(-8.79, -7.58), m(1.857, 2.349), -7.684)
    case 4: // End at the blackjack table, with the reels still visible.
      return frame(
        m(-0.353, -0.176),
        mix(0.112, 0.549, s * s),
        11.693 * Math.pow(0.296, s),
        m(-17.112, -18.619),
        m(2.217, 1.109),
        m(-8.781, -7.51)
      )
    case 5: // Slide along the service pass.
      return frame(m(-0.21, 0.117), m(0.18, 0.152), m(6.58, 9.421), m(-29.957, -29.582), m(1.583, 2.036), -5.885)
    case 6: {
      // The lift accelerates just after the downbeat. Track the riders to
      // their floor and turn toward the corridor as they step off.
      const handoff = ease((u - 0.646) / 0.354)
      const rise = ease((u - 0.25) / 0.43)
      return [
        m(0.082, -0.194),
        m(0.061, 0.137),
        (3.653 + rise * 4.898) * Math.min(lens, 1.27),
        [-23.36 - (3.063 - 1.317 * ease(lens - 1)) * handoff, liftAt(t) + 0.618, -7.329 - 1.399 * handoff],
        0
      ]
    }
    case 7: // The quiet phrase in the garden.
      return frame(m(0.174, -0.18), m(0.169, 0.14), m(12.38, 7.849), 13.647, m(2.291, 1.876), -8.428)
    case 8: // Time the close view of the Sphere to its blink.
      return frame(m(-0.717, -0.412), m(0.367, 0.214), m(41.31, 34.61), -39.514, 8.17, -23.512)
    case 9:
      return frame(m(3.582, 3.342), m(0.49, 0.393), m(32, 26.87), -16.21, 1.421, -26.869)
    case 10:
      return frame(
        m(0.742, 0.408),
        m(0.293, 0.245),
        m(76.83, 79.946),
        m(32.65, 26.33),
        m(14.74, 13.63),
        m(20.11, 16.89)
      )
    case 11: // Open the lake to expose the manifolds.
      return frame(
        m(-0.316, -0.064),
        m(0.427, 0.759),
        m(67.842, 43.385),
        -5.47,
        m(2.97, -1.61),
        m(17.86, 21.15),
        ease((u - 0.115) * 2.04)
      )
    case 12:
      return frame(m(-0.469, -0.097), m(0.146, 0.089), m(14.35, 9.628), m(-8.168, -5.384), -3.056, 29.458, 1)
    case 13:
      return frame(m(-0.292, -0.085), m(0.099, 0.204), m(38.67, 64.11), m(1.04, 0), m(5.44, 8.847), 6.422)
    default:
      return [...poseAt(t, aspect), 0]
  }
}
