import { launch } from './browser.mjs'
import { mkdirSync, writeFileSync } from 'node:fs'
mkdirSync('out', { recursive: true })
const b = await launch()
try {
  const p = await b.newPage()
  p.on('console', (m) => console.log(m.text().slice(0, 320)))
  p.on('pageerror', console.error)
  await p.goto('http://127.0.0.1:4173/?qa')
  await p.waitForFunction(() => window.show)
  await p.click('button')
  const before = Date.now()
  const stats = await p.evaluate(async () => {
    const s = await window.show.sound.prepare()
    const l = s.getChannelData(0),
      r = s.getChannelData(1),
      count = l.length
    const bytes = new Uint8Array(44 + 4 * count),
      dv = new DataView(bytes.buffer)
    const str = (p, s) => [...s].forEach((c, i) => dv.setUint8(p + i, c.charCodeAt(0)))
    const w = (p, v) => dv.setUint32(p, v, true),
      h = (p, v) => dv.setUint16(p, v, true)
    str(0, 'RIFF')
    w(4, bytes.length - 8)
    str(8, 'WAVEfmt ')
    w(16, 16)
    h(20, 1)
    h(22, 2)
    w(24, s.sampleRate)
    w(28, s.sampleRate * 4)
    h(32, 4)
    h(34, 16)
    str(36, 'data')
    w(40, count * 4)
    let peak = 0,
      squares = 0,
      maxd = 0,
      cross = 0,
      rms = []
    for (let i = 0; i < count; i++) {
      const a = l[i],
        b = r[i]
      if (!Number.isFinite(a * b)) throw Error('Non-finite sample')
      h(i * 4 + 44, Math.round(32767 * a))
      h(i * 4 + 46, Math.round(32767 * b))
      peak = Math.max(peak, Math.abs(a), Math.abs(b))
      maxd = Math.max(maxd, Math.abs(a - l[(count + i - 1) % count]))
      squares += a * a + b * b
      cross += a * b
      if ((i + 1) % (s.sampleRate * 5) === 0) {
        rms.push(+(10 * Math.log10(squares / (s.sampleRate * 10))).toFixed(1))
        squares = 0
      }
    }
    window.bytes = bytes
    return {
      duration: s.duration,
      bytes: bytes.length,
      peak,
      rms,
      maxd,
      wrap: Math.abs(l[0] - l[count - 1]),
      status: window.show.sound.status()
    }
  })
  console.log(Date.now() - before, 'ms', stats)
  const chunks = []
  for (let off = 0; off < stats.bytes; off += 1024 * 1024) {
    chunks.push(
      Buffer.from(
        await p.evaluate((off) => {
          let s = ''
          for (let j = off; j < off + 1048576; j += 16384)
            s += String.fromCharCode(...window.bytes.subarray(j, j + 16384))
          return btoa(s)
        }, off),
        'base64'
      )
    )
  }
  writeFileSync('out/notturno.wav', Buffer.concat(chunks))
  await p.keyboard.press('m')
  await p.waitForTimeout(480)
  console.log(await p.evaluate(() => window.show.sound.status()))
} finally {
  await b.close()
}
