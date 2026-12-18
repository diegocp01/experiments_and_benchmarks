// Close-range sounds belong to places. These short PCM loops are synthesized
// once, then mixed by Web Audio according to the point the viewer is inspecting.
import {random,TAU,PI,cos,sin,min,max,clamp,mix,smooth,hypot,mod} from './math.js';
import {rainfall} from './weather.js';
import {roomAt} from './section.js';
import {alarms,flare} from './score.js';
import {moves} from './council.js';
import {leadHorse,bridleRoad,lanePosition,riderGap,hoofBeats} from './tracks.js';
import {tour} from './direction.js';

const sources=[
 {sound:'forge',p:[4.18,8.64,16.57],range:7.1,gain:.205},
 {sound:'kettle',p:[-4.72,8.85,13.44],range:7.4,gain:.164},
 {sound:'banquet',p:[7.46,13.96,15.81],range:9.5,gain:.136},
 {sound:'chains',p:[8.09,2.37,15.22],range:8.21,gain:.159},
 {sound:'drips',p:[-.63,-4.05,39.81],range:19,gain:.159},
 {sound:'stable',p:[10.71,8.7,15.2],range:6.68,gain:.214},
 {sound:'chapel',p:[3.34,23.47,-2.92],range:9.32,gain:.112},
 {sound:'water',p:[.89,.13,26.31],range:18,gain:.138},
 {sound:'hooves',p:null,range:19.83,gain:.235},
 {sound:'treads',p:[-11.66,13.89,16.68],range:8.425,gain:.127},
 {sound:'wings',p:[0,31.29,2.64],range:9.426,gain:.137},
 {sound:'counter',p:[-4.16,13.74,15.12],range:7.18,gain:.121},
 {sound:'canvas',range:13.7,gain:.192},
 {sound:'rainLeft',pan:-.76,gain:.131},
 {sound:'rainRight',pan:.76,gain:.131}
];
const rate=24000;
export function detailLoops() {
 const r=random(900923);
 const loops={};
 for(const {sound} of sources){
  const length=sound==='forge'?5:sound==='hooves'?40:sound==='wings'||sound==='counter'?80:sound==='chapel'?16:10;
  const n=length*rate,out=new Float32Array(n);
  function burst(start,duration,freq,sweep,damping,level,hiss=0,colour=.4,attack=.004){
   let at=Math.round(start*rate),phase=r(0,TAU),s=0,prev=0;
   const steps=Math.round(duration*rate);
   const bass=TAU*(freq+sweep)/rate,slope=TAU*sweep/rate,
    sweepDecay=Math.exp(-12/rate),fade=Math.exp(-damping/rate),rise=1/(rate*attack);
   let dec=1,amp=level;
   for(let j=0;j<steps;j++){
    phase+=bass-slope*dec;dec*=sweepDecay;
    s+=colour*(r(-1,1)-s);prev+=.045*(s-prev);
    const air=1.917*(s-prev*.761);
    const signal=hiss===1?air:mix(sin(phase),air,hiss);
    const index=at+j;
    out[index>=n?index-n:index]+=amp*signal*min(1,j*rise,(steps-j)/39);
    amp*=fade;
   }
  }
  function clink(t,f,amp){
   for(let [k,a] of [[1,.67],[1.436,.35],[2.167,.316],[3.218,.226]]){
    burst(t,.423,k*f,-.013*f,8.62*k,amp*a,.117,.8,.001);
   }
  }
  function step(t,amp,f=133){
   burst(t,.241,f*1.66,-f*.78,37,.54*amp,.414,.137,.002);
   burst(t+.016,.163,379,-121,45,.211*amp,.78,.339,.002);
   burst(t+.032,.093,878,-414,53,.117*amp,1,.737,.001);
  }
  if(sound==='rainLeft'||sound==='rainRight'){
   // The two sides of the sound field use independent impact sequences.
   // Thousands of small filtered transients merge into a continuous bed,
   // with an occasional louder hit on slate or standing water.
   for(let i=0;i<15810;i++){
    const amount=r(.014,.197)**1.47;
    const freq=r(910,4492);
    burst(r(0,10),r(.016,.065),freq,-.31*freq,r(79,224),amount,.931,r(.14,.716),.00044);
   }
   for(let i=0;i<183;i++){
    const freq=r(391,2014),amt=r(.068,.192),t=r(0,10);
    burst(t,.084,freq,-.091*freq,r(64,129),amt,.671,.86,.00039);
    burst(t,.11,freq*.71,.176*freq,51,amt*.667,.786,.316,.00082);
   }
  }
  if(sound==='canvas'){
   // A continuous low rush, then short splutters as fabric and wood
   // catch. Overlap the tail into the head for a seamless moving bed.
   for(let j=0;j<67;j++){
    burst(j*10/67,.843,92,-38,3.83,r(.192,.392),1,.055,.197);
    burst(j*10/67,.413,186,-37,7.5,r(.054,.134),1,.424,.084);
   }
   for(let j=0;j<173;j++){
    const t=r(0,10),volume=r(.07,.82)**2;
    burst(t,.061,r(532,1440),-403,r(59,144),volume,.86,.81,.0003);
    burst(t+.002,.129,r(273,472),-171,36,volume*.409,.48,.31,.0016);
   }
  }
  if(sound==='counter'){
   for(const [t,d] of moves){
    clink(t-.012,1294,.139);
    burst(t-.017,.107,376,-129,49,.326,.49,.433,.003);
    for(let j=0;j<18;j++){
     const k=j/18;
     burst(t+d*k,d*.139,r(300,756),-86,14,.142*sin(PI*k),.992,.216,.023);
    }
    burst(t+d-.02,.146,231,-147,52,.189,.67,.291,.004);
   }
  }
  if(sound==='forge'){
   for(let j=0;j<4;j++){
    const t=j*1.25;
    for(let [f,m,d] of [[647,.35,5.7],[1137,.411,5.8],[1876,.376,6.1],[2679,.196,8.1],[3989,.123,11.4],[4677,.082,18.9]]){
     burst(t,1.12,f*r(.998,1.002),-13,d,m*r(.83,1.1),.049,.7,.001);
    }
    burst(t,.17,485,-239,29,.34,.853,.47,.001);
    burst(t+.421,.464,346,-213,6.13,.13,1,.133,.108);
   }
  }
  if(sound==='kettle'||sound==='water'){
   for(let i=0;i<460;i++) {
    let f=r(246,1730),water=sound==='water';
    burst(r(0,length),.22,water?f*.38:f,f*.4,water?29:64,r(.02,.207),water?.55:.907,water?.035:.337,.006);
   }
   for(let j=0;j<9;j++)burst(j,2.14,206,98,2.01,.296,1,.067,.387);
   if(sound==='kettle')for(let j=0;j<21;j++)step(j*.47,.416,239);
  }
  if(sound==='banquet'){
   for(let j=0;j<29;j++)clink(r(0,10),r(1053,1862),r(.07,.23));
   for(let j=0;j<98;j++){
    let t=r(0,10),f=r(92,218);
    for(let k=1;k<=5;k++)burst(t,.486,f*k,f*k*r(-.155,.146),4.12,.131/k,.19,.173,.083);
   }
  }
  if(sound==='chains'){
   for(let j=0;j<7;j++){
    const t=r(0,10);
    for(let i=0;i<8;i++)clink(t+r(0,.392),r(762,1692),r(.028,.168));
    step(t+.23,.322,105);
   }
  }
  if(sound==='drips'){
   for(let j=0;j<16;j++){
    const t=r(0,10),f=r(491,1467);
    for(let i=0;i<4;i++)burst(t+.096*i,.263,f,f*.915,26,.264*(.418**i),.174,.211,.003);
   }
   for(let j=0;j<21;j++)step(j*.46,.158,116);
  }
  if(sound==='stable'){
   for(let j=0;j<23;j++)step(r(0,10),r(.3,.615),r(91,122));
   for(let t of [.4,3.68,5.52,8.08]){
    for(let i=0;i<18;i++)burst(t+i*.036,.117,133-i*1.72,-32,22,.287*(1-i*.038),.723,.16,.019);
   }
  }
  if(sound==='chapel'){
   for(let i=0;i<8;i++){
    let f=[146.83,220,293.66,440,587.33,659.26,733.97,880][i];
    for(let j=0;j<4;j++)burst(r(0,16),4.73,f,f*.0026,.373,.125/(i+1),.024,.03,1.18);
   }
  }
  if(sound==='hooves'){
   for(let i=-2;i<=2;i++){
    const gain=i===0?1:Math.abs(i)===1?.31:.16;
    for(const {t,leg} of hoofBeats(leadHorse+i*riderGap)){
     step(t,gain*r(.571,.841),r(94,136)*(leg<2?.938:1.063));
    }
   }
  }
  if(sound==='treads'){
   for(let i=0;i<32;i++)step(i*.3125+r(0,.013),r(.24,.62),r(142,262));
  }
  if(sound==='wings'){
   // A low rush under a drier brush sound at each downstroke.
   for(let alarm of alarms)for(let i=0;i<5;i++){
    let t=alarm+.108+.106*i;
    for(let j=0;j<8;j++){
     let gain=Math.exp(-j*.484-i*.267);
     burst(t,.163,141,-58,14,gain*.376,.98,.106,.053);
     burst(t+.028,.074,456,194,21,gain*.118,.83,.492,.019);
     t+=.232+r(-.021,.036);
    }
   }
  }
  let peak=.001;
  for(let j=0;j<n;j++)peak=max(peak,Math.abs(out[j]));
  for(let j=0;j<n;j++)out[j]/=peak;
  loops[sound]=out;
 }
 return loops;
}
export function nearSound(spec,pose,t){
 if(spec.sound==='rainLeft'||spec.sound==='rainRight'){
  const cover=pose[1]<0?.009:roomAt(pose)?.094:1;
  const mix=spec.gain*cover*(.036+.964*rainfall(t)**.802);
  return [mix*(1.-.411*smooth(20.,86.,pose[5])),spec.pan];
 }
 if(spec.sound==='canvas'){
  const [x,y,z,a,,d]=pose;
  let weight=0,pan=0;
  for(const f of spec.fires){
   const dx=f.p[0]-x,dz=f.p[2]-z,dy=f.p[1]-y;
   const r=hypot(dx,dy*1.41,dz);
   if(r>=spec.range)continue;
   const press=(1-smooth(1.4,spec.range,r))*flare(t,f.seed)*min(1,f.size*.236);
   weight+=press*press;
   pan+=press*press*clamp((dx*cos(a)-dz*sin(a))/max(2.7,d*.51),-.89,.89);
  }
  const level=spec.gain*min(1.18,Math.sqrt(weight))*(1-smooth(11,38,d));
  return [level,pan/max(.001,weight)];
 }
 const [x,y,z,a,,d]=pose;
 let position=spec.p;
 if(!position){
  const [X,Z]=lanePosition(bridleRoad.angle(leadHorse-t*PI/20),2.681);
  position=[X,2.817,Z];
 }
 const dx=position[0]-x,dz=position[2]-z,dy=position[1]-y;
 const dist=hypot(dx,dy*1.7,dz);
 const focus=1-smooth(spec.range*1.18,spec.range*5.86,d);
 const near=1-smooth(spec.range*.186,spec.range,dist);
 const gain=spec.gain*focus*near**1.28;
 const pan=clamp((dx*cos(a)-dz*sin(a))/max(4,d*.51),-.87,.87);
 return [gain,pan];
}
export function ambience(ctx,master,loops,{film=false,fires=[]}={}){
 const voices=sources.map(source=>{
  const spec=source.sound==='canvas'?{...source,fires}:source;
  const node=ctx.createBufferSource(),level=ctx.createGain();
  let samples=loops[spec.sound];
  const buf=ctx.createBuffer(1,samples.length,rate);
  buf.copyToChannel(samples,0);
  node.buffer=buf;node.loop=true;
  level.gain.value=0;
  const stereo=ctx.createStereoPanner();
  node.connect(level).connect(stereo).connect(master);
  if(film){
   const count=1601,curve=new Float32Array(count),pan=new Float32Array(count);
   for(let i=0;i<count;i++){
    let t=i/20;
    [curve[i],pan[i]]=nearSound(spec,tour(t),t);
   }
   level.gain.setValueCurveAtTime(curve,0,80);
   stereo.pan.setValueCurveAtTime(pan,0,80);
  }
  return {spec,node,level,stereo};
 });
 let last=-2;
 return {
  start(at,offset){
   for(const {node} of voices)node.start(at,mod(offset,node.buffer.duration));
  },
  stop(at){for(const {node} of voices)node.stop(at)},
  update(pose,t){
   const now=ctx.currentTime;
   if(now-last<.033)return;
   last=now;
   for(const {spec,level,stereo} of voices){
    const [gain,pan]=nearSound(spec,pose,t);
    level.gain.setTargetAtTime(gain,now,.043);
    stereo.pan.setTargetAtTime(pan,now,.053);
   }
  }
 };
}
