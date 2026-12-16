// Local cues in SI units. A change of lens or playback rate can't change when
// the aircraft, its sound or its wake reaches a point on the field.
import {getState,Hz,seconds,atX} from './flight.js';
import {bell,smooth,clamp,mix} from './math.js';
export const sonic=343;
export const eyes=[[0,1.79,39.25],[107,1.59,.16]];
const tau=2*Math.PI;
const path={};
function emitter(t,out){
 const s=getState(t,out),c=Math.cos(s.pitch),n=Math.sin(s.pitch);
 const C=Math.cos(s.bank),S=Math.sin(s.bank),h=Math.cos(s.yaw),j=-Math.sin(s.yaw);
 // Midpoint of the two visible plumes in world space. Radial speed
 // includes pitch and bank about the centre of mass as well as translation.
 const x=-6.78*c-2.32*C*n,y=-6.78*n+2.32*C*c,z=2.32*S;
 s.x+=x*h-z*j;s.z+=x*j+z*h;s.y+=y;
 const w=((s.vx+3.5)*s.az-s.vz*s.ax)/((s.vx+3.5)**2+s.vz*s.vz);
 const px=-7.66*c+.02*C*n,py=-7.66*n-.02*C*c,pz=-.02*S;
 const ax=-py*s.rotationRate+pz*s.rollRate*n-pz*w;
 const az=-.02*C*s.rollRate+px*w;
 s.vx+=ax*h-az*j;
 s.vz+=ax*j+az*h;
 s.vy+=px*s.rotationRate-pz*s.rollRate*c;
 return s;
}
// Sound at the listener now was emitted at an earlier point on the trajectory.
// Newton iteration converges quickly for the subsonic pass.
export function soundAt(t,x,y,z,out={}){
 let emit=t,r,dx,dy,dz,radial;
 for(let k=0;k<5;k++){
   const s=emitter(emit,path);
   dx=s.x-x;dy=s.y-y;dz=s.z-z;
   r=Math.hypot(dx,dy,dz);
   radial=(dx*s.vx+dy*s.vy+dz*s.vz)/Math.max(.5,r);
   const diff=emit+r/sonic-t;
   if(Math.abs(diff)<.0000001)break;
   emit-=diff/(1+radial/sonic);
 }
 const aft=.5+.5*radial/Math.max(path.speed,.5);
 out.emission=emit;out.range=r;out.pitch=1/(1+radial/sonic);
 out.aft=clamp(aft);out.side=dx/Math.max(.5,r);out.up=dy/Math.max(.5,r);
 out.level=path.power*(.55+.59*aft)*Math.pow(38/Math.hypot(23,r),.91);
 return out;
}
export function propagation(x,y,z){
 const crossing=atX(x),aircraft=getState(crossing);
 // Locate the closest point on the path of the travelling sound source.
 let emitted=crossing;
 for(let k=0;k<6;k++){
   const s=emitter(emitted,path);
   emitted-=((s.x-x)*s.vx+(s.y-y)*s.vy+(s.z-z)*s.vz)/(s.speed*s.speed);
 }
 const s=emitter(emitted,path);
 const distance=Math.hypot(s.x-x,s.y-y,s.z-z);
 const sound=emitted+distance/sonic;
 const pressure=1.12/Math.hypot(1,distance/39);
 // Envelope of the turbulent return flow. A sheet of air shed near
 // the runway spreads along the ground. Crosswind shears the front.
 const h=Math.max(0,aircraft.y+2.34);
 const offset=z-aircraft.z;
 const width=Math.max(0,Math.abs(offset)-3.6);
 const pathLength=Math.hypot(h,width);
 const wave=pathLength/(23+4*Math.exp(-h/9));
 const wash=crossing+.24+wave+.00018*pathLength**2+.033*Math.sin(x*.37+z*.16);
 const force=1.39*Math.exp(-h/54-width/48)*aircraft.power;
 const side=Math.tanh(offset*.32)*smooth(1,26,width);
 const tilt=Math.atan2(side*1.04,.87-.51*Math.abs(side));
 return {x,y,z,crossing,emitted,distance,sound,pressure,wash,force,tilt,
   peak:wash+.40+.008*width,duration:1+.006*pathLength};
}
export function wakeShape(age,scale){
 const t=age/scale;
 if(t<=0||t>=5.2)return 0;
 const start=smooth(0,.32,t),back=smooth(5.2,3.9,t);
 return start*(.68*bell(t-.38,.415)+.41*bell(t-.82,.81)+.14*bell(t-1.92,1.05))*back;
}
export function gustAt(t,p){return p.force*wakeShape(t-p.wash,p.duration)}
export function windAt(t,p,out={}){
 const g=gustAt(t,p),u=t-p.wash;
 const a=p.x*.31-p.z*.36+2.64*t,b=.23*p.z+.77*p.x+6.27*t;
 const swirl=Math.sin(a)+.47*Math.sin(2.45*a-b)+.18*Math.sin(3.7*b+2.3*a);
 const dir=p.tilt+(.15+.11*g)*swirl+.075*Math.cos(18.3*u+p.z);
 const speed=g*(15.4+2.1*Math.sin(b)+1.9*Math.cos(a*2.2-b)+1.3*Math.sin(u*22+p.z));
 out.x=-3.48+.69*Math.sin(a*.53)-Math.cos(dir)*speed;
 out.z=.61+.42*Math.sin(b*.33)+Math.sin(dir)*speed;
 out.y=.17*Math.sin(b*.73)+speed*(.075+.16*Math.cos(b));
 out.gust=g;
 return out;
}
export function resonator(hz,damping,value=0){
 const f=hz*tau,dt=1/Hz,b=1/(1+2*damping*f*dt+f*f*dt*dt);
 let v=0;
 // Implicit Euler prevents unstable jitter even for the stiff components.
 return (drive,kick=0)=>{
   v=b*(v+kick+dt*f*f*(drive-value));
   value+=dt*v;
   return value;
 };
}
export function bake(channels,fn){
 const size=Hz*seconds+1,n=channels.length,samples=new Float32Array(n*size);
 for(let j=-Hz;j<size;j++){
   const values=fn(j/Hz,j);
   if(j>=0)samples.set(values,j*n);
 }
 return (t,out={})=>{
   const a=clamp(t*Hz,0,size-1.000001),i=a|0,k=i*n,u=a-i;
   for(let j=0;j<n;j++)out[channels[j]]=mix(samples[k+j],samples[k+j+n],u);
   return out;
 };
}
export function panelTone(t){
 return .43*Math.sin(tau*19.37*t+Math.sin(t*12))+.37*Math.sin(tau*27.04*t)
       +.21*Math.sin(tau*38.77*t+.71*Math.sin(17*t))+.19*Math.cos(tau*13.47*t);
}
// Resonance is driven by the stereo recording at the two stations.
// A two-pole low pass precedes reduction to the motion rate. A second,
// slower pair removes DC and very slow air movement. Local arrival
// offsets are applied *after* filtering, at each observer or object.
const traces=[];
export function bassTrace(samples,rate){
 const length=Math.round(samples.length*Hz/(2*rate));
 const out=new Float32Array(length+1);
 const f=1-Math.exp(-2*Math.PI*57/rate),g=1-Math.exp(-2*Math.PI*13/rate);
 let a=0,b=0,c=0,d=0,j=0,square=.007;
 const smoothing=1-Math.exp(-1/(.172*rate));
 for(let i=0;i<samples.length/2;i++){
   const pressure=(samples[2*i]+samples[2*i+1])/65536;
   a+=f*(pressure-a);b+=f*(a-b);c+=g*(b-c);d+=g*(c-d);
   // Two high passes in cascade, preserving the leading edge of the transient.
   const signal=b-2*c+d;
   square+=smoothing*(signal*signal-square);
   if(i>=Math.round(j*rate/Hz)&&j<length){
     out[j++]=Math.tanh(.665*signal/Math.sqrt(.000169+square));
   }
 }
 out[length]=out[length-1];return out;
}
export function bindVibration(samples,rate){
 const size=2*seconds*rate;
 for(let i=0;i<2;i++){
   traces[i]=bassTrace(samples.subarray(i*size,(i+1)*size),rate);
   listeners[i]=recorder(i);
 }
}
export function texturePressure(age,p){
 const i=p?.x>56?1:0;
 const track=traces[i];
 if(!track)return panelTone(age);
 const k=clamp((age+listeners[i].p.sound)*Hz,0,track.length-1.0001),a=k|0;
 const pressure=mix(track[a],track[a+1],k-a);
 return .867*pressure+.294*panelTone(age);
}
export function pressureAt(t,p){
 const age=t-p.sound;
 const near=bell(age-.135,.3+.006*p.distance);
 return p.pressure*(.56*near+.16*bell(age-.75,.93)+.15*bell(age+.7,1.04)+
       .82*smooth(0,.018,age)*Math.exp(-Math.max(0,age)*6.62));
}
export function recorder(index){
 const p=propagation(...eyes[index]),over=index===1;
 const lensYaw=resonator(17.45,.37),lensPitch=resonator(19.75,.32),lensRoll=resonator(12.71,.39);
 const armX=resonator(3.74,.51),armY=resonator(4.68,.46),armZ=resonator(3.45,.57);
 const brace=resonator(2.27,.74);
 const sample=bake(['pitch','yaw','roll','drop','pressure','gust','jolt','dx','dz'],t=>{
   const a=t-p.sound,u=t-p.wash,amp=pressureAt(t,p);
   const wind=windAt(t,p),w=wind.gust*(over?1.22:.73);
   const node=amp*texturePressure(a,p);
   const beat=t=>Math.sin(35.7*t+1.14)+.64*Math.cos(57.78*t-.59)+.4*Math.sin(t*81.432);
   const reaction=smooth(.122,.21,a)*bell(a-.25,.266)*p.pressure;
   const c=brace(reaction*.095+w*(over?.244:.083));
   const n=lensYaw(.006*node+.006*w*beat(t*.83));
   const m=lensPitch(.009*node+.0065*w*beat(t*1.13));
   const q=lensRoll(.0058*node+.009*w*beat(t*1.38));
   const pitch=armX(-.082*reaction+.029*w*beat(t)+.00234*Math.sin(t*3.32));
   const yaw=armY(.014*reaction+.022*w*beat(t+.3)+.00283*Math.cos(t*4.27));
   const roll=armZ(.044*reaction+.048*w*beat(t+.63)-.004*Math.cos(t*3.39));
   return [pitch+m,yaw+n,roll+q,c,amp,w,Math.sqrt(m*m+n*n)*77+.26*amp+.25*w,
     .0018*wind.x+.015*Math.sin(4.65*t)+.012*node,.0025*wind.z+.006*Math.sin(4.1*t+.2)];
 });
 return {p,sample};
}
export const listeners=eyes.map((_,i)=>recorder(i));

// Person index → reaction latency, stride, duration and toe clearance.
export const recoverySteps={
    13:[.251,.264,.345,.079], 14:[.352,.169,.289,.056],
    15:[.416,.145,.364,.068], 17:[.16,.214,.326,.054]
 };
