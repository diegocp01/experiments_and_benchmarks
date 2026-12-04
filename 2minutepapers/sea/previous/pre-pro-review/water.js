import * as THREE from 'three';
import {L,W,HMEAN,SUN,NOISE_GLSL,random} from './shore.js';

const G=7.2,DT=1/330,MAX_STEPS=8;

// Depth-averaged shallow water: HLL fluxes with hydrostatic reconstruction, so waves steepen into
// real bores, wet and dry the beach, and reflect off the rocks and posts stamped into the bed.
const SIM=`
uniform sampler2D uState,uBed;uniform vec2 uDxy;uniform ivec2 uN;uniform float uDt,uG,uEta,uTime;varying vec2 vUv;
const float EPS=.002;
vec3 flux(float hl,float ul,float vl,float hr,float ur,float vr){
 if(hl<EPS&&hr<EPS)return vec3(0.);
 float cl=sqrt(uG*hl),cr=sqrt(uG*hr),us=.5*(ul+ur)+cl-cr,cs=.5*(cl+cr)+.25*(ul-ur);
 float sl=hl<EPS?ur-2.*cr:min(ul-cl,us-cs),sr=hr<EPS?ul+2.*cl:max(ur+cr,us+cs);
 vec2 fl=vec2(hl*ul,hl*ul*ul+.5*uG*hl*hl),fr=vec2(hr*ur,hr*ur*ur+.5*uG*hr*hr),f;
 if(sl>=0.)f=fl;else if(sr<=0.)f=fr;else f=(sr*fl-sl*fr+sl*sr*(vec2(hr,hr*ur)-vec2(hl,hl*ul)))/(sr-sl);
 return vec3(f,f.x>0.?f.x*vl:f.x*vr);
}
void cell(ivec2 c,out float h,out vec2 v,out float b){
 ivec2 k=clamp(c,ivec2(0),uN-1);vec4 s=texelFetch(uState,k,0);h=s.x;b=texelFetch(uBed,k,0).x;
 v=h>EPS?s.yz/h:vec2(0.);
 if(c.x!=k.x)v.x=-v.x;if(c.y!=k.y)v.y=-v.y;
}
void main(){
 ivec2 c=ivec2(gl_FragCoord.xy);float hC,bC,hE,bE,hW,bW,hN,bN,hS,bS;vec2 vC,vE,vW,vN,vS;
 cell(c,hC,vC,bC);cell(c+ivec2(1,0),hE,vE,bE);cell(c-ivec2(1,0),hW,vW,bW);cell(c+ivec2(0,1),hN,vN,bN);cell(c-ivec2(0,1),hS,vS,bS);
 float bf=max(bC,bE),hl=max(0.,hC+bC-bf),hr=max(0.,hE+bE-bf);
 vec3 fe=flux(hl,vC.x,vC.y,hr,vE.x,vE.y);fe.y+=.5*uG*(hC*hC-hl*hl);
 bf=max(bW,bC);hl=max(0.,hW+bW-bf);hr=max(0.,hC+bC-bf);
 vec3 fw=flux(hl,vW.x,vW.y,hr,vC.x,vC.y);fw.y+=.5*uG*(hC*hC-hr*hr);
 bf=max(bC,bN);hl=max(0.,hC+bC-bf);hr=max(0.,hN+bN-bf);
 vec3 fn=flux(hl,vC.y,vC.x,hr,vN.y,vN.x);fn.y+=.5*uG*(hC*hC-hl*hl);
 bf=max(bS,bC);hl=max(0.,hS+bS-bf);hr=max(0.,hC+bC-bf);
 vec3 fs=flux(hl,vS.y,vS.x,hr,vC.y,vC.x);fs.y+=.5*uG*(hC*hC-hr*hr);
 vec4 s=texelFetch(uState,c,0);
 s.x-=uDt/uDxy.x*(fe.x-fw.x)+uDt/uDxy.y*(fn.x-fs.x);
 s.y-=uDt/uDxy.x*(fe.y-fw.y)+uDt/uDxy.y*(fn.z-fs.z);
 s.z-=uDt/uDxy.x*(fe.z-fw.z)+uDt/uDxy.y*(fn.y-fs.y);
 s.x=max(s.x,0.);
 if(s.x<EPS){s.yz=vec2(0.);}else{
  vec2 v=s.yz/s.x;float sp=length(v);
  v/=1.+uDt*uG*.0011*sp/pow(max(s.x,.02),1.333);
  if(sp>8.5)v*=8.5/sp;
  s.yz=v*s.x;
 }
 // Wave maker: relax the first metres toward the incoming swell.
 float x=(float(c.x)+.5)*uDxy.x,y=(float(c.y)+.5)*uDxy.y;
 if(x<2.){
  float eta=uEta+.05*sin(y*.7+uTime*.43)+.035*sin(y*1.9-uTime*.7);
  float h=max(eta-bC,0.),amp=eta-${HMEAN.toFixed(2)};
  vec3 target=vec3(h,h*amp*sqrt(uG/max(${HMEAN.toFixed(2)}-bC,.5)),0.);
  s.xyz=mix(s.xyz,target,.09*(1.-x/2.)*(1.-x/2.));
 }
 gl_FragColor=s;
}`;

