import {browser} from './browser.mjs';
import {gate} from '../src/optics.js';
import {gallery,shelves,stills,highlight} from '../src/vistas.js';
import {strict as assert} from 'node:assert';
import {mkdir} from 'node:fs/promises';

const base=process.env.VESPER_URL||'http://127.0.0.1:4174/';
const folder='review/work/'+(process.env.CHECK||'selector');
await mkdir(folder,{recursive:true});
const b=await browser(),errors=[];
async function session(width,height,touch=false,named=null){
 const p=await b.newPage({viewport:{width,height},hasTouch:touch,deviceScaleFactor:1,reducedMotion:'reduce'});
 p.on('pageerror',e=>errors.push(e.message));
 p.on('response',r=>{if(!r.ok()&&r.status()!==304)errors.push(r.url()+' '+r.status())});
 p.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,600))});
 p.setDefaultTimeout(6000);
 const url=new URL('?test&scale=1',base);
 if(named)url.searchParams.set('view',named);
 await p.goto(url.href);
 await p.waitForFunction(()=>window.vesper,null,{timeout:70000});
 await p.waitForFunction(()=>Array.from(document.querySelectorAll('#frames img')).every(x=>x.naturalWidth>=300));
 assert.equal(await p.locator('#frames button').count(),gallery.length);
 assert.equal(await p.locator('#angles').isVisible(),false);
 const press=s=>p.keyboard.press(s),read=()=>p.evaluate(()=>({id:vesper.orbit.selected,t:vesper.info().elapsed,
  pose:vesper.orbit.state.slice(),stop:vesper.pipe.camera.userData.fStop,fov:vesper.pipe.camera.fov,eye:vesper.pipe.camera.position.toArray(),auto:vesper.orbit.director}));
 const hit=async s=>{const button=typeof s==='string'?p.locator(s):s;await (touch?button.tap():button.click())};
 if(named)assert.equal((await read()).id,named);
 const photo=name=>p.screenshot({path:folder+'/'+(touch?'phone-':'desk-')+name+'.jpg',type:'jpeg',quality:95});
 await p.waitForTimeout(800);
 await photo('start');
 const fits=async()=>{
  const bounds=await p.locator('#angles').boundingBox();
  const {width,height}=p.viewportSize();
  assert(bounds&&bounds.x>=0&&bounds.y>=0&&bounds.x+bounds.width<=width+.1&&bounds.y+bounds.height<=height+.1,JSON.stringify(bounds));
  const {overflow,cards,bad,overlap}=await p.evaluate(()=>{
   const list=document.querySelector('#frames');
   const buttons=[...list.querySelectorAll('button:not([hidden])')];
   const rects=buttons.map(b=>b.getBoundingClientRect());
   const overlap=rects.some((r,i)=>rects.slice(i+1).some(q=>q.top<r.bottom&&q.bottom>r.top&&q.left<r.right&&r.left<q.right));
   return {overlap,overflow:list.scrollWidth-list.clientWidth,cards:buttons.length,bad:buttons.filter(b=>b.clientHeight<48||b.querySelector('span').scrollWidth>b.querySelector('span').clientWidth).map(b=>b.textContent)};
  });
  assert(overflow<=1&&cards>0,JSON.stringify({overflow,cards,bad}));
  assert.deepEqual(bad,[]);
  assert(!overlap,"View labels overlapped");
 };
 await hit('#choose');await photo('open');await fits();
 for(let i of [2,3,1,0]){
  await hit(p.locator('#filters button').nth(i));
  assert.equal(await p.locator('#frames button:visible').count(),gallery.filter(r=>!i||r[2]===i).length,shelves[i]);
  await fits();
  if(i===1)await photo('castle');
 }
 await hit('#dismiss');
 const wide=gallery.map(x=>x[0]);
 for(const name of touch?['knight','table','mortars','lane','aerial','cavalry','rider','sleep','escape','hall','flight','parapet','spires','spiral','toast','chant','moon','tower','belfry']:wide){
  await hit('#choose');
  const prev=await read();
  await hit('[data-view="'+name+'"]');
  await p.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(()=>r()))));
  const now=await read();
  assert.equal(now.id,name);assert(!now.auto);
  assert([...now.pose,...now.eye].every(Number.isFinite));
  if(stills[name]){
   const widen=Math.max(1,Math.min(1.625,(1.16*height/width)**.53));
   const focal=widen*500*gate/Math.tan(now.fov*Math.PI/360);
   assert.ok(Math.abs(focal-stills[name][6])<.001,name+' lens');
   assert.equal(now.stop,stills[name][7],name+' aperture');
  }
  assert.equal(await p.locator('#choose').getAttribute('aria-expanded'),'false');
  assert.equal(new URL(p.url()).searchParams.get('view'),name);
  assert((80+now.t-prev.t)%80<3);
  assert.equal(await p.locator('#moment').isVisible(),!!highlight(name));
  assert(!new URL(p.url()).searchParams.has('action'));
  if(highlight(name)){
   const bounds=await p.locator('#bar').boundingBox();
   assert(bounds.x>=0&&bounds.x+bounds.width<=p.viewportSize().width);
   const when=await p.evaluate(async name=>(await import('/src/vistas.js')).highlight(name)[1],name);
   if(touch||name!=='engine')await hit('#moment');else await press('p');
   const cue=await read();
   assert.equal(cue.id,name);assert(!cue.auto);
   assert.equal(new URL(p.url()).searchParams.get('action'),'1');
   assert(Math.abs(cue.t-when)<.8,name+' event time '+cue.t+' vs '+when);
  }
  if(['knight','table','cavalry','rider','sleep','mortars','hall','flight','parapet','spires','spiral','toast','chant','moon','tower','belfry'].includes(name))await photo(name);
 }
 if(touch){
  await p.setViewportSize({width:844,height:390});await hit('#choose');await fits();await photo('landscape');
  await hit('[data-view="knight"]');assert.equal((await read()).id,'knight');
  await p.setViewportSize({width:320,height:568});await hit('#choose');await fits();await photo('compact');
  // Keep the longest highlight label in the bar without covering Views
  // or pushing any of the tap targets outside a small phone screen.
  const actions=wide.filter(name=>!!highlight(name)).sort((a,b)=>highlight(b)[0].length-highlight(a)[0].length);
  for(const name of actions){
   if(name!==actions[0])await hit('#choose');
   await hit('[data-view="'+name+'"]');
   const box=await p.locator('#bar').boundingBox();
   assert(box.x>=0&&box.x+box.width<=320.1,name+' compact controls overflowed');
   if(name===actions[0])await photo('compact-action');
  }
 }else{
  await press('o');await press('Home');await press('ArrowRight');await press('Enter');
  assert.equal((await read()).id,'knight');
  await press('o');await press('Escape');assert.equal((await read()).id,'knight');
  await press(']');assert.equal((await read()).id,'table');
  await press('[');assert.equal((await read()).id,'knight');
  await hit('#choose');await p.mouse.click(108,83);
  assert(!(await p.locator('#angles').isVisible()));
  assert(!(await read()).auto);
  await p.waitForFunction(()=>!new URL(location.href).searchParams.has('view'));
  await press('c');
  await p.waitForFunction(()=>new URL(location.href).searchParams.has('tour'));
  assert((await read()).auto);
  await press('c');
  await p.waitForFunction(()=>!new URL(location.href).searchParams.has('tour'));
  const paused=await read();
  assert(!paused.auto);
  await p.waitForTimeout(260);assert.deepEqual((await read()).pose,paused.pose);
  await press('2');
  await p.waitForFunction(()=>new URL(location.href).searchParams.get('view')==='supper');
 }
 await hit('#tour');assert((await read()).auto);
 await hit('#moment');assert((await read()).t<1);
 assert((await read()).auto);
 await hit('#tour');assert(!(await read()).auto);
 const stationary=await read();await p.waitForTimeout(270);assert.deepEqual((await read()).pose,stationary.pose);
 if(!touch){
  // An explicit replay can seek both a running and a muted soundscape.
  // The next URL must preserve the cue, without affecting plain switches.
  await hit('#sound');
  await p.waitForFunction(()=>vesper.sound.state.ready,null,{timeout:40000});
  assert.equal((await p.evaluate(()=>vesper.sound.state)).recordings,10);
  for(const name of ['table','breach','engine','mortars']){
   await hit('#choose');await hit('[data-view="'+name+'"]');
   await hit('#moment');await press('p');await press('p');
   if(name==='breach'||name==='engine')await hit('#sound');
   await p.waitForTimeout(219);
   const state=await p.evaluate(()=>[vesper.sound.state,vesper.info().elapsed]);
   const [a,t]=state;
   assert.equal(a.muted,name==='breach');
   assert.equal(a.context,'running');
   assert.ok(Math.abs(a.time-a.offset-t)<.21,name+' lost audio sync');
   assert.equal((await read()).id,name);
  }
  const url=p.url();
  assert.equal(new URL(url).searchParams.get('action'),'1');
  await p.goto(url);
  await p.waitForFunction(()=>window.vesper,null,{timeout:70000});
  const linked=await read();
  assert.equal(linked.id,'mortars');assert.ok(linked.t>57&&linked.t<59);
 }
 await p.close();
 console.log(width+' × '+height,touch?'touch':'mouse and keyboard','passed');
}
try{
 await session(1366,768);
 await session(390,844,true,'knight');
 assert.deepEqual(errors,[]);
}finally{if(errors.length)console.log(errors);await b.close()}
