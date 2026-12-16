// A fixed-step animation model for the imaginary, unarmed 07 demonstrator.
// Positions in metres, time in seconds. +X down the runway, +Y up, +Z right.
// The centre of mass is integrated, then mapped to the artist's gear datum.
// Camera and replay speed never enter the force or contact calculation.
import {Vector3, Euler, Quaternion} from 'three';

export const seconds=15;
export const Hz=240;
const dt=1/Hz, deg=Math.PI/180, G=9.80665;
const sat=x=>Math.max(0,Math.min(1,x)), blend=(a,b,f)=>a+(b-a)*f;
function ease(a,b,x){const s=sat((x-a)/(b-a));return s*s*(3-2*s)}
function ramp(a,b,x){const s=sat((x-a)/(b-a));return s*s*s*(10+s*(-15+s*6))}
const cx=.88,cy=2.34,front=6.04;
const mass=13800, weight=mass*G, area=54.4, rho=1.21;
const mainR=.375,noseR=.249;
const fraction=cx/front;
const mainK=weight*(1-fraction)/.142,frontK=weight*fraction/.142;
const mainD=2*.72*Math.sqrt(mass*(1-fraction)*mainK);
const frontD=2*.68*Math.sqrt(mass*fraction*frontK);
const keys=[],cache=[];
const nudge=x=>.0016*Math.sin(.67*x)+.00073*Math.sin(1.19*x+.7)+.00036*Math.sin(2.33*x);
// Reaction of one pair of wheels, with a rebound stop. The pressure of
// the tyres and the oleo are represented by one spring/dashpot per axle.
function contact(clearance,velocity,stiffness,damping){
  if(clearance>=0)return 0;
  return Math.max(0, -clearance*stiffness - velocity*damping*ease(0,.022,-clearance));
}
function simulate(){
 let X=0,Y=cy-.113,Z=0,vx=28,vy=0,vz=0;
 let pitch=0,roll=0,heading=0,rotationRate=0,rollRate=0,angularWheel=0,angularNose=0;
 let frontOff=null,mainsOff=null,flex=.02,flexRate=0;
 const restTime=-2;
 for(let step=Math.round(restTime*Hz);step<=Hz*(seconds+1);step++){
   const t=step*dt;
   // A restrained rotation followed by a smooth transition to the climb.
   // The body pitch is distinct from the flight path angle.
   const cmd=deg*(13.6*ramp(3.44,5.88,t)+7.3*ramp(5.72,8.49,t)+3.75*ramp(8.1,12,t));
   const pitchAcc=10*10*(cmd-pitch)-2*.88*10*rotationRate;
   const cmdRoll=deg*(-20*ramp(8.65,12.55,t)+6.3*ramp(13,16.4,t))
     +ease(5.25,7.8,t)*deg*(.31*Math.sin(3.4*t)+.54*Math.sin(1.4*t));
   const rollAcc=6*6*(cmdRoll-roll)-2*.88*6*rollRate;
   const sinP=Math.sin(pitch),cosP=Math.cos(pitch);
   const sinB=Math.sin(roll),cosB=Math.cos(roll);
   const sinH=Math.sin(heading),cosH=Math.cos(heading);
   const ux=vx+3.5, uz=vz; // light steady headwind
   const flat=Math.hypot(ux,uz),v=Math.hypot(flat,vy);
   const gamma=Math.atan2(vy,flat);
   const alpha=pitch-gamma;
   const q=.5*rho*Math.exp(-Math.max(0,Y-cy)/9100)*v*v;
   const highLift=1-ramp(7.8,11.8,t);
   const cl= Math.min(1.61,.214+.092*highLift+3.98*alpha);
   const gearDelay=mainsOff===null?-5:t-mainsOff;
   const gear=1-ramp(1.54,4.55,gearDelay);
   const wallLoss=.58+.42*ease(1.6,9.7,Y);
   const cd=.026+.016*highLift+.014*gear+.087*cl*cl*wallLoss;
   const L=cl*q*area,D=cd*q*area;
   const power=1-.20*ramp(10,14.9,t);
   const thrust=110500*power*(1-.00061*v);
   const centreMain=Y-cx*sinP+(mainR-cy)*cosP*cosB-mainR;
   const noseClear=Y+(front-cx)*sinP+(noseR-cy)*cosP*cosB-noseR;
   const wheelV=vy+rotationRate*(-cx*cosP+(cy-mainR)*sinP);
   const noseV=vy+rotationRate*((front-cx)*cosP+(cy-noseR)*sinP);
   const N=contact(centreMain,wheelV,mainK,mainD);
   const Nf=contact(noseClear,noseV,frontK,frontD);
   if (t>0&&frontOff===null&&noseClear>0)frontOff=t;
   if (t>0&&mainsOff===null&&centreMain>0)mainsOff=t;
   const long=thrust*cosP-D*Math.cos(gamma)-L*Math.sin(gamma)*cosB-.021*(N+Nf);
   const lat=L*sinB;
   const vertical=thrust*sinP+L*Math.cos(gamma)*cosB-D*Math.sin(gamma)+N+Nf-weight;
   const ax=(long*cosH-lat*sinH)/mass;
   const az=(long*sinH+lat*cosH)/mass;
   const ay=vertical/mass;
   const groundX=X-(cx*cosP-cy*cosB*sinP)*cosH+cy*sinB*sinH;
   const groundY=Y-cx*sinP-cy*cosB*cosP;
   const groundZ=Z-(cx*cosP-cy*cosB*sinP)*sinH-cy*sinB*cosH;
   const compression=clearance=>Math.max(0,-clearance/(cosP*cosB));
   const load=(N+Nf)/weight;
   // Integrated wheel angle continues through liftoff, then decays inside the bays.
   const spin=vx/mainR*Math.exp(-Math.max(0,t-(mainsOff??t))*.83);
   const spinNose=vx/noseR*Math.exp(-Math.max(0,t-(frontOff??t))*1.31);
   angularWheel+=dt*spin;
   angularNose+=dt*spinNose;
   let main=compression(centreMain),nose=compression(noseClear);
   // Sub-millimetre irregularities modulate the sprung body, never the tyre contact.
   const rumble=load*nudge(groundX);
   main=compression(centreMain+rumble);
   nose=compression(noseClear+rumble);
   const wheelAge=mainsOff==null?-10:t-mainsOff;
   // A single elastic bending mode driven by distributed lift. Slight
   // unloading at rotation leaves a damped response at the tips.
   const force=.098*(L/weight-.53)+.09*rumble-.005*load;
   const freq=2*Math.PI*4.31;
   flexRate+=dt*(freq*freq*(force-flex)-.36*freq*flexRate);
   flex+=flexRate*dt;
   const elevator=-.49*rotationRate-.078*alpha-.21*(cmd-pitch);
   const row={spin,spinNose,flex,elevator,x:groundX,y:groundY+rumble,z:groundZ,vx,vy,vz,ax,ay,az,
      pitch,bank:roll,yaw:-heading,rotationRate,rollRate,alpha,gamma,q,power,gear,main,nose,
      ground:load,mainLoad:N/weight,noseLoad:Nf/weight,flap:highLift,wheelAge,
      wheel:angularWheel,noseWheel:angularNose,lift:L/weight,thrust:thrust/weight,
      drag:D/weight,speed:Math.hypot(vx,vy,vz)};
   cache.push(row);
   // Second order position step with semi-implicit angular integration.
   X+=dt*(vx+.5*dt*ax); Y+=dt*(vy+.5*dt*ay); Z+=dt*(vz+.5*dt*az);
   vx+=ax*dt;vy+=ay*dt;vz+=az*dt;
   heading=Math.atan2(vz,vx+3.5);
   rotationRate+=dt*pitchAcc; pitch+=dt*rotationRate;
   rollRate+=dt*rollAcc;roll+=dt*rollRate;
 }
 // Put the runway-side camera at x=0, shortly after liftoff.
 const anchor=cache[Math.round((5.75-restTime)*Hz)].x;
 for(let i=0;i<cache.length;i++){
   const f=cache[i];f.x-=anchor;
   f.wheelAge=i/Hz+restTime-mainsOff;
 }
 keys.push(...Object.keys(cache[0]));
 return {frontOff,mainsOff,restTime};
}
export const events=simulate();
export function getState(t,out={}){
 const index=Math.max(0,Math.min(cache.length-1.00001,(t-events.restTime)*Hz));
 const i=Math.floor(index),f=index-i,a=cache[i],b=cache[i+1];
 for(const k of keys)out[k]=blend(a[k],b[k],f);
 return out;
}
// The water emitters only need these five values. Avoid copying dozens
// of unused channels for each small packet of spray.
export function sprayState(t,out) {
 const index=Math.max(0,Math.min(cache.length-1.00001,(t-events.restTime)*Hz));
 const i=index|0,u=index-i,a=cache[i],b=cache[i+1];
 out.x=blend(a.x,b.x,u);out.y=blend(a.y,b.y,u);out.vx=blend(a.vx,b.vx,u);
 out.mainLoad=blend(a.mainLoad,b.mainLoad,u);out.noseLoad=blend(a.noseLoad,b.noseLoad,u);
 return out;
}
export function flight(t){
 const f=getState(t);
 f.pos=new Vector3(f.x,f.y,f.z);
 f.orientation=new Quaternion().setFromEuler(new Euler(f.bank,f.yaw,f.pitch,'YZX'));
 return f;
}
export function atX(x){
 let a=0,b=cache.length-1;
 while(b-a>1){const m=(a+b)>>1;if(cache[m].x<x)a=m;else b=m}
 return events.restTime+(a+sat((x-cache[a].x)/(cache[b].x-cache[a].x)))/Hz;
}
export const pass=atX(0);
