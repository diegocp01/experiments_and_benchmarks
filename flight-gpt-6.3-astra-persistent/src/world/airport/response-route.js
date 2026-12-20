// Work backwards from the stop. A vehicle covers a straight approach and a
// constant-radius turn into the last 18 metres. The input distance remains
// true arc length, so wheel angle and braking still agree on a curved route.
const arc=18
function sample(out,x,z,angle,turn,d){
  const yaw=angle+turn*Math.min(1,d/arc)
  const u=Math.sin(yaw),v=Math.cos(yaw)
  out.yaw=yaw
  if(Math.abs(turn)<1e-6){
    out.x=x+u*d
    out.z=z+v*d
  }else{
    const radius=arc/turn
    out.x=x+(Math.cos(angle)-v)*radius+u*Math.max(0,d-arc)
    out.z=z+(u-Math.sin(angle))*radius+v*Math.max(0,d-arc)
  }
  return out
}

export function responseObstacles(items=[]){
  return items.map(({x,z,heading=0,w,d=.28,kind})=>{
    const sign=kind==='exit'||kind==='hold'||kind==='distance'
    return {x,z,c:Math.cos(heading),s:Math.sin(heading),
      a:w*.5+(sign?.33:0),b:d*.5+(sign?.26:0)}
  })
}

export function responseRoute(unit,obstacles){
  const yaw=Math.atan2(...unit.approach)
  const fire=unit.kind==='fire',medic=unit.kind==='medic'
  const halfWidth=fire?1.932:1.286,halfLength=fire?6.77:medic?3.62:2.61
  const length=unit.v*(8.84+unit.arrive-unit.decel*.5)
  const nearby=[],point={},result={}
  let baseX,baseZ,angle,hx,hz,remaining
  // Project the obstacle onto the route, then onto the tangent at the
  // nearest station. Include the sign's rotated plinth and the extra
  // swept width of the long rear body when the front wheels are turned.
  function clear(turn,offset,across,margin){
    const x=baseX+hx*offset+hz*across,z=baseZ+hz*offset-hx*across
    const a=Math.sin(angle),b=Math.cos(angle)
    for(const o of nearby){
      let q=(o.x-x)*a+(o.z-z)*b
      if(q< -halfLength-o.a-o.b-margin)continue
      for(let j=0;j<3;j++){
        const p=sample(point,x,z,angle,turn,Math.min(remaining,Math.max(0,q)))
        const dx=o.x-p.x,dz=o.z-p.z
        const u=Math.sin(p.yaw),v=Math.cos(p.yaw)
        const along=dx*u+dz*v
        if(j<2&&Math.abs(along)>.01){
          q=Math.min(remaining,Math.max(0,q))+along
          continue
        }
        const c=Math.abs(o.c*v+o.s*u),s=Math.abs(o.s*v-o.c*u)
        const front=halfLength+s*o.a+c*o.b+margin
        const sweep=q<arc+front?Math.abs(turn)*halfLength*halfLength/(2*arc):0
        if(Math.abs(along)<front&&Math.abs(dx*v-dz*u)<halfWidth+c*o.a+s*o.b+sweep+margin)
          return false
        break
      }
    }
    return true
  }
  // Keep parking positions separated along the runway. The ambulance
  // always stops aft of the second tender and command vehicle.
  const shifts=medic?[0,3,6,9,12,15]:fire?[0,-3,3,-6,6,-9]:[0,-3,-6,-9,-12]
  let bearing=0,shift=0,side=0,last=-Infinity,checkedX,checkedZ,checkedYaw
  function plan(margin){
    for(const spacing of [0,4.5,8.7])for(const offset of shifts)for(let i=0;i<=32;i++){
      const turn=(i%2===0?-1:1)*Math.ceil(i/2)*.026
      const across=Math.sign(unit.target[0])*spacing
      if(clear(turn,offset,across,margin)){
        bearing=turn;shift=offset;side=across
        return true
      }
    }
    return false
  }
  return (s,d)=>{
    const c=Math.cos(s.heading),si=Math.sin(s.heading)
    const x=unit.target[0],z=unit.target[1]-(s.phase==='success'?0:s.groundSpeed**2/6.56)
    baseX=s.x+x*c-z*si;baseZ=s.z+z*c+x*si
    hx=-si;hz=c;angle=yaw-s.heading
    // Keep a chosen approach stable as the stop prediction converges. A
    // replay, level reset or material change in braking may need a new one.
    const reset=s.t<last||s.t-last>1
    if(reset||Math.abs(checkedX-baseX)+Math.abs(checkedZ-baseZ)+d*Math.abs(checkedYaw-angle)>.142){
      checkedX=baseX;checkedZ=baseZ;checkedYaw=angle
      remaining=reset?length:Math.min(length,d+halfLength)
      nearby.length=0
      for(const o of obstacles){
        if(Math.abs(o.x-baseX)<remaining+32&&Math.abs(o.z-baseZ)<remaining+32)nearby.push(o)
      }
      if(reset||!clear(bearing,shift,side,.436)){
        if(!plan(2.82)&&!plan(.414)){bearing=0;shift=0;side=0}
      }
    }
    last=s.t
    result.shift=shift
    result.side=side
    result.curvature=bearing/arc
    result.arcDistance=Math.min(d,arc)
    result.steer=result.curvature*Math.max(0,Math.min(1,(arc+1.25-d)/2.5,d*1.55))
    return sample(result,baseX+hx*shift+hz*side,baseZ+hz*shift-hx*side,angle,bearing,d)
  }
}
