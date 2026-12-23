// Forward simulation runs at 120 Hz. Rendering can use any time between the
// 60 Hz recorded poses. This is a presentation record, independent of the
// simulation checkpoints that contain solver state, AI decisions and RNGs.
import {HANDOFF,PLAYER} from '../sim.js';
import {MASS} from '../sim/path.js';

export const FPS=60;
const PAGE=128,HEADER=176,CAR=292,WHEEL=40,EPS=1e-7;
const {abs,min,max,round,floor,PI}=Math;
const tau=2*PI;
const flags=['green','yellow','blue','chequered'];
const states=['race','driver','avoid','attack-right','attack-left','yield','defend','slipstream','correcting','alongside','follow','yellow'];
const sat=x=>min(65535,max(0,round(x)));
const unit=x=>sat(x*65535);
const signed=x=>sat(x+32768);
const mix=(a,b,t)=>a+(b-a)*t;
const bound=(n,a,b)=>min(b,max(a,n));

function page(stride){
  const buffer=new ArrayBuffer(PAGE*stride);
  return {f:new Float32Array(buffer),u:new Uint16Array(buffer),b:new Uint8Array(buffer),
    d:new Float64Array(buffer),n:new Uint32Array(buffer)};
}

// One aligned 292-byte record per chassis, including four wheel patches.
// Unwrapped station, wheel phase, force transients and visible slip retain
// floating precision. Bounded quantities use fixed-point physical units.
function writeCar({f,u,b},offset,c){
  const j=offset>>2,k=offset>>1;
  f[j]=c.s;f[j+1]=c.d;f[j+2]=c.yaw;f[j+3]=c.v;
  f[j+4]=c.sparks;f[j+5]=c.kerb;f[j+6]=c.wing;
  f[j+7]=c.gapAhead;f[j+8]=c.gapBehind;f[j+9]=c.delta;
  f[j+10]=c.sdot;f[j+11]=c.ddot;
  u[k+24]=signed(c.roll*300000);u[k+25]=signed(c.pitch*300000);
  u[k+26]=signed(c.ride*300000);u[k+27]=signed(c.steer*48000);
  u[k+28]=unit(c.throttle);u[k+29]=unit(c.brake);u[k+30]=unit(c.battery);u[k+31]=unit(c.deploy);
  u[k+32]=unit(c.damage);u[k+33]=unit(c.suspension);u[k+34]=unit(c.body);u[k+35]=unit(c.activeAero);
  u[k+36]=sat(c.drag*4);u[k+37]=sat(c.downforce);u[k+38]=unit(c.frontBalance);
  u[k+39]=unit(c.draft);u[k+40]=unit(c.dirty);u[k+41]=unit(c.scrub);u[k+42]=unit(c.impact);
  u[k+43]=unit(c.lock);u[k+44]=unit(c.wheelspin);u[k+45]=sat(c.regen/8);
  u[k+46]=sat(c.fuel*10000);u[k+47]=sat(c.overlap*6400);u[k+48]=signed(c.yawRate*1024);
  u[k+49]=signed(c.vz*220);u[k+50]=signed(c.ax*200);u[k+51]=signed(c.ay*200);
  u[k+52]=signed(c.longLoad*200);u[k+53]=signed(c.latLoad*200);
  u[k+54]=sat(c.shiftCut*10000);u[k+55]=sat(c.gearDelay*10000);
  u[k+56]=sat(c.wallTimer*10000);u[k+57]=sat(c.sideContact*10000);
  u[k+58]=unit(c.brakeBias);u[k+59]=sat(c.rpm*4);
  f[j+30]=c.harvest;
  b[offset+124]=c.gear;b[offset+125]=c.pos;b[offset+126]=c.lap;
  b[offset+127]=c.brakeLights | c.deploying<<1 | c.boost<<2 | (c.damageSide<0)<<3
    | flags.indexOf(c.flag)<<4 | (c.wall+1)<<6;
  b[offset+128]=c.alongside+1;b[offset+129]=states.indexOf(c.ai.state);
  let mask=0;
  for(let a=0;a<4;a++){
    const w=c.wheels[a],o=offset+132+a*WHEEL,r=o>>2,s=o>>1;
    f[r]=w.spin;f[r+1]=w.slip;f[r+2]=w.angle;
    u[s+6]=sat(w.omega*80);u[s+7]=signed(w.steer*42000);
    u[s+8]=signed(w.travel*200000);u[s+9]=sat(w.temp*100);
    u[s+10]=sat(w.brakeTemp*16);u[s+11]=unit(w.wear);
    u[s+12]=unit(w.lock);u[s+13]=unit(w.damage);u[s+14]=sat(w.load*2);
    u[s+15]=signed(w.ground*200000);u[s+16]=sat(w.radius*100000);
    u[s+17]=signed(w.compression*200000);u[s+18]=signed(w.fx);u[s+19]=signed(w.fy);
    mask|=w.puncture<<a | w.contact<<(a+4);
  }
  b[offset+130]=mask;
}

