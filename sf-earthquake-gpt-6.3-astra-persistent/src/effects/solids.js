import * as T from 'three'
import {instances,Batch} from '../geometry.js'
import {rng} from '../math.js'
const {sin,cos,PI,min,max}=Math
function stone(index,count=8){
 let r=rng(index*9481),p=[],q=[],lo=[],hi=[]
 for(let i=0;i<count;i++){
 let a=PI*2*(i+r()*.29)/count
 const d=.325+.22*r()
 lo.push([d*cos(a),-.271-r()*.228,d*sin(a)])
 hi.push([(d+r()*.104)*cos(a)+.061,.316+r()*.213,(d+r()*.072)*sin(a)])
 }
 function tri(a,b,c,brightness){
  let k=brightness*(.87+r()*.225)
  for(let v of [a,b,c]){
   p.push(...v);q.push(k,k,k)
  }
 }
 for(let i=0;i<count;i++){
  let j=(i+1)%count
  let a=lo[i],b=hi[i],c=hi[j],d=lo[j]
  tri(a,b,c,.73);tri(a,c,d,.854)
  tri([0,.47,-.03],c,b,1)
  tri([0,-.456,0],a,d,.52)
 }
 let g=new T.BufferGeometry()
 g.setAttribute('position',new T.Float32BufferAttribute(p,3));g.setAttribute('color',new T.Float32BufferAttribute(q,3))
 g.computeVertexNormals()
 return g
}
function twisted(){
 let b=new Batch()
 b.box(0,0,0,.134,.98,.96,0x773324)
 for(let f of [1,-1])b.box(0,.44*f,0,.973,.104,.99,0xb75236)
 b.box(0,0,.26,.39,.96,.07,0x8f3b26)
 b.box(0,0,.099,.948,.58,.11,0x963727)
 let geo=b.geo().toNonIndexed(),attr=geo.attributes.position
 for(let j=0;j<attr.count;j++){
 const x=attr.getX(j),y=attr.getY(j),z=attr.getZ(j)
 let f=Math.max(0,z)*.61
 attr.setXYZ(j,x+y*f,y-x*f+z*z*.58,z)
 }
 geo.computeVertexNormals();return geo
}
export function solids(scene,maps){
 const aggregate=new T.MeshStandardMaterial({vertexColors:true,roughness:.834})
 aggregate.onBeforeCompile=s=>{
 s.uniforms.grit=maps.aggregateMap
 s.vertexShader='varying vec3 chipPosition;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n chipPosition=position;')
 s.fragmentShader='uniform sampler2D grit; varying vec3 chipPosition;\n'+s.fragmentShader.replace('#include <color_fragment>',`
 #include <color_fragment>
 vec2 surface=chipPosition.xz+chipPosition.y*vec2(.51,.85);
 vec3 ash=texture2D(grit,surface*.113).rgb;
 diffuseColor.rgb*=clamp(1.+(ash.r-.53)*3.13,.41,1.86);
 `)
 }
 const metal=new T.MeshStandardMaterial({metalness:.61,roughness:.39,vertexColors:true})
 const glass=new T.MeshPhysicalMaterial({metalness:.399,roughness:.098,ior:1.52,clearcoat:.94,vertexColors:true,envMapIntensity:2.86,transparent:true,opacity:.68})
 const coated=new T.MeshStandardMaterial({metalness:.24,roughness:.373,vertexColors:true})
 let pools={}
 function set(name,g,m,n=1112){
  let mesh=instances(scene,g,m,n,m!==glass);mesh.count=0
  mesh.name='Remnants • '+name
  pools[name]={mesh,n,k:0}
 }
 set('slag',stone(983,7),aggregate,2400)
 set('concrete',stone(15,6),aggregate,1054)
 set('steel',twisted(),metal)
 set('wire',stone(24,4),metal)
 set('plastic',stone(54,5),coated)
 set('lamp',stone(89,6),glass)
 set('glass',stone(41,3),glass)
 const matrix=new T.Matrix4(),size=new T.Vector3(),pos=new T.Vector3(),rot=new T.Quaternion(),euler=new T.Euler(),col=new T.Color()
 const hue={slag:0x47423e,concrete:0xaaa091,glass:0xb2d4d7,steel:0xffffff,wire:0x983c1e,plastic:0x242327,lamp:0xd54326}
 return function display({bodies,camera,quality}){
 let c=camera.position
 for(let b of bodies){
  const d2=(c.x-b.x)**2+(c.y-b.y)**2+(c.z-b.z)**2
  if(d2>317000||d2*b.quiet>b.d*b.d*(quality===2?9e5:3e5)||d2>b.d*b.d*4160000)continue
  let batch=pools[b.type]
  if(!batch||batch.k>=batch.n)continue
  const mesh=batch.mesh,i=batch.k++
  matrix.compose(pos.set(b.x,b.y,b.z),rot.setFromEuler(euler.set(b.rx,b.ry,b.rz,'YXZ')),size.set(b.w,b.h,b.l))
  mesh.setMatrixAt(i,matrix)
  col.setHex(b.color||hue[b.type]).multiplyScalar(.74+.51*(((b.id*73)%103)/103))
  mesh.setColorAt(i,col)
 }
 for(let batch of Object.values(pools)){
  let m=batch.mesh
  m.visible=!!batch.k;m.count=batch.k
  if(batch.k){
   m.instanceMatrix.needsUpdate=m.instanceColor.needsUpdate=true
   m.instanceMatrix.clearUpdateRanges();m.instanceMatrix.addUpdateRange(0,batch.k*16)
   m.instanceColor.clearUpdateRanges();m.instanceColor.addUpdateRange(0,batch.k*3)
  }
  batch.k=0
 }
 }
}
