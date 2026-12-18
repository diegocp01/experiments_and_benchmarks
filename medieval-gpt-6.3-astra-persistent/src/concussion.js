// Rolling dust thrown out of a strike. The hot gas and the absorbing
// layer of pulverised mortar occupy one volume, so stone passing through
// the cloud is obscured only by the part in front of it.
import * as T from '../vendor/three.module.min.js';
import {volumes} from './volumes.js';
import {lookup,plume} from './pyro.js';
import {softDepth} from './shading.js';
import {smooth} from './math.js';
import {shots,relative} from './score.js';

const vertex=`
in vec4 shell;
in vec4 outward;
in vec2 eventData;
flat out vec4 cloud;
flat out vec4 surface;
flat out vec2 clock;
out vec3 viewRay;
uniform vec3 eye;
uniform float softDepth;
void main(){
 cloud=shell;surface=outward;clock=eventData;
 vec3 p=shell.xyz+shell.w*position;
 viewRay=p-eye;
 gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
 if(softDepth>.5)gl_Position.z=0.;
}`;
const fragment=softDepth+`
uniform vec3 eye,sun;
uniform float flash,clipWater,fibrePhase;
uniform highp sampler3D draft;
flat in vec4 cloud;
flat in vec4 surface;
flat in vec2 clock;
in vec3 viewRay;
out vec4 fragColor;
#ifdef BAKED
${lookup}
#endif
float grain(vec3 uv){return texture(draft,uv).r-.5;}
void main(){
 vec3 ray=normalize(viewRay),eyeLocal=(eye-cloud.xyz)/cloud.w;
 float proj=-dot(ray,eyeLocal);
 vec3 closest=eyeLocal+proj*ray;
 float r=1.-dot(closest,closest);
 if(r<=0.)discard;
 r=sqrt(r);
 float a=max(0.,proj-r),b=proj+r;
 if(softDepth>.5){
  float axial=max(.001,-(mat3(viewMatrix)*ray).z);
  b=min(b,depthInMetres()/(axial*cloud.w));
 }
 if(b<=a)discard;
 float age=clock.x,seed=clock.y;
 float expand=1.-exp(-age*4.8);
 float opacity=1.-smoothstep(1.47,3.21,age);
 #ifdef BAKED
 ${plume}
 #else
 vec3 wind=vec3(.066,.101,-.014)*age;
 vec3 n=surface.xyz;
 vec3 drift=vec3(seed,seed*.357,seed*.911)-wind;
 float charge=surface.w;
 float heat=(1.-smoothstep(.056,1.164,age))*exp(-age*.741);
 float dust=smoothstep(.0,.376,age);
 int count=int(mix(float(SAMPLES),14.,smoothstep(4.,20.,proj)));
 if(clipWater>.5)count=12;
 float stepL=(b-a)/float(count);
 float jitter=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715)))+max(0.,fibrePhase));
 vec3 p=eyeLocal+ray*(a+stepL*jitter);
 vec4 acc=vec4(0.);
 for(int i=0;i<count;i++){
  vec3 v=p;p+=ray*stepL;
  float f=dot(v,n);
  v-=n*(.118*f);
  v.y*=1.-.212*expand;
  float d=length(v);
  if(d>.957||f<-.67)continue;
  // The large eddies are carried with the cloud. The high frequencies
  // roll through them a little faster, particularly at the rising cap.
  vec3 q=v*(.062+.036*expand)+drift*.54;
  vec3 curl=vec3(grain(q),grain(q.zyx+.38),grain(q.yxz-.147));
  q+=.022*curl+.0074*sin(11.*v.yzx-2.23*age);
  float broad=grain(q*1.073);
  float billow=grain(2.017*q+.116*wind);
  float lobe=max(broad,.77*billow)-.47*min(broad,billow);
  float edge=.483-d+.533*lobe+.273*curl.y+.093*f;
  if(edge<-.216)continue;
  float small=grain(4.49*q+.013*broad-.337*wind);
  float streak=grain(10.97*q+.019*small-.574*wind);
  float grit=grain(23.173*q+.01*streak);
  float turbulent=.192*small+.143*streak+.073*grit;
  edge+=turbulent;
  float bound=(1.-smoothstep(.71,.975,d))*smoothstep(-.641,-.261,f);
  float mass=smoothstep(-.109,.136,edge)*bound;
  if(mass<.004)continue;
  float torn=1.-smoothstep(.001,.048,abs(edge-.021));
  float core=smoothstep(-.12,.28,edge-.249*(1.-heat)+turbulent*.731);
  float temp=clamp(heat*(.633+.531*core+.68*billow+.31*small+.176*streak-.452*d+.22*torn),0.,1.);
  float luminous=pow(temp,3.1);
  float carbon=smoothstep(-.163,.168,.487*curl.x-.76*small+.516*billow+.09*streak+.149*d-.14*core);
  float shadow=clamp(.693+v.y*.597-.17*v.x-1.13*edge+.9*small-.54*billow,.072,1.);
  // Moonlit particulate and dark soot on the same advected density field.
  vec3 scatter=mix(vec3(.232,.181,.139),vec3(.042,.037,.036),carbon);
  scatter=mix(scatter,vec3(.195,.167,.138),.249*smoothstep(.7,2.5,age));
  scatter*=vec3(.672,.753,.981)*(.213+.92*shadow);
  scatter+=vec3(.201,.249,.327)*flash*shadow;
  float glint=pow(max(0.,dot(ray,sun)),3.);
  scatter+=vec3(.105,.133,.164)*glint*shadow;
  // Cooler soot occludes the incandescent flow. A short-lived orange
  // reflection continues to illuminate the outside of the dust plume.
  float pockets=(1.-.91*carbon*dust)*(.329+.671*core);
  vec3 gas=vec3(10.97,1.26,.056)*luminous;
  gas+=vec3(5.13,5.774,1.551)*pow(temp,7.58);
  gas+=vec3(1.514,.096,.002)*torn*heat*temp;
  float penetration=exp(-2.34*d);
  vec3 lit=scatter+gas*pockets*charge+
           vec3(1.96,.38,.059)*penetration*heat*heat*(.22+.75*core);
  float plume=(1.1+2.4*carbon+2.84*dust)*(.45+core+.87*torn);
  float weight=(1.-acc.a)*(1.-exp(-stepL*mass*opacity*plume));
  acc+=vec4(lit,1.)*weight;
  if(acc.a>.991)break;
 }
 #endif
 if(acc.a<.004)discard;
 fragColor=vec4(acc.rgb/acc.a,acc.a);
}`;
export function concussion(pipe){
 const g=new T.BoxGeometry(2,2,2);
 const buffer=size=>new T.InstancedBufferAttribute(new Float32Array(size*shots.length),size);
 const shell=buffer(4),data=buffer(2),surface=buffer(4);
 const material=new T.ShaderMaterial({
  glslVersion:T.GLSL3,transparent:true,side:T.BackSide,depthWrite:false,
  uniforms:{...pipe.u,draft:pipe.post.U.cloudVolume},vertexShader:vertex,fragmentShader:fragment,
  defines:{SAMPLES:pipe.mobile?23:pipe.realtime?42:92,...pipe.u.blast?{BAKED:1}:{},...pipe.realtime?{}:{HIGH:1}}
 });
 const update=volumes(pipe.fx,g,material,[['shell',shell],['outward',surface],['eventData',data]]);
 return t=>{
  let count=0;
  for(let e of shots){
   const age=relative(t,e.land);
   if(e.water||age<0||age>=3.21)continue;
   const [x,y,z]=e.to,[nx,ny,nz]=e.normal,power=Math.sqrt(e.power);
   const pressure=power*(1-Math.exp(-age*6.12));
   const size=.63*power+pressure*2.18+Math.sqrt(age)*1.553;
   const lunge=pressure*.75;
   shell.setXYZW(count,x+nx*lunge+age*.705,y+ny*lunge+age*.928,z+nz*lunge-.158*age,size);
   data.setXY(count,age,.639*e.id+.131);
   surface.setXYZW(count,nx,ny,nz,power);count++;
  }
  update(count);
 };
}

