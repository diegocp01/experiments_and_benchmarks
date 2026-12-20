import {
  AREA, SPAN, G, WEIGHT, ENGINE_ARM, GEAR_HEIGHT, DEG,
  ROLL_INERTIA, PITCH_INERTIA, YAW_INERTIA, IMPACT, HANDOVER, ALTERNATE, selectedRunway,
  unit, clamp, damp, mix, smooth, slew
} from './constants.js';

const { sin, cos, hypot, atan2, sqrt, exp, abs, max, min } = Math;
const AIR_DENSITY = 1.225;
const INDUCED = 1 / (Math.PI * (SPAN**2 / AREA) * .79);
const LIFT_SLOPE = 5.78; // per radian, including incidence in CL0
const IDLE = 2800;
const THRUST_RANGE = 108000;
const N1 = thrust => .185 + .815 * sqrt(unit(thrust));

// Continuous gust field. The phase follows both time and the airplane's position,
// so a retry sees the same weather and a different trajectory samples it differently.
function atmosphere(s) {
  const t = s.t, z = s.z, x = s.x;
  const shear = smooth(0,70,s.y - GEAR_HEIGHT);
  const gust = .3 + .7*shear;
  const w = s.wind;
  w.x = 1.45 + 1.1*shear + gust*(.81*sin(t*.31 + z*.009) + .53*sin(x*.021 + t*.19));
  w.z = 2.45 + 1.2*shear + gust*(.67*cos(t*.42 + z*.016) + .32*sin(t*.15));
  w.y = gust*(.29*sin(t*1.2 + z*.004) + .14*sin(t*2.14 + x*.01) + .056*sin(t*6.17) + .024*cos(z*.167));
  s.density = AIR_DENSITY * exp(-max(0,s.y) / 9650);
  const u = s.vx - w.x, v = s.vy - w.y, f = w.z - s.vz;
  const speed = s.speed = max(.1,hypot(u,v,f));
  s.groundSpeed = hypot(s.vx,s.vz);
  s.ias = speed * sqrt(s.density / AIR_DENSITY);
  s.track = atan2(s.vx, -s.vz);
  s.flightPath = atan2(s.vy,s.groundSpeed);
  s.gamma = atan2(v,hypot(u,f));
  s.airHeading = atan2(u,f);
  // Incoming airflow in aircraft coordinates, matching Ry(-heading) Rx(pitch) Rz(-bank).
  const ch = cos(s.heading), sh = sin(s.heading), cp = cos(s.pitch), sp = sin(s.pitch);
  const cb = cos(s.bank), sb = sin(s.bank);
  const r = ch*u - sh*f, h = sh*u + ch*f, up = cp*v - sp*h;
  s.beta = Math.asin(clamp((cb*r - sb*up)/speed,-1,1));
  s.alpha = atan2(-(sb*r + cb*up),cp*h + sp*v);
  s.q = .5 * s.density * speed**2;
  s.stall = smooth(13.4*DEG,17.6*DEG,s.alpha) * smooth(29,46,speed) * (1-s.spoilers);
  s.radioHeight = max(0,s.y - GEAR_HEIGHT - s.surfaceHeight);
  const clearance = max(.1,s.y-.6-s.surfaceHeight);
  s.groundEffect = 1 / (1 + (13 * clearance / SPAN)**2);
}

