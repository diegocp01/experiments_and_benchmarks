// All of the Web Audio cues are driven by the same 90 Hz world as the
// renderer. Export runs the graph in an OfflineAudioContext at simulation
// time. No samples are streamed, including in the single HTML file.
import field from '../public/audio/field.mp3'
import pacific from '../public/audio/pacific.mp3'
import {atlas} from './audio-atlas.js'
import {clamp,smooth} from './math.js'
import cable1 from '../public/audio/v3/cable-1.mp3'
import cable2 from '../public/audio/v3/cable-2.mp3'
import cable3 from '../public/audio/v3/cable-3.mp3'
import cable4 from '../public/audio/v3/cable-4.mp3'
import crash1 from '../public/audio/v3/crash-1.mp3'
import girder1 from '../public/audio/v3/girder-1.mp3'
import girder2 from '../public/audio/v3/girder-2.mp3'
import girder3 from '../public/audio/v3/girder-3.mp3'
import girder4 from '../public/audio/v3/girder-4.mp3'
import pavement1 from '../public/audio/v3/pavement-1.mp3'
import pavement2 from '../public/audio/v3/pavement-2.mp3'
import pavement3 from '../public/audio/v3/pavement-3.mp3'
import pavement4 from '../public/audio/v3/pavement-4.mp3'
import surge1 from '../public/audio/v3/surge-1.mp3'
import surge2 from '../public/audio/v3/surge-2.mp3'
import surge3 from '../public/audio/v3/surge-3.mp3'
import surge4 from '../public/audio/v3/surge-4.mp3'
const takes={surge1,surge2,surge3,surge4,cable1,cable2,cable3,cable4,crash1,girder1,girder2,girder3,girder4,pavement1,pavement2,pavement3,pavement4}
const trim={surge:[.108,.006,.015,.083],cable:[.118,.185,.182,.079],girder:[.12,.119,.24,.17],pavement:[.71,1.31,1.25,.485],crash:[.015]}
const substitute={cable:'snap',girder:'strain',pavement:'crack',crash:'crunch'}
const embeddedClean=typeof __CLEAN_AUDIO__!=='undefined'&&__CLEAN_AUDIO__
const abs=Math.abs,min=Math.min,max=Math.max,sqrt=Math.sqrt
const events=new Set(['snap','whip','joint','tear','spall','fissure','crack','aftershock','splash','rock','land','glass','tink','impact','rail','metal','skid'])
const large=new Set(['tear','snap','splash','aftershock','rock','crack'])
const seconds={snap:1.19,whip:.84,joint:.5,tear:1.43,spall:.45,fissure:.72,crack:.78,aftershock:1,splash:1.28,rock:.77,land:.25,glass:.34,tink:.108,impact:.27,rail:.32,metal:.32,skid:.62}
const radioTime=35
const automation=(p,x,t,tau=.046)=>p.setTargetAtTime(x,t,tau)
function graph(ctx,bank,clean,offline){
 const connect=(dst,val=1)=>{const g=ctx.createGain();g.gain.value=val;g.connect(dst);return g}
 const compressor=ctx.createDynamicsCompressor()
 Object.assign(compressor.threshold,{value:-10});compressor.knee.value=10;compressor.ratio.value=6;compressor.attack.value=.002;compressor.release.value=.21
 compressor.connect(connect(ctx.destination,.846))
 const master=connect(compressor,0),dry=connect(master),inside=connect(master),window=ctx.createBiquadFilter()
 window.type='lowpass';window.Q.value=-1.2;window.frequency.value=3100;window.connect(master)
 const outside=connect(window),distanceFilter=ctx.createBiquadFilter()
 distanceFilter.type='lowpass';distanceFilter.frequency.value=1950;distanceFilter.Q.value=-1;distanceFilter.connect(outside)
 const far=connect(distanceFilter),echo=connect(outside,.175)
 // A pair of diffuse early reflections from the truss and tower faces.
 for(let [lag,pitch,side] of [[.097,2500,-.56],[.181,1710,.58]]){
  const delay=ctx.createDelay(.3),lp=ctx.createBiquadFilter(),pan=ctx.createStereoPanner()
  delay.delayTime.value=lag;lp.frequency.value=pitch;lp.Q.value=-2;pan.pan.value=side
  echo.connect(delay).connect(lp).connect(pan).connect(window)
 }
 let loops={},voices=new Set(),recent={},queue=[],prev=-1,serial=0,buckle=0,radio=null,radioAt=0,visible=true
 let surgeIndex=0,hits={},maxDelay=0,played=0,anchor=0
 const now=()=>offline?anchor:ctx.currentTime
 function sample(name,level,pan,rate,bus,loop=false,dt=0,offset=0){
  let index=atlas[name],buffer=index?bank.field:bank[name]
  if(!buffer)return
  let a=index?index[0]:0,duration=index?index[1]:buffer.duration
  if(!loop&&offset>=duration-.015)return
  let at=now()+dt
  const src=ctx.createBufferSource(),gain=ctx.createGain(),lr=ctx.createStereoPanner()
  src.buffer=buffer;src.playbackRate.value=rate;gain.gain.value=level;lr.pan.value=clamp(pan,-1,1)
  src.connect(gain).connect(lr).connect(bus)
  if(!loop&&bus!==inside&&bus!==dry)lr.connect(echo)
  const entry={src,gain:gain.gain,pan:lr.pan,rate:src.playbackRate}
  if(loop){src.loop=true;src.loopStart=a;src.loopEnd=a+duration;src.start(at,a+offset%duration)}
  else{
   src.start(at,a+offset,duration-offset);played++;hits[name]=(hits[name]||0)+1
   if(!offline){voices.add(entry);src.onended=()=>voices.delete(entry)}
  }
  return entry
 }
 function bed(name,level,pan,rate,bus=outside,alias=name){
  let g=loops[alias]
  if(!g)g=loops[alias]=sample(name,0,pan,rate,bus,true,0,alias===name?0:1.259)
  if(!g)return
  let at=now()
  if(g.l===undefined||abs(g.l-level)>.001){automation(g.gain,level,at,.064);g.l=level}
  if(g.p===undefined||abs(g.p-pan)>.015){automation(g.pan,clamp(pan,-1,1),at,.071);g.p=pan}
  if(g.r===undefined||abs(g.r-rate)>.003){automation(g.rate,rate,at,.041);g.r=rate}
 }
 function tail(voice){
  if(!voice)return
  const at=now()
  voice.gain.cancelScheduledValues(at);automation(voice.gain,0,at,.009)
  try{voice.src.stop(at+.046)}catch{}
 }
 function flush(){
  for(let v of voices)tail(v)
  voices.clear();radio=null;queue=[];recent={};prev=-1;serial=buckle=0
 }
 const mute=()=>automation(master.gain,0,now(),.014)
 function update(s){
  let t=s.time,p=s.player,cam=s.camera,eye=cam.position,r=cam.matrixWorld.elements
  if(offline)anchor=t
  if(!offline&&(s.paused||!visible||s.muted||ctx.state!=='running')){
   if(prev!==-1){mute();flush()}
   return
  }
  if(prev>t+.003||prev>=0&&t-prev>.61)flush()
  if(prev===t)return
  let start=prev<0,at=now(),cabin=s.view==='driver',span=s.span,water=p.wet&&cabin,exposed=!!p.glass
  let v=abs(p.speed),throttle=p.control.gas||0,gas=p.control.hand?0:throttle
  let finished=span.survived?t-span.survived:-1,after=span.finale?t-span.finale:-1
  const radius=o=>Math.hypot(o.x-eye.x,o.y-eye.y,o.z-eye.z)
  const pan=(o,d)=>clamp(((o.x-eye.x)*r[0]+(o.y-eye.y)*r[1]+(o.z-eye.z)*r[2])/max(d,.65),-.96,.96)
  const carD=radius(p),carPan=pan(p,carD),proximity=1/(1+max(0,carD-3)*.074)
  const below=smooth(67,22,eye.y),over=1-below,shock=after>0?smooth(0,.7,after)*smooth(15,5,after):0
  let quake=min(1.35,p.quake+shock*.91),swell=smooth(18,19,t)*(.17+.16*Math.sin(t*2.35)**2)
  if(start){automation(master.gain,1.21,at,.069);prev=t-.001}
  automation(inside.gain,cabin?(water?.13:1):.036*proximity,at,.076)
  automation(outside.gain,cabin?(water?.16:exposed?.83:.675):1,at,.084)
  automation(window.frequency,water?481:cabin?(exposed?5830:3250):16600,at,.065)
  if(t<radioTime){
   if(!radio||abs(at-radioAt-t)>.32){
    tail(radio);radio=sample('pacific',0,.04,1,inside,false,0,t);radioAt=at-t
   }
   if(radio)automation(radio.gain,t>21?.425:.325,at,.038)
  }
  const engine=p.wet?0:proximity*(cabin?1:1.37),rpm=clamp(p.rpm/1500,.493,4.3)
  bed('motor',engine*(.092+.073*gas+.031*smooth(20,40,v)),carPan*.43,rpm,dry)
  bed('growl',engine*(.035+.104*gas+.026*p.engineDamage),carPan*.62,rpm*.891,dry)
  bed('asphalt',(.036+.148*clamp(v/24))*proximity*(p.contact/4)**.5,carPan*.49,.71+v*.023,dry)
  bed('air',p.wet?0:.054,.16,1,inside)
  bed('wind',.074+.144*clamp(v/34)*proximity+.071*below+.063*swell,.38,.78+min(.44,v*.012))
  bed('surf',.028+.319*below+.065*smooth(45,670,carD),-.34,.93)
  bed('ground',water?.12:(.395*quake+.115*swell*smooth(17,5,finished))*(.76+.23*Math.cos(.34*t)**2),.012,.81+quake*.208,dry)
  bed('bridge',(.197*quake+.153*swell)*smooth(26,6,finished)+.048*below,-.19,.845+.18*Math.sin(1.1*t))
  const slip=clamp((p.slip-.266)*1.16+max(0,p.brake-.57)*1.03+(p.control.hand?.58:0))
  bed('rubber',p.contact?.197*slip*smooth(1,6,v)*proximity:0,carPan*.45,.761+.29*smooth(3,30,v))
  const bike=s.traffic[3]
  let bd=radius(bike)
  bed('bike',.351*smooth(55,9,bd)/(1+bd*.188)*clamp(abs(bike.speed)/11),pan(bike,bd),.82+.028*abs(bike.speed)+.067*Math.tanh((bike.z-eye.z)*.29))
  // Two hemispheres of traffic. Project relative speed before pitch shift.
  let whoL=0,whoR=0,maxL=0,maxR=0,nearest=Infinity,sirenPan=-.5
  for(let a of s.traffic){
   if(a.offstage||a.wet)continue
   if(a.emergency&&after>0){let d=radius(a);if(d<nearest){nearest=d;sirenPan=pan(a,d)}}
   if(abs(a.z-eye.z)>38||abs(a.x-eye.x)>26||abs(a.y-eye.y)>8)continue
   let d=radius(a),rel=clamp(abs(a.vs-p.vs)/25),amp=(.76+rel*2.91)*min(1,abs(a.speed)*.09)/(3+d*d*.087)
   if(pan(a,d)<0){whoL+=amp;maxL=max(maxL,rel)}else{whoR+=amp;maxR=max(maxR,rel)}
  }
  bed('asphalt',.133*min(whoL,1.13),-.75,1.14+maxL*.32,outside,'passL')
  bed('asphalt',.127*min(whoR,1.13),.76,1.08+maxR*.4,outside,'passR')
  bed('siren',after>0?.081*smooth(2,13,after)/(1+.029*nearest):0,sirenPan,.934)
  const cue=(time,name,level,side=0,rate=1,bus=inside)=>{if(prev<time&&t>=time)sample(name,level,side,rate,bus)}
  cue(4.81,'ship',.092,.53,.89,outside);cue(14.51,'joint',.091,-.283,1.19,dry);cue(14.78,'joint',.082,.13,1.14,dry)
  cue(18.31,'rack',.114,.48,.839);cue(19.13,'rattle',.139,-.6,1.04)
  cue(20.56,'gasp',.187,-.15,1.023);cue(21.36,'horn0',.184,-.62,.93,outside)
  cue(22.19,'horn1',.152,.54,1.04,outside);cue(23.79,'horn2',.168,-.36,1.14,outside)
  cue(24.84,'rattle',.14,.56,.94);cue(26.37,'gulp',.155,-.14,.94)
  cue(25.96,'horn1',.092,.74,.856,outside);cue(28.43,'horn0',.134,-.52,1.04,outside)
  function production(family,n,amp,side,rate,bus){
   let key=family+n
   if(clean||!bank[key])sample(substitute[family],amp*.83,side,rate,bus)
   else sample(key,amp,side,rate,bus,false,0,trim[family][n-1])
  }
  if(prev<19.85&&t>=19.85)production('girder',4,.375,-.57,.85,outside)
  if(prev<23.67&&t>=23.67)production('girder',1,.34,.36,.929,outside)
  // Sheltered voices are attached to actual people who made it out of
  // stopped cars. Keep the crowd beyond the glass, off the dry bus.
  if(t>27&&t-(recent.people||0)>16.26&&finished<0&&s.pedestrians?.length){
   let near=89,source
   for(const a of s.pedestrians){
    let d=radius(a)
    if(a.y>5&&d<near){source=a;near=d}
   }
   if(source){
    sample('voices',.132/(1+.037*near),pan(source,near),.846+.082*Math.sin(t),far,false,near/343)
    recent.people=t
   }
  }
  if(finished>=0){
   const end=span.survived
   for(let [delay,l,pitch] of [[.93,.19,1.09],[2.5,.16,1.04],[4.13,.131,.97],[6.52,.11,.88],[9.7,.076,.811]])cue(end+delay,'breath',l,-.121,pitch)
   cue(end+1.83,'gulp',.136,-.07,.84);cue(end+5.8,'rack',.063,.39,.77)
  }
  function audible(e){
   if(!events.has(e.type)||e.time<prev-.025)return
   let d=radius(e)
   const own=e.vehicle===0||e.a===0||e.b===0||e.type==='glass'
   if(d>(large.has(e.type)?1900:own?190:192))return
   const lag=d/343
   queue.push({e,d,own,arrival:e.time+lag})
  }
  for(let i=s.events.length-1;i>=0&&s.events[i].id>serial;i--)audible(s.events[i])
  if(s.events.length)serial=s.events.at(-1).id
  for(let i=span.buckles.length-1;i>=0&&-span.buckles[i].id>buckle;i--)audible(span.buckles[i])
  if(span.buckles.length)buckle=-span.buckles.at(-1).id
  for(let i=queue.length-1;i>=0;i--){
   let {e,d,own,arrival}=queue[i]
   if(arrival>t)continue
   queue.splice(i,1)
   const key=e.type,kind=(own?'own':d>120?'far':'near')+key
   if(recent[kind]!=null&&t-recent[kind]<seconds[key]*(own?.51:d>145?1.75:1))continue
   recent[kind]=t
   const n=abs(e.id),u=(n*0.61803398875)%1,rate=.834+.336*u,side=pan(e,radius(e))
   const power=clamp(e.power||.1,.11,1)
   const g=(.381+.619*sqrt(power))*(own&&d<9?1:large.has(key)?1/(1+d*.00655):1/(1+d*.057))
   if(g<.043)continue
   maxDelay=max(maxDelay,d/343)
   const bus=own&&d<5?dry:d>127?far:outside
   const fx=(id,l,pitch=rate,delay=0,b=bus)=>sample(id,g*l,side,pitch,b,false,delay)
   const v3=(family,l,num=n%4+1)=>production(family,num,g*l,side,rate,bus)
   switch(key){
    case 'snap':{
      // Beyond the near tower the high, pitched part of a wire break
      // carries less than its low mechanical impulse.
      const body=.493*smooth(530,47,d)+.112
      v3('cable',body);fx('snap',.174,rate*.926)
      if(d>127)fx('punch',.329,.655*rate)
      break
    }
    case 'whip':fx('snap',.136,1.25*rate);fx('tap',.201);break
    case 'fissure':case 'spall':fx('grit',.277);fx('crack',.309);break
    case 'crack':v3('pavement',.657);fx('punch',.309);fx('grit',.26,rate,.041);break
    case 'joint':fx('joint',.371);fx(e.brace?'snap':'rack',.16);break
    case 'tear':case 'aftershock':v3('girder',.673);fx('punch',.49,.68*rate);fx('crack',.343,.84*rate,.12);break
    case 'splash':{
     const heavy=e.mass>26000
     const steel=heavy&&!clean&&bank.surge1
     if(steel)v3('surge',.69,1+surgeIndex++%4)
     fx('surfhit',steel?.52:heavy?.957:.49,rate*(heavy?.843:1.315))
     fx('punch',steel?.39:.562,rate*.686)
     break
    }
    case 'rock':fx('crunch',.364,.61*rate);break
    case 'skid':if(!own)fx('rubber',.111,rate*1.108);break
    case 'land':fx('joint',.456,.837*rate);fx('rack',.225);break
    case 'tink':fx('tap',.174);break
    case 'glass':fx('glass',.482);fx('chaff',.313,.86,.061);break
    case 'impact':case 'rail':case 'metal':{
     let fast=(e.closing||e.velocity||0)>4.31||power>.38
     if(fast&&e.other!=='road'&&key==='impact'&&t-(recent.crash||0)>2.37&&(own||d<28)){
      v3('crash',.804,1);recent.crash=t
     }
     fx('punch',own?.755:.442);fx(key==='rail'?'snap':'crunch',own?.542:.334);fx('chaff',.232,rate,.024)
     if(own){fx('rack',.331,rate,.046,inside);if(fast&&t-(recent.gasp||0)>7.4){sample('gasp',.169,-.086,rate,inside,false,.111);recent.gasp=t}}
     if(fast&&t-(recent.alarm||0)>5.6&&d<47){
       fx(n%2?'alarm':'horn1',.158,.97*rate,.28,outside);recent.alarm=t
     }
     break
    }
   }
  }
  if((quake>.38||p.hit>.24)&&t-(recent.trim||0)>1.43+.293*Math.sin(.823*t)){
   sample('rattle',.085*quake+.057*p.hit,.56*Math.cos(.89*t),.97+.19*Math.sin(3.4*t),inside)
   recent.trim=t
  }
  prev=t
 }
 return {update,reset(){mute();flush()},visibility(v){visible=v;if(!v){mute();flush()}},inspect:()=>({hits,played,maxDelay,voices:voices.size,pending:queue.length,clean})}
}
export function audioEngine(){
 const offline=new OfflineAudioContext(1,1,44100)
 let ctx=null,live=null,loaded=false,show=true,bank={},errors=[]
 const ready=Promise.all(Object.entries({field,pacific,...takes}).map(async([name,path])=>{
  if(!path)return
  try{
   let bytes=await (await fetch(path)).arrayBuffer()
   let clip=await offline.decodeAudioData(bytes)
   if(takes[name]){
    let peak=.001
    for(let ch=0;ch<clip.numberOfChannels;ch++){
     let a=clip.getChannelData(ch)
     for(let j=0;j<a.length;j++)peak=max(peak,abs(a[j]))
    }
    for(let ch=0;ch<clip.numberOfChannels;ch++){
     let a=clip.getChannelData(ch)
     for(let j=0;j<a.length;j++)a[j]*=.96/peak
    }
   }
   bank[name]=clip
  }catch(e){errors.push(name+': '+e.message)}
 })).then(()=>{loaded=true})
 function start(){
  if(!ctx){ctx=new AudioContext({latencyHint:'interactive'});live=graph(ctx,bank,embeddedClean,false)}
  if(ctx.state==='suspended')ctx.resume().catch(()=>{})
 }
 return {ready,start,update(state){
   if(!ctx&&!state.paused&&loaded&&state.time>0&&state.time<.2)start()
   if(loaded&&show)live?.update(state)
  },reset(){live?.reset()},visibility(v){show=v;live?.visibility(v)},
  inspect(){return {state:ctx?.state||'waiting',samples:Object.keys(bank).length,errors,...live?.inspect()}},
  async bounce(seconds,clean=false){
   await ready
   const ac=new OfflineAudioContext(2,Math.round(44100*seconds),44100)
   const mix=graph(ac,bank,clean||embeddedClean,true)
   return {update:mix.update,inspect:mix.inspect,render:()=>ac.startRendering(),suspend:at=>ac.suspend(at),resume:()=>ac.resume()}
  }}
}
