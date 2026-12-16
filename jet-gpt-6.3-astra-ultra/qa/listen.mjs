import {chromium} from 'playwright';
import {resolve,join} from 'node:path';
import {writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {seconds} from '../src/flight.js';
import {listeners} from '../src/response.js';
import assert from 'node:assert/strict';
const browser=await chromium.launch({executablePath:process.env.CHROME||'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',args:['--enable-unsafe-swiftshader']});
try{
 const page=await browser.newPage({viewport:{width:1000,height:640}});
 await page.goto('file://'+resolve('Afterburn.html')+'?test');
 await page.waitForFunction(()=>window.review);
 for(let mode=0;mode<4;mode++){
   const track=await page.evaluate(async mode=>{
     const b=await window.review.mix(mode);
     const samples=new Int16Array(b.length*2);
     let peak=0,level=0,clipped=0;
     const rms=[];
     for(let j=0;j<2;j++){
       const ch=b.getChannelData(j);
       for(let i=0;i<b.length;i++){
         const x=ch[i];
         peak=Math.max(Math.abs(x),peak);
         if(Math.abs(x)>=1)clipped++;
         samples[2*i+j]=Math.round(32767*x);
         level+=x*x;
         const k=Math.floor(i/(b.sampleRate/40));
         rms[k]=(rms[k]||0)+x*x;
       }
     }
     const data=new Uint8Array(samples.buffer);
     let str='';
     for(let i=0;i<data.length;i+=8192)str+=String.fromCharCode(...data.subarray(i,i+8192));
     return {peak,rms:Math.sqrt(level/(b.length*2)),clipped,time:rms.indexOf(Math.max(...rms))/40,
       levels:Array.from({length:b.duration},(_,i)=>Math.round(10*Math.log10(rms.slice(i*40,(i+1)*40).reduce((s,a)=>s+a,0)/(2*b.sampleRate)))),file:btoa(str)};
   },mode);
   const {file,...levels}=track;
   const raw=Buffer.from(file,'base64');
   console.log(mode,JSON.stringify(levels));
   assert.equal(raw.length,seconds*32000*4);assert.equal(levels.clipped,0);
   assert(levels.peak>.47&&levels.peak<1);assert(levels.rms>.025&&levels.rms<.39);
   if(mode<2)assert(Math.abs(levels.time-listeners[mode].p.sound)<.32);
   writeFileSync(join(process.env.AUDIO_DIR||tmpdir(),'afterburn-'+mode+'.s16'),raw);
 }
}finally{await browser.close()}
