// Convex fracture cells cut from each individual dressed stone. The outer
// skin comes from the actual indexed mesh, including the chipped bevels.
// New mineral faces are paired at the same cut and use a lighter albedo.
import {add,sub,mul,unit,cross,distance,lerp3,random,tint} from './math.js';
import {M} from './mesh.js';

const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
const average=set=>mul(set.reduce(add,[0,0,0]),1/set.length);
function closedCell(faces,mid,normal){
 const edges=[],next=[];
 const intercept=dot(normal,mid);
 for(const {ring,fresh} of faces){
  const side=ring.map(p=>dot(p,normal)-intercept);
  if(side.every(x=>x>0))continue;
  if(side.every(x=>x<=0)){next.push({ring,fresh});continue}
  const kept=[];
  let entry,exit;
  for(let i=0;i<ring.length;i++){
   const j=(i+1)%ring.length;
   if(side[i]<=0)kept.push(ring[i]);
   if((side[i]<=0)===(side[j]<=0))continue;
   const p=lerp3(ring[i],ring[j],side[i]/(side[i]-side[j]));
   kept.push(p);
   if(side[i]>0)entry=p;else exit=p;
  }
  if(entry&&exit&&distance(entry,exit)>1e-10)edges.push([entry,exit]);
  if(kept.length>2)next.push({ring:kept,fresh});
 }
 // Cut a triangle fan straight from the directed boundary segments.
 // Chipped bevels can be slightly concave. Keeping the cap triangulated
 // also allows a later plane to cross the same face more than twice.
 if(edges.length>2){
  const hub=average(edges.map(e=>e[0]));
  for(const [a,b] of edges)next.push({ring:[a,b,hub],fresh:true});
 }
 return next;
}
function surface(geometry,block){
 const pos=geometry.attributes.position.array,ix=geometry.index.array;
 const faces=[];
 for(let j=block.begin;j<block.end;j+=3){
  const ring=[];
  for(let k=0;k<3;k++){
   const v=3*ix[j+k];
   ring.push([pos[v],pos[v+1],pos[v+2]]);
  }
  faces.push({ring,fresh:false});
 }
 return faces;
}
// The centroid of the material, rather than the mean of the corners, is
// the pivot. Summing tetrahedra is stable even on thin sections of the cap.
function measure(faces,point){
 let volume=0,moment=[0,0,0];
 for(const {ring} of faces){
  const a=sub(ring[0],point);
  for(let i=2;i<ring.length;i++){
   const b=sub(ring[i-1],point),c=sub(ring[i],point);
   const v=dot(a,cross(b,c))/6;
   moment=add(moment,mul(add(add(a,b),c),v*.25));volume+=v;
  }
 }
 return {origin:add(point,mul(moment,1/volume)),volume};
}
export function splitStone(geometry,block,amount,seed){
 const r=random(seed);
 const faces=surface(geometry,block);
 const {centre,extent,axes}=block;
 const sites=[];
 function site(){
  let p=centre;
  for(let k=0;k<3;k++)p=add(p,mul(axes[k],extent[k]*r(-.839,.839)));
  return p;
 }
 // Best-candidate spacing avoids almost coincident cells and microscopic
 // slivers while retaining an uneven distribution of stone sizes.
 for(let k=0;k<amount;k++){
  let winner=null,score=-1;
  for(let j=0;j<5;j++){
   const p=site(),dist=Math.min(...sites.map(q=>distance(q,p)))*r(.746,1.173);
   if(dist>score){winner=p;score=dist}
  }
  sites.push(winner);
 }
 const cells=sites.map(p=>{
  let cut=faces;
  for(const q of sites)if(q!==p)cut=closedCell(cut,lerp3(p,q,.5),unit(sub(q,p)));
  const {origin,volume}=measure(cut,p);
  return {origin,volume,faces:cut};
 });
 return {solid:measure(faces,centre).volume,cells};
}
export function fragment(g,part,col,seed){
 const r=random(seed);
 const fresh=tint(0xceb89a,r(.863,1.074));
 const stone=tint(col,r(.854,1.078));
 for(const {ring,fresh:broken} of part.faces){
  const n=ring.length;
  // Subdivide the new face into rough facets. The broad exterior surfaces
  // retain their patina. No two pieces share their shading after separation.
  const a=ring[0];
  let pivot=a;
  const bevel=broken&&n>4;
  if(bevel){
   const o=average(ring);
   const dir=unit(cross(sub(ring[1],a),sub(o,a)));
   pivot=add(o,mul(dir,-Math.min(.029,distance(a,o)*.134)*r(.3,1.05)));
  }
  const color=broken?fresh:stone;
  for(let i=bevel?0:1;i<(bevel?n:n-1);i++){
   const b=ring[i],c=ring[(i+1)%n];
   const normal=cross(sub(b,pivot),sub(c,pivot));
   if(dot(normal,normal)<1e-17)continue;
   g.tri(pivot,b,c,broken?tint(color,r(.875,1.077)):color,M.rock);
  }
 }
}

