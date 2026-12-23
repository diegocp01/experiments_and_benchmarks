import { clamp, sat, lerp, signedDistance, WB, MASS } from './path.js';
import { SPEC } from './vehicle.js';
const { min,max,abs,sign,atan,sin,sqrt }=Math;
const random=c=>((c.rng=(Math.imul(c.rng,1664525)+1013904223)>>>0)/4294967296);
// With guidance disabled this is the full physical rack request at a given
// speed. The 1/v² term follows turning radius at constant lateral load. Keep
// some high-speed authority for corrections and full lock at the hairpin.
export const steeringLock=v=>min(.51,.019+72/(v*v+36));
// Compare lateral positions in *racing line* space. Two cars entering an
// S-bend can be metres apart laterally and still be on a collision course.
function traffic(c,cars,L,path,road,dt,intro,player) {
  const a=c.ai,s=c.s,v=c.v,d=c.d,base=path.line(s),offset=d-base;
  let ahead,behind,dAhead=145,dBehind=75,alongside=-1,along=9,block,blockDist=180;
  let restricted=false,obstacle,obstacleDist=150,split=0,duel=false,side=0,air=0,wash=0,left=-road.half+1.52,right=road.half-1.52;
  for(let i=0;i<cars.length;i++){
    const other=cars[i];
    if(other===c)continue;
    const distance=signedDistance(other.s-s,L);
    // Marshals relay a stopped car before direct line of sight becomes
    // possible. A clear gap after the incident releases the local yellow.
    if(distance>146||distance< -76){
      if(distance>146&&distance<320&&other.v<5&&other.ai.obstacle<0)restricted=true;
      continue;
    }
    if(distance>0 && distance<dAhead){dAhead=distance;ahead=other;}
    if(distance<0 && -distance<dBehind){dBehind=-distance;behind=other;}
    if(abs(distance)<along){
      along=abs(distance);alongside=other.id;
    }
    const projected=other.d-path.line(other.s);
    const hardStop=other._panic>.12&&other.v<path.pace(other.s)*.92;
    const disabled=hardStop||other.ai.obstacle<0&&other.v<min(28,path.pace(other.s)*.52);
    if(disabled&&distance>-12)restricted=true;
    if(disabled&&distance>-12&&distance<obstacleDist&&distance<max(a.obstacle===other.id?72:46,v*1.9)){
      obstacle=other;obstacleDist=distance;
    }
    const lateral=disabled?other.d-d:projected-offset;
    if(distance>0){
      const spread=1.76+distance*.024;
      const depth=sat(1-abs(lateral)/spread)*sat(other.v/29);
      air=max(air,depth*sat((100-distance)/85));
      wash=max(wash,depth*sat((55-distance)/42));
      if((abs(lateral)<2.30||other.ai.obstacle>=0&&(a.obstacle===other.ai.obstacle||!player&&a.caution>0)) && distance<blockDist){block=other;blockDist=distance;}
    }
    const contest=!player&&!intro&&!obstacle&&other.ai.state!=='driver'&&other.ai.obstacle<0;
    const laneRange=contest?14.65:11;
    if(!disabled&&abs(distance)<laneRange&&abs(lateral)>1.12){
      if(!split||abs(distance)<along+.1){
        duel=contest;split=sat((laneRange-abs(distance))*(contest?.173:.26));
        side=lateral>0?-1:1;
      }
      if(lateral>0) right=min(right,base+projected-2.46);
      else left=max(left,base+projected+2.46);
    }
  }
  c.alongside=alongside;c.overlap=9-along;
  c.draft=lerp(c.draft,air,dt*9);c.dirty=lerp(c.dirty,wash,dt*11);
  a.following=ahead?.id??-1;
  a.hold=max(0,a.hold-dt);a.lapse=max(0,a.lapse-dt);a.cooldown=max(0,a.cooldown-dt);
  const risk=c.risk+(c.lap===2?.095:0);
  const routeSpeed=path.pace(s);
  const pressing=behind && dBehind<max(9,v*.45) && behind.s>s-L*.5;
  const yielding=behind && dBehind<max(20,v*1.1) && behind.s>s+L*.5;
  const hazard=obstacle&&obstacleDist>0;
  a.caution=restricted?3.6:max(0,a.caution-dt);
  const close=ahead && dAhead<max(14,v*(.56+risk*.17));
  const straight=v>28&&path.target(s+v*.9)>48&&abs(path.k(s+v*.54))<.009;
  const urgency=hazard||!!(close&&ahead.v<path.pace(ahead.s)*.66);
  a.pressure=clamp(a.pressure+(pressing?dt:-dt*1.3),0,6);
  if(!player&&!intro&&!a.caution && a.pressure>1.25 && !a.cooldown && !straight && random(c)<dt*(1-c.precision)*1.75){
    a.lapse=.65+random(c)*.35;a.error=(random(c)-.5)*1.38;
    a.cooldown=12;a.pressure=0;
  }
  let target=base,budget=100,state='race';
  if(!player){
    const myEdge=road.half-1.63,turn=sign(path.k(s+max(12,v*1.18)))||1;
    const gain=close?(v/routeSpeed-ahead.v/path.pace(ahead.s))*v:0;
    const challenge=close && !a.caution && !intro && straight && (dAhead<max(16,v*.465)||v>ahead.v+3.15) &&
      (gain>max(.95,3.5-3*c.aggression)||ahead.s<s-L*.5 ||
       (dAhead<max(v*.35,10)&&risk>.69&&gain>0));
    // An opponent with fresher tyres can attack a slow corner after a
    // high-speed approach. Commit to the first apex, even in a chicane.
    if(!intro&&ahead&&!a.caution&&dAhead>11&&dAhead<v*(.56+.23*risk)&&v>60&&
        ahead.wheels[0].wear>c.wheels[0].wear+.131&&abs(path.k(s))<.005&&path.target(s+v*1.87)<32&&
        a.charge<=0&&a.wait<=0){
      let low=1e3,apex=s;
      for(let u=20;u<v*2.55;u+=5){
        const limit=path.target(s+u);
        if(low<34&&limit>low+1)break;
        if(limit<low){low=limit;apex=s+u;}
      }
      if(low<30){
        a.charge=4.5;a.wait=9;a.apex=apex;a.route=sign(path.k(apex));a.rival=ahead.id;
      }
    }
    a.charge=max(0,a.charge-dt);a.wait=max(0,a.wait-dt);
    if(s>a.apex-3||a.rival!==ahead?.id||a.caution)a.charge=0;
    if(a.caution)a.hold=0;
    if(obstacle){
      // Approximate the stopping location under braking. Follow the other
      // car's lateral motion, then rejoin gradually after clearing its nose.
      const range=obstacle.v*obstacle.v/(37.2+.0032*obstacle.v*obstacle.v);
      const prediction=lerp(obstacle.d,path.line(obstacle.s+range)+(obstacle.d-path.line(obstacle.s))/(1+.057*range),sat(range*.103));
      if(a.obstacle!==obstacle.id || abs(prediction+a.avoid*2.42)>myEdge+.23){
        const edge=road.half-1.56;
        let side=abs(d-prediction)>1.45?sign(d-prediction):prediction>=0?-1:1;
        if(abs(prediction+side*2.90)>edge)side*=-1;
        a.avoid=side;
      }
      a.obstacle=obstacle.id;
      const guard=.44*abs(sin(obstacle.yaw));
      target=clamp(obstacle.d+a.avoid*(3.02+guard),-myEdge,myEdge);
      state='avoid';
      const curve=abs(road.k/max(.61,1-road.k*target));
      const cap=sqrt(10.8/max(.001,curve));
      budget=min(path.pace(s)*.82,max(13,v*.941),max(9,cap));
      if(obstacleDist<10&&abs(d-obstacle.d)<2.37)budget=min(budget,7);
    }else if(a.charge){
      a.side=a.route;a.attack=a.rival;
      target=base+a.side*2.89;
      state=a.side>0?'attack-right':'attack-left';
    }else if(challenge||(close&&a.hold&&a.attack===ahead.id&&along>7)){
      const aheadOffset=ahead.d-path.line(ahead.s);
      if(!a.hold||a.attack!==ahead.id){
        a.side=abs(offset-aheadOffset)>1?sign(offset-aheadOffset):turn;
        if(abs(base+aheadOffset+a.side*2.7)>myEdge-.19||abs(aheadOffset+a.side*2.7)>3)a.side*=-1;
        a.hold=1.12+c.aggression*.71;a.attack=ahead.id;
      }
      // A bend may leave no lane on this side by the time the nose arrives.
      // Abandon a closing gap early, before unwinding becomes a wall strike.
      const future=path.line(s+min(30,v*.78));
      const width=lerp(3,clamp(myEdge-.47-a.side*future,0,3),sat((46-v)*.20));
      target=base+clamp(aheadOffset+a.side*2.74,-width,width);
      state=a.side>0?'attack-right':'attack-left';
    }else if(yielding&&straight&&alongside<0){
      target=base+(base>0?-1:1)*2.7;state='yield';budget=path.target(s)*.91;
    }else if(!intro&&!a.caution&&pressing&&c.aggression>.51&&straight&&alongside<0){
      target=base+turn*c.aggression*1.14;state='defend';
    }else if(close&&straight){
      target=base+clamp((ahead.d-path.line(ahead.s))*.31,-.54,.54);state='slipstream';
    }
    if(!intro&&a.lapse>0){target+=a.error;state='correcting';}
    const variation=(1-c.precision)*.54*sin(s*.031+c.id*7.4);
    target=clamp(target+variation,-myEdge,myEdge);
    if(!obstacle&&split)target=lerp(target,duel?path.lane(side).line(s):.42*base+side*1.72,split);
    a.duel=duel;
    const behindWing=duel&&dAhead<13&&dAhead>1.75;
    a.concede=behindWing?sat((dAhead-1.75)*.38)*sat((13-dAhead)*.18):0;
    if(a.concede>.35&&!a.charge)a.hold=0;
    if(alongside>=0&&along<6.5)state='alongside';
    const rate=a.charge||duel?6.45:obstacle?8.4:urgency?5.6:2.55+c.aggression*1.25;
    a.offset+=clamp((target-base)-a.offset,-rate*dt,rate*dt);
    target=clamp(base+a.offset,-myEdge,myEdge);
    const preview=path.line(s+v*.44)+a.offset;
    a.edge=(!intro&&!obstacle&&!split&&a.wait>0&&preview*a.offset>0)?
      sat((abs(preview)-myEdge+.82)*.84)*sat((abs(a.offset)-.49)*1.28):0;
    target=clamp(target,-myEdge+.25*a.edge,myEdge-.25*a.edge);
    if(obstacle){a.rejoin=1;a.safeD=target;}
    else if(a.rejoin>0){
      a.rejoin=max(0,a.rejoin-dt*.87);
      const blend=a.rejoin*a.rejoin*(3-2*a.rejoin);
      target=lerp(base,a.safeD,blend);
      a.offset=target-base;
      budget=min(budget,path.pace(s)*(.89-.21*blend));
    }
  }
  if(!obstacle)a.obstacle=-1;
  // Braking late only makes sense with enough road left to pull out, or
  // evidence that the two trajectories are already separating.
  const attempt=a.charge&&blockDist>12&&block?.id===a.rival;
  const passRoom=attempt&&(blockDist>24||a.route*(offset-block.d+path.line(block.s))>.85);
  if(block&&!passRoom&&blockDist<max(25,v*1.5+10)){
    const closing=v-block.v;
    const projected=blockDist*clamp(1-road.k*(d+block.d)*.5,.69,1.36);
    const queue=block.ai.obstacle>=0&&(a.obstacle===block.ai.obstacle||!player&&a.caution>0);
    const space=queue?8.15+v*.395:block===obstacle&&!player?6.46+v*.22:intro?5.78+v*.11:player?lerp(6.92+v*.202,6.3+v*.13,sat(abs(c._intent))):6.7+v*(.28-.1*risk);
    const dist=projected-space;
    const emergency=sqrt(max(0,block.v*block.v+2*max(0,projected-(block===obstacle&&!player?7.3:5.95))*(15.6+.003*v*v)));
    const follow=block.v+dist*1.44-max(0,-block.ax)*c.reaction*.32;
    budget=min(budget,emergency,max(block===obstacle&&!player&&projected>5.85?1.4:0,follow));
    if(block===obstacle&&!player&&obstacleDist<15){
      const side=a.avoid;
      const current=(d-obstacle.d)*side;
      const leading=current+side*(2.31*sin(c.yaw)+2.08*sin(obstacle.yaw));
      if(projected>7.6||current>1.85||leading>2.24&&current>1.22) budget=max(budget,2.8);
      else if(projected>5.96)budget=max(budget,1.25);
    }
    if(!player&&closing>0&&state==='race')state='follow';
    if(hazard)state='yellow';
  }
  c.flag=c.finish!==null?'chequered':restricted?'yellow':yielding?'blue':'green';
  a.state=player?'driver':state;
  a.target=target;a.traffic=budget;
  a.left=left;a.right=right;
  a.split=split;a.laneSide=side;
}

