// Live, real-time performance with sound. No frame stepping or readPixels.
import {browser} from './browser.mjs';
import {mkdir,writeFile} from 'node:fs/promises';
import {takes} from '../src/direction.js';
const url=process.env.VESPER_URL||'http://127.0.0.1:4174/';
const b=await browser(),errors=[];
const width=Number(process.env.W||1440),height=Number(process.env.H||900);
const secs=Number(process.env.DURATION||8),tour=(process.env.ARGS||'').includes('tour');
const touch=!!Number(process.env.TOUCH);
const pct=(ts,q)=>ts.length?+ts[Math.floor((ts.length-1)*q)].toFixed(3):null;
function stats(rows) {
 const intervals=rows.map(v=>v.dt).sort((a,b)=>a-b);
 const errors=rows.filter(v=>v.clock!==null).map(v=>v.clock).sort((a,b)=>a-b);
 const elapsed=intervals.reduce((a,b)=>a+b,0);
 return {frames:intervals.length,fps:+(intervals.length*1000/elapsed).toFixed(2),
  p50ms:pct(intervals,.5),p95ms:pct(intervals,.95),p99ms:pct(intervals,.99),maxMs:pct(intervals,1),
  over34ms:intervals.filter(v=>v>34).length,clockSamples:errors.length,clock95ms:pct(errors,.95),clockMaxMs:pct(errors,1)};
}
try {
 const p=await b.newPage({viewport:{width,height},hasTouch:touch,isMobile:touch,deviceScaleFactor:Number(process.env.DPR||2)});
 p.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,500))});
 p.on('pageerror',e=>errors.push(e.message));
 await p.goto(new URL('?test&'+(process.env.ARGS||''),url).href);
 await p.waitForFunction(()=>window.vesper);
 const scene=await p.evaluate(()=>vesper.info());
 console.log({ready:scene.ready,dpr:scene.dpr,quality:scene.q});
 await p.locator('#sound').click();
 const frames=await p.evaluate(async secs=>{
  const rows=[];
  const checkpoints=[];
  let start=performance.now(),end=start+secs*1000,last,next=start;
  await new Promise(resolve=>{
   function collect(t){
    let state=vesper.sound.state;
    if(t>=next){
     const info=vesper.info();
     checkpoints.push({wall:(t-start)/1000,elapsed:info.elapsed,pose:vesper.orbit.state.slice(),
       memory:info.memory,context:state.context});
     next+=5000;
    }
    if(last&&t>last) {
     let info=vesper.info();
     rows.push({dt:t-last,t:info.elapsed%80,clock:state.ready?1000*Math.abs(info.elapsed-(state.time-state.offset)):null,
      triangles:info.render.triangles,calls:info.render.calls,dpr:info.dpr,q:info.q});
    }
    last=t;
    if(t<end)requestAnimationFrame(collect);else resolve();
   }
   requestAnimationFrame(collect);
  });
  const r=vesper.pipe.renderer,gl=r.getContext();
  const extension=gl.getExtension('WEBGL_debug_renderer_info');
  return {rows,checkpoints,sound:vesper.sound.state,draw:vesper.info().render,canvas:[r.domElement.width,r.domElement.height],
   renderer:extension?gl.getParameter(extension.UNMASKED_RENDERER_WEBGL):gl.getParameter(gl.RENDERER)};
 },secs);
 const {rows,checkpoints,sound,draw,canvas,renderer}=frames,byShot={};
 if(tour)for(const [i,[start,title]] of takes.entries()){
  const data=rows.filter(v=>v.t>=start&&v.t<(takes[i+1]?.[0]||80));
  if(data.length)byShot[title]=stats(data);
 }
 const result={browser:b.version(),renderer,viewport:[width,height],touch,duration:secs,scene,sound,canvas,draw,
   summary:stats(rows),byShot,errors,checkpoints,slowest:[...rows].sort((a,b)=>b.dt-a.dt).slice(0,12)};
 console.log({renderer,canvas,summary:result.summary,errors});
 if(tour)console.table(byShot);
 if(errors.length||!sound.ready)process.exitCode=1;
 await mkdir('review/work',{recursive:true});
 await writeFile('review/work/'+(process.env.REPORT||'performance')+'.json',JSON.stringify(result,null,2));
} finally {await b.close()}
