import * as T from 'three'
import {createSite} from './site.js'
import {createStreet} from './street.js'
import {createEquipment} from './equipment.js'
import {createCranes} from './cranes.js'
import {createPeople} from './people.js'
import {createTower,state} from './tower.js'
import {compositor,lighting} from './light.js'
import {orbit,travel} from './camera.js'
import {clamp} from './common.js'

const $=selector=>document.querySelector(selector)
const query=new URLSearchParams(location.search)
const quality=query.has('hq')||(!matchMedia('(pointer:coarse)').matches&&innerWidth>=900)
const preview=query.has('manual')
const canvas=$('#scene')
let renderer
try {
  renderer=new T.WebGLRenderer({canvas,alpha:true,powerPreference:'high-performance',preserveDrawingBuffer:preview})
}catch(e) {
  $('#loader').textContent='Please enable WebGL 2 to view the diorama.'
  throw e
}
const scene=new T.Scene(),camera=new T.PerspectiveCamera(25.5,1,.65,600)
const sky={sunVec:{value:new T.Vector3()},night:{value:0},amber:{value:0},clockTime:{value:0}}
const updateLight=lighting(scene,renderer,sky,quality)
const site=createSite(scene),street=createStreet(scene),equipment=createEquipment(scene)
const tower=createTower(scene,sky),cranes=createCranes(scene),people=createPeople(scene)
const orbitControl=orbit(canvas,camera)
const paint=compositor(renderer,scene,camera,sky,quality)
function resize(){
  const ratio=Math.min(window.devicePixelRatio,Math.sqrt((quality?3600000:1550000)/(innerWidth*innerHeight)),2)
  renderer.setPixelRatio(ratio)
  renderer.setSize(innerWidth,innerHeight)
  camera.aspect=innerWidth/innerHeight
}
addEventListener('resize',resize)
resize()
const chapters=[[0,'Site preparation'],[1.4,'Excavation'],[7.1,'Reinforcement'],[8.5,'Foundation pour'],[11.8,'Basement'],[14.5,'Concrete core'],[17.5,'Steel frame'],[25.25,'Curtain wall'],[36,'Upper floors'],[43.95,'Topping out'],[46,'Crane removal'],[51.65,'Landscaping'],[53,'Complete']]
const track=$('.track'),scrub=$('#scrub'),button=$('#play'),elapsed=$('#elapsed'),day=$('#day'),stage=$('#stage')
const sun=$('#sun'),moon=$('#moon')
$('.notches').innerHTML='<i></i>'.repeat(61)
let time=clamp(Number(query.get('time')),0,60), playing=!query.has('paused')&&!preview
let held=false, resume=false, previous
const fmt=t=>String(Math.floor(t/60)).padStart(2,'0')+':'+String(Math.floor(t%60)).padStart(2,'0')
function updateHUD(t,night) {
  const phase=chapters.findLast(([at])=>t>=at)[1]
  let n=Math.min(365,1+Math.floor(t/60*365))
  day.textContent='DAY '+String(n).padStart(3,'0')
  stage.textContent=phase;elapsed.textContent=fmt(t)
  sun.toggleAttribute('hidden',night>.52); moon.toggleAttribute('hidden',night<=.52)
  $('#celestial').style.color=night>.52?'#bbd8ff':'var(--accent)'
  track.style.setProperty('--pos',100*t/60+'%')
  if(!held)scrub.value=t
  scrub.setAttribute('aria-valuetext','Day '+n+', '+phase)
}
function setPlaying(v) {
  playing=v
  $('#playIcon').setAttribute('d',v?'M4 2h4v16H4zm8 0h4v16h-4z':'M4 1.5L18 10 4 18.5z')
  button.setAttribute('aria-label',v?'Pause':'Play')
}
setPlaying(playing)
button.onclick=()=>setPlaying(!playing)
$('#home').onclick=orbitControl.reset
const full=$('#full')
full.hidden=!document.fullscreenEnabled
full.onclick=async()=>{
  if(document.fullscreenElement)await document.exitFullscreen()
  else await document.documentElement.requestFullscreen()
}
scrub.onpointerdown=()=>{held=true;resume=playing;setPlaying(false);orbitControl.touch()}
function release(){
  if(!held)return
  held=false;setPlaying(resume);orbitControl.touch()
}
addEventListener('pointerup',release);addEventListener('pointercancel',release)
scrub.oninput=()=>{time=Number(scrub.value);orbitControl.touch()}
addEventListener('keydown',e=>{
  if(e.altKey||e.ctrlKey||e.metaKey)return
  switch(e.code){
    case 'Space':setPlaying(!playing);break
    case 'ArrowLeft':case 'ArrowRight':time=clamp(time+(e.code==='ArrowRight'?1:-1)*(e.shiftKey?5:1),0,60);break
    case 'KeyR':orbitControl.reset();break
    case 'KeyF':if(!full.hidden)full.click();break
    case 'Home':time=0;break
    case 'End':time=60;setPlaying(false);break
    default:return
  }
  e.preventDefault()
})
const render=(t,dt,now,params={})=>{
  const {coreY,frameY,glassLevels}=state(t)
  const night=updateLight(t,Math.max(frameY,coreY),frameY)
  const {pitY,hoseY,wetLevel}=site(t,night)
  street(t,night);equipment(t,hoseY,night)
  tower(t,coreY,night);cranes(t,frameY,coreY,night)
  people(t,frameY,glassLevels,night,pitY,wetLevel)
  let view=orbitControl.update(t,dt,now,params)
  updateHUD(t,night)
  paint()
  return {time:t,frameY,coreY,glassLevels,night,view,playing}
}
function tick(now) {
  let dt=previous==null?0:Math.min(.25,(now-previous)/1000)
  previous=now
  if(playing)time=(time+dt)%60
  window.lastFrame=render(time,dt,now)
  requestAnimationFrame(tick)
}
document.addEventListener('visibilitychange',()=>{previous=undefined})
if(preview){
  window.draw=(t,options={})=>render(t,0,performance.now(),{angle:.636-travel(t),...options})
  if(query.has('clean'))$('#hud').hidden=true
  window.draw(time)
}else requestAnimationFrame(tick)
$('#loader').hidden=true
