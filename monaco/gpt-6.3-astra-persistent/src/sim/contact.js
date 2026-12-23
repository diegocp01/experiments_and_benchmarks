import { clamp, sat, signedDistance, MASS, W } from './path.js';
const {max,min,sin,cos,abs,sign}=Math;

export function impactDamage(c,impact,side,nose,emit) {
  const beforeWing=c.wing, beforeSusp=c.suspension;
  c.damageSide=side;
  c.impact=max(c.impact,sat(impact*.11));
  c.sparks=max(c.sparks,sat(.22+impact*.1));
  c.body=sat(c.body+.004+impact*.0019);
  c.wing=sat(c.wing+max(0,impact-.7)*(nose?.051:.012));
  const wheel=c.wheels[(side>0?1:0)+(nose?0:2)];
  wheel.damage=sat(wheel.damage+max(0,impact-3.6)*.034);
  c.suspension=max(c.suspension,wheel.damage);
  const punctured=wheel.puncture;
  if(impact>20||wheel.damage>.92) wheel.puncture=true;
  c.damage=sat(c.body+.42*c.wing+.42*c.suspension+(c.wheels.some(w=>w.puncture)?.32:0));
  if(beforeWing<.25&&c.wing>=.25) emit('damage',c,{part:'wing',side});
  if(beforeSusp<.25&&c.suspension>=.25) emit('damage',c,{part:'suspension',side});
  if(!punctured&&wheel.puncture) emit('damage',c,{part:'puncture',side});
}

// Test the swept corners of the car against the same offset curves that
// generate the visible barriers. The track projects into the car on bends.
export function wall(c,p,dt,emit) {
  c.wallTimer=max(0,c.wallTimer-dt);c.wall=0;
  const sn=sin(c.yaw),cs=cos(c.yaw);
  if(abs(c.d)+W+2.83*abs(sn)+4.02*abs(p.k)<p.half) return;
  const side=c.d>0?1:-1;
  const front=(2.83*sn-4.004*p.k)*side;
  const rear=(-2.455*sn-3.014*p.k)*side;
  const nose=front>=rear;
  const overlap=abs(c.d)+W*abs(cs)+max(front,rear)-p.half;
  if(overlap<0)return;
  const x=side*W*sign(cs||1),z=nose?2.83:-2.455;
  // Contact is several metres ahead or behind the chassis centre. Use the
  // tangent of the offset barrier where this corner meets it. A normal based
  // on relative road yaw would let a curved stationary wall add energy.
  const angle=c.yaw-p.k*(z*cs-x*sn)/max(.55,1-p.k*side*p.half);
  const fw=cos(angle),lat=sin(angle);
  const lever=(z*fw-x*lat)*side,direction=-z*lat-x*fw;
  const vn=(lat*c.v+fw*c.vz)*side;
  const impact=max(0,vn+c.yawRate*lever);
  c.d-=side*(overlap+.002);
  c.wall=side;
  c.contacts.push({other:-1,side,impact,depth:overlap});
  if(impact>0){
    const vt=fw*c.v-lat*c.vz;
    const inertia=(MASS+c.fuel)/1065;
    const impulse=1.11*impact/(1+lever*lever*inertia);
    const normal=vn-impulse;
    const rate=c.yawRate-impulse*lever*inertia;
    const shear=clamp((vt+rate*direction)/(1+inertia*direction*direction),-.245*impulse,.245*impulse);
    c.v=max(0,(vt-shear)*fw+normal*lat*side);
    c.vz=-(vt-shear)*lat+normal*fw*side;
    c.yawRate=clamp(rate-shear*direction*inertia,-5,5);
    c.sparks=max(c.sparks,sat(abs(vt)*.018));
    const continuous=c.wallTimer>0&&c._wallSide===side;
    if(impact>.16&&(!continuous||impact>max(3.6,c._wallPeak*1.46))){
      c._wallPeak=impact;c._wallSide=side;
      emit('contact',c,{side,impact,other:-1});
      impactDamage(c,impact,side,nose,emit);
      c.wallTimer=.32;
    }else if(continuous){
      c.wallTimer=.32;
      c.body=sat(c.body+dt*abs(vt)*.000035);
    }
  }
}

function hit(c,other,side,impact,depth,nose,emit){
  c.contacts.push({other:other.id,side,impact,depth});
  const continuous=c.sideContact>0&&c._opponent===other.id;
  if(impact>.24&&(!continuous||impact>max(6,c._contactPeak*1.46))){
    c._opponent=other.id;c._contactPeak=impact;
    c.sideContact=.34;
    emit('contact',c,{side,other:other.id,impact});
    impactDamage(c,impact*.64,side,nose,emit);
  }
}

