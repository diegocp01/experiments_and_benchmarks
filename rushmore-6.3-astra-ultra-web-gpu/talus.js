// The conical apron of blasted granite and the older, jointed rock at its edges.
// Everything here is in metres. The mountain is parameterized by azimuth and y.

import {cos, sin, sqrt, PI, max, min, floor, clamp, dot, sub, cross, unit, randomStream} from './math.js';
const mix = (a, b, t) => [a[0]+(b[0]-a[0])*t, a[1]+(b[1]-a[1])*t, a[2]+(b[2]-a[2])*t];

// Sample the final smoothed mesh, not the original analytic relief. At the
// scale of a small chip the difference can leave an entire stone in the air.
export function meshSampler(verts,ys,nx,ns,ang) {
  const stride = nx + ns, width = sin(ang);
  return function sample(theta, y) {
    // The front grid is uniform in sin(theta), the back in theta.
    const a = theta - 2*PI*floor((theta+PI)/(2*PI));
    const col = Math.abs(a)<=ang ? .5*nx*(1+sin(a)/width)
      : nx + ns*((a<0 ? a+2*PI : a)-ang)/(2*PI-2*ang);
    const i = floor(col)%stride, right = (i+1)%stride;
    let j = 0, hi = ys.length-1;
    while (hi-j>1) {
      const mid = (hi+j)>>1;
      if (y<ys[mid]) hi=mid;
      else j=mid;
    }
    const u = col-floor(col), v = clamp((y-ys[j])/(ys[hi]-ys[j]));
    const above = u+v>1;
    const p = 10*((above ? hi:j)*stride + (above ? right:i));
    const q = 10*(j*stride+right), r = 10*(hi*stride+i);
    const b = above ? 1-v:u, c = above ? 1-u:v;
    const xyz = [];
    for (let k=0; k<3; ++k) xyz.push(verts[p+k]*(1-b-c) + verts[q+k]*b + verts[r+k]*c);
    return xyz;
  };
}

// Intersect a convex block with a fracture plane. The polygon joining the cuts
// is itself a new planar face, with its winding determined by the cut normal.
function split(faces, n, d) {
  const result = [], cap = [];
  for (const face of faces) {
    const kept = [];
    let a = face.at(-1), da = dot(a,n) - d;
    for (const b of face) {
      const db = dot(b,n) - d;
      if ((da < 0) !== (db < 0)) {
        const p = mix(a,b,da/(da-db));
        kept.push(p);
        if (da < 0) cap.push(p);
      }
      if (db < 0) kept.push(b);
      a = b;
      da = db;
    }
    if (kept.length >= 3) result.push(kept);
  }
  if (cap.length >= 3) {
    const center = [0,0,0];
    for (const p of cap) for (let i=0; i<3; ++i) center[i] += p[i]/cap.length;
    const u = unit(sub(cap[0],center)), v = cross(n,u);
    const angle = p => Math.atan2(dot(sub(p,center),v),dot(sub(p,center),u));
    result.push(cap.sort((a,b) => angle(a)-angle(b)));
  }
  return result;
}

// Broken edges on an oblique prism. The small fragments get fewer cuts,
// occasionally leaving just the wedge at the intersection of three planes.
function fragment(random, cuts) {
  const r = () => random()*2 - 1;
  const points = Array.from({length:8}, (_, i) => [(i&1)-.5, ((i>>1)&1)-.5, (i>>2)-.5]);
  let faces = [[0,2,3,1],[4,5,7,6],[0,1,5,4],[2,6,7,3],[0,4,6,2],[1,3,7,5]]
    .map(f => f.map(i=>points[i]));
  const k = Math.floor(random()*8);
  for (let i=0; i<cuts; ++i) {
    const corner = points[(k + i*3) & 7];
    const n = unit(corner.map(x => x*(1+.84*r())));
    const reach = max(...faces.flat().map(p=>dot(n,p)));
    const depth = i === 0 ? .23 + random()*.38 : .04 + random()*.24;
    faces = split(faces, n, max(.14, reach - depth));
  }

  const shearX = r()*.46, shearY = r()*.52, shearZ = r()*.32;
  const dipX = r()*.52, dipY = r()*.48;
  const vertices = [], indices = [];
  let low = -Infinity, high = Infinity;
  for (const face of faces) {
    const f = face.map(([x,y,z]) => {
      x += z*shearX + y*shearZ;
      y += z*shearY;
      return [x,y,z + x*dipX + y*dipY];
    });
    const normal = unit(cross(sub(f[1],f[0]), sub(f[2],f[0])));
    // Limit burial and exposure so the contact point stays inside the stone.
    const d = .94*dot(normal,f[0]);
    if (normal[2]>0) low = max(low,-d/normal[2]);
    if (normal[2]<0) high = min(high,-d/normal[2]);
    const base = vertices.length/6;
    for (const p of f) vertices.push(...p, ...normal);
    for (let i=2; i<f.length; ++i) indices.push(base,base+i-1,base+i);
  }
  return {vertices, indices, low, high};
}

