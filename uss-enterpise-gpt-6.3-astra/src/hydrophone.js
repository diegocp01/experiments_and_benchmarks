import { rand, clamp, V } from './kit.js';
import { advance, bladeCount } from './screws.js';

// Twelve shaft turns in six seconds. Periodic components meet at the
// seam. Different screw tracks start at different noise offsets.
function shaftNoise(ctx) {
  const rate = 24000,
    sample = ctx.createBuffer(1, rate * 6, rate);
  const d = sample.getChannelData(0);
  const rng = rand(658601);
  const tau = 2 * Math.PI;
  let flow = 0,
    low = 0,
    high = 0,
    wash = 0,
    near = 0,
    pop = 0,
    deep = 0;
  const imbalance = [0.93, 1.046, 0.97, 1.035, 1.07];
  for (let i = -3000; i < d.length; i++) {
    const turn = (i * 2) / rate,
      blade = turn * bladeCount;
    const phase = tau * blade,
      shaft = tau * turn;
    const a = 2 * rng() - 1,
      b = 2 * rng() - 1;
    // Pressure increases and collapses behind each blade. Let a shaft
    // revolution modulate the individual bursts of broadband noise.
    flow += 0.007 * (b - flow);
    const periodic = 0.52 + 0.32 * Math.cos(phase + 0.48 * flow) + 0.125 * Math.cos(phase * 2 - 0.31);
    const weight = imbalance[((Math.round(blade) % bladeCount) + bladeCount) % bladeCount];
    const pulse = periodic * weight;
    low += 0.027 * (a - low);
    deep += 0.011 * (low - deep);
    high += 0.34 * (b - high);
    wash += 0.088 * (high - wash);
    near += 0.63 * (b - near);
    pop *= 0.928;
    if (rng() < 0.017 * pulse) pop += 0.75 + 0.45 * rng();
    const ring =
      0.016 * Math.sin(shaft * 34 + 0.27 * Math.sin(shaft)) +
      0.02 * Math.sin(phase * 5) +
      0.015 * Math.sin(phase * 9 + 0.34 * Math.sin(shaft * 2)) +
      0.008 * Math.cos(phase * 19);
    const pressure =
      1.24 * (low - deep) * (0.79 + 0.54 * pulse) +
      1.3 * deep +
      0.058 * Math.sin(phase * 4 + 0.34 * Math.sin(shaft));
    const hiss = 0.25 * (wash - flow) + 0.132 * (high - wash) + (0.049 * pop + 0.015) * (near - high);
    if (i >= 0) d[i] = Math.tanh(1.67 * (pressure + ring + hiss * (0.31 + 1.31 * pulse)));
  }
  return sample;
}

export function shaftMixer(ctx, mix, output, move) {
  const muffled = ctx.createBiquadFilter(),
    air = ctx.createGain();
  muffled.type = 'lowpass';
  muffled.Q.value = -1;
  // A parallel dry path avoids altering the original deck recordings.
  const below = ctx.createGain();
  below.gain.value = 0;
  muffled.frequency.value = 368;
  mix.connect(muffled).connect(below).connect(output);
  mix.connect(air).connect(output);
  const immersion = ctx.createGain();
  immersion.gain.value = 0;
  immersion.connect(output);
  let tracks = null;
  const relative = new V();
  function update(gear, speed, camera, right, level, now) {
    const dive = !!gear;
    move(air.gain, dive ? 0 : 1, now, 0.074);
    move(below.gain, dive ? 0.42 : 0, now, 0.11);
    move(immersion.gain, dive ? level : 0, now, 0.105);
    if (!dive) return;
    if (!tracks) {
      const buf = shaftNoise(ctx);
      tracks = gear.screws.map((s, i) => {
        const src = ctx.createBufferSource(),
          pan = ctx.createStereoPanner(),
          lp = ctx.createBiquadFilter(),
          level = ctx.createGain();
        src.buffer = buf;
        src.loop = true;
        lp.type = 'lowpass';
        lp.Q.value = -1;
        src.connect(lp).connect(level).connect(pan).connect(immersion);
        level.gain.value = 0;
        const start = ((-s.rotation.z * gear.shafts[i].side) / (2 * Math.PI) + 1 + i * 2) / 2;
        src.start(0, start);
        return { src, pan, lp, level };
      });
    }
    const rate = clamp(speed / 15.4333);
    for (const [i, k] of tracks.entries()) {
      const d = relative.copy(gear.screws[i].position).sub(camera.position).length();
      const attenuation = 1 / Math.hypot(1, d / 22);
      const dir = relative.dot(right) / Math.max(0.4, d);
      move(k.pan.pan, clamp(dir * 0.73, -1, 1), now, 0.034);
      move(k.level.gain, (0.22 * rate ** 0.66 + 0.16 * rate ** 2) * attenuation, now, 0.042);
      move(k.lp.frequency, 336 + rate * (535 + 4200 * attenuation), now, 0.102);
      move(k.src.playbackRate, speed / (advance * 2), now, 0.039);
    }
  }
  return update;
}
