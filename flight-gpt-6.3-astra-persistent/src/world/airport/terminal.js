import {
  ShapeBatch,Frame,origin,axis,TAU,PI,DEG,GROUND,
  WALL,GLASS,ROOF,METAL,HANGAR,PANEL,LAMP,BLUE,DOOR,
  FRAME,SILVER,WHITE,ALLOY,CHARCOAL,WINDOW
} from './geometry.js'

// These coordinates follow a 1.5 m/pixel crop of the rectified NAIP mosaic.
// Its top-left pixel is column 421, row 497 of public/bay/field.jpg. Keep
// this transform shared by the buildings, gate centre lines and jet bridges.
export const apronX=x=>-1800.5+1.5*x
export const apronZ=z=>-3350.5+1.5*z
export const apron=(x,z,yaw=0)=>new Frame(apronX(x),0,apronZ(z),yaw*DEG)
const fromPixels=points=>points.map(([x,z])=>[apronX(x),apronZ(z)])


function tower(b,f,{lights,shade}){
  // The control cab is offset towards the airfield. The gently curved shaft
  // widens into a projecting aluminium crown below the tilted glazing.
  b.box(f,0,8.56,0,55,17.3,34,SILVER,WALL)
  b.box(f,0,12,0,55.5,5.12,34.5,WINDOW,GLASS)
  b.box(f,0,17.63,0,57,1.12,36,WHITE,METAL)
  const profile=[
    [13.3,7.9,-.2],[19.6,7.44,-.2],[26.1,7.42,-.18],[32,7.63,-.17],[37,7.99,.04],
    [41.6,8.57,.46],[45,9.19,1.08],[48.5,9.95,1.81],[51.4,10.93,2.71],
    [53.7,11.94,3.58],[55,12.68,4.12],[55.81,12.68,4.13]
  ]
  const steps=32
  for(let j=1;j<profile.length;j++){
    const [y0,r0,d0]=profile[j-1],[y1,r1,d1]=profile[j]
    for(let i=0;i<steps;i++){
      const a=TAU*i/steps,c=TAU*(i+1)/steps
      const p=(t,y,r,d)=>f.p(r*Math.sin(t),y,d+r*Math.cos(t)*.946)
      const veil=Math.cos(.5*(a+c))<-.871
      b.quad(p(a,y0,r0,d0),p(c,y0,r0,d0),p(c,y1,r1,d1),p(a,y1,r1,d1),veil?0x205a69:SILVER,veil?BLUE:METAL,[a*r0,y0,(c-a)*r0,y1-y0])
    }
  }
  b.cylinder(f,0,56.03,4.16,12.68,.47,WHITE,METAL,32)
  const cab=f.sub(0,0,6)
  b.cylinder(cab,0,56.72,0,9.41,1.1,ALLOY,METAL,24)
  b.ring(cab,57.24,61.78,9.04,10.28,0x173740,GLASS,20)
  for(let i=0;i<20;i++){
    const rail=cab.sub(0,0,0,TAU*i/20)
    b.beam(rail,[0,57,9.04],[0,61.82,10.34],.25,.22,CHARCOAL)
    b.box(rail,0,56.88,11,.071,1.18,.11,ALLOY)
  }
  b.cylinder(cab,0,61.99,0,10.86,.61,WHITE,METAL,24)
  b.cylinder(cab,0,62.57,0,10.6,.58,ALLOY,METAL,24,7.76)
  b.cylinder(cab,0,63.07,0,7.74,.49,SILVER,METAL,24)
  b.cylinder(cab,0,64.08,0,4.62,1.74,0x738084,HANGAR,16)
  b.cylinder(cab,0,65.6,0,1.46,1.33,FRAME,METAL,12)
  b.cylinder(cab,0,66.75,0,.48,1.28,WHITE,METAL,8)
  for(const x of [-7,-3.6,2.29,6]){
    const h=3.61+Math.abs(Math.sin(x*2.89))*2.96
    b.box(cab,x,62.4+h*.5,-2,.156,h,.156,CHARCOAL)
  }
  lights.light(cab,0,67.66,0,3.8,0xff2e13,.12)
  lights.light(cab,6.2,62.62,5.4,1.24,0xff4d27,.12)
  shade.hull(f,[[-8,0,0],[8,0,0],[-13,55,5],[13,55,5],[-10,62,6],[10,62,6]])
}

