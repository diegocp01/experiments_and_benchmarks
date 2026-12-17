import * as T from '../vendor/three.module.min.js';
import {sin,cos,hypot,phase,smooth,random} from './math.js';
import {relative,shots} from './score.js';

// Small-angle response of a hanging lamp to a sequence of horizontal
// impulses. The analytic solution is reversible, so even a jump in time
// reproduces the motion, and impulses carry through the loop boundary.
export function shocks(pivot){
 const hits=[];
 for(const shot of shots){
  if(shot.water)continue;
  const [x,y,z]=pivot.map((c,i)=>c-shot.to[i]);
  const distance=hypot(x,y,z);
  const strength=.209*shot.power/(1+(distance/11.24)**2);
  const len=Math.max(1,hypot(x,z));
  hits.push({time:shot.land+.0028*distance,strength,x:x/len,z:z/len,seed:shot.id});
 }
 return hits;
}
export function pendulum(t,d,hits,seed){
 const w=Math.sqrt(9.81/d-.388**2);
 let dx=.008*sin(phase(t,19)+seed),dz=.006*sin(phase(t,24)+1.47*seed),spin=0;
 for(const h of hits){
  const age=relative(t,h.time);
  if(age<=0||age>14)continue;
  const amplitude=h.strength*Math.exp(-age*.388)*(1-smooth(11,14,age));
  const swing=amplitude*sin(age*w);
  dx+=h.x*swing;dz+=h.z*swing;
  spin+=amplitude*.252*sin(age*1.47)*sin(.94*h.seed);
 }
 const k=.198/Math.sqrt(.198**2+dx*dx+dz*dz);
 return [-k*dz,spin,k*dx];
}
export function hangingLights(world,pipe){
 const lightTable=pipe.u.lightTable.value;
 const f=new T.Vector3(),offset=new T.Vector3(),euler=new T.Euler();
 const fixtures=world.hanging.map(({index,light,pivot,d,r,candles})=>{
  const mesh=pipe.solids[index],origin=new T.Vector3(...pivot);
  mesh.matrixAutoUpdate=false;
  const lamp=world.lamps[light];
  const points=[lamp,...candles].map(a=>({p:a.p,rest:new T.Vector3(...a.p)}));
  return {mesh,origin,d,r,lamp,points,hits:shocks(pivot),row:8*(light+1)};
 });
 const rng=random(10919);
 const grains=Array.from({length:52},()=>({x:rng(-1,1),z:rng(-1,1),size:rng(.008,.024),
  pause:rng(0,.68),s:rng(0,19),side:rng(-.41,.41),air:rng(.43,.94)}));
 const motes=[.758,.53,.267],plaster=[.24,.197,.143];
 return (t,dust,embers)=>{
  for(const a of fixtures){
   const {mesh,origin,d,lamp,points,hits,row}=a;
   const angle=pendulum(t,d,hits,lamp.seed);
   const m=mesh.matrix.makeRotationFromEuler(euler.set(...angle,'XZY'));
   m.setPosition(offset.copy(origin).sub(f.copy(origin).applyMatrix4(m)));
   mesh.matrixWorldNeedsUpdate=true;
   for(const {p,rest} of points)f.copy(rest).applyMatrix4(m).toArray(p);
   lightTable.image.data.set(lamp.p,row);
   for(const hit of hits){
    if(hit.strength<.047)continue;
    const age=relative(t,hit.time);
    if(age<0||age>3.43)continue;
    // Powder sifts from the ceiling joints around the anchor. Larger
    // fragments fall quickly, and finer illuminated dust drifts after it.
    const force=smooth(.045,.197,hit.strength);
    for(let j=0;j<grains.length;j++){
     const v=grains[(j+hit.seed)%grains.length];
     const u=age-v.pause*(j<9?.36:1);
     if(u<0)continue;
     const x=origin.x+v.x*3.19+u*v.side;
     const z=origin.z+v.z*1.86+u*.178;
     const y=origin.y-.15;
     if(j<9){
      const k=u/2.931;
      if(k>=1)continue;
      const size=(.41+1.71*k)*v.air;
      dust.put(x,y-k*3.462*v.air,z,size,size*1.63,5,plaster,
       .287*force*smooth(0,.085,k)*(1-smooth(.22,1,k)),v.s,k+.264*v.s);
     }else{
      const k=u*(.73+v.air*.66);
      if(k>1)continue;
      const drop=k*k*3.642;
      embers.put(x,y-drop,z,v.size,v.size*(1+2.23*k),3,motes,force*(1-smooth(.596,.951,k)),v.s,-.142*v.side);
     }
    }
   }
  }
  lightTable.needsUpdate=true;
 };
}
