// Save a short run of the actual directorial camera at specified times.
import {browser} from './browser.mjs';
import {writeFile,mkdir} from 'node:fs/promises';
const url=process.env.VESPER_URL||'http://127.0.0.1:4174/';
const [width,height]=process.env.SIZE?.split('x').map(Number)||[1000,563];
const b=await browser();
try{
 const p=await b.newPage({viewport:{width,height}});
 p.on('pageerror',console.error);
 p.on('console',m=>{if(m.type()==='error')console.log(m.text().slice(0,800))});
 await p.goto(new URL('?review&scale=1&'+(process.env.ARGS||''),url).href);
 await p.waitForFunction(()=>window.vesper||document.getElementById('veil')?.textContent.includes('required'));
 if(!await p.evaluate(()=>!!window.vesper))throw Error('Scene failed to start');
 await mkdir('review/work',{recursive:true});
 for(const item of process.argv.slice(2)){
  const [name,t,n,dt,pose]=item.split(':');
  for(let i=0;i<Number(n);i++){
   const uri=await p.evaluate(({sec,view})=>{
    vesper.seek(sec,view);
    return document.querySelector('canvas').toDataURL('image/jpeg',.958)
   },{sec:Number(t)+Number(dt)*i,view:pose?pose.split(',').map(Number):'tour'});
   await writeFile('review/work/'+name+i+'.jpg',Buffer.from(uri.split(',')[1],'base64'));
  }
 }
}finally{await b.close()}
