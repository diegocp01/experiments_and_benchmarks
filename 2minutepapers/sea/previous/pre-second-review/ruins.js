import * as THREE from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';

// Built masonry, not a texture on a continuous concrete wall. Every visible
// block also contributes its triangles to the collision envelope.
export function buildRuins(scene,{ground,noise,curve,materials}){
 const batches=materials.map(()=>[]),colliders=[],posts=[];
 const put=(geometry,position,rotation=0,material=0)=>{
  geometry.deleteAttribute('uv');
  const matrix=new THREE.Matrix4().compose(new THREE.Vector3(...position),
   typeof rotation==='number'?new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0,1,0),rotation):rotation,
   new THREE.Vector3(1,1,1));
  geometry.applyMatrix4(matrix);batches[material].push(geometry.toNonIndexed());geometry.dispose();
 };
 function block(w,h,d,seed=0,wear=.04){
  const g=new THREE.BoxGeometry(w,h,d,5,3,4),p=g.attributes.position;
  const half=new THREE.Vector3(w/2,h/2,d/2),bevel=Math.min(w,h,d)*.09;
  const v=new THREE.Vector3(),q=new THREE.Vector3(),delta=new THREE.Vector3();
  for(let i=0;i<p.count;i++){
   v.fromBufferAttribute(p,i);q.copy(v).clamp(half.clone().negate().addScalar(bevel),half.clone().addScalar(-bevel));
   delta.copy(v).sub(q).normalize();v.copy(q).addScaledVector(delta,bevel);
   const grain=noise(v.x*8+seed,v.y*9+seed*.3,v.z*8)-.5;
   v.addScaledVector(delta,Math.min(wear,bevel*.6)*grain);
   // A worn top corner has actual missing volume and an irregular silhouette.
   const corner=Math.exp(-((v.x-w*.39)**2+(v.z-d*.37)**2)/Math.max(.015,w*d*.035));
   v.y-=Math.max(0,v.y/half.y)*corner*Math.min(wear*2.5,h*.32);
   p.setXYZ(i,v.x,v.y,v.z);
  }
  g.computeVertexNormals();return g;
 }
 function column(x,z,base,height,radius,seed,tilt=0){
  const rings=12,sides=48,positions=[],indices=[];
  const jagged=theta=>.10*Math.sin(theta*3+seed)+.055*Math.sin(theta*7-seed)+tilt*Math.cos(theta-.7);
  for(let j=0;j<=rings;j++)for(let i=0;i<=sides;i++){
   const a=i/sides*Math.PI*2,t=j/rings;
   // Gentle taper, shallow flutes, and a diagonal broken crown.
   const flute=1-.055*Math.pow(.5+.5*Math.cos(a*12),2);
   const r=radius*(1-.065*t)*flute*(1+.012*Math.sin(a*5+seed+t*9));
   positions.push(r*Math.cos(a),t*(height+jagged(a)),r*Math.sin(a));
  }
  for(let j=0;j<rings;j++)for(let i=0;i<sides;i++){
   const a=j*(sides+1)+i,b=a+sides+1;indices.push(a,b,a+1,b,b+1,a+1);
  }
  const crown=positions.length/3;positions.push(0,height-.055,0);
  const foot=positions.length/3;positions.push(0,0,0);
  for(let i=0;i<sides;i++){const a=rings*(sides+1)+i;indices.push(crown,a+1,a,foot,i,i+1);}
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));g.setIndex(indices);g.computeVertexNormals();
  put(g,[x,base,z],0,0);
  posts.push({x,z,r:radius,top:base+height+Math.abs(tilt)+.155});
 }
 const stone=(w,h,d,x,y,z,seed,rotation=0,material=0,wear=.045)=>put(block(w,h,d,seed,wear),[x,y,z],rotation,material);

 // The lower ruin is a drowned colonnade: three distinct standing remnants,
 // one low plinth and a fallen drum, with gaps where the surf can pass.
 const columns=[[-.1,4.65,2.45,.38,.28],[2.15,4.85,1.65,.40,-.35],[4.65,4.35,2.3,.37,.18]];
 columns.forEach(([x,z,h,r,fracture],i)=>{
  const y=ground(x,z);
  stone(r*2.8,.20,r*2.8,x,y+.055,z,10+i,.015*(i-1),1);
  stone(r*2.35,.15,r*2.35,x,y+.22,z,13+i,0,0);
  column(x,z,y+.29,h,r,20+i,fracture);
 });
 const stumpX=5.9,stumpZ=3.8,stumpY=ground(stumpX,stumpZ);
 stone(.95,.2,.95,stumpX,stumpY+.04,stumpZ,28,.04,1);
 column(stumpX,stumpZ,stumpY+.12,.56,.34,29,.10);
 // The fallen drum rests in sand. It is never presented as an underwater arch.
 const fallen=new THREE.CylinderGeometry(.32,.35,1.22,32,5);
 const fp=fallen.attributes.position;
 for(let i=0;i<fp.count;i++){const x=fp.getX(i),y=fp.getY(i),z=fp.getZ(i);fp.setY(i,y+(noise(x*7+4,y*5,z*7)-.5)*.13);}
 fallen.computeVertexNormals();
 put(fallen,[3.35,ground(3.35,3.45)+.15,3.45],new THREE.Quaternion().setFromEuler(new THREE.Euler(.16,.45,Math.PI/2)),0);
 for(let i=0;i<12;i++){
  const x=.2+i*.47,z=5.25+.15*Math.sin(i*1.8),y=ground(x,z);
  if(i===3||i===8)continue;
  stone(.43,.14,.56,x,y+.015,z,80+i,.05*Math.sin(i),i%3===0?1:0,.035);
 }
 for(let i=0;i<14;i++){
  const x=-.55+(i%5)*1.43+Math.sin(i*7)*.18,z=3.85+Math.floor(i/5)*.63;
  stone(.20+(i%3)*.08,.15,.23,x,ground(x,z)+.035,z,90+i,i*1.7,i%2,.045);
 }

 // Curved stair, built as worn tread stones and individual retaining courses.
 const steps=20,width=1.72,depth=curve.getLength()/steps*1.06;
 for(let i=0;i<steps;i++){
  const t=(i+.5)/steps,p=curve.getPointAt(t),v=curve.getTangentAt(t),yaw=Math.atan2(v.x,v.z);
  const flare=1+Math.pow(1-t,9)*.3;
  stone(width*flare,1.7,depth,p.x,p.y-.92,p.z,120+i,yaw,1,.03);
  for(let j=0;j<2;j++){
   const side=(j-.5)*width*flare*.5,n=new THREE.Vector3(v.z,0,-v.x).normalize();
   const chipped=(i===3&&j===0)||(i===12&&j===1);
   stone(width*flare*.5-.018,.18,depth*.97,p.x+n.x*side,p.y-.09,p.z+n.z*side,150+i*2+j,yaw,chipped?1:0,chipped?.13:.04);
  }
 }
 for(const side of [-1,1])for(let i=0;i<24;i++){
  const t=(i+.5)/24,p=curve.getPointAt(t),v=curve.getTangentAt(t),n=new THREE.Vector3(v.z,0,-v.x).normalize(),yaw=Math.atan2(v.x,v.z);
  const flare=1+Math.pow(1-t,9)*.3,off=side*(width*.5*flare+.18),d=curve.getLength()/24;
  const damage=side===-1&&i>=7&&i<=9;
  for(let row=0;row<5;row++){
   if((damage&&row>=3)||(side===1&&i>=20&&row===4))continue;
   const stagger=(row%2?-.15:.15)*d;
   stone(.36,.37,d*.98,p.x+n.x*off+v.x*stagger,p.y-1.42+row*.39,p.z+n.z*off+v.z*stagger,200+i*5+row+side*17,yaw,(i+row)%5===0?1:0,.04);
  }
  if(!damage&&i<22)stone(.43,.14,d*.99,p.x+n.x*off,p.y+.43,p.z+n.z*off,340+i,yaw,0,.04);
 }
 // A destination for the stair: an open terrace with a broken rear wall and
 // two dry-land column remnants. The footprint stays inside the cutaway.
 const terraceY=8.69;
 for(let i=0;i<5;i++)for(let j=0;j<3;j++){
  const x=6.35+i*.77,z=-4.95+j*.7;
  if((i===0&&j===2)||(i===4&&j===0))continue;
  const bottom=ground(x,z);
  if(terraceY>bottom)stone(.76,Math.max(.16,terraceY-bottom),.69,x,(terraceY+bottom)/2,z,400+i*3+j,0,1,.035);
  stone(.76,.17,.69,x,terraceY+.08,z,450+i*3+j,0,(i+j)%4===0?1:0,.04);
 }
 for(let i=0;i<7;i++)for(let row=0;row<(i<2?4:i<5?2:1);row++){
  const x=6.02+i*.55+(row%2)*.22;
  stone(.53,.34,.43,x,terraceY+.34+row*.36,-5.2,500+i*5+row,0,(i+row)%4===0?1:0,row===3?.10:.04);
 }
 for(const [x,z,h,seed] of [[6.15,-3.8,1.65,560],[9.8,-4.15,.85,570]]){
  stone(.84,.20,.84,x,terraceY+.25,z,seed,0,1);
  column(x,z,terraceY+.35,h,.29,seed,.23);
 }
 for(let i=0;i<8;i++)stone(.25+(i%2)*.18,.18,.26,6.4+i*.36,terraceY+.23,-4.5+Math.sin(i)*.35,600+i,i*.91,i%2,.065);

 batches.forEach((parts,i)=>{
  if(!parts.length)return;
  const geometry=mergeGeometries(parts);parts.forEach(g=>g.dispose());
  const mesh=new THREE.Mesh(geometry,materials[i]);mesh.castShadow=mesh.receiveShadow=true;mesh.name=`Ruined limestone ${i}`;
  scene.add(mesh);colliders.push(mesh);
 });
 return {colliders,posts};
}
