// Four independently suspended contact patches. Forward in the road frame
// is +s = -worldZ. Force, moment and tyre slip use metres, kg and seconds.
import {VEHICLE_SPECS} from '../fleet/specs.js'
import {smooth,clamp,mix,move,height,angle,PI} from '../math.js'
import {basis,damage} from './damage.js'
import {quake} from './structure.js'
import {transport} from './angular.js'

import {sin,cos,atan,tan,exp} from './scalars.js'
const {abs,sqrt,max,min}=Math
const gravity=9.81
const vehicleData={
 // Mass, centre height, rearward offset, engine torque, max tyre grip
 sedan:[1540,.532,.048,322,.935],suv:[2240,.722,.026,525,.95],pickup:[2570,.794,.09,565,.88],
 van:[2970,.971,.045,485,.872],truck:[8330,1.406,.11,1410,.798],bus:[12640,1.31,.28,1850,.787],bike:[319,.652,0,109,1.047]
}
export function vehicle(id,kind,color,x,s,dir=1){
 const spec=VEHICLE_SPECS[kind], [m,cg,rear,torque,grip]=vehicleData[kind]
 const {w,l,h,track,base}=spec
 const car={id,kind,color,x,y:height(s),z:-s,yaw:dir<0?PI:0,pitch:dir*atan(height(s+1)-height(s)),roll:0,
  speed:11.18,steer:0,brake:0,damage:0,spin:0,torque,grip,rear,cg,engineDamage:0,lost:0,
  wheels:[-1,1,-1,1].map((side,j)=>({offset:0,force:m*gravity/4,contact:true,
   x:side*track/2,s:(j<2?1:-1)*base/2,surface:{},damage:0,steer:0,slip:0,compression:0})),
  vx:0,vy:0,vs:dir*11.18,vr:0,vp:0,omega:0,spec,dir,m,inv:1/m,ax:0,ay:0,az:0,gear:3,rpm:1770,shift:0,
  ix:m*(l*l+h*h)*.078,iy:m*(l*l+w*w)*.084,iz:m*(w*w+h*h)*.088,
  hit:0,quake:0,glass:0,mirror:0,hitX:0,hitZ:0,hitY:.65,dents:[],shards:[],abandoned:false,panic:0,signal:0,
  lane:x,target:x,station:s,contact:4,ground:{},air:0,lastHit:-3,wet:false,slip:0,skid:0,control:{},stunned:0,
  lastBrake:0,lastShed:-1,reverse:0,lastFire:-3,lastDanger:-10,pending:0,loadN:m*gravity}
 basis(car)
 return car
}
const gears=[0,4.68,3.12,2.18,1.65,1.305,1.04,.847]
function engine(a,v,gas,dt){
 let speed=abs(v),gear=a.gear
 a.shift=max(0,a.shift-dt)
 if(v<-.25)gear=-1
 else if(gear<=0)gear=1
 else if(!a.shift){
   let target=1+(speed>6.7)+(speed>12.5)+(speed>18.7)+(speed>24.3)+(speed>31.4)+(speed>38.65)
   if(target>gear||target<gear&&speed<[0,0,5.3,10.6,16.6,22.6,29.9,37.2][gear]){
    gear=target;a.shift=.15
   }
 }
 a.gear=gear
 const ratio=gears[abs(gear)]*3.275,r=a.spec.r
 let rpm=clamp(speed*ratio*9.549/r+gas*(353+max(0,4-speed)*219),738,6510)
 a.rpm=mix(a.rpm,rpm,dt*(a.shift?14.1:8.4))
 const torque=a.torque*clamp(1-.213*((a.rpm-3670)/2590)**2,.51,1)
 const accel=gas*min(5.83,torque*ratio*.918/r*a.inv)
 return accel*(a.shift?1-.55*sin(a.shift*PI/.15):1)*(1-.26*a.damage-.186*a.engineDamage)*smooth(43,38,speed)
}
export function playerInput(sim,keys,dt){
 const a=sim.player,t=sim.time,span=sim.span,mode=sim.mode,intro=mode==='intro',safe=mode==='safe'||mode==='won'
 let gas=clamp(keys.gas||0),brake=clamp(keys.brake||0),turn=clamp(keys.turn||0,-1,1),hand=!!keys.hand
 let g=span.sample(a.x,-a.z,a.ground)
 const dx=a.x-g.dx-4.72,ys=sin(a.yaw),yc=cos(a.yaw)
 let v=yc*(a.vs-g.vs)-ys*(a.vx-g.vx),speed=abs(v)
 a.quake=quake(t)*smooth(1761,1650,-a.z)
 const c=a.control
 if(intro){gas=brake=turn=0;hand=false}
 if(mode==='fail'){gas=turn=0;brake=1;hand=false}
 if(safe){
   const time=t-sim.endTime
   if(time>1.47||-a.z>1840){
    gas=turn=0;brake=clamp(.25+(time-1.47)*.49,.32,.92)
   }
 }
 const reverse=brake>.07&&v<.26&&mode==='drive'&&!hand
 let accel=engine(a,v,gas,dt)
 if(reverse){
  a.reverse+=dt
  if(a.reverse>.093||v<-.08){accel=-brake*max(0,3.71+v*.55);brake=0;a.gear=-1}
 }else a.reverse=0
 if(v<-.3&&gas>.09)brake=max(brake,gas*.62)
 if(hand)accel=0
 const limit=clamp(atan((5.11+4.61*smooth(5,28,speed))*a.spec.base/max(4,v*v)),.021,.534)
 const centering=clamp((v<-.28?-1:1)*a.yaw*(1.12+.48*smooth(1,13,speed))+.078*a.omega,-limit,limit)
 let steer=turn*limit
 if(!hand){
 // At speed the rack self-centres as the driver releases the key. A small
 // yaw damper leaves tyre saturation and opposite lock available for slides.
 steer-=centering*(1-abs(turn))*.99
 if(turn&&v>3){
   let heading=atan(4.17/max(5.2,v))
   let desired=turn*heading
   steer=clamp((desired-a.yaw)*(.9+3.5/max(3,v))-.084*a.omega,-limit,limit)
 }
 // Lane departure correction is a small rack torque on release. It has
 // no authority while steering, in the air or if the handbrake is held.
 if(!turn&&v>3&&a.contact>=3&&!intro&&g.ok&&!g.broken){
   let lane=clamp(Math.round(dx/3.16),-1,1),d=dx-3.16*lane
   let trim=smooth(.18,.018,abs(a.yaw))*smooth(.24,.02,abs(a.omega))*smooth(1.49,1.07,abs(d))
   let heading=clamp(d*1.704/max(6,v),-.10,.10)
   steer+=clamp(trim*(heading*1.26+.023*g.roll),-limit*.57,limit*.57)
 }
 }
 if(intro){
  const target=11.18-.023*sin(t*1.663)-smooth(21.39,24.53,t)*4.22
  const effort=clamp((target-v)*5.25+g.pitch*gravity+.256,-5.22,3.54)
  accel=max(0,effort);brake=clamp(-effort/8.35)
  steer=clamp(dx*.052-a.yaw*.78-a.omega*.097,-.089,.089)+.00118*sin(t*2.79)
 }
 c.accel=accel;c.brake=brake;c.hand=hand;c.steer=steer;c.gas=gas
 return c
}
function underwater(sim,a,dt){
 if(a.y<=-10)return
 a.vx*=.959;a.vs*=.959;a.vy=(a.vy-3.1*dt)*.967
 a.vr*=.947;a.vp*=.961;a.omega*=.951
 transport(a,dt)
 a.speed*=.924
}
export function enterWater(sim,a){
 if(a.wet)return
 a.wet=true
 sim.emit('splash',a.x,0,a.z,clamp(.125+.19*sqrt(a.m/5000)*clamp(abs(a.vy)/24,.27,1.4),.134,.55),
  {mass:a.m,velocity:abs(a.vy),vehicle:a.id,normal:[a.vx,-a.vs]})
 a.contact=0
 for(let w of a.wheels){w.contact=false;w.force=0}
}
// A distant, supported car can hold its last tyre forces between solves.
// Positions, collisions and loads on the structure still advance every tick.
export function drift(sim,a,dt){
 transport(a,dt)
 if(a.contact&&sim.time>18&&a.loadN>0)sim.span.load(a.x,-a.z,a.loadN)
 a.spin+=a.speed*dt/a.spec.r*(a.control.hand?.52:1)
}
export function dynamics(sim,a,dt,travel=dt){
 if(a.wet){underwater(sim,a,dt);return}
 const c=a.control,t=sim.time,m=a.m,span=sim.span
 const player=!a.id,bike=a.kind==='bike'
 const f=basis(a),cy=cos(a.yaw),sy=sin(a.yaw)
 const lastX=a.vx,lastS=a.vs,lastY=a.vy
 const v=a.vs*cy-a.vx*sy,mag=abs(v)
 const steerSpeed=player?10.86:6.14
 a.steer=move(a.steer,mix(a.steer,c.steer||0,1-exp(-dt*steerSpeed)),dt*(player?1.61:1.14))
 const tanDelta=tan(a.steer)
 const brake=c.brake||0,engineA=c.accel||0
 a.brake=max(brake,c.hand?.86:0)
 let Fx=0,Fs=0,Fy=0,torqueR=0,torqueP=0,torqueY=0,count=0,slip=0,maxHit=0
 const cg=a.cg,base=a.spec.base
 const rolled=abs(a.roll)>1.21||abs(a.pitch)>1.18
 const suspensionUp=clamp(f.yy,.34,1)
 // A finite rolling tyre contributes a round contact envelope. Forces are
 // evaluated at each patch using its own moving-surface velocity and slope.
 for(let j=0;j<4;j++){
  let w=a.wheels[j],lx=w.x,ls=w.s
  const dx=f.xx*lx-f.zx*ls,ds=-f.xz*lx+f.zz*ls
  const x=a.x+dx,s=-a.z+ds,h=a.y+f.xy*lx-f.zy*ls
  const g=span.sample(x,s,w.surface,player?0:abs(s+sim.player.z)<185?1:2)
  const compression=(g.y-h)/suspensionUp-w.damage*.042
  w.wx=x;w.ws=s;w.y=h;w.compression=compression
  const rear=j>1
  const delta=rear?0:atan(tanDelta/(1+tanDelta*lx/base))
  w.steer=delta
  const active=!rolled&&g.ok&&compression>-.192&&compression<.57
  w.offset=move(w.offset,active?clamp(compression,-.19,.177):-.19,dt*(compression<-.19?1.87:4.68))
  if(!active){
   w.contact=false;w.force=0;w.slip=0
   continue
  }
  // Contact velocity in the local rigid body is omega cross r. The
  // rotational component includes the height of the roll centre as well
  // as the longitudinal and lateral offsets of this specific tyre.
  const armY=clamp(compression,-.19,.18)-cg,armZ=-ls-a.rear
  const rx=a.omega*armZ-a.vr*armY,ry=a.vr*lx-a.vp*armZ,rz=a.vp*armY-a.omega*lx
  const relX=a.vx-g.vx+f.xx*rx+f.yx*ry+f.zx*rz
  const relS=a.vs-g.vs-f.xz*rx-f.yz*ry-f.zz*rz
  const rate=g.vy+relS*g.pitch+relX*g.roll-a.vy-(f.xy*rx+f.yy*ry+f.zy*rz)
  const normalForce=clamp((gravity*(.25+(rear?.5:-.5)*a.rear/base)+
       (21.16-2*w.damage)*compression+max(0,compression-.162)*118+
       (rate>0?2.26:2.81)*rate),0,compression>.17?24:12.42)
  w.contact=normalForce>0;w.force=m*normalForce
  if(!w.contact){w.slip=0;continue}
  count++
  if(compression>.175&&rate>3.86)maxHit=max(maxHit,rate)
  let inv=1/sqrt(1+g.roll*g.roll+g.pitch*g.pitch)
  const N=normalForce*inv
  let faX=-g.roll*N,faS=-g.pitch*N
  let cs=rear?cy:cos(a.yaw+delta),sn=rear?sy:sin(a.yaw+delta)
  let lateral=relX*cs+relS*sn,forward=relS*cs-relX*sn
  let speed=abs(forward)
  const roadGrip=a.grip*(1-.283*g.crack-.298*w.damage)
  let grip=roadGrip*normalForce
  const skidRear=c.hand&&rear
  // Longitudinal demand is torque at the half-shaft minus tyre resistance.
  let demand=engineA*(rear?.269:.231)
  const rolling=.172+(.061*a.damage)+.414*w.damage
  let drag=rolling*.25+brake*(rear?1.76:2.53)+(c.hand?(rear?3.66:1.19):0)
  let longitudinal=move(demand,clamp(-forward*11.6+g.pitch*2.45,-8.8,8.8),drag)
  if(brake>.2&&speed<.08)longitudinal=clamp(-forward*12+g.pitch*2.45,-drag,drag)
  // Combined slip ellipse, softened just before the limit. Keep some
  // steering reserve under ABS braking. A locked rear axle has very little.
  let longLimit=grip*(skidRear?.98:brake>.09?.914:.946)
  let raw=longitudinal
  longitudinal=clamp(longitudinal,-longLimit,longLimit)
  const latDemand=-lateral*min(10.43,normalForce*(rear?16.6:14.7)/max(2.07,speed))
  let limit=sqrt(max(.001,grip*grip-longitudinal*longitudinal))*(skidRear?.39:1)
  const corner=clamp(latDemand,-limit,limit)
  let sideSlip=abs(latDemand)-limit,spinning=abs(raw)-longLimit
  w.slip=clamp(max(sideSlip*.29,spinning*.58,skidRear?1:0))*smooth(1.1,4.4,speed+abs(lateral))
  slip=max(slip,w.slip)
  const tx=corner*cs-longitudinal*sn,ts=corner*sn+longitudinal*cs
  const vertical=(N+(tx*g.roll+ts*g.pitch)*inv)
  faX+=tx;faS+=ts
  if(t>18)span.patch(g,faX*m,vertical*m,-faS*m)
  const localX=faX*f.xx+vertical*f.xy-faS*f.xz
  const localY=faX*f.yx+vertical*f.yy-faS*f.yz
  const localZ=faX*f.zx+vertical*f.zy-faS*f.zz
  Fx+=faX;Fs+=faS;Fy+=vertical
  torqueR+=lx*localY-armY*localX
  torqueP+=armY*localZ-armZ*localY
  torqueY+=armZ*localX-lx*localZ
 }
 let prev=a.contact
 a.contact=count
 if(count){
  if(maxHit>6&&a.air>.094){
   sim.emit('land',a.x,a.y,a.z,clamp(maxHit*.071),{vehicle:a.id,velocity:maxHit})
   if(maxHit>8.9)damage(sim,a,0,.239,-base*.42,(maxHit-7)*.64,'landing')
  }
  a.air=0
 }else a.air+=dt
 if(player)span.sample(a.x,-a.z,a.ground)
 a.vx+=dt*(Fx-a.vx*.0047)
 a.vs+=dt*(Fs-a.vs*abs(a.vs)*.00054);a.vy+=dt*(Fy-gravity)
 a.vr+=dt*torqueR*m/a.iz;a.vp+=dt*torqueP*m/a.ix;a.omega+=dt*torqueY*m/a.iy
 if(bike&&count){
  a.vr+=dt*(-8.22*a.vr+47*(clamp(a.omega*a.speed*.096,-.513,.513)-a.roll))
 }
 // Structural damping and steering damper. All torques go away on takeoff.
 const rolling=clamp(Fy*.108)
 a.vr*=1-dt*(.045+.88*rolling);a.vp*=1-dt*(.042+.63*rolling)
 a.omega*=1-dt*(.036+(player&&!c.hand?.92:.59)*rolling)
 a.vr=clamp(a.vr,-5.3,5.3);a.vp=clamp(a.vp,-4.72,4.72);a.omega=clamp(a.omega,-4.91,4.91)
 transport(a,travel)
 a.loadN=Fy*m
 a.speed=a.vs*cy-a.vx*sy
 if(count)a.spin+=a.speed*travel/a.spec.r*(c.hand?.52:1)
 else a.spin+=travel*v/a.spec.r*.94
 a.ax=mix(a.ax,(a.vx-lastX)/dt,.137);a.ay=mix(a.ay,(a.vy-lastY)/dt,.137);a.az=mix(a.az,(a.vs-lastS)/dt,.137)
 a.slip=mix(a.slip,slip,.144)
 a.hit=move(a.hit,0,dt*1.71)
}
