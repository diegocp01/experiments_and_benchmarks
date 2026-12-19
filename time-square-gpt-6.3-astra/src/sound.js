import city from './assets/city.mp3';
import traffic from './assets/traffic.mp3';
import collapse from './assets/collapse.mp3';
import magma from './assets/magma.mp3';
import boil from './assets/boil.mp3';
import {STILL} from './game.js';

// A tiny, gesture-unlocked Web Audio score. All scheduling uses audio time;
// the game loop only fills a short lookahead. No timers or audio downloads.
const step = 60 / 138 / 2;
const pitch = n => 440 * 2 ** ((n - 69) / 12);
const changes = [
  [38, 53, 57, 62, 64], [34, 53, 58, 62, 65],
  [31, 50, 55, 58, 62], [36, 52, 55, 60, 62],
  [38, 53, 57, 62, 65], [34, 53, 58, 62, 65],
  [31, 50, 55, 58, 62], [33, 52, 57, 61, 64],
];
const anthem = [
  [34, 53, 58, 62, 65], [36, 55, 60, 64, 67],
  [38, 54, 57, 62, 66], [38, 54, 57, 62, 69],
];

export function sound() {
  let ctx, master, mix, echo, noise, rotor, fire, rain;
  const clips={},beds={};
  let perspective=NaN,balance=NaN,impact;
  // Decode while the city loads, so the fracture has no network or decode lag.
  async function prepare(){
    const Decoder=window.OfflineAudioContext||window.webkitOfflineAudioContext;
    if(!Decoder)return;
    const decoder=new Decoder(2,1,48000);
    await Promise.all(Object.entries({city,traffic,collapse,magma,boil}).map(async ([key,bytes])=>{
      try{clips[key]=await decoder.decodeAudioData(bytes.slice().buffer)}
      catch(err){console.warn('Could not decode '+key,err)}
    }));
    // Where autoplay is restricted the context waits for a pointer gesture.
    start(false);
  }
  function bed(name,speed,offset){
    if(!clips[name])return;
    const track=ctx.createBufferSource(),amp=ctx.createGain(),pan=ctx.createStereoPanner();
    track.buffer=clips[name];track.loop=true;track.playbackRate.value=speed;
    amp.gain.value=0;track.connect(amp).connect(pan).connect(mix);
    track.start(ctx.currentTime,offset);
    beds[name]={amp:amp.gain,pan:pan.pan};
  }
  function ambience(time,cityView,progress,yaw){
    const angle=Math.sin(yaw);
    if(!Number.isFinite(perspective)||Math.abs(angle-perspective)>.01){
      perspective=angle;
      beds.city?.pan.setTargetAtTime(-.37*angle,time,.08);
      beds.traffic?.pan.setTargetAtTime(.43*angle,time,.08);
    }
    const depth=cityView?-1:Math.floor(progress*50)/50;
    if(depth===balance)return;
    balance=depth;
    const heat=cityView?0:1-.82*depth;
    beds.city?.amp.setTargetAtTime(cityView?6.9:0,time,.085);
    beds.traffic?.amp.setTargetAtTime(cityView?6.1:0,time,.13);
    beds.magma?.amp.setTargetAtTime(heat*2.25,time,.45);
    beds.boil?.amp.setTargetAtTime(heat*.33,time,.73);
    rain.gain.setTargetAtTime(cityView?.023:0,time,.15);
  }
  let muted = false, mode = 'ready', next = 0, beat = 0, windLevel = 0;
  const voices = new Map();

  function volume() {
    if (!ctx) return;
    const now = ctx.currentTime;
    const quiet = muted || mode === 'paused' || document.hidden;
    master.gain.cancelScheduledValues(now);
    master.gain.setTargetAtTime(quiet ? 0 : .68, now, .008);
  }
  function mute(value) {
    muted = !!value;
    volume();
  }
  function start(resume=true) {
    if (!ctx) {
      const Audio = window.AudioContext || window.webkitAudioContext;
      if (!Audio) return;
      try { ctx = new Audio({ latencyHint: 'interactive' }); } catch { return; }
      master = ctx.createGain();
      master.gain.value = 0;
      const limit = ctx.createDynamicsCompressor();
      limit.threshold.value = -15;
      limit.knee.value = 8;
      limit.ratio.value = 6;
      limit.attack.value = .004;
      limit.release.value = .15;
      mix = ctx.createBiquadFilter();
      mix.type = 'highpass';
      mix.frequency.value = 31;
      mix.connect(limit).connect(master).connect(ctx.destination);
      echo = ctx.createDelay();
      echo.delayTime.value = step * 1.5;
      const wet = ctx.createGain();
      wet.gain.value = .23;
      echo.connect(wet).connect(mix);

      // White noise for steam, footsteps and snare. A second noisy pulse
      // train with blade harmonics provides the helicopter's rotor wash.
      const sr = ctx.sampleRate;
      noise = ctx.createBuffer(1, sr * 2, sr);
      rotor = ctx.createBuffer(1, sr * 2, sr);
      const samples = noise.getChannelData(0);
      const wash = rotor.getChannelData(0);
      let brown = 0;
      for (let i = 0; i < samples.length; i++) {
        const t = i / sr, phase = t * 2 * Math.PI;
        samples[i] = Math.random() * 2 - 1;
        brown = .965 * brown + samples[i] * .14;
        const blade = Math.exp(-5 * ((t * 12) % 1));
        wash[i] = (.12 + blade) * (brown + .37 * Math.sin(phase * 72)
          + .11 * Math.sin(phase * 145) + .04 * samples[i]);
      }
      // Continuous, filtered low wind bed. The gain is driven by play state.
      const wind = ctx.createBufferSource();
      wind.buffer = noise;
      wind.loop = true;
      const band = ctx.createBiquadFilter();
      band.type = 'lowpass';
      band.frequency.value = 175;
      fire = ctx.createGain();
      fire.gain.value = 0;
      wind.connect(band).connect(fire).connect(mix);
      wind.start();
      // A separate wide band of rain fades as the pavement heats up.
      const drops=ctx.createBufferSource(),hiss=ctx.createBiquadFilter();
      drops.buffer=noise;drops.loop=true;
      hiss.type='bandpass';hiss.frequency.value=2650;hiss.Q.value=.55;
      rain=ctx.createGain();rain.gain.value=0;
      drops.connect(hiss).connect(rain).connect(mix);
      drops.start();
      // The locations drift relative to one another instead of repeating in sync.
      bed('city',1,0);bed('traffic',.945,3.78);
      bed('magma',.89,0);bed('boil',.78,1.72);
      document.addEventListener('visibilitychange', volume);
      volume();
    }
    if (resume && ctx.state !== 'running') ctx.resume().catch(() => {});
  }

  // For noise voices the pitch sweeps the center frequency of a bandpass.
  function voice(at, kind, from, to, level, length,
                 { attack = .006, hold = 0, cut = 0, pan = 0, send = false } = {}) {
    const sample = kind === 'noise' || kind === 'rotor';
    const src = sample ? ctx.createBufferSource() : ctx.createOscillator();
    const amp = ctx.createGain();
    let end = src, param;
    if (sample) {
      src.buffer = kind === 'rotor' ? rotor : noise;
      src.loop = true;
      const band = ctx.createBiquadFilter();
      band.type = kind === 'rotor' ? 'lowpass' : 'bandpass';
      band.Q.value = .74;
      param = band.frequency;
      end = src.connect(band);
    } else {
      src.type = kind;
      param = src.frequency;
      if (cut) {
        const low = ctx.createBiquadFilter();
        low.type = 'lowpass';
        low.frequency.setValueAtTime(cut, at);
        low.frequency.exponentialRampToValueAtTime(cut * .32, at + length);
        end = src.connect(low);
      }
    }
    param.setValueAtTime(from, at);
    if (to !== from) param.exponentialRampToValueAtTime(to, at + length * .8);
    if (pan && ctx.createStereoPanner) {
      const stereo = ctx.createStereoPanner();
      stereo.pan.value = pan;
      end = end.connect(stereo);
    }
    const g = amp.gain;
    g.setValueAtTime(0, at);
    g.linearRampToValueAtTime(level, at + attack);
    if (hold > attack) g.linearRampToValueAtTime(level * .8, at + hold);
    g.exponentialRampToValueAtTime(.0001, at + length);
    end.connect(amp).connect(mix);
    if (send) amp.connect(echo);
    voices.set(src, g);
    src.onended = () => { voices.delete(src); src.disconnect(); amp.disconnect(); };
    if (sample) src.start(at, Math.random() * 1.8);
    else src.start(at);
    src.stop(at + length + .01);
  }
  function clear(now) {
    for (const [src, g] of voices) {
      if (g.cancelAndHoldAtTime) g.cancelAndHoldAtTime(now);
      else {
        const level = g.value;
        g.cancelScheduledValues(now);
        g.setValueAtTime(level, now);
      }
      g.linearRampToValueAtTime(0, now + .015);
      src.stop(now + .02);
    }
    voices.clear();
  }

  function phrase(at, n, p, victory) {
    const i = n % 8, bar = Math.floor(n / 8);
    const chord = victory ? anthem[bar] : changes[bar % changes.length];
    const bass = pitch(chord[0]);
    const lift = victory || p > .55;
    if (i === 0) {
      // Wide, slow chords sit behind a dry, syncopated bassline.
      for (let j = 1; j <= 3; j++) {
        const f = pitch(chord[j]);
        voice(at, 'sawtooth', f * .997, f * 1.004, victory ? .048 : .023, 2.1,
          { attack: victory ? .04 : .25, hold: 1.15, cut: victory ? 3300 : 950 + p * 900, pan: (j - 2) * .6 });
      }
    }
    if (i === 0 || i === 4 || (lift && i % 2 === 0)) {
      voice(at, 'sine', 152, 39, .24, .245, { attack: .002 });
      voice(at, 'noise', 2200, 500, .04, .055);
    }
    if (i === 4 || (lift && i === 2)) {
      voice(at, 'noise', 3100, 1200, .09, .22, { send: true });
      voice(at, 'triangle', 185, 110, .074, .115);
    }
    if (i % 2 && (p > .12 || victory)) {
      voice(at, 'noise', 8100, 5700, .025 + .02 * p, .09, { pan: i < 4 ? -.4 : .4 });
    }
    if (i !== 2 && i !== 6) {
      const f = bass * (i === 3 || i === 7 ? 2 : 1);
      voice(at, 'sawtooth', f, f, .097, .34, { cut: 380 + 640 * p, hold: .07 });
    }
    if (victory) {
      const note = [74, 0, 77, 0, 81, 77, 0, 74, 79, 0, 84, 0, 83, 0, 79, 0,
                    81, 0, 86, 0, 90, 0, 0, 0, 86][n];
      if (note) {
        const f = pitch(note);
        voice(at, 'triangle', f, f, .107, n === 24 ? 1.9 : .86, { attack: .01, hold: .16, send: true });
        voice(at, 'sine', f * 2, f * 2, .025, .65, { send: true });
      }
    } else if ((p > .25 && i % 2) || p > .76) {
      const f = pitch(chord[[1, 3, 2, 4, 3, 2, 4, 2][i]] + 12);
      voice(at, 'triangle', f, f, .044, .35, { send: true, pan: i < 4 ? .35 : -.35 });
    }
  }

  function transition(to) {
    if (to === mode) return;
    const t = ctx.currentTime;
    clear(t);
    mode = to;

    volume();
    next = t + .02;
    beat = 0;
    if (to === 'dead') {
      voice(t, 'sawtooth', 205, 31, .19, .9, { cut: 1450, send: true });
      voice(t, 'noise', 800, 4400, .21, 1.25, { attack: .045 });
    } else if (to === 'won') {
      voice(t, 'noise', 650, 6500, .15, 1.9, { attack: .09 });
      voice(t + .4, 'rotor', 390, 2300, .53, 12, { attack: 2.3, hold: 7, pan: -.2 });
      for (const offset of [1.25, 2.52, 3.8, 4.22, 5.15]) {
        voice(t + offset, 'noise', 310, 95, .33, 1.23, { send: true });
        voice(t + offset, 'noise', 6500, 1100, .036, .6);
      }
    }
  }
  function event(name, value = 0) {
    if (!ctx) return;
    const t = ctx.currentTime;
    switch (name) {
      case 'axle': {
        // Short metallic crunch, then steam as trapped water flashes.
        const {pan,level}=value;
        voice(t,'noise',410,91,.24*level,.34,{attack:.011,pan});
        voice(t,'triangle',118,39,.11*level,.3,{pan});
        voice(t+.032,'noise',4750,1050,.094*level,.69,{attack:.061,pan,send:true});
        break;
      }
      case 'rumble':
        if(ctx.state!=='running')break;
        if(clips.collapse){
          impact=ctx.createBufferSource();
          impact.buffer=clips.collapse;
          const level=ctx.createGain();level.gain.value=1.16;
          impact.connect(level).connect(mix);
          impact.start(t);
        }
        // Small sharp chips follow the main impact across the stereo field.
        for(let k=0;k<17;k++){
          const moment=.095+k*k*.0056;
          voice(t+moment,'noise',3800-k*105,330+k*43,.094/(1+.09*k),.14+.03*(k%4),
            {attack:.002,pan:.82*Math.sin(k*5.4)});
        }
        voice(t, 'noise', 70, 340, .20, 1.98, {attack:.8, hold:1.33});
        voice(t, 'sine', 37, 60, .09, 1.9, {attack:.48, hold:1.3});
        for(const at of [.33,.74,1.13,1.41]){
          voice(t+at, 'noise', 780, 91, .28, .56, {attack:.02, pan:Math.sin(at*8)});
          voice(t+at, 'sine', 95, 32, .095, .49);
        }
        break;
      case 'run': transition('playing'); break;
      case 'fail': transition('dead'); break;
      case 'win': transition('won'); break;
      case 'reset':
        if(mode==='ready')clear(t);
        impact?.stop(t);impact=null;balance=NaN;transition('ready');break;
      case 'jump':
        voice(t, 'noise', 460, 4100, .14, .38, { attack: .042 });
        voice(t, 'triangle', 145, 565, .086, .27, { send: true });
        break;
      case 'land': {
        const amount = Math.max(.42, Math.min(1, Math.abs(value) / 10));
        voice(t, 'sine', 145, 47, .29 * amount, .28);
        voice(t, 'noise', 2700, 440, .22 * amount, .15);
        voice(t + .046, 'triangle', 355, 277, .062 * amount, .155);
        break;
      }
      case 'shortcut':
        [74, 81, 86, 89].forEach((key, i) =>
          voice(t + i * .083, 'triangle', pitch(key), pitch(key), .095, .47, { send: true }));
        break;
    }
  }
  function tick(dt, elapsed, progress, state, intro=0, yaw=0) {
    if (!ctx) return;
    transition(state);
    if (mode === 'paused' || muted || document.hidden) return;
    const now = ctx.currentTime;
    const p = Math.max(0, Math.min(1, progress || 0));
    const playing = mode === 'playing';
    const cityView=mode==='ready'&&intro<STILL;
    ambience(now,cityView,p,yaw);
    const level = playing ? .19 - .15 * p : cityView ? .11 : .055;
    if (Math.abs(windLevel - level) > .005) {
      windLevel = level;
      fire.gain.setTargetAtTime(level, now, .22);
    }

    if (!playing && mode !== 'won') return;
    // Skip missed beats after a stall instead of stacking them in one frame.
    if (next < now - step) {
      const missed = Math.ceil((now - next) / step);
      next += missed * step;
      beat += missed;
    }
    while (next < now + .19 && (playing || beat < 32)) {
      phrase(Math.max(now, next), beat++, p, !playing);
      next += step;
    }
  }
  return { prepare, start, mute, event, tick };
}
