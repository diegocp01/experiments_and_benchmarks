// Full-resolution stills from the live renderer, without the control overlay.
import {browser} from './browser.mjs';
import {mkdir,writeFile} from 'node:fs/promises';
const base=process.env.VESPER_URL||'http://127.0.0.1:4174/';
const path='review/stills/';
const views=[
 ['Valley',66.39,[0,19,0,.61,-.093,76]],
 ['Firelight',5.82,'tour'],
 ['Breach',69.686,'tour'],
 ['Ramparts',63.161,[0,17,0,.578,.129,90]],
 ['Drawbridge',8.57,[24.3,10.72,15.3,.741,-.216,21.06]],
 ['Watch',19.973,'tour'],
 ['Council',23.93,[-4.46,14.326,14.598,-.28,.174,4.781]],
 ['Decree',27.33,[-4.265,14.401,14.418,-.198,.042,1.85]],
 ['Chapel',43.75,'tour'],
 ['Column',54.782,'tour'],
 ['Storm',69.113,[0,18.67,0,-.72,.18,88.5]]
];
const b=await browser();
try {
 const page=await b.newPage({viewport:{width:3840,height:2160},deviceScaleFactor:1});
 const errors=[];
 page.on('pageerror',e=>errors.push(e.message));
 page.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,800))});
 await page.goto(base+'?review&scale=1');
 await page.waitForFunction(()=>window.vesper,null,{timeout:60000});
 await mkdir(path,{recursive:true});
 for(const [name,t,pose] of views){
   const jpg=await page.evaluate(([t,pose])=>{
    vesper.seek(t,pose);
    return vesper.pipe.renderer.domElement.toDataURL('image/jpeg',.975).split(',')[1];
   },[t,pose]);
   if(errors.length)throw Error(errors.join(' '));
   const data=Buffer.from(jpg,'base64');
   if(data.length<180000)throw Error('Check image at '+t);
   await writeFile(path+name+'.jpg',data);console.log(name,data.length);
 }
}finally{await b.close()}
