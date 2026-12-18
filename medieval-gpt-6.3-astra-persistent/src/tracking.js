import * as T from '../vendor/three.module.min.js';
import {warning} from './score.js';
import {motion,humanPose,poseWriter} from './cast.js';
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

// A locked tripod for close portraits. Rehearse a short window of the same
// performance for a damped tilt as he ducks, with no frame-rate dependent
// lag or reliance on the previous (possibly different) shot. The lens
// follows the nearer cornea independently of the camera operator.
export function portrait(world,mark){
 const [x,y,z,pan,tilt,reach]=mark;
 const axis=new T.Vector3(sin(pan)*cos(tilt),sin(tilt),cos(pan)*cos(tilt));
 const target=new T.Vector3(x,y,z),tripod=target.clone().addScaledVector(axis,reach);
 const delta=axis.clone(),anchor=axis.clone(),eyes=axis.clone(),across=axis.clone();
 const distance=a=>Math.hypot(a.p[0]-x,a.p[1]+1.6-y,a.p[2]-z);
 const lead=world.cast.find(a=>(a.role==='king'||a.role==='guard'&&a.style==='watch')&&distance(a)<.42);
 if(!lead)return;
 const actor={...lead,feet:[]},k=actor.id*192+24;
 const data=new Float32Array(k+168),writer=poseWriter(data),lamps=[];
 // Front poles of the two corneas, in the same scale and offset as
 // sculptHead. The eye vertices have zero displacement in all 11 shapes.
 const radius=.906;
 const half=.033470146*1.163*radius*(1+.051*sin(actor.id*16.341));
 const height=.12040835*1.16*radius+.013;
 const depth=(.06212691*1.19+.037)*radius*(1+.038*cos(actor.id*6.477));
 function sample(time){
  const t=mod(time,80),m=motion(actor,t);
  writer.begin(actor,m.point,m.angle);
  humanPose(writer,actor,t,m,warning(t,m.point),lamps);
  lamps.length=0;
  for(let j=0;j<3;j++){
   const i=k+4*j;
   eyes.setComponent(j,data[i+3]+height*data[i+1]+depth*data[i+2]);
   across.setComponent(j,half*data[i]);
  }
 }
 const shift=()=>-eyes.sub(anchor).dot(delta)-Math.abs(across.dot(delta));
 return (t,out,film=false)=>{
  if(film){
   const [x,y,z,a,b]=out;
   sample(t);
   anchor.set(x,y,z);delta.set(sin(a)*cos(b),sin(b),cos(a)*cos(b));
   return shift();
  }
  let drop=0;
  for(let i=-2;i<=2;i++){
   sample(t+i*.084-.025);
   drop+=Math.max(0,y+.013-eyes.y)*(3-Math.abs(i))/9;
  }
  sample(t);
  const follow=.81*drop*smooth(0,.043,drop);
  anchor.copy(target);anchor.y-=follow;
  delta.subVectors(tripod,anchor);
  const r=delta.length();
  delta.divideScalar(r);
  out[0]=x;out[1]=anchor.y;out[2]=z;
  out[3]=Math.atan2(delta.x,delta.z);out[4]=Math.asin(delta.y);out[5]=r;
  return shift();
 };
}

// Circle ahead of the torch. Round the step-to-landing transition with
// a short symmetric filter on the route, independent of the rendered
// frame rate. At either end ease around the post as the runner turns.
export function ascent(actor,t){
 const {p,landing,route}=actor;
 const end=route.length-1-landing;
 let x=0,y=0,z=0,theta=0;
 for(let j=-3;j<=3;j++){
  const {point,tread}=motion(actor,t+j*.104);
  const k=(4-Math.abs(j))/16;
  x+=point[0]*k;y+=point[1]*k;z+=point[2]*k;
  theta+=k*(PI/2+TAU*(Math.max(landing,Math.min(tread,end))-landing)/(end-landing));
 }
 const phase=TAU*(t*actor.trips/80+actor.offset);
 const lead=Math.sin(phase);
 const side=2*smooth(-.436,.436,lead)-1;
 const radius=mix(.686,1.501+.049*side,smooth(.013,.556,Math.abs(lead)));
 const bearing=theta+(.936-.153*side)*side;
 const dx=p[0]+radius*sin(bearing)-x,dz=p[2]+radius*cos(bearing)-z;
 const dy=1.411+.021*side;
 return [x,y+1.319,z,Math.atan2(dx,dz),Math.atan2(dy,Math.hypot(dx,dz)),Math.hypot(dx,dy,dz)];
}

