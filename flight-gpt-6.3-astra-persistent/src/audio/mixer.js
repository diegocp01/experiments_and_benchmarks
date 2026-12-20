import {clips as baseClips} from './atlas.js';
import {effects} from './effects.js';
const clips={...baseClips,...effects};
import {CueTrack,spatial,smooth,clamp,lerp} from './scene.js';

const names=[...new Set(Object.values(clips).map(entry=>entry[0]))];
const decoded=new Map();

export async function loadBanks(ctx) {
  const key=ctx.sampleRate;
  if(!decoded.has(key)){
    const task=Promise.all(names.map(async name=>{
      const url=new URL('audio/'+name+'.mp3',document.baseURI);
      const response=await fetch(url);
      if(!response.ok)throw new Error('Cannot load sound bank '+name+' ('+response.status+')');
      return [name,await ctx.decodeAudioData(await response.arrayBuffer())];
    })).then(entries=>Object.fromEntries(entries));
    decoded.set(key,task);
    task.catch(()=>decoded.delete(key));
  }
  return decoded.get(key);
}

function nodeGain(ctx,out,value=1) {
  const node=ctx.createGain();
  node.gain.value=value;
  if(out)node.connect(out);
  return node;
}
function filter(ctx,out,hz,type='lowpass'){
  const node=ctx.createBiquadFilter();
  node.type=type; node.Q.value=.64; node.frequency.value=hz;
  node.connect(out);
  return node;
}

