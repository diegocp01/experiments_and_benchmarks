import * as T from 'three'
import {clamp, smooth, PI, lerp} from './common.js'

export const travel=t=>.017*t+.51*smooth(t,9,22)

// Fit the projected cutaway and the anticipated crane envelope continuously,
// including when the timeline is running in reverse.
export function orbit(canvas,camera) {
  const pointers=new Map()
  let angle=.636, pitch=0, zoom=1, pendingZoom=1, lastInput=-Infinity, runtime=0
  let focus=0, goalFocus=0
  const axis=new T.Vector3(), target=new T.Vector3()
  const touch=()=>lastInput=performance.now()
  function span() {
    const [a,b]=pointers.values()
    return Math.hypot(a.x-b.x,a.y-b.y)
  }
  function scale(f) {
    pendingZoom=clamp(pendingZoom*f,.27,2.25)
    if(pendingZoom>.95)goalFocus=0
    touch()
  }
  canvas.addEventListener('pointerdown',e=>{
    canvas.setPointerCapture(e.pointerId)
    pointers.set(e.pointerId,{x:e.clientX,y:e.clientY})
    canvas.classList.add('dragging');touch()
  })
  canvas.addEventListener('pointermove',e=>{
    const pt=pointers.get(e.pointerId)
    if(!pt)return
    const dx=e.clientX-pt.x,dy=e.clientY-pt.y, dist=pointers.size===2?span():0
    pt.x=e.clientX;pt.y=e.clientY
    if(pointers.size===2){
      scale(dist/Math.max(1,span()))
      goalFocus=clamp(goalFocus+.7*dy/canvas.clientHeight,-.49,.49)
    }else if(e.buttons===2||e.shiftKey){
      goalFocus=clamp(goalFocus+dy/canvas.clientHeight,-.49,.49)
    }else {
      angle-=dx*5.9/Math.max(360,Math.min(innerWidth,innerHeight))
      pitch+=dy*2.52/canvas.clientHeight
    }
    touch()
  })
  const end=e=>{ pointers.delete(e.pointerId);touch(); if(!pointers.size)canvas.classList.remove('dragging') }
  for(const type of ['pointerup','pointercancel','lostpointercapture'])canvas.addEventListener(type,end)
  canvas.addEventListener('contextmenu',e=>e.preventDefault())
  canvas.addEventListener('wheel',e=>{
    e.preventDefault()
    scale(Math.exp(clamp(e.deltaY*(e.deltaMode?15:1),-220,220)*.0012))
  },{passive:false})
  const reset=()=>{ pendingZoom=1;pitch=0;goalFocus=0;angle=.636;touch() }
  canvas.addEventListener('dblclick',reset)
  function update(t,dt,now,params={}) {
    const grown=smooth(t,13,45)
    const base=lerp(.61,.339,grown)
    pitch=clamp(pitch,.045-base,1.45-base)
    const elev=clamp(params.elevation??(base+pitch),.045,1.45)
    const idle=now-lastInput
    if(!pointers.size && idle>3050){
      const u=runtime%60
      angle-=(travel(u+dt)-travel(u))*smooth(idle,3050,3920)
      runtime+=dt
    }
    const theta=params.angle??angle
    const sa=Math.sin(theta),ca=Math.cos(theta),se=Math.sin(elev),ce=Math.cos(elev)
    zoom=lerp(zoom,pendingZoom,1-Math.exp(-dt*16))
    focus=lerp(focus,goalFocus,1-Math.exp(-dt*16))
    const z=params.zoom??zoom
    const ratio=camera.aspect, tall=ratio<.76
    const k=Math.tan(camera.fov*PI/360), mTop=k*(tall?.79:.877),mBottom=k*(tall?.705:.74)
    const mSide=k*ratio*(tall?.91:.90)
    let Tlimit=-Infinity,Blimit=Infinity,side=0
    function point(x,y,z){
      const h=x*sa+z*ca
      const yScreen=y*ce-h*se,depth=h*ce+y*se
      Tlimit=Math.max(Tlimit,yScreen+depth*mTop)
      Blimit=Math.min(Blimit,yScreen-depth*mBottom)
      side=Math.max(side,Math.abs(x*ca-z*sa)/mSide+depth)
    }
    for(let x of [-37,37])for(let z of [-32,32]){point(x,.8,z);point(x,-10.5,z)}
    const towerH=122*clamp((t-14)/32)
    // Ease back before the first mast appears. Keep the stowed boom in frame.
    const peak=44.5+clamp((t-15.85)/25.5)*106
    const climb=smooth(t,11.85,14.5)*(1-smooth(t,48.95,51.88))
    const y=lerp(towerH,peak,climb)
    for(const s of [-1,1])for(const p of [-1,1])point(s*10,towerH,p*10)
    if(climb>0){
      for(const s of [-1,1]){
        const head=y-(s===1?13:0)*climb
        const x=18*s*climb,z=-6*s*climb, r=28*climb
        point(x,head,z)
        point(x-sa*r,head-7*climb,z-ca*r)
        point(x+ca*r,head-7*climb,z-sa*r)
        point(x-ca*r,head-7*climb,z+sa*r)
      }
    }
    const offset=(Tlimit*mBottom+Blimit*mTop)/(mTop+mBottom)
    const dist=Math.max(side,(Tlimit-Blimit)/(mTop+mBottom))
    const cy=offset/Math.max(.24,ce)
    const d=Math.max(97,dist-cy*se)*z
    axis.set(sa*ce,se,ca*ce)
    target.set(0,cy+(params.focus??focus)*Math.max(48,y),0)
    camera.position.copy(target).addScaledVector(axis,d)
    camera.near=Math.max(.65,d-133)
    camera.far=d+207
    camera.lookAt(target)
    camera.updateProjectionMatrix()
    return {angle:theta,elevation:elev,zoom:z,focus,dist:d,cy,idle}
  }
  return {update,reset,touch,scale}
}
