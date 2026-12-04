import {L,W} from './shore.js?v=sea-9';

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
uniform sampler2D uState,uBed,uPrev,uImpact;uniform vec2 uTexel,uWorld;uniform float uDt;varying vec2 vUv;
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
 float crest=smoothstep(.26,.62,steep)*smoothstep(.15,.7,downSlope)*smoothstep(.35,1.1,speed);
 float converge=smoothstep(.25,1.1,-div);
 // An obstacle-facing front receives impact foam; tangential and retreating
 // flow do not. This remains a shallow-water visual proxy for 3D impact.
 float intoSlope=max(dot(v,vec2(bx,by))/max(bedSlope,.0001),0.);
 float impact=smoothstep(.22,1.5,intoSlope)*smoothstep(.3,1.5,bedSlope);
 float swash=smoothstep(.8,3.4,speed)*(1.-smoothstep(.1,.75,h));
 float maker=smoothstep(1.5,3.6,vUv.x*uWorld.x);
 float src=(crest*.8+converge*.08+impact*1.2+swash*.05)*wetNow*maker*(1.-min(prev.r,1.)*.7);
 // Water being thrown about against a solid stays white for as long as the waves keep coming.
 float near=smoothstep(.02,.4,texelFetch(uBed,c,0).b);
 src+=near*(speed*.5+crest*.3)*wetNow*maker*(1.-min(prev.r,1.)*.7);
 float foam=prev.r+uDt*src;
 foam*=exp(-uDt*mix(mix(.62,.9,smoothstep(.5,2.2,h)),.34,near));
 // Equivalent to the old 0.86 multiplier at 60 Hz, now a rate per simulated second.
 foam*=exp(-uDt*9.049373*(1.-wetNow));
 // Droplets that fall back aerate the surface where they land.
 vec4 hit=texture2D(uImpact,vUv);
 foam+=min(hit.r*.0007,.1)*wetNow;
 // Contact elevation is sampled from actual wet neighbours, including cells
 // beside vertical stone. Keep the history fixed in world space, not advected.
 vec4 previousContact=sampleLinear(uPrev,vUv);float contact=0.,reach=0.;
 for(int j=-1;j<=1;j++)for(int i=-1;i<=1;i++){
  ivec2 q=clampCell(c+ivec2(i,j));vec4 s=stateAt(q);
  if(s.x>.025){contact=1.;reach=max(reach,s.x+bedAt(q));}
 }
 float wet=max(previousContact.g*exp(-uDt*.11),contact);
 float wetHeight=max(reach,max(previousContact.a-uDt*.055,0.));
 // Droplets striking dry stone or sand leave dark spots at the height they hit.
 if(hit.g>.05){wet=max(wet,min(hit.g*1.6,1.));wetHeight=max(wetHeight,hit.b/hit.g+.05);}
 float energy=max(clamp(impact+crest*.16+converge*crest*.1+near*min(speed*.28,.5),0.,1.)*wetNow*maker,prev.b*exp(-uDt*7.))*wetNow;
 gl_FragColor=vec4(min(foam,1.25),wet,energy,wetHeight);
}`;

// Where a wave has become too steep to hold its shape it is breaking. R: breaking
// intensity, carried with the water and fading over about a second behind the front.
export const ROLLER=LINEAR_SAMPLE+`
uniform sampler2D uState,uBed,uPrev;uniform vec2 uWorld;uniform float uDt;varying vec2 vUv;
float wetEta(ivec2 c,float fallback){c=clamp(c,ivec2(0),textureSize(uState,0)-ivec2(1));float h=texelFetch(uState,c,0).x;return h>.012?h+texelFetch(uBed,c,0).x:fallback;}
void main(){
 ivec2 c=ivec2(gl_FragCoord.xy),ex=ivec2(2,0),ey=ivec2(0,2);vec4 st=texelFetch(uState,c,0);float h=st.x,eta=h+texelFetch(uBed,c,0).x;
 vec2 cell=uWorld/vec2(textureSize(uState,0));
 vec2 slope=vec2(wetEta(c+ex,eta)-wetEta(c-ex,eta),wetEta(c+ey,eta)-wetEta(c-ey,eta))/(4.*cell);
 float source=smoothstep(.42,.85,length(slope))*smoothstep(.02,.08,h);
 float carried=sampleLinear(uPrev,vUv-st.yz/max(h,.06)*uDt/uWorld).r*exp(-uDt/.7);
 gl_FragColor=vec4(max(source,carried),0.,0.,0.);
}`;

// Two staggered coordinate fields carried by the flow, so foam texture moves and stretches with the water.
export const FLOW=LINEAR_SAMPLE+`
uniform sampler2D uState,uPrev;uniform vec2 uWorld,uReset;uniform float uDt;varying vec2 vUv;
void main(){
 vec4 st=sampleLinear(uState,vUv);vec2 v=st.yz/max(st.x,.08);
 vec4 f=sampleLinear(uPrev,vUv-v*uDt/uWorld);vec2 me=vUv*uWorld;
 // Coordinates ease back toward rest, so hard shear beside a rock stretches the bubble net
 // into a limited streak instead of marbling it. It still drifts with the water.
 f+=(vec4(me,me)-f)*(1.-exp(-uDt/1.2));
 if(uReset.x>.5)f.xy=me;if(uReset.y>.5)f.zw=me;
 gl_FragColor=f;
}`;

// Spray state is position+life, velocity+(seed+generation), and a one-step event
// recording where a droplet struck and with how much momentum (water +, solid -).
export const SPRAY_SIM=`
precision highp float;precision highp sampler2D;
uniform sampler2D uPos,uVel,uState,uBed,uFoamTex,uImpact;uniform float uDt,uTime,uG,uMassScale;
in vec2 vUv;layout(location=0) out vec4 oPos;layout(location=1) out vec4 oVel;layout(location=2) out vec4 oEvent;
const float TAU=6.28318531;
float hash(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
vec2 uvOf(vec3 p){return vec2((p.x+${(L/2).toFixed(2)})/${L.toFixed(2)},(${(W/2).toFixed(3)}-p.z)/${W.toFixed(3)});}
vec3 solidNormal(vec2 at){
 vec2 cell=1./vec2(textureSize(uBed,0)),world=cell*vec2(${L.toFixed(2)},${W.toFixed(3)});
 float dx=(texture(uBed,at+vec2(cell.x,0.)).x-texture(uBed,at-vec2(cell.x,0.)).x)/(2.*world.x);
 // Texture v runs opposite to world z.
 float dz=-(texture(uBed,at+vec2(0.,cell.y)).x-texture(uBed,at-vec2(0.,cell.y)).x)/(2.*world.y);
 return normalize(vec3(-dx,1.,-dz));
}
void main(){
 vec4 p=texture(uPos,vUv),v=texture(uVel,vUv),event=vec4(0.);float seed=fract(v.w),gen=floor(v.w);
 if(p.w<=0.){
  vec2 r=vUv*vec2(913.,717.)+fract(uTime*vec2(1.37,2.91))*411.;
  // Importance sampling finds narrow impact fronts, rather than wasting
  // almost every candidate on dry land or calm offshore water.
  vec2 at=vec2(0.);float e=0.,crown=0.;
  for(int candidate=0;candidate<5;candidate++){
   vec2 q=r+float(candidate)*vec2(31.73,67.19);
   vec2 test=vec2(hash(q),hash(q+17.3));
   float energy=texture(uFoamTex,test).b,landing=min(texture(uImpact,test).r*.012,1.);
   if(max(energy,landing)>e){e=max(energy,landing);at=test;crown=landing>energy?1.:0.;}
  }
  // Water leaves a face in discrete ejections, not as a steady drizzle: each
  // patch of the front fires in short pulses that share a strength and a lean.
  vec2 front=floor(at*vec2(22.,11.));
  float beat=uTime*(.55+hash(front)*.7)+hash(front+5.7);
  float pulse=1.-smoothstep(0.,.2,fract(beat));
  vec2 burst=front+floor(beat)*vec2(3.7,9.1);
  float strength=.55+hash(burst)*.9,lean=hash(burst+2.3)*TAU;
  // Each ejection tears into a few ligaments. A strand shares one root and one
  // direction; its droplets differ only in speed, so they string out along a line.
  vec2 strand=burst+floor(hash(r+11.9)*5.)*vec2(7.3,2.9);
  vec2 root=(front+vec2(hash(strand+3.3),hash(strand+4.4)))/vec2(22.,11.)+(vec2(hash(r+13.1),hash(r+14.2))-.5)*vec2(.006,.012);
  float rootEnergy=texture(uFoamTex,root).b;
  bool onStrand=crown<.5&&hash(r+23.1)<.5&&rootEnergy>.08;
  if(onStrand){at=root;e=max(rootEnergy,e*.6);}
  float p60=clamp((e*e*.51+e*.072)*(crown>.5?.45:.25+pulse*7.5),0.,.95);
  float pBirth=1.-pow(1.-p60,60.*uDt);
  if(hash(r+41.7)<pBirth){
   vec4 st=texture(uState,at);float b=texture(uBed,at).x;vec2 fl=st.yz/max(st.x,.1);
   vec2 cell=1./vec2(textureSize(uBed,0));
   vec2 slope=vec2(texture(uBed,at+vec2(cell.x*2.,0.)).x-texture(uBed,at-vec2(cell.x*2.,0.)).x,
                   texture(uBed,at+vec2(0.,cell.y*2.)).x-texture(uBed,at-vec2(0.,cell.y*2.)).x);
   vec2 normal=slope/max(length(slope),.0001);
   float impact=max(dot(fl,normal),0.);
   float a=hash(r+3.1)*TAU,sp=hash(r+7.7),rise=hash(r+9.3),size=seed*seed*seed;
   float life=1.1+hash(r+5.2)*1.5+size*1.6;
   vec2 lateral;float up;
   if(crown>.5){
    // Crown droplets thrown up where earlier spray landed.
    lateral=vec2(cos(a),sin(a))*sp*1.1;up=(.7+rise*1.7)*sqrt(e);life=.3+hash(r+5.2)*.55;gen=1.;
   }else if(onStrand){
    float bearing=hash(strand)*TAU+(hash(r+15.3)-.5)*.5,flare=1.1+hash(strand+1.1)*2.2,along=.35+.65*pow(rise,.55),power=.7+hash(strand+2.2)*.9;
    lateral=fl*.32-normal*impact*.55+vec2(cos(bearing),sin(bearing))*flare*along*power+vec2(cos(a),sin(a))*sp*.3;
    // A crest in open water only flicks a little spray; striking something flings it high.
    up=(1.1+along*3.5)*sqrt(e)*power*strength*(.42+min(impact,1.4)*.46)*smoothstep(.04,.7,st.x);gen=0.;
   }else{
    // The fan ejects away from the face and inherits tangential water motion.
    lateral=fl*.42-normal*impact*.8+vec2(cos(lean),sin(lean))*strength*.85+vec2(cos(a),sin(a))*sp*1.1;
    up=(1.3+pow(rise,.7)*3.5)*sqrt(e)*(.42+min(impact,1.4)*.46)*strength*smoothstep(.04,.7,st.x);gen=0.;
   }
   p=vec4(at.x*24.00-12.00,b+st.x+.06,6.065-at.y*12.130,life);
   v=vec4(lateral.x,min(up,5.4),-lateral.y,0.);
  }else{p=vec4(0.,-50.,0.,0.);}
 }else{
  vec3 before=p.xyz;
  // Quadratic drag gives each droplet a terminal speed set by its size: fine
  // spray hangs and drifts down as mist, heavy drops stay nearly ballistic.
  float size=seed*seed*seed*pow(.6,gen),terminal=1.6+size*9.;
  v.y-=uG*uDt;v.xyz/=1.+uDt*uG*length(v.xyz)/(terminal*terminal);
  p.xyz+=v.xyz*uDt;p.w-=uDt;
  vec2 at=uvOf(p.xyz);
  if(at.x<0.||at.x>1.||at.y<0.||at.y>1.)p.w=0.;
  else{
   vec4 st=texture(uState,at);float ground=texture(uBed,at).x,level=ground+st.x;
   bool onWater=st.x>.02&&v.y<0.&&p.y<level-.02,onSolid=!onWater&&p.y<ground+.015;
   if(onWater||onSolid){
    vec2 r=vUv*vec2(613.,419.)+fract(uTime*vec2(3.11,1.73))*277.;
    float speed=length(v.xyz),mass=(.2+size*1.8)*pow(.45,gen)*uMassScale;
    if(onWater){
     event=vec4(p.x,level,p.z,mass*speed);
     // A hard landing throws a smaller droplet back up out of the crown.
     float fall=-v.y;
     if(gen<2.&&fall>1.4&&hash(r)<.62){
      float a=hash(r+1.)*TAU,kick=fall*(.1+.24*hash(r+2.));
      v.xyz=vec3(v.x*.25+cos(a)*kick,fall*(.2+.24*hash(r+3.)),v.z*.25+sin(a)*kick);
      p.y=level+.03;p.w=.25+hash(r+4.)*.5;gen+=1.;
     }else p.w=0.;
    }else{
     event=vec4(p.x,p.y,p.z,-max(mass*speed,.001));
     // On stone a droplet loses most of its normal speed and skids or shatters.
     vec3 n=solidNormal(at);float vn=dot(v.xyz,n);
     if(gen<2.&&vn<-.6&&hash(r)<.7){
      vec3 tangent=v.xyz-n*vn;
      float a=hash(r+1.)*TAU,jitter=-vn*.14;
      v.xyz=tangent*.6-n*vn*(.18+.2*hash(r+2.))+vec3(cos(a),0.,sin(a))*jitter;
      p.xyz=before;p.w=min(p.w,.3+hash(r+3.)*.5);gen+=1.;
     }else p.w=0.;
    }
   }
  }
 }
 oPos=p;oVel=vec4(v.xyz,seed+gen);oEvent=event;
}`;

// Draws each droplet's strike into a field at solver resolution, using additive
// blending as a GPU scatter. R: water impulse per area, G: solid-hit weight, B: weight*height.
export const IMPACT_VERT=`
uniform sampler2D uEvent;uniform float uCell;varying vec3 vSplat;
void main(){
 vec4 e=textureLod(uEvent,position.xy,0.);
 if(e.w==0.){gl_Position=vec4(2.,2.,2.,1.);gl_PointSize=0.;vSplat=vec3(0.);return;}
 float m=abs(e.w),radius=clamp(.07+sqrt(m)*.07,.07,.2);
 vec2 at=vec2((e.x+${(L/2).toFixed(2)})/${L.toFixed(2)},(${(W/2).toFixed(3)}-e.z)/${W.toFixed(3)});
 gl_Position=vec4(at*2.-1.,0.,1.);gl_PointSize=max(2.*radius/uCell,2.);
 vSplat=vec3(e.w>0.?m/(3.1416*radius*radius):0.,e.w<0.?1.:0.,e.y);
}`;
export const IMPACT_FRAG=`
varying vec3 vSplat;
void main(){
 vec2 c=gl_PointCoord*2.-1.;float d=dot(c,c);if(d>1.)discard;
 float g=exp(-d*3.);gl_FragColor=vec4(vSplat.x*g,vSplat.y*g,vSplat.y*vSplat.z*g,0.);
}`;

// Falling spray presses on the surface. The depth-averaged solver feels the
// gradient of that pressure at the scale it can carry, leaving volume untouched.
export const IMPULSE=`
uniform sampler2D uImpact;uniform float uCell,uGain;varying vec2 vUv;
void main(){
 ivec2 c=ivec2(gl_FragCoord.xy),hi=textureSize(uImpact,0)-ivec2(1);
 vec2 grad=vec2(0.);float total=0.;const float SIGMA=3.5;
 for(int j=-6;j<=6;j+=2)for(int i=-6;i<=6;i+=2){
  vec2 o=vec2(i,j);float w=exp(-dot(o,o)/(2.*SIGMA*SIGMA));
  total+=w;grad+=o*w*texelFetch(uImpact,clamp(c+ivec2(i,j),ivec2(0),hi),0).r;
 }
 vec2 a=-uGain*grad/(total*SIGMA*SIGMA*uCell);
 float size=length(a);if(size>14.)a*=14./size;
 gl_FragColor=vec4(a,0.,0.);
}`;

// Fourier-synthesised stencil for |k|, the operator that gives deep-water waves
// their dispersion (Tessendorf's iWave). Off-centre terms stay negative so the
// operator cannot amplify any wavelength, and they sum to zero so calm stays calm.
export function rippleKernel(radius=5,sigma=.25,samples=96){
 const weights=[];let sum=0;
 for(let j=1;j<=radius;j++)for(let i=0;i<=j;i++){
  if(i*i+j*j>radius*radius+1)continue;
  let g=0;
  for(let b=0;b<samples;b++)for(let a=0;a<samples;a++){
   const kx=(a+.5)/samples*2*Math.PI-Math.PI,ky=(b+.5)/samples*2*Math.PI-Math.PI,k=Math.hypot(kx,ky);
   g+=k*Math.exp(-sigma*k*k)*Math.cos(kx*i+ky*j);
  }
  g=Math.min(g/(samples*samples),0);
  const offsets=i===j?[[i,j],[i,-j],[-i,j],[-i,-j]]:i===0?[[0,j],[0,-j],[j,0],[-j,0]]:[[i,j],[i,-j],[-i,j],[-i,-j],[j,i],[j,-i],[-j,i],[-j,-i]];
  weights.push({g,offsets,rim:i*i+j*j>(radius-1)*(radius-1)});
 }
 // The |k| stencil falls off as 1/r^3. Lump the part beyond the radius, 1/radius
 // in total, onto the outer ring so short ripples keep the correct speed.
 const rim=weights.filter(w=>w.rim),rimCount=rim.reduce((n,w)=>n+w.offsets.length,0);
 for(const w of rim)w.g-=1/radius/rimCount;
 for(const w of weights)sum+=w.g*w.offsets.length;
 return {centre:-sum,weights};
}
// The stencil's response at a wavenumber in radians per cell. Used by the tests.
export function rippleSymbol(kernel,kx,ky){
 let s=kernel.centre;
 for(const {g,offsets} of kernel.weights)for(const [a,b] of offsets)s+=g*Math.cos(kx*a+ky*b);
 return s;
}
function kernelGLSL(kernel){
 const f=(a,b)=>`texelFetch(uPrev,clamp(c+ivec2(${a},${b}),ivec2(0),hi),0).x`;
 const lines=[`float s=${kernel.centre.toFixed(8)}*texelFetch(uPrev,c,0).x;`];
 for(const {g,offsets} of kernel.weights)lines.push(`s+=${g.toFixed(8)}*(${offsets.map(([a,b])=>f(a,b)).join('+')});`);
 return lines.join('\n ')+'\n return s;';
}
// Short ripples the first-order bulk solver would smear out within a few cells.
// R: height now, G: height one step earlier. They ride the flow, reflect off
// solids, and die in aerated foam and thin swash. Transport and wave restoring
// run as separate passes: applying the restoring force to an untransported field
// feeds energy into short waves wherever the water is moving.
export const RIPPLE_ADVECT=`
uniform sampler2D uPrev,uState;uniform vec2 uWorld;uniform float uDt;varying vec2 vUv;
void main(){
 vec4 st=texelFetch(uState,ivec2(gl_FragCoord.xy),0);
 ivec2 size=textureSize(uPrev,0),hi=size-ivec2(1);
 vec2 q=(vUv-st.yz/max(st.x,.08)*uDt/uWorld)*vec2(size)-.5,f=fract(q);ivec2 o=ivec2(floor(q));
 vec4 wx=.5*vec4(f.x*(-1.+f.x*(2.-f.x)),2.+f.x*f.x*(-5.+3.*f.x),f.x*(1.+f.x*(4.-3.*f.x)),f.x*f.x*(f.x-1.));
 vec4 wy=.5*vec4(f.y*(-1.+f.y*(2.-f.y)),2.+f.y*f.y*(-5.+3.*f.y),f.y*(1.+f.y*(4.-3.*f.y)),f.y*f.y*(f.y-1.));
 vec2 sum=vec2(0.),lo=vec2(1e9),up=vec2(-1e9);
 for(int j=0;j<4;j++)for(int i=0;i<4;i++){
  vec2 t=texelFetch(uPrev,clamp(o+ivec2(i-1,j-1),ivec2(0),hi),0).rg;sum+=t*wx[i]*wy[j];
  if(i>0&&i<3&&j>0&&j<3){lo=min(lo,t);up=max(up,t);}
 }
 gl_FragColor=vec4(clamp(sum,lo,up),0.,0.);
}`;
export const RIPPLE=`
uniform sampler2D uPrev,uImpact,uState,uFoamTex,uRoller;uniform float uDt,uG,uCell,uSource,uTime;varying vec2 vUv;
float scatter(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z)-.5;}
float vertical(ivec2 c){ivec2 hi=textureSize(uPrev,0)-ivec2(1);
 ${kernelGLSL(rippleKernel())}
}
void main(){
 ivec2 c=ivec2(gl_FragCoord.xy);float depth=texelFetch(uState,c,0).x,wet=smoothstep(.015,.07,depth);
 if(wet<=0.){gl_FragColor=vec4(0.);return;}
 vec2 r=texelFetch(uPrev,c,0).rg;
 // Short waves feel the bottom only in very thin water.
 float restoring=uG*tanh(min(depth*5.,6.));
 float damping=.22+texture2D(uFoamTex,vUv).r*2.6+(1.-smoothstep(.05,.5,depth))*1.5,a=damping*uDt;
 float next=(r.x*(2.-a)-r.y-uDt*uDt*restoring*vertical(c)/uCell)/(1.+a);
 // Long waves belong to the bulk solver, so this layer relaxes back to zero mean.
 next-=uDt*.6*r.x;
 next-=min(texture2D(uImpact,vUv).r*uSource,.012);
 // Breaking water churns the surface around it into a short, confused chop.
 next+=texture2D(uRoller,vUv).r*.0045*scatter(floor(gl_FragCoord.xy/3.)+fract(uTime*vec2(3.7,1.3))*91.);
 gl_FragColor=vec4(clamp(next,-.3,.3)*wet,r.x*wet,0.,0.);
}`;

// Whitewater as film effects houses make it (Ihmsen et al. 2012): many tiny particles
// carried by the real flow, never a texture stretched over the surface. Per particle:
// position in texture space, depth below the surface, life left. Depth above zero is
// a bubble still rising through the water; on reaching the surface it becomes foam.
export const FOAM_PARTICLES=`
uniform sampler2D uPrev,uState,uFoamTex,uImpact,uRoller,uWeb;uniform vec2 uWorld;uniform float uDt,uTime,uBirthScale;varying vec2 vUv;
float hash(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
vec2 flowAt(vec2 at){vec4 s=texture2D(uState,at);return s.x>.01?s.yz/max(s.x,.06):vec2(0.);}
void main(){
 vec4 p=texelFetch(uPrev,ivec2(gl_FragCoord.xy),0);
 vec2 r=vUv*vec2(1913.,1717.)+fract(uTime*vec2(1.37,2.91))*411.;
 if(p.w<=0.){
  vec2 at=vec2(0.);float e=0.;
  for(int n=0;n<3;n++){
   vec2 q=r+float(n)*vec2(31.73,67.19),test=vec2(hash(q),hash(q+17.3));
   float s=max(max(texture2D(uFoamTex,test).b,texture2D(uRoller,test).r*.9),min(texture2D(uImpact,test).r*.012,.75));
   if(s>e){e=s;at=test;}
  }
  p=vec4(0.);
  // Open-sea swell keeps its water clear: only a true breaker makes foam offshore.
  float depth=texture2D(uState,at).x;
  float rate=clamp(e*e*e*.13*uBirthScale,0.,.9)*mix(1.,.55,smoothstep(.8,1.9,depth));
  if(hash(r+41.7)<1.-pow(1.-rate,60.*uDt)){
   if(depth>.07){
    // Foam lifetimes have a long tail: most bubbles pop quickly, a few patches linger.
    float life=.5+pow(hash(r+5.2),3.4)*6.;
    p=vec4(at,hash(r+9.1)<.32?hash(r+3.3)*min(depth*.92,.2+e*1.7):0.,life);
   }
  }
 }else{
  float depth=texture2D(uState,p.xy).x;
  vec2 mid=p.xy+flowAt(p.xy)*uDt*.5/uWorld,v=flowAt(mid);
  float churn=texture2D(uRoller,p.xy).r;
  if(p.z<=0.){
   // Settled foam drifts toward the walls of the bubble net, drawing itself into lace.
   vec2 net=(p.xy*uWorld+uTime*vec2(.031,-.019))/6.2;
   v-=texture2D(uWeb,net).xy*.5*(1.-churn);
  }else{
   // Bubbles are thrown around by the turbulence as they rise.
   float a=hash(r+7.7)*6.283;v+=vec2(cos(a),sin(a))*(.35+churn*1.4);
   p.z=max(p.z-uDt*(.22+.5*hash(vUv*3.1)),0.);
  }
  p.xy+=v*uDt/uWorld;
  // On a dry bed foam only strands for a moment before it dries out.
  p.w-=uDt*(depth<.012?3.:depth<.2?2.6:1.);
  if(p.w<=0.||p.x<0.||p.x>1.||p.y<0.||p.y>1.)p=vec4(0.);
 }
 gl_FragColor=p;
}`;
// Foam is drawn straight into a fine texture over the water, so it stays pin sharp:
// every particle lands on real pixels instead of being smeared through the solver grid.
export const FOAM_SPLAT_VERT=`
uniform sampler2D uParticles;uniform float uScale;varying float vWeight;
void main(){
 vec4 p=textureLod(uParticles,position.xy,0.);
 if(p.w<=0.||p.z>0.){gl_Position=vec4(2.,2.,2.,1.);gl_PointSize=0.;vWeight=0.;return;}
 float seed=fract(position.x*93.17+position.y*71.31),large=seed*seed*seed*seed;
 gl_Position=vec4(p.xy*2.-1.,0.,1.);
 gl_PointSize=clamp((2.6+large*6.5)*uScale,1.,12.);
 vWeight=smoothstep(0.,.5,p.w)*(.16+.1*fract(seed*7.31));
}`;
export const FOAM_SPLAT_FRAG=`
varying float vWeight;
void main(){
 vec2 c=gl_PointCoord*2.-1.;float d=dot(c,c);if(d>1.)discard;
 gl_FragColor=vec4(vWeight*(1.-d*d*d),0.,0.,1.);
}`;
// Bubbles belong to the opaque pass, so the water's refraction and absorption act on them.
export const BUBBLE_VERT=`
uniform sampler2D uParticles,uDisplay;uniform vec2 uWorld;uniform float uPixels,uSeaEdge;varying float vAlpha;
void main(){
 vec4 p=textureLod(uParticles,position.xy,0.);
 if(p.w<=0.||p.z<=0.||(p.x-.5)*uWorld.x<uSeaEdge){gl_Position=vec4(2.,2.,2.,1.);gl_PointSize=0.;vAlpha=0.;return;}
 vec4 d=textureLod(uDisplay,p.xy,0.);
 vec4 mv=viewMatrix*vec4((p.x-.5)*uWorld.x,max(d.x-p.z,d.z+.012),(.5-p.y)*uWorld.y,1.);
 gl_Position=projectionMatrix*mv;
 float seed=fract(position.x*93.17+position.y*71.31);
 float size=(.004+seed*seed*seed*.014)*projectionMatrix[1][1]*uPixels/-mv.z;
 gl_PointSize=max(size,1.);
 vAlpha=min(size*size,1.)*.6*smoothstep(0.,.4,p.w);
}`;
export const BUBBLE_FRAG=`
varying float vAlpha;
void main(){
 vec2 c=gl_PointCoord*2.-1.;float d=dot(c,c);if(d>1.)discard;
 gl_FragColor=vec4(vec3(.92,.97,1.)*1.15,vAlpha*(1.-d*d));
}`;
