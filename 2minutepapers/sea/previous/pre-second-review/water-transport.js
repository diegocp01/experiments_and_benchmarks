import {L,W} from './shore.js';

const LINEAR_SAMPLE=`
vec4 sampleLinear(sampler2D source,vec2 uv){
 ivec2 size=textureSize(source,0);vec2 p=uv*vec2(size)-.5;
 ivec2 c=ivec2(floor(p));vec2 f=fract(p);ivec2 lo=ivec2(0),hi=size-1;
 vec4 a=texelFetch(source,clamp(c,lo,hi),0),b=texelFetch(source,clamp(c+ivec2(1,0),lo,hi),0);
 vec4 d=texelFetch(source,clamp(c+ivec2(0,1),lo,hi),0),e=texelFetch(source,clamp(c+ivec2(1,1),lo,hi),0);
 return mix(mix(a,b,f.x),mix(d,e,f.x),f.y);
}
`;

// R: foam, G: stationary wetness, B: spray source, A: recent contact elevation.
export const FOAM=LINEAR_SAMPLE+`
uniform sampler2D uState,uBed,uPrev;uniform vec2 uTexel,uWorld;uniform float uDt;varying vec2 vUv;
ivec2 clampCell(ivec2 c){return clamp(c,ivec2(0),textureSize(uState,0)-ivec2(1));}
vec4 stateAt(ivec2 c){return texelFetch(uState,clampCell(c),0);}
float bedAt(ivec2 c){return texelFetch(uBed,clampCell(c),0).x;}
float wetEtaAt(ivec2 c,float etaC){vec4 s=stateAt(c);return s.x>.012?s.x+bedAt(c):etaC;}
vec2 velAt(ivec2 c){vec4 s=stateAt(c);return s.x>.012?s.yz/max(s.x,.06):vec2(0.);}
void main(){
 ivec2 size=textureSize(uState,0),c=clampCell(ivec2(vUv*vec2(size)));
 vec4 st=stateAt(c);float h=st.x,etaC=h+bedAt(c);vec2 v=st.yz/max(h,.06);
 vec4 prev=sampleLinear(uPrev,vUv-v*uDt/uWorld);
 vec2 cell=uWorld/vec2(size);ivec2 dx=ivec2(1,0),dy=ivec2(0,1);
 // Dry solid tops are not a free surface. Read cell values, not a linear mix of wet and dry eta.
 float ex=(wetEtaAt(c+dx,etaC)-wetEtaAt(c-dx,etaC))/(2.*cell.x);
 float ey=(wetEtaAt(c+dy,etaC)-wetEtaAt(c-dy,etaC))/(2.*cell.y);
 float div=(velAt(c+dx).x-velAt(c-dx).x)/(2.*cell.x)+(velAt(c+dy).y-velAt(c-dy).y)/(2.*cell.y);
 float bx=(bedAt(c+dx*2)-bedAt(c-dx*2))/(4.*cell.x),by=(bedAt(c+dy*2)-bedAt(c-dy*2))/(4.*cell.y);
 float wetNow=smoothstep(.015,.05,h),speed=length(v),steep=length(vec2(ex,ey)),bedSlope=length(vec2(bx,by));
 float downSlope=-(ex*v.x+ey*v.y)/max(steep*speed,.0001);
 // This is a cosmetic breaking proxy; its zero-flow source is exactly zero.
 float crest=smoothstep(.13,.42,steep)*smoothstep(.05,.65,downSlope)*smoothstep(.2,.8,speed);
 float converge=smoothstep(.25,1.1,-div);
 // An obstacle-facing front receives impact foam; tangential and retreating
 // flow do not. This remains a shallow-water visual proxy for 3D impact.
 float intoSlope=max(dot(v,vec2(bx,by))/max(bedSlope,.0001),0.);
 float impact=smoothstep(.65,2.7,intoSlope)*smoothstep(.55,2.4,bedSlope);
 float swash=smoothstep(.8,3.4,speed)*(1.-smoothstep(.1,.75,h));
 float maker=smoothstep(1.5,3.6,vUv.x*uWorld.x);
 float src=(crest*.68+converge*.14+impact*1.5+swash*.07)*wetNow*maker*(1.-min(prev.r,1.)*.7);
 float foam=prev.r+uDt*src;
 foam*=exp(-uDt*mix(.5,.62,smoothstep(.5,2.2,h)));
 // Equivalent to the old 0.86 multiplier at 60 Hz, now a rate per simulated second.
 foam*=exp(-uDt*9.049373*(1.-wetNow));
 // Contact elevation is sampled from actual wet neighbours, including cells
 // beside vertical stone. Keep the history fixed in world space, not advected.
 vec4 previousContact=sampleLinear(uPrev,vUv);float contact=0.,reach=0.;
 for(int j=-1;j<=1;j++)for(int i=-1;i<=1;i++){
  ivec2 q=clampCell(c+ivec2(i,j));vec4 s=stateAt(q);
  if(s.x>.025){contact=1.;reach=max(reach,s.x+bedAt(q));}
 }
 float wet=max(previousContact.g*exp(-uDt*.11),contact);
 float wetHeight=max(reach,max(previousContact.a-uDt*.055,0.));
 float energy=clamp(impact*.9+crest*.08,0.,1.)*wetNow*maker;
 gl_FragColor=vec4(min(foam,1.25),wet,energy,wetHeight);
}`;

