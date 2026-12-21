import {poseAt} from '../physics/frame.js'
import * as T from 'three'
import {instances,rod,Batch} from '../geometry.js'
import {STEP,N,station,ground,clamp,height} from '../math.js'
import {Fabrication,PAINT,LIT,SHADE,CONCRETE,EDGE,GLOW,RUBBER,MARK} from './materials.js'
const {sin,cos,PI,abs,min,max}=Math
const V=(...v)=>new T.Vector3(...v)
const zAxis=V(0,0,1),yAxis=V(0,1,0),quat=new T.Quaternion(),mat=new T.Matrix4(),up=V(),side=V(),out=V(),pos=V()
function pool(scene,geo,mat,n,cast){
 const mesh=instances(scene,geo,mat,n,cast)
 let used=0
 return {mesh,add(x,y,z,nx,ny,nz,r,d){if(used<n)rod(mesh,used++,x,y,z,nx,ny,nz,r,d)},
 transform(m){if(used<n)mesh.setMatrixAt(used++,m)},
 finish(){mesh.count=used;mesh.visible=!!used;if(used){mesh.instanceMatrix.clearUpdateRanges();mesh.instanceMatrix.addUpdateRange(0,used*16);mesh.instanceMatrix.needsUpdate=true;}used=0}}
}
const orange=0xbd4c30
function lampPost(lod){
 let g=new Fabrication()
 g.box(0,3.75,0,.117,7.5,.148,0xa2452f)
 g.box(0,.66,0,.251,1.12,.245,SHADE)
 g.box(0,.18,0,.377,.162,.37,PAINT)
 g.box(0,1.238,0,.276,.092,.252,PAINT)
 if(lod){
 for(let y=1;y<6;y+=1.25)g.box(0,y,0,.135,.05,.161,SHADE)
 for(let f of [-1,1]){
 g.box(.085,4.192,.12*f,.026,5.72,.017,PAINT)
 g.box(.037,6.278,.106*f,.04,.057,.062,SHADE)
 }
 }
 // Paired, bent Art Deco arms. Local X points toward the sidewalk.
 for(let j=0;j<2;j++){
 let r=.874-j*.18,h=7.5-j*.179,n=lod?12:4,k=-.05+(.09*j)
 if(j===1)g.box(k,h-.87,0,.063,1.79,.09,SHADE)
 for(let i=0;i<n;i++){
 let a=i/n*PI/2,b=(i+1)/n*PI/2
 g.beam(k-r+r*cos(a),h+r*sin(a),0,k-r+r*cos(b),h+r*sin(b),0,.076,.084,PAINT,lod?7:0)
 }
 let end=k-r
 g.box((end-1.5)/2,h+r,0,end+1.52,.086,.084,LIT)
 }
 g.box(-1.342,8.184,0,.818,.309,.439,PAINT)
 g.box(-1.342,8.307,0,.85,.069,.47,LIT)
 g.coat(EDGE).box(-1.342,8.034,0,.808,.047,.459,0x544031)
 g.coat(GLOW).box(-1.344,7.978,0,.715,.089,.383,0xfdbb62)
 if(lod){
 g.coat(EDGE)
 for(let i=0;i<6;i++)g.box(-1.675+.133*i,7.972,0,.02,.085,.373,0xbb8849)
 g.coat().box(-1.69,8.085,0,.08,.13,.446,0x983726)
 g.box(.052,3.87,0,.143,.622,.2,PAINT)
 }
 return g.geo()
}
function fittingScene(scene,materials){
 let plates=new Fabrication()
 plates.coat().box(0,.213,0,.39,.92,.31,PAINT)
 plates.box(0,.77,0,.265,.26,.21,SHADE)
 for(let f of [-1,1])plates.coat(EDGE).box(f*.175,.14,0,.081,.69,.331,0xa04933)
 for(let u of [-.17,.08,.35,.61])for(let f of [-1,1])
 plates.beam(-.236,u,.073*f,.236,u,.073*f,.064,.063,0x893a25,6)
 const feet=pool(scene,plates.geo(),materials.iron,300,true)
 const near=pool(scene,lampPost(1),materials.iron,32,true),far=pool(scene,lampPost(0),materials.iron,140,false)
 const signSet=[]
 function signImage(id){
  const c=document.createElement('canvas');c.width=256;c.height=320
  const g=c.getContext('2d'),labels=[['SPEED','LIMIT','45'],['NO','U','TURN'],['KEEP','LEFT','↰'],['SOUTH','101','']][id]
  g.fillStyle='#d6d4c7';g.fillRect(0,0,256,320)
  g.strokeStyle='#1e2220';g.lineWidth=8;g.beginPath();g.roundRect(11,11,234,298,14);g.stroke()
  g.fillStyle='#272a27';g.textAlign='center'
  for(let i=0;i<3;i++){
    let fontSize=(id===1&&i===1)?116:i===2&&id===0?128:57
    g.font='bold '+fontSize+'px Helvetica Neue,Arial'
    g.fillText(labels[i],128,id===1?[80,202,277][i]:[80,143,273][i],205)
  }
  let tex=new T.CanvasTexture(c);tex.colorSpace=T.SRGBColorSpace;tex.anisotropy=4;return tex
 }
 for(let j=0;j<2;j++){
 let mesh=pool(scene,new T.BoxGeometry(.605,.77,.053).translate(0,4.04,.119),new T.MeshStandardMaterial({map:signImage(j),metalness:.23,roughness:.47}),32,true)
 signSet.push(mesh)
 }
 function update({span,time,camera,quality}){
 for(let i=1;i<N-1;i++){
 const n=span.nodes[i],s=n.s,dist=abs(camera.position.z+s)
 for(let e of [-1,1]){
 let x=e*11.14
 let p=span.edges[i][e<0?0:1],pose=p.pose
 if((pose?pose.y0:n.y)< -14)continue
 if(pose){
   side.set(pose.ux0,pose.uy0,pose.uz0).normalize()
   out.set(pose.x0-pose.x1,pose.y0-pose.y1,pose.z0-pose.z1).normalize()
   up.crossVectors(out,side).normalize()
   out.crossVectors(side,up)
 }
 if(n.cy>n.y+2&&dist<153&&s>=-335&&s<1617&&abs(s)>4&&abs(s-1280)>4){
 if(pose)mat.makeBasis(side,up,out).setPosition(poseAt(pose,x,0,pos))
 else {mat.makeRotationZ(n.r);mat.setPosition(n.x+x,n.y+n.r*x,-s)}
 feet.transform(mat)
 }
 if((i+2)%3!==0||abs(s)<8||abs(s-1280)<8)continue
 let dx=9.795*e,o=p.tilt
 let y=n.y+n.r*dx+p.drop+o*(dx-(e<0?-4.75:7.91))
 const mount=n.poles?.[e<0?0:1]
 const lean=n.r+o+(n.lamp||0)*e+(mount?.lean||0)
 const c=cos(lean),v=sin(lean)
 if(pose&&mount?.rx!==undefined){
  side.set(mount.rx*e,mount.ry*e,mount.rz*e)
  up.set(mount.ux,mount.uy,mount.uz)
  out.crossVectors(side,up)
  mat.makeBasis(side,up,out).setPosition(mount.x,mount.y,mount.z)
 }
 else if(pose)mat.makeBasis(side.multiplyScalar(e),up,out.multiplyScalar(e)).setPosition(poseAt(pose,dx,0,pos))
 else {
  let cf=cos(mount?.fold||0),sf=sin(mount?.fold||0)
  mat.set(c*e,-v*cf,v*sf*e,n.x+dx,v*e,c*cf,-c*sf*e,y,0,sf,cf*e,-s,0,0,0,1)
 }
 if(dist<116&&quality>0)near.transform(mat);else far.transform(mat)
 if(i%15===1)signSet[(i+1)%2].transform(mat)
 }
 }
 for(let p of [feet,near,far,...signSet])p.finish()
 }
 return update
}
function cableFinish(color,roughness=.53){
 const mat=new T.MeshStandardMaterial({color,metalness:.285,roughness,fog:false})
 mat.onBeforeCompile=s=>{
 s.vertexShader='varying vec2 tubeUV;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n tubeUV=vec2(uv.x,uv.y*length(instanceMatrix[1].xyz));')
 s.fragmentShader='varying vec2 tubeUV;\n'+s.fragmentShader.replace('#include <color_fragment>',`
 #include <color_fragment>
 float winding=sin((tubeUV.x+tubeUV.y*3.6)*6.28318*5.);
 float seams=1.-smoothstep(.03,.092,abs(fract(tubeUV.y*.302)-.5));
 float strands=(.085*winding-.06)*(1.-smoothstep(.003,.029,abs(fwidth(tubeUV.y))));
 diffuseColor.rgb*=1.+strands-.1*seams;
 `).replace('#include <opaque_fragment>',`
 float d0=length(vViewPosition);
 outgoingLight=mix(outgoingLight,vec3(.422,.357,.318),1.-exp(-d0*.000255));
 #include <opaque_fragment>
 `)
 }
 return mat
}
function makeBand(full){
 let g=new Fabrication()
 function ring(y,w,d,c,n){g.add(new T.CylinderGeometry(.5,.5,1,n),0,y,0,d,w,d,c)}
 ring(0,.618,1.055,SHADE,full?18:8)
 for(let f of [-1,1]){
 ring(f*.284,.081,1.115,PAINT,full?18:8)
 g.box(0,0,.493*f,1.18,.622,.143,PAINT)
 if(full){
 g.coat(EDGE)
 for(let i=0;i<5;i++)g.beam(-.62,i*.12-.24,.491*f,.62,i*.12-.24,.491*f,.064,.064,0x803b2a,6)
 g.coat()
 }
 }
 return g.geo()
}
// Each hanger is a pair. Unlay the outer helices from each core separately.
// Local tangent and gravity keep the arcing ends attached during recoil.
const frayA=V(),frayB=V(),tip=V(),binormal=V()
function unravel(part,line,camera,cut,wire){
 const a=part.points,m=a.length-1,c=a[m],d=a[m-1]
 let d2=(camera.position.x-c.x)**2+(camera.position.y-c.y)**2+(camera.position.z-c.z)**2
 if(d2>26400||c.y<-.2)return
 up.set(c.x-d.x,c.y-d.y,c.z-d.z).normalize()
 if(up.lengthSq()<.51)return
 side.set(0,0,1);if(abs(up.z)>.85)side.set(0,1,0)
 side.cross(up).normalize()
 binormal.crossVectors(up,side)
 const t=line.age
 let count=d2<2200?15:d2<6800?9:5
 let steps=d2<2300?8:4
 const relaxation=1-Math.exp(-19*t)
 for(let f of [-1,1])for(let j=0;j<count;j++){
  const seed=line.i*4.09+j*2.14+f
  const length=.24+1.23*(.501+.492*sin(5.16*seed))**2
  const angle=6.283*j/count+seed*2.67
  const twist=.94+.71*sin(7.74*seed)
  const spread=(.236+.192*sin(3.48*seed))*relaxation
  const radius=.012+.006*cos(13*seed)
  const color=j%4===1||j%5===3?wire:cut
  frayA.set(c.x,c.y,c.z+f*.067)
  for(let i=1;i<=steps;i++){
   const u=i/steps,s=u*length,k=u*u*relaxation
   const vibration=sin(17.3*t+4*u+seed)*.175*Math.exp(-1.74*t)
   let theta=angle+twist*u+vibration
   let lateral=.019+spread*s*u+sin(15.37*u+angle)*.016*k
   frayB.set(c.x,c.y-.238*k*length,c.z+f*.067)
        .addScaledVector(up,s*(1.-.21*k)).addScaledVector(side,lateral*cos(theta)).addScaledVector(binormal,lateral*sin(theta))
   color.add(frayA.x,frayA.y,frayA.z,frayB.x,frayB.y,frayB.z,radius*(1.23-.46*u))
   frayA.copy(frayB)
  }
 }
}
function lineFar(cable,camera,n){return cable.age>9.5&&Math.abs(camera.position.z+n.s)>290}
export function suspension(scene,materials){
 const lamps=fittingScene(scene,materials)
 const cylinder=(n=8)=>new T.CylinderGeometry(.5,.5,1,n,1,true)
 const main=pool(scene,cylinder(16),cableFinish(0xc65739,.465),2*N,true)
 const mainSeam=pool(scene,cylinder(5),cableFinish(0xc46340),N*6,false)
 const drops=pool(scene,cylinder(6),cableFinish(0xa3432e,.44),N*5,true)
 const stayed=pool(scene,cylinder(5),cableFinish(0x913e2a,.52),7200,true)
 const bands=pool(scene,makeBand(false),materials.iron,2*N,false)
 const nearBands=pool(scene,makeBand(true),materials.iron,48,true)
 const shrouds=pool(scene,cylinder(5),cableFinish(0x9a4732),1300,false)
 const cut=pool(scene,cylinder(5),new T.MeshStandardMaterial({color:0xcbc0a9,metalness:.73,roughness:.274,envMapIntensity:1.97}),4900,false)
 const wire=pool(scene,cylinder(4),new T.MeshStandardMaterial({color:0x874332,metalness:.51,roughness:.36}),3300,false)
  const cabRadius=.462
 function update(state){
 let {camera,span,time,quality}=state
 let ns=span.nodes
 lamps(state)
 for(let i=ground(-342)-1;i<=ground(1623);i++){
 let n=ns[i],b=ns[i+1],s=n.s
 if(s< -358)continue
 for(let e of [-1,1]){
 let x=11.14*e+n.cx,y=n.cy+n.ct*e,z=-s
 let X=11.14*e+b.cx,Y=b.cy+b.ct*e,Z=-b.s
 let r=Math.hypot(camera.position.x-x,camera.position.y-y,camera.position.z-z)
 let close=r<105&&quality>0
 const sign=e<0?'L':'R'
 main.add(x,y,z,X,Y,Z,cabRadius*2)
 if(r<455){
 for(let f of [-1,1]){
 let d=.355*f
 mainSeam.add(x+d,y+.315,z,X+d,Y+.315,Z,.033)
 if(r<160){
 shrouds.add(x+d,y+.37,z,x+d,y+1.365,z,.047)
 shrouds.add(x+d,y+1.365,z,X+d,Y+1.365,Z,.034)
 }
 }
 }
 if(s< -340||s>1620||abs(s)<8||abs(s-1280)<8)continue
 if(r<645){
 up.set(X-x,Y-y,Z-z).normalize();quat.setFromUnitVectors(yAxis,up)
 mat.makeRotationFromQuaternion(quat).setPosition(x,y,z)
 ;(close?nearBands:bands).transform(mat)
 }
 const attached=e<0?n.left:n.right
 let cable=n['rope'+sign]
 if(cable&&cable.segments){
 for(let part of cable.segments){
 if(!part.active)continue
 const clr=part.points
 if(lineFar(cable,camera,n)){
 let a=clr[0],b=clr[clr.length-1];stayed.add(a.x,a.y,a.z,b.x,b.y,b.z,.16);continue
 }
 for(let k=0;k<clr.length-1;k++){
 let a=clr[k],b=clr[k+1]
 if(a.y< -11&&b.y< -11)continue
 for(let f of [-.067,.067])stayed.add(a.x,a.y,a.z+f,b.x,b.y,b.z+f,.069)
 }
 unravel(part,cable,camera,cut,wire)
 }
 continue
 }
 if(!attached)continue
 let xt=n.x+11.14*e,yt=n.y+11.14*e*n.r+.16
 let sx=n.sagX||0,sz=n.sagZ||0
 if(abs(sx)+abs(sz)>.056&&abs(s+camera.position.z)<360){
 let slices=r>180?4:9
 for(let j=0;j<slices;j++){
 let u=j/slices,v=(j+1)/slices
 for(let f of [-.071,.071])stayed.add(x+(xt-x)*u+sin(PI*u)*sx,y+(yt-y)*u,z+f+sin(PI*u)*sz,x+(xt-x)*v+sin(PI*v)*sx,y+(yt-y)*v,z+f+sin(PI*v)*sz,.076)
 }
 }else{
 // Screen footprint thickens slightly at long range to preserve the rhythm
 // of the real paired wire ropes across the opening.
 let r0=clamp(.069+.000235*abs(camera.position.z-z),.069,.214)
 for(let f of [-.075,.075])drops.add(x,y,z+f,xt,yt,z+f,r0)
 }
 }
 }
 for(let p of [main,mainSeam,drops,stayed,bands,nearBands,shrouds,cut,wire])p.finish()
 }
 return update
}
