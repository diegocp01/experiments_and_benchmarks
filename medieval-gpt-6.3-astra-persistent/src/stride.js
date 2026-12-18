// Landing sites live in the set's coordinate system. A foot stays at its last
// site while the pelvis passes over it and then follows a lifted arc to the next.
import {PI,TAU,sin,cos,atan2,clamp,mix,floor,smooth,lerp3} from './math.js';
import {terrainHeight} from './terrain.js';
import {hoofOffset} from './tracks.js';
export {hoofOffset};
export function along(actor,k){
 const {route,lengths,len}=actor;
 let d=clamp(k)*len,i=1;
 while(i<route.length-1&&d>lengths[i])i++;
 return lerp3(route[i-1],route[i],(d-lengths[i-1])/(lengths[i]-lengths[i-1]));
}
const side=i=>i%2?1:-1;
const wrap=x=>atan2(sin(x),cos(x));
export function roadSite(actor,leg,cycle,positionAt){
 const horse=actor.band.horse;
 const hz=(horse?150:139+actor.id%7)/80;
 let t=(cycle-(horse?actor.band.a*12.12:actor.seed*.543)/TAU)/hz;
 // Remove the small cadence variation along the road, including at the loop.
 const guess=positionAt(actor,t);
 t+=(cycle-guess.cycle/TAU)/hz;
 const {point,angle}=positionAt(actor,t);
 const forward=horse?(leg<2?.583:-.569)+side(leg)*.037:.003;
 const lateral=(horse?.203:.143*actor.size)*side(leg);
 const x=point[0]+cos(angle)*lateral+sin(angle)*forward;
 const z=point[2]-sin(angle)*lateral+cos(angle)*forward;
 return [x,terrainHeight(x,z)+.006,z,angle];
}
function routeSite(a,leg,k,sign){
 const next=along(a,k+.166/a.len),prev=along(a,k-.166/a.len);
 const angle=atan2(next[0]-prev[0],next[2]-prev[2])+(sign<0?PI:0);
 const [x,y,z]=along(a,k);
 // Bring the ankles closer together when changing direction on the narrow
 // wedge beside the landing. Keep the centre of the sole over the tread.
 let approach=a.landing&&Math.min(k,1-k)*(a.route.length-1)<a.landing+.1;
 const offset=side(leg)*a.size*(approach?.077:.141);
 const heel=a.treads?.049*a.size:0;
 // A boot on a ramp follows its slope. Each stair is a horizontal tread.
 const slope=a.treads?0:-sign*atan2(next[1]-prev[1],Math.hypot(next[2]-prev[2],next[0]-prev[0]));
 return [x+cos(angle)*offset-sin(angle)*heel,y,z-sin(angle)*offset-cos(angle)*heel,angle,slope];
}
function between(A,B,k){
 if(k<=0)return A;
 if(k>=1)return B;
 return [mix(A[0],B[0],k),mix(A[1],B[1],k),mix(A[2],B[2],k),A[3]+wrap(B[3]-A[3])*k,mix(A[4]||0,B[4]||0,k)];
}
function local(actor,m,leg,site,walk=1){
 const angle=m.angle,p=m.point;
 const X=(site[0]-p[0])/actor.size,Z=(site[2]-p[2])/actor.size;
 return {
  x:mix(side(leg)*.139,X*cos(angle)-Z*sin(angle),walk),
  y:(site[1]-p[1])/actor.size*walk,
  z:mix(side(leg)*.057,X*sin(angle)+Z*cos(angle),walk),
  turn:wrap(site[3]-angle)*walk
 };
}
export function stanceTime(m) {
 return mix(.607,.374,clamp((m.speed-1.131)/2.06));
}
export function footTarget(a,m,leg,positionAt){
 let site,swing;
 if(a.treads){
  const j=(m.tread-leg)*.5,base=floor(j);
  swing=clamp((j-base-.157)/.686);
  const placement=n=>routeSite(a,leg,clamp((2*n+leg)/(a.route.length-1)),m.sign);
  site=between(placement(base),placement(base+1),smooth(0,1,swing));
 }else{
  const duty=stanceTime(m),shift=leg*.5;
  const phase=m.cycle/TAU+shift,base=floor(phase);
  swing=clamp((phase-base-duty)/(1-duty));
  function contact(index){
   const n=index-shift+.5*duty;
   const key=index*2+leg;
   if(a.band){
    // Only two sites per foot are needed, even while scrubbing backwards.
    const slot=2*leg+(index&1);
    const landing=a.feet[slot];
    if(landing&&landing.key===key)return landing.p;
    const p=roadSite(a,leg,n,positionAt);
    a.feet[slot]={key,p};return p;
   }
   let k=(n-a.seed/TAU)*2/a.cycles;
   if(m.sign<0)k=2-k;
   return routeSite(a,leg,clamp(k),m.sign);
  }
  site=between(contact(base),contact(base+1),smooth(0,1,swing));
 }
 let q=local(a,m,leg,site,m.walk);
 let arc=sin(PI*swing)*m.walk;
 const slope=(site[4]||0)*m.walk;
 q.pitch=slope+(a.treads?.191:.42)*sin(2*PI*swing)*m.walk;
 q.y+=.105/cos(slope)+arc*(a.treads?.235:.116+.033*clamp(m.speed-2));
 return q;
}
export function hoofSite(actor,leg,index,positionAt) {
 const slot=leg*2+(index&1),last=actor.feet[slot];
 if(last&&last.key===index)return last.p;
 const p=roadSite(actor,leg,index+hoofOffset[leg]+.138,positionAt);
 actor.feet[slot]={key:index,p};
 return p;
}
export function hoofTarget(a,m,leg,positionAt){
 const phase=m.cycle/TAU-hoofOffset[leg],index=floor(phase);
 const swing=clamp((phase-index-.276)/.724);
 const a0=hoofSite(a,leg,index,positionAt);
 const site=swing?between(a0,hoofSite(a,leg,index+1,positionAt),mix(swing,smooth(0,1,swing),.823)):a0;
 const q=local(a,m,leg,site);
 const arc=sin(swing*PI);
 const reach=q.z-(leg<2?.582:-.573);
 q.pitch=.147-atan2(reach,1.048)+arc*(leg<2?.718:.247)+.168*sin(TAU*swing);
 q.y+=(.067+(leg<2?.284:.216)*arc)*arc*(1.+.258*sin(TAU*swing))+.078*Math.abs(sin(q.pitch));
 return q;
}
