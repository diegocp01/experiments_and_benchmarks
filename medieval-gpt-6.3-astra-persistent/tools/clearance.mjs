// Walk swept body boxes against the finished triangles. Test the full circumference
// once per lane, then every programmed route at 10 Hz over an entire loop.
import {buildWorld} from '../src/scene.js';
import {motion,init,poseWriter,humanPose} from '../src/cast.js';
import {warning} from '../src/score.js';
import {ironScale} from '../src/palm.js';
import {trail} from '../src/field.js';
import {roost,birdFlight} from '../src/roost.js';
import {random,TAU} from '../src/math.js';
import {Box3,Vector3,Triangle} from '../vendor/three.module.min.js';
const w=buildWorld(),r=random(7133),dyes=new Uint8Array(w.cast.length*7*4);
const bins=new Map();
const key=(i,j)=>i*181+j;
const box=new Box3(),p=new Vector3(),tri=new Triangle();
const {floor}=Math;
for(const [idx,g] of w.static.entries()){
 if(g.userData.area==='pines and meadow')continue;
 const points=g.attributes.position,ix=g.index.array;
 for(let k=0;k<ix.length;k+=3){
  tri.a.fromBufferAttribute(points,ix[k]);
  tri.b.fromBufferAttribute(points,ix[k+1]);
  tri.c.fromBufferAttribute(points,ix[k+2]);
  box.setFromPoints([tri.a,tri.b,tri.c]);
  if(box.max.y<-6)continue;
  for(let i=floor(box.min.x);i<=floor(box.max.x);i++)for(let j=floor(box.min.z);j<=floor(box.max.z);j++){
   const id=key(i,j);
   if(!bins.has(id))bins.set(id,[]);
   bins.get(id).push(idx,k,box.min.y,box.max.y);
  }
 }
}
let detail;
function hit(x,y,z,sx,sz,lo,hi){
 box.min.set(x-sx,y+lo,z-sz);box.max.set(x+sx,y+hi,z+sz);
 for(let i=floor(x-sx);i<=floor(x+sx);i++)for(let j=floor(z-sz);j<=floor(z+sz);j++){
  const bin=bins.get(key(i,j));if(!bin)continue;
  for(let k=0;k<bin.length;k+=4){
   if(bin[k+3]<y+lo||bin[k+2]>y+hi)continue;
   const g=w.static[bin[k]],points=g.attributes.position,ix=g.index.array,t=bin[k+1];
   tri.a.fromBufferAttribute(points,ix[t]);tri.b.fromBufferAttribute(points,ix[t+1]);tri.c.fromBufferAttribute(points,ix[t+2]);
   if(box.intersectsTriangle(tri)){detail=[g.attributes.pigment.array[ix[t]*4+3],...tri.getMidpoint(p).toArray().map(x=>+x.toFixed(3))];return g.userData.area+' '+bin[k]}
  }
 }
}
let out=new Map(),samples=0;
function check(name,t,p,horse=false){
 samples++;
 const [x,y,z]=p;
 const area=hit(x,y,z,horse?.34:.151,horse?.36:.151,horse?.652:.367,horse?2.37:1.658);
 if(area){
  const id=name+' × '+area;
  let v=out.get(id)||{n:0,samples:[],detail};
  v.n++;
  if(!v.samples.length||Math.hypot(x-v.samples.at(-1)[1],z-v.samples.at(-1)[3])>2.31)v.samples.push([t,x,y,z].map(x=>+x.toFixed(2)));
  out.set(id,v);
 }
}
for(let lane of [-1.21,-.99,0,1.17,2.47,2.89]){
 for(let i=0;i<2200;i++)check('lane '+lane,i/2200*TAU,trail(i/2200*TAU,lane),lane>2);
}
w.cast.forEach((a,i)=>init(a,i,dyes,r));
for(const a of w.cast){
 if(a.band||a.role==='horse'||['sit','sleep','kneel','pray','eat'].includes(a.style))continue;
 for(let j=0;j<(a.route?800:1);j++)check(a.id+' '+a.role+' '+a.style,j/10,motion(a,j/10).point);
}
for(const [name,v] of out)console.log(name,v.n,'at',v.detail,JSON.stringify(v.samples.slice(0,6)));
console.log('Set clearance samples',samples,'intersecting routes',out.size);
if(out.size)process.exitCode=1;
// Probe the bodies in flight as well as the smaller perched silhouette.
let strikes=[],minSpacing=Infinity;
for(let j=0;j<4800;j++){
 const t=j/60,others=[];
 for(const i of roost.keys()){
  let {pos:[x,y,z],size,air}=birdFlight(i,t);
  const q=size*(.078+air*.051);
  const area=hit(x,y,z,q,q,-.062*size,.137*size);
  if(area)strikes.push([i,t.toFixed(3),area,detail]);
  for(const [X,Y,Z] of others)minSpacing=Math.min(minSpacing,Math.hypot(x-X,y-Y,z-Z));
  others.push([x,y,z]);
 }
}
console.log('Bird clearances',4800*roost.length,'overlaps',strikes.length,'minimum spacing',minSpacing.toFixed(3),'m');
if(strikes.length||minSpacing<.6){
 console.log(strikes.slice(0,3),strikes.slice(-3));
 process.exitCode=1;
}

