// Large flames occupy actual volumes. Integrate density from front to back in
// the local frame of the fire, advecting three scales of noise with the wind.
import * as T from '../vendor/three.module.min.js';
import {burnerGrid,burnerTime,burnerLight} from './combustion.js';
import {softDepth} from './shading.js';
const vertex=`
in vec4 volume;
in vec4 fuel;
uniform vec3 eye;
uniform float softDepth;
out vec3 pointer;
flat out vec4 source;
flat out vec4 burn;
in vec3 kettle;
flat out vec3 vessel;
void main(){
 source=volume;burn=fuel;vessel=kettle;
 vec4 center=viewMatrix*vec4(source.xyz+CENTER*source.w,1.);
 center.xy+=position.xy*2.08*source.w;
 pointer=vec3(center.xyz)*mat3(viewMatrix);
 gl_Position=projectionMatrix*center;
 if(softDepth>.5)gl_Position.z=0.;
}`;
const fragment=softDepth+`
uniform highp sampler3D draft;
${burnerGrid}
uniform vec3 eye;
uniform float time,clipWater,fibrePhase;
in vec3 pointer;
flat in vec4 source;
flat in vec4 burn;
flat in vec3 vessel;
out vec4 fragColor;
float randomScreen(vec2 xy){return fract(52.982*fract(dot(xy,vec2(.06711056,.00583715))));}
void main(){
 if(clipWater>.5&&source.y<-.05)discard;
 vec3 ray=normalize(pointer);
 vec3 pos=(eye-source.xyz)/source.w;
 float base=burn.x;
 float clock=time/80.;
 ${burnerTime}
 #ifdef DUST
 vec3 q=pos;
 vec3 dir=ray;
 #else
 // Shear the sampling domain in the direction of the prevailing wind.
 // Intersect a close-fitting ellipsoid so that most samples cross the fire.
 float lean=.218+.081*sin(144.51326*clock+.064*source.x)+.042*sin(282.74334*clock+base);
 vec2 wind=mix(vec2(lean,-.036),vec2(.011,-.089),burn.w);
 vec3 q=pos;
 q.xz-=wind*pos.y;
 vec3 dir=ray;
 dir.xz-=wind*ray.y;
 vec3 stretch=vec3(1.89,1.033,1.89);
 q=(q-vec3(0.,.575,0.))*stretch;
 dir*=stretch;
 #endif
 float inv=1./dot(dir,dir);
 float t=-dot(q,dir)*inv;
 vec3 nearest=q+dir*t;
 float h=(1.-dot(nearest,nearest))*inv;
 if(h<=0.)discard;
 h=sqrt(h);
 float start=max(0.,t-h),end=t+h;
 if(softDepth>.5)end=min(end,depthInMetres()*gl_FragCoord.w*length(pointer)/source.w);
 if(end<=start)discard;
 int count=STEPS;
 #ifndef DUST
 // Long views need fewer samples per pixel than a fire at arm's length.
 count=int(mix(float(STEPS),float(MIN_STEPS),smoothstep(3.,15.,t)));
 if(clipWater>.5)count=MIN_STEPS;
 #endif
 float ds=(end-start)/float(count);
 float offset=fract(randomScreen(gl_FragCoord.xy)+max(0.,fibrePhase));
 vec3 p=pos+ray*(start+offset*ds);
 vec3 color=vec3(0.);
 float opacity=0.;
 for(int i=0;i<count;i++){
  vec3 v=p;
  p+=ray*ds;
  #ifdef DUST
  // Wind rolls over broken coping, entraining fines. Shear the plume
  // upwards and break up the bright, downwind edge into short curls.
  v.x-=.251*v.y;
  vec3 st=v*vec3(.064,.082,.067)+vec3(base,0.,base*.161);
  vec3 gust=vec3(-clock*5.,-clock*2.,clock);
  float n=texture(draft,st+gust).r-.5;
  float m=texture(draft,st*2.61+.032*n+2.*gust).r-.5;
  float fine=texture(draft,st*6.12+.033*m+4.*gust).r-.5;
  float eddy=n+.718*m+.401*fine;
  float envelope=length(v*vec3(.934,1.128,1.04));
  float alpha=(1.-smoothstep(.268,.97,envelope+.551*eddy))*(1.-smoothstep(.764,1.,envelope));
  float sky=clamp(.395+.846*v.y-.161*v.x+.329*eddy,0.,1.);
  vec3 rgb=mix(vec3(.021,.023,.026),vec3(.115,.116,.126),sky);
  rgb*=.922+.749*eddy;
  float weight=(1.-opacity)*(1.-exp(-ds*9.183*alpha));
  #else
  float y=v.y;
  if(y<-.055||y>1.45)continue;
  float flow=1.;
  if(burn.w>.5){
   // Divert the plume along the underside of the cauldron. Its wake
   // clears the mouth of the pot even in a view looking down into it.
   vec3 local=source.xyz+v*source.w-vessel;
   float rim=.283+.104*smoothstep(-.046,.231,local.y);
   float radius=length(local.xz);
   float rise=smoothstep(-.082,.009,local.y);
   float near=1.-smoothstep(.0,.233,radius-rim);
   flow=1.-rise*(1.-smoothstep(rim-.031,rim+.046,radius));
   if(flow<.003)continue;
   v.xz-=.128*near*rise*local.xz/max(.071,radius*source.w);
  }
  v.xz-=wind*y;
  if(dot(v.xz,v.xz)>.245-.115*y)continue;
  #ifdef BURNER
  ${burnerLight}
  #else
  // Carry a pair of rolling eddies up the column. All translations wind
  // through integral texture periods over the 80 second cycle.
  vec3 origin=vec3(base,base*.613,base*.773);
  vec3 uv=v*vec3(.086,.046,.086)+origin;
  float a=texture(draft,uv-vec3(0.,4.*clock,0.)).r-.5;
  float b=texture(draft,uv.zxy*vec3(1.31,1.53,1.17)-vec3(0.,0.,5.*clock)).r-.5;
  vec2 warp=vec2(a,b);
  v.xz+=warp*(.13+.32*y);
  float width=length(v.xz);
  if(width+.123*y>.474)continue;
  vec3 parcel=v*vec3(.224,.093,.224)+origin-vec3(0.,9.*clock,0.);
  float roll=texture(draft,parcel).r-.5;
  float fine=texture(draft,parcel*vec3(2.73,2.,2.48)+.052*roll).r-.5;
  float fray=texture(draft,parcel*vec3(5.63,4.,5.83)+.036*fine).r-.5;
  float turbulence=roll+.513*fine+.229*fray;
  // A ragged fuel bed opens into separate fingers. The bright reaction
  // sheet wraps the darker fuel-rich pockets, then tears into cooling tips.
  float bed=smoothstep(-.053,.102,y+.181*roll+.065*fine);
  float fuel=.636-2.83*width-.792*y+.52*a+.31*b+turbulence*(1.032+.388*y);
  float envelope=(1.-smoothstep(.286,.474,width+.123*y))*(1.-smoothstep(.89,1.38,y));
  float sheet=1.-smoothstep(.004,.135,abs(fuel-.085));
  float gas=smoothstep(-.033,.089,fuel);
  float temp=clamp(.409+.774*fuel+.506*turbulence-.432*y+.19*a,0.,1.);
  float body=.115+.885*temp*temp;
  vec3 rgb=vec3(3.97,.049,0.)*body;
  rgb.gb+=vec2(.974,.107)*pow(temp,3.36);
  rgb+=vec3(2.48,.401,.023)*sheet*(.693+.931*fine)*(.38+temp);
  rgb+=vec3(.826,1.37,.653)*smoothstep(.84,1.,temp);
  float density=bed*envelope*(gas*(1.49+3.93*temp)+sheet*4.96);
  float weight=(1.-opacity)*(1.-exp(-ds*density));
  #endif
  weight*=flow;
  #endif
  color+=rgb*weight;opacity+=weight;
  if(opacity>.982)break;
 }
 if(opacity<.008)discard;
 fragColor=vec4(color/max(opacity,.01),opacity*burn.y);
}`;
export function fireVolumes(pipe,dust=false){
 const geo=new T.InstancedBufferGeometry(),plane=new T.PlaneGeometry();
 geo.index=plane.index;geo.setAttribute('position',plane.attributes.position);
 const capacity=dust?166:356;
 const data=new T.InstancedBufferAttribute(new Float32Array(capacity*4),4);
 const fuel=new T.InstancedBufferAttribute(new Float32Array(capacity*4),4);
 const kettle=new T.InstancedBufferAttribute(new Float32Array(capacity*3),3);
 kettle.setUsage(T.DynamicDrawUsage);geo.setAttribute('kettle',kettle);
 data.setUsage(T.DynamicDrawUsage);fuel.setUsage(T.DynamicDrawUsage);
 geo.setAttribute('volume',data);geo.setAttribute('fuel',fuel);
 const mat=new T.ShaderMaterial({
  glslVersion:T.GLSL3,transparent:true,depthWrite:false,side:T.FrontSide,
  vertexShader:vertex,fragmentShader:fragment,
  uniforms:{...pipe.u,draft:pipe.post.U.cloudVolume},
  defines:{...(!dust&&pipe.u.hearth?{BURNER:1}:{}),STEPS:pipe.mobile?14:dust?19:pipe.realtime?25:38,MIN_STEPS:pipe.mobile?10:pipe.realtime?13:17,CENTER:dust?'vec3(0.)':'vec3(.096,.57,0.)',...(dust?{DUST:1}:{})}
 });
 const mesh=new T.Mesh(geo,mat);mesh.renderOrder=dust?6:7;mesh.frustumCulled=false;
 mesh.layers.set(1);
 pipe.fx.add(mesh);
 if(!dust){
  // Reuse the volume instances in a quarter-size air temperature pass.
  const heat=new T.Mesh(geo,new T.ShaderMaterial({
   uniforms:pipe.u,glslVersion:T.GLSL3,transparent:true,depthWrite:false,
   depthTest:false,blending:T.AdditiveBlending,
   vertexShader:`
    in vec4 volume;
    in vec4 fuel;
    out vec2 q;
    out float strength;
    void main(){
     vec4 p=viewMatrix*vec4(volume.xyz+vec3(.232,.927,-.044)*volume.w,1.);
     strength=(1.-smoothstep(3.1,11.,-p.z/volume.w))*fuel.y;
     q=position.xy*2.;
     p.xy+=q*vec2(.447,.841)*volume.w;
     gl_Position=projectionMatrix*p;
    }`,
   fragmentShader:softDepth+`
    in vec2 q;
    in float strength;
    out vec4 fragColor;
    void main(){
     if(strength<.01)discard;
     float mask=(1.-smoothstep(.01,1.,dot(q,q)))*strength;
     mask*=smoothstep(.0,.391,depthInMetres()-1./gl_FragCoord.w);
     fragColor=vec4(mask,0.,0.,1.);
    }`
  }));
  heat.frustumCulled=false;heat.layers.set(3);pipe.fx.add(heat);
 }
 let i=0;
 return {
  put(x,y,z,size,seed,opacity,kind=0,vessel){
   if(size<.04||opacity<.01||i>=capacity)return;
   data.setXYZW(i,x,y,z,size);const cycles=(kind===3?19:kind===4?28:34)+Math.floor(4.63*Math.sin(seed*4.21));
   if(vessel)kettle.setXYZ(i,...vessel);
   fuel.setXYZW(i,seed,opacity,cycles,+!!vessel);i++;
  },
  commit(){
   geo.instanceCount=i;
   data.needsUpdate=true;fuel.needsUpdate=true;kettle.needsUpdate=true;
   i=0;
  }
 };
}
