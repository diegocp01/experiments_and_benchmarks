// Offline film mix using the ElevenLabs recordings in sound/samples only.
// FFMPEG=/path/to/ffmpeg node sound/mix.mjs
// SAMPLES, OUT_BASE, PEAKS (JSON file stem -> seconds), GAINS (JSON role -> dB)
// and STEMS (JSON role -> filename or list of filenames) are optional overrides.
// --plan inspects camera timing only, without reading or writing audio.
import {execFileSync,spawnSync} from 'node:child_process'
import {readdirSync, mkdtempSync, renameSync, rmSync, mkdirSync} from 'node:fs'
import {fileURLToPath} from 'node:url'
import {basename, dirname, extname, join, resolve} from 'node:path'
import {build} from 'esbuild'

const here=fileURLToPath(new URL('.',import.meta.url)), root=resolve(here,'..')
const {env}=process, ff=env.FFMPEG||'ffmpeg'
const samples=resolve(env.SAMPLES||join(here,'samples'))
const base=resolve(env.OUT_BASE||join(here,'race'))
const peaks=JSON.parse(env.PEAKS||'{}'), gains=JSON.parse(env.GAINS||'{}')
const R=48000, duration=76, count=duration*R, motionHz=200, step=R/motionHz
const clamp=(v,min=0,max=1)=>Math.min(max,Math.max(min,v))
const fade=x=>(x=clamp(x),x*x*(3-2*x))
const db=d=>Math.pow(10,d/20)
const lerp=(a,b,x)=>a+(b-a)*x
const frame=t=>Math.round(R*t)
const bus=()=>new Float32Array(count*2)

// Use the camera transforms and car centres from the same cut as the film.
// These 5 ms control points are interpolated at audio rate in the mixer.
const {outputFiles}=await build({
  stdin:{contents:`
    export {state,gateTime} from './src/timing.js'
    export {pt} from './src/track.js'
    export {compose} from './src/camera.js'
    export {PerspectiveCamera} from 'three'
  `,resolveDir:root},bundle:true,platform:'node',write:false,format:'esm'
})
const {state,gateTime,pt,compose,PerspectiveCamera}=await import('data:text/javascript;base64,'+Buffer.from(outputFiles[0].contents).toString('base64'))
const camera=new PerspectiveCamera(42,16/9,.075,560)
const tracks=[]
for(let n=0;n<=duration*motionHz;n++){
  const t=n/motionHz, play=Math.min(t,72.06), st=state(t)
  if(play<t){const frozen=state(play);st.d=frozen.d;st.pack=frozen.pack}
  const {cut}=compose(camera,st,null)
  const cars=st.pack.map(a=>{
    const point=pt(a.s-.67,a.x,.62).applyMatrix4(camera.matrixWorldInverse)
    const d=Math.max(1.35,point.length()), pan=clamp(1.32*point.x/d,-.93,.93)
    const before=tracks.at(-1)?.cars[a.idx]
    const speed=before?(a.s-before.s)*motionHz:26
    const radial=before&&tracks.at(-1).cut===cut?clamp((d-before.d)*motionHz,-50,50):0
    return {d,pan,s:a.s,speed,radial,visible:a.show}
  })
  tracks.push({t,cut,cars})
}
const cuts=tracks.filter((p,i)=>!i||p.cut!==tracks[i-1].cut)
const passList=[
  {cut:2,at:14.70,sign:-1,rate:.966},
  {cut:5,at:32.70,sign:1,rate:1.044},
  {cut:9,at:56.70,sign:-1,rate:1.014},
  {cut:24,at:gateTime(11),sign:1,rate:1.092}
]
const passes=new Map(passList.map(p=>[p.cut,p]))
if(process.argv.includes('--plan')){
  console.table(cuts.map(({t,cut})=>({start:t,cut,pass:passes.get(cut)?.at||''})))
  process.exit(0)
}

