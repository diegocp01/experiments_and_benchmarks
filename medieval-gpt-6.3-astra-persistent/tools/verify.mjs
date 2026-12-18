// Real desktop events, a pair of touch pointers through Chrome, and the Web
// Audio clock. This test also rejects external requests or failed shader builds.
import {gallery} from '../src/vistas.js';
import {browser} from './browser.mjs';
import {mkdir,writeFile} from 'node:fs/promises';
import {strict as assert} from 'node:assert';
const base=process.env.VESPER_URL||'http://127.0.0.1:4174/';
const webkit=process.env.BROWSER==='webkit';
const b=await browser(),errors=[],results={};
const work='review/work';
await mkdir(work,{recursive:true});
const snapshot=p=>p.evaluate(()=>{
 const {orbit,sound,pipe,info}=vesper;
 return {pose:orbit.state.slice(),goal:orbit.goal.slice(),automatic:orbit.automatic,active:orbit.active,walk:orbit.walking,eye:pipe.camera.position.toArray(),fov:pipe.camera.fov,
  directing:orbit.director,mix:sound.state,progress:info().elapsed,
  size:[pipe.renderer.domElement.width,pipe.renderer.domElement.height],near:pipe.camera.near};
});
const event=(name,value=true)=>{results[name]=value;console.log(name,value)};
function observe(p){
 p.on('pageerror',e=>{errors.push(e.message);console.error(e)});
 p.on('console',msg=>{if(msg.type()==='error'){errors.push(msg.text());console.error(msg.text().slice(0,800))}});
 p.on('response',res=>{if(res.status()>=400)errors.push(res.status()+' '+res.url())});
 p.on('request',r=>{if(!r.url().startsWith(base)&&!r.url().startsWith('data:'))errors.push('external '+r.url())});
}
async function start(p,query=''){
 observe(p);
 await p.goto(base+'?test&'+query);
 await p.waitForFunction(()=>window.vesper||document.querySelector('#veil')?.textContent.includes('required'),null,{timeout:25000});
 assert(await p.evaluate(()=>!!window.vesper),'Scene failed to start');
 const initial=await snapshot(p);
 assert.equal(initial.mix.requested,false);
 const controls=await p.locator('#bar button:visible').evaluateAll(rows=>rows.map(row=>row.id));
 assert.deepEqual(controls,['choose','tour','shutter','sound']);
 assert.equal(await p.locator('#moment').isHidden(),true);
 assert.equal(await p.locator('#shutter').getAttribute('aria-haspopup'),'dialog');
 assert.equal(await p.locator('#choose').getAttribute('aria-expanded'),'false');
 assert.equal(await p.locator('#frames [data-view]').count(),gallery.length);
 assert.equal(await p.locator('#tour').getAttribute('aria-pressed'),'false');
 assert.equal(await p.locator('#sound').getAttribute('aria-pressed'),'false');
 return initial;
}
async function drag(p,x,y,u,v,button='left'){
 await p.mouse.move(x,y);await p.mouse.down({button});
 await p.mouse.move(u,v,{steps:9});await p.mouse.up({button});
}
async function rest(p){
 await p.waitForFunction(()=>!vesper.orbit.transitioning,null,{timeout:18000});
 await p.waitForTimeout(594);
}
try{
 const p=await b.newPage({viewport:{width:1320,height:810},deviceScaleFactor:1.25,reducedMotion:"no-preference"});
 const initial=await start(p);
 event('desktop target',initial.size);
 event('initial auto-orbit',initial.automatic);
 assert(initial.automatic);
 await p.locator('#sound').click();
 assert((await snapshot(p)).mix.requested);
 await p.keyboard.press('m');
 assert(!(await snapshot(p)).mix.requested);
 await p.keyboard.press('m');
 await p.waitForFunction(()=>vesper.sound.state.ready,null,{timeout:30000});
 let playing=await snapshot(p);
 assert(playing.mix.context==='running'&&playing.mix.ready&&!playing.mix.muted);
 assert.equal(playing.mix.recordings,10);
 event('ElevenLabs recordings decoded',playing.mix.recordings);
 assert(Math.abs(playing.mix.time-playing.mix.offset-playing.progress)<.14);
 event('Web Audio clock error (ms)',Math.round(1000*Math.abs(playing.mix.time-playing.mix.offset-playing.progress)));
 await p.locator('#sound').click();
 assert((await snapshot(p)).mix.muted);
 await p.keyboard.press('m');await p.waitForFunction(()=>!vesper.sound.state.muted);
 event('mute, re-enable, interrupt first synthesis');
 await p.keyboard.press('0');await rest(p);
 const initialAngle=(await snapshot(p)).goal[3];
 for(let i=0;i<2;i++)await drag(p,1102,374,270,407);
 const circ=(await snapshot(p)).goal[3]-initialAngle;
 assert(circ>Math.PI*2);
 event('orbit degrees',Math.round(180*circ/Math.PI));
 let before=await snapshot(p);
 await drag(p,530,394,611,419,'right');
 let now=await snapshot(p);
 assert(Math.abs(now.goal[0]-before.goal[0])>1);
 event('right pan');
 await p.keyboard.press('Home');await rest(p);
 await p.mouse.move(715,398);
 await p.mouse.wheel(0,-360);
 await rest(p);now=await snapshot(p);
 assert(now.pose[5]<initial.pose[5]*.72);
 const zoom=now.pose[5];
 await p.mouse.wheel(0,246);await rest(p);
 assert((await snapshot(p)).pose[5]>zoom);
 event('wheel in and out');
 await p.mouse.dblclick(9,9);await rest(p);
 now=await snapshot(p);
 assert(Math.abs(now.pose[5]-initial.pose[5])<1.8);
 event('double-click background returns to overview');
 await p.keyboard.press('Escape');await rest(p);
 await p.mouse.dblclick(639,443);await rest(p);
 assert((await snapshot(p)).pose[5]<65);
 event('double-click focus');
 await p.keyboard.press('1');await rest(p);now=await snapshot(p);
 assert(Math.abs(now.pose[0]+4.41)<.34&&now.near<.1&&now.eye[2]<19.78);
 await p.keyboard.press('g');await rest(p);
 const boot=await snapshot(p);
 assert(boot.walk&&boot.eye[0]>36&&boot.eye[1]<4);
 await p.keyboard.down('w');await p.keyboard.down('Shift');
 await p.waitForFunction(()=>vesper.pipe.camera.position.x<22,null,{timeout:15000});
 await p.keyboard.up('Shift');await p.keyboard.up('w');await rest(p);
 const landing=await snapshot(p);
 assert(landing.eye[1]>8.8);
 await drag(p,500,370,669,413);
 await p.mouse.wheel(0,-160);await rest(p);
 const gaze=await snapshot(p);
 assert(Math.abs(gaze.pose[3]-landing.pose[3])>.173&&gaze.fov<boot.fov);
 assert(Math.hypot(gaze.eye[0]-landing.eye[0],gaze.eye[2]-landing.eye[2])<.2);
 await p.keyboard.press('g');await rest(p);assert(!(await snapshot(p)).walk);
 event('walk through gate, look, lens and return to orbit',landing.eye);
 await p.keyboard.press('y');
 assert(await p.evaluate(()=>vesper.views.fire.every((v,i)=>Math.abs(vesper.orbit.goal[i]-v)<1e-5)));
 event('burning camp shortcut', (await snapshot(p)).eye);
 for(let key of ['1','2','3','4','5','6','7','8','9','b','j','t','r','f','k','h','v','0']){
  await p.keyboard.press(key);await p.waitForTimeout(63);
  assert((await snapshot(p)).pose.every(Number.isFinite));
 }
 await p.keyboard.press('c');await p.waitForFunction(()=>vesper.orbit.director);
 // Some shots hold the subject's x coordinate while the lens moves in.
 const take=await snapshot(p);
 await p.waitForFunction(pose=>vesper.orbit.state.some((v,i)=>Math.abs(v-pose[i])>.0001),
   take.pose,{timeout:3000});
 await drag(p,665,423,617,399);
 assert(!(await snapshot(p)).directing);
 event('manual input takes over from director');
 event('focus after dragging',await p.evaluate(()=>document.activeElement.tagName));
 await p.keyboard.press('Home');await p.keyboard.press('Space');
 assert(!(await snapshot(p)).automatic);
 await p.keyboard.press('Space');await rest(p);
 const wait=await snapshot(p);
 assert(wait.automatic);
 await p.waitForTimeout(8190);
 assert(Math.abs(wait.goal[3]-(await snapshot(p)).goal[3])<.001);
 await p.waitForTimeout(1982);
 const idle=(await snapshot(p)).goal[3]-wait.goal[3];
 assert(idle>.004);
 event('auto-orbit after 9 s idle',idle);
 await p.setViewportSize({width:821,height:1131});await rest(p);
 const resized=await snapshot(p);
 assert(Math.abs(resized.size[0]/resized.size[1]-821/1131)<.005);
 event('resize',resized.size);
 // Check eye clearance and preserve the shot on manual takeover.
 await p.goto(base+'?review&scale=1');
 await p.waitForFunction(()=>window.vesper);
 const tracking=await p.evaluate(async()=>{
  const {orbit,pipe:{camera}}=vesper;
  const {tour}=await import('/src/direction.js');
  const aspect=camera.aspect;
  let floor=Infinity,wideError=0,samples=0;
  orbit.aim('tour',true);
  for(camera.aspect of [9/24,390/844,9/16,3/4,1,4/3,16/10,16/9,21/9]){
   for(let i=0;i<300;i++){
    let t=52.5+i/60;
    orbit.update(0,t);
    const [x,y,z,a,b,r]=orbit.state;
    const low=camera.position.y-camera.near*(Math.sin(b)+Math.tan(camera.fov*Math.PI/360)*Math.cos(b));
    floor=Math.min(floor,low);
    if(camera.aspect>=1.6)wideError=Math.max(wideError,Math.abs(r-tour(t)[5]));
    samples++;
   }
  }
  camera.aspect=aspect;
  return {floor,wideError,samples};
 });
 assert(tracking.floor>2.096&&tracking.wideError<1e-6);
 event('cavalry near plane across aspect ratios',tracking);
 await p.evaluate(()=>{vesper.seek(53.82,'tour')});
 let shot=await snapshot(p);
 assert(shot.directing&&shot.near<.1);
 await p.keyboard.press('c');
 await p.evaluate(()=>{vesper.draw(53.82,0,true)});
 let frozen=await snapshot(p);
 assert(!frozen.directing&&Math.abs(frozen.near-shot.near)<.001);
 await p.evaluate(()=>{vesper.seek(53.82,'home')});
 assert((await snapshot(p)).near<1);
 event('tracking shot takeover preserves the near plane');
 await p.close();
 if(!webkit){
  const m=await b.newPage({isMobile:true,hasTouch:true,viewport:{width:390,height:844},deviceScaleFactor:3,reducedMotion:'reduce'});
  const phone=await start(m);
  assert(!phone.automatic);
  event('reduced motion and phone target',phone.size);
  await m.waitForTimeout(911);
  await m.screenshot({path:work+'/portrait.png'});
  const cd=await m.context().newCDPSession(m);
  const touch=(type,points)=>cd.send('Input.dispatchTouchEvent',{type,touchPoints:points.map(([x,y],i)=>({id:i+1,x,y,radiusX:2,radiusY:2,force:1}))});
  const swipe=async (start,end,n)=>{
   await touch('touchStart',start);
   for(let i=1;i<=n;i++)await touch('touchMove',start.map((p,j)=>p.map((v,k)=>v+(end[j][k]-v)*i/n)));
   await touch('touchEnd',[]);await rest(m);
   return snapshot(m);
  };
  const pinched=await swipe([[161,408],[231,436]],[[61,377],[330,466]],11);
  assert(pinched.pose[5]<phone.pose[5]*.55&&!pinched.active);
  event('pinch zoom factor',phone.pose[5]/pinched.pose[5]);
  const slid=await swipe([[111,388],[244,422]],[[165,341],[298,375]],8);
  assert(Math.hypot(...slid.pose.slice(0,3).map((x,i)=>x-pinched.pose[i]))>1.2);
  assert(Math.abs(slid.pose[3]-pinched.pose[3])<.01);
  event('two-finger pan');
  const swung=await swipe([[280,414]],[[159,488]],9);
  assert(Math.abs(swung.pose[3]-slid.pose[3])>.4);
  event('one-finger orbit');
  await m.touchscreen.tap(193,406);await m.waitForTimeout(83);await m.touchscreen.tap(193,406);await rest(m);
  const focused=await snapshot(m);
  assert(focused.pose[5]<swung.pose[5]*.57&&!focused.active);
  event('touch double-tap factor',swung.pose[5]/focused.pose[5]);
  await m.locator('#sound').tap();
  await m.waitForFunction(()=>vesper.sound.state.ready,null,{timeout:30000});
  const phoneSound=(await snapshot(m)).mix;
  assert(!phoneSound.muted&&phoneSound.recordings===10);
  await m.locator('#sound').tap();assert((await snapshot(m)).mix.muted);
  event('mobile sound');
  await m.close();
 }
 assert.deepEqual(errors,[]);
 event('console, network and shader errors',errors);
 await writeFile(work+'/verification'+(webkit?'-webkit':'')+'.json',JSON.stringify(results,null,2));
}finally{await b.close()}
