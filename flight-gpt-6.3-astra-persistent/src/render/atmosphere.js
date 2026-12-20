// Solar direction is constant during a short approach. The aircraft, wake,
// cloud volume and landscape share one advected column of direct light.
export const scattering=`
uniform vec3 lightDir;
uniform float time;
uniform sampler2D shadowTex;
#define WEATHER_VOLUME
float sunCoverage(vec3 w){
  vec2 p=(w.xz+lightDir.xz*(1840.-w.y)/lightDir.y+time*vec2(.9,-5.7))/16400.;
  return 1.-.79*texture2D(shadowTex,p,1.55).r;
}
float airColumn(vec3 start,vec3 delta){
  // Optical depth above each point in a column of haze. An oblique path
  // spends a different fraction of its length in the lee of each cloud.
  vec2 a=(start.xz+lightDir.xz*(1840.-start.y)/lightDir.y+time*vec2(.9,-5.7))/16400.;
  vec2 dx=(delta.xz-lightDir.xz*delta.y/lightDir.y)/16400.;
  float level=clamp(log2(max(.0001,length(dx))*16.89),.68,3.59);
  float extinction=0.;
  for(int i=0;i<7;i++){
    extinction+=textureLod(shadowTex,a+dx*((float(i)+.5)/7.),level).r;
  }
  return 1.-extinction/7.;
}
`;
export const atmosphere=scattering+`
uniform float phaseShift;
uniform sampler2D highCloud;
uniform sampler2D wisps;
vec3 airLight(vec3 d){
  float a=max(d.y,0.);
  float l=length(d-lightDir);
  float angle=length(normalize(d.xz+vec2(.0001))-normalize(lightDir.xz));
  float toward=exp(-angle*2.041);
  // A broad cool sky behind the haze. Near the horizon the shorter
  // wavelengths are attenuated by the long path through the dense air.
  vec3 ground=mix(vec3(.634,.451,.337),vec3(3.763,.591,.045),toward);
  vec3 zenith=mix(vec3(.041,.119,.255),vec3(.101,.228,.388),toward);
  vec3 sky=mix(zenith,ground,exp(-a*10.89));
  // The long slant path crosses a sunlit layer above the marine haze.
  float afterglow=exp(-abs(a-.052)*22.);
  sky+=vec3(.304,.089,.011)*afterglow*(.496+2.78*toward);
  sky+=vec3(.387,.208,.092)*exp(-a*7.2)*exp(-angle*1.11);
  vec3 aureole=vec3(1.,.283,.022)*(2.04*exp(-l*11.35)+.057/(1.18*l+.011));
  return sky+aureole;
}
float arcDistance(float altitude,float y){
  float aim=max(-.011,y);
  return 2.*altitude/(aim+sqrt(aim*aim+.000000314*altitude));
}
vec3 clearAtmosphere(vec3 d,vec3 eye){
  vec3 c=airLight(d);
  float l=length(d-lightDir);
  float arc=arcDistance(7290.-eye.y,d.y);
  vec2 uv=(eye.xz+d.xz*arc+time*vec2(-12.9,2.5))/45400.;
  float n=texture2D(highCloud,uv).r;
  float b=texture2D(highCloud,uv*2.21+.514).r;
  float cirrus=smoothstep(.46,.86,n*.768+b*.322)*smoothstep(.018,.206,d.y);
  vec3 thin=vec3(.722,.58,.53)+vec3(1.426,.633,.163)*exp(-l*4.32);
  c=mix(c,thin,cirrus*.43);
  // The solar disc subtends a little over half a degree. The finite
  // pixel filter is evaluated before either layer can obscure the sun.
  float aa=max(.00042,fwidth(l)*.634);
  float core=1.-smoothstep(.00487-aa,.00487+aa,l);
  vec3 sun=vec3(1.,.434,.088)*(core*1512.+232.*exp(-l*136.));
  c+=sun;
  float layer=smoothstep(.013,.037,d.y)*(1.-smoothstep(.47,.90,d.y));
  if(layer>0.){
    // Grazing rays through thin, wind-sheared cells have significant
    // longitudinal displacement within the 145 m deep layer.
    float r=arcDistance(3490.-eye.y,d.y);
    float slope=d.y+.000000157*r;
    vec2 xy=(eye.xz+d.xz*r+time*vec2(-8.41,2.2))/32768.;
    vec2 dx=d.xz*(145./(32768.*max(.034,slope)));
    float extinction=.341*min(1.,.17/max(.01,slope));
    float lit=exp(-l*3.23);
    float forward=exp(-l*9.64);
    vec3 base=vec3(.117,.137,.167)+lit*vec3(.366,.132,.03);
    vec3 gold=vec3(.857,.567,.377)+vec3(2.53,.697,.039)*lit+vec3(4.116,1.17,.047)*forward;
    // Across a shallow ray one cell can span several rows of pixels.
    // Move each integration point inside its interval over the shutter.
    float offset=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715)))+phaseShift);
    vec2 pixelX=dFdx(xy+.5*dx),pixelY=dFdy(xy+.5*dx);
    vec3 highLight=vec3(0.);
    float T=1.;
    const int intervals=6;
    for(int i=0;i<intervals;i++){
      float k=(offset+float(i))/float(intervals);
      vec3 sample0=textureGrad(wisps,xy+k*dx,pixelX,pixelY).rgb;
      float mass=sample0.r*sample0.r;
      float weight=1.-smoothstep(.087,.46,abs(k-sample0.b));
      float opacity=(1.-exp(-mass*weight*extinction*(17./float(intervals))))*layer;
      float direct=sample0.g*sample0.g;
      vec3 slice=mix(base,gold,min(1.,direct*(.74+.58*k)+.116*(1.-mass)));
      slice+=vec3(1.06,.583,.219)*forward*sample0.g*(1.-mass);
      highLight+=T*opacity*slice;
      T*=1.-opacity;
    }
    c=T*c+highLight;
    float window=airColumn(eye,d*min(r,17813.));
    c+=vec3(1.,.371,.065)*(window-.48)*exp(-l*4.9)*.38;
  }
  return c;
}
`;
export const clouds=`
uniform highp sampler3D field;
uniform highp sampler3D furrows;
vec4 integrate(vec3 ro,vec3 rd,float jitter){
  vec3 sum=vec3(0.);
  float trans=1.;
  if(rd.y<.014)return vec4(sum,trans);
  float mu=dot(rd,lightDir);
  // Direct and forward-scattered light stay directional all the way
  // to the lens. Higher scattering orders arrive from the transfer bake.
  float lum=exp(3.92*(mu-1.));
  float phase=.092/max(.0063,1.0028-mu);
  float base=1840.-ro.y;
  float start=arcDistance(base,rd.y);
  float range=arcDistance(base+700.,rd.y)-start;
  // Look nearly parallel to the deck through the window, or almost
  // straight up above the runway. Spend detail in proportion to path.
  float count=float(SAMPLES);
  #ifdef VARIABLE_STEPS
    count=clamp(19.+range*.011,27.,float(SAMPLES));
  #endif
  float ds=.843*range/count;
  start+=.033*range;
  vec2 drift=time*vec2(.9,-5.7);
  vec2 uv=(ro.xz+start*rd.xz+drift)/16400.;
  vec2 stepUV=ds*rd.xz/16400.;
  float mist=exp(-start*.000024);
  vec3 air=airLight(rd);
  vec3 dome=mix(vec3(.187,.273,.431),vec3(.222,.246,.344),lum);
  vec3 direct=vec3(1.,.497,.174)*(.774+.316*lum+phase*1.82);
  vec3 multiple=vec3(.778,.397,.18)*(.64+lum*.981);
  for(int i=0;i<SAMPLES;i++){
    float t=float(i)+jitter;
    if(t>=count)break;
    float h=.033+.843*t/count;
    vec2 st=uv+t*stepUV;
    vec3 noisePosition=vec3(st,h*.04268);
    vec2 curl=texture(furrows,noisePosition*17.+.00147*time).rg-.5;
    vec4 vol=texture(field,vec3(st+curl*.0033,h+.058*curl.r));
    if(vol.r<.004)continue;
    vec2 small=texture(furrows,noisePosition*41.+vec3(.0023,-.001,-.0024)*time).rg-.5;
    vec2 tear=texture(furrows,noisePosition*109.-vec3(.002,.004,.0023)*time).rg-.5;
    float displacement=curl.r*.482+small.x*.55+tear.x*.371;
    float dens=max(0.,vol.r-displacement-.079);
    dens*=smoothstep(.0,.157,vol.r);
    float vis=exp(-dens*ds*.0109);
    float smallLight=curl.y*.43+small.y*.276+tear.y*.26;
    float rim=clamp(vol.g+smallLight*.468,0.,1.);
    float silver=pow(rim,4.94);
    float diffuse=vol.a*vol.a*(1.+smallLight*.379);
    vec3 scatter=dome*(vol.b+.084)+multiple*diffuse;
    scatter+=direct*(.22*vol.g*vol.g+.78*silver);
    float shine=(1.-smoothstep(.05,.468,dens))*silver;
    scatter+=vec3(3.21,1.397,.294)*shine*(.151+lum*1.4);
    vec3 shaded=mix(air*.509,scatter,.568+.432*mist);
    sum+=trans*(1.-vis)*shaded;
    trans*=vis;
    if(trans<.012)break;
  }
  float fade=smoothstep(.026,.076,rd.y);
  return vec4(sum*fade,mix(1.,trans,fade));
}`;
