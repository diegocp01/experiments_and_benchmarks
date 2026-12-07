import * as THREE from 'three';
import {batchStatic} from './kit.js';
import {buildGround} from './ground.js';
import {buildFacilities} from './facilities.js';
import {buildAirside} from './airside.js';
import {buildTerminal} from './terminal.js';
import {buildBaggage} from './baggage.js';
import {buildAviation} from './aviation.js';
import {createReflections} from './reflections.js';
import {createPost} from './post.js';
import {createLighting} from './lighting.js';
import {createDirector,shots} from './director.js';

const $=s=>document.querySelector(s),canvas=$('#view'),menu=$('#view-menu');
const svg=path=>'<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.35" stroke-linecap="round" stroke-linejoin="round">'+path+'</svg>';
const icons={
  views:'<path d="M3.3 5.4h7.6v5.4H3.3zm10 0h7.4v5.4h-7.4zM3.3 13.2h7.6v5.5H3.3zm10 0h7.4v5.5h-7.4z"/>',
  sunset:'<path d="M2 16h20M4.5 19h15M7.2 15.6a5 5 0 0 1 9.6 0M12 5v3M4.4 8.4l2 2M19.6 8.4l-2 2M2 13l2.2.35M22 13l-2.2.35"/>',
  moon:'<path d="M20 15.6A8.2 8.2 0 0 1 8.4 4.1a8.4 8.4 0 1 0 11.6 11.5z"/>',
  sun:'<circle cx="12" cy="12" r="4.3"/><path d="M12 1.7v2.4M12 20v2.3M1.6 12H4m16 0h2.4M4.7 4.7l1.7 1.7m11.2 11.2 1.7 1.7M19.3 4.7l-1.7 1.7M6.4 17.6l-1.7 1.7"/>',
  pause:'<path d="M8.2 5.9h2v12.2h-2zm5.6 0h2v12.2h-2z" fill="currentColor" stroke="none"/>',
  play:'<path d="m8 5 11 7-11 7z" fill="currentColor" stroke="none"/>',
  full:'<path d="M4 9V4h5m6 0h5v5m0 6v5h-5m-6 0H4v-5"/>',
  drag:'<path d="M6 13.4V8.6c0-1.7 2.5-1.7 2.5 0v2.3-6c0-1.7 2.5-1.7 2.5 0v5.5-6.7c0-1.7 2.5-1.7 2.5 0v6.7-4.6c0-1.7 2.5-1.7 2.5 0v6.7-3.1c0-1.6 2.5-1.6 2.5 0V15c0 3.3-1.8 6-5.2 6h-1.4c-2 0-3.1-1-4.2-2.5l-3.8-5c-1.1-1.7.7-3.1 2.1-1.6z"/>'
};
$('#views .icon').innerHTML=svg(icons.views);$('#full').innerHTML=svg(icons.full);$('#drag-icon').innerHTML=svg(icons.drag);
$('#sun-icon').innerHTML=svg(icons.sunset);
const qs=new URLSearchParams(location.search);
const goldenHour=19.52;
const world={gates:[{},{},{}],night:0,flights:[]};
function init(){
  const renderer=new THREE.WebGLRenderer({canvas,antialias:true,alpha:true,powerPreference:'high-performance'});
  renderer.setClearColor(0x000000,0);renderer.shadowMap.enabled=true;renderer.shadowMap.type=THREE.PCFShadowMap;
  renderer.toneMapping=THREE.ACESFilmicToneMapping;renderer.outputColorSpace=THREE.SRGBColorSpace;
  const scene=new THREE.Scene(),camera=new THREE.PerspectiveCamera(32,1,.55,2200);
  const post=createPost(renderer,scene,camera);
  const ctx={scene,renderer,THREE,batchStatic};
  const light=createLighting(scene,renderer);
  const ground=buildGround(ctx);
  const facilities=buildFacilities(ctx),airside=buildAirside(ctx),terminal=buildTerminal(ctx),bags=buildBaggage(ctx),planes=buildAviation(ctx);
  const updateReflections=createReflections(renderer,scene,camera);
  const director=createDirector(camera,canvas,(i,detail,auto,manual)=>{
    $('#cam-index').textContent='CAM '+String(i+1).padStart(2,'0')+' / '+String(shots.length).padStart(2,'0');
    $('#shot-name').textContent=manual?'Free orbit':shots[i][1];$('#shot-detail').textContent=detail;
    $('#director').setAttribute('aria-pressed',String(auto));$('#director').title=auto?'Turn off automatic tour (T)':'Resume automatic tour (T)';
    menu.querySelectorAll('button').forEach((b,j)=>b.setAttribute('aria-current',String(i===j&&!manual)));
  });
  let t=Math.max(0,Number(qs.get('at'))||0),hour=qs.has('time')?Number(qs.get('time')):goldenHour;
  if(!Number.isFinite(hour))hour=goldenHour;
  hour=((hour%24)+24)%24;
  let daylight=false,paused=qs.has('still'),lastSun='',lastMin=-1,raf=0;
  const startIndex=shots.findIndex(i=>i[0]===qs.get('view'));
  function layout(){
    const w=canvas.clientWidth,h=canvas.clientHeight;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio||1,1.7));renderer.setSize(w,h,false);
    camera.aspect=w/h;camera.updateProjectionMatrix();post.resize(w,h,renderer.getPixelRatio());
    if(director.index===0&&!director.manual)director.focus(0,world,true);
  }
  function setMenu(open){menu.hidden=!open;$('#views').setAttribute('aria-expanded',String(open));}
  shots.forEach((s,i)=>{
    const b=document.createElement('button'),n=document.createElement('em');n.textContent=String(i+1).padStart(2,'0');
    b.append(n,document.createTextNode(s[1]));b.addEventListener('click',()=>{director.focus(i,world);setMenu(false);$('#views').focus()});menu.append(b);
  });
  $('#views').onclick=()=>setMenu(menu.hidden);
  document.addEventListener('pointerdown',e=>{if(!e.target.closest('.panel-wrap'))setMenu(false)});
  function playButton(){const b=$('#play');b.innerHTML=svg(paused?icons.play:icons.pause);b.title=(paused?'Play':'Pause')+' simulation (Space)';b.setAttribute('aria-label',paused?'Play simulation':'Pause simulation');$('#live').textContent=paused?'PAUSED':'LIVE';}
  const togglePlay=()=>{paused=!paused;playButton()};
  $('#play').onclick=togglePlay;$('#director').onclick=()=>director.toggle();
  const full=()=>{if(document.fullscreenElement)document.exitFullscreen();else if(document.documentElement.requestFullscreen)document.documentElement.requestFullscreen().catch(()=>{});};
  if(!document.fullscreenEnabled)$('#full').hidden=true;
  $('#full').onclick=full;
  const daylightButton=$('#daylight');
  function setDaylight(enabled){
    daylight=enabled;
    daylightButton.setAttribute('aria-checked',String(enabled));
    daylightButton.title=enabled?'Resume the day–night cycle':'Hold the airport at noon';
  }
  daylightButton.onclick=()=>setDaylight(!daylight);
  $('#time').onclick=()=>{
    const now=daylight?12:hour;
    setDaylight(false);
    hour=now<6?8.3:now<16?goldenHour:now<21?22.1:8.3;
  };
  document.addEventListener('keydown',e=>{
    if(e.metaKey||e.ctrlKey||e.altKey)return;
    if(e.key==='Escape'){setMenu(false);return;}
    if(e.key===' '&&e.target.closest('button'))return;
    if(e.key===' '){e.preventDefault();togglePlay();}
    if(e.key.toLowerCase()==='t')director.toggle();
    if(e.key.toLowerCase()==='f')full();
    if(e.key==='ArrowRight'||e.key==='ArrowLeft'){e.preventDefault();director.focus(director.index+(e.key==='ArrowRight'?1:-1),world);}
    if(/^[1-6]$/.test(e.key))director.focus(Number(e.key)-1,world);
  });
  function update(dt,cameraDt=dt){
    if(!paused){
      t+=dt;
      if(!daylight)hour=(hour+dt/18)%24;
    }
    const local=daylight?12:hour;
    world.night=light(local,camera,director.controls.target);ground(world.night);planes(t,world);terminal(t,world);bags(t,world);facilities(t,world);airside(t,world);
    director.update(cameraDt,world,paused);
    const near=Math.max(.3,Math.min(7,camera.position.distanceTo(director.controls.target)*.012));
    if(Math.abs(camera.near-near)>.04){camera.near=near;camera.updateProjectionMatrix();}
    const mins=Math.floor(local*60),icon=world.night>.7?'moon':(local>16||local<8)?'sunset':'sun';
    if(mins!==lastMin){$('#clock').textContent=String(Math.floor(mins/60)%24).padStart(2,'0')+':'+String(mins%60).padStart(2,'0');lastMin=mins;}
    if(lastSun!==icon){$('#sun-icon').innerHTML=svg(icons[icon]);lastSun=icon;}
    $('#stage').style.setProperty('--warm',(1-world.night).toFixed(2));
    updateReflections(t,local);post.render(camera.position.distanceTo(director.controls.target));
  }
  layout();world.night=light(hour);planes(t,world);director.focus(startIndex<0?0:startIndex,world,true);playButton();
  window.addEventListener('resize',layout);
  update(0);$('#loading').hidden=true;document.body.dataset.ready='true';
  let last=null;
  function frame(now){
    const dt=last===null?0:Math.max(0,Math.min((now-last)*.001,.25));last=now;
    if(!document.hidden)update(dt);
    raf=requestAnimationFrame(frame);
  }
  raf=requestAnimationFrame(frame);
  canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();cancelAnimationFrame(raf);$('#loading').hidden=false;$('#loading').textContent='Restoring the airfield…';});
  canvas.addEventListener('webglcontextrestored',()=>location.reload());
  // Deterministic scene sampling for render inspection and simulation regression checks.
  if(qs.has('inspect'))window.airportInspect={
    sample(seconds,localHour,view){
      paused=true;t=seconds;hour=((localHour%24)+24)%24;setDaylight(false);
      planes(t,world);director.focus(view,world,true);playButton();update(0);
      return this.state();
    },
    state:()=>({time:t,night:world.night,flights:world.flights.map(f=>({id:f.id,phase:f.phase,position:f.position.toArray()})),gates:world.gates.map(g=>[g.bridge,g.boarding,g.service]),camera:camera.position.toArray(),target:director.controls.target.toArray(),view:director.index,manual:director.manual,calls:renderer.info.render.calls,triangles:renderer.info.render.triangles})
  };
}
setTimeout(()=>{try{init()}catch(e){console.error(e);$('#loading').textContent='The airfield could not start. '+(e.message||'Please enable WebGL 2 and reload.');}},20);
