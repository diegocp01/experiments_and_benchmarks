import {createMixer} from './dsp.js';
import {SoundScene} from './scene.js';

// Frame boundaries are rounded in absolute sample time, including at 29.97
// or 59.94 FPS. Simulation-time jumps never create a hole in the soundtrack.
export class SoundRenderer {
  constructor(bank,fps,sampleRate=48000){
    if(!(fps>=1&&fps<=1000&&sampleRate>=22050&&sampleRate<=192000))
      throw new RangeError('Invalid output frame or sample rate');
    this.samples=0;this.frames=0;
    this.sampleRate=sampleRate;this.fps=fps;
    this.scene=new SoundScene();
    this.mixer=createMixer(sampleRate,bank);
    this.calls=[];
  }
  count(frames){return Math.round(frames*this.sampleRate/this.fps);}
  write(frame,left,right,offset=0){
    const end=this.count(this.frames+1),n=end-this.samples;
    if(offset+n>left.length||offset+n>right.length)throw new RangeError('Short sound buffer');
    const state=this.scene.next(frame);
    if(state.radio)this.calls.push({key:state.radio,frame:this.frames,time:frame.time});
    this.mixer.control(state);
    this.mixer.render(left,right,offset,n);
    this.samples=end;this.frames++;
    return n;
  }
}
export function renderInto(buffer,frames,fps,bank){
  const renderer=new SoundRenderer(bank,fps,buffer.sampleRate);
  const left=buffer.getChannelData(0),right=buffer.getChannelData(1);
  for(const frame of frames)renderer.write(frame,left,right,renderer.samples);
  return buffer;
}
