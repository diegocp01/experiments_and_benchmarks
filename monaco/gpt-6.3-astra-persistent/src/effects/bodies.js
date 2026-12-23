import * as T from 'three';
import {project,sat} from './surface.js';

const {max,min,sqrt,abs,cos,sin,PI,sign}=Math;
const up=new T.Vector3(0,1,0),n=new T.Vector3(),along=new T.Vector3(),right=new T.Vector3();
const delta=new T.Quaternion(),tilt=new T.Quaternion(),rotation=new T.Euler();
const road={};

// Active records stay compact. Oldest members of an overflowing burst make
// way for new ones. The simulation keeps no references to camera objects.
function pool(capacity,build){
  const items=Array.from({length:capacity},build);
  let count=0,cursor=0,total=0;
  function add(point,t,life){
    const p=items[count===capacity?(cursor++)%capacity:count++];
    total++;
    p.x=point.x;p.y=point.y;p.z=point.z;p.s=point.s;
    p.born=t;p.life=life;p.end=t+life;p.asleep=false;p.bounces=0;
    return p;
  }
  function step(t,dt,integrate){
    for(let i=count-1;i>=0;i--){
      const p=items[i];
      if(t>=p.end){items[i]=items[--count];items[count]=p;}
      else if(!p.asleep)integrate(p,dt);
    }
  }
  function reset(){count=cursor=total=0;}
  function clone(p){
    return p.q?{...p,q:p.q.clone(),spin:p.spin.clone(),color:p.color.clone()}:{...p};
  }
  function checkpoint(){
    const live=[];
    for(let i=0;i<count;i++)live.push(clone(items[i]));
    return {live,cursor,total};
  }
  function restore(snap){
    count=snap.live.length;cursor=snap.cursor;total=snap.total;
    for(let i=0;i<count;i++)items[i]=clone(snap.live[i]);
  }
  return {items,capacity,add,step,reset,checkpoint,restore,get count(){return count},get total(){return total}};
}

function free(){
  return {x:0,y:0,z:0,s:0,vx:0,vy:0,vz:0,life:0,end:0,born:0,bounces:0,asleep:false};
}
function solid(){
  return {...free(),q:new T.Quaternion(),spin:new T.Vector3(),color:new T.Color(),
    sx:0,sy:0,sz:0,mass:0,area:0,lever:0,ground:0,phase:0,shade:1};
}

function velocity(p,r,forward,lateral,lift){
  p.vx=r.ax*forward-r.az*lateral;p.vz=r.az*forward+r.ax*lateral;
  p.vy=forward*r.grade+lateral*r.bank+lift;
}

function collideRail(p,radius,bounce){
  const excess=abs(road.d)+radius-road.half;
  if(excess<=0||p.y>road.ground+3.46)return;
  const side=sign(road.d);
  p.x-=side*road.rx*excess;p.z-=side*road.rz*excess;
  const vn=(p.vx*road.rx+p.vz*road.rz)*side;
  if(vn<=0)return;
  const impulse=vn*(1+bounce)*side;
  p.vx-=road.rx*impulse;p.vz-=road.rz*impulse;
  p.vx*=.94;p.vy*=.89;p.vz*=.94;
}

function sparkMotion(p,dt){
  // Fine hot metal couples quickly to the air. A second contact is much
  // dimmer and shallower than the initial ejection under the titanium pad.
  const resistance=1/(1+dt*p.drag*sqrt(p.vx*p.vx+p.vy*p.vy+p.vz*p.vz));
  p.vx*=resistance;p.vz*=resistance;p.vy=p.vy*resistance-9.81*dt;
  p.x+=p.vx*dt;p.y+=p.vy*dt;p.z+=p.vz*dt;
  project(road,p.s,p.x,p.z);p.s=road.station;
  collideRail(p,.007,.38);
  if(p.y<=road.ground+.009){
    const plane=road.grade*(road.tx*p.vx+road.tz*p.vz)+road.bank*(road.rx*p.vx+road.rz*p.vz);
    p.y=road.ground+.009;
    p.vx*=.83;p.vz*=.83;p.vy=.83*plane+abs(p.vy-plane)*.52;
    p.bounces++;p.energy*=.74;
  }
}

