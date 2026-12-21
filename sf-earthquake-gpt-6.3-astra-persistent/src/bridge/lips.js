import * as T from 'three'
import {STEP,rng,mix} from '../math.js'
import {boundaries} from '../physics/fracture.js'
import {rim,rimSegments,PORT,STARBOARD,NORTH,SOUTH} from '../physics/lips.js'
import {Fabrication,MASTIC,STONE,STEEL,RUBBER,EDGE} from './materials.js'

const V=(x,y,z)=>new T.Vector3(x,y,z)
const plateColors=[0x706054,0x57473e,0x49382c,0x7b6f5e,0x523c2e]
const smallChips=[new T.OctahedronGeometry(.56),new T.TetrahedronGeometry(.69),new T.IcosahedronGeometry(.59)]
const iron=[0x4b3429,0x7a4a32,0x8f4930,0x984d32,0xb16743]
function makeLip(lane,bit,fine){
 const g=new Fabrication(),lo=boundaries[lane],hi=boundaries[lane+1]
 const longitudinal=bit===PORT||bit===STARBOARD
 const length=longitudinal?STEP:hi-lo
 const sign=bit===PORT||bit===SOUTH?-1:1
 const p=(d,y,out)=>longitudinal?V((bit===PORT?lo:hi)+sign*out,y,-d):V(lo+d,y,(bit===NORTH?0:-STEP)+sign*out)
 const n=rimSegments(length),samples=fine?4:1
 const r=rng(21719+lane*8219+bit*10213)
 const colors=[0x534b43,0x685e52,0x6c6358,0x645b50,0x534a40,0x4c453e,0x373430,0x292623,
    0x5b5851,0x746e64,0x64605b,0x483d34,0x473629,0x915638,0x653626].map(k=>new T.Color(k))
 const coats=[MASTIC,MASTIC,MASTIC,STONE,MASTIC,MASTIC,MASTIC,RUBBER,STONE,STONE,STONE,STONE,EDGE,EDGE,STEEL]
 const tess=fine?[0,1,2,3,4,5,6,7,8,9,10,11,12,13,14,15]:[0,3,5,7,8,11,13,15]
 const rngDetail=rng(bit*19272+lane*35321+18273),dust=rng(bit*21897+lane*152+83521)
 const stone=smallChips,rot=new T.Quaternion(),eul=new T.Euler()
 const tri=(a,b,c,k,l)=>sign===1?g.triangle(a,b,c,colors[k],l):g.triangle(c,b,a,colors[k],l)
 let last,prev
 // The tyre profile is sampled every 84 mm. Between those points the
 // coarse stones break differently from the binder and the sheet steel.
 // The top still follows the contact grid, with a small bevel at the rim.
 for(let i=0;i<=n;i++){
   const next=rim(bit,lane,i,{})
   next.crush=.021+.054*r()
   next.split=r()*.0146
   next.ferrule=-.349-.046*r()
   next.fold=r()*.057
   for(let j=i===0?samples:1;j<=samples;j++){
     const u=j/samples,t=i-1+u,d=length*t/n
     if(!prev)prev=next
     const w=mix(prev.outset,next.outset,u),depth=mix(prev.inset,next.inset,u),h=mix(prev.y,next.y,u)
     const split=mix(prev.split,next.split,u),ch=mix(prev.crush,next.crush,u)
     const raw=mix(prev.ferrule,next.ferrule,u),fold=mix(prev.fold,next.fold,u)
     const noise=k=>(rngDetail()-.5)*k
     const jitter=fine?.81:.52,jab=noise(.036)*jitter
     let band=(a,y,m,k)=>p(d+noise(a),y+noise(k)*jitter,m+noise(k))
     const W=h+.004+jab*.47
     const limit=Math.max(.018,w+depth)
     let row=[
       p(d,-.005,-depth),
       band(.006,W*.45,w-limit*.53,.018),
       band(.012,W*.852,w-limit*.147,.023),
       p(d,W,w-.019+jab),
       band(.008,W*.758-.011,w+.002,.034),
       band(.013,W*.376-.042,w-.01+ch*.44,.046),
       band(.014,-.086,w*.884+ch*.59,.031),
       band(.009,-.117-split,w*.731+.037,.024),
       band(.007,-.164-split,.035+ch*.464,.026),
       band(.014,-.225,.031+ch*.847,.063),
       band(.012,-.279,.041+ch*.36,.051),
       band(.009,raw+.016,.027+ch*.441,.059),
       band(.013,raw-.031,.021+fold,.041),
       p(d,-.443+noise(.04),.037+fold),
       p(d,-.483+noise(.031),.014+fold*.845),
       p(d,-.446,-.083)]
     if(last){
       for(let k=1;k<tess.length;k++){
        const a=tess[k-1],b=tess[k]
        const A=last[a],B=last[b],C=row[b],D=row[a]
        const tint=(.731+rngDetail()*.507)*(a===6||a===7?.684:1.)
        g.coat(coats[a])
        if(rngDetail()>.5){tri(A,B,C,a,tint);tri(A,C,D,a,tint*(.83+rngDetail()*.361))}
        else{tri(A,B,D,a,tint);tri(B,C,D,a,tint*(.77+rngDetail()*.392))}
       }
       if(fine){
         // Chips are retained by one face of the split. Unlike loose
         // fragments they remain in that panel's moving frame.
         const count=dust()>.46?2:1
         for(let q=0;q<count;q++){
          const a=dust()<.64?2+(dust()*4|0):8+(dust()*4|0),b=a+1
          const at=row[a].clone().lerp(last[b],dust()*.791+.113)
          const v=.008+.054*dust()**2
          const g0=stone[dust()*stone.length|0]
          const c=a>7&&dust()>.44?0xa29680:plateColors[dust()*5|0]
          rot.setFromEuler(eul.set(dust()*6.28,dust()*6.28,dust()*6.28))
          g.coat(STONE).add(g0,at.x,at.y,at.z,v,v*(.49+dust()*.428),v*(.496+dust()*.79),c,rot)
         }
       }
     }
     last=row
   }
   prev=next
 }
 const beam=(a,b,w,h,col,s=0)=>g.beam(a.x,a.y,a.z,b.x,b.y,b.z,w,h,col,s)
 // Torn strip ends, bent transfer pins and the remains of a weld along
 // the flange. Pieces here stay with this panel; loose steel is simulated.
 for(let d=.081;d<length-.03;d+=.096+.129*r()){
  let down=r(),out=.065+.45*r(),h=-.25-.174*r(),j=(r()-.5)*.34
  let f=.011+.021*r(),col=iron[r()*5|0]
  let a=p(d,h,-.11),b=p(d,h+.017*r(),out*.32),c=p(d+j*.34,h-.11*down,out*.65)
  g.coat(EDGE)
  beam(a,b,f,f,col,6);beam(b,c,f,f,col,6)
  beam(c,p(d+j,h-.31*down,out),f*.82,f*.82,r()<.3?0x926245:col,6)
 }
 for(let d=.07+r()*.17;d<length-.08;d+=.35+r()*.69){
   const w=.04+.12*r(),dx=(r()-.5)*.49
   const depth=.09+r()**1.42*.807,extra=.087+r()*.367
   const flap=(u,v)=>p(d+v*dx+u*w,-.541-.069*v-depth*v*v+u*.071*v,-.043+extra*Math.sin(1.46*v)+u*v*.037)
   g.coat(STEEL)
   for(let k=0;k<4;k++){
    const t=k*.25,u=t+.25
    const a=flap(-1,t),b=flap(1,t),c=flap(1,u),e=flap(-1,u)
    g.quad(a,b,c,e,iron[(r()*4)|0]);g.quad(e,c,b,a,0x853b24)
    g.coat(EDGE)
    beam(a,e,.024,.025,0x84543e,4)
   }
   if(r()<.26){
     g.coat(RUBBER)
     const offset=Math.min(.89,length-d)
     let C=p(d,-.503,.086)
     for(let k=1;k<=12;k++){
       const u=k/12
       const a=p(d+u*offset,-.51-(.53+depth)*Math.sin(Math.PI*u),.086+.161*Math.sin(u*2.4))
       beam(C,a,.022,.021,0x302b27,5);C=a
     }
   }
 }
 return g.geo()
}
export function edges(scene,materials,createPool){
 // Material and station transforms are shared with the load-bearing mesh.
 const pools=new Map()
 return {
 add(p,A,B,fine){
  for(let bit=1;bit<=8;bit*=2){
    if(!(p.exposed&bit))continue
    const key=p.lane*16+bit+(fine?64:0)
    let pool=pools.get(key)
    if(!pool){
      pool=createPool(scene,materials,makeLip(p.lane,bit,fine))
      pools.set(key,pool)
    }
    pool.add(p,A,B)
  }
 },
 commit(){for(let p of pools.values())p.commit()},
 async prepare(){for(let fine of [0,1])for(let j=0;j<4;j++){
  if(fine)await new Promise(resolve=>setTimeout(resolve,0))
  for(let k of [1,2,4,8]){
   const key=j*16+k+64*fine
   if(!pools.has(key))pools.set(key,createPool(scene,materials,makeLip(j,k,fine)))
 }}}
 }
}
