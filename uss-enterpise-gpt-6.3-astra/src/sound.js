import { shaftMixer } from './hydrophone.js';
// The two prepared Afterburn recordings are signed 16-bit, 24 kHz PCM.
// Layered with public-domain deck recordings and a camera-relative mixer.
import turbine from '../assets/turbine.bin';
import run from '../assets/run.bin';
import { V, clamp, rand } from './kit.js';
import { acoustics, listenerSpace, loadRecordings, screened } from './field.js';

import { bridgeX, bridgeZ, lane, lifts } from './plan.js';
const rate = 24000;
const bow = new V(0, 0, -152),
  stern = new V(0, 0, 159),
  cat = new V(7, 20, -65);
const bridge = new V(bridgeX, 34, bridgeZ),
  wire = new V(lane(97), 20, 97),
  hangar = new V(10, 11, lifts[0][1]),
  flightDeck = new V(11, 20, -29);
// Relative compressor, low turbofan and broadband exhaust contributions.
// These are authored timbres, not recordings of the individual airframes.
const profiles = {
  F4: [1, 0.12, 0.08],
  A4: [0.77, 0.25, 0.06],
  A5: [0.85, 0.24, 0.21],
  F8: [0.8, 0.32, 0.09],
  RF8: [0.8, 0.32, 0.09],
  A6: [0.55, 0.49, 0.06],
  EA6: [0.55, 0.49, 0.06],
  A7: [0.27, 0.73, 0.12],
  S3: [0.16, 0.76, 0.22],
  F14: [0.09, 1, 0.25],
  F18C: [0.27, 0.21, 0.8],
  F18: [0.12, 0.31, 0.97],
  F18F: [0.12, 0.31, 0.97],
};
const hardwarePoint = new V();
const right = new V(),
  nozzle = new V(),
  round = new V(),
  delta = new V();
const targets = new WeakMap();
function move(param, value, now, tau = 0.048) {
  if (Math.abs(value - targets.get(param)) < 0.0001) return;
  targets.set(param, value);
  param.setTargetAtTime(value, now, tau);
}
const near = (d, r = 55) => 1 / Math.hypot(1, d / r) ** 0.82;
const staticDisplay = (op) => !!op?.inspect && !!op.parked;

// Small deck diesel. Three uneven combustion pulses per turn excite a
// broad exhaust resonance. Inject independent casing chatter and induction
// noise. The crank phase, pulse offsets and low harmonics all wrap at 6s.
function tractorEngine(ctx) {
  const seconds = 6,
    turns = 14 * seconds;
  const buffer = ctx.createBuffer(1, seconds * rate, rate),
    out = buffer.getChannelData(0);
  const r = rand(3604),
    tau = 2 * Math.PI;
  let air = 0,
    slow = 0,
    prev = 0;
  for (let i = 0; i < out.length; i++) {
    const x = i / out.length,
      p = x * tau;
    const shaft = turns * x + 0.035 * Math.sin(4 * p) + 0.016 * Math.sin(13 * p) + 0.004 * Math.cos(39 * p);
    const pulse = shaft * 3;
    const phase = shaft * tau;
    const noise = r() - 0.5;
    const gate = Math.min(1, i / 580, (out.length - 1 - i) / 580);
    air += 0.36 * (noise - air);
    slow += 0.097 * (air - slow);
    const texture = (air - slow) * 0.41 + slow * 0.86 + (noise - prev) * 0.028;
    prev = noise;
    out[i] =
      0.062 * Math.sin(3 * phase) +
      0.039 * Math.cos(6 * phase + 0.23) +
      0.012 * Math.cos(8 * phase) +
      0.008 * Math.sin(36 * phase + 0.68 * Math.sin(phase)) +
      0.24 * texture * gate;
  }
  // Overlap ring-down across the loop seam. Firing intensity varies
  // cylinder-to-cylinder and with individual turns of the crankshaft.
  const events = turns * 3;
  for (let i = 0; i < events; i++) {
    const start = Math.round((i * out.length) / events + (r() - 0.5) * 12 + 15 * Math.sin((i * tau * 4) / events));
    const force = [1, 0.81, 0.91][i % 3] * (0.84 + 0.28 * r());
    let band = 0,
      smooth = 0;
    for (let j = 0; j < rate * 0.064; j++) {
      const t = j / rate,
        noise = r() * 2 - 1;
      band += 0.39 * (noise - band);
      smooth += 0.09 * (band - smooth);
      const puff = (1 - Math.exp(-t * 1730)) * Math.exp(-t * 104);
      const knock = Math.exp(-t * 448) * Math.sin(t * 2155) * (0.088 + 0.16 * band);
      const chest =
        0.198 * Math.sin(tau * t * (123 - 175 * t)) +
        0.112 * Math.sin(tau * t * 174) +
        0.062 * Math.sin(tau * t * 225 + 0.26);
      out[(start + j + out.length) % out.length] +=
        force * (knock + puff * (chest + 0.436 * smooth + 0.164 * (band - smooth)));
    }
  }
  return buffer;
}
// Twin propeller pulses, with a small speed difference between the two
// engines. The shaft noise and blade harmonics share a four-second loop.
function turboprop(ctx) {
  const buffer = ctx.createBuffer(2, 4 * rate, rate);
  const noise = rand(602);
  for (let ch = 0; ch < 2; ch++) {
    const out = buffer.getChannelData(ch);
    let air = 0;
    for (let i = 0; i < out.length; i++) {
      const t = (2 * Math.PI * i) / rate;
      const shaft = 18 * t + 0.13 * Math.sin(t * 1.75 + ch);
      const blade = 4 * shaft + ch * (0.25 * t + 0.58);
      air += 0.108 * (noise() * 2 - 1 - air);
      const throb =
        0.18 * Math.sin(blade) +
        0.11 * Math.sin(2 * blade + 0.22) +
        0.056 * Math.cos(3 * blade) +
        0.036 * Math.sin(5 * blade);
      const pulse = 1 + 0.28 * Math.sin(shaft) + 0.21 * Math.cos(blade);
      out[i] = throb * pulse + 0.72 * air * pulse * Math.min(1, i / 140, (out.length - i) / 140);
    }
  }
  return buffer;
}

