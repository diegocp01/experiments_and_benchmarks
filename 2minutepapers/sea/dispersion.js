import * as THREE from 'three';

// Hydrostatic water sends every disturbance at sqrt(g*h), so ripples race across
// the surface like a shiver through gel. Real short waves are far slower. This
// adds the non-hydrostatic pressure of a Madsen-Sorensen Boussinesq model. The
// momentum change dQ from the hydrostatic solver becomes
//   dq = dQ + (h/3) grad(phi),   phi/h - (B+1/3) div(h grad(phi)) = div(dQ)
// On a flat bed that gives w^2 = g h k^2 (1+B(kh)^2) / (1+(B+1/3)(kh)^2). B is
// chosen to stay near true Airy waves from long swell to deep short waves, rather
// than the usual 1/15, which runs well ahead of them once the wave is much shorter
// than the depth. The water volume is unchanged. Only the potential part of the
// flow is touched, so eddies keep their spin.
export const DISPERSION_B=.025;
const F=2;

const ASSEMBLE=`
uniform sampler2D uState,uReference,uMomentum,uRoller;
void main(){
 ivec2 c=ivec2(gl_FragCoord.xy)*${F};vec2 dq=vec2(0.);float depth=0.,open=0.;
 for(int j=0;j<${F};j++)for(int i=0;i<${F};i++){
  ivec2 q=c+ivec2(i,j);vec4 s=texelFetch(uState,q,0);vec2 r=texelFetch(uReference,q,0).xy;
  float h=max(r.x+(r.y+s.x),0.);
  dq+=s.yz-texelFetch(uMomentum,q,0).yz;depth+=h;
  // A breaking front is turbulent and close to hydrostatic: the standard hybrid
  // switches the dispersive pressure off there so the bore cannot ring.
  open+=h*(1.-min(texelFetch(uRoller,q,0).r*2.,1.));
 }
 // The momentum change is scaled with the open depth so the operator below stays
 // the adjoint of its right-hand side, which is what keeps the correction stable.
 gl_FragColor=vec4(dq*open/max(depth,1e-3)/${(F*F).toFixed(1)},open/${(F*F).toFixed(1)},0.);
}`;
// Level texels hold phi, depth, right-hand side and residual.
const RIGHT_SIDE=`
uniform sampler2D uDelta,uLevel;uniform vec2 uCell;
void main(){
 ivec2 c=ivec2(gl_FragCoord.xy),hi=textureSize(uDelta,0)-ivec2(1),ex=ivec2(1,0),ey=ivec2(0,1);
 float div=(texelFetch(uDelta,min(c+ex,hi),0).x-texelFetch(uDelta,max(c-ex,ivec2(0)),0).x)/(2.*uCell.x)
          +(texelFetch(uDelta,min(c+ey,hi),0).y-texelFetch(uDelta,max(c-ey,ivec2(0)),0).y)/(2.*uCell.y);
 gl_FragColor=vec4(texelFetch(uLevel,c,0).r,texelFetch(uDelta,c,0).z,div,0.);
}`;
const RELAX=`
uniform sampler2D uLevel;uniform vec2 uK;uniform float uOmega;
float face(float a,float b){return 2.*a*b/max(a+b,1e-4);}
void main(){
 ivec2 c=ivec2(gl_FragCoord.xy),hi=textureSize(uLevel,0)-ivec2(1),ex=ivec2(1,0),ey=ivec2(0,1);
 vec4 m=texelFetch(uLevel,c,0);
 if(m.g<.05){gl_FragColor=vec4(0.,m.g,m.b,0.);return;}
 vec4 e=texelFetch(uLevel,min(c+ex,hi),0),w=texelFetch(uLevel,max(c-ex,ivec2(0)),0),n=texelFetch(uLevel,min(c+ey,hi),0),s=texelFetch(uLevel,max(c-ey,ivec2(0)),0);
 float fe=face(m.g,e.g)*uK.x,fw=face(m.g,w.g)*uK.x,fn=face(m.g,n.g)*uK.y,fs=face(m.g,s.g)*uK.y;
 float diag=1./m.g+fe+fw+fn+fs,rest=m.b+fe*e.r+fw*w.r+fn*n.r+fs*s.r;
 gl_FragColor=vec4(mix(m.r,rest/diag,uOmega),m.g,m.b,rest-diag*m.r);
}`;
const RESTRICT=`
uniform sampler2D uFine;
void main(){
 ivec2 c=ivec2(gl_FragCoord.xy)*2,hi=textureSize(uFine,0)-ivec2(1);
 vec4 a=texelFetch(uFine,c,0),b=texelFetch(uFine,min(c+ivec2(1,0),hi),0),d=texelFetch(uFine,min(c+ivec2(0,1),hi),0),e=texelFetch(uFine,min(c+ivec2(1,1),hi),0);
 gl_FragColor=vec4(0.,.25*(a.g+b.g+d.g+e.g),.25*(a.a+b.a+d.a+e.a),0.);
}`;
const CORRECT=`
uniform sampler2D uLevel,uCoarse;varying vec2 vUv;
void main(){
 vec4 m=texelFetch(uLevel,ivec2(gl_FragCoord.xy),0);
 gl_FragColor=vec4(m.g<.05?0.:m.r+texture2D(uCoarse,vUv).r,m.g,m.b,0.);
}`;
// Velocity change on the coarse grid, from the same face depths the solve used.
const ACCELERATION=`
uniform sampler2D uLevel;uniform vec2 uCell;
float face(float a,float b){return 2.*a*b/max(a+b,1e-4);}
void main(){
 ivec2 c=ivec2(gl_FragCoord.xy),hi=textureSize(uLevel,0)-ivec2(1),ex=ivec2(1,0),ey=ivec2(0,1);
 vec4 m=texelFetch(uLevel,c,0);
 if(m.g<.05){gl_FragColor=vec4(0.);return;}
 vec4 e=texelFetch(uLevel,min(c+ex,hi),0),w=texelFetch(uLevel,max(c-ex,ivec2(0)),0),n=texelFetch(uLevel,min(c+ey,hi),0),s=texelFetch(uLevel,max(c-ey,ivec2(0)),0);
 vec2 a=vec2(face(m.g,e.g)*(e.r-m.r)+face(m.g,w.g)*(m.r-w.r),face(m.g,n.g)*(n.r-m.r)+face(m.g,s.g)*(m.r-s.r))/(6.*uCell*m.g);
 float size=length(a);if(size>.25)a*=.25/size;
 gl_FragColor=vec4(a,0.,0.);
}`;
const APPLY=`
uniform sampler2D uState,uLedger,uReference,uAcceleration,uRoller;in vec2 vUv;
layout(location=0) out vec4 oState;layout(location=1) out vec4 oLedger;
void main(){
 ivec2 c=ivec2(gl_FragCoord.xy);vec4 s=texelFetch(uState,c,0);vec2 r=texelFetch(uReference,c,0).xy;
 float depth=max(r.x+(r.y+s.x),0.);
 if(depth>.002)s.yz+=depth*(1.-min(texelFetch(uRoller,c,0).r*2.,1.))*texture(uAcceleration,vUv).xy;
 oState=s;oLedger=texelFetch(uLedger,c,0);
}`;

