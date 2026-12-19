import {chromium} from 'playwright';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import assert from 'node:assert/strict';

const browser=await chromium.launch({channel:'chrome',headless:true,args:['--enable-webgl','--ignore-gpu-blocklist']});
try{
  const page=await browser.newPage({viewport:{width:1536,height:864},deviceScaleFactor:2});
  const errors=[];
  page.on('pageerror',e=>errors.push(String(e)));
  page.on('console',e=>{if(e.type()==='error')errors.push(e.text())});
  await page.route(/^https?:/,route=>{errors.push(route.request().url());return route.abort()});
  await page.goto(pathToFileURL(resolve('Times-Square-Lava.html')).href);
  await page.waitForFunction(()=>document.querySelector('#loading').hidden);
  await page.mouse.click(420,340);
  const stats=await page.evaluate(async()=>{
    const gl=document.querySelector('#game').getContext('webgl2');
    const renderer=gl.getExtension('WEBGL_debug_renderer_info');
    const hud=document.querySelector('#hud');
    const start=performance.now();
    const frames=[0,0,0];
    let eruption=0,end=0;
    while(performance.now()-start<23000){
      await new Promise(requestAnimationFrame);
      const elapsed=performance.now()-start;
      if(!eruption&&hud.classList.contains('erupting'))eruption=elapsed;
      if(!end&&hud.classList.contains('playing'))end=elapsed;
      frames[end?2:eruption?1:0]++;
    }
    return {gpu:renderer?gl.getParameter(renderer.UNMASKED_RENDERER_WEBGL):'WebGL2',
      size:[gl.drawingBufferWidth,gl.drawingBufferHeight],eruption,end,frames,
      fps:[1000*frames[0]/eruption,1000*frames[1]/(end-eruption),1000*frames[2]/(performance.now()-start-end)].map(Math.round),
      timer:document.querySelector('#timer').textContent};
  });
  console.log(stats);
  assert.equal(stats.timer,'01:00');
  assert.ok(stats.eruption>17000&&stats.eruption<18500&&Math.abs(stats.end-stats.eruption-2000)<100);
  assert.deepEqual(errors,[]);
}finally{await browser.close()}
