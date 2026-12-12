import { PI, sin, cos, sqrt, abs, min, max, floor, atan2, exp, clamp, smooth,
         mix, randomStream, noise, fbm } from './math.js';

// The inner rings follow the footprint of the central granite massif. Further out
// the sample pitch increases with distance, with no separate horizon skirt.
const slices = 768, tau = 2*PI, step = tau/slices;
const radii = [0];
for(let i=1; i<=8; ++i) radii.push(i*.10);
for(let r=.811; r<1.5; r+=.011) radii.push(r);
for(let r=1.50; r<12.5; r*=1.016) radii.push(r);
for(let r=12.52; r<66; r*=1.019) radii.push(r);
const sq = x => x*x;
const viewLength = Math.hypot(36.8,87.1), ux = 36.8/viewLength, uz = 87.1/viewLength;

// Projections onto the bedding direction give the distant slopes long
// shoulders and shorter, craggier ribs descending into drainage channels.
function elevation(x,z,r) {
  const a = .848*x + .53*z, b = .848*z - .53*x;
  const u = a + 15*noise(a/47+8,b/52-6) + 3*noise(a/10,b/17);
  const v = b + 13*noise(a/62-47,b/41+20) + 2*noise(a/12,b/9);
  const grain = 3.3*fbm(a*.036+9,b*.054-20,4,.51);
  const crags = 3.5 - 8*abs(noise(u/18+21,v/12)) - 2.7*abs(noise(u/6,v/4+12));
  const bed = -68 + .81*grain + .34*crags;
  if (r<.97) return bed;
  // A forested saddle runs across the visitor's side. It divides into two
  // shelves, leaving a view of the scree through the trees.
  const along = ux*x + uz*z, across = uz*x - ux*z;
  const saddle = 26.8*smooth(1.067,1.276,r)
      * exp(-sq((along-84)/29) - sq(across/55))
      * (1-.20*exp(-sq(across/5.8)));
  const rise = smooth(1.045,1.84,r);
  const spurs = 21*exp(-sq((x+142)/85)-sq((z+42)/56))
              + 38*exp(-sq((x+45)/72)-sq((z+179)/110))
              + 36*exp(-sq((x-152)/75)-sq((z+38)/74));
  const valley = smooth(1.14,4.35,r);
  const foothills = (14*noise(u/65,v/63-6)
                    + 8*noise(a/30+7,b/32)
                    + 8 - 23*abs(noise(u/42-71,v/33)) + crags)*rise;
  const near = bed + saddle + rise*spurs + foothills - 50*valley;
  if (r<1.47) return near;

  const X = u + 54*noise(u/122,v/195), Z = v + 41*noise(u/187,v/106);
  const hills = 61*noise(X/295+3,Z/250-2) + 32*noise(X/163,Z/100+7)
      + 24 - 41*abs(noise(X/94-39,Z/64+56));
  // Successive valleys recede behind the summit. At long range only
  // broad contours are retained to avoid aliasing the skyline.
  const d = sqrt(sq(x)+sq(z));
  const far = smooth(440,2250,d);
  const ranges = 96*noise(X/770+12,Z/530-2)
               + 77*noise(X/396-41,Z/276+2)
               + 47 - 82*abs(noise(X/217,Z/134-5));
  return near + smooth(1.47,4.4,r)*hills
       + far*(155 + ranges) + smooth(1850,4000,d)*103;
}

// Barycentric sampling on the exact triangles used for rendering. In
// particular, tree roots on the steep side slopes must touch the ground.
let mesh;
function locate(x,z) {
  const a = x/82, b = (z+12)/68;
  let sector = atan2(b,a)/step;
  if(sector < 0) sector += slices;
  const column = floor(sector)%slices, t = (sector-floor(sector))*step;
  const alpha = sin(step-t), beta = sin(t);
  const r = sqrt(a*a+b*b)*(alpha+beta)/sin(step);
  let i=0, j=radii.length-1;
  while(i+1<j) {
    const m=(i+j)>>1;
    if(r<radii[m]) j=m;
    else i=m;
  }
  const h = clamp((r-radii[i])/(radii[j]-radii[i]));
  const k = r*beta/(alpha+beta);
  const n = i*slices+column, m = i*slices + (column+1)%slices;
  if(k <= radii[i]*(1-h) && i>0) {
    const v = k/radii[i];
    return [10*n,10*m,10*(n+slices),1-v-h,v,h];
  }
  const v = clamp((r-k)/radii[j],0,h);
  return [10*m,10*(m+slices),10*(n+slices),1-h,h-v,v];
}
function readAt(sample,i) {
  const [a,b,c,t,u,v]=sample;
  return t*mesh[a+i] + u*mesh[b+i] + v*mesh[c+i];
}
export function ground(x,z) {
  if(!mesh) return elevation(x,z,Math.hypot(x/82,(z+12)/68));
  return readAt(locate(x,z),1);
}

