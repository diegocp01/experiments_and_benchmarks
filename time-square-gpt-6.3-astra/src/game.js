import {carBounds,truckBounds,TAXI_OFFSET} from './vehicle-bounds.js';
// World axes: +Y is up, and the block runs toward -Z. Distances in metres.
export const TIME = 60, SPEED = 5.55, GRAVITY = 21, IMPULSE = 10.52;
export const STILL = 18, REVEAL = 2;
const JUMP_GRACE=.155;
export const clamp = (x,a,b) => Math.min(b,Math.max(a,x));
export const mix = (a,b,t) => a+(b-a)*t;
const defaults = {cab:[2.55,3.90,1.85],bus:[3.2,8.4,3.15],van:[2.85,4.7,2.52],
  rail:[3.15,3.20,0],roof:[8,8,21],sign:[1.55,8.95,3.24]};
export function course(){
  const layout=[];
  function add(kind,x,s,y=defaults[kind][2]){
    const [w,d]=defaults[kind];
    const id=layout.length;
    const body=kind==='cab'?carBounds(true,TAXI_OFFSET):
      kind==='bus'||kind==='van'?truckBounds(w,d):null;
    layout.push({id,kind,x,z:-s,w,d,y,baseY:y,baseX:x,next:id+1,age:-1,body});
  }
  add('cab',0,0); add('cab',0,7.48); add('bus',-1.1,15.1);
  layout[0].d=3.1;layout[1].d=3.18;
  add('cab',-2.6,23.5); add('cab',-1,29.95); add('van',.25,36.5);
  add('bus',0,45); add('cab',-3.85,52.65); add('cab',-5.5,58.7);
  add('van',-3.75,64.55); add('bus',0,69.8); add('van',2.35,78.6);
  add('cab',5,85.1); add('cab',7.9,91.45); add('bus',9.8,99.55);
  for(let i=0; i<11; i++) add('rail',i%2===0?11.68:8.35,107.05+i*2.67,4.65+i*1.48);
  add('roof',11,139.05); // starts at 135.05
  layout.at(-1).next=null;
  add('sign',1.92,57.4); layout.at(-1).next=10;
  return layout;
}
export const FORK=6,STAIRS=15,GOAL=26,CUT=27;
export function inside(p,x,z,r=0) {
  return Math.abs(p.x-x) <= p.w*.5+r && Math.abs(p.z-z) <= p.d*.5+r;
}
export function newGame(emit=()=>{}) {
  const g={emit,platforms:course()};
  reset(g);
  return g;
}
export function reset(g) {
  Object.assign(g,{mode:'ready',time:0,winTime:-1,deadTime:0,x:0,y:1.85,z:.66,
    vx:0,vy:0,vz:0,standing:0,last:0,aim:1,shortcut:false,jumps:0,land:0,
    coyote:JUMP_GRACE,buffer:0,air:0,reason:'',progress:0,magnet:null,
    intro:0,heat:0});
  for(const p of g.platforms){p.x=p.baseX;p.y=p.previousY=p.baseY;p.age=-1;p.crossed=-Infinity}
  g.emit('reset');
}
export function jump(g){if(g.mode==='playing')g.buffer=JUMP_GRACE}
function fail(g,reason){
  g.mode='dead'; g.reason=reason; g.emit('fail');
}
const signX=(p,t)=>p.baseX+.36*Math.sin(t*1.49);
function stepPlatforms(g,dt) {
  for(const p of g.platforms){
    p.previousY=p.y;
    if(p.kind==='sign')p.x=signX(p,g.time);
    if(p.age<0||p.kind==='roof')continue;
    p.age+=dt;
    const steel=p.kind==='rail'||p.kind==='sign';
    const decay=Math.max(p.age-(steel?3.95:p.kind==='bus'?5.65:3.65),0);
    p.y=p.baseY-(steel?.011:.058)*p.age-(steel?0:.19*(1-Math.exp(-p.age*2.7))) - 2.6*decay*decay;
  }
}
// Predict a ballistic landing and help with near misses only. The player keeps air control.
function catchEdge(g,p,dx,dz) {
  if(!p||p.y<=.15)return null;
  const disc=g.vy*g.vy-2*GRAVITY*(p.y-g.y);
  if(disc<0)return null;
  const eta=(g.vy+Math.sqrt(disc))/GRAVITY;
  const x=g.x+g.vx*eta,z=g.z+g.vz*eta;
  const narrow=p.id===CUT;
  // A diagonal from the back of a taxi spends part of its range moving sideways.
  const slack=narrow?.36:g.last===0?1.70:p.kind==='bus'?1.55:p.kind==='rail'?1.5:1.15;
  if(!inside(p,x,z,slack) || dx*(p.x-g.x)+dz*(p.z-g.z)<1)return null;
  const margin=narrow?.18:p.kind==='rail'?.84:.48;
  const center=narrow?signX(p,g.time+eta):p.x;
  return {eta,x:clamp(x,center-p.w/2+margin,center+p.w/2-margin),
    z:clamp(z,p.z-p.d/2+margin,p.z+p.d/2-margin),dx,dz};
}