// Four blades at 945 rpm. All periodic components close at the sample
// boundary. A twin-row four-stroke fires nine times per crank revolution.
// The archived apron sound supplies the individual metallic transients.
function radial(ctx, tracer = false) {
  const buffer = ctx.createBuffer(2, 4 * rate, rate);
  const noise = rand(tracer ? 1820 : 3350);
  for (let ch = 0; ch < 2; ch++) {
    const out = buffer.getChannelData(ch);
    let wind = 0;
    for (let i = 0; i < out.length; i++) {
      const t = (i * 2 * Math.PI) / rate;
      const prop = (tracer ? 18 : 15.75) * t + 0.054 * Math.sin(t * 1.5) + 0.09 * Math.sin(t * 0.25) + ch * 0.029;
      const shaft = (prop * 16) / (tracer ? 9 : 7),
        pulse = (tracer ? 4.5 : 9) * shaft,
        blade = (tracer ? 3 : 4) * prop;
      const bank = 1 + 0.19 * Math.cos(prop) + 0.12 * Math.sin(shaft * 0.5);
      const pressure = 0.21 * Math.sin(blade) + 0.133 * Math.cos(blade * 2) + 0.053 * Math.cos(blade * 4 + 0.41);
      wind += 0.123 * (noise() * 2 - 1 - wind);
      const buffeting = wind * Math.min(1, i / 400, (out.length - i) / 400);
      out[i] =
        bank *
        (pressure +
          0.08 * Math.sin(shaft) +
          0.096 * Math.sin(pulse) +
          0.032 * Math.cos(pulse * 2) +
          buffeting * (0.39 + 0.15 * Math.sin(blade)));
    }
  }
  return buffer;
}

function blades(ctx, tandem = false) {
  // A blade pass is an asymmetric pressure doublet with a separate
  // turbulent component. Model both overlapping discs of the Retriever.
  // 80 cycles of the blade-pass signal close without a loop seam.
  const period = 5;
  const b = ctx.createBuffer(2, period * rate, rate),
    random = rand(tandem ? 128579 : 614);
  for (let ch = 0; ch < 2; ch++) {
    const out = b.getChannelData(ch);
    let low = 0,
      mid = 0;
    for (let i = 0; i < out.length; i++) {
      const u = i / out.length,
        t = u * 2 * Math.PI;
      const phi = t * 80 + 0.074 * Math.sin(2 * t) + 0.023 * Math.cos(11 * t) + ch * 0.143;
      const n = random() * 2 - 1;
      low += 0.051 * (n - low);
      mid += 0.197 * (n - mid);
      const fade = Math.min(1, i / 397, (out.length - i) / 397);
      const slap = (a) => {
        const h = 1 - Math.cos(a);
        return (
          (0.13 * Math.cos(3 * a + 0.13) +
            0.116 * Math.cos(4 * a) +
            0.106 * Math.sin(a * 7) +
            0.034 * Math.sin(a * 13) +
            0.38 * Math.sin(a * 2) * Math.exp(-7 * h)) *
          (0.66 + 0.76 * Math.exp(-3 * h))
        );
      };
      const turn = slap(phi) + (tandem ? 0.62 * slap(phi + 1.81 + 0.146 * Math.cos(t * 4) + ch * 0.27) : 0);
      const wind = fade * (0.38 * low + 0.2 * (mid - low)) * (1 + 0.52 * Math.cos(phi + 0.33));
      const engine = tandem
        ? 0.073 * Math.sin(212 * t) +
          0.119 * Math.sin(742 * t + 0.19 * Math.sin(2 * t)) +
          0.043 * Math.cos(1484 * t + 0.413)
        : 0;
      out[i] = Math.tanh(turn * (0.76 + 0.14 * Math.sin(9 * t) + 0.12 * Math.cos(21 * t)) + wind + engine);
    }
  }
  return b;
}

// The takeoff starts several seconds away from the microphone. Crossfade
// the sustained portion into a continuous source and model the pass in 3D.
function recording(ctx, raw, channels, start, end, overlap) {
  const a = new Int16Array(raw.buffer, raw.byteOffset, raw.length / 2);
  const n = Math.round((end - start - overlap) * rate),
    fade = Math.round(overlap * rate);
  const buffer = ctx.createBuffer(channels, n, rate);
  for (let ch = 0; ch < channels; ch++) {
    const out = buffer.getChannelData(ch);
    for (let i = 0; i < n; i++) {
      const index = (Math.round(start * rate) + i) * channels + ch;
      const angle = Math.min(1, i / fade) * Math.PI * 0.5;
      out[i] =
        (i < fade ? a[index] * Math.sin(angle) + a[index + n * channels] * Math.cos(angle) : a[index]) / 32768;
    }
  }
  return buffer;
}

// Independent stereo fields. Water has rolling bands of aerated spray,
// wind has much slower pressure changes, and the exhaust has a broken,
// low-frequency rumble with fast fluctuations under the recorded engine.
function bed(ctx, kind, seconds, random) {
  const n = Math.floor(seconds * rate);
  const buffer = ctx.createBuffer(2, n, rate);
  for (let ch = 0; ch < 2; ch++) {
    const data = buffer.getChannelData(ch);
    let low = 0,
      mid = 0,
      high = 0,
      sub = 0,
      hiss = 0,
      energy = 0;
    for (let i = 0; i < n; i++) {
      const w = random() * 2 - 1,
        t = i / rate;
      sub += 0.009 * (w - sub);
      low += 0.045 * (w - low);
      mid += 0.18 * (w - mid);
      high += 0.61 * (w - high);
      hiss += 0.00031 * (w - hiss);
      let y;
      if (kind === 'sea') {
        const swell = 0.52 + 0.24 * Math.sin(t * 1.62 + ch * 0.79) + 0.19 * Math.cos(t * 2.83 + ch * 1.2);
        const wash = clamp(swell + hiss * 10);
        y = (mid - sub) * (0.19 + 0.33 * wash) + (high - mid) * (0.075 + 0.51 * wash ** 3);
      } else if (kind === 'wind') {
        y = (low - sub + 0.072 * (high - low)) * (0.81 + 0.14 * Math.sin(0.92 * t + ch * 0.72) + 8 * hiss);
      } else if (kind === 'exhaust') {
        const shudder = 0.77 + 0.09 * Math.sin(t * 258 + 3 * Math.sin(9 * t)) + 0.75 * Math.abs(mid);
        y = (low - sub * 0.69 + 0.18 * mid + 0.04 * high) * shudder;
      } else y = w;
      y *= Math.min(1, i / 192, (n - 1 - i) / 192);
      data[i] = y;
      energy += y * y;
    }
    const level = (kind === 'white' ? 0.52 : 0.18) / Math.sqrt(energy / n);
    for (let i = 0; i < n; i++) data[i] *= level;
  }
  return buffer;
}

