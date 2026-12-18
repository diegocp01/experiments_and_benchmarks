// Capture scene-linear radiance in the live renderer. No bloom, tone
// mapping, lens dirt, grading or player display transfer in the capture.
import {browser} from './browser.mjs';
import {stations,probeSize,lobes} from '../src/reflectance.js';
import {mkdir,open,readFile,writeFile,rename,stat} from 'node:fs/promises';
import {execFileSync} from 'node:child_process';
import {gzipSync} from 'node:zlib';
const url=process.env.VESPER_URL||'http://127.0.0.1:4174/';
const n=Number(process.env.EDGE||512),dir='review/work/radiance';
const rays=Number(process.env.SPEC_RAYS||2048);
const raw=dir+'/cubes.raw',filtered=dir+'/roughness.raw';
await mkdir(dir,{recursive:true});
if(!process.argv.includes('--filter')){
 const b=await browser();
 const file=await open(raw,'w');
 try{
  const page=await b.newPage({viewport:{width:n,height:n},deviceScaleFactor:1});
  const errors=[];
  page.on('pageerror',e=>{console.log(e.message);errors.push(e.message)});
  page.on('console',m=>{if(m.type()==='error'){console.error(m.text().slice(0,1400));errors.push(m.text())}});
  await page.goto(new URL('?review&scale=1&unpolished',url).href);
  await page.waitForFunction(()=>window.vesper,null,{timeout:120000});
  await page.evaluate(()=>{
   const {pipe}=vesper;
   vesper.seek(2.96,'home');
   const {camera}=pipe;
   // Reflections keep the permanent set. Omit skin, garments and the
   // horse mesh from the capture so a rider never sees their own ghost.
   for(const mesh of pipe.solids)if(mesh.material.defines.PEOPLE)mesh.visible=false;
   camera.fov=90;camera.aspect=1;camera.near=.067;camera.far=550;camera.updateProjectionMatrix();
   pipe.raw=true;
  });
  for(const [name,x,y,z] of stations){
   let peak=0,total=0;
   for(let axis=0;axis<6;axis++){
    const [data,max,mean]=await page.evaluate(([n,axis,x,y,z])=>{
     const {pipe}=vesper;
     const {camera:cam,renderer,frame}=pipe;
     const dir=[[1,0,0],[-1,0,0],[0,1,0],[0,-1,0],[0,0,1],[0,0,-1]][axis];
     if(axis===2||axis===3)cam.up.set(0,0,axis===2?-1:1);else cam.up.set(0,1,0);
     cam.position.set(x,y,z);cam.lookAt(x+dir[0],y+dir[1],z+dir[2]);
     cam.updateMatrixWorld();
     pipe.draw(2.96,true);
     renderer.setRenderTarget(frame);
     const gl=renderer.getContext(),px=new Float32Array(n*n*4);
     gl.readPixels(0,0,n,n,gl.RGBA,gl.FLOAT,px);
     if(gl.getError()!==gl.NO_ERROR)throw Error('Floating point framebuffer readback failed');
     let sum=0,peak=0;
     for(let i=0;i<px.length;i+=4){
      for(let c=0;c<3;c++){
       const k=i+c;
       if(!Number.isFinite(px[k]))throw Error('Nonfinite irradiance');
       sum+=px[k];peak=Math.max(peak,px[k]);
      }
     }
     const data=new Uint8Array(px.buffer);
     return [data.toBase64(),peak,sum/(3*n*n)];
    },[n,axis,x,y,z]);
    if(errors.length)throw Error(errors[0]);
    total+=mean;
    peak=Math.max(peak,max);
    await file.writeFile(Buffer.from(data,'base64'));
   }
   console.log(name,'mean',(total/6).toFixed(4),'brightest',peak.toFixed(3));
   if(!(total>.0001&&peak>.008))throw Error('Empty capture at '+name);
  }
 }finally{await file.close();await b.close()}
}
if((await stat(raw)).size!==n*n*6*stations.length*16)throw Error('One or more cube faces are missing');
if(process.argv.includes('--capture'))process.exit(0);
execFileSync(process.env.CXX||'c++',['-std=c++17','-O3','-pthread','tools/reflections.cpp','-o',dir+'/prefilter'],{stdio:'inherit'});
execFileSync(dir+'/prefilter',[raw,filtered,n,probeSize,stations.length,lobes,rays].map(String),{stdio:'inherit'});
const data=await readFile(filtered);
if(data.length!==stations.length*lobes*probeSize**2*4)throw Error('Incomplete roughness levels');
const packed=gzipSync(data,{level:8});
await writeFile(dir+'/probes.bin.gz',packed);
await rename(dir+'/probes.bin.gz','assets/probes.bin.gz');
console.log('Saved',packed.length,'bytes');
