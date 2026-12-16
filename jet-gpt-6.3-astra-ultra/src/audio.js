import {Vector3} from 'three';
import {bindVibration} from './response.js';
import {filmSound} from './edit.js';
import {seconds} from './flight.js';
import beds from 'baked-audio';
const sat=x=>Math.min(1,Math.max(0,x)),sampleRate=32000;

export function makeAudio() {
  let buffers,context,current;
  let allowed=false;
  const a=new Int16Array(beds.buffer,beds.byteOffset,beds.byteLength/2);
  bindVibration(a,sampleRate);
  const ready=Promise.resolve().then(()=>{
    let start=0;
    buffers=[0,1,2].map(()=>{
       const b=new AudioBuffer({numberOfChannels:2,sampleRate,length:sampleRate*seconds});
       const l=b.getChannelData(0),r=b.getChannelData(1);
       for(let i=0;i<b.length;i++){l[i]=a[start++]/32768;r[i]=a[start++]/32768}
       return b;
    });
    buffers.push(filmSound(buffers));
    return buffers;
  });
  function unlock() {
    const AudioDevice=window.AudioContext||window.webkitAudioContext;
    if(!AudioDevice)return;
    if(!context)context=new AudioDevice({latencyHint:'interactive'});
    allowed=true;
    if(context.state!=='running')context.resume().catch(()=>{allowed=false});
  }
  function stop() {
    if(!current)return;
    const {output,player}=current,now=context.currentTime;
    output.gain.cancelScheduledValues(now);
    output.gain.setTargetAtTime(0,now,.004);
    player.stop(now+.026);
    current=null;
  }
  const source=new Vector3(),forward=new Vector3(),ear=new Vector3();
  let aim=null;
  // The orbiting listener rides with the aircraft. Moving around it pans
  // the exhaust in the stereo field and changes the balance of intake
  // whine and low exhaust. Digital zoom alone cannot change distance.
  function perspective(camera,f){
    if(!current?.orbit)return;
    source.set(-6.78,2.32,0).applyQuaternion(f.orientation).add(f.pos).sub(camera.position);
    const r=Math.max(.01,source.length());source.divideScalar(r);
    ear.setFromMatrixColumn(camera.matrixWorld,0);
    forward.set(1,0,0).applyQuaternion(f.orientation);
    const yaw=source.dot(ear);
    const aft=source.dot(forward)*.5+.5;
    const {bass,high,range,pan}=current.orbit;
    const now=context.currentTime;
    const distance=.813*(.812+.23*aft)*(27/Math.hypot(r,8.))**.71;
    const next=[-.91+2.18*aft,2.36-5.11*aft,Math.min(1.,distance),.82*yaw];
    if(aim&&next.every((v,i)=>Math.abs(v-aim[i])<.0011))return;
    aim=next;
    [bass.gain,high.gain,range.gain,pan.pan].forEach((v,i)=>v.setTargetAtTime(next[i],now,.034));
  }
  function sync(time,playing,rate=1,volume=.8,mode=0) {
    const buffer=buffers?.[mode];
    if(!buffer||!allowed||!context||context.state!=='running'||!playing||rate<=0||time<0||time>=seconds||volume<=0) {
      stop();
      return;
    }
    const now=context.currentTime;
    const seek=!current || current.rate!==rate || current.mode!==mode ||
      Math.abs(current.offset+(now-current.started)*rate-time)>.084;
    if(seek) {
      stop();
      const player=context.createBufferSource(),output=context.createGain();
      player.buffer=buffer;
      player.playbackRate.value=rate;
      output.gain.value=0;
      let orbit=null;
      if(mode===2&&context.createStereoPanner){
        const bass=context.createBiquadFilter(),high=context.createBiquadFilter();
        const pan=context.createStereoPanner(),range=context.createGain();
        bass.type='lowshelf';bass.frequency.value=189;
        high.type='highshelf';high.frequency.value=1264;
        range.gain.value=.72;
        orbit={bass,high,pan,range};aim=null;
        player.connect(bass).connect(high).connect(range).connect(pan).connect(output);
      }else player.connect(output);
      output.connect(context.destination);
      player.start(now,time);
      current={player,output,orbit,offset:time,started:now,rate,mode};
      player.onended=()=>{
        player.disconnect();
        if(orbit)for(const node of Object.values(orbit))node.disconnect();
        output.disconnect();
        if(current?.player===player)current=null;
      };
    }
    if(current.volume!==volume) {
      current.output.gain.setTargetAtTime(sat(volume),now,.008);
      current.volume=volume;
    }
  }
  function advance(time,dt,rate){
    const next=time+dt*rate;
    if(!current || context.state!=='running')return next;
    const cursor=current.offset+(context.currentTime-current.started)*current.rate;
    const drift=cursor-next;
    // Follow the sound card's clock. Correct small differences gradually
    // so a missed animation frame never restarts the flyby sample.
    return Math.abs(drift)>.055 ? cursor : next+drift*(1-Math.exp(-10*dt));
  }
  return {unlock,sync,ready,advance,perspective};
}
