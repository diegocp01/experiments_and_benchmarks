const PI=Math.PI,TAU=PI*2;
const clamp=(n,min,max)=>Math.max(min,Math.min(max,n));
export function createOrbit(T,canvas,camera) {
  const target=new T.Vector3(.44,1.98,.04),pointers=new Map();
  let angle=.19,elevation=.218,zoom=1,aimAngle=angle,aimElevation=elevation,aimZoom=1,idle=0;
  let span=0,center=null;
  function input(){idle=0;}
  function measure(){
    const a=[...pointers.values()];
    const x=a.reduce((n,p)=>n+p.x,0)/a.length,y=a.reduce((n,p)=>n+p.y,0)/a.length;
    return {x,y,span:a.length>1?Math.hypot(a[0].x-a[1].x,a[0].y-a[1].y):0};
  }
  canvas.addEventListener('pointerdown',e=>{
    if(e.pointerType==='mouse'&&e.button!==0)return;
    canvas.setPointerCapture(e.pointerId);pointers.set(e.pointerId,{x:e.clientX,y:e.clientY});center=measure();span=center.span;
    canvas.classList.add('dragging');input();
  });
  canvas.addEventListener('pointermove',e=>{
    if(!pointers.has(e.pointerId))return;
    pointers.set(e.pointerId,{x:e.clientX,y:e.clientY});const m=measure();
    aimAngle-=(m.x-center.x)*TAU/Math.max(520,canvas.clientWidth*.86);
    aimElevation=clamp(aimElevation+(m.y-center.y)*PI/Math.max(630,canvas.clientHeight*1.25),.055,1.13);
    if(span>4&&m.span>4)aimZoom=clamp(aimZoom*span/m.span,.49,1.67);
    center=m;span=m.span;input();
  });
  function end(e){if(!pointers.delete(e.pointerId))return;center=pointers.size?measure():null;span=center?.span||0;if(!pointers.size)canvas.classList.remove('dragging');input();}
  for(const key of ['pointerup','pointercancel','lostpointercapture'])canvas.addEventListener(key,end);
  canvas.addEventListener('wheel',e=>{e.preventDefault();input();const dy=e.deltaY*(e.deltaMode===1?14:e.deltaMode===2?innerHeight:1);aimZoom=clamp(aimZoom*Math.exp(clamp(dy,-480,480)*.0011),.49,1.67);},{passive:false});
  canvas.addEventListener('keydown',e=>{
    if(!['ArrowLeft','ArrowRight','ArrowUp','ArrowDown','+','=','-'].includes(e.key))return;
    e.preventDefault();input();
    if(e.key==='ArrowLeft')aimAngle-=.12;if(e.key==='ArrowRight')aimAngle+=.12;
    if(e.key==='ArrowUp')aimElevation=clamp(aimElevation+.07,.055,1.13);if(e.key==='ArrowDown')aimElevation=clamp(aimElevation-.07,.055,1.13);
    if(e.key==='+'||e.key==='=')aimZoom=clamp(aimZoom*.9,.49,1.67);if(e.key==='-')aimZoom=clamp(aimZoom/.9,.49,1.67);
  });
  function update(dt) {
    idle+=dt;
    if(!pointers.size&&idle>4.0)aimAngle+=dt*TAU/280*clamp((idle-4)/1.4,0,1);
    const k=1-Math.exp(-dt*14);
    angle+=(aimAngle-angle)*k;elevation+=(aimElevation-elevation)*k;zoom+=(aimZoom-zoom)*k;
    const distance=13.75*zoom;
    const flat=distance*Math.cos(elevation);
    camera.position.set(target.x+flat*Math.sin(angle),target.y+distance*Math.sin(elevation),target.z+flat*Math.cos(angle));
    camera.lookAt(target);camera.updateMatrixWorld();return distance;
  }
  return update;
}
