// Wind and sway bracing below a failed strip. The intact bridge uses rigid
// cross frames. A torn floor opens up the five members of each half-bay
// into constrained steel links with end gussets and yielding knees.
import {mix,clamp,STEP,ground,N} from '../math.js'
import {advance,point,poseAt,integrate,intersectFace} from './frame.js'
import {boundaries} from './fracture.js'
import {hypot} from './scalars.js'
const {min,max,abs,sqrt}=Math
const count=4,top={},bottom={},hit={}
function endpoint(span,i,x,h,f,p){
 const g=span.edges[i][0].pose
 if(g){
  poseAt(g,x,f,p)
  const dx=g.x1-g.x0+x*(g.ux1-g.ux0),dy=g.y1-g.y0+x*(g.uy1-g.uy0),dz=g.z1-g.z0+x*(g.uz1-g.uz0)
  const a=mix(g.ux0,g.ux1,f),b=mix(g.uy0,g.uy1,f),c=mix(g.uz0,g.uz1,f)
  const u=b*dz-c*dy,v=c*dx-a*dz,w=a*dy-b*dx
  const k=h/max(.01,hypot(u,v,w))
  p.x+=k*u;p.y+=k*v;p.z+=k*w
 }else{
  let a=span.nodes[i],b=span.nodes[i+1],r=mix(a.r,b.r,f),vx=b.x-a.x,vy=b.y-a.y+x*(b.r-a.r)
  let uz=(vy-r*vx)/STEP,up=h/sqrt(1+r*r+uz*uz)
  p.x=x+mix(a.x,b.x,f)-up*r;p.y=mix(a.y,b.y,f)+r*x+up;p.z=-a.s-f*STEP+up*uz
 }
}
function moveEnd(node,goal){
 node.x=goal.x;node.y=goal.y;node.z=goal.z
}
function distance(a,b){return hypot(b.x-a.x,b.y-a.y,b.z-a.z)}
// A compliant hinge localizes highly bent steel without losing its tips.
// Once the centre yields, subsequent bends require much less energy.
function project(p,q,goal,k,rest0,rest1){
  let x=q.x-p.x,y=q.y-p.y,z=q.z-p.z
  const length=sqrt(x*x+y*y+z*z)
  if(length<=.000001)return
  let t=k*(1-goal/length)
  let a=rest0?0:rest1?t:t*.5,b=t-a
  p.x+=a*x;p.y+=a*y;p.z+=a*z
  q.x-=b*x;q.y-=b*y;q.z-=b*z
}
export class Brace{
 constructor(span,i,side,a,b,w,h,density){
  this.i=i;this.e=side;this.a=a;this.b=b;this.w=w;this.h=h
  this.left=true;this.right=true;this.yielded=false;this.age=0
  this.points=[];this.load=0;this.rest=0;this.hits=0
  this.peak=0;this.lastPeak=0;this.torn=0;this.wet=false;this.frozen=false
  endpoint(span,i,...a,top);endpoint(span,i,...b,bottom)
  this.length=distance(top,bottom)
  this.segment=this.length/count
  this.mass=this.length*density
  this.inv=(count+1)/this.mass
  const n=span.nodes[i],m=span.nodes[i+1]
  for(let j=0;j<=count;j++){
   const f=j/count,u=mix(a[2],b[2],f),x=mix(a[0],b[0],f)
   let p=point(mix(top.x,bottom.x,f),mix(top.y,bottom.y,f),mix(top.z,bottom.z,f),
      mix(n.vx,m.vx,u),mix(n.vy,m.vy,u)+mix(n.vr,m.vr,u)*x)
   this.points.push(p)
  }
 }
 // Momentum from an OBB contact is distributed to the two nearest nodes.
 impulse(x,y,z,jx,jy,jz){
  let closest=1e9,index=1,f=0
  const ps=this.points
  for(let j=1;j<ps.length;j++){
    const a=ps[j-1],b=ps[j],dx=b.x-a.x,dy=b.y-a.y,dz=b.z-a.z
    const u=clamp(((x-a.x)*dx+(y-a.y)*dy+(z-a.z)*dz)/max(.01,dx*dx+dy*dy+dz*dz))
    const d=(a.x+dx*u-x)**2+(a.y+dy*u-y)**2+(a.z+dz*u-z)**2
    if(d<closest){closest=d;index=j;f=u}
  }
  for(let j=0;j<2;j++){
    let i=index-1+j
    if(!i&&this.left||i===count&&this.right)continue
    let p=ps[i],t=this.inv*(j?f:1-f)
    p.vx+=jx*t;p.vy+=jy*t;p.vz+=jz*t
  }
  this.load+=hypot(jx,jy,jz)
  this.rest=0
 }
 // Test the falling wearing surface in its own bilinear coordinates.
 // Equal and opposite impulses couple the falling plate to the braces.
 press(panel,slab,dt){
   const pts=this.points,G=panel.pose,j=panel.lane
   const lo=boundaries[j],hi=boundaries[j+1]
   let force=0,location=0
   for(let k=1;k<8;k++){
     const u=k*.5,idx=u|0,r=u-idx,a=pts[idx],b=pts[idx+1]
     const x=mix(a.x,b.x,r),z=mix(a.z,b.z,r),y=mix(a.y,b.y,r)
     if(x<G.left||x>G.right||z<G.near||z>G.far||y<slab.ymin-1.52||y>slab.ymax+1.12)continue
     hit.y=-1e3
     if(!intersectFace(panel,x,z,hit,lo,hi,2))continue
     // Clearance to the underside of plate. Only the gussets near v=0
     // or a floor beam at 1/4 intervals have additional bearing depth.
     const lip=Math.abs(hit.v*4-Math.round(hit.v*4))*STEP*.25
     let height=.575+.394*clamp((.28-lip)*4)
     const penetration=y+.485*this.h-hit.y+height
     if(penetration<=0||penetration>1.72)continue
     const inv=1/sqrt(1+hit.roll**2+hit.pitch**2)
     const nx=hit.roll*inv,ny=-inv,nz=-hit.pitch*inv
     const relative=nx*(hit.vx-mix(a.vx,b.vx,r))+ny*(hit.vy-mix(a.vy,b.vy,r))+nz*(-hit.vs-mix(a.vz,b.vz,r))
     if(relative<-.28||this.age<.078&&relative<.31)continue
     const impulse=clamp((max(0,relative)*.586+min(1.35,.112*penetration/dt))/(this.inv*(r*r+(1-r)**2)+1/slab.mass),0,dt*211000)
     if(!impulse)continue
     let l=impulse*this.inv*dt
     if(idx||!this.left){a.x+=nx*l*(1-r);a.y+=ny*l*(1-r);a.z+=nz*l*(1-r)}
     if(idx+1<count||!this.right){b.x+=nx*l*r;b.y+=ny*l*r;b.z+=nz*l*r}
     slab.impulse(x,y,z,-nx*impulse,-ny*impulse,-nz*impulse)
     force+=impulse;location+=impulse*k*.125
   }
   if(force>0){
    this.hits++
    this.load+=force
    this.lastPeak=location/force
    this.rest=0
   }
 }
 tear(span,end,force){
  const p=this.points[end?count:0]
  if(end)this.right=false
  else this.left=false
  this.yielded=true
  this.torn=span.time
  span.buckles.push({x:p.x,y:p.y,z:p.z,power:clamp(force/282000,.24,1),type:'joint',brace:true,time:span.time,id:-span.braceSerial++})
 }
 step(span,dt){
  if(this.frozen)return
  this.age+=dt
  const pts=this.points,host=span.edges[this.i][0]
  if(this.left)endpoint(span,this.i,...this.a,top)
  if(this.right)endpoint(span,this.i,...this.b,bottom)
  if(this.rest>1.47&&!host.pose){
   // Differential motion of the gussets must wake a sleeping member.
   // Translating one end alone quietly stores a large elastic strain.
   const a=this.left?top:bottom,b=this.right?bottom:top
   const p=pts[this.left?0:count],q=pts[this.right?count:0]
   let x=a.x-p.x,y=a.y-p.y,z=a.z-p.z
   const err=abs(b.x-q.x-x)+abs(b.y-q.y-y)+abs(b.z-q.z-z)
   if(err<.00027&&x*x+y*y+z*z<dt*dt*.46){
    for(let r of pts){r.x+=x;r.y+=y;r.z+=z;r.vx=x/dt;r.vy=y/dt;r.vz=z/dt}
    return
   }
   this.rest=0
  }
  const anchored=this.left||this.right
  for(let p of pts)advance(p,dt,1-dt*(p.y<0?2.73:anchored?(this.yielded?.642:.22):.026))
  if(this.left)moveEnd(pts[0],top)
  if(this.right)moveEnd(pts[count],bottom)
  // The strip may stop on a brace, tear it off, or slide past an end.
  for(let panel of span.panels[this.i]){
    if(!panel.pose||panel.body===host.body)continue
    if((panel.lane===0)!==(this.e<0))continue
    const slab=span.groups[panel.body]
    if(slab.frozen||slab.age>5.24)continue
    this.press(panel,slab,dt)
  }
  let strain=0,at=0
  for(let k=0;k<count;k++){
   let g=abs(distance(pts[k],pts[k+1])/this.segment-1)
   if(g>strain){strain=g;at=(k+.5)/count}
  }
  this.peak=max(this.peak,this.load/dt)
  const limit=(this.w>.4?183000:113000)*(.92+.078*(this.i%3))
  if(this.load>limit*dt*.53||strain>.032)this.yielded=true
  if(anchored&&(!this.torn||span.time-this.torn>.137)){
   if(this.load>limit*dt||strain>(this.torn?.146:.041)){
    let end=this.left&&this.right?(this.load?this.lastPeak:at)>.5:this.right
    this.tear(span,end,this.load/dt)
   }
  }
  this.load=0
  const h=this.segment
  for(let k=0;k<4;k++){
   // The long ties resist bending. They lose stiffness as bolts pop.
   for(let i=0;i<count-1;i++)project(pts[i],pts[i+2],2*h,this.yielded?.114:.92,!i&&this.left,i===count-2&&this.right)
   for(let i=0;i<count;i++){
     const j=k%2?count-i-1:i
     project(pts[j],pts[j+1],h,.982,!j&&this.left,j===count-1&&this.right)
   }
  }
  let energy=0,peakY=-1e3
  for(let p of pts){
   integrate(p,1/dt)
   peakY=max(peakY,p.y)
   const energy2=p.vx*p.vx+p.vy*p.vy+p.vz*p.vz
   energy+=energy2
  }
  if(peakY< -8)this.frozen=true
  if((this.left||this.right)&&this.age>5.73&&energy<2.89)this.rest+=dt
  else this.rest=0
 }
}
export function openBraceBay(span,i,e){
 let edge=span.edges[i][e<0?0:1]
 if(edge.stays)return
 edge.stays=true
 let x=e*11.14
 for(let j=0;j<2;j++){
   let u=j*.5,v=u+.5
   const insert=(a,b,w,h,d)=>span.braces.push(new Brace(span,i,e,a,b,w,h,d))
   insert([x,-8.48,u],[0,-8.48,u],.536,.45,167)
   insert([x,-8.48,u],[0,-8.48,v],.24,.24,73)
   insert([0,-8.48,u],[x,-8.48,v],.24,.24,73)
   insert([x,-8.48,u],[0,-1,u],.269,.31,83)
   insert([x,-.87,u],[0,-8.48,u],.25,.27,79)
 }
}
export function updateBraces(span,dt){
 const bins=span.braceBins
 for(let list of bins)if(list.length)list.length=0
 for(let b of span.braces){
  if(b.frozen)continue
  b.step(span,dt)
  let z0=1e4,z1=-1e4,y0=1e4,y1=-1e4
  for(let p of b.points){
    z0=min(z0,p.z);z1=max(z1,p.z);y0=min(y0,p.y);y1=max(y1,p.y)
  }
  b.near=z0;b.far=z1;b.low=y0;b.high=y1
  const start=max(0,ground(-z1-.44)),end=min(N-1,ground(-z0+.44))
  b.bin=start
  for(let j=start;j<=end;j++)bins[j].push(b)
 }
 while(span.buckles.length&&span.buckles[0].time<span.time-6)span.buckles.shift()
}
