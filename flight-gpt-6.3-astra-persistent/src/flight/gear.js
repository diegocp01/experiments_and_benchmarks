import {ditch,waterStep} from './water.js';
export {waterTravel} from './water.js';
import {
  GEAR_HEIGHT, MAIN_Z, NOSE_Z, HALF_TRACK, DEG, RUNWAY, ALTERNATE, G, ROLL_INERTIA, PITCH_INERTIA, YAW_INERTIA, MASS, WEIGHT, selectedRunway, clamp, unit, smooth, damp
} from './constants.js';

const { sin,cos,min,max,abs,hypot,sqrt } = Math;
const struts = [
  {x:-HALF_TRACK, z:MAIN_Z, radius:.58, stroke:.48, k:1.14e6, c:160000, hinge:-.89},
  {x: HALF_TRACK, z:MAIN_Z, radius:.58, stroke:.48, k:1.14e6, c:160000, hinge:-.89},
  {x: 0, z:NOSE_Z, radius:.39, stroke:.42, k:.47e6, c:68000, hinge:-1.59}
];

// Collision probes are at model low points, not at the CG. This lets a main
// strut take the load before the far tire or nose touches the pavement.
const probes = [
  [0,-1.945,0,'Belly landing'], [0,-1.88,-9.6,'Nose strike'],
  [0,-1.12,-14,'Nose strike'], [0,-1.92,8,'Tail strike'],
  [0,-1.45,11.2,'Tail strike'], [0,-.52,15,'Tail strike'], [0,.39,19,'Tail strike'],
  [-5.9,-2.67,-4.16,'Left engine strike'], [5.9,-2.67,-4.16,'Right engine strike'],
  [-17,.75,5.5,'Left wing strike'], [17,.75,5.5,'Right wing strike'],
  [-6.3,1.15,20,'Tail strike'], [6.3,1.15,20,'Tail strike']
];

export function makeWheels(){
  return struts.map(w => ({
    radius:w.radius, collapse:0, broken:false, contact:false, spin:0, compression:0, load:0,
    x:0,y:0,z:0, sink:0, gap:0, surfaceHeight:0,touchTime:null,touchPose:null,lastTouchPose:null,touchLog:[],slip:0,angle:0
  }));
}

export function surface(x,z,heightAt) {
  if (z<=0 && ((abs(x)<30.5 && z>=-RUNWAY.length) ||
      (abs(x-ALTERNATE.x)<30.5 && z>=-ALTERNATE.length))) return 0;
  if (heightAt) {
    const elevation = heightAt(x,z);
    if (Number.isFinite(elevation)) return elevation;
  }
  return z>76 ? RUNWAY.sea : 0;
}

function poseWheel(s,i,ch,sh,cp,sp,cb,sb,heightAt){
  const w = s.wheels[i],strut=struts[i];
  // Same hinge and retraction arc as the visible landing gear. Each axle
  // represents the combined footprint of two side-by-side tires.
  const deployed = s.gear*(1-w.collapse);
  const extension = (1-deployed)*Math.PI*(i===2 ? .49 : .5);
  const length = GEAR_HEIGHT - strut.radius + strut.hinge;
  const x = strut.x + (i===2 ? 0 : (i===0 ? 1 : -1)*length*sin(extension));
  const z = strut.z - (i===2 ? length*sin(extension) : 0);
  const y = strut.hinge - length*cos(extension);
  const a = cb*x+sb*y, b = cb*y-sb*x, d = sp*b+cp*z;
  const v = cp*b-sp*z;
  w.x = s.x + ch*a-sh*d;
  w.z = s.z + sh*a+ch*d;
  w.surfaceHeight = s.radioHeight<35 ? surface(w.x,w.z,heightAt) : s.surfaceHeight;
  w.gap = s.y+v-strut.radius-w.surfaceHeight;
  w.sink = -s.vy + d*s.pitchRate + cp*a*s.bankRate;
  const compressed = -w.gap/max(.67,cp*cb);
  w.compression = clamp(compressed,0,strut.stroke);
  w.contact = compressed>0 && deployed>.4;
  w.y = s.y+v-strut.radius+w.compression*cp*cb;
  w.x += (ch*sb-sh*sp*cb)*w.compression;
  w.z += (sh*sb+ch*sp*cb)*w.compression;
  w.a=a;
  w.d=d;
  w.compressed=compressed;
}

