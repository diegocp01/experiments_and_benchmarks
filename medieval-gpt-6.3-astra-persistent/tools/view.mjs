import {browser} from './browser.mjs';
import {writeFile,mkdir} from 'node:fs/promises';
const url=process.env.VESPER_URL||'http://127.0.0.1:4174';
let [width,height]=process.env.SIZE?.split('x').map(Number)||[1600,1000];
const b=await browser();
let errors=0;
try {
const p=await b.newPage({viewport:{width,height},deviceScaleFactor:1});
p.on('pageerror',e=>{errors++;console.error(e)});
p.on('console',msg=>{if(msg.type()==='error')errors++;console.log(msg.type(),msg.text().slice(0,12000))});
await p.goto(new URL('?review&'+(process.env.ARGS||''),url).href);
await p.waitForFunction(()=>window.vesper||document.getElementById('veil')?.textContent.includes('required'),null,{timeout:30000});
console.log(await p.evaluate(()=>window.vesper.info()));
await mkdir('review/work',{recursive:true});
for(const item of (process.argv.length>2?process.argv.slice(2):['home'])){
 const [key,t='1',cam]=item.split(':');
 const [uri,info]=await p.evaluate(({v,t})=>{
   if(typeof v==='string'&&v!=='tour'&&!Object.hasOwn(vesper.views,v))throw Error('Unrecognised view '+v);
   if(!Number.isFinite(t)||(Array.isArray(v)&&(v.length!==6||!v.every(Number.isFinite))))throw Error('Invalid time or camera');
   let info=window.vesper.seek(t,v);
   return [document.querySelector('canvas').toDataURL('image/png'),info.render];
 },{v:cam?cam.split(',').map(Number):key,t:parseFloat(t)});
 await writeFile('review/work/'+key+'.png',Buffer.from(uri.split(',')[1],'base64'));
 console.log(key,info);
}
} finally {await b.close()}
if(errors)process.exitCode=1;