// Bubble trains in the collapsing water column. Individual small cavities
// ring higher and die faster as the water closes around them.
function bubbles(ctx, random) {
  const buffer = ctx.createBuffer(2, 3.6 * rate, rate);
  for (let ch = 0; ch < 2; ch++) {
    const out = buffer.getChannelData(ch);
    for (let i = 0; i < 2400; i++) {
      const t = 0.065 + 3.25 * random() ** 1.61;
      const start = Math.round(t * rate);
      const hz = 248 + 3450 * random() ** 2.1;
      const omega = (Math.PI * 2 * hz) / rate;
      const n = Math.round(rate * (0.033 + 35 / hz));
      const amp = (0.022 + 0.16 * random() ** 4) * (1 - t / 3.6);
      for (let j = 0; j < n; j++) {
        const age = j / n;
        out[start + j] += Math.sin(j * omega * (1 + 0.28 * age)) * amp * Math.min(1, j / 18) * Math.exp(-6 * age);
      }
    }
  }
  return buffer;
}

export class Sound {
  enabled = false;
  cues = __CREW__;
  voice = null;
  preview = false;
  random = rand(6508);
  shots = new Set();
  pass = 0;

  // Speech shares the simulation clock, output limiter, pause and mute controls.
  // Only the effects bus dips, so a caption can follow its actual source node.
  nextVoice = [];
  nextAt = 0;
  buffers = new WeakMap();

  stopVoice() {
    this.nextVoice = [];
    const old = this.voice;
    this.voice = null;
    if (!old?.node) return;
    const now = this.ctx.currentTime;
    old.gain.gain.setTargetAtTime(0, now, 0.006);
    old.node.stop(now + 0.035);
  }

  cue(id) {
    if (!id) return this.stopVoice();
    if (!this.enabled || !this.cues[id] || this.preview) return;
    const audio = Uint8Array.from(atob(this.cues[id]), (c) => c.charCodeAt(0));
    this.narrate([{ audio }]);
  }

  narrate(tracks, finishCurrent = false) {
    if (!this.enabled || this.preview) return;
    // On a quick launch or recovery, finish the sailor's sentence and drop
    // the remaining introduction. Explicit replays and mute still act at once.
    if (finishCurrent && this.voice) {
      if (!this.voice.track.speaker) return;
      this.nextVoice = tracks.filter((t) => t !== this.voice.track);
      this.voice.gap = 0.8;
      return;
    }
    this.stopVoice();
    this.nextVoice = tracks.slice();
    this.advanceVoice();
  }

  async advanceVoice() {
    const track = this.nextVoice.shift();
    if (!track) return;
    const pending = (this.voice = { track });
    const ctx = this.ctx;
    try {
      if (!this.buffers.has(track)) this.buffers.set(track, ctx.decodeAudioData(track.audio.slice().buffer));
      const buffer = await this.buffers.get(track);
      // A mute or activity change can occur while the browser decodes a clip.
      if (this.voice !== pending) return;
      const node = ctx.createBufferSource(),
        gain = ctx.createGain();
      node.buffer = buffer;
      node.connect(gain).connect(this.speechBus);
      node.onended = () => {
        node.disconnect();
        gain.disconnect();
        if (this.voice !== pending) return;
        this.voice = null;
        this.nextAt = ctx.currentTime + (pending.gap ?? 2.3);
      };
      node.start();
      Object.assign(pending, { node, gain });
    } catch (error) {
      this.buffers.delete(track);
      if (this.voice === pending) this.voice = null;
      console.warn('Could not decode crew recording', error);
    }
  }

  get speaking() {
    return this.enabled && !this.silent && this.voice?.node && this.ctx.state === 'running'
      ? this.voice.track
      : null;
  }

  init(ctx = new AudioContext({ latencyHint: 'interactive' })) {
    this.ctx = ctx;
    const master = (this.master = ctx.createGain()),
      mix = (this.mix = ctx.createGain());
    const limiter = ctx.createDynamicsCompressor(),
      cut = ctx.createBiquadFilter();
    master.gain.value = 0;
    cut.type = 'highpass';
    cut.frequency.value = 29;
    limiter.threshold.value = -10;
    limiter.knee.value = 6;
    limiter.ratio.value = 10;
    limiter.attack.value = 0.002;
    limiter.release.value = 0.19;
    this.speechBus = cut;
    this.shafts = shaftMixer(ctx, mix, cut, move);
    cut.connect(limiter).connect(master).connect(ctx.destination);
    this.white = bed(ctx, 'white', 5, this.random);
    this.bubbles = bubbles(ctx, this.random);
    const motor = recording(ctx, turbine, 1, 4.8, 15.64, 1);
    const roar = recording(ctx, run, 2, 7.18, 10.06, 0.41);
    const air = bed(ctx, 'wind', 9.67, this.random),
      water = bed(ctx, 'sea', 14.8, this.random);
    const bass = bed(ctx, 'exhaust', 5.38, this.random);
    const emitter = () => {
      const input = ctx.createGain(),
        lp = ctx.createBiquadFilter(),
        pan = ctx.createStereoPanner();
      lp.type = 'lowpass';
      lp.frequency.value = Math.min(12000, ctx.sampleRate * 0.47);
      lp.Q.value = -0.7;
      input.connect(lp).connect(pan).connect(mix);
      return { input, lp, pan };
    };
    const loop = (bus, buffer, offset = 0, band = 0, q = 1) => {
      const src = ctx.createBufferSource(),
        amp = ctx.createGain();
      src.buffer = buffer;
      src.loop = true;
      amp.gain.value = 0;
      let filter;
      if (band) {
        filter = ctx.createBiquadFilter();
        filter.type = 'bandpass';
        filter.frequency.value = band;
        filter.Q.value = q;
        src.connect(filter).connect(amp);
      } else src.connect(amp);
      amp.connect(bus.input);
      src.start(0, offset);
      return { src, amp, filter };
    };
    this.engine = emitter();
    this.rotor = emitter();
    this.tractor = emitter();
    this.ship = emitter();
    this.front = emitter();
    this.wake = emitter();
    this.payload = emitter();
    this.track = emitter();
    this.lashings = emitter();
    this.apron = emitter();
    this.machines = emitter();
    this.reflections = acoustics(ctx, mix, [
      this.apron,
      this.lashings,
      this.machines,
      this.engine,
      this.tractor,
      this.ship,
      this.track,
    ]);
    this.field = loadRecordings(this, loop);
    this.wind = loop(emitter(), air);
    this.surf = loop(this.front, water);
    this.foam = loop(this.wake, water, 6.17);
    this.hum = loop(this.ship, bass, 2.7, 84, 2.5);
    this.diesel = loop(this.tractor, tractorEngine(ctx));
    this.tread = loop(this.tractor, this.white, 0.34, 428, 0.85);
    this.jet = loop(this.engine, motor);
    this.rotorClap = loop(this.rotor, blades(ctx));
    this.tandem = loop(this.rotor, blades(ctx, true));
    this.props = loop(this.engine, turboprop(ctx));
    this.radial = loop(this.engine, radial(ctx));
    const cyclone = radial(ctx, true);
    this.tracerL = loop(this.engine, cyclone);
    this.tracerR = loop(this.engine, cyclone, 1.439);
    this.run = loop(this.engine, roar);
    this.burn = loop(this.engine, bass);
    this.whine = loop(this.engine, this.white, 0.37, 890, 60);
    this.whistle = loop(this.payload, this.white, 1.29, 1270, 37);
    this.slipstream = loop(this.payload, air, 4.48);
  }

