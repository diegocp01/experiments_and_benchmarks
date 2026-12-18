import {inFlight} from './flight.js';
import {stills,alongside} from './vistas.js';
import {subjectAt,subjectPoint,chaseAngle,portrait,ascent} from './tracking.js';
import {reach,roomAt} from './section.js';
import {pedestrian} from './walk.js';
import {country} from './valley.js';
import * as T from '../vendor/three.module.min.js';
import {gate,lensSettings} from './optics.js';
import {journey,opening} from './travel.js';
import {tour,glass} from './direction.js';
import {mix,clamp,PI,TAU,cos,sin,hypot,mod,smooth} from './math.js';
export const views={
 home:[0,21,0,.52,-.109,78],
 south:[0,16,13,.06,-.06,51],
 council:[-4.41,14.248,14.36,.252,.1,4.91],
 supper:[7.47,14.172,15.41,1.108,.177,5.57],
 craft:[3.98,8.81,15.64,-.419,.095,4.19],
 cells:[6.22,2.852,14.99,-.15,.086,4.26],
 passage:[2.46,-4.152,40.07,1.571,.036,7.841],
 tunnel:[0,-4.19,26.24,.037,.006,9.846],
 stair:[-12.717,16.89,16.916,.392,.727,2.074],
 chapel:[3.02,22.541,-3.55,.348,-.052,4.195],
 quarters:[-4.463,21.995,-2.34,.624,.202,3.54],
 forge:[4.219,8.78,15.822,-.644,.112,3.648],
 kitchen:[-4.761,8.957,14.883,-.202,.211,4.271],
 stable:[10.74,9.034,15.201,.252,.112,4.285],
 store:[-5.926,3.224,15.67,.029,.15,3.795],
 bridge:[24,10.611,15.5,.752,-.237,17.62],
 ward:[.71,9.22,5.711,1.58,.09,8.216],
 north:[-1,18,0,3,.077,78],
 east:[2,18,0,1.51,.133,71],
 west:[0,18,1,-1.51,.128,75],
 camp:[-34,3.646,28,-.6,.067,8.34],
 fire:[35.32,5.276,35.71,.618,-.029,9.82],
 bell:[0,31.66,1.544,.309,.149,8.19],
 bird:[0,5,0,.22,1.14,151],
 // Curated camera marks keep their own focus, even if an old room
 // shortcut is added with the same name later.
 ...stills
};
const widenLens=aspect=>clamp((1.16/aspect)**.53,1,1.625);