// Compute the resting pitch from the support polygon and the spring curves.
// Under braking the nose carries additional load which relaxes after stopping.
const frontLoad = WEIGHT*MAIN_Z/(MAIN_Z-NOSE_Z);
function strokeAtRest(strut,load) {
  let x=.2;
  for(let i=0;i<12;i++) x=load/(strut.k*(1+3.4*x*x));
  return x;
}
const frontStroke = strokeAtRest(struts[2],frontLoad);
const rearStroke = strokeAtRest(struts[0],(WEIGHT-frontLoad)/2);
const restPitch = Math.atan((rearStroke-frontStroke)/(MAIN_Z-NOSE_Z));
const restHeight = (GEAR_HEIGHT-.58-rearStroke)*cos(restPitch)+MAIN_Z*sin(restPitch)+.58;

export function settle(s,dt) {
  s.n1L=damp(s.n1L,0,2.55,dt);
  s.brakes=1;
  s.vibration=damp(s.vibration,.001,3,dt);
  s.steer=damp(s.steer,0,6,dt);
  s.aileron=damp(s.aileron,0,5,dt);
  s.elevator=damp(s.elevator,0,5,dt);
  s.rudder=damp(s.rudder,0,5,dt);
  s.bank=damp(s.bank,0,6,dt);
  s.pitch=damp(s.pitch,restPitch,5.25,dt);
  s.y=damp(s.y,restHeight,5.25,dt);
  s.gLoad=1;
  s.ax=s.ay=s.az=0;
  const f=s.forces;
  f.lift=f.drag=f.side=f.x=f.y=f.z=f.rollMoment=f.pitchMoment=f.yawMoment=0;
  f.normal=WEIGHT;
  f.friction=f.braking=f.thrust;
  for(let i=0;i<3;i++){
    poseWheel(s,i,cos(s.heading),sin(s.heading),cos(s.pitch),sin(s.pitch),cos(s.bank),sin(s.bank));
    const w=s.wheels[i];
    w.load=damp(w.load,i===2 ? frontLoad : (WEIGHT-frontLoad)*.5,5.25,dt);
    w.slip=0;
  }
}

// The visible land surface can dip below the airfield datum along the
// seawall. Only the actual water plane is wet. A wing or tire may reach
// that boundary several metres before the center of gravity does.
const onWater = height => height <= RUNWAY.sea+.01;

function fail(s,reason,point){
  if (s.phase==='crash') return;
  s.reason = reason;
  s.phase = 'crash';
  s.endTime = s.t;
  s.crashFloor = point?.surfaceHeight ?? point?.y ?? s.surfaceHeight;
  s.impactSpeed = s.groundSpeed;
  s.damage={leftEngine:0,rightEngine:0,belly:0,leftWing:0,rightWing:0,tail:0,nose:0};
  s.scrapes=[];s.scrapePower=0;s.surfaceWork=0;
  s.impact={lift:s.forces.lift,t:s.t,x:s.x,y:s.y,z:s.z,vx:s.vx,vy:s.vy,vz:s.vz,
    heading:s.heading,bank:s.bank,pitch:s.pitch,gear:s.gear,speed:s.groundSpeed,
    point:point?{x:point.x,y:s.crashFloor,z:point.z}:null};
  s.impactMode = onWater(s.crashFloor) ? 'water' :
    s.gear>=.999 && !/overload|Hard|strike|Tire|sideways/.test(reason) ? 'runoff' : 'collapse';
}

