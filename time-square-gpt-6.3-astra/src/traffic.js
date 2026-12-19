import {STILL,clamp} from './game.js';

// Seventh Avenue runs toward decreasing Z. Cross traffic has time to clear
// West 45th before the light changes. Units are metres and seconds.
export const GREEN=5.85;
const hz=120,step=1/hz;
const len=type=>type==='bus'?8.74:type==='van'?5.13:5.04;

export function trafficPlan(){
  const drivers=[];
  // Sample the queues once at a fixed rate. Following a leader's actual
  // speed propagates the stop and restart back down the line of cars.
  function lane(x,limit,cruise,starts,types,delay,initialSpeed){
    const queue=starts.map((z,i)=>{
      const type=({t:'cab',s:'car',v:'van',b:'bus'})[types[i]];
      const seed=drivers.length+101;
      const driver={type,seed,x:x+(type==='bus'&&x===-4.2?.76:0)+.15*Math.sin(seed*3.62),z,
        length:len(type),pace:cruise*(1+.055*Math.sin(seed*73)),
        v:i?initialSpeed:Math.min(initialSpeed,1.68),samples:[],
        response:.78+.18*Math.sin(seed*19),maxAccel:1.78+.32*Math.cos(seed),
        stopTime:STILL+.13+.15*(.5+.5*Math.sin(seed*3.2))};
      drivers.push(driver);
      return driver;
    });
    for(let frame=0;frame<=hz*STILL;frame++){
      const t=frame*step;
      for(let i=queue.length-1;i>=0;i--){
        const d=queue[i],lead=queue[i-1];
        const line=t<GREEN+delay&&limit< -12?-12.65:limit;
        const ahead=lead?lead.z+lead.length*.5:line;
        const gap=d.z-ahead-d.length*.5;
        const closing=d.v-(lead?lead.v:0);
        const safe=(lead?1.58:.43)+Math.max(0,d.response*d.v+d.v*closing/(2*Math.sqrt(d.maxAccel*2.58)));
        const accel=clamp(d.maxAccel*(1-(d.v/d.pace)**4-(safe/Math.max(.1,gap))**2),-4.1,d.maxAccel);
        d.samples.push([d.z,d.v,accel]);
        const next=Math.max(0,d.v+step*accel);
        d.z-=(next+d.v)*.5*step;
        d.v=next;
      }
    }
  }
  lane(-7.29,-42,4.5,[-8.3,1.7,12,22,35.7,46,58,69,79],'tssbtstst',.14,2.9);
  lane(7.37,-69,4.15,[-7.5,2.3,10.85,19.6,27.3],'stsst',.36,2.02);
  lane(3.72,-62,3.38,[-6.1,5.4,16.6,26.1],'stvt',1.42,1.93);
  lane(-4.2,-19.9,3.66,[-2.32,10.3,22,39,52.6,67.1,78],'ststbts',0,3.02);
  lane(.05,3.45,2.48,[19.82,28.21],'st',0,3.54);
  // The downstream lane is already moving when the viewer arrives.
  for(const [x,z,type,v] of [[7.44,-31,'bus',3.42],[7.32,-48,'cab',3.08]]){
    drivers.push({x,z,type,seed:101+drivers.length,length:len(type),speed:v,coast:true,stopTime:STILL+.31});
  }
  for(const x of [8.1,-1.1,-10.8,-21.3,-31.3]){
    const seed=drivers.length+101;
    drivers.push({x,type:seed%2?'cab':'car',seed,length:5.04,cross:true});
  }
  return drivers;
}

export function drive(d,t){
  if(d.cross){
    const x=d.x+t*8.78;
    return {x,z:-20.15-.066*x,yaw:-Math.PI*.5+.066,distance:t*8.8,v:8.8,a:0,brake:false};
  }
  if(d.coast){
    const duration=21;
    const u=clamp(t/duration,0,1);
    const distance=d.speed*duration*u*(1-.5*u);
    return {x:d.x,z:d.z-distance,yaw:0,distance,v:d.speed*(1-u),a:-d.speed/duration,brake:u>.74};
  }
  const idx=Math.min(d.samples.length-1,Math.floor(t*hz+1e-7));
  const [z,v,a]=d.samples[idx];
  const fraction=Math.max(0,Math.min(t,STILL)-idx*step);
  const travel=v*fraction+.5*a*fraction*fraction;
  const distance=d.samples[0][0]-z+travel;
  const phase=distance*.157+d.seed;
  return {x:d.x+.108*Math.sin(phase),z:z-travel,yaw:-.017*Math.cos(phase),
    v,a,distance,brake:v<.17||a<-.57};
}

// A small amount of room in the queue lets the two vehicles immediately
// ahead of the camera inch forward and stop on their playable coordinates.
export function queueOffset(id,t){
  if(!id||id===3||id>14)return 0;
  const u=clamp((t-GREEN-(id===1?1.37:.4)-.27*(id%4))/(id<3?3.41:5.43),0,1);
  return (id===2?1.78:id===1?1.63:.8)*(1-u*u*(3-2*u));
}

export function wheels(car,distance,brake,compression){
  const data=car.userData;
  data.braking=brake;
  if(data.brake)data.brake.value=+brake;
  data.axles.forEach((tire,i)=>{
    const axle=tire.userData;
    axle.rideHeight??=tire.position.y;
    tire.position.y=axle.rideHeight+(compression?.[i]??0);
    tire.rotation.x=-distance/axle.radius;
  });
  for(const light of data.tails)light.scale.set(brake?1.73:.85,brake?.92:.5,1);
}
