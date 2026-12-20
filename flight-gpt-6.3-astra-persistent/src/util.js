import * as T from 'three';
export const pi=Math.PI, rad=pi/180, sat=x=>Math.min(1,Math.max(0,x)),mix=(a,b,t)=>a+(b-a)*t;
export function smooth(a,b,x){x=sat((x-a)/(b-a));return x*x*(3-2*x)}
export function rng(seed=18388){return ()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296)}
export function mat(color,roughness=.68,metalness=.04,extra){return new T.MeshStandardMaterial({color,roughness,metalness,...extra})}
export function mesh(parent,geo,m,x=0,y=0,z=0,shadow=true){
  const obj=new T.Mesh(geo,m);obj.position.set(x,y,z);obj.castShadow=obj.receiveShadow=shadow;parent.add(obj);return obj;
}
const cube=new T.BoxGeometry();
export function box(parent,m,x,y,z,w,h,d,shadow=true){const o=mesh(parent,cube,m,x,y,z,shadow);o.scale.set(w,h,d);return o}
export function canvasMap(w,h,paint){
  let c=document.createElement('canvas'); c.width=w;c.height=h;
  paint(c.getContext('2d'),c);
  const t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;t.anisotropy=8;return t;
}
export const shaderEnd=`
#include <tonemapping_fragment>
#include <colorspace_fragment>
`;
export const worldVertex=`
varying vec3 vWorld;
#include <common>
#include <logdepthbuf_pars_vertex>
void main(){
  vWorld = (modelMatrix*vec4(position,1.)).xyz;
  gl_Position = projectionMatrix*viewMatrix*vec4(vWorld,1.);
  #include <logdepthbuf_vertex>
}
`;
export const sunDir=new T.Vector3(-.925,.0704,.366).normalize();
