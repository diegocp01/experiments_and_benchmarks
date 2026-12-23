import {assetURL} from '../assets.js';
import {bankPath,decodeBank} from './bank.js';
import {createMixer} from './dsp.js';
import {SoundScene} from './scene.js';
import {renderInto} from './render.js';

const gestures=['pointerdown','keydown','touchend'];
const worklet=()=>[
  'const make=',createMixer.toString(),';',
  'class Harbour extends AudioWorkletProcessor {',
  ' constructor(opt){ super(); this.mix=make(sampleRate,opt.processorOptions.bank);',
  ' this.port.onmessage=e=>this.mix.control(e.data); }',
  ' process(_,out){ const channels=out[0];',
  ' if(channels.length===2)this.mix.render(channels[0],channels[1]);return true; }',
  '} registerProcessor("monaco-harbour",Harbour);',
].join('\n');

async function makeWorklet(ctx,bank){
  // file:// has an opaque origin in Chrome. A data module keeps its script
  // entirely inside the standalone document without a cross-origin request.
  const embedded=location.protocol==='file:';
  const source=worklet();
  const url=embedded?'data:text/javascript;charset=utf-8,'+encodeURIComponent(source)
    :URL.createObjectURL(new Blob([source],{type:'text/javascript'}));
  try{
    await ctx.audioWorklet.addModule(url);
    const node=new AudioWorkletNode(ctx,'monaco-harbour',{
      numberOfInputs:0,numberOfOutputs:1,outputChannelCount:[2],processorOptions:{bank},
    });
    return node;
  }finally{if(!embedded)URL.revokeObjectURL(url);}
}

export class RaceSound {
  constructor(){
    this.ctx=null;this.bank={};this.gain=null;this.node=null;
    this.scene=new SoundScene();this.muted=false;this.state='loading';
    this.lastPaused=null;this.lastMuted=null;this.lastRadio=null;
    this.resume=()=>{if(this.ctx&&this.ctx.state!=='running')this.ctx.resume().catch(()=>{});};
    for(const event of gestures)window.addEventListener(event,this.resume,{passive:true});
    this.ready=this.open().catch(error=>{
      this.state='unavailable';this.error=String(error);
      console.warn('Race audio unavailable',error);
    });
  }
  async open(){
    const context=window.AudioContext||window.webkitAudioContext;
    const ctx=this.ctx=new context({latencyHint:'interactive'});
    const gain=this.gain=ctx.createGain();gain.gain.value=1;gain.connect(ctx.destination);
    this.resume();
    try{
      const r=await fetch(assetURL(bankPath));
      if(!r.ok)throw Error('Sound bank '+r.status);
      this.bank=decodeBank(await r.arrayBuffer());
    }catch(error){
      this.error=String(error);console.warn('Using synthesized motors only',error);
    }
    if(ctx.audioWorklet&&window.AudioWorkletNode){
      try{
        const node=await makeWorklet(ctx,this.bank);
        this.node=node;
        node.onprocessorerror=()=>this.fallback();
        this.send=value=>node.port.postMessage(value);
        node.connect(gain);this.state='worklet';return;
      }catch(error){this.workletError=String(error);}
    }
    this.fallback();
  }
  fallback(){
    // Insecure origins and older WebKit may lack AudioWorklet. Reuse the same
    // block renderer here with a larger buffer to tolerate a busy render loop.
    const ctx=this.ctx,engine=createMixer(ctx.sampleRate,this.bank);
    this.node?.disconnect();
    const node=this.node=ctx.createScriptProcessor(2048,0,2);
    node.onaudioprocess=e=>{
      const b=e.outputBuffer;
      engine.render(b.getChannelData(0),b.getChannelData(1));
    };
    this.send=value=>engine.control(value);
    node.connect(this.gain);this.state='buffer';this.lastPaused=null;
  }
  update(sim,cam,models,dt,paused,mode){
    const ctx=this.ctx;
    if(!ctx||ctx.state!=='running'||!this.send)return;
    if(this.muted!==this.lastMuted){
      this.lastMuted=this.muted;
      this.gain.gain.setTargetAtTime(this.muted?0:1,ctx.currentTime,.009);
    }
    if(paused){
      if(!this.lastPaused)this.send({pause:true});
      this.lastPaused=true;return;
    }
    this.lastPaused=false;
    const frame={time:sim.time,player:sim.player,cars:sim.cars,events:sim.events,
      cam:{position:cam.position.toArray(),quaternion:cam.quaternion.toArray()},
      positions:models.map(m=>m.root.position.toArray()),mode};
    const state=this.scene.next(frame);
    if(state.radio)this.lastRadio={key:state.radio,time:sim.time};
    this.send(state);
  }
  async render(frames,fps,{sampleRate=48000}={}){
    await this.ready;
    if(!this.ctx||!frames.length)throw Error('A running sound system and video frames are required');
    const buffer=this.ctx.createBuffer(2,Math.round(frames.length*sampleRate/fps),sampleRate);
    return renderInto(buffer,frames,fps,this.bank);
  }
  dispose(){
    for(const event of gestures)window.removeEventListener(event,this.resume);
    this.node?.disconnect();this.gain?.disconnect();
    if(this.ctx&&this.ctx.state!=='closed')return this.ctx.close();
  }
}
