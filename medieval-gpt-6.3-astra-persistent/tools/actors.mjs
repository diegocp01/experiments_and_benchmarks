import {buildWorld} from '../src/scene.js';
import {motion,init} from '../src/cast.js';
import {random} from '../src/math.js';
let w=buildWorld();
const r=random(7133),dyes=new Uint8Array(w.cast.length*7*4);
w.cast.forEach((a,i)=>init(a,i,dyes,r));
let frequent=new Map(),minimum=Infinity,close=0;
for(let i=0;i<320;i++) {
 const t=i/4;
 const positions=w.cast.map(a=>motion(a,t).point);
 for(let a of w.cast){
  if(a.style==='ride')continue;
  for(let j=a.id+1;j<w.cast.length;j++){
   let b=w.cast[j];
   if(b.style==='ride')continue;
   let [x,y,z]=positions[a.id],[u,v,k]=positions[j];
   let d2=(x-u)**2+(z-k)**2;
   if(Math.abs(y-v)>.9)continue;
   minimum=Math.min(d2,minimum);
   if(d2>(a.role==='horse'||b.role==='horse'?.56:.177))continue;
   let tag=[a.id,a.role,a.style,b.id,b.role,b.style].join(' ');
   let v0=frequent.get(tag)||{n:0,d:100,first:t};
   v0.n++;v0.d=Math.min(v0.d,Math.sqrt(d2));
   frequent.set(tag,v0);close++;
  }
 }
}
console.log('Actors',w.cast.length,'close',close,'pairs',frequent.size,'min separation (m)',Math.sqrt(minimum).toFixed(4));
if(close)process.exitCode=1;
for(let [k,v] of [...frequent.entries()].sort((a,b)=>b[1].n-a[1].n).slice(0,30))console.log(k,v.n,v.d.toFixed(2),v.first)
if(process.env.VERBOSE)for(let a of w.cast)if(a.route&&a.style!=='march')console.log(a.id,a.role,a.p.map(x=>x.toFixed(1)),a.len.toFixed(2),(a.len*a.trips/40).toFixed(2))
