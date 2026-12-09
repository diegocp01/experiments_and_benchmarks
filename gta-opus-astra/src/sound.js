// The scene and the offline previews share recordings, spatial controls and landing detection.
// Each rider has an independently recorded cruise, throttle opening and loaded
// exhaust. Cue times are seconds in that rider's locally edited ElevenLabs take.
const engines = [
  { file: 'engines/125-two', idleEnd: 1.74, pull: 1.82, hold: 3.61, end: 4.49 },
  { file: 'engines/500-four', idleEnd: 2.31, pull: 2.39, hold: 2.84, end: 3.05 },
  { file: 'engines/80-trail', idleEnd: 1.93, pull: 2.01, hold: 2.95, end: 3.61 },
  { file: 'engines/450-four', idleEnd: .85, pull: .93, hold: 2.47, end: 3.38 },
  { file: 'engines/250-two', idleEnd: 1.50, pull: 1.58, hold: 2.54, end: 3.45 },
];
const recordings = [...engines.map(engine => engine.file), 'overpass-air', 'landing'];
const decodedByRate = new Map();
const clamp = (value, low, high) => Math.max(low, Math.min(high, value));
const fraction = value => value - Math.floor(value);

function loadRecordings(context) {
  const rate = context.sampleRate;
  if (!decodedByRate.has(rate)) {
    const load = async name => {
      const url = new URL('../assets/audio/' + name + '.mp3', import.meta.url);
      const response = await fetch(url);
      if (!response.ok) throw new Error('Could not load ' + name + ' audio (' + response.status + ')');
      const buffer = await context.decodeAudioData(await response.arrayBuffer());
      return [name, buffer];
    };
    const pending = Promise.all(recordings.map(load)).then(Object.fromEntries).catch(error => {
      decodedByRate.delete(rate); // A later user-initiated attempt can retry a failed load.
      throw error;
    });
    decodedByRate.set(rate, pending);
  }
  return decodedByRate.get(rate);
}

const clearance = wheel => Math.max(0, wheel.y-wheel.floor);

// Plain data: a frame can be saved with a video frame and mixed after rendering.
export function captureSoundFrame(bikes, camera) {
  camera.updateWorldMatrix(true, false);
  const m = camera.matrixWorld.elements;
  return bikes.map((bike, i) => {
    const { rear, front } = bike.dynamics;
    const x = .62*rear.x + .38*front.x - m[12];
    const y = .62*rear.y + .38*front.y + .24 - m[13];
    const z = .62*rear.z + .38*front.z - m[14];
    const distance = Math.hypot(x,y,z);
    return {
      seed: bike.o?.seed ?? i+1, time: bike.rideTime || 0, distance,
      pan: clamp((x*m[0]+y*m[1]+z*m[2])/Math.max(.5,distance), -.96,.96),
      speed: rear.angularSpeed*rear.radius, lift: bike.th || 0, maxLift: bike.amp,
      wheels: [[clearance(rear),rear.velocity],[clearance(front),front.velocity]],
    };
  });
}

// Model the exhaust at the bike first, then apply propagation to the camera.
function engineControls(sample, acceleration, liftRate, radialSpeed) {
  const { distance, lift } = sample;
  const cruise = clamp((sample.speed-2.5)/3 + .06*acceleration, 0, 1);
  const raised = clamp(lift / (sample.maxLift || .45), 0, 1);
  const throttle = clamp(raised + .24*liftRate, 0, 1);
  const receding = clamp(radialSpeed / 4.5, 0, 1);
  const distanceGain = 1 / (1 + (distance/12.5)**1.8);
  const gain = (.84 + .15*cruise) * distanceGain * (1-.20*receding);
  const cutoff = (1550 + 7900/(1+(distance/17)**2)) * (1-.24*receding);
  return { gain, cutoff, idleRate: .92+.18*cruise+.08*throttle,
    pullRate: .86+.17*throttle+.05*cruise, throttle };

}

function contactHistory() { return { ends: [{},{}], lastHit: -Infinity }; }

// Only an airborne tire making a new, descending contact produces a strike.
function observeEnd(history, index, gap, velocity, time, dt) {
  const end = history.ends[index];
  let strength = 0;
  if (end.gap !== undefined && dt > 0) {
    end.peak = Math.max(end.peak || 0, gap);
    if (gap < .0025 && end.peak > .008 && end.gap >= .0025) {
      const closing = Math.max(-end.velocity, -velocity, (end.gap-gap)/dt);
      if (closing > .20 && time-history.lastHit > .095) {
        strength = clamp(.19 + .47*closing + .60*Math.min(.18,end.peak), .24,1.12);
        history.lastHit = time;
      }
    }
  }
  if (gap < .0025) end.peak = 0;
  else end.peak = Math.max(gap, end.peak || 0);
  end.gap = gap; end.velocity = velocity;
  return strength;
}

