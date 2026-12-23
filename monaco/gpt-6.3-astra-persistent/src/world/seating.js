// Moulded seats share their origin with the articulated crowd. Cross sections
// go around the lip, across the pan, up the back and over the rounded edge.
import * as T from 'three'
import {Batch,vec,rng,tint,lambert} from './mesh.js'

const full=[
 [.319,-.176,.183,.31],[.39,-.182,.206,.77],[.424,-.149,.218,1.17],
 [.399,.091,.224,.57],[.425,.154,.211,.42],[.481,.186,.215,.66],
 [.718,.221,.212,.84],[.776,.245,.195,1.23],[.746,.265,.191,.9],
 [.416,.22,.204,.46],[.372,.169,.193,.38],[.327,-.155,.183,.26]
]
const medium=[full[0],full[2],full[4],full[7],full[8]]
const low=[full[2],full[4],full[7]]
function bucket(profile,bracket){
 const seat=new Batch
 for(let i=1;i<profile.length;i++){
  const a=profile[i-1],b=profile[i]
  const edge=(q,k)=>vec(k*q[2],q[0],q[1])
  const c0=tint(0xffffff,a[3]),c1=tint(0xffffff,b[3])
  seat.quad(edge(a,-1),edge(a,1),edge(b,1),edge(b,-1),0xffffff,0,0,1,1,[c0,c0,c1,c1])
 }
 if(bracket){
  seat.box(vec(0,.255,.091),.197,.238,.121,0x979a9c)
  for(let side of [-1,1])seat.quad(vec(side*.205,.327,-.148),vec(side*.205,.397,-.148),vec(side*.205,.419,.215),vec(side*.205,.329,.185),0xb3b4b5)
  seat.box(vec(0,.09,.078),.319,.173,.137,0x8c9298)
 }
 return seat.geometry()
}
export function seating(g){
 const models=[bucket(full,true),bucket(medium,false),bucket(low,false)]
 const sections=[],r=rng(1772313)
 const m=lambert({side:T.DoubleSide}),mat=new T.Matrix4()
 const tones=[0x293747,0x344456,0x183852,0x1c354d,0x273b51,0x344c59,0x2e3845]
 function section(s,theta,count){
  const seats=new T.InstancedMesh(models[0],m,count)
  const swatch=tones[Math.abs(s*31)%tones.length]
  seats.count=0;seats.receiveShadow=true;seats.layers.set(1)
  seats.name='Tribune · individual bucket seats'
  mat.makeRotationY(theta)
  return {push(p){
    mat.setPosition(p)
    seats.setMatrixAt(seats.count,mat)
    seats.setColorAt(seats.count++,tint(swatch,.67+.68*r()))
   },end(){
    seats.computeBoundingSphere()
    sections.push(seats);g.add(seats)
   }}
 }
 return {section,sections,update({camera,quality}){
    const mult=Math.max(.19,Math.min(1.5,Math.tan(camera.fov*Math.PI/360)/.631))/Math.max(.64,quality)
    for(const item of sections){
      const sphere=item.boundingSphere
      const d=(camera.position.distanceTo(sphere.center)-sphere.radius)*mult
      item.visible=d<213;item.castShadow=d<31
      item.geometry=models[d<24?0:d<62?1:2]
    }
 }}
}