// The extended boot can touch a corner even when the hips are still
// outside it. Sweep against the moving roof, not the end-of-tick position.
function vehicleContact(g,p,oldX,oldY,oldZ){
  const before=oldY-p.previousY,after=g.y-p.y;
  if(after>0||after>before)return false;
  if(before>=0)p.crossed=g.time;
  // Allow a toe to clear the lip just after the hips descend past it.
  // Require a real crossing from above, never an approach through a wall.
  if(g.time-p.crossed>.05||after<-.28&&before<0)return false;
  const t=before>0?before/(before-after):0;
  const {width,front,rear}=p.body,reach=.46;
  const touches=(x,z)=>Math.abs(x-p.x)<=Math.max(width/2+reach,p.w/2+.26)
    && z-p.z>=front-reach && z-p.z<=rear+reach;
  return touches(mix(oldX,g.x,t),mix(oldZ,g.z,t))||touches(g.x,g.z);
}

function plantFeet(g,p){
  const x=g.x-p.x,z=g.z-p.z,w=p.w/2,d=p.d/2;
  if(Math.abs(x)>w-.28&&x*g.vx>0)g.vx=0;
  if(Math.abs(z)>d-.28&&z*g.vz>0)g.vz=0;
  g.x=p.x+clamp(x,-w+.14,w-.14);
  g.z=p.z+clamp(z,-d+.14,d-.14);
}

function land(g,hit){
  if(hit.body)plantFeet(g,hit);
  g.emit('land',-g.vy);
  g.standing=hit.id;g.y=hit.y;g.vy=0;g.land=1;
  g.coyote=JUMP_GRACE;g.magnet=null;
  g.last=hit.id;g.aim=hit.next;
  if(hit.kind==='rail'){g.vx*=.15;g.vz*=.15}
  if(g.time>0&&hit.age<0)hit.age=0;
  if(hit.id===CUT&&!g.shortcut){g.shortcut=true;g.emit('shortcut')}
  if(hit.id===GOAL){
    g.winTime=0;g.mode='won';g.vx=g.vz=0;g.progress=1;g.emit('win');
  }
}

