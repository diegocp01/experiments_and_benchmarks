import {movingContacts} from './obstacles.js';
import {finderFrame} from './finder.js';
import {landShadows} from './land.js';
import * as T from 'three';
import {skyAndLight} from './sky.js';
import {makeAirport} from './airport.js';
import {makePerimeter} from './perimeter.js';
import {pavement} from './pavement.js';
import {airfield} from './ground.js';
import {makeJet} from './jet.js';
import {makeSpectators} from './spectators.js';
import {makeAudio} from './audio.js';
import {wake} from './wake.js';
import {lens} from './lens.js';
import {compose} from './camera.js';
import {flight,placements,clamp,v3,mix,seconds} from './math.js';
const $=id=>document.getElementById(id), body=document.body,canvas=$('screen');
const err=e=>{$('loadingText').textContent='Unable to load the scene. '+e.message;console.error(e)};
async function main(){
 const renderer=new T.WebGLRenderer({canvas,powerPreference:'high-performance',alpha:false,antialias:false});
 renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFShadowMap;
 renderer.info.autoReset=false;
 const scene=new T.Scene(),camera=new T.PerspectiveCamera(36,1,.13,6600);
 const sky=skyAndLight(scene,renderer),audio=makeAudio();
 const shade=landShadows();
 const airport=makeAirport(shade),people=makeSpectators(placements),jet=makeJet();
 const contacts=movingContacts(people);
 const neighbourhood=makePerimeter(shade);
 scene.add(airport.root,people.root,jet.root,neighbourhood);
 const surface=pavement(scene,people.people,shade.bake()),field=airfield(scene,surface.cast,contacts),effects=wake(scene,jet.root),finish=lens(renderer,surface.cast,contacts);
 let reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
 const parameters=new URLSearchParams(location.search);
 const testing=parameters.has('test');
 const resolution=testing&&parameters.has('native');
 let time=5.72,playing=false,volume=.8,muted=false,rate=1,mode=3,intro=true,manual=false,prior=3;
 let az=0,el=.12,radius=28,zoom=1,zoomGoal=1,wasPlaying=false,seeking=false,quality=1,budget=0,slow=0;
 function resize(){
   camera.aspect=innerWidth/innerHeight;
   let ratio=resolution?1:Math.min(devicePixelRatio,2,Math.sqrt(2460000/(innerWidth*innerHeight)))*quality;
   let w=Math.max(2,Math.round(innerWidth*ratio)),h=Math.max(2,Math.round(innerHeight*ratio));
   renderer.setSize(w,h,false);finish.resize(w,h);surface.resize(w,h);
 }
 resize();window.addEventListener('resize',()=>{resize();draw()});
 // Layer 5 is the reflection set viewed down the runway from the dirt.
 scene.traverse(o=>o.layers.enable(5));
 people.root.traverse(o=>o.layers.disable(5));
 field.root.traverse(o=>o.layers.disable(5));
 const target=v3();
 let wall=0,shutter;
 // A centred, low-discrepancy pattern for stills and film exposures.
 function taps(count){
   function halton(v,b){
     let k=1,d=0;
     while(v){k/=b;d+=k*(v%b);v=Math.floor(v/b)}
     return d;
   }
   const samples=Array.from({length:count},(_,i)=>[halton(i+1,2),halton(i+1,3)]);
   let x=0,y=0;
   for(const a of samples){x+=a[0]/count;y+=a[1]/count}
   return samples.map(a=>[a[0]-x,a[1]-y]);
 }
 function subframe(j,pattern){
    const offset=pattern[j],count=pattern.length;
    if(count>1)camera.setViewOffset(canvas.width,canvas.height,...offset,canvas.width,canvas.height);
    draw(j,count);
    if(count>1)camera.clearViewOffset();
 }
 function draw(j=0,count=1){
   const f=flight(time);
   jet.root.position.copy(f.pos);jet.root.quaternion.copy(f.orientation);
   if(!intro)wall=time;
   const optics=compose(camera,target,f,time,{mode,manual,az,el,radius,intro,zoom,reduced,rate,shutter,freeze:!playing&&!testing});
   if(mode===2)audio.perspective(camera,f);
   jet.update(time,f,optics.shutter,count);finderFrame(f,time);
   airport.update(wall,time);neighbourhood.userData.update(time,wall);sky.update(f.pos,camera,time);
   field.update(time,optics.hit,wall);effects(time,f,wall,optics.shutter);people.update(time,f.pos,optics.hit,wall);
   renderer.info.reset();
   renderer.shadowMap.autoUpdate=false;renderer.shadowMap.needsUpdate=true;
   surface.render(renderer,camera,f,time,wall,optics.direction);
   finish.render(scene,camera,jet.root,time,wall,optics.hit,optics.dust,optics,j,count);
 }
 function frameUI(){
   $('stamp').textContent='00:'+time.toFixed(2).padStart(5,'0');
   $('scrub').value=time;$('scrub').style.setProperty('--f',(time/seconds*100)+'%');
 }
 function sync(){audio.sync(time,playing&&!seeking,rate,muted?0:volume,mode)}
 function controls(){
   body.classList.toggle('intro',intro);
   $('play').setAttribute('aria-label',playing?'Pause':'Play');
   $('play').querySelector('path').setAttribute('d',playing?'M6 4H9V20H6ZM15 4H18V20H15Z':'M6 4L20 12L6 20Z');
   $('soundwave').setAttribute('d',muted?'M16 9L22 15M16 15L22 9':'M16 8Q20 12 16 16 M19 5Q26 12 19 19');
   $('sound').setAttribute('aria-label',muted?'Unmute':'Mute');
   $('volume').value=muted?0:volume*100;$('volume').style.setProperty('--f',$('volume').value+'%');
   $('speed').textContent=rate+'×';
   document.querySelectorAll('[data-view]').forEach(b=>b.setAttribute('aria-pressed',Number(b.dataset.view)===mode));
   frameUI();sync();
 }
 let changed=true;
 function selectView(n){
   mode=n;if(mode!==2)prior=mode;manual=false;zoomGoal=zoom=1;changed=true;controls();
 }
 let idleTimer;
 function awaken(){
    clearTimeout(idleTimer);body.classList.remove('idle');
    if(!intro&&playing&&!seeking)idleTimer=setTimeout(()=>{if(!$('dock').matches(':hover')&&!pointers.size&&playing)body.classList.add('idle')},2550);
 }
 function start(quiet=false){
   muted=quiet;intro=false;time=0;wall=time;playing=true;
   if(!quiet)audio.unlock();
   if(manual)controls();else selectView(mode);
   awaken();
 }
 function play(){
  if(intro)return start();
  if(!muted)audio.unlock();
  playing=!playing;if(time>=seconds)time=0;changed=true;controls();awaken();
 }
 function toggleSound(){if(muted||volume===0){audio.unlock();muted=false;if(!volume)volume=.8}else muted=true;controls()}
 function speed(){rate=rate===1?.5:rate===.5?.25:1;controls()}
 function full(){
  const action=document.fullscreenElement?document.exitFullscreen():document.documentElement.requestFullscreen?.();
  action?.catch(()=>{});awaken();
 }
 if(!document.fullscreenEnabled)$('full').style.display='none';
 function stepFrame(dir){
   if(intro||seeking||$('photo').disabled)return;
   playing=false;
   time=clamp(time+dir/48,0,seconds);
   changed=true;controls();awaken();
 }
 // Render the current composition at the user's aspect. Reuse the lens,
 // shadows and atmosphere, then restore the live viewport before yielding.
 function saveStill(){
   const button=$('photo');
   if(button.disabled||seeking)return;
   playing=false;controls();awaken();button.disabled=true;
   const limited=matchMedia('(pointer:coarse)').matches||renderer.capabilities.maxTextureSize<8192;
   const extent=limited?2048:3840;
   const ratio=Math.min(extent/Math.max(innerWidth,innerHeight),
      Math.sqrt((limited?3040000:8294400)/(innerWidth*innerHeight)));
   const W=Math.round(innerWidth*ratio),H=Math.round(innerHeight*ratio);
   const file='Afterburn-'+['Runway','Flyover','Orbit','Film'][intro&&!manual?0:mode]+'-'+time.toFixed(3)+'s.jpg';
   const saved=shutter;
   try{
     shutter=0;renderer.setSize(W,H,false);finish.resize(W,H,true);surface.resize(W,H);
     const pattern=taps(limited?4:8);
     for(let j=0;j<pattern.length;j++)subframe(j,pattern);
     canvas.toBlob(blob=>{
        button.disabled=false;
        if(!blob)return;
        const a=document.createElement('a');
        a.href=URL.createObjectURL(blob);a.download=file;
        document.body.appendChild(a);a.click();a.remove();
        setTimeout(()=>URL.revokeObjectURL(a.href),30000);
     },'image/jpeg',.984);
   }catch(e){button.disabled=false;console.warn('Still capture failed',e)}
   finally{shutter=saved;resize();changed=true;draw()}
 }
 $('photo').onclick=saveStill;
 $('start').onclick=()=>start();$('quiet').onclick=()=>start(true);$('play').onclick=play;$('replay').onclick=()=>{time=0;playing=true;if(!muted)audio.unlock();controls();awaken()};
 $('sound').onclick=toggleSound;$('speed').onclick=speed;$('full').onclick=full;
 $('clean').onclick=$('reveal').onclick=()=>{body.classList.toggle('clean');awaken()};
 $('volume').oninput=e=>{volume=Number(e.target.value)/100;muted=!volume;if(!muted)audio.unlock();controls()};
 $('scrub').onpointerdown=()=>{wasPlaying=playing;seeking=true;sync()};
 $('scrub').oninput=e=>{time=Number(e.target.value);changed=true;frameUI();sync()};
 function endSeek(){if(seeking){playing=wasPlaying;seeking=false;controls();awaken()}}
 window.addEventListener('pointerup',endSeek);window.addEventListener('pointercancel',endSeek);
 document.querySelectorAll('[data-view]').forEach(b=>b.onclick=()=>{selectView(Number(b.dataset.view));awaken()});
 const pointers=new Map();let pinch=0;
 let pinchDist=()=>{const [a,b]=[...pointers.values()];return Math.hypot(a.x-b.x,a.y-b.y)};
 if(matchMedia('(pointer:coarse)').matches)$('zoomHint').textContent='Pinch to zoom';
 canvas.onpointerdown=e=>{
    canvas.setPointerCapture(e.pointerId);canvas.classList.add('drag');
    pointers.set(e.pointerId,{x:e.clientX,y:e.clientY});if(pointers.size===2)pinch=pinchDist();
 };
 function dolly(k){
  zoomGoal=clamp(zoomGoal*k,.44,4.8);changed=true;
 }
 canvas.onpointermove=e=>{
   const last=pointers.get(e.pointerId);if(!last)return;
   const dx=e.clientX-last.x,dy=e.clientY-last.y;last.x=e.clientX;last.y=e.clientY;
   if(pointers.size===2){const d=pinchDist();if(pinch>0&&d>0)dolly(d/pinch);pinch=d;return}
   if(!dx&&!dy)return;
   if(!manual){
     const v=v3().subVectors(camera.position,target);
     az=Math.atan2(v.x,v.z);el=Math.asin(clamp(v.y/v.length(),-1,1));radius=clamp(v.length(),18,46);
     if(camera.aspect>.9){const sy=Math.tan(camera.fov*Math.PI/360)*v.length();zoomGoal=zoom=clamp(radius*.3443/sy,.79,3.6)}
     manual=true;mode=2;controls();
   }
   az-=dx*.007/Math.sqrt(zoom);el=clamp(el+dy*.006/Math.sqrt(zoom),Math.max(-1.49,Math.asin(clamp((.52-target.y)/radius,-1,1))),1.505);
   changed=true;$('hint').style.opacity=0;
 };
 canvas.onlostpointercapture=e=>{pointers.delete(e.pointerId);if(!pointers.size)canvas.classList.remove('drag')};
 canvas.onpointercancel=canvas.onpointerup=canvas.onlostpointercapture;
 canvas.onwheel=e=>{e.preventDefault();dolly(Math.exp(-clamp(e.deltaY*(e.deltaMode===1?18:1),-230,230)*(e.ctrlKey?.009:.0017)));awaken()};canvas.ondblclick=()=>selectView(prior);
 window.addEventListener('pointermove',awaken);window.addEventListener('pointerdown',awaken);
 window.addEventListener('keydown',e=>{
   if(e.metaKey||e.altKey||e.ctrlKey)return;
   if(e.target.tagName==='INPUT'&&e.key.startsWith('Arrow'))return;
   awaken();switch(e.key.toLowerCase()){
     case ' ':e.preventDefault();play();break;
     case 'm':if(!intro)toggleSound();break;
     case 'h':$('clean').click();break;
     case 'f':full();break;
     case ',':e.preventDefault();stepFrame(-1);break;
     case '.':e.preventDefault();stepFrame(1);break;
     case 'p':if(!e.repeat)saveStill();break;
     case 'r':if(intro)start();else $('replay').click();break;
     case 's':speed();break;
     case '1':case '2':case '3':case '4':selectView(+e.key-1);break;
     case 'arrowright':case 'arrowleft':if(!intro){time=clamp(time+(e.key==='ArrowRight'?1:-1)*.2,0,seconds);changed=true;frameUI();sync()}break;
   }
 });
 let background=false;
 document.addEventListener('visibilitychange',()=>{if(document.hidden){background=playing;playing=false;sync()}else if(background){playing=true;last=performance.now();controls()}});
 await Promise.all([surface.ready,sky.ready,audio.ready]);
 controls();wall=time;draw();
 jet.capture(scene,renderer,[jet.root,people.root,field.root],resolution);
 draw();body.classList.add('ready');
 let last=performance.now(),lastDraw=0,passIndex=0;
 const stillPattern=taps(5);
 window.addEventListener('resize',()=>{changed=true});

 function tick(now){
   let dt=clamp((now-last)*.001,0,.5);last=now;
   if(!document.hidden){
    if(playing&&!seeking){
      time=audio.advance(time,dt,rate);
      if(time>=seconds){
        time=0;
        if(!manual)selectView((mode+1)%4);
      }
      wall=time;frameUI();sync();
    }else if(intro){wall+=dt*.32}
    if(Math.abs(zoom-zoomGoal)>.0005){zoom=mix(zoom,zoomGoal,1-Math.exp(-dt*15));changed=true}
    if(playing||changed||(intro&&now-lastDraw>48)){
      draw();changed=false;lastDraw=now;passIndex=0;
      if(playing&&!testing&&!seeking){
        budget++;if(dt>.032)slow++;
        if(budget===49){if(slow>31&&quality>.65){quality*=.81;resize()}budget=0;slow=0}
      }
    }else if(!intro&&!playing&&!seeking&&!testing&&now-lastDraw>139&&passIndex<stillPattern.length){
      // Refine the exact frozen moment without advancing animation or audio.
      subframe(passIndex++,stillPattern);
    }
   }
   requestAnimationFrame(tick)
 }
 if(testing){
   // All sub-exposures follow the same deterministic simulation. Objects
   // continue to move inside the shutter, including cloth and wheel hubs.
   function capture(t,n=3,count=4,duration=1/96,poster=false){
     intro=poster;playing=false;mode=n;manual=false;zoom=1;
     const saved=shutter;
     shutter=duration/count;
     const pattern=taps(count);
     for(let j=0;j<count;j++){
       time=wall=clamp(t+((j+.5)/count-.5)*duration,0,seconds);
       subframe(j,pattern);
     }
     shutter=saved;return canvas.toDataURL('image/jpeg',.985).split(',')[1];
   }
   window.review={capture,mix:async(n=0)=>(await audio.ready)[n],setShutter:s=>shutter=s,frame(t,n,hero=false,ui=false,theta=null,elevation=.15,d=27){
     intro=hero;time=wall=t;playing=false;selectView(n);body.classList.toggle('clean',!ui);$('reveal').style.display='none';
     if(theta!==null){mode=2;az=theta;el=elevation;radius=d;manual=true}
     draw();return [renderer.info.render.calls,renderer.info.render.triangles,camera.position.toArray(),camera.fov]
   },play:()=>{last=performance.now();requestAnimationFrame(tick)}};
 }else requestAnimationFrame(tick);
}
main().catch(err);
