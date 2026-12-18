// Actual in-game photographs for the view picker. This does not run at
// startup. Rebuild after the camera marks, light or stage dressing change.
import {writeFile} from 'node:fs/promises';
import {gallery} from '../src/vistas.js';
import {browser} from './browser.mjs';
const url=process.env.VESPER_URL||'http://127.0.0.1:4174/';
const samples=Number(process.env.SAMPLES||13);
const b=await browser();
try{
 const page=await b.newPage({viewport:{width:1080,height:608},deviceScaleFactor:1});
 const errors=[];
 page.on('pageerror',e=>errors.push(e.message));
 page.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,1500))});
 await page.goto(new URL('?review&scale=1',url).href);
 await page.waitForFunction(()=>window.vesper,null,{timeout:75000});
 const targets=process.argv.slice(2);
 const selected=targets.length?gallery.filter(row=>targets.includes(row[0])):gallery;
 const opening=!targets.length||targets.includes('--opening');
 if(!selected.length&&!opening)throw Error('Unknown camera');
 let bytes=0;
 for(const [id,,,sec] of selected){
  const data=await page.evaluate(([t,name,n])=>{
   const {pipe,expose}=window.vesper;
   expose(t,name,n,1/144);
   const c=document.createElement('canvas');
   c.width=360;c.height=203;
   const ctx=c.getContext('2d',{alpha:false});
   ctx.imageSmoothingQuality='high';
   ctx.drawImage(pipe.renderer.domElement,0,0,c.width,c.height);
   return c.toDataURL('image/jpeg',.911).split(',')[1];
  },[sec,id,samples]);
  if(errors.length)throw Error(errors.join('\n'));
  const jpg=Buffer.from(data,'base64');
  if(jpg.length<1428)throw Error('Black frame in '+id);
  await writeFile('assets/view-'+id+'.jpg',jpg);
  bytes+=jpg.length;
 }
 console.log(selected.length,'camera thumbnails,',Math.ceil(bytes/1024),'KiB');
 // Match the live start frame, including the wider lens on tall screens.
 if(opening)for(const [id,width,height] of [['landscape',1920,1080],['portrait',930,1860]]){
  await page.setViewportSize({width,height});
  await page.waitForFunction(w=>vesper.pipe.frame.width===w,width);
  const data=await page.evaluate(async n=>{
   await vesper.photograph(0,'home',n,1/160);
   return vesper.pipe.renderer.domElement.toDataURL('image/jpeg',.91).split(',')[1];
  },Math.max(samples,33));
  if(errors.length)throw Error(errors.join('\n'));
  const jpg=Buffer.from(data,'base64');
  if(jpg.length<35000)throw Error('Black opening frame in '+id);
  await writeFile('assets/view-'+id+'.jpg',jpg);
  console.log(width+'×'+height,id,Math.ceil(jpg.length/1024),'KiB');
 }
}finally{await b.close()}
