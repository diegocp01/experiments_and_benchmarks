import { strict as assert } from 'node:assert'
import { launch } from './browser.mjs'
import { poseAt } from '../src/path.js'
import { duration } from '../src/show.js'

const browser = await launch()
try {
  const page = await browser.newPage({ viewport: { width: 1920, height: 1080 } })
  await page.goto('http://127.0.0.1:4173/?qa')
  await page.waitForFunction(() => window.show)
  const frames = [duration - 2 / 60, duration - 1 / 60, 0, 1 / 60, duration].map((t) => [t, poseAt(t)])
  const result = await page.evaluate((frames) => {
    const gl = document.querySelector('canvas').getContext('webgl2')
    const pixels = frames.map(([t, pose]) => {
      window.show.pose(...pose)
      window.show.frame(t)
      const data = new Uint8Array(gl.drawingBufferWidth * gl.drawingBufferHeight * 4)
      gl.readPixels(0, 0, gl.drawingBufferWidth, gl.drawingBufferHeight, gl.RGBA, gl.UNSIGNED_BYTE, data)
      return data
    })
    function difference(i, j) {
      let sum = 0
      const a = pixels[i],
        b = pixels[j]
      for (let k = 0; k < a.length; k += 4) {
        sum += Math.abs(a[k] - b[k]) + Math.abs(a[k + 1] - b[k + 1]) + Math.abs(a[k + 2] - b[k + 2])
      }
      return sum / (a.length * 0.75)
    }
    return {
      before: difference(0, 1),
      across: difference(1, 2),
      after: difference(2, 3),
      sameCameraAfter80s: difference(2, 4)
    }
  }, frames)
  console.log(result)
  assert(result.after > 0)
  assert(result.across < 1.4 * Math.max(result.before, result.after))
} finally {
  await browser.close()
}
