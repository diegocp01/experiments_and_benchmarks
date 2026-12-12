import { launch } from './browser.mjs'
import { scales } from '../src/quality.js'
import { strict as assert } from 'node:assert'
const b = await launch()
try {
  const page = await b.newPage({ viewport: { width: 1512, height: 982 }, deviceScaleFactor: 2 })
  const errors = []
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text().slice(0, 260))
  })
  page.on('pageerror', (e) => errors.push(String(e)))
  await page.goto('http://127.0.0.1:4173/?qa')
  await page.waitForFunction(() => window.show)
  console.log(
    await page.evaluate(async (scales) => {
      const samples = []
      for (const scale of scales) {
        window.show.resize(scale)
        const diffs = []
        let prev = performance.now()
        for (let j = 0; j < 112; j++) {
          await new Promise(requestAnimationFrame)
          window.show.frame(2 + j * 0.017)
          let now = performance.now()
          if (j >= 12) diffs.push(now - prev)
          prev = now
        }
        diffs.sort((a, b) => a - b)
        samples.push({
          ...window.show.stats(),
          meanFPS: (1000 * diffs.length) / diffs.reduce((a, b) => a + b),
          p95: diffs[94],
          median: diffs[49]
        })
      }
      return samples
    }, scales)
  )
  assert.deepEqual(errors, [])
} finally {
  await b.close()
}
