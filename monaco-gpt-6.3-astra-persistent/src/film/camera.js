import * as T from 'three'
import {subpixels} from './shutter.js'
import {vertex,evaluate,scatter,resolve,image} from './passes.js'
import {vec} from '../world/mesh.js'
import {ease,clamp} from '../director.js'
import {wrap,diff,balconyS} from '../track.js'
import {HANDOFF} from '../sim.js'
import {sunDir} from '../world/lighting.js'

const frameGeometry=new T.BufferGeometry()
frameGeometry.setAttribute('position',new T.Float32BufferAttribute([-1,-1,0,3,-1,0,-1,3,0],3))
frameGeometry.setAttribute('uv',new T.Float32BufferAttribute([0,0,2,0,0,2],2))
const target=opt=>new T.WebGLRenderTarget(64,64,{type:T.HalfFloatType,depthBuffer:false,stencilBuffer:false,generateMipmaps:false,...opt})
const uniform=value=>({value})
const five=()=>Array.from({length:5},()=>new T.Vector4())
const v2=()=>new T.Vector2()
export function cameraFilm(renderer,maps){
 const ok=renderer.extensions.has('EXT_color_buffer_float')
 if(!ok)return {enabled:false,render(s,c){renderer.setRenderTarget(null);renderer.render(s,c)}}
 const plane=new T.OrthographicCamera(-1,1,1,-1,0,1)
 const raw=target({depthBuffer:true,samples:4,depthTexture:new T.DepthTexture(64,64,T.UnsignedIntType)})
 const half=target(),glare=target(),blur=target(),historyA=target(),historyB=target()
 let read=historyA,write=historyB,jitter=0,didAA=false
 const resolved=uniform(raw.texture)
 const size=v2(),pixel=v2(),rayScale=v2(),clips=v2()
 const basis={colorMap:uniform(raw.texture),depthMap:uniform(raw.depthTexture),pixel:uniform(pixel),rayScale:uniform(rayScale),clips:uniform(clips)}
 function pass(fragmentShader,uniforms,toneMapped=false){
   let material=new T.ShaderMaterial({uniforms,vertexShader:vertex,fragmentShader,depthTest:false,depthWrite:false,toneMapped})
   const tri=new T.Mesh(frameGeometry,material);tri.frustumCulled=false;tri.matrixAutoUpdate=false
   return to=>{renderer.setRenderTarget(to);renderer.render(tri,plane)}
 }
 const horizon=pass(evaluate,{...basis,colorMap:resolved})
 const dx=v2(),dy=v2()
 const gather=pass(scatter,{field:uniform(half.texture),delta:uniform(dx)})
 const bloom=pass(scatter,{field:uniform(blur.texture),delta:uniform(dy)})
 const oldVP=new T.Matrix4(),toOld=new T.Matrix4(),prevLocation=vec(0,-1e5,0),history=[]
 const centers=five(),carToLast=Array.from({length:5},()=>new T.Matrix4()),axes=five(),up=vec()
 const mapping={lastEye:uniform(toOld),centers:uniform(centers),carToLast:uniform(carToLast),axes:uniform(axes),upEye:uniform(up)}
 const confidence=uniform(0),previous=uniform(read.texture)
 const temporal=pass(resolve,{...basis,...mapping,previous,confidence})
 const optics=new T.Vector4(),film=new T.Vector4(),settings=new T.Vector4(),air=new T.Vector4(),exhaustScale=v2()
 const effect={sunEye:uniform(vec()),daylight:uniform(1),visorImage:uniform(null),...basis,...mapping,colorMap:resolved,diffuseField:uniform(half.texture),bloom:uniform(glare.texture),noiseMap:uniform(maps.noise),
   optics:uniform(optics),film:uniform(film),settings:uniform(settings),air:uniform(air),exhaustScale:uniform(exhaustScale),frameClock:uniform(0),agx:uniform(.27)}
 const finish=pass(image,effect,true)
 const scratch=vec(),axis=vec(),oldQuat=new T.Quaternion(),inv=new T.Matrix4()
 const config={enabled:true,ao:1,glow:.062,grain:1,agx:.21,ev:1.168,shutter:1,sharpness:.085,samples:4,focus:1,taa:1,jitter:.415}
 let lastT=-1,oldMode=-1,lastFov=0
 function render(scene,camera,sim,cars,dir,state){
   if(!config.enabled){renderer.setRenderTarget(null);renderer.render(scene,camera);return}
   renderer.getDrawingBufferSize(size)
   const w=size.x,h=size.y
   if(raw.width!==w||raw.height!==h||config.samples!==raw.samples){
     if(raw.samples!==config.samples){raw.dispose();raw.samples=config.samples}
     pixel.set(1/w,1/h)
     raw.setSize(w,h);historyA.setSize(w,h);historyB.setSize(w,h);didAA=false
     half.setSize(Math.ceil(w/2),Math.ceil(h/2));blur.setSize(Math.ceil(w/6),Math.ceil(h/6));glare.setSize(blur.width,blur.height)
     dx.set(4.1/w,0);dy.set(0,6.2/h)
   }
   const t=sim.time,p=sim.player,v=p.v,hero=cars[3].root
   const mode=dir.rear?4:dir.mode
   const intro=t<HANDOFF&&!state.replaying&&mode!==10
   const spectator=intro&&t<18||mode===9
   const cockpit=mode===0&&!state.ending
   const helmet=cockpit?(intro?ease(22.895,23.182,t):1):0
   clips.set(camera.near,camera.near/camera.far)
   const tan=Math.tan(.5*camera.fov*Math.PI/180)
   rayScale.set(camera.aspect*tan,tan)
   let dt=t-lastT
   const smooth=dt>0&&dt<.14&&camera.position.distanceTo(prevLocation)<dt*119+1&&mode===oldMode&&Math.abs(lastFov-camera.fov)<6
   const still=dt===0&&camera.position.distanceToSquared(prevLocation)<1e-8&&Math.abs(oldQuat.dot(camera.quaternion))>.9999995&&Math.abs(lastFov-camera.fov)<.001&&mode===oldMode
   confidence.value=didAA&&(smooth||still)?config.taa:0
   oldQuat.copy(camera.quaternion)
   toOld.multiplyMatrices(oldVP,camera.matrixWorld)
   up.set(0,1,0).transformDirection(camera.matrixWorldInverse)
   const candidates=[]
   for(const m of cars)if(m.root.visible)candidates.push(m)
   candidates.sort((a,b)=>a.root.position.distanceToSquared(camera.position)-b.root.position.distanceToSquared(camera.position))
   for(let k=0;k<5;k++){
    const m=candidates[k],c=centers[k],a=axes[k],b=carToLast[k]
    if(!m){c.set(0,1e5,0,0);b.copy(toOld);continue}
    scratch.set(0,.504,0).applyQuaternion(m.root.quaternion).add(m.root.position).applyMatrix4(camera.matrixWorldInverse)
    c.set(scratch.x,scratch.y,scratch.z,1)
    axis.set(0,0,-1).applyQuaternion(m.root.quaternion).transformDirection(camera.matrixWorldInverse)
    a.set(axis.x,axis.y,axis.z,0)
    const prev=history[m.entry.id]
    m.root.updateMatrix()
    if(prev&&(smooth||still)){
      inv.copy(m.root.matrix).invert()
      b.multiplyMatrices(oldVP,prev).multiply(inv).multiply(camera.matrixWorld)
    }else b.copy(toOld)
   }
   for(let m of candidates){
     m.root.updateMatrix();(history[m.entry.id]??=new T.Matrix4()).copy(m.root.matrix)
   }
   const dist=camera.position.distanceTo(hero.position),scale=h/1080
   const shutter=(!smooth?0:Math.min(.69,(spectator?.00205:cockpit&&!intro?.00485:.0044)/dt))*config.shutter
   const prize=camera.userData.prizeLens
   const focus=prize?prize.focus:spectator?25:intro?Math.max(.035,dist-(t<22.4?.77:.137)):27
   const tilt=prize?prize.aperture:spectator?.98:!intro?.08:.44-.41*ease(21.08,22.76,t)
   const fog=wrap(p.s)
   const open=mode<=5||mode===8
   effect.sunEye.value.copy(sunDir).transformDirection(camera.matrixWorldInverse)
   effect.daylight.value=(!intro&&open&&!state.ending)?1-ease(1517,1531,fog)*(1-ease(1943,1957,fog)):1
   const flash=(!intro&&open)?(ease(1943.4,1963,fog)*(1-ease(1964,2036,fog)))*1.51:0
   const lensCross=intro?ease(22.859,22.925,t)*(1-ease(23.109,23.182,t)):0
   effect.visorImage.value=lensCross?cars[3].mat.userData.uniforms.carProbe.value:null
   optics.set(shutter,focus,config.focus*tilt*scale/Math.max(1,dir.zoom*1.83-.83),scale*(17+7*ease(22.82,22.964,t)))
   film.set(helmet,flash,scale*(prize?3.58:intro?1.82:.89),config.grain)
   settings.set(config.ao,config.glow*(spectator?1.32:1),config.sharpness,lensCross)
   effect.frameClock.value=t;effect.agx.value=config.agx
   // Project the strongest exhaust plume, then distort only objects behind it.
   air.set(0,0,0,0);exhaustScale.set(1,1)
   for(let car of candidates){
     const actor=sim.cars[car.entry.id]
     if(actor.throttle<.22)continue
     const q=car.root
     scratch.set(0,.56,2.71).applyQuaternion(q.quaternion).add(q.position).applyMatrix4(camera.matrixWorldInverse)
     if(scratch.z>-.41||scratch.z< -53)continue
     const d=-scratch.z
     scratch.applyMatrix4(camera.projectionMatrix)
     if(Math.abs(scratch.x)>1.33||Math.abs(scratch.y)>1.35)continue
     air.set(scratch.x*.5+.5,scratch.y*.5+.5,actor.throttle*(1-ease(12,44,d)),d-.07)
     exhaustScale.set(.52/(d*rayScale.x),.24/(d*rayScale.y))
     break
   }
   prevLocation.copy(camera.position);lastT=t;oldMode=mode;lastFov=camera.fov
   oldVP.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse)
   const projection=camera.projectionMatrix.elements
   const saveX=projection[8],saveY=projection[9]
   if(confidence.value>.001){
     const [x,y]=subpixels[jitter++%subpixels.length]
     projection[8]=saveX-x*pixel.x*.125*config.jitter
     projection[9]=saveY-y*pixel.y*.125*config.jitter
     camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert()
   }
   renderer.setRenderTarget(raw)
   camera.userData.prizeWarm?.(renderer,scene,camera)
   renderer.render(scene,camera)
   projection[8]=saveX;projection[9]=saveY
   camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert()
   didAA=config.taa>.01
   if(didAA){
     previous.value=read.texture;temporal(write);resolved.value=write.texture
     const swap=read;read=write;write=swap
   }else resolved.value=raw.texture
   horizon(half);gather(blur);bloom(glare)
   const ev=renderer.toneMappingExposure
   renderer.toneMappingExposure=ev*config.ev
   finish(null)
   renderer.toneMappingExposure=ev
 }
 return Object.assign(config,{render,raw,half,glare,settings,optics,reset:()=>{didAA=false;oldMode=-1;jitter=0}})
}
