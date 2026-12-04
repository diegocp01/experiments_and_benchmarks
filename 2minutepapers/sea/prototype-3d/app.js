import {capture} from './evidence.js';
import * as THREE from 'three/webgpu';
import {color,positionWorld,mx_noise_float,vec3,float,mix} from 'three/tsl';
import {OrbitControls} from 'three/addons/controls/OrbitControls.js';
import {buildShore,buildBed,L,W,ground} from '../shore.js';
import {createFluid,DT,SPACING} from './fluid.js?v=14';
import {createSurface} from './surface.js?v=10';
const status=document.querySelector('#status'),report=document.querySelector('#report');
let gpuAdapter,gpuDevice,renderer,fluid,surface,scene,camera,controls,playing=!matchMedia('(prefers-reduced-motion: reduce)').matches,busy=false,ticks=0,backlog=0,last=0,frameTimes=[],cancelTest=false,failed=false;
const yieldTask=()=>new Promise(resolve=>{const c=new MessageChannel();c.port1.onmessage=()=>{c.port1.close();c.port2.close();resolve();};c.port2.postMessage(null);});
const query=new URLSearchParams(location.search);if(query.has('paused'))playing=false;
document.querySelectorAll('button,select').forEach(b=>b.disabled=true);
function fail(e){failed=true;document.querySelectorAll('button,select').forEach(b=>b.disabled=true);playing=false;renderer?.setAnimationLoop(null);status.textContent='3D fluid unavailable';report.hidden=false;report.textContent=String(e.stack||e);console.error(e);}
function renderPixelRatio(){return Math.min(devicePixelRatio,1.25,Math.sqrt(1200000/(innerWidth*innerHeight)));}
async function init(){
 status.textContent='Requesting WebGPU device…';
 if(!navigator.gpu)throw new Error('WebGPU is required for the 3D liquid. The previous scene remains available using the Previous version link.');
 gpuAdapter=await navigator.gpu.requestAdapter({powerPreference:'high-performance'});if(!gpuAdapter)throw new Error('No WebGPU adapter available');gpuDevice=await gpuAdapter.requestDevice({requiredFeatures:[...gpuAdapter.features]});
 renderer=new THREE.WebGPURenderer({antialias:true,forceWebGL:false,device:gpuDevice});renderer.setPixelRatio(renderPixelRatio());renderer.setSize(innerWidth,innerHeight);renderer.toneMapping=THREE.ACESFilmicToneMapping;document.querySelector('main').append(renderer.domElement);
 renderer.onDeviceLost=info=>fail(new Error(info.message));renderer.onError=info=>fail(new Error(info.message));await renderer.init();status.textContent='Building the shoreline…';if(!renderer.backend.isWebGPUBackend)throw new Error('A WebGPU adapter could not be created.');
 scene=new THREE.Scene();scene.background=new THREE.Color('#8f8a80');
 camera=new THREE.PerspectiveCamera(32,innerWidth/innerHeight,.1,200);camera.fov=2*Math.atan(Math.tan(16*Math.PI/180)*Math.max(1,(16/9)/(innerWidth/innerHeight)))*180/Math.PI;camera.updateProjectionMatrix();camera.position.set(-22,21,32);controls=new OrbitControls(camera,renderer.domElement);controls.target.set(0,3,0);controls.enableDamping=true;controls.maxPolarAngle=Math.PI*.49;
 scene.add(new THREE.HemisphereLight('#f9f3df','#475a65',2));const sun=new THREE.DirectionalLight('#fff3d7',3);sun.position.set(-12,24,18);renderer.shadowMap.enabled=true;sun.castShadow=true;sun.shadow.mapSize.set(2048,2048);Object.assign(sun.shadow.camera,{left:-20,right:20,top:18,bottom:-18,near:1,far:70});sun.shadow.bias=-.001;scene.add(sun);
 const placed=buildShore(scene,{uFoamTex:{value:null}});
 scene.traverse(o=>{if(!o.isMesh)return;const m=o.material;if(m.colorWrite===false){o.visible=false;return;}const base=m.color??new THREE.Color('#a7957e');const material=new THREE.MeshStandardNodeMaterial({roughness:.88,side:m.side});const grain=mx_noise_float(positionWorld.mul(9)).mul(.07).add(mx_noise_float(positionWorld.mul(2)).mul(.12)).add(.88);material.colorNode=color(base).mul(grain);o.material=material;});
 const floor=new THREE.Mesh(new THREE.PlaneGeometry(300,300),new THREE.MeshStandardNodeMaterial({color:'#8f8a80',roughness:1}));floor.rotation.x=-Math.PI/2;floor.position.y=-.03;floor.receiveShadow=true;scene.add(floor);
 status.textContent='Building fluid collisions…';const envelope=buildBed(64,32,placed),bed=new Float32Array(64*32*4);
 const height=(i,j)=>envelope[4*(Math.max(0,Math.min(31,31-j))*64+Math.max(0,Math.min(63,i)))];
 for(let i=0;i<64;i++)for(let j=0;j<32;j++){const k=4*(i*32+j);bed[k]=(height(i,j)+.08)/12;bed[k+1]=-(height(i+1,j)-height(i-1,j))/(2*24/64);bed[k+2]=-(height(i,j+1)-height(i,j-1))/(2*W/32);}
 const initial=[];
 for(let x=-11.25;x<10;x+=SPACING)for(let z=-5.35;z<5.35;z+=SPACING){const bx=Math.max(0,Math.min(63,Math.floor((x+12)/24*64))),bz=Math.max(0,Math.min(31,Math.floor((z+W/2)/W*32)));const bottom=bed[4*(bx*32+bz)]*12+.12;const eta=3.35+1.1*Math.exp(-((x+8)**2)/2.1);for(let y=bottom;y<eta;y+=SPACING){const a=new Array(20).fill(0);a[0]=(x+12)/24;a[1]=y/12;a[2]=(z+W/2)/W;a[4]=2.1*Math.exp(-((x+8)**2)/2.1)/(24/64);initial.push(a);}}
 if(initial.length>64000)throw new Error('Particle capacity exceeded');
 fluid=createFluid(renderer,scene,bed,initial);surface=createSurface(renderer,scene,fluid);fluid.particles.visible=true;
 status.textContent='Compiling fluid solver…';await fluid.compile();status.textContent='Compiling density field…';await renderer.compileComputeAsync(surface.copy);status.textContent='Compiling water surface…';await renderer.compileAsync(scene,camera);
 fluid.step();surface.update();renderer.render(scene,camera);status.textContent=`3D liquid · ${initial.length.toLocaleString()} particles · Three.js r${THREE.REVISION}`;
 document.querySelector('#pause').textContent=playing?'Pause':'Play';document.body.dataset.ready='true';document.querySelectorAll('button,select').forEach(b=>b.disabled=false);
 renderer.setAnimationLoop(frame);
}
function frame(now){if(busy)return;const dt=last?(now-last)/1000:0;last=now;if(!document.hidden&&playing){backlog+=dt;const n=Math.min(24,Math.floor(backlog/DT));if(n){fluid.step(n);backlog-=n*DT;}frameTimes.push(dt*1000);if(frameTimes.length>1800)frameTimes.shift();}controls.update();surface.update();renderer.render(scene,camera);if(fluid)document.querySelector('#clock').textContent=`${(fluid.ticks*DT).toFixed(1)} s${backlog>.1?' · catching up':''}`;}
document.querySelector('#pause').onclick=()=>{playing=!playing;last=0;report.hidden=true;document.querySelector('#pause').textContent=playing?'Pause':'Play';};
document.querySelector('#reset').onclick=()=>{fluid.reset();backlog=0;last=0;};
document.querySelector('#wave').onclick=()=>fluid.pulse();
document.querySelector('#view').onchange=e=>{const particles=e.target.value==='particles';fluid.particleMode.value=Number(particles);surface.mesh.visible=!particles;};
document.querySelector('#sample').onclick=async()=>{if(!report.hidden){report.hidden=true;return;}busy=true;try{const provenance=await capture();const r=await fluid.sample();r.capture=provenance;r.adapter={vendor:gpuAdapter.info?.vendor,architecture:gpuAdapter.info?.architecture,description:gpuAdapter.info?.description};r.backlogSeconds=backlog;r.frameSamples=frameTimes.length;const f=[...frameTimes].sort((a,b)=>a-b);r.frameP95Ms=f[Math.floor(f.length*.95)]??0;r.frameIntervalsMs=frameTimes;report.hidden=false;report.textContent=JSON.stringify(r,null,2);}catch(e){fail(e);}finally{busy=false;last=0;}};
document.querySelector('#test').onclick=async()=>{if(busy){cancelTest=true;return;}cancelTest=false;busy=true;document.querySelectorAll('button,select').forEach(b=>b.disabled=true);document.querySelector('#test').disabled=false;document.querySelector('#test').textContent='Stop check';playing=false;document.querySelector('#pause').textContent='Play';report.hidden=false;const seconds=Math.max(1,Math.min(30,Number(query.get('seconds')||10)));report.textContent=`Running ${seconds} seconds…`;try{const provenance=await capture();fluid.reset();for(let k=0;k<Math.ceil(seconds/DT/12);k++){if(cancelTest)break;fluid.step(12);report.textContent=`Running ${(fluid.ticks*DT).toFixed(2)} / ${seconds} seconds…`;await gpuDevice.queue.onSubmittedWorkDone();await yieldTask();}const r=await fluid.sample();r.capture=provenance;r.adapter={vendor:gpuAdapter.info?.vendor,architecture:gpuAdapter.info?.architecture,description:gpuAdapter.info?.description};r.cancelled=cancelTest;r.reviewDensityTargetPass=r.particleDensityRms<=.01;r.pass=r.nonfinite===0&&r.maxPenetration<.1&&r.ticks===Math.ceil(seconds/DT/12)*12&&r.negativeCells===0&&Math.abs(r.relativeGridMassError)<.001;r.scope='Count, finite-state, collision and transfer-mass checks; not full density or curling validation';report.textContent=JSON.stringify(r,null,2);}catch(e){fail(e);}finally{busy=false;last=0;backlog=0;document.querySelector('#test').textContent='Check physics';document.querySelectorAll('button,select').forEach(b=>b.disabled=failed);}};
addEventListener('resize',()=>{if(!renderer)return;camera.aspect=innerWidth/innerHeight;camera.fov=2*Math.atan(Math.tan(16*Math.PI/180)*Math.max(1,(16/9)/camera.aspect))*180/Math.PI;camera.updateProjectionMatrix();renderer.setPixelRatio(renderPixelRatio());renderer.setSize(innerWidth,innerHeight);});
addEventListener('visibilitychange',()=>{last=0;});
addEventListener('keydown',e=>{if(e.code==='KeyR'){camera.position.set(-22,21,32);controls.target.set(0,3,0);controls.update();}if(e.code==='Space'){e.preventDefault();document.querySelector('#pause').click();}});
addEventListener('pagehide',()=>{renderer?.setAnimationLoop(null);renderer?.dispose();gpuDevice?.destroy();});
init().catch(fail);
