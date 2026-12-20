// The resolved HDR render target carries a small auxiliary channel. A
// value above eight identifies living skin and records incident irradiance.
// This lets the diffusion pass cross a cast shadow on a cheek while
// preserving freckles, stubble, eyes, lashes and highlights.
export const tissueMark=`
  if(face){
    vec3 scatterPower=reflectedLight.indirectDiffuse+reflectedLight.directDiffuse;
    vec3 measure=vec3(.37,.49,.14);
    float energy=dot(scatterPower,measure)/(.008+dot(diffuseColor.rgb,measure));
    gl_FragColor.a=8.+min(6.5,energy);
  }
`;

export const redistribute=`
uniform sampler2D physical;
uniform float diffusion;
vec3 diffuseSkin(vec3 radiance,vec2 uv,float z){
  float intensity=texture2D(physical,uv).a-8.;
  if(intensity<.018||z<.08||z>4.1)return radiance;
  vec2 mm=.0005/(frustum*z);
  float amount=diffusion*smoothstep(.147,.53,mm.y/invSize.y);
  if(amount<.001)return radiance;
  // A fit to a two-lobe profile in millimetres. Red penetrates farther
  // into tissue. The narrow lobe retains surface detail in green and blue.
  vec3 energy=vec3(0.),gain=vec3(1.);
  vec2 v=vec2(0.,1.);
  for(int i=0;i<20;i++){
    v=mat2(-.73737,.67549,-.67549,-.73737)*v;
    float r=.38+.19*float(i);
    vec2 q=uv+v*r*mm;
    float adjacent=texture2D(physical,q).a-8.;
    if(adjacent<.006)continue;
    float dz=(dist(q)-z)*1000.;
    float d=r*r+dz*dz*.53;
    vec3 profile=exp(-d*vec3(.82,1.7,2.53))+.34*exp(-d*vec3(.089,.34,.69));
    profile*=.31+r;
    energy+=(adjacent-intensity)*profile;
    gain+=profile;
  }
  vec3 ratio=clamp(energy/(gain*(intensity+.113)),vec3(-.58),vec3(.78));
  return radiance*(1.+ratio*amount*vec3(.72,.547,.415));
}
`;