// Role names can include a number for alternate takes. Unrelated files, prior
// masters and other folders are never used as fallback content.
const roles={
  launch:/^(?:launch|start|grid)/,onboard:/^(?:onboard|cockpit|driver)/,
  cruise:/^(?:cruise)/,engine:/^(?:engine|close|single|rpm|motor|accel|exhaust)/,
  pack:/^(?:pack|field|racepack|chase|peloton|convoy)/,
  pass:/^(?:pass|fly|trackside|doppler|by)/,
  wind:/^(?:wind|air|road|tires?|tyres?|speed)/,
  crowd:/^(?:crowd|stadium|fans|cheer|grandstand)/,
  gate:/^(?:gate|whoosh|gantry|swoosh|checkpoint)/,
  finish:/^(?:finish|victory|celebration|podium)/
}
const explicit=JSON.parse(env.STEMS||'{}'), files=Object.fromEntries(Object.keys(roles).map(k=>[k,[]]))
for(const file of readdirSync(samples).sort()){
  if(!/\.(?:mp3|wav|flac|aiff?|ogg|opus|m4a)$/i.test(file)) continue
  const stem=basename(file,extname(file)).toLowerCase().replace(/^\d+[._-]?/,'').replace(/[^a-z0-9]/g,'')
  const role=Object.keys(roles).find(r=>roles[r].test(stem))
  if(role)files[role].push(file)
}
for(const [key,value] of Object.entries(explicit)){
  if(!(key in roles))throw new Error('Unknown stem role '+key)
  files[key]=[value].flat()
}
const run=(args,input)=>execFileSync(ff,['-hide_banner','-nostdin','-loglevel','error',...args],{
  input,stdio:[input?'pipe':'ignore','pipe','inherit'],maxBuffer:160*1024*1024
})
function load(file,role){
  if(basename(file)!==file||/^race\.(wav|m4a)$/i.test(file))throw Error('Expected a source filename, got '+file)
  const src=join(samples,file)
  const buf=run(['-i',src,'-vn','-ac','2','-ar',String(R),'-af','highpass=f=29','-f','f32le','pipe:1'])
  const data=new Float32Array(buf.buffer,buf.byteOffset,buf.byteLength/4)
  const length=data.length/2, size=frame(.025), energies=[]
  for(let i=0;i<length;i+=size){
    const end=Math.min(i+size,length)
    let e=0
    for(let j=2*i;j<end*2;j++)e+=data[j]*data[j]
    energies.push(e/(2*(end-i)))
  }
  const max=Math.max(...energies)
  if(!(length>frame(.18)&&max>1e-10))throw Error('Empty or silent recording '+file)
  const threshold=max*db(-36)**2
  const from=Math.max(0,(energies.findIndex(v=>v>threshold)-2)*size)
  const to=Math.min(length,(energies.findLastIndex(v=>v>threshold)+3)*size)
  const power=energies.filter(x=>x>threshold).sort((a,b)=>a-b)
  const reference=Math.sqrt(Math.max(max*.08,power[Math.floor(.88*power.length)]))
  // Largest moving 125 ms energy, then weighted local centre, avoids locking
  // to an individual exhaust pop. Overrides refer to the untrimmed recording.
  let centre=0, top=0
  for(let i=0;i<energies.length;i++){
    let e=0
    for(let k=-2;k<=2;k++)e+=energies[i+k]||0
    if(e>top){centre=i;top=e}
  }
  let total=0,moment=0
  for(let k=centre-6;k<=centre+6;k++){
    const weight=energies[k]||0
    total+=weight;moment+=weight*(k+.5)
  }
  const override=peaks[file]??peaks[basename(file,extname(file))]
  const peak=override==null?moment/total*size:frame(Number(override))
  if(!(peak>=0&&peak<length))throw Error('Invalid peak position for '+file)
  const gain=.155/reference*db(Number(gains[role]??0))
  if(!Number.isFinite(gain))throw Error('Invalid gain for '+role)
  const span=to-from, blend=Math.min(frame(.51),Math.floor(span*.19))
  const fadeLen=Math.min(.085*R,span*.08)
  console.log(role.padEnd(8),file,(length/R).toFixed(2)+' s', 'trim '+(from/R).toFixed(2)+'–'+(to/R).toFixed(2), 'peak '+(peak/R).toFixed(3))
  return {file,data,from,to,span,peak,blend,fadeLen,gain}
}
const assets=Object.fromEntries(Object.entries(files).map(([role,names])=>[role,names.map(name=>load(name,role))]))
const {launch,onboard,engine,pack,pass,wind,crowd,gate,finish,cruise}=assets
if(!engine.length&&!pack.length&&!cruise.length)throw Error('Provide a continuous engine or pack recording.')
if(!pass.length)console.warn('No pass take. Doppler will come from the imported running engines alone.')
const pick=(arr,index=0)=>arr[index%arr.length]
const mix=bus(), carsBus=bus()

