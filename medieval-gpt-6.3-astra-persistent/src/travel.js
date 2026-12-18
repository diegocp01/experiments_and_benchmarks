import {atan2,hypot,clamp,sin,cos,mix,mod,PI,TAU,smooth} from './math.js';
import {observerChamber} from './section.js';

// World-space camera keys. The eye, level pan, tilt and focus distance
// remain independent, so pulling back doesn't swing a long orbit boom
// through the building. The other channels are field of view, iris, near
// clipping distance and the subject's offset from the focal plane.
const key=(x,y,z,pan,tilt,r,fov=52)=>[x,y,z,pan,tilt,r,fov,4,.13,0];
const turn=(a,b)=>mod(b-a+PI,TAU)-PI;
const distance=(a,b)=>hypot(a[0]-b[0],a[1]-b[1],a[2]-b[2]);
const bearing=p=>atan2(p[0],p[2]);
const radius=p=>hypot(p[0],p[2]);

// Centres of the south windows and of the two bays above the inner ward.
// The wall opens locally for the approaching lens, leaving the surrounding
// facade, floor and roof in frame as references for the next room.
const windows=[
 [-4.7,15.52,20.36],[9.4,15.52,20.36],
 [-4.7,9.71,20.36],[4.7,9.71,20.36],[9.4,9.71,20.36],
 [3.65,3.91,20.36],null,[-4.42,23.19,1.28],[2.43,23.19,1.28]
];
function entrance(room,p){
 if(room===6)return [key(-11.56,24.5,18.05,.17,1.26,6,61),key(-11,29,31,-.22,.58,23)];
 if(room===9)return [key(0,-4.11,40.12,0,.08,6),key(0,2,40.22,0,1.18,6,64),key(0,12,43,0,.52,23)];
 if(room<0)return [];
 const [x,y,z]=windows[room];
 const pan=room===1?.38:room===4?-.2:room===0?-.095:0;
 const path=[];
 // Establish the space above the chart before pushing in to a portrait.
 if(room===0&&p[2]<18)path.push(key(-4.84,15.27,18.77,-.115,.181,4.43,46));
 if(room===1)path.push(key(10.26,15.27,18.23,.76,.26,4.77,55));
 // Clear the stable window before sliding east behind the horse.
 if(room===4)path.push(key(9.67,9.54,19.05,-.39,.204,3.66,56));
 if(room===7&&turn(0,p[3])>1)path.push(key(-4.59,22.55,-1.67,.79,.33,2.57,59));
 path.push(key(x,y,z+1.23,pan,.14,6.9,53));
 if(room>=7)path.push(key(x,24.97,9.86,0,.19,13),key(x,29.5,30,.08,.246,32));
 else path.push(key(x+.82,y+2.88,33,.06,.186,18.28,48));
 return path;
}
function area(p){
 const [x,y,z]=p;
 const room=observerChamber(x,y,z);
 if(room>=0)return room;
 if(y<18&&y>=7&&z>1&&z<=9.63&&Math.abs(x)<18)return 'lane';
 if(y<14&&y>6&&x>19&&x<31&&z>=10&&z<21)return 'gate';
 if(y>=14&&y<25&&x>23&&x<31&&z>8&&z<16)return 'guard';
 if(y>=24&&Math.abs(x)<6&&z>2&&z<11)return 'bell';
 if(y<23&&x< -16&&x> -27&&z>6&&z<18)return 'wall';
 return -1;
}
// Move along the raised portcullis and out over the drawbridge. Stay on
// the same side of each tower as the subject until clear of the stone.
function outside(room,p){
 switch(room){
  case 'gate':return [key(28.55,10.7,18.59,.795,.123,7),key(35.3,13.74,26.9,.81,.207,17)];
  case 'guard':return [key(34,25,18,1.003,.32,12),key(38,25.7,25,.9,.26,24)];
  case 'wall':return [key(-24,26.8,19.4,-.85,.59,23),key(-30,26,29,-.79,.41,33)];
  case 'lane':return [key(10.9,16,5.88,1.43,.705,13,61),key(11.35,26.42,8.12,.98,.79,24),key(12.47,30,31,.38,.45,34)];
  case 'bell':return [key(2.66,31.67,16,.19,.03,16),key(5.4,32.17,32,.2,.2,35)];
  default:return entrance(room,p);
 }
}
// Common floors connect through the actual arches in the dividing walls.
function interior(a,b){
 if(a===b&&a!==-1)return [];
 if(a==='lane'&&b==='gate'||b==='lane'&&a==='gate'){
  const arch=[key(17.8,10.2,7.92,1.09,.124,8.8,58),key(23.9,10.06,13.95,.82,.048,7,61)];
  return a==='lane'?arch:arch.reverse();
 }
 if(!Number.isInteger(a)||!Number.isInteger(b))return null;
 const lo=Math.min(a,b),hi=Math.max(a,b);
 if(lo<0||!(hi===1||lo>=2&&hi<=4))return null;
 const path=[],y=hi===1?14.91:9.58;
 if(lo===0)path.push(key(-1.56,15.15,15.21,1.36,.238,3.59,57));
 for(let i=lo;i<hi;i++)path.push(key(i===3?7.4:1.07,y,14.85,1.577,.109,6.33,59));
 if(hi===1)path.push(key(5.72,15.18,15.42,1.553,.202,6.27,55));
 return a<b?path:path.reverse();
}
function around(a,b){
 const arc=turn(bearing(a),bearing(b));
 const marks=[];
 // Stay over open country on a change of side, including north to south.
 const n=Math.ceil(Math.abs(arc)/1.07);
 for(let i=1;i<n;i++){
  const f=i/n,yaw=bearing(a)+arc*f;
  const r=Math.max(43,mix(radius(a),radius(b),f));
  const y=Math.max(22,mix(a[1],b[1],f));
  marks.push(key(r*sin(yaw),y,r*cos(yaw),yaw,atan2(y-14,r),r,49));
 }
 return marks;
}
function route(from,to,a,b){
 const direct=interior(a,b);
 if(direct)return direct;
 const exit=outside(a,from),entry=outside(b,to);
 if(windows[a]&&windows[b]&&windows[a][2]===windows[b][2]){
  // A change of storey needs only a short pullback to see both windows.
  const upper=a>=7;
  if(upper){exit.pop();entry.pop()}
  const left=exit.pop(),right=entry.pop();
  const midpoint=key((left[0]+right[0])*.5,(left[1]+right[1])*.5,upper?9.86:30,0,.16,upper?12:16);
  return [...exit,midpoint,...entry.reverse()];
 }
 const start=exit.at(-1)||from,end=entry.at(-1)||to;
 const middle=around(start,end);
 return [...exit,...middle,...entry.reverse()];
}

