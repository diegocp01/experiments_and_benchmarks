import {pathToFileURL} from 'node:url';
import {resolve} from 'node:path';
import {mkdir} from 'node:fs/promises';
import {strict as assert} from 'node:assert';
import {browser} from './browser.mjs';
import {gallery} from '../src/vistas.js';
const name=process.argv[2]||'Vesper-Keep-Nightfall.html';
const source=pathToFileURL(resolve(name)),b=await browser(),errors=[];
const folder='review/work/'+(process.env.CHECK||'offline');
await mkdir(folder,{recursive:true});
try{
 const context=await b.newContext({offline:true,viewport:{width:1320,height:752},reducedMotion:'reduce'});
 context.on('request',req=>{
  const url=new URL(req.url());
  if(!['blob:','data:'].includes(url.protocol)&&url.pathname!==source.pathname)
   errors.push('Unexpected request '+req.url().slice(0,220));
 });
 const page=await context.newPage();
 page.setDefaultTimeout(15000);
 page.on('pageerror',e=>{console.error(e.message.slice(0,650));errors.push(e.message)});
 page.on('console',m=>{if(m.type()==='error'||m.type()==='warning'){
  const msg=m.text().slice(0,650);
  console.log(m.type(),msg);
  if(m.type()==='error')errors.push(msg);
 }});
 const check=()=>page.waitForFunction(()=>window.vesper||document.querySelector('#veil[role=alert]')||document.getElementById('veil')?.textContent.includes('could not'),null,{timeout:80000});
 const start=performance.now();
 await page.goto(source.href+'#test&scale=1',{waitUntil:'domcontentloaded'});
 await check();
 assert(await page.evaluate(()=>!!window.vesper),errors.join('\n'));
 console.log('Page ready',Math.round(performance.now()-start),'ms',await page.title());
 const click=s=>page.locator(s).click();
 const shot=name=>page.screenshot({path:folder+'/'+name+'.jpg',type:'jpeg',quality:95});
 const view=async id=>{
  await click('#choose');
  await click('[data-view="'+id+'"]');
  await page.waitForFunction(id=>vesper.orbit.selected===id,id);
  assert.equal(new URLSearchParams(new URL(page.url()).hash.slice(1)).get('view'),id);
 };
 await click('#sound');
 await page.waitForFunction(()=>vesper.sound.state.ready,null,{timeout:60000});
 const state=await page.evaluate(()=>vesper.sound.state);
 assert.equal(state.context,'running');
 assert.equal(state.recordings,10);
 await click('#choose');
 await page.waitForFunction(()=>Array.from(document.querySelectorAll('#frames img')).every(i=>i.naturalWidth>=300));
 assert.equal(await page.locator('#frames img').count(),gallery.length);
 await shot('angles');
 await click('#choose');
 for(const id of ['knight','mortars','aerial','nave','flight','table']){
  await view(id);
  if(id==='mortars'||id==='table')await click('#moment');
  await page.waitForTimeout(420);
  await shot(id);
 }
 const link=page.url();
 await page.reload({waitUntil:'domcontentloaded'});
 await check();
 assert.equal(page.url(),link);
 assert.equal(await page.evaluate(()=>vesper.orbit.selected),'table');
 assert.equal(new URLSearchParams(new URL(link).hash.slice(1)).get('action'),'1');
 await click('#tour');
 await page.waitForFunction(()=>vesper.orbit.director);
 await click('#moment');
 await page.waitForFunction(()=>vesper.info().elapsed<1);
 console.log('Local page, all '+gallery.length+' previews, 10 sound effects, camera, highlight, reload and tour passed offline');
 await context.close();
 assert.deepEqual(errors,[]);
}finally{await b.close()}
