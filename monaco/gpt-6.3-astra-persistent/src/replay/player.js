// The live race, controls and camera stay parked during playback. The tape is
// read-only once opened. All normal game rendering uses the selected instant.
import {createTape} from './tape.js'
import {highlights,timeline,balconyPasses} from './highlights.js'
import {modes} from '../director.js'
import {HANDOFF} from '../sim.js'
import {sample} from '../track.js'
import {at} from '../world/mesh.js'
import {createEffectTrack} from './particles.js'

const {min,max,round,floor,abs}=Math
const clamp=(x,a,b)=>min(b,max(a,x))
const speeds=[.1,.25,.5,.75,1,1.5,2]
const fly=[2,5,10,22,45,90,160]
const glyphs={
 play:'M7 4L20 12L7 20Z',
 pause:'M7 4H10V20H7ZM14 4H17V20H14Z',
 back:'M5 4V20M19 5L8 12L19 19',
 next:'M19 4V20M5 5L16 12L5 19',
 camera:'M3 6H15V18H3ZM15 10L21 7V17L15 14',
 terrace:'M3 19H21M5 19V4H19V19M10 5V13M14 5V13M3 13H21M9 13V19M15 13V19',
 film:'M3 5L18 2L20 6L4 9ZM4 9H21V20H4ZM7 4L10 8M13 3L16 7',
 close:'M5 5L19 19M19 5L5 19',
 arrow:'M6 9L12 15L18 9',
 plane:'M2 13L21 3L16 21L11 14ZM11 14L21 3',
 speed:'M3 17A9.4 9.4 0 1 1 21 17M12 15L17 10M5 13H6M12 6V7M18 13H19',
 hide:'M2 12Q12 -3 22 12Q12 27 2 12ZM15 12A3 3 0 1 1 9 12A3 3 0 1 1 15 12Z',
}
function icon(k){
 const fill=k==='play'||k==='pause'?'currentColor':'none'
 return '<svg aria-hidden="true" viewBox="0 0 24 24" fill="'+fill+'" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round"><path d="'+glyphs[k]+'"/></svg>'
}
function button(id,ico,label,text=''){
 return '<button type="button" data-rp="'+id+'" aria-label="'+label+'" title="'+label+'">'+icon(ico)+(text?'<span>'+text+'</span>':'')+'</button>'
}
function select(id,ico,label,values){
 return '<span class="rp-pick">'+icon(ico)+'<select data-rp="'+id+'" title="'+label+'" aria-label="'+label+'">'+values.map(([n,t])=>'<option value="'+n+'">'+t+'</option>').join('')+'</select>'+icon('arrow')+'</span>'
}
const two=x=>String(x).padStart(2,'0')
function clock(t,fine=false){
 const ms=max(0,round(t*1000))
 return two(floor(ms/60000))+':'+two(floor(ms/1000)%60)+(fine?'.'+String(ms%1000).padStart(3,'0'):'')
}
const rateText=x=>+x.toFixed(3)+'×'
const cameraLabels=['Helmet','Onboard','Chase','Front wing','Rear wing','Wheel','Trackside','Helicopter','Drone','Balcony','Free camera']
function controls(){
 const root=document.createElement('section')
 root.id='replay';root.hidden=true;root.setAttribute('aria-label','Race replay')
 root.innerHTML=`
 <div class="rp-heading">
   <strong data-rp="title">Replay</strong>
   <span data-rp="lap"></span>
   <span data-rp="position"></span>
   <span data-rp="velocity"></span>
 </div>
 <div class="rp-exit">
   ${button('hide','hide','Hide controls (H)')}
   ${button('exit','close','Exit replay (V or Esc)','Exit')}
 </div>
 <div class="rp-wake" hidden>${button('wake','hide','Show controls (H)')}</div>
 <div class="rp-pad" hidden>
   <button data-key="KeyQ" aria-label="Fly down">↓</button><button data-key="KeyW" aria-label="Fly forward">▲</button><button data-key="KeyE" aria-label="Fly up">↑</button>
   <button data-key="KeyA" aria-label="Fly left">◀</button><button data-key="KeyS" aria-label="Fly back">▼</button><button data-key="KeyD" aria-label="Fly right">▶</button>
 </div>
 <div class="rp-bottom">
 <div class="rp-desk">
   <div class="rp-meta">
    <span data-rp="cue"></span>
    <span data-rp="slow"></span>
    <span class="rp-clock"><time data-rp="now"></time> / <time data-rp="duration"></time></span>
   </div>
   <div class="rp-lane">
     <div class="rp-markers"></div>
     <span class="rp-tooltip" hidden></span>
     <input data-rp="timeline" type="range" min="0" max="1" value="0" step="any" aria-label="Replay time">
   </div>
   <div class="rp-bar">
    <div class="rp-transport">
     ${button('previous','back','Previous frame (comma)')}
     ${button('play','play','Play or pause (Space)')}
     ${button('next','next','Next frame (period)')}
     ${select('speed','speed','Playback speed',speeds.map(x=>[x,rateText(x)]))}
    </div>
    <div class="rp-tools">
     ${select('camera','camera','Camera (C)',[[-1,'Director'],...cameraLabels.map((t,i)=>[i,t])])}
     ${select('flight','plane','Free camera speed',fly.map(n=>[n,n+' m/s']))}
     ${button('terrace','terrace','Watch your car from the balcony (Z)','Terrace')}
     ${button('reel','film','Switch between highlights and full replay (T)','Highlights')}
    </div>
   </div>
 </div>
 </div>`
 document.body.append(root)
 const refs={}
 for(const item of root.querySelectorAll('[data-rp]')){
   refs[item.dataset.rp]=item
   if(item.tagName==='SELECT'||item.tagName==='BUTTON'){
     item.addEventListener('change',()=>item.blur())
     item.addEventListener('click',()=>{if(item.tagName==='BUTTON')item.blur()})
   }
 }
 for(const id of ['pad','markers','tooltip','wake','lane'])refs[id+'Box']=root.querySelector('.rp-'+id)
 return {root,...refs}
}
export function createReplay({sim,dir,input,effects,state,lens}){
 const tape=createTape(sim)
 const fx=createEffectTrack(effects,tape)
 const ui=controls()
 const game=document.getElementById('ui')
 let current=null,paused=true,auto=false,reel=null,elapsed=0,rate=1,actualRate=1
 let hidden=false,lastMode=6,activeClip=-1,saved=null,cuts=[],passes=[],pass=-1,wakeTimer=0
 let dragging=false,wasPlaying=false,lastPlay=null
 const touch=matchMedia('(pointer:coarse)')
 const duration=()=>reel?reel.duration:tape.duration
 function record(keys){
   if(current)return false
   if(sim.time<tape.start||sim.time>tape.end+.02||sim.events.length<tape.events.length){
    reset();return true
   }
   const added=tape.record(sim,keys)
   if(added)fx.capture()
   return added
 }
 function reset(){
   if(current)close(false)
   fx.reset();tape.reset(sim);cuts=[];passes=[];elapsed=0
 }
 function park(){
   const camera={}
   for(const k of ['mode','lookX','lookY','zoom','lean','cut','rear','freeSpeed'])camera[k]=dir[k]
   camera.freePos=dir.freePos.clone()
   const live={}
   for(const k of ['settings','paused','hidden','ending','assistLine','replaying'])live[k]=state[k]
   saved={camera,live,uiHidden:game?.hidden}
   state.settings=false;state.paused=true;state.replaying=true;state.ending=false
   state.hidden=false;state.assistLine=false
   input?.clear();dir.rear=false;dir.lean=0
   if(game)game.hidden=true
   cuts=highlights(tape);passes=balconyPasses(tape);pass=passes.length-1
   ui.root.hidden=false;ui.terrace.hidden=!passes.length
   ui.reel.hidden=!cuts.length
   ui.camera.querySelector('option[value="-1"]').hidden=true
   hide(false)
   fx.park()
 }
 function open(kind='full'){
   if(tape.frames<2)return false
   if(!current)park()
   paused=false;rate=actualRate=1;ui.speed.value='1';ui.flight.value=String(dir.freeSpeed)
   if(kind==='highlights'&&cuts.length)edit(true)
   else{
     const atFinish=cuts.find(c=>c.type==='finish')
     const start=max(0,(atFinish?atFinish.time+1.97:tape.end)-tape.start-8.5)
     edit(false,start)
     camera(tape.end<HANDOFF?9:6)
   }
   sync()
   return true
 }
 function close(resume=true){
   if(!saved)return
   if(resume)fx.unpark()
   paused=true;current=null;auto=false;activeClip=-1;reel=null
   ui.root.hidden=true;dragging=false;lastPlay=null;hide(false)
   ui.tooltipBox.hidden=true
   Object.assign(state,saved.live)
   Object.assign(dir,saved.camera)
   if(game)game.hidden=saved.uiHidden
   saved=null;input?.clear();lens?.reset?.()
 }
 function hide(value=!hidden){
   clearTimeout(wakeTimer);ui.wakeBox.classList.remove('rp-hover')
   hidden=value;ui.root.classList.toggle('rp-silent',hidden);ui.wakeBox.hidden=!hidden
 }
 // Leave a clean frame for screenshots, with a mouse route back to the UI.
 document.addEventListener('pointermove',e=>{
   if(!current||!hidden||e.buttons||touch.matches)return
   ui.wakeBox.classList.add('rp-hover')
   clearTimeout(wakeTimer)
   wakeTimer=setTimeout(()=>ui.wakeBox.classList.remove('rp-hover'),1750)
 })
 function sync(){
   if(!current)return
   const {player:p,time}=current
   const clip=reel?.cuts[activeClip]?.clip
   const recent=clip||cuts.find(c=>time>=c.time-.7&&time<c.time+1.71)
   const set=(k,value)=>{if(ui[k].textContent!==value)ui[k].textContent=value}
   set('position','P'+p.pos);set('lap',time<HANDOFF?'Pre-race':p.finish!=null?'Finish':'Lap '+p.lap+' / 2')
   set('velocity',round(p.v*3.6)+' km/h')
   let line=''
   if(recent){
     line=recent.title
     if(recent.passTime!=null&&time>=recent.passTime)line=recent.passTitle
     if(recent.type==='pass'&&time<recent.time)line='Battle for P'+recent.pos
     if(recent.type==='finish'){
       if(time<recent.time)line='To the line'
       else if(recent.margin!=null)line+='  ·  '+recent.margin.toFixed(3)+' s'
     }
     else if(recent.other>=0&&current.cars[recent.other])line+='  ·  '+current.cars[recent.other].name
     else if(recent.type==='speed')line+='  ·  '+round(3.6*recent.speed)+' km/h'
   }
   if(dir.mode===10)line=touch.matches?'Drag to look':'WASD to move   ·   Q / E for height   ·   Shift to accelerate'
   else if(!line&&reel)line=cameraLabels[dir.mode]
   else if(!line)line=cameraLabels[dir.mode]+'   /   '+(time<HANDOFF?'Before handoff':'Car '+p.number)
   set('cue',line)
   set('slow',paused?'Paused':abs(actualRate-1)>.01?rateText(actualRate):'')
   set('now',clock(elapsed,true))
   if(lastPlay!==!paused){
    ui.play.innerHTML=icon(paused?'play':'pause')
    ui.play.setAttribute('aria-label',paused?'Play':'Pause')
    lastPlay=!paused
   }
   const fraction=elapsed/max(1e-8,duration())
   ui.timeline.value=String(elapsed)
   ui.timeline.style.setProperty('--rp-elapsed',(100*fraction).toFixed(4)+'%')
   ui.timeline.setAttribute('aria-valuetext',clock(elapsed,true))
   ui.camera.value=auto?'-1':String(dir.mode)
   ui.flight.parentElement.hidden=dir.mode!==10
   ui.padBox.hidden=dir.mode!==10
   ui.terrace.hidden=!passes.length||dir.mode===10
 }
 function markers(){
   ui.markersBox.replaceChildren()
   let prev=-100
   const items=reel?reel.cuts.map(c=>({t:c.offset,tip:c.clip.title}))
    :[...cuts,...passes].map(c=>({t:c.time-tape.start,tip:c.title})).sort((a,b)=>a.t-b.t)
   for(const {t,tip} of items){
     const percentage=100*t/duration()
     if(percentage<.21||percentage-prev<.5||percentage>99.82)continue
     prev=percentage
     const marker=document.createElement('i')
     marker.title=tip;marker.style.left=percentage+'%'
     ui.markersBox.append(marker)
   }
 }
 function edit(active,start=0){
   reel=active&&cuts.length?timeline(cuts):null
   elapsed=clamp(start,0,duration());activeClip=-1;auto=!!reel
   ui.title.textContent=reel?'Highlights':'Replay'
   ui.reel.setAttribute('aria-pressed',String(!!reel))
   ui.reel.querySelector('span').textContent=reel?'Full replay':'Highlights'
   ui.camera.querySelector('option[value="-1"]').hidden=!reel
   ui.timeline.max=String(duration());ui.duration.textContent=clock(duration())
   markers();apply(true)
 }
 function toggleReel(){
   if(!current||!cuts.length)return
   paused=false
   if(reel)edit(false,max(0,current.time-tape.start-.1))
   else edit(true)
 }
 function change(mode){
   if(mode<0||mode>=modes.length)return
   // A free camera released from the helmet would be trapped inside the
   // animated driver. Start above the track a few metres behind instead.
   const pull=mode===10&&[0,1,3,4,5].includes(dir.mode)
   if(dir.mode!==10)lastMode=dir.mode
   dir.change(mode);dir.rear=false;dir.lean=0
   if(pull&&current){
     const car=current.player,pos=sample(car.s),rear=sample(car.s-6.3)
     dir.freePos.copy(at(rear,clamp(car.d,-rear.half+1.1,rear.half-1.1),2.33))
     const direction=at(pos,car.d,.68).sub(dir.freePos)
     dir.lookX=Math.atan2(-direction.x,-direction.z)
     dir.lookY=Math.atan2(direction.y,Math.hypot(direction.x,direction.z))
   }
   lens?.reset?.()
 }
 function camera(n){
   auto=n===-1&&!!reel
   change(auto?reel.at(elapsed).mode:n)
   sync()
 }
 function apply(jump=false){
   const point=reel?.at(elapsed)
   const time=point?point.time:tape.start+elapsed
   if(point&&(point.index!==activeClip||(auto&&point.mode!==dir.mode))){
     activeClip=point.index
     if(auto)change(point.mode)
     jump=true
   }
   actualRate=rate*(point?.rate??1)
   if(jump)lens?.reset?.()
   fx.seek(time)
   current=tape.seek(time)
   if(elapsed>=duration()-1e-7)paused=true
   sync()
   return current
 }
 function update(dt,keys){
   if(!current)return null
   dir.rear=!!(keys?.rear||input?.down?.has('KeyB'))
   if(paused||dragging||dt<=0)return current
   elapsed=clamp(elapsed+rate*dt,0,duration())
   return apply()
 }
 function scrub(seconds){
   if(!current||!Number.isFinite(seconds))return null
   elapsed=clamp(seconds,0,duration())
   return apply(true)
 }
 function seek(time){
   if(!current||!Number.isFinite(time))return null
   if(reel){edit(false,time-tape.start);return current}
   return scrub(time-tape.start)
 }
 function step(n=1){
   if(!current)return null
   paused=true
   const f=(current.time-tape.start)*tape.fps
   const frame=(n<0?Math.ceil(f-1e-6):floor(f+1e-6))+n
   const time=tape.start+frame/tape.fps
   if(reel){
     const cut=reel.cuts[activeClip]
     if(time<cut.clip.start&&activeClip>0){
       const prev=reel.cuts[activeClip-1]
       const frame=Math.ceil((prev.clip.end-tape.start)*tape.fps-1e-6)-1
       return scrub(prev.elapsed(tape.start+frame/tape.fps))
     }
     if(time>=cut.clip.end-1e-7)return scrub(reel.cuts[activeClip+1]?.offset??duration())
     return scrub(cut.elapsed(time))
   }
   return seek(time)
 }
 function balcony(){
   if(!current||!passes.length)return
   const moment=passes[pass]
   pass=(pass+passes.length-1)%passes.length
   if(reel)edit(false,moment.start-tape.start)
   else seek(moment.start)
   camera(9);play()
 }
 function pause(){paused=true;sync()}
 function play(){
   if(!current)return
   if(elapsed>=duration()-1e-7)scrub(0)
   paused=false;sync()
 }
 function toggle(){paused?play():pause()}
 function setRate(n){
   if(!Number.isFinite(n))return
   rate=clamp(n,.05,4)
   actualRate=rate*(reel?.at(elapsed)?.rate??1)
   ui.speed.value=String(rate);sync()
 }
 function action(code){
   if(code==='KeyV'){current?close():open();return true}
   if(!current)return false
   if(code==='Escape')close()
   else if(code==='KeyM')return false
   else if(code==='KeyR'){close();return false}
   else if(code==='Space'||code==='KeyP'||code==='Enter')toggle()
   else if(code==='KeyC')camera((dir.mode+1)%modes.length)
   else if(code==='KeyF')camera(dir.mode===10?lastMode:10)
   else if(code==='KeyT')toggleReel()
   else if(code==='KeyZ')balcony()
   else if(code==='KeyH')hide()
   else if(code==='Period'||code==='Comma')step(code==='Period'?1:-1)
   else if(dir.mode!==10&&(code==='ArrowLeft'||code==='ArrowRight'))scrub(elapsed+(code==='ArrowRight'?5:-5))
   else if(dir.mode!==10&&(code==='ArrowUp'||code==='ArrowDown'))setRate(speeds[clamp(speeds.indexOf(rate)+(code==='ArrowUp'?1:-1),0,speeds.length-1)])
   return true
 }
 ui.exit.onclick=()=>close()
 ui.root.addEventListener('keydown',e=>{
   if(e.target.matches('button')&&(e.code==='Enter'||e.code==='Space'))e.stopPropagation()
 })
 ui.hide.onclick=ui.wake.onclick=()=>hide()
 ui.play.onclick=toggle;ui.previous.onclick=()=>step(-1);ui.next.onclick=()=>step(1)
 ui.reel.onclick=toggleReel;ui.terrace.onclick=balcony
 ui.flight.onchange=()=>dir.freeSpeed=Number(ui.flight.value)
 ui.speed.onchange=()=>setRate(Number(ui.speed.value))
 ui.camera.onchange=()=>camera(Number(ui.camera.value))
 ui.timeline.onpointerdown=e=>{
   dragging=true;wasPlaying=!paused
   ui.timeline.setPointerCapture(e.pointerId)
 }
 ui.timeline.oninput=()=>scrub(Number(ui.timeline.value))
 ui.timeline.onlostpointercapture=()=>{
   if(!dragging)return
   dragging=false;ui.timeline.blur()
   if(wasPlaying&&elapsed<duration()-1e-6)play()
   ui.tooltipBox.hidden=true
 }
 ui.timeline.onchange=()=>ui.timeline.blur()
 ui.timeline.onpointermove=e=>{
   const r=ui.timeline.getBoundingClientRect()
   const t=clamp((e.clientX-r.left)/r.width,0,1)
   const when=t*duration(),near=c=>abs(c.time-tape.start-when)<1.5
   const marker=reel?.at(when)?.segment||cuts.find(near)||passes.find(near)
   const node=ui.tooltipBox
   node.hidden=false;node.textContent=(marker?marker.title+' · ':'')+clock(when,true)
   const half=node.offsetWidth*.5
   node.style.left=clamp(t*r.width,half,r.width-half)+'px'
 }
 ui.timeline.onpointerleave=()=>{ui.tooltipBox.hidden=true}
 return {record,reset,open,close,enter:open,exit:close,update,action,seek,scrub,step,camera,balcony,pause,play,setRate,toggleReel,tape,
   get current(){return current},get active(){return !!current},get paused(){return paused||dragging},
   get rate(){return rate},get actualRate(){return actualRate},get elapsed(){return elapsed},get duration(){return duration()},
   get highlights(){return cuts},get reel(){return reel},get passes(){return passes},get hidden(){return hidden}}
}
