import * as T from '../vendor/three.module.min.js';
import {M,MeshWriter} from './mesh.js';
import {sin,cos} from './math.js';
export function flags(w,pipe) {
 const g=new MeshWriter(),shape=[];
 for(const {p,width,h,enemy,seed} of w.flags){
  const [x,y,z]=p;
  let n=22,m=8;
  const point=(u,v)=>[x+width*u,y-h*(1-v)+.042*width*sin(3*u+seed)*u,z-width*.138*u];
  for(let j=0;j<m;j++)for(let i=0;i<n;i++){
   let a=i/n,b=(i+1)/n,c=j/m,d=(j+1)/m;
   g.quad(point(a,c),point(b,c),point(b,d),point(a,d),0xffffff,enemy?M.enemy:M.banner,[[a,c],[b,c],[b,d],[a,d]]);
   for(let k=0;k<4;k++)shape.push(seed,width,0,0);
  }
 }
 const geo=g.geometry();geo.setAttribute('silk',new T.Float32BufferAttribute(shape,4));
 pipe.addSolid(geo,{SILK:1});
}
