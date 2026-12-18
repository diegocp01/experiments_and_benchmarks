import test from 'node:test';
import assert from 'node:assert/strict';
import {Vector2,Vector3,PerspectiveCamera} from '../vendor/three.module.min.js';
import {takes} from '../src/direction.js';
import {focusLens,lensSettings,exposure,shutterAngle} from '../src/optics.js';
import {chainCurve,deckHeight} from '../src/gate.js';
import {loop,mod,distance} from '../src/math.js';

test('a subpixel exposure is balanced across the pupil, shutter and film',()=>{
 for(const count of [1,2,3,4,6,7,8,9,16,17,23,24,25,33,37,41,48,49,63,64,197,256]){
  const samples=exposure(3.5,count,1/48);
  assert.equal(samples.length,count);
  for(const key of ['x','y','u','v','time']){
   const mean=samples.reduce((sum,s)=>sum+s[key],0)/count;
   assert.ok(Math.abs(mean-(key==='time'?3.5:0))<1e-9);
  }
  for(let s of samples){
   assert.ok(Math.hypot(s.x,s.y)<1&&Math.abs(s.u)<.5&&Math.abs(s.v)<.5);
   assert.ok(Math.abs(s.time-3.5)<=1/96+1e-8);
  }
  assert.equal(samples.filter(s=>s.final).length,1);
  assert.equal(samples.at(-1).time,3.5);
  // At two samples the exact centre ray leaves one opposite pupil sample at the same moment.
  if(count>2)assert.equal(new Set(samples.map(s=>s.time)).size,count);
 }
 for(const count of [0,-1,1.6,257])assert.throws(()=>exposure(0,count,.25));
 assert.throws(()=>exposure(0,1,NaN));
});
test('frames just before and on a cut expose only one take, with a continuous wrap',()=>{
 const take=t=>takes.findLastIndex(k=>k[0]<=mod(t,loop));
 for(let [cut] of takes.slice(1))for(let d of [-.012,-.0053,-1e-5,0,.00001,.008,.013]){
  for(let n of [2,9,16,33]){
   const rays=exposure(cut+d,n,1/48);
   for(let sample of rays)assert.equal(take(sample.time),take(cut+d));
  }
 }
 const seam=exposure(0,21,1/48).map(s=>s.time);
 assert.ok(seam.some(t=>t>79.98)&&seam.some(t=>t>0&&t<.011));
 assert.deepEqual(exposure(loop,21,.01),exposure(0,21,.01));
});
test('iris jitter leaves a point in the focus plane fixed on the film',()=>{
 const camera=new PerspectiveCamera(31,16/9,.04,1600);
 const frame={width:2340,height:1316};
 const U={focusD:{},coc:{},noisePhase:{},rayShift:{value:new Vector2()}};
 const pipe={camera,frame,post:{U}};
 const target=new Vector3(2.5,1.75,3),start=new Vector3(3.1,2.46,4.51);
 const focus=target.distanceTo(start);
 for(const sample of exposure(5,37,1/48)){
  camera.position.copy(start);camera.lookAt(target);
  camera.updateProjectionMatrix();camera.updateMatrixWorld();
  focusLens(pipe,focus,sample);
  const p=target.clone().project(camera);
  assert.ok(Math.abs(p.x*frame.width+2*sample.u)<1e-7);
  assert.ok(Math.abs(p.y*frame.height+2*sample.v)<1e-7);
  assert.equal(U.focusD.value,focus);
  const lens=lensSettings(camera,focus,1.8);
  assert.ok(lens.focalLength>.036&&lens.focalLength<.037);
 }
});
test('drawbridge links follow the suspension curve at equal arc length',()=>{
 const {length,count,at}=chainCurve();
 assert.ok(Math.abs(at(0).p[1]-6.277)<.00001);
 assert.ok(Math.abs(at(1).p[1]-deckHeight(10.586)-.613)<.00001);
 for(let i=1;i<=count;i++){
  const d=distance(at(i/count).p,at((i-1)/count).p);
  assert.ok(Math.abs(d-length/count)<.00001);
 }
});

test('tracking shutters protect moving detail and match at the seam',()=>{
 assert.equal(shutterAngle(0),shutterAngle(loop-.0001));
 for(const t of [21,26.75,55,57.4,59.3,64.61,69.285])assert.ok(shutterAngle(t)<150);
 for(const t of [19.92,25.3,52.47,58.2,63.874,66.15,78.59])assert.equal(shutterAngle(t),180);
 for(const fps of [12,24,30,60])for(let i=0;i<fps*loop;i++){
  const t=i/fps,angle=shutterAngle(t);
  assert.ok(angle>=90&&angle<=180);
  assert.ok(Math.abs(angle-shutterAngle(t-loop))<1.e-7);
  const rays=exposure(t,3,angle/(360*fps));
  const stage=takes.findLastIndex(k=>k[0]<=t);
  for(const p of rays){
   if(!i)continue;
   assert.equal(takes.findLastIndex(k=>k[0]<=p.time),stage);
  }
 }
});


import {plateSize} from '../src/shutter.js';
test('a photograph keeps the viewport composition within the GL and pixel budgets',()=>{
 assert.deepEqual(plateSize(1280,720,false),[3840,2160]);
 assert.deepEqual(plateSize(180,320,true),[1080,1920]);
 for(const mobile of [false,true])for(const limit of [2048,4096,8192]){
  for(const [w,h] of [[1280,720],[1728,1117],[312,796],[845,390],[1080,1080],[2560,1080],[1080,3840]]){
   const [x,y]=plateSize(w,h,mobile,limit);
   assert.ok(x<=limit&&y<=limit&&Math.max(x,y)<=(mobile?1920:3840));
   assert.ok(x*y<=(mobile?1920*1080:3840*2160));
   assert.ok(Math.abs(w*y-h*x)<=Math.max(w,h)*.501);
  }
 }
});