function recordTouch(s,w) {
  const runway = selectedRunway(s);
  // Differentiate the uncompressed strut pose at impact. Contact smoke can
  // then stay in world space and start from the correct axle during replay.
  const ch=cos(s.heading),sh=sin(s.heading),sp=sin(s.pitch),cp=cos(s.pitch);
  const v=w.y-s.y+w.radius-w.compression*cp*cos(s.bank);
  const da=(sp*w.d+cp*v)*s.bankRate;
  const dd=v*s.pitchRate-sp*w.a*s.bankRate;
  w.lastTouchPose={
    t:s.t,x:w.x,y:w.y,z:w.z,heading:s.heading,bank:s.bank,pitch:s.pitch,
    vx:s.vx+ch*da-sh*dd-s.headingRate*(sh*w.a+ch*w.d),
    vy:-w.sink,
    vz:s.vz+sh*da+ch*dd+s.headingRate*(ch*w.a-sh*w.d)
  };
  w.lastTouchPose.slipSpeed=hypot(w.lastTouchPose.vx,w.lastTouchPose.vz)-w.spin*w.radius;
  w.lastTouchPose.trace=[];
  w.touchLog.push(w.lastTouchPose);
  if(!w.touchPose)w.touchPose=w.lastTouchPose;
  if (s.touchTime === null) {
    s.touchTime = s.t;
    s.stats.runway = runway.id;
    s.stats.sink = max(0,w.sink);
    s.stats.speed = s.ias;
    s.stats.offset = s.crossTrack;
    s.stats.heading = s.heading;
    s.stats.bank = s.bank;
    s.stats.touchdown = -s.distance;
    s.phase = 'rollout';
  } else if (s.freeTime > .18) {
    s.stats.bounces++;
    s.stats.sink = max(s.stats.sink,w.sink);
  }
  s.freeTime = 0;
  // The geometry and reaction force decide if this was a viable landing.
  // A single wheel, a gentle bounce or a slightly offset tire isn't a crash.
  if (onWater(w.surfaceHeight)) fail(s,'Touched down in the bay',w);
  else if (w.z>runway.z+5) fail(s,'Landed short of the runway',w);
  else if (w.z < runway.z-runway.length) fail(s,'Runway overrun',w);
  else if (abs(w.x-runway.x)>runway.width*.5 + 2 && abs(s.crossTrack)>runway.width*.5) {
    // A later wheel crossing the edge after a valid first contact is an
    // excursion. Wheels touching on the same tick still count as one arrival.
    fail(s,s.touchTime<s.t ? 'Runway excursion' : 'Missed the runway',w);
  }
  else if (s.gear<.999) fail(s,'Landing gear not locked',w);
  else if (w.sink>5.8) fail(s,'Hard landing',w);
  else if (abs(s.heading) > 17*DEG || abs(s.vx)>13) fail(s,'Landed sideways',w);
  else if (s.ias > 108) fail(s,'Tire failure at high speed',w);
}

function grade(s){
  const a = s.stats;
  const sink = max(0,a.sink-.65);
  const alignment = abs(a.offset)*.92 + abs(a.heading)/DEG*1.2;
  const speed = max(0,abs(a.speed-71.7)-1.25)*1.18;
  const handling = abs(a.bank)/DEG*1.5 + 7.4*sink + 2.7*max(0,a.sink-2)**2 + a.bounces*6;
  const distance = max(0,abs(a.touchdown-355)-145)*.023 + max(0,1250-a.remaining)*.011;
  return Math.round(clamp(100-speed-alignment-handling-distance,1,100));
}

