// Third-person boom. A high truck or oncoming bus can crowd in behind the
// player. Find where it crosses the boom, then put the sightline above its
// roof. Release slowly to avoid camera bobbing as we pass a line of cars.
import {Vector3} from 'three'
import {clamp,mix,smooth,PI} from './math.js'
const {abs,cos,sin,min,max,sqrt}=Math
const forward=new Vector3(),up=new Vector3(0,1,0),aim=new Vector3()
const hit={}
function intersects(o,sx,sz,x,z,len){
 const f=o.u,a=f[0],b=f[2],dx=sx-o.x,dz=sz-o.z
 let enter=0,exit=len
 for(let i=0;i<2;i++){
  const u=i?b:a,d=x*u.x+z*u.z,p=dx*u.x+dz*u.z
  const size=o.size[i?2:0]+.257+abs(u.y)*o.size[1]
  if(abs(d)<.0001){if(abs(p)>size)return -1;continue}
  const v0=(-size-p)/d,v1=(size-p)/d
  enter=max(enter,min(v0,v1));exit=min(exit,max(v0,v1))
 }
 return exit>enter?enter:-1
}
export function cameraRig(){
 let raise=0,lastSim,lastTime=-1
 function chase(camera,sim,yaw,nod,zoom){
  let p=sim.player,g=sim.span,t=sim.time
  const dt=clamp(t-lastTime,0,.11)
  const distance=8.94+smooth(4,32,abs(p.speed))*1.18
  const phi=clamp(.325-nod,-.33,1.506)
  const r=cos(phi)*distance
  const dx=sin(p.yaw+yaw),dz=cos(p.yaw+yaw)
  let targetY=p.y+1.18
  let y=targetY+sin(phi)*distance,x=p.x+dx*r,z=p.z+dz*r
  let high=y
  for(let a of sim.activeCars){
   if(!a.id||abs(p.z-a.z)>17||abs(p.x-a.x)>17)continue
   const o=sim.boxes[a.id]
   if(!o?.body||o.y-o.ry>y+.4)continue
   let u=intersects(o,p.x,p.z,dx,dz,r)
   if(u<0||o.y+o.ry<targetY-1.6)continue
   // For very close trucks, raise the pivot toward our roof as well.
   const roof=o.y+o.ry+.46
   let clearance=targetY+(roof-targetY)*r/max(u,2.6)
   high=max(high,min(targetY+8.7,clearance))
  }
  for(let j=1;j<=4;j++){
   const q=j*.25
   const surface=g.sample(mix(p.x,x,q),-mix(p.z,z,q),hit,2)
   if(surface.ok&&surface.y<p.y+5.6&&surface.y>p.y-8)
     high=max(high,targetY+(surface.y+.39-targetY)/q)
  }
  // The outward swing stops against the actual legs of the two towers.
  for(let tower of [0,-1280]){
   if(abs(z-tower)>8.12||abs(x)<10.17)continue
   if(abs(p.x)<10.1)x=Math.sign(x)*10.07
   else if(abs(p.z-tower)>8.3)z=tower+Math.sign(p.z-tower)*8.32
  }
  let lift=max(0,high-y)
  if(lastSim!==sim||abs(t-lastTime)>.25)raise=lift
  else raise=max(lift,raise*Math.exp(-dt*3.18))
  lastSim=sim;lastTime=t
  camera.position.set(x,y+raise,z)
  let ahead=3.04*smooth(.17,1,cos(yaw))*smooth(1.32,.51,abs(nod))
  camera.lookAt(p.x-sin(p.yaw)*ahead,targetY+.087*raise,p.z-cos(p.yaw)*ahead)
 }
 function rear(camera,car,sim){
  let p=sim.player,angle=p.pitch*.34
  // Mount just above the hatch, looking through the gap behind the car.
  camera.position.set(0,1.961,2.48).applyMatrix4(car.matrixWorld)
  camera.rotation.set(-.101-angle,p.yaw+PI,-p.roll*.37,'YXZ')
 }
 return {chase,rear}
}
