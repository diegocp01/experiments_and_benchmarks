import {audioFrame} from './audio/scene.js';
import {loadBanks,mixer} from './audio/mixer.js';

export {audioFrame};

// Browsers can defer playback until a gesture. Keep the audio clock separate
// from the flight clock, so a late activation never replays a missed explosion.
export function sound(){
  const ctx = new AudioContext({latencyHint:'interactive'});
  let graph,paused=false,disposed=false;
  const resume=()=>{if(!disposed && !paused && !document.hidden && ctx.state==='suspended')ctx.resume().catch(()=>{})};
  // Visibility and a quick second pause key can race an asynchronous suspend.
  // Preserve the simulator's pause even if the page resumes the context.
  const stateChange=()=>{
    if(!disposed && (paused || document.hidden) && ctx.state==='running'){
      ctx.suspend().then(resume).catch(()=>{});
    }
  };
  ctx.addEventListener('statechange',stateChange);
  const gestures=['pointerdown','keydown','touchstart','wheel'];
  for(const type of gestures)window.addEventListener(type,resume,{passive:true});
  const ready=loadBanks(ctx).then(banks=>{
    if(!disposed)graph=mixer(ctx,banks);
  }).catch(error=>{console.warn('Audio not available',error)});
  return {
    ctx,ready,audioFrame,
    get events(){return graph?.events||[]},
    get loaded(){return !!graph},
    update(s,view,c={},camera){
      if(disposed)return;
      if(!!c.paused!==paused){
        paused=!!c.paused;
        if(paused)stateChange();
        else if(!paused)resume();
      }
      if(!graph || paused || ctx.state!=='running')return;
      graph.update(audioFrame(s,view,c,camera),ctx.currentTime);
    },
    dispose(){
      disposed=true;
      ctx.removeEventListener('statechange',stateChange);
      for(const type of gestures)window.removeEventListener(type,resume);
      graph?.dispose();
      ctx.close().catch(()=>{});
    }
  };
}

export async function renderAudio(frames,duration,sampleRate=48000){
  if(!frames.length || !Number.isFinite(duration) || duration<=0)throw new Error('Audio render needs timed frames and a positive duration.');
  const ctx=new OfflineAudioContext(2,Math.ceil(sampleRate*duration),sampleRate);
  const graph=mixer(ctx,await loadBanks(ctx),true);
  let previous=-1;
  for(const frame of frames){
    if(!Number.isFinite(frame.time) || frame.time<previous)throw new Error('Audio frame timestamps must be monotonic seconds.');
    previous=frame.time;
    if(frame.time<=duration)graph.update(frame,frame.time);
  }
  return ctx.startRendering();
}

export function wavBytes(rendered){
  const channels=rendered.numberOfChannels,length=rendered.length,sampleRate=rendered.sampleRate;
  const size=length*channels*2,bytes=new Uint8Array(44+size),data=new DataView(bytes.buffer);
  function label(offset,word){for(let i=0;i<word.length;i++)bytes[offset+i]=word.charCodeAt(i)}
  label(0,'RIFF');data.setUint32(4,size+36,true);label(8,'WAVE');label(12,'fmt ');
  data.setUint32(16,16,true);data.setUint16(20,1,true);data.setUint16(22,channels,true);
  data.setUint32(24,sampleRate,true);data.setUint32(28,sampleRate*channels*2,true);
  data.setUint16(32,channels*2,true);data.setUint16(34,16,true);
  label(36,'data');data.setUint32(40,size,true);
  for(let channel=0;channel<channels;channel++){
    const pcm=rendered.getChannelData(channel);
    for(let i=0;i<length;i++){
      const sample=Math.max(-1,Math.min(1,pcm[i]));
      data.setInt16(44+2*(channels*i+channel),Math.round(sample*(sample<0?32768:32767)),true);
    }
  }
  return bytes;
}
