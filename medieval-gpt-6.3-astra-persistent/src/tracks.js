// A continuous field road bends around the bridge approach. Convert normalised
// time to arc length to keep horses, feet and the tracking camera together.
import {sin,cos,atan2,hypot,abs,TAU,smooth,mod,mix,floor} from './math.js';
export function bridgeDetour(a) {
 const delta=abs(atan2(sin(a-.814),cos(a-.814)));
 return 4.356*smooth(.215,.066,delta);
}
export function trailRadius(a,lane=0) {
 const detour=bridgeDetour(a);
 const frontage=smooth(.67,.47,abs(atan2(sin(a),cos(a))));
 return 35.762-.364*sin(a*7)+lane+detour-frontage*smooth(1.43,2.36,lane)*.271;
}
export function lanePosition(a,lane){
 const f=trailRadius(a,lane);
 return [f/.78*sin(a),f*cos(a)];
}
function profile(lane) {
 const n=3072;
 let p=lanePosition(0,lane),d=[0];
 for(let i=1;i<=n;i++){
  const q=lanePosition(i*TAU/n,lane);
  d.push(d[i-1]+hypot(p[0]-q[0],p[1]-q[1]));p=q;
 }
 const table=new Float32Array(n+1);
 let j=0;
 for(let i=0;i<=n;i++){
  const v=d[n]*i/n;
  while(j<n-1&&d[j+1]<v)j++;
  table[i]=(j+(v-d[j])/(d[j+1]-d[j]))*TAU/n;
 }
 return {
  length:d[n],
  angle(t){
   const f=mod(t,TAU)*n/TAU,i=floor(f);
   return mix(table[i],table[i+1],f-i);
  }
 };
}
export const footRoad=profile(0),bridleRoad=profile(2.681);
export const cavalryAngles=[-1.194,.091,1.928,3.14159],riderGap=.0821;
export const leadHorse=cavalryAngles[0]-riderGap*2;

// One gait clock drives leg articulation, dust, and the two audio perspectives.
export const hoofOffset=[.402,.539,0,.171];
export const gallopPhase=(t,a,theta=bridleRoad.angle(a-t*TAU/40))=>t*TAU*150/80+a*12.12+.461*sin(theta*2);
export function hoofBeats(a) {
 const schedule=[];
 for(let leg=0;leg<4;leg++){
  for(let i=0;i<75;i++){
   const target=(i+hoofOffset[leg])*TAU;
   let t=(target-a*12.12)/(TAU*1.875);
   for(let k=0;k<5;k++)t+=(target-gallopPhase(t,a))/(TAU*1.875);
   schedule.push({t:mod(t,40),leg});
  }
 }
 return schedule.sort((a,b)=>a.t-b.t);
}