// An elevated road, guideway, or parapet follows a polyline. Bisect each turn
// to keep the underside and upper surface continuous at the bends.
export function ribbon(b,points,width,y,h,col,m=0,s=0,cap=0){
  const edge=points.map(([x,z],i)=>{
    const yaw=(a,b)=>Math.atan2(b[0]-a[0],b[1]-a[1])
    const p=i===0?1:i,q=i===points.length-1?i-1:i
    const l=yaw(points[p-1],points[p]),r=yaw(points[q],points[q+1])
    const a=Math.atan2(Math.sin(l)+Math.sin(r),Math.cos(l)+Math.cos(r))
    const skew=Math.max(.51,Math.cos(a-l))
    const v=(offset,h)=>[x+Math.cos(a)*offset/skew,h,z-Math.sin(a)*offset/skew]
    return [v(s-width/2,y),v(s+width/2,y),v(s-width/2,y+h),v(s+width/2,y+h)]
  })
  for(let i=1;i<edge.length;i++){
    const [a,b0,A,B]=edge[i-1],[c,d,C,D]=edge[i]
    b.quad(a,c,C,A,col,m);b.quad(d,b0,B,D,col,m)
    b.quad(A,C,D,B,col,cap)
    if(y>0)b.quad(a,b0,d,c,col,cap)
  }
  for(const [a,b0,A,B] of [edge[0],edge[edge.length-1]])b.quad(a,b0,B,A,col,m)
}
function corners(f,w,d){
  return [[-w/2,-d/2],[-w/2,d/2],[w/2,d/2],[w/2,-d/2]]
}
function plant(b,f,w,d,top,random){
  const len=Math.max(w,d),count=Math.floor(len/35)
  const axisFrame=w>d?f.sub(0,0,0,PI/2):f
  for(let i=0;i<count;i++){
    const x=(random()-.5)*Math.min(w,d)*.58,z=((i+.56)/count-.5)*len
    const h=.83+random()*1.71,s=2.5+random()*3.1
    b.box(axisFrame,x,top+h*.5,z,s,h,3.8+random()*3.2,random()<.4?ALLOY:FRAME,HANGAR)
    b.box(axisFrame,x,top+h,z,s-.43,.38,3.3,0x505b5a)
  }
}
function domestic(b,ctx){
  const {shade,random,lights}=ctx
  const ring=fromPixels([
    [424,571],[440,590],[442,635],[449,683],[463,719],[486,746],[520,756],
    [565,763],[613,763],[657,758],[688,745],[713,720],[727,689],[732,644],[732,602],
    [728,570],[715,547],[695,526],[672,511],[642,501],[611,496],[581,494],[547,462]
  ])
  // Head houses on the outer arc around the domestic garage.
  ribbon(b,ring,62,GROUND,6.6,0x818381,HANGAR)
  ribbon(b,ring,66,6.5,7.63,WINDOW,GLASS)
  ribbon(b,ring,68,14.1,2.22,SILVER,METAL)
  ribbon(b,ring,71.1,16.32,.87,WHITE,0,ROOF)
  ribbon(b,ring,31,17.19,.27,0x404e5b,0,PANEL)
  for(let i=1;i<ring.length;i++){
    const [x,z]=ring[i-1],[u,v]=ring[i],f=axis(x,z,u,v),d=Math.hypot(u-x,v-z)
    shade.rect(f,0,0,67,d+1,17)
    if(i%2)plant(b,f.sub(-22),10,d,17.19,random)
    if(i%3===0)lights.light(f,0,17.9,0,1.73,0xff4228,i*.53)
  }
  // Denser airside office volumes on the C/D connector and terminal 2.
  for(const [x,z,a,w,d,h] of [[693,738,-46,84,55,28.4],[718,684,3,43,43,22.3],[489,746,53,85,40,21.4],[720,552,-40,69,39,21.8]]){
    const f=apron(x,z,a)
    b.box(f,0,8,0,w,16,d,FRAME,WALL)
    for(let i=17;i<h;i+=4.3){
      b.box(f,0,i+.9,0,w,2.7,d,WINDOW,GLASS)
      b.box(f,0,i+2.93,0,w+.91,1.61,d+.91,SILVER,METAL)
    }
    const roof=17+Math.ceil((h-17)/4.3)*4.3-.41
    b.box(f,0,roof,0,w+1.31,.71,d+1.3,WHITE,0,ROOF)
    shade.rect(f,0,0,w,d,roof)
    plant(b,f,w,d,roof+.35,random)
  }
  tower(b,apron(625,766,29),ctx)
}

