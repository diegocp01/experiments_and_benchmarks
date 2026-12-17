import * as T from '../vendor/three.module.min.js';
import {motion} from './cast.js';
import {cos,sin,mix,smooth,TAU,mod,PI} from './math.js';

// The drawn skeleton, rather than a full-height stationary box, supplies
// selection capsules. A seated person can still be picked across a table.
const limbs=[[0,1,.211],[1,2,.203],[2,2,.164],[3,5,.101],[4,6,.101],[7,9,.107],[8,10,.107],[9,11,.088],[10,12,.088]];
const steed=[[3,5,.383],[4,6,.383],[1,2,.256],[2,2,.237]];
export function subjectAt(world,ray,far=Infinity){
 const data=world.transforms;
 if(!data)return;
 let selected;
 const l=new T.Vector3(),r=l.clone(),hit=l.clone();
 function joint(out,id,b){
  const k=12*(id*16+b);
  const head=b===2?.099:0;
  out.set(data[k+3]+head*data[k+1],data[k+7]+head*data[k+5],data[k+11]+head*data[k+9]);
 }
 for(let a of world.cast){
  joint(l,a.id,0);
  if(ray.distanceSqToPoint(l)>3.54)continue;
  for(const [i,j,width] of (a.role==='horse'?steed:limbs)){
   joint(l,a.id,i);joint(r,a.id,j);
   const off=ray.distanceSqToSegment(l,r,hit);
   const range=hit.distanceTo(ray.origin);
   const d=range-width;
   if(range<.17||d>=far||off>(width*a.size+Math.min(.065,.004*range))**2)continue;
   far=d;selected=a;
  }
 }
 return selected;
}
// Track the centre of mass and ease the optical axis toward the head as
// the viewer approaches. Keep the horizon stable through the gait cycle.
export function subjectPoint(actor,t,distance){
 const movement=motion(actor,t);
 const [x,y,z]=movement.point;
 const horse=actor.role==='horse',ride=actor.style==='ride';
 const down=actor.style==='sleep',sit=['sit','eat','pray','kneel'].includes(actor.style);
 const face=1-smooth(1.05,3.65,distance);
 const height=horse?1.47+face*.49:ride?2.042+face*.276:down?.21:
  mix(1.046,1.596,face)*actor.size-(sit?.37:0)-.073*movement.walk;
 const forward=horse?.773*face:down?-.594:actor.role==='king'?.156:.073*face;
 return [x+forward*sin(movement.angle),y+height,z+forward*cos(movement.angle)];
}
export function chaseAngle(actor,t,last){
 const {angle}=motion(actor,t);
 return last+mod(angle-last+PI,TAU)-PI;
}
