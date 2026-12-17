import * as T from '../vendor/three.module.min.js';
import {closeKeep} from '../src/holds.js';
import {World} from '../src/world.js';
import {terrain} from '../src/terrain.js';
import {interiors} from '../src/interiors.js';
import {field} from '../src/field.js';
import {fortress} from '../src/fortress.js';
import {tour,takes} from '../src/direction.js';
import {sin,cos} from '../src/math.js';
import {shots,arc} from '../src/score.js';
const w=new World();terrain(w);fortress(w);interiors(w);field(w);closeKeep(w);w.g.flush();
import {resolveSurfaces} from '../src/surfaces-hit.js';
const snapshot=shots.map(s=>s.to);
const startTime=performance.now();
resolveSurfaces(w);
const misses=shots.filter((s,i)=>s.to===snapshot[i]&&!s.water);
console.log('raycast',Math.round(performance.now()-startTime),'ms',misses.length,'misses');
if(misses.length)process.exitCode=1;
if(process.argv.includes('--quick'))process.exit(process.exitCode??0);
const m=new T.MeshBasicMaterial({side:T.DoubleSide});
const objs=w.static.map((g,i)=>{const o=new T.Mesh(g,m);o.name=String(i);return o});
let rc=new T.Raycaster(),a=new T.Vector3(),b=new T.Vector3(),c=new T.Vector3();
let failures=0;
const bounds=new T.Box3(),endPoint=new T.Vector3();
function test(x,y,z,dx,dy,dz,far,near=0,section=100) {
 a.set(x,y,z);b.set(dx,dy,dz);
 rc.set(a,b.normalize());rc.far=far;rc.near=near;
 bounds.makeEmpty().expandByPoint(a).expandByPoint(endPoint.copy(b).multiplyScalar(far).add(a));
 const candidates=objs.filter(m=>m.geometry.boundingBox.intersectsBox(bounds));
 return rc.intersectObjects(candidates,false).find(h=>h.point.z<=section);
}
for(let j=0;j<takes.length;j++){
 const [start,title]=takes[j],end=takes[j+1]?.[0]??80;
 let obstructions=[],min=100;
 for(let i=0;i<20;i++){
  const t=start+(end-start)*i/20;
  const [x,y,z,q,r,d]=tour(t);
  let dx=-sin(q)*cos(r),dy=-sin(r),dz=-cos(q)*cos(r);
  // Long establishing shots look toward the centre of the keep. Its front
  // towers and walls are the subject at that distance.
  const clear=d>55?d-34:.75*d;
  let v=test(x-d*dx,y-d*dy,z-d*dz,dx,dy,dz,clear,.031);
  if(v) {
   min=Math.min(min,v.distance);obstructions.push([t.toFixed(2),v.distance.toFixed(1),v.object.name,v.point.toArray().map(x=>x.toFixed(1))]);
  }
 }
 if(obstructions.length){
  console.log(title,obstructions.length,'/',20,'min',min.toFixed(2),JSON.stringify(obstructions[Math.floor(obstructions.length/2)]));
  process.exitCode=1;
 }
}
for(let e of shots) {
 let source=w.flyers[e.from],last=arc(e,source,.06);
 let hit=false;
 const segments=96;
 for(let i=2;i<=segments;i++){
  let p=arc(e,source,e.flight*i/segments);
  let d=p.map((k,j)=>k-last[j]);
  const v=test(...last,...d,Math.hypot(...d)+.045);
  if(v) {
   let gap=v.point.distanceTo(c.set(...e.to));
   hit=true;if(gap>.65){failures++;console.log('shot',e.id,'intersects',v.object.name,'with',gap.toFixed(2),'m remaining',v.point.toArray().map(x=>x.toFixed(2)))}
   break;
  }
  last=p;
 }
 if(!hit&&!e.water){failures++;console.log('air',e.id,e.tgt)}
}
console.log(takes.length*20,'centre rays,',shots.length,'arcs,',failures,'arc discrepancies');
if(failures)process.exitCode=1;