function parking(b,ctx){
  const {shade,lights}=ctx
  const ring=fromPixels([[503,581],[514,552],[543,535],[629,535],[663,550],[681,582],[681,660],[669,686],[643,706],[549,707],[519,689],[503,665],[503,581],[514,552]])
  const f=apron(592,620)
  b.box(f,0,9,0,201,18,193,0x99978c,WALL)
  for(let i=0;i<6;i++){
    ribbon(b,ring,15,3.3*i,2.1,0x303839,0)
    ribbon(b,ring,17,3.3*i+2.1,1.24,FRAME)
  }
  b.box(f,0,19.93,0,201,.4,198,0x99998d,0,ROOF)
  b.cylinder(f,0,20,0,35,2.46,WHITE,METAL,20)
  b.cylinder(f,0,21.17,0,29,.48,0x605f55,0,20)
  for(let i=0;i<8;i++){
    const sf=f.sub(0,0,0,i*PI/4)
    b.box(sf,0,21.13,69,12,2.03,49,SILVER,WALL)
  }
  shade.rect(f,0,0,215,212,20)
  const loop=fromPixels([[312,484],[388,551],[459,610],[467,682],[481,713],[504,735],[539,744],[643,744],[686,728],[705,689],[705,570],[683,536],[644,513],[562,508],[495,486],[418,420],[342,344],[287,304]])
  ribbon(b,loop,16,7.29,1.83,0x6c6c68)
  for(const side of [-1,1])ribbon(b,loop,.69,9.04,1.06,FRAME,0,8.1*side)
  const track=fromPixels([[156,178],[263,284],[365,380],[471,482],[501,505],[540,517],[629,517],[666,525],[693,549],[697,584],[697,664],[690,689],[663,717],[619,724],[549,724],[514,708],[488,685],[480,651],[479,615],[462,577],[378,502],[256,391],[196,334]])
  ribbon(b,track,8.6,13.53,1.32,SILVER)
  for(const edge of [-3.89,3.89])ribbon(b,track,.35,14.85,.63,ALLOY,0,edge)
  for(const path of [loop,track])for(let i=1;i<path.length;i++){
    const [x,z]=path[i-1],[u,v]=path[i]
    const segment=axis(x,z,u,v),len=Math.hypot(u-x,v-z)
    const count=Math.ceil(len/42),high=path===track,h=high?13.54:7.34
    for(let j=0;j<count;j++){
      const p=len*((j+.5)/count-.5)
      b.box(segment,0,h*.5,p,high?2.43:3.41,h,2.15,FRAME)
      if(!high)lights.light(segment,-7.4,h+2.82,p,.75)
    }
    shade.rect(segment,0,0,high?8.68:16,len,h+1.22,h)
  }
  ctx.track=track
}

function international(b,ctx){
  const {shade,lights,random}=ctx
  // The paired international piers meet a high glazed hall. Model the roof
  // as continuous curved strips and trace the cantilevered white edge ribs.
  const f=apron(437,506,44)
  const w=295,d=124
  b.box(f,0,7,0,w,14.2,d,FRAME,HANGAR)
  b.box(f,0,16.97,0,w,6.82,d,WINDOW,GLASS)
  const profile=(u,k)=>26+4.1*Math.cos((u-.5)*TAU*1.5)+1.72*Math.cos(k*TAU)
  const point=(k,u)=>[(k/5-.5)*(w+7),profile(u,k),d*(u-.5)*1.16]
  for(let i=0;i<20;i++)for(let j=0;j<16;j++){
    const a=i/4,c=(i+1)/4,p=j/16,q=(j+1)/16
    b.face(f,point(a,p),point(c,p),point(c,q),point(a,q),0xc3c6c3,ROOF)
    if(i%4===0||i===19){
      const k=i===19?c:a
      b.beam(f,point(k,p),point(k,q),1.11,1.64,WHITE)
    }
    if(j===0||j===15){
      const t=j===0?p:q,L=point(a,t),R=point(c,t)
      b.face(f,[L[0],20,R[2]],[R[0],20,R[2]],R,L,WHITE,METAL)
    }
  }
  for(let i=0;i<=10;i++)for(const s of [-1,1]){
    const x=(i/10-.5)*w
    b.beam(f,[x,9,s*(d*.5-.74)],[x,27,s*d*.57],1.36,1.32,SILVER)
    if(i%2===0)lights.light(f,x,25.57,s*d*.57,1.07)
  }
  shade.rect(f,0,0,w,d,26.88)
  for(const [x,z,yaw,w,d] of [[379,567,-44,184,39],[536,443,-44,179,35],[498,409,-43,92,26]]){
    const t=apron(x,z,yaw)
    b.box(t,0,8,0,w,15.97,d,ALLOY,WALL)
    b.box(t,0,14,0,w+.82,6.8,d+.84,WINDOW,GLASS)
    b.box(t,0,18.28,0,w+3.43,1.95,d+3.43,SILVER,0,ROOF)
    shade.rect(t,0,0,w,d,19)
    plant(b,t,w,d,19.26,random)
  }
}

