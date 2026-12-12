import * as T from 'three';
import {s,clamp,mix,smoothMax} from './math.js';

const home=127, minZoom=7, maxZoom=490;
const start=new T.Vector3(0,-4,0);
export function navigate(camera,canvas,draw,ground,body,forest){
  let az,el,r,zoom;
  const focus=start.clone(), desired=start.clone(), aim=start.clone(), axis=new T.Vector3();
  let lastWheel=-1000, anchor=null, lastFrame=0, pending=0;
  const pointers=new Map();
  function update(){
    const wide=s(home,380,r);
    aim.copy(focus);
    aim.y-=wide*18;aim.z-=wide*22;
    // Over the ridge, lift the low end of the orbit as distance increases.
    // The drag response remains monotonic even at maximum pullback.
    const pull=Math.max(0,r-home);
    const lift=(1-Math.exp(-pull/124))*s(0,16,pull);
    const shoulder=s(.85,-.96,Math.cos(az)*Math.cos(el))*s(45,124,r)*(1-wide);
    const alt=el+(1.537-el)*(.257*lift+.107*shoulder);
    aim.z-=shoulder*31;
    aim.y-=shoulder*13;
    axis.set(Math.sin(az)*Math.cos(alt),Math.sin(alt),Math.cos(az)*Math.cos(alt));
    const limit=body.clearance(aim,axis);
    const radius=smoothMax(r+44*shoulder,limit,Math.min(16,limit*.4));
    camera.position.copy(aim).addScaledVector(axis,radius);
    const p=camera.position;
    const distance=Math.hypot(p.x,p.z);
    const terrain=ground(p.x,p.z)+4+24*s(142,205,distance);
    const floor=Math.max(terrain,forest.ceiling(p.x,p.z,3,aim)+1.05);
    p.y=smoothMax(p.y,floor,3.2);
    // When rock constrains the dolly, carry on with a gradual change of lens.
    const compression=radius/(r+44*shoulder);
    camera.zoom=Math.min(3.6,Math.pow(compression,.61));
    const halfHeight=Math.max(.268,.335/camera.aspect);
    camera.fov=360/Math.PI*Math.atan(halfHeight);
    camera.updateProjectionMatrix();
    camera.lookAt(aim);
    camera.updateMatrixWorld();
    draw();
  }
  function reset(){
    cancelAnimationFrame(pending);pending=0;
    az=-.395;el=-.206;r=zoom=home;
    anchor=null;lastWheel=-1000;
    desired.copy(start);focus.copy(start);update();
  }
  function animate(t){
    pending=0;
    const dt=clamp((t-lastFrame)*.001,1/240,.06);
    lastFrame=t;
    const k=1-Math.exp(-dt*17);
    r=mix(r,zoom,k);
    focus.lerp(desired,k);
    if(Math.abs(r-zoom)+focus.distanceTo(desired)<.002){r=zoom;focus.copy(desired)}
    else pending=requestAnimationFrame(animate);
    update();
  }
  function schedule(){
    if(!pending){lastFrame=performance.now();pending=requestAnimationFrame(animate)}
  }
  function dolly(x,y,delta){
    const t=performance.now(), w=canvas.clientWidth,h=canvas.clientHeight;
    if(t-lastWheel>235 || !anchor || (x-anchor.x)**2+(y-anchor.y)**2>1600){
      const target=body.pick(camera,2*x/w-1,1-2*y/h)??focus.clone();
      target.x=clamp(target.x,-63,63);target.y=clamp(target.y,-46,16);target.z=clamp(target.z,-91,43);
      anchor={x,y,target};
    }
    lastWheel=t;
    const next=clamp(zoom*Math.exp(delta),minZoom,maxZoom);
    if(next>=home)desired.copy(start);
    else if(next<zoom)desired.lerp(anchor.target,1-next/Math.min(zoom,home));
    else desired.lerp(start,(next-zoom)/(home-zoom));
    zoom=next;
    schedule();
  }
  canvas.addEventListener('wheel',e=>{
    e.preventDefault();
    const pixels=e.deltaY*(e.deltaMode===1?16:e.deltaMode===2?innerHeight:1);
    dolly(e.clientX,e.clientY,clamp(pixels*(e.ctrlKey?.008:.00139),-1.25,1.25));
  },{passive:false});
  canvas.oncontextmenu=e=>e.preventDefault();
  canvas.onpointerdown=e=>{
    canvas.setPointerCapture(e.pointerId);
    pointers.set(e.pointerId,{x:e.clientX,y:e.clientY});
    anchor=null;
  };
  canvas.onpointermove=e=>{
    const p=pointers.get(e.pointerId);
    if(!p)return;
    const dx=e.clientX-p.x,dy=e.clientY-p.y;
    if(pointers.size>1){
      const q=[...pointers.values()].find(t=>t!==p);
      const a=Math.hypot(q.x-p.x,q.y-p.y),b=Math.hypot(q.x-e.clientX,q.y-e.clientY);
      if(a>3&&b>3)dolly((p.x+q.x)/2,(p.y+q.y)/2,Math.log(a/b));
    }else if(e.shiftKey||e.buttons===2){
      const scale=2*camera.position.distanceTo(aim)*Math.tan(camera.fov*Math.PI/360)/camera.zoom/canvas.clientHeight;
      const move=new T.Vector3(-dx*scale,dy*scale,0).applyQuaternion(camera.quaternion);
      desired.add(move).clamp(new T.Vector3(-51,-42,-78),new T.Vector3(51,16,24));
      focus.copy(desired);
    }else{
      const speed=clamp(5.1/canvas.clientHeight,.0036,.009)*mix(.51,1,s(7,83,r))/Math.sqrt(camera.zoom);
      az-=dx*speed;
      el=clamp(el+dy*speed*.76,-.48,1.537);
    }
    p.x=e.clientX;p.y=e.clientY;
    schedule();
  };
  function release(e){pointers.delete(e.pointerId)}
  canvas.onpointerup=canvas.onpointercancel=canvas.onlostpointercapture=release;
  window.addEventListener('keydown',e=>{
    if(e.metaKey||e.ctrlKey||e.altKey||e.repeat)return;
    const key=e.key.toLowerCase();
    if(key==='r'||key==='home')reset();
    if(key==='f'){
      if(document.fullscreenElement)document.exitFullscreen();
      else document.documentElement.requestFullscreen?.();
    }
  });
  reset();
  return {update,reset,set:(a,b,d,x=0,y=-4,z=0)=>{
    az=a;el=b;r=zoom=d;focus.set(x,y,z);desired.copy(focus);update()
  },state:()=>({az,el,r,zoom,aim:aim.toArray(),position:camera.position.toArray(),idle:!pending})};
}
