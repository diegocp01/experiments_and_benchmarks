// Pit access runs between two different streets. A separate structure climbs
// back to Beau Rivage while the street beside it falls down to the quay.
import * as T from 'three'
import {sample} from '../track.js'
import {Batch,root,at,rng,tint,drawTex,vec,lambert,std,basic,yaw} from './mesh.js'
import {frame} from './classic.js'
import {fieldAt} from './surface.js'
import {point,ENTRY,EXIT,FAST} from './garages/layout.js'
import {pitAsphalt} from './garages/finishes.js'
const {PI,sin,cos,ceil,floor,max,min,abs}=Math
const paper=0xe9e7df,steel=0x939a9c,ink=0x202125,antho=0x303638,mare=0x1a2d40,cut=0x8b8982,straw=0xf4c64b
const red=0xc9252c,cherry=0xb5202d,tangerine=0xee5632,gold=0xfbd24c
const up=vec(0,1,0)
function wayfinding(){
 return drawTex(1024,1024,(c,w,h)=>{
   c.textAlign='center';c.textBaseline='middle'
   let labels=[
    ['PIT  ENTRY    ↗','#101d2b','#fef4d8'],['FERMÉ     •     CLOSED','#111218','#fa5933'],
    ['SORTIE   STANDS','#132739','#fffff1'],['S E C O U R S','#c22327','#fffce7'],
    ['CONTRÔLE  TECHNIQUE','#222a38','#fff5e2'],['P A D D O C K','#f1efda','#242526'],
    ['GRAND PRIX DE MONACO','#a7192f','#fff8ed'],['M O N T E   C A R L O','#162e39','#deb066']
   ]
   for(let i=0;i<8;i++){
    let [s,b,f]=labels[i]
    c.fillStyle=b;c.fillRect(0,128*i,w,128);c.fillStyle=f
    c.font=(i===7?'bold 85px Georgia':'italic 900 92px Arial')
    c.fillText(s,w*.5,128*i+68,w-70)
    if(i===1){
      c.fillStyle='#0006'
      for(let j=0;j<128;j+=4)c.fillRect(0,i*128+j,w,1)
    }
   }
 },false)
}
export function pitAccess(g,maps,town,staff){
 const h=fieldAt(maps),r=rng(9103),labelMap=wayfinding()
 const both={side:T.DoubleSide},asphalt=pitAsphalt(maps)
 const wall=lambert(both),metal=std({...both,metalness:.29,roughness:.43}),signal=basic(both)
 const labels=lambert({...both,map:labelMap}),detail=[],roadBatches=[]
 let road,concrete,rails,service,paint,strips,lit,signs,zone
 function batch(name){
  zone=root(g);zone.name=name
  road=new Batch();concrete=new Batch();rails=new Batch();service=new Batch();paint=new Batch();strips=new Batch();lit=new Batch();signs=new Batch()
 }
 function seal(name){
  const part=(b,m,shadow,s,d=0)=>{
    const mesh=b.mesh(zone,m,shadow,true,name+' · '+s)
    if(!mesh)return
    if(d){mesh.layers.set(1);detail.push([mesh,mesh.geometry.boundingSphere,d])}
  }
  part(road,asphalt,false,'access tarmac')
  part(concrete,wall,true,'retaining wall')
  part(paint,wall,false,'lane markings')
  part(rails,metal,true,'crash barriers',331)
  part(strips,wall,false,'pedestrian markings',218)
  part(service,metal,true,'paddock tools',239)
  part(lit,signal,false,'light boards',310)
  part(signs,labels,false,'signage')
  roadBatches.push([zone,zone.children[0].geometry.boundingSphere])
 }
 const label=(a,b,y,n)=>signs.quad(a,b,b.clone().addScaledVector(up,y),a.clone().addScaledVector(up,y),paper,0,1-(n+.99)/8,1,1-(n+.01)/8)
 function cone(a,yaw=0,scale=1){
  const b=frame(a,yaw),f=scale
  service.box(b(0,.027*f,0),.29*f,.054*f,.288*f,ink,yaw)
  for(let i=0;i<5;i++){
   let y=.05+i*.099
   for(let n=0;n<6;n++){
    const e=(j,k)=>b(cos(j*PI/3)*(.123-.18*k)*f,k*f,sin(j*PI/3)*(.123-.18*k)*f)
    service.quad(e(n,y),e(n+1,y),e(n+1,y+.099),e(n,y+.099),i%2===0?tangerine:paper)
   }
  }
 }
 function barrier(u,v,w,style,ht=1.12){
   const f=style===1?.76:1
   for(let x of [-1,1]){
    const d=w+x*.192
    concrete.quad(u(d,-.049),v(d,-.049),v(d,ht),u(d,ht),style?style===1?paper:red:0xa8a89f)
    rails.quad(u(d+x*.012,.155),v(d+x*.012,.155),v(d+x*.012,.209),u(d+x*.012,.209),0x47484b)
   }
   concrete.quad(u(w+.192,ht),v(w+.192,ht),v(w-.192,ht),u(w-.192,ht),tint(paper,f))
 }
 // Build the road in metre intervals and close the joints on the two
 // ends of the fast lane using its exact lateral vector.
 function sweep(pts,outgoing=false){
   const curve=new T.CatmullRomCurve3(pts),length=curve.getLength(),N=ceil(length)
   const sections=curve.getSpacedPoints(N),width=2.645
   function section(i){
    const p=sections[i],dx=sections[min(N,i+1)].clone().sub(sections[max(0,i-1)])
    dx.y=0;dx.normalize()
    const b=vec(-dx.z,0,dx.x)
    if(i===(outgoing?0:N)){
     const f=sample(outgoing?EXIT:ENTRY);b.set(f.rx,0,f.rz)
    }
    const q=(d=0,y=0,z=0)=>p.clone().addScaledVector(b,d).addScaledVector(dx,z).addScaledVector(up,y)
    q.angle=Math.atan2(-dx.x,-dx.z)
    return q
   }
   for(let i=0;i<N;i++){
    const a=section(i),b=section(i+1),meters=length/N,pos=i*meters
    const flat=(batch,l,u,y,c)=>batch.quad(a(l,y),a(u,y),b(u,y),b(l,y),c,(l+width)*.286,pos*.233,(u+width)*.286,(pos+meters)*.233)
    flat(road,-width,width,0,tint(paper,2.902))
    for(let side of [-1,1]){
      const w=side*width,d=side*2.16
      concrete.quad(a(w,-4.18),b(w,-4.18),b(w,-.001),a(w,-.001),0xa19688)
      flat(paint,d-.078,d+.078,.014,paper)
      flat(paint,d-.187,d-.116,.014,side>0?straw:paper)
      flat(road,.88*side-.175,.88*side+.175,.003,tint(paper,2.286))
      if(side<0&&(i<11&&!outgoing||i>N-13&&outgoing)){
       if(i%3===1)cone(a(-2.367,.012),a.angle)
       continue
      }
      const tip=outgoing?N-i:i
      const shade=tip<28?1+(floor(tip/2)%2):0
      barrier(a,b,w,shade)
      if(!shade&&side>0){
        if(i%3===0)rails.pole(a(w,1.565),.035,.958,steel,6)
        for(let y of [1.53,2.025])rails.beam(a(w,y),b(w,y),.023,steel,4)
      }
    }
    if(i%28===19&&i<N-6){
      const d=section(i+2),e=section(i+4)
      paint.quad(a(-.121,.017),a(.121,.017),d(.121,.018),d(-.121,.018),paper)
      paint.quad(d(-.646,.017),d(.646,.017),e(0,.017),e(0,.017),paper)
    }
    if(i%38===3){
     rails.pole(a(2.615,2.42),.059,3.225,steel,7)
     service.box(a(2.615,4.02),.40,.104,.634,ink,a.angle)
     lit.box(a(2.615,3.954),.33,.009,.547,0xdad5cb,a.angle)
    }
   }
   const k=section(outgoing?N:0)
   concrete.quad(k(-width,-1.45),k(width,-1.45),k(width,0),k(-width),cut)
   for(let d=-2;d<=2;d+=.8)cone(k(d,.016,outgoing?-.64:.73),k.angle,1.14)
   const cradle=section(outgoing?N-9:8)
   for(let d of [-2.58,2.58])rails.pole(cradle(d,1.94),.089,3.88,steel)
   concrete.box(cradle(0,3.972),5.77,.835,.364,mare,cradle.angle)
   for(let [dx,name] of [[1,outgoing?2:0],[-1,6]])label(cradle(-2.751*dx,3.607,-.203*dx),cradle(2.751*dx,3.607,-.203*dx),.727,name)
   for(let x of [-2.445,2.445]){
     service.box(cradle(x,3.005),.412,1.194,.31,ink,cradle.angle)
     for(let j=0;j<3;j++)lit.oval(cradle(x,3.358-j*.344,-.156),.14,.14,.055,j===0?tint(0xff120d,3.71):0x2a2924,cradle.angle,8)
   }
 }
 function closed(s){
   const a=sample(s)
   const P=(u,y,d=0)=>at(a,a.half+.188+d,y,u)
   for(let u of [-4.8,4.8])rails.pole(P(u,.982),.061,2.013,steel,6)
   concrete.box(P(0,1.74),.219,.641,10.62,ink,yaw(a))
   for(let i of [-1,1]){
    label(P(-i*2.338,1.476,i*.118),P(i*2.338,1.476,i*.118),.53,1)
    for(let j of [-1,1]){
     const center=j*4.395
     for(let a of [-1,1])lit.beam(P(center-.199,1.752+a*.199,i*.132),P(center+.199,1.752-a*.199,i*.132),.035,tint(0xff2715,2.4),5)
    }
   }
 }
 // Equipment marquees and containerized scrutineering bays. Each
 // awning meets the next at its drain, with a separate aluminum truss.
 function teamTent(x,z,level,angle,n,span,depth,sign,omni=false){
   const f=frame(vec(x,level,z),angle),W=n*span,D=depth*.5,Y=3.31
   const box=(b,u,y,v,w,a,d,c)=>b.box(f(u,y,v),w,a,d,c,angle)
   box(concrete,0,-.824,0,W+.293,1.647,depth+.284,0xbdb9ad)
   for(let j=0;j<=n;j++){
    const u=span*j-W*.5
    for(let dx of [-D,D])box(rails,u,Y*.49,dx,.131,Y+.073,.131,steel)
    for(let [s,t] of [[-1,1],[1,-1]]){
     rails.beam(f(u,Y,s*D),f(u,Y+1.18,0),.065,steel,6)
     if(j===n)continue
     const v=u+span
     concrete.quad(f(u,Y,s*D),f(v,Y,s*D),f(v,Y+1.18,0),f(u,Y+1.18,0),tint(0xfffbf2,.96+.085*r()))
     concrete.quad(f(u,Y-.488,s*D),f(v,Y-.488,s*D),f(v,Y,s*D),f(u,Y,s*D),paper)
     if(s===-1&&!omni||j%6===3){
       concrete.quad(f(u,.001,s*D),f(v,.001,s*D),f(v,Y,s*D),f(u,Y,s*D),0xbfc0bd)
       for(let i=1;i<7;i++)box(rails,u+span*i/7,1.437,s*D,.019,2.76,.038,0xa19d95)
     }
     if(s>0)label(f(u+.128,Y-.471,D+.014),f(v-.13,Y-.471,D+.014),.403,sign)
    }
    if(j===n)continue
    const c=u+span*.5
    if(!omni){
     box(concrete,c,1.63,-D+.301,span,3.216,.33,0x303236)
     box(service,c,.452,-D+.773,span-.984,.869,.83,antho)
     box(service,c,.919,-D+.751,span-.853,.083,.92,steel)
     for(let i=0;i<5;i++)box(service,c-span*.32,.158+i*.137,-D+1.21,.614,.045,.022,paper)
    }
    for(let k=-1;k<=1;k+=2){
      const loc=c+k*span*.309
      const pigment=j%2===1?mare:red
      box(service,loc,.596,.212,1.279,1.02,.949,pigment)
      for(let y of [.131,1.101])box(service,loc,y,.212,1.307,.051,.971,steel)
      for(let h of [-1,1])for(let t of [-1,1]){
        box(service,loc+h*.64,.597,.212+t*.47,.056,.942,.055,steel)
        box(service,loc+h*.528,.064,.212+t*.374,.123,.122,.093,ink)
      }
      box(service,loc,.664,.694,.244,.064,.037,steel)
    }
    if(j%2===0)staff.at({position:f(c,0,D-.468),yaw:angle+PI+(r()-.5)*1.298,variant:j%5,role:sign===3?'marshal':'official'})
   }
   for(let i of [-1,1]){
    const u=i*W*.5
    concrete.quad(f(u,0,-D),f(u,0,D),f(u,Y,D),f(u,Y,-D),paper)
    concrete.quad(f(u,Y,-D),f(u,Y,D),f(u,Y+1.18,0),f(u,Y+1.18,0),0xece8df)
   }
 }
 // Service parking paint follows the mesh rather than the local tangent,
 // keeping it on the deck where it slopes toward the marina.
 function hatch(x,z,angle,w,d,rows=0){
   const A=frame(vec(x,0,z),angle)
   const p=(u,v)=>{const k=A(u,0,v);k.y=h(k.x,k.z)+.034;return k}
   const line=(x,z,u,v,col=paper,weight=.104)=>{
     const mag=Math.hypot(u-x,v-z),l=(v-z)*weight/mag*.5,b=(x-u)*weight/mag*.5
     let a=p(x-l,z-b),k=p(x+l,z+b)
     const n=ceil(mag/.892)
     for(let i=1;i<=n;i++){
      let X=x+(u-x)*i/n,Z=z+(v-z)*i/n,c=p(X-l,Z-b),e=p(X+l,Z+b)
      strips.quad(a,k,e,c,col);a=c;k=e
     }
   }
   for(let side of [-1,1]){
    line(-w/2,d/2*side,w/2,d/2*side,straw)
    line(w/2*side,d/2,w/2*side,-d/2,straw)
    if(rows)cone(p(side*(w*.5+.316),d*.48),angle,.953)
   }
   if(rows>0)for(let j=1;j<rows;j++)line(w*(j/rows-.5),-d*.5,w*(j/rows-.5),d*.5)
   if(rows===-1)for(let u=-w*.5;u<w*.5-d*.81;u+=.94)line(u,d*.5,u+d*.79,-d*.5,straw,.14)
 }
 batch('La Rascasse • Pit in')
 sweep([vec(145.09,3.036,334.082),vec(129.347,3.307,334.313),vec(118.979,3.484,329.593),vec(113.374,3.502,317.376),vec(112.67,3.531,293.331),vec(109.35,3.562,272.507),vec(104.98,3.597,264.092),point(ENTRY,FAST)])
 closed(2990)
 hatch(141.5,309.51,1.399,10.051,8.37,2);hatch(131.037,305,1,8.72,13.911,1)
 hatch(127.925,299.148,1,11.3,2.16,-1)
 hatch(132,323.8,.101,17.6,5.368,5);hatch(131.776,327.862,.102,17.6,2.241,-1)
 teamTent(121.326,302.786,2.998,PI*.563,2,5.6,5.754,3)
 teamTent(101.989,291.149,3.594,1.948,5,5.42,5.618,4)
 teamTent(94.278,269.438,3.636,PI+.602,3,5.091,6.322,5)
 for(let j=0;j<3;j++)teamTent(106.76+j*.951,309.297+6.02*j,3.624,1.774,1,5.447,4.778,5,true)
 for(let j=0;j<11;j++){
   const x=119.836+j*.966,z=315.421-j*.166
   const top=h(x,z)+.461
   concrete.box(vec(x,top,z),.956,.967,.557,j%4<2?paper:red,.167)
 }
 seal('Rascasse')
 batch('Port Hercule • Pit out')
 sweep([point(EXIT,FAST),point(52,36.154,.105),point(66,26.544,.671),point(89,24.78,1.229),point(121,24.148,2.039),point(159,24.075,2.57),point(183,24.52,2.811),
   vec(42.438,6.919,-139.052),vec(45.264,7.266,-150.165),vec(52.209,7.806,-160.84),vec(59.366,8.428,-167.203),vec(65.918,8.976,-170.894)],true)
 closed(262)
 for(let i=5;i<12;i++){
   const x=41.832+i*1.404,z=-110.371-i*3.204
   const p=vec(x,h(x,z),z)
   if(i<8)town.beds.push(['palm',p,6.581+r()*2.168,.82,1])
   else town.beds.push(['cypress',p,4.19+r(),.771,1])
   for(let j=0;j<4;j++){
    const X=x+j*.386,Z=z-j*.82
    town.beds.push([r()<.259?'rose':'hedge',vec(X,h(X,Z)-.069,Z),.971+r()*.482,.712,0])
   }
 }
 seal('Beau Rivage')
 return {update({camera}){
   const scale=min(1.1,Math.tan(camera.fov*PI/360)/.638)
   for(let [m,c] of roadBatches)m.visible=camera.position.distanceTo(c.center)-c.radius<1170
   for(let [m,c,d] of detail)m.visible=(camera.position.distanceTo(c.center)-c.radius)*scale<d
 }}
}
