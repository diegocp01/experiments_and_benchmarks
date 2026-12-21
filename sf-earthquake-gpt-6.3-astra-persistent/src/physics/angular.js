// Velocities are at the centre of mass. The local scene origin is the
// midpoint of the wheelbase at road height. Use a Cayley rotation of the
// body axes, retaining a ballistic centre even through an end-over-end roll.
import {basis} from './damage.js'
import {clamp} from '../math.js'
import {atan2,asin} from './scalars.js'
const {abs}=Math
export function transport(a,dt){
 const f=a.basis||basis(a)
 let x=a.vp,y=a.omega,z=a.vr
 // Rigid-body gyroscopic coupling, with the moment of inertia about
 // each principal axis measured separately. Use midpoint angular rates.
 if(abs(x)+abs(z)+abs(y)>.08){
   const K=(a.iy-a.iz)/a.ix*dt,L=(a.iz-a.ix)/a.iy*dt,M=(a.ix-a.iy)/a.iz*dt
   const p=x+K*.5*y*z,q=y+L*.5*z*x,r=z+M*.5*x*y
   a.vp=x+K*q*r;a.omega=y+L*r*p;a.vr=z+M*p*q
   x=(x+a.vp)*.5;y=(y+a.omega)*.5;z=(z+a.vr)*.5
 }
 x*=dt;y*=dt;z*=dt
 const k=1/(1+.25*(x*x+y*y+z*z)),xx=x*x*.5,yy=y*y*.5,zz=z*z*.5
 const a0=1-k*(yy+zz),a1=k*(z+.5*y*x),a2=k*(-y+.5*z*x)
 const b0=k*(-z+.5*x*y),b1=1-k*(xx+zz),b2=k*(x+.5*z*y)
 const c0=k*(y+.5*x*z),c1=k*(-x+.5*y*z),c2=1-k*(xx+yy)
 const X=f.xx*c0+f.yx*c1+f.zx*c2,Y=f.xy*c0+f.yy*c1+f.zy*c2,Z=f.xz*c0+f.yz*c1+f.zz*c2
 const U=f.xx*b0+f.yx*b1+f.zx*b2,V=f.xy*b0+f.yy*b1+f.zy*b2,W=f.xz*b0+f.yz*b1+f.zz*b2
 const A=f.xx*a0+f.yx*a1+f.zx*a2,B=f.xy*a0+f.yy*a1+f.zy*a2,C=f.xz*a0+f.yz*a1+f.zz*a2
 a.x+=dt*a.vx+a.cg*(f.yx-U)+a.rear*(f.zx-X)
 a.y+=dt*a.vy+a.cg*(f.yy-V)+a.rear*(f.zy-Y)
 a.z+=-dt*a.vs+a.cg*(f.yz-W)+a.rear*(f.zz-Z)
 a.yaw=atan2(X,Z);a.pitch=asin(clamp(-Y,-1,1));a.roll=atan2(B,V)
 f.xx=A;f.xy=B;f.xz=C
 f.yx=U;f.yy=V;f.yz=W
 f.zx=X;f.zy=Y;f.zz=Z
}
