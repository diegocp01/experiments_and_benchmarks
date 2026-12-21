// Contact with the torn end, underside and floor beams of the deck. The
// upward-facing skin is already queried by tyre/chassis probes. These
// solid faces catch a car if it misses the landing or a plate hits its roof.
import {STEP,clamp,mix} from '../math.js'
import {PORT,STARBOARD,NORTH,SOUTH} from './lips.js'
import {boundaries} from './fracture.js'
import {box,beamBox,collide} from './contact.js'
import {poseAt} from './frame.js'

const {abs,max,min,sqrt}=Math
const left={},right={},o=box()
function point(span,q,x,v,out){
 let p=q.pose
 if(p){
   poseAt(p,x,v,out)
   out.vx=mix(p.vx0+x*p.vux0,p.vx1+x*p.vux1,v)
   out.vy=mix(p.vy0+x*p.vuy0,p.vy1+x*p.vuy1,v)
   out.vz=mix(p.vz0+x*p.vuz0,p.vz1+x*p.vuz1,v)
 }else{
   const a=span.nodes[q.i],b=span.nodes[q.i+1]
   out.x=mix(a.x,b.x,v)+x;out.z=-q.s-v*STEP
   out.y=mix(a.y+x*a.r,b.y+x*b.r,v)
   out.vx=mix(a.vx,b.vx,v);out.vy=mix(a.vy+a.vr*x,b.vy+b.vr*x,v);out.vz=0
 }
}
function plate(sim,car,q,part,x0,v0,x1,v1,depth,width,height,kind){
 const span=sim.span,a=left,b=right
 point(span,q,x0,v0,a);point(span,q,x1,v1,b)
 // The top surface is the bilinear interpolant used to draw this lane.
 let dx,dy,dz,rx,ry,rz
 let p=q.pose,x=(x0+x1)*.5,v=(v0+v1)*.5
 if(p){
  dx=p.x1-p.x0+(p.ux1-p.ux0)*x;dy=p.y1-p.y0+(p.uy1-p.uy0)*x;dz=p.z1-p.z0+(p.uz1-p.uz0)*x
  rx=mix(p.ux0,p.ux1,v);ry=mix(p.uy0,p.uy1,v);rz=mix(p.uz0,p.uz1,v)
 }else{
  let n=span.nodes[q.i],m=span.nodes[q.i+1]
  dx=m.x-n.x;dy=m.y-n.y+(m.r-n.r)*x;dz=-STEP
  rx=1;ry=mix(n.r,m.r,v);rz=0
 }
 const X=ry*dz-rz*dy,Y=rz*dx-rx*dz,Z=rx*dy-ry*dx
 const f=1/max(.001,sqrt(X*X+Y*Y+Z*Z)),u=X*f,t=Y*f,w=Z*f
 let ox=u*depth,oy=t*depth,oz=w*depth
 o.continuous=false
 let key=beamBox(o,kind,a.x-ox,a.y-oy,a.z-oz,b.x-ox,b.y-oy,b.z-oz,
  width,height,u,t,w,(a.vx+b.vx)*.5,(a.vy+b.vy)*.5,(a.vz+b.vz)*.5,part)
 if(key)collide(sim,car,key)
}
function sheet(sim,car,p,part){
 let low=car.y-car.ry,high=car.y+car.ry
 let i=p.i,a=sim.span.nodes[i],b=sim.span.nodes[i+1],l=boundaries[p.lane],r=boundaries[p.lane+1]
 if(part){
   let s=p.pose
   if(car.x+car.rx<s.left-1.46||car.x-car.rx>s.right+1.46||
      car.z+car.rz<s.near-1.46||car.z-car.rz>s.far+1.46||low>part.ymax+.16||high<part.ymin-1.3)return
 }else{
   let u=clamp((-car.z-a.s)/STEP),x=car.x-mix(a.x,b.x,u)
   if(x+car.rx<l-.7||x-car.rx>r+.7)return
   let y=mix(a.y+a.r*x,b.y+b.r*x,u)
   let margin=car.rx*abs(mix(a.r,b.r,u))+car.rz*abs((b.y-a.y+x*(b.r-a.r))/STEP)
   if(low>y+margin-.019||high<y-margin-1.36)return
 }
 const e=p.exposed||0
 if(e&PORT)plate(sim,car,p,part,l+.086,0,l+.086,1,.29,.172,.571,'plate')
 if(e&STARBOARD)plate(sim,car,p,part,r-.086,0,r-.086,1,.29,.172,.571,'plate')
 if(e&NORTH)plate(sim,car,p,part,l,.006,r,.006,.29,.176,.571,'plate')
 if(e&SOUTH)plate(sim,car,p,part,l,.994,r,.994,.29,.176,.571,'plate')
 if(!part&&high>a.y+.4||part&&low>part.ymax-.55)return
 // Short transverse floor beams are welded to the orthotropic plate.
 for(let j=0;j<4;j++){
   const v=j*.25
   if(!part&&abs(-car.z-a.s-v*STEP)>car.rz+.67)continue
   plate(sim,car,p,part,l,v,r,v,.942,j?.211:.54,.726,'girder')
 }
 if(part&&car.y<part.ymax)plate(sim,car,p,part,(l+r)*.5,0,(l+r)*.5,1,.514,r-l,.138,'backing')
}
export function plateContacts(sim,car,start,end){
 const span=sim.span
 for(let i=start;i<=end;i++){
   const row=span.panels[i]
   for(let k=0;k<4;k++){
    const p=row[k]
    if(!p.pose&&p.exposed)sheet(sim,car,p,null)
   }
   for(let p of span.fallingBins[i]){
    // A pitched plate can have moved into the next broad-phase cell.
    // Test only the first index shared by this body and the slab.
    if(i>start&&-p.pose.far<span.nodes[i].s)continue
    sheet(sim,car,p,span.groups[p.body])
   }
 }
}