  toggle() {
    if (!this.ctx) this.init();
    this.enabled = !this.enabled;
    if (!this.enabled) {
      this.cue(null);
      this.cancel();
    } else this.prev = null;
    this.gate(!this.enabled);
    return this.enabled;
  }

  // A brief ramp removes clicks. Suspending also freezes the tails of
  // catapult, cable and splash sounds if the viewer pauses the sequence.
  gate(silent) {
    if (this.silent === silent) return;
    this.silent = silent;
    clearTimeout(this.sleep);
    if (!silent && this.ctx.state !== 'running') this.ctx.resume().catch(() => {});
    move(this.master.gain, silent ? 0 : 0.72, this.ctx.currentTime, silent ? 0.012 : 0.04);
    if (silent)
      this.sleep = setTimeout(() => {
        if (this.silent) this.ctx.suspend().catch(() => {});
      }, 96);
  }

  cancel() {
    const now = this.ctx.currentTime;
    for (const shot of this.shots) {
      if (shot.start > now) {
        shot.src.stop(now);
        continue;
      }
      if (shot.gain.cancelAndHoldAtTime) shot.gain.cancelAndHoldAtTime(now);
      else {
        const held = shot.gain.value;
        shot.gain.cancelScheduledValues(now);
        shot.gain.setValueAtTime(held, now);
      }
      move(shot.gain, 0, now, 0.006);
      shot.src.stop(now + 0.04);
    }
    this.shots.clear();
    this.played = new Set();
  }

  // Short swept resonances and filtered transients. Durations are measured
  // on the audio clock so even a one-frame visual event gets a full attack.
  hit(bus, delay, duration, amplitude, from, to, q = 0, attack = 0.005) {
    const ctx = this.ctx,
      t = ctx.currentTime + delay;
    const gain = ctx.createGain();
    let src, frequency;
    if (q) {
      src = ctx.createBufferSource();
      src.buffer = this.white;
      src.loop = true;
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.Q.value = q;
      frequency = bp.frequency;
      src.connect(bp).connect(gain);
      src.start(t, this.random() * 4.8);
    } else {
      src = ctx.createOscillator();
      frequency = src.frequency;
      src.connect(gain);
      src.start(t);
    }
    frequency.setValueAtTime(from, t);
    frequency.exponentialRampToValueAtTime(to, t + duration);
    gain.gain.setValueAtTime(0, t);
    gain.gain.linearRampToValueAtTime(amplitude, t + attack);
    gain.gain.exponentialRampToValueAtTime(0.00003, t + duration);
    src.stop(t + duration + 0.012);
    this.trackShot(src, gain, bus, t);
  }

  trackShot(src, gain, bus, start = this.ctx.currentTime) {
    gain.connect(bus.input);
    const shot = { src, gain: gain.gain, start };
    this.shots.add(shot);
    src.onended = () => {
      src.disconnect();
      gain.disconnect();
      this.shots.delete(shot);
    };
  }

  // Cue the recorded transients on the simulation timeline. If sound is
  // enabled mid-pass or decoding finishes late, enter at the correct sample.
  play(op, name, bus, at, strength, fadeIn, fadeOut, pitch = 1) {
    const clip = this.field.effects[name];
    if (!clip || this.played.has(name)) return;
    const elapsed = op.elapsed - at;
    if (elapsed < 0) return;
    this.played.add(name);
    const duration = clip.duration / pitch;
    if (elapsed >= duration - 0.025) return;
    const ctx = this.ctx,
      t = ctx.currentTime,
      end = t + duration - elapsed;
    const s = ctx.createBufferSource(),
      g = ctx.createGain();
    s.buffer = clip;
    s.playbackRate.value = pitch;
    const peakTime = Math.min(end - 0.012, t + Math.max(0.004, fadeIn - elapsed));
    const peak = strength * Math.min(1, (end - peakTime) / fadeOut);
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(peak, peakTime);
    g.gain.setValueAtTime(peak, Math.max(peakTime, end - fadeOut));
    g.gain.linearRampToValueAtTime(0, end);
    s.connect(g);
    this.trackShot(s, g, bus, t);
    s.start(t, elapsed * pitch);
  }

  // A quick mechanical clack, followed by the inharmonic ring of the deck.
  metal(bus, d, strength, note) {
    this.hit(bus, d, 0.115, 0.67 * strength, 2750, 1060, 0.7, 0.002);
    this.hit(bus, d, 0.3, 0.9 * strength, 270, 92, 0.54);
    for (const [k, a, length] of [
      [1, 0.089, 0.7],
      [1.73, 0.039, 0.43],
      [3.05, 0.019, 0.53],
      [5.38, 0.021, 0.214],
    ])
      this.hit(bus, d, length, a * strength, note * k, note * k * 0.91, 0, 0.002);
  }

  bell() {
    this.pendingAlarm = this.enabled;
  }

  alarm() {
    this.metal(this.ship, 0, 0.57, 188);
    this.hit(this.ship, 0, 2.15, 0.13, 215, 75, 3, 0.09);
    for (let i = 0; i < 3; i++) {
      const d = 0.11 + i * 0.51;
      this.hit(this.ship, d, 0.09, 0.18, 2750, 1560, 0.87, 0.003);
      for (const [f, a] of [
        [627, 0.082],
        [645, 0.042],
        [1174, 0.046],
        [1774, 0.031],
        [2650, 0.018],
      ])
        this.hit(this.ship, d, 1.46, a, f, f * 0.999, 0, 0.008);
    }
  }

  catapult() {
    const b = this.track;
    this.metal(b, 0, 0.91, 132);
    this.metal(b, 0.068, 0.48, 223);
    this.hit(b, 0.007, 0.92, 0.25, 118, 33, 0, 0.015);
    this.hit(b, 0.014, 0.95, 0.57, 1910, 335, 0.46, 0.017);
    this.hit(b, 0.016, 3.74, 0.29, 4840, 960, 0.55, 0.148);
    this.hit(b, 0.22, 4.31, 0.31, 614, 2260, 0.71, 0.76);
    this.hit(b, 0.13, 3.05, 0.117, 112, 371, 3.5, 0.25);
  }

