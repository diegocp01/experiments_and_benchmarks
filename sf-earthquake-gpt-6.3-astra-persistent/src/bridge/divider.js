import * as T from 'three'
import {N,STEP,rng} from '../math.js'
import {instances} from '../geometry.js'
import {blockPoint,spanLength,blocks} from '../physics/divider.js'
import {Fabrication,CONCRETE,EDGE,MARK,BARRIER,SCAR,STRIPE,BROKEN} from './materials.js'
const V=(...a)=>new T.Vector3(...a)

// A through-bar and pairs of vertical reinforcement bars run beneath the
// concrete cover. After spalling, the intact rods bridge the chipped faces.
export function block(g,z,k,level=0,detail=1){
 const len=spanLength-.022,half=.5*len, r=rng(38104+k*517)
 const color=k%3===1?0xaea697:0x98948b
 g.coat(level?SCAR:BARRIER)
 g.box(0,.114,z,.318,.185,len,0x757367)
 g.box(0,.048,z,.333,.05,len-.012,0x5b584f)
 if(level<=0){
   g.box(0,.413,z,.26,.506,len,color)
   g.box(0,.685,z,.319,.10,len,0xaaa69b)
   g.coat(level?SCAR:STRIPE).box(0,.286,z,.265,.071,len,0xb68a34)
   if(detail>1)g.coat(EDGE).box(0,.607,z,.275,.023,len,0x645745)
 }else{
   const broken=level===2,steps=27
   g.coat(BROKEN)
   let prev
   for(let i=0;i<=steps;i++){
     const t=i/steps,v=z+half-len*t
     const chip=broken?1:Math.max(0,1-Math.abs(t-.407)*2.42)
     const y=broken?.217+.049*r()+.024*Math.cos(t*23)+.097*Math.pow(2*t-1,6):.721-chip*(.16+.264*r())
     const x0=-.148+chip*r()*.064,x1=.148-chip*r()*.071
     const section=[V(-.131,.16,v),V(x0,y,v),V(x0*.42,y+chip*(r()-.6)*.091,v),
      V(x1*.34,y+chip*(r()-.31)*.1,v),V(x1,y+(r()-.51)*.128*chip,v),V(.131,.16,v)]
     if(i===0||i===steps){
       const b=i===0?section.slice().reverse():section
       for(let m=1;m<b.length-1;m++)g.quad(b[0],b[m],b[m+1],b[0],0x777063)
     }
     if(prev)for(let j=0;j<section.length-1;j++){
       const c=j===0||j===4?color:[0x827465,0xb5a995,0xc7b79d,0x584d43][r()*4|0]
       g.quad(prev[j],prev[j+1],section[j+1],section[j],c)
     }
     prev=section
     if(chip>.23&&r()>.34){
       const d=.009+r()*.031
       g.box((r()-.5)*.18,y-.012,v,d,d*1.45,d*1.16,r()>.5?0xaca598:0x554e4a)
     }
   }
   for(let f of [-1,1]){
    const z0=z+f*.304
    g.coat(EDGE)
    g.beam(f*.067,.18,z0,f*.072,.369,z0,.024,.024,0x674934,7)
    g.beam(f*.072,.369,z0,-f*.132,.441,z0+.103,.024,.024,0x947255,7)
    const rodY=broken?.343:.638
    const bend=(i)=>{
     let t=i/7
     return V(f*(.083+.036*Math.sin(4.6*t))+.092*Math.sin(3*t),rodY+.069*Math.sin(4.73*t+f*.92),z+(t-.5)*len)
    }
    const collar=new T.CylinderGeometry(.016,.016,.0067,7)
    const q=new T.Quaternion(),along=V(),pos=V(),up=V(0,1,0)
    for(let j=0;j<7;j++){
     let a=bend(j),b=bend(j+1)
     g.beam(a.x,a.y,a.z,b.x,b.y,b.z,.025,.025,j>3?0x705040:0x5e4534,8)
     q.setFromUnitVectors(up,along.subVectors(b,a).normalize())
     for(let k=0;k<7;k++){
       pos.lerpVectors(a,b,(k+.5)/7)
       g.add(collar,pos.x,pos.y,pos.z,1,1,1,k%4===1?0xaa7756:0x855633,q)
     }
    }
    if(!broken)g.coat(CONCRETE).box(0,.674,z+f*.438,.319,.107,.126,0x9c9486)
   }
   if(!broken)g.coat(MARK).box(0,.286,z,.266,.066,len,0x926623)
 }
 g.coat(EDGE).box(0,level===2?.17:.435,z+half,.194,level===2?.098:.275,.108,0x494239)
 if(k%5===0&&level!==2){
  g.coat(MARK).box(0,.706,z+half-.041,.191,.049,.037,0xf7bc43)
 }
}
export function linkedBarrier(scene,materials){
 const pool=[0,1,2,-1].map((level,i)=>{
   const g=new Fabrication();block(g,0,i,level,2)
   const mesh=instances(scene,g.geo(),materials.iron,N*blocks,level!==0)
   mesh.name='Divider • '+['displaced','spalled','breached','scuffed'][i]
   mesh.castShadow=true
   return mesh
 })
 const right=V(),up=V(),back=V(),m=new T.Matrix4(),a={},b={}
 return {
  begin(){for(let p of pool)p.count=0},
  draw(span,i){
   const n=span.nodes[i]
   for(let j=0;j<blocks;j++){
     blockPoint(span,i,j,0,a);blockPoint(span,i,j+1,0,b)
     back.set(a.x-b.x,a.y-b.y,a.z-b.z).multiplyScalar(1/spanLength)
     right.set(a.ux+b.ux,a.uy+b.uy,a.uz+b.uz)
     up.crossVectors(back,right).normalize()
     right.crossVectors(up,back).normalize()
     m.makeBasis(right,up,back).setPosition((a.x+b.x)*.5,(a.y+b.y)*.5,(a.z+b.z)*.5)
     const c=n.chain.blocks
     const p=pool[c[j].level||((c[j-1]?.level||c[j+1]?.level||c[j].scar>276)?3:0)]
     p.setMatrixAt(p.count++,m)
   }
  },
  end(){
    for(let p of pool){
      p.visible=!!p.count
      if(p.count){p.instanceMatrix.clearUpdateRanges();p.instanceMatrix.addUpdateRange(0,p.count*16);p.instanceMatrix.needsUpdate=true}
    }
  }
 }
}
