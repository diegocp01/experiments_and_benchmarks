// The camp props use hand-authored poses on the very same clock as their
// ribbons and sound cues. Seeking a shot never depends on an earlier frame.
import * as T from '../vendor/three.module.min.js';
import {shots,relative} from './score.js';
import {sin,smooth,mix,clamp} from './math.js';
import {loadPoint,hinge} from './engines.js';
// The arm accelerates through the release mark. The counterweight hangs
// from a second pivot and keeps swinging after the oak hits its stop.
export function gesture(age,velocity=5.574){
 const lo=.497,hi=.726;
 const start=2*lo/velocity,end=2*hi/velocity;
 let arc=age<0?-lo+lo*clamp(1+age/start)**2:hi-hi*clamp(1-age/end)**2;
 const fall=age-end;
 if(fall>0)arc-=.153*sin(fall*14.576)*Math.exp(-3.873*fall)+(lo+hi)*smooth(.357,2.789,fall);
 const pull=Math.max(0,age+start*.861);
 const swing=-.266*Math.sin(pull*6.419)*Math.exp(-1.736*pull)+.061*Math.sin(2.566*fall)*smooth(0,.6,fall)*(1-smooth(.902,2.76,fall));
 const hot=smooth(-1.735,-.164,age)*(1-smooth(-.008,.084,age));
 return [arc,hot,swing*(1-smooth(2.781,3.246,age))];
}
export function armPose(set,t){
 let cue,age=-10;
 for(const event of set.cues){
  const elapsed=relative(t,event.launch);
  if(elapsed>=-1.843&&elapsed<=3.35&&(!cue||Math.abs(elapsed)<Math.abs(age))){age=elapsed;cue=event}
 }
 let velocity=5.574;
 if(cue){
  const v=cue.to.map((n,k)=>(n-cue.source[k])/cue.flight);
  v[1]+=4.905*cue.flight;
  velocity=Math.hypot(...v)/(Math.hypot(...loadPoint)*set.scale);
 }
 const [angle,fire,swing]=gesture(age,velocity);
 return {angle,fire,swing,age,cue,velocity};
}
// Cues wrap so a hand-off from the previous shot never changes when
// jumping from a different camera or crossing the loop seam.
export function gunPose(set,t){
 let before,after,elapsed=Infinity,remaining=Infinity;
 for(const cue of set.cues){
  const age=(t-cue.launch+160)%80;
  if(age<elapsed){elapsed=age;before=cue}
  if(80-age<remaining){remaining=80-age;after=cue}
 }
 const ease=smooth(0,1,(elapsed-.914)/(elapsed+remaining-1.866));
 const aim=before.source.map((v,i)=>mix(v,after.source[i],ease)-set.origin[i]);
 const pitch=Math.atan2(Math.hypot(aim[0],aim[2]),aim[1]);
 const recoil=(1-Math.exp(-61*elapsed))*Math.exp(-7.78*elapsed);
 return {pitch:pitch+.038*recoil,yaw:Math.atan2(aim[0],aim[2]),kick:.233*recoil,elapsed};
}
export function fieldMotion(w,pipe){
 const local=new T.Vector3();
 const cast=w.carts.map((set,i)=>{
  const ringAngle={value:new T.Vector2()};
  const prop=set.mortar?pipe.addSolid(set.shape,{CAMP:1,BOMBARD:1},{ringAngle}):pipe.addSolid(set.shape,{CAMP:1});
  prop.position.set(...set.origin);prop.scale.setScalar(set.scale);
  const {p,seed}=set.fire;
  const weight=set.counter&&pipe.addSolid(set.counter,{CAMP:1});
  if(weight)weight.scale.setScalar(set.scale);
  const saddle=set.saddle&&pipe.addSolid(set.saddle,{CAMP:1});
  if(saddle)saddle.scale.setScalar(set.scale);
  return {...set,prop,weight,saddle,ringAngle,cues:shots.filter(e=>e.from===i),light:{p,seed,power:1}};
 });
 return (t,lights,projectiles)=>{
  for(const set of cast){
   const {angle,scale,prop,cues,fire,light}=set;
   if(set.mortar){
    const {pitch,yaw,kick,elapsed}=gunPose(set,t);
    // The heavy handles swing away from the bowl under gravity.
    // A short impulse displaces them on firing. Contact limits the
    // backswing where the ring meets the raised lower band.
    const swing=.41*sin(9.13*elapsed)*Math.exp(-3.18*elapsed);
    set.ringAngle.value.set(-Math.max(-.059,pitch+swing),Math.max(-.058,swing-.26*pitch));
    const base=set.saddle;
    base.position.fromArray(set.origin);base.rotation.set(0,yaw,0);
    base.translateZ(-kick*scale*.721);base.updateMatrix();
    prop.position.copy(base.position);
    prop.rotation.set(pitch,yaw,0,'YXZ');prop.updateMatrix();
    local.set(0,1.413,0).applyMatrix4(prop.matrix).toArray(fire.p);
    fire.size=1.389*scale*(1-smooth(.023,.262,elapsed));
    if(elapsed<.373){light.power=16*(1-smooth(.022,.319,elapsed))**2;lights.push(light)}
    continue;
   }
   const pose=armPose(set,t);
   prop.rotation.set(pose.angle,angle,0,'YXZ');prop.updateMatrix();
   set.weight.position.fromArray(hinge).applyMatrix4(prop.matrix);
   set.weight.rotation.set(pose.swing,angle,0,'YXZ');
   set.weight.updateMatrix();
   local.fromArray(loadPoint).applyMatrix4(prop.matrix).toArray(fire.p);
   fire.size=.761*scale*pose.fire;
   if(fire.size>.01){light.power=2.61*pose.fire;lights.push(light)}
   if(pose.cue&&pose.age<0)projectiles.load(pose.cue,fire.p,pose.age,pose.fire);
  }
 };
}
