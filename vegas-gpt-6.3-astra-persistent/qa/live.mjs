import { launch } from './browser.mjs'
import { strict as assert } from 'node:assert'
import { duration } from '../src/show.js'

const browser = await launch()
try {
  const page = await browser.newPage({ viewport: { width: 1920, height: 1080 } })
  const errors = []
  page.on('console', (msg) => {
    if (msg.type() === 'error') errors.push(msg.text().slice(0, 270))
  })
  page.on('pageerror', (error) => errors.push(String(error)))
  await page.goto('http://127.0.0.1:4173/')
  await page.waitForFunction(() => window.show)
  const tour = process.argv.includes('--tour')
  await page.keyboard.press(tour ? 't' : 'p')
  await page.waitForFunction(() => window.show.info().follow && window.show.sound.status().level > 0.4)
  const result = await page.evaluate(
    async ({ duration, tour }) => {
      const samples = [],
        spans = []
      const playhead = () => window.show.sound.time()
      let prior = performance.now(),
        priorAudio = playhead(),
        wentBack = false,
        first = prior
      const positions = []
      let lastPhrase = -1
      while (priorAudio < duration + 0.41 && performance.now() < first + 91000) {
        await new Promise(requestAnimationFrame)
        const now = performance.now(),
          audio = playhead()
        if (audio < priorAudio) wentBack = true
        samples.push(now - prior)
        const info = window.show.info(),
          phrase = Math.floor(audio / 10)
        if (phrase !== lastPhrase) {
          positions.push({ phrase, audio, azimuth: info.a, distance: info.d, scale: window.show.stats().scale })
          lastPhrase = phrase
        }
        if (!info.follow || !window.show.sound.status().enabled) throw Error('Show was interrupted')
        if (info.touring !== tour) throw Error('Wrong camera program')
        if (tour && audio > 59.1 && audio < 64.8 && info.section < 0.999) throw Error('Cutaway remained closed')
        if (audio >= duration - 0.034 && audio <= duration + 0.034) spans.push(info.a)
        priorAudio = audio
        prior = now
      }
      const sorted = samples.slice(12).sort((a, b) => a - b)
      return {
        seconds: priorAudio,
        wentBack,
        positions,
        spans,
        frames: samples.length,
        fps: (1000 * samples.length) / (performance.now() - first),
        p95Milliseconds: sorted[Math.floor(sorted.length * 0.95)],
        p99Milliseconds: sorted[Math.floor(sorted.length * 0.99)],
        longestFrame: sorted.at(-1),
        final: window.show.stats()
      }
    },
    { duration, tour }
  )
  console.log(JSON.stringify(result, null, 2))
  assert.deepEqual(errors, [])
  assert(!result.wentBack)
  assert(result.seconds > duration)
  assert.equal(result.positions.length, 9)
  assert(Math.abs(result.positions.at(-1).azimuth + 0.34) < 0.03)
  await page.keyboard.press('m')
  await page.waitForFunction(() => window.show.sound.status().level < 0.01)
} finally {
  await browser.close()
}