// Inverse single-track geometry plus lateral position, heading and yaw-rate
// feedback. The rack is rate limited in the chassis model, never set by pose.
function guidance(c,path,target,road) {
  const v=c.v,s=c.s,spine=c.ai.spine;
  const lane=c.ai.duel&&c.ai.state!=='driver'?path.lane(c.ai.laneSide):null;
  const preview=s+v*.073;
  const turn=lane?lerp(path.k(preview),lane.k(preview),c.ai.split):lerp(road.k,path.k(preview),spine);
  const k=lane?turn:turn/max(.58,1-turn*(target-path.line(s)*spine));
  const e=target-c.d;
  const a=k*v*v;
  const beta=k*1.55-a/(22*(17.5+.0055*v*v));
  const heading=(lane?lerp(path.yaw(s),lane.yaw(s),c.ai.split):path.yaw(s)*spine)-beta-c.yaw;
  const horizon=3.25+.244*v;
  const feedback=clamp(1.78*e/(horizon*horizon)+2.13*heading/horizon,-.175,.175);
  const cmd=k+feedback;
  const understeer=clamp(a*.00027,-.017,.017);
  const correction=clamp((cmd*v-c.yawRate)*.037,-.061,.061);
  // Catch a rear slide with corrective rack angle. This changes tire forces,
  // never vehicle position or heading.
  const slip=atan(c.vz/max(8,v))-beta;
  const excessive=sign(slip)*max(0,abs(slip)-.018);
  c._slide=excessive*sat((v-13)/12);
  const catchSlide=clamp(c._slide*.76,-.19,.19);
  return clamp(atan(WB*cmd)+understeer+correction+catchSlide,-.51,.51);
}

