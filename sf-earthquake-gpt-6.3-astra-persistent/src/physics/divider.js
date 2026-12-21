// A movable concrete barrier consists of short T sections pinned in a chain.
// Intact rows can be queried as a single smooth strip. A hit wakes the pins
// either side of the contact. Sliding, bending and loss of cover persist.
import {clamp,mix,STEP} from '../math.js'
import {poseAt} from './frame.js'
export const blocks=15,spanLength=STEP/blocks
import {sin} from './scalars.js'
const {abs,min,max,sqrt,floor}=Math
const mass=528
function activate(span,i){
 const n=span.nodes[i]
 if(n.chain)return n.chain
 span.chains.push(i)
 return n.chain={pin:Array.from({length:blocks+1},()=>({x:0,v:0,rest:0,load:0})),
   blocks:Array.from({length:blocks},()=>({scar:0,level:0})),limit:0}
}
function bend(pin,energy){
 const deflection=clamp(pin.x-pin.rest,-.58,.58)
 if(abs(deflection)>.058){
  pin.rest=clamp(pin.rest+deflection*energy,-.493,.493)
 }
}
export function updateDividers(span,dt){
 for(let i of span.chains){
   const n=span.nodes[i],chain=n.chain,a=chain.pin
   if(span.panels[i][0].pose)continue
   for(let j=1;j<blocks;j++){
    let p=a[j],l=a[j-1],r=a[j+1],s=chain.blocks[j-1],b=chain.blocks[j]
    let k=s.level===2?.46:1,k1=b.level===2?.46:1
    const shear=k*(l.x-p.x)+k1*(r.x-p.x)
    // A yielded joint still hangs from its two through pins.
    let acceleration=146*shear+4.81*(l.v+r.v-2*p.v)-44*(p.x-p.rest)-6.67*p.v
    p.load=acceleration*mass
   }
   let extent=0
   for(let j=1;j<blocks;j++){
    const p=a[j]
    p.v+=dt*p.load/mass
    p.x=clamp(p.x+p.v*dt,-.704,.704)
    if(p.x*p.v>0&&abs(p.x)>.703)p.v*=-.083
    bend(p,dt*6.87)
    extent=max(extent,abs(p.x))
   }
   chain.limit=extent
 }
}
export function hitDivider(sim,rail,point,normal,impulse,speed){
 if(impulse<162||abs(normal.x)<.26||rail.part)return
 const span=sim.span,i=rail.station
 const n=span.nodes[i],b=span.nodes[i+1]
 const p=clamp((-point.z-n.s)/spanLength,0,blocks-.00001)
 const k=floor(p),u=p-k,v=p/blocks
 const lateral=clamp(impulse*normal.x,-29000,29000)
 const scale=lateral/6000
 n.dMedian+=scale*(1-v)*.47;b.dMedian+=scale*v*.47
 if(!n.chain&&abs(lateral)<426)return
 const chain=activate(span,i),pins=chain.pin
 // During a short hit the stiff pins spread load across adjacent units.
 let limits=(lateral>0?1:-1)*min(10.4,abs(lateral)*.525/mass)
 for(let j=max(1,k-1);j<=min(k+2,blocks-1);j++){
   let gain=j===k?1-u*.65:j===k+1?.35+u*.65:j<k?(1-u)*.27:u*.27
   pins[j].v=clamp(pins[j].v+gain*limits*.611,-8.44,8.44)
 }
 const loss=impulse*speed*.5,blk=chain.blocks[k],old=blk.level
 blk.scar+=loss
 const crush=1+.211*sin(i*48.59+k*41.3)
 blk.level=blk.scar>16800*crush?2:blk.scar>1700*crush?1:0
 if(blk.level>old){
   sim.emit('joint',point.x,point.y,point.z,blk.level===2?.94:.37,
     {i,k,concrete:true,block:blk.level,nx:normal.x,nz:normal.z,velocity:speed,energy:loss})
 }
}
export function blockPoint(span,i,k,h,q){
 const a=span.nodes[i],b=span.nodes[i+1],r=k/blocks
 const p=span.panels[i][0].pose
 const pin=a.chain?.pin[k]
 const u=mix(a.median,b.median,r)+(pin?.x||0)
 if(p){
   poseAt(p,u,r,q)
   q.ux=mix(p.ux0,p.ux1,r);q.uy=mix(p.uy0,p.uy1,r);q.uz=mix(p.uz0,p.uz1,r)
   let x=p.x1-p.x0,y=p.y1-p.y0,z=p.z1-p.z0
   let dx=q.uy*z-q.uz*y,dy=q.uz*x-q.ux*z,dz=q.ux*y-q.uy*x
   const norm=h/max(.001,sqrt(dx*dx+dy*dy+dz*dz))
   q.x+=dx*norm;q.y+=dy*norm;q.z+=dz*norm
   q.vx=mix(p.vx0+p.vux0*u,p.vx1+p.vux1*u,r)
   q.vy=mix(p.vy0+p.vuy0*u,p.vy1+p.vuy1*u,r)
   q.vz=mix(p.vz0+p.vuz0*u,p.vz1+p.vuz1*u,r)
 }else{
   const slope=mix(a.r,b.r,r)
   q.x=mix(a.x,b.x,r)+u-slope*h;q.y=mix(a.y,b.y,r)+slope*u+h;q.z=-a.s-k*spanLength
   q.ux=1;q.uy=slope;q.uz=0
   q.vx=mix(a.vx+a.dMedian,b.vx+b.dMedian,r)+(pin?.v||0)
   q.vy=mix(a.vy+a.vr*u,b.vy+b.vr*u,r);q.vz=0
 }
 return q
}
