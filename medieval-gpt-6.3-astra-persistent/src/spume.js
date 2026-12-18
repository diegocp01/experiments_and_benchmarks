import * as T from '../vendor/three.module.min.js';
import {softDepth,shared} from './shading.js';
import {inlet} from './whitewater.js';

const vertex=inlet+`
out vec3 pointer;
uniform float softDepth;
void main(){
 vec3 centre=vec3(poolStrike.x,1.47*poolStrike.w,poolStrike.y);
 vec4 p=viewMatrix*vec4(centre,1.);
 p.xy+=position.xy*6.67*poolStrike.w;
 pointer=vec3(p.xyz)*mat3(viewMatrix);
 gl_Position=projectionMatrix*p;
 if(softDepth>.5)gl_Position.z=0.;
}`;

const fragment=shared+inlet+softDepth+`
uniform highp sampler3D spume,eddies;
uniform float fibrePhase,clipWater;
uniform vec3 sun;
in vec3 pointer;
out vec4 outColor;
const vec3 plates=vec3(5.,5.,4.);
vec3 address(float t){
 return vec3(mod(t,5.),mod(floor(t*.2),5.),floor(t*.04))/plates;
}
float mass(vec3 p,vec3 a,vec3 b,float t){
 vec3 s=clamp(p/3.6+.5,.007,.993)/plates;
 return mix(textureLod(spume,a+s,0.).r,textureLod(spume,b+s,0.).r,t);
}
void main(){
 vec3 world=normalize(pointer);
 vec3 pos=(eye-vec3(poolStrike.x,0.,poolStrike.y))/poolStrike.w;
 mat2 yaw=transpose(toWorldXZ());
 vec3 ray=world;
 ray.xz=yaw*world.xz;
 pos.xz=yaw*pos.xz;
 pos-=vec3(.22,1.713,0.);
 vec3 inv=1./(ray+1.e-7);
 vec3 next=(vec3(1.738,1.726,1.738)-pos)*inv;
 vec3 last=(vec3(-1.738,-1.713,-1.738)-pos)*inv;
 vec3 lo=min(next,last),hi=max(next,last);
 float enter=max(0.,max(lo.x,max(lo.y,lo.z)));
 float leave=min(hi.x,min(hi.y,hi.z));
 if(softDepth>.5)leave=min(leave,depthInMetres()*gl_FragCoord.w*length(pointer)/poolStrike.w);
 if(enter>=leave)discard;
 float tick=poolStrike.z;
 vec3 a=address(floor(tick)),b=address(min(99.,floor(tick)+1.));
 float f=fract(tick);
 float jitter=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715)))+max(0.,fibrePhase));
 vec3 key=sun;key.xz=yaw*key.xz;
 float exposure=sq(max(0.,dot(-ray,key)));
 float transmitted=max(0.,dot(ray,key));
 int count=int(mix(float(SLICES),21.,smoothstep(10.,31.,enter)));
 if(clipWater>.5)count=23;
 float stepT=(leave-enter)/float(count);
 vec3 p=pos+ray*(enter+stepT*jitter);
 vec4 total=vec4(0.);
 vec3 wind=vec3(-.003,.009,.002)*tick;
 for(int i=0;i<count;i++){
  vec3 v=p;p+=ray*stepT;
  float rho=mass(v,a,b,f);
  if(rho<.017)continue;
  vec3 uv=v*.187-wind;
  vec3 noise=vec3(textureLod(eddies,uv,0.).r,textureLod(eddies,uv.yzx-.216,0.).r,textureLod(eddies,uv.zxy+.175,0.).r)-.5;
  float detail=textureLod(eddies,uv*4.16+.128*noise,0.).r-.5;
  float grain=textureLod(eddies,v*1.57+noise*.084+wind,0.).r-.5;
  v+=.122*noise+.047*detail;
  float ripple=1.143*detail+.827*grain+.741*noise.y;
  float foam=mass(v,a,b,f);
  float water=max(0.,foam*(1.+ripple)-.029)*smoothstep(-1.703,-1.501,v.y);
  float facing=mass(v+.087*key,a,b,f);
  float shadow=mass(v+.224*key,a,b,f);
  float top=mass(v+vec3(0.,.19,0.),a,b,f);
  float light=exp(-1.47*facing-.83*shadow-.462*top);
  float leeward=max(0.,foam-facing);
  float grit=1.-smoothstep(.04,.637,water);
  float edge=1.-smoothstep(1.467,1.734,max(abs(v.x),abs(v.z)));
  float highlight=pow(max(0.,.63+grain),7.)*.237;
  vec3 c=mix(vec3(.027,.051,.067),vec3(.131,.199,.276),light);
  c+=vec3(.177,.244,.282)*(leeward*.547+exposure*.064+highlight+transmitted*.314+flash*.723);
  c*=.937+.176*grit+.404*ripple;
  float sigma=.137*water+1.328*water*water;
  float w=(1.-total.a)*(1.-exp(-stepT*27.62*sigma))*edge;
  total+=vec4(c,1.)*w;
  if(total.a>.991)break;
 }
 if(total.a<.006)discard;
 float fade=(1.-smoothstep(79.,99.,tick))*smoothstep(0.,.79,tick);
 outColor=vec4(haze(total.rgb/total.a,eye+world*enter*poolStrike.w),total.a*fade*.886);
}`;

// The pressure solve supplies the continuous core. The much thinner
// detached spray goes through the full-resolution particle pass.
export function spume(pipe){
 if(!pipe.u.spume)return;
 const material=new T.ShaderMaterial({glslVersion:T.GLSL3,transparent:true,depthWrite:false,
  vertexShader:vertex,fragmentShader:fragment,defines:{SLICES:pipe.realtime?52:102},
  uniforms:{...pipe.u,eddies:pipe.post.U.cloudVolume}});
 const volume=new T.Mesh(new T.PlaneGeometry(),material);
 volume.frustumCulled=volume.visible=false;volume.renderOrder=7.9;
 volume.layers.set(1);
 pipe.fx.add(volume);
 return volume;
}