// Nonuniform cubic Hermite interpolation with bounded slopes. Zero
// velocities at the two endpoints, matching derivatives at every join.
// At a switchback only the reversing channel slows to zero.
function tangent(u,v){
 return u*v>0?2*u*v/(u+v):0;
}
function cost(a,b){
 const angle=hypot(turn(a[3],b[3]),a[4]-b[4]);
 const size=Math.min(a[5],b[5]);
 return .19+.16*Math.sqrt(distance(a,b))+.39*angle+.006*Math.abs(a[6]-b[6])+.09*Math.log1p(distance(a,b)/Math.max(1,size));
}
export function journey(from,to,seconds,previous=[]){
 // Redirecting while crossing a window must retain that same opening
 // until the lens clears its frame, even just outside the room bounds.
 const crossing=previous.find(i=>windows[i]&&Math.abs(from[2]-windows[i][2])<2.7&&
  hypot(from[0]-windows[i][0],from[1]-windows[i][1])<2.1);
 const a=crossing??area(from),b=area(to);
 const keys=[from,...route(from,to,a,b),to].map(k=>k.slice());
 const times=[0],end=keys.length-1;
 for(let j=1;j<=end;j++){
  const a=keys[j-1],b=keys[j];
  b[3]=a[3]+turn(a[3],b[3]);
  times.push(times[j-1]+cost(a,b));
 }
 const total=times[end],duration=seconds??clamp(total+.34,1.05,5.9);
 function sample(seconds,live=to){
  if(seconds<=0)return from;
  if(seconds>=duration)return live;
  const t=total*seconds/duration;
  const j=times.findIndex(v=>v>=t),i=j-1;
  const span=times[j]-times[i],f=(t-times[i])/span;
  const a=keys[i],b=keys[j],last=keys[end];
  const heading=last[3]+turn(last[3],live[3]);
  // Carry a live subject's final adjustments through the last spline,
  // without shifting the earlier marks when the actor moves.
  const value=k=>k===3?heading:live[k];
  return a.map((x,k)=>{
   const y=j===end?value(k):b[k],slope=(y-x)/span;
   const m=i?tangent((x-keys[i-1][k])/(times[i]-times[i-1]),slope):0;
   const next=j===end-1?value(k):keys[j+1]?.[k];
   const n=j===end?0:tangent(slope,(next-y)/(times[j+1]-times[j]));
   return mix(x,y,f*f*(3-2*f))+span*f*(1-f)*((1-f)*m-f*n);
  });
 }
 return {duration,sample,rooms:[a,b,...previous.filter(i=>i!==a&&i!==b)]};
}

// Clip only the local portal during a crossing. Its origin stays attached
// to the masonry while the eye moves through it in either direction.
export function opening([x,y,z],rooms){
 let best=null,score=Infinity;
 for(const room of rooms){
  const w=windows[room];
  if(!w)continue;
  const dz=z-w[2],d=hypot(x-w[0],y-w[1]);
  if(dz< -1.6||dz>9||d>3.8||d>=score)continue;
  const width=(1-smooth(2.45,9,dz))*smooth(-1.6,-.62,dz)*(1-smooth(2.35,3.8,d))*1.71;
  if(width>0){best=[...w,width];score=d}
 }
 if(rooms.includes(9)&&Math.abs(x)<2.24&&Math.abs(z-40.2)<2.56&&y<6&&y> -4)
  return [0,-.97,40.2,-2.43*smooth(-4,-2.73,y)*(1-smooth(1,6,y))];
 return best;
}
