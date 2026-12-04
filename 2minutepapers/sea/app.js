import * as THREE from 'three';
import {OrbitControls} from 'three/addons/controls/OrbitControls.js';
import {L,W,VIEWS,SEA_EDGE,BLOCK_BASE,FRAME_ASPECT,viewForward,SUN,buildShore,buildBed} from './shore.js?v=sea-9';
import {FACADE} from './house.js?v=sea-9';
import {buildWater} from './water.js?v=sea-9';
import {createAmbience} from './ambience.js?v=sea-10';

const ambience=createAmbience({button:document.getElementById('sound-toggle'),volume:document.getElementById('sound-volume'),status:document.getElementById('sound-status')});

const host=document.getElementById('canvas-wrap'),errorBox=document.getElementById('error');
const reducedMotion=matchMedia('(prefers-reduced-motion: reduce)').matches;
const params=new URLSearchParams(location.search);
const fail=message=>{errorBox.hidden=false;errorBox.textContent=message;};
let renderer;
try{renderer=new THREE.WebGLRenderer({antialias:true,powerPreference:'high-performance'});}catch(error){fail('This scene requires WebGL. Enable hardware acceleration in your browser and reload.');throw error;}
// Past about 2.6 megapixels more pixels stop showing and only slow the sea down.
const pixelRatio=()=>params.has('benchmark')?1:Math.max(.85,Math.min(devicePixelRatio,1.5,Math.sqrt(2.6e6/(innerWidth*innerHeight))));
renderer.setPixelRatio(pixelRatio());
renderer.outputColorSpace=THREE.SRGBColorSpace;renderer.toneMapping=THREE.NoToneMapping;
renderer.shadowMap.enabled=true;renderer.shadowMap.type=THREE.PCFShadowMap;renderer.autoClear=true;
host.appendChild(renderer.domElement);

const scene=new THREE.Scene();
const camera=new THREE.PerspectiveCamera(38,16/9,.5,400);
const controls=new OrbitControls(camera,renderer.domElement);
controls.enableDamping=true;controls.dampingFactor=.08;controls.enablePan=false;controls.minDistance=8;controls.maxDistance=110;controls.maxPolarAngle=Math.PI*.495;

let view=VIEWS.house,orbited=false;
function referenceCamera(){
 const [cx,cy,cz]=view.position,forward=viewForward(view);
 // Updating without damping discards any orbit inertia left from a drag.
 controls.enableDamping=false;controls.update();
 camera.position.set(cx,cy,cz);
 controls.target.set(cx+forward[0]*24,cy+forward[1]*24,cz+forward[2]*24);
 controls.update();controls.enableDamping=true;orbited=false;
 resize();
}
controls.addEventListener('start',()=>{orbited=true;});
function resize(){
 const w=host.clientWidth,h=host.clientHeight,aspect=w/h;
 if(!w||!h)return;
 renderer.setPixelRatio(pixelRatio());renderer.setSize(w,h);camera.aspect=aspect;
 // Frame the tallest landscape, including at narrow window shapes.
 const base=Math.tan(view.fov*Math.PI/360);
 camera.fov=Math.atan(aspect<FRAME_ASPECT?base*FRAME_ASPECT/aspect:base)*360/Math.PI;
 camera.updateProjectionMatrix();
}

// White studio backdrop. Zero alpha identifies the backdrop for the final
// display pass, keeping it pure white instead of compressing it through film().
const backdrop=new THREE.Mesh(new THREE.PlaneGeometry(2,2),new THREE.ShaderMaterial({depthTest:false,depthWrite:false,
 vertexShader:`varying vec2 vP;void main(){vP=position.xy*.5+.5;gl_Position=vec4(position.xy,1.,1.);}`,
 fragmentShader:`void main(){
  gl_FragColor=vec4(1.,1.,1.,0.);
 }`}));
backdrop.frustumCulled=false;backdrop.renderOrder=-10;scene.add(backdrop);

