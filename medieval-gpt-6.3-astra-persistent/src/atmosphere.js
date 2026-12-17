// Integrate light along the view ray inside the cold layer of mist over the island.
// This separate, low-resolution pass uses moon visibility and the room light grid.
import * as T from '../vendor/three.module.min.js';
import {random} from './math.js';

export function cloudField(){
 const N=48,v=new Uint8Array(N*N*N),r=random(917);
 for(let i=0;i<v.length;i++)v[i]=r(0,256);
 const texture=new T.Data3DTexture(v,N,N,N);
 texture.format=T.RedFormat;texture.magFilter=texture.minFilter=T.LinearFilter;
 texture.wrapR=texture.wrapT=texture.wrapS=T.RepeatWrapping;texture.needsUpdate=true;
 return texture;
}
export const scattering=`
uniform highp sampler3D cloudVolume;
uniform highp sampler2DArray art;
uniform highp sampler2DShadow sunDepth;
uniform highp sampler2D lampTex;
uniform highp usampler3D lightIndex;
uniform mat4 sunVP;
uniform mat3 toWorld;
uniform vec4 lens;
uniform vec3 eye,sun;
uniform vec4 bursts[12];
float occlusion(vec3 p){
 vec3 q=(sunVP*vec4(p,1.)).xyz*.5+.5;
 return texture(sunDepth,q);
}
void main(){
 float z=texture(depth,v).r;
 float d=lens.z/(lens.w-z);
 vec3 ray=toWorld*vec3((v*2.-1.)*lens.xy,-1.);
 d*=length(ray);
 ray=normalize(ray);
 vec3 pMin=(vec3(-79.,-1.4,-63.)-eye)/ray;
 vec3 pMax=(vec3(79.,41.,53.)-eye)/ray;
 vec3 near=min(pMin,pMax),far=max(pMin,pMax);
 float a=max(max(max(near.x,near.y),near.z),0.);
 float b=min(min(min(far.x,far.y),far.z),d);
 if(b<=a) {outColor=vec4(0.);return;}
 float ds=min(6.,(b-a)/18.);
 float f=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));
 vec3 wind=vec3(-time*.0125,.01*sin(time*.07853981634),-.03*cos(time*.07853981634));
 float trans=1.;
 vec3 scattering=vec3(0.);
 float phase=.45+1.89*pow(sat(dot(ray,sun)),4.);
 for(int i=0;i<18;i++){
  float len=b-(float(i)+f)*ds;
  vec3 p=eye+len*ray;
  float shape=1.-smoothstep(.846,1.149,length(p.xz*vec2(.01454,.01828)));
  float height=max(0.,p.y-1.);
  float low=exp(-height*.32);
  vec3 q=p*vec3(.0021,.00374,.00263);
  float n=texture(cloudVolume,q+wind).r*.571
    +texture(cloudVolume,q*2.843+wind).r*.281
    +texture(cloudVolume,q*6.185+wind*2.).r*.148;
  float density=(.00152*exp(-height*.076)+.00433*low)*shape;
  density*=smoothstep(-1.,.86,p.y)*(1.-smoothstep(21.,40.,p.y))*smoothstep(.14,.83,n)*1.64;
  float vis=occlusion(p);
  vec3 lit=vec3(.074,.108,.17)+vec3(.139,.269,.418)*vis*phase+vec3(.46,.621,.889)*flash;
  if(p.y>20.46&&p.y<27.89&&p.z> -6.279&&p.z<.897&&abs(p.x-3.123)<3.86){
   float u=p.z+6.286;
   vec2 pane=(p.xy-vec2(3.123,26.087)+u*vec2(-.124,.989))/3.282;
   float mask=(1.-smoothstep(.362,.513,length(pane)))*(1.-smoothstep(23.,68.,len));
   if(mask>.001){
    vec3 filterColor=textureLod(art,vec3(.5+pane,0.),4.37).rgb;
    float air=.026*mask*n;
    density+=air;
    lit+=filterColor*vec3(.675,.89,1.216)*(.83+flash*1.798);
   }
  }
  ivec3 cell=clamp(ivec3(floor((p+vec3(77.,16.5,66.))/2.75)),ivec3(0),ivec3(55,25,47));
  cell.x*=2;
  int id=int(texelFetch(lightIndex,cell,0).r);
  if(id>0){
   vec4 lamp=texelFetch(lampTex,ivec2(0,id),0);
   vec3 dir=p-lamp.xyz;
   float range=dot(dir,dir);
   lit+=vec3(1.,.34,.067)*lamp.w*max(0.,1.-range*.0195)/(range+1.14);
  }
  for(int k=0;k<12;k++){
   vec4 burst=bursts[k];if(burst.w<.001)break;
   vec3 q=p-burst.xyz;
   lit+=vec3(1.,.234,.026)*burst.w/(dot(q,q)+3.);
  }
  float stepDepth=sat(ds*density);
  scattering+=trans*lit*stepDepth;
  trans*=1.-stepDepth;
 }
 outColor=vec4(scattering,1.-trans);
}`;