function impactPlane(p,radius,dt){
  project(road,p.s,p.x,p.z);p.s=road.station;
  collideRail(p,radius,.37);
  const floor=p.ground=road.ground+.009;
  if(p.y-floor>=radius)return;
  // Resolve the actual oriented corners, then couple tangential impulse
  // back into angular velocity. The broad face finally settles on the road.
  n.set(0,1,0).applyQuaternion(p.q);
  along.set(0,0,1).applyQuaternion(p.q);
  right.set(1,0,0).applyQuaternion(p.q);
  const x=road.grade*road.tx+road.bank*road.rx,z=road.grade*road.tz+road.bank*road.rz;
  p.dx=x;p.dz=z;
  const a=n.y-n.x*x-n.z*z,b=along.y-along.x*x-along.z*z,c=right.y-right.x*x-right.z*z;
  const h=.5*(abs(a)*p.sy+abs(b)*p.sz+abs(c)*p.sx);
  if(p.y-floor>=h)return;
  p.y=floor+h;
  const vn=p.vy-x*p.vx-z*p.vz;
  if(vn<0){
    p.bounces++;
    const e=p.rubber?.43:.23;
    const normal=-(1+e)*vn/(1+x*x+z*z);
    const planar=sqrt(p.vx*p.vx+p.vz*p.vz);
    const friction=max(0,1-(normal*.56+dt*1.8)/max(.01,planar));
    p.vx=(p.vx-x*normal)*friction;p.vz=(p.vz-z*normal)*friction;
    p.vy+=normal;
    p.spin.multiplyScalar(.68);
    const impulse=min(7.4,normal*.36/max(.014,radius));
    p.spin.x+=impulse*along.y;p.spin.z-=impulse*right.y;
    if(p.bounces>2&&planar<.72&&abs(vn)<.46){
      p.vx=p.vy=p.vz=0;
      p.spin.set(0,0,0);
      n.set(-x,1,-z).normalize();tilt.setFromUnitVectors(up,n);
      p.q.setFromAxisAngle(up,p.phase).premultiply(tilt);
      p.y=floor+.5*p.sy;
      p.asleep=true;
    }
  }
}

function debrisMotion(p,dt){
  // Projected area, mass and signed plate incidence govern drag and lift.
  // Long pieces have more rotational inertia than flakes of the same weave.
  const speed=sqrt(p.vx*p.vx+p.vy*p.vy+p.vz*p.vz);
  n.set(0,1,0).applyQuaternion(p.q);
  const incidence=(n.x*p.vx+n.y*p.vy+n.z*p.vz)/max(.02,speed);
  const area=p.area*(p.rubber?.71:.105+.895*abs(incidence));
  const drag=.5*1.19*1.16*area*speed/p.mass;
  const f=1/(1+dt*drag);
  const lift=-(1-f)*incidence*speed*(p.rubber?.015:.23);
  p.vx=p.vx*f+lift*n.x;p.vz=p.vz*f+lift*n.z;
  p.vy=p.vy*f+lift*n.y-9.81*dt;
  const angular=p.spin.length();
  if(angular>.001){
    const angle=.5*dt*angular,k=sin(angle)/angular;
    delta.set(p.spin.x*k,p.spin.y*k,p.spin.z*k,cos(angle));
    p.q.premultiply(delta).normalize();
  }
  p.spin.multiplyScalar(1/(1+dt*(.34+.14*drag)));
  p.x+=p.vx*dt;p.y+=p.vy*dt;p.z+=p.vz*dt;
  impactPlane(p,p.lever,dt);
}

function puffMotion(p,dt){
  // Smoke initially follows the tire wake, then drifts in the sea breeze.
  const f=1/(1+dt*p.shear);
  const w=p.tunnel?.08:1;
  p.vx=(p.vx-.89*w)*f+.89*w;p.vz=(p.vz+.47*w)*f-.47*w;
  p.vy=(p.vy-p.buoyancy)*f+p.buoyancy;
  p.x+=p.vx*dt;p.y+=p.vy*dt;p.z+=p.vz*dt;
  project(road,p.s,p.x,p.z);p.s=road.station;
  p.ground=road.ground;p.tunnel=road.tunnel;
  p.y=max(p.y,p.ground+.036);
  collideRail(p,.12,0);
}

