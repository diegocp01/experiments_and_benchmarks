// Rigid-car frame. Positive x points right, z points toward the rear seats.
// The phone, the paper cup and the liquid each retain their own state.
// The complete state is plain data so a replay restores individual spills.
import {deposit} from './deposition.js';
const clamp=(x,a,b)=>Math.min(b,Math.max(a,x));
const g=9.81,lip=.153,top=.0457,heel=.031,taper=(top-heel)/.155;
export const burstLimit=48;
const volume=y=>Math.PI*y*(heel*heel+heel*taper*y+taper*taper*y*y/3);
const nodes=[.1834346425,.5255324099,.7966664774,.9602898565];
const weights=[.3626837834,.3137066459,.2223810345,.1012285363];

// Height of the free surface at the cup axis. An oblique plane cuts an
// ellipse in the conical wall. Matching the corresponding cone volume keeps
// the amount of coffee constant as it tilts. If the plane clips the base or
// lip, integrate the circular segments and solve the remaining volume error.
export function levelSurface(level,slope){
  if(slope<.00001)return level;
  const k=taper*slope;
  let b=((heel+taper*level)*Math.sqrt(1-k*k)-heel)/taper;
  if(b>=slope*heel&&b+slope*(heel+taper*lip)<=lip)return b;
  const target=volume(level);
  for(let iteration=0;iteration<4;iteration++){
    const bottom=clamp((b-slope*heel)/(1+k),0,lip);
    const upper=clamp((b+slope*heel)/(1-k),0,lip);
    const midpoint=(bottom+upper)*.5,half=(upper-bottom)*.5;
    let fill=volume(bottom),derivative=0;
    for(let i=0;i<4;i++)for(let side=-1;side<2;side+=2){
      const y=midpoint+side*half*nodes[i],r=heel+taper*y;
      const u=clamp((y-b)/(slope*r),-1,1),secant=Math.sqrt(1-u*u);
      const dy=weights[i]*half;
      fill+=dy*r*r*(Math.acos(u)-u*secant);
      derivative+=dy*2*r*secant/slope;
    }
    const adjust=(target-fill)/Math.max(derivative,1e-8);
    b+=adjust;
    if(Math.abs(adjust)<.000002)break;
  }
  return b;
}
export const rest=()=>({
  dustL:0,dustR:0,dustStep:0,
  x:0,z:0,vx:0,vz:0,turn:0,cableX:0,cableZ:0,vcx:0,vcz:0,
  tiltX:0,tiltZ:0,tiltY:0,rx:0,rz:0,sloshX:0,sloshZ:0,sx:0,sz:0,
  level:.09184,intercept:.09184,crest:.09184,angle:0,spillTime:null,bursts:[],loss:0,absorbed:0
});
export function integrate(o,p,dt,t) {
  const quake=p.quake||0,hit=p.hit||0;
  const ax=clamp((p.ax||0)+g*Math.sin(p.roll||0),-32,32);
  const az=clamp((p.az||0)+g*Math.sin(p.pitch||0),-32,32);
  const ay=clamp(g+(p.ay||0),1.8,24);
  const sx=-ax+quake*6.2*Math.sin(t*19.6)+hit*14*Math.cos(t*40);
  const sz=az+quake*4.8*Math.cos(t*21.2)-hit*13*Math.sin(t*34);
  const fx=sx-o.x*6,fz=sz-o.z*6;
  // Coulomb friction, including the stationary case. The tray lips arrest
  // the phone. Their small rebound is intentionally much softer than steel.
  o.vx+=fx*dt;o.vz+=fz*dt;
  const speed=Math.hypot(o.vx,o.vz);
  const damping=speed<1e-6?0:Math.max(0,1-ay*.28*dt/speed);
  o.vx*=damping;o.vz*=damping;o.x+=o.vx*dt;o.z+=o.vz*dt;
  if(Math.abs(o.x)>.027){o.x=clamp(o.x,-.027,.027);o.vx*=-.28;}
  if(Math.abs(o.z)>.04){o.z=clamp(o.z,-.04,.04);o.vz*=-.28;}
  o.turn=clamp(o.turn+(.7*o.vx-.45*o.vz)*dt,-.068,.068);
  // The middle of the charging lead trails both endpoints. A faint idle
  // vibration survives on a smooth deck, even with the phone stuck down.
  o.vcx+=dt*(sx*.52+.104*Math.sin(t*17)-o.cableX*244-o.vcx*10.2);
  o.vcz+=dt*(sz*.38+.078*Math.cos(t*20)-o.cableZ*244-o.vcz*10.2);
  o.cableX=clamp(o.cableX+dt*o.vcx,-.023,.023);
  o.cableZ=clamp(o.cableZ+dt*o.vcz,-.014,.014);
  o.rx+=(clamp(.013*sx,-.093,.093)-o.tiltX)*dt*841-dt*o.rx*24;
  o.rz+=(clamp(.013*sz,-.093,.093)-o.tiltZ)*dt*841-dt*o.rz*24;
  o.tiltX=clamp(o.tiltX+dt*o.rx,-.116,.116);o.tiltZ=clamp(o.tiltZ+dt*o.rz,-.116,.116);
  o.tiltY=clamp(quake*.005*Math.sin(t*41)+.006*hit,0,.009);
  // Fundamental gravity mode of an open cylinder. In the near-deep water
  // limit ω² ≈ 1.841g/R. The mode is forced in both horizontal directions.
  const k=1.841*ay/.043,damp=.33*Math.sqrt(k);
  o.sx+=(k*(clamp(sx/ay,-1.7,1.7)-o.sloshX)-damp*o.sx)*dt;
  o.sz+=(k*(clamp(sz/ay,-1.7,1.7)-o.sloshZ)-damp*o.sz)*dt;
  o.sloshX=clamp(o.sloshX+o.sx*dt,-2.55,2.55);
  o.sloshZ=clamp(o.sloshZ+o.sz*dt,-2.55,2.55);
  const slope=Math.hypot(o.sloshX,o.sloshZ);
  o.intercept=levelSurface(o.level,slope);
  o.crest=o.intercept+(heel+lip*taper)*slope;
  if(o.crest>lip){
    const h=o.crest-lip;
    const next=Math.max(.033,o.level-h*dt*3.72);
    const lost=volume(o.level)-volume(next);
    o.loss+=lost;
    if(lost>1e-10){
      const angle=Math.atan2(o.sloshZ,o.sloshX);
      if(o.spillTime===null){o.spillTime=t;o.angle=angle;}
      let front=o.bursts[o.bursts.length-1];
      if(!front||t-front.time>.116){
        if(o.bursts.length>=burstLimit)o.absorbed+=o.bursts.shift().volume;
        front={time:t,angle,volume:0,height:h,tx:o.tiltX,tz:o.tiltZ,y:o.tiltY};
        o.bursts.push(front);
      }
      front.volume+=lost;
      front.height=Math.max(front.height,h);
    }
    o.level=next;
    if(lost>0)o.intercept=levelSurface(next,slope);
  }
  // Capture the tray pose as the first drops land. Wet spots that land on
  // the phone then follow its slide instead of sinking through the screen.
  for(const event of o.bursts){
    if(!event.phone&&t-event.time>=.171)event.phone=[o.x,o.z,o.turn];
  }
}

export function advanceCabinContents(player,dt,time,events){
  const state=player.contents ||= rest();
  // Development scrubbing can deliver a large dt to an isolated scene.
  const n=Math.max(1,Math.ceil(dt/.01125));
  for(let j=0;j<n;j++){
    const t=time-(n-j-1)*dt/n;
    integrate(state,player,dt/n,t);
    deposit(state,player,events,dt/n,t);
  }
  return state;
}
