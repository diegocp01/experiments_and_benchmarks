import { launch } from './browser.mjs'
import { mkdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
const output = process.env.OUT_DIR || 'out'
mkdirSync(output, { recursive: true })
const b = await launch()
try {
  const p = await b.newPage({
    viewport: { width: +process.env.W || 1440, height: +process.env.H || 900 },
    deviceScaleFactor: +process.env.DPR || 1
  })
  p.on('console', (m) => {
    if (!m.text().includes('GPU stall')) console.log(m.text().slice(0, 3000))
  })
  p.on('pageerror', (m) => console.error(m))
  let begin = Date.now()
  await p.goto('http://127.0.0.1:4173/?qa')
  await p.waitForFunction(() => window.show != null, null, { timeout: 30000 })
  console.log(Date.now() - begin, 'ms startup')
  for (const [name, t = 0, ...pose] of JSON.parse(process.argv[2] || '[["front"]]')) {
    const data = await p.evaluate(
      ({ pose, t }) => {
        if (pose.length) window.show.pose(...pose)
        else window.show.home(true)
        window.show.section(pose[4] || 0)
        window.show.frame(t)
        return document.querySelector('canvas').toDataURL('image/png').split(',')[1]
      },
      { t, pose }
    )
    writeFileSync(join(output, name + '.png'), Buffer.from(data, 'base64'))
  }
  console.log(await p.evaluate(() => window.show.stats()))
} finally {
  await b.close()
}
