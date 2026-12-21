import * as T from 'three'
import {instances} from '../geometry.js'
import {Fabrication,EDGE,PAINT,SHADE} from './materials.js'
export function movingBraces(scene,materials){
 const g=new Fabrication()
 g.box(0,0,0,.22,.93,1,SHADE)
 for(let e of [-1,1]){
  g.box(0,e*.431,0,1,.143,1.012,PAINT)
  g.coat(EDGE).box(0,0,e*.483,.258,.95,.037,0xa35232).coat()
 }
 const mesh=instances(scene,g.geo(),materials.iron,3072,true)
 mesh.name='Yielding cross ties'
 const right=new T.Vector3(),up=new T.Vector3(),axis=new T.Vector3(),matrix=new T.Matrix4(),scale=new T.Vector3()
 return span=>{
  let n=0
  for(let b of span.braces)if(!b.frozen){
   for(let j=1;j<b.points.length;j++){
    const p=b.points[j-1],q=b.points[j]
    axis.set(q.x-p.x,q.y-p.y,q.z-p.z)
    const l=axis.length()
    if(l<.00001||n>=3072)continue
    axis.multiplyScalar(1/l)
    up.set(0,1,0);if(Math.abs(axis.y)>.965)up.set(0,0,1)
    right.crossVectors(up,axis).normalize();up.crossVectors(axis,right)
    matrix.makeBasis(right,up,axis).scale(scale.set(b.w,b.h,l))
    matrix.setPosition((p.x+q.x)*.5,(p.y+q.y)*.5,(p.z+q.z)*.5)
    mesh.setMatrixAt(n++,matrix)
   }
  }
  mesh.count=n;mesh.visible=!!n
  if(n){mesh.instanceMatrix.clearUpdateRanges();mesh.instanceMatrix.addUpdateRange(0,n*16);mesh.instanceMatrix.needsUpdate=true}
 }
}
