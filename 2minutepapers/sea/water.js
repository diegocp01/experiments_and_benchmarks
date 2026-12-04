import * as THREE from 'three';
import {L,W,HMEAN,SUN,NOISE_GLSL} from './shore.js?v=sea-9';
import {WATER_OPTICS,buildWaterOptics} from './water-optics.js?v=sea-9';
import {DISPLAY_HEIGHT,DISPLAY_BLUR,DISPLAY_COMPOSE,DISPLAY_LEAN,DISPLAY_NORMAL} from './water-display.js?v=sea-9';
import {createSimulationClock} from './simulation-clock.js';
import {SWE_SHADER,SWE_STORAGE,SWELL} from './swe.js?storage=reference-v2&v=sea-9';
import {FOAM,ROLLER,FLOW,SPRAY_SIM,IMPACT_VERT,IMPACT_FRAG,IMPULSE,RIPPLE_ADVECT,RIPPLE,FOAM_PARTICLES,FOAM_SPLAT_VERT,FOAM_SPLAT_FRAG,BUBBLE_VERT,BUBBLE_FRAG} from './water-transport.js?v=sea-9';
import {buildDispersion} from './dispersion.js?v=sea-9';
import {CHOP_GLSL,buildDetail,buildCaustics} from './water-detail.js?v=sea-9';
import {FIRE_CONTACT} from './fire-contact.js';

const G=7.2;