// Foam is transported semi-Lagrangian once per frame: R foam, G wetness, B spray energy.
const FOAM=`
uniform sampler2D uState,uBed,uPrev;uniform vec2 uTexel,uWorld;uniform float uDt;varying vec2 vUv;
float etaAt(vec2 p){vec4 s=texture2D(uState,p);return s.x+texture2D(uBed,p).x;}
vec2 velAt(vec2 p){vec4 s=texture2D(uState,p);return s.yz/max(s.x,.06);}
void main(){
 vec4 st=texture2D(uState,vUv);float h=st.x;vec2 v=st.yz/max(h,.06);
 vec4 prev=texture2D(uPrev,vUv-v*uDt/uWorld);
 vec2 d=uTexel;vec2 dx=vec2(d.x,0.),dy=vec2(0.,d.y);vec2 cell=uWorld*d;
 float ex=(etaAt(vUv+dx)-etaAt(vUv-dx))/(2.*cell.x),ey=(etaAt(vUv+dy)-etaAt(vUv-dy))/(2.*cell.y);
 float div=(velAt(vUv+dx).x-velAt(vUv-dx).x)/(2.*cell.x)+(velAt(vUv+dy).y-velAt(vUv-dy).y)/(2.*cell.y);
 float bx=(texture2D(uBed,vUv+dx*2.).x-texture2D(uBed,vUv-dx*2.).x)/(4.*cell.x),by=(texture2D(uBed,vUv+dy*2.).x-texture2D(uBed,vUv-dy*2.).x)/(4.*cell.y);
 float wetNow=smoothstep(.015,.05,h),speed=length(v),steep=length(vec2(ex,ey)),bedSlope=length(vec2(bx,by));
 float crest=smoothstep(.13,.42,steep)*smoothstep(0.,.4,-(ex*v.x+ey*v.y)/max(steep*speed,.15)+.35);
 float converge=smoothstep(.25,1.1,-div);
 float impact=smoothstep(1.1,3.,speed)*smoothstep(.55,2.4,bedSlope);
 float swash=smoothstep(.8,3.4,speed)*(1.-smoothstep(.1,.75,h));
 float maker=smoothstep(1.5,3.6,vUv.x*uWorld.x);
 float src=(crest*.72+converge*.16+impact*1.7+swash*.1)*wetNow*maker*(1.-min(prev.r,1.)*.7);
 float foam=prev.r+uDt*src;
 foam*=exp(-uDt*mix(.5,.62,smoothstep(.5,2.2,h)));
 foam*=mix(.86,1.,wetNow);
 float wet=max(prev.g*exp(-uDt*.11),wetNow);
 float energy=clamp(impact*.9+crest*.08,0.,1.)*wetNow*maker;
 gl_FragColor=vec4(min(foam,1.25),wet,energy,1.);
}`;

// Two staggered coordinate fields carried by the flow, so foam texture moves and stretches with the water.
const FLOW=`
uniform sampler2D uState,uPrev;uniform vec2 uWorld,uReset;uniform float uDt;varying vec2 vUv;
void main(){
 vec4 st=texture2D(uState,vUv);vec2 v=st.yz/max(st.x,.08);
 vec4 f=texture2D(uPrev,vUv-v*uDt/uWorld);vec2 me=vUv*uWorld;
 if(uReset.x>.5)f.xy=me;if(uReset.y>.5)f.zw=me;
 gl_FragColor=f;
}`;

