// Replay cameras are functions of the sampled race state. No hidden smoothing
// history, so a paused frame has identical framing after a seek or reverse cut.
import {sample,wrap,diff,L} from './track.js';
import {at,pos} from './world/mesh.js';

const {sin,cos,abs,min,max,atan,PI}=Math;
const clamp=(x,a,b)=>min(b,max(a,x));
function smooth(a,b,x){
  const u=clamp((x-a)/(b-a),0,1);
  return u*u*(3-2*u);
}
const degrees=360/PI;

function chase(c,t,aim,local){
  const speed=smooth(10,82,c.v),steer=clamp(c.yaw,-.2,.2);
  const inside=smooth(.112,.43,c.d*sample(c.s-3.19).k);
  const road=sample(c.s-6.43-.52*speed-1.91*inside);
  const d=clamp(.915*c.d-2.04*steer,-road.half+1.09,road.half-1.09);
  const heave=clamp(.49*c.ride-.017*(c.kerb||0),-.041,.043);
  const eye=at(road,d,2.01+.41*speed+heave);
  const target=pos(c.s+3.47+.57*speed,c.d*.825,.54);
  target.lerp(local(0,.48,-2.32),.27);
  aim(eye,target,51.5+5.8*speed);
}

// Cable and FPV path. The flight altitude tucks under the bridge chords,
// retaining the actual grade inside the tunnel and across both portals.
const bridges=[-4,137,322,647,853,1132,1525,1950,2041,2291,2502,2683,2806,2980,3091];
const flight=[
  // Road station, follow distance, normalized lateral boom, height, lens FOV.
  [0,10.8,-.79,3.62,43],[113,13.6,-.39,5.62,39],[195,9.1,.72,3.08,46],
  [234,6.36,.96,1.64,51],[324,8.35,-.79,2.95,53],[484,13.7,-.54,7.76,42],
  [616,8.75,.73,3.18,46],[700,7.41,.88,2.34,48],[792,10.31,-.69,6.85,44],
  [881,12.9,.66,7.36,41],[928,6.82,.95,2.27,52],[1021,10.73,-.93,7.92,45],
  [1120,9.23,-.79,4.26,48],[1156,6.41,.91,2.46,53],[1235,13.25,.63,6.83,42],
  [1277,7.02,.98,4.65,48],[1311,6.22,-.65,1.63,52],[1362,7.95,.81,5.14,47],
  [1435,10.77,-.85,6.63,42],[1487,6.49,.93,1.33,54],[1555,10.71,.6,3.61,40],
  [1702,7.31,-.87,1.76,49],[1861,13.6,-.55,3.61,39],[1970,7.32,.97,1.25,53],
  [2068,10.3,.48,3.58,45],[2124,7.67,-.95,5.53,53],[2168,7.14,.6,2.54,54],
  [2282,13.62,.88,5.72,37],[2370,9.23,-.87,4.22,42],[2424,7.52,-.93,1.91,47],
  [2529,11.3,.97,4.45,42],[2594,7.9,.45,2.97,52],[2688,8.97,-.91,3.73,46],
  [2733,10.86,.31,7.77,43],[2779,7.34,.93,3.23,49],[2876,9.78,-.79,2.29,44],
  [2940,7.81,-.91,6.71,49],[2994,7.16,.7,2.97,49],[3065,11.41,-.27,6.26,42],
  [3172,7.74,.94,1.17,55],[3260,8.34,.28,3.75,48]
];
function drone(c,t,aim,local){
  const s=wrap(c.s);
  let i=0;
  while(i+1<flight.length&&s>=flight[i+1][0])i++;
  const a=flight[i],b=flight[i+1]||flight[0];
  const u=smooth(a[0],b[0]||L,s);
  const blend=j=>a[j]+(b[j]-a[j])*u;
  const back=blend(1),side=blend(2);
  const eyeS=c.s-back,road=sample(eyeS);
  const d=clamp((road.half-1.16)*side+c.d*(.55-.36*abs(side))+.061*sin(.81*t),-road.half+1.43,road.half-1.43);
  let gap=road.tunnel?0:1e4;
  for(const bridge of bridges)gap=min(gap,abs(diff(eyeS,bridge)));
  const limit=3.87+5.82*smooth(8,61,gap);
  const height=min(blend(3)+.061*cos(t*1.28),limit);
  const lens=blend(4)+.37*sin(.43*t);
  const eye=at(road,d,height);
  const look=pos(c.s+1.21,c.d*.891,.68);
  look.lerp(local(0,.67,-1.2),.44);
  aim(eye,look,lens);
}