  touchdown(caught) {
    const b = this.track;
    this.hit(b, 0, 0.51, 0.23, 99, 39, 0, 0.01);
    this.hit(b, 0.02, 0.56, 0.84, 186, 89, 0.52);
    for (const d of [0.01, 0.067]) {
      this.hit(b, d, 0.68, 0.58, 1660, 438, 5.8, 0.028);
      this.hit(b, d, 0.42, 0.41, 2530, 1980, 0.95, 0.028);
      this.hit(b, d, 0.54, 0.058, 1337, 316, 0, 0.024);
    }
    if (!caught) return;
    this.metal(b, 0.136, 0.93, 186);
    for (const [f, a] of [
      [168, 0.109],
      [326, 0.072],
      [683, 0.045],
      [1118, 0.027],
    ])
      this.hit(b, 0.169, 1.52, 0.52 * a, f, f * 2.76, 0, 0.021);
    this.hit(b, 0.21, 3.86, 0.43, 940, 132, 0.72, 0.31);
    this.hit(b, 0.21, 3.85, 0.52, 293, 53, 1.8, 0.66);
    this.hit(b, 0.38, 2.74, 0.036, 352, 81, 0, 0.23);
  }

  splash(level = 1) {
    const b = this.payload;
    const source = this.ctx.createBufferSource(),
      gain = this.ctx.createGain();
    source.buffer = this.bubbles;
    gain.gain.value = 0.6 * level;
    source.connect(gain);
    this.trackShot(source, gain, b);
    source.start(this.ctx.currentTime);
    this.hit(b, 0, 0.5, 0.156 * level, 147, 49, 0, 0.015);
    this.hit(b, 0, 1.65, 0.93 * level, 258, 78, 0.61, 0.033);
    this.hit(b, 0.008, 0.76, 0.46 * level, 2640, 452, 0.47, 0.034);
    this.hit(b, 0.04, 1.97, 0.52 * level, 793, 89, 0.53, 0.125);
    this.hit(b, 0.052, 3.6, 0.29 * level, 3690, 820, 0.7, 0.21);
    this.hit(b, 0.26, 3.76, 0.18 * level, 568, 2720, 0.61, 0.69);
    // Falling water breaks into smaller stochastic splats and bubbles.
    for (let i = 0; i < 28; i++) {
      const d = 0.28 + this.random() * 2.52,
        f = 368 + 2018 * this.random();
      this.hit(b, d, 0.21 + 0.49 * this.random(), 0.132 * (1 - d / 3.25), f, f * 1.35, 0.79);
    }
  }

  events(op) {
    const prev = this.prev;
    // Camera presets can replace the focus vector without changing aircraft.
    // A new model or parking state must not retrigger the gear mechanism.
    const changed =
      prev &&
      (prev.op !== op || prev.inspect !== !!op.inspect || prev.type !== op.type || prev.parked !== !!op.parked);
    if (changed) this.cancel();
    if (!prev || prev.op !== op) {
      this.played = new Set();
      if (op.mode === 'launch') this.pass++;
    }
    const elapsed = op.elapsed;
    const before = prev?.op === op ? prev.elapsed : elapsed - 0.09;
    const crossed = (at) => before < at && elapsed >= at;
    if (op.inspect && prev && !changed && !staticDisplay(op) && prev.gear !== !!op.showGear) {
      this.hit(this.engine, 0, 0.84, 0.22, 348, op.showGear ? 723 : 190, 1.9, 0.056);
      this.metal(this.engine, 0.18, 0.41, 168);
    }
    if (op.mode === 'launch') {
      const compact = op.type === 'A4' || op.type === 'A7';
      const size = compact ? 0.57 : 1;
      // Loose tails of neighbouring restraints vibrate with the blast
      // deflector and the shuttle. The departing jet is already unchained.
      this.play(op, 'clink', this.lashings, 0.89, 0.37, 0.025, 0.24, 0.82);
      this.play(op, 'lash', this.lashings, 2.49, 0.46, 0.018, 0.31, 0.73);
      this.play(op, 'ringing', this.track, 2.48, 0.36, 0.033, 0.47, 1.12);
      if (this.pass % 2) this.play(op, 'catapult', this.engine, 0.89, 0.68, 1.03, 1.26);
      else this.play(op, 'shuttle', this.engine, 1.1, 0.64, 0.88, 1.56);
      if (crossed(0)) this.hit(this.track, 0, 1.6, 0.28, 382, 890, 1.9, 0.19);
      if (crossed(1.09)) this.metal(this.track, 0, 0.55, 258);
      if (crossed(2.6)) this.catapult();
      if (crossed(5.2)) {
        this.metal(this.track, 0, 0.67, 117);
        this.hit(this.track, 0.01, 2.3, 0.27, 3560, 514, 0.59, 0.03);
      }
      if (op.drop && (!prev || prev.drop !== op.drop) && elapsed - op.drop.t < 0.15) {
        this.metal(this.payload, 0, 1.24 * size, compact ? 525 : 389);
        this.hit(this.payload, 0.025, 0.77, 0.29, 860, 2820, 0.9, 0.049);
      }
      if (op.drop && op.impact >= 0 && (prev?.impact ?? -1) < 0 && op.impact < 0.16) this.splash(size);
      if (op.drop)
        this.play(
          op,
          'entry',
          this.payload,
          op.drop.t + op.drop.flight,
          1.13 * size,
          0.003,
          0.65,
          compact ? 0.68 : 0.53,
        );
    } else if (op.mode === 'trap') {
      if (!op.waveoff) {
        this.play(op, 'ringing', this.track, 9.48, 0.39, 0.03, 0.41, 0.97);
        this.play(op, 'lash', this.lashings, 9.53, 0.34, 0.021, 0.28, 0.86);
        if (op.hookAt != null) this.play(op, 'clink', this.lashings, 11.75, 0.27, 0.02, 0.36, 0.71);
      }
      this.play(op, 'final', this.engine, 0.52, 0.65, 0.82, 0.49);
      if (!op.waveoff && op.hookAt != null) this.play(op, 'payout', this.track, 9.71, 0.75, 0.155, 0.28);
      if (op.hookAt != null && (prev?.op !== op || prev.hookAt == null) && elapsed - op.hookAt < 0.15) {
        this.hit(this.engine, 0, 0.85, 0.29, 580, 244, 1.6, 0.1);
        this.metal(this.engine, 0.58, 0.47, 326);
      }
      if (!op.waveoff && crossed(9.56)) this.touchdown(op.hookAt != null);
      if (!op.waveoff && op.hookAt != null && crossed(11.93)) this.metal(this.track, 0, 0.68, 144);
    } else if (op.mode === 'scram') {
      if (this.pendingAlarm || crossed(0)) this.alarm();
      if (prev?.step !== op.step && op.step > 0) {
        this.metal(this.ship, 0, 0.51, op.step === 1 ? 331 : 227);
        if (op.step === 2) this.hit(this.ship, 0.01, 3.11, 0.31, 593, 108, 4, 0.1);
      }
    }
    this.pendingAlarm = false;
    this.prev = {
      op,
      elapsed,
      impact: op.impact,
      drop: op.drop,
      hookAt: op.hookAt,
      step: op.step,
      inspect: !!op.inspect,
      type: op.type,
      parked: !!op.parked,
      gear: !!op.showGear,
    };
  }

