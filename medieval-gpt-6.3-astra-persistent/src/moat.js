import * as T from '../vendor/three.module.min.js';
import {stormMap,dropNormals} from './weather.js';
import {inlet} from './whitewater.js';
import {shared} from './shading.js';

// A vertical water-depth survey, then a two-pass chamfer distance to the
// submerged feet of rocks, banks and piers. The channel is in metres.
function soundings(world,mobile){
 const n=mobile?576:1152,k=92.16/n,depth=stormMap(world,n,true);
 const h=new Float32Array(n*n);
 for(let i=0;i<h.length;i++)h[i]=depth[i]>=-.014?0:9;
 for(let y=1;y<n-1;y++)for(let x=1;x<n-1;x++){
  let j=n*y+x;if(!h[j])continue;
  h[j]=Math.min(h[j],h[j-1]+k,h[j-n]+k,h[j-n-1]+k*1.4142,h[j-n+1]+k*1.4142);
 }
 for(let y=n-2;y>0;y--)for(let x=n-2;x>0;x--){
  let j=n*y+x;if(!h[j])continue;
  h[j]=Math.min(h[j],h[j+1]+k,h[j+n]+k,h[j+n-1]+k*1.4142,h[j+n+1]+k*1.4142);
 }
 const bytes=new Uint8Array(n*n*2);
 for(let i=0;i<h.length;i++){
  bytes[2*i]=Math.min(255,Math.max(0,Math.round(-depth[i]*98)));
  bytes[2*i+1]=Math.min(255,Math.round(h[i]*132));
 }
 const t=new T.DataTexture(bytes,n,n,T.RGFormat);
 t.magFilter=T.LinearFilter;t.minFilter=T.LinearMipmapLinearFilter;
 t.generateMipmaps=true;t.needsUpdate=true;
 return t;
}

