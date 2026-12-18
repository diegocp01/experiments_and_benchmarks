// Integrate light along the view ray inside the cold layer of mist over the island.
// This separate, low-resolution pass uses moon visibility and the room light grid.
import * as T from '../vendor/three.module.min.js';
import {probeGLSL,shellGLSL} from './radiance.js';
import {random} from './math.js';

export function cloudField(){
 const N=48,v=new Uint8Array(N*N*N),r=random(917);
 for(let i=0;i<v.length;i++)v[i]=r(0,256);
 const texture=new T.Data3DTexture(v,N,N,N);
 texture.format=T.RedFormat;texture.magFilter=texture.minFilter=T.LinearFilter;
 texture.wrapR=texture.wrapT=texture.wrapS=T.RepeatWrapping;texture.needsUpdate=true;
 return texture;
}
export const scattering=probeGLSL+shellGLSL+`
uniform highp sampler3D cloudVolume;
uniform highp sampler2DArray art;
uniform highp sampler2DShadow sunDepth;
uniform highp sampler2D lampTex;
uniform highp usampler3D lightIndex;
uniform mat4 sunVP;
uniform mat3 toWorld;
uniform vec4 lens;
uniform vec2 rayShift;
uniform vec3 eye,sun;
uniform vec4 bursts[12];
float occlusion(vec3 p){
 vec3 q=(sunVP*vec4(p,1.)).xyz*.5+.5;
 return texture(sunDepth,q);
}
void main(){
 float z=texture(depth,v).r;
 float d=lens.z/(lens.w-z);
 vec3 ray=toWorld*vec3((v*2.-1.+rayShift)*lens.xy,-1.);
 d*=length(ray);
 ray=normalize(ray);
 vec3 pMin=(vec3(-79.,-1.4,-63.)-eye)/ray;
 vec3 pMax=(vec3(79.,41.,53.)-eye)/ray;
 vec3 near=min(pMin,pMax),far=max(pMin,pMax);
 float a=max(max(max(near.x,near.y),near.z),0.);
 float b=min(min(min(far.x,far.y),far.z),d);
 if(b<=a) {outColor=vec4(0.);return;}
 float ds=(b-a)/float(VOLUME_STEPS);
 float f=fract(noisePhase+52.982*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));
 vec3 wind=vec3(-time*.0125,.01*sin(time*.07853981634),-.03*cos(time*.07853981634));
 float trans=1.;
 vec3 scattering=vec3(0.);
 float phase=.285+1.58*pow(sat(dot(ray,sun)),6.);
 for(int i=0;i<VOLUME_STEPS;i++){
  float len=a+(float(i)+f)*ds;
  vec3 p=eye+len*ray;
  float shape=1.-smoothstep(.846,1.149,length(p.xz*vec2(.01454,.01828)));
  float height=max(0.,p.y-1.);
  float low=exp(-height*.326);
  vec4 room=roomProbe(p);
  vec3 q=p*vec3(.0021,.00374,.00263);
  float n=texture(cloudVolume,q+wind).r*.571
    +texture(cloudVolume,q*2.843+wind).r*.281
    +texture(cloudVolume,q*6.185+wind*2.).r*.148;
  float density=(.00173*exp(-height*.044)+.00477*low)*shape;
  density*=smoothstep(-1.,.86,p.y)*(1.-smoothstep(22.,40.,p.y))*smoothstep(.254,.81,n)*1.68;
  density+=.014*low*shape*smoothstep(.43,.716,n)*room.r;
  // Lamplit air is slightly dusty indoors. The same probe grid shelters
  // the chambers from the cold outdoor scattering and the rain.
  float exterior=smoothstep(.008,.49,room.r);
  density=mix(.00365*shape*(.43+n)*smoothstep(-.6,2.,p.y),density,exterior);
  float vis=occlusion(p);
  vec3 lit=vec3(.023,.038,.051)+vec3(.058,.093,.134)*exterior;
  lit+=vec3(.158,.25,.311)*vis*phase+vec3(.416,.589,.832)*flash*exterior;
  lit+=room.b*room.b*vec3(.91,.316,.074);
  if(p.z>10.05&&p.z<19.87&&p.y>12.7&&p.y<18.77&&p.x>-9.71&&p.x<14.){
   float h=p.z-10.09;
   float x=p.x+.31*h;
   vec2 aperture=vec2(min(abs(x+6.38),abs(x+2.15)),abs(p.y-16.11+h*.47));
   float beam=(1.-smoothstep(.41,.91,aperture.x))*(1.-smoothstep(1.55,2.57,aperture.y));
   beam*=1.-smoothstep(.95,6.541,h);
   lit+=vec3(.19,.338,.576)*beam*(1.+2.14*flash);
   density+=.0174*beam*(.43+n);
  }
  if(p.y>20.46&&p.y<27.89&&p.z> -6.279&&p.z<.897&&abs(p.x-3.123)<3.86){
   float u=p.z+6.286;
   vec2 pane=(p.xy-vec2(3.123,26.087)+u*vec2(-.124,.989))/3.282;
   bool aisle=abs(pane.x)>.552;
   float mask=1.-smoothstep(.362,.509,length(pane));
   if(aisle){
    pane=(vec2(abs(pane.x),pane.y)*3.282-vec2(2.796,-1.413))/vec2(1.556,4.346);
    mask=1.-smoothstep(.416,.489,max(abs(pane.x),abs(pane.y)));
    mask*=smoothstep(.0,.042,abs(pane.x))*(1.-smoothstep(.275,.506,pane.y+abs(pane.x)*.206));
   }
   mask*=1.-smoothstep(23.,68.,len);
   if(mask>.001){
    vec3 filterColor=textureLod(art,vec3(.5+pane,aisle?12.:0.),clamp(2.91+.31*u,3.11,5.61)).rgb;
    float air=.038*mask*n;
    density+=air;
    lit+=filterColor*vec3(.592,.869,1.397)*(.951+flash*2.137)*(.527+.739*mask);
   }
  }
  ivec3 cell=clamp(ivec3(floor((p+vec3(77.,16.5,66.))/2.75)),ivec3(0),ivec3(55,25,47));
  cell.x*=2;
  int id=int(texelFetch(lightIndex,cell,0).r);
  if(id>0){
   vec4 lamp=texelFetch(lampTex,ivec2(0,id),0);
   vec3 dir=p-lamp.xyz;
   float range=dot(dir,dir);
   float radius=texelFetch(lampTex,ivec2(1,id),0).x;
   float vis=shellShadow(id-1,dir,sqrt(range),1./radius,vec3(0.),1.,1.);
   float tail=sat(1.-range/(radius*radius));
   lit+=vec3(1.,.388,.102)*lamp.w*tail*tail*(.062+mix(.584,1.18,exterior)*vis)/(range+.71);
  }
  for(int k=0;k<12;k++){
   vec4 burst=bursts[k];if(burst.w<.001)break;
   vec3 q=p-burst.xyz;
   lit+=vec3(1.,.234,.026)*burst.w/(dot(q,q)+3.);
  }
  float stepDepth=1.-exp(-ds*density);
  scattering+=trans*lit*stepDepth;
  trans*=1.-stepDepth;
 }
 outColor=vec4(scattering,1.-trans);
}`;
