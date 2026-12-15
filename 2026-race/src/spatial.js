// Free camera. A separate Web Audio mix keeps moving with the listener even
// when the filmed version cuts to a trackside or overhead perspective.
import {pt} from './track'
import {ease,sat} from './timing'
export function spatial(sound){
 let ac,buffer,master,film,playing=false,voices=[],failed=false
 const smooth=(p,v,t=.045)=>p.setTargetAtTime(v,ac.currentTime,t)
 function init(){
  if(!window.AudioContext||!ASSETS.orbit||failed)return
  if(!ac)try{
   ac=new AudioContext()
   const bytes=Uint8Array.from(atob(ASSETS.orbit),c=>c.charCodeAt(0))
   ac.decodeAudioData(bytes.buffer).then(b=>{buffer=b}).catch(()=>{failed=true})
   master=ac.createGain();master.gain.value=0
   const safety=ac.createDynamicsCompressor()
   safety.threshold.value=-6;safety.knee.value=6;safety.ratio.value=6
   safety.attack.value=.003;safety.release.value=.12
   master.connect(safety).connect(ac.destination)
   film=ac.createGain()
   film.connect(ac.destination)
   ac.createMediaElementSource(sound).connect(film)
  }catch{failed=true}
  if(ac?.state==='suspended')ac.resume().catch(()=>{})
 }
 function stop(){
  if(!voices.length)return
  smooth(master.gain,0,.012)
  for(const v of voices)v.src.stop(ac.currentTime+.067)
  voices=[]
 }
 function set(active){
  playing=active
  if(active)init()
  else{
   stop()
   if(film){film.gain.cancelScheduledValues(ac.currentTime);film.gain.setValueAtTime(1,ac.currentTime)}
  }
 }
 function start(t){
  voices=ASSETS.regions.map(([a,b],i)=>{
   const src=ac.createBufferSource(),lp=ac.createBiquadFilter(),pan=ac.createStereoPanner(),g=ac.createGain()
   src.buffer=buffer;src.loop=true;src.loopStart=a;src.loopEnd=b
   lp.type='lowpass';lp.Q.value=-3;g.gain.value=0
   src.connect(lp).connect(pan).connect(g).connect(master)
   src.start(0,a+(t+i*2.53)%(b-a))
   return {src,lp,pan,g}
  })
 }
 function update({t,pack},cam,cars,free){
  if(!playing||failed||!buffer||ac.state!=='running')return
  const amount=free?1-ease((t-70.99)/.83):0
  if(!amount&&!voices.length)return
  if(amount&&!voices.length)start(t)
  smooth(film.gain,Math.sqrt(1-amount),.055)
  if(!amount){stop();return}
  smooth(master.gain,Math.sqrt(amount),.058)
  const home=pack[free.focus].show?free.focus:2
  for(let i=0;i<pack.length;i++){
   const car=pack[i],v=voices[i]
   if(!car.show){smooth(v.g.gain,0);continue}
   const point=pt(car.s-.98,car.x,.65).applyMatrix4(cam.matrixWorldInverse)
   const d=Math.max(1.75,point.length())
   const dv=(cars[i].speed-cars[home].speed)*(pack[home].s-car.s-free.r*Math.cos(free.theta))/d
   const rate=(.985+i*.005)*(.85+.16*sat((cars[i].speed-24)/26))*(1+Math.max(-.042,Math.min(.042,dv/343)))
   const rear=(1+Math.cos(free.theta)*Math.cos(free.phi))*.5
   const level=(i===home?.95:.64)*Math.pow(6.5/(d+2),.85)*(.77+.25*rear)
   smooth(v.g.gain,Math.min(1.16,level))
   smooth(v.pan.pan,Math.max(-.95,Math.min(.95,1.35*point.x/d)),.024)
   smooth(v.lp.frequency,Math.min(17500,(10500+6300*rear)/(1+.047*d)))
   smooth(v.src.playbackRate,rate,.096)
  }
  const air=voices[5],stands=voices[6]
  smooth(air.g.gain,.095+.076*sat((cars[home].speed-25)/30))
  smooth(air.lp.frequency,9400)
  smooth(stands.g.gain,.039+free.r*.0028+.13*ease((t-68)/3))
  smooth(stands.pan.pan,.5*Math.sin(free.theta+.8))
  smooth(stands.lp.frequency,2700)
 }
 return {set,update}
}
