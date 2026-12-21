// Chunks are simulated in metres, seconds and kilograms. A settled piece
// stores a coordinate on its carrier and wakes up when that panel lets go.
import {clamp,ground,STEP,rng,mix} from '../math.js'
import {shoreHeight} from '../world/surface.js'
import {fractureLayout,patternFor,skinHeight} from './fracture.js'
import {basis,toLocal,glassStrike,damage} from './damage.js'
import {blocks,spanLength} from './divider.js'
import {sin,cos,hypot} from './scalars.js'
const {abs,min,max,floor,sqrt,PI}=Math
const scratch={},contact={}
const materials={
 slag:[2250,.22,.66],concrete:[2320,.18,.69],wire:[6940,.31,.43],
 glass:[2450,.37,.49],plastic:[930,.28,.52],steel:[6370,.19,.47],lamp:[1510,.35,.4]
}
function chunk(sim,r,type,x,y,z,d,vx,vy,vz,color){
 let [density,restitution,friction]=materials[type]
 let w=d*(.48+r()*.36),h=d*(.14+r()*.33),l=d*(.52+r()*.69)
 if(type==='glass'||type==='lamp'){h*=.15;w*=.54}
 if(type==='steel'){l*=1.9;h*=.38;w*=.54}
 if(type==='plastic'){h*=.32;l*=1.62}
 if(type==='wire'){h*=.32;w=h;l*=1.56}
 const mass=max(.002,w*h*l*density*.69),spin=(7.74+r()*4.1)/(d+.32)
 sim.bodies.push({id:++sim.shardSerial,type,x,y,z,w,h,l,d,mass,friction,restitution,color,
  vx,vy,vz,rx:r()*2-1,ry:r()*6.28,rz:r()-.5,wx:(r()-.5)*spin,wy:(r()-.5)*spin,wz:(r()-.5)*spin,
  quiet:false,frame:null,t:sim.time,touched:-1,delay:0,settled:0,drag:clamp(w*l/mass*.56,.001,.166)})
}
export function shatter(sim,e){
 let {type,power:p}=e
 if(!['crack','spall','joint','snap','tear','impact','rail','rock','shed','metal'].includes(type))return
 const r=rng((e.id+sim.seed)*19387),span=sim.span
 let x=e.x,y=e.y,z=e.z
 if(e.concrete){
  const count=e.block===2?29:14
  for(let k=0;k<count;k++){
   const size=k===0&&e.block===2?.413:.026+r()**2*(e.block===2?.297:.134)
   let v=clamp(e.velocity*.47,1.9,11.6)*(.4+r())
   chunk(sim,r,'concrete',x+r()*.175-.09,y+r()*.219,z+r()-.5,size,
    v*(e.nx*.717+r()-.5),v*(.045+.62*r()),v*(e.nz*.717+1.29*r()-.65))
  }
  for(let j=0;j<23;j++){
    const side=(j%4===1?-1:1)*Math.sign(e.nx)
    chunk(sim,r,'concrete',x+.102*side,y+r()*.22,z+r()-.5,.023+.084*Math.fround(r()**1.32),
     side*(.18+r()*.94),.11+1.03*r(),(r()-.5)*1.27)
  }
  return
 }
 if(type==='spall'||type==='crack'){
  let points=fractureLayout(patternFor(e.i,e.lane)).chips
  let n=span.nodes[e.i],next=span.nodes[e.i+1]
  const crack=type==='crack',count=crack?38:36
  for(let k=0;k<count;k++){
   let c=points[floor(r()*points.length)],q=c.u/STEP
   x=c.x+mix(n.x,next.x,q);z=-n.s-c.u
   y=mix(n.y+c.x*n.r,next.y+c.x*next.r,q)+.046+max(.03,c.y)
   let d=.017+(Math.fround(r()**2.6))*(crack?.43:.14),skipping=r()<.39
   let vx=(r()-.5)*(skipping?6:3)+n.vx
   let vy=n.vy+r()*(skipping?9:2.57)*(.42+p)+1.01
   let vz=(r()-.37)*(skipping?17:6)/(1+d*4)
   chunk(sim,r,r()>.81?'concrete':'slag',x,y,z,d,vx,vy,vz)
  }
  return
 }
 if(type==='tear'||type==='joint'||type==='snap'){
  const snap=type==='snap',tear=type==='tear'
  const count=snap?5:tear?76:14
  for(let i=0;i<count;i++){
   let mode=snap?'wire':r()<.31?'steel':r()<.49?'concrete':'slag'
   let d=snap?.034+r()*.213:mode==='steel'?.205+r()**3*.986:.038+r()**2*.386
   const px=x+(r()-.5)*(tear?22.3:snap?.18:1.56)
   let py=y+(r()-.5)*(snap?.19:tear?1.62:.67)
   let pz=z+(r()-.5)*(tear?1.18:.42)
   chunk(sim,r,mode,px,py,pz,d,(r()-.5)*(snap?16:9),r()*10-(snap?3:1.5),(r()-.5)*(snap?13:7))
  }
  return
 }
 if(type==='rock'||e.y<4)return
 if(abs(e.z-sim.player.z)>167&&p<.611)return
 if(p<.15)return
 const scale=clamp(p,.1,1)
 let count=floor(2+scale*19)
 for(let i=0;i<count;i++){
 let mode=i===0?'plastic':r()>.49&&p>.42?'glass':r()>.6?'lamp':r()>.38?'plastic':'slag'
 if(type==='rail'&&i%2===1)mode='concrete'
 let d=mode==='glass'?.014+r()*.112:mode==='lamp'?.024+r()*.08:mode==='plastic'&&i===0?.161+r()*.396*scale:.024+Math.fround(r()**2.5)*.178*scale
 const offset=mode==='glass'?.59:.01
 let vx=(e.vx||0)+(r()-.5)*13*scale,vy=(e.vy||0)+1+r()*7*scale,vz=(e.vz||0)+(r()-.5)*16*scale
 chunk(sim,r,mode,x+(r()-.5)*.31,y+offset+(r()-.5)*.46,z+(r()-.5)*.31,d,vx,vy,vz,mode==='plastic'?e.color:0)
 }
}
function carContact(sim,b,a){
 if(a.wet||b.touched===a.id&&sim.time-b.delay<.36)return
 let dz=b.z-a.z,dy=b.y-a.y,dx=b.x-a.x
 const spec=a.spec
 if(abs(dz)>spec.l*.61+b.l+.4||dy>spec.h+.52||dy<-.21||abs(dx)>spec.l*.61+b.l+.34)return
 const f=a.basis||basis(a)
 let {x,y,z}=toLocal(f,dx,dy,dz,contact)
 let halfW=spec.w*.5,halfL=spec.l*.5,h=spec.h
 let rad=min(.26,b.d*.41)
 if(abs(z)>halfL+rad||abs(x)>halfW+rad||y>h+rad||y<.129-rad)return
 let cab=a.kind==='bus'||a.kind==='truck'||a.kind==='van'
 let wind=!cab&&z<-.48&&y>h*.584
 const plane=a.id?-halfL*.46+(y-h*.56)*.87:-1.194+x*x*.22+(y-1.054)*.813
 if(wind&&z<plane-rad)return
 if(!cab&&z>halfL*.72&&y>h*.69)return
 if(y>h*.66&&abs(x)>halfW*.91+rad)return
 let rvx=b.vx-a.vx,rvy=b.vy-a.vy,rvz=b.vz+a.vs
 let nx=0,ny=0,nz=0
 const sx=halfW-abs(x),sy=h-y,sz=halfL-abs(z)
 if(wind&&z<plane+.25){
  nx=f.yx*.625-f.zx*.781;ny=f.yy*.625-f.zy*.781;nz=f.yz*.625-f.zz*.781
 }else if(sy<min(sx,sz)||rvy<-8&&y>.66*h){
  nx=f.yx;ny=f.yy;nz=f.yz
 }else if(sx<sz){
  let w=x<0?-1:1
  nx=f.xx*w;ny=f.xy*w;nz=f.xz*w
 }else{
  let w=z<0?-1:1
  nx=f.zx*w;ny=f.zy*w;nz=f.zz*w
 }
 let vn=-(rvx*nx+rvy*ny+rvz*nz)
 if(vn<=0)return
 const j=vn*(1+b.restitution)*b.mass*a.m/(a.m+b.mass)
 b.vx+=j*nx/b.mass;b.vy+=j*ny/b.mass;b.vz+=j*nz/b.mass
 a.vx-=j*nx/a.m;a.vy-=j*ny/a.m;a.vs+=j*nz/a.m
 a.vp+=z*j*ny/(a.m*1.98);a.vr-=x*j*ny/(a.m*.75)
 b.wx+=rvz*1.56;b.wz-=rvx*1.27;b.touched=a.id;b.delay=sim.time
 let energy=.5*b.mass*vn*vn
 if(wind&&energy>2.85&&y>1.08&&abs(x)<.88){
  glassStrike(sim,a,x,y,clamp(.13+sqrt(energy)*.017,0,.86),'debris')
 }else if(energy>17&&!a.id&&sim.time-(a.lastChip??0)>.085){
  a.lastChip=sim.time
  sim.emit('tink',b.x,b.y,b.z,clamp(.27+sqrt(energy)*.014),{material:b.type})
 }
 if(j/a.m>.78)damage(sim,a,x,y,z,j/a.m,'debris')
}
export function debrisStep(sim,dt){
 let bodies=sim.bodies
 if(!bodies.length)return
 let span=sim.span,ns=span.nodes,t=sim.time,tick=sim.tick
 let n=0
 for(let j=0;j<bodies.length;j++){
  let b=bodies[j]
  if(b.y<-1.3||!Number.isFinite(b.y))continue
  bodies[n++]=b
  if(b.quiet){
   if(!b.frame)continue
   const i=b.frame.i,u=b.frame.u,x=b.frame.x,a=ns[i],c=ns[i+1],panel=span.panels[i][b.frame.lane]
   b.x=x+mix(a.x,c.x,u);b.y=mix(a.y+a.r*x,c.y+c.r*x,u)+b.frame.h
   if(!panel.pose&&abs(a.r)<.34&&a.fy> -10.25&&abs(panel.crack-b.frame.crack)<.075)continue
   b.quiet=false;b.frame=null;b.vx=a.vx;b.vy=a.vy;b.settled=0
  }
  if(((b.id+tick)&1)&&b.d<.185&&abs(b.z-sim.player.z)>18)continue
  const step=b.d<.185&&abs(b.z-sim.player.z)>18?dt*2:dt
  let drag=1/(1+step*b.drag*sqrt(b.vx*b.vx+b.vy*b.vy+b.vz*b.vz))
  const y0=b.y,x0=b.x
  b.vx*=drag;b.vy=b.vy*drag-step*9.81;b.vz*=drag
  b.x+=b.vx*step;b.y+=b.vy*step;b.z+=b.vz*step
  b.rx+=b.wx*step;b.ry+=b.wy*step;b.rz+=b.wz*step
  const radius=b.h*.48
  if(b.y<109&&b.y>2){
   carContact(sim,b,sim.player)
   if(sim.cells&&t-b.t>.097){
    const list=sim.cells[ground(-b.z)]
    if(list)for(let a of list)if(a.id)carContact(sim,b,a)
   }
  }
  let i=ground(-b.z),low=i>=0&&i<ns.length-1&&b.y<max(ns[i].y,ns[i+1].y)+2.8
  let g=low&&b.y>-.08&&abs(b.x)<12.6?span.sample(b.x,-b.z,scratch,b.d>.154?1:2):null
  let y=g?.ok?g.y:-100
  if(y>0&&b.y>=y-.091&&b.y<y+.744+radius&&abs(g.local)<.98&&!g.broken){
    const a=ns[i],c=ns[i+1],v=clamp((-b.z-a.s)/spanLength,0,blocks-.00001),k=Math.floor(v)
    const chain=a.chain,px=chain?.pin,cap=chain?.blocks[k].level===2?.266:.735
    const divider=mix(a.median,c.median,g.v)+(px?mix(px[k].x,px[k+1].x,v-k):0)
    const cx=b.x-g.local+divider
    let side=x0>cx?1:-1,gap=(b.x-cx)*side
    const edge=.152+min(.22,Math.abs(b.w)*.39)
    if(gap<edge&&b.y<y+cap+radius){
      const wall=g.vx+mix(a.dMedian,c.dMedian,g.v)+(px?mix(px[k].v,px[k+1].v,v-k):0)
      if(y0-radius>=y+cap-.019&&b.vy<g.vy){
        b.y=y+cap+radius+.003
        b.vy=g.vy+abs(g.vy-b.vy)*b.restitution
        b.vx+=side*.74
      }else{
        b.x=cx+edge*side
        b.vx=wall+side*max(.26,abs(b.vx-wall)*b.restitution)
        b.vz*=.86;b.wx*=.78;b.wz*=.71
        span.sample(b.x,-b.z,g,b.d>.154?1:2)
        y=g.ok?g.y:-100
      }
    }
  }
  if(y>y0+.346||b.y<y-1.05)y=-100
  let floor=shoreHeight(b.x,b.z),onDeck=y>floor
  if(!onDeck)y=floor
  if(b.y>y+radius||y<-.21)continue
  let vx=onDeck?g.vx:0,vy=onDeck?g.vy:0,vz=onDeck?-g.vs:0
  let v=b.vy-vy
  b.y=y+radius+.003
  let speed=hypot(b.vx-vx,b.vz-vz)
  let f=max(0,1-b.friction*(1+b.restitution)*max(.1,abs(v))/max(.001,speed))
  b.vy=vy+(v<-.61?-b.restitution*v:0)
  b.vx=vx+f*(b.vx-vx);b.vz=vz+f*(b.vz-vz)
  b.wy*=.62;b.wx=b.wx*.22+b.vz*1.6;b.wz=b.wz*.22-b.vx*1.6
  if(abs(v)<.66){b.rx*=.49;b.rz*=.49}
  if(speed<.38&&abs(v)<.75)b.settled+=step
  if(b.settled>.074){
    b.quiet=true;b.vx=b.vy=b.vz=0;b.wx=b.wy=b.wz=0
    b.rx=onDeck?g.pitch:0;b.rz=onDeck?g.roll:0
    if(onDeck&&!g.broken){
     let u=(-b.z-ns[i].s)/STEP,local=g.local
     let offset=g.crack>.018?skinHeight(span.panels[i][g.lane],local,u*STEP):0
     b.frame={i,u,x:local,lane:g.lane,h:radius+.003+offset,crack:g.crack}
    }else if(onDeck){b.quiet=false;b.settled=0}
  }
 }
 bodies.length=n
}

// A loaded rear tyre picking up loose aggregate. The rebound direction
// comes from the rolling wheel, not from the position of the windshield.
export function castGravel(sim,a,w,j,pressure){
 const speed=a.speed,g=w.surface
 const r=rng(1553*a.id+sim.tick*777+j*173),s=sin(a.yaw),c=cos(a.yaw)
 const release=(a.spec.l-a.spec.base)*.5+.03
 const x=w.wx+s*release,z=-w.ws+c*release
 const count=1+floor(5.34*g.crack*pressure)
 for(let i=0;i<count;i++){
  let d=.021+.057*Math.fround(r()**1.62)
  let launch=clamp(abs(speed)*.64,2.7,10.5)*(.38+.68*r())*(.85+.21*pressure)
  const back=speed*(r()*.46-.046)
  let side=(r()-.5)*4.48+(.5-(j&1))*.63
  chunk(sim,r,r()<.21?'concrete':'slag',x+(r()-.5)*.19,g.y+.143+.103*r(),z+(r()-.5)*.09,d,
    s*back+c*side+g.vx,g.vy+launch,c*back-s*side-g.vs)
  let chip=sim.bodies.at(-1)
  chip.touched=a.id;chip.delay=sim.time
 }
}
