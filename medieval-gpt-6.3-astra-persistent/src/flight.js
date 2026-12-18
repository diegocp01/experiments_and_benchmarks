import {arc,shots,relative} from './score.js';
import {mod,loop,clamp,mix,smooth,atan2} from './math.js';

// Cross from battery to battery in the quiet interval between a landing
// and the next release. Angles are offsets from the actual line of fire.
// The first setup deliberately spans the end and start of the siege.
export const flights=[
 // cut, shot, azimuth on release, at the apex, and on impact
 [2.966,3,1.22,.93,.343],
 [11.619,6,-1.315,-.816,-.422],
 [19.118,9,.933,-.849,-.467],
 [27.053,13,-1.09,-.917,-.688],
 [34.544,15,1.194,1.127,.445],
 [40.278,18,-1.277,-.852,.061],
 [47.769,24,1.17,.914,.161],
 [56.691,31,.654,.545,.172],
 [63.883,39,-1.197,-.821,-.538],
 [70.235,43,-1.083,-.959,-.088],
 [75.774,0,.965,.885,-.13]
];
// Rounded clamp. The camera only borrows part of the stone's speed on
// release, and eases out of the fall as the masonry fills the image.
const roll=(x,k)=>x< -k?0:x>k?x:(x+k)**2/(4*k);
export function inFlight(time){
 const t=mod(time,loop);
 const [,id,start,high,end]=flights.findLast(f=>t>=f[0])||flights.at(-1);
 const e=shots[id],age=relative(t,e.launch),T=e.flight,after=age-T;
 const [x,y,z]=e.source;
 const bearing=atan2(x-e.to[0],z-e.to[2]);
 const travel=roll(age,.289)-roll(after,.482);
 const p=arc(e,e.source,travel);
 const u=clamp(age/T),fly=smooth(-.16,.474,age/T),arrival=smooth(.527,1.031,u);
 const watch=smooth(-.487,2.294,after);
 const angle=bearing+mix(mix(start,high,fly),end,arrival)+.082*watch;
 const rise=smooth(-.029,.354,u);
 const bank=id===3||id===13;
 const finish=id===13||id===18?.601:e.water?.584:.386;
 const pitch=mix(mix(bank?.432:.271,.094,rise),finish,smooth(.388,.931,u))-.053*watch;
 const distance=mix(mix(11.824,4.843,smooth(.009,.437,u)),e.water?12.932:14.91,arrival)+1.64*watch;
 const anticipation=1.-smooth(-.183,.393,age);
 p[1]+=(e.from<2?.223:-1.517)*anticipation+watch*(e.water?1.211:.531);
 return [...p,angle,pitch,distance];
}
