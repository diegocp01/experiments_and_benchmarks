// A recording must never lose the open picker, swallow a drag, or leave
// the user with invisible controls. Check a hosted and a local session.
import {browser} from './browser.mjs';
import {gallery} from '../src/vistas.js';
import {pathToFileURL} from 'node:url';
import {resolve} from 'node:path';
import {strict as assert} from 'node:assert';
import {mkdir} from 'node:fs/promises';
const root=process.env.VESPER_URL||'http://127.0.0.1:4174/';
const folder='review/work/mouseRecording';
await mkdir(folder,{recursive:true});
const b=await browser();
try{
 for(const local of [false,true]){
  const p=await b.newPage({viewport:{width:1366,height:768},deviceScaleFactor:1,offline:local,reducedMotion:'no-preference'});
  const errors=[];
  p.on('pageerror',e=>errors.push(String(e)));
  p.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,350))});
  await p.goto(local?pathToFileURL(resolve('Vesper-Keep-Nightfall.html')).href+'#test':new URL('?test&present',root).href);
  await p.waitForFunction(()=>window.vesper&&!document.querySelector('#veil'),null,{timeout:80000});
  const visible=async yes=>p.waitForFunction(on=>+getComputedStyle(document.getElementById('controls')).opacity===(on?1:0),yes,{timeout:8400});
  const wake=async()=>{await p.mouse.move(1077,664);await p.mouse.move(1117,703);await visible(true)};
  const shot=async id=>p.screenshot({path:folder+'/'+(local?'file-':'web-')+id+'.jpg',type:'jpeg',quality:94});
  if(local){
   await p.waitForTimeout(2150);await visible(true);
   await p.keyboard.press('u');
  }
  await visible(false);
  assert.equal(await p.locator('canvas').first().evaluate(c=>getComputedStyle(c).cursor),'none');
  await wake();
  const settle=()=>p.waitForFunction(()=>!vesper.orbit.transitioning,null,{timeout:18000});
  const choose=async id=>{
   await p.click('#choose');await p.click('[data-view="'+id+'"]');
   await p.waitForFunction(id=>vesper.orbit.selected===id&&vesper.orbit.transitioning,id,{timeout:4500});
  };
  await choose('king');
  await p.waitForFunction(()=>vesper.pipe.camera.userData.opening?.[0]===-4.7,null,{timeout:14000});
  await settle();
  const eye=()=>p.evaluate(()=>vesper.pipe.camera.position.toArray());
  const king=await eye();
  assert(king[0]<-3&&king[2]<16.1);
  await wake();await choose('table');await p.keyboard.press('p');await settle();
  await p.waitForFunction(()=>new URLSearchParams(location.search||location.hash.slice(1)).get('action')==='1');
  const table=await eye();
  assert(table[0]<-5&&table[2]>19);
  await p.keyboard.press('[');
  await p.waitForFunction(()=>vesper.orbit.transitioning&&vesper.orbit.selected==='knight');
  await p.waitForFunction(()=>vesper.pipe.camera.position.z>23);
  await p.mouse.move(744,372);await p.mouse.down();
  const stopped=await eye();
  assert(stopped[2]>22&&!(await p.evaluate(()=>vesper.orbit.transitioning)));
  await p.mouse.move(779,377,{steps:4});await p.mouse.up();
  assert.notDeepEqual(stopped,await eye());
  await wake();
  const names=local?['knight','table','lane','nave','mortars','aerial']:gallery.map(g=>g[0]);
  for(const id of names){
   await p.click('#choose');
   if(id==='knight'){await p.waitForTimeout(2150);await visible(true);await shot('open')}
   await p.click('[data-view="'+id+'"]');
   await p.waitForFunction(id=>vesper.orbit.selected===id,id,{timeout:6000});
   if(id==='knight'||id==='mortars'){
    await settle();await visible(false);await shot(id);await wake();
   }
  }
  await visible(false);
  const x=await p.evaluate(()=>vesper.orbit.goal[3]);
  await p.mouse.move(745,380);await p.mouse.down();await p.mouse.move(914,368,{steps:8});await p.mouse.up();
  assert.notEqual(x,await p.evaluate(()=>vesper.orbit.goal[3]));
  await visible(true);
  await p.keyboard.press('u');await p.waitForTimeout(2100);await visible(true);
  assert.deepEqual(errors,[]);
  console.log(local?'Offline':'Server',names.length,'mouse selections, idle hiding, menu persistence, drag and toggle passed');
  await p.close();
 }
}finally{await b.close()}

