import { beat, bar, duration, liftEvents, fps, frames } from './show.js'

// Notturno, in D minor. Chords are voiced bass first, with independent top lines.
const voicings = {
  d: [38, 45, 53, 57, 60, 64],
  b: [34, 41, 50, 53, 57, 60],
  f: [29, 41, 48, 53, 57, 64],
  c: [36, 43, 48, 52, 55, 62],
  a: [33, 40, 48, 52, 57, 60],
  g: [31, 43, 50, 53, 58, 62],
  e: [40, 43, 48, 52, 55, 60],
  s: [33, 40, 50, 52, 57, 62],
  A: [33, 40, 49, 52, 55, 61],
  B: [34, 41, 50, 53, 57, 62],
  F: [33, 41, 48, 53, 57, 60],
  D: [38, 45, 50, 53, 57, 62],
  G: [31, 38, 46, 50, 53, 57],
  C: [36, 43, 48, 52, 55, 60],
  h: [34, 41, 50, 53, 55, 60]
}
const progression = 'dbfedgsaBfcdbgsAdhfacbgsdbfcBgAD'
const melody = [
  [
    [0, 69, 1.45],
    [1.5, 72, 0.44],
    [2, 74, 1.9]
  ],
  [
    [0, 77, 2.48],
    [2.5, 76, 0.48],
    [3, 74, 0.94]
  ],
  [
    [0, 72, 1.48],
    [1.5, 69, 0.45],
    [2, 67, 0.9],
    [3, 69, 0.96]
  ],
  [
    [0, 64, 2.64],
    [3, 67, 0.47],
    [3.5, 69, 0.45]
  ],
  [
    [0, 65, 0.96],
    [1, 69, 0.95],
    [2, 72, 0.94],
    [3, 74, 0.91]
  ],
  [
    [0, 70, 1.43],
    [1.5, 69, 0.4],
    [2, 67, 1.8]
  ],
  [
    [0, 64, 0.86],
    [1, 67, 0.85],
    [2, 74, 1.33],
    [3.5, 72, 0.4]
  ],
  [
    [0, 69, 2.21],
    [2.5, 64, 0.45],
    [3, 69, 0.48],
    [3.5, 72, 0.44]
  ],
  [
    [0, 74, 1.42],
    [1.5, 77, 0.45],
    [2, 81, 1.83]
  ],
  [
    [0, 79, 0.98],
    [1, 77, 1.55],
    [2.75, 76, 0.43],
    [3.5, 72, 0.44]
  ],
  [
    [0, 67, 0.98],
    [1, 72, 1.87],
    [3, 76, 0.8]
  ],
  [
    [0, 77, 2.47],
    [2.5, 76, 0.41],
    [3, 74, 0.91]
  ],
  [
    [0, 77, 1.45],
    [1.5, 74, 0.46],
    [2, 70, 1.87]
  ],
  [
    [0, 67, 1.39],
    [1.5, 70, 0.42],
    [2, 74, 0.9],
    [3, 77, 0.88]
  ],
  [
    [0, 76, 1.9],
    [2, 74, 1.89]
  ],
  [
    [0, 73, 2.89],
    [3, 69, 0.74]
  ],
  [
    [0, 62, 1.78],
    [2, 65, 0.87],
    [3, 69, 0.72]
  ],
  [
    [0, 70, 1.45],
    [1.5, 69, 0.46],
    [2, 65, 1.21]
  ],
  [
    [0, 60, 0.94],
    [1, 65, 0.86],
    [2, 69, 0.91],
    [3, 72, 0.96]
  ],
  [
    [0, 76, 2.43],
    [3, 72, 0.46],
    [3.5, 69, 0.42]
  ],
  [
    [0, 67, 0.95],
    [1, 72, 1.42],
    [2.5, 76, 0.45],
    [3, 79, 0.94]
  ],
  [
    [0, 77, 1.89],
    [2, 74, 1.94]
  ],
  [
    [0, 70, 0.96],
    [1, 74, 0.96],
    [2, 77, 0.95],
    [3, 82, 0.9]
  ],
  [
    [0, 81, 1.78],
    [2, 76, 0.95],
    [3, 73, 0.91]
  ],
  [
    [0, 74, 1.42],
    [1.5, 77, 0.46],
    [2, 81, 1.9]
  ],
  [
    [0, 82, 2.38],
    [2.5, 81, 0.43],
    [3, 77, 0.93]
  ],
  [
    [0, 72, 0.91],
    [1, 77, 0.96],
    [2, 81, 0.98],
    [3, 84, 0.87]
  ],
  [
    [0, 79, 1.46],
    [1.5, 76, 0.41],
    [2, 72, 1.87]
  ],
  [
    [0, 74, 0.91],
    [1, 77, 0.94],
    [2, 82, 1.45],
    [3.5, 81, 0.41]
  ],
  [
    [0, 79, 0.94],
    [1, 77, 0.92],
    [2, 74, 0.89],
    [3, 70, 0.94]
  ],
  [
    [0, 73, 0.86],
    [1, 76, 0.94],
    [2, 81, 1.88]
  ],
  [
    [0, 86, 2.84],
    [3.5, 69, 0.39]
  ]
]
const dynamics = [
  0.78, 0.84, 0.67, 0.61, 0.57, 0.54, 0.58, 0.66, 0.74, 0.76, 0.79, 0.83, 0.84, 0.91, 0.97, 1, 0.33, 0.32, 0.39, 0.48,
  0.59, 0.67, 0.73, 0.81, 0.87, 0.9, 0.95, 0.97, 1, 1.03, 1.16, 0.87
]
const hz = (m) => 440 * 2 ** ((m - 69) / 12)
async function part(wash, sampleRate, first, count) {
  const rate = sampleRate,
    tail = 5,
    pad = 1,
    span = bar * count
  const ctx = new OfflineAudioContext(2, (span + tail + pad) * rate, rate)
  let state = 53709
  const random = () => (state = (Math.imul(state, 1664525) + 1013904223) >>> 0) / 4294967296
  const link = (node, to) => {
    node.connect(to)
    return node
  }
  const gain = (to, g = 1) => {
    const n = link(ctx.createGain(), to)
    n.gain.value = g
    return n
  }
  const pan = (to, p) => {
    const n = link(ctx.createStereoPanner(), to)
    n.pan.value = p
    return n
  }
  const filter = (to, type, hz, q = 0.71) => {
    const f = link(ctx.createBiquadFilter(), to)
    f.type = type
    f.frequency.value = hz
    f.Q.value = q
    return f
  }
  const dry = gain(ctx.destination)
  const hall = link(ctx.createConvolver(), gain(dry, 0.29))
  const impulse = ctx.createBuffer(2, rate * 3.9, rate)
  for (let k = 0; k < 2; k++) {
    const wave = impulse.getChannelData(k)
    let s = 0
    for (let i = 0; i < wave.length; i++) {
      const t = i / rate
      s = s * 0.61 + (random() - 0.5) * 0.78
      wave[i] = s * Math.exp(-1.86 * t) * Math.min(1, Math.max(0, (t - 0.019) * 29))
    }
    for (let j = 0; j < 9; j++) wave[Math.round(rate * (0.032 + random() * 0.1))] += random() * 3
  }
  hall.buffer = impulse
  const bus = (level, wet, place) => {
    const b = pan(gain(dry, level), place)
    link(b, gain(hall, wet))
    return b
  }
  const piano = bus(0.94, 1.17, -0.18),
    harp = bus(0.72, 1.28, 0.36),
    bass = bus(0.87, 0.26, 0)
  const violins = bus(0.84, 1.29, -0.31),
    celli = bus(0.88, 0.79, 0.27),
    brass = bus(0.91, 0.93, 0.14),
    flute = bus(0.89, 1.65, -0.09)
  const drums = bus(0.96, 0.65, 0),
    air = bus(0.61, 0.9, 0.12)
  const makeWave = (partials) =>
    ctx.createPeriodicWave(new Float32Array(partials.length + 1), new Float32Array([0, ...partials]))
  const waves = {
    bow: makeWave([
      1, 0.56, 0.37, 0.29, 0.24, 0.14, 0.12, 0.092, 0.074, 0.056, 0.048, 0.046, 0.035, 0.029, 0.025, 0.02, 0.017
    ]),
    horn: makeWave([0.68, 1, 0.7, 0.38, 0.27, 0.16, 0.071, 0.044, 0.02, 0.01]),
    breath: makeWave([1, 0.131, 0.145, 0.028, 0.018, 0.014, 0.008]),
    felt: makeWave([1, 0.51, 0.22, 0.165, 0.085, 0.052, 0.027, 0.018, 0.007]),
    bass: makeWave([1, 0.46, 0.32, 0.114, 0.076, 0.044, 0.031, 0.022]),
    bell: makeWave([1, 0.27, 0.043, 0.029, 0.012])
  }
  function osc(to, f, t, len, type = 'sine', detune = 0) {
    const n = link(ctx.createOscillator(), to)
    if (waves[type]) n.setPeriodicWave(waves[type])
    else n.type = type
    n.frequency.value = f
    n.detune.value = detune
    n.start(t)
    n.stop(t + len + 0.01)
    return n
  }
  const noise = ctx.createBuffer(1, rate * 5, rate),
    samples = noise.getChannelData(0)
  for (let i = 0; i < samples.length; i++) samples[i] = random() * 2 - 1
  function strike(to, t, volume, attack, decay) {
    const g = gain(to, 0),
      a = g.gain
    a.setValueAtTime(0, t)
    a.linearRampToValueAtTime(volume, t + attack)
    a.exponentialRampToValueAtTime(0.000014, t + attack + decay)
    return g
  }
  function hiss(to, t, len, vol, cutoff, attack, high = true) {
    const dest = filter(to, high ? 'highpass' : 'bandpass', cutoff, 0.71)
    const n = link(ctx.createBufferSource(), strike(dest, t, vol, attack, len - attack))
    n.buffer = noise
    n.loop = true
    n.start(t, random() * 2)
    n.stop(t + len)
  }
  function key(to, t, n, amp, soft = false) {
    const f = hz(n),
      len = (soft ? 3.77 : 2.22) * Math.min(1.23, 530 / f + 0.26)
    const b = strike(to, t, amp, 0.008, len)
    osc(b, f, t, len + 0.02, soft ? 'felt' : 'bell', -2.8)
    osc(gain(b, 0.54), f, t + 0.003, len + 0.02, 'sine', 3.1)
    osc(strike(to, t + 0.004, amp * 0.27, 0.002, 0.34), f * 3.011, t + 0.004, 0.36)
    osc(strike(to, t, amp * 0.114, 0.003, 0.58), f * 5.027, t, 0.59)
  }
  function sustain(to, n, t, len, amp, type, atk = 0.29, rel = 0.32) {
    const dest = gain(to, 0),
      env = dest.gain
    const attack = Math.min(len * 0.43, atk)
    env.setValueAtTime(0, t)
    env.linearRampToValueAtTime(amp * 0.72, t + attack * 0.64)
    env.linearRampToValueAtTime(amp, t + attack)
    env.linearRampToValueAtTime(amp * 0.83, t + len * 0.76)
    env.linearRampToValueAtTime(amp * 0.53, t + len)
    env.exponentialRampToValueAtTime(0.00001, t + len + rel)
    const f = hz(n),
      end = len + rel
    let count = type === 'bow' ? 4 : type === 'horn' ? 3 : type === 'breath' ? 1 : 2
    const tone = filter(
      gain(dest, 1 / Math.sqrt(count)),
      'lowpass',
      type === 'horn' ? 1670 : type === 'bow' ? 2050 : type === 'bass' ? 430 : 2850,
      0.43
    )
    if (type === 'horn' || type === 'bow') {
      tone.frequency.setValueAtTime(type === 'horn' ? 380 : 890, t)
      tone.frequency.linearRampToValueAtTime((type === 'bow' ? 1830 : 1150) + amp * 17800, t + attack)
      tone.frequency.linearRampToValueAtTime(990, t + len)
    }
    for (let j = 0; j < count; j++) {
      const d = (j - (count - 1) * 0.5) * 6.21 + random() * 2.3 - 1
      const note = osc(tone, f, t + random() * 0.013, end, type, d)
      note.detune.setValueAtTime(d - (type === 'horn' ? 15 : 6), t)
      note.detune.linearRampToValueAtTime(d, t + Math.min(0.11, attack))
      const depth = gain(note.detune, 0)
      depth.gain.setValueAtTime(0.1, t)
      depth.gain.linearRampToValueAtTime(
        type === 'bass' ? 2 : type === 'bow' ? 9.4 : 6.8,
        t + Math.min(0.36, len * 0.7)
      )
      osc(depth, 4.47 + 1.17 * random(), t, end)
    }
  }
  function impact(t, v) {
    const body = strike(drums, t, 0.164 * v, 0.008, 1.64)
    const drum = osc(body, 108, t, 1.66)
    drum.frequency.setValueAtTime(103, t)
    drum.frequency.exponentialRampToValueAtTime(52, t + 0.094)
    drum.frequency.exponentialRampToValueAtTime(39, t + 1.12)
    osc(strike(drums, t, 0.074 * v, 0.004, 0.91), 73.44, t, 0.93, 'bass')
    hiss(drums, t, 0.53, 0.12 * v, 185, 0.007, false)
    hiss(drums, t, 0.117, 0.031 * v, 1260, 0.003, false)
  }
  for (let i = first; i < first + count; i++) {
    const start = pad + (i - first) * bar,
      c = voicings[progression[i]],
      v = dynamics[i],
      hush = i >= 16 && i < 20,
      climax = i >= 24
    sustain(bass, c[0] - 12, start - 0.022, bar * 0.982, 0.081 * v, 'bass', 0.119, 0.424)
    sustain(celli, c[0], start - 0.036, bar * 0.987, 0.063 * v, 'bow', 0.27, 0.51)
    for (let j = 1; j <= 4; j++)
      sustain(
        j < 3 ? celli : violins,
        c[j],
        start - 0.158 + j * 0.013,
        bar * 0.977,
        0.023 * v * (j === 4 ? 0.74 : 1),
        'bow',
        0.413,
        0.67
      )
    key(piano, start, c[0], 0.051 * v, true)
    key(piano, start + 0.016, c[1], 0.033 * v, true)
    for (const [at, n, d] of melody[i]) {
      const t = start + at * beat
      key(piano, t, n, 0.029 + 0.017 * v, true)
      if (hush || i < 8) sustain(flute, n, t - 0.051, d * beat, 0.025 * v, 'breath', 0.17, 0.33)
      if (i >= 8 && !hush) {
        sustain(violins, n, t - 0.06, d * beat + 0.046, 0.043 * v, 'bow', 0.171, 0.37)
        sustain(brass, n - 12, t - 0.051, d * beat + 0.041, (climax ? 0.059 : 0.041) * v, 'horn', 0.139, 0.29)
      }
      if (((i === 0 || i % 4 === 3) && at === 0) || (climax && d >= 1.4)) key(harp, t + 0.014, n + 12, 0.017 * v)
    }
    const pattern = i % 2 ? [1, 2, 3, 5, 4, 3, 2, 4] : [1, 3, 4, 5, 3, 2, 4, 3]
    for (let j = 0; j < 8; j++) {
      const t = start + j * beat * 0.5
      if (!hush || j % 2 === 0)
        key(harp, t + 0.009 * random(), c[pattern[j]] + (j === 3 || j === 7 ? 12 : 0), (0.017 + random() * 0.006) * v)
      if ((i >= 8 && !hush) || i === 7) {
        const note = c[j % 2 === 0 ? 1 : j % 4 === 1 ? 2 : 3]
        sustain(celli, note, t, 0.196, (j % 4 === 0 ? 0.037 : 0.022) * v, 'bow', 0.048, 0.14)
      }
      if (climax && i !== 31) {
        key(harp, t + beat * 0.25, c[pattern[(j + 1) % 8]] + 12, 0.014 * v)
        if (j % 2 === 0) hiss(air, t, 0.36, 0.012 * v, 6512, 0.008)
      }
    }
    if ((i % 4 === 0 && !hush) || climax) {
      hiss(air, start - 0.827, 1.63, 0.041 * v, 3891, 0.82)
      hiss(air, start, 2.78, 0.029 * v, 5530, 0.014)
    }
    if (i >= 8 && !hush && i !== 31) {
      impact(start, 0.43 * v)
      impact(start + beat * (i % 2 ? 2.5 : 2), 0.31 * v)
    }
  }
  for (const [b, h] of liftEvents) {
    if (b < first * 4 || b >= (first + count) * 4) continue
    const t = pad + beat * (b - first * 4)
    impact(t, (h / 24) * 0.92)
    if (h >= 19) hiss(air, t, 2.86, 0.048, 6200, 0.017)
  }
  for (let i = 0; i < 18; i++) {
    const b = 118 + i / 6
    if (b >= first * 4 && b < (first + count) * 4) impact(pad + beat * (b - first * 4), 0.075 + i * 0.016)
  }
  // Water noise follows valve energy, delayed for the landing spray.
  for (let side of [-1, 1]) {
    const f = filter(pan(dry, side * 0.73), 'bandpass', side > 0 ? 1382 : 937, 0.44)
    const g = gain(f, 0)
    for (let i = 0; i <= span * fps; i += 3) {
      let v = wash[(frames + first * bar * fps + i - 34) % frames]
      g.gain.linearRampToValueAtTime(i === 0 ? 0 : 0.003 + 0.00068 * v, pad + i / fps)
    }
    g.gain.linearRampToValueAtTime(0, pad + span + 0.1)
    const n = link(ctx.createBufferSource(), g)
    n.buffer = noise
    n.loop = true
    n.start(pad, side + 1.62)
    n.stop(pad + span + 0.1)
  }
  const result = await ctx.startRendering()
  return result
}
export async function compose(wash, rate = 44100) {
  const len = duration * rate,
    buffer = new AudioBuffer({ length: len, numberOfChannels: 2, sampleRate: rate })
  let peak = 0
  async function mixPart(first) {
    const result = await part(wash, rate, first, 2)
    // Fold reverb tails and pickups across the exact loop, then softly limit in stereo.

    for (let k = 0; k < 2; k++) {
      const wave = result.getChannelData(k),
        out = buffer.getChannelData(k)
      for (let i = 0; i < wave.length; i++) {
        let j = (i + len - rate + first * bar * rate) % len
        out[j] += wave[i]
        peak = Math.max(peak, Math.abs(out[j]))
      }
    }
  }
  for (let i = 0; i < 32; i += 8) await Promise.all([0, 2, 4, 6].map((j) => mixPart(i + j)))
  const scale = 1.63 / Math.max(0.02, peak)
  for (let k = 0; k < 2; k++) {
    const out = buffer.getChannelData(k)
    for (let i = 0; i < len; i++) out[i] = Math.tanh(out[i] * scale) * 0.919
  }
  return buffer
}

