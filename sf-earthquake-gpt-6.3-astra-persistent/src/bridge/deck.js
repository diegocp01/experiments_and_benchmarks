import {movingBraces} from './bracing.js'
import * as T from 'three'
import {N,STEP,ground} from '../math.js'
import {boundaries,patternFor} from '../physics/fracture.js'
import {fractureSkin} from './splinters.js'
import {block,linkedBarrier} from './divider.js'
import {edges} from './lips.js'
import {Fabrication,PAINT,LIT,SHADE,BRONZE,RUST,SEAM,ROAD,CONCRETE,RUBBER,MARK,GLOW,STEEL,EDGE} from './materials.js'
const V=(x,y,z)=>new T.Vector3(x,y,z)
const l=STEP,{abs,max,min}=Math
function iBeam(g,x,y,z,X,Y,Z,w,h,c){
 const a=V(X-x,Y-y,Z-z).normalize(),m=V(0,1,0)
 if(abs(a.y)>.96)m.set(0,0,1)
 let u=V().crossVectors(m,a).normalize(),v=V().crossVectors(a,u).normalize()
 const q=new T.Quaternion().setFromRotationMatrix(new T.Matrix4().makeBasis(u,v,a))
 const cx=(x+X)/2,cy=(y+Y)/2,cz=(z+Z)/2,k=Math.hypot(x-X,y-Y,z-Z)
 g.box(cx,cy,cz,w*.19,h,k,c,q)
 for(let f of [-1,1])g.box(cx+v.x*h*.46*f,cy+v.y*h*.46*f,cz+v.z*h*.46*f,w,h*.11,k,c,q)
}
function barrier(g,detail){
 if(!detail){g.coat(CONCRETE).box(0,.381,-l*.5,.291,.716,l,0x98948b);return}
 for(let i=0;i<15;i++)block(g,-l/15*(i+.5),i,0,detail)
}
function railing(g,e,d,opening=0){
 const curb=e*9.49,outer=e*13.12
 g.coat(CONCRETE).box(e*11.34,-.085,-l*.5,3.68,.385,l,0xbcb1a2)
 g.coat().box(curb,.215,-l*.5,.211,.42,l,0x8a4532)
 g.box(curb,.432,-l*.5,.245,.046,l,PAINT)
 g.box(curb-e*.106,.16,-l*.5,.018,.018,l,SEAM)
 g.box(curb,1.077,-l*.5,.083,.082,l,LIT)
 if(d){
 for(let u of [.595,.8])g.box(curb,u,-l*.5,.015,.015,l,SHADE)
 for(let j=0;j<4;j++){
 let z=-j*l/4
 g.box(curb+e*.033,.683,z,.069,.64,.077,PAINT)
 g.beam(curb+e*.033,.98,z,curb,1.075,z,.075,.072,LIT)
 g.box(curb+e*.028,.47,z,.142,.063,.18,SHADE)
 }
 }else for(let j=0;j<4;j++)g.box(curb,.672,-j*l/4,.065,.81,.063,PAINT)
 const through=opening?l-11.12:l,mid=opening*5.56-l*.5
 g.box(outer,.244,mid,.151,.19,through,SHADE)
 g.box(outer,1.365,mid,.193,.147,through,PAINT)
 if(d)g.box(outer,1.45,mid,.224,.026,through,LIT)
 // Outer sidewalk pickets are closely spaced. Reduce thickness at distance.
 let pickets=d===2?60:d===1?44:24
 for(let j=0;j<pickets;j++){
 let z=-(j+.5)*l/pickets
 if(Math.abs(z-mid)>through*.5)continue
 g.box(outer,.819,z,.08,1.01,d?.092:.211,PAINT)
 }
 if(d){
 for(let z=0;z<4;z++){
 let pos=-z*l/4
 if(Math.abs(pos-mid)>through*.5)continue
 g.box(outer,.797,pos,.232,1.29,.127,PAINT)
 g.box(outer,.215,pos,.306,.21,.287,SHADE)
 g.box(e*11.34,.108,pos,3.42,.009,.016,0x5b554d)
 }
 for(let x of [10.41,11.43,12.45])g.box(e*x,.108,-l*.5,.02,.009,l,0x8b7e72)
 }
 if(d===2){
 const profile=new T.CylinderGeometry(.026,.027,.018,7)
 const q=new T.Quaternion().setFromAxisAngle(V(0,0,1),-e*Math.PI*.5)
 for(let k=0;k<48;k++)for(let y of [.082,.357])g.coat(EDGE).add(profile,curb-e*.111,y,-(k+.5)*l/48,1,1,1,0x9a543c,q)
 g.coat()
 for(let j=0;j<8;j++)g.box(curb-e*.105,.251,-l*j/8,.022,.032,.04,0x57291c)
 }
}
function truss(g,e,d,open=false){
 let x=e*11.14
 g.coat()
 if(!d){
 for(let h of [-.86,-8.48])g.box(x,h,-l*.5,.568,.62,l,PAINT)
 for(let j=0;j<2;j++){
 g.box(x,-4.67,-l*.5*j,.414,7.62,.45,SHADE)
 g.beam(x,j?-.86:-8.48,-l*.5*j,x,j?-8.48:-.86,-l*.5*(j+1),.362,.47,PAINT)
 }
 if(open)return
 g.beam(x,-8.48,0,0,-8.48,-l,.3,.29,SHADE)
 g.box(x*.5,-8.46,0,abs(x),.43,.4,SHADE)
 return
 }
 for(let h of [-.86,-8.48]){
 iBeam(g,x,h,0,x,h,-l,.683,.743,PAINT)
 for(let j=0;j<2;j++){
 let z=-j*l/2
 g.box(x,h,z,.751,1.08,.95,SHADE)
 g.box(x,h,z,.72,.73,1.79,PAINT)
 if(d>1){
 for(let f of [-1,1])for(let u of [-.4,-.14,.14,.4]){
 g.box(x+e*.389,h+u,z+f*.304,.043,.055,.056,0xb46648)
 }
 }
 }
 }
 for(let j=0;j<2;j++){
 let z=-j*l/2
 iBeam(g,x,-.86,z,x,-8.48,z,.58,.47,PAINT)
 for(let f of [-1,1]){
 g.beam(x+.149*f,j?-.87:-8.48,z,x+.149*f,j?-8.48:-.87,z-l/2,.106,.37,f>0?PAINT:SHADE)
 }
 g.box(x,-4.67,z,.68,.24,.65,PAINT)
 g.box(x,-4.67,z,.68,.43,.41,PAINT)
 if(!open){
 iBeam(g,x,-8.48,z,0,-8.48,z,.536,.45,PAINT)
 g.beam(x,-8.48,z,0,-8.48,z-l/2,.24,.24,SHADE)
 g.beam(0,-8.48,z,x,-8.48,z-l/2,.24,.24,SHADE)
 g.beam(x,-8.48,z,0,-1,z,.269,.31,SHADE)
 g.beam(x,-.87,z,0,-8.48,z,.25,.27,PAINT)
 }
 g.beam(x,-3.26,z,13.04*e,-.51,z,.25,.26,SHADE)
 }
 if(d===2)for(let j=0;j<12;j++){
 let z=-j*l/12
 g.box(x,-4.6,z,.34,.07,.16,SEAM)
 }
}
function pavement(g,a,b,d){
 // Vertices at intermediate stations keep surface contact smooth under twist.
 let rows=d===2?12:d===1?4:1,cols=d===2?Math.ceil((b-a)/.8):1
 g.coat(ROAD)
 for(let j=0;j<rows;j++)for(let k=0;k<cols;k++){
 let x=a+(b-a)*k/cols,X=a+(b-a)*(k+1)/cols,z=-l*j/rows,Z=-l*(j+1)/rows
 g.quad(V(x,0,z),V(X,0,z),V(X,0,Z),V(x,0,Z),0xffffff)
 }
}
function face(g,a,b,d){
 g.coat(RUBBER).box((a+b)*.5,-.296,-l/2,b-a,.32,l,0x342e2b)
 g.coat().box((a+b)*.5,-.51,-l/2,b-a,.15,l,0x49271e)
 g.box((a+b)*.5,-.941,0,b-a,.75,.54,BRONZE)
 if(d){
 for(let j=0;j<4;j++){
 let z=-l*j/4
 g.box((a+b)*.5,-.89,z,b-a,.689,.15,SHADE)
 g.box((a+b)*.5,-1.26,z,b-a,.09,.54,PAINT)
 }
 let w=Math.floor((b-a)/.51)
 for(let k=0;k<w;k++)g.box(a+(b-a)*(k+.5)/w,-.634,-l/2,.196,.2,l,RUST)
 for(let x of [-6.32,-3.16,.32,3.16,6.32])if(x>a&&x<=b){
 for(let j=1;j<=4;j++){
 let z=-j*l/4+.06
 g.coat(MARK).box(x,.018,z,.088,.033,.069,x===.32?0xec9b25:0xf5ead8)
 g.coat(EDGE).box(x,.01,z,.097,.015,.079,0x393635)
 }
 }
 }
}
function strip(j,d,skin=false){
 const b=new Fabrication(),a=boundaries[j],end=boundaries[j+1]
 if(skin){pavement(b,a,end,d);return b.geo()}
 face(b,a,end,d)


 return b.geo()
}
function createPool(scene,material,geometry,cast=true){
 const g=new T.InstancedBufferGeometry().copy(geometry)
 // BufferGeometry.copy changes the inherited instancing flag in some builds.
 const alloc=()=>new T.InstancedBufferAttribute(new Float32Array(N*4),4).setUsage(T.DynamicDrawUsage)
 const a=alloc(),b=alloc(),u=alloc(),v=alloc()
 g.setAttribute('north',a);g.setAttribute('south',b);g.setAttribute('acrossA',u);g.setAttribute('acrossB',v)
 const mesh=new T.Mesh(g,material.deck)
 mesh.customDepthMaterial=material.depth
 mesh.castShadow=cast;mesh.receiveShadow=true;mesh.frustumCulled=false
 mesh.name='Orthotropic roadway';scene.add(mesh)
 let n=0
 return {
 add(p,A,B,median=false){
 let xmid=(boundaries[p.lane]+boundaries[p.lane+1])*.5
 let ao=p.pose
 if(ao){
 a.setXYZW(n,ao.x0,ao.y0,ao.z0,p.s);b.setXYZW(n,ao.x1,ao.y1,ao.z1,p.crack)
 u.setXYZW(n,ao.ux0,ao.uy0,ao.uz0,p.lane);v.setXYZW(n,ao.ux1,ao.uy1,ao.uz1,p.open)
 }else{
 const off=p.drop-p.tilt*xmid
 a.setXYZW(n,A.x+(median?A.median:0),A.y+off,-A.s,p.s);b.setXYZW(n,B.x+(median?B.median:0),B.y+off,-B.s,p.crack)
 u.setXYZW(n,1,A.r+p.tilt,0,p.lane);v.setXYZW(n,1,B.r+p.tilt,0,p.open)
 }
 n++
 },
 commit(){g.instanceCount=n;mesh.visible=n>0;if(n)a.needsUpdate=b.needsUpdate=u.needsUpdate=v.needsUpdate=true;n=0}
 }
}
export function roadway(scene,materials){
 const lod=[0,1,2].map(d=>[0,1,2,3].map(j=>createPool(scene,materials,strip(j,d),d>0)))
 const skins=[0,1,2].map(d=>[0,1,2,3].map(j=>createPool(scene,materials,strip(j,d,true),false)))
 const cracks=Array.from({length:12},(_,i)=>createPool(scene,materials.torn,fractureSkin(i)))
 const sides=[0,1,2].map(d=>[-1,1].map(e=>{
 let g=new Fabrication();railing(g,e,d);truss(g,e,d)
 return createPool(scene,materials,g.geo(),d>0)
 }))
 const braces=movingBraces(scene,materials)
 const released=[0,1,2].map(d=>[-1,1].map(e=>{
   let g=new Fabrication();railing(g,e,d);truss(g,e,d,true)
   return createPool(scene,materials,g.geo(),d>0)
 }))
 const returns=[1,-1].map(s=>[-1,1].map(e=>{
  let g=new Fabrication();railing(g,e,2,s);truss(g,e,2)
  return createPool(scene,materials,g.geo(),true)
 }))
 const median=[0,1,2].map(d=>{let g=new Fabrication();barrier(g,d);return createPool(scene,materials,g.geo(),d>0)})
 const chain=linkedBarrier(scene,materials)
 const lip=edges(scene,materials,createPool)
 const ready=lip.prepare()
 const plates=[0,1,2,3].map(j=>{
 let g=new Fabrication(),a=boundaries[j],b=boundaries[j+1]
 g.coat(RUBBER).box((a+b)*.5,.008,0,b-a,.015,.511,0x171611)
 for(let f of [-1,1]){
 g.coat(EDGE).box((a+b)*.5,.019,.2*f,b-a,.017,.122,0x6e6156)
 let k=Math.round((b-a)/.165)
 for(let i=0;i<k;i++)g.box(a+(b-a)*(i+(f>0?.25:.75))/k,.02,.03*f,.066,.016,.22,0x8e8273)
 }
 return createPool(scene,materials,g.geo(),false)
 })
 function update({span,camera,quality}){
 braces(span);chain.begin()
 const cx=camera.position.x,s=-camera.position.z,cy=camera.position.y
 for(let i=0;i<N;i++){
 let A=span.nodes[i],B=span.nodes[i+1],d2=(s-A.s-l/2)**2+cx*cx+(cy-A.y)**2
 if(A.y< -20&&B.y< -20&&!span.panels[i].some(p=>p.pose&&p.pose.y0> -20))continue
 let d=d2<(quality===2?4200:1850)?2:d2<(quality===0?14500:39000)?1:0
 let row=span.panels[i]
 if(A.chain&&d2<176400)chain.draw(span,i)
 else median[d].add(row[0],A,B,true)
 for(let k=0;k<2;k++){
 let edge=span.edges[i][k]
 let opening=i===44||i===128?0:i===45||i===129?1:-1
 if(!edge.pose||Math.max(edge.pose.y0,edge.pose.y1)>-15)
  (edge.stays?released[d]:opening<0||!d?sides[d]:returns[opening])[k].add(edge,A,B)
 }
 for(let j=0;j<4;j++){
 let p=row[j]
 if(p.drop< -106)continue
 lod[d][j].add(p,A,B)
 if(p.exposed){
  let dLip=d2
  if(p.pose){
   let a=p.pose
   dLip=(cx-(a.x0+a.x1)/2)**2+(cy-(a.y0+a.y1)/2)**2+(s+(a.z0+a.z1)/2)**2
  }
  if(dLip<27600)lip.add(p,A,B,dLip<(quality===2?800:quality?289:96))
 }
 if(p.crack>.018&&d2<(quality===2?16100:quality?7225:2090))cracks[patternFor(i,j)].add(p,A,B)
 else skins[d][j].add(p,A,B)
 if(d2<46000&&[22,45,66,108,129,152].includes(i))plates[j].add(p,A,B)
 }
 }
 for(let list of [lod,skins,sides,returns,released])for(let band of list)for(let p of band)p.commit()
 for(let p of cracks)p.commit()
 chain.end()
 lip.commit()
 for(let p of median)p.commit()
 for(let plate of plates)plate.commit()
 }
 return Object.assign(update,{ready})
}
