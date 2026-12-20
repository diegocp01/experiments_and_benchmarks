import {waterTravel} from '../../../flight/gear.js';

// Body-frame contact samples for the fairing, wings, intake lips and tires.
const probes=[];
for(let z=-12;z<=12;z+=2)probes.push([0,z>9?.23:0,z,z>9?1.61:1.966]);
probes.push([0,-.19,-14.36,1.47],[0,.41,15,.96],[0,.76,18,.68]);
for(const side of [-1,1]){
  probes.push([5.9*side,-1.43,-4.16,1.26],[5.9*side,-1.43,-2.43,1.09]);
  for(let x=2.67;x<17.6;x+=1.23)probes.push([x*side,-.71+x*.079,-.92+x*.372,.61]);
}

export function breakaway(spans,hardware,lights){
  const positions=hardware.geometry.attributes.position,watts=lights.geometry.attributes.power;
  const active=[];
  const pose={},previous={};
  const keys=['x','y','z','vx','vz','heading','pitch','bank','gear','t'];
  let last=-Infinity,impact=-Infinity,sampled=0,wasNear=false;
  function strike(part,t,x,vx,vz){
    if(part.p)return;
    part.p=positions.array.slice(part.start,part.end);
    part.power=watts.array.slice(part.lit,part.off);
    part.t=t;part.xHit=x;part.done=false;
    part.vx=vx;part.vz=vz;
    for(let i=part.lit+3;i<part.off;i+=4)watts.array[i]=0;
    watts.needsUpdate=true;
    active.push(part);
  }
  function reset(){
    for(const part of active){
      positions.array.set(part.p,part.start);
      watts.array.set(part.power,part.lit);
      part.p=part.power=null;
    }
    if(active.length)positions.needsUpdate=watts.needsUpdate=true;
    active.length=0;last=impact=-Infinity;wasNear=false;
  }
  // A captured frame may skip over the bars. Reconstruct the last part of
  // a ditching from the recorded strike and the flight model's drag curve.
  function water(s){
    const p=s.impact;
    if(p.z<4||p.z>1350||p.x< -781||p.x>554)return;
    if(impact!==p.t){
      sampled=wasNear?Math.max(-.65,last-p.t):-.65;
      impact=p.t;
    }
    const to=Math.min(s.t-p.t,(p.shoreTime??4)+.74);
    const dt=Math.min(1/60,.52/Math.max(1,p.speed));
    while(sampled<to){
      const a=sampled=Math.min(to,sampled+dt),t=Math.max(0,a);
      const sample=t>0?waterTravel(p,t):null;
      const travel=sample?sample.distance:p.speed*a;
      const k=travel/Math.max(.1,p.speed);
      pose.t=p.t+a;
      pose.x=p.x+k*p.vx;pose.z=p.z+k*p.vz;
      pose.y=sample?.y??(p.y+p.vy*a-4.905*t*t);
      pose.vx=p.vx;pose.vz=p.vz;
      pose.heading=p.heading;pose.gear=p.gear;
      pose.bank=sample?.bank??p.bank;
      pose.pitch=sample?.pitch??p.pitch;
      test(pose);
    }
  }
  function sweep(s){
    if(wasNear&&last<s.t){
      const steps=Math.min(360,Math.ceil(Math.hypot(s.x-previous.x,s.z-previous.z,s.y-previous.y)/.5));
      for(let i=1;i<steps;i++){
        for(const key of keys)pose[key]=previous[key]+(s[key]-previous[key])*i/steps;
        test(pose);
      }
    }
    test(s);
    for(const key of keys)previous[key]=s[key];
  }
  function test(s){
    if(s.y>10||s.z>756||s.z<8||Math.min(Math.abs(s.x),Math.abs(s.x+228.6))>37)return;
    const cb=Math.cos(s.bank),sb=Math.sin(s.bank),ch=Math.cos(s.heading),sh=Math.sin(s.heading);
    const cp=Math.cos(s.pitch),sp=Math.sin(s.pitch);
    function probe(x,y,z,r){
      const u=cb*x+sb*y,v=cb*y-sb*x,d=sp*v+cp*z;
      const wx=s.x+ch*u-sh*d,wz=s.z+sh*u+ch*d,wy=s.y+cp*v-sp*z;
      if(wy>r+1)return;
      for(const part of spans){
        if(part.p||wy>part.top+r)continue;
        const dx=Math.max(0,Math.abs(part.x-wx)-part.hx);
        const dz=Math.max(0,Math.abs(part.z-wz)-part.hz);
        if(dx*dx+dz*dz+Math.max(0,wy-part.top)**2<r*r)strike(part,s.t,wx,s.vx,s.vz);
      }
    }
    for(const p of probes)probe(...p);
    if(s.gear>.89){
      probe(-3.8,-3.07,1.6,.59);
      probe(3.8,-3.07,1.6,.59);
      probe(0,-3.26,-11.2,.4);
    }
  }
  function animate(t){
    let dirty=false;
    for(const part of active){
      const age=t-part.t;
      if(age>1.14&&part.done)continue;
      part.done=age>1.14;
      const wet=part.z>106;
      for(let j=part.start;j<part.end;j+=3){
        const i=j-part.start,x=part.p[i],y=part.p[i+1],z=part.p[i+2];
        const tau=Math.max(0,age-.009*Math.abs(part.xHit-x));
        const move=Math.min(1,tau*(wet?1.1:5));
        const mark=wet?Math.max(.04,Math.min(1,(y+4.19)/4.6)):1;
        const drift=(wet?.063:.016)*mark*move*(2-move);
        const fall=Math.min(7.5,14.4*tau+4.905*tau*tau);
        positions.array[j]=x+drift*part.vx;
        positions.array[j+1]=wet?y-fall*Math.max(.22,mark):Math.max(-.12,y-fall);
        positions.array[j+2]=z+drift*part.vz;
      }
      dirty=true;
    }
    if(dirty)positions.needsUpdate=true;
  }
  function update(s){
    if(s.t<last||(active.length&&s.z>1480&&s.phase==='flight'))reset();
    const near=s.z>=-68&&s.z<862&&s.y<25;
    if(s.impactMode==='water'&&s.impact)water(s);
    else if(near)sweep(s);
    wasNear=near;
    last=s.t;
    if(active.length)animate(s.t);
  }
  return {update,active};
}
