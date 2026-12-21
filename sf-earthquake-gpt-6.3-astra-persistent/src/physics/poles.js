// The short pedestal is fixed. A struck standard yields at its anchor bolts
// and rotates about the base. Velocities at its head can differ by many m/s
// from the road, especially when the impactor is a bus.
import {clamp} from '../math.js'
import {sin,cos} from './scalars.js'
const {abs,sqrt,min,max}=Math
export function installation(i,s){
 return (i+2)%3||abs(s)<8||abs(s-1280)<8?null:[-1,1].map(e=>({
   e,i,lean:0,fold:0,wx:0,wz:0,broken:false,chip:0,released:0,
   x:0,y:0,z:0,ux:0,uy:1,uz:0,vx:0,vy:0,vz:0,inertia:4540
 }))
}
export function updatePole(m,dt){
 const drag=m.broken?1.58:5.24,k=m.broken?-1.84:41
 m.wx+=dt*(-k*sin(m.fold)-m.wx*drag)
 m.wz+=dt*(-k*sin(m.lean)-m.wz*drag)
 m.fold+=dt*m.wx;m.lean+=dt*m.wz
 const extent=sqrt(m.fold*m.fold+m.lean*m.lean)
 if(extent>1.49){
  let r=1.49/extent
  m.fold*=r;m.lean*=r
  m.wx*=m.fold*m.wx>0?-.173:.73;m.wz*=m.lean*m.wz>0?-.173:.73
 }
}
export function positionPole(m,n,p,dt){
 const x=9.795*m.e
 const first=p&&m.rx===undefined
 if(first){m.lean+=n.lamp*m.e;m.wz+=n.vlamp*m.e}
 const angle=(p?0:n.r+n.lamp*m.e)+m.lean
 const t=m.fold,c=cos(t),s=sin(t)
 const C=cos(angle),S=sin(angle)
 if(p){
  // Orthogonal frame local to the twisting edge beam. The fold of an
  // already hit light is carried across the failure, including its velocity.
  let a=p.ux0,b=p.uy0,d=p.uz0
  const l=1/(sqrt(a*a+b*b+d*d)||1)
  a*=l;b*=l;d*=l
  let X=p.x1-p.x0,Y=p.y1-p.y0,Z=p.z1-p.z0
  let u=b*Z-d*Y,v=d*X-a*Z,w=a*Y-b*X
  const j=1/(sqrt(u*u+v*v+w*w)||1)
  u*=j;v*=j;w*=j
  X=u*C-a*S;Y=v*C-b*S;Z=w*C-d*S
  const hx=X*c+s*(b*w-d*v),hy=Y*c+s*(d*u-a*w),hz=Z*c+s*(a*v-b*u)
  const inv=first?0:1/dt
  m.hvx=(hx-m.ux)*inv;m.hvy=(hy-m.uy)*inv;m.hvz=(hz-m.uz)*inv
  m.ux=hx;m.uy=hy;m.uz=hz
  m.rx=a*C+u*S;m.ry=b*C+v*S;m.rz=d*C+w*S
  m.x=p.x0+x*p.ux0;m.y=p.y0+x*p.uy0;m.z=p.z0+x*p.uz0
  m.vx=p.vx0+x*p.vux0;m.vy=p.vy0+x*p.vuy0;m.vz=p.vz0+x*p.vuz0
  return
 }
 m.x=n.x+x;m.y=n.y+n.r*x;m.z=-n.s
 m.ux=-S*c;m.uy=C*c;m.uz=s
 m.vx=n.vx;m.vy=n.vy+x*n.vr;m.vz=0
 m.sway=n.vlamp*m.e+n.vr
}
export function poleImpulse(m,r,n,j){
 const x=j*(r.y*n.z-r.z*n.y),z=j*(r.x*n.y-r.y*n.x)
 m.wx=clamp(m.wx+x/m.inertia,-5.4,5.4)
 m.wz=clamp(m.wz+z/m.inertia,-5.4,5.4)
 m.chip=max(m.chip,abs(x)+abs(z))
}
