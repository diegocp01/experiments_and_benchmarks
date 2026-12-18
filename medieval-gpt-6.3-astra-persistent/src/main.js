import {highlight} from './vistas.js';
import {parameters} from './address.js';
import {shutter} from './shutter.js';
import {selector} from './selector.js';
import {exposure,focusLens} from './optics.js';
import {loadEquine} from './equine.js';
import {loadLikeness} from './likeness.js';
import {library} from './library.js';
import {hangBell} from './belfry.js';
import {flock} from './roost.js';
import {buildWorld} from './scene.js';
import {particles} from './particles.js';
import {flags,fabricMotion} from './silk.js';
import {cast} from './cast.js';
import {setFireSources,soundControl,musicBuffer,filmBuffer,renderAudio} from './audio.js';
import {createPipeline} from './renderer.js';
import {navigator3d,views} from './camera.js';
import {mod,loop,clamp} from './math.js';
import {resolutionControl} from './pacing.js';

const canvas=document.getElementById('stage'),veil=document.getElementById('veil');
const params=parameters();
const manual=params.has('review');
const mobile=matchMedia('(pointer:coarse)').matches;
let interrupted=false,sound;
function recover(message){
 if(interrupted)return;
 interrupted=true;
 sound?.dispose();
 document.getElementById('controls').hidden=true;
 const text=document.createElement('p'),retry=document.createElement('button');
 text.textContent=message;
 retry.textContent='Reload scene';
 retry.addEventListener('click',()=>location.reload());
 veil.replaceChildren(veil.querySelector('picture'),text,retry);
 veil.style.opacity=1;
 veil.setAttribute('role','alert');
 if(!veil.isConnected)document.body.append(veil);
}
if(!manual)canvas.addEventListener('webglcontextlost',()=>{
 recover('The graphics connection was interrupted. Reload to resume this view.');
});
async function run(){
 const begin=performance.now();
 const imports=Promise.all([library(mobile,mobile||params.has('lightSmoke'),manual&&params.has('unpolished')),loadLikeness(mobile),loadEquine(mobile),fabricMotion()]);
 // Let the browser paint the castle before building the meshes on
 // the main thread. Asset requests are already running at this point.
 if(!manual&&!document.hidden)await Promise.race([
  new Promise(ok=>requestAnimationFrame(()=>requestAnimationFrame(ok))),
  new Promise(ok=>setTimeout(ok,100))
 ]);
 const world=buildWorld();
 setFireSources(world.flames);
 const [materials,head,equine,flying]=await imports;
 materials.flying={value:flying};
 const pipe=createPipeline(canvas,world,{mobile,library:materials,capture:manual&&!params.has('live'),msaa:Number(params.get('msaa')||0),realtime:!manual||params.has('live')});
 pipe.head=head;pipe.equine=equine;
 pipe.raw=manual&&params.has('unculled');
 pipe.film=manual&&!params.has('live');
 pipe.allDetail=manual&&params.has('fullDetail');
 const orbit=navigator3d(canvas,pipe,{manual,world,director:params.has('tour'),travel:params.has('travel')||undefined});
 flags(world,pipe);
 const ring=hangBell(pipe);
 const fly=flock(pipe);
 const effects=particles(world,pipe);
 const animateCast=cast(world,pipe);
 const pacing=resolutionControl(),fixed=Number(params.get('scale'));
 let dpr=1,q=mobile?1:2;
 function resize(densityOnly=false){
  const native=Math.min(window.devicePixelRatio,Math.sqrt((mobile?1500000:3200000)/(innerWidth*innerHeight)));
  dpr=fixed||native*pacing.scale;
  pipe.resize(innerWidth,innerHeight,dpr,q);
  if(!densityOnly){orbit.resize();pacing.reset()}
 }
 resize();
 const named=params.get('view');
 if(named==='walk')orbit.aim('walk',true);
 if(named&&Object.hasOwn(views,named))orbit.aim(named,true,true);
 const initial=params.has('action')&&highlight(orbit.selected);
 let last,elapsed=initial?initial[1]:0,steps=0;
 if(interrupted)return;
 sound=soundControl(document.querySelector('#sound'),()=>elapsed,()=>orbit.state);
 // The modal owns key events before the selector can act on them.
 const photo=manual?null:shutter({canvas,pipe,orbit,draw,sound,clock:()=>elapsed,
  restore(){last=0;resize();draw(elapsed,0,true)}
 });
 const sync=manual?null:selector(orbit,canvas,params,t=>{
  elapsed=t;last=0;
  sound.seek(t);
  draw(t,0,true);
 });
 function draw(t,dt=0,force=false,sample=null){
  if(interrupted)return;
  t=mod(t,loop);
  orbit.update(dt,t);sound.position(t);sync?.();
  focusLens(pipe,orbit.focusDistance,sample);
  ring(t);fly(t);effects(t,animateCast(t));
  pipe.draw(t,force,sample);
  steps++;
 }
 draw(elapsed,0,true);
 if(interrupted)return;
 const ready=Math.round(performance.now()-begin);
 const info=()=>({static:world.areas,lights:world.lamps.length,people:world.cast.length,flames:world.flames.length,flags:world.flags.length,steps,dpr,q,
  render:{...pipe.renderer.info.render},memory:{...pipe.renderer.info.memory},ready,elapsed});
 if(manual||params.has('test')){
  function expose(t,view,count=17,shutter=0){
   if(view)orbit.aim(view,true);
   if(!pipe.hdr&&count>1)throw Error('HDR accumulation requires a floating point colour buffer');
   for(const entry of exposure(t,count,shutter,orbit.selected==='flight'?'flight':orbit.director))draw(entry.time,0,true,entry);
   orbit.update(0,mod(t,loop));
   return info();
  }
  // Keep the GPU queue bounded on long shutters. One 4K exposure can
  // contain dozens of complete world draws. Retire a small batch before
  // queuing more, without presenting the intermediate negative.
  async function photograph(t,view,count,shutter,batch=5){
   if(!manual||!pipe.film)throw Error('Capture requires a paused review camera');
   if(!pipe.hdr)throw Error('Capture requires a floating point colour buffer');
   if(view)orbit.aim(view,true);
   const gl=pipe.renderer.getContext();
   for(const entry of exposure(t,count,shutter,orbit.selected==='flight'?'flight':orbit.director)){
    draw(entry.time,0,true,entry);
    if(!entry.final&&(entry.index+1)%batch)continue;
    const fence=gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE,0);
    if(!fence)throw Error('Could not fence this exposure');
    const start=performance.now();
    gl.flush();
    try{
     for(;;){
      const state=gl.clientWaitSync(fence,0,0);
      if(state===gl.ALREADY_SIGNALED||state===gl.CONDITION_SATISFIED)break;
      if(state===gl.WAIT_FAILED||gl.isContextLost()||performance.now()-start>16000)
       throw Error('Interrupted exposure at sample '+entry.index);
      await new Promise(ok=>setTimeout(ok,4));
     }
    }finally{gl.deleteSync(fence)}
    if(gl.isContextLost()||gl.getError()!==gl.NO_ERROR)throw Error('WebGL could not finish the exposure');
   }
   orbit.update(0,mod(t,loop));
   return info();
  }
  window.vesper={world,pipe,orbit,views,info,draw,expose,photograph,sound,musicBuffer,filmBuffer,renderAudio,seek(t,view){if(view)orbit.aim(view,true);draw(t,0,true);return info()}};
 }
 window.addEventListener('resize',()=>{if(!interrupted&&!photo?.active){resize();draw(elapsed,0,true)}});
 veil.style.opacity=0;
 if(manual)veil.remove();else setTimeout(()=>{if(!interrupted)veil.remove()},800);
 if(!manual) {
  if(!mobile)setTimeout(()=>musicBuffer().catch(console.warn),950);
  function animate(now){
   if(interrupted)return;
   if(photo.active){requestAnimationFrame(animate);return}
   const interval=last?(now-last)/1000:0;last=now;
   const dt=clamp(interval,0,.1);
   if(!fixed&&pacing.observe(interval,!document.hidden))resize(true);
   elapsed=sound.now(elapsed+dt);
   draw(elapsed,dt);
   requestAnimationFrame(animate);
  }
  requestAnimationFrame(animate);
 }
}
run().catch(e=>{console.error(e);recover('Vesper Keep needs WebGL 2 and the complete scene. Open it in a browser with graphics acceleration enabled.')});
