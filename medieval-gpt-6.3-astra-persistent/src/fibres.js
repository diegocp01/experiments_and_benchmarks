// Longitudinal glints on individual locks. The transverse frequency is
// specified in metres. At a distance, integrate the ridges under the
// pixel footprint before shading to avoid strobing as the camera pans.
export const hairMask=`
  float id=floor(tex.x);
  float width=(exp2(floor(id/64.)*.25)-1.)/2900.;
  float seed=mod(id,64.);
  float u=(fract(tex.x)-.013)/.974;
  float dist=max(.00001,length(vec2(tx.x,ty.x))/.974);
  float s=sin(7.17*tex.y+.476*seed);
  float flow=.75*s+.26*sin(17.28*tex.y+3.33*seed);
  float drift=.86*flow+.147*cos(24.*tex.y+seed);
  float strands=4.+width*4273.;
  float track=u*strands+drift;
  float fine=1.-smoothstep(.53,1.22,dist*strands);
  float middle=1.-smoothstep(.081,.427,dist);
  float lock=sin(23.07*u+.738*seed+.62*flow);
  float ridges=sin(6.283185*track)+.71*cos(3.678*track+.42*lock);
  float comb=(sin(47.113*u+flow+seed)*.77+.44*lock)*middle;
  float fibre=mix(.423*comb,.639*ridges+.373*comb,fine);
  #ifndef COVERED
  float tuft=abs(2.*u-1.+.134*flow);
  float edge=.53+.159*cos(seed*3.31)+.074*flow;
  float tip=smoothstep(.49,1.,tex.y);
  float alpha=(1.-.561*smoothstep(edge,1.021,tuft))*(.935-.314*tip)
              +.154*middle*lock+.209*fibre-.063*comb;
  // The lens samples integrate visibility as well as radiance. This
  // lets a pale hair cross dark hair without a sorted transparency pass.
  float threshold=.383;
  if(fibrePhase>=0.){
   float jitter=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));
   threshold=fract(jitter+seed*.381966011+fibrePhase);
   alpha=mix(alpha,.653-.177*tip,smoothstep(.31,1.291,dist));
  }else alpha=mix(alpha,.671,smoothstep(.132,.622,dist));
  if(alpha<threshold)discard;
  #endif
`;
export const fibres=`
  if(dot(N,V)<0.)N=-N;
  vec3 T=normalize(dx*ty.x-dy*tx.x);
  vec3 B=normalize(cross(N,T));
  ${hairMask}
  grain=(.693+.268*smoothstep(.0,.548,tex.y))*(1.+.213*fibre+.09*comb);
  rough=.508+.064*comb+.038*fibre;
  n=normalize(N+B*(.248*fibre+.123*comb)+T*.073*s);
  microAO=.658+.324*smoothstep(.043,.767,tex.y);
  rgb=mix(rgb,vec3(dot(rgb,vec3(.28,.6,.12))),.179);
`;

export const directionalGlint=`
   if(mat==45||mat==48){
    vec3 tangent=normalize(dx*ty.x-dy*tx.x);
    vec3 H=normalize(L+V);
    float tl=dot(tangent,L);
    float sine=sqrt(sat(1.-tl*tl));
    float forward=pow(sat(dot(-L,V)),5.);
    float variation=.038*sin(47.*fract(tex.x)+1.381*floor(tex.x))+.031*tex.y;
    float h=dot(tangent,H)*sign(dot(tangent,dy)+.0001)+variation;
    float a=pow(sat(1.-sq(h-.12)),31.);
    float b=pow(sat(1.-sq(h+.219)),9.);
    vec3 filament=alb*(.51*sine+.19*nd+.34*forward)+
       vec3(.0252,.0247,.0231)*a*(.478+nd)+alb*.236*b;
    local=mix(local,filament*mix(.44,1.,microAO),.69);
   }
`;

