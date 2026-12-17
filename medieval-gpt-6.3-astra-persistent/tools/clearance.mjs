// Walk swept body boxes against the finished triangles. Test the full circumference
// once per lane, then every programmed route at 10 Hz over an entire loop.
import {buildWorld} from '../src/scene.js';
import {motion,init} from '../src/cast.js';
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
