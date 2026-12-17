// Measure the contact phase at the animated end of each leg in world space.
import {buildWorld} from '../src/scene.js';
import assert from 'node:assert/strict';
import {init,motion,poseWriter,horsePose,humanPose} from '../src/cast.js';
import {terrainHeight} from '../src/terrain.js';
import {random,mod,TAU,clamp,mix} from '../src/math.js';
import {hoofOffset,stanceTime} from '../src/stride.js';
const w=buildWorld(),rng=random(7133),n=w.cast.length;
const dyes=new Uint8Array(n*28),bones=new Float32Array(n*16*12),pose=poseWriter(bones);
w.cast.forEach((actor,i)=>init(actor,i,dyes,rng));
function support(a,m,p) {
 if(a.band)return terrainHeight(p[0],p[2]);
 if(!a.route)return m.point[1];
 // Project the planted sole onto the actual route, not the ground below
 // the hips, which can be much lower than the foot on an inclined deck.
 let best=Infinity,y;
 for(let i=0;i<a.route.length;i++){
  if(a.treads&&Math.abs(i-m.tread)>1.75)continue;
  const start=a.route[i],end=a.route[i+1]||start;
  let dx=end[0]-start[0],dz=end[2]-start[2];
  let x=p[0]-start[0],z=p[2]-start[2];
  const u=a.treads?0:clamp((x*dx+z*dz)/(dx*dx+dz*dz||1));
  const d=(x-u*dx)**2+(z-u*dz)**2;
  if(d<best){best=d;y=mix(start[1],end[1],u)}
 }
 return y;
}
function foot(a,b,y,z){
 let k=12*(16*a.id+b);
 return [0,4,8].map(j=>bones[k+j+1]*y+bones[k+j+2]*z+bones[k+j+3]);
}
function stats(values){
 values.sort((a,b)=>a-b);
 return [0,.01,.1,.5,.9,.99,1].map(n=>+(values[Math.floor((values.length-1)*n)]).toFixed(4));
}
for(let name of ['gallop','march','stable','stairs','route']){
 const horse=['gallop','stable'].includes(name);
 let actors=w.cast.filter(a=>name==='stairs'?a.treads:a.style===name&&!a.stairs);
 if(actors.length>15)actors=actors.filter((a,i)=>i%Math.floor(actors.length/10)===0);
 const phases=Array.from({length:20},()=>[]),distances=[],travel=[],swing=[],floor=[],slide=[],stretch=[];
 for(const a of actors){
  let prev=[];
  for(let i=0;i<=80*50;i++){
   const t=i/50,m=motion(a,t);
   pose.begin(a,m.point,m.angle);
   if(horse)horsePose(pose,a,t,m);else humanPose(pose,a,t,m,0,[]);
   for(let j=0;j<(horse?4:2);j++){
    const k=12*(16*a.id+(horse?3:7)+j);
    stretch.push(Math.hypot(bones[k+1],bones[k+5],bones[k+9])/a.size);
    let f=foot(a,11+j,horse?-.352:-.105,horse?.062:.049);
    let stance=horse?mod(m.cycle/TAU-hoofOffset[j],1):mod(m.cycle/TAU+j*.5,1);
    phases[Math.floor(stance*20)].push(stretch.at(-1));
    // In the stall one front hoof occasionally paws the straw on purpose.
    let planted=horse?(name==='stable'?j!==a.id%2:stance<.276):m.walk>.999&&(a.treads?Math.abs(m.tread-j-2*Math.round((m.tread-j)*.5))<.314:stance<stanceTime(m));
    let height=support(a,m,f);
    let above=f[1]-height;
    if(horse)above-=.081*Math.abs(bones[12*(16*a.id+11+j)+6]);
    floor.push(above);
    if(process.env.DEBUG_STEP&&above<-.10)console.log('climb',a.id,+t.toFixed(2),j,+m.tread.toFixed(3),+m.walk.toFixed(3),+above.toFixed(3),m.sign,f.map(x=>+x.toFixed(3)));
    if(planted){
     if(process.env.VERBOSE&&name==='gallop'&&above>.105)console.log(a.id,t,j,stance.toFixed(2),above.toFixed(3),m.point.map(x=>x.toFixed(3)),f.map(x=>x.toFixed(3)));
     distances.push(above);
     if(prev[j]){
      const speed=Math.hypot(f[0]-prev[j][0],f[2]-prev[j][2])*50;
      travel.push(speed);
      if(m.speed>.01)slide.push(speed/m.speed);
     }
     prev[j]=f;
    }else {prev[j]=null;swing.push(above)}
   }
  }
 }
 if(process.env.VERBOSE&&name==="gallop")console.log("max and p99 stretch by phase",phases.map(x=>stats(x).slice(-2)));
 const error=stats(distances.map(Math.abs)),speed=stats(travel);
 console.log(name,distances.length,'planted samples, p99 absolute vertical error',error[5],'m, median drift',speed[3],'m/s');
 assert.ok(distances.length>5000&&error[5]<.012&&speed[3]<.001);
 assert.ok(stretch.every(k=>Number.isFinite(k)&&k>.95&&k<1.06));
 if(process.env.VERBOSE)console.log(name,JSON.stringify({n:distances.length,contact:stats(distances),stretch:stats(stretch),all:stats(floor),speed,slip:slide.length?stats(slide):null}));
}
