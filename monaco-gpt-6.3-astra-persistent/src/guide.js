import * as T from 'three'
import {sample} from './track.js'
import {at,vec,root} from './world/mesh.js'

// A braking cue is a prediction from the current tire/wing state and the speed
// envelope, never a constraint on the car. The control line shares its spline
// with the traffic simulation and the dark rubber on the asphalt.
export function guidance(scene){
 const group=root(scene),N=96,verts=new Float32Array(N*24),colors=new Float32Array(N*32)
 const g=new T.BufferGeometry(),idx=[]
 for(let i=0;i<N*2;i++){
  let j=i*4;idx.push(j,j+1,j+2,j,j+2,j+3)
 }
 g.setIndex(idx);g.setAttribute('position',new T.BufferAttribute(verts,3).setUsage(T.DynamicDrawUsage))
 g.setAttribute('color',new T.BufferAttribute(colors,4).setUsage(T.DynamicDrawUsage))
 let m=new T.MeshBasicMaterial({vertexColors:true,transparent:true,depthWrite:false,side:T.DoubleSide,polygonOffset:true,polygonOffsetFactor:-2,toneMapped:false,forceSinglePass:true})
 let ribbon=new T.Mesh(g,m)
 ribbon.frustumCulled=false;ribbon.name='Corner speed guidance';ribbon.renderOrder=2;group.add(ribbon)
 const coast=new T.Color(0xffbf35),brake=new T.Color(0xff4329),drive=new T.Color(0x2be8a5)
 return {group,update(sim,state,show=true){
   group.visible=!!(show&&state.assistLine&&sim.player.finish==null)
   if(!group.visible)return
   const c=sim.player,base=Math.floor(c.s/3.5)*3.5
   const margin=1.024*(1-.175*c.wing-.18*c.suspension-.07*c.wheels[0].wear)
   let k=0,z=0
   for(let j=0;j<N;j++){
     const s=base+j*3.5,ds=s-c.s
     const a=sample(s),b=sample(s+1.33),d=sim.line(s),e=sim.line(s+1.33)
     const predicted=Math.sqrt(Math.max(0,c.v*c.v+2*Math.max(ds,0)*Math.min(12.3,815/Math.max(c.v,11))))
     const allowed=sim.target(s+1)*margin
     const over=Math.min(sim.path.pace(s)+1.7,predicted)-allowed
     const decel=(sim.target(s)-sim.target(s+3))*Math.min(predicted,allowed)/3
     const color=(over>2.5||decel>5.7&&predicted>=allowed-2)?brake:(over>-.6||decel>3.5&&predicted>allowed-7)?coast:drive
     const alpha=.67*T.MathUtils.smoothstep(ds,1.3,5.2)*(1-T.MathUtils.smoothstep(ds,98,244))
     const pt=v=>{verts[k++]=v.x;verts[k++]=v.y;verts[k++]=v.z;colors[z++]=color.r;colors[z++]=color.g;colors[z++]=color.b;colors[z++]=alpha}
     for(const side of [-1,1]){
      pt(at(a,d+side*.43,.024));pt(at(a,d+side*.43,.024,.58))
      pt(at(b,e,.024));pt(at(b,e,.024,-.58))
     }
   }
   g.attributes.position.needsUpdate=g.attributes.color.needsUpdate=true
 }}
}
export function contactOverlay(scene){
 const g=root(scene),mats=[0xf75844,0x5ae3f7,0xf8dd41].map(color=>new T.LineBasicMaterial({color,transparent:true,opacity:.85,depthTest:false,depthWrite:false,toneMapped:false}))
 const frame=new T.EdgesGeometry(new T.BoxGeometry(1.9,1.16,5.285).translate(0,.58,-.1875))
 const volumes=Array.from({length:22},()=>{
  const lines=new T.LineSegments(frame,mats[1]);g.add(lines);lines.renderOrder=4000;return lines
 })
 const r=new Float32Array(480*12)
 const geo=new T.BufferGeometry()
 geo.setAttribute('position',new T.BufferAttribute(r,3).setUsage(T.DynamicDrawUsage))
 const band=new T.LineSegments(geo,mats[2])
 band.frustumCulled=false;band.renderOrder=4001;g.add(band);g.visible=false
 return function update(sim,cars,display){
   g.visible=display
   if(!g.visible)return
   let j=0
   for(let s=Math.floor(sim.player.s)-70;s<Math.floor(sim.player.s)+170;s++){
     const a=sample(s),b=sample(s+1)
     for(const side of [-1,1])for(const h of [.06,.99])for(const p of [a,b]){
       let v=at(p,side*p.half,h)
       r[j++]=v.x;r[j++]=v.y;r[j++]=v.z
     }
   }
   geo.attributes.position.needsUpdate=true
   for(let c of sim.cars){
     const box=volumes[c.id],model=cars[c.id].root
     box.visible=model.visible
     box.material=c.contacts.length||c.impact>.33?mats[0]:mats[1]
     box.position.copy(model.position);box.quaternion.copy(model.quaternion)
   }
 }
}
