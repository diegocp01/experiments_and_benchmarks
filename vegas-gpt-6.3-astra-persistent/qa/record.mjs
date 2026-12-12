import { spawn } from 'node:child_process'
import { existsSync } from 'node:fs'
import { once } from 'node:events'
import { poseAt } from '../src/path.js'
import { tourAt } from '../src/tour.js'
import { duration } from '../src/show.js'
import { launch } from './browser.mjs'
const width = +(process.env.W || 1920),
  height = Math.round((width * 9) / 16),
  fps = +(process.env.FPS || 60)
const tour = process.argv.includes('--tour')
const name = process.env.OUTPUT || (tour ? 'out/Inside-Bellagio.mp4' : 'out/Notturno.mp4')
const path = tour ? tourAt : poseAt
const ffmpeg = process.env.FFMPEG || 'ffmpeg'
if (!existsSync('out/notturno.wav')) throw Error('Run node qa/score.mjs first')
const browser = await launch()
let proc
try {
  const p = await browser.newPage({ viewport: { width, height } })
  p.on('console', (m) => {
    if (m.type() === 'error') console.error(m.text())
  })
  p.on('pageerror', (e) => {
    throw e
  })
  await p.goto('http://127.0.0.1:4173/?qa')
  await p.waitForFunction(() => window.show)
  const start = Date.now()
  proc = spawn(
    ffmpeg,
    [
      '-hide_banner',
      '-loglevel',
      'error',
      '-y',
      '-f',
      'image2pipe',
      '-framerate',
      String(fps),
      '-vcodec',
      'mjpeg',
      '-i',
      'pipe:0',
      '-i',
      'out/notturno.wav',
      '-map',
      '0:v',
      '-map',
      '1:a',
      '-vf',
      'scale=out_color_matrix=bt709:out_range=tv,format=yuv420p',
      '-c:v',
      'libx264',
      '-threads',
      '6',
      '-crf',
      '18',
      '-preset',
      'medium',
      '-maxrate',
      '30M',
      '-bufsize',
      '56M',
      '-colorspace',
      'bt709',
      '-color_primaries',
      'bt709',
      '-color_trc',
      'bt709',
      '-c:a',
      'aac',
      '-b:a',
      '256k',
      '-movflags',
      '+faststart',
      '-t',
      String(duration),
      name
    ],
    { stdio: ['pipe', 'inherit', 'inherit'] }
  )
  const done = once(proc, 'exit')
  for (let i = 0; i < duration * fps; i++) {
    const t = i / fps,
      pose = path(t, width / height)
    const jpg = await p.evaluate(
      ({ t, pose }) => {
        window.show.pose(...pose)
        window.show.section(pose[4] || 0)
        window.show.frame(t)
        return document.querySelector('canvas').toDataURL('image/jpeg', 0.975).split(',')[1]
      },
      { t, pose }
    )
    if (!proc.stdin.write(Buffer.from(jpg, 'base64'))) await once(proc.stdin, 'drain')
    if ((i + 1) % (fps * 5) === 0)
      console.log((i + 1) / fps, 'of', duration, 'seconds', ((Date.now() - start) * 0.001).toFixed(1), 'elapsed')
  }
  proc.stdin.end()
  const [code] = await done
  if (code !== 0) throw Error('ffmpeg exited with ' + code)
  console.log(name)
} finally {
  if (proc && !proc.stdin.writableEnded) proc.stdin.end()
  await browser.close()
}
