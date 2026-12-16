import * as T from 'three';
export function rng(n) {return ()=>((n=Math.imul(1664525,n)+1013904223>>>0)/4294967296)}
export const clamp=(x,a=0,b=1)=>Math.min(b,Math.max(a,x));
export const smooth=(a,b,x)=>{let f=clamp((x-a)/(b-a));return f*f*(3-2*f)};
export const bell=(x,w)=>Math.exp(-(x*x)/(w*w));
export const mix=(a,b,t)=>a+(b-a)*t;
export const v3=(...args)=>new T.Vector3(...args);
export {seconds,pass,flight} from './flight.js';
export const placements=[
 [-16.1,0,34.3,9],[-14.4,0,34.1,6],[-10,0,34.4,4],[-9,0,34.3,2],
 [-5,0,34.3,7],[-3.3,0,34.72,0],[-2.35,0,34,1],
 [2.75,0,34.15,5],[3.7,0,34.53,3],[6.7,0,34.4,8],[9.9,0,34.35,2],[11.1,0,34.2,10],[16,0,34.5,0],
 [101.15,0,2.45,4],[100.85,0,-2.75,8],[100.24,0,-4.52,1],[97.6,0,4.63,6],[98.91,0,6.18,7]
];
export function canvasMap(w,h,draw) {
 const c=document.createElement('canvas');c.width=w;c.height=h;
 draw(c.getContext('2d'),w,h);
 const tex=new T.CanvasTexture(c);tex.colorSpace=T.SRGBColorSpace;return tex;
}
export function mesh(geo,mat,parent,x=0,y=0,z=0){
 const obj=new T.Mesh(geo,mat);obj.position.set(x,y,z);parent.add(obj);return obj
}
export const glNoise=`
float hash21(vec2 v){
 vec3 p=fract(vec3(v.xyx)*vec3(.1031,.103,.0973));p+=dot(p,p.yzx+33.33);return fract((p.x+p.y)*p.z);
}
float noise(vec2 v){
 vec2 f=fract(v);f=f*f*(3.-2.*f);vec2 p=floor(v);
 return mix(mix(hash21(p),hash21(p+vec2(1,0)),f.x),mix(hash21(p+vec2(0,1)),hash21(p+vec2(1)),f.x),f.y);
}
float fbm(vec2 p){return .53*noise(p)+.27*noise(p*2.13+44.)+.136*noise(p*4.7)+.064*noise(p*9.75);}
`;
