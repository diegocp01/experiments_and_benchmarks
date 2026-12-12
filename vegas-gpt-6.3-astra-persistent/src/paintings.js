import { canvasTexture, TAU, sin, cos } from './world.js'

// Small Lake Como landscapes, painted on canvas for the suite headboards.
const skies = [
  ['#182449', '#cb7c57', '#6ca0ac', '#674c62', '#283044', '#13242e'],
  ['#1c395e', '#5694b7', '#307487', '#204458', '#103746', '#182b35'],
  ['#683562', '#e58d70', '#f19354', '#804f61', '#542d45', '#321c30'],
  ['#466787', '#edbe9a', '#79a8b5', '#696a72', '#394653', '#292f33']
]
const art = new Map()
export function landscape(i) {
  i %= skies.length
  if (art.has(i)) return art.get(i)
  const tex = canvasTexture(512, 210, (c, w, h) => {
    let seed = 1448919 + i * 3841
    const roll = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296
    const [sky, sunset, water, range, range2, stone] = skies[i]
    const grad = c.createLinearGradient(0, 0, 0, h)
    for (const [s, col] of [
      [0, sky],
      [0.502, sunset],
      [0.56, water],
      [1, range2]
    ])
      grad.addColorStop(s, col)
    c.fillStyle = grad
    c.fillRect(0, 0, w, h)
    const sun = i % 2 ? 129 : 352
    c.fillStyle = '#fff3bc'
    c.beginPath()
    c.arc(sun, 62 + i * 6, 22, 0, TAU)
    c.fill()
    for (let layer = 0; layer < 2; layer++) {
      c.fillStyle = layer ? range2 : range
      c.beginPath()
      c.moveTo(0, 118)
      let err = 0
      for (let x = 0; x <= w; x += 2) {
        err = err * 0.93 + (roll() - 0.5) * 4
        c.lineTo(
          x,
          71 + layer * 26 + sin(i + layer + x * 0.039) * 11 + sin(x * 0.081 + layer) * 6 + cos(x * 0.019 + i) * 17 + err
        )
      }
      c.lineTo(w, 118 + layer * 4)
      c.closePath()
      c.fill()
    }
    for (let k = 0; k < 1300; k++) {
      const x = roll() * w,
        y = 122 + roll() * 88
      c.fillStyle = Math.abs(x - sun) < roll() * (y - 77) * 0.48 ? '#ffe0a580' : '#bdd3e129'
      c.fillRect(x, y, 2 + roll() * 21, roll() * 1.55)
    }
    c.fillStyle = stone
    c.beginPath()
    c.moveTo(0, 122)
    c.quadraticCurveTo(197, 121, 242, 148)
    c.quadraticCurveTo(69, 149, 0, 201)
    c.closePath()
    c.fill()
    for (let j = 0; j < 21; j++) {
      const x = roll() * 195,
        y = 103 + roll() * 26,
        w = roll() * 14 + 8
      c.fillStyle = roll() > 0.3 ? '#e8b289' : '#bc8565'
      c.fillRect(x, y, w, 14)
      c.fillStyle = '#913e38'
      c.beginPath()
      c.moveTo(x - 2, y)
      c.lineTo(x + w * 0.5, y - 9)
      c.lineTo(x + w + 3, y)
      c.closePath()
      c.fill()
      c.fillStyle = '#6b4137'
      c.fillRect(x + 3, y + 3, 3, 6)
      c.fillRect(x + w - 6, y + 3, 3, 6)
    }
    for (let k = 0; k < 7; k++) {
      const x = k * 27 + 12
      c.fillStyle = stone
      c.beginPath()
      c.ellipse(x, 108, 6, 19 + roll() * 34, 0, 0, TAU)
      c.fill()
    }
    for (let j = 0; j <= i; j++) {
      const x = 272 + roll() * 224,
        y = 152 + roll() * 41,
        n = 17 + roll() * 27
      c.fillStyle = '#fff0d2'
      c.beginPath()
      c.moveTo(x, y)
      c.lineTo(x, y - n)
      c.lineTo(x + n * 0.42, y - 2)
      c.fill()
      c.fillStyle = stone
      c.fillRect(x - 7, y, n * 0.8, 3)
    }
    for (let k = 0; k < 13000; k++) {
      c.fillStyle = roll() > 0.5 ? '#28142c14' : '#ffebeb19'
      c.fillRect(roll() * w, roll() * h, roll() * 5, roll() * 3)
    }
  })
  art.set(i, tex)
  return tex
}
