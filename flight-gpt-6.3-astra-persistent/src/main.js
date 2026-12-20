import {selectFormats} from './render/textures.js';
import {glazing} from './render/glazing.js';
import {observer} from './render/observer.js';
import {cabinOffset} from './stations.js';
import {nearClip,farClip} from './render/depth.js';
import {optics} from './render/lens.js';
import * as T from 'three';
import {Flight,STEP} from './flight.js';
import {createCabin} from './cabin.js';
import {createAircraft} from './aircraft.js';
import {weather} from './weather.js';
import {world} from './world.js';
import {cockpit,pilot} from './cockpit.js';
import {controls,ui} from './controls.js';
import {incident} from './incident.js';
import {sound} from './audio.js';
import {rad,sat,mix,smooth,sunDir} from './util.js';

// Absolute timings are in milliseconds from navigation, including imports.
const boot={};
function milestone(name,value){boot[name]=Math.round(performance.now());return value}
const params=milestone('modules',new URLSearchParams(location.search));
const canvas=document.querySelector('#film'),veil=document.querySelector('#veil');
const options={antialias:true,powerPreference:'high-performance',preserveDrawingBuffer:params.has('debug')};
const context=canvas.getContext('webgl2',options);
if(!context || !(context.getExtension('EXT_color_buffer_float')||context.getExtension('EXT_color_buffer_half_float'))){
  window.flightError('This flight needs WebGL 2 with floating-point color buffers. Try opening it in Chrome with hardware acceleration enabled.');
  throw new Error('Cannot draw HDR flight');
}
let lost=false;
canvas.addEventListener('webglcontextlost',event=>{
  event.preventDefault();
  lost=true;
  window.flight?.music?.ctx.suspend().catch(()=>{});
  window.flightError('The browser released the graphics device. Reload to restart the flight.');
});
const reverse=!params.has('logdepth')&&!!context?.getExtension('EXT_clip_control');
const renderer=new T.WebGLRenderer({canvas,context,...options,logarithmicDepthBuffer:!reverse,reversedDepthBuffer:reverse});
selectFormats(renderer,params);
renderer.toneMapping=T.ACESFilmicToneMapping;
renderer.toneMappingExposure=1.07;
renderer.shadowMap.enabled=true;
renderer.shadowMap.type=T.PCFSoftShadowMap;
const camera=new T.PerspectiveCamera(55,1,nearClip,farClip),scene=new T.Scene(),plane=new T.Group();
scene.fog=new T.FogExp2(0xf5c7a0,.000088);scene.add(plane);
const hemi=new T.HemisphereLight(0xcaddff,0xa69498,.765);
const sun=new T.DirectionalLight(0xffbe83,4.19);
sun.castShadow=true;
sun.shadow.mapSize.set(2048,2048);
Object.assign(sun.shadow.camera,{left:-26,right:26,top:26,bottom:-26,near:.1,far:125});
sun.shadow.normalBias=.009;sun.shadow.bias=-.000092;
scene.add(sun,sun.target,hemi);
const lens=milestone('renderer',optics(renderer));
const sky=weather(scene,renderer),bay=milestone('world',world(scene,sky));
const aircraft=milestone('aircraft',createAircraft());
const cabin=milestone('cabin',createCabin());
const deck=milestone('deck',cockpit(plane));
const fx=milestone('incident',incident(plane,scene,sky,aircraft,bay));
plane.add(aircraft.root,cabin.root);
cabin.root.position.z=cabinOffset;
const panes=glazing(renderer,scene,cabin,deck);
const headShadow=observer(plane);
const flight=new Flight(),music=sound(),drawUI=ui();
let view='passenger',fixture='window',accum=0,frozen=params.has('freeze'),dtLast=0,prev=0;
let ready=false,started=false;
function resize(){
  const w=innerWidth,h=innerHeight;
  const pixels=reverse?2600000:1536000;
  renderer.setPixelRatio(+params.get('dpr')||Math.min(devicePixelRatio,Math.sqrt(pixels/(w*h))));renderer.setSize(w,h,false);
  camera.aspect=w/h;camera.updateProjectionMatrix();
}
resize();addEventListener('resize',resize);
const c=controls(canvas,code=>{
  const s=flight.s;
  if(!ready)return;
  if(code==='KeyM')c.muted=!c.muted;
  if(code==='KeyH'){
    if(c.paused)c.inspect=!c.inspect;else c.hidden=!c.hidden;
    c.clear();
  }
  if(code==='KeyP'){c.paused=!c.paused;c.inspect=false}
  if(s.phase==='success'&&code==='Replay')return reset('window');
  if(s.t>=18&&code==='KeyR')return reset('approach');
  if(s.t<22.9999||c.paused||s.endTime!=null)return;
  if(code==='KeyC'){c.chase=!c.chase;c.setLook(0,0,1)}
  if(code==='KeyG')flight.toggleGear();
  if(code==='KeyF')flight.toggleFlaps();
});
function reset(name){
  fixture=name;flight.reset(name);c.reset();c.paused=false;c.inspect=false;accum=0;
  c.chase=['stop','touchdown','crash'].includes(name);
  if(name==='cabin')c.setLook(-207,-3,1);
  prev=0;
}
const rig={seat:new T.Vector3(),pilot:new T.Vector3(.074,.041,.04),yaw:-4.54,pitch:-3.16};
const pos=new T.Vector3(),aim=new T.Vector3(),r=new T.Quaternion(),euler=new T.Euler();
function cameraAt(s){
  const t=s.t,shock=Math.max(0,t-18);
  // Once the passenger turns to the failed engine keep the shortest turn
  // fixed, even if a drag would otherwise cross the ±π wrapping point.
  c.directed=t>=18.56&&t<23&&!c.inspect;
  const reveal=smooth(21.61,22.99,t);
  view=(s.endTime!=null)?'cinematic':t<21.68?'passenger':c.chase?'chase':'cockpit';
  let zoom=c.zoom,fov=53;
  if(view==='passenger'||view==='cockpit'){
    const windowSeat=view==='passenger',flow=windowSeat&&!c.inspect?1-smooth(18.56,19.57,t):1;
    let yaw=Math.atan2(Math.sin(c.yaw),Math.cos(c.yaw))*flow+(windowSeat?(119.06+Math.sin(t*.58)*.52)*rad:0);
    let tilt=c.pitch*flow+(windowSeat?-12.73:-14.56)*rad;
    let aft=smooth(.53,.97,-Math.cos(yaw)),inside=smooth(-.4,.8,-Math.sin(yaw));
    if(windowSeat){
      pos.set(-1.732+inside*.127+aft*.185,.742+aft*.151+inside*.102,-6.538-.064*inside);
      // Lean a little towards the window. As the head turns, move about
      // the neck instead of rotating on the optical centre of the eye.
      const lean=(1-inside)*(1-aft);
      const windowAim=lean*smooth(-.68,-.86,Math.sin(-yaw));
      yaw+=.041*windowAim;
      tilt+=.016*windowAim;
      pos.x-=.014*lean+.012*windowAim;
      pos.y+=(.071+.0046*Math.sin(t*.906))*lean;
      pos.z+=(.011+.0017*Math.sin(t*1.12))*lean;
      pos.z+=.012*Math.sin(1.01*t-.42)*inside;
      pos.y+=.006*Math.sin(1.01*t+.23)*inside;
      pos.add(rig.seat);pos.z+=cabin.root.position.z;
      zoom=mix(1,c.zoom,flow);
    }else {
      // During final approach the captain leans towards the windscreen.
      // Keep the controls close until the runway starts to fill the frame.
      const close=smooth(196.,51.,s.y)*(1.-.62*smooth(.2,4.,t-(s.touchTime??t)));
      const watch=1.-smooth(.247,.98,Math.hypot(yaw,c.pitch,.48*(zoom-1)));
      const ease=(1.-close)*watch;
      pos.copy(pilot).add(rig.pilot);
      pos.x-=.011*ease;
      pos.y-=.002*ease;
      pos.z+=.056*ease;
      yaw+=(rig.yaw+1.32*ease)*rad;
      tilt+=(rig.pitch-2.54*ease)*rad;
      zoom*=1-.092*ease;
      pos.z-=.095*smooth(.76,1.52,-tilt);
      // A seated pilot leans inward and rises when checking the rear door.
      const turn=smooth(.25,.89,-Math.cos(yaw));
      pos.x+=turn*.387;pos.y+=.027+turn*.121;
      pos.z-=turn*.08;
      const forward=smooth(0.,3.6,s.az||0);
      pos.z-=.021*forward;tilt+=.009*forward;
    }
    const shake=(s.vibration||0)*.022;
    pos.x+=Math.sin(t*2.4)*.002+Math.cos(t*62)*shake*.34;
    pos.y+=Math.sin(t*2.05)*.003+Math.sin(t*73)*shake*.49;
    if(windowSeat&&shock>0){
      tilt-=smooth(18,18.19,t)*.129*(1-smooth(19.85,21.48,t));
      yaw+=.089*smooth(18,18.32,t)*(1-smooth(20,21,t));
      if(t>20.85){
        const pan=smooth(20.85,21.86,t);
        yaw-=pan*1.87;tilt-=pan*.13;pos.x+=.136*pan;pos.z-=.14*pan;zoom+=pan*.34;
      }
    }
    if(!windowSeat&&t<23){
      const scan=1.-smooth(21.78,22.9,t);
      yaw+=.523*(1.-reveal);
      tilt-=.317*scan;
      zoom+=.124*(1.-reveal);
      pos.z+=.012*scan;
    }
    pos.applyQuaternion(plane.quaternion).add(plane.position);camera.position.copy(pos);
    r.setFromEuler(euler.set(tilt+Math.sin(t*1.37)*.003+Math.sin(t*73)*shake,yaw+Math.cos(t*.81)*.004+Math.sin(t*58)*shake,Math.sin(t*2)*.002+Math.cos(t*41)*shake,'YXZ'));
    camera.quaternion.copy(plane.quaternion).multiply(r);
    fov=windowSeat?51.46+15.54*inside:60.5;
  }else{
    const cine=view==='cinematic',age=t-(s.endTime||t);
    const crash=s.phase==='crash',dolly=smooth(0,16,age);
    // Drop alongside the mains only once established low over the threshold.
    // Use barometric height here to keep the camera smooth over the seawall.
    const low=cine?0:smooth(31,5,s.y);
    const shoal=crash&&s.impact?.shoreTime!=null;
    const failureAngle=shoal?-1.18-.21*dolly:-1.91-.42*(1-Math.exp(-age*.32));
    const angle=c.yaw+(cine?(crash?failureAngle:-2.428+.45*dolly+.05*Math.sin(age*.078)):-.459*low);
    const el=Math.min(1.43,(cine?(crash?(shoal?.287:.129):.095-.079*dolly):.19-.13*low)-c.pitch);
    const dist=cine?(crash?61:65-4*dolly):45+low*2.7;
    pos.set(Math.sin(angle)*Math.cos(el)*dist,Math.sin(el)*dist,Math.cos(angle)*Math.cos(el)*dist);
    pos.applyAxisAngle(T.Object3D.DEFAULT_UP,-s.heading).add(plane.position);pos.y=Math.max(bay.heightAt(pos.x,pos.z)+1.38,pos.y);
    const contactAge=t-(s.touchTime??-10);
    const strike=contactAge<1.2?.13*sat(s.stats.sink/2.8)*Math.sin(contactAge*18)*Math.exp(-contactAge*5.8):0;
    pos.y+=strike;
    camera.position.copy(pos);camera.up.set(0,1,0);
    aim.set(0,cine?(crash?.85:.48):2.25-low*1.31-strike*.24,cine?0:-5+3.1*low);
    camera.lookAt(aim.applyAxisAngle(T.Object3D.DEFAULT_UP,-s.heading).add(plane.position));
    fov=cine?(crash?31.5:26.65):46-7.85*low;
  }
  camera.fov=Math.min(108,2*Math.atan(Math.tan(fov*rad/2)/zoom*Math.max(1,1.52/camera.aspect))/rad);
  camera.updateProjectionMatrix();camera.updateMatrixWorld();
  veil.style.opacity=String(smooth(21.45,21.66,t)*(1-smooth(21.707,22.08,t)));
}
function render(dt=0,samplePass=0){
  const s=flight.s;
  plane.position.set(s.x,s.y,s.z);plane.rotation.set(s.pitch,-s.heading,-s.bank,'YXZ');
  plane.updateWorldMatrix(true,false);
  cameraAt(s);
  headShadow(camera,view);
  const nearCabin=view==='passenger'||view==='cockpit';
  const inward=view==='passenger'&&aim.set(0,0,-1).applyQuaternion(r).x>-.32;
  const radius=view==='cockpit'?3.7:view==='passenger'?(inward?3.78:12):26;
  if(sun.shadow.camera.right!==radius){
    Object.assign(sun.shadow.camera,{left:-radius,right:radius,top:radius,bottom:-radius});
    sun.shadow.camera.updateProjectionMatrix();
  }
  sun.shadow.normalBias=nearCabin?.00185:.013;
  sun.shadow.bias=(view==='cockpit'||inward?-.000011:-.000064)*(reverse?-1:1);
  if(view==='passenger'){
    sun.target.position.set(-1.58,.807,-6.53+cabinOffset).applyMatrix4(plane.matrixWorld);
  }else sun.target.position.copy(nearCabin?camera.position:plane.position);
  sun.position.copy(sun.target.position).addScaledVector(sunDir,60);
  // Use the same cloud-light field as the terrain. The broad luminous
  // aureole still supplies some directional illumination under thin cloud.
  const sunlight=sky.irradiance(s);
  sun.intensity=4.19*(.398+.602*sunlight);
  if(deck.bounce?.u?.sunlit)deck.bounce.u.sunlit.value=sunlight;
  lens.begin(camera,view,dt,samplePass);
  sky.update(s,camera,view,plane,samplePass);bay.update(s,dt,view,camera);
  aircraft.update(s,dt,view,camera);cabin.update(s,dt,view,camera);deck.update(s,dt,view,camera);fx.update(s,dt,view,camera);
  panes.update(s,camera,view);
  if(ready)music.update(s,view,c,camera,dt);
  drawUI(s,c,view);lens.render(scene,camera,s,view,plane,dt,fx);
}
function advance(dt,input=c.input()){
  accum+=dt;
  const begin=flight.s.t,wasOver=flight.s.endTime!=null;
  while(accum>=STEP-1e-10){
    if(flight.s.t<23&&flight.s.t+STEP>=23-1e-7){c.reset();input=c.input()}
    flight.step(STEP,input);accum-=STEP;
  }
  if((begin<21.68&&flight.s.t>=21.68)||(!wasOver&&flight.s.endTime!=null))c.reset();
  render(dt);
}
let pauseFrame='',samplePass=0;
function animate(now){
  requestAnimationFrame(animate);
  if(!ready||document.hidden||frozen||lost){prev=0;return}
  const dt=prev?Math.max(0,(now-prev)/1000):0;prev=now;dtLast=dt;
  if(c.paused){
    const pose=[c.yaw,c.pitch,c.zoom,c.inspect,c.muted,canvas.width,canvas.height].join('/');
    if(pose!==pauseFrame){pauseFrame=pose;samplePass=0}
    if(samplePass<(lens.stabilize?8:1))render(0,++samplePass);
    return;
  }
  pauseFrame='';
  advance(Math.min(.25,dt));
}
addEventListener('visibilitychange',()=>{prev=0;if(document.hidden)music.ctx.suspend();else if(started&&!c.paused)music.ctx.resume()});
const api=window.flight={
  boot,
  get s(){return flight.s},get view(){return view},get ready(){return ready},get frozen(){return frozen},
  get stats(){return {dt:dtLast,calls:lens.calls,triangles:lens.triangles,tex:renderer.info.memory.textures,width:canvas.width,height:canvas.height,reverse,load:api.load}},
  camera,scene,renderer,lens,sky,c,rig,aircraft,cabin,plane,flight,music,bay,panes,deck,fx,
  freeze(v=true){frozen=v;prev=0},go(name){reset(name);render()},
  look(yaw=0,pitch=0,zoom=1){c.setLook(yaw,pitch,zoom);render()},
  refine(n=8){for(let i=1;i<=(lens.stabilize?n:1);i++)render(0,i)},
  step:advance,render,snapshot(){return structuredClone(flight.s)}
};
async function init(){
  const frame=()=>new Promise(requestAnimationFrame);
  milestone('assembled');
  await Promise.all(Object.entries({deck,cabin,aircraft,bay,sky,music}).map(async ([name,source])=>{
    await source.ready;milestone(name+'Ready');
  }));
  if(reverse){
    // WebGL's polygon offset is applied in window depth units. Decals,
    // landing lights and fresh tire rubber must bias toward larger values.
    const adjusted=new Set();
    scene.traverse(o=>{
      if(!o.material)return;
      for(const m of Array.isArray(o.material)?o.material:[o.material]){
        if(!m.polygonOffset||adjusted.has(m))continue;
        m.polygonOffsetFactor*=-1;m.polygonOffsetUnits*=-1;adjusted.add(m);
      }
    });
  }
  if(bay.heightAt)flight.setTerrain(bay.heightAt);
  aircraft.environment?.(bay.surface.u,sky.u);
  // Compile variants, upload the skinned cast and fetch both planar probes
  // while the clock is stopped. Nothing is played to the audio context here.
  for(const preset of ['window','cabin','failure','approach','touchdown']){
    reset(preset);
    if(preset==='touchdown'){
      for(let i=0;i<108;i++)flight.step(STEP);
    }
    render();milestone(preset+'Draw');await frame();milestone(preset+'Frame');
  }
  reset(params.get('scene')||'window');
  if(params.get('view'))c.chase=params.get('view')==='chase';
  if(params.has('look'))c.setLook(...params.get('look').split(',').map(Number));
  if(params.has('hide'))c.hidden=true;
  render();await frame();render();
  document.querySelector('#stage').style.visibility='visible';
  await frame();
  if(lost)return;
  document.getElementById('firstLight')?.remove();
  api.load=performance.now();started=ready=true;
  requestAnimationFrame(animate);
}
init().catch(e=>{
  console.error(e);
  window.flightError('The flight could not load. '+e.message);
});
