import assert from 'node:assert/strict';
import {advance, jump, newGame, reset, STILL, REVEAL, inside} from '../src/game.js';

const g=newGame();
function step(n,x=0,z=0){
  for(let i=0;i<n;i++)advance(g,1/120,x,z);
}
function secondCab(delay){
  reset(g);
  step((STILL+REVEAL)*120);
  jump(g);step(121+delay);
  assert.equal(g.standing,1);
  jump(g);
}
function planted(bus){
  assert.equal(g.mode,'playing');
  assert.equal(g.standing,bus.id);
  assert.ok(inside(bus,g.x,g.z));
  assert.equal(g.y,bus.y);
  assert.equal(g.vy,0);
}
const first=g.platforms[2];
// Actual inputs from spawn, including a frame-precise late change of direction.
for(const turn of [74,75,76,78]){
  secondCab(20);
  step(turn,0,-1);step(103-turn,1,0);
  planted(first);
  step(180);planted(first);
  jump(g);step(12,0,-1);
  assert.equal(g.standing,null);
  assert.ok(g.y>first.y);
}
for(const delay of [0,20,120,255]){
  for(const x of [0,-1]){
    secondCab(delay);
    step(112,x,-1);
    step(120);planted(first);
  }
}
// Sample the actual outer skin, including the asymmetric front and rear
// overhangs of the cabs. Keep pressing outward through the landing pose.
let contacts=0;
for(const vehicle of g.platforms.filter(p=>p.body)){
  const {width,front,rear}=vehicle.body;
  for(const sx of [-1,0,1])for(const sz of [-1,0,1]){
    for(const overlap of [-.2,0,.24,.39]){
      reset(g);
      Object.assign(g,{mode:'playing',time:1,standing:null,last:vehicle.id===0?1:vehicle.id-1,aim:vehicle.id,
        coyote:0,x:vehicle.x+sx*(width/2+overlap),
        z:vehicle.z+(sz<0?front:sz>0?rear:0)+sz*overlap,
        y:vehicle.y+.02,vy:-6,vx:sx*3,vz:sz*3});
      step(1);planted(vehicle);
      step(21,sx,sz);planted(vehicle);
      step(180);planted(vehicle);contacts++;
      jump(g);step(1);
      assert.ok(g.standing==null&&g.y>vehicle.y);
    }
  }
}
// These exact input replays both went into the lava before the fix.
secondCab(20);step(68,0,-1);step(54,1);step(170);planted(first);
secondCab(20);step(231,0,-1);jump(g);step(80,0,-1);step(61,-1);step(140);planted(g.platforms[3]);

// A shoe can reach an edge just after the centre crosses the top.
reset(g);
Object.assign(g,{mode:'playing',time:1,standing:null,last:1,aim:2,coyote:0,
  x:first.x+first.body.width/2+.54,z:first.z,y:first.y+.008,vy:-6,vx:-5});
step(1,-1);assert.equal(g.standing,null);
step(3,-1);planted(first);
// Arriving at the same point from below must not trigger a catch.
reset(g);
Object.assign(g,{mode:'playing',time:1,standing:null,last:1,aim:2,coyote:0,
  x:first.x,z:first.z,y:first.y-.09,vy:-6});
step(120);assert.equal(g.mode,'dead');
// No catch through the wall, and the player can still deliberately walk off.
secondCab(20);step(60,0,-1);step(43,1);step(150);
assert.equal(g.mode,'dead');assert.equal(g.last,1);
secondCab(20);step(108,0,-1);planted(first);
step(180,1);assert.equal(g.mode,'dead');
secondCab(20);step(108,0,-1);planted(first);
step(900);assert.equal(g.mode,'dead');
console.log(contacts,'vehicle contacts, cab-to-bus and bus-to-cab corners, late toe, wall rejection, re-jump, clear miss, walk-off and sinking passed');
