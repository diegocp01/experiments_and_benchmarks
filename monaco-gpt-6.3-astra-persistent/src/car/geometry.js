// Small indexed surface builder. A patch can carry metal, rubber, paint and
// graphic layers without splitting the car into hundreds of WebGL draw calls.
import * as T from 'three';

export const TAU = Math.PI * 2;
export const {sin,cos,pow,abs,sqrt,min,max,PI} = Math;
export const mix = (a,b,t) => a+(b-a)*t;
export const clamp = (x,a=0,b=1) => max(a,min(b,x));
export const signedPow = (x,p) => Math.sign(x)*pow(abs(x),p);
export const add = (a,b) => [a[0]+b[0],a[1]+b[1],a[2]+b[2]];
export const sub = (a,b) => [a[0]-b[0],a[1]-b[1],a[2]-b[2]];
export const scale = (a,b) => [a[0]*b,a[1]*b,a[2]*b];
const cross = (a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const unit = a => scale(a,1/(Math.hypot(...a)||1));
const interp = (a,b,t)=>a.map((x,i)=>mix(x,b[i],t));

// Cubic Hermite interpolant with bounded tangents prevents overshooting at
// abrupt necks, splitter edges and any pairs of tightly spaced sections.
export function at(stations,t,soft=true) {
  let x=clamp(t)*(stations.length-1), i=min(stations.length-2,Math.floor(x)), u=x-i;
  const p=stations[i],q=stations[i+1];
  if(!soft) return interp(p,q,u);
  const a=stations[max(0,i-1)], b=stations[min(stations.length-1,i+2)];
  return p.map((y,j)=>{
    const d=q[j]-y, r=y-a[j], s=b[j]-q[j];
    const v0=d*r>0 ? 2*d*r/(d+r) : i===0 ? d : 0;
    const v1=d*s>0 ? 2*d*s/(d+s) : i===stations.length-2 ? d : 0;
    return y + u*(v0+u*(3*d-2*v0-v1+u*(v0+v1-2*d)));
  });
}

const table = new Map();
function rgb(c) {
  if(!table.has(c)){
    const i=['paint','accent','trim','contrast','cap','tireInk','dark','airInk'].indexOf(c);
    table.set(c,i<0?new T.Color(c).toArray():[-i-1,0,0]);
  }
  return table.get(c);
}

// color, roughness, metalness, finish code, optional printed graphic
export const carbon = ['#242731',.37,.37,1];
export const matte = ['#14161b',.53,.12,1];
export const satin = ['#383c42',.31,.7];
export const black = ['#090a0d',.56,.1];
export const steel = ['#9a9b9e',.27,.89];
export const gold = ['#ffc35d',.26,.85];
export const paint = ['paint',.21,.24,2];
export const accent = ['accent',.23,.21,2];
export const trim = ['trim',.22,.53,2];
export const white = ['#fdfbf6',.28,.12];
export const cover = ['dark',.24,.38,2];
export const mark = (slot,color='#fff',rough=.32)=>[color,rough,.08,0,slot];

export class Build {
  constructor(){
    this.p=[];this.idx=[];this.c=[];this.s=[];this.uv=[];this.smooth=[];this.motion=[];this.part=0;
  }
  // fn(u,v) returns [x,y,z, optional texture U,V, AO]. Row seams are welded
  // after normal generation. Independent patches retain their hard edges.
  patch(w,h,fn,finish=carbon,wrapU=false,wrapV=false){
    const base=this.p.length/3;
    const [col,rough=.38,metal=.16,kind=0,slot=0]=finish;
    const color=rgb(col);
    for(let j=0;j<=h;j++)for(let i=0;i<=w;i++){
      const u=i/w, v=j/h;
      const p=fn(u,v,i,j);
      this.p.push(p[0],p[1],p[2]);
      this.c.push(color[0],color[1],color[2],p[5]??1);
      this.s.push(rough,metal,kind,slot);
      this.motion.push(this.part);
      this.uv.push(p[3]??u,p[4]??v);
      const k=base+i+j*(w+1);
      if(i<w&&j<h)this.idx.push(k,k+1,k+w+1,k+1,k+w+2,k+w+1);
      if(wrapU&&i===w)this.smooth.push([k,k-w]);
      if(wrapV&&j===h)this.smooth.push([k,k-(w+1)*h]);
    }
    return this;
  }
  // Flat quadrilateral, bottom left -> bottom right -> top right -> top left.
  face(a,b,c,d,f=carbon){
    return this.patch(1,1,(u,v)=>v?(u?c:d):(u?b:a),f);
  }
  box([x,y,z],[w,h,d],f=carbon){
    w*=.5;h*=.5;d*=.5;
    for(const s of [-1,1]){
      this.face([x-w,y-h,z+s*d],[x+w,y-h,z+s*d],[x+w,y+h,z+s*d],[x-w,y+h,z+s*d],f);
      this.face([x+s*w,y-h,z-d],[x+s*w,y-h,z+d],[x+s*w,y+h,z+d],[x+s*w,y+h,z-d],f);
      this.face([x-w,y+s*h,z-d],[x+w,y+s*h,z-d],[x+w,y+s*h,z+d],[x-w,y+s*h,z+d],f);
    }
    return this;
  }
  // Array of stations [longitudinal Z, center X, center Y, half-width,
  // half-height, optional superellipse exponent]. Smaller exponents square.
  loft(stations,f=paint,n=16,div=2,exp=.65,warp=null){
    let a;
    return this.patch(n,(stations.length-1)*div,(u,v,i)=>{
      if(i===0)a=at(stations,v,div>1);
      const e=a[5]??exp, sn=signedPow(sin(u*TAU),e), cs=signedPow(cos(u*TAU),e);
      const p=[a[1]+a[3]*cs,a[2]+a[4]*sn,a[0],u,v,.6+.4*clamp(sn*.7+.58)];
      return warp?warp(p,a,cs,sn):p;
    },f,true);
  }
  // Circular / elliptical section along a transport frame. The optional hint
  // defines the plane normal for the wider axis on flattened carbon links.
  pipe(points,r,f=carbon,n=8,div=1,stretch=1,hint=null,cap=false){
    let a,b,x,y,z,origin,section;
    const nv=(points.length-1)*div;
    const sample=t=>at(points,t,div>1);
    this.patch(n,nv,(u,v,i)=>{
      if(i===0){
        origin=sample(v);
        section=origin[3]??r;
        a=sample(v-1e-4);b=sample(v+1e-4);
        z=unit(sub(b,a));
        const axis=hint || (abs(z[1])>.93?[0,0,1]:[0,1,0]);
        x=y?unit(cross(y,z)):unit(cross(axis,z));
        y=cross(z,x);
      }
      return add(origin,add(scale(x,cos(u*TAU)*section*stretch),scale(y,sin(u*TAU)*section)));
    },f,true);
    if(cap){
      const start=this.p.length/3-(n+1)*(nv+1);
      for(const j of [0,nv]){
        const ring=start+(n+1)*j;
        for(let i=1;i<n-1;i++){
          if(j===0)this.idx.push(ring,ring+i+1,ring+i);
          else this.idx.push(ring,ring+i,ring+i+1);
        }
      }
    }
    return this;
  }
  rod(a,b,r,f=carbon,n=8,stretch=1,hint=null,cap=false){
    return this.pipe([a,b],r,f,n,1,stretch,hint,cap);
  }
  ellipsoid([x,y,z],[rx,ry,rz],f=carbon,n=12,h=6,e=1){
    return this.patch(n,h,(u,v)=>{
      const a=u*TAU,b=(v-.5)*PI;
      return [x+rx*signedPow(cos(a)*cos(b),e),y+ry*signedPow(sin(b),e),z+rz*signedPow(sin(a)*cos(b),e)];
    },f,true);
  }
  // Direction is the rotation axis. Radii at steps along this axis are pairs
  // [axial offset, radius, optional U]. Stations may be reused for layers.
  lathe([x,y,z],axis,stations,f=carbon,n=24,uvOffset=0){
    const h=stations.length-1;
    return this.patch(n,h,(u,v,i,j)=>{
      const [d,r,t=v,ao=1]=stations[j];
      const p=r*cos(u*TAU),q=r*sin(u*TAU);
      return axis==='x'?[x+d,y+p,z+q,u+uvOffset,t,ao]:axis==='y'?[x+p,y+d,z+q,u+uvOffset,t,ao]:[x+p,y+q,z+d,u+uvOffset,t,ao];
    },f,true);
  }
  // Embed an existing batch (or standard Three geometry) while retaining
  // its material attributes. Transform is baked once, never every frame.
  append(geometry,matrix,finish=null){
    const g=geometry, a=g.attributes, base=this.p.length/3;
    const v=new T.Vector3();
    const col=rgb(finish?.[0]??'#fff');
    for(let i=0;i<a.position.count;i++){
      v.fromBufferAttribute(a.position,i);
      if(matrix)v.applyMatrix4(matrix);
      this.p.push(v.x,v.y,v.z);
      this.uv.push(a.uv?.getX(i)??0,a.uv?.getY(i)??0);
      this.motion.push(a.motion?.getX(i)??this.part);
      if(finish||!a.surface){
        this.s.push(finish?.[1]??.45,finish?.[2]??.1,finish?.[3]??0,finish?.[4]??0);
        this.c.push(...col,1);
      }else {
        this.s.push(a.surface.getX(i),a.surface.getY(i),a.surface.getZ(i),a.surface.getW(i));
        this.c.push(a.color.getX(i),a.color.getY(i),a.color.getZ(i),a.color.getW(i));
      }
    }
    if(g.index)for(const i of g.index.array)this.idx.push(i+base);
    else for(let i=0;i<a.position.count;i++) this.idx.push(i+base);
    return this;
  }
  geometry(){
    const g=new T.BufferGeometry();
    for(const [attr,values,size] of [['position',this.p,3],['surface',this.s,4],['color',this.c,4],['uv',this.uv,2],['motion',this.motion,1]]){
      g.setAttribute(attr,new T.Float32BufferAttribute(values,size));
    }
    g.setIndex(this.idx);
    g.computeVertexNormals();
    const n=g.attributes.normal;
    for(const [i,j] of this.smooth){
      const x=n.getX(i)+n.getX(j), y=n.getY(i)+n.getY(j), z=n.getZ(i)+n.getZ(j);
      const l=Math.hypot(x,y,z)||1;
      n.setXYZ(i,x/l,y/l,z/l);n.setXYZ(j,x/l,y/l,z/l);
    }
    g.computeBoundingSphere();
    return g;
  }
}
