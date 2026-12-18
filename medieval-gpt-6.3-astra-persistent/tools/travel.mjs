import {browser} from './browser.mjs';
import {gallery} from '../src/vistas.js';
import assert from 'node:assert/strict';

const b=await browser();
const page=await b.newPage({viewport:{width:960,height:540}});
const errors=[];
page.on('pageerror',e=>errors.push(e.message));
page.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,400))});
try{
 const root=process.env.VESPER_URL||'http://127.0.0.1:4174/';
 await page.goto(new URL('?review&live&travel&scale=1',root).href);
 await page.waitForFunction(()=>window.vesper,null,{timeout:70000});
 const result=await page.evaluate(ids=>{
  const {orbit,pipe:{camera}}=vesper;
  let count=0,frames=0,slowest=0;
  const failures=[];
  const setup=(name,t)=>{
   orbit.aim(name,true,true);orbit.update(0,t);
  };
  const measure=()=>[camera.position.clone(),camera.quaternion.clone(),camera.fov,orbit.focusDistance];
  const same=([p,q,fov,f])=>p.distanceTo(camera.position)<1e-6&&q.angleTo(camera.quaternion)<1e-6&&
    Math.abs(fov-camera.fov)<1e-6&&Math.abs(f-orbit.focusDistance)<1e-6;
  for(const from of ids)for(const to of ids){
   if(from===to)continue;
   const fail=reason=>failures.push([from,to,reason]);
   let t=(count*7.327)%80;
   setup(from,t);
   let prev=measure();
   orbit.aim(to,false,true);
   if(!orbit.transitioning||!same(prev))fail('cut on selection');
   let steps=0,wall=false,jump=false;
   while(orbit.transitioning&&steps<200){
    t=(t+1/30)%80;orbit.update(1/30,t);
    const [p,q,fov,focus]=measure();
    const {x,y,z}=p;
    if(![x,y,z,fov,focus].every(Number.isFinite)||focus<=0)throw Error(from+' to '+to);
    if((p.distanceTo(prev[0])>6||q.angleTo(prev[1])>.35||Math.abs(fov-prev[2])>6)&&!jump){
     fail(['jump',steps,p.distanceTo(prev[0]),q.angleTo(prev[1]),fov-prev[2]]);jump=true;
    }
    const south=Math.abs(x)<14.6&&y>1&&y<19.74&&z>=19.82&&z<=20.92;
    const abbey=Math.abs(x)<8.8&&y>20.42&&y<28.5&&z>=.95&&z<=1.55;
    const cut=camera.userData.opening;
    if(!wall&&(south||abbey)&&(!cut||Math.abs(x-cut[0])>=cut[3]||Math.abs(y-cut[1])>=1.96||Math.abs(z-cut[2])>1.7)){
     fail(['wall',steps,x,y,z,cut]);wall=true;
    }
    prev=[p,q,fov,focus];steps++;frames++;
   }
   if(orbit.transitioning||camera.userData.opening)fail('did not arrive');
   slowest=Math.max(slowest,steps);
   setup(to,t);
   if(!same(prev))fail('missed the live camera');
   count++;
  }
  return {count,frames,slowest,failures};
 },gallery.map(([id])=>id));
 console.log(result.count,'routes,',result.frames,'poses, longest move',result.slowest/30,'seconds');
 console.log(result.failures.length,'failures',JSON.stringify(result.failures.slice(0,15)));
 assert.equal(result.count,gallery.length*(gallery.length-1));
 assert.equal(result.failures.length,0);
 assert.deepEqual(errors,[]);
}finally{await b.close()}
