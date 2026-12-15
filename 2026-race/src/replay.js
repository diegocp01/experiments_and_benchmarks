import {spatial} from './spatial'
import {months,results,teams,gateTime} from './timing'
export function controls(draw,$){
 const screen=$('screen'),scrub=$('scrub'),sound=new Audio(ASSETS.sound)
 const audio=spatial(sound)
 let t=0,playing=true,last=performance.now(),free=null,dirty=true,enabled=false
 const pointers=new Map()
 function sync(){
  $('play').textContent=playing?'Pause':t>=76?'Replay':'Play'
  $('lens').textContent=free?'Director':'Orbit 360°'
  $('audio').textContent=enabled?'Sound on':'Sound off'
  $('audio').setAttribute('aria-pressed',String(enabled))
  $('lens').setAttribute('aria-pressed',String(!!free))
  audio.set(enabled&&playing&&!document.hidden)
  if(enabled&&playing){
   sound.currentTime=t
   sound.play().catch(e=>{if(e.name==='NotAllowedError'||e.name==='NotSupportedError'){enabled=false;sync()}})
  }else sound.pause()
  dirty=true
 }
 function seek(sec){
  t=Math.max(0,Math.min(76,sec));last=performance.now()
  if(t>=76)playing=false
  sync()
 }
 function toggle(){
  if(t>=76)t=0
  last=performance.now();playing=!playing;sync()
 }
 function orbit(){
  if(free)return
  free={focus:Number($('follow').value),theta:-.55,phi:.29,r:9.2}
  $('lens').textContent='Director';$('lens').setAttribute('aria-pressed','true')
  dirty=true
 }
 $('lens').onclick=()=>{
  if(free){free=null;$('lens').textContent='Orbit 360°';$('lens').setAttribute('aria-pressed','false');dirty=true}
  else orbit()
 }
 $('overlay').onclick=()=>{
  const hud=$('hud')
  hud.hidden=!hud.hidden
  $('overlay').setAttribute('aria-pressed',String(!hud.hidden))
  $('overlay').textContent=hud.hidden?'Scores off':'Scores on'
 }
 $('full').onclick=()=>{
  if(document.fullscreenElement)document.exitFullscreen()
  else document.documentElement.requestFullscreen?.()
 }
 $('play').onclick=toggle
 $('audio').onclick=()=>{enabled=!enabled;sync()}
 // Use the checkpoint snapshots, even if the live board already moved on.
 const board=$('board'),rows=$('rows')
 for(const [m,rec] of results.entries()){
  const id=rec.order[0],lab=teams[id],row=rec.rows[id]
  const button=document.createElement('button')
  button.className='cols'
  button.style.setProperty('--paint',lab.color)
  const date=months[m].slice(0,3)+' '+rec.date.slice(-2)
  for(const [tag,content] of [['time',date],['strong',lab.name],['span',row.model],['b',row.score]]){
   const cell=document.createElement(tag)
   cell.textContent=content
   if(tag==='time')cell.dateTime=rec.date
   button.append(cell)
  }
  button.onclick=()=>{
   board.close()
   if($('hud').hidden)$('overlay').click()
   seek(m===11?72.76:gateTime(m)+.26)
  }
  rows.append(button)
 }
 function showResults(){
  const month=Math.min(11,Math.floor(t/6))
  for(let i=0;i<12;i++)rows.children[i].setAttribute('aria-current',String(i===month))
  board.showModal()
  rows.children[month].scrollIntoView({block:'nearest'})
 }
 $('results').onclick=showResults
 $('closeBoard').onclick=()=>board.close()
 board.onclick=e=>{
  const b=board.getBoundingClientRect()
  if(e.clientX<b.left||e.clientX>b.right||e.clientY<b.top||e.clientY>b.bottom)board.close()
 }
 $('follow').onchange=()=>{
  orbit()
  free.focus=Number($('follow').value)
  if(free.focus===4&&t<20.95)seek(20.95)
  dirty=true
 }
 scrub.oninput=()=>seek(+scrub.value)
 const separation=()=>{
  const [a,b]=pointers.values()
  return b?Math.hypot(a.x-b.x,a.y-b.y):0
 }
 screen.onpointerdown=e=>{
  screen.setPointerCapture(e.pointerId)
  pointers.set(e.pointerId,{x:e.clientX,y:e.clientY})
 }
 screen.onpointermove=e=>{
  const a=pointers.get(e.pointerId)
  if(!a)return
  orbit()
  const old=separation(),dx=e.clientX-a.x,dy=e.clientY-a.y
  a.x=e.clientX;a.y=e.clientY
  if(pointers.size>1&&old>0)free.r=Math.max(3.75,Math.min(25,free.r*old/Math.max(1,separation())))
  else{
   free.theta-=dx*2*Math.PI/screen.clientWidth
   free.phi=Math.max(.013,Math.min(1.52,free.phi+dy*3/screen.clientHeight))
  }
  dirty=true
 }
 screen.onlostpointercapture=screen.onpointerup=screen.onpointercancel=e=>pointers.delete(e.pointerId)
 screen.onwheel=e=>{
  e.preventDefault();orbit()
  free.r=Math.max(3.75,Math.min(25,free.r*Math.exp(e.deltaY*(e.deltaMode===1?.035:.0017))))
  dirty=true
 }
 document.addEventListener('keydown',e=>{
  if(board.open){if(e.code==='KeyR')board.close();return}
  if(e.target.tagName==='SELECT'||e.target.tagName==='INPUT'||e.target.tagName==='BUTTON'&&e.code==='Space')return
  if(e.code==='KeyR'&&!e.metaKey&&!e.ctrlKey&&!e.altKey&&!e.repeat)showResults()
  if(e.code==='KeyH')$('overlay').click()
  if(e.code==='Space'){e.preventDefault();toggle()}
  if(e.key==='ArrowLeft')seek(t-6)
  if(e.key==='ArrowRight')seek(t+6)
  if(e.key==='Escape'&&free)$('lens').click()
 })
 document.addEventListener('visibilitychange',()=>{
  last=performance.now()
  if(document.hidden){sound.pause();audio.set(false)}
  else sync()
 })
 // Keep the camera clear of track structures. Spectator controls never write to the race timeline's vehicle state.
 function tick(now){
  if(document.hidden){last=now;requestAnimationFrame(tick);return}
  if(playing){
   t=enabled&&!sound.paused&&sound.readyState>=2?sound.currentTime:Math.min(76,t+Math.max(0,(now-last)/1000))
   if(t>=75.998){playing=false;t=76;sync()}
  }
  if(playing||dirty){
   draw(t,free,audio.update)
   scrub.value=t;$('clock').textContent=Math.floor(t/60)+':'+String(Math.floor(t%60)).padStart(2,'0')+' / 1:16'
   screen.dataset.view=free?'orbit':'director'
   screen.dataset.zoom=free?free.r.toFixed(3):''
   screen.dataset.angle=free?free.theta.toFixed(3):''
   dirty=false
  }
  last=now;requestAnimationFrame(tick)
 }
 sync();requestAnimationFrame(tick)
}
