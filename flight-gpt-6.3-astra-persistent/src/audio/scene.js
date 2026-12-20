// A small serializable snapshot is shared by live playback and video rendering.
// All source positions are in the same aircraft frame as the visible components.
import {cabinOffset} from '../stations.js';
export const positions = {
  left:[-5.9,-1.43,-3.8], right:[5.9,-1.43,-3.8], page:[-1.511,.315,-5.945+cabinOffset],
  neighbor:[-1.015,.62,-6.49+cabinOffset], forward:[-1.015,.57,-7.26+cabinOffset], aisle:[-.519,.59,-6.49+cabinOffset],
  gear:[0,-2,1.6], mainL:[-3.8,-3.07,1.6],mainR:[3.8,-3.07,1.6],nose:[0,-3.26,-11.2],
  deck:[.13,.79,-13.81],lever:[.045,.025,-13.33]
};
const {cos,sin,min,max,hypot}=Math;
export const clamp=(v,a=0,b=1)=>max(a,min(b,v));
export const lerp=(a,b,t)=>a+(b-a)*t;
export function smooth(a,b,v){const k=clamp((v-a)/(b-a));return k*k*(3-2*k)}

// Listener basis in body coordinates. Using camera matrix columns keeps look,
// roll, turbulence and the tracking exterior camera acoustically coherent.
function ears(s,view,c,camera) {
  const e=camera?.matrixWorld?.elements;
  if(e) {
    const ch=cos(s.heading),sh=sin(s.heading),cp=cos(s.pitch),sp=sin(s.pitch),cb=cos(s.bank),sb=sin(s.bank);
    const local=(x,y,z)=>{
      const r=ch*x+sh*z,d=ch*z-sh*x,v=cp*y+sp*d;
      return [cb*r-sb*v,sb*r+cb*v,cp*d-sp*y];
    };
    return [
      ...local(e[12]-s.x,e[13]-s.y,e[14]-s.z),
      ...local(e[0],e[1],e[2]),
      ...local(-e[8],-e[9],-e[10])
    ];
  }
  const seat=view==='passenger', deck=view==='cockpit';
  const yaw=(c.yaw||0)+(seat?121.41:deck?-4.54:0)*Math.PI/180;
  const pitch=(c.pitch||0)+(seat?-11.81:deck?-17.72:0)*Math.PI/180;
  const location=seat?[-1.758,.813,-6.527+cabinOffset]:deck?[-.456,.828,-13]:[45*sin(yaw),9,45*cos(yaw)];
  return [...location,cos(yaw),0,-sin(yaw),-sin(yaw)*cos(pitch),sin(pitch),-cos(yaw)*cos(pitch)];
}

export function audioFrame(s,view,c={},camera=null,time=s.t) {
  return {
    time,t:s.t,view,phase:s.phase,ear:ears(s,view,c,camera),
    muted:!!c.muted,paused:!!c.paused,
    altitude:(s.radioHeight??max(0,s.y-3.65))*3.28084,
    vy:s.vy,airspeed:s.ias,speed:s.groundSpeed, n1L:s.n1L,n1R:s.n1R,
    gear:s.gear,gearTarget:s.gearTarget,flaps:s.flaps,flapsTarget:s.flapsTarget,
    spoilers:s.spoilers,brakes:s.brakes,load:s.gLoad,stall:s.stall,
    touch:s.touchTime,landingRoll:s.stats.landingRoll,contacts:s.contacts,
    wheels:s.wheels.map(w=>w.touchTime),sink:s.stats.sink,
    spinUp:s.touchTime===null?null:s.wheels.map(w=>Math.abs(w.lastTouchPose?.slipSpeed??0)),
    end:s.endTime,wet:s.impactMode==='water',runoff:s.impactMode==='runoff',
    shore:Number.isFinite(s.impact?.shoreTime)?s.endTime+s.impact.shoreTime:null,
    abrasion:clamp((s.scrapePower??0)/9200000),
    energy:s.impact?clamp(s.impact.speed/160-s.impact.vy/41):0
  };
}