export function drive(c,cars,L,path,road,dt,input,assists,intro,difficulty=1) {
  const driver=!!input, v=c.v,s=c.s,a=c.ai;
  traffic(c,cars,L,path,road,dt,intro,driver);
  c._tc=!driver||assists.traction;
  c._abs=!driver||assists.brake;
  c._auto=!driver||assists.auto;
  c._shift=driver?(input.shift||0):0;
  const raw=driver?clamp(input.steer||0,-1,1):0;
  if(driver){
    c._input=lerp(c._input,raw,dt*(raw?15:20));
    // With guidance enabled the stick selects an offset, so a digital key
    // can hold a stable passing lane. Sustained lock can still reach a wall.
    const line=path.line(s);
    if(abs(raw)>.06) {
      c._hold=sign(c._intent)===sign(raw)?(c._hold||0)+dt:dt;
      c._delay=.27;
      const laneWidth=2.92+clamp((c._hold-2.55)*1.72,0,3.15);
      const delta=c._input*laneWidth-c._intent;
      const rate=(4.9+min(v*.047,2.65))*dt;
      c._intent+=clamp(delta,-rate,rate);
    }else {
      c._hold=0;
      c._delay=max(0,c._delay-dt);
      if(!c._delay)c._intent*=1-dt*2.96;
    }
    const lane=sat(abs(c._intent)/2.76);
    a.target=line*(1-.685*lane)+c._intent;
    if(a.split&&raw*a.laneSide>=-.1)a.target=lerp(a.target,.42*line+a.laneSide*1.74,a.split);
    a.spine=lerp(1-.685*lane,.42,a.split);
  }
  if(!driver)a.spine=a.obstacle>=0?.16:a.rejoin>0?1-.84*a.rejoin:1-(a.duel?.69:.58)*a.split-.84*a.edge;
  const guided=guidance(c,path,a.target,road);
  c._steer=driver&&!assists.steering?steeringLock(v)*c._input:guided;
  const skill=intro?1:driver?1.035:(.865+.104*c.skill+(c.lap===2?.009:0))*difficulty;
  const bias=(driver||intro?1:1-.024*(1-c.risk));
  const wear=(c.wheels[0].wear+c.wheels[3].wear)*.5;
  const lift=driver||!a.duel||a.charge?1:1-.11*a.concede;
  const margin=lift*(a.charge?1.020+.04*c.risk:skill)*max(.48,1-.175*c.wing-.18*c.suspension-.07*wear)
    *(1-(driver||a.charge?.002:.02)*abs(a.target-path.line(s)))*(1-.085*sat(a.lapse*4));
  const lead=s+max(.55,v*.063)-(a.charge?min(7,v*.101)*sat((a.apex-s-18)/51):0);
  const lane=!driver&&a.duel?path.lane(a.laneSide):null;
  const target=(lane?lerp(path.target(lead),lane.target(lead),a.split):path.target(lead))*margin;
  const forward=(lane?lerp(path.target(lead+2.5),lane.target(lead+2.5),a.split):path.target(lead+2.5))*margin;
  c.lineSpeed=target;
  const desired=a.speed=min(c.finish!==null?46:100,target,a.traffic);
  const gradient=clamp((forward-target)/2.5*v,-42,0);
  const feed=gradient*sat((v-target+7)/6);
  const drag=(c.drag+110)/MASS+9.81*road.grade;
  const req=(desired-v)*2.7+feed+drag;
  const gas=driver?sat(input.throttle||0):bias;
  const brakes=driver?sat(input.brake||0):0;
  c._panic=brakes>.8?c._panic+dt:0;
  c._gas=gas;c._brake=brakes;
  if(!driver||assists.brake){
    c._gas=min(gas,sat(req/(min(18,742/max(20,v)))));
    c._brake=max(brakes,sat((-req-.5)*MASS/SPEC.brakeForce));
  }
  if(c._brake>.035)c._gas=0;
  if(c._tc)c._gas*=sat(1.18-abs(c._slide)*12);
  if(driver)c.boost=!!input.boost;
  else if(intro)c.boost=c.battery>.90 || c.openingEnergy==='push' || (c.openingEnergy==='exit'&&s>-300);
  else c.boost=c.battery>.68 || (c.battery>.17&&(a.state.startsWith('attack')||a.state==='defend'||c.lap===2));
}
