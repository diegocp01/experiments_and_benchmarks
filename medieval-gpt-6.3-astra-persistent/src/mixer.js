// Render the individual notes on a worker. The live and recorded scores both use these same
// stereo dry and room sends, then Web Audio applies filtering, convolution and looping.
import {clamp,mod,loop,min,max,TAU,cos,sin,floor} from './math.js';
export function mixer(rate) {
 const frames=rate*loop;
 const track=()=>[new Float32Array(frames),new Float32Array(frames)];
 const dry=track(),room=track();
 const context={
  sampleRate:rate,
  createBuffer(channels,length){
   const data=Array.from({length:channels},()=>new Float32Array(length));
   return {getChannelData:j=>data[j],duration:length/rate,numberOfChannels:channels};
  }
 };
 function channel(dry,wet,cutoff=12000){
  return {dry,wet,pole:1-Math.exp(-TAU*cutoff/rate)};
 }
 function play(bus,buffer,start,gain,pan=0,speed=1,duration,attack=.006,tail,panEnd) {
  const elapsed=mod(start,loop),end=duration||buffer.duration/speed;
  let offset=Math.round(elapsed*rate);
  const inFrames=buffer.getChannelData(0);
  const n=min(floor((inFrames.length-1)/speed),floor(end*rate));
  let a=Math.max(1,floor(rate*min(attack,.42*end))),b=Math.min(n-1,floor(rate*(end-min(tail??(duration?.145:end*.21),end*.48))));
  let slope=.14/max(1,b-a),decay=Math.pow(.00005/max(.000051,gain*.86),1/max(1,n-b));
  let env=1,pos=0,filtered=0;
  let angle=(1+clamp(pan,-1,1))*TAU/8;
  let left=cos(angle),right=sin(angle);
  const travel=(clamp(panEnd??pan,-1,1)-clamp(pan,-1,1))*TAU/8;
  for(let i=0;i<n;i++){
   let j=offset+i;if(j>=frames)j-=frames;
   let k=pos|0;
   let value=inFrames[k]+(inFrames[k+1]-inFrames[k])*(pos-k);
   pos+=speed;
   filtered+=bus.pole*(value-filtered);
   if(i<a)env=i/a;
   else if(i<b)env=1-slope*(i-a);
   else env*=decay;
   if(travel&&!(i&255)){left=cos(angle+travel*i/n);right=sin(angle+travel*i/n)}
   let amp=filtered*env*gain;
   let l=left*amp,r=right*amp;
   dry[0][j]+=bus.dry*l;dry[1][j]+=bus.dry*r;
   room[0][j]+=bus.wet*l;room[1][j]+=bus.wet*r;
  }
 }
 return {context,channel,play,dry,room};
}
