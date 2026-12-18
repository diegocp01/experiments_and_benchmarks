import * as T from '../vendor/three.module.min.js';
import {M,MeshWriter} from './mesh.js';
import {random,clamp,mod,tint} from './math.js';
import {binary} from './library.js';

// Row follows a single simulated particle. The three widths share an atlas,
// wrapping in time. No state from an earlier camera or playback is needed.
const X=26,Y=16,S=X+1,particles=S*(Y+1),frames=720;
export async function fabricMotion(){
 const a=new Uint8Array(await binary('silk.bin.gz')),stride=frames*particles*3;
 if(a.length!==6*stride)throw Error('Incomplete fabric cache');
 const out=new Int16Array(stride*4);
 for(let channel=0;channel<3;channel++){
  const start=channel*stride;
  for(let j=0;j<stride;j+=frames){
   let v=0;
   for(let f=0;f<frames;f++){
    let i=start+j+f;
    v=(v+a[i]+(a[i+stride*3]<<8))&65535;
    out[(j+f)*4+channel]=v;
   }
  }
 }
 const tex=new T.DataTexture(out,frames,particles*3,T.RGBAIntegerFormat,T.ShortType);
 tex.needsUpdate=true;return tex;
}
export function flags(w,pipe) {
 const g=new MeshWriter(),shape=[];
 for(const {p,width,enemy,seed} of w.flags){
  const [x,y,z]=p,r=random(Math.floor(seed*182517.61));
  const clip=width<2.72?0:width<4.79?1:2;
  const phase=mod(.031*seed-.077*x+.021*z+.041*y,20);
  const dye=tint(0xffede0,r(.849,1.004));
  const rips=Array.from({length:3},()=>[r.int(1,Y-1),r(.032,enemy?.169:.113)]);
  const start=g.count;
  for(let j=0;j<=Y;j++){
   let tear=r(.001,.051);
   for(let [line,q] of rips)tear+=Math.max(0,1.-Math.abs(line-j)*.738)*q;
   const loose=clamp(tear,.005,.223);
   for(let i=0;i<=X;i++){
    const u=i/X;
    const end=u-loose*u**4;
    const v=j/Y+(j===0?r(.0,.018):j===Y?-r(.0,.019):0)*u;
    const index=j*S+i;
    g.vertex(p,[0,0,1],[end,v],dye,enemy?M.enemy:M.banner);
    shape.push(phase,width,clip*particles,index);
    if(i<X&&j<Y){
     const n=start+index;
     g.indices.push(n,n+1,n+S+1,n,n+S+1,n+S);
    }
   }
  }
 }
 const geo=g.geometry();geo.setAttribute('silk',new T.Float32BufferAttribute(shape,4));
 geo.boundingSphere.radius+=7;geo.boundingBox.expandByScalar(7);
 pipe.addSolid(geo,{SILK:1});
}
export const wave=`
#ifdef SILK
in vec4 silk;
uniform highp isampler2D flying;
vec3 cloth(int particle,ivec2 frames,float amount){
 int k=particle+int(silk.z);
 vec3 a=vec3(texelFetch(flying,ivec2(frames.x,k),0).xyz);
 vec3 b=vec3(texelFetch(flying,ivec2(frames.y,k),0).xyz);
 return mix(a,b,amount)*(1./16384.);
}
void flutter(inout vec3 p,inout vec3 N){
 float sampleTime=mod(time+silk.x,20.)*36.;
 int f=int(sampleTime)%720;
 ivec2 frames=ivec2(f,(f+1)%720);
 float alpha=fract(sampleTime);
 vec2 patchUV=uv*vec2(26.,16.);
 int x=int(floor(patchUV.x));
 int y=int(silk.w)/27;
 int n=y*27+x;
 vec3 q=cloth(n,frames,alpha);
 vec3 a=cloth(x>0?n-1:n,frames,alpha);
 vec3 b=cloth(x<26?n+1:n,frames,alpha);
 vec3 c=cloth(y>0?n-27:n,frames,alpha);
 vec3 d=cloth(y<16?n+27:n,frames,alpha);
 N=normalize(cross(b-a,d-c));
 vec3 bitangent=(d-c)*(y==0||y==16?1.:.5);
 p+=silk.y*(mix(q,b,fract(patchUV.x))+bitangent*(patchUV.y-float(y)));
 p+=N*(.0041*uv.x*silk.y*sin(21.*uv.y+time*5.3407075+silk.x));
}
#endif
`;

// Use identical holes in the depth and colour passes. The longer tears
// are in the mesh itself. Pulled threads and pinholes follow the weave.
export const distressed=`
#ifdef SILK
float unresolvedEdge(vec2 st){
 vec4 fibre=texture(relief,vec3(st*vec2(.981,4.367),9.));
 vec4 nap=texture(relief,vec3(st*vec2(3.12,17.637)+fibre.rg*.19,9.));
 float liable=smoothstep(.45,.999,st.x);
 float hem=min(st.y,1.-st.y);
 float cut=(.019+.031*liable)*(.237+.75*fibre.b+.613*(nap.g-.5));
 float split=smoothstep(.759,.91,fibre.b+.21*(nap.r-.5));
 float intact=min(hem-cut,1.-st.x-cut*2.34-.144*split);
 float distress=1.-smoothstep(.071,.13,hem);
 float thread=mix(.83,1.,step(.111,fract(st.y*91.)));
 float moth=.939-(.58*fibre.b+.46*nap.b+.09*liable+.061*distress);
 return min(intact+.013*(1.-thread),moth);
}
#endif
`;
