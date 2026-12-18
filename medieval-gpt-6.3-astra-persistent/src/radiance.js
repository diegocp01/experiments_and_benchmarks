// Fixed, camera-independent scene lighting. World-space volumes are
// trilinearly reconstructed at the surface, never projected onto the lens.
export const probeGLSL=`
uniform highp sampler3D irradiance;
vec4 roomProbe(vec3 p){
 vec3 edge=abs(p);
 float border=max(edge.x-32.,edge.z-26.);
 border=max(border,p.y-44.);
 vec4 outer=vec4(1.,.922,0.,1.);
 if(border>-.96){
   vec3 uvw=vec3(p.x+72.,clamp(p.y+2.,.5,47.5)+112.,p.z+60.)/vec3(144.,160.,120.);
   float peripheral=smoothstep(0.,6.,max(edge.x-65.,edge.z-53.));
   outer=mix(textureLod(irradiance,uvw,0.),outer,peripheral);
 }
 if(border>=3.)return outer;
 vec3 fine=vec3(p.x+36.,clamp(p.y+8.,.25,55.75),p.z+30.)/vec3(72.,80.,60.);
 vec4 inner=textureLod(irradiance,fine,0.);
 return mix(inner,outer,smoothstep(-.96,3.,border));
}
`;
// Radial depth from a flame in octahedral projection, in one 192² tile.
// Keep all filter taps inside the tile. Surface offset and a small angular
// bias keep a grazing receiver from shadowing itself.
export const shellGLSL=`
uniform highp sampler2D lightShell;
vec2 octWrap(vec3 o){
 o/=max(.00001,abs(o.x)+abs(o.y)+abs(o.z));
 if(o.z<0.)o.xy=(1.-abs(o.yx))*mix(vec2(-1.),vec2(1.),step(0.,o.xy));
 return (o.xy+1.)*96.;
}
float gateDepth(vec2 tile,vec2 q){
 vec2 u=(tile+clamp(q,.501,191.499))/vec2(textureSize(lightShell,0));
 return dot(textureLod(lightShell,u,0.).rg,vec2(256.,1.)/257.);
}
float shellShadow(int i,vec3 delta,float r,float invRange,vec3 N,float nl,float reduced){
 float penumbra=(.017+.021*r)*(1.55-.69*nl);
 float d=(r-penumbra)*invRange;
 float w=invRange*(.018+.017*r);
 vec2 tile=vec2(i%19,i/19)*192.;
 vec2 q=octWrap(delta+N*(.007+.018*r));
 float a=gateDepth(tile,q);
 float s=smoothstep(d-w,d+w,a);
 if(reduced<.5){
  vec2 o=vec2(.29,.923)*(.601+.463/(.26+r));
  vec2 h=vec2(o.y,-o.x);
  vec4 b=vec4(gateDepth(tile,q+o),gateDepth(tile,q-o),gateDepth(tile,q+h),gateDepth(tile,q-h));
  s=(s+dot(smoothstep(vec4(d-w),vec4(d+w),b),vec4(1.)))*.2;
 }
 return mix(.009,1.,s);
}
`;
