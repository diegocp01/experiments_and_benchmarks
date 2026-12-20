import * as T from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

// Compact material batches. Shared rows are instanced, vertex tints hold the
// baked cavity occlusion in the mouldings, under seats and in the coves.
const temp = new T.Vector3(), tinted = new T.Color(), mat4 = new T.Matrix4();
const q = new T.Quaternion(), unit = new T.Vector3(1,1,1), rotation = new T.Euler();
const boxCache = new Map();
export class Parts {
  constructor(simple=false) { this.batches = new Map();this.simple=simple; }
  data(mat) {
    if (!this.batches.has(mat)) this.batches.set(mat, {p:[],n:[],uv:[],c:[],i:[]});
    return this.batches.get(mat);
  }
  face(mat, geometry, color, x=0, y=0, z=0, rx=0, ry=0, rz=0, us=1, vs=1, ao=1) {
    const d = this.data(mat), start=d.p.length/3, {position,normal,uv}=geometry.attributes;
    const metres=mat.userData.metres;
    const box=metres&&geometry instanceof T.BoxGeometry;
    const dims=geometry.parameters;
    if(metres&&geometry.type==='TubeGeometry'){
      us=dims.path.getLength()/metres;
      vs=dims.radius*2*Math.PI/metres;
    }
    q.setFromEuler(rotation.set(rx,ry,rz));
    mat4.compose(temp.set(x,y,z),q,unit);
    tinted.set(color).multiplyScalar(ao);
    for(let i=0;i<position.count;i++) {
      temp.fromBufferAttribute(position,i).applyMatrix4(mat4);
      d.p.push(temp.x,temp.y,temp.z);
      temp.fromBufferAttribute(normal,i).applyQuaternion(q);
      d.n.push(temp.x,temp.y,temp.z);
      if(box) {
        const side=Math.floor(i*6/position.count);
        const bevel=(2-Math.PI/2)*(dims.radius||0);
        us=((side<2?dims.depth:dims.width)-bevel)/metres;
        vs=((side===2||side===3?dims.depth:dims.height)-bevel)/metres;
      }
      d.uv.push(uv.getX(i)*us,uv.getY(i)*vs);
      d.c.push(tinted.r,tinted.g,tinted.b);
    }
    if(geometry.index) for(const i of geometry.index.array) d.i.push(i+start);
    else for(let i=0;i<position.count;i++) d.i.push(i+start);
  }
  box(mat,color,x,y,z,w,h,l,r=0,rx=0,ry=0,rz=0,us=1,vs=1,ao=1) {
    if(this.simple)r=0;
    const steps=r>.018&&this.detail?2:1;
    const key=[w,h,l,r,steps].join('|');
    let g=boxCache.get(key);
    if(!g) {
      g = r?new RoundedBoxGeometry(w,h,l,steps,Math.min(r,w/2,h/2,l/2)):new T.BoxGeometry(w,h,l);
      boxCache.set(key,g);
    }
    this.face(mat,g,color,x,y,z,rx,ry,rz,us,vs,ao);
  }
  // Surface of rows whose points contain position, baked shading multiplier
  // and optional physical UVs. Normals share vertices along curved profiles.
  grid(mat,color,rows,flip=false) {
    const d=this.data(mat), base=d.p.length/3, cols=rows[0].length;
    tinted.set(color);
    const a=new T.Vector3(), b=new T.Vector3();
    const metres=mat.userData.metres;
    const v=metres?new Float32Array(cols):null;
    let u=0;
    for(let j=0;j<rows.length;j++) for(let i=0;i<cols;i++) {
      const p=rows[j][i],ao=p[3]??1;
      d.p.push(...p.slice(0,3));
      const p0=rows[j][Math.max(0,i-1)],p1=rows[j][Math.min(cols-1,i+1)],
       p2=rows[Math.max(0,j-1)][i],p3=rows[Math.min(rows.length-1,j+1)][i];
      a.set(p1[0]-p0[0],p1[1]-p0[1],p1[2]-p0[2]);
      b.set(p3[0]-p2[0],p3[1]-p2[1],p3[2]-p2[2]);
      // At a turned profile's pole all vertices in the last ring coincide.
      // Use the neighbouring ring's tangent to keep the normal finite.
      if(a.lengthSq()<1e-16) {
        const ring=rows[j>0?j-1:1],left=ring[Math.max(0,i-1)],right=ring[Math.min(cols-1,i+1)];
        a.set(right[0]-left[0],right[1]-left[1],right[2]-left[2]);
      }
      a.cross(b);
      if(a.lengthSq()<1e-18)a.set(0,1,0);
      else a.normalize();
      if(flip) a.negate();
      d.n.push(a.x,a.y,a.z);
      d.c.push(tinted.r*ao,tinted.g*ao,tinted.b*ao);
      if(metres) {
        u=i?u+Math.hypot(p[0]-p0[0],p[1]-p0[1],p[2]-p0[2])/metres:0;
        if(j)v[i]+=Math.hypot(p[0]-p2[0],p[1]-p2[1],p[2]-p2[2])/metres;
        d.uv.push(u,v[i]);
      } else d.uv.push(p[4]??i/(cols-1),p[5]??j/(rows.length-1));
      if(i&&j) {
        const k=base+j*cols+i;
        if(flip) d.i.push(k-cols-1,k-1,k,k,k-cols,k-cols-1);
        else d.i.push(k-cols-1,k-cols,k,k,k-1,k-cols-1);
      }
    }
  }
  add(root,locations,shadow=true,label='Cabin') {
    const batches=[];
    for(const [material,d] of this.batches) {
      const g=new T.BufferGeometry();
      for(const [name,src,count] of [['position',d.p,3],['normal',d.n,3],['color',d.c,3],['uv',d.uv,2]])
        g.setAttribute(name,new T.Float32BufferAttribute(src,count));
      g.setIndex(d.i);
      const mesh=locations?new T.InstancedMesh(g,material,locations.length):new T.Mesh(g,material);
      if(locations) locations.forEach(([x,y,z,yaw=0,height=1],i)=>{
        mat4.makeRotationY(yaw).setPosition(x,y,z);
        mat4.elements[5]=height;
        mesh.setMatrixAt(i,mat4);
      });
      mesh.castShadow=shadow&&material.userData.cast!==false;
      mesh.receiveShadow=material.userData.receive!==false;
      mesh.name=label;
      root.add(mesh);
      batches.push(mesh);
    }
    return batches;
  }
}
export function fabricTexture(mode) {
  const w=256, n=w*w*4, data=new Uint8Array(n);
  let seed=177;const rng=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  const yarn=Float32Array.from({length:w},()=>rng()-.5);
  const woven=mode==='fabric',tau=2*Math.PI;
  for(let i=0;i<n;i+=4) {
    const j=i>>2,x=j%w,y=j>>8;
    let f=226+(rng()-.5)*46;
    if(woven) {
      // Offset the warp and weft at every fourth pick. Correlated dye
      // variation runs along each yarn instead of independent white noise.
      const u=Math.sin((x+.29*Math.cos(y*tau/64))*Math.PI*.5);
      const v=Math.cos((y+.29*Math.sin(x*tau/32))*Math.PI*.5);
      const pick=(x+y)&4;
      f=204+(pick?u:v)*29+21*(rng()-.5)+yarn[pick?x:y]*21+((x+y)%16<4?8:0);
    }
    data[i]=data[i+1]=data[i+2]=Math.min(255,f);data[i+3]=255;
  }
  const t=new T.DataTexture(data,w,w,T.RGBAFormat);
  t.wrapS=t.wrapT=T.RepeatWrapping;t.minFilter=T.LinearMipmapLinearFilter;t.magFilter=T.LinearFilter;
  t.generateMipmaps=true;t.anisotropy=4;t.needsUpdate=true;
  return t;
}

