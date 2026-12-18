// The simulated waterline and airborne water use the same marker time.
// Smaller, unscripted falls of masonry only emit a spray of drops.
import {spume} from './spume.js';
import {impactFrame,inlet} from './whitewater.js';
import * as T from '../vendor/three.module.min.js';
import {shared,softDepth} from './shading.js';
import {random} from './math.js';

const eruption=`
uniform int sourceOffset;
uniform vec4 ripples[12];
uniform vec3 eye;
out vec3 where;
out vec2 local;
out vec3 packet;
out float alpha;
`;
const parcel=inlet+`
in vec4 startPoint,endPoint;
in float sequence;
uniform float rainHeight;
uniform float fibrePhase;
uniform vec3 eye,sun;
out vec2 local;
out vec4 droplets;
out vec3 where;
out float alpha;
vec3 unpackParcel(float packedValue){
 vec3 q=vec3(packedValue)/vec3(1.,32.,1024.);
 return mod(floor(q),32.)/31.;
}
void main(){
 float t=fract(poolStrike.z);
 vec3 liquid=mix(unpackParcel(startPoint.w),unpackParcel(endPoint.w),t);
 float dense=liquid.x;
 vec3 x=mix(startPoint.xyz,endPoint.xyz,t)/2048.;
 vec3 speed=(endPoint.xyz-startPoint.xyz)*(40./2048.);
 float mark=(sequence+32768.)/65536.;
 vec4 seed=fract((sequence+197.+position.z*37.19)*vec4(.102329,.72849,.4217321,.03851)
              +position.z*vec4(.811,.827,.101,.75));
 mark=fract(mark*5.677+position.z*.264);
 float lengthV=length(speed);
 float shutter=fibrePhase<0.?.0086:.00184;
 float small=1.-dense;
 // Finer drops separate as clusters tear. The displaced beads follow
 // their parent parcel through impact, free fall and re-entry.
 #ifdef MIST
 float f=clamp(1.48*small+.139+.336*position.z,0.,2.661);
 vec3 vector=seed.gbr-.5;
 x+=vector*(.153+(.292+.127*seed.a)*min(1.5,x.y)+.0264*lengthV)*f*seed.z;
 x.y+=.113*f*seed.b*seed.w*min(1.,x.y);
 float radius=(.00056+.00476*seed.x*seed.x)*(.767+.493*small);
 #else
 float radius=mix(.00106+.0046*seed.a,.011+.015*seed.r,pow(dense,.811));
 #endif
 float open=clamp(1.-liquid.y,0.,1.);
 mat2 rot=toWorldXZ();
 x.xz=rot*x.xz;speed.xz=rot*speed.xz;
 float k=poolStrike.w;
 where=x*k;where.xz+=poolStrike.xy;
 vec4 pos=viewMatrix*vec4(where,1.);
 gl_Position=vec4(2.,2.,2.,1.);alpha=0.;
 if(pos.z>-.087||x.y<-.01)return;
 vec3 delta=mat3(viewMatrix)*speed*sqrt(k);
 vec2 dp=delta.xy-delta.z*pos.xy/pos.z;
 vec2 axis=normalize(dp+.003);
 float px=-2.*pos.z/(rainHeight*projectionMatrix[1][1]);
 float velocity=length(dp);
 float span=radius*k;
 float front=smoothstep(.0,.042,where.y);
 float width=max(span,px*.956);
 float trail=span*(.773+.692*seed.z)+velocity*shutter;
 pos.xy+=2.*(max(trail,px)*position.y*axis+width*position.x*vec2(-axis.y,axis.x));
 local=2.*position.xy;
 vec3 frag=normalize(eye-where);
 float backlit=clamp(dot(-frag,sun),0.,1.);
 droplets=vec4(dense,open,mark,backlit);
 alpha=liquid.z*front*(1.-smoothstep(78.,99.7,poolStrike.z));
 alpha*=min(1.,span/max(.00001,px))*(.454+.546*min(1.,3.*span/(.0001+trail)));
 #ifdef MIST
 alpha*=smoothstep(-.324,.479,small)*(.641+.181*seed.g);
 #endif
 gl_Position=projectionMatrix*pos;
}
`;
const bead=shared+softDepth+`
in vec2 local;
in vec3 where;
in vec4 droplets;
in float alpha;
out vec4 outColor;
void main(){
 float d=dot(local,local);
 if(d>1.||alpha<.001)discard;
 float coverage=alpha;
 if(softDepth>.5)coverage*=smoothstep(0.,.061,depthInMetres()-1./gl_FragCoord.w);
 float dense=droplets.x,sky=droplets.y;
 float mote=droplets.z,through=droplets.w;
 #ifdef MIST
 vec3 color=vec3(.246,.342,.464)*(.31+1.371*mote+.544*through+.693*flash);
 coverage*=1.-smoothstep(.161,1.,d);
 #else
 float spec=pow(max(0.,1.-length(local+vec2(.261,.415))),9.);
 float reflected=pow(1.-sqrt(1.-d),2.);
 float fine=pow(mote,3.)*(1.-smoothstep(.31,.913,dense));
 vec2 st=where.xz*vec2(1.68,2.11)+where.y*vec2(.987,.416);
 vec4 grain=textureLod(relief,vec3(st-vec2(time*.375,time*.5375),9.),.416);
 float lobe=.472+.348*grain.r+.288*mote+.296*through+.617*flash;
 vec3 color=mix(vec3(.011,.025,.031),vec3(.081,.119,.164),sky*sky)*lobe;
 float fresnel=reflected*.187+.31*spec+.832*fine;
 color+=vec3(.334,.471,.583)*fresnel*(.27+1.16*grain.g);
 color+=vec3(.158,.065,.011)*smoothstep(.941,1.,mote)*(1.-dense);
 coverage*=mix(.914,.23,dense)*(.473+.843*grain.r)*(1.-smoothstep(.139,1.,d));
 #endif
 outColor=vec4(haze(color,where),coverage);
}
`;
const particles=eruption+`
in vec4 seed;
uniform float rainHeight;
void main(){
 vec4 event=ripples[sourceOffset+gl_InstanceID/DROPS];
 alpha=0.;gl_Position=vec4(2.,2.,2.,1.);
 float k=sqrt(max(.02,event.w/1.42));
 float age=event.z/k;
 bool centre=seed.y<.473;
 age-=seed.w*(centre?.346:.22);
 if(age<0.||age>2.842)return;
 float angle=seed.x*6.2831853+event.x;
 vec2 dir=vec2(sin(angle),cos(angle));
 float lobe=.5+.5*cos(12.*angle+.38*cos(angle*3.));
 float up=centre?4.76+4.51*seed.w:2.37+5.33*seed.y;
 up*=.839+.267*lobe+.331*(seed.z-.5);
 float outward=centre?.138+.961*seed.z:1.246+2.186*seed.z+.487*lobe;
 float lift=up*age-4.905*age*age;
 if(lift<0.)return;
 float d=(centre?.05:.159)+outward*age/(1.+.241*age);
 vec2 shift=dir*d+vec2(.194,-.082)*age*age;
 vec3 p=vec3(event.x+shift.x*k,lift*k,event.y+shift.y*k);
 where=p;
 vec3 delta=mat3(viewMatrix)*vec3(dir.x*outward+.388*age,up-9.81*age,dir.y*outward-.164*age);
 vec4 view=viewMatrix*vec4(p,1.);
 if(view.z>-.071)return;
 vec2 dp=delta.xy-delta.z*view.xy/view.z;
 vec2 axis=normalize(dp+.0001);
 float width=(.0044+.0185*pow(seed.w,4.))*k;
 float extent=width+length(dp)*(.0044+.0094*seed.z);
 float px=-2.*view.z/(rainHeight*projectionMatrix[1][1]);
 view.xy+=max(px*1.36,width)*position.x*vec2(-axis.y,axis.x)+max(extent,px*1.98)*position.y*axis;
 gl_Position=projectionMatrix*view;
 local=2.*position.xy;
 packet=vec3(seed.x,seed.z,age);
 alpha=(.51+seed.w*.387)*min(1.,width/max(.0001,px))*(1.-smoothstep(1.432,2.717,age));
}
`;
const spray=shared+`
in vec2 local;
in vec3 packet;
in float alpha;
out vec4 outColor;
void main(){
 float a=alpha*(1.-smoothstep(.05,1.,dot(local,local)));
 if(a<.003)discard;
 float rim=.342+.817*packet.y+.341*packet.x;
 vec3 color=vec3(.317,.447,.61)*(rim+.65*flash);
 outColor=vec4(color,a);
}`;

