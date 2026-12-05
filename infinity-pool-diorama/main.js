import * as THREE from 'three';
import {OrbitControls} from 'three/addons/controls/OrbitControls.js';
import {buildBay} from './bay.js';
import {buildHotel} from './architecture.js';
import {buildPool} from './pool.js';
import {buildRooftop} from './rooftop.js';
import {finishSkyPark} from './skypark.js';
import {lightStage,makeFilm,sunDirection} from './atmosphere.js';

const host=document.querySelector('#viewport'),message=document.querySelector('#message');
const params=new URLSearchParams(location.search);
const fixed=params.has('still');
const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
const V=(x,y,z)=>new THREE.Vector3(x,y,z);
const lerp=THREE.MathUtils.lerp, clamp=THREE.MathUtils.clamp;
const views={
  overview:{target:V(0,2.55,0),angle:.46,elevation:.54,distance:0},
  pool:{target:V(-2.5,10.02,1.1),angle:1.08,elevation:.32,distance:22.7},
  bar:{target:V(10.05,10.86,-2.85),angle:.58,elevation:.31,distance:14.4}
};
const currentView=()=>document.querySelector('button[data-view][aria-pressed=true]')?.dataset.view||'overview';
try {
  const renderer=new THREE.WebGLRenderer({antialias:false,alpha:false,powerPreference:'high-performance'});
  renderer.outputColorSpace=THREE.SRGBColorSpace;
  renderer.toneMapping=THREE.ACESFilmicToneMapping;renderer.toneMappingExposure=1.;
  renderer.shadowMap.enabled=true;renderer.shadowMap.type=THREE.VSMShadowMap;
  renderer.shadowMap.autoUpdate=false;renderer.shadowMap.needsUpdate=true;
  renderer.setClearColor(0x101720,1);
  host.append(renderer.domElement);
  const scene=new THREE.Scene();
  const waterfront=new THREE.Group();waterfront.position.y=-3.;scene.add(waterfront);
  const lights=lightStage(renderer,scene), bay=buildBay(waterfront),hotel=buildHotel(scene),pool=buildPool(scene),roof=buildRooftop(scene);
  finishSkyPark(scene);
  pool.setSunDirection(sunDirection);pool.setSwimmers(roof.swimmerPositions);
  const film=makeFilm(renderer);
  const camera=new THREE.PerspectiveCamera(31,1,.08,410);
  const controls=new OrbitControls(camera,renderer.domElement);
  controls.enableDamping=true;controls.dampingFactor=.084;controls.enablePan=false;
  controls.rotateSpeed=.58;controls.zoomSpeed=.82;controls.minDistance=4.1;controls.maxDistance=260;
  controls.minPolarAngle=.14;controls.maxPolarAngle=Math.PI*.492;
  controls.touches.TWO=THREE.TOUCH.DOLLY_ROTATE;
  const orbitButton=document.querySelector('#orbit'),fullButton=document.querySelector('#fullscreen');
  let auto=!reduced&&!fixed, interacting=false,lastInput=performance.now(),transition=null, pristine=true;
  let time=Number(params.get('t')||0),previous=0,lastShadow=-10,focusView='overview';
  let ramp=0;
  if(!Number.isFinite(time))time=0;
  function setOrbit(value){
    auto=value;orbitButton.setAttribute('aria-pressed',String(auto));
    orbitButton.title=auto?'Pause automatic orbit':'Resume automatic orbit';orbitButton.setAttribute('aria-label',orbitButton.title);
  }
  setOrbit(auto);
  function overviewDistance(aspect,v){
    const direction=V(Math.sin(v.angle)*Math.cos(v.elevation),Math.sin(v.elevation),Math.cos(v.angle)*Math.cos(v.elevation));
    const right=V(Math.cos(v.angle),0,-Math.sin(v.angle)),up=new THREE.Vector3().crossVectors(direction,right);
    const tan=Math.tan(camera.fov*Math.PI/360);
    const points=[];
    for(const x of [-24,24])for(const z of [-10.5,10.5])for(const y of [-5.2,0])points.push(V(x,y,z));
    for(const x of [-20,21])for(const z of [-5.6,3.9])for(const y of [8.1,12.6])points.push(V(x,y,z));
    let distance=0;
    for(const pt of points){
      pt.sub(v.target);const depth=pt.dot(direction);
      distance=Math.max(distance,Math.abs(pt.dot(right))/(tan*aspect*(aspect<.8?.97:.925))+depth,Math.abs(pt.dot(up))/(tan*.85)+depth);
    }
    return distance;
  }
  function frameFor(name){
    const narrow=camera.aspect<.85;
    const v={...views[name]};
    if(narrow&&name==='overview'){
      v.angle=1.02;v.elevation=.72;v.target=V(0,2.1,0);
    }
    const r=name==='overview'?overviewDistance(camera.aspect,v):v.distance*(narrow?1.19:1);
    return {target:v.target.clone(),r,theta:v.angle,phi:Math.PI/2-v.elevation};
  }
  function applyFrame(f){
    controls.target.copy(f.target);camera.position.setFromSphericalCoords(f.r,f.phi,f.theta).add(f.target);
    camera.lookAt(f.target);controls.update(0);
  }
  function state(){
    const spherical=new THREE.Spherical().setFromVector3(camera.position.clone().sub(controls.target));
    return {r:spherical.radius,phi:spherical.phi,theta:spherical.theta,target:controls.target.clone()};
  }
  function resize(){
    const w=host.clientWidth,h=host.clientHeight;
    camera.aspect=w/h;camera.updateProjectionMatrix();
    const ratio=Math.min(devicePixelRatio||1,1.65,Math.sqrt(2.65e6/(w*h)));
    renderer.setPixelRatio(ratio);renderer.setSize(w,h);
    film.resize();
    if(pristine)applyFrame(frameFor(focusView));
  }
  function select(name,immediate=false){
    if(!views[name])return;
    focusView=name;
    document.querySelectorAll('[data-view]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.view===name)));
    controls.autoRotate=false;controls.enableDamping=false;controls.update(0);controls.enableDamping=true;
    const from=state(),to=frameFor(name);
    to.theta=from.theta+Math.atan2(Math.sin(to.theta-from.theta),Math.cos(to.theta-from.theta));
    lastInput=performance.now();ramp=0;pristine=true;
    if(immediate||reduced){transition=null;applyFrame(to);return;}
    transition={from,to,start:lastInput};
  }
  function touch(){lastInput=performance.now();ramp=0;controls.autoRotate=false;pristine=false;transition=null;}
  controls.addEventListener('start',()=>{interacting=true;touch();});
  controls.addEventListener('end',()=>{interacting=false;lastInput=performance.now();});
  renderer.domElement.addEventListener('wheel',touch,{passive:true});
  renderer.domElement.addEventListener('pointerdown',()=>host.focus({preventScroll:true}));
  host.addEventListener('keydown',e=>{
    if(!['ArrowLeft','ArrowRight','ArrowUp','ArrowDown','+','-','='].includes(e.key))return;
    e.preventDefault();touch();const f=state();
    if(e.key==='ArrowLeft')f.theta-=.065;
    if(e.key==='ArrowRight')f.theta+=.065;
    if(e.key==='ArrowUp')f.phi=clamp(f.phi-.05,controls.minPolarAngle,controls.maxPolarAngle);
    if(e.key==='ArrowDown')f.phi=clamp(f.phi+.05,controls.minPolarAngle,controls.maxPolarAngle);
    if(e.key==='+'||e.key==='='||e.key==='-')f.r=clamp(f.r*(e.key==='-'?1.13:.885),controls.minDistance,controls.maxDistance);
    applyFrame(f);
  });
  for(const button of document.querySelectorAll('[data-view]'))button.addEventListener('click',()=>select(button.dataset.view));
  orbitButton.addEventListener('click',()=>{setOrbit(!auto);lastInput=performance.now()-4500;ramp=0;});
  if(document.fullscreenEnabled) {
    fullButton.addEventListener('click',async()=>{
      try{if(document.fullscreenElement)await document.exitFullscreen();else await document.documentElement.requestFullscreen();}catch{}
    });
    document.addEventListener('fullscreenchange',()=>{
      fullButton.title=document.fullscreenElement?'Exit full screen':'Enter full screen';
      fullButton.setAttribute('aria-label',fullButton.title);
    });
  } else fullButton.hidden=true;
  window.addEventListener('resize',resize);
  resize();select(views[params.get('view')]?params.get('view'):'overview',true);
  document.addEventListener('visibilitychange',()=>{previous=0;});
  // Freeze a repeatable frame with ?still&t=seconds&view=pool. Pointer controls
  // stay live so a saved lighting state can be inspected from any direction.
  function tick(now){
    const dt=previous?Math.min((now-previous)*.001,.15):0;previous=now;
    if(!fixed)time+=dt;
    const dusk=.5-.5*Math.cos(time*Math.PI*2/144+1.11);
    if(transition){
      const {from,to,start}=transition, u=clamp((now-start)/1550,0,1), s=u*u*(3-2*u);
      applyFrame({target:from.target.clone().lerp(to.target,s),r:Math.exp(lerp(Math.log(from.r),Math.log(to.r),s)),theta:lerp(from.theta,to.theta,s),phi:lerp(from.phi,to.phi,s)});
      if(u===1){transition=null;lastInput=now;}
    }else{
      const allow=auto&&!interacting&&now-lastInput>3700;
      ramp=allow?Math.min(1,ramp+dt*.70):0;
      controls.autoRotate=allow;controls.autoRotateSpeed=.235*ramp;
      controls.update(dt);
    }
    lights(dusk);bay.update(time,dusk);hotel.update(time,dusk);roof.update(time,dusk);pool.update(time,dusk);
    if(Math.abs(time-lastShadow)>.20){renderer.shadowMap.needsUpdate=true;lastShadow=time;}
    pool.beforeRender(renderer,scene,camera);
    film.render(scene,camera,dusk,controls.getAzimuthalAngle(),controls.getDistance());
    const minutes=Math.round(18*60+57+dusk*25);
    document.querySelector('#clock').textContent=String(Math.floor(minutes/60)).padStart(2,'0')+':'+String(minutes%60).padStart(2,'0');
    if(!document.documentElement.dataset.ready){
      message.hidden=true;document.documentElement.dataset.ready='true';
    }
    requestAnimationFrame(tick);
  }
  renderer.domElement.addEventListener('webglcontextlost',()=>{message.hidden=false;message.textContent='Graphics context interrupted. Reload to reopen the diorama.';});
  // Read-only inspection of the running camera is also useful to accessibility tooling.
  Object.defineProperty(window,'dioramaState',{get:()=>({view:currentView(),time,angle:controls.getAzimuthalAngle(),elevation:Math.PI/2-controls.getPolarAngle(),distance:controls.getDistance(),autoOrbit:auto,orbitMoving:controls.autoRotate,transitioning:!!transition})});
  requestAnimationFrame(tick);
} catch(error) {
  message.hidden=false;message.textContent='The diorama needs WebGL 2. Enable browser graphics acceleration and reload.';
  console.error(error);
}