export function gearForces(s,dt,heightAt){
  const f = s.forces;
  const runway = selectedRunway(s);
  const ch = cos(s.heading), sh = sin(s.heading), cp = cos(s.pitch), sp = sin(s.pitch);
  const cb = cos(s.bank), sb = sin(s.bank);
  const longSpeed = s.vx*sh - s.vz*ch;
  const lateral = s.vx*ch + s.vz*sh;
  const steer = s.steer = damp(s.steer,clamp(
    s.stickX*.112 - .24*s.headingRate,-.14,.14
  )*smooth(0,4,s.groundSpeed)*smooth(8,1,s.radioHeight),3.9,dt);
  // Keep the pre-contact horizontal force for the static-friction solve.
  const airX=f.x,airZ=f.z;
  let count=0,stopCapacity=0;
  for(let i=0;i<3;i++){
    const w = s.wheels[i], strut = struts[i];
    const wasTouching = w.contact;
    poseWheel(s,i,ch,sh,cp,sp,cb,sb,heightAt);
    const {a,d,compressed}=w;
    if (!w.contact){
      w.load = 0;
      w.slip = 0;
      w.spin = max(0,w.spin - dt*(s.brakes*167+1.85));
      w.angle += w.spin*dt;
      continue;
    }
    if (!wasTouching){
      w.touchTime = s.t;
      recordTouch(s,w);
    }
    count++;
    if(compressed > strut.stroke+.025) fail(s,'Gear overload',w);
    // Progressive oleo springs with asymmetric damping, no tensile ground force.
    const bumpStop = smooth(.7,1,w.compression/strut.stroke);
    const spring = strut.k*w.compression*(1+3.4*w.compression**2+1.6*bumpStop);
    const damper = strut.c*w.sink*(w.sink<0 ? .61 : .28+.72*smooth(0,.067,w.compression));
    const load = w.load = max(0,spring+damper);
    const uf = longSpeed + a*s.headingRate;
    const vr = lateral-d*s.headingRate - (i===2 ? steer*uf : 0);
    const slipAngle = vr/max(8,abs(uf));
    const tireSpeed = w.spin*strut.radius;
    const spinDrag = clamp((uf - tireSpeed)/max(abs(uf),4),0,1);
    w.slip = uf - tireSpeed;
    // Capture short-lived sliding contact before spin-up. The renderer can
    // reproduce tire deposits and smoke at any frame rate, even on a bounce.
    const event=w.lastTouchPose;
    if(event && s.t-event.t<.52 && (!event.trace.length || s.t-event.trace.at(-1).t>.024)){
      const heat=unit(abs(w.slip)*unit(load/(i===2?41000:149000))/63);
      event.trace.push({t:s.t,x:w.x,z:w.z,y:w.y,heading:s.heading,load,slip:w.slip,heat});
    }
    const rolling = .013;
    const wetShoulder = abs(w.x-runway.x) > runway.width*.5;
    const mu = wetShoulder ? .39 : .68;
    const pressure = .18+.82*smooth(.85,0,s.wheels[2].gap);
    const brake = i === 2 ? 0 : s.brakes*(wetShoulder ? .23 : .397)*pressure;
    stopCapacity+=load*min(mu,rolling+brake);
    const traction = clamp((rolling+brake)*clamp(uf/.9,-1,1)+spinDrag*.132,-mu,mu);
    const sideLimit = sqrt(max(0,mu*mu-traction*traction));
    const side = -load*clamp(slipAngle*5.85,-sideLimit,sideLimit);
    const forward = -load*traction;
    // Unloaded wheels take longer to reach road speed. Anti-skid maintains a
    // small slip ratio while the player holds the brakes.
    const target = max(0,uf/strut.radius*(1-brake*.19));
    w.spin = damp(w.spin,target,3+18*unit(load/(i===2 ? 64000 : 190000)),dt);
    w.angle += w.spin*dt;
    f.normal += load;
    f.braking += brake*load;
    f.friction -= forward;
    f.y += load;
    f.x += ch*side + sh*forward;
    f.z += sh*side - ch*forward;
    const arm = GEAR_HEIGHT-w.compression;
    f.rollMoment -= a*load + arm*side;
    f.pitchMoment += arm*forward - d*load;
    f.yawMoment -= d*side + a*forward;
    s.vibration = unit(s.vibration + .06*unit(load/200000)*unit(s.groundSpeed/50));
  }
  s.contacts = count;
  s.freeTime = count===0 ? s.freeTime+dt : 0;

  if (s.radioHeight < 25) {
    for(const [x,y,z,reason] of probes) {
      const a=cb*x+sb*y, b=cb*y-sb*x, d=sp*b+cp*z;
      const wx=s.x+ch*a-sh*d,wz=s.z+sh*a+ch*d;
      const floor=surface(wx,wz,heightAt);
      if(s.y + cp*b-sp*z < floor) {
        fail(s,onWater(floor) ? 'Touched down in the bay' : s.gear < .99 ? 'Gear-up landing' : reason,
          {x:wx,y:floor,z:wz});
        break;
      }
    }
  }
  if (s.phase==='rollout') {
    // Near rest a slip ratio is ill-defined. Give the rolling contacts a
    // bounded impulse against drift and residual engine thrust. The force
    // integrator must actually reach rest before a stop can be recorded.
    let holding=false;
    if(count===3&&s.groundSpeed<.65&&s.brakes>.1&&dt>0){
      const neededX=-s.vx*MASS/dt-airX, neededZ=-s.vz*MASS/dt-airZ;
      const required=hypot(neededX,neededZ);
      const scale=required>stopCapacity?stopCapacity/required:1;
      f.x=airX+scale*neededX;
      f.z=airZ+scale*neededZ;
      f.friction=scale*required;
      holding=scale===1&&s.groundSpeed<1e-8;
    }
    s.stats.landingRoll = max(0,-s.distance - s.stats.touchdown);
    s.stats.remaining = max(0,runway.length+s.distance);
    if (-s.distance > runway.length) fail(s,'Runway overrun');
    else if (abs(s.crossTrack)>runway.width*.5+1) fail(s,'Runway excursion');
    else if (holding) {
      s.phase = 'success';
      s.endTime = s.t;
      s.score = grade(s);
      s.vx = s.vz = s.vy = s.groundSpeed = 0;
      s.bankRate = s.pitchRate = s.headingRate = 0;
      for (const w of s.wheels) w.spin = 0;
    }
  }
  if(s.impactMode==='water')ditch(s,heightAt);
}