export function splash(pipe){
 const count=pipe.mobile?1107:3371;
 const quad=new T.PlaneGeometry(1,1),g=new T.InstancedBufferGeometry().copy(quad);
 const seed=new Float32Array(4*count*12),r=random(100238);
 for(let i=0;i<seed.length;i++)seed[i]=r();
 g.setAttribute('seed',new T.InstancedBufferAttribute(seed,4));
 const uniforms={...pipe.u,rainHeight:{value:1080},sourceOffset:{value:0}};
 function water(geo,vs,fs,order){
  const material=new T.ShaderMaterial({uniforms,vertexShader:vs,fragmentShader:fs,glslVersion:T.GLSL3,
   defines:{DROPS:count},transparent:true,depthWrite:false,side:T.DoubleSide,forceSinglePass:true});
  const m=new T.Mesh(geo,material);m.renderOrder=order;m.frustumCulled=false;m.visible=false;
  pipe.fx.add(m);return m;
 }
 const fluid=spume(pipe);
 const droplets=water(g,particles,spray,8);
 const {data,length,offset}=pipe.drops;
 const pairs=new T.InstancedInterleavedBuffer(new Int16Array(9*Math.max(...length)),9);
 pairs.setUsage(T.DynamicDrawUsage);
 const solid=new T.InstancedBufferGeometry().copy(quad);
 solid.setAttribute('startPoint',new T.InterleavedBufferAttribute(pairs,4,0));
 solid.setAttribute('endPoint',new T.InterleavedBufferAttribute(pairs,4,4));
 solid.setAttribute('sequence',new T.InterleavedBufferAttribute(pairs,1,8));
 const sheet=water(solid,parcel,bead,8);
 // Each droplet fans out into six smaller beads. Offset the copies
 // in the spare Z coordinate of the quad. Depth is still set in 3D.
 const fine=new T.InstancedBufferGeometry();
 const corner=[],element=[];
 for(let j=0;j<6;j++){
  for(let i=0;i<4;i++)corner.push((i%2)-.5,.5-Math.floor(i/2),j+.25);
  const k=4*j;element.push(k,k+2,k+1,k+2,k+3,k+1);
 }
 fine.setAttribute('position',new T.Float32BufferAttribute(corner,3));fine.setIndex(element);
 for(const name of ['startPoint','endPoint','sequence'])fine.setAttribute(name,solid.getAttribute(name));
 const mist=water(fine,'#define MIST\n'+parcel,'#define MIST\n'+bead,9);
 const resolved=[sheet,mist,fluid,pipe.water.userData.patch].filter(Boolean);
 for(let m of resolved){m.frustumCulled=true;m.geometry.boundingSphere=new T.Sphere()}
 let last=-1;
 return (n,event)=>{
  const shot=pipe.u.poolStrike.value;
  impactFrame(event,shot,pipe.u.incoming.value);
  sheet.visible=pipe.water.userData.patch.visible=shot.w>0.;
  if(fluid)fluid.visible=sheet.visible;
  mist.visible=sheet.visible&&!pipe.mobile;
  if(sheet.visible){
   for(const m of resolved){
    const b=m.geometry.boundingSphere;
    b.center.set(shot.x,1.618*shot.w,shot.y);b.radius=6.513*shot.w;
   }
   const j=Math.floor(shot.z);
   if(j!==last){
    last=j;
    pairs.array.set(data.subarray(9*offset[j],9*(offset[j]+length[j])));
    pairs.needsUpdate=true;
    solid.instanceCount=fine.instanceCount=length[j];
   }
  }
  const small=n-(event?1:0);
  uniforms.sourceOffset.value=event?1:0;
  droplets.visible=small>0;
  droplets.geometry.instanceCount=small*count;
  uniforms.rainHeight.value=pipe.frame.height;
 };
}