  // Scale and pan relative to the camera's right vector. Distance also
  // removes treble, with an audible floor for a wide view of an event.
  place(bus, source, camera, now, radius, floor = 0.08, occlusion = 0) {
    const r = camera ? delta.copy(source).sub(camera.position).length() : 0;
    const pan = r > 0.1 ? delta.dot(right) / r : 0;
    move(bus.pan.pan, pan * 0.83, now);
    move(bus.input.gain, (floor + (1 - floor) * near(r, radius)) * (1 - 0.59 * occlusion), now);
    move(
      bus.lp.frequency,
      Math.min(
        this.ctx.sampleRate * 0.47,
        (1060 + 13400 * near(r, radius * 1.32) ** 1.8) * (1 - 0.845 * occlusion),
      ),
      now,
      0.091,
    );
  }

  // Each 480 ms slot is a separate recorded contact. Trigger on touchdown
  // rather than running an unrelated footsteps loop under the scene.
  footsteps(t, people, camera) {
    const bank = this.field.effects.boots;
    if (!people || !bank || !camera) return;
    const ear = camera.position;
    if (ear.y < 19.24 || ear.y > 29.4 || Math.abs(ear.x) > 51 || Math.abs(ear.z) > 138) return;
    for (const person of people) {
      const w = person.motion;
      if (!w || Math.abs(w.x - ear.x) > 9 || Math.abs(w.z - ear.z) > 9) continue;
      const step = w.moving && w.fraction >= 0.882;
      const tool = !w.moving && w.reach > 0.8;
      const old = person.heard;
      const fresh = old && t - old.time > 0 && t - old.time < 0.118;
      const play =
        fresh && ((step && (!old.step || old.swing !== w.swing)) || (tool && !old.tool && t - old.toolAt > 1.38));
      person.heard = { time: t, step, swing: w.swing, tool, toolAt: play && tool ? t : (old?.toolAt ?? -2) };
      if (!play) continue;
      const p = step ? w.feet[w.swing === 1 ? 1 : 0] : null;
      delta
        .set(p ? p.x : 0.47, p ? 0 : 0.53, p ? p.z : 0.09)
        .applyMatrix4(person.base)
        .sub(ear);
      const r = delta.length();
      if (r > 9) continue;
      const ctx = this.ctx,
        now = ctx.currentTime;
      const source = ctx.createBufferSource(),
        gain = ctx.createGain(),
        pan = ctx.createStereoPanner();
      const slot = tool
        ? 6 + Math.floor(this.random() * 2)
        : (person.i + (w.swing > 0 ? 3 : 0) + Math.floor(this.random() * 3)) % 6;
      source.buffer = bank;
      source.playbackRate.value = (tool ? 0.86 : person.rate) * (0.946 + 0.112 * this.random());
      const attenuation = (1 - (r / 9) ** 2) ** 2 / Math.hypot(1, r / 2.43);
      const level = tool ? 0.222 : 0.13 + 0.31 * w.pace;
      gain.gain.value = attenuation * level * (0.86 + 0.23 * this.random());
      pan.pan.value = (0.89 * delta.dot(right)) / Math.max(r, 0.3);
      source.connect(pan).connect(gain);
      this.trackShot(source, gain, { input: this.mix });
      source.start(now, slot * 0.48, 0.47);
    }
  }
  // Listen for water climbing the stem relative to the heaving, pitching hull.
  // Measure excursion from a trough, so small ripples can't retrigger the slam.
  bowContact(t, dt, level, speed, submerged) {
    const prev = this.lastBow;
    this.lastBow = level;
    if (prev == null || !(dt > 0 && dt < 0.17) || submerged || speed < 0.12) {
      this.trough = level;
      this.struck = false;
      this.nextCrest = t;
      return;
    }
    if (level < prev) {
      if (this.struck) this.trough = level;
      this.trough = Math.min(level, this.trough);
      this.struck = false;
      return;
    }
    const velocity = (level - prev) / dt;
    if (this.struck || level - this.trough < 0.22 || velocity < 0.35 || t < this.nextCrest) return;
    this.struck = true;
    const load = clamp((speed - 0.12) / 0.88);
    const force = clamp((velocity - 0.35) / 1.15);
    this.nextCrest = t + 1.65 + force * 0.54;
    const hit = (clip, volume, rate, delay) => {
      if (!clip) return;
      const source = this.ctx.createBufferSource();
      source.buffer = clip;
      source.playbackRate.value = rate;
      const gain = this.ctx.createGain();
      gain.gain.value = volume * Math.sqrt(load);
      source.connect(gain);
      const at = this.ctx.currentTime + delay;
      this.trackShot(source, gain, this.front, at);
      source.start(at);
    };
    const { contact, spray } = this.field.effects;
    // Heavy entries have a deeper thump, followed by a shorter, brighter sheet of spray.
    if (force > 0.1) hit(contact, 0.47 * force, 1.09 - 0.21 * force, 0);
    hit(spray, 0.16 + 0.29 * force, 0.89 + 0.21 * force + 0.05 * clamp(level, -1, 1), 0.08 + 0.17 * force);
  }

