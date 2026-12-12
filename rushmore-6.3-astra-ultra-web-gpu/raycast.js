// Static picking against the same triangles that go to WebGPU. Consecutive
// faces form short strips on the mountain and small blocks on the outcrops.
// Bound each strip first, then build a spatial hierarchy of those bounds.
function tree({vertices, indices}) {
  const stride = 8, patch = 24*3;
  // [min XYZ, max XYZ, first index, end index] on a leaf. Internal nodes
  // use the last two slots for child offsets into the same packed array.
  let nodes = new Float64Array(stride*Math.ceil(indices.length/patch)), end = 0;
  for (let first=0; first<indices.length;) {
    const limit = Math.min(first+patch,indices.length);
    let lx=Infinity, ly=Infinity, lz=Infinity, hx=-Infinity, hy=-Infinity, hz=-Infinity;
    let i=first;
    for (; i<limit; i+=3) {
      const k = indices[i]*10;
      // Don't span the gap between two unrelated boulders.
      if (i>first && (vertices[k]<lx-.25 || vertices[k]>hx+.25 ||
          vertices[k+1]<ly-.25 || vertices[k+1]>hy+.25 ||
          vertices[k+2]<lz-.25 || vertices[k+2]>hz+.25)) break;
      for (let j=i; j<i+3; ++j) {
        const p = 10*indices[j], x=vertices[p], y=vertices[p+1], z=vertices[p+2];
        lx=Math.min(lx,x); ly=Math.min(ly,y); lz=Math.min(lz,z);
        hx=Math.max(hx,x); hy=Math.max(hy,y); hz=Math.max(hz,z);
      }
    }
    if (end===nodes.length) {
      const grown = new Float64Array(end*2);
      grown.set(nodes);
      nodes = grown;
    }
    nodes[end++]=lx; nodes[end++]=ly; nodes[end++]=lz;
    nodes[end++]=hx; nodes[end++]=hy; nodes[end++]=hz;
    nodes[end++]=first; nodes[end++]=i;
    first=i;
  }
  const leaves = end, order = new Uint32Array(leaves/stride);
  for (let i=0; i<order.length; ++i) order[i]=stride*i;
  const all = new Float64Array(leaves*2);
  all.set(nodes.subarray(0,leaves));
  nodes = all;

  function branch(first,last) {
    if (last-first===1) return order[first];
    let lx=Infinity, ly=Infinity, lz=Infinity, hx=-Infinity, hy=-Infinity, hz=-Infinity;
    for (let j=first; j<last; ++j) {
      const p=order[j];
      lx=Math.min(lx,nodes[p]); ly=Math.min(ly,nodes[p+1]); lz=Math.min(lz,nodes[p+2]);
      hx=Math.max(hx,nodes[p+3]); hy=Math.max(hy,nodes[p+4]); hz=Math.max(hz,nodes[p+5]);
    }
    const p=end;
    nodes[end++]=lx; nodes[end++]=ly; nodes[end++]=lz;
    nodes[end++]=hx; nodes[end++]=hy; nodes[end++]=hz;
    end+=2;
    const w=hx-lx, h=hy-ly, d=hz-lz;
    const axis = w>=h && w>=d ? 0 : h>=d ? 1 : 2;
    const split = nodes[p+axis]+nodes[p+axis+3];
    let mid=first;
    for (let i=first; i<last; ++i) {
      const q=order[i]+axis;
      if (nodes[q]+nodes[q+3]<split) {
        const tmp=order[mid]; order[mid++]=order[i]; order[i]=tmp;
      }
    }
    // Identical centroids can all land on the same side.
    if (mid===first || mid===last) mid=(first+last)>>>1;
    nodes[p+6]=branch(first,mid);
    nodes[p+7]=branch(mid,last);
    return p;
  }
  const root=branch(0,order.length);
  return {nodes,leaves,root,vertices,indices};
}

export function makeRaycast(meshes) {
  const trees = meshes.filter(m=>m.indices.length).map(tree);
  return function raycast(origin, direction) {
    let best=Infinity;
    const inv = [0,1,2].map(i=>direction[i]===0 ? 0 : 1/direction[i]);
    function entry(n,p) {
      let near=0, far=best;
      for (let i=0; i<3; ++i) {
        const a=n[p+i]-origin[i], b=n[p+i+3]-origin[i];
        if (!inv[i]) {
          if (a>0 || b<0) return Infinity;
          continue;
        }
        const t0=a*inv[i], t1=b*inv[i];
        near = Math.max(near,Math.min(t0,t1));
        far = Math.min(far,Math.max(t0,t1));
        if (near>far+1e-10) return Infinity;
      }
      return near;
    }
    // Project onto the plane perpendicular to the ray's largest component.
    // Shared edges use the same two projected coordinates on both triangles.
    let z=0;
    if (Math.abs(direction[1])>Math.abs(direction[z])) z=1;
    if (Math.abs(direction[2])>Math.abs(direction[z])) z=2;
    if (!direction[z]) return null;
    const x=(z+1)%3, y=(z+2)%3, ox=origin[x], oy=origin[y], oz=origin[z];
    const sx=direction[x]/direction[z], sy=direction[y]/direction[z];
    for (const {nodes:n,root,leaves,vertices:v,indices} of trees) {
      function visit(p) {
        const a=n[p+6], b=n[p+7];
        if (p>=leaves) {
          const ta=entry(n,a), tb=entry(n,b);
          if (Math.min(ta,tb)<best) visit(ta<tb ? a:b);
          if (Math.max(ta,tb)<best) visit(ta<tb ? b:a);
          return;
        }
        for (let i=a; i<b; i+=3) {
          const A=10*indices[i], B=10*indices[i+1], C=10*indices[i+2];
          const az=v[A+z]-oz, bz=v[B+z]-oz, cz=v[C+z]-oz;
          const ax=v[A+x]-ox-sx*az, ay=v[A+y]-oy-sy*az;
          const bx=v[B+x]-ox-sx*bz, by=v[B+y]-oy-sy*bz;
          const cx=v[C+x]-ox-sx*cz, cy=v[C+y]-oy-sy*cz;
          const u=bx*cy-by*cx, w=ax*by-ay*bx, t=cx*ay-cy*ax;
          if ((u<0 || w<0 || t<0) && (u>0 || w>0 || t>0)) continue;
          const det=u+t+w;
          if (!det) continue;
          const hit=(u*az+t*bz+w*cz)*inv[z]/det;
          if (hit>=0 && hit<best) best=hit;
        }
      }
      if (entry(n,root)<best) visit(root);
    }
    if (best===Infinity) return null;
    return [origin[0]+direction[0]*best, origin[1]+direction[1]*best, origin[2]+direction[2]*best];
  };
}
