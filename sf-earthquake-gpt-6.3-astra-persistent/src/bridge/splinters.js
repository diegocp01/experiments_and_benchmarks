// Fractured road skin, aggregate faces and the steel ribs under a torn splice.
import * as T from 'three'
import {STEP,rng} from '../math.js'
import {boundaries,fractureLayout} from '../physics/fracture.js'
import {Fabrication,ROAD,CONCRETE,EDGE,STEEL,RUBBER} from './materials.js'

export function fractureSkin(k){
 const g=new Fabrication(),change=[]
 const layout=fractureLayout(k)
 const r0=rng(0x9a31+k*1301)
 function push(v,y,h,n,shade,m,grain=0,shear=0){
  g.pos.push(v.x,y,-v.u);g.uv.push(v.x,-v.u)
  g.nor.push(...n);g.finishes.push(m)
  change.push(v.vx,h,-v.vu)
  // The top uses Y/Z for its distances from fractured edges. Side faces
  // retain illumination baked into aggregate, from the lip down to steel.
  if(m===ROAD)g.rgb.push(shade,grain,shear)
  else g.rgb.push(shade,shade*.878,shade*.765)
 }
 const up=[0,1,0]
 const loose=[]
 for(let cell of layout.cells){
  let {vertices:v,center:c,shade:a,shear}=cell
  let n=v.length,base=g.pos.length/3
  push(c,0,c.vy,up,a,ROAD,0,shear)
  for(let e of v)push(e,0,e.vy,up,a,ROAD,.945+.055*e.wear,shear)
  for(let j=0;j<n;j++){
   let v1=v[j],v2=v[(j+1)%n]
   g.index.push(base,base+j+1,base+(j+1)%n+1)
   let dx=v2.x-v1.x,du=v2.u-v1.u,d=Math.hypot(dx,du)
   if(d<.000025)continue
   const axis=[du/d,0,dx/d]
   let i=g.pos.length/3
   let shade=(.10+.14*r0())*(.78+.53*shear)
   push(v1,0,v1.vy,axis,shade,CONCRETE);push(v1,-.137,0,axis,.009,CONCRETE)
   push(v2,-.137,0,axis,.009,CONCRETE);push(v2,0,v2.vy,axis,shade*.77,CONCRETE)
   g.index.push(i,i+1,i+2,i,i+2,i+3)
   if(r0()<shear*.156&&v1.vy>-.092)loose.push([v1,c])
  }
 }
 // Aggregate retained in tar at the fracture lip. These little tetrahedra
 // are buried at zero strain, then emerge with the shard under them.
 for(let [v,c] of loose){
  const d=.008+.026*r0()**2,b=.024+.25*r0(),s=.08+.18*r0()
  const x=v.x*(1-b)+c.x*b,u=v.u*(1-b)+c.u*b
  const y=v.vy*(1-b)+c.vy*b
  let points=[]
  for(let j=0;j<4;j++){
   let a=j*2.094+b*11,r=(j===3?.22:.55+r0()*.68)*d
   let p={x:x+r*Math.cos(a),u:u+r*Math.sin(a),vx:v.vx,vu:v.vu}
   let height=d*(j===3?.73+r0()*.39:-.08-r0()*.37)
   points.push({p,height})
  }
  for(let j=0;j<3;j++){
   let i=g.pos.length/3
   let a=j*2.094+b*11+1.047
   const normal=[.66*Math.cos(a),.75,-.66*Math.sin(a)]
   for(let t of [points[j],points[(j+1)%3],points[3]])push(t.p,-d*1.23,y+t.height+d*1.23,normal,s,CONCRETE)
   g.index.push(i,i+1,i+2)
  }
 }
 // Projecting reinforcement cages, underside conduits and fasteners curl
 // out at the ends of the splice. Baked only into fractured instances.
 const j=Math.floor(k/3),lo=boundaries[j],hi=boundaries[j+1],r=rng(k+127)
 for(let z of [0,-STEP]){
 let f=z===0?1:-1
 for(let a=lo+.11;a<hi;a+=.125+.147*r()){
  let width=.011+r()*.024,run=.12+r()*.64
  let y=-.27-r()*.072,dy=-r()*run*.427,ox=(r()-.5)*.19
  let c=r()>.25?0x5e4435:0x9c8c76
  g.coat(EDGE).beam(a,y,z-.06*f,a,y+.01,z+f*run*.37,width,width,c,5)
  g.beam(a,y+.01,z+f*run*.37,a+ox,y+dy,z+f*run,width,width,c,5)
  if(r()<.14){
   g.coat(STEEL)
   g.beam(a,-.946,z,a+.12,-1.241,z+f*run*1.47,.164,.061,0x904332)
   g.beam(a+.12,-1.241,z+f*run*1.47,a+.305,-1.78,z+f*run*1.88,.147,.041,0xb2593c)
  }
 }
 }
 for(let x of [lo,hi]){
 let f=x===lo?-1:1
 for(let z=-.07;z>-STEP;z-=.19+.24*r()){
 let length=.059+r()*.294
 g.coat(EDGE).beam(x,-.37,z,x+f*length,-.36-r()*.123,z+.114*r(),.024,.024,r()>.5?0x5a4034:0x795e4c,5)
 }
 }
 while(change.length<g.pos.length)change.push(0)
 let geometry=g.geo()
 geometry.setAttribute('fractureOffset',new T.Float32BufferAttribute(change,3))
 return geometry
}
