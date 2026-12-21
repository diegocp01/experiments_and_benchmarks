// Articulated space frames. Each original truss bay has twelve edge,
// twelve face diagonal and four space diagonal constraints. Top chords
// provide bilinear frames shared by rendering and wheel probes.
import {clamp,mix,STEP,station} from '../math.js'
import {shoreHeight} from '../world/surface.js'
import {treadHeight,skinHeight,boundaries} from './fracture.js'
import {lipHeight} from './lips.js'
import {sin,cos,atan2} from './scalars.js'
const {sqrt,min,max,abs}=Math
const gravity=9.81
export function point(x,y,z,vx=0,vy=0,vz=0){
 return {x,y,z,vx,vy,vz,x0:x,y0:y,z0:z}
}
export function advance(a,dt,damping=1){
 a.x0=a.x;a.y0=a.y;a.z0=a.z
 a.x+=a.vx*dt*damping;a.y+=(a.vy*damping-gravity*dt)*dt;a.z+=a.vz*dt*damping
}
export function integrate(a,inv){
 a.vx=(a.x-a.x0)*inv;a.vy=(a.y-a.y0)*inv;a.vz=(a.z-a.z0)*inv
}
export function constrain(a,b,l,k=.5){
 const x=b.x-a.x,y=b.y-a.y,z=b.z-a.z,d=sqrt(x*x+y*y+z*z)||1e-5
 let f=k*(1-l/d)
 a.x+=x*f;a.y+=y*f;a.z+=z*f
 b.x-=x*f;b.y-=y*f;b.z-=z*f
 return d-l
}
export function poseAt(p,x,v,out){
 out.x=mix(p.x0+x*p.ux0,p.x1+x*p.ux1,v)
 out.y=mix(p.y0+x*p.uy0,p.y1+x*p.uy1,v)
 out.z=mix(p.z0+x*p.uz0,p.z1+x*p.uz1,v)
 return out
}
const corners=['x','y','z','u']
export class FallingSection{
 constructor(span,first,last,x1,x2,lane=-1,pin=1,tag='span'){
 this.first=first;this.last=last;this.x1=x1;this.x2=x2;this.lane=lane
 this.tag=tag;this.at=span.time
 this.length=(last-first)*STEP;this.width=x2-x1
 this.depth=lane===-1?7.62:lane===0||lane===3?3.4:.74
 this.mass=this.length*this.width*(lane===-1?651:461)
 this.age=0;this.wet=0;this.frozen=false
 this.faces=[];this.points=[];this.bars=[];this.pins=[];this.fluid=0
 this.firstImpact=0;this.atRest=0;this.shore=0
 for(let i=first;i<last;i++){
  for(let p of span.panels[i])if((p.lane===lane||lane<0)&&!p.pose){
   p.pose={};p.body=span.groups.length;p.failed=span.time;p.crack=1;this.faces.push(p)
  }
 }
 const count=last-first
 // Preserve every cross beam, including its instantaneous displacement,
 // twist and velocity. Adjacent truss bays share their end section. Keeping
 // the six cross ties gives them finite stiffness while still allowing sag.
 for(let u=0;u<=count;u++)for(let k=0;k<4;k++){
   const lower=k&2,x=k&1?x2:x1,node=span.nodes[first+u]
   const depth=lower?this.depth:0
   let y=node.y+x*node.r-depth
   const sign=k&1?1:-1
   let j=.59*sin(first*1.714+lane)
   let free=pin>0?1-u/count:u/count
   let vx=node.vx+depth*node.vr+.078*j*free
   let vy=node.vy+x*node.vr-(.64+j*.36)*free+(j*.19+sin(first)*.183)*sign*free
   let vz=clamp((u/count-.5)*.31+.12*j,-1,1)
   let p=point(x+node.x+depth*node.r,y,-node.s,vx,vy,vz)
   p.inv=4*count/this.mass;p.loadX=p.loadY=p.loadZ=0
   if(!u||u===count)p.inv*=2
   this.points.push(p)
 }
 for(let u=0;u<count;u++)for(let k=1;k<8;k++)for(let j=0;j<k;j++){
   if(u&&k<4)continue
   const a=this.points[u*4+k],b=this.points[u*4+j],l=sqrt((a.x-b.x)**2+(a.y-b.y)**2+(a.z-b.z)**2)
   this.bars.push({a,b,l,w:a.inv/(a.inv+b.inv)})
 }
 // Previously connected splices are already stressed. Preserve that rest
 // shape when the pin tears, without introducing a catapult impulse.
 if(pin){
  let end=pin>0?count*4:0,ni=pin>0?last:first
  let duration=lane===-1?2.63+.92*cos(first*1.19):.70+.29*sin(first)
  if(tag==='ramp')duration=4.15
  for(let k=0;k<2;k++){
   const weak=(first%2===1)===(k===1)
   this.pins.push({a:this.points[end+k],node:ni,offset:k?x2:x1,alive:true,
    limit:duration*(weak?.76:1.09),fatigue:0,impulse:0})
  }
 }
 this.write(0)
 }
 // Equal and opposite reactions at the local bilinear coordinates. Applying
 // them to the mass points keeps torque from an off-centre impact.
 force(i,v,x,fx,fy,fz){
  let start=(i-this.first)*4,u=clamp((x-this.x1)/this.width)
  for(let j=0;j<4;j++){
   let p=this.points[start+(j&1)+(j>1?4:0)]
   let w=(j&1?u:1-u)*(j>1?v:1-v)
   p.loadX+=w*fx;p.loadY+=w*fy;p.loadZ+=w*fz
  }
 }
 impulse(x,y,z,jx,jy,jz){
  // Mass-weighted least-distance support localizes the impulse on the
  // ladder, before the next projection shares it with the rest of the span.
  let denom=0
  for(let p of this.points){
   let q=1/(10+(x-p.x)**2+(y-p.y)**2+(z-p.z)**2)
   p.contactFactor=q*q
   denom+=q*q
  }
  for(let p of this.points){
   let w=p.contactFactor*p.inv/denom
   p.vx+=jx*w;p.vy+=jy*w;p.vz+=jz*w
  }
 }
 write(invdt){
 let pts=this.points
 this.xmin=this.zmin=this.ymin=Infinity;this.xmax=this.zmax=this.ymax=-Infinity
 for(let pt of pts){this.xmin=min(this.xmin,pt.x);this.xmax=max(this.xmax,pt.x);this.ymin=min(this.ymin,pt.y);this.ymax=max(this.ymax,pt.y);this.zmin=min(this.zmin,pt.z);this.zmax=max(this.zmax,pt.z)}
 for(let panel of this.faces){
   let p=panel.pose
   for(let k=0;k<2;k++){
    const idx=(panel.i+k-this.first)*4
    let a=pts[idx],b=pts[idx+1]
    const ax=a.x,ay=a.y,az=a.z
    let ux=(b.x-ax)/this.width,uy=(b.y-ay)/this.width,uz=(b.z-az)/this.width
    let x=ax-ux*this.x1,y=ay-uy*this.x1,z=az-uz*this.x1
    if(!k){
      p.vx0=(x-p.x0)*invdt||0;p.vy0=(y-p.y0)*invdt||0;p.vz0=(z-p.z0)*invdt||0
      p.vux0=(ux-p.ux0)*invdt||0;p.vuy0=(uy-p.uy0)*invdt||0;p.vuz0=(uz-p.uz0)*invdt||0
      p.x0=x;p.y0=y;p.z0=z;p.ux0=ux;p.uy0=uy;p.uz0=uz
    }else{
      p.vx1=(x-p.x1)*invdt||0;p.vy1=(y-p.y1)*invdt||0;p.vz1=(z-p.z1)*invdt||0
      p.vux1=(ux-p.ux1)*invdt||0;p.vuy1=(uy-p.uy1)*invdt||0;p.vuz1=(uz-p.uz1)*invdt||0
      p.x1=x;p.y1=y;p.z1=z;p.ux1=ux;p.uy1=uy;p.uz1=uz
    }
   }
   panel.drop=.5*(p.y0+p.y1)-panel.base;panel.tilt=.5*(p.uy0+p.uy1)
   panel.open=min(8,abs(panel.drop)*.35+this.age*.16)
   // A bilinear patch cannot extend beyond the extrema of its corners.
   // Cull before the Jacobian solve, even for sections nearly edge-on.
   const lo=boundaries[panel.lane],hi=boundaries[panel.lane+1]
   const x0=p.x0+lo*p.ux0,x1=p.x1+lo*p.ux1,x2=p.x0+hi*p.ux0,x3=p.x1+hi*p.ux1
   const z0=p.z0+lo*p.uz0,z1=p.z1+lo*p.uz1,z2=p.z0+hi*p.uz0,z3=p.z1+hi*p.uz1
   p.left=min(x0,x1,x2,x3)-.009;p.right=max(x0,x1,x2,x3)+.009
   p.near=min(z0,z1,z2,z3)-.009;p.far=max(z0,z1,z2,z3)+.009
 }
 }
 step(dt,span){
 if(this.frozen)return
 this.age+=dt;let inv=1/dt
 let fluid=0,touch=0
 for(let a of this.points){
  a.floor=shoreHeight(a.x,a.z)
  if(a.floor>-.1&&a.y<a.floor+1.5){
   a.dx=clamp(shoreHeight(a.x+.5,a.z)-shoreHeight(a.x-.5,a.z),-3,3)
   a.dz=clamp(shoreHeight(a.x,a.z+.5)-shoreHeight(a.x,a.z-.5),-3,3)
  }else a.dx=a.dz=0
  let wet=a.floor>0?0:clamp(-a.y/4)
  fluid+=wet/this.points.length
  if(!this.wet&&wet){
    this.wet=span.time;this.firstImpact=Math.abs(a.vy)
    let power=clamp(Math.sqrt(this.mass/520000)*(.51+this.firstImpact*.018),.22,1)
    span.emit('splash',a.x,0,a.z,power,{mass:this.mass,velocity:this.firstImpact,index:this.first,normal:[a.vx,a.vz]})
  }
  if(a.loadX||a.loadY||a.loadZ){
   a.vx+=dt*a.inv*a.loadX;a.vy+=dt*a.inv*a.loadY;a.vz+=dt*a.inv*a.loadZ
   a.loadX=a.loadY=a.loadZ=0
  }
  advance(a,dt,1-dt*(.015+wet*2.61))
  if(wet)a.y+=dt*dt*gravity*.59*wet
 }
 for(let g of this.pins)g.impulse=0
 for(let k=0;k<5;k++){
  for(let j=0;j<this.bars.length;j++){
    let {a,b,l,w}=this.bars[k%2?this.bars.length-1-j:j]
    let x=b.x-a.x,y=b.y-a.y,z=b.z-a.z,g=.991*(1-l/(sqrt(x*x+y*y+z*z)||.00001))
    let p=w*g,q=g-p
    a.x+=x*p;a.y+=y*p;a.z+=z*p
    b.x-=x*q;b.y-=y*q;b.z-=z*q
  }
  for(let link of this.pins)if(link.alive){
   const n=span.nodes[link.node],a=link.a
   const x=n.x+link.offset-a.x,y=n.y+n.r*link.offset-a.y,z=-n.s-a.z
   link.impulse+=sqrt(x*x+y*y+z*z)*inv
   a.x+=x*.63;a.y+=y*.63;a.z+=z*.63
  }
  for(let a of this.points)if(a.floor>-.1){
   const depth=a.floor+a.dx*(a.x-a.x0)+a.dz*(a.z-a.z0)-a.y
   if(depth<=0)continue
   if(!this.shore){
    this.shore=span.time
    span.emit('rock',a.x,a.floor,a.z,clamp(this.mass/750000,.31,1),{mass:this.mass})
   }
   const corr=min(.244,depth*.82/(1+a.dx*a.dx+a.dz*a.dz))
   a.x-=corr*a.dx;a.z-=corr*a.dz;a.y+=corr
   a.x=mix(a.x,a.x0,.115);a.z=mix(a.z,a.z0,.115)
   touch++
  }
 }
 for(let g of this.pins)if(g.alive){
   g.fatigue+=dt*(.83+clamp(g.impulse*.41,0,1))
   const n=span.nodes[g.node]
   n.vy-=dt*min(g.impulse*1.65,.83)*(this.lane===-1?1:.24)
   if(g.fatigue>=g.limit||n.fall&&this.age>.24){
    g.alive=false
    span.emit('joint',g.a.x,g.a.y,g.a.z,this.lane===-1?.89:.43,{i:g.node,load:g.impulse*this.mass*.125*inv})
   }
 }
 let energy=0
 for(let a of this.points){
  integrate(a,inv)
  if(touch>0){a.vx*=.956;a.vz*=.956;a.vy*=.969}
  energy+=a.vx*a.vx+a.vy*a.vy+a.vz*a.vz
 }
 if(this.shore&&energy<3.25){this.atRest+=dt;if(this.atRest>.46)this.frozen=true}
 else this.atRest=0
 if(this.wet&&fluid>=.47&&this.fluid<.47){
  let a=this.points
  let x=(a[0].x+a[a.length-3].x)*.5,z=(a[0].z+a[a.length-3].z)*.5
  span.emit('splash',x,0,z,this.lane===-1?.92:.28,{mass:this.mass*.42,velocity:this.firstImpact*.74})
 }
 this.fluid=fluid
 this.write(inv)
 if(this.ymax< -14) this.frozen=true
 }
}

