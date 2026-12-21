// Shared roadway contact geometry. The same member dimensions and four
// station vectors are used by bridge/deck.js and bridge/materials.js.
import {ground,N,STEP,station,clamp,mix,height} from '../math.js'
import {shoreHeight} from '../world/surface.js'
import {carBox,box,collide,surfaceContact,cableContact,beamBox} from './contact.js'
import {enterWater} from './vehicle.js'
import {toWorld} from './damage.js'
import {poseAt} from './frame.js'
import {positionPole} from './poles.js'
import {blockPoint,blocks,spanLength} from './divider.js'
import {plateContacts} from './plates.js'
import {sin,cos} from './scalars.js'
const {min,max,abs,sqrt}=Math
const pt={},pa={},pb={},pc={},pd={},pe={},pg={}
const deck=box()
function edgePoint(span,i,e,x,h,f,p){
 let pose=span.edges[i][e<0?0:1].pose
 if(pose){
  poseAt(pose,x,f,p)
  const dx=pose.x1-pose.x0+x*(pose.ux1-pose.ux0),dz=pose.z1-pose.z0+x*(pose.uz1-pose.uz0),dy=pose.y1-pose.y0+x*(pose.uy1-pose.uy0)
  const a=mix(pose.ux0,pose.ux1,f),b=mix(pose.uy0,pose.uy1,f),c=mix(pose.uz0,pose.uz1,f)
  const ux=b*dz-c*dy,uy=c*dx-a*dz,uz=a*dy-b*dx
  let up=h/max(.0001,sqrt(ux*ux+uy*uy+uz*uz))
  p.x+=ux*up;p.y+=uy*up;p.z+=uz*up
  p.vx=mix(pose.vx0+x*pose.vux0,pose.vx1+x*pose.vux1,f)
  p.vy=mix(pose.vy0+x*pose.vuy0,pose.vy1+x*pose.vuy1,f)
  p.vz=mix(pose.vz0+x*pose.vuz0,pose.vz1+x*pose.vuz1,f)
  const norm=1/max(.0001,sqrt(ux*ux+uy*uy+uz*uz))
  p.nx=ux*norm;p.ny=uy*norm;p.nz=uz*norm
 }else{
  let a=span.nodes[i],b=span.nodes[i+1],r=mix(a.r,b.r,f)
  p.x=x+mix(a.x,b.x,f)-h*r;p.y=mix(a.y,b.y,f)+x*r+h;p.z=-a.s-f*STEP
  p.vx=mix(a.vx,b.vx,f);p.vy=mix(a.vy,b.vy,f)+x*mix(a.vr,b.vr,f);p.vz=0
 }
 return p
}
function member(sim,car,kind,a,b,w,h,part=null){
 const r=max(w,h)*.72
 if(car.x-car.rx>max(a.x,b.x)+r||car.x+car.rx<min(a.x,b.x)-r||
    car.y-car.ry>max(a.y,b.y)+r||car.y+car.ry<min(a.y,b.y)-r||
    car.z-car.rz>max(a.z,b.z)+r||car.z+car.rz<min(a.z,b.z)-r)return 0
 deck.continuous=!part&&(kind==='rail'||kind==='median'||kind==='sidewalk'||kind==='truss'&&abs(a.z-b.z)>5&&abs(a.x-b.x)<1.5)
 const rotated=part&&kind!=='median'&&a.nx!==undefined
 let bb=beamBox(deck,kind,a.x,a.y,a.z,b.x,b.y,b.z,w,h,rotated?a.nx:0,rotated?a.ny:1,rotated?a.nz:0,(a.vx+b.vx)*.5,(a.vy+b.vy)*.5,(a.vz+b.vz)*.5,part)
 return bb?collide(sim,car,bb):0
}
function railContacts(sim,car,i,e){
 const a=car.body,span=sim.span
 let pose=span.edges[i][e<0?0:1].pose
 let sign=e===0?-1:e
 if(e===0)pose=span.panels[i][0].pose
 const n=span.nodes[i],b=span.nodes[i+1]
 let x=e*9.49,w=e?.215:.31,h=e?.454:.735
 if(!e){
   let section=pose?span.groups[span.panels[i][0].body]:null
   let d=-car.z-n.s,radius=car.rz+.219
   const chain=n.chain
   if(!pose&&(abs(car.x-n.x)>car.rx+abs(b.x-n.x)+.74+(chain?.limit||0)||d>STEP+radius||d< -radius))return
   let from=chain&&!pose?max(0,Math.floor((d-radius)/spanLength)):0
   let to=chain&&!pose?min(blocks,Math.ceil((d+radius)/spanLength)):blocks
   for(let k=from;k<to;k+=chain?1:blocks){
     const height=chain?.blocks[k].level===2?.266:.735
     const end=k+(chain?1:blocks)
     blockPoint(span,i,k,height*.5,pa);blockPoint(span,i,end,height*.5,pb)
     deck.station=i
     member(sim,car,'median',pa,pb,w,height,section)
   }
   return
 }
 if(e&&n.poles&&!pose){
  const m=n.poles[e<0?0:1]
  positionPole(m,n)
  if(abs(car.z-m.z)<car.rz+.18+abs(m.uz)*8.28&&abs(car.x-m.x)<car.rx+.18+abs(m.ux)*8.28){
   deck.continuous=false
   let o=beamBox(deck,'post',m.x,m.y+.13,m.z,m.x+m.ux*8.28,m.y+m.uy*8.28,m.z+m.uz*8.28,.16,.16,0,1,0,0,0,0)
   if(o){o.pole=m;collide(sim,car,o)}
  }
 }
 if(!pose){
  if(abs(car.x-x-n.x)>car.rx+abs(n.x-b.x)+.84||car.y+car.ry<min(n.y,n.y+x*n.r,b.y+x*b.r)-.2)return
 }
 let part=pose?span.groups[span.edges[i][e>0?1:0].body]:null
 edgePoint(span,i,sign,x,h*.5,0,pa)
 edgePoint(span,i,sign,x,h*.5,1,pb)
 member(sim,car,'rail',pa,pb,w,h,part)
 edgePoint(span,i,e,x,1.055,0,pa);edgePoint(span,i,e,x,1.055,1,pb)
 member(sim,car,'rail',pa,pb,.101,.095,part)
 if(pose&&n.poles){
  const m=n.poles[e<0?0:1]
  pa.x=m.x;pa.y=m.y;pa.z=m.z
  pa.vx=m.vx;pa.vy=m.vy;pa.vz=m.vz
  pa.nx=m.rx;pa.ny=m.ry;pa.nz=m.rz
  pb.x=m.x+8.21*m.ux;pb.y=m.y+8.21*m.uy;pb.z=m.z+8.21*m.uz
  pb.vx=m.vx+8.21*m.hvx;pb.vy=m.vy+8.21*m.hvy;pb.vz=m.vz+8.21*m.hvz
  member(sim,car,'post',pa,pb,.208,.208,part)
 }
 if(e*car.x<10.81&&!pose)return
 edgePoint(span,i,e,e*13.12,.72,0,pa);edgePoint(span,i,e,e*13.12,.72,1,pb)
 member(sim,car,'rail',pa,pb,.154,1.33,part)
 edgePoint(span,i,e,e*11.34,-.082,0,pa);edgePoint(span,i,e,e*11.34,-.082,1,pb)
 member(sim,car,'sidewalk',pa,pb,3.68,.373,part)
}
function trussContacts(sim,car,i){
 const a=car.body,span=sim.span
 const y=span.nodes[i].y
 if(!span.edges[i][0].pose&&(car.y+car.ry<y-14||car.y-car.ry>y+.16))return
 for(let e of [-1,1]){
  let x=e*11.14,edge=span.edges[i][e<0?0:1],part=edge.pose?span.groups[edge.body]:null
  edgePoint(span,i,e,x,-8.48,0,pa);edgePoint(span,i,e,x,-8.48,1,pb)
  member(sim,car,'truss',pa,pb,.683,.743,part)
  edgePoint(span,i,e,x,-.86,0,pa);edgePoint(span,i,e,x,-.86,1,pb)
  member(sim,car,'truss',pa,pb,.683,.743,part)
  for(let k=0;k<2;k++){
   let u=k*.5,v=u+.5
   edgePoint(span,i,e,x,-8.48,u,pa);edgePoint(span,i,e,0,-8.48,u,pb)
   edgePoint(span,i,e,0,-8.48,v,pc);edgePoint(span,i,e,x,-.86,u,pd)
   edgePoint(span,i,e,0,-1,u,pe)
   if(!edge.stays){
    member(sim,car,'truss',pa,pb,.536,.45,part)
    member(sim,car,'truss',pa,pc,.24,.24,part)
   }
   member(sim,car,'truss',pd,pa,.574,.47,part)
   if(!edge.stays){
    member(sim,car,'truss',pd,pb,.25,.27,part)
    member(sim,car,'truss',pa,pe,.269,.31,part)
   }
   edgePoint(span,i,e,x,-8.48,v,pe)
   if(!edge.stays)member(sim,car,'truss',pb,pe,.24,.24,part)
   if(!k)edgePoint(span,i,e,x,-.86,v,pe)
   member(sim,car,'truss',k?pd:pa,pe,.4,.37,part)
  }
 }
}
function chassis(sim,o){
 const a=o.body,b=a.basis,w=a.spec.w*.452,l=a.spec.l*.447
 const front=-l+(a.crushF||0),rear=l-(a.crushB||0),roof=b.yy<.4
 const count=roof?8:4
 const lower=a.spec.h*.094
 for(let i=0;i<count;i++){
 let x=(i&1)?w:-w,y=i>3?a.spec.h*.931:lower,z=i&2?rear:front
 if(i>3){x*=.78;z*=.64}
 toWorld(a,x,y,z,pt)
 let g=sim.span.sample(pt.x,-pt.z,pg,a.id?1:0)
 if(!g.ok||pt.y>g.y||g.y-pt.y>max(.84,abs(a.vy)*.07)||o.y+.35<g.y)continue
 surfaceContact(sim,o,pt.x,g.y,pt.z,g,g.y-pt.y)
 }
}
function shore(sim,o){
 const a=o.body
 const y=shoreHeight(o.x,o.z)
 if(y>.01&&o.y-o.ry<y){
   pg.roll=shoreHeight(o.x+.5,o.z)-shoreHeight(o.x-.5,o.z)
   pg.pitch=shoreHeight(o.x,o.z-.5)-shoreHeight(o.x,o.z+.5)
   pg.vx=pg.vy=pg.vs=0
   surfaceContact(sim,o,o.x,y,o.z,pg,y+o.ry-o.y,'bank')
   if(!a.id&&sim.mode==='drive')a.stranded=true
 }else if(o.y-o.ry<-.1)enterWater(sim,a)
}
export function roadContacts(sim,o){
 const a=o.body,s=-o.z,span=sim.span,i=ground(s)
 if(i<0||i>=N)return
 const n=span.nodes[i],g=a.ground
 let low=o.y-o.ry
 let unstable=a.contact<4||abs(a.roll)>.42||abs(a.pitch)>.38
 if(unstable||a.wheels.some(w=>w.compression>.131))chassis(sim,o)
 if(o.y<63)shore(sim,o)
 if(a.wet)return
 let start=max(0,ground(s-o.rz-.91)),end=min(N-1,ground(s+o.rz+.91))
 if(span.nodes[start-1]?.poles?.some(m=>m.broken))start--
 if(end<N-1&&span.nodes[end+1].poles?.some(m=>m.broken))end++
 let local=o.x-n.x
 const edge=abs(local)>9.49-o.rx-1.2,median=abs(local)<o.rx+1.22+(n.chain?.limit||0)
 const below=low<n.y-1.12&&o.y+o.ry>n.y-14||unstable&&g.broken
 const fixture=n.poles&&(abs(n.lamp)>.062||n.poles[0].broken||n.poles[1].broken)
 if(span.braces.length)for(let j=start;j<=end;j++)for(let beam of span.braceBins[j]){
   if(j>start&&beam.bin<j||o.z-o.rz>beam.far+.41||o.z+o.rz<beam.near-.41||
      low>beam.high+.41||o.y+o.ry<beam.low-.41)continue
   const pts=beam.points
   for(let k=1;k<pts.length;k++)member(sim,o,'truss',pts[k-1],pts[k],beam.w,beam.h,beam)
 }
 if(unstable||low<n.y-.15||g.broken||span.fallingBins[i].length)plateContacts(sim,o,start,end)
 for(let j=start;j<=end;j++)for(let beam of span.frameBins[j]){
   if(j>start&&-beam.hi<span.nodes[j].s||o.z-o.rz>beam.hi||o.z+o.rz<beam.lo)continue
   const k=span.groups[beam.body]
   if(o.x-o.rx>k.xmax+9||o.x+o.rx<k.xmin-9||low>k.ymax+9||o.y+o.ry<k.ymin-2)continue
   const id=beam.i
   if(span.panels[id][0].body===beam.body)railContacts(sim,o,id,0)
   railContacts(sim,o,id,-1);railContacts(sim,o,id,1)
   if(low<k.ymax)trussContacts(sim,o,id)
 }
 if(!edge&&!median&&!below&&!unstable&&!fixture)return
 for(let j=start;j<=end;j++){
 if(span.edges[j][0].pose)continue
 if(median||span.panels[j][0].pose)railContacts(sim,o,j,0)
 if(edge||span.edges[j][0].pose||abs(n.lamp)>.28||span.nodes[j].poles){
 if(local<1||span.edges[j][0].pose)railContacts(sim,o,j,-1)
 if(local>-1||span.edges[j][1].pose)railContacts(sim,o,j,1)
 }
 if(below)trussContacts(sim,o,j)
 }
}
function cables(sim){
 let span=sim.span,cells=sim.cells
 for(let line of span.ropes){
   let c=line.segments[1]
   if(!c.active||line.age>10.5&&abs(span.nodes[line.i].s+sim.player.z)>180)continue
   let mass=clamp(c.rest*42,38,139)
   for(let j=1;j<c.points.length;j++){
    let p=c.points[j]
    if(p.y>106||p.y<1)continue
    let i=ground(-p.z)
    for(let k=i-1;k<=i+1;k++){
     let entries=cells[k];if(!entries)continue
     for(let a of entries){
      let o=sim.boxes[a.id]
      if(abs(p.z-o.z)>o.rz+.12||abs(p.x-o.x)>o.rx+.12||abs(p.y-o.y)>o.ry+.12)continue
      cableContact(sim,o,p,mass,line)
     }
    }
   }
 }
}
export function allocateContacts(sim){
 sim.cells=Array.from({length:N},()=>[])
 sim.boxes=Array.from({length:sim.traffic.length+1},box)
 sim.activeCars=[];sim.pairs=[]
}
export function indexTraffic(sim){
 let bins=sim.cells,active=sim.activeCars
 for(let c of bins)c.length=0
 active.length=0
 function add(a){
 if(a.wet||a.offstage)return
 let i=ground(-a.z)
 if(!bins[i])return
 bins[i].push(a);active.push(a);a.cell=i
 }
 add(sim.player)
 for(let a of sim.traffic)add(a)
}
export function collisions(sim){
 const {boxes,activeCars,cells,pairs}=sim
 pairs.length=0
 for(let a of activeCars){
  if(sim.time<17.76&&abs(a.z-sim.player.z)>165)continue
  const o=carBox(a,boxes[a.id])
  roadContacts(sim,o)
 }
 for(let a of activeCars){
 if(sim.time<17.76&&abs(a.z-sim.player.z)>165)continue
 let o=boxes[a.id],i=a.cell
 for(let k=i-1;k<=i+1;k++){
  let entries=cells[k];if(!entries)continue
  for(let b of entries){
   if(a.id>=b.id)continue
   let v=boxes[b.id]
   if(abs(o.z-v.z)>o.rz+v.rz+.061||abs(o.x-v.x)>o.rx+v.rx+.061||abs(o.y-v.y)>o.ry+v.ry+.04)continue
   pairs.push(o,v)
  }
 }
 }
 for(let it=0;it<3;it++)for(let k=0;k<pairs.length;k+=2)collide(sim,pairs[k],pairs[k+1],it===0)
 if(sim.span.ropes.length)cables(sim)
}