function surfaces(s,dt,input) {
  const pilot = s.t >= HANDOVER && s.phase!=='missed';
  const roll = pilot ? clamp(input.bank || 0, -1, 1) : 0;
  const pitch = pilot ? clamp(input.pitch || 0, -1, 1) : 0;
  const throttle = pilot ? clamp(input.thrust || 0, -1, 1) : 0;
  const brakes = pilot ? unit(input.brake || 0) : 0;
  s.stickX = damp(s.stickX,roll,6.1,dt);
  s.stickY = damp(s.stickY,pitch,5.3,dt);
  s.brakes = damp(s.brakes,brakes,4,dt);
  s.gear = slew(s.gear,s.gearTarget,dt/6.1);
  s.flaps = slew(s.flaps,s.flapsTarget,dt*.115);
  const mains = Number(s.wheels[0].contact) + Number(s.wheels[1].contact);
  if (mains === 2) s.spoilerLatch = true;
  const spoiler = s.spoilerLatch ? 1 : mains === 1 ? .27 : 0;
  s.spoilers = slew(s.spoilers,spoiler,dt*1.7);

  const ge = s.groundEffect;
  const qArea = max(s.q*AREA,10000);
  const dragZero = .0225 + .032*s.flaps**2 + .020*s.gear + (s.failed ? .011 : 0);
  const clZero = .525 + .406*s.flaps;
  const clCruise = WEIGHT / (qArea * max(.75,cos(s.bank)));
  const cdCruise = dragZero + INDUCED*clCruise**2*(1 - ge*.62);
  const height = max(0,s.y-GEAR_HEIGHT);
  const eventAge = s.t-IMPACT;
  const engineCapacity = THRUST_RANGE * (s.density / AIR_DENSITY)**.7;
  const lever = s.throttle;
  // Before the incident, the crew trims the approach. The upset breaks
  // that mode. Advance the surviving lever once while the crew levels off.
  if(!s.failed){
    const reference=71.7 + 16.1*smooth(470,7450,s.z) + 7*(1-s.flaps)*smooth(4500,800,s.z);
    const desired=(qArea*cdCruise-WEIGHT*selectedRunway(s).glide+clamp((reference-s.ias)*4250,-29000,34000))/2;
    s.throttle=slew(lever,clamp((desired-IDLE)/engineCapacity,0,.86),dt*.31);
  }else if(s.t<HANDOVER){
    s.throttle=slew(lever,.40,dt*.31);
  }else if(pilot){
    // W/S move the actual lever. No speed governor, no automatic retard.
    s.throttle=unit(lever+throttle*dt*.18);
    if(s.touchTime===null)s.pathTrim=clamp(s.pathTrim+pitch*dt*1.5*DEG,-11*DEG,8*DEG);
  }
  s.n1R = damp(s.n1R,N1(s.throttle),.86,dt);
  s.n1L = s.failed ? damp(s.n1L,.071*unit(s.speed/88),2.55,dt) : s.n1R;
  const tR = IDLE + engineCapacity*unit((s.n1R-.185)/.815)**2;
  // The blocked fan adds a brief axial drag pulse. A short loss of
  // port-wing lift is distributed over time rather than kicking the rates.
  const surge = s.failed ? exp(-eventAge*8.5) : 0;
  const lostLift=s.failed?151000*exp(-eventAge/.071):0;
  s.forces.lostLift=lostLift;
  const tL = s.failed ? -surge*167000 : tR;
  s.forces.thrustLeft = tL;
  s.forces.thrustRight = tR;
  s.forces.thrust = tR+tL;

  // At handover the pilot has flight-path trim, not an approach mode.
  // Estimate the incidence for steady lift. Airspeed, power, stall, roll,
  // gusts and ground effect can all move the aircraft off the selected path.
  const assist = s.failed ? smooth(.9,3.95,eventAge) : 1;
  const bankLimit=18*DEG;
  const leverRoll=s.stickX*(.26+.74*s.stickX**2);
  s.targetBank=bankLimit*leverRoll*(1-s.spoilers);
  if(!s.failed){
    const runway=selectedRunway(s);
    const trimAlpha=clamp((clCruise/(1+.071*ge)-clZero)/LIFT_SLOPE,-.035,.208);
    const error=height-runway.glide*max(0,s.z-runway.z+runway.aim);
    const sink=-runway.glide*max(48,-s.vz)-clamp(error*.117,-2.95,3.3);
    s.targetVy=sink;
    s.targetPitch=clamp(trimAlpha+atan2(sink,max(44,-s.vz))+clamp((sink-s.vy)*.0039,-.022,.022),-.209,.29);
  }else{
    const trimAlpha=clamp((WEIGHT/qArea-clZero)/LIFT_SLOPE,-.035,.208);
    const powerPitch=(tR/100000-.47)*.85*DEG;
    const path=s.t<HANDOVER ? -.052*(1-smooth(.48,1.7,eventAge)) : s.pathTrim;
    const transient=clamp(.30*(path-s.flightPath),-1.7*DEG,1.7*DEG);
    s.targetVy=s.groundSpeed*Math.tan(path);
    s.targetPitch=clamp(trimAlpha+path+powerPitch+transient+.84*DEG*s.stickY,-.209,.29)*(1-s.spoilers);
  }
  const dyn = clamp(s.q/3400,.075,1.42);
  const airPitchMoment = (5.65*(s.targetPitch-s.pitch)-4.28*s.pitchRate)*PITCH_INERTIA;
  // The load behind the center of gravity and braking both lower the nose.
  // Feed a fraction of that torque back to the elevator while the nose is clear.
  const noseClear = smooth(.03,.48,s.wheels[2].gap);
  const holdOff = (s.forces.normal || 0)*1.36 + (s.forces.braking || 0)*3.24;
  const settleRate = -clamp(s.pitch*.93,.019,.064);
  const groundPitchMoment = noseClear*(holdOff + (settleRate-s.pitchRate)*PITCH_INERTIA*4.8);
  const pitchMoment = mix(airPitchMoment,groundPitchMoment,smooth(0,.52,s.spoilers));
  const rollMoment = (4.2*(s.targetBank-s.bank)-3.5*s.bankRate)*ROLL_INERTIA;
  const elevatorPower = dyn*1.47e6, aileronPower = dyn*6.8e5;
  s.elevator = damp(s.elevator,clamp(pitchMoment/elevatorPower,-1,1),14,dt);
  s.aileron = damp(s.aileron,clamp(rollMoment/aileronPower,-1,1)*assist,11,dt);
  const f = s.forces;
  const asym = (tL-tR-(s.failed ? .011*qArea : 0))*ENGINE_ARM;
  // Transient drag on the damaged wing acts outboard of the fan.
  const wingYaw=-585000*surge;
  // Wind-vane stability and yaw damping plus limited rudder feedforward.
  const rudderPower = dyn*9.3e5;
  const align = smooth(31,3,height);
  const yawTarget = mix(s.airHeading,s.track,align);
  const yawError = Math.atan2(sin(yawTarget-s.heading),cos(yawTarget-s.heading));
  const yawTrim = -asym + YAW_INERTIA*(.69*yawError - 1.25*s.headingRate + .92*G*sin(s.bank)/max(45,s.speed));
  s.rudder = damp(s.rudder,clamp(yawTrim/rudderPower,-1,1)*smooth(.4,2.3,eventAge),5,dt);
  f.yawMoment = asym + wingYaw + s.rudder*rudderPower + YAW_INERTIA*dyn*(.72*s.beta*(1-align) - .84*s.headingRate);
  const buffet = (.004*sin(2.2*s.t)+.0028*cos(.94*s.t)+.006*sin(.54*s.t))*(1-s.spoilers);
  f.rollMoment = s.aileron*aileronPower - 9.85*lostLift + ROLL_INERTIA*(buffet-.36*s.beta*(1-s.spoilers)-.26*s.bankRate - .36*surge);
  f.pitchMoment = s.elevator*elevatorPower - 3.4*lostLift + PITCH_INERTIA*(.25*buffet-.125*s.stall - .09*surge);

  // CL rolls off progressively above the critical angle. Drag includes the
  // induced component and the separate drag of deployed spoilers and sideslip.
  const attached = clZero + LIFT_SLOPE*clamp(s.alpha,-.275,.26);
  f.cl = attached*(1+.071*ge)*(1-.54*s.stall)*(1-.805*s.spoilers);
  f.cd = dragZero + INDUCED*f.cl**2*(1-ge*.62) + .13*s.spoilers + .4*s.stall + .27*sin(s.beta)**2;
  f.lift = s.q*AREA*f.cl;
  f.drag = s.q*AREA*f.cd;
  f.side = -s.q*AREA*.475*sin(s.beta);

  navigation(s,height,bankLimit,aileronPower,pilot);
}