// Two staggered coordinate fields carried by the flow, so foam texture moves and stretches with the water.
export const FLOW=LINEAR_SAMPLE+`
uniform sampler2D uState,uPrev;uniform vec2 uWorld,uReset;uniform float uDt;varying vec2 vUv;
void main(){
 vec4 st=sampleLinear(uState,vUv);vec2 v=st.yz/max(st.x,.08);
 vec4 f=sampleLinear(uPrev,vUv-v*uDt/uWorld);vec2 me=vUv*uWorld;
 if(uReset.x>.5)f.xy=me;if(uReset.y>.5)f.zw=me;
 gl_FragColor=f;
}`;

export const SPRAY_SIM=`
precision highp float;precision highp sampler2D;
uniform sampler2D uPos,uVel,uState,uBed,uFoamTex;uniform float uDt,uTime,uG;
in vec2 vUv;layout(location=0) out vec4 oPos;layout(location=1) out vec4 oVel;
float hash(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
vec2 uvOf(vec3 p){return vec2((p.x+${(L/2).toFixed(2)})/${L.toFixed(2)},(${(W/2).toFixed(3)}-p.z)/${W.toFixed(3)});}
void main(){
 vec4 p=texture(uPos,vUv),v=texture(uVel,vUv);float seed=v.w;
 if(p.w<=0.){
  vec2 r=vUv*vec2(913.,717.)+fract(uTime*vec2(1.37,2.91))*411.;
  vec2 at=vec2(hash(r),hash(r+17.3));
  float e=texture(uFoamTex,at).b;
  float p60=clamp(e*e*.32+e*.03,0.,.999);
  float pBirth=1.-pow(1.-p60,60.*uDt);
  if(hash(r+41.7)<pBirth){
   vec4 st=texture(uState,at);float b=texture(uBed,at).x;vec2 fl=st.yz/max(st.x,.1);
   float a=hash(r+3.1)*6.2832,sp=hash(r+7.7),up=(.4+pow(hash(r+9.3),2.)*3.9)*(.35+e);
   p=vec4(at.x*${L.toFixed(2)}-${(L/2).toFixed(2)},b+st.x+.03,${(W/2).toFixed(3)}-at.y*${W.toFixed(3)},.45+hash(r+5.2)*1.5);
   v=vec4(fl.x*.62+cos(a)*sp*.95,up,-fl.y*.62+sin(a)*sp*.95,seed);
  }else{p=vec4(0.,-50.,0.,0.);}
 }else{
  v.y-=uG*uDt;v.xyz*=exp(-uDt*(.45+seed*.9));
  p.xyz+=v.xyz*uDt;p.w-=uDt;
  vec2 at=uvOf(p.xyz);
  if(at.x<0.||at.x>1.||at.y<0.||at.y>1.)p.w=0.;
  else if(v.y<0.){vec4 st=texture(uState,at);if(p.y<st.x+texture(uBed,at).x-.02)p.w=0.;}
 }
 oPos=p;oVel=v;
}`;

