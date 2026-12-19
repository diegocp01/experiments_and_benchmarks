import assert from 'node:assert/strict';
import {ruptureAt,sinkingDepth} from '../src/lava.js';
import {chassis,loseFooting} from '../src/support.js';
import {STILL,REVEAL} from '../src/game.js';
import {Group} from 'three';

function close(a,b,limit=1e-8){
  assert.ok(Math.abs(a-b)<limit,`${a} and ${b} differ by at least ${limit}`);
}

// Metres and seconds. The derivative must be continuous where a slab
// first meets liquid, including after an upward pressure impulse.
for(const kick of [0,.7,1.8]){
  for(const contact of [.115,.225,.304]){
    const depth=t=>sinkingDepth(t,1.65,contact,kick);
    close(depth(-.4),0);
    close(depth(.1),.04905-kick*.1);
    close(depth(contact),4.905*contact**2-contact*kick);
    const dt=1e-6;
    close((depth(contact+dt)-depth(contact-dt))/(2*dt),9.81*contact-kick,1e-5);
    close(depth(6)-depth(5),1.65);
  }
}

// Tip only when the centre no longer has a supporting diagonal. This
// also checks a westbound car whose front axle points along +X.
for(const [x,z,yaw,track,length,speed] of [[-7.7,-9.3,0,1.67,2.97,1.55],
  [7.55,-8.16,.03,1.67,2.97,1.55],[-15.75,-19.6,-Math.PI/2,1.67,2.97,1.55],
  [7.45,-34,0,2.44,5.45,2.3]]){
  const pose=chassis(x,z,yaw,track,length,speed);
  const supports=[[-1,-1],[1,-1],[-1,1],[1,1]].map(([a,b])=>{
    const dx=a*track/2,dz=b*length/2;
    return ruptureAt(x+dx*Math.cos(yaw)+dz*Math.sin(yaw),z-dx*Math.sin(yaw)+dz*Math.cos(yaw))*REVEAL;
  });
  const second=supports.slice().sort((a,b)=>a-b)[1];
  assert.ok(second>0&&second<REVEAL);
  for(const value of Object.values(pose(STILL+second-.0001)))close(value,0);
  const end={...pose(STILL+REVEAL)};
  for(const fps of [10,30,60,144]){
    let previous=0;
    for(let i=0;i<=REVEAL*fps;i++){
      const t=i/fps;
      const {drop,roll,pitch}=pose(STILL+t);
      assert.ok(drop>=previous&&Number.isFinite(roll+pitch));
      const [lf,rf,lr,rr]=supports.map(at=>sinkingDepth(t-at,speed));
      close(drop,Math.min(lf+rr,rf+lr)*.5);
      previous=drop;
    }
    assert.deepEqual(pose(STILL+REVEAL),end);
  }
  assert.ok(end.drop>0);
  assert.deepEqual(pose(0),{pitch:0,roll:0,drop:0});
}
const section=new Group(),prop=new Group();
prop.position.set(8,.5,12);section.add(prop);
const update=loseFooting(section,8,12,3.85,.8,2.16);
update(STILL+4);
assert.equal(section.visible,false);
update(0);section.updateMatrixWorld();
assert.deepEqual(prop.position.clone().applyMatrix4(section.matrixWorld).toArray(),[8,.5,12]);
assert.equal(section.visible,true);
console.log('Gravity, drag, four-wheel support, 10–144 fps consistency and street prop reset passed');