export function bodies(random){
  const sparks=pool(1200,free),fragments=pool(300,solid),grains=pool(512,solid),smoke=pool(530,free);
  function sparksFrom(point,c,r,t,amount,side=0,blow=0){
    const floor=!side,energy=min(1,.27+blow*.031+amount*.51);
    const number=Math.floor(amount*(floor?14:11)+min(43,blow*2.5)+random());
    for(let i=0;i<number;i++){
      const mass=random();
      const p=sparks.add(point,t,.076+(.183*mass+.125*random())*energy);
      const impulse=floor?1:side;
      const lateral=floor?(random()-.5)*7.6:-impulse*(.26+random()*min(17,1.5+blow*.93));
      const lift=floor?.18+random()**2*4.36:(random()-.23)*min(13,3.2+blow*.67);
      const forward=c.v*(.17+.45*mass+.14*random());
      velocity(p,r,forward,lateral,lift);
      const offset=(random()-.5)*(floor?.27:.14);
      p.x-=offset*r.az;p.z+=offset*r.ax;
      p.y+=floor?.016:random()*.102-.041;
      p.energy=(.71+.49*random())*energy;
      p.width=.0022+.0048*mass;
      p.drag=.023+.078*(1-mass);
      p.phase=random()*6.28;
    }
  }
  function fragment(point,c,r,t,side,speed,color,kind,span=0){
    const rubber=kind==='rubber',large=kind==='blade'||kind==='endplate';
    const p=(rubber?grains:fragments).add(point,t,rubber?4+random()*10:large?70+random()*62:16+random()*22);
    p.rubber=rubber;p.kind=kind;p.dx=p.dz=0;
    const size=rubber?.006+random()**2*.016:.017+random()**2*.103;
    p.sx=large?(kind==='endplate'?.184:span):size;
    p.sy=large?.009:rubber?size*.61:.002+random()*.003;
    p.sz=large?(kind==='endplate'?.394:.103+random()*.104):size*(.46+random()*.98);
    p.area=p.sx*p.sz*.78;
    p.mass=p.area*(rubber?807*p.sy:large?3.4+random()*1.5:1.62+random()*1.31);
    p.lever=.5*sqrt(p.sx*p.sx+p.sz*p.sz+p.sy*p.sy);
    p.phase=random()*2*PI;
    const front=large?.69+random()*.23:rubber?.14+random()*.38:.28+random()*.55;
    const transverse=rubber?(random()-.5)*3.5:-side*(.3+random()*min(9.8,speed*.82));
    const lift=rubber?.21+random()**2*2.06:min(8.7,1.28+speed*.47)*(.29+.89*random());
    velocity(p,r,c.v*front,transverse,lift);
    p.y+=rubber?.021:random()*.045;
    p.ground=point.y-(rubber?0:.13);
    const angular=min(120,(.95+min(8,speed*.6))/p.lever);
    p.spin.set((.5-random())*angular,(.5-random())*angular,(.5-random())*angular);
    p.q.setFromEuler(rotation.set(large?.104:random()*PI,
      Math.atan2(-r.ax,-r.az)+(large?0:random()*.9),kind==='endplate'?side*PI*.5:0,'YXZ'));
    if(rubber)p.color.setRGB(.007,.0074,.0086).multiplyScalar(.64+random()*.69);
    else if(kind==='endplate'||kind==='blade'&&random()>.51||kind==='flake'&&random()>.79)p.color.copy(color);
    else p.color.setRGB(.013,.014,.016).multiplyScalar(.48+random()*.82);
    if(r.tunnel)p.color.multiplyScalar(.33);
    return p;
  }
  function plume(point,c,r,t,density,kind,lag=0){
    const hot=kind==='lock',dust=kind==='dust';
    const p=smoke.add(point,t-lag,(hot?1.24:dust?.51:.91)*(.71+random()*.69));
    p.phase=random()*PI*2;p.density=density*(.67+.62*random());
    p.growth=(hot?1.06:dust?.67:.96)*(.77+.72*random());
    p.size=(.117+random()*.096)*(hot?1.18:1);
    p.ground=point.y;p.tunnel=r.tunnel;p.kind=kind;
    p.buoyancy=(dust?.072:.63)*(.67+random()*.68);
    p.shear=5.6+random()*1.93;
    p.yaw=Math.atan2(r.ax,r.az);
    p.stretch=min(.61,c.v*.0097);
    p.x-=r.ax*lag*c.v*.795;p.z-=r.az*lag*c.v*.795;
    p.y+=p.size*(.43+.34*random());
    velocity(p,r,c.v*(.182+random()*.066),(random()-.5)*3.56,.47+random()*1.64);
  }
  function step(t,dt){
    sparks.step(t,dt,sparkMotion);smoke.step(t,dt,puffMotion);
    fragments.step(t,dt,debrisMotion);grains.step(t,dt,debrisMotion);
  }
  function reset(){for(const p of [sparks,fragments,grains,smoke])p.reset();}
  return {step,reset,sparks,fragments,grains,smoke,sparksFrom,fragment,plume};
}
