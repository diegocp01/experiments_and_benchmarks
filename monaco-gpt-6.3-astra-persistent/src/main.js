import {elapsedAfterFlag,finale} from './finish.js'
import {raceBroadcast} from './broadcast.js'
import {VERDICT_AT} from './story.js'
import {createReplay} from './replay/player.js'
import {governor} from './film/budget.js'
import {createEffects} from './effects.js'
import * as T from 'three'
import {cameraFilm} from './film/camera.js'
import {makeLab} from './lab.js'
import {guidance} from './guide.js'
import {createCar} from './car.js'
import {createTerrace} from './terrace.js'
import {createSim,HANDOFF,DT} from './sim.js'
import {track,sample,L,diff,balconyS,wrap} from './track.js'
import {Director,positionModel,anchorTerrace,modes,clamp,ease} from './director.js'
import {road} from './world/road.js'
import {coast} from './world/coast.js'
import {skyAndLight,sunDir} from './world/lighting.js'
import {createSunfield} from './world/sunfield.js'
import {loadMaps} from './world/materials.js'
import {makeFeeds} from './feeds.js'
import {at,pos,vec} from './world/mesh.js'
import {controls} from './input.js'
import {RaceSound} from './audio.js'
const $=x=>document.getElementById(x)
const started=performance.now(),query=new URLSearchParams(location.search),dev=query.has('dev')
const recording=query.has('record')&&query.get('practice')!=='hairpin'
let waitingForTake=recording
const canvas=$('view'),ui=$('ui')
const sim=createSim(track)
const renderer=new T.WebGLRenderer({canvas,alpha:false,antialias:false,powerPreference:'high-performance',preserveDrawingBuffer:false})
renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFSoftShadowMap
renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=1.1
renderer.info.autoReset=false
const scene=new T.Scene(),camera=new T.PerspectiveCamera(70,1,.021,6500)
// Layer 1 carries near detail. Auxiliary cameras see layer 2 proxies.
camera.layers.enable(1)
let light,feeds,guide,lab,sunfield,circuit,lens,effects,budget,replay,closing,broadcast
const sound=new RaceSound()
const mirror=new T.WebGLRenderTarget(512,144),tv=new T.WebGLRenderTarget(384,216),phone=new T.WebGLRenderTarget(320,180)
phone.texture.colorSpace=mirror.texture.colorSpace=tv.texture.colorSpace=T.SRGBColorSpace
const cars=sim.cars.map(c=>{const m=createCar({...c,hero:c.id===3,mirrorTexture:mirror.texture});scene.add(m.root);return m})
const hero=cars[3]
const state={loading:true,paused:dev&&query.has('pause'),staged:false,hidden:false,rate:1,quality:1,assistLine:false,freeze:false,settings:false,count:0}
let practiceStart=null
let input,dir,terrace,world,prev=0,acc=0,last=0,perf={fps:0,load:0,calls:0,triangles:0,physics:0,render:0},frame=0
function resize(){
 const w=innerWidth,h=innerHeight
 const d=Math.min(devicePixelRatio,Math.sqrt(2100000/(w*h)))*state.quality
 renderer.setPixelRatio(d);renderer.setSize(w,h,false);camera.aspect=w/h;camera.updateProjectionMatrix()
}
// Hold on the actual first frame while the player starts screen capture.
// No recording permissions or media streams are involved. The same gesture
// that starts the simulation also unlocks the browser audio context.
function startTake(){
 if(!waitingForTake||state.loading)return
 sound.resume()
 waitingForTake=false
 prev=acc=0
}
function action(code){
 if(code==='Enter'&&waitingForTake){startTake();return}
 const run=sim.time>=HANDOFF
 if(dev&&code==='Backquote'){lab?.toggle();return}
 if(code==='KeyM'){sound.muted=!sound.muted;return}
 if((run||dev)&&replay?.action(code))return
 if(code==='Enter'&&state.ending){state.skipFinish=true;return}
 if(code==='KeyL'&&(run||dev))state.assistLine=!state.assistLine
 if(code==='KeyP'||code==='Escape'){if(!run&&!dev)return;state.paused=!state.paused;state.settings=state.paused;prev=0;return}
 if(!run&&!dev)return
 if(code==='KeyH')state.hidden=!state.hidden
 if(code==='KeyT')sim.assists.auto=!sim.assists.auto
 if(code==='KeyC')dir.change((dir.mode+1)%10)
 if(code==='KeyB')dir.rear=true
 if(code==='KeyR')restart(true)
 if(dev&&code==='KeyF')dir.change(dir.mode===10?0:10)
 if(dev&&code==='Period')stepFrames(1,input.read())
}
function resetView(){
 state.skipFinish=state.ending=false
 closing?.reset();lens?.reset();broadcast?.reset()
}
function restart(skip=true){
 resetView()
 waitingForTake=recording&&!skip
 if(!skip)practiceStart=null
 if(practiceStart){
   const assists={...sim.assists}
   sim.restore(practiceStart)
   Object.assign(sim.assists,assists)
 }else sim.reset(skip)
 state.staged=!!practiceStart
 effects.reset();replay?.reset();state.paused=state.settings=state.hidden=false;dir.reset();input.clear();prev=acc=0
}
function stageHairpin(){
 // Run the field to the exit of Mirabeau so every car has its real tire
 // loads, line and gap. Retries restore the same traffic and lap clock.
 sim.reset(true)
 const gas={throttle:1}
 for(let i=0;i<Math.round(28/DT);i++)sim.step(DT,gas)
 practiceStart=sim.save()
 restart()
}
function layout(){
 ui.innerHTML=`<div id="count" hidden></div><div id="reveal" hidden>YOU HAVE CONTROL.</div>
 <div id="practice" hidden><b>Fairmont Hairpin</b><span>Hold W to drive　·　R to retry</span><span>Hold Gas to drive</span></div>
 <div id="race" hidden><b></b><span></span><strong></strong></div>
 <div id="tip" hidden>W Accelerate　 S Brake　 A / D Steer　 Space Deploy　 P Options</div>
 <div id="touch" hidden><div><button data-key="KeyA">◀</button><button data-key="KeyD">▶</button></div><div><button data-key="Space">ERS</button><button data-key="KeyS">Brake</button><button data-key="KeyW">Gas</button></div><aside><button data-key="KeyC">Camera</button><button data-key="KeyP">Ⅱ</button></aside></div>
 <div id="pause" hidden><section class="sheet"><small>MONACO GRAND PRIX　 /　 THE FINAL LAP</small><h1>Race paused</h1>
 ${Object.entries({auto:'Automatic gears',traction:'Traction control',brake:'Braking assist',steering:'Steering assist'}).map(([key,label])=>'<label>'+label+'<input type="checkbox" id="opt'+key+'"></label>').join('')}
 <label>Dynamic racing line<input type="checkbox" id="optLine"></label>
 <label>Look into corners<input type="checkbox" id="optCorner" checked></label>
 <label>Graphics<select id="quality"><option value="auto">Adaptive</option><option value="cinema">Full detail</option><option value="balanced">Balanced</option><option value="performance">Performance</option></select></label>
 <p>W / S　Throttle and brake　·　 A / D　Steer<br>Space　Deploy　·　 Shift / Ctrl　Gears　·　 T　Auto<br>C　Camera　·　 B　Look back　·　 H　HUD　·　 M　Mute<br>V　Replay　·　 L　Racing line</p>
 <button id="resume" class="primary">Continue</button> <button id="review">Replay</button> <button id="retry">Retry</button> <button id="intro">Balcony</button>
 <details id="credits"><summary>Credits and sources</summary>
 <p>Original race, teams and drivers. Rendered with Three.js. Circuit plan adapted from Tomislav Bacinger’s f1-circuits. Materials and lighting include Poly Haven assets.</p>
 <p>Sound effects generated with <a href="https://elevenlabs.io/" target="_blank" rel="noopener noreferrer">ElevenLabs</a>. Additional field recordings from Freesound and PDSounds. Original dialogue rendered with Kokoro.</p>
 <p>Map data © <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer">OpenStreetMap contributors</a> under ODbL 1.0. IGN BD ORTHO® and BD TOPO® under Licence Ouverte 2.0, accessed 20–21 December 2026.</p>
 <p>Modified Copernicus DEM. Copernicus WorldDEM-30 © DLR e.V. 2010–2014 and © Airbus Defence and Space GmbH 2014–2018 provided under COPERNICUS by the European Union and ESA. All rights reserved.</p></details>
 </section></div>`
 for(const k in sim.assists){const el=$('opt'+k);if(el)el.onchange=()=>sim.assists[k]=el.checked}
 $('quality').onchange=()=>budget.select($('quality').value)
 $('optLine').onchange=()=>state.assistLine=$('optLine').checked
 $('optCorner').onchange=()=>dir.cornerView=$('optCorner').checked
 $('review').onclick=()=>replay?.open()
 $('resume').onclick=()=>action('KeyP');$('retry').onclick=()=>restart(true);$('intro').onclick=()=>restart(false)
}
function hud(){
 const t=sim.time+1e-8,c=sim.player,elapsed=t-HANDOFF,f=!!c.finish
 ui.hidden=state.hidden&&!state.settings
 $('count').hidden=t>=18;$('count').textContent='00:'+String(Math.ceil(18-t)).padStart(2,'0')
 const run=elapsed>=-1e-5&&!state.ending
 broadcast.update(sim,state)
 $('practice').hidden=!state.staged||state.settings
 $('race').hidden=$('touch').hidden=!run||state.settings
 $('reveal').hidden=!run||elapsed>2.9||state.settings
 $('tip').hidden=recording||!run||elapsed>12||state.settings
 $('reveal').style.opacity=1-ease(1.5,2.9,elapsed)
 $('tip').style.opacity=ease(.45,1.7,elapsed)*(1-ease(9,12,elapsed))
 if(run){
  const rc=$('race').children
  rc[0].textContent='P'+c.pos;rc[1].textContent=f?'FINISH':'LAP '+c.lap+'/2';rc[2].textContent=Math.round(c.v*3.6)+' KM/H'
 }
 $('pause').hidden=!state.settings
 if(state.settings)$('review').hidden=!replay||replay.tape.frames<2
 if(state.settings)$('optLine').checked=state.assistLine
 if(state.settings)for(const k in sim.assists){let el=$('opt'+k);if(el)el.checked=sim.assists[k]}
}
function advance(dt,keys){
 const start=performance.now()
 acc+=dt*state.rate
 while(acc>=DT-1e-8){
  const before=sim.running
  sim.step(DT,keys)
  if(Math.round(sim.time*120)%2===0)effects.sample(sim)
  if(elapsedAfterFlag(sim)<4.1)replay?.record(keys)
  if(elapsedAfterFlag(sim)>=25){state.paused=true;state.settings=false;acc=0;break}
  if(!before&&sim.running){dir.reset();input.consume()}
  if(keys.shift){keys.shift=0;input.consume()}
  acc-=DT
 }
 perf.physics=performance.now()-start
}
const liveSim=sim
function draw(dt=0,keys={}){
 const playing=!!replay?.active,sim=replay?.current||liveSim
 const enter=performance.now(),t=sim.time,p=sim.player,prevPos=camera.position.clone()
 const after=playing?-1:elapsedAfterFlag(sim)
 state.ending=after>=1.5
 const result=state.skipFinish||after>=VERDICT_AT
 const screenScale=Math.min(1,Math.tan(camera.fov*Math.PI/360)/.49)
 renderer.info.reset()
 let carX=1e8
 for(let c of sim.cars){
  let m=cars[c.id];positionModel(m,c)
  const distance=m.root.position.distanceTo(prevPos),delta=diff(balconyS,c.s)
  if(Math.abs(delta)<Math.abs(carX))carX=delta
  m.root.visible=c.id===3||distance<485||frame<2
  if(!m.root.visible)continue
  m.update(c,{time:t,dt,distance:distance*screenScale,helmetFade:state.ending&&c.id===3&&dir.mode===0?1-ease(1.71,1.86,after):!playing&&c.id===3?ease(22.899,22.941,t)*(t<23.1?1:0):0,cockpit:!state.loading&&c.id===3&&dir.mode===0&&(!state.ending||after<1.71)&&(playing||t>=22.94)&&!dir.rear,celebrate:c.finish&&c.pos<4?t-HANDOFF-c.finish:0,tunnel:sample(c.s).tunnel,quality:state.quality})
 }
 dir.update(sim,dt,keys,playing)
 const ceremony=state.ending?closing.shoot(sim,world,result):-1
 const distance=camera.position.distanceTo(terrace.root.position)
 terrace.update({renderer,sunDir,time:t,dt,camera,carX,carXs:sim.cars.map(c=>diff(balconyS,c.s)),celebrate:!!p.finish,distance,quality:state.quality})
 const tunnel=ease(1519,1530,wrap(p.s))*(1-ease(1947,1955,wrap(p.s)))*((playing||t>23)&&dir.mode!==9&&dir.mode!==10&&!state.ending?1:0)
 light.update(camera,tunnel,p.s,distance<10);sunfield.update(light.sun)
 const ctx={time:t,dt,camera,sim,cars,quality:state.quality,ceremony}
 circuit.update(camera,sim);world.update(ctx);effects.update(ctx)
 guide.update(sim,state,!state.ending&&(sim.running||dev&&dir.mode===10));lab?.update(sim)
 const tr=performance.now()
 feeds({sim,t,cockpit:!state.ending&&(playing||t>22.38)&&dir.mode<=1,distance,force:state.loading||state.freeze&&dt===0})
 if(!playing&&t>22.29&&t<23.195||state.loading&&t>=HANDOFF)hero.captureReflections?.(renderer,scene,camera,ease(23.067,23.11,t))
 if(state.ending||distance<32&&dir.mode!==10||dir.mode===7||dir.mode===8||dir.mode===10)world.water.reflect(renderer,camera,t)
 lens.render(scene,camera,sim,cars,dir,state)
 perf.render=performance.now()-tr;perf.triangles=renderer.info.render.triangles;perf.calls=renderer.info.render.calls
 if(!state.loading&&!playing)hud()
 if(!state.loading)sound.update(sim,camera,cars,dt,playing?replay.paused:state.paused||state.staged||waitingForTake,playing?(dir.rear?4:dir.mode):t<HANDOFF?-1:p.finish?11:dir.mode)
 perf.draw=performance.now()-enter;perf.frame=frame
 frame++
}
function loop(now){
 const dt=prev?Math.min(.15,(now-prev)*.001):0
 prev=now
 if(dt>0)perf.fps+=(1/dt-perf.fps)*.06
 const keys=input.read()
 if(replay?.active){
   if(!state.freeze)replay.update(document.hidden?0:dt,keys)
 }else if(!state.paused&&!document.hidden&&!waitingForTake){
   budget.frame(dt,sim.time)
   dir.rear=sim.running&&keys.rear
   if(keys.throttle>.05)state.staged=false
   if(dir.mode!==10&&!state.staged)advance(dt,keys)
 }
 if(!state.freeze)draw(dt,keys)
 requestAnimationFrame(loop)
}
function stepFrames(n=1,keys={}){
 if(replay?.active){replay.pause();replay.seek(replay.current.time+n*DT);draw(0,keys);return}
 state.paused=true
 const rate=state.rate
 state.rate=1
 for(let i=0;i<n;i++)advance(DT,{...keys})
 state.rate=rate
 draw(0,keys)
}
function api(){
 const seek=(time)=>{
  resetView();sim.reset(time>=HANDOFF);effects.reset();replay?.reset()
  dir.reset();prev=acc=0
  stepFrames(Math.max(0,Math.round((time-sim.time)/DT)))
 }
 return {ready:true,sim,replay,state,budget,perf,track,camera,dir,renderer,scene,terrace,cars,world,sound,input,draw,seek,circuit,sunfield,light,lens,effects,
   advance:stepFrames,resetView,at:(s,v,d=0)=>{resetView();effects.reset();sim.place(s,v,d);replay?.reset();state.paused=true;prev=acc=0;dir.reset();draw()},
   view:i=>{if(replay?.active)replay.camera(i);else dir.change(i);draw()},pause:(b=true)=>{if(replay?.active)b?replay.pause():replay.play();else state.paused=b;prev=0},
   run:()=>{state.freeze=false;if(replay?.active)replay.play();else state.paused=false;prev=0},
   restart,summary:()=>({time:sim.time,perf,position:camera.position.toArray(),player:sim.player,stats:sim.stats})}
}
async function boot(){
 canvas.style.visibility='hidden';ui.hidden=true;resize();addEventListener('resize',resize)
 const [maps,apartment]=await Promise.all([loadMaps(),createTerrace({tvTexture:tv.texture,phoneTexture:phone.texture,quality:1}),sound.ready])
 lens=cameraFilm(renderer,maps);budget=governor(state,resize,lens);light=skyAndLight(scene,renderer,maps);circuit=road(scene,maps,sim);world=coast(scene,maps,apartment)
 effects=createEffects(scene,maps);terrace=apartment;feeds=makeFeeds(renderer,scene,camera,mirror,tv,terrace,cars,phone);anchorTerrace(terrace);scene.add(terrace.root)
 dir=new Director(camera,terrace,hero);guide=guidance(scene)
 const built=new T.Group();built.add(circuit,world.root);scene.add(built)
 sunfield=createSunfield(renderer,built,terrace)
 input=controls(canvas,dir,action);layout()
 if(recording){
   canvas.style.cursor='none'
   canvas.addEventListener('pointerdown',startTake)
 }
 closing=finale(dir,lens)
 broadcast=raceBroadcast(ui,{restart,review:k=>replay?.open(k),skip:()=>{state.skipFinish=true}})
 document.addEventListener('visibilitychange',()=>{prev=0;if(document.hidden&&replay?.active)replay.pause();else if(document.hidden&&sim.running){state.paused=state.settings=true}})
 // Exercise the real offscreen destinations before revealing the first frame.
 // Shader variants for sRGB, MSAA, the visor, the mirrors and the sun all
 // differ. The physics clock is rewound before a live audio frame is emitted.
 // Metal also creates pipelines lazily the first time a vertex layout
 // is submitted to each attachment format. Prime the passing rivals,
 // rear aero, visor and the cluster of spectators after the turn.
 sim.place(-71);draw();draw()
 sim.reset(false);dir.reset()
 if(!query.has('cold')){
    for(const at of [4.94,5.51,11.35,11.94,12.09,18.81,19.89,20.56,21.32,22.81,22.962,23.14,23.43]){
      while(sim.time<at)sim.step(DT,{})
      draw()
    }
    // Lay out the dashboard and rasterize the circuit while the whole
    // overlay is invisible. Keep this work off the first steering frame.
    ui.style.visibility='hidden'
    hud()
    $('route').getContext('2d').getImageData(0,0,1,1)
    ui.getBoundingClientRect()
    ui.hidden=true
    ui.style.visibility=''
    sim.reset(false);dir.reset();effects.reset();lens.reset?.()
 }
 draw();await new Promise(requestAnimationFrame)
 replay=createReplay({sim,dir,input,effects,state,lens})
 state.loading=false
 if(query.get('practice')==='hairpin')stageHairpin()
 if(dev&&query.has('time'))api().seek(+query.get('time'))
 draw();canvas.style.visibility=''
 perf.load=performance.now()-started
 if(dev){
  const m=api()
  lab=makeLab(m,query.has('lab'))
  if(query.has('scene'))m.fixture(query.get('scene'))
  window.monaco=m
 }
 window.addEventListener('resize',()=>draw())
 requestAnimationFrame(loop)
}
boot().catch(e=>{console.error(e);ui.hidden=false;ui.textContent='Could not start the circuit. '+e.message})
