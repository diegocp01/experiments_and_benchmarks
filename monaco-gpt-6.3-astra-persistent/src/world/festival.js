import {seating} from './seating.js'
import {ensigns} from './flags.js'
import * as T from 'three'
import {sample,wrap,diff,L,track} from '../track.js'
import {Batch,at,vec,pos,yaw,rng,root,col,tint,drawTex,basic,lambert,std} from './mesh.js'
import {audience} from './crowd.js'
import {sponsors} from './road.js'
const {sin,cos,PI,min,max,floor,abs}=Math
const U=vec(0,1,0)
function flags(parent,post){
 const g=new Batch(),r=rng(68)
 const time={value:0}
 function plant(p,height=7,width=2.7,design=0,theta=-.42){
  const top=p.clone().add(vec(0,height,0))
  post.pole(p.clone().add(vec(0,height*.5,0)),.046,height+.24,0xaab6be,6)
  post.oval(top.clone().add(vec(0,.16,0)),.085,.085,.085,0xd7c095,0,5)
  const xy=(u,v)=>top.clone().add(vec(width*cos(theta)*u,-width*.675*v,width*sin(theta)*u))
  const palette=[0xe42536,0xf9f7ed,0x16305a,0xf4c85d,0x141517]
  const color=(i,j)=>design===3?(i+j)%2?4:1:design===1?(i<6?2:i<12?1:0):design===2?((i-9)**2+(j-4)**2<7?3:2):j<4?0:1
  for(let j=0;j<8;j++)for(let i=0;i<18;i++){
    let a=i/18,b=(i+1)/18,c=j/8,d=(j+1)/8
    g.quad(xy(a,c),xy(b,c),xy(b,d),xy(a,d),palette[color(i,j)],a,c,b,d)
  }
 }
 function bake(){
  const m=lambert({side:T.DoubleSide})
  m.onBeforeCompile=s=>{
    s.uniforms.clothTime=time
    s.vertexShader='uniform float clothTime;varying float ripple;\n'+s.vertexShader.replace('#include <begin_vertex>',`
     #include <begin_vertex>
     float f=uv.x;
     float phase=dot(position,vec3(.7,.06,.15)) + 7.5*f - clothTime*4.05;
     float wave=sin(phase+.92*uv.y+.43*sin(phase*1.3));
     transformed.z+=f*(.39*wave+.149*sin(phase*2.18+uv.y));
     transformed.y+=f*(.12*sin(phase*1.2+uv.y)-.39)+.08*f*f*wave;
     transformed.x-=f*(.103+.06*sin(phase));
     ripple=.87+.13*cos(phase)+.04*sin(2.3*phase);
    `)
    s.fragmentShader='varying float ripple;\n'+s.fragmentShader.replace('#include <color_fragment>','#include <color_fragment>\ndiffuseColor.rgb*=ripple;')
  }
  return g.mesh(parent,m,false,true,'Coastal flags')
 }
 return {plant,bake,time}
}
function signSheet(){
 const words=[
 ['MONACO   GRAND   PRIX','#faf5e9','#c41d2b'],['M O N T E – C A R L O','#b8162b','#fff7ee'],['A U R U M','#124536','#ffe4a1'],['PISTA','#faca21','#ce2525'],['CÔTE D’AZUR','#11213c','#e7eff8'],['A P E X','#14161b','#ffffff'],['MONACO','#e02b23','#fff4ea'],['RIVIERA','#1b5183','#fffef2']
 ]
 return drawTex(2048,2048,(c,w,h)=>{
   for(let i=0;i<8;i++){
    const [word,bg,fg]=words[i],y=i*256
    c.fillStyle=bg;c.fillRect(0,y,w,256);c.fillStyle=fg
    c.font=i===2||i===4?'bold 168px Georgia':'italic 900 175px Helvetica Neue,Arial'
    c.textAlign='center';c.textBaseline='middle';c.fillText(word,w/2,y+132,w-244)
    for(let side of [-1,1]){
      let x=w/2+side*(w/2-110)
      if(i===0||i===6){
        c.fillStyle=i===0?'#e4202b':'#fff9ef'
        for(let j=0;j<3;j++)for(let k=0;k<5;k++)if((j+k)%2===0)c.fillRect(x+(j-1.5)*29,y+52+k*29,29.5,29.5)
      }else {
        c.strokeStyle=fg;c.lineWidth=5;c.beginPath();c.arc(x,y+128,49,0,Math.PI*2);c.stroke()
        c.font='italic 900 62px Arial';c.fillText(word[0],x,y+132)
      }
    }
    c.fillStyle='#ffffff30';c.fillRect(0,y+1,w,3)
   }
 })
}
export function raceWeekend(parent,town,bank,cast){
 const g=root(parent),stands=new Batch,paint=new Batch,post=new Batch,boards=new Batch,scaffold=new Batch,apparatus=new Batch,roofs=new Batch
 const standards=ensigns(g),chairs=seating(g)
 const crowd=audience(g,bank,cast),cloth=flags(g,post),r=rng(8976)
 const steel=std({roughness:.49,metalness:.32,side:T.DoubleSide}),mat=lambert({side:T.DoubleSide}),signs=lambert({map:signSheet(),side:T.DoubleSide})
 const deck=0xa4a6a7
 const setPanel=(a,b,h,id,front=true)=>{
  const c=b.clone().add(vec(0,h,0)),d=a.clone().add(vec(0,h,0))
  boards.quad(a,b,c,d,0xffffff,front?0:1,1-(id+.986)/8,front?1:0,1-(id+.014)/8)
 }
 function stand(s,side,width,steps,offset=9.3,high=1.4,step=.422,awning=false,style=0){
  const p=sample(s),a=yaw(p),theta=a+side*PI/2
  const floorY=p.y+p.bank*side*offset
  const atSeat=(u,h,d)=>at(p,side*d,h,u).setY(floorY+h)
  const seats=floor((width-.8)/.574),section=chairs.section(s,theta,seats*steps)
  const depth=.762,half=width*.5
  const seatCol=style?0xbb3135:0x316479
  const top=high+steps*step
  const rear=offset+steps*depth
  const beam=(u,h,d,x,y,z,c)=>stands.box(atSeat(u,h,d),x,y,z,c,a)
  // The section stands are independent modules with a level rake. Twin
  // stringers, back bracing, boards and open service stairs surround each bay.
  for(let k=0;k<steps;k++){
   const h=high+k*step,D=offset+k*depth
   beam(0,h-.106,D+.34,depth+.028,.188,width,deck)
   beam(0,h+.043,D+.665,.118,.28,width,seatCol)
   beam(0,h-.244,D+.04,.072,.33,width,0x5d6568)
   for(let j=0;j<seats;j++){
    const u=(j+.5)*.574-half+.37
    if(j%25<2){
     // Service aisles use a half-height step between every pair of rows.
     if(j%25===0){
       const v=u+.287
       beam(v,h+step*.25,D+.529,.378,step*.5,1.119,0x737b81)
       beam(v,h+step*.5+.008,D+.371,.069,.016,1.081,0xe8e3cc)
       beam(v,h+.009,D+.023,.047,.016,1.084,0xded9c4)
       if(k%3===0)scaffold.beam(atSeat(v,h+.03,D+.106),atSeat(v,h+.98,D+.106),.026,0xb3b8b9)
       scaffold.beam(atSeat(v,h+.98,D+.106),atSeat(v,h+.98+step,D+depth+.106),.028,0x9fa7ad)
     }
     continue
    }
    let pt=atSeat(u,h,D+.432)
    section.push(pt)
    if(r()<.045)continue
    crowd.add(pt,theta,1,s,undefined,.975)
   }
  }
  section.end()
  stands.quad(atSeat(-half,high-.6,offset),atSeat(half,high-.6,offset),atSeat(half,top-.6,rear),atSeat(-half,top-.6,rear),0x47494c)
  for(let j=0;j<=width+.1;j+=3.6){
   let u=j-half
   scaffold.beam(atSeat(u,-4,rear),atSeat(u,top+.92,rear),.06,0x868a91)
   scaffold.beam(atSeat(u,-4,offset),atSeat(u,high+.76,offset),.044,0x888f9a)
   if(j+3.6<=width){
    scaffold.beam(atSeat(u,-.6,rear),atSeat(u+3.6,top-.5,rear),.043,0xaaafb0)
    scaffold.beam(atSeat(u+3.6,-.6,rear),atSeat(u,top-.5,rear),.039,0x87888e)
   }
  }
  for(let d of [0,.37,.82]){
    beam(0,high+d,offset,.061,.062,width,0xb2bab9);beam(0,top+d,rear,.06,.049,width,0xa3adb0)
  }
  for(let u of [-half,half]){
   scaffold.beam(atSeat(u,high+.85,offset),atSeat(u,top+.86,rear),.055,0xdfdeda)
   for(let k=0;k<=steps;k+=3)scaffold.beam(atSeat(u,high+k*step,offset+k*depth),atSeat(u,high+k*step+.88,offset+k*depth),.032,0x9fa5a9)
  }
  const frontage=s<0&&s>-209&&s< -60
  const n=max(1,round(width/11))
  // At eye level the grandstand has a perforated dark windbreak with a
  // few event signs and a single matching strip along the top of the frame.
  if(frontage){
    const c1=atSeat(-half,high-.92,offset-.096),c2=atSeat(half,high-.92,offset-.096)
    paint.quad(c1,c2,atSeat(half,high+.125,offset-.096),atSeat(-half,high+.125,offset-.096),0x282e37)
    beam(0,high+.14,offset-.115,.07,.054,width,0xf5efe1)
    for(let z of [offset-.142,rear+.143])for(let u=-half+.1;u<half;u+=2.46){
      beam(u,high-.365,z,.052,.961,.041,0x888e94)
    }
  }
  for(let j=0;j<n;j++){
    let u=width*j/n-half
    if(!frontage||j===1) setPanel(atSeat(u,high-1,offset-.12),atSeat(u+width/n,high-1,offset-.12),1.14,(style+j)%2?4:0,side!==1)
    setPanel(atSeat(u,top-.37,rear+.1),atSeat(u+width/n,top-.37,rear+.1),1.22,(style+j)%3?1:2,side===1)
  }
  if(awning){
   for(let u=-half+.25;u<half;u+=7.25){
    scaffold.beam(atSeat(u,top-.62,rear),atSeat(u,top+2.8,rear),.089,0x858b8c)
    scaffold.beam(atSeat(u,top+1,rear),atSeat(u,top+2.7,offset+1),.06,0xbfc2c1)
   }
   stands.quad(atSeat(-half,top+2.82,rear+.39),atSeat(half,top+2.82,rear+.39),atSeat(half,top+2.67,offset-.74),atSeat(-half,top+2.67,offset-.74),0xfffdf6)
   beam(0,top+2.53,offset-.74,.12,.34,width,0xefefea)
  }
  if(width>=16&&(s< -209||s>=-60))for(let side of [-1,1])cloth.plant(atSeat((half-.55)*side,top-.2,rear+.09),3.7+r()*1.4,2.25,r()<.67?0:2,r()*.42-.28)
 }
 const round=Math.round
 for(let args of [
  [-222,1,29,9,10,1.05,.368],[-191,1,29,8,11,1.23,.415],[-160,1,29.5,10,11,1.21,.409],[-129,1,29.5,9,11,1.27,.402],
  [-97,1,27.5,7,11,1.18,.39],[-65,1,30,8,11,1.02,.39],
  [107,1,36,11,9.7,1.11,.405],[141,1,25,11,10.1,1.06,.396,true],[183,1,29,12,10.9,1.25,.44,true],[210,-1,29,13,10.7,1.2,.47],
  [238,-1,27,9,10.6,1.11,.43],[480,1,28,4,10,1,.365],
  [903,-1,23,9,11.6,1.2,.42],[961,-1,26,7,11,1.2,.41,true],[992,-1,31,6,11.3,1.23,.43],
  [1158,1,13,6,10,1.39,.41],[1220,1,25,6,10,1.4,.46],[1251,1,22,8,10.3,1.1,.41],[1281,1,20,8,10,1.1,.44],[1301,1,14,5,10.5,1.25,.40],
  [2017,-1,30,4,11.5,1,.43],[2091,1,21,6,9.5,1.2,.45],[2119,1,15,7,13,1.3,.43],
  [2188,1,24,7,10.6,1.1,.446],[2242,1,25,5,9,1.2,.45],[2355,1,32,8,9.4,1.31,.41],
  [2446,1,34,11,10.5,1.2,.425],[2484,1,36,11,10,1.6,.415],[2523,1,34,9,9.9,1.6,.424],
  [2568,-1,27.5,11,12.3,1.4,.48],[2616,-1,30,8,11.5,1,.43],
  [2653,-1,38,11,9.6,1.1,.401],[2695,-1,35,11,11,1.3,.45],
  [2776,-1,35,12,10.8,1.2,.419],[2815,-1,37,10,10,1.29,.46],[2857,-1,35,9,10,1.2,.45],[2890,-1,22,8,10.5,1.25,.425],
  [3042,-1,26,9,12,1.43,.465]
 ])stand(...args)
 // Occupied balconies, pit team and signed marshal openings.
 for(let {from,to,orientation}of town.perches){
   const l=from.distanceTo(to)
   if(l<.6)continue
   let idx=0,ds=1e12
   for(let i=0;i<L;i+=15){
    const p=sample(i),d=(p.x-from.x)**2+(p.z-from.z)**2
    if(d<ds){idx=i;ds=d}
   }
   let a=sample(idx),c=from.clone().lerp(to,.5)
   const theta=Math.atan2(c.x-a.x,c.z-a.z)
   for(let j=.4;j<l;j+=1+r()*1.12){
    if(r()<.44)continue
    crowd.add(from.clone().lerp(to,j/l),theta,5,idx)
   }
 }
 function gantry(s,id,high=5.98,bridge=false){
  const p=sample(s),a=yaw(p),w=p.half+1.14,H=bridge?2.24:1.49
  for(let sign of [-1,1]){
   for(let u of [-.61,.61]){
    post.box(at(p,sign*w,high*.48,u),.23,high+1.3,.23,0xb5b7b4,a)
    for(let v=.42;v<high;v+=1.5)scaffold.beam(at(p,w*sign,v,-.62),at(p,w*sign,v+1.48,.62),.041,0xacadaa)
   }
  }
  stands.box(at(p,0,high+H*.5),w*2+.86,H,bridge?3.7:1.34,bridge?0x7b7a77:0x44464a,a)
  for(let s of [1,-1]){
    let dz=(bridge?1.871:.69)*s
    setPanel(at(p,-w-.45,high-.015,dz),at(p,w+.45,high-.015,dz),H+.026,id,s<0)
  }
  if(bridge){
   for(let j=-w+.2;j<w-.4;j+=.87)crowd.add(at(p,j,high+.29,-1.56),a+PI,5,s)
   stands.box(at(p,0,high+2.55),w*2+1.5,.15,4.46,0xe6e5de,a)
  }
  if(s===-4){
   for(let i=-2;i<3;i++){
    stands.box(at(p,1.02*i,high-.562),.93,1.094,.5,0x191b1f,a)
    for(let j=0;j<2;j++)apparatus.oval(at(p,1.02*i,high-.29-j*.487,-.31),.197,.195,.082,0x361119,a,10)
   }
  }
 }
 for(let spec of [[-4,0,6.8],[137,2,5.53],[322,3],[647,4,6.5,true],[853,5],[1132,0],[1525,1,5.36],[1950,4,5.35],[2041,3],[2291,2,6.3,true],[2502,6],[2683,3],[2806,2],[2900,7,5.01],[2980,1,6.2,true],[3091,4,6.2,true]])gantry(...spec)
 const marker=drawTex(512,384,(c,w,h)=>{
  c.fillStyle='#f7f6ec';c.fillRect(0,0,w,h);c.fillStyle='#17181a';c.font='900 102px Arial';c.textAlign='center'
  for(let j=0;j<3;j++)c.fillText((j+1)*50+'',256,102+j*128)
 })
 const marks=new Batch
 for(let id of [1,3,5,6,8,10,12,13,15,18,19]){
   const c=track.corners[id-1]
   for(let j=1;j<=(id===1||id===5||id===10?3:id===3||id===12||id===15?2:1);j++){
     const p=sample(c.s-j*50),side=-c.sign,d=(p.half+.084)*side
     const h=2.68
     marks.quad(at(p,d-.85,h-.24),at(p,d+.85,h-.24),at(p,d+.85,h+.29),at(p,d-.85,h+.29),0xffffff,0,1-j/3+.002,1,1-(j-1)/3-.002)
     post.box(at(p,d,h,-.052),1.734,.552,.076,0x797d7c,yaw(p))
     post.box(at(p,d+.55*side,h-.44,-.129),.091,1.6,.08,0x6b7272,yaw(p))
     for(let dy of [-.16,.16])post.box(at(p,d,h+dy,-.104),1.607,.057,.063,0xb5b7b6,yaw(p))
   }
 }
 marks.mesh(g,lambert({map:marker}),true,true,'Braking boards')
 // The municipal pool and deck on Route de la Piscine.
 const poolAngle=.18,center=vec(65.38,3.13,92)
 function pool(x,y,z){return vec(x,y,z).applyAxisAngle(U,poolAngle).add(center)}
 stands.box(pool(0,-.53,0),23.1,1.19,56,0xf1efdf,poolAngle)
 const tile=new Batch
 tile.box(pool(0,.1,0),19.4,.11,50.1,0x36c4d1,poolAngle)
 for(let j=-4;j<=4;j++)tile.box(pool(j*2.12,.176,0),.10,.03,49.7,j%2?0x10668b:0xc7efd9,poolAngle)
 tile.mesh(g,std({roughness:.16,metalness:.2}))
 for(let x of [-10.5,10.5]){
  for(let i=-25;i<25;i+=3)post.pole(pool(x,.6,i),.032,1.11,0xceced0,5)
  scaffold.beam(pool(x,1.16,-25),pool(x,1.16,25),.041,0xd8d9da)
 }
 const checkPost=at(sample(1),6.5,1.33)
 stands.box(checkPost,1.1,2.64,2.4,0x46474e,yaw(sample(1)))
 const flagsMesh=cloth.bake()
 stands.mesh(g,mat,true,true,'Hospitality structures')
 paint.mesh(g,mat,true,true);scaffold.mesh(g,steel,false,true,'Stand bracing');post.mesh(g,steel,true,true,'Posts and railings')
 boards.mesh(g,signs,true,true,'Broadcast signs');apparatus.mesh(g,mat,true,true,'Timing lights')
 for(const patron of town.patrons)crowd.add(...patron)
 crowd.bake()
 return {crowd,g,chairs,update(ctx){
   chairs.update(ctx)
   cloth.time.value=ctx.time;standards.update(ctx.time);crowd.update(ctx)
 }}
}