export function spatial(frame,source) {
  const m=frame.ear,p=positions[source];
  const x=p[0]-m[0],y=p[1]-m[1],z=p[2]-m[2],distance=max(.1,hypot(x,y,z));
  return {
    pan:clamp((x*m[3]+y*m[4]+z*m[5])/distance,-1,1),
    front:clamp((x*m[6]+y*m[7]+z*m[8])/distance,-1,1),
    distance
  };
}

const radioHeights=[1000,500,100,50,40,30,20,10];
// Fixed narrative events only accompany the passenger view and reveal. The
// remaining cues are edge-triggered from the aircraft, even in a retry.
const story=[
  // seconds, clip, bus, location, level, playback rate, lowpass Hz
  [3.65,'shuffle','room','neighbor',.068,.71,4050],
  [7.8,'page','room','page',.315,.98,10800],
  [12.96,'switch','room','aisle',.047,.73,3100],
  [18,'casing','impact','left',1.14,.96,11000],
  [18.035,'surge','impact','left',.92,.97,7600],
  [18.043,'vent','impact','left',.84,1,5930],
  [18.081,'rundown','impact','left',.67,1,6790],
  [18.128,'rattle','room','page',.53,.87,9500],
  [18.183,'cough','impact','left',.97,.992,3950],
  [18.23,'inhale','room','neighbor',.47,.805,4870],
  [18.32,'gasp','room','forward',.47,1,6950],
  [18.386,'breathing','room','aisle',.55,.986,5750],
  [18.58,'panic','room','aisle',.271,.944,5200],
  [18.678,'row','room','forward',.39,.966,4750],
  [18.802,'shuffle','room','page',.24,.8,4680],
  [19.03,'lock','impact','left',.24,1.34,1970],
  [19.58,'rattle','room','aisle',.17,1.13,3850],
  [21.78,'warning','instrument','deck',.422,1,6900],
  [22.145,'warning','instrument','deck',.404,1,6900],
  [22.51,'warning','instrument','deck',.397,1,6900],
  [22.875,'warning','instrument','deck',.374,1,6900]
];

export class CueTrack {
  constructor(){this.reset()}
  reset(){
    this.last=null;
    this.usedHeights=new Set();
    this.nextWarning=-Infinity;
    this.speakingUntil=-Infinity;
    this.lastJoint=-1;
  }

