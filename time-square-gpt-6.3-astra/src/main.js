import interiors from './assets/interiors.jpg';
import spire from './assets/spire.png';
import one from './assets/one-times-square.jpg';
import plaza from './assets/plaza.jpg';
import cola from './assets/coca-cola.jpg';
import vendor from './assets/vendor.jpg';
import brick from './assets/brick.jpg';
import {newGame,reset,jump,advance,TIME,STILL,clamp,FORK,STAIRS,CUT} from './game.js';
import {sound} from './sound.js';
import {graphics} from './scene.js';
import midtown from './assets/midtown.jpg';
import towers from './assets/towers.jpg';
import queue from './assets/queue.png';
import shelter from './assets/shelter.png';
import avenue from './assets/avenue.jpg';
import district from './assets/district.jpg';

const $=id=>document.getElementById(id);
const canvas=$('game'),hud=$('hud'),audio=sound();
const look={yaw:0,pitch:0,zoom:0},keys=new Set();
let touch=matchMedia('(pointer: coarse)').matches || navigator.maxTouchPoints>0;
let paused=false,muted=false,clean=false,best=0,sec=0,current='';
try{best=+localStorage.getItem('sq.best')||0}catch{}
const g=newGame((name,val)=>{
  audio.event(name,val);
  if(name==='win'){
    if(!best||g.time<best){best=g.time;try{localStorage.setItem('sq.best',String(best))}catch{}}
  }
});
const joystick={id:null,x:0,z:0};
const points=new Map();
let leapId=null;
const releaseStick=()=>{
  joystick.id=null;joystick.x=joystick.z=0;
  $('stick').style.transform='';
}
function clearInput(){
  releaseStick();keys.clear();points.clear();leapId=null;canvas.classList.remove('dragging');g.buffer=0;
  $('leap').classList.remove('active');
}
function center(){
  look.yaw=look.pitch=look.zoom=0;
}
function restart(){
  clearInput();paused=false;center();sec=0;reset(g);current='';show(true);updateHUD();
}
function show(value){
  clean=!value;hud.classList.toggle('clean',clean);
}
function pause(){
  if(g.mode==='dead'||g.mode==='won')return;
  paused=!paused;clearInput();updateHUD();
  if(paused){show(true)}
  audio.tick(0,g.time,g.progress,paused?'paused':g.mode,g.intro,look.yaw);
}
function mute(){
  audio.mute(muted=!muted);$('mute').classList.toggle('muted',muted);
  $('mute').title=(muted?'Unmute':'Mute')+' sound (M)';
  $('mute').setAttribute('aria-label',$('mute').title);
}
function leap(){
  if(paused||g.mode==='ready')return;
  if(g.mode==='dead'||g.mode==='won')restart();else jump(g);
}
function controls(){
  const start=()=>audio.start();
  document.addEventListener('pointerdown',start,{capture:true});
  for(const [id,act] of Object.entries({mute,clean:()=>show(false),pause,resume:pause,retry:restart})){
    $(id).onclick=e=>{e.currentTarget.blur();act()};
  }
  addEventListener('keydown',e=>{
    if(e.metaKey||e.altKey||e.ctrlKey)return;
    const k=e.code;
    if(!['KeyW','KeyA','KeyS','KeyD','ArrowUp','ArrowLeft','ArrowDown','ArrowRight','Space','Equal','Minus','NumpadAdd','NumpadSubtract','KeyH','KeyM','KeyP','KeyR','Escape','KeyC'].includes(k))return;
    if(e.target instanceof HTMLButtonElement&&k==='Space')return;
    e.preventDefault();
    if(g.mode==='ready'||e.repeat)return;
    start();keys.add(k);
    switch(k){
      case 'Space':leap();break;
      case 'Equal':case 'NumpadAdd':zoom(.18);break;
      case 'Minus':case 'NumpadSubtract':zoom(-.18);break;
      case 'KeyM':mute();break;
      case 'KeyH':if(!paused)show(clean);break;
      case 'KeyR':restart();break;
      case 'KeyC':center();break;
      case 'KeyP':case 'Escape':pause();break;
    }
  });
  addEventListener('keyup',e=>keys.delete(e.code));
  const suspend=()=>{
    clearInput();
    if(g.mode==='playing'&&g.time>0&&!paused)pause();
  }
  addEventListener('blur',suspend);
  document.addEventListener('visibilitychange',()=>{if(document.hidden)suspend()});
  const movePad=e=>{
    const rect=$('pad').getBoundingClientRect();
    const x=e.clientX-(rect.x+rect.width/2), z=e.clientY-(rect.y+rect.height/2);
    const mag=Math.hypot(x,z);
    const rate=mag<5?0:Math.min(1,(mag-5)/24)/mag;
    joystick.x=x*rate;joystick.z=z*rate;
    const scale=Math.min(1,32/Math.max(mag,1));
    $('stick').style.transform='translate('+x*scale+'px,'+z*scale+'px)';
  }
  function zoom(delta){
    if(!paused&&(g.mode!=='ready'||!g.heat))look.zoom=clamp(look.zoom+delta,-.85,1.1);
  }
  canvas.addEventListener('wheel',e=>{
    e.preventDefault();
    start();
    const units=e.deltaMode===1?16:e.deltaMode===2?innerHeight:1;
    zoom(-e.deltaY*units*(e.ctrlKey?.012:.00165));
  },{passive:false});
  let recent=-1e3;
  const separation=()=>{
    const [a,b]=points.values();
    return Math.hypot(a.x-b.x,a.y-b.y);
  }
  canvas.addEventListener('pointerdown',e=>{
    if(paused||e.button!==0||(g.mode==='ready'&&g.heat>0))return;
    canvas.setPointerCapture(e.pointerId);
    if(e.pointerType!=='mouse'){
      touch=true;hud.classList.add('touch');
      if((g.mode==='dead'||g.mode==='won')&&clean){restart();return}
      if(g.mode==='playing'&&e.clientY>innerHeight*.5&&e.clientX<innerWidth*.44&&points.size===0){
        joystick.id=e.pointerId;movePad(e);return;
      }
      if(g.mode==='playing'&&e.clientY>innerHeight*.54&&e.clientX>innerWidth*.6&&points.size===0){
        leapId=e.pointerId;$('leap').classList.add('active');leap();return;
      }
      if(g.mode!=='ready'&&points.size===0&&performance.now()-recent<300){
        if(clean)show(true);else center();
        recent=-1e3;return;
      }
      recent=points.size===0?performance.now():-1e3;
    }
    points.set(e.pointerId,{x:e.clientX,y:e.clientY});
    canvas.classList.add('dragging');
  });
  canvas.addEventListener('pointermove',e=>{
    if(paused)return;
    if(e.pointerId===joystick.id)movePad(e);
    const point=points.get(e.pointerId);
    if(!point)return;
    const before=points.size===2?separation():0;
    const dx=e.clientX-point.x,dy=e.clientY-point.y;
    point.x=e.clientX;point.y=e.clientY;
    if(points.size===2){
      zoom((separation()-before)*.006);return;
    }
    const rate=(e.pointerType==='mouse'?.0044:.0062)*(1-.29*look.zoom);
    look.yaw+=dx*rate;
    look.pitch=clamp(look.pitch+dy*rate,-1.44+.68*g.heat,1.47-.51*g.heat);
    if(Math.abs(dx)+Math.abs(dy)>3)recent=-1e3;
  });
  const up=e=>{
    if(e.pointerId===joystick.id)releaseStick();
    if(e.pointerId===leapId){leapId=null;$('leap').classList.remove('active')}
    points.delete(e.pointerId);
    if(!points.size)canvas.classList.remove('dragging');
  };
  canvas.addEventListener('lostpointercapture',up);
  document.addEventListener('pointerup',up);
  document.addEventListener('pointercancel',up);
}
const two=n=>String(n).padStart(2,'0');
const introClock=$('introClock'),introTime=$('introTime'),introRing=$('introRing');
function updateHUD(){
  const state=paused?'paused':g.mode==='won'&&g.winTime<4.3?'ending':g.mode;
  const remaining=STILL-g.intro;
  introClock.hidden=state!=='ready'||remaining<=0;
  if(!introClock.hidden){
    const label='00:'+two(Math.ceil(remaining-1e-8));
    if(introTime.textContent!==label)introTime.textContent=label;
    introRing.style.strokeDashoffset=g.intro/STILL;
  }
  if(current!==state){
    current=state;
    hud.classList.toggle('touch',touch);
    hud.classList.toggle('playing',state==='playing');
    hud.hidden=state==='ready';
    canvas.setAttribute('aria-label',state==='ready'?'Times Square. Drag to look around. Scroll or pinch to zoom.':'The floor is lava. Use arrows to move and Space to jump to the roof.');
    hud.classList.toggle('won',state==='won');
    const result=state==='dead'||state==='won'||paused;
    $('dialog').hidden=!result;
    $('clock').hidden=state!=='playing';
    $('pause').hidden=state==='ending'||state==='won'||result;
    if(result){
      $('eyebrow').textContent=paused?'Times Square':state==='won'?'Rooftop reached':'Run failed';
      $('headline').textContent=paused?'Paused':state==='won'?'You made it':g.reason;
      $('stats').textContent=paused?(touch?'Drag to look. Double-tap the middle to recenter or restore the HUD.':'Arrows or WASD to move  ·  Space to jump  ·  Drag to look  ·  Scroll to zoom  ·  C to center  ·  H to hide controls'):
       state==='won'?(g.shortcut?'Shortcut':'Main route')+'  ·  '+g.time.toFixed(2)+'s  ·  Best '+best.toFixed(2)+'s':
       Math.floor(g.progress*100)+'% of the route  ·  '+g.time.toFixed(2)+'s';
      $('resume').hidden=!paused;
    }
  }
  hud.classList.toggle('erupting',g.heat>0&&state==='ready');
  hud.classList.toggle('waiting',state==='playing'&&g.time===0);
  const n=Math.max(0,Math.ceil((TIME-g.time)*100-.00001));
  $('timer').textContent=two(Math.floor(n/6000))+':'+two(Math.floor(n/100)%60);
  $('decimal').textContent='.'+two(n%100);
  $('meter').style.transform='scaleX('+n/(TIME*100)+')';
  $('timer').style.color=n<1000?'#ff7641':'';
  const turned=Math.cos(look.yaw)<.65||Math.abs(look.pitch)>.76;
  const txt=turned?(touch?'Double-tap to face the route':'Press C to face the route'):
    g.time===0&&g.last===0?(touch?'Tap Jump to reach the next taxi':'Space to jump  ·  Arrow keys to move'):
    g.last===1?(touch?'Move forward and jump to the bus':'Hold ↑ and press Space to reach the bus'):
    g.last===FORK?'Left · Cabs     /     Right · Shortcut':
    g.last===CUT?'Shortcut  ·  Jump from the edge':
    g.last===STAIRS?'Zigzag up the fire escape':g.last===2?'Jump near the front of the bus':'';
  $('tip').textContent=state==='playing'?txt:'';
  $('zone').textContent=g.last>=STAIRS&&g.last!==CUT?'Fire escape':'Reach the roof';
  $('count').textContent=Math.floor(g.progress*100)+'%';
}
async function boot(){
  const images=await Promise.all([avenue,district,towers,queue,shelter,midtown,vendor,brick,cola,plaza,spire,one,interiors].map(async url=>{
    const img=new Image();img.src=url;await img.decode();return img;
  }));
  const draw=graphics(canvas,g,look,images);
  await audio.prepare();
  controls();updateHUD();
  let last=null,acc=0,turn=null;
  const pressed=(a,b)=>Number(keys.has(a)||keys.has(b));
  function frame(now){
    const dt=last===null?0:clamp((now-last)/1000,0,.1);last=now;
    if(!paused&&!document.hidden){
      const before=g.intro;
      const x=pressed('KeyD','ArrowRight')-pressed('KeyA','ArrowLeft')+joystick.x;
      const z=pressed('KeyS','ArrowDown')-pressed('KeyW','ArrowUp')+joystick.z;
      const s=Math.sin(look.yaw),c=Math.cos(look.yaw);
      sec+=dt;acc+=dt;
      while(acc>=1/120-1e-9){
        advance(g,1/120,x*c-z*s,z*c+x*s);acc-=1/120;
      }
      if(before<STILL && g.intro>=STILL){
        // Return by the shortest arc even if the viewer made several full turns.
        clearInput();
        turn={yaw:Math.atan2(Math.sin(look.yaw),Math.cos(look.yaw)),pitch:look.pitch,zoom:look.zoom};
      }
      if(turn){
        // Recover from steep tilts and telephoto zoom first. Swing around
        // while still close to the axis, then retreat in the route direction.
        const retain=(a,b)=>{
          const t=clamp((g.heat-a)/(b-a),0,1);
          return 1-t*t*(3-2*t);
        };
        // Give street-level reactions a beat before swinging back. A
        // rear-facing view needs more of the reveal to complete its turn.
        const hold=.21*(1-Math.min(1,Math.abs(turn.yaw)/3.2)**3);
        look.yaw=retain(.035+hold,.82)*turn.yaw;
        look.pitch=retain(.015,.43)*turn.pitch;
        look.zoom=retain(.11,.49)*turn.zoom;
        if(g.mode!=='ready'){turn=null;center();clearInput()}
      }
      updateHUD();draw(dt,sec,clean);
    }
    audio.tick(dt,g.time,g.progress,paused?'paused':g.mode,g.intro,look.yaw);
    requestAnimationFrame(frame)
  }
  draw(0,0);$('loading').hidden=true;
  requestAnimationFrame(frame);
}
requestAnimationFrame(async()=>{try{await boot()}catch(err){console.error(err);$('loadText').textContent='Could not start 3D. Open this file in a browser with WebGL 2 enabled.'}});
