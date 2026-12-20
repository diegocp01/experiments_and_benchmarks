import {rad} from './util.js';
export {ui} from './interface.js';

export function controls(canvas,action){
  const keys=new Set(),points=new Map(),touch=document.querySelector('#touch');
  const isTouch=navigator.maxTouchPoints>0||matchMedia('(pointer:coarse)').matches;
  const clampZoom=v=>Math.max(.65,Math.min(5,Number.isFinite(v)?v:1));
  const stick={x:0,y:0},held=new Map();
  let tap=null;
  const state={yaw:0,pitch:0,zoom:1,chase:false,hidden:false,muted:false,paused:false,inspect:false,directed:false,touch:isTouch,
    input(){return {
      pitch:keys.has('ArrowUp')||keys.has('ArrowDown')?+keys.has('ArrowUp')-keys.has('ArrowDown'):stick.y,
      bank:keys.has('ArrowRight')||keys.has('ArrowLeft')?+keys.has('ArrowRight')-keys.has('ArrowLeft'):stick.x,
      thrust:+keys.has('KeyW')-keys.has('KeyS'),brake:+keys.has('Space')
    }},
    clear(){keys.clear();points.clear();held.clear();tap=null;stick.x=stick.y=0;resetPad()},
    reset(){state.yaw=state.pitch=0;state.zoom=1;state.clear()},
    setLook(yaw,pitch,zoom=1){state.yaw=yaw*rad;state.pitch=Math.max(-1.32,Math.min(1.55,pitch*rad));state.zoom=clampZoom(zoom)},
    keys
  };
  const flightKeys=new Set(['Space','ArrowUp','ArrowDown','ArrowLeft','ArrowRight','KeyC','KeyF','KeyG','KeyH','KeyM','KeyP','KeyR','KeyS','KeyW']);
  function key(code){
    if(!keys.has(code)){
      keys.add(code);action(code);
      if(code==='KeyP'||code==='KeyR')state.clear();
    }
  }
  function release(e){
    const code=held.get(e.pointerId);if(!code)return;
    held.delete(e.pointerId);
    if(code==='Stick'){stick.x=stick.y=0;resetPad()}
    else{
      if(![...held.values()].includes(code))keys.delete(code);
      e.currentTarget.dataset.down='0';
    }
  }
  function resetPad(){
    for(const b of touch.querySelectorAll('[data-down="1"]'))b.dataset.down='0';
    const n=touch.querySelector('.nub');if(n)n.style.transform='translate(0,0)';
  }
  window.addEventListener('keydown',e=>{
    if(e.metaKey||e.ctrlKey||e.altKey||!flightKeys.has(e.code))return;
    e.preventDefault();
    if(!e.repeat)key(e.code);
  });
  window.addEventListener('keyup',e=>keys.delete(e.code));
  window.addEventListener('blur',()=>state.clear());
  document.addEventListener('visibilitychange',()=>{if(document.hidden)state.clear()});
  canvas.addEventListener('wheel',e=>{
    e.preventDefault();
    if(!state.directed&&(!state.paused||state.inspect))state.zoom=clampZoom(state.zoom*Math.exp(-e.deltaY*(e.deltaMode===1?.037:.0014)));
  },{passive:false});
  canvas.addEventListener('pointerdown',e=>{
    if(state.directed||state.paused&&!state.inspect)return;
    if(isTouch&&state.hidden&&!state.paused)state.hidden=false;
    tap=isTouch&&state.inspect&&!points.size?[e.clientX,e.clientY]:null;
    canvas.setPointerCapture(e.pointerId);
    points.set(e.pointerId,[e.clientX,e.clientY]);
  });
  canvas.addEventListener('pointermove',e=>{
    if(state.directed||!points.has(e.pointerId)||state.paused&&!state.inspect)return;
    if(tap&&Math.hypot(e.clientX-tap[0],e.clientY-tap[1])>6)tap=null;
    const [x,y]=points.get(e.pointerId),dx=e.clientX-x,dy=e.clientY-y;
    points.set(e.pointerId,[e.clientX,e.clientY]);
    const k=1.96/Math.min(innerWidth,innerHeight)/state.zoom;
    if(points.size>1){
      const p=[...points.entries()].find(([id])=>id!==e.pointerId)[1];
      state.zoom=clampZoom(state.zoom*Math.hypot(p[0]-e.clientX,p[1]-e.clientY)/Math.max(2,Math.hypot(p[0]-x,p[1]-y)));
    }else{
      state.yaw+=dx*k;
      state.pitch=Math.max(-1.32,Math.min(1.55,state.pitch+dy*k));
    }
  });
  const released=['pointerup','pointercancel','lostpointercapture'];
  canvas.addEventListener('pointerup',()=>{
    if(state.paused&&state.inspect&&tap){tap=null;action('KeyH')}
  });
  for(const event of released)canvas.addEventListener(event,e=>points.delete(e.pointerId));
  canvas.addEventListener('dblclick',()=>{if(!state.directed)state.setLook(0,0,1)});
  document.getElementById('hud').addEventListener('click',e=>{
    const code=e.target.closest('button')?.dataset.action;
    if(code){key(code);keys.delete(code)}
  });
  if(isTouch){
    const button=(code,caption,aria=caption)=>'<button aria-label="'+aria+'" data-key="'+code+'">'+caption+'</button>';
    touch.innerHTML='<div class="cluster"><div id="pad" role="group" aria-label="Bank left or right and pitch up or down">'+
      '<span>↑</span><span>→</span><span>↓</span><span>←</span><div class="nub"></div></div>'+
      '<div id="power">'+button('KeyW','+','Increase thrust')+'<b>THR</b>'+button('KeyS','−','Reduce thrust')+'</div></div>'+
      '<div class="switches">'+button('KeyG','Gear')+button('KeyF','Flaps')+button('Space','Brake','Hold to brake')+'</div>';
    for(const b of touch.querySelectorAll('button')){
      b.addEventListener('pointerdown',e=>{
        e.preventDefault();b.setPointerCapture(e.pointerId);held.set(e.pointerId,b.dataset.key);
        key(b.dataset.key);b.dataset.down='1';
      });
      for(const event of released)b.addEventListener(event,release);
    }
    const pad=touch.querySelector('#pad'),nub=pad.querySelector('.nub');
    function move(e){
      if(held.get(e.pointerId)!=='Stick')return;
      const rect=pad.getBoundingClientRect(),r=rect.width/2;
      let x=(e.clientX-rect.left-r)/(r*.727),y=(rect.top+r-e.clientY)/(r*.727);
      const length=Math.max(1,Math.hypot(x,y));x/=length;y/=length;
      // Small motions stay centered. Snap near a cardinal heading so a
      // sideways drag through the cue can never unintentionally dive.
      stick.x=Math.abs(x)<.21||Math.abs(x)<Math.abs(y)*.363?0:x;
      stick.y=Math.abs(y)<.21||Math.abs(y)<Math.abs(x)*.363?0:y;
      nub.style.transform='translate('+x*r*.568+'px,'+(-y*r*.568)+'px)';
    }
    pad.addEventListener('pointerdown',e=>{
      if([...held.values()].includes('Stick'))return;
      e.preventDefault();pad.setPointerCapture(e.pointerId);held.set(e.pointerId,'Stick');move(e);
    });
    pad.addEventListener('pointermove',move);
    for(const event of released)pad.addEventListener(event,release);
  }
  touch.hidden=true;
  return state;
}