const SPRAY_SIM=`
precision highp float;precision highp sampler2D;
uniform sampler2D uPos,uVel,uState,uBed,uFoamTex;uniform float uDt,uTime;
in vec2 vUv;layout(location=0) out vec4 oPos;layout(location=1) out vec4 oVel;
float hash(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
vec2 uvOf(vec3 p){return vec2((p.x+${(L/2).toFixed(2)})/${L.toFixed(2)},(${(W/2).toFixed(3)}-p.z)/${W.toFixed(3)});}
void main(){
 vec4 p=texture(uPos,vUv),v=texture(uVel,vUv);float seed=v.w;
 if(p.w<=0.){
  vec2 r=vUv*vec2(913.,717.)+fract(uTime*vec2(1.37,2.91))*411.;
  vec2 at=vec2(hash(r),hash(r+17.3));
  float e=texture(uFoamTex,at).b;
  if(hash(r+41.7)<e*e*.32+e*.03){
   vec4 st=texture(uState,at);float b=texture(uBed,at).x;vec2 fl=st.yz/max(st.x,.1);
   float a=hash(r+3.1)*6.2832,sp=hash(r+7.7),up=(.4+pow(hash(r+9.3),2.)*3.9)*(.35+e);
   p=vec4(at.x*${L.toFixed(2)}-${(L/2).toFixed(2)},b+st.x+.03,${(W/2).toFixed(3)}-at.y*${W.toFixed(3)},.45+hash(r+5.2)*1.5);
   v=vec4(fl.x*.62+cos(a)*sp*.95,up,-fl.y*.62+sin(a)*sp*.95,seed);
  }else{p=vec4(0.,-50.,0.,0.);}
 }else{
  v.y-=4.6*uDt;v.xyz*=exp(-uDt*(.45+seed*.9));
  p.xyz+=v.xyz*uDt;p.w-=uDt;
  vec2 at=uvOf(p.xyz);
  if(at.x<0.||at.x>1.||at.y<0.||at.y>1.)p.w=0.;
  else if(v.y<0.){vec4 st=texture(uState,at);if(p.y<st.x+texture(uBed,at).x-.02)p.w=0.;}
 }
 oPos=p;oVel=v;
}`;

