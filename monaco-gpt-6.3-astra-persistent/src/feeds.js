import * as T from 'three'
import {sample,balconyS,diff} from './track.js'
import {at,vec,pos} from './world/mesh.js'
export function makeFeeds(renderer,scene,camera,mirror,tv,terrace,cars,phone){
 const rear=new T.PerspectiveCamera(41,mirror.width/mirror.height,.19,418)
 const broadcast=new T.PerspectiveCamera(28,tv.width/tv.height,.3,830)
 let phoneTime=-100,tvTime=-100,mirrorTime=-100
 const hero=cars[3].root
 for(const view of [rear,broadcast,terrace.phoneCamera])if(view)view.layers.enable(2)
 // On-screen devices only resolve elements larger than a few centimetres.
 // Keep building envelopes and the action, skip subpixel hardware.
 if(terrace.phoneCamera){
  terrace.phoneCamera.far=183;terrace.phoneCamera.updateProjectionMatrix()
 }
 const fine=/^(Balcony audience|Capital volutes|Rubber transfer|Stand bracing|Overhead cabling|Bronze handrails|Cantilevered galleries|Terrace garden|Yacht Club · rigging|Coastal flags|Shutters & terraces|Date palms|Catch posts|Stand bracing|Shutters & terrace|Bougainvillea|Rubber marbles|Sewer plates|Galvanized rails|Loggias, awnings|Neighbourhood streets|Seawall & pontoon|Pine trunks and|Riviera roofscape|Umbrella pines and|Window flower|Overhead cabling)/
 scene.traverse(o=>{if(o.isMesh&&fine.test(o.name)&&o.layers.mask===1)o.layers.set(1)})
 const up=vec(0,1,0),localClip=new T.Matrix4(),limits=new T.Frustum()
 const screens=[new T.Sphere(vec(0,1.762,9.211),1.78),new T.Sphere(vec(-8.29,1.911,3.677),1.51)]
 function visible(){
   localClip.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse).multiply(terrace.root.matrixWorld)
   limits.setFromProjectionMatrix(localClip)
   return screens.some(screen=>limits.intersectsSphere(screen))
 }
 return function feeds({sim,t,cockpit,distance,force=false}){
  if(!cockpit&&distance>38)return
  const sh=renderer.shadowMap.autoUpdate,target=renderer.getRenderTarget()
  renderer.shadowMap.autoUpdate=false
  if(cockpit&&(Math.abs(t-mirrorTime)>1/29||force)){
   mirrorTime=t
   rear.position.set(0,1.05,2.43).applyQuaternion(hero.quaternion).add(hero.position)
   rear.up.copy(up).applyQuaternion(hero.quaternion)
   rear.lookAt(vec(0,.59,18).applyQuaternion(hero.quaternion).add(hero.position))
   const v=hero.visible;hero.visible=false
   renderer.setRenderTarget(mirror);renderer.render(scene,rear)
   hero.visible=v
  }
  if(distance<5&&terrace.phoneCamera?.visible&&(Math.abs(t-phoneTime)>1/20||force)){
   phoneTime=t
   const v=terrace.root.visible;terrace.root.visible=false
   renderer.setRenderTarget(phone);renderer.render(scene,terrace.phoneCamera)
   terrace.root.visible=v
  }
  if(distance<38&&(Math.abs(t-tvTime)>.062||force)&&(force||visible())){
   tvTime=t
   const v=terrace.root.visible;terrace.root.visible=false
   let s=sim.player.s
   let ds=1e4
   for(const c of sim.cars){
    let d=diff(balconyS,c.s)
    if(Math.abs(d)<Math.abs(ds)){s=c.s;ds=d}
   }
   if(Math.abs(ds)<77){
    broadcast.position.copy(pos(balconyS+32,-6,5.5))
    broadcast.lookAt(pos(s,0,.63))
    broadcast.fov=T.MathUtils.clamp(548/broadcast.position.distanceTo(pos(s)),12,52)
   }else{
    broadcast.position.copy(pos(s-7,1.4,3))
    broadcast.lookAt(pos(s+4,0,1));broadcast.fov=39
   }
   broadcast.updateProjectionMatrix()
   renderer.setRenderTarget(tv);renderer.render(scene,broadcast)
   terrace.root.visible=v
  }
  renderer.shadowMap.autoUpdate=sh;renderer.setRenderTarget(target)
 }
}
