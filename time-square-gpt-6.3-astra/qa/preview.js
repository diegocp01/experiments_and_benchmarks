import {chromium} from 'playwright';
import {STILL} from '../src/game.js';
import {run} from './routes.js';
import {resolve,join} from 'node:path';
import {pathToFileURL} from 'node:url';
import {tmpdir} from 'node:os';
import {spawn,execFileSync} from 'node:child_process';
import {once} from 'node:events';
import {mkdtempSync,mkdirSync,writeFileSync} from 'node:fs';
import assert from 'node:assert/strict';

// Record the same game and events as the live build. Schedule its Web Audio
// graph on a matching offline clock, so GPU readback never distorts timing.
const seconds=STILL+9.35,frames=Math.round(seconds*60),sr=48000;
const tmp=mkdtempSync(join(tmpdir(),'tsq-preview-'));
const ffmpeg=process.env.FFMPEG||'ffmpeg';
const mp4=join(tmp,'picture.mp4'),pcm=join(tmp,'sound.raw');
const browser=await chromium.launch({channel:'chrome',args:['--enable-webgl','--ignore-gpu-blocklist']});
const options={stdio:['pipe','ignore','inherit']};
const encode=spawn(ffmpeg,['-loglevel','error','-f','image2pipe','-framerate','60','-c:v','mjpeg','-i','-',
  '-vf','scale=1920:1080:in_range=full:out_range=tv:out_color_matrix=bt709,setsar=1,format=yuv420p','-colorspace','bt709',
  '-color_trc','bt709','-color_primaries','bt709','-c:v','libx264','-preset','veryfast','-crf','17',mp4],options);
const complete=once(encode,'close');
try{
  const page=await browser.newPage({viewport:{width:1920,height:1080}});
  page.on('pageerror',err=>console.error(err));
  await page.addInitScript(({seconds,sr})=>{
    let now=0;
    const queue=[];
    window.requestAnimationFrame=f=>queue.push(f);
    window.step=i=>{
      now=i/60;queue.splice(0).forEach(f=>f(now*1000));
    };
    window.AudioContext=function(){
      const ctx=new OfflineAudioContext(2,Math.ceil(seconds*sr),sr);
      window.audio=ctx;
      return new Proxy(ctx,{get(t,k){
        if(k==='currentTime')return now;
        if(k==='state')return 'running';
        const v=t[k];
        return typeof v==='function'?v.bind(t):v;
      }});
    };
  },{seconds,sr});
  await page.goto(pathToFileURL(resolve('Times-Square-Lava.html')).href);
  await page.evaluate(()=>window.step(0));
  await page.waitForFunction(()=>document.getElementById('loading').hidden,null,{polling:50});
  await page.mouse.move(920,600);await page.mouse.down();
  await page.evaluate(({input,opening})=>{
    window.step(0);
    const canvas=document.getElementById('game');
    let held=new Set();
    const ease=(a,b,i)=>{
      const x=Math.max(0,Math.min(1,(i-a)/(b-a)));
      return x*x*x*(10+x*(6*x-15));
    }
    let zoom=0,px=920,py=600,yaw=0,pitch=0;
    window.capture=i=>{
      const [x,z,jump]=input[i];
      const next=new Set();
      if(x)next.add(x>0?'ArrowRight':'ArrowLeft');
      if(z)next.add(z>0?'ArrowDown':'ArrowUp');
      if(jump)next.add('Space');
      for(const code of held)if(!next.has(code))window.dispatchEvent(new KeyboardEvent('keyup',{code}));
      for(const code of next)if(!held.has(code))window.dispatchEvent(new KeyboardEvent('keydown',{code}));
      held=next;
      // Pan through a full revolution with a few closer looks before the rupture.
      if(i<opening){
        const frame=i*1800/opening;
        const angle=1.89*ease(47,192,frame)+1.25*ease(312,516,frame)+1.46*ease(619,810,frame)
          +1.67*ease(913,1155,frame)+.92*ease(1440,1725,frame);
        const tilt=.385*(ease(67,207,frame)-ease(298,445,frame))-.21*ease(400,577,frame)
          +.29*ease(675,815,frame)-.41*ease(887,1066,frame)+.39*ease(1170,1346,frame)-.146*ease(1470,1728,frame);
        const f=.89*(ease(155,248,frame)-ease(268,350,frame))+.31*(ease(450,570,frame)-ease(598,740,frame))
          +.53*(ease(760,876,frame)-ease(950,1080,frame))+.69*(ease(1190,1380,frame)-ease(1420,1590,frame))
          +.78*ease(1620,1765,frame);
        const scale=.0044*(1-.29*zoom);
        px+=(angle-yaw)/scale;py+=(tilt-pitch)/scale;yaw=angle;pitch=tilt;
        canvas.dispatchEvent(new PointerEvent('pointermove',{pointerType:'mouse',pointerId:1,buttons:1,clientX:px,clientY:py}));
        if(f!==zoom)canvas.dispatchEvent(new WheelEvent('wheel',{deltaY:(zoom-f)/.00165}));
        zoom=f;
      }
      window.step(i+1);
      return canvas.toDataURL('image/jpeg',.96).split(',')[1];
    };
  },{input:run(false,21).frames.slice(0,frames),opening:STILL*60});
  mkdirSync('review',{recursive:true});
  for(let i=0;i<frames;i++){
    const jpeg=Buffer.from(await page.evaluate(i=>window.capture(i),i),'base64');
    if([0,Math.round(STILL*247/30),STILL*60+67,STILL*60+190,STILL*60+395].includes(i))writeFileSync('review/frame-'+i+'.jpg',jpeg);
    if(!encode.stdin.write(jpeg))await once(encode.stdin,'drain');
    if(i%120===0)console.log('Frame',i,Math.round(jpeg.length/1024),'KB');
  }
  assert.ok(parseInt(await page.locator('#count').textContent())>=19);
  const sound=await page.evaluate(async()=>{
    const mix=await window.audio.startRendering();
    const [l,r]=[mix.getChannelData(0),mix.getChannelData(1)];
    const raw=new Int16Array(l.length*2);
    const sample=x=>Math.round(Math.max(-1,Math.min(1,x*1.35))*32767);
    for(let i=0;i<l.length;i++){raw[i*2]=sample(l[i]);raw[2*i+1]=sample(r[i])}
    let binary='';
    const bytes=new Uint8Array(raw.buffer);
    for(let i=0;i<bytes.length;i+=32768)binary+=String.fromCharCode(...bytes.subarray(i,i+32768));
    return btoa(binary);
  });
  writeFileSync(pcm,Buffer.from(sound,'base64'));
}finally{encode.stdin.end();await browser.close()}
assert.equal((await complete)[0],0);
execFileSync(ffmpeg,['-y','-loglevel','error','-i',mp4,'-ar','48000','-ac','2','-f','s16le','-i',pcm,
  '-c:v','copy','-c:a','aac','-b:a','192k','-af',`afade=t=out:st=${seconds-.45}:d=0.45`,'-metadata','comment=Executive Sedan and Luxury SUV by vinish.dev (https://vinish.dev/free-3d-models/realistic-cars), CC BY 4.0 (https://creativecommons.org/licenses/by/4.0/). Meshes optimized, repainted and adapted for NYC traffic.', '-movflags','+faststart','review/Times-Square.mp4']);
console.log('Saved review/Times-Square.mp4');
