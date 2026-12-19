import {STILL,clamp} from './game.js';
import {GREEN} from './traffic.js';

const halfPi=Math.PI/2;
const positive=x=>x<-.28?0:x>.28?x:(x+.28)**2/1.12;
const bearing=(side,dir,turn)=>(dir>0?0:Math.PI)+side*dir*turn;
const doors=[[-8.2,5.9,20.72],[-11.925,-.625,11.475,23.4]];

// Distances along two lanes per sidewalk. Stopping and restarting are
// rounded so feet decelerate into a queue and resume in order.
function stroll(p,t){
  const {direction:dir,side,speed,z:start}=p;
  const delay=p.stop==null?0:positive(t-p.stop)-positive(t-p.go);
  const distance=(t-delay)*speed;
  if(p.across){
    // Finish crossing Seventh and round the curb onto the outside lane.
    const r=1.14, s=distance-(13.83-r-p.across),a=clamp(s/r,0,halfPi);
    return {distance,x:side*(13.83-r+Math.min(0,s)+r*Math.sin(a)),
      z:start+r*(1-Math.cos(a))+Math.max(0,s-halfPi*r),
      yaw:side*(halfPi-a)};
  }
  const z=start+dir*distance;
  const binZ=z<-17?-30.5:z<7?-3.41:17.48;
  const u=clamp((z-binZ+.32)/2,-1,1);
  const bend=dir<0?-.21:.42;
  const lane=(dir<0?11.96:12.79)+.04*Math.sin(p.stage*6.28)+bend*(1-u*u)**2;
  const idle=p.stop==null?0:clamp(Math.min(t-p.stop+.28,p.go-t+.28)/.56,0,1);
  return {distance,x:side*lane,z,idle,yaw:bearing(side,dir,-Math.atan(2*dir*bend*u*(1-u*u)))};
}

export function pedestrians(random){
  const people=[];
  for(const side of [-1,1]){
    const center=side<0?-19.6:-21.95;
    for(const dir of [-1,1]){
      const curb=center-4.03*dir;
      const speed=1.27+.06*side*dir;
      let place=0;
      for(let i=0;i<25;i++){
        const gap=i<3?1.51:1.57+1.85*random();
        if(i)place+=gap;
        const p={side,direction:dir,z:curb-dir*(place+.12),speed:speed+.038*random(),stage:random()};
        const stop=(place+.12-i*1.07)/p.speed;
        const go=GREEN+.13+i*.41;
        if(stop<go){p.stop=stop;p.go=go}
        if(p.z<40&&p.z>-62)people.push(p);
      }
      const past=dir<0?10:6;
      for(let i=0;i<past;i++){
        people.push({side,direction:dir,z:center+dir*(4.33+i*2.63+random()*.72),
          speed:1.15+.11*random(),stage:random()});
      }
    }
    for(let i=0;i<3;i++){
      people.push({side,direction:1,z:side<0?-15.035:-15.25,across:(side<0?4.13:2.94)+i*1.86,
        speed:1.96+.02*i,stage:random()});
    }
  }
  for(const p of people){
    p.alert=STILL+.093+.31*random();
    p.ramp=.42+.23*random();
    p.pace=4.18+1.55*random();
    const start=p.start=stroll(p,p.alert);
    const {side,direction:dir}=p;
    const near=side<0?-16.23:-18.11;
    const far=side<0?-24.55:-27.7;
    // Turn down W 45th if the street mouth is ahead. Otherwise aim
    // through one of the two leaves of a recessed shop entrance.
    let exit;
    if(start.z>=far&&start.z<=near){
      exit=clamp(start.z+dir*(.59+p.stage*.24),far+.6,near-.55);
    }else{
      const options=[...doors[+(side>0)],near-1.17,far+1.17];
      let next=Infinity;
      for(const z of options){
        const gap=(z-start.z)*dir;
        if(gap>=.38&&gap<next){next=gap;exit=z}
      }
      if(exit!=null)exit+=(p.stage-.5)*1.66;
    }
    p.exit=exit;
    p.street=exit!=null&&exit>=far&&exit<=near;
    const gap=exit==null?Infinity:(exit-start.z)*dir;
    p.radius=clamp(gap,.55,1.23);
    p.straight=Math.max(0,gap-p.radius);
    p.limit=exit==null?Infinity:p.straight+p.radius*(halfPi-1)+(p.street?30:18.36)-Math.abs(start.x);
  }
  // Reserve space in the turns at the exits. Try a slightly faster
  // or slower pace if another runner would arrive at the same time.
  const used=Array.from({length:108},()=>[]);
  for(const p of people){
    const preferred=p.pace;
    let best=0,pace=preferred;
    for(const delta of [0,-.4,.4,-.83,.83,-1.2,1.2,-1.64,1.64]){
      p.pace=clamp(preferred+delta,3.38,6.42);
      let clearance=.59**2;
      for(let i=0;i<used.length&&clearance>best;i++){
        const {x,z,hidden}=pedestrianAt(p,STILL+i/18);
        if(hidden||Math.abs(x)>16)break;
        for(const q of used[i]){
          if(Math.abs(q.z-z)>.59)continue;
          clearance=Math.min(clearance,(q.x-x)**2+(q.z-z)**2);
        }
      }
      if(clearance>best){best=clearance;pace=p.pace}
      if(best>=.59**2)break;
    }
    p.pace=pace;
    for(let i=0;i<used.length;i++){
      const q=pedestrianAt(p,STILL+i/18);
      if(q.hidden||Math.abs(q.x)>16)break;
      used[i].push(q);
    }
  }
  return people;
}

// Integrate the change in running speed rather than interpolating two
// absolute positions, preserving momentum as people break into a sprint.
export function pedestrianAt(p,t){
  const age=t-p.alert;
  if(age<0)return {...stroll(p,t),run:0,sprint:0,flinch:0};
  const {start,direction:dir,side,radius:r}=p;
  const sprint=Math.min(1,age/p.ramp);
  const run=p.speed*age+(p.pace-p.speed)*(age-.5*p.ramp*sprint)*sprint;
  const s=run-p.straight,a=clamp(s/r,0,halfPi);
  const x=start.x+side*(r*(1-Math.cos(a))+Math.max(0,s-halfPi*r));
  const z=start.z+dir*(Math.min(run,p.straight)+r*Math.sin(a));
  const flinch=Math.sin(Math.PI*Math.min(1,age/.48));
  const yaw=bearing(side,dir,a)+(start.yaw-bearing(side,dir,0))*(1-sprint);
  return {x,z,yaw,flinch,sprint,distance:start.distance,run,
    hidden:run>=p.limit||z>54||z< -74};
}
