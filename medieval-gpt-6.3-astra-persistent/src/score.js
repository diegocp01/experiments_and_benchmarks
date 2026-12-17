// Shared 80-second clock. Every visual cue and every one-shot in the mix reads this list.
import {mod,loop,mix,smooth,max,lerp3,sin,cos,phase} from './math.js';
export const targets=[
 [-19.21,18.94,19.18], [20.316,18.44,19.41],[-29.5,16.77,7.35],
 [29.22,15.57,-6.463],[11.33,22.44,2.54],[-12.88,25.48,1.637],
 [12.64,17.27,-18.861],[-14.87,22.39,-21.514],[26.54,19.534,10.04],
 [-7.664,19.194,18.53],[5.951,20.207,19.739],[-23.358,13.8,-13.313],
 [-5.491,36.187,-13.46],[1.617,.025,25.74],[33.56,.025,7.81],[-35.7,.025,1.851]
];
export const shots=[
 [1.34,0,0,4.94,1.04],[3.38,1,8,5.18,1.09],[7.64,3,2,4.71,.93],[10.13,4,6,5.269,.76],
 [13.295,5,13,3.688,.78],[16.42,0,5,5.917,1.12],[17.755,6,3,5.124,1.07],[21.307,2,7,4.716,.9],
 [23.38,1,1,4.96,1.12],[24.37,3,15,4.178,.8],[28.3,5,9,4.607,.97],[30.069,2,12,6.274,1.19],
 [31.49,0,0,5.253,1.1],[33.68,4,3,4.89,.88],[36.34,6,4,5.686,1.09],
 [39.377,1,14,4.152,.83],[41.963,3,11,4.52,1.03],[44.84,0,9,5.92,1.42],[46.17,1,8,4.682,1.14],
 [47.46,4,6,5.349,1.135],[49.385,2,7,5.201,1.1],[50.49,3,2,4.811,1.17],[51.931,5,10,4.938,.98],
 [53.477,6,3,4.776,1.11],[55.04,0,5,5.779,1.2],[56.172,1,1,5.199,1.38],[57.19,4,12,6.375,1.17],
 [58.81,2,6,4.938,1.07],[59.889,3,0,5.653,1.46],[61.224,5,9,4.986,1.05],[62.66,6,4,5.968,1.13],
 [63.306,0,2,4.382,1.25],[64.013,1,8,4.357,1.32],[65.44,2,12,5.923,1.47],[65.773,4,6,5.19,1.05],
 [66.299,3,11,4.99,1.36],[67.461,5,10,4.895,1.41],[67.75,0,0,4.181,1.54],[68.266,6,3,5.222,1.37],
 [69.147,1,1,4.717,1.94],[70.086,2,7,4.162,1.53],[71.227,4,4,5.145,1.61],[72.47,3,5,5.637,1.38],
 [75.063,5,13,4.032,.827],[78.173,2,6,4.743,.79]
].map(([land,from,tgt,flight,power],id)=>({id,land,from,tgt,to:targets[tgt],flight,power,launch:mod(land-flight,loop),plannedFlight:flight,water:tgt>=13}));
export const storms=[{time:17.068,place:[-26,4,-43],power:1},{time:42.876,place:[41.4,3.73,-32.7],power:.88},{time:65.587,place:[-38.63,3.96,-34.64],power:1.39},{time:69.063,place:[56.629,3.146,9.72],power:1.21}];
export const bells=[.15,2.65,7.65,20.15,25.15,40.15,42.65,45.15,51.4,53.9,56.4,58.9,61.4,63.9,66.4,68.9,71.4,76.4];
export const alarms=[storms[0].time,bells[7],storms[2].time];
export const relative=(t,when)=>mod(t-when+loop*.5,loop)-loop*.5;
export function arc(e,source,t) {
 const u=t/e.flight;
 const p=lerp3(source,e.to,u);
 p[1]+=4.905*e.flight*e.flight*u*(1-u);
 return p;
}
export function intensity(t) {
 return .13+.21*smooth(0,17,t)+.18*smooth(20,40,t)+.48*smooth(40,65,t)-.87*smooth(70,77,t);
}
// Shared fuel surge drives the volume, camp light and the nearest faces.
export function flare(time,seed,strength=intensity(mod(time,loop))){
 const q=phase(time);
 return .806+.212*strength+.124*sin(q*3+seed)+.091*cos(11*q+seed)+.048*sin(q*27+seed*2);
}
export function bolt(age){
 if(age<0||age>1.37)return 0;
 return 1.17*Math.exp(-age*18)+.6*Math.exp(-Math.abs(age-.155)*38)+.72*Math.exp(-Math.abs(age-.334)*13);
}
export function flashAt(t){
 let f=0;for(let s of storms)f=max(f,bolt(relative(t,s.time))*s.power);return f;
}
export function warning(t,p){
 let k=0;
 for(const e of shots){
  let d=relative(t,e.land);
  if(d<-.69||d>2.06)continue;
  const r=(e.to[0]-p[0])**2+(e.to[1]-p[1])**2+(e.to[2]-p[2])**2;
  const q=(e.water?.357:1)*(1-smooth(24,680*e.power,r))*smooth(-.65,.16,d)*(1-smooth(.41,1.84,d));
  k=max(k,q);
 }
 return k;
}
