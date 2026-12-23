import {Batch,vec,col,tint} from '../mesh.js';
import {point} from './layout.js';

const {abs,ceil,max}=Math;
const C=0xffffff;
const supports=(a,b)=>max(1,ceil(abs(a-b)/4.1));
const uv=[0,0,1,1];
const mix=(a,b,t)=>a+t*(b-a);

// A section is one batch. Box edges at a common station stay flush at the
// joint between the straight sections and the curved entrance to the pits.
export class Section extends Batch{
  panel(a,b,d,h,w,c=C,r=uv,shade=1){
    const n=supports(a,b),u0=r[0],du=(r[2]-u0)/n;
    const colors=shade===1?null:[tint(c,shade),tint(c,shade),col(c),col(c)];
    for(let i=0;i<n;i++){
      const x=mix(a,b,i/n),y=mix(a,b,(i+1)/n);
      this.quad(point(x,d,h),point(y,d,h),point(y,d,w),point(x,d,w),c,u0+du*i,r[1],u0+du*(i+1),r[3],colors);
    }
  }
  cross(s,a,b,h,w,c=C,r=uv,shade=1){
    const colors=shade===1?null:[tint(c,shade),tint(c,shade),col(c),col(c)];
    this.quad(point(s,a,h),point(s,b,h),point(s,b,w),point(s,a,w),c,...r,colors);
  }
  flat(a,b,d,e,h,c=C,r=uv){
    const n=supports(a,b),v0=r[1],dv=(r[3]-v0)/n;
    for(let i=0;i<n;i++){
      const x=mix(a,b,i/n),y=mix(a,b,(i+1)/n);
      this.quad(point(x,d,h),point(x,e,h),point(y,e,h),point(y,d,h),c,r[0],v0+dv*i,r[2],v0+dv*(i+1));
    }
  }
  // A filled slab, including its soffit if people can stand underneath.
  block(a,b,d,e,h,w,c,under=true){
    this.panel(a,b,e,h,w,c);this.panel(b,a,d,h,w,c);
    this.cross(a,d,e,h,w,c);this.cross(b,e,d,h,w,c);
    this.flat(a,b,d,e,w,c);
    if(under)this.flat(b,a,d,e,h,tint(c,.62));
  }
  // Rectangular detail in local coordinates, with vertical center h.
  unit(s,d,h,x,y,z,c){
    this.block(s-x*.5,s+x*.5,d-y*.5,d+y*.5,h-z*.5,h+z*.5,c);
  }
  bar(a,b,r,c,ns=5){
    this.beam(point(...a),point(...b),r,c,ns);
  }
  post(s,d,z,h,r,c,n=6){
    this.pole(point(s,d,(z+h)*.5),r,h-z,c,n);
  }
  // Strip with varying width and optional rise for gussets and fins.
  face(a,b,c,d,color,rect=uv){
    this.quad(point(...a),point(...b),point(...c),point(...d),color,...rect);
  }
  line(a,b,d,h,dy,depth,c){
    this.block(a,b,d-depth*.5,d+depth*.5,h-.5*dy,h+.5*dy,c);
  }
}

export const pale=0xe5e5de,white=0xf9f9ee,concrete=0xacaeaa,aluminium=0x969e9e,
  steel=0x4b535c,charcoal=0x24282e,rubber=0x15161b,shadow=0x0a1018,lip=0xe5c885,
  red=0xd12229,navy=0x15283e,teak=0xb49469,ivory=0xede7d9,amber=0xffbe34;
