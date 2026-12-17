import test from 'node:test';
import assert from 'node:assert/strict';
import {resolutionControl} from '../src/pacing.js';

test('a switch from fast delivery to a stable 30 Hz keeps full detail',()=>{
 const r=resolutionControl();
 for(let i=0;i<360;i++)r.observe(1/30);
 assert.equal(r.scale,1);
 for(let i=0;i<180;i++)r.observe(1/60);
 for(let i=0;i<360;i++)r.observe(1/30);
 assert.equal(r.scale,1);
 for(let i=0;i<900;i++)r.observe(1/60);
 assert.equal(r.scale,1);
 r.reset();
 for(let i=0;i<360;i++)r.observe(1/30);
 assert.equal(r.scale,1);
});

test('resolution survives pauses, occasional stalls and stable 30 Hz delivery',()=>{
 const r=resolutionControl();
 for(let i=0;i<1800;i++){
  assert(!r.observe(i%120===0?.14:1/60));
  assert(!r.observe(1/30));
 }
 for(let i=0;i<25;i++)assert(!r.observe(.08));
 assert(!r.observe(2.5));
 for(let i=0;i<50;i++)assert(!r.observe(.08,false));
 for(let i=0;i<25;i++)assert(!r.observe(.08));
 assert.equal(r.scale,1);
});

test('sustained overload drops two resolution steps with deliberate recovery',()=>{
 const r=resolutionControl();
 const run=(hz,duration)=>{
  const changes=[];
  for(let i=0;i<duration*hz;i++){
   if(r.observe(1/hz))changes.push(r.scale);
  }
  return changes;
 };
 assert.deepEqual(run(24,10),[.82,.66]);
 assert.deepEqual(run(35,6),[]);
 assert.deepEqual(run(60,8),[]);
 assert.deepEqual(run(60,26),[.82,1]);
 assert.deepEqual(run(53,20),[]);
 assert.deepEqual(run(18,8),[.82,.66]);
 assert.deepEqual(run(60,14),[]);
});
