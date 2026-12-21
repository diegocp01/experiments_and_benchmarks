// Coordinates are metres in the suspended chassis, with +z facing the back seat.
import * as T from 'three';

export const TAU = Math.PI*2, V = (x=0,y=0,z=0)=>new T.Vector3(x,y,z);
export const clamp=(x,a=0,b=1)=>Math.max(a,Math.min(b,x));
export const mix=(a,b,k)=>a+(b-a)*k;
export const ease=(a,b,x)=>{const k=clamp((x-a)/(b-a));return (3-2*k)*k*k;};
export const rand = (seed=6543)=>()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);

export function pose(x,y,z,rx=0,ry=0,rz=0){
  return new T.Matrix4().makeRotationFromEuler(new T.Euler(rx,ry,rz,'YXZ')).setPosition(x,y,z);
}
export function group(parent,x=0,y=0,z=0,rx=0,ry=0,rz=0){
  const g=new T.Group();g.position.set(x,y,z);g.rotation.set(rx,ry,rz,'YXZ');parent.add(g);return g;
}
export function mesh(parent,geo,mat,x=0,y=0,z=0,rx=0,ry=0,rz=0){
  const m=new T.Mesh(geo,mat); m.position.set(x,y,z);m.rotation.set(rx,ry,rz,'YXZ');parent.add(m);return m;
}

function geometry(p,idx,uv,n) {
  const geo=new T.BufferGeometry();
  geo.setIndex(idx);
  geo.setAttribute('position',new T.Float32BufferAttribute(p,3));
  if(uv)geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
  if(n) geo.setAttribute('normal',new T.Float32BufferAttribute(n,3));
  else geo.computeVertexNormals();
  return geo;
}
export function grid(nx,ny,fn,flip=false,wrap=false) {
  const p=[],uv=[],idx=[];
  const s=nx+1;
  for(let j=0;j<=ny;j++) for(let i=0;i<=nx;i++){
    const u=i/nx,v=j/ny,k=j*s+i;
    const pt=fn(u,v,i,j);p.push(...pt);uv.push(u,v);
    if(i<nx && j<ny) {
      if(flip)idx.push(k,k+s,k+1,k+1,k+s,k+s+1);
      else idx.push(k,k+1,k+s,k+1,k+s+1,k+s);
    }
  }
  const g=geometry(p,idx,uv);
  if(wrap) {
    const normal=g.attributes.normal;
    for(let j=0;j<=ny;j++){
      const a=j*s,b=a+nx;
      const d=V().fromBufferAttribute(normal,a).add(V().fromBufferAttribute(normal,b)).normalize();
      normal.setXYZ(a,d.x,d.y,d.z);normal.setXYZ(b,d.x,d.y,d.z);
    }
  }
  return g;
}

export function corners(w,h,r,n=6){
  const p=[];r=Math.max(.000001,Math.min(r,w*.499,h*.499));
  for(let j=0;j<4;j++)for(let i=0;i<=n;i++) {
    const a=(j+i/n)*TAU/4;
    p.push([(j===1||j===2?-1:1)*(w*.5-r)+r*Math.cos(a),
      (j>1?-1:1)*(h*.5-r)+r*Math.sin(a)]);
  }
  return p;
}
export function plate(w,h,r,segments=8){
  const p=[0,0,0],uv=[.5,.5],idx=[],corn=corners(w,h,r,segments);
  for(let i=0;i<corn.length;i++) {
    const [x,y]=corn[i];
    p.push(x,y,0);uv.push(.5+x/w,.5+y/h);idx.push(0,i+1,1+(i+1)%corn.length);
  }
  return geometry(p,idx,uv);
}

// A machined rectangular plate with independently rounded plan and front lip.
// Explicit normals stop broad faces reflecting each bevel at grazing angles.
function cushion(w,h,d,r,b,n=4){
  b=Math.min(b,d*.49,r*.98);
  const p=[],uv=[],idx=[],norm=[];
  const ring=(offset,z,a)=>{
    const points=corners(w-2*offset,h-2*offset,r-offset,n),len=points.length;
    const q=p.length/3;
    for(let i=0;i<len;i++){
      const [x,y]=points[i],ang=(Math.floor(i/(n+1))+i%(n+1)/n)*Math.PI/2;
      p.push(x,y,z);uv.push(.5+x/w,.5+y/h);
      norm.push(Math.cos(ang)*Math.cos(a),Math.sin(ang)*Math.cos(a),Math.sin(a));
      if(q>0){
        const u=q+i,v=q+(i+1)%len;
        idx.push(u-len,v-len,u,u,v-len,v);
      }
    }
  };
  const k=n>=4?2:1;
  for(let i=0;i<=k;i++){const a=(i/k-1)*Math.PI/2;ring(b*(1-Math.cos(a)),b*(1+Math.sin(a))-d*.5,a);}
  for(let i=0;i<=k;i++){const a=i/k*Math.PI/2;ring(b*(1-Math.cos(a)),d*.5-b*(1-Math.sin(a)),a);}
  const len=(n+1)*4,q=p.length/3-len;
  for(let i=1;i<len-1;i++)idx.push(0,i+1,i,q,q+i,q+i+1);
  return geometry(p,idx,uv,norm);
}