// All runway geometry after handover is read-only information for the
// instruments, collision detection and score. No flight control reads it.
function navigation(s,height,bankLimit,aileronPower,pilot){
  if (s.phase==='flight'){
    if(s.x < ALTERNATE.x*.5-13)s.runway='28L';
    else if(s.x > ALTERNATE.x*.5+13)s.runway='28R';
  }
  const runway=selectedRunway(s), dx=s.crossTrack=s.x-runway.x, dz=s.distance=s.z-runway.z;
  const toAim=max(0,dz+runway.aim);
  s.glideError=height-runway.glide*toAim;
  s.targetSpeed=71.7+16.1*smooth(470,7450,dz)+7*(1-s.flaps)*smooth(4500,800,dz);
  s.flare=smooth(18,4,height)*smooth(-3*DEG,-.85*DEG,s.pathTrim)*(1-s.spoilers);
  // Integrate the damped roll response after the stick is released. This
  // provides a track estimate without feeding it back into the controls.
  const carry=s.bankRate+3.76*s.bank+s.aileron*aileronPower/(11*ROLL_INERTIA);
  const release=bankLimit*(.26*s.stickX+.74*s.stickX**3/3)/6.1;
  const track=s.track+G*(carry/4.2+release)/max(42,s.groundSpeed);
  const guide=s.guide;
  guide.releaseTrack=track;
  const projection=guide.projectedOffset=dx+toAim*Math.tan(clamp(track,-1.48,1.48));
  const near=abs(dx)<runway.width*.5&&abs(projection)<runway.width*.5&&abs(track)<3*DEG;
  guide.captured=s.localizer=pilot&&near;
  guide.bank=!pilot||height<3||abs(projection)<18?0:-Math.sign(projection);
  guide.pitch=!pilot||height<3?0:s.stall>.1||s.glideError>24?-1:s.glideError< -24?1:0;
  const speedError=s.targetSpeed-s.ias;
  guide.thrust=!pilot||height<10||abs(speedError)<6.5?0:Math.sign(speedError);
  guide.gear=pilot&&s.gearTarget===0&&dz<6300;
  guide.flaps=pilot&&s.flapsTarget<1&&dz<4950;
  guide.flare=s.phase==='flight'&&dz<340&&height<15&&height>1&&s.vy< -1.5;
  guide.brake=s.touchTime!==null;
}

export function airForces(s,dt,input) {
  atmosphere(s);
  surfaces(s,dt,input);
  const f = s.forces;
  const c = cos(s.airHeading), h = sin(s.airHeading);
  const cg = cos(s.gamma), sg = sin(s.gamma), cb = cos(s.bank), sb = sin(s.bank);
  // Wind axes are orthogonal: drag opposite airspeed, banked lift perpendicular
  // to it, and lateral force on the remaining axis. Thrust follows body attitude.
  const upward = cb*f.lift - sb*f.side;
  const side = sb*f.lift + cb*f.side;
  const along = -cg*f.drag - sg*upward;
  f.x = along*h + c*side + f.thrust*sin(s.heading)*cos(s.pitch);
  f.y = cg*upward - sg*f.drag + f.thrust*sin(s.pitch) - WEIGHT - f.lostLift;
  f.z = -along*c + h*side - f.thrust*cos(s.heading)*cos(s.pitch);
  f.normal = f.braking = f.friction = 0;
  const age = s.t-IMPACT;
  s.vibration = unit(.011 + abs(s.wind.y)*.035 + s.stall*.52 +
    (s.failed ? .037*unit(s.speed/83) + 1.44*exp(-age*1.94) : 0));
}
