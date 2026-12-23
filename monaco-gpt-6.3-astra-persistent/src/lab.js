import {DT,HANDOFF} from './sim.js'
import {track,sample,L} from './track.js'
import {modes} from './director.js'
import {contactOverlay} from './guide.js'

export const fixtures={
 balcony:'Spectator balcony',interior:'Inside the apartment',passing:'Two passing cars',dive:'Descent',pursuit:'Rear tire',visor:'Visor transfer',
 control:'Control handoff',braking:'Sainte Dévote braking',casino:'Casino Square',hairpin:'Fairmont Hairpin',entry:'Tunnel entrance',
 tunnel:'In the tunnel',exit:'Tunnel exit',side:'Wheel to wheel',overtake:'High-speed pass',lock:'Front lockup',
 collision:'Barrier contact',suspension:'Suspension damage',final:'Final lap',photo:'Photo finish',podium:'Podium',retry:'Restart',replay:'Race replay'
}
const stations={braking:[86,80],casino:[850,null,1],hairpin:[1255,null,2],entry:[1517],tunnel:[1766],exit:[1947],final:[L-7,80,1]}
const secs={balcony:0,interior:3,passing:4.9,dive:18,pursuit:21.23,visor:22.758,control:HANDOFF}
// Each fixture starts from real vehicle and wheel states. Contact examples
// approach the rail with an incident angle and use the ordinary impulse solver.
export function makeLab(m,open=false){
 const {state,sim,dir,cars,perf}=m
 const display=contactOverlay(m.scene)
 const $=k=>document.getElementById('lab-'+k)
 const panel=document.createElement('section')
 panel.id='lab';panel.hidden=!open
 panel.innerHTML=`<header>Monte Carlo <b>LAB</b> <button id="lab-close" title="Hide inspector">×</button></header>
 <select aria-label="Scene" id="lab-scene"><option disabled selected>Test scene</option>${Object.entries(fixtures).map(([k,v])=>'<option value="'+k+'">'+v+'</option>').join('')}</select>
 <select aria-label="Track location" id="lab-turn"><option disabled selected>Track section</option>${track.corners.map((c,i)=>'<option value="'+c.s+'">'+(i+1)+'　'+c.name+'</option>').join('')}</select>
 <select aria-label="Camera" id="lab-view">${modes.map((k,i)=>'<option value="'+i+'">'+k+'</option>').join('')}</select>
 <div><button id="lab-play">Pause</button><button id="lab-step">+1 tick</button><button id="lab-frame">+1 frame</button></div>
 <label>Time scale <select aria-label="Time scale" id="lab-pace">${[.05,.125,.25,.5,1,1.5,2,4].map(v=>'<option '+(v===1?'selected':'')+' value="'+v+'">'+v+'×</option>')}</select></label>
 <label>Collision volumes <input type="checkbox" id="lab-walls"></label><label>Racing line <input type="checkbox" id="lab-line"></label>
 <pre id="lab-stats"></pre><footer>F　Free camera　·　WASD + Q / E<br>Shift　Fast　·　`+'&#96;'+`　Inspector</footer>`
 document.body.append(panel)
 function fixture(k){
  if(!(k in fixtures))throw Error('Unknown fixture '+k)
  if(m.replay?.active)m.replay.exit()
  state.rate=1;state.settings=false;state.hidden=false;state.paused=true
  m.resetView?.();m.effects?.reset()
  dir.reset();sim.difficulty=1
  for(const a in sim.assists)sim.assists[a]=true
  state.overlay=false;state.assistLine=false
  if(k in secs){
   m.seek(secs[k])
   if(k==='interior'){dir.lookX=Math.PI-.43;dir.lookY=.16}
  }else if(k in stations){
   const [s,v,mode=0]=stations[k]
   sim.place(s,v??undefined,sim.line(s));m.replay?.reset();dir.change(mode)
  }else if(k==='side'){
   sim.place(2015,76,-1.68)
   const other=sim.cars[2]
   other.d=1.73;other.s=other.oldS=sim.player.s+.18;other.v=74
   other._intent=1.73-sim.line(other.s);other.ai.offset=other._intent
   m.replay?.reset();m.advance(1,{throttle:1});dir.change(2)
  }else if(k==='overtake'||k==='replay'){
   m.seek(HANDOFF)
   m.advance(132,{throttle:1,steer:1,boost:true})
   m.advance(127,{throttle:1,steer:1})
   m.advance(169,{throttle:1})
   if(k==='replay'){
    m.advance(240,{throttle:1,steer:0});m.replay?.enter();m.replay?.seek(HANDOFF+3.45);m.replay?.pause()
   }else dir.change(2)
  }else if(k==='lock'){
   sim.place(119,76,-.55);sim.assists.brake=false;sim.assists.traction=false;sim.assists.steering=false
   m.replay?.reset();m.advance(53,{brake:1});dir.change(5)
  }else if(k==='collision'||k==='suspension'){
   sim.place(25,78,4.11);sim.assists.steering=false
   const p=sim.player;p.yaw=k==='collision'?.132:.348
   m.replay?.reset()
   for(let i=0;i<20&&!p.wall;i++)m.advance(1,{throttle:1})
   m.advance(k==='collision'?4:15,{throttle:1})
   dir.change(2)
  }else if(k==='photo'||k==='podium'){
   sim.photoFinish(1,k==='photo'?.28:.42);m.replay?.reset();dir.change(6)
   if(k==='podium'){m.advance(2,{throttle:1});m.advance(120*19,{throttle:1})}
  }else if(k==='retry')m.seek(HANDOFF)
  state.paused=true
  m.draw();m.draw()
  return m.summary()
 }
 Object.assign(m,{fixture,fixtures,inspect:sim.inspect,step:(k={})=>m.advance(1,k),flight:s=>{dir.freeSpeed=Math.max(.1,Math.min(600,s))},
  timeScale:n=>{state.rate=Math.min(10,Math.max(.01,n));return state.rate},
  teleport:(turn,back=0)=>{const k=track.corners[turn-1];if(k)m.at(k.s-back,undefined,sim.line(k.s-back))}})
 $('scene').onchange=e=>{fixture(e.target.value);e.target.blur()}
 $('turn').onchange=e=>{let s=+e.target.value;m.at(s,undefined,sim.line(s));e.target.blur()}
 $('close').onclick=()=>panel.hidden=true
 $('view').onchange=e=>{m.view(+e.target.value);e.target.blur()}
 $('pace').onchange=e=>{m.timeScale(+e.target.value);e.target.blur()}
 $('step').onclick=()=>m.advance(1,m.input.read())
 $('frame').onclick=()=>m.advance(2,m.input.read())
 $('play').onclick=()=>{state.settings=false;m.pause(m.replay?.active?!m.replay.paused:!state.paused)}
 $('walls').onchange=e=>{state.overlay=e.target.checked;e.target.blur()}
 $('line').onchange=e=>{state.assistLine=e.target.checked;e.target.blur()}
 let prev=-1
 function update(current=sim){
   display(current,cars,!!state.overlay)
   if(panel.hidden)return
   let now=performance.now()
   if(now-prev<120&&!state.paused)return
   prev=now
   const p=current.player,f=x=>x.toFixed(2),w=k=>p.wheels.map(a=>Math.round(a[k])).join(' ')
   $('line').checked=state.assistLine;$('walls').checked=!!state.overlay
   $('play').textContent=(m.replay?.active?m.replay.paused:state.paused)?'Play':'Pause';$('view').value=String(dir.mode)
   $('pace').value=String(state.rate)
   const other=current.cars.find(c=>c.pos===Math.max(1,p.pos-1)&&c.id!==p.id)||current.cars[0]
   $('stats').textContent=[
    f(current.time)+' s    '+f(p.s)+' m    P'+p.pos,
    Math.round(p.v*3.6)+' km/h   '+p.gear+'   '+Math.round(p.rpm)+' rpm',
    'X '+f(p.ax/9.81)+'g    Y '+f(p.ay/9.81)+'g',
    'Drag '+Math.round(p.drag)+' N   Aero '+Math.round(p.downforce)+' N',
    'N     '+w('load'),'°C    '+w('temp'),
    'mm    '+p.wheels.map(a=>Math.round(a.travel*1000)).join(' '),
    'Steer '+f(p.steer*180/Math.PI)+'°   Offset '+f(p.d)+' m',
    'Damage '+Math.round(p.damage*100)+'%  Hits '+p.contacts.length,
    other.name+' · '+other.ai.state,
    Math.round(perf.fps)+' fps   '+(perf.calls||0)+' calls   '+f(perf.triangles/1e6)+' M',
    'CPU '+f(perf.physics)+' + '+f(perf.draw||0)+' ms'
   ].join('\n')
 }
 return {update,toggle(){panel.hidden=!panel.hidden}}
}
