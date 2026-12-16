import * as T from 'three';
import {sunDir} from './atmosphere.js';
// Composite static cast shadows at 0.7 m per texel. Soft silhouettes from
// low sunlight ground the thousands of distant props without burdening the
// dynamic contact pass. Red is ambient occlusion, green is direct shade.
export function landShadows(){
 const sheet=document.createElement('canvas');
 sheet.width=3584;sheet.height=2304;
 const c=sheet.getContext('2d',{alpha:false});
 c.fillStyle='#fff';c.fillRect(0,0,sheet.width,sheet.height);
 c.translate(sheet.width*.5,sheet.height*.5);c.scale(1.4,1.4);
 const sx=-sunDir.x/sunDir.y,sz=-sunDir.z/sunDir.y;
 const shape=(points,color)=>{
   c.fillStyle=color;c.beginPath();c.moveTo(points[0],points[1]);
   for(let i=2;i<points.length;i+=2)c.lineTo(points[i],points[i+1]);
   c.closePath();c.fill();
 };
 const rect=(x,z,w,d,col)=>{c.fillStyle=col;c.fillRect(x-w*.5,z-d*.5,w,d)};
 const oval=(x,z,w,d,a,col)=>{
   c.fillStyle=col;c.beginPath();c.ellipse(x,z,w,d,a,0,Math.PI*2);c.fill();
 };
 function structure(x,z,w,d,h){
   const a=x-w/2,b=x+w/2,k=z-d/2,l=z+d/2,tx=sx*h,tz=sz*h;
   shape([a,k,b,k,b+tx,k+tz,b+tx,l+tz,a+tx,l+tz,a,l],'#ff09ff');
   rect(x,z,w+3.9,d+3.9,'#3d006583');
   rect(x,z,w+.96,d+.92,'#390056b6');
 }
 const r=Math.atan2(sz,sx);
 function canopy(x,z,h,w,scrub=0){
   if(Math.abs(x)>1268||Math.abs(z)>800)return;
   const length=h*(scrub?.56:.49);
   oval(x+sx*length,z+sz*length,w*.34,h*2.64,r-Math.PI/2,'#ff11efb1');
   oval(x,z,w*.54,w*.44,r,'#1d003596');
 }
 function column(x,z,h,w){
    const dx=sx*h,dz=sz*h;
    shape([x-w,z,x+w,z,x+dx+w,z+dz,x+dx-w,z+dz],'#ff27fcdc');
    oval(x,z,w*2.72,w*2.53,0,'#210030a3');
 }
 return {structure,canopy,column,bake(){
    const tex=new T.CanvasTexture(sheet);
    tex.flipY=false;tex.anisotropy=4;
    return tex;
 }};
}
