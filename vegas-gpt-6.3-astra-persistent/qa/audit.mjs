// Decode every frame and sample. Check that all unusually large changes
// coincide with a planned edit, and that the wrap looks like one more frame.
import { strict as assert } from 'node:assert'
import { spawn } from 'node:child_process'
import { once } from 'node:events'
import { existsSync } from 'node:fs'
import { cuts } from '../src/tour.js'
import { duration, beat } from '../src/show.js'

const tour = process.argv.includes('--tour')
const file = tour ? 'Inside-Bellagio.mp4' : 'Notturno.mp4'
const input = process.env.INPUT || (existsSync('out/' + file) ? 'out/' + file : file)
const w = 192,
  h = 108,
  frameSize = w * h
const rate = 44100,
  fps = +(process.env.FPS || 60)
const edits = tour ? cuts.slice(1, -1).map((b) => Math.ceil(b * beat * fps)) : []
const child = spawn(
  process.env.FFMPEG || 'ffmpeg',
  [
    '-hide_banner',
    '-loglevel',
    'error',
    '-xerror',
    '-i',
    input,
    '-map',
    '0:v:0',
    '-vf',
    'scale=' + w + ':' + h + ':flags=area,format=gray',
    '-fps_mode',
    'passthrough',
    '-f',
    'rawvideo',
    'pipe:1',
    '-map',
    '0:a:0',
    '-ar',
    String(rate),
    '-ac',
    '2',
    '-f',
    's16le',
    'pipe:3'
  ],
  { stdio: ['ignore', 'pipe', 'inherit', 'pipe'] }
)
const soundtrack = []
const means = [],
  diffs = []
let first = null,
  prior = null,
  pending = Buffer.alloc(0)
function distance(a, b) {
  let n = 0
  for (let i = 0; i < frameSize; i++) n += Math.abs(a[i] - b[i])
  return n / frameSize
}
child.stdout.on('data', (chunk) => {
  pending = pending.length ? Buffer.concat([pending, chunk]) : chunk
  while (pending.length >= frameSize) {
    const frame = pending.subarray(0, frameSize)
    let sum = 0
    for (const value of frame) sum += value
    means.push(sum / frameSize)
    if (!first) first = frame
    diffs.push(prior ? distance(frame, prior) : 0)
    prior = frame
    pending = pending.subarray(frameSize)
  }
})
child.stdio[3].on('data', (chunk) => soundtrack.push(chunk))
const [code] = await once(child, 'close')
assert.equal(code, 0)
assert.equal(pending.length, 0)
assert.equal(means.length, duration * fps)
diffs[0] = distance(prior, first)
const uncut = diffs.filter((_, i) => !edits.includes(i)).sort((a, b) => a - b)
const unexpected = diffs.flatMap((v, i) => (!edits.includes(i) && v > 18 ? [i] : []))
const pcm = Buffer.concat(soundtrack)
const seconds = pcm.length / (4 * rate)
const levels = [],
  block = 5 * rate
let square = 0,
  peak = 0,
  difference = 0
for (let i = 0; i < pcm.length / 4; i++) {
  const l = pcm.readInt16LE(4 * i) / 32768,
    r = pcm.readInt16LE(4 * i + 2) / 32768
  peak = Math.max(peak, Math.abs(l), Math.abs(r))
  square += 0.5 * (l * l + r * r)
  difference += (l - r) ** 2
  if ((i + 1) % block === 0) {
    levels.push(+(10 * Math.log10(square / block)).toFixed(1))
    square = 0
  }
}
const cutsFound = edits.filter((i) => diffs[i] > 10)
console.log({
  input,
  frames: means.length,
  seconds,
  luminance: [Math.min(...means), Math.max(...means)],
  seam: [diffs.at(-1), diffs[0], diffs[1]],
  changes: [uncut[0], uncut[Math.floor(uncut.length * 0.5)], uncut.at(-1)],
  edits: cutsFound.map((n) => n / fps),
  unexpected,
  peakDB: 20 * Math.log10(peak),
  rmsDB: levels
})
assert(Math.abs(seconds - duration) < 0.05)
assert(Math.min(...means) > 5 && Math.max(...means) < 232)
assert(uncut[0] > 0, 'A pair of frames was identical')
assert.deepEqual(unexpected, [])
assert.deepEqual(cutsFound, edits)
assert(diffs[0] < 2 * Math.max(diffs.at(-1), diffs[1]))
assert(difference > 1 && peak > 0.18 && peak < 1)
assert(levels.length >= duration / 5 - 1 && Math.min(...levels) > -60)
