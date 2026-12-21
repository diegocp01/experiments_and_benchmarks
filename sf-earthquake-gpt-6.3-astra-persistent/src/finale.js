import { Vector3, Quaternion, Euler, PlaneGeometry, MeshBasicMaterial, Mesh } from 'three'
import { clamp, mix, smooth } from './math.js'

// Each mark records seconds since the vehicle reached safe ground,
// boom offset in metres, heading from north, elevation, and vertical FOV.
// At first the boom stays inside the lane. It clears the lamps and the
// abutment before crossing the rail above the bay.
const marks = [
  [8.6,   2.71,   2.09,  -3.34, -.053,  .036,  8.9],
  [9.12,  2.73,   2.01,  -3.71, -.094,  .027, 12.8],
  [10.08, 2.86,   1.41,  -5.27, -.507, -.087, 30.6],
  [11.18, 3.01,   1.29,  -5.79, -.586, -.092, 32.4],
  [13.75, 3.68,   1.62,  -6.59, -.619, -.081, 33.4],
  [15.45, 3.92,   3.42,  -9.84, -.416, -.164, 36.2],
  [16.81, 3.14,   8.62, -17.82, -.175, -.301, 39.2],
  [17.90, 0,     15.63, -27.72,  0,    -.369, 41.3],
  [19.10,-14.8,  26.93, -41.33,  .211, -.351, 43.3],
  [20.65,-53.8,  48.81, -70.47,  .382, -.261, 45.3],
  [22.33,-126.2, 81.56,-102.37,  .488, -.164, 46.5],
  [25.96,-376.6,144.51,-119.48,  .731, -.094, 47.8],
  [29.90,-736.4,196.11, 100.14, 1.133, -.119, 49.6],
  [34.07,-1093, 224.3,  1052.6, 1.731, -.142, 51.3],
  [39.90,-1326, 234.1,  1544.3, 1.968, -.151, 52.1],
  [64.00,-1401, 246.7,  1597.1, 2.018, -.158, 52.4]
]
const dissolveAt=marks[0][0]
const slope=(a,b,k)=>(b[k]-a[k])/(b[0]-a[0])
const tangent=(a,b)=>a*b<=0?0:2*a*b/(a+b)
function rail(path){
  const tracks=path.map((m,j)=>m.map((_,k)=>j===0||j===path.length-1?0:
    tangent(slope(path[j-1],m,k),slope(m,path[j+1],k))))
  return {path,tracks}
}
const passengerSide=rail(marks)
// If the SUV stops at the outside rail, shoot from its left instead. This
// second boom stays on the bay side as it rises over the emergency lane.
const driverSide=rail(marks.map(([t,x,y,z,a,b,f])=>[
  t,t<16?-x:t<17?-4.94:t<18?-7.93:x,y,z,t<16?-a:t<17?.221:t<18?.164:a,b,f
]))

// Cubic Hermite interpolation with monotone tangents. A long crane move
// must not pull a short, low dolly move through the bonnet or the road.
function sample({path,tracks},t,out){
  let i=0
  while(i<path.length-2&&path[i+1][0]<t)i++
  const a=path[i],b=path[i+1],d=b[0]-a[0],u=clamp((t-a[0])/d)
  const f=u*u*(3-2*u),h=d*u*(1-u)
  for(let k=1;k<7;k++)out[k]=mix(a[k],b[k],f)+h*((1-u)*tracks[i][k]-u*tracks[i+1][k])
}

