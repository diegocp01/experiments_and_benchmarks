// Reuse spare half-float alpha on the opaque pass. Integer multiples of
// 1/2048 are exact in RGBA16F. Full opacity is reserved for dry surfaces.
// Discarded rays leave the material's environment reflection in place.
// Skin and puddles never occupy the same opaque sample. Integrate the
// two materials in one pass without another full-size HDR allocation.
// A negative alpha identifies a complete tissue colour to the compositor.
const tissue=`
uniform float diffusion;
vec4 skinLight(ivec2 centre,ivec2 size,vec4 incident){
 float z=sampleEye((vec2(centre)+.5)*px);
 // One pixel at the face, in millimetres. Use view-space distances,
 // so a telephoto shot and a close camera agree on the spread.
 float mm=2000.*px.y*lens.y*z;
 float resolve=1.-smoothstep(.93,2.46,mm);
 if(resolve*diffusion<.001)return vec4(0.);
 float theta=noisePhase*6.28318531;
 vec2 axis=vec2(cos(theta),sin(theta));
 vec3 denom=vec3(.052),total=denom*incident.rgb;
 for(int i=0;i<TISSUE_RINGS;i++){
  // Sample opposing pairs to balance the light across a narrow ridge.
  // r dr is the annulus area for this quadratic radial distribution.
  float u=(float(i)+.5)/float(TISSUE_RINGS);
  float r=.089+5.61*u*u;
  float area=r*u;
  axis=mat2(.36237489,.93203242,-.93203242,.36237489)*axis;
  ivec2 move=ivec2(round(axis*r/mm));
  for(int s=-1;s<=1;s+=2){
   ivec2 ij=clamp(centre+move*s,ivec2(0),size-1);
   vec4 other=texelFetch(source,ij,0);
   if(other.a<1.49)continue;
   float dz=1000.*(sampleEye((vec2(ij)+.5)*px)-z);
   vec2 lateral=vec2(ij-centre)*mm;
   float d2=dot(lateral,lateral)+dz*dz;
   // The blue response is concentrated near the surface, green
   // penetrates a little further, red returns from deeper tissue.
   vec3 profile=exp(-d2*vec3(.244,1.347,3.88))
               +vec3(.127,.061,.039)*exp(-d2*vec3(.076,.511,1.208));
   float relative=clamp((incident.a-1.31)/(other.a-1.31),.56,1.8);
   vec3 w=area*profile;
   total+=w*other.rgb*mix(1.,relative,.83);
   denom+=w;
  }
 }
 // Hold back the surface reflection and pore detail. Limit the energy
 // of a specular highlight returning through adjacent skin.
 vec3 scattered=total/denom;
 vec3 delta=clamp(scattered-incident.rgb,-incident.rgb*.638,incident.rgb*.69+.029);
 vec3 c=incident.rgb+delta*vec3(.572,.393,.294)*(resolve*diffusion);
 return vec4(c,-1.);
}
`;
export const reflectedPath=`
uniform vec4 lens;
uniform mat3 toWorld;
uniform vec2 rayShift;
vec2 project(vec3 p){return .5*(1.-rayShift-p.xy/(lens.xy*p.z));}
float sampleEye(vec2 uv){return lens.z/(lens.w-texture(depth,uv).r);}
float boundary(vec2 p){return min(min(p.x,p.y),1.-max(p.x,p.y));}
${tissue}
void main(){
 outColor=vec4(0.);
 ivec2 dimensions=textureSize(source,0);
 ivec2 ij=ivec2(v*vec2(dimensions));
 vec4 incident=texelFetch(source,ij,0);
 if(incident.a>1.49){outColor=skinLight(ij,dimensions,incident);return;}
 int code=int(incident.a*2048.+.5);
 if(code>=2048)return;
 vec2 here=(vec2(ij)+.5)/vec2(dimensions);
 float z=sampleEye(here);
 vec2 wave=(vec2(float(code&15),float((code>>4)&15))-7.)*.0297;
 float weight=float(code>>8)*.14285714;
 float jitter=fract(noisePhase+52.982*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));
 vec2 unit=vec2(sin(6.283185*jitter),cos(6.283185*jitter));
 wave+=unit*(.0034+.013*(1.-weight));
 vec3 N=normalize(vec3(wave.x,1.,wave.y))*toWorld;
 vec3 ray=vec3((here*2.-1.+rayShift)*lens.xy,-1.);
 float nv=sat(-dot(N,normalize(ray)));
 if(nv>.897||weight<.01)return;
 vec3 P=ray*z+N*(.009+.0016*z);
 vec3 R=reflect(normalize(ray),N);
 // Walk in view space. Pull a crossing back to its first depth hit,
 // rejecting discontinuities where the ray passed behind a silhouette.
 float distance=.026+.018*jitter;
 float stride=(.049+.019*min(z,7.))*(1.+.119*jitter);
 for(int i=0;i<REFLECT_STEPS;i++){
  float prev=distance;
  distance+=stride;stride*=GROWTH_RATE;
  vec3 p=P+R*distance;
  if(p.z>-.14||distance>31.)break;
  vec2 q=project(p);
  if(boundary(q)<.001)break;
  float dz=-p.z-sampleEye(q);
  if(dz<0.)continue;
  if(dz>.43+stride*2.+.021*z)continue;
  float lo=prev,hi=distance;
  for(int j=0;j<4;j++){
   float m=(lo+hi)*.5;
   vec3 b=P+R*m;
   if(-b.z>sampleEye(project(b)))hi=m;
   else lo=m;
  }
  vec3 a=P+R*hi;
  vec2 hit=project(a);
  float err=abs(-a.z-sampleEye(hit));
  if(err>.151+.029*hi)continue;
  float fade=smoothstep(.0,.054,boundary(hit))*(1.-smoothstep(11.,29.,hi))*smoothstep(.013,.234,hi);
  fade*=1.-smoothstep(.65,.928,nv);
  float scale=clamp(hi/(.6-a.z),0.,1.34);
  vec2 h=px*(1.2+scale*(5.+12.*(1.-weight)));
  vec3 light=texture(source,hit).rgb*2.;
  light+=texture(source,hit+h*vec2(.81,.37)).rgb;
  light+=texture(source,hit-h*vec2(.81,.37)).rgb;
  light+=texture(source,hit+h*vec2(-.39,.97)).rgb;
  light+=texture(source,hit-h*vec2(-.39,.97)).rgb;
  light=min(vec3(4.7),light/6.);
  float fresnel=.056+.733*pow(1.-nv,3.76);
  float strength=fade*fresnel*weight*(.761+.239*weight);
  outColor=vec4(light*strength,strength);
  break;
 }
}
`;

