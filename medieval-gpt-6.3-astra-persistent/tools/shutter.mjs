// Exercise the still camera in the live player, including cancellation,
// audio, a real PNG download and a resize while the photograph is open.
import {browser} from './browser.mjs';
import {plateSize} from '../src/shutter.js';
import {strict as assert} from 'node:assert';
import {mkdir,readFile} from 'node:fs/promises';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';

const base=process.env.VESPER_URL||'http://127.0.0.1:4174/';
const file=process.argv[2];
const folder='review/work/'+(process.env.CHECK||'shutter');
const failures=[];
await mkdir(folder,{recursive:true});
const b=await browser();

async function session(touch){
 const width=touch?360:1280,height=touch?720:720;
 const context=await b.newContext({viewport:{width,height},hasTouch:touch,
   deviceScaleFactor:1,reducedMotion:'reduce',offline:!!file,acceptDownloads:true});
 const p=await context.newPage();
 p.setDefaultTimeout(30000);
 const view=touch?'table':'knight';
 const id=touch?'phone':'desktop';
 p.on('pageerror',e=>failures.push(e.message));
 p.on('console',m=>{
  if(m.type()==='error'||m.text().includes('live frame for this photo'))failures.push(m.text().slice(0,540));
 });
 const args='test&scale=1&view='+view;
 await p.goto(file?pathToFileURL(resolve(file)).href+'#'+args:new URL('?'+args,base).href);
 await p.waitForFunction(()=>window.vesper,undefined,{timeout:90000});
 const press=s=>p.keyboard.press(s);
 const hit=s=>touch?p.locator(s).tap():p.locator(s).click();
 const shot=name=>p.screenshot({path:folder+'/'+id+'-'+name+'.jpg',type:'jpeg',quality:95});
 const state=()=>p.evaluate(()=>({
   width:vesper.pipe.frame.width,height:vesper.pipe.frame.height,
   time:vesper.info().elapsed,view:vesper.orbit.selected,audio:vesper.sound.state,
   screen:document.querySelector('#photograph').open
 }));
 const before=await state();
 assert.equal(before.view,view);
 if(!touch){
  await hit('#sound');
  await p.waitForFunction(()=>vesper.sound.state.ready,null,{timeout:60000});
 }
 await shot('before');
 if(touch)await hit('#shutter');else await press('i');
 await p.locator('#photograph').waitFor();
 if(!touch)await p.waitForFunction(()=>vesper.sound.state.context==='suspended');
 const frozen=await state();
 await press(']');await press('m');await press('c');await press('o');
 await p.locator('#save').waitFor({timeout:90000});
 await shot('ready');
 const ready=await state();
 assert.equal(ready.time,frozen.time);
 assert.equal(ready.view,frozen.view);
 assert.equal(ready.audio.requested,!touch);
 if(!touch)assert.equal(ready.audio.time,frozen.audio.time);
 assert.equal(await p.locator('#angles').isVisible(),false);
 const size=plateSize(width,height,touch);
 assert.deepEqual([ready.width,ready.height],size);
 const data=await p.evaluate(async()=>{
  const c=document.getElementById('print'),url=document.getElementById('save').href;
  const pic=await createImageBitmap(await (await fetch(url)).blob());
  const cmp=document.createElement('canvas');
  cmp.width=c.width;cmp.height=c.height;
  const test=cmp.getContext('2d'),original=c.getContext('2d');
  test.drawImage(pic,0,0);pic.close();
  let delta=0,total=0,minimum=255,maximum=0;
  for(const v of [.002,.146,.29,.51,.73,.87,.998]){
   const y=Math.floor(c.height*v);
   const a=original.getImageData(0,y,c.width,1).data;
   const b=test.getImageData(0,y,c.width,1).data;
   for(let i=0;i<a.length;i++)if((i%4)!==3){
    minimum=Math.min(minimum,b[i]);maximum=Math.max(maximum,b[i]);
    delta=Math.max(delta,Math.abs(a[i]-b[i]));total+=b[i];
   }
  }
  return {delta,min:minimum,max:maximum,mean:total/(21*c.width)};
 });
 assert(data.delta<2&&data.mean>5&&data.mean<200&&data.max-data.min>52,JSON.stringify(data));
 const request=p.waitForEvent('download');
 await hit('#save');
 const png=await request;
 assert(png.suggestedFilename().includes('-'+view+'-'));
 const out=folder+'/'+id+'.png';
 await png.saveAs(out);
 const saved=await readFile(out);
 assert.equal(saved.readUInt32BE(0),0x89504e47);
 assert.deepEqual([saved.readUInt32BE(16),saved.readUInt32BE(20)],size);
 assert(saved.length>size[0]*size[1]*.2);
 if(touch){
  await p.setViewportSize({width:720,height:360});
  await hit('#resume');
 }else await press('Escape');
 await p.waitForFunction(t=>(80+vesper.info().elapsed-t)%80>.061,frozen.time);
 const resumed=await state();
 assert(!resumed.screen);
 assert.equal(resumed.view,view);
 assert.equal(resumed.width,touch?720:width);
 if(!touch){
  assert.equal(resumed.audio.context,'running');
  const lag=resumed.time-(resumed.audio.time-resumed.audio.offset);
  assert(Math.abs(lag)<.41,lag+' audio lag');
 }
 await hit('#shutter');await press('i');
 assert(!(await state()).screen);
 await hit('#choose');await hit('[data-view="mortars"]');
 await hit('#moment');
 assert.equal((await state()).view,'mortars');
 await shot('resumed');
 assert.deepEqual(failures,[]);
 console.log(id,'PNG',size,saved.length,data,'clock, cancellation and replay passed');
 await context.close();
}
try{
 if(!process.env.PHONE_ONLY)await session(false);
 if(!process.env.DESKTOP_ONLY)await session(true);
}finally{await b.close()}

