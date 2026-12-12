import {atan2,cos,sin,hypot,min,max,mix,clamp,smooth,add,sub,unit,dot,cross,view,perspective,mul} from './math.js';

// Radius and elevation form a conservative envelope around the granite.
// At close range, use lens shift so the exact picked point stays under the
// cursor without translating the eye into the rock or rolling the horizon.
export function camera(canvas,wake,ground,pick){
 const home=[36.8,-22,87.1], aim=-4.8, start=hypot(home[0],home[1]-aim,home[2]);
 const low=Math.asin((home[1]-aim)/start);
 let yaw,pitch,zoom,x,y,drag=null,impulse=0,last=0,handle=0;
 function stopWheel(){cancelAnimationFrame(handle);handle=impulse=0}
 function reset(){
  stopWheel();yaw=atan2(home[0],home[2]);pitch=low;
  zoom=x=y=0;drag=null;wake();
 }
 reset();
 function pose(){
  const aspect=canvas.clientWidth/canvas.clientHeight;
  const scale=Math.exp(zoom),far=smooth(1,.355,scale);
  const around=smooth(.934,-.27,cos(yaw))*(1-.62*far);
  const center=[0,mix(aim-6.5*around,-17.3,far),-12*around];
  const d=start-(start-65)*(1-Math.exp(-1.21*max(zoom,0)))+far*140+26*around;
  const floor=mix(-9,-14.2,smooth(65,80,d))-8.8*smooth(80,95,d);
  const minElevation=Math.asin((floor-center[1])/d);
  const elev=pitch<0?pitch*minElevation/(low*1.058):pitch;
  const eye=add(center,[sin(yaw)*cos(elev),sin(elev),cos(yaw)*cos(elev)],d);
  eye[1]=max(eye[1],ground(eye[0],eye[2])+6);
  const f=unit(sub(center,eye)),r=unit(cross(f,[0,1,0])),v=cross(r,f);
  const size=.3346*max(1,1.62/aspect)*start*(1+.26*around)/scale;
  const tan=size/d;
  const focus=add(add(center,r,x),v,y);
  const direction=add(add(f,r,x/d),v,y/d);
  return {eye,f,direction,r,v,tan,aspect,scale,size,d,zoom,focus,
   vp:(ox=0,oy=0)=>mul(perspective(aspect,tan,ox-x/(size*aspect),oy-y/size),view(eye,f,r,v))};
 }
 const limit=()=>{
  const t=1-Math.exp(-2.4*max(0,zoom));
  x=clamp(x,-49*t,49*t);y=clamp(y,-56*t,32*t);
 };
 function magnify(delta,px,py){
  const old=pose(),next=clamp(zoom+delta,-1.04,3.85);
  if(next===zoom)return;
  const mx=(px*2/canvas.clientWidth-1)*old.aspect,my=1-py*2/canvas.clientHeight;
  zoom=next;
  if(next>0){
   const ray=unit(add(add(old.direction,old.r,mx*old.tan),old.v,my*old.tan));
   const anchor=pick(old.eye,ray)??add(add(old.focus,old.r,mx*old.size),old.v,my*old.size);
   const c=pose();
   const rel=sub(anchor,c.eye),ratio=c.d/max(1,dot(c.f,rel));
   const resetWeight=delta>=0?1:min(1,(1-Math.exp(-next))/(1-Math.exp(-old.zoom)));
   x=(dot(c.r,rel)*ratio-mx*c.size)*resetWeight;
   y=(dot(c.v,rel)*ratio-my*c.size)*resetWeight;
  }else x=y=0;
  limit();wake();
 }
 let mx=0,my=0;
 function advance(time){
  let step=impulse*(1-Math.exp(-clamp(time-last,8,36)/42));
  if(Math.abs(impulse-step)<.0007)step=impulse;
  impulse-=step;last=time;
  magnify(step,mx,my);
  handle=impulse?requestAnimationFrame(advance):0;
 }
 canvas.addEventListener('wheel',e=>{
  e.preventDefault();
  const amount=-clamp(e.deltaY*(e.deltaMode?16:1)*(e.ctrlKey?.009:.00142),-.27,.27);
  if(amount*impulse<0)impulse=0;
  impulse=clamp(impulse+amount,-.53,.53);
  mx=e.clientX;my=e.clientY;
  if(!handle){last=performance.now()-9;handle=requestAnimationFrame(advance)}
 },{passive:false});
 const points=new Map();
 canvas.onpointerdown=e=>{
  stopWheel();canvas.setPointerCapture(e.pointerId);points.set(e.pointerId,[e.clientX,e.clientY]);
  drag={x:e.clientX,y:e.clientY,pan:e.shiftKey||e.button!==0};
 };
 canvas.onpointermove=e=>{
  if(!drag||!points.has(e.pointerId))return;
  let dx=e.clientX-drag.x,dy=e.clientY-drag.y;
  if(points.size>1){
   let a=points.get(e.pointerId),b=[...points].find(([id])=>id!==e.pointerId)[1];
   const len=hypot(a[0]-b[0],a[1]-b[1]),next=hypot(e.clientX-b[0],e.clientY-b[1]);
   if(len&&next)magnify(Math.log(next/len),(e.clientX+b[0])/2,(e.clientY+b[1])/2);
  }else if(drag.pan){
   let m=2*pose().size/canvas.clientHeight;x-=dx*m;y+=dy*m;limit();
  }else{
   const rate=3.5/canvas.clientHeight/max(1,Math.exp(zoom)*.655);
   yaw-=dx*rate; pitch=clamp(pitch+dy*rate*.65,low*1.058,1.495);
  }
  points.set(e.pointerId,[e.clientX,e.clientY]);drag.x=e.clientX;drag.y=e.clientY;wake();
 };
 canvas.onlostpointercapture=e=>{
  points.delete(e.pointerId);
  if(points.size&&drag){[drag.x,drag.y]=points.values().next().value}else drag=null;
 };
 canvas.oncontextmenu=e=>e.preventDefault();
 window.addEventListener('keydown',e=>{
  if(e.metaKey||e.altKey||e.ctrlKey||e.repeat)return;
  if(e.code==='KeyR'||e.code==='Home') reset();
  if(e.code==='KeyF')document.fullscreenElement?document.exitFullscreen():canvas.requestFullscreen();
 });
 window.addEventListener('resize',wake);
 return pose;
}
