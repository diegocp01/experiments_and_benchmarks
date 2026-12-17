import {browser} from './browser.mjs';
import {takes} from '../src/direction.js';
import {writeFile,mkdir} from 'node:fs/promises';
const url=process.env.VESPER_URL||'http://127.0.0.1:4174';
let b=await browser();
try {
 let p=await b.newPage({viewport:{width:960,height:540}});
 p.on('console',m=>console.log(m.type(),m.text().slice(0,500)));p.on('pageerror',console.error);
 await p.goto(new URL('?review',url).href);
 await p.waitForFunction(()=>window.vesper);
 await mkdir('review/work/board',{recursive:true});
 let frames=[];
 for(let [idx,[t,title]] of takes.entries()){
  const end=takes[idx+1]?.[0]??80;
  for(let f of [.02,.5,.98]) {
   let sec=t+(end-t)*f;
   const uri=await p.evaluate(sec=>{
    vesper.seek(sec,'tour');return document.querySelector('canvas').toDataURL('image/jpeg',.936)
   },sec);
   let key=String(frames.length).padStart(2,'0');
   await writeFile('review/work/board/'+key+'.jpg',Buffer.from(uri.split(',')[1],'base64'));
   frames.push([key,sec,title]);
  }
 }
 await writeFile('review/work/board/cues.json',JSON.stringify(frames));
}finally{await b.close()}
