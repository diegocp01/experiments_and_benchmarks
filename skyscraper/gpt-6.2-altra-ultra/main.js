import * as THREE from './vendor/three.module.js';
import { createFinish } from './finish.js';
import { createView } from './camera.js';
import { createAtmosphere } from './atmosphere.js';
import { createSite } from './site.js';
import { createTower } from './tower.js';
import { createEquipment } from './equipment.js';

const q=selector=>document.querySelector(selector);
const canvas=q('#scene');
const phases=[
  [0,'Earthworks'],[.14,'Foundation'],[.22,'Concrete core'],[.34,'Steel frame'],
  [.56,'Curtain wall'],[.79,'Interior fit-out'],[.92,'Completion']
];
const scrub=q('#timeline');
const clockText=seconds=>Math.floor(seconds/60).toString().padStart(2,'0')+':'+Math.floor(seconds%60).toString().padStart(2,'0');
let t=0,paused=false,holding=false,speed=1,phaseIndex=-1;
const chapterButtons=phases.map(([start,name],i)=>{
  const b=document.createElement('button');b.textContent=name;
  b.style.setProperty('--at',(100*start)+'%');
  b.addEventListener('click',()=>{t=start;updateUI(t);});
  const mark=document.createElement('b');mark.style.left=(start*100)+'%';q('#marks').append(mark);
  q('#chapters').append(b);return b;
});
function updateUI(t){
  const day=Math.min(540,1+Math.floor(t*540));
  q('#day').textContent=String(day).padStart(3,'0');
  q('#elapsed').textContent=clockText(t*60);
  q('.rail').style.setProperty('--p',t*100+'%');
  scrub.value=Math.round(t*10000);scrub.setAttribute('aria-valuetext','Day '+day+' of 540');
  const i=phases.findLastIndex(p=>t>=p[0]);
  if(i!==phaseIndex){
    phaseIndex=i;q('#phase-no').textContent=String(i+1).padStart(2,'0');
    q('#phase-name').textContent=phases[i][1];
    chapterButtons.forEach((b,j)=>{b.classList.toggle('active',i===j);if(i===j)b.setAttribute('aria-current','step');else b.removeAttribute('aria-current');});
  }
}
function togglePlay(){
  paused=!paused;q('#play-icon').setAttribute('href',paused?'#i-play':'#i-pause');
  q('#play').setAttribute('aria-label',(paused?'Play':'Pause')+' time-lapse');
  if(!paused&&t>=1)t=0;
}
q('#play').onclick=togglePlay;
document.addEventListener('keydown',e=>{
  if(e.code==='Space'&&!['INPUT','BUTTON'].includes(e.target.tagName)){e.preventDefault();if(!e.repeat)togglePlay();}
});
q('#speed').onclick=()=>{speed=({1:2,2:4,4:.5,.5:1})[speed];q('#speed').textContent=speed+'×';};
scrub.addEventListener('pointerdown',e=>{holding=true;scrub.setPointerCapture(e.pointerId);});
for(const type of ['pointerup','pointercancel','lostpointercapture'])scrub.addEventListener(type,()=>{holding=false;});
scrub.addEventListener('input',()=>{t=Number(scrub.value)/10000;updateUI(t);});
const fullscreen=q('#fullscreen');
if(!document.fullscreenEnabled)fullscreen.hidden=true;
fullscreen.onclick=async()=>{try{if(document.fullscreenElement)await document.exitFullscreen();else await document.documentElement.requestFullscreen();}catch{}};
document.addEventListener('fullscreenchange',()=>fullscreen.setAttribute('aria-label',document.fullscreenElement?'Exit fullscreen':'Enter fullscreen'));

function start(){
 const scene=new THREE.Scene(),renderer=new THREE.WebGLRenderer({canvas,antialias:true,alpha:true,powerPreference:'high-performance'});
 renderer.shadowMap.enabled=true;renderer.shadowMap.type=THREE.PCFSoftShadowMap;
 renderer.toneMapping=THREE.ACESFilmicToneMapping;renderer.toneMappingExposure=1.04;
 renderer.setClearColor(0,0);
 const view=createView(canvas),light=createAtmosphere(scene,renderer),render=createFinish(renderer);
 const site=createSite(scene),tower=createTower(scene),equipment=createEquipment(scene);
 q('#orbit').onclick=()=>q('#orbit').setAttribute('aria-pressed',String(view.toggleAuto()));
 let last=0,uiTime=-1,oldSolar='';
 function resize(){
   const w=canvas.clientWidth,h=canvas.clientHeight;
   renderer.setPixelRatio(Math.min(devicePixelRatio,1.75,Math.sqrt(2350000/Math.max(1,w*h))));
   renderer.setSize(w,h,false);
 }
 new ResizeObserver(resize).observe(canvas);resize();
 function frame(now){
   const dt=last?Math.max(0,(now-last)/1000):0;last=now;
   if(!paused&&!holding&&dt)t=t>=1?0:(t+dt*speed/60)%1;
   const {night,label}=light(t);
   site(t,night);tower(t,night);equipment(t,night);
   const h=Math.min(39.7,Math.max(0,(t-.21)/.51*39));
   const craneTop=equipment.top;
   view.update(Math.min(dt,.12),t,Math.max(h,craneTop),craneTop>4);
   if(Math.abs(t-uiTime)>.0007||uiTime<0){updateUI(t);uiTime=t;}
   if(label!==oldSolar){q('#light-label').textContent=label;q('#solar-icon').setAttribute('href',label==='Night'?'#i-moon':'#i-sun');oldSolar=label;}
   render(scene,view.camera);
   requestAnimationFrame(frame);
 }
 document.addEventListener('visibilitychange',()=>{last=0;});
 requestAnimationFrame(frame);
}
try{start();}catch(e){q('#error').hidden=false;q('#error').textContent='The 3D scene requires WebGL 2. '+e.message;throw e;}