export function buildWater(renderer,scene,bed,shared,quality){
 const {Ns,Nw}=quality;
 const hasLinear=renderer.extensions.has('OES_texture_float_linear'),hasFloat=renderer.extensions.has('EXT_color_buffer_float');
 if(!hasFloat)throw new Error('float render targets unavailable');
 const filter=hasLinear?THREE.LinearFilter:THREE.NearestFilter;
 const makeRT=(w,h,opts={})=>new THREE.WebGLRenderTarget(w,h,{type:THREE.FloatType,format:THREE.RGBAFormat,minFilter:filter,magFilter:filter,depthBuffer:false,stencilBuffer:false,wrapS:THREE.ClampToEdgeWrapping,wrapT:THREE.ClampToEdgeWrapping,...opts});

 const bedTex=new THREE.DataTexture(bed,Ns,Nw,THREE.RGBAFormat,THREE.FloatType);bedTex.minFilter=bedTex.magFilter=filter;bedTex.needsUpdate=true;

 // A tiling noise pair (R: fbm, G: cellular) drives foam lace, streaks and small ripples.
 const tile=(()=>{
  const N=512,data=new Uint8Array(N*N*4),CELLS=18,pts=[];
  for(let i=0;i<CELLS*CELLS;i++)pts.push([random(),random()]);
  const lat=[];for(const res of [8,16,32,64,128])lat.push(Float32Array.from({length:res*res},()=>random()));
  const smooth=t=>t*t*(3-2*t);
  const value=(u,v,res,grid)=>{const x=u*res,y=v*res,ix=Math.floor(x),iy=Math.floor(y),fx=smooth(x-ix),fy=smooth(y-iy);const g=(a,b)=>grid[((b+res)%res)*res+((a+res)%res)];return g(ix,iy)*(1-fx)*(1-fy)+g(ix+1,iy)*fx*(1-fy)+g(ix,iy+1)*(1-fx)*fy+g(ix+1,iy+1)*fx*fy;};
  for(let j=0;j<N;j++)for(let i=0;i<N;i++){
   const u=i/N,v=j/N;let f=0,a=.5;[8,16,32,64,128].forEach((res,k)=>{f+=value(u,v,res,lat[k])*a;a*=.52;});
   const cx=Math.floor(u*CELLS),cy=Math.floor(v*CELLS);let d=9;
   for(let b=-1;b<=1;b++)for(let c=-1;c<=1;c++){const gx=(cx+c+CELLS)%CELLS,gy=(cy+b+CELLS)%CELLS,p=pts[gy*CELLS+gx];const dx=(cx+c+p[0])/CELLS-u,dy=(cy+b+p[1])/CELLS-v;d=Math.min(d,Math.hypot(dx,dy)*CELLS);}
   const k=(j*N+i)*4;data[k]=Math.min(255,f*262);data[k+1]=Math.min(255,d*255);data[k+2]=random()*255;data[k+3]=255;
  }
  const t=new THREE.DataTexture(data,N,N,THREE.RGBAFormat);t.wrapS=t.wrapT=THREE.RepeatWrapping;t.minFilter=THREE.LinearMipmapLinearFilter;t.magFilter=THREE.LinearFilter;t.generateMipmaps=true;t.anisotropy=8;t.needsUpdate=true;return t;
 })();

 let state=[makeRT(Ns,Nw),makeRT(Ns,Nw)];
 const Fw=Math.round(Ns*1.4),Fh=Math.round(Nw*1.4);
 let foamRT=[makeRT(Fw,Fh),makeRT(Fw,Fh)],flowRT=[makeRT(Fw,Fh),makeRT(Fw,Fh)];

 const fsCam=new THREE.OrthographicCamera(-1,1,1,-1,0,1),fsScene=new THREE.Scene();
 const fsGeo=new THREE.BufferGeometry();fsGeo.setAttribute('position',new THREE.Float32BufferAttribute([-1,-1,0,3,-1,0,-1,3,0],3));fsGeo.setAttribute('uv',new THREE.Float32BufferAttribute([0,0,2,0,0,2],2));
 const fsMesh=new THREE.Mesh(fsGeo);fsMesh.frustumCulled=false;fsScene.add(fsMesh);
 const FS_VERT=`varying vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}`;
 const pass=(frag,uniforms)=>new THREE.ShaderMaterial({vertexShader:FS_VERT,fragmentShader:frag,uniforms,depthTest:false,depthWrite:false});
 const run=(material,target)=>{fsMesh.material=material;renderer.setRenderTarget(target);renderer.render(fsScene,fsCam);};

 const simMat=pass(SIM,{uState:{value:null},uBed:{value:bedTex},uDxy:{value:new THREE.Vector2(L/Ns,W/Nw)},uN:{value:new THREE.Vector2(Ns,Nw)},uDt:{value:DT},uG:{value:G},uEta:{value:HMEAN},uTime:{value:0}});
 // ivec2 uniforms must be uploaded as integers.
 simMat.fragmentShader=simMat.fragmentShader.replace('uniform ivec2 uN;','uniform vec2 uNf;').replace('void cell(','#define uN ivec2(uNf)\nvoid cell(');
 simMat.uniforms.uNf=simMat.uniforms.uN;delete simMat.uniforms.uN;
 const initMat=pass(`uniform sampler2D uBed;varying vec2 vUv;void main(){float b=texture2D(uBed,vUv).x;gl_FragColor=vec4(max(${HMEAN.toFixed(2)}-b,0.),0.,0.,1.);}`,{uBed:{value:bedTex}});
 const flowInit=pass(`uniform vec2 uWorld;varying vec2 vUv;void main(){gl_FragColor=vec4(vUv*uWorld,vUv*uWorld);}`,{uWorld:{value:new THREE.Vector2(L,W)}});
 const clearMat=pass(`void main(){gl_FragColor=vec4(0.);}`,{});
 const foamMat=pass(FOAM,{uState:{value:null},uBed:{value:bedTex},uPrev:{value:null},uTexel:{value:new THREE.Vector2(1/Ns,1/Nw)},uWorld:{value:new THREE.Vector2(L,W)},uDt:{value:1/60}});
 const flowMat=pass(FLOW,{uState:{value:null},uPrev:{value:null},uWorld:{value:new THREE.Vector2(L,W)},uReset:{value:new THREE.Vector2()},uDt:{value:1/60}});

 for(const t of state)run(initMat,t);
 for(const t of flowRT)run(flowInit,t);
 for(const t of foamRT)run(clearMat,t);

 // Spray particles live in textures too: position+life and velocity+seed.
 const P=quality.particles;
 const pRT=()=>new THREE.WebGLRenderTarget(P,P,{count:2,type:THREE.FloatType,format:THREE.RGBAFormat,minFilter:THREE.NearestFilter,magFilter:THREE.NearestFilter,depthBuffer:false});
 let particles=[pRT(),pRT()];
 const sprayInit=new THREE.ShaderMaterial({glslVersion:THREE.GLSL3,vertexShader:`out vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}`,fragmentShader:`precision highp float;in vec2 vUv;layout(location=0) out vec4 oPos;layout(location=1) out vec4 oVel;float h(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}void main(){oPos=vec4(0.,-50.,0.,0.);oVel=vec4(0.,0.,0.,h(vUv*937.));}`,depthTest:false,depthWrite:false});
 run(sprayInit,particles[0]);run(sprayInit,particles[1]);
 const sprayUniforms={uPos:{value:null},uVel:{value:null},uState:{value:null},uBed:{value:bedTex},uFoamTex:{value:null},uDt:{value:1/60},uTime:{value:0}};
 const spraySim=new THREE.ShaderMaterial({glslVersion:THREE.GLSL3,vertexShader:`out vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}`,fragmentShader:SPRAY_SIM,uniforms:sprayUniforms,depthTest:false,depthWrite:false});

 Object.assign(shared,{uState:{value:state[0].texture},uBedTex:{value:bedTex},uFlow:{value:flowRT[0].texture},uTile:{value:tile},uWeights:{value:new THREE.Vector2(1,0)},uTime:{value:0},uSimTexel:{value:new THREE.Vector2(1/Ns,1/Nw)},uWorld:{value:new THREE.Vector2(L,W)},uSun:{value:SUN.clone()}});
 shared.uFoamTex.value=foamRT[0].texture;

 const VERT_COMMON=`uniform sampler2D uState,uBedTex;uniform vec2 uSimTexel;
 // Smooths the free surface over wet neighbours only, so bores stay rounded and rocks keep clean edges.
 float heightAt(vec2 p){
  float b0=textureLod(uBedTex,p,0.).x,h0=textureLod(uState,p,0.).x,sum=0.,wsum=0.;
  if(h0<.012)return h0;
  for(int j=-1;j<=1;j++)for(int i=-1;i<=1;i++){
   vec2 q=p+vec2(float(i),float(j))*uSimTexel*1.6;float h=textureLod(uState,q,0.).x,b=textureLod(uBedTex,q,0.).x;
   float w=(2.-abs(float(i)))*(2.-abs(float(j)));
   if(h>.012&&b<b0+h0+.1){sum+=(h+b)*w;wsum+=w;}
  }
  return max(sum/max(wsum,1.)-b0,0.);
 }`;

 const surfaceMat=new THREE.ShaderMaterial({uniforms:shared,transparent:true,side:THREE.DoubleSide,
  vertexShader:VERT_COMMON+`varying vec2 vTexUv;varying vec3 vWorld;void main(){
   vTexUv=uv;float h=heightAt(uv),b=textureLod(uBedTex,uv,0.).x;
   vec3 p=position;p.y=b+h-(h<.012?.04:0.);vWorld=p;gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);}`,
  fragmentShader:NOISE_GLSL+`
  uniform sampler2D uState,uBedTex,uFoamTex,uFlow,uTile;uniform vec2 uWeights,uSimTexel,uWorld;uniform vec3 uSun;uniform float uTime;
  varying vec2 vTexUv;varying vec3 vWorld;
  float etaAt(vec2 p){return texture2D(uState,p).x+texture2D(uBedTex,p).x;}
  vec3 skyColor(vec3 r){
   float e=clamp(r.y,0.,1.);
   vec3 c=mix(S(.74,.71,.66),S(.31,.30,.28),smoothstep(0.,.55,e));
   c=mix(c,S(.92,.90,.85),exp(-pow((dot(r,normalize(vec3(.05,.42,-.9)))-1.)*5.2,2.))*.72);
   return c;
  }
  float lace(vec2 q){
   return texture2D(uTile,q*vec2(.085,.36)).r*.52+texture2D(uTile,q*vec2(.27,1.15)+.37).r*.36+texture2D(uTile,q*vec2(.9,3.1)+.71).r*.2;
  }
  void main(){
   vec4 st=texture2D(uState,vTexUv);float h=st.x;
   float alpha=smoothstep(.006,.055,h);if(alpha<.01)discard;
   vec2 d=uSimTexel*2.2,cell=uWorld*d;
   float ex=(etaAt(vTexUv+vec2(d.x,0.))-etaAt(vTexUv-vec2(d.x,0.)))/(2.*cell.x);
   float ey=(etaAt(vTexUv+vec2(0.,d.y))-etaAt(vTexUv-vec2(0.,d.y)))/(2.*cell.y);
   vec4 flow=texture2D(uFlow,vTexUv);vec2 q1=flow.xy,q2=flow.zw;
   float wa=uWeights.x,wb=uWeights.y;
   vec2 ee=vec2(.012,0.);
   float rip(vec2 q){return 0.;}
   float r0=wa*lace(q1*1.7)+wb*lace(q2*1.7);
   float rx=wa*lace(q1*1.7+ee.xy)+wb*lace(q2*1.7+ee.xy);
   float ry=wa*lace(q1*1.7+ee.yx)+wb*lace(q2*1.7+ee.yx);
   vec2 micro=vec2(rx-r0,ry-r0)/.012*.006*smoothstep(1.,4.,vWorld.x+12.);
   float dryness=smoothstep(.0,.05,h);
   vec3 n=normalize(vec3(-(ex*dryness+micro.x),1.,ey*dryness+micro.y));
   vec3 view=normalize(cameraPosition-vWorld);
   if(!gl_FrontFacing)n=-n;
   float nv=max(dot(view,n),0.);
   float fres=.02+.98*pow(1.-nv,5.);
   vec3 refl=reflect(-view,n);refl.y=abs(refl.y);
   vec3 sky=skyColor(refl);
   // Clear shallows over pale sand, ink-dark deep water: Beer-Lambert absorption.
   float bedTone=.7+.45*texture2D(uTile,vWorld.xz*.13).r;
   vec3 bedCol=S(.5,.47,.41)*bedTone;
   vec3 trans=exp(-h*vec3(2.6,1.45,1.15));
   vec3 scatter=S(.055,.095,.115)+S(.19,.32,.37)*exp(-h*1.5);
   vec3 body=bedCol*trans+scatter*(1.-trans);
   vec3 col=mix(body,sky,clamp(fres*.52,0.,1.));
   vec3 half_=normalize(uSun+view);
   col+=vec3(1.,.97,.9)*pow(max(dot(n,half_),0.),90.)*.3;
   // Foam: coverage rises through the flow-carried lace, giving stipple, streaks, then solid white.
   vec4 fm=texture2D(uFoamTex,vTexUv);
   float l1=wa*lace(q1)+wb*lace(q2);
   float sp1=wa*texture2D(uTile,q1*vec2(.12,.9)).g+wb*texture2D(uTile,q2*vec2(.12,.9)).g;
   float sp2=wa*texture2D(uTile,q1*vec2(.31,1.7)+.3).g+wb*texture2D(uTile,q2*vec2(.31,1.7)+.3).g;
   float pattern=clamp((l1-.5)*1.9+.5,0.,1.)*.55+(1.-min(sp1,sp2))*.45;
   float faceSlope=length(vec2(ex,ey))*smoothstep(1.5,4.5,vWorld.x+12.);
   float cover=fm.r*.62+smoothstep(.05,.3,faceSlope)*.4;
   float thresh=1.02-cover*.8;
   float foam=smoothstep(thresh,thresh+.1,pattern)*smoothstep(.02,.12,cover);
   foam=max(foam,smoothstep(.6,1.4,length(vec2(ex,ey)))*smoothstep(.42,.62,pattern)*dryness*.85);
   foam*=.72+.28*smoothstep(.3,.62,pattern);
   float lit=.82+.18*clamp(dot(n,normalize(vec3(.05,1.,-.5))),0.,1.);
   col=mix(col,S(.8,.8,.77)*lit,clamp(foam,0.,.95));
   gl_FragColor=vec4(col,alpha);
   #include <colorspace_fragment>
  }`.replace('float rip(vec2 q){return 0.;}','')});
 const surfaceGeo=new THREE.PlaneGeometry(L,W,Ns-1,Nw-1);surfaceGeo.rotateX(-Math.PI/2);
 {const p=surfaceGeo.attributes.position,uv=surfaceGeo.attributes.uv;for(let i=0;i<p.count;i++)uv.setXY(i,(p.getX(i)+L/2)/L,(W/2-p.getZ(i))/W);}
 const surface=new THREE.Mesh(surfaceGeo,surfaceMat);surface.frustumCulled=false;surface.renderOrder=2;scene.add(surface);

 // Glass-cut faces of the water body, following the live surface.
 const skirtPos=[],skirtUv=[],skirtTop=[];
 const edge=(ax,az,bx,bz,seg)=>{for(let i=0;i<seg;i++){const a=i/seg,b=(i+1)/seg;const p=t=>[ax+(bx-ax)*t,az+(bz-az)*t];const [x0,z0]=p(a),[x1,z1]=p(b);for(const [x,z,top] of [[x0,z0,0],[x1,z1,0],[x1,z1,1],[x0,z0,0],[x1,z1,1],[x0,z0,1]]){skirtPos.push(x,0,z);skirtUv.push((x+L/2)/L,(W/2-z)/W);skirtTop.push(top);}}};
 edge(-L/2,W/2,L/2,W/2,Ns);edge(L/2,-W/2,-L/2,-W/2,Ns);edge(-L/2,-W/2,-L/2,W/2,Nw);edge(L/2,W/2,L/2,-W/2,Nw);
 const skirtGeo=new THREE.BufferGeometry();skirtGeo.setAttribute('position',new THREE.Float32BufferAttribute(skirtPos,3));skirtGeo.setAttribute('uv',new THREE.Float32BufferAttribute(skirtUv,2));skirtGeo.setAttribute('aTop',new THREE.Float32BufferAttribute(skirtTop,1));
 const skirtMat=new THREE.ShaderMaterial({uniforms:shared,side:THREE.DoubleSide,
  vertexShader:VERT_COMMON+`attribute float aTop;varying vec3 vWorld;varying float vH,vBed,vDepth;varying vec2 vTexUv;void main(){
   vec2 e=clamp(uv,uSimTexel*.5,1.-uSimTexel*.5);float h=heightAt(e),b=textureLod(uBedTex,e,0.).x;
   vec3 p=position;p.y=aTop>.5?b+h:b;vWorld=p;vH=b+h;vBed=b;vDepth=h;vTexUv=e;gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);}`,
  fragmentShader:NOISE_GLSL+`uniform sampler2D uFoamTex,uTile;uniform float uTime;varying vec3 vWorld;varying float vH,vBed,vDepth;varying vec2 vTexUv;
  void main(){
   if(vDepth<.015)discard;
   float fromTop=vH-vWorld.y,fromBed=vWorld.y-vBed,along=vWorld.x+vWorld.z;
   float caustic=texture2D(uTile,vec2(along*.11+uTime*.015,vWorld.y*.17-uTime*.02)).r;
   float glow=exp(-fromBed*1.25)*(.3+smoothstep(.42,.68,caustic)*1.35);
   float ramp=smoothstep(2.,8.,vWorld.x+12.);
   vec3 col=S(.018,.028,.036)+S(.07,.145,.17)*glow*(.38+ramp*.9);
   col+=S(.09,.2,.23)*exp(-fromTop*3.)*ramp*.5*smoothstep(.2,.6,caustic);
   float foam=texture2D(uFoamTex,vTexUv).r;
   col=mix(col,S(.78,.78,.74),(1.-smoothstep(0.,.1,fromTop))*clamp(foam*1.7,0.,.9)*smoothstep(3.,6.,vWorld.x+12.));
   gl_FragColor=vec4(col,1.);
   #include <colorspace_fragment>
  }`});
 const skirt=new THREE.Mesh(skirtGeo,skirtMat);skirt.frustumCulled=false;skirt.renderOrder=1;scene.add(skirt);

 // Fine droplets plus a much larger, faint pass for the soft mist veil over the rocks.
 const pGeo=new THREE.BufferGeometry();const pIdx=new Float32Array(P*P*3);for(let j=0;j<P;j++)for(let i=0;i<P;i++){const k=(j*P+i)*3;pIdx[k]=(i+.5)/P;pIdx[k+1]=(j+.5)/P;pIdx[k+2]=0;}
 pGeo.setAttribute('position',new THREE.BufferAttribute(pIdx,3));
 const pUniforms={uPos:{value:null},uVel:{value:null},uPixel:{value:1},uSizeMul:{value:1},uAlphaMul:{value:1},uStride:{value:1}};
 const pVert=`uniform sampler2D uPos,uVel;uniform float uPixel,uSizeMul,uAlphaMul,uStride;varying float vA;void main(){
  vec4 p=textureLod(uPos,position.xy,0.),v=textureLod(uVel,position.xy,0.);float seed=v.w;
  if(p.w<=0.||seed>uStride){gl_Position=vec4(2.,2.,2.,1.);gl_PointSize=0.;vA=0.;return;}
  vec4 mv=modelViewMatrix*vec4(p.xyz,1.);gl_Position=projectionMatrix*mv;
  float fadeIn=smoothstep(0.,.12,1.95-p.w)+.5,fade=smoothstep(0.,.5,p.w);
  gl_PointSize=clamp((1.15+seed*seed*2.7)*uSizeMul*uPixel*42./-mv.z,1.,uSizeMul*uPixel*16.);
  vA=fade*min(fadeIn,1.)*uAlphaMul*(.45+seed*.5);}`;
 const pFrag=`varying float vA;void main(){vec2 c=gl_PointCoord-.5;float d=length(c)*2.;if(d>1.||vA<.002)discard;float a=vA*pow(1.-d,1.4);gl_FragColor=vec4(S(.87,.87,.85),a);\n#include <colorspace_fragment>\n}`;
 const dropletsU={...pUniforms,uSizeMul:{value:.8},uAlphaMul:{value:.8},uStride:{value:.45}};
 const mistU={...pUniforms,uSizeMul:{value:10},uAlphaMul:{value:.085},uStride:{value:.8}};
 const droplets=new THREE.Points(pGeo,new THREE.ShaderMaterial({uniforms:dropletsU,vertexShader:pVert,fragmentShader:NOISE_GLSL+pFrag,transparent:true,depthWrite:false}));
 const mist=new THREE.Points(pGeo,new THREE.ShaderMaterial({uniforms:mistU,vertexShader:pVert,fragmentShader:NOISE_GLSL+pFrag,transparent:true,depthWrite:false}));
 for(const m of [droplets,mist]){m.frustumCulled=false;scene.add(m);}
 droplets.renderOrder=3;mist.renderOrder=4;

 let simTime=0,accum=0,warmSteps=0,prevFrac=[0,0];
 const PERIOD=5.3;
 function swellHeight(t){
  const th=2*Math.PI*t/PERIOD+.55*Math.sin(t*.19);
  const amp=.95+.24*Math.sin(t*.37+1.)+.13*Math.sin(t*.83);
  return HMEAN+amp*(Math.cos(th)+.3*Math.cos(2*th+.25)+.08*Math.cos(3*th+.5))/1.2;
 }
 function stepSim(){
  simMat.uniforms.uState.value=state[0].texture;simMat.uniforms.uEta.value=swellHeight(simTime);simMat.uniforms.uTime.value=simTime;
  run(simMat,state[1]);state.reverse();simTime+=DT;
 }
 function stepTransport(dt,time,withParticles){
  foamMat.uniforms.uState.value=state[0].texture;foamMat.uniforms.uPrev.value=foamRT[0].texture;foamMat.uniforms.uDt.value=dt;run(foamMat,foamRT[1]);foamRT.reverse();
  const tp=time/4.6,f0=tp%1,f1=(tp+.5)%1;
  flowMat.uniforms.uState.value=state[0].texture;flowMat.uniforms.uPrev.value=flowRT[0].texture;flowMat.uniforms.uDt.value=dt;
  flowMat.uniforms.uReset.value.set(f0<prevFrac[0]?1:0,f1<prevFrac[1]?1:0);prevFrac=[f0,f1];run(flowMat,flowRT[1]);flowRT.reverse();
  shared.uWeights.value.set(1-Math.abs(2*f0-1),1-Math.abs(2*f1-1));
  if(withParticles){
   sprayUniforms.uPos.value=particles[0].textures[0];sprayUniforms.uVel.value=particles[0].textures[1];sprayUniforms.uState.value=state[0].texture;sprayUniforms.uFoamTex.value=foamRT[0].texture;sprayUniforms.uDt.value=dt;sprayUniforms.uTime.value=time;
   run(spraySim,particles[1]);particles.reverse();
  }
 }
 function publish(){
  shared.uState.value=state[0].texture;shared.uFoamTex.value=foamRT[0].texture;shared.uFlow.value=flowRT[0].texture;shared.uTime.value=simTime;
  for(const u of [dropletsU,mistU]){u.uPos.value=particles[0].textures[0];u.uVel.value=particles[0].textures[1];}
  renderer.setRenderTarget(null);
 }
 return {
  // Run the sea forward before the first frame so the view opens mid-wave.
  prewarm(seconds,count){for(let i=0;i<count&&simTime<seconds;i++){stepSim();if(++warmSteps%6===0)stepTransport(DT*6,simTime,simTime>seconds-2.5);}publish();return simTime>=seconds;},
  update(dt){
   accum=Math.min(accum+dt,MAX_STEPS*DT);let steps=0;
   while(accum>=DT&&steps<MAX_STEPS){stepSim();accum-=DT;steps++;}
   if(steps)stepTransport(steps*DT,simTime,true);
   publish();
  },
  setPixel(v){dropletsU.uPixel.value=v;mistU.uPixel.value=v;},
 };
}
