import * as T from './vendor/three.module.min.js';
import {canvasTexture} from './modeling.js';
import {buildArchitecture} from './building.js';
import {buildProduction} from './production.js';
import {buildLogistics} from './logistics.js';
import {makeCar,buildBodyTransfer} from './car.js';
import {makeSkid} from './skids.js';
import {buildServices} from './services.js';
import {buildTrack,roadPoint,roadLength} from './track.js';
import {cameraController,shots} from './camera.js';
import {lightFactory} from './light.js';
import {makeOptics} from './optics.js';
import {fitHeadlights,highBayHaze} from './light-volume.js';
import {weatherSurfaces} from './surfaces.js';

const canvas=document.querySelector('#factory'),loader=document.querySelector('#loading');
const clamp=T.MathUtils.clamp,smooth=t=>t*t*(3-2*t);
let renderer,scene,camera,controls,optics,production,logistics,track,transfer,services;
let elapsed=2.41,last=0,paused=false,auto=true,ready=false;
const cars=[], models=[],beams=[],skids=[],buttons=[...document.querySelectorAll('[data-view]')];
const duration=49,travelStart=25.4,travelTime=duration-travelStart;
const departure=10.9-7,arrival=10.9-8,totalRun=departure+roadLength+arrival;
function drivingDistance(t) {
  const ramp=1.5, integral=travelTime-ramp;
  if(t<ramp)return totalRun*t*t/(2*ramp*integral);
  if(t>travelTime-ramp)return totalRun*(1-(travelTime-t)**2/(2*ramp*integral));
  return totalRun*(t-ramp/2)/integral;
}
function updateCars(time) {
  for(let i=0;i<models.length;i++){
    const age=((time+i*7)%duration+duration)%duration, car=cars[i];
    const c=models[i];let yaw=0,slope=0,z=0,x,y=3.24,line=true,roll=0;
    car.exitDistance=Infinity;car.returnDistance=Infinity;
    let formed=smooth(clamp((age-5.95)/.98,0,1));
    let body=age>=10.4, paint=smooth(clamp((age-14.55)/3.25,0,1)),finished=age>=24.5;
    if(age<=travelStart){
      const stage=Math.min(3,Math.floor(age/7)), f=smooth(clamp((age-stage*7-4.4)/2.6,0,1));
      x=-8+stage*5+(stage<3?5*f:0);
      roll=(x+8)/.302;
    }else{
      const d=drivingDistance(age-travelStart),s=d-departure;
      roll=(15+d)/.302;
      car.exitDistance=s+.16;car.returnDistance=s-roadLength;
      if(s<0){
        x=7+d;
        y-=.037*smooth(clamp((x-9.15)/1.75,0,1));
      }else if(s<=roadLength){
        line=false;
        const p=roadPoint(s), before=roadPoint(s-.91),after=roadPoint(s+.91);
        // The axle contact heights set the car's pitch across a change in grade.
        // Ease in at the conveyor bridge, where all four wheels are still level.
        const support=smooth(clamp(Math.min(s,roadLength-s)/.91,0,1));
        x=p.x;z=p.z;y=p.y+.003+support*((after.y+before.y)*.5-p.y);yaw=-p.a;
        slope=Math.atan2((after.y-before.y)*support,1.82);
      }else{
        x=-10.9+s-roadLength;
        y-=.037*(1-smooth(clamp((x+10.9)/1.75,0,1)));
      }
      if(s>roadLength-2.13){body=false;paint=0;finished=false;formed=0;}
    }
    car.x=x;car.y=y;car.z=z;car.yaw=yaw;car.line=line;car.finished=finished;car.stage=finished?'road':paint>0?'paint':body?'body':'frame';
    c.position.set(x,y,z);c.rotation.set(0,yaw,slope,'YXZ');
    c.userData.setAssembly(body,paint,finished,roll,formed);
    beams[i].visible=finished && (!line || x>8.6);
    const released=smooth(clamp((age-24.5)/.72,0,1));
    skids[i].visible=(!finished || age<25.22) && (line || !body);
    skids[i].position.y=finished ? -.40*released : 0;
  }
}
function selectButton(key){
  for(const b of buttons){const active=b.dataset.view===key;b.classList.toggle('selected',active);b.setAttribute('aria-pressed',String(active));}
}
function showView(key,snap=false){controls.shot(key,snap);selectButton(key);}
function drawAt(t){
  elapsed=t;updateCars(t);logistics(t);production(t,cars);track(cars);transfer(t);services(t);
}
function resize(){
  const w=window.innerWidth,h=window.innerHeight,ratio=Math.min(devicePixelRatio||1,1.5,Math.sqrt(3250000/(w*h)));
  renderer.setPixelRatio(ratio);renderer.setSize(w,h,false);
  optsSize.set(0,0);renderer.getDrawingBufferSize(optsSize);optics.resize(optsSize.x,optsSize.y);
  controls.resize(w,h);
}
const optsSize=new T.Vector2();
function frame(now){
  if(!last)last=now;
  const dt=Math.min(.11,Math.max(0,(now-last)/1000));last=now;
  if(!paused)drawAt(elapsed+dt);
  controls.step(dt,now);renderer.info.reset();optics.render();
  requestAnimationFrame(frame);
}
function togglePause(){
  paused=!paused;
  const b=document.querySelector('#play');
  b.setAttribute('aria-pressed',String(paused));b.setAttribute('aria-label',paused?'Resume production':'Pause production');
  document.querySelector('#live-label').textContent=paused?'Line paused':'Line running';
  document.querySelector('#play-glyph').setAttribute('d',paused?'M5.5 3.5l6 4.5-6 4.5z':'M5.5 4v8m5-8v8');
}
function bootstrap(){
  scene=new T.Scene();
  scene.background=canvasTexture(1024,768,(ctx,w,h)=>{
    const glow=ctx.createRadialGradient(w*.51,h*.46,25,w*.49,h*.51,w*.67);
    glow.addColorStop(0,'#324044');glow.addColorStop(.45,'#283338');glow.addColorStop(1,'#191f22');
    ctx.fillStyle=glow;ctx.fillRect(0,0,w,h);
  });
  renderer=new T.WebGLRenderer({canvas,antialias:false,powerPreference:'high-performance',alpha:false});
  renderer.outputColorSpace=T.SRGBColorSpace;renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=1.00;
  renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFSoftShadowMap;
  renderer.info.autoReset=false;
  lightFactory(renderer,scene);buildArchitecture(T,scene);
  track=buildTrack(scene);production=buildProduction(T,scene);logistics=buildLogistics(T,scene,makeCar);
  transfer=buildBodyTransfer(scene);services=buildServices(T,scene);highBayHaze(scene);
  for(let i=0;i<7;i++){const m=makeCar();scene.add(m);models.push(m);beams.push(fitHeadlights(m));const skid=makeSkid();m.add(skid);skids.push(skid);cars.push({});}
  weatherSurfaces(scene);
  camera=new T.PerspectiveCamera(34,1,.12,195);
  controls=cameraController(camera,canvas,selectButton);
  optics=makeOptics(renderer,scene,camera);resize();drawAt(elapsed);
  controls.shot('overview',true);optics.render();
  buttons.forEach(b=>b.addEventListener('click',()=>showView(b.dataset.view)));
  document.querySelector('#play').addEventListener('click',togglePause);
  document.querySelector('#zoom-in').addEventListener('click',()=>controls.zoom(.8));
  document.querySelector('#zoom-out').addEventListener('click',()=>controls.zoom(1.25));
  document.querySelector('#orbit').addEventListener('click',e=>{
    auto=!auto;controls.setAuto(auto);e.currentTarget.setAttribute('aria-pressed',String(auto));
  });
  document.querySelector('#fullscreen').addEventListener('click',async()=>{
    try{if(document.fullscreenElement)await document.exitFullscreen();else await document.documentElement.requestFullscreen();}
    catch{document.querySelector('#fullscreen').hidden=true;}
  });
  if(!document.fullscreenEnabled)document.querySelector('#fullscreen').hidden=true;
  addEventListener('resize',resize);
  document.addEventListener('visibilitychange',()=>{last=0;});
  controls.shot('overview',true);ready=true;loader.hidden=true;document.body.dataset.ready='true';
  requestAnimationFrame(frame);
}
// Deterministic stills use the same simulation, materials and render path as playback.
export function renderStill(t=2.41,view='overview') {
  if(!ready||!shots[view])return;
  paused=true;controls.setAuto(false);showView(view,true);drawAt(t);renderer.info.reset();optics.render();
  return {time:elapsed,camera:controls.state(),draws:renderer.info.render.calls,triangles:renderer.info.render.triangles,cars:cars.map(c=>({...c}))};
}
export function sceneState(){return {time:elapsed,paused,auto,camera:controls?.state()};}
try{bootstrap();}catch(e){loader.textContent='Unable to start the 3D scene. '+e.message;console.error(e);}