function mixer(context, clips, firstFrame, start) {
  const bus = context.createDynamicsCompressor();
  bus.threshold.value = -11; bus.knee.value = 10; bus.ratio.value = 3.2; bus.release.value = .16;
  const master = context.createGain();
  master.gain.setValueAtTime(0,start); master.gain.linearRampToValueAtTime(.88,start+.009);
  bus.connect(master); master.connect(context.destination);
  const sources = new Set(), voices = [];
  const createSource = (clip, dest, time, offset, rate, loop, loopStart = 0, loopEnd = 0) => {
    const source = context.createBufferSource();
    source.buffer = clip; source.loop = loop; source.loopStart = loopStart; source.loopEnd = loopEnd; source.playbackRate.value = rate;
    source.connect(dest); sources.add(source);
    source.onended = () => { sources.delete(source); source.disconnect(); };
    source.start(time, offset); return source;
  };
  const ambience = context.createGain(); ambience.gain.value = .33; ambience.connect(bus);
  createSource(clips['overpass-air'], ambience, start, 0, 1, true);
  // One short concrete return. The street stays open at the sides.
  const reflection = context.createDelay(.08), reflectionTone = context.createBiquadFilter();
  const reflectionLevel = context.createGain();
  reflection.delayTime.value = .041;
  reflectionTone.type = 'lowpass'; reflectionTone.frequency.value = 1700;
  reflectionLevel.gain.value = .085;
  reflection.connect(reflectionTone); reflectionTone.connect(reflectionLevel); reflectionLevel.connect(bus);
  function openThrottle(v, time, alreadyRaised, rate) {
    const { clip, take } = v, layer = context.createGain();
    layer.gain.setValueAtTime(0,time); layer.gain.setTargetAtTime(1,time,.04);
    layer.connect(v.filter);
    const source = createSource(clip, layer, time, alreadyRaised ? take.hold : take.pull,
      rate, true, take.hold, take.end);
    source.addEventListener('ended', () => layer.disconnect(), {once:true});
    v.pull = { source, layer };
  }
  for (const s of firstFrame) {
    const e = engineControls(s, 0, 0, 0);
    const take = engines[s.seed-1], clip = clips[take.file];
    const filter = context.createBiquadFilter(), gain = context.createGain(), pan = context.createStereoPanner();
    filter.type = 'lowpass'; filter.Q.value = .65; filter.frequency.value = e.cutoff;
    gain.gain.value = e.gain; pan.pan.value = s.pan;
    filter.connect(gain); gain.connect(pan); pan.connect(bus); pan.connect(reflection);
    const idleGain = context.createGain(); idleGain.connect(filter);
    const alreadyRaised = s.lift > .035 && s.wheels[1][0] > .012;
    idleGain.gain.value = alreadyRaised ? .32 : 1;
    const phase = fraction(s.seed * .618 + .13);
    const idle = createSource(clip, idleGain, start, phase*take.idleEnd, e.idleRate, true, 0, take.idleEnd);
    const voice = {idle, idleGain, clip, take, pull:null, filter, gain, pan, speed:s.speed, lift:s.lift,
      acceleration:0, distance:s.distance, radialSpeed:0};
    if (alreadyRaised) openThrottle(voice,start,true,e.pullRate);
    voices.push(voice);
  }
  return {
    frame(samples, time, dt) {
      samples.forEach((s, i) => {
        const v = voices[i], blend = -Math.expm1(-dt * 9);
        const liftRate = dt > 0 ? (s.lift - v.lift) / dt : 0;
        if (dt > 0) {
          v.acceleration += (clamp((s.speed-v.speed)/dt, -3, 3) - v.acceleration) * blend;
          v.radialSpeed += (clamp((s.distance-v.distance)/dt, -18, 18) - v.radialSpeed) * blend;
        }
        const e = engineControls(s, v.acceleration, liftRate, v.radialSpeed);
        const doppler = 343 / (343 + v.radialSpeed);
        if (!v.pull && liftRate > 0 && s.lift > .035 && s.wheels[1][0] > .012)
          openThrottle(v,time,false,e.pullRate*doppler);
        if (v.pull) {
          if (s.lift < .015) {
            v.pull.layer.gain.setTargetAtTime(0,time,.075);
            v.pull.source.stop(time+.4);
            v.pull = null;
          } else {
            v.pull.layer.gain.setTargetAtTime(.35+.65*e.throttle,time,.09);
            v.pull.source.playbackRate.setTargetAtTime(e.pullRate*doppler,time,.09);
          }
        }
        v.gain.gain.setTargetAtTime(e.gain,time,.055);
        v.pan.pan.setTargetAtTime(s.pan,time,.04);
        v.filter.frequency.setTargetAtTime(e.cutoff,time,.08);
        v.idle.playbackRate.setTargetAtTime(e.idleRate*doppler,time,.11);
        v.idleGain.gain.setTargetAtTime(v.pull ? .30 : 1,time,.085);
        v.speed = s.speed; v.distance = s.distance; v.lift = s.lift;
      });
    },
    impact(s,index,end,strength,time) {
      const v=voices[index], gain=context.createGain();
      gain.gain.value = (.64 / (1 + (s.distance / 10.5)**1.45)) * strength * 1.08;
      gain.connect(v.pan);
      const source=createSource(clips.landing,gain,time,0,.91+.13*fraction(s.seed*.41+end*.47+s.time*.71),false);
      source.addEventListener('ended',()=>gain.disconnect(),{once:true});
    },
    fade(at,end) {
      master.gain.cancelScheduledValues(at); master.gain.setValueAtTime(.88,at); master.gain.linearRampToValueAtTime(0,end);
    },
    stop() {
      const now=context.currentTime;
      this.fade(now,now+.025);
      for(const s of sources) s.stop(now+.027);
      // The old bus can be collected after its short fade, including during resets.
      setTimeout(()=>{bus.disconnect();master.disconnect();},85);
    },
  };
}

