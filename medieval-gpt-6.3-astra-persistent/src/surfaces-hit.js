// Locate the first visible contact with the built set, including the little
// stones along the parapet. A sparse index keeps startup cost low. The bins
// only select candidates. Contacts use the actual curve, not line segments.
import * as T from '../vendor/three.module.min.js';
import {muzzleAt} from './battery.js';
import {M} from './mesh.js';
import {arc,shots,targets} from './score.js';
import {floor,min,max,mod,loop} from './math.js';

const key=(x,z)=>x*89+z;
export function resolveSurfaces(world) {
 const bins=new Map(),step=3.25;
 const A=new T.Vector3(),B=A.clone(),C=A.clone(),point=A.clone();
 for(const g of world.static) {
  let box=g.boundingBox;
  if(box.max.y<9||box.min.x>33||box.max.x< -33||box.min.z>23||box.max.z< -25)continue;
  const pos=g.attributes.position,index=g.index.array;
  for(let j=0;j<index.length;j+=3) {
   A.fromBufferAttribute(pos,index[j]);B.fromBufferAttribute(pos,index[j+1]);C.fromBufferAttribute(pos,index[j+2]);
   if(max(A.y,B.y,C.y)<10)continue;
   const x0=floor(min(A.x,B.x,C.x)/step),x1=floor(max(A.x,B.x,C.x)/step);
   const z0=floor(min(A.z,B.z,C.z)/step),z1=floor(max(A.z,B.z,C.z)/step);
   if(x0>11||x1< -11||z0>7||z1< -8)continue;
   for(let x=x0;x<=x1;x++)for(let z=z0;z<=z1;z++){
    let id=key(x,z),bin=bins.get(id);
    if(!bin){bin=[];bins.set(id,bin)}
    bin.push(g,j);
   }
  }
 }
 const start=A.clone(),delta=A.clone(),edge=A.clone(),normal=A.clone(),last=A.clone(),next=A.clone();
 const triangle=new T.Triangle(A,B,C);
 for(const shot of shots) {
  shot.to=targets[shot.tgt];
  shot.flight=shot.plannedFlight;
  shot.launch=mod(shot.land-shot.flight,loop);
  shot.surface=shot.water?M.water:M.stone;
  shot.normal=[0,1,0];
  const station=world.carts[shot.from];
  const source=shot.source=station.mortar?muzzleAt(station,shot):world.flyers[shot.from];
  if(shot.water)continue;
  start.fromArray(source);
  const lift=4.905*shot.flight**2;
  delta.fromArray(shot.to).sub(start);delta.y+=lift;
  const visited=new Set();
  let best=Infinity,material;
  function check(u){
   if(!(u>.38&&u<=1&&u<best))return;
   point.copy(start).addScaledVector(delta,u);
   point.y-=lift*u*u;
   if(triangle.containsPoint(point)){
    best=u;
    shot.surface=material;
    // Keep smoke and debris on the exposed side of the struck face.
    const sign=normal.dot(delta)-2*lift*u*normal.y>0?-1:1;
    shot.normal=normal.clone().normalize().multiplyScalar(sign).toArray();
   }
  }
  last.fromArray(arc(shot,source,shot.flight*.38));
  // X and Z are linear. Every projected interval is covered by its AABB.
  for(let i=20;i<=50&&(i-1)/50<best;i++){
   next.fromArray(arc(shot,source,shot.flight*i/50));
   if(min(last.y,next.y)<49){
    for(let x=floor(min(next.x,last.x)/step);x<=floor(max(next.x,last.x)/step);x++){
     for(let z=floor(min(last.z,next.z)/step);z<=floor(max(last.z,next.z)/step);z++){
      const bin=bins.get(key(x,z));if(!bin||visited.has(bin))continue;
      visited.add(bin);
      for(let q=0;q<bin.length;q+=2){
       const g=bin[q],idx=bin[q+1],p=g.attributes.position,ix=g.index.array;
       A.fromBufferAttribute(p,ix[idx]);B.fromBufferAttribute(p,ix[idx+1]);C.fromBufferAttribute(p,ix[idx+2]);
       material=g.attributes.pigment.array[ix[idx]*4+3];
       normal.subVectors(B,A).cross(edge.subVectors(C,A));
       // Signed distance from the moving point to this triangle's plane.
       const a=-normal.y*lift,b=normal.dot(delta),c=normal.dot(edge.subVectors(start,A));
       if(Math.abs(a)<1e-12){if(Math.abs(b)>1e-12)check(-c/b);continue}
       const disc=b*b-4*a*c;
       if(disc<0)continue;
       const h=-.5*(b+Math.sign(b||1)*Math.sqrt(disc));
       check(h/a);if(h)check(c/h);
      }
     }
    }
   }
   last.copy(next);
  }
  if(best<=1){
   shot.to=arc(shot,source,best*shot.flight);
   shot.flight*=best;
   shot.launch=mod(shot.land-shot.flight,loop);
  }
 }
}
