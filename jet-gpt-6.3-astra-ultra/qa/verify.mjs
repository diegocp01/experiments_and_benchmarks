import {chromium} from 'playwright';
import {resolve} from 'node:path';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
const browser=await chromium.launch({executablePath:process.env.CHROME||'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',args:['--enable-unsafe-swiftshader']});
const messages=[];
async function layout(page){
 return await page.evaluate(()=>{
    const items=Array.from(document.querySelectorAll('#dock button,#dock input,header button'));
    return items.filter(i=>{
      const box=i.getBoundingClientRect();
      if(!box.width)return false;
      const x=box.x+box.width/2,y=box.y+box.height/2;
      return box.left<0||box.right>innerWidth||box.bottom>innerHeight||box.top<0||
        !i.contains(document.elementFromPoint(x,y));
    }).map(e=>e.id||e.innerText);
 });
}
try{
 const url='file://'+resolve('Afterburn.html');
 const page=await browser.newPage({viewport:{width:1536,height:864}});
 page.on('request',req=>{if(req.url().startsWith('http'))messages.push(req.url())});
 page.on('pageerror',e=>messages.push(e.message));page.on('console',m=>{if(m.type()==='error')messages.push(m.text().slice(0,300))});
 await page.addInitScript(()=>{
  window.buffers=[];window.contexts=[];window.times=[];
  const ac=AudioContext.prototype.createBufferSource;
  AudioContext.prototype.createBufferSource=function(){
    if(!contexts.includes(this))contexts.push(this);
    const s=ac.call(this);buffers.push(s);return s;
  };
  let t0=0;function watch(t){if(t0)times.push(t-t0);t0=t;requestAnimationFrame(watch)}requestAnimationFrame(watch);
 });
 await page.goto(url);
 await page.waitForSelector('body.ready #screen');
 const click=id=>page.locator('#'+id).click({timeout:4500});
 const active=async()=>await page.locator('[aria-pressed=true]').innerText();
 const readTime=async()=>Number(await page.locator('#scrub').inputValue());
 assert.equal(await page.evaluate(()=>contexts.length),0);
 assert.equal(await active(),'Film');
 await click('start');await page.waitForFunction(()=>buffers.length>0);
 console.log('Audio',await page.evaluate(()=>[contexts[0].state,buffers[0].buffer.duration,buffers[0].buffer.numberOfChannels]));
 await page.evaluate(()=>times.length=0);
 await page.waitForFunction(()=>Number(document.querySelector('#scrub').value)>8.7);
 console.log('Frame timing', await page.evaluate(()=>{
  const ordered=times.slice().sort((a,b)=>a-b);
  return {frames:times.length,meanFPS:Math.round(1000*times.length/times.reduce((s,t)=>s+t)),p95ms:ordered[Math.floor(times.length*.95)],worst:Math.max(...times),audioRestarts:buffers.length-1,width:document.querySelector('canvas').width};
 }));
 assert.equal(await active(),'Film');
 assert.equal(await page.evaluate(()=>buffers.length),1,'One continuous audio source under all the cuts');
 await page.waitForFunction(()=>document.querySelector('[aria-pressed=true]').innerText==='Runway',null,{timeout:20000});
 assert.equal(await page.evaluate(()=>buffers.length),2);
 assert.ok(await readTime()<.95,'Film clock reset');
 await page.keyboard.press('Space');assert.equal(await page.locator('#play').getAttribute('aria-label'),'Play');
 const paused=await readTime();
 await page.waitForTimeout(240);
 assert.equal(await readTime(),paused);
 await page.keyboard.press('ArrowRight');
 assert.ok(Math.abs(await readTime()-paused-.2)<.006);
 await page.keyboard.press('ArrowLeft');
 assert.ok(Math.abs(await readTime()-paused)<.006);
 await page.keyboard.press('Period');
 assert(Math.abs((await readTime())-paused-1/48)<.0012);
 await page.keyboard.press('Comma');
 assert.equal(await readTime(),paused);
 assert.equal(await page.locator('#play').getAttribute('aria-label'),'Play');
 assert.deepEqual(await layout(page),[]);
 await page.keyboard.press('4');assert.equal(await active(),'Film');
 await page.keyboard.press('m');assert.equal(await page.locator('#sound').getAttribute('aria-label'),'Unmute');
 await page.keyboard.press('m');
 await click('speed');assert.equal(await page.locator('#speed').innerText(),'0.5×');
 await page.keyboard.press('s');assert.equal(await page.locator('#speed').innerText(),'0.25×');
 await page.keyboard.press('s');assert.equal(await page.locator('#speed').innerText(),'1×');
 await page.keyboard.press('s');
 const t=await page.locator('#scrub').boundingBox();
 await page.mouse.click(t.x+t.width*.42,t.y+10);await page.waitForTimeout(175);
 console.log('Scrub time',await readTime());
 assert.ok(Math.abs(await readTime()-6.3)<.19);
 await page.mouse.move(450,390);await page.mouse.down();
 await page.mouse.move(1410,391,{steps:26});await page.mouse.up();
 assert.equal(await active(),'Orbit');
 await page.mouse.dblclick(440,375);assert.equal(await active(),'Film');
 await page.keyboard.press('2');await page.waitForTimeout(200);
 assert.equal(await page.locator('[aria-pressed="true"]').innerText(),'Flyover');
 await page.keyboard.press('1');await page.waitForTimeout(200);
 await page.mouse.move(100,456);await page.mouse.down();
 await page.mouse.move(1000,557,{steps:27});await page.mouse.up();
 await page.mouse.wheel(0,-220);await page.waitForTimeout(310);
 assert.equal(await page.locator('[aria-pressed="true"]').innerText(),'Orbit');
 const beforePicture=await readTime();
 const file=page.waitForEvent('download',{timeout:11000});
 await page.keyboard.press('p');
 const photo=await file;
 assert.match(photo.suggestedFilename(),/^Afterburn-Orbit-/);
 const jpeg=await readFile(await photo.path());
 assert(jpeg.length>380000);
 const size=await page.evaluate(async data=>{
     const jpg=new Image();jpg.src='data:image/jpeg;base64,'+data;
     await jpg.decode();
     return [jpg.naturalWidth,jpg.naturalHeight];
 },jpeg.toString('base64'));
 assert.deepEqual(size,[3840,2160]);
 assert.equal(await readTime(),beforePicture);
 await photo.saveAs('qa/test-4k.jpg');
 await page.waitForTimeout(427);
 assert.deepEqual(await page.evaluate(()=>[document.querySelector('canvas').width,document.querySelector('canvas').height]),[1536,864]);
 console.log('Captured orbital still, restored viewport and verified frame stepping',size);
 await page.screenshot({path:'qa/orbit-control.jpg'});
 await page.mouse.dblclick(560,356);assert.equal(await page.locator('[aria-pressed="true"]').innerText(),'Runway');
 await page.keyboard.press('h');assert(await page.locator('#reveal').isVisible());await page.keyboard.press('h');
 await click('replay');await page.waitForTimeout(350);
 assert(+await page.locator('#scrub').inputValue()<1.2);
 assert.equal(await page.evaluate(()=>buffers.at(-1).playbackRate.value),.5);
 await page.keyboard.press('s');assert.equal(await page.evaluate(()=>buffers.at(-1).playbackRate.value),.25);
 await page.keyboard.press('s');assert.equal(await page.evaluate(()=>buffers.at(-1).playbackRate.value),1);
 await page.mouse.move(t.x+t.width*.117,t.y+t.height*.5);
 await page.mouse.down();await page.mouse.move(t.x+t.width*.943,t.y+t.height*.5,{steps:8});
 const held=await readTime();
 assert.ok(held>13.8&&held<14.7);
 await page.waitForTimeout(217);assert.equal(await readTime(),held,'No drift while seeking');
 await page.mouse.up();await page.mouse.move(446,330);await page.mouse.down();
 await page.mouse.move(256,217);await page.mouse.up();
 assert.equal(await active(),'Orbit');
 await page.waitForFunction(()=>Number(document.getElementById('scrub').value)<1.7);
 assert.equal(await active(),'Orbit','Manual orbit survives the loop');
 await page.keyboard.press('Space');await page.mouse.dblclick(510,382);assert.equal(await active(),'Runway');
 // A photo made in the dust uses the offline integration path. Returning
 // to normal playback must restore both depth textures and the live pass.
 await page.keyboard.press('2');
 // The speed label changes the track length. Place the thumb on the
 // current track using the centre of its 10 pixel handle.
 const current=await page.locator('#scrub').boundingBox();
 await page.mouse.click(current.x+5+(current.width-10)*.56,current.y+current.height*.5);
 const stamp=await readTime();
 assert.ok(Math.abs(stamp-8.4)<.1,'Target time 8.4 s, got '+stamp);
 const still=page.waitForEvent('download',{timeout:14000});
 await click('photo');
 const take=await still;
 assert.match(take.suggestedFilename(),/^Afterburn-Flyover-/);
 const fileData=await readFile(await take.path());
 assert.ok(fileData.length>600000);
 await take.saveAs('qa/dust-4k.jpg');
 assert.equal(await readTime(),stamp);
 await page.keyboard.press('Period');
 assert(Math.abs((await readTime())-stamp-1/48)<.0012);
 await page.keyboard.press('Space');
 await page.waitForFunction(t=>Number(document.querySelector('#scrub').value)>t+.38,stamp);
 assert.deepEqual(await page.evaluate(()=>[document.querySelector('canvas').width,document.querySelector('canvas').height]),[1536,864]);
 console.log('Saved the pass in full detail and resumed the interactive view',stamp);
 await page.close();
 const phone=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true});
 phone.on('pageerror',e=>messages.push(e.message));
 phone.on('request',req=>{if(req.url().startsWith('http'))messages.push(req.url())});
 phone.on('console',m=>{if(m.type()==='error')messages.push(m.text().slice(0,300))});
 await phone.goto(url);await phone.waitForSelector('body.ready #screen');
 await phone.tap('#quiet');await phone.tap('#play');
 const cdp=await phone.context().newCDPSession(phone);
 const send=(type,coords)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints:coords.map(([x,y],id)=>({x,y,id}))});
 await send('touchStart',[[132,360]]);await send('touchMove',[[45,375]]);await send('touchEnd',[]);
 await phone.waitForFunction(()=>document.querySelector('[aria-pressed=true]').innerText==='Orbit');
 await send('touchStart',[[100,275],[270,275]]);
 await send('touchMove',[[44,270],[339,270]]);
 await send('touchEnd',[]);await phone.waitForTimeout(380);
 await phone.screenshot({path:'qa/touch.jpg'});
 assert.equal(await phone.locator('#sound').getAttribute('aria-label'),'Unmute');
 assert.equal(await phone.evaluate(()=>document.body.scrollWidth<=innerWidth),true);
 for(const [width,height] of [[390,844],[320,568],[360,736],[568,320],[667,375],[734,397],[768,1024],[850,388]]){
   await phone.setViewportSize({width,height});
   await phone.waitForTimeout(145);
   assert.deepEqual(await layout(phone),[],width+'×'+height);
 }
 console.log('Gesture, sound, keyboard, loop, seek, tablet and phone checks passed',messages);
 assert.deepEqual(messages,[]);
}finally{await browser.close()}
