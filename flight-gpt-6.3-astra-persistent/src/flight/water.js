// A reduced-order ditching model. Semi-implicit rigid-body heave, pitch
// and roll with distributed displacement, water entry and form drag. The
// spray and approach lights replay the very same integrated contact states.
import {G, MASS, STEP, RUNWAY, WEIGHT, ROLL_INERTIA, PITCH_INERTIA, clamp, unit, smooth} from './constants.js';

const rho=1021;
const {sin,cos,sqrt,max,min,abs,hypot}=Math;
// x, lowest y, z, displaced m³/m, entry area, Cd A, immersion for full area
const hull=[
  [0,-1.12,-14,4,2.8,.23,1.7],[0,-1.88,-9.6,13,6,.32,2],
  [0,-1.94,-5,14,7,.13,2],[0,-1.945,0,15,8,.13,2],
  [0,-1.94,4,13,7,.13,2],[0,-1.92,8,12,6,.14,2],
  [0,-1.45,11.2,9,4,.13,1.8],[0,-.52,15,5,3,.12,1.5]
];
for(const side of [-1,1]){
  hull.push([side*5.9,-2.67,-4.16,2.7,3.7,1.56,1.56],
    [side*9,-.24,1.7,2.7,5,.32,.75],[side*17,.75,5.5,.48,2,.16,.36]);
}
const legs=[[-3.8,-3.65,1.6,.4,.82,.53,1],[3.8,-3.65,1.6,.4,.82,.53,1],[0,-3.65,-11.2,.18,.35,.29,.72]];

export function ditch(s,heightAt){
  const p=s.impact, probes=s.gear>.45?hull.concat(legs):hull;
  const ux=p.vx/max(p.speed,.001),uz=p.vz/max(p.speed,.001);
  const ch=cos(p.heading),sh=sin(p.heading);
  let speed=p.speed,y=p.y,vy=p.vy,bank=p.bank,pitch=p.pitch;
  let rollRate=s.bankRate,pitchRate=s.pitchRate,distance=0;
  const track=p.track=[],sea=RUNWAY.sea;
  const left=5.9*ch,right=5.9*sh;
  let checked=-1;
  const hits=(x,z)=>heightAt(x,z)>sea+.34;
  const energy=unit((-p.vy-2.5)/12+abs(p.bank)*.81+max(0,-p.pitch)*1.4);
  p.entryEnergy=.5*MASS*(p.vy**2+speed**2);
  p.severity=energy;
  p.duration=0;
  for(let i=0;i<=120*12;i++){
    const t=i*STEP;
    const x=p.x+distance*ux,z=p.z+distance*uz;
    if(heightAt && speed>0 && distance-checked>=.42){
      checked=distance;
      // Nose, pods and leading fuselage are tested against the real bank.
      if(hits(x+15.45*sh,z-15.45*ch)||hits(x+5.2*sh+left,z-5.2*ch+right)||hits(x+5.2*sh-left,z-5.2*ch-right)){
        p.shoreTime=t;p.shoreSpeed=speed;
        pitchRate-=min(.55,speed*.008);
        speed=0;
      }
    }
    if(speed>2.5)p.duration=t;
    if(speed<.06)speed=0;
    track.push({distance,speed,y,vy,bank,pitch,pitchRate,bankRate:rollRate});
    const sp=sin(pitch),cp=cos(pitch),cb=cos(bank),sb=sin(bank);
    const q=.5*rho*speed*speed;
    let up=-WEIGHT+min(.94*WEIGHT,max(0,p.lift))*Math.exp(-t*2.7)*(speed/max(.5,p.speed))**2;
    let drag=0,roll=0,moment=0;
    for(const [bx,by,bz,volume,area,section,draught] of probes){
      const a=cb*bx+sb*by,b=cb*by-sb*bx,d=sp*b+cp*bz,h=cp*b-sp*bz;
      const depth=sea-y-h;
      if(depth<=0)continue;
      const sink=-vy+d*pitchRate+cp*a*rollRate;
      const wet=smooth(0,.32,depth);
      // The hull first planes and then settles to its displacement. Faster
      // water entry increases the slamming load quadratically. A deep entry
      // progressively floods the lower volume and immerses more frontal area.
      const float=rho*G*volume*min(2.6,depth)*(.96-.36*energy*smooth(.1,8,t));
      const slam=wet*area*rho*(.58*max(0,sink)**2+2.9*sink);
      const planing=q*area*wet*(.009+.038*max(0,sp))*Math.exp(-depth*.92);
      const lift=max(-float*.28,float+slam+planing);
      const force=q*section*min(1,depth/draught)**1.24;
      up+=lift;drag+=force;
      roll-=a*lift;
      moment+=max(-2.35,h)*force-d*lift;
    }
    if(drag>1000 && p.sprayTime==null)p.sprayTime=t;
    speed=max(0,speed-STEP*(drag/MASS+speed*(.12+.56*smooth(15,1,speed))));
    distance+=STEP*speed;
    // Flooding and added mass dissipate the exit impulse. A fully wet
    // tail or nose also entrains a large rotational mass of water.
    const entrained=smooth(2.7,.1,y-sea);
    vy+=STEP*clamp(up/MASS,-G*1.25,G*32);
    if(vy>0)vy*=Math.exp(-STEP*(2+entrained*4.6));
    y+=STEP*vy;
    const wetness=max(smooth(3.3,.67,y-sea),unit(drag/400000),unit(up/WEIGHT));
    pitchRate=(pitchRate+STEP*moment/(PITCH_INERTIA*(1+wetness*.86)))*Math.exp(-STEP*(.36+wetness*4.32));
    rollRate=(rollRate+STEP*roll/ROLL_INERTIA)*Math.exp(-STEP*(.26+wetness*3.3));
    pitch+=STEP*clamp(pitchRate,-1.5,1.5);
    bank+=STEP*clamp(rollRate,-1.7,1.7);
  }
  p.duration=min(p.duration,p.shoreTime??Infinity,6.5);
}

export function waterTravel(p,t){
  const ticks=clamp(t/STEP,0,p.track.length-1),i=Math.floor(ticks),q=ticks-i;
  const a=p.track[i],b=p.track[min(p.track.length-1,i+1)];
  const m={duration:p.duration};
  for(const key of ['distance','speed','y','vy','bank','pitch','pitchRate','bankRate'])m[key]=a[key]+q*(b[key]-a[key]);
  return m;
}

export function waterStep(s,dt){
  const p=s.impact,t=s.t-p.t,w=waterTravel(p,t);
  const k=w.distance/max(.001,p.speed),v=w.speed/max(.001,p.speed);
  s.ax=(p.vx*v-s.vx)/dt;s.ay=(w.vy-s.vy)/dt;s.az=(p.vz*v-s.vz)/dt;
  s.x=p.x+k*p.vx;s.z=p.z+k*p.vz;
  s.vx=p.vx*v;s.vz=p.vz*v;
  s.y=w.y;s.vy=w.vy;s.pitch=w.pitch;s.bank=w.bank;
  s.pitchRate=w.pitchRate;s.bankRate=w.bankRate;s.headingRate=0;
  s.groundSpeed=w.speed;
  s.gLoad=1+s.ay/G;
  s.forces.normal=max(0,MASS*(s.ay+G));
  s.forces.drag=MASS*hypot(s.ax,s.az);
  s.damage.belly=unit(p.severity*smooth(.01,.32,t));
  const bite=unit((p.speed/85)**2+p.severity*.3);
  s.damage.leftEngine=bite*smooth(.01,.41,t);
  s.damage.rightEngine=bite*smooth(.01,.41,t);
}