export function buildTalus(surface, ground) {
  const random = randomStream(0x19081941);
  const range = (lo,hi) => lo + (hi-lo)*random();
  const pick = (lo,hi) => Math.floor(range(lo,hi+1));
  const banks = [[1,1], [2,3], [4,6], [7,11]].map(
    ([a,b]) => Array.from({length:64}, () => fragment(random,pick(a,b)))
  );
  const rocks = [];
  let nv=0, ni=0;

  function add(origin, right, up, normal, angle, size, grade, tint, root=false) {
    const shape = banks[grade][pick(0,63)];
    // Plate-like chips mixed with more equant chunks. Adjacent roots of a
    // buttress share the same joint direction and project much further up.
    const w = size, h = size*(root ? range(1.12,2.18) : range(.5,1.07));
    const depth = size*(root ? range(.68,1.13) : range(.34,.94));
    const c = cos(angle), s = sin(angle);
    const tangent = [], bitangent = [];
    for (let i=0; i<3; ++i) {
      tangent.push(c*right[i] + s*up[i]);
      bitangent.push(c*up[i] - s*right[i]);
    }
    const offset = clamp(root ? range(-.25,-.075) : range(-.12,.17),shape.low,shape.high);
    const color = min(1,max(-1,tint + range(-.54,.54)));
    rocks.push({origin, tangent, bitangent, normal, w, h, depth, offset, color, shape});
    nv += shape.vertices.length/6;
    ni += shape.indices.length;
  }

  function slopeRock(a,y,angle,size,grade,tint,root=false) {
    const p = surface(a,y);
    // Estimate the local tangent plane over the block footprint. A little of
    // the mean incline keeps small stones stable along highly fissured areas.
    const d = min(1.2,.14 + size*.32);
    const across = sub(surface(a+d/(50-y*.35),y),p);
    const above = sub(surface(a,y+d),p);
    const n = unit(mix(unit(cross(across,above)),[sin(a)*.74,.67,cos(a)*.74],.24));
    const right = unit(cross(above,n));
    add(p, right, cross(n,right), n, angle, size, grade, tint, root);
  }

  // Sparse clusters of exposed roots on the flanks and rear.
  for (let i=0; i<35; ++i) {
    const a = (random()<.5 ? -1:1)*range(.79,PI);
    const y = range(-62,-34), angle = range(-.38,.38), scale = range(3.5,8);
    const pieces = pick(3,7);
    for (let j=0; j<pieces; ++j) {
      const t = j-pieces*.5;
      slopeRock(a+t*.048, y+range(-3,3)+t*angle*3, angle+range(-.1,.1),
        scale*range(.5,1.2),3,-.26,true);
    }
  }

  // Fall lines diverge downhill. A few shallow corrugations in the azimuth
  // gather the stones into streaks. The coarsest fraction runs out furthest.
  function fan(count,grade,lo,hi,sorting) {
    for (let i=0; i<count; ++i) {
      const down = random()**sorting, u = range(-1,1);
      const width = .57 + .22*down + range(-.085,.095);
      const a = u*width + .025*sin(18*u+3*down) + .012*sin(37*u-5*down)
        + .034*sin(9*down) + range(-.012,.012);
      const lip = -28.5 - 5*u*u + 1.7*sin(10*a) + 1.4*sin(18*a) + range(-1.75,1);
      const y = lip + down*(-66-lip);
      const size = (lo + (hi-lo)*random()**1.35)*(.88+.27*down);
      const tint = .22 + .09*sin(26*a + down) - .12*down;
      slopeRock(a,y,range(0,PI*2),size,grade,tint);
    }
  }
  fan(235,3,2.2,4.9,.66);
  fan(1800,2,1.08,2.28,.84);
  fan(6550,1,.52,1.29,.93);
  fan(8000,0,.17,.63,1.08);

  // Occasional isolated slides on the other slopes.
  for (let i=0; i<31; ++i) {
    const a = (random()<.5 ? -1:1)*range(.72,PI);
    const y = range(-58,-34);
    for (let j=0; j<22; ++j) {
      const down = random();
      slopeRock(a+range(-.06,.06)*(1+down), y+down*(-66-y), range(0,PI*2),
        range(.39,2.38),pick(1,2),-.19);
    }
  }

  // Boulders resting on the flatter ground beyond the toe.
  for (let i=0; i<570; ++i) {
    const a = i<320 ? range(-.87,.87) : range(-PI,PI);
    const [x0,,z0] = surface(a,-66);
    const reach = 1.5 + random()**2*12;
    const x = x0 + reach*sin(a), z = z0 + reach*cos(a);
    const size = range(.53,3.7)*(1.2 - reach*.043);
    add([x,ground(x,z),z],[1,0,0],[0,0,-1],[0,1,0],range(0,PI*2),
      size,size>2 ? 3:1,i<320 ? .02:-.24);
  }

  // Bake the static mesh in a single allocation. Use the inverse transpose
  // for the normal because every fragment is stretched by a different amount.
  const vertices = new Float32Array(nv*10), indices = new Uint32Array(ni);
  let out=0, index=0;
  for (const rock of rocks) {
    const {origin:o, tangent:a, bitangent:b, normal:c, w,h,depth,offset,color,shape} = rock;
    const v = shape.vertices, start = out/10;
    for (let i=0; i<v.length; i+=6) {
      const x=v[i]*w, y=v[i+1]*h, z=(v[i+2]+offset)*depth;
      const nx=v[i+3]/w, ny=v[i+4]/h, nz=v[i+5]/depth;
      const inv=1/sqrt(nx*nx + ny*ny + nz*nz);
      for (let j=0; j<3; ++j) vertices[out++] = o[j]+a[j]*x+b[j]*y+c[j]*z;
      for (let j=0; j<3; ++j) vertices[out++] = inv*(a[j]*nx+b[j]*ny+c[j]*nz);
      vertices[out++] = 0;
      vertices[out++] = min(1,max(.20,.58 + (v[i+2]+offset)*.89 + nz*inv*.06));
      vertices[out++] = color;
      vertices[out++] = 0;
    }
    for (const i of shape.indices) indices[index++] = start+i;
  }
  return {vertices,indices};
}