// Read a recording at a continuously variable speed. Looping beds use a
// constant-power overlap, and single events fade at their actual file ends.
function voice(src,dst,start,end,offset,loop,settings){
  if(!src)return
  const {data,from,to,span,blend,fadeLen}=src
  let phase=offset,lpL=0,lpR=0
  let i=clamp(frame(start),0,count),stop=clamp(frame(end),0,count)
  const params=i=>settings(i/R,tracks[Math.min(tracks.length-1,Math.round(i/step))])
  let a=params(i)
  while(i<stop){
    const n=Math.min(stop,i+step),b=params(n),inv=1/(n-i)
    let gain=a.volume*src.gain,pan=a.pan,rate=a.rate,side=a.width
    const dg=(b.volume-a.volume)*src.gain*inv,dp=(b.pan-a.pan)*inv,dr=(b.rate-a.rate)*inv,dw=(b.width-a.width)*inv
    const hz=Math.min(18000,Math.max(250,a.hz)),alpha=1-Math.exp(-2*Math.PI*hz/R)
    for(;i<n;i++,gain+=dg,pan+=dp,rate+=dr,side+=dw,phase+=rate){
      if(loop&&phase>=to-1)phase-=span-blend
      if(phase<from||phase>=to-1)continue
      const p=Math.floor(phase),q=p*2,f=phase-p
      let l=lerp(data[q],data[q+2],f),r=lerp(data[q+1],data[q+3],f)
      if(loop&&phase>to-blend){
        const j=2*(p-span+blend), x=(phase-to+blend)/blend
        const a=Math.cos(x*Math.PI/2),b=Math.sin(x*Math.PI/2)
        l=l*a+lerp(data[j],data[j+2],f)*b
        r=r*a+lerp(data[j+1],data[j+3],f)*b
      }else if(!loop){
        const w=fade(Math.min(phase-from,to-1-phase)/fadeLen)
        l*=w;r*=w
      }
      lpL+=alpha*(l-lpL);lpR+=alpha*(r-lpR)
      const mid=(lpL+lpR)*.5,s=(lpL-lpR)*.5*side
      dst[2*i]+=gain*(mid+s)*Math.sqrt(1-pan)
      dst[2*i+1]+=gain*(mid-s)*Math.sqrt(1+pan)
    }
    a=b
  }
}
const loopOffset=(src,u)=>src.from+src.blend+u*(src.span-2*src.blend)
const bump=(x,width)=>1/(1+(x/width)**2)
const shape=(t,a,b,attack,release)=>fade((t-a)/attack)*fade((b-t)/release)
const pose=(volume,pan=0,rate=1,width=1,hz=16000)=>({volume,pan,rate,width,hz})
const moving=t=>1-fade((t-72.01)/.74)
const cockpit=t=>onboard.length?shape(t,41.95,45.48,.13,.16):0
const far=cut=>cut===3||cut===8
const near=cut=>[0,21,7,10].includes(cut)
// Quieter gantries at the rail and on the overhead lenses. Apply this
// only to the checkpoint cues. The four close passes keep full gain.
const gateGain=m=>passes.has(m) ? db(-8) : far(m) ? db(-5) : 1
const gatePulse=t=>{
  const m=clamp(Math.floor(t/6),0,11)
  return gateGain(m)*bump(t-gateTime(m),.17)
}

