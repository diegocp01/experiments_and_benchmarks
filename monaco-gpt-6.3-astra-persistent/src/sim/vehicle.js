import { G, MASS, WB, R, clamp, sat, lerp } from './path.js';

const {min,max,abs,sin,cos,sqrt,atan,atan2,sign}=Math;
const SHIFT=11700, SPEEDS=[0,102,138,170,203,237,273,308,347];
const INVERSE_RATIOS=SPEEDS.map(v=>v/(SHIFT*3.6));
const FRONT=.455, CG=.29, MAX_BRAKES=37600, BATTERY=4e6;
const X=[-.81,.81,-.7775,.7775],Z=[1.7,1.7,-1.7,-1.7];
const FRONT_LEVER=(1-FRONT)*WB, REAR_LEVER=-FRONT*WB;
export const SPEC={mass:MASS,wheelbase:WB,cg:CG,front:FRONT,brakeForce:MAX_BRAKES,
  tireRadius:R,gearSpeeds:SPEEDS,shift:SHIFT,battery:BATTERY};
export function chooseGear(v){
  let g=1;
  while(g<8 && v*3.6>SPEEDS[g]*.97)g++;
  return g;
}
export const engineRPM=(v,g)=>clamp(v/INVERSE_RATIOS[g],4100,12530);
const engineTorque = rpm=>rpm<6500?200+.06*(rpm-4100):rpm<9200?
  344+.025*(rpm-6500):min(411,400000*9.5493/rpm)*clamp((12600-rpm)/450,0,1);

function powertrain(c,dt) {
  c.gearDelay=max(0,c.gearDelay-dt); c.shiftCut=max(0,c.shiftCut-dt);
  const rpm=engineRPM(c.v,c.gear);
  let delta=c._shift;
  if (c._auto) {
    if(rpm>SHIFT && c.gear<8 && c.throttle>.1)delta=1;
    else if(c.gear>1 && c.v*3.6<SPEEDS[c.gear-1]*(c.brake>.05?.91:.80))delta=-1;
    else delta=0;
  }
  if (!c.gearDelay && delta && (delta>0?c.gear<8:c.gear>1&&c.v*3.6<SPEEDS[c.gear-1]*1.045)){
    c.gear+=sign(delta); c.gearDelay=delta>0?.12:.095; c.shiftCut=delta>0?.043:.026;
  }
  const wheelSpeed=max(c.v,(c.wheels[2].omega+c.wheels[3].omega)*R*.5);
  c.rpm=lerp(c.rpm,engineRPM(wheelSpeed,c.gear)+110*c.throttle,dt*27);
  const torque=engineTorque(c.rpm);
  const ice=torque/(INVERSE_RATIOS[c.gear]*9.5493);
  const baseline=185000*sat((c.battery-.08)*5)*sat((c.v-13)/28);
  const boost=c.boost&&c.battery>.002&&c.throttle>.05&&c.brake<.01;
  const kw=boost?min(350000,max(200000,baseline)+150000):baseline;
  // Free rear-wheel spin can reach the limiter before road speed does.
  const limiter=!c._tc?sat((12410-c.rpm)/340):c._auto?1:sat((12410-rpm)/290);
  const clutch=(1-.89*sat(c.shiftCut*85))*limiter;
  const motor=min(kw,350000*sat((98.6-c.v)/17.8))*clutch*c.throttle;
  c._motor=motor; c.deploying=boost;
  const drive=(ice*c.throttle*clutch+motor/max(15,c.v))*.954;
  c._power=drive;
  return drive;
}