export function mixer(ctx,banks,offline=false){
  const events=[],oneShots=new Set(),track=new CueTrack();
  const master=nodeGain(ctx,ctx.destination,0);
  const limiter=ctx.createWaveShaper(),curve=new Float32Array(4097);
  for(let i=0;i<curve.length;i++){
    const x=i*2/(curve.length-1)-1;
    curve[i]=Math.abs(x)<.59 ? x : Math.sign(x)*(.59+.292*Math.tanh((Math.abs(x)-.59)/.292));
  }
  limiter.curve=curve;
  limiter.connect(master);
  const compressor=ctx.createDynamicsCompressor();
  compressor.threshold.value=-10.5;
  compressor.knee.value=5;
  compressor.ratio.value=6;
  compressor.attack.value=.002;
  compressor.release.value=.175;
  compressor.connect(limiter);
  const main=filter(ctx,compressor,24,'highpass');

  // Short, unequal wall reflections on the cabin mix. No background music.
  const buses={};
  for(const name of ['room','equipment','instrument','impact','tires','ending']){
    const eq=filter(ctx,main,14900);
    buses[name]={input:nodeGain(ctx,eq),eq};
  }
  for(const [seconds,pan] of [[.009,-.75],[.018,.65]]){
    const echo=ctx.createDelay(.1),position=ctx.createStereoPanner();
    echo.delayTime.value=seconds;
    position.pan.value=pan;
    position.connect(main);
    echo.connect(filter(ctx,position,3150));
    const send=nodeGain(ctx,echo,.083);
    buses.room.input.connect(send);
    buses.instrument.input.connect(send);
  }

  let now=0,frame,initialized=false,closed=false;
  const automation=new WeakMap();
  function set(param,value,tc=.072,tolerance=.0008) {
    const prev=automation.get(param);
    if(prev!==undefined && Math.abs(value-prev)<tolerance)return;
    if(prev===undefined)param.setValueAtTime(value,now);
    else param.setTargetAtTime(value,now,tc);
    automation.set(param,value);
  }
  function bus(name,gain,cutoff){
    const b=buses[name];
    set(b.input.gain,gain,.079);
    set(b.eq.frequency,cutoff,.074,14);
  }
  const beds=[];
  function bed(key,offset=0) {
    const [name,start,duration]=clips[key];
    const source=ctx.createBufferSource(), pan=ctx.createStereoPanner();
    const gain=nodeGain(ctx,main,0);
    const eq=filter(ctx,pan,8900);
    source.buffer=banks[name];
    source.loop=true;
    source.loopStart=start;
    source.loopEnd=start+duration;
    source.connect(eq);pan.connect(gain);
    source.start(offline?0:ctx.currentTime,start+duration*offset);
    beds.push(source);
    return (level,rate,position,lowpass,tc=.103)=>{
      set(gain.gain,level,tc);
      set(source.playbackRate,rate,.104,.0009);
      set(pan.pan,position,.052,.003);
      set(eq.frequency,lowpass,.062,19);
    };
  }
  const seat=bed('seat'),fanLeft=bed('fan',.812),fanRight=bed('fan',.33);
  const coreLeft=bed('core',.79),coreRight=bed('core',.19);
  const wind=bed('windmill',.44),flowL=bed('flow',.79),flowR=bed('flow',.287);
  const pavement=bed('pavement',.268);
  const scrape=bed('pavement',.583),grind=bed('flow',.238);
  const moving=[];
  function emit(when,key,busName,location,level,rate,cutoff) {
    const [name,start,duration]=clips[key];
    const source=ctx.createBufferSource(),panner=ctx.createStereoPanner();
    const gain=nodeGain(ctx,buses[busName].input,level);
    const eq=filter(ctx,panner,cutoff);
    panner.connect(gain);source.connect(eq);
    source.buffer=banks[name];
    source.playbackRate.value=rate;
    const at=offline?Math.max(0,when):Math.max(when,ctx.currentTime);
    if(location) {
      const p=spatial(frame,location);
      const spread=busName==='impact'?.63:busName==='instrument'?.51:.823;
      panner.pan.value=p.pan*spread;
      eq.frequency.value=cutoff*(.82+.18*p.front);
      if(duration>.28)moving.push({pan:panner.pan,eq:eq.frequency,spread,location,cutoff,until:at+duration/rate});
    }
    source.start(at,start,duration);
    source.stop(at+duration/rate);
    if(!offline){
      oneShots.add(source);
      source.onended=()=>{
        oneShots.delete(source);
        source.disconnect();eq.disconnect();panner.disconnect();gain.disconnect();
      };
    }
    events.push({time:at,t:frame.t,key,location});
    if(!offline && events.length>100)events.shift();
  }

  function clearShots(){
    for(const src of oneShots)src.stop();
    oneShots.clear();
    moving.length=0;
    track.reset();
  }

  function update(f,at){
    if(closed)return;
    frame=f;now=at;
    const restarted=track.last && (f.t+.001<track.last.t || f.t-track.last.t>1.01);
    if(restarted && !offline)clearShots();
    if(!initialized){
      master.gain.setValueAtTime(0,now);
      master.gain.setTargetAtTime(f.muted||f.paused?0:.93,now,.042);
      automation.set(master.gain,f.muted||f.paused?0:.93);
      initialized=true;
    }
    set(master.gain,f.muted||f.paused?0:.93,.012);
    const outside=f.view==='chase' || f.view==='cinematic';
    const passenger=1-smooth(20.94,22.53,f.t);
    const crashed=f.phase==='crash';
    const age=f.end===null?0:Math.max(0,f.t-f.end);
    const failed=clamp((f.t-18)*3.8);
    const movingAir=clamp(f.airspeed/88,0,1.4);
    const rolling=f.touch!==null && (!crashed || f.runoff) ? smooth(0,8,f.speed)*clamp(f.contacts/2):0;
    const wave=smooth(17.99,18.12,f.t)*(1-smooth(18.49,20.42,f.t));
    const survival=crashed ? Math.exp(-age*.935) : 1;
    const cabin=outside ? .037:lerp(.57,1,passenger);
    const interiorView=outside ? .22:1;
    bus('room',outside?.12:.20+.8*passenger,2000+10900*passenger);
    bus('equipment',outside?.57:.97,outside?10800:5200);
    bus('instrument',outside?.704:.94,outside?3910:8110);
    bus('impact',.98,outside?13900:9380-wave*2150);
    bus('tires',outside?1.21:.59,outside?11800:2630);
    bus('ending',1,11500);

    // The two spools have different phase, pitch and azimuth. The failed
    // rotor takes a separate signal once it is driven by air through the duct.
    const left=spatial(f,'left'),right=spatial(f,'right');
    const bleed=1-.59*wave;
    const fanLevel=(outside?.482:.18)*survival*bleed;
    const coreLevel=(outside?.265:.077)*survival*bleed;
    const fanFilter=outside?11300:lerp(1570,2620,passenger);
    const perspective=p=>outside?clamp(47/Math.max(10,p.distance),.45,1.25):clamp(7.6/(p.distance+1.8),.48,1.36);
    const direction=p=>.78+.22*p.front;
    const flutter=.0028*Math.sin(3.1*f.t)+.0031*Math.cos(1.7*f.t);
    fanLeft(fanLevel*clamp(.18+f.n1L*1.67,0,1.38)*perspective(left)*(1-failed),
      Math.max(.18,f.n1L/.65+flutter),left.pan*.72,fanFilter*direction(left),.057);
    fanRight(fanLevel*clamp(.18+f.n1R*1.59,0,1.43)*perspective(right),
      f.n1R/.65-flutter,right.pan*.72,fanFilter*direction(right));
    const facingIntake=clamp((-3.8-f.ear[2])/Math.max(8,right.distance),-1,1);
    const coreFilter=outside ? 10500+2450*facingIntake : 2370+810*passenger;
    coreLeft(coreLevel*(.51+.87*f.n1L)*perspective(left)*(1-failed),
      .679+.501*f.n1L-flutter,left.pan*.92,coreFilter*direction(left),.043);
    coreRight(coreLevel*(.54+.88*f.n1R)*perspective(right),
      .672+.506*f.n1R+flutter,right.pan*.92,coreFilter*direction(right));
    wind((outside?.197:.104)*failed*survival*movingAir*perspective(left),clamp(f.n1L/.071,.15,1.14),left.pan*.79,
      (outside?5600:1710)*direction(left));
    seat(.35*cabin*(.28+.72*movingAir)*survival*bleed,.976+.028*movingAir,
      -.068*left.pan,lerp(2890,7800,passenger)-wave*1610);
    const buffeting=.23*f.stall+.18*Math.min(.9,Math.abs(f.load-1))+.007*Math.sin(f.t*1.52);
    const rush=(outside?.302:.163)+buffeting+.091*f.gear+.043*f.flaps;
    const volume=rush*movingAir**1.43*survival*bleed;
    const flowCutoff=outside?5520:lerp(4660,2190,passenger);
    flowL(volume*.71,.39+.68*movingAir,-.62,flowCutoff);
    flowR(volume*.66,.406+.673*movingAir,.62,flowCutoff*1.13);
    pavement((.34+.27*interiorView+.09*f.brakes)*rolling*(.23+.77*clamp(f.speed/64)),
      .29+.783*clamp(f.speed/69),.085*Math.sin(f.t*2.3),outside?5100:1590,.061);

    const abrasion=f.abrasion||0;
    scrape(.84*abrasion,.43+.72*clamp(f.speed/82),-.22,3300,.051);
    grind(.43*abrasion,.65+.85*clamp(f.speed/82),.28,6300,.043);
    track.tick(f,at,emit);
    for(let i=moving.length-1;i>=0;i--){
      const item=moving[i];
      if(at>item.until){moving.splice(i,1);continue}
      const p=spatial(f,item.location);
      set(item.pan,p.pan*item.spread,.046,.006);
      set(item.eq,item.cutoff*(.82+.18*p.front),.06,70);
    }
  }
  return {
    events,update,clearShots,
    dispose(){
      closed=true;
      clearShots();
      for(const src of beds)src.stop();
      master.disconnect();
    }
  };
}