export function buildDispersion({Ns,Nw,L,W,makeRT,pass,run,referenceTex,vertex}){
 const levels=[];
 for(let w=Math.round(Ns/F),h=Math.round(Nw/F),i=0;Math.min(w,h)>=4&&i<4;w=Math.ceil(w/2),h=Math.ceil(h/2),i++){
  const dx=L/w,dz=W/h;
  levels.push({w,h,rt:[makeRT(w,h),makeRT(w,h)],k:new THREE.Vector2((DISPERSION_B+1/3)/(dx*dx),(DISPERSION_B+1/3)/(dz*dz))});
 }
 const top=levels[0],delta=makeRT(top.w,top.h),acceleration=makeRT(top.w,top.h),momentum=makeRT(Ns,Nw);
 const assemble=pass(ASSEMBLE,{uState:{value:null},uReference:{value:referenceTex},uMomentum:{value:momentum.texture},uRoller:{value:null}});
 const rightSide=pass(RIGHT_SIDE,{uDelta:{value:delta.texture},uLevel:{value:null},uCell:{value:new THREE.Vector2(L/top.w,W/top.h)}});
 const relax=pass(RELAX,{uLevel:{value:null},uK:{value:new THREE.Vector2()},uOmega:{value:.8}});
 const restrict=pass(RESTRICT,{uFine:{value:null}});
 const correct=pass(CORRECT,{uLevel:{value:null},uCoarse:{value:null}});
 const accelerate=pass(ACCELERATION,{uLevel:{value:null},uCell:{value:new THREE.Vector2(L/top.w,W/top.h)}});
 const copy=pass(`uniform sampler2D uState;void main(){gl_FragColor=texelFetch(uState,ivec2(gl_FragCoord.xy),0);}`,{uState:{value:null}});
 const clear=pass(`void main(){gl_FragColor=vec4(0.);}`,{});
 const apply=new THREE.ShaderMaterial({glslVersion:THREE.GLSL3,depthTest:false,depthWrite:false,vertexShader:vertex,fragmentShader:APPLY,
  uniforms:{uState:{value:null},uLedger:{value:null},uReference:{value:referenceTex},uAcceleration:{value:acceleration.texture},uRoller:{value:null}}});
 function smooth(level,count,omega){
  relax.uniforms.uK.value.copy(level.k);relax.uniforms.uOmega.value=omega;
  for(let n=0;n<count;n++){relax.uniforms.uLevel.value=level.rt[0].texture;run(relax,level.rt[1]);level.rt.reverse();}
 }
 function cycle(i){
  const level=levels[i];
  if(i===levels.length-1){smooth(level,12,.8);return;}
  smooth(level,2,.8);smooth(level,1,0);
  restrict.uniforms.uFine.value=level.rt[0].texture;run(restrict,levels[i+1].rt[0]);
  cycle(i+1);
  correct.uniforms.uLevel.value=level.rt[0].texture;correct.uniforms.uCoarse.value=levels[i+1].rt[0].texture;run(correct,level.rt[1]);level.rt.reverse();
  smooth(level,2,.8);
 }
 function remember(stateTexture){copy.uniforms.uState.value=stateTexture;run(copy,momentum);}
 return {
  step(state,roller){
   assemble.uniforms.uState.value=state[0].textures[0];assemble.uniforms.uRoller.value=roller;run(assemble,delta);
   rightSide.uniforms.uLevel.value=top.rt[0].texture;run(rightSide,top.rt[1]);top.rt.reverse();
   cycle(0);
   accelerate.uniforms.uLevel.value=top.rt[0].texture;run(accelerate,acceleration);
   const u=apply.uniforms;u.uState.value=state[0].textures[0];u.uLedger.value=state[0].textures[1];u.uRoller.value=roller;
   run(apply,state[1]);state.reverse();
   remember(state[0].textures[0]);
  },
  reset(state){
   for(const level of levels)for(const t of level.rt)run(clear,t);
   run(clear,delta);run(clear,acceleration);remember(state[0].textures[0]);
  },
 };
}
