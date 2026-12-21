// Vehicle-local directions match the rendering Euler order (Y, X, Z).
import {clamp} from '../math.js'
import {sin,cos,hypot} from './scalars.js'
const {abs,min,max}=Math
export function basis(a){
 let cy=cos(a.yaw),sy=sin(a.yaw),ct=cos(a.pitch),st=sin(a.pitch),cr=cos(a.roll),sr=sin(a.roll)
 let b=a.basis??={}
 b.xx=cy*cr+sy*st*sr;b.xy=ct*sr;b.xz=-sy*cr+cy*st*sr
 b.yx=-cy*sr+sy*st*cr;b.yy=ct*cr;b.yz=sy*sr+cy*st*cr
 b.zx=sy*ct;b.zy=-st;b.zz=cy*ct
 return b
}
export function toLocal(b,dx,dy,dz,p={}){
 p.x=dx*b.xx+dy*b.xy+dz*b.xz
 p.y=dx*b.yx+dy*b.yy+dz*b.yz
 p.z=dx*b.zx+dy*b.zy+dz*b.zz
 return p
}
export function toWorld(a,x,y,z,p={}){
 let b=a.basis||basis(a)
 p.x=a.x+b.xx*x+b.yx*y+b.zx*z
 p.y=a.y+b.xy*x+b.yy*y+b.zy*z
 p.z=a.z+b.xz*x+b.yz*y+b.zz*z
 return p
}
export function glassStrike(sim,a,x,y,power,source='stone'){
 a.glass=clamp(a.glass+.46*power)
 if(a.id)return
 x=clamp(x,-.8,.8);y=clamp(y,1.11,1.654)
 const z=-1.194+x*x*.22+(y-1.054)*.813
 let t=sim.time
 if(a.shards.length>=8||t-(a.lastGlass??-1)<.156)return
 a.shards.push({time:t,x,y,z,power:clamp(power,.105,.97),source});a.lastGlass=t
 const q=toWorld(a,x,y,z)
 sim.emit('glass',q.x,q.y,q.z,power,{source})
}
export function dent(a,x,y,z,power){
 const {l,w,h}=a.spec
 x=clamp(x,-w*.5,w*.5);z=clamp(z,-l*.5,l*.5);y=clamp(y,.12,h)
 let q=null,weakest=null
 for(let d of a.dents){
 if(!weakest||weakest.power>d.power)weakest=d
 if((x-d.x)**2+(y-d.y)**2+(z-d.z)**2<.52){q=d;break}
 }
 if(q){
 power=clamp(max(power,q.power)+min(q.power,power)*.16)
 x=(x+q.x*2)/3;y=(y+q.y*2)/3;z=(z+q.z*2)/3
 }else if(a.dents.length<5){a.dents.push(q={})}
 else if(weakest.power<power)q=weakest
 if(q){q.x=x;q.y=y;q.z=z;q.power=power}
 a.hitX=x;a.hitY=y;a.hitZ=z
}
// severity is the change in speed across the crush zone, in m/s. Cosmetic
// deformation saturates before loss of mobility. Multiple scrapes accumulate
// in the same contact patch and cannot produce an infinite stream of dents.
export function damage(sim,a,x,y,z,severity,kind='body'){
 if(severity<.76)return 0
 const t=sim.time,lead=z< -a.spec.l*.31,side=abs(x)>a.spec.w*.39
 let intensity=clamp((severity-.56)/11.3,.024,1)
 if(t-(a.lastHit??-2)<.19&&intensity<a.hit*1.33)return 0
 a.hit=max(a.hit,intensity);a.lastHit=t
 let structural=severity*(a.id?.041:.021)*(.58+min(1,severity/12)*.76)
 a.damage=clamp(a.damage+structural)
 let zone=clamp(.035+intensity*.93)
 dent(a,x,y,z,zone)
 if(lead)a.engineDamage=clamp((a.engineDamage||0)+structural*.94)
 if(side&&y<.97){
  let index=(x>0?1:0)+(z>0?2:0),wheel=a.wheels[index]
  if(abs(wheel.s+z)<1.04)wheel.damage=clamp((wheel.damage||0)+structural*1.37)
 }
 if(!a.id){
 a.mirror=clamp(a.mirror+(x>0?1:-1)*intensity*.18,-.19,.19)
 sim.stats.collisions++
 if(severity>5.42)glassStrike(sim,a,x*.65,1.266+.273*abs(sin(t*11.2)),intensity*.73,kind)
 }else if(intensity>.32)a.glass=clamp(a.glass+intensity*.97)
 return intensity
}
