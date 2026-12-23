// A small construction kit for the salon. Geometry is flattened in local space
// into one indexed draw per surface type, per part that moves as a unit.
import * as T from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

export const V = (x,y,z)=>new T.Vector3(x,y,z);
export const tau=Math.PI*2;
export const clamp=(x,a=0,b=1)=>Math.max(a,Math.min(x,b));
export function smooth(a,b,x){const q=clamp((x-a)/(b-a));return q*q*(3-2*q)}
export function seeded(n=8893){return ()=>((n=Math.imul(1664525,n)+1013904223>>>0)/4294967296)}
export const tone=(c,l=1)=>new T.Color(c).multiplyScalar(l);
const color=new T.Color(),q=new T.Quaternion(), rot=new T.Euler(),s=new T.Vector3();
const nmat=new T.Matrix3(),aff=new T.Matrix4(),pos=new T.Vector3(),nor=new T.Vector3();
const Y=V(0,1,0);
const unitBox=new T.BoxGeometry(1,1,1);
const shapeLib=new Map();
function cached(key,create){if(!shapeLib.has(key)) shapeLib.set(key,create());return shapeLib.get(key)}
export function clearKit(){shapeLib.clear()}
function orient(turn) {
  if (!turn) return q.identity();
  if (turn.isQuaternion) return turn;
  if (typeof turn==='number') return q.setFromAxisAngle(Y,turn);
  return q.setFromEuler(rot.set(...turn));
}
export function batch(name,mats) {return new Batch(name,mats)}
class Batch {
  constructor(name,mats){this.name=name;this.mats=mats; this.transform=new T.Matrix4(); this.pools=new Map()}
  /** Nest local coordinates, with optional uniform scale. */
  at(x,y,z,turn,fn,scale=1){
    const save=this.transform;
    this.transform=save.clone().multiply(aff.compose(pos.set(x,y,z),orient(turn),s.setScalar(scale)));
    fn(this);
    this.transform=save;
    return this;
  }
  add(geometry,key,c,x=0,y=0,z=0,w=1,h=1,d=1,turn,uv){
    const mat=this.mats[key];
    if(!mat)throw Error('Unknown terrace material '+key);
    let pool=this.pools.get(key);
    if(!pool){pool={p:[],n:[],u:[],c:[],i:[],shape:(key==='glass'||key==='drink')?[]:null};this.pools.set(key,pool)}
    aff.compose(pos.set(x,y,z),orient(turn),s.set(w,h,d)).premultiply(this.transform);
    nmat.getNormalMatrix(aff);
    const a=geometry.attributes, nv=a.position.count, offset=pool.p.length/3;
    color.set(c);
    for(let i=0;i<nv;i++){
      pos.fromBufferAttribute(a.position,i);
      if(pool.shape)pool.shape.push(pos.x,pos.y,pos.z);
      pos.applyMatrix4(aff);
      nor.fromBufferAttribute(a.normal,i).applyMatrix3(nmat).normalize();
      pool.p.push(pos.x,pos.y,pos.z);pool.n.push(nor.x,nor.y,nor.z);
      let r=color.r, g=color.g, b=color.b;
      if(a.color){r*=a.color.getX(i);g*=a.color.getY(i);b*=a.color.getZ(i)}
      pool.c.push(r,g,b);
      if(key==='heroTop')pool.u.push(.436+.847*pos.x,.734+.847*pos.z);
      else if(uv==='floor') pool.u.push(pos.x*.385,pos.z*.385);
      else if(uv==='timber') pool.u.push((pos.x+pos.z)*.6,pos.y*.42);
      else if(uv==='cloth') pool.u.push((pos.x+.36*pos.y)*6,(pos.z+pos.y)*6);
      else if(a.uv) pool.u.push(a.uv.getX(i),a.uv.getY(i));
      else pool.u.push(0,0);
    }
    const ii=geometry.index?.array;
    if(ii)for(let i=0;i<ii.length;i++)pool.i.push(ii[i]+offset);
    else for(let i=0;i<nv;i++)pool.i.push(i+offset);
    return this;
  }
  box(k,c,x,y,z,w,h,d,turn,uv){return this.add(unitBox,k,c,x,y,z,w,h,d,turn,uv)}
  round(k,c,x,y,z,w,h,d,r,turn,uv,seg=1){
    const geo=cached('r'+[w,h,d,r,seg],()=>new RoundedBoxGeometry(w,h,d,seg,r));
    return this.add(geo,k,c,x,y,z,1,1,1,turn,uv);
  }
  ball(k,c,x,y,z,w,h=w,d=w,turn,n=10){
    const geo=cached('b'+n,()=>new T.SphereGeometry(1,n,Math.max(4,Math.round(n*.62))));
    return this.add(geo,k,c,x,y,z,w,h,d,turn);
  }
  cyl(k,c,x,y,z,r,h,rt=r,turn,n=18,open=false){
    const ratio=rt/r;
    const geo=cached('c'+[ratio,n,open],()=>new T.CylinderGeometry(ratio,1,1,n,1,open));
    return this.add(geo,k,c,x,y,z,r,h,r,turn);
  }
  rod(k,c,A,B,r,rt=r,n=8){
    const dir=V(B[0]-A[0],B[1]-A[1],B[2]-A[2]);
    const length=dir.length();
    if(length<1e-8)return this;
    const ori=new T.Quaternion().setFromUnitVectors(Y,dir.divideScalar(length));
    return this.cyl(k,c,(A[0]+B[0])*.5,(A[1]+B[1])*.5,(A[2]+B[2])*.5,r,length,rt,ori,n);
  }
  torus(k,c,x,y,z,r,t,turn=[Math.PI/2,0,0],n=28,m=5,arc=tau) {
    const geo=cached('t'+[r,t,m,n,arc],()=>new T.TorusGeometry(r,t,m,n,arc));
    return this.add(geo,k,c,x,y,z,1,1,1,turn);
  }
  lathe(k,c,x,y,z,profile,n=24,turn){
    const geo=cached('l'+[...profile,n],()=>new T.LatheGeometry(profile.map(a=>new T.Vector2(...a)),n));
    return this.add(geo,k,c,x,y,z,1,1,1,turn);
  }
  tube(k,c,points,r,n=10,m=5,closed=false){
    const curve = new T.CatmullRomCurve3(points.map(p=>V(...p)),closed);
    return this.add(new T.TubeGeometry(curve,n,r,m,closed),k,c);
  }
  finish(parent) {
    const group=new T.Group();group.name=this.name;
    for(const [k,buf] of this.pools){
      const geo=new T.BufferGeometry();
      geo.setAttribute('position',new T.Float32BufferAttribute(buf.p,3));
      geo.setAttribute('normal',new T.Float32BufferAttribute(buf.n,3));
      geo.setAttribute('color',new T.Float32BufferAttribute(buf.c,3));
      geo.setAttribute('uv',new T.Float32BufferAttribute(buf.u,2));
      if(buf.shape)geo.setAttribute('profile',new T.Float32BufferAttribute(buf.shape,3));
      geo.setIndex(buf.i); geo.computeBoundingSphere();
      const mat=this.mats[k],m=new T.Mesh(geo,mat);
      m.name=this.name+' / '+k;m.receiveShadow=mat.userData.receives!==false&&!mat.isMeshBasicMaterial;
      m.castShadow=mat.userData.casts??(!mat.transparent&&!mat.isMeshBasicMaterial);
      if(mat.userData.depth)m.customDepthMaterial=mat.userData.depth;
      m.renderOrder=mat.userData.order||0;
      group.add(m);
    }
    this.pools.clear();
    parent?.add(group);return group;
  }
}

export function canvasTexture(w,h,draw) {
  const canvas=document.createElement('canvas');canvas.width=w;canvas.height=h;
  const ctx=canvas.getContext('2d');draw(ctx,w,h);
  const texture=new T.CanvasTexture(canvas);
  texture.colorSpace=T.SRGBColorSpace;texture.anisotropy=4;
  return texture;
}
export function contactTexture(){
  return canvasTexture(64,64,c=>{
    const g=c.createRadialGradient(32,32,0,32,32,32);
    for(let i=0;i<=12;i++)g.addColorStop(i/12,'rgba(255,255,255,'+(1-i/12)**2+')');
    c.fillStyle=g;c.fillRect(0,0,64,64);
  })
}
const contactPlane = new T.PlaneGeometry(1,1,1,1);
export function contact(b,x,y,z,w,d,angle=0,intensity=1) {
  if(pos.set(x,y,z).applyMatrix4(b.transform).y<.029)return;
  b.add(contactPlane,'contact',new T.Color(intensity,intensity,intensity),x,y+.0017,z,w,d,1,[-Math.PI/2,0,angle,'YXZ']);
}
export function rectangle(b,k,c,x,y,z,w,h,turn){return b.add(contactPlane,k,c,x,y,z,w,h,1,turn)}
