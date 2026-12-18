// GPU command buffers can overlap across timer queries on tile renderers.
// Measure wall time for a complete batch, including a readback fence, and
// compare otherwise identical draws with one part of the scene hidden.
import {browser} from './browser.mjs';
import {mkdir,writeFile} from 'node:fs/promises';
const base=process.env.VESPER_URL||'http://127.0.0.1:4174/';
const b=await browser();
const width=Number(process.env.W||1920),height=Number(process.env.H||1080);
try{
 const p=await b.newPage({viewport:{width,height}});
 p.on('pageerror',console.error);
 p.on('console',m=>{if(m.type()==='error')console.error(m.text().slice(0,250))});
 await p.goto(base+'?review&scale=1&live');
 await p.waitForFunction(()=>window.vesper);
 const rows=await p.evaluate(async ({frames,reps,cases})=>{
  const {pipe,draw,orbit}=vesper;
  const r=pipe.renderer,gl=r.getContext(),pixel=new Uint8Array(4);
  const show=r.render.bind(r);
  const wait=()=>new Promise(y=>requestAnimationFrame(y));
  const fence=()=>gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,pixel);
  let trial='full';
  const fire=pipe.fx.children.filter(m=>m.geometry?.attributes.volume);
  const characters=pipe.solids.filter(m=>m.geometry?.attributes.personData);
  const shadows=pipe.fx.children.filter(m=>m.geometry?.attributes.foot);
  r.render=(scene,cam)=>{
   if((scene===pipe.fx||scene===pipe.scene)&&cam!==pipe.camera&&trial==='noMirror')return;
   if(trial==='noLightMaps'&&scene!==pipe.scene&&scene!==pipe.fx&&scene.isScene)return;
   if(scene===pipe.fx&&trial==='noFX')return;
   if(scene===pipe.scene&&['noPeople','noHeads','noCostume'].includes(trial)){
    const visible=characters.filter(m=>m.visible&&(trial==='noPeople'||!!m.material.defines.PORTRAIT===(trial==='noHeads')));
    for(let m of visible)m.visible=false;
    show(scene,cam);
    for(let m of visible)m.visible=true;
   }else show(scene,cam);
  };
  const rows=[];
  for(let t of frames){
   orbit.aim('tour',true);
   trial='full';
   for(let i=0;i<10;i++){draw(t+i/180,0);await wait()}
   let row={t,tris:(vesper.info().render.triangles/1000000).toFixed(2),
     faces:characters.filter(m=>m.visible&&m.material.defines.PORTRAIT).map(m=>m.geometry.instanceCount).join('/'),
     people:Math.round(characters.reduce((sum,mesh)=>sum+(mesh.visible?mesh.geometry.instanceCount*mesh.geometry.index.count/3:0),0)/1000)};
   for(let m of cases){
    trial=m;pipe.earlyZ=m!=='baseline'&&m!=='standard';
    for(let mesh of fire)mesh.visible=m!=='noVolume';
    for(let mesh of shadows)mesh.visible=m!=='noPeople';
    if(m==='halfSize')pipe.resize(innerWidth,innerHeight,.71,2);
    draw(t,0);await wait();fence();
    let start=performance.now();
    for(let i=0;i<reps;i++)draw(t+.012+i/450,0);
    fence();
    row[m]=+((performance.now()-start)/reps).toFixed(2);
    for(let mesh of fire.concat(shadows))mesh.visible=true;
    if(m==='halfSize')pipe.resize(innerWidth,innerHeight,1,2);
    await wait();
   }
   rows.push(row);
  }
  return rows;
 },{frames:process.env.TAKES?.split(',').map(Number)||[1,26,54.6,58.6,65.95,69.6],cases:process.env.MODES?.split(',')||['full','noVolume','noFX','noLightMaps','noMirror','noPeople','again','halfSize'],reps:Number(process.env.STEPS||18)});
 await mkdir('review/work',{recursive:true});
 await writeFile('review/work/'+(process.env.REPORT||'profile')+'.json',JSON.stringify(rows));
 console.table(rows);
}finally{await b.close()}