// Preserve momentum after the scoring decision. At each substep each
// remaining leg and each low point can independently carry and shed load.
const parts=['belly','nose','nose','tail','tail','tail','tail','leftEngine','rightEngine','leftWing','rightWing','tail','tail'];
function slide(s,dt,heightAt){
  const p=s.impact,time=s.t-p.t,runoff=s.impactMode==='runoff';
  const ch=cos(s.heading),sh=sin(s.heading),cp=cos(s.pitch),sp=sin(s.pitch);
  const cb=cos(s.bank),sb=sin(s.bank),runway=selectedRunway(s);
  const v=s.groundSpeed,forward=s.vx*sh-s.vz*ch,lateral=s.vx*ch+s.vz*sh;
  const lift=clamp(p.lift,0,WEIGHT)*Math.exp(-time*(runoff?1.65:2.25))*unit(v/max(1,p.speed))**2;
  const drag=.6125*122.6*(runoff?.18:.16)*v*v;
  let fx=0,fz=0,up=0,yaw=0,roll=0,pitch=0,deepest=0;
  let abrasion=0;
  s.scrapes.length=0;
  function support(a,d,h,load,mu,isTire,ground){
    const u=forward+a*s.headingRate,l=lateral-d*s.headingRate;
    const k=hypot(u,l),tangent=max(.7,k);
    const friction=-load*mu;
    const longitudinal=friction*u/tangent;
    const side=isTire?-load*clamp(l*3.6/max(4,abs(u)),-.43,.43):friction*l/tangent;
    up+=load;
    fx+=ch*side+sh*longitudinal;
    fz+=sh*side-ch*longitudinal;
    roll+=h*side-a*load;
    pitch-=h*longitudinal+d*load;
    yaw+=a*longitudinal-d*side;
    if(!isTire && load>1500){
      abrasion+=mu*load*k;
      const x=s.x+ch*a-sh*d,z=s.z+sh*a+ch*d;
      const paved=z<=runway.z&&z>=-runway.length&&abs(x-runway.x)<=runway.width*.5;
      s.scrapes.push({x,y:ground,z,load,paved});
    }
  }
  for(const [i,w] of s.wheels.entries()){
    const leg=struts[i];
    if(w.broken)w.collapse=unit(w.collapse+dt*(1.75+min(3,w.breakSpeed*.22)));
    poseWheel(s,i,ch,sh,cp,sp,cb,sb,heightAt);
    w.load=0;
    if(!w.contact||w.collapse>.6)continue;
    const rough=abs(w.x-runway.x)>runway.width/2||w.z < -runway.length||w.z>0;
    const bump=rough?.019*sin(w.z*1.47+w.x*1.83)*unit(v/14):0;
    const x=clamp(w.compression+bump,0,leg.stroke);
    if(!w.broken && (s.gear<.999||w.compressed>leg.stroke+.023||
       w.sink>5.8||abs(lateral-w.d*s.headingRate)>13)){
      w.broken=true;w.breakSpeed=abs(w.sink);
      s.impactMode='collapse';
    }
    const stiffness=leg.k*x*(1+3.4*x*x+1.6*smooth(.7,1,x/leg.stroke));
    w.load=max(0,stiffness+leg.c*w.sink*(w.sink<0?.58:1))*(w.broken?.22*(1-w.collapse):1);
    const mu=rough?.14+.074*unit(v/37):.013;
    support(w.a,w.d,-GEAR_HEIGHT+x,w.load,mu+(i===2?0:s.brakes*(rough?.12:.38)),true,w.surfaceHeight);
  }
  s.collapse=max(...s.wheels.map(w=>w.collapse));
  for(let j=0;j<probes.length;j++){
    const [x,y,z]=probes[j],part=parts[j],engine=j===7||j===8;
    const crush=engine?.46*s.damage[part]:0;
    const a=cb*x+sb*(y+crush),b=cb*(y+crush)-sb*x,d=sp*b+cp*z,h=cp*b-sp*z;
    const wx=s.x+ch*a-sh*d,wz=s.z+sh*a+ch*d;
    const ground=surface(wx,wz,heightAt);
    const depth=ground-s.y-h;
    if(depth<=0)continue;
    const sink=-s.vy+d*s.pitchRate+cp*a*s.bankRate;
    const effective=1/(1/MASS+a*a/ROLL_INERTIA+d*d/PITCH_INERTIA);
    const k=engine?11e6:17e6;
    const load=max(0,k*depth+1.64*sqrt(effective*k)*sink);
    const slideSpeed=hypot(forward+a*s.headingRate,lateral-d*s.headingRate);
    // Permanent crushing from overload, plus gradual wear from sliding work.
    const hard=unit((load-2.7e5)/1.5e6);
    s.damage[part]=unit(s.damage[part]+dt*(hard*5.2+.46*unit(load/240000)*unit(slideSpeed/52)));
    deepest=max(deepest,depth);
    support(a,d,h,min(13e6,load),abs(wx-runway.x)>runway.width/2?.44:engine?.31:.39,false,ground);
  }
  // Cap the combined tangential impulse at rest to keep static contacts
  // from alternating direction with a large normal reaction.
  const scale=min(1,MASS*v/max(.001,dt*(hypot(fx,fz)+drag)));
  s.ax=(fx-drag*s.vx/max(.001,v))*scale/MASS;
  s.az=(fz-drag*s.vz/max(.001,v))*scale/MASS;
  s.ay=(up+lift-WEIGHT)/MASS;
  s.forces.normal=up;s.forces.friction=hypot(fx,fz);
  s.forces.drag=drag;s.forces.lift=lift;
  s.forces.rollMoment=roll;s.forces.pitchMoment=pitch;s.forces.yawMoment=yaw;
  s.scrapePower=abrasion;s.surfaceWork+=dt*abrasion;
  s.gLoad=1+s.ay/G;
  s.stats.peakG=max(s.stats.peakG,s.gLoad);
  s.vx+=dt*s.ax;s.vz+=dt*s.az;s.vy+=dt*s.ay;
  s.bankRate=(s.bankRate+dt*roll/ROLL_INERTIA)*Math.exp(-dt*1.65);
  s.pitchRate=(s.pitchRate+dt*pitch/PITCH_INERTIA)*Math.exp(-dt*1.6);
  s.headingRate=(s.headingRate+dt*yaw/YAW_INERTIA)*Math.exp(-dt*(.26+2.8*smooth(7,0,v)));
  s.x+=dt*s.vx;s.z+=dt*s.vz;s.y+=dt*s.vy;
  if(deepest>.095){s.y+=deepest-.095;s.vy=max(s.vy,-2.4)}
  s.heading+=dt*s.headingRate;s.bank+=dt*s.bankRate;s.pitch+=dt*s.pitchRate;
  s.groundSpeed=hypot(s.vx,s.vz);
  if(s.groundSpeed<.035 && up>WEIGHT*.55)s.vx=s.vz=s.groundSpeed=0;
}

