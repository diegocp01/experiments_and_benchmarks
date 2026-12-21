// Brittle overlay on the orthotropic plate. Construct a reproducible crack
// network once, then use the same triangular facets in WebGL and for contact.
// Horizontal coordinates here are x (across) and u (along the road), in m.
import {clamp, smooth, STEP, rng} from '../math.js'
import {sin,cos,exp,hypot} from './scalars.js'
const {abs,min,max,floor,ceil}=Math
export const boundaries=[-9.5,0,3.16,6.32,9.5]
const library=[]
export const patternFor=(i,j)=>j*3+((i*7+floor(i/4)+j)%3)
export const opening=k=>smooth(.018,.88,k)
const scale=5.35
// A convex cell is the intersection of the pairwise nearer half-planes.
// A spatial bound rejects the distant bisectors without changing the cut.
function cellFor(s,sites,lo,hi){
 const x=s.x,u=s.u
 let poly=[[lo,0],[hi,0],[hi,STEP],[lo,STEP]]
 let radius=1e9,prevRadius=0
 for(let j of sites){
 if(j===s)continue
 const dx=j.x-x,du=j.u-u,r=dx*dx+du*du
 if(r>radius)continue
 const k=dx*x+du*u+r*.5
 let next=[],a=poly[poly.length-1],va=a[0]*dx+a[1]*du-k
 if(!a)break
 for(let b of poly){
 let vb=b[0]*dx+b[1]*du-k
 if((va<0)!==(vb<0)){
 let f=va/(va-vb)
 next.push([a[0]+(b[0]-a[0])*f,a[1]+(b[1]-a[1])*f])
 }
 if(vb<=0)next.push(b)
 a=b;va=vb
 }
 poly=next
 if(poly.length>=4&&++prevRadius%7===0){
 radius=0
 for(let b of poly)radius=max(radius,4.001*((b[0]-x)**2+(b[1]-u)**2))
 }
 }
 return poly
}
// A fractured boundary is shared in the intact state. Subdivision follows
// the same jagged line when traversed from the adjacent cell in reverse.
function spallRim(poly,lo,hi){
 let pts=[]
 for(let i=0;i<poly.length;i++){
  let [x,u]=poly[i],[X,U]=poly[(i+1)%poly.length]
  let dx=X-x,du=U-u,d=hypot(dx,du)
  if(d<1e-6)continue
  let n=min(10,ceil(d/.112-1e-6))
  pts.push([x,u])
  const end=abs(dx)<1e-6&&(abs(x-lo)<1e-6||abs(x-hi)<1e-6)||abs(du)<1e-6&&(u<1e-6||abs(u-STEP)<1e-6)
  for(let j=1;j<n;j++){
   let a=j/n,m=x+dx*a,b=u+du*a
   if(!end){
    const g=sin(m*76.58+b*17.79)+sin(b*96.7-m*22.3)*.54+.56*cos(m*21.7+b*36)
    const e=(dx>.000001||abs(dx)<.000001&&du>0?1:-1)*g*min(.022,.061*d)*sin(a*Math.PI)/d
    m=clamp(m-du*e,lo,hi);b=clamp(b+dx*e,0,STEP)
   }
   pts.push([m,b])
  }
 }
 return pts
}
function makeLayout(k){
 const lane=floor(k/3),start=boundaries[lane],stop=boundaries[lane+1],width=stop-start
 const sites=[],r=rng(2384751+k*921),cells=[],scaleX=ceil(width*scale),scaleU=ceil(STEP*scale)
 const bins=Array.from({length:scaleX*scaleU},()=>[]),chips=[]
 const hand=k%2===0?-1:1
 const angle=(r()-.5)*.472,uc=3.1+r()*7.6
 const shift=.24+r()*.33
 const seam=u=>{
  let side=shift+.189*sin(u*.43+k)+.116*sin(u*.881+k*.4)+.061*cos(2.127*u+k)+.021*sin(u*6.65)
  return (hand<0?start:stop)-hand*clamp(side*min(4.46,width),.034,width-.06)
 }
 const cross=x=>uc+(x-start)*angle+.45*sin(x*2.1+k)+.127*sin(x*5.53+k)+.042*sin(x*21.58)
 const insert=(x,u)=>{
  if(x<=start||x>=stop||u<=0||u>=STEP)return
  for(let a of sites)if((x-a.x)**2+(u-a.u)**2<.0021)return
  sites.push({x,u})
 }
 // Closely spaced nucleation points produce a crushed core and longer
 // bending cracks. Unstressed mat away from it stays welded to the plate.
 for(let j=0;j<10;j++)for(let n=0;n<(lane?3:6);n++)insert(start+width*(n+r())/(lane?3:6),STEP*(j+r())/10)
 for(let u=.012;u<STEP;u+=.064+r()*.172){
  const line=seam(u)
  insert(line+.035+r()*.138,u);insert(line-.035-r()*.116,u+r()*.112)
  if(r()<.5)insert(line+(r()-.5)*1.37,u)
 }
 for(let x=start+.012;x<stop;x+=.093+r()*.086){
  const y=cross(x)
  insert(x,y-.057-.19*r());insert(x,y+.041+.128*r())
  if(r()>.6)insert(x,y+(r()-.5)*1.12)
 }
 for(let e of [0,STEP])for(let x=start+.055;x<stop;x+=.176+r()*.29)insert(x,e+(e? -1:1)*(.028+.248*r()))
 for(let s of sites){
  let poly=cellFor(s,sites,start,stop)
  if(poly.length<3)continue
  const dx=s.x-seam(s.u),du=s.u-cross(s.x),boundary=min(s.u,STEP-s.u)
  const along=exp(-abs(dx)*2.98),across=exp(-abs(du)*3.58)
  const shear=max(along,across*.8,.33*exp(-boundary*12))
  let kx=along*(.041+.071*r())*Math.sign(dx),ku=across*(.025+.066*r())*Math.sign(du)
  const ridge=(.099+.145*r())*(dx*hand<0?along:-.34*along)+(.026+r()*.144)*(du<0?across:-.237*across)
  const pitch=(r()-.5)*.705*shear,roll=(r()-.5)*.769*shear,hole=shear*shear*r()>.493
  const rub=(.094+.137*r())*shear,twist=(r()-.5)*shear*.205
  const shade=clamp(.45+shear*(r()-.52)*.53,.14,.81),vertices=[]
  function vertex(x,u,rim){
   const a=x-s.x,b=u-s.u
   // Movement reduces gradually to zero at a supported edge. A torn
   // connection exposes a separate crushed fringe below the wearing course.
   const edge=min(u,STEP-u),side=min(x-start,stop-x)
   const stress=smooth(-.016,.47,min(edge,side))
   const clip=1-stress
   const wear=rim?(1-r()**3*.91):0
   const loss=(.08+.92*shear)*wear
   let vx=(kx-a*rub-twist*b)*stress
   let vu=(ku-b*rub+twist*a)*stress
   let grit=(r()-.5)*.016
   if(rim){
    vx+=(grit-a*.022)*loss+(x<start+width*.5?1:-1)*(.008+.054*r())*exp(-side*9)*shear
    vu+=(-grit-b*.022)*loss+(u<STEP*.5?1:-1)*(.01+.06*r())*exp(-edge*9)*shear
   }
   vx=clamp(vx,start-x,stop-x);vu=clamp(vu,-u,STEP-u)
   let lift=(hole?-.13:ridge+b*pitch+a*roll)*stress
   let vy=clamp(lift-(.005+shear*.024)*wear+(r()-.5)*.031*shear-.009*clip*shear,-.137,.298)
   return {x,u,vx,vu,vy,wear,loss}
  }
  const center=vertex(s.x,s.u,false)
  for(let [x,u] of spallRim(poly,start,stop))vertices.push(vertex(x,u,true))
  let cell={vertices,center,shade,shear}
  cells.push(cell)
  if(shear>.24)chips.push({x:s.x,u:s.u,y:center.vy})
  // Bin individual triangles. Wheel probes see precisely the triangles
  // submitted to WebGL, including the hinge on each raised shard.
  for(let j=0;j<vertices.length;j++){
   let b=vertices[j],c=vertices[(j+1)%vertices.length],a=center
   let x0=min(a.x,b.x,c.x,a.x+a.vx,b.x+b.vx,c.x+c.vx),x1=max(a.x,b.x,c.x,a.x+a.vx,b.x+b.vx,c.x+c.vx)
   let u0=min(a.u,b.u,c.u,a.u+a.vu,b.u+b.vu,c.u+c.vu),u1=max(a.u,b.u,c.u,a.u+a.vu,b.u+b.vu,c.u+c.vu)
   // The moving triangle is linear in the same opening fraction as the GPU.
   let t=[a.x,a.u,a.vx,a.vu,b.x-a.x,b.u-a.u,b.vx-a.vx,b.vu-a.vu,c.x-a.x,c.u-a.u,c.vx-a.vx,c.vu-a.vu,a.vy,b.vy-a.vy,c.vy-a.vy]
   for(let z=max(0,floor(u0*scale));z<=min(scaleU-1,floor(u1*scale));z++){
    for(let n=max(0,floor((x0-start)*scale));n<=min(scaleX-1,floor((x1-start)*scale));n++)bins[z*scaleX+n].push(t)
   }
  }
 }
 return {cells,bins,start,scaleX,scaleU,chips}
}
export function fractureLayout(k){return library[k]??=makeLayout(k)}
export function skinHeight(panel,x,u){
 const f=opening(panel.crack)
 if(f<=0)return 0
 let {bins,start,scaleX,scaleU}=fractureLayout(patternFor(panel.i,panel.lane))
 let list=bins[clamp(floor(u*scale),0,scaleU-1)*scaleX+clamp(floor((x-start)*scale),0,scaleX-1)]
 let h=-.136
 for(let i=0;i<list.length;i++){
  let v=list[i]
  let ex=x-v[0]-f*v[2],eu=u-v[1]-f*v[3],cx=v[8]+f*v[10],cu=v[9]+f*v[11]
  let fb=ex*cu-eu*cx
  if(fb<-.000001)continue
  let bx=v[4]+f*v[6],bu=v[5]+f*v[7],fc=eu*bx-ex*bu
  if(fc<-.000001)continue
  let det=bx*cu-bu*cx
  if(det>1e-9&&fb+fc<=det+.000001)h=max(h,v[12]+(v[13]*fb+v[14]*fc)/det)
 }
 return h*f
}
// Vertical contact of a finite tyre across a fissure. A tyre can bridge a
// four-centimetre gap but will catch and compress on the raised lip.
export function treadHeight(p,x,u){
 const mid=skinHeight(p,x,u)
 if(mid>-.015&&p.crack<.14)return mid
 return max(mid,skinHeight(p,x+.062,u)-.014,skinHeight(p,x-.062,u)-.014,skinHeight(p,x,u+.087)-.019,skinHeight(p,x,u-.087)-.019)
}
