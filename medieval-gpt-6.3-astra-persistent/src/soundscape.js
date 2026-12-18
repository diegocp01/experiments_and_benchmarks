import {local} from './files.js';
// Original ElevenLabs Sound Effects v3 takes. Leading silence is measured
// from each recording so the audible attack lands on the simulation cue.
import {abs,cos,sin,clamp,hypot,loop,max,min,mix,mod,PI,smooth} from './math.js';
import {bells,intensity,shots} from './score.js';
import {leadHorse,bridleRoad,lanePosition} from './tracks.js';
import {interruption} from './feast.js';
import {roomAt} from './section.js';
import {tour} from './direction.js';

export const trims={
 'war-cries':0,answer:0,voices:0,table:0,whinny:.133,neigh:.093,
 toll:.155,masonry:.027,rubble:.006,gravel:.092
};

export async function loadRecordings(ctx){
 const bank={};
 await Promise.all(Object.keys(trims).map(async name=>{
  try{
   const response=await fetch(local('audio/'+name+'.mp3'));
   if(!response.ok)throw Error('HTTP '+response.status);
   const raw=await ctx.decodeAudioData(await response.arrayBuffer());
   const mono=ctx.createBuffer(1,raw.length,raw.sampleRate);
   const data=mono.getChannelData(0);
   for(let c=0;c<raw.numberOfChannels;c++){
    const part=raw.getChannelData(c);
    for(let i=0;i<data.length;i++)data[i]+=part[i]/raw.numberOfChannels;
   }
   let peak=0;
   for(let i=0;i<data.length;i++)peak=max(peak,abs(data[i]));
   if(!(peak>.001&&raw.duration>trims[name]+.1))throw Error('empty take');
   for(let i=0;i<data.length;i++){
    const sample=data[i]/peak;
    // A single cup hits the table much louder than the conversation.
    data[i]=name==='table'?Math.tanh(2.35*sample):sample;
   }
   bank[name]=mono;
  }catch(error){
   // The synthesized score and foley remain playable on their own.
   console.warn('Unavailable sound effect',name,error.message);
  }
 }));
 return bank;
}

const diner={p:[7.46,14,15.8],seed:2.1,a:0};
export function soundCues(){
 const list=[];
 const add=(kind,name,time,point,level,speed=1,attack=.004,release=.16)=>
  list.push({kind,name,time:mod(time,loop),point,level,speed,attack,release});
 // The two sides of the field answer each other. The fades overlap and
 // the changes of pace keep the same shout from repeating on every bar.
 const fronts=[[-39,3,26],[38,4,23],[-34,4,-31],[33,3,-30]];
 for(let i=0;i<12;i++){
  const t=i*loop/12-3.57;
  add('crowd',i%2?'answer':'war-cries',t,fronts[i%4],
   i%2?.484:.538,[.917,1.03,1.051,.973,.945,.885][i%6],1.29,1.81);
 }
 for(let i=0;i<10;i++){
  add('hall',i%2?'voices':'table',6.1+8*i,[i%2?5.6:9.7,14,15.72],
   i%2?.436:.424,[.947,.914,.922,.938,.928][i%5],.48,.59);
 }
 // Stable calls start on the horses' head tosses. The cavalry calls move
 // with the same lead mount that the camera and hoof sounds follow.
 for(const [t,stall] of [[10.1,0],[19.4,1],[35.3,2],[49,1],[60.5,0],[70.9,2]]){
  add('stall',stall===1?'neigh':'whinny',t,[8.917+1.994*stall,9.06,16.13],
   stall===1?.31:.368,.93+.061*stall,.031);
 }
 for(const [t,rate] of [[4.98,1.051],[17.99,.924],[34.12,1.023],[53.28,.959],[64.1,1.087],[74.96,.897]]){
  add('rider',rate>1?'whinny':'neigh',t,null,.375,rate,.031);
 }
 for(const [i,time] of bells.entries()){
  add('bell','toll',time,[0,31.18,2.16],i%4===0?.49:.407,.965+(i%2)*.003);
 }
 // Each impact follows its resolved contact point. The moat keeps its
 // own synthesized splashes. The denser last volley uses shorter tails.
 for(const hit of shots){
  if(hit.water)continue;
  const big=hit.power>=1.41;
  const name=big?'masonry':['gravel','rubble','masonry'][hit.id%3];
  add('stone',name,hit.land,hit.to,(big?.467:.461)*Math.sqrt(hit.power),
   (big?.823:.934)+.036*(hit.id%6),.002,hit.land>60?.484:.207);
 }
 return list;
}

