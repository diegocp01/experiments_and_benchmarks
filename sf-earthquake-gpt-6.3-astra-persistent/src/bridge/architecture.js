import * as T from 'three'
import {Fabrication,PAINT,LIT,SHADE,BRONZE,RUST,SEAM,PIER,ANCHOR,FLUTE,TOWER,RUBBER,MARK,GLOW,STEEL,EDGE} from './materials.js'
import {height,rng} from '../math.js'
import {crowning,webbing,serviceLevel,maritime} from './galleries.js'
const V=(...p)=>new T.Vector3(...p),U=V(0,1,0),Z=V(0,0,1),X=V(1,0,0)
const signs=[-1,1],halfPi=Math.PI/2
const bolt=new T.CylinderGeometry(.039,.047,.042,6,1)
const cylinder=new T.CylinderGeometry(.5,.5,1,36)
const q=new T.Quaternion()
function rivet(g,x,y,z,alongZ,sign){
 q.setFromAxisAngle(alongZ?X:Z,(alongZ?1:-1)*halfPi*sign)
 g.add(bolt,x,y,z,1,1,1,0xa45c3e,q)
}
function rail(g,x,y,z,X,Z,n,color=PAINT){
 for(let v of [.55,1.05])g.beam(x,y+v,z,X,y+v,Z,.044,.05,color)
 for(let i=0;i<=n;i++)g.box(x+(X-x)*i/n,y+.545,z+(Z-z)*i/n,.055,1.09,.055,color)
}
function approach(g,s,w){
 const y=height(s),z=-s
 for(let e of signs){
 let x=e*10.6
 g.coat(PIER).box(x,y*.5-4,z,5,y+2,7,0x898274)
 g.coat().box(x,y*.5-3,z,w,y+3,w*1.7,SHADE)
 for(let f of signs)g.box(x+.34*f,y*.5-3,z,.36,y+3,w*1.74,PAINT)
 }
 for(let u=y-9;u>4;u-=14){
 g.box(0,u,z,22,.68,w*1.57,PAINT)
 for(let e of signs)for(let f of signs)g.beam(e*10.6,u,z+w*.65*f,-e*10.6,u-14,z+w*.65*f,.56,.55,PAINT)
 }
}
function base(g,s){
 const z=-s
 g.coat(PIER)
 if(s===1280){
 g.add(cylinder,0,-1,z,96,10.4,56,0x675d51)
 g.add(cylinder,0,3.88,z,96.6,.6,56.5,0xaaa394)
 for(let i=0;i<48;i++){
 let t=i*Math.PI/24,x=48.05*Math.cos(t),u=28*Math.sin(t)
 g.box(x,1.5,z+u,.55,5.6,.6,0x6b6257)
 if(i%12===0){
 g.box(x,5.4,z+u,1.1,2.9,1.1,0x806453)
 g.coat(GLOW).box(x,7,z+u,.45,.38,.45,0xf3c66d).coat(PIER)
 }
 }
 }
 let y=12.42
 for(let i=0;i<4;i++){
 g.box(0,y-2.3-i*4,z,48+i*.67,4.6,27+i*.9,0x817a6d)
 g.box(0,y-i*4,z,48.44+i*.67,.38,27.35+i*.9,0xb1a796)
 }
 for(let e of signs){
 for(let j=-6;j<=6;j++)g.box(j*3.56,7.9,z+e*13.8,.21,9.12,.235,0x635f56)
 g.box(e*14.6,13.12,z,13.84,1.36,20.26,0x9f998a)
 }
 g.coat()
 for(let e of signs){
 rail(g,-23.7,y+.2,z+e*13.31,23.7,z+e*13.31,31)
 rail(g,e*23.72,y+.2,z-13.26,e*23.72,z+13.26,19)
 g.box(0,14.8,z+e*11.63,4.16,4.35,2.7,0x9d4831)
 g.box(0,16.96,z+e*11.63,4.54,.18,3.06,LIT)
 }
}
// Tapered plate with complete sides, ordered counterclockwise from outside.
function loft(g,lo,hi,c){
 let n=lo.length
 for(let i=0;i<n;i++)g.quad(lo[i],hi[i],hi[(i+1)%n],lo[(i+1)%n],c)
 g.quad(lo[0],lo[1],lo[2],lo[3],c)
 g.quad(hi[3],hi[2],hi[1],hi[0],c)
}
function shaft(g,detail,s,e){
 const y=height(s),z=-s
 // Width, depth and centre offset at each change in the shaft silhouette.
 const levels=[
 [13.56,15.39,10.06,16.37],[y-7,14.921,9.17,14.91],[y-.28,14.935,8.47,14],
 [y+43,14.19,7.02,12.49],[y+84,13.51,6.37,10.42],[y+117,12.85,5.72,8.56],
 [y+143,12.24,5.18,7.01],[225.39,12.13,4.99,6.53]]
 const rect=(x,h,z,w,d)=>[V(x-w*.5,h,z-d*.5),V(x+w*.5,h,z-d*.5),V(x+w*.5,h,z+d*.5),V(x-w*.5,h,z+d*.5)]
 g.coat(TOWER).box(e*15.39,14,z,11.08,.92,17.25,SHADE)
 for(let i=0;i<levels.length-1;i++){
 let lo=levels[i],hi=levels[i+1],count=i<3?6:i<5?5:4
 let rectAt=(t,f=0)=>rect(e*t[1],t[0],z,t[2]+f,t[3]+f)
 loft(g.coat(TOWER),rectAt(lo),rectAt(hi),0x92341f)
 g.coat(FLUTE)
 for(let face of signs){
 // Recessed vertical fluting extends continuously along the tower taper.
 for(let k=0;k<count;k++){
 let val=(k+.5)/count-.5
 const rib=t=>rect(e*t[1]+t[2]*val,t[0],z+face*(t[3]*.5+.111),t[2]/count*.827,.29)
 loft(g,rib(lo),rib(hi),k%2?0xb85039:0xbd5038)
 const flange=t=>rect(e*t[1]+t[2]*(val+.32/count),t[0],z+face*(t[3]*.5+.27),.074,.066)
 loft(g,flange(lo),flange(hi),0xbc543d)
 }
 let ns=i<4?9:7
 for(let k=0;k<ns;k++){
 let val=(k+.5)/ns-.5
 const rib=t=>rect(e*t[1]+face*(t[2]*.5+.054),t[0],z+t[3]*val,.172,t[3]/ns*.872)
 loft(g,rib(lo),rib(hi),0xb34e38)
 }
 }
 // Plate splices, riveted straps and ring beams.
 let n=Math.max(1,Math.round((hi[0]-lo[0])/5.18))
 for(let j=0;j<n;j++){
 let [h,off,w,d]=lo.map((a,k)=>a+(hi[k]-a)*j/n)
 for(let f of signs){
 g.box(e*off,h,z+f*(d*.5+.26),w+.02,.088,.086,0x993b2a)
 g.box(e*off+f*(w*.5+.13),h,z,.064,.096,d+.11,0x993b2a)
 if(Math.abs(h-y)<16){
 for(let k=0;k<16;k++)rivet(detail,e*off+w*((k+.5)/16-.5),h,z+f*(d*.5+.313),true,f)
 for(let k=0;k<29;k++)rivet(detail,e*off+f*(w*.5+.172),h,z+d*((k+.5)/29-.5),false,f)
 }
 }
 }
 if(i>1&&i<6){
 let [h,c,w,d]=hi
 g.box(e*c,h+.14,z,w+.62,.27,d+.92,SHADE)
 g.box(e*c,h+.327,z,w+.64,.09,d+1.14,LIT)
 for(let f of signs){
 rail(g,e*c-w*.5-.18,h+.4,z+f*(d*.5+.43),e*c+w*.5+.18,z+f*(d*.5+.43),6)
 rail(g,e*c+f*(w*.5+.19),h+.4,z-d*.5-.43,e*c+f*(w*.5+.19),z+d*.5+.43,8)
 }
 }
 }
 // Offset catwalk, maintenance door, switch box and floodlights.
 const x=e*10.4
 for(let f of signs){
 g.box(e*15.74,y-.07,z+f*9.06,11.5,.42,4.29,SHADE)
 if(f<0){
  g.box(e*19.12,y-.07,z,4.75,.42,14.11,PAINT)
  rail(g,e*21.39,y+.15,z-11.2,e*21.39,z+11.2,17)
 }
 rail(g,e*13.13,y+.15,z+f*11.12,e*21.39,z+f*11.12,9)
 for(let k=0;k<3;k++){
 const u=e*(11.15+k*2.25)
 g.box(u,y+.65,z+f*7.72,.37,.95,.34,SHADE)
 g.coat(EDGE).add(cylinder,u,y+1.31,z+f*7.72,.48,.49,.48,0x393431,q.setFromAxisAngle(X,.21*f))
 g.coat(MARK).box(u,y+1.521,z+f*7.72,.27,.02,.25,0xb7c9be).coat()
 }
 for(let j=0;j<2;j++){
 let u=e*(12.13+j*4.21)
 g.box(u,y+2,z+f*7.25,1.38,2.9,.18,SHADE)
 g.box(u,y+2,z+f*7.361,1.18,2.75,.061,0x883722)
 for(let k=0;k<7;k++)g.box(u,y+2.51+.074*k,z+f*7.399,.85,.032,.062,BRONZE)
 g.box(u+.49*e,y+1.79,z+f*7.414,.033,.34,.063,0xd5995f)
 }
 }
 for(let i=0;i<6;i++){
 g.coat(STEEL).box(x,y+3.27,z+(i-2.5)*2.22,.29,.39,.59,SHADE)
 g.coat(GLOW).box(x-e*.17,y+3.28,z+(i-2.5)*2.22,.113,.236,.46,0xe0ab63)
 }
 g.coat()
 g.box(e*12.13,225.55,z,5.34,.59,7.4,SHADE)
}
function portals(g,s){
 const y=height(s),z=-s
 // Four openings. Each fretted strut has multiple stepped reveal planes.
 for(const [level,h,w,d] of [[42.1,11.42,21.72,6.91],[84.42,10.94,20.89,5.96],[118.59,9.67,20.24,5.26],[147.74,8.02,19.6,4.86]]){
 let hmid=y+level,low=hmid-h*.5,top=hmid+h*.5
 g.coat(TOWER).box(0,hmid,z,w+.52,h,d,0x8d3621)
 g.coat(FLUTE)
 for(let f of signs){
 let depth=d*.5+.06
 g.box(0,low+.31,z+f*depth,w+.56,.57,.48,SHADE)
 g.box(0,top-.17,z+f*depth,w+.56,.299,.57,LIT)
 g.box(0,low+.83,z+f*(depth+.09),w,.317,.34,PAINT)
 for(let k=0;k<14;k++){
 let width=(w-.64)/14,x=(k-6.5)*width
 g.box(x,hmid+.34,z+f*depth,width*.86,h-1.53,.35,k%3===0?0xb04934:0xb34b36)
 g.box(x+width*.43,hmid+.34,z+f*(depth+.19),.115,h-1.49,.119,0xbf523b)
 for(let j=0;j<4;j++)g.box(x,low+1.55+j*(h-2.64)/3,z+f*(depth+.22),width*.79,.055,.041,0x943f2b)
 }
 if(level<145)rail(g,-w*.5,top,z+f*(depth+.061),w*.5,z+f*(depth+.061),17)
 for(let e of signs){
 for(let j=0;j<5;j++){
 let height=[5.32,3.47,2.17,1.29,.63][j],length=[.58,1.09,1.77,2.66,3.93][j]
 g.box(e*(w*.5-.5*length+.12),low-height*.5+.14,z+f*(depth-.14),length+.38,height+.25,.78-j*.044,PAINT)
 g.box(e*(w*.5-length+.05),low-height*.5+.052,z+f*(depth+.25),.116,height+.1,.102,LIT)
 }
 }
 }
 for(let e of signs){
 for(let k=0;k<4;k++){
 let lower=4.84*Math.pow(.547,k),ext=.57+k*.886
 g.box(e*(w*.5-.5*ext+.17),low-lower*.5,z,ext+.35,lower,d-.03,0x8e3928)
 }
 }
 for(let i=-3;i<=3;i++)g.box(0,low-.06,z+i*d/7.4,w,.247,.216,0x803723)
 }
 g.coat(TOWER).box(0,y-6.78,z,23.55,6.45,11.68,0x993927)
 for(let k=0;k<2;k++){
 let a=14.72+k*21.8,b=k===1?y-9.6:a+21.8
 g.box(0,a,z,24,1.42,10.36,SHADE)
 for(let f of signs)for(let e of signs){
 g.beam(e*11.4,a,z+f*4.2,-e*11.4,b,z+f*4.2,1.26,1.56,PAINT)
 g.beam(e*11.4,a,z+f*4.8,-e*11.4,b,z+f*4.8,.42,1.66,LIT)
 }
 }
}
function pylon(g,s){
 let y=height(s),z=-s
 for(let e of signs){
 let x=e*13.44
 g.coat(ANCHOR).box(x,y*.5-4,z,6.5,y+8,11.22,0x999485)
 for(let j=0;j<4;j++){
 let h=[7.34,11.5,9.22,5.38][j]
 let X=e*(11.15+j*1.5)
 g.box(X,(y+h)*.5,z,1.6,y+h,9.4-j*.4,0xafa897)
 for(let f of signs){
 g.box(X,(y+h)*.5,z+f*(4.62-j*.195),1.32,y+h-1,1.32,0xa9a493,q.setFromAxisAngle(U,Math.PI*.25))
 g.box(X,y+h-.16,z,1.58,.22,9.6-j*.4,0xbdb7a8)
 }
 }
 g.box(x,y-6.12,z,9,3.68,13.28,0x766f60)
 g.coat()
 }
}
function arch(g){
 const z0=1624,z1=1720,segments=20
 const h=u=>height(1672)-10.3-32*(2*u-1)**2
 for(let e of signs){
 let x=10.79*e
 for(let j=0;j<segments;j++){
 let u=j/segments,v=(j+1)/segments,a=-(z0+(z1-z0)*u),b=-(z0+(z1-z0)*v)
 for(let dy of [-2.42,1.67]){
 g.beam(x,h(u)+dy,a,x,h(v)+dy,b,.86,.71,PAINT)
 }
 g.beam(x,h(u)-2.42,a,x,h(v)+1.67,b,.373,.473,SHADE)
 g.beam(x,h(u)+1.67,a,x,h(v)-2.42,b,.373,.473,SHADE)
 if(j%2===0){
 g.beam(x,h(u)-2.18,a,x,height(-a)-7.51,a,.53,.57,PAINT)
 g.beam(x,h(u)-1.77,a,0,h(u)-1.77,a,.59,.48,PAINT)
 g.beam(x,h(u)-1.77,a,0,h(v)-1.77,b,.33,.34,SHADE)
 }
 }
 }
}
export function architecture(scene,materials){
 const close=[]
 for(let s of [0,1280]){
 let g=new Fabrication(),detail=new Fabrication()
 base(g,s);for(let e of signs)shaft(g,detail,s,e);portals(g,s)
 webbing(g,detail,s)
 g.mesh(scene,materials.iron).name=(s?'South':'North')+' tower'
 for(let [create,y,name] of [[crowning,225,'Cable saddles'],[serviceLevel,74,'Tower doors and fittings'],[maritime,9,'Pier landing']]){
   const mid=new Fabrication(),near=new Fabrication()
   create(mid,near,s)
   for(let batch of [mid,near]){
    let mesh=batch.mesh(scene,materials.iron)
    mesh.name=name;mesh.castShadow=batch===mid
    close.push({s,mesh,y,range:batch===mid?(y===74?334:685):129})
   }
 }
 let mesh=detail.mesh(scene,materials.iron);mesh.name='Tower splices and bolts';mesh.castShadow=false;close.push({s,mesh,y:71,range:99})
 }
 let g=new Fabrication()
 for(let s of [-343,1623,1720])pylon(g,s)
 for(let s=-641;s< -346;s+=61)approach(g,s,1.2)
 for(let s=1775;s<=2075;s+=61)approach(g,s,1.2)
 arch(g)
 g.mesh(scene,materials.iron).name='Anchors, Fort Point arch and approach viaducts'
 return ({camera})=>{
   const p=camera.position
   for(let {s,mesh,y,range} of close)mesh.visible=p.x*p.x+(p.z+s)**2+(p.y-y)**2<range*range
 }
}
