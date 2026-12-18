import {smooth,phase,mod,sin} from './math.js';

// Periodic wind and rain envelopes are shared by the camera and soundtrack.
export function rainfall(t){
 t=mod(t,80);
 const grow=.079+.196*smooth(6,16.5,t)+.171*smooth(35,48,t)+.487*smooth(49,65,t);
 return (grow-.854*smooth(69,79,t))*(.917+.046*sin(phase(t,7))+.037*sin(phase(t,13)+.41));
}
export const drift=[.278,-.109];
export const stormSpan=192;

// Project static triangles parallel to the falling water. Every incoming
// line has an invariant horizontal coordinate q = xz + drift * height.
// The highest receiver in q-space is where that drop must break up.
export function stormMap(world,n=1536,depth=false){
 const h=new Float32Array(n*n).fill(-16);
 const k=n/(depth?92.16:stormSpan);
 const [wx,wz]=depth?[0,0]:drift;
 const ignore=new Set([11,12,17,29,45,53,54]);
 function raster(g){
  const p=g.attributes.position.array,m=g.attributes.pigment?.array;
  const idx=g.index.array;
  const bb=g.boundingBox;
  if(bb&&(bb.min.x>128||bb.max.x< -128||bb.min.z>113||bb.max.z< -113||bb.max.y<-(depth?3:.1)||depth&&bb.min.y>.381))return;
  for(let j=0;j<idx.length;j+=3){
   if(m&&ignore.has(m[idx[j]*4+3]))continue;
   const a=idx[j]*3,b=idx[j+1]*3,c=idx[j+2]*3;
   const y=p[a+1],h1=p[b+1]-y,h2=p[c+1]-y;
   if(depth&&y>.381&&p[b+1]>.381&&p[c+1]>.381)continue;
   const x=(p[a]+wx*y)*k+n*.5-.5,z=(p[a+2]+wz*y)*k+n*.5-.5;
   const u=k*(p[b]-p[a]+wx*h1),v=k*(p[b+2]-p[a+2]+wz*h1);
   const s=k*(p[c]-p[a]+wx*h2),t=k*(p[c+2]-p[a+2]+wz*h2);
   const det=u*t-v*s;if(Math.abs(det)<.0001)continue;
   const left=Math.max(0,Math.ceil(x+Math.min(0,u,s))),right=Math.min(n-1,Math.floor(x+Math.max(0,u,s)));
   if(left>right)continue;
   const near=Math.max(0,Math.ceil(z+Math.min(0,v,t))),far=Math.min(n-1,Math.floor(z+Math.max(0,v,t)));
   const inv=1/det;
   for(let Z=near;Z<=far;Z++){
    for(let X=left;X<=right;X++){
     let f=((X-x)*t-(Z-z)*s)*inv,g=((Z-z)*u-(X-x)*v)*inv;
     if(f<-.0001||g<-.0001||f+g>1.0001)continue;
     let i=Z*n+X;
     const level=y+f*h1+g*h2;
     if(!depth||level<=.381)h[i]=Math.max(h[i],level);
    }
   }
  }
 }
 // Deep tunnel ceilings are structural meshes. A thin layer of riverbed
 // and silt buries them below the splash and refraction pass.
 for(const g of world.static)if(!depth||g.userData.area!=='under the moat')raster(g);
 for(const g of world.districts||[])raster(g);
 if(!depth)raster(world.water);
 return h;
}

// Each impact expands into a short concentric packet. The ring is confined
// to its cell, so no lines appear at the boundary even at a grazing view.
export const dropNormals=`
uniform float rainAmount;
vec3 rings(vec2 q,float s,float phase){
 vec2 p=q*s;
 vec2 cell=floor(p),f=fract(p);
 vec3 rand=fract(vec3(cell.xyx+phase)*vec3(.1081,.1427,.0973));
 rand+=dot(rand,rand.yzx+23.39);
 rand=fract((rand.xxy+rand.yzz)*rand.zyx);
 float cycle=fract(time*(.6125+.0125*floor(rand.z*14.))+rand.y*15.37);
 float age=cycle*2.41;
 vec2 delta=f-vec2(.5)-.246*(rand.xz-.5);
 float distance=length(delta);
 float signedR=distance-.343*age;
 float weight=smoothstep(.0,.061,age)*(1.-smoothstep(.364,1.,age))*(1.-smoothstep(.316,.371,distance));
 weight*=smoothstep(rand.y-.096,rand.y+.083,.112+rainAmount*.786);
 float ridge=sin(signedR*124.)*exp(-abs(signedR+.014)*27.)*weight;
 return vec3(delta*ridge/(distance+.001),max(0.,ridge));
}
`;

