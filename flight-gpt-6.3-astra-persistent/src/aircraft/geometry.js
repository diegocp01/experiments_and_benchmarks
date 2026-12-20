import * as T from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'

export const tau = Math.PI * 2
export const mix = (a,b,t) => a + (b-a)*t
export const saturate = t => Math.max(0,Math.min(1,t))
export const smooth = t => { t=saturate(t);return t*t*(3-2*t) }
export const paint = (color, metalness=.15,roughness=.38,extra={}) =>
  new T.MeshStandardMaterial({color,metalness,roughness,...extra})
export function attach(parent,node,x=0,y=0,z=0){
  parent.add(node)
  node.position.set(x,y,z)
  return node
}
export const group = (parent,x=0,y=0,z=0) => attach(parent,new T.Group(),x,y,z)
export function mesh(parent,geometry,material,x=0,y=0,z=0){
  const m = new T.Mesh(geometry,material)
  m.castShadow = m.receiveShadow = true
  return attach(parent,m,x,y,z)
}
// Grid axes are semantic, so UVs stay stable where tessellation changes.
export function grid(n,m,vertex,reverse=false){
  const g = new T.BufferGeometry(), pos=[], uv=[], idx=[]
  for(let j=0;j<=m;j++) for(let i=0;i<=n;i++){
    const u=i/n,v=j/m, p=vertex(u,v,i,j)
    pos.push(p[0],p[1],p[2])
    uv.push(p[3]??u,p[4]??v)
    if(i<n && j<m) {
      const a=(n+1)*j+i,b=a+1,c=a+n+1,d=c+1
      if(reverse) idx.push(a,c,b,c,d,b)
      else idx.push(a,b,c,c,b,d)
    }
  }
  g.setAttribute('position',new T.Float32BufferAttribute(pos,3))
  g.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  g.setIndex(idx)
  g.computeVertexNormals()
  return g
}
export function tube(parent,a,b,r,mat,segments=12,r2=r){
  const va=new T.Vector3(...a),vb=new T.Vector3(...b)
  const vbma=vb.clone().sub(va)
  const m=mesh(parent,new T.CylinderGeometry(r2,r,vbma.length(),segments),mat)
  m.position.copy(va.lerp(vb,.5))
  m.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),vbma.normalize())
  return m
}
export function box(parent,p,size,material){
  return mesh(parent,new T.BoxGeometry(...size),material,...p)
}
// Merge rigid subassemblies by material so fasteners and hydraulic plumbing
// don't cost a separate draw per part.
export function batch(parent){
  const buckets=new Map()
  parent.children.forEach(item=>{
    if(!item.isMesh || item.children.length) return
    if(!buckets.has(item.material)) buckets.set(item.material,[])
    buckets.get(item.material).push(item)
  })
  for(const [mat,list] of buckets) {
    if(list.length===1)continue
    const parts=list.map(item=>{
      item.updateMatrix()
      const g=item.geometry.clone().applyMatrix4(item.matrix)
      if(!g.index)g.setIndex(Array.from({length:g.attributes.position.count},(_,i)=>i))
      parent.remove(item)
      return g
    })
    const merged=mesh(parent,mergeGeometries(parts,false),mat)
    merged.castShadow=list.some(m=>m.castShadow)
    merged.receiveShadow=list.some(m=>m.receiveShadow)
  }
  return parent
}
export function randomSequence(seed=72365){
  return ()=> ((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296)
}
export function texture(w,h,draw,linear=false){
  if (typeof document==='undefined') return null
  const c=document.createElement('canvas')
  c.width=w;c.height=h
  draw(c.getContext('2d'),w,h)
  const map=new T.CanvasTexture(c)
  map.flipY=false
  map.colorSpace=linear ? T.NoColorSpace : T.SRGBColorSpace
  map.anisotropy=8
  return map
}
