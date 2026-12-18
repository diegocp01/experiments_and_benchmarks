// Compare identical camera and animation states with and without the room
// visibility pass. Save any visible difference, including a cropped limb.
import {browser} from './browser.mjs';
import {mkdir,writeFile} from 'node:fs/promises';
import {takes} from '../src/direction.js';
import {gallery,highlight} from '../src/vistas.js';
const base=process.env.VESPER_URL||'http://127.0.0.1:4174/';
const dir='review/work/'+(process.env.REPORT||'occlusion');
await mkdir(dir,{recursive:true});
const b=await browser();
try{
 const p=await b.newPage({viewport:{width:768,height:432},deviceScaleFactor:1});
 p.on('pageerror',console.error);
 p.on('console',m=>{if(m.type()==='error')console.error(m.text().slice(0,1000))});
 await p.goto(base+'?review&scale=1&live');
 await p.waitForFunction(()=>window.vesper);
 const views=await p.evaluate(()=>Object.keys(vesper.views));
 const times=[];
 const n=Number(process.env.RATE||6);
 for(let [i,[t,name]] of takes.entries()){
  const length=(takes[i+1]?.[0]||80)-t;
  for(let j=0;j<n;j++)times.push([t+length*(j+.5)/n,'tour',name]);
 }
 for(let name of views)times.push([28,name,name],[58,name,name]);
 for(const [id,,,t] of gallery){
  times.push([t,id,id]);
  const cue=highlight(id);
  if(cue)times.push([cue[1],id,id]);
 }
 // Cover the entire stair route. As the camera clears the roof, several
 // rooms can become visible behind the runner in a single frame.
 for(let i=0;i<80;i++)times.push([i*.25,'spiral','spiral']);
 const series=[];
 for(let [index,tag] of times.entries()){
  if(process.env.ONLY&&!process.env.ONLY.split(',').includes(String(tag[2])))continue;
  const result=await p.evaluate(([t,view,,layer])=>{
   vesper.pipe.checkPart=layer;
   const {renderer}=vesper.pipe;
   const gl=renderer.getContext(),canvas=gl.canvas,W=canvas.width,H=canvas.height;
   function shot(raw){
    vesper.pipe.raw=raw;
    const result=vesper.seek(t,view);
    const px=new Uint8Array(W*H*4);
    gl.readPixels(0,0,W,H,gl.RGBA,gl.UNSIGNED_BYTE,px);
    return {px,triangles:result.render.triangles};
   }
   // The first draw must be the optimized one. Otherwise the reference
   // warms the light cache at the exact time under test, masking stale tiles.
   const b=shot(false),a=shot(true);let max=0,count=0,sum=0;
   for(let i=0;i<a.px.length;i+=4){
    let d=0;
    for(let j=0;j<3;j++)d=Math.max(d,Math.abs(a.px[i+j]-b.px[i+j]));
    if(d>4)count++;
    sum+=d;max=Math.max(max,d);
   }
   const stats={count,max,avg:sum/(W*H),before:a.triangles,after:b.triangles};
   if(count>7){
    const cv=document.createElement('canvas');cv.width=W*3;cv.height=H;
    const c=cv.getContext('2d');
    function paste(px,x){
     const bytes=new Uint8ClampedArray(px.length);
     for(let y=0;y<H;y++)bytes.set(px.subarray(4*W*y,4*W*(y+1)),4*W*(H-y-1));
     c.putImageData(new ImageData(bytes,W,H),x,0);
    }
    paste(a.px,0);paste(b.px,W);
    for(let i=0;i<a.px.length;i++)a.px[i]=i%4===3?255:Math.min(255,Math.abs(a.px[i]-b.px[i])*5);
    paste(a.px,2*W);
    stats.image=cv.toDataURL('image/jpeg',.951).split(',')[1];
   }
   return stats;
  },[...tag,process.env.PART]);
  if(result.image){
   await writeFile(dir+'/'+index+'.jpg',Buffer.from(result.image,'base64'));delete result.image;
  }
  series.push({index,tag,...result});
 }
 await writeFile(dir+'/report.json',JSON.stringify(series,null,1));
 const fail=series.filter(s=>s.count>7);
 console.log(series.length,'poses,',fail.length,'visible differences.',Math.round(series.reduce((s,q)=>s+q.before-q.after,0)/series.length),'culled triangles per pose');
 console.table(fail.sort((a,b)=>b.count-a.count).slice(0,12).map(({index,tag,count,max})=>({index,view:tag[2],t:+tag[0].toFixed(3),count,max})));
 if(fail.length)process.exitCode=1;
}finally {await b.close()}