function readCar({f,u,b},offset,c){
  const j=offset>>2,k=offset>>1;
  c.s=f[j];c.d=f[j+1];c.yaw=f[j+2];c.v=f[j+3];
  c.sparks=f[j+4];c.kerb=f[j+5];c.wing=f[j+6];
  c.gapAhead=f[j+7];c.gapBehind=f[j+8];c.delta=f[j+9];
  c.sdot=f[j+10];c.ddot=f[j+11];c.oldS=c.s-c.sdot/120;
  c.roll=(u[k+24]-32768)/300000;c.pitch=(u[k+25]-32768)/300000;
  c.ride=(u[k+26]-32768)/300000;c.steer=(u[k+27]-32768)/48000;
  c.throttle=u[k+28]/65535;c.brake=u[k+29]/65535;c.battery=u[k+30]/65535;c.deploy=u[k+31]/65535;
  c.damage=u[k+32]/65535;c.suspension=u[k+33]/65535;c.body=u[k+34]/65535;c.activeAero=u[k+35]/65535;
  c.drag=u[k+36]/4;c.downforce=u[k+37];c.frontBalance=u[k+38]/65535;
  c.draft=u[k+39]/65535;c.dirty=u[k+40]/65535;c.scrub=u[k+41]/65535;c.impact=u[k+42]/65535;
  c.lock=u[k+43]/65535;c.wheelspin=u[k+44]/65535;c.regen=u[k+45]*8;
  c.fuel=u[k+46]/10000;c.overlap=u[k+47]/6400;c.yawRate=(u[k+48]-32768)/1024;
  c.vz=(u[k+49]-32768)/220;c.ax=(u[k+50]-32768)/200;c.ay=(u[k+51]-32768)/200;
  c.longLoad=(u[k+52]-32768)/200;c.latLoad=(u[k+53]-32768)/200;
  c.shiftCut=u[k+54]/10000;c.gearDelay=u[k+55]/10000;
  c.wallTimer=u[k+56]/10000;c.sideContact=u[k+57]/10000;
  c.brakeBias=u[k+58]/65535;c.rpm=u[k+59]/4;
  c.harvest=f[j+30];c.forceX=c.ax*(MASS+c.fuel);c.forceY=c.ay*(MASS+c.fuel);
  c.gear=b[offset+124];c.pos=b[offset+125];c.lap=b[offset+126];
  const bits=b[offset+127];
  c.brakeLights=!!(bits&1);c.deploying=!!(bits&2);c.boost=!!(bits&4);c.damageSide=bits&8?-1:1;
  c.flag=flags[bits>>4&3];c.wall=(bits>>6)-1;
  c.alongside=b[offset+128]-1;c.ai.state=states[b[offset+129]]||'race';
  const mask=b[offset+130];
  for(let a=0;a<4;a++){
    const w=c.wheels[a],o=offset+132+a*WHEEL,r=o>>2,s=o>>1;
    w.spin=f[r];w.slip=f[r+1];w.angle=f[r+2];
    w.omega=u[s+6]/80;w.steer=(u[s+7]-32768)/42000;
    w.travel=(u[s+8]-32768)/200000;w.temp=u[s+9]/100;
    w.brakeTemp=u[s+10]/16;w.wear=u[s+11]/65535;
    w.lock=u[s+12]/65535;w.damage=u[s+13]/65535;w.load=u[s+14]/2;
    w.ground=(u[s+15]-32768)/200000;w.radius=u[s+16]/100000;
    w.compression=(u[s+17]-32768)/200000;w.fx=u[s+18]-32768;w.fy=u[s+19]-32768;
    w.puncture=!!(mask&1<<a);w.contact=!!(mask&1<<(a+4));
  }
}

