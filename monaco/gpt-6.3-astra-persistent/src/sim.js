// Deterministic 120 Hz race. No rendering dependency and no wall clock.
import { racingPath, signedDistance, clamp } from './sim/path.js';
import { makeCar } from './sim/grid.js';
import { chooseGear, engineRPM, integrate } from './sim/vehicle.js';
import { drive } from './sim/driver.js';
import { createTiming, crossing } from './sim/timing.js';
import { collisions } from './sim/contact.js';

export const HANDOFF=23.3, DT=1/120, PLAYER=3;
const {min,max,abs}=Math;
const rank=(a,b)=>a.finish===null?(b.finish===null?b.s-a.s:1):b.finish===null?-1:a.finish-b.finish;
const emptyStats=()=>({position:4,total:0,fastest:0,laps:[],sectors:[[0,0,0],[0,0,0]],
  maxSpeed:0,overtakes:0,closest:0,maxG:0,damage:0,gap:0});

export function createSim(track,{seed=27}={}){
  const L=track.length,path=racingPath(track);
  const cars=[],roads=[],nextRoads=[],ordered=[],events=[],assists={auto:true,traction:true,brake:true,steering:true};
  const stats=emptyStats(),timing=createTiming(22);
  const gates=[track.corners[4].s-60,track.corners[12].s-67,L];
  let time=0,clock=0,gate=0,closeCooldown=0,control=null;
  const sim={cars,assists,events,stats,difficulty:1,speedTrap:track.corners[9].s-188,step,reset,place,photoFinish,save,restore,inspect,track,line:path.line,target:path.target,
    path,gates,get player(){return cars[PLAYER]},get time(){return time},
    get flag(){return cars[PLAYER].flag},get running(){return time>=HANDOFF},get order(){return ordered}};
  function emit(type,c,extra={}){
    events.push({type,time,id:c.id,s:c.s,...extra});
  }
  function init(positions,rolling,offsets=null){
    time=rolling?HANDOFF:0; events.length=0;clock=0;gate=0;closeCooldown=0;
    timing.clear();Object.assign(stats,emptyStats());
    cars.length=0;roads.length=0;ordered.length=0;
    positions.forEach((s,id)=>{
      const c=makeCar(id,s,path.line(s),path.pace(s),path,seed);
      if(offsets?.[id]){
        c.ai.offset=offsets[id];c.d+=c.ai.offset;c.ai.target=c.d;
      }
      cars.push(c);roads.push(track.sample(s));nextRoads[id]={};ordered.push(c);
      if(s>=L)c.lap=2;
    });
    classify(false);
  }
  function reset(skipIntro=false){
    if(skipIntro&&control) {
      const settings={...assists},difficulty=sim.difficulty;
      restore(control);
      Object.assign(assists,settings);sim.difficulty=difficulty;
      return sim;
    }
    const times=[20.21,20.72,21.29,21.83,22.36,24,25.4,26.7,27.9,29.1,30.4,31.5,32.5,34,35.1,36,37.3,38.5];
    // Two tail-end battles are already in progress when the balcony opens.
    // Both start staggered in real lanes. No scripted positions after tick 0.
    const stagger={18:-.78,19:-4,20:-3.07,21:.35};
    init([...times.map(t=>path.advance(0,-t)),-L-321.25,-L-324,-L-516.78,-L-524.51],false,stagger);
    if(skipIntro)while(time<HANDOFF)step(DT,{});
    return sim;
  }
  function place(s,speedMS=path.pace(s),d=0){
    // Preserve at least one car length plus cornering room around a
    // teleported vehicle. A standing start needs a braking zone behind it.
    const pace=path.pace(s),nose=max(.44,8.18/pace);
    const room=2.45*clamp(1-speedMS/pace,0,1);
    const ahead=[nose+1.42,nose+.71,nose,0,-max(.63,8.18/pace)];
    init(Array.from({length:22},(_,i)=>path.advance(s,
      (ahead[i]??(-1.53-(i-5)*1.13))-(i>PLAYER?room:0))),true);
    const c=cars[PLAYER];
    c.s=c.oldS=s;c.d=d;c.v=c.sdot=speedMS;
    c.yawRate=path.k(s)*speedMS;c.ay=c.yawRate*speedMS;
    if(!speedMS)c.throttle=0;
    c._intent=d-path.line(s);c.ai.offset=c._intent;
    c.gear=chooseGear(speedMS);c.rpm=engineRPM(speedMS,c.gear);
    c.wheels.forEach(w=>w.omega=speedMS/w.radius);
    gate=gates.filter(g=>g<=s%L).length+3*(s>=L);
    classify(false);
    return sim;
  }
  // Developer-only fixture. Both cars are still moving with real wheel
  // velocities and forces. They cross in the same physics tick by default.
  function photoFinish(marginMs=1,remaining=.28){
    const speed=72, x=2*L-remaining;
    const positions=Array.from({length:22},(_,id)=>path.advance(x,-.6-id*.69));
    positions[PLAYER]=x;positions[0]=x-speed*marginMs*.001;
    init(positions,true);
    for(const id of [0,PLAYER]){
      const c=cars[id];
      c.d=id===0?-1.64:1.64;
      c.ai.target=c.d;c.ai.offset=c.d-path.line(c.s);
      c.v=c.sdot=speed;c.gear=chooseGear(speed);c.rpm=engineRPM(speed,c.gear);
      for(const w of c.wheels)w.omega=speed/w.radius;
    }
    gate=5;classify(false);
    return sim;
  }
  function inspect(id=PLAYER){
    const c=cars[id],road=track.sample(c.s),u=c.sdot*(1-road.k*c.d);
    return {
      ...structuredClone(c),time,road,
      position:[road.x+road.rx*c.d,road.y+road.bank*c.d,road.z+road.rz*c.d],
      velocity:[road.tx*u+road.rx*c.ddot,road.grade*c.sdot+road.bank*c.ddot,road.tz*u+road.rz*c.ddot],
      acceleration:{forward:c.ax,right:c.ay},
      aero:{drag:c.drag,downforce:c.downforce,frontBalance:c.frontBalance,active:c.activeAero},
    };
  }
  // A development checkpoint contains all dynamic inputs to the next tick,
  // including driver RNG state and the lap-delta timing tape.
  function save(){
    return structuredClone({time,clock,gate,closeCooldown,cars,stats,events,history:timing.stamps,
      difficulty:sim.difficulty,assists,length:L});
  }
  function restore(frame){
    if(frame.length!==L||frame.cars.length!==22)throw new TypeError('Incompatible race checkpoint');
    const copy=structuredClone(frame);
    time=copy.time;clock=copy.clock;gate=copy.gate;closeCooldown=copy.closeCooldown;
    sim.difficulty=copy.difficulty;Object.assign(assists,copy.assists);
    Object.assign(stats,copy.stats);timing.stamps.set(copy.history);
    events.length=0;for(const e of copy.events)events.push(e);
    for(let i=0;i<cars.length;i++){
      cars[i]=ordered[i]=copy.cars[i];
      roads[i]=track.sample(cars[i].s);
    }
    ordered.sort(rank);
    return sim;
  }
  function classify(count) {
    ordered.sort(rank);
    for(let i=0;i<ordered.length;i++){
      const c=ordered[i],prev=ordered[i-1],next=ordered[i+1],pos=i+1;
      if(count&&c.pos!==pos&&!c._classified) {
        const gained=pos<c.pos;
        emit(gained?'overtake':'lost',c,{other:(gained?next:prev)?.id,pos});
        if(c===cars[PLAYER]&&gained)stats.overtakes+=c.pos-pos;
      }
      c.pos=pos;
      c.gapAhead=prev?timing.gap(prev,c,time):0;
      if(prev)prev.gapBehind=c.gapAhead;
      if(!next)c.gapBehind=0;
    }
  }
  function record(dt) {
    const p=cars[PLAYER],elapsed=time-HANDOFF,finished=p.finish!==null;
    for(const c of cars) {
      if(c.oldS<L&&c.s>=L){
        c.lap=2;c.harvest=0;emit('lap',c,{lap:2,lapTime:crossing(c,L,elapsed,dt)});
      }
      if(c.finish===null&&c.oldS<2*L&&c.s>=2*L){
        c.finish=crossing(c,2*L,elapsed,dt);c.finishLap=2;c.flag='chequered';
      }
    }
    classify(true);
    for(const c of cars) if(c.finish!==null && c.finish>elapsed-dt-1e-9&&!c._classified){
      c._classified=true;emit('finish',c,{pos:c.pos,finish:c.finish});
    }
    if(finished)return;
    const lap=p.lap-1;
    if(gate<6){
      const marker=gates[gate%3]+(gate>=3?L:0);
      if(p.s>=marker){
        const t=crossing(p,marker,elapsed,dt);
        stats.sectors[gate>=3?1:0][gate%3]=t-clock;
        if(gate%3===2){
          stats.laps.push(t-(stats.laps[0]||0));stats.fastest=min(...stats.laps);
        }
        gate++;clock=t;
      }
    }
    if(lap&&stats.laps[0]){
      const stamp=timing.at(p,p.s-L,time);
      if(stamp!==null)p.delta=time-stamp-stats.laps[0];
    }
    const trap=sim.speedTrap+lap*L;
    if(p.oldS<trap&&p.s>=trap)emit('speed-trap',p,{lap:p.lap,speed:p.v});
    stats.position=p.pos;stats.damage=p.damage;stats.total=p.finish??elapsed;
    stats.maxSpeed=max(stats.maxSpeed,p.v);stats.maxG=max(stats.maxG,abs(p.ay)/9.81);
    if(p.finish!==null)stats.gap=p.finish-ordered[0].finish;
    closeCooldown=max(0,closeCooldown-dt);
    for(const o of cars) if(o!==p){
      const ds=abs(signedDistance(o.s-p.s,L)),dd=abs(o.d-p.d);
      if(ds>5.3&&max(o.v,p.v)>8) {
        const gap=ds/max(o.v,p.v);
        stats.closest=stats.closest?min(stats.closest,gap):gap;
      }
      if(ds<5.6 && dd<2.72 && !closeCooldown){
        emit('close',p,{other:o.id});closeCooldown=2.6;
      }
    }
  }
  function step(dt=DT,input={}){
    const intro=time<HANDOFF;
    for(let i=0;i<cars.length;i++) {
      const c=cars[i];
      c.contacts.length=0;
      if(abs(signedDistance(c.s-roads[i].s,L))>1e-5)roads[i]=track.sample(c.s);
      const manual=i===PLAYER&&!intro && (c.finish===null||time-HANDOFF-c.finish<1.5);
      drive(c,cars,L,path,roads[i],dt,manual?input:null,assists,intro,sim.difficulty);
    }
    for(let i=0;i<cars.length;i++){
      const road=roads[i];
      roads[i]=integrate(cars[i],dt,track,road,nextRoads[i]);nextRoads[i]=road;
    }
    collisions(cars,roads,L,dt,emit);
    time+=dt;if(abs(time-HANDOFF)<1e-8)time=HANDOFF;
    for(const c of cars)timing.record(c,time,dt);
    if(intro){
      classify(false);
      if(time>=HANDOFF){
        emit('control',cars[PLAYER]);control=save();
      }
    }else record(dt);
    return sim;
  }
  return reset();
}
