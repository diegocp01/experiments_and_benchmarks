import * as T from 'three'
import {smooth,saturate} from './geometry.js'

// Save exact positions and normals only if this nacelle strikes the ground.
// The rotating assembly rides up 22 cm. The remaining 24 cm comes from
// folding the lower skin around the fan case. The top of the pylon stays
// on the wing. A replay always starts from the unstrained aircraft.
export function nacelleCrush(engine,parts){
  const attachments=engine.children.map(part=>[part,part.position.y])
  const slots=[]
  let previous=0,prepared=false

  function prepare(){
    const p=new T.Vector3(),map=new T.Matrix4(),inverse=new T.Matrix4()
    for(const parent of parts)parent?.traverse(node=>{
      if(!node.isMesh)return
      const geometry=node.geometry
      const {position,normal}=geometry.attributes
      map.identity()
      for(let part=node;part!==engine;part=part.parent){
        part.updateMatrix()
        map.premultiply(part.matrix)
      }
      inverse.copy(map).invert()
      const ids=[],old=[],goal=[]
      for(let i=0;i<position.count;i++){
        p.fromBufferAttribute(position,i).applyMatrix4(map)
        const {x,y,z}=p
        if(y>=-.79&&y<=1.018)continue
        if(y>1.018){
          p.y-=.22*saturate((y-1.018)/.349)
        }else{
          const floor=Math.max(0,-y-.976)
          const side=smooth((-y-.79)/.23)
          const shoulder=side*smooth(Math.abs(x)/.542)
          const fold=Math.sin(z*18.21+Math.sin(x*11.7)*1.73)
          const nose=1-smooth(z/.77)
          const skin=smooth((Math.hypot(x,y)-.991)/.087)
          p.y+=.24/.264*floor+.017*skin*shoulder*(1+fold)
          p.x+=x*skin*side*(.031+.027*fold+.047*nose)
          p.z+=side*nose*(.055+.036*Math.sin(15.7*x)+.039*fold)
        }
        p.applyMatrix4(inverse)
        ids.push(i)
        old.push(position.getX(i),position.getY(i),position.getZ(i),
                 normal.getX(i),normal.getY(i),normal.getZ(i))
        position.setXYZ(i,p.x,p.y,p.z)
      }
      if(!ids.length)return
      // Derive the dent's lighting from the actual deformed surface.
      // Restore the authored seam normals for the unaffected area.
      const smoothNormals=normal.array.slice()
      geometry.computeVertexNormals()
      for(const i of ids){
        goal.push(position.getX(i),position.getY(i),position.getZ(i),
                  normal.getX(i),normal.getY(i),normal.getZ(i))
      }
      normal.array.set(smoothNormals)
      slots.push({position,normal,ids:new Uint32Array(ids),
        old:new Float32Array(old),goal:new Float32Array(goal)})
      if(geometry.boundingSphere)geometry.boundingSphere.radius+=.24
    })
    prepared=true
  }
  return value=>{
    const amount=saturate(value??0)
    if(amount===previous)return
    if(!prepared)prepare()
    for(const [part,base] of attachments)part.position.y=base+.22*amount
    const k=1-amount
    for(const {position,normal,ids,old,goal} of slots){
      for(let j=0,i=0;j<ids.length;j++,i+=6){
        position.setXYZ(ids[j],old[i]*k+goal[i]*amount,old[i+1]*k+goal[i+1]*amount,old[i+2]*k+goal[i+2]*amount)
        normal.setXYZ(ids[j],old[i+3]*k+goal[i+3]*amount,old[i+4]*k+goal[i+4]*amount,old[i+5]*k+goal[i+5]*amount)
      }
      position.needsUpdate=true
      normal.needsUpdate=true
    }
    previous=amount
  }
}