export function advance(g,dt,dx,dz) {
  if(g.mode==='won'){g.winTime+=dt;g.land=Math.max(0,g.land-dt*4);return}
  if(g.mode==='dead'){g.deadTime+=dt;return}
  const input=Math.hypot(dx,dz);
  if(g.mode==='ready'){
    const prev=g.intro;
    g.intro+=dt;
    if(prev<STILL && g.intro>=STILL-1e-8){
      g.intro=Math.max(STILL,g.intro);g.emit('rumble');
    }
    if(g.intro>=STILL+REVEAL-1e-8){
      g.intro=STILL+REVEAL;g.mode='playing';
    }
    g.heat=clamp((g.intro-STILL)/REVEAL,0,1);
    // Consume the whole transition tick. A held key must never start a run.
    return;
  }
  // The eruption is automatic. The escape clock and platform decay wait
  // for the player to deliberately leave a safe position after the reveal.
  if(g.mode==='playing'&&(g.time>0||g.standing!=null)){
    if(g.time===0){
      if(input<.05&&g.buffer<=0){
        g.land=Math.max(0,g.land-dt*3.8);g.vx=g.vz=0;return;
      }
      g.platforms[g.standing].age=0;g.emit('run');
    }
    g.time+=dt;
    if(g.time>=TIME){g.time=TIME;fail(g,'Time ran out');return}
  }
  const under=g.platforms[g.standing],oldX=under?.x;
  stepPlatforms(g,dt);
  g.land=Math.max(0,g.land-dt*3.8);
  if(under){
    g.x+=under.x-oldX;
    g.y=under.y;g.coyote=JUMP_GRACE;
    if(under.age>4.65&&under.kind==='rail'){fail(g,'The escape collapsed');return}
  } else g.coyote=Math.max(0,g.coyote-dt);
  if(g.last===FORK)g.aim=(g.x>.35 || (dx>.29&&g.x>-.28))?CUT:7;
  if(input>1){dx/=input;dz/=input}
  const target=g.platforms[g.aim];
  if(g.buffer>0&&g.coyote>0&&(g.time===0||g.y>.12)){
    g.coyote=0;g.buffer=0;g.standing=null;g.land=0;
    g.air=0;g.vy=IMPULSE;g.jumps++;
    const launch=g.last===0&&g.y>.12;
    if(launch&&input<=.2)dz=-1;
    if(input>.2||launch){
      g.vx=dx*SPEED;g.vz=dz*SPEED;
      g.magnet=catchEdge(g,target,dx,dz);
    }
    g.emit('jump');
  }
  g.buffer=Math.max(0,g.buffer-dt);
  const grounded=g.standing!=null;
  let tx=dx*SPEED,tz=dz*SPEED;
  if(!grounded){
    g.air+=dt;
    if(g.magnet){
      const m=g.magnet;
      const left=Math.max(.065,m.eta-g.air+dt);
      if((dx*m.dx+dz*m.dz)<.34 && input>.15)g.magnet=null;
      else{
        tx=clamp((m.x-g.x)/left,-7.1,7.1);
        tz=clamp((m.z-g.z)/left,-7.1,7.1);
      }
    }
  }
  if(grounded&&g.land>.31){
    // A short landing brake gives thumbs time to reverse on the switchbacks.
    const power=under.kind==='rail'?.17:.61;
    tx*=power;tz*=power;
  }
  const rate=grounded?23:g.magnet?18:input>.1?8:3.65;
  const smooth=1-Math.exp(-rate*dt);
  g.vx=mix(g.vx,tx,smooth);g.vz=mix(g.vz,tz,smooth);
  const oldXPos=g.x,oldZPos=g.z;
  g.x+=g.vx*dt;g.z+=g.vz*dt;
  const oldY=g.y;
  // Brace against outward momentum during the landing pose. Inward
  // movement, running along the edge and another jump remain immediate.
  if(grounded&&under.body&&g.land>.16)plantFeet(g,under);
  if(grounded&&!inside(under,g.x,g.z,.16)){
    g.standing=null;g.air=0;
  }
  if(g.standing==null){
    g.y+=g.vy*dt-.5*GRAVITY*dt*dt;
    g.vy-=GRAVITY*dt;
    if(g.vy<=0){
      let hit=null;
      for(const p of g.platforms){
        // The landing margin is wider than the takeoff margin. Don't
        // repeatedly re-land just outside a roof after walking off it.
        if(p.id===g.last&&g.coyote>0)continue;
        if(p.y<.15)continue;
        if(p.body){
          if(!vehicleContact(g,p,oldXPos,oldY,oldZPos))continue;
        }else if(p.y>oldY+.015||p.y<g.y-.001||!inside(p,g.x,g.z,p.kind==='sign'?.1:.26))continue;
        if(!hit||p.y>hit.y)hit=p;
      }
      if(hit)land(g,hit);
    }
  }
  if(g.mode==='won')return;
  g.progress=clamp(-g.z/135.05,0,.998);
  if(g.time>0&&(g.y<.16 || (g.y<g.platforms[g.last].baseY-4.6 && g.vy<0)))
    fail(g,g.y<.16?'Into the lava':'Missed the landing');
}