  // Emit times in the video or audio context clock, interpolating crossings
  // between visual frames for sample-accurate offline cue placement.
  tick(frame,at,emit) {
    let p=this.last;
    const f=frame;
    if(p && (f.t+1e-5<p.t || f.t-p.t>1.01)) {this.reset();p=null}
    const previousTime = p ? p.t : f.t-1e-4;
    const crossing = value => previousTime+1e-8 < value && f.t+1e-8 >= value;
    const clock = value => p && f.t>p.t ? lerp(this.lastAt,at,clamp((value-p.t)/(f.t-p.t))) : at;
    if(f.t<24)for(const [t,...args] of story) if(crossing(t)) emit(clock(t),...args);

    if(p && f.phase==='flight') {
      if (f.gearTarget!==p.gearTarget) {
        emit(at,'switch','instrument','lever',.36,.824,5930);
        emit(at+.03,'gear','equipment','gear',.43,f.gearTarget===1 ? 1 : 1.04,4980);
      }
      if(f.gear===1 && p.gear<1) emit(at,'lock','equipment','gear',.35,.87,2400);
      if(f.gear===0 && p.gear>0) emit(at,'lock','equipment','gear',.26,.78,1950);
      if(f.flapsTarget!==p.flapsTarget) {
        emit(at,'switch','instrument','lever',.27,.977,6700);
        emit(at+.034,'flaps','equipment','gear',.245,f.flapsTarget===1 ? 1 : 1.13,2550);
      }
      if(f.flaps===f.flapsTarget && p.flaps!==p.flapsTarget) emit(at,'lock','equipment','gear',.143,1.19,2600);

      let warning=null;
      if(f.stall>.18)warning='stall';
      else if(f.altitude<170 && f.vy< -8)warning='pull';
      else if(f.altitude<420 && f.vy< -7)warning='sink';
      else if(f.altitude<225 && f.gearTarget===0)warning='gear';
      else if(f.airspeed<62 && f.altitude>120 && f.altitude<950)warning='speed';
      if(warning && f.t>this.nextWarning && f.t>this.speakingUntil){
        emit(at,'call'+warning,'instrument','deck',.58,.973,4920);
        this.nextWarning=f.t+(warning==='gear'?6.5:warning==='stall'?1.45:3.4);
        this.speakingUntil=f.t+(warning==='gear'?1.4:.86);
      }
      for(const h of radioHeights){
        if(p.altitude>h && f.altitude<=h && !this.usedHeights.has(h)) {
          this.usedHeights.add(h);
          if(f.t<this.speakingUntil || f.vy< -9.5)continue;
          const mark=lerp(this.lastAt,at,clamp((p.altitude-h)/(p.altitude-f.altitude)));
          emit(mark,'call'+h,'instrument','deck',h>=100?.482:.522,.975,5380);
          this.speakingUntil=f.t+(h>=100?.82:.5);
        }
      }
    }
    if(f.touch!==null && (f.phase!=='crash' || f.runoff)){
      const severity=clamp(f.sink/3.4);
      if(crossing(f.touch)){
        const touch=clock(f.touch);
        emit(touch,'impact','impact','gear',.54+.57*severity,.95,3590);
        emit(touch+.008,'contact','tires','gear',.33+.25*severity,.965,6210);
        emit(touch+.025,'rattle','equipment','gear',.19+.31*severity,.922,6780);
      }
      for(let i=0;i<3;i++){
        const t=f.wheels[i];
        if(t===null || !crossing(t))continue;
        const source=['mainL','mainR','nose'][i];
        // Wheels still spinning after a bounce chirp less on the second
        // contact. Use the same residual slip that starts the smoke trail.
        const slip=clamp((f.spinUp?.[i]??f.speed)/61);
        if(i<2 && slip>.1)emit(clock(t),'rubber','tires',source,.427*slip,i===0?1.025:.947,8150);
        emit(clock(t),'tire','tires',source,(i===2?.104:.26)*(.073+.927*slip),
          i===2?1.22:i===0?.938:1.031,3600+6000*slip);
        if(i===2 || t-f.touch>.24)emit(clock(t),'impact','impact',source,i===2?.31:.44,i===2?1.18:.93,2690);
      }
      if(p && p.spoilers<.66 && f.spoilers>=.66)emit(at,'lock','equipment','gear',.27,1.065,2960);
      const joint=Math.floor(f.landingRoll/68);
      if(joint>0 && joint!==this.lastJoint && f.speed>7 && f.contacts>0){
        this.lastJoint=joint;
        emit(at,'lock','tires','nose',.041+.052*clamp(f.speed/63),.69+.07*Math.sin(joint*7),1160);
      }
    }
    if(f.end!==null && crossing(f.end)){
      const end=clock(f.end);
      if(f.phase==='success'){
        emit(end+.075,'lock','equipment','nose',.13,.745,3410);
        emit(end+.54,'applause','ending',null,.51,.983,9700);
        emit(end+1.32,'rescue','ending',null,.127,.918,1960);
      }
      if(f.phase==='crash' && f.runoff){
        // A slow excursion with the wheels down need not sound like a breakup.
        const energy=clamp(f.speed/50,.08,1);
        if(f.touch!==f.end)emit(end,'impact','impact','gear',.39*energy,.86,2150);
        emit(end+.055,'rattle','equipment','nose',.26*energy,.89,4120);
      }else if(f.phase==='crash'){
        emit(end,'casing','impact','gear',f.wet?.18+.46*f.energy:.45+.48*f.energy,.735,6340);
        if(f.wet)emit(end+.03,'splash','impact','gear',.252+.245*f.energy,.843+.09*f.energy,7280);
        else emit(end+.03,'crash','impact','gear',.55,.863,5550);
        emit(end+.067,'rattle','impact','nose',.59,.72,7620);
      }
    }
    if(f.wet && f.shore!==null && crossing(f.shore)){
      emit(clock(f.shore),'impact','impact','nose',.36+.54*f.energy,.72,1940);
      emit(clock(f.shore)+.049,'rattle','impact','nose',.21,.96,4300);
    }
    this.last=f;
    this.lastAt=at;
  }
}
