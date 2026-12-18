import {local} from './files.js';
import {ambience} from './acoustics.js';
import {bedLevel,loadRecordings,recordedLayers} from './soundscape.js';
import {tour} from './direction.js';
import {shots} from './score.js';
import {loop,mod,max,abs,random} from './math.js';
async function instruments(rate,detail=false,musicOnly=false) {
 const url=local('src/composition.js');
 // On a file origin Chrome rejects even a self-contained module worker.
 // The portable generator compiles the worker to a single classic script.
 const worker=new Worker(url,{type:url.protocol==='blob:'?'classic':'module'});
 try {
  return await new Promise((resolve,reject)=>{
   worker.onmessage=event=>resolve(event.data);
   worker.onerror=event=>reject(Error(event.message));
   worker.postMessage({rate,events:shots,detail,musicOnly});
  });
 }finally{worker.terminate()}
}
export async function renderAudio({rate=48000,musicOnly=false}={}) {
 const ctx=new OfflineAudioContext(2,Math.round(rate*(loop+3.4)),rate);
 // Spatial foley and the orchestra are independent. Keep both off the
 // animation thread and transfer the channel buffers without copying.
 const [{dry,room,impulse},details]=await Promise.all([
  instruments(rate,false,musicOnly),musicOnly?null:instruments(rate,true)
 ]);
 if(details)nearLoops=details;
 const audio=channels=>{
  const b=ctx.createBuffer(2,channels[0].length,rate);
  for(let i=0;i<2;i++)b.copyToChannel(channels[i],i);
  return b;
 };
 const reverb=ctx.createConvolver();
 reverb.buffer=audio(impulse);reverb.connect(ctx.destination);
 const air=ctx.createBiquadFilter();air.type='lowpass';air.frequency.value=13600;air.Q.value=-2;
 air.connect(ctx.destination);
 for(let [track,bus] of [[dry,air],[room,reverb]]){
  const src=ctx.createBufferSource();src.buffer=audio(track);
  src.connect(bus);src.start();
 }
 const rendered=await ctx.startRendering();
 // Fold all releases and reverberation over the seam before mastering.
 const frames=loop*rate,output=new AudioBuffer({numberOfChannels:2,length:frames,sampleRate:rate});
 let peak=0;
 for(let j=0;j<2;j++){
  const source=rendered.getChannelData(j),out=output.getChannelData(j);
  for(let i=0;i<frames;i++){
   out[i]=source[i]+(source[frames+i]||0);
   peak=max(peak,abs(out[i]));
  }
 }
 // Keep the isolated music close to the film's listening level. The
 // orchestra can retain its full dynamics without the impact limiter.
 const gain=(musicOnly?.788:1.59)/max(.001,peak);
 for(let j=0;j<2;j++){
  let data=output.getChannelData(j);
  if(musicOnly){for(let i=0;i<frames;i++)data[i]*=gain}
  else for(let i=0;i<frames;i++)data[i]=.982*Math.tanh(data[i]*gain);
 }
 return output;
}
let cache,nearLoops,prepared=false,recordings={},fires=[];
export function setFireSources(flames){
 fires=flames.filter(f=>f.kind===3&&f.size>=3.03);
}
const procedural=new URLSearchParams(globalThis.location?.search).has('procedural');
export function musicBuffer(){
 if(!cache)cache=Promise.all([
  renderAudio(),
  procedural?{}:loadRecordings(new OfflineAudioContext(1,1,48000))
 ]).then(([buffer,bank])=>{recordings=bank;prepared=true;return buffer}).catch(error=>{cache=null;throw error});
 return cache;
}
// Live playback and the offline camera tour use the same gain staging.
// Let quieter passages through unchanged and round the loudest combined
// transients where a toll, a drum beat and the masonry coincide.
function mixScene(ctx,master,score,film=false){
 const hasClips=Object.keys(recordings).length>0;
 const bed=ctx.createBufferSource(),level=ctx.createGain();
 bed.buffer=score;bed.loop=true;
 let out=master;
 if(hasClips){
  out=ctx.createWaveShaper();
  out.curve=Float32Array.from({length:8193},(_,i)=>{
   const x=i/4096-1;
   return abs(x)<.77?x:Math.sign(x)*(.77+.216*Math.tanh((abs(x)-.77)/.216));
  });
  out.connect(master);
 }
 if(film&&hasClips){
  const curve=Float32Array.from({length:1601},(_,i)=>bedLevel(tour(i/20)));
  level.gain.setValueCurveAtTime(curve,0,loop);
 }
 bed.connect(level).connect(out);
 const local=ambience(ctx,out,nearLoops,{film,fires});
 const field=hasClips?recordedLayers(ctx,out,recordings,{film}):null;
 let balance=1;
 return {
  start(when,offset,pose){
   if(hasClips&&!film)level.gain.value=balance=bedLevel(pose);
   bed.start(when,mod(offset,loop));
   local.start(when,offset);
   field?.start(when,offset,pose);
  },
  stop(when){bed.stop(when);local.stop(when);field?.stop(when)},
  update(pose,t){
   local.update(pose,t);
   if(!field)return;
   field.update(pose,t);
   const next=bedLevel(pose);
   if(next!==balance){
    level.gain.setTargetAtTime(next,ctx.currentTime,.083);
    balance=next;
   }
  }
 };
}
export async function filmBuffer() {
 const score=await musicBuffer();
 // Carry the field filters across the edit, just as in live playback.
 // The end of the lap has the correct history for the first instant.
 const overlap=Math.round(score.sampleRate*.096);
 const ctx=new OfflineAudioContext(2,score.length+overlap,score.sampleRate);
 const master=ctx.createGain();master.gain.value=.966;master.connect(ctx.destination);
 mixScene(ctx,master,score,true).start(0,0);
 const rendered=await ctx.startRendering();
 const output=ctx.createBuffer(2,score.length,score.sampleRate);
 for(let j=0;j<2;j++){
  const track=rendered.getChannelData(j),data=output.getChannelData(j);
  data.set(track.subarray(0,score.length));
  for(let i=0;i<overlap;i++){
   const w=.5+.5*Math.cos(Math.PI*i/overlap);
   data[i]+=w*(track[score.length+i]-data[i]);
  }
 }
 return output;
}
// A short live wind and string bed covers the first cold start on slower devices.
function prelude(ctx) {
 const r=random(4472),l=ctx.sampleRate*4;
 const air=ctx.createBuffer(1,l,ctx.sampleRate),v=air.getChannelData(0);
 let p=0,q=0;
 for(let i=0;i<l;i++){
  p+=.044*(r(-1,1)-p); q+=.008*(p-q);
  v[i]=(.078*p+.311*q)*Math.min(1,i/660,(l-i)/660);
 }
 const gain=ctx.createGain(),wind=ctx.createBufferSource();
 gain.gain.value=0;gain.gain.setTargetAtTime(.76,ctx.currentTime,.164);gain.connect(ctx.destination);
 wind.buffer=air;wind.loop=true;wind.connect(gain);wind.start();
 const nodes=[wind];
 for(const f of [73.25,109.92,146.81,147.11,219.94]){
  const voice=ctx.createOscillator(),level=ctx.createGain();voice.type='triangle';
  level.gain.value=.029;voice.frequency.value=f;
  voice.connect(level).connect(gain);voice.start();nodes.push(voice);
 }
 return (fade=.127)=>{
  gain.gain.cancelScheduledValues(ctx.currentTime);
  gain.gain.setTargetAtTime(0,ctx.currentTime,fade);
  for(let n of nodes)n.stop(ctx.currentTime+fade*6);
 };
}
export function soundControl(button,clock,cameraPose) {
 let ctx,master,opening,layers,requested=false,held=false,muted=true,zero=0,token=0,score,strip;
 const listeners=new AbortController(),options={signal:listeners.signal};
 // Rebuild time-indexed voices from their decoded buffers. Crossfade the
 // two timelines on the audio clock and release even future one-shots.
 function cue(offset){
  const fader=ctx.createGain();
  fader.connect(master);
  const session=mixScene(ctx,fader,score);
  const when=ctx.currentTime+.024,end=when+.049;
  fader.gain.setValueAtTime(0,when);
  fader.gain.linearRampToValueAtTime(1,end);
  const start=offset+.024;
  session.start(when,start,cameraPose());
  if(layers){
   if(strip.gain.cancelAndHoldAtTime)strip.gain.cancelAndHoldAtTime(when);
   else{
    strip.gain.cancelScheduledValues(when);
    strip.gain.setValueAtTime(strip.gain.value,when);
   }
   strip.gain.linearRampToValueAtTime(0,end);
   layers.stop(end+.003);
  }
  layers=session;strip=fader;
  zero=when-start;
 }
 function setLabel(){
  const label=requested?'Mute sound':'Enable sound';
  button.setAttribute('aria-pressed',String(requested));button.setAttribute('aria-label',label);
  button.title=label+' · M';
 }
 async function toggle(){
  let nonce=++token;
  if(!requested){
   requested=true;setLabel();
   try{
    if(!ctx){
     ctx=new AudioContext();
     master=ctx.createGain();master.gain.value=0;master.connect(ctx.destination);
    }
    await ctx.resume();
    if(!requested||token!==nonce)return;
    if(!prepared&&!opening)opening=prelude(ctx);
    const buffer=await musicBuffer();
    if(!requested||token!==nonce)return;
    if(!layers){score=buffer;cue(clock())}
    opening?.();opening=null;
    master.gain.cancelScheduledValues(ctx.currentTime);
    master.gain.setTargetAtTime(.89,ctx.currentTime,.046);muted=false;
   }catch(e){opening?.(.03);opening=null;console.error('Sound could not start',e);requested=false;setLabel()}
  }else{
   requested=false;setLabel();muted=true;opening?.(.03);opening=null;
   master?.gain.cancelScheduledValues(ctx.currentTime);master?.gain.setTargetAtTime(0,ctx.currentTime,.033);
  }
 }
 button.addEventListener('click',toggle,options);
 window.addEventListener('keydown',e=>{if(e.code==='KeyM'&&!e.metaKey&&!e.ctrlKey&&!e.repeat)toggle()},options);
 function transport(){
  if(!ctx||ctx.state==='closed')return;
  if(document.hidden||held)ctx.suspend().catch(()=>{});
  else ctx.resume().catch(()=>{});
 }
 document.addEventListener('visibilitychange',transport,options);
 function dispose(){
  listeners.abort();token++;requested=false;muted=true;
  if(ctx&&ctx.state!=='closed')ctx.close().catch(()=>{});
 }
 return {dispose,hold(paused){held=paused;transport()},seek(t){if(layers)cue(t)},position(t){if(layers)layers.update(cameraPose(),t)},now(fallback){return layers&&ctx.state==='running'?ctx.currentTime-zero:fallback},
  get state(){return {requested,ready:!!layers,muted,context:ctx?.state,time:ctx?.currentTime,offset:zero,recordings:Object.keys(recordings).length}}};
}
