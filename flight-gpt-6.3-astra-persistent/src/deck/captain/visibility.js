import * as T from 'three'

// A pilot looking ahead sees just the tops of the controls. Sort faces by
// elevation once and reject invisible bands as one contiguous draw range.
// The visible region always uses the same full-resolution triangles.
export function bands(geometry,pivot=null,padding=0){
  const p=geometry.attributes.position,index=geometry.index.array
  const n=24,boxes=Array.from({length:n},()=>new T.Box3())
  const bins=Array.from({length:n},()=>[])
  const point=new T.Vector3(),rise=new Float32Array(p.count)
  let lo=Infinity,hi=-Infinity
  for(let i=0;i<p.count;i++){
    rise[i]=p.getY(i)-p.getZ(i)
    lo=Math.min(lo,rise[i]);hi=Math.max(hi,rise[i])
  }
  for(let i=0;i<index.length;i+=3){
    const k=Math.min(n-1,Math.floor(n*(rise[index[i]]-lo)/(hi-lo)))
    for(let j=i;j<i+3;j++){
      bins[k].push(index[j])
      boxes[k].expandByPoint(point.fromBufferAttribute(p,index[j]))
    }
  }
  const list=[]
  let at=0
  for(let i=0;i<n;i++)if(bins[i].length){
    const box=boxes[i].expandByScalar(padding)
    index.set(bins[i],at)
    list.push({box,begin:at,end:at+=bins[i].length})
  }
  const changed=new T.Box3(),turn=new T.Matrix4(),offset=new T.Vector3()
  return (mesh,frustum,rotation)=>{
    let first=at,last=0
    if(pivot){
      turn.setFromMatrix3(rotation)
      turn.setPosition(offset.copy(pivot).applyMatrix3(rotation).negate().add(pivot))
    }
    for(const b of list){
      const box=pivot&&b.box.max.z>pivot.z-.027
        ?changed.copy(b.box).applyMatrix4(turn).union(b.box):b.box
      if(!frustum.intersectsBox(box))continue
      first=Math.min(first,b.begin);last=b.end
    }
    mesh.visible=last>first
    mesh.geometry.setDrawRange(first,Math.max(0,last-first))
  }
}

export function visibleSleeve(planes,p,e,s){
  for(const plane of planes){
    if(plane.distanceToPoint(p)<-.049&&plane.distanceToPoint(e)<-.086&&plane.distanceToPoint(s)<-.095)
      return false
  }
  return true
}
