import * as T from 'three'

// One shell for each moulded part. The flutes are cut into a solid blank
// instead of putting a separate cylinder on each tooth.
const forms=new Map()
function form(key,make){
  if(!forms.has(key))forms.set(key,make())
  return forms.get(key)
}
function rings(sections,n){
  const vertices=[],uv=[],idx=[]
  sections.forEach((ring,j)=>{
    for(let i=0;i<n;i++){
      const p=ring(i),b=j*n+i,c=j*n+(i+1)%n
      vertices.push(...p);uv.push(i/n,j/(sections.length-1))
      if(j)idx.push(b-n,c-n,b,c-n,c,b)
    }
  })
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(vertices,3))
  g.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  g.setIndex(idx);g.computeVertexNormals()
  return g
}
export function turned(id,profile,count=20){
  return form('turned '+id,()=>rings(profile.map(([z,r,cut=0])=>i=>{
    const angle=i*Math.PI*2/count,rad=r-(i%2)*cut
    return [Math.cos(angle)*rad,Math.sin(angle)*rad,z]
  }),count))
}

// Cross-section measured from the outside corner, tracing towards the
// aperture. A constant radius keeps large and small instrument rims related.
export function bezel(b,type,col,x,y,z,w,h,r,profile){
  const key=[w,h,r,profile].join('/')
  const g=form(key,()=>rings(profile.map(([inset,depth])=>i=>{
    const k=Math.floor(i/5),a=(k+(i%5)*.25)*Math.PI*.5
    const radius=Math.max(.00042,r-inset)
    const sx=k===0||k===3?1:-1,sy=k<2?1:-1
    return [sx*(w*.5-inset-radius)+radius*Math.cos(a),sy*(h*.5-inset-radius)+radius*Math.sin(a),depth]
  }),20))
  b.place(g,type,col,x,y,z)
}

// Collapse the small hardware bins within each bench. Each live lever and
// each moving column keeps its own transform and independent frustum bounds.
// Larger sets of repeated items retain GPU instancing to minimise memory.
const palette=new WeakMap()
function vertexMaterial(source){
  if(!palette.has(source)){
    const m=source.clone()
    m.onBeforeCompile=source.onBeforeCompile
    m.customProgramCacheKey=source.customProgramCacheKey.bind(m)
    m.vertexColors=true
    palette.set(source,m)
  }
  return palette.get(source)
}
function combine(parts){
  let nv=0,ni=0
  for(const {geo,items} of parts){
    nv+=geo.attributes.position.count*items.length
    ni+=(geo.index?.count||geo.attributes.position.count)*items.length
  }
  const p=new Float32Array(3*nv),n=new Float32Array(3*nv),uv=new Float32Array(2*nv)
  const c=new Uint16Array(3*nv),idx=new Uint16Array(ni)
  const v=new T.Vector3(),basis=new T.Matrix3()
  let iv=0,io=0
  for(const {geo,items} of parts){
    const a=geo.attributes,index=geo.index?.array
    for(const [matrix,color] of items){
      const r=Math.round(color.r*65535),g=Math.round(color.g*65535),b=Math.round(color.b*65535)
      basis.getNormalMatrix(matrix)
      const offset=iv
      uv.set(a.uv.array,iv*2)
      for(let j=0;j<a.position.count;j++,iv++){
        v.fromBufferAttribute(a.position,j).applyMatrix4(matrix).toArray(p,iv*3)
        v.fromBufferAttribute(a.normal,j).applyNormalMatrix(basis).toArray(n,iv*3)
        c[iv*3]=r;c[iv*3+1]=g;c[iv*3+2]=b
      }
      if(index)for(let j=0;j<index.length;j++)idx[io++]=index[j]+offset
      else for(let j=offset;j<iv;j++)idx[io++]=j
    }
  }
  const geometry=new T.BufferGeometry()
  geometry.setAttribute('position',new T.BufferAttribute(p,3))
  geometry.setAttribute('normal',new T.BufferAttribute(n,3))
  geometry.setAttribute('uv',new T.BufferAttribute(uv,2))
  geometry.setAttribute('color',new T.BufferAttribute(c,3,true))
  geometry.setIndex(new T.BufferAttribute(idx,1))
  return new T.Mesh(geometry,vertexMaterial(parts[0].m))
}

export function assemble(root,bins,shadow){
  const batches=new Map()
  const add=(draw,type)=>{
    draw.castShadow=draw.receiveShadow=shadow&&type!=='flat'&&type!=='lit'
    draw.name='Flight deck / '+type
    root.add(draw)
  }
  const instance=({type,geo,m,items})=>{
    const draw=new T.InstancedMesh(geo,m,items.length)
    for(let i=0;i<items.length;i++){
      draw.setMatrixAt(i,items[i][0]);draw.setColorAt(i,items[i][1])
    }
    add(draw,type)
  }
  for(const bin of bins.values()){
    const {type,geo,items}=bin
    const count=geo.attributes.position.count*items.length
    if(count>8000){instance(bin);continue}
    if(!batches.has(type))batches.set(type,{count:0,parts:[]})
    const data=batches.get(type)
    if(data.count+count>24000){instance(bin);continue}
    data.count+=count
    data.parts.push(bin)
  }
  for(const [type,{parts}] of batches){
    if(parts.length===1)instance(parts[0])
    else add(combine(parts),type)
  }
  bins.clear()
}