// Cut the clean working range out of each take. A bed follows the lens
// with a broad stereo spread. A direct exhaust voice follows an individual
// car, including its relative radial velocity, heading and entry time.
const takes={launch,engine,pack,onboard,pass,crowd,wind,gate,finish}
const take=(role,i)=>pick(takes[role],i-1)
function rolling(role,id,from,to,source,level,pitch,car=null,pan=0,xf=.12){
  const clip=take(role,id)
  if(!clip)return
  const leading=Math.max(0,from-xf),trailing=to+xf
  const inPoint=Math.max(clip.from,frame(source-(from-leading)*pitch))
  const loop=inPoint+frame((trailing-leading)*pitch)>clip.to&&clip.span<frame((to-from)*.95)
  voice(clip,carsBus,leading,trailing,inPoint,loop,(t,st)=>{
    const e=shape(t,leading,trailing,from===0 ? .022 : 2*xf,2*xf)
    const lens=st.cut, high=far(lens), driver=lens===7
    const air=high?4300:driver?8900:13800
    if(car==null)return pose(level*e,pan,pitch,.98,air)
    const a=st.cars[car]
    const dist=clamp((10.7/(2.8+a.d))**.57,.49,1.26)
    const rpm=clamp(1+(a.speed-46)*.004,.932,1.059)
    const ratio=343/(343+a.radial)
    const screen=clamp(a.pan*.71+pan,-.76,.76)
    const cutoff=Math.min(air,180000/(a.d+5))
    return pose(level*e*dist*Number(a.visible),screen,pitch*rpm*ratio,.79,cutoff)
  })
}
// Source order is the same as the five cars in src/timing.js.
const X=0,G=1,A=2,O=3,M=4
// January. Start in motion with the short sequence of throttle blips.
rolling('launch',2,0,3.0,2.41,.78,1.016,O,-.13)
rolling('launch',4,0,2.63,4.91,.39,.936,G,-.11)
rolling('engine',2,2.58,6.25,3.49,.64,.94,A,.19)
rolling('launch',1,2.63,5.91,1.09,.44,1.093,null,-.29)
// February. Tracking on the outside rail.
rolling('engine',4,5.94,12.04,1.35,.69,1.01,A,.12)
rolling('pack',1,5.95,12.21,1.53,.48,.984,null,-.23)
rolling('engine',3,8.23,11.94,5.89,.28,1.019,G,-.03,.32)
// Distant track ambience below the three camera passes. Keep these quieter
// than the transient at the rail, with sufficient sound before and after it.
rolling('pack',3,11.94,18.23,.62,1.14,.94,null,.17,.19)
rolling('pack',1,14.63,18.20,8.52,.47,1.01,null,-.18,.45)
rolling('pack',1,17.89,24.08,2.28,.46,.88,null,-.09,.22)
rolling('engine',3,18.13,23.95,4.29,.41,1.06,M,.10,.41)
// May. Pull back with two leaders, then cut to the exhaust.
rolling('pack',2,23.92,27.86,4.10,.54,.932,null,.19)
rolling('engine',1,23.97,27.85,8.08,.58,.96,G,-.22)
rolling('engine',2,27.75,30.14,1.49,.77,1.041,A,-.05,.072)
rolling('engine',4,27.68,30.06,8.76,.36,.951,O,.21)
rolling('pack',2,29.96,36.21,9.26,.36,.917,null,.12,.25)
rolling('pack',4,32.95,36.26,6.54,.72,1.05,null,.25,.34)
// July, August. A moving duel and the cockpit break are dry and close.
rolling('pack',4,35.89,41.99,1.08,.56,.917,null,-.23)
rolling('engine',1,35.93,41.97,2.53,.72,1.015,O,.14)
rolling('engine',3,38.92,42.02,5.89,.32,.941,A,.03,.18)
rolling('onboard',4,42,45.40,2.82,.82,1.015,null,.02,.052)
rolling('onboard',1,42,45.40,2.48,.32,.902,X,-.18,.074)
rolling('engine',1,45.4,48.02,9.75,.71,.98,X,.08,.082)
rolling('pack',1,45.4,48.02,4.7,.37,1.028,null,-.28)
// September high angle, then October rail.
rolling('pack',3,47.94,54.11,5.98,.43,.995,null,.16,.26)
rolling('pack',2,47.99,54.07,3.35,.368,.91,null,-.28,.24)
rolling('engine',4,49.67,54.04,5.52,.28,.925,G,-.16,.28)
rolling('pack',1,53.99,60.06,8.47,.43,.99,null,.14,.22)
rolling('pack',3,56.99,60.22,9.96,.46,.957,null,-.19,.37)
// November cuts and the run to the final line.
rolling('engine',4,59.94,63.10,7.82,.69,1.046,A,.05)
rolling('engine',2,60,63.09,5.72,.32,.973,G,-.11)
rolling('pack',1,63.07,66.1,2.45,.61,.969,null,-.24)
rolling('onboard',3,63.08,66.02,2.56,.46,1.009,O,.23)
rolling('engine',2,65.95,70.67,4.75,.68,.994,O,-.08)
rolling('pack',2,65.95,70.77,3.53,.54,1.047,null,.24)
rolling('engine',3,67.3,70.72,6.12,.34,.906,A,-.19,.23)
rolling('pack',3,70.59,72.33,6.71,.47,.99,null,-.14)

