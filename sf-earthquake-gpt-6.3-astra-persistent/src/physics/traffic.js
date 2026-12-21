// Panic and lane selection are decisions, not trajectories. Once a driver
// has selected a gap the only actuators are brakes, throttle and the rack.
import {clamp,smooth,move,mix,angle,PI,STEP,station,ground,N,height} from '../math.js'
import {vehicle} from './vehicle.js'
import {poseAt} from './frame.js'
import {toWorld} from './damage.js'
import {sin,cos,atan,asin} from './scalars.js'
const {abs,min,max,floor,sqrt}=Math
const colors=[0xe2e1dc,0xc5c8c8,0x27292d,0x25333b,0x344547,0xdcdfe1,0xefedec,0x6f3e34,0x2c4b64,0x912e25,0xc5b3a3,0x4c4c50,0x17191d,0x888687,0x7b8585,0x596268,0x111b25,0xd0ccbe,0xc4c6c7,0x31424f,0x935441]
export const lanes=[1.59,4.74,7.89]
const calm={x:0,y:0,z:0},pnt={}
export function populate(sim){
 let r=sim.random
 const add=(kind,x,s,dir=1,color=colors[floor(r()*colors.length)])=>{
  let a=vehicle(sim.traffic.length+1,kind,color,x,s,dir)
  a.fear=r();a.attention=.34+r()*.66;a.reaction=.12+Math.fround(r()**1.9)*2.1;a.phase=r()*PI*2
  a.desired=dir>0?11.02+r()*.45:11.46+r()*1.83
  a.vs=a.desired*dir;a.speed=a.desired;a.response=a.desired;a.goal=x
  a.gap=1.4+r()*.82;a.panicSpeed=(a.kind==='bus'||a.kind==='truck'?18.3:21.7)+r()*6.12
  a.risk=r();a.hesitation=1.46+r()*3.23
  a.choose=19+r()*.37;a.look=r()*.052;a.switch=-5;a.blend=0;a.follow=null
  a.paceStart=0;a.lost=0;a.decision='commute';a.observed=0;a.escape=s> -190&&s<1530&&dir>0
  a.maxAccel=kind==='bike'?6.3:kind==='truck'||kind==='bus'?2.36:3.53+r()*1.28
  a.stop=kind==='bike'?8.61:kind==='truck'||kind==='bus'?5.96:6.67+r()*1.41
  a.reactAt=21+a.reaction+.38*(.5+.5*sin(s*.008+a.phase))
  a.goAt=a.reactAt+a.hesitation
  sim.traffic.push(a);return a
 }
 const hero=(kind,x,s,color,v,opt)=>{
 let a=add(kind,x,s,1,color)
 Object.assign(a,{desired:v,response:v,vs:v,speed:v},opt);return a}
 hero('suv',7.86,-165.36,0x778b9a,11.161,{reactAt:21.33,goAt:25.42,fear:.53})
 hero('suv',4.74,-148.65,0x494e52,11.23,{reactAt:21.96,goAt:24.3,panicSpeed:24.2,fear:.194})
 hero('sedan',4.71,-179.69,0x2a3037,11.68,{goAt:26.5,fear:.614})
 hero('bike',3.109,-193.85,0x222229,16.456,{goAt:22.15,panicSpeed:25.4,fear:.068,escape:true})
 hero('sedan',1.59,-156.19,0xe7e3dc,11.19,{reactAt:21.78,goAt:23.74,fear:.327})
 hero('pickup',1.56,-182.211,0x7c3830,11.12,{reactAt:21.44,goAt:25.91})
 hero('sedan',7.86,-149.35,0xb9a894,11.18,{reactAt:25.91,goAt:27.8,fear:.86,attention:.38})
 hero('sedan',7.91,-183.5,0x38414c,11.31,{reactAt:21.84,goAt:25.26})
 hero('sedan',7.9,-127.92,0x383f47,11.202,{reactAt:23.18,goAt:28.31,fear:.935,attention:.96})
 hero('pickup',4.78,-122.8,0x2b343a,11.32,{reactAt:22.56,goAt:24.5,fear:.337})
 hero('sedan',1.55,-138.4,0xbfc3c3,11.17,{reactAt:21.36,goAt:23.93,fear:.42})
 const randomType=(s,dir,j)=>{
  let g=r(),near=s> -210&&s<193&&dir>0
  if(g<.461)return 'sedan'
  if(g<.776)return 'suv'
  if(g<.875||near&&j===1)return 'pickup'
  if(g<.942||near||j===0)return 'van'
  return g<.978?'truck':'bus'
 }
 for(let side of [-1,1])for(let j=0;j<3;j++){
  let x=side*lanes[j]
  if(side>0){
   for(let s=-492+r()*9;s< -209;s+=15.51+r()*7.62)add(randomType(s,side,j),x,s,side)
  }
  let prev=null
  for(let s=side<0?-488+r()*9:[-120.1,-89.3,-95.42][j];s<(side<0?1952:1430);){
   let k=randomType(s,side,j)
   // Deliberately leave staggered gaps in each stream. Drivers can take a
   // different lane once they actually have space to merge.
   let a=add(k,x,s,side)
   if(side<0&&s>1780)a.offstage=true
   if(side>0&&s<245&&j===1){
    a.attention=.994;a.fear*=.46;a.hesitation=2.38;a.reactAt=21.5+r()*.67;a.goAt=24.33+r()*.61
    a.panicSpeed=26.7;a.maxAccel=4.9
   }
   let dense=s> -125&&s<232&&side>0||side<0&&s>300&&s<651
   let gap=dense?13.26+r()*5.33:side>0?28.44+r()*13.63:17.56+r()*8.34
   if(k==='bus')gap+=5.9
   if(k==='truck')gap+=4.22
   if(side>0&&r()<.037)gap+=12
   if(side<0&&s>320&&s<368&&j===0)a.desired=12.25
   if(side>0&&s>0&&s<100)a.desired=11.4
   if(side>0&&s>180&&s<1210&&j===2&&r()<.094){a.freeze=true;a.escape=false}
   if(side>0&&s>260&&s<900&&j===0&&r()<.055)a.reversePanic=true
   s+=gap;prev=a
  }
 }
 // Commercial queues in the broad gaps. Keep the same surrounding
 // drivers and their independent reactions when sizing these vehicles.
 for(let [id,kind,paint,cruise] of [[514,'truck',0xf0dfb1,17.7],[463,'bus',0xdea957,17.3],[480,'truck',0xdeb7a9,15.1],[534,'truck',0xe4e2db,14.35]]){
   const a=sim.traffic[id-1]
   if(!a||a.dir<0)continue
   const body=vehicle(id,kind,paint,a.x,a.station)
   Object.assign(a,body,{vs:a.desired,speed:a.desired,panicSpeed:cruise,maxAccel:2.43,stop:6.13})
 }
 // Emergency response starts well clear of the damaged approach.
 for(let j=0;j<4;j++){
  let a=add(j%2?'van':'suv',j%2?-4.75:-1.58,1853+j*39,-1,j%2?0xe5e5df:0x2a3135)
  Object.assign(a,{emergency:true,desired:0,speed:0,vs:0,panicSpeed:15,staging:1744+j*10})
 }
 for(let i=0;i<49;i++){
  let e=i%6===0?1:-1,dir=r()>.46?1:-1
  let s=-295+1812*r(),x=e*(11.82+r()*.55)
  sim.pedestrians.push({id:1200+i,x,y:0,z:-s,dir,yaw:dir>0?0:PI,pitch:0,roll:0,speed:1.18+r()*.56,
   delay:r()*3.2,target:x,distance:r()*8,color:colors[floor(r()*colors.length)],lane:e,foot:true,initial:s})
 }
}
function danger(span,s,j,dir){
 if(s< -345||s>1630)return 0
 let i=ground(s)
 let q=span.panels[i]?.[dir<0?0:j+1]
 if(!q)return 0
 if(q.pose)return 1
 return q.critical&&q.crack>.556?.72:q.crack*.18
}
const choices=Array.from({length:3},()=>({}))
function caution(a){return a.goal>6.24&&-a.z>197&&-a.z<366}
function assess(sim,a){
 const t=sim.time,span=sim.span,p=sim.player,dir=a.dir
 let target=a.target,goal=a.goal,here=-a.z,dx=a.ground.dx,bike=a.kind==='bike'
 const at=clamp(floor(abs(a.x-dx)/3.16),0,2)
 if(t-a.switch>2.5&&abs(target-(a.x-dx))>1.62&&abs(a.vs)<1.5&&a.id>8){
   // Abort a merge that stalled beside another vehicle and recover
   // forward visibility in the lane the driver still occupies.
   goal=target=a.target=lanes[at]*dir;a.signal=0;a.switch=t;a.choose=t+2.21
 }
 let idx=clamp(floor(abs(target)/3.16),0,2)
 const v=max(0,dir*a.vs),alert=t>=a.reactAt
 if(a.freeze&&t>a.reactAt+6.6+10*a.fear&&!a.abandoned){a.escape=true;a.freeze=false}
 const changing=alert&&(t>31.78||caution(a))&&t>a.choose&&t-a.switch>2.43&&a.id>8&&a.escape&&v<25&&abs(a.x-dx-target)<.83
 const crossing=alert&&!bike&&abs(a.x-dx-target)>.53
 const both=changing||crossing
 for(let j=0;j<3;j++){
 let c=choices[j]
 c.front=114;c.rear=100;c.rearSpeed=0;c.speed=36;c.object=null;c.danger=100;c.brake=0
 const half=a.spec.w*.5
 c.left=j===0?.251+half:j*3.16+half-.11
 c.right=(j+1)*3.16-half-(j===2?.234:-.11)
 if(!both&&idx!==j)continue
 let x=both?lanes[j]*dir:goal
 if(bike)x=a.goal
 c.x=x
 if(alert)for(let d=4;d<max(29,min(79,v*(here>349?3.19:2.31)));d+=6.82){
 if(danger(span,here+d*dir,j,dir)>.52){c.danger=d;break}
 }
 }
 const scan=min(5,max(2,Math.ceil(v*.20)))
 for(let k=-2;k<=scan;k++){
  let list=sim.cells[a.cell+k*dir]
  if(!list)continue
  for(let b of list){
   if(a===b||abs(b.y-a.y)>7.4||b.wet)continue
   let dist=(a.z-b.z)*dir,half=(a.spec.l+b.spec.l)*.5
   if(dist>78||dist< -22)continue
   const lateral=b.x-dx
   let width=(a.spec.w+b.spec.w)*.5+min(2,abs(sin(b.yaw))*b.spec.l*.41)
   if(bike||b.kind==='bike')width-=.098
   for(let j=both?0:idx;j<=(both?2:idx);j++){
    let c=choices[j]
    if(abs(lateral-c.x)>width+.041)continue
    if(alert&&dir>0&&here>324&&!bike&&v<9.43&&dist>=-half-1.9&&dist<half+16&&abs(b.vs)<5.21){
      // The centre line is obstructed. Use the projected corners of the
      // stalled vehicle, not a full car-length exclusion on either side.
      // Aiming off-centre permits a walking-pace pass with 16 cm to spare.
      const basis=b.basis
      const reach=abs(basis.xx)*b.spec.w*.496+abs(basis.yx)*b.spec.h*.449+
       abs(basis.zx)*(b.spec.l-(b.crushF||0)-(b.crushB||0))*.494+a.spec.w*.5+.16
      const left=lateral>c.x?c.left:max(c.left,lateral+reach)
      const right=lateral>c.x?min(c.right,lateral-reach):c.right
      if(left<=right){
       c.left=left;c.right=right
       continue
      }
    }
    if(dist>0){
     if(dist-half<c.front){
      c.front=dist-half;c.speed=b.vs*dir;c.object=b;c.brake=b.brake
     }
    }else if(-dist-half<c.rear){c.rear=-dist-half;c.rearSpeed=b.vs*dir}
   }
  }
 }
 let safeGap=(a.gap+v*(alert?(here>349?.681:.372):.581))*(bike?.79:1),c=choices[idx]
 if(changing){
  a.choose=t+.253+.086*sin(a.phase+t)
  let best=-1e3,which=idx
  for(let j=max(0,idx-1);j<=min(2,idx+1);j++){
    let d=choices[j]
    if(j!==idx&&here>349){
      // If the nose has already reached a splitting joint a late swerve
      // across the next car is worse than continuing over the seam. If
      // there is space, match the speed of the gap before crossing.
      if(c.danger<max(7,v*1.16)&&v>6.3||d.danger<max(18,v*2.35))continue
      if(c.front<max(2.1,v*.58)&&v>5.73||d.rear<max(4.1,d.rearSpeed*.66))continue
    }
    const forward=max(4.36,v*.61)+max(0,v-d.speed)*1.45
    const backward=max(1.25,v*.428)+max(0,d.rearSpeed-v)*1.16
    // Both lanes must remain clear until the rear axle has passed
    // the stripe, even if the bumper is already in the target lane.
    const creep=v<1&&d.front>8&&d.rear>4&&d.rearSpeed<3
    if(j!==idx&&(d.rear<backward||d.front<forward||c.front<(creep?1.13:max(2.04,1.43*(v-c.speed)+2.4))||c.danger>54&&c.front>v*.87+2.7&&v-c.speed<5.2))continue
    let free=min(56,d.front,d.danger*1.075)
    let flow=d.front<50?clamp(d.speed-v,-11,8):3
    let grade=.52*free+1.36*flow+(j===idx?18.5:0)
    if(d.danger<56)grade-=1.02*(56-d.danger)
    if(a.freeze&&j===2)grade+=15
    if(grade>best){best=grade;which=j}
  }
  if(idx!==which){
   target=a.target=dir*lanes[which];a.switch=t;a.signal=which<idx?-1:1
   a.fromLane=idx
   a.decision='merge';c=choices[which]
  }
 }
 // A driver merging across a stripe still needs to follow both bumpers
 // until the rear quarter has passed. In particular, keep sight of a
 // stalled vehicle when the adjacent lane looks faster.
 if(both&&!bike&&a.fromLane!==undefined&&Math.abs(a.x-dx-choices[a.fromLane].x)<2.29){
   const old=choices[a.fromLane]
   if(old.front<.28+v*.82&&old.front<c.front&&old.speed<v+.4)c=old
 }
 a.gapFront=c.front;a.leadId=c.object?.id??-1
 if(dir>0&&alert&&here>324&&!bike){
  let offset=clamp(target,c.left,c.right)-target
  if(offset&&v<10){a.squeeze=offset;a.squeezing=t+1.06}
  else if(t>a.squeezing)a.squeeze=0
 }
 if(a.signal&&t-a.switch>1.94)a.signal=0
 let pace=a.desired+.11*sin(t*.54+a.phase),brake=0
 const escape=a.escape
 const following=c.object
 if(alert){
  const age=t-a.reactAt
  if(t<a.goAt){
   pace=escape?2.46+4.84*(1-a.fear):0
   brake=clamp(.57+a.fear*.36+.065*sin(a.phase),.4,1)
   if(a.id===9){pace=1.08;brake=.88}
   if(a.id===2||a.id===10||a.id===5||bike){pace=8.49;brake=.35}
   if(a.id>11&&a.station<320&&a.lane>3.18&&a.lane<6.28){pace=8.7;brake=.28}
   a.decision='brake'
  }else if(escape){
   pace=a.panicSpeed
   a.decision='escape'
   if(a.reversePanic&&age<7.63&&v<2.6&&c.rear>4.9){pace=-3.2;a.decision='reverse'}
  }else{
   pace=a.dir<0&&a.fear<.35&&age>8?min(10.5,a.desired):0
   a.decision='stop'
  }
  if(here>349&&c.danger<80&&c.danger<v*v*.082+8+v*.42){
   // Controlled stop upstream of the break, with room to turn out or
   // reverse. Avoid brake pulses as the observed gap crosses scan cells.
   let available=max(.1,c.danger-6.8)
   const decel=v*v/(2*available)
   if(decel<9.24||v<12||a.fear>.53){
     pace=min(pace,sqrt(10.13*max(0,available-1.14)))
     brake=max(brake,clamp(decel/a.stop,.2,1))
   }
  }else if(here<=349&&c.danger<73&&c.danger<v*v*.076+5.4){
   let canStop=c.danger>v*v*.048||v<14
   if(canStop&&a.fear>.18){pace=min(pace,max(0,(c.danger-5)*.5));brake=1}
  }
 }
 if(alert&&a.dir>0&&a.id>11&&a.station<232&&a.escape){
   // Keeping moving with the vehicle ahead leaves a braking margin on
   // the ascent. Panic lasts longer for drivers facing the rising deck.
   let e=smooth(23.65+a.attention*1.02,28.25+a.fear*.73,t)
   let react=mix(10.42,6.59,e)
   if(t<28.76+a.fear*.67){
    pace=react+sin(a.phase)*.51
    brake=clamp((v-pace)*.22,0,.46)
   }
 }
 if(bike&&alert&&t<29.63){pace=7.43;brake=clamp((v-pace)*.2,0,.92)}
 if(a.emergency){pace=sim.span.finale&&here>a.staging?min(17,(here-a.staging)*.64):0;a.decision='respond'}
 if(following&&c.front<63){
  if(a.observed!==following.id){a.observed=following.id;a.detected=t}
  const late=t>21&&t<a.reactAt&&(a.id===7||a.id===9)
  const lag=t>21&&t<a.reactAt&&a.attention<.452
  const lead=max(0,c.speed)
  const delta=v-lead
  const space=safeGap+clamp(delta*.731,0,11)
  if(!late&&!lag&&pace>=0){
   let catchUp=clamp((c.front-space)*.77,-7,22)
   let allowed=max(0,lead+catchUp)
   if(c.front<=a.gap)allowed=min(allowed,max(0,c.front*.74))
   if(c.front<v*v*.073-lead*lead*.072+1.11&&delta>2.2)brake=max(brake,.94)
   if(alert&&here>349&&c.brake>.62&&c.front<a.gap+v*1.19&&lead<v+.21){
     pace=min(pace,max(0,lead-1.4));brake=max(brake,min(1,c.brake*.89))
   }
   if(!alert&&c.front>6.12&&delta<.63)allowed=max(lead+.31,allowed)
   pace=min(pace,allowed)
  }
 }
 if(a.stunned>t||a.abandoned||a.damage>.73||abs(a.roll)>1.02){
  pace=0;brake=a.stunned>t?.44:1
 }
 if(t>21&&v<.38&&pace<.31&&a.decision!=='reverse'&&!a.emergency)brake=max(brake,.79)
 if(t>24&&t<32&&escape&&here>120&&here<420&&v>3&&v<12)brake=max(brake,.055)
 if(a.squeeze&&pace>0)pace=min(pace,3.58)
 a.response=pace;a.commandBrake=brake
}
export function pilot(sim,a){
 const t=sim.time,span=sim.span,dt=sim.dt,dir=a.dir,s=-a.z
 const g=span.sample(a.x,s,a.ground,2)
 let lane=a.target
 const bike=a.kind==='bike'
 if(a.id===3&&t>2.53&&t<20){
  let wiggle=.39*sin((t-2.53)*1.82)*smooth(9,6,t)
  lane=4.71-wiggle-3.12*smooth(7.22,12.19,t)
  a.signal=t<12.6?-1:0;a.target=lane
 }else if(a.id===5&&t>27&&t<30.4)lane=1.53+.22*sin((t-27)*1.29)
 else if(bike){
  lane=3.13+.054*sin(t*2.33)+.03*cos(t*1.01)
  if(t>20)lane+=.092*sin(t*2.3)
 }
 const panic=smooth(18+a.reaction*.71,22.53,t)
 a.panic=panic
 let stray=.035*sin(t*.91+a.phase)
 if(t>21){
  stray+=(bike?.071:a.fear)*panic*(.51*sin(t*1.97+a.phase)+.43*sin(t*.91+a.phase*2))*(1-.71*smooth(26,35,t))*(s>392?.6:1)
 }
 a.goal=lane+(a.squeeze||stray)
 if(t>=a.look){
  a.look=t+(abs(a.z-sim.player.z)<181?.061:.125)+.017*a.fear
  assess(sim,a)
 }
 const v=a.vs*dir,mag=abs(v)
 const local=a.x-g.dx,heading=angle(a.yaw-(dir<0?PI:0))
 let demand=clamp((a.response-v)*(a.response>v?1.11:1.97),-a.stop,a.maxAccel*(1-.47*a.damage))
 if(a.response>0)demand+=.168+.00054*v*mag+dir*g.pitch*9.81
 if(a.commandBrake&&v>a.response+.21)demand=min(demand,-a.stop*a.commandBrake)
 let throttle=max(0,demand),brake=clamp(-demand/8.14)
 if(a.response<-.2&&v<.36){throttle=max(-3.04,(a.response-v)*1.35);brake=0}
 if(a.response<.12&&a.response>=0&&mag<1.42)brake=max(.67,brake)
 const reverse=a.response<0&&v<.21
 let goalYaw=dir*(reverse?-1:1)*clamp((local-a.goal)/max(mag*.718,4.91),-.337,.337)
 if(t>28&&s>348&&mag>6&&a.contact&&!reverse&&!bike&&!a.emergency){
   // Brake the lateral motion before the predicted front corner reaches
   // the rail. Account for side-slip relative to the rolling road surface.
   const cross=dir*(a.vx-g.vx),rel=dir*local
   const ahead=rel+cross*.54
   const width=a.spec.w*.504+min(.61,abs(sin(heading))*a.spec.l*.38)
   const margin=clamp(ahead,width+.32,9.27-width)-ahead
   let slip=cross+mag*sin(heading)
   goalYaw+=clamp((slip*.48-margin*1.27)/max(8,mag),-.11,.11)
   if(abs(margin)>.36)throttle*=.56
 }
 let assist=atan(a.spec.base*1.84/max(3.03,mag))
 let steer=(angle(goalYaw-heading)*assist*1.72-.144*a.omega)*(reverse?-1:1)
 if(bike)steer-=clamp(heading*.37,-.27,.27)
 if(a.abandoned||a.damage>.735){
   steer=a.steer;throttle=0
   // An engine cut-out removes propulsion. A driver can still brake, or
   // release the pedal after the jolt and get pushed out of the crush.
   brake=a.abandoned?1:a.stunned>t?.92:.077+.236*a.fear
 }
 if(t<a.skidding){steer=a.steer;throttle=0;brake=.74}
 if(a.id===7&&t>25.57&&t<26.95&&a.damage<.1){steer+=.117}
 const ctrl=a.control
 ctrl.accel=throttle;ctrl.brake=brake;ctrl.steer=clamp(steer,-.536,.536);ctrl.hand=!!(a.abandoned||t<a.skidding)
 // The brake switch closes before appreciable deceleration at the tyres.
 a.stopLight=t>=a.reactAt&&(t<a.goAt+.61||a.id>11&&dir>0&&a.station<232&&t<28.49+a.fear*.78)||a.response<.18&&t>21
}
const walkPoint={}
function detour(s){
 let dist=min(abs(s),abs(s-1280))
 return smooth(11.06,8.06,dist)
}
export function walk(sim,dt){
 const people=sim.pedestrians,t=sim.time
 for(let i=0;i<people.length;i++){
  const p=people[i],s=p.locked??-p.z,j=ground(s)
  if(p.hidden)continue
  if(p.dropping){
   p.x+=dt*p.vx;p.z+=dt*p.vz;p.vy-=9.81*dt;p.y+=dt*p.vy
   if(p.y<-.8)p.hidden=true
   continue
  }
  let edge=sim.span.edges[j]?.[p.lane<0?0:1]
  if(!edge)continue
  let a=sim.span.nodes[j],b=sim.span.nodes[j+1],u=clamp((s-a.s)/STEP)
  const active=t>21+p.delay
  if(active){
   p.speed=move(p.speed,3.8+.63*sin(p.id),dt*1.96)
   if(p.foot)p.dir=s<0?-1:1
  }
  const waiting=edge.pose||sim.span.edges[j+p.dir]?.[p.lane<0?0:1].pose
  if(waiting||p.frozen){p.speed=0;p.frozen=true}
  const bypass=detour(s),x=mix(p.target,p.lane*20.55,bypass)
  const path=(detour(s+.02)-detour(s-.02))/.04*(p.lane*20.55-p.target)
  const pitch=atan((b.y-a.y+(b.r-a.r)*x)/STEP)
  p.pitch=p.dir*pitch;p.roll=p.dir*atan(mix(a.r,b.r,u))
  if(edge.pose){
    p.locked=s
    const z=edge.pose
    poseAt(z,x,u,walkPoint)
    const du=(z.y1-z.y0+x*(z.uy1-z.uy0))/STEP
    const tilt=mix(z.uy0,z.uy1,u)
    p.roll=p.dir*asin(clamp(tilt,-1,1))
    p.pitch=p.dir*asin(clamp(du,-1,1))
    p.x=walkPoint.x-.11*tilt;p.z=walkPoint.z+.11*du;p.y=walkPoint.y+.111
    if(abs(du)>.69||abs(tilt)>.67||p.y<.42){
     p.dropping=true
     p.vx=mix(z.vx0+x*z.vux0,z.vx1+x*z.vux1,u)
     p.vy=mix(z.vy0+x*z.vuy0,z.vy1+x*z.vuy1,u)
     p.vz=mix(z.vz0+x*z.vuz0,z.vz1+x*z.vuz1,u)
    }
    continue
  }
  if(p.departed&&t-p.departed<2.13){
    let q=smooth(p.departed,p.departed+2.13,t)
    p.x=mix(p.startX,x+mix(a.x,b.x,u),q)
    let across=p.x-mix(a.x,b.x,u)
    p.y=mix(a.y+a.r*across,b.y+b.r*across,u)+q*.11+.69*smooth(1.34,0,abs(abs(across)-9.49))
    p.yaw=mix(-p.lane*PI*.5,p.dir>0?0:PI,q)
  }else{
    p.x=x+mix(a.x,b.x,u)*(1-bypass)
    p.y=mix(mix(a.y+a.r*x,b.y+b.r*x,u)+.111,height(0)+.15,bypass)
    p.yaw=(p.dir>0?0:PI)-atan(path)
  }
  let travel=dt*p.speed
  p.z-=p.dir*travel/sqrt(1+path*path)
  p.strides=(p.strides??0)+travel/mix(1.442,2.17,smooth(1.65,3.2,p.speed))
  p.distance+=travel
 }
}
