// Tumbling brands. Both passes read precisely the same transform and
// velocity, including a stopped frame or a jump directly into a shot.
import * as T from '../vendor/three.module.min.js';
import {volumes} from './volumes.js';
import {shared,softDepth} from './shading.js';

const body=`
in vec4 brand,velocity;
out vec3 point,texturePoint;
out vec3 axis;
out float clock,heat;
uniform float time;
mat3 spin(vec3 d,float a){
 float c=cos(a),s=sin(a);
 return mat3(c)+outerProduct(d,d)*(1.-c)+mat3(0,d.z,-d.y,-d.z,0,d.x,d.y,-d.x,0)*s;
}
void main(){
 vec3 n=normalize(position);
 bool waiting=velocity.w<0.;
 float stamp=waiting?velocity.y:time;
 float seed=waiting?-velocity.w-1.:velocity.w;
 heat=waiting?velocity.z:1.;
 mat3 m=spin(normalize(vec3(.31,.83,.229)),stamp*8.560840+seed*3.817);
 axis=m*n;
 float crack=sin(n.y*13.+n.z)*sin(n.z*11.74+n.x)*sin(6.*n.x-n.y);
 float r=brand.w*(.224+.014*crack+.009*sin(23.*n.z+31.*n.y));
 point=brand.xyz+r*axis;texturePoint=n;
 clock=time*3.61283155+seed;
 gl_Position=projectionMatrix*viewMatrix*vec4(point,1.);
}`;
const crust=shared+`
in vec3 point,texturePoint,axis;
in float clock,heat;
out vec4 outColor;
void main(){
 vec3 q=texturePoint;
 vec4 charred=cloud(q.xy*.63+q.zz*.337);
 vec4 cracks=cloud(q.yz*.379+q.xx*.381);
 float burn=smoothstep(.47,.56,.53*charred.b+.46*cracks.b+.073*charred.a);
 vec3 c=mix(vec3(.023,.013,.01),vec3(.664,.073,.006),burn);
 c+=vec3(1.183,.157,.012)*smoothstep(.416,.504,cracks.g)*(1.-smoothstep(.504,.563,cracks.g));
 c*=.893+.27*sin(clock+charred.r*7.);
 float iron=1.-smoothstep(.021,.064,min(abs(q.z),abs(q.y)));
 c=mix(c,vec3(.086,.047,.016)*(.463+cracks.g),iron);
 float f=1.-abs(dot(normalize(axis),normalize(eye-point)));
 c+=vec3(1.74,.316,.02)*f*f;
 c=mix(vec3(.027,.023,.019)*(.56+.561*axis.y),c,heat);
 outColor=vec4(haze(c,point),1.);
}`;
const bound=`
in vec4 brand,velocity;
in float age;
uniform vec3 eye;
uniform float softDepth;
flat out vec4 hot;
flat out vec4 flow;
flat out mat3 basis;
out vec3 pointer;
void main(){
 vec3 z=-normalize(velocity.xyz),x=normalize(cross(vec3(.103,1.,0.),z)),y=cross(z,x);
 basis=mat3(x,y,z);
 float speed=length(velocity.xyz)/brand.w;
 // The fire has only travelled as far as the core. A fresh plume cannot
 // extend all the way back through the cradle and into the ground.
 float l=min(.478+speed*age,clamp(speed*.239,2.073,6.521));
 vec3 local=vec3(position.xy*3.34,(position.z+.5)*(l+.482)-.482);
 vec3 p=brand.xyz+brand.w*(basis*local);
 hot=brand;flow=vec4(velocity.w,l,dot(z,vec3(0.,1.,0.)),length(velocity.xyz));
 pointer=p-eye;
 gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
 if(softDepth>.5)gl_Position.z=0.;
}`;

