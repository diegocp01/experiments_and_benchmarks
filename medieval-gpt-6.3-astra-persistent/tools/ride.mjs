// Inspect the live browser camera at road and eye height. Use a real mouse
// event for selection and the public controls for camera changes.
import {browser} from './browser.mjs';
import assert from 'node:assert/strict';
import {mkdir,writeFile} from 'node:fs/promises';
const base=process.env.VESPER_URL||'http://127.0.0.1:4174/';
const b=await browser();
try{
 const p=await b.newPage({viewport:{width:1260,height:728},reducedMotion:'reduce'});
 const errors=[];
 p.on('pageerror',e=>errors.push(e.message));
 p.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,256))});
 await p.goto(base+'?test&scale=1');
 await p.waitForFunction(()=>window.vesper);
 await mkdir('review/work',{recursive:true});
 const frame=async label=>{
  const info=await p.evaluate(()=>({id:vesper.orbit.following,
    view:vesper.orbit.state.map(x=>+x.toFixed(3)),eye:vesper.pipe.camera.position.toArray(),t:vesper.info().elapsed}));
  await p.screenshot({path:'review/work/'+label+'.jpg',quality:97});
  return info;
 };
 await p.keyboard.press('g');
 await p.waitForTimeout(280);
 let start=await frame('foot0');
 await p.keyboard.down('Shift');await p.keyboard.down('w');
 for(let [i,x] of [33,29,24,20.5].entries()){
  await p.waitForFunction(x=>vesper.pipe.camera.position.x<x,x);
  await frame('foot'+(i+1));
 }
 await p.keyboard.up('w');
 const yaw=await p.evaluate(()=>vesper.orbit.goal[3]);
 await p.mouse.move(490,350);await p.mouse.down();await p.mouse.move(740,335,{steps:6});await p.mouse.up();
 assert(Math.abs((await p.evaluate(()=>vesper.orbit.goal[3]))-yaw)>.3);
 await p.keyboard.up('Shift');
 await p.keyboard.press('g');
 await p.keyboard.press('l');await p.waitForTimeout(220);
 const ride=await frame('ride0');
 assert(Number.isInteger(ride.id));
 for(let i=1;i<=6;i++){
  await p.waitForTimeout(530);
  const next=await frame('ride'+i);
  assert.equal(next.id,ride.id);
  assert(Math.hypot(next.view[0]-ride.view[0],next.view[2]-ride.view[2])>2);
 }
 await p.keyboard.press('l');await p.waitForTimeout(188);
 assert.notEqual((await frame('ride7')).id,ride.id);
 await p.keyboard.press('1');await p.waitForTimeout(360);
 const xy=await p.evaluate(async()=>{
  const {Vector3}=await import('/vendor/three.module.min.js');
  const a=vesper.world.cast.findIndex(a=>a.role==='king');
  const data=vesper.world.transforms,k=(16*a+2)*12;
  let p=new Vector3(data[k+3],data[k+7]+.101,data[k+11]).project(vesper.pipe.camera);
  return [(1+p.x)*innerWidth/2,(1-p.y)*innerHeight/2,a];
 });
 await p.mouse.dblclick(xy[0],xy[1]);
 await p.waitForTimeout(327);
 const lock=await frame('follow');
 assert.equal(lock.id,xy[2]);
 await p.mouse.wheel(0,-450);await p.waitForTimeout(563);
 const close=await frame('closer');
 assert(close.view[5]<lock.view[5]);
 await p.mouse.move(620,354);await p.mouse.down();await p.mouse.move(731,367,{steps:12});await p.mouse.up();
 assert.equal((await frame('shoulder')).id,lock.id);
 await p.keyboard.press('Escape');await p.waitForTimeout(220);
 assert.equal(await p.evaluate(()=>vesper.orbit.following),null);
 assert.deepEqual(errors,[]);
 console.log('First-person, cavalry tracking, direct pick, zoom, orbit, release',ride.id,xy[2],start.eye);
}finally{await b.close()}
