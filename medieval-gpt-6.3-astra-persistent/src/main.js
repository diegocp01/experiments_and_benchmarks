import {hangBell} from './belfry.js';
import {flock} from './roost.js';
import {buildWorld} from './scene.js';
import {particles} from './particles.js';
import {flags} from './silk.js';
import {cast} from './cast.js';
import {setFireSources,soundControl,musicBuffer,filmBuffer,renderAudio} from './audio.js';
import {createPipeline} from './renderer.js';
import {navigator3d,views} from './camera.js';
import {mod,loop,clamp} from './math.js';
import {resolutionControl} from './pacing.js';

const canvas=document.getElementById('stage'),veil=document.getElementById('veil');
const params=new URLSearchParams(location.search);
const manual=params.has('review');
const mobile=matchMedia('(pointer:coarse)').matches;
async function run(){
 const begin=performance.now();
 const world=buildWorld();
 setFireSources(world.flames);
 const pipe=createPipeline(canvas,world,{mobile,capture:manual,msaa:Number(params.get('msaa')||0),realtime:!manual||params.has('live')});
 const orbit=navigator3d(canvas,pipe,{manual,world,director:params.has('tour')});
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
 if(named&&Object.hasOwn(views,named))orbit.aim(named,true);
 let last,elapsed=0,steps=0;
 const sound=soundControl(document.querySelector('#sound'),()=>elapsed,()=>orbit.state);
 function draw(t,dt=0,force=false){
  t=mod(t,loop);
  orbit.update(dt,t);sound.position(t);
  pipe.post.U.focusD.value=orbit.focusDistance;
  ring(t);fly(t);effects(t,animateCast(t));
  pipe.draw(t,force);
  steps++;
 }
 draw(0,0,true);
 const ready=Math.round(performance.now()-begin);
 const info=()=>({static:world.areas,lights:world.lamps.length,people:world.cast.length,flames:world.flames.length,flags:world.flags.length,steps,dpr,q,
  render:{...pipe.renderer.info.render},memory:{...pipe.renderer.info.memory},ready,elapsed});
 if(manual||params.has('test')){
  window.vesper={world,pipe,orbit,views,info,draw,sound,musicBuffer,filmBuffer,renderAudio,seek(t,view){if(view)orbit.aim(view,true);draw(t,0,true);return info()}};
 }
 window.addEventListener('resize',()=>{resize();draw(elapsed,0,true)});
 veil.style.opacity=0;
 if(manual)veil.remove();else setTimeout(()=>veil.remove(),800);
 if(!manual) {
  if(!mobile)setTimeout(()=>musicBuffer().catch(console.warn),950);
  function animate(now){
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
run().catch(e=>{console.error(e);veil.innerHTML='<p>WebGL 2 required</p>'});