import {ascent} from '../src/tracking.js';
import {alongside} from '../src/vistas.js';
// Sweep the physical near plane and a narrow volume ahead of the lens
// along the cavalry path. Cover one full revolution at 60 Hz.
let blocked=0;
for(const mode of ['rider','cavalry'])for(let j=0;j<2400;j++){
 const [x,y,z,yaw,pitch,dist]=alongside(j/60,mode);
 const X=Math.sin(yaw)*Math.cos(pitch),Y=Math.sin(pitch),Z=Math.cos(yaw)*Math.cos(pitch);
 for(let d=dist;d>dist*.16;d-=.137){
  const area=hit(x+d*X,y+d*Y,z+d*Z,.079,.079,-.079,.079);
  if(!area)continue;
  if(++blocked<=25)console.log(mode,(j/60).toFixed(3),area,'at',detail,(dist-d).toFixed(2),'metres ahead');
  break;
 }
}
console.log('Mounted camera clearances',4800,'obstructions',blocked);
if(blocked)process.exitCode=1;

// Sweep the viewing cone at both turns and under the roof brackets.
const courier=w.cast.find(a=>a.treads&&a.lamp);
let snag=0;
for(let frame=0;frame<2400;frame++){
 const t=frame/120;
 const [x,y,z,a,b,d]=ascent(courier,t);
 const dx=Math.cos(b)*Math.sin(a),dy=Math.sin(b),dz=Math.cos(b)*Math.cos(a);
 for(let l=d;l>.041;l-=.051){
  const area=hit(x+dx*l,y+dy*l,z+dz*l,.128,.128,-.128,.128);
  if(!area)continue;
  if(++snag<=5)console.log('Spiral',t,area,detail,d-l);
  break;
 }
}
console.log('Spiral camera clearances',2400,'obstructions',snag);
if(snag)process.exitCode=1;

import {inFlight} from '../src/flight.js';
import {country} from '../src/valley.js';
let blockedShots=0;
for(let frame=0;frame<4800;frame++){
 const [x,y,z,a,b,d]=inFlight(frame/60);
 const X=Math.sin(a)*Math.cos(b),Y=Math.sin(b),Z=Math.cos(a)*Math.cos(b);
 const u=x+d*X,v=z+d*Z,H=y+d*Y;
 if(H<.73||H-country(u,v)<.99)blockedShots++;
 for(let r=d;r>Math.min(1.2,d*.115);r-=.156){
  const area=hit(x+r*X,y+r*Y,z+r*Z,.081,.081,-.081,.081);
  if(!area)continue;
  if(++blockedShots<=10)console.log('flight',frame/60,area,'at',detail);
  break;
 }
}
console.log('Flight camera clearances',4800,'obstructions',blockedShots);
if(blockedShots)process.exitCode=1;

// Carry the full torch hull through both turns, including the runner's
// braking step at the landings. The wrist is checked against its socket
// in the grip after solving the elbow, so an unreachable pose is visible.
const bones=new Float32Array(192*w.cast.length),pose=poseWriter(bones);
let torchStrikes=0,range=0,swings=0;
for(const a of w.cast.filter(a=>a.role==='runner'&&a.lamp)){
 const point=(joint,x,y,z)=>[0,4,8].map(row=>{
  const k=192*a.id+12*joint+row;
  return bones[k]*x+bones[k+1]*y+bones[k+2]*z+bones[k+3];
 });
 for(let i=0;i<4800;i++){
  const t=i/60,m=motion(a,t);
  pose.begin(a,m.point,m.angle);
  humanPose(pose,a,t,m,warning(t,m.point),[]);
  const wrist=point(6,0,-.291,0),target=point(14,.039*ironScale,0,-.081*ironScale);
  range=Math.max(range,Math.hypot(...wrist.map((v,j)=>v-target[j])));
  swings++;
  for(let j=0;j<=28;j++){
   const y=j<=23?-.25+.885*j/23:.635+.178*(j-23)/5;
   const r=j<22?.03:.09;
   const area=hit(...point(14,0,y,0),r,r,-r,r);
   if(!area)continue;
   if(++torchStrikes<=5)console.log('Torch',a.id,'at',t,area,detail);
   break;
  }
 }
}
console.log('Moving torch samples',swings,'obstructions',torchStrikes,'maximum wrist error',range.toFixed(6),'m');
if(swings!==9600||torchStrikes||!(range<.00001))process.exitCode=1;