export function createSceneSound(bikes, camera) {
  const index = new Map(bikes.map((b,i)=>[b,i]));
  let context, clips, mix, enabled=false, visible=!document.hidden, requested=0, error=null;
  let history=[], observed=new Set(), pending=[], visibilityChange=0;
  const clearContacts = () => { history=bikes.map(contactHistory); observed.clear(); pending=[]; };
  const stop = () => { if(mix)mix.stop(); mix=null; clearContacts(); };
  const start = () => {
    if(enabled && visible && !mix) {clearContacts(); mix=mixer(context,clips,captureSoundFrame(bikes,camera),context.currentTime);}
  };
  return {
    get enabled() { return enabled; },
    get error() { return error; },
    async setEnabled(value) {
      const request=++requested; error=null;
      if(!value) { enabled=false; stop(); return false; }
      try {
        if(!context) {
          if(navigator.userActivation && !navigator.userActivation.hasBeenActive) throw new Error('Activate sound from the sound control');
          const Audio=window.AudioContext || window.webkitAudioContext;
          if(!Audio) throw new Error('Web Audio is unavailable');
          context=new Audio({latencyHint:'interactive'});
        }
        // Resume synchronously from the activation handler, before awaiting local assets.
        const [buffers] = await Promise.all([loadRecordings(context),context.resume()]);
        if(request!==requested)return enabled;
        clips=buffers;enabled=true;start();return true;
      } catch(err) {
        if(request===requested) { error=err;enabled=false;stop(); }
        return enabled;
      }
    },
    reset() { stop(); start(); },
    setVisible(value) {
      const change=++visibilityChange, activation=requested;
      visible=!!value;
      if(!visible) { stop(); return Promise.resolve(enabled); }
      if(!enabled) return Promise.resolve(false);
      const current=()=>visible && change===visibilityChange && activation===requested;
      return context.resume().then(()=>{
        if(current())start();
        return enabled;
      }).catch(err=>{
        if(current()) { error=err;enabled=false;stop(); }
        return enabled;
      });
    },
    observeContacts(bike, dt) {
      if(!mix || dt<=0)return;
      const i=index.get(bike); if(i===undefined)return;
      observed.add(i);
      for(const [end,w] of [bike.dynamics.rear,bike.dynamics.front].entries()){
        const strength=observeEnd(history[i],end,clearance(w),w.velocity,bike.rideTime,dt);
        if(strength) pending.push({i,end,strength,time:bike.rideTime});
      }
    },
    update(dt) {
      if(!mix || !(dt>0))return;
      const frame=captureSoundFrame(bikes,camera), now=context.currentTime;
      mix.frame(frame,now,dt);
      frame.forEach((s,i)=>{
        if(observed.has(i))return;
        s.wheels.forEach(([gap,v],end)=>{
          const strength=observeEnd(history[i],end,gap,v,s.time,dt);
          if(strength)pending.push({i,end,strength,time:s.time});
        });
      });
      const first=Math.min(...pending.map(hit=>hit.time));
      for(const hit of pending) mix.impact(frame[hit.i],hit.i,hit.end,hit.strength,now+Math.min(.1,hit.time-first));
      pending=[];observed.clear();
    },
  };
}

// One frame per video frame, starting at t=0. No live context or playback needed.
export async function renderSoundtrack(frames, {fps=30,sampleRate=48000}={}) {
  if(!frames.length || !Number.isFinite(fps) || fps<=0) throw new Error('Audio preview requires frames and a positive frame rate');
  const duration=frames.length/fps;
  const context=new OfflineAudioContext(2,Math.ceil(duration*sampleRate),sampleRate);
  const clips=await loadRecordings(context), mix=mixer(context,clips,frames[0],0);
  const history=frames[0].map(contactHistory);
  frames.forEach((frame,n)=>{
    const time=n/fps;
    if(n)mix.frame(frame,time,1/fps);
    frame.forEach((s,i)=>s.wheels.forEach(([gap,v],end)=>{
      const strength=observeEnd(history[i],end,gap,v,s.time,n?1/fps:0);
      if(strength)mix.impact(s,i,end,strength,time);
    }));
  });
  if(duration>.021)mix.fade(duration-.012,duration);
  return context.startRendering();
}
