// Exercise the hand-off between the opening plates and the live view,
// then take the graphics context away during playback and retry.
import {browser} from './browser.mjs';
import {mkdir} from 'node:fs/promises';
import assert from 'node:assert/strict';
const url=process.env.VESPER_URL||'http://127.0.0.1:4174/';
const b=await browser(),errors=[];
const folder='review/work/'+(process.env.CHECK||'opening');
await mkdir(folder,{recursive:true});
try{
 const sizes=[[1366,768],[390,844],[320,580],[844,390]];
 for(let i=0;i<sizes.length;i++){
  const [width,height]=sizes[i];
  const page=await b.newPage({viewport:{width,height},hasTouch:width<900,reducedMotion:i===1?'reduce':'no-preference'});
  page.on('pageerror',e=>errors.push(e.message));
  page.on('response',r=>{if(r.status()>=400)errors.push(r.url())});
  let play;
  const gate=new Promise(ok=>play=ok);
  await page.route('**/src/main.js',async r=>{await gate;await r.continue().catch(()=>{})});
  await page.goto(new URL('?test&scale=1&view=home',url).href,{waitUntil:'domcontentloaded'});
  const src=await page.evaluate(async()=>{
   const img=document.querySelector('#veil img');
   await img.decode();return img.currentSrc;
  });
  assert(src.endsWith(width/height>.8?'landscape.jpg':'portrait.jpg'));
  const box=await page.locator('h1').boundingBox();
  assert(box.x>0&&box.height<height*.26&&box.x+box.width<width);
  const shoot=name=>page.screenshot({path:folder+'/'+width+name+'.jpg',type:'jpeg',quality:96});
  await shoot('title');
  play();
  if(i<2){
   await page.waitForFunction(()=>window.vesper&&!document.getElementById('veil'),null,{timeout:75000});
   await shoot('live');
   if(i===0&&!process.env.TITLES_ONLY){
    await page.locator('#choose').click();
    await page.locator('[data-view="table"]').click();
    await page.locator('#sound').click();
    await page.waitForFunction(()=>vesper.sound.state.context==='running');
    await page.evaluate(()=>vesper.pipe.renderer.forceContextLoss());
    await page.locator('#veil button').waitFor({timeout:4000});
    await page.waitForFunction(()=>vesper.sound.state.context==='closed');
    assert.equal(await page.locator('#controls').isVisible(),false);
    await shoot('lost');
    await page.locator('#veil button').click();
    await page.waitForFunction(()=>window.vesper&&!document.getElementById('veil'),null,{timeout:75000});
    assert.equal(await page.evaluate(()=>vesper.orbit.selected),'table');
    assert.equal(await page.locator('#choose').isVisible(),true);
    await shoot('retry');
   }
  }
  await page.close();
  console.log(width,height,'passed');
 }
 assert.deepEqual(errors,[]);
}finally{await b.close()}