const flames=softDepth+`
uniform highp sampler3D draft;
uniform vec3 eye;
uniform float time,fibrePhase;
flat in vec4 hot,flow;
flat in mat3 basis;
in vec3 pointer;
out vec4 outColor;
float random(vec2 uv){return fract(52.982*fract(dot(uv,vec2(.06711056,.00583715))));}
void main(){
 vec3 v=normalize(pointer);
 vec3 E=(eye-hot.xyz)*basis/hot.w,D=v*basis;
 vec3 lo=(vec3(-1.67,-1.67,-.482)-E)/D,hi=(vec3(1.67,1.67,flow.y)-E)/D;
 vec3 start=min(lo,hi),end=max(lo,hi);
 float enter=max(max(0.,start.x),max(start.y,start.z));
 float leave=min(end.x,min(end.y,end.z));
 if(softDepth>.5){
  float z=depthInMetres()/max(.001,-(mat3(viewMatrix)*v).z);
  leave=min(leave,z/hot.w);
 }
 if(leave<=enter)discard;
 float thickness=leave-enter;
 float ds=thickness/float(BRAND_STEPS);
 float j=fract(random(gl_FragCoord.xy)+max(0.,fibrePhase));
 vec3 sum=vec3(0.);
 float opacity=0.;
 for(int i=0;i<BRAND_STEPS;i++){
  vec3 p=E+D*(enter+(float(i)+j)*ds);
  float axial=max(0.,p.z),age=axial/flow.y;
  p.y-=age*age*.367;
  vec3 parcel=p*vec3(.183,.209,.057)-vec3(.0,0.,time*.8125)+flow.x;
  float a=texture(draft,parcel).r-.5;
  float b=texture(draft,parcel.yzx*vec3(1.17,2.6,1.21)-vec3(.0,time*.1375,0.)).r-.5;
  p.xy+=vec2(a,b)*(.133+1.277*age);
  float radius=.277+.301*age+.094*sin(age*3.1415926);
  float d=length(vec3(p.xy,min(0.,p.z)))/radius;
  if(d>1.778)continue;
  float plume=texture(draft,parcel*vec3(2.,2.2,1.91)+.031*a).r-.5;
  float grain=texture(draft,parcel*vec3(3.67,3.3,4.07)-.076*plume).r-.5;
  float noise=.621*a+.429*b+.772*plume+.38*grain;
  float edge=.916-d+noise*(1.29+.749*age)-.762*age;
  float burn=smoothstep(-.23,.418,edge);
  float gas=1.-smoothstep(.676,1.,age);
  float shell=1.-smoothstep(.0,.271,abs(edge-.028));
  float luminous=clamp(.52+.71*edge+.489*noise-.61*age,0.,1.);
  float density=(2.36*burn+1.594*shell)*gas*(1.-smoothstep(1.17,1.717,d));
  density*=.196+.804*smoothstep(.0,.591,p.z+.14*noise);
  float alpha=(1.-exp(-density*ds))*(1.-opacity);
  vec3 mid=vec3(2.17,.067,.002)+vec3(3.171,.361,.009)*luminous;
  mid+=vec3(.842,1.341,.237)*pow(luminous,6.);
  vec3 light=(mid*(.377+.937*burn)+vec3(4.99,1.56,.17)*shell)*(.04+.96*exp(-age*2.62));
  sum+=light*alpha;opacity+=alpha;
  if(opacity>.993)break;
 }
 if(opacity<.003)discard;
 outColor=vec4(sum/opacity,opacity);
}`;
export function brands(pipe){
 const capacity=18;
 const buffer=()=>new T.InstancedBufferAttribute(new Float32Array(capacity*4),4).setUsage(T.DynamicDrawUsage);
 const origin=buffer(),flight=buffer();
 const travel=new T.InstancedBufferAttribute(new Float32Array(capacity),1).setUsage(T.DynamicDrawUsage);
 function material(vert,frag,transparent=false){
  return new T.ShaderMaterial({vertexShader:vert,fragmentShader:frag,glslVersion:T.GLSL3,
    side:transparent?T.BackSide:T.FrontSide,
    uniforms:{...pipe.u,draft:pipe.post.U.cloudVolume},transparent,depthWrite:!transparent,
    defines:{BRAND_STEPS:pipe.mobile?20:pipe.realtime?27:46}});
 }
 const core=new T.InstancedBufferGeometry().copy(new T.IcosahedronGeometry(1,3));
 core.setAttribute('brand',origin);core.setAttribute('velocity',flight);
 const item=new T.Mesh(core,material(body,crust));
 item.frustumCulled=false;pipe.scene.add(item);
 const plume=volumes(pipe.fx,new T.BoxGeometry(1,1,1),material(bound,flames,true),
   [['brand',origin],['velocity',flight],['age',travel]]);
 // Flying instances occupy the front of the buffer. Loads are appended
 // after them so only the airborne cores draw a moving trail.
 const loaded=[];
 let count=0;
 return {
  load(cue,p,age,heat){
   loaded.push({cue,p,age,heat});
  },
  fly(event,from,p,age){
   if(count>=capacity)return;
   const [x,y,z]=event.to,u=event.flight;
   const power=Math.sqrt(event.power);
   travel.setX(count,age);
   origin.setXYZW(count,...p,power);
   flight.setXYZW(count,(x-from[0])/u,(y-from[1])/u+4.905*(u-2*age),(z-from[2])/u,event.id*.7631);
   count++;
  },
  commit(){
   plume(count);
   for(let {cue,p,age,heat} of loaded){
    if(count>=capacity)break;
    const s=Math.min(1,Math.max(0,(age+1.843)*2.829));
    const raise=s*s*(3-2*s);
    origin.setXYZW(count,p[0],p[1]-.176*(1-raise),p[2],Math.sqrt(cue.power)*raise);
    flight.setXYZW(count,0,cue.launch,heat,-1-cue.id*.7631);
    count++;
   }
   loaded.length=0;
   core.instanceCount=count;
   origin.needsUpdate=flight.needsUpdate=true;count=0;
  }
 };
}
