// Throttle callbacks only in this isolated test page. Frame rates from
// this exercise do not represent a physical device.
import {browser} from './browser.mjs';
import {strict as assert} from 'node:assert';
import {mkdir,writeFile} from 'node:fs/promises';
const base=process.env.VESPER_URL||'http://127.0.0.1:4174/';
const b=await browser();
try{
 const p=await b.newPage({viewport:{width:1280,height:800},deviceScaleFactor:1.25});
 const errors=[];
 p.on('pageerror',err=>errors.push(err.message));
 p.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,800))});
 await p.addInitScript(()=>{
  const raf=window.requestAnimationFrame.bind(window);
  window.slowFrames=true;
  window.requestAnimationFrame=cb=>{
   if(!window.slowFrames)return raf(cb);
   const target=performance.now()+58;
   return raf(function wait(t){if(t<target)raf(wait);else cb(t)});
  };
 });
 await p.goto(base+'?test&tour');
 await p.waitForFunction(()=>window.vesper);
 await p.locator('#sound').click();
 const sample=()=>p.evaluate(()=>{
  const {dpr,steps,elapsed,memory}=vesper.info();
  const {renderer,camera}=vesper.pipe;
  const {ready,muted,time,offset}=vesper.sound.state;
  return {dpr,steps,elapsed,textures:memory.textures,
   size:[renderer.domElement.width,renderer.domElement.height],aspect:camera.aspect,
   audio:ready&&!muted,clock:ready?Math.abs(time-offset-elapsed):null};
 });
 const result=[await sample()];
 for(const expected of [1.025,.825,1.025,1.25]){
  await p.waitForFunction(v=>Math.abs(vesper.info().dpr-v)<.001,expected,{timeout:55000});
  const s=await sample();
  assert(s.elapsed>result.at(-1).elapsed&&s.steps>result.at(-1).steps);
  assert.equal(s.aspect,1.6);
  assert.equal(s.size[0],Math.round(expected*1280));
  assert.equal(s.size[1],Math.round(expected*800));
  if(result.length>=2)assert(s.audio&&s.clock<.18);
  result.push(s);console.log('Scale change',s);
  if(expected===.825)await p.evaluate(()=>{window.slowFrames=false});
 }
 assert.deepEqual(errors,[]);
 await mkdir('review/work',{recursive:true});
 await writeFile('review/work/pacing.json',JSON.stringify({result,errors},null,2));
}finally{await b.close()}