// Fixed positions around the circuit. Each entry gives the cut point,
// mounting station, lateral offset and height above the road, all in metres.
export const tripods=[
  [-42,84,-5.463,2.61],[66,168,-5.441,4.72],[156,138,5.41,1.54],
  [210,222,-7.068,18.4],[288,414,4.651,2.61],[399,384,-4.464,4.72],
  [510,636,-5.104,2.61],[618,732,5.203,4.72],[720,774,5.406,2.61],
  [765,810,5.044,4.72],[798,786,5.406,2.61],[840,912,-5.664,4.72],
  [903,930,-7.158,12.6],[1020,1146,-5.604,2.61],[1134,1157,-7.396,18.4],
  [1206,1254,-5.657,8.64],[1269,1284,4.59,4.44,9.43,.08,.127,.245],[1299,1314,-5.393,8.64],
  [1353,1344,-4.665,4.72],[1368,1428,-4.543,2.61],[1419,1446,-5.765,18.4],
  [1461,1560,-4.748,3.35],[1542,1530,-4.491,4.72],[1656,1752,-4.897,2.61],
  [1734,1836,-4.591,4.72],[1818,1800,-4.863,2.61],[1926,2052,-5.666,4.6],
  [2040,2118,6.686,18.4],[2127,2142,-5.828,12.6],[2169,2256,4.561,2.61],
  [2241,2352,-4.555,4.72],[2340,2406,4.701,2.61],[2397,2388,4.588,4.72],
  [2445,2520,4.503,2.61],[2505,2562,6,9.8,21.6,.026,.256,.412],[2550,2604,-4.554,1.54],
  [2595,2668,2.85,10.45,21.8,.026,.267,.439],[2645,2630,-4.1,3.3],
  [2696,2719,5.84,21],[2749,2814,4.562,2.61],
  [2799,2874,4.471,4.72],[2862,2850,4.575,2.61],[2913,2934,-6.803,18.4],
  [2949,2994,-5.037,2.61],[2985,2976,-5.14,2.61],[3021,3030,5.042,17],
  [3108,3204,-5.653,3.9],[3189,3312,-5.56,2.61]
];
function select(table,s){
  const x=wrap(s-table[0][0])+table[0][0];
  let i=0;
  while(i+1<table.length&&x>=table[i+1][0])i++;
  return table[i];
}

function compose(c,m,aim,eye,span,lead,lift,pan=0,mount=null,side=0){
  const p=sample(c.s);
  const target=m.position.clone();target.y+=.527;
  const x=eye.x-target.x,y=eye.y-target.y,z=eye.z-target.z;
  const w=max(.001,Math.hypot(x,z)),distance=Math.hypot(w,y);
  const angle=abs(y/distance);
  const up=eye.clone().set(0,1,0);
  if(mount){
    // A crane's tilt axis is fixed to its base, avoiding the violent
    // world-up yaw flip of a gimbal looking almost vertically downward.
    const tilt=-Math.sign(side)*.95*smooth(.38,.835,angle);
    up.x=mount.rx*tilt;up.z=mount.rz*tilt;
  }
  const back=eye.clone().sub(target).normalize();
  const right=up.clone().cross(back).normalize();
  const above=back.clone().cross(right);
  const transverse=(p.tx*right.x+p.tz*right.z);
  const a=clamp(abs(transverse),0,1);
  const height=span||4.31+a*2.83+angle*1.81+.0182*distance;
  const frame=smooth(3.9,8.65,distance);
  const shift=((lead??.144)*transverse+pan)*height*frame,raise=height*(lift??.069)*frame;
  target.addScaledVector(right,shift).addScaledVector(above,raise);
  aim(eye,target,clamp(degrees*atan(height*.5/distance),3.12,73),up);
}
function television(c,t,m,aim){
  const [,station,d,h,span,lead,lift,pan]=select(tripods,c.s);
  const mount=sample(station);
  // Open the lens as the field clears the bridge at Massenet. The
  // outside camera keeps the whole front rank and the Casino clock in
  // the same shot, then picks up the leading car through the right hander.
  if(station===912){
    const phase=wrap(c.s),aperture=smooth(845,867,phase)
    const eye=at(mount,d,h),r=eye.distanceTo(m.position)
    const width=7.12+aperture*(Math.max(13.9,.726*r)-7.12)
    return compose(c,m,aim,eye,width,.12,.068+aperture*.132,-.321*aperture,null,d)
  }
  compose(c,m,aim,at(mount,d,h),span,lead,lift,pan,h>3?mount:null,d);
}

