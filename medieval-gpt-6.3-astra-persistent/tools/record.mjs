// Each plate is a complete linear HDR shutter exposure. Restarting this
// script after an interruption validates existing plates and resumes.
// FRAMES=0,440-447 captures only those frames. Omit it to mix and encode.
import {mkdir,readFile,stat,statfs,copyFile} from 'node:fs/promises';
import {execFileSync} from 'node:child_process';
import {encode} from './encode.mjs';
import {dirname,extname,join} from 'node:path';
import {camera,replace,resolution,sha,sourceDigest} from './capture.mjs';
import {audioFrom} from './export-audio.mjs';
import {takes} from '../src/direction.js';
import {loop,mod} from '../src/math.js';
import {shutterAngle} from '../src/optics.js';

const out=process.argv[2]||'review/Vesper-Keep-Nightfall.mp4';
const fps=Number(process.env.FPS||24);
const [width,height]=resolution(process.env.SIZE||'3840x2160');
const [fw,fh]=resolution(process.env.OUTPUT_SIZE||width+'x'+height);
const count=Number(process.env.SAMPLES||121);
// A time budget may change sample density at a cut, never frame size,
// duration or exposure. Store the actual count with every saved plate.
const finish=process.env.PLATES_BY?Date.parse(process.env.PLATES_BY):0;
if(!Number.isFinite(finish))throw Error('PLATES_BY must be an ISO date with time zone');
let density=count,speed=0,pipeline=process.env.PIPELINE==='1';
const shutter=process.env.SHUTTER===undefined?null:Number(process.env.SHUTTER);
if(shutter!==null&&(!Number.isFinite(shutter)||shutter<0||shutter>1))throw Error('SHUTTER must be a duration in seconds between 0 and 1');
if(!Number.isInteger(count)||count<1||count>256)throw Error('SAMPLES must be an integer between 1 and 256');
const args=process.env.ARGS||'';
if(!Number.isInteger(fps)||fps<12||fps>120||width*fh!==fw*height||extname(out)!=='.mp4')throw Error('Invalid frame rate, aspect ratio or file extension');
const frames=fps*loop;
const partial=!!process.env.FRAMES;
const wanted=new Set();
for(const part of (process.env.FRAMES||'0-'+(frames-1)).split(',')){
 if(!/^\d+(-\d+)?$/.test(part))throw Error('Use FRAMES=0,350-425');
 const [lo,hi=lo]=part.split('-').map(Number);
 if(lo<0||lo>hi||hi>=frames)throw Error('Frame outside of movie');
 for(let i=lo;i<=hi;i++)wanted.add(i);
}
// Optional local safeguard for a long unattended render. A stopped
// job keeps every verified plate and can be resumed by the same command.
const reserve=Number(process.env.MAC_BATTERY_RESERVE||0);
function powerCheck(){
 if(!reserve||process.platform!=='darwin')return;
 const report=execFileSync('/usr/bin/pmset',['-g','batt'],{encoding:'utf8'});
 const left=Number(report.match(/(\d+)%/)?.[1]??100);
 if(left<=reserve&&/discharging|Battery Power/i.test(report))
  throw Error('Battery at '+left+'%, saving the completed frames for resume on AC power');
}
const start=performance.now();
const recipe={width,height,fps,count,shutter,args,fp32:process.env.REQUIRE_FP32==='1',source:await sourceDigest()};
if(finish)recipe.budgeted=true;
const key=sha(JSON.stringify(recipe)).slice(0,16);
const cache=join('review/work/plates',key);
const name=i=>join(cache,String(i).padStart(5,'0'));
const elapsed=()=>Math.round((performance.now()-start)/1000);
await mkdir(cache,{recursive:true});
await mkdir(dirname(out),{recursive:true});
console.log('Cache',cache,recipe);
await replace(join(cache,'recipe.json'),JSON.stringify(recipe,null,2));
const log=[],mix=join(cache,'mix.wav'),cuePath=join(cache,'cues.json');
let cam,cues,todo=0;
const get=async()=>cam??=await camera(recipe);
async function local(i){
 try{
  const entry=JSON.parse(await readFile(name(i)+'.json','utf8'));
  const png=await readFile(name(i)+'.png');
  if(entry[0]===i&&entry[3]===png.length&&png.length>width*height*.238&&entry[7]===sha(png)&&entry[8]===(shutter??(shutterAngle(i/fps)/(360*fps))))return entry;
 }catch(e){if(e.code!=='ENOENT'&&!(e instanceof SyntaxError))throw e}
}
try{
 for(const i of wanted){
  const t=i/fps,duration=shutter??(shutterAngle(t)/(360*fps));
  const prev=await local(i);
  if(prev){log.push(prev);if(finish)density=prev[9]||count;continue}
  if(todo%12===0){
   powerCheck();
   const {bavail,bsize}=await statfs(cache);
   if(bavail*bsize<4*1024**3)throw Error('Less than 4 GiB free, keeping completed plates for a later resume');
  }
  const stage=takes.findLast(s=>s[0]<=t);
  const firstInShot=Math.ceil(stage[0]*fps)===i;
  if(finish&&speed&&todo>=8){
   const msLeft=(finish-Date.now())/(frames-i);
   const ideal=Math.max(4,Math.min(17,1+2*Math.round(((msLeft-(pipeline?108:285))/speed-1)/2)));
   // Change the number of aperture points at scene cuts. If the GPU
   // slows appreciably, we can also recover during a long tracking shot.
   if(firstInShot||todo===8&&ideal<density||(i%24===0&&ideal<=density-2&&speed*density>msLeft*1.14))density=ideal;
  }
  for(let attempt=1;;attempt++){
   try{
    const v=await get(),nt=(i+1)/fps;
    const ahead=pipeline&&wanted.has(i+1)&&takes.findLast(s=>s[0]<=nt)===stage?
     {t:mod(nt,loop),view:'tour',count:density,shutter:shutter??(shutterAngle(nt)/(360*fps))}:null;
    const reference=!todo&&ahead?await v.shoot(t,'tour',density,duration):null;
    let plate=await v.shoot(t,'tour',density,duration,'png',ahead);
    if(reference){
     if(reference.log[6]!==plate.log[6]){
      console.warn('Snapshot mismatch. Reverting to serial transfer.');
      pipeline=false;plate=reference;
     }else console.log('Pipelined PNG matches the serial exposure by SHA-256');
    }
    const {buffer,log:row,ms}=plate;
    await replace(name(i)+'.png',buffer);
    const entry=[i,...row,duration];
    if(finish){
     entry.push(density);
     const cost=Math.max(28,(ms-(pipeline?90:250))/density);
     speed=speed?speed*.923+.077*Math.min(2.5*speed,cost):cost;
    }
    await replace(name(i)+'.json',JSON.stringify(entry));
    log.push(entry);
    if(partial||todo<9||!(i%6)||firstInShot)
     console.log('Frame',i,'of',frames,'·',stage[1],'·',density+' samples',ms+' ms',Math.round(buffer.length/1024)+' KiB','·',elapsed()+' s elapsed');
    todo++;break;
   }catch(e){
    if(attempt>=3||e.code==='ENOSPC')throw e;
    console.warn('Retrying frame',i,e.message);
    if(e.message.includes('No PNG arrived'))process.env.CAPTURE_TEXT='1';
    if(attempt>1)pipeline=false;
    await cam?.close();cam=null;
    if((await sourceDigest())!==recipe.source)throw Error('Scene changed, run again with the updated sources');
   }
  }
 }
 if(!partial){
  if((await sourceDigest())!==recipe.source)throw Error('Scene changed during capture');
  const {p,check}=await get();
  cues=await p.evaluate(async()=>{
   const {bells,shots,storms}=await import('/src/score.js');
   return {bells,shots,storms};
  });
  await audioFrom(p);check();
  await copyFile('review/work/mix.wav',mix);
  await replace(cuePath,JSON.stringify(cues));
 }
}finally{await cam?.close()}
if(partial){
 console.log(wanted.size,'frames checked,',todo,'new in',elapsed(),'seconds');
}else{
 if(log.length!==frames)throw Error('Incomplete plate sequence');
 const cutList=takes.map(([time,name])=>[Math.ceil(time*fps),name]);
 powerCheck();
 const {marks,quality}=await encode({out,cache,cutList,frames,fps,fw,fh});
 const record=JSON.stringify({out,cache,frames,...recipe,fw,fh,log,cutList,cues,marks,quality});
 await replace(join(cache,'capture.json'),record);
 await replace('review/work/capture.json',record);
 console.log('Completed',out,(await stat(out)).size,'bytes in',elapsed(),'seconds');
}
