// Render the live scene with true temporal sub-samples, one codec frame at
// a time. The clock never advances while an image is being encoded.
import {chromium} from 'playwright';
import {once} from 'node:events';
import {spawn} from 'node:child_process';
import {resolve,join} from 'node:path';
import {tmpdir} from 'node:os';
import {mkdtempSync,writeFileSync,unlinkSync,rmdirSync,mkdirSync,renameSync} from 'node:fs';
import {seconds} from '../src/flight.js';
import assert from 'node:assert/strict';
const env=process.env,width=+env.W||3840,height=+env.H||2160,fps=+env.FPS||48;
const samples=+env.SAMPLES||4,mode=env.VIEW===undefined?3:Number(env.VIEW);
const from=Number(env.FROM)||0,to=Number(env.TO)||seconds;
const duration=to-from,frames=Math.round(duration*fps);
assert(samples>0&&Number.isInteger(samples)&&duration>0&&from>=0&&to<=seconds);
assert(width%2===0&&height%2===0&&mode>=0&&mode<4);
const path=env.DIR||'.',name=env.OUTPUT||'Afterburn.mp4';
const start=Date.now();
const progress=(...msg)=>console.log(((Date.now()-start)*.001).toFixed(1)+'s',...msg);
const dir=mkdtempSync(join(tmpdir(),'afterburn-')),track=join(dir,'audio.s16');
const browser=await chromium.launch({executablePath:env.CHROME||'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',args:['--enable-unsafe-swiftshader','--no-first-run','--disable-background-timer-throttling','--disable-features=CalculateNativeWinOcclusion']});
const issues=[];
let encoder;
try{
 const page=await browser.newPage({viewport:{width,height}});
 page.on('pageerror',e=>issues.push(e.message));
 page.on('console',m=>{if(m.type()==='error')issues.push(m.text().slice(0,850))});
 await page.goto('file://'+resolve('Afterburn.html')+'?test&native');
 await page.waitForFunction(()=>window.review,null,{timeout:90000});
 progress('Loaded',width,height,'fps',fps,'samples',samples,'frames',frames,'view',mode);
 async function render(t,n=mode,exposure=.5/fps,poster=false,count=samples){
    const base=await page.evaluate(args=>window.review.capture(...args),[t,n,count,exposure,poster]);
    assert.deepEqual(issues,[]);
    const jpg=Buffer.from(base,'base64');
    assert(jpg.length>width*height*.012,'Unexpected empty image');
    return jpg;
 }
 mkdirSync(path,{recursive:true});
 if(env.STILLS){
    const shots=env.STILLS==='yes'?
    [['Runway',5.72,0],['Flyover',6.524,1],['Aftermath',8.398,1],['Climb',10.908,3],['Departure',.612,3]]:
    env.STILLS.split(' ').map(details=>{
       const [label,t,n,angle]=details.split(',');
       return [label,Number(t),Number(n),Number(angle)||0];
    });
    for(const [label,t,n,exposure=0] of shots){
       const jpg=await render(t,n,exposure,label==='Runway'||label==='hero');
       writeFileSync(join(path,label+'.jpg'),jpg);
       progress('Still',label,t,n,jpg.length);
    }
 }
 if(env.STILLS_ONLY!=='1'){
   const sound=await page.evaluate(async n=>{
     const b=await window.review.mix(n);
     const bytes=new Int16Array(b.length*2);
     for(let j=0;j<2;j++){
       const ch=b.getChannelData(j);
       for(let i=0;i<b.length;i++)bytes[2*i+j]=Math.round(32767*ch[i]);
     }
     const raw=new Uint8Array(bytes.buffer);let str='';
     for(let i=0;i<raw.length;i+=8192)str+=String.fromCharCode(...raw.subarray(i,i+8192));
     return btoa(str);
   },mode);
   const s=Buffer.from(sound,'base64');
   assert.equal(s.length,32000*4*seconds);
   writeFileSync(track,s.subarray(4*Math.round(from*32000),4*Math.round(to*32000)));
   const full=from===0&&to===seconds;
   const fade=full?',fade=out:st=14.52:d=0.46':'';
   // A short handheld insert cuts directly out of the image. A tiny audio
   // taper keeps the edit free of clicks without losing the surrounding air.
   const af=['-af',full?'afade=t=out:st=14.36:d=0.59':
      'afade=t=in:d=0.009,afade=t=out:st='+Math.max(0,duration-.061)+':d=0.06'];
   const final=join(path,name),temp=final+'.partial.mp4';
   const args=['-hide_banner','-loglevel','error','-y','-f','image2pipe','-c:v','mjpeg','-framerate',String(fps),'-i','pipe:0','-f','s16le','-ar','32000','-ac','2','-i',track,
     '-vf','scale=in_color_matrix=bt601:in_range=pc:out_range=tv:out_color_matrix=bt709,format=yuv420p'+fade,
     ...af,'-t',String(duration),'-c:v','libx264','-threads','7','-crf',env.CRF||'16','-preset',env.PRESET||'fast',
     '-colorspace','bt709','-color_trc','bt709','-color_primaries','bt709','-movflags','+faststart','-c:a','aac','-ar','48000','-b:a','256k',
     '-metadata','title=Afterburn | Runway 09/27','-metadata','comment=Interactive takeoff study. Original Three.js scene and stereo mix.',temp];
   encoder=spawn(env.FFMPEG||'ffmpeg',args,{stdio:['pipe','inherit','inherit']});
   const finished=once(encoder,'exit');
   encoder.stdin.on('error',e=>issues.push(e.message));
   for(let i=0;i<frames;i++){
     const jpg=await render(from+(i+.5)/fps);
     if(!encoder.stdin.write(jpg))await once(encoder.stdin,'drain');
     if(i%fps===0)progress('Rendering',i,'/',frames);
   }
   encoder.stdin.end();const [code]=await finished;
   if(code!==0)throw new Error('FFmpeg exit '+code);
   renameSync(temp,final);progress('Wrote',final);
 }
}finally{
 if(encoder?.exitCode===null)encoder.kill();
 await browser.close();
 try{unlinkSync(track)}catch{}
 rmdirSync(dir);
}
