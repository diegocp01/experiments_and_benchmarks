import * as THREE from 'three';
import {L,W,HMEAN,SUN,NOISE_GLSL,random} from './shore.js';
import {WATER_OPTICS,buildWaterOptics} from './water-optics.js?review=2-final';
import {DISPLAY_HEIGHT,DISPLAY_NORMAL} from './water-display.js?v=r187-splash-6';
import {createSimulationClock} from './simulation-clock.js';
import {SWE_SHADER,SWE_STORAGE} from './swe.js?storage=reference-v2&v=r187-splash-6';
import {FOAM,FLOW,SPRAY_SIM,IMPACT_VERT,IMPACT_FRAG,IMPULSE,RIPPLE_ADVECT,RIPPLE} from './water-transport.js?v=r187-splash-6';

const G=7.2;

export function buildWater(renderer,scene,bed,shared,quality){
 if(SWE_STORAGE!=='reference-v2')throw new Error('Incompatible solver storage; reload the scene.');
 const {Ns,Nw}=quality;
 // Smaller cells need smaller substeps. This is a measured fixed-step baseline,
 // not a general adaptive-CFL solver; the GPU ledger records the actual bound.
 const solverHz=120*Math.ceil(Math.max(Ns/96,Nw/48)),DT=1/solverHz;
 const transportEvery=solverHz/60;
 let initialVolume=0;
 for(let k=0;k<bed.length;k+=4)initialVolume+=Math.max(HMEAN-bed[k],0)*L*W/(Ns*Nw);
 const hasLinear=renderer.extensions.has('OES_texture_float_linear'),hasFloat=renderer.extensions.has('EXT_color_buffer_float');
 if(!hasFloat)throw new Error('float render targets unavailable');
 const filter=hasLinear?THREE.LinearFilter:THREE.NearestFilter;
 const makeRT=(w,h,opts={})=>new THREE.WebGLRenderTarget(w,h,{type:THREE.FloatType,format:THREE.RGBAFormat,minFilter:filter,magFilter:filter,depthBuffer:false,stencilBuffer:false,wrapS:THREE.ClampToEdgeWrapping,wrapT:THREE.ClampToEdgeWrapping,...opts});

 const bedTex=new THREE.DataTexture(bed,Ns,Nw,THREE.RGBAFormat,THREE.FloatType);bedTex.minFilter=bedTex.magFilter=filter;bedTex.needsUpdate=true;
 // Reference = (depth high, depth low, initial surface relative to a common
 // datum, unused). The low component retains the exact level of a resting
 // lake; the separate initial texture carries the prescribed momentum.
 let referenceData=new Float32Array(Ns*Nw*4),initialData=new Float32Array(referenceData.length);
 function setReference(stateData=null){
  initialData=stateData?Float32Array.from(stateData):new Float32Array(referenceData.length);
  const datum=stateData?bed[0]+initialData[0]:HMEAN;
  referenceData=new Float32Array(referenceData.length);
  for(let k=0;k<referenceData.length;k+=4){
   const depth=stateData?initialData[k]:Math.max(HMEAN-bed[k],0.);
   referenceData[k]=depth;referenceData[k+1]=depth-referenceData[k];
   referenceData[k+2]=(bed[k]+depth)-datum;
  }
 }
 setReference();
 const referenceTex=new THREE.DataTexture(referenceData,Ns,Nw,THREE.RGBAFormat,THREE.FloatType);referenceTex.needsUpdate=true;
 const initialTex=new THREE.DataTexture(initialData,Ns,Nw,THREE.RGBAFormat,THREE.FloatType);initialTex.needsUpdate=true;
 initialVolume=0;for(let k=0;k<referenceData.length;k+=4)initialVolume+=(referenceData[k]+referenceData[k+1])*L*W/(Ns*Nw);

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

 let state=[makeRT(Ns,Nw,{count:2}),makeRT(Ns,Nw,{count:2})];
 const Fw=Ns,Fh=Nw;
 let foamRT=[makeRT(Fw,Fh),makeRT(Fw,Fh)],flowRT=[makeRT(Fw,Fh),makeRT(Fw,Fh)],rippleRT=[makeRT(Ns,Nw),makeRT(Ns,Nw)];
 // Half float is blendable without an extra extension, which the strike scatter relies on.
 const impactRT=makeRT(Ns,Nw,{type:THREE.HalfFloatType,minFilter:THREE.LinearFilter,magFilter:THREE.LinearFilter}),impulseRT=makeRT(Ns,Nw);
 const cellSize=.5*(L/Ns+W/Nw);

 const fsCam=new THREE.OrthographicCamera(-1,1,1,-1,0,1),fsScene=new THREE.Scene();
 const fsGeo=new THREE.BufferGeometry();fsGeo.setAttribute('position',new THREE.Float32BufferAttribute([-1,-1,0,3,-1,0,-1,3,0],3));fsGeo.setAttribute('uv',new THREE.Float32BufferAttribute([0,0,2,0,0,2],2));
 const fsMesh=new THREE.Mesh(fsGeo);fsMesh.frustumCulled=false;fsScene.add(fsMesh);
 const FS_VERT=`varying vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}`;
 const pass=(frag,uniforms)=>new THREE.ShaderMaterial({vertexShader:FS_VERT,fragmentShader:frag,uniforms,depthTest:false,depthWrite:false});
 const run=(material,target)=>{fsMesh.material=material;renderer.setRenderTarget(target);renderer.render(fsScene,fsCam);};

 const simMat=pass(SWE_SHADER,{uState:{value:null},uReference:{value:referenceTex},uBed:{value:bedTex},uDxy:{value:new THREE.Vector2(L/Ns,W/Nw)},uN:{value:new THREE.Vector2(Ns,Nw)},uDt:{value:DT},uG:{value:G},uEta:{value:HMEAN},uTime:{value:0},uLedger:{value:null},uForcing:{value:1},uWaveScale:{value:1},uImpulse:{value:impulseRT.texture}});
 simMat.glslVersion=THREE.GLSL3;simMat.vertexShader=FS_VERT.replace("varying","out");
 // ivec2 uniforms must be uploaded as integers.
 simMat.fragmentShader=simMat.fragmentShader.replace('uniform ivec2 uN;','uniform vec2 uNf;').replace('void cell(','#define uN ivec2(uNf)\nvoid cell(');
 simMat.uniforms.uNf=simMat.uniforms.uN;delete simMat.uniforms.uN;
 const initMat=new THREE.ShaderMaterial({glslVersion:THREE.GLSL3,depthTest:false,depthWrite:false,
  vertexShader:FS_VERT.replace('varying','out'),
  fragmentShader:`uniform sampler2D uReference,uInitial;in vec2 vUv;
   layout(location=0) out vec4 oState;layout(location=1) out vec4 oLedger;
   void main(){ivec2 c=ivec2(gl_FragCoord.xy);vec4 initial=texelFetch(uInitial,c,0),reference=texelFetch(uReference,c,0);
    oState=vec4(0.,initial.yz,0.);oLedger=vec4(0.,0.,reference.x+reference.y,0.);}`,
  uniforms:{uReference:{value:referenceTex},uInitial:{value:initialTex}},
 });
 const physicalState=makeRT(Ns,Nw);
 const resolveMat=pass(`uniform sampler2D uState,uReference;void main(){ivec2 c=ivec2(gl_FragCoord.xy);vec4 s=texelFetch(uState,c,0);vec2 reference=texelFetch(uReference,c,0).xy;s.x=max(reference.x+(reference.y+s.x),0.);gl_FragColor=s;}`,{uState:{value:null},uReference:{value:referenceTex}});
 function resolveState(){resolveMat.uniforms.uState.value=state[0].texture;run(resolveMat,physicalState);}
 const flowInit=pass(`uniform vec2 uWorld;varying vec2 vUv;void main(){gl_FragColor=vec4(vUv*uWorld,vUv*uWorld);}`,{uWorld:{value:new THREE.Vector2(L,W)}});
 const clearMat=pass(`void main(){gl_FragColor=vec4(0.);}`,{});
 const foamMat=pass(FOAM,{uImpact:{value:impactRT.texture},uState:{value:null},uBed:{value:bedTex},uPrev:{value:null},uTexel:{value:new THREE.Vector2(1/Ns,1/Nw)},uWorld:{value:new THREE.Vector2(L,W)},uDt:{value:1/60}});
 const flowMat=pass(FLOW,{uState:{value:null},uPrev:{value:null},uWorld:{value:new THREE.Vector2(L,W)},uReset:{value:new THREE.Vector2()},uDt:{value:1/60}});

 for(const t of state)run(initMat,t);
 for(const t of flowRT)run(flowInit,t);
 for(const t of [...foamRT,...rippleRT,impactRT,impulseRT])run(clearMat,t);

 // Spray particles live in textures too: position+life and velocity+seed.
 const P=quality.particles;
 const pRT=()=>new THREE.WebGLRenderTarget(P,P,{count:3,type:THREE.FloatType,format:THREE.RGBAFormat,minFilter:THREE.NearestFilter,magFilter:THREE.NearestFilter,depthBuffer:false});
 let particles=[pRT(),pRT()];
 const sprayInit=new THREE.ShaderMaterial({glslVersion:THREE.GLSL3,vertexShader:`out vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}`,fragmentShader:`precision highp float;in vec2 vUv;layout(location=0) out vec4 oPos;layout(location=1) out vec4 oVel;layout(location=2) out vec4 oEvent;float h(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}void main(){oPos=vec4(0.,-50.,0.,0.);oVel=vec4(0.,0.,0.,h(vUv*937.));oEvent=vec4(0.);}`,depthTest:false,depthWrite:false});
 run(sprayInit,particles[0]);run(sprayInit,particles[1]);
 const sprayUniforms={uImpact:{value:impactRT.texture},uPos:{value:null},uVel:{value:null},uState:{value:null},uBed:{value:bedTex},uFoamTex:{value:null},uDt:{value:1/60},uTime:{value:0},uG:{value:G}};
 const spraySim=new THREE.ShaderMaterial({glslVersion:THREE.GLSL3,vertexShader:`out vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}`,fragmentShader:SPRAY_SIM,uniforms:sprayUniforms,depthTest:false,depthWrite:false});

 Object.assign(shared,{uState:{value:physicalState.texture},uBedTex:{value:bedTex},uFlow:{value:flowRT[0].texture},uTile:{value:tile},uWeights:{value:new THREE.Vector2(1,0)},uTime:{value:0},uSimTexel:{value:new THREE.Vector2(1/Ns,1/Nw)},uWorld:{value:new THREE.Vector2(L,W)},uSun:{value:SUN.clone()}});
 shared.uFoamTex.value=foamRT[0].texture;
 shared.uDebugMode={value:0};

 // Cache the displayed height once. Dry cells extend the adjacent wet level
 // beneath solid geometry instead of pulling the water up to a rock's dry top.
 const displayRT=makeRT(Ns,Nw);
 const displayMat=pass(DISPLAY_HEIGHT,{uState:{value:null},uBed:{value:bedTex},uRipple:{value:rippleRT[0].texture}});
 const normalRT=makeRT(Ns,Nw);
 const normalMat=pass(DISPLAY_NORMAL,{uDisplay:{value:displayRT.texture},uCell:{value:new THREE.Vector2(L/Ns,W/Nw)}});
 shared.uDisplay={value:displayRT.texture};shared.uDisplayNormal={value:normalRT.texture};
 const optics=buildWaterOptics(renderer,scene,shared);
 const VERT_COMMON=`uniform sampler2D uDisplay,uDisplayNormal;uniform vec2 uSimTexel;
 vec4 displayAt(vec2 p){return textureLod(uDisplay,clamp(p,uSimTexel*.5,1.-uSimTexel*.5),0.);}`;

 const surfaceMat=new THREE.ShaderMaterial({uniforms:shared,transparent:true,side:THREE.DoubleSide,
  vertexShader:VERT_COMMON+`varying vec2 vTexUv;varying vec3 vWorld,vSurfaceNormal;void main(){
   vTexUv=uv;vec4 d=displayAt(uv);vSurfaceNormal=textureLod(uDisplayNormal,uv,0.).xyz;
   vec3 p=position;p.y=d.x;vWorld=p;gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);}`,
  fragmentShader:NOISE_GLSL+WATER_OPTICS+`
  uniform sampler2D uState,uBedTex,uFoamTex,uFlow,uTile;uniform vec2 uWeights,uSimTexel,uWorld;uniform vec3 uSun;uniform float uTime,uDebugMode;
  varying vec2 vTexUv;varying vec3 vWorld,vSurfaceNormal;
  float lace(vec2 q){
   return texture2D(uTile,q*.18).r*.52+texture2D(uTile,q*.57+.37).r*.36+texture2D(uTile,q*1.65+.71).r*.2;
  }
  float ripple(vec2 q){
   float warp=texture2D(uTile,q*vec2(.11,.29)).r*9.;
   float a=q.x*42.+q.y*6.+warp,b=q.x*88.-q.y*11.-warp;
   return .0005*sin(a)*(1.-smoothstep(.7,3.,fwidth(a)))+.0002*sin(b)*(1.-smoothstep(.7,3.,fwidth(b)));
  }
  void main(){
   vec4 st=texture2D(uState,vTexUv);float h=st.x;
   float alpha=smoothstep(.006,.055,h);
   // Diagnostic macro normal from the geometry actually drawn; no dry bed gradient.
   vec3 sx=dFdx(vWorld),sy=dFdy(vWorld);
   vec3 macroN=normalize(vSurfaceNormal);
   vec4 flow=texture2D(uFlow,vTexUv);vec2 q1=flow.xy,q2=flow.zw;
   float wa=uWeights.x,wb=uWeights.y;
   float dryness=smoothstep(.0,.05,h);
   float detailHeight=(.003*(wa*lace(q1*1.7)+wb*lace(q2*1.7))+wa*ripple(q1)+wb*ripple(q2))*smoothstep(1.,4.,vWorld.x+12.)*dryness;
   // Screen derivatives include the deformation of the advected coordinate fields.
   vec3 r1=cross(sy,macroN),r2=cross(macroN,sx);float det=dot(sx,r1);
   vec3 n=normalize(max(abs(det),1e-10)*macroN-sign(det)*(dFdx(detailHeight)*r1+dFdy(detailHeight)*r2));
   vec3 view=normalize(cameraPosition-vWorld);
   if(!gl_FrontFacing)n=-n;
   float nv=max(dot(view,n),0.);
   float fres=.02+.98*pow(1.-nv,5.);
   float shadow=waterShadow(vWorld);
   vec3 col=waterBody(vWorld,n,view,h,shadow);
   vec3 half_=normalize(uSun+view);
   col+=vec3(1.,.97,.9)*pow(max(dot(n,half_),0.),260.)*.21*shadow;
   // Foam: coverage rises through the flow-carried lace, giving stipple, streaks, then solid white.
   vec4 fm=texture2D(uFoamTex,vTexUv);
   float l1=wa*lace(q1)+wb*lace(q2);
   float sp1=wa*texture2D(uTile,q1*.28).g+wb*texture2D(uTile,q2*.28).g;
   float sp2=wa*texture2D(uTile,q1*.73+.3).g+wb*texture2D(uTile,q2*.73+.3).g;
   float pattern=clamp((l1-.5)*1.9+.5,0.,1.)*.55+(1.-min(sp1,sp2))*.45;
   // Coverage comes only from transported foam, never from a dry obstacle's apparent slope.
   float cover=clamp(fm.r*1.05,0.,1.);
   float thresh=.94-cover*.79,aa=max(.035,fwidth(pattern));
   float foam=smoothstep(thresh+.05-aa,thresh+.05+aa,pattern)*smoothstep(.02,.12,cover);
   float bubbles=wa*texture2D(uTile,q1*1.8).r+wb*texture2D(uTile,q2*1.8).r;
   foam*=(.72+.28*smoothstep(.3,.62,pattern))*(.65+.35*smoothstep(.15,.7,bubbles));
   float lit=(.72+.28*clamp(dot(n,uSun),0.,1.))*(.52+.48*shadow);
   col=mix(col,S(.8,.8,.77)*lit,clamp(foam,0.,.95));
   if(uDebugMode==1.)col=macroN*.5+.5;
   if(uDebugMode==2.)col=vec3(h/4.,h/2.,1.-h/4.);
   if(uDebugMode==3.)col=vec3(fm.r,fm.b,0.);
   if(uDebugMode==5.){vec3 geometric=normalize(cross(sx,sy));if(geometric.y<0.)geometric=-geometric;col=geometric*.5+.5;}
   if(uDebugMode==4.)col=mix(vec3(.1,.3,.1),vec3(.85,.12,.05),texture2D(uBedTex,vTexUv).g);
   // Keep screen derivatives above this nonuniform discard.
   if(alpha<.01)discard;
   gl_FragColor=vec4(col,alpha);
   #include <colorspace_fragment>
  }`});
 const surfaceGeo=new THREE.PlaneGeometry(L,W,Ns-1,Nw-1);surfaceGeo.rotateX(-Math.PI/2);
 {const p=surfaceGeo.attributes.position,uv=surfaceGeo.attributes.uv;for(let i=0;i<p.count;i++)uv.setXY(i,(p.getX(i)+L/2)/L,(W/2-p.getZ(i))/W);}
 const surface=new THREE.Mesh(surfaceGeo,surfaceMat);surface.frustumCulled=false;surface.renderOrder=2;surface.layers.set(1);scene.add(surface);

 // Glass-cut faces of the water body, following the live surface.
 const skirtPos=[],skirtUv=[],skirtTop=[];
 const edge=(ax,az,bx,bz,seg)=>{for(let i=0;i<seg;i++){const a=i/seg,b=(i+1)/seg;const p=t=>[ax+(bx-ax)*t,az+(bz-az)*t];const [x0,z0]=p(a),[x1,z1]=p(b);for(const [x,z,top] of [[x0,z0,0],[x1,z1,0],[x1,z1,1],[x0,z0,0],[x1,z1,1],[x0,z0,1]]){skirtPos.push(x,0,z);skirtUv.push((x+L/2)/L,(W/2-z)/W);skirtTop.push(top);}}};
 edge(-L/2,W/2,L/2,W/2,Ns);edge(L/2,-W/2,-L/2,-W/2,Ns);edge(-L/2,-W/2,-L/2,W/2,Nw);edge(L/2,W/2,L/2,-W/2,Nw);
 const skirtGeo=new THREE.BufferGeometry();skirtGeo.setAttribute('position',new THREE.Float32BufferAttribute(skirtPos,3));skirtGeo.setAttribute('uv',new THREE.Float32BufferAttribute(skirtUv,2));skirtGeo.setAttribute('aTop',new THREE.Float32BufferAttribute(skirtTop,1));
 const skirtMat=new THREE.ShaderMaterial({uniforms:shared,side:THREE.DoubleSide,
  vertexShader:VERT_COMMON+`attribute float aTop;varying vec3 vWorld;varying float vH,vBed,vDepth;varying vec2 vTexUv;void main(){
   vec2 e=clamp(uv,uSimTexel*.5,1.-uSimTexel*.5);vec4 d=displayAt(e);float b=d.z,h=max(d.x-b,0.);
   vec3 p=position;p.y=aTop>.5?b+h:b;vWorld=p;vH=b+h;vBed=b;vDepth=h;vTexUv=e;gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);}`,
  fragmentShader:NOISE_GLSL+WATER_OPTICS+`uniform sampler2D uFoamTex;varying vec3 vWorld;varying float vH,vBed,vDepth;varying vec2 vTexUv;
  void main(){
   vec3 n=normalize(cross(dFdx(vWorld),dFdy(vWorld)));
   vec3 view=normalize(cameraPosition-vWorld);if(dot(n,view)<0.)n=-n;
   float shadow=waterShadow(vWorld);
   vec3 col=waterBody(vWorld,n,view,max(vWorld.y-vBed,0.),shadow);
   float fromTop=vH-vWorld.y,foam=texture2D(uFoamTex,vTexUv).r;
   float rim=(1.-smoothstep(0.,.06,fromTop))*clamp(foam,0.,.9);
   col=mix(col,S(.8,.8,.77)*(.52+.48*shadow),rim);
   if(vDepth<.015)discard;
   gl_FragColor=vec4(col,1.);
   #include <colorspace_fragment>
  }`});
 const skirt=new THREE.Mesh(skirtGeo,skirtMat);skirt.frustumCulled=false;skirt.renderOrder=1;skirt.layers.set(1);scene.add(skirt);

 // Fine droplets plus a much larger, faint pass for the soft mist veil over the rocks.
 const pGeo=new THREE.BufferGeometry();const pIdx=new Float32Array(P*P*3);for(let j=0;j<P;j++)for(let i=0;i<P;i++){const k=(j*P+i)*3;pIdx[k]=(i+.5)/P;pIdx[k+1]=(j+.5)/P;pIdx[k+2]=0;}
 pGeo.setAttribute('position',new THREE.BufferAttribute(pIdx,3));
 const pUniforms={uPos:{value:null},uVel:{value:null},uPixel:{value:1},uSizeMul:{value:1},uAlphaMul:{value:1},uStride:{value:1}};
 const pVert=`uniform sampler2D uPos,uVel;uniform float uPixel,uSizeMul,uAlphaMul,uStride;varying float vA;void main(){
  vec4 p=textureLod(uPos,position.xy,0.),v=textureLod(uVel,position.xy,0.);float seed=fract(v.w);
  if(p.w<=0.||seed>uStride){gl_Position=vec4(2.,2.,2.,1.);gl_PointSize=0.;vA=0.;return;}
  vec4 mv=modelViewMatrix*vec4(p.xyz,1.);gl_Position=projectionMatrix*mv;
  float fadeIn=smoothstep(0.,.12,1.95-p.w)+.5,fade=smoothstep(0.,.5,p.w);
  gl_PointSize=clamp((1.15+seed*seed*2.7)*uSizeMul*uPixel*42./-mv.z,1.,uSizeMul*uPixel*16.);
  vA=fade*min(fadeIn,1.)*uAlphaMul*(.45+seed*.5);}`;
 const pFrag=`varying float vA;void main(){vec2 c=gl_PointCoord-.5;float d=length(c)*2.;if(d>1.||vA<.002)discard;float a=vA*pow(1.-d,1.4);gl_FragColor=vec4(S(.87,.87,.85),a);\n#include <colorspace_fragment>\n}`;
 const dropletsU={...pUniforms,uSizeMul:{value:1.25},uAlphaMul:{value:1},uStride:{value:1}};
 const mistU={...pUniforms,uSizeMul:{value:6.5},uAlphaMul:{value:.045},uStride:{value:.22}};
 // Camera-facing velocity streaks give droplets a readable trajectory, not
 // stationary round beads. The positions still come from the GPU spray solver.
 const jetGeo=new THREE.InstancedBufferGeometry();
 jetGeo.setAttribute('position',new THREE.Float32BufferAttribute([-.5,-.5,0,.5,-.5,0,.5,.5,0,-.5,-.5,0,.5,.5,0,-.5,.5,0],3));
 const particleUV=new Float32Array(P*P*2);for(let i=0;i<P*P;i++){particleUV[i*2]=pIdx[i*3];particleUV[i*2+1]=pIdx[i*3+1];}
 jetGeo.setAttribute('aParticle',new THREE.InstancedBufferAttribute(particleUV,2));jetGeo.instanceCount=P*P;
 const jetVert=`uniform sampler2D uPos,uVel;uniform float uPixel;attribute vec2 aParticle;varying vec2 vJet;varying float vAlpha,vSeed;
 void main(){vec4 p=textureLod(uPos,aParticle,0.),v=textureLod(uVel,aParticle,0.);float seed=fract(v.w),size=seed*seed*seed*pow(.6,floor(v.w));vJet=position.xy*2.;vSeed=seed;
  if(p.w<=0.){gl_Position=vec4(2.,2.,2.,1.);vAlpha=0.;return;}
  vec4 mv=modelViewMatrix*vec4(p.xyz,1.);vec2 motion=(modelViewMatrix*vec4(v.xyz,0.)).xy;
  float speed=length(motion);vec2 axis=speed>.01?motion/speed:vec2(0.,1.),side=vec2(axis.y,-axis.x);
  float pixelWorld=2.*(-mv.z)/(projectionMatrix[1][1]*720.*uPixel);
  float width=max(.012+size*.04,pixelWorld*.8),trail=width+min(speed*.055,.40);
  mv.xy+=side*position.x*width+axis*position.y*trail;
  gl_Position=projectionMatrix*mv;vAlpha=smoothstep(0.,.2,p.w)*(.30+.45*seed);
 }`;
 const jetFrag=NOISE_GLSL+`varying vec2 vJet;varying float vAlpha,vSeed;
 void main(){float d=dot(vJet,vJet);if(d>1.||vAlpha<.002)discard;
  float core=pow(1.-d,.85);vec3 col=mix(S(.59,.76,.78),S(.99,.99,.96),.65+.35*core);
  gl_FragColor=vec4(col,core*vAlpha);
#include <colorspace_fragment>
}`;
 const droplets=new THREE.Mesh(jetGeo,new THREE.ShaderMaterial({uniforms:dropletsU,vertexShader:jetVert,fragmentShader:jetFrag,transparent:true,depthWrite:false}));
 const mist=new THREE.Points(pGeo,new THREE.ShaderMaterial({uniforms:mistU,vertexShader:pVert,fragmentShader:NOISE_GLSL+pFrag,transparent:true,depthWrite:false}));
 for(const m of [droplets,mist]){m.frustumCulled=false;m.layers.set(1);scene.add(m);}
 droplets.renderOrder=3;mist.renderOrder=4;

 // Each droplet that struck something last step adds a soft splat to the impact field.
 const impactMat=new THREE.ShaderMaterial({vertexShader:IMPACT_VERT,fragmentShader:IMPACT_FRAG,uniforms:{uEvent:{value:null},uCell:{value:cellSize}},
  depthTest:false,depthWrite:false,transparent:true,blending:THREE.CustomBlending,blendEquation:THREE.AddEquation,blendSrc:THREE.OneFactor,blendDst:THREE.OneFactor,blendSrcAlpha:THREE.OneFactor,blendDstAlpha:THREE.OneFactor});
 const impactScene=new THREE.Scene(),impactPoints=new THREE.Points(pGeo,impactMat);impactPoints.frustumCulled=false;impactScene.add(impactPoints);
 const injectMat=pass(`uniform vec4 uInject;uniform float uStrength;varying vec2 vUv;void main(){vec2 d=(vUv-uInject.xy)*uInject.zw;gl_FragColor=vec4(uStrength*exp(-dot(d,d)),0.,0.,0.);}`,{uInject:{value:new THREE.Vector4()},uStrength:{value:0}});
 Object.assign(injectMat,{transparent:true,blending:THREE.CustomBlending,blendEquation:THREE.AddEquation,blendSrc:THREE.OneFactor,blendDst:THREE.OneFactor,blendSrcAlpha:THREE.OneFactor,blendDstAlpha:THREE.OneFactor});
 let pendingStrikes=[];
 const impulseMat=pass(IMPULSE,{uImpact:{value:impactRT.texture},uCell:{value:cellSize},uGain:{value:.012}});
 const rippleAdvectMat=pass(RIPPLE_ADVECT,{uPrev:{value:null},uState:{value:null},uWorld:{value:new THREE.Vector2(L,W)},uDt:{value:1/60}});
 const rippleMat=pass(RIPPLE,{uPrev:{value:null},uImpact:{value:impactRT.texture},uState:{value:null},uFoamTex:{value:null},uDt:{value:1/60},uG:{value:G},uCell:{value:cellSize},uSource:{value:.00008}});
 function scatterStrikes(){
  run(clearMat,impactRT);
  const autoClear=renderer.autoClear;renderer.autoClear=false;
  impactMat.uniforms.uEvent.value=particles[0].textures[2];renderer.render(impactScene,fsCam);
  for(const {x,z,strength} of pendingStrikes){
   injectMat.uniforms.uInject.value.set((x+L/2)/L,(W/2-z)/W,L/.16,W/.16);injectMat.uniforms.uStrength.value=strength;
   fsMesh.material=injectMat;renderer.render(fsScene,fsCam);
  }
  pendingStrikes=[];renderer.autoClear=autoClear;
 }
 let prevFrac=[0,0];
 const PERIOD=5.3;
 function swellHeight(t){
  const th=2*Math.PI*t/PERIOD+.55*Math.sin(t*.19);
  const amp=.95+.24*Math.sin(t*.37+1.)+.13*Math.sin(t*.83);
  return HMEAN+amp*(Math.cos(th)+.3*Math.cos(2*th+.25)+.08*Math.cos(3*th+.5))/1.2;
 }
 function stepSim(dt,time){
  simMat.uniforms.uState.value=state[0].textures[0];simMat.uniforms.uLedger.value=state[0].textures[1];
  simMat.uniforms.uEta.value=HMEAN+(swellHeight(time)-HMEAN)*simMat.uniforms.uWaveScale.value;simMat.uniforms.uTime.value=time;simMat.uniforms.uDt.value=dt;
  run(simMat,state[1]);state.reverse();
 }
 const clock=createSimulationClock(solverHz,transportEvery,stepSim,stepTransport);
 function stepTransport(dt,time,withParticles){
  resolveState();
  scatterStrikes();run(impulseMat,impulseRT);
  foamMat.uniforms.uState.value=physicalState.texture;foamMat.uniforms.uPrev.value=foamRT[0].texture;foamMat.uniforms.uDt.value=dt;run(foamMat,foamRT[1]);foamRT.reverse();
  rippleAdvectMat.uniforms.uPrev.value=rippleRT[0].texture;rippleAdvectMat.uniforms.uState.value=physicalState.texture;rippleAdvectMat.uniforms.uDt.value=dt;run(rippleAdvectMat,rippleRT[1]);
  rippleMat.uniforms.uPrev.value=rippleRT[1].texture;rippleMat.uniforms.uState.value=physicalState.texture;rippleMat.uniforms.uFoamTex.value=foamRT[0].texture;rippleMat.uniforms.uDt.value=dt;run(rippleMat,rippleRT[0]);
  const tp=time/4.6,f0=tp%1,f1=(tp+.5)%1;
  flowMat.uniforms.uState.value=physicalState.texture;flowMat.uniforms.uPrev.value=flowRT[0].texture;flowMat.uniforms.uDt.value=dt;
  flowMat.uniforms.uReset.value.set(f0<prevFrac[0]?1:0,f1<prevFrac[1]?1:0);prevFrac=[f0,f1];run(flowMat,flowRT[1]);flowRT.reverse();
  shared.uWeights.value.set(1-Math.abs(2*f0-1),1-Math.abs(2*f1-1));
  if(withParticles){
   sprayUniforms.uPos.value=particles[0].textures[0];sprayUniforms.uVel.value=particles[0].textures[1];sprayUniforms.uState.value=physicalState.texture;sprayUniforms.uFoamTex.value=foamRT[0].texture;sprayUniforms.uDt.value=dt;sprayUniforms.uTime.value=time;
   run(spraySim,particles[1]);particles.reverse();
  }
 }
 function publish(){
  resolveState();displayMat.uniforms.uState.value=physicalState.texture;displayMat.uniforms.uRipple.value=rippleRT[0].texture;run(displayMat,displayRT);run(normalMat,normalRT);
  shared.uState.value=physicalState.texture;shared.uFoamTex.value=foamRT[0].texture;shared.uFlow.value=flowRT[0].texture;shared.uTime.value=clock.diagnostics().simTime;
  for(const u of [dropletsU,mistU]){u.uPos.value=particles[0].textures[0];u.uVel.value=particles[0].textures[1];}
  renderer.setRenderTarget(null);
 }
 function snapshot(){
  const data=new Float32Array(Ns*Nw*4),ledger=new Float32Array(data.length),foam=new Float32Array(Fw*Fh*4),flow=new Float32Array(foam.length),spray=new Float32Array(P*P*4),sprayVelocity=new Float32Array(spray.length),sprayEvent=new Float32Array(spray.length),ripple=new Float32Array(data.length);
  renderer.readRenderTargetPixels(state[0],0,0,Ns,Nw,data);
  renderer.readRenderTargetPixels(state[0],0,0,Ns,Nw,ledger,undefined,1);
  renderer.readRenderTargetPixels(foamRT[0],0,0,Fw,Fh,foam);
  renderer.readRenderTargetPixels(flowRT[0],0,0,Fw,Fh,flow);
  renderer.readRenderTargetPixels(particles[0],0,0,P,P,spray);
  renderer.readRenderTargetPixels(particles[0],0,0,P,P,sprayVelocity,undefined,1);
  renderer.readRenderTargetPixels(particles[0],0,0,P,P,sprayEvent,undefined,2);
  renderer.readRenderTargetPixels(rippleRT[0],0,0,Ns,Nw,ripple);
  // Double precision on CPU preserves the sum of the stored FP32 components
  // for diagnostics; it is not a second, different simulated water volume.
  const physical=Float64Array.from(data);for(let k=0;k<data.length;k+=4)physical[k]=referenceData[k]+referenceData[k+1]+data[k];
  return {state:physical,stateRaw:data,reference:referenceData.slice(),ledger,foam,flow,spray,sprayVelocity,sprayEvent,ripple,bed,Ns,Nw,...clock.diagnostics()};
 }
 function getDiagnostics(sample=false){
  const result={...clock.diagnostics(),gravity:G,storage:SWE_STORAGE,cflKind:'reconstructed HLL face signal speeds'};
  if(!sample)return result;
  const snap=snapshot(),area=L*W/(Ns*Nw);
  let volume=0,source=0,correction=0,maxCfl=0,maxSpeed=0,minDepth=Infinity,nonfinite=0,foamMax=0,sprayCount=0,sprayAirborne=0,sprayMaxClearance=0,waterStrikes=0,solidStrikes=0,sprayRethrown=0,rippleMax=0;
  for(let k=0;k<snap.state.length;k+=4){
   const a=snap.state,l=snap.ledger;
   for(let c=0;c<4;c++)if(!Number.isFinite(a[k+c])||!Number.isFinite(l[k+c]))nonfinite++;
   volume+=a[k]*area;source+=a[k+3]*area;correction+=l[k]*area;
   maxSpeed=Math.max(maxSpeed,l[k+1]);minDepth=Math.min(minDepth,l[k+2]);maxCfl=Math.max(maxCfl,l[k+3]);
  }
  for(let k=0;k<snap.foam.length;k+=4)foamMax=Math.max(foamMax,snap.foam[k]);
  for(let k=0;k<snap.ripple.length;k+=4){if(!Number.isFinite(snap.ripple[k]))nonfinite++;rippleMax=Math.max(rippleMax,Math.abs(snap.ripple[k]));}
  for(let k=0;k<snap.spray.length;k+=4){if(snap.sprayEvent[k+3]>0)waterStrikes++;if(snap.sprayEvent[k+3]<0)solidStrikes++;if(snap.sprayVelocity[k+3]>=1&&snap.spray[k+3]>0)sprayRethrown++;}
  for(let k=0;k<snap.spray.length;k+=4)if(snap.spray[k+3]>0){sprayCount++;
   const x=Math.max(0,Math.min(Ns-1,Math.floor((snap.spray[k]+L/2)/L*Ns))),z=Math.max(0,Math.min(Nw-1,Math.floor((W/2-snap.spray[k+2])/W*Nw))),cell=4*(z*Ns+x);
   const clearance=snap.spray[k+1]-(snap.state[cell]+snap.bed[cell]);if(clearance>.15)sprayAirborne++;sprayMaxClearance=Math.max(sprayMaxClearance,clearance);
   for(let c=0;c<4;c++)if(!Number.isFinite(snap.spray[k+c])||!Number.isFinite(snap.sprayVelocity[k+c]))nonfinite++;
  }
  return {...result,initialVolume,volume,boundaryVolume:source,negativeDepthCorrectionVolume:correction,
   relativeMassResidual:(volume-initialVolume-source-correction)/initialVolume,
   maxCfl,maxSpeed,minDepthBeforeClamp:minDepth,nonfinite,foamMax,sprayCount,sprayAirborne,sprayMaxClearance,waterStrikes,solidStrikes,sprayRethrown,rippleMax};
 }
 publish();
 return {
  prewarm(seconds,count){
   const remaining=Math.max(0,Math.ceil(seconds*solverHz)-clock.diagnostics().simSteps);
   clock.step(Math.min(count,remaining),clock.diagnostics().simTime>seconds-2.5);publish();return remaining<=count;
  },
  update(dt){clock.update(dt);publish();},
  stepTicks(count){clock.step(count);publish();},
  reset({forcing=true,stateData=null,waveScale=1}={}){
   if(!Number.isFinite(waveScale)||waveScale<0)throw new RangeError('Invalid wave scale');
   clock.reset();prevFrac=[0,0];simMat.uniforms.uForcing.value=Number(forcing);
   simMat.uniforms.uWaveScale.value=waveScale;
   if(stateData){
    if(stateData.length!==Ns*Nw*4)throw new RangeError('Initial state shape');
   }
   setReference(stateData);
   referenceTex.image.data=referenceData;referenceTex.needsUpdate=true;
   initialTex.image.data=initialData;initialTex.needsUpdate=true;
   initialVolume=0;
   for(let k=0;k<bed.length;k+=4)initialVolume+=(referenceData[k]+referenceData[k+1])*L*W/(Ns*Nw);
   for(const t of state)run(initMat,t);
   for(const t of [...foamRT,...rippleRT,impactRT,impulseRT])run(clearMat,t);
   for(const t of flowRT)run(flowInit,t);
   for(const t of particles)run(sprayInit,t);
   shared.uWeights.value.set(0,1);publish();
  },
  snapshot,getDiagnostics,
  // Lands one synthetic strike on the next transport step, for the physics checks.
  strike(x,z,strength){pendingStrikes.push({x,z,strength});},
  setDebugMode(mode){shared.uDebugMode.value=mode;droplets.visible=mist.visible=mode===0;},
  render(camera){optics.render(camera);},
  setPixel(v){dropletsU.uPixel.value=v;mistU.uPixel.value=v;},
 };
}
