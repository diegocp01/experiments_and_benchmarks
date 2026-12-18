import test from 'node:test';
import assert from 'node:assert/strict';
import {pointingHand,rollingHand} from '../src/palm.js';
import {pastry} from '../src/bakery.js';
import {indexContact} from '../src/council.js';
import {MeshWriter,M} from '../src/mesh.js';
import {distance} from '../src/math.js';

test('the moving hand has one skin with a single opening inside the sleeve',()=>{
 const g=new MeshWriter({actor:true});
 pointingHand(g,()=>{});
 const edges=new Map(),ring=[];
 const tr=g.indices,xyz=i=>g.coords.slice(3*i,3*i+3);
 let tip,height=Infinity;
 const tilt=-.61;
 for(let i=0;i<tr.length;i+=3){
  if(g.colours[4*tr[i]+3]!==M.indexPad)continue;
  for(let j=0;j<3;j++){
   const a=tr[i+j],b=tr[i+(j+1)%3];
   assert.notEqual(a,b);
   const key=Math.min(a,b)*g.count+Math.max(a,b);
   let line=edges.get(key);
   if(line)line.push(a);else edges.set(key,[a]);
   const [x,y,z]=xyz(a),h=y*Math.cos(tilt)-z*Math.sin(tilt);
   if(z>.026&&y<-.116&&h<height){height=h;tip=[x,y,z]}
  }
 }
 for(const [k,edge] of edges){
  if(edge.length===1){
   const i=Math.floor(k/g.count),j=k%g.count;
   assert.ok(xyz(i)[1]>.045&&xyz(j)[1]>.045);
   ring.push([i,j]);
  }else{
   assert.equal(edge.length,2);assert.notEqual(edge[0],edge[1]);
  }
 }
 const seen=new Set([ring[0][0]]);
 for(let n=0;n<ring.length;n++)for(const [a,b] of ring){
  if(seen.has(a)||seen.has(b)){seen.add(a);seen.add(b)}
 }
 assert.equal(ring.length,seen.size);
 assert.ok(distance(tip,indexContact)<.000001);
});

test('both sets of gripping fingers meet the rolling pin at full and reduced detail',()=>{
 const {grip,bore}=pastry;
 for(const side of [-1,1])for(const fine of [true,false]){
  const g=new MeshWriter({actor:true});
  rollingHand(g,side,grip,bore,fine);
  const contacts=Array(4).fill(Infinity),edges=new Map();
  const tr=g.indices,point=i=>g.coords.slice(3*i,3*i+3);
  for(let i=0;i<tr.length;i+=3){
   if(g.colours[4*tr[i]+3]!==M.flourHand)continue;
   for(let j=0;j<3;j++){
    const a=tr[i+j],b=tr[i+(j+1)%3];
    // Closest approach of an entire edge, including the sag between vertices.
    const [x,y,z]=point(a),[u,v,w]=point(b);
    const dy=v-y,dz=w-z;
    const t=Math.min(1,Math.max(0,-(dy*y+dz*z)/(dy*dy+dz*dz||1)));
    const d=Math.hypot(y+dy*t,z+dz*t)-bore;
    assert.ok(d>0);
    const digit=Math.min(3,Math.max(0,Math.floor(((x+t*(u-x))*side-grip)*50+2)));
    contacts[digit]=Math.min(contacts[digit],d);
    const key=a*g.count+b,rev=b*g.count+a;
    assert.ok(a!==b&&!edges.has(key));
    if(!edges.delete(rev))edges.set(key,[a,b]);
   }
  }
  assert.ok(contacts.every(d=>d<.0001));
  assert.ok(edges.size>0);
  for(const [a,b] of edges.values())for(const k of [a,b])assert.ok(g.coords[3*k+2]<-.124);
 }
});

import {buildWorld} from '../src/scene.js';
import {random} from '../src/math.js';
import {poseWriter,motion,init,humanPose} from '../src/cast.js';
import {warning} from '../src/score.js';

test('the raised lantern clears the arm, including the wide rim below the lid',()=>{
 const w=buildWorld(),r=random(7133),dyes=new Uint8Array(28*w.cast.length);
 const bones=new Float32Array(192*w.cast.length),pose=poseWriter(bones);
 w.cast.forEach((a,i)=>init(a,i,dyes,r));
 const a=w.cast.find(a=>a.style==='tend');
 const local=(i,y)=>{
  const start=192*a.id+12*i,b=192*a.id+12*15;
  const p=[0,4,8].map(k=>bones[start+k+3]+bones[start+k+1]*y-bones[b+k+3]);
  return [0,1,2].map(d=>(p[0]*bones[b+d]+p[1]*bones[b+d+4]+p[2]*bones[b+d+8])/(a.size*a.size));
 };
 let gap=Infinity;
 for(let j=0;j<4800;j++){
  const t=j/60,m=motion(a,t);
  pose.begin(a,m.point,m.angle);humanPose(pose,a,t,m,warning(t,m.point),[]);
  for(const i of [3,5])for(let k=0;k<=42;k++){
   const y=-(i===3?.306:.291)*k/42;
   const [u,v,w]=local(i,y);
   const r=Math.hypot(u,w);
   const R=i===3?.095:(y>-.161?.084:.066);
   // Enclose the lantern by three conservative coaxial cylinders.
   const clearance=(radius,top,base)=>Math.hypot(Math.max(0,r-radius),Math.max(0,v+top,-base-v))-R;
   gap=Math.min(gap,clearance(.16,.217,.522),clearance(.103,.188,.299),clearance(.056,.131,.211));
  }
 }
 assert.ok(gap>.009);
});