export function aftermath(s,dt,heightAt){
  const age=s.t-s.endTime,wet=s.impactMode==='water';
  if(wet)waterStep(s,dt);
  else slide(s,dt,heightAt);
  s.surfaceHeight=surface(s.x,s.z,heightAt);
  s.speed=s.ias=s.groundSpeed;
  s.radioHeight=max(0,s.y-GEAR_HEIGHT-s.surfaceHeight);
  s.n1R=damp(s.n1R,0,.5,dt);
  s.n1L=damp(s.n1L,0,.88,dt);
  s.throttle=0;
  s.vibration=unit(Math.exp(-age*1.57)*.77+abs(s.ay)*.023+.18*unit(s.groundSpeed/60));
  s.forces.x=MASS*s.ax;s.forces.y=MASS*s.ay;s.forces.z=MASS*s.az;
  s.contacts=0;
  for(let i=0;i<3;i++){
    const w=s.wheels[i];
    poseWheel(s,i,cos(s.heading),sin(s.heading),cos(s.pitch),sin(s.pitch),cos(s.bank),sin(s.bank),heightAt);
    if(wet){w.compression=0;w.load=0;w.contact=false}
    if(w.contact)s.contacts++;
    w.spin=damp(w.spin,w.contact&&!w.broken?s.groundSpeed/w.radius:0,wet?1.6:10,dt);
    w.angle+=w.spin*dt;
  }
}