// Interpolate station and wheel phase before applying world transforms.
// A secant limit prevents a large contact impulse from overshooting a wall.
function hermite(x,y,a,b,t){
  const delta=y-x;
  if(abs(delta)<1e-8)return x;
  const u=bound(a/(FPS*delta),0,2),v=bound(b/(FPS*delta),0,2);
  return x+delta*(t+t*(1-t)*((1-t)*(u-1)+t*(1-v)));
}
const poseValues='v steer throttle brake rpm battery deploy ax ay roll pitch ride gapAhead gapBehind delta brakeBias vz yawRate shiftCut gearDelay activeAero drag downforce frontBalance draft dirty scrub kerb sparks wallTimer sideContact longLoad latLoad fuel harvest regen oldS sdot ddot lock wheelspin forceX forceY overlap'.split(' ');
const patchValues='omega steer travel temp brakeTemp wear lock load ground radius compression fx fy slip angle'.split(' ');
function blend(c,q,t){
  c.s=hermite(c.s,q.s,c.sdot,q.sdot,t);c.d=hermite(c.d,q.d,c.ddot,q.ddot,t);
  let turn=q.yaw-c.yaw;
  if(abs(turn)>PI)turn+=turn<0?tau:-tau;
  c.yaw+=turn*t;
  if(abs(c.yaw)>PI)c.yaw+=c.yaw<0?tau:-tau;
  for(const key of poseValues)c[key]=mix(c[key],q[key],t);
  for(let i=0;i<4;i++){
    const w=c.wheels[i],z=q.wheels[i];
    w.spin=hermite(w.spin,z.spin,w.omega,z.omega,t);
    for(const key of patchValues)w[key]=mix(w[key],z[key],t);
  }
}

function writeInput({f,b},offset,keys){
  const j=offset>>2;
  f[j]=keys.steer||0;f[j+1]=keys.throttle||0;f[j+2]=keys.brake||0;
  b[offset+12]=keys.boost | keys.rear<<1 | keys.fast<<2;
  b[offset+13]=1+(keys.shift||0);b[offset+14]=1+(keys.vertical||0);
}
function readInput({f,b},offset,keys){
  const j=offset>>2;
  keys.steer=f[j];keys.throttle=f[j+1];keys.brake=f[j+2];
  const bits=b[offset+12];
  keys.boost=!!(bits&1);keys.rear=!!(bits&2);keys.fast=!!(bits&4);
  keys.shift=b[offset+13]-1;keys.vertical=b[offset+14]-1;
}
function writeHeader(row,off,sim,keys,odd){
  const {d,n,b,u,f}=row,j=off>>3,{stats:s,assists:a}=sim;
  d[j]=sim.time;d[j+1]=s.total;d[j+2]=s.fastest;d[j+3]=s.maxSpeed;d[j+4]=s.closest;
  d[j+5]=s.maxG;d[j+6]=s.damage;d[j+7]=s.gap;
  d[j+8]=s.laps[0]||0;d[j+9]=s.laps[1]||0;
  for(let i=0;i<6;i++)d[j+10+i]=s.sectors[i>=3?1:0][i%3];
  n[(off+128)>>2]=sim.events.length;u[(off+132)>>1]=s.overtakes;b[off+134]=s.position;
  b[off+135]=a.auto | a.traction<<1 | a.brake<<2 | a.steering<<3;
  f[(off+136)>>2]=sim.difficulty;
  writeInput(row,off+144,odd||keys);writeInput(row,off+160,keys);
}
function readHeader({d,b,f,u},off,out){
  const j=off>>3,{stats:s,assists:a}=out;
  s.total=d[j+1];s.fastest=d[j+2];s.maxSpeed=d[j+3];s.closest=d[j+4];
  s.maxG=d[j+5];s.damage=d[j+6];s.gap=d[j+7];
  s.laps.length=d[j+9]?2:d[j+8]?1:0;
  for(let i=0;i<s.laps.length;i++)s.laps[i]=d[j+8+i];
  for(let i=0;i<6;i++)s.sectors[i>=3?1:0][i%3]=d[j+10+i];
  s.overtakes=u[(off+132)>>1];s.position=b[off+134];
  const bits=b[off+135];
  a.auto=!!(bits&1);a.traction=!!(bits&2);a.brake=!!(bits&4);a.steering=!!(bits&8);
  out.difficulty=f[(off+136)>>2];
}

