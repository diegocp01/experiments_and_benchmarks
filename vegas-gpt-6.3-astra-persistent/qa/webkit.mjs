import { launch } from './browser.mjs'
import { mkdirSync } from 'node:fs'
import { strict as assert } from 'node:assert'
mkdirSync('out', { recursive: true })
const browser = await launch(true)
try {
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 }, hasTouch: true })
  const errors = []
  page.on('pageerror', (e) => {
    console.error(String(e))
    errors.push(String(e))
  })
  page.on('console', (m) => {
    if (m.type() === 'error') {
      console.error(m.text().slice(0, 500))
      errors.push(m.text().slice(0, 320))
    }
  })
  await page.goto('http://127.0.0.1:4173/')
  await page.waitForFunction(() => window.show, null, { timeout: 25000 })
  await page.waitForTimeout(1070)
  await page.screenshot({ path: 'out/webkit-home.png' })
  console.log('WebKit', browser.version(), await page.evaluate(() => window.show.stats()))
  await page.locator('button').tap()
  await page.waitForFunction(() => window.show.sound.status().level > 0.4, null, { timeout: 30000 })
  console.log(await page.evaluate(() => window.show.sound.status()))
  await page.keyboard.press('m')
  await page.keyboard.press('2')
  await page.waitForTimeout(1200)
  await page.screenshot({ path: 'out/webkit-lobby.png' })
  assert((await page.evaluate(() => window.show.info())).d < 12)
  const button = await page.locator('button').boundingBox()
  await page.mouse.move(button.x + button.width / 2, button.y + button.height / 2)
  await page.mouse.down()
  await page.waitForFunction(() => document.querySelector('button').dataset.hold === 'tour')
  await page.mouse.up()
  await page.waitForFunction(() => window.show.info().touring && window.show.sound.status().level > 0.35)
  await page.keyboard.press('7')
  await page.waitForFunction(() => window.show.info().section > 0.99)
  await page.keyboard.press('m')
  await page.waitForFunction(() => window.show.sound.status().level < 0.01)
  console.log('WebKit tour, section controls and mute passed')
  assert.deepEqual(errors, [])
} finally {
  await browser.close()
}
