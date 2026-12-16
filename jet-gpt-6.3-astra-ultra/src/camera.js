import {focusDepth} from './depth.js';
import {shot,angleOf} from './edit.js';
import * as T from 'three';
import {bell,smooth,clamp,v3,mix,pass,flight} from './math.js';
import {eyes,listeners,resonator,bake,pressureAt,gustAt} from './response.js';

// Two fixed recording positions. Bezier-like zoom changes leave breathing
// room during the pass. A damped tracker with anticipation simulates an
// operator following the arc through the finder without perfectly locking on.
const sideTrack=()=>{
 const pan=resonator(3.95,.835),tilt=resonator(3.1,.8);
 return bake(['yaw','pitch'],t=>{
  const f=flight(t+.058);
  const x=f.x+3.56-3.87*smooth(-4,67,f.x),z=eyes[0][2]-f.z;
  const h=f.y+2.58+.007*Math.abs(f.x)*(1.-smooth(99,388,f.x))-eyes[0][1];
  return [pan(-Math.atan2(x,z)),tilt(Math.atan2(h,Math.hypot(x,z)))];
 });
};
const verticalTrack=()=>{
 const vertical=resonator(4.1,.88),wide=resonator(2.31,.77);
 return bake(['pitch','fov'],t=>{
  const u=t-listeners[1].p.crossing;
  const f=flight(t+.064);
  const aim=Math.atan2(Math.max(.36,f.y+2.63-eyes[1][1]),eyes[1][0]-f.x-1.74);
  const target=mix(.036,aim,smooth(-1.34,-.346,u));
  const lower=smooth(.12,.999,u);
  const pitch=mix(Math.min(1.752,target),.025,lower);
  return [vertical(pitch),wide(7.33+38.67*smooth(-4.64,-1.305,u)+34*bell(u+.07,.45)+9*smooth(.37,1.16,u)-16*smooth(3.7,7.,u))];
 });
};
const side=sideTrack(),end=verticalTrack(),displacement=v3();
// Meter and focus in camera time. The sky gets to the exposure meter
// before it gets to the iris. Focus inertia is in inverse metres, not metres.
function recording(index){
 const site=listeners[index].p;
 const iris=resonator(index?1.39:1.73,.94),lens=resonator(index?2.86:3.82,.81);
 const shakeLift=resonator(4.8,.746);
 return bake(['exposure','focus'],t=>{
    const view=index?end(t):side(t);
    const horizontal=Math.cos(view.pitch);
    const yaw=index?Math.PI*.5:view.yaw;
    const towardSun=.379*horizontal*Math.sin(yaw)+.165*Math.sin(view.pitch)+.925*horizontal*Math.cos(yaw);
    const bright=smooth(.81,.998,towardSun);
    const overhead=smooth(.26,1.24,view.pitch);
    const lost=index?smooth(.328,.989,t-site.crossing)*smooth(12.39,11.15,t):0;
    const airborne=pressureAt(t,site);
    const haze=gustAt(t,site);
    const stops=iris(.093-.286*bright-.382*overhead-.315*haze-.074*lost+.014*Math.sin(t*1.51));
    const a=flight(t+(index?.041:.051));
    const range=Math.hypot(site.x-a.x-1.59,site.y-a.y-2.67,site.z-a.z);
    const eyes=1/(index?6.81:4.77);
    const wake=t-site.wash;
    const search=index?.286*bell(wake-.48,.208)+.174*bell(wake-1.15,.19):0;
    const guide=mix(1/range,eyes+search,lost);
    const focus=lens(guide)+shakeLift(.00073*airborne*Math.sin(38.7*t)+.0018*haze*Math.sin(26*t));
    return [2**stops,1/Math.max(.001,focus)];
 });
}
const exposure=[recording(0),recording(1)];
const testCam=new T.PerspectiveCamera(36,1,.13,6600);
const delta=new T.Matrix4(),inv=new T.Matrix4(),next=new T.Matrix4();
const rigid=new T.Matrix4(),rigidPrev=new T.Matrix4(),scale=v3(1,1,1);
export const exposureData={
  environment:new T.Matrix4(),airframe:new T.Matrix4(),
  top:new T.Matrix3(),bottom:new T.Matrix3(),gain:0,readout:0,focus:40,hit:0,dust:0,shutter:0,direction:0
};
export function pose(camera,target,f,t,o,measure=false){
 const {manual,az,el,radius,intro,zoom,reduced}=o;
 const segment=o.mode===3&&!intro?shot(t):-1;
 const mode=segment===-1?(o.mode===3?0:o.mode):angleOf(segment);
 const p=f.pos,u=t-pass,dist=Math.abs(p.x);
 const compact=camera.aspect<1.22,a=Math.min(1.75,camera.aspect);
 target.copy(p);target.y+=2.67;target.x+=1.59;
 const listener=listeners[mode===1?1:0],j=listener.sample(t);
 let fov=40;
 if(mode===0){
   camera.position.set(...eyes[0]);
   const track=side(t);
   const range=Math.hypot(p.x,p.z-eyes[0][2],p.y);
   const wide=11.85+range*.019+2.6*smooth(80,200,dist)+.012*Math.max(0,dist-360);
   const frame=mix(wide,10.24+.00229*range,smooth(108,338,p.x));
   fov=2*Math.atan(frame/range)*180/Math.PI;
   camera.rotation.set(track.pitch,track.yaw,0,'YXZ');
   if(intro){
     camera.position.set(.24,1.55,40.48);target.y-=1.01;target.x+=.15;fov=35.3;camera.lookAt(target);
   }
 }else if(mode===1){
   camera.position.set(...eyes[1]);
   const track=end(t),d=t-listener.p.crossing,wind=t-listener.p.wash;
   const shake=reduced?.14:1;
   const roll=shake*(-.079*bell(d-.67,.45)+.121*bell(wind-.51,.46));
   const pitch=track.pitch-.055*smooth(3.8,6.7,d)-shake*(.24*bell(wind-.49,.37)+.079*bell(wind-1.22,.52));
   const yaw=Math.PI*.5+.012*Math.sin(d*2.6)-.117*smooth(3.7,6.9,d);
   // Recover from the dust, turn over the right shoulder, and reacquire
   // the departing aircraft before smoothly narrowing the field of view.
   const pan=reduced?0:smooth(10.839,12.583,t);
   const tilt=reduced?0:smooth(11.02,12.423,t);
   const follow=reduced?0:smooth(12.165,14.089,t);
   const delta=displacement.subVectors(target,camera.position);
   const xz=Math.hypot(delta.x,delta.z);
   const settle=Math.exp(-1.91*Math.max(.0,t-12.36));
   const panError=.024*Math.sin((t-12.48)*5.4)*settle;
   const fall=.013*Math.sin((t-12.18)*4.24)*settle;
   const azimuth=mix(yaw,Math.atan2(-delta.x,-delta.z)+panError,pan);
   const reaim=mix(pitch,Math.atan2(delta.y,xz)+fall,tilt);
   const cant=roll+shake*(-.091*Math.sin(pan*Math.PI)+.022*Math.sin(2*Math.PI*tilt));
   camera.rotation.set(reaim,azimuth,cant,'YXZ');
   const narrow=2*Math.atan(11.85/Math.max(20,delta.length()))*180/Math.PI;
   fov=Math.exp(mix(Math.log(track.fov),Math.log(narrow),follow));
 }else if(segment===0){
   const a=-1.09+.47*smooth(-.35,2.16,t);
   const d=23.03+2.4*t;
   target.x-=1.53;target.y-=.32;
   camera.position.copy(target).addScaledVector(displacement.set(Math.sin(a),.045-.049*t,Math.cos(a)),d);
   camera.lookAt(target);fov=30.14;
 }else if(segment===1){
   const k=t-1.625,d=27.6-2.86*k;
   const a=.921-.36*k;
   target.x+=1.13;target.y-=.56;
   camera.position.copy(target).addScaledVector(displacement.set(Math.sin(a),.038-.052*k,Math.cos(a)),d);
   camera.position.y=Math.max(.62,camera.position.y);
   camera.lookAt(target);fov=29.13;
 }else if(segment===2){
   const u=t-3.25;
   target.x+=.28+u;target.y-=1.49;
   camera.position.copy(target).addScaledVector(displacement.set(Math.sin(.39-u*.235),0,Math.cos(.39-u*.235)),14.15+2.5*u);
   camera.position.y=.546+.49*u;camera.lookAt(target);fov=18.42+2.3*u;
 }else if(segment===5){
   const k=t-10.75,a=.19-.371*k;
   const d=23.2+1.5*k+.38*k*k;
   camera.position.copy(target).addScaledVector(displacement.set(Math.sin(a),-.122+.037*k,Math.cos(a)),d);
   camera.lookAt(target);camera.rotateZ(-.103+.023*k);fov=32.4;
 }else{
   const angle=manual?az:1.28-.203*t-.39*smooth(3.85,8.3,t);
   const elev=manual?el:.115+.185*smooth(2.5,5.6,t)-.45*smooth(6.4,9.1,t);
   const d=manual?radius:29-5.4*bell(u,2.7)+5*smooth(11,15,t);
   // The sphere meets the ground at a latitude that changes with altitude.
   // Clamping just the camera height would move the eye through the fuselage.
   const alpha=Math.max(elev,Math.asin(clamp((.52-target.y)/d,-1,1)));
   camera.position.copy(target).addScaledVector(displacement.set(Math.sin(angle)*Math.cos(alpha),Math.sin(alpha),Math.cos(angle)*Math.cos(alpha)),d);
   camera.position.y=Math.max(.45,camera.position.y);camera.lookAt(target);fov=manual?38:34;
 }
 fov=2*Math.atan(Math.tan(fov*Math.PI/360)*Math.pow(1.64/Math.max(.41,a),compact?(mode===2?1.055:.81):.47)/zoom)*180/Math.PI;
 // Vertical shots can use more frame height when the projected wingspan
 // is narrow. A portrait lens follows the same metre-scale camera path.
 const portrait=smooth(1.16,.56,camera.aspect);
 if(portrait>0.){
    let crop=1.;
    if(mode===1){
       const last=listeners[1].p.crossing;
       const nose=bell(t-last+.071,.23);
       const horizon=smooth(last+.082,last+.596,t);
       crop=1.+.21*nose+.135*horizon+.27*smooth(12.33,14.2,t);
    }else if(segment===0)crop=1.31-.13*smooth(.0,1.625,t);
    else if(segment===1)crop=1.128-.191*smooth(1.625,3.25,t);
    else if(segment===2)crop=1.21;
    else if(segment===5)crop=1.05+.429*smooth(12.11,15,t);
    else if(mode===0&&!intro)crop=1.08+.241*smooth(36.,158.,dist);
    fov=2*Math.atan(Math.tan(fov*Math.PI/360)/mix(1.,crop,portrait))*180/Math.PI;
 }
 camera.near=focusDepth(mode,t,camera.position.distanceTo(target));
 camera.fov=clamp(fov,.62,118);camera.updateProjectionMatrix();
 const shake=intro?0:(reduced?.1:1)*(mode===2?.08:1),sensitivity=Math.min(1,camera.fov/34);
 const amount=shake*sensitivity;
 camera.position.x+=j.dx*shake;camera.position.y-=j.drop*shake;camera.position.z+=j.dz*shake;
 camera.rotateX(amount*(j.pitch*(mode===0?.61:1)+.0008*Math.sin(9.2*t)+.00048*Math.sin(14.27*t)));
 camera.rotateY(amount*(j.yaw+.00065*Math.sin(9.1*t)));
 camera.rotateZ(shake*(j.roll+.003*Math.cos(3.27*t)+.0013*Math.sin(t*8.4)));
 camera.updateMatrixWorld();
 if(measure){
   const focus=camera.position.distanceTo(target);
   const lens=mode===2||intro?null:exposure[mode](t);
   exposureData.gain=lens?.exposure??0;
   exposureData.focus=mode===1&&reduced&&t>11.15?6.81:lens?.focus??focus;
   exposureData.hit=j.jolt*shake;
   exposureData.dust=j.gust*shake;
   exposureData.direction=mode;
 }
}
const previousTarget=v3(),invRotation=new T.Matrix3();
// The first and last rows of a handheld frame have different orientations.
// Project rays back into the middle exposure. Resolve in camera space so
// both roll and the direction of the pan are retained when the image tilts.
function rollingShutter(camera,t,o,s){
   const dt=s.direction===1?.00468:.00344;
   s.readout=s.shutter>0&&s.direction!==2?dt*2:0;
   if(!s.readout){s.top.identity();s.bottom.identity();return}
   invRotation.setFromMatrix4(camera.matrixWorld).transpose();
   testCam.aspect=camera.aspect;testCam.view=camera.view;
   for(const sign of [-1,1]){
     const stamp=t+sign*dt;
     const row=sign<0?s.top:s.bottom;
     if(o.mode===3&&shot(stamp)!==shot(t)){row.identity();continue}
     pose(testCam,previousTarget,flight(stamp),stamp,o);
     row.setFromMatrix4(testCam.matrixWorld).premultiply(invRotation);
     const zoom=camera.projectionMatrix.elements[5]/testCam.projectionMatrix.elements[5];
     for(let k=0;k<6;k++)row.elements[k]*=zoom;
   }
}
// Reproject the current image across a physical shutter interval. This is
// evaluated at scene time, never with the last frame presented by the GPU.
export function compose(camera,target,f,t,o){
 pose(camera,target,f,t,o,true);
 const boundary=o.mode===3&&shot(t)!==shot(t-(o.shutter??.021)*o.rate);
 const shutter=o.intro||o.reduced||o.freeze||boundary?0:(o.shutter??.0106)*o.rate;
 exposureData.shutter=shutter;
 rollingShutter(camera,t,o,exposureData);
 if(!shutter){
   exposureData.environment.identity();exposureData.airframe.identity();
 }else{
   const prev=flight(t-shutter);
   testCam.aspect=camera.aspect;testCam.view=camera.view;pose(testCam,previousTarget,prev,t-shutter,o);
   inv.multiplyMatrices(camera.matrixWorld,camera.projectionMatrixInverse);
   next.multiplyMatrices(testCam.projectionMatrix,testCam.matrixWorldInverse);
   exposureData.environment.multiplyMatrices(next,inv);
   rigid.compose(f.pos,f.orientation,scale).invert();rigidPrev.compose(prev.pos,prev.orientation,scale);
   delta.multiplyMatrices(rigidPrev,rigid);
   exposureData.airframe.copy(next).multiply(delta).multiply(inv);
 }
 return exposureData;
}