// Keep the original rev drop at the acoustic centre. The near engine crosses
// the microphones first. A second, lower arrival is offset by a few car lengths.
// Timing is exact at the centre despite the variable-speed resampling.
function passBy(clip,at,sign,pitch,level,centre,pre,post,depth=.024,width=.65,dst=carsBus){
  if(!clip)return
  const override=peaks[clip.file]??peaks[basename(clip.file,extname(clip.file))]
  const ref=override==null&&centre!=null?frame(centre):clip.peak
  const h=.26
  const start=Math.max(0,at-pre),end=Math.min(duration,at+post)
  const integral=x=>pitch*(x-depth*(Math.hypot(x,h)-h))
  const anchor=ref+R*integral(start-at)
  voice(clip,dst,start,end,anchor,false,t=>{
    const x=t-at,z=x/Math.hypot(x,h)
    const rate=pitch*(1-depth*z)
    const p=sign*width*z
    const gain=level*shape(t,start,end,Math.min(pre*.6,.33),Math.min(post*.71,.63))
    return pose(gain,p,rate,.92,16200-6100*Math.abs(z))
  })
}
const passEdits=[
  // main take, time of rev drop, following take and its drop, following lag
  [2,2.815,1,2.94,.238],
  [4,2.812,3,3.105,.164],
  [1,2.94,2,2.815,.304],
  [3,3.105,4,2.812,.202]
]
for(const [i,p] of passList.entries()){
  const [first,centre,last,lastCentre,gap]=passEdits[i]
  const final=p.cut===24
  passBy(take('pass',first),p.at,p.sign,p.rate,final?1.10:1.03,centre,final?1.26:2.76,final?2.02:3.35)
  passBy(take('pass',last),p.at+gap,p.sign,p.rate*.866,.48,lastCentre,final?1.35:1.65,2.38,.037,.81)
  // The first two wind recordings include an audible rush past a microphone.
  passBy(take('wind',i%2+1),p.at+.045,p.sign,1.02+i*.042,.32,i%2?3.77:4.31,.89,1.43,.025,.77)
}
// Gantry rushes are lower than the rail passes and follow the leader's actual
// gate time. The first two wind takes include a brief rush of air.
for(let m=0;m<11;m++){
  const t=gateTime(m),id=m%2+1
  const volume=gateGain(m)*(far(m) ? .063 : m===7 ? .14 : .112)
  passBy(gate.length?pick(gate,m):take('wind',id),t,(m%2?1:-1),1.18+(m%4)*.068,
    volume,gate.length?null:id===1?4.31:3.77,.41,.53,.05,.31,mix)
}
// Long stereo air. Each channel has a different, uncorrelated source position.
const airTakes=wind.filter(w=>!/^wind[1246]\./i.test(w.file))
for(let i=0;i<2&&airTakes.length;i++){
  const src=pick(airTakes,i),dir=i===0?-1:1
  voice(src,mix,0,duration,loopOffset(src,i===0 ? .39 : .85),true,(t,st)=>{
    const pass=passes.get(st.cut),rush=pass?bump(t-pass.at,.46):0
    const strength=near(st.cut) ? .157 : far(st.cut) ? .101 : pass ? .077+.11*rush : .111
    const amplitude=(strength+.036*gatePulse(t))*(.71+.29*fade(t/2))*moving(t)
    return pose(amplitude,dir*.61,(i===0 ? .94 : 1.035)+.042*gatePulse(t),.89,cockpit(t)>.5?5800:13200)
  })
}
// Crowd at each bank of stands, then a broad reaction on the frozen shot.
function spectators(id,from,to,offset,level,pitch,pan){
  const s=take('crowd',id)
  if(!s)return
  voice(s,mix,from,to,frame(offset),false,t=>pose(level*shape(t,from,to,.71,.93),pan,pitch,1,10700))
}
spectators(1,0,8.33,.21,.115,1,-.23)
spectators(3,8.16,20.6,.31,.143,.892,.17)
spectators(1,18.23,30.76,.49,.141,1.03,.23)
spectators(2,25.18,39.67,.47,.139,.994,-.18)
spectators(3,36.46,43.56,1.06,.091,1.011,-.06)
spectators(1,45.3,55.76,.62,.127,.958,-.17)
spectators(3,51.83,64.41,.24,.127,1.072,.24)
spectators(2,65.21,76,.30,.486,.978,-.17)
spectators(3,68.55,76,.36,.321,1.021,.32)
if(finish.length)voice(finish[0],mix,71.71,76,finish[0].from,false,t=>pose(.42*shape(t,71.71,76,.37,1.11)))

