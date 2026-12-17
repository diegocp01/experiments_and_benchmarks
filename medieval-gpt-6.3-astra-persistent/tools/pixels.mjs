// Sample the same timeline on both sides of a renderer change. The reference
// lives only in review/work and is specific to the device that generated it.
import {browser} from './browser.mjs';
import {mkdir,writeFile,readFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {takes} from '../src/direction.js';
import assert from 'node:assert/strict';
const base=process.env.VESPER_URL||'http://127.0.0.1:4174/';
const file='review/work/pixel-reference.json';
const reference=process.argv.includes('--save');
const before=reference?null:JSON.parse(await readFile(file,'utf8'));
const b=await browser(),errors=[];
try{
 const p=await b.newPage({viewport:{width:640,height:400}});
 p.on('pageerror',e=>errors.push(e.message));
 p.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,500))});
 await p.goto(base+'?review&scale=1');
 await p.waitForFunction(()=>window.vesper);
 const views=await p.evaluate(()=>vesper.views);
 const samples=takes.map(([t,name],i)=>[name,(t+(takes[i+1]?.[0]??80))/2,'tour']);
 for(let name of ['council','supper','craft','cells','passage','tunnel','stair','chapel','sleep','forge','kitchen','stable','store','home','ward','camp','fire']){
  for(let i=0;i<8;i++){
   const pose=views[name].slice();pose[3]+=i*Math.PI/4;
   samples.push([name+'-'+i,3.23+i*9.67,pose]);
  }
 }
 const data={},changed=[];
 let saved=0;
 for(const [name,t,pose] of samples){
  const [uri,n]=await p.evaluate(([t,pose])=>{
   const s=vesper.seek(t,pose);
   return [vesper.pipe.renderer.domElement.toDataURL(),s.render.triangles];
  },[t,pose]);
  const hash=createHash('sha256').update(uri).digest('hex');
  data[name]={hash,n};
  if(!reference){
   if(hash!==before[name].hash)changed.push(name);
   saved+=before[name].n-n;
  }
 }
 if(reference){
  await mkdir('review/work',{recursive:true});
  await writeFile(file,JSON.stringify(data));
 }
 console.log({samples:samples.length,reference,changed,errors,saved});
 assert.deepEqual(errors,[]);
 assert.deepEqual(changed,[]);
} finally {await b.close()}
