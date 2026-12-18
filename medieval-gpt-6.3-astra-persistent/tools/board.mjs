import {browser} from './browser.mjs';
import {takes} from '../src/direction.js';
import {writeFile,mkdir} from 'node:fs/promises';
const url=process.env.VESPER_URL||'http://127.0.0.1:4174';
const folder='review/work/'+(process.env.BOARD||'board');
const [width,height]=(process.env.SIZE||'960x540').split('x').map(Number);
const count=Number(process.env.SAMPLES||1),shutter=Number(process.env.SHUTTER||1/48);
let b=await browser();
try {
 let p=await b.newPage({viewport:{width,height}});
 p.on('console',m=>console.log(m.type(),m.text().slice(0,500)));p.on('pageerror',console.error);
 await p.goto(new URL('?review&scale=1',url).href);
 await p.waitForFunction(()=>window.vesper);
 await mkdir(folder,{recursive:true});
 let frames=[];
 for(let [idx,[t,title]] of takes.entries()){
  const end=takes[idx+1]?.[0]??80;
  for(let f of (process.env.MID?[.5]:[.02,.5,.98])) {
   let sec=t+(end-t)*f;
   const uri=await p.evaluate(([sec,count,shutter])=>{
    if(count>1)vesper.expose(sec,'tour',count,shutter);else vesper.seek(sec,'tour');
    return document.querySelector('canvas').toDataURL('image/jpeg',.936)
   },[sec,count,shutter]);
   let key=String(frames.length).padStart(2,'0');
   await writeFile(folder+'/'+key+'.jpg',Buffer.from(uri.split(',')[1],'base64'));
   frames.push([key,sec,title]);
  }
 }
 await writeFile(folder+'/cues.json',JSON.stringify(frames));
}finally{await b.close()}
