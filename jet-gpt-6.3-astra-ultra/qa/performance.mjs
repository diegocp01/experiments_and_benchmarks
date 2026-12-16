import {chromium} from 'playwright';
import {resolve} from 'node:path';
import assert from 'node:assert/strict';
const browser=await chromium.launch({executablePath:process.env.CHROME||'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',args:['--enable-unsafe-swiftshader','--no-first-run','--disable-background-timer-throttling','--disable-features=CalculateNativeWinOcclusion']});
const width=+process.env.W||1920,height=+process.env.H||1080;
try{
 const p=await browser.newPage({viewport:{width,height}}),errors=[];
 p.on('pageerror',e=>errors.push(e.message));
 p.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,300))});
 await p.addInitScript(()=>{
    let last=0;
    window.delays=[];
    function sample(stamp){
      if(last&&window.measure){
        delays.push([stamp-last,Number(document.querySelector('#scrub').value),document.querySelector('#screen').width]);
      }
      last=stamp;requestAnimationFrame(sample);
    }
    requestAnimationFrame(sample);
 });
 await p.goto('file://'+resolve('Afterburn.html'));
 await p.waitForSelector('body.ready',{timeout:50000});
 await p.waitForTimeout(530);
 console.log('Load, ms',Math.round(await p.evaluate(()=>performance.now()-530)));
 await p.locator('#start').click();
 await p.evaluate(()=>window.measure=true);
 await p.waitForFunction(()=>document.querySelector('[aria-pressed=true]').innerText==='Runway',null,{timeout:42000});
 const timing=await p.evaluate(()=>delays);
 const stats=frames=>{
   const values=frames.map(d=>d[0]).sort((a,b)=>a-b),n=values.length;
   return {frames:n,fps:+(1000*n/values.reduce((sum,a)=>sum+a,0)).toFixed(2),p95:+values[Math.floor(n*.95)].toFixed(1),worst:+values.at(-1).toFixed(1)};
 };
 console.log({width,height,...stats(timing),lastWidth:timing.at(-1)[2],longFrames:timing.filter(d=>d[0]>51).slice(0,10).map(d=>d.map(s=>+s.toFixed(3)))});
 for(let i=0;i<15;i++)console.log(i,stats(timing.filter(d=>d[1]>=i&&d[1]<i+1)));
 assert.deepEqual(errors,[]);
}finally{await browser.close()}