export function playback(wash, getTime, watch) {
  let audio,
    master,
    source,
    rendering,
    offset,
    enabled = false
  const btn = document.querySelector('#sound')
  const prepare = () => (rendering ??= compose(wash))
  function markButton(next) {
    enabled = next
    btn.setAttribute('aria-pressed', String(enabled))
    const label = enabled ? 'Mute score' : 'Play score'
    btn.setAttribute('aria-label', label)
    btn.title = label + ' (M) · Hold for fountains (P) · Hold 2s for a tour (T)'
  }
  function launch(buffer, start, playhead) {
    if (source) source.stop(start)
    source = audio.createBufferSource()
    source.buffer = buffer
    source.loop = true
    source.connect(master)
    offset = playhead - start
    source.start(start, playhead % duration)
  }
  async function setListening(next, restart = false, valid = () => true) {
    markButton(next)
    try {
      if (enabled && !audio) {
        audio = new AudioContext()
        master = audio.createGain()
        master.gain.value = 0
        master.connect(audio.destination)
      }
      if (enabled) await audio.resume()
      if ((!source || restart) && enabled) {
        const buf = await prepare()
        if (!enabled) return false
        const at = audio.currentTime
        if (restart && valid()) {
          const start = at + 0.046
          master.gain.cancelScheduledValues(at)
          master.gain.setValueAtTime(master.gain.value, at)
          master.gain.linearRampToValueAtTime(0, start - 0.005)
          launch(buf, start, 0)
          master.gain.setTargetAtTime(0.78, start, 0.022)
          return true
        }
        if (!source) launch(buf, at, getTime())
      }
      if (master) {
        master.gain.cancelScheduledValues(audio.currentTime)
        master.gain.setTargetAtTime(enabled ? 0.78 : 0, audio.currentTime, enabled ? 0.22 : 0.054)
      }
      return enabled
    } catch (e) {
      console.error('Score playback unavailable', e)
      enabled = false
      rendering = null
      markButton(false)
      btn.title = 'Retry score'
      return false
    }
  }
  const toggle = () => setListening(!enabled)
  let pressedAt, showTimer, tourTimer
  function resetHint() {
    clearTimeout(showTimer)
    clearTimeout(tourTimer)
    delete btn.dataset.hold
  }
  btn.addEventListener('pointerdown', () => {
    resetHint()
    pressedAt = performance.now()
    showTimer = setTimeout(() => (btn.dataset.hold = 'show'), 560)
    tourTimer = setTimeout(() => (btn.dataset.hold = 'tour'), 2000)
  })
  window.addEventListener('pointerup', resetHint)
  window.addEventListener('blur', resetHint)
  btn.addEventListener('pointercancel', () => {
    pressedAt = undefined
    resetHint()
  })
  btn.addEventListener('contextmenu', (e) => e.preventDefault())
  btn.addEventListener('click', (e) => {
    const held = e.detail > 0 ? performance.now() - pressedAt : 0
    pressedAt = undefined
    if (held >= 560) watch(held >= 2000)
    else toggle()
  })
  window.addEventListener('keydown', (e) => {
    if (!e.repeat && !e.metaKey && !e.ctrlKey && !e.altKey && e.key.toLowerCase() === 'm') toggle()
  })
  return {
    prepare,
    restart: (valid) => setListening(true, true, valid),
    time: () => (source ? Math.max(0, audio.currentTime + offset) : getTime()),
    status: () => ({ enabled, context: audio?.state, playing: !!source, level: master?.gain.value })
  }
}