export function frameOverview(pose,aspect){
 pose[5]=Math.max(78,78/aspect/widenLens(aspect));
 const rear=.5-.5*cos(pose[3]-.52);
 pose[4]=Math.asin((-8.48+23.5*rear)/pose[5]);
}
export function navigator3d(canvas,pipeline,{manual=false,world,director=false,travel}={}) {
 const camera=pipeline.camera;
 const portraits=new Map();
 const courier=world.cast.find(a=>a.lamp&&a.treads);
 function lensOn(key){
  if(!['knight','watchman','king'].includes(key))return null;
  if(!portraits.has(key))portraits.set(key,portrait(world,stills[key]));
  return portraits.get(key);
 }
 const state=views.home.slice(),goal=state.slice();
 const startupCinema=director;
 const walk=pedestrian(world);
 let room,tripod,tracking,heading,clock=0,lag=0;
 let focal=0,stop=0,focusOffset=0,mark=null,locked=false;
 const reduced=matchMedia('(prefers-reduced-motion:reduce)');
 let last=performance.now(),quiet=true,home=true,automatic=!reduced.matches;
 let move=null,progress=0,offset=0,clearance=null;
 const displayed=[];
 const pointers=new Map();
 const identity=new T.Matrix4();
 const rc=new T.Raycaster(),left=new T.Vector3(),up=new T.Vector3(),target=new T.Vector3();
 // A wider vertical lens on tall displays keeps the subject near the viewer.
 function widen(){return widenLens(camera.aspect)}
 function frameDistance(r){
  return r<45?r:r*Math.max(1,1.04/(camera.aspect*widen()));
 }
 // Take the rendered eye after room, terrain and follow constraints. A
 // second selection or a drag can therefore start halfway along a move.
 function frame(){
  const p=camera.position,dx=p.x-target.x,dy=p.y-target.y,dz=p.z-target.z;
  const r=hypot(dx,dy,dz);
  const fov=360/PI*Math.atan(Math.tan(camera.fov*PI/360)/widen());
  const iris=lensSettings(camera,r+offset,camera.userData.fStop).fStop;
  return [p.x,p.y,p.z,Math.atan2(dx,dz),Math.atan2(dy,hypot(dx,dz)),r,fov,iris,camera.near,offset];
 }
 function display(pose){
  const [x,y,z,a,b,r,fov,iris,near,shift]=pose;
  camera.position.set(x,y,z);
  target.set(x-r*cos(b)*sin(a),y-r*sin(b),z-r*cos(b)*cos(a));
  displayed.splice(0,6,target.x,target.y,target.z,a,b,r);
  camera.fov=360/PI*Math.atan(Math.tan(fov*PI/360)*widen());
  camera.userData.fStop=iris;camera.near=near;offset=shift;
  camera.userData.opening=opening(pose,move.rooms);
 }
 function project(){
  const [x,y,z,a,b]=state;
  let r=reach(state,room);
  if(tracking){
   const limit=walk.clearance(state,r);
   lag=Math.min(lag,limit);r=Math.min(r,lag);
  }
  target.set(x,y,z);
  const p=camera.position;
  p.set(x+r*cos(b)*sin(a),y+r*sin(b),z+r*cos(b)*cos(a));
  if(!director&&!walk.active&&!room&&!clearance){
   const d=hypot(p.x*.78,p.z);
   const minY=d>29?Math.max(.69,country(p.x,p.z)+.82):
    Math.abs(p.x)<26&&Math.abs(p.z)<18&&y>=7.4?7.836:.7;
   p.y=Math.max(minY,p.y);
  }
  const slope=walk.active?Math.tan(33*PI/180)*walk.fov:focal?(500*gate/focal):Math.tan(27*PI/180);
  camera.fov=360/PI*Math.atan(slope*widen());
  camera.userData.fStop=stop;
  camera.near=clamp(r*.003,.032,.325);
  offset=focusOffset;
  if(move)display(move.sample(progress,frame()));
  else{
   camera.userData.opening=clearance&&opening(p.toArray(),clearance);
   if(!camera.userData.opening)clearance=null;
  }
  camera.far=2100;camera.updateProjectionMatrix();
  camera.lookAt(target);camera.updateMatrixWorld();
 }
 function pause(){
  if(move){
   if(camera.userData.opening)clearance=move.rooms;
   move=null;home=false;
   state.splice(0,6,...displayed);goal.splice(0,6,...displayed);
   const bounds=roomAt(camera.position.toArray());
   room=bounds&&roomAt(state)===bounds?bounds:null;
   focal=500*gate*widen()/Math.tan(camera.fov*PI/360);
   stop=camera.userData.fStop;focusOffset=offset;
  }
  if(director)room=state[5]<19?roomAt(state):null;
  last=performance.now();quiet=false;director=false;mark=null;tripod=null;locked=false;
 }
 function hold(){
  pause();
  locked=true;
  goal.splice(0,6,...state);
 }
 function aim(v,instant=false,pin=false){
  if(typeof v==='string'&&v!=='walk'&&v!=='tour'&&!Object.hasOwn(views,v))return;
  const from=!instant&&(travel??(!manual&&!reduced.matches))&&typeof v==='string'&&Object.hasOwn(views,v)?frame():null;
  pause();
  const previous=clearance||[];
  clearance=null;
  mark=typeof v==='string'?v:null;
  locked=pin||Object.hasOwn(stills,mark);
  focal=stop=focusOffset=0;
  tripod=lensOn(mark);
  tracking=null;zoomPoint=null;home=v==='home';
  if(v==='walk'){
   walk.enter();
   state[3]=goal[3]=Math.PI*.25;state[4]=goal[4]=-.369;
   room=null;walk.step(0,state,goal);project();return;
  }
  const prior=walk.active||room;
  walk.leave();room=null;
  if(v==='tour'){director=true;return}
  const named=typeof v==='string';
  if(named)v=views[v];
  if(!v)return;
  room=v[5]<19&&mark!=='rider'&&mark!=='cavalry'&&mark!=='flight'&&mark!=='spiral'?roomAt(v):null;
  if(v.length>6)[focal,stop=0,focusOffset=0]=v.slice(6);
  v=v.slice(0,6);if(home)frameOverview(v,camera.aspect);else if(named)v[5]=frameDistance(v[5]);
  v[3]=state[3]+mod(v[3]-state[3]+PI,TAU)-PI;
  goal.splice(0,6,...v);
  if(instant||prior||room||named){
   state.splice(0,6,...goal);
   if(!from){project();return}
   // Determine a rendezvous point for a moving camera. Keep the world
   // clock live while forecasting only its destination, never its origin.
   const moving=!tripod&&track(clock+3);
   if(tripod)track(clock);
   project();
   let duration;
   if(moving){
    duration=journey(from,frame(),undefined,previous).duration;
    track(clock+duration);project();
   }
   move=journey(from,frame(),duration,previous);
   progress=0;
   project();
  }
 }
 function resize(){
  if(home){frameOverview(goal,camera.aspect);frameOverview(state,camera.aspect)}
  project();
 }
 function orbit(dx,dy){
  let speed=4.4/Math.min(canvas.clientWidth,canvas.clientHeight);
  home=false;
  if(walk.active){
   goal[3]+=dx*speed*.573*walk.fov;goal[4]=clamp(goal[4]-dy*speed*.51*walk.fov,-1.48,1.48);return;
  }
  goal[3]-=dx*speed*.8;
  goal[4]=clamp(goal[4]+dy*speed*.58,-.951,1.525);
 }
 function pan(dx,dy){
  if(walk.active)return;
  tracking=null;home=false;
  let f=goal[5]*Math.tan(camera.fov*Math.PI/360)*2/canvas.clientHeight;
  left.setFromMatrixColumn(camera.matrixWorld,0).multiplyScalar(-dx*f);
  up.setFromMatrixColumn(camera.matrixWorld,1).multiplyScalar(dy*f);
  for(let i=0;i<3;i++)goal[i]+=left.getComponent(i)+up.getComponent(i);
  bounds();
 }
 function bounds(){
  if(room){
   for(let i=0;i<3;i++)goal[i]=clamp(goal[i],room[i]+.38,room[i+3]-.38);
  }else{
   goal[0]=clamp(goal[0],-186,186);goal[1]=clamp(goal[1],.84,69);goal[2]=clamp(goal[2],-186,186);
  }
 }
 function ray(x,y) {
  rc.setFromCamera(new T.Vector2(x/canvas.clientWidth*2-1,1-y/canvas.clientHeight*2),camera);
  let t=rc.ray.at(state[5],new T.Vector3());
  return t;
 }
 function pick(x,y,fallback=true){
  const plane=ray(x,y);
  rc.near=camera.near/camera.getWorldDirection(left).dot(rc.ray.direction);
  rc.far=348;
  let hits=rc.intersectObjects(pipeline.solids.filter(m=>m.visible&&!m.geometry.isInstancedBufferGeometry&&
   (!m.geometry.boundingBox||!m.matrix.equals(identity)||rc.ray.intersectsBox(m.geometry.boundingBox))),false);
  return hits[0]?.point??(fallback?plane:null);
 }
 let zoomPoint,zoomTime=-1000,zoomX,zoomY;
 function zoom(s,x,y) {
  home=false;
  if(walk.active){walk.zoom(s);return}
  if(tracking){
   goal[5]=clamp(s*goal[5],.665,30);
   if(goal[5]>=14){tracking=null;if(room)aim('home')}
   return;
  }
  if(room&&s>1&&goal[5]>reach(goal,room)+2){aim('home');return}
  const next=clamp(goal[5]*s,.74,305);
  let k=1-next/goal[5];
  if(k>0){
   let now=performance.now();
   if(!zoomPoint||now-zoomTime>260||hypot(x-zoomX,y-zoomY)>42){
    zoomPoint=pick(x,y);zoomX=x;zoomY=y;
   }
   zoomTime=now;
   for(let i=0;i<3;i++)goal[i]=mix(goal[i],zoomPoint.getComponent(i),k);
  } else {
   let q=room?0:clamp(-k*.38*next/65);
   for(let i=0;i<3;i++)goal[i]=mix(goal[i],views.home[i],q);
  }
  goal[5]=next;bounds();
 }
 function follow(actor,chase=false){
  const ridden=actor.role==='horse'||actor.style==='ride';
  const f=chaseAngle(actor,clock,state[3]);
  const d=chase?4.086:ridden?3.87:actor.stairs?1.865:2.514;
  const a=chase?f-1.417:state[3];
  const point=subjectPoint(actor,clock,d);
  aim([...point,a,chase?.231:clamp(state[4],-.072,.283),d],true);
  tracking=actor;lag=d;heading=f;
  project();
 }
 function focus(x,y) {
  pause();
  let p=pick(x,y,false);
  const human=subjectAt(world,rc.ray,p?p.distanceTo(camera.position):Infinity);
  if(human){follow(human);return}
  if(walk.active){aim('home');return}
  // Double-tapping the background is a way back home on touch screens.
  if(!p||Math.abs(p.x)>186||Math.abs(p.z)>186||p.y>54||p.y< -12){aim('home');return}
  aim([p.x,p.y,p.z,goal[3],clamp(goal[4],.07,.54),clamp(goal[5]*.36,1.2,48)]);
 }
 let tap=-1000,tapX=0,tapY=0,touchAt=-1000;
 canvas.addEventListener('pointerdown',e=>{
  pause();canvas.focus({preventScroll:true});canvas.setPointerCapture(e.pointerId);
  if(e.pointerType==='touch')touchAt=performance.now();
  pointers.set(e.pointerId,{x:e.clientX,y:e.clientY,sx:e.clientX,sy:e.clientY,t:performance.now(),pan:e.shiftKey||e.button===2||e.button===1});
 });
 canvas.addEventListener('pointermove',e=>{
  let a=pointers.get(e.pointerId);if(!a)return;
  pause();
  let x=e.clientX,y=e.clientY;
  if(pointers.size===1){
   if(!walk.active&&(a.pan||e.shiftKey))pan(x-a.x,y-a.y);else orbit(x-a.x,y-a.y);
  }else if(pointers.size===2){
   let b=[...pointers.values()].find(b=>b!==a);
   let s=hypot(a.x-b.x,a.y-b.y)/Math.max(3,hypot(x-b.x,y-b.y));
   if(s>.4&&s<2.5)zoom(s,(x+b.x)/2,(y+b.y)/2);
   pan((x-a.x)/2,(y-a.y)/2);a.t=b.t=-999;
  }
  a.x=x;a.y=y;
 });
 function release(e){
  const p=pointers.get(e.pointerId);
  if(!p)return;
  if(e.pointerType==='touch'){
   touchAt=performance.now();
   if(e.type==='pointerup'&&pointers.size===1&&touchAt-p.t<280&&hypot(p.sx-p.x,p.sy-p.y)<10){
    if(touchAt-tap<357&&hypot(tapX-p.x,tapY-p.y)<42){
     focus(p.x,p.y);tap=-1000;
    }else {tap=touchAt;tapX=p.x;tapY=p.y}
   }else tap=-1000;
  }
  pointers.delete(e.pointerId);pause();
 }
 for(let e of ['pointerup','pointercancel','lostpointercapture'])canvas.addEventListener(e,release);
 canvas.addEventListener('dblclick',e=>{if(e.pointerType!=='touch'&&performance.now()-touchAt>625)focus(e.clientX,e.clientY)});
 canvas.addEventListener('contextmenu',e=>e.preventDefault());
 canvas.addEventListener('wheel',e=>{
  e.preventDefault();pause();zoom(Math.exp(clamp(e.deltaY*(e.deltaMode?.036:e.ctrlKey?.009:.00152),-.55,.55)),e.clientX,e.clientY);
 },{passive:false});
 window.addEventListener('keydown',e=>{
  if(e.defaultPrevented||e.metaKey||e.altKey||e.ctrlKey||e.target.tagName==='BUTTON'&&e.code==='Space')return;
  const v=/^[0-9]$/.test(e.key)&&['home','council','supper','craft','cells','passage','chapel','bridge','ward','camp'][Number(e.key)];
  if(v||e.key==='Home'||e.key==='Escape'){aim(v||'home');return}
  const room={KeyR:'quarters',KeyF:'forge',KeyK:'kitchen',KeyH:'stable',KeyV:'store'}[e.code];
  if(room){aim(room);return}
  if(e.code==='KeyL'&&!e.repeat){
   const riders=world.cast.filter(a=>a.style==='gallop');
   const i=(riders.indexOf(tracking)+1)%riders.length;
   if(riders[i])follow(riders[i],true);
   return;
  }
  if(e.code==='KeyY'){aim('fire');return}
  if(e.code==='KeyT'){aim('tunnel');return}
  if(e.code==='KeyB'){aim('bell');return}
  if(e.code==='KeyG'&&!e.repeat){aim(walk.active?'home':'walk');return}
  if(/^Key[WASD]$/.test(e.code)){
   if(!walk.active)aim('walk');walk.keys.add(e.code);e.preventDefault();return;
  }
  if(e.code.startsWith('Shift'))walk.keys.add(e.code);
  if(e.code==='KeyJ'){aim('stair');return}
  if(e.code==='KeyC'){if(!e.repeat){if(director)hold();else aim('tour')}return}
  if(e.code==='Space'){if(e.repeat)return;automatic=!automatic;pause();e.preventDefault();return}
  let keys={ArrowUp:[0,24],ArrowDown:[0,-24],ArrowLeft:[24,0],ArrowRight:[-24,0]};
  if(keys[e.key]){pause();(e.shiftKey?pan:orbit)(...keys[e.key]);e.preventDefault()}
  if(['+','=','-'].includes(e.key)){pause();zoom(e.key==='-'?1.18:.84,canvas.clientWidth/2,canvas.clientHeight/2)}
 });
 window.addEventListener('keyup',e=>walk.keys.delete(e.code));
 window.addEventListener('blur',()=>walk.keys.clear());
 function track(t){
  if(tripod){
   focusOffset=tripod(t,state);
   for(let i=0;i<6;i++)goal[i]=state[i];
   return true;
  }
  let v;
  if(mark==='spiral')v=ascent(courier,t);
  else if(mark==='cavalry'||mark==='rider')v=alongside(t,mark);
  else if(mark==='flight')v=inFlight(t);
  if(!v)return false;
  state.splice(0,6,...v);goal.splice(0,6,...v);
  return true;
 }
 function update(dt,t) {
  clock=t;
  if(move){
   progress+=dt;
   if(progress>=move.duration)move=null;
  }
  if(walk.active){
   for(let i=3;i<=4;i++)state[i]=mix(state[i],goal[i],1-Math.exp(-dt*31));
   walk.step(dt,state,goal);
  }else if(director) {
   const v=tour(t);
   let subject;
   [focal,stop,focusOffset,subject]=glass(t);
   v[5]=frameDistance(v[5]);
   if(subject)focusOffset=lensOn(subject)(t,v,true);
   state.splice(0,6,...v);goal.splice(0,6,...v);
  }else if(!track(move?t+move.duration-progress:t)&&!manual&&!move){
   const d=(performance.now()-last)/1000;
   if(automatic&&!locked&&!pointers.size&&d>(quiet?2.3:9)){
    goal[3]+=smooth(0,2,d-(quiet?2.3:9))*dt*.027*clamp(goal[5]/88,.19,1);
   }
   if(tracking){
    const p=subjectPoint(tracking,t,state[5]);
    room=roomAt(p);
    for(let i=0;i<3;i++)state[i]=goal[i]=p[i];
    if(tracking.band){
     const angle=chaseAngle(tracking,t,heading);
     goal[3]+=angle-heading;
     heading=angle;
    }
    lag=mix(lag,goal[5],1-Math.exp(-dt*4.3));
   }
   if(home)frameOverview(goal,camera.aspect);
   const k=1-Math.exp(-dt*(pointers.size?24:7.8));
   for(let i=0;i<6;i++)state[i]=mix(state[i],goal[i],k);
  }
  project();
 }
 aim('home',true);quiet=true;director=startupCinema;home=!director;
 return {update,resize,aim,hold,get state(){return move?displayed:state},goal,get transitioning(){return !!move},get selected(){return director?'tour':mark},get focusDistance(){return Math.max(.139,camera.position.distanceTo(target)+offset)},get following(){return tracking?.id??null},get walking(){return walk.active},get active(){return pointers.size>0||walk.keys.size>0},get automatic(){return automatic},get director(){return director}};
}
