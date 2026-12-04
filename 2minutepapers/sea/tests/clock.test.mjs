import assert from 'node:assert/strict';
import {createSimulationClock} from '../simulation-clock.js';

for(const hz of [240,480,720,1320]){
 for(const fps of [30,60,120]){
  let draws=0,transport=0,lastTime=0;
  const clock=createSimulationClock(hz,hz/60,()=>draws++,(_,t)=>{transport++;lastTime=t;});
  for(let i=0;i<fps*60;i++)clock.update(1/fps);
  assert.equal(draws,hz*60);assert.equal(transport,3600);assert.equal(lastTime,60);
  assert.ok(clock.diagnostics().backlogSeconds<1e-12);
 }
 const clock=createSimulationClock(hz,hz/60,()=>{},()=>{});
 clock.update(.5);assert.ok(clock.diagnostics().backlogSeconds>=.39);
 for(let i=0;i<20;i++)clock.update(1/60);
 assert.ok(Math.abs(clock.diagnostics().simTime-5/6)<1/hz);
 assert.ok(clock.diagnostics().backlogSeconds<1/hz);
 assert.throws(()=>clock.update(NaN),RangeError);
 assert.throws(()=>clock.update(-1),RangeError);
 clock.reset();assert.equal(clock.diagnostics().simSteps,0);
}
console.log('PASS: 30/60/120 fps at four grid rates; stalls, reset and invalid input.');
