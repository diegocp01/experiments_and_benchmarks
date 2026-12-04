import {HMEAN} from './shore.js';

// Depth-averaged shallow water: HLL fluxes with hydrostatic reconstruction, so waves steepen into
// real bores, wet and dry the beach, and reflect off the rocks and posts stamped into the bed.
export const SWE_SHADER=`
uniform sampler2D uState,uBed,uLedger;uniform vec2 uDxy;uniform ivec2 uN;uniform float uDt,uG,uEta,uTime,uForcing;in vec2 vUv;
layout(location=0) out vec4 oState;layout(location=1) out vec4 oLedger;
const float EPS=.002;
vec3 flux(float hl,float ul,float vl,float hr,float ur,float vr,float hSelf){
 // Exact equilibrium avoids roundoff from dividing identical HLL pressures.
 // Return the pressure residual directly: later subtraction can be fused by
 // a GPU compiler, leaving a nonzero rounding residual even for equal terms.
 if(hl==hr&&ul==0.&&ur==0.)return vec3(0.);
 if(hl<EPS&&hr<EPS)return vec3(0.,-.5*uG*hSelf*hSelf,0.);
 float cl=sqrt(uG*hl),cr=sqrt(uG*hr),us=.5*(ul+ur)+cl-cr,cs=.5*(cl+cr)+.25*(ul-ur);
 float sl=hl<EPS?ur-2.*cr:min(ul-cl,us-cs),sr=hr<EPS?ul+2.*cl:max(ur+cr,us+cs);
 vec2 fl=vec2(hl*ul,hl*ul*ul+.5*uG*hl*hl),fr=vec2(hr*ur,hr*ur*ur+.5*uG*hr*hr),f;
 if(sl>=0.)f=fl;else if(sr<=0.)f=fr;else f=(sr*fl-sl*fr+sl*sr*(vec2(hr,hr*ur)-vec2(hl,hl*ul)))/(sr-sl);
 return vec3(f.x,f.y-.5*uG*hSelf*hSelf,f.x>0.?f.x*vl:f.x*vr);
}
void cell(ivec2 c,out float h,out vec2 v,out float b){
 ivec2 k=clamp(c,ivec2(0),uN-1);vec4 s=texelFetch(uState,k,0);h=s.x;b=texelFetch(uBed,k,0).x;
 v=h>EPS?s.yz/h:vec2(0.);
 if(c.x!=k.x)v.x=-v.x;if(c.y!=k.y)v.y=-v.y;
}
void reconstruct(float h0,float b0,float h1,float b1,out float hl,out float hr){
 float e0=h0+b0,e1=h1+b1,bf=max(b0,b1);
 // Subtracting the bed to initialize h and adding it back can differ by an
 // FP32 ulp. Equalize only that roundoff band, using the same face value on
 // both sides; otherwise a still lake launches tiny waves at every obstacle.
 if(h0>0.&&h1>0.&&abs(e0-e1)<=2e-7*max(1.,max(abs(e0),abs(e1)))){
  e0=.5*(e0+e1);e1=e0;
 }
 hl=max(0.,e0-bf);hr=max(0.,e1-bf);
}
void main(){
 ivec2 c=ivec2(gl_FragCoord.xy);float hC,bC,hE,bE,hW,bW,hN,bN,hS,bS;vec2 vC,vE,vW,vN,vS;
 cell(c,hC,vC,bC);cell(c+ivec2(1,0),hE,vE,bE);cell(c-ivec2(1,0),hW,vW,bW);cell(c+ivec2(0,1),hN,vN,bN);cell(c-ivec2(0,1),hS,vS,bS);
 float hl,hr;reconstruct(hC,bC,hE,bE,hl,hr);
 // The common +g*hC²/2 terms cancel in each opposite-face difference.
 // Subtract the reconstructed pressure first to preserve that cancellation.
 vec3 fe=flux(hl,vC.x,vC.y,hr,vE.x,vE.y,hl);
 reconstruct(hW,bW,hC,bC,hl,hr);
 vec3 fw=flux(hl,vW.x,vW.y,hr,vC.x,vC.y,hr);
 reconstruct(hC,bC,hN,bN,hl,hr);
 vec3 fn=flux(hl,vC.y,vC.x,hr,vN.y,vN.x,hl);
 reconstruct(hS,bS,hC,bC,hl,hr);
 vec3 fs=flux(hl,vS.y,vS.x,hr,vC.y,vC.x,hr);
 vec4 s=texelFetch(uState,c,0),ledger=texelFetch(uLedger,c,0);
 float cfl=uDt*((abs(vC.x)+sqrt(uG*hC))/uDxy.x+(abs(vC.y)+sqrt(uG*hC))/uDxy.y);
 ledger.a=max(ledger.a,cfl);ledger.g=max(ledger.g,length(vC));
 s.x-=uDt/uDxy.x*(fe.x-fw.x)+uDt/uDxy.y*(fn.x-fs.x);
 s.y-=uDt/uDxy.x*(fe.y-fw.y)+uDt/uDxy.y*(fn.z-fs.z);
 s.z-=uDt/uDxy.x*(fe.z-fw.z)+uDt/uDxy.y*(fn.y-fs.y);
 ledger.b=min(ledger.b,s.x);ledger.r+=max(-s.x,0.);
 s.x=max(s.x,0.);
 if(s.x<EPS){s.yz=vec2(0.);}else{
  vec2 v=s.yz/s.x;float sp=length(v);
  v/=1.+uDt*uG*.0011*sp/pow(max(s.x,.02),1.333);
  s.yz=v*s.x;
 }
 // Wave maker: relax the first metres toward the incoming swell.
 float x=(float(c.x)+.5)*uDxy.x,y=(float(c.y)+.5)*uDxy.y;
 if(x<2.&&uForcing>.5){
  float eta=uEta+.05*sin(y*.7+uTime*.43)+.035*sin(y*1.9-uTime*.7);
  float h=max(eta-bC,0.),amp=eta-${HMEAN.toFixed(2)};
  vec3 target=vec3(h,h*amp*sqrt(uG/max(${HMEAN.toFixed(2)}-bC,.5)),0.);
  float a0=.09*(1.-x/2.)*(1.-x/2.);
  // Preserve the old forcing at 1/330 s, but express relaxation in physical time.
  float a=1.-pow(1.-a0,330.*uDt);
  vec3 forced=mix(s.xyz,target,a);s.w+=forced.x-s.x;s.xyz=forced;
 }
 oState=s;oLedger=ledger;
}`;

