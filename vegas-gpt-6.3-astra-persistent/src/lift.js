import { canvasTexture, panel, box, cyl, ball, glow, makeGroup, PI } from './world.js'

// Inlaid marquetry and a fan-shaped position indicator, painted directly
// onto the back wall. The needle is a separate moving brass part.
function veneer() {
  return canvasTexture(1024, 704, (ctx, w, h) => {
    const light = ctx.createLinearGradient(0, 0, 0, h)
    for (const [v, c] of [
      [0, '#7e4829'],
      [0.2, '#71321b'],
      [0.6, '#361611'],
      [1, '#21100e']
    ])
      light.addColorStop(v, c)
    ctx.fillStyle = light
    ctx.fillRect(0, 0, w, h)
    let seed = 17
    const rand = () => (seed = Math.imul(seed, 48271) >>> 0) / 4294967296
    for (let x = 0; x < w; x += 1) {
      const f = 0.6 * rand() + 0.4 * Math.sin(x / 8 + 4 * Math.sin(x / 28))
      ctx.strokeStyle = f < 0.3 ? 'rgba(16,3,0,.13)' : 'rgba(255,162,94,.08)'
      ctx.lineWidth = 1 + rand() * 1.6
      ctx.beginPath()
      ctx.moveTo(x + 2 * f, 0)
      ctx.bezierCurveTo(x + 16, 146, x - 21 + f, 341, x + f, h)
      ctx.stroke()
    }
    ctx.translate(w / 2, 226)
    for (const sign of [-1, 1]) {
      ctx.save()
      ctx.scale(sign, 1)
      for (const x of [106, 124, 386, 404]) {
        ctx.strokeStyle = '#b07b43'
        ctx.lineWidth = 3
        ctx.strokeRect(x, -171, 429 - x, 610)
      }
      ctx.fillStyle = '#4b2116'
      ctx.fillRect(155, -115, 202, 497)
      for (let i = 0; i < 15; i++) {
        ctx.strokeStyle = '#ad7537'
        ctx.lineWidth = 1
        ctx.beginPath()
        ctx.moveTo(164, 366 - i * 2)
        ctx.lineTo(165 + 12.66 * i, -105)
        ctx.stroke()
      }
      ctx.restore()
    }
    ctx.fillStyle = '#211311'
    ctx.strokeStyle = '#ffda85'
    ctx.lineWidth = 5
    ctx.beginPath()
    ctx.arc(0, 0, 141, Math.PI * 1.072, Math.PI * 1.928)
    ctx.closePath()
    ctx.fill()
    ctx.stroke()
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.fillStyle = '#ffe6a9'
    ctx.font = 'bold 33px Georgia'
    for (let j = 0; j < 7; j++) {
      ctx.save()
      ctx.rotate(-1.04 + j * (2.08 / 6))
      ctx.fillText(j === 0 ? 'L' : String(j + 1), 0, -109)
      ctx.fillRect(-2, -85, 4, 11)
      ctx.restore()
    }
    ctx.font = 'bold italic 95px Georgia'
    ctx.fillStyle = '#e7b466'
    ctx.fillText('B', -2, 165)
    for (let r of [63, 68]) {
      ctx.lineWidth = 1.61
      ctx.beginPath()
      ctx.arc(0, 160, r, 0, 2 * PI)
      ctx.stroke()
    }
  })
}

export function cabinDetail() {
  const bronze = 0xa76934,
    trim = 0xf7c16d,
    rim = 0x4e2718
  const w = 1.146,
    h = (w * 704) / 1024
  const centre = 0.5 + h * (0.5 - 226 / 704)
  panel(veneer(), 0, 0.5, -0.465, w, h, 1.2)
  for (const s of [-1, 1]) {
    box(0.607 * s, 0.524, 0.463, 0.062, 0.911, 0.048, bronze, -1)
    box(0.599 * s, 0.53, 0.492, 0.016, 0.908, 0.009, trim, 0.472)
    box(0.532 * s, 0.51, -0.435, 0.046, 0.84, 0.049, bronze, -1)
    cyl(0.464 * s, 0.564, -0.41, 0.018, 0.369, 0xffd99f, 2.6)
    for (let dy of [-0.203, 0.203]) cyl(0.464 * s, 0.564 + dy, -0.41, 0.029, 0.042, trim, -1)
    glow(0.464 * s, 0.564, -0.382, 0.384, 0xffb872, 0.538, 1.66)
    for (let i = 0; i < 2; i++) {
      cyl(0.337 * s, 0.916, -0.164 + i * 0.473, 0.062, 0.025, bronze, -1)
      cyl(0.337 * s, 0.901, -0.164 + i * 0.473, 0.048, 0.013, 0xffefd5, 2)
    }
    for (let k = 0; k < 5; k++) {
      const x = 0.106 * (k + 0.5) * s
      box(x, 0.071, 0, 0.103, 0.012, 0.962, k % 2 ? 0x68402a : 0x784431, -6)
    }
    for (const y of [0.105, 0.863]) {
      if (s > 0) box(0, y, -0.413, 1.112, 0.021, 0.057, bronze, -1)
      box(0, y + s * 0.017, -0.41, 1.116, 0.006, 0.064, trim, 1.14)
    }
    box(0.555 * s, 0.092, 0, 0.024, 0.034, 1.014, trim, 0.68)
    box(0.155 * s, 1.021, 0.559, 0.281, 0.023, 0.013, trim, 1.02)
    for (const y of [0.262, 0.361]) box(0.612 * s, y, 0.485, 0.078, 0.018, 0.077, rim, -1)
  }
  box(0, 0.291, -0.386, 1.14, 0.017, 0.04, trim, -1)
  box(0.329, 0.401, -0.397, 0.104, 0.214, 0.032, bronze, -1)
  box(0.329, 0.401, -0.376, 0.083, 0.191, 0.027, 0x25170d, 0.018)
  for (let i = 0; i < 8; i++) {
    const x = 0.311 + (i % 2) * 0.035
    const y = 0.337 + Math.floor(i / 2) * 0.042
    cyl(x, y, -0.351, 0.011, 0.013, trim, i === 6 ? 2.41 : 0.41, 'pipe', [PI / 2, 0, 0])
  }
  box(0, 0.01, 0.546, 1.294, 0.057, 0.025, rim, -1)
  box(0, 0.061, 0.543, 1.257, 0.009, 0.012, trim, 0.947)
  box(0, 0.977, 0.557, 1.283, 0.024, 0.021, 0xffe2a4, 1.41)
  box(0, 1.062, 0.556, 1.301, 0.013, 0.016, trim, 0.73)
  cyl(0, 0.317, 0.489, 0.013, 1.188, trim, -1, 'cyl', [0, 0, PI / 2])
  const pointer = makeGroup(() => {
    box(0, 0.051, 0, 0.006, 0.106, 0.011, 0xffac54, 1.9)
    ball(0, 0.007, 0, 0.012, trim, 1.02)
  })
  pointer.position.set(0, centre, -0.443)
  return (height) => {
    const floor = height <= 5.12 ? (height - 0.54) / (5.12 - 0.54) : 1 + (height - 5.12) / 1.762
    pointer.rotation.z = 1.04 - floor * (2.08 / 6)
  }
}