export function cat(points,closed=false){
  return new T.CatmullRomCurve3(points.map(p=>p.isVector3?p:V(...p)),closed);
}
export function ellipse(a,b,n=24){
  return Array.from({length:n},(_,i)=>[a*Math.cos(i/n*TAU),b*Math.sin(i/n*TAU)]);
}

// Retain a single indexed mesh per rigid assembly. Every finish, down to an
// individual line of thread, is selected with attributes rather than draw calls.
export class Parts {
  constructor(name){
    this.name=name;this.matrix=new T.Matrix4();this.p=[];this.n=[];this.c=[];this.uv=[];this.surface=[];this.i=[];
  }
  local(transform,fn){
    const save=this.matrix;this.matrix=save.clone().multiply(transform);fn(this);this.matrix=save;
  }
  add(g,finish,x=0,y=0,z=0,rx=0,ry=0,rz=0){
    const transform=this.matrix.clone().multiply(pose(x,y,z,rx,ry,rz));
    const normal=new T.Matrix3().getNormalMatrix(transform);
    const [tint,rough=.7,metal=0,pattern=0]=typeof finish==='number'?[finish]:finish;
    const color=new T.Color(tint);
    const offset=this.p.length/3;
    const att=g.attributes,p=att.position,n=att.normal,dir=V(),loc=V();
    for(let j=0;j<p.count;j++) {
      loc.fromBufferAttribute(p,j).applyMatrix4(transform);
      dir.fromBufferAttribute(n,j).applyMatrix3(normal).normalize();
      this.p.push(loc.x,loc.y,loc.z);this.n.push(dir.x,dir.y,dir.z);
      const ao=att.ao?.getX(j)??1;
      if(att.color)this.c.push(color.r*att.color.getX(j),color.g*att.color.getY(j),color.b*att.color.getZ(j));
      else this.c.push(color.r,color.g,color.b);
      this.surface.push(Math.round(rough*255),Math.round(metal*255),pattern,Math.round(ao*255));
      if(att.uv)this.uv.push(att.uv.getX(j),att.uv.getY(j));
      else this.uv.push(0,0);
    }
    if(g.index)for(const j of g.index.array)this.i.push(j+offset);
    else for(let j=0;j<p.count;j++)this.i.push(j+offset);
    return this;
  }
  box(f,x,y,z,w,h,d,r=0,b=r,rx=0,ry=0,rz=0,n=3){
    return this.add(r>0?cushion(w,h,d,r,b,n):new T.BoxGeometry(w,h,d),f,x,y,z,rx,ry,rz);
  }
  ball(f,x,y,z,a,b,c,rx=0,ry=0,rz=0,n=14){
    const g=new T.SphereGeometry(1,n,Math.max(6,n>>1)).scale(a,b,c);
    return this.add(g,f,x,y,z,rx,ry,rz);
  }
  drum(f,x,y,z,a,b,h,rx=0,ry=0,rz=0,n=24){
    return this.add(new T.CylinderGeometry(a,b,h,n),f,x,y,z,rx,ry,rz);
  }
  ring(f,x,y,z,r,s,rx=0,ry=0,rz=0,n=48,k=8){
    return this.add(new T.TorusGeometry(r,s,k,n),f,x,y,z,rx,ry,rz);
  }
  pipe(f,points,r,n=12,k=6,closed=false){
    const curve=points instanceof T.Curve?points:cat(points,closed);
    return this.add(new T.TubeGeometry(curve,n,r,k,closed),f);
  }
  rod(f,a,b,r,s=r,n=8){
    const o=V(...a),dir=V(...b).sub(o),g=new T.CylinderGeometry(s,r,dir.length(),n);
    o.addScaledVector(dir,.5);g.applyQuaternion(new T.Quaternion().setFromUnitVectors(V(0,1,0),dir.normalize()));
    return this.add(g,f,o.x,o.y,o.z);
  }
  finish(parent,material) {
    const g=geometry(this.p,this.i,this.uv,this.n);
    g.setAttribute('color',new T.Float32BufferAttribute(this.c,3));
    g.setAttribute('finish',new T.Uint8BufferAttribute(this.surface,4,true));
    const m=mesh(parent,g,material);m.receiveShadow=true;m.name=this.name;
    return m;
  }
}
