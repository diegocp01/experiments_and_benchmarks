// Jackdaws on the belfry. Each bird leaves and lands on its own ledge.
// Flight lives in world space and shares the master clock with the bell.
import * as T from '../vendor/three.module.min.js';
import {MeshWriter,M} from './mesh.js';
import {TAU,PI,sin,cos,atan2,abs,hypot,smooth,clamp,mix,mod,phase,tint,hash,lerp3} from './math.js';
import {alarms} from './score.js';

export const roost=[
 [-.772,30.382,2.773,-1,.926],[.762,30.382,2.772,1,.899],
 [0,32.859,2.618,1,1.043],[-4.72,34.621,.889,-1,.996],[4.72,34.621,.942,1,1.1],
 [-4.72,34.621,-.387,-1,.871],[4.72,34.621,-.306,1,.921]
];
const cap=0x202533,saddle=0x42485a,black=0x191a23;
function birdModel(){
 const g=new MeshWriter({actor:true});
 // Breast, mantle and the silver feathering of the nape.
 g.mark(0);
 g.ball(0,.011,-.025,.081,.085,.173,0x353b46,M.fur,13,8);
 g.ball(0,.044,-.052,.076,.063,.139,cap,M.fur,11,7);
 g.ball(0,.047,.057,.076,.087,.094,saddle,M.fur,12,8);
 g.mark(1);
 g.ball(0,.105,.119,.063,.063,.073,cap,M.fur,13,9);
 g.ball(0,.133,.138,.052,.033,.056,black,M.fur,11,6);
 g.rod([0,.11,.16],[0,.101,.254],.026,0x252430,M.iron,8,.003);
 g.rod([0,.089,.165],[0,.096,.244],.016,black,M.plain,6,.003);
 for(let s of [-1,1]){
  g.ball(.054*s,.116,.147,.012,.012,.011,0xb1a791,M.plain,8,5);
  g.ball(.06*s,.117,.152,.008,.008,.007,0x111017,M.iron,7,5);
  g.ball(.064*s,.12,.157,.0025,.0024,.0024,0xe2fbff,M.glow,6,4);
 }
 // Tail fan and feet. The rear toe hooks over its perch.
 g.mark(4);
 for(let i=-4;i<=4;i++){
  const x=i/4;
  g.rod([x*.036,.012,-.105],[x*.079,-.016,-.332+.027*x*x],.018,tint(cap,1+.11*sin(i*3)),M.fur,5,.009);
 }
 for(let s of [-1,1]){
  g.mark(2);
  g.rod([s*.033,-.03,-.018],[s*.041,-.077,-.017],.014,cap,M.fur,6,.009);
  g.rod([s*.041,-.077,-.017],[s*.041,-.12,.01],.007,black,M.iron,6,.006);
  for(let k=-1;k<=1;k++){
   const q=[s*.041+.021*k,-.124,.059-.007*abs(k)];
   g.rod([s*.041,-.12,.01],q,.0045,black,M.plain,5,.003);
   g.rod(q,[q[0],-.129,q[2]+.006],.003,black,M.plain,5,.0004);
  }
  g.rod([s*.041,-.119,.009],[s*.044,-.125,-.026],.0045,black,M.plain,5,.002);
  g.mark(3);
  // Primary feathers fan out and split at the tips. Smaller coverts
  // overlap the roots, so there is no gap at full extension.
  function feather(a,b,r,color){
   const dx=b[0]-a[0],dz=b[2]-a[2],d=hypot(dx,dz);
   const edge=(f,side)=>{
    const p=lerp3(a,b,f),width=r*(1-.44*f-.539*f*f*f);
    return [p[0]-dz/d*side*width,p[1]+sin(PI*f)*.017-.003*abs(side),p[2]+dx/d*side*width];
   };
   for(let i=0;i<5;i++)for(let k of [-1,1]){
    const f=i/5,h=(i+1)/5;
    g.quad(edge(f,0),edge(f,k),edge(h,k),edge(h,0),tint(color,k===1?.85:1.09),M.fur);
   }
  }
  for(let j=0;j<9;j++){
   const u=j/8;
   feather([s*(.117+.147*u),.048,.033+.04*u],[s*(.359+.178*sin(1.88*u)),-.035+.032*u,-.249+.317*u],.048-.023*u,tint(0x272d41,.89+hash(j,s)*.22));
  }
  for(let j=0;j<11;j++){
   const u=j/10;
   feather([s*(.055+.13*u),.059,.032+.036*u],[s*(.091+.272*u),-.016,-.211-.031*u],.039,tint(0x343a4d,.72+.25*hash(j,2)));
   feather([s*.043,.079,-.07+.145*u],[s*(.198+.15*u),.033,-.124+.231*u],.043,tint(0x3b455b,.63+.31*hash(j,7)));
  }
 }
 return g.geometry();
}
// The altitude and banking curves ease into flares just before landing.
function path(i,u,k){
 const [x,y,z,side]=roost[i],a=TAU*u;
 let l=sin(a*.5),span=13.15+1.29*i+.51*k;
 const along=17*l+(8+i*1.99)*l*l;
 const lift=l*(5.4+1.89*sin(2*a+i)+i*.96)+1.77*sin(a)*l;
 return [x+side*(span*sin(a)*(.976-.283*cos(a))+.8*l),y+lift+.148*sin(a*4.02+i)*l,z+along+2.61*l*sin(a+i*.421)];
}
export function birdFlight(i,t){
 const [x,y,z,s,size]=roost[i],wait=i*.097+hash(i,10)*.082;
 const still=(k)=>sin(phase(t,k)+i*2.1);
 let spread=0,pos=[x,y,z],pitch=-.181+.013*still(48),roll=0,yaw=s*(.622+hash(i,81)*.46);
 let turn=still(17)*.44+.49*smooth(.149,.46,still(29))-.244,cycle=0,air=0;
 for(let k=0;k<alarms.length;k++){
  const age=t-alarms[k]-wait;
  const duration=10.186+i*.31+.236*k;
  if(age<-.18||age>duration+.9)continue;
  const f=clamp(age/duration);
  const ease=mix(f,f*f*(3-2*f),.37);
  const a=path(i,ease-.001,k),b=path(i,ease+.001,k);
  let dx=b[0]-a[0],dz=b[2]-a[2],dy=b[1]-a[1];
  pos=path(i,ease,k);
  air=smooth(0,.21,age)*(1-smooth(duration-.226,duration,age));
  spread=smooth(.048,.241,age)*(1-smooth(duration-.19,duration+.073,age));
  let motion=smooth(-.18,.364,age)*(1-smooth(duration+.021,duration+.896,age));
  let glide=smooth(.193,.958,sin(phase(f*80,4)+i*1.343))*smooth(.14,.29,f)*(1-smooth(.77,.927,f));
  // Integral of a decaying take-off cadence. Upstrokes trail the shoulders.
  cycle=TAU*((3.79+.179*hash(i,17))*age+.43*(1-Math.exp(-3.1*age)));
  pitch=mix(pitch,-atan2(dy,hypot(dx,dz))-.281*smooth(.899,.977,f),motion);
  roll=s*air*(.3+.062*sin(f*21+i));
  yaw=mix(yaw,atan2(s*dx,dz)*s,motion);
  pos[1]+=air*(.047*cos(cycle)*(1-glide)+.362*(1-smooth(.12,.36,f)));
  turn*=1.-motion;
  spread=mix(spread,2.,glide);
  break;
 }
 pos[1]+=.127*size;
 return {pos,size,yaw,pitch,roll,turn,spread,cycle,air};
}
export function flock(pipe){
 const base=birdModel(),g=new T.InstancedBufferGeometry();
 g.index=base.index;
 for(const [k,v] of Object.entries(base.attributes))g.setAttribute(k,v);
 const attrs=['birdPos','birdTurn','birdWing'].map(key=>{
  const attr=new T.InstancedBufferAttribute(new Float32Array(roost.length*4),4).setUsage(T.DynamicDrawUsage);
  g.setAttribute(key,attr);return attr;
 });
 g.instanceCount=roost.length;
 let m=new T.Mesh(g);m.frustumCulled=false;
 pipe.addSolid(g,{JACKDAW:1},null,m);
 return t=>{
  for(let i=0;i<roost.length;i++){
   const v=birdFlight(i,t);
   attrs[0].setXYZW(i,...v.pos,v.size);
   attrs[1].setXYZW(i,v.yaw,v.pitch,v.roll,v.turn);
   attrs[2].setXYZW(i,v.spread,v.cycle,v.air,i);
  }
  attrs.forEach(a=>a.needsUpdate=true);
 };
}
