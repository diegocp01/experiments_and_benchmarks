import assert from 'node:assert/strict';
import {mkdirSync} from 'node:fs';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {chromium} from 'playwright';
import {run} from './routes.js';

// Replay the route solver's 60 Hz inputs using real browser key events.
// Drive only requestAnimationFrame, leaving physics and rendering untouched.
const browser=await chromium.launch({
  channel:'chrome',headless:true,args:['--enable-webgl','--ignore-gpu-blocklist']
});
try{
  const page=await browser.newPage({viewport:{width:1440,height:866}});
  const errors=[];
  page.on('pageerror',e=>errors.push(String(e)));
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text())});
  await page.addInitScript(()=>{
    const queue=[];
    window.requestAnimationFrame=f=>queue.push(f);
    let tick=0;
    window.renderTicks=n=>{
      // The game caps a single update at 100 ms, or six input frames.
      do{
        const batch=Math.min(n,6);
        tick+=batch;
        queue.splice(0).forEach(f=>f(tick*1000/60));
        n-=batch;
      }while(n>0);
      const dialog=document.querySelector('#dialog');
      return dialog&&!dialog.hidden?document.querySelector('#headline').textContent:'';
    };
  });
  const render=n=>page.evaluate(n=>window.renderTicks(n),n);
  const capture=async name=>{
    mkdirSync('review',{recursive:true});
    const path='review/'+name+'.jpg';
    await page.screenshot({path,type:'jpeg',quality:94,timeout:12000});
    console.log(path);
  };
  await page.goto(pathToFileURL(resolve('Times-Square-Lava.html')).href);
  await render(0);
  await page.waitForFunction(()=>document.querySelector('#loading').hidden,null,
    {polling:40,timeout:20000});
  await render(0);
  await page.keyboard.press('m');
  const held=new Set();
  async function move(x,z){
    const next=new Set();
    if(x)next.add(x<0?'ArrowLeft':'ArrowRight');
    if(z)next.add(z<0?'ArrowUp':'ArrowDown');
    for(const key of held)if(!next.has(key)){
      await page.keyboard.up(key);held.delete(key);
    }
    for(const key of next)if(!held.has(key)){
      await page.keyboard.down(key);held.add(key);
    }
  }
  for(const shortcut of [false,true]){
    const label=shortcut?'Shortcut':'Main route';
    const {g,frames}=run(shortcut,21);
    assert.equal(g.mode,'won');
    if(shortcut)await page.keyboard.press('r');
    const jumps=frames.flatMap(([,,jump],i)=>jump?[i]:[]);
    const escape=jumps.at(-7)+23;
    for(let i=0;i<frames.length;){
      const [x,z,jump]=frames[i];
      await move(x,z);
      if(jump)await page.keyboard.press('Space');
      let end=i+1;
      while(end<frames.length&&end!==escape&&end-i<60&&
          frames[end][0]===x&&frames[end][1]===z&&!frames[end][2])end++;
      const result=await render(end-i);
      assert.equal(result,'',label+' ended at '+(end/60).toFixed(2)+'s with '+result);
      i=end;
      if(i===escape){
        assert.equal(await page.locator('#zone').textContent(),'Fire escape');
        if(!shortcut)await capture('escape');
      }
    }
    await move(0,0);
    assert.equal(await page.locator('#count').textContent(),'100%');
    if(!shortcut){
      await page.keyboard.press('h');
      await render(35);await capture('roof');
      await render(201);await capture('fireworks');
      await page.keyboard.press('h');
    }
    assert.equal(await render(shortcut?270:34),'You made it');
    assert.ok(await page.locator('#retry').isVisible());
    const stats=await page.locator('#stats').textContent();
    assert.ok(stats.startsWith(label+'  ·  '+g.time.toFixed(2)+'s'),stats);
    console.log(stats,'('+jumps.length+' jumps)');
  }
  assert.deepEqual(errors,[]);
  console.log('Both keyboard replays reached the win dialog.');
}finally{
  await browser.close();
}
