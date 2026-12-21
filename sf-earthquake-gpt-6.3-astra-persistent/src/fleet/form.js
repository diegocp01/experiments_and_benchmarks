// Indexed procedural surfaces. Each corner carries a material number and a
// local joint, allowing the complete car and its animated parts in one batch.
import * as T from 'three';

export const mix = (a,b,t)=>a+(b-a)*t;
export const clamp = (x,a=0,b=1)=>Math.max(a,Math.min(b,x));
export const smooth = (a,b,x)=>{const t=clamp((x-a)/(b-a));return t*t*(3-2*t)};
export const lerp3 = (a,b,t)=>[mix(a[0],b[0],t),mix(a[1],b[1],t),mix(a[2],b[2],t)];
export const mul = (a,t)=>[a[0]*t,a[1]*t,a[2]*t];
export const add = (a,b)=>[a[0]+b[0],a[1]+b[1],a[2]+b[2]];
export const sub = (a,b)=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]];
export const unit = a=>mul(a,1/(Math.hypot(...a)||1));
export const cross = (a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
export const PI=Math.PI, TAU=PI*2;
export const seq=(n,f=x=>x)=>Array.from({length:n+1},(_,i)=>f(i/n,i));
export const S={
  PAINT:1, RUBBER:2, GLOSS:3, CHROME:4, GLASS:5, FABRIC:6, HEAD:7,
  TAIL:8, TURN:9, RED:10, PLATE:11, TEXT:12, SKIN:13, HAIR:14, UNIFORM:15,
  RIM:16, RUNNING:17, EMERGENCY:18, FINGER:19, REVERSE:20, MARK:21,
  BRAKE:22, ROTOR:23, REAR_GLASS:24, WEAVE:25, GRILLE:26, TIRE:27, CAP:28, LENS:29,
  BUMPER:30, SKIRT:31, MIRROR:32, LINK:33, ROUTE:34, DISTRICT:35, MARKER:36,
  HOOD:37, FASCIA:38, BLOCK:39, INSULATION:40, HEADER:41, CURTAIN:42, BAG:43,
  SHUT:44, LAMINATE:45, SIDE:47, PRIVACY:48, LAMP_CASE:49,
  PORTRAIT:50, EYE:51, TRESS:52, BROW:53, CLOTH:54, NECK:55
};
export const J={BODY:0, WHEEL:1, OCCUPANT:6, HEAD:11, PLATE:16, SIREN:17, DOOR:18, GREETING:19,
  RUN:20,HIP_L:21,HIP_R:22, KNEE_L:23,KNEE_R:24, UPPER_L:25,UPPER_R:26, LOWER_L:27,LOWER_R:28,
  FORK:29, SWING:30, FOOT_L:31, FOOT_R:32, RUN_HEAD:33, KNUCKLE:34, LINKAGE:38, BARS:42};
export const paint=[S.PAINT,0xffffff], tire=[S.RUBBER,0x171719], rubber=[S.RUBBER,0x28282b],
  graphite=[S.RUBBER,0x363639], black=[S.GLOSS,0x0b1014], steel=[S.CHROME,0xb7bcc2],
  alum=[S.CHROME,0x777b80], shadow=[S.RUBBER,0x08090a], glass=[S.GLASS,0x17242a],
  darkGlass=[S.REAR_GLASS,0x10191d], red=[S.RED,0x890812], rear=[S.TAIL,0xa6070d],
  signal=[S.TURN,0xb96a22], head=[S.HEAD,0xc9dbdd], running=[S.RUNNING,0xdce7ec],
  ivory=[S.FABRIC,0xa49a8d], leather=[S.FABRIC,0x413c3a], inset=[S.RUBBER,0x0e1011],
  rim=[S.RIM,0xabb1b8];
const table=new Map();
function color(hex){
  if (!table.has(hex)) table.set(hex,new T.Color(hex).toArray());
  return table.get(hex);
}
export class Form {
  constructor(level=2){
    this.level=level;
    this.hi=level>1;
    this.medium=level>0;
    this.p=[];this.c=[];this.m=[];this.q=[];this.i=[];
    this.normals=[];
    this.joint=0;this.origin=[0,0,0];
  }
  rig(joint=0,origin=[0,0,0]){this.joint=joint;this.origin=origin;return this}
  vertex(p,m,u=0,v=0){
    const rgb=color(m[1]), k=m[2]??1;
    this.p.push(p[0],p[1],p[2]);
    this.c.push(rgb[0]*k,rgb[1]*k,rgb[2]*k);
    this.m.push(m[0],this.joint,p[3]??u,p[4]??v);
    this.q.push(this.origin[0],this.origin[1],this.origin[2]);
  }
  // Positive winding follows du × dv.
  patch(us,vs,m,fn,flip=false){
    const base=this.p.length/3;
    let nu=typeof us==='number'?us:us.length-1,nv=typeof vs==='number'?vs:vs.length-1;
    for(let j=0;j<=nv;j++){
      const v=vs[j]??j/nv;
      for(let i=0;i<=nu;i++){
        const u=us[i]??i/nu;
        const p=fn(u,v,i,j);
        this.vertex(p,m,u,v);
        if(i&&j){
          const d=base+j*(nu+1)+i,a=d-nu-2,b=a+1,c=d-1;
          if(flip)this.i.push(a,c,b,b,c,d);
          else this.i.push(a,b,c,b,d,c);
        }
      }
    }
  }
  quad(a,b,c,d,m,flip=false){
    this.patch(1,1,m,(u,v)=>v?(u?d:c):(u?b:a),flip);
  }
  box(o,size,m,round=0){
    const [x,y,z]=o,[w,h,d]=size;
    const half=[w/2,h/2,d/2],r=Math.min(round,...half);
    const faces=[0,1,2];
    for(const k of faces){
      const a=(k+1)%3,b=(k+2)%3;
      const dirs=i=>r?[ -half[i], -half[i]+r,half[i]-r,half[i] ]:[-half[i],half[i]];
      for(const s of [-1,1]){
        this.patch(dirs(a),dirs(b),m,(u,v)=>{
          const p=[0,0,0];p[k]=s*half[k];p[a]=u;p[b]=v;
          if(r){
            const edge=p.map((y,j)=>clamp(y,r-half[j],half[j]-r));
            return add(o,add(edge,mul(unit(sub(p,edge)),r)));
          }
          return [p[0]+x,p[1]+y,p[2]+z];
        },s<0);
      }
    }
  }
  oval(o,size,m,sides=12,rings=7,transform=null){
    this.patch(sides,rings,m,(u,v)=>{
      const a=u*TAU,b=(v-.5)*PI,cb=Math.cos(b);
      let p=[size[0]*cb*Math.cos(a),size[1]*Math.sin(b),size[2]*cb*Math.sin(a)];
      return add(o,transform?transform(p):p);
    },true);
  }
  // Lathe along X. Points are longitudinal offset and radius in local metres.
  wheel(o,profile,m,sides=18,flip=false){
    this.patch(profile.length-1,sides,m,(u,v,i)=>{
      const a=v*TAU,[x,r,t]=profile[i];
      return [o[0]+x,o[1]+Math.cos(a)*r,o[2]+Math.sin(a)*r,t??u,v];
    },!flip);
  }
  tube(points,r,m,n=6,caps=false){
    let t;
    const axes=points.map((p,i)=>{
      const axis=unit(sub(points[Math.min(points.length-1,i+1)],points[Math.max(0,i-1)]));
      if(!t)t=Math.abs(axis[1])>.92?[1,0,0]:[0,1,0];
      const b=unit(cross(axis,t));t=cross(b,axis);
      return [t,b];
    });
    this.patch(n,points.length-1,m,(u,v,i,j)=>{
      const a=u*TAU;
      const radius=typeof r==='number'?r:r[j];
      const [ex,ey]=axes[j];
      return add(points[j],add(mul(ex,radius*Math.cos(a)),mul(ey,radius*Math.sin(a))));
    });
    if(caps){
      const last=points.length-1;
      for(const j of [0,last]){
        const a=axes[j],d=typeof r==='number'?r:r[j];
        this.patch(1,n,m,(u,v)=>add(points[j],add(mul(a[0],Math.cos(v*TAU)*u*d),mul(a[1],Math.sin(v*TAU)*u*d))),j===0);
      }
    }
  }
  build(){
    const g=new T.BufferGeometry();
    g.setIndex(this.i);
    g.setAttribute('position',new T.Float32BufferAttribute(this.p,3));
    g.setAttribute('color',new T.Float32BufferAttribute(this.c,3));
    g.setAttribute('panels',new T.Float32BufferAttribute(this.m,4));
    if(this.medium)g.setAttribute('pivot',new T.Float32BufferAttribute(this.q,3));
    g.computeVertexNormals();
    for(let i=0;i<this.normals.length;i+=4){
      g.attributes.normal.setXYZ(this.normals[i],this.normals[i+1],this.normals[i+2],this.normals[i+3]);
    }
    g.computeBoundingSphere();
    return g;
  }
}
