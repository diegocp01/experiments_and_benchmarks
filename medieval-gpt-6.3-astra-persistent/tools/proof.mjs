// Contact proofs at identical lens, seed and time for renderer iterations.
import {browser} from './browser.mjs';
import {mkdir,writeFile} from 'node:fs/promises';
const base=process.env.VESPER_URL||'http://127.0.0.1:4174/';
const folder='review/work/'+(process.env.TAKE||'proof');
const [width,height]=(process.env.SIZE||'1440x810').split('x').map(Number);
const frames={
  dawn:[0,'home'], front:[66.39,[0,19,0,.61,-.093,76]],
  draw:[8.57,[24.3,10.72,15.3,.741,-.216,21.06]],
  watch:[19.973], bench:[23.93,[-4.46,14.326,14.598,-.28,.174,4.781]],
  decree:[27.33,[-4.265,14.401,14.418,-.198,.042,1.85]],
  cove:[43.75], riders:[54.782], flame:[5.82], surge:[69.113,[0,18.67,0,-.72,.18,88.5]],
  breach:[69.686], town:[15.6,'ward'], banks:[63.161,[0,17,0,.578,.129,90]],
  kitchen:[30.95], forge:[34], cellar:[39], bell:[45.81], dream:[47.8], saloon:[29], stable:[36.8]
};
const b=await browser();
try{
 const page=await b.newPage({viewport:{width,height},deviceScaleFactor:1});
 const errors=[];
 page.on('pageerror',e=>{console.log(e);errors.push(e.message)});
 page.on('console',m=>{if(['warning','error'].includes(m.type()))console.log(m.type(),m.text().slice(0,3600));if(m.type()==='error')errors.push(m.text().slice(0,400))});
 page.on('response',r=>{if(r.status()>=400)console.warn(r.status(),r.url())});
 await page.goto(base+'?review&scale=1&'+(process.env.ARGS||''));
 await page.waitForFunction(()=>window.vesper||document.body.textContent.includes('required'),null,{timeout:240000});
 if(errors.length)throw Error(errors.join(' '));
 console.log('Startup, ms',await page.evaluate(()=>vesper.info().ready));
 await mkdir(folder,{recursive:true});
 for(let key of process.argv.slice(2).length?process.argv.slice(2):Object.keys(frames)){
  const [name,when,location]=key.split(':');
  const [t,pose='tour']=frames[key]||[+when||0,location?.includes(',')?location.split(',').map(Number):location||'tour'];
  const start=performance.now();
  const [jpg,n]=await page.evaluate(([t,pose,count,shutter])=>{
   if(typeof pose==='string'&&pose.startsWith('@')){
    const [role,j='0',r='.57',yaw='.28',pitch='.03',style]=pose.slice(1).split('/');
    vesper.seek(t,'tour');
    const w=vesper.world;
    const a=w.cast.filter(k=>k.role===role&&(!style||style==='side'||style==='back'||k.style===style))[Number(j)];
    if(!a)throw Error('No actor for '+pose);
    const body=style==='side'||style==='back';
    const id=a.id*192+(body?0:2)*12;const m=w.transforms.slice(id,id+12);
    const target=i=>m[4*i+3]+m[4*i+1]*(body?.182:.139)+m[4*i+2]*(body?.005:.061);
    const angle=Math.atan2(m[2],m[10]),elevation=Math.asin(m[6]/a.size);
    pose=[target(0),target(1),target(2),angle+Number(yaw),elevation+Number(pitch),Number(r)];
   }
   const info=count>1?vesper.expose(t,pose,count,shutter):vesper.seek(t,pose);
   return [vesper.pipe.renderer.domElement.toDataURL('image/jpeg',.976).split(',')[1],info.render.triangles];
  },[t,pose,Number(process.env.SAMPLES||1),Number(process.env.SHUTTER||0)]);
  if(errors.length)throw Error(errors.join(' '));
  await writeFile(folder+'/'+name+'.jpg',Buffer.from(jpg,'base64')); console.log(name,n,Math.round(performance.now()-start)+'ms');
 }
}finally{await b.close()}
