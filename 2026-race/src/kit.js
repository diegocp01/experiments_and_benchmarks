import * as T from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
export const V=(...a)=>new T.Vector3(...a)
export const mat=(color,metalness=.12,roughness=.55,opts={})=>new T.MeshStandardMaterial({color,metalness,roughness,...opts})
export function canvas(w,h,draw){
 const c=document.createElement('canvas'); c.width=w;c.height=h
 draw(c.getContext('2d'),w,h)
 const tex=new T.CanvasTexture(c)
 tex.colorSpace=T.SRGBColorSpace;tex.anisotropy=8
 return tex
}
export function mesh(group,geo,material,x=0,y=0,z=0){
 const m=new T.Mesh(geo,material)
 m.position.set(x,y,z);group.add(m)
 return m
}
export function box(group,material,x,y,z,w,h,l){
 return mesh(group,new T.BoxGeometry(w,h,l),material,x,y,z)
}
export function rod(group,material,a,b,r=.012,r2=r,seg=8){
 const u=V(...a),v=V(...b),obj=mesh(group,new T.CylinderGeometry(r2,r,u.distanceTo(v),seg),material)
 obj.position.lerpVectors(u,v,.5);obj.quaternion.setFromUnitVectors(V(0,1,0),v.sub(u).normalize())
 return obj
}
export function line(group,material,points,r=.012,seg=6){
 return mesh(group,new T.TubeGeometry(new T.CatmullRomCurve3(points.map(v=>V(...v))),points.length*3,r,seg,false),material)
}
export function merge(group,cast=false,receive=false){
 const out=new T.Group(),sets=new Map()
 group.updateMatrixWorld(true)
 group.traverse(o=>{
  if(!o.isMesh)return
  const geo=o.geometry.index?o.geometry.toNonIndexed():o.geometry.clone()
  geo.applyMatrix4(o.matrixWorld)
  const list=sets.get(o.material)||[]
  list.push(geo);sets.set(o.material,list)
 })
 for(const [m,list] of sets){
  const geo=mergeGeometries(list)
  const obj=mesh(out,geo,m)
  obj.castShadow=cast&&!m.transparent;obj.receiveShadow=receive
  for(const g of list)g.dispose()
 }
 return out
}
export function patch(fn,nu,nv,flipped=false){
 const xyz=[],uv=[],indices=[]
 for(let i=0;i<=nv;i++)for(let j=0;j<=nu;j++){
  const u=j/nu,v=i/nv
  xyz.push(...fn(u,v));uv.push(u,v)
  if(i<nv&&j<nu){
   let k=i*(nu+1)+j, p=k+nu+1
   if(flipped)indices.push(k,p,k+1,p,p+1,k+1)
   else indices.push(k,k+1,p,p,k+1,p+1)
  }
 }
 const geo=new T.BufferGeometry()
 geo.setAttribute('position',new T.Float32BufferAttribute(xyz,3))
 geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
 geo.setIndex(indices);geo.computeVertexNormals()
 return geo
}
export const images={}
export async function preload(teams){
 await Promise.all(teams.flatMap(team=>['white','black','whitetext','blacktext'].map(async variant=>{
  const img=new Image()
  img.src='data:image/svg+xml;charset=utf-8,'+encodeURIComponent(ASSETS[team.icon+(variant.endsWith('text')?'-text':'')].replaceAll('1em','256').replaceAll('currentColor',variant.startsWith('black')?'#080d13':'white'))
  await img.decode()
  images[team.icon+variant]=img
 })))
 await Promise.all([document.fonts.load('italic 800 80px Barlow'),document.fonts.load('800 80px Barlow'),document.fonts.load('700 40px Inter')])
}
