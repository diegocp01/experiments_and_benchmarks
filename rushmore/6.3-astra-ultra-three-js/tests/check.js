import {chromium} from 'playwright';
import assert from 'node:assert/strict';
import {mkdtemp} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join,resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
const output=await mkdtemp(join(tmpdir(),'rushmore-'));
console.log('Review frames in',output);
const browser=await chromium.launch({headless:true,channel:'chrome',args:['--enable-gpu']});
try{
  const deviceScaleFactor=Number(process.argv[2])||1;
  const page=await browser.newPage({viewport:{width:1440,height:900},deviceScaleFactor});
  const errors=[];
  page.on('pageerror',err=>errors.push(err.message));
  page.on('console',msg=>{
    if(msg.type()==='error'||msg.text().includes('INVALID_'))errors.push(msg.text());
  });
  const requests=[];
  page.on('request',req=>{if(!req.url().startsWith('file:'))requests.push(req.url())});
  const start=Date.now();
  await page.goto(pathToFileURL(resolve('index.html')).href+'?review');
  await page.waitForFunction(()=>window.review);
  const get=()=>page.evaluate(()=>review.controls.state());
  const settle=async()=>{
    await page.waitForTimeout(60);
    await page.waitForFunction(()=>review.controls.state().idle);
  };
  const snap=async name=>{
    await settle();
    return page.screenshot({path:join(output,name+'.png')})
  };
  const gl=await page.evaluate(()=>{
    const gl=review.renderer.getContext();
    return [gl.getParameter(gl.VERSION),gl.getParameter(gl.getExtension('WEBGL_debug_renderer_info').UNMASKED_RENDERER_WEBGL),
      review.renderer.info.render.triangles,review.renderer.domElement.width,review.renderer.domElement.height];
  });
  console.log('Chrome',browser.version(),gl,'Initial load (ms)',Date.now()-start);
  assert.deepEqual(errors,[]);
  const initial=await get();
  const frame=await snap('opening');
  // Observe actual frame times, camera clearance, and rendered views. Capture no video.
  await page.evaluate(()=>{
    const original=review.renderer.render.bind(review.renderer);
    window.metrics={rockMargin:Infinity,floor:Infinity,canopy:Infinity,calls:0,times:[]};
    review.renderer.render=function(scene,cam){
      const {x,y,z}=cam.position;
      metrics.times.push(performance.now());
      metrics.calls++;
      metrics.canopy=Math.min(metrics.canopy,y-review.forest.ceiling(x,z,3));
      metrics.floor=Math.min(metrics.floor,y-groundY(x,z));
      const aim=cam.position.clone().fromArray(review.controls.state().aim);
      const d=cam.position.clone().sub(aim);
      const len=d.length();
      metrics.rockMargin=Math.min(metrics.rockMargin,len-review.body.clearance(aim,d.normalize()));
      original(scene,cam);
    };
    function groundY(x,z){return review.ground(x,z)}
  });
  const drag=async(x,y,dx,dy,steps=30)=>{
    await page.mouse.move(x,y);
    await page.mouse.down();
    await page.mouse.move(x+dx,y+dy,{steps});
    await page.mouse.up();await settle();
  };
  const travel=Math.round(Math.PI*2*900/5.1);
  for(let k=0;k<4;k++){
    await drag(840,410,-Math.round((k+1)*travel/4)+Math.round(k*travel/4),0,22);
    console.log('Orbit',k+1,(await get()).position);
    await snap(['east','rear','west','orbit'][k]);
  }
  const after=await get();
  assert(Math.abs(after.az-initial.az-2*Math.PI)<.01);
  await page.waitForTimeout(300);
  assert.deepEqual(await get(),after);
  await drag(720,164,0,310,27);
  assert((await get()).el>initial.el+.6);
  await snap('above');
  await drag(720,720,0,-540,22);
  await snap('low');
  await page.keyboard.press('r');await settle();
  assert.deepEqual(initial,await get());
  const reset=await snap('reset');
  assert(frame.equals(reset),'Reset did not recreate the opening image');
  async function wheel(x,y,dy,n){
    await page.mouse.move(x,y);
    for(let i=0;i<n;i++){await page.mouse.wheel(0,dy*deviceScaleFactor);await page.waitForTimeout(24)}
    await settle();
  }
  for(const [name,x,y] of [['Washington',430,316],['Jefferson',647,391],['Roosevelt',796,469],['Lincoln',951,418]]){
    await page.keyboard.press('r');
    await wheel(x,y,-145,8);
    console.log(name,await get());
    await snap(name);
    if(name==='Washington'){
      await wheel(x,y,-145,5);await snap('close');
      await drag(1150,500,-640,95,32);
      await snap('closeSide');
      await drag(1050,130,-535,705,45);
      await snap('summit');
      await drag(1340,712,-940,-583,53);
      await snap('closeBack');
      await page.keyboard.down('Shift');await drag(753,480,135,96,8);await page.keyboard.up('Shift');
      await snap('pan');
    }
  }
  await page.keyboard.press('r');
  await wheel(720,450,118,9);
  await snap('wide');
  assert((await get()).r>420);
  await drag(1260,410,-550,88,49);
  await snap('wideRear');
  await page.keyboard.press('r');
  await page.keyboard.press('f');
  await page.waitForFunction(()=>document.fullscreenElement!==null);
  await page.keyboard.press('f');
  await page.waitForFunction(()=>document.fullscreenElement===null);
  assert.deepEqual(await get(),initial);
  for(const [width,height] of [[1920,1080],[412,844],[1180,820]]){
    await page.setViewportSize({width,height});
    await snap('resize-'+width);
    assert.deepEqual(await get(),initial);
    assert(await page.evaluate(()=>document.querySelectorAll('body > :not(script)').length===1 && !!document.querySelector('canvas') && !document.body.innerText.trim()));
  }
  const metrics=await page.evaluate(()=>{
    const {times,...data}=window.metrics;
    const intervals=times.map((t,i)=>i===0?0:t-times[i-1]).filter(t=>t>1&&t<100).sort((a,b)=>a-b);
    return {...data,medianMs:intervals[Math.floor(.5*intervals.length)],p90Ms:intervals[Math.floor(.9*intervals.length)]};
  });
  console.log(metrics);
  assert(metrics.rockMargin>=-1.25);
  assert(metrics.calls>100&&metrics.floor>2&&metrics.canopy>.5);
  assert.deepEqual(errors,[]);
  assert.deepEqual(requests,[]);
  console.log('Checks passed');
}finally{await browser.close()}
