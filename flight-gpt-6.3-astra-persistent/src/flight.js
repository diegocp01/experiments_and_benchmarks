import {
  MASS, WEIGHT, G, RUNWAY, ALTERNATE, GEAR_HEIGHT, STEP, IMPACT, HANDOVER,
  ROLL_INERTIA, PITCH_INERTIA, YAW_INERTIA
} from './flight/constants.js';
import {playTape,tapes} from './flight/tapes.js';
import {airForces} from './flight/air.js';
import {instruments,instrumentStep} from './flight/systems.js';
import {gearForces,makeWheels,aftermath,settle,surface} from './flight/gear.js';

export {RUNWAY, ALTERNATE, STEP, IMPACT, HANDOVER};
const neutral = Object.freeze({pitch:0,bank:0,thrust:0,brake:0});

function initial(){
  const z = 9700;
  const course = -12*Math.PI/180;
  const s = {
    t:0, phase:'intro', failed:false,
    runway:'28R', localizer:false,crossTrack:1800,distance:z,surfaceHeight:RUNWAY.sea,
    x:1800,y:GEAR_HEIGHT+(z+RUNWAY.aim)*RUNWAY.glide,z,
    vx:86.5*Math.sin(course),vy:-4.44,vz:-86.5*Math.cos(course), ax:0,ay:0,az:0,
    pitch:.012,heading:course-.022,bank:0, pitchRate:0,bankRate:0,headingRate:0,
    speed:90.25,ias:87.9,groundSpeed:86.5, gLoad:1,vibration:.015,
    flightPath:0,pathTrim:0,throttle:.028,n1L:.321,n1R:.321,gear:0,gearTarget:0,
    flaps:.35,flapsTarget:.35,spoilers:0,spoilerLatch:false,brakes:0,
    stickX:0,stickY:0,aileron:0,elevator:0,rudder:0,steer:0,
    wind:{x:2.3,y:0,z:3.5},forces:{weight:WEIGHT},mass:MASS,systems:instruments(),
    guide:{bank:0,pitch:0,thrust:0,gear:false,flaps:false,brake:false,captured:false,projectedOffset:0},
    alpha:.084,beta:0,gamma:-.05,stall:0,flare:0,track:0,airHeading:-.025,
    q:4700,density:1.16,glideError:0,targetSpeed:87.8,targetVy:-4.55,targetPitch:.033,targetBank:0,
    contacts:0,wheels:makeWheels(),freeTime:0,
    reason:'',score:0,touchTime:null,endTime:null,impact:null,impactMode:null,collapse:0,
    stats:{runway:'28R',sink:0,speed:0,offset:0,bank:0,heading:0,touchdown:0,landingRoll:0,remaining:RUNWAY.length,bounces:0,peakG:1}
  };
  airForces(s,0,neutral);
  instrumentStep(s,0);
  gearForces(s,0);
  return s;
}

const fixtures = new Map();

export class Flight {
  constructor(scene = 'window'){ this.reset(scene); }

  setTerrain(heightAt) {
    this.heightAt = typeof heightAt==='function' ? heightAt : null;
    this.s.surfaceHeight = surface(this.s.x,this.s.z,this.heightAt);
    return this;
  }

