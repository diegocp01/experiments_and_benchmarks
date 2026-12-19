import assert from 'node:assert/strict';
import {course,STILL} from '../src/game.js';
import {drive,queueOffset,trafficPlan,GREEN} from '../src/traffic.js';
import {pedestrians,pedestrianAt} from '../src/foot-traffic.js';
import {roadContact,fallingVehicle} from '../src/road-contact.js';
import {fracturedRoad} from '../src/lava.js';

let state=7481;
const random=()=>((state=(Math.imul(1664525,state)+1013904223)>>>0)/4294967296);
const drivers=trafficPlan(),people=pedestrians(random),route=course().slice(0,15);
const issues=new Map();
function separate(a,b,t){
  const overlap=Math.min((a.w+b.w)/2-Math.abs(a.x-b.x),(a.l+b.l)/2-Math.abs(a.z-b.z));
  const key=a.id+' '+b.id;
  if(overlap>0&&(!issues.has(key)||issues.get(key)[0]<overlap))issues.set(key,[+overlap.toFixed(3),t]);
}
for(let step=0;step<=STILL*60;step++){
  const t=step/60;
  const cars=drivers.map(d=>{
    const s=drive(d,t);
    assert.ok(s.v>=0&&Number.isFinite(s.z+s.x));
    return {...s,w:d.cross?5.16:d.type==='bus'?3.424:d.type==='van'?3.074:1.99,
      l:d.cross?2.21:d.length,id:d.seed};
  });
  for(const p of route){
    const taxi=p.kind==='cab';
    cars.push({...p,w:taxi?1.99:p.w+.224,l:taxi?4.952:p.d+.28,
      z:p.z+queueOffset(p.id,t)-(taxi?.51:0)});
  }
  const walkers=people.map((p,i)=>({...pedestrianAt(p,t),id:'p'+i,w:.43,l:.43}));
  for(const [i,a] of cars.entries()){
    for(let j=i+1;j<cars.length;j++)separate(a,cars[j],t);
    for(const b of walkers)separate(a,b,t);
  }
  for(let i=0;i<walkers.length;i++)
    for(let j=i+1;j<walkers.length;j++)separate(walkers[i],walkers[j],t);
}
assert.deepEqual([...issues],[]);
const lead=drivers[0];
assert.ok(drive(lead,GREEN-.25).v<.13);
assert.ok(drive(lead,GREEN+3).v>2);
for(const p of route)assert.equal(queueOffset(p.id,STILL),0);
for(const p of people){
  const reaction=pedestrianAt(p,p.alert);
  assert.equal(reaction.run,0);
  assert.equal(pedestrianAt(p,STILL).sprint,0);
  assert.ok(pedestrianAt(p,STILL+1.12).sprint===1);
  assert.ok(pedestrianAt(p,STILL+1.5).run>3);
  assert.ok(pedestrianAt(p,STILL+26).hidden);
}
// Check for crossing paths as the crowd accelerates into the turns.
for(let step=0;step<300;step++){
  const t=STILL+step/60;
  const group=people.map((p,id)=>({...pedestrianAt(p,t),id}))
    .filter(q=>!q.hidden&&Math.abs(q.z)<32&&Math.abs(q.x)<15);
  for(const [i,a] of group.entries())for(let j=i+1;j<group.length;j++){
    const b=group[j];
    if(Math.hypot(a.x-b.x,a.z-b.z)<.41)issues.set(a.id+' '+b.id,t);
  }
}
assert.deepEqual([...issues],[]);
console.log(people.length,'pedestrians and',drivers.length,'traffic vehicles, signal, crossing clearance, escape paths and route alignment passed');

// A missing road at the first instant gives pure gravitational acceleration.
// Leaving only the rear axle supported must pitch the nose into the gap.
const stopped=drivers.find(d=>d.seed===121);
const {z}=drive(stopped,STILL);
const body=road=>fallingVehicle(stopped,road,1.6,2.97,1.47);
const free=body({height:()=>-10});
assert.ok(Math.abs(free(STILL+.1).vy+.981)<1e-5);
const edge=body({height:(x,w)=>w<z?-10:0});
assert.ok(edge(STILL+.24).pitch<-.04);
assert.ok(edge(STILL+.24).y>free(STILL+.24).y);

// Rebuild a tessellation using the game's real mesh generator. Replay
// the exact same fixed-step trajectories under variable display rates.
const road=roadContact(fracturedRoad(random));
for(const d of drivers){
  if(d.cross)continue;
  const dims=d.type==='bus'?[3.17,6.4,3.15]:d.type==='van'?[2.7,3.266,2.52]:[1.6,2.97,1.47];
  const pose=fallingVehicle(d,road,...dims);
  const start=pose(STILL),mid=pose(STILL+1.5),end=pose(STILL+4);
  assert.equal(start.y,0);
  assert.ok(mid.y<0&&mid.grounded<1);
  assert.ok(end.y<-3&&end.wet>.99);
  for(const fps of [10,30,60,144]){
    assert.deepEqual(pose(0),start);
    for(let i=1;i<=fps*4;i++){
      const f=pose(STILL+i/fps);
      assert.ok(Number.isFinite(f.y+f.pitch+f.roll+f.vy+f.v));
      assert.ok(f.compression.every(y=>y>=-.124&&y<=.089));
      if(i===fps*1.5)assert.deepEqual(f,mid);
    }
    assert.deepEqual(pose(STILL+4),end);
  }
}
console.log('Free fall, one supported axle, four-wheel contacts on fractured geometry, immersion, replay and 10–144 fps passed');
