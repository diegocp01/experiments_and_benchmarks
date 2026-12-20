import * as T from 'three';
import { bird } from '../aircraft/finish.js';

// The two rails are each one edge of a line of thread. Step in physical
// distance along the cloth, carrying the stitch spacing across corners.
export function runStitch(parts,mat,tint,left,right,pitch=.0045,reverse=false){
  const path=[0];
  for(let j=1;j<left.length;j++) {
    const a=left[j-1],b=left[j];
    path.push(path[j-1]+Math.hypot(a[0]-b[0],a[1]-b[1],a[2]-b[2]));
  }
  const arc=path.at(-1),steps=Math.max(1,Math.round(arc/pitch));
  let index=0;
  function sample(points,t) {
    while(index<path.length-2&&path[index+1]<t)index++;
    const a=points[index],b=points[index+1],w=(t-path[index])/Math.max(1e-8,path[index+1]-path[index]);
    return [a[0]+(b[0]-a[0])*w,a[1]+(b[1]-a[1])*w,a[2]+(b[2]-a[2])*w];
  }
  for(let j=0;j<steps;j++){
    const t=arc*(j+.11)/steps,u=arc*(j+.79)/steps;
    const a=sample(left,t),b=sample(right,t),c=sample(left,u),d=sample(right,u);
    parts.grid(mat,tint,[[a,c],[b,d]],reverse);
  }
}

// Reproduce the two stitched junctions where the top and side panels meet
// on the back of the seat. The visible edge follows the actual fillet.
export function seatPiping(parts,m) {
  const path=[],radius=.033,w=.449/2-radius,h=.826/2-radius;
  const tilt=.136,cos=Math.cos(tilt),sin=Math.sin(tilt);
  for(const sign of [-1,1]){
    if(sign<0)path.push([-w,-.184,-1,0],[-w,.248,-1,0]);
    for(let j=0;j<=5;j++){
      const theta=(sign>0?j:5-j)*Math.PI/10;
      path.push([sign*w,h,sign*Math.sin(theta),Math.cos(theta)]);
    }
    if(sign>0)path.push([w,.248,1,0],[w,-.184,1,0]);
  }
  function line(angle,height,shade=1){
    return path.map(([x,y,u,v])=>{
      const a=(radius+height)*Math.sin(angle),q=y+a*v;
      const z=.0025+(radius+height)*Math.cos(angle);
      return [x+a*u,.348+q*cos-z*sin,.139+q*sin+z*cos,shade];
    });
  }
  const welt=[
    [.656,.00011,.53],[.713,.00034,.7],[.768,.00131,1.13],
    [.809,.00135,1.18],[.865,.00041,.68],[.94,.00017,.51]
  ];
  parts.grid(m.leather,0x30415c,welt.map(v=>line(...v)));
  for(const t of [.596,.991]){
    runStitch(parts,m.leather,0x77849a,line(t-.009,.00023),line(t+.009,.00022),.0048);
  }
}

// A shallow heat stamp in the headrest hide. The same wing inlay appears
// on the cabin bulkhead. Blur a pressure mask and take its height gradient.
let stampMap;
export function impression(){
  if(stampMap)return stampMap;
  const w=288,h=160;
  const canvas=document.createElement('canvas');
  canvas.width=w;canvas.height=h;
  const c=canvas.getContext('2d');
  bird(c,w/2,h*.545,w*.825);
  const pixels=c.getImageData(0,0,w,h).data;
  const pressure=new Float32Array(w*h),tmp=new Float32Array(w*h);
  for(let i=0;i<pressure.length;i++)pressure[i]=(pixels[i*4+3]||0)/255;
  const blur=(input,output,s)=>{
    for(let i=s*2;i<pressure.length-s*2;i++)
      output[i]=(input[i-s*2]+4*input[i-s]+6*input[i]+4*input[i+s]+input[i+s*2])/16;
  };
  for(let k=0;k<3;k++){blur(pressure,tmp,1);blur(tmp,pressure,w)}
  const data=new Uint8Array(4*w*h);
  for(let i=0;i<pressure.length;i++){
    const a=i*4,x=pressure[i+1]-pressure[i-1]||0,y=pressure[i+w]-pressure[i-w]||0;
    data[a]=Math.round(128-x*198);
    data[a+1]=Math.round(128-y*198);
    data[a+2]=Math.round(255-52*pressure[i]-108*Math.hypot(x,y));
    data[a+3]=255;
  }
  const map=stampMap=new T.DataTexture(data,w,h);
  map.flipY=true;map.minFilter=T.LinearMipmapLinearFilter;
  map.magFilter=T.LinearFilter;map.generateMipmaps=true;map.needsUpdate=true;
  return map;
}
