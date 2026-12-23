// The return flight. The opening eye, the car and the race result are the
// same objects used in play. A central line over the street keeps the
// moving camera clear of the flags, fences, palms and pit-side gantries.
import * as T from 'three'
import {vec,pos,at} from './world/mesh.js'
import {sample,wrap} from './track.js'
import {HANDOFF} from './sim.js'
import {clamp,ease} from './director.js'
import {PODIUM_AT,VERDICT_AT} from './story.js'

const {PI,sin,cos,min,max,abs}=Math
const up=vec(0,1,0),rotation=new T.Matrix4()
const look=(p,q)=>new T.Quaternion().setFromRotationMatrix(rotation.lookAt(p,q,up))
const relative=(o,x,y,z)=>vec(x,y,z).applyQuaternion(o.quaternion).add(o.position)
const blend=(a,b,k)=>a+(b-a)*k
function hermite(keys,t){
 let i=0
 while(i<keys.length-2&&keys[i+1][0]<t)i++
 const p=keys[max(0,i-1)],a=keys[i],b=keys[i+1],n=keys[min(keys.length-1,i+2)]
 const span=b[0]-a[0],u=clamp((t-a[0])/span)
 const value=j=>blend(a[j],b[j],u*u*(3-2*u))+u*(1-u)*span*((1-u)*(b[j]-p[j])/(b[0]-p[0])-u*(n[j]-a[j])/(n[0]-a[0]))
 return vec(value(1),value(2),value(3))
}
const pull=[
 [1.5,0,.805,.105],[1.577,0,.826,-.049],[1.72,-.021,.932,-.209],[1.852,-.112,1.217,-.293],
 [2.013,-.682,1.277,-.811],[2.334,-1.591,1.231,-1.809],[2.914,-2.263,1.231,-2.513],
 [3.266,-1.298,2.311,-4.52],[3.575,.48,5.28,-4.844],[4.11,4.939,13.794,2.56],
 [4.695,8.531,21.001,12.989]
]
export const elapsedAfterFlag=sim=>sim.player.finish==null?-1:sim.time-HANDOFF-sim.player.finish
export function finale(dir,lens){
 const cam=dir.cam,bal=dir.bal,car=dir.hero.root
 const flat=(x,y,z)=>relative(bal,x,y,z)
 const key=(s,p)=>[s,p.x,p.y,p.z]
 const run=[
  [3.594,18,20,-131],[4.313,24,28,-141],[4.87,34,39,-111],[5.63,51,41,-27],
  [6.296,52,32,89],[6.78,48,25,156],[7.133,41,21,187],
  key(7.47,flat(1.33,3.22,-7.23)),key(7.872,flat(.315,2.091,-2.376)),
  key(8.332,flat(.12,1.761,-.558)),key(8.749,flat(-.111,1.783,-.133)),
  key(9.272,flat(.06,1.73,.389)),key(9.604,flat(.163,1.766,.173)),
  key(9.966,flat(.33,2.266,-5.3)),[10.54,36,39,202],[11.37,25,124,204],
  [12.63,-57,272,258],[14.298,-126,337,363],[26,-155,363,418]
 ]
 const targets=[
  [4.099,21,8,-167],[4.715,29,7,-171],[5.443,13,6,-106],
  [6.037,2,7,9],[6.42,11,6,147],[6.886,24,11,201],
  key(7.149,flat(0,1.417,1.71)),key(7.816,flat(-.872,1.474,1.07)),
  key(8.47,flat(-1.009,1.57,.828)),key(8.85,flat(-1.069,1.61,.588))
 ]
 let last=-1,chapter=-1,initial=null
 function shoot(sim,world,skip=false){
   const t=elapsedAfterFlag(sim),p=sim.player
   if(t<1.5){initial=null;chapter=-1;last=-1;return -1}
   const ceremony=p.pos<=3&&world.podium&&t>=PODIUM_AT&&!skip
   const localT=ceremony?t-PODIUM_AT:-1
   const shot=ceremony?1+(localT>=2.8)+(localT>=5.4)+(localT>=7.6):skip?9:0
   if(chapter!==shot||t<last)lens.reset()
   if(!initial||t<last)initial={mode:dir.mode,pos:cam.position.clone(),q:cam.quaternion.clone(),fov:cam.fov}
   last=t;chapter=shot
   if(ceremony){world.podium.shoot(cam,localT)}
   else{
     let time=skip?22:t,position=hermite(run,time),orientation,fov=62
     if(time<4.748){
       // Move out between the halo and the top of the visor; a smooth
       // arc around the brow keeps the cockpit glove in view.
       let k=hermite(pull,time)
       const a=sample(p.s),bias=ease(1.93,2.22,time)
       k.x+=bias*(1-ease(3.43,4.03,time))*max(0,-p.d-2.16)
       const v=k.clone().applyQuaternion(dir.hero.body.quaternion).add(dir.hero.body.position)
       k.lerp(v,1-ease(1.76,2.29,time))
       let moving=k.applyQuaternion(car.quaternion).add(car.position)
       if(time>3.05&&a.s<148){
         const gate=1-ease(3.71,4.19,time)
         moving.y=min(moving.y,blend(33,a.y+4.32,gate))
       }
       const original=cam.position.clone()
       if(initial.mode===0)position.copy(original.lerp(moving,ease(1.5,1.61,time)))
       else position.copy(original.lerp(moving,ease(1.5,2.252,time)))
       position.lerp(hermite(run,time),ease(3.894,4.741,time))
     }
     if(time<9.148){
       const target=hermite(targets,time)
       const head=relative(car,-.153,.76,.015)
       const aim=head.lerp(target,ease(4.067,5.15,time))
       let orient=look(position,aim)
       if(time<2.43){
         // Ease consistently around the driver's left side. The quaternion
         // has one handedness at 180 degrees even with opposite steer angles.
         const blendIn=ease(1.657,2.252,time)
         const base=cam.quaternion.clone()
         if(initial.mode===0){
           const mid=car.quaternion.clone().multiply(new T.Quaternion().setFromEuler(new T.Euler(-.329,-1.44,-.071,'YXZ')))
           orient=blendIn<.51?base.slerp(mid,blendIn/.51):mid.slerp(orient,(blendIn-.51)/.49)
         }else orient=base.slerp(orient,ease(1.51,2.29,time))
       }
       orientation=orient
       const h=ease(1.67,2.18,time)*(1-ease(2.84,3.66,time))
       fov=blend(cam.fov,62,ease(1.5,2.17,time))-h*15.1-6*ease(6.8,7.97,time)
     }
     if(time>8.263){
       const opener=bal.quaternion.clone().multiply(new T.Quaternion().setFromEuler(new T.Euler(-.235,.43,.003,'YXZ')))
       const vista=look(position,vec(341,37,-182))
       const q=opener.slerp(vista,ease(9.624,11.884,time))
       orientation=!orientation?q:orientation.slerp(q,ease(8.263,9.148,time))
       fov=blend(56,62,ease(8.56,9.49,time))-9*ease(10.5,13.2,time)
     }
     if(cam.aspect<1.21){
       // The helmet already carries the portrait framing. Introduce the
       // matching field of view only as the operator takes over.
       const k=ease(1.5,2.17,time)
       const expand=Math.pow(1.21/Math.max(.412,cam.aspect),.57)
       const wide=360/PI*Math.atan(Math.tan(fov*PI/360)*expand)
       fov=blend(fov,Math.min(106,wide),k)
     }
     const bank=.087*sin(PI*ease(2.29,4.57,time))-.073*sin(PI*ease(4.57,6.957,time))
     cam.quaternion.copy(orientation).multiply(new T.Quaternion().setFromAxisAngle(vec(0,0,1),bank))
     cam.position.copy(position);cam.fov=fov
   }
   cam.near=t<1.795?.005:.032
   cam.updateProjectionMatrix();cam.updateMatrixWorld(true)
   return localT
 }
 return {shoot,reset(){initial=null;last=chapter=-1}}
}
