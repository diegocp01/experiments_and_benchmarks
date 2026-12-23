// Exact intersections with the triangles of the displayed terrain. Used at load
// for anchoring the lower edge of retaining walls and the roots of cliff plants.
const made=new WeakMap
export function fieldAt({terrain}){
 if(made.has(terrain))return made.get(terrain)
 const [n,nt]=new Uint32Array(terrain,0,2),p=new Float32Array(terrain,8,n*3),idx=new Uint32Array(terrain,8+Math.ceil(n*15/4)*4,3*nt)
 const cells=new Map,cell=v=>Math.floor(v/24),key=(x,z)=>x+z*512
 for(let t=0;t<idx.length;t+=3){
  const a=3*idx[t],b=3*idx[t+1],c=3*idx[t+2]
  if(p[a]< -545||p[a]>1280||p[a+2]< -1140||p[a+2]>782)continue
  const x0=cell(Math.min(p[a],p[b],p[c])),x1=cell(Math.max(p[a],p[b],p[c]))
  const z0=cell(Math.min(p[a+2],p[b+2],p[c+2])),z1=cell(Math.max(p[a+2],p[b+2],p[c+2]))
  for(let x=x0;x<=x1;x++)for(let z=z0;z<=z1;z++){
    const bucket=key(x,z)
    if(!cells.has(bucket))cells.set(bucket,[])
    cells.get(bucket).push(a,b,c)
  }
 }
 function height(x,z,fallback=0){
  const B=cells.get(key(cell(x),cell(z)))
  if(B)for(let j=0;j<B.length;j+=3){
    const o=B[j],a=B[j+1],b=B[j+2],u=x-p[o],v=z-p[o+2]
    const ax=p[a]-p[o],az=p[a+2]-p[o+2],bx=p[b]-p[o],bz=p[b+2]-p[o+2]
    const inv=1/(ax*bz-az*bx)
    const l=(u*bz-v*bx)*inv,k=(v*ax-u*az)*inv
    if(l>=-1e-6&&k>=-1e-6&&l+k<=1.000001)return p[o+1]+l*(p[a+1]-p[o+1])+k*(p[b+1]-p[o+1])
  }
  return fallback
 }
 made.set(terrain,height)
 return height
}