export function intersectFace(panel,x,z,out,lo,hi,detail=0){
 const p=panel.pose
 if(x<p.left||x>p.right||z<p.near||z>p.far)return false
 let v=.5,r=(lo+hi)*.5
 // Invert the bilinear footprint using the local tangent Jacobian.
 let dx,dz,sx,sz,det
 for(let j=0;j<3;j++){
  dx=mix(p.ux0,p.ux1,v);dz=mix(p.uz0,p.uz1,v)
  sx=p.x1-p.x0+r*(p.ux1-p.ux0);sz=p.z1-p.z0+r*(p.uz1-p.uz0)
  det=dx*sz-dz*sx
  if(det>-.2)return false
  let ex=x-(mix(p.x0,p.x1,v)+r*dx),ez=z-(mix(p.z0,p.z1,v)+r*dz)
  r+=(ex*sz-ez*sx)/det;v+=(ez*dx-ex*dz)/det
 }
 if(r<lo-.003||r>hi+.003||v<-.0002||v>1.0002)return false
 let dy=mix(p.uy0,p.uy1,v),sy=p.y1-p.y0+r*(p.uy1-p.uy0),y=mix(p.y0,p.y1,v)+r*dy
 if(y< -3||y+.35<out.y)return false
 if(detail!==2){
   let high=(detail===1?skinHeight:treadHeight)(panel,r,v*STEP)
   if(panel.exposed)high=max(high,lipHeight(panel,r,v*STEP))
   y+=high
 }
 if(y<out.y)return false
 out.vx=mix(p.vx0+r*p.vux0,p.vx1+r*p.vux1,v)
 out.vy=mix(p.vy0+r*p.vuy0,p.vy1+r*p.vuy1,v)
 out.vs=-mix(p.vz0+r*p.vuz0,p.vz1+r*p.vuz1,v)
 out.roll=(dy*sz-sy*dz)/det;out.pitch=(dy*sx-dx*sy)/det
 out.y=y;out.ok=true;out.dx=x-r;out.local=r;out.lane=panel.lane;out.i=panel.i;out.crack=1;out.broken=true;out.v=v
 return true
}