// Maintain the low running sound of the vehicles under the individual edits.
// Each car has an independent playhead. The physically moving listener
// changes pitch, lateral position, level and off-axis bandwidth.
const carTakes=[4,2,3,2,1], pitch=[.928,1.015,1.076,.961,1.034], offsets=[.04,.51,.74,.18,.33]
for(let j=0;j<5&&cruise.length;j++){
  const clip=pick(cruise,carTakes[j]-1)
  voice(clip,carsBus,0,73,loopOffset(clip,offsets[j]),true,(t,st)=>{
    const car=st.cars[j]
    const mic=passes.get(st.cut)
    const zoom=mic?(.49+.33*bump(t-mic.at,.64)):1
    const position=clamp((11/(car.d+3))**.79,.30,1.32)
    const body=st.cut===7 ? (j===X ? .263 : .073) : far(st.cut) ? .137 : .161
    const level=body*position*zoom*moving(t)*Number(car.visible)
    const rate=pitch[j]*clamp(.996+.0081*(car.speed-46),.854,1.115)*343/(343+car.radial)
    return pose(level,car.pan*.83,rate,.64,Math.min(7900,105000/(car.d+5)))
  })
}

// The open track has short, spectrally damped single reflections from each
// wall. Delay taps contain only copies of the imported engines.
for(const [delay,amount,cutoff,left] of [
  [.0167,.143,6100,true],[.0239,.124,5300,false],
  [.0487,.108,3500,false],[.0641,.092,3100,true],
  [.1179,.059,2300,true],[.1537,.067,2100,false]
]){
  const lag=frame(delay),alpha=1-Math.exp(-2*Math.PI*cutoff/R)
  let lp=0
  for(let i=lag;i<count;i++){
    const read=2*(i-lag)
    const reflected=left?carsBus[read+1]+.31*carsBus[read]:carsBus[read]+.31*carsBus[read+1]
    lp+=alpha*(reflected-lp)
    mix[2*i+(left?0:1)]+=amount*lp
  }
}
// Stereo-linked compression preserves the leading transient and lets the
// engine recede naturally after it passes the microphone.
let envelope=0,volume=1
for(let i=0;i<count;i++){
  const t=i/R
  const l=mix[2*i]+carsBus[2*i],r=mix[2*i+1]+carsBus[2*i+1]
  const energy=.5*(l*l+r*r)
  envelope+=(energy-envelope)*(energy>envelope ? .00098 : .000087)
  const goal=(.021/(.021+envelope))**.225
  volume+=(goal-volume)*.00066
  const g=volume*fade(t/.024)*fade((duration-t)/1.29)
  mix[2*i]=l*g;mix[2*i+1]=r*g
  if(!Number.isFinite(mix[2*i]+mix[2*i+1]))throw Error('Non-finite sample at '+t)
}
// Two-pass EBU normalization, 2.6 dB of true peak headroom for AAC.
// Pad or trim *after* the final sample-rate conversion for exact film length.
const input=['-f','f32le','-ar',String(R),'-ac','2','-i','pipe:0']
const target='loudnorm=I=-15.5:TP=-2.6:LRA=14'
const raw=Buffer.from(mix.buffer)
const stats=spawnSync(ff,['-hide_banner','-nostdin','-nostats',...input,
  '-af',target+':print_format=json','-f','null','-'],{input:raw,stdio:['pipe','pipe','pipe'],encoding:'utf8'})
// FFmpeg reports loudnorm on stderr. Read the JSON from the subprocess result.
if(stats.status!==0)throw stats.error||Error(stats.stderr)
const ln=JSON.parse(stats.stderr.match(/\{[^{}]*"input_i"[^{}]*\}/)?.[0]||'{}')
if(!Number.isFinite(Number(ln.input_i)))throw Error('Missing loudness measurement')
console.log('Pre-master LUFS',ln.input_i,'range',ln.input_lra,'LU. True peak',ln.input_tp,'dB')
const filter=target+':linear=true:measured_I='+ln.input_i+':measured_LRA='+ln.input_lra+
  ':measured_TP='+ln.input_tp+':measured_thresh='+ln.input_thresh+':offset='+ln.target_offset+
  ',aresample=48000,aformat=channel_layouts=stereo,apad=whole_len='+count+',atrim=end_sample='+count
mkdirSync(dirname(base),{recursive:true})
const temp=mkdtempSync(join(dirname(base),'race-mix-'))
try{
  const wav=join(temp,'mix.wav'),aac=join(temp,'mix.m4a')
  run([...input,'-af',filter,'-c:a','pcm_s16le',wav],raw)
  run(['-i',wav,'-c:a','aac','-b:a','224k','-movflags','+faststart',aac])
  renameSync(wav,base+'.wav')
  renameSync(aac,base+'.m4a')
  console.log('Rendered',base+'.wav',base+'.m4a')
}finally{
  rmSync(temp,{recursive:true,force:true})
}