export function collisions(cars,roads,L,dt,emit) {
  for(let i=0;i<cars.length;i++){
    const a=cars[i],p=roads[i];
    a.sideContact=max(0,a.sideContact-dt);
    for(let j=i+1;j<cars.length;j++) {
      const b=cars[j],ds=signedDistance(b.s-a.s,L);
      if(abs(ds)>8.5 || abs(a.d-b.d)>6)continue;
      const q=roads[j];
      // Separating-axis test in world space. Curved offsets mean equal station
      // lengths need not correspond to equal physical separation in the hairpin.
      const ca=cos(a.yaw),sa=sin(a.yaw),cb=cos(b.yaw),sb=sin(b.yaw);
      const ax=p.tx*ca+p.rx*sa,az=p.tz*ca+p.rz*sa,bx=q.tx*cb+q.rx*sb,bz=q.tz*cb+q.rz*sb;
      const dx=q.x+q.rx*b.d-p.x-p.rx*a.d+.1875*(bx-ax);
      const dz=q.z+q.rz*b.d-p.z-p.rz*a.d+.1875*(bz-az);
      const h=abs(ax*bx+az*bz),t=abs(ax*bz-az*bx),length=2.6425;
      const lon=length*(1+h)+W*t,lat=W*(1+h)+length*t;
      const af=ax*dx+az*dz,ar=-az*dx+ax*dz,bf=bx*dx+bz*dz,br=-bz*dx+bx*dz;
      const x1=lon-abs(af),x2=lat-abs(ar),x3=lon-abs(bf),x4=lat-abs(br);
      const depth=min(x1,x2,x3,x4);
      if(depth<=0)continue;
      let nx,nz;
      if(depth===x1){nx=ax*sign(af);nz=az*sign(af);}
      else if(depth===x2){nx=-az*sign(ar);nz=ax*sign(ar);}
      else if(depth===x3){nx=bx*sign(bf);nz=bz*sign(bf);}
      else {nx=-bz*sign(br);nz=bx*sign(br);}
      const an=ax*nx+az*nz,al=-az*nx+ax*nz,bn=bx*nx+bz*nz,bl=-bz*nx+bx*nz;
      // t is perpendicular to the normal. The tangential interval shared
      // by both boxes gives a contact patch for parallel sides. As the angle
      // opens up the support corner of the incident box takes the load.
      const along=-nz*dx+nx*dz;
      const at=length*abs(al)+W*abs(an),bt=length*abs(bl)+W*abs(bn);
      const low=max(-at,along-bt),high=min(at,along+bt);
      const mid=(low+high)*.5;
      const corner=depth===x1||depth===x2?
        along+bl*length*sign(bn)-bn*W*sign(bl):
        -al*length*sign(an)+an*W*sign(al);
      const point=mid+(clamp(corner,low,high)-mid)*sat(t*h*9);
      // Moment arms about each centre of mass. The collision box extends
      // 187.5 mm farther forward than the origin of the rigid body.
      const ra=.1875*al-point,rb=.1875*bl+along-point;
      const la=length*abs(an)+W*abs(al)+.1875*an-.5*depth;
      const lb=-length*abs(bn)-W*abs(bl)+.1875*bn+.5*depth;
      const relative=max(0,a.v*an+a.vz*al+a.yawRate*ra-b.v*bn-b.vz*bl-b.yawRate*rb);
      // Very slow corner brushes as the two centres separate are absorbed
      // by tyre compliance. Resolve the depth, without a second yaw kick.
      if(relative>.24||relative>0&&a.v*an+a.vz*al>b.v*bn+b.vz*bl){
        // Inelastic carbon-fibre crush followed by a Coulomb-limited scrub.
        const ma=1/(MASS+a.fuel),mb=1/(MASS+b.fuel),inertia=1/1065;
        const impulse=relative*1.12/(ma+mb+inertia*(ra*ra+rb*rb));
        a.v-=impulse*an*ma;a.vz-=impulse*al*ma;a.yawRate-=impulse*ra*inertia;
        b.v+=impulse*bn*mb;b.vz+=impulse*bl*mb;b.yawRate+=impulse*rb*inertia;
        const slip=-a.v*al+a.vz*an+a.yawRate*la+b.v*bl-b.vz*bn-b.yawRate*lb;
        const shear=clamp(slip/(ma+mb+inertia*(la*la+lb*lb)),-.29*impulse,.29*impulse);
        a.v=max(0,a.v+shear*al*ma);a.vz-=shear*an*ma;a.yawRate=clamp(a.yawRate-shear*la*inertia,-5,5);
        b.v=max(0,b.v-shear*bl*mb);b.vz+=shear*bn*mb;b.yawRate=clamp(b.yawRate+shear*lb*inertia,-5,5);
      }
      const move=min(.25,depth*.495+.002);
      a.s-=move*(p.tx*nx+p.tz*nz);a.d-=move*(p.rx*nx+p.rz*nz);
      b.s+=move*(q.tx*nx+q.tz*nz);b.d+=move*(q.rx*nx+q.rz*nz);
      hit(a,b,la*al-ra*an>0?1:-1,relative,depth,la*an+ra*al>0,emit);
      hit(b,a,lb*bl-rb*bn>0?1:-1,relative,depth,lb*bn+rb*bl>0,emit);
    }
  }
  for(let i=0;i<cars.length;i++) wall(cars[i],roads[i],dt,emit);
}
