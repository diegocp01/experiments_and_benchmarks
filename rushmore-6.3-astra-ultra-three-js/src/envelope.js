import * as T from 'three';
import {rng,clamp,s,noise} from './math.js';

// Conservatively sample the surfaces including the interiors of large triangles.
// This field also identifies exposed ledges where small pines can take root.
export function envelope(rock) {
  const cells=new Set(), hull=[], step=1.35;
  const heights=new Float32Array(384*384).fill(-140);
  const index=(x,z)=>Math.floor(x*2+192)+384*Math.floor(z*2+235);
  function add(x,y,z) {
    const key=Math.floor(x/step)+256*Math.floor(y/step)+65536*Math.floor(z/step);
    if(!cells.has(key)){hull.push(x,y,z);cells.add(key)}
    const i=index(x,z);
    if(i>=0 && i<heights.length)heights[i]=Math.max(heights[i],y);
  }
  const pieces=[];
  rock.traverse(mesh=>{
    if(!mesh.isMesh)return;
    const g=mesh.geometry,v=g.attributes.position.array,idx=g.index.array;
    pieces.push(v);
    for(let i=0;i<v.length;i+=3)add(v[i],v[i+1],v[i+2]);
    for(let i=0;i<idx.length;i+=3){
      const a=idx[i]*3,b=idx[i+1]*3,c=idx[i+2]*3;
      const x=v[a],y=v[a+1],z=v[a+2];
      const bx=v[b]-x,by=v[b+1]-y,bz=v[b+2]-z,cx=v[c]-x,cy=v[c+1]-y,cz=v[c+2]-z;
      const q=Math.max(bx*bx+by*by+bz*bz,cx*cx+cy*cy+cz*cz);
      if(q<=1)continue;
      const n=Math.ceil(Math.sqrt(q)*1.3);
      for(let j=0;j<=n;j++)for(let k=0;k<=n-j;k++)add(x+(j*bx+k*cx)/n,y+(j*by+k*cy)/n,z+(j*bz+k*cz)/n);
    }
  });
  const pts=Float32Array.from(hull);
  // A soft conical support surface around the view ray. It rises in advance
  // of ridges, avoids backing through overhangs and leaves room at the lens.
  function clearance(f,d) {
    let limit=0;
    for(let j=0;j<pts.length;j+=3){
      const x=pts[j]-f.x,y=pts[j+1]-f.y,z=pts[j+2]-f.z;
      const a=x*d.x+y*d.y+z*d.z;
      if(a<=limit)continue;
      const r2=x*x+y*y+z*z-a*a;
      limit=Math.max(limit,a-1.95*(Math.sqrt(144+r2)-12));
    }
    return limit+5;
  }
  // Pick the closest layer of stone using a narrow, pixel-sized cone.
  function pick(camera,u,v){
    const p=camera.position;
    const d=new T.Vector3(u,v,.5).unproject(camera).sub(p).normalize();
    let best=Infinity, hit=null;
    for(const verts of pieces){
      for(let i=0;i<verts.length;i+=3){
        const x=verts[i]-p.x,y=verts[i+1]-p.y,z=verts[i+2]-p.z;
        const a=x*d.x+y*d.y+z*d.z;
        if(a<=0||a>best)continue;
        const r2=x*x+y*y+z*z-a*a;
        if(r2<.145+.000033*a*a){
          const score=a+Math.sqrt(Math.max(0,r2))*2;
          if(score<best){best=score;hit=a}
        }
      }
    }
    return hit && p.clone().addScaledVector(d,hit);
  }
  function saplings(){
    const trees=[],r=rng(2284423);
    for(let i=0;i<11000;i++){
      const x=r()*164-82,z=r()*161-113;
      if(z>-21 && Math.abs(x+1)<34+Math.max(0,z)*.24)continue;
      if(z>-15 && Math.abs(x+1)<46 && z<15)continue;
      const h=heights[index(x,z)];
      if(h< -67||h>12||r()>s(20,-42,h)*.65+.35*noise(x*.134,z*.12))continue;
      let vmin=h,vmax=h;
      for(let a=-1;a<=1;a++)for(let b=-1;b<=1;b++){
        const y=heights[index(x+.48*a,z+.48*b)];
        vmin=Math.min(vmin,y);vmax=Math.max(vmax,y);
      }
      if(vmax-vmin>1.74)continue;
      const ht=2.1+(r()*.74+.26)*(.75+9*s(15,-61,h));
      if(trees.some(t=>(t.x-x)**2+(t.z-z)**2<.064*ht*ht+3))continue;
      trees.push({x,z,y:vmin-.79,height:ht+1.1});
    }
    return trees;
  }
  return {clearance,pick,saplings};
}
