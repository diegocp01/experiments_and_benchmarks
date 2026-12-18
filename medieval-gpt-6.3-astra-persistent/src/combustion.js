// One frame is 64 x 100 x 64. Each volume has an empty guard band, so
// linear interpolation stays within the same simulation tile. Two samples
// recover the vapour and thermal fields at fractional times.
export const burnerGrid=`
#ifdef BURNER
uniform highp sampler3D hearth;
const vec3 pages=vec3(4.,3.,6.);
vec3 tile(float j){
 return vec3(mod(j,4.),mod(floor(j*.25),3.),floor(j/12.))/pages;
}
#endif
`;
export const burnerTime=`
#ifdef BURNER
 float a0=base*7.137;
 mat2 turn=mat2(cos(a0),sin(a0),-sin(a0),cos(a0));
 // Integral numbers of burner cycles and gusts close the 80 second loop.
 float frame=72.*fract(base*1.7914+burn.z*clock+.013*sin(clock*69.115038+base));
 vec3 t0=tile(floor(frame)),t1=tile(mod(floor(frame)+1.,72.));
 float subframe=fract(frame);
 vec3 origin=vec3(base,base*.613,base*.773);
#endif
`;

export const burnerLight=`
  // The resolved velocity carries the large curls. Smaller eddies
  // disturb the interface between the burning vapour and room air.
  v.xz=turn*v.xz;
  v.y*=1.+.06*burn.w;
  vec3 parcel=v*vec3(.163,.107,.163)+origin-vec3(0.,11.*clock,0.);
  float swirl=textureLod(draft,parcel,0.).r-.5;
  float roll=textureLod(draft,parcel.yzx*1.714+.058*swirl,0.).r-.5;
  float fine=textureLod(draft,parcel*4.19+.044*roll,0.).r-.5;
  float grain=textureLod(draft,parcel.zxy*7.81+.031*fine,0.).r-.5;
  vec3 distortion=vec3(swirl+.29*fine,.847*roll+.693*fine,roll+.381*grain);
  v+=distortion*(.089+.177*y);
  vec3 uv=clamp(vec3(v.x+.5,(v.y+.066)*.662,v.z+.5),.009,.991)/pages;
  vec2 data=mix(textureLod(hearth,t0+uv,0.).rg,textureLod(hearth,t1+uv,0.).rg,subframe);
  if(data.r+.609*data.g<.027)continue;
  float mixZone=.211*swirl+.217*roll+.259*fine+.169*grain;
  float fuel=data.r+mixZone*smoothstep(.016,.234,data.r);
  float heat=data.g+.17*roll+.083*grain;
  float skin=1.-smoothstep(.016,.218,abs(fuel-.247));
  float mixing=smoothstep(.001,.213,heat+.227*data.r);
  float envelope=(1.-smoothstep(.99,1.382,y))*smoothstep(-.063,.083,y+.088*swirl);
  float visible=smoothstep(.013,.182,fuel+.143*(heat-.233));
  float gas=visible*mixing;
  float temp=clamp(.073+1.14*heat+.213*skin+.373*mixZone-.302*y-.074*burn.w,0.,1.);
  float core=smoothstep(.497,.956,temp);
  vec3 rgb=mix(vec3(1.44,.119,.004),vec3(5.771,1.207,.121),temp*temp);
  rgb+=vec3(2.48,1.72,.542)*core*core;
  rgb+=skin*vec3(.624,.37,.076)*mixing;
  // Cool, fuel-rich pockets stay translucent. A thin orange reaction
  // sheet is brightest on the edge of each hot tongue.
  float density=envelope*gas*(1.196+3.147*temp+6.121*skin)*(1.-.243*burn.w);
  float weight=(1.-opacity)*(1.-exp(-ds*density));
`;

