// Local ElevenLabs v3 recordings, mixed with Web Audio after an explicit gesture.
// No microphone, credentials, remote requests, or synthesized noise are involved.
export function seamlessLoop(context, buffer, seconds = 1.5) {
 const overlap = Math.min(Math.round(seconds * buffer.sampleRate), Math.floor(buffer.length / 4));
 if (overlap < 2) return buffer;
 const length = buffer.length - overlap;
 const result = context.createBuffer(buffer.numberOfChannels, length, buffer.sampleRate);
 for (let channel = 0; channel < buffer.numberOfChannels; channel++) {
  const input = buffer.getChannelData(channel), output = result.getChannelData(channel);
  output.set(input.subarray(overlap, length));
  for (let i = 0; i < overlap; i++) {
   const phase = i / (overlap - 1) * Math.PI / 2;
   output[length - overlap + i] = input[length + i] * Math.cos(phase) + input[i] * Math.sin(phase);
  }
 }
 return result;
}

// Generated takes have different recording levels. Match average energy while
// leaving headroom for individual splashes and the crossfade between shores.
export function recordingLevel(buffer) {
 let energy = 0, peak = 0;
 for (let c = 0; c < buffer.numberOfChannels; c++) {
  for (const value of buffer.getChannelData(c)) { energy += value * value; peak = Math.max(peak, Math.abs(value)); }
 }
 const rms = Math.sqrt(energy / (buffer.length * buffer.numberOfChannels));
 return Math.min(8, .09 / Math.max(rms, .001), .65 / Math.max(peak, .001));
}

export function createAmbience({button, volume, status}) {
 let context, master, filter, panner, tracks, loading, suspension;
 let enabled = false, playing = true, landscape = 'house', failed = false;
 const files = {house: 'house-surf.mp3', ruins: 'ruins-surf.mp3', wind: 'sea-wind.mp3'};
 function paint() {
  button.setAttribute('aria-pressed', String(enabled));
  button.setAttribute('aria-busy', String(Boolean(loading)));
  button.textContent = loading ? 'Loading sound…' : failed ? 'Retry sound' : enabled ? 'Sound on' : 'Sound off';
  button.title = enabled ? 'Mute coastal ambience' : 'Hear the water and wind';
 }
 function gain() { return enabled && playing && !document.hidden ? (Number(volume.value) / 100) ** 1.5 * .8 : 0; }
 function mix() {
  if (!tracks) return;
  for (const [name, track] of Object.entries(tracks)) {
   track.gain.gain.setTargetAtTime(track.level * (name === 'wind' ? .20 : name === landscape ? .85 : 0), context.currentTime, .65);
  }
 }
 async function sync() {
  clearTimeout(suspension);
  if (!context) return;
  const level = gain();
  if (level > 0) {
   await context.resume();
   // A mute, scene pause or visibility change may arrive during resume().
   master.gain.setTargetAtTime(gain(), context.currentTime, .12);
  } else {
   master.gain.setTargetAtTime(0, context.currentTime, .045);
   suspension = setTimeout(() => { if (!gain()) context.suspend().catch(() => {}); }, 250);
  }
 }
 async function prepare() {
  const AudioContext = window.AudioContext || window.webkitAudioContext;
  if (!AudioContext) throw new Error('Audio is unavailable in this browser.');
  if (!context) {
   context = new AudioContext();
   master = context.createGain(); master.gain.value = 0;
   filter = context.createBiquadFilter(); filter.type = 'lowpass'; filter.frequency.value = 16000; filter.Q.value = .35;
   panner = context.createStereoPanner();
   const limiter = context.createDynamicsCompressor();
   limiter.threshold.value = -6; limiter.knee.value = 8; limiter.ratio.value = 4;
   limiter.attack.value = .01; limiter.release.value = .25;
   panner.connect(filter).connect(master).connect(limiter).connect(context.destination);
  }
  // Resume during the click, before fetching, to satisfy browser autoplay rules.
  await context.resume();
  if (tracks) return;
  const decoded = await Promise.all(Object.entries(files).map(async ([name, file]) => {
   const response = await fetch(new URL(`./assets/audio/${file}`, import.meta.url));
   if (!response.ok) throw new Error(`Could not load ${file}`);
   const data = await context.decodeAudioData(await response.arrayBuffer());
   return [name, seamlessLoop(context, data)];
  }));
  tracks = {};
  const start = context.currentTime + .05;
  for (const [name, buffer] of decoded) {
   const source = context.createBufferSource(), layer = context.createGain();
   source.buffer = buffer; source.loop = true; layer.gain.value = 0;
   source.connect(layer).connect(panner); source.start(start, name === 'wind' ? 7 : 0);
   tracks[name] = {source, gain: layer, level: recordingLevel(buffer)};
  }
  mix();
 }
 button.addEventListener('click', async () => {
  enabled = !enabled; failed = false;
  if (enabled && !tracks && !loading) {
   loading = prepare(); paint();
   try { await loading; status.textContent = ''; }
   catch (error) { enabled = false; failed = true; status.textContent = 'Sound could not load. Tap Retry sound to try again.'; console.warn('Coastal ambience:', error); }
   finally { loading = null; }
  }
  paint(); sync().catch(() => { enabled = false; failed = true; paint(); });
 });
 volume.addEventListener('input', () => { sync().catch(() => {}); });
 // Space controls the simulation, except while editing a native audio control.
 document.addEventListener('visibilitychange', () => { sync().catch(() => {}); });
 paint();
 return {
  setLandscape(kind) { landscape = kind; mix(); },
  setPlaying(value) { playing = value; sync().catch(() => {}); },
  update(pan, distance) {
   if (!context || context.state !== 'running' || !enabled) return;
   panner.pan.setTargetAtTime(Math.max(-.25, Math.min(.25, pan)), context.currentTime, .25);
   filter.frequency.setTargetAtTime(Math.max(6500, Math.min(18000, 19000 - distance * 110)), context.currentTime, .4);
  },
  getDiagnostics() { return {enabled, playing, landscape, state: context?.state ?? 'idle', loaded: Object.keys(tracks ?? {}), volume: Number(volume.value)}; },
 };
}