// Image-based light from a studio dome: a cool sky, a pale horizon, and the bright
// patch around the sun that gives wet rock and glass something to reflect.
{
 const dome=new THREE.Mesh(new THREE.SphereGeometry(50,32,16),new THREE.ShaderMaterial({side:THREE.BackSide,uniforms:{uSun:{value:SUN}},
  vertexShader:`varying vec3 vD;void main(){vD=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
  fragmentShader:`uniform vec3 uSun;varying vec3 vD;void main(){
   float e=clamp(vD.y,-.2,1.);vec3 c=mix(vec3(.72,.76,.82),vec3(.46,.56,.72),smoothstep(0.,.75,e));
   c=mix(vec3(.3,.29,.28),c,smoothstep(-.12,.04,vD.y));
   c+=vec3(9.,8.2,7.)*pow(max(dot(vD,uSun),0.),60.)+vec3(.9,.85,.75)*pow(max(dot(vD,uSun),0.),6.);
   gl_FragColor=vec4(c,1.);}`}));
 const envScene=new THREE.Scene();envScene.add(dome);
 const pmrem=new THREE.PMREMGenerator(renderer);
 scene.environment=pmrem.fromScene(envScene,.015).texture;scene.environmentIntensity=.6;
 pmrem.dispose();
}
const sun=new THREE.DirectionalLight('#fff1dc',3.4);
sun.position.copy(SUN).multiplyScalar(46);sun.castShadow=true;sun.shadow.mapSize.set(4096,4096);
Object.assign(sun.shadow.camera,{left:-27,right:27,top:24,bottom:-24,near:4,far:96});
// A large soft source on the sea side keeps the shaded faces of the house reading white.
const fill=new THREE.DirectionalLight('#d8e0f2',.36);fill.position.set(-.9,.42,.45);scene.add(fill);
sun.shadow.bias=-.0004;sun.shadow.normalBias=.03;sun.shadow.radius=3.2;scene.add(sun);

// Two landscapes share one sea: only the land changes when you flip between them.
const shared={uFoamTex:{value:null},uSeaEdge:{value:SEA_EDGE.house},uFacadeOn:{value:0},uFacade:{value:new THREE.Vector4(FACADE.x,FACADE.z,FACADE.ca,FACADE.sa)},uFacadeLevels:{value:new THREE.Vector4(...FACADE.levels)}};
const quality=innerWidth<720?{Ns:360,Nw:180,particles:256,foamParticles:400,foamWidth:1024}:{Ns:512,Nw:256,particles:384,foamParticles:1024,foamWidth:2048};
const landscapes=['ruins','house'],lands={};
for(const kind of landscapes){
 const group=new THREE.Group();scene.add(group);
 const placed=buildShore(group,shared,kind);
 lands[kind]={group,bed:buildBed(quality.Ns,quality.Nw,placed)};
}

let water;
shared.houseFire.shoreIndex=landscapes.indexOf('house');
try{water=buildWater(renderer,scene,landscapes.map(k=>lands[k].bed),shared,quality);}catch(error){fail('This browser cannot run the water simulation (floating-point render targets are unavailable).');throw error;}
water.setDebugMode(Math.max(0,['beauty','normals','depth','foam','collision','geometry-normals'].indexOf(params.get('view'))));
if(params.has('still'))water.reset({forcing:false});

// Floor catches the solid shadow plus light that passes through the water's cut face,
// so the pale patch on the floor rises and falls with the waves.
const floorMat=new THREE.ShadowMaterial({color:new THREE.Color('#333844'),opacity:.78});
floorMat.onBeforeCompile=shader=>{
 shader.uniforms.uState=shared.uState;shader.uniforms.uBedTex=shared.uBedTex;shader.uniforms.uSunDir={value:SUN};shader.uniforms.uSeaEdge=shared.uSeaEdge;
 shader.vertexShader='varying vec3 vFloor;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nvFloor=(modelMatrix*vec4(position,1.)).xyz;');
 shader.fragmentShader='varying vec3 vFloor;uniform sampler2D uState,uBedTex;uniform vec3 uSunDir;uniform float uSeaEdge;\n'+shader.fragmentShader.replace('gl_FragColor = vec4( color, opacity * ( 1.0 - getShadowMask() ) );',`
  float solid=1.-getShadowMask();
  float crossing=vFloor.y+(${(W/2).toFixed(3)}-vFloor.z)/(uSunDir.z/uSunDir.y);
  float s=(vFloor.x+uSunDir.x/uSunDir.y*(crossing-vFloor.y)+${(L/2).toFixed(2)})/${L.toFixed(2)};
  float water=0.;
  if(s>(uSeaEdge+${(L/2).toFixed(2)})/${L.toFixed(2)}&&s<1.&&crossing>vFloor.y){
   float surf=texture2D(uState,vec2(s,.002)).x+texture2D(uBedTex,vec2(s,.002)).x;
   float depth=surf-crossing;
   water=(1.-exp(-max(depth,0.)*5.))*smoothstep(-.03,.07,depth);
  }
  gl_FragColor=vec4(color,opacity*max(solid,water));`);
};
const floor=new THREE.Mesh(new THREE.PlaneGeometry(600,600),floorMat);floor.rotation.x=-Math.PI/2;floor.position.y=-.01;floor.receiveShadow=true;scene.add(floor);

new ResizeObserver(resize).observe(host);referenceCamera();

// The flip: the sun's shadows are drawn once per landscape, the water never stops.
const picker=document.getElementById('landscape');
function showLandscape(kind,keepUrl=false){
 ambience.setLandscape(kind);
 for(const k of landscapes)lands[k].group.visible=k===kind;
 water.setShore(landscapes.indexOf(kind));
 shared.uFacadeOn.value=kind==='house'?1:0;shared.uSeaEdge.value=SEA_EDGE[kind];floor.position.y=BLOCK_BASE[kind]-.01;
 // Your own orbit is kept across the flip. Otherwise each landscape takes its own framing.
 view=VIEWS[kind];if(!orbited)referenceCamera();
 renderer.shadowMap.needsUpdate=true;
 for(const button of picker.querySelectorAll('button'))button.setAttribute('aria-pressed',button.dataset.landscape===kind);
 renderer.domElement.setAttribute('aria-label',kind==='house'?'A flooding modern white house above the surf, seen as a cutaway block of sea, rock and sand. Drag to orbit.':'Sea around a ruined coastal terrace, broken limestone columns and a worn stone staircase. Drag to orbit.');
 if(!keepUrl){const next=new URL(location.href);next.searchParams.set('scene',kind);history.replaceState(null,'',next);}
 if(window.sea)window.sea.landscape=kind;
}
picker.addEventListener('click',e=>{const kind=e.target.closest('button')?.dataset.landscape;if(kind)showLandscape(kind);});

water.setPixel(renderer.domElement.height/720);
renderer.shadowMap.autoUpdate=false;

let playing=!reducedMotion,last=0,frames=0,warmed=false;
const debug=params.has('debug');
let debugBox,frameTimes=[],lastStats=0;
if(debug){
 debugBox=document.createElement('pre');debugBox.id='diagnostics';debugBox.setAttribute('aria-label','Simulation diagnostics');
 Object.assign(debugBox.style,{position:'fixed',left:'12px',top:'64px',margin:0,padding:'12px',background:'#111d',color:'#eef',font:'11px/1.5 monospace',maxWidth:'90vw',pointerEvents:'none'});
 document.body.append(debugBox);
}
const initialTime=params.has('time')?Math.max(0,Number(params.get('time'))||0):16;
if(params.has('paused'))playing=false;
window.sea={water,scene,camera,controls,shared,renderer,THREE,ambience,referenceCamera,showLandscape,landscape:landscapes.includes(params.get('scene'))?params.get('scene'):'house'};
ambience.setPlaying(playing);
showLandscape(window.sea.landscape,true);
addEventListener('keydown',e=>{
 if(e.target.closest?.('input,textarea,select,[contenteditable="true"]'))return;
 if(e.code==='Space'&&!e.target.closest?.('button')){playing=!playing;ambience.setPlaying(playing);last=0;if(playing)frameTimes=[];e.preventDefault();}
 if(e.code==='KeyR')referenceCamera();
 if(e.code==='KeyT')showLandscape(window.sea.landscape==='house'?'ruins':'house');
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
 const distance=camera.position.distanceTo(controls.target),right=camera.matrixWorld.elements;
 ambience.update(((12-camera.position.x)*right[0]-camera.position.z*right[2])/Math.max(distance,1)*.25,distance);
 water.render(camera);
 if(debug&&now-lastStats>500){
  const sorted=[...frameTimes].sort((a,b)=>a-b);
  const diagnostics={threeRevision:THREE.REVISION,landscape:window.sea.landscape,...water.getDiagnostics(),playing,width:renderer.domElement.width,height:renderer.domElement.height,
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
