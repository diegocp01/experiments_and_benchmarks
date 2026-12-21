import {Span} from './span.js'
import {advanceCabinContents} from './cabin/contents.js'
import {clamp,height,SAFE,ground,move} from './math.js'
import {damage,toWorld} from './physics/damage.js'
import {vehicle,playerInput,dynamics,drift} from './physics/vehicle.js'
import {populate,pilot,walk} from './physics/traffic.js'
import {shatter,debrisStep} from './physics/debris.js'
import {allocateContacts,indexTraffic,collisions} from './physics/road-contact.js'
import {imprint} from './physics/imprints.js'

export const DT=1/90, CONTROL=24.5
import {sin,cos,hypot} from './physics/scalars.js'
const {abs,max,min}=Math
const none={gas:0,brake:0,turn:0,hand:false}
export class Simulation{
 constructor(seed=873){
 this.seed=seed;this.rngState=seed
 this.random=()=>{this.rngState=(Math.imul(this.rngState,1664525)+1013904223)>>>0;return this.rngState/4294967296}
 this.mode='intro';this.time=0;this.tick=0;this.dt=DT;this.events=[];this.serial=0
 this.traffic=[];this.pedestrians=[];this.contacts=[];this.bodies=[];this.shardSerial=0
 this.span=new Span(this.emit.bind(this))
 this.player=vehicle(0,'suv',0x39454d,4.72,-166)
 this.stats={distance:0,fastest:0,closest:Infinity,collisions:0,time:0,score:0}
 this.reason='';this.endTime=0;this.grace=0;this.endAt=0;this.tracks=[];this.imprintNumber=0
 populate(this);allocateContacts(this);indexTraffic(this);walk(this,0)
 }
 emit(type,x,y,z,power=1,meta){
 let event={id:++this.serial,type,time:this.time,x,y,z,power,...meta}
 this.events.push(event)
 if(type==='impact'||type==='rail'||type==='tear'||type==='joint'||type==='crack'||type==='spall'||type==='metal'||type==='snap'||type==='shed')shatter(this,event)
 return event
 }
 impact(velocity,x,z,other){
 const a=this.player
 const power=damage(this,a,x,.73,z,velocity,'body'),point=toWorld(a,x,.73,z)
 this.emit('impact',point.x,point.y,point.z,power,{other,a:0,b:other,velocity})
 }
 step(input=none){
 const t=this.time=++this.tick*DT,dt=DT,p=this.player,span=this.span
 while(this.events.length&&this.events[0].time<t-8)this.events.shift()
 this.contacts.length=0
 if(this.mode==='intro'&&t>=CONTROL){this.mode='drive';input=none}
 if(this.tick===1620)this.emit('quake',p.x,p.y,p.z)
 span.step(dt,t,p)
 for(let a of this.traffic){
  if(a.offstage||a.wet&&a.y< -10)continue
  if(t<17.76&&Math.abs(p.z-a.z)>159){
    // Outside the driver's interaction envelope traffic equilibrates under
    // cruise control on the undisturbed deck. Full dynamics precede shaking.
    const cruise=a.emergency?0:(a.dir===1?11.186:12.114)
    a.speed=move(a.speed,cruise,.53*dt);a.vs=a.dir*a.speed;a.spin+=a.speed*dt/a.spec.r
    a.z-=a.vs*dt;a.y=height(-a.z);a.pitch=a.dir*(height(-a.z+1)-a.y)
    a.vy=a.vs*a.pitch*a.dir
    if(a.z>644)a.offstage=true
    continue
  }
  const distance=abs(p.z-a.z)
  if(distance>191&&a.contact===4&&!a.wet&&a.hit<.05&&!a.ground.broken&&a.kind!=='bike'&&abs(a.roll)<.15&&abs(a.omega)<.26){
   const every=distance>393&&abs(a.speed)>6.2&&a.gapFront>6.7?3:2
   if((this.tick+a.id)%every&&a.pending<dt*(every-1)){
    a.pending+=dt;drift(this,a,dt);continue
   }
  }
  if(!a.wet)pilot(this,a)
  dynamics(this,a,a.wet?dt:dt+(a.pending||0),dt)
  a.pending=0
  if(a.stopLight)a.brake=1
  if(a.z>644||a.z< -2102)a.offstage=true
 }
 playerInput(this,input,dt);dynamics(this,p,dt)
 indexTraffic(this)
 collisions(this)
 if(t>18){
  this.aftermath(dt);debrisStep(this,dt)
 }
 walk(this,dt)
 advanceCabinContents(p,dt,t,this.events)
 this.journey(dt,t)
 }
 aftermath(dt){
 let p=this.player,t=this.time,span=this.span
 for(let a of this.activeCars){
  if(a.wet)continue
  const d=abs(a.z-p.z)
  if(a.id>0&&a.fear>.683&&!a.emergency&&!a.abandoned&&a.kind!=='bike'&&d<187&&
     a.contact>=3&&abs(a.roll)<.3&&abs(a.speed)<.314&&t>25+a.reaction){
    a.lost+=dt
    if(a.lost>2.67+a.fear&&this.pedestrians.length<108&&abs(a.x-a.ground.dx)>6.41&&a.ground.ok){
     a.abandoned=true
     let side=a.x<0?-1:1
     this.pedestrians.push({id:a.id,x:a.x+side*1.19,y:a.y,z:a.z-.57,startX:a.x+side*1.18,
      dir:side,yaw:-side*Math.PI*.5,pitch:0,roll:0,speed:.71,target:11.83*side,distance:0,delay:0,lane:side,departed:t,color:a.color})
    }
  }else if(!a.abandoned)a.lost=0
  if(d>142)continue
  if(t>21)imprint(this,a)
  if(a.slip>.68&&a.contact&&abs(a.speed)>4.1&&t-a.skid>.213){
   a.skid=t;this.emit('skid',a.x,a.y+.083,a.z,a.slip*.61,{vehicle:a.id,vx:a.vx,vz:-a.vs*.4})
  }
  if(a.damage>.31&&a.engineDamage>.16&&t-a.lastFire>.234){
   a.lastFire=t
   const b=toWorld(a,.36,1,-a.spec.l*.373)
   this.emit(a.damage>.61?'smoke':'radiator',b.x,b.y,b.z,clamp(a.damage+.19),{vehicle:a.id})
  }
 }
 }
 journey(dt,t){
 const p=this.player,st=this.stats,s=-p.z
 if(this.mode==='drive'){
 st.fastest=max(st.fastest,p.speed);st.distance+=hypot(p.vx,p.vs)*dt;st.time=t-CONTROL
 let gap=s-this.span.front
 if(this.span.front>0&&gap>=0&&p.contact)st.closest=min(st.closest,gap)
 if(s>=SAFE&&p.contact>0&&p.y>height(s)-.7||s>=SAFE+3&&p.y>height(s)-.15&&!p.wet){
  this.mode='safe';this.endTime=t;this.endAt=s
  st.score=Math.round(4500*(1-p.damage)+3000+max(0,3300-st.time*18)-st.collisions*45)
  if(!this.span.survived)this.span.coast(t)
 }else{
  if(abs(p.roll)>1.51||abs(p.pitch)>1.48)this.grace+=dt
  else this.grace=0
  if(p.wet||p.stranded||p.damage>=1||this.grace>1.17){
   this.mode='fail';this.endTime=t
   this.reason=p.wet?'LOST TO THE BAY':p.stranded?'OFF THE SPAN':p.damage>=1?'VEHICLE DISABLED':'ROLLED OVER'
  }
 }
 }
 if(this.mode==='safe'&&t-this.endTime>10)this.mode='won'
 }
}
