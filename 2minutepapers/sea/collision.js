import * as THREE from 'three';

// Rasterize the top envelope of the actual transformed triangles at solver-cell
// centres. This shares geometry with the picture, including rotated rocks and
// stairs. A height envelope still cannot represent tunnels or undercuts.
export function heightEnvelope(meshes, width, depth, nx, nz, terrainHeight) {
 const bed=new Float32Array(nx*nz*4),dx=width/nx,dz=depth/nz;
 for(let j=0;j<nz;j++)for(let i=0;i<nx;i++){
  const k=4*(j*nx+i);
  bed[k]=terrainHeight((i+.5)*dx-width/2,depth/2-(j+.5)*dz);
  bed[k+3]=1;
 }
 const a=new THREE.Vector3(),b=new THREE.Vector3(),c=new THREE.Vector3();
 for(const mesh of meshes){
  mesh.updateWorldMatrix(true,false);
  const p=mesh.geometry.attributes.position,idx=mesh.geometry.index;
  const count=idx?idx.count:p.count;
  for(let t=0;t<count;t+=3){
   a.fromBufferAttribute(p,idx?idx.getX(t):t).applyMatrix4(mesh.matrixWorld);
   b.fromBufferAttribute(p,idx?idx.getX(t+1):t+1).applyMatrix4(mesh.matrixWorld);
   c.fromBufferAttribute(p,idx?idx.getX(t+2):t+2).applyMatrix4(mesh.matrixWorld);
   const den=(b.z-c.z)*(a.x-c.x)+(c.x-b.x)*(a.z-c.z);
   if(Math.abs(den)<1e-10)continue;
   const i0=Math.max(0,Math.ceil((Math.min(a.x,b.x,c.x)+width/2)/dx-.5));
   const i1=Math.min(nx-1,Math.floor((Math.max(a.x,b.x,c.x)+width/2)/dx-.5));
   const j0=Math.max(0,Math.ceil((depth/2-Math.max(a.z,b.z,c.z))/dz-.5));
   const j1=Math.min(nz-1,Math.floor((depth/2-Math.min(a.z,b.z,c.z))/dz-.5));
   for(let j=j0;j<=j1;j++)for(let i=i0;i<=i1;i++){
    const x=(i+.5)*dx-width/2,z=depth/2-(j+.5)*dz;
    const u=((b.z-c.z)*(x-c.x)+(c.x-b.x)*(z-c.z))/den;
    const v=((c.z-a.z)*(x-c.x)+(a.x-c.x)*(z-c.z))/den;
    if(u< -1e-7||v< -1e-7||u+v>1+1e-7)continue;
    const y=u*a.y+v*b.y+(1-u-v)*c.y,k=4*(j*nx+i);
    if(y>bed[k]){bed[k]=y;bed[k+1]=mesh.userData.terrain?0:1;}
   }
  }
 }
 // B: how close each cell lies to a solid, a soft halo about half a unit wide. Water churned
 // against rock and masonry stays white in it. Nothing in the flow solver reads this channel.
 let near=new Float32Array(nx*nz),next=new Float32Array(nx*nz);
 for(let k=0;k<nx*nz;k++)near[k]=bed[4*k+1];
 const radius=Math.max(2,Math.round(.2/dx));
 for(let pass=0;pass<3;pass++){
  for(let j=0;j<nz;j++){let sum=0;for(let i=-radius;i<nx+radius;i++){if(i+radius<nx)sum+=near[j*nx+i+radius];if(i-radius-1>=0)sum-=near[j*nx+i-radius-1];if(i>=0&&i<nx)next[j*nx+i]=sum/(2*radius+1);}}
  [near,next]=[next,near];
  for(let i=0;i<nx;i++){let sum=0;for(let j=-radius;j<nz+radius;j++){if(j+radius<nz)sum+=near[(j+radius)*nx+i];if(j-radius-1>=0)sum-=near[(j-radius-1)*nx+i];if(j>=0&&j<nz)next[j*nx+i]=sum/(2*radius+1);}}
  [near,next]=[next,near];
 }
 for(let k=0;k<nx*nz;k++)bed[4*k+2]=near[k];
 return bed;
}
