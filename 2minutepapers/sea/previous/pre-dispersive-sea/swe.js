import {HMEAN} from './shore.js';
export const SWE_STORAGE='reference-v2';

// Depth-averaged shallow water: HLL fluxes with hydrostatic reconstruction, so waves steepen into
// real bores, wet and dry the beach, and reflect off the rocks and posts stamped into the bed.
export const SWE_SHADER=`
uniform sampler2D uState,uReference,uBed,uLedger,uImpulse;uniform vec2 uDxy;uniform ivec2 uN;uniform float uDt,uG,uEta,uTime,uForcing,uWaveScale;in vec2 vUv;
layout(location=0) out vec4 oState;layout(location=1) out vec4 oLedger;
const float EPS=.002;
vec3 flux(float hl,float ul,float vl,float hr,float ur,float vr,float depthJump,bool leftSelf,out float waveBound){
 float cl=sqrt(uG*hl),cr=sqrt(uG*hr),us=.5*(ul+ur)+cl-cr,cs=.5*(cl+cr)+.25*(ul-ur);
 float sl=hl<EPS?ur-2.*cr:min(ul-cl,us-cs),sr=hr<EPS?ul+2.*cl:max(ur+cr,us+cs);
 waveBound=max(abs(sl),abs(sr));
 // Exact equilibrium avoids roundoff from dividing identical HLL pressures.
 // Return the pressure residual directly: later subtraction can be fused by
 // a GPU compiler, leaving a nonzero rounding residual even for equal terms.
 if(depthJump==0.&&ul==0.&&ur==0.)return vec3(0.);
 float hSelf=leftSelf?hl:hr;
 if(hl<EPS&&hr<EPS)return vec3(0.,-.5*uG*hSelf*hSelf,0.);
 // Form pressure differences before the HLL combination. Factoring the
 // square difference avoids subtracting two O(g*h*h) numbers afterwards.
 float pressureJump=.5*uG*depthJump*(hr+hl);
 float pl=leftSelf?0.:-pressureJump,pr=leftSelf?pressureJump:0.;
 float ql=hl*ul,qr=hr*ur,mass,momentum;
 if(sl>=0.){mass=ql;momentum=ql*ul+pl;}
 else if(sr<=0.){mass=qr;momentum=qr*ur+pr;}
 else{
  // Keep the shared mass flux independent of the cell-local pressure
  // residual, including in the shader compiler's scalar expression graph.
  mass=(sr*ql-sl*qr+sl*sr*depthJump)/(sr-sl);
  momentum=(sr*(ql*ul+pl)-sl*(qr*ur+pr)+sl*sr*(qr-ql))/(sr-sl);
 }
 return vec3(mass,momentum,mass>0.?mass*vl:mass*vr);
}
void cell(ivec2 c,out float h,out vec2 v,out float b,out float etaChange){
 ivec2 k=clamp(c,ivec2(0),uN-1);vec4 s=texelFetch(uState,k,0);
 vec4 reference=texelFetch(uReference,k,0);
 h=max(reference.x+(reference.y+s.x),0.);b=texelFetch(uBed,k,0).x;
 // The initial surface is stored relative to one common datum. Computing
 // its difference directly preserves a lake at rest without a deadband.
 etaChange=reference.z+s.x;
 v=h>EPS?s.yz/h:vec2(0.);
 if(c.x<0&&uForcing>.5){
  // Specify the incoming shallow-water characteristic, preserve the outgoing
  // one. Returning waves can leave the flume instead of meeting a rigid wall.
  float y=(float(k.y)+.5)*uDxy.y,h0=max(${HMEAN.toFixed(2)}-b,.1),c0=sqrt(uG*h0);
  float eta=uEta+uWaveScale*(.05*sin(y*.7+uTime*.43)+.035*sin(y*1.9-uTime*.7));
  float targetH=max(eta-b,EPS),targetC=sqrt(uG*targetH);
  float amp=.95+.24*sin(uTime*.37+1.)+.13*sin(uTime*.83);
  float variance=uWaveScale*uWaveScale*(.5*pow(amp/1.2,2.)*(1.+.3*.3+.08*.08)+.5*(.05*.05+.035*.035));
  // Second-order return current for the mean transport of a simple wave.
  float returnSpeed=.75*c0*variance/(h0*h0);
  float incoming=4.*targetC-2.*c0-returnSpeed;
  float outgoing=v.x-2.*sqrt(uG*h);
  v.x=.5*(incoming+outgoing);
  float waveSpeed=max(.25*(incoming-outgoing),0.),ghostH=waveSpeed*waveSpeed/uG;
  etaChange+=ghostH-h;h=ghostH;
 }else if(c.x!=k.x)v.x=-v.x;
 if(c.y!=k.y)v.y=-v.y;
}
void reconstruct(float h0,float b0,float eta0,float h1,float b1,float eta1,out float hl,out float hr,out float depthJump){
 // Both sides use the same face bed and the represented surface difference.
 // Subtracting separately rounded full depths otherwise creates a tiny
 // fictitious slope near shoreline cells, even from an exactly level start.
 float faceH=h0-max(b1-b0,0.),jump=eta1-eta0;
 hl=max(0.,faceH);hr=max(0.,faceH+jump);
 // Retain the small difference in both the mass diffusion and pressure
 // terms; subtracting the rounded full face depths would quantize it away.
 depthJump=hl>0.?(hr>0.?jump:-hl):hr;
}
void main(){
 ivec2 c=ivec2(gl_FragCoord.xy);float hC,bC,eC,hE,bE,eE,hW,bW,eW,hN,bN,eN,hS,bS,eS;vec2 vC,vE,vW,vN,vS;
 cell(c,hC,vC,bC,eC);cell(c+ivec2(1,0),hE,vE,bE,eE);cell(c-ivec2(1,0),hW,vW,bW,eW);cell(c+ivec2(0,1),hN,vN,bN,eN);cell(c-ivec2(0,1),hS,vS,bS,eS);
 float hl,hr,dh,be,bw,bn,bs;reconstruct(hC,bC,eC,hE,bE,eE,hl,hr,dh);
 // The common +g*hC²/2 terms cancel in each opposite-face difference.
 // Subtract the reconstructed pressure first to preserve that cancellation.
 vec3 fe=flux(hl,vC.x,vC.y,hr,vE.x,vE.y,dh,true,be);
 reconstruct(hW,bW,eW,hC,bC,eC,hl,hr,dh);
 vec3 fw=flux(hl,vW.x,vW.y,hr,vC.x,vC.y,dh,false,bw);
 reconstruct(hC,bC,eC,hN,bN,eN,hl,hr,dh);
 vec3 fn=flux(hl,vC.y,vC.x,hr,vN.y,vN.x,dh,true,bn);
 reconstruct(hS,bS,eS,hC,bC,eC,hl,hr,dh);
 vec3 fs=flux(hl,vS.y,vS.x,hr,vC.y,vC.x,dh,false,bs);
 vec4 s=texelFetch(uState,c,0),ledger=texelFetch(uLedger,c,0);
 // Diagnostic only: include the reconstructed HLL and actual ghost states.
 // Fixed timesteps and the depth clamp remain; this is not adaptive control.
 float cfl=uDt*(max(be,bw)/uDxy.x+max(bn,bs)/uDxy.y);
 ledger.a=max(ledger.a,cfl);ledger.g=max(ledger.g,length(vC));
 s.x-=uDt/uDxy.x*(fe.x-fw.x)+uDt/uDxy.y*(fn.x-fs.x);
 s.y-=uDt/uDxy.x*(fe.y-fw.y)+uDt/uDxy.y*(fn.z-fs.z);
 s.z-=uDt/uDxy.x*(fe.z-fw.z)+uDt/uDxy.y*(fn.y-fs.y);
 // Accumulate depth changes around a fixed initial-depth reference. A tiny
 // per-tick flux must not be rounded away by adding it to the full tank depth.
 vec2 reference=texelFetch(uReference,c,0).xy;
 float depth=reference.x+(reference.y+s.x);
 ledger.b=min(ledger.b,depth);ledger.r+=max(-depth,0.);
 s.x=max(s.x,-(reference.x+reference.y));depth=max(depth,0.);
 if(depth<EPS){s.yz=vec2(0.);}else{
  // Spray falling back presses on the surface. Momentum only: the volume ledger is untouched.
  vec2 v=s.yz/depth+uDt*texelFetch(uImpulse,c,0).xy;float sp=length(v);
  v/=1.+uDt*uG*.0011*sp/pow(max(depth,.02),1.333);
  s.yz=v*depth;
 }
 // Signed external-volume ledger. Internal shared-face fluxes cancel between
 // cells; all water added/removed here crosses the open offshore boundary.
 if(c.x==0)s.w+=uDt/uDxy.x*fw.x;
 oState=s;oLedger=ledger;
}`;