function terrain() {
  const count = slices*radii.length;
  const v = mesh = new Float32Array(count*10);
  const indices = new Uint32Array((count-slices)*6 - slices*3);
  let index=0;
  for(let j=0;j<radii.length;++j) for(let i=0;i<slices;++i) {
    const n = j*slices+i, offset = 10*n, r = radii[j];
    const x = 82*r*cos(i*step), z = 68*r*sin(i*step)-12;
    v[offset] = x; v[offset+1] = elevation(x,z,r); v[offset+2] = z;
    if(j+1>=radii.length) continue;
    const m = j*slices+(i+1)%slices;
    if(j) {
      indices[index++]=n; indices[index++]=m; indices[index++]=n+slices;
    }
    indices[index++]=m; indices[index++]=m+slices; indices[index++]=n+slices;
  }
  for(let j=0;j<radii.length;++j) for(let i=0;i<slices;++i) {
    const id = 10*(j*slices+i);
    const x = v[id], y = v[id+1], z = v[id+2];
    const a = 10*(j*slices+(i+slices-1)%slices), b = 10*(j*slices+(i+1)%slices);
    const c = j ? id-10*slices : id;
    const d = j+1<radii.length ? id+10*slices : id;
    const tx = v[b]-v[a], ty = v[b+1]-v[a+1], tz = v[b+2]-v[a+2];
    const rx = v[d]-v[c], ry = v[d+1]-v[c+1], rz = v[d+2]-v[c+2];
    const nx = ty*rz-tz*ry, ny = tz*rx-tx*rz, nz = tx*ry-ty*rx;
    const len = sqrt(nx*nx+ny*ny+nz*nz) || 1;
    const up = j ? ny/len : 1;
    v[id+3] = nx/len; v[id+4] = up; v[id+5] = nz/len;

    // A short horizon estimate shades gullies and the feet of spurs.
    let ao = 0;
    for(let stride=2;stride<=16;stride*=4) {
      const ds=10*slices*stride;
      const q=10*(j*slices+(i+stride)%slices), w=10*(j*slices+(i+slices-stride)%slices);
      if(j>=stride && j+stride<radii.length){
        const hollow = v[id-ds+1] + v[id+ds+1] + v[q+1]+v[w+1] - 4*y;
        ao += clamp(hollow/(stride*(radii[j]*step*74 + (radii[j+1]-radii[j-1])*37)));
      }
    }
    const stand = fbm(.013*x+17,.011*z+74,4,.58);
    const patch = noise(.081*x,.081*z+43);
    const fertility = smooth(.45,.92,up) * smooth(-.93,.46,stand+.29*patch);
    const roots = smooth(.82,1.08,radii[j]);
    const deep = smooth(430,760,sqrt(x*x+z*z));
    v[id+7] = clamp(1-.22*ao-.12*fertility,.34);
    v[id+8] = clamp(.52*stand+.42*patch+.24*noise(x/4,z/4),-1,1);
    v[id+9] = roots*clamp((.24+.74*fertility)*smooth(.33,.78,up)
                         + deep*.26*smooth(.39,.84,up));
  }
  return {vertices:v,indices};
}

// Foreground positions are specified in metres across and in front of the
// opening camera. Crown-tip elevation controls how much of the sky is framed.
export function foregroundTrees() {
  return [
    [-9.1,17.6,-15.1],[-6.4,20.8,-20.92],[-3.4,17.7,-23.3],
    [-11.7,22.4,-20.1], [9.4,18.3,-17.1], [6.2,15.4,-21.1],
    [4.8,20.5,-22.9], [12.4,22.7,-21.2]
  ].map(([side,depth,top],i) => {
    const x=uz*side+ux*(viewLength-depth), z=uz*(viewLength-depth)-ux*side;
    const y=ground(x,z)-.21;
    return {x,y,z,h:top-y,seed:4093+239*i};
  });
}

function woodland() {
  const random = randomStream(93178), trees = [];
  const cellSize = 3.2, side = 512;
  const cells = new Int32Array(side*side), next = new Int32Array(47000);
  const cell = (x,z) => (256+floor(x/cellSize)) + side*(256+floor(z/cellSize));
  function insert(tree) {
    const i=cell(tree.x,tree.z);
    next[trees.length]=cells[i]; cells[i]=trees.push(tree);
  }
  function crowded(x,z,h) {
    const c=cell(x,z);
    for(let k=-2;k<=2;k++) for(let l=-2;l<=2;l++){
      let ptr=c+k*side+l;
      for(let i=cells[ptr];i;i=next[i-1]){
        const t=trees[i-1];
        if(sq(x-t.x)+sq(z-t.z)<sq(.108*(h+t.h))) return true;
      }
    }
    return false;
  }
  for(const p of foregroundTrees()) insert(p);
  // Random sequential insertion avoids rows. Thin the stands in the distance
  // as the underlying terrain takes over the appearance of the canopy.
  const trials=175000;
  for(let i=0;i<trials && trees.length<45000;i++) {
    const r=795*Math.pow(random(),.72), a=random()*tau;
    const x=r*cos(a), z=r*sin(a);
    if(sq(x/82)+sq((z+12)/68)<.91*.91 || sq(x-36.8)+sq(z-87.1)<12*12) continue;
    const spot=locate(x,z), fertility=readAt(spot,9);
    if(fertility<.16 || random() > (.17+fertility)*smooth(800,550,r)) continue;
    const y=readAt(spot,1)-.22;
    let h = (8.6+9*fertility) * (.57+.56*random()+.25*random());
    // Keep crowns below the lowest camera orbits, even along the west spur.
    h = min(h, -30-y+2.4*noise(x/6,z/7)+70*smooth(233,282,r));
    if(h<4.5 || crowded(x,z,h)) continue;
    insert({x,y,z,h,seed:floor(random()*2147483647)});
  }
  // The saddle drops into a gully behind the viewing position. Shorter
  // pines follow the drainage and break up the exposed face of the slope.
  for(let j=0;j<780;j++){
    const across=(random()-.5)*76, along=96+random()*38;
    const x=uz*across+ux*along,z=uz*along-ux*across;
    const y=ground(x,z)-.29;
    const stand=noise(x*.11,z*.086);
    if(stand<-.44 || y> -44)continue;
    const h=min(-31-y,(.64+.57*random())*(10.7+.11*(-y-60)+4*stand));
    if(crowded(x,z,h))continue;
    insert({x,y,z,h,seed:floor(random()*2147483647)});
  }
  return trees;
}

export function buildHills(){
  const surface=terrain();
  return {...surface, trees:woodland()};
}
