// The live shader pipeline renders each ray in scene-linear space. Only the
// fully exposed, graded image crosses from the browser to the file writer.
import {browser} from './browser.mjs';
import {readFile,readdir,rename,writeFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {flashAt} from '../src/score.js';
import {tour} from '../src/direction.js';
import {loop,mod} from '../src/math.js';

export const sha=buffer=>createHash('sha256').update(buffer).digest('hex');
export async function replace(path,buffer){
 const tmp=path+'.part-'+process.pid;
 await writeFile(tmp,buffer);
 await rename(tmp,path);
}

export function resolution(value){
 if(!/^\d+x\d+$/.test(value))throw Error('Expected WIDTHxHEIGHT');
 const size=value.split('x').map(Number);
 if(!size.every(q=>q>=128&&q<=8192&&q%2===0))throw Error('Pixel dimensions must be even and in range');
 return size;
}

// A re-run reuses only matching plates. Never mix frames from different
// camera paths, light bakes or versions of the actor rigs in one film.
export async function sourceDigest(){
 const hash=createHash('sha256');
 for(const folder of ['src','assets','vendor','audio']){
  for(const name of (await readdir(folder)).sort()){
   if(name.startsWith('.')||name.startsWith('view-')||name.endsWith('.css'))continue;
   const path=folder+'/'+name;
   hash.update(path+'\0');
   hash.update(await readFile(path));
  }
 }
 return hash.digest('hex');
}

export async function camera({width,height,args=''}) {
 const root=process.env.VESPER_URL||'http://127.0.0.1:4174/';
 const b=await browser();
 try {
  const p=await b.newPage({viewport:{width,height},deviceScaleFactor:1,acceptDownloads:true});
  const errors=[];
  p.on('pageerror',e=>errors.push(e.message));
  p.on('console',m=>{
   if(m.type()==='error')errors.push(m.text().slice(0,1400));
   if(m.type()==='warning'){
    console.warn(m.text().slice(0,320));
    if(/context_lost|context lost/i.test(m.text()))errors.push(m.text());
   }
  });
  p.on('response',r=>{if(r.status()>=400)errors.push(r.status()+' '+r.url())});
  const check=()=>{if(errors.length)throw Error(errors.join('\n').slice(0,2400))};
  await p.goto(new URL('?review&scale=1&'+args,root).href);
  await p.waitForFunction(()=>window.vesper||document.body.innerText.includes('WebGL 2'),undefined,{timeout:120000});
  check();
  const report=await p.evaluate(()=>{
   const {renderer,hdr,film}=vesper.pipe,gl=renderer.getContext();
   return {ready:vesper.info().ready,people:vesper.info().people,accumulatorBits:vesper.pipe.post.accumulatorBits,size:[gl.drawingBufferWidth,gl.drawingBufferHeight],hdr,film,
    driver:gl.getParameter(gl.getExtension('WEBGL_debug_renderer_info')?.UNMASKED_RENDERER_WEBGL??gl.RENDERER)};
  });
  console.log('Capture ready',b.version(),report);
  if(process.env.REQUIRE_FP32==='1'&&report.accumulatorBits!==32)throw Error('32-bit film accumulation unavailable');
  if(!report.hdr||!report.film||report.size[0]!==width||report.size[1]!==height)throw Error('Full HDR render at target resolution unavailable');
  async function shoot(sec,view,count,shutter,type='png',next=null){
   const t=mod(sec,loop);
   const start=performance.now();
   // Large PNGs arrive as files instead of base64 strings so neither
   // process holds a string copy of the frame during transfer.
   const direct=type==='png'&&process.env.CAPTURE_TEXT!=='1';
   const transfer=direct?p.waitForEvent('download',{timeout:count<=17?22000:90000}).catch(()=>null):null;
   const result=await p.evaluate(async({t,view,count,shutter,type,direct,next})=>{
    // The previous call has finished reading its file. Retain the URL
    // until this point even if a big scene stalls the browser temporarily.
    if(window.vesperPNG){
     URL.revokeObjectURL(window.vesperPNG.url);
     window.vesperPNG=null;
    }
    const pipe=vesper.pipe,gl=pipe.renderer.getContext();
    const c=pipe.renderer.domElement;
    const queued=window.vesperExposure;
    window.vesperExposure=null;
    let data;
    if(queued){
     const completed=await queued.task;
     if(completed.error)throw Error(completed.error);
     if(queued.t===t&&queued.view===view&&queued.count===count&&queued.shutter===shutter)
      data=completed;
    }
    if(!data)data=await vesper.photograph(t,view,count,shutter);
    if(gl.isContextLost()||gl.getError()!==gl.NO_ERROR)throw Error('WebGL draw failure');
    const meta={triangles:data.render.triangles,flash:pipe.u.flash.value,time:pipe.u.time.value,
     cam:vesper.orbit.state.slice(),lens:[pipe.camera.fov,pipe.camera.userData.fStop,vesper.orbit.focusDistance]};
    // toBlob snapshots the bitmap synchronously. While its PNG is compressed
    // and transferred, expose one more frame into the preserved WebGL canvas.
    const snapshot=new Promise(done=>c.toBlob(done,'image/'+type,.986));
    if(next)window.vesperExposure={...next,task:vesper.photograph(next.t,next.view,next.count,next.shutter)
     .catch(e=>({error:e.message||String(e)}))};
    const blob=await snapshot;
    if(gl.isContextLost()||!blob||blob.type!=='image/'+type)throw Error('Cannot encode '+type);
    let content;
    if(direct){
     const a=document.createElement('a');
     a.href=URL.createObjectURL(blob);a.download='frame.png';
     window.vesperPNG={blob,url:a.href};
     a.click();
    }else{
     const bytes=new Uint8Array(await blob.arrayBuffer());
     if(bytes.toBase64)content=bytes.toBase64();
     else{
      let bin='';
      for(let i=0;i<bytes.length;i+=8192)bin+=String.fromCharCode(...bytes.subarray(i,i+8192));
      content=btoa(bin);
     }
    }
    return {...meta,content};
   },{t,view,count,shutter,type,direct,next});
   check();
   const {triangles,flash,time,cam,lens}=result;
   if(!cam.every(Number.isFinite)||triangles<=1000||Math.abs(time-t)>1.e-7||Math.abs(.617*flashAt(t)-flash)>1.e-5)throw Error('Scene cue drift at '+t);
   if(view==='tour'&&tour(t).slice(0,5).some((x,j)=>Math.abs(x-cam[j])>1.e-6))throw Error('Director drift at '+t);
   const file=await transfer;
   let buffer;
   if(direct){
    try{
     if(!file)throw Error('No PNG arrived from the browser');
     buffer=await readFile(await file.path());
    }catch(error){
     // Keep the exact same exposure even if Chrome cancels its file write.
     console.warn('Recovering PNG from the retained browser blob at',t,error.message);
     buffer=Buffer.from(await p.evaluate(async()=>{
      const bytes=new Uint8Array(await window.vesperPNG.blob.arrayBuffer());
      if(bytes.toBase64)return bytes.toBase64();
      let s='';
      for(let i=0;i<bytes.length;i+=8192)s+=String.fromCharCode(...bytes.subarray(i,i+8192));
      return btoa(s);
     }),'base64');
    }finally{if(file)await file.delete().catch(()=>{})}
   }else buffer=Buffer.from(result.content,'base64');
   if(buffer.length<Math.max(1000,width*height*(type==='png'?.238:.026)))throw Error('Empty frame at '+t);
   if(type==='png'&&(buffer.readUInt32BE(0)!==0x89504e47||buffer.readUInt32BE(16)!==width||buffer.readUInt32BE(20)!==height))throw Error('Bad PNG at '+t);
   if(type==='jpeg'&&buffer.readUInt16BE(0)!==0xffd8)throw Error('Bad JPEG at '+t);
   return {buffer,log:[triangles,flash,buffer.length,time,cam,lens,sha(buffer)],ms:Math.round(performance.now()-start)};
  }
  return {p,shoot,report,check,close:()=>b.close()};
 }catch(err){await b.close();throw err}
}