function ear(pose){
 const [x,y,z,a,b,d]=pose;
 return [x+d*cos(b)*sin(a),y+d*sin(b),z+d*cos(b)*cos(a)];
}
export function bedLevel(pose){
 const eye=ear(pose);
 return roomAt(eye)?(eye[1]<5?.443:.563):.81;
}
export function perspective(cue,pose,t){
 const eye=ear(pose),a=pose[3];
 const inside=!!roomAt(eye);
 let p=cue.point;
 if(cue.kind==='rider'){
  const [u,v]=lanePosition(bridleRoad.angle(leadHorse-t*PI/20),2.681);
  p=[u,2.71,v];
 }
 const dx=p[0]-eye[0],dy=p[1]-eye[1],dz=p[2]-eye[2];
 const distance=hypot(dx,dy,dz);
 const pan=clamp((dx*cos(a)-dz*sin(a))/max(4,distance*.86),-.79,.79);
 const close=1-smooth(3,74,distance);
 const outdoor=inside?.184:1-smooth(110,310,distance)*.91;
 let gain,cutoff;
 switch(cue.kind){
  case 'hall':
  case 'stall': {
   const hall=cue.kind==='hall';
   // A timber floor between storeys blocks more than the same distance
   // along the table. Diners fall quiet when the masonry shakes.
   const gap=hypot(dx,dy*2.45,dz);
   gain=1-smooth(3.92,hall?14:9.73,gap);
   if(hall)gain*=1-.81*interruption(diner,t).strength;
   cutoff=mix(900,10600,gain);
   break;
  }
  case 'rider':
   gain=outdoor*(.156+.844*(1-smooth(6,48,distance)));
   cutoff=inside?975:2300+7800*close;
   break;
  case 'crowd':
   gain=outdoor*(.66+.52*close)*(.81+.55*intensity(t));
   cutoff=inside?950:2650+3900*close;
   break;
  case 'bell':
   gain=(inside?.51:1)*(.682+1.08*close)*(1-.91*smooth(110,308,distance));
   cutoff=inside?2030:4550+5800*close;
   break;
  case 'stone':
   gain=(inside?.43:1)*(.693+.496*close)*(1-.93*smooth(100,289,distance));
   cutoff=inside?1390:5280+6900*close;
   break;
 }
 return [gain*cue.level,pan,cutoff];
}

// Schedule against the audio clock. A source that was sounding when the
// viewer unmuted starts partway through its buffer. Its next occurrence is
// queued from the original time, never from the end notification time.
export function recordedLayers(ctx,output,bank,{film=false}={}){
 const bus=ctx.createBiquadFilter();
 bus.type='highpass';bus.frequency.value=39;bus.Q.value=-1;
 bus.connect(output);
 const voices=new Set();
 let previous=-1,retired=false;
 function place(v,when,pose,t,immediate){
  const values=perspective(v.cue,pose,t);
  v.params.forEach((p,i)=>{
   if(immediate)p.setValueAtTime(values[i],when);
   else p.setTargetAtTime(values[i],when,.042);
  });
 }
 function start(at,offset,pose){
  for(const cue of soundCues()){
   const buffer=bank[cue.name];
   if(!buffer)continue;
   const trim=trims[cue.name];
   const duration=(buffer.duration-trim)/cue.speed;
   function queue(time,repeat){
    const begin=max(time,at),end=time+duration;
    if(end<=begin)return;
    const source=ctx.createBufferSource(),env=ctx.createGain();
    const filter=ctx.createBiquadFilter(),gain=ctx.createGain(),stereo=ctx.createStereoPanner();
    source.buffer=buffer;source.playbackRate.value=cue.speed;
    filter.type='lowpass';filter.Q.value=-2;gain.gain.value=0;
    source.connect(env).connect(filter).connect(gain).connect(stereo).connect(bus);
    const amp=env.gain;
    amp.setValueAtTime(min(1,(begin-time)/cue.attack,(end-begin)/cue.release),begin);
    if(time+cue.attack>begin)amp.linearRampToValueAtTime(1,time+cue.attack);
    if(end-cue.release>begin)amp.setValueAtTime(1,end-cue.release);
    amp.linearRampToValueAtTime(0,end);
    const v={begin,end,cue,source,params:[gain.gain,stereo.pan,filter.frequency]};
    if(film){
     const length=min(end,ctx.length/ctx.sampleRate)-begin,steps=max(2,Math.ceil(length*30)+1);
     const curves=v.params.map(()=>new Float32Array(steps));
     for(let j=0;j<steps;j++){
      const t=mod(begin+length*j/(steps-1),loop),values=perspective(cue,tour(t),t);
      for(let k=0;k<3;k++)curves[k][j]=values[k];
     }
     v.params.forEach((p,k)=>p.setValueCurveAtTime(curves[k],begin,length));
    }else{
     if(begin===at)place(v,at,pose,offset,true);
     voices.add(v);
     source.onended=()=>{
      voices.delete(v);
      source.disconnect();env.disconnect();filter.disconnect();gain.disconnect();stereo.disconnect();
      if(repeat&&!retired)queue(time+loop,true);
     };
    }
    source.start(begin,trim+(begin-time)*cue.speed);
   }
   const next=at+mod(cue.time-offset,loop);
   if(next-loop+duration>at)queue(next-loop,false);
   queue(next,!film);
   if(film&&next+loop<ctx.length/ctx.sampleRate)queue(next+loop,false);
  }
 }
 function update(pose,t){
  const now=ctx.currentTime;
  if(now-previous<.025)return;
  previous=now;
  for(const v of voices){
   if(v.begin>now+.085||v.end<now)continue;
   place(v,max(v.begin,now),pose,t,v.begin>=now);
  }
 }
 // Cancelling the current cut must also cancel the sources waiting
 // for later cues. Their onended callbacks must not schedule the next lap.
 function stop(at){
  retired=true;
  for(const v of voices)v.source.stop(at);
 }
 return {start,update,stop};
}
