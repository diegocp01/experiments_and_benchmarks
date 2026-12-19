import {chromium} from 'playwright';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import fs from 'node:fs';
import assert from 'node:assert/strict';
const phone=process.argv.includes('phone');
const viewport=phone?{width:420,height:876}:{width:1600,height:960};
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
    window.testTime=()=>now-100;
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

  const move=async(dx,dy=0)=>{
    const x=Math.max(10,Math.min(1160,720-dx/2)),y=385;
    await page.mouse.move(x,y);await page.mouse.down();await page.mouse.move(x+dx,y+dy,{steps:8});await page.mouse.up();await step();
  };

  // Exercise real drag and wheel input before the auto-alignment. These
  // views also catch cut-throughs at the top and bottom of the orbit.
  const zoom=async amount=>{
    await page.mouse.wheel(0,-amount);
    await page.waitForTimeout(85);await step(6);
  };
  const tilted=process.argv.includes('rear');
  const panic=process.argv.includes('panic');
  if(panic){
    await move(217,39);await zoom(650);
    await shot('crossing');
  }else if(process.argv.includes('traffic')){
    for(const time of [0,1.8,4.1,6.4,8.3,10,12,14,16,17.9]){
      await step(Math.round((time*1000-await page.evaluate(()=>window.testTime()))/100));
      await shot('flow-'+Math.round(time*10));
    }
  }else if(tilted){
    await move(714,315);await zoom(850);
  }else{
    await zoom(850);await move(0,-80);await step(5);await shot('skyline');
    await move(0,80);await zoom(-1.1/.00165);
    for(const [x,y,name] of [[-228,30,'gap'],[224,27,'sephora'],[669,4,'steps'],[0,329,'underfoot'],[0,-320,'overhead']]){
      await move(x,y);await zoom(850);await shot(name);
      await zoom(-1.1/.00165);await move(-x,-y);
    }
  }
  await step(Math.round((17900-await page.evaluate(()=>window.testTime()))/100));
  for(let i=0;i<=20;i++){
    await step();
    assert.equal(await page.locator('#hud').isHidden(),i<20);
    if(i%2===0||i===1)await shot((panic?'panic-':tilted?'rear-':'rupture-')+i);
  }
  assert.equal(await page.locator('#timer').textContent(),'01:00');
  assert.deepEqual(errors,[]);
}finally{await browser.close()}
