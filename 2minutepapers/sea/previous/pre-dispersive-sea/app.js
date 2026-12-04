import * as THREE from 'three';
import {OrbitControls} from 'three/addons/controls/OrbitControls.js';
import {L,W,HMEAN,CAMERA,FORWARD,SUN,NOISE_GLSL,buildShore,buildBed} from './shore.js';
import {buildWater} from './water.js?v=r187-splash-6';

const host=document.getElementById('canvas-wrap'),errorBox=document.getElementById('error');
const reducedMotion=matchMedia('(prefers-reduced-motion: reduce)').matches;
const params=new URLSearchParams(location.search);
const fail=message=>{errorBox.hidden=false;errorBox.textContent=message;};
let renderer;
try{renderer=new THREE.WebGLRenderer({antialias:true,powerPreference:'high-performance'});}catch(error){fail('This scene requires WebGL. Enable hardware acceleration in your browser and reload.');throw error;}
const pixelRatio=params.has('benchmark')?1:Math.min(devicePixelRatio,1.5);renderer.setPixelRatio(pixelRatio);
renderer.outputColorSpace=THREE.SRGBColorSpace;renderer.toneMapping=THREE.NoToneMapping;
renderer.shadowMap.enabled=true;renderer.shadowMap.type=THREE.PCFShadowMap;renderer.autoClear=true;
host.appendChild(renderer.domElement);
renderer.domElement.setAttribute('aria-label','Sea around a ruined coastal terrace, broken limestone columns and a worn stone staircase. Drag to orbit.');

const scene=new THREE.Scene();
const camera=new THREE.PerspectiveCamera(CAMERA.fov,16/9,.5,400);
const controls=new OrbitControls(camera,renderer.domElement);
controls.enableDamping=true;controls.dampingFactor=.08;controls.enablePan=false;controls.minDistance=14;controls.maxDistance=110;controls.maxPolarAngle=Math.PI*.495;

function referenceCamera(){
 const [cx,cy,cz]=CAMERA.position;
 // Updating without damping discards any orbit inertia left from a drag.
 controls.enableDamping=false;controls.update();
 camera.position.set(cx,cy,cz);
 controls.target.set(cx+FORWARD[0]*46,cy+FORWARD[1]*46+.6,cz+FORWARD[2]*46);
 controls.update();controls.enableDamping=true;
}
function resize(){
 const w=host.clientWidth,h=host.clientHeight,aspect=w/h;
 if(!w||!h)return;
 renderer.setSize(w,h);camera.aspect=aspect;
 // Frame the taller redesigned ruins, including at narrow window shapes.
 const base=Math.tan((CAMERA.fov+4.3)*Math.PI/360);
 camera.fov=Math.atan(aspect<CAMERA.aspect?base*CAMERA.aspect/aspect:base)*360/Math.PI;
 camera.updateProjectionMatrix();
}

// Screen-space studio backdrop sampled from the reference frame.
const backdrop=new THREE.Mesh(new THREE.PlaneGeometry(2,2),new THREE.ShaderMaterial({depthTest:false,depthWrite:false,
 vertexShader:`varying vec2 vP;void main(){vP=position.xy*.5+.5;gl_Position=vec4(position.xy,1.,1.);}`,
 fragmentShader:NOISE_GLSL+`varying vec2 vP;void main(){
  float y=1.-vP.y;
  vec3 c=mix(S(.305,.293,.275),S(.51,.49,.465),smoothstep(0.,.34,y));
  c=mix(c,S(.635,.60,.56),smoothstep(.3,.7,y));
  c*=1.+(vP.x-.5)*.03;
  gl_FragColor=vec4(c,1.);
  #include <colorspace_fragment>
 }`}));
backdrop.frustumCulled=false;backdrop.renderOrder=-10;scene.add(backdrop);

const hemi=new THREE.HemisphereLight('#f4f3ee','#6f6b63',1.8);scene.add(hemi);
const sun=new THREE.DirectionalLight('#fff4e2',2.1);
sun.position.copy(SUN).multiplyScalar(46);sun.castShadow=true;sun.shadow.mapSize.set(4096,4096);
Object.assign(sun.shadow.camera,{left:-27,right:27,top:24,bottom:-24,near:4,far:96});
sun.shadow.bias=-.0004;sun.shadow.normalBias=.03;sun.shadow.radius=3.2;scene.add(sun);

const shared={uFoamTex:{value:null}};
const quality=innerWidth<720?{Ns:360,Nw:180,particles:128}:{Ns:512,Nw:256,particles:192};
const placed=buildShore(scene,shared);
const bed=buildBed(quality.Ns,quality.Nw,placed);

let water;
try{water=buildWater(renderer,scene,bed,shared,quality);}catch(error){fail('This browser cannot run the water simulation (floating-point render targets are unavailable).');throw error;}
water.setDebugMode(Math.max(0,['beauty','normals','depth','foam','collision','geometry-normals'].indexOf(params.get('view'))));
if(params.has('still'))water.reset({forcing:false});

