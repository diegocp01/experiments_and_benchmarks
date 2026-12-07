import * as T from './vendor/three.module.js';
export const presets=[
  ['ALL','Entire hospital',0,6.65,1.45,.47,.247,1.025],
  ['RF','Rooftop helipad',-2.1,15,0,.43,.41,.43],
  ['03','Patient ward',.35,11.80,1.1,.14,.14,.58],
  ['02','Operating room',-6.25,8.10,-.45,.055,.11,.32],
  ['02','Cafeteria',6.55,8.12,-.18,.23,.11,.36],
  ['01','Emergency entrance',-5.2,4.9,5.2,.16,.15,.51],
  ['01','Waiting room',6.49,4.82,.44,.13,.12,.33],
  ['B1','Parking garage',.45,1.32,5.35,.23,.10,.58],
  ['↕','Glass elevator',0,6.20,-2.55,.025,.056,.41],
];
export function createCamera(canvas,onManual) {
  const camera=new T.PerspectiveCamera(23,1,.2,260);
  const target=new T.Vector3(),goal=new T.Vector3();
  let yaw=.46,desiredYaw=yaw,pitch=.30,desiredPitch=pitch,ratio=1,desiredRatio=1,preset=0;
  let hold=performance.now()+5500,lastTouch=0;
  const pointers=new Map();let previousSpan=0;
  function manual(){hold=performance.now()+4200;onManual?.();}
  function jump(i,immediate=false){
    preset=i;const [, ,x,y,z,az,el,zoom]=presets[i];
    goal.set(x,y,z);desiredYaw=yaw+Math.atan2(Math.sin(az-yaw),Math.cos(az-yaw));desiredPitch=el;desiredRatio=zoom;hold=performance.now()+(i?7200:4500);
    if(immediate){target.copy(goal);yaw=desiredYaw;pitch=el;ratio=zoom;}
  }
  function orbit(dx,dy){desiredYaw-=dx*.0055;desiredPitch=T.MathUtils.clamp(desiredPitch+dy*.0045,-.095,1.29);manual();}
  function zoom(factor){desiredRatio=T.MathUtils.clamp(desiredRatio*factor,.17,1.82);manual();}
  function span(){const [a,b]=pointers.values();return a&&b?Math.hypot(a.x-b.x,a.y-b.y):0;}
  canvas.addEventListener('pointerdown',e=>{
    if(e.pointerType==='mouse'&&e.button!==0)return;canvas.focus({preventScroll:true});canvas.setPointerCapture(e.pointerId);pointers.set(e.pointerId,{x:e.clientX,y:e.clientY});previousSpan=span();manual();
  });
  canvas.addEventListener('pointermove',e=>{
    const old=pointers.get(e.pointerId);if(!old)return;
    pointers.set(e.pointerId,{x:e.clientX,y:e.clientY});
    if(pointers.size===1)orbit(e.clientX-old.x,e.clientY-old.y);
    else {const s=span();if(s&&previousSpan)zoom(previousSpan/s);previousSpan=s;}
  });
  function release(e){if(pointers.delete(e.pointerId)){previousSpan=span();manual();lastTouch=performance.now();}}
  for(const ev of ['pointerup','pointercancel','lostpointercapture'])canvas.addEventListener(ev,release);
  canvas.addEventListener('wheel',e=>{e.preventDefault();zoom(Math.exp(T.MathUtils.clamp(e.deltaY*(e.deltaMode===1?14:1),-290,290)*.0013));},{passive:false});
  canvas.addEventListener('dblclick',()=>{if(performance.now()-lastTouch<1000)jump(preset);});
  canvas.addEventListener('keydown',e=>{
    const keys={ArrowLeft:()=>orbit(20,0),ArrowRight:()=>orbit(-20,0),ArrowUp:()=>orbit(0,13),ArrowDown:()=>orbit(0,-13),'+':()=>zoom(.85),'=':()=>zoom(.85),'-':()=>zoom(1.15),Home:()=>jump(0)};
    if(keys[e.key]){e.preventDefault();keys[e.key]();}
  });
  function update(dt,playing=true){
    if(playing&&!pointers.size && performance.now()>hold){
      const ease=Math.min((performance.now()-hold)/1400,1);
      desiredYaw+=dt*(Math.PI*2/360)*ease;
    }
    const k=1-Math.exp(-dt*9.8);
    yaw=T.MathUtils.lerp(yaw,desiredYaw,k);pitch=T.MathUtils.lerp(pitch,desiredPitch,k);
    ratio=T.MathUtils.lerp(ratio,desiredRatio,k);target.lerp(goal,k);
    const aspect=camera.aspect,viewHeight=Math.max(28.8,42.3/aspect),distance=viewHeight/(2*Math.tan(camera.fov*Math.PI/360))*ratio;
    const horizontal=distance*Math.cos(pitch);
    camera.position.set(target.x+Math.sin(yaw)*horizontal,target.y+Math.sin(pitch)*distance,target.z+Math.cos(yaw)*horizontal);
    camera.lookAt(target);camera.updateMatrixWorld(true);
  }
  function pose(azimuth,elevation,magnification) {
    yaw=desiredYaw=azimuth;pitch=desiredPitch=elevation;ratio=desiredRatio=magnification;
  }
  jump(0,true);return {camera,jump,update,manual,pose,get state(){return{yaw,pitch,ratio,preset,target:target.toArray()};}};
}