function reflections(world){
 // Allow one strong reflection per stretch of bank. An opposite bank
 // cannot cast an unbroken highlight through the central island.
 const bright=Array.from({length:32},()=>new T.Vector4(0,0,0,0));
 for(const {p:[x,y,z],power} of world.lamps){
  const r=Math.hypot(x*.78,z);
  if(y<1||y>15.52||r<18.36||r>42.8||power<5.8)continue;
  const id=Math.floor(((Math.atan2(x*.78,z)/Math.PI+1)*16))%32;
  const strength=power/(1+.016*(r-29)**2);
  if(strength>bright[id].w)bright[id].set(x,y,z,strength);
 }
 return bright;
}
const waterVert=inlet+`
out vec3 P;
#ifdef IMPACT
uniform highp sampler3D waterline;
out vec3 froth;
float level(vec3 loc){return (textureLod(waterline,loc,0.).r*255.-128.)/352.;}
#endif
void main(){
 P=position;
 #ifdef IMPACT
 // Axis X of the tank is along the incoming stone. The surrounding
 // plane meets a flat flange beyond the last disturbed cells.
 vec2 q=position.xy;
 vec3 uvw=vec3(q/3.72+.5,(poolStrike.z+.5)/101.);
 vec3 dx=vec3(1./112.,0.,0.),dz=dx.yxz;
 vec2 slope=vec2(level(uvw-dx)-level(uvw+dx),level(uvw-dz)-level(uvw+dz))*(56./3.72);
 float edge=(1.-smoothstep(.898,1.611,length(q)))*(1.-smoothstep(76.,99.86,poolStrike.z));
 mat2 m=toWorldXZ();
 P.xz=poolStrike.xy+m*q*poolStrike.w;
 P.y=level(uvw)*poolStrike.w*edge;
 froth=vec3(m*slope,textureLod(waterline,uvw,0.).g)*edge;
 #endif
 gl_Position=projectionMatrix*viewMatrix*vec4(P,1.);
}
`;
const waterFrag=shared+inlet+dropNormals+`
#ifdef IMPACT
in vec3 froth;
#endif
uniform sampler2D mirror,shoal;
uniform vec4 ripples[12],bankLights[32];
uniform mat4 mirrorVP;
uniform vec3 sun;
uniform highp sampler2DShadow sunDepth;
uniform mat4 sunVP;
in vec3 P;
out vec4 fragColor;
vec2 reflectUV(vec3 d){
 vec4 screen=mirrorVP*vec4(P+d,1.);
 return screen.xy/max(screen.w,.01)*.5+.5;
}
void main(){
 // The dry well to the cellar passes through the central island.
 if(abs(P.x)<14.54&&P.z>13.55&&P.z<19.675)discard;
 vec3 V=normalize(eye-P);
 float distance=length(eye-P);
 float t=time*.07853981634;
 vec2 q=P.xz;
 float basin=length(q-poolStrike.xy);
 #ifdef IMPACT
 if(basin>1.724*poolStrike.w)discard;
 #else
 if(basin<1.68*poolStrike.w)discard;
 #endif
 vec2 floorUV=q/92.16+.5;
 vec2 bed=texture(shoal,floorUV).rg;
 float shore=bed.g*1.9318;
 float depth=bed.r*2.602;
 vec2 drift=vec2(sin(t),cos(t));
 vec4 a=cloud(q*.058+drift*.25);
 vec4 b=cloud(q*.181+vec2(sin(t*3.),cos(t*2.))*.25);
 vec4 c=cloud(vec2(q.x+q.y*.22,q.y*3.7)*.082+vec2(-time*.0375,time*.025));
 vec2 wave=(a.rg-.5)*.064+(b.rb-.5)*.039+(c.bg-.5)*vec2(.024,.069);
 float chop=sin(q.x*8.62-q.y*.713+4.*a.b-t*103.)*.011+sin(q.x*4.527+1.337*q.y-t*81.)*.0192;
 wave+=vec2(chop,.27*chop);
 float detail=1.-smoothstep(14.,32.,distance);
 vec3 splash=vec3(0.);
 if(detail>.001){
  splash=rings(q,1.56,6.826)+.674*rings(q.yx,2.043,164.3).yxz+.412*rings(q,2.873,213.71);
  splash*=detail*(.46+.71*rainAmount);
  wave+=splash.xy*.112;
 }
 float foam=0.;
 float impact=0.;
 #ifdef IMPACT
 wave+=froth.xy*.791;
 vec4 churn=cloud(q*2.63+wave*.16+vec2(-time*.1125,time*.1375));
 float broken=smoothstep(.247,.801,a.r*.262+b.r*.246+churn.b*.561);
 foam+=froth.z*broken*(.118+.263*churn.g);
 wave+=froth.z*(churn.rg-.5)*.863;
 #endif
 for(int i=0;i<12;i++){
  vec4 event=ripples[i];
  if(event.w<.001)break;
  vec2 off=q-event.xy;
  float d=length(off);
  float u=event.z;
  float radius=3.26*u+.041;
  vec4 drift=cloud(q*.379+vec2(-.025,.0375)*time);
  float rumple=.43*(a.g-.5)+.26*(b.r-.5)+.17*(drift.g-.5);
  float crest=d-radius+rumple*min(1.,u*3.63);
  float energy=event.w*smoothstep(0.,.139,u)*(1.-smoothstep(.296,3.46,u));
  float height=sin(crest*8.517+.833*a.r)*exp(-abs(crest)*1.273)*energy*(.28+.55*drift.r);
  wave+=off/(d+.036)*height*.162;
  float zone=energy*(1.-smoothstep(-.19,.258,crest))*exp(-.437*d);
  float distanceFromLip=abs(d-1.328*u+rumple*1.633);
  float broken=smoothstep(.213,.717,drift.b*.643+b.b*.351+.307*(c.g-.5));
  float wake=zone*(.377+.649*exp(-distanceFromLip*2.774))*(.232+.876*broken);
  wave+=wake*(drift.ag-.5)*.292;
  foam+=smoothstep(.25,.717,height+b.r*.203)*(.019+.198*c.b);
  foam+=wake*(.112+.247*drift.r);
  impact+=zone*(1.+.873*wake);
 }
 wave*=.879+.22*rainAmount;
 vec3 N=normalize(vec3(wave.x,1.,wave.y));
 vec3 R=reflect(-V,N);
 float facing=sat(dot(N,V));
 float fres=.028+.913*pow(1.-facing,4.63);
 float h=mix(4.811,19.86,smoothstep(.0,.733,V.y));
 vec2 flatUV=reflectUV(vec3(0.));
 vec2 uv=reflectUV(R*h);
 vec2 sep=abs(uv-.5);
 float good=1.-smoothstep(.461,.499,max(sep.x,sep.y));
 uv=mix(flatUV,uv,good);
 vec2 w=vec2(.00047,.00083)*(1.+1.24*rainAmount);
 vec3 refl=texture(mirror,uv).rgb*2.;
 refl+=texture(mirror,uv+w).rgb+texture(mirror,uv-w).rgb;
 refl*=.25;
 // A dark, silty bottom, distorted according to view angle and water depth.
 vec3 incoming=refract(-V,N,.752);
 vec2 gravel=q+incoming.xz*min(1.247,depth)/max(.25,-incoming.y);
 vec4 mud=cloud(gravel*.236);
 vec4 stones=texture(relief,vec3(gravel*.269,4.));
 vec3 suspended=vec3(.011,.029,.032)*(.42+.94*mud.b);
 vec3 silt=vec3(.051,.049,.024)*(.361+1.047*stones.b)*(.574+.716*b.g);
 vec3 lagoon=mix(silt,suspended,1.-exp(-depth*2.317));
 lagoon*=.356+.644*smoothstep(.0,.314,shore);
 vec3 color=mix(lagoon,refl,fres);
 vec3 sc=(sunVP*vec4(P+vec3(0.,.043,0.),1.)).xyz*.5+.5;
 float lit=texture(sunDepth,sc);
 color+=vec3(.38,.557,.741)*pow(sat(dot(R,sun)),488.)*.77*lit;
 // Whitewater clings to the broken waterline and to the expanding bore.
 float bubble=cloud(q*1.212+drift+wave*.386).b;
 float edge=exp(-shore*(6.38+3.*a.r))*smoothstep(.36,.83,.676*b.b+.718*bubble-.082*sin(21.*shore+17.*t));
 foam+=edge*.212+.132*impact*smoothstep(.426,.837,bubble)+splash.z*.046;
 color+=vec3(.227,.391,.491)*foam+vec3(.038,.052,.061)*flash;
 for(int i=0;i<12;i++){
   vec4 e=bursts[i];if(e.w==0.)break;
   vec3 d=e.xyz-P;
   color+=vec3(1.,.29,.044)*e.w/(dot(d,d)+3.1)*pow(sat(dot(R,normalize(d))),94.)*(.274+.399*b.b);
 }
 for(int i=0;i<32;i++){
   vec4 l=bankLights[i];
   if(l.w<=.01)continue;
   vec3 delta=l.xyz-P;
   float dd=dot(delta,delta);
   if(dd>619.||dot(l.xz,q)<.517*dot(q,q))continue;
   vec3 L=normalize(delta);
   vec2 width=normalize(L.xz+.00001)-normalize(R.xz+.00001);
   float spec=exp(-142.*dot(width,width))*pow(sat(dot(R,L)),13.);
   float shimmer=.861+.129*sin(107.*t+l.x)+.061*sin(173.*t+l.z);
   color+=vec3(1.,.337,.07)*shimmer*spec*l.w*(.487+fres)/(dd+.771);
 }
 fragColor=vec4(haze(color,P),1.);
}`;
export function stillWater(world,u,mirror,mirrorVP,mobile){
 const water=new T.Mesh(world.water,new T.ShaderMaterial({
  glslVersion:T.GLSL3,side:T.DoubleSide,vertexShader:waterVert,fragmentShader:waterFrag,
  uniforms:{...u,mirror:{value:mirror.texture},mirrorVP:{value:mirrorVP},shoal:{value:soundings(world,mobile)},bankLights:{value:reflections(world)}}
 }));
 const patch=new T.Mesh(new T.PlaneGeometry(3.72,3.72,mobile?86:143,mobile?86:143),
  new T.ShaderMaterial({glslVersion:T.GLSL3,defines:{IMPACT:1},side:T.DoubleSide,
   vertexShader:waterVert,fragmentShader:waterFrag,uniforms:water.material.uniforms}));
 patch.frustumCulled=patch.visible=false;
 water.add(patch);water.userData.patch=patch;
 water.renderOrder=patch.renderOrder=2;
 return water;
}
