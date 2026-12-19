import {clamp,REVEAL,STILL} from './game.js';
import {sinkingDepth,meltLevel} from './lava.js';
import {drive} from './traffic.js';

// Index just the upper triangles in the original road's material coordinates.
// The slab motion parameters come straight from the WebGL buffers.
export function roadContact(geo){
  const {position,pivot,motion}=geo.attributes;
  const cells=new Map(),indices=geo.index.array;
  const key=(x,z)=>Math.floor(x/3)+256*Math.floor(z/3);
  const slabs=new Map();
  // Each wedge contributes a top, two sides and an underside.
  for(let i=0;i<geo.userData.brokenCount;i+=12){
    const k=indices[i],l=indices[i+1],r=indices[i+2];
    const x=position.getX(k),z=position.getZ(k);
    const a=position.getX(l),b=position.getZ(l),c=position.getX(r),d=position.getZ(r);
    let slab=slabs.get(k);
    if(!slab){
      slab={cx:pivot.getX(k),cz:pivot.getY(k),dx:Math.cos(pivot.getZ(k)),dz:Math.sin(pivot.getZ(k)),
        thickness:pivot.getW(k),release:motion.getX(k)*REVEAL,kick:motion.getY(k),
        contact:motion.getZ(k),spin:motion.getW(k)};
      slabs.set(k,slab);
    }
    const det=(a-x)*(d-z)-(b-z)*(c-x);
    if(!det)continue;
    const tri={x,z,ax:(d-z)/det,az:(x-c)/det,bx:(z-b)/det,bz:(a-x)/det,slab};
    for(let u=Math.floor(Math.min(x,a,c)/3);u<=Math.floor(Math.max(x,a,c)/3);u++)
      for(let v=Math.floor(Math.min(z,b,d)/3);v<=Math.floor(Math.max(z,b,d)/3);v++){
        const id=u+256*v;
        if(!cells.has(id))cells.set(id,[]);
        cells.get(id).push(tri);
      }
  }
  function at(x,z){
    const cell=cells.get(key(x,z));
    if(cell)for(const t of cell){
      const dx=x-t.x,dz=z-t.z;
      const a=t.ax*dx+t.az*dz,b=t.bx*dx+t.bz*dz;
      if(a>=-1e-5&&b>=-1e-5&&a+b<1.00001)return t.slab;
    }
  }
  // Invert the rotation/translation of the slab top at the tire patch.
  function height(x,z,seconds,patch){
    if(patch)patch.speed=0;
    const p=at(x,z);
    if(!p)return -10;
    const age=seconds-p.release;
    if(age<=0)return 0;
    const air=Math.min(age,p.contact),glide=-.19*Math.expm1((air-age)/.19);
    const angle=(air+glide)*p.spin;
    const along=(x-p.cx)*p.dx+(z-p.cz)*p.dz-(air+glide)*.21*p.kick;
    const terminal=1.44+.41*clamp((p.thickness-.28)/.24,0,1);
    // The damper reacts to the relative velocity of the wheel and slab.
    // Differentiate this same plane, including the tilt of the lever arm.
    const tilt=Math.tan(angle),secant=1/Math.cos(angle);
    if(patch){
      const decay=1-glide/.19;
      patch.speed=(p.kick-9.81*air)*decay-terminal*(1-decay)
        +decay*(p.spin*(along*secant**2+p.thickness*.5*secant*tilt)-.21*p.kick*tilt);
    }
    return along*tilt+p.thickness*.5*(secant-1)
      -sinkingDepth(age,terminal,p.contact,p.kick);
  }
  return {height,at,slabs};
}

// Fixed-step sprung rigid body. Vertical forces are expressed per unit
// vehicle mass. A tire can push up, but cannot pull the car into a hole.
export function fallingVehicle(driver,road,track,wheelbase,base){
  const start=drive(driver,STILL);
  const heavy=driver.type==='bus', van=driver.type==='van';
  const points=[];
  const center=van?-.091:0;
  const sin=Math.sin(start.yaw),cos=Math.cos(start.yaw);
  const cg=heavy?1.19:van?.97:.62;
  const inertiaX=(driver.length**2+base**2)/12;
  const inertiaZ=((track+.36)**2+base**2)/12;
  const rate=180,dt=1/rate,gravity=9.81;
  for(const sx of [-1,1])for(const sz of [-1,1]){
    const x=track*sx*.5,z=center+wheelbase*sz*.5;
    points.push({x,z,speed:0,compression:0});
  }
  let frame,y,vy,roll,wr,pitch,wp,v,distance,wet,grounded;
  function reset(){
    frame=y=vy=roll=wr=pitch=wp=distance=wet=0;
    for(const p of points)p.compression=0;
    v=start.v;grounded=1;
  }
  reset();
  function advance(){
    const age=++frame*dt;
    const brake=age>=driver.stopTime-STILL?1:0;
    const next=Math.max(0,v-dt*((brake?5.75:.13)*grounded+wet*3.1*v));
    const decel=(v-next)/dt;
    distance+=.5*(v+next)*dt;v=next;
    let lift=0,tx=0,tz=0,water=0,load=0;
    const sr=Math.sin(roll),cr=Math.cos(roll),sp=Math.sin(pitch),cp=Math.cos(pitch);
    for(const p of points){
      const dx=p.x*cr,dz=p.z*cp+p.x*sr*sp;
      const x=start.x+(dz-distance)*sin+dx*cos,z=start.z+(dz-distance)*cos-dx*sin;
      const wheelY=y+p.x*sr*cp-p.z*sp;
      const speed=vy+dx*cp*wr-dz*wp;
      const ground=road.height(x,z,age,p);
      const gap=ground-wheelY;
      p.compression+=.38*(clamp(gap,-.123,.088)-p.compression);
      const spring=gap<-.123?0:clamp(gravity+110*gap+9.4*(p.speed-speed),0,42);
      // The chassis strikes fluid above the tire contact patch. Model
      // partial displacement and velocity-dependent resistance per corner.
      const depth=meltLevel(x,z,age)-wheelY-.24;
      const fraction=clamp(depth/.56,0,1);
      const drag=heavy?1.67:van?2.07:2.42;
      const fluid=fraction*(gravity*(heavy?.31:.48)-drag*speed-.52*speed*Math.abs(speed));
      const support=.25*(spring+fluid);
      lift+=support;tx-=dz*support;tz+=dx*support;
      water+=fraction*.25;load+=spring*.25;
    }
    grounded=clamp(load/gravity,0,1);wet=water;
    vy+=(lift-gravity)*dt;
    wp+=((tx-cg*decel)/inertiaX-(.41+wet*1.33)*wp)*dt;
    wr+=(tz/inertiaZ-(.41+wet*1.33)*wr)*dt;
    y+=vy*dt;roll+=wr*dt;pitch+=wp*dt;
  }
  return t=>{
    const target=Math.min(6*rate,Math.max(0,Math.floor((t-STILL)*rate+1e-7)));
    if(target<frame)reset();
    while(frame<target)advance();
    return {x:start.x-distance*sin,z:start.z-distance*cos,y,yaw:start.yaw,
      distance:start.distance+distance,v,vy,roll,pitch,wet,grounded,
      compression:points.map(p=>p.compression),brake:t>=driver.stopTime||start.brake};
  };
}
