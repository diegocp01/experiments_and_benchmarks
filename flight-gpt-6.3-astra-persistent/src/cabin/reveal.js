import * as T from 'three';
import {rng} from '../util.js';

// Matte ABS. A fine orange peel interrupts the clear coat. A few larger
// crescent scratches have matching lips of polished plastic.
export function linerFinish(original){
  const m=original.clone(),random=rng(755128);
  const w=512,mask=w-1,n=w*w;
  const pixels=new Uint8Array(4*n);
  for(let i=0;i<n;i++){
    const v=231+11*(random()+random()-1)+16*(random()-.5);
    pixels[i*4]=pixels[i*4+1]=pixels[i*4+2]=v;
    pixels[i*4+3]=255;
  }
  for(let k=0;k<72;k++){
    let x=w*random(),y=w*random(),a=6.283*random();
    const bend=(random()-.5)*.022,len=5+random()**2*49,wear=9+random()**2*49;
    for(let j=0;j<len;j++){
      const idx=(Math.round(x)&mask)+(Math.round(y)&mask)*w;
      const rim=((idx+w)&(n-1))*4;
      const value=wear*Math.sin(Math.PI*j/len)*(.76+.24*random());
      for(let c=0;c<3;c++){
        const d=idx*4+c;
        pixels[d]=Math.max(0,pixels[d]-value);
        pixels[rim+c]=Math.min(255,pixels[rim+c]+value*.34);
      }
      x+=Math.cos(a);y+=Math.sin(a);a+=bend;
    }
  }
  const skin=new T.DataTexture(pixels,w,w,T.RGBAFormat);
  skin.wrapS=skin.wrapT=T.RepeatWrapping;
  skin.minFilter=T.LinearMipmapLinearFilter;skin.magFilter=T.LinearFilter;skin.anisotropy=4;
  skin.repeat.set(1.64,1.64);skin.generateMipmaps=true;skin.needsUpdate=true;
  m.map=m.bumpMap=m.roughnessMap=skin;
  m.color.multiplyScalar(1.095);
  m.bumpScale=.000163;m.roughness=.615;
  return m;
}
// The pressure window is 35 cm across. A few millimetres are legible
// here, especially when looking up at the handle from the window seat.
const mm=.001;
export function shadePull(p,m) {
  // Slide runs in the dark slot between inner and outer reveals. Let the
  // edges run into the housing, so no gap opens on a grazing sight line.
  const blade=[
    [1831,899,.45],[1831,887,.87],[1831,871,.9],[1830,867,.59],
    [1828,866,.58],[1827,864.6,1.09],[1827,862.6,1.05],[1828,861.7,1],
    [1834.5,861.7,1],[1835,862.4,.74],[1835,892,.52]
  ];
  const stations=[-163,-139,-113,-90,-69,-49,-43,-36,-30,-15,0,15,30,36,43,49,69,90,113,139,163];
  let across=0;
  p.grid(m.mould,0xd8d4cd,blade.map(([x,y,ao],i)=>{
    if(i)across+=Math.hypot(x-blade[i-1][0],y-blade[i-1][1]);
    return stations.map(z=>{
      const v=Math.abs(z),arch=Math.min(7.8,.00059*v*v);
      const shadow=Math.min(1,.62+.36*Math.max(0,(v-38)/11));
      return [-x*mm,(y+arch)*mm,z*mm,ao*shadow*(1-.4*Math.pow(v/163,3)),z*.0075,across*.0075];
    });
  }));
  // A scooped lip, the rounded upper edge and the little undercut where
  // the pad of a finger goes. Scale it down smoothly into the end caps.
  const lip=[
    [1831.5,885,.43],[1829.2,884.7,.84],[1828,883.3,1.06],
    [1827.6,881,.78],[1827.2,878,.465],[1826.4,876.9,.48],
    [1824.7,876.1,.56],[1816,876.15,.85],[1813.8,876.7,.97],
    [1812.9,877.9,1.03],[1812.3,879.2,1],[1811.2,879.65,1.02],
    [1808.3,879.6,1.08],[1806.9,878.5,1.07],[1806.35,876.8,1.02],
    [1806.28,874.6,.98],[1806.7,871,.98],[1807.6,869.3,.98],
    [1809.4,868.5,.97],[1823.3,867.6,.795],[1825.2,866.7,.84],
    [1826.6,865.1,.89],[1827.2,863.2,.79],[1828.5,862.8,.69],[1832,865,.64]
  ];
  const sweep=[[-46,0],[-45,.29],[-43.8,.55],[-42.7,.76],[-41,.908],[-39,.972],
    [-36,1],[-28,1],[-18,1],[0,1],[18,1],[28,1],[36,1],[39,.972],
    [41,.908],[42.7,.76],[43.8,.55],[45,.29],[46,0]];
  let dist=0;
  p.grid(m.mould,0xe1dfd5,lip.map(([x,y,ao],i)=>{
    if(i)dist+=Math.hypot(lip[i-1][0]-x,lip[i-1][1]-y);
    return sweep.map(([z,f])=>[
      mm*(f*(1832-x)-1832),mm*(874+f*(y-874)+z*z*.00054),z*mm,
      ao*(.47+.53*f),(z+Math.sign(z)*(1-f)*8)*.006,((dist-34)*f+34)*.006
    ]);
  }));
  // Fine castellations on the thumb shelf.
  for(let j=-14;j<=14;j++){
    const z=j*2.45;
    p.box(m.mould,0xd9d8cf,-1.82,(876.22+z*z*.00054)*mm,z*mm,.0098,.00096,.00114,.0004,0,0,0,.067,.012);
  }
  // Two debossed chevrons. Form them from bevels, to respond to the
  // changing window light without adding lettering to the frame.
  for(const side of [-1,1])for(const level of [0,2.43]){
    const rows=[[0,.86],[.15,.55],[.46,.58],[.62,1.13],[.76,1.04]].map(([v,shade],i)=>
      [0,1.12,3.9,4.85].map(z=>{
        const h=871+z*.36+v+level;
        const x=1806.273+Math.max(0,874.9-h)*.136;
        return [mm*(-x+(i===1||i===2?.18:.11)),mm*h,mm*z*side,shade,mm*z*6,mm*h*6];
      }));
    p.grid(m.mould,0xd1cec4,rows);
  }
}
