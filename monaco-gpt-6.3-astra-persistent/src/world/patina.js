// Masks are painted in metres along the street. Ambient paving work is fixed
// to the road, the varnish of racing rubber follows the dynamic driving line.
import * as T from 'three'
import {rng,drawTex} from './mesh.js'

export function streetRepairs(){
 const rand=rng(2761)
 const map=drawTex(1024,4096,(c,w,h)=>{
  c.fillStyle='#808080';c.fillRect(0,0,w,h)
  const stroke=(a,b,width,alpha,bright=false)=>{
    c.strokeStyle=bright?'rgba(255,255,255,'+alpha+')':'rgba(0,0,0,'+alpha+')'
    c.lineWidth=width
    c.beginPath();c.moveTo(...a);c.lineTo(...b);c.stroke()
  }
  // Top courses have different mill dates, cut-back edges and drainage seams.
  for(let j=0;j<38;j++){
   const x=rand()*w,y=rand()*h
   const u=33+rand()**1.39*355,L=55+rand()**2*485
   c.save();c.translate(x,y);c.rotate(.006+rand()**3*.1)
   const v=100+rand()*54
   c.fillStyle='rgb('+v+','+v+','+v+')'
   c.fillRect(0,0,u,L)
   for(let [a,b]of [[[0,0],[u,0]],[[0,0],[0,L]],[[u,L],[0,L]],[[u,L],[u,0]]]){
    stroke(a,b,1+rand()*2.5,.18+rand()*.29)
    stroke([a[0]+1,a[1]+2],[b[0]+1,b[1]+2],.5,.1,true)
   }
   c.restore()
  }
  // Torn tar filler and parallel utility cuts, with a crumbly edge.
  for(let j=0;j<142;j++){
   let x=rand()*w,y=rand()*h,t=rand()*Math.PI
   const length=8+rand()**2*117
   const wide=.49+2.63*rand()**3
   if(j<16)t=j%3===0?.06:1.56
   for(let i=0;i<length;i++){
    const step=2+7*rand(),X=x+Math.cos(t)*step,Y=y+Math.sin(t)*step
    if(rand()<.64)stroke([x+1,y+1],[X+1,Y+1],wide+1.8,.105,true)
    stroke([x,y],[X,Y],wide*(rand()*.86+.53),.31+rand()*.36)
    x=X;y=Y;t+=(rand()-.5)*(j<16?.012:.28)
   }
  }
  for(let j=0;j<14300;j++){
    const x=rand()*w,y=rand()*h
    const dark=rand()>.45
    stroke([x,y],[x+rand()*.9,y+rand()**2*46],rand()*.85+1.14,.037+rand()**3*.092,!dark)
  }
  let im=c.getImageData(0,0,w,h)
  for(let i=0;i<im.data.length;i+=4){
    let n=36*(rand()-.5)+(rand()<.053?104*(rand()-.49):0)
    im.data[i]+=n;im.data[i+1]=Math.floor(rand()*256)
    im.data[i+2]=Math.floor(rand()*256)
  }
  c.putImageData(im,0,0)
 })
 map.colorSpace=T.NoColorSpace
 return map
}
export function rubberFilm(){
 const rand=rng(1091)
 const map=drawTex(1024,2048,(c,w,h)=>{
  c.fillStyle='#ffffff';c.fillRect(0,0,w,h)
  // Multiple braking paths and short rubber scuffs on either side of the groove.
  for(let i=0;i<92;i++){
   const x=110+804*rand(),y=rand()*h
   const length=32+520*rand()**1.54,ar=(rand()-.5)*90,sw=3+rand()*46
   const alpha=.016+rand()**4*.154
   for(let a=-sw*.5;a<sw*.5;a+=1.7){
    if(rand()>.78)continue
    let q=c.createLinearGradient(0,y,0,y+length)
    const grey='rgba(8,8,8,'+alpha*(.51+rand())+')'
    q.addColorStop(0,'#08080800');q.addColorStop(.21,grey);q.addColorStop(.73,grey);q.addColorStop(1,'#08080800')
    c.strokeStyle=q;c.lineWidth=1.25+2.27*rand()
    c.beginPath();c.moveTo(x+a,y);c.quadraticCurveTo(x+a+ar*.66,y+.55*length,x+a+ar+.7*rand(),y+length);c.stroke()
   }
  }
 })
 map.colorSpace=T.NoColorSpace;map.wrapS=T.ClampToEdgeWrapping
 return map
}