export function createFinale(){
  const position=new Vector3(),target=new Vector3(),normal=new Vector3(),lean=new Vector3()
  const rot=new Euler(0,0,0,'YXZ'),aim=new Quaternion(),lens=new Quaternion()
  const focus=new Vector3(.031,1.493,-.706),axis=new Vector3(0,0,1)
  const mounting=new Quaternion().setFromUnitVectors(axis,new Vector3(-.412,-.158,.626)
    .normalize().add(new Vector3(0,-.033,1).normalize()).normalize())
  const frame=new Float64Array(7)
  let glass=null,plate=null,previousEnd=-1,lastTime=-1,mirrorTime=-100,boom=null

  // The actual mirror target is retained by the cabin renderer. Dissolve
  // its last image over the first few exterior frames without a second
  // scene render. A direct seek into the flyover needs no transition.
  function dissolve(camera,t,crop){
    const image=glass?.material?.map
    if(!image||t-mirrorTime>.83||t<mirrorTime||t>dissolveAt+.46)return
    if(!plate){
      const material=new MeshBasicMaterial({map:image,color:0xe1e7e8,transparent:true,
        depthTest:false,depthWrite:false,fog:false})
      plate=new Mesh(new PlaneGeometry(1,1),material)
      plate.name='Rear mirror dissolve'
      plate.frustumCulled=false
      plate.renderOrder=90000
      plate.position.z=-.44
      // Toggling free camera or resetting the drive skips shot() entirely.
      plate.onAfterRender=(_renderer,_scene,eye)=>{if(eye===camera)plate.visible=false}
      camera.add(plate)
    }
    const h=.88*Math.tan(camera.fov*Math.PI/360)
    plate.scale.set(h*camera.aspect,h,1)
    const uv=plate.geometry.attributes.uv
    const u=crop*camera.aspect/.278,v=crop/.078
    for(let i=0;i<4;i++)uv.setXY(i,.5+(i%2-.5)*u,.5+(i<2?.5:-.5)*v)
    uv.needsUpdate=true
    plate.material.opacity=1-smooth(dissolveAt,dissolveAt+.46,t)
    plate.visible=true
  }

  function shot(sim,camera,car,view,zoom){
    const p=sim.player,t=sim.time-sim.endTime
    if(previousEnd!==sim.endTime||t<lastTime){
      previousEnd=sim.endTime
      mirrorTime=-100
      boom=null
    }
    lastTime=t
    if(plate)plate.visible=false
    if(t<=2.87)return view
    const aspect=camera.aspect
    const crop=Math.min(.069,.229/aspect)
    if(t<dissolveAt){
      if(view!=='driver'){
        mirrorTime=-100
        return view
      }
      if(!glass)glass=car.getObjectByName('Live rear view')
      mirrorTime=t
      // Match the physical glass mount, including any skew from the crash.
      const skew=clamp(p.mirror||0,-.095,.095)
      const bob=(p.quake||0)*(.011*Math.sin(53*sim.time)+.008*Math.sin(43*sim.time))
        +.023*(p.hit||0)*Math.cos(70*sim.time)
      lens.copy(mounting).multiply(aim.setFromEuler(rot.set(bob+.13*skew,skew+.23*bob,skew*.72)))
      normal.copy(axis).applyQuaternion(lens)
      target.copy(focus).addScaledVector(normal,.0063)
      const glance=smooth(2.87,5.46,t),approach=smooth(5.05,8.61,t)
      const push=smooth(7.32,dissolveAt,t)
      lean.set(-.304,1.396,-.174)
      position.copy(target).addScaledVector(normal,mix(.579,.369,approach))
      lean.lerp(position,approach).applyMatrix4(car.matrixWorld)
      camera.position.lerp(lean,glance)
      target.applyMatrix4(car.matrixWorld)
      // Pause on a composition which retains the rim and rear glass before
      // pushing close enough for the reflected bridge to fill the frame.
      position.subVectors(target,camera.position).normalize()
      aim.setFromEuler(rot.set(Math.asin(clamp(position.y,-1,1)),
        Math.atan2(-position.x,-position.z),0))
      lens.premultiply(car.quaternion)
      aim.slerp(lens,approach)
      camera.quaternion.slerp(aim,glance)
      const windowHeight=mix(.374/aspect,crop,push)
      const fov=360/Math.PI*Math.atan(windowHeight*.5/camera.position.distanceTo(target))
      camera.fov=mix(camera.fov,fov,glance)
      return 'driver'
    }

    // Pick the side that leaves the wider clear lane. The drive has ended,
    // but the final stopping place remains entirely the solver's result.
    if(!boom){
      const side=(Math.abs(p.x)>4.78?-1:1)*(p.x<0?-1:1)
      boom=side<0?driverSide:passengerSide
    }
    sample(boom,t,frame)
    const x=p.x+frame[1],z=p.z+frame[3]
    let y=p.y+frame[2]
    if(t<17){
      // A late responder can still be passing in the adjacent lane.
      for(const a of sim.activeCars||[]){
        if(!a.id||a.offstage||a.wet||Math.abs(a.z-z)>11||Math.abs(a.x-x)>9)continue
        const box=sim.boxes?.[a.id]
        if(!box?.body)continue
        const d=Math.max(Math.abs(x-box.x)-box.rx,Math.abs(z-box.z)-box.rz)
        y+=Math.max(0,box.y+box.ry+.41-y)*(1-smooth(.27,3.21,d))
      }
    }
    camera.position.set(x,y,z)
    // Centre the same landmark on either side of the mirrored cut. Correct
    // for the glass angle after an impact and for the two lens positions.
    const skew=clamp(p.mirror||0,-.095,.095)
    const anchor=Math.atan2(-x,-1280-z)+Math.atan2(-p.x,-1282-p.z)-(p.yaw||0)-skew
    const open=smooth(8.71,9.59,t)
    const pitch=mix(.036-.14*(p.pitch||0)-.2*skew,frame[5],open)
      -Math.atan2(y-p.y-frame[2],Math.hypot(frame[1],frame[3]))
    const heading=frame[4]+Math.atan2(Math.sin(anchor-frame[4]),Math.cos(anchor-frame[4]))*(1-open)
    camera.rotation.set(pitch,Math.PI+heading,0,'YXZ')
    const narrow=clamp(1.69/aspect,1,3.5)
    const fov=mix(9.9*crop/.078,frame[6],smooth(8.68,9.41,t))
    camera.fov=360/Math.PI*Math.atan(Math.tan(fov*Math.PI/360)*mix(1,narrow,smooth(dissolveAt,10.32,t)))
    dissolve(camera,t,crop)
    return 'cinema'
  }
  return {shot}
}
