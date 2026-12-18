// Positions relative to the map, with a shared blocking plan for the actors,
// the brass counter and its sounds. The king's right index finger guides the
// counter by its cap. The weight stays on the parchment throughout the slide.
import {sin,cos,smooth,mod,mix,atan2,clamp,loop} from './math.js';

export const court=[
 ['king',0,-1.713,0],['noble',-1.66,-1.765,.59],['guard',-2.983,-.667,1.06],
 ['bishop',1.74,-1.691,-.45],['noble',2.95,.031,-1.5],['guard',-2.81,1.17,2.0],
 ['noble',1.263,1.732,-2.71]
];
// The first speaker has the floor until the following cue. A small overlap
// lets voices die away while the listeners turn toward the next person.
const debate=[
 [-2.1,3],[1.5,4],[5.1,0],[8.9,1],[12.4,6],[15.7,0],[19.3,4],[21.8,1],
 [23.9,0],[27.96,6],[32.4,3],[36.7,0],[40.1,4],[42.72,1],[46.29,3],
 [49.54,0],[53.53,6],[57.16,1],[60.1,0],[63.27,4],[65.65,3],[69.58,0],
 [73.9,6],[77.9,3],[81.5,4]
];
export const moves=[
 // Start, duration, transverse and longitudinal distances from the king.
 [6.34,.86,.344,.812],[25.43,.752,.091,.884],
 [50.31,.964,.296,.891],[70.51,.693,.147,.796]
];
const rest={x:moves.at(-1)[2],z:moves.at(-1)[3],reach:0,lift:0,slide:0};
export function playCounter(time) {
 let t=mod(time,loop),prev=rest;
 for(const [start,span,x,z] of moves){
  const age=t-start;
  if(age<-.86)break;
  const slide=smooth(0,span,age);
  const reach=smooth(-.86,-.147,age)*(1-smooth(span+.142,span+.87,age));
  const lift=smooth(-.54,-.263,age)*(1-smooth(-.236,-.015,age))
    +smooth(span+.039,span+.221,age)*(1-smooth(span+.294,span+.61,age));
  prev={x:mix(prev.x,x,slide),z:mix(prev.z,z,slide),reach,lift,slide};
 }
 return prev;
}
export function counsel(a,time){
 const seat=a.court;
 const [,x,z,azimuth]=court[seat];
 const lag=.064+.093*(1+sin(a.seed*13));
 const t=mod(time-lag,loop);
 const j=debate.findLastIndex(([start])=>t>=start);
 const [start,speaker]=debate[j],until=debate[j+1][0];
 const [,sx,sz]=court[speaker===seat?debate[j+1][1]:speaker];
 const direction=atan2(sx-x,sz-z)-azimuth;
 const glance=clamp(atan2(sin(direction),cos(direction)),-1.156,1.156);
 const rising=smooth(start,start+.418,t),falling=1-smooth(until-.453,until,t);
 const listening=rising*falling;
 const speaking=speaker===seat?listening:0;
 const observe=playCounter(time-lag);
 const angle=atan2(observe.x-x,observe.z+court[0][2]-z)-azimuth;
 const focus=observe.reach*(1-smooth(.871,1.,observe.slide)*.17);
 const look=mix(glance*listening,atan2(sin(angle),cos(angle)),focus);
 return {look,attention:mix(listening,0,focus),speaking,focus,peerX:sx-x,peerZ:sz-z};
}
export const indexContact=[.0005347,-.164874,.0335022];
export function decreeHand(size,t) {
 const {x,z,reach,lift}=playCounter(t);
 const angle=-.61;
 // Lowest point on the extended finger pad in the angled wrist frame.
 const [u,v,w]=indexContact;
 const y=(.946+.17+.00007)/size-(v*cos(angle)-w*sin(angle));
 return {reach,lift,x:x/size-u,y:y+.108*lift,z:z/size-(v*sin(angle)+w*cos(angle)),angle};
}
