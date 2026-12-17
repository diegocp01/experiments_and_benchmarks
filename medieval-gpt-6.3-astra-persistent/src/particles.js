import {residue} from './aftermath.js';
import {motion} from './cast.js';
import {fieldMotion} from './field-motion.js';
import {hoofSite,hoofOffset} from './stride.js';
import * as T from '../vendor/three.module.min.js';
import {PI,TAU,floor,clamp,mix,random,sin,cos,mod,phase,smooth,max,min,abs,unit,sub,lerp3,hypot} from './math.js';
import {rubble} from './gravity.js';
import {streaks} from './streaks.js';
import {fireVolumes} from './fire.js';
import {hangingLights} from './tremor.js';
import {shared,softDepth} from './shading.js';
import {shots,storms,relative,flashAt,bolt,arc,intensity,flare} from './score.js';
// Particles share a single quad per batch. The shader erodes each flame, cloud or plume in motion.
const pVert=`
in vec4 center;
in vec4 kind;
in vec4 pigment;
uniform float clipWater;
out vec3 hue;
out vec2 tex;
out float seed;
out float opacity;
flat out float feather;
flat out int mode;
void main() {
 vec3 p=center.xyz; float w=center.w,h=kind.x;
 float c=cos(kind.y),s=sin(kind.y);
 vec2 q=position.xy*vec2(w,h);
 q=vec2(q.x*c-q.y*s,q.x*s+q.y*c);
 vec4 clip=viewMatrix*vec4(p,1.);
 clip.xy+=q;
 mode=int(kind.z+.5);seed=kind.w;hue=pigment.rgb;
 opacity=pigment.a*smoothstep(.18,1.6,-clip.z);
 feather=0.;
 if(mode==2||mode==5||mode==7||mode==8){
  opacity*=smoothstep(.56,1.09+w*.43,-clip.z);
  feather=clamp(w*.197,.052,2.71);
 }
 if(mode==0||mode==4)feather=clamp(w*.061,.009,.39);
 if(clipWater>.5&&center.y<-.04)opacity=0.;
 tex=uv;
 gl_Position=projectionMatrix*clip;
}
`;
const pFrag=shared+softDepth+`
in vec3 hue;
in vec2 tex;
in float opacity,seed;
flat in float feather;
flat in int mode;
out vec4 fragColor;
void main(){
 vec2 uv=tex*2.-1.;
 float d=dot(uv,uv);
 float t=time*.07853981634;
 float k=0.;
 vec3 rgb=hue;
 if(mode==0){
  // Turbulent rising plume with a separate, almost white inner flame.
  float v=tex.y;
  vec2 p=vec2(tex.x*.47+seed,tex.y*.59-time*.7+seed*.3);
  float n=cloud(p).b;
  float e=cloud(p*vec2(2.12,2.)+vec2(.1*sin(t*17.),-.05*time)).b;
  float f=cloud(vec2(p.x*3.,p.y+seed)).g;
  float x=uv.x+.32*(n-.5)+(.76*v+.05)*(e-.5)-v*v*.26-.16*v*sin(69.*t+4.*v+seed);
  float w=1.-abs(x)*1.76-v*1.07+(n-.49)*.92+(e-.5)*.48+(f-.5)*.09;
  k=smoothstep(-.018,.16,w)*smoothstep(.0,.096,v)*(1.-smoothstep(.66,1.,v));
  rgb*=mix(vec3(.61,.026,.001),vec3(1.,.29,.012),smoothstep(-.02,.43,w));
  rgb+=vec3(1.36,1.34,.267)*smoothstep(.29,.74,w);
 }else if(mode==1){
  k=pow(max(0.,1.-sqrt(d)),3.75);
 }else if(mode==8){
  // Rolling soot, dark inside with a blue-grey moonlit rim. The low
  // frequencies move with the puff and the fine eddies rise through it.
  vec2 st=uv*.416+seed;
  vec4 curl=cloud(st+vec2(.071*sin(t*6.+seed),-.072*cos(t*5.+seed)));
  vec4 body=cloud(.86*st+.27*(curl.rg-.5));
  float eddies=cloud(2.31*st+.17*body.rg-vec2(0.,time*.0875)).b;
  float folds=.61*body.b+.28*curl.b+.26*eddies;
  float coverage=.678-d+1.19*(folds-.62);
  k=smoothstep(.0,.754,coverage)*(1.-smoothstep(.62,1.,d));
  rgb*=.56+1.26*folds-.437*k;
  rgb+=vec3(.058,.077,.113)*(1.-k)*smoothstep(.51,.763,eddies);
  rgb+=flash*vec3(.202,.281,.399)*body.b;
 }else if(mode==2||mode==5||mode==7){
  vec2 p=tex*(mode==7?.63:.422)+vec2(seed,.38*seed)+vec2(.127*cos(t+seed),-.026*sin(t+seed));
  float n=cloud(p).b;
  float e=cloud(p*2.046).b;
  k=smoothstep(.005,.69,1.-d+(n-.56)*.876+(e-.53)*.43)*(1.-smoothstep(.31,1.03,d));
  k*=smoothstep(.13,.86,n+.147*e);
  rgb*=mix(.47,1.44,n);
  rgb+=flash*vec3(.21,.31,.41)*n;
 }else if(mode==3){
  k=1.-smoothstep(.01,1.,d);
 }else if(mode==4){
  float n=cloud(tex*.61+vec2(seed,time*.5)).b;
  k=1.-smoothstep(.13,.999,d+n*.283);
  rgb*=.47+1.12*n;
 }else if(mode==6){
  float n=cloud(tex*.55+seed).b;
  k=(1.-smoothstep(.012,.12,abs(d-.661-n*.123)))*n;
 }
 if(softDepth>.5&&feather>0.)k*=smoothstep(0.,feather,depthInMetres()-1./gl_FragCoord.w);
 if(k*opacity<.002)discard;
 fragColor=vec4(rgb,opacity*k);
}
`;
const white=[1,1,1];
export function batch(pipe,cap,additive,order=5){
 const g=new T.InstancedBufferGeometry();
 const plane=new T.PlaneGeometry(1,1);
 g.index=plane.index;g.setAttribute('position',plane.attributes.position);g.setAttribute('uv',plane.attributes.uv);
 function stream(name){
  const a=new T.InstancedBufferAttribute(new Float32Array(cap*4),4);
  a.setUsage(T.DynamicDrawUsage);g.setAttribute(name,a);return a;
 }
 const centers=stream('center'),shapes=stream('kind'),colors=stream('pigment');
 const m=new T.ShaderMaterial({uniforms:pipe.u,vertexShader:pVert,fragmentShader:pFrag,glslVersion:T.GLSL3,depthWrite:false,transparent:true,blending:additive?T.AdditiveBlending:T.NormalBlending});
 const q=new T.Mesh(g,m);q.frustumCulled=false;q.renderOrder=order;pipe.fx.add(q);
 if(order<7)q.layers.set(1);
 let i=0;
 return {
  put(x,y,z,w,h,mode,c=white,alpha=1,s=0,rot=0){
   if(i>=cap||alpha<.002)return;
   centers.setXYZW(i,x,y,z,w);shapes.setXYZW(i,h,rot,mode,s);colors.setXYZW(i,c[0],c[1],c[2],alpha);i++;
  },
  commit(){
   g.instanceCount=i;
   for(let a of [centers,shapes,colors]){
    a.clearUpdateRanges();if(i)a.addUpdateRange(0,i*4);a.needsUpdate=true;
   }
   i=0;
  }
 };
}
function lightning(pipe){
 const pulses=[];
 for(let s of storms){
  const pts=[],r=random(2395+pulses.length*71);
  let [x,y,z]=s.place;
  function split(p,q,k,w){
   if(k===0){pts.push(...p,...q);return}
   let mid=lerp3(p,q,.5);mid[0]+=r(-w,w);mid[1]+=r(-w,w)*.27;mid[2]+=r(-w,w);
   split(p,mid,k-1,w*.56);split(mid,q,k-1,w*.56);
   if(k>2&&r()<.31)split(mid,[mid[0]+r(-4,4),mid[1]-r(4,14),mid[2]+r(-3,3)],k-2,w*.37);
  }
  split([x,y,z],[x+r(-10,10),55,z+r(-6,6)],6,6);
  let geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute(pts,3));
  let mat=new T.LineBasicMaterial({transparent:true,depthWrite:false,blending:T.AdditiveBlending});
  let m=new T.LineSegments(geo,mat);pipe.fx.add(m);m.renderOrder=12;pulses.push({s,m});
 }
 return t=>{
  for(let {s,m} of pulses){
   let v=bolt(relative(t,s.time));m.visible=v>.083;m.material.color.setRGB(v*5.,v*7.,v*10.);
  }
 };
}
export function particles(w,pipe){
 const animateField=fieldMotion(w,pipe);
 const fire3d=fireVolumes(pipe),wakes=streaks(pipe);
 const swing=hangingLights(w,pipe);
 const flames=batch(pipe,3400,true,7),wisps=batch(pipe,2600,false,6),embers=batch(pipe,5300,true,9);
 const fog=batch(pipe,395,false,5),rocks=rubble(pipe),thunderhead=lightning(pipe);
 // A slow rolling cloud hangs over fractured stone after the fast ejecta
 // have passed. Emit from the edges of the actual gaps in the parapet.
 const gaps=pipe.damage.pieces.filter(p=>!p.support);
 const dust=fireVolumes(pipe,true);
 function settling(t) {
  for(let i=0;i<gaps.length;i++){
   const {e,origin,recover,delay}=gaps[i];
   const age=relative(t,e.land)-delay;
   if(age<.273||age>recover+2.881)continue;
   const amount=smooth(.273,1.94,age)*(1-smooth(recover+.153,recover+2.881,age));
   const rise=smooth(recover+.362,recover+2.76,age);
   const swirl=i*.43+age*.673;
   const spread=1.745+.373*amount+.252*sin(swirl);
   dust.put(origin[0]+.226*sin(swirl)+rise*1.327,origin[1]+.236*cos(swirl)+rise*1.963,
    origin[2]+.178*cos(swirl),spread,i*.7542,amount*(.43+.554*smooth(2.1,4.92,age)));
   const hot=1-smooth(1.36,5.3,age);
   const shade=[.105+hot*.209,.097+hot*.067,.094+hot*.014];
   for(let j=0;j<4;j++){
    const s=4.675*i+j*13.64;
    const a=j*2.391+i*.75+.167*age;
    const v=mod(age/3.435+s,1),slide=v*v;
    const k=sin(v*PI);
    const x=origin[0]+(1.113+.31*k)*sin(a)+1.591*slide;
    const y=origin[1]-.9+v*2.35+.389*sin(3*a);
    const z=origin[2]+(1.122+.41*k)*cos(a)+.361*slide;
    const size=(2.672+1.268*k)*(.766+.308*amount);
    wisps.put(x,y,z,size*1.27,size,5,shade,k*amount*.241,s,s+v*.884);
   }
  }
 }
 const r=random(8624);
 const scatter=Array.from({length:236},(_,i)=>({
  x:r(-66,66),z:r(-49,41),y:r(.13,5.49),a:r(0,TAU),l:r(6,20),f:r(.598,1.147)
 }));
 const sparkSeeds=Array.from({length:216},()=>({f:r(),x:r(-1,1),y:r(),z:r(-1,1),k:r.int(9,22),a:r(0,TAU)}));
 const shrapnel=Array.from({length:158},()=>{
  let theta=r(0,TAU),vel=r(.08,1)**.5;
  return {x:cos(theta)*vel,z:sin(theta)*vel,y:r(.1,1.09),e:r(),n:r(.046,.427),a:r(-4,4)};
 });
 const cavalry=w.cast.filter(a=>a.style==='gallop');
 const smokeBodies=[];
 for(let m of w.mist){
  const soot=!m.tone&&m.size>1.2,count=soot?15:m.size>.9?10:6;
  for(let i=0;i<count;i++)smokeBodies.push({...m,k:i/count,a:r(0,TAU),speed:soot?9+floor(m.seed)%3:r.int(8,13),soot});
 }
 const soft=[1,.175,.014],bright=[2.782,.774,.083],candle=[6.225,3.283,1.056],core=[11.486,6.741,2.766],cinder=[6.771,1.843,.212],cold=[.102,.157,.233];
 function atmosphere(t,q){
  for(let s of scatter){
   let a=s.a+q;
   fog.put(s.x+cos(a)*7,s.y+.746*sin(a*2),s.z+sin(a)*4.43,s.l*1.71,s.l*.41,7,cold,.078*s.f,s.a,.085*sin(a));
  }
  for(let m of smokeBodies){
   const k=mod(t*m.speed/80+m.k,1),p=m.p,s=m.size;
   if(m.soot){
    const curl=sin(m.a+10*k),gust=sin(q*3+1.3*m.seed-4*k);
    const dx=k*s*(2.71+5.87*k+.78*curl+.827*gust);
    const dz=k*s*(-1.02+1.32*cos(m.a+7*k));
    const height=s*(.713+k*(11.48-2.69*k));
    const width=s*(1.14+4.12*k+.279*curl);
    const fire=(1-smooth(.05,.338,k))*(.81+.19*gust);
    const cold=.009+.018*k;
    const color=[cold+.428*fire,cold*1.28+.074*fire,cold*1.71+.013*fire];
    wisps.put(p[0]+dx,p[1]+height,p[2]+dz,width*1.43,width*1.37,8,color,.736*smooth(.01,.133,k)*(1-smooth(.41,1,k)),m.seed+m.a,m.a+k*1.861);
    continue;
   }
   const dx=(k*4.231+k*k*3.016+sin(m.a+k*6)*k*2)*s;
   const y=p[1]+s*(.71+8.93*k);
   let width=(1.22+3.184*k)*s;
   let glow=(1.-k)**4*(1-m.tone);
   let col=[.042+.448*glow,.058+.068*glow,.075+.021*glow];
   wisps.put(p[0]+dx,y,p[2]+s*sin(m.a+3*k)*1.103*k,width*1.4,width*1.52,2,col,(m.tone?.28:.547)*smooth(0,.19,k)*(1-smooth(.55,1,k)),m.seed+m.a,m.a+k*1.34);
  }
 }
 const tmpPoint=new T.Vector3();
 function fire(t,q,p,s,seed,kind,sparkCount,alpha=1){
  let [x,y,z]=p;
  let f=sin(93*q+seed)*.11+cos(171*q+seed)*.072+sin(46*q+seed)*.072;
  let width=s*(kind===1?.62:1.07);
  let h=s*(kind===1?1.041:1.557)*(1+f);
  let c=kind===1?candle:bright;
  // At close range a brazier needs a real volume too. Crossfade while
  // it is still small instead of popping between a card and a volume.
  const large=s>=1.22||kind===3||kind===4;
  const distance=large||kind===1?0:pipe.camera.position.distanceToSquared(tmpPoint.set(x,y,z));
  const volume=large?1:kind===1?0:smooth(.32,.58,s)*(1-smooth(64,196,distance));
  if(volume>.001){
   fire3d.put(x,y-.052*s,z,s*(1.116+f*.487),seed,alpha*volume);
  }
  if(volume<.999)flames.put(x+s*.013,y+h*.436,z,width,h,0,c,alpha*(1-volume),seed,-.029-f*.14);
  let a=kind===1?3.39:2.81;
  flames.put(x,y+s*.434,z,s*a,s*a,1,soft,alpha*(s>=1.22?.171+f*.08:.331+f*.16),seed);
  for(let j=0;j<sparkCount;j++){
   let e=sparkSeeds[(j+floor(seed*24))%216],k=mod(t*e.k*2/80+e.f+seed,1);
   let d=(.009+e.y*.021)*min(1.83,s)*(.95-.48*k);
   const spin=.37+.63*(.5+.5*sin(q*(73+j%21)+e.a));
   let ex=(e.x*.233+k*(.342+e.z*.154+.613*k)+(.067+.084*k)*sin(k*12+e.a))*s;
   let ey=(.127+(1.09+e.y*1.578)*k+.073*sin(8.7*k+e.a))*s;
   embers.put(x+ex,y+ey,z+s*(e.z*.248-.168*k+.127*cos(k*11+e.a)),d,d*(2.36+e.x),3,cinder,alpha*spin*(1-k*k)*smooth(0,.1,k),e.a,-.217+.324*sin(k*7.17+e.a));
  }
 }
 function flight(e,t,dt) {
  let source=w.flyers[e.from],u=dt+e.flight;
  let k=e.power;
  if(u<0||dt>1.72)return;
  if(u<.835){
   const strength=1-smooth(.04,.827,u);
   for(let j=0;j<5;j++){
    let f=shrapnel[e.id+j];
    let size=.63+1.99*u;
    wisps.put(source[0]+f.x*1.258*u,source[1]+u*f.y,source[2]+f.z*1.737*u,size,size*1.32,2,[.287,.165,.086],.426*strength,f.a,f.a+u);
   }
  }
  let p=arc(e,source,u);
  if(dt<0){
   let s=.916*k;
   flames.put(...p,s*4.33,s*4.33,1,[2.876,.431,.056],1,e.id);
   flames.put(...p,s*1.482,s*1.462,4,core,1,e.id);
   glow(p,62*k);
  }
  wakes.draw(e,source,u,t);
  // Particles decouple from the strip and drift with the smoke.
  for(let j=0;j<84;j++){
   let f=sparkSeeds[(e.id*23+j)%216];
   const v=mod((u+f.f*1.67)/1.67,1),d=v*1.67;
   if(d>u||d<dt||(e.water&&dt>.39))continue;
   let P=arc(e,source,u-d);
   P[0]+=d*.92+f.x*v*1.83;P[1]+=v*1.964+f.z*v*1.432-1.762*v*v;P[2]+=f.z*v*2.13;
   if(j%2===0)wisps.put(P[0],P[1]+.24,P[2],1.78+v*2,1.912+v*2,2,[.135,.102,.081],.245*(1-v),f.a,v*2.44);
   let sz=(.054+f.y*.044)*(1-smooth(.013,e.water?.38:.93,dt));
   embers.put(P[0]+f.x*.354,P[1]+f.y*.391,P[2]+f.z*.373,sz,sz*1.71,3,cinder,(1-v)**1.316,f.a,f.a);
  }
 }
 let glowCount=0;
 function glow(p,intensity) {
  if(glowCount>=pipe.u.bursts.value.length)return;
  pipe.u.bursts.value[glowCount++].set(p[0],p[1],p[2],intensity);
 }
 function impact(e,t,age,q) {
  if(age<0||age>6.125)return;
  const [x,y,z]=e.to,k=e.power;
  const [nx,ny,nz]=e.normal;
  const remnant=residue(e,age);
  let v=1-smooth(0,.671,age);
  const wet=e.water;
  if(!wet&&v>.01) {
   glow(e.to,195*v*v*k);
   let b=(1.391+age*4.05)*Math.sqrt(k);
   flames.put(x,y+.53*age,z,b*3.571,b*3.511,1,[4.931,1.247,.246],v*v,e.id);
   flames.put(x,y+.87*age,z,b*1.811,b*1.754,4,[7.012,3.823,.646],v*v*v,e.id*.814);
  }
  if(age<3.9){
   let amount=wet?61:42;
   for(let j=0;j<amount;j++){
    const f=shrapnel[(j+e.id*7)%shrapnel.length],speed=(wet?4.891:6.533)*k;
    const press=Math.min(0,nx*f.x+ny*f.y+nz*f.z);
    const bias=wet?0:.216-1.56*press;
    const dx=(f.x+bias*nx)*speed,dz=(f.z+bias*nz)*speed,up=(wet?10.94:8.09)*(f.y+bias*ny)*k;
    let X=x+age*dx,Z=z+age*dz,Y=y+up*age-4.905*age*age;
    if(Y<.01)continue;

    if(wet){
     wisps.put(X,Y,Z,.173,.378,5,[.524,.717,.816],.746,f.a,-dx*.076);
    }
    else {
     const t=smooth(.11,.87+f.e,age);
     embers.put(X,Y,Z,.103*k,(.146+.087*f.y)*k,3,t>.56?bright:cinder,1-t,f.e,atan(dx,up-9.81*age));
    }
   }
  }
  if(age<2.28) {
   for(let i=0;i<122;i++){
    const f=shrapnel[(i+e.id*3)%shrapnel.length],k0=age*(.92+.32*f.e),s=k*(9.173+f.n*15.373);
    let v=k0*(1-.178*k0)*(wet?.47:1);
    const bias=wet?0:.117-1.62*min(0,nx*f.x+ny*(f.y-.173)+nz*f.z);
    const dx=(f.x+nx*bias)*s,dz=(f.z+nz*bias)*s,up=(f.y-.173+ny*bias)*s*(wet?.56:1);
    const h=y+up*v-4.905*k0*k0;
    if(h<.02)continue;
    // Orient streaks by velocity projected onto the screen, so a camera
    // orbit cannot make falling drops appear to fly sideways.
    const view=pipe.camera.matrixWorld.elements;
    const vy=up*(1-.356*k0)-9.81*k0,scale=(1-.356*k0)*(wet?.47:1);
    const vx=dx*scale,vz=dz*scale;
    const sx=view[0]*vx+view[1]*vy+view[2]*vz,sy=view[4]*vx+view[5]*vy+view[6]*vz;
    const size=(.043+f.n*.134)*(wet?.631:1),speed=hypot(sx,sy);
    const alpha=1-smooth(.243+.467*f.e,1.23,k0);
    embers.put(x+dx*v,h,z+dz*v,size,size+.023*speed,3,wet?[.492,.696,.873]:cinder,alpha,f.e,atan(sx,sy));
   }
  }
  if(wet&&age<3.51)ripple(x,z,age,1.42);
  for(let j=0;j<17;j++){
   const f=shrapnel[(j+e.id*4)%shrapnel.length],d=age*.853;
   const outward=wet?0:Math.sqrt(d)*(.76+f.n*2.31);
   const X=x+nx*outward+k*d*(1.53+f.x*2.21),Z=z+nz*outward+k*d*(f.z*2.73-.206),Y=y+ny*outward+(f.y+.542)*d*1.218;
   const size=(1.29+Math.sqrt(d)*3.265)*Math.sqrt(k);
   const hot=1-smooth(.032,.814,d);
   const earth=.186-.167*remnant.soot;
   const c=wet?[.432,.527,.617]:[earth+1.96*hot,earth*.94+.365*hot,earth*.92+.046*hot];
   wisps.put(X,Y,Z,size*1.388,size*1.373,5,c,remnant.dust*smooth(0,.143,d)*(1-smooth(.73,wet?2.193:5,d)),f.a,d*.731+f.a);
  }
  if(remnant.heat>.005){
   const p=[remnant.x,remnant.y,remnant.z];
   fire(t,q,p,remnant.size,e.id*.146,4,14,remnant.heat);
   if(age>.271)glow(p,21*k*remnant.heat);
  }
 }
 let ripples=0,scars=0;
 function ripple(x,z,t,power){
  if(ripples>=12)return;
  pipe.u.ripples.value[ripples++].set(x,z,t,power);
 }
 function contact(track,d,size){
  for(const {x,y,z,t,wet,power} of track.contacts){
   let age=d-t;
   if(age<0||age>3.47)continue;
   if(wet&&size>.2)ripple(x,z,age,size*1.183);
   if(age>.71)continue;
   const k=age/.71,scale=size*(1+3.77*k);
   const color=wet?[.443,.616,.713]:[.213,.171,.127];
   wisps.put(x+age*.32,y+.048+k*scale*.31,z,scale*1.71,scale*(wet?1.93:.91),5,color,power*(1.-k),x+z);
   if(wet&&k<.8)for(let i=0;i<6;i++){
    let theta=x+i*TAU/6,r=age*1.676;
    let h=age*(1.91+2*power*cos(i)) - 4.905*age*age;
    if(h>.01)wisps.put(x+cos(theta)*r,h,z+sin(theta)*r,.107,.192,5,color,.86-k,x+i);
   }
  }
 }
 function atan(x,y){return -Math.atan2(x,y)}
 function forge(t) {
  let dt=mod(t,1.25);
  if(dt>.663)return;
  let [x,y,z]=w.anvil;
  if(dt<.18)glow(w.anvil,12*(1-dt/.18));
  for(let i=0;i<14;i++){
   let f=shrapnel[i],h=f.y*2.494*dt-4.905*dt*dt;
   if(y+h<7.45)continue;
   embers.put(x+f.x*2.64*dt,y+h,z+f.z*3.15*dt,.043,.106,3,cinder,1-dt/.663,f.a,f.a);
  }
 }
 // Reconstruct the last two stance events for each hoof. Use pre-impact
 // terrain samples so each puff stays behind as its horse goes forward.
 const hoofColour=[.192,.151,.104];
 function churn(t) {
  for(let a of cavalry){
   const clock=motion(a,t).cycle/TAU;
   for(let leg=0;leg<4;leg++){
    let age=mod(clock-hoofOffset[leg],1)/1.875;
    for(let i=0;i<2;i++){
     let d=age+i/1.875;
     if(d>.918)break;
     const [X,Y,Z,angle]=hoofSite(a,leg,floor(clock-hoofOffset[leg])-i,motion);
     const sa=sin(angle),ca=cos(angle);
     let wind=.34*d*d,roll=.48*d,seed=a.seed+.37*leg;
     const size=.237+.966*d;
     const amp=(leg<2?.28:.389)*(1.-smooth(.096,.918,d))*smooth(0,.056,d);
     wisps.put(X+wind-roll*sa,Y+.64*d,Z-roll*ca,size*1.74,size*.94,5,hoofColour,amp,seed,seed+d);
     if(d<.273){
      const h=1.362*d-4.905*d*d;
      wisps.put(X-1.31*d*sa,Y+h,Z-1.31*d*ca,.073,.069,5,[.054,.033,.02],.86,seed);
     }
    }
   }
  }
 }
 // Fine water vapour rises from the kitchen before it disappears into the beams.
 const pots=[[-6.348,8.633,11.306],[-5.737,8.826,15.194]];
 function steam(t){
  for(const [x,y,z] of pots)for(let j=0;j<8;j++){
   const f=mod(t*.625+j/8,1),seed=x+j;
   const size=.191+.569*f;
   wisps.put(x+.095*f*sin(8*f+seed)+.214*f*f,y+f*1.598,z+.143*f*cos(7*f+seed),size,size*1.35,2,[.496,.477,.409],.156*sin(f*PI),seed,seed-.79*f);
  }
 }
 return function update(t,runningLights=[]) {
  const q=phase(t),strength=intensity(t);
  pipe.u.flash.value=.617*flashAt(t);
  thunderhead(t);glowCount=0;ripples=scars=0;
  atmosphere(t,q);churn(t);steam(t);swing(t,wisps,embers);
  const carried=runningLights.length;
  animateField(t,runningLights);
  pipe.torchlight(runningLights,t);
  for(let f of w.flames){
   const fuel=f.kind===3?flare(t,f.seed,strength):1;
   const size=f.size*fuel;
   if(f.lamp!==undefined){
    const row=(1+f.lamp)*8;
    pipe.u.lightTable.value.image.data[row+3]=w.lamps[f.lamp].power*fuel*fuel;
   }
   fire(t,q,f.p,size,f.seed,f.kind,f.kind===1?0:size>2?48:size>1?15:4);
  }
  pipe.u.lightTable.value.needsUpdate=true;
  for(let i=0;i<carried;i++){
   const {p,seed,enclosed}=runningLights[i];
   if(enclosed)fire(t,q,p,.173,seed,1,0);
   else fire(t,q,p,.344,seed,0,2);
  }
  for(let e of shots){
   const d=relative(t,e.land);
   if(!e.water&&d>=0&&d<10.75&&scars<pipe.u.scars.value.length){
    const size=(1.262+1.121*e.power)*smooth(0,.25,d)*(1-smooth(5.63,10.75,d));
    if(size>.01)pipe.u.scars.value[scars++].set(...e.to,size);
   }
   impact(e,t,d,q);flight(e,t,d);
  }
  rocks(t,contact);settling(t);
  if(scars<pipe.u.scars.value.length)pipe.u.scars.value[scars].w=0;
  if(ripples<12)pipe.u.ripples.value[ripples].w=0;
  forge(t);
  // Slow, wind-driven ash visible across the foreground.
  for(let j=0;j<144;j++){
   let f=scatter[j],v=mod(t/80*(2+j%4)+f.f,1);
   let s=.051+f.f*.061;
   embers.put(f.x+v*29.8,f.y+v*11.3+sin(q*7+f.a)*1.977,f.z+cos(q*3+f.a)*3.49,s,s*1.79,3,bright,(.193+.747*strength)*sin(PI*v),f.a,-.98);
  }
  while(glowCount<pipe.u.bursts.value.length)pipe.u.bursts.value[glowCount++].set(0,0,0,0);
  wakes.commit();fire3d.commit();dust.commit();flames.commit();wisps.commit();embers.commit();fog.commit();
 };
}
