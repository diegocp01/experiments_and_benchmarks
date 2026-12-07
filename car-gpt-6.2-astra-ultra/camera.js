import * as T from './vendor/three.module.min.js';

export const shots={
  overview:{target:[-.52,1.52,1.48],angle:-.51,pitch:.455},
  weld:{target:[-7.75,3.99,.10],angle:-.48,pitch:.56,span:10.6},
  body:{target:[-3.1,3.95,.15],angle:.40,pitch:.49,span:10.2},
  paint:{target:[1.9,3.98,.13],angle:-.34,pitch:.45,span:10.4},
  finish:{target:[7,3.89,.16],angle:.49,pitch:.46,span:10.35},
  track:{target:[5.5,1.40,4.22],angle:.59,pitch:.39,span:15.3},
  stores:{target:[-.65,1.59,2.04],angle:.18,pitch:.17,span:16.4}
};
const clamp=T.MathUtils.clamp;
export function cameraController(camera,canvas,onManual) {
  const initial=shots.overview,focus=new T.Vector3(...initial.target),goal=focus.clone();
  let phi=initial.angle, nextPhi=phi, elev=initial.pitch, nextElev=elev;
  let dist, nextDist, selected='overview', lastInput=performance.now(), auto=true;
  let viewport={w:1,h:1}, pinch=0;
  const held=new Map();
  function overviewDistance(){
    const ratio=viewport.w/viewport.h;
    const viewWidth=ratio<.85?29.5:37.0;
    return Math.max(viewWidth/(2*Math.tan(camera.fov*Math.PI/360)*ratio),19.9/(2*Math.tan(camera.fov*Math.PI/360)));
  }
  function distanceFor(s){
    if(!s.span)return overviewDistance();
    return Math.max(s.span/(2*Math.tan(camera.fov*Math.PI/360)*camera.aspect),s.span*.61/(2*Math.tan(camera.fov*Math.PI/360)));
  }
  function step(dt,now,lock=false){
    const easing=lock?1:1-Math.exp(-dt*7.5);
    if(!lock&&auto && held.size===0 && now-lastInput>4900){
      const ramp=Math.min(1,(now-lastInput-4900)/2200);
      nextPhi+=dt*.034*ramp;
    }
    phi+=(nextPhi-phi)*easing;elev+=(nextElev-elev)*easing;dist+=(nextDist-dist)*easing;focus.lerp(goal,easing);
    const flat=Math.cos(elev)*dist;
    camera.position.set(focus.x+Math.sin(phi)*flat,focus.y+Math.sin(elev)*dist,focus.z+Math.cos(phi)*flat);
    camera.lookAt(focus);
    camera.updateMatrixWorld();
  }
  function shot(key,snap=false){
    if(!shots[key])return;
    selected=key;onManual?.(key);
    const s=shots[key],narrow=viewport.w/viewport.h<.85;
    goal.set(...s.target);
    const angle=narrow && !s.span ? -1.02 : s.angle;
    nextPhi=phi+Math.atan2(Math.sin(angle-phi),Math.cos(angle-phi));
    nextElev=s.pitch + (narrow && !s.span ? .16 : 0);
    nextDist=distanceFor(s);
    lastInput=performance.now();
    if(snap){dist=nextDist;step(0,lastInput,true);}
  }
  function resize(w,h){
    const initialResize=dist===undefined;
    viewport={w,h};
    camera.aspect=w/h;camera.far=Math.max(195,overviewDistance()*2.5+23);camera.updateProjectionMatrix();
    if(selected)shot(selected,initialResize);
    else nextDist=clamp(nextDist,4.2,overviewDistance()*1.9);
  }
  function manual(){
    lastInput=performance.now();
    if(selected){selected=null;onManual?.();}
  }
  function zoom(ratio){
    manual();nextDist=clamp(nextDist*ratio,4.2,overviewDistance()*1.9);
  }
  function separation(){const [a,b]=held.values();return Math.hypot(a.x-b.x,a.y-b.y);}
  canvas.addEventListener('pointerdown',e=>{
    if(e.pointerType==='mouse' && e.button!==0)return;
    canvas.setPointerCapture(e.pointerId);held.set(e.pointerId,{x:e.clientX,y:e.clientY});
    lastInput=performance.now();canvas.classList.add('dragging');
    if(held.size===2)pinch=separation();
  });
  canvas.addEventListener('pointermove',e=>{
    const p=held.get(e.pointerId);if(!p)return;
    const dx=e.clientX-p.x,dy=e.clientY-p.y;p.x=e.clientX;p.y=e.clientY;
    if(!dx&&!dy)return;manual();
    if(held.size===1){
      nextPhi-=dx*.0072;nextElev=clamp(nextElev+dy*.005,.085,1.33);
    }else if(held.size===2){
      const n=separation();if(pinch>3&&n>3)zoom(pinch/n);pinch=n;
    }
  });
  function release(e){
    if(!held.delete(e.pointerId))return;
    lastInput=performance.now();if(!held.size)canvas.classList.remove('dragging');
  }
  for(const type of ['pointerup','pointercancel','lostpointercapture'])canvas.addEventListener(type,release);
  canvas.addEventListener('wheel',e=>{
    e.preventDefault();zoom(Math.exp(clamp(e.deltaY*(e.deltaMode===1?14:1),-200,200)*.0015));
  },{passive:false});
  canvas.addEventListener('keydown',e=>{
    if(e.key==='Home'){shot('overview');return;}
    if(!['ArrowLeft','ArrowRight','ArrowUp','ArrowDown','+','-','='].includes(e.key))return;
    e.preventDefault();manual();
    if(e.key==='ArrowLeft')nextPhi-=.12;
    if(e.key==='ArrowRight')nextPhi+=.12;
    if(e.key==='ArrowUp')nextElev=clamp(nextElev+.07,.085,1.33);
    if(e.key==='ArrowDown')nextElev=clamp(nextElev-.07,.085,1.33);
    if(e.key==='+'||e.key==='=')zoom(.87);if(e.key==='-')zoom(1.15);
  });
  return {step,shot,resize,zoom,setAuto(v){auto=v;lastInput=performance.now();},state:()=>({phi,elev,dist,selected,auto,focus:focus.toArray()})};
}