// Floor catches the solid shadow plus light that passes through the water's cut face,
// so the pale patch on the floor rises and falls with the waves.
const floorMat=new THREE.ShadowMaterial({color:new THREE.Color('#3e454a'),opacity:.64});
floorMat.onBeforeCompile=shader=>{
 shader.uniforms.uState=shared.uState;shader.uniforms.uBedTex=shared.uBedTex;shader.uniforms.uSunDir={value:SUN};
 shader.vertexShader='varying vec3 vFloor;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nvFloor=(modelMatrix*vec4(position,1.)).xyz;');
 shader.fragmentShader='varying vec3 vFloor;uniform sampler2D uState,uBedTex;uniform vec3 uSunDir;\n'+shader.fragmentShader.replace('gl_FragColor = vec4( color, opacity * ( 1.0 - getShadowMask() ) );',`
  float solid=1.-getShadowMask();
  float slope=uSunDir.z/uSunDir.y;
  float crossing=(vFloor.z-${(W/2).toFixed(3)})/-slope;
  float s=(vFloor.x+${(L/2).toFixed(2)})/${L.toFixed(2)};
  float water=0.;
  if(s>0.&&s<1.&&crossing>0.){
   float surf=texture2D(uState,vec2(s,.002)).x+texture2D(uBedTex,vec2(s,.002)).x;
   float depth=surf-crossing;
   water=(1.-exp(-max(depth,0.)*1.5))*smoothstep(-.03,.07,depth);
  }
  gl_FragColor=vec4(color,opacity*max(solid,water));`);
};
const floor=new THREE.Mesh(new THREE.PlaneGeometry(600,600),floorMat);floor.rotation.x=-Math.PI/2;floor.position.y=-.01;floor.receiveShadow=true;scene.add(floor);

new ResizeObserver(resize).observe(host);resize();referenceCamera();

water.setPixel(renderer.domElement.height/720);
renderer.shadowMap.autoUpdate=false;renderer.shadowMap.needsUpdate=true;

let playing=!reducedMotion,last=0,frames=0,warmed=false;
const debug=params.has('debug');
let debugBox,frameTimes=[],lastStats=0;
if(debug){
 debugBox=document.createElement('pre');debugBox.id='diagnostics';debugBox.setAttribute('aria-label','Simulation diagnostics');
 Object.assign(debugBox.style,{position:'fixed',left:'12px',top:'12px',margin:0,padding:'12px',background:'#111d',color:'#eef',font:'11px/1.5 monospace',maxWidth:'90vw',pointerEvents:'none'});
 document.body.append(debugBox);
}
const initialTime=params.has('time')?Math.max(0,Number(params.get('time'))||0):7.5;
if(params.has('paused'))playing=false;
window.sea={water,camera,controls,referenceCamera};
addEventListener('keydown',e=>{
 if(e.code==='Space'){playing=!playing;last=0;if(playing)frameTimes=[];e.preventDefault();}
 if(e.code==='KeyR')referenceCamera();
 if(e.code==='KeyH'&&debug)debugBox.hidden=!debugBox.hidden;
 if(e.code==='KeyD'&&debug){debugBox.dataset.sample=JSON.stringify(water.getDiagnostics(true));}
});
document.addEventListener('visibilitychange',()=>{last=0;});
renderer.domElement.addEventListener('webglcontextlost',e=>{e.preventDefault();fail('The graphics connection was interrupted. Reload the page to restart the scene.');});

function frame(now){
 requestAnimationFrame(frame);
 if(!warmed){controls.update();water.render(camera);document.getElementById('loading').classList.add('done');return;}
 const dt=last?Math.max((now-last)/1000,0):0;last=now;
 if(document.hidden)return;
 if(playing&&dt>0){frameTimes.push(dt*1000);if(frameTimes.length>1800)frameTimes.shift();}
 if(playing)water.update(dt);
 water.setPixel(renderer.domElement.height/720);
 controls.update(dt);
 water.render(camera);
 if(debug&&now-lastStats>500){
  const sorted=[...frameTimes].sort((a,b)=>a-b);
  const diagnostics={threeRevision:THREE.REVISION,...water.getDiagnostics(),playing,width:renderer.domElement.width,height:renderer.domElement.height,
   frameP50Ms:sorted[Math.floor(sorted.length*.5)]??0,frameP95Ms:sorted[Math.floor(sorted.length*.95)]??0,
   frameSamples:frameTimes.length,measuredPlayingSeconds:frameTimes.reduce((a,b)=>a+b,0)/1000};
  debugBox.textContent=JSON.stringify(diagnostics,null,2);debugBox.dataset.frameIntervals=JSON.stringify(frameTimes);lastStats=now;
 }
 if(++frames===2)document.getElementById('loading').classList.add('done');
}
// Advance the sea to mid-wave in chunks so the page stays responsive while loading.
function warm(){warmed=water.prewarm(initialTime,120);if(!warmed)setTimeout(warm);}
warm();
requestAnimationFrame(frame);