// One sea over one or more beds. Every bed runs its own solver from the same offshore
// forcing and the same clock, so the waves stay in step whichever shore is on show.
// Only the active bed drives what is drawn; foam, spray and ripples simply carry over.
export function buildWater(renderer,scene,beds,shared,quality){
 if(SWE_STORAGE!=='reference-v2')throw new Error('Incompatible solver storage; reload the scene.');
 const {Ns,Nw}=quality;
 // Smaller cells need smaller substeps. This is a measured fixed-step baseline,
 // not a general adaptive-CFL solver; the GPU ledger records the actual bound.
 const solverHz=120*Math.ceil(Math.max(Ns/96,Nw/48)),DT=1/solverHz;
 const transportEvery=solverHz/60;
 const hasLinear=renderer.extensions.has('OES_texture_float_linear'),hasFloat=renderer.extensions.has('EXT_color_buffer_float');
 if(!hasFloat)throw new Error('float render targets unavailable');
 const filter=hasLinear?THREE.LinearFilter:THREE.NearestFilter;
 const makeRT=(w,h,opts={})=>new THREE.WebGLRenderTarget(w,h,{type:THREE.FloatType,format:THREE.RGBAFormat,minFilter:filter,magFilter:filter,depthBuffer:false,stencilBuffer:false,wrapS:THREE.ClampToEdgeWrapping,wrapT:THREE.ClampToEdgeWrapping,...opts});

 const fsCam=new THREE.OrthographicCamera(-1,1,1,-1,0,1),fsScene=new THREE.Scene();
 const fsGeo=new THREE.BufferGeometry();fsGeo.setAttribute('position',new THREE.Float32BufferAttribute([-1,-1,0,3,-1,0,-1,3,0],3));fsGeo.setAttribute('uv',new THREE.Float32BufferAttribute([0,0,2,0,0,2],2));
 const fsMesh=new THREE.Mesh(fsGeo);fsMesh.frustumCulled=false;fsScene.add(fsMesh);
 const FS_VERT=`varying vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}`;
 const pass=(frag,uniforms)=>new THREE.ShaderMaterial({vertexShader:FS_VERT,fragmentShader:frag,uniforms,depthTest:false,depthWrite:false});
 const run=(material,target)=>{fsMesh.material=material;renderer.setRenderTarget(target);renderer.render(fsScene,fsCam);};

 const clearMat=pass(`void main(){gl_FragColor=vec4(0.);}`,{});
 const cellSize=.5*(L/Ns+W/Nw);
 const initMat=new THREE.ShaderMaterial({glslVersion:THREE.GLSL3,depthTest:false,depthWrite:false,
  vertexShader:FS_VERT.replace('varying','out'),
  fragmentShader:`uniform sampler2D uReference,uInitial;in vec2 vUv;
   layout(location=0) out vec4 oState;layout(location=1) out vec4 oLedger;
   void main(){ivec2 c=ivec2(gl_FragCoord.xy);vec4 initial=texelFetch(uInitial,c,0),reference=texelFetch(uReference,c,0);
    oState=vec4(0.,initial.yz,0.);oLedger=vec4(0.,0.,reference.x+reference.y,0.);}`,
  uniforms:{uReference:{value:null},uInitial:{value:null}},
 });
 const resolveMat=pass(`uniform sampler2D uState,uReference;void main(){ivec2 c=ivec2(gl_FragCoord.xy);vec4 s=texelFetch(uState,c,0);vec2 reference=texelFetch(uReference,c,0).xy;s.x=max(reference.x+(reference.y+s.x),0.);gl_FragColor=s;}`,{uState:{value:null},uReference:{value:null}});
 const flowInit=pass(`uniform vec2 uWorld;varying vec2 vUv;void main(){gl_FragColor=vec4(vUv*uWorld,vUv*uWorld);}`,{uWorld:{value:new THREE.Vector2(L,W)}});

 // Everything that belongs to one bed.
 function makeShore(bed){
  const bedTex=new THREE.DataTexture(bed,Ns,Nw,THREE.RGBAFormat,THREE.FloatType);bedTex.minFilter=bedTex.magFilter=filter;bedTex.needsUpdate=true;
  const shore={bed,bedTex,referenceData:new Float32Array(Ns*Nw*4),initialData:new Float32Array(Ns*Nw*4),initialVolume:0,
   state:[makeRT(Ns,Nw,{count:2}),makeRT(Ns,Nw,{count:2})],physical:makeRT(Ns,Nw),foam:[makeRT(Ns,Nw),makeRT(Ns,Nw)],roller:[makeRT(Ns,Nw),makeRT(Ns,Nw)]};
  // Reference = (depth high, depth low, initial surface relative to a common
  // datum, unused). The low component retains the exact level of a resting
  // lake; the separate initial texture carries the prescribed momentum.
  shore.setReference=(stateData=null)=>{
   shore.initialData=stateData?Float32Array.from(stateData):new Float32Array(Ns*Nw*4);
   const datum=stateData?bed[0]+shore.initialData[0]:HMEAN;
   shore.referenceData=new Float32Array(Ns*Nw*4);shore.initialVolume=0;
   for(let k=0;k<shore.referenceData.length;k+=4){
    const depth=stateData?shore.initialData[k]:Math.max(HMEAN-bed[k],0.);
    shore.referenceData[k]=depth;shore.referenceData[k+1]=depth-shore.referenceData[k];
    shore.referenceData[k+2]=(bed[k]+depth)-datum;
    shore.initialVolume+=(shore.referenceData[k]+shore.referenceData[k+1])*L*W/(Ns*Nw);
   }
  };
  shore.setReference();
  shore.referenceTex=new THREE.DataTexture(shore.referenceData,Ns,Nw,THREE.RGBAFormat,THREE.FloatType);shore.referenceTex.needsUpdate=true;
  shore.initialTex=new THREE.DataTexture(shore.initialData,Ns,Nw,THREE.RGBAFormat,THREE.FloatType);shore.initialTex.needsUpdate=true;
  shore.dispersion=buildDispersion({Ns,Nw,L,W,makeRT,pass,run,referenceTex:shore.referenceTex,vertex:FS_VERT.replace('varying','out')});
  shore.restart=()=>{
   shore.referenceTex.image.data=shore.referenceData;shore.referenceTex.needsUpdate=true;
   shore.initialTex.image.data=shore.initialData;shore.initialTex.needsUpdate=true;
   initMat.uniforms.uReference.value=shore.referenceTex;initMat.uniforms.uInitial.value=shore.initialTex;
   for(const t of shore.state)run(initMat,t);
   for(const t of [...shore.foam,...shore.roller])run(clearMat,t);
   shore.dispersion.reset(shore.state);
  };
  shore.restart();
  return shore;
 }
 const shores=(Array.isArray(beds)?beds:[beds]).map(makeShore);
 let shore=shores[0];
 function resolveState(s=shore){resolveMat.uniforms.uState.value=s.state[0].texture;resolveMat.uniforms.uReference.value=s.referenceTex;run(resolveMat,s.physical);}

 // Keep the fire's contact history on the GPU, including while viewing ruins.
 const fire=shared.houseFire;
 const fireTargets=fire?[makeRT(1,1),makeRT(1,1)]:null;
 const fireMat=fire?pass(FIRE_CONTACT,{uPrev:{value:null},uState:{value:null},uBed:{value:null},uContact:{value:null},uWorld:{value:new THREE.Vector2(L,W)},uFire:{value:new THREE.Vector4(fire.x,fire.z,fire.height,fire.halfWidth)}}):null;
 function resetFire(){
  if(!fireTargets)return;
  for(const t of fireTargets)run(clearMat,t);
  shared.uFireState.value=fireTargets[0].texture;
  resolveState(shores[fire.shoreIndex]);updateFire();
 }
 function updateFire(){
  if(!fireTargets)return;
  const s=shores[fire.shoreIndex],u=fireMat.uniforms;
  u.uPrev.value=fireTargets[0].texture;u.uState.value=s.physical.texture;u.uBed.value=s.bedTex;u.uContact.value=s.foam[0].texture;
  run(fireMat,fireTargets[1]);fireTargets.reverse();shared.uFireState.value=fireTargets[0].texture;
 }
 resetFire();

 let flowRT=[makeRT(Ns,Nw),makeRT(Ns,Nw)],rippleRT=[makeRT(Ns,Nw),makeRT(Ns,Nw)];
 // Half float is blendable without an extra extension, which the strike scatter relies on.
 const impactRT=makeRT(Ns,Nw,{type:THREE.HalfFloatType,minFilter:THREE.LinearFilter,magFilter:THREE.LinearFilter}),impulseRT=makeRT(Ns,Nw),stillRT=makeRT(1,1);
 for(const t of flowRT)run(flowInit,t);
 for(const t of [...rippleRT,impactRT,impulseRT,stillRT])run(clearMat,t);

 // Offshore waves enter at their shallow-water speed, so direction sets the phase gradient along the boundary.
 const inflowSpeed=Math.sqrt(G*2.4);
 const swell=SWELL.map(([a,T,dir,phase])=>new THREE.Vector4(a,2*Math.PI/T,2*Math.PI/T/inflowSpeed*Math.sin(dir),phase));
 const simMat=pass(SWE_SHADER,{uState:{value:null},uReference:{value:null},uBed:{value:null},uDxy:{value:new THREE.Vector2(L/Ns,W/Nw)},uN:{value:new THREE.Vector2(Ns,Nw)},uDt:{value:DT},uG:{value:G},uTime:{value:0},uLedger:{value:null},uForcing:{value:1},uWaveScale:{value:1},uImpulse:{value:impulseRT.texture},uRoller:{value:null},uSwell:{value:swell}});
 simMat.glslVersion=THREE.GLSL3;simMat.vertexShader=FS_VERT.replace("varying","out");
 // ivec2 uniforms must be uploaded as integers.
 simMat.fragmentShader=simMat.fragmentShader.replace('uniform ivec2 uN;','uniform vec2 uNf;').replace('void cell(','#define uN ivec2(uNf)\nvoid cell(');
 simMat.uniforms.uNf=simMat.uniforms.uN;delete simMat.uniforms.uN;
 const foamMat=pass(FOAM,{uImpact:{value:impactRT.texture},uState:{value:null},uBed:{value:null},uPrev:{value:null},uTexel:{value:new THREE.Vector2(1/Ns,1/Nw)},uWorld:{value:new THREE.Vector2(L,W)},uDt:{value:1/60}});
 const flowMat=pass(FLOW,{uState:{value:null},uPrev:{value:null},uWorld:{value:new THREE.Vector2(L,W)},uReset:{value:new THREE.Vector2()},uDt:{value:1/60}});
 const rollerMat=pass(ROLLER,{uState:{value:null},uBed:{value:null},uPrev:{value:null},uWorld:{value:new THREE.Vector2(L,W)},uDt:{value:1/60}});

 Object.assign(shared,{uState:{value:shore.physical.texture},uBedTex:{value:shore.bedTex},uFlow:{value:flowRT[0].texture},uWeights:{value:new THREE.Vector2(1,0)},uTime:shared.uTime??{value:0},uSimTexel:{value:new THREE.Vector2(1/Ns,1/Nw)},uWorld:{value:new THREE.Vector2(L,W)},uSun:{value:SUN.clone()}});
 shared.uFoamTex.value=shore.foam[0].texture;
 shared.uDebugMode={value:0};

 // Sun-glitter chop and the foam's bubble net, both made once on the GPU.
 const detail=buildDetail({renderer,makeRT,pass,run});
 Object.assign(shared,{uChop:{value:detail.chop},uChopPhase:{value:detail.phase},uFoamWeb:{value:detail.web}});

 // Spray particles live in textures too: position+life and velocity+seed.
 const P=quality.particles;
 const pRT=()=>new THREE.WebGLRenderTarget(P,P,{count:3,type:THREE.FloatType,format:THREE.RGBAFormat,minFilter:THREE.NearestFilter,magFilter:THREE.NearestFilter,depthBuffer:false});
 let particles=[pRT(),pRT()];
 const sprayInit=new THREE.ShaderMaterial({glslVersion:THREE.GLSL3,vertexShader:`out vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}`,fragmentShader:`precision highp float;in vec2 vUv;layout(location=0) out vec4 oPos;layout(location=1) out vec4 oVel;layout(location=2) out vec4 oEvent;float h(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}void main(){oPos=vec4(0.,-50.,0.,0.);oVel=vec4(0.,0.,0.,h(vUv*937.));oEvent=vec4(0.);}`,depthTest:false,depthWrite:false});
 run(sprayInit,particles[0]);run(sprayInit,particles[1]);
 // A strike's momentum is shared across however many particles this device can afford.
 const sprayUniforms={uImpact:{value:impactRT.texture},uPos:{value:null},uVel:{value:null},uState:{value:null},uBed:{value:null},uFoamTex:{value:null},uDt:{value:1/60},uTime:{value:0},uG:{value:G},uMassScale:{value:Math.min((192/P)**2,1)*.64}};
 const spraySim=new THREE.ShaderMaterial({glslVersion:THREE.GLSL3,vertexShader:`out vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}`,fragmentShader:SPRAY_SIM,uniforms:sprayUniforms,depthTest:false,depthWrite:false});

 // Foam and bubble particles, and the fine texture foam is drawn into.
 const FP=quality.foamParticles??32,splatWidth=quality.foamWidth??Ns,splatHeight=Math.round(splatWidth/2);
 const foamParticleRT=()=>new THREE.WebGLRenderTarget(FP,FP,{type:THREE.FloatType,format:THREE.RGBAFormat,minFilter:THREE.NearestFilter,magFilter:THREE.NearestFilter,depthBuffer:false});
 let foamParticles=[foamParticleRT(),foamParticleRT()];
 for(const t of foamParticles)run(clearMat,t);
 const foamSplatRT=new THREE.WebGLRenderTarget(splatWidth,splatHeight,{type:THREE.UnsignedByteType,format:THREE.RGBAFormat,minFilter:THREE.LinearMipmapLinearFilter,magFilter:THREE.LinearFilter,generateMipmaps:true,depthBuffer:false,anisotropy:Math.min(8,renderer.capabilities.getMaxAnisotropy())});
 shared.uFoamSplat??={value:null};shared.uFoamSplat.value=foamSplatRT.texture;
 const foamSimMat=pass(FOAM_PARTICLES,{uPrev:{value:null},uState:{value:null},uFoamTex:{value:null},uImpact:{value:impactRT.texture},uRoller:{value:null},uWeb:{value:detail.web},uWorld:{value:new THREE.Vector2(L,W)},uDt:{value:1/60},uTime:{value:0},uBirthScale:{value:1}});
 const foamIndex=new Float32Array(FP*FP*3);for(let j=0;j<FP;j++)for(let i=0;i<FP;i++){const k=(j*FP+i)*3;foamIndex[k]=(i+.5)/FP;foamIndex[k+1]=(j+.5)/FP;}
 const foamGeo=new THREE.BufferGeometry();foamGeo.setAttribute('position',new THREE.BufferAttribute(foamIndex,3));
 const foamSplatMat=new THREE.ShaderMaterial({vertexShader:FOAM_SPLAT_VERT,fragmentShader:FOAM_SPLAT_FRAG,uniforms:{uParticles:{value:null},uScale:{value:splatWidth/2048}},depthTest:false,depthWrite:false,transparent:true,blending:THREE.CustomBlending,blendEquation:THREE.AddEquation,blendSrc:THREE.OneFactor,blendDst:THREE.OneFactor,blendSrcAlpha:THREE.OneFactor,blendDstAlpha:THREE.OneFactor});
 const foamSplatScene=new THREE.Scene(),foamSplatPoints=new THREE.Points(foamGeo,foamSplatMat);foamSplatPoints.frustumCulled=false;foamSplatScene.add(foamSplatPoints);
 function splatFoam(){
  run(clearMat,foamSplatRT);
  const auto=renderer.autoClear;renderer.autoClear=false;
  foamSplatMat.uniforms.uParticles.value=foamParticles[0].texture;renderer.render(foamSplatScene,fsCam);renderer.autoClear=auto;
 }

 // Cache the displayed height once. Dry cells extend the adjacent wet level
 // beneath solid geometry instead of pulling the water up to a rock's dry top.
 const baseRT=makeRT(Ns,Nw),displayRT=makeRT(Ns,Nw),displaceRT=makeRT(Ns,Nw),normalRT=makeRT(Ns,Nw),blurRT=[makeRT(Ns,Nw),makeRT(Ns,Nw)];
 const baseMat=pass(DISPLAY_HEIGHT,{uState:{value:null},uBed:{value:null}});
 // The blur spans the same width of water on any grid.
 const blurStep=Math.max(1,Math.round(.07/cellSize));
 const blurX=pass(DISPLAY_BLUR(0,true),{uSource:{value:baseRT.texture},uRoller:{value:null},uStep:{value:blurStep}}),blurY=pass(DISPLAY_BLUR(1,false),{uSource:{value:blurRT[0].texture},uStep:{value:blurStep}});
 const composeMat=pass(DISPLAY_COMPOSE,{uBase:{value:baseRT.texture},uBlur:{value:blurRT[1].texture},uRipple:{value:null}});
 const leanMat=pass(DISPLAY_LEAN,{uBlur:{value:blurRT[1].texture},uBase:{value:baseRT.texture},uCell:{value:new THREE.Vector2(L/Ns,W/Nw)},uStep:{value:Math.max(2,Math.round(.14/cellSize))}});
 const normalMat=pass(DISPLAY_NORMAL,{uDisplay:{value:displayRT.texture},uDisplacement:{value:displaceRT.texture},uCell:{value:new THREE.Vector2(L/Ns,W/Nw)}});
 shared.uDisplay??={value:null};shared.uDisplay.value=displayRT.texture;
 shared.uDisplayNormal={value:normalRT.texture};shared.uDisplacement={value:displaceRT.texture};
 const caustics=buildCaustics({renderer,Ns,Nw,L,W,shared});
 shared.uCaustics??={value:null};shared.uCaustics.value=caustics.texture;
 shared.uFacadeOn??={value:0};shared.uFacade??={value:new THREE.Vector4()};shared.uFacadeLevels??={value:new THREE.Vector4()};shared.uSeaEdge??={value:-L/2};
 const optics=buildWaterOptics(renderer,scene,shared);
 shared.uSplatTexel={value:new THREE.Vector2(1/splatWidth,1/splatHeight)};shared.uFoamHeight={value:HMEAN};
 const VERT_COMMON=CHOP_GLSL.replace(/vec3 chopFine[\s\S]*?return sum;}/,'')+`uniform sampler2D uDisplay,uDisplayNormal,uDisplacement;uniform vec2 uSimTexel;uniform float uSeaEdge;
 vec4 displayAt(vec2 p){return textureLod(uDisplay,clamp(p,uSimTexel*.5,1.-uSimTexel*.5),0.);}
 // Anything past a landscape's seaward cut folds onto the cut itself and draws nothing.
 vec2 inBlock(vec2 p){return vec2(max(p.x,(uSeaEdge+${(L/2).toFixed(2)})/${L.toFixed(2)}),p.y);}`;

 const surfaceMat=new THREE.ShaderMaterial({uniforms:shared,transparent:true,side:THREE.DoubleSide,
  vertexShader:VERT_COMMON+`varying vec2 vTexUv;varying vec3 vWorld,vSurfaceNormal;varying float vStill;void main(){
   vec2 at=inBlock(uv);vTexUv=at;vec4 d=displayAt(at);vSurfaceNormal=textureLod(uDisplayNormal,at,0.).xyz;
   vec3 p=position;p.x=max(p.x,uSeaEdge);p.xz+=textureLod(uDisplacement,at,0.).xy;p.x=max(p.x,uSeaEdge);
   vStill=smoothstep(.03,.4,d.y);
   p.y=d.x+chopCoarse(p.xz).z*vStill;vWorld=p;gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);}`,
  fragmentShader:NOISE_GLSL+WATER_OPTICS+CHOP_GLSL+`
  uniform sampler2D uState,uBedTex,uFoamTex,uFoamSplat,uFoamWeb,uFlow;uniform vec2 uWeights,uSimTexel,uWorld,uSplatTexel;uniform vec3 uSun;uniform float uTime,uDebugMode,uFoamHeight;
  varying vec2 vTexUv;varying vec3 vWorld,vSurfaceNormal;varying float vStill;
  void main(){
   vec4 st=texture2D(uState,vTexUv);float h=st.x;
   float alpha=smoothstep(.006,.055,h);
   vec3 sx=dFdx(vWorld),sy=dFdy(vWorld);
   vec3 macroN=normalize(vSurfaceNormal);
   // A shallow sheet running over something built: the flood across the floors.
   float flood=texture2D(uBedTex,vTexUv).g*(1.-smoothstep(.14,.32,h));
   // Wind chop rides on the simulated surface, flattened in the thinnest swash.
   vec3 chop=chopFine(vWorld.xz)*mix(.3+.7*smoothstep(.0,.12,h),1.5,flood);
   vec3 n=normalize(macroN+vec3(-chop.x,0.,-chop.y));
   vec3 view=normalize(cameraPosition-vWorld);
   if(!gl_FrontFacing){n=-n;macroN=-macroN;}
   float shadow=waterShadow(vWorld);
   vec3 col=waterBody(vWorld,n,view,h,shadow);
   // It mirrors the rooms and the sky far more than its slight depth tints what is under it.
   {vec3 up=reflect(-view,n);up.y=abs(up.y);col=mix(col,reflectedWorld(vWorld,up)*1.15,flood*.62);}
   // Light carried through a thin crest: the glassy turquoise on the back of a wave.
   float crest=smoothstep(uFoamHeight-.25,uFoamHeight+.85,vWorld.y);
   vec3 through=normalize(uSun+macroN*.42);
   col+=vec3(.006,.1,.115)*crest*(.12+pow(clamp(dot(view,-through),0.,1.),3.)*2.)*(.6+.4*shadow);
   // The sun itself: a tight hot core on each wavelet and a wider glitter lobe.
   vec3 mirrored=reflect(-view,n);float toSun=max(dot(mirrored,uSun),0.);
   float fresnel=.02037+.97963*pow(1.-max(dot(view,n),0.),5.);
   float glint=pow(toSun,3200.)*300.+pow(toSun,600.)*11.+pow(toSun,70.)*.2;
   col+=vec3(1.,.95,.85)*glint*shadow*(fresnel+.016);
   // Foam: particles drawn at full resolution, shaded as a thin raised skin.
   vec4 fm=texture2D(uFoamTex,vTexUv);
   vec2 t=uSplatTexel*3.;
   // Particles set how much foam is here, at the scale of the flow that carries them. The
   // crisp structure comes from the bubble net below, so sparse foam never reads as flakes.
   float density=textureLod(uFoamSplat,vTexUv,2.2).r,grain=texture2D(uFoamSplat,vTexUv).r;
   float dE=textureLod(uFoamSplat,vTexUv+vec2(t.x,0.),1.6).r,dW=textureLod(uFoamSplat,vTexUv-vec2(t.x,0.),1.6).r,dN=textureLod(uFoamSplat,vTexUv+vec2(0.,t.y),1.6).r,dS=textureLod(uFoamSplat,vTexUv-vec2(0.,t.y),1.6).r;
   // The bubble net carried by the flow decides what a given amount of foam looks like:
   // a little only traces the net's walls, more fills its cells, the most is solid white.
   vec4 flow=texture2D(uFlow,vTexUv);float wa=uWeights.x,wb=uWeights.y;
   vec4 webA=texture2D(uFoamWeb,flow.xy/7.4),webB=texture2D(uFoamWeb,flow.zw/7.4+.37),fineA=texture2D(uFoamWeb,flow.xy/2.4),fineB=texture2D(uFoamWeb,flow.zw/2.4+.37);
   vec2 veins=vec2(webA.b,webB.b),fine=vec2(fineA.b,fineB.b);
   vec4 hairA=texture2D(uFoamWeb,flow.xy/1.1+.2),hairB=texture2D(uFoamWeb,flow.zw/1.1+.61);
   vec2 fineSpeck=vec2(hairA.a,hairB.a);
   float keep=1./max(sqrt(wa*wa+wb*wb),.001);
   // A little foam traces the widest veins; more fills in the finer net between them. Each
   // of the two nets the flow carries is drawn whole and thins away as its turn ends:
   // mixing their distances instead would break both into shards where they cross.
   vec2 nets=vec2(min(veins.x,min(fine.x+.09,hairA.b+.2)),min(veins.y,min(fine.y+.09,hairB.b+.2)));
   float net=min(nets.x,nets.y);
   float speck=.3+(wa*(fineSpeck.x-.3)+wb*(fineSpeck.y-.3))*keep;
   float mass=clamp(fm.r*1.1-.1,0.,1.);
   // Thin flood stays clear enough to see the floor through, and to mirror the rooms.
   // Patches, so old foam never spreads evenly over the sea like cracked ice.
   float patchy=.62+.76*noise3(vec3(vWorld.xz*.46,uTime*.06));
   float amount=1.-exp(-(density*.95*patchy+mass*mass*.45));
   amount*=mix(mix(.35,.9,flood),1.,smoothstep(.04,.26,h));
   // A little foam is a thin line along the net's walls. More thickens the lines and brings
   // in the finer net. Cells only close over where the water is really torn up.
   // Even where it is thickest it stays a lace of bubbles with water showing through.
   float reach=min(min(amount*.2-.052,.05)+smoothstep(.42,.84,amount)*.5+smoothstep(.3,1.,mass)*.16+smoothstep(.1,.36,fm.r)*.1,.24+.26*noise3(vec3(vWorld.xz*2.3,uTime*.1)))+(grain-density)*.06*smoothstep(.2,.5,amount);
   vec2 reaches=reach*smoothstep(vec2(0.),vec2(.6),vec2(wa,wb));
   vec2 aa=max(vec2(.006),fwidth(nets)*.8);
   vec2 lines=(vec2(1.)-smoothstep(reaches-aa,reaches+aa,nets))*step(vec2(.0005),reaches);
   float cover=max(lines.x,lines.y);
   // Breaking fronts leave long thin ropes behind them: lines of equal foam, which run
   // along the crest that made them, in strands the flow slowly pulls apart.
   vec2 cellSize=uSimTexel*uWorld;
   float mE=texture2D(uFoamTex,vTexUv+vec2(uSimTexel.x,0.)).r,mW=texture2D(uFoamTex,vTexUv-vec2(uSimTexel.x,0.)).r,mN=texture2D(uFoamTex,vTexUv+vec2(0.,uSimTexel.y)).r,mS=texture2D(uFoamTex,vTexUv-vec2(0.,uSimTexel.y)).r;
   float slopeM=length(vec2((mE-mW)/cellSize.x,(mN-mS)/cellSize.y))*.5;
   float level=fm.r*5.+noise3(vec3(vWorld.xz*1.7,uTime*.05))*1.2+noise3(vec3(vWorld.xz*5.1,uTime*.09))*.3,toLine=abs(fract(level)-.5);
   toLine=(.5-toLine)/5./max(slopeM,.04);
   float rope=(1.-smoothstep(.012,.012+max(.012,fwidth(toLine)),toLine))*smoothstep(.02,.1,fm.r)*(1.-smoothstep(.75,1.1,fm.r))*smoothstep(.44,.6,noise3(vec3(vWorld.xz*.9+7.,uTime*.04)))*smoothstep(.08,.3,h);
   cover=max(cover,rope*.92);
   float body=smoothstep(0.,.14,reach-net);
   // Each cell of the net is a small dome, so thick foam has a lit side and a blue shaded one.
   vec2 dome=((wa*webA.xy+wb*webB.xy)*.55+(wa*fineA.xy+wb*fineB.xy)*.45)*keep;
   vec3 relief=normalize(vec3((dW-dE)*3.2-dome.x,1.,(dN-dS)*3.2+dome.y));
   float sunlit=.42+1.*clamp(dot(relief,uSun),0.,1.);
   if(!gl_FrontFacing)cover=max(cover,.8);
   // Solid foam still has structure: bubbles at several scales shade it from within.
   float bubbles=.82+.12*smoothstep(0.,.3,net)+.06*smoothstep(0.,.4,speck);
   // Thick foam folds: the walls of the net become blue creases between lit clumps.
   float folds=.5*smoothstep(0.,.14,wa*veins.x+wb*veins.y)+.5*smoothstep(0.,.17,wa*fine.x+wb*fine.y);
   vec3 foamColour=mix(vec3(.5,.7,.8),vec3(1.5,1.52,1.54),mix(.5,1.,body)*mix(1.,.5+.5*folds,body))*sunlit*bubbles*(.62+.38*shadow);
   // Water full of bubbles glows pale under and around the foam.
   col=mix(col,vec3(.36,.6,.68),clamp(amount*amount*.6,0.,.6)*(1.-cover));
   col=mix(col,foamColour,cover);
   alpha=max(alpha,cover*smoothstep(0.,.018,h));
   if(uDebugMode==1.)col=macroN*.5+.5;
   if(uDebugMode==2.)col=vec3(h/4.,h/2.,1.-h/4.);
   if(uDebugMode==3.)col=vec3(cover,fm.b,density);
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
   vec2 e=inBlock(clamp(uv,uSimTexel*.5,1.-uSimTexel*.5));vec4 d=displayAt(e);float b=d.z,h=max(d.x-b,0.);
   vec3 p=position;p.x=max(p.x,uSeaEdge);float top=b+h+chopCoarse(p.xz).z*smoothstep(.03,.4,d.y);
   if(aTop>.5)p.xz+=textureLod(uDisplacement,e,0.).xy;
   p.x=max(p.x,uSeaEdge);
   p.y=aTop>.5?top:b;vWorld=p;vH=top;vBed=b;vDepth=h;vTexUv=e;gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);}`,
  fragmentShader:NOISE_GLSL+WATER_OPTICS+`uniform sampler2D uFoamTex,uFoamSplat,uCaustics;uniform float uTime;varying vec3 vWorld;varying float vH,vBed,vDepth;varying vec2 vTexUv;
  void main(){
   vec3 n=normalize(cross(dFdx(vWorld),dFdy(vWorld)));
   vec3 view=normalize(cameraPosition-vWorld);if(dot(n,view)<0.)n=-n;
   float shadow=waterShadow(vWorld);
   // Looking in through the glass wall: the ray bends once and runs on down to the sea
   // floor, which shows the bright caustic web. The longer the path through the
   // water, the deeper the colour, so the section grades from turquoise to dark teal.
   vec3 ray=refract(-view,n,1./1.333);
   float toFloor=ray.y<-1e-4?(vWorld.y-vBed)/-ray.y:1e4,toSide=sideExit(vWorld,ray);
   float path=min(toFloor,toSide);
   vec3 hit=vWorld+ray*path;
   vec2 at=vec2((hit.x+12.)/24.,(6.065-hit.z)/12.13);
   float depthAbove=max(vH-vBed,.02);
   vec2 split=vec2(.0004,.0008)*depthAbove;
   vec3 caustic=vec3(texture2D(uCaustics,at-split).r,texture2D(uCaustics,at).r,texture2D(uCaustics,at+split).r);
   // Lines of light are far brighter than the sheet between them.
   caustic=caustic/(1.+caustic*.22);
   vec3 focused=caustic*caustic;
   vec3 sand=vec3(.62,.58,.5)*(.3+.3*caustic+.3*focused)*exp(-vec3(.9,.13,.06)*depthAbove*.5);
   vec3 through=exp(-WATER_ABSORB*path);
   vec3 col=(toFloor<toSide?sand:vec3(.05,.2,.26))*through+vec3(.003,.072,.102)*(.62+.38*shadow)*(1.-through);
   // The sea-end wall, seen through the glass at a slant, goes pale toward the sand.
   float downWall=clamp((vH-vWorld.y)/max(vH-vBed,.1),0.,1.);
   col=mix(col,mix(vec3(.017,.087,.132),vec3(.12,.19,.23),downWall*downWall),abs(n.x)*.6);
   float fromTop=vH-vWorld.y,foam=texture2D(uFoamTex,vTexUv).r,splat=smoothstep(.25,.6,textureLod(uFoamSplat,vTexUv,3.).r);
   // Bubble cloud hanging below the breaking surface, torn into wisps.
   float along=vWorld.x+vWorld.z;
   float wisp=fbm(vec3(along*3.2,vWorld.y*5.5,uTime*.35));
   float aerated=min(foam,.55);
   float cloud=aerated*1.5*exp(-fromTop*4.2/(.16+aerated))*smoothstep(.44,.6,wisp+aerated*.12);
   col=mix(col,vec3(1.12,1.16,1.18)*(.62+.38*shadow),clamp(cloud,0.,.72));
   float rim=(1.-smoothstep(0.,.012+.022*splat,fromTop))*max(clamp(foam,0.,.85),splat*.9);
   col=mix(col,vec3(1.3,1.33,1.36)*(.62+.38*shadow),rim);
   if(vDepth<.015)discard;
   gl_FragColor=vec4(col,1.);
   #include <colorspace_fragment>
  }`});
 const skirt=new THREE.Mesh(skirtGeo,skirtMat);skirt.frustumCulled=false;skirt.renderOrder=1;skirt.layers.set(1);scene.add(skirt);

 // Rising bubbles, seen through the water.
 const bubbleMat=new THREE.ShaderMaterial({vertexShader:BUBBLE_VERT,fragmentShader:BUBBLE_FRAG,uniforms:{uParticles:{value:null},uDisplay:shared.uDisplay,uWorld:shared.uWorld,uPixels:{value:720},uSeaEdge:shared.uSeaEdge},transparent:true,depthWrite:false});
 // Particles are scattered evenly through the texture, so every fourth is a fair sample
 // of what is under the surface. A million vertices a frame was not paying for itself.
 const bubbleGeo=new THREE.BufferGeometry();bubbleGeo.setAttribute('position',foamGeo.attributes.position);bubbleGeo.setDrawRange(0,FP*FP>>2);
 const bubbles=new THREE.Points(bubbleGeo,bubbleMat);bubbles.frustumCulled=false;scene.add(bubbles);

 // Fine droplets plus a much larger, faint pass for the soft mist veil over the rocks.
 const pGeo=new THREE.BufferGeometry();const pIdx=new Float32Array(P*P*3);for(let j=0;j<P;j++)for(let i=0;i<P;i++){const k=(j*P+i)*3;pIdx[k]=(i+.5)/P;pIdx[k+1]=(j+.5)/P;pIdx[k+2]=0;}
 pGeo.setAttribute('position',new THREE.BufferAttribute(pIdx,3));
 const pUniforms={uPos:{value:null},uVel:{value:null},uPixel:{value:1},uSizeMul:{value:1},uAlphaMul:{value:1},uStride:{value:1},uSeaEdge:shared.uSeaEdge};
 const pVert=`uniform sampler2D uPos,uVel;uniform float uPixel,uSizeMul,uAlphaMul,uStride,uSeaEdge;varying float vA;void main(){
  vec4 p=textureLod(uPos,position.xy,0.),v=textureLod(uVel,position.xy,0.);float seed=fract(v.w);
  if(p.w<=0.||seed>uStride||p.x<uSeaEdge){gl_Position=vec4(2.,2.,2.,1.);gl_PointSize=0.;vA=0.;return;}
  vec4 mv=modelViewMatrix*vec4(p.xyz,1.);gl_Position=projectionMatrix*mv;
  float fade=smoothstep(0.,.5,p.w);
  gl_PointSize=clamp((1.15+seed*seed*2.7)*uSizeMul*uPixel*42./-mv.z,1.,uSizeMul*uPixel*16.);
  vA=fade*uAlphaMul*(.45+seed*.5);}`;
 const pFrag=`varying float vA;void main(){vec2 c=gl_PointCoord-.5;float d=length(c)*2.;if(d>1.||vA<.0005)discard;float a=vA*pow(1.-d,1.4);gl_FragColor=vec4(vec3(1.15),a);\n#include <colorspace_fragment>\n}`;
 const dropletsU={...pUniforms,uSizeMul:{value:1.25},uAlphaMul:{value:1},uStride:{value:1}};
 const mistU={...pUniforms,uSizeMul:{value:6.5},uAlphaMul:{value:.045*Math.min((192/P)**1.3,1)},uStride:{value:.22}};
 // Camera-facing streaks one film-shutter long, so droplets read as crisp specks
 // rather than grains of rice. Anything thinner than a pixel fades by its coverage.
 const jetGeo=new THREE.InstancedBufferGeometry();
 jetGeo.setAttribute('position',new THREE.Float32BufferAttribute([-.5,-.5,0,.5,-.5,0,.5,.5,0,-.5,.5,0],3));jetGeo.setIndex([0,1,2,0,2,3]);
 const particleUV=new Float32Array(P*P*2);for(let i=0;i<P*P;i++){particleUV[i*2]=pIdx[i*3];particleUV[i*2+1]=pIdx[i*3+1];}
 jetGeo.setAttribute('aParticle',new THREE.InstancedBufferAttribute(particleUV,2));jetGeo.instanceCount=P*P;
 const jetVert=`uniform sampler2D uPos,uVel;uniform float uPixel,uSeaEdge;attribute vec2 aParticle;varying vec2 vJet;varying float vAlpha,vSeed;
 void main(){vec4 p=textureLod(uPos,aParticle,0.),v=textureLod(uVel,aParticle,0.);float seed=fract(v.w),size=seed*seed*seed*pow(.6,floor(v.w));vJet=position.xy*2.;vSeed=seed;
  if(p.w<=0.||p.x<uSeaEdge){gl_Position=vec4(2.,2.,2.,1.);vAlpha=0.;return;}
  vec4 mv=modelViewMatrix*vec4(p.xyz,1.);vec2 motion=(modelViewMatrix*vec4(v.xyz,0.)).xy;
  float speed=length(motion);vec2 axis=speed>.01?motion/speed:vec2(0.,1.),side=vec2(axis.y,-axis.x);
  float pixelWorld=2.*(-mv.z)/(projectionMatrix[1][1]*720.*uPixel);
  float real=.0025+size*.011,width=max(real,pixelWorld),trail=width+speed*.008;
  mv.xy+=side*position.x*width+axis*position.y*trail;
  gl_Position=projectionMatrix*mv;vAlpha=smoothstep(0.,.2,p.w)*min(real/pixelWorld,1.)*(.55+.45*seed);
 }`;
 const jetFrag=`varying vec2 vJet;varying float vAlpha,vSeed;
 void main(){float d=dot(vJet,vJet);if(d>1.||vAlpha<.002)discard;
  float core=pow(1.-d,.6);
  gl_FragColor=vec4(vec3(1.32,1.36,1.38),core*vAlpha);
#include <colorspace_fragment>
}`;
 const droplets=new THREE.Mesh(jetGeo,new THREE.ShaderMaterial({uniforms:dropletsU,vertexShader:jetVert,fragmentShader:jetFrag,transparent:true,depthWrite:false}));
 const mistGeo=new THREE.BufferGeometry();mistGeo.setAttribute('position',pGeo.attributes.position);mistGeo.setDrawRange(0,Math.round(P*P*mistU.uStride.value));
 const mist=new THREE.Points(mistGeo,new THREE.ShaderMaterial({uniforms:{...mistU,uStride:{value:1}},vertexShader:pVert,fragmentShader:pFrag,transparent:true,depthWrite:false}));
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
 const rippleMat=pass(RIPPLE,{uPrev:{value:null},uImpact:{value:impactRT.texture},uState:{value:null},uFoamTex:{value:null},uRoller:{value:null},uTime:{value:0},uDt:{value:1/60},uG:{value:G},uCell:{value:cellSize},uSource:{value:.00008}});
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
 function stepSim(dt,time){
  simMat.uniforms.uTime.value=time;simMat.uniforms.uDt.value=dt;
  for(const s of shores){
   const u=simMat.uniforms;u.uState.value=s.state[0].textures[0];u.uLedger.value=s.state[0].textures[1];u.uRoller.value=s.roller[0].texture;u.uReference.value=s.referenceTex;u.uBed.value=s.bedTex;
   // Falling spray only exists over the shore on show; the other solver sees still air.
   u.uImpulse.value=s===shore?impulseRT.texture:stillRT.texture;
   run(simMat,s.state[1]);s.state.reverse();
  }
 }
 const clock=createSimulationClock(solverHz,transportEvery,stepSim,stepTransport);
 function stepTransport(dt,time,withParticles){
  for(const s of shores){
   s.dispersion.step(s.state,s.roller[0].texture);
   resolveState(s);
   const r=rollerMat.uniforms;r.uState.value=s.physical.texture;r.uBed.value=s.bedTex;r.uPrev.value=s.roller[0].texture;r.uDt.value=dt;run(rollerMat,s.roller[1]);s.roller.reverse();
  }
  scatterStrikes();run(impulseMat,impulseRT);
  for(const s of shores){
   const f=foamMat.uniforms;f.uState.value=s.physical.texture;f.uBed.value=s.bedTex;f.uPrev.value=s.foam[0].texture;f.uDt.value=dt;f.uImpact.value=s===shore?impactRT.texture:stillRT.texture;run(foamMat,s.foam[1]);s.foam.reverse();
  }
  updateFire();
  rippleAdvectMat.uniforms.uPrev.value=rippleRT[0].texture;rippleAdvectMat.uniforms.uState.value=shore.physical.texture;rippleAdvectMat.uniforms.uDt.value=dt;run(rippleAdvectMat,rippleRT[1]);
  const rip=rippleMat.uniforms;rip.uPrev.value=rippleRT[1].texture;rip.uState.value=shore.physical.texture;rip.uFoamTex.value=shore.foam[0].texture;rip.uRoller.value=shore.roller[0].texture;rip.uTime.value=time;rip.uDt.value=dt;run(rippleMat,rippleRT[0]);
  const tp=time/3.4,f0=tp%1,f1=(tp+.5)%1;
  flowMat.uniforms.uState.value=shore.physical.texture;flowMat.uniforms.uPrev.value=flowRT[0].texture;flowMat.uniforms.uDt.value=dt;
  flowMat.uniforms.uReset.value.set(f0<prevFrac[0]?1:0,f1<prevFrac[1]?1:0);prevFrac=[f0,f1];run(flowMat,flowRT[1]);flowRT.reverse();
  shared.uWeights.value.set(1-Math.abs(2*f0-1),1-Math.abs(2*f1-1));
  if(withParticles){
   sprayUniforms.uPos.value=particles[0].textures[0];sprayUniforms.uVel.value=particles[0].textures[1];sprayUniforms.uState.value=shore.physical.texture;sprayUniforms.uBed.value=shore.bedTex;sprayUniforms.uFoamTex.value=shore.foam[0].texture;sprayUniforms.uDt.value=dt;sprayUniforms.uTime.value=time;
   run(spraySim,particles[1]);particles.reverse();
   const w=foamSimMat.uniforms;w.uPrev.value=foamParticles[0].texture;w.uState.value=shore.physical.texture;w.uFoamTex.value=shore.foam[0].texture;w.uRoller.value=shore.roller[0].texture;w.uDt.value=dt;w.uTime.value=time;
   run(foamSimMat,foamParticles[1]);foamParticles.reverse();
   splatFoam();
  }
 }
 function publish(){
  resolveState();
  const time=clock.diagnostics().simTime;detail.update(time);
  baseMat.uniforms.uState.value=shore.physical.texture;baseMat.uniforms.uBed.value=shore.bedTex;run(baseMat,baseRT);
  blurX.uniforms.uRoller.value=shore.roller[0].texture;run(blurX,blurRT[0]);run(blurY,blurRT[1]);
  composeMat.uniforms.uRipple.value=rippleRT[0].texture;run(composeMat,displayRT);run(leanMat,displaceRT);run(normalMat,normalRT);
  shared.uState.value=shore.physical.texture;shared.uBedTex.value=shore.bedTex;shared.uFoamTex.value=shore.foam[0].texture;shared.uFlow.value=flowRT[0].texture;shared.uTime.value=time;
  for(const u of [dropletsU,mistU]){u.uPos.value=particles[0].textures[0];u.uVel.value=particles[0].textures[1];}
  bubbleMat.uniforms.uParticles.value=foamParticles[0].texture;
  caustics.render();
  renderer.setRenderTarget(null);
 }
 function snapshot(s=shore){
  const data=new Float32Array(Ns*Nw*4),ledger=new Float32Array(data.length),foam=new Float32Array(data.length),flow=new Float32Array(foam.length),spray=new Float32Array(P*P*4),sprayVelocity=new Float32Array(spray.length),sprayEvent=new Float32Array(spray.length),ripple=new Float32Array(data.length),whitewater=new Float32Array(FP*FP*4);
  renderer.readRenderTargetPixels(s.state[0],0,0,Ns,Nw,data);
  renderer.readRenderTargetPixels(s.state[0],0,0,Ns,Nw,ledger,undefined,1);
  renderer.readRenderTargetPixels(s.foam[0],0,0,Ns,Nw,foam);
  renderer.readRenderTargetPixels(flowRT[0],0,0,Ns,Nw,flow);
  renderer.readRenderTargetPixels(particles[0],0,0,P,P,spray);
  renderer.readRenderTargetPixels(particles[0],0,0,P,P,sprayVelocity,undefined,1);
  renderer.readRenderTargetPixels(particles[0],0,0,P,P,sprayEvent,undefined,2);
  renderer.readRenderTargetPixels(rippleRT[0],0,0,Ns,Nw,ripple);
  renderer.readRenderTargetPixels(foamParticles[0],0,0,FP,FP,whitewater);
  // Double precision on CPU preserves the sum of the stored FP32 components
  // for diagnostics; it is not a second, different simulated water volume.
  const physical=Float64Array.from(data);for(let k=0;k<data.length;k+=4)physical[k]=s.referenceData[k]+s.referenceData[k+1]+data[k];
  return {state:physical,stateRaw:data,reference:s.referenceData.slice(),ledger,foam,flow,spray,sprayVelocity,sprayEvent,ripple,whitewater,bed:s.bed,Ns,Nw,...clock.diagnostics()};
 }
 function getDiagnostics(sample=false,index=shores.indexOf(shore)){
  const result={...clock.diagnostics(),gravity:G,storage:SWE_STORAGE,cflKind:'reconstructed HLL face signal speeds'};
  if(!sample)return result;
  const s=shores[index],snap=snapshot(s),area=L*W/(Ns*Nw);
  let volume=0,source=0,correction=0,maxCfl=0,maxSpeed=0,minDepth=Infinity,nonfinite=0,foamMax=0,sprayCount=0,sprayAirborne=0,sprayMaxClearance=0,waterStrikes=0,solidStrikes=0,sprayRethrown=0,rippleMax=0,foamParticleCount=0,bubbleCount=0;
  for(let k=0;k<snap.state.length;k+=4){
   const a=snap.state,l=snap.ledger;
   for(let c=0;c<4;c++)if(!Number.isFinite(a[k+c])||!Number.isFinite(l[k+c]))nonfinite++;
   volume+=a[k]*area;source+=a[k+3]*area;correction+=l[k]*area;
   maxSpeed=Math.max(maxSpeed,l[k+1]);minDepth=Math.min(minDepth,l[k+2]);maxCfl=Math.max(maxCfl,l[k+3]);
  }
  for(let k=0;k<snap.foam.length;k+=4)foamMax=Math.max(foamMax,snap.foam[k]);
  for(let k=0;k<snap.ripple.length;k+=4){if(!Number.isFinite(snap.ripple[k]))nonfinite++;rippleMax=Math.max(rippleMax,Math.abs(snap.ripple[k]));}
  for(let k=0;k<snap.whitewater.length;k+=4){for(let c=0;c<4;c++)if(!Number.isFinite(snap.whitewater[k+c]))nonfinite++;if(snap.whitewater[k+3]>0){if(snap.whitewater[k+2]>0)bubbleCount++;else foamParticleCount++;}}
  for(let k=0;k<snap.spray.length;k+=4){if(snap.sprayEvent[k+3]>0)waterStrikes++;if(snap.sprayEvent[k+3]<0)solidStrikes++;if(snap.sprayVelocity[k+3]>=1&&snap.spray[k+3]>0)sprayRethrown++;}
  for(let k=0;k<snap.spray.length;k+=4)if(snap.spray[k+3]>0){sprayCount++;
   const x=Math.max(0,Math.min(Ns-1,Math.floor((snap.spray[k]+L/2)/L*Ns))),z=Math.max(0,Math.min(Nw-1,Math.floor((W/2-snap.spray[k+2])/W*Nw))),cell=4*(z*Ns+x);
   const clearance=snap.spray[k+1]-(snap.state[cell]+snap.bed[cell]);if(clearance>.15)sprayAirborne++;sprayMaxClearance=Math.max(sprayMaxClearance,clearance);
   for(let c=0;c<4;c++)if(!Number.isFinite(snap.spray[k+c])||!Number.isFinite(snap.sprayVelocity[k+c]))nonfinite++;
  }
  return {...result,initialVolume:s.initialVolume,volume,boundaryVolume:source,negativeDepthCorrectionVolume:correction,
   relativeMassResidual:(volume-s.initialVolume-source-correction)/s.initialVolume,
   maxCfl,maxSpeed,minDepthBeforeClamp:minDepth,nonfinite,foamMax,sprayCount,sprayAirborne,sprayMaxClearance,waterStrikes,solidStrikes,sprayRethrown,rippleMax,foamParticleCount,bubbleCount};
 }
 publish();
 return {
  prewarm(seconds,count){
   const remaining=Math.max(0,Math.ceil(seconds*solverHz)-clock.diagnostics().simSteps);
   clock.step(Math.min(count,remaining),clock.diagnostics().simTime>seconds-7);publish();return remaining<=count;
  },
  update(dt){clock.update(dt);publish();},
  stepTicks(count){clock.step(count);publish();},
  // Show another shore. Nothing restarts: its solver has been running all along.
  setShore(index){shore=shores[index];publish();},
  reset({forcing=true,stateData=null,waveScale=1}={}){
   if(!Number.isFinite(waveScale)||waveScale<0)throw new RangeError('Invalid wave scale');
   clock.reset();prevFrac=[0,0];simMat.uniforms.uForcing.value=Number(forcing);
   simMat.uniforms.uWaveScale.value=waveScale;
   if(stateData&&stateData.length!==Ns*Nw*4)throw new RangeError('Initial state shape');
   for(const s of shores){s.setReference(stateData);s.restart();}
   resetFire();
   for(const t of [...rippleRT,impactRT,impulseRT,...foamParticles])run(clearMat,t);
   for(const t of flowRT)run(flowInit,t);
   for(const t of particles)run(sprayInit,t);
   run(clearMat,foamSplatRT);
   shared.uWeights.value.set(0,1);publish();
  },
  snapshot,getDiagnostics,
  // Lands one synthetic strike on the next transport step, for the physics checks.
  strike(x,z,strength){pendingStrikes.push({x,z,strength});},
  setDebugMode(mode){shared.uDebugMode.value=mode;droplets.visible=mist.visible=mode===0;},
  render(camera){optics.render(camera);},
  setPixel(v){dropletsU.uPixel.value=v;mistU.uPixel.value=v;bubbleMat.uniforms.uPixels.value=v*720;},
 };
}
