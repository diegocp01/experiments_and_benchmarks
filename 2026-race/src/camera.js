import * as T from 'three'
import {pt,path} from './track'
import {ease,sat,mix} from './timing'
const pi=Math.PI
export function compose(cam,st,free){
 const {pack:p,d,f,m,t}=st
 const [X,G,A,O,M]=p
 let eye,aim,fov,roll=0,cut=m,shutter=.013
 const u=sat(f/6),v=ease(u), mid=(a,b)=>.5*(a+b)
 const shot=(s,x,y,targetS,targetX,h,lens,bank=0)=>{
  eye=pt(s,x,y);aim=pt(targetS,targetX,h)
  fov=lens;roll=bank
 }
 const follow=(obj,dx,dy,dz,lens,tx=0,height=.44,advance=0,bank=0)=>shot(obj.s+dz,obj.x+dx,dy,obj.s+advance,obj.x+tx,height,lens,bank)
 const pass=(obj,side,length,vel,y,at=2.7)=>{
  const z=(at-f)*vel
  const x=9.06*side
  const span=Math.hypot(x-obj.x,z,y)
  shot(obj.s+z,x,y,obj.s,obj.x,.52,2*Math.atan(length/span)*180/pi,side*.026*Math.cos(f))
  shutter=.009
 }
 if(free){
  const obj=p[free.focus]||A
  const subject=obj.show?obj:A,ang=free.theta,r=free.r
  const x=r*Math.sin(ang)*Math.cos(free.phi),z=-r*Math.cos(ang)*Math.cos(free.phi)
  // Raise the camera above walls and nearby cars when passing around the field.
  const edge=ease((Math.abs(subject.x+x)-8)/3)
  const other=Math.max(...p.map(car=>!car.show||car.idx===subject.idx?0:ease((2.34-Math.abs(car.x-subject.x-x))/.97)*ease((4.5-Math.abs(car.s-subject.s-z))/1.54)))
  const height=Math.max(.45+r*Math.sin(free.phi),edge*6.8,other*1.43,ease((r-12)/5)*10.8)
  follow(subject,x,height,z,42,0,.47)
  shutter=.008
 }else switch(m){
  case 0:
   if(f<2.6)follow(O,-1.21+v*4,1.06+.32*f,-5.74-1.23*f,42,-.84,.59,0,-.019)
   else {cut=20;shot(d+13-(f-2.6)*1.65,-4.4+v*5,2.64-.49*(f-2.6),d-1,-.37,.51,27+5.4*(f-2.6),.018)}
   break
  case 1:
   follow(A,-8.68+2.97*v,1.03+1.87*v,5.8-11.1*v,22.6+6*v,0,.46,0,-.03)
   break
  case 2:
   pass(G,-1,3.22,11.3,1.45)
   break
  case 3:
   shot(d-15+17*v,6.3-2*v,16.4+7.1*Math.sin(u*pi),d-5,0,.08,47,-.14+v*.23)
   break
  case 4:
   if(f<3.75){
    const ss=mid(G.s,O.s)
    shot(ss-11.6+f*.48,-4.1+f*.66,1.52+.79*f,ss-.8,.23,.32,39,-.026)
   }else {cut=21;follow(A,1.39-.54*(f-3.75),1.06,-5.96,36,0,.52,.2,.019)}
   break
  case 5:pass(A,1,2.11,12,1.03);break
  case 6:
   {
    const avg=mid(O.s,A.s), spread=Math.abs(O.s-A.s)
    shot(avg+7.1*Math.cos(3.07*u),-7.48,2.78+2.89*v,avg,1.15,.395,33+spread*1.9,-.047)
   }
   break
  case 7:
   if(f<3.4){
    shot(X.s-.5,X.x+.227,1.251,X.s+7.2,X.x+1.85,.63,65,.018)
    shutter=.008
   }else{cut=22;follow(X,-3.34,1.48,6-.26*(f-3.4),35,.24,.38,0,-.016)}
   break
  case 8:
   shot(d+9-18*v,-10.72+2*v,14.45-6.3*Math.sin(pi*u),d-3.03,.14,.37,44.7,.094-v*.14)
   break
  case 9:pass(G,-1,2.25,11.3,1.68);break
  case 10:
   if(f<3.08)follow(A,1.43-f*.91,1.07+.12*Math.sin(u*pi),6.23-.34*f,37.1,0,.42,0,-.018)
   else {cut=23;shot(d-15.2+(f-3.08),2.74-.8*(f-3.08),3.65+.37*(f-3.08),d-2,.47,.52,37,.016)}
   break
  case 11:
   if(f<4.6){
    shot(mid(A.s,O.s)+6.9-1.27*f,9.12,2.39-.23*f,mid(A.s,O.s),1.67,.47,34.8+5*ease(f-3.6),.018)
   }else if(f<6.06){
    cut=24
    const dz=(5.78-f)*35
    shot(O.s+dz,8.94,1.77,O.s,O.x,.42,2*Math.atan(3.83/Math.hypot(8.94-O.x,dz,1.77))*180/pi,-.023)
    shutter=.006
   }else{
    cut=25
    let k=(f-6.06)/3.94
    follow(O,4.12*Math.cos(k*1.32),1.06+1.51*k,5.77+1.17*k,39.1,1.33,.41,0,.012)
    shutter=0
   }
   break
 }
 if(!free){
  const shake=(m===7&&f<3.4)?.009:.0032
  eye.y+=shake*(Math.sin(t*47)+.56*Math.sin(t*33))
  roll+=.0009*Math.cos(t*36)
 }
 cam.fov=fov;cam.position.copy(eye);cam.lookAt(aim);cam.rotateZ(roll)
 cam.updateProjectionMatrix();cam.updateMatrixWorld(true)
 return {cut,focus:eye.distanceTo(aim),shutter}
}
