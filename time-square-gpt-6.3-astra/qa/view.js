import {chromium} from 'playwright';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import fs from 'node:fs';
import assert from 'node:assert/strict';
const phone=process.argv.includes('phone');
const quick=process.argv.includes('quick');
const viewport=phone?{width:420,height:876}:{width:1440,height:866};
const browser=await chromium.launch({channel:'chrome',headless:true, args:['--enable-webgl','--ignore-gpu-blocklist']});
try {
  const page=await browser.newPage({viewport,hasTouch:phone,deviceScaleFactor:phone?1.5:1});
  const errors=[];
  page.on('pageerror',e=>{errors.push(String(e));console.warn(e)});
  page.on('console',m=>{if(m.type()==='error'){errors.push(m.text());console.warn(m.text())}});
  await page.addInitScript(()=>{
    const frames=[];
    window.requestAnimationFrame=f=>frames.push(f);
    let now=0;
    window.testTime=()=>now-100;window.probes=[];
    const start=AudioBufferSourceNode.prototype.start;
    AudioBufferSourceNode.prototype.start=function(...args){
      if(this.buffer?.numberOfChannels===2)window.probes.push({time:now,seconds:this.buffer.duration,loop:this.loop});
      return start.apply(this,args);
    };
    window.advanceFrames=(n=1,dt=100)=>{
      for(let i=0;i<n;i++){now+=dt;frames.splice(0).forEach(f=>f(now))}
    };
  });
  await page.goto(pathToFileURL(resolve('Times-Square-Lava.html')).href);
  const step=async(n=1,dt=100)=>page.evaluate(([n,dt])=>window.advanceFrames(n,dt),[n,dt]);
  await step();
  await page.waitForFunction(()=>document.getElementById('loading').hidden,null,{polling:40,timeout:15000});
  await step(1,0);
  const shot=async name=>{
    fs.mkdirSync('review',{recursive:true});
    const path='review/'+(phone?'phone-':'')+name+'.jpg';
    await page.screenshot({path,type:'jpeg',quality:94,timeout:7000});console.log(path);
  };
  const key=k=>page.keyboard.press(k);
  const move=async(dx,dy=0)=>{
    const x=Math.max(10,Math.min(1160,720-dx/2)),y=385;
    await page.mouse.move(x,y);await page.mouse.down();await page.mouse.move(x+dx,y+dy,{steps:8});await page.mouse.up();await step();
  };
  await shot('opening');
  const intro=page.locator('#introClock');
  assert.ok(await intro.isVisible());
  assert.equal(await page.locator('#introTime').textContent(),'00:18');
  const bounds=await intro.boundingBox();
  assert.ok(bounds.y<50&&bounds.x+ bounds.width<=viewport.width&&bounds.x>viewport.width*.65);
  const hidden=async()=>assert.ok(await page.locator('#hud').isHidden());
  await hidden();
  if(!quick&&!phone){
    await move(714);await shot('back');
    await move(-357);await shot('east');
    await move(71,84);await page.mouse.wheel(0,-540);await page.waitForTimeout(80);await step(6);
    await shot('taxi');
    await page.mouse.wheel(0,540);await page.waitForTimeout(80);await step(6);
    await move(-785,-84);await shot('west');
    await move(357);await page.mouse.wheel(0,-480);await page.waitForTimeout(80);await step(6);await shot('zoom');
    await page.mouse.wheel(0,480);await page.waitForTimeout(80);await step(40);
    await move(-144,-115);await step(5);await shot('cola');
    await move(262,0);await step(5);await shot('music');
    await move(-118,115);await page.mouse.wheel(0,-480);await page.waitForTimeout(80);await step(6);
    // Leave the lens pointed away at maximum zoom during the surprise.
    await move(708,-200);
  }
  if(phone){
    await page.touchscreen.tap(53,viewport.height-74);
    await page.touchscreen.tap(viewport.width-67,viewport.height-77);
  }else await page.mouse.click(162,150);
  for(const code of ['Space','e','r','p','c','h','m','ArrowUp','a','d','='])await key(code);
  await page.keyboard.down('ArrowLeft');
  await page.keyboard.down('Space');
  let elapsed=await page.evaluate(()=>window.testTime());
  await step(Math.round((17900-elapsed)/100));
  await hidden();
  assert.equal(await page.locator('#hud').evaluate(e=>e.classList.contains('erupting')),false);
  await shot('street');
  assert.equal(await page.locator('#introTime').textContent(),'00:01');
  assert.ok(await intro.isVisible());
  const pre=await page.evaluate(()=>window.probes);
  assert.equal(pre.filter(s=>s.loop).length,4);
  assert.equal(pre.filter(s=>!s.loop).length,0);
  await step();assert.ok(await intro.isHidden());
  await step(10);await hidden();await shot('reveal');
  const fx=await page.evaluate(()=>window.probes.filter(s=>!s.loop));
  assert.equal(fx.length,1);assert.equal(fx[0].time,18100);
  assert(Math.abs(fx[0].seconds-4)<.05);
  await step(12);await shot('lava');
  await page.keyboard.up('ArrowLeft');await page.keyboard.up('Space');
  assert.ok(await page.locator('#clock').isVisible());
  assert.equal(await page.locator('#timer').textContent(),'01:00');
  assert.equal(await page.locator('#count').textContent(),'0%');
  if(phone)await page.touchscreen.tap(viewport.width-67,viewport.height-77);
  else await key('Space');
  await step(12);await shot('jump');
  assert.equal(await page.locator('#count').textContent(),'4%');
  await key('p');await step();assert.ok(await page.locator('#resume').isVisible());
  await key('p');
  await page.keyboard.down('ArrowLeft');await step(17);await page.keyboard.up('ArrowLeft');
  assert.equal(await page.locator('#headline').textContent(),'Into the lava');
  await key('r');await step();await hidden();
  assert.equal(await page.locator('#dialog').isVisible(),false);
  if(!quick){
    await step(201);await key('Space');await step(12);
    await page.keyboard.down('ArrowUp');await key('Space');await step(12);
    await page.keyboard.up('ArrowUp');await shot('bus');
    assert.ok(parseInt(await page.locator('#count').textContent())>=7);
    assert.equal(await page.locator('#tip').textContent(),'Jump near the front of the bus');
    if(!phone){
      // Clip the rear right corner while holding right through touchdown.
      await key('r');
      assert.ok(await intro.isVisible());
      assert.equal(await page.locator('#introTime').textContent(),'00:18');
      await step(201);
      const ticks=n=>step(n,1000/120);
      await key('Space');await ticks(141);
      await page.keyboard.down('ArrowUp');await key('Space');await ticks(68);
      await page.keyboard.up('ArrowUp');await page.keyboard.down('ArrowRight');
      await ticks(54);await page.keyboard.up('ArrowRight');
      await step(15);await shot('bus-corner');
      assert.ok(await page.locator('#clock').isVisible());
      assert.equal(await page.locator('#tip').textContent(),'Jump near the front of the bus');
      await page.keyboard.down('ArrowUp');await step(7);await page.keyboard.up('ArrowUp');
      assert.ok(parseInt(await page.locator('#count').textContent())>=10);

      // Approach the next taxi diagonally and graze the rear corner.
      await key('r');await step(201);
      await key('Space');await ticks(141);
      await page.keyboard.down('ArrowUp');await key('Space');await ticks(231);
      await key('Space');await ticks(80);await page.keyboard.up('ArrowUp');
      await page.keyboard.down('ArrowLeft');await ticks(61);await page.keyboard.up('ArrowLeft');
      await step(13);await shot('taxi-corner');
      assert.ok(await page.locator('#clock').isVisible());
      assert.ok(parseInt(await page.locator('#count').textContent())>=16);
      assert.equal(await page.locator('#tip').textContent(),'');
    }
  }
  assert.deepEqual(errors,[]);
  console.log('Browser checks passed');
} finally {await browser.close()}