// A broad flight line filters out steering twitches and the switchback in
// the streets below. Bearings are geographical, independent of vehicle yaw.
export function airBase(s){
  const a=pos(s),b=pos(s-17),c=pos(s+17),d=pos(s-38),e=pos(s+38);
  return a.multiplyScalar(.36).addScaledVector(b,.224).addScaledVector(c,.224)
    .addScaledVector(d,.096).addScaledVector(e,.096);
}
export function airMount(center,bearing,ratio,h){
  const a=bearing*PI/180;
  const eye=center.clone();
  eye.x+=h*ratio*sin(a);eye.z+=h*ratio*cos(a);eye.y+=h;
  return eye;
}
// The view changes sides as the subject passes under a solid sign. Near
// overhanging pine canopies, the operator backs away from the racing line
// laterally so even the outside lane remains in the gap above the road.
// Station, azimuth, horizontal/vertical range, height, parallax, span.
export const airShots=[
  [-1370,105,.74,91,.032,30],[-1293,300,.42,107,.032,39],[-1160,105,.93,91,0,33],
  [-1043,285,.26,107,0,40],[-929,165,1.13,79,.032,35],[-830,195,.58,91,.032,53],
  [-654,330,.26,107,0,39],[-533,45,.58,91,0,48],[-441.4,50,1.47,79,.067,28],
  [-409,75,.26,107,0,39],
  [-358,255,.74,91,.032,27],[-309,30,1.43,79,.067,51],[-241,15,.26,107,.067,44],
  [-99,0,.74,91,.032,34],[-1,15,.26,107,.067,39],[136,165,.74,91,.032,35],
  [224,285,.74,91,.032,29],[319,105,.74,91,0,48],[464,270,.42,107,0,35],
  [647,135,.42,107,.032,36],[765,0,.42,107,.032,39],[853,270,.26,107,0,47],
  [987,330,.93,91,.032,42],[1135,195,.42,107,.032,27],[1187,30,.58,91,.032,38],
  [1266,15,.26,107,0,45],[1347,300,.26,107,0,33],[1439,210,.42,107,.032,42]
];
function helicopter(c,t,m,aim){
  const s=wrap(c.s);
  if(s>=1511&&s<1967){
    // The aerial feed relays an interior cable shot until the exit opens.
    const rail=sample(c.s-17.61);
    const eye=at(rail,rail.half*.46,4.11);
    return compose(c,m,aim,eye,9.43,.15,.103);
  }
  const [start,bearing,ratio,height,parallax,span]=select(airShots,s);
  const eye=airMount(airBase(s),bearing,ratio,height),p=sample(c.s);
  eye.x-=p.rx*c.d*height*parallax;eye.z-=p.rz*c.d*height*parallax;
  const zoom=1.045-.095*smooth(0,112,diff(s,start));
  return compose(c,m,aim,eye,span*zoom,.139,.093+.008*sin(t*.57));
}
export function coverage(mode,c,t,m,aim,local){
  if(mode===2)return chase(c,t,aim,local);
  if(mode===8)return drone(c,t,aim,local);
  if(mode===6)return television(c,t,m,aim);
  return helicopter(c,t,m,aim);
}