  reset(scene = 'window'){
    if (!this.heightAt && fixtures.has(scene)) return this.s = structuredClone(fixtures.get(scene));
    const s = this.s = initial();
    if (this.heightAt) s.surfaceHeight = surface(s.x,s.z,this.heightAt);
    // Fixtures advance the same equations instead of teleporting to hand-drawn
    // poses. A replay starts with the same wind, attitude and running engines.
    const times={window:0,cabin:7,failure:18.25,transition:22,approach:23};
    if (Object.hasOwn(times,scene)){
      for(let i=0;i<Math.round(times[scene]/STEP);i++) this.step(STEP,neutral);
    } else if (['final','touchdown','rollout','stop','crash'].includes(scene)) {
      const replay=playTape(tapes['28R'],scene==='crash'?['KeyG']:[]);
      for(let i=0;i<230/STEP;i++){
        if(scene==='final' && s.z<1170) break;
        if(scene==='touchdown' && s.z<100 && s.y<5.08) break;
        if(scene==='rollout' && s.phase==='rollout' && s.groundSpeed<8.5) break;
        this.step(STEP,replay(this));
        if(s.phase==='success'||s.phase==='crash') break;
      }
    }
    if (!this.heightAt) fixtures.set(scene,structuredClone(s));
    return s;
  }
  toggleGear(){
    const s=this.s;
    if(s.phase==='flight' && !s.contacts && (s.gearTarget===0 || s.y>9)) s.gearTarget = s.gearTarget===1 ? 0 : 1;
  }
  toggleFlaps(){
    const s=this.s;
    if(s.phase==='flight') s.flapsTarget = s.flapsTarget===1 ? .35 : 1;
  }
  step(dt=STEP,input=neutral){
    if (!(dt>0) || !Number.isFinite(dt)) return this.s;
    if (dt>STEP+1e-9){
      const count=Math.ceil(dt/STEP);
      for(let i=0;i<count;i++) this.step(dt/count,input);
      return this.s;
    }
    const s=this.s;
    s.t += dt;
    if (s.phase==='success'){settle(s,dt);instrumentStep(s,dt);return s}
    if (s.phase==='crash'){aftermath(s,dt,this.heightAt);instrumentStep(s,dt);return s}
    if (!s.failed && s.t>=IMPACT-1e-9) {
      s.failed=true;
      s.t = Math.max(s.t,IMPACT);
      s.phase='incident';
    }
    if(s.phase==='incident' && s.t>=HANDOVER-1e-9){
      s.phase='flight';
      s.t = Math.max(s.t,HANDOVER);
    }
    // Symplectic drift then kick. Sample contact at the final rendered pose
    // so tire compression and wheel smoke anchors match the moving model.
    s.x+=dt*s.vx;
    s.y+=dt*s.vy;
    s.z+=dt*s.vz;
    s.pitch+=dt*s.pitchRate;
    s.bank+=dt*s.bankRate;
    s.heading+=dt*s.headingRate;
    if (Math.abs(s.heading)>Math.PI) s.heading = Math.atan2(Math.sin(s.heading),Math.cos(s.heading));
    s.surfaceHeight = surface(s.x,s.z,this.heightAt);
    airForces(s,dt,input);
    instrumentStep(s,dt);
    gearForces(s,dt,this.heightAt);
    if(s.phase==='crash'||s.phase==='success') return s;
    const f=s.forces;
    s.ax=f.x/MASS;
    s.ay=f.y/MASS;
    s.az=f.z/MASS;
    const ch=Math.cos(s.heading),sh=Math.sin(s.heading),cb=Math.cos(s.bank),sb=Math.sin(s.bank);
    const cp=Math.cos(s.pitch),sp=Math.sin(s.pitch);
    s.gLoad = (s.ax*(ch*sb-sh*sp*cb)+(s.ay+G)*cp*cb+s.az*(sh*sb+ch*sp*cb))/G;
    if(s.touchTime!==null) s.stats.peakG=Math.max(s.stats.peakG,s.gLoad);
    s.vx+=dt*s.ax;
    s.vy+=dt*s.ay;
    s.vz+=dt*s.az;
    s.pitchRate+=dt*f.pitchMoment/PITCH_INERTIA;
    s.bankRate+=dt*f.rollMoment/ROLL_INERTIA;
    s.headingRate+=dt*f.yawMoment/YAW_INERTIA;
    if(s.phase==='flight'&&s.touchTime===null&&(
      s.z< -1250&&s.radioHeight>115&&s.vy> -4 ||
      s.z< -RUNWAY.length&&s.radioHeight>8 ||
      s.t>190&&s.radioHeight>80&&s.vy> -4 ||
      s.t>65&&s.radioHeight>60&&(Math.abs(s.x)>4300||s.z>10100)
    )){
      s.phase='missed';s.reason='Missed approach';s.endTime=s.t;
    }
    return s;
  }
}
