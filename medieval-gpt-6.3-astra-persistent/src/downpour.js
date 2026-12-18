import * as T from '../vendor/three.module.min.js';
import {stormMap,stormSpan,drift,rainfall} from './weather.js';
import {random} from './math.js';

// A seamless lattice surrounds the camera. Drops move in world coordinates,
// irrespective of cuts or camera velocity. Recycle only beyond the fade.
const vertex=`
in vec4 origin;
uniform float time,flash,rainAmount,subframe,viewportHeight;
uniform vec3 eye;
uniform highp sampler2D catchment;
uniform highp usampler3D lightIndex;
uniform highp sampler2D lightTable;
uniform vec4 bursts[12];
out vec2 st;
out vec3 radiance;
flat out float strength;
flat out float splash;
const vec2 wind=vec2(${drift[0]},${drift[1]});
const float span=${stormSpan}.;
const float period=32.;
void main(){
 st=position.xy*2.;
 gl_Position=vec4(2.,2.,2.,1.);
 float activeAmount=smoothstep(origin.w-.039,origin.w+.041,rainAmount);
 if(activeAmount<.002)return;
 float speed=(16.+floor(fract(origin.x*139.16)*8.))*.4;
 vec3 centre=vec3(eye.x+wind.x*eye.y,eye.y,eye.z+wind.y*eye.y);
 vec3 lattice=period*(fract(origin.xyz-vec3(0.,time*speed/period,0.)-centre/period+.5)-.5);
 vec3 line=centre+lattice;
 vec3 p=vec3(line.x-wind.x*line.y,line.y,line.z-wind.y*line.y);
 float radius=length(p-eye);
 if(radius>15.97||radius<.47)return;
 float stop=textureLod(catchment,line.xz/span+.5,0.).r;
 if(max(abs(line.x),abs(line.z))>span*.496)stop=.06;
 float above=p.y-stop;
 if(above< -1.29||p.y<-.04)return;
 float amount=smoothstep(.5,1.41,radius)*(1.-smoothstep(9.4,15.91,radius))*activeAmount;
 vec3 direction=vec3(wind.x,-1.,wind.y);
 float size=fract(dot(origin.xyz,vec3(128.51,219.17,87.173)));
 float len=(.053+.099*size)*subframe;
 float width=.0017+.00291*size*size;
 splash=0.;
 if(above<.0){
  if(radius>10.7||stop<-.01)return;
  splash=1.;
  float age=-above/speed;
  float lift=.514+.76*size;
  float phi=origin.w*137.213+origin.x*41.23;
  vec2 dir=vec2(sin(phi),cos(phi))*(.359+size*.506);
  direction=vec3(dir.x,lift-9.81*age,dir.y);
  p=vec3(line.x-wind.x*stop,stop+.009,line.z-wind.y*stop);
  p+=vec3(dir.x*age,lift*age-4.905*age*age,dir.y*age);
  len=.006+.017*size;width=.0026+.0015*size;
  amount*=.94*(1.-smoothstep(.041,.132,age));
 }
 vec4 view=viewMatrix*vec4(p,1.);
 if(view.z>-.19)return;
 float pixel=2.*(-view.z)/(viewportHeight*projectionMatrix[1][1]);
 vec4 clip=projectionMatrix*view;
 if(max(abs(clip.x),abs(clip.y))>clip.w+.41)return;
 vec3 motion=mat3(viewMatrix)*direction;
 vec2 axis=motion.xy-motion.z*view.xy/view.z;
 float dl=length(axis);
 if(dl<.02)return;
 axis/=dl;
 float widthOnFilm=max(1.16*pixel,width);
 float lengthOnFilm=max(len*dl,2.21*pixel);
 view.xy+=(axis*(st.y*lengthOnFilm)+vec2(-axis.y,axis.x)*(st.x*widthOnFilm))*.5;
 gl_Position=projectionMatrix*view;
 vec3 sun=normalize(vec3(-.833,.398,-.446));
 float glare=pow(max(0.,dot(sun,normalize(p-eye))),9.);
 vec3 cold=vec3(.37,.488,.619)*(.631+.913*glare+1.3*flash);
 ivec3 cell=clamp(ivec3(floor((p+vec3(77.,16.5,66.))/2.75)),ivec3(0),ivec3(55,25,47));
 cell.x*=2;
 uvec4 list=texelFetch(lightIndex,cell,0);
 float warm=0.;
 for(int i=0;i<3;i++){
  int id=int(list[i]);if(id==0)break;
  vec4 lamp=texelFetch(lightTable,ivec2(0,id),0);
  vec3 delta=lamp.xyz-p;
  float dd=dot(delta,delta);
  warm+=max(0.,1.-dd*.045)*lamp.w/(.406+dd);
 }
 for(int i=0;i<4;i++){
  if(bursts[i].w<.001)break;
  vec3 d=p-bursts[i].xyz;
  warm+=.85*bursts[i].w/(1.+dot(d,d));
 }
 radiance=cold+vec3(.57,.286,.091)*min(4.9,warm);
 strength=amount*(.119+.217*size)*min(1.,width/widthOnFilm);
 if(splash<.5)strength/=subframe;
}`;
const fragment=`
in vec2 st;
in vec3 radiance;
flat in float strength;
flat in float splash;
out vec4 color;
void main(){
 float a=(1.-st.x*st.x)*smoothstep(.0,.54,1.-abs(st.y));
 float detail=splash>.5?1.:.81+.249*st.y;
 color=vec4(radiance,clamp(a*detail*strength,0.,.938));
}`;
export function rain(world,fx,u,mobile){
 const N=mobile?768:1536;
 const map=new T.DataTexture(stormMap(world,N),N,N,T.RedFormat,T.FloatType);
 map.needsUpdate=true;
 const count=mobile?11016:38568,seed=random(0x2314147),a=new Float32Array(count*4);
 for(let i=0;i<count*4;i++)a[i]=seed();
 const g=new T.InstancedBufferGeometry().copy(new T.PlaneGeometry(1,1));
 g.instanceCount=count;
 g.setAttribute('origin',new T.InstancedBufferAttribute(a,4));
 const uniforms={...u,catchment:{value:map},subframe:{value:1},viewportHeight:{value:1080}};
 const m=new T.ShaderMaterial({uniforms,vertexShader:vertex,fragmentShader:fragment,
  transparent:true,depthWrite:false,side:T.DoubleSide,glslVersion:T.GLSL3});
 m.forceSinglePass=true;
 const mesh=new T.Mesh(g,m);mesh.frustumCulled=false;mesh.renderOrder=10;fx.add(mesh);
 return (t,outside,height,sample)=>{
  mesh.visible=outside;
  u.rainAmount.value=rainfall(t);
  uniforms.subframe.value=sample?.shutter&&sample.count>=5?.334:1;
  uniforms.viewportHeight.value=height;
 };
}