function pier(b,ctx,x,z,angle,w,d,h,solar){
  const {shade,random,lights}=ctx,f=apron(x,z,angle)
  b.box(f,0,2.79,0,w-2,5.73,d-1,0x8e8d86,HANGAR)
  b.box(f,0,5.86,0,w,1.31,d,WHITE,METAL)
  b.box(f,0,6.49+(h-8.12)/2,0,w-.73,h-8.12,d-.74,WINDOW,GLASS)
  b.box(f,0,h-1.09,0,w+1,1.15,d+1,SILVER,METAL)
  b.box(f,0,h-.31,0,w+2.96,.63,d+2.96,0xd2d2ce,0,ROOF)
  shade.rect(f,0,0,w,d,h)
  for(const side of [-1,1]){
    b.box(f,side*(w*.5+.37),h+.24,0,.51,.57,d+1,WHITE)
    const count=Math.max(2,Math.floor(d/18))
    for(let i=0;i<count;i++){
      const z=((i+.32)/count-.5)*d
      b.box(f,side*(w*.5-.17),h*.48,z,.49,h*.95,.59,SILVER)
      if(i%2===0)lights.light(f,side*(w*.5+.41),h-2,z,.74)
    }
    if(solar)for(let i=0;i<Math.floor(d/27);i++){
      const z=((i+.5)/Math.floor(d/27)-.5)*d
      b.box(f,side*w*.253,h+.29,z,w*.329,.43,23.5,0x354459,0,PANEL)
    }
  }
  plant(b,f,w*.26,d,h,random)
}

export function terminals(parent,ctx){
  const b=new ShapeBatch()
  parking(b,ctx)
  domestic(b,ctx)
  international(b,ctx)
  // International A, redeveloped B, C, D rotunda, E stub, F with
  // satellite and international G. Lengths include the covered connectors.
  for(const spec of [
    [267,583,90,47,297,15.7,0],
    [310,833,90,43,326,14.11,1],[451,795,-45,47,149,14.17,1],
    [248,822,90,36,98,14.2,1],
    [591,832,0,39,176,13.09,1],
    [745,782,45,49,182,15.8,0],[807,829,42,62,76,16.34,0],
    [801,630,90,40,169,14.34,0],
    [743,478,-45,47,202,14.27,0],[784,334,0,39,257,15.54,0],[824,432,90,36,109,13.83,0],
    [545,282,0,47,424,15.81,0]
  ])pier(b,ctx,...spec)
  for(const [x,z,r,h] of [[789,841,44,15.82],[786,433,43,16.18],[545,151,27,15.85],[550,454,26,18.72]]){
    const f=apron(x,z)
    b.cylinder(f,0,3,0,r-.6,6.2,FRAME,HANGAR,14)
    b.cylinder(f,0,(h+5)/2,0,r,h-6,WINDOW,GLASS,14)
    b.cylinder(f,0,h-.42,0,r+2.2,1.13,WHITE,METAL,14)
    b.cylinder(f,0,h+.66,0,r*.37,1.27,ALLOY,METAL,14)
    ctx.shade.rect(f,0,0,1.63*r,1.63*r,h)
  }
  b.build(parent,ctx.material,'SFO · terminal ring, international hall, domestic garage and tower')
}
