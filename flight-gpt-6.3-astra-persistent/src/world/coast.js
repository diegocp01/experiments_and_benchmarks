import * as T from 'three';

// Indexed survey surface for the low peninsula. The physics lookup and GPU
// draw ranges share the actual index array, including both sides of a levee.
export function surveyMesh(buffer){
  let offset=0;
  function field(Type,length){
    offset=Math.ceil(offset/Type.BYTES_PER_ELEMENT)*Type.BYTES_PER_ELEMENT;
    const values=new Type(buffer,offset,length);offset+=values.byteLength;
    return values;
  }
  const [magic,v,f,tiles,x0,z0,x1,z1]=field(Int32Array,8);
  if(magic!==0x314e4954)throw new Error('Invalid peninsula survey');
  const ends=field(Uint32Array,tiles),tri=field(Uint32Array,f*3);
  const points=field(Int16Array,v*3),normals=field(Int16Array,v*3);
  const xyz=new Float32Array(points);
  for(let i=1;i<xyz.length;i+=3)xyz[i]=points[i]*.01;
  const position=new T.BufferAttribute(xyz,3);
  const normal=new T.BufferAttribute(normals,3,true),index=new T.BufferAttribute(tri,1);
  function attach(group,material){
    const p=new T.Vector3();
    let start=0;
    for(const end of ends){
      const g=new T.BufferGeometry();
      g.setAttribute('position',position);g.setAttribute('normal',normal);
      g.setIndex(index);g.setDrawRange(start,end-start);
      const box=new T.Box3();
      for(let i=start;i<end;i++)box.expandByPoint(p.fromArray(xyz,3*tri[i]));
      g.boundingBox=box;g.boundingSphere=box.getBoundingSphere(new T.Sphere());
      if(box.max.y>=-3.68){
        const draw=new T.Mesh(g,material);
        draw.name='Foster City · levees and lagoons';group.add(draw);
      }
      start=end;
    }
  }

  // Two-pass compact spatial index for barycentric interpolation. A
  // triangle may span multiple cells. Keep a stable sort across cell edges.
  const width=48,nx=Math.ceil((x1-x0)/width),nz=Math.ceil((z1-z0)/width);
  const grid=new Uint32Array(nx*nz+1);
  let candidates;
  function fill(pass){
    for(let k=0;k<tri.length;k+=3){
      const a=3*tri[k],b=3*tri[k+1],c=3*tri[k+2];
      const minX=Math.floor((Math.min(xyz[a],xyz[b],xyz[c])-x0)/width);
      const minZ=Math.floor((Math.min(xyz[a+2],xyz[b+2],xyz[c+2])-z0)/width);
      const maxX=Math.min(nx-1,Math.floor((Math.max(xyz[a],xyz[b],xyz[c])-x0)/width));
      const maxZ=Math.min(nz-1,Math.floor((Math.max(xyz[a+2],xyz[b+2],xyz[c+2])-z0)/width));
      for(let j=minZ;j<=maxZ;j++)for(let i=minX;i<=maxX;i++){
        const idx=i+j*nx;
        if(pass)candidates[--grid[idx]]=k;
        else grid[idx]++;
      }
    }
  }
  fill(false);
  for(let i=1;i<grid.length;i++)grid[i]+=grid[i-1];
  candidates=new Uint32Array(grid[grid.length-1]);fill(true);
  const inside=(x,z)=>x>=x0&&z>=z0&&x<x1&&z<z1;
  function height(x,z){
    if(!inside(x,z))return null;
    const l=Math.floor((x-x0)/width)+nx*Math.floor((z-z0)/width);
    for(let j=grid[l];j<grid[l+1];j++){
      const k=candidates[j],a=tri[k]*3,b=tri[k+1]*3,c=tri[k+2]*3;
      const xA=xyz[a],zA=xyz[a+2],bx=xyz[b]-xA,bz=xyz[b+2]-zA,cx=xyz[c]-xA,cz=xyz[c+2]-zA;
      const det=bx*cz-cx*bz;
      const v=((x-xA)*cz-(z-zA)*cx)/det;
      if(v<-.00001||v>1.00001)continue;
      const w=((z-zA)*bx-(x-xA)*bz)/det;
      if(w<-.00001||v+w>1.00001)continue;
      return xyz[a+1]*(1-v-w)+xyz[b+1]*v+xyz[c+1]*w;
    }
    return null;
  }
  return {height,inside,attach,bounds:[x0,z0,x1,z1],vertices:v,faces:f};
}

export async function shoreline(){
  const r=await fetch('./bay/levees.bin.gz');
  if(!r.ok)throw new Error('Peninsula elevation grid missing');
  return surveyMesh(await new Response(r.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer());
}
