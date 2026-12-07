import * as T from './vendor/three.module.js';

export const TAU = Math.PI * 2;
export const group = (parent, x=0, y=0, z=0) => {
  const node = new T.Group();
  node.position.set(x,y,z);
  parent.add(node);
  return node;
};
export const mat = (color, roughness=.65, metalness=.06, extra={}) =>
  new T.MeshStandardMaterial({color,roughness,metalness,...extra});
export const lit = (color, strength=1) =>
  new T.MeshBasicMaterial({color:new T.Color(color).multiplyScalar(strength)});
const cube = new T.BoxGeometry();
const tubes = new Map();
export function mesh(parent, geo, material, x,y,z) {
  const o=new T.Mesh(geo,material);
  o.position.set(x,y,z);o.castShadow=!material.transparent;o.receiveShadow=true;
  parent.add(o);return o;
}
export function box(parent, x,y,z,w,h,d,m) {
  const o=mesh(parent,cube,m,x,y,z);o.scale.set(w,h,d);return o;
}
export function cyl(parent,x,y,z,r,h,m,n=16) {
  if(!tubes.has(n)) tubes.set(n,new T.CylinderGeometry(1,1,1,n));
  const o=mesh(parent,tubes.get(n),m,x,y,z);o.scale.set(r,h,r);return o;
}
const up=new T.Vector3(0,1,0);
export function rod(parent, a,b,r,m,n=8) {
  const p=new T.Vector3(...a),q=new T.Vector3(...b),v=q.clone().sub(p);
  const center=p.lerp(q,.5),o=cyl(parent,center.x,center.y,center.z,r,v.length(),m,n);
  o.quaternion.setFromUnitVectors(up,v.normalize());return o;
}
export function tube(parent, coords,r,material) {
  const c=new T.CatmullRomCurve3(coords.map(p=>new T.Vector3(...p)),false,'centripetal');
  return mesh(parent,new T.TubeGeometry(c,Math.max(8,coords.length*4),r,7,false),material,0,0,0);
}
export function rng(seed=317) {
  return () => {seed=(Math.imul(1664525,seed)+1013904223)>>>0;return seed/4294967296;};
}
export function texture(w,h,draw) {
  const c=document.createElement('canvas');c.width=w;c.height=h;
  draw(c.getContext('2d'),w,h);
  const tex=new T.CanvasTexture(c);tex.colorSpace=T.SRGBColorSpace;tex.anisotropy=8;return tex;
}
// Mineral grain, fine pitting, and larger mottled stains all come from a seeded noise field.
export function mineral(base,seed=3,grain=10) {
  const rand=rng(seed);
  const tex=texture(256,256,(ctx,w,h)=>{
    const img=ctx.createImageData(w,h);
    const fields=[4,12,32].map(n=>({n,values:Array.from({length:n*n},()=>rand()-.5)}));
    function smooth(f,x,y) {
      const a=x*f.n/w,b=y*f.n/h,i=Math.floor(a),j=Math.floor(b);
      let u=a-i,v=b-j;u=u*u*(3-2*u);v=v*v*(3-2*v);
      const get=(i,j)=>f.values[(j%f.n)*f.n+i%f.n];
      return (get(i,j)*(1-u)+get(i+1,j)*u)*(1-v)+(get(i,j+1)*(1-u)+get(i+1,j+1)*u)*v;
    }
    for(let y=0;y<h;y++)for(let x=0;x<w;x++){
      const q=(rand()-.5)*grain+smooth(fields[0],x,y)*grain*1.4+smooth(fields[1],x,y)*grain*.8+smooth(fields[2],x,y)*grain*.45,i=(x+y*w)*4;
      for(let k=0;k<3;k++)img.data[i+k]=base[k]+q;
      img.data[i+3]=255;
    }ctx.putImageData(img,0,0);
  });
  tex.wrapS=tex.wrapT=T.RepeatWrapping;return tex;
}
export function panel(parent,x,y,z,w,h,tex,turn=0,brightness=1) {
  const m=new T.MeshBasicMaterial({map:tex,color:new T.Color().setScalar(brightness),transparent:true,depthWrite:false});
  const o=mesh(parent,new T.PlaneGeometry(w,h),m,x,y,z);o.rotation.y=turn;o.castShadow=false;return o;
}
export function lettering(text,fg,bg,sz=66,weight=600,align='center'){
  const w=1024,h=160;
  return texture(w,h,(c)=>{
    if(bg){c.fillStyle=bg;c.fillRect(0,0,w,h);}
    c.font=weight+' '+sz+'px Helvetica Neue, Arial, sans-serif';c.fillStyle=fg;c.textBaseline='middle';c.textAlign=align;
    c.fillText(text,align==='center'?w/2:26,h*.52,w-36);
  });
}
export function shadowTexture() {
  return texture(96,96,(c,w,h)=>{
    const g=c.createRadialGradient(w/2,h/2,1,w/2,h/2,w/2);
    g.addColorStop(0,'rgba(0,0,0,.88)');g.addColorStop(.55,'rgba(0,0,0,.55)');g.addColorStop(1,'rgba(0,0,0,0)');
    c.fillStyle=g;c.fillRect(0,0,w,h);
  });
}
