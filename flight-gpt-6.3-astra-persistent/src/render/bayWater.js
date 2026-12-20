import * as T from 'three';
import {shaderEnd,mesh} from '../util.js';
import {atmosphere} from './atmosphere.js';
import {waterHeight} from './waterHeight.js';
const vertex=`
#include <common>
#include <logdepthbuf_pars_vertex>
uniform float time;
varying vec3 vWorld;
${waterHeight}
void main(){
  vWorld=(modelMatrix*vec4(position,1.)).xyz;
  // World-space wave phases keep crests fixed as the mesh follows the eye.
  float r=length(vWorld.xz);
  vWorld.y+=surfaceRise(vWorld,time)-r*r/12742000.*smoothstep(12400.,23200.,r);
  gl_Position=projectionMatrix*viewMatrix*vec4(vWorld,1.);
  #include <logdepthbuf_vertex>
}`;
const fragment=`
#include <common>
#include <logdepthbuf_pars_fragment>
#include <cube_uv_reflection_fragment>
varying vec3 vWorld;
uniform sampler2D waveTex;
uniform sampler2D turbulence;
uniform sampler2D horizon;
uniform sampler2D bridgeMap;
uniform sampler2D shoals;
uniform sampler2D windMap;
uniform sampler2D shelter;
uniform vec4 hullOrigin;
uniform vec2 hullAxis;
${atmosphere}
vec2 slope(sampler2D t,vec2 p){return (texture2D(t,p).rg-.5)*7.31;}
vec3 bridge(vec2 p,vec2 wave){
  // Same swath as the projected steel deck in world/highways.js.
  float z=p.y-9470.-p.x*.245-max(0.,p.x-2420.)*.602+448.;
  vec2 st=vec2((p.x+256.)/9600.,z/640.);
  float d=max(abs(st.x-.5),abs(st.y-.5));
  if(d>.5)return vec3(0.);
  float span=smoothstep(-200.,1510.,p.x)*(1.-smoothstep(2030.,3600.,p.x));
  vec2 rip=vec2(.00025,.0031)*wave*(1.+1.39*span);
  vec3 hard=texture2D(bridgeMap,st+rip*.43,.46).rgb;
  vec3 soft=texture2D(bridgeMap,st+rip,1.56+span*1.035).rgb;
  return mix(hard,soft,vec3(.61,.84,.28))*(1.-smoothstep(.46,.50,d));
}
float distanceToLand(vec2 p){
  vec2 st=(p+vec2(8192.,5120.))/vec2(13824.,20480.);
  float d=max(abs(st.x-.5),abs(st.y-.5));
  float range=exp2(texture2D(shoals,st).r*11.)-4.;
  return mix(range,2044.,smoothstep(.47,.50,d));
}
vec2 channel(vec2 p){
  vec2 uv=(p+vec2(8192.,5120.))/vec2(13824.,20480.);
  float edge=max(abs(uv.x-.5),abs(uv.y-.5));
  return mix(texture2D(windMap,uv).rg,vec2(1.,0.),smoothstep(.461,.5,edge));
}
float planeShadow(vec2 w){
  float h=hullOrigin.z+3.5;
  vec2 delta=w-hullOrigin.xy+h*lightDir.xz/lightDir.y;
  if(dot(delta,delta)>8500.)return 0.;
  float blur=.18+h*.106;
  vec2 p=mat2(hullAxis.x,-hullAxis.y,hullAxis.y,hullAxis.x)*delta;
  float x=abs(p.x);
  float f=length(vec2(x,p.y-clamp(p.y,-16.,15.)))-1.86;
  float wing=max(x-17.8,abs(p.y-x*.49+1.52)-mix(3.09,.61,min(1.,x/17.8)));
  float u=min(f,wing);
  return (1.-smoothstep(-blur,blur,u))*(1.-smoothstep(5.,90.,h));
}
// The estuary is wind sheltered and its reflected horizon changes from
// buildings to trees to open sky within a single neighbourhood.
vec2 landLight(vec2 p,vec3 R,vec2 slope,float coastal){
  vec2 span=vec2(4320.,7168.);
  vec2 at=(p+vec2(4080.,-4800.))/span;
  float edge=max(abs(at.x-.5),abs(at.y-.5));
  if(edge>=.5||coastal>446.)return vec2(0.);
  float weight=(1.-smoothstep(.446,.5,edge))*(1.-smoothstep(210.,446.,coastal));
  float shade=1.-clamp(texture2D(shelter,at+.78*slope/span).g*1.298,0.,1.);
  float horizon=0.;
  float from=max(.9,coastal*.81-2.5);
  vec2 along=normalize(R.xz+vec2(.00001));
  float h=max(.021,R.y)/max(.001,length(R.xz));
  for(int i=0;i<12;i++){
    float step=float(i);
    float len=from+step*(step*.671+1.34);
    float height=textureLod(shelter,at+along*len/span,.57+.121*step).r;
    float occultation=smoothstep(-.615,.93,height*height*32.-h*len);
    horizon=max(horizon,occultation);
  }
  return vec2(shade,horizon)*weight;
}
void main(){
  #include <logdepthbuf_fragment>
  vec3 V=normalize(cameraPosition-vWorld);
  float distanceToEye=distance(cameraPosition,vWorld);
  vec2 p=vWorld.xz;
  vec2 wind=vec2(.6,.8)*time;
  vec2 st=(p-wind*3.15)*.00072;
  vec2 swell=slope(waveTex,st);
  vec2 chop=slope(turbulence,(p-wind*1.12+swell*.55)*.0042);
  vec2 wavelets=slope(waveTex,(p-vec2(-wind.y,wind.x)*.62+chop*.16)*.026);
  float lanes=texture2D(highCloud,st*.31-.0009*wind).r;
  float coastal=distanceToLand(p);
  float turbid=1.-smoothstep(4.,616.,coastal+36.*swell.x);
  vec3 structure=bridge(p,chop*.64+swell*.39);
  float bath=clamp(lanes+.18*turbid,.01,1.);
  float streak=texture2D(highCloud,mat2(.00067,-.00169,.00145,.00073)*p+.006*swell).r;
  vec2 grad=swell*.034+chop*(.047+.035*bath)+wavelets*(.062+.034*streak);
  vec2 weather=channel(p);
  float inner=weather.y;
  // Feather the swell on approaching a lee shore. Winds at the surface
  // leave streaks of darker capillary waves between calm patches.
  float lee=weather.x*(1.-.39*inner);
  float gust=smoothstep(.163,.75,.44*lanes+.56*streak);
  float energy=(.355+.688*lee)*(.714+.522*gust);
  grad*=energy;
  if(distanceToEye<266.){
    // Add short capillary waves with physically different phase speeds.
    vec2 close=slope(turbulence,p*.134-wind*.042)+.49*slope(waveTex,p*.426-wind*.068);
    float gain=(1.-smoothstep(60.,266.,distanceToEye))*mix(energy,1.,.36);
    grad+=close*gain*.047;
    grad-=vec2(.0096,.019)*gain*cos(dot(p,vec2(.106,.209))-1.516*time);
    grad-=vec2(.0239,.0139)*gain*cos(dot(p,vec2(.519,.302))-2.427*time);
  }
  vec3 N=normalize(vec3(grad.x,1.,grad.y));
  vec3 R=reflect(-V,N);
  float eye=clamp(dot(N,V),0.,1.);
  float fresnel=.021+.97*pow(1.-eye,5.);
  vec3 H=normalize(lightDir+V);
  float nh=clamp(dot(H,N),0.,1.);
  // The sub-pixel tail of the slope spectrum broadens the solar image.
  float groundPixel=max(length(dFdx(p)),length(dFdy(p)));
  float microRough=mix(.049,.102,smoothstep(.5,13.,groundPixel));
  float a=microRough*(.477+.538*energy);
  float spec=a*a/(PI*pow((nh*a)*(nh*a)+(1.-nh*nh),2.));
  float dSun=length(R-lightDir);
  float direct=sunCoverage(vWorld);
  float micro=texture2D(turbulence,st*1.052).b;
  vec2 shadow=landLight(p,R,chop*.72+swell*.53,coastal);
  float shade=max(shadow.x,max(structure.r,planeShadow(p)));
  float glitter=clamp(.41+1.22*micro+.147*wavelets.x,.16,2.11);
  float tail=.0026/(.008+.89*dSun*dSun)*smoothstep(.05,.24,eye);
  float hot=.935*spec*glitter;
  vec3 glint=vec3(1.,.382,.083)*(hot+tail+.162*exp(-dSun*7.1))*(.23+.77*direct);
  glint*=(1.-.993*shade)*(1.-.36*inner);
  float drift=texture2D(highCloud,p*.000728+swell*.013).r;
  float sand=smoothstep(.11,.8,turbid*(.548+.52*drift));
  vec3 sea=mix(vec3(.006,.029,.053),vec3(.036,.109,.136),lanes);
  sea*=.596+.62*streak+.311*micro;
  sea=mix(sea,vec3(.124,.127,.071)*(.52+drift*.78),sand*.47);
  vec3 radiance=airLight(vec3(R.x,max(.141,R.y),R.z));
  vec3 environment=textureCubeUV(horizon,R,.223).rgb;
  radiance=mix(radiance,min(environment,vec3(2.3,1.86,1.15)),.494+.21*smoothstep(.017,.11,R.y));
  // Reflected haze takes on more of the high, cool sky when the
  // rough water broadens the horizon, even on the shadow side.
  float oblique=smoothstep(.11,.74,eye);
  vec3 horizontal=mix(vec3(.145,.205,.302),vec3(.392,.294,.207),exp(-dSun*4.67));
  radiance=mix(radiance,horizontal,.308+.262*lanes-.163*oblique);
  radiance*=.659+.273*streak+.256*gust+.281*inner;
  radiance=mix(radiance,vec3(.124,.13,.113)*(.63+.88*drift),.888*shadow.y);
  vec3 c=mix(sea*(.469+.616*direct),radiance*.535,fresnel*.915);
  c*=.923+.129*micro+.083*wavelets.y*(1.-.68*inner)+.027*swell.x;
  c*=1.-(.292*shade+.417*structure.g);
  c+=glint;
  // Eddies gather around each footing and break intermittently along the
  // actual shoreline. Fade to a sandy green in the sheltered shallows.
  float ripples=.56*chop.x+.44*wavelets.y;
  float wash=smoothstep(-.37,1.22,ripples+.31*sin(time*.94+coastal*1.15+swell.x));
  float edge=1.-smoothstep(.42,6.78,coastal+chop.y*1.46);
  float breakers=(.148*edge+.544*structure.b)*(.07+.93*wash);
  c=mix(c,vec3(.709,.694,.634),min(.66,breakers));
  float d=length(V+lightDir);
  vec3 mist=mix(vec3(.204,.23,.294),vec3(1.258,.423,.148),exp(-d*3.37));
  c=mix(c,mist,1.-exp(-.000027*distanceToEye));
  c=mix(c,airLight(-V),smoothstep(23100.,85000.,distanceToEye));
  gl_FragColor=vec4(c,1.);
  ${shaderEnd}
}`;
export function bayWater(scene,u){
  const steps=[0];
  for(let i=1;i<=108;i++){
    const x=i<=48?i*1.42:i<=72?68.16+(i-48)*5:188.16*Math.pow(1.19,i-72);
    steps.push(x);
  }
  const n=steps.length-1,D=n*2;
  const g=new T.PlaneGeometry(2,2,D,D),p=g.getAttribute('position');
  for(let k=0;k<p.count;k++){
    const i=k%(D+1)-n,j=Math.floor(k/(D+1))-n;
    p.setXY(k,Math.sign(i)*steps[Math.abs(i)],-Math.sign(j)*steps[Math.abs(j)]);
  }
  const water=mesh(scene,g,new T.ShaderMaterial({uniforms:u,vertexShader:vertex,fragmentShader:fragment}),0,-3.5,0,false);
  water.rotation.x=-Math.PI/2;
  water.name='San Francisco Bay';
  water.frustumCulled=false;
  return water;
}
