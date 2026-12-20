import * as T from 'three'
import {canvasMap,rng} from '../../util.js'

// Shared indexed pattern cutter for curved lengths of cloth, leather and trim.
// Duplicate only the seam UVs, then weld their normals after interpolation.
const shade=new T.Color()
export const tau=Math.PI*2
export const bell=x=>Math.exp(-x*x)
export class Cut{
  pos=[]
  uv=[]
  color=[]
  index=[]
  seam=[]
  point(x,y,z,u,v,hex,gain=1){
    this.pos.push(x,y,z)
    this.uv.push(u,v)
    shade.set(hex)
    this.color.push(gain*shade.r,gain*shade.g,gain*shade.b)
  }
  skin(edges,rows,sample,closed=true,flip=false){
    const offset=this.pos.length/3,col=edges+1
    for(let j=0;j<rows;j++){
      for(let k=0;k<=edges;k++){
        sample(k/edges,j)
        if(k&&j){
          const a=offset+j*col+k
          if(!flip)this.index.push(a,a-1,a-1-col,a,a-1-col,a-col)
          else this.index.push(a,a-1-col,a-1,a,a-col,a-1-col)
        }
      }
      if(closed)this.seam.push([offset+j*col,offset+j*col+edges])
    }
  }
  object(geo,hex,x,y,z,rx=0,ry=0,rz=0){
    const n=this.pos.length/3,g=geo.attributes
    geo.applyMatrix4(new T.Matrix4().makeRotationFromEuler(new T.Euler(rx,ry,rz,'ZYX'))).translate(x,y,z)
    for(let i=0;i<g.position.count;i++)
      this.point(g.position.getX(i),g.position.getY(i),g.position.getZ(i),g.uv.getX(i),g.uv.getY(i),hex)
    if(geo.index)for(const i of geo.index.array)this.index.push(n+i)
    else for(let i=0;i<g.position.count;i++)this.index.push(n+i)
  }
  finish(){
    const g=new T.BufferGeometry()
    g.setAttribute('position',new T.Float32BufferAttribute(this.pos,3))
    g.setAttribute('uv',new T.Float32BufferAttribute(this.uv,2))
    g.setAttribute('color',new T.Float32BufferAttribute(this.color,3))
    g.setIndex(this.index);g.computeVertexNormals()
    const n=g.attributes.normal,tmp=new T.Vector3(),alt=new T.Vector3()
    for(const [i,j] of this.seam){
      tmp.fromBufferAttribute(n,i).add(alt.fromBufferAttribute(n,j)).normalize()
      n.setXYZ(i,tmp.x,tmp.y,tmp.z);n.setXYZ(j,tmp.x,tmp.y,tmp.z)
    }
    return g
  }
}

export function twill(){
  const rnd=rng(93899)
  const cloth=canvasMap(256,256,c=>{
    const pixel=c.createImageData(256,256)
    const weft=Array.from({length:256},()=>17*(rnd()-.5))
    for(let y=0;y<256;y++)for(let x=0;x<256;x++){
      const ridge=(x+y)%12<5?x:y
      const lift=.38*Math.cos(ridge*Math.PI*.5)+.18*Math.sin((x+y)*Math.PI*.25)+.72*(rnd()-.5)
      const k=4*(256*y+x)
      pixel.data[k]=pixel.data[k+1]=pixel.data[k+2]=205+40*lift+weft[x]+weft[y]
      pixel.data[k+3]=255
    }
    c.putImageData(pixel,0,0)
  })
  cloth.wrapS=cloth.wrapT=T.RepeatWrapping
  cloth.colorSpace=T.NoColorSpace
  return cloth
}