function view(sim){
  const cars=sim.cars.map(c=>{
    const {id,number,name,team,color,accent,skill,aggression,precision,risk,reaction,openingEnergy}=c;
    return {id,number,name,team,color,accent,skill,aggression,precision,risk,reaction,openingEnergy,
      ai:{state:c.ai.state},wheels:c.wheels.map(w=>({camber:w.camber})),contacts:[]};
  });
  return {cars,player:cars[PLAYER],order:cars.slice(),time:0,running:false,flag:'green',events:[],
    eventCursor:0,keys:{},assists:{},stats:{laps:[],sectors:[[0,0,0],[0,0,0]]},
    track:sim.track,path:sim.path,line:sim.line,target:sim.target,speedTrap:sim.speedTrap,gates:sim.gates};
}

const noInput={};
function storeInput(dst,x){
  dst.steer=x.steer;dst.throttle=x.throttle;dst.brake=x.brake;dst.boost=x.boost;
  dst.shift=x.shift;dst.vertical=x.vertical;dst.rear=x.rear;dst.fast=x.fast;
}
const eventTime=e=>e.type==='finish'?HANDOFF+e.finish:
  e.type==='contact'||e.type==='damage'?e.time+1/120:e.time;

export function createTape(sim){
  const count=sim.cars.length,stride=Math.ceil((HEADER+count*CAR)/8)*8;
  const pages=[],events=[],finishes=[],contacts=new Map();
  const play=view(sim),iteration=view(sim),next=view(sim),odd={};
  let start=0,frames=0,pending=false,sideBytes=0;
  const end=()=>start+(frames-1)/FPS;
  const index=time=>bound(floor((time-start)*FPS+EPS),0,frames-1);
  const row=i=>pages[i>>>7];
  const offset=i=>(i&(PAGE-1))*stride;
  const eventCount=(data,off)=>data.n[(off+128)>>2];

  function append(live,keys){
    const i=frames++,p=i>>>7,off=offset(i);
    const data=pages[p]||(pages[p]=page(stride));
    writeHeader(data,off,live,keys,pending?odd:null);
    pending=false;
    while(events.length<live.events.length){
      const e={...live.events[events.length]};
      events.push(e);sideBytes+=128;
    }
    for(let j=0;j<count;j++){
      const c=live.cars[j];
      writeCar(data,off+HEADER+CAR*j,c);
      if(c.finish!==null)finishes[j]=c.finish;
      if(c.contacts.length){
        // Persistent wall rubbing is sparse in a normal race. Keep the
        // actual hit geometry for diagnostics and contact-sensitive guides.
        contacts.set(i*count+j,c.contacts.map(x=>({...x})));
        sideBytes+=48+72*c.contacts.length;
      }
    }
  }
  function reset(live=sim,keys=noInput){
    if(live.cars.length!==count)throw new RangeError('Grid changed during recording');
    start=live.time;frames=sideBytes=0;pending=false;
    events.length=0;finishes.fill(null);contacts.clear();
    play.eventCursor=iteration.eventCursor=play.events.length=iteration.events.length=0;
    pages.length=min(pages.length,1);
    append(live,keys);return tape;
  }
  function record(live=sim,keys=noInput){
    const tick=round((live.time-start)*120),diff=tick-(frames-1)*2;
    if(diff<0||diff>2||live.events.length<events.length){reset(live,keys);return true;}
    if(!diff)return false;
    if(diff===1){storeInput(odd,keys);pending=true;return false;}
    append(live,keys);return true;
  }

  function sample(i,out,t=0){
    const data=row(i),off=offset(i),time=start+(i+t)/FPS;
    const after=t?row(i+1):null,afterOff=offset(i+1);
    out.time=time;out.running=time>=HANDOFF-EPS;
    readHeader(data,off,out);
    if(t>=.5-EPS)readInput(after,afterOff+144,out.keys);
    else readInput(data,off+160,out.keys);
    const n=eventCount(data,off);
    // Simultaneous finishers are emitted in car order. A car later in that
    // list can lead by milliseconds. Partial frames may therefore contain
    // a non-contiguous subset of the events in the next 60 Hz frame.
    out.events.length=min(n,out.eventCursor);
    while(out.events.length<n)out.events.push(events[out.events.length]);
    out.eventCursor=n;
    if(t){
      const m=eventCount(after,afterOff);
      for(let j=n;j<m;j++)if(eventTime(events[j])<=time+EPS)out.events.push(events[j]);
    }
    for(let j=0;j<count;j++){
      const c=out.cars[j],base=HEADER+CAR*j;
      readCar(data,off+base,c);
      c.contacts.length=0;
      if(contacts.size){
        const hits=contacts.get(i*count+j);
        if(hits)for(const h of hits)c.contacts.push(h);
      }
      if(t){
        const q=next.cars[j];
        readCar(after,afterOff+base,q);
        blend(c,q,t);
        // Damage is irreversible. It must never seep backward through
        // interpolation into a pristine frame approaching a crash.
        if(q.impact<c.impact)c.impact=mix(c.impact,q.impact,t);
      }
      c.finish=finishes[j]!=null&&time+EPS>=HANDOFF+finishes[j]?finishes[j]:null;
      c.finishLap=c.finish===null?0:2;
      if(c.finish!==null)c.flag='chequered';
      out.order[c.pos-1]=c;
    }
    for(let k=n;k<out.events.length;k++){
      const e=out.events[k],c=out.cars[e.id];
      if(e.type==='contact'||e.type==='damage'){
        const q=next.cars[e.id];
        c.impact=q.impact;c.wing=q.wing;c.damage=q.damage;c.suspension=q.suspension;
        c.body=q.body;c.wall=q.wall;c.damageSide=q.damageSide;
        for(let j=0;j<4;j++){
          const w=c.wheels[j],z=q.wheels[j];
          w.damage=z.damage;w.puncture=z.puncture;
        }
      }else if(e.type==='overtake'||e.type==='lost'||e.type==='finish'){
        if(e.id===PLAYER&&e.type==='overtake')out.stats.overtakes+=max(0,c.pos-e.pos);
        c.pos=e.pos;out.order[e.pos-1]=c;
      }else if(e.type==='lap')c.lap=e.lap;
    }
    if(t){
      const p=out.player;
      if(p.finish!==null)readHeader(after,afterOff,out);
      else if(out.running){
        out.stats.total=max(0,time-HANDOFF);
        out.stats.position=p.pos;out.stats.damage=p.damage;
      }
    }
    out.flag=out.player.flag;
    return out;
  }
  function seek(time){
    const x=bound((time-start)*FPS,0,frames-1),i=floor(x+EPS);
    return sample(i,play,x-i>EPS?x-i:0);
  }
  function frame(i){return sample(bound(round(i),0,frames-1),play);}
  function each(fromExclusive,toInclusive,fn){
    const first=max(0,floor((fromExclusive-start)*FPS+EPS)+1);
    const last=min(frames-1,floor((toInclusive-start)*FPS+EPS));
    for(let i=first;i<=last;i++)fn(sample(i,iteration),i);
    return max(0,last-first+1);
  }
  // Read two scalars for highlight analysis without mutating the presentation
  // view, decoding all wheels or disturbing the playback event cursor.
  function scalar(i,slot){
    i=bound(i|0,0,frames-1);
    return row(i).f[((offset(i)+HEADER+PLAYER*CAR)>>2)+slot];
  }
  const tape={record,reset,seek,frame,index,each,events,fps:FPS,
    station:i=>scalar(i,0),speed:i=>scalar(i,3),
    get frames(){return frames;},get start(){return start;},get end(){return end();},
    get duration(){return (frames-1)/FPS;},get bytes(){return pages.length*PAGE*stride+sideBytes;}};
  return reset();
}