  update(t, power, dist, event, paused, op, camera, jet, bowLevel = 0, people, tug, submerged, spots = []) {
    if (!this.enabled) return;
    this.gate(paused);
    if (paused) return;
    const now = this.ctx.currentTime;
    if (!this.voice && this.nextVoice.length && now >= this.nextAt) this.advanceVoice();
    const talking = this.preview || !!this.voice?.node;
    // Keep the sea from surging in short gaps between consecutive speakers.
    const bedLevel = talking ? (op?.power > 0.1 ? 0.23 : 0.38) : this.nextVoice.length ? 0.57 : 1;
    move(this.mix.gain, bedLevel, now, talking ? 0.038 : 0.34);
    const layer = (node, gain, speed = 1, freq = 0, tau = 0.085) => {
      move(node.amp.gain, gain, now, tau);
      move(node.src.playbackRate, speed, now, 0.1);
      if (freq) move(node.filter.frequency, freq, now, 0.065);
    };
    if (camera) right.set(1, 0, 0).applyQuaternion(camera.quaternion);
    this.shafts(submerged, op?.speed || 0, camera, right, bedLevel, now);
    const jetPos = jet?.position || cat;
    const rotor = op?.inspect ? !op.parked && jet?.userData?.rotorModel : op?.guard?.type;
    const rotorPos = op?.inspect ? jetPos : op?.guard?.position;
    if (rotor && rotorPos)
      this.place(this.rotor, rotorPos, camera, now, 42, 0.001, screened(camera?.position, rotorPos));
    const tracer = op?.inspect && !op.parked && op.type === 'E1';
    const hawkeye = op?.inspect && !op.parked && op.type === 'E2';
    const skyraider = op?.inspect && !op.parked && op.type === 'A1';
    if (tracer) nozzle.set(0, 1.956, -4.253);
    else if (op?.type === 'S3') nozzle.set(0, 1.92, -0.812);
    else if (skyraider) nozzle.set(0, 2.59, -5.665);
    else if (hawkeye) nozzle.set(0, 2.77, -4.75);
    else nozzle.set(0, 1.45, 5.3);
    if (jet) nozzle.applyQuaternion(jet.quaternion);
    const aft = camera
      ? clamp(0.5 + (0.5 * delta.copy(camera.position).sub(jetPos).normalize().dot(nozzle)) / 5.49)
      : 0.5;
    nozzle.add(jetPos);
    const trap = op?.mode === 'trap',
      launch = op?.mode === 'launch';
    const dropping = !!op?.drop,
      falling = dropping && op.impact < 0;
    if (falling) {
      const age = op.elapsed - op.drop.t;
      round.copy(op.drop.p).addScaledVector(op.drop.velocity, age);
      round.y -= 4.905 * age * age;
    } else if (dropping) {
      round.copy(op.hit);
      round.z += op.drop.drift * op.impact;
    } else round.copy(jetPos);
    const ear = camera?.position;
    const { inside, deck, water, ship } = listenerSpace(ear);
    const blocked = screened(ear, nozzle);
    move(this.reflections.send, 0.46 * inside, now, 0.115);
    move(this.reflections.reflect, 0.29 * deck + 0.04 * ship, now, 0.11);
    if (tug) {
      const location = tug.moving.position;
      const load = clamp(Math.abs(tug.speed) / 1.64);
      const r = ear ? location.distanceTo(ear) : 0;
      const hear = (1 - clamp((r - 17) / 49)) * (1 - 0.71 * inside);
      this.place(this.tractor, location, camera, now, 5.4, 0, screened(ear, location));
      layer(this.diesel, (0.34 + 0.2 * load) * hear, 0.82 + 0.64 * load + 0.009 * Math.sin(5.82 * t), 0, 0.155);
      layer(this.tread, 0.063 * load * hear, 0.94 + load * 0.32, 407 + 415 * load, 0.16);
    } else {
      layer(this.diesel, 0);
      layer(this.tread, 0);
    }
    this.place(this.engine, nozzle, camera, now, 61, 0.019, blocked);
    this.place(this.payload, round, camera, now, 84, 0.11);
    // Place metal rattles at a secured aircraft beside the active station.
    const station = trap ? wire : cat;
    let closest = Infinity;
    hardwarePoint.copy(station);
    for (const spot of spots) {
      const d = (spot.x - station.x) ** 2 + (spot.z - station.z) ** 2;
      if (d < closest) {
        closest = d;
        hardwarePoint.set(spot.x, station.y, spot.z);
      }
    }
    this.place(this.lashings, hardwarePoint, camera, now, 31, 0.013, screened(ear, hardwarePoint));
    this.place(this.track, trap ? wire : cat, camera, now, 85, 0.068, 0.64 * inside);
    this.place(this.ship, bridge, camera, now, 180, op?.mode === 'scram' ? 0.63 : 0.1);
    this.place(this.front, bow, camera, now, 89, 0.15, screened(ear, bow) * 0.83);
    this.place(this.wake, stern, camera, now, 101, 0.14, screened(ear, stern) * 0.78);
    this.place(this.apron, flightDeck, camera, now, 84, 0.032, inside);
    this.place(this.machines, hangar, camera, now, 128, 0.09, 0.76 * screened(ear, hangar));
    if (op) this.events(op);
    this.footsteps(t, people, camera);
    const moving = launch || trap;
    const dt = t - this.time,
      dr = dist - this.distance;
    const radial = moving && dt > 0 && dt < 0.23 && Math.abs(dr) < 120 * dt ? dr / dt : 0;
    const doppler = 343 / (343 + clamp(radial, -83, 93));
    this.time = t;
    this.distance = dist;
    const speed = (op?.speed ?? 12.346) / 12.346;
    const flight = launch
      ? clamp((op.elapsed - 3.4) / 2.05)
      : trap
        ? 1 - clamp((op.elapsed - 9.56) / 2.4) * (op.hookAt != null && !op.waveoff ? 1 : 0)
        : 0;
    const wind = 0.055 + 0.016 * Math.sin(t * 0.82) + 0.013 * Math.sin(t * 0.31);
    layer(this.wind, (wind + 0.058 * flight + 0.012 * speed) * (1 - 0.89 * inside), 0.77 + 0.41 * flight);
    const runup = clamp(0.5 + 0.49 * bowLevel);
    const recorded = this.field.loops;
    if (recorded.plates) {
      const strain = launch
        ? clamp((op.elapsed - 0.23) * 1.8) * clamp((5.6 - op.elapsed) / 1.9)
        : trap && !op.waveoff
          ? clamp((op.elapsed - 9.36) * 6) * clamp((13.2 - op.elapsed) / 2.1)
          : 0;
      layer(
        recorded.plates,
        (0.046 + 0.053 * inside + 0.024 * deck) * speed + 0.42 * strain,
        0.72 + 0.13 * speed + 0.24 * strain,
      );
    }
    // The bow lifts in a swell, exposes the entry, then meets the next
    // crest. Couple its transient to the same pressure history as the spray.
    const rise = dt > 0 && dt < 0.17 ? clamp(((bowLevel - (this.lastBow ?? bowLevel)) / dt) * 0.38) : 0;
    this.bowContact(t, dt, bowLevel, speed, submerged);
    const wakeSpeed = Math.sqrt(speed);
    if (recorded.bow)
      layer(
        recorded.bow,
        (0.098 + 0.398 * wakeSpeed) * (0.74 + 0.38 * runup + 0.42 * rise) * (0.77 + 0.58 * water),
        0.575 + 0.14 * speed + 0.045 * runup,
        0,
        0.092,
      );
    if (recorded.wake)
      layer(recorded.wake, (0.027 + 0.452 * speed) * (0.84 + 0.41 * water), 0.8 + 0.156 * speed, 0, 0.69);
    if (recorded.room)
      layer(recorded.room, (0.138 + 0.52 * inside) * (0.28 + 0.72 * wakeSpeed), 0.74 + 0.21 * speed, 0, 0.57);
    if (recorded.deck)
      layer(
        recorded.deck,
        op?.mode === 'flag' || op?.mode === 'scram' || staticDisplay(op)
          ? 0
          : (0.109 + 0.202 * deck) * (0.74 + 0.12 * Math.sin(t * 0.62) + 0.13 * Math.cos(t * 0.32)),
        0.98 + 0.018 * Math.sin(t * 0.36),
      );
    layer(
      this.surf,
      (0.027 + 0.144 * speed) * (0.62 + 0.63 * runup + 0.42 * rise) * (recorded.bow ? 0.28 : 1),
      0.76 + 0.11 * speed + 0.1 * runup,
    );
    layer(this.foam, (0.017 + 0.146 * speed) * (recorded.wake ? 0.27 : 1), 0.78 + 0.116 * speed, 0, 0.65);
    layer(this.hum, (0.058 + 0.117 * inside) * speed, 0.83 + 0.24 * speed, 78 * speed);
    const running =
      op?.mode !== 'flag' &&
      op?.mode !== 'scram' &&
      !staticDisplay(op) &&
      !hawkeye &&
      !skyraider &&
      !tracer &&
      !(op?.inspect && rotor);
    const hup = rotor === 'HUP',
      king = rotor === 'SH3',
      hawk = rotor === 'SH60' || rotor === 'HH60';
    const guardLevel = op?.inspect ? 1 : 0.76;
    // Field takes have native blade rates, with the pressure layer keyed
    // to the visual shafts. RPMs are illustrative cruise settings.
    layer(this.tandem, hup ? 0.385 * guardLevel : 0, (318 * 3) / (60 * 16));
    layer(
      this.rotorClap,
      guardLevel * (king ? (recorded.seaking ? 0.132 : 0.31) : hawk ? (recorded.seahawk ? 0.097 : 0.31) : 0),
      king ? (203 * 5) / (60 * 16) : (258 * 4) / (60 * 16),
    );
    if (recorded.seaking) layer(recorded.seaking, king ? 0.655 * guardLevel : 0);
    if (recorded.seahawk) layer(recorded.seahawk, hawk ? 0.687 * guardLevel : 0);
    layer(this.tracerL, tracer ? 0.176 : 0);
    layer(this.tracerR, tracer ? 0.173 : 0, 18.125 / 18);
    if (recorded.skyraider)
      layer(recorded.skyraider, skyraider ? 0.235 : tracer ? 0.168 : 0, tracer ? 0.964 : 1.16);
    layer(this.radial, skyraider ? (recorded.skyraider ? 0.235 : 0.3) : 0);
    const earlyProp = jet?.name?.startsWith('E2early');
    if (recorded.hawkeye) layer(recorded.hawkeye, hawkeye ? 0.82 : 0, earlyProp ? 0.86 : 1);
    layer(this.props, hawkeye ? (recorded.hawkeye ? 0.12 : 0.164) : 0, earlyProp ? 0.93 : 1.52);
    const throttle = running ? power : 0;
    const p = clamp((throttle - 0.09) / 0.91);
    const recordedPass =
      launch && (this.played.has('catapult') || this.played.has('shuttle'))
        ? clamp((op.elapsed - 0.92) / 1.04) * clamp((6.82 - op.elapsed) / 2.44)
        : trap && this.played.has('final')
          ? clamp((op.elapsed - 3.58) / 2.55) * clamp((10.2 - op.elapsed) / 1.31)
          : 0;
    const exhaust =
      (0.54 + 0.67 * aft) *
      (dropping ? 1 - 0.87 * clamp((op.elapsed - op.drop.t) / 0.78) : 1) *
      (1 - 0.46 * recordedPass);
    const climb = launch && op.elapsed > 5.2 ? clamp((op.elapsed - 5.2) * 1.9) : 0;
    // Each airframe has a different tonal balance. Preserve unprocessed
    // interview voices and reserve the reheat bed for twin-engine fighters.
    const dry = ['A7', 'A4', 'A6', 'EA6', 'S3'].includes(op?.type);
    const pitch =
      {
        S3: 0.886,
        F18C: 1.051,
        A6: 1.088,
        EA6: 1.092,
        A4: 1.23,
        F8: 1.069,
        RF8: 1.091,
        A5: 0.966,
        A7: 0.903,
        F4: 1.15,
        F14: 0.871,
      }[op?.type] ?? 1;
    const spool = (0.59 + 0.6 * throttle) * doppler * pitch;
    const voice = profiles[op?.type];
    const jetLevel = running && voice ? (0.092 + 0.35 * p ** 0.86) * exhaust : 0;
    if (recorded.turbo) layer(recorded.turbo, jetLevel * (voice?.[0] ?? 0) * (1.35 - 0.62 * aft), spool);
    if (recorded.tomcat)
      layer(recorded.tomcat, jetLevel * (voice?.[1] ?? 0) * 1.54, (0.74 + 0.35 * throttle) * doppler * pitch);
    if (recorded.hornet)
      layer(
        recorded.hornet,
        jetLevel * (voice?.[2] ?? 0) * (0.59 + 0.64 * aft),
        (0.71 + 0.32 * throttle) * doppler * pitch,
      );
    const vent = event === 'steam' && launch ? 1 + 0.12 * Math.sin(op.elapsed * 27) : 1;
    const burnerPulse = launch ? 1 + 0.26 * Math.exp(-((op.elapsed - 2.88) ** 2) / 0.36) : 1;
    layer(this.jet, running ? (0.062 + 0.174 * throttle) * (1.23 - 0.54 * aft) * exhaust : 0, spool);
    layer(
      this.run,
      (0.15 * p + 0.4 * p ** 1.7) * exhaust * (dry ? 1.08 : 1),
      pitch * (0.69 + 0.32 * throttle + 0.05 * climb) * doppler,
    );
    layer(
      this.burn,
      (0.22 * p + 0.35 * p ** 2.8) * exhaust * vent * burnerPulse * (dry ? 0 : 1),
      (0.81 + 0.33 * throttle) * doppler,
    );
    layer(
      this.whine,
      (0.04 + 0.42 * throttle) * (1.21 - 0.59 * aft) * (running ? 1 : 0),
      1,
      (672 + 1290 * throttle) * doppler * pitch,
    );
    const fall = falling ? clamp((op.elapsed - op.drop.t) / op.drop.flight) : 0;
    layer(
      this.whistle,
      falling ? (0.27 + 0.64 * fall) * (dry ? 0.5 : 1) : 0,
      1,
      (1310 - 719 * fall + Math.sin(17 * t) * 24) * (dry ? 1.31 : 1),
      0.042,
    );
    layer(this.slipstream, falling ? 0.132 + 0.208 * fall : 0, 1.58 + 0.39 * fall, 0, 0.036);
  }
}