function pebbleLeather() {
  const map=fabricTexture('grain'),{data,width:w}=map.image;
  let seed=12185;
  const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  const size=32;
  const grain=Array.from({length:size*size},()=>[.12+.76*rand(),.12+.76*rand(),rand()-.5]);
  for(let i=0;i<data.length;i+=4){
    const k=i>>2,u=(k%w)*size/w,v=(k>>8)*size/w;
    let near=5,far=5,tone=0;
    for(let a=Math.floor(u)-1;a<=Math.floor(u)+1;a++) for(let b=Math.floor(v)-1;b<=Math.floor(v)+1;b++){
      const g=grain[(a&31)+size*(b&31)];
      const dx=a+g[0]-u,dy=b+g[1]-v;
      const d=dx*dx+dy*dy;
      if(d<near){far=near;near=d;tone=g[2]}
      else if(d<far)far=d;
    }
    const seam=Math.exp(-12*(far-near));
    const f=Math.min(255,229-44*seam+tone*22+(data[i]-221)*.85);
    data[i]=data[i+1]=data[i+2]=f;
  }
  return map;
}

function plasticFinish() {
  const t=fabricTexture('grain'),{data,width:w}=t.image;
  let seed=5918;
  const random=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296);
  for(let k=0;k<194;k++) {
    const x=random()*w,y=random()*w,a=random()*6.28;
    const n=2+random()**2*32,wear=26+random()*53,arc=(random()-.5)*.025;
    for(let i=0;i<n;i++) {
      const xi=Math.round(x+Math.cos(a+arc*i)*i)&(w-1),yi=Math.round(y+Math.sin(a+arc*i)*i)&(w-1);
      const j=(xi+w*yi)*4;
      const scratch=wear*Math.sin(Math.PI*i/n);
      data[j]=data[j+1]=data[j+2]=Math.max(0,data[j]-scratch);
    }
  }
  // Broad, low-contrast abrasion and a raised edge to the deeper scuffs.
  for(let k=0;k<data.length;k+=4) {
    const x=(k>>2)%w,y=(k>>2)>>8;
    const film=5.4*Math.cos(Math.PI*(x+2*y)/128)+3*Math.sin(Math.PI*(8*x-y)/128);
    data[k+1]=Math.min(255,data[k+1]+film);
  }
  t.repeat.set(1.64,1.64);
  return t;
}

export function materials() {
  const standard=options=>new T.MeshStandardMaterial({vertexColors:true,side:T.DoubleSide,...options});
  const scuff=plasticFinish();
  const mould=standard({roughness:.67,metalness:.015,roughnessMap:scuff,bumpMap:scuff,bumpScale:.000083});
  const weave=fabricTexture('fabric'),grain=pebbleLeather();
  const fabric=standard({roughness:.92,map:weave,bumpMap:weave,bumpScale:.00045});
  const leather=standard({roughness:.5,map:grain,bumpMap:grain,bumpScale:.00032});
  const led=new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide});led.userData.cast=false;led.userData.receive=false;
  const metal=standard({roughness:.32,metalness:.81});
  return {mould,fabric,leather,led,metal};
}
