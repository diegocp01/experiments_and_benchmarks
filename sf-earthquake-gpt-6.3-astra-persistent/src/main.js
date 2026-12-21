import {createFinale} from './finale.js'
import {createDemo} from './demo.js'
import {capture,restore} from './history.js'
import {debugView,sampleScene,scenes} from './testing.js'
import * as T from 'three'
import {createCabin} from './cabin/index.js'
import {clamp,mix,smooth,PI,TAU,SAFE,ground} from './math.js'
import {Simulation,CONTROL,DT} from './sim.js'
import {createBridge} from './bridge.js'
import {createWorld} from './world/index.js'
import {createFleet} from './fleet/index.js'
import {lightProbe,photography} from './photography.js'
import {sun as skyDirection} from './world/air.js'
import {spray} from './effects/spray.js'
import {audioEngine} from './sound.js'
import {cameraRig} from './cameras.js'
const $=id=>document.getElementById(id)
const opts=new URLSearchParams(location.search)
const demo=opts.get('demo')==='metal'?createDemo():null
const started=performance.now()
async function main(){
 const renderer=new T.WebGLRenderer({canvas:$('game'),antialias:true,powerPreference:'high-performance',alpha:false,preserveDrawingBuffer:opts.has('capture')})
 renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=1
 renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFSoftShadowMap;renderer.info.autoReset=false
 const scene=new T.Scene(),car=new T.Group(),camera=new T.PerspectiveCamera(62,1,.065,24000)
 scene.fog=new T.FogExp2(0xffddbc,.00031);scene.add(car,camera)
 const sun=new T.DirectionalLight(0xffd59c,4.75),bounce=new T.HemisphereLight(0xe5edff,0xb39a87,1.47)
 sun.castShadow=true
 sun.shadow.mapSize.set(2048,1536);Object.assign(sun.shadow.camera,{left:-44,right:44,top:21,bottom:-21,near:.5,far:440});sun.shadow.normalBias=.013;sun.shadow.bias=-.000052
 const sunOffset=skyDirection.clone().multiplyScalar(220),crossing=new T.Vector3(),vertical=new T.Vector3(),axisY=new T.Vector3(0,1,0)
 scene.add(bounce,sun,sun.target)
 function light(elevation=.142,power=7.15,ambient=1.13,probe=.567,color=0xffd39a,grade=1.07){
   skyDirection.set(.851,elevation,-.94).normalize()
   sunOffset.copy(skyDirection).multiplyScalar(220)
   crossing.crossVectors(axisY,skyDirection).normalize()
   vertical.crossVectors(skyDirection,crossing)
   sun.intensity=power;bounce.intensity=ambient;sun.color.set(color)
   scene.environmentIntensity=probe;photo.uniforms.grade.value=grade
 }
 function shadows(view){
   // Fix the light-space grid in the world. Subtexel drift is especially
   // visible on the narrow suspender shadows sweeping across the car.
   const c=sun.shadow.camera,k=sun.target.position
   const far=view==='free'||view==='cinema'
   const w=far?clamp(Math.ceil(Math.abs(camera.position.x)/60)*64,64,1024):44
   const h=far?Math.min(350,w*.76):21
   if(c.right!==w||c.top!==h){
     Object.assign(c,{left:-w,right:w,top:h,bottom:-h,far:far?Math.max(440,w*4):440});c.updateProjectionMatrix()
     sun.shadow.normalBias=far?w*.00051:.013
   }
   if(far){
     k.copy(camera.position)
     k.x=clamp(k.x,-26,26)
     k.y=clamp(k.y,14,101)
   }else{k.copy(car.position);k.z-=17}
   for(let v of [crossing,vertical]){
     const d=k.dot(v),t=v===crossing?w/1024:h/768
     k.addScaledVector(v,Math.round(d/t)*t-d)
   }
   sun.position.copy(k).addScaledVector(sunOffset,c.far/440);sun.target.updateMatrixWorld()
 }
 let sim=new Simulation(),quality=clamp(+(opts.get('quality')??2)|0,0,2)
 const photo=photography(renderer,scene,camera,sunOffset,opts)
 light()
 const vapor=spray(scene),overlay=debugView(scene),ctx={scene,renderer,car,camera},world=createWorld(ctx),bridge=createBridge(ctx),fleet=createFleet(ctx),cabin=createCabin(ctx),sound=audioEngine()
 let speed=1,paused=false,hidden=opts.has("clean"),muted=false,control=0,turn=0,pitch=0,zoom=1,free=false,freeP=new T.Vector3(),ft=0,fp=0,lookBack=false
 let latest,frame=0,fps=60,acc=0,last=0,keys=new Set(),debug=opts.has('dev'),wire=false,first=true
 let restart,cache=new Map(),flyStill=false
 const stats={frameMs:0,physicsMs:0,renderMs:0,loadMs:0}
 // Estimate the display cadence independently of the gameplay budget.
 // A steady 30 Hz browser should keep its detail. Only sustained missed
 // frames change the target, and capture / explicit presets are fixed.
 let automatic=!['quality','capture','movie','dev','scene'].some(k=>opts.has(k))
 let period=1000/30,intervals=[],goodWindows=0,missed=0,lastChange=-10
 function adapt(wall){
  if(!automatic||paused||free||speed!==1||wall<=0||wall>.16)return
  intervals.push(1000*wall)
  if(intervals.length<48)return
  intervals.sort((a,b)=>a-b)
  const low=intervals[5],median=intervals[24],p90=intervals[43]
  if(low<20)period=1000/60
  const cost=.55*median+.45*p90
  const expensive=cost>period*1.32||cost>39
  stats.intervalMs=median;stats.p90Ms=p90;stats.targetMs=period
  intervals.length=0
  missed=expensive?missed+1:0
  goodWindows=!expensive&&cost<period*1.12?goodWindows+1:0
  if(sim.time-lastChange<4.5)return
  if(missed>=2&&quality>0){
    // Keep the HDR pass and contact shading unless we are really CPU
    // starved. One missed 60 Hz slot is preferable to dropping the grade.
    if(quality===1&&median<42)return
    quality--
  }else if(goodWindows>=6&&quality<2)quality++
  else return
  goodWindows=missed=0;lastChange=sim.time;resize()
 }
 function resize(){
 camera.aspect=innerWidth/innerHeight
 renderer.setPixelRatio(Math.min(devicePixelRatio,Math.sqrt((opts.has("capture")&&opts.has("print")?8390000:quality===2?2180000:quality===1?1380000:815000)/(innerWidth*innerHeight))))
 renderer.setSize(innerWidth,innerHeight,false);camera.updateProjectionMatrix()
 }
 addEventListener('resize',resize);resize()
 const rig=cameraRig(),finale=createFinale()
 const vectors={eye:new T.Vector3(),pos:new T.Vector3(),q:new T.Quaternion(),rot:new T.Euler(),dir:new T.Vector3()}
 function viewpoint(wall){
 let p=sim.player,t=sim.time
 car.position.set(p.x,p.y,p.z);car.rotation.set(p.pitch,p.yaw,p.roll,'YXZ');car.updateMatrixWorld()
 let view=free?'free':['driver','hood','chase'][control]
 if(lookBack&&!free&&t>=18)view='rear'

 const {eye,pos,q,rot,dir}=vectors
 let shake=p.quake*(.38+.52*smooth(21,24,t))+.66*p.hit
 let yaw=turn+(lookBack?PI:0),nod=clamp(pitch,-1.5,1.5)
 let dt=t-sim.endTime
 // A small instinctive lean follows the crest. Looking away attenuates it
 // continuously so that the user's framing and zoom remain in their hands.
 const alert=view==='driver'?smooth(23.9,26.35,t)*smooth(31.47,28.38,t)*smooth(.68,1,Math.cos(yaw))*smooth(.67,.07,Math.abs(nod))*smooth(.4,.95,zoom):0
 if(view==='free'){
 dir.set((keys.has('KeyD')?1:0)-(keys.has('KeyA')?1:0),(keys.has('KeyE')?1:0)-(keys.has('KeyQ')?1:0),(keys.has('KeyS')?1:0)-(keys.has('KeyW')?1:0)).normalize().multiplyScalar(wall*(keys.has('ShiftLeft')?130:22))
 camera.rotation.set(fp,ft,0,'YXZ');if(!flyStill)freeP.add(dir.applyQuaternion(camera.quaternion));camera.position.copy(freeP)
 }else if(view==='rear'){
 rig.rear(camera,car,sim)
 }else if(view==='chase'){
 rig.chase(camera,sim,yaw,nod,zoom)
 }else{
 eye.copy(cabin.eye);let rear=smooth(1.65,2.8,Math.acos(Math.cos(yaw)))
 eye.x*=1-rear;eye.z=mix(eye.z,.06,rear)
 if(view==='hood')eye.set(0,1.31,-1.48)
 eye.z-=alert*.065;eye.y+=.031*alert+(view==='driver'?.021:0)
 eye.y+=.003*Math.sin(2.2*t)+.0012*Math.sin(39*t)+shake*.014*Math.sin(24*t)
 eye.x+=.005*Math.sin(.93*t)+shake*.01*Math.sin(t*39);eye.z+=clamp(p.az*.005,-.043,.052)
 camera.position.copy(eye.applyMatrix4(car.matrixWorld))
 rot.set(nod+.081*alert-(view==='driver'?.119:.042)+.002*Math.sin(t*1.26)+.007*shake*Math.sin(t*26),yaw-(view==='driver'?.035:0)+.002*Math.cos(t*.93)+.005*shake*Math.sin(t*33),.004*shake*Math.cos(t*17),'YXZ')
 camera.quaternion.copy(car.quaternion).multiply(q.setFromEuler(rot))
 }
 camera.fov=clamp((view==='driver'?58-alert*8.6:view==='cinema'?49:view==='rear'?53:62)*Math.max(1,Math.min(1.38,1.33/camera.aspect))*zoom,13,105)
 if(!free&&(sim.mode==='safe'||sim.mode==='won'))view=finale.shot(sim,camera,car,view,zoom)
 camera.near=view==='free'||view==='cinema'?.09+1.37*smooth(30,200,Math.abs(camera.position.x)):view==='driver'?.067:.15
 camera.updateProjectionMatrix();camera.updateMatrixWorld()
 shadows(view)
 return view
 }
 const controls=()=>({gas:+(keys.has('KeyW')||keys.has('ArrowUp')),brake:+(keys.has('KeyS')||keys.has('ArrowDown')),turn:+(keys.has('KeyA')||keys.has('ArrowLeft'))-+(keys.has('KeyD')||keys.has('ArrowRight')),hand:keys.has('Space')})
 function display(dt,wall=0){
 let t0=performance.now(),view=viewpoint(wall)
 latest={time:sim.time,dt,mode:sim.mode,camera,view,quality,paused,contacts:sim.contacts,events:sim.events,bodies:sim.bodies,tracks:sim.tracks,player:sim.player,traffic:sim.traffic,pedestrians:sim.pedestrians,span:sim.span,muted}
 overlay.update(debug,latest,stats,speed)
 renderer.info.reset();world.update(latest);bridge.update(latest);vapor.update(latest);fleet.update(latest);cabin.update(latest)
 renderer.shadowMap.autoUpdate=false;renderer.shadowMap.needsUpdate=true
 cabin.mirrors?.(latest)
 photo.render(latest)
 sound.update(latest)
 stats.renderMs=mix(stats.renderMs,performance.now()-t0,.08)
 stats.draws=renderer.info.render.calls;stats.tris=renderer.info.render.triangles
 stats.textures=renderer.info.memory.textures;stats.geometries=renderer.info.memory.geometries
 hud()
 }
 // Preserve the last twelve seconds as solver states and actual 90 Hz
 // input samples. The finished simulation remains untouched during replay.
 const replayLength=Math.round(12/DT),stride=Math.round(3/DT)
 const samples=new Array(replayLength+stride+1),anchors=[]
 let replay=null,finish=0,condition=0
 function clearReplay(){
   replay=null;finish=0;anchors.length=0
 }
 function replayStart(){return Math.max(finish-replayLength,anchors[0]?.tick??finish)}
 function returnToResult(){
   if(!replay)return
   ;({sim,control,turn,pitch,zoom,paused,speed,free,lookBack,ft,fp,flyStill}=replay)
   freeP.copy(replay.freeP)
   replay=null;last=acc=0
   cabin.invalidateMirrors();sound.reset?.()
 }
 function playAgain(){
   if(replay){returnToResult();return}
   if(!finish||!(sim.mode==='fail'||sim.mode==='won')||replayStart()>=finish)return
   replay={sim,control,turn,pitch,zoom,paused,speed,free,lookBack,ft,fp,flyStill,freeP:freeP.clone()}
   sim=restore(anchors[0],Simulation)
   while(sim.tick<replayStart())sim.step(samples[sim.tick%samples.length])
   control=2;turn=pitch=last=acc=0;free=paused=lookBack=false;speed=zoom=1
   cabin.invalidateMirrors();sound.reset?.()
 }
 function advanceOne(input){
   if(replay){
     if(sim.tick>=finish){returnToResult();return}
     sim.step(samples[sim.tick%samples.length])
     return
   }
   if(demo)input=demo.sample(sim,input)
   if(finish||sim.time<CONTROL-12||sim.mode!=='intro'&&sim.mode!=='drive'){
     sim.step(input);return
   }
   const tick=sim.tick
   if(!anchors.length||tick-anchors.at(-1).tick>=stride){
     anchors.push(restart?.tick===tick?restart:capture(sim))
   }
   samples[tick%samples.length]=input?{gas:input.gas,brake:input.brake,turn:input.turn,hand:input.hand}:undefined
   sim.step(input)
   while(anchors.length>1&&anchors[1].tick<=sim.tick-replayLength)anchors.shift()
   if(sim.mode==='safe'||sim.mode==='fail'){
     finish=sim.tick;condition=clamp(1-sim.player.damage)
   }
 }
 function tick(wall){
 const now=performance.now(),prev=sim.time
 if(!paused)acc+=Math.min(wall,.25)*speed
 const input=free?{}:controls()
 while(acc+1e-10>=DT){
 acc-=DT;advanceOne(input)
 if(!restart&&sim.tick===2205)restart=capture(sim)
 }
 stats.physicsMs=mix(stats.physicsMs,performance.now()-now,.08)
 display(clamp(sim.time-prev,0,wall*speed+DT),wall)
 }
 function loop(now){
 if(document.hidden){last=0;requestAnimationFrame(loop);return}
 const wall=last?Math.min(.5,(now-last)/1000):0;last=now
 if(wall>0)stats.frameMs=mix(stats.frameMs,wall*1000,.055)
 frame++
 adapt(wall)
 tick(wall)
 if(first){first=false;last=0;stats.loadMs=performance.now()-started;window.bigOne.ready=true}
 if(!opts.has('movie'))requestAnimationFrame(loop)
 }
 let result=''
 function resultPanel(won,st,p){
   const label=won?'YOU MADE IT.':sim.reason
   const nearest=Number.isFinite(st.closest)?st.closest.toFixed(1)+' m':'—'
   const health=Math.round(100*(finish?condition:clamp(1-p.damage)))
   const fields=[[won?'Time to safety':'Time',st.time.toFixed(1)+' s'],['Distance',Math.round(st.distance).toLocaleString('en-US')+' m'],
    ['Top speed',Math.round(st.fastest*2.237)+' mph'],['Condition',health+'%'],['Collisions',st.collisions],['Closest escape',nearest]]
   const duration=Math.max(1,Math.round((finish-replayStart())*DT))
   return '<h1>'+label+'</h1><dl>'+fields.map(([name,value])=>'<div><dt>'+name+'</dt><dd>'+value+'</dd></div>').join('')+'</dl>'+
    (won?'<p>Survival score <b>'+st.score.toLocaleString('en-US')+'</b></p>':'')+
    '<div class="choices"><button data-key="KeyR"><kbd>R</kbd>'+(won?'Drive again':'Retry escape')+'</button>'+
    (finish>replayStart()?'<button data-key="KeyV"><kbd>V</kbd>Replay '+duration+'s</button>':'')+'</div>'
 }
 const set=(id,msg)=>{let el=$(id);if(el.textContent!==msg)el.textContent=msg}
 function hud(){
 let t=sim.time,p=sim.player,mode=sim.mode,d=t-sim.endTime,st=sim.stats
 $('ui').hidden=hidden;$('ui').classList.toggle('live',mode!=='intro'||paused)
 set('count',t<18?('00:'+String(Math.ceil(18-t)).padStart(2,'0')):'')
 const won=mode==='won',show=!replay&&(mode==='fail'&&d>1||won&&d>23.5)
 $('ui').classList.toggle('finished',show)
 $('ui').classList.toggle('replaying',!!replay)
 if(!demo||replay||!demo.show(sim,set,paused&&!free)){
 let caption=show?'':paused&&!free?'PAUSED':replay?'':mode==='drive'&&t<CONTROL+2?'YOU HAVE CONTROL.':mode==='drive'&&t<CONTROL+5?'GET OFF THE BRIDGE.':''
 set('cue',caption)
 set('tips',show?'':replay?'C   Camera     ·     B   Look back     ·     P   '+(paused?'Resume':'Pause')+'     ·     V   Return':paused?'P   Resume      ·      F   Free camera      ·      R   Retry':mode==='drive'&&t<CONTROL+12?'W   Accelerate     ·     A D   Steer     ·     S   Brake / Reverse     ·     C   Camera     ·     B   Look back':'')
 set('dash',replay?'REPLAY    ⁄    '+((finish-sim.tick)*DT).toFixed(1)+' S':mode==='drive'&&t>CONTROL+5?Math.max(0,Math.ceil(SAFE+p.z))+' M    ⁄    '+Math.round(Math.abs(p.speed)*2.237)+' MPH':'')
 }
 const key=show?mode+sim.endTime:''
 if(key!==result){result=key;$('result').innerHTML=show?resultPanel(won,st,p):''}
 }
 function reset(t=0){
 clearReplay()
 demo?.reset()
 let state=restart&&t>=CONTROL?restart:null
 if(opts.has('capture'))for(let [at,saved] of cache)if(at<=t&&(!state||state.time<at))state=saved
 sim=state?restore(state,Simulation):new Simulation()
 turn=pitch=control=acc=0;free=paused=lookBack=false;zoom=speed=1
 while(sim.time<t-DT/2){
  sim.step(demo?.sample(sim))
  if(sim.tick===2205&&!restart)restart=capture(sim)
  if(opts.has('capture')&&sim.time>CONTROL&&sim.tick%270===0&&!cache.has(sim.time)){
    if(cache.size>6)cache.delete(cache.keys().next().value)
    cache.set(sim.time,capture(sim))
  }
 }
 last=0;cabin.invalidateMirrors();sound.reset?.()
 }
 function key(k,on){
 if(!on){keys.delete(k);if(k==='KeyB')lookBack=false;return}
 if(keys.has(k))return
 if(demo&&!free&&!replay)demo.takeOver(k)
 if(/^Key[WASDQE]$/.test(k))flyStill=false
 keys.add(k);sound.start()
 if(k==='KeyP')paused=!paused
 if(k==='KeyR')reset(CONTROL)
 if(k==='KeyV')playAgain()
 if(k==='Escape'&&replay)returnToResult()
 if(k==='KeyM')muted=!muted
 if(k==='KeyH')hidden=!hidden
 if(k==='KeyC'&&sim.time>=18){control=(control+1)%3;free=false;turn=pitch=0;zoom=1}
 if(k==='KeyB')lookBack=true
 if(k==='Backquote')debug=!debug
 if(k==='KeyF'&&(debug||paused))toggleFree()
 if(k==='KeyX'&&debug)window.bigOne.wire(!wire)
 if(k==='Period'&&paused)advanceOne(controls())
 if(k==='BracketLeft')speed=maxSpeed(speed*.5)
 if(k==='BracketRight')speed=maxSpeed(speed*2)
 }
 function maxSpeed(x){return clamp(x,.0625,8)}
 addEventListener('keydown',e=>{if(!e.metaKey&&!e.ctrlKey&&!e.altKey){if(!e.repeat)key(e.code,true);if(e.code.startsWith('Arrow')||e.code==='Space')e.preventDefault()}})
 addEventListener('keyup',e=>key(e.code,false))
 addEventListener('blur',()=>{keys.clear();lookBack=false})
 document.addEventListener('visibilitychange',()=>{last=0;sound.visibility?.(!document.hidden)})
 $('actions').innerHTML=[['KeyB','Rear'],['KeyC','View'],['KeyM','Sound'],['Space','Hold'],['KeyP','Ⅱ'],['KeyR','↻'],['KeyV','Return']].map(([k,label])=>'<button data-key="'+k+'">'+label+'</button>').join('')
 let pointers=new Map(),dist=0
 function pinching(){let [a,b]=[...pointers.values()].filter(o=>!o.key);return a&&b?Math.hypot(a.x-b.x,a.y-b.y):0}
 addEventListener('pointerdown',e=>{
 sound.start();let k=e.target.dataset.key
 if(k)key(k,true)
 // The result buttons disappear on the next render. Capture on the stable
 // canvas so the release still reaches us after the button is removed.
 pointers.set(e.pointerId,{x:e.clientX,y:e.clientY,key:k});(k?$('game'):e.target).setPointerCapture?.(e.pointerId);dist=pinching()
 })
 addEventListener('pointermove',e=>{
 let a=pointers.get(e.pointerId);if(!a||a.key)return
 let dx=e.clientX-a.x,dy=e.clientY-a.y
 a.x=e.clientX;a.y=e.clientY
 if(dist){let d=pinching();if(d>0)zoom=clamp(zoom*dist/d,.22,1.5);dist=d;return}
 let k=zoom*(e.pointerType==='touch'?.006:.0038)
 if(free){ft+=dx*k;fp=clamp(fp+dy*k,-1.56,1.56)}
 else {turn+=dx*k;pitch=clamp(pitch+dy*k,-1.5,1.55)}
 })
 function up(e){let a=pointers.get(e.pointerId);if(a?.key)key(a.key,false);pointers.delete(e.pointerId);dist=pinching()}
 addEventListener('pointerup',up);addEventListener('pointercancel',up)
 addEventListener('dblclick',()=>{turn=pitch=0;zoom=1})
 addEventListener('wheel',e=>{e.preventDefault();zoom=clamp(zoom*Math.exp(e.deltaY*.0012),.22,1.5)},{passive:false})
 function toggleFree(){
  free=!free;flyStill=false
  if(free){freeP.copy(camera.position);const e=new T.Euler().setFromQuaternion(camera.quaternion,'YXZ');ft=e.y;fp=e.x}
 }
 function testScene(key){
  reset();sim=sampleScene(key);paused=true
  const entry=scenes[key]
  if(Array.isArray(entry?.[2]))window.bigOne.fly(entry[2],entry[3],entry[4])
  else window.bigOne.look(entry?.[2]||0,entry?.[3]||0,1)
  return inspect()
 }
 function inspect(){return {time:sim.time,mode:sim.mode,view:latest?.view,paused,muted,quality,automatic,stats:{...stats},journey:sim.stats,player:sim.player,contacts:sim.contacts,connections:sim.span.nodes,events:sim.events,front:sim.span.front,camera:camera.position.toArray(),turn,pitch,zoom}}
 window.bigOne={ready:false,get rate(){return speed},toggleFree,wire(v){wire=v;overlay.set(v)},scene:testScene,scenes,hide(v=true){hidden=v},get sim(){return sim},inspect,pause(v=true){paused=v},speed(v){speed=maxSpeed(v)},reset,
 step(n=1,input=controls()){paused=true;for(let i=0;i<n;i++)advanceOne(input);display(n*DT);return inspect()},
 look(y=0,p=0,z=1,v=0){turn=y;pitch=p;zoom=z;control=v;free=false;display(0)},
 fly(pos,target,fov=62){free=flyStill=true;zoom=fov/62;freeP.fromArray(pos);camera.position.copy(freeP);camera.lookAt(...target);let e=new T.Euler().setFromQuaternion(camera.quaternion,'YXZ');ft=e.y;fp=e.x;display(0)},
 trigger(type,i=ground(-sim.player.z+28),lane=3){let b=sim.span;if(type==='cable')b.snap(i,lane>1?1:-1);if(type==='lane')b.fracture(b.panels[i][lane]);if(type==='deck')b.release(i)
 if(type==='quake'){reset(18);paused=false}
 if(type==='crash'){sim.player.vx+=3;sim.impact(9,1,-1,'test')}
 if(type==='splash')sim.emit('splash',11,0,-b.nodes[i].s,1)},
 quality(v){automatic=v==='auto';if(!automatic)quality=clamp(v|0,0,2);lastChange=-10;intervals.length=0;resize()},sound,light,
 setCamera(k){control=k;free=false},get state(){return latest},photo,cabin:()=>cabin.inspect?.()}
 // The movie harness advances the identical fixed-step world. The director
 // can only change the view and send the four ordinary driving controls.
 if(opts.has('movie'))window.bigOne.take=(n,input,shot,draw=true)=>{
   for(let j=0;j<n;j++)sim.step(input)
   free=!!shot.eye;lookBack=!!shot.rear;zoom=shot.zoom??1;pitch=shot.pitch||0;turn=shot.yaw||0;control=shot.mode||0
   if(free){
    flyStill=true;freeP.fromArray(shot.eye);camera.position.copy(freeP);camera.lookAt(...shot.aim)
    const e=vectors.rot.setFromQuaternion(camera.quaternion,'YXZ');ft=e.y;fp=e.x
   }
   if(draw)display(n*DT)
   else return {...sim,camera,view:viewpoint(0),paused:false,dt:n*DT}
 }
 await Promise.all([sound.ready,vapor.ready,world.ready,cabin.ready,fleet.ready,bridge.ready])
 stats.decodeMs=performance.now()-started
 if(opts.has('t'))reset(+opts.get('t'));if(opts.has('paused'))paused=true
 display(0)
 lightProbe(ctx,fleet)
 if(opts.has("scene"))testScene(opts.get("scene"))
 cabin.invalidateMirrors()
 display(0)
 // Do not start the 18 s clock while the driver's first view is still
 // queued behind texture uploads, mirror renders and pipeline compilation.
 const gl=renderer.getContext(),gate=gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE,0)
 gl.flush()
 stats.warmupMs=performance.now()-started
 if(gate){
  while(gl.clientWaitSync(gate,0,0)===gl.TIMEOUT_EXPIRED&&performance.now()-started-stats.warmupMs<3000){
   await new Promise(requestAnimationFrame)
  }
  gl.deleteSync(gate)
 }
 requestAnimationFrame(loop)
}
main().catch(e=>{console.error(e);$('result').textContent='Unable to start 3D rendering. '+e.message})
