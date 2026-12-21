// Narrow phase. Box coordinates are in world space (positive Z rearward).
// The broad phase is a set of 15.24 m bridge-station bins. Each contact
// resolves linear momentum and moments about the two real centres of mass.
import {clamp} from '../math.js'
import {basis,toWorld,toLocal,damage} from './damage.js'
import {poleImpulse} from './poles.js'
import {hitDivider} from './divider.js'
import {sin,cos} from './scalars.js'
const {sqrt,max,min,abs}=Math
const vec=()=>({x:0,y:0,z:0})
function set(p,x,y,z){p.x=x;p.y=y;p.z=z;return p}
function dot(a,b){return a.x*b.x+a.y*b.y+a.z*b.z}
function cross(a,b,p){return set(p,a.y*b.z-a.z*b.y,a.z*b.x-a.x*b.z,a.x*b.y-a.y*b.x)}
function unit(a){let t=1/(sqrt(dot(a,a))||1);return set(a,a.x*t,a.y*t,a.z*t)}
function add(a,b,k){a.x+=k*b.x;a.y+=k*b.y;a.z+=k*b.z;return a}
export function box(){
 return {body:null,id:0,x:0,y:0,z:0,u:[vec(),vec(),vec()],size:[0,0,0],vx:0,vy:0,vz:0,reach:0,rx:0,ry:0,rz:0,inverse:0,kind:'body',part:null}
}
function bounds(o){
 let [a,b,c]=o.u,[x,y,z]=o.size
 o.rx=abs(a.x)*x+abs(b.x)*y+abs(c.x)*z
 o.ry=abs(a.y)*x+abs(b.y)*y+abs(c.y)*z
 o.rz=abs(a.z)*x+abs(b.z)*y+abs(c.z)*z
}
export function carBox(a,o){
 const b=a.basis||basis(a),h=a.spec.h
 const front=a.crushF||0,back=a.crushB||0
 const center=h*.529
 toWorld(a,0,center,(front-back)*.5,o)
 o.body=a;o.id=a.id;o.inverse=a.inv
 set(o.u[0],b.xx,b.xy,b.xz);set(o.u[1],b.yx,b.yy,b.yz);set(o.u[2],b.zx,b.zy,b.zz)
 o.size[0]=a.spec.w*.496;o.size[1]=h*.449;o.size[2]=(a.spec.l-front-back)*.494
 bounds(o)
 return o
}
// Axis along a girder/curb. The supplied up vector sets its flange plane.
export function beamBox(o,kind,x,y,z,X,Y,Z,w,h,ux,uy,uz,vx,vy,vz,part=null){
 o.kind=kind;o.body=null;o.inverse=part&&!part.frozen?1/part.mass:0;o.id=kind;o.part=part;o.pole=null
 o.x=(x+X)*.5;o.y=(y+Y)*.5;o.z=(z+Z)*.5
 o.vx=vx;o.vy=vy;o.vz=vz
 const [right,up,along]=o.u
 set(along,X-x,Y-y,Z-z);let length=sqrt(dot(along,along))
 if(length<.001)return null
 unit(along);set(up,ux,uy,uz)
 if(abs(dot(up,along))>.965)set(up,0,0,1)
 unit(cross(up,along,right));unit(cross(along,right,up))
 o.size[0]=w*.5;o.size[1]=h*.5;o.size[2]=length*.5
 bounds(o)
 return o
}
function radius(box,n){
 const u=box.u,s=box.size
 return abs(dot(n,u[0]))*s[0]+abs(dot(n,u[1]))*s[1]+abs(dot(n,u[2]))*s[2]
}
const vector=vec(),normal=vec(),tangent=vec(),point=vec(),gap=vec(),candidate=vec()
let penetration=0
function overlap(a,b,v,isEdge=false){
 const dist=dot(gap,v),k=radius(a,v)+radius(b,v)-abs(dist)
 if(k<=0)return false
 if(k<penetration-(isEdge?.012:0)){
  penetration=k
  if(dist<0)set(normal,-v.x,-v.y,-v.z)
  else set(normal,v.x,v.y,v.z)
 }
 return true
}
function axes(a,b){
 let dx=b.x-a.x,dy=b.y-a.y,dz=b.z-a.z
 if(abs(dx)>a.rx+b.rx||abs(dz)>a.rz+b.rz||abs(dy)>a.ry+b.ry)return false
 set(gap,dx,dy,dz);penetration=1e5
 for(let j=0;j<3;j++)if(!overlap(a,b,a.u[j])||!overlap(a,b,b.u[j]))return false
 for(let j=0;j<3;j++)for(let k=0;k<3;k++){
  let dir=cross(a.u[j],b.u[k],candidate)
  if(dot(dir,dir)<.001)continue
  if(!overlap(a,b,unit(dir),true))return false
 }
 return true
}
const polyA=Array.from({length:14},vec),polyB=Array.from({length:14},vec)
function clip(inList,n,list,center,axis,limit,sign){
 let a=inList[n-1],m=0
 let va=sign*(dot(a,axis)-dot(center,axis))-limit
 for(let i=0;i<n;i++){
  let b=inList[i],vb=sign*(dot(b,axis)-dot(center,axis))-limit
  if((va<=0)!==(vb<=0)){
   let t=va/(va-vb);set(list[m++],a.x+t*(b.x-a.x),a.y+t*(b.y-a.y),a.z+t*(b.z-a.z))
  }
  if(vb<=0)set(list[m++],b.x,b.y,b.z)
  a=b;va=vb
 }
 return m
}
function faceIndex(o,n){
 let x=abs(dot(o.u[0],n)),y=abs(dot(o.u[1],n)),z=abs(dot(o.u[2],n))
 return x>y&&x>z?0:y>z?1:2
}
// Clip the incident bumper face against all four edges of the reference
// face. This places a broad rear-end hit near the centre, a side-swipe on
// one corner, and produces an appropriate lever arm even for a long bus.
function contactPoint(a,b){
 let i=faceIndex(a,normal),j=faceIndex(b,normal),sign=1
 if(abs(dot(b.u[j],normal))>abs(dot(a.u[i],normal))+.0001){
 let o=a;a=b;b=o;let k=i;i=j;j=k;sign=-1
 }
 let dist=dot(b.u[j],normal)*sign>0?-b.size[j]:b.size[j]
 let u=(j+1)%3,v=(j+2)%3
 for(let k=0;k<4;k++){
 let p=polyA[k];set(p,b.x,b.y,b.z);add(p,b.u[j],dist)
 add(p,b.u[u],(k===0||k===3?-1:1)*b.size[u]);add(p,b.u[v],(k<2?-1:1)*b.size[v])
 }
 let n=4
 for(let k=0;k<3;k++)if(k!==i){
 n=clip(polyA,n,polyB,a,a.u[k],a.size[k],1);if(!n)break
 n=clip(polyB,n,polyA,a,a.u[k],a.size[k],-1);if(!n)break
 }
 set(point,0,0,0)
 let sum=0
 for(let k=0;k<n;k++){
  let q=polyA[k],depth=radius(a,normal)-sign*(dot(q,normal)-dot(a,normal))
  if(depth<-.008)continue
  let w=clamp(.49+depth/max(.028,penetration),.31,1.6)
  add(point,q,w);add(point,normal,depth*.5*w*sign);sum+=w
 }
 if(sum>.01)set(point,point.x/sum,point.y/sum,point.z/sum)
 else{
  set(point,a.x,a.y,a.z)
  for(let k=0;k<3;k++)add(point,a.u[k],clamp(dot(b,a.u[k])-dot(a,a.u[k]),-a.size[k],a.size[k]))
 }
}
const ca=vec(),cb=vec(),ra=vec(),rb=vec(),rv=vec(),va=vec(),vb=vec(),local=vec(),m1=vec(),m2=vec()
function lever(o,r,c){
 if(o.pole)return set(r,point.x-o.pole.x,point.y-o.pole.y,point.z-o.pole.z)
 if(!o.body)return set(r,0,0,0)
 const a=o.body
 toWorld(a,0,a.cg,a.rear,c)
 return set(r,point.x-c.x,point.y-c.y,point.z-c.z)
}
function velocity(o,r,out){
 if(o.pole){
  const m=o.pole,s=m.wz+m.sway
  return set(out,m.vx-s*r.y,m.vy+s*r.x-m.wx*r.z,m.vz+m.wx*r.y)
 }
 let a=o.body
 if(!a)return set(out,o.vx,o.vy,o.vz)
 const [u,v,w]=o.u
 set(vector,0,0,0);add(vector,u,a.vp);add(vector,v,a.omega);add(vector,w,a.vr)
 cross(vector,r,out)
 out.x+=a.vx;out.y+=a.vy;out.z-=a.vs
 return out
}
function weight(o,r,n){
 if(o.pole){
   cross(r,n,m1)
   return (m1.x*m1.x+m1.z*m1.z)/o.pole.inertia
 }
 const a=o.body
 if(!a)return o.kind==='median'&&!o.part?o.inverse+n.x*n.x/4700:o.inverse
 cross(r,n,m1)
 const [u,v,w]=o.u
 let tx=dot(m1,u),ty=dot(m1,v),tz=dot(m1,w)
 return o.inverse+tx*tx/a.ix+ty*ty/a.iy+tz*tz/a.iz
}
function push(o,r,n,j){
 if(o.pole){poleImpulse(o.pole,r,n,j);return}
 let a=o.body
 if(!a){
  const k=o.part
  if(k&&!k.frozen)k.impulse(point.x,point.y,point.z,j*n.x,j*n.y,j*n.z)
  return
 }
 let impulse=j*a.inv
 a.vx+=n.x*impulse;a.vy+=n.y*impulse;a.vs-=n.z*impulse
 cross(r,n,m1)
 a.vp+=clamp(j*dot(m1,o.u[0])/a.ix,-6,6)
 a.omega+=clamp(j*dot(m1,o.u[1])/a.iy,-5,5)
 a.vr+=clamp(j*dot(m1,o.u[2])/a.iz,-7,7)
 if(!a.id){
  a.ax+=n.x*impulse*13;a.ay+=n.y*impulse*13;a.az-=n.z*impulse*13
 }
}
function slide(o,n,d){
 const a=o.body
 if(!a)return
 let x=d*n.x,y=d*n.y,z=d*n.z
 a.x+=x;a.y+=y;a.z+=z;o.x+=x;o.y+=y;o.z+=z
}
function trauma(sim,o,severity,source,closing){
 const a=o.body
 if(!a)return 0
 let p=toLocal(a.basis,point.x-a.x,point.y-a.y,point.z-a.z,local)
 let power=damage(sim,a,p.x,p.y,p.z,severity,source.kind)
 if(!power)return 0
 if(abs(p.z)>a.spec.l*.398){
  let key=p.z<0?'crushF':'crushB'
  a[key]=min(a.spec.l*.112,(a[key]||0)+power*power*.436)
 }
 if(a.id&&severity>1.12){
  a.stunned=sim.time+clamp(.163+severity*.097,.15,1.56)
  if(severity>4.63)a.skidding=sim.time+min(1.82,.16*severity)
  a.alerted=true
 }
 return power
}
function resolve(sim,a,b,track,rigid){
 lever(a,ra,ca);lever(b,rb,cb)
 velocity(a,ra,va);velocity(b,rb,vb)
 set(rv,va.x-vb.x,va.y-vb.y,va.z-vb.z)
 let approach=dot(rv,normal),j=0,friction=0
 if(approach>0){
  let k=weight(a,ra,normal)+weight(b,rb,normal)
  const COR=approach<1.35?0:rigid?.123:.068+.085*clamp(1-approach/18)
  j=approach*(1+COR)/k
  push(a,ra,normal,-j);push(b,rb,normal,j)
  if(b.kind==='median')hitDivider(sim,b,point,normal,j,approach)
  velocity(a,ra,va);velocity(b,rb,vb)
  set(rv,va.x-vb.x,va.y-vb.y,va.z-vb.z)
  set(tangent,rv.x,rv.y,rv.z);add(tangent,normal,-dot(rv,normal))
  let speed=sqrt(dot(tangent,tangent))
  if(speed>.005){
   unit(tangent)
   const limit=rigid?(b.kind==='rail'?.28:.434):.38
   friction=min(limit*j,speed/(weight(a,ra,tangent)+weight(b,rb,tangent)))
   push(a,ra,tangent,-friction);push(b,rb,tangent,friction)
  }
  if(track&&approach>.85&&j>169){
   const da=j*a.inverse,db=j*b.inverse
   const first=trauma(sim,a,da+.064*approach,b,approach),second=trauma(sim,b,db+.064*approach,a,approach)
   let power=max(first,second)
   if(power>.07){
    let v0=velocity(a,ra,va),v1=velocity(b,rb,vb)
    const type=b.kind==='rail'||b.kind==='median'?'rail':'impact'
    sim.emit(type,point.x,point.y,point.z,power,{a:a.id,b:b.id,other:b.id,closing:approach,impulse:j,energy:j*approach*.5,
      nx:normal.x,ny:normal.y,nz:normal.z,vx:(v0.x+v1.x)*.49,vy:(v0.y+v1.y)*.43,vz:(v0.z+v1.z)*.49,
      color:a.body?.color??b.body?.color,source:b.kind})
   }
  }
 }
 if(track&&(j>131||a.id===0||b.id===0)){
  sim.contacts.push({a:a.id,b:b.id,point:[point.x,point.y,point.z],normal:[normal.x,normal.y,normal.z],impulse:j,friction,closing:approach,depth:penetration})
 }
 let d=min(.359,max(0,penetration-.008))*(rigid?.736:.619)/(a.inverse+b.inverse)
 slide(a,normal,-d*a.inverse);slide(b,normal,d*b.inverse)
 return j
}
export function collide(sim,a,b,track=true){
 if(!axes(a,b))return 0
 // End faces inside a continuous rail are shared with the next segment.
 // Never give a car a longitudinal impulse from the hidden seam.
 if(b.continuous&&abs(dot(normal,b.u[2]))>.69)return 0
 contactPoint(a,b)
 return resolve(sim,a,b,track,!b.body)
}
// Local contacts on curved/twisting asphalt and on the rolling roadbed.
const support=box()
export function surfaceContact(sim,car,x,y,z,g,depth,kind='road',track=true){
 support.kind=kind;support.id=kind
 support.part=kind==='road'&&g.broken?sim.span.groups[sim.span.panels[g.i][g.lane].body]:null
 support.inverse=support.part&&!support.part.frozen?1/support.part.mass:0
 support.vx=g.vx;support.vy=g.vy;support.vz=-g.vs
 set(point,x,y,z)
 unit(set(normal,g.roll,-1,-g.pitch));penetration=depth
 return resolve(sim,car,support,track,true)
}
// The reaction from a cable is capped by the momentum of the participating
// length. The same normal impulse acts back on the tension network.
export function cableContact(sim,o,p,mass,line){
 let a=o.body,f=a.basis,delta=toLocal(f,p.x-o.x,p.y-o.y,p.z-o.z,local)
 let hw=o.size[0]+.066,hh=o.size[1]+.066,hl=o.size[2]+.063
 let x=hw-abs(delta.x),y=hh-abs(delta.y),z=hl-abs(delta.z)
 if(min(x,y,z)<=0)return
 const k=y<=min(x,z)?1:x<z?0:2
 const s=(k===0?delta.x:k===1?delta.y:delta.z)<0?-1:1,n=o.u[k]
 set(normal,n.x*s,n.y*s,n.z*s);set(point,p.x,p.y,p.z);lever(o,ra,ca);velocity(o,ra,va)
 const vn=(va.x-p.vx)*normal.x+(va.y-p.vy)*normal.y+(va.z-p.vz)*normal.z
 if(vn>0){
   const j=vn*1.23/(weight(o,ra,normal)+1/mass)
   push(o,ra,normal,-j)
   p.vx+=j*normal.x/mass;p.vy+=j*normal.y/mass;p.vz+=j*normal.z/mass
   if(vn>3.96&&line.age-(a.ropeAge?.[line.id]??-1)>.36){
    a.ropeAge??={};a.ropeAge[line.id]=line.age
    let power=damage(sim,a,delta.x,delta.y+o.size[1],delta.z,clamp(j/a.m+vn*.12,1,15),'cable')
    sim.emit('metal',p.x,p.y,p.z,max(power,clamp(vn/26)),{vehicle:a.id,impulse:j,cable:line.id})
    sim.contacts.push({a:a.id,b:'cable',impulse:j,normal:[normal.x,normal.y,normal.z],point:[p.x,p.y,p.z],closing:vn})
   }
 }
 const move=min(x,y,z,.16)
 p.x+=normal.x*move;p.y+=normal.y*move;p.z+=normal.z*move
}
