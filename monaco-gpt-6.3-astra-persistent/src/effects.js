import * as T from 'three';
import {noiseTexture} from './world/materials.js';
import {GRID} from './car/teams.js';
import {axes,rail,sat,socket} from './effects/surface.js';
import {rubber} from './effects/rubber.js';
import {bodies} from './effects/bodies.js';
import {display} from './effects/draw.js';

const {max,min,abs,sin}=Math;
const tireX=[-.81,.81,-.7775,.7775];
const frame=1/60;

function state(){
  return {time:-1,wing:0,impact:-1,side:0,wall:false,event:null,lastHit:-2};
}
function fracture(x){
  const q=sat((x-.3)/.67);
  return .814-.501*q*q*(3-2*q);
}

// Sampling is the only operation that deposits rubber or advances particles.
// Animated replay, pause and multi-camera filming can all draw the same instant.
export function createEffects(scene,maps={}){
  const root=new T.Group();root.name='Tires, sparks and fragments';scene.add(root);
  const noise=maps.noise||noiseTexture(96);
  let seed=0;
  function random(){
    seed=(Math.imul(seed,1664525)+1013904223)>>>0;
    return seed/4294967296;
  }
  const marks=rubber(root,noise),body=bodies(random),renderer=display(root,body,noise);
  const grid=GRID.map(state),colors=GRID.map(g=>new T.Color(g.color));
  const r={},point={},eye=new T.Vector3(),view={};
  let last=-1,ticks=0;

  function tires(c,t,dt){
    if(c.v<.66&&!c.wheelspin)return;
    const pace=sat(c.v/14);
    for(let i=0;i<4;i++){
      const w=c.wheels[i];
      if(!w)continue;
      const lock=w.lock||0,spin=sat((w.slip-.114)*1.48);
      const scrub=sat((abs(w.angle)-.047)*8.1);
      const flat=w.puncture?1:0;
      const normal=sat((w.load-65)/2310);
      const slide=max(lock,spin,scrub);
      // Mild lateral slip just burnishes the road. Sustained lock or drive
      // spin deposits a denser strip and throws hot rubber into the wake.
      const transfer=max(lock*.95,spin*.72,scrub*.387,flat*(.27+.129*sin(c.s*3.55)));
      const amount=transfer*normal*max(pace,spin);
      const was=marks.previous[c.id*4+i];
      const rubbed=amount>.009||was.t>t-1.6*dt;
      const heat=sat((w.temp-90)*.023+w.wear*.88);
      const rate=(.0036+.038*heat+slide*2.74+flat*9.4+max(0,c.kerb-.42)*1.42)*pace;
      const marble=random()<dt*rate;
      const dust=normal*sat((abs(c.d+tireX[i])-r.half+1.53)*1.4)*pace;
      const dirt=dust>.09&&random()<dt*(1.4+5.4*dust);
      const vapor=normal*max(lock*pace,spin,sat((scrub-.43)*2)*pace,flat*.33*pace);
      const puffs=vapor>.025?Math.floor(random()+dt*(13+vapor*(32+c.v*1.28))):0;
      if(!(rubbed||marble||dirt||puffs))continue;
      socket(point,r,c.s,tireX[i],i<2?1.7:-1.7);
      if(rubbed)marks.wheel(c,i,w,r,point,t,amount,dt);
      if(marble)body.fragment(point,c,r,t,i%2?1:-1,c.v*.04,colors[c.id],'rubber');
      if(dirt)body.plume(point,c,r,t,.042+.065*dust,'dust');
      if(puffs){
        const opacity=(.054+.237*vapor)*(.81+.22*heat)*(.48+.52*pace);
        for(let j=0;j<puffs;j++){
          const lag=dt*(j+random())/puffs;
          body.plume(point,c,r,t,opacity,flat?'flat':'lock',lag);
        }
      }
    }
  }

  function strike(c,g,t,dt){
    const hit=g.event;
    const active=!!hit||!!c.wall;
    const impact=hit?.impact||0;
    if(active){
      g.side=hit?.side||c.wall||c.damageSide||1;
      g.impact=t;g.wall=hit?.other===-1||!!c.wall;
      if(g.wall)marks.scuff(c,g.side,t,impact,dt,hit?.s??c.s);
    }
    const delta=g.time<0&&!hit?0:max(0,c.wing-g.wing);
    const side=g.side||c.damageSide||1;
    if(c.sparks>.006||impact>.25){
      const contact=t-g.impact<.143;
      if(contact&&g.wall)rail(point,(hit?.s??c.s)+(sin(c.yaw)*side>=0?2.3:-1.89),side,.15);
      else if(contact)socket(point,r,c.s,side*.88,delta>.027?2.38:1.3);
      else{
        const curb=c.kerb>.15;
        const across=curb?r.kerb*.862:c.roll>0?.11:-.11;
        socket(point,r,c.s,across,-1.22);
      }
      if(contact&&!g.wall)point.y+=.121;
      const energy=c.sparks*dt*60*sat(c.v/27);
      body.sparksFrom(point,c,r,t,energy,contact?side:0,impact);
    }
    if(impact>1.28||delta>.049){
      const color=colors[c.id],blow=max(impact,delta*18);
      const chipped=min(34,Math.floor(impact*.83+delta*23));
      socket(point,r,c.s,side*.811,delta>.041?2.41:-1.8);
      point.y+=.126;
      for(let i=0;i<chipped;i++)body.fragment(point,c,r,t,side,blow,color,'flake');
      // The break threshold and nonlinear fracture line match deformCar.
      const old=fracture(g.wing),split=fracture(c.wing);
      if(g.wing<.36&&c.wing>=.36)body.fragment(point,c,r,t,side,blow,color,'endplate');
      if(old-split>.042){
        const width=old-split;
        for(let k=0;k<3;k++){
          socket(point,r,c.s,side*(split+.5*width),2.583-.138*k);
          point.y+=.122+.047*k;
          body.fragment(point,c,r,t,side,blow,color,'blade',width);
        }
      }
    }
    if(hit)g.lastHit=hit.time;
    g.wing=c.wing;g.event=null;g.time=t;
  }

  function sample(sim){
    const t=sim.time;
    if(last>=0&&(t<last-1e-6||t>last+.255))reset();
    if(last>=0&&t<=last+1e-6)return;
    const dt=last<0?frame:t-last;
    if(last>=0){
      const n=max(1,Math.ceil(dt/frame-1e-5));
      for(let i=1;i<=n;i++)body.step(last+i*dt/n,dt/n);
    }
    const events=sim.events||[];
    for(let i=events.length-1;i>=0;i--){
      const e=events[i];
      if(e.time<t-dt-1e-5)break;
      if(e.type!=='contact'||e.time>t+1e-5)continue;
      const g=grid[e.id];
      if(g&&e.time>g.lastHit+1e-5&&(!g.event||g.event.impact<e.impact))g.event=e;
    }
    for(const c of sim.cars){
      const g=grid[c.id];
      // Stable independent streams per sample and driver. A camera cut or
      // dropped drawing frame has no influence on later emission patterns.
      seed=(Math.imul(Math.round(t*120)+57,2246822519)^Math.imul(c.id+1,3266489917))>>>0;
      axes(r,c);
      tires(c,t,dt);strike(c,g,t,dt);
    }
    last=t;ticks++;
  }

  function update({time,sim,camera,quality=1}){
    const t=time??sim?.time??last;
    const offset=last<0?0:max(0,min(frame,t-last));
    if(camera)eye.copy(camera.position);
    const hero=sim?.player;
    let vx=0,vz=0;
    if(hero&&camera){
      const p=axes(view,hero);
      const distance=(eye.x-p.ox)**2+(eye.z-p.oz)**2+(eye.y-p.y)**2;
      // A car-mounted shutter sees the glowing trail run away from the
      // floor. From trackside the same fragments travel down the straight.
      if(distance<105){vx=hero.v*p.ax;vz=hero.v*p.az;}
    }
    marks.update(t);
    renderer.update(eye,t,offset,max(.6,quality),vx,vz);
  }
  function reset(){
    last=-1;ticks=0;marks.reset();body.reset();
    for(const g of grid)Object.assign(g,state());
    renderer.update(eye,0,0,1,0,0);
  }
  function dispose(){
    scene.remove(root);
    for(const m of root.children){m.geometry.dispose();m.material.dispose();m.dispose?.();}
    if(noise!==maps.noise)noise.dispose();
  }
  function inspect(){
    const stats={ticks,time:last,marks:marks.count,tireStrips:marks.tires,barrierStrips:marks.scuffs,
      visible:{...renderer.visible},emitted:{}};
    for(const key of ['smoke','sparks','fragments','grains']){
      stats[key]=body[key].count;stats.emitted[key]=body[key].total;
    }
    return stats;
  }
  // The camera, textures and renderer stay live. These copies include only
  // emitter history, fixed-step ballistic state and changes to track marks.
  const pools=[body.smoke,body.sparks,body.fragments,body.grains];
  function checkpoint(prior){
    return {time:last,ticks,grid:grid.map(g=>({...g})),marks:marks.checkpoint(prior?.marks,last),
      pools:pools.map(p=>p.checkpoint())};
  }
  function restore(snap){
    last=snap.time;ticks=snap.ticks;
    for(let i=0;i<grid.length;i++)Object.assign(grid[i],snap.grid[i]);
    marks.restore(snap.marks);
    for(let i=0;i<pools.length;i++)pools[i].restore(snap.pools[i]);
  }
  return {root,sample,update,reset,checkpoint,restore,dispose,inspect};
}
