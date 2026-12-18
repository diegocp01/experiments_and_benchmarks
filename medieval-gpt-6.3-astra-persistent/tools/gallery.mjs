// Export the exact camera marks shown in the selector at their thumbnail
// times. No interface, time counter or post-capture image filter.
import {mkdir} from 'node:fs/promises';
import {gallery} from '../src/vistas.js';
import {camera,replace,resolution,sourceDigest} from './capture.mjs';
const [width,height]=resolution(process.env.SIZE||'3840x2160');
const count=Number(process.env.SAMPLES||121);
if(!Number.isInteger(count)||count<1||count>256)throw Error('SAMPLES must be an integer between 1 and 256');
const dir=process.env.DEST||'review/nightfall';
const args=process.argv.slice(2);
const names=args.length?new Set(args):null;
if(names)for(const id of names)if(!gallery.some(g=>g[0]===id))throw Error('No view '+id);
const digest=await sourceDigest();
await mkdir(dir,{recursive:true});
const v=await camera({width,height}),list=[];
try{
 for(let [id,name,,sec] of gallery){
  if(names&&!names.has(id))continue;
  // The gallery freezes faces. A little movement in the fabric, fire
  // and trailing hooves keeps the fast views readable as photographs.
  const shutter=Number(process.env.SHUTTER??(['rider','cavalry','anvil','breach','mortars','flight','parapet'].includes(id)?1/290:1/180));
  const {buffer,log,ms}=await v.shoot(sec,id,count,shutter,'jpeg');
  await replace(dir+'/'+id+'.jpg',buffer);
  list.push({id,name,sec,shutter,pose:log[4],lens:log[5],sha256:log[6]});
  console.log(id,Math.round(buffer.length/1024)+' KiB',ms+' ms');
 }
 if(digest!==await sourceDigest())throw Error('Source changed during gallery export');
 if(!names)await replace(dir+'/index.json',JSON.stringify({width,height,count,accumulatorBits:v.report.accumulatorBits,digest,list},null,2));
}finally{await v.close()}
if(!names)await import('./contact.mjs');