// Wheel and chassis coordinate convention: +lateral right, +longitudinal
// forward, yaw clockwise. All force calculations are in SI units.
export function integrate(c,dt,track,road,out){
  const v=c.v,r=c.yawRate,v2=v*v,mass=MASS+c.fuel,mg=G*mass;
  const response=dt*20;
  // With intervention disabled, a tap must be short enough to meter the
  // pedals. A held input still reaches full pressure and can lock or spin.
  c.throttle+=clamp(c._gas-c.throttle,-dt*15,dt*(c._tc?9.8:min(9.8,5+.095*v)));
  c.brake+=clamp(c._brake-c.brake,-dt*14,dt*(c._abs?14:8));
  c.steer+=clamp(c._steer-c.steer,-dt*2.2,dt*2.2);
  c.brakeLights=c.brake>.085;
  const active=(abs(c.steer)<.022 && c.throttle>.78 && c.brake<.01 && v>43)?1:0;
  c.activeAero+=clamp(active-c.activeAero,-dt*11,dt*6);
  // Front and rear wing failure, dirty air, heave and pitch all affect load.
  const floor=clamp(1-c.ride*3.8-abs(c.pitch)*4.4-abs(c.roll)*2.8,.60,1.14);
  const front=(.76*(1-.78*c.wing)*(1-.28*c.activeAero)+.54*floor)*(1-.19*c.dirty);
  const rear=(.99*(1-.28*c.activeAero)+.57*floor)*(1-.09*c.dirty);
  c.downforce=(front+rear)*v2;
  c.frontBalance=front/(front+rear);
  c.drag=(.756-.197*c.activeAero+.094*c.damage)*v2*(1-.205*c.draft);
  const drive=powertrain(c,dt);
  const brake=c._brakes=c.brake*MAX_BRAKES;
  const coast=(1-c.throttle)*min(680,v*58);
  const longTransfer=clamp(c.longLoad,-45,23)*mass*CG/WB;
  const latTransfer=clamp(c.latLoad,-49,49)*mass*CG/1.59;
  const frontLoad=mg*FRONT+front*v2-longTransfer;
  const rearLoad=mg*(1-FRONT)+rear*v2+longTransfer;
  const sn=sin(c.yaw),cs=cos(c.yaw);
  const slope=G*mass*(road.grade||0), bank=G*mass*(road.bank||0);
  let fx=-c.drag-slope*cs-bank*sn-min(116,v*50), fy=slope*sn-bank*cs, torque=0;
  let sumDrive=0,sumBrake=0,scrub=0,lock=0,spin=0,kerb=0;
  const invVel=1/max(4,v);
  for(let i=0;i<4;i++){
    const w=c.wheels[i],a=i<2,side=i%2?1:-1,x=X[i],z=Z[i];
    const yawArm=a?FRONT_LEVER:REAR_LEVER, share=a?.485:.515;
    const camberGain=clamp(1+side*c.roll*1.4,.92,1.04);
    const wheelD=c.d+x*cs+z*sn-.5*road.k*z*z;
    const onKerb=(road.kerb===side && wheelD*side>road.half-.93);
    const clip=onKerb?sat((wheelD*side-road.half+.93)*3.5):0;
    // Road undulations are spatially coherent on consecutive wheels.
    const sw=c.s+z*cs-x*sn;
    const roadRipple=.0013*sin(.87*sw+wheelD*.84)+.00065*sin(sw*2.54+wheelD);
    const ground=roadRipple+clip*(.026+.011*sin(sw*5.7))-(w.puncture?.061:0);
    const bump=clamp((ground-w.ground)/dt,-2,2);
    w.ground=ground;
    kerb=max(kerb,clip);
    const staticWheel=mg*(a?FRONT:1-FRONT)*.5;
    const nominal=(a?frontLoad:rearLoad)*.5-side*share*latTransfer;
    w.load=max(0,nominal+clamp(bump*745,-nominal,3700));
    w.contact=w.load>20;
    // Heave springs operate about static ride height. Unsprung motion goes
    // into contact load before the sprung mass responds, including curb strikes.
    const rest=clamp((nominal-staticWheel)/178000-ground,-.055,.052);
    w.damping+=((rest-w.compression)*2420-w.damping*69)*dt;
    w.compression+=w.damping*dt;
    w.radius=R-(w.puncture?.061:0)-clamp((w.load-staticWheel)/620000,-.004,.009);
    w.steer=(a?atan(Math.tan(c.steer)/(1-x*Math.tan(c.steer)/WB)):0)
      +w.damage*(a?.043:.018)*side;
    const ss=sin(w.steer),cc=cos(w.steer), lon=v-r*x, lat=c.vz+r*yawArm;
    const roll=lon*cc+lat*ss;
    const alpha=w.angle=-atan2(lat*cc-lon*ss,max(abs(roll),4.5));
    const targetTemp=94,thermal=clamp(1-.00009*(w.temp-targetTemp)**2,.73,1);
    const efficiency=thermal*camberGain*(1-.16*w.wear)*(1-.32*w.damage)*(w.puncture?.27:1)
        *(1-.215*clip)*clamp(1.08-w.load*.000035,.785,1.13);
    w.grip=efficiency;
    const budget=efficiency*w.load;
    const maxLat=1.87*budget, maxLong=1.92*budget;
    const yDemand=sin(1.43*atan((a?14.9:15.35)*alpha));
    const fade=clamp(1-max(0,w.brakeTemp-1000)*.00063,.62,1);
    const brakeDemand=brake*fade*(a?c.brakeBias:1-c.brakeBias)*.5;
    const driveDemand=a?0:drive*.5;
    let request=driveDemand-brakeDemand-(a?0:coast*.5);
    const limited=request<0?c._abs||!a:c._tc;
    if(limited) {
      const spare=sqrt(max(request<0?.09:.013,1-yDemand*yDemand));
      const cap=maxLong*spare*(request<0?.987:.98);
      request=clamp(request,-cap,cap);
    }
    // Longitudinal slip grows when wheel torque exceeds the per-patch
    // friction ellipse. Free wheel inertia carries spin and lock between steps.
    const capacity=maxLong*sqrt(max(.03,1-yDemand*yDemand));
    const residual=sign(request)*max(0,abs(request)-capacity);
    if(abs(residual)>1&&!limited) w.slipSpeed+=residual*.057*dt;
    else w.slipSpeed*=max(0,1-dt*(limited?19:10));
    w.slipSpeed=clamp(w.slipSpeed,-max(0,roll),32);
    const xDemand=request/max(1,maxLong);
    const slip=w.slip=clamp(xDemand*.072,-.1,.1)+w.slipSpeed*invVel;
    const angularGoal=max(0,roll*(1+clamp(xDemand*.072,-.10,.1))+w.slipSpeed)/w.radius;
    w.omega=lerp(w.omega,angularGoal,sat(dt*64));
    w.spin+=w.omega*dt;
    w.lock=sat((-slip-.13)*1.43)*sat(v*.24);
    const spinning=sat((slip-.12)*1.5);
    const norm=1/sqrt(max(1,xDemand*xDemand+yDemand*yDemand));
    const dragPenalty=1-.22*w.lock-.14*spinning;
    const Xforce=w.fx=xDemand*norm*maxLong*dragPenalty-(w.puncture?min(520,v*80):0);
    const Yforce=w.fy=yDemand*norm*maxLat*(1-.91*w.lock-.77*spinning);
    const wx=Xforce*cc-Yforce*ss,wy=Xforce*ss+Yforce*cc;
    fx+=wx; fy+=wy; torque+=wy*yawArm-wx*x;
    if(!a && request>0) sumDrive+=max(0,Xforce);
    if(request<0) sumBrake+=max(0,-Xforce);
    lock=max(lock,w.lock);spin=max(spin,spinning);
    const slipPower=abs(Yforce*alpha*v)+abs(Xforce*slip*v);
    const air=(1-.21*c.dirty);
    w.brakeTemp+=dt*(abs(Xforce)*sat(brakeDemand/max(1,abs(request)))*v/1440
      -(w.brakeTemp-35)*(.025+.00195*abs(v))*air);
    w.temp+=dt*(slipPower/14200+max(0,w.brakeTemp-210)*.00087
      -(w.temp-38)*(.005+.00015*abs(v))*air);
    w.wear=sat(w.wear+dt*(.00019+slipPower/1.22e7)*(1+.017*max(0,w.temp-109)));
    scrub=max(scrub,(sat((abs(alpha)-.046)*8)+w.lock+spinning)*sat(v*.1));
  }
  c.scrub=sat(scrub); c.lock=lock; c.wheelspin=spin;
  c.deploy=sat(c._motor/350000*sumDrive/max(1,drive));
  c.regen=min(350000,sumBrake*v*.41);
  c.harvest+=c.regen*dt;
  c.battery=sat(c.battery+(c.regen*.87-c.deploy*350000/.95)*dt/BATTERY);
  c.fuel=max(0,c.fuel-c.throttle*.018*dt);
  const a=c.wheels;
  c.ride=-(a[0].compression+a[1].compression+a[2].compression+a[3].compression)*.25;
  c.pitch=((a[2].compression+a[3].compression)-(a[0].compression+a[1].compression))/(2*WB);
  c.roll=((a[1].compression+a[3].compression)-(a[0].compression+a[2].compression))/3.175;
  for(let i=0;i<4;i++)a[i].travel=a[i].ground-c.ride-Z[i]*c.pitch+X[i]*c.roll;
  c.impact=max(0,c.impact-dt*3.2);
  c.kerb=max(kerb,c.kerb-dt*9);
  // The pair of titanium wear plates is 22 mm above the model origin.
  // Include its 5 mm road offset, sprung pitch/roll and the same transverse
  // resurfacing joins rendered by the asphalt shader, 63 m apart.
  let skid=0;
  if(c.ride<-.014||kerb){
    const s=road.s-1.22+(road.s<1.22?track.length:0);
    const join=sat(1-abs((s+13.4+c.d*.024)%63-31.5)/1.28);
    const bump=.0013*sin(.87*s+c.d*.84)+.00065*sin(2.54*s+c.d)+.006*join*join;
    const shoe=.027+c.ride-1.22*c.pitch-.11*abs(c.roll);
    const edge=.068+c.ride-c.pitch-.87*c.roll*road.kerb;
    const curb=kerb*(.018+.076*sat((c.d*road.kerb+.87-road.half+.93)/.93));
    skid=max(sat((bump-shoe)*320),sat((curb-edge)*135))*sat(v/34);
  }
  c.sparks=max(0,c.sparks-dt*8,skid);
  c.forceX=fx;c.forceY=fy;
  c.ax=fx/mass; c.ay=fy/mass;
  c.longLoad=lerp(c.longLoad,c.ax,response);
  c.latLoad=lerp(c.latLoad,c.ay,response);
  // Semi-implicit integration of body-plane equations of motion. A rolling
  // constraint takes over below walking pace where the slip denominator vanishes.
  const free=sat((Math.hypot(v,c.vz)-2)/5);
  const recovery=c.wallTimer>0||c.sideContact>0||c.wall!==0;
  const yawAccel=torque/1065;
  const dr=v*Math.tan(c.steer)/WB;
  c.yawRate=lerp(recovery?lerp(dr,r,.89):dr,r+yawAccel*dt,free);
  c.vz=lerp(recovery?lerp(dr*(-REAR_LEVER),c.vz,.7):dr*(-REAR_LEVER),c.vz+(c.ay-r*v)*dt,free);
  c.v=max(0,v+(c.ax+r*c.vz)*dt);
  if(c.v<.12 && (c.brake>.08||c.throttle<.02)) c.v=0;
  const mid=c.yaw+.5*c.yawRate*dt, f=cos(mid),h=sin(mid);
  c.sdot=(c.v*f-c.vz*h)/max(.41,1-road.k*c.d);
  c.ddot=c.v*h+c.vz*f;
  c.oldS=c.s;
  c.s+=c.sdot*dt;c.d+=c.ddot*dt;
  const to=track.sample(c.s,out);
  c.yaw+=c.yawRate*dt-atan2(road.tx*to.tz-road.tz*to.tx,road.tx*to.tx+road.tz*to.tz);
  if(abs(c.yaw)>Math.PI)c.yaw-=sign(c.yaw)*2*Math.PI;
  return to;
}
