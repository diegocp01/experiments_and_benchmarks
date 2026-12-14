import * as T from 'three';

export const PI = Math.PI, TAU = Math.PI*2
export const clamp = (x, a=0, b=1) => Math.max(a, Math.min(b,x))
export const progress = (x,a,b) => clamp((x-a)/(b-a))
export function smooth(x,a,b) { const v = progress(x,a,b); return v*v*(3-2*v) }
export const lerp = (a,b,t) => a + (b-a)*t
export function rng(s) {
  return () => {
    s=(s+0x6D2B79F5)|0
    let n=Math.imul(s ^ (s>>>15),1|s)
    n=(n+Math.imul(n^(n>>>7),61|n))^n
    return ((n^(n>>>14))>>>0)/4294967296
  }
}
export const stone = new T.MeshStandardMaterial({vertexColors:false, roughness:.82})
export const steel = new T.MeshStandardMaterial({vertexColors:false, roughness:.43, metalness:.29})
export const matte = new T.MeshLambertMaterial({vertexColors:false})
export const cube = new T.BoxGeometry(1,1,1)
export const pipe = new T.CylinderGeometry(.5,.5,1,10)
export const rock = new T.DodecahedronGeometry(.5,0)
const tmp = new T.Object3D(), col = new T.Color(), v = new T.Vector3()
export function shape(parent,geo,mat,x=0,y=0,z=0,sx=1,sy=1,sz=1,cast=true) {
  const m=new T.Mesh(geo,mat)
  m.position.set(x,y,z); m.scale.set(sx,sy,sz)
  m.castShadow=cast; m.receiveShadow=true; parent.add(m)
  return m
}
// Static instanced elements, ordered by their installation time. Rewinding only changes the draw count.
export class Batch {
  constructor(geometry=cube,material=matte) {
    this.geo=geometry; this.mat=material; this.parts=[]
  }
  add(x,y,z,sx,sy,sz,c,when=0,ry=0,rx=0,rz=0) {
    this.parts.push({x,y,z,sx,sy,sz,c,when,rx,ry,rz})
    return this
  }
  beam(x,y,z,X,Y,Z,w,h,c,when=0) {
    let q=new T.Quaternion().setFromUnitVectors(new T.Vector3(0,1,0),new T.Vector3(X-x,Y-y,Z-z).normalize())
    let e=new T.Euler().setFromQuaternion(q)
    return this.add((x+X)/2,(y+Y)/2,(z+Z)/2,w,Math.hypot(X-x,Y-y,Z-z),h,c,when,e.y,e.x,e.z)
  }
  bake(parent, cast=true, receive=true) {
    const a=this.parts.sort((a,b)=>a.when-b.when)
    const obj=new T.InstancedMesh(this.geo,this.mat,a.length)
    obj.castShadow=cast; obj.receiveShadow=receive
    const times=new Float32Array(a.length)
    for(let i=0;i<a.length;i++){
      const p=a[i]
      tmp.position.set(p.x,p.y,p.z); tmp.scale.set(p.sx,p.sy,p.sz)
      tmp.rotation.set(p.rx,p.ry,p.rz); tmp.updateMatrix()
      obj.setMatrixAt(i,tmp.matrix); obj.setColorAt(i,col.set(p.c))
      times[i]=p.when
    }
    obj.computeBoundingSphere()
    parent.add(obj)
    this.obj=obj; this.times=times; this.parts=null
    return obj
  }
  at(t) {
    let lo=0,hi=this.times.length
    while(lo<hi){ const i=(lo+hi)>>1; if(this.times[i]<=t) lo=i+1; else hi=i }
    this.obj.count=lo; this.obj.visible=lo>0
  }
}
export function group(parent,x=0,y=0,z=0) {
  const g=new T.Group(); parent.add(g); g.position.set(x,y,z); return g
}
export function canvasMap(w,h,draw,linear=false) {
  const canvas=document.createElement('canvas'); canvas.width=w; canvas.height=h
  draw(canvas.getContext('2d'),w,h)
  const tex=new T.CanvasTexture(canvas)
  tex.wrapS=tex.wrapT=T.RepeatWrapping
  if(!linear) tex.colorSpace=T.SRGBColorSpace
  tex.anisotropy=4
  return tex
}
export function grainMap(seed=14,n=512) {
 return canvasMap(n,n,(ctx,w,h)=>{
   const random=rng(seed), a=new Float32Array(n*n)
   for(let d=2;d<=n;d*=2){
     const f=new Float32Array(d*d).map(()=>random()-.5)
     for(let j=0;j<n;j++)for(let i=0;i<n;i++){
       let x=i*d/n,y=j*d/n,xi=Math.floor(x),yi=Math.floor(y)
       let l=yi*d, p=(yi+1)%d*d,r=(xi+1)%d
       a[j*n+i]+=lerp(lerp(f[l+xi],f[l+r],x-xi),lerp(f[p+xi],f[p+r],x-xi),y-yi)*(d===n?66:42)
     }
   }
   const im=ctx.createImageData(n,n)
   for(let i=0;i<n*n;i++){ const v=128+a[i]; im.data.set([clamp(v,0,255),clamp(v,0,255),clamp(v,0,255),255],i*4) }
   ctx.putImageData(im,0,0)
 },true)
}
export function lampSpriteMap(){
 return canvasMap(128,128,c=>{
   const g=c.createRadialGradient(64,64,0,64,64,64)
   for(let [v,a] of [[0,1],[.07,.77],[.2,.39],[.51,.12],[1,0]])g.addColorStop(v,'rgba(255,255,255,'+a+')')
   c.fillStyle=g;c.fillRect(0,0,128,128)
 })
}
