import * as THREE from 'three';
import {OrbitControls} from 'three/addons/controls/OrbitControls.js';
import {buildShore} from './shore.js';
import {buildWater} from './water.js';
const $=id=>document.getElementById(id),host=$('canvas-wrap');
const reducedMotion=matchMedia('(prefers-reduced-motion: reduce)').matches;
let renderer;
try{renderer=new THREE.WebGLRenderer({antialias:true,powerPreference:'high-performance'});}catch(error){$('error').hidden=false;$('error').textContent='This scene requires WebGL. Enable hardware acceleration in your browser and reload.';$('loading').hidden=true;throw error;}
const pixelRatio=Math.min(devicePixelRatio,1.6);renderer.setPixelRatio(pixelRatio);renderer.setSize(host.clientWidth,host.clientHeight);
renderer.shadowMap.enabled=true;renderer.shadowMap.type=THREE.PCFSoftShadowMap;renderer.outputColorSpace=THREE.SRGBColorSpace;
renderer.toneMapping=THREE.ACESFilmicToneMapping;renderer.toneMappingExposure=.95;
host.appendChild(renderer.domElement);renderer.domElement.setAttribute('aria-label','3D sloping beach with breaking waves, rock outcrops, curved stairs and five round concrete pillars. Drag to orbit.');
const scene=new THREE.Scene();scene.background=new THREE.Color('#a29d93');
const camera=new THREE.PerspectiveCamera(35,1,.1,1000);
const controls=new OrbitControls(camera,renderer.domElement);controls.enableDamping=true;controls.dampingFactor=.075;controls.enablePan=false;controls.minDistance=15;controls.maxDistance=120;controls.minPolarAngle=.12;controls.maxPolarAngle=Math.PI*.49;controls.autoRotateSpeed=.45;
function referenceCamera(){
 const aspect=host.clientWidth/host.clientHeight;
 const scale=aspect<.85?1.18/aspect:1;
 camera.position.set(25,15.5,11).multiplyScalar(scale);
 controls.target.set(0,.15,-.6);controls.update();
}
scene.add(new THREE.HemisphereLight('#d4d9df','#4b4c51',1.45));
const sun=new THREE.DirectionalLight('#fffaec',3.0);sun.position.set(-8,18,-6);sun.castShadow=true;sun.shadow.mapSize.set(2048,2048);sun.shadow.camera.left=-17;sun.shadow.camera.right=17;sun.shadow.camera.top=17;sun.shadow.camera.bottom=-17;sun.shadow.normalBias=.025;sun.shadow.bias=-.00015;sun.shadow.radius=2.5;scene.add(sun);
const fill=new THREE.DirectionalLight('#a8bed4',.55);fill.position.set(12,7,12);scene.add(fill);
const floor=new THREE.Mesh(new THREE.PlaneGeometry(2000,2000),new THREE.MeshStandardMaterial({color:'#777671',roughness:1}));floor.rotation.x=-Math.PI/2;floor.position.y=-3.14;floor.receiveShadow=true;scene.add(floor);
const obstacles=buildShore(scene);
// A static environment capture gives the water reflections of this actual coastline.
const envTarget=new THREE.WebGLCubeRenderTarget(256,{type:THREE.HalfFloatType,generateMipmaps:true,minFilter:THREE.LinearMipmapLinearFilter});
const envCam=new THREE.CubeCamera(.1,100,envTarget);envCam.position.set(0,.4,0);envCam.update(renderer,scene);
const water=buildWater(scene,obstacles,envTarget.texture,pixelRatio);
let playing=!reducedMotion,time=2.4,last=0,speed=1;
function updatePlay(){$('play').textContent=playing?'Ⅱ':'▶';$('play').setAttribute('aria-label',playing?'Pause waves':'Play waves');$('play').title=playing?'Pause waves':'Play waves';$('motion-label').textContent=playing?'Waves playing':'Waves paused';}
$('play').addEventListener('click',()=>{playing=!playing;updatePlay();});
$('swell').addEventListener('input',()=>{water.uniforms.uSwell.value=Number($('swell').value)/100;$('swell-value').textContent=water.uniforms.uSwell.value.toFixed(2)+'×';});
$('speed').addEventListener('input',()=>{speed=Number($('speed').value)/100;$('speed-value').textContent=speed.toFixed(2)+'×';});
$('foam').addEventListener('click',()=>{const on=!water.uniforms.uFoam.value;water.uniforms.uFoam.value=Number(on);$('foam').setAttribute('aria-pressed',String(on));});
$('orbit').addEventListener('click',()=>{controls.autoRotate=!controls.autoRotate;$('orbit').setAttribute('aria-pressed',String(controls.autoRotate));});
$('reset').addEventListener('click',()=>{
 time=2.4;speed=1;water.uniforms.uSwell.value=1;water.uniforms.uFoam.value=1;$('swell').value=100;$('speed').value=100;$('swell-value').textContent='1.0×';$('speed-value').textContent='1.0×';$('foam').setAttribute('aria-pressed','true');controls.autoRotate=false;$('orbit').setAttribute('aria-pressed','false');playing=!reducedMotion;updatePlay();referenceCamera();
});
$('about-open').addEventListener('click',()=>$('about').showModal());$('about-close').addEventListener('click',()=>$('about').close());
$('about').addEventListener('click',e=>{if(e.target===$('about')){const r=$('about').getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)$('about').close();}});
function resize(){const w=host.clientWidth,h=host.clientHeight;renderer.setSize(w,h);camera.aspect=w/h;camera.updateProjectionMatrix();}
new ResizeObserver(resize).observe(host);resize();referenceCamera();updatePlay();
document.addEventListener('visibilitychange',()=>{last=0;});
renderer.domElement.addEventListener('webglcontextlost',e=>{e.preventDefault();$('error').hidden=false;$('error').textContent='The graphics connection was interrupted. Reload the page to restart the scene.';});
let frames=0;
function frame(now){requestAnimationFrame(frame);const dt=last?Math.min((now-last)/1000,.05):0;last=now;if(document.hidden)return;if(playing)time+=dt*speed;water.uniforms.uTime.value=time;controls.update(dt);renderer.render(scene,camera);if(++frames===2)$('loading').classList.add('done');}
requestAnimationFrame(frame);
